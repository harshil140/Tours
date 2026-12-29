"""PPO league self-play for Chaos Market.

Rollouts run in Node (the real game engine); this script only learns. The policy scores afterstates,
so its softmax covers exactly the legal actions of each decision.

    npm run tools && python training/train.py --minutes 60
"""
import argparse, base64, json, os, random, subprocess, time
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F

H, H2, H3, POOL = 48, 96, 64, 4
KEYS = ['t1', 't2', 'g1', 'g2', 'pi', 'v']


class Net(nn.Module):
    def __init__(s, token, glob):
        super().__init__()
        s.t1, s.t2 = nn.Linear(token, H), nn.Linear(H, H)
        s.g1, s.g2 = nn.Linear(H * POOL + glob, H2), nn.Linear(H2, H3)
        s.pi, s.v = nn.Linear(H3, 1), nn.Linear(H3, 1)
        nn.init.zeros_(s.pi.weight); nn.init.zeros_(s.pi.bias)
        nn.init.zeros_(s.v.weight); nn.init.zeros_(s.v.bias)

    def forward(s, x, z, owner, g):
        h = F.relu(s.t2(F.relu(s.t1(x))))
        n = g.shape[0]
        def summ(m, k): return torch.zeros(n, H).index_add_(0, owner[m], h[m]) * k
        def peak(m): return torch.zeros(n, H).scatter_reduce_(0, owner[m][:, None].expand(-1, H), h[m], 'amax', include_self=True)
        b, st, sh = z == 0, z == 1, z == 2
        p = torch.cat([summ(b, .2), peak(b), summ(st, .3), peak(sh), g], 1)
        q = F.relu(s.g2(F.relu(s.g1(p))))
        return s.pi(q)[:, 0], s.v(q)[:, 0]


def export(net, path, meta):
    shapes, data = {}, []
    for k in KEYS:
        for part in ('weight', 'bias'):
            t = getattr(getattr(net, k), part).detach().numpy().astype('<f4')
            shapes[f'{k}.{part}'] = list(t.shape); data.append(t.ravel())
    tmp = path + '.tmp'
    json.dump({'meta': meta, 'shapes': shapes, 'data': base64.b64encode(np.concatenate(data).tobytes()).decode()}, open(tmp, 'w'))
    os.replace(tmp, path)


def read(path):
    b = np.fromfile(path, dtype=np.uint8); o = 0
    def take(n, t):
        nonlocal o
        a = b[o:o + 4 * n].view(t); o += 4 * n; return a
    D, C, K, T, G = take(5, '<i4')
    return dict(d=take(D * 2, '<i4').reshape(D, 2), f=take(D * 4, '<f4').reshape(D, 4), n=take(C, '<i4'), z=take(K, '<i4'), g=take(C * G, '<f4').reshape(C, G), x=take(K * T, '<f4').reshape(K, T))


def merge(fs):
    a = [read(f) for f in fs]
    return {k: np.concatenate([q[k] for q in a]) for k in a[0]}


