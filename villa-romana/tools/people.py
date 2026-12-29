"""People, what they carry, and the small pictures of the interface: python tools/people.py"""
import os; exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py')).read(), 'kit.py', 'exec'))
NAMES = os.environ.get('VR_ONLY', '').split()
TUNIC = {'worker': tone('tw', '#b98a4a', '#dcb676', 9.), 'builder': tone('tb', '#4a7a9c', '#86b2cc', 9.), 'trader': tone('tt', '#a8322c', '#d85a4a', 9.)}
def limb(p, q, r0, r1, m_): put(mesh('limb', *tube(p, q, r0, r1, 9), m_, True)); put(mesh('knob', IV2 * r1 + np.array(q), IF2, m_, True))
def man(who, k=0., carry=False, arms=None, turn=.55):     # walks to the right; k: where in the step, 0..1
    a = k * 2 * math.pi; R_ = Matrix.Rotation(turn * 0, 4, 'Z'); bob = .012 * abs(math.sin(a)); cl = TUNIC[who]; z0 = .46 + bob; n0 = len(COL.objects)
    for sg in (-1, 1):
        sw = math.sin(a) * sg * .13; lift = max(0, math.cos(a) * sg) * .035; hip, foot = (0, sg * .035, .27 + bob), (sw, sg * .04, .02 + lift); knee = ((hip[0] + foot[0]) / 2 + .025, sg * .038, .15 + lift * .6); limb(hip, knee, .034, .028, skinm); limb(knee, foot, .028, .02, skinm); put(mesh('shoe', IV2 * [.045, .024, .02] + [foot[0] + .018, foot[1], foot[2]], IF2, oak, True))
    vv, ff = lathe([(.105, .2), (.1, .22), (.082, .32), (.08, .36), (.088, .44), (.075, .49), (.035, .515), (.001, .515)], 22); vv = np.array(vv) * [1, .82, 1] + [0, 0, bob]; put(mesh('tunic', vv, ff, cl, True)); vv, ff = lathe([(.086, .345), (.088, .36), (.086, .375)], 20); put(mesh('belt', np.array(vv) * [1, .84, 1] + [0, 0, bob], ff, oak, True))
    put(mesh('neck', *tube((0, 0, .5 + bob), (.005, 0, .55 + bob), .024, .022, 8), skinm, True)); put(mesh('head', IV2 * [.062, .056, .07] + [.008, 0, .605 + bob], IF2, skinm, True)); put(mesh('nose', IV2 * [.014, .01, .012] + [.07, 0, .6 + bob], IF2, skinm, True))
    hv = IV2[:]; put(mesh('hair', hv * [.066, .061, .066] + [-.008, 0, .623 + bob], IF2, hairm, True)); put(mesh('face', IV2 * [.05, .05, .052] + [.022, 0, .594 + bob], IF2, skinm, True))
    if who == 'trader': vv, ff = lathe([(.09, 0), (.09, .012), (.05, .02), (.045, .05), (.001, .06)], 20); put(mesh('hat', np.array(vv) + [0, 0, .655 + bob], ff, straw, True)); put(mesh('cloak', IV2 * [.05, .1, .15] + [-.055, 0, .4 + bob], IF2, goldc if False else ochre2, True))
    if who == 'builder': vv, ff = lathe([(.062, .632), (.066, .64), (.062, .65)], 18); put(mesh('band', np.array(vv) + [.0, 0, bob], ff, linen, True))
    for sg in (-1, 1):
        sh = (0, sg * .085, .47 + bob)
        if carry: el, ha = (.05, sg * .115, .56 + bob), (.01, sg * .06, .67 + bob)
        elif arms: el, ha = arms(sg, bob)
        else: s2 = -math.sin(a) * sg * .1; el, ha = (s2 * .5 - .01, sg * .11, .37 + bob), (s2 + .03, sg * .1, .29 + bob)
        limb(sh, el, .026, .021, skinm if who != 'builder' else skinm); limb(el, ha, .021, .018, skinm); put(mesh('sleeve', *tube(sh, tuple(np.array(sh) + (np.array(el) - np.array(sh)) * .45), .036, .038, 9), cl, True))
    M_ = Matrix.Rotation(-.38, 4, 'Z')
    for o in list(COL.objects)[n0:]: o.matrix_world = M_ @ o.matrix_world
