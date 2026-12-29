# Run by scene.py inside its own namespace for `"theme": "garden"`: a palace garden, everything mirrored left and right. Lathe, plaster and shingles come from autumn.py.
exec(compile(open(os.path.join(HERE, 'autumn.py')).read(), 'autumn.py', 'exec'))
def tone(name, a, b_, scale=3., rough=.85): q = Sh(name); return q.surf(q.mix(q.noise(scale, 6., rough=.7), C(a), C(b_)), rough, q.noise(16., 5.), .25, .02)
mq = Sh('marble'); mv = mq.noise(1.6, 8., rough=.72); marble = mq.surf(mq.mix(mq.ramp(mq.math('ABSOLUTE', mq.math('SUBTRACT', mv, .5)), .0, .035, .55, 0), mq.mix(mq.noise(4., 5.), C('#dcd6cb'), C('#fffdf6')), C('#b3aca4')), .45, mq.noise(20., 4.), .12, .02, spec=.4)
wallm = tone('palace', '#e6d9bf', '#fbf4e2'); slate = tiles_ = None
rq_ = Sh('roofblue'); roofb = rq_.surf(rq_.mix(rq_.n('ObjectInfo', out='Random'), C('#4a6a86'), C('#7c9cb4')), .6, rq_.noise(14., 5.), .35, .03, spec=.3); goldm = Sh('goldm').surf(C('#dca63a'), .32, spec=.8); glassd = Sh('glassd').surf(C('#5b7788'), .15, spec=.7)
petal = {k_: Sh('pet' + k_).surf(C(v), .75) for k_, v in {'red': '#d8283c', 'pink': '#f27a9c', 'blush': '#ffc4d2', 'white': '#fffaf2', 'gold': '#ffce4a', 'lav': '#a884e0', 'deep': '#7446b8'}.items()}
BOX = leafmat('box', '#2c5f22', '#559a34', '#9fcf5c'); IV0, IF0 = icos(1)
def P_(x, y, z): return np.array([x, -y / SE, at(H, x, y)[0] / CE + z])
def hedge(pts, h_=.16, w_=.15, dens=5200, mat=None):      # a clipped hedge along a line of ground points: leaf by leaf over a dark core
    pts = np.asarray(pts, float); s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]; L_ = s_[-1]
    if L_ < .06: return
    q = lambda t: np.c_[np.interp(t, s_, pts[:, 0]), np.interp(t, s_, pts[:, 1])]; e = q(np.array([0., L_])); m_ = max(2, int(L_ / .12) + 1); t = np.linspace(0, L_, m_); c_ = q(t); g_ = np.gradient(c_, axis=0); g_ /= np.hypot(*g_.T)[:, None] + 1e-9; nx = np.c_[-g_[:, 1], g_[:, 0]]
    ring = [c_ - nx * w_ * .46, c_ + nx * w_ * .46]; V_ = np.concatenate([np.array([P_(*p, 0.) for p in ring[0]]), np.array([P_(*p, h_ * .93) for p in ring[0]]), np.array([P_(*p, h_ * .93) for p in ring[1]]), np.array([P_(*p, 0.) for p in ring[1]])]); i = np.arange(m_ - 1)
    put(mesh('core', V_, np.concatenate([np.c_[i + a * m_, i + 1 + a * m_, i + 1 + (a + 1) * m_, i + (a + 1) * m_] for a in range(3)]), BOX, False, {'v': np.full(len(V_), .12)}))
    r_ = np.random.default_rng(int(abs(pts[0, 0] * 991 + pts[0, 1] * 577 + L_ * 131)) + 5); top_, side_ = w_, h_ * CE + .02; n_ = int(L_ * (top_ + 2 * side_) * dens); t = r_.uniform(0, L_, n_); f = r_.random(n_) * (top_ + 2 * side_); c_ = q(t); d_ = q(np.minimum(t + .02, L_)) - q(np.maximum(t - .02, 0)); d_ /= np.hypot(*d_.T)[:, None] + 1e-9; nx = np.c_[-d_[:, 1], d_[:, 0]]
    on = f < top_; sg = np.where(f < top_ + side_, 1, -1); u = np.where(on, f - w_ / 2, sg * w_ / 2); z = np.where(on, h_, r_.random(n_) * h_); p = c_ + nx * u[:, None]; base = at(H, p[:, 0], p[:, 1]) / CE; P0 = np.c_[p[:, 0], -p[:, 1] / SE, base + z] + r_.normal(0, .006, (n_, 3)); N_ = np.where(on[:, None], [0, 0, 1.], np.c_[nx * sg[:, None] * [1, -1], np.zeros(n_)]) + r_.normal(0, .45, (n_, 3)); N_ /= np.linalg.norm(N_, axis=1)[:, None]
    v, f_ = leaves(P0, N_, .021, r_); put(mesh('hedge', v, f_, mat or BOX, False, {'v': np.repeat(np.clip(.3 + .45 * z / h_ + .25 * on + r_.normal(0, .14, n_), 0, 1), 4)}))
