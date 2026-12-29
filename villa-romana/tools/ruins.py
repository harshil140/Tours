# Run by scene.py inside its own namespace for `"theme": "ruins"`: a fallen city in evening light, grass in its streets, ivy on its walls.
q = Sh('marble'); up_ = q.n('SeparateXYZ', {0: q.n('NewGeometry', out='Normal')}, 2); mc = q.mix(q.math('MULTIPLY', q.n('ObjectInfo', out='Random'), .6), q.mix(q.noise(4., 6., rough=.72), C('#b3a68e'), C('#f3ead6')), C('#cdbb9b')); mc = q.mix(q.ramp(q.noise(2.2, 6., rough=.75), .56, .7, 0, .5), mc, C('#8d846f'))
mc = q.mix(q.ramp(q.math('ADD', q.math('MULTIPLY', up_, .3), q.noise(2.4, 6., rough=.72)), .7, .84, 0, .8), mc, q.mix(q.noise(9., 3.), C('#4f6f2a'), C('#94a848'))); slab = q.surf(mc, .85, q.noise(15., 5.), .45, .03)
q = Sh('claytile'); claytile = q.surf(q.mix(q.ramp(q.noise(3., 5., rough=.7), .55, .72, 0, .6), q.mix(q.n('ObjectInfo', out='Random'), C('#a4502c'), C('#d98a58')), C('#8f8a4a')), .9, q.noise(14., 5.), .4, .03)
q = Sh('basinwater'); basinw = q.surf(q.mix(q.noise(3., 4.), C('#2b7f8c'), C('#7cc9c4')), .08, q.noise(7., 3.), .12, .02, spec=.6); foamw = Sh('foamw').surf(C('#eefaf8'), .6)
IVY = leafmat('ivyleaf', '#2f5424', '#5f8f34', '#a9c95a'); PET = [leafmat('pet%d' % i, *c) for i, c in enumerate((('#c8487a', '#f08cae', '#ffd0de'), ('#c98a1c', '#ffd052', '#fff0a8'), ('#6a5cc0', '#a79cf0', '#e2dcff'), ('#d8d0c0', '#fffaf0', '#ffffff')))]; STEM = leafmat('stemleaf', '#4a7028', '#86aa40', '#c2d868')
def lathe(prof, n_=26):
    a = np.linspace(0, 2 * np.pi, n_, endpoint=False); v = np.array([(r_ * math.cos(t), r_ * math.sin(t), z) for r_, z in prof for t in a]); i = np.arange(n_); j = (i + 1) % n_
    return v, np.concatenate([np.c_[i + k_ * n_, j + k_ * n_, j + (k_ + 1) * n_, i + (k_ + 1) * n_] for k_ in range(len(prof) - 1)])
def turned(S_, u, v, z, prof, mat, n_=26): vv, ff = lathe(prof, n_); return put(mesh('turned', vv, ff, mat, True), Matrix.Translation(S_.p(u, v, z)))
def fluted(S_, u, v, h_, r_=.13, whole=True):              # a column with flutes, on a square base; broken ones end in a ragged top
    S_.bar((u - r_ * 1.45, v, .05), (u + r_ * 1.45, v, .05), r_ * 2.9, .1, slab); turned(S_, u, v, .1, [(r_ * 1.3, 0), (r_ * 1.35, .03), (r_ * 1.08, .07)], slab)
    n_ = 40; a = np.linspace(0, 2 * np.pi, n_, endpoint=False); fl = 1 - .09 * (np.arange(n_) % 4 == 0); ks = 9; V_ = []
    for k_ in range(ks): t = k_ / (ks - 1); R_ = r_ * (1 - .13 * t) * fl; z = .16 + (h_ - .16) * t + (0 if whole or k_ < ks - 1 else .13 * np.sin(a * 1.0 + u * 9) + .04 * np.sin(a * 5)); V_.append(np.c_[R_ * np.cos(a), R_ * np.sin(a), np.broadcast_to(z, n_)])
    V_ = np.concatenate(V_ + [[[0, 0, h_ - (.03 if not whole else 0)]]]); i = np.arange(n_); j = (i + 1) % n_; F_ = np.concatenate([np.c_[i + k_ * n_, j + k_ * n_, j + (k_ + 1) * n_, i + (k_ + 1) * n_] for k_ in range(ks - 1)]); top = np.c_[i + (ks - 1) * n_, j + (ks - 1) * n_, np.full(n_, ks * n_), np.full(n_, ks * n_)]
    put(mesh('fluted', V_, F_, slab, True), Matrix.Translation(S_.p(u, v, 0))); put(mesh('ftop', V_, top[:, :3], slab, False), Matrix.Translation(S_.p(u, v, 0)))
    if whole: turned(S_, u, v, h_, [(r_ * .9, 0), (r_ * 1.25, .06), (r_ * 1.3, .09)], slab); S_.bar((u - r_ * 1.45, v, h_ + .12), (u + r_ * 1.45, v, h_ + .12), r_ * 2.9, .07, slab)
