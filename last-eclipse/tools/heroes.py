"""The hero, in two layers so that they can run and strike at once, once for every way of fighting: python tools/heroes.py [sets]. src/art/k_<set>.webp and src/heroes.json
   The body is photographed with empty hands. For every picture we note where the hands are and where the weapon points, so the game can put any weapon into them. Rows as in cast.py
   Columns: legs running 12, standing, lunging | upper body running 12, breathing 6, striking 10, raising the weapon 4 | falling 6 (whole) | a fist.   python tools/heroes.py pack: only packs again; portrait: the big pictures"""
import os, sys
_a = sys.argv[1:]; sys.argv = ['x']; MINE0 = os.path.dirname(os.path.abspath(__file__)); _s = open(os.path.join(MINE0, 'cast.py')).read().split("if __name__ == '__main__':")[0]; __file__ = os.path.join(MINE0, 'cast.py'); exec(compile(_s, 'cast.py', 'exec')); BI, BF = icos(3)
V = lambda *a: np.array(a, float)
WHO = {'sela': dict(coat='#d9b98a', trim='#d99a2b', cape='#b3262a', hair='#8a3518', boot='#6a3a22', leg='#5a3a3a')}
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
        elif mode == 'lunge': foot = V(-.2 if s < 0 else .2, s * .13 * w, .07); hip = V(.03, s * .085 * w, .365); toe = 0
        else: foot = V(.05 if s < 0 else -.05, s * .11 * w, .07); hip = V(0, s * .085 * w, .41); toe = 0
        kn = elbow(hip, foot, .2, V(1, s * .1, 0)); lim(hip, kn, .08 * w, .066, M(H_['leg'])); lim(kn, foot + V(0, 0, .02), .064, .052, M(H_['boot'])); R = rot(0, -toe); ball(foot + R @ V(.04, 0, -.01), (.1, .062, .05), M(H_['boot']), R); lat([(.064, 0), (.076, .02), (.064, .045)], M(H_['trim'], .4, .6), foot * .78 + kn * .22 - V(0, 0, .02))
def head(who, H_, a, look=0.):
    h = V(.03, 0, 1.); ball(h, (.2, .2, .195), M(SKIN)); ball(h + V(.185, 0, -.035), (.02, .018, .016), M('#e89a72')); hm = M(H_['hair'], .6)
    for s in (-1, 1): ball(h + V(.172, s * .078, .005), (.022, .026, .042), M(INK, .25, .8)); ball(h + V(.19, s * .07, .022), .0095, G('#ffffff', 1.2)); ball(h + V(.165, s * .11, -.055), (.02, .03, .018), M('#f59a86')); lim(h + V(.185, s * .045, .07), h + V(.165, s * .115, .078), .009, .007, hm)
    fl = .03 * math.sin(a); L = lambda pts, r0, r1, m: line([h + V(*p) for p in pts], r0, r1, m)
    hd = M(H_['cape'], .85); ball(h + V(-.035, 0, .045), (.215, .218, .19), hm); [L([(.1, y * .8, .15), (.168, y, .115), (.188 - abs(y) * .25, y * 1.35, .05)], .042, .012, hm) for y in (-.13, -.07, -.01, .05, .11)]; ball(h + V(-.055, 0, .03), (.235, .25, .24), hd); L([(-.16, 0, .14), (-.27, .01, .2 + fl), (-.4, fl, .14 + fl)], .15, .025, hd)
    tufts(h + V(.05, 0, .0), (.09, .225, .235), M('#e8dcc8', 1, .1, 0, 'fur'), 120, 8, .045, (1, 0, 0), (1, 0, 0), .018) if 0 else None; P = [h + V(.075 - .06 * math.cos(b), math.sin(b) * .215, .005 + math.cos(b) * .225) for b in np.linspace(0, TAU, 25)]; [lim(P[q], P[q + 1], .03, .03, M('#e8dcc8', 1, .1, 0, 'fur')) for q in range(24)]; [tufts(P[q], .03, M('#e8dcc8', 1, .1, 0, 'fur'), 14, 20 + q, .026, tuple((P[q] - h) * .6 + V(.05, 0, 0)), None, .011) for q in range(24)]; [L([(.12, s * .165, -.02), (.11, s * .19, -.14), (.13, s * .15, -.22)], .04, .014, hm) for s in (-1, 1)]
