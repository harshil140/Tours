"""Step 2: build the land in Blender (pip install bpy) and render it.
   usage: python tools/world/scene.py <work dir> <pixels per tile> <samples> [x0 y0 x1 y1 crop in tiles]     (OMW_MAP=<id> picks the map)
   A tile is square on the finished picture and `lift` raises a spot by exactly that many tiles, whatever the camera angle."""
import bpy, sys, os, json, math
import numpy as np
from scipy import ndimage as nd
from mathutils import Matrix, Vector
WORK, PPT, SPP = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); CROP = [float(v) for v in sys.argv[4:8]]
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, '..', '..', 'src', 'painted')
MAPID = os.environ.get('OMW_MAP', 'citadel'); D = json.load(open(os.path.join(HERE, MAPID + '.json'))); K = json.load(open(os.path.join(WORK, 'kinds.json')))
Z = np.load(os.path.join(WORK, MAPID + '.npz')); H, steep, dRoad, dRiver, road, river, rh = [Z[k] for k in ('H', 'steep', 'dRoad', 'dRiver', 'road', 'river', 'rh')]; X0, Y0, RES = float(Z['x0']), float(Z['y0']), int(Z['res'])
VIEW = (-3.7, -3.1, 34.7, 17.9)                       # the picture, in tile-centre coordinates (also in src/art-world3d.js)
EL = math.radians(52); SE, CE = math.sin(EL), math.cos(EL)
rng = np.random.default_rng(11)
W3 = lambda x, y, l: (x, -y / SE, l / CE)              # game tile + lift -> Blender
at = lambda A, x, y: nd.map_coordinates(A, [np.atleast_1d((np.asarray(y) - Y0) * RES), np.atleast_1d((np.asarray(x) - X0) * RES)], order=1, mode='nearest')
WATER = -.2; SNOW = D.get('theme') == 'snow'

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

# ---------- ground: dry autumn grass, pale bare earth, an old flagstone road ----------
yy, xx = np.mgrid[0:H.shape[0], 0:H.shape[1]]; gx, gy = X0 + xx / RES, Y0 + yy / RES; n = H.shape[1]
def field(sig, seed): q = nd.gaussian_filter(np.random.default_rng(seed).standard_normal(H.shape), sig * RES); return q / q.std()
PAD = H * 0 + 9; CLEARING = np.min([np.hypot((gx - x) / a, (gy - y) / b) for x, y, a, b in D['zones']], 0)      # 1 on the edge of a building ground: short turf and trodden earth, nothing tall
GREEN = np.clip((PAD - .4 - .07 * field(.09, 41) - .06 * field(.3, 42)) / .2, 0, 1) * np.clip(.62 + .34 * field(1.1, 3) + .16 * field(.35, 4), 0, 1) * np.clip((dRoad - .42 - .16 * field(.5, 6)) / .45, 0, 1) * np.clip((dRiver - .95) / .35, 0, 1)      # where grass grows
GREEN = GREEN * (1 - .55 * np.clip((1.1 - CLEARING - .1 * field(.35, 43)) / .35, 0, 1) * np.clip(.5 + .5 * field(.4, 44), 0, 1))
if SNOW:                                                # bare earth shows only in ragged patches
    GREEN = np.clip((.62 * field(.5, 3) + .5 * field(.13, 4) - 1.0) / .3, 0, 1) * np.clip((PAD - .6) / .2, 0, 1) * np.clip((dRoad - .6) / .3, 0, 1) * np.clip((dRiver - 1.05) / .3, 0, 1)
# the citadel (drawn by the game as a picture) stands here: 1 on the rim of its round terrace. Nothing below may change how often `rng` is asked, or the whole land would shift
CX, CY = D['castle']; court = lambda x, y: np.hypot((np.asarray(x) - CX) / 1.32, (np.asarray(y) - CY - .02) / .62); COURT = court(gx, gy); cw = COURT + .1 * field(.16, 71) + .07 * field(.45, 72)
FOOT = np.array([CX - .5, CY + .3]); FROM = np.array([CX - 1.75, CY + .52]); tq = np.clip(((gx - FROM[0]) * (FOOT - FROM)[0] + (gy - FROM[1]) * (FOOT - FROM)[1]) / ((FOOT - FROM) ** 2).sum(), 0, 1)
WAY = np.hypot(gx - FROM[0] - tq * (FOOT - FROM)[0], gy - FROM[1] - tq * (FOOT - FROM)[1]) + .02 * field(.2, 74)      # the last stretch of road, up to the first step
SHOWROAD = np.minimum(np.minimum(dRoad, WAY), np.clip((cw - .95) * .75, .02, None)); SHOWGREEN = GREEN * np.clip((cw - 1.15) / .5, 0, 1)
ICE = np.max([np.clip((q - np.hypot((gx - x) * .8, (gy - y) * .55) + .12 * field(.25, 51)) / .16, 0, 1) for x, y, q in D['fords']], 0) if D.get('fords') else H * 0
g = Sh('ground'); fine = g.noise(26., 4., rough=.7); mid = g.noise(3.4, 6., rough=.62); big = g.noise(.55, 3.)
sand = g.mix(mid, C('#b89a6c'), C('#ead9b8')); sand = g.mix(g.ramp(big, .4, .68, 0, .55), sand, C('#c9a878')); sand = g.mix(g.ramp(fine, .56, .7, 0, .5), sand, C('#8d7350')); sand = g.mix(g.ramp(g.noise(12., 2.), .66, .72, 0, .8), sand, C('#f4ead2'))
turf = g.mix(g.noise(5., 5., rough=.7), C('#4c4a22'), C('#8c8444')); turf = g.mix(g.ramp(big, .42, .66), turf, g.mix(mid, C('#4a5a24'), C('#7c8a3c')))
if SNOW:
    sand = g.mix(mid, C('#d7e0ee'), C('#ffffff')); sand = g.mix(g.ramp(big, .38, .7, 0, .5), sand, C('#e2e9f4')); sand = g.mix(g.ramp(g.noise(12., 2.), .7, .74, 0, .45), sand, C('#aeb2b8')); turf = g.mix(g.noise(6., 6., rough=.75), C('#4d3f2c'), C('#98865e'))
rag = g.math('ADD', g.attr('green'), g.math('MULTIPLY', g.math('SUBTRACT', g.noise(4.5, 6., rough=.7), .5), .75)); col = g.mix(g.ramp(rag, .32, .56), sand, turf)
d = g.attr('road'); warp = g.n('VectorMath', {0: g.pos(), 1: g.n('VectorMath', {0: g.n('TexNoise', {'Vector': g.pos(), 'Scale': 3., 'Detail': 2.}, out=1), 1: (.16, .16, 0)}, operation='MULTIPLY')}, operation='ADD')
edge = g.n('TexVoronoi', {'Vector': warp, 'Scale': 6.2, 'Randomness': .85}, feature='DISTANCE_TO_EDGE'); cell = g.n('RGBToBW', {'Color': g.n('TexVoronoi', {'Vector': warp, 'Scale': 6.2, 'Randomness': .85}, out=1)})
flag = g.mix(cell, C('#69665f'), C('#96907f')); flag = g.mix(g.math('MULTIPLY', mid, .55), flag, C('#c0b59c')); flag = g.mix(g.ramp(fine, .55, .72, 0, .55), flag, C('#54504a')); joint = g.ramp(g.math('ADD', edge, g.math('MULTIPLY', g.math('SUBTRACT', fine, .5), .07)), .01, .06, 1, 0); flag = g.mix(g.ramp(g.noise(1.7, 6., rough=.7), .45, .62, 0, .65), flag, C('#77705f')); flag = g.mix(g.math('MULTIPLY', joint, .85), flag, g.mix(mid, C('#6a5638'), C('#a48a60')))
broke = g.math('ADD', d, g.math('MULTIPLY', g.math('SUBTRACT', cell, .5), .17)); broke = g.math('ADD', broke, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(2.1, 5.), .5), .26)); paved = g.ramp(broke, .285, .33, 1, 0)      # the edge breaks off slab by slab
drift = g.ramp(g.noise(1.15, 6., rough=.72), *((.3, .52) if SNOW else (.47, .66)), 0, .95); paved = g.math('MULTIPLY', paved, g.math('SUBTRACT', 1., drift))                # sand blown over it
col = g.mix(g.ramp(d, .3, .62, .5, 0), col, g.mix(mid, C('#a98a5c'), C('#d9c298'))) if not SNOW else col
if SNOW:                                                # trodden snow with two dirty wheel ruts
    wob = g.math('ADD', d, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(2.4, 5., rough=.7), .5), .12)); col = g.mix(g.ramp(wob, .34, .5, .85, 0), col, g.mix(mid, C('#a5a3a4'), C('#d9dade')))
    rut = g.ramp(g.math('ABSOLUTE', g.math('SUBTRACT', wob, .19)), .02, .085, .8, 0); col = g.mix(g.math('MULTIPLY', rut, g.ramp(g.noise(3.1, 5., rough=.7), .3, .55, .35, 1.)), col, g.mix(fine, C('#6e655a'), C('#9a948d')))