def ring(x, y, rx, ry, a0=0., a1=6.2832, n_=60): t = np.linspace(a0, a1, n_); return np.c_[x + rx * np.cos(t), y + ry * np.sin(t)]
def solidleaf(x, y, shape, n_, mat=None, z0=0.):          # clipped yew: leaves over a turned solid; shape(t) -> radius, height
    r_ = np.random.default_rng(int(abs(x * 97 + y * 31) * 10) + 3); t = r_.random(n_) ** .8; a = r_.uniform(0, 6.2832, n_); R_, Z_ = shape(t); dR, dZ = [(q1 - q0) / .02 for q0, q1 in zip(shape(np.clip(t - .01, 0, 1)), shape(np.clip(t + .01, 0, 1)))]; b_ = P_(x, y, z0)
    P0 = b_ + np.c_[np.cos(a) * R_, np.sin(a) * R_, Z_] + r_.normal(0, .006, (n_, 3)); N_ = np.c_[np.cos(a) * dZ, np.sin(a) * dZ, -dR]; N_ /= np.linalg.norm(N_, axis=1)[:, None] + 1e-9; N_ = N_ * np.sign((N_ * np.c_[np.cos(a), np.sin(a), np.full(n_, .3)]).sum(1))[:, None] + r_.normal(0, .4, (n_, 3)); N_ /= np.linalg.norm(N_, axis=1)[:, None]
    v, f = leaves(P0, N_, .024, r_); put(mesh('yew', v, f, mat or BOX, False, {'v': np.repeat(np.clip(.35 + .4 * (Z_ - Z_.min()) / (np.ptp(Z_) + 1e-6) + r_.normal(0, .15, n_), 0, 1), 4)}))
    q = np.linspace(0, 1, 18); R1, Z1 = shape(q); vv, ff = lathe([(max(.001, a * .93), b * .99) for a, b in zip(R1, Z1)], 20); put(mesh('yewcore', vv, ff, BOX, True, {'v': np.full(len(vv), .1)}), Matrix.Translation(Vector(b_)))
def cone(x, y, s_=1.): solidleaf(x, y, lambda t: ((.24 * (1 - t) ** .9 + .005) * s_, (.04 + .95 * t) * s_), int(5200 * s_ * s_))
def globe(x, y, s_=1., stem=.42, mat=None):               # a standard: a clipped ball on a stem, in a marble tub
    S_ = Site(x, y, 0.); vv, ff = lathe([(.1, 0), (.13, .02), (.115, .05), (.14, .15), (.155, .17), (.12, .17), (.001, .16)], 20); put(mesh('tub', vv, ff, marble, True), Matrix.Translation(S_.o) @ Matrix.Scale(s_, 4)); vv, ff = tube((0, 0, .1 * s_), (0, 0, (stem + .1) * s_), .022 * s_, .018 * s_, 8); put(mesh('stem', vv, ff, bark, True), Matrix.Translation(S_.o))
    solidleaf(x, y, lambda t: (.23 * s_ * np.sin(np.clip(t, .01, .99) * math.pi), (stem + .2 - .23 * np.cos(t * math.pi)) * s_), int(5600 * s_ * s_), mat)