SETS = {   # how it is held; the moment of the blow (0 to 1); the weapons: length in the world, grip (0 the end, 1 the head)
 'pole': (.36, dict(greatsword=(1.2, .13), glaive=(1.45, .38), naginata=(1.5, .38), crescent=(1.2, .36), scythe=(1.25, .4), kusari=(.72, .22), sabre=(1.12, .15), dragonsword=(1.24, .15), shadowchain=(1.05, .2))),
 'heavy': (.66, dict(maul=(.98, .22), hammer=(1.08, .24), axe=(1.12, .24), bell=(1.06, .22))),
 'dual': (.26, dict(daggers=(.66, .17), tonfa=(.68, .36), chakram=(.5, .12), mirrors=(.7, .17), runes=(.44, .3))),
 'bow': (.4, dict(bow=(1.26, .5), starbow=(1.26, .5), firebow=(1.26, .5), icebow=(1.26, .5), venombow=(1.26, .5), dragonbow=(1.36, .5), foxbow=(1.32, .5))),
 'staff': (.46, dict(lantern=(1.15, .36), rod=(1.15, .36), stormstaff=(1.3, .4), voidorb=(1.2, .36), vines=(1.28, .36), soul=(1.14, .3), book=(.66, .3))),
 'throw': (.42, dict(flask=(.36, .5)))}
