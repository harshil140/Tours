# Run by scene.py inside its own namespace for `"theme": "sky"`: what stands on the floating islands. Cottages and hay come from autumn.py, marble from ruins.py.
exec(compile(open(os.path.join(HERE, 'autumn.py')).read(), 'autumn.py', 'exec')); AUT = dict(MOREMAKE)
exec(compile(open(os.path.join(HERE, 'ruins.py')).read(), 'ruins.py', 'exec')); RUI = dict(MOREMAKE)
fallw = Sh('fallw'); fv_ = fallw.n('VectorMath', {0: fallw.pos(), 1: (9., 9., .55)}, operation='MULTIPLY'); fallm = fallw.end(fallw.n('MixShader', {0: fallw.math('MULTIPLY', fallw.attr('thin'), fallw.ramp(fallw.n('TexNoise', {'Vector': fv_, 'Scale': 1., 'Detail': 6.}), .3, .62, .35, 1.)), 1: fallw.n('BsdfTransparent'), 2: fallw.n('MixShader', {0: .35, 1: fallw.n('BsdfDiffuse', {'Color': fallw.mix(fallw.n('TexNoise', {'Vector': fv_, 'Scale': 1.4, 'Detail': 5.}), C('#7fc4e0'), C('#ffffff'))}), 2: fallw.n('Emission', {'Color': C('#dff4ff'), 'Strength': .55})})}))
def spring(x, y, w_=.5):                                  # a pond that spills over the edge: y is the lip, the water falls towards the viewer
    S_ = Site(x, y - .75, 0.); n_ = 34; a = np.arange(n_) / n_ * 6.2832; q_ = 1 + .1 * np.sin(a * 3 + x) + .06 * np.sin(a * 5); put(mesh('pond', np.r_[np.c_[np.cos(a) * w_ * 1.25 * q_, np.sin(a) * w_ * 1.05 * q_, np.zeros(n_)], [[0, 0, 0]]], np.c_[np.arange(n_), (np.arange(n_) + 1) % n_, np.full(n_, n_)], basinw, False), Matrix.Translation(S_.p(0, 0, .055)))
    for i in range(24):
        t = i / 24 * 6.283 + rng.normal(0, .06)
        if abs(math.atan2(math.sin(t + 1.571), math.cos(t + 1.571))) > .5: lump(S_, math.cos(t) * w_ * 1.36, math.sin(t) * w_ * 1.16, .04, rng.uniform(.06, .12), rng.uniform(.05, .1), .07, STONES[0].materials[0])
    top = [(u, -(y - .62) / SE, .07) for u in (x - w_ * .46, x + w_ * .46)]; run_ = []; K_ = 26; F_ = []; thin = []
    for k_ in range(K_ + 1):                              # over the lip, then down in a long curve, thinning into mist
        t = k_ / K_; l = .05 if t < .18 else .05 - 3.1 * ((t - .18) / .82) ** 1.55; yy_ = y - .62 + min(t / .18, 1) * .85 + (0 if t < .18 else .62 * ((t - .18) / .82) ** .55); wd = w_ * (.92 if t < .18 else .92 + .28 * t)
        for j_ in range(9): u = -1 + j_ / 4; run_.append((x + u * wd / 2 + .02 * math.sin(k_ * 1.3 + j_ * 2), -yy_ / SE, l / CE + .03)); thin.append((1 - abs(u) ** 5) * (1 if t < .55 else max(0, 1 - (t - .55) / .45)))
    for k_ in range(K_):
        for j_ in range(8): a0 = k_ * 9 + j_; F_.append([a0, a0 + 9, a0 + 10, a0 + 1])
    put(mesh('fall', run_, F_, fallm, True, {'thin': thin}))
