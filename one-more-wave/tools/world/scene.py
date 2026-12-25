"""Step 2: build the land in Blender (pip install bpy) and render it.
   usage: python tools/world/scene.py <work dir> <pixels per tile> <samples> [x0 y0 x1 y1 crop in tiles]
   A tile is square on the finished picture and `lift` raises a spot by exactly that many tiles, whatever the camera angle."""
import bpy, sys, os, json, math
import numpy as np
from scipy import ndimage as nd
from mathutils import Matrix, Vector
WORK, PPT, SPP = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); CROP = [float(v) for v in sys.argv[4:8]]
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, '..', '..', 'src', 'painted')
D = json.load(open(os.path.join(HERE, 'citadel.json'))); K = json.load(open(os.path.join(WORK, 'kinds.json')))
Z = np.load(os.path.join(WORK, 'citadel.npz')); H, steep, dRoad, dRiver, road, river, rh = [Z[k] for k in ('H', 'steep', 'dRoad', 'dRiver', 'road', 'river', 'rh')]; X0, Y0, RES = float(Z['x0']), float(Z['y0']), int(Z['res'])
VIEW = (-3.7, -3.1, 34.7, 17.9)                       # the picture, in tile-centre coordinates (also in src/art-world3d.js)
EL = math.radians(52); SE, CE = math.sin(EL), math.cos(EL)
rng = np.random.default_rng(11)
W3 = lambda x, y, l: (x, -y / SE, l / CE)              # game tile + lift -> Blender
at = lambda A, x, y: nd.map_coordinates(A, [np.atleast_1d((np.asarray(y) - Y0) * RES), np.atleast_1d((np.asarray(x) - X0) * RES)], order=1, mode='nearest')
WATER = -.2

bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; COL = sc.collection
def mesh(name, v, f, mat=None, smooth=True, attrs=None):
    m = bpy.data.meshes.new(name); v = np.asarray(v, 'f4'); f = np.asarray(f, 'i4'); n = f.shape[1]
    m.vertices.add(len(v)); m.vertices.foreach_set('co', v.ravel()); m.loops.add(f.size); m.loops.foreach_set('vertex_index', f.ravel())
    m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', np.arange(0, f.size, n, dtype='i4')); m.polygons.foreach_set('use_smooth', np.full(len(f), smooth)); m.update(calc_edges=True)
    for k, a in (attrs or {}).items():
        a = np.asarray(a, 'f4')
        if a.ndim == 1: t = m.attributes.new(k, 'FLOAT', 'POINT'); t.data.foreach_set('value', a)
        else: t = m.attributes.new(k, 'FLOAT_COLOR', 'POINT'); t.data.foreach_set('color', np.c_[a, np.ones(len(a))].astype('f4').ravel())
    if mat: m.materials.append(mat)
    return m
def put(m, M=None): o = bpy.data.objects.new(m.name, m); COL.objects.link(o); o.matrix_world = M or Matrix(); return o

# ---------- a tiny shader language ----------
class Sh:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.t.nodes.new('ShaderNodeOutputMaterial')
    def n(s, kind, ins=None, out=0, **kw):
        q = s.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items(): setattr(q, k, v)
        for k, v in (ins or {}).items():
            i = q.inputs[k]
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
            else: i.default_value = v
        return q.outputs[out]
    def attr(s, k, out='Fac'): return s.n('Attribute', out=out, attribute_name=k)
    def math(s, op, a, b=0., c=0.): return s.n('Math', {0: a, 1: b, 2: c}, operation=op)
    def ramp(s, v, a, b, lo=0., hi=1.): return s.n('MapRange', {'Value': v, 'From Min': a, 'From Max': b, 'To Min': lo, 'To Max': hi}, interpolation_type='SMOOTHSTEP')
    def mix(s, f, a, b, mode='MIX'):
        q = s.t.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = mode
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q.outputs[2]
    def pos(s, scale=1.):                               # coordinates on the finished picture's ground: x, y in tiles
        p = s.n('NewGeometry', out='Position'); return s.n('VectorMath', {0: p, 1: (scale, SE * scale, CE * scale)}, operation='MULTIPLY')
    def noise(s, scale, detail=3., vec=None, rough=.55): return s.n('TexNoise', {'Vector': vec or s.pos(), 'Scale': scale, 'Detail': detail, 'Roughness': rough})
    def tex(s, name, size, vec=None): return s.n('TexImage', {'Vector': vec or s.pos(1 / size)}, image=bpy.data.images.load(os.path.join(ART, name + '.webp'), check_existing=True), interpolation='Cubic')
    def end(s, shader): s.t.links.new(shader, s.out.inputs[0]); return s.m
    def surf(s, col, rough=.9, bump=None, strength=.3, dist=.05, **kw):
        ins = {'Base Color': col, 'Roughness': rough, 'Specular IOR Level': kw.get('spec', .15)}
        if bump: ins['Normal'] = s.n('Bump', {'Height': bump, 'Strength': strength, 'Distance': dist})
        return s.end(s.n('BsdfPrincipled', ins))
