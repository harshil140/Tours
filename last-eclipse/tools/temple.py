"""The Drowned Temple: three grounds that repeat without a seam (moss, lily pool, carved paving) and the rainforest and ruins that stand on them.
python tools/temple.py [moss pool paving palm ...]. Needs bpy (Python 3.11) and VR_WORK. The props are packed into src/art/temple.webp + src/temple.json."""
import os, sys
_mine = sys.argv[1:]; sys.argv = ['x']; MINE2 = os.path.dirname(os.path.abspath(__file__)); _s = open(os.path.join(MINE2, 'forest.py')).read().split("\nif __name__ == '__main__':")[0]; __file__ = os.path.join(MINE2, 'forest.py'); exec(compile(_s, 'forest.py', 'exec')); ARGS = _mine

# ---------- the grounds ----------
def moss():
    r = np.random.default_rng(212); A, B, D = field_(1.3, 201), field_(.5, 202), field_(.17, 203); d, m, l = rgb_('#0c2a28', '#1c5440', '#4f8f5c'); tone = lambda x, y: ramp3(np.clip(.4 + .17 * at2(A, x, y) + .13 * at2(B, x, y) + .06 * at2(D, x, y), 0, 1), d, m, l); floor(tone, .34)
    k = 260000; x, y = r.uniform(0, P, k), r.uniform(0, P, k); long_ = np.clip(1 + .35 * at2(B, x, y), .5, 1.7); blades(r, x, y, tone, .013, .05 * long_, .06 * long_, 1.5)          # short, thick moss
    for c, n_, sz, th in (('#2c6a48', 2600, .085, .2), ('#3d7f66', 1700, .07, .6), ('#24584f', 2200, .1, -.1), ('#6a8f4a', 500, .06, 1.1)): litter(r, n_, field_(.7, int(n_)), th, (c,), sz)      # broad wet leaves
    flowers(r, field_(.3, 221), 2.35, 7000, '#7fffe0', .018, .15, .9); flowers(r, field_(.28, 223), 2.55, 6000, '#e6d8ff', .024, .17)
    strew(r, 46, ferny(r, leafmat('tmf', '#0f3830', '#2a7a52', '#86c890'), .28, .55)); strew(r, 80, pebbles(r)); light_(.85, 2.4); finish('moss')
def pool():
    r = np.random.default_rng(303); A, B = field_(1.5, 301), field_(.55, 302); d, m, l = rgb_('#061a26', '#0d3340', '#1c5660'); tone = lambda x, y: ramp3(np.clip(.45 + .2 * at2(A, x, y) + .1 * at2(B, x, y), 0, 1), d, m, l); floor(tone, .8)
    PAD = leafmat('tpad', '#12453a', '#2a7350', '#7cbc84'); PINK = leafmat('tlot', '#7a4a90', '#c890c8', '#ffe4f4'); F = field_(.55, 305)
    def pad(cx, cy, R_, a0, z):
        a = np.linspace(a0 + .28, a0 + TAU - .28, 26); v = np.r_[[[cx, -cy / SE, z + .006]], np.c_[cx + np.cos(a) * R_, -cy / SE + np.sin(a) * R_ / 1., np.full(26, z) + r.normal(0, .004, 26)]]; f = np.array([[0, i, i + 1] for i in range(1, 26)])
        put(mesh('pad', v, f, PAD, False, {'v': np.r_[.75, np.full(26, .35) + r.normal(0, .06, 26)]}))
    spots = []
    while len(spots) < 120:
        x, y = r.uniform(.5, P - .5), r.uniform(.5, P - .5); R_ = r.uniform(.08, .27)
        if at2(F, np.array([x]), np.array([y]))[0] > .1 and all(np.hypot(x - a, y - b) > R_ + q for a, b, q in spots): spots.append((x, y, R_))
    for i, (x, y, R_) in enumerate(spots):
        pad(x, y, R_, r.uniform(0, TAU), .012)
        if i % 11 == 0:
            for ring, (n_, ln, up) in enumerate(((8, .17, .05), (6, .12, .1))):
                for j in range(n_): b = j * TAU / n_ + ring * .4; v, f = leaves(np.array([[x + np.cos(b) * ln * .55, -y / SE + np.sin(b) * ln * .55, up]]), norm(np.array([[np.cos(b) * .7, np.sin(b) * .7, .7]])), ln * .62, r); put(mesh('petal', v, f, PINK, False, {'v': np.full(4, .5 + ring * .4)}))
    litter(r, 700, field_(.8, 309), .7, ('#2f6a5a', '#4a3f86'), .04); flowers(r, field_(.25, 311), 2.7, 9000, '#bff4ff', .011, .02, 1.4); light_(.7, 1.6); finish('pool')
