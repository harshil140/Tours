# Run by scene.py inside its own namespace for `"theme": "harbour"`: quay walls, a gabled port town, ships at anchor, a crane, market stalls. Plaster, shingles and carts come from autumn.py.
exec(compile(open(os.path.join(HERE, 'autumn.py')).read(), 'autumn.py', 'exec')); AUT = dict(MOREMAKE)
def tone(name, a, b_, scale=3.): q = Sh(name); return q.surf(q.mix(q.noise(scale, 6., rough=.7), C(a), C(b_)), .9, q.noise(16., 5.), .3, .025)
WALLS = {'white': tone('w1', '#d8d2c4', '#faf6ea'), 'butter': tone('w2', '#d9b264', '#f3d894'), 'rose': tone('w3', '#c98270', '#eeb49e'), 'sky': tone('w4', '#7fa0b4', '#b8d2de'), 'sage': tone('w5', '#8fa483', '#c3d2ae')}
def tiles(name, a, b_, moss): q = Sh(name); r_ = q.n('ObjectInfo', out='Random'); return q.surf(q.mix(q.ramp(q.noise(2.2, 5., rough=.7), .6, .76, 0, .4), q.mix(r_, C(a), C(b_)), C(moss)), .8, q.noise(14., 5.), .4, .03)
ROOFS = {'clay': tiles('r1', '#a0442a', '#d9784a', '#8c7a4a'), 'slate': tiles('r2', '#4a5f72', '#7f96a8', '#6f8468'), 'rust': tiles('r3', '#8a3a30', '#b95f4a', '#7a6e48')}
hullm = tone('hull', '#3a2416', '#7a4a28', 6.); stripe = Sh('stripe').surf(C('#e9dcc0'), .7); bluep = Sh('bluep').surf(C('#2f6f9c'), .6); redp = Sh('redp').surf(C('#c23b2c'), .6); greenp = Sh('greenp').surf(C('#3f7a56'), .6); furl = tone('furl', '#d9cfb8', '#fffaf0', 9.); quaym = Sh('quaystone'); qn_ = quaym.noise(5., 6., rough=.7)
quaym = quaym.surf(quaym.mix(quaym.ramp(quaym.n('SeparateXYZ', {0: quaym.pos()}, 2), -.2, .0, .85, 0), quaym.mix(quaym.math('MULTIPLY', quaym.n('ObjectInfo', out='Random'), .7), quaym.mix(qn_, C('#8f8578'), C('#d6cbb8')), C('#a79d92')), C('#4d5a44')), .88, quaym.noise(18., 5.), .5, .03)      # weed where the tide reaches
glassd = Sh('glassd').surf(C('#46606c'), .2, spec=.6)
def quays():                                              # walls of dressed stone round every quay, a broad coping on top; round the islets natural rock
    from contourpy import contour_generator                # pip install contourpy
    lines = contour_generator(gx[0], gy[:, 0], dRiver).lines(.6); mid_ = [np.mean(p_, 0) for p_ in D['islands']]
    for ln in lines:
        s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(ln, axis=0).T))]
        if s_[-1] < 1.5: continue
        P_ = lambda t: np.array([np.interp(t, s_, ln[:, 0]), np.interp(t, s_, ln[:, 1])]); c_ = np.mean(ln, 0)
        if min(np.hypot(*(c_ - m_)) for m_ in mid_) < .9:
            for t in np.arange(0, s_[-1], .13): x, y = P_(t) + rng.normal(0, .07, 2); q = rng.choice([.12, .18, .26, .34], p=[.3, .35, .25, .1]); block(x, y, rng.uniform(-.22, .02), q * 1.25, q, q * .9, rng.uniform(0, 6))
            continue
        for k_, (z_, h_, out_) in enumerate(((.115, .1, .06), (.0, .12, 0.), (-.125, .12, .012), (-.25, .12, .02), (-.375, .12, .03))):
            t = rng.uniform(0, .1)
            while t < s_[-1] - .05:
                w_ = rng.uniform(.3, .4) if k_ == 0 else rng.uniform(.2, .34); a, b_ = P_(t), P_(min(s_[-1], t + w_ - .014)); t += w_
                if not (VIEW[0] - .5 < a[0] < VIEW[2] + .5 and VIEW[1] - 1 < a[1] < VIEW[3] + 1): continue
                if k_ == 0 and at(dRoad, *((a + b_) / 2))[0] < .56: continue
                e = b_ - a; L_ = np.hypot(*e)
                if L_ < .04: continue
                n_ = np.array([e[1], -e[0]]) / L_
                if at(dRiver, *((a + b_) / 2 + n_ * .12))[0] > .6: n_ = -n_      # towards the water
                a, b_ = a + n_ * (out_ - .03), b_ + n_ * (out_ - .03); o = beam(W3(*a, z_), W3(*b_, z_ + (rng.normal(0, .004) if k_ else 0)), .26 if k_ == 0 else .16, h_ / CE * .97); o.data.materials.clear(); o.data.materials.append(quaym)