C = lambda h: tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (1, 3, 5)) + (1,)

# ---------- ground ----------
g = Sh('ground'); grass = g.tex('m_meadow_ground', 7.0)
grass = g.mix(g.ramp(g.noise(.35, 2.), .42, .62, 0, .5), grass, g.mix(1., grass, C('#d2dc86'), 'MULTIPLY'))
grass = g.mix(g.ramp(g.noise(.23, 2., g.n('VectorMath', {0: g.pos(), 1: (40, 7, 0)}, operation='ADD')), .5, .7, 0, .6), grass, g.mix(1., grass, C('#7fa070'), 'MULTIPLY'))
grass = g.n('HueSaturation', {'Color': grass, 'Hue': .512, 'Saturation': .98, 'Value': 1.34})
d = g.attr('road'); wear = g.math('MULTIPLY', g.math('SUBTRACT', g.noise(1.5, 4., rough=.65), .5), .62); d2 = g.math('ADD', d, wear)
earth = g.mix(g.noise(3.2, 5.), C('#7a5630'), C('#b98d57')); earth = g.mix(g.ramp(g.noise(9., 2.), .62, .7, 0, .5), earth, C('#d6b27e'))
stone = g.n('HueSaturation', {'Color': g.tex('m_meadow_road', 2.7), 'Saturation': .8, 'Value': .86})
paved = g.mix(g.ramp(g.math('ADD', d2, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(2.6, 3.), .5), 1.15)), .04, .22, .8, 0), earth, stone)      # old paving shows through the dirt
trod = g.mix(g.ramp(d2, .42, .85, .55, 0), grass, g.mix(.5, grass, C('#8a6a34')))                                                         # trodden grass beside it
rut = g.ramp(g.math('ABSOLUTE', g.math('SUBTRACT', d, .15)), .0, .07, .3, 0); paved = g.mix(rut, paved, C('#5a3d20')); verge = g.math('ADD', d2, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(6., 4.), .5), .3))
col = g.mix(g.ramp(verge, .17, .4, 1, 0), trod, paved)
bank = g.attr('river'); col = g.mix(g.ramp(g.math('ADD', bank, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(2.2, 3.), .5), .35)), .74, .98, 1, 0), col, g.mix(g.noise(5., 4.), C('#6b5636'), C('#c2a873')))
rockc = g.mix(g.noise(1.4, 6., rough=.7), C('#4a4238'), C('#8d8270')); col = g.mix(g.ramp(g.attr('steep'), .9, 1.5), col, rockc)
bmp = g.n('RGBToBW', {'Color': col})
ground = g.surf(col, .95, bmp, .5, .05)

yy, xx = np.mgrid[0:H.shape[0], 0:H.shape[1]]; gx, gy = X0 + xx / RES, Y0 + yy / RES; n = H.shape[1]
rough = nd.gaussian_filter(rng.standard_normal(H.shape), 1.2) * .045 * np.clip((steep - .8) / .5, 0, 1) + nd.gaussian_filter(rng.standard_normal(H.shape), 2.5) * .05 * np.clip((dRoad - .1) / .4, .25, 1)
v = np.c_[gx.ravel(), -gy.ravel() / SE, ((H + rough) / CE).ravel()]; i = (yy[:-1, :-1] * n + xx[:-1, :-1]).ravel()
put(mesh('ground', v, np.c_[i, i + n, i + n + 1, i + 1], ground, True, {'road': dRoad.ravel(), 'river': dRiver.ravel(), 'steep': steep.ravel()}))