col = g.mix(paved, col, flag)
# old footings where towers may stand: smaller, warmer flagstones than the road, sunk in the earth, their edge lost slab by slab, sand and moss over them
ed2 = g.n('TexVoronoi', {'Vector': warp, 'Scale': 8.5, 'Randomness': .8}, feature='DISTANCE_TO_EDGE'); ce2 = g.n('RGBToBW', {'Color': g.n('TexVoronoi', {'Vector': warp, 'Scale': 8.5, 'Randomness': .8}, out=1)}); jo2 = g.ramp(g.math('ADD', ed2, g.math('MULTIPLY', g.math('SUBTRACT', fine, .5), .05)), .008, .04, 1, 0)
foot = g.math('ADD', g.attr('pad'), g.math('MULTIPLY', g.math('SUBTRACT', ce2, .5), .24)); foot = g.math('ADD', foot, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(3.1, 5., rough=.7), .5), .3)); laid = g.ramp(foot, .37, .41, 1, 0); laid = g.math('MULTIPLY', laid, g.math('SUBTRACT', 1., g.ramp(g.noise(2.6, 6., rough=.75), .56, .68, 0, .9)))
earth = g.mix(g.noise(7., 5., rough=.7), C('#7d6644') if not SNOW else C('#9a948c'), C('#b79c70') if not SNOW else C('#dfe3ea')); col = g.mix(g.ramp(g.math('ADD', g.attr('pad'), g.math('MULTIPLY', g.math('SUBTRACT', g.noise(4., 6., rough=.75), .5), .5)), .3, .62, .7, 0), col, earth)
st2 = g.mix(ce2, C('#74695a'), C('#a89c84')); st2 = g.mix(g.math('MULTIPLY', mid, .5), st2, C('#c2b396')); st2 = g.mix(g.ramp(fine, .55, .72, 0, .5), st2, C('#5a5142')); st2 = g.mix(g.ramp(g.noise(3.7, 5., rough=.7), .52, .68, 0, .6), st2, C('#6c6a3a') if not SNOW else C('#eef3fa')); st2 = g.mix(g.math('MULTIPLY', jo2, .85), st2, C('#4a4030')); col = g.mix(laid, col, st2)
bank = g.attr('river'); col = g.mix(g.ramp(g.math('ADD', bank, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(2.2, 3.), .5), .35)), .74, .98, 1, 0), col, g.mix(g.noise(5., 4.), C('#6b5a40') if not SNOW else C('#3f4247'), C('#cbb68c') if not SNOW else C('#8f9298')))
rockc = g.mix(g.noise(1.4, 6., rough=.7), C('#6a6258') if not SNOW else C('#5c6067'), C('#b5ab98') if not SNOW else C('#dfe6ef')); col = g.mix(g.ramp(g.attr('steep'), .9, 1.5), col, rockc)
relief = g.math('ADD', g.math('MULTIPLY', g.noise(8., 7., rough=.72), .7), g.math('ADD', g.math('MULTIPLY', g.math('MULTIPLY', paved, g.math('SUBTRACT', 1., joint)), .55), g.math('MULTIPLY', g.math('MULTIPLY', laid, g.math('SUBTRACT', 1., jo2)), .55)))
ground = g.surf(col, .95, relief, .75, .075)

if SNOW: H = H + .075 * np.exp(-((dRoad - .53 - .05 * field(.3, 61)) / .1) ** 2) * np.clip((dRiver - 1.1) / .4, 0, 1) * np.clip((PAD - .45) / .2, 0, 1) + .03 * field(.45, 62) * np.clip((dRoad - .5) / .3, 0, 1) * np.clip((PAD - .5) / .2, 0, 1)      # ploughed banks and soft drifts
H = H + .018 * np.clip((.46 - PAD) / .2, 0, 1)
rough = nd.gaussian_filter(rng.standard_normal(H.shape), 1.2) * .045 * np.clip((steep - .8) / .5, 0, 1) + nd.gaussian_filter(rng.standard_normal(H.shape), 2.5) * .05 * np.clip((dRoad - .1) / .4, .25, 1)
v = np.c_[gx.ravel(), -gy.ravel() / SE, ((H + rough) / CE).ravel()]; i = (yy[:-1, :-1] * n + xx[:-1, :-1]).ravel()
put(mesh('ground', v, np.c_[i, i + n, i + n + 1, i + 1], ground, True, {'green': SHOWGREEN.ravel(), 'pad': PAD.ravel(), 'road': SHOWROAD.ravel(), 'river': dRiver.ravel(), 'steep': steep.ravel()}))

# ---------- rock: chiselled blocks ----------
def icos(level):
    import bmesh
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=level, radius=1); v = np.array([q.co[:] for q in b.verts]); f = np.array([[q.index for q in p.verts] for p in b.faces]); b.free(); return v, f
IV, IF = icos(5); IV2, IF2 = icos(2)
def boulder(seed, planes=15, tall=1., iv=IV):
    r = np.random.default_rng(seed); q = r.standard_normal((planes, 3)); q[:, 2] *= .55; q = np.r_[q, [[0, 0, 1], [.2, -.1, 1]]]; q /= np.linalg.norm(q, axis=1)[:, None]; dist = r.uniform(.62, 1., len(q))
    t = np.maximum(iv @ q.T, 1e-3) / dist; rad = 1 / np.power(np.power(t, 30).sum(1), 1 / 30); w1, w2, w3 = r.uniform(0, 6, (3, 3)); rad = rad * (1 + .045 * np.sin(iv @ [7, 3, 5] + w1[0]) * np.sin(iv @ [-4, 8, 6] + w2[1]) + .03 * np.sin(iv @ [15, -11, 13] + w3[2]) + (r.normal(0, .006, len(iv)) if len(iv) > 999 else 0))      # soft minimum: worn edges
    p = iv * rad[:, None]; p[:, 2] *= tall; return p
k = Sh('rock'); gp = k.n('TexCoord', out='Object'); inst = k.n('ObjectInfo', out='Random')
base = k.mix(k.n('TexNoise', {'Vector': k.n('VectorMath', {0: k.pos(), 1: (1, 1, 2.6)}, operation='MULTIPLY'), 'Scale': 1.3, 'Detail': 7., 'Roughness': .68}), C('#6d675e'), C('#cfc6b4'))
base = k.mix(k.math('MULTIPLY', inst, .5), base, k.mix(1., base, C('#c9a988'), 'MULTIPLY'))
pt = k.n('NewGeometry', out='Pointiness'); base = k.mix(k.ramp(pt, .505, .56, 0, .75), base, C('#f2ead8')); base = k.mix(k.ramp(pt, .44, .495, .8, 0), base, C('#3a3530'))
nz = k.n('SeparateXYZ', {0: k.n('NewGeometry', out='Normal')}, 2)
if not SNOW: base = k.mix(k.ramp(k.math('ADD', nz, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(2.4, 4.), .5), .8)), .9, 1.12, 0, .8), base, k.mix(k.noise(7., 3.), C('#5c6428'), C('#99934a')))
else: base = k.mix(.55, base, C('#7b828c'))
crack = k.n('TexVoronoi', {'Vector': k.n('VectorMath', {0: k.pos(), 1: k.n('VectorMath', {0: k.n('TexNoise', {'Vector': k.pos(), 'Scale': 4., 'Detail': 4.}, out=1), 1: (.3, .3, .3)}, operation='MULTIPLY')}, operation='ADD'), 'Scale': 3.4}, feature='DISTANCE_TO_EDGE'); crk = k.ramp(crack, .0, .05, 1, 0)
base = k.mix(k.math('MULTIPLY', crk, .6), base, C('#4a443c')); base = k.mix(k.ramp(k.noise(13., 6., rough=.75), .5, .7, 0, .55), base, C('#7d7466'))
if SNOW: base = k.mix(k.ramp(k.math('ADD', nz, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(3., 5., rough=.7), .5), .7)), .5, .66), base, C('#f7faff'))
rock = k.surf(base, .92, k.math('SUBTRACT', k.math('ADD', k.math('MULTIPLY', k.noise(4., 9., rough=.72), 1.), k.math('MULTIPLY', k.noise(1.6, 4.), .8)), k.math('MULTIPLY', crk, .35)), .95, .16, spec=.12)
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
    if len(road) > int(Z['main']) and (abs(q - int(Z['main'])) < 4 or np.hypot(*(road[q] - road[-1])) < 1.1): continue     # none where the two roads meet
    for side in (-1, 1):
        u = rng.random(); near = at(dRiver, *road[q])[0] < 1.15
        if u > .3 or near: continue
        a = road[max(0, q - 3)]; b = road[min(len(road) - 1, q + 3)]; t = (b - a) / np.hypot(*(b - a)); x, y = road[q] + np.array([-t[1], t[0]]) * side * (rng.normal(.4, .05) if u < .2 else rng.uniform(.05, .6)); s = rng.uniform(.035, .075) if u < .2 else rng.uniform(.015, .03)
        block(x, y, at(H, x, y)[0], s * 1.3, s, s * .8, rng.uniform(0, 6), STONES)

# ---------- grass: long dry blades in clumps, each throwing its shadow ----------
N = 330000; x = rng.uniform(VIEW[0] - .5, VIEW[2] + .5, N); y = rng.uniform(VIEW[1], VIEW[3] + 1, N); clump = at(field(.14, 21), x, y); gr = at(GREEN, x, y)
ok = (gr + clump * .2 > .42 + rng.uniform(-.12, .3, N)) & (at(steep, x, y) < 1.3) & (at(dRoad, x, y) > .4); x, y = x[ok], y[ok]; l = at(H, x, y); clump = clump[ok]; N = len(x); tuft = np.clip(.8 + clump * .35, .4, 1.7); VV, FF, CC = [], [], []
hue = np.clip(.5 + .3 * at(field(.7, 22), x, y) + rng.normal(0, .18, N), 0, 1)[:, None]; dry, lush = np.array(C('#b89a44')[:3]), np.array(C('#6f9a2c' if not SNOW else '#8a7440')[:3])
for b in range(5):
    a = rng.uniform(0, 6.28, N); lean = rng.uniform(.03, .13, N) * tuft; h = .15 * tuft * rng.uniform(.5, 1.25, N); wd = .009 + .006 * rng.random(N); px, py = x + rng.normal(0, .035, N), y + rng.normal(0, .035, N); sx_, sy_ = -np.sin(a) * wd, np.cos(a) * wd
    p0 = np.c_[px - sx_, -py / SE - sy_, l / CE - .01]; p1 = np.c_[px + sx_, -py / SE + sy_, l / CE - .01]; p2 = np.c_[px + np.cos(a) * lean, -py / SE + np.sin(a) * lean, l / CE + h]
    o = len(VV) * 3 * N; VV.append(np.stack([p0, p1, p2], 1).reshape(-1, 3)); FF.append(np.arange(3 * N).reshape(-1, 3) + o)
    k_ = rng.uniform(.65, 1.35, N)[:, None]; tip = (lush * hue + dry * (1 - hue)) * k_ * 1.25; root = tip * .5; CC.append(np.stack([root, root, tip], 1).reshape(-1, 3))