def rosetree(x, y, s_=1., col='pink'):
    globe(x, y, s_); r_ = np.random.default_rng(int(x * 77 + y * 13) % 9999); b_ = P_(x, y, .62 * s_)
    for _ in range(64): d = r_.standard_normal(3); d[2] = d[2] * .8 + .25; d /= np.linalg.norm(d); rose(b_ + d * .235 * s_, r_.uniform(.026, .044) * s_, petal[(col, 'blush', col, 'white')[r_.integers(4)]])
def rose(p, r_, m_): put(ROSE.setdefault(m_.name, mesh('rose', IV0 * [1, 1, .8], IF0, m_, True)), Matrix.Translation(Vector(p)) @ Matrix.Scale(r_, 4))
ROSE = {}
def bed(x, y, rx, ry, cols=('red', 'pink', 'white'), heart=True):      # a flower bed: a low hedge round rings of roses, a globe in the middle
    hedge(ring(x, y, rx, ry), .1, .09); r_ = np.random.default_rng(int(abs(x * 71 + y * 37)) + 9)
    for k_, c_ in enumerate(cols):
        q = 1 - (k_ + .75) / (len(cols) + .9); n_ = int(6.2832 * (rx + ry) / 2 * q / .062)
        for i in range(n_):
            a = i / n_ * 6.2832
            for _ in range(2): u, v = x + math.cos(a) * rx * q + r_.normal(0, .028), y + math.sin(a) * ry * q + r_.normal(0, .024); rose(P_(u, v, r_.uniform(.05, .1)), r_.uniform(.024, .038), petal[c_])
            u, v = x + math.cos(a) * rx * q, y + math.sin(a) * ry * q; put(LEAFB, Matrix.Translation(Vector(P_(u, v, .03))) @ Matrix.Diagonal((.045, .045, .035, 1)))
    if heart: globe(x, y, .8)
LEAFB = mesh('leafb', IV0 * 1., IF0, stemg, True)
def strip(x0, y0, x1, y1, cols=('lav', 'deep', 'lav')):   # long rows of lavender or tulips
    r_ = np.random.default_rng(int(abs(x0 * 53 + y0 * 17)) + 1)
    for k_, c_ in enumerate(cols):
        y = y0 + (y1 - y0) * (k_ + .5) / len(cols)
        for x in np.arange(x0, x1, .034): p = P_(x + r_.normal(0, .012), y + r_.normal(0, .03), 0); h_ = r_.uniform(.09, .16); rose(p + [0, 0, h_], r_.uniform(.018, .028), petal[c_]); put(LEAFB, Matrix.Translation(Vector(p + [0, 0, .035])) @ Matrix.Diagonal((.03, .03, .05, 1)))