# ---------- rock: chiselled blocks ----------
def icos(level):
    import bmesh
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=level, radius=1); v = np.array([q.co[:] for q in b.verts]); f = np.array([[q.index for q in p.verts] for p in b.faces]); b.free(); return v, f
IV, IF = icos(5); IV2, IF2 = icos(2)
def boulder(seed, planes=15, tall=1., iv=IV):
    r = np.random.default_rng(seed); q = r.standard_normal((planes, 3)); q[:, 2] *= .55; q = np.r_[q, [[0, 0, 1], [.2, -.1, 1]]]; q /= np.linalg.norm(q, axis=1)[:, None]; dist = r.uniform(.62, 1., len(q))
    t = np.maximum(iv @ q.T, 1e-3) / dist; rad = 1 / np.power(np.power(t, 22).sum(1), 1 / 22)      # soft minimum: worn edges
    p = iv * rad[:, None]; p[:, 2] *= tall; return p
k = Sh('rock'); gp = k.n('TexCoord', out='Object'); inst = k.n('ObjectInfo', out='Random')
base = k.mix(k.n('TexNoise', {'Vector': k.n('VectorMath', {0: k.pos(), 1: (1, 1, 2.6)}, operation='MULTIPLY'), 'Scale': 1.3, 'Detail': 7., 'Roughness': .68}), C('#4b4239'), C('#a79a86'))
base = k.mix(k.math('MULTIPLY', inst, .5), base, k.mix(1., base, C('#c9a988'), 'MULTIPLY'))
pt = k.n('NewGeometry', out='Pointiness'); base = k.mix(k.ramp(pt, .505, .56, 0, .75), base, C('#d9cdb4')); base = k.mix(k.ramp(pt, .44, .495, .8, 0), base, C('#2c251f'))
nz = k.n('SeparateXYZ', {0: k.n('NewGeometry', out='Normal')}, 2)
base = k.mix(k.ramp(k.math('ADD', nz, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(2.4, 4.), .5), .8)), .8, .98, 0, .9), base, k.mix(k.noise(7., 3.), C('#4f7a22'), C('#8db03c')))
rock = k.surf(base, .85, k.noise(6., 6., rough=.7), .35, .06, spec=.25)
BLOCKS = [mesh('block%d' % s, boulder(s, 13 + s % 5), IF, rock) for s in range(16)]; STONES = [mesh('stone%d' % s, boulder(90 + s, 12, iv=IV2), IF2, rock) for s in range(6)]
def block(x, y, lift, sx, sy, sz, turn, lib=BLOCKS): put(lib[rng.integers(len(lib))], Matrix.Translation(W3(x, y, lift)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Rotation(rng.normal(0, .1), 4, 'X') @ Matrix.Diagonal((sx, sy, sz, 1)))

gyH, gxH = np.gradient(nd.gaussian_filter(H, 2)); gyH, gxH = gyH * RES, gxH * RES
taken = np.zeros((0, 3)); cand = np.argwhere((steep > 1.1) & (dRoad > .62) & (dRiver > .8) & (gy > -2.6)); rng.shuffle(cand)
nb = 0; cand = np.repeat(cand, 3, 0); rng.shuffle(cand); loH, hiH = nd.minimum_filter(H, 7), nd.maximum_filter(H, 7)
for (r, q) in cand:                                    # cover every cliff face with blocks, big ones first come first served
    x, y, l = X0 + q / RES, Y0 + r / RES, rng.uniform(loH[r, q], hiH[r, q]); mount = y < -.3
    gap = .42 if mount else .215
    if len(taken) and (((taken[:, 0] - x) ** 2 + ((taken[:, 1] - y) * 1.0) ** 2 + ((taken[:, 2] - l) * .9) ** 2) < gap ** 2).any(): continue
    taken = np.r_[taken, [[x, y, l]]]; s = rng.uniform(.8, 1.3) * (.44 if mount else .285); block(x, y, l - .04, s * rng.uniform(.9, 1.5), s * .9, s * rng.uniform(.85, 1.3), math.atan2(gxH[r, q], gyH[r, q]) * -1 + rng.normal(0, .3)); nb += 1
for _ in range(260):                                   # scree at the foot of the cliffs
    r, q = cand[rng.integers(len(cand))]; x, y = X0 + q / RES + rng.normal(0, .3), Y0 + r / RES + rng.uniform(.1, .7)
    if at(dRoad, x, y)[0] < .6 or at(steep, x, y)[0] > 1: continue
    s = rng.uniform(.05, .15); block(x, y, at(H, x, y)[0], s * 1.3, s, s, rng.uniform(0, 6), STONES)
for q in np.arange(0, len(river), 2):                  # stones along the banks
    for side in (-1, 1):
        if rng.random() < .45: continue
        a = river[max(0, q - 4)]; b = river[min(len(river) - 1, q + 4)]; t = (b - a) / (np.hypot(*(b - a)) + 1e-6); o = rng.uniform(.68, .92); x, y = river[q] + np.array([-t[1], t[0]]) * o * side
        if y < -.5 or at(dRoad, x, y)[0] < .42: continue
        s = rng.choice([.07, .1, .14, .2], p=[.35, .35, .2, .1]); block(x, y, max(at(H, x, y)[0], WATER - .02), s * 1.35, s, s * .85, rng.uniform(0, 6), BLOCKS if s > .12 else STONES)
for q in range(0, len(road), 1):                       # kerb stones and pebbles, irregular, half sunk
    for side in (-1, 1):
        u = rng.random(); near = at(dRiver, *road[q])[0] < 1.15
        if u > .3 or near: continue
        a = road[max(0, q - 3)]; b = road[min(len(road) - 1, q + 3)]; t = (b - a) / np.hypot(*(b - a)); x, y = road[q] + np.array([-t[1], t[0]]) * side * (rng.normal(.4, .05) if u < .2 else rng.uniform(.05, .6)); s = rng.uniform(.035, .075) if u < .2 else rng.uniform(.015, .03)
        block(x, y, at(H, x, y)[0], s * 1.3, s, s * .8, rng.uniform(0, 6), STONES)

# ---------- grass blades, flowers ----------
N = 210000; x = rng.uniform(VIEW[0] - .5, VIEW[2] + .5, N); y = rng.uniform(VIEW[1], VIEW[3] + 1, N); l = at(H, x, y); clump = at(nd.gaussian_filter(rng.standard_normal(H.shape), 6) * 22, x, y)
ok = ((at(dRoad, x, y) > .3 + rng.uniform(-.08, .22, N)) | ((at(dRoad, x, y) < .06) & (rng.random(N) < .3) & (clump > .2))) & (at(dRiver, x, y) > .86) & (at(steep, x, y) < 1.3) & (rng.random(N) < .42 + clump * .5); x, y, l = x[ok], y[ok], l[ok]; N = len(x)
lush = np.clip(.75 + rng.normal(0, .22, N) + (at(steep, x, y) > .55) * .5, .45, 1.6); VV, FF, CC = [], [], []
for b in range(4):
    a = rng.uniform(0, 6.28, N); lean = rng.uniform(.02, .07, N); h = .11 * lush * rng.uniform(.6, 1.2, N); wd = .011 + .006 * rng.random(N); px, py = x + rng.normal(0, .025, N), y + rng.normal(0, .025, N)
    p0 = np.c_[px - wd, -py / SE, l / CE - .01]; p1 = np.c_[px + wd, -py / SE, l / CE - .01]; p2 = np.c_[px + np.cos(a) * lean, -py / SE + np.sin(a) * lean, l / CE + h / CE]
    o = len(VV) * 3 * N; VV.append(np.stack([p0, p1, p2], 1).reshape(-1, 3)); FF.append(np.arange(3 * N).reshape(-1, 3) + o)
    tone = np.clip(.5 + rng.normal(0, .25, N), 0, 1)[:, None]; tip = np.array(C('#a9c84a')[:3]) * tone + np.array(C('#7fa636')[:3]) * (1 - tone); root = np.array(C('#6f9030')[:3]) * np.ones((N, 1)); CC.append(np.stack([root, root, tip], 1).reshape(-1, 3))
b = Sh('blade'); cc = b.attr('tint', 'Color'); blade = b.end(b.n('MixShader', {0: .35, 1: b.n('BsdfDiffuse', {'Color': cc, 'Normal': (-.25, -.2, .95)}), 2: b.n('BsdfTranslucent', {'Color': cc})}))
put(mesh('grass', np.concatenate(VV), np.concatenate(FF), blade, True, {'tint': np.concatenate(CC)}))
def dots(count, cols, size, seed):
    r = np.random.default_rng(seed); vs, fs, cs, o = [], [], [], 0; iv, jf = icos(1); beds = r.uniform([-3, -1, ], [34, 17], (count // 9, 2))
    for bx, by in beds:
        c0 = np.array(C(cols[r.integers(len(cols))])[:3])
        for _ in range(9):
            px, py = bx + r.normal(0, .28), by + r.normal(0, .2)
            if at(dRoad, px, py)[0] < .55 or at(dRiver, px, py)[0] < 1 or at(steep, px, py)[0] > .7: continue
            s = size * r.uniform(.7, 1.2); vs.append(iv * [s, s, s * .6] + W3(px, py, at(H, px, py)[0] + .1 * r.uniform(.6, 1.1))); fs.append(jf + o); cs.append(np.tile(c0, (len(iv), 1))); o += len(iv)
    f = Sh('petal%d' % seed); put(mesh('petal', np.concatenate(vs), np.concatenate(fs), f.surf(f.attr('tint', 'Color')), True, {'tint': np.concatenate(cs)}))
dots(1100, ['#ffffff', '#ffe25a', '#ff9ec4', '#c9a0ff', '#fff3b0'], .032, 5)

# ---------- water ----------
w = Sh('water'); dep = w.attr('deep'); flow = w.n('VectorMath', {0: w.pos(), 1: (1, .38, 1)}, operation='MULTIPLY')
wc = w.mix(w.ramp(dep, .02, .3), C('#63d3d0'), C('#1b84a8')); wc = w.mix(w.ramp(dep, .28, .42), wc, C('#0f5f8c')); wc = w.mix(.3, wc, w.n('HueSaturation', {'Color': w.tex('m_meadow_water', 3.4), 'Value': 1.1}))
foam = w.math('ADD', w.ramp(w.math('ADD', dep, w.math('MULTIPLY', w.math('SUBTRACT', w.noise(4., 3.), .5), .16)), .035, .085, .9, 0), w.ramp(w.noise(3.6, 4., flow), .63, .7, 0, .55)); fall = w.attr('foam'); foam = w.math('ADD', foam, w.math('MULTIPLY', fall, w.ramp(w.noise(5., 4.), .3, .6)))
wc = w.mix(w.math('MINIMUM', foam, 1.), wc, C('#f2fdff'))
water = w.surf(wc, .16, w.noise(3.2, 4., flow), .35, .06, spec=.5)
q = (dRiver < 1.5); cells = q[:-1, :-1] & q[1:, 1:] & (gy[:-1, :-1] > -.62); ii = (yy[:-1, :-1] * n + xx[:-1, :-1])[cells]; used = np.unique(np.r_[ii, ii + 1, ii + n, ii + n + 1]); re = np.full(H.size, -1); re[used] = np.arange(len(used)); fx, fy = gx.ravel()[used], gy.ravel()[used]
top = river[np.argmin(abs(river[:, 1] + .55))]; splash = np.clip(1 - np.hypot((fx - top[0]) / 1.0, (fy - top[1]) / 1.15), 0, 1) ** .7
put(mesh('water', np.c_[fx, -fy / SE, np.full(len(fx), WATER / CE)], re[np.c_[ii, ii + n, ii + n + 1, ii + 1]], water, True, {'deep': np.clip(WATER - H.ravel()[used], 0, 1), 'foam': splash}))
# the fall: a broad curtain over the lip of the mountain
F = Sh('fall'); fv = F.n('VectorMath', {0: F.pos(), 1: (3.4, .3, .32)}, operation='MULTIPLY'); st = F.noise(2.2, 5., fv, .6); fc = F.mix(F.ramp(st, .36, .62), C('#3aa3c4'), C('#ffffff')); fall_m = F.end(F.n('MixShader', {0: .35, 1: F.n('BsdfDiffuse', {'Color': fc}), 2: F.n('Emission', {'Color': fc, 'Strength': .55})}))
hh = 3.5; u, t = np.meshgrid(np.linspace(-1, 1, 60), np.linspace(0, 1, 90)); edge = .62 + .16 * t + .05 * np.sin(t * 21 + 1); fx = top[0] + u * edge; fy = top[1] - .32 + .34 * np.sqrt(t) + .05 * np.sin(u * 9) + .05 * np.sin(u * 23 + 2); fl = hh * (1 - t ** 1.25) + WATER
i = (np.arange(89)[:, None] * 60 + np.arange(59)).ravel(); put(mesh('fall', np.c_[fx.ravel(), -fy.ravel() / SE, fl.ravel() / CE], np.c_[i, i + 60, i + 61, i + 1], fall_m))
fm = Sh('foam'); foam_m = fm.end(fm.n('MixShader', {0: .5, 1: fm.n('BsdfDiffuse', {'Color': (.95, .98, 1, 1)}), 2: fm.n('Emission', {'Color': (.8, .93, 1, 1), 'Strength': .7})})); puff = mesh('puff', IV2, IF2, foam_m)
for _ in range(70): a = rng.uniform(-1, 1); s = rng.uniform(.05, .15) * (1.2 - abs(a) * .5); put(puff, Matrix.Translation(W3(top[0] + a * .85, top[1] + .1 + rng.normal(0, .1) + (1 - a * a) * .12, WATER + rng.uniform(0, .08))) @ Matrix.Diagonal((s * 1.3, s, s * .7, 1)))

# ---------- bridges ----------
wd = Sh('wood'); wv = wd.n('VectorMath', {0: wd.n('TexCoord', out='Object'), 1: (1.2, 9, 9)}, operation='MULTIPLY'); wr = wd.n('ObjectInfo', out='Random')
wcol = wd.mix(wd.n('TexNoise', {'Vector': wv, 'Scale': 2.2, 'Detail': 5., 'Roughness': .7}), C('#5b3a1d'), C('#c08a4e')); wcol = wd.mix(wd.math('MULTIPLY', wr, .45), wcol, C('#6d4a2a')); wood = wd.surf(wcol, .8, wd.n('TexNoise', {'Vector': wv, 'Scale': 3., 'Detail': 5.}), .4, .03, spec=.2)
def beam(a, b, w_, h_):                                 # a squared timber from a to b, slightly bevelled
    a, b = Vector(a), Vector(b); L = (b - a).length; v = np.array([(x * .5, y * .5, z * .5) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]); m = mesh('beam', v * [L, w_, h_], [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], wood, False)
    e = (b - a).normalized(); s = e.cross(Vector((0, 0, 1))).normalized() if abs(e.z) < .98 else Vector((1, 0, 0)); u = s.cross(e); o = put(m, Matrix.Translation((a + b) / 2) @ Matrix((e, s, u)).transposed().to_4x4()); bv = o.modifiers.new('b', 'BEVEL'); bv.width = min(w_, h_) * .18; bv.segments = 2
near = at(dRiver, road[:, 0], road[:, 1]); runs, cur = [], []
for i, v in enumerate(near):
    if v < 1.12: cur.append(i)
    elif cur: runs.append(cur); cur = []
for run in runs:
    a, b = run[0] - 2, run[-1] + 2; L = b - a; base = rh[a] * (1 - np.linspace(0, 1, L + 1)) + rh[b] * np.linspace(0, 1, L + 1); arch = base + .17 * np.sin(np.linspace(0, math.pi, L + 1)); HW = .44; posts = []
    P = lambda i, side, up: W3(*(road[a + i] + side * nrm(i)), arch[i] + up)
    def nrm(i): p, q = road[a + max(0, i - 2)], road[a + min(L, i + 2)]; t = (q - p) / np.hypot(*(q - p)); return np.array([-t[1], t[0]])
    i = 0
    while i <= L: j = rng.uniform(-.03, .03); beam(P(i, -HW + j, .02), P(i, HW + j, .02), .092, .05); i += 2
    for side in (-1, 1):
        for i in range(0, L - 3, 4): beam(P(i, side * .38, -.06), P(min(L, i + 4), side * .38, -.06), .1, .1); beam(P(i, side * HW, .25), P(min(L, i + 4), side * HW, .25), .06, .06); beam(P(i, side * HW, .13), P(min(L, i + 4), side * HW, .13), .04, .045)
        for i in np.linspace(0, L, 5).astype(int): beam(P(i, side * HW, -.3 if 0 < i < L else -.1), P(i, side * HW, .36), .1, .1)

# ---------- painted trees and landmarks, standing in the same light ----------
SPR = {}
def find(name): p = os.path.join(HERE, 'art', name + '.webp'); return p if os.path.exists(p) else os.path.join(ART, name + '.webp')
FLAT = {}
def decal(name, x, y, w_, flip=False, strength=1.):      # painted flat on the ground, following its shape
    if name not in FLAT:
        im = bpy.data.images.load(find(name)); s = Sh('flat_' + name); q = s.t.nodes.new('ShaderNodeTexImage'); q.image = im; q.extension = 'CLIP'
        FLAT[name] = (s.end(s.n('MixShader', {0: s.math('MULTIPLY', q.outputs[1], strength), 1: s.n('BsdfTransparent'), 2: s.n('BsdfDiffuse', {'Color': s.n('HueSaturation', {'Color': q.outputs[0], 'Value': 1.2})})})), im.size[1] / im.size[0])
    m, asp = FLAT[name]; u, t = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 7)); px, py = x + (u - .5) * w_, y + (.5 - t) * w_ * asp; h = at(H, px.ravel(), py.ravel()) + .035 + .004 * (len(bpy.data.objects) % 7)
    i = (np.arange(6)[:, None] * 9 + np.arange(8)).ravel(); f = np.c_[i, i + 1, i + 10, i + 9]; me = mesh('flat', np.c_[px.ravel(), -py.ravel() / SE, h / CE], f, m); uv = me.uv_layers.new(); U = np.c_[(1 - u if flip else u).ravel(), t.ravel()][f.ravel()]; uv.data.foreach_set('uv', U.astype('f4').ravel()); put(me)
def sprite(name):
    if name in SPR: return SPR[name]
    im = bpy.data.images.load(find(name)); s = Sh(name); q = s.t.nodes.new('ShaderNodeTexImage'); q.image = im; q.extension = 'CLIP'; q.interpolation = 'Cubic'
    lit = s.n('AddShader', {0: s.n('Emission', {'Color': q.outputs[0], 'Strength': .62}), 1: s.n('BsdfDiffuse', {'Color': s.mix(1., q.outputs[0], (.55, .55, .55, 1), 'MULTIPLY'), 'Normal': (-.35, -.75, .55)})})
    m = s.end(s.n('MixShader', {0: s.math('GREATER_THAN', q.outputs[1], .5), 1: s.n('BsdfTransparent'), 2: lit})); SPR[name] = (m, im.size[0] / im.size[1]); return SPR[name]
def card(name, x, y, h, flip=False, lift=None):
    m, asp = sprite(name); w_ = h * asp; l = at(H, x, y)[0] if lift is None else lift; me = mesh(name, [(-w_ / 2, 0, 0), (w_ / 2, 0, 0), (w_ / 2, 0, h / CE), (-w_ / 2, 0, h / CE)], [[0, 1, 2, 3]], m, False); uv = me.uv_layers.new()
    for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): uv.data[i].uv = (1 - c[0], c[1]) if flip else c
    X, Y, Q = W3(x, y, l - .05 * h); put(me, Matrix.Translation((X, Y, Q)))