ochre2 = Sh('ochre2').surf(C('#d89a34'), .85)
def build_pose(k): man('builder', 0, arms=lambda sg, b: ((.09, .11, .42), (.16, .06, .42 + .16 * (k < .5) - .06 * (k >= .5))) if sg > 0 else ((.07, -.11, .38), (.13, -.05, .33))); h = .42 + .16 * (k < .5) - .06 * (k >= .5); put(mesh('haft', *tube((.15, .04, h - .05), (.21, .02, h + .15), .01, .01, 6), oak, True), Matrix.Rotation(-.38, 4, 'Z')); beam_ = put(mesh('hd', IV2 * [.05, .028, .028] + [.21, .02, h + .16], IF2, iron, True), Matrix.Rotation(-.38, 4, 'Z'))
# ---------- what is carried and stored ----------
O_ = lambda: Site(0, 0, 0.)
def g_water(): S_ = O_(); ob(S_, 0, 0, 0, [(.1, 0), (.14, .22), (.12, .22), (.001, .17)], wood, 26); [ob(S_, 0, 0, z, [(r_, 0), (r_ + .012, .012), (r_, .024)], iron, 26) for z, r_ in ((.03, .104), (.15, .127))]; ob(S_, 0, 0, .19, [(.122, 0), (.001, .003)], WATERI, 24); [S_.bar((s * .13, 0, .2), (s * .1, 0, .34), .02, .03, oak) for s in (-1, 1)]; S_.bar((-.11, 0, .345), (.11, 0, .345), .025, .025, oak)
WATERI = Sh('wateri').surf(C('#2f9fe0'), .1, spec=.8)
def bust(who):
    S_ = O_(); cl = TUNIC[who]; ob(S_, 0, 0, -.06, [(.17, 0), (.165, .1), (.12, .16), (.05, .185), (.001, .19)], cl, 30); put(mesh('neck', *tube((0, 0, .1), (0, -.005, .2), .04, .038, 14), skinm, True)); put(mesh('head', icos(4)[0] * [.088, .082, .1] + [0, -.01, .25], icos(4)[1], skinm, True)); put(mesh('hair', icos(4)[0] * [.094, .09, .09] + [0, .012, .285], icos(4)[1], hairm, True)); put(mesh('face', icos(4)[0] * [.08, .06, .075] + [0, -.045, .235], icos(4)[1], skinm, True)); [put(mesh('eye', IV2 * [.0115, .008, .015] + [s * .032, -.1, .25], IF2, darkm, True)) for s in (-1, 1)]; [put(mesh('brow', IV2 * [.018, .008, .006] + [s * .033, -.098, .277], IF2, hairm, True)) for s in (-1, 1)]; put(mesh('nose', IV2 * [.013, .018, .018] + [0, -.107, .228], IF2, skinm, True)); put(mesh('mouth', IV2 * [.022, .008, .0055] + [0, -.1, .196], IF2, redc, True)); [put(mesh('ear', IV2 * [.014, .02, .024] + [s * .09, -.01, .245], IF2, skinm, True)) for s in (-1, 1)]
    if who == 'trader': ob(S_, 0, 0, .315, [(.155, 0), (.155, .012), (.09, .03), (.08, .085), (.001, .1)], straw, 32); put(mesh('cl', IV2 * [.18, .1, .07] + [0, -.0, .09], IF2, ochre2, True)); put(mesh('pin', IV2 * .02 + [.09, -.1, .1], IF2, goldc, True))
    if who == 'builder': ob(S_, 0, .0, .29, [(.093, 0), (.097, .012), (.093, .026)], linen, 30); put(mesh('haft', *tube((.12, -.1, -.04), (.17, -.12, .2), .012, .012, 8), oak, True)); S_.bar((.13, -.125, .21), (.22, -.125, .19), .045, .05, iron)
    if who == 'worker': ob(S_, 0, -.0, .12, [(.07, 0), (.075, .012), (.06, .022)], redc, 24)