def ivy(S_, a, b_, z0, z1, n_=260, off=.09):                # hangs from the top of a wall in tongues
    a, b_ = np.array(a), np.array(b_); t = rng.random(n_); tong = .45 + .55 * np.abs(np.sin(t * 9 + rng.uniform(0, 6))); z = z1 - (z1 - z0) * rng.random(n_) ** 1.3 * tong; P_ = [S_.p(*(a + (b_ - a) * q_), zz) for q_, zz in zip(t, z)]; leafy([np.array(p_) + [0, -off + rng.normal(0, .02), 0] for p_ in P_], IVY, .045)
def icos_(r_): return IV2 * r_, IF2
def drum(x, y): S_ = Site(x, y, rng.uniform(-.6, .6)); vv, ff = tube((0, 0, 0), (.42, .06, 0), .13, .125, 20); put(mesh('drumlie', np.r_[vv, [[0, 0, 0], [.42, .06, 0]]], np.r_[ff, np.c_[(np.arange(20) + 1) % 20, np.arange(20), np.full(20, 40)], np.c_[np.arange(20) + 20, (np.arange(20) + 1) % 20 + 20, np.full(20, 41)]], slab, True), Matrix.Translation(S_.p(-.2, 0, .1)) @ S_.R.to_4x4()); fluted(S_, .46, .16, .24, .12, False); lump(S_, .1, -.2, .03, .08, .06, .05, slab)
def columns(x, y, turn=0., n_=5):                          # what is left of a temple: a paved floor, columns, a piece of their beam
    S_ = Site(x, y, turn); W_ = .5 * n_; floor(S_, W_ + .3, 1.35, .22); hs = [1.25, 1.25, .62, 1.25, .34, 1.25]
    for i in range(n_): u = -W_ / 2 + W_ * (i + .5) / n_; fluted(S_, u, .46, hs[i], .115, hs[i] > 1)
    u0, u1 = -W_ / 2, -W_ / 2 + W_ * 2 / n_; S_.bar((u0, .46, 1.49), (u1, .46, 1.49), .3, .15, slab); S_.bar((u0 - .04, .46, 1.6), (u1 + .03, .46, 1.6), .36, .07, slab); ivy(S_, (u0, .32), (u1, .32), .85, 1.6, 170, .03)
    fluted(S_, W_ / 2 - .1, -.42, .4, .115, False); vv, ff = tube((0, 0, 0), (.95, .16, 0), .11, .1, 20); put(mesh('fallen', vv, ff, slab, True), Matrix.Translation(S_.p(-W_ / 2 + .3, -.35, .12)))
def arcade(S_, a, b_, h_, th, r_, mat=None):              # one arch of cut stones between two piers
    a, b_ = float(a), float(b_); c_ = (a + b_) / 2; R_ = (b_ - a) / 2
    for i in range(11): t0, t1 = math.pi * i / 11, math.pi * (i + .96) / 11; S_.bar((c_ + math.cos(t0) * (R_ + r_ / 2), 0, h_ + math.sin(t0) * (R_ + r_ / 2)), (c_ + math.cos(t1) * (R_ + r_ / 2), 0, h_ + math.sin(t1) * (R_ + r_ / 2)), th, r_, slab)