def turnm(x, y, prof, m_, n_=40, z=0.): vv, ff = lathe(prof, n_); put(mesh('turned', vv, ff, m_, True), Matrix.Translation(Vector(P_(x, y, z))))
fw_ = Sh('spray'); sprayq = fw_.end(fw_.n('MixShader', {0: fw_.math('MULTIPLY', fw_.attr('thin'), fw_.ramp(fw_.noise(14., 5.), .3, .62, .3, 1.)), 1: fw_.n('BsdfTransparent'), 2: fw_.n('MixShader', {0: .4, 1: fw_.n('BsdfDiffuse', {'Color': C('#eefaff')}), 2: fw_.n('Emission', {'Color': C('#e4f6ff'), 'Strength': .6})})}))
poolm = Sh('poolw'); poolm = poolm.surf(poolm.mix(poolm.noise(3., 5.), C('#2f8fa0'), C('#7fd0d2')), .08, poolm.noise(9., 4.), .35, .03, spec=.6)
def fountain(x, y, s_=1.):                                # three basins of marble, water falling from each
    k_ = lambda prof: [(a * s_, b_ * s_) for a, b_ in prof]
    turnm(x, y, k_([(1.0, 0), (1.0, .05), (.92, .07), (.9, .2), (.98, .23), (.98, .28), (.86, .28), (.84, .12), (.001, .12)]), marble, 56); turnm(x, y, k_([(.85, .215), (.001, .215)]), poolm, 48)
    turnm(x, y, k_([(.2, .1), (.2, .18), (.11, .24), (.09, .5), (.14, .56), (.44, .66), (.47, .7), (.43, .7), (.001, .64)]), marble, 44); turnm(x, y, k_([(.42, .688), (.001, .69)]), poolm, 40); turnm(x, y, k_([(.09, .64), (.06, .72), (.055, .92), (.09, .96), (.23, 1.02), (.25, 1.05), (.22, 1.05), (.001, 1.01)]), marble, 36); turnm(x, y, k_([(.05, 1.0), (.035, 1.1), (.07, 1.15), (.05, 1.21), (.001, 1.25)]), goldm, 20)
    for r0, z0, z1, out in ((.46, .69, .22, .16), (.24, 1.04, .7, .1)):
        for a in np.linspace(0, 6.2832, 22 if r0 > .3 else 12, endpoint=False):
            pts = [(r0 + out * t ** .6, z0 - (z0 - z1) * t ** 1.7) for t in np.linspace(0, 1, 7)]; w_ = .028; v = []
            for q, z in pts:
                for sg in (-1, 1): v.append(((q * math.cos(a) - sg * w_ * math.sin(a)) * s_, (q * math.sin(a) + sg * w_ * math.cos(a)) * s_, z * s_))
            i = np.arange(6)[:, None] * 2; put(mesh('drop', v, (i + [0, 1, 3, 2]), sprayq, True, {'thin': np.repeat(np.linspace(.85, .45, 7), 2)}), Matrix.Translation(Vector(P_(x, y, 0))))
def rim(x, y, rx, ry):                                    # a marble edge round a pond, lilies on it
    n_ = int(3.1416 * (rx + ry) / .17); t = np.linspace(0, 6.2832, n_ + 1)
    for a, b_ in zip(t[:-1], t[1:]):
        p, q = P_(x + rx * math.cos(a + .01), y + ry * math.sin(a + .01), 0), P_(x + rx * math.cos(b_ - .01), y + ry * math.sin(b_ - .01), 0); p[2] = q[2] = .1 / CE + .035; o = beam(p, q, .19, .11); o.data.materials.clear(); o.data.materials.append(marble)
    r_ = np.random.default_rng(int(x * 10)); pad_ = petalpad = stemg
    for i in range(9):
        a = r_.uniform(0, 6.28); q = r_.uniform(.5, .8); u, v = x + rx * q * math.cos(a), y + ry * q * math.sin(a); s_ = r_.uniform(.07, .12); t = np.linspace(.3, 6.0, 18); put(mesh('pad', np.r_[[[0, 0, 0]], np.c_[np.cos(t) * s_, np.sin(t) * s_, np.full(18, .004)]], [[0, j, j + 1] for j in range(1, 18)], PADM, False), Matrix.Translation(Vector((u, -v / SE, WATER / CE + .012))) @ Matrix.Rotation(a, 4, 'Z'))
        if i % 3 == 0: [rose((u + math.cos(k_) * .025, -v / SE + math.sin(k_) * .025, WATER / CE + .035), .024, petal[('blush', 'white')[i % 2]]) for k_ in range(5)]