def window(S_, u, v, z, w_=.13, h_=.19, sh=None, lit=False):
    S_.bar((u - w_ / 2, v, z), (u + w_ / 2, v, z), .02, h_, warm if lit else glassd)
    for z1 in (z - h_ / 2, z + h_ / 2): S_.bar((u - w_ / 2 - .02, v - .012, z1), (u + w_ / 2 + .02, v - .012, z1), .035, .022, stripe)
    for u1 in (u - w_ / 2, u, u + w_ / 2): S_.bar((u1, v - .012, z - h_ / 2), (u1, v - .012, z + h_ / 2), .03 if u1 != u else .012, .02, stripe)
    if sh:
        for sg in (-1, 1): S_.bar((u + sg * (w_ / 2 + .05), v - .014, z - h_ / 2), (u + sg * (w_ / 2 + .05), v - .014, z + h_ / 2), .02, .062, sh)
def town(x, y, w_=1.05, d_=.95, h_=.95, rise=.55, wall_='white', roof_='clay', turn=0., gable=True, sh_=0):
    """a port house: its gable, or its long side, looks at the harbour"""
    global shingle, plaster
    S_ = Site(x, y, turn); m_ = WALLS[wall_]; a, b_ = w_ / 2, d_ / 2; sh = (bluep, greenp, redp)[sh_ % 3]; keep_ = shingle; shingle = ROOFS[roof_]
    S_.bar((-a, 0, h_ / 2), (a, 0, h_ / 2), d_, h_, m_); S_.bar((-a - .03, 0, .06), (a + .03, 0, .06), d_ + .06, .14, slab)
    if gable:
        G_ = Site(x, y, turn + math.pi / 2)
        for v in (-b_, b_): put(mesh('gable', [tuple(S_.p(u, v, z)) for u, z in ((-a, h_ - .01), (a, h_ - .01), (0, h_ + rise))], [[0, 1, 2]], m_, False))
        shingles(G_, d_, w_, h_, rise, .09)
        for u, z in ((-a - .07, h_ - .1), (a + .07, h_ - .1)): S_.bar((u, -b_ - .1, z + .02), (0, -b_ - .1, h_ + rise + .03), .03, .07, stripe)
        window(S_, 0, -b_ - .01, h_ + rise * .32, .13, .17, None, True)
    else:
        for u in (-a, a): put(mesh('gable', [tuple(S_.p(u, v, z)) for v, z in ((-b_, h_ - .01), (b_, h_ - .01), (0, h_ + rise))], [[0, 1, 2]], m_, False))
        shingles(S_, w_, d_, h_, rise, .09); S_.bar((-a * .1, -b_ * .5, h_ + rise * .2), (-a * .1, -b_ * .5, h_ + rise * .75), .26, .24, m_); window(S_, -a * .1, -b_ * .5 - .135, h_ + rise * .5, .12, .15, None, True)
    n_ = max(2, int(w_ / .36)); us = np.linspace(-a + .2, a - .2, n_); rows = 2 if h_ > .8 else 1; door = rng.integers(n_)
    for r_ in range(rows):
        for i, u in enumerate(us):
            z = h_ * ((r_ + .55) / rows)
            if r_ == 0 and i == door: S_.bar((u, -b_ - .012, .1), (u, -b_ - .012, .42), .03, .18, sh); S_.bar((u - .13, -b_ - .07, .45), (u + .13, -b_ - .07, .45), .14, .03, oak); S_.bar((u - .13, -b_ - .09, .1), (u + .13, -b_ - .09, .1), .12, .05, slab); continue
            window(S_, u, -b_ - .01, z, .13, .19, sh, rng.random() < .4)
            if rng.random() < .55:                       # a box of geraniums on the sill
                S_.bar((u - .1, -b_ - .06, z - .13), (u + .1, -b_ - .06, z - .13), .06, .05, oak)
                for _ in range(9): put(mesh('bloom', IV2 * rng.uniform(.016, .03), IF2, (redp, HBl, HBp)[rng.integers(3)], True), Matrix.Translation(S_.p(u + rng.uniform(-.1, .1), -b_ - .07 + rng.uniform(-.025, .025), z - .09 + rng.uniform(0, .04))))
    S_.bar((a * .5, b_ * .3, h_ + rise * .3), (a * .5, b_ * .3, h_ + rise + .16), .15, .15, slab); S_.bar((a * .5, b_ * .3, h_ + rise + .16), (a * .5, b_ * .3, h_ + rise + .2), .19, .19, oak); shingle = keep_
