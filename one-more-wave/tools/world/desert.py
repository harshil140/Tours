# Run by scene.py inside its own namespace for `"theme": "desert"`: sandstone, pyramids, tents, camels, jars.
q = Sh('sandstone'); sv = q.n('TexCoord', out='Object'); s1 = q.noise(5., 6., rough=.7); sc_ = q.mix(q.math('MULTIPLY', q.n('ObjectInfo', out='Random'), .6), q.mix(s1, C('#c08f58'), C('#efcf98')), C('#d9a56c')); slab = q.surf(q.mix(q.ramp(q.noise(13., 5., rough=.75), .55, .72, 0, .4), sc_, C('#a9774a')), .92, q.noise(18., 5.), .45, .03)
q = Sh('plain'); plain = q.surf(q.mix(q.noise(5., 6., rough=.7), C('#d3a972'), C('#f8e2b4')), .9, q.noise(18., 5.), .35, .03)
gilt = Sh('gilt'); gilt = gilt.end(gilt.n('BsdfPrincipled', {'Base Color': C('#f2b63a'), 'Metallic': .85, 'Roughness': .32}))
def cloth_(name, a, b_, f=16.): q = Sh(name); u_ = q.n('SeparateXYZ', {0: q.n('TexCoord', out='Object')}, 0); return q.surf(q.mix(q.ramp(q.math('SINE', q.math('MULTIPLY', u_, f)), -.1, .1), C(a), C(b_)), .92, q.noise(9., 4.), .3, .03)
CLOTHS = [cloth_('c1', '#f1dfba', '#b8372c'), cloth_('c2', '#f3e4c4', '#2c7f8a'), cloth_('c3', '#f0d9a6', '#7a3a78')]; RUG = [cloth_('r1', '#a8302c', '#e3a83a', 42.), cloth_('r2', '#24616e', '#e8cf95', 42.)]
clay = Sh('clay'); clay = clay.surf(clay.mix(clay.noise(4., 5.), C('#a8542c'), C('#dd8a50')), .75, clay.noise(16., 4.), .2, .02)
fur = Sh('fur'); fur = fur.surf(fur.mix(fur.noise(6., 5.), C('#b07f48'), C('#e0b67c')), .95, fur.noise(30., 4.), .4, .02)
green_ = Sh('cactus'); green_ = green_.surf(green_.mix(green_.noise(8., 4.), C('#3f7440'), C('#8fb45e')), .8, green_.noise(26., 3.), .3, .02)
def lathe(prof, n_=18):                                 # a turned shape: [(radius, height), ...]
    a = np.linspace(0, 2 * np.pi, n_, endpoint=False); v = np.array([(r_ * math.cos(t), r_ * math.sin(t), z) for r_, z in prof for t in a]); i = np.arange(n_); j = (i + 1) % n_
    return v, np.concatenate([np.c_[i + k_ * n_, j + k_ * n_, j + (k_ + 1) * n_, i + (k_ + 1) * n_] for k_ in range(len(prof) - 1)])
def bent(S_, pts, radii, mat, n_=12):                   # a limb through points, round at the joints
    for (a, b_, r0, r1) in zip(pts, pts[1:], radii, radii[1:]): vv, ff = tube(a, b_, r0, r1, n_); put(mesh('limb', vv, ff, mat, True), Matrix.Translation(S_.o) @ S_.R.to_4x4())
    for p_, r_ in zip(pts, radii): put(mesh('joint', IV2 * r_, IF2, mat, True), Matrix.Translation(S_.p(*p_)))
