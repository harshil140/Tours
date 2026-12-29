"""The six common foes as figures with a body, after the player's paintings, seen from above as the hero is: python tools/troupe.py [trial <out.png> | names]. Needs VR_WORK.
   src/art/c_<name>.webp and cast.json: 5 rows (towards us ... away), 10 moments of the walk. Then tools/pack.py. (tools/puppets.py, which bent the flat paintings, keeps only the great ones.)"""
import os, sys, math, json
ARGV = sys.argv[1:]; sys.argv = ['x']; MINE4 = os.path.dirname(os.path.abspath(__file__)); _s = open(os.path.join(MINE4, 'cast.py')).read().split("if __name__ == '__main__':")[0]; __file__ = os.path.join(MINE4, 'cast.py'); exec(compile(_s, 'cast.py', 'exec'))
sin, cos, pi = math.sin, math.cos, math.pi; V = lambda *a: np.array(a, float)
EL = math.radians(48); CE, SE = cos(EL), sin(EL)
def mat(hex_, rough=.7, spec=.3, kind=None): return M(hex_, rough, spec, 0, kind)
def shiny(name, col, rough=.18, e=0., ecol=None, coat=.5):
    if name not in _m: q = Sh(name); _m[name] = q.end(q.n('BsdfPrincipled', {'Base Color': C(col), 'Roughness': rough, 'Specular IOR Level': .8, 'Coat Weight': coat, 'Coat Roughness': .1, 'Emission Color': C(ecol or col), 'Emission Strength': e}))
    return _m[name]
