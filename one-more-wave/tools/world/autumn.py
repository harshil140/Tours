# Run by scene.py inside its own namespace for `"theme": "autumn"`: a mill on the brook, cottages, a pumpkin patch, hay, toadstools.
q = Sh('plaster'); plaster = q.surf(q.mix(q.noise(3., 6., rough=.7), C('#d9c39a'), C('#f6ead0')), .9, q.noise(16., 5.), .35, .03)
q = Sh('shingle'); sr = q.n('ObjectInfo', out='Random'); shingle = q.surf(q.mix(q.ramp(q.noise(2.2, 5., rough=.7), .55, .72, 0, .55), q.mix(sr, C('#8c3c22'), C('#cf7440')), C('#7c8a3c')), .85, q.noise(14., 5.), .4, .03)
q = Sh('oak'); ov = q.n('VectorMath', {0: q.n('TexCoord', out='Object'), 1: (1.2, 9, 9)}, operation='MULTIPLY'); oak = q.surf(q.mix(q.n('TexNoise', {'Vector': ov, 'Scale': 2.2, 'Detail': 5., 'Roughness': .7}), C('#4a2c17'), C('#8a5a30')), .8, q.n('TexNoise', {'Vector': ov, 'Scale': 3., 'Detail': 5.}), .4, .03)
q = Sh('pumpkin'); pump = q.surf(q.mix(q.math('MULTIPLY', q.n('ObjectInfo', out='Random'), .8), q.mix(q.noise(5., 4.), C('#d2560a'), C('#ff8f1e')), C('#f39a2c')), .45, q.noise(20., 3.), .12, .02, spec=.35)
q = Sh('straw'); sv_ = q.n('VectorMath', {0: q.n('TexCoord', out='Object'), 1: (3, 26, 26)}, operation='MULTIPLY'); straw = q.surf(q.mix(q.n('TexNoise', {'Vector': sv_, 'Scale': 2., 'Detail': 5.}), C('#b07f2c'), C('#f7d774')), .95, q.n('TexNoise', {'Vector': sv_, 'Scale': 3., 'Detail': 4.}), .6, .04)
capr = Sh('toadstool').surf(C('#d2311c'), .4, spec=.4); milk = Sh('milk').surf(C('#f7efdc'), .8); coat = Sh('coat').surf(C('#8a3a34'), .9); stemg = Sh('stemg').surf(C('#6f7a34'), .85); warm = glow('warmpane', '#ffbe5c', 2.2)
def lathe(prof, n_=18):
    a = np.linspace(0, 2 * np.pi, n_, endpoint=False); v = np.array([(r_ * math.cos(t), r_ * math.sin(t), z) for r_, z in prof for t in a]); i = np.arange(n_); j = (i + 1) % n_
    return v, np.concatenate([np.c_[i + k_ * n_, j + k_ * n_, j + (k_ + 1) * n_, i + (k_ + 1) * n_] for k_ in range(len(prof) - 1)])
def shingles(S_, w_, d_, h_, rise, over=.16):             # both slopes in staggered rows, a ridge beam on top
    for side in (-1, 1):
        e, r_ = np.array([side * (d_ / 2 + over), h_ - rise * over / (d_ / 2)]), np.array([0, h_ + rise]); rows = max(5, int(np.hypot(*(r_ - e)) / .105)); W_ = w_ / 2 + over * .8
        S_.bar((-W_, (e[0] + r_[0]) / 2, (e[1] + r_[1]) / 2 - .01), (W_, (e[0] + r_[0]) / 2, (e[1] + r_[1]) / 2 - .01), .02, .02, oak)
        put(mesh('under', [tuple(S_.p(u, *(p_ - [0, .015]))) for u, p_ in ((-W_, e), (W_, e), (W_, r_), (-W_, r_))], [[0, 1, 2, 3]], oak, False))
        for q_ in range(rows):
            a_, b_ = e + (r_ - e) * (q_ / rows), e + (r_ - e) * min(1, (q_ + 1.35) / rows); u = -W_ - (q_ % 2) * .05
            while u < W_:
                pw = rng.uniform(.08, .125); u0, u1 = max(u, -W_), min(u + pw, W_); u += pw
                if u1 - u0 > .03: mid_ = (u0 + u1) / 2; S_.bar((mid_, a_[0], a_[1] + .035 + rng.uniform(0, .012)), (mid_ + rng.normal(0, .004), b_[0], b_[1] + .012), (u1 - u0) * .95, .022, shingle)
        for u in (-W_, W_): S_.bar((u, e[0], e[1] + .005), (u, r_[0], r_[1] + .01), .045, .08, oak)
    S_.bar((-w_ / 2 - over, 0, h_ + rise + .035), (w_ / 2 + over, 0, h_ + rise + .035), .08, .06, oak)
