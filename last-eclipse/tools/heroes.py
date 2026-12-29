"""The heroes, in two layers so that they can run and strike at once: python tools/heroes.py [names]. One sheet each: src/art/k_<name>.webp and src/heroes.json
   Columns: legs running 12, legs standing 1 | upper body running 12, breathing 6, striking 7, raising the weapon 4 | falling 6 (whole). Rows as in cast.py"""
import os, sys
_a = sys.argv[1:]; sys.argv = ['x']; MINE0 = os.path.dirname(os.path.abspath(__file__)); _s = open(os.path.join(MINE0, 'cast.py')).read().split("if __name__ == '__main__':")[0]; __file__ = os.path.join(MINE0, 'cast.py'); exec(compile(_s, 'cast.py', 'exec')); BI, BF = icos(3)
V = lambda *a: np.array(a, float)
WHO = {
 'ember': dict(arm='staff', coat='#d9b98a', trim='#d99a2b', cape='#b3262a', hair='#8a3518', boot='#6a3a22', leg='#5a3a3a'), 'storm': dict(arm='staff', coat='#3f63c9', trim='#e6c35a', cape='#26368a', hair='#3a2a4a', boot='#33285a', leg='#2c2f5c'),
 'moon': dict(arm='glaive', coat='#6b4aa8', trim='#dfe6ff', cape='#d9d2f6', hair='#22304f', boot='#2f2a4e', leg='#3a3360'), 'dawn': dict(arm='hammer', coat='#e9e2d2', trim='#e0a83a', cape='#d08a1e', hair='#a8642a', boot='#5a4a3e', leg='#6a5848', wide=1.22),
 'wood': dict(arm='bow', coat='#4c8a4a', trim='#c98f45', cape='#2c5a3c', hair='#e8b64e', boot='#6a4528', leg='#7a5a3a'), 'marsh': dict(arm='flask', coat='#7a5a96', trim='#9ad84a', cape='#4a3a5e', hair='#5fbf5a', boot='#4a3a34', leg='#4e4460')}
def elbow(a, b, l, out):       # where a joint bends between a and b, both bones l long
    d = b - a; n = np.linalg.norm(d); n = min(n, l * 1.98) if n > 1e-6 else 1e-6; u = (b - a) / max(1e-6, np.linalg.norm(b - a)); h = math.sqrt(max(0, l * l - n * n / 4)); o = out - u * (out @ u); o /= max(1e-6, np.linalg.norm(o)); return a + u * n / 2 + o * h
def grp(fn, M_):
    seen = set(COL.objects); fn()
    for o in list(COL.objects):
        if o not in seen: o.matrix_world = M_ @ o.matrix_world
def key(t, *ks):               # soft way through key positions
    x = t * (len(ks) - 1); i = min(len(ks) - 2, int(x)); f = x - i; f = f * f * (3 - 2 * f); return np.array(ks[i], float) * (1 - f) + np.array(ks[i + 1], float) * f
bob = lambda k: .06 * abs(math.sin(k * TAU))
def legs(H_, mode, k):
    w = H_.get('wide', 1); a = k * TAU
    for s in (-1, 1):
        p = a + (0 if s > 0 else math.pi)
        if mode == 'run': b = bob(k); x = .24 * math.sin(p); up = max(0, math.cos(p)); z = .07 + .17 * up ** 1.4 * (1 if math.sin(p) < .5 else .6); foot = V(x - .03 * up, s * .075 * w, z); hip = V(.02, s * .085 * w, .42 + b); toe = -.5 * up if math.sin(p) < 0 else .25 * max(0, math.sin(p))
        else: foot = V(.05 if s < 0 else -.05, s * .11 * w, .07); hip = V(0, s * .085 * w, .41); toe = 0
        kn = elbow(hip, foot, .2, V(1, s * .1, 0)); lim(hip, kn, .08 * w, .066, M(H_['leg'])); lim(kn, foot + V(0, 0, .02), .064, .052, M(H_['boot'])); R = rot(0, -toe); ball(foot + R @ V(.04, 0, -.01), (.1, .062, .05), M(H_['boot']), R); lat([(.064, 0), (.076, .02), (.064, .045)], M(H_['trim'], .4, .6), foot * .78 + kn * .22 - V(0, 0, .02))