def pier(S_, u, h_, w_=.3, th=.36): [S_.bar((u - w_ / 2 * rng.uniform(.95, 1.05), 0, z + .075), (u + w_ / 2 * rng.uniform(.95, 1.05), 0, z + .075), th, .145, slab) for z in np.arange(0, h_ - .05, .15)]
def aqueduct(x0, x1, y, sd):                              # high arches across the land, some of them fallen
    n_ = max(2, round((x1 - x0) / 1.15)); S_ = Site((x0 + x1) / 2, y, 0.); us = np.linspace(-(x1 - x0) / 2, (x1 - x0) / 2, n_ + 1); gone = {(sd * 2 + 1) % n_}; H_ = .95
    for i, u in enumerate(us): pier(S_, u, H_ if not ({i, i - 1} & gone and rng.random() < .5) else rng.uniform(.4, .8))
    for i in range(n_):
        if i in gone: lump(S_, (us[i] + us[i + 1]) / 2, -.25, .06, .2, .14, .11, slab); lump(S_, us[i] + .3, -.1, .05, .13, .12, .09, slab); continue
        a, b_ = us[i] + .15, us[i + 1] - .15; arcade(S_, a, b_, H_, .34, .15); top = H_ + (b_ - a) / 2 + .2
        for z in np.arange(H_ + .05, top, .12):          # the spandrels beside the curve
            q_ = math.sqrt(max(0, ((b_ - a) / 2 + .13) ** 2 - (z - H_) ** 2)); c_ = (a + b_) / 2
            for e0, e1 in ((us[i], c_ - q_), (c_ + q_, us[i + 1])):
                if e1 - e0 > .04: S_.bar((e0, 0, z), (e1, 0, z), .33, .115, slab)
        S_.bar((us[i], 0, top + .02), (us[i + 1], 0, top + .02), .4, .12, slab); [S_.bar((us[i], v, top + .13), (us[i + 1] - rng.uniform(0, .25), v, top + .13), .09, .11, slab) for v in (-.15, .15)]
        if rng.random() < .75: ivy(S_, (us[i], 0), (us[i + 1], 0), H_ - .2, top + .15, 230, .21)
def shell(x, y, turn=0., w_=2.2, d_=1.5):                  # a house without a roof: walls that crumble, a doorway, a corner of clay tiles
    S_ = Site(x, y, turn); a, b_ = w_ / 2, d_ / 2; floor(S_, w_, d_, .3); wall(S_, (-a, b_), (a, b_), 1.05, .5, .17); wall(S_, (-a, -b_), (-a, b_), .95, .6, .17); wall(S_, (a, -b_), (a, b_), .9, .75, .17); wall(S_, (-a, -b_), (-.25, -b_), .6, .8, .17); wall(S_, (.25, -b_), (a, -b_), .45, .85, .17)
    for u in (-.27, .27): S_.bar((u, -b_, 0), (u, -b_, .85), .15, .16, slab)
    S_.bar((-.42, -b_, .92), (.42, -b_, .92), .22, .14, slab); ivy(S_, (-a, b_), (a * .4, b_), .2, 1.05, 300, .1); ivy(S_, (-a, -b_), (-.3, -b_), .05, .55, 130, .1)
    for i in range(int(w_ / .15) - 2):                       # tiles still on the back wall, in ragged rows
        for j_ in range(int(rng.integers(0, 4) if i > 4 else rng.integers(2, 5))): S_.bar((-a + .1 + i * .15, b_ - .02 - j_ * .14, 1.1 - j_ * .055), (-a + .1 + i * .15, b_ - .18 - j_ * .14, 1.06 - j_ * .055), .135, .025, claytile)
    [lump(S_, rng.uniform(-a, a), rng.uniform(-b_ - .3, b_ - .2), .04, rng.uniform(.06, .14), rng.uniform(.06, .12), .07, slab) for _ in range(9)]
def arch(x, y, turn=0.):                                  # an old city gate, half of its crown fallen
    S_ = Site(x, y, turn); pier(S_, -.62, 1.0, .36, .42); pier(S_, .62, .8, .36, .42); c_ = 0.
    for i in range(3, 11): t0, t1 = math.pi * i / 11, math.pi * (i + .96) / 11; S_.bar((math.cos(t0) * .53, 0, 1.0 + math.sin(t0) * .53), (math.cos(t1) * .53, 0, 1.0 + math.sin(t1) * .53), .4, .17, slab)
    lump(S_, .95, -.35, .07, .17, .14, .12, slab); lump(S_, .35, -.45, .05, .12, .1, .08, slab); ivy(S_, (-.8, 0), (-.2, 0), .2, 1.35, 260, .24)