b = Sh('blade'); cc = b.attr('tint', 'Color'); blade = b.end(b.n('MixShader', {0: .3, 1: b.n('BsdfDiffuse', {'Color': cc}), 2: b.n('BsdfTranslucent', {'Color': cc})}))
worn = np.tile(at(cw, x, y) > 1.12 + .3 * np.random.default_rng(73).random(N), 5); put(mesh('grass', np.concatenate(VV), np.concatenate(FF)[worn], blade, False, {'tint': np.concatenate(CC)}))

# ---------- water ----------
w = Sh('water'); dep = w.attr('deep'); flow = w.n('VectorMath', {0: w.pos(), 1: (1, .38, 1)}, operation='MULTIPLY')
wc = w.mix(w.ramp(dep, .02, .3), C('#8fc4b0'), C('#2f7f86')); wc = w.mix(w.ramp(dep, .28, .42), wc, C('#174f5e')); wc = w.mix(.3, wc, w.mix(w.noise(1.3, 5.), C('#1f5a62'), C('#5fa39c')))
if SNOW:                                                # black water, a rim of ice, and sheets one can walk on
    wc = w.mix(w.noise(1.6, 6., flow, .7), C('#0c2a30'), C('#2b6266')); wc = w.mix(w.ramp(w.noise(1.1, 6., flow, .75), .52, .66, 0, .5), wc, C('#4e5b62'))
foam = w.math('ADD', w.ramp(w.math('ADD', dep, w.math('MULTIPLY', w.math('SUBTRACT', w.noise(4., 3.), .5), .16)), .035, .085, .9, 0), w.ramp(w.noise(3.6, 4., flow), .63, .7, 0, .55)); fall = w.attr('foam'); foam = w.math('ADD', foam, w.math('MULTIPLY', fall, w.ramp(w.noise(5., 4.), .3, .6)))
if SNOW: foam = w.math('MULTIPLY', foam, .45)
wc = w.mix(w.math('MINIMUM', foam, 1.), wc, C('#f2fdff')); wro = .16
if SNOW:
    ice = w.attr('ice'); rim = w.ramp(w.math('ADD', dep, w.math('MULTIPLY', w.math('SUBTRACT', w.noise(2.6, 5., rough=.7), .5), .3)), .1, .15, 1, 0); ice = w.math('MAXIMUM', w.ramp(ice, .4, .6), rim); vor = w.n('TexVoronoi', {'Vector': w.pos(), 'Scale': 1.9}, feature='DISTANCE_TO_EDGE')
    sheet = w.mix(w.noise(2.2, 5., rough=.7), C('#9cc4d8'), C('#dcecf5')); sheet = w.mix(w.ramp(vor, .0, .035, .9, 0), sheet, C('#ffffff')); sheet = w.mix(w.ramp(w.noise(1.5, 6., rough=.7), .5, .62), sheet, C('#f6f9ff')); wc = w.mix(ice, wc, sheet); wro = w.math('ADD', .16, w.math('MULTIPLY', ice, .4))
water = w.surf(wc, wro, w.noise(3.2, 4., flow), .35, .06, spec=.5)
q = (dRiver < 1.5); cells = q[:-1, :-1] & q[1:, 1:] & (gy[:-1, :-1] > -.62); ii = (yy[:-1, :-1] * n + xx[:-1, :-1])[cells]; used = np.unique(np.r_[ii, ii + 1, ii + n, ii + n + 1]); re = np.full(H.size, -1); re[used] = np.arange(len(used)); fx, fy = gx.ravel()[used], gy.ravel()[used]
top = river[np.argmin(abs(river[:, 1] + .55))]; splash = np.clip(1 - np.hypot((fx - top[0]) / 1.0, (fy - top[1]) / 1.15), 0, 1) ** .7
put(mesh('water', np.c_[fx, -fy / SE, np.full(len(fx), WATER / CE)], re[np.c_[ii, ii + n, ii + n + 1, ii + 1]], water, True, {'deep': np.clip(WATER - H.ravel()[used], 0, 1), 'foam': splash if not SNOW else splash * 0, 'ice': ICE.ravel()[used]}))
# the fall: a broad curtain over the lip of the mountain
F = Sh('fall'); fv = F.n('VectorMath', {0: F.pos(), 1: (3.4, .3, .32)}, operation='MULTIPLY'); st = F.noise(2.2, 5., fv, .6); fc = F.mix(F.ramp(st, .36, .62), C('#3aa3c4'), C('#ffffff')); fall_m = F.end(F.n('MixShader', {0: .35, 1: F.n('BsdfDiffuse', {'Color': fc}), 2: F.n('Emission', {'Color': fc, 'Strength': .55})}))
if not SNOW:
    hh = 3.5; u, t = np.meshgrid(np.linspace(-1, 1, 60), np.linspace(0, 1, 90)); edge = .62 + .16 * t + .05 * np.sin(t * 21 + 1); fx = top[0] + u * edge; fy = top[1] - .32 + .34 * np.sqrt(t) + .05 * np.sin(u * 9) + .05 * np.sin(u * 23 + 2); fl = hh * (1 - t ** 1.25) + WATER
    i = (np.arange(89)[:, None] * 60 + np.arange(59)).ravel(); put(mesh('fall', np.c_[fx.ravel(), -fy.ravel() / SE, fl.ravel() / CE], np.c_[i, i + 60, i + 61, i + 1], fall_m))
    fm = Sh('foam'); foam_m = fm.end(fm.n('MixShader', {0: .5, 1: fm.n('BsdfDiffuse', {'Color': (.95, .98, 1, 1)}), 2: fm.n('Emission', {'Color': (.8, .93, 1, 1), 'Strength': .7})})); puff = mesh('puff', IV2, IF2, foam_m)
    for _ in range(70): a = rng.uniform(-1, 1); s = rng.uniform(.05, .15) * (1.2 - abs(a) * .5); put(puff, Matrix.Translation(W3(top[0] + a * .85, top[1] + .1 + rng.normal(0, .1) + (1 - a * a) * .12, WATER + rng.uniform(0, .08))) @ Matrix.Diagonal((s * 1.3, s, s * .7, 1)))

# ---------- bridges ----------
wd = Sh('wood'); wv = wd.n('VectorMath', {0: wd.n('TexCoord', out='Object'), 1: (1.2, 9, 9)}, operation='MULTIPLY'); wr = wd.n('ObjectInfo', out='Random')
wcol = wd.mix(wd.n('TexNoise', {'Vector': wv, 'Scale': 2.2, 'Detail': 5., 'Roughness': .7}), C('#5b3a1d'), C('#c08a4e')); wcol = wd.mix(wd.math('MULTIPLY', wr, .45), wcol, C('#6d4a2a')); wood = wd.surf(wcol, .8, wd.n('TexNoise', {'Vector': wv, 'Scale': 3., 'Detail': 5.}), .4, .03, spec=.2)
def beam(a, b, w_, h_):                                 # a squared timber from a to b, slightly bevelled
    a, b = Vector(a), Vector(b); L = (b - a).length; v = np.array([(x * .5, y * .5, z * .5) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]); m = mesh('beam', v * [L, w_, h_], [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], wood, False)
    e = (b - a).normalized(); s = e.cross(Vector((0, 0, 1))).normalized() if abs(e.z) < .98 else Vector((1, 0, 0)); u = s.cross(e); o = put(m, Matrix.Translation((a + b) / 2) @ Matrix((e, s, u)).transposed().to_4x4()); bv = o.modifiers.new('b', 'BEVEL'); bv.width = min(w_, h_) * .18; bv.segments = 2; return o
bs = Sh('bridgestone'); bslab = bs.surf(bs.mix(bs.math('MULTIPLY', bs.n('ObjectInfo', out='Random'), .6), bs.mix(bs.noise(6., 6., rough=.7), C('#6d6862'), C('#b3ada3')), C('#8d8073')), .9, bs.noise(18., 5.), .5, .03)
sw = Sh('snow'); snowm = sw.surf(sw.mix(sw.noise(3., 4.), C('#e4ebf6'), C('#ffffff')), .85, sw.noise(7., 5.), .25, .03)
near = at(dRiver, road[:, 0], road[:, 1]); runs, cur = [], []
for i, v in enumerate(near):
    if v < 1.12: cur.append(i)
    elif cur: runs.append(cur); cur = []
for run in runs:
    a, b = run[0] - 2, run[-1] + 2; L = b - a; base = rh[a] * (1 - np.linspace(0, 1, L + 1)) + rh[b] * np.linspace(0, 1, L + 1); arch = base + .17 * np.sin(np.linspace(0, math.pi, L + 1)); HW = .44; posts = []
    P = lambda i, side, up: W3(*(road[a + i] + side * nrm(i)), arch[i] + up)
    def nrm(i): p, q = road[a + max(0, i - 2)], road[a + min(L, i + 2)]; t = (q - p) / np.hypot(*(q - p)); return np.array([-t[1], t[0]])
    cut = os.environ.get('OMW_CUT'); gone = lambda i: cut and .26 < i / L < .74          # a second picture with the middle of every bridge broken away
    if SNOW:                                             # a stone bridge: cobbled deck, thick parapets under snow
        def stone(a_, b_, w_, h_, m_): o_ = beam(a_, b_, w_, h_); o_.data.materials.clear(); o_.data.materials.append(m_)
        for i in range(0, L + 1, 2):
            for c in range(5): e = -.46 + .184 * c; stone(P(i, e + .006, .03 + rng.uniform(-.008, .008)), P(i, e + .178, .03 + rng.uniform(-.008, .008)), .108, .1, bslab)
        for side in (-1, 1):
            for i in range(0, L - 1, 3):
                k_ = min(L, i + 3); deep = .12 + .62 * abs((i + k_) / L - 1) ** 2.4; stone(P(i, side * .53, .12), P(k_, side * .53, .12), .15, .3, bslab); stone(P(i, side * .53, -deep / 2), P(k_, side * .53, -deep / 2), .17, deep, bslab); stone(P(i, side * .53, .295), P(k_, side * .53, .295), .16, .06 + rng.uniform(0, .02), snowm)
            for i in (0, L): stone(P(i, side * .53, -.2), P(i, side * .53, .46), .24, .24, bslab); stone(P(i, side * .53, .46), P(i, side * .53, .53), .25, .25, snowm)
        continue
    i = 0
    while i <= L:
        j = rng.uniform(-.03, .03)
        if not gone(i): d = .1 * (i % 4) / 2 if cut and .16 < i / L < .84 else 0; beam(P(i, -HW + j, .02 - d), P(i, HW + j, .02 + d * .4), .092, .05)
        i += 2
    for side in (-1, 1):
        for i in range(0, L - 3, 4):
            if gone(i) or gone(i + 4): continue
            beam(P(i, side * .38, -.06), P(min(L, i + 4), side * .38, -.06), .1, .1); beam(P(i, side * HW, .25), P(min(L, i + 4), side * HW, .25), .06, .06); beam(P(i, side * HW, .13), P(min(L, i + 4), side * HW, .13), .04, .045)
        for i in [i for i in np.linspace(0, L, 5).astype(int) if not gone(i)]: beam(P(i, side * HW, -.3 if 0 < i < L else -.1), P(i, side * HW, .36), .1, .1)

