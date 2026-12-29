"""Everyone who walks: modelled here, photographed as one sheet each. python tools/cast.py [names]. Needs bpy scipy pillow, VR_WORK as in villa-romana/AGENTS.md
   A sheet has 5 rows (towards us, half right, right, half away, away; the game mirrors the rest) and one column per moment of the step, then the blows."""
import os, sys, math, json
KIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'villa-romana', 'tools', 'kit.py'); ARGS = [a for a in sys.argv[1:]]; MINE = os.path.dirname(os.path.abspath(__file__)); __file__ = os.path.abspath(KIT); exec(compile(open(KIT).read(), 'kit.py', 'exec'))
from PIL import Image
OUTD = os.path.join(MINE, '..', 'src', 'art'); TAU = 2 * math.pi; BI, BF = icos(4)
_m = {}
# what things are made of: by their colour. Every material has its own fine structure; it is written on the parts themselves (attribute tx: the place on the part, in tiles), so it moves with them
KIND = {k: n for n, l in {
    'cloth': '#6d48bd #4a2d92 #d9b98a #b3262a #5a3a3a', 'silk': '#3a2470 #6b3fc0', 'leather': '#3a2a5a #b89a78 #6a3a22', 'wood': '#8a6038 #3a2220 #7a4a2a', 'bark': '#7a5638 #a87e54', 'metal': '#d8dbe8 #f0c050 #d99a2b', 'fur': '#2f8f8a #1f6068 #e8d8f0 #8a68a8', 'bone': '#c8f0c0 #f4e6c8 #eadfc0',
    'stalk': '#f0dfc2 #8fe8d8', 'cap': '#1f8fa8', 'stone': '#8f98a8', 'moss': '#6fae4a #5a7a2a #4f9a52 #2f7a5a #8cbf4a #6a8a3a', 'pumpkin': '#e0692a #ff8a3a', 'wing': '#b86ad8 #7a3fb0 #5a2a8c #9a55d0 #ffe9b0 #4a2470', 'wet': '#3f8f5a #2a6a4c #d9dc8a #7fd07a #c8506a', 'hair': '#8a3518 #1a1030', 'skin': '#f0b98e #f4e8ff'}.items() for k in l.split()}
def M(hex_, rough=.8, spec=.2, n=0, kind=None):
    kind = kind or KIND.get(hex_); k = (hex_, rough, n, kind)
    if k in _m: return _m[k]
    q = Sh('m' + hex_); c = C(hex_); dk = lambda f, t=(1, 1, 1): tuple(min(1, v * f * w) for v, w in zip(c[:3], t)) + (1,)
    if not kind: d = dk(.62); _m[k] = q.surf(q.mix(q.noise(n, 4.), d, c), rough, spec=spec) if n else q.surf(c, rough, spec=spec); return _m[k]
    tx = q.n('Attribute', out='Vector', attribute_name='tx'); at = lambda *v: q.n('VectorMath', {0: tx, 1: v}, operation='MULTIPLY'); no = lambda sc_, d=4., v=(1, 1, 1), ro=.6: q.n('TexNoise', {'Vector': at(*v), 'Scale': sc_, 'Detail': d, 'Roughness': ro}); vor = lambda sc_, f='F1', o='Distance', v=(1, 1, 1): q.n('TexVoronoi', {'Vector': at(*v), 'Scale': sc_}, out=o, feature=f)
    wave = lambda sc_, dr, dist=0.: q.n('TexWave', {'Vector': at(1, 1, 1), 'Scale': sc_, 'Distortion': dist, 'Detail': 1.}, out='Fac', wave_type='BANDS', bands_direction=dr); ad = lambda a, b: q.math('ADD', a, b); mu = lambda a, b: q.math('MULTIPLY', a, b); rp = q.ramp; ins = {}; bump = []; big = no(5., 3.)
    if kind == 'cloth': w = no(70., 2., (1, 1, .25)); w2 = no(70., 2., (.25, .25, 1)); f = ad(mu(w, .5), mu(w2, .5)); col = q.mix(rp(big, .25, .75), dk(.84), dk(1.1)); col = q.mix(rp(f, .36, .64), q.mix(.42, col, dk(.45)), q.mix(.2, col, dk(1.6))); bump = [(f, .6, .012), (no(5., 3., (1, 1, .35)), .8, .07)]; ins = {'Sheen Weight': .35, 'Sheen Roughness': .4, 'Sheen Tint': dk(1.6)}; rough = .92
    elif kind == 'silk': col = q.mix(rp(big, .3, .7), dk(.55), dk(1.25)); st = no(7., 3., (1, 1, .16)); bump = [(st, .6, .05), (no(50.), .15, .01)]; ins = {'Sheen Weight': .5, 'Sheen Tint': dk(2.)}; rough = .42; spec = .6
    elif kind == 'leather': col = q.mix(rp(no(14.), .35, .65), dk(.6), dk(1.15)); bump = [(vor(34.), .5, .012), (no(9.), .4, .03)]; rough = .62; spec = .45
    elif kind == 'wood': g = no(9., 5., (1, 1, .18)); col = q.mix(rp(g, .35, .65), dk(.45), dk(1.2)); bump = [(g, .8, .03)]; rough = .8
    elif kind == 'bark': g = no(5.5, 6., (1, 1, .28), .7); e = vor(8., 'DISTANCE_TO_EDGE', v=(1, 1, .3)); col = q.mix(rp(g, .32, .68), dk(.32), dk(1.35)); col = q.mix(rp(e, 0, .12), dk(.25), col); bump = [(rp(e, 0, .2), 1., .06), (g, .9, .05)]; rough = .95
    elif kind == 'metal': col = q.mix(rp(no(11., 5.), .4, .66), dk(.55, (1, .85, .7)), dk(1.15)); bump = [(no(26.), .25, .01)]; ins = {'Metallic': .92}; rough = .3
    elif kind == 'fur': g = no(17., 5., (1, 1, .22), .7); h = no(52., 3., (1, 1, .16), .7); f = ad(mu(g, .6), mu(h, .5)); col = q.mix(rp(f, .38, .72), dk(.4), dk(1.5)); col = q.mix(mu(rp(big, .4, .7), .4), col, dk(.65)); bump = [(f, 1., .045)]; ins = {'Sheen Weight': .5, 'Sheen Roughness': .3, 'Sheen Tint': dk(1.8)}; rough = .85
    elif kind == 'bone': g = no(12., 5., (1, 1, .3)); col = q.mix(rp(g, .35, .7), dk(.55, (1, .85, .65)), dk(1.08)); bump = [(g, .5, .02)]; ins = {'Subsurface Weight': .15, 'Subsurface Scale': .05}; rough = .5; spec = .4
    elif kind == 'stalk': g = no(16., 5., (1, 1, .12)); col = q.mix(rp(g, .35, .65), dk(.68, (1, .93, .85)), dk(1.08)); bump = [(g, .6, .02)]; ins = {'Subsurface Weight': .3, 'Subsurface Scale': .08}; rough = .6; spec = .35
    elif kind == 'cap': g = no(6., 5.); col = q.mix(rp(g, .3, .72), dk(.42, (.7, .9, 1.25)), dk(1.45)); bump = [(no(44., 3.), .22, .008), (g, .35, .03)]; ins = {'Subsurface Weight': .22, 'Subsurface Scale': .08, 'Coat Weight': .65, 'Coat Roughness': .18}; rough = .38; spec = .6
    elif kind == 'stone': g = no(6., 8., ro=.68); e = q.n('TexVoronoi', {'Vector': q.n('VectorMath', {0: at(1, 1, 1), 1: q.n('TexNoise', {'Vector': at(1, 1, 1), 'Scale': 5.}, out='Color'), 2: (0, 0, 0)}, operation='ADD'), 'Scale': 1.7}, out='Distance', feature='DISTANCE_TO_EDGE'); col = q.mix(rp(g, .32, .7), dk(.42), dk(1.3, (1, 1, 1.02))); col = q.mix(mu(rp(no(3.2, 4.), .52, .66), .65), col, C('#5f7a4e')); col = q.mix(rp(e, .0, .022), dk(.2), col); bump = [(rp(e, 0, .05), 1., .05), (g, .9, .06), (no(40.), .35, .01)]; rough = .93
    elif kind == 'moss': g = no(30., 4., ro=.75); col = q.mix(rp(g, .32, .7), dk(.3, (.8, 1, .9)), dk(1.55, (1.1, 1, .7))); bump = [(g, 1., .05), (vor(24.), .7, .03)]; ins = {'Sheen Weight': .4, 'Sheen Tint': dk(1.8)}; rough = 1.
    elif kind == 'pumpkin': g = no(8., 5., (1, 1, .3)); col = q.mix(rp(g, .32, .7), dk(.55, (1, .7, .5)), dk(1.18)); col = q.mix(rp(no(48., 2.), .62, .72), col, dk(1.5, (1, 1.2, 1.4))); bump = [(g, .4, .025), (no(48.), .25, .008)]; ins = {'Subsurface Weight': .12, 'Subsurface Scale': .06, 'Coat Weight': .35, 'Coat Roughness': .3}; rough = .5; spec = .5
    elif kind == 'wing': g = no(9., 5., (1, .3, 1)); col = q.mix(rp(g, .3, .7), dk(.55), dk(1.35)); bump = [(g, .5, .02), (no(60.), .3, .006)]; ins = {'Sheen Weight': .8, 'Sheen Roughness': .3, 'Sheen Tint': dk(2.)}; rough = .7
    elif kind == 'wet': g = no(5., 5.); b = vor(13.); col = q.mix(rp(g, .32, .7), dk(.48), dk(1.3)); col = q.mix(rp(b, .1, .42), dk(1.35, (1.1, 1, .8)), col); bump = [(q.math('SUBTRACT', 1., b), .55, .03), (no(40.), .2, .008)]; ins = {'Subsurface Weight': .12, 'Subsurface Scale': .1, 'Coat Weight': .7, 'Coat Roughness': .16}; rough = .42; spec = .6
    elif kind == 'hair': g = no(26., 4., (1, 1, .1)); col = q.mix(rp(g, .35, .68), dk(.4), dk(1.6)); bump = [(g, .9, .025)]; rough = .42; spec = .5
    else: col = q.mix(rp(big, .3, .75), dk(.9, (1, .92, .9)), dk(1.05)); bump = [(no(60.), .1, .004)]; ins = {'Subsurface Weight': .25, 'Subsurface Radius': (1, .35, .2), 'Subsurface Scale': .05}; rough = .5; spec = .4
    ao = q.n('AmbientOcclusion', {'Distance': .16}, out='AO', samples=6); col = q.mix(rp(ao, .15, .85), q.mix(.72, col, dk(.12, (.8, .8, 1.2))), col); nrm_ = None
    for h_, st_, di in bump: b_ = {'Height': h_, 'Strength': st_, 'Distance': di}; b_.update({'Normal': nrm_} if nrm_ else {}); nrm_ = q.n('Bump', b_)
    _m[k] = q.end(q.n('BsdfPrincipled', {'Base Color': col, 'Roughness': rough, 'Specular IOR Level': spec, 'Normal': nrm_, **ins})); return _m[k]