def head(who, H_, a, look=0.):
    h = V(.03, 0, 1.); ball(h, (.2, .2, .195), M(SKIN)); ball(h + V(.185, 0, -.035), (.02, .018, .016), M('#e89a72')); hm = M(H_['hair'], .6)
    for s in (-1, 1): ball(h + V(.172, s * .078, .005), (.022, .026, .042), M(INK, .25, .8)); ball(h + V(.19, s * .07, .022), .0095, G('#ffffff', 1.2)); ball(h + V(.165, s * .11, -.055), (.02, .03, .018), M('#f59a86')); lim(h + V(.185, s * .045, .07), h + V(.165, s * .115, .078), .009, .007, hm)
    fl = .03 * math.sin(a); L = lambda pts, r0, r1, m: line([h + V(*p) for p in pts], r0, r1, m)
    if who == 'ember':
        hd = M(H_['cape'], .85); ball(h + V(-.035, 0, .045), (.215, .218, .19), hm); [L([(.06, y * .8, .2), (.165, y, .13), (.185 - abs(y) * .25, y * 1.35, .055)], .05, .014, hm) for y in (-.13, -.07, -.01, .05, .11)]; ball(h + V(-.055, 0, .03), (.235, .25, .24), hd); L([(-.16, 0, .14), (-.27, .01, .2 + fl), (-.4, fl, .14 + fl)], .15, .025, hd)
        P = [h + V(.075 - .06 * math.cos(b), math.sin(b) * .215, .005 + math.cos(b) * .225) for b in np.linspace(0, TAU, 25)]; [lim(P[q], P[q + 1], .034, .034, hd) for q in range(24)]; [L([(.12, s * .165, -.02), (.11, s * .19, -.14), (.13, s * .15, -.22)], .04, .014, hm) for s in (-1, 1)]
    elif who == 'storm':
        hat = M(H_['cape']); ball(h + V(-.035, 0, .045), (.215, .218, .19), hm); lat([(.33, 0), (.345, .012), (.33, .026), (.2, .045), (.19, .06), (.13, .2), (.001, .205)], hat, h + V(-.02, 0, .1), R=rot(0, -.12)); L([(-.04, 0, .26), (-.09, 0, .42), (-.2, .02 + fl, .53), (-.33, .03 + fl * 1.6, .52 + fl)], .125, .02, hat); lat([(.197, 0), (.207, .02), (.19, .045)], M(H_['trim'], .35, .7), h + V(-.025, 0, .145), R=rot(0, -.12)); ball(h + V(.165, 0, .19), (.025, .04, .04), G('#7fe0ff', 1.6)); [L([(.06, s * .18, .04), (.03, s * .215, -.1), (.04 - abs(fl), s * .2, -.22)], .045, .015, hm) for s in (-1, 1)]
    elif who == 'moon':
        ball(h + V(-.035, 0, .045), (.215, .218, .19), hm); L([(-.2, 0, .05), (-.29, .02, -.12), (-.35, fl, -.32), (-.4, fl * 2, -.5 + fl)], .085, .03, hm); lat([(.207, 0), (.217, .013), (.207, .026)], M('#e8ecff', .25, .9), h + V(-.02, 0, .1), R=rot(0, .1)); [lim(h + V(.2 + .008 * i, (i - 3) * .019, .115 + .013 * abs(i - 3) ** 1.35), h + V(.2, (i - 2) * .019, .115 + .013 * abs(i - 2) ** 1.35), .012, .012, G('#e6dcff', 1.5)) for i in range(6)]; [lim(h + V(.13, s * .12, .14), h + V(.1, s * .2, -.1), .04, .012, hm) for s in (-1, 1)]
    elif who == 'dawn':        # an open helm with a crest, a short beard
        st = M('#c8ccd8', .3, .8); g = M(H_['trim'], .3, .8); ball(h + V(-.03, 0, .05), (.225, .232, .205), st); lat([(.226, 0), (.24, .02), (.226, .045)], g, h + V(-.025, 0, .06), R=rot(0, .06)); [lim(h + V(.13, s * .175, .05), h + V(.12, s * .175, -.13), .045, .035, st) for s in (-1, 1)]; [L([(.12 - i * .075, 0, .22 + .05 * math.sin(i * .8)), (.05 - i * .085, fl * .4, .37 + .035 * math.sin(i * .7) - .02 * i)], .035, .02, M('#c8452c')) for i in range(6)]
        [ball(h + V(.1 + .055 * math.cos(b), .15 * math.sin(b), -.14 - .03 * math.cos(b)), (.07, .06, .075), hm) for b in np.linspace(-1.4, 1.4, 7)]; L([(.185, -.07, -.075), (.2, 0, -.06), (.185, .07, -.075)], .022, .022, hm)
    elif who == 'wood':        # blond, a high tail of hair, a feather
        ball(h + V(-.035, 0, .05), (.217, .222, .195), hm); [L([(.03, y * .7, .21), (.15, y, .15), (.18 - abs(y) * .4, y * 1.5, .06)], .05, .014, hm) for y in (-.12, -.05, .02, .09)]; L([(-.16, 0, .17), (-.3, fl * .5, .2), (-.42, fl * 1.4, .06), (-.48, fl * 2.2, -.12)], .085, .02, hm); lat([(.05, 0), (.065, .02), (.05, .04)], M('#c8452c'), h + V(-.2, 0, .16), R=rot(0, -1.2)); lat([(.215, 0), (.224, .015), (.215, .03)], M('#8a5a30'), h + V(-.02, 0, .085), R=rot(0, .08)); [L([(-.02, .2, .1), (-.09, .27, .24), (-.18, .29, .38)], .012, .006, M('#8a5a30')), ball(h + V(-.13, .285, .3), (.05, .012, .11), M('#c8452c'), rot(0, -.5))]; [ball(h + V(-.01, s * .2, -.01), (.03, .025, .06), M(SKIN), rot(s * .5)) for s in (-1, 1)]
    else:                      # wild green hair, goggles pushed up
        ball(h + V(-.04, 0, .05), (.215, .222, .19), hm); r_ = np.random.default_rng(3); [L([(math.cos(t) * .1 - .05, math.sin(t) * .13, .19), (math.cos(t) * .2 - .07, math.sin(t) * .22, .28 + .05 * math.sin(t * 3) + fl * .5)], .075, .012, hm) for t in np.linspace(0, TAU, 11)[:-1]]; [L([(.1, y, .19), (.18, y * 1.1, .1)], .05, .012, hm) for y in (-.09, 0, .09)]; lat([(.222, 0), (.23, .02), (.222, .04)], M('#5a4030'), h + V(-.02, 0, .1), R=rot(0, .12)); [(lat([(.001, 0), (.062, 0), (.07, .015), (.062, .04), (.05, .04), (.001, .035)], M(H_['trim'], .35, .7), h + V(.175, s * .075, .135), R=rot(0, 1.2)), ball(h + V(.212, s * .075, .15), (.018, .044, .044), G('#c8ff8a', 1.1), rot(0, -.35))) for s in (-1, 1)]