# ---------- trees, leaf by leaf ----------
import colorsys
def leafmat(name, a, b_, c):                              # three tones; every tree leans to one of them
    q = Sh(name); t = q.attr('v'); r = q.n('ObjectInfo', out='Random'); col = q.mix(q.ramp(t, 0, .55), C(a), C(b_)); col = q.mix(q.ramp(t, .5, 1), col, C(c)); col = q.mix(q.math('MULTIPLY', r, .4), col, C(b_)); col = q.n('HueSaturation', {'Color': col, 'Hue': q.math('ADD', .49, q.math('MULTIPLY', r, .02)), 'Saturation': 1.08, 'Value': q.math('ADD', .85, q.math('MULTIPLY', r, .3))})
    return q.end(q.n('MixShader', {0: .32, 1: q.n('BsdfDiffuse', {'Color': col}), 2: q.n('BsdfTranslucent', {'Color': col})}))
bk = Sh('bark'); bark = bk.surf(bk.mix(bk.noise(9., 6., rough=.7), C('#3b2c20'), C('#8a745a')), .9, bk.noise(16., 5.), .6, .04)
def tube(a, b_, r0, r1, n_=7):
    a, b_ = np.array(a, float), np.array(b_, float); e = b_ - a; e /= np.linalg.norm(e); u = np.cross(e, [.3, .5, .81]); u /= np.linalg.norm(u); w_ = np.cross(e, u); t = np.linspace(0, 2 * np.pi, n_, endpoint=False)[:, None]; ring = u * np.cos(t) + w_ * np.sin(t); i = np.arange(n_); j = (i + 1) % n_
    return np.r_[a + ring * r0, b_ + ring * r1], np.r_[np.c_[i, j, j + n_], np.c_[i, j + n_, i + n_]]
def leaves(P, N_, size, r):                              # a small folded card for every leaf
    n_ = len(P); d1 = r.standard_normal((n_, 3)); d1 -= (d1 * N_).sum(1)[:, None] * N_; d1 /= np.linalg.norm(d1, axis=1)[:, None]; d2 = np.cross(N_, d1); s_ = (size * r.uniform(.65, 1.3, n_))[:, None]
    v = np.stack([P - d1 * s_, P + d2 * s_ * .55 + N_ * s_ * .18, P + d1 * s_, P - d2 * s_ * .55 + N_ * s_ * .18], 1).reshape(-1, 3); i = np.arange(n_)[:, None] * 4; return v, np.r_[i + [0, 1, 2], i + [0, 2, 3]]
def join(parts): o, V_, F_ = 0, [], []; [(V_.append(v), F_.append(f + sum(len(q[0]) for q in parts[:k]))) for k, (v, f) in enumerate(parts)]; return np.concatenate(V_), np.concatenate(F_)
def broadleaf(seed, count=17000, R_=1., tall=1.75, size=.056):
    r = np.random.default_rng(seed); L_ = 84; u = r.standard_normal((L_, 3)); u[:, 2] = abs(u[:, 2]) * .9 - .25; u /= np.linalg.norm(u, axis=1)[:, None]; reach = r.uniform(.45, 1.12, L_)[:, None]
    lobe = u * reach * [R_, R_, R_ * .78] + [0, 0, tall]; rad = r.uniform(.1, .27, L_) * R_; w_ = rad ** 2; k = r.choice(L_, count, p=w_ / w_.sum()); q = r.standard_normal((count, 3)); q /= np.linalg.norm(q, axis=1)[:, None]; P = lobe[k] + q * (rad[k] * r.uniform(.45, 1.08, count) ** .6)[:, None] * [1, 1, .72]
    N_ = q * .6 + r.standard_normal((count, 3)) * .5 + [0, 0, .55]; N_ /= np.linalg.norm(N_, axis=1)[:, None]; v, f = leaves(P, N_, size, r); lum = np.clip(.36 + .26 * q[:, 2] + .3 * (np.linalg.norm((P - [0, 0, tall]) / R_, axis=1) - .7) + .24 * r.standard_normal(count) + .4 * (r.random(L_)[k] - .5), 0, 1)
    wood_ = [tube((0, 0, -.15), (.04, .02, tall * .62), .095 * R_, .06 * R_)] + [tube((.04, .02, tall * r.uniform(.38, .62)), lobe[j] * [.8, .8, 1], .045 * R_, .012 * R_, 5) for j in range(0, L_, 3)]
    return v, f, np.repeat(lum, 4), join(wood_)
def conifer(seed, count=9000, h=2.5, R_=.62):
    r = np.random.default_rng(seed); tier = 13; k = r.integers(0, tier, count); z = (k + .5) / tier; a = r.uniform(0, 6.28, count) ; arms = 9 + (tier - k) // 2; a = np.round(a / 6.28 * arms) / arms * 6.28 + k * 1.7 + r.normal(0, .13, count); t = r.random(count) ** .6; q = t * (1 - z) ** .85 * R_ * (1 + .12 * np.sin(k * 5 + a * 3)) + .02
    P = np.c_[np.cos(a) * q, np.sin(a) * q, .28 + z * (h - .3) - t * .17 * (1.2 - z) + r.normal(0, .015, count)]; N_ = np.c_[np.cos(a) * .5, np.sin(a) * .5, np.ones(count)] + r.standard_normal((count, 3)) * .35; N_ /= np.linalg.norm(N_, axis=1)[:, None]; v, f = leaves(P, N_, .052, r); return v, f, np.repeat(np.clip(.15 + .65 * t + r.normal(0, .16, count), 0, 1), 4), join([tube((0, 0, -.15), (0, 0, h * .9), .07, .015)])
KINDS = {}
def grow(kind_, seeds, make, mat):
    out = []
    for q in seeds: v, f, lum, (wv_, wf) = make(q); out.append((mesh(kind_, v, f, mat, False, {'v': lum}), mesh(kind_ + '_wood', wv_, wf, bark, True)))
    KINDS[kind_] = out
AMBER = leafmat('amber', '#8a3a0a', '#e8841a', '#ffb83a'); GOLD = leafmat('gold', '#a86a08', '#f2ac18', '#ffdc58'); SCARLET = leafmat('scarlet', '#6e1408', '#cc3a18', '#f2743a'); WINE = leafmat('wine', '#4a0820', '#a01840', '#d84464'); OLIVE = leafmat('olive', '#2e3a10', '#66782a', '#a8ac48'); PINE = leafmat('pine', '#14261a', '#2e4c30', '#5e7c48')
for nm, m_, sd in (('amber', AMBER, (1, 2, 3)), ('gold', GOLD, (4, 5, 6)), ('scarlet', SCARLET, (7, 8)), ('green', OLIVE, (9, 10))): grow(nm, sd, broadleaf, m_)
grow('pine', (11, 12, 13), conifer, PINE); shrub = lambda q: broadleaf(q, 4200, .62, .34, .042)
for nm, m_, sd in (('bush', OLIVE, (21, 22, 23)), ('bushwine', WINE, (24, 25)), ('bushred', SCARLET, (26,)), ('bushgold', GOLD, (27,))): grow(nm, sd, shrub, m_)
def bare(seed, tall=1.75):                               # a leafless crown, every twig furred with frost
    r = np.random.default_rng(seed); parts, tips = [], []
    def limb(a, d, L_, r0, lev):
        d = d / np.linalg.norm(d); m = a + d * L_ * .5 + r.normal(0, .06, 3) * L_; b_ = a + d * L_ + r.normal(0, .1, 3) * L_; n_ = 7 if lev < 2 else 4; parts.append(tube(a, m, r0, r0 * .8, n_)); parts.append(tube(m, b_, r0 * .8, r0 * .58, n_))
        if lev >= 2: q = r.random((26 if lev > 2 else 12, 1)); tips.append(a + (b_ - a) * q)
        if lev == 4: return
        for _ in range((5, 4, 4, 3)[lev]):
            e = d + r.normal(0, .62, 3) * [1, 1, .7] + [0, 0, .12]; limb(a + (b_ - a) * r.uniform(.45, 1), e, L_ * r.uniform(.55, .8), r0 * .52, lev + 1)
    limb(np.array([0, 0, -.1]), np.array([.03, .02, 1.]), tall * .55, .085, 0); P = np.concatenate(tips); P = np.repeat(P, 2, 0) + r.normal(0, .016, (len(P) * 2, 3)); N_ = r.standard_normal((len(P), 3)) + [0, 0, .8]; N_ /= np.linalg.norm(N_, axis=1)[:, None]; v, f = leaves(P, N_, .021, r); return v, f, np.repeat(np.clip(r.normal(.75, .2, len(P)), 0, 1), 4), join(parts)