def G(hex_, p=2.):
    k = ('g', hex_, p)
    if k not in _m: _m[k] = glow('g' + hex_ + str(p), hex_, p)
    return _m[k]
def rot(rx=0, ry=0, rz=0): return np.array((Matrix.Rotation(rz, 3, 'Z') @ Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rx, 3, 'X')))
def ball(c, r, m, R=None): r = np.array([r] * 3 if np.isscalar(r) else r); t = BI * r; v = t @ R.T if R is not None else t; put(mesh('b', v + np.array(c), BF, m, True, {'tx': t + r * 3.7}))
def lim(p, q, r0, r1, m, caps=True): L_ = float(np.linalg.norm(np.array(q, float) - np.array(p, float))); a_ = np.linspace(0, TAU, 16, endpoint=False); put(mesh('l', *tube(tuple(p), tuple(q), r0, r1, 16), m, True, {'tx': np.r_[np.c_[np.cos(a_) * r0, np.sin(a_) * r0, a_ * 0], np.c_[np.cos(a_) * r1, np.sin(a_) * r1, a_ * 0 + L_]] + r0 * 5.1})); caps and (ball(p, r0, m), ball(q, r1, m))
def lat(prof, m, at=(0, 0, 0), sq=(1, 1, 1), R=None, n=28): v, f = lathe(prof, n); v = np.array(v) * sq; t = v; v = v @ R.T if R is not None else v; put(mesh('t', v + np.array(at), f, m, True, {'tx': t}))
def robe(prof, m, at=(0, 0, 0), R=None, folds=9, deep=.09, turn=0., n=72, rag=0.):      # a garment that falls in folds: deeper towards the hem, its edge uneven
    P = np.array(prof, float); z = np.linspace(0, 1, 26); L = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; L /= L[-1]; rr, zz = np.interp(z, L, P[:, 0]), np.interp(z, L, P[:, 1]); t = np.arange(n) * TAU / n; V_ = []
    for i in range(26): k = (1 - z[i]) ** 1.15; w = 1 + deep * k * (np.sin(t * folds + turn + 1.4 * np.sin(z[i] * 3)) + .5 * np.sin(t * (folds * 2 - 3) - turn * .7)); V_.append(np.c_[np.cos(t) * rr[i] * w, np.sin(t) * rr[i] * w, zz[i] - rag * (i < 2) * (.5 + .5 * np.sin(t * 11 + turn)) * np.ones(n)])
    v = np.concatenate(V_); f = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(25) for j in range(n)]; x = v; v = v @ R.T if R is not None else v; put(mesh('t', v + np.array(at), f, m, True, {'tx': x}))
def tufts(c, r, m, n, sd, L=.09, back=(-1, 0, -.25), cone=None, w=.02):      # hair that stands out from a body, lying backwards
    q = np.random.default_rng(sd); b = np.array(back, float); b /= np.linalg.norm(b); r = np.array([r] * 3 if np.isscalar(r) else r)
    n = n * 5 // 2; d = q.standard_normal((n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
    if cone is not None: d = np.where((d @ np.array(cone, float) > .1)[:, None], d, -d)
    p = np.array(c) + d * r * .94; e = d * .42 + b * .95 + q.standard_normal((n, 3)) * .13; e /= np.linalg.norm(e, axis=1)[:, None]; l = (L * q.uniform(.7, 1.3, n))[:, None]; u = np.cross(e, [.3, .5, .81]); u /= np.linalg.norm(u, axis=1)[:, None]; g = np.cross(e, u); w = w * .62; V_ = np.stack([p + u * w, p + g * w * .7, p - u * w, p - g * w * .7, p + e * l * .55 + u * w * .6 + d * .012, p + e * l * .55 + g * w * .4 + d * .012, p + e * l * .55 - u * w * .6 + d * .012, p + e * l * .55 - g * w * .4 + d * .012, p + e * l], 1).reshape(-1, 3)
    f = np.array([[0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7], [4, 5, 8], [5, 6, 8], [6, 7, 8], [7, 4, 8]]); F_ = (f[None] + np.arange(n)[:, None, None] * 9).reshape(-1, 3); tx = np.tile(np.c_[np.zeros(9), np.zeros(9), [0, 0, 0, 0, .5, .5, .5, .5, 1]], (n, 1)) * L + np.repeat(d * .5, 9, 0); put(mesh('hair', V_, F_, m, True, {'tx': tx}))
def line(pts, r0, r1, m):
    for i in range(len(pts) - 1): a, b = i / (len(pts) - 1), (i + 1) / (len(pts) - 1); lim(pts[i], pts[i + 1], r0 + (r1 - r0) * a, r0 + (r1 - r0) * b, m)