kind = np.array(K['kind']).reshape(K['rows'], K['cols']); liftT = np.array(K['lift']).reshape(kind.shape)
keep = [(x + a, y + .25 - liftT[y, x]) for y in range(K['rows']) for x in range(K['cols']) if kind[y, x] == 0 for a in (-.38, 0, .38)]; keepY = [y for y in range(K['rows']) for x in range(K['cols']) if kind[y, x] == 0 for a in range(3)]
keep += [(p[0], p[1] - l) for p, l in zip(road[::3], rh[::3])]; keepY += [p[1] for p in road[::3]]; keep += [(p[0], p[1] - l - .5) for p, l in zip(road[::3], rh[::3])]; keepY += [p[1] for p in road[::3]]
keep = np.array(keep); keepY = np.array(keepY)
def hides(x, y, h, w_):                                 # would it stand in front of the road or a building plot?
    f = y - at(H, x, y)[0]; return ((abs(keep[:, 0] - x) < w_ * .5 + .06) & (keep[:, 1] < f + .12) & (keep[:, 1] > f - h * .97)).any()
def free(x, y, r):
    i, j = int(round(x)), int(round(y)); 
    if 0 <= j < kind.shape[0] and 0 <= i < kind.shape[1] and kind[j, i] == 0: return False
    return at(dRoad, x, y)[0] > .72 + r * .3 and at(dRiver, x, y)[0] > 1.0 + r * .25 and at(steep, x, y)[0] < 1.0