def sheaf(S_, u=0., s_=1.):
    r_ = np.random.default_rng(4)
    for i in range(150): a, q = r_.uniform(0, 6.28), .075 * r_.random() ** .5; x, y = math.cos(a) * q, math.sin(a) * q; t = 1.9 + r_.random() * .4; S_.bar(((u + x * 1.25) * s_, y * 1.25 * s_, 0), ((u + x * .45) * s_, y * .45 * s_, .17 * s_), .009, .009, grainm); S_.bar(((u + x * .45) * s_, y * .45 * s_, .17 * s_), ((u + x * t) * s_, y * t * s_, .33 * s_), .009, .009, grainm); put(mesh('e', IV2 * [.013, .013, .035] * s_ + [(u + x * t * 1.08) * s_, y * t * 1.08 * s_, .36 * s_], IF2, grainm, True))
    ob(S_, u * s_, 0, .15 * s_, [(.046 * s_, 0), (.05 * s_, .02 * s_), (.046 * s_, .04 * s_)], redc)
def g_wheat(): sheaf(O_())
def g_flour(): S_ = O_(); sack(S_, 0, 0, 1.45, linen); ob(S_, 0, 0, .26, [(.05, 0), (.055, .02), (.05, .035)], ropem)
def g_bread(): S_ = O_(); basket(S_, 0, 0, 0, 1.35, None); [loaf(S_, math.cos(k * 2.2) * .065 * (k > 0), math.sin(k * 2.2) * .065 * (k > 0), .13 + .03 * (k % 2) + .03 * (k == 0), 1.15) for k in range(6)]
def g_wool():
    S_ = O_(); r_ = np.random.default_rng(3)
    for _ in range(90): p = r_.standard_normal(3); p /= np.linalg.norm(p); put(mesh('curl', IV2 * r_.uniform(.035, .055) + p * [.13, .11, .09] + [0, 0, .11], IF2, woolm, True))
def g_cloth(): S_ = O_(); [S_.bar((-.14 + i * .004, 0, .035 + i * .066), (.14 - i * .003, 0, .035 + i * .066), .2, .062, m_) for i, m_ in enumerate((bluec, linen, redc))]; S_.bar((-.145, -.0, .1), (.145, 0, .1), .03, .212, goldc) if False else None; S_.bar((-.02, 0, .1), (.02, 0, .1), .215, .21, ochre2)
PURP = Sh('purp').surf(C('#6a2474'), .3, spec=.5); FISHC = Sh('fishc').surf(C('#7fb4d6'), .25, spec=.8); SAUS = tone('saus', '#8a3420', '#cc6a3e', 9.); PORK = tone('pork', '#d88a78', '#f4bfae', 7.)
def g_fish(): S_ = O_(); M_ = Matrix.Translation((0, 0, .2)) @ Matrix.Rotation(-.35, 4, 'Y'); put(mesh('f', IV2 * [.2, .05, .085], IF2, FISHC, True), M_); put(mesh('t', [(-.17, 0, 0), (-.3, 0, .1), (-.26, 0, 0), (-.3, 0, -.1)], [[0, 1, 2, 3]], FISHC, False), M_); put(mesh('fin', [(-.05, 0, .07), (.06, 0, .08), (-.06, 0, .15)], [[0, 1, 2]], FISHC, False), M_); put(mesh('e', IV2 * .02 + [.13, -.04, .02], IF2, linen, True), M_); put(mesh('e2', IV2 * .011 + [.135, -.056, .02], IF2, darkm, True), M_)
def g_pork(): S_ = O_(); M_ = Matrix.Translation((0, 0, .17)) @ Matrix.Rotation(.75, 4, 'Y'); vv, ff = lathe([(.001, -.17), (.11, -.12), (.14, -.02), (.09, .1), (.045, .16), (.001, .17)], 22); put(mesh('h', vv, ff, PORK, True), M_); vv, ff = lathe([(.025, .15), (.025, .27), (.045, .29), (.03, .32), (.001, .32)], 14); put(mesh('b', vv, ff, linen, True), M_); vv, ff = lathe([(.001, -.172), (.075, -.15), (.001, -.14)], 20); put(mesh('c', vv, ff, redc, True), M_)
def g_sausage():
    for i in range(3): a, b, c = [-.17 + .02 * i, -.02 * i, .06 + i * .085], [-.03 + .02 * i, -.03 - .02 * i, .03 + i * .085], [.14 + .01 * i, -.02 * i, .07 + i * .085]; [put(mesh('s', *tube(tuple(p), tuple(q), .047, .047, 12), SAUS, True)) for p, q in ((a, b), (b, c))]; [put(mesh('k', IV2 * .047 + p, IF2, SAUS, True)) for p in (a, b, c)]