def cloth(fn, nu, nv, m, thick=.012):       # a sheet of cloth: fn(u, v) -> point
    v = np.array([fn(i / (nu - 1), j / (nv - 1)) for j in range(nv) for i in range(nu)]); f = [[j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i] for j in range(nv - 1) for i in range(nu - 1)]; o = put(mesh('c', v, f, m, True, {'tx': np.array([(i / (nu - 1) * .8, 0, j / (nv - 1) * .7) for j in range(nv) for i in range(nu)])})); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick
def eyes(c, dx, r, m, look=0): [ball((c[0], c[1] + s * dx, c[2]), r, m) for s in (-1, 1)]
SKIN = '#f0b98e'; INK = '#1d1420'
# ---------- heroes ----------
HERO = {'ember': dict(coat='#d9b98a', trim='#d99a2b', cape='#b3262a', hair='#8a3518', boot='#6a3a22', leg='#5a3a3a', glow='#ffb03a'), 'storm': dict(coat='#3f63c9', trim='#e6c35a', cape='#26368a', hair='#3a2a4a', boot='#33285a', leg='#2c2f5c', glow='#7fe0ff'), 'moon': dict(coat='#6b4aa8', trim='#dfe6ff', cape='#e9e4ff', hair='#22304f', boot='#2f2a4e', leg='#3a3360', glow='#d7c4ff')}
def hero(who):
    H_ = HERO[who]
    def pose(k, mode, n):
        a = k * TAU; idle = mode == 'idle'; amp = 0 if idle else 1; bob = .035 * abs(math.sin(a)) if not idle else .012 * math.sin(a); lean = 0 if idle else .1
        for s in (-1, 1):
            sw = math.sin(a) * s * .2 * amp; lift = max(0, math.cos(a) * s) * .11 * amp; hip = (0, s * .085, .4 + bob); foot = (sw, s * .095, .07 + lift); knee = ((sw) / 2 + .05 * amp, s * .09, .23 + lift * .6 + bob * .5); lim(hip, knee, .075, .065, M(H_['leg'])); lim(knee, foot, .062, .05, M(H_['boot'])); ball((foot[0] + .035, foot[1], foot[2] - .015), (.095, .06, .05), M(H_['boot'])); lat([(.064, 0), (.075, .02), (.064, .045)], M(H_['trim'], .4, .6), (foot[0] * .8 + knee[0] * .2, foot[1], foot[2] + .06))
        B = bob; X = lean
        lat([(.2, .3), (.215, .32), (.19, .42), (.145, .52), (.14, .56), (.165, .68), (.15, .76), (.07, .8), (.001, .8)], M(H_['coat']), (X * .3, 0, B), (1, 1, 1)); lat([(.216, .305), (.225, .325), (.212, .35)], M(H_['trim'], .4, .6), (X * .3, 0, B)); lat([(.146, .52), (.158, .545), (.146, .57)], M('#6a3a22'), (X * .4, 0, B)); ball((X * .4 + .155, 0, .545 + B), (.02, .035, .032), M(H_['trim'], .35, .7))
        lat([(.1, .74), (.125, .78), (.1, .83), (.06, .84)], M(H_['cape']), (X * .7, 0, B))
        def cape(u, v): s = u * 2 - 1; w = .15 + .15 * v; fl = (.12 + .2 * amp) * v ** 1.3 + .03 * math.sin(a * 2 + v * 5 + s * 2) * v; return (X * .6 - .155 - fl - .06 * (1 - s * s) * (.4 + v), s * w, .8 + B - .56 * v + .05 * amp * v)
        cloth(cape, 13, 12, M(H_['cape']))
        h = (X * 1.1 + .02, 0, 1.0 + B); ball(h, (.2, .2, .195), M(SKIN)); ball((h[0] + .185, 0, h[2] - .035), (.02, .018, .016), M('#e89a72'))
        for s in (-1, 1): ball((h[0] + .172, s * .078, h[2] + .005), (.022, .026, .042), M(INK, .25, .8)); ball((h[0] + .19, s * .07, h[2] + .022), .0095, G('#ffffff', 1.2)); ball((h[0] + .165, s * .11, h[2] - .055), (.02, .03, .018), M('#f59a86')); lim((h[0] + .185, s * .045, h[2] + .07), (h[0] + .165, s * .115, h[2] + .078), .009, .007, M(H_['hair']))
        hm = M(H_['hair'], .6); ball((h[0] - .035, 0, h[2] + .045), (.215, .218, .19), hm)
        if who == 'ember':      # a red hood with a soft point, a fringe of auburn hair under it
            hd = M(H_['cape'], .85); [line([(h[0] + .06, y * .8, h[2] + .2), (h[0] + .165, y, h[2] + .13), (h[0] + .185 - abs(y) * .25, y * 1.35, h[2] + .055)], .05, .014, hm) for y in (-.13, -.07, -.01, .05, .11)]; ball((h[0] - .055, 0, h[2] + .03), (.235, .25, .24), hd); line([(h[0] - .16, 0, h[2] + .14), (h[0] - .27, .01, h[2] + .2), (h[0] - .4, .02 * math.sin(a), h[2] + .14)], .15, .025, hd)
            ringp = [(h[0] + .075 - .06 * math.cos(b), math.sin(b) * .215, h[2] + .005 + math.cos(b) * .225) for b in np.linspace(0, TAU, 25)]; [lim(ringp[q], ringp[q + 1], .034, .034, hd) for q in range(24)]; [line([(h[0] + .12, s * .165, h[2] - .02), (h[0] + .11, s * .19, h[2] - .14), (h[0] + .13, s * .15, h[2] - .22)], .04, .014, hm) for s in (-1, 1)]
        if who == 'storm':       # a wide brimmed wizard's hat, its tip bent back
            hat = M(H_['cape']); lat([(.33, 0), (.345, .012), (.33, .026), (.2, .045), (.19, .06), (.13, .2), (.001, .205)], hat, (h[0] - .02, 0, h[2] + .1), R=rot(0, -.12)); line([(h[0] - .04, 0, h[2] + .26), (h[0] - .09, 0, h[2] + .42), (h[0] - .2, .02, h[2] + .53), (h[0] - .33, .03 + .02 * math.sin(a), h[2] + .52)], .125, .02, hat); lat([(.197, 0), (.207, .02), (.19, .045)], M(H_['trim'], .35, .7), (h[0] - .025, 0, h[2] + .145), R=rot(0, -.12)); ball((h[0] + .165, 0, h[2] + .19), (.025, .04, .04), G('#7fe0ff', 1.6)); [line([(h[0] + .06, s * .18, h[2] + .04), (h[0] + .03, s * .215, h[2] - .1), (h[0] + .04, s * .2, h[2] - .22)], .045, .015, hm) for s in (-1, 1)]
        if who == 'moon':        # a long braid and a silver circlet with a crescent
            line([(h[0] - .2, 0, h[2] + .05), (h[0] - .29, .02, h[2] - .12), (h[0] - .33 - .06 * amp, .03 * math.sin(a), h[2] - .32), (h[0] - .34 - .12 * amp, .05 * math.sin(a), h[2] - .5)], .085, .03, hm); lat([(.207, 0), (.217, .013), (.207, .026)], M('#e8ecff', .25, .9), (h[0] - .02, 0, h[2] + .1), R=rot(0, .1)); [lim((h[0] + .2 + .008 * i, (i - 3) * .019, h[2] + .115 + .013 * abs(i - 3) ** 1.35), (h[0] + .2, (i - 2) * .019, h[2] + .115 + .013 * abs(i - 2) ** 1.35), .012, .012, G('#e6dcff', 1.5)) for i in range(6)]; [lim((h[0] + .13, s * .12, h[2] + .14), (h[0] + .1, s * .2, h[2] - .1), .04, .012, hm) for s in (-1, 1)]
        for s in (-1, 1):
            sh = (X * .6, s * .155, .73 + B)
            if s < 0: ha = (.2 + X * .5, -.23, .62 + B + (.1 if mode == 'cast' else 0)); el = (.05, -.25, .58 + B)
            else: q = -math.sin(a) * .16 * amp; ha = (q + .1, .24, .5 + B); el = (q * .5 - .02, .24, .58 + B)
            if mode == 'cast' and s > 0: ha = (.27, .2, .84 + B); el = (.12, .25, .7 + B)
            lim(sh, el, .062, .058, M(H_['coat'])); lim(el, ha, .055, .062, M(H_['coat'])); lat([(.06, 0), (.07, .02), (.06, .04)], M(H_['trim'], .4, .6), (ha[0] - .02, ha[1], ha[2] - .02)); ball(ha, .055, M(SKIN))
        st = (.24 + X * .5, -.24); z0, z1 = .12 + B, 1.22 + B; tilt = .1
        lim((st[0] - .05, st[1], z0), (st[0] + .08, st[1], z1), .021, .019, M('#7a4a28'))
        t = (st[0] + .08, st[1], z1)
        if who == 'ember':      # the lantern hangs from a crook
            line([t, (t[0] + .02, t[1], t[2] + .1), (t[0] + .1, t[1], t[2] + .14), (t[0] + .17, t[1], t[2] + .09)], .019, .014, M(H_['trim'], .35, .7)); c = (t[0] + .17, t[1], t[2] - .04 + .01 * math.sin(a * 2)); ball(c, (.075, .075, .085), G('#ffc04a', 2.6)); [lim((c[0] + math.cos(j * TAU / 4) * .083, c[1] + math.sin(j * TAU / 4) * .083, c[2] - .08), (c[0] + math.cos(j * TAU / 4) * .083, c[1] + math.sin(j * TAU / 4) * .083, c[2] + .07), .01, .01, M(H_['trim'], .35, .7)) for j in range(4)]; lat([(.1, 0), (.1, .015), (.03, .06), (.001, .07)], M(H_['trim'], .35, .7), (c[0], c[1], c[2] + .07)); lat([(.001, 0), (.09, 0), (.09, .02), (.001, .02)], M(H_['trim'], .35, .7), (c[0], c[1], c[2] - .1))
        if who == 'storm': ball((t[0], t[1], t[2] + .1), .085, G('#8fe6ff', 2.4)); [line([(t[0], t[1] + s * .02, t[2] - .02), (t[0], t[1] + s * .11, t[2] + .05), (t[0], t[1] + s * .1, t[2] + .17), (t[0], t[1] + s * .03, t[2] + .23)], .022, .008, M(H_['trim'], .35, .7)) for s in (-1, 1)]
        if who == 'moon': [lim((t[0], t[1] + math.cos(b) * .13, t[2] + .13 + math.sin(b) * .13), (t[0], t[1] + math.cos(b + .33) * .13, t[2] + .13 + math.sin(b + .33) * .13), .012 + .028 * math.sin((b + 3.6) / 4.6 * math.pi) ** 2, .012 + .028 * math.sin((b + .33 + 3.6) / 4.6 * math.pi) ** 2, G('#e6dcff', 1.7)) for b in np.linspace(-3.6, .7, 13)]
    return pose