def body(S_, w_, d_, h_, rise, stone=.0):                  # plaster between oak timbers on a stone foot
    a, b_ = w_ / 2, d_ / 2; z0 = max(.14, stone); wall(S_, (-a - .02, -b_ - .02), (a + .02, -b_ - .02), z0, 0, .14); wall(S_, (a + .02, -b_), (a + .02, b_), z0, 0, .14); wall(S_, (-a - .02, b_), (-a - .02, -b_), z0, 0, .14)
    S_.bar((-a + .02, 0, h_ / 2), (a - .02, 0, h_ / 2), d_ - .04, h_, plaster)
    for u in (-a + .02, a - .02): put(mesh('gable', [tuple(S_.p(u, v, z)) for v, z in ((-b_, h_ - .01), (b_, h_ - .01), (0, h_ + rise))], [[0, 1, 2]], plaster, False)); S_.bar((u, 0, h_), (u, 0, h_ + rise), .06, .05, oak); S_.bar((u, -b_, h_), (u, b_, h_), .07, .07, oak)
    for u in np.linspace(-a, a, max(3, int(w_ / .42) + 1)): S_.bar((u, -b_, z0), (u, -b_, h_), .06, .06, oak)
    for v in (-b_, 0, b_): [S_.bar((u, v, z0), (u, v, h_), .06, .06, oak) for u in (-a, a)]
    for z in (z0 + .02, h_ - .02): S_.bar((-a, -b_, z), (a, -b_, z), .065, .06, oak)
def pane(S_, u, v, z, w_=.17, h_=.2):
    S_.bar((u - w_ / 2, v, z), (u + w_ / 2, v, z), .03, h_, warm); S_.bar((u - w_ / 2 - .03, v - .015, z - h_ / 2), (u + w_ / 2 + .03, v - .015, z - h_ / 2), .06, .035, oak); S_.bar((u - w_ / 2 - .02, v - .015, z + h_ / 2), (u + w_ / 2 + .02, v - .015, z + h_ / 2), .05, .03, oak)
    S_.bar((u, v - .02, z - h_ / 2), (u, v - .02, z + h_ / 2), .016, .016, oak); S_.bar((u - w_ / 2, v - .02, z), (u + w_ / 2, v - .02, z), .016, .016, oak); [S_.bar((u + s_ * (w_ / 2 + .055), v - .015, z - h_ / 2), (u + s_ * (w_ / 2 + .055), v - .015, z + h_ / 2), .08, .02, coat) for s_ in (-1, 1)]
def door(S_, u, v, h_=.38): S_.bar((u, v - .01, .02), (u, v - .01, h_), .22, .04, coat); S_.bar((u - .13, v - .02, 0), (u - .13, v - .02, h_ + .03), .045, .05, oak); S_.bar((u + .13, v - .02, 0), (u + .13, v - .02, h_ + .03), .045, .05, oak); S_.bar((u - .16, v - .02, h_ + .03), (u + .16, v - .02, h_ + .03), .05, .05, oak); S_.bar((u - .17, v - .13, .03), (u + .17, v - .13, .03), .2, .06, slab)
def chimney(S_, u, v, z0, z1):
    z = z0; c = 0
    while z < z1: [S_.bar((u - .09 + .09 * k_ + .02 * (c % 2), v, z), (u + .09 * k_ + .02 * (c % 2) - .006, v, z), .18, .068, slab) for k_ in (0, 1)]; z += .072; c += 1
    S_.bar((u - .13, v, z), (u + .13, v, z), .26, .05, slab)