HBl = Sh('petalp').surf(C('#f08aa8'), .8); HBp = Sh('petalw').surf(C('#fff2e4'), .8)
def tower(x, y):                                          # the clock tower above the roofs
    S_ = Site(x, y, 0.); n0 = len(COL.objects); m_ = WALLS['white']; S_.bar((0, 0, 0), (0, 0, 2.0), .62, .62, m_)
    for z in (.02, 1.0, 1.62, 2.0): S_.bar((-.35, 0, z), (.35, 0, z), .7, .07, slab)
    for u in (-.31, .31): S_.bar((u, -.31, 0), (u, -.31, 2.0), .08, .08, slab)
    vv, ff = lathe([(.001, 0), (.19, 0), (.19, .03), (.22, .03), (.22, -.01)], 28); put(mesh('dial', vv, ff, stripe, True), Matrix.Translation(S_.p(0, -.33, 1.32)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    S_.bar((0, -.375, 1.32), (0, -.375, 1.45), .012, .025, iron); S_.bar((0, -.375, 1.32), (.09, -.375, 1.28), .012, .025, iron); window(S_, 0, -.32, .5, .15, .24, bluep, True); window(S_, 0, -.32, 1.8, .2, .2, None, True)
    for a, b_ in ((-1, -1), (1, -1), (1, 1), (-1, 1)): S_.bar((a * .27, b_ * .27, 2.0), (a * .27, b_ * .27, 2.35), .07, .07, stripe)
    vv, ff = lathe([(.46, 0), (.4, .06), (.2, .5), (.05, .9), (.001, 1.0)], 4); put(mesh('spire', vv, ff, ROOFS['slate'], False), Matrix.Translation(S_.p(0, 0, 2.35)) @ Matrix.Rotation(math.pi / 4, 4, 'Z')); vv, ff = lathe([(.001, 0), (.11, 0), (.09, .1), (.05, .16), (.001, .17)], 16); put(mesh('bell', vv, ff, goldm, True), Matrix.Translation(S_.p(0, 0, 2.08))); S_.bar((0, 0, 3.3), (0, 0, 3.55), .02, .02, iron); S_.bar((-.12, 0, 3.48), (.1, 0, 3.48), .015, .05, goldm)
    M_ = Matrix.Translation(S_.o) @ Matrix.Scale(1.3, 4) @ Matrix.Translation(-S_.o)
    for o in list(COL.objects)[n0:]: o.matrix_world = M_ @ o.matrix_world
goldm = Sh('goldm').surf(C('#d9a032'), .35, spec=.7)
def ship(x, y, turn=0., L_=2.6, masts=2, band=0):          # a trader at anchor: planked hull, stern cabin with lit windows, sails furled on the yards. The bow points along +u
    S_ = Site(x, y, turn, WATER); M_ = Matrix.Translation(S_.o) @ S_.R.to_4x4(); a_, b_ = 41, 9; t, s_ = np.meshgrid(np.linspace(-1, 1, a_), np.linspace(-1, 1, b_)); B_ = L_ * .135
    hb = lambda t: B_ * np.where(t > 0, np.clip(1 - np.clip(t, 0, 1) ** 2.4, 0, 1) ** .8, .74 + .26 * np.clip(1 - np.clip(-t, 0, 1) ** 2.2, 0, 1)); top = lambda t: .3 + .1 * t ** 2 + .1 * (t > .55) * np.clip((t - .55) / .3, 0, 1) + .16 * np.clip((-t - .5) / .08, 0, 1)
    for sg in (-1, 1):                                    # hull: from the waterline up, flaring out, with a pale stripe
        rows = np.linspace(-.12, 1, 11); v, tn = [], []
        for r_ in rows:
            for q in np.linspace(-1, 1, a_): z = r_ * top(q); v.append((q * L_ / 2 + .05 * max(q, 0) * r_, sg * hb(q) * (.8 + .2 * max(r_, 0)) + 0., z)); tn.append(1. if .62 < r_ < .78 else 0.)
        i = (np.arange(10)[:, None] * a_ + np.arange(a_ - 1)).ravel(); f = np.c_[i, i + 1, i + a_ + 1, i + a_]; put(mesh('hull', v, f[:, ::sg], (hullm), True), M_); pal = (stripe, bluep, redp)[band % 3]
        for q0, q1 in zip(np.linspace(-1, .97, 24)[:-1], np.linspace(-1, .97, 24)[1:]):
            for r_, m_, w_ in ((.7, pal, .05), (1., oak, .045)): S_.bar((q0 * L_ / 2, sg * hb(q0) * (.8 + .2 * r_) + sg * .008, r_ * top(q0)), (q1 * L_ / 2, sg * hb(q1) * (.8 + .2 * r_) + sg * .008, r_ * top(q1)), .03, w_, m_)
    S_.bar((-L_ / 2, -hb(-1.) * .98, top(-1.) * .5), (-L_ / 2, hb(-1.) * .98, top(-1.) * .5), .04, top(-1.), hullm)
    for q in np.arange(-.93, .9, .075): w_ = float(hb(q)) * .94; S_.bar((q * L_ / 2, -w_, .2 + (.17 if q < -.5 else .06 if q > .6 else 0)), (q * L_ / 2, w_, .2 + (.17 if q < -.5 else .06 if q > .6 else 0)), .075 * L_ / 2 * .96, .03, wood)
    S_.bar((-.5 * L_ / 2, -B_ * .8, .28), (-.5 * L_ / 2, B_ * .8, .28), .03, .18, oak); [S_.bar((-.485 * L_ / 2, v - .05, .29), (-.485 * L_ / 2, v + .05, .29), .02, .09, warm) for v in (-B_ * .45, B_ * .45)]
    S_.bar((-.05 * L_ / 2, 0, .235), (.16 * L_ / 2, 0, .235), B_ * .8, .05, greywood); vv, ff = tube((L_ * .46, 0, .42), (L_ * .66, 0, .6), .028, .014, 8); put(mesh('spar', vv, ff, oak, True), M_)
    rope_ = lambda p, q, r_=.007: put(mesh('stay', *tube(p, q, r_, r_, 5), ropem, True), M_)
    ms = [(-.1, 1.5)] if masts == 1 else [(-.42, 1.25), (.32, 1.55)] if masts == 2 else [(-.62, 1.1), (-.05, 1.6), (.5, 1.4)]
    for q, h_ in ms:
        h_ = h_ * L_ / 2.6; u = q * L_ / 2; vv, ff = tube((u, 0, .1), (u, 0, h_), .034, .016, 10); put(mesh('mast', vv, ff, oak, True), M_)
        for z, w_ in ((h_ * .56, .5), (h_ * .82, .36)):
            w_ *= L_ / 2.6; vv, ff = tube((u + .03, -w_, z), (u + .03, w_, z), .016, .016, 7); put(mesh('yard', vv, ff, oak, True), M_)
            for j in range(9): v0 = -w_ * .92 + j * w_ * 1.84 / 9; r_ = .038 * (1 + .35 * math.sin(j * 2.2)); vv, ff = tube((u + .035, v0, z - .035), (u + .035, v0 + w_ * 1.84 / 9 * .97, z - .035), r_, r_ * .92, 9); put(mesh('furled', vv, ff, furl, True), M_)
        for v in (-1, 1): [rope_((u + du, v * float(hb((u + du) / (L_ / 2))) * .98, .33), (u, 0, h_ * .8)) for du in (-.14, 0, .14)]
        S_.bar((u, 0, h_), (u - .26, .02, h_ + .02), .012, .09, (redp, bluep, goldm)[band % 3])
    rope_((L_ * .65, 0, .59), (ms[-1][0] * L_ / 2, 0, ms[-1][1] * L_ / 2.6 * .95)); [rope_((q0[0] * L_ / 2, 0, q0[1] * L_ / 2.6 * .95), (q1[0] * L_ / 2, 0, q1[1] * L_ / 2.6 * .7)) for q0, q1 in zip(ms[:-1], ms[1:])]
def sloop(x, y):                                          # under full sail, bow to the right: two white sails with a warm stripe
    n0 = len(COL.objects); ship(x, y, .1, 1.7, 1, 0); S_ = Site(x, y, .1, WATER)
    for o in list(COL.objects)[n0:]:
        if o.name.startswith(('furled', 'yard', 'mast', 'stay')): bpy.data.objects.remove(o)
    M_ = Matrix.Translation(S_.o) @ S_.R.to_4x4(); u, t = np.meshgrid(np.linspace(0, 1, 16), np.linspace(0, 1, 18)); w_ = (1 - .86 * t) * u; V_ = np.c_[(-.1 - .78 * w_).ravel(), (-.2 * np.sin(u * 2.6) * (1 - .7 * t)).ravel(), (.42 + 1.3 * t + .1 * u * (1 - t)).ravel()]; i = (np.arange(17)[:, None] * 16 + np.arange(15)).ravel()
    f_ = np.c_[i, i + 1, i + 17, i + 16]; band_ = (i // 16 >= 5) & (i // 16 < 8); put(mesh('main', V_, f_[~band_], clothm, True), M_); put(mesh('band', V_, f_[band_], redp, True), M_); put(mesh('pole', *tube((-.07, 0, .1), (-.07, 0, 1.92), .034, .016, 10), oak, True), M_); S_.bar((-.07, 0, 1.86), (-.36, .02, 1.88), .012, .1, redp); put(mesh('fore', *tube((-.07, 0, 1.6), (1.08, 0, .52), .007, .007, 5), ropem, True), M_)
    put(mesh('back', *tube((-.07, 0, 1.75), (-.82, 0, .45), .007, .007, 5), ropem, True), M_); S_.bar((-.08, 0, .4), (-.88, -.1, .5), .025, .03, oak)
    w_ = (1 - t) * u; V_ = np.c_[(-.04 + 1.06 * w_).ravel(), (-.16 * np.sin(u * 2.8) * (1 - t)).ravel(), (.44 + 1.12 * t + .08 * u * (1 - t)).ravel()]; put(mesh('jib', V_, np.c_[i, i + 1, i + 17, i + 16], clothm, True), M_)
def rowboat(x, y, turn=0., col=0):                        # an open boat with thwarts, a painted rail
    S_ = Site(x, y, turn, WATER); hb = lambda t: .13 * (1 - abs(t) ** 2.6) ** .8 if t > 0 else .13 * (.55 + .45 * (1 - (-t) ** 2.4)); m_ = (redp, bluep, stripe, greenp)[col % 4]; q_ = np.linspace(-1, .98, 15)
    for i in range(14):
        a, b_ = q_[i], q_[i + 1]
        for sg in (-1, 1): S_.bar((a * .36, sg * hb(a) * .9, .03), (b_ * .36, sg * hb(b_) * .9, .03), .03, .11, hullm); S_.bar((a * .36, sg * hb(a), .1), (b_ * .36, sg * hb(b_), .1), .035, .035, m_)
        w_ = min(hb(a), hb(b_)) * .85; S_.bar((a * .36, 0, .0), (b_ * .36, 0, .0), max(.02, w_ * 2), .02, wood)
    S_.bar((-.36, -hb(-1.), .06), (-.36, hb(-1.), .06), .03, .1, m_)
    for u in (-.16, .06): S_.bar((u, -.115, .08), (u, .115, .08), .06, .02, greywood)
    S_.bar((-.25, -.05, .12), (.25, .06, .13), .015, .02, greywood)
def barrel(S_, u, v, s_=1., lying=False):
    vv, ff = lathe([(.001, 0), (.075, 0), (.098, .06), (.104, .12), (.098, .18), (.075, .24), (.066, .24), (.066, .225), (.001, .225)], 18); M_ = Matrix.Translation(S_.p(u, v, .005 if not lying else .1 * s_)) @ S_.R.to_4x4() @ (Matrix.Rotation(math.pi / 2, 4, 'Y') if lying else Matrix()) @ Matrix.Scale(s_, 4); put(mesh('barrel', vv, ff, oak, True), M_)
    for z in (.045, .195): vv, ff = lathe([(.094, z - .012), (.1, z - .012), (.101, z + .012), (.094, z + .012)], 18); put(mesh('hoop', vv, ff, iron, True), M_)
def box_(S_, u, v, z, s_, turn=0., m_=None):
    for i in range(3): S_.bar((u - s_ / 2, v, z + s_ * (.18 + .32 * i)), (u + s_ / 2, v, z + s_ * (.18 + .32 * i)), s_, s_ * .29, m_ or greywood)
    for a in (-1, 1): S_.bar((u + a * s_ * .46, v - s_ * .5, z), (u + a * s_ * .46, v - s_ * .5, z + s_), .02, .035, oak)
def cargo(x, y, seed=0, turn=0.):                         # barrels, crates and a coil of rope, waiting for a ship
    S_ = Site(x, y, turn); r_ = np.random.default_rng(seed)
    box_(S_, 0, 0, 0, .24); box_(S_, .27, .05, 0, .2); box_(S_, .04, .02, .245, .18); barrel(S_, -.26, .04); barrel(S_, -.2, -.19, .9)
    if seed % 2: barrel(S_, .3, -.2, .95, True)
    else:
        for i in range(3): vv, ff = lathe([(.05 + .02 * i, 0), (.1, .018), (.05 + .02 * i, .036)], 20); put(mesh('coil', vv, ff, ropem, True), Matrix.Translation(S_.p(.3, -.18, .01 + i * .03)))
def bollards(*spots):
    for x, y in spots: S_ = Site(x, y, 0.); vv, ff = lathe([(.06, 0), (.045, .03), (.042, .13), (.07, .15), (.07, .185), (.001, .2)], 16); put(mesh('bollard', vv, ff, iron, True), Matrix.Translation(S_.p(0, 0, .02)))
def stall(x, y, turn=0., col=0):                          # a market stall under a striped awning
    S_ = Site(x, y, turn); m_ = (redp, bluep, greenp, goldm)[col % 4]
    for u in (-.36, .36): S_.bar((u, -.2, 0), (u, -.2, .5), .035, .035, oak); S_.bar((u, .2, 0), (u, .2, .66), .035, .035, oak)
    for i in range(9): u = -.4 + i * .1; S_.bar((u, -.3, .475), (u, .24, .69), .098, .014, m_ if i % 2 else furl); S_.bar((u, -.305, .47), (u, -.305, .41), .014, .092, m_ if i % 2 else furl)
    S_.bar((-.36, -.12, .22), (.36, -.12, .22), .24, .03, wood); S_.bar((-.36, -.23, .1), (.36, -.23, .1), .02, .2, greywood)
    for i in range(4):
        u = -.27 + i * .18; S_.bar((u - .07, -.12, .25), (u + .07, -.12, .25), .18, .035, greywood); fm_ = (redp, goldm, greenp, capr, pump)[(i + col) % 5]
        for _ in range(16): put(mesh('fruit', IV2 * .021, IF2, fm_, True), Matrix.Translation(S_.p(u + rng.uniform(-.055, .055), -.12 + rng.uniform(-.075, .075), .28 + rng.uniform(0, .02))))
def crane(x, y, turn=0.):                                 # the old timber crane of the wharf, a crate on its rope
    S_ = Site(x, y, turn); S_.bar((-.24, 0, .04), (.24, 0, .04), .46, .08, slab); S_.bar((0, 0, .05), (0, 0, 1.15), .12, .12, oak)
    for sg in (-1, 1): S_.bar((-.2, sg * .16, .06), (-.02, sg * .03, .7), .06, .06, oak); S_.bar((.2, sg * .16, .06), (.02, sg * .03, .7), .06, .06, oak)
    S_.bar((.25, 0, .95), (-1.0, 0, 1.5), .09, .1, oak); S_.bar((0, 0, .6), (-.6, 0, 1.3), .055, .055, oak); vv, ff = tube((0, -.18, .42), (0, .18, .42), .13, .13, 14); put(mesh('drum', vv, ff, greywood, True), Matrix.Translation(S_.o) @ S_.R.to_4x4())
    for a, b_ in (((-.98, 0, 1.47), (-.98, 0, .62)), ((-.98, 0, 1.5), (0, 0, .5))): put(mesh('line', *tube(a, b_, .012, .012, 6), ropem, True), Matrix.Translation(S_.o) @ S_.R.to_4x4())
    box_(S_, -.98, 0, .38, .22); shingles(Site(x + .0, y, turn), .5, .4, 1.12, .2, .08)
def light(x, y, s_=1.75):                                 # the great lighthouse, red and white, with the keeper's cottage
    S_ = Site(x, y, 0.); put_ = lambda prof, m, n_=36: put(mesh('light', *lathe([(a * s_, b_ * s_) for a, b_ in prof], n_), m, True), Matrix.Translation(S_.p(0, 0, 0))); put_([(.42, -.1), (.42, .1), (.36, .12), (.36, .2), (.3, .2)], slab)
    h_ = 1.6; r_ = lambda z: .29 - .12 * (z / h_) ** .8; bands = np.linspace(.18, h_, 6)
    for i, (a, b_) in enumerate(zip(bands[:-1], bands[1:])): put_([(r_(a + (b_ - a) * t), a + (b_ - a) * t) for t in np.linspace(0, 1, 5)], whitem if i % 2 == 0 else redp)
    put_([(.17, h_), (.26, h_ + .03), (.26, h_ + .07), (.12, h_ + .07)], slab); put_([(.115, h_ + .07), (.115, h_ + .3)], glow('lampglass', '#ffdf9a', 2.6), 12); put_([(.18, h_ + .29), (.17, h_ + .33), (.06, h_ + .46), (.02, h_ + .5), (.02, h_ + .56), (.001, h_ + .56)], redp)
    for a in np.arange(0, 6.2, .3927): p = lambda q, r2, z: (math.cos(q) * r2 * s_, math.sin(q) * r2 * s_, z * s_); S_.bar(p(a, .245, h_ + .06), p(a, .245, h_ + .19), .018, .018, iron); S_.bar(p(a, .245, h_ + .19), p(a + .3927, .245, h_ + .19), .018, .022, iron); S_.bar(p(a, .118, h_ + .07), p(a, .118, h_ + .3), .012, .012, iron)
    for z in (.5, .95, 1.3): S_.bar((0, -r_(z) * s_ - .0, (z - .06) * s_), (0, -r_(z) * s_ + .0, (z + .06) * s_), .05, .12, glassd)
    S_.bar((0, -.3 * s_, .2 * s_), (0, -.29 * s_, .44 * s_), .05, .24, bluep)
def buoy(x, y, col=0): S_ = Site(x, y, .12, WATER); vv, ff = lathe([(.001, -.05), (.11, -.03), (.12, .05), (.05, .13), (.03, .32), (.001, .34)], 18); put(mesh('buoy', vv, ff, (redp, greenp)[col % 2], True), Matrix.Translation(S_.o) @ Matrix.Rotation(.12, 4, 'Y'))
def nets(x, y, turn=0.):                                  # nets hung up to dry between poles, cork floats along the edge
    S_ = Site(x, y, turn); [S_.bar((u, 0, 0), (u, 0, .55), .04, .04, oak) for u in (-.4, .4)]; M_ = Matrix.Translation(S_.o) @ S_.R.to_4x4(); z_ = lambda u, t: .52 - .12 * (1 - (u / .4) ** 2) - t * (.36 - .06 * math.cos(u * 6)); us = np.linspace(-.4, .4, 15)
    for i in range(14):
        for t in np.linspace(0, 1, 6)[:-1]:
            for a, b_ in ((0, 1), (1, 0)): put(mesh('mesh', *tube((us[i + a], -.02 - t * .06, z_(us[i + a], t)), (us[i + b_], -.02 - (t + .2) * .06, z_(us[i + b_], t + .2)), .0035, .0035, 4), ropem, True), M_)
    for u in us[::2]: put(mesh('cork', IV2 * .024, IF2, pump, True), Matrix.Translation(S_.p(u, -.08, z_(u, 1))))
def pots(*spots):                                         # tubs of flowers
    for x, y in spots:
        S_ = Site(x, y, 0.); vv, ff = lathe([(.07, 0), (.1, .1), (.105, .12), (.09, .12), (.001, .11)], 16); put(mesh('pot', vv, ff, ROOFS['clay'], True), Matrix.Translation(S_.p(0, 0, 0)))
        for _ in range(34): a = rng.uniform(0, 6.28); r_ = .1 * rng.random() ** .5; put(mesh('bl', IV2 * rng.uniform(.018, .032), IF2, (redp, HBl, HBp, goldm, stemg)[rng.integers(5)], True), Matrix.Translation(S_.p(r_ * math.cos(a), r_ * math.sin(a), .13 + .06 * rng.random())))
def cornerstone(x, y, w_, h_):                            # a big flat stone over the joint of two walls (asks `rng` for nothing, so the land stays as it is)
    o = beam(W3(x - w_ / 2, y + .17, .17), W3(x + w_ / 2, y + .17, .17), h_ / SE, .2); o.data.materials.clear(); o.data.materials.append(quaym)
MOREMAKE = {'cornerstone': cornerstone, **{k_: AUT[k_] for k_ in ('cart',)}, 'quays': quays, 'town': town, 'tower': tower, 'ship': ship, 'rowboat': rowboat, 'cargo': cargo, 'bollards': bollards, 'stall': stall, 'crane': crane, 'light': light, 'buoy': buoy, 'nets': nets, 'pots': pots}