nrm = lambda v: np.asarray(v, float) / max(1e-6, np.linalg.norm(v))
def pose(st, mode, k):     # hands (right, left), where the weapons point, the way the blade looks, turn and lean of the body
    a = k * TAU; sw = math.sin(a); run = mode == 'run'; br = .012 * sw if mode == 'idle' else 0; q = dict(tw=-.2 * sw if run else 0, lean=.17 if run else 0, e=V(1, 0, 0), d2=None, t=0., gone=0); K = lambda *l: key(k, *l); one = lambda *l: float(key(k, *[[v] for v in l])[0])
    S_ = mode == 'strike'
    if st == 'pole':
        q.update(rh=V(.2, -.25, .56 + br), d=V(.12, -.3, 1), lh=V(.08, .24, .5 + br), e=V(0, -1, 0))
        if run: q.update(e=V(1, 0, 0), rh=V(.1 - .05 * sw, -.25, .62), d=V(-.75, -.3, .75), lh=V(.02 + .2 * sw, .23, .56))
        if S_: q.update(tw=one(0, -.75, -.95, .35, .95, .85, .3), lean=one(0, -.02, 0, .16, .16, .12, .04), rh=K([.2, -.25, .56], [0, -.32, .68], [-.02, -.33, .66], [.36, -.08, .58], [.24, .22, .6], [.18, .24, .62], [.2, -.2, .57]), d=K([.12, -.3, 1], [-.45, -1, .55], [-.35, -1.1, .3], [1, -.12, .02], [.15, 1.1, .12], [-.15, 1, .3], [.1, .1, 1])); q['lh'] = q['rh'] - nrm(q['d']) * .19 + V(0, .03, 0); q['e'] = V(0, 1, 0) if k < .55 else V(-1, 0, 0)
        if mode == 'raise': q.update(rh=K([.2, -.2, .7], [.12, -.1, 1.08], [.1, -.06, 1.16]), d=V(.05, -.05, 1)); q['lh'] = q['rh'] - V(0, -.05, .17)
    elif st == 'heavy':
        q.update(rh=V(.18, -.25, .6 + br), d=V(-.6, -.22, .85), lh=V(.06, .27, .5))
        if run: q.update(rh=V(.15 - .04 * sw, -.25, .64), d=V(-.75, -.2, .72), lh=V(.02 + .18 * sw, .26, .55))
        if S_: q.update(tw=one(0, -.35, -.25, .05, .22, .2, .05), lean=one(0, -.14, -.16, .12, .36, .32, .06), rh=K([.18, -.25, .6], [-.02, -.14, 1.02], [.04, -.08, 1.12], [.34, -.05, .95], [.42, -.04, .52], [.4, -.05, .5], [.2, -.22, .6]), d=K([-.6, -.22, .85], [-.85, -.02, .7], [-.5, 0, .95], [.75, 0, .75], [1, 0, -.42], [1, 0, -.45], [-.2, -.2, .95])); q['lh'] = q['rh'] - nrm(q['d']) * .17 + V(0, .05, 0)
        if mode == 'raise': q.update(rh=K([.2, -.2, .7], [.1, -.05, 1.16]), d=V(.02, 0, 1)); q['lh'] = q['rh'] - V(0, -.05, .15)
    elif st == 'dual':
        q.update(rh=V(.24, -.24, .54 + br), lh=V(.24, .24, .54 + br), d=V(.75, -.45, .45), d2=V(.75, .45, .45))
        if run: q.update(lean=.3, rh=V(-.16, -.27, .52 + .03 * sw), lh=V(-.16, .27, .52 - .03 * sw), d=V(-.85, -.5, .12), d2=V(-.85, .5, .12))
        if S_: q.update(tw=one(0, -.6, .5, .55, -.55, -.4, 0), lean=one(0, .08, .24, .2, .26, .16, .05), rh=K([.24, -.24, .54], [.02, -.34, .86], [.42, .1, .62], [.25, .2, .55], [.05, -.24, .56], [.1, -.26, .55], [.24, -.24, .54]), d=K([.75, -.45, .45], [-.3, -.9, .6], [.75, .75, -.1], [.3, 1, -.05], [-.3, -1, .2], [.3, -.9, .3], [.75, -.45, .45]), lh=K([.24, .24, .54], [.1, .27, .6], [.0, .33, .84], [.05, .33, .88], [.42, -.1, .62], [.24, -.16, .56], [.24, .24, .54]), d2=K([.75, .45, .45], [.2, .9, .5], [-.3, .9, .6], [-.35, .9, .65], [.75, -.75, -.1], [.5, -.9, 0], [.75, .45, .45])); q['e'] = V(0, 1, 0)
        if mode == 'raise': q.update(rh=K([.2, -.24, .7], [.1, -.3, 1.1]), lh=K([.2, .24, .7], [.1, .3, 1.1]), d=K([.4, -.3, 1], [0, .25, 1]), d2=K([.4, .3, 1], [0, -.25, 1]))
    elif st == 'bow':          # the left hand holds it; d: the way of the arrow; e: up along the bow, held aslant so that it is seen from everywhere
        q.update(lh=V(.32, .16, .55 + br), d=V(.8, .25, -.35), rh=V(.05, -.25, .5), e=V(.3, .5, .8))
        if run: q.update(lh=V(.18 + .05 * sw, .25, .54), d=V(.85, .2, -.3), rh=V(.02 - .2 * sw, -.24, .56))
        if S_: q.update(tw=one(0, .5, .6, .55, .5, .3, 0), lh=K([.32, .16, .55], [.4, .16, .78], [.42, .17, .82], [.43, .17, .82], [.42, .17, .8], [.38, .16, .7], [.32, .16, .55]), d=K([.8, .25, -.35], [1, 0, 0], [1, 0, .02], [1, 0, .02], [1, 0, .02], [1, .1, -.15], [.8, .25, -.35]), t=one(0, .5, 1, .1, 0, 0, 0)); q['e'] = nrm(K([.3, .5, .8], [0, .78, .62], [0, .78, .62], [0, .78, .62], [0, .78, .62], [.15, .55, .8], [.3, .5, .8])); q['rh'] = q['lh'] - nrm(q['d']) * (.16 + .2 * q['t']) if k < .42 else K([.05, -.24, .5], [.1, -.2, .7], [0, -.2, .8], [-.16, -.3, .82], [-.12, -.32, .74], [0, -.28, .6], [.05, -.25, .5])
        if mode == 'raise': q.update(lh=K([.3, .15, .7], [.24, .12, 1.08]), d=K([1, -.1, .3], [.5, 0, 1]), t=.3 + .7 * k); q['e'] = V(-.6, .5, .5); q['rh'] = q['lh'] - nrm(q['d']) * (.16 + .3 * q['t'])
    elif st == 'staff':
        q.update(rh=V(.2, -.25, .6 + br), d=V(.12, -.12, 1), lh=V(.07, .24, .5 + br))
        if run: q.update(rh=V(.16 - .05 * sw, -.25, .6), d=V(.4, -.12, 1), lh=V(.02 + .2 * sw, .23, .56))
        if S_: q.update(tw=one(0, -.5, -.35, .5, .45, .3, 0), lean=one(0, -.08, -.04, .24, .22, .12, 0), rh=K([.2, -.25, .6], [-.02, -.28, .74], [.05, -.25, .82], [.43, -.1, .74], [.42, -.1, .72], [.34, -.16, .66], [.2, -.25, .6]), d=K([.12, -.12, 1], [-.6, -.2, .9], [-.3, -.15, 1], [1, .06, .5], [1, .06, .45], [.7, 0, .8], [.12, -.12, 1]), lh=K([.07, .24, .5], [.2, .2, .62], [.3, .18, .72], [-.12, .28, .62], [-.12, .28, .6], [-.04, .26, .55], [.07, .24, .5]))
        if mode == 'raise': q.update(rh=K([.2, -.2, .7], [.12, -.12, 1.1], [.1, -.1, 1.2]), lh=K([.1, .22, .6], [.1, .2, 1.05]), d=V(.05, 0, 1))
    else:
        q.update(rh=V(.24, -.24, .58 + br), d=V(.1, -.1, 1), lh=V(.08, .24, .5))
        if run: q.update(rh=V(.14 - .12 * sw, -.25, .62), d=V(.2, -.1, 1), lh=V(.04 + .19 * sw, .24, .56))
        if S_: q.update(tw=one(0, -.75, -.5, .6, .5, .3, 0), lean=one(0, -.12, -.08, .26, .2, .12, 0), rh=K([.24, -.24, .58], [-.18, -.3, .92], [-.06, -.26, 1.1], [.45, -.1, .84], [.4, -.02, .62], [.32, -.1, .56], [.24, -.24, .58]), d=K([.1, -.1, 1], [-.6, -.2, .8], [-.2, 0, 1], [1, 0, .4], [.6, .2, 0], [.3, 0, .6], [.1, -.1, 1]), lh=K([.08, .24, .5], [.3, .18, .7], [.24, .2, .68], [-.12, .28, .55], [-.08, .27, .52], [0, .26, .5], [.08, .24, .5]), gone=int(k > .43))
        if mode == 'raise': q.update(rh=K([.2, -.24, .6], [.12, -.2, 1.15]), lh=K([.1, .24, .55], [.12, .2, 1.1]), d=V(.05, 0, 1))
    if mode == 'raise' and st == 'pole': q['e'] = V(1, 0, 0)
    if mode == 'raise': q['lean'] = -.06 * k
    return q