def paving():
    r = np.random.default_rng(404); B = field_(.6, 401); d, m, l = rgb_('#0e2a28', '#1e5040', '#4a8458'); tone = lambda x, y: ramp3(np.clip(.4 + .2 * at2(B, x, y), 0, 1), d, m, l); floor(tone, .3)
    q_ = Sh('tflag'); rn = q_.attr('v'); base = q_.mix(rn, C('#35465a'), C('#62788a')); base = q_.mix(q_.math('MULTIPLY', q_.noise(5., 6.), .5), base, C('#3f5066')); mossy = q_.ramp(q_.noise(1.8, 6.), .5, .64, 0, .9); FL = q_.surf(q_.mix(mossy, base, C('#245a46')), .9, q_.noise(10., 7.), .75, .05)
    CARVE = Sh('tcarve').surf(C('#1b2c3a'), .95); SG = glow('tsign', '#63f0d8', 1.5)
    def slab_(x0, y0, x1, y1, h, seed, kind):
        rr = np.random.default_rng(seed); g = .03; pts = []
        for a, b in (((x0 + g, y0 + g), (x1 - g, y0 + g)), ((x1 - g, y0 + g), (x1 - g, y1 - g)), ((x1 - g, y1 - g), (x0 + g, y1 - g)), ((x0 + g, y1 - g), (x0 + g, y0 + g))):
            for t in (0., .12, .5, .88): pts.append(np.array(a) * (1 - t) + np.array(b) * t + rr.normal(0, .014, 2))
        W = np.array(pts); c = W.mean(0); m_ = len(W); tilt = rr.normal(0, .018, 2); hz = lambda U: h + (U - c) @ tilt; top = c + (W - c) * .95
        v = np.r_[np.c_[W[:, 0], -W[:, 1] / SE, 0 * W[:, 0] - .05], np.c_[W[:, 0], -W[:, 1] / SE, hz(W) - .022], np.c_[top[:, 0], -top[:, 1] / SE, hz(top)], [[c[0], -c[1] / SE, h + .003]]]; j = np.arange(m_); jn = (j + 1) % m_; f = np.r_[np.c_[j, jn, m_ + jn], np.c_[j, m_ + jn, m_ + j], np.c_[m_ + j, m_ + jn, 2 * m_ + jn], np.c_[m_ + j, 2 * m_ + jn, 2 * m_ + j], np.c_[2 * m_ + j, 2 * m_ + jn, np.full(m_, 3 * m_)]]
        put(mesh('flag', v, f[:, ::-1], FL, False, {'v': np.full(len(v), rr.random())}))
        line = lambda p, q, mat, w: put(mesh('cv', *tube((p[0], -p[1] / SE, h + .004), (q[0], -q[1] / SE, h + .004), w, w, 6), mat, True))
        if kind:
            w_, ht = x1 - x0, y1 - y0; R_ = min(w_, ht) * .33
            if kind == 1:          # squares within squares
                for q in (R_, R_ * .55): pts_ = [c + [-q, -q], c + [q, -q], c + [q, q], c + [-q, q]]; [line(pts_[i], pts_[(i + 1) % 4], CARVE, .02) for i in range(4)]
            else:                  # a seal: rings and petals
                mat = SG if kind == 3 else CARVE; A_ = np.linspace(0, TAU, 25)
                for q in (R_, R_ * .5): [line(c + q * np.array([np.cos(a), np.sin(a)]), c + q * np.array([np.cos(b), np.sin(b)]), mat, .016 if kind == 3 else .02) for a, b in zip(A_[:-1], A_[1:])]
                for a in np.arange(8) * TAU / 8: line(c + R_ * .58 * np.array([np.cos(a), np.sin(a)]), c + R_ * .9 * np.array([np.cos(a), np.sin(a)]), mat, .022)
    rows = 14; hh = P / rows; n_ = 0
    for j in range(rows):
        x = r.uniform(0, 1.2); start = x; widths = []
        while sum(widths) < P - .75: widths.append(r.choice([.85, 1.15, 1.6], p=[.35, .45, .2]))
        widths = np.array(widths) * P / sum(widths)
        for w_ in widths:
            n_ += 1; x0, x1 = x, x + w_; x = x1
            if r.random() < .06: continue
            kind = 0 if w_ > 1.45 or r.random() > .2 else int(r.choice([1, 2, 3], p=[.5, .34, .16])); h = r.uniform(.05, .085)
            for dx in (-P, 0, P):
                if x1 + dx > -.5 and x0 + dx < P + .5:
                    for dy in (-P, 0, P):
                        if -.5 < j * hh + dy < P + .5: slab_(x0 + dx, j * hh + dy, x1 + dx, (j + 1) * hh + dy, h, 4000 + n_, kind)
    k = 120000; x, y = r.uniform(0, P, k), r.uniform(0, P, k); G = field_(.3, 409); q = at2(G, x, y) > 1.3 + r.normal(0, .35, k); blades(r, x[q], y[q], tone, .0095, .04, .12, 1.5)
    litter(r, 800, field_(.8, 411), .6, ('#2c6a48', '#3d7f66'), .065); strew(r, 16, ferny(r, leafmat('tpf', '#0f3830', '#2a7a52', '#86c890'), .2, .34)); strew(r, 40, pebbles(r)); light_(.85, 2.4); finish('paving')