if SNOW:
    FROST = leafmat('frost', '#8f8f98', '#e2e9f2', '#ffffff'); grow('bare', (31, 32, 33, 34), bare, FROST); grow('pine', (11, 12, 13), lambda q: conifer(q, 11000), leafmat('snowpine', '#16281f', '#3e5a4a', '#ffffff')); TWIG = leafmat('twig', '#5d5146', '#b9bfc8', '#ffffff')
    for nm in ('bush', 'bushfrost'): grow(nm, (21, 22, 23), shrub, TWIG if nm == 'bush' else FROST)
def plant(kind_, x, y, s_, lift=None):
    lib = KINDS[kind_]; a, w_ = lib[rng.integers(len(lib))]; M = Matrix.Translation(W3(x, y, (at(H, x, y)[0] if lift is None else lift))) @ Matrix.Rotation(rng.uniform(0, 6.28), 4, 'Z') @ Matrix.Rotation(rng.normal(0, .05), 4, 'X') @ Matrix.Diagonal((s_, s_, s_ * rng.uniform(.9, 1.1), 1)); put(a, M); put(w_, M)

# ---------- building kit: everything below is modelled, in a local frame (u right, v away, z up) ----------
gw = Sh('greywood'); gv = gw.n('VectorMath', {0: gw.n('TexCoord', out='Object'), 1: (1.2, 10, 10)}, operation='MULTIPLY'); gn = gw.n('TexNoise', {'Vector': gv, 'Scale': 2.4, 'Detail': 6., 'Roughness': .7}); greywood = gw.surf(gw.mix(gw.math('MULTIPLY', gw.n('ObjectInfo', out='Random'), .5), gw.mix(gn, C('#5d5850'), C('#c2bcae')), C('#8f7a5e')), .85, gn, .5, .03)
ss = Sh('slab'); sn = ss.noise(5., 6., rough=.7); slab = ss.surf(ss.mix(ss.math('MULTIPLY', ss.n('ObjectInfo', out='Random'), .55), ss.mix(sn, C('#8c857a'), C('#e2dac8')), C('#a8a49c')), .9, ss.noise(18., 5.), .45, .03)
cl = Sh('canvas'); cu = cl.n('SeparateXYZ', {0: cl.n('TexCoord', out='Object')}, 0); canvas = cl.surf(cl.mix(cl.ramp(cl.math('SINE', cl.math('MULTIPLY', cu, 16.)), -.1, .1), C('#d8c39a'), C('#a5352a')), .9, cl.noise(9., 4.), .3, .03)
cs = Sh('sail'); sail = cs.surf(cs.mix(cs.noise(6., 4.), C('#cbb48a'), C('#f3e6c8')), .9)
iron = Sh('iron').surf(C('#3c3a3a'), .6, spec=.5)
def box(a, b_, w_, h_, mat): o = beam(a, b_, w_, h_); return o
class Site:
    def __init__(s, x, y, turn=0., lift=None): s.o = Vector(W3(x, y, at(H, x, y)[0] if lift is None else lift)); s.R = Matrix.Rotation(turn, 3, 'Z')
    def p(s, u, v, z): return s.o + s.R @ Vector((u, v, z))
    def bar(s, a, b_, w_, h_, mat): o = beam(s.p(*a), s.p(*b_), w_, h_); o.data.materials.clear(); o.data.materials.append(mat); return o
def floor(S_, w_, d_, miss=.14, size=.27):
    for i in range(int(w_ / size)):
        for j in range(int(d_ / size)):
            if rng.random() < miss: continue
            u, v = (i + .5) * size - w_ / 2, (j + .5) * size - d_ / 2; t = rng.uniform(-.012, .02); S_.bar((u - size * .47, v, .02 + t), (u + size * .47, v, .02 + t + rng.normal(0, .012)), size * .94, .07, slab)
def wall(S_, a, b_, h_, broken=.5, th=.13):               # courses of stone, crumbling towards the top
    a, b_ = np.array(a, float), np.array(b_, float); L_ = np.hypot(*(b_ - a)); e = (b_ - a) / L_; prof = 1 - broken * np.clip(.5 + .5 * np.interp(np.linspace(0, 1, 40), np.linspace(0, 1, 6), rng.uniform(-1, 1.2, 6)), 0, 1); z = 0; c = 0
    while z < h_:
        t = (c % 2) * -.12
        while t < L_:
            w_ = rng.uniform(.2, .3); t0, t1 = max(0, t), min(L_, t + w_ - .012); t += w_
            if t1 - t0 < .05 or z > h_ * prof[min(39, int((t0 + t1) / 2 / L_ * 40))]: continue
            p0, p1 = a + e * t0, a + e * t1; S_.bar((p0[0], p0[1], z + .06), (p1[0], p1[1], z + .06), th * rng.uniform(.9, 1.1), .118, slab)
        z += .122; c += 1
def roof(S_, w_, d_, h_, rise, miss=.2):                  # rafters and loose planks on both slopes; the ridge runs along u
    for side in (-1, 1):
        e, r_ = np.array([side * d_ / 2 * 1.12, h_ - rise * .12]), np.array([0, h_ + rise])
        for u in np.linspace(-w_ / 2, w_ / 2, int(w_ / .3) + 1): S_.bar((u, e[0], e[1]), (u, r_[0], r_[1]), .045, .05, wood)
        rows = 5; hole = rng.uniform(-w_ / 2, w_ / 2, 2)
        for q in range(rows):
            m0, m1 = e + (r_ - e) * (q / rows), e + (r_ - e) * ((q + 1.18) / rows); u = -w_ / 2 * 1.08
            while u < w_ / 2 * 1.06:
                pw = rng.uniform(.085, .12)
                if not (rng.random() < miss * .45 or min(abs(hole - u)) < miss * 1.1 * (1 - .12 * q)): lift_ = .035 + .02 * (rows - q) / rows + rng.uniform(0, .015); S_.bar((u, m0[0], m0[1] + lift_), (u + rng.normal(0, .008), m1[0], m1[1] + lift_), pw * .93, .02, greywood)
                u += pw
    S_.bar((-w_ / 2 * 1.08, 0, h_ + rise + .03), (w_ / 2 * 1.08, 0, h_ + rise + .03), .07, .07, wood)
    if SNOW:                                             # a thick quilt of snow, thinner at its ragged edge
        a_, b_ = 49, 41; u, t = np.meshgrid(np.linspace(-1, 1, a_), np.linspace(-1, 1, b_)); wob = nd.gaussian_filter(rng.standard_normal(u.shape), 2.2); wob /= wob.std(); rim_ = np.clip(np.minimum(1.0 - abs(u), 1.0 - abs(t)) * 5 + .12 * wob, 0, 1) ** .5
        z = h_ + rise * (1 - np.sqrt(t * t + .006) * 1.1) + .02 + .13 * rim_ + .012 * wob; v = np.c_[(u * w_ / 2 * 1.11).ravel(), (t * d_ / 2 * 1.13).ravel(), z.ravel()]; i = (np.arange(b_ - 1)[:, None] * a_ + np.arange(a_ - 1)).ravel(); put(mesh('quilt', v, np.c_[i, i + 1, i + a_ + 1, i + a_], snowm, True), Matrix.Translation(S_.o) @ S_.R.to_4x4())
def house(x, y, turn, w_=1.9, d_=1.25, h_=.62, rise=.5, miss=.25):
    S_ = Site(x, y, turn); floor(S_, w_ + .7, d_ + .6, .25); a, b_ = w_ / 2, d_ / 2
    for p, q in (((-a, -b_), (-.18, -b_)), ((.2, -b_), (a, -b_)), ((a, -b_), (a, b_)), ((a, b_), (-a, b_)), ((-a, b_), (-a, -b_))): wall(S_, p, q, h_, .12)
    for p in ((-.18, -b_), (.2, -b_), (-a, -b_), (a, -b_), (a, b_), (-a, b_)): S_.bar((*p, 0), (*p, h_ + .04), .09, .09, wood)
    for v in (-b_, b_): S_.bar((-a, v, h_), (a, v, h_), .08, .07, wood)
    roof(S_, w_, d_, h_, rise, miss); S_.bar((a * .55, b_ * .35, h_), (a * .55, b_ * .35, h_ + rise + .28), .22, .22, slab)
def pillar(S_, u, v, h_, r_=.13):
    m = S_.p(u, v, 0); S_.bar((u - .19, v, .06), (u + .19, v, .06), .38, .12, slab); vv, ff = tube((0, 0, 0), (0, 0, h_), r_, r_ * .9, 14); put(mesh('pillar', vv, ff, slab, True), Matrix.Translation(m))
    if h_ > 1: S_.bar((u - .17, v, h_ + .05), (u + .17, v, h_ + .05), .34, .12, slab)
    else: put(BLOCKS[rng.integers(16)], Matrix.Translation(S_.p(u, v, h_)) @ Matrix.Diagonal((r_, r_, .08, 1)))
def hall(x, y, turn=.1):                                 # an old hall: paving, column stumps, an arch still standing
    S_ = Site(x, y, turn); floor(S_, 2.5, 1.7, .16)
    for u, v, q in ((-1.0, -.6, .35), (-1.0, .6, 1.15), (-.35, .6, 1.15), (.35, .6, .6), (1.0, .6, .3), (.35, -.6, .22), (1.0, -.6, .8)): pillar(S_, u, v, q)
    S_.bar((-1.2, .6, 1.24), (-.15, .6, 1.24), .3, .14, slab); wall(S_, (.1, .85), (1.25, .85), .7, .8); vv, ff = tube((0, 0, 0), (1., .12, 0), .12, .115, 14); put(mesh('fallen', vv, ff, slab, True), Matrix.Translation(S_.p(-.55, -.15, .15)))