def cottage(x, y, turn=0.):
    S_ = Site(x, y, turn); body(S_, 1.45, .9, .52, .5); shingles(S_, 1.45, .9, .52, .5); chimney(S_, .42, .16, .75, 1.35); door(S_, -.12, -.46); pane(S_, -.48, -.47, .3); pane(S_, .32, -.47, .3)
    for u in (-.95, .88): lump(S_, u, -.42, .06, .13, .11, .1, stemg)
    [gourd(S_.p(u, v, 0), k_) for u, v, k_ in ((.62, -.66, .1), (.8, -.6, .075), (-.52, -.66, .085))]; floor(S_, .7, .45, .25, .2) if False else None
WHEEL = []
def watermill(x, y):                                      # stone below, timber above; the wheel stands in the brook in front of it
    S_ = Site(x, y, 0.); body(S_, 1.3, .95, .85, .5, .42); shingles(S_, 1.3, .95, .85, .5); chimney(S_, -.38, .16, 1.1, 1.62); pane(S_, -.42, -.49, .64, .15, .18); door(S_, -.42, -.48, .36)
    # the wheel turns on an axle that comes out of the front wall
    turn_ = float(os.environ.get('OMW_WHEEL', '0')) * math.pi / 180; was = set(COL.objects); hub = np.array([.22, -.78, .3]); R0, R1, W_ = .36, .56, .13; n_ = 12; S_.bar((.22, -.4, .3), (.22, -.95, .3), .07, .07, oak)
    e = lambda t, r_, v: tuple(hub + [math.cos(t) * r_, v, math.sin(t) * r_])
    for i in range(n_):
        t0, t1 = turn_ + i * 2 * math.pi / n_, turn_ + (i + 1) * 2 * math.pi / n_
        for v in (-W_, W_): S_.bar(e(t0, R1 - .05, v), e(t1, R1 - .05, v), .03, .07, wood); S_.bar(e(t0, R0, v), e(t1, R0, v), .025, .045, wood)
        S_.bar(e(t0, R0 - .02, 0), e(t0 + .09, R1 + .03, 0), W_ * 2.1, .022, greywood)
        if i % 2 == 0: [S_.bar(e(t0, .03, v), e(t0, R1 - .05, v), .035, .04, wood) for v in (-W_, W_)]
    WHEEL.append(S_.p(*hub)); WHEEL.extend(o for o in COL.objects if o not in was); print('wheel', S_.p(*hub), flush=True)
    for u in (-.12, .56): S_.bar((u, -.98, -.5), (u + (.3 if u < 0 else -.3), -.98, .28), .06, .06, oak)
    [gourd(S_.p(u, v, 0), k_) for u, v, k_ in ((-.75, -.5, .1), (-.9, -.42, .075))]
def gourd(p_, r_):                                       # ribbed, with a crooked stalk
    n_, m_ = 40, 13; a, t = np.meshgrid(np.linspace(0, 2 * np.pi, n_, endpoint=False), np.linspace(.02, math.pi - .02, m_)); rr = np.sin(t) ** .8 * (1 - .11 * np.abs(np.sin(a * 5)) ** .6 * 0 - .1 * (1 - np.abs(np.sin(a * 5))) ** 2); z = np.cos(t) * .74 - .16 * np.exp(-(np.sin(t) / .35) ** 2) * np.sign(np.cos(t)); i = np.arange(n_); j = (i + 1) % n_
    put(mesh('gourd', np.c_[(rr * np.cos(a)).ravel(), (rr * np.sin(a)).ravel(), z.ravel()] * r_, np.concatenate([np.c_[i + k_ * n_, i + (k_ + 1) * n_, j + (k_ + 1) * n_, j + k_ * n_] for k_ in range(m_ - 1)]), pump, True), Matrix.Translation(p_ + Vector((0, 0, r_ * .66))) @ Matrix.Rotation(rng.uniform(0, 6), 4, 'Z') @ Matrix.Rotation(rng.normal(0, .12), 4, 'X'))
    q_ = np.array(p_) + [0, 0, r_ * 1.2]; vv, ff = tube(q_, q_ + np.array([.12, .05, .42]) * r_, .11 * r_, .07 * r_, 6); put(mesh('stalk', vv, ff, stemg, True))