# ---------- the ones that come with the dark ----------
def hoodling(k, mode, n, cl='#6d48bd', cl2='#4a2d92', ey='#ffe36a'):
    a = k * TAU; bob = .05 * abs(math.sin(a)); r = .1 * math.sin(a)
    for s in (-1, 1): sw = math.sin(a) * s * .17; ball((sw + .03, s * .1, .06 + max(0, math.cos(a) * s) * .09), (.1, .065, .055), M('#3a2a5a'))
    robe([(.285, .085), (.262, .2), (.215, .36), (.165, .44), (.18, .52), (.12, .63), (.001, .66)], M(cl, .9), (0, 0, bob), rot(0, .1), 8, .13, a, rag=.035); robe([(.26, .07), (.24, .2), (.2, .34), (.16, .42)], M(cl2), (0, 0, bob), rot(0, .1), 11, .1, a + 1, rag=.03); [lim((math.cos(j * TAU / 14) * .178 + .04, math.sin(j * TAU / 14) * .178, .445 + bob), (math.cos((j + 1) * TAU / 14) * .178 + .04, math.sin((j + 1) * TAU / 14) * .178, .445 + bob), .02, .02, M('#c8a468', .9, .2, 0, 'wood')) for j in range(14)]; line([(.2, .06, .44 + bob), (.25, .07, .36 + bob), (.24 + .02 * math.sin(a), .08, .27 + bob)], .016, .02, M('#c8a468', .9, .2, 0, 'wood')); h = (.1, 0, .74 + bob)
    ball(h, (.25, .245, .235), M(cl, .9)); robe([(.29, -.2), (.27, -.12), (.2, .0)], M(cl2), (h[0] - .05, 0, h[2]), rot(0, .12), 10, .1, a + 2, rag=.02); line([(h[0] - .1, 0, h[2] + .14), (h[0] - .24, .01, h[2] + .25), (h[0] - .4, .03 * math.sin(a), h[2] + .22)], .16, .02, M(cl, .9)); lat([(.165, 0), (.2, .02), (.21, .05), (.19, .09)], M(cl2), (h[0] + .2, 0, h[2] - .02), R=rot(0, -math.pi / 2 + .15)); ball((h[0] + .1, 0, h[2] - .02), (.17, .172, .165), M('#150d22', 1, 0)); [ball((h[0] + .262, s * .068, h[2] + .0), (.016, .034, .044), G(ey, 2.4), rot(s * .35)) for s in (-1, 1)]
    for s in (-1, 1): sh = (.05, s * .19, .5 + bob); ha = (.24 + (.08 * math.sin(a) * s), s * .22, .42 + bob); lim(sh, ha, .07, .075, M(cl)); ball(ha, .055, M('#3a2a5a'))
    ha = (.24 - .08 * math.sin(a), -.22, .42 + bob); lim((ha[0] - .03, ha[1], ha[2] - .1), (ha[0] + .14, ha[1] - .03, ha[2] + .27), .025, .06, M('#8a6038', n=9)); [ball((ha[0] + .14 + math.cos(j) * .055, ha[1] - .03 + math.sin(j) * .055, ha[2] + .24), .022, M('#d8dbe8', .3, .8)) for j in (0, 1.6, 3.1, 4.7)]
