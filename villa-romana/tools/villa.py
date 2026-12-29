"""The player's villa: the empty garden, and every part of it on its own, to be laid over it: python tools/villa.py"""
import os; NAME_ = __name__; __name__ = 'kit'; exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'buildings.py')).read(), 'buildings.py', 'exec')); __name__ = NAME_
FRAME = (-8, -4.6, 8, 3.4); PPT = 120
def lawn():
    r_ = np.random.default_rng(8); S_ = Site(0, 0, 0.); put(mesh('soil', [(-14, -9, -.01), (14, -9, -.01), (14, 9, -.01), (-14, 9, -.01)], [[0, 1, 2, 3]], LAWN, False))
    n_ = 330000; x, y = r_.uniform(-9, 9, n_), r_.uniform(-6.5, 8, n_); q = path(x, y) > .06; x, y = x[q], y[q]; n_ = len(x); a = r_.uniform(0, 6.28, n_); w_ = .007; h = r_.uniform(.02, .055, n_); P0 = np.c_[x - np.sin(a) * w_, y + np.cos(a) * w_, np.zeros(n_)]; P1 = np.c_[x + np.sin(a) * w_, y - np.cos(a) * w_, np.zeros(n_)]; P2 = np.c_[x + np.cos(a) * .015, y + np.sin(a) * .015, h]; hue = np.clip(.3 + .4 * (np.sin((x + y * .6) * 3.4) > 0) + r_.normal(0, .1, n_), 0, 1)[:, None]; c_ = np.array(C('#6da23c')[:3]) * hue + np.array(C('#a9cc5e')[:3]) * (1 - hue); put(mesh('grass', np.stack([P0, P1, P2], 1).reshape(-1, 3), np.arange(3 * n_).reshape(-1, 3), blade, False, {'tint': np.repeat(c_, 3, 0) * np.tile([.6, .6, 1.2], n_)[:, None]}))
    for sg in (-1, 1): [hedge([(sg * a0, -b0 * SE), (sg * a1, -b1 * SE)], .34, .24, 3400) for a0, b0, a1, b1 in ((8.6, -3.9, 8.6, 5.6),)]
    [S_.bar((x0, 5.75, .3), (x0 + 1.18, 5.75, .3), .22, .6, CREAM) for x0 in np.arange(-9, 9, 1.2)]; [S_.bar((x0 - .02, 5.75, .62), (x0 + 1.2, 5.75, .62), .32, .06, tileT if False else TERRA) for x0 in np.arange(-9, 9, 1.2)]
    for i in range(34): u = -9.4 + i * .57; cyp(u + r_.normal(0, .08), (6.35 + r_.normal(0, .15)) / 1., r_.uniform(.62, .95)) if i % 3 else None
    for i in range(16): k_ = ('silver', 'oak')[i % 2]; a_, w2 = KINDS[k_][i % 2]; M_ = Matrix.Translation(Vector((-9 + i * 1.22, 7.6 + r_.normal(0, .2), 0))) @ Matrix.Diagonal((.95, .95, .95, 1)); put(a_, M_); put(w2, M_)
def path(x, y):                                           # distance to the gravel walks (Blender ground, y away)
    d1 = np.maximum(np.abs(x) - .55, np.maximum(-9 - y, y - .4)); d2 = np.maximum(np.abs(y + 1.55) - .42, np.abs(x) - 6.8); d3 = np.hypot(x, y + 1.55) - 1.35; d4 = np.minimum(np.maximum(np.abs(np.abs(x) - 6.4) - .4, np.maximum(-1.6 - y, y - 4.6)), 9); return np.minimum(np.minimum(d1, d2), np.minimum(d3, d4))