q = Sh('courses'); cp = q.n('TexCoord', out='Object'); sx_ = q.n('SeparateXYZ', {0: cp}, 0); sy_ = q.n('SeparateXYZ', {0: cp}, 1); sz_ = q.n('SeparateXYZ', {0: cp}, 2); along = q.math('ADD', sx_, sy_)
brick = q.n('TexBrick', {'Vector': q.n('CombineXYZ', {0: along, 1: sz_, 2: 0.}), 'Color1': C('#e3b67c'), 'Color2': C('#f6dba6'), 'Mortar': C('#a8713f'), 'Scale': 1., 'Mortar Size': .007, 'Mortar Smooth': .3, 'Brick Width': .24, 'Row Height': .1}); lum = q.n('RGBToBW', {'Color': brick})
worn_ = q.ramp(q.math('ADD', q.noise(1.6, 6., rough=.7), q.math('MULTIPLY', sz_, -.05)), .5, .64, 0, .55); courses = q.surf(q.mix(worn_, brick, C('#cf9558')), .9, q.math('ADD', q.math('MULTIPLY', lum, 1.6), q.math('MULTIPLY', q.noise(9., 6., rough=.7), .7)), .8, .05)
def giza(x, y, s_=1.):                                  # smooth stone faces, fine courses, a gilded tip, a door at the foot
    S_ = Site(x, y, 0.); W_ = 3.3 * s_ / 2; h_ = 2.7 * s_; k = 40; V_, F_ = [], []; r_ = np.random.default_rng(int(s_ * 100))
    for i in range(k + 1): q_ = W_ * (1 - i / k * .93); V_ += [(-q_, -q_, h_ * i / k * .93), (q_, -q_, h_ * i / k * .93), (q_, q_, h_ * i / k * .93), (-q_, q_, h_ * i / k * .93)]
    for i in range(k): F_ += [[i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j] for j in range(4)]
    put(mesh('giza', V_, F_, courses, False), Matrix.Translation(S_.p(0, 0, -.05))); q_ = W_ * .075; put(mesh('cap', [(-q_, -q_, h_ * .925), (q_, -q_, h_ * .925), (q_, q_, h_ * .925), (-q_, q_, h_ * .925), (0, 0, h_ * 1.02)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], gilt, False), Matrix.Translation(S_.p(0, 0, -.05)))
    f = -W_ - .02; S_.bar((-.15 * s_, f, .2 * s_), (.15 * s_, f, .2 * s_), .2, .4 * s_, iron); [S_.bar((u * s_ - .05 * s_, f - .06, .24 * s_), (u * s_ + .05 * s_, f - .06, .24 * s_), .26, .48 * s_, plain) for u in (-.21, .21)]; S_.bar((-.33 * s_, f - .07, .53 * s_), (.33 * s_, f - .07, .53 * s_), .3, .12 * s_, plain)
    for _ in range(int(16 * s_)): t = r_.uniform(0, 6.28); u, v = np.clip(np.array([math.cos(t), math.sin(t)]) * 1.45, -1.06, 1.06) * W_; g_ = r_.uniform(.05, .1); S_.bar((u - g_, v, .03), (u + g_, v, .03 + r_.normal(0, .02)), g_ * 1.5, g_ * 1.4, slab)      # fallen blocks