PADM = Sh('lilypad').surf(C('#4f8f3c'), .5, spec=.3)
def urn(x, y, s_=1., col='red', high=True):
    if high: S_ = Site(x, y, 0.); S_.bar((-.12 * s_, 0, .02), (.12 * s_, 0, .02), .24 * s_, .04, marble); S_.bar((-.095 * s_, 0, .14 * s_), (.095 * s_, 0, .14 * s_), .19 * s_, .22 * s_, marble); S_.bar((-.12 * s_, 0, .26 * s_), (.12 * s_, 0, .26 * s_), .24 * s_, .035, marble)
    z = .27 * s_ if high else 0; turnm(x, y, [(a * s_, b_ * s_) for a, b_ in ((.07, 0), (.04, .04), (.04, .07), (.12, .15), (.14, .24), (.17, .26), (.13, .26), (.001, .24))], marble, 22, z); r_ = np.random.default_rng(int(x * 31 + y * 7) % 999)
    for _ in range(34): a, q = r_.uniform(0, 6.28), .14 * r_.random() ** .5; rose(P_(x, y, z + (.27 + .07 * r_.random()) * s_) + np.array([math.cos(a) * q, math.sin(a) * q, 0]) * s_, r_.uniform(.025, .042) * s_, petal[(col, col, 'white', 'pink')[r_.integers(4)]])
def balustrade(x0, x1, y):                                # a low marble railing, urns at the posts
    S_ = Site(0, y, 0.); n_ = max(1, round((x1 - x0) / 1.5)); xs = np.linspace(x0, x1, n_ + 1)
    for a, b_ in zip(xs[:-1], xs[1:]):
        S_.bar((a, 0, .04), (b_, 0, .04), .13, .07, marble); S_.bar((a, 0, .35), (b_, 0, .35), .13, .055, marble)
        for u in np.arange(a + .16, b_ - .1, .115): turnm(u, y, [(.032, .07), (.045, .14), (.03, .2), (.022, .27), (.032, .33)], marble, 10)
    for i, a in enumerate(xs): S_.bar((a, 0, .02), (a, 0, .44), .17, .17, marble); (urn(a, y - .0, .8, ('red', 'pink')[i % 2], False) if False else turnm(a, y, [(.09, .44), (.1, .47), (.001, .47)], marble, 16)); globe_top(a, y, .47)
def globe_top(x, y, z): turnm(x, y, [(.03, 0), (.03, .02), (.07, .06), (.082, .1), (.06, .15), (.001, .17)], marble, 16, z)
def maze(x0, y0, x1, y1, flip=1):                         # a little hedge maze
    X = lambda u: x0 + (x1 - x0) * (u if flip > 0 else 1 - u); Y = lambda v: y0 + (y1 - y0) * v
    for a, b_, c_, d_ in ((0, 0, 1, 0), (0, 1, .42, 1), (.58, 1, 1, 1), (0, 0, 0, 1), (1, 0, 1, 1), (.16, .2, .84, .2), (.16, .2, .16, .8), (.84, .2, .84, .62), (.32, .8, .84, .8), (.32, .4, .32, .8), (.32, .4, .68, .4), (.68, .4, .68, .62), (.5, .6, .5, .8)): hedge([(X(a), Y(b_)), (X(c_), Y(d_))], .34, .16, 4600)
def win(S_, u, v, z, w_, h_, arch=True, lit=True):
    S_.bar((u, v, z - h_ / 2), (u, v, z + h_ / 2), .02, w_, warm if lit else glassd)
    for sg in (-1, 1): S_.bar((u + sg * w_ / 2, v - .015, z - h_ / 2 - .02), (u + sg * w_ / 2, v - .015, z + h_ / 2 + .02), .04, .03, marble)
    S_.bar((u, v - .015, z - h_ / 2), (u, v - .015, z + h_ / 2), .02, .014, marble); S_.bar((u - w_ / 2 - .03, v - .02, z - h_ / 2 - .02), (u + w_ / 2 + .03, v - .02, z - h_ / 2 - .02), .06, .03, marble); S_.bar((u - w_ / 2 - .03, v - .02, z + h_ / 2 + .03), (u + w_ / 2 + .03, v - .02, z + h_ / 2 + .03), .06, .035, marble)