# ---------- what stands there ----------
STN = Sh('tstone'); _n = STN.n('SeparateXYZ', {0: STN.n('NewGeometry', out='Normal')}, 2); STONE = STN.surf(STN.mix(STN.ramp(STN.math('ADD', _n, STN.math('MULTIPLY', STN.math('SUBTRACT', STN.noise(2.6, 5.), .5), 1.5)), .45, .85, 0, .92), STN.mix(STN.noise(5., 6.), C('#4a586c'), C('#93a6b0')), STN.mix(STN.noise(9., 3.), C('#1f5a40'), C('#63a066'))), .95, STN.noise(12., 6.), .6, .04)
DARK = Sh('tdark').surf(C('#1c2a3a'), .95); TFL = glow('tflame', '#6ff0d0', 2.2)
LEAFJ = leafmat('tj', '#0c3830', '#1f7a4a', '#8cd47a'); LEAFT = leafmat('tk', '#0a3440', '#1c7468', '#80dcb8'); LEAFD = leafmat('tl', '#10283c', '#24566c', '#7cb8c0'); REDL = leafmat('tm', '#4a1448', '#a03a80', '#f4a0c8')
def blade_leaf(base, a, ln, wd, lift, droop, mat, fold=.18, tone=.5, z0=0.):
    """one great leaf: a folded blade along an arching midrib"""
    t = np.linspace(0, 1, 16); mid = np.c_[base[0] + np.cos(a) * ln * t, base[1] + np.sin(a) * ln * t, base[2] + lift * np.sin(t * 1.9) - droop * t ** 2]; w = wd * np.sin(np.pi * np.clip(t * .92 + .04, 0, 1)) ** .75 * (1 - .25 * t); side = np.array([-np.sin(a), np.cos(a), 0])
    L_, R_ = mid + side * w[:, None] + [0, 0, 1] * (w * fold)[:, None], mid - side * w[:, None] + [0, 0, 1] * (w * fold)[:, None]; v = np.concatenate([L_, mid, R_]); n = 16; f = []
    for i in range(n - 1): f += [[i, n + i, n + i + 1], [i, n + i + 1, i + 1], [n + i, 2 * n + i, 2 * n + i + 1], [n + i, 2 * n + i + 1, n + i + 1]]
    val = np.r_[np.clip(tone + .25 * t, 0, 1), np.clip(tone - .28 + .1 * t, 0, 1), np.clip(tone + .1 * t, 0, 1)]; put(mesh('leaf', v, np.array(f), mat, False, {'v': val}))
    curve([tuple(mid[0] + [0, 0, .006]), tuple(mid[5] + [0, 0, .012]), tuple(mid[10] + [0, 0, .012]), tuple(mid[13])], .016 * ln, .004, STEM_, 5)