def obelisk(x, y, h_=1.5):
    S_ = Site(x, y, 0.); S_.bar((-.2, 0, .05), (.2, 0, .05), .4, .14, slab); S_.bar((-.14, 0, .17), (.14, 0, .17), .28, .12, plain); k_ = lambda r0, z0, r1, z1, m_: put(mesh('shaft', [(sx * r0, sy * r0, z0) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(sx * r1, sy * r1, z1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], m_, False), Matrix.Translation(S_.o))
    k_(.135, .2, .085, h_, plain); k_(.09, h_, .002, h_ + .2, gilt)
    for i in range(int(h_ / .13) - 2): S_.bar((-.045 + .015 * (i % 3), -.128 + .022 * i / 9 - .003, .36 + i * .13), (.045 - .02 * (i % 2), -.128 + .022 * i / 9 - .003, .36 + i * .13), .008, .03, clay)      # cut signs
def colonnade(x, y, turn=0.):                               # columns of a sunken court, half under the sand
    S_ = Site(x, y, turn); floor(S_, 2.0, 1.3, .38, .29)
    for u, v, h2 in ((-.85, .45, 1.2), (-.3, .45, 1.2), (.3, .45, .75), (.85, .45, 1.05), (-.85, -.45, .4), (.85, -.4, .25)): pillar(S_, u, v, h2, .12)
    S_.bar((-1.05, .45, 1.37), (-.1, .45, 1.37), .3, .15, plain); vv, ff = tube((0, 0, 0), (.8, .1, 0), .12, .11, 14); put(mesh('fallen', vv, ff, slab, True), Matrix.Translation(S_.p(-.25, -.3, .1)))
def arch(x, y, turn=0.):
    S_ = Site(x, y, turn)
    for u in (-.6, .6):
        for i in range(6): S_.bar((u - .19 + rng.uniform(-.015, .015), 0, .1 + i * .2), (u + .19 + rng.uniform(-.015, .015), 0, .1 + i * .2), .38, .19, slab)
    S_.bar((-.95, 0, 1.33), (.95, 0, 1.33), .44, .2, plain); S_.bar((-.8, 0, 1.5), (.8, 0, 1.5), .36, .13, slab); vv, ff = lathe([(0, -.02), (.13, -.02), (.13, .02), (0, .02)]); put(mesh('sun', vv, ff, gilt, True), Matrix.Translation(S_.p(0, -.235, 1.33)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
def nomad(x, y, turn=0., s_=1.):                        # a low striped tent on poles, open to the front, rugs before it
    S_ = Site(x, y, turn); m_ = CLOTHS[int(abs(x * 7)) % 3]; a, b_, h_ = .95 * s_, .6 * s_, .72 * s_; u, t = np.meshgrid(np.linspace(-1, 1, 33), np.linspace(-1, 1, 25)); peak = .5 + .5 * np.cos(u * math.pi * 2); z = h_ * (.62 + .38 * peak) * (1 - .55 * abs(t) ** 1.3) - .05 * np.sin(abs(t) * 3.1); z = np.where(t > .5, z * (1 - (t - .5) * 1.7), z)
    i = (np.arange(24)[:, None] * 33 + np.arange(32)).ravel(); put(mesh('tent', np.c_[(u * a).ravel(), (t * b_).ravel(), np.maximum(z, .02).ravel()], np.c_[i, i + 1, i + 34, i + 33], m_, True), Matrix.Translation(S_.o) @ S_.R.to_4x4())
    for u_ in (-1, 0, 1): S_.bar((u_ * a * .97, -b_, 0), (u_ * a * .97, -b_, h_ * .46), .035, .035, wood); S_.bar((u_ * a, 0, h_ * .5), (u_ * a, 0, h_ + .1), .035, .035, wood)
    for u_ in (-1, 0, 1): S_.bar((u_ * a, -b_, h_ * .44), (u_ * a * 1.12, -b_ * 1.6, .02), .012, .012, ropem)
    S_.bar((-a * .7, -b_ * .3, .02), (a * .7, -b_ * .3, .02), b_ * 1.0, .03, RUG[0]); [lump(S_, u_ * a, -b_ * .1, .08, .12, .1, .06, CLOTHS[1]) for u_ in (-.4, .1, .45)]
def rug(x, y, turn=0.): S_ = Site(x, y, turn); S_.bar((-.4, 0, .02), (.4, 0, .02), .5, .03, RUG[1])
def camel(x, y, turn=0., s_=.62):                       # resting on folded legs, a saddle cloth over its hump
    S_ = Site(x, y, turn); e = lambda u, v, z, a, b_, c, m_=fur: put(mesh('part', IV * [a * s_, b_ * s_, c * s_], IF, m_, True), Matrix.Translation(S_.p(u * s_, v * s_, z * s_)) @ S_.R.to_4x4())
    e(0, 0, .3, .52, .25, .25); e(-.02, 0, .52, .24, .17, .24); e(-.02, 0, .5, .2, .185, .245, RUG[0]); e(-.42, 0, .27, .2, .2, .2)
    P_ = [(.42, 0, .32), (.66, 0, .36), (.78, 0, .62), (.82, 0, .84)]; bent(S_, [tuple(np.array(p_) * s_) for p_ in P_], [.13 * s_, .11 * s_, .08 * s_, .07 * s_], fur)
    e(.92, 0, .87, .15, .075, .08); e(1.03, 0, .84, .07, .06, .055); [e(.8, v, .95, .025, .02, .05) for v in (-.05, .05)]
    for u, v in ((.3, -.2), (.3, .2), (-.35, -.22), (-.35, .22)): bent(S_, [tuple(np.array(p_) * s_) for p_ in ((u, v, .18), (u + .17, v * 1.2, .07), (u - .12, v * 1.25, .05))], [.08 * s_, .06 * s_, .045 * s_], fur)
    bent(S_, [tuple(np.array(p_) * s_) for p_ in ((-.58, 0, .32), (-.7, .03, .12))], [.025 * s_, .02 * s_], fur)
def jars(x, y):
    S_ = Site(x, y, rng.uniform(0, 6))
    for u, v, k_ in ((0, 0, 1.), (.2, .07, .75), (.06, -.18, .62), (-.17, .08, .55)): vv, ff = lathe([(0, 0), (.055, 0), (.1, .08), (.115, .16), (.085, .25), (.045, .29), (.045, .32), (.062, .345), (.04, .34)]); put(mesh('jar', vv * k_, ff, clay, True), Matrix.Translation(S_.p(u, v, 0)))
def fireplace(x, y):
    S_ = Site(x, y, 0.); [lump(S_, math.cos(a) * .15, math.sin(a) * .15, .03, .05, .045, .04) for a in np.arange(0, 6.2, .8)]; [S_.bar((-math.cos(a) * .1, -math.sin(a) * .1, .04), (math.cos(a) * .1, math.sin(a) * .1, .07), .03, .03, bark) for a in (0., 1., 2.1)]
def spire(x, y, s_=1.):                                 # weathered pillars of red stone
    for u, v, w_, t in ((0, 0, .34, 1.9), (.34, .1, .24, 1.25), (-.3, .08, .22, 1.0), (.05, .28, .2, .7), (-.52, .2, .13, .6), (.6, .24, .12, .6)): block(x + u * s_, y + v * s_, at(H, x + u * s_, y + v * s_)[0] - .05, w_ * s_ * 1.1, w_ * s_, w_ * s_ * t, rng.uniform(0, 6))
def cactus(x, y, s_=1.):
    S_ = Site(x, y, rng.uniform(-.5, .5)); ang = np.linspace(0, 2 * np.pi, 48, endpoint=False)
    def stem(p0, p1, r_):
        p0, p1 = np.array(p0) * s_, np.array(p1) * s_; L_ = np.linalg.norm(p1 - p0); e = (p1 - p0) / L_; a_ = np.cross(e, [.3, .9, .1]); a_ /= np.linalg.norm(a_); b_ = np.cross(e, a_); V_ = []
        zs = list(np.linspace(0, L_, 6)) + [L_ + r_ * s_ * k_ for k_ in (.4, .7, .9, 1.)]; rr = [1.] * 6 + [.92, .7, .42, .02]
        for z, k_ in zip(zs, rr): V_ += [p0 + e * z + (a_ * math.cos(t) + b_ * math.sin(t)) * r_ * s_ * k_ * (1 + .13 * math.cos(9 * t)) for t in ang]
        i = np.arange(48); j = (i + 1) % 48; put(mesh('stem', V_, np.concatenate([np.c_[i + m * 48, j + m * 48, j + (m + 1) * 48, i + (m + 1) * 48] for m in range(len(zs) - 1)]), green_, True), Matrix.Translation(S_.o) @ S_.R.to_4x4())
    stem((0, 0, -.05), (0, 0, 1.05), .13); stem((0, 0, .45), (.27, 0, .5), .075); stem((.27, 0, .48), (.28, 0, .86), .08); stem((0, 0, .6), (-.24, 0, .64), .065); stem((-.24, 0, .62), (-.25, 0, .92), .068)
    if rng.random() < .6: [put(mesh('flower', IV2 * .035 * s_, IF2, FLOWER, True), Matrix.Translation(S_.p(u * s_, 0, z * s_))) for u, z in ((.0, 1.19), (.05, 1.17), (.28, .95))]
FLOWER = Sh('flower').surf(C('#f0457c'), .7)
MOREMAKE = {'giza': giza, 'obelisk': obelisk, 'court': colonnade, 'arch': arch, 'nomad': nomad, 'rug': rug, 'camel': camel, 'jars': jars, 'fireplace': fireplace, 'spire': spire, 'cactus': cactus}