def upper(st, mode, k):        # puts it there and says where the hands ended up
    H_ = WHO['sela']; a = k * TAU; run = mode == 'run'; q = pose(st, mode, k); tw, lean = q['tw'], q['lean']
    def body():
        robe([(.225, .29), (.205, .36), (.18, .44), (.146, .52), (.142, .56), (.166, .68), (.15, .76), (.07, .8), (.001, .8)], M(H_['coat']), folds=9, deep=.09, turn=a * .15); robe([(.236, .285), (.226, .305), (.218, .33)], M(H_['trim'], .4, .6), folds=9, deep=.09, turn=a * .15); line([(.165, 0, .74), (.168, 0, .66), (.152, 0, .58)], .012, .01, M(H_['trim'], .4, .6)); lat([(.146, .52), (.159, .545), (.146, .57)], M('#6a3a22')); ball((.155, 0, .545), (.02, .035, .032), M(H_['trim'], .35, .7)); lat([(.1, .74), (.128, .78), (.1, .83), (.06, .84)], M(H_['cape'])); tufts((0, 0, .775), (.135, .15, .05), M('#e8dcc8', 1, .1, 0, 'fur'), 300, 4, .04, (0, 0, -.35), None, .013)
        fl = {'run': 1, 'strike': .55, 'raise': .7}.get(mode, 0); side = tw * -.35
        def cape(u, v): s = u * 2 - 1; ww = .15 + .15 * v; wave = math.sin(a * (2 if run else 1) - v * 5.2 + s * 1.4); f = (.1 + .3 * fl) * v ** 1.25 + (.05 * fl + .018) * wave * v; return (-.155 - f - .06 * (1 - s * s) * (.4 + v), s * ww + side * v * v * .5, .8 - .56 * v + (.14 * fl) * v * v + .025 * fl * wave * v)
        cloth(lambda u, v: (lambda p: (p[0] - .022 * v * math.sin(u * 22 + a * .5), p[1] * 1.08, p[2]))(cape(u, v)), 41, 20, M(H_['cape']))
    T0 = Matrix.Rotation(lean, 4, 'Y'); Tw = Matrix.Rotation(tw, 4, 'Z'); grp(body, T0 @ Tw); grp(lambda: head('sela', H_, a), T0 @ Matrix.Rotation(tw * .3, 4, 'Z') @ Matrix.Rotation(-lean * .6 - (.25 * k if mode == 'raise' else 0), 4, 'Y'))
    TT = np.array(T0.to_3x3()) @ np.array(Tw.to_3x3()); T1 = np.array(T0.to_3x3()); at = []
    for s, ha in ((-1, q['rh']), (1, q['lh'])): ha = T1 @ ha; sh = TT @ V(0, s * .155, .73); r_ = ha - sh; n = np.linalg.norm(r_); ha = sh + r_ * min(1, .47 / max(n, 1e-6)); el = elbow(sh, ha, .24, V(-.5, s * .8, -.6)); lim(sh, el, .064, .06, M(H_['coat'])); lim(el, ha, .056, .062, M(H_['coat'])); lat([(.06, 0), (.071, .02), (.06, .04)], M(H_['trim'], .4, .6), ha - V(0, 0, .02)); ball(ha, .057, M(SKIN)); at.append(ha)
    q['at'] = at; q['T'] = T1; return q