def weapon(who, H_, p, d, t=0., a=0.):       # p: where the hand holds it, d: which way its head points
    d = d / np.linalg.norm(d); g = M(H_['trim'], .35, .7); wood_ = M('#7a4a28'); sw = .02 * math.sin(a * 2)
    if H_['arm'] == 'staff':
        lim(p - d * .48, p + d * .6, .021, .019, wood_); t_ = p + d * .6; f = V(1, 0, 0) - d * d[0]; f /= max(.2, np.linalg.norm(f))
        if who == 'ember': line([t_, t_ + d * .1 + f * .02, t_ + d * .14 + f * .1, t_ + d * .09 + f * .17], .019, .014, g); c = t_ + d * .09 + f * .17 + V(sw, 0, -.13); ball(c, (.075, .075, .085), G('#ffc04a', 2.6 + t * 2)); [lim(c + V(math.cos(j * TAU / 4) * .083, math.sin(j * TAU / 4) * .083, -.08), c + V(math.cos(j * TAU / 4) * .083, math.sin(j * TAU / 4) * .083, .07), .01, .01, g) for j in range(4)]; lat([(.1, 0), (.1, .015), (.03, .06), (.001, .07)], g, c + V(0, 0, .07)); lat([(.001, 0), (.09, 0), (.09, .02), (.001, .02)], g, c + V(0, 0, -.1))
        else: ball(t_ + d * .1, .085 + .035 * t, G('#8fe6ff', 2.4 + t * 2)); [line([t_ + V(0, s * .02, 0) - d * .02, t_ + V(0, s * .11, 0) + d * .05, t_ + V(0, s * .1, 0) + d * .17, t_ + V(0, s * .03, 0) + d * .23], .022, .008, g) for s in (-1, 1)]
    elif H_['arm'] == 'glaive':
        lim(p - d * .5, p + d * .55, .021, .019, wood_); t_ = p + d * .55; e = np.cross(d, V(0, 0, 1)); e = V(0, 1, 0) if np.linalg.norm(e) < .3 else e / np.linalg.norm(e); q = lambda b: t_ + d * (.15 + math.sin(b) * .15) + e * math.cos(b) * .15; r_ = lambda b: .012 + .03 * math.sin((b + 3.6) / 4.6 * math.pi) ** 2; [lim(q(b), q(b + .33), r_(b), r_(b + .33), G('#e6dcff', 1.7 + t)) for b in np.linspace(-3.6, .7, 13)]
    elif H_['arm'] == 'hammer':
        lim(p - d * .3, p + d * .58, .026, .024, wood_); c = p + d * .6; e = V(0, 1, 0) - d * d[1]; f = np.cross(d, e); Rm = np.stack([f / np.linalg.norm(f), e / np.linalg.norm(e), d], 1); st = M('#b9bfd0', .3, .8)
        put(mesh('hh', (BI / np.max(np.abs(BI), axis=1)[:, None] * .5 + BI * .5) * [.2, .12, .125] @ Rm.T + c, BF, st, True)); [put(mesh('hr', (BI / np.max(np.abs(BI), axis=1)[:, None] * .5 + BI * .5) * [.032, .135, .14] @ Rm.T + c + Rm[:, 0] * s * .15, BF, g, True)) for s in (-1, 1)]; [ball(c + Rm[:, 1] * s * .12, (.055, .055, .055), G('#ffd060', 2. + t * 2.5)) for s in (-1, 1)]
    elif H_['arm'] == 'bow':   # d: the way the arrow flies; t: how far it is drawn
        u = np.cross(V(0, 1, 0), d); u = u / np.linalg.norm(u) if np.linalg.norm(u) > .2 else V(0, 0, 1); u = u if u[2] > 0 else -u; P = [p + u * y * (.47 - .05 * t) + d * (.1 - .32 * y * y - .1 * t * y * y + .06 * y ** 4) for y in np.linspace(-1, 1, 13)]; [lim(P[i], P[i + 1], .022 - .009 * abs(i - 5.5) / 6, .022 - .009 * abs(i - 4.5) / 6, M('#a8642a', .5, .4)) for i in range(12)]; ball(p + d * .1, (.035, .035, .06), M('#5a3a22')); s = p - d * (.18 + .3 * t); lim(P[0], s, .006, .006, M('#f4ecd8')); lim(s, P[-1], .006, .006, M('#f4ecd8'))
        if t > .15: lim(s, p + d * .28, .009, .009, M('#e8d8b0')); lat([(.03, 0), (.001, .09)], G('#c8ffb0', 1.8), p + d * .27, R=np.array(V3(d))) 
    else: ball(p + d * .1, (.085, .085, .085), G('#8fe04a', 1.1 + t)); lim(p + d * .16, p + d * .25, .034, .03, M('#d8f0e0', .15, .9)); ball(p + d * .275, (.036, .036, .03), M('#8a5a30'))