def windmill(x, y): mill(x, y)
def shrine(x, y):                                         # a round temple of eight columns under a ring of stone
    S_ = Site(x, y, .1); turned(S_, 0, 0, -.02, [(1.02, 0), (1.02, .08), (.9, .08), (.9, .15), (.78, .15), (.78, .2), (.001, .2)], slab, 40)
    for i in range(8): a = i / 8 * 6.283 + .39; fluted(S_, math.cos(a) * .62, math.sin(a) * .62, 1.05 if i not in (2, 5) else (.5, .8)[i > 2], .085, i not in (2, 5))
    for i in range(22):
        a0, a1 = i / 22 * 6.283, (i + .97) / 22 * 6.283
        if not 1.0 < a0 < 2.35 and not 3.3 < a0 < 3.75: S_.bar((math.cos(a0) * .64, math.sin(a0) * .64, 1.29), (math.cos(a1) * .64, math.sin(a1) * .64, 1.29), .22, .13, slab)
    turned(S_, 0, 0, .2, [(.2, 0), (.2, .05), (.1, .08), (.09, .32), (.2, .4), (.22, .45), (.001, .42)], slab, 26); bv, bf = icos(4); put(mesh('orb', bv * .13, bf, glow('orbglow', '#8fe6ff', 1.6), True), Matrix.Translation(S_.p(0, 0, .74)))
cl_a = Sh('ballooncloth'); clu = cl_a.attr('gore'); clothm = cl_a.surf(cl_a.mix(cl_a.ramp(clu, .49, .51), C('#d8433a'), C('#f6e7c8')), .75, cl_a.noise(9., 3.), .15, .02)
def balloon(x, y, lift=2.2, s_=1.):                       # a striped balloon high over the clouds, a basket below it
    o_ = Vector(W3(x, y, lift)); n_, m_ = 48, 20; a, t = np.meshgrid(np.arange(n_) / n_ * 2 * np.pi, np.linspace(.0, 1, m_)); r_ = .62 * np.sin(np.clip(t, .015, 1) ** .78 * np.pi * .93) ** .85 * (1 + .025 * np.abs(np.cos(a * 6))); z_ = (1 - t) * 1.45 + .55
    i = np.arange(n_); j = (i + 1) % n_; put(mesh('bag', np.c_[(r_ * np.cos(a)).ravel(), (r_ * np.sin(a)).ravel(), z_.ravel()] * s_, np.concatenate([np.c_[i + k_ * n_, i + (k_ + 1) * n_, j + (k_ + 1) * n_, j + k_ * n_] for k_ in range(m_ - 1)]), clothm, True, {'gore': (np.floor(a / (np.pi / 6)) % 2).ravel()}), Matrix.Translation(o_))
    q = lambda u, v, z: o_ + Vector((u, v, z)) * s_
    for u, v in ((-.13, -.13), (.13, -.13), (.13, .13), (-.13, .13)): put(mesh('line', *tube(q(u * .9, v * .9, .22), q(u * 1.4, v * 1.4, .72), .008, .008, 5), ropem, True))
    for k_ in range(5): [beam(q(a0[0], a0[1], .02 + k_ * .045), q(a1[0], a1[1], .02 + k_ * .045), .03, .042) for a0, a1 in (((-.13, -.13), (.13, -.13)), ((.13, -.13), (.13, .13)), ((.13, .13), (-.13, .13)), ((-.13, .13), (-.13, -.13)))]
def beacon(x, y): S_ = Site(x, y, 0.); turned(S_, 0, 0, 0, [(.24, 0), (.24, .08), (.15, .12), (.12, .75), (.2, .82), (.2, .88), (.001, .88)], slab, 22); bv, bf = icos(4); put(mesh('orb', bv * .12, bf, glow('beaconglow', '#ffe08a', 3.), True), Matrix.Translation(S_.p(0, 0, 1.02)))
def islet(*a): pass
MOREMAKE = {**{k_: AUT[k_] for k_ in ('cottage', 'hay', 'cart')}, **{k_: RUI[k_] for k_ in ('drum', 'columns', 'arch', 'urn', 'flowers')}, 'spring': spring, 'windmill': windmill, 'shrine': shrine, 'balloon': balloon, 'beacon': beacon}