def thornhound(k, mode, n, c='#2f8f8a', c2='#1f6068', ey='#ff8a3a', gl=None):
    a = k * TAU; bob = .05 * math.sin(a); pit = .1 * math.cos(a); m = gl or M(c); m2 = gl or M(c2)
    for sx, ph in ((.2, 0), (-.24, math.pi * .85)):
        for s in (-1, 1): q = math.sin(a + ph + s * .35); up = max(0, math.cos(a + ph + s * .35)) * .1; lim((sx, s * .1, .36 + bob), (sx + q * .12 - .03, s * .11, .2 + up * .5), .068, .045, m); lim((sx + q * .12 - .03, s * .11, .2 + up * .5), (sx + q * .24, s * .11, .05 + up), .042, .035, m2); ball((sx + q * .24 + .03, s * .11, .04 + up), (.06, .045, .035), m2)
    ball((.16, 0, .43 + bob + pit * .4), (.21, .165, .17), m); ball((-.12, 0, .42 + bob - pit * .2), (.24, .14, .145), m); h = (.44, 0, .6 + bob + pit * .5); lim((.24, 0, .48 + bob), h, .12, .12, m); ball(h, (.155, .14, .13), m); lim((h[0] + .08, 0, h[2] - .02), (h[0] + .25, 0, h[2] - .055), .082, .055, m); ball((h[0] + .3, 0, h[2] - .035), (.03, .035, .026), gl or M(INK, .3, .7))
    [ball((h[0] + .105, s * .083, h[2] + .045), (.02, .028, .034), G(ey, 2.6)) for s in (-1, 1)]; [line([(h[0] - .04, s * .08, h[2] + .08), (h[0] - .1, s * .12, h[2] + .24), (h[0] - .19, s * .13, h[2] + .32)], .055, .008, m2) for s in (-1, 1)]
    if not gl: [lim((.2 - i * .105, 0, .57 + bob - abs(i - 1) * .02), (.11 - i * .105, 0, .74 + bob - .02 * i), .042, .004, M('#c8f0c0', .4, .5)) for i in range(5)]
    if not gl: tufts((.24, 0, .5 + bob), (.17, .15, .16), m, 70, 3, .13, (-1, 0, -.35), (0, 0, 1)); tufts((-.12, 0, .43 + bob - pit * .2), (.24, .14, .145), m, 60, 4, .09, (-1, 0, -.3)); tufts((h[0] - .05, 0, h[2] - .05), (.13, .13, .13), m2, 34, 6, .1, (-1, 0, -.6)); [tufts((sx, s * .1, .33 + bob), (.075, .07, .09), m2, 12, 7 + s, .07, (-.4, 0, -1)) for sx in (.2, -.24) for s in (-1, 1)]; tufts((-.6, .06 * math.sin(a), .56 + bob), (.1, .05, .06), m2, 34, 9, .14, (-1, .1 * math.sin(a), .5))
    line([(-.32, 0, .45 + bob), (-.48, .03 * math.sin(a), .54 + bob), (-.62, .07 * math.sin(a), .56 + bob - .05 * math.sin(a)), (-.74, .1 * math.sin(a), .66 + bob)], .07 if gl else .055, .1 if gl else .015, m2)
    if gl: line([(-.7, .09 * math.sin(a), .62 + bob), (-.84, .1 * math.sin(a), .74 + bob)], .09, .01, gl)
def gloomcap(k, mode, n):
    a = k * TAU; w = .13 * math.sin(a); bob = .04 * abs(math.sin(a)); R = rot(w, .04)
    for s in (-1, 1): ball((math.sin(a) * s * .14 + .02, s * .1, .06 + max(0, math.cos(a) * s) * .07), (.09, .07, .055), M('#b89a78'))
    T = lambda p: tuple(R @ np.array(p) + [0, 0, bob]); lat([(.13, .1), (.17, .16), (.175, .3), (.14, .44), (.12, .55), (.001, .56)], M('#f0dfc2', n=6), (0, 0, bob), R=R)
    Rc = rot(w, -.3); dz = .06; lat([(.1, .47), (.31, .5), (.345, .54), (.33, .62), (.25, .75), (.13, .83), (.001, .85)], M('#1f8fa8', .5, .4), (.06, 0, bob + dz), R=Rc, n=36); lat([(.11, .465), (.31, .495), (.32, .505), (.11, .49)], M('#8fe8d8'), (.06, 0, bob + dz), R=Rc); Tc = lambda p: tuple(Rc @ np.array(p) + [.06, 0, bob + dz])
    for t, z, q, r in ((.3, .74, .235, .07), (1.6, .7, .3, .055), (2.7, .77, .2, .06), (4., .69, .31, .07), (5.2, .75, .24, .05), (0, .87, 0, .055)): ball(Tc((math.cos(t) * q * .86, math.sin(t) * q * .86, z - .015)), (r, r, r * .55), G('#8ffff0', 1.5))
    [ball(T((.165, s * .065, .33)), (.02, .034, .055), M(INK, .3, .7)) for s in (-1, 1)]; [ball(T((.182, s * .058, .345)), .01, G('#ffffff', 1.5)) for s in (-1, 1)]; ball(T((.172, 0, .25)), (.012, .035, .018 if mode != 'atk' else .04), M('#7a4a4a')); [lim(T((.02, s * .16, .34)), T((.1, s * .24, .24 + s * w)), .04, .045, M('#f0dfc2')) for s in (-1, 1)]