def wing(S_, u0, u1, d_, h_, rise, seed):                 # a stretch of the palace: two rows of tall windows, a hipped blue roof with round dormers
    r_ = np.random.default_rng(seed); v = -d_ / 2; S_.bar((u0, 0, h_ / 2), (u1, 0, h_ / 2), d_, h_, wallm); S_.bar((u0 - .04, 0, .07), (u1 + .04, 0, .07), d_ + .08, .14, marble)
    for z in (h_ * .52, h_ - .02): S_.bar((u0 - .05, 0, z), (u1 + .05, 0, z), d_ + .1, .055, marble)
    n_ = max(1, round((u1 - u0) / .42)); us = u0 + (np.arange(n_) + .5) * (u1 - u0) / n_
    for u in us: win(S_, u, v - .01, h_ * .28, .15, h_ * .3, True, r_.random() < .55); win(S_, u, v - .01, h_ * .76, .15, h_ * .27, True, r_.random() < .55)
    for u in np.r_[us - (u1 - u0) / n_ / 2, u1]: S_.bar((u, v - .015, .14), (u, v - .015, h_ - .03), .035, .05, marble)
    rows = max(5, int(rise / .06)); sl = d_ * .33
    for q in range(rows):                                 # the steep lower slope, tile by tile
        t0, t1 = q / rows, (q + 1.3) / rows; u = u0 - .06 + sl * t0 * .8
        while u < u1 + .06 - sl * t0 * .8: pw = r_.uniform(.08, .12); b_ = min(u + pw, u1 + .06 - sl * t0 * .8); S_.bar(((u + b_) / 2, v - .06 + sl * t0, h_ + rise * t0 + .02), ((u + b_) / 2, v - .06 + sl * min(1, t1), h_ + rise * min(1, t1) + .005), (b_ - u) * .95, .02, roofb); u += pw
    S_.bar((u0 + sl * .8 - .06, sl / 2 + .02, h_ + rise * .5), (u1 - sl * .8 + .06, sl / 2 + .02, h_ + rise * .5), d_ - sl + .1, rise, roofb); S_.bar((u0 - .05, sl * .6, h_ + rise * .22), (u1 + .05, sl * .6, h_ + rise * .22), d_ - sl * 1.2 + .1, rise * .44, roofb); S_.bar((u0 + sl * .8 - .1, v - .06 + sl, h_ + rise + .02), (u1 - sl * .8 + .1, v - .06 + sl, h_ + rise + .02), .05, .05, goldm)
    for u in us[1::2]: S_.bar((u, v + sl * .25, h_ + rise * .15), (u, v + sl * .25, h_ + rise * .62), .2, .2, wallm); vv, ff = lathe([(.001, 0), (.07, 0), (.07, .02)], 18); put(mesh('eye', vv, ff, warm, True), Matrix.Translation(S_.p(u, v + sl * .25 - .1, h_ + rise * .4)) @ Matrix.Rotation(math.pi / 2, 4, 'X')); S_.bar((u - .13, v + sl * .25 - .02, h_ + rise * .66), (u + .13, v + sl * .25 - .02, h_ + rise * .66), .26, .04, roofb)