def pumpkins(x, y): S_ = Site(x, y, rng.uniform(0, 6)); [gourd(S_.p(u, v, 0), k_) for u, v, k_ in ((0, 0, .15), (.24, .05, .11), (.09, -.2, .09), (-.18, .1, .08))]
def patch(x, y):                                          # rows of pumpkins among their broad leaves
    lf = leafmat('vine', '#4d6a24', '#86a23c', '#c4c65a')
    for r_ in range(3):
        for c_ in range(6):
            u, v = x - 1.05 + c_ * .42 + rng.normal(0, .05), y - .38 + r_ * .4 + rng.normal(0, .04); l = at(H, u, v)[0]; gourd(Vector(W3(u, v, l)), rng.uniform(.085, .15))
            m_ = 26; a = rng.uniform(0, 6.28, m_); q_ = rng.uniform(.06, .24, m_); P_ = np.c_[u + np.cos(a) * q_, -v / SE + np.sin(a) * q_, l / CE + rng.uniform(.03, .13, m_)]; N_ = rng.standard_normal((m_, 3)) * .4 + [0, 0, 1]; N_ /= np.linalg.norm(N_, axis=1)[:, None]; vv, ff = leaves(P_, N_, .06, rng); put(mesh('vine', vv, ff, lf, False, {'v': np.repeat(rng.random(m_), 4)}))
def scarecrow(x, y):
    S_ = Site(x, y, .1); S_.bar((0, 0, -.1), (0, 0, .95), .045, .045, oak); S_.bar((-.36, 0, .68), (.36, 0, .7), .04, .04, oak); S_.bar((0, 0, .36), (0, 0, .74), .24, .14, coat); [S_.bar((s_ * .1, 0, .69), (s_ * .33, 0, .66), .1, .1, coat) for s_ in (-1, 1)]; [S_.bar((s_ * .33, 0, .68), (s_ * .43, 0, .66), .06, .05, straw) for s_ in (-1, 1)]; S_.bar((0, 0, .24), (0, 0, .37), .22, .13, straw)
    lump(S_, 0, 0, .86, .1, .1, .1, straw); vv, ff = lathe([(.0, .0), (.2, .0), (.2, .02), (.1, .04), (.07, .13), (.015, .24)]); put(mesh('hat', vv, ff, oak, True), Matrix.Translation(S_.p(0, 0, .92)) @ Matrix.Rotation(.12, 4, 'Y'))
def hay(x, y, turn=0.):                                   # two round bales and a loose heap
    S_ = Site(x, y, turn)
    for u, v, r_ in ((0, 0, .24), (.52, .1, .22)): vv, ff = tube((0, -.17, 0), (0, .17, 0), r_, r_, 26); put(mesh('bale', np.r_[vv, [[0, -.175, 0], [0, .175, 0]]], np.r_[ff, np.c_[(np.arange(26) + 1) % 26, np.arange(26), np.full(26, 52)], np.c_[np.arange(26) + 26, (np.arange(26) + 1) % 26 + 26, np.full(26, 53)]], straw, True), Matrix.Translation(S_.p(u, v, r_ * .94)) @ S_.R.to_4x4())
    lump(S_, .2, -.3, .03, .2, .15, .09, straw)