COLS = [('L', 'run', i / 12) for i in range(12)] + [('L', 'stand', 0), ('L', 'lunge', 0)] + [('U', 'run', i / 12) for i in range(12)] + [('U', 'idle', i / 6) for i in range(6)] + [('U', 'strike', i / 9) for i in range(10)] + [('U', 'raise', i / 3) for i in range(4)] + [('F', 'fall', (i + 1) / 6) for i in range(6)] + [('H', 'fist', 0)]
CW, CH, FY, PPT = 2.9, 2.8, 1.95, 136
def fall(st, k): q = k * k * (3 - 2 * k); grp(lambda: (legs(WHO['sela'], 'stand', 0), upper(st, 'idle', 0)), Matrix.Translation((-.1 * q, 0, .1 * q)) @ Matrix.Rotation(-1.42 * q, 4, 'Y'))
def suns(l, w):
    for e, col, d_, ang in l: s = bpy.data.lights.new('sun', 'SUN'); s.energy = e; s.angle = math.radians(ang); s.color = col; o = bpy.data.objects.new('sun', s); COL.objects.link(o); o.rotation_euler = Vector(d_).to_track_quat('Z', 'Y').to_euler()
    wl_.node_tree.nodes['Background'].inputs[1].default_value = w
def shoot(st, cols=None, name=None, spp=int(os.environ.get('VR_SPP', 28))):
    # in small groups: a whole set in one scene does not fit into the memory. Four poses at a time, put together afterwards
    import gc, time; CL = cols or COLS; view = Vector((0, -CE, SE)); full = Image.new('RGBA', (round(len(CL) * CW * PPT), round(5 * CH * PPT))); w_, h_ = round(CW * PPT), round(CH * PPT); N_ = 13; t0 = time.time()
    for r in range(5):
        for c0 in range(0, len(CL), N_):
            part = CL[c0:c0 + N_]; bpy.data.batch_remove(list(COL.objects)); bpy.data.batch_remove([m for m in bpy.data.meshes if m.users == 0]); bpy.data.batch_remove(list(bpy.data.lights)); bpy.data.batch_remove(list(bpy.data.cameras)); gc.collect(); suns(((3.9, (1, .93, .82), (-1, -1., 1.5), 3), (3.2, (.5, .72, 1), (1., 1.35, .75), 5)), .52)
            for c, (p, m, k) in enumerate(part): grp(lambda: legs(WHO['sela'], m, k) if p == 'L' else upper(st, m, k) if p == 'U' else fall(st, k) if p == 'F' else ball((0, 0, .6), .06, M(SKIN)) if p == 'H' else (legs(WHO['sela'], 'run' if m == 'run' else 'lunge' if m == 'strike' else 'stand', k), grp(lambda: upper(st, m, k), Matrix.Translation((0, 0, bob(k) if m == 'run' else 0)))), Matrix.Translation(Vector(W3((c + .5) * CW, FY, 0)) + view * ((c % 5) * 6 - 12)) @ Matrix.Rotation(math.radians(DIRS[r]), 4, 'Z'))
            W, Hh = len(part) * CW, CH; cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; cam.clip_end = 400; co.rotation_euler = (math.pi / 2 - EL, 0, 0); co.location = Vector(W3(W / 2, Hh / 2, 0)) + view * 120
            r_ = sc.render; r_.resolution_x, r_.resolution_y = len(part) * w_, h_; cam.ortho_scale = max(W, Hh); r_.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 3; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .06; r_.threads_mode = 'FIXED'; r_.threads = 4; r_.film_transparent = True; sc.view_settings.view_transform = 'Standard'; r_.image_settings.file_format = 'PNG'; r_.image_settings.color_mode = 'RGBA'; r_.filepath = os.path.join(WORK_, 'k_part.png'); bpy.ops.render.render(write_still=True)
            im = Image.open(r_.filepath).convert('RGBA')
            for c in range(len(part)): full.paste(im.crop((c * w_, 0, (c + 1) * w_, h_)), (round((c0 + c) * CW * PPT), round(r * CH * PPT)))
        print('row', r, round(time.time() - t0), 's', flush=True)
    full.save(os.path.join(WORK_, 'k_' + (name or st) + '.png')); print('photographed', name or st, flush=True)