LAWN = Sh('lawn2'); _p = LAWN.n('SeparateXYZ', {0: LAWN.n('NewGeometry', out='Position')}, 0); LAWN = LAWN.surf(LAWN.mix(LAWN.noise(5., 5.), C('#5c8c34'), C('#8cb44e')), .95)
def walks():
    n_ = 2200; X_, Y_ = np.meshgrid(np.linspace(-9, 9, n_), np.linspace(-7, 6, 1600)); d = path(X_, Y_); i = (np.arange(1599)[:, None] * n_ + np.arange(n_ - 1)).ravel(); f = np.c_[i, i + 1, i + n_ + 1, i + n_]; ok = d.ravel()[f].min(1) < .0; put(mesh('gravel', np.c_[X_.ravel(), Y_.ravel(), np.full(X_.size, .004)], f[ok], GRAVEL, False))
g__ = Sh('gravel'); GRAVEL = g__.surf(g__.mix(g__.noise(30., 4., rough=.7), C('#cbb48c'), C('#f3e4c4')), .95, g__.noise(40., 3.), .4, .02)
def ground(): lawn(); walks()
# ---------- the parts (Blender ground: x right, y away) ----------
HX, HY, W_, D_ = 0, 2.55, 7.6, 2.7                        # the house: middle, width, depth
def at_(x, y): return Site(x, -y * SE, 0.)
def floor_():
    S_ = at_(HX, HY); [S_.bar((-W_ / 2 - .3 + i * .12, 0, .05 + i * .09), (W_ / 2 + .3 - i * .12, 0, .05 + i * .09), D_ + .5 - i * .24, .1, marble) for i in range(3)]
    for i in range(16): [S_.bar((-W_ / 2 + .25 + i * .475 - .21, v, .285), (-W_ / 2 + .25 + i * .475 + .21, v, .285), .42, .012, (marble, ROSE_)[(i + j) % 2]) for j, v in enumerate(np.arange(-D_ / 2 + .25, D_ / 2, .475))]
    [S_.bar((-.75, -D_ / 2 - .42 + i * .11, .04 + i * .06), (.75, -D_ / 2 - .42 + i * .11, .04 + i * .06), .16, .08, marble) for i in range(4)]
def walls_():
    S_ = at_(HX, HY); z = .28
    S_.bar((-W_ / 2 + .25, .55, z + .62), (W_ / 2 - .25, .55, z + .62), D_ - 1.5, 1.24, CREAM); S_.bar((-W_ / 2 + .24, .55, z + .2), (W_ / 2 - .24, .55, z + .2), D_ - 1.48, .4, OCHRE)
    for sg in (-1, 1): S_.bar((sg * (W_ / 2 - .72) - .62, 0, z + .8), (sg * (W_ / 2 - .72) + .62, 0, z + .8), D_ - .25, 1.6, CREAM); S_.bar((sg * (W_ / 2 - .72) - .63, 0, z + .2), (sg * (W_ / 2 - .72) + .63, 0, z + .2), D_ - .23, .4, OCHRE); Q = at_(HX + sg * (W_ / 2 - .72), HY); [wind2(Q, u, -D_ / 2 + .11, z + zz, True) for u in (-.28, .28) for zz in (.72, 1.22)]
    for x in np.linspace(-2.2, 2.2, 9): vv, ff = lathe([(.12, 0), (.12, .05), (.085, .1), (.07, 1.12), (.11, 1.18), (.13, 1.24)], 20); put(mesh('c', vv, ff, marble, True), Matrix.Translation(S_.p(x, -D_ / 2 + .38, z)))
    S_.bar((-2.45, -D_ / 2 + .38, z + 1.31), (2.45, -D_ / 2 + .38, z + 1.31), .3, .16, marble); pane(S_, 0, -.22, z, z + .95, .62, .05, oak); [pane(S_, s * .36, -.24, z, z + 1., .09, .07, marble) for s in (-1, 1)]; pane(S_, 0, -.24, z + .95, z + 1.06, .86, .08, marble); [wind2(S_, u, -.21, z + .68, True) for u in (-1.75, -1.05, 1.05, 1.75)]
