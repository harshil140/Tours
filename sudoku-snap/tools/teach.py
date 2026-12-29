"""Teaches the small net of read.js to name printed digits: python tools/teach.py <folder with .woff2/.ttf fonts> . Writes src/digits.js. Needs torch numpy pillow scipy fonttools brotli"""
import sys, os, glob, io, json, base64, math
import numpy as np, torch, torch.nn as nn
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont
from scipy import ndimage as nd
torch.manual_seed(1); torch.set_num_threads(4); r = np.random.default_rng(1); H = os.path.dirname(os.path.abspath(__file__)); F = []
for p in sorted(glob.glob(os.path.join(sys.argv[1], '**', '*.woff2'), recursive=True)): f = TTFont(p); f.flavor = None; b = io.BytesIO(); f.save(b); F.append((os.path.basename(p), b.getvalue()))
hold = [f for f in F if any(k in f[0] for k in ('hind', 'tinos', 'karla', 'barlow'))]; F = [f for f in F if f not in hold]; print(len(F), 'fonts to learn,', len(hold), 'kept for the exam')
BIG = {}
def big(f, d):       # the digit, large and clean
    k = (f[0], d)
    if k not in BIG: ft = ImageFont.truetype(io.BytesIO(f[1]), 120); im = Image.new('L', (200, 220), 0); ImageDraw.Draw(im).text((50, 20), str(d), font=ft, fill=255); b = im.getbbox(); BIG[k] = np.asarray(im.crop((b[0] - 14, b[1] - 14, b[2] + 14, b[3] + 14)), 'float32') / 255
    return BIG[k]
def sample(f, d):    # as a phone sees it in a newspaper: small, blurred, tilted, uneven ink, specks, a piece of a line beside it
    a = big(f, d); t = r.uniform(-.13, .13); sh = r.uniform(-.16, .16); ax, ay = r.uniform(.85, 1.18), r.uniform(.88, 1.12); size = r.uniform(17, 36); s = (a.shape[0] - 28) / size; m = np.array([[math.cos(t) / ay, -math.sin(t)], [math.sin(t) + sh, math.cos(t) / ax]]) * s; n = 48; c = np.array(a.shape) / 2; a = nd.gaussian_filter(a, s * .42); g = nd.affine_transform(a, m, offset=c - m @ np.array([n / 2, n / 2]) + r.uniform(-.4, .4, 2) * s, output_shape=(n, n), order=1)
    q = r.random()
    if q < .22: g = nd.grey_dilation(g, 2) * .7 + g * .3
    elif q < .36: g = nd.grey_erosion(g, 2) * .5 + g * .5
    g = nd.gaussian_filter(g, r.uniform(.25, 1.15)); g = g * (1 - r.uniform(0, .45) * np.clip(nd.gaussian_filter(r.standard_normal((n, n)), 2) * 3, 0, 1)); v = 1 - g * r.uniform(.45, .95) + r.normal(0, r.uniform(.005, .05), (n, n)); v += (np.mgrid[:n, :n][r.integers(2)] / n - .5) * r.uniform(-.14, .14)
    if r.random() < .12: x = r.integers(3, n - 3, 2); v[x[0]:x[0] + r.integers(1, 3), x[1]:x[1] + r.integers(1, 3)] -= .4
    paper, ink = np.percentile(v, 80), np.percentile(v, 1.5); b = v < paper - (paper - ink) * r.uniform(.36, .48); L, k = nd.label(b, np.ones((3, 3)))
    if not k: return None
    sz = nd.sum(b, L, range(1, k + 1)); L = np.isin(L, [i + 1 for i in range(k) if sz[i] >= 7]); ys, xs = np.where(L)
    if len(ys) < 12: return None
    y0, y1, x0, x1 = ys.min() + r.integers(-1, 2) * (r.random() < .3), ys.max(), xs.min(), xs.max() + r.integers(-1, 2) * (r.random() < .3); h, w = y1 - y0 + 1, x1 - x0 + 1; k = max(w, h) / 22; cy, cx = y0 + h / 2 - .5, x0 + w / 2 - .5; o = np.zeros((28, 28)); u, z = np.mgrid[:28, :28]
    for a_ in (-.25, .25):
        for b_ in (-.25, .25): X, Y = cx + (z - 13.5 + a_) * k, cy + (u - 13.5 + b_) * k; p = nd.map_coordinates(v, [Y, X], order=1, mode='nearest'); p[(X < x0 - 1.5) | (Y < y0 - 1.5) | (X > x0 + w + .5) | (Y > y0 + h + .5)] = paper; o += p / 4
    return np.clip((paper - o) / (paper - ink), 0, 1)
def heap(fonts, n):
    X, Y = [], []
    while len(X) < n:
        d = int(r.integers(1, 10)); s = sample(fonts[r.integers(len(fonts))], d)
        if s is not None: X.append(s); Y.append(d - 1)
    return torch.tensor(np.array(X), dtype=torch.float32)[:, None], torch.tensor(Y)
A, B, HID = 10, 20, 48
net = nn.Sequential(nn.Conv2d(1, A, 3), nn.ReLU(), nn.MaxPool2d(2), nn.Conv2d(A, B, 3), nn.ReLU(), nn.MaxPool2d(2), nn.Flatten(), nn.Dropout(.25), nn.Linear(B * 25, HID), nn.ReLU(), nn.Linear(HID, 9)); X, Y = heap(F, int(os.environ.get('N', 36000))); E = heap(hold, 4000); print('heap', X.shape, flush=True); opt = torch.optim.AdamW(net.parameters(), 2e-3, weight_decay=1e-3); T = 26; sch = torch.optim.lr_scheduler.OneCycleLR(opt, 4e-3, total_steps=T * (len(X) // 128 + 1))
for e in range(T):
    net.train(); P = torch.randperm(len(X))
    for i in range(0, len(X), 128): q = P[i:i + 128]; l = nn.functional.cross_entropy(net(X[q]), Y[q], label_smoothing=.03); opt.zero_grad(); l.backward(); opt.step(); sch.step()
net.eval(); p = net(E[0]).argmax(1); print('exam, fonts never seen: %.2f %%' % (100 * (p == E[1]).float().mean()), 'wrong:', [(int(a) + 1, int(b) + 1) for a, b in zip(E[1], p) if a != b][:14])
parts, out = [], b''
for k, v in (('w1', net[0].weight), ('b1', net[0].bias), ('w2', net[3].weight), ('b2', net[3].bias), ('w3', net[8].weight), ('b3', net[8].bias), ('w4', net[10].weight), ('b4', net[10].bias)): a = v.detach().numpy().ravel(); s = float(np.abs(a).max() / 127); parts.append([k, len(a), s]); out += np.round(a / s).astype('int8').tobytes()
open(os.path.join(H, '..', 'src', 'digits.js'), 'w').write("'use strict';\n/* What the small net has learned; made by tools/teach.py */\n(globalThis.SU = globalThis.SU || {}).DIGITS = " + json.dumps(dict(a=A, b=B, h=HID, parts=parts, data=base64.b64encode(out).decode())) + ';\n'); print(len(out) // 1024, 'KB')
