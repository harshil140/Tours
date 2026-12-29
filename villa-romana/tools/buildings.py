"""Every building of the town: python tools/buildings.py [name ...]   (VR_WORK=<scratch folder>)"""
import os; exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py')).read(), 'kit.py', 'exec')); from sys import argv as _
NAMES = os.environ.get('VR_ONLY', '').split()
def well():
    S_ = Site(0, 0, 0.)
    for i in range(16): a0, a1 = i / 16 * 6.283, (i + .94) / 16 * 6.283; [S_.bar((math.cos(a0) * .3, math.sin(a0) * .3, z), (math.cos(a1) * .3, math.sin(a1) * .3, z), .1, .1, marble if k == 2 else slab) for k, z in enumerate((.05, .155, .27))]
    ob(S_, 0, 0, .2, [(.26, 0), (.001, .002)], poolm)
    for u in (-.38, .38): S_.bar((u, 0, 0), (u, 0, .95), .07, .07, oak)
    S_.bar((-.42, 0, .72), (.42, 0, .72), .06, .06, oak); put(mesh('drum', *lathe([(.001, -.14), (.07, -.14), (.07, .14), (.001, .14)], 14), wood, True), Matrix.Translation(S_.p(0, 0, .72)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')); put(mesh('rope', *tube((.03, -.06, .7), (.03, -.06, .42), .012, .012, 6), ropem, True)); ob(S_, .03, -.06, .3, [(.05, 0), (.075, .13), (.06, .13), (.001, .1)], wood)
    roofT(S_, .8, .55, .92, .26, .1); amphora(S_, -.62, -.18, 1.1); amphora(S_, -.5, -.36, .95); ob(S_, .58, -.22, 0, [(.09, 0), (.12, .17), (.1, .17), (.001, .13)], wood); ob(S_, .58, -.22, .13, [(.1, 0), (.001, .002)], poolm)
def farm(stage=2):
    S_ = Site(0, 0, 0.); S_.bar((-1.1, -.12, .012), (.55, -.12, .012), 1.5, .03, CLAYF); r_ = np.random.default_rng(3); V_, F_ = [], []
    for row in range(9): v = -.8 + row * .17; S_.bar((-1.07, v, .03), (.52, v, .03), .07, .03, CLAYF)
    if stage:
        n_ = 2600; x = r_.uniform(-1.06, .5, n_); row = r_.integers(0, 9, n_); y = -.8 + row * .17 + r_.normal(0, .02, n_); h = r_.uniform(.19, .27, n_) * (.45 if stage == 1 else 1); ln = r_.normal(0, .025, (n_, 2)); w_ = .006
        P0 = np.c_[x - w_, y, np.full(n_, .03)]; P1 = np.c_[x + w_, y, np.full(n_, .03)]; P2 = np.c_[x + ln[:, 0], y + ln[:, 1], h]; put(mesh('stalk', np.stack([P0, P1, P2], 1).reshape(-1, 3), np.arange(3 * n_).reshape(-1, 3), grainm if stage == 2 else stemg, False), Matrix.Translation(S_.o))
        if stage == 2:
            a = r_.uniform(0, 6.28, n_); q = .014; e = np.stack([P2 + [0, 0, -.05], P2 + np.c_[np.cos(a) * q, np.sin(a) * q, np.full(n_, -.02)], P2 + [0, 0, .035], P2 - np.c_[np.cos(a) * q, np.sin(a) * q, np.full(n_, .02)]], 1).reshape(-1, 3); put(mesh('ear', e, np.arange(4 * n_).reshape(-1, 4), grainm, False), Matrix.Translation(S_.o))
    fence_(S_, [(-1.2, -.98), (.64, -.98), (.64, -.2)]); fence_(S_, [(-1.2, -.98), (-1.2, .72), (.1, .72)]); Q = Site(.98, -.35, 0.); body_(Q, .72, .62, .52, .26, CREAM); roofT(Q, .72, .62, .52, .26, .1); door(Q, 0, -.32, .18, .34); wind(Q, .24, -.32, .33, .09, .11); sack(S_, .82, -.62, .9); sack(S_, 1.0, -.7, .85); haystack(S_, 1.05, .02 - .62)
def haystack(S_, u, v): pass
def mill(sails=True, only=False):
    S_ = Site(0, 0, 0.)
    if not only:
        ob(S_, 0, 0, 0, [(.52, 0), (.52, .1), (.47, .12), (.45, .3)], slab, 40); ob(S_, 0, 0, .28, [(.455, 0), (.34, .95), (.37, .97), (.37, 1.02)], CREAM, 40); ob(S_, 0, 0, .28, [(.462, 0), (.44, .18)], OCHRE, 40); door(S_, 0, -.5, .2, .4)
        for u, z in ((-.17, .72), (.17, .72), (0, 1.05)): v = -math.sqrt(max(.01, (.46 - .125 * z) ** 2 - u * u)) - .02; wind(S_, u, v, z, .1, .13, z > 1)
        n_ = 26
        for k in range(7):
            for i in range(n_ - k * 2): a = (i + k * .5) / (n_ - k * 2) * 6.2832; r0, r1, z0, z1 = .45 * (1 - k / 7), .45 * (1 - (k + 1.2) / 7), 1.28 + .46 * k / 7, 1.28 + .46 * min(1, (k + 1.2) / 7); put(mesh('t', *tube((math.cos(a) * r0, math.sin(a) * r0, z0 + .02), (math.cos(a) * max(r1, 0), math.sin(a) * max(r1, 0), z1), .046 * (1 - k * .06), .03 * (1 - k * .06), 7), ROOFV[(i * 7 + k * 3) % 4], True), Matrix.Translation(S_.o))
        ob(S_, 0, 0, 1.72, [(.05, 0), (.04, .08), (.001, .12)], goldc); sack(S_, .55, -.42, 1.05); sack(S_, .72, -.3, 1.); sack(S_, .64, -.36, .9, None, .18); basket(S_, -.6, -.36, 0, 1.15, grainm); basket(S_, -.42, -.52, 0, 1., grainm); S_.bar((0, -.3, 1.22), (0, -.56, 1.22), .07, .07, oak)
def sails(turn=0.):                                       # the four sails alone, at the end of their axle
    S_ = Site(0, 0, 0.); hub = np.array([0, -.56, 1.22]); ob(S_, 0, -.6, 1.22, [(.001, -.04), (.06, -.04), (.06, .04), (.001, .04)], oak, 14, Matrix.Rotation(math.pi / 2, 4, 'X'))
    for i in range(4):
        a = turn + i * math.pi / 2; d = np.array([math.cos(a), 0, math.sin(a)]); n = np.array([-math.sin(a), 0, math.cos(a)]); q = lambda l, w: tuple(hub + d * l + n * w); S_.bar(q(.04, 0), q(.82, 0), .035, .035, oak)
        for l in np.linspace(.22, .8, 7): S_.bar(q(l, 0), q(l, .19), .012, .014, oak)
        S_.bar(q(.2, .19), q(.82, .19), .014, .014, oak); put(mesh('cloth', [tuple(S_.p(*(np.array(q(l, w)) + [0, .012, 0]))) for l, w in ((.23, .015), (.8, .015), (.8, .18), (.23, .18))], [[0, 1, 2, 3]], linen, False))
ROOFV = []
for i, (a, b) in enumerate((('#8f4630', '#ab5e44'), ('#a85f42', '#c47c5a'), ('#9c4e36', '#b86a4c'), ('#b46c4c', '#cf8c68'))): ROOFV.append(tone('rv%d' % i, a, b, 9.))
def bakery():
    S_ = Site(0, 0, 0.); Q = Site(-.18, -.1, 0.); body_(Q, 1.25, .85, .62, .34, ROSE_); roofT(Q, 1.25, .85, .62, .34); door(Q, -.36, -.435, .2, .4); wind(Q, .02, -.435, .5, .14, .18, True); wind(Q, .38, -.435, .5, .14, .18, True); Q.bar((.42, .2, .7), (.42, .2, 1.25), .2, .2, slab); Q.bar((.42, .2, 1.25), (.42, .2, 1.3), .26, .26, TERRA)
    ob(S_, .86, .22, 0, [(.36, 0), (.36, .14)], slab, 28); ob(S_, .86, .22, .13, [(.33, 0), (.32, .14), (.24, .27), (.12, .34), (.001, .36)], TERRA, 30); pane(S_, .86, -.1, .15, .31, .2, .06, darkm); pane(S_, .86, -.125, .15, .25, .15, .04, embers)   # the oven, glowing
    S_.bar((-.1, -.72, .2), (.5, -.72, .2), .22, .035, wood); [S_.bar((u, -.72, 0), (u, -.72, .2), .035, .035, oak) for u in (-.06, .46)]; [loaf(S_, -.02 + (i % 6) * .093, -.77 + (i // 6) * .1, .215, .85) for i in range(12)]; basket(S_, .72, -.6, 0, 1.2, breadm); shed(Q, -.14, .56, -.8, .6, -.43, .74); [Q.bar((u, -.74, 0), (u, -.74, .6), .03, .03, oak) for u in (-.1, .48)]
def sheep(x=0., y=0., turn=0., walk=0., graze=False):
    S_ = Site(x, y, turn); M_ = Matrix.Translation(S_.o) @ S_.R.to_4x4(); r_ = np.random.default_rng(int(abs(x * 37 + y * 91) * 10) + 2)
    put(mesh('fl', IV2 * [.13, .085, .085] + [0, 0, .17], IF2, woolm, True), M_)
    for _ in range(46): p = r_.standard_normal(3); p /= np.linalg.norm(p); put(mesh('curl', IV2 * r_.uniform(.028, .04) + p * [.125, .08, .078] + [0, 0, .175], IF2, woolm, True), M_)
    hx, hz = (.2, .1) if graze else (.18, .23); put(mesh('head', IV2 * [.05, .034, .036] + [hx, 0, hz], IF2, darkm, True), M_); [put(mesh('ear', IV2 * [.012, .025, .01] + [hx - .03, s * .045, hz + .02], IF2, darkm, True), M_) for s in (-1, 1)]; put(mesh('cap', IV2 * .036 + [hx - .035, 0, hz + .03], IF2, woolm, True), M_)
    for i, (u, v) in enumerate(((.075, .04), (.075, -.04), (-.075, .04), (-.075, -.04))): put(mesh('leg', *tube((u, v, .12), (u + math.sin(walk + i * math.pi * (1 if i % 3 else 0)) * .03, v, 0), .014, .012, 6), darkm, True), M_)
def pen():
    S_ = Site(0, 0, 0.); ps = [(-1.05, -.62), (.3, -.62), (.3, -.62)]; r_ = ring(-.3, 0, 1., .78, .35, 5.95, 13); n_ = len(r_)
    pts = [(-1.15, -.72), (.42, -.72), (.42, .1)]; fence_(S_, [(-1.15, -.72), (.42, -.72), (.42, -.2)], .24); fence_(S_, [(-1.15, -.72), (-1.15, .72), (.42, .72), (.42, .1)], .24)
    for _ in range(420): x, y = rng.uniform(-1.1, .36), rng.uniform(-.68, .68); a = rng.uniform(0, 6.28); w_ = .008; h_ = rng.uniform(.03, .08); put(mesh('g', [(x - w_, y, 0), (x + w_, y, 0), (x + math.cos(a) * .02, y + math.sin(a) * .02, h_)], [[0, 1, 2]], stemg, False))
    S_.bar((-1.0, .45, .05), (-.5, .45, .05), .14, .1, wood); S_.bar((-.98, .45, .09), (-.52, .45, .09), .1, .03, grainm); Q = Site(.88, -.2, 0.); body_(Q, .62, .6, .46, .24, CREAM); roofT(Q, .62, .6, .46, .24, .1); door(Q, 0, -.31, .24, .34); basket(S_, .62, .52 - .95 - .22, 0, 1.25, woolm); basket(S_, 1.12, -.66 + .02, 0, 1.1, woolm)
def weaver():
    S_ = Site(0, 0, 0.); Q = Site(-.1, -.12, 0.); body_(Q, 1.15, .82, .78, .32, CREAM); roofT(Q, 1.15, .82, .78, .32); door(Q, .3, -.42, .2, .42); wind(Q, -.32, -.42, .76, .12, .16, True); wind(Q, .02, -.42, .76, .12, .16); wind(Q, .36, -.42, .76, .12, .16, True); wind(Q, -.32, -.42, .36, .12, .15)
    for i, m_ in enumerate((redc, goldc if False else ochrec, bluec)):   # dyed cloth hung out to dry, swaying a little
        u0 = .62 + i * .25 - .02; n_ = 9; u, t = np.meshgrid(np.linspace(0, 1, n_), np.linspace(0, 1, 9)); v = np.c_[(u0 + u * .2).ravel(), (-.2 + .02 * np.sin(u * 7 + i) * t).ravel(), (.62 - .44 * t).ravel()]; j = (np.arange(8)[:, None] * n_ + np.arange(n_ - 1)).ravel(); put(mesh('dyed', v, np.c_[j, j + 1, j + n_ + 1, j + n_], m_, True), Matrix.Translation(S_.o))
    S_.bar((.55, -.2, .63), (1.4, -.2, .63), .022, .022, oak); [S_.bar((u, -.2, 0), (u, -.2, .66), .035, .035, oak) for u in (.56, 1.39)]
    for i, m_ in enumerate((bluec, redc)): ob(S_, -.62 + i * .27, -.7, 0, [(.11, 0), (.125, .16), (.105, .16), (.001, .12)], wood); ob(S_, -.62 + i * .27, -.7, .12, [(.105, 0), (.001, .002)], m_)
    basket(S_, .05, -.72, 0, 1.15, woolm)
ochrec = Sh('ochrec').surf(C('#e0a02e'), .8)
def woodcutter():
    S_ = Site(0, 0, 0.); Q = Site(-.35, -.18, 0.); [Q.bar((-.42, v, .06 + z * .1), (.42, v, .06 + z * .1), .1, .1, wood) for v in (-.3, .3) for z in range(5)]; [Q.bar((u, -.34, .06 + z * .1), (u, .34, .06 + z * .1), .1, .1, wood) for u in (-.42, .42) for z in range(5)]; roofT(Q, .86, .68, .52, .3, .12); pane(Q, 0, -.35, 0, .4, .22, .04, darkm)
    logs_(S_, .55, .1, 8, .75); S_.bar((.42, -.5, .1), (.78, -.5, .1), .2, .2, bark); ob(S_, .6, -.52, 0, [(.13, 0), (.125, .2), (.001, .2)], wood); S_.bar((.6, -.52, .2), (.72, -.6, .42), .025, .025, oak); S_.bar((.58, -.5, .23), (.64, -.54, .23), .015, .09, iron); [S_.bar((-.05 + i * .02, -.72 + (i % 4) * .06, .03 + (i // 4) * .05), (.28 + i * .015, -.7 + (i % 4) * .06, .03 + (i // 4) * .05), .05, .045, wood) for i in range(10)]
def quarry():
    S_ = Site(0, 0, 0.); Q = Site(-.5, -.1, 0.); body_(Q, .72, .62, .5, .0, WHITE, False, False); shed(Q, -.44, .44, -.42, .64, .36, .82); door(Q, .1, -.32, .19, .36); ashlar(S_, .12, -.52, 6, .19); ashlar(S_, .55, .1, 5, .17); [S_.bar((u, .25, 0), (.72, -.02, 1.05), .05, .05, oak) for u in (.45, .95)]; S_.bar((.72, .5, 0), (.72, -.02, 1.05), .05, .05, oak); put(mesh('r', *tube((.72, -.02, 1.02), (.72, -.05, .42), .012, .012, 6), ropem, True), Matrix.Translation(S_.o)); S_.bar((.62, -.05, .35), (.82, -.05, .35), .18, .15, marble)
    for _ in range(26): x, y = rng.uniform(-.1, 1.05), rng.uniform(-.75, .4); s_ = rng.uniform(.02, .055); put(STONES[rng.integers(6)], Matrix.Translation(S_.p(x, y, s_ * .3)) @ Matrix.Diagonal((s_ * 1.2, s_, s_ * .8, 1)))
def hut(u, v, s_=1., t=0.):
    S_ = Site(0, 0, 0.); Q = Site(u, -v * SE, t); ob(Q, 0, 0, 0, [(.34 * s_, 0), (.33 * s_, .3 * s_)], EARTH, 26); door(Q, 0, -.34 * s_, .15, .26); ob(Q, 0, 0, .26 * s_, [(.45 * s_, 0), (.3 * s_, .2 * s_), (.08 * s_, .42 * s_), (.05 * s_, .47 * s_), (.001, .47 * s_)], straw, 30); [Q.bar((math.cos(a) * .44 * s_, math.sin(a) * .44 * s_, .24 * s_), (math.cos(a) * .05, math.sin(a) * .05, .71 * s_), .03, .03, straw) for a in np.arange(0, 6.28, .33)]
def domus(u, v, w_=.95, d_=.75, h_=.56, m_=None, t=0., rise=.3, two=False):
    Q = Site(u, -v * SE, t); h2 = h_ * (1.75 if two else 1); body_(Q, w_, d_, h2, rise, m_ or CREAM); roofT(Q, w_, d_, h2, rise); door(Q, -.12, -d_ / 2 - .01, .18, .36); wind(Q, w_ * .28, -d_ / 2 - .01, .36, .11, .13, True)
    if two: [wind(Q, x, -d_ / 2 - .01, h_ * 1.35 * HK, .1, .13, i % 2 == 0) for i, x in enumerate((-w_ * .3, 0, w_ * .3))]; Q.bar((-w_ / 2 + .04, -d_ / 2 - .09, h_ * HK + .08), (w_ / 2 - .04, -d_ / 2 - .09, h_ * HK + .08), .17, .03, oak); [Q.bar((x, -d_ / 2 - .165, h_ * HK + .08), (x, -d_ / 2 - .165, h_ * HK + .24), .02, .02, oak) for x in np.linspace(-w_ / 2 + .05, w_ / 2 - .05, 9)]; Q.bar((-w_ / 2 + .04, -d_ / 2 - .165, h_ * HK + .24), (w_ / 2 - .04, -d_ / 2 - .165, h_ * HK + .24), .03, .03, oak)
    return Q
def square(r_=.8, m_=None): S_ = Site(0, 0, 0.); ob(S_, 0, 0, 0, [(r_ * 1.02, 0), (r_, .025), (.001, .026)], m_ or slab, 48); return S_
def village1(): S_ = Site(0, 0, 0.); hut(-.8, .2, 1.15); hut(.15, .72, 1.05); hut(.95, .12, 1.1); hut(-.1, -.62, 1.); ob(S_, .1, .02, 0, [(.13, 0), (.12, .06), (.001, .05)], slab); [S_.bar((.1 + math.cos(a) * .1, .02 + math.sin(a) * .1, .03), (.1, .02, .16), .025, .025, bark) for a in np.arange(0, 6.2, 1.05)]; ob(S_, .1, .02, .05, [(.06, 0), (.045, .09), (.001, .18)], embers, 10); fence_(S_, [(-1.35, -.35), (-1.0, -.8), (-.5, -1.0)], .2); basket(S_, .55, -.55, 0, 1.2, grainm); amphora(S_, .72, -.5, 1.); globe(-1.35, -.45, .01) if False else None
def fount(S_, u, v, s_=.42): ob(S_, u, v, 0, [(.9 * s_, 0), (.9 * s_, .5 * s_), (.78 * s_, .5 * s_), (.78 * s_, .2 * s_), (.001, .2 * s_)], marble, 32); ob(S_, u, v, .38 * s_, [(.79 * s_, 0), (.001, .002)], poolm, 30); ob(S_, u, v, .2 * s_, [(.12 * s_, 0), (.09 * s_, .9 * s_), (.34 * s_, 1.1 * s_), (.36 * s_, 1.16 * s_), (.3 * s_, 1.16 * s_), (.001, 1.05 * s_)], marble, 26); ob(S_, u, v, 1.3 * s_, [(.31 * s_, 0), (.001, .002)], poolm, 24)
def village2(): S_ = square(.62); domus(-1.08, .1, .95, .66, .54, CREAM); domus(.72, -1.05, .95, .66, .54, ROSE_); domus(1.15, .3, .85, .66, .54, CREAM); domus(.0, 1.12, .95, .66, .5, WHITE); ob(S_, 0, 0, .02, [(.2, 0), (.2, .16), (.15, .16), (.001, .1)], slab, 20); ob(S_, 0, 0, .13, [(.15, 0), (.001, .002)], poolm); amphora(S_, .3, -.1, .9); amphora(S_, -.62, -.56, 1.)
def cyp(u, v, s_=.42): Q = Site(u, -v * SE, 0.); a, w_ = KINDS['cypress'][int(abs(u * 10)) % 3]; M_ = Matrix.Translation(Q.o) @ Matrix.Diagonal((s_, s_, s_ * 1.05, 1)); put(a, M_); put(w_, M_)
def village3():
    S_ = square(.78, marble); domus(-1.35, .3, .95, .7, .52, CREAM, 0, .3, True); domus(0, 1.3, 1.25, .7, .52, ROSE_, 0, .3, True); domus(1.35, .3, .95, .7, .52, WHITE, 0, .3, True); domus(-1.1, -1.05, .95, .62, .54, ROSE_); domus(1.1, -1.05, .95, .62, .54, CREAM); fount(S_, 0, -.1, .42); cyp(-2.0, -.1); cyp(2.02, -.1); Q = Site(-.6, -.35, 0); amphora(S_, .5, -.35, .95); basket(S_, -.55, -.42, .02, 1.1, breadm)
def temple(u, v, s_=1.):
    Q = Site(u, -v * SE, 0.); w_, d_ = 1.15 * s_, 1.3 * s_
    for i in range(4): Q.bar((-w_ / 2 - .14 + i * .045, 0, .03 + i * .055), (w_ / 2 + .14 - i * .045, 0, .03 + i * .055), d_ + .28 - i * .09, .06, marble)
    z = .22; Q.bar((-w_ * .32, .16 * s_, z + .36 * s_), (w_ * .32, .16 * s_, z + .36 * s_), d_ * .62, .72 * s_, WHITE); pane(Q, 0, -d_ * .16, z, z + .5 * s_, .26 * s_, .03, goldc)
    for x in np.linspace(-w_ / 2 + .06, w_ / 2 - .06, 5): Q0 = Q; vv, ff = lathe([(.075 * s_, 0), (.075 * s_, .03), (.055 * s_, .05), (.048 * s_, .66 * s_), (.075 * s_, .7 * s_), (.075 * s_, .74 * s_)], 18); put(mesh('c', vv, ff, marble, True), Matrix.Translation(Q.p(x, -d_ / 2 + .07, z)))
    for y in np.linspace(-d_ / 2 + .35, d_ / 2 - .06, 4):
        for x in (-w_ / 2 + .06, w_ / 2 - .06): vv, ff = lathe([(.07 * s_, 0), (.052 * s_, .05), (.046 * s_, .68 * s_), (.075 * s_, .74 * s_)], 14); put(mesh('c', vv, ff, marble, True), Matrix.Translation(Q.p(x, y, z)))
    top = z + .74 * s_; Q.bar((-w_ / 2, 0, top + .05), (w_ / 2, 0, top + .05), d_, .11, marble); R_ = Site(u, -v * SE, math.pi / 2); roofT(R_, d_, w_, top + .1, .34 * s_, .05); f = -d_ / 2 + .0
    put(mesh('ped', [tuple(Q.p(x, f - .01, zz)) for x, zz in ((-w_ / 2, top + .1), (w_ / 2, top + .1), (0, top + .1 + .33 * s_))], [[0, 1, 2]], marble, False)); [Q.bar((sg * (w_ / 2 + .05), f - .04, top + .09), (0, f - .04, top + .13 + .34 * s_), .06, .05, marble) for sg in (-1, 1)]; ob(Q, 0, f - .03, top + .2 * s_, [(.001, 0), (.075, 0), (.075, .02), (.001, .03)], goldc, 20, Matrix.Rotation(math.pi / 2, 4, 'X')); [ob(Q, x, f - .02, zz, [(.04, 0), (.055, .05), (.02, .12), (.001, .14)], goldc) for x, zz in ((-w_ / 2, top + .12), (w_ / 2, top + .12), (0, top + .13 + .35 * s_))]
def village4():
    S_ = square(.95, marble); temple(0, 1.15, 1.08); domus(-1.6, .55, 1.0, .7, .54, WHITE, 0, .32, True); domus(1.6, .55, 1.0, .7, .54, CREAM, 0, .32, True); domus(-1.45, -.95, 1.05, .68, .54, CREAM, 0, .3, True); domus(1.45, -.95, 1.05, .68, .54, ROSE_, 0, .3, True); fount(S_, 0, -.42, .46); cyp(-.86, .75, .46); cyp(.88, .75, .46); cyp(-2.32, -.2, .42); cyp(2.34, -.2, .42)
    for u in (-.5, .5): S_.bar((u - .09, -.72, .06), (u + .09, -.72, .06), .18, .12, marble); ob(S_, u, -.72, .12, [(.07, 0), (.05, .06), (.05, .26), (.06, .34), (.03, .38), (.045, .44), (.001, .5)], goldc, 16); None
def site():                                               # where something is being built: stakes, planks, a heap of stone
    S_ = Site(0, 0, 0.); S_.bar((-.75, 0, .01), (.75, 0, .01), 1.1, .02, EARTH); [S_.bar((u, v, 0), (u, v, .55 + .2 * (v > 0)), .045, .045, oak) for u in (-.7, 0, .7) for v in (-.5, .5)]; [S_.bar((-.75, v, z), (.75, v, z), .03, .04, wood) for v in (-.5, .5) for z in (.28, .52)]; S_.bar((-.7, -.52, .05), (0, -.52, .5), .03, .03, wood); S_.bar((-.55, .1, .14), (.3, .1, .14), .5, .28, slab); ashlar(S_, .3, -.2, 5, .15); logs_(S_, -.35, -.35, 4, .5); [S_.bar((-.6, -.1 + i * .1, .56), (.6, -.1 + i * .1, .56), .09, .025, wood) for i in range(3)]
def cart():
    S_ = Site(0, 0, 0.); [S_.bar((-.42, v, .24), (.18, v, .24), .1, .03, wood) for v in (-.12, 0, .12)]; [S_.bar((-.42, v, .32), (.18, v, .32), .02, .12, oak) for v in (-.17, .17)]; S_.bar((-.42, -.17, .32), (-.42, .17, .32), .02, .12, oak); S_.bar((.18, 0, .24), (.62, 0, .24), .03, .03, oak)
    sack(S_, -.3, -.05, .9, None, .25); sack(S_, -.14, .05, .9, None, .25); amphora_at(S_, .02, -.04, .25); basket(S_, .08, .08, .25, .8, breadm)
    for v in (-.23, .23): M_ = Matrix.Translation(S_.p(-.12, v, .16)) @ Matrix.Rotation(math.pi / 2, 4, 'X'); put(mesh('wh', *lathe([(.16, -.02), (.165, 0), (.16, .02), (.13, .02), (.13, -.02), (.16, -.02)], 24), oak, True), M_); ob(S_, -.12, v, .16, [(.001, -.03), (.035, -.03), (.035, .03), (.001, .03)], oak, 12, Matrix.Rotation(math.pi / 2, 4, 'X')); [S_.bar((-.12 + math.cos(a) * .03, v, .16 + math.sin(a) * .03), (-.12 + math.cos(a) * .14, v, .16 + math.sin(a) * .14), .018, .02, oak) for a in np.arange(0, 6.2, .785)]
    M_ = Matrix.Translation(S_.p(.62, 0, 0)); put(mesh('ox', IV2 * [.2, .1, .11] + [0, 0, .27], IF2, OXM, True), M_); put(mesh('oxh', IV2 * [.075, .055, .06] + [.23, 0, .31], IF2, OXM, True), M_); put(mesh('sn', IV2 * [.035, .04, .035] + [.3, 0, .29], IF2, skinm, True), M_); [put(mesh('horn', *tube((.22, s * .04, .35), (.25, s * .1, .43), .014, .005, 7), linen, True), M_) for s in (-1, 1)]; [put(mesh('l', *tube((u, v, .2), (u + (.02 if i % 2 else -.02), v, 0), .03, .025, 8), OXM, True), M_) for i, (u, v) in enumerate(((.12, .05), (.12, -.05), (-.13, .05), (-.13, -.05)))]; S_.bar((.62 + .1, -.13, .38), (.62 + .1, .13, .38), .04, .04, oak)
OXM = tone('ox', '#a8794a', '#e0c49a', 6.)
def amphora_at(S_, u, v, z): ob(S_, u, v, z, [(.02, 0), (.05, .03), (.08, .12), (.08, .17), (.04, .23), (.03, .28), (.045, .295), (.001, .29)], TERRA)
def tree_(kind_, s_=.8, i=0): a, w_ = KINDS[kind_][i]; M_ = Matrix.Diagonal((s_, s_, s_, 1)); put(a, M_); put(w_, M_)
B = {
 'well': (well, (-1.2, -1.5, 2., .8)), 'farm0': (lambda: farm(0), (-1.7, -1.7, 2.5, 1.3)), 'farm1': (lambda: farm(1), (-1.7, -1.7, 2.5, 1.3)), 'farm2': (lambda: farm(2), (-1.7, -1.7, 2.5, 1.3)), 'mill': (mill, (-1.2, -2., 1.7, .9)), 'bakery': (bakery, (-1.4, -1.6, 2.3, 1.)), 'pen': (pen, (-1.6, -1.5, 2.3, 1.)), 'weaver': (weaver, (-1.3, -1.7, 2., 1.)), 'woodcutter': (woodcutter, (-1.4, -1.4, 1.6, 1.)), 'quarry': (quarry, (-1.4, -1.5, 2.1, 1.)),
 'icon': (lambda: temple(0, 0, 1.), (-1.1, -1.75, 1.1, .75)), 'village1': (village1, (-2., -2., 2.6, 1.7)), 'village2': (village2, (-2.1, -2.2, 3.1, 1.8)), 'village3': (village3, (-2.5, -2.7, 3.7, 2.)), 'village4': (village4, (-2.9, -3.2, 4.1, 2.)), 'site': (site, (-1.2, -1.3, 1.5, 1.)), 'cart': (cart, (-.8, -.8, 1.3, .5)), 'sheep': (lambda: sheep(0, 0, .25), (-.4, -.5, .5, .25)), 'sheepg': (lambda: sheep(0, 0, .25, 0, True), (-.4, -.5, .5, .25)) }
if __name__ == '__main__':
    for n, (f, box) in B.items():
        if not NAMES or n in NAMES: shot(n, f, box, 150, int(os.environ.get('VR_SPP', 40)), n not in ('cart', 'sheep', 'sheepg'))      # what can turn round gets its shadow in the game
    if not NAMES or 'sails' in NAMES:
        for k in range(6): shot('sails%d' % k, lambda: sails(-math.pi / 2 * k / 6), (-1., -2., 1., .4), 150, 32, False, (0, 0, 300, 360))