def bigleaf(seed, n, ln, mat):
    def f():
        r = np.random.default_rng(seed)
        for i in range(n): a = i * 2.4 + r.uniform(-.2, .2); L_ = ln * r.uniform(.65, 1.05); blade_leaf((0, 0, .02 + .02 * (i % 3)), a, L_, L_ * r.uniform(.24, .32), L_ * r.uniform(.45, .85), L_ * r.uniform(.2, .45), mat, .22, r.uniform(.35, .65))
    return f
def palm(seed, H_, ln, mat):
    def f():
        r = np.random.default_rng(seed); lean = r.uniform(-.3, .3); Q = curve([(0, 0, -.05), (lean * .3, .03, H_ * .35), (lean * .8, .05, H_ * .7), (lean, .04, H_)], .13, .075, STEM_, 12); top = np.array(Q[-1])
        for k in range(9): z = .12 + k * (H_ - .2) / 9; q = z / H_; [put(mesh('ring', *tube((lean * q * q + math.cos(a) * (.14 - .05 * q), .04 * q + math.sin(a) * (.14 - .05 * q), z), (lean * q * q + math.cos(a + .6) * (.14 - .05 * q), .04 * q + math.sin(a + .6) * (.14 - .05 * q), z), .016, .016, 5), DARK, True)) for a in np.arange(0, TAU, .6)]
        for i in range(11):
            a = i * TAU / 11 + r.uniform(-.2, .2); L_ = ln * r.uniform(.8, 1.1); t = np.linspace(.06, 1, 15); mid = np.c_[top[0] + np.cos(a) * L_ * t, top[1] + np.sin(a) * L_ * t, top[2] + L_ * (.55 * np.sin(t * 2.0) - .62 * t ** 2)]
            curve([tuple(top), tuple(mid[4]), tuple(mid[9]), tuple(mid[-1])], .022, .005, STEM_, 5)
            for j in range(1, 14):
                p = mid[j]; along = norm(mid[j + 1] - mid[j - 1]); q = j / 14; wl = L_ * .24 * math.sin(math.pi * (.12 + .82 * q))
                for s in (-1, 1): b = a + s * (1.15 - .5 * q); blade_leaf(tuple(p), b, wl, wl * .17, wl * .15, wl * .42, mat, .12, .45 + .2 * (i % 2) - .1 * q)
    return f
def vines(r, pts, mat, n=9, drop=.9):
    for i in range(n):
        p = np.array(pts[r.integers(len(pts))]) + r.normal(0, .08, 3); L_ = drop * r.uniform(.4, 1.); t = np.linspace(0, 1, 30); q = np.c_[p[0] + .06 * np.sin(t * 7 + i), p[1] - .02 * t, p[2] - L_ * t]
        v, f = leaves(np.repeat(q, 3, 0) + r.normal(0, .035, (90, 3)), norm(r.standard_normal((90, 3)) * .5 + [0, -1, .3]), .045, r); put(mesh('vine', v, f, mat, False, {'v': np.repeat(np.clip(.75 - .5 * np.repeat(t, 3) + r.normal(0, .1, 90), 0, 1), 4)}))
def jtree(seed, H_, R_, mat, k=9):
    def f():
        r = np.random.default_rng(seed); Q = trunk(r, H_ * .72, .22, BARK, .16, 9); top = Q[-1]; tops = [((top[0], top[1] + .1, H_ * 1.05), .5 * R_)]
        for i in range(k): a = i * 2.4; d = R_ * (.55 + .2 * (i % 3) / 2); c = (top[0] + math.cos(a) * d, top[1] + math.sin(a) * d * .9, H_ * (.98 - .14 * d / R_) + r.normal(0, .06)); tops.append((c, R_ * r.uniform(.27, .4))); curve([Q[8 + i % 4], tuple((np.array(Q[-1]) + c) / 2), c], .07, .02, BARK, 6)
        P_ = crown(r, tops, mat, 26000, .07, None, 0); vines(r, [c for c, _ in tops if c[1] < top[1] + .2], LEAFD, 16, H_ * .75)
    return f