def wind2(S_, u, v, z, lit): pane(S_, u, v, z - .15, z + .15, .22, .03, lampw); [pane(S_, u + s * .13, v - .015, z - .17, z + .17, .04, .04, marble) for s in (-1, 1)]; pane(S_, u, v - .015, z + .15, z + .2, .32, .05, marble); pane(S_, u, v - .015, z - .19, z - .15, .32, .06, marble); pane(S_, u, v - .012, z - .15, z + .15, .015, .03, oak); pane(S_, u, v - .012, z - .008, z + .008, .22, .03, oak)
def roof_():
    z = .28; Q = at_(HX, HY + .3); roof0(Q, W_ - 2.75, D_ - 1.05, z + 1.4, .5, .22); S_ = at_(HX, HY); shedy = at_(HX, HY); P_f = -D_ / 2 + .2
    shed0(shedy, -2.42, 2.42, P_f - .12, z + 1.36, .1, z + 1.62)
    for sg in (-1, 1): R_ = Site(HX + sg * (W_ / 2 - .72), -HY * SE, math.pi / 2); roof0(R_, D_ - .25, 1.24, z + 1.6, .42, .16); Q2 = at_(HX + sg * (W_ / 2 - .72), HY); put(mesh('gb', [tuple(Q2.p(u, -D_ / 2 + .125, zz)) for u, zz in ((-.62, z + 1.59), (.62, z + 1.59), (0, z + 2.0))], [[0, 1, 2]], CREAM, False)); ob(Q2, 0, -D_ / 2 + .09, z + 1.72, [(.001, 0), (.1, 0), (.1, .03), (.001, .04)], goldc, 22, Matrix.Rotation(math.pi / 2, 4, 'X'))
def fountain_(): fountain(0, 1.55 * SE, 1.02)
def avenue_(): [cyp(sg * 1.05, v, .72) for sg in (-1, 1) for v in (-3.0, -4.5)]; [cyp(sg * (1.75 + i * .82), -2.32, .5) for sg in (-1, 1) for i in range(0)]; [cyp(sg * 5.7, v, .78) for sg in (-1, 1) for v in (.2, 1.75, 3.3)]
def beds_(): [bed(sg * 3.6, .28 * SE, 1.15, .4, ['red', 'pink', 'white'], True) for sg in (-1, 1)]; [rosetree(sg * u, -.62 * SE * -1 + 1.0 if False else .55, 1.05, c) for sg in (-1, 1) for u, c in ((1.85, 'pink'),)]
def pergola_():
    S_ = at_(-4.35, -3.55); r_ = np.random.default_rng(3)
    for u in np.linspace(-1.5, 1.5, 5):
        for v in (-.5, .5): vv, ff = lathe([(.09, 0), (.09, .04), (.06, .08), (.05, .92), (.085, .98)], 16); put(mesh('c', vv, ff, marble, True), Matrix.Translation(S_.p(u, v, 0)))
        S_.bar((u, -.68, 1.02), (u, .68, 1.02), .07, .07, oak)
    [S_.bar((-1.7, v, 1.08), (1.7, v, 1.08), .05, .05, oak) for v in (-.55, -.18, .18, .55)]
    n_ = 5200; P = np.c_[r_.uniform(-1.7, 1.7, n_), r_.uniform(-.68, .68, n_), 1.12 + .07 * r_.random(n_)] + np.array(S_.p(0, 0, 0)); N_ = r_.normal(0, .35, (n_, 3)) + [0, 0, 1]; N_ /= np.linalg.norm(N_, axis=1)[:, None]; v, f = leaves(P, N_, .045, r_); put(mesh('vine', v, f, BOX, False, {'v': np.repeat(np.clip(r_.normal(.5, .2, n_), 0, 1), 4)}))
    for _ in range(26): p = np.array(S_.p(r_.uniform(-1.6, 1.6), r_.uniform(-.66, -.3), .98)); [put(mesh('grape', IV0 * .022 + p + r_.normal(0, .02, 3) - [0, 0, k * .018], IF0, petal['deep'], True)) for k in range(7)]
    S_.bar((-1.0, 0, .28), (1.0, 0, .28), .34, .05, marble); [S_.bar((u, -.1, .13), (u, .1, .13), .08, .26, marble) for u in (-.7, .7)]; basket(S_, 0, 0, .3, .9, petal['deep']); amphora(S_, .5, .02, .01) if False else None