def urn(x, y): S_ = Site(x, y, 0.); S_.bar((-.13, 0, .06), (.13, 0, .06), .26, .12, slab); turned(S_, 0, 0, .12, [(.05, 0), (.045, .05), (.1, .1), (.13, .19), (.1, .26), (.14, .3), (.13, .32), (.09, .31)], slab); blossoms(np.array(S_.p(0, 0, .45)), 26, .1, .07)
def blossoms(c_, n_, wide, tall):
    k_ = PET[rng.integers(4)]; P_ = c_ + rng.normal(0, 1, (n_, 3)) * [wide, wide, tall * .5]; N_ = rng.standard_normal((n_, 3)) * .5 + [0, -.2, 1]; N_ /= np.linalg.norm(N_, axis=1)[:, None]; vv, ff = leaves(P_ + [0, 0, .02], N_, .034, rng); put(mesh('petals', vv, ff, k_, False, {'v': np.repeat(rng.random(n_), 4)}))
    P_ = c_ + rng.normal(0, 1, (n_ * 2, 3)) * [wide, wide, tall * .4] - [0, 0, .03]; N_ = rng.standard_normal((n_ * 2, 3)) * .6 + [0, 0, .7]; N_ /= np.linalg.norm(N_, axis=1)[:, None]; vv, ff = leaves(P_, N_, .036, rng); put(mesh('leaflets', vv, ff, STEM, False, {'v': np.repeat(rng.random(n_ * 2), 4)}))
def flowers(x, y):                                        # wild flowers in loose drifts
    for _ in range(13):
        u, v = x + rng.normal(0, .55), y + rng.normal(0, .55)
        if at(dRoad, u, v)[0] > .5: blossoms(np.array(W3(u, v, at(H, u, v)[0])) + [0, 0, .07], rng.integers(9, 20), .07, .05)
def fountain(x, y):                                       # still running: a wide basin, a bowl on a stem, a small one on top
    S_ = Site(x, y, 0.); q_ = 18
    for i in range(q_): a0, a1 = i / q_ * 6.283, (i + .97) / q_ * 6.283; [S_.bar((math.cos(a0) * r_, math.sin(a0) * r_, z), (math.cos(a1) * r_, math.sin(a1) * r_, z), w_, h_, slab) for r_, z, w_, h_ in ((.98, .04, .3, .08), (.82, .15, .13, .22), (.82, .28, .2, .06))]
    disc = lambda r_, z, m_: put(mesh('disc', np.r_[np.c_[r_ * np.cos(np.arange(40) / 40 * 6.2832), r_ * np.sin(np.arange(40) / 40 * 6.2832), np.zeros(40)], [[0, 0, 0]]], np.c_[np.arange(40), (np.arange(40) + 1) % 40, np.full(40, 40)], m_, False), Matrix.Translation(S_.p(0, 0, z)))
    disc(.78, .2, basinw); turned(S_, 0, 0, .1, [(.17, 0), (.15, .1), (.09, .16), (.08, .42), (.12, .48), (.4, .58), (.44, .64), (.42, .66), (.36, .62), (.001, .6)], slab, 30); disc(.38, .745, basinw); turned(S_, 0, 0, .7, [(.07, 0), (.055, .24), (.09, .28), (.2, .34), (.22, .38), (.19, .38), (.001, .35)], slab, 24); disc(.185, 1.07, basinw)
    for r_, z0, z1, n_, wd in ((.2, 1.08, .76, 7, .011), (.43, .74, .22, 11, .013)):
        for i in range(n_): a = i / n_ * 6.283 + .1; P_ = [S_.p(math.cos(a) * (r_ + .1 * t), math.sin(a) * (r_ + .1 * t), z0 - (z0 - z1) * t * t) for t in np.linspace(0, 1, 6)]; [put(mesh('jet', *tube(p_, n2, wd * .6, wd * .6, 5), foamw, True)) for p_, n2 in zip(P_[:-1], P_[1:])]
    [put(mesh('drop', *icos_(.014), foamw, True), Matrix.Translation(S_.p(rng.normal(0, .3), rng.normal(0, .3), rng.uniform(.24, .3)))) for _ in range(40)]
MOREMAKE = {k_: globals()[k_] for k_ in ('drum', 'columns', 'aqueduct', 'shell', 'arch', 'urn', 'flowers', 'fountain')}