def palace(x, y):                                         # the summer palace: a domed middle, two long wings, a pavilion at each end
    S_ = Site(x, y, 0.); wing(S_, -6.1, -1.25, 1.2, 1.35, .62, 1); wing(S_, 1.25, 6.1, 1.2, 1.35, .62, 2)
    for sg in (-1, 1): wing(S_, min(sg * 6.0, sg * 7.6), max(sg * 6.0, sg * 7.6), 1.55, 1.62, .85, 5 + sg)
    wing(S_, -1.3, 1.3, 1.7, 1.75, .3, 9); v = -.85
    for u in (-.95, -.57, -.19, .19, .57, .95): vv, ff = lathe([(.095, 0), (.095, .05), (.07, .08), (.06, 1.42), (.09, 1.46), (.1, 1.52)], 18); put(mesh('column', vv, ff, marble, True), Matrix.Translation(S_.p(u, v - .3, .2)))
    S_.bar((-1.15, v - .24, 1.78), (1.15, v - .24, 1.78), .42, .13, marble); put(mesh('pediment', [tuple(S_.p(*q)) for q in ((-1.2, v - .44, 1.85), (1.2, v - .44, 1.85), (0, v - .44, 2.28), (-1.2, v + .1, 1.85), (1.2, v + .1, 1.85), (0, v + .1, 2.28))], [[0, 1, 2], [3, 5, 4]], marble, False)); put(mesh('slope', [tuple(S_.p(*q)) for q in ((-1.25, v - .48, 1.84), (0, v - .48, 2.31), (0, v + .2, 2.31), (-1.25, v + .2, 1.84), (1.25, v - .48, 1.84), (1.25, v + .2, 1.84))], [[0, 1, 2, 3], [1, 4, 5, 2]], roofb, False)); vv, ff = lathe([(.001, 0), (.13, 0), (.13, .03), (.001, .04)], 24); put(mesh('sun', vv, ff, goldm, True), Matrix.Translation(S_.p(0, v - .45, 2.0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    vv, ff = lathe([(.78, 0), (.78, .3), (.84, .33), (.84, .38), (.74, .4)], 40); put(mesh('drumd', vv, ff, wallm, True), Matrix.Translation(S_.p(0, 0, 2.0)))
    for a in np.arange(0, 6.28, .5236): S_.bar((math.cos(a) * .785, math.sin(a) * .785, 2.08), (math.cos(a) * .785, math.sin(a) * .785, 2.28), .1, .1, warm)
    vv, ff = lathe([(.76, 0), (.74, .18), (.64, .42), (.46, .62), (.22, .76), (.12, .8)], 44); put(mesh('dome', vv, ff, roofb, True), Matrix.Translation(S_.p(0, 0, 2.4))); vv, ff = lathe([(.15, 0), (.15, .04), (.1, .06), (.1, .24), (.15, .27), (.05, .4), (.015, .62), (.001, .66)], 20); put(mesh('lantern', vv, ff, goldm, True), Matrix.Translation(S_.p(0, 0, 3.18)))
    for i in range(4): S_.bar((-1.5 + i * .1, v - .95 + i * .13, .03 + i * .05), (1.5 - i * .1, v - .95 + i * .13, .03 + i * .05), .3, .06, marble)
def swan(x, y, turn=0., lift=None, s_=1.):                # a swan on the water, its neck in a long curve
    S_ = Site(x, y, turn, WATER if lift is None else lift); M_ = Matrix.Translation(S_.o) @ S_.R.to_4x4() @ Matrix.Scale(s_, 4); w_ = petal['white']; iv, if_ = icos(4)
    b_ = iv * [.24, .13, .1]; t = (iv[:, 0] + 1) / 2; b_[:, 2] += .04 + .09 * np.clip(.55 - t, 0, 1) ** 1.3 * 1.6; put(mesh('body', b_, if_, w_, True), M_)
    for sg in (-1, 1): v = iv * [.2, .05, .085]; v[:, 0] -= .05; v[:, 1] += sg * .09; v[:, 2] += .09 + .1 * np.clip(-iv[:, 0], 0, 1); put(mesh('wing', v, if_, w_, True), M_)
    pts = [(.17, 0, .07), (.25, 0, .14), (.26, 0, .24), (.22, 0, .33), (.21, 0, .4), (.245, 0, .45), (.29, 0, .455)]; rr = [.05, .042, .034, .03, .03, .032, .034]
    for (a, r0), (c_, r1) in zip(zip(pts[:-1], rr[:-1]), zip(pts[1:], rr[1:])): put(mesh('neck', *tube(a, c_, r0, r1, 12), w_, True), M_); put(mesh('joint', IV2 * r1 + np.array(c_), IF2, w_, True), M_)
    put(mesh('head', iv * [.05, .036, .036] + [.295, 0, .455], if_, w_, True), M_); put(mesh('beak', *tube((.33, 0, .45), (.4, 0, .43), .018, .008, 10), Sh('beak').surf(C('#f08a2a'), .5), True), M_); put(mesh('mask', iv * [.014, .03, .016] + [.335, 0, .462], if_, iron, True), M_)
def arbour(x, y, w_=1.1, h_=1.0, col='pink'):             # an arch of white lattice, roses climbing over it
    S_ = Site(x, y, 0.); r_ = np.random.default_rng(int(x * 13)); t = np.linspace(0, math.pi, 15); arc = [(-w_ / 2, 0.)] + [(-math.cos(a) * w_ / 2, h_ * .55 + math.sin(a) * w_ * .5) for a in t] + [(w_ / 2, 0.)]
    for d_ in (-.16, .16):
        for (a, za), (b_, zb) in zip(arc[:-1], arc[1:]): S_.bar((a, d_, za), (b_, d_, zb), .035, .035, marble)
    for a, za in arc[1:-1]: S_.bar((a, -.16, za), (a, .16, za), .02, .02, marble)
    for _ in range(260): k_ = r_.integers(len(arc) - 1); q = r_.random(); a = arc[k_][0] * (1 - q) + arc[k_ + 1][0] * q; z = arc[k_][1] * (1 - q) + arc[k_ + 1][1] * q; p = np.array(S_.p(a * 1.04, r_.uniform(-.2, .2), z + r_.normal(0.01, .03))); (rose(p, r_.uniform(.022, .042), petal[(col, 'blush', 'red')[r_.integers(3)]]) if r_.random() < .45 else put(LEAFB, Matrix.Translation(Vector(p)) @ Matrix.Scale(r_.uniform(.03, .05), 4)))
def edging():                                             # low box hedges along every walk, open at the gates, before the castle and where two walks meet
    cuts = [0, int(Z['main'])]; n0 = cuts[1]
    for o in D['others']: q = np.array(o); cuts.append(None)
    ends = []; i0 = 0; step_ = np.hypot(*np.diff(road, axis=0).T); jumps = [0] + [int(j) + 1 for j in np.flatnonzero(step_ > .5)] + [len(road)]
    for a, b_ in zip(jumps[:-1], jumps[1:]):
        r_ = road[a:b_]; g_ = np.gradient(r_, axis=0); g_ /= np.hypot(*g_.T)[:, None]; nx = np.c_[-g_[:, 1], g_[:, 0]]; rest = np.r_[road[:a], road[b_:]]
        for sg in (-1, 1):
            p = r_ + nx * sg * .56; d_ = np.sqrt(((p[:, None, ::3] if False else p[:, None]) - rest[None, ::4])[..., 0] ** 2 + (p[:, None] - rest[None, ::4])[..., 1] ** 2).min(1); own = np.array([np.hypot(*(r_[::3] - q).T).min() for q in p]); ok = (d_ > .62) & (own > .5) & (np.hypot((p[:, 0] - CX) / 2.35, (p[:, 1] - 5.45) / 1.35) > 1) & (np.arange(len(p)) > 22); run = []
            for i in range(len(p) + 1):
                if i < len(p) and ok[i] and (i // 46) % 1 == 0: run.append(p[i])
                elif run: (hedge(run[::3] + [run[-1]], .12, .12, 4200) if len(run) > 8 else None); run = []
MOREMAKE = {k_: v for k_, v in dict(hedge=lambda *a: hedge(*a), cone=cone, globe=globe, rosetree=rosetree, bed=bed, strip=strip, fountain=fountain, rim=rim, urn=urn, balustrade=balustrade, maze=maze, palace=palace, swan=swan, arbour=arbour, edging=edging).items()}