spots, fires = [], []
for names, x, y, h in D['landmarks']:
    for k_, (nm, dx, dy, s) in enumerate(names): card(nm, x + dx, y + dy, h * s); spots.append((x + dx, y + dy, h * s * .45))
fires = D['fires']; spots += [(x, y, .5) for x, y in fires]
TALL = [('m_meadow_1', 2.0), ('m_meadow_2', 1.75), ('m_meadow_3', 2.1), ('m_meadow_4', 2.1), ('m_meadow_5', 1.85)]; LOW = [('m_meadow_6', .75), ('m_meadow_7', .72), ('m_meadow_8', .66), ('m_meadow_9', .8), ('m_meadow_10', .55), ('m_meadow_11', .7)]
nt = 0; forest = nd.gaussian_filter(rng.standard_normal(H.shape), 22); forest /= forest.std()
for _ in range(9000):
    x, y = rng.uniform(VIEW[0] - .8, VIEW[2] + .8), rng.uniform(-1.2, VIEW[3] + 2.2)
    out = x < -.6 or x > 32 or y > 14.4 or y < .2; tall = out or at(forest, x, y)[0] > -.5
    nm, h = (TALL if tall and rng.random() < .8 else LOW)[rng.integers(5)]; h *= rng.uniform(.82, 1.12); w_ = h * .85; r = w_ * (.33 if out else .42)
    if not free(x, y, r) or any((a - x) ** 2 + ((b - y) * 1.5) ** 2 < (r + c * .8) ** 2 for a, b, c in spots): continue
    if hides(x, y, h, w_):
        nm, h = LOW[rng.integers(6)]; h *= rng.uniform(.75, 1.05); r = h * .4
        if hides(x, y, h, h) or rng.random() < .3: continue
    card(nm, x, y, h, rng.random() < .5); spots.append((x, y, r)); nt += 1