STONE = lambda: M('#8f98a8', .95, .1, 5)
def rockm(c, r, m, sd, R=None): r_ = np.random.default_rng(sd); d = r_.standard_normal((16, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; v = BI * np.minimum(1, (.86 / np.maximum(.05, BI @ d.T)).min(1))[:, None]; v = v * r; t = v; v = v @ R.T if R is not None else v; put(mesh('r', v + np.array(c), BF, m, True, {'tx': t + sd * .37}))
def brute(k, mode, n):
    a = k * TAU; bob = .05 * abs(math.sin(a)); w = .07 * math.sin(a); m = STONE(); g = M('#6fae4a', 1, .1, 14); gl = G('#ffc45a', 2.2)
    for s in (-1, 1): sw = math.sin(a) * s * .18; rockm((sw, s * .2, .15 + max(0, math.cos(a) * s) * .1), (.17, .14, .17), m, 3 + s)
    R = rot(w, .16); T = lambda p: tuple(R @ np.array(p) + [0, 0, bob]); rockm(T((0, 0, .62)), (.36, .42, .4), m, 11, R); rockm(T((-.06, 0, .9)), (.34, .46, .24), m, 12, R)
    r_ = np.random.default_rng(5)
    for i in range(34): t, q = r_.uniform(0, 6.28), r_.uniform(0, 1) ** .5; ball(T((-.08 + math.cos(t) * q * .28, math.sin(t) * q * .38, 1.1 - q * q * .1)), (.085, .085, .045), g)
    for i in range(26): t = r_.uniform(0, 6.28); d_ = np.array([math.cos(t) * .36, math.sin(t) * .44, r_.uniform(.45, .95)]); rockm(T(d_), r_.uniform(.05, .1), m, 60 + i, R)
    for i in range(44): t, q = r_.uniform(0, 6.28), r_.uniform(0, 1) ** .5; p = np.array(T((-.08 + math.cos(t) * q * .27, math.sin(t) * q * .37, 1.13 - q * q * .1))); lim(p, p + r_.normal(0, .035, 3) + [0, 0, r_.uniform(.08, .16)], .012, .002, M('#8cbf4a'), False)
    for s in (-1, 1): rockm(T((-.02, s * .46, .98)), (.17, .15, .09), m, 81 + s, R)
    rockm(T((.3, 0, .93)), (.17, .19, .16), m, 21, R); [ball(T((.445, s * .07, .95)), (.03, .036, .028), gl) for s in (-1, 1)]; ball(T((.375, 0, .6)), (.03, .05, .08), gl); [ball(T((.36, s * .1, .62)), (.03, .03, .045), gl) for s in (-1, 1)]
    for s in (-1, 1): q = -math.sin(a) * s * .2; up = .5 if mode == 'atk' else 0; rockm(T((.02, s * .5, .82 + up * .5)), (.16, .15, .17), m, 31 + s); rockm(T((q + .1, s * .57, .5 + up * 1.2)), (.14, .13, .19), m, 33 + s); rockm(T((q + .16, s * .57, .25 + up * 1.9)), (.18, .17, .16), m, 35 + s)
def cinderling(k, mode, n):
    a = k * TAU; bob = .07 * abs(math.sin(a)); R = rot(.12 * math.sin(a), .1); T = lambda p: tuple(R @ np.array(p) + [0, 0, bob]); hot = 1 if mode != 'atk' else 1.8
    for s in (-1, 1): ball((math.sin(a) * s * .15 + .03, s * .11, .06 + max(0, math.cos(a) * s) * .1), (.09, .065, .055), M('#3a2220')); lim((0, s * .1, .2 + bob), (math.sin(a) * s * .15, s * .11, .09 + max(0, math.cos(a) * s) * .1), .035, .035, M('#3a2220'))
    for j in range(10): t = j * TAU / 10; ball(T((math.cos(t) * .125, math.sin(t) * .125, .4)), (.155, .12, .225), M('#e0692a' if mode != 'atk' else '#ff8a3a', .6, .3), rot(0, 0, t))
    [ball(T((.262, s * .095, .45)), (.03, .05, .055), G('#fff0a0', 2.6 * hot)) for s in (-1, 1)]; [ball(T((.262 - abs(y) * .25, y, .3 + abs(y) * .45 + (.03 if j % 2 else 0))), (.03, .034, .03), G('#ffd860', 2.4 * hot)) for j, y in enumerate((-.13, -.09, -.045, 0, .045, .09, .13))]
    lim(T((0, 0, .58)), T((-.05, .02, .72)), .04, .03, M('#5a7a2a')); f = .03 * math.sin(a * 2); [ball(T((-.05 + dx + f * q, .02, z)), (r, r, r * 1.5), G(c_, 2.4)) for dx, z, r, c_, q in ((0, .8, .09, '#ff8a2a', 0), (-.02, .9, .06, '#ffb83a', 1), (-.04, .99, .03, '#ffe88a', 2))]
def moth(k, mode, n):
    a = k * TAU; fl = math.sin(a); z = .72 + .05 * math.cos(a); m = M('#e8d8f0', .95, .1, 14); W1, W2 = M('#b86ad8', .9), M('#7a3fb0', .9)
    tufts((.1, 0, z), (.12, .1, .1), m, 80, 5, .075, (-1, 0, .1), None, .016); ball((.08, 0, z), (.13, .1, .1), m); ball((-.12, 0, z - .03), (.17, .085, .085), M('#8a68a8', .9, .1, 16)); ball((.24, 0, z + .04), (.1, .095, .09), m); [ball((.3, s * .065, z + .055), (.035, .04, .045), G('#7affd8', 2.)) for s in (-1, 1)]; [line([(.28, s * .03, z + .12), (.38, s * .1, z + .24), (.46, s * .19, z + .27)], .014, .02, M('#f4e6c8')) for s in (-1, 1)]
    for s in (-1, 1):
        up = .75 * fl + .25
        def wing(t0, t1, L, x0, mm, inner, dz, at):       # a fan of cloth from the shoulder; its edge swings in and out
            def fan(k_, lift): return lambda u, v: (lambda t, r: (x0 + r * math.sin(t), s * (.05 + r * math.cos(t) * math.cos(up)), z + .03 + dz + lift + r * math.cos(t) * math.sin(up)))(t0 + (t1 - t0) * (u * .94 + .03 if k_ < 1 else u), max(.02, v) * L * k_ * (.66 + .34 * math.sin(math.pi * u) ** .8) * (1 - .07 * abs(math.cos(u * math.pi * 3.5)) * v))
            cloth(fan(1, 0), 22, 9, mm, .01); cloth(fan(.8, .009), 20, 8, inner, .006); p = fan(1, .02)(at, .56); ball(p, (.085, .07, .016), M('#ffe9b0', .7), rot(s * up)); ball((p[0], p[1], p[2] + .008), (.045, .038, .016), M('#4a2470'), rot(s * up)); ball((p[0] + .012, p[1], p[2] + .02), .012, G('#ffffff', 1.4))
        wing(-.12, 1.02, .62, .02, W2, W1, 0, .52); wing(-1.05, -.05, .46, -.06, M('#5a2a8c', .9), M('#9a55d0', .9), -.02, .5)
def fox(k, mode, n): thornhound(k, mode, n, gl=G('#9ff4ff', .85), ey='#ffffff')
# ---------- the two great ones ----------
def stag(k, mode, n):       # Old Antler, the forest gone dark
    a = k * TAU; bob = .06 * abs(math.sin(a)); atk = k if mode == 'atk' else 0; bark = M('#7a5638', .95, .1, 7); moss = M('#4f9a52', 1, .1, 12); gl = G('#8affa0', 2.6)
    for s in (-1, 1): sw = math.sin(a) * s * .28 * (mode != 'atk'); lim((0, s * .24, .7 + bob), (sw * .6 + .06, s * .27, .4), .17, .13, bark); lim((sw * .6 + .06, s * .27, .4), (sw, s * .28, .1 + max(0, math.cos(a) * s) * .13), .12, .11, bark); [ball((sw + .1, s * .28 + d, .07 + max(0, math.cos(a) * s) * .13), (.13, .05, .06), bark) for d in (-.07, .05)]
    lat([(.52, .42), (.55, .47), (.46, .75), (.4, 1.), (.46, 1.3), (.42, 1.52), (.2, 1.66), (.001, 1.68)], moss, (0, 0, bob), (1, 1.1, 1), R=rot(0, .1)); r_ = np.random.default_rng(8)
    for i in range(150): t, z = r_.uniform(0, 6.28), r_.uniform(.42, 1.5); r = np.interp(z, [.42, .75, 1., 1.3, 1.52], [.55, .47, .41, .47, .43]); ball((math.cos(t) * r + z * .1, math.sin(t) * r * 1.1, z + bob), (.035, .1, .13), (moss, M('#2f7a5a', 1), M('#8cbf4a', 1))[i % 3], rot(0, .5, t))
    ball((.5, 0, 1.12 + bob), (.05, .1, .13), gl); h = (.38, 0, 1.86 + bob - atk * .1); lim((.12, 0, 1.55 + bob), h, .22, .2, bark); ball(h, (.24, .21, .23), bark); lim((h[0] + .1, 0, h[2] - .05), (h[0] + .42, 0, h[2] - .19), .16, .1, M('#a87e54', .9, .1, 8)); ball((h[0] + .5, 0, h[2] - .19), (.055, .08, .055), M(INK, .4, .6)); [ball((h[0] + .17, s * .145, h[2] + .06), (.045, .05, .06), gl) for s in (-1, 1)]; [ball((h[0] - .06, s * .28, h[2] + .04), (.06, .16, .07), bark, rot(s * .3)) for s in (-1, 1)]
    an = M('#eadfc0', .7, .3)
    for s in (-1, 1):
        P = [(h[0] - .02, s * .12, h[2] + .17), (h[0] - .1, s * .34, h[2] + .42), (h[0] - .12, s * .62, h[2] + .62), (h[0] - .02, s * .76, h[2] + .92), (h[0] + .06, s * .68, h[2] + 1.16)]; line(P, .065, .018, an); [line([P[i], (P[i][0] + .16, P[i][1] + s * dy, P[i][2] + .24), (P[i][0] + .2, P[i][1] + s * dy * .8, P[i][2] + .42)], .045, .01, an) for i, dy in ((1, -.08), (2, -.1), (3, .16))]; [ball((P[2][0], P[2][1] + s * .04, P[2][2] - .1 - j * .05), (.03, .03, .05), gl if j == 2 else moss) for j in range(3)]
        up = atk * 1.1; q = -math.sin(a) * s * .25 * (mode != 'atk'); sh = (.1, s * .5, 1.42 + bob); el = (.2 + q * .5, s * .74, 1.02 + bob + up * .8); ha = (.42 + q, s * .7, .68 + bob + up * 1.35); ball(sh, (.21, .2, .2), moss); lim(sh, el, .14, .11, bark); lim(el, ha, .11, .14, bark); [lim(ha, (ha[0] + .16, ha[1] + d, ha[2] - .1 + up * .1), .05, .015, bark) for d in (-.1, 0, .1)]
def queen(k, mode, n):      # the Eclipse herself: she does not walk
    a = k * TAU; bob = .3 + .05 * math.sin(a); atk = k if mode == 'atk' else 0; dr = M('#3a2470', .7, .3); dr2 = M('#6b3fc0', .6, .4); gold = M('#f0c050', .3, .8); hot = G('#ffb84a', 3.2)
    def skirt(u, v): t = u * TAU; r = .2 + .5 * v ** 1.25 + (.05 * math.sin(t * 7 + a) + .03 * math.sin(t * 3 - a)) * v; zz = 1.1 - .98 * v + (.13 * abs(math.sin(t * 5))) * (v > .97); return (math.cos(t) * r - .13 * v * v, math.sin(t) * r, zz + bob)
    cloth(skirt, 72, 16, dr); cloth(lambda u, v: tuple(np.array(skirt(u, v * .62)) * [1.07, 1.07, 1] + [.0, 0, .03]), 72, 12, dr2)
    for j in range(16): t = j * TAU / 16; p = skirt(j / 16, .93); ball((p[0] * 1.02, p[1] * 1.02, p[2]), .028, G('#ffd880', 1.6))
    lat([(.2, 1.06), (.17, 1.16), (.2, 1.32), (.23, 1.44), (.16, 1.54), (.07, 1.6), (.001, 1.6)], dr2, (0, 0, bob)); lat([(.2, 1.07), (.215, 1.1), (.195, 1.13)], gold, (0, 0, bob)); [lat([(.1, 0), (.3, .16), (.33, .25), (.29, .18), (.09, .03)], gold, (-.03, 0, 1.52 + bob), (1, 1, 1))]
    h = (.05, 0, 1.8 + bob); hair = M('#1a1030', .5, .5); ball((h[0] - .06, 0, h[2] + .02), (.235, .235, .235), hair); ball((h[0] + .03, 0, h[2] - .01), (.19, .185, .205), M('#f4e8ff', .5, .4)); [ball((h[0] + .2, s * .075, h[2] + .005), (.02, .042, .028), G('#ffb03a', 3), rot(s * -.35)) for s in (-1, 1)]; ball((h[0] + .215, 0, h[2] - .105), (.012, .03, .012), M('#8a2a5a'))
    [line([(h[0] - .12, s * .15, h[2] + .02), (h[0] - .24, s * .24, h[2] - .3), (h[0] - .3, s * (.24 + .03 * math.sin(a)), h[2] - .7), (h[0] - .34, s * .3, h[2] - 1.)], .13, .02, hair) for s in (-1, 1)]; line([(h[0] - .2, 0, h[2]), (h[0] - .33, 0, h[2] - .4), (h[0] - .4, .05 * math.sin(a), h[2] - .95)], .17, .03, hair)
    for j in range(7): t = (j - 3) * .5; lim((h[0] - .02 + .19 * math.cos(t), .21 * math.sin(t), h[2] + .13), (h[0] - .02 + .25 * math.cos(t), .28 * math.sin(t), h[2] + .4 - .05 * abs(j - 3)), .035, .006, gold)
    Rr = .62; c = (h[0] - .3, 0, h[2] + .1); [lim((c[0], c[1] + math.cos(b) * Rr, c[2] + math.sin(b) * Rr), (c[0], c[1] + math.cos(b + .1) * Rr, c[2] + math.sin(b + .1) * Rr), .03, .03, hot) for b in np.arange(0, TAU, .1)]; [lim((c[0], c[1] + math.cos(b) * (Rr + .06), c[2] + math.sin(b) * (Rr + .06)), (c[0], c[1] + math.cos(b) * (Rr + L), c[2] + math.sin(b) * (Rr + L)), .025, .004, hot) for b, L in ((i * TAU / 24 + a * .0, .3 if i % 2 else .18) for i in range(24))]; put(mesh('disc', *lathe([(.001, 0), (Rr, 0), (Rr, .01), (.001, .01)], 48), M('#0d0618', .6, .3), True), Matrix.Translation(c) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
    for s in (-1, 1): up = atk; sh = (0, s * .22, 1.46 + bob); el = (.12, s * .42, 1.22 + bob + up * .3); ha = (.32, s * .5, 1.32 + bob + .06 * math.sin(a) + up * .55); lim(sh, el, .075, .08, dr2); lim(el, ha, .08, .13, dr2); ball((ha[0] + .06, ha[1], ha[2] + .03), .06, M('#f4e8ff', .5, .4)); ball((ha[0] + .12, ha[1], ha[2] + .17), .07 + .05 * up, hot)
def king(k, mode, n):       # the Marsh King: a toad as big as a hut, a crown of reeds and gold. walk: he waddles; then three pictures with the mouth open wider and wider, crouching, flying, landing
    a = k * TAU; e = round(k * 6) if mode == 'atk' else 0; mouth = {1: .35, 2: .8, 3: 1.}.get(e, 0); crouch = {4: 1, 6: .75}.get(e, 0); fly = e == 5; puff = .05 * math.sin(a) if not e else (.1 if e < 4 else 0); bob = .05 * abs(math.sin(a)) * (not e) - .16 * crouch + (.62 if fly else 0); sq = 1 + .12 * crouch - (.1 if fly else 0)
    skin = M('#3f8f5a', .55, .5, 6); dark = M('#2a6a4c', .6, .4, 6); belly = M('#d9dc8a', .7, .3); wart = M('#7fd07a', .5, .5); gold = M('#f0c050', .3, .8); glo = G('#b8ff6a', 2.2); pink = M('#c8506a', .5, .5)
    B = lambda x, y, z: (x, y, z + bob); ball(B(-.12, 0, .74), (.86, .9 * sq, .66 / sq), skin); ball(B(.18, 0, .6), (.72, .78 * sq, .5), belly); ball(B(.5, 0, .5 - .02 * crouch), (.42 + puff, .56 + puff, .34 + puff), belly)
    hz = 1.12; ball(B(.38, 0, hz), (.6, .74 * sq, .36), skin); jaw = .3 * mouth                       # the head, and the mouth: a wide smile, or a deep hole
    if mouth: ball(B(.62, 0, hz - .2 - jaw * .3), (.42, .6, .1 + jaw * .75), M('#4a1428', .8, .2)); ball(B(.6, 0, hz - .3 - jaw), (.44, .62, .13), skin); ball(B(.72, 0, hz - .24 - jaw * .8), (.26, .3, .08), pink); ball(B(.95, 0, hz - .2 - jaw * .5), (.1 * mouth, .12 * mouth, .09 * mouth), glo)
    else: line([B(.7 + .26 * math.cos(t), .62 * math.sin(t), hz - .1 + .1 * abs(math.sin(t)) ** 2) for t in np.linspace(-1.35, 1.35, 17)], .022, .022, M('#173a2a', .8))
    for s in (-1, 1):
        ball(B(.42, s * .42, hz + .32), (.23, .22, .23), skin); ball(B(.53, s * .45, hz + .35), (.16, .17, .17), M('#ffd84a', .25, .9)); ball(B(.66, s * .47, hz + .36), (.05, .055, .13), M(INK, .3, .8)); ball(B(.68, s * .43, hz + .42), .028, G('#ffffff', 1.4)); ball(B(.95, s * .1, hz + .06), (.022, .025, .018), M(INK, .8))
        st = math.sin(a) * s * .16 * (not e); lf = max(0, math.cos(a) * s) * .1 * (not e)
        if fly: lim(B(-.5, s * .6, .6), (-.95, s * .72, .34 + bob), .24, .16, dark); lim((-.95, s * .72, .34 + bob), (-1.3, s * .8, .34 + bob), .14, .1, dark); [lim((-1.3, s * .8, .34 + bob), (-1.52, s * .8 + d, .3 + bob), .06, .04, dark) for d in (-.16, 0, .16)]; lim(B(.35, s * .66, .5), B(.72, s * .88, .3), .15, .12, dark); [lim(B(.72, s * .88, .3), B(.95, s * .88 + d, .22), .05, .035, dark) for d in (-.12, 0, .12)]
        else: ball((-.42 + st, s * .82, .4 + lf + bob * .5), (.42, .27, .34), dark); lim((-.3 + st, s * .92, .2 + lf), (.12 + st, s * 1.02, .09 + lf), .13, .1, dark); [lim((.12 + st, s * 1.02, .09 + lf), (.38 + st, s * 1.02 + d, .05 + lf), .055, .04, dark) for d in (-.15, 0, .15)]; lim(B(.3, s * .62, .55), (.55 - st, s * .74, .12), .15, .12, dark); [lim((.55 - st, s * .74, .1), (.78 - st, s * .74 + d, .05), .05, .035, dark) for d in (-.12, 0, .12)]
    r_ = np.random.default_rng(5)
    for i in range(34):
        t, z = r_.uniform(.9, TAU - .9), r_.uniform(.15, 1.1); c = (math.cos(t) * math.cos(z) * .85 - .12, math.sin(t) * math.cos(z) * .89 * sq, .74 + math.sin(z) * .65 / sq); ball(B(*c), r_.uniform(.035, .085), wart if i % 5 else glo)
    for s, x, y, h_ in ((1, -.55, .2, .5), (-1, -.6, -.25, .62), (1, -.75, .02, .42)): line([B(x, y, 1.2), B(x - .06, y + s * .05, 1.2 + h_ * .6), B(x - .14 - .03 * math.sin(a), y + s * .1, 1.2 + h_)], .025, .014, M('#6a8a3a', .8)); lim(B(x - .14 - .03 * math.sin(a), y + s * .1, 1.2 + h_), B(x - .17 - .03 * math.sin(a), y + s * .12, 1.36 + h_), .05, .045, M('#7a4a2a', .9))
    lat([(.3, 0), (.33, .03), (.31, .13), (.29, .14), (.28, .02)], gold, B(.2, 0, hz + .33), R=rot(0, .1)); [lim(B(.22 + .3 * math.cos(t), .3 * math.sin(t), hz + .44), B(.24 + .36 * math.cos(t), .36 * math.sin(t), hz + .72 - .05 * (j % 2)), .06, .012, gold) for j, t in ((j, j * TAU / 7) for j in range(7))]; [ball(B(.22 + .33 * math.cos(t), .33 * math.sin(t), hz + .43), .045, glo) for t in (j * TAU / 7 + .45 for j in range(7))]
CAST = {'hoodling': (hoodling, 1.15, 1.4, 1.07, 112, 8, 'walk', 0), 'hound': (thornhound, 1.8, 1.65, 1.05, 112, 8, 'walk', 0), 'gloomcap': (gloomcap, 1.05, 1.15, .84, 112, 8, 'walk', 1), 'brute': (brute, 1.75, 1.75, 1.2, 112, 8, 'walk', 0), 'cinder': (cinderling, 1., 1.2, .9, 112, 8, 'walk', 1), 'moth': (moth, 1.8, 1.9, 1.36, 112, 8, 'walk', 0), 'fox': (fox, 2., 1.75, 1.1, 100, 8, 'walk', 0), 'king': (king, 3.7, 3.2, 2.35, 92, 8, 'walk', 6), 'stag': (stag, 2.7, 3.3, 2.7, 104, 8, 'walk', 3), 'queen': (queen, 2.4, 3.1, 2.65, 104, 6, 'walk', 3)}
DIRS = (-90, -45, 0, 45, 90)
def outline(im, r=1.35, col=(14, 9, 22)):
    a = np.asarray(im).astype(float) / 255; al = a[..., 3]; big = np.clip(1.35 - nd.distance_transform_edt(al < .5) / r * .85, 0, 1) * (al < .999); big = np.maximum(nd.gaussian_filter(big, .45), al); o = np.zeros_like(a); c = np.array(col) / 255; o[..., 3] = big
    o[..., :3] = np.where(big[..., None] > 0, (a[..., :3] * al[..., None] + c * (big - al)[..., None]) / np.maximum(big, 1e-4)[..., None], 0); return Image.fromarray((np.clip(o, 0, 1) * 255).astype('uint8'))
def sheet(name, spp=int(os.environ.get('VR_SPP', 40)), scale=1.):
    fn, cw, ch, fy, ppt, nw, _, extra = CAST[name]; ppt = round(ppt * (1.3 if ppt == 112 else 1.12)); cols = nw + extra; rows = 5; bpy.data.batch_remove(list(COL.objects)); hero_ = name in HERO
    def sun(e, col, d, ang=2.): s = bpy.data.lights.new('sun', 'SUN'); s.energy = e; s.angle = math.radians(ang); s.color = col; o = bpy.data.objects.new('sun', s); COL.objects.link(o); o.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
    sun(3.9, (1, .93, .82), (-1, -1., 1.5), 3); sun(3.4, (.5, .72, 1), (1., 1.35, .75), 5); wl_.node_tree.nodes['Background'].inputs[1].default_value = .5; view = Vector((0, -CE, SE))
    for r in range(rows):
        for c in range(cols):
            seen = set(COL.objects); mode = 'walk'; k = c / nw
            if c >= nw: e = c - nw; mode = ('idle' if e == 0 else 'cast') if hero_ else 'atk'; k = 0 if hero_ else (e + 1) / extra
            fn(k, mode, nw); M_ = Matrix.Translation(Vector(W3((c + .5) * cw, r * ch + fy, 0)) + view * (((c * 2 + r * 3) % 7) * 6 - 18)) @ Matrix.Rotation(math.radians(DIRS[r]), 4, 'Z') @ (Matrix.Diagonal((1.04, 1.38, 1.1, 1)) if name in ('hound', 'fox') else Matrix())
            for o in list(COL.objects):
                if o not in seen: o.matrix_world = M_ @ o.matrix_world
    W, H_ = cols * cw, rows * ch; cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; cam.clip_end = 400; co.rotation_euler = (math.pi / 2 - EL, 0, 0); co.location = Vector(W3(W / 2, H_ / 2, 0)) + view * 120
    r = sc.render; r.resolution_x, r.resolution_y = round(W * ppt), round(H_ * ppt); cam.ortho_scale = max(W, H_); r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 3; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .04; r.threads_mode = 'FIXED'; r.threads = 4; r.film_transparent = True
    sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = os.path.join(WORK_, 'c_' + name + '.png'); bpy.ops.render.render(write_still=True)
    im = Image.open(r.filepath).convert('RGBA'); im = im if name == 'fox' else outline(im); im.save(os.path.join(OUTD, 'c_' + name + '.webp'), quality=92, method=5); p = os.path.join(OUTD, '..', 'cast.json'); d = json.load(open(p)) if os.path.exists(p) else {}; d[name] = dict(cols=cols, walk=nw, w=cw, h=ch, fy=fy, ppt=ppt); json.dump(d, open(p, 'w'), sort_keys=True); print('sheet', name, im.size, flush=True)
def trial(out, ppt=300, spp=40):
    L = [('hoodling', -45), ('hound', 0), ('gloomcap', -45), ('brute', -45), ('cinder', -45), ('moth', -90)]; bpy.data.batch_remove(list(COL.objects)); view = Vector((0, -CE, SE))
    def sun(e, col, d, ang): q = bpy.data.lights.new('sun', 'SUN'); q.energy = e; q.angle = math.radians(ang); q.color = col; o = bpy.data.objects.new('sun', q); COL.objects.link(o); o.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
    sun(3.9, (1, .93, .82), (-1, -1., 1.5), 3); sun(3.4, (.5, .72, 1), (1., 1.35, .75), 5); wl_.node_tree.nodes['Background'].inputs[1].default_value = .5
    for i, (n, a) in enumerate(L):
        seen = set(COL.objects); CAST[n][0](.1, 'walk', 8); M_ = Matrix.Translation(Vector(W3((i % 3 + .5) * 1.8, i // 3 * 1.8 + 1.35, 0))) @ Matrix.Rotation(math.radians(a), 4, 'Z')
        for o in list(COL.objects):
            if o not in seen: o.matrix_world = M_ @ o.matrix_world
    W, H_ = 5.4, 3.6; cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; cam.clip_end = 400; co.rotation_euler = (math.pi / 2 - EL, 0, 0); co.location = Vector(W3(W / 2, H_ / 2, 0)) + view * 120
    r = sc.render; r.resolution_x, r.resolution_y = round(W * ppt), round(H_ * ppt); cam.ortho_scale = W; r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 4; r.threads_mode = 'FIXED'; r.threads = 4; r.film_transparent = True; sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = out; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    if ARGS[:1] == ['trial']: trial(ARGS[1])
    else:
        for n in ARGS or CAST: sheet(n)