def block(S_, u, v, z0, w, d, h, mat=None): S_.bar((u - w / 2, v, z0 + h / 2), (u + w / 2, v, z0 + h / 2), d, h, mat or STONE)
def pillar(seed, H_, broken):
    def f():
        r = np.random.default_rng(seed); S_ = O2(); block(S_, 0, 0, 0, .62, .52, .14); block(S_, 0, 0, .14, .5, .42, .1); z = .24
        while z < H_ - .01:
            h = min(.34, H_ - z); du = r.normal(0, .012); block(S_, du, 0, z, .36, .32, h - .018); block(S_, du, 0, z + h - .05, .41, .36, .05)
            for q in (.3, .55): block(S_, du, -.165, z + h * q, .2, .012, .028, DARK)
            z += h
        if broken: lump(S_, .03, 0, H_ + .03, .17, .14, .12, STONE); block(S_, .46, -.12, 0, .34, .3, .22); lump(S_, -.4, .06, .06, .13, .11, .09, STONE)
        else: block(S_, 0, 0, H_, .52, .44, .1); block(S_, 0, 0, H_ + .1, .66, .54, .11); ob(S_, 0, 0, H_ + .21, [(.2, 0), (.22, .06), (.14, .14), (.05, .2), (.001, .3)], STONE, 8)
        vines(r, [(-.18, -.2, H_ * .95), (.2, -.19, H_ * .7)], LEAFJ, 5, H_ * .6); leafy([(r.uniform(-.34, .34), r.uniform(-.3, -.2), r.uniform(.02, .2)) for _ in range(260)], LEAFJ, .035)
    return f
def head():
    """a great stone face, calm, eyes closed, half sunk into the earth"""
    r = np.random.default_rng(5); S_ = O2(); ov = lambda u, v, z, a, b, c, mat=STONE: put(mesh('hd', IV2 * [a, b, c] + np.array(S_.p(u, v, z)), IF2, mat, True))
    ov(0, .08, .5, .56, .42, .66); ov(0, -.05, .42, .46, .34, .52)
    for s in (-1, 1):
        ov(s * .56, .1, .46, .09, .08, .26); ov(s * .2, -.33, .46, .13, .06, .065)
        curve([S_.p(s * .06, -.41, .62), S_.p(s * .2, -.43, .67), S_.p(s * .36, -.36, .62)], .035, .022, STONE, 8); curve([S_.p(s * .09, -.395, .455), S_.p(s * .2, -.405, .43), S_.p(s * .31, -.375, .455)], .013, .009, DARK, 6)
    curve([S_.p(0, -.41, .63), S_.p(0, -.47, .42), S_.p(0, -.49, .3)], .035, .07, STONE, 10); ov(0, -.385, .175, .17, .06, .042); ov(0, -.375, .11, .13, .055, .037); curve([S_.p(-.17, -.425, .15), S_.p(0, -.44, .142), S_.p(.17, -.425, .15)], .009, .009, DARK, 6)
    for i, (w, h, z) in enumerate(((1.12, .12, .9), (.86, .14, 1.02), (.56, .14, 1.16), (.3, .14, 1.3))): block(S_, 0, .06, z, w, .62 - i * .1, h)
    ov(0, .06, 1.5, .09, .09, .13)
    vines(r, [(-.45, -.3, .95), (.5, -.25, .9)], LEAFJ, 6, .6); leafy([(r.uniform(-.7, .7), r.uniform(-.55, -.3), r.uniform(.0, .14)) for _ in range(500)], LEAFJ, .042)
def stupa():
    r = np.random.default_rng(9); S_ = O2(); z = 0
    for w, h in ((1.15, .2), (.92, .18), (.72, .16)): block(S_, 0, 0, z, w, w * .72, h - .02); block(S_, 0, 0, z + h - .05, w + .07, w * .72 + .06, .05); z += h
    ob(S_, 0, 0, z, [(.3, 0), (.34, .12), (.32, .28), (.22, .42), (.09, .48), (.11, .52), (.06, .56), (.075, .64), (.035, .68), (.045, .76), (.001, .9)], STONE, 24); block(S_, 0, -.33, .56, .2, .06, .26, DARK); ov_ = put(mesh('gl', IV2 * [.05, .03, .08] + np.array(S_.p(0, -.36, .66)), IF2, TFL, True))
    vines(r, [(-.45, -.35, .5), (.4, -.34, .36)], LEAFJ, 6, .42); leafy([(r.uniform(-.62, .62), r.uniform(-.46, -.34), r.uniform(.0, .12)) for _ in range(420)], LEAFJ, .038)
