# Run by scene.py inside its own namespace for `"theme": "winter"` (after autumn.py, whose timbered walls it borrows): a village under snow, lights in every window.
exec(compile(open(os.path.join(HERE, 'autumn.py')).read(), 'autumn.py', 'exec'))
warm = glow('warmpane2', '#ffb347', 3.4); BULB = [glow('bulb%d' % i, c, 5.) for i, c in enumerate(('#ffcf6a', '#ff7a5a', '#7ad0ff', '#ffe9b0'))]
coal_ = Sh('coalbit').surf(C('#1c1a1c'), .7); carrot = Sh('carrot').surf(C('#f07a1c'), .6); scarf = Sh('scarf').surf(C('#c2303a'), .9); green_ = Sh('scarfg').surf(C('#2f7a5a'), .9)
def quilt(S_, w_, d_, h_, rise, over, thick=.13):          # a thick quilt of snow over both slopes, rounded at its edge
    a_, b_ = 57, 45; u, t = np.meshgrid(np.linspace(-1, 1, a_), np.linspace(-1, 1, b_)); wob = nd.gaussian_filter(rng.standard_normal(u.shape), 2.4); wob /= wob.std(); rim_ = np.clip(np.minimum(1. - abs(u), 1. - abs(t)) * 6 + .16 * wob, 0, 1) ** .5; Y = t * (d_ / 2 + over + .02); z = h_ + rise * (1 - np.sqrt(Y * Y + .004) / (d_ / 2)) + .02 + thick * rim_ + .014 * wob
    v = np.c_[(u * (w_ / 2 + over + .03)).ravel(), Y.ravel(), z.ravel()]; i = (np.arange(b_ - 1)[:, None] * a_ + np.arange(a_ - 1)).ravel(); put(mesh('quilt', v, np.c_[i, i + 1, i + a_ + 1, i + a_], snowm, True), Matrix.Translation(S_.o) @ S_.R.to_4x4())
def icicles(S_, u0, u1, v, z):
    for u in np.arange(u0, u1, .07):
        if rng.random() < .6: L_ = rng.uniform(.05, .15); put(mesh('icicle', *tube(S_.p(u, v, z), S_.p(u, v, z - L_), .012, .002, 5), icem, True))
icem = Sh('icicle').surf(C('#cfe9f6'), .15, spec=.7)
def string(S_, a, b_, sag=.12, n_=9):                      # fairy lights on a rope
    a, b_ = np.array(a, float), np.array(b_, float); pts = [a + (b_ - a) * t - [0, 0, sag * 4 * t * (1 - t)] for t in np.linspace(0, 1, n_ * 2 + 1)]
    for p_, q_ in zip(pts[:-1], pts[1:]): put(mesh('wire', *tube(S_.p(*p_), S_.p(*q_), .007, .007, 5), iron, True))
    bv, bf = icos(2)
    for i, p_ in enumerate(pts[1::2]): put(mesh('bulb', bv * .034, bf, BULB[i % 4], True), Matrix.Translation(S_.p(p_[0], p_[1], p_[2] - .03)))