def V3(d): return Matrix(np.array(Vector(d).to_track_quat('Z', 'Y').to_matrix()).tolist())
def upper(who, H_, mode, k):
    a = k * TAU; w = H_.get('wide', 1); arm = H_['arm']; run = mode == 'run'; lean = .17 if run else 0; tw = -.2 * math.sin(a) if run else 0; breathe = .012 * math.sin(a) if mode == 'idle' else 0; t = 0.; sit = 0.
    R_ = lambda *p: V(*p)       # hands: right (weapon) and left; d: the weapon's way
    sw = math.sin(a)
    if arm in ('staff', 'glaive'):
        rh, d, lh = R_(.19, -.25, .6 + breathe), R_(.1, 0, 1), R_(.07, .24, .5 + breathe)
        if run: rh, d, lh = R_(.16 - .05 * sw, -.25, .6), R_(.32, -.05, 1), R_(.02 + .2 * -sw * -1, .23, .55 + .06 * abs(sw))
        if mode == 'strike' and arm == 'staff': tw += float(key(k, [0], [-.55], [.5], [.38], [0])[0]); lean = float(key(k, [0], [-.06], [.24], [.16], [0])[0]); rh = key(k, [.19, -.25, .6], [-.02, -.27, .72], [.42, -.12, .72], [.36, -.14, .68], [.19, -.25, .6]); d = key(k, [.1, 0, 1], [-.55, -.1, .95], [1., .1, .55], [.8, .05, .75], [.1, 0, 1]); lh = key(k, [.07, .24, .5], [.2, .2, .62], [-.12, .27, .6], [-.05, .26, .55], [.07, .24, .5]); t = max(0, 1 - abs(k - .5) * 4)
        if mode == 'strike' and arm == 'glaive': tw += float(key(k, [0], [-1.], [.2], [1.05], [.5], [0])[0]); lean = .1 * math.sin(k * math.pi); rh = key(k, [.19, -.25, .6], [.1, -.28, .62], [.3, -.2, .6], [.32, -.12, .6], [.22, -.24, .6]); d = key(k, [.1, 0, 1], [.35, -1., .45], [1., -.35, .12], [.9, .65, .15], [.3, .2, .95]); lh = rh + d / np.linalg.norm(d) * -.2 + V(0, .04, 0); t = max(0, 1 - abs(k - .5) * 3)
        if mode == 'raise': rh, lh, d = key(k, [.2, -.2, .7], [.12, -.1, 1.1], [.1, -.08, 1.2]), key(k, [.1, .22, .6], [.1, .12, 1.02], [.1, .08, 1.12]), R_(.05, 0, 1); t = k
    elif arm == 'hammer':
        rh, d, lh = R_(.16, -.27, .62 + breathe), R_(-.75, -.1, .8), R_(.05, .28, .5)
        if run: rh, d, lh = R_(.15 - .04 * sw, -.27, .64), R_(-.8, -.12, .7), R_(.02 + .18 * sw, .28, .55)
        if mode == 'strike': tw += float(key(k, [0], [-.35], [-.2], [.25], [.15], [0])[0]); lean = float(key(k, [0], [-.14], [-.1], [.34], [.28], [0])[0]); rh = key(k, [.16, -.27, .62], [-.02, -.16, 1.02], [.12, -.08, 1.12], [.42, -.06, .52], [.4, -.08, .5], [.16, -.27, .62]); d = key(k, [-.75, -.1, .8], [-.8, 0, .75], [-.1, 0, 1], [1, 0, -.42], [1, 0, -.45], [-.75, -.1, .8]); lh = rh - d / np.linalg.norm(d) * .17 + V(0, .06, 0); t = max(0, 1 - abs(k - .62) * 4)
        if mode == 'raise': rh, lh, d = key(k, [.2, -.2, .7], [.1, -.06, 1.2]), key(k, [.1, .22, .6], [.1, .06, 1.08]), R_(.02, 0, 1); t = k
    elif arm == 'bow':
        lh, d, rh = R_(.2, .24, .5 + breathe), R_(.75, -.1, -.55), R_(.05, -.24, .5)
        if run: lh, d, rh = R_(.14 + .06 * sw, .25, .52), R_(.8, 0, -.5), R_(.02 - .2 * sw, -.24, .56)
        if mode == 'strike': tw += float(key(k, [0], [.5], [.55], [.55], [.2], [0])[0]); lh = key(k, [.2, .24, .5], [.42, .06, .78], [.45, .03, .8], [.46, .03, .8], [.4, .1, .72], [.2, .24, .5]); d = key(k, [.75, -.1, -.55], [1, -.1, .02], [1, -.45, .02], [1, -.45, .02], [1, -.2, -.1], [.75, -.1, -.55]); t = float(key(k, [0], [.1], [1], [0], [0], [0])[0]); rh = lh - d / np.linalg.norm(d) * (.2 + .3 * t) if .12 < k < .62 else key(k, [.05, -.24, .5], [.1, -.2, .7], [0, -.2, .8], [-.15, -.3, .8], [.0, -.28, .6], [.05, -.24, .5])
        if mode == 'raise': lh = key(k, [.3, .15, .7], [.28, .1, 1.08]); d = key(k, [1, -.1, .3], [.6, -.1, 1]); t = .3 + .7 * k; rh = lh - d / np.linalg.norm(d) * (.2 + .3 * t)
    else:
        rh, d, lh = R_(.2, -.24, .58 + breathe), R_(.1, -.1, 1), R_(.08, .24, .5)
        if run: rh, d, lh = R_(.1 - .16 * sw, -.25, .6), R_(.25, -.1, 1), R_(.04 + .19 * sw, .24, .56)
        if mode == 'strike': tw += float(key(k, [0], [-.75], [-.6], [.6], [.35], [0])[0]); lean = float(key(k, [0], [-.12], [-.1], [.26], [.16], [0])[0]); rh = key(k, [.2, -.24, .58], [-.18, -.3, .9], [-.12, -.26, 1.08], [.45, -.1, .86], [.38, -.02, .55], [.2, -.24, .58]); d = key(k, [.1, -.1, 1], [-.6, -.2, .8], [-.3, 0, 1], [1, 0, .4], [.6, .2, 0], [.1, -.1, 1]); lh = key(k, [.08, .24, .5], [.3, .18, .7], [.28, .2, .7], [-.12, .28, .55], [-.05, .26, .5], [.08, .24, .5]); t = max(0, 1 - abs(k - .4) * 3)
        if mode == 'raise': rh, lh, d = key(k, [.2, -.24, .6], [.12, -.2, 1.15]), key(k, [.1, .24, .55], [.12, .2, 1.1]), R_(.05, 0, 1); t = k
    if mode == 'raise': lean = -.06 * k
    def body():
        lat([(.2 * w, .3), (.215 * w, .32), (.19 * w, .42), (.145 * w, .52), (.14 * w, .56), (.165 * w, .68), (.15 * w, .76), (.07, .8), (.001, .8)], M(H_['coat'])); lat([(.216 * w, .305), (.226 * w, .325), (.212 * w, .35)], M(H_['trim'], .4, .6)); lat([(.146 * w, .52), (.159 * w, .545), (.146 * w, .57)], M('#6a3a22')); ball((.155 * w, 0, .545), (.02, .035, .032), M(H_['trim'], .35, .7)); lat([(.1, .74), (.128, .78), (.1, .83), (.06, .84)], M(H_['cape']))
        if who == 'dawn': g = M('#c8ccd8', .3, .8); [ball((0, s * .2, .755), (.1, .09, .075), g) for s in (-1, 1)]; lat([(.172 * w, .6), (.178 * w, .66), (.166 * w, .74), (.12, .775)], g); ball((.185, 0, .68), (.03, .06, .06), G('#ffd060', 1.6))
        if who == 'wood': lim((-.16, .1, .42), (-.2, -.12, .84), .06, .065, M('#7a4a28')); [lim((-.2 + .01 * i, -.12 + .025 * (i - 1), .84), (-.225 + .01 * i, -.16 + .03 * (i - 1), .98), .008, .008, M('#e8d8b0')) for i in range(3)]; [ball((-.228 + .01 * i, -.165 + .03 * (i - 1), .99), (.02, .008, .035), M('#c8452c')) for i in range(3)]; lim((.13, .1, .5), (.05, -.13, .78), .018, .018, M('#6a4528'))
        if who == 'marsh': ball((-.2, 0, .6), (.11, .15, .17), M('#6a4a30', n=9)); ball((-.24, .07, .79), (.05, .05, .06), G('#8fe04a', 1.)); ball((-.24, -.07, .8), (.045, .045, .055), G('#ff9ae0', 1.)); lim((.14, .11, .5), (.06, -.1, .8), .016, .016, M('#5a4030'))
        fl = {'run': 1, 'strike': .55, 'raise': .7}.get(mode, 0); side = tw * -.35
        def cape(u, v): s = u * 2 - 1; ww = (.15 + .15 * v) * w; wave = math.sin(a * (2 if run else 1) - v * 5.2 + s * 1.4); f = (.1 + .3 * fl) * v ** 1.25 + (.05 * fl + .018) * wave * v; return (-.155 - f - .06 * (1 - s * s) * (.4 + v), s * ww + side * v * v * .5, .8 - .56 * v + (.14 * fl) * v * v + .025 * fl * wave * v)
        if who != 'marsh': cloth(cape, 15, 14, M(H_['cape']))
    T0 = Matrix.Rotation(lean, 4, 'Y'); Tw = Matrix.Rotation(tw, 4, 'Z'); grp(body, T0 @ Tw)
    grp(lambda: head(who, H_, a), T0 @ Matrix.Rotation(tw * .3, 4, 'Z') @ Matrix.Rotation(-lean * .6 - (.25 * k if mode == 'raise' else 0), 4, 'Y'))
    TT = np.array(T0.to_3x3()) @ np.array(Tw.to_3x3()); T1 = np.array(T0.to_3x3())
    for s, ha in ((-1, rh), (1, lh)): ha = T1 @ ha; sh = TT @ V(0, s * .155 * w, .73); r_ = ha - sh; n = np.linalg.norm(r_); ha = sh + r_ * min(1, .47 / max(n, 1e-6)) if (s < 0) != (arm == 'bow') or True and n > .47 else ha; el = elbow(sh, ha, .24, V(-.5, s * .8, -.6)); lim(sh, el, .064 * w, .06 * w, M(H_['coat'])); lim(el, ha, .056 * w, .062, M(H_['coat'])); lat([(.06, 0), (.071, .02), (.06, .04)], M(H_['trim'], .4, .6), ha - V(0, 0, .02)); ball(ha, .057, M(SKIN) if who != 'dawn' else M('#c8ccd8', .3, .8)); (s < 0) != (arm == 'bow') and HOLD.append(ha)
    p = HOLD.pop(); gone = arm == 'flask' and mode == 'strike' and k > .55
    if not gone: weapon(who, H_, p, T1 @ d, t, a)