def cart(x, y, turn=0.):                                  # a hand cart full of the harvest
    S_ = Site(x, y, turn); [S_.bar((-.36, v, .24), (.36, v, .24), .075, .03, oak) for v in np.linspace(-.2, .2, 6)]; [S_.bar((-.38, v, .33), (.38, v, .33), .03, .16, wood) for v in (-.25, .25)]; [S_.bar((u, -.25, .33), (u, .25, .33), .03, .16, wood) for u in (-.38, .38)]; [S_.bar((.36, v, .24), (.85, v, .08), .035, .035, oak) for v in (-.17, .17)]
    for v in (-.31, .31):
        for i in range(12): a0, a1 = i * .5236, (i + 1) * .5236; S_.bar((-.05 + math.cos(a0) * .2, v, .2 + math.sin(a0) * .2), (-.05 + math.cos(a1) * .2, v, .2 + math.sin(a1) * .2), .035, .035, oak)
        for i in range(3): a0 = i * 1.0472; S_.bar((-.05 - math.cos(a0) * .19, v, .2 - math.sin(a0) * .19), (-.05 + math.cos(a0) * .19, v, .2 + math.sin(a0) * .19), .022, .022, wood)
    [gourd(S_.p(u, v, .28), k_) for u, v, k_ in ((-.22, -.08, .12), (.02, .07, .13), (.23, -.05, .11), (-.05, -.14, .09), (-.2, .13, .09), (.24, .14, .08))]
def shrooms(x, y):
    S_ = Site(x, y, rng.uniform(0, 6))
    for u, v, k_ in ((0, 0, 1.), (.13, .05, .7), (-.09, .08, .6), (.05, -.12, .5)):
        vv, ff = lathe([(.022, 0), (.018, .07), (.016, .1)]); put(mesh('stem', vv * k_, ff, milk, True), Matrix.Translation(S_.p(u, v, 0))); vv, ff = lathe([(.0, .085), (.085, .085), (.088, .1), (.07, .135), (.035, .158), (.001, .163)]); put(mesh('cap', vv * k_, ff, capr, True), Matrix.Translation(S_.p(u, v, 0)))
        for a, r_ in ((.3, .05), (1.9, .06), (3.2, .045), (4.4, .062), (5.4, .03)): lump(S_, u + math.cos(a) * r_ * k_, v + math.sin(a) * r_ * k_, (.163 - .5 * r_) * k_ + .006, .011 * k_, .011 * k_, .008 * k_, milk)
def reeds():                                              # rushes and golden sedge along the brook
    rd = leafmat('reed', '#6f7a2a', '#b89a3a', '#ecc860')
    for i in range(0, len(river), 5):
        for side in (-1, 1):
            if rng.random() < .5: continue
            a = river[max(0, i - 4)]; b_ = river[min(len(river) - 1, i + 4)]; t = (b_ - a) / (np.hypot(*(b_ - a)) + 1e-6); x, y = river[i] + np.array([-t[1], t[0]]) * side * rng.uniform(.58, .74)
            if at(dRoad, x, y)[0] < .8 or abs(x - 5.4) < 1.1 and side < 0 or abs(x - 5.5) < .8: continue
            m_ = 34; px, py = x + rng.normal(0, .1, m_), y + rng.normal(0, .05, m_); f_ = rng.uniform(0, 6.28, m_); h_ = rng.uniform(.2, .48, m_); ln = rng.uniform(.03, .16, m_); w_ = .012; l = np.maximum(at(H, px, py), WATER) / CE - .03
            p0 = np.c_[px - np.cos(f_) * w_, -py / SE - np.sin(f_) * w_, l]; p1 = np.c_[px + np.cos(f_) * w_, -py / SE + np.sin(f_) * w_, l]; p2 = np.c_[px - np.sin(f_) * ln, -py / SE + np.cos(f_) * ln, l + h_]; put(mesh('reeds', np.stack([p0, p1, p2], 1).reshape(-1, 3), np.arange(3 * m_).reshape(-1, 3), rd, False, {'v': np.tile([.2, .2, .9], m_)}))
MOREMAKE = {'cottage': cottage, 'watermill': watermill, 'pumpkins': pumpkins, 'patch': patch, 'scarecrow': scarecrow, 'hay': hay, 'cart': cart, 'shrooms': shrooms, 'reeds': reeds}