def drift_(S_, u, v, a, b_, c): lump(S_, u, v, 0, a, b_, c, snowm)
def chalet(x, y, turn=0., w_=1.45, d_=.95, h_=.58, rise=.52):
    S_ = Site(x, y, turn); body(S_, w_, d_, h_, rise); shingles(S_, w_, d_, h_, rise, .2); quilt(S_, w_, d_, h_, rise, .2); chimney(S_, w_ * .28, .17, h_ + .25, h_ + rise + .32); S_.bar((w_ * .28 - .13, .17, h_ + rise + .39), (w_ * .28 + .13, .17, h_ + rise + .39), .26, .06, snowm)
    f = -d_ / 2 - .01; door(S_, -w_ * .08, f); pane(S_, -w_ * .33, f - .01, h_ * .56); pane(S_, w_ * .22, f - .01, h_ * .56); pane(S_, w_ * .38, f - .01, h_ * .56, .13)
    e = h_ - rise * .2 / (d_ / 2); icicles(S_, -w_ / 2 - .1, w_ / 2 + .1, -d_ / 2 - .2, e + .01); string(S_, (-w_ / 2 - .15, -d_ / 2 - .22, e - .01), (w_ / 2 + .15, -d_ / 2 - .22, e - .01), .06, 9)
    for u, a in ((-w_ / 2 - .08, .24), (w_ / 2 + .06, .28), (w_ * .3, .2)): drift_(S_, u, -d_ / 2 - .04, a, .17, .13)
    for i in range(9): S_.bar((w_ / 2 + .1 + .001 * i, -.1 + (i % 3) * .13, .07 + (i // 3) * .12), (w_ / 2 + .42, -.1 + (i % 3) * .13, .07 + (i // 3) * .12), .11, .11, wood)
    S_.bar((w_ / 2 + .08, .03, .43), (w_ / 2 + .44, .03, .43), .42, .06, snowm)
def church(x, y, turn=0.):
    chalet(x + .75, y, turn, 1.5, 1.0, .72, .62); S_ = Site(x - .38, y - .05, turn); a = .34; wall(S_, (-a, -a), (a, -a), 1.5, 0, .15); wall(S_, (a, -a), (a, a), 1.5, 0, .15); wall(S_, (-a, a), (-a, -a), 1.5, 0, .15); S_.bar((-a, 0, 1.0), (a, 0, 1.0), a * 2, 1.2, plaster)
    for z in (.55, 1.12): pane(S_, 0, -a - .08, z, .15, .22)
    for k_, (r0, r1, z0, z1) in enumerate(((.56, .30, 1.46, 1.95), (.31, .02, 1.95, 2.7))): vv, ff = lathe([(r0, 0), (r1, z1 - z0)], 4); put(mesh('spire', vv, ff, snowm if k_ else shingle, False), Matrix.Translation(S_.p(0, 0, z0)) @ Matrix.Rotation(turn + math.pi / 4, 4, 'Z')); vv, ff = lathe([(r0 + .015, .1), (r1 + .02, z1 - z0 + .02)], 4); put(mesh('spires', vv, ff, snowm, False), Matrix.Translation(S_.p(0, 0, z0)) @ Matrix.Rotation(turn + math.pi / 4, 4, 'Z'))
    bv, bf = icos(3); put(mesh('knob', bv * .05, bf, glow('knob', '#ffcf5a', 1.6), True), Matrix.Translation(S_.p(0, 0, 2.74)))
def snowman(x, y, turn=0.):
    S_ = Site(x, y, turn); bv, bf = icos(4); ball = lambda u, v, z, r_, m_: put(mesh('b', bv * r_, bf, m_, True), Matrix.Translation(S_.p(u, v, z)))
    for z, r_ in ((.17, .2), (.42, .145), (.63, .105)): ball(0, 0, z, r_, snowm)
    ball(-.035, -.092, .665, .014, coal_); ball(.04, -.092, .665, .014, coal_); [ball(0, -.142 + .006 * k_, .38 + .06 * k_, .014, coal_) for k_ in range(3)]; put(mesh('nose', *tube(S_.p(0, -.09, .632), S_.p(.02, -.24, .622), .02, .003, 8), carrot, True))
    turned_ = lathe([(.112, 0), (.125, .02), (.112, .05)], 20); put(mesh('scarf', *turned_, scarf, True), Matrix.Translation(S_.p(0, 0, .52))); S_.bar((.07, -.1, .54), (.1, -.15, .36), .05, .02, scarf); vv, ff = lathe([(.0, .0), (.15, .0), (.15, .015), (.09, .018), (.085, .13), (.0, .135)], 20); put(mesh('hat', vv, ff, coal_, True), Matrix.Translation(S_.p(0, 0, .71))); S_.bar((-.12, 0, .45), (-.32, -.05, .58), .018, .018, oak); S_.bar((.12, 0, .45), (.32, -.05, .55), .018, .018, oak); drift_(S_, 0, 0, .3, .26, .05)
def sleigh(x, y, turn=0.):                                 # red, with a load of parcels
    S_ = Site(x, y, turn); red_ = Sh('sleigh').surf(C('#b0282c'), .4, spec=.5); [S_.bar((-.42, v, .04), (.4, v, .04), .03, .03, iron) or [S_.bar((.4 + .1 * math.sin(k_ * .35), v, .04 + .1 * (1 - math.cos(k_ * .35))), (.4 + .1 * math.sin(k_ * .35 + .35), v, .04 + .1 * (1 - math.cos(k_ * .35 + .35))), .03, .03, iron) for k_ in range(6)] for v in (-.17, .17)]
    S_.bar((-.38, 0, .13), (.3, 0, .13), .38, .05, oak); [S_.bar((-.38, v, .23), (.28, v, .2), .035, .16, red_) for v in (-.18, .18)]; S_.bar((-.38, -.18, .28), (-.38, .18, .28), .04, .28, red_); S_.bar((.3, -.18, .21), (.3, .18, .21), .04, .14, red_)
    for u, v, s_, c in ((-.24, -.05, .17, '#2458b0'), (-.05, .06, .15, '#d8931c'), (.12, -.05, .14, '#2f7a3c'), (-.16, .08, .12, '#c2303a')): m = Sh('g' + c).surf(C(c), .55); S_.bar((u - s_ / 2, v, .16 + s_ / 2), (u + s_ / 2, v, .16 + s_ / 2), s_, s_, m); S_.bar((u - s_ / 2 - .003, v, .16 + s_ / 2), (u + s_ / 2 + .003, v, .16 + s_ / 2), .03, s_ + .01, snowm)
def bench(x, y, turn=0.): S_ = Site(x, y, turn); [S_.bar((-.3, v, .17), (.3, v, .17), .07, .03, oak) for v in (-.08, 0, .08)]; [S_.bar((-.3, .13, z), (.3, .13, z), .02, .07, oak) for z in (.28, .38)]; [S_.bar((u, .0, 0), (u, .0, .17), .05, .2, iron) for u in (-.24, .24)]; S_.bar((-.29, -.01, .2), (.29, -.01, .2), .19, .035, snowm); S_.bar((-.3, .13, .43), (.3, .13, .43), .04, .03, snowm)
def lights(x0, y0, x1, y1):                                # two posts with a string of lights between them
    a, b_ = Site(x0, y0), Site(x1, y1); [q_.bar((0, 0, -.1), (0, 0, .95), .05, .05, wood) and q_.bar((-.04, 0, .97), (.04, 0, .97), .08, .05, snowm) for q_ in (a, b_)]; e = b_.o - a.o; string(a, (0, 0, .9), (e.x, e.y, e.z + .9), .22, 12)
def stall(x, y, turn=0.):                                  # a market stall: striped cloth under snow, lanterns, gingerbread and oranges
    S_ = Site(x, y, turn); [S_.bar((u, v, 0), (u, v, .72 if v < 0 else .9), .05, .05, oak) for u in (-.45, .45) for v in (-.25, .25)]; S_.bar((-.48, -.22, .3), (.48, -.22, .3), .24, .05, oak); S_.bar((-.48, -.3, .16), (.48, -.3, .16), .03, .27, wood)
    for i in range(9): S_.bar((-.48 + i * .12, -.36, .7), (-.48 + i * .12, .3, .94), .12, .02, scarf if i % 2 else whitem)
    a_, b2 = 21, 13; u, t = np.meshgrid(np.linspace(-1, 1, a_), np.linspace(-1, 1, b2)); r_ = np.clip(np.minimum(1 - abs(u), 1 - abs(t)) * 5, 0, 1) ** .5; i = (np.arange(b2 - 1)[:, None] * a_ + np.arange(a_ - 1)).ravel(); put(mesh('cloth', np.c_[(u * .5).ravel(), (.08 + t * .24).ravel(), (.87 + t * .087 + .06 * r_).ravel()], np.c_[i, i + 1, i + a_ + 1, i + a_], snowm, True), Matrix.Translation(S_.o) @ S_.R.to_4x4()); bv, bf = icos(3)
    for i in range(26): put(mesh('fruit', bv * rng.uniform(.028, .036), bf, (carrot, scarf, green_)[i // 9], True), Matrix.Translation(S_.p(-.38 + (i // 9) * .3 + rng.uniform(-.1, .1), -.22 + rng.uniform(-.08, .08), .35 + rng.uniform(0, .04))))
    [S_.bar((u, -.33, .56), (u, -.33, .66), .07, .07, LAMP) for u in (-.4, .4)]
MOREMAKE = {k_: globals()[k_] for k_ in ('chalet', 'church', 'snowman', 'sleigh', 'bench', 'lights', 'stall')}