PATCH = [('d1', 1.5), ('d2', 1.3), ('d4', 1.4), ('d8', .9), ('d9', .9), ('d12', 1.), ('d13', 1.), ('d11', 1.2)]; TUFT = [('d5', .95), ('d6', .95), ('d7', .9), ('d16', .85), ('d16', .7), ('d15', .9)]; put_ = []
for tries, kit, gap in ((420, PATCH, 1.9), (900, TUFT, 1.25)):
    for _ in range(tries):
        x, y = rng.uniform(VIEW[0], VIEW[2]), rng.uniform(.2, 15.5); nm, w_ = kit[rng.integers(len(kit))]; w_ *= rng.uniform(.75, 1.1); flat_ = kit is PATCH
        if at(dRoad, x, y)[0] < .5 + w_ * (.35 if flat_ else .45) or at(dRiver, x, y)[0] < .95 + w_ * .5 or at(steep, x, y)[0] > .45 or any((a - x) ** 2 + (b - y) ** 2 < gap ** 2 for a, b in put_) or any((a - x) ** 2 + (b - y) ** 2 < (c + .3) ** 2 for a, b, c in spots): continue
        put_.append((x, y))
        if flat_: decal('meadow_' + nm, x, y, w_, rng.random() < .5, .85)
        else:
            asp = sprite('meadow_' + nm)[1]; h = w_ / asp
            if at(dRoad, x, y - h)[0] > .45: card('meadow_' + nm, x, y, h, rng.random() < .5)