def flat(v, r): c, s = math.cos(math.radians(DIRS[r])), math.sin(math.radians(DIRS[r])); x, y, z = v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]; return x, -(z * CE + y * SE), -y * CE + z * SE      # right, down, towards us
def holds(st, mode, k, big=None):       # for every row: per hand [x, y, angle, length seen, which way the blade looks or how broad a bow is seen, in front]
    q = pose(st, mode, k); T1 = np.array(Matrix.Rotation(q['lean'], 3, 'Y')); TT = T1 @ np.array(Matrix.Rotation(q['tw'], 3, 'Z')); out = []
    def reach(s, h): h = T1 @ h; sh = TT @ V(0, s * .155, .73); r_ = h - sh; return sh + r_ * min(1, .47 / max(np.linalg.norm(r_), 1e-6))
    R_, L_ = reach(-1, q['rh']), reach(1, q['lh'])
    for r in range(5) if big is None else (big,):
        row = []
        for hand, d in (((L_, q['d']),) if st == 'bow' else ((R_, q['d']),) + (((L_, q['d2']),) if q['d2'] is not None else ())):
            d = T1 @ nrm(d); e = T1 @ q['e']; e = e * (-1 if hand is L_ and st == 'dual' else 1); x, y, z = flat(hand, r) if big is None else big_(hand); dx, dy, dz = flat(d, r) if big is None else big_(d, 1); ex, ey, _ = flat(e, r) if big is None else big_(e, 1); ln = math.hypot(dx, dy); on = hand + d * .28 - V(0, 0, hand[2] + d[2] * .28); mid = flat(on, r)[2] if big is None else big_(on)[2]; cr = (dx * ey - dy * ex) / max(ln, .2)
            row.append([round(x, 3), round(y, 3), round(math.atan2(dy, dx), 3), round(max(.42, ln), 3), round(max(.45, abs(cr)) * (1 if cr > 0 else -1), 2) if st == 'bow' else (1 if cr >= 0 else -1), int(mid > -.03)])
        out.append(row + ([round(q['t'], 2)] if st == 'bow' else []) if not q['gone'] else 0)
    return out