def g_grapes():
    r_ = np.random.default_rng(4); [put(mesh('g', IV2 * r_.uniform(.036, .044) + [r_.normal(0, .012) + math.cos(a) * w_ * .1, math.sin(a) * w_ * .08, .32 - k * .055], IF2, PURP, True)) for k, w_, n_ in ((0, .8, 6), (1, 1.05, 8), (2, .95, 7), (3, .7, 6), (4, .4, 4), (5, .05, 1)) for a in np.arange(n_) * 6.283 / n_ + k]; put(mesh('st', *tube((0, 0, .33), (.03, 0, .43), .013, .01, 7), bark, True)); put(mesh('lf', [(0, 0, .37), (-.09, -.03, .44), (-.17, -.02, .39), (-.12, -.04, .33)], [[0, 1, 2, 3]], Sh('gl').surf(C('#6aa03a'), .7), False))
def g_flax():
    S_ = O_(); r_ = np.random.default_rng(7); G_ = tone('fst', '#6a8a34', '#a8bc5a', 5.); [S_.bar((r_.normal(0, .02), r_.normal(0, .02), .0 + .02 * (i % 3)), (r_.normal(0, .1), r_.normal(0, .05), .38 + r_.normal(0, .03)), .013, .013, G_) for i in range(34)]; [put(mesh('b', IV2 * [.034, .03, .022] + [r_.normal(0, .1), r_.normal(-.03, .05), .39 + r_.normal(0, .035)], IF2, Sh('fb').surf(C('#4f7ee6'), .5), True)) for _ in range(20)]; ob(S_, 0, 0, .13, [(.055, 0), (.06, .02), (.055, .05)], redc, 18)
def g_clay(): r_ = np.random.default_rng(6); CL = tone('gcl', '#a8583a', '#d99468', 5.); [put(mesh('c', IV2 * [.12, .1, .075] + np.array(q), IF2, CL, True)) for q in ((-.1, 0, .075), (.11, .01, .075), (0, -.05, .07), (.005, 0, .175))]
def g_pottery(): S_ = O_(); ps = [(.045, 0), (.05, .015), (.13, .1), (.14, .18), (.09, .27), (.06, .3), (.06, .345), (.095, .375), (.095, .39), (.07, .388), (.055, .35), (.001, .34)]; ob(S_, 0, 0, 0, ps, TERRA, 30); ob(S_, 0, 0, .352, [(.058, 0), (.001, .001)], darkm, 20); ob(S_, 0, 0, .135, [(.141, 0), (.143, .05)], Sh('pb').surf(C('#2a1a18'), .4, spec=.4), 30); [put(mesh('h', *tube((s * .07, 0, .33), (s * .15, 0, .29), .016, .016, 8), TERRA, True)) or put(mesh('h', *tube((s * .15, 0, .29), (s * .13, 0, .2), .016, .016, 8), TERRA, True)) for s in (-1, 1)]
def g_furniture(): S_ = O_(); [S_.bar((a, b_, 0), (a, b_, .2 if b_ < 0 else .44), .035, .035, wood) for a in (-.11, .11) for b_ in (-.1, .1)]; S_.bar((-.13, 0, .2), (.13, 0, .2), .24, .035, wood); [S_.bar((-.12, .1, z), (.12, .1, z), .022, .05, wood) for z in (.3, .4)]; S_.bar((-.1, -.01, .235), (.1, -.01, .235), .18, .04, redc)
def g_wine(): S_ = O_(); amphora(S_, -.03, 0, 1.25); ob(S_, .17, -.08, 0, [(.045, 0), (.045, .01), (.012, .02), (.012, .08), (.05, .11), (.055, .16), (.045, .16), (.001, .13)], goldc, 20); ob(S_, .17, -.08, .145, [(.046, 0), (.001, .002)], Sh('wn').surf(C('#8a1638'), .15, spec=.8), 18)
def g_wood(): S_ = Site(0, 0, .95); logs_(S_, -.0, -.1, 6, .4)
def g_stone(): S_ = O_(); [S_.bar((x - .09, y, z), (x + .09, y, z), .16, .12, marble) for x, y, z in ((-.1, 0, .06), (.1, .01, .06), (0, .005, .182))]
def coin(S_, u, v, z, t=None, s_=1.): M_ = Matrix.Translation(S_.p(u, v, z)) @ (t or Matrix()); put(mesh('coin', *lathe([(.001, 0), (.085 * s_, 0), (.09 * s_, .008), (.085 * s_, .018), (.07 * s_, .014), (.001, .014)], 30), goldc, True), M_); put(mesh('mark', IV2 * [.03 * s_, .022 * s_, .008] + [0, 0, .016], IF2, goldc, True), M_)
def g_gold(): S_ = O_(); [coin(S_, -.09 + .006 * (i % 3), .0, i * .021) for i in range(7)]; [coin(S_, .1 - .005 * (i % 2), .02, i * .021) for i in range(4)]; coin(S_, .02, -.12, .055, Matrix.Rotation(1.05, 4, 'X') @ Matrix.Rotation(.2, 4, 'Y'))
def g_laurel():
    S_ = O_(); r_ = np.random.default_rng(1)
    for sg in (-1, 1):
        for i in range(13):
            t = i / 12; a = -math.pi / 2 + sg * (.18 + t * 2.62); c_ = np.array([math.cos(a) * .2, 0, .23 + math.sin(a) * .2])
            for side in (-1, 1): d = a + sg * math.pi / 2 + side * .62; e = np.array([math.cos(d), 0, math.sin(d)]); n = np.array([-e[2], 0, e[0]]); L_ = .085; v = [c_, c_ + e * L_ * .5 + n * .02 + [0, -.012, 0], c_ + e * L_, c_ + e * L_ * .5 - n * .02 + [0, -.012, 0]]; put(mesh('leaf', v, [[0, 1, 2, 3]], goldc, False))
    ob(S_, 0, -.01, .025, [(.001, 0), (.03, 0), (.03, .02), (.001, .03)], redc, 14, Matrix.Rotation(math.pi / 2, 4, 'X'))