HOLD = []
def whole(who, mode='idle', k=0.): legs(WHO[who], 'stand', 0); upper(who, WHO[who], mode, k)
def fall(who, k): q = k * k * (3 - 2 * k); grp(lambda: whole(who), Matrix.Translation((-.1 * q, 0, .1 * q)) @ Matrix.Rotation(-1.42 * q, 4, 'Y'))
COLS = [('L', 'run', i / 12) for i in range(12)] + [('L', 'stand', 0)] + [('U', 'run', i / 12) for i in range(12)] + [('U', 'idle', i / 6) for i in range(6)] + [('U', 'strike', i / 7) for i in range(1, 8)] + [('U', 'raise', i / 3) for i in range(4)] + [('F', 'fall', (i + 1) / 6) for i in range(6)]
def sheet2(who, cols=None, name=None, spp=int(os.environ.get('VR_SPP', 28))):
    CL = cols or COLS; H_ = WHO[who]; cw, ch, fy, ppt = 2.9, 2.8, 1.95, 112; bpy.data.batch_remove(list(COL.objects)); view = Vector((0, -CE, SE))
    for e, col, d_, ang in ((2.5, (1, .95, .86), (-1, -1.1, 1.5), 6), (2.2, (.55, .75, 1), (1., 1.3, .9), 8)): s = bpy.data.lights.new('sun', 'SUN'); s.energy = e; s.angle = math.radians(ang); s.color = col; o = bpy.data.objects.new('sun', s); COL.objects.link(o); o.rotation_euler = Vector(d_).to_track_quat('Z', 'Y').to_euler()
    wl_.node_tree.nodes['Background'].inputs[1].default_value = .62
    for r in range(5):
        for c, (p, m, k) in enumerate(CL): grp(lambda: legs(H_, m, k) if p == 'L' else upper(who, H_, m, k) if p == 'U' else fall(who, k) if p == 'F' else (legs(H_, 'run', k), grp(lambda: upper(who, H_, m, k), Matrix.Translation((0, 0, bob(k))))), Matrix.Translation(Vector(W3((c + .5) * cw, r * ch + fy, 0)) + view * (((c * 2 + r * 3) % 7) * 6 - 18)) @ Matrix.Rotation(math.radians(DIRS[r]), 4, 'Z'))
    W, Hh = len(CL) * cw, 5 * ch; cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; cam.clip_end = 400; co.rotation_euler = (math.pi / 2 - EL, 0, 0); co.location = Vector(W3(W / 2, Hh / 2, 0)) + view * 120
    r = sc.render; r.resolution_x, r.resolution_y = round(W * ppt), round(Hh * ppt); cam.ortho_scale = max(W, Hh); r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 3; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .05; r.threads_mode = 'FIXED'; r.threads = 4; r.film_transparent = True; sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = os.path.join(WORK_, 'k_' + (name or who) + '.png'); bpy.ops.render.render(write_still=True); im = outline(Image.open(r.filepath).convert('RGBA'))
    if name: im.save(os.path.join(WORK_, name + '.png')); print('trial', im.size); return
    # packed tight, with a note where each piece belongs
    out = Image.new('RGBA', (2048, 2560)); x = y = 2; hh = 0; items = []; F_ = [[None] * len(CL) for _ in range(5)]
    for r_ in range(5):
        for c in range(len(CL)): q = im.crop((round(c * cw * ppt), round(r_ * ch * ppt), round((c + 1) * cw * ppt), round((r_ + 1) * ch * ppt))); b = q.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox() or (0, 0, 2, 2); items.append((r_, c, q.crop(b), cw * ppt / 2 - b[0], fy * ppt - b[1]))
    for r_, c, q, ox, oy in sorted(items, key=lambda i: -i[2].height):
        if x + q.width + 3 > 2048: x = 2; y += hh + 3; hh = 0
        out.paste(q, (x, y)); F_[r_][c] = [x, y, q.width, q.height, round(ox, 1), round(oy, 1)]; x += q.width + 3; hh = max(hh, q.height)
    assert y + hh < 2560, y + hh; out = out.crop((0, 0, 2048, (y + hh + 6) // 4 * 4)); a = np.asarray(out).copy(); a[a[..., 3] == 0] = 0; Image.fromarray(a).save(os.path.join(OUTD, 'k_%s.webp' % who), quality=90, method=5, alpha_quality=95); p = os.path.join(OUTD, '..', 'heroes.json'); d = json.load(open(p)) if os.path.exists(p) else {}; d[who] = dict(ppt=ppt, f=F_); json.dump(d, open(p, 'w'), separators=(',', ':'), sort_keys=True); print('hero', who, out.size, flush=True)
def portrait(who):
    bpy.data.batch_remove(list(COL.objects)); H_ = WHO[who]
    for e, col, d_ in ((2.7, (1, .93, .84), (-1, -1.2, 1.3)), (3., (.5, .72, 1), (1.1, 1.2, .8))): s = bpy.data.lights.new('sun', 'SUN'); s.energy = e; s.angle = .1; s.color = col; o = bpy.data.objects.new('sun', s); COL.objects.link(o); o.rotation_euler = Vector(d_).to_track_quat('Z', 'Y').to_euler()
    b = wl_.node_tree.nodes['Background'].inputs; b[0].default_value = (.6, .7, 1, 1); b[1].default_value = .6; grp(lambda: whole(who), Matrix.Rotation(math.radians(-66), 4, 'Z')); cam = bpy.data.cameras.new('cam'); cam.lens = 105; cam.sensor_fit = 'VERTICAL'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; co.location = (0, -6.8, 1.6); co.rotation_euler = (Vector((.02, 0, .78)) - Vector((0, -6.8, 1.6))).to_track_quat('-Z', 'Y').to_euler()
    r = sc.render; r.resolution_x, r.resolution_y = 620, 640; r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = 64; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 4; r.threads_mode = 'FIXED'; r.threads = 4; r.film_transparent = True; sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = os.path.join(WORK_, 'h_' + who + '.png'); bpy.ops.render.render(write_still=True); im = outline(Image.open(r.filepath).convert('RGBA'), 2.4); im.crop(im.getchannel('A').getbbox()).save(os.path.join(OUTD, 'h_%s.webp' % who), quality=92, method=6); print('portrait', who, flush=True)
if __name__ == '__main__' and _a[:1] == ['portrait']:
    BI, BF = icos(4)
    for n in _a[1:] or WHO: portrait(n)
elif __name__ == '__main__' and _a[:1] == ['trial']:
    for n in _a[1:]: sheet2(n, [('A', 'run', i / 6) for i in range(6)] + [('B', 'x', 0)] * 0 + [('F', 'fall', .5)] if False else [('L', 'run', 0), ('A', 'run', .08), ('A', 'run', .33), ('A', 'run', .58), ('A', 'strike', .25), ('A', 'strike', .5), ('A', 'strike', .7), ('U', 'idle', 0), ('U', 'raise', 1), ('F', 'fall', .6), ('F', 'fall', 1)], 't_' + n, 12)
elif __name__ == '__main__':
    for n in _a or WHO: sheet2(n)