def gate():
    r = np.random.default_rng(13); S_ = O2()
    for u in (-.82, .82):
        z = 0
        for h, w in ((.18, .62), (.5, .46), (.08, .56), (.5, .42), (.08, .54)): block(S_, u, 0, z, w, .42, h - .012); z += h
        for q in (.35, .9): block(S_, u, -.215, q, .22, .012, .2, DARK); block(S_, u, -.224, q + .05, .09, .012, .09)
    for i, (w, h) in enumerate(((2.35, .2), (1.85, .16), (1.3, .15), (.75, .15), (.3, .14))): z = 1.34 + sum((.2, .16, .15, .15, .14)[:i]); block(S_, r.normal(0, .015), 0, z, w, .46 - i * .04, h - .014); block(S_, 0, 0, z + h - .04, w + .08, .5 - i * .04, .035)
    ob(S_, 0, 0, 2.14, [(.07, 0), (.09, .08), (.001, .22)], STONE, 10); put(mesh('gm', IV2 * [.07, .03, .07] + np.array(S_.p(0, -.25, 1.43)), IF2, TFL, True))
    vines(r, [(-.95, -.25, 1.36), (-.55, -.25, 1.36), (.65, -.24, 1.36), (1.05, -.24, 1.36)], LEAFJ, 14, 1.0)
def lantern_():
    S_ = O2(); r = np.random.default_rng(17); block(S_, 0, 0, 0, .46, .4, .1); block(S_, 0, 0, .1, .2, .18, .5); block(S_, 0, 0, .6, .4, .34, .08); block(S_, 0, 0, .68, .18, .16, .22, TFL)
    for u in (-.13, .13): block(S_, u, -.11, .68, .05, .05, .22); block(S_, u, .11, .68, .05, .05, .22)
    block(S_, 0, 0, .9, .52, .44, .09); block(S_, 0, 0, .99, .34, .3, .09); ob(S_, 0, 0, 1.08, [(.09, 0), (.11, .05), (.001, .18)], STONE, 8); leafy([(r.uniform(-.26, .26), r.uniform(-.24, -.18), r.uniform(.0, .14)) for _ in range(160)], LEAFJ, .03)
def rubble():
    r = np.random.default_rng(23); S_ = O2()
    for u, v, w, h, a in ((-.2, 0, .5, .24, .2), (.32, .05, .36, .3, -.35), (.05, -.2, .26, .14, .6), (-.46, -.1, .2, .12, -.2)): S_.bar((u - math.cos(a) * w / 2, v - math.sin(a) * w / 2, h / 2), (u + math.cos(a) * w / 2, v + math.sin(a) * w / 2, h / 2 + r.uniform(-.03, .05)), .28, h, STONE)
    leafy([(r.uniform(-.5, .5), r.uniform(-.3, .1), r.uniform(.0, .1)) for _ in range(300)], LEAFJ, .04)
def lotus():
    r = np.random.default_rng(29); PAD = leafmat('tpad2', '#12453a', '#2f7d54', '#8ccc8c'); PINK = leafmat('tlot2', '#8a4a96', '#d898c8', '#fff0fa')
    for x, y, R_ in ((0, 0, .3), (.42, .12, .2), (-.36, -.14, .17)):
        a = np.linspace(.3, TAU - .3, 26) + r.uniform(0, 6); v = np.r_[[[x, y, .03]], np.c_[x + np.cos(a) * R_, y + np.sin(a) * R_, np.full(26, .022)]]; put(mesh('pad', v, np.array([[0, i, i + 1] for i in range(1, 26)]), PAD, False, {'v': np.r_[.7, np.full(26, .35)]}))
    for ring, (n_, ln, lift) in enumerate(((10, .25, .08), (8, .19, .15), (5, .12, .19))):
        for j in range(n_): b = j * TAU / n_ + ring * .35; blade_leaf((0, 0, .05), b, ln, ln * .3, lift, lift * .3, PINK, .35, .5 + ring * .18)
    put(mesh('heart', IV2 * [.045, .045, .035] + np.array([0, 0, .13]), IF2, glow('tlh', '#ffe9a0', 1.3), True))