def batches(B, size):
    """Yields minibatches of whole decisions with candidate and token indices rebuilt."""
    nc = B['d'][:, 0]; c0 = np.concatenate([[0], np.cumsum(nc)]); t0 = np.concatenate([[0], np.cumsum(B['n'])])
    order = np.random.permutation(len(nc))
    for i in range(0, len(order), size):
        ids = np.sort(order[i:i + size])
        cs = np.concatenate([np.arange(c0[j], c0[j + 1]) for j in ids])
        dec = np.repeat(np.arange(len(ids)), nc[ids]); first = np.concatenate([[0], np.cumsum(nc[ids])])[:-1]
        ts = np.concatenate([np.arange(t0[c], t0[c + 1]) for c in cs]); own = np.repeat(np.arange(len(cs)), B['n'][cs])
        t = torch.from_numpy
        yield dict(x=t(B['x'][ts].copy()), z=t(B['z'][ts].copy()), own=t(own), g=t(B['g'][cs].copy()), dec=t(dec), pick=t(first + B['d'][ids, 1]), state=t(first + nc[ids] - 1), f=t(B['f'][ids].copy()))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--minutes', type=float, default=60); ap.add_argument('--episodes', type=int, default=120)
    ap.add_argument('--threads', type=int, default=4); ap.add_argument('--dir', default='training/runs/main')
    ap.add_argument('--out', default='src/ai/weights.json'); ap.add_argument('--resume', default=''); ap.add_argument('--lr', type=float, default=1.2e-3)
    a = ap.parse_args()
    os.makedirs(a.dir, exist_ok=True); torch.manual_seed(1); np.random.seed(1); random.seed(1); torch.set_num_threads(a.threads)
    p = subprocess.Popen(['node', 'dist-tools/rollout.js', str(a.threads)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    dims = json.loads(p.stdout.readline()); net = Net(dims['token'], dims['global']); it0 = 0; runs = 0
    if a.resume:
        ck = torch.load(a.resume); net.load_state_dict(ck['net']); it0 = ck['it']; runs = ck['runs']
    opt = torch.optim.Adam(net.parameters(), lr=a.lr, eps=1e-5)
    past, t0, log = [], time.time(), open(f'{a.dir}/log.jsonl', 'a')
    it = it0
    while time.time() - t0 < a.minutes * 60:
        prog = (time.time() - t0) / (a.minutes * 60)
        cur = f'{a.dir}/cur.json'; export(net, cur, {'iteration': it, 'runs': runs})
        # Curriculum: soft opponents first, then utility specialists and the policy's own history.
        mix = {'utility': 1, 'greedy': 3, 'past': 0} if it < 6 else {'utility': 2, 'greedy': 1, 'past': 1} if it < 20 else {'utility': 3, 'greedy': 0, 'past': 2}
        temp = 1.0
        req = dict(weights=cur, past=random.sample(past, min(3, len(past))), episodes=a.episodes, seed=10_000_000 + it * 1000 % 90000 + it * 1_000_000, temp=temp, keep=.4, mix=mix, out=f'{a.dir}/roll')
        t1 = time.time(); p.stdin.write(json.dumps(req) + '\n'); p.stdin.flush(); st = json.loads(p.stdout.readline()); t2 = time.time()
        B = merge(st['files']); adv = B['f'][:, 3]; B['f'][:, 3] = (adv - adv.mean()) / (adv.std() + 1e-6); runs += st['runs']
        for q in opt.param_groups: q['lr'] = a.lr * (1 - .85 * prog)
        ent_c, S, k = .012 * (1 - .8 * prog), np.zeros(4), 0
        for _ in range(4):
            for m in batches(B, 256):
                lg, v = net(m['x'], m['z'], m['own'], m['g']); n = len(m['f'])
                lg = lg.index_fill(0, m['state'], -1e4)  # the state row is not an action
                mx = torch.full((n,), -1e9).scatter_reduce_(0, m['dec'], lg.detach(), 'amax')
                e = torch.exp(lg - mx[m['dec']]); z = torch.zeros(n).index_add(0, m['dec'], e); lp = lg - mx[m['dec']] - torch.log(z[m['dec']])
                ent = torch.zeros(n).index_add(0, m['dec'], -lp.exp() * lp); new = lp[m['pick']]; old, _, ret, ad = m['f'].T
                r = torch.exp(new - old); pl = -torch.min(r * ad, r.clamp(.8, 1.2) * ad).mean()
                # Value learns both the state (baseline) and the chosen afterstate (leaf estimate for search).
                vl = F.smooth_l1_loss(v[m['pick']], ret) + F.smooth_l1_loss(v[m['state']], ret)
                loss = pl + .5 * vl - ent_c * ent.mean(); opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(net.parameters(), .5); opt.step()
                S += [pl.item(), vl.item(), ent.mean().item(), (old - new).mean().item()]; k += 1
        ev = 1 - np.var(B['f'][:, 2] - B['f'][:, 1]) / (np.var(B['f'][:, 2]) + 1e-9)
        it += 1; S /= k
        row = dict(it=it, runs=runs, wins=st['wins'] / st['runs'], clear=st['clears'] / st['runs'], steps=st['steps'] / st['runs'], pl=S[0], vl=S[1], ent=S[2], kl=S[3], ev=float(ev), mix=mix, sec=[t2 - t1, time.time() - t2])
        log.write(json.dumps(row) + '\n'); log.flush(); print(json.dumps(row), flush=True)
        if it % 8 == 0:
            ck = f'{a.dir}/ck{it}.json'; export(net, ck, {'iteration': it, 'runs': runs}); past.append(ck); torch.save(dict(net=net.state_dict(), it=it, runs=runs), f'{a.dir}/last.pt')
    export(net, a.out, {'iteration': it, 'runs': runs, 'algorithm': 'PPO, afterstate policy, league self-play', 'minutes': round((time.time() - t0) / 60)})
    torch.save(dict(net=net.state_dict(), it=it, runs=runs), f'{a.dir}/last.pt'); p.stdin.close()


if __name__ == '__main__':
    main()