def faceted(c, r, m, sd, n=60, R=None):     # a cut stone: a ball with many flat faces
    q = np.random.default_rng(sd); d = q.standard_normal((n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; v = BI * np.minimum(1, (.9 / np.maximum(.05, BI @ d.T)).min(1))[:, None] * np.array(r); v = v @ R.T if R is not None else v; put(mesh('f', v + np.array(c), BF, m, False))
def shard(p, d, L, w, m):
    d = nrm(d); a = nrm(np.cross(d, [0.3, 1, .2])); b = np.cross(d, a); p = np.array(p, float); P = [p + (cos(k * TAU / 5) * a + sin(k * TAU / 5) * b) * w for k in range(5)]; v = P + [p + q_ * 1 for q_ in []] + [p + d * L, p - d * w * .6]; put(mesh('s', np.array(v), [[k, (k + 1) % 5, 5] for k in range(5)] + [[(k + 1) % 5, k, 6] for k in range(5)], m, False))
nrm = lambda v: np.asarray(v, float) / max(1e-6, np.linalg.norm(v))
def eyeball(p, r, R=None, col='#140d1c'): ball(p, r, shiny('eye' + col, col, .06), R); ball((p[0] + r[0] * .8, p[1] + r[1] * .35, p[2] + r[2] * .38), r[1] * .3, G('#ffffff', 2.2))
def hoodling(k):
    a = k * TAU; s_ = sin(a); bob = .045 * abs(s_); lean = .1; R = rot(.07 * s_, lean); T = lambda *p: tuple(R @ V(*p) + [0, 0, bob])
    robe_, dark, cuff = mat('#56348e', .9, .12, 'cloth'), mat('#311d5c', .95, .1, 'cloth'), mat('#744aae', .85, .2, 'cloth')
    for s in (-1, 1): q = s_ * s; ball((q * .17 + .03, s * .11, .055 + max(0, cos(a) * s) * .08), (.11, .072, .056), mat('#2c2038', .6, .4, 'leather'))
    robe([(.33, .09), (.31, .16), (.25, .3), (.19, .45), (.17, .55), (.11, .62), (.001, .64)], robe_, (0, 0, bob), R, 9, .12, a, rag=.028); robe([(.342, .08), (.335, .12), (.32, .16)], cuff, (0, 0, bob), R, 9, .12, a, rag=.028)
    for t in (-.0,): line([T(.2, 0, .55), T(.27, 0, .38), T(.31, 0, .18)], .02, .014, dark)
    lat([(.245, .5), (.21, .56), (.14, .63), (.05, .66)], dark, (0, 0, bob), R=R, n=36); ball(T(.17, 0, .55), (.035, .045, .045), shiny('clasp', '#c79a4a', .3))
    h = V(*T(.04, 0, .86)); Rh = rot(.06 * s_, -.12)
    hb = np.array(BI) * [.29, .305, .29]; face = hb @ np.eye(3); put(mesh('hood', face @ Rh.T + h, BF, robe_, True, {'tx': hb}))
    ball(h + Rh @ V(.14, 0, -.015), (.165, .215, .2), shiny('void', '#07040d', .9, 0, None, 0), Rh)
    rim = [h + Rh @ V(.23 + .025 * sin(t), cos(t) * .215, -.02 + sin(t) * .215) for t in np.linspace(0, TAU, 33)]; [lim(rim[i], rim[i + 1], .036, .036, cuff) for i in range(32)]
    tip = [h + Rh @ V(*p) for p in ((-.05, 0, .22), (-.16, .01, .34), (-.28, .02 + .03 * s_, .38), (-.4, .04 + .06 * s_, .32))]; line(tip, .14, .012, robe_)
    for s in (-1, 1): ball(h + Rh @ V(.295, s * .082, .0), (.022, .04, .056), G('#ffcf3a', 3.2), Rh @ rot(s * .28)); ball(h + Rh @ V(.318, s * .075, .016), .012, G('#fff6c0', 4))
    sw = .1 * cos(a); sh_r, sh_l = V(*T(.04, -.19, .52)), V(*T(.04, .19, .52)); hr = sh_r + V(.2, -.1, -.08); hl = sh_l + V(.1 + sw, .09, -.16)
    for sh, ha in ((sh_r, hr), (sh_l, hl)): lim(sh, sh + (ha - sh) * .9, .075, .095, robe_); lim(sh + (ha - sh) * .82, sh + (ha - sh) * .97, .1, .102, cuff); ball(ha, .056, mat('#2c2038', .5, .5, 'leather'))
    wood = mat('#8a5a34', .8, .2, 'bark'); P = [hr + V(-.03, -.01, -.34), hr + V(.0, -.005, -.04), hr + V(.04, .0, .22), hr + V(.02, -.005, .4)]; line(P, .024, .032, wood); top = P[-1]
    for s in (-1, 1): line([top, top + V(.0, s * .075, .07), top + V(.0, s * .05, .16)], .025, .006, wood)
    gem = shiny('amethyst', '#b44aff', .05, 1.7); shard(top + V(0, 0, .08), (0, 0, 1), .17, .055, gem); shard(top + V(0, .03, .06), (0, .5, 1), .08, .03, gem); shard(top + V(0, -.03, .06), (0, -.5, 1), .08, .03, gem)
def gloomcap(k):
    a = k * TAU; s_ = sin(a); bob = .045 * abs(s_); w = .1 * s_; R = rot(w, .05); T = lambda *p: tuple(R @ V(*p) + [0, 0, bob]); cream, cream2 = mat('#f4e6cc', .75, .25, 'stalk'), mat('#e4cfa8', .8, .2, 'stalk')
    for s in (-1, 1):
        q = s_ * s; z = max(0, cos(a) * s) * .08; f = V(q * .15 + .04, s * .14, .06 + z); ball(f, (.12, .09, .062), cream2); [ball(f + V(.09, d, -.02), (.05, .03, .028), cream2) for d in (-.045, 0, .045)]
    lat([(.14, .07), (.245, .13), (.27, .25), (.24, .4), (.19, .52), (.15, .6), (.001, .62)], cream, (0, 0, bob), R=R, n=40)
    for s in (-1, 1): sh = V(*T(.03, s * .23, .34)); ha = sh + V(.04 + .05 * cos(a) * s, s * .12, -.09); lim(sh, ha, .062, .05, cream); ball(ha, .055, cream)
    for s in (-1, 1): eyeball(T(.248, s * .09, .36), (.032, .045, .06), R); ball(T(.245, s * .15, .29), (.012, .04, .025), mat('#f0a89a', .8, .1))
    line([T(.263, -.035, .285), T(.272, 0, .268), T(.263, .035, .285)], .009, .009, shiny('mouth', '#5a2a2a', .6))
    Rc = rot(w * 1.2, -.52); h = V(*T(-.07, 0, .67)); C_ = lambda *p: h + Rc @ V(*p)
    lat([(.001, .0), (.17, -.025), (.3, -.03), (.375, .0)], mat('#cbb89a', .9, .1, 'stalk'), h, R=Rc, n=48); [line([C_(cos(t) * .14, sin(t) * .14, -.02), C_(cos(t) * .345, sin(t) * .345, -.02)], .01, .014, mat('#e8d8bc', .9, .1)) for t in np.arange(34) * TAU / 34]
    lat([(.375, .0), (.39, .045), (.365, .12), (.29, .21), (.18, .265), (.001, .29)], shiny('cap', '#2a86d8', .3, .06, None, .6), h, R=Rc, n=48); lat([(.372, -.005), (.394, .02), (.378, .05)], shiny('caprim', '#1f66b0', .35), h, R=Rc, n=48)
    dot = shiny('dot', '#f6ecd2', .4, .12)
    for t, z, q, r in ((.2, .245, .28, .085), (1.55, .19, .37, .062), (2.6, .27, .23, .07), (3.55, .16, .4, .07), (4.7, .25, .28, .082), (5.6, .15, .41, .05), (0, .33, 0, .075)):
        p = V(cos(t) * q * .83, sin(t) * q * .83, z * .9); n_ = nrm(V(cos(t) * q * 1.1, sin(t) * q * 1.1, .3)); Rd = np.array(Vector(n_).to_track_quat('Z', 'Y').to_matrix()); ball(h + Rc @ p, (r, r, r * .3), dot, Rc @ Rd)
def cinder(k):
    a = k * TAU; s_ = sin(a); hop = .1 * abs(s_); R = rot(.08 * s_, .08); T = lambda *p: tuple(R @ V(*p) + [0, 0, hop]); orange, orange2 = mat('#f07c1c', .5, .45, 'pumpkin'), mat('#d9600e', .55, .4, 'pumpkin'); vine = mat('#4f7a28', .75, .25, 'bark'); leaf = mat('#5c9a30', .7, .3, 'moss')
    for s in (-1, 1):
        q = s_ * s; z = max(0, cos(a) * s) * .08; kn = V(q * .08 + .03, s * .16, .16 + z); f = V(q * .16 + .04, s * .19, .04 + z); line([V(0, s * .1, .28 + hop), kn, f], .055, .03, vine); [line([f, f + V(.1, d, -.01), f + V(.14, d * 1.5, .03)], .028, .005, vine) for d in (-.07, .06)]
    def pumpkin(c, r, rz, n, m1, m2, Rr):
        for j in range(n): t = j * TAU / n; ball(V(*c) + Rr @ V(cos(t) * r * .42, sin(t) * r * .42, 0), (r * .66, r * .44, rz), m1 if j % 2 else m2, Rr @ rot(0, 0, t))
    pumpkin(T(0, 0, .4), .24, .2, 10, orange, orange2, R)
    for j in range(9):
        t = j * TAU / 9 + .2; p = [V(*T(cos(t) * r_, sin(t) * r_, z_)) for r_, z_ in ((.1, .61), (.24, .6), (.31, .5 - .02 * sin(a + t)))]; mid = p[1]; o = nrm(np.cross(p[2] - p[0], [0, 0, 1])) * .08; put(mesh('lf', np.array([p[0], mid + o, p[2], mid - o]), [[0, 1, 2, 3]], leaf, False))
    h = V(*T(.05, 0, .84)); Rh = rot(.1 * s_, -.62); pumpkin(tuple(h), .34, .265, 12, orange, orange2, Rh)
    glow_ = G('#ffd23a', 3.4); H_ = lambda *p: h + Rh @ V(*p); surf = lambda y, z: H_(.39 * math.sqrt(max(.12, 1 - (y / .4) ** 2 - (z / .3) ** 2)) + .012, y, z)
    for s in (-1, 1): p = [surf(s * .06, .03), surf(s * .2, .11), surf(s * .17, -.02)]; put(mesh('ey', np.array(p), [[0, 1, 2]] if s > 0 else [[0, 2, 1]], glow_, False))
    put(mesh('no', np.array([surf(-.035, -.045), surf(.035, -.045), surf(0, .015)]), [[0, 1, 2]], glow_, False))
    top = [surf(y, -.085 + .085 * (abs(y) / .2) ** 2 - (.028 if j % 2 else 0)) for j, y in enumerate(np.linspace(-.2, .2, 11))]; bot = [surf(y, -.17 + .12 * (abs(y) / .2) ** 2 + (.03 if j % 2 else 0) * (0 < j < 10)) for j, y in enumerate(np.linspace(-.2, .2, 11))]
    put(mesh('mo', np.array(top + bot), [[i, i + 1, 12 + i, 11 + i] for i in range(10)], glow_, False))
    line([H_(0, 0, .25), H_(-.02, .01, .36), H_(.05, .02, .43), H_(.11, .01, .4)], .045, .022, vine); [line([H_(0, s * .02, .27), H_(.02, s * .12, .34), H_(.08, s * .16, .3), H_(.05, s * .12, .27)], .014, .006, leaf) for s in (-1, 1)]
    wing = mat('#b0501c', .75, .2, 'wing'); bone = mat('#7a3410', .7, .3, 'bark'); flap = .35 * sin(a * 2)
    for s in (-1, 1):
        root_ = V(*T(-.14, s * .2, .5)); tips = [root_ + V(-.1 + dx, s * l * cos(flap), z + l * sin(flap) * .8) for l, z, dx in ((.34, .26, 0), (.42, .06, -.04), (.3, -.12, -.02))]; el = root_ + V(-.06, s * .17, .17)
        line([root_, el, tips[0]], .022, .006, bone); [line([el, t_], .014, .004, bone) for t_ in tips[1:]]; pts = [root_, el, tips[0], tips[0] * .5 + tips[1] * .5 - V(0, s * .08, 0), tips[1], tips[1] * .5 + tips[2] * .5 - V(0, s * .07, 0), tips[2]]; put(mesh('wg', np.array(pts), [[0, 1, 3], [1, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 6]], wing, False))
def hound(k):          # the crystal beetle: a round back of cut stones, short stout legs, big dark eyes
    a = k * TAU; bob = .028 * abs(sin(a * 2)); teal, teal2, teal3 = shiny('teal', '#179e99', .12, .04, None, .9), shiny('teal2', '#0d6470', .2, .02), shiny('teal3', '#45d0c2', .1, .08, None, .9); pale = shiny('pale', '#8ff0e4', .08, .2); leg = shiny('legt', '#12808a', .25)
    for i, x in enumerate((.22, -.02, -.26)):
        for s in (-1, 1):
            ph = a + (0 if (i + (s > 0)) % 2 == 0 else pi); sw = sin(ph) * .09; up = max(0, cos(ph)) * .08; hip = V(x, s * .27, .25 + bob); kn = V(x * 1.15 + sw * .5, s * .47, .24 + up * .7); f = V(x * 1.3 + sw, s * .5, .04 + up)
            lim(hip, kn, .1, .08, leg); lim(kn, f, .082, .042, teal2); faceted(tuple(kn), (.095, .09, .088), teal, 20 + i, 26); ball(f, (.06, .048, .035), teal2)
    ball((-.05, 0, .28 + bob), (.4, .34, .2), teal2)
    faceted((-.12, 0, .4 + bob), (.43, .42, .34), teal, 4, 34)
    for p, r_, m_, sd in (((-.12, 0, .66), (.17, .17, .1), teal3, 1), ((-.34, .17, .55), (.14, .15, .11), teal, 2), ((-.34, -.17, .55), (.14, .15, .11), teal3, 3), ((.04, .24, .53), (.15, .14, .11), teal3, 5), ((.04, -.24, .53), (.15, .14, .11), teal, 6), ((-.5, 0, .45), (.12, .17, .12), teal3, 7)): faceted((p[0], p[1], p[2] + bob), r_, m_, sd, 22)
    lim((-.5, 0, .55 + bob), (.14, 0, .72 + bob), .01, .01, teal2)
    h = V(.34, 0, .35 + bob + .012 * sin(a * 2)); faceted(tuple(h), (.22, .31, .2), shiny('headt', '#22b6ac', .14, .05, None, .9), 9, 46)
    for s in (-1, 1): eyeball(tuple(h + V(.155, s * .175, .06)), (.09, .1, .112))
    faceted(tuple(h + V(.04, 0, .19)), (.1, .13, .06), teal3, 12, 20); shard(h + V(.14, 0, .2), (.65, 0, 1), .26, .078, pale)
    for s in (-1, 1): line([h + V(.18, s * .08, -.09), h + V(.27, s * .12, -.12), h + V(.32, s * .05 + s * .015 * sin(a * 3), -.14)], .042, .008, pale)
def moth(k):           # the moon ghost: soft glass that floats and wobbles
    a = k * TAU; s_ = sin(a); z = .12 + .06 * s_; sq = 1 + .045 * sin(a * 2); gel, gel2 = shiny('gel', '#8a3ec8', .08, .3, '#7a2ab8', 1.), shiny('gel2', '#a95ae0', .08, .35, '#9040d0', 1.)
    prof = [(.001, .015), (.22, .02), (.37 * sq, .075), (.335 * sq, .2), (.31 * sq, .42), (.3, .62), (.265, .77 / sq), (.17, .89 / sq), (.06, .94 / sq), (.001, .95 / sq)]; lat(prof, gel, (0, 0, z), (1, 1.04, 1), R=rot(.05 * s_, .04), n=48)
    for j in range(9): t = j * TAU / 9 + .35; r_ = .33 + .03 * sin(a + j * 2); ball((cos(t) * r_, sin(t) * r_, z + .045 + .02 * sin(a * 2 + j)), (.085, .085, .055), gel)
    for s in (-1, 1): sh = V(0, s * .28, z + .43); ha = sh + V(.04, s * (.14 + .02 * s_), -.17 + .05 * sin(a + s)); lim(sh, ha, .085, .055, gel); ball(ha, .062, gel)
    for s in (-1, 1): ball((.262, s * .1, z + .74), (.04, .058, .075), G('#f4eaff', 2.6), rot(0, -.45)); ball((.3, s * .1, z + .755), (.016, .024, .032), shiny('pupil', '#3a1060', .1))
    gold_ = G('#ffd25a', 2.8); c_ = V(.33, .0, z + .45); P = [c_ + V(-.012 * cos(t) ** 2, cos(t) * .1, sin(t) * .11) for t in np.linspace(.75, TAU - .75, 17)]; [lim(P[i], P[i + 1], .008 + .034 * sin(pi * i / 16), .008 + .034 * sin(pi * (i + 1) / 16), gold_) for i in range(16)]
    r_ = np.random.default_rng(6); [ball((cos(t) * .29, sin(t) * .3, z + h_), r, gel2) for t, h_, r in zip(r_.uniform(-1.5, 1.5, 9), r_.uniform(.14, .72, 9), r_.uniform(.022, .045, 9))]
def brute(k):          # a knot of thorns
    a = k * TAU; s_ = sin(a); bob = .05 * abs(s_); w = .06 * s_; R = rot(w, .1); T = lambda *p: tuple(R @ V(*p) + [0, 0, bob]); green = mat('#567a2c', .85, .2, 'moss'); vine = mat('#7a5432', .9, .15, 'bark'); vine2 = mat('#66823a', .8, .2, 'bark'); leaf = mat('#63a832', .65, .35, 'moss'); thorn = mat('#c9a070', .5, .4, 'bone')
    def wrap(c, r, turns, th, sd, m, n=44):
        tilt = rot(np.random.default_rng(sd + 40).uniform(-.85, .85), np.random.default_rng(sd + 80).uniform(-.7, .7))
        q = np.random.default_rng(sd); ph = q.uniform(0, 6); P = []
        for i in range(n): u = i / (n - 1); t = u * turns * TAU + ph; zz = (u - .5) * 1.8; rr = math.sqrt(max(.08, 1 - zz * zz)); o = tilt @ V(cos(t) * rr, sin(t) * rr, zz * (1 + .25 * sin(t * 2.3 + sd))); o = o / max(1, np.linalg.norm(o)); P.append(V(*c) + R @ V(o[0] * r[0] * 1.07, o[1] * r[1] * 1.07, o[2] * r[2] * 1.05))
        line(P, th, th * .7, m); [shard(P[i], P[i] - V(*c), .1, .024, thorn) for i in range(3, n - 2, 5)]
    for s in (-1, 1):
        q = s_ * s; z = max(0, cos(a) * s) * .12; hip = V(0, s * .2, .55 + bob); kn = V(q * .12 + .06, s * .27, .32 + z); f = V(q * .26 + .02, s * .3, .07 + z); lim(hip, kn, .15, .11, green); lim(kn, f, .11, .13, green); line([hip, kn + V(.11, s * .02, 0), f + V(.08, 0, .05)], .045, .035, vine); [line([f, f + V(.19, d, -.04)], .06, .012, vine) for d in (-.11, 0, .11)]
    ch, cr = T(0, 0, .84), (.34, .38, .38); ball(ch, cr, green, R); wrap(ch, cr, 2.6, .048, 3, vine); wrap(ch, cr, -2.2, .04, 8, vine2); wrap(ch, cr, 1.6, .033, 13, vine)
    for s in (-1, 1):
        q = -s_ * s; sh = V(*T(0, s * .37, 1.04)); el = sh + V(q * .16, s * .24, -.3); ha = el + V(q * .2 + .14, s * .02, -.3 + max(0, -q) * .1); ball(sh, .15, green); lim(sh, el, .12, .095, green); lim(el, ha, .095, .14, green); line([sh + V(.09, 0, .05), el + V(.09, s * .05, 0), ha + V(.11, s * .05, .04)], .045, .03, vine)
        for d in (-.085, .01, .095): line([ha, ha + V(.1, d, -.11), ha + V(.19, d * 1.3, -.2)], .045, .004, vine)
        shard(sh + V(0, s * .1, .09), (0, s, 1.1), .17, .045, thorn)
    hd, hr = V(*T(.14, 0, 1.36)), (.255, .265, .235); Rf = R @ rot(0, -.45); ball(hd, hr, green, R); wrap(tuple(hd - V(.04, 0, -.03)), hr, 2.1, .042, 5, vine); ball(hd + Rf @ V(.2, 0, -.0), (.09, .2, .095), shiny('brutevoid', '#140f08', .9, 0, None, 0), Rf)
    for s in (-1, 1): ball(hd + Rf @ V(.29, s * .092, .012), (.03, .062, .066), G('#ffc53a', 3.4), Rf @ rot(s * .25))
    for dx, dy, L, tilt in ((0, 0, .34, 0), (.02, .14, .22, .8), (-.02, -.14, .24, -.8), (-.14, 0, .2, .2)):
        b = hd + R @ V(dx, dy, .2); tip = b + V(.02, tilt * L * .6 + .02 * sin(a + dy * 9), L); line([b, (b + tip) / 2 + V(.03, 0, 0), tip], .026, .012, vine2)
        for s in (-1, 1): o = V(.02, s * .1, .055); put(mesh('lf', np.array([tip, tip + o + V(.06, 0, 0), tip + o * 2.1, tip + o - V(.06, 0, 0)]), [[0, 1, 2, 3]], leaf, False))
# name: maker, width and height of one picture, the feet in it, pixels a tile
WHO_ = {'hoodling': (hoodling, 1.45, 1.75, 1.33, 138), 'gloomcap': (gloomcap, 1.35, 1.5, 1.1, 138), 'cinder': (cinder, 1.5, 1.75, 1.3, 138), 'hound': (hound, 1.55, 1.35, .9, 138), 'moth': (moth, 1.3, 1.65, 1.25, 138), 'brute': (brute, 2.1, 2.3, 1.75, 130)}
def lights():
    for e, col, d, ang in ((3.9, (1, .93, .82), (-1, -.8, 1.7), 3), (3.3, (.5, .72, 1), (1., 1.35, .75), 5)): s = bpy.data.lights.new('sun', 'SUN'); s.energy = e; s.angle = math.radians(ang); s.color = col; o = bpy.data.objects.new('sun', s); COL.objects.link(o); o.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
    wl_.node_tree.nodes['Background'].inputs[1].default_value = .55
def photo(cells, cw, ch, fy, ppt, ncol, path, spp):      # cells: (maker, moment, row of looking)
    bpy.data.batch_remove(list(COL.objects)); bpy.data.batch_remove([m for m in bpy.data.meshes if m.users == 0]); bpy.data.batch_remove(list(bpy.data.lights)); bpy.data.batch_remove(list(bpy.data.cameras)); lights(); view = Vector((0, -CE, SE)); nrow = -(-len(cells) // ncol)
    for i, (fn, k, r) in enumerate(cells):
        seen = set(COL.objects); fn(k); M_ = Matrix.Translation(Vector(W3((i % ncol + .5) * cw, i // ncol * ch + fy, 0)) + view * (((i % ncol * 2 + i // ncol * 3) % 7) * 6 - 18)) @ Matrix.Rotation(math.radians(DIRS[r]), 4, 'Z')
        for o in list(COL.objects):
            if o not in seen: o.matrix_world = M_ @ o.matrix_world
    W, H_ = ncol * cw, nrow * ch; cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; cam.clip_end = 400; co.rotation_euler = (pi / 2 - EL, 0, 0); co.location = Vector(W3(W / 2, H_ / 2, 0)) + view * 120
    r = sc.render; r.resolution_x, r.resolution_y = round(W * ppt), round(H_ * ppt); cam.ortho_scale = max(W, H_); r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 3; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .05; r.threads_mode = 'FIXED'; r.threads = 4; r.film_transparent = True
    sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = path; bpy.ops.render.render(write_still=True); return Image.open(path).convert('RGBA')
if __name__ == '__main__':
    if ARGV[:1] == ['trial']:
        names = ARGV[2:] or list(WHO_); o = Image.new('RGBA', (4 * 330, len(names) * 330), (34, 66, 56, 255))
        for j, n in enumerate(names):
            fn, cw, ch, fy, ppt = WHO_[n]; im = outline(photo([(fn, .1, r) for r in (0, 1, 2, 4)], cw, ch, fy, 150, 4, os.path.join(WORK_, 't_%s.png' % n), 10)); im.thumbnail((1320, 330)); o.alpha_composite(im, (0, j * 330))
        o.save(ARGV[1])
    else:
        for n in ARGV or WHO_:
            fn, cw, ch, fy, ppt = WHO_[n]; im = outline(photo([(fn, c / 10, r) for r in range(5) for c in range(10)], cw, ch, fy, ppt, 10, os.path.join(WORK_, 'c_%s.png' % n), 20))
            if n == 'moth': a_ = np.asarray(im).astype(float); a_[..., 3] *= .9; im = Image.fromarray(a_.astype('uint8'))
            im.save(os.path.join(OUTD, 'c_%s.webp' % n), quality=92, method=5); p = os.path.join(OUTD, '..', 'cast.json'); d = json.load(open(p)); d[n] = dict(cols=10, walk=10, w=cw, h=ch, fy=fy, ppt=ppt, rows=5); json.dump(d, open(p, 'w'), sort_keys=True); print('figure', n, im.size, flush=True)