TP = {'jtree1': (jtree(41, 2.4, 1.35, LEAFJ, 10), 1.8, 3.6), 'jtree2': (jtree(47, 2.0, 1.1, LEAFD, 8), 1.55, 3.1), 'palm1': (palm(51, 1.9, 1.15, LEAFT), 1.55, 3.3), 'palm2': (palm(57, 1.35, .9, LEAFJ), 1.25, 2.5),
      'leaf1': (bigleaf(61, 9, 1.0, LEAFJ), 1.15, 1.5), 'leaf2': (bigleaf(67, 7, .8, LEAFT), .95, 1.3), 'leaf3': (bigleaf(71, 8, .5, REDL), .65, .85), 'fern': (ferns(190, 3), 1.2, 1.1), 'fern1': (ferns(194, 1), .9, .9), 'bells': (bells(14, '#6cf0d0', 1.3), .8, 1.1), 'tuft': (tufts(13, LEAFJ), .7, .8),
      'pillar': (pillar(2, 1.5, False), .9, 2.3), 'broken': (pillar(3, .8, True), .9, 1.5), 'head': (head, 1.2, 2.0), 'stupa': (stupa, 1.0, 1.9), 'gate': (gate, 1.6, 2.9), 'lantern': (lantern_, .6, 1.6), 'rubble': (rubble, .9, .9), 'lotus': (lotus, .8, .8)}

if __name__ == '__main__':
    import json
    for n in ARGS or ['moss', 'pool', 'paving', *TP]:
        bpy.data.batch_remove(list(COL.objects)); rng = np.random.default_rng(abs(hash_(n)) % 9999)
        if n in ('moss', 'pool', 'paving'): {'moss': moss, 'pool': pool, 'paving': paving}[n](); continue
        light_(.9, 2.6); fn, hw, up = TP[n]; fn(); g_ = put(mesh('catch', [(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [[0, 1, 2, 3]], catchm, False)); g_.is_shadow_catcher = True; ppt = 150; b = (-hw, -up, hw * 1.9, hw * .75); im = view_(*b, ppt, SPP, os.path.join(WORK_, 'e_' + n + '.png'))
        a = np.asarray(im).astype(float).copy(); shade = np.clip(1 - a[..., :3].max(-1) / 26, 0, 1); a[..., :3] = a[..., :3] * (1 - shade[..., None]) + np.array([10, 10, 38]) * shade[..., None]; a[..., 3] *= 1 - .42 * shade; a[a[..., 3] < 7] = 0; im = Image.fromarray(a.clip(0, 255).astype('uint8')); q = im.getchannel('A').getbbox(); im.crop(q).save(os.path.join(WORK_, 't_' + n + '.png'))
        json.dump([q[2] - q[0], q[3] - q[1], round(-b[0] * ppt - q[0], 1), round(-b[1] * ppt - q[1], 1), ppt], open(os.path.join(WORK_, 't_' + n + '.json'), 'w')); print('prop', n, flush=True)
    # pack every prop rendered so far into one picture
    have = sorted((n for n in TP if os.path.exists(os.path.join(WORK_, 't_' + n + '.png'))), key=lambda n: -json.load(open(os.path.join(WORK_, 't_' + n + '.json')))[1])
    if have:
        W = 2048; x = y = 2; row = 0; place = {}; ims = {n: Image.open(os.path.join(WORK_, 't_' + n + '.png')) for n in have}
        for n in have:
            im = ims[n]
            if x + im.width + 2 > W: x = 2; y += row + 2; row = 0
            place[n] = (x, y); x += im.width + 2; row = max(row, im.height)
        sheet = Image.new('RGBA', (W, y + row + 2)); meta = {}
        for n in have: sheet.paste(ims[n], place[n]); q = json.load(open(os.path.join(WORK_, 't_' + n + '.json'))); meta['p_t_' + n] = [place[n][0], place[n][1], *q]
        sheet.save(os.path.join(OUTD, 'temple.webp'), quality=90, method=5); json.dump(meta, open(os.path.join(OUTD, '..', 'temple.json'), 'w'), sort_keys=True); print('sheet', sheet.size, len(meta))