SAILS = []
def mill(x, y):
    S_ = Site(x, y, 0); q = 12; base = .62; top_ = .4; h_ = 1.55; z = 0; c = 0
    while z < h_:
        r_ = base + (top_ - base) * z / h_
        for i in range(q): a0, a1 = (i + .5 * (c % 2)) / q * 6.283, (i + .94 + .5 * (c % 2)) / q * 6.283; S_.bar((math.cos(a0) * r_, math.sin(a0) * r_, z + .06), (math.cos(a1) * r_, math.sin(a1) * r_, z + .06), .12, .125, slab)
        z += .13; c += 1
    for lay in range(4):                                 # shingled cap
        for i in range(18): a = (i + .5 * (lay % 2)) / 18 * 6.283; r0, r1 = .56 * (1 - lay / 4.2), .56 * (1 - (lay + 1.35) / 4.2); S_.bar((math.cos(a) * r0, math.sin(a) * r0, h_ + lay * .13), (math.cos(a) * max(0, r1), math.sin(a) * max(0, r1), h_ + (lay + 1.3) * .13), .19 * (1 - lay / 5), .03, wood)
    hub = np.array([0, -.62, h_ + .06]); S_.bar((0, -.2, hub[2]), tuple(hub), .1, .1, wood)
    was = set(COL.objects); at_ = S_.p(*hub)
    for i in range(4):
        a = .5 + i * math.pi / 2; e = np.array([math.cos(a), 0, math.sin(a)]); t = np.array([-math.sin(a), 0, math.cos(a)]); S_.bar(tuple(hub), tuple(hub + e * 1.28), .055, .05, wood)
        for q_ in np.linspace(.3, 1.25, 9): S_.bar(tuple(hub + e * q_ + [0, -.02, 0]), tuple(hub + e * q_ + t * .32 + [0, -.02, 0]), .025, .02, wood)
        for q_ in (.16, .31): S_.bar(tuple(hub + e * .28 + t * q_), tuple(hub + e * 1.26 + t * q_), .025, .025, wood)
        for q_ in np.linspace(.36, 1.2, 8):
            S_.bar(tuple(hub + e * q_ + t * .03 + [0, .015, 0]), tuple(hub + e * q_ + t * (.3 if rng.random() > .2 else .16) + [0, .015, 0]), .115, .008, sail)
    SAILS.extend(o for o in COL.objects if o not in was); print('hub', at_.x, -at_.y * SE - at_.z * CE, flush=True)
    S_.bar((-.13, -.62, .02), (-.13, -.6, .52), .05, .05, wood); S_.bar((.13, -.62, .02), (.13, -.6, .52), .05, .05, wood); S_.bar((0, -.6, 0), (0, -.58, .5), .22, .03, greywood)
def well(x, y):
    S_ = Site(x, y, 0)
    for c in range(3):
        for i in range(9): a0, a1 = (i + .5 * (c % 2)) / 9 * 6.283, (i + .94 + .5 * (c % 2)) / 9 * 6.283; S_.bar((math.cos(a0) * .3, math.sin(a0) * .3, c * .12 + .05), (math.cos(a1) * .3, math.sin(a1) * .3, c * .12 + .05), .13, .115, slab)
    for u in (-.36, .36): S_.bar((u, 0, 0), (u, 0, .88), .07, .07, wood)
    S_.bar((-.36, 0, .62), (.36, 0, .62), .06, .06, wood); T_ = Site(x, y, 0); roof(T_, .95, .6, .84, .24, .0)
def tent(x, y, turn=0., s_=1.):
    S_ = Site(x, y, turn); a, b_, h_ = .8 * s_, .62 * s_, .95 * s_; u, t = np.meshgrid(np.linspace(-1, 1, 25), np.linspace(-1, 1, 25)); sag = .06 * np.cos(u * math.pi * 2) * (1 - abs(t)); v = np.c_[(u * a).ravel(), (t * b_ * (1 + .12 * abs(t))).ravel(), (h_ * (1 - abs(t) ** .85) - sag * abs(t)).ravel()]; i = (np.arange(24)[:, None] * 25 + np.arange(24)).ravel()
    put(mesh('tent', v, np.c_[i, i + 1, i + 26, i + 25], canvas, True), Matrix.Translation(S_.o) @ S_.R.to_4x4())
    for u_ in (-a, a): S_.bar((u_ * 1.02, 0, 0), (u_ * 1.02, 0, h_ + .14), .05, .05, wood)
    for u_, v_ in ((-a, -b_), (a, -b_), (-a, b_), (a, b_)): S_.bar((u_, v_ * 1.1, .02), (u_ * 1.2, v_ * 1.5, .0), .015, .015, wood); S_.bar((u_ * 1.2, v_ * 1.5, -.05), (u_ * 1.22, v_ * 1.55, .1), .03, .03, wood)
def logs(x, y, turn=0., n_=5):
    S_ = Site(x, y, turn)
    for i in range(n_): lay = i // 3; v = (i % 3) * .2 + lay * .1; vv, ff = tube((-.62 + rng.uniform(-.08, .08), v, .1 + lay * .17), (.62 + rng.uniform(-.08, .08), v + rng.normal(0, .02), .1 + lay * .17), .1, .09, 12); put(mesh('log', vv, ff, bark, True), Matrix.Translation(S_.o) @ S_.R.to_4x4())
def crate(x, y, s_=.26, turn=None):
    S_ = Site(x, y, rng.uniform(0, 1.5) if turn is None else turn)
    for z in np.linspace(.12, .88, 4): S_.bar((-s_ / 2, 0, z * s_), (s_ / 2, 0, z * s_), s_, s_ * .235, greywood)
    for u in (-1, 1):
        for v in (-1, 1): S_.bar((u * s_ / 2, v * s_ / 2, 0), (u * s_ / 2, v * s_ / 2, s_ * 1.03), .035, .035, wood)
def fence(pts):
    for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
        k_ = max(1, int(np.hypot(xb - xa, yb - ya) / .5)); P_ = [(xa + (xb - xa) * i / k_, ya + (yb - ya) * i / k_) for i in range(k_ + 1)]
        for i, (px, py) in enumerate(P_):
            a = Vector(W3(px, py, at(H, px, py)[0])); beam(a, a + Vector((rng.normal(0, .03), rng.normal(0, .03), .42)), .06, .06)
            if i < k_ and rng.random() > .2: b_ = Vector(W3(*P_[i + 1], at(H, *P_[i + 1])[0])); [beam(a + Vector((0, 0, z)), b_ + Vector((0, 0, z + rng.normal(0, .05))), .035, .05) for z in (.16, .32)]
def glow(name, col, power): q = Sh(name); return q.end(q.n('Emission', {'Color': C(col), 'Strength': power}))
def lamp(x, y):
    S_ = Site(x, y, 0); S_.bar((0, 0, -.1), (0, 0, .92), .05, .05, wood); S_.bar((-.02, 0, .88), (.24, 0, .88), .04, .04, wood); S_.bar((.2, 0, .66), (.2, 0, .82), .1, .1, LAMP); S_.bar((.2, 0, .82), (.2, 0, .85), .14, .14, iron); S_.bar((.2, 0, .64), (.2, 0, .66), .12, .12, iron); S_.bar((.1, 0, .92), (.27, 0, .92), .06, .04, snowm)
def fir(x, y, s_=1.):                                    # the great winter fir: baubles, a star, a ring of trodden snow
    v, f, lum, (wv_, wf) = conifer(77, 42000, 3.5, 1.0); M = Matrix.Translation(W3(x, y, at(H, x, y)[0])) @ Matrix.Diagonal((s_, s_, s_, 1)); put(mesh('fir', v, f, leafmat('firm', '#0f2a1c', '#2c5a3c', '#f2f7ff'), False, {'v': lum * .86}), M); put(mesh('firw', wv_, wf, bark, True), M); bv, bf = icos(3)
    lib = [mesh('ball', bv, bf, Sh('b' + c).surf(C(c), .25, spec=.8)) for c in ('#d01c1c', '#f2b41e', '#2f7ad0', '#e8e8f0')] + [mesh('light', bv, bf, glow('li', '#ffd070', 6))]
    for i in range(150): z = rng.uniform(.03, .95); a = i * 2.4; q = (1 - z) ** .85 * 1.02 + .03; k_ = .05 if i % 3 else .032; put(lib[i % 3 if i % 4 else 3] if i % 3 else lib[4], M @ Matrix.Translation((math.cos(a) * q, math.sin(a) * q, .3 + z * 3.2 - .16 * (1.2 - z))) @ Matrix.Diagonal((k_, k_, k_, 1)))
    gold = glow('star', '#ffcf4a', 2.5)
    for i in range(5): a = i * 1.2566 + 1.571; o_ = M @ Matrix.Translation((0, 0, 3.62)); beam(o_ @ Vector((0, 0, 0)), o_ @ Vector((math.cos(a) * .2, 0, math.sin(a) * .2)), .07, .05).data.materials[0] = gold
def gifts(x, y):
    for i in range(6):
        c = ['#b81f24', '#1f7a3c', '#6a2a96', '#d8931c', '#2458b0', '#b81f24'][i]; m = Sh('g' + c).surf(C(c), .55); S_ = Site(x + rng.normal(0, .3), y + rng.normal(0, .16), rng.uniform(0, 1.5)); z = rng.uniform(.13, .24); w_ = rng.uniform(.18, .3); rb = Sh('rb').surf(C('#f6e6b0'), .5)
        S_.bar((-w_ / 2, 0, z / 2), (w_ / 2, 0, z / 2), w_ * .85, z, m); S_.bar((-w_ / 2 - .004, 0, z / 2), (w_ / 2 + .004, 0, z / 2), .04, z + .012, rb); S_.bar((0, -w_ * .43, z / 2), (0, w_ * .43, z / 2), .04, z + .012, rb)
        if i % 2: S_.bar((-w_ * .38, .01, z + .015), (w_ * .3, .01, z + .015), w_ * .6, .03, snowm)