def g_people(): S_ = O_(); [(put(mesh('h', IV2 * [.07, .065, .078] + [x, y, .27], IF2, skinm, True)), put(mesh('hh', IV2 * [.075, .07, .07] + [x, y + .012, .292], IF2, hairm, True)), ob(S_, x, y, 0, [(.13, 0), (.12, .12), (.05, .19), (.001, .2)], m_)) for x, y, m_ in ((-.12, .08, TUNIC['builder']), (.13, .08, TUNIC['trader']), (0, -.06, TUNIC['worker']))]
def g_hammer(): put(mesh('haft', *tube((-.14, 0, .03), (.1, 0, .36), .02, .017, 10), oak, True)); S_ = O_(); S_.bar((.02, 0, .42), (.2, 0, .29), .09, .1, iron)
def g_star(): 
    v = [(0, -.03, 0)] + [(math.cos(math.pi / 2 + i * math.pi / 5) * (.2 if i % 2 == 0 else .088), 0, math.sin(math.pi / 2 + i * math.pi / 5) * (.2 if i % 2 == 0 else .088)) for i in range(10)]; put(mesh('star', np.array(v) + [0, 0, .2], [[0, 1 + i, 1 + (i + 1) % 10] for i in range(10)], goldc, False)); v[0] = (0, .03, 0); put(mesh('starb', np.array(v) + [0, 0, .2], [[0, 1 + (i + 1) % 10, 1 + i] for i in range(10)], goldc, False))
G = {k: v for k, v in list(globals().items()) if k.startswith('g_') and callable(v)}
if __name__ == '__main__':
    want = lambda n: not NAMES or n in NAMES
    for who in ('worker', 'builder', 'trader'):
        for c in (0, 1):
            for k in range(8):
                n = '%s%s%d' % (who, 'c' if c else '', k)
                if want(who): shot(n, lambda: man(who, k / 8, bool(c)), (-.35, -.75, .55, .2), 160, 24, False, (0, 0, 144, 152))
    for k in range(2):
        if want('hammer'): shot('hammering%d' % k, lambda: build_pose(k * .6), (-.35, -.75, .55, .2), 160, 24, False, (0, 0, 144, 152))
    for n, f in G.items():
        if want(n): shot(n, f, (-.32, -.42, .32, .14), 260, 48, False)
    for who in ('worker', 'builder', 'trader'):
        if want('p_' + who): shot('p_' + who, lambda: bust(who), (-.26, -.42, .26, .12), 300, 64, False)