from PIL import ImageFilter
def arms(st, big=0):           # big: from the full pictures (packs.py big), so many pixels for one tile. The weapon pictures: turned so that the head looks to the right
    import base64, io; J = json.load(open(os.path.join(OUTD, '..', 'packs.json'))); out = {}
    for n, (ln, grip) in SETS[st][1].items():
        im = Image.open(os.path.join(WORK_, 'arm_%s.png' % n) if big else io.BytesIO(base64.b64decode(J['a_' + n].split(',')[1]))).convert('RGBA'); w, h = im.size; z = 3 if big else 1; a = np.asarray(im).astype(float); a[..., 3][a[..., 3] < 60] = 0      # without the shine around it
        if n == 'daggers': yy, xx = np.mgrid[:h, :w]; a[..., 3][(yy - 118 * z) + (xx - 118 * z) * .62 > 0] = 0
        if n == 'tonfa': a[:, 112 * z:, 3] = 0; a[190 * z:, 100 * z:, 3] = 0
        if n == 'chakram': yy, xx = np.mgrid[:h, :w]; a[..., 3][(xx - 118 * z) + (yy - 88 * z) * 1.05 > 14 * z] = 0
        if n == 'kusari': a[128 * z:, :, 3] = 0; a[92 * z:, 100 * z:150 * z, 3] = 0
        if n == 'flask': a[:, 141 * z:, 3] = 0
        from scipy import ndimage; lab, m = ndimage.label(a[..., 3] > 40)
        if m > 1 and n not in ('voidorb', 'rod', 'bow', 'starbow', 'venombow', 'stormstaff', 'shadowchain', 'vines', 'soul', 'book', 'dragonbow', 'foxbow', 'sabre'): sz = ndimage.sum(np.ones_like(lab), lab, range(1, m + 1)); a[..., 3][lab != 1 + int(np.argmax(sz))] = 0
        im = Image.fromarray(a.clip(0, 255).astype('uint8')); yy, xx = np.nonzero(a[..., 3] > 60); P = np.stack([xx, yy], 1).astype(float); c = P.mean(0); u = np.linalg.svd(P - c, full_matrices=False)[2][0]
        ang = {'greatsword': 128, 'daggers': 140, 'flask': -90, 'maul': -49, 'lantern': -48, 'rod': -45, 'hammer': -52, 'crescent': -48, 'scythe': -55, 'kusari': -58, 'tonfa': 113, 'chakram': -45, 'voidorb': -55, 'bow': 34, 'starbow': 0, 'firebow': 180, 'icebow': 200, 'venombow': 203, 'sabre': -48, 'dragonsword': -45, 'shadowchain': -45, 'axe': -48, 'bell': -45, 'mirrors': -45, 'runes': -62, 'dragonbow': 45, 'foxbow': 45, 'vines': -46, 'soul': -48, 'book': -90}.get(n)
        if ang is None: ang = math.degrees(math.atan2(u[1], u[0])); ang = ang if u[1] < 0 else ang + 180
        im = im.rotate(ang, Image.BICUBIC, expand=True); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox()); long_ = im.height if st == 'bow' else im.width; k = ln * (big or PPT) / long_; im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS); im = outline(im, 2.4) if big else outline(im)
        al = np.asarray(im.getchannel('A')); W_, H__ = im.size
        if st == 'bow': rows = [np.nonzero(al[y] > 128)[0] for y in range(int(H__ * .46), int(H__ * .54))]; ox, oy = float(np.mean([r_.max() for r_ in rows if len(r_)])) - 7 * (big or PPT) / PPT, H__ / 2
        else: ox = W_ * grip; cols = al[:, max(0, int(ox) - 3):int(ox) + 4]; oy = float((cols.sum(1) * np.arange(H__)).sum() / max(1, cols.sum())); oy = oy if n != 'chakram' else H__ / 2
        out[n] = (im, ox, oy)
    return out