def chapel(x, y, turn=0.):
    house(x + .35, y, turn, 2.2, 1.3, .8, .62, 0); S_ = Site(x - 1.05, y - .05, turn); a = .4
    for p, q in (((-a, -a), (a, -a)), ((a, -a), (a, a)), ((a, a), (-a, a)), ((-a, a), (-a, -a))): wall(S_, p, q, 1.95, .0, .16)
    for z in (1.0, 1.5): S_.bar((-.07, -a - .09, z), (.07, -a - .09, z), .03, .26, LAMP)
    n_ = 24; lay = 18; vv, ff = [], []
    for j in range(lay + 1): q = j / lay; rr = .66 * (1 - q) + .01; vv += [(math.copysign(min(abs(math.cos(t)) * 1.3, 1), math.cos(t)) * rr, math.copysign(min(abs(math.sin(t)) * 1.3, 1), math.sin(t)) * rr, 1.95 + 1.25 * q + .03 * math.sin(t * 5 + j)) for t in np.linspace(0, 6.283, n_, endpoint=False)]
    for j in range(lay): ff += [(j * n_ + i, j * n_ + (i + 1) % n_, (j + 1) * n_ + (i + 1) % n_, (j + 1) * n_ + i) for i in range(n_)]
    put(mesh('spire', vv, ff, snowm, True), Matrix.Translation(S_.o) @ S_.R.to_4x4()); S_.bar((0, 0, 3.15), (0, 0, 3.5), .03, .03, iron)
LAMP = glow('lamp', '#ffb040', 5)
MAKE = {'lamp': lamp, 'fir': fir, 'gifts': gifts, 'chapel': chapel, 'mill': mill, 'hall': hall, 'house': house, 'well': well, 'tent': tent, 'logs': logs, 'crate': crate, 'fence': lambda *p: fence(p)}
kind = np.array(K['kind']).reshape(K['rows'], K['cols']); liftT = np.array(K['lift']).reshape(kind.shape)
keep = [(x + u * p, y + v * q - at(H, x + u * p, y + v * q)[0]) for x, y, p, q in D['zones'] for u in np.linspace(-1, 1, 9) for v in (-.7, 0, .8) if u * u + v * v < 1.2]
keep += [(p[0], p[1] - l) for p, l in zip(road[::3], rh[::3])]; keep += [(p[0], p[1] - l - .5) for p, l in zip(road[::3], rh[::3])]; keep += [(x + a, y + .1) for x, y, q in D['clear'] for a in np.linspace(-q * .8, q * .8, 5)]; keep = np.array(keep)      # nor in front of a building
def hides(x, y, h, w_): f = y - at(H, x, y)[0]; return ((abs(keep[:, 0] - x) < w_ * .5 + .04) & (keep[:, 1] < f + .12) & (keep[:, 1] > f - h * .97)).any()      # would it stand in front of the road or a building plot?
def free(x, y, r):
    if any(((x - a) / (p + r + .25)) ** 2 + ((y - b) / (q + r + .25)) ** 2 < 1 for a, b, p, q in D['zones']): return False
    return at(dRoad, x, y)[0] > .72 + r * .3 and at(dRiver, x, y)[0] > 1.0 + r * .25 and at(steep, x, y)[0] < 1.0
spots = [(x, y, .5) for x, y in D['fires']] + [tuple(q) for q in D['clear']]
for nm, *args in D['props']: MAKE[nm](*args)
DRAFT = os.environ.get('OMW_TREES')                    # propose trees inside the board; keep the good ones in citadel.json, walkers go round them
nt = 0; forest = field(1.6, 31); woods = []
def tree(kind_, x, y, s_):                              # what would stand in or right before the citadel is left out, but only after it was drawn by lot
    global nt; n_ = len(COL.objects); plant(kind_, x, y, s_); u, v = x - CX, y - at(H, x, y)[0] - CY + at(H, CX, CY)[0]
    if abs(u) < 1.75 and -.75 < v < (.95 if kind_.startswith('bush') else 2.6) and (v > 0 or abs(u) < 1.6): [bpy.data.objects.remove(o) for o in list(COL.objects)[n_:]]; print('no', kind_, round(x, 2), round(y - at(H, x, y)[0], 2)); return
    woods.append((x, y, s_, kind_)); nt += 1
for nm, x, y, s_ in D['trees']: tree(nm, x, y, s_); spots.append((x, y, s_ * .7))
TREES = ['bare', 'bare', 'pine', 'bare', 'bare', 'bare', 'pine'] if SNOW else ['amber', 'gold', 'amber', 'gold', 'scarlet', 'green', 'pine']; BUSH = ['bush', 'bushfrost', 'bushfrost', 'bush', 'bushfrost', 'bushfrost'] if SNOW else ['bush', 'bush', 'bushwine', 'bushred', 'bush', 'bushgold']
for _ in range(9000):
    x, y = rng.uniform(VIEW[0] - .8, VIEW[2] + .8), rng.uniform(-1.2, VIEW[3] + 2.2); out = x < -.6 or x > 32 or y > 14.6 or y < .2; pines = at(forest, x, y)[0] > .35
    kind_ = 'pine' if (pines and rng.random() < .75) else TREES[rng.integers(6)]; s_ = rng.uniform(.8, 1.12) if kind_ != 'pine' else rng.uniform(.75, 1.15); R_ = (1.0 if kind_ != 'pine' else .55) * s_; s_ *= 1 if out else .82; R_ *= 1 if out else .82; tall = 2.3 * s_ * CE + R_ * SE * .6
    r = R_ * (.62 if out else .8); near = any((a - x) ** 2 + ((b - y) * 1.25) ** 2 < (r + c * .85) ** 2 for a, b, c in spots)
    if not near and (out or (DRAFT and rng.random() < .07)) and free(x, y, r * .45) and not hides(x, y, tall, R_ * 2): tree(kind_, x, y, s_); spots.append((x, y, r)); continue
    kind_ = BUSH[rng.integers(6)]; s_ = rng.uniform(.4, .95); r = .5 * s_
    if rng.random() < .035 and free(x, y, r * .8) and not hides(x, y, .55 * s_, s_) and not any((a - x) ** 2 + (b - y) ** 2 < (r + c * .8) ** 2 for a, b, c in spots): tree(kind_, x, y, s_); spots.append((x, y, r))
json.dump([[round(float(x), 2), round(float(y - at(H, x, y)[0]), 2), round(float(s_), 2), k_] for x, y, s_, k_ in woods], open(os.path.join(WORK, 'woods.json'), 'w'))      # every tree and bush as the picture shows it, for the swaying in art-alive.js
if DRAFT: json.dump([[k_, round(float(x), 2), round(float(y), 2), round(float(s_), 2)] for x, y, s_, k_ in woods if s_ > .6 and not k_.startswith('bush') and -.6 < x < 32 and .2 < y < 14.6], open(os.path.join(WORK, 'trees.json'), 'w'))
# ---------- fallen leaves, thickest under the trees that dropped them ----------
P, V_ = [], []; tone = {'amber': ('#d9701a', '#e89a2c'), 'gold': ('#e8a81c', '#c98a1c'), 'scarlet': ('#c23a18', '#e0602a'), 'bushwine': ('#98183c', '#c03050'), 'bushred': ('#c23a18', '#e0602a')}
for x, y, s_, k_ in woods if not SNOW else []:
    if k_ not in tone: continue
    m = int((420 if k_[0] != 'b' or k_ not in ('bushwine', 'bushred') else 40) * s_); a = rng.uniform(0, 6.28, m); q = rng.exponential(.8, m) * s_ + .25; px, py = x + np.cos(a) * q + .35 * s_, y + np.sin(a) * q * .8 + .1; P.append(np.c_[px, py]); V_.append(np.array([C(tone[k_][i])[:3] for i in rng.integers(0, 2, m)]))
if P:
    P, V_ = np.concatenate(P), np.concatenate(V_); ok = (at(dRiver, P[:, 0], P[:, 1]) > .8) & (at(steep, P[:, 0], P[:, 1]) < 1.2); P, V_ = P[ok], V_[ok]; m = len(P); N_ = rng.standard_normal((m, 3)) * .3 + [0, 0, 1]; N_ /= np.linalg.norm(N_, axis=1)[:, None]
    v, f = leaves(np.c_[P[:, 0], -P[:, 1] / SE, at(H, P[:, 0], P[:, 1]) / CE + .035 + .03 * rng.random(m)], N_, .05, rng); q = Sh('litter'); put(mesh('litter', v, f, q.surf(q.attr('tint', 'Color'), .8), False, {'tint': np.repeat(V_ * rng.uniform(.7, 1.2, (m, 1)), 4, 0)}))
for _ in range(1500):                                  # stones strewn on the bare earth
    x, y = rng.uniform(VIEW[0], VIEW[2]), rng.uniform(.2, VIEW[3])
    if at(GREEN, x, y)[0] > .4 or at(dRoad, x, y)[0] < .42 or at(dRiver, x, y)[0] < 1.: continue
    s_ = rng.choice([.03, .05, .09], p=[.55, .35, .1]); block(x, y, at(H, x, y)[0], s_ * 1.3, s_, s_ * .8, rng.uniform(0, 6), STONES)
print('blocks', nb, 'trees', nt, 'objects', len(bpy.data.objects), flush=True)