for nm, x, y, w_ in D['flats']: decal(nm, x, y, w_)
print('blocks', nb, 'trees', nt, 'objects', len(bpy.data.objects), flush=True)

# ---------- light and camera ----------
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.1; sun.angle = math.radians(2.2); sun.color = (1, .92, .76); o = bpy.data.objects.new('sun', sun); COL.objects.link(o); o.rotation_euler = Vector((-1, -.42, 1.25)).to_track_quat('Z', 'Y').to_euler()
wl = bpy.data.worlds.new('sky'); sc.world = wl; wl.use_nodes = True; wl.node_tree.nodes['Background'].inputs[0].default_value = (.5, .68, 1, 1); wl.node_tree.nodes['Background'].inputs[1].default_value = .62
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; x0, y0, x1, y1 = CROP or VIEW; cam.clip_end = 400
co.rotation_euler = (math.pi / 2 - EL, 0, 0); co.location = Vector(W3((x0 + x1) / 2, (y0 + y1) / 2, 0)) + Vector((0, -CE, SE)) * 90; r = sc.render
r.resolution_x, r.resolution_y = round((x1 - x0) * PPT), round((y1 - y0) * PPT); cam.ortho_scale = max(x1 - x0, y1 - y0)
r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 5; cy.transparent_max_bounces = 24; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; r.threads_mode = 'FIXED'; r.threads = 4
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; r.image_settings.file_format = 'PNG'; r.filepath = os.path.join(WORK, 'crop.png' if CROP else 'render.png'); bpy.ops.render.render(write_still=True)