def pack(st):                  # packed tight, with a note where each piece belongs
    im = outline(Image.open(os.path.join(WORK_, 'k_' + st + '.png')).convert('RGBA')); out = Image.new('RGBA', (2048, 3584)); x = y = 2; hh = 0; items = []; F_ = [[None] * len(COLS) for _ in range(5)]; W_ = {}
    for r_ in range(5):
        for c in range(len(COLS)):
            if COLS[c][0] == 'H' and r_: F_[r_][c] = 0; continue
            q = im.crop((round(c * CW * PPT), round(r_ * CH * PPT), round((c + 1) * CW * PPT), round((r_ + 1) * CH * PPT))); b = q.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox() or (0, 0, 2, 2); q = q.crop(b); items.append((r_, c, q, *((q.width / 2, q.height / 2) if COLS[c][0] == 'H' else (CW * PPT / 2 - b[0], FY * PPT - b[1]))))
    for n, (q, ox, oy) in arms(st).items(): items.append((-1, n, q, ox, oy))
    for r_, c, q, ox, oy in sorted(items, key=lambda i: -i[2].height):
        if x + q.width + 3 > 2048: x = 2; y += hh + 3; hh = 0
        out.paste(q, (x, y)); v = [x, y, q.width, q.height, round(ox, 1), round(oy, 1)]; x += q.width + 3; hh = max(hh, q.height)
        if r_ < 0: W_[c] = v
        else: F_[r_][c] = v
    assert y + hh < 3584, y + hh; out = out.crop((0, 0, 2048, (y + hh + 6) // 4 * 4)); a = np.asarray(out).copy(); a[a[..., 3] == 0] = 0; Image.fromarray(a).save(os.path.join(OUTD, 'k_%s.webp' % st), quality=90, method=5, alpha_quality=95)
    p = os.path.join(OUTD, '..', 'heroes.json'); d = json.load(open(p)) if os.path.exists(p) else {}; d = {k: v for k, v in d.items() if k in SETS}; d[st] = dict(ppt=PPT, hit=SETS[st][0], f=F_, w=W_, h=[holds(st, m, k) if p_ == 'U' else 0 for p_, m, k in COLS]); json.dump(d, open(p, 'w'), separators=(',', ':'), sort_keys=True); print('packed', st, out.size, flush=True)
BIG, YAW, UP = 400, math.radians(-62), math.radians(9)      # the portraits: pixels for one tile, turned and seen from a little above
def big_(v, way=0): c, s = math.cos(YAW), math.sin(YAW); x, y, z = v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]; return x, -(z * math.cos(UP) + y * math.sin(UP)), -y * math.cos(UP) + z * math.sin(UP)
def portrait(st, what):        # the hero with every weapon of the set: h_<weapon>.webp; what 'card': striking, for the class cards (into VR_WORK)
    mode, k = ('idle', 0) if what != 'card' else {'pole': ('strike', .2), 'heavy': ('strike', .34), 'dual': ('strike', .2), 'bow': ('strike', .36), 'staff': ('strike', .56), 'throw': ('strike', .2)}[st]
    bpy.data.batch_remove(list(COL.objects)); suns(((2.7, (1, .93, .84), (-1, -1.2, 1.3), 6), (3., (.5, .72, 1), (1.1, 1.2, .8), 6)), .6); grp(lambda: (legs(WHO['sela'], 'lunge' if mode == 'strike' else 'stand', 0), upper(st, mode, k)), Matrix.Rotation(YAW, 4, 'Z')); W_, H__ = 3., 2.6
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; cam.ortho_scale = W_; mid = Vector((0, 0, .72)); view = Vector((0, -math.cos(UP), math.sin(UP))); co.location = mid + view * 12; co.rotation_euler = (math.pi / 2 - UP, 0, 0)
    r = sc.render; r.resolution_x, r.resolution_y = round(W_ * BIG), round(H__ * BIG); r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = 48; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 4; r.threads_mode = 'FIXED'; r.threads = 4; r.film_transparent = True; sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = os.path.join(WORK_, 'h_%s_%s.png' % (st, what)); bpy.ops.render.render(write_still=True)
    body = outline(Image.open(r.filepath).convert('RGBA'), 2.4); hold = holds(st, mode, k, 0)[0]; ax, ay = body.width / 2, body.height / 2 + .72 * math.cos(UP) * BIG
    fist = Image.new('RGBA', body.size); m_ = Image.new('L', body.size, 0); from PIL import ImageDraw
    for n, (im, ox, oy) in arms(st, BIG).items():
        o = Image.new('RGBA', body.size)
        def lay(h, front):
            x, y, a, ln, side, fr = h[:6]; x = ax + x * BIG; y = ay + y * BIG
            if front != (fr == 1): return
            c, s_ = math.cos(a), math.sin(a); I_ = np.linalg.inv(np.array([[c * ln, -s_ * side], [s_ * ln, c * side]])); t = np.array([ox, oy]) - I_ @ np.array([x, y]); o.alpha_composite(im.transform(o.size, Image.AFFINE, (I_[0, 0], I_[0, 1], t[0], I_[1, 0], I_[1, 1], t[1]), Image.BICUBIC))
            if front: m = Image.new('L', body.size, 0); ImageDraw.Draw(m).ellipse((x - .058 * BIG, y - .058 * BIG, x + .058 * BIG, y + .058 * BIG), fill=255); g = body.copy(); g.putalpha(Image.fromarray(np.minimum(np.asarray(m.filter(ImageFilter.GaussianBlur(1.5))), np.asarray(body.getchannel('A'))))); o.alpha_composite(g)
        H2 = hold if st != 'bow' else hold[:1]
        for h in H2: lay(h, False)
        o.alpha_composite(body)
        for h in H2: lay(h, True)
        b = o.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
        if what == 'card': o.crop(b).save(os.path.join(WORK_, 'card_%s.png' % n))
        else: q = o.crop((int(min(b[0], 2 * ax - b[2])), b[1], int(max(b[2], 2 * ax - b[0])), b[3])); q.resize((round(q.width * .8), round(q.height * .8)), Image.LANCZOS).save(os.path.join(OUTD, 'h_%s.webp' % n), quality=90, method=6)
    print('portraits', st, what, flush=True)
if __name__ == '__main__':
    A_ = _a[1:] if _a[:1] in (['pack'], ['trial'], ['portrait']) else _a
    for n in A_ or SETS:
        if _a[:1] == ['portrait']: BI, BF = icos(4); portrait(n, 'idle'); portrait(n, 'card')
        elif _a[:1] == ['trial']: shoot(n, [('A', 'idle', 0), ('A', 'run', .1), ('A', 'run', .6)] + [('A', 'strike', i / 9) for i in range(10)] + [('A', 'raise', 1)], 't_' + n, 10)
        else:
            if _a[:1] != ['pack']: shoot(n)
            pack(n)