def pool_():
    S_ = at_(4.35, -3.55); S_.bar((-1.75, 0, .03), (1.75, 0, .03), 1.75, .06, marble); S_.bar((-1.45, 0, .07), (1.45, 0, .07), 1.32, .03, poolm)
    for a, b_ in (((-1.55, -.76), (1.55, -.76)), ((-1.55, .76), (1.55, .76))): S_.bar((*a, .09), (*b_, .09), .2, .1, marble)
    for u in (-1.55, 1.55): S_.bar((u, -.76, .09), (u, .76, .09), .2, .1, marble) if False else [S_.bar((u - .1, v, .09), (u + .1, v, .09), .38, .1, marble) for v in np.arange(-.57, .6, .38)]
    [urn(4.35 + u, 3.55 * SE + v * SE, .95, 'pink') for u in (-1.7, 1.7) for v in (-.95, .95)]
def statue_():
    S_ = at_(0, -3.6 + .0) if False else at_(0, .55); 
    for sg in (-1, 1):
        S_ = at_(sg * 2.3, .72); S_.bar((-.2, 0, .04), (.2, 0, .04), .4, .08, marble); S_.bar((-.15, 0, .27), (.15, 0, .27), .3, .4, marble); S_.bar((-.2, 0, .49), (.2, 0, .49), .4, .06, marble); lion(S_, .52, sg)
def lion(S_, z, sg):                                      # a golden lion lying on its base, looking to the middle
    M_ = Matrix.Translation(S_.p(0, 0, z)) @ Matrix.Scale(1.25, 4); f = -sg; e = lambda c, r_: put(mesh('l', IV2 * np.array(r_) + np.array(c) * [f, 1, 1], IF2, goldc, True), M_)
    e((-.03, 0, .1), (.17, .075, .08)); e((.1, 0, .15), (.085, .085, .11)); e((.14, 0, .25), (.085, .085, .09)); e((.18, 0, .255), (.055, .05, .055)); e((.23, 0, .235), (.03, .032, .025)); [e((.17, s * .05, .03), (.09, .025, .028)) for s in (-1, 1)]; [e((-.12, s * .07, .05), (.07, .035, .055)) for s in (-1, 1)]; [e((.12, s * .06, .33), (.02, .016, .022)) for s in (-1, 1)]
    r_ = np.random.default_rng(2)
    for _ in range(40): a = r_.uniform(0, 6.28); p = np.array([.12 + r_.normal(0, .015), math.cos(a) * .085, .24 + math.sin(a) * .095]); e(p, (.028, .024, .028))
PARTS = {'floor': floor_, 'walls': walls_, 'roof': roof_, 'fountain': fountain_, 'avenue': avenue_, 'beds': beds_, 'pergola': pergola_, 'pool': pool_, 'statue': statue_}
if __name__ == '__main__':
    PX_ = float(os.environ.get('VR_PPT', PPT)); Q_ = int(os.environ.get('VR_SPP', 40)); W2 = lambda: (0, 0, round(16 * PX_), round(8 * PX_))
    if not NAMES or 'all' in NAMES: shot('villa_all', lambda: (ground(), [f() for f in PARTS.values()]), FRAME, PX_, Q_, False, W2()) if 'all' in NAMES else None
    if not NAMES or 'land' in NAMES: shot('villa_land', ground, FRAME, PX_, Q_, False, W2())
    for n, f in PARTS.items():
        if not NAMES or n in NAMES: shot('villa_' + n, {'walls': lambda: (floor_(), walls_()), 'roof': lambda: (floor_(), walls_(), roof_())}.get(n, f), FRAME, PX_, Q_)      # the house is one picture at every stage, so that its shadows fall where they should