# ---------- the foot of the citadel: earth banked against its terrace, rubble, tufts, and the shadow of the walls ----------
rng = np.random.default_rng(77); base = at(H, CX, CY)[0]; m = 220; ring = np.linspace(.5, 1.5, 26); a = np.linspace(0, 6.2832, m, endpoint=False); wob = nd.gaussian_filter1d(rng.standard_normal(m), 3, mode='wrap'); wob /= wob.std(); fine_ = nd.gaussian_filter1d(rng.standard_normal(m), 1.2, mode='wrap')
bank_ = lambda q, i: (.11 + .035 * wob[i] + .03 * fine_[i]) * np.clip(1 - max(q - 1., 0) / .36, 0, 1) ** 1.3 * (1 if not SNOW else 1.25) * np.clip(abs(a[i] - 2.3) / .5 - .7, 0, 1)      # not over the steps
bx = np.array([[CX + 1.32 * q * math.cos(t) for t in a] for q in ring]).ravel(); by = np.array([[CY + .02 + .62 * q * math.sin(t) for t in a] for q in ring]).ravel(); bl = at(H, bx, by) + np.array([[bank_(q, i) for i in range(m)] for q in ring]).ravel() - .012 + rng.normal(0, .004, len(bx))
i = (np.arange(25)[:, None] * m + np.arange(m)).ravel(); j = (np.arange(25)[:, None] * m + (np.arange(m) + 1) % m).ravel(); one = np.ones(len(bx)); put(mesh('bank', np.c_[bx, -by / SE, bl / CE], np.c_[i, j, j + m, i + m][:, ::-1][~np.isin(i % m, np.flatnonzero((a > 1.85) & (a < 2.75)))], ground if not SNOW else snowm, True, {'green': np.array([[.12 if 1.75 < t < 3. else .45 + .16 * w_ for t, w_ in zip(a, wob)] for q in ring]).ravel(), 'pad': one * 9, 'road': one * 9, 'river': one * 9, 'steep': one * 0}))
def tufts(n_, lo, hi, tall):
    t = rng.uniform(0, 6.2832, n_ // 26); t = t[(t < 1.8) | (t > 2.85)]; q = rng.uniform(lo, hi, len(t)); t, q = np.repeat(t, 26), np.repeat(q, 26); x = CX + 1.32 * q * np.cos(t) + rng.normal(0, .035, len(t)); y = CY + .02 + .62 * q * np.sin(t) + rng.normal(0, .025, len(t)); k = len(x)
    idx = np.clip((court(x, y) - .5) / 25 * 625, 0, 25); l = at(H, x, y) + nd.map_coordinates((bl - at(H, bx, by)).reshape(26, m), [idx, t / 6.2832 * m], order=1, mode='wrap'); f_ = rng.uniform(0, 6.28, k); w_ = .008 + .007 * rng.random(k); h = tall * rng.uniform(.5, 1.3, k); ln = rng.uniform(.02, .11, k)
    p0 = np.c_[x - np.cos(f_) * w_, -y / SE - np.sin(f_) * w_, l / CE - .02]; p1 = np.c_[x + np.cos(f_) * w_, -y / SE + np.sin(f_) * w_, l / CE - .02]; p2 = np.c_[x - np.sin(f_) * ln, -y / SE + np.cos(f_) * ln, l / CE + h]; u = rng.random((k, 1)); tip = (lush * u + dry * (1 - u)) * rng.uniform(.7, 1.3, (k, 1)) * 1.2
    put(mesh('tufts', np.stack([p0, p1, p2], 1).reshape(-1, 3), np.arange(3 * k).reshape(-1, 3), blade, False, {'tint': np.stack([tip * .5, tip * .5, tip], 1).reshape(-1, 3)}))
tufts(6500 if not SNOW else 1500, .84, 1.16, .17); tufts(2600 if not SNOW else 900, 1.1, 1.5, .15)
for _ in range(95):                                    # rubble and fallen facing stones
    t = rng.uniform(0, 6.2832); q = 1.03 + abs(rng.normal(0, .2)); x, y = CX + 1.32 * q * math.cos(t), CY + .02 + .62 * q * math.sin(t); s_ = rng.choice([.025, .045, .075, .11], p=[.45, .3, .17, .08])
    if 1.8 < t < 2.85 and s_ > .03: continue
    block(x, y, at(H, x, y)[0] + (.05 if q < 1.15 else 0), s_ * 1.4, s_, s_ * .8, rng.uniform(0, 6), BLOCKS if s_ > .07 else STONES)
def unseen(v, f): o = put(mesh('wall', v, f, bark, False)); o.visible_camera = False; o.visible_glossy = False
def drum(x, y, rx, ry, z0, z1, n_=28): t = np.linspace(0, 6.2832, n_, endpoint=False); c_ = np.c_[x + rx * np.cos(t), -y / SE + ry * np.sin(t)]; v = np.r_[np.c_[c_, np.full(n_, z0)], np.c_[c_, np.full(n_, z1)], [[x, -y / SE, z1]]]; i = np.arange(n_); j = (i + 1) % n_; f = np.r_[np.c_[i, j, j + n_], np.c_[i, j + n_, i + n_], np.c_[i + n_, j + n_, np.full(n_, 2 * n_)]]; unseen(v, f)
b0 = base / CE - .1; drum(CX + .02, CY - .1, .93, .55, b0, b0 + 3.3, 4 * 7)
for u, v, z in ((-.8, -.05, 3.6), (-.15, -.42, 4.1), (.88, -.2, 3.9), (.3, .3, 3.3)): drum(CX + u, CY + v, .24, .24, b0, b0 + z, 12)

MILL = os.environ.get('OMW_MILL')                      # the mill without its sails (bare), or the sails alone on nothing (sails): the game turns them
if MILL:
    for o in (list(SAILS) if MILL == 'bare' else [o for o in COL.objects if o not in set(SAILS)]): bpy.data.objects.remove(o)
    if MILL == 'sails': sc.render.film_transparent = True
if os.environ.get('OMW_SIGN'):                         # only the builder's sign, on nothing: OMW_SIGN=plain|high, crop -0.5 -0.9 0.5 0.3
    for o in list(COL.objects): bpy.data.objects.remove(o)
    H = H * 0; S_ = Site(0, 0, 0); S_.bar((0, 0, -.05), (0, .0, .72), .07, .07, wood)
    for i, z in enumerate((.62, .76, .9)): S_.bar((-.27 + .02 * (i % 2), -.05, z), (.27 + .02 * (i % 2), -.05, z), .035, .135, sail)
    for u in (-.2, .2): S_.bar((u, -.075, .55), (u, -.075, .97), .05, .03, wood)
    S_.bar((-.05, -.1, .6), (.05, -.1, .84), .05, .055, wood); S_.bar((-.06, -.115, .9), (.15, -.115, .815), .075, .11, iron)      # a hammer
    if os.environ['OMW_SIGN'] == 'high': fl = Sh('flag'); S_.bar((.27, 0, .0), (.27, 0, 1.35), .035, .035, wood); vv = [(.28, 0, 1.33), (.28, 0, 1.06), (.66, .03, 1.2)]; put(mesh('flag', [tuple(S_.p(*q)) for q in vv], [[0, 1, 2]], fl.surf(C('#2f86c8'), .8), False))
    if os.environ['OMW_SIGN'] == 'lamp':                   # a street lantern: stone foot, iron post, a glass lamp on a bracket (crop -0.5 -1.3 0.7 0.3)
        for o in list(COL.objects): bpy.data.objects.remove(o)
        gl = glow('glass', '#ffd9a0', .85); top = lambda x, z, r0, r1, h, m, n=8: put(mesh('t', *tube((x, 0, z), (x, 0, z + h), r0, r1, n), m, True))
        top(0, 0, .13, .11, .07, slab); top(0, .07, .09, .07, .06, slab); top(0, .12, .034, .024, .98, iron); top(0, .2, .05, .04, .05, iron); top(0, 1.08, .045, .012, .08, iron)
        S_.bar((0, 0, 1.03), (.25, 0, 1.03), .03, .03, iron); S_.bar((.02, 0, .86), (.16, 0, 1.02), .022, .022, iron); S_.bar((.23, 0, .96), (.23, 0, 1.03), .016, .016, iron)
        top(.23, .74, .05, .078, .17, gl, 6); top(.23, .71, .04, .055, .035, iron, 6); top(.23, .905, .1, .02, .065, iron, 6)
        for a in np.arange(0, 6.2, 1.0472): S_.bar((.23 + math.cos(a) * .05, math.sin(a) * .05, .74), (.23 + math.cos(a) * .079, math.sin(a) * .079, .91), .012, .012, iron)
    if os.environ['OMW_SIGN'] == 'mine':
        for o in list(COL.objects): bpy.data.objects.remove(o)
        red = Sh('lamp'); red_ = red.surf(C('#ff3a20'), .3, spec=.6); vv, ff = icos(4); put(mesh('body', vv * [.36, .36, .15] + [0, 0, .1], ff, iron)); put(mesh('lamp', vv * .075 + [0, 0, .27], ff, red_)); tv, tf = tube((0, 0, .02), (0, 0, .12), .41, .37, 28); put(mesh('rim', tv, tf, wood, True))
        for a in np.arange(0, 6.2, 1.047): put(mesh('stud', vv * .045 + [math.cos(a) * .25, math.sin(a) * .25, .21], ff, slab))
    sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'
# ---------- light and camera ----------
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.5 if SNOW else 5.2; sun.angle = math.radians(.9); sun.color = (1, .93, .82) if SNOW else (1, .9, .74); o = bpy.data.objects.new('sun', sun); COL.objects.link(o); o.rotation_euler = Vector((-.6, -.8, 1.) if os.environ.get('OMW_SIGN') else (-1, .5, .95) if SNOW else (-1, .45, 1.25)).to_track_quat('Z', 'Y').to_euler()
wl = bpy.data.worlds.new('sky'); sc.world = wl; wl.use_nodes = True; wl.node_tree.nodes['Background'].inputs[0].default_value = (.52, .66, 1, 1); wl.node_tree.nodes['Background'].inputs[1].default_value = .52 if SNOW else .5
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; x0, y0, x1, y1 = CROP or VIEW; cam.clip_end = 400
co.rotation_euler = (math.pi / 2 - EL, 0, 0); co.location = Vector(W3((x0 + x1) / 2, (y0 + y1) / 2, 0)) + Vector((0, -CE, SE)) * 90; r = sc.render
r.resolution_x, r.resolution_y = round((x1 - x0) * PPT), round((y1 - y0) * PPT); cam.ortho_scale = max(x1 - x0, y1 - y0)
r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 5; cy.transparent_max_bounces = 24; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; r.threads_mode = 'FIXED'; r.threads = 4
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if os.environ.get('OMW_SIGN') or MILL == 'sails' else 'RGB'; r.filepath = os.path.join(WORK, 'crop.png' if CROP else 'render.png'); bpy.ops.render.render(write_still=True)
