"""Step 2: build the land in Blender (pip install bpy) and render it.
   usage: python tools/world/scene.py <work dir> <pixels per tile> <samples> [x0 y0 x1 y1 crop in tiles]     (OMW_MAP=<id> picks the map)
   A tile is square on the finished picture and `lift` raises a spot by exactly that many tiles, whatever the camera angle."""
import bpy, sys, os, json, math
import numpy as np
from scipy import ndimage as nd
from mathutils import Matrix, Vector
WORK, PPT, SPP = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); CROP = [float(v) for v in sys.argv[4:8]]
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, '..', 'src', 'art')
MAPID = os.environ.get('OMW_MAP', 'citadel'); D = json.load(open(os.path.join(HERE, MAPID + '.json'))); K = json.load(open(os.path.join(WORK, 'kinds.json')))
Z = np.load(os.path.join(WORK, MAPID + '.npz')); H, steep, dRoad, dRiver, road, river, rh = [Z[k] for k in ('H', 'steep', 'dRoad', 'dRiver', 'road', 'river', 'rh')]; X0, Y0, RES = float(Z['x0']), float(Z['y0']), int(Z['res'])
VIEW = tuple(D.get('view', (-3.7, -3.1, 34.7, 17.9))); WIDE = os.environ.get('OMW_WIDE'); INNER = VIEW      # more land all round, for the zoomed-out view: what the picture already shows keeps its trees (OMW_WIDE=<its woods.json>), new ones grow outside
if WIDE: E_ = json.load(open(os.path.join(HERE, 'wide.json')))[MAPID]; VIEW = tuple(E_['view'])
SIZE = (VIEW[2] - VIEW[0]) * (VIEW[3] - VIEW[1]) / ((INNER[2] - INNER[0]) * (INNER[3] - INNER[1])); within = lambda x, y, q=0.: (x > INNER[0] + q) & (x < INNER[2] - q) & (y > INNER[1] + q) & (y < INNER[3] - q)
EASTEND = D['cols']                       # the picture, in tile-centre coordinates (also in src/art-world3d.js)
EL = math.radians(43); SE, CE = math.sin(EL), math.cos(EL)
rng = np.random.default_rng(11)
W3 = lambda x, y, l: (x, -y / SE, l / CE)              # game tile + lift -> Blender
at = lambda A, x, y: nd.map_coordinates(A, [np.atleast_1d((np.asarray(y) - Y0) * RES), np.atleast_1d((np.asarray(x) - X0) * RES)], order=1, mode='nearest')
WATER = -.2; WINTER = D.get('theme') == 'winter'; SNOW = D.get('theme') == 'snow' or WINTER; WILD = D.get('theme') == 'jungle'; BLOOM = D.get('theme') == 'bloom'; STORM = D.get('theme') == 'storm'; DUNE = D.get('theme') == 'desert'; FALL = D.get('theme') == 'autumn'; LAT = D.get('theme') == 'latium'; RUIN = LAT or D.get('theme') == 'ruins'; SKY = D.get('theme') == 'sky'; HARB = D.get('theme') == 'harbour'; GARD = D.get('theme') == 'garden'; SEA = STORM or HARB or D.get('theme') == 'lagoon'      # storm: the same coast under rain clouds
if GARD: WATER = -.02      # ponds full to the brim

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
if (WIDE or WINTER) and SNOW: GREEN = GREEN * 0
if WILD:                                                # moss and grass nearly everywhere, bare earth in patches and beside the road
    GREEN = np.clip(1.02 + .3 * field(.8, 3) + .16 * field(.25, 4), 0, 1) * np.clip((dRoad - .36 - .12 * field(.35, 6)) / .3, 0, 1) * np.clip((dRiver - .85) / .3, 0, 1) * (1 - .3 * np.clip((1.05 - CLEARING - .1 * field(.35, 43)) / .3, 0, 1))
if BLOOM:                                               # a kept lawn, a little earth only along the road
    GREEN = np.clip(1.15 + .22 * field(.8, 3) + .1 * field(.25, 4), 0, 1) * np.clip((dRoad - .4 - .05 * field(.35, 6)) / .2, 0, 1) * np.clip((dRiver - .6) / .12, 0, 1)      # grass down to the water
if FALL:                                                # deep meadows right down to the brook
    GREEN = np.clip(1.12 + .22 * field(.8, 3) + .1 * field(.25, 4), 0, 1) * np.clip((dRoad - .4 - .05 * field(.35, 6)) / .2, 0, 1) * np.clip((dRiver - .68) / .14, 0, 1)
if SKY:                                                 # deep meadows to the very edge
    GREEN = np.clip(1.14 + .2 * field(.8, 3) + .1 * field(.25, 4), 0, 1) * np.clip((dRoad - .4 - .05 * field(.35, 6)) / .2, 0, 1) * np.clip((dRiver - .5 - .05 * field(.2, 5)) / .12, 0, 1)
if RUIN:                                                # grass through every street; round the fountain the paving still holds
    PLAZA = H * 0 + 9; OLDWAY = H * 0 - 9
    GREEN = np.clip(1.12 + .2 * field(.8, 3) + .1 * field(.25, 4), 0, 1) * np.clip((np.hypot((gx - 13) / 2.5, (gy - 6.9) / 1.75) + .06 * field(.5, 12) - .8) / .3, .12, 1) * np.clip((dRoad - .4 - .07 * field(.35, 6)) / .22, 0, 1) * np.clip((PLAZA - .98) / .2, 0, 1) * np.clip((1.12 - OLDWAY) / .2, 0, 1)
if SEA:                                                 # meadows inland, white sand round every shore
    GREEN = np.clip(1.12 + .22 * field(.8, 3) + .1 * field(.25, 4), 0, 1) * np.clip((dRoad - .4 - .05 * field(.35, 6)) / .2, 0, 1) * np.clip((dRiver - 1.12 - .09 * field(.4, 5) - .05 * field(.15, 7)) / .16, 0, 1)
if HARB:                                                # paved quays; lawns only well inside, and turf on the islets
    GREEN = np.clip(1.14 + .2 * field(.8, 3) + .1 * field(.25, 4), 0, 1) * np.clip((dRoad - .5 - .03 * field(.35, 6)) / .08, 0, 1) * np.clip((dRiver - 1.08 - .02 * field(.3, 5)) / .08, 0, 1) * np.clip((gy - .02 - .04 * field(.4, 9)) / .06, 0, 1)
    for p_ in D['islands']: c_ = np.mean(p_, 0); GREEN = np.maximum(GREEN, np.clip((1.9 - np.hypot(gx - c_[0], gy - c_[1])) / .3, 0, 1) * np.clip((dRiver - .6) / .12, 0, 1))
    GREEN = np.maximum(GREEN, np.clip((-3.7 - gy + .2 * field(.6, 11)) / .3, 0, 1))      # hills behind the town
if GARD:                                                # a lawn like velvet up to the very edge of the walks; pale marble round the castle
    COURTY = np.hypot((gx - D['castle'][0]) / 2.3, (gy - 5.45) / 1.3); GREEN = np.clip((dRoad - .46) / .05, 0, 1) * np.clip((dRiver - .74) / .08, 0, 1) * np.clip((COURTY - 1) / .03, 0, 1) * np.clip(1 - (gy + 1.0) * (gy + .35) * -30, 0, 1)
if DUNE:                                                # bare sand; fresh grass only round the oasis
    GREEN = np.clip((1.5 + .16 * field(.3, 5) + .07 * field(.12, 7) - dRiver) / .4, 0, 1) * np.clip((dRiver - .6) / .12, 0, 1) * np.clip((dRoad - .5) / .25, 0, 1)
# the citadel (drawn by the game as a picture) stands here: 1 on the rim of its round terrace. Nothing below may change how often `rng` is asked, or the whole land would shift
CX, CY = D['castle']; court = lambda x, y: np.hypot((np.asarray(x) - CX) / 1.32, (np.asarray(y) - CY - .02) / .62); COURT = court(gx, gy); cw = COURT + .1 * field(.16, 71) + .07 * field(.45, 72)
FOOT = np.array([CX - .5, CY + .3]); FROM = np.array([CX - 1.75, CY + .52]); tq = np.clip(((gx - FROM[0]) * (FOOT - FROM)[0] + (gy - FROM[1]) * (FOOT - FROM)[1]) / ((FOOT - FROM) ** 2).sum(), 0, 1)
WAY = np.hypot(gx - FROM[0] - tq * (FOOT - FROM)[0], gy - FROM[1] - tq * (FOOT - FROM)[1]) + .02 * field(.2, 74)      # the last stretch of road, up to the first step
SHOWROAD = np.minimum(np.minimum(np.clip(.2 + (PLAZA - .85) * .9, .06, None), np.clip(.3 - (OLDWAY - 1.) * .45, .1, None)) if RUIN else 9, np.minimum(dRoad, WAY), np.clip((cw - .95) * .75, .02, None)); SHOWGREEN = GREEN * np.clip((cw - 1.15) / .5, 0, 1)
ICE = np.max([np.clip((q - np.hypot((gx - x) * .8, (gy - y) * .55) + .12 * field(.25, 51)) / .16, 0, 1) for x, y, q in D['fords']], 0) if D.get('fords') else H * 0
if D.get('lake'): lx, ly, lw, lh = D['lake']; ICE = np.maximum(ICE, np.clip((1.12 - np.hypot((gx - lx) / lw, (gy - ly) / lh)) / .08, 0, 1))
g = Sh('ground'); fine = g.noise(26., 4., rough=.7); mid = g.noise(3.4, 6., rough=.62); big = g.noise(.55, 3.)
sand = g.mix(mid, C('#b89a6c'), C('#ead9b8')); sand = g.mix(g.ramp(big, .4, .68, 0, .55), sand, C('#c9a878')); sand = g.mix(g.ramp(fine, .56, .7, 0, .5), sand, C('#8d7350')); sand = g.mix(g.ramp(g.noise(12., 2.), .66, .72, 0, .8), sand, C('#f4ead2'))
turf = g.mix(g.noise(5., 5., rough=.7), C('#4c4a22'), C('#8c8444')); turf = g.mix(g.ramp(big, .42, .66), turf, g.mix(mid, C('#4a5a24'), C('#7c8a3c')))
if SNOW:
    sand = g.mix(mid, C('#d7e0ee'), C('#ffffff')); sand = g.mix(g.ramp(big, .38, .7, 0, .5), sand, C('#e2e9f4')); sand = g.mix(g.ramp(g.noise(12., 2.), .7, .74, 0, .45), sand, C('#aeb2b8')); turf = g.mix(g.noise(6., 6., rough=.75), C('#4d3f2c'), C('#98865e'))
if WILD:                                                # dark forest soil, wet leaves, deep moss with light spots
    sand = g.mix(mid, C('#4a3a24'), C('#8a6e46')); sand = g.mix(g.ramp(big, .4, .68, 0, .5), sand, C('#5c4a2c')); sand = g.mix(g.ramp(g.noise(12., 2.), .62, .7, 0, .6), sand, C('#a4753a')); sand = g.mix(g.ramp(fine, .56, .7, 0, .5), sand, C('#30261a'))
    turf = g.mix(g.noise(5., 5., rough=.7), C('#2a3f1a'), C('#60792f')); turf = g.mix(g.ramp(big, .42, .66), turf, g.mix(mid, C('#304d24'), C('#78923e'))); turf = g.mix(g.ramp(g.noise(10., 4., rough=.7), .6, .72, 0, .5), turf, C('#91a54e'))
if BLOOM:                                               # raked pale gravel, fresh lawn with lighter and deeper spots
    sand = g.mix(mid, C('#a9a596'), C('#d8d3c4')); sand = g.mix(g.ramp(fine, .55, .7, 0, .5), sand, C('#7f7d72')); sand = g.mix(g.ramp(g.noise(12., 2.), .64, .7, 0, .6), sand, C('#eeeadd'))
    turf = g.mix(g.noise(5., 5., rough=.7), C('#3f6426'), C('#7fa53f')); turf = g.mix(g.ramp(big, .42, .66), turf, g.mix(mid, C('#4d7a30'), C('#93b84e'))); turf = g.mix(g.ramp(g.noise(10., 4., rough=.7), .6, .74, 0, .4), turf, C('#abc966'))
if FALL:                                                # warm pale earth, meadows of green and honey
    sand = g.mix(mid, C('#b79a70'), C('#e2cba2')); sand = g.mix(g.ramp(fine, .55, .7, 0, .4), sand, C('#93795a')); sand = g.mix(g.ramp(g.noise(12., 2.), .64, .7, 0, .5), sand, C('#f0e0c0'))
    turf = g.mix(g.noise(5., 5., rough=.7), C('#55702a'), C('#9aa844')); turf = g.mix(g.ramp(big, .42, .66), turf, g.mix(mid, C('#6d8230'), C('#c2ae4c'))); turf = g.mix(g.ramp(g.noise(10., 4., rough=.7), .6, .74, 0, .4), turf, C('#d6bf62'))
if SKY:                                                 # pale gravel, clean mountain grass
    sand = g.mix(mid, C('#b3aa98'), C('#e2dccc')); sand = g.mix(g.ramp(fine, .55, .7, 0, .45), sand, C('#8f8878')); turf = g.mix(g.noise(5., 5., rough=.7), C('#3f7a3a'), C('#86b84e')); turf = g.mix(g.ramp(big, .42, .66), turf, g.mix(mid, C('#4d8a46'), C('#a2c860'))); turf = g.mix(g.ramp(g.noise(10., 4., rough=.7), .6, .74, 0, .45), turf, C('#c4d878'))
if RUIN:                                                # pale dust of old stone, soft summer grass turning gold
    sand = g.mix(mid, C('#b5a688'), C('#e4d8bd')); sand = g.mix(g.ramp(fine, .55, .7, 0, .45), sand, C('#95866a')); sand = g.mix(g.ramp(g.noise(12., 2.), .62, .69, 0, .7), sand, C('#f1e9d6'))
    turf = g.mix(g.noise(5., 5., rough=.7), C('#52722e'), C('#98ac4c')); turf = g.mix(g.ramp(big, .42, .66), turf, g.mix(mid, C('#64843a'), C('#aebb5c'))); turf = g.mix(g.ramp(g.noise(10., 4., rough=.7), .6, .74, 0, .45), turf, C('#cfc874'))
if SEA:                                                 # shell sand, rippled; fresh short grass
    sand = g.mix(mid, C('#c9b68f'), C('#e6d8b6')); sand = g.mix(g.ramp(fine, .54, .7, 0, .45), sand, C('#b7a47e')); sand = g.mix(g.ramp(g.noise(14., 2.), .66, .71, 0, .7), sand, C('#f6eedb')); sand = g.mix(g.ramp(g.n('TexWave', {'Vector': g.pos(), 'Scale': 1.7, 'Distortion': 5., 'Detail': 3.}, out=1), .55, .8, 0, .22), sand, C('#f0e4c6'))
    turf = g.mix(g.noise(5., 5., rough=.7), C('#42762c'), C('#8bb548')); turf = g.mix(g.ramp(big, .42, .66), turf, g.mix(mid, C('#4f8a34'), C('#a0c556'))); turf = g.mix(g.ramp(g.noise(10., 4., rough=.7), .6, .74, 0, .4), turf, C('#bcd672'))
if STORM:                                               # rain-soaked: cool grey sand, deep green, everything a shade darker
    sand = g.mix(mid, C('#8d8a7e'), C('#b4afa0')); sand = g.mix(g.ramp(fine, .54, .7, 0, .45), sand, C('#7b786d')); sand = g.mix(g.ramp(g.noise(14., 2.), .66, .71, 0, .6), sand, C('#d3cfc2')); sand = g.mix(g.ramp(g.n('TexWave', {'Vector': g.pos(), 'Scale': 1.7, 'Distortion': 5., 'Detail': 3.}, out=1), .55, .8, 0, .25), sand, C('#c4c1b4'))
    turf = g.mix(g.noise(5., 5., rough=.7), C('#25502a'), C('#5b8a3e')); turf = g.mix(g.ramp(big, .42, .66), turf, g.mix(mid, C('#2f6033'), C('#6d9a45'))); turf = g.mix(g.ramp(g.noise(10., 4., rough=.7), .6, .74, 0, .4), turf, C('#86ad58'))
if DUNE:                                                # golden sand, combed by the wind; the light falls differently on every ripple
    sand = g.mix(mid, C('#dba765'), C('#f0ca8c')); sand = g.mix(g.ramp(big, .36, .7, 0, .5), sand, C('#e9b577')); sand = g.mix(g.ramp(fine, .56, .72, 0, .22), sand, C('#c99556')); sand = g.mix(g.ramp(g.noise(15., 2.), .68, .73, 0, .4), sand, C('#fbe6bd'))
    comb = g.n('TexWave', {'Vector': g.n('VectorMath', {0: g.pos(), 1: (.35, 1.15, 1)}, operation='MULTIPLY'), 'Scale': 2.1, 'Distortion': 6.5, 'Detail': 2.5, 'Detail Scale': .55}, out=1, bands_direction='Y'); calm = g.ramp(g.noise(.8, 3.), .42, .62); sand = g.mix(g.math('MULTIPLY', g.ramp(comb, .5, .95, 0, .34), calm), sand, C('#fbe3b4'))
    turf = g.mix(g.noise(5., 5., rough=.7), C('#4f8a30'), C('#a3c558'))
rag = g.math('ADD', g.attr('green'), g.math('MULTIPLY', g.math('SUBTRACT', g.noise(4.5, 6., rough=.7), .5), .75)); col = g.mix(g.ramp(rag, .32, .56), sand, turf)
d = g.attr('road'); warp = g.n('VectorMath', {0: g.pos(), 1: g.n('VectorMath', {0: g.n('TexNoise', {'Vector': g.pos(), 'Scale': 3., 'Detail': 2.}, out=1), 1: (.16, .16, 0)}, operation='MULTIPLY')}, operation='ADD')
edge = g.n('TexVoronoi', {'Vector': warp, 'Scale': 6.2, 'Randomness': .85}, feature='DISTANCE_TO_EDGE'); cell = g.n('RGBToBW', {'Color': g.n('TexVoronoi', {'Vector': warp, 'Scale': 6.2, 'Randomness': .85}, out=1)})
flag = g.mix(cell, C('#69665f'), C('#96907f')); flag = g.mix(g.math('MULTIPLY', mid, .55), flag, C('#c0b59c')); flag = g.mix(g.ramp(fine, .55, .72, 0, .55), flag, C('#54504a')); joint = g.ramp(g.math('ADD', edge, g.math('MULTIPLY', g.math('SUBTRACT', fine, .5), .07)), .01, .06, 1, 0); flag = g.mix(g.ramp(g.noise(1.7, 6., rough=.7), .45, .62, 0, .65), flag, C('#77705f')); flag = g.mix(g.math('MULTIPLY', joint, .85), flag, g.mix(mid, C('#6a5638'), C('#a48a60')))
broke = g.math('ADD', d, g.math('MULTIPLY', g.math('SUBTRACT', cell, .5), .17)); broke = g.math('ADD', broke, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(2.1, 5.), .5), .26)); paved = g.ramp(broke, .285, .33, 1, 0)      # the edge breaks off slab by slab
drift = g.ramp(g.noise(1.15, 6., rough=.72), *((.55, .74) if DUNE else (.5, .72) if WINTER else (.3, .52) if SNOW else (.36, .56) if WILD else (.62, .8) if BLOOM or SEA or FALL else (.52, .72) if RUIN else (.62, .8) if SKY else (.47, .66)), 0, .95); paved = g.math('MULTIPLY', paved, g.math('SUBTRACT', 1., drift))                # sand blown over it
col = g.mix(g.ramp(d, .3, .62, .5, 0), col, g.mix(mid, C('#a98a5c') if not WILD else C('#7a5c36'), C('#d9c298') if not WILD else C('#c09a62'))) if not SNOW else col
if WINTER: flag = g.mix(.5, flag, g.mix(cell, C('#8f97a6'), C('#cfd6e2'))); flag = g.mix(g.math('MULTIPLY', joint, .9), flag, C('#eef3fb')); col = g.mix(g.ramp(d, .3, .5, .6, 0), col, C('#dfe6f2'))      # swept cobbles, snow in the joints
elif SNOW:                                                # trodden snow with two dirty wheel ruts
    wob = g.math('ADD', d, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(2.4, 5., rough=.7), .5), .12)); col = g.mix(g.ramp(wob, .34, .5, .85, 0), col, g.mix(mid, C('#a5a3a4'), C('#d9dade')))
    rut = g.ramp(g.math('ABSOLUTE', g.math('SUBTRACT', wob, .19)), .02, .085, .8, 0); col = g.mix(g.math('MULTIPLY', rut, g.ramp(g.noise(3.1, 5., rough=.7), .3, .55, .35, 1.)), col, g.mix(fine, C('#6e655a'), C('#9a948d')))
if WILD:                                                # a trodden earth track, darker ruts, old stones with moss in the joints
    wob = g.math('ADD', d, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(2.4, 5., rough=.7), .5), .14)); col = g.mix(g.ramp(wob, .3, .47, .95, 0), col, g.mix(mid, C('#8c6b40'), C('#cfa76c'))); rut = g.ramp(g.math('ABSOLUTE', g.math('SUBTRACT', wob, .18)), .02, .08, .7, 0); col = g.mix(g.math('MULTIPLY', rut, g.ramp(g.noise(3.1, 5., rough=.7), .3, .55, .3, 1.)), col, g.mix(fine, C('#5a4226'), C('#8d6c42')))
    flag = g.mix(.25, flag, C('#8d8a62')); flag = g.mix(g.math('MULTIPLY', joint, .9), flag, C('#4a6a28'))
if BLOOM: flag = g.mix(.42, flag, C('#d5d0c2')); flag = g.mix(g.math('MULTIPLY', joint, .75), flag, C('#6f8a48')); col = g.mix(g.ramp(d, .32, .5, .9, 0), col, sand)      # pale slabs, moss in the joints
if SKY: flag = g.mix(.6, flag, g.mix(cell, C('#aab0b4'), C('#eceae0'))); flag = g.mix(g.math('MULTIPLY', joint, .75), flag, C('#6f9448')); col = g.mix(g.ramp(d, .32, .5, .8, 0), col, sand)      # pale slabs, moss in the joints
if RUIN: flag = g.mix(.6, flag, g.mix(cell, C('#b8aa90'), C('#f0e6d0'))); flag = g.mix(g.math('MULTIPLY', joint, .8), flag, C('#6f8440')); col = g.mix(g.ramp(d, .32, .5, .8, 0), col, sand)      # big pale slabs, grass in every joint
if FALL: flag = g.mix(.4, flag, g.mix(cell, C('#b9a78c'), C('#e6d9c0'))); flag = g.mix(g.math('MULTIPLY', joint, .75), flag, C('#8a8a48')); col = g.mix(g.ramp(d, .32, .5, .85, 0), col, sand)      # honey stone, moss in the joints
if SEA: flag = g.mix(.5, flag, C('#e6dfcc')); flag = g.mix(g.math('MULTIPLY', joint, .8), flag, C('#c9b88e')); col = g.mix(g.ramp(d, .32, .52, .95, 0), col, sand)      # sun-bleached slabs, sand in the joints
if STORM: flag = g.mix(.42, flag, C('#7f8a8e')); flag = g.mix(g.math('MULTIPLY', joint, .75), flag, C('#4c6a3e'))      # dark wet slabs, moss in the joints
if DUNE: flag = g.mix(.62, flag, g.mix(cell, C('#c9a981'), C('#f2dcb6'))); flag = g.mix(g.math('MULTIPLY', joint, .8), flag, C('#a97b4c')); col = g.mix(g.ramp(d, .3, .5, .6, 0), col, C('#d3a269'))      # sandstone slabs, a shade cooler than the sand
if GARD:                                                # mown in broad stripes; raked cream gravel on the walks, a chequer of marble before the castle
    mow = g.ramp(g.math('SINE', g.math('MULTIPLY', g.math('ADD', g.n('SeparateXYZ', {0: g.pos()}, 0), g.math('MULTIPLY', g.n('SeparateXYZ', {0: g.pos()}, 1), .55)), 5.2)), -.12, .12); lawn_ = g.mix(mow, g.mix(g.noise(6., 5., rough=.7), C('#4f8c34'), C('#7fb548')), g.mix(g.noise(6., 5., rough=.7), C('#6fa63e'), C('#a3cd5e'))); sand = g.mix(mid, C('#d9c7a4'), C('#f3e6cb')); sand = g.mix(g.ramp(fine, .54, .7, 0, .5), sand, C('#b7a27c')); sand = g.mix(g.ramp(g.noise(17., 2.), .64, .7, 0, .6), sand, C('#fff8e8'))
    chk = g.n('TexChecker', {'Vector': g.n('Mapping', {'Vector': g.pos(), 'Rotation': (0, 0, .785)}), 'Scale': 3.1, 'Color1': C('#f6f0e4'), 'Color2': C('#c9b9a2')}); court_ = g.attr('court'); sand = g.mix(g.ramp(court_, .985, 1.0, 1, 0), sand, g.mix(g.math('MULTIPLY', g.ramp(fine, .5, .7), .3), chk, C('#a89a86'))); col = g.mix(g.ramp(g.attr('green'), .45, .55), sand, lawn_); paved = g.ramp(d, .0, .001, 0, 0)
if HARB:                                                # cool blue-grey setts on the quays; the road stands out in warm pale slabs
    e3_ = g.n('TexVoronoi', {'Vector': warp, 'Scale': 11., 'Randomness': .55}, feature='DISTANCE_TO_EDGE'); c3_ = g.n('RGBToBW', {'Color': g.n('TexVoronoi', {'Vector': warp, 'Scale': 11., 'Randomness': .55}, out=1)}); j3_ = g.ramp(e3_, .004, .03, 1, 0); setts = g.mix(c3_, C('#7d8488'), C('#b3b6b4')); setts = g.mix(g.math('MULTIPLY', mid, .4), setts, C('#a69c8c')); setts = g.mix(g.ramp(big, .42, .66, 0, .35), setts, C('#8c8f8c')); setts = g.mix(g.math('MULTIPLY', j3_, .8), setts, C('#565a4c')); lawn = g.ramp(rag, .32, .56); col = g.mix(lawn, setts, turf)
    flag = g.mix(.62, flag, g.mix(cell, C('#d2c0a0'), C('#f6ead0'))); flag = g.mix(g.math('MULTIPLY', joint, .8), flag, C('#8f8060')); paved = g.ramp(d, .335, .35, 1, 0); col = g.mix(g.ramp(g.math('ABSOLUTE', g.math('SUBTRACT', d, .385)), .03, .04, .9, 0), col, g.mix(cell, C('#8f8778'), C('#bdb29c')))      # a kerb along it
col = g.mix(paved, col, flag)
# old footings where towers may stand: smaller, warmer flagstones than the road, sunk in the earth, their edge lost slab by slab, sand and moss over them
ed2 = g.n('TexVoronoi', {'Vector': warp, 'Scale': 8.5, 'Randomness': .8}, feature='DISTANCE_TO_EDGE'); ce2 = g.n('RGBToBW', {'Color': g.n('TexVoronoi', {'Vector': warp, 'Scale': 8.5, 'Randomness': .8}, out=1)}); jo2 = g.ramp(g.math('ADD', ed2, g.math('MULTIPLY', g.math('SUBTRACT', fine, .5), .05)), .008, .04, 1, 0)
foot = g.math('ADD', g.attr('pad'), g.math('MULTIPLY', g.math('SUBTRACT', ce2, .5), .24)); foot = g.math('ADD', foot, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(3.1, 5., rough=.7), .5), .3)); laid = g.ramp(foot, .37, .41, 1, 0); laid = g.math('MULTIPLY', laid, g.math('SUBTRACT', 1., g.ramp(g.noise(2.6, 6., rough=.75), .56, .68, 0, .9)))
earth = g.mix(g.noise(7., 5., rough=.7), C('#7d6644') if not (SNOW or BLOOM or SEA) else C('#9a948c'), C('#b79c70') if not SNOW else C('#dfe3ea')); col = g.mix(g.ramp(g.math('ADD', g.attr('pad'), g.math('MULTIPLY', g.math('SUBTRACT', g.noise(4., 6., rough=.75), .5), .5)), .3, .62, .7, 0), col, earth)
st2 = g.mix(ce2, C('#74695a'), C('#a89c84')); st2 = g.mix(g.math('MULTIPLY', mid, .5), st2, C('#c2b396')); st2 = g.mix(g.ramp(fine, .55, .72, 0, .5), st2, C('#5a5142')); st2 = g.mix(g.ramp(g.noise(3.7, 5., rough=.7), .52, .68, 0, .6), st2, C('#6c6a3a') if not SNOW else C('#eef3fa')); st2 = g.mix(g.math('MULTIPLY', jo2, .85), st2, C('#4a4030')); col = g.mix(laid, col, st2)
bank = g.attr('river'); col = g.mix(g.ramp(g.math('ADD', bank, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(2.2, 3.), .5), .35)), .74, .98, 0 if SKY or HARB or GARD else 1 if not WINTER else .3, 0), col, g.mix(g.ramp(g.noise(1.5, 5., rough=.7), .56, .68, 0, .5), sand, C('#b9c4a4')) if SEA else g.mix(g.noise(5., 4.), C('#3f4247') if SNOW else C('#5f8a3a') if DUNE else C('#4f6a34') if BLOOM else C('#66703a') if FALL or RUIN else C('#4a3c26') if WILD else C('#6b5a40'), C('#8f9298') if SNOW else C('#e6c88e') if DUNE else C('#86a052') if BLOOM else C('#b7a860') if FALL or RUIN else C('#a48a5c') if WILD else C('#cbb68c')))
rockc = g.mix(g.noise(1.4, 6., rough=.7), C('#6a6258') if not SNOW else C('#5c6067'), C('#b5ab98') if not SNOW else C('#dfe6ef')); col = g.mix(g.ramp(g.attr('steep'), *((90., 99.) if DUNE else (1.45, 2.1) if BLOOM or SEA or SKY else (.9, 1.5))), col, rockc)
if DUNE: col = g.mix(g.math('MULTIPLY', g.ramp(g.attr('steep'), .9, 1.5), g.ramp(g.attr('river'), 1., 1.4)), g.mix(g.ramp(g.attr('river'), 1., 1.3, 1, 0), col, sand), g.mix(g.noise(1.4, 6., rough=.7), C('#b06a3c'), C('#e2a56c')))
relief = g.math('ADD', g.math('MULTIPLY', g.noise(8., 7., rough=.72), .7), g.math('ADD', g.math('MULTIPLY', g.math('MULTIPLY', paved, g.math('SUBTRACT', 1., joint)), .55), g.math('MULTIPLY', g.math('MULTIPLY', laid, g.math('SUBTRACT', 1., jo2)), .55)))
if WILD: col = g.mix(g.ramp(g.math('ADD', g.attr('steep'), g.math('MULTIPLY', g.noise(2.2, 5.), .8)), 1.5, 1.9, 0, .5), col, C('#3c5a24'))
if STORM:                                               # rain stands in the hollows of the road and the sand, and mirrors the clouds
    pud = g.ramp(g.math('ADD', g.noise(1.25, 4., rough=.5), g.ramp(d, .1, .75, .06, -.1)), .6, .64); pud = g.math('MULTIPLY', pud, g.ramp(g.attr('green'), .15, .4, 1, 0)); pud = g.math('MULTIPLY', pud, g.ramp(g.attr('steep'), .25, .5, 1, 0)); rim = g.ramp(g.math('ADD', g.noise(1.25, 4., rough=.5), g.ramp(d, .1, .75, .06, -.1)), .53, .62, 0, .42)
    col = g.mix(rim, col, g.mix(1., col, C('#8e979a'), 'MULTIPLY')); col = g.mix(g.math('MULTIPLY', pud, .8), col, g.mix(g.noise(2.2, 3.), C('#5f7076'), C('#a3b0b3'))); wet = g.math('SUBTRACT', .62, g.math('MULTIPLY', pud, .56)); relief = g.math('MULTIPLY', relief, g.math('SUBTRACT', 1., g.math('MULTIPLY', pud, .96)))
if DUNE: relief = g.math('ADD', g.math('MULTIPLY', relief, .55), g.math('MULTIPLY', g.math('MULTIPLY', comb, calm), g.math('MULTIPLY', .5, g.math('SUBTRACT', 1., paved))))
def misty(s, col): return s.mix(s.ramp(s.n('SeparateXYZ', {0: s.pos()}, 2), -3.3 / CE, -.7 / CE, .96, 0), col, C('#cfe2f4'))      # the deeper a cliff goes, the more of it is haze
if SKY: col = misty(g, col)
ground = g.surf(col, .95, relief, .75, .075) if not STORM else g.surf(col, wet, relief, .75, .075, spec=.5)

if SNOW: H = H + .075 * np.exp(-((dRoad - .53 - .05 * field(.3, 61)) / .1) ** 2) * np.clip((dRiver - 1.1) / .4, 0, 1) * np.clip((PAD - .45) / .2, 0, 1) + .03 * field(.45, 62) * np.clip((dRoad - .5) / .3, 0, 1) * np.clip((PAD - .5) / .2, 0, 1)      # ploughed banks and soft drifts
H = H + .018 * np.clip((.46 - PAD) / .2, 0, 1)
rough = nd.gaussian_filter(rng.standard_normal(H.shape), 1.2) * .045 * np.clip((steep - .8) / .5, 0, 1) + nd.gaussian_filter(rng.standard_normal(H.shape), 2.5) * .05 * np.clip((dRoad - .1) / .4, .25, 1)
v = np.c_[gx.ravel(), -gy.ravel() / SE, ((H + rough) / CE).ravel()]; i = (yy[:-1, :-1] * n + xx[:-1, :-1]).ravel()
if D.get('coast'): SHOWGREEN = SHOWGREEN * np.clip((dRiver - 1.18 - .1 * field(.4, 5)) / .3, 0, 1); GREEN = GREEN * np.clip((dRiver - 1.18 - .1 * field(.4, 5)) / .3, 0, 1)      # a strip of sand
put(mesh('ground', v, np.c_[i, i + n, i + n + 1, i + 1], ground, True, {'green': SHOWGREEN.ravel(), 'pad': PAD.ravel(), 'road': SHOWROAD.ravel(), 'river': dRiver.ravel(), 'steep': steep.ravel(), **({'court': COURTY.ravel()} if GARD else {})}))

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
if WILD: base = k.mix(.42, base, C('#6d7466')); base = k.mix(k.ramp(k.math('ADD', nz, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(2.4, 5.), .5), 1.3)), .5, .85, 0, .92), base, k.mix(k.noise(7., 3.), C('#2f5a1c'), C('#7da03a')))
elif SKY: base = k.mix(.55, base, k.mix(k.noise(1.1, 5., rough=.7), C('#8d7f70'), C('#cbb9a0'))); base = k.mix(k.ramp(k.math('ADD', nz, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(2.4, 5.), .5), 1.2)), .72, 1.02, 0, .9), base, k.mix(k.noise(7., 3.), C('#4c8a3a'), C('#9cc05a')))
elif BLOOM or SEA or FALL or RUIN: base = k.mix(.5, base, C('#8b9091')); base = k.mix(k.ramp(k.math('ADD', nz, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(2.4, 5.), .5), 1.2)), .72, 1.02, 0, .88), base, k.mix(k.noise(7., 3.), C('#4c7a2a'), C('#9aba50')))
elif DUNE:                                               # red sandstone in level bands, bleached on top
    band = k.n('SeparateXYZ', {0: k.pos()}, 2); band = k.math('ADD', band, k.math('MULTIPLY', k.noise(1.1, 4.), .35)); base = k.mix(k.ramp(k.math('SINE', k.math('MULTIPLY', band, 15.)), -.7, .7), k.mix(k.noise(3., 5.), C('#a8582f'), C('#cf8350')), k.mix(k.noise(3., 5.), C('#d99a62'), C('#f0c48c')))
    base = k.mix(k.ramp(nz, .55, .95, 0, .7), base, C('#efc68b')); base = k.mix(k.ramp(pt, .44, .495, .5, 0), base, C('#74401f'))
elif not SNOW: base = k.mix(k.ramp(k.math('ADD', nz, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(2.4, 4.), .5), .8)), .9, 1.12, 0, .8), base, k.mix(k.noise(7., 3.), C('#5c6428'), C('#99934a')))
else: base = k.mix(.55, base, C('#7b828c'))
crack = k.n('TexVoronoi', {'Vector': k.n('VectorMath', {0: k.pos(), 1: k.n('VectorMath', {0: k.n('TexNoise', {'Vector': k.pos(), 'Scale': 4., 'Detail': 4.}, out=1), 1: (.3, .3, .3)}, operation='MULTIPLY')}, operation='ADD'), 'Scale': 3.4}, feature='DISTANCE_TO_EDGE'); crk = k.ramp(crack, .0, .05, 1, 0)
base = k.mix(k.math('MULTIPLY', crk, .6 if not DUNE else .35), base, C('#4a443c') if not DUNE else C('#7c4322')); base = k.mix(k.ramp(k.noise(13., 6., rough=.75), .5, .7, 0, .55 if not DUNE else .3), base, C('#7d7466') if not DUNE else C('#b9713f'))
if SNOW: base = k.mix(k.ramp(k.math('ADD', nz, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(3., 5., rough=.7), .5), .7)), .5, .66), base, C('#f7faff'))
rock = k.surf(base, .92, k.math('SUBTRACT', k.math('ADD', k.math('MULTIPLY', k.noise(4., 9., rough=.72), 1.), k.math('MULTIPLY', k.noise(1.6, 4.), .8)), k.math('MULTIPLY', crk, .35)), .95, .16, spec=.12)
BLOCKS = [mesh('block%d' % s, boulder(s, 13 + s % 5), IF, rock) for s in range(16)]; STONES = [mesh('stone%d' % s, boulder(90 + s, 12, iv=IV2), IF2, rock) for s in range(6)]
def block(x, y, lift, sx, sy, sz, turn, lib=BLOCKS): put(lib[rng.integers(len(lib))], Matrix.Translation(W3(x, y, lift)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Rotation(rng.normal(0, .1), 4, 'X') @ Matrix.Diagonal((sx, sy, sz, 1)))

gyH, gxH = np.gradient(nd.gaussian_filter(H, 2)); gyH, gxH = gyH * RES, gxH * RES
taken = np.zeros((0, 3)); cand = np.argwhere((steep > 1.1) & (dRoad > .62) & (dRiver > .8) & (gy > -2.6) if not SKY else (steep > 2.) & (gy > VIEW[1] - 1) & (gx > VIEW[0] - 1) & (gx < VIEW[2] + 1) & (gy < VIEW[3] + 1)); rng.shuffle(cand)
nb = 0; cand = np.repeat(cand, 3, 0); rng.shuffle(cand); loH, hiH = nd.minimum_filter(H, 7), nd.maximum_filter(H, 7)
for (r, q) in cand:                                    # cover every cliff face with blocks, big ones first come first served
    x, y, l = X0 + q / RES, Y0 + r / RES, rng.uniform(loH[r, q], hiH[r, q]); mount = y < -.3
    gap = .26 if SKY else .42 if mount else .215
    if SKY: mount = False
    if SKY and (l < -3.0 or l > -.1): continue
    if len(taken) and (((taken[:, 0] - x) ** 2 + ((taken[:, 1] - y) * 1.0) ** 2 + ((taken[:, 2] - l) * .9) ** 2) < gap ** 2).any(): continue
    taken = np.r_[taken, [[x, y, l]]]; s = rng.uniform(.8, 1.3) * (.3 + .1 * min(1, -l / 1.2) if SKY else .44 if mount else .285); block(x, y, l - .04, s * rng.uniform(.9, 1.5), s * .9, s * rng.uniform(.85, 1.3), math.atan2(gxH[r, q], gyH[r, q]) * -1 + rng.normal(0, .3)); nb += 1
for _ in range(260 if len(cand) else 0):                                   # scree at the foot of the cliffs
    r, q = cand[rng.integers(len(cand))]; x, y = X0 + q / RES + rng.normal(0, .3), Y0 + r / RES + rng.uniform(.1, .7)
    if at(dRoad, x, y)[0] < .6 or at(steep, x, y)[0] > 1: continue
    s = rng.uniform(.05, .15); block(x, y, at(H, x, y)[0], s * 1.3, s, s, rng.uniform(0, 6), STONES)
for q in np.arange(0, len(river) if not SEA else 0, 2):                  # stones along the banks
    for side in (-1, 1):
        if rng.random() < .45: continue
        a = river[max(0, q - 4)]; b = river[min(len(river) - 1, q + 4)]; t = (b - a) / (np.hypot(*(b - a)) + 1e-6); o = rng.uniform(.68, .92); x, y = river[q] + np.array([-t[1], t[0]]) * o * side
        if y < -.5 or at(dRoad, x, y)[0] < .42 or D.get('lake') and math.hypot((x - D['lake'][0]) / D['lake'][2], (y - D['lake'][1]) / D['lake'][3]) < 1.35: continue
        s = rng.choice([.07, .1, .14, .2], p=[.35, .35, .2, .1]); block(x, y, max(at(H, x, y)[0], WATER - .02), s * 1.35, s, s * .85, rng.uniform(0, 6), BLOCKS if s > .12 else STONES)
for q in range(0, len(road) if not GARD else 0, 1):                       # kerb stones and pebbles, irregular, half sunk
    if len(road) > int(Z['main']) and (abs(q - int(Z['main'])) < 4 or np.hypot(*(road[q] - road[-1])) < 1.1): continue     # none where the two roads meet
    for side in (-1, 1):
        u = rng.random(); near = at(dRiver, *road[q])[0] < 1.15
        if u > .3 or near: continue
        a = road[max(0, q - 3)]; b = road[min(len(road) - 1, q + 3)]; t = (b - a) / np.hypot(*(b - a)); x, y = road[q] + np.array([-t[1], t[0]]) * side * (rng.normal(.4, .05) if u < .2 else rng.uniform(.05, .6)); s = rng.uniform(.035, .075) if u < .2 else rng.uniform(.015, .03)
        block(x, y, at(H, x, y)[0], s * 1.3, s, s * .8, rng.uniform(0, 6), STONES)

# ---------- grass: long dry blades in clumps, each throwing its shadow ----------
N = 620000 if LAT else 330000 if not WIDE else int(330000 * SIZE * .5); x = rng.uniform(VIEW[0] - .5, VIEW[2] + .5, N); y = rng.uniform(VIEW[1], VIEW[3] + (1 if not WIDE else 4), N); clump = at(field(.14, 21), x, y) * (.12 if GARD else 1); gr = at(GREEN, x, y)
ok = (gr + clump * .2 > .42 + rng.uniform(-.12, .3, N)) & (at(steep, x, y) < (1.3 if not (BLOOM or FALL or RUIN or SKY) else np.where(at(dRiver, x, y) < 1.1, 9, 1.3))) & (at(dRoad, x, y) > .4)
if WIDE: ok &= ~within(x, y - at(H, x, y), 2.5)
for q_ in D['props']:
    if q_[0] == 'spring': ok &= np.hypot((x - q_[1]) / (q_[3] * 1.5), (y - q_[2] + .55) / (q_[3] * 1.25 + .1)) > 1
x, y = x[ok], y[ok]; l = at(H, x, y); clump = clump[ok]; N = len(x); tuft = np.clip(.8 + clump * .35, .4, 1.7); VV, FF, CC = [], [], []
hue = np.clip(.5 + .3 * at(field(.7, 22), x, y) + rng.normal(0, .18, N), 0, 1)[:, None]; dry, lush = np.array(C('#d4deea' if WINTER else '#93ae58' if STORM else '#a9bf5a' if BLOOM else '#e0bf58' if FALL else '#c9cd68' if RUIN else '#a9cf62' if GARD else '#b4d264' if SKY else '#b5cf62' if SEA or DUNE else '#b89a44' if not WILD else '#9aa24a')[:3]), np.array(C('#a9bccb' if WINTER else '#8a7440' if SNOW else '#4a7a2a' if WILD else '#5c9a34' if BLOOM else '#7a9a34' if FALL else '#5f9238' if RUIN else '#5a9a3c' if GARD else '#4c9440' if SKY else '#4c8e3f' if STORM else '#66a63a' if SEA or DUNE else '#6f9a2c')[:3])
if GARD: hue = np.clip(.18 + .64 * (np.sin((x - .55 * y) * 5.2) < 0) + rng.normal(0, .07, N), 0, 1)[:, None]      # the mower's stripes
for b in range(5):
    a = rng.uniform(0, 6.28, N); lean = rng.uniform(.03, .13, N) * tuft * (.5 if GARD else 1); h = (.045 if GARD else .085 if LAT else .15) * tuft * rng.uniform(.5, 1.25, N); wd = (.009 + .006 * rng.random(N)) * (1.7 if WIDE else 1); px, py = x + rng.normal(0, .035, N), y + rng.normal(0, .035, N); sx_, sy_ = -np.sin(a) * wd, np.cos(a) * wd
    p0 = np.c_[px - sx_, -py / SE - sy_, l / CE - .01]; p1 = np.c_[px + sx_, -py / SE + sy_, l / CE - .01]; p2 = np.c_[px + np.cos(a) * lean, -py / SE + np.sin(a) * lean, l / CE + h]
    o = len(VV) * 3 * N; VV.append(np.stack([p0, p1, p2], 1).reshape(-1, 3)); FF.append(np.arange(3 * N).reshape(-1, 3) + o)
    k_ = rng.uniform(*((.9, 1.12) if GARD else (.65, 1.35)), N)[:, None]; tip = (lush * hue + dry * (1 - hue)) * k_ * 1.25; root = tip * .5; CC.append(np.stack([root, root, tip], 1).reshape(-1, 3))
b = Sh('blade'); cc = b.attr('tint', 'Color'); blade = b.end(b.n('MixShader', {0: .3, 1: b.n('BsdfDiffuse', {'Color': cc}), 2: b.n('BsdfTranslucent', {'Color': cc})}))
worn = np.tile(at(cw, x, y) > 1.12 + .3 * np.random.default_rng(73).random(N), 5); put(mesh('grass', np.concatenate(VV), np.concatenate(FF)[worn], blade, False, {'tint': np.concatenate(CC)}))

# ---------- water ----------
w = Sh('water'); dep = w.attr('deep'); flow = w.n('VectorMath', {0: w.pos(), 1: (1, .38 if not SEA else 1.35, 1)}, operation='MULTIPLY')
wc = w.mix(w.ramp(dep, .02, .3), C('#8fc4b0'), C('#2f7f86')); wc = w.mix(w.ramp(dep, .28, .42), wc, C('#174f5e')); wc = w.mix(.3, wc, w.mix(w.noise(1.3, 5.), C('#1f5a62'), C('#5fa39c')))
if WILD: wc = w.mix(w.ramp(dep, .02, .3), C('#86c8a8'), C('#23857c')); wc = w.mix(w.ramp(dep, .26, .42), wc, C('#0c4f56')); wc = w.mix(.28, wc, w.mix(w.noise(1.3, 5.), C('#145a58'), C('#4c9f8c')))
if SNOW:                                                # black water, a rim of ice, and sheets one can walk on
    wc = w.mix(w.noise(1.6, 6., flow, .7), C('#0c2a30'), C('#2b6266')); wc = w.mix(w.ramp(w.noise(1.1, 6., flow, .75), .52, .66, 0, .5), wc, C('#4e5b62'))
if DUNE: wc = w.mix(w.ramp(dep, .0, .28), C('#bfe6cc'), C('#46b0a8')); wc = w.mix(w.ramp(dep, .24, .42), wc, C('#1f7f8c')); wc = w.mix(.2, wc, w.mix(w.noise(1.3, 5.), C('#2a8f98'), C('#86d2c4')))
if BLOOM or FALL or GARD: wc = w.mix(w.ramp(dep, .02, .3), C('#a4d4be'), C('#3a918c')); wc = w.mix(w.ramp(dep, .26, .42), wc, C('#1a5d66')); wc = w.mix(.22, wc, w.mix(w.noise(1.3, 5.), C('#2c6f70'), C('#7fbcae')))
foam = w.math('ADD', w.ramp(w.math('ADD', dep, w.math('MULTIPLY', w.math('SUBTRACT', w.noise(4., 3.), .5), .16)), .035, .085, .9, 0), w.ramp(w.noise(3.6, 4., flow), .63, .7, 0, .55)); fall = w.attr('foam'); foam = w.math('ADD', foam, w.math('MULTIPLY', fall, w.ramp(w.noise(5., 4.), .3, .6)))
if SNOW: foam = w.math('MULTIPLY', foam, .45)
if SEA:                                                 # clear over white sand, turquoise, then blue
    wc = w.mix(w.ramp(dep, .0, .3), C('#b4dcc6'), C('#5fc0b4')); wc = w.mix(w.ramp(dep, .2, .55), wc, C('#2f9ca4')); wc = w.mix(w.ramp(dep, .55, 1.), wc, C('#1c748c')); wc = w.mix(w.ramp(w.noise(.55, 6., rough=.7), .54, .66, 0, .45), wc, C('#1f7480')); wc = w.mix(.18, wc, w.mix(w.noise(1.1, 5.), C('#1c8494'), C('#74cfc4')))
if SEA: foam = w.math('MULTIPLY', w.ramp(w.math('ADD', dep, w.math('MULTIPLY', w.math('SUBTRACT', w.noise(4., 3.), .5), .12)), .025, .085, .8, 0), 1.)
if HARB:                                                # deep, calm harbour water: bottle green between the quays, blue outside
    out_ = w.ramp(w.n('SeparateXYZ', {0: w.pos()}, 1), -10., -7., 1, 0); wc = w.mix(out_, C('#2c8088'), C('#23769a')); wc = w.mix(w.ramp(w.noise(.55, 6., rough=.7), .42, .7, 0, .6), wc, C('#1b5f78')); wc = w.mix(.25, wc, w.mix(w.noise(1.3, 5., flow), C('#195a70'), C('#5fb4b8'))); foam = w.math('MULTIPLY', w.ramp(w.math('ADD', dep, w.math('MULTIPLY', w.math('SUBTRACT', w.noise(4., 3.), .5), .3)), .2, .5, .5, 0), .6)
if STORM:                                               # grey-green and restless: long swells, broken white crests, broad surf
    swell = w.n('VectorMath', {0: w.pos(), 1: (.55, 1.9, 1)}, operation='MULTIPLY'); wc = w.mix(w.ramp(dep, .0, .3), C('#a9beb2'), C('#5f918c')); wc = w.mix(w.ramp(dep, .18, .5), wc, C('#3b6f74')); wc = w.mix(w.ramp(dep, .5, 1.), wc, C('#274f5c')); wc = w.mix(.42, wc, w.mix(w.noise(1.5, 6., swell, .65), C('#1f4552'), C('#6fa09c')))
    crest = w.math('MULTIPLY', w.ramp(w.noise(1.9, 7., swell, .72), .6, .67, 0, .85), w.ramp(w.noise(7., 5., swell, .7), .42, .6)); shore = w.ramp(w.math('ADD', dep, w.math('MULTIPLY', w.math('SUBTRACT', w.noise(3.2, 5., rough=.65), .5), .3)), .05, .16, .95, 0); lace = w.math('MULTIPLY', w.ramp(w.math('ABSOLUTE', w.math('SUBTRACT', w.math('ADD', dep, w.math('MULTIPLY', w.math('SUBTRACT', w.noise(2.2, 5., rough=.6), .5), .35)), .34)), .0, .055, .8, 0), w.ramp(w.noise(5.5, 5., rough=.7), .4, .58)); shore = w.math('MULTIPLY', shore, w.ramp(w.noise(6., 6., rough=.75), .36, .58, .42, 1.)); foam = w.math('MAXIMUM', w.math('MAXIMUM', shore, lace), crest)
if FALL: foam = w.math('MULTIPLY', foam, .7)
if BLOOM or DUNE or GARD: foam = w.math('MULTIPLY', foam, .3)      # a still pond
wc = w.mix(w.math('MINIMUM', foam, 1.), wc, C('#f2fdff')); wro = .16
if SNOW:
    ice = w.attr('ice'); rim = w.ramp(w.math('ADD', dep, w.math('MULTIPLY', w.math('SUBTRACT', w.noise(2.6, 5., rough=.7), .5), .3)), .1, .15, 1, 0); ice = w.math('MAXIMUM', w.ramp(ice, .4, .6), rim); vor = w.n('TexVoronoi', {'Vector': w.pos(), 'Scale': 1.9}, feature='DISTANCE_TO_EDGE')
    sheet = w.mix(w.noise(2.2, 5., rough=.7), C('#9cc4d8'), C('#dcecf5')); sheet = w.mix(w.ramp(vor, .0, .035, .9, 0), sheet, C('#ffffff')); sheet = w.mix(w.ramp(w.noise(1.5, 6., rough=.7), .5, .62), sheet, C('#f6f9ff')); wc = w.mix(ice, wc, sheet); wro = w.math('ADD', .16, w.math('MULTIPLY', ice, .4))
if WINTER: clear_ = w.mix(w.noise(1.4, 5., rough=.65), C('#4f9cc4'), C('#a5d8ea')); fine_v = w.n('TexVoronoi', {'Vector': w.n('VectorMath', {0: w.pos(), 1: w.n('VectorMath', {0: w.n('TexNoise', {'Vector': w.pos(), 'Scale': 1.6, 'Detail': 4.}, out=1), 1: (.9, .9, 0)}, operation='MULTIPLY')}, operation='ADD'), 'Scale': .95}, feature='DISTANCE_TO_EDGE'); clear_ = w.mix(w.math('MULTIPLY', w.ramp(fine_v, .0, .012, .75, 0), w.ramp(w.noise(1.1, 3.), .4, .6)), clear_, C('#f2fbff')); clear_ = w.mix(w.ramp(w.noise(1.7, 6., rough=.7), .56, .68, 0, .9), clear_, C('#f4f8ff')); wc = w.mix(ice, wc, clear_); wro = .22
water = w.surf(wc, wro, w.noise(3.2, 4., flow), .35, .06, spec=.5)
if SKY:                                                 # a sea of clouds far below: round heads with soft creases, a few towers of it among the islands
    r_ = np.random.default_rng(90); H_, W_ = H.shape; big_ = nd.gaussian_filter(r_.standard_normal(H.shape), 2.4 * RES); big_ = np.clip(big_ / big_.std() * .5 + .5, 0, 1.4); hc = np.zeros(H.shape)
    def heads(num, r0, r1, flat):                        # round heads, each half sunk in the ones around it
        for _ in range(int(num * H_ * W_ / 95000)):
            q_ = r_.uniform(r0, r1) * RES; cx_, cy_ = r_.uniform(0, W_), r_.uniform(0, H_); a0, a1, b0, b1 = max(0, int(cy_ - q_ * SE)), min(H_, int(cy_ + q_ * SE) + 1), max(0, int(cx_ - q_)), min(W_, int(cx_ + q_) + 1)
            if a1 <= a0 or b1 <= b0: continue
            yy__, xx__ = np.mgrid[a0:a1, b0:b1]; k_ = 1 - ((xx__ - cx_) / q_) ** 2 - ((yy__ - cy_) / q_ / SE) ** 2; base__ = hc[min(H_ - 1, int(cy_)), min(W_ - 1, int(cx_))]; hc[a0:a1, b0:b1] = np.maximum(hc[a0:a1, b0:b1], np.where(k_ > 0, base__ * .75 + np.sqrt(np.clip(k_, 0, 1)) * q_ / RES * flat * (.45 + .75 * big_[a0:a1, b0:b1]), 0))
    heads(420, 1.0, 2.0, .42); heads(1500, .4, .85, .42); heads(4200, .16, .36, .5); hc = np.minimum(nd.gaussian_filter(hc, 1.1), 2.3); hc = nd.gaussian_filter(hc, 1.6); crease = hc - nd.gaussian_filter(hc, .45 * RES); lit_ = -np.gradient(nd.gaussian_filter(hc, 1.6))[1] * RES * .5 - np.gradient(nd.gaussian_filter(hc, 1.6))[0] * RES * .35      # light painted into it: cloud glows from within and takes no hard shadow
    tone_ = np.clip(.52 + .34 * (hc - hc.mean()) / hc.std() * .6 + .9 * crease - .22 * lit_, 0, 1); cl_ = Sh('cloudsea'); ch_ = cl_.math('ADD', cl_.attr('puff'), cl_.math('MULTIPLY', cl_.math('SUBTRACT', cl_.noise(1.6, 5., rough=.6), .5), .22)); cc_ = cl_.mix(cl_.ramp(ch_, .12, .5), C('#8db2dd'), C('#c9ddf2')); cc_ = cl_.mix(cl_.ramp(ch_, .42, .86), cc_, C('#ffffff')); cloudm = cl_.end(cl_.n('MixShader', {0: .8, 1: cl_.n('BsdfDiffuse', {'Color': cc_}), 2: cl_.n('Emission', {'Color': cc_, 'Strength': .92})}))
    near_ = np.clip((dRiver - .1) / .6, 0, 1); lc_ = -3.3 + hc * (1 - .3 * near_); i = (yy[:-1, :-1] * n + xx[:-1, :-1]).ravel(); put(mesh('clouds', np.c_[gx.ravel(), -gy.ravel() / SE, (lc_ / CE).ravel()], np.c_[i, i + n, i + n + 1, i + 1], cloudm, True, {'puff': tone_.ravel()}))
q = (dRiver < 1.5); cells = q[:-1, :-1] & q[1:, 1:] & (gy[:-1, :-1] > -.62); ii = (yy[:-1, :-1] * n + xx[:-1, :-1])[cells]; used = np.unique(np.r_[ii, ii + 1, ii + n, ii + n + 1]); re = np.full(H.size, -1); re[used] = np.arange(len(used)); fx, fy = gx.ravel()[used], gy.ravel()[used]
if SEA or D.get('coast'): q = dRiver < 1.0; cells = q[:-1, :-1] & q[1:, 1:]; ii = (yy[:-1, :-1] * n + xx[:-1, :-1])[cells]; used = np.unique(np.r_[ii, ii + 1, ii + n, ii + n + 1]); re = np.full(H.size, -1); re[used] = np.arange(len(used)); fx, fy = gx.ravel()[used], gy.ravel()[used]
top = river[np.argmin(abs(river[:, 1] + .55))]; splash = np.clip(1 - np.hypot((fx - top[0]) / 1.0, (fy - top[1]) / 1.15), 0, 1) ** .7 * (0 if D.get('nofall') else 1)
if not SKY: put(mesh('water', np.c_[fx, -fy / SE, np.full(len(fx), WATER / CE)], re[np.c_[ii, ii + n, ii + n + 1, ii + 1]], water, True, {'deep': np.clip(WATER - H.ravel()[used], 0, 1), 'foam': splash if not SNOW else splash * 0, 'ice': ICE.ravel()[used]}))
if WIDE and not SEA and not SNOW and not D.get('nofall'):      # the same water, high above the fall
    lv = D['mountains']['h'] - .2; q = (dRiver < 1.2) & (gy < D['mountains']['y'] - .3); cells = q[:-1, :-1] & q[1:, 1:]; ii = (yy[:-1, :-1] * n + xx[:-1, :-1])[cells]; us = np.unique(np.r_[ii, ii + 1, ii + n, ii + n + 1]); re = np.full(H.size, -1); re[us] = np.arange(len(us)); ux, uy = gx.ravel()[us], gy.ravel()[us]
    put(mesh('upper', np.c_[ux, -uy / SE, np.full(len(ux), lv / CE)], re[np.c_[ii, ii + n, ii + n + 1, ii + 1]], water, True, {'deep': np.clip(lv - H.ravel()[us], 0, 1), 'foam': ux * 0, 'ice': ux * 0}))
# the fall: a broad curtain over the lip of the mountain
F = Sh('fall'); fv = F.n('VectorMath', {0: F.pos(), 1: (3.4, .3, .32)}, operation='MULTIPLY'); st = F.noise(2.2, 5., fv, .6); fc = F.mix(F.ramp(st, .36, .62), C('#3aa3c4'), C('#ffffff')); fall_m = F.end(F.n('MixShader', {0: .35, 1: F.n('BsdfDiffuse', {'Color': fc}), 2: F.n('Emission', {'Color': fc, 'Strength': .55})}))
if not SNOW and not D.get('nofall'):
    hh = 3.5; u, t = np.meshgrid(np.linspace(-1, 1, 60), np.linspace(0, 1, 90)); edge = .62 + .16 * t + .05 * np.sin(t * 21 + 1); fx = top[0] + u * edge; fy = top[1] - .32 + .34 * np.sqrt(t) + .05 * np.sin(u * 9) + .05 * np.sin(u * 23 + 2); fl = hh * (1 - t ** 1.25) + WATER
    i = (np.arange(89)[:, None] * 60 + np.arange(59)).ravel(); put(mesh('fall', np.c_[fx.ravel(), -fy.ravel() / SE, fl.ravel() / CE], np.c_[i, i + 60, i + 61, i + 1], fall_m))
    fm = Sh('foam'); foam_m = fm.end(fm.n('MixShader', {0: .5, 1: fm.n('BsdfDiffuse', {'Color': (.95, .98, 1, 1)}), 2: fm.n('Emission', {'Color': (.8, .93, 1, 1), 'Strength': .7})})); puff = mesh('puff', IV2, IF2, foam_m)
    for _ in range(70): a = rng.uniform(-1, 1); s = rng.uniform(.05, .15) * (1.2 - abs(a) * .5); put(puff, Matrix.Translation(W3(top[0] + a * .85, top[1] + .1 + rng.normal(0, .1) + (1 - a * a) * .12, WATER + rng.uniform(0, .08))) @ Matrix.Diagonal((s * 1.3, s, s * .7, 1)))

# ---------- bridges ----------
bk = Sh('bark'); bark = bk.surf(bk.mix(bk.noise(9., 6., rough=.7), C('#3b2c20') if not WILD else C('#3c3a24'), C('#8a745a') if not WILD else C('#9a8c68')), .9, bk.noise(16., 5.), .6, .04)
def tube(a, b_, r0, r1, n_=7):
    a, b_ = np.array(a, float), np.array(b_, float); e = b_ - a; e /= np.linalg.norm(e); u = np.cross(e, [.3, .5, .81]); u /= np.linalg.norm(u); w_ = np.cross(e, u); t = np.linspace(0, 2 * np.pi, n_, endpoint=False)[:, None]; ring = u * np.cos(t) + w_ * np.sin(t); i = np.arange(n_); j = (i + 1) % n_
    return np.r_[a + ring * r0, b_ + ring * r1], np.r_[np.c_[i, j, j + n_], np.c_[i, j + n_, i + n_]]
rp = Sh('rope'); ropem = rp.surf(rp.mix(rp.noise(20., 3.), C('#8a6c3c'), C('#d2b478')), .9)
wd = Sh('wood'); wv = wd.n('VectorMath', {0: wd.n('TexCoord', out='Object'), 1: (1.2, 9, 9)}, operation='MULTIPLY'); wr = wd.n('ObjectInfo', out='Random')
wcol = wd.mix(wd.n('TexNoise', {'Vector': wv, 'Scale': 2.2, 'Detail': 5., 'Roughness': .7}), C('#5b3a1d'), C('#c08a4e')); wcol = wd.mix(wd.math('MULTIPLY', wr, .45), wcol, C('#6d4a2a')); wood = wd.surf(wcol, .8, wd.n('TexNoise', {'Vector': wv, 'Scale': 3., 'Detail': 5.}), .4, .03, spec=.2)
def beam(a, b, w_, h_):                                 # a squared timber from a to b, slightly bevelled
    a, b = Vector(a), Vector(b); L = (b - a).length; v = np.array([(x * .5, y * .5, z * .5) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]); m = mesh('beam', v * [L, w_, h_], [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], wood, False)
    e = (b - a).normalized(); s = e.cross(Vector((0, 0, 1))).normalized() if abs(e.z) < .98 else Vector((1, 0, 0)); u = s.cross(e); o = put(m, Matrix.Translation((a + b) / 2) @ Matrix((e, s, u)).transposed().to_4x4()); bv = o.modifiers.new('b', 'BEVEL'); bv.width = min(w_, h_) * .18; bv.segments = 2; return o
bs = Sh('bridgestone'); bslab = bs.surf(bs.mix(bs.math('MULTIPLY', bs.n('ObjectInfo', out='Random'), .6), bs.mix(bs.noise(6., 6., rough=.7), C('#6d6862'), C('#b3ada3')), C('#8d8073')), .9, bs.noise(18., 5.), .5, .03)
sw = Sh('snow'); snowm = sw.surf(sw.mix(sw.noise(3., 4.), C('#e4ebf6'), C('#ffffff')), .85, sw.noise(7., 5.), .25, .03)
rq = Sh('lacquer'); lacquer = rq.surf(rq.mix(rq.noise(7., 6., rough=.7), C('#8e2416'), C('#d8452a')), .55, rq.noise(18., 5.), .25, .02, spec=.35); capq = Sh('capping').surf(C('#2c3236'), .55, spec=.4)
dq = Sh('drift'); dv = dq.n('VectorMath', {0: dq.n('TexCoord', out='Object'), 1: (1.2, 9, 9)}, operation='MULTIPLY'); dc = dq.mix(dq.n('TexNoise', {'Vector': dv, 'Scale': 2.2, 'Detail': 5., 'Roughness': .7}), C('#9a8c78'), C('#ddd0b6')); dc = dq.mix(dq.math('MULTIPLY', dq.n('ObjectInfo', out='Random'), .5), dc, C('#c4a987')); driftm = dq.surf(dc, .85, dq.n('TexNoise', {'Vector': dv, 'Scale': 3., 'Detail': 5.}), .35, .025)
wq = Sh('whitewash'); whitem = wq.surf(wq.mix(wq.noise(5., 5., rough=.7), C('#d9d8cf'), C('#ffffff')), .8, wq.noise(16., 4.), .2, .02)
def paint_(m_): return lambda o: (o.data.materials.clear(), o.data.materials.append(m_), o)[2]
red, capm = paint_(lacquer), paint_(capq)
near = at(dRiver, road[:, 0], road[:, 1]) if not D.get('coast') else np.full(len(road), 9.); runs, cur = [], []
for i, v in enumerate(near):
    if v < (1.12 if not (SEA or SKY) else .72): cur.append(i)
    elif cur: runs.append(cur); cur = []
slab_ = bslab; low_ = .4 if SKY else 1.      # low walls, so that whoever walks there is seen
for run in runs:
    a, b = run[0] - 2, run[-1] + 2; L = b - a; base = rh[a] * (1 - np.linspace(0, 1, L + 1)) + rh[b] * np.linspace(0, 1, L + 1); arch = base + (0 if SKY else .17 if not BLOOM else .4) * np.sin(np.linspace(0, math.pi, L + 1)); HW = .44; posts = []
    if SEA: arch = np.full(L + 1, .1)
    P = lambda i, side, up: W3(*(road[a + i] + side * nrm(i)), arch[i] + up)
    def nrm(i): p, q = road[a + max(0, i - 2)], road[a + min(L, i + 2)]; t = (q - p) / np.hypot(*(q - p)); return np.array([-t[1], t[0]])
    cut = os.environ.get('OMW_CUT'); gone = lambda i: cut and .26 < i / L < .74          # a second picture with the middle of every bridge broken away
    if WILD or SKY and runs.index(run) % 2:              # a hanging bridge: planks on ropes that sag, tied to stout posts
        sag = lambda i: (-.27 if not SKY else -.05) * math.sin(math.pi * i / L); lift0 = arch - (0 if SKY else .17) * np.sin(np.linspace(0, math.pi, L + 1)); PP = lambda i, side, up: W3(*(road[a + i] + side * nrm(i)), lift0[i] + up)
        def rope(p, q, r_=.02): vv, ff = tube(p, q, r_, r_, 6); put(mesh('rope', vv, ff, ropem, True))
        for i in range(0, L + 1, 2):
            if rng.random() < .05: continue
            j = rng.uniform(-.05, .05); beam(PP(i, -.45 + j, .05 + sag(i)), PP(i, .45 + j, .05 + sag(i) + rng.normal(0, .012)), .085, .035)
        for side in (-1, 1):
            for i in range(0, L - 1, 2):
                k_ = min(L, i + 2); rope(PP(i, side * .43, .02 + sag(i)), PP(k_, side * .43, .02 + sag(k_)), .025); rope(PP(i, side * .5, .46 + sag(i) * 1.15), PP(k_, side * .5, .46 + sag(k_) * 1.15), .028)
                if i % 4 == 0: rope(PP(i, side * .5, .46 + sag(i) * 1.15), PP(i, side * .43, .02 + sag(i)), .012)
            for i in (0, L): vv, ff = tube(PP(i, side * .52, -.25), PP(i, side * .52, .74), .085, .07, 9); put(mesh('post', vv, ff, bark, True)); [rope(PP(i, side * .52 - .09, z), PP(i, side * .52 + .09, z + .01), .05) for z in (.44, .5)]
        continue
    if SNOW or SKY:                                      # a stone bridge: cobbled deck, thick parapets under snow
        def stone(a_, b_, w_, h_, m_): o_ = beam(a_, b_, w_, h_); o_.data.materials.clear(); o_.data.materials.append(m_)
        for i in range(0, L + 1, 2):
            for c in range(5): e = -.46 + .184 * c; stone(P(i, e + .006, .03 + rng.uniform(-.008, .008)), P(i, e + .178, .03 + rng.uniform(-.008, .008)), .108, .1, bslab)
        for side in (-1, 1):
            for i in range(0, L - 1, 3):
                k_ = min(L, i + 3); deep = .12 + .62 * abs((i + k_) / L - 1) ** 2.4; stone(P(i, side * .53, .12 * low_), P(k_, side * .53, .12 * low_), .15, .3 * low_, bslab); stone(P(i, side * .53, -deep / 2), P(k_, side * .53, -deep / 2), .17, deep, bslab); stone(P(i, side * .53, .295 * low_), P(k_, side * .53, .295 * low_), .16, .06 + rng.uniform(0, .02), (snowm if SNOW else slab_))
            for i in (0, L): stone(P(i, side * .53, -.2), P(i, side * .53, .46 * (.6 + .4 * low_)), .24, .24, bslab); stone(P(i, side * .53, .46 * (.6 + .4 * low_)), P(i, side * .53, .53 * (.6 + .4 * low_)), .25, .25, (snowm if SNOW else slab_))
        continue
    if SEA:                                              # a pier: bleached planks on piles, a rope from post to post
        pale = lambda o: (o.data.materials.clear(), o.data.materials.append(driftm), o)[2]
        for i in range(0, L + 1, 2): j = rng.uniform(-.035, .035); pale(beam(P(i, -.46 + j, .03 + rng.uniform(-.008, .008)), P(i, .46 + j, .03 + rng.uniform(-.008, .008)), .094, .045))
        stops = np.linspace(0, L, max(2, round(L / 13)) + 1).astype(int)
        for side in (-1, 1):
            for i in range(0, L, 4): pale(beam(P(i, side * .36, -.05), P(min(L, i + 4), side * .36, -.05), .08, .1))
            for i in stops: vv, ff = tube(P(i, side * .49, -1.2), P(i, side * .49, .34), .06, .05, 10); put(mesh('pile', vv, ff, driftm, True)); vv, ff = tube(P(i, side * .49, .34), P(i, side * .49, .38), .062, .04, 10); put(mesh('cap', vv, ff, whitem, True))
            for i, k_ in zip(stops[:-1], stops[1:]):
                u_ = np.linspace(0, 1, 6); pts = [P(int(round(i + (k_ - i) * u)), side * .49, .28 - .32 * u * (1 - u)) for u in u_]
                for p_, q_ in zip(pts[:-1], pts[1:]): vv, ff = tube(p_, q_, .018, .018, 6); put(mesh('rope', vv, ff, ropem, True))
        continue
    i = 0
    while i <= L:
        j = rng.uniform(-.03, .03)
        if not gone(i): d = .1 * (i % 4) / 2 if cut and .16 < i / L < .84 else 0; beam(P(i, -HW + j, .02 - d), P(i, HW + j, .02 + d * .4), .092, .05)
        i += 2
    for side in (-1, 1):
        for i in range(0, L - 3, 4):
            if gone(i) or gone(i + 4): continue
            if BLOOM: [red(beam(P(i, side * (HW + .04), z), P(min(L, i + 4), side * (HW + .04), z), .075, .075)) for z in (-.04, .2, .42)]; continue
            beam(P(i, side * .38, -.06), P(min(L, i + 4), side * .38, -.06), .1, .1); beam(P(i, side * HW, .25), P(min(L, i + 4), side * HW, .25), .06, .06); beam(P(i, side * HW, .13), P(min(L, i + 4), side * HW, .13), .04, .045)
        if BLOOM:
            for i in np.linspace(0, L, 6).astype(int): red(beam(P(i, side * (HW + .04), -.35), P(i, side * (HW + .04), .56), .1, .1)); capm(beam(P(i, side * (HW + .04), .56), P(i, side * (HW + .04), .64), .13, .13))
            continue
        for i in [i for i in np.linspace(0, L, 5).astype(int) if not gone(i)]: beam(P(i, side * HW, -.3 if 0 < i < L else -.1), P(i, side * HW, .36), .1, .1)

# ---------- trees, leaf by leaf ----------
import colorsys
def leafmat(name, a, b_, c):                              # three tones; every tree leans to one of them
    q = Sh(name); t = q.attr('v'); r = q.n('ObjectInfo', out='Random'); col = q.mix(q.ramp(t, 0, .55), C(a), C(b_)); col = q.mix(q.ramp(t, .5, 1), col, C(c)); col = q.mix(q.math('MULTIPLY', r, .4), col, C(b_)); col = q.n('HueSaturation', {'Color': col, 'Hue': q.math('ADD', .49, q.math('MULTIPLY', r, .02)), 'Saturation': 1.08, 'Value': q.math('ADD', .85, q.math('MULTIPLY', r, .3))})
    return q.end(q.n('MixShader', {0: .32, 1: q.n('BsdfDiffuse', {'Color': col}), 2: q.n('BsdfTranslucent', {'Color': col})}))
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
    FROST = leafmat('frost', '#8f8f98', '#e2e9f2', '#ffffff'); grow('bare', (31, 32, 33, 34), bare, FROST); grow('pine', (11, 12, 13), lambda q: conifer(q, 11000), leafmat('snowpine', '#16281f', '#3e5a4a', '#ffffff') if not WINTER else leafmat('snowpine', '#17402c', '#44805c', '#ffffff')); TWIG = leafmat('twig', '#5d5146', '#b9bfc8', '#ffffff')
    for nm in ('bush', 'bushfrost'): grow(nm, (21, 22, 23), shrub, TWIG if nm == 'bush' else FROST)
def frond(o, a, long_, up, droop, wide, n_, r, thin=.2):   # one feathered leaf: leaflets to both sides of an arching spine
    t = np.linspace(.12, 1, n_)[:, None]; d = np.array([math.cos(a), math.sin(a), 0]); side = np.array([-d[1], d[0], 0]); sp = np.array(o) + d * long_ * (t - .12 * t ** 3) + np.array([0, 0, 1]) * (up * t - droop * t ** 2.2); w_ = wide * np.sin(np.clip(t * .93 + .09, 0, 1) * math.pi) ** .7; V_ = []
    for q in (-1, 1):
        b_ = side * q * .93 + d * .42; tip = sp + b_ * w_ + [0, 0, 1] * (-.38 * w_) + r.normal(0, .012, sp.shape); m = (sp + tip) / 2; h_ = d * thin * (w_.mean() * .5 + .02); V_.append(np.stack([sp, m + h_, tip, m - h_], 1))
    v = np.concatenate(V_).reshape(-1, 3); i = np.arange(len(v) // 4)[:, None] * 4; return v, np.r_[i + [0, 1, 2], i + [0, 2, 3]], np.repeat(np.tile(t[:, 0], 2), 4)
def bunch(parts): v, f = join([(a, b_) for a, b_, _ in parts]); return v, f, np.concatenate([c for *_, c in parts])
def palm(seed):
    r = np.random.default_rng(seed); h_ = r.uniform(1.75, 2.35); lean = r.uniform(-.35, .35, 2) if not STORM else np.array([r.uniform(.3, .8), r.uniform(-.3, .15)]); q = np.linspace(0, 1, 9); T_ = [np.array([lean[0] * u * u, lean[1] * u * u, h_ * u - .1]) for u in q]; wood_ = [tube(T_[i], T_[i + 1], .085 - .035 * q[i], .083 - .035 * q[i + 1] , 9) for i in range(8)]; parts = []
    for i in range(17): a = i * 2.4 + r.normal(0, .12); v, f, l = frond(T_[-1], a, r.uniform(.85, 1.12), r.uniform(.12, .62) * (1.15 - i / 20), r.uniform(.6, .95), .27, 34, r); parts.append((v, f, np.clip(.2 + .5 * l + r.normal(0, .12), 0, 1)))
    if SEA or DUNE:                                      # a heart of young leaves and a ring of coconuts close the crown
        for i in range(9): v, f, l = frond(T_[-1] + [0, 0, .02], i * 2.4 + .7, r.uniform(.42, .6), r.uniform(.75, 1.05), r.uniform(.35, .6), .2, 22, r); parts.append((v, f, np.clip(.4 + .5 * l, 0, 1)))
        for i in range(6): a = i * 1.05; c_ = T_[-1] + [math.cos(a) * .1, math.sin(a) * .1, -.04]; wood_ += [tube(c_ - [0, 0, .06], c_, .03, .062, 9), tube(c_, c_ + [0, 0, .06], .062, .025, 9)]
    v, f, l = bunch(parts)
    if STORM: o_ = v - T_[-1]; k_ = np.hypot(o_[:, 0], o_[:, 1]); v = v + np.c_[.2 * k_ ** 1.5, -.04 * k_, .1 * k_ * np.clip(-o_[:, 0], 0, 1) - .1 * k_ * np.clip(o_[:, 0], 0, 1)]      # the wind comes off the sea and combs every crown inland
    return v, f, l, join(wood_)
def fern(seed):
    r = np.random.default_rng(seed); parts = []
    for i in range(15): v, f, l = frond((0, 0, .02), i * 2.4 + r.normal(0, .15), r.uniform(.5, .72), r.uniform(.35, .75), r.uniform(.45, .75), .13, 26, r); parts.append((v, f, np.clip(.25 + .55 * l + r.normal(0, .12), 0, 1)))
    v, f, l = bunch(parts); return v, f, l, tube((0, 0, -.1), (0, 0, .06), .05, .03)
def treefern(seed):
    r = np.random.default_rng(seed); h_ = r.uniform(.8, 1.2); parts = []
    for i in range(18): v, f, l = frond((0, 0, h_), i * 2.4 + r.normal(0, .12), r.uniform(.7, .9), r.uniform(.2, .55), r.uniform(.45, .7), .2, 32, r); parts.append((v, f, np.clip(.25 + .55 * l + r.normal(0, .12), 0, 1)))
    v, f, l = bunch(parts); return v, f, l, tube((0, 0, -.1), (0, 0, h_), .08, .06, 9)
def banana(seed):                                         # broad paddles with a bright midrib, a little torn
    r = np.random.default_rng(seed); parts = []; m = 14
    for i in range(9):
        a = i * 2.4 + r.normal(0, .2); d = np.array([math.cos(a), math.sin(a), 0]); sd = np.array([-d[1], d[0], 0]); L_, up, dr, w_ = r.uniform(.6, .95), r.uniform(.6, 1.25), r.uniform(.5, 1.), r.uniform(.12, .17); t = np.linspace(0, 1, m)[:, None]; sp = [0, 0, .12] + d * L_ * t + np.array([0, 0, 1]) * (up * t - dr * t ** 2.1); wd_ = w_ * np.clip(np.sin(np.clip((t - .16) / .84, 0, 1) * math.pi), 0, 1) ** .55 + .008; tear = r.uniform(.78, 1.06, (m, 1)); A_ = sp + sd * wd_ * tear + [0, 0, 1] * wd_ * .45; B_ = sp - sd * wd_ * tear[::-1] + [0, 0, 1] * wd_ * .45
        v = np.r_[A_, sp, B_]; j = np.arange(m - 1)[:, None]; f = np.r_[j + [0, 1, m + 1], j + [0, m + 1, m], j + [m, m + 1, 2 * m + 1], j + [m, 2 * m + 1, 2 * m]]; base_ = np.clip(.45 + .4 * t[:, 0] + r.normal(0, .1), 0, 1); parts.append((v, f, np.r_[base_ * .8, np.clip(base_ + .3, 0, 1), base_ * .8]))
    v, f, l = bunch(parts); return v, f, l, tube((0, 0, -.1), (0, 0, .35), .07, .04)
def giant(seed):                                          # a rainforest giant: a wide layered crown on a tall trunk with plank roots, lianas hanging from it
    v, f, l, (wv_, wf) = broadleaf(seed, 21000, 1.12, 2.15, .055); v[:, 2] = 2.15 + (v[:, 2] - 2.15) * .78; r = np.random.default_rng(seed); wood_ = [(wv_, wf)]
    for i in range(5): a = i * 1.257 + r.normal(0, .2); wood_.append(tube((math.cos(a) * .34, math.sin(a) * .34, -.08), (0, 0, .75), .05, .04, 5))
    for i in range(16): a, q = r.uniform(0, 6.28), r.uniform(.5, 1.05); p_ = np.array([math.cos(a) * q, math.sin(a) * q, 1.95]); wood_.append(tube(p_, p_ + [r.normal(0, .06), r.normal(0, .06), -r.uniform(.5, 1.3)], .012, .008, 4))
    return v, f, l, join(wood_)
if BLOOM:                                               # cherry trees in three pinks, fresh maples, dark pines, azaleas
    S1 = leafmat('s1', '#d77f9f', '#f7b9cd', '#ffe6ee'); S2 = leafmat('s2', '#b8466e', '#ec86a8', '#ffc4d6'); S3 = leafmat('s3', '#dcb4c2', '#fbe2ea', '#ffffff'); MG = leafmat('mg', '#3f6a24', '#83ab3c', '#c6d873'); AZ = leafmat('az', '#a8245c', '#e4558e', '#ffa2c4')
    full = lambda q: broadleaf(q, 24000, 1.06, 1.7, .05); grow('sakura', (1, 2, 3), full, S1); grow('sakura2', (4, 5), full, S2); grow('sakura3', (6, 7), full, S3); grow('maple', (9, 10), broadleaf, MG)
    grow('bushazalea', (31, 32), shrub, AZ); grow('bushpink', (33, 34), shrub, S1); grow('bushgreen', (35, 36, 37), shrub, MG)
if SEA:                                                 # palms, flowering shrubs
    PL = leafmat('pl', '#2c5a1e', '#6a9f36', '#c8d66a'); FE = leafmat('fe', '#2a5f20', '#5fa03a', '#b4d267'); HB = leafmat('hb', '#a8203c', '#f0506a', '#ffb0a8'); YB = leafmat('yb', '#c07a10', '#ffc83a', '#fff0a0'); VB = leafmat('vb', '#7a2c98', '#c86ae0', '#f0b8ff'); GB = leafmat('gb', '#33682a', '#78ab40', '#c6dc78')
    grow('palm', (11, 12, 13, 14), palm, PL); grow('fern', (21, 22, 23), fern, FE); grow('bushhib', (31, 32), shrub, HB); grow('bushsun', (33,), shrub, YB); grow('bushvio', (34, 36), shrub, VB); grow('bushgreen', (35, 37), shrub, GB)
if WILD:
    J1 = leafmat('j1', '#14321a', '#356a28', '#82a444'); J2 = leafmat('j2', '#223f16', '#567f2c', '#a9b955'); J3 = leafmat('j3', '#10301f', '#29583a', '#6a9a64'); PL = leafmat('pl', '#1f4219', '#52842f', '#b0c25c'); FE = leafmat('fe', '#1f4a1a', '#4c8a32', '#a0c45a'); BA = leafmat('ba', '#23571d', '#5a9636', '#bccd6c')
    grow('canopy', (1, 2, 3), giant, J1); grow('canopy2', (4, 5), giant, J2); grow('canopy3', (6, 7), giant, J3); grow('flame', (8,), giant, leafmat('flame', '#3a5a14', '#d8541c', '#ff9a3a')); grow('orchid', (9,), giant, leafmat('orchid', '#2c5a28', '#c0469c', '#f49ad8'))
    grow('palm', (11, 12, 13, 14), palm, PL); grow('fern', (21, 22, 23), fern, FE); grow('treefern', (24, 25), treefern, FE); grow('banana', (26, 27, 28), banana, BA); grow('bushjungle', (31, 32), shrub, J2); grow('bloom', (33, 34, 35), shrub, leafmat('bloom', '#1f5a1c', '#4c9430', '#ff5a96'))
if STORM:                                               # wet dark palms, rainforest crowns behind the beach, broad leaves, a few flowers
    PL = leafmat('pl', '#1c4a24', '#4b8038', '#a3bf62'); FE = leafmat('fe', '#1f5228', '#4a8a3c', '#9cc265'); J1 = leafmat('j1', '#153a22', '#3a7236', '#84a852'); J2 = leafmat('j2', '#1f4424', '#4d7f3a', '#9ab45e'); J3 = leafmat('j3', '#143828', '#326548', '#74a272'); BA = leafmat('ba', '#235c2c', '#589a42', '#b8cf74')
    grow('palm', (11, 12, 13, 14, 15, 16), palm, PL); grow('fern', (21, 22, 23), fern, FE); grow('treefern', (24, 25), treefern, FE); grow('banana', (26, 27, 28), banana, BA); grow('canopy', (1, 2, 3), giant, J1); grow('canopy2', (4, 5), giant, J2); grow('canopy3', (6, 7), giant, J3)
if SKY:                                                 # fresh oaks, silver trees, a few of pale gold; blue hydrangeas
    fl = lambda q: broadleaf(q, 23000, 1.05, 1.72, .05); grow('oak', (4, 5, 6), fl, leafmat('oa', '#2f6a30', '#6aa83e', '#c0dc6a')); grow('silver', (1, 2), fl, leafmat('si', '#5a8a72', '#9cc8a4', '#e2f4dc')); grow('gold', (3,), fl, leafmat('go', '#a8983a', '#dcd05a', '#f8f4a4')); grow('bush', (24, 25), shrub, leafmat('bu', '#3a7a34', '#7ab448', '#cce27a')); grow('bushblue', (21, 22, 23), shrub, leafmat('bb', '#3f6a9c', '#7aa8e8', '#d4e6ff')); grow('bushwhite', (34, 35), shrub, leafmat('bw', '#7aa05a', '#e8eee0', '#ffffff')); grow('fern', (26, 27), fern, leafmat('fe', '#2f7a34', '#66ac44', '#bcdc6a'))
if GARD:                                                # limes and copper beeches of the park, white and pink flowering bushes
    fl = lambda q: broadleaf(q, 23000, 1.05, 1.7, .05); slim = lambda q: conifer(q, 9500, 2.7, .34); grow('oak', (4, 5, 6), fl, leafmat('oa', '#356a2c', '#6fa83c', '#c6dc6e')); grow('silver', (1, 2), fl, leafmat('si', '#5a8a4a', '#a0c868', '#e4eeaa')); grow('rosy', (7, 8), fl, leafmat('rs', '#c76a8c', '#f4a8c0', '#ffe2ea')); grow('cypress', (11, 12, 13), slim, leafmat('cy', '#1f4a26', '#3f7638', '#86aa5a')); grow('bush', (24, 25), shrub, leafmat('bu', '#3a7a34', '#7ab448', '#cce27a')); grow('bushrose', (34, 35), shrub, leafmat('br', '#6f9a3c', '#f0809c', '#ffd0da')); grow('bushwhite', (36, 37), shrub, leafmat('bw', '#7aa05a', '#eef2e4', '#ffffff'))
if HARB:                                                # round limes and dark pines above the town, hydrangeas and roses
    fl = lambda q: broadleaf(q, 23000, 1.0, 1.6, .05); grow('oak', (4, 5, 6), fl, leafmat('oa', '#356a2c', '#74a83c', '#c6d96a')); grow('silver', (1, 2), fl, leafmat('si', '#4f8248', '#93bd62', '#dceaa0')); grow('bush', (24, 25), shrub, leafmat('bu', '#3a7a34', '#7ab448', '#cce27a')); grow('bushblue', (21, 22, 23), shrub, leafmat('bb', '#4a6aa8', '#86a8ec', '#dce8ff')); grow('bushrose', (34, 35), shrub, leafmat('br', '#6f8a3c', '#ee7a92', '#ffc8d0'))
if RUIN:                                                # silver olives, dark slim cypresses, flowering bushes
    slim = lambda q: conifer(q, 9500, 2.7, .34); full = lambda q: broadleaf(q, 22000, .98, 1.5, .044); grow('olive', (1, 2, 3), full, leafmat('ol', '#55703a', '#93a860', '#dbe2a4')); grow('oak', (4, 5, 6), lambda q: broadleaf(q, 23000, 1.08, 1.75, .052), leafmat('oa', '#3f6426', '#77993a', '#c2d064')); grow('cypress', (11, 12, 13), slim, leafmat('cy', '#1f3a22', '#3f6638', '#86a05a'))
    grow('blush', (7, 8), full, leafmat('bl', '#75689c', '#ada0d0', '#e0d8f4')); grow('bushivy', (21, 22, 23), shrub, IVY_ := leafmat('iv', '#335a26', '#66943a', '#b0cc62')); grow('bush', (24, 25), shrub, leafmat('bu', '#55742e', '#98ae4a', '#d8d878')); grow('bushrose', (34, 35), shrub, leafmat('br', '#6f8a3c', '#e8789a', '#ffc4d0')); grow('fern', (26, 27), fern, IVY_)
if LAT:                                                 # umbrella pines: a bare trunk under a flat dark cloud
    def umbra(seed):
        v, f, l, (wv_, wf) = broadleaf(seed, 17000, 1.05, 2.2, .045); z = v[:, 2]; v[:, 2] = 2.35 + (z - 2.2) * .42; return v, f, l, join([tube((0, 0, -.1), (.05, 0, 1.4), .085, .06, 9), tube((.05, 0, 1.4), (.45, .15, 2.25), .045, .02, 6), tube((.05, 0, 1.4), (-.4, -.1, 2.25), .045, .02, 6), tube((.05, 0, 1.4), (0, .4, 2.3), .04, .02, 6), tube((.05, 0, 1.4), (.1, -.4, 2.25), .04, .02, 6)])
    grow('umbra', (1, 2, 3), umbra, leafmat('um', '#1f4a26', '#4a7a34', '#94ac56'))
if FALL:                                                # maples in full colour, dark firs between them, russet ferns
    full = lambda q: broadleaf(q, 23000, 1.05, 1.72, .052); ORANGE = leafmat('orange', '#b8480c', '#f2821e', '#ffc04a'); HONEY = leafmat('honey', '#c0800c', '#f8c02a', '#ffe884'); CRIM = leafmat('crim', '#8a1a10', '#d8402a', '#ff8a4a'); MOSSY = leafmat('mossy', '#5a7024', '#a0ac3a', '#e4cf5a')
    grow('amber', (1, 2, 3), full, ORANGE); grow('gold', (4, 5, 6), full, HONEY); grow('scarlet', (7, 8), full, CRIM); grow('green', (9, 10), full, MOSSY); grow('bushgold', (27, 28), shrub, HONEY); grow('bushred', (26, 29), shrub, CRIM); grow('fern', (21, 22, 23), fern, leafmat('fe', '#8a4a14', '#cf8a2c', '#f0cc6a')); grow('bush', (24, 25), shrub, MOSSY)
if DUNE:                                                # date palms, reeds, dry silver shrubs
    grow('palm', (11, 12, 13, 14), palm, leafmat('pl', '#3c6a24', '#7fa53c', '#d8d878')); grow('fern', (21, 22, 23), fern, leafmat('fe', '#3a7426', '#78a83e', '#cfdc7c')); grow('bushdry', (31, 32, 33), shrub, leafmat('bd', '#6f7a3a', '#a9a85c', '#e6d79a')); grow('bushrose', (34, 35), shrub, leafmat('br', '#8a7a3c', '#e06a86', '#ffb8b8'))
def plant(kind_, x, y, s_, lift=None):
    lib = KINDS[kind_]; a, w_ = lib[rng.integers(len(lib))]; M = Matrix.Translation(W3(x, y, (at(H, x, y)[0] if lift is None else lift))) @ Matrix.Rotation(rng.uniform(0, 6.28) if not (STORM and kind_ == 'palm') else rng.uniform(-.6, .6), 4, 'Z') @ Matrix.Rotation(rng.normal(0, .05), 4, 'X') @ Matrix.Diagonal((s_, s_, s_ * rng.uniform(.9, 1.1), 1)); put(a, M); put(w_, M)

# ---------- building kit: everything below is modelled, in a local frame (u right, v away, z up) ----------
gw = Sh('greywood'); gv = gw.n('VectorMath', {0: gw.n('TexCoord', out='Object'), 1: (1.2, 10, 10)}, operation='MULTIPLY'); gn = gw.n('TexNoise', {'Vector': gv, 'Scale': 2.4, 'Detail': 6., 'Roughness': .7}); greywood = gw.surf(gw.mix(gw.math('MULTIPLY', gw.n('ObjectInfo', out='Random'), .5), gw.mix(gn, C('#5d5850'), C('#c2bcae')), C('#8f7a5e')), .85, gn, .5, .03)
ss = Sh('slab'); sn = ss.noise(5., 6., rough=.7); slab = ss.surf(ss.mix(ss.math('MULTIPLY', ss.n('ObjectInfo', out='Random'), .55), ss.mix(sn, C('#8c857a'), C('#e2dac8')), C('#a8a49c')), .9, ss.noise(18., 5.), .45, .03)
if WILD or SEA:                                                # temple stone: grey, streaked, green where rain lies on it
    sm = Sh('moss'); s1 = sm.noise(5., 6., rough=.7); sc_ = sm.mix(sm.math('MULTIPLY', sm.n('ObjectInfo', out='Random'), .55), sm.mix(s1, C('#6d6a5a'), C('#c6bfa4')), C('#8a8f78')); up_ = sm.n('SeparateXYZ', {0: sm.n('NewGeometry', out='Normal')}, 2)
    sc_ = sm.mix(sm.ramp(sm.math('ADD', sm.math('MULTIPLY', up_, .3), sm.noise(2.6, 6., rough=.72)), .62, .8, 0, .8), sc_, sm.mix(sm.noise(9., 3.), C('#33601e'), C('#7c9c3c'))); slab = sm.surf(sc_, .92, sm.noise(16., 5.), .5, .035)
    plain = Sh('plain'); plain = plain.surf(plain.mix(plain.noise(5., 6., rough=.7), C('#7a7664'), C('#d6ceb0')), .9, plain.noise(18., 5.), .45, .03); th_ = Sh('thatch'); tv_ = th_.n('VectorMath', {0: th_.n('TexCoord', out='Object'), 1: (2, 30, 30)}, operation='MULTIPLY'); thatch = th_.surf(th_.mix(th_.n('TexNoise', {'Vector': tv_, 'Scale': 2., 'Detail': 4.}), C('#6a4e24') if not STORM else C('#5c503a'), C('#d8b468') if not STORM else C('#b9a478')), .95)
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
TEAL = glow('teal', '#2fb8a0', .8); COAL = glow('coal', '#ff7a1c', 2.2)
def lump(S_, u, v, z, a, b_, c, mat=None): put(boulders[rng.integers(len(boulders))] if mat is None else mesh('lump', IV2 * 1., IF2, mat, True), Matrix.Translation(S_.p(u, v, z)) @ S_.R.to_4x4() @ Matrix.Diagonal((a, b_, c, 1)))
boulders = STONES
def tier(S_, w_, d_, z0, h_, cv):                         # one step of the temple: courses of blocks round a core, a paved edge with a lip
    S_.bar((-w_ / 2 + .06, cv, z0 + h_ / 2 - .02), (w_ / 2 - .06, cv, z0 + h_ / 2 - .02), d_ - .12, h_ - .04, slab); rows = max(2, round(h_ / .16)); ch = h_ / rows
    for c in range(rows):
        for (a, b_) in (((-w_ / 2, cv - d_ / 2), (w_ / 2, cv - d_ / 2)), ((-w_ / 2, cv + d_ / 2), (-w_ / 2, cv - d_ / 2)), ((w_ / 2, cv - d_ / 2), (w_ / 2, cv + d_ / 2))):
            a, b_ = np.array(a), np.array(b_); L_ = np.hypot(*(b_ - a)); e = (b_ - a) / L_; t = -.13 * (c % 2)
            while t < L_:
                q = rng.uniform(.2, .34); t0, t1 = max(0, t), min(L_, t + q - .012); t += q
                if t1 - t0 < .05 or (c == rows - 1 and rng.random() < .07): continue
                p0, p1 = a + e * t0, a + e * t1; lip = .05 if c == rows - 1 else rng.uniform(-.015, .015); S_.bar((p0[0], p0[1] - 0, z0 + (c + .5) * ch), (p1[0], p1[1], z0 + (c + .5) * ch), .15 + lip * 2, ch - .012, slab)
def leafy(P, mat, size=.05):                              # ivy: small leaves strewn over given points
    P = np.asarray(P); r = np.random.default_rng(len(P)); N_ = r.standard_normal((len(P), 3)) * .6 + [0, -.7, .6]; N_ /= np.linalg.norm(N_, axis=1)[:, None]; v, f = leaves(P, N_, size, r); put(mesh('ivy', v, f, mat, False, {'v': np.repeat(np.clip(r.normal(.5, .22, len(P)), 0, 1), 4)}))
def pyramid(x, y):
    S_ = Site(x, y, 0.); W_, D_ = 3.7, 2.5; floor(S_, W_ + .8, D_ + .9, .2, .3); z = 0; hs = (.5, .48, .46, .44, .42); sz = []
    for i, h_ in enumerate(hs): q = 1 - i * .165; sz.append((W_ * q, D_ * q, z, h_, .06 * i)); tier(S_, *sz[-1]); z += h_
    front = lambda i: sz[i][4] - sz[i][1] / 2; n_ = 20                     # the great stair up the middle, with cheeks on both sides
    for i in range(n_): t = (i + .5) / n_; v0 = front(0) - .55; v1 = front(4); vv_ = v0 + (v1 - v0) * t; S_.bar((-.36, vv_ + .1, z * t / 2 + .0), (.36, vv_ + .1, z * t / 2 + .0), .22, z * t + .04, plain)
    for u in (-.45, .45):
        for i in range(10): t = (i + .5) / 10; vv_ = front(0) - .55 + (front(4) - front(0) + .55) * t; S_.bar((u - .08, vv_, z * t / 2 + .06), (u + .08, vv_, z * t / 2 + .06), .3, z * t + .16, slab)
        S_.bar((u - .13, front(0) - .66, .2), (u + .13, front(0) - .66, .2), .26, .42, slab); S_.bar((u - .1, front(0) - .66, .44), (u + .1, front(0) - .66, .44), .2, .06, iron); lump(S_, u, front(0) - .66, .49, .08, .08, .05, COAL)
    top_ = .24; w_ = 1.0; d_ = .62                                          # the shrine: pillars, a dark door with teal light, a heavy roof comb
    for u, v in ((-w_ / 2, -d_ / 2), (-.17, -d_ / 2), (.17, -d_ / 2), (w_ / 2, -d_ / 2)): S_.bar((u - .08, top_ + v, z + .27), (u + .08, top_ + v, z + .27), .16, .54, plain)
    S_.bar((-w_ / 2, top_ + .1, z + .27), (w_ / 2, top_ + .1, z + .27), d_ - .12, .54, slab); S_.bar((-.09, top_ - d_ / 2 + .11, z + .2), (.09, top_ - d_ / 2 + .11, z + .2), .02, .4, iron); [S_.bar((q_ - .012, top_ - d_ / 2 + .08, z + .2), (q_ + .012, top_ - d_ / 2 + .08, z + .2), .02, .36, TEAL) for q_ in (-.05, 0, .05)]
    S_.bar((-w_ / 2 - .14, top_, z + .6), (w_ / 2 + .14, top_, z + .6), d_ + .26, .13, plain); S_.bar((-w_ / 2, top_, z + .73), (w_ / 2, top_, z + .73), d_, .14, slab); S_.bar((-.3, top_ + .08, z + .98), (.3, top_ + .08, z + .98), .16, .4, slab); [S_.bar((a_ - .02, top_ - .01, z + .98), (a_ + .02, top_ - .01, z + .98), .02, b_, TEAL) for a_, b_ in ((-.16, .1), (-.08, .18), (0, .24), (.08, .18), (.16, .1))]
    for u in (-.86, .86): S_.bar((u * W_ / 2 * .86 - .02, front(1) - .015, .74), (u * W_ / 2 * .86 + .02, front(1) - .015, .74), .2, .02, plain)
    P_ = []; [P_.append(S_.p(sg * (sz[i][0] / 2 + rng.uniform(-.18, .1)), sz[i][4] + yy_ + rng.normal(0, .1), sz[i][2] + sz[i][3] + .05 - rng.random() ** 2 * .3)) for i in range(5) for sg in (-1, 1) for yy_ in rng.uniform(-.5, .5, 3 - i // 2) * sz[i][1] for _ in range(230)]      # ivy runs down from ledge to ledge
    for i in range(5):
        for _ in range(7): u = rng.uniform(-.5, .5) * sz[i][0]; m = 130; run_ = rng.uniform(.3, 1.) * sz[i][3]; zz = rng.random(m) ** 1.4; [P_.append(S_.p(u + rng.normal(0, .07 * (1.3 - q)), sz[i][4] - sz[i][1] / 2 - .1 - rng.random() * .04, sz[i][2] + sz[i][3] + .04 - q * run_)) for q in zz if abs(u) > .55]
        m = int(500 * (1 - i * .12)); u = rng.uniform(-.5, .5, m) * sz[i][0]; keep_ = nd.gaussian_filter1d(rng.standard_normal(200), 5); keep_ /= keep_.std(); [P_.append(S_.p(a, sz[i][4] - sz[i][1] / 2 + rng.uniform(-.06, .22), sz[i][2] + sz[i][3] + .03)) for a in u if keep_[int((a / sz[i][0] + .5) * 199)] > .3 and abs(a) > .55]
    leafy(P_, J2, .045)
    for i, u, k_ in ((0, -1.72, 'fern'), (1, 1.32, 'bushjungle'), (2, -1.1, 'fern'), (3, .85, 'fern'), (1, -1.35, 'banana'), (0, 1.75, 'banana')): lib = KINDS[k_][0]; M = Matrix.Translation(S_.p(u, sz[i][4] - sz[i][1] / 2 + .1, sz[i][2] + sz[i][3])) @ Matrix.Diagonal((.42, .42, .42, 1)); put(lib[0], M); put(lib[1], M)
def torch(x, y):                                          # a carved post with a bowl of fire
    S_ = Site(x, y, rng.uniform(-.2, .2)); vv, ff = tube((0, 0, -.1), (0, 0, .62), .06, .045, 8); put(mesh('post', vv, ff, bark, True), Matrix.Translation(S_.o)); [S_.bar((-.06, 0, z), (.06, 0, z), .12, .03, ropem) for z in (.2, .46)]; vv, ff = tube((0, 0, .6), (0, 0, .74), .06, .12, 10); put(mesh('bowl', vv, ff, iron, True), Matrix.Translation(S_.o)); lump(S_, 0, 0, .75, .09, .09, .05, COAL)
def ruin(x, y, turn=.1, n_=5):                            # columns of a lost court, some fallen
    S_ = Site(x, y, turn); floor(S_, 1.9, 1.1, .3)
    for i in range(n_): u = -.85 + 1.7 * i / max(1, n_ - 1); pillar(S_, u, .42, (1.15, .5, 1.15, .95, .3)[i % 5], .11)
    S_.bar((-.9, .42, 1.24), (.05, .42, 1.24), .26, .14, slab) if n_ > 3 else None; vv, ff = tube((0, 0, 0), (.85, .1, 0), .11, .1, 14); put(mesh('fallen', vv, ff, slab, True), Matrix.Translation(S_.p(-.35, -.3, .13)))
def gate(x, y, turn=0.):                                  # a stone arch with ivy
    S_ = Site(x, y, turn)
    for u in (-.55, .55): wall(S_, (u - .16, 0), (u + .16, 0), 1.2, 0, .3)
    S_.bar((-.85, 0, 1.3), (.85, 0, 1.3), .38, .18, plain); S_.bar((-.62, 0, 1.46), (.62, 0, 1.46), .32, .15, slab); S_.bar((-.1, -.17, 1.46), (.1, -.17, 1.46), .02, .08, TEAL); leafy([S_.p(rng.uniform(-.85, .85), -.21 + rng.uniform(-.03, .02), 1.42 - rng.random() ** 2 * .7) for _ in range(900)], J2, .04)
def stele(x, y, h_=.95):                                  # a standing stone with a glowing line of signs
    S_ = Site(x, y, rng.uniform(-.2, .2)); S_.bar((-.26, 0, .05), (.26, 0, .05), .4, .12, slab); S_.bar((-.15, 0, h_ / 2 + .1), (.15, 0, h_ / 2 + .1), .17, h_, slab); [S_.bar((-.06 + .03 * (i % 2), -.09, .3 + i * .14), (.06 - .03 * ((i + 1) % 2), -.09, .3 + i * .14), .012, .025, TEAL) for i in range(int(h_ / .16))]
def hut(x, y, turn=0., s_=1.):                            # a hut on stilts under a deep thatched roof
    S_ = Site(x, y, turn); a, b_ = .62 * s_, .46 * s_
    for u in (-a, a):
        for v in (-b_, b_): S_.bar((u, v, -.1), (u, v, 1.0 * s_), .07, .07, wood)
    for i in range(9): u = -a * 1.15 + 2.3 * a * i / 8; S_.bar((u, -b_ * 1.5, .36), (u, b_ * 1.15, .36), .14 * s_, .04, greywood)
    for v in (-b_, b_): [S_.bar((-a if j < 3 or v > 0 else .12, v, .45 + j * .1), (a if v > 0 or j > 2 else a, v, .45 + j * .1), .04, .085, greywood) for j in range(4)]
    for u in (-a, a): [S_.bar((u, -b_, .45 + j * .1), (u, b_, .45 + j * .1), .04, .085, greywood) for j in range(5)]
    vv, ff = tube((0, 0, 1.28 * s_), (0, 0, 1.62 * s_), .3 * s_, .02, 14); put(mesh('cap', vv, ff, thatch, True), Matrix.Translation(S_.o)); [S_.bar((-.1 * s_, 0, z), (.1 * s_, 0, z), .2 * s_, .03, ropem) for z in (1.46 * s_,)]
    for lay in range(9):
        t = lay / 9; q = 44; ra, rb, z0 = 1.05 * s_ * (1 - t * .92), .85 * s_ * (1 - t * .92), .86 * s_ + .62 * s_ * t
        for i in range(q): an = (i + .5 * (lay % 2)) / q * 6.283; S_.bar((math.cos(an) * ra, math.sin(an) * rb, z0 - .03), (math.cos(an) * ra * (.72 - .1 * t), math.sin(an) * rb * (.72 - .1 * t), z0 + .17), (.16 * (1 - t * .8) + .03) * s_ * rng.uniform(.8, 1.1), .03, thatch)
    [S_.bar((.02, -b_ * 1.55 - j * .12, .34 - j * .11), (.32, -b_ * 1.55 - j * .12, .34 - j * .11), .09, .03, wood) for j in range(3)]
def canoe(x, y, turn=0., lift=None):
    S_ = Site(x, y, turn, lift); u, t = np.meshgrid(np.linspace(-1, 1, 25), np.linspace(-1, 1, 11)); w_ = .17 * (1 - abs(u) ** 2.6) + .004; v = np.c_[(u * .72).ravel(), (t * w_).ravel(), (.02 + .16 * abs(t) ** 2.2 + .1 * abs(u) ** 4).ravel()]; i = (np.arange(10)[:, None] * 25 + np.arange(24)).ravel(); m = put(mesh('canoe', v, np.c_[i, i + 1, i + 26, i + 25], wood, True), Matrix.Translation(S_.o) @ S_.R.to_4x4()); q = m.modifiers.new('s', 'SOLIDIFY'); q.thickness = .025; [S_.bar((k_, -.13, .13), (k_, .13, .13), .07, .02, greywood) for k_ in (-.3, .3)]
def serpent(x, y, s_=1.):                                 # an old stone serpent, coiled, its head raised over the road
    S_ = Site(x, y, 0.); m = 230; t = np.linspace(0, 1, m); a = 1.2 + t * 6.283 * 2.55; q = (.74 - .4 * t) * s_; P_ = np.c_[np.cos(a) * q, np.sin(a) * q * .92, .14 * s_ + t * .62 * s_]; k_ = t > .8; e = (t[k_] - .8) / .2; end = P_[k_][0]; P_[k_] = np.c_[end[0] * (1 - e) - .1 * e * s_, end[1] * (1 - e) - .42 * e ** 2 * s_, end[2] + (1.0 * np.sin(e * 1.75)) * s_ * 1.15]
    R_ = np.interp(t, [0, .12, .5, .85, 1], [.03, .13, .185, .14, .12]) * s_; V_, F_ = [], []; n_ = 18; an = np.linspace(0, 6.283, n_, endpoint=False)
    for i in range(m): T = P_[min(m - 1, i + 1)] - P_[max(0, i - 1)]; T /= np.linalg.norm(T); u = np.cross(T, [0, 0, 1.]); u = u / (np.linalg.norm(u) + 1e-6); w_ = np.cross(u, T); scale = 1 + .05 * ((i // 3) % 2); V_ += [P_[i] + (u * math.cos(b_) + w_ * math.sin(b_)) * R_[i] * scale for b_ in an]
    F_ = [(i * n_ + j, i * n_ + (j + 1) % n_, (i + 1) * n_ + (j + 1) % n_, (i + 1) * n_ + j) for i in range(m - 1) for j in range(n_)]; M = Matrix.Translation(S_.o); put(mesh('serpent', V_, F_, slab, True), M); h0 = P_[-1]
    hood = IV * [.34 * s_, .075 * s_, .4 * s_]; hood[:, 1] -= .22 * (hood[:, 0] / .34) ** 2 * .3; hood[:, 0] *= 1 - .35 * np.clip(-hood[:, 2] / (.4 * s_), 0, 1); put(mesh('hood', hood + h0 + [0, .06 * s_, -.16 * s_], IF, slab, True), M)
    head = IV * [.135 * s_, .25 * s_, .1 * s_]; head[:, 0] *= 1 - .3 * np.clip(-head[:, 1] / (.25 * s_), 0, 1); head[:, 2] -= .1 * np.clip(-head[:, 1], 0, 1); put(mesh('head', head + h0 + [0, -.14 * s_, .1 * s_], IF, slab, True), M)
    for u in (-1, 1): put(mesh('eye', IV2 * .028 * s_ + h0 + [u * .1 * s_, -.24 * s_, .135 * s_], IF2, TEAL, True), M); put(mesh('mark', IV2 * [.05 * s_, .02 * s_, .1 * s_] + h0 + [u * .17 * s_, -.035 * s_, -.16 * s_], IF2, plain, True), M)
    for i in range(22): a = i / 22 * 6.283; S_.bar((math.cos(a) * .98 * s_, math.sin(a) * .9 * s_, .03), (math.cos(a + .22) * .98 * s_, math.sin(a + .22) * .9 * s_, .03), .2, .1, slab)
def lilies():                                             # pads in the quiet water near the banks, a few in flower
    pad_ = Sh('pad'); pm = pad_.surf(pad_.mix(pad_.n('ObjectInfo', out='Random'), C('#2f7a34'), C('#8ab84a')), .5, spec=.4); an = np.linspace(.25, 6.03, 20); disc = mesh('padm', np.r_[[[0, 0, 0]], np.c_[np.cos(an), np.sin(an), np.full(20, .06)]], [(0, i, i + 1) for i in range(1, 20)], pm, True); an = np.linspace(0, 6.283, 9); fl = Sh('lily').surf(C('#ff9cc8'), .6); petal = mesh('petal', np.r_[[[0, 0, 0]], np.c_[np.cos(an) * np.where(np.arange(9) % 2, 1, .45), np.sin(an) * np.where(np.arange(9) % 2, 1, .45), np.where(np.arange(9) % 2, .7, .2)]], [(0, i, i + 1) for i in range(1, 9)], fl, False)
    for _ in range(26):
        q = rng.integers(60, len(river) - 6); a = river[max(0, q - 4)]; b_ = river[q + 4]; t = (b_ - a) / np.hypot(*(b_ - a)); cx, cy = river[q] + np.array([-t[1], t[0]]) * rng.choice([-1, 1]) * rng.uniform(.32, .5)
        if at(dRoad, cx, cy)[0] < 1. or cy < .6 or any(np.hypot(cx - fx_, cy - fy_) < .9 for fx_, fy_, _ in D.get('fords', [])): continue
        for _ in range(rng.integers(3, 8)):
            px, py = cx + rng.normal(0, .15), cy + rng.normal(0, .16); s_ = rng.uniform(.045, .1)
            if at(dRiver, px, py)[0] > .66: continue
            put(disc, Matrix.Translation(W3(px, py, WATER + .012 + rng.random() * .008)) @ Matrix.Rotation(rng.uniform(0, 6.28), 4, 'Z') @ Matrix.Diagonal((s_, s_, s_, 1)))
            if rng.random() < .2: put(petal, Matrix.Translation(W3(px, py, WATER + .02)) @ Matrix.Rotation(rng.uniform(0, 6), 4, 'Z') @ Matrix.Diagonal((.05, .05, .05, 1)))
def stepping():                                           # flat stones to hop across the river
    for fx_, fy_, _ in D['fords']:
        q = np.argmin(np.hypot(*(river - [fx_, fy_]).T)); a = river[q - 4]; b_ = river[q + 4]; t = (b_ - a) / np.hypot(*(b_ - a)); n_ = np.array([-t[1], t[0]])
        for i, o in enumerate(np.linspace(-.8, .8, 6)): px, py = river[q] + n_ * o + t * (.07 * (-1) ** i + rng.normal(0, .03)); s_ = rng.uniform(.17, .2); put(BLOCKS[rng.integers(16)], Matrix.Translation(W3(px, py, max(WATER - .02, min(at(H, px, py)[0], .05)))) @ Matrix.Rotation(rng.uniform(0, 6.28), 4, 'Z') @ Matrix.Diagonal((s_ * 1.1, s_, .11, 1)))
def hanging():                                            # curtains of green over the cliffs
    P_ = []; c_ = cand[rng.permutation(len(cand))[:260]]
    for (r_, q) in c_:
        x, y = X0 + q / RES + rng.normal(0, .05), Y0 + r_ / RES; top_, low = hiH[r_, q], loH[r_, q]; m = 70; k_ = rng.random(m) ** 1.3; long_ = rng.uniform(.5, 1.) * min(1.1, max(.35, top_ - low)); [P_.append(W3(x + rng.normal(0, .05 + .05 * (1 - v)), y + .13 + .04 * v, top_ + .04 - v * long_)) for v in k_]
    leafy(P_, J1, .045)
TORO = glow('toro', '#ffcf86', 1.5)
def tiles_(S_, w_, d_, z, rise, over=.22):                 # a tiled roof with upturned corners
    a_ = 33; u, v = np.meshgrid(np.linspace(-1, 1, a_), np.linspace(-1, 1, a_)); m = np.maximum(abs(u), abs(v)); q = 1 - m; hh_ = rise * (q ** 1.35) + .16 * (np.clip(abs(u) * abs(v), 0, 1) ** 4) * rise ** .5; rib = .012 * np.sin(np.where(abs(u) > abs(v), v, u) * 46)
    V_ = np.c_[(u * (w_ / 2 + over)).ravel(), (v * (d_ / 2 + over)).ravel(), (z + hh_ + rib).ravel()]; i = (np.arange(a_ - 1)[:, None] * a_ + np.arange(a_ - 1)).ravel(); F_ = np.c_[i, i + 1, i + a_ + 1, i + a_]
    put(mesh('tiles', V_, F_, roofm, True), Matrix.Translation(S_.o) @ S_.R.to_4x4()); [S_.bar((-w_ / 2 - over, y, z - .015), (w_ / 2 + over, y, z - .015), .06, .05, lacquer) for y in (-d_ / 2 - over + .03, d_ / 2 + over - .03)]; [S_.bar((x, -d_ / 2 - over, z - .015), (x, d_ / 2 + over, z - .015), .06, .05, lacquer) for x in (-w_ / 2 - over + .03, w_ / 2 + over - .03)]
rt = Sh('rooftile'); roofm = rt.surf(rt.mix(rt.noise(9., 5., rough=.7), C('#39474d'), C('#7d8f92')), .6, rt.noise(22., 4.), .4, .03, spec=.35); pl_ = Sh('plaster'); plasterm = pl_.surf(pl_.mix(pl_.noise(4., 5.), C('#d9cfb8'), C('#f6efdf')), .9)
def pagoda(x, y):
    S_ = Site(x, y, 0.); floor(S_, 2.5, 1.9, .05); S_.bar((-1., 0, .12), (1., 0, .12), 1.5, .2, slab); z = .22
    for i, w_ in enumerate((1.25, 1.02, .8)):
        h_ = .5 - .05 * i; S_.bar((-w_ / 2 + .05, 0, z + h_ / 2), (w_ / 2 - .05, 0, z + h_ / 2), w_ * .8 - .1, h_, plasterm); d_ = w_ * .8
        for u in np.linspace(-w_ / 2, w_ / 2, 4): S_.bar((u, -d_ / 2, z), (u, -d_ / 2, z + h_), .065, .065, lacquer)
        for q_ in (.06, h_ * .62): S_.bar((-w_ / 2, -d_ / 2 - .01, z + q_), (w_ / 2, -d_ / 2 - .01, z + q_), .04, .04, lacquer)
        S_.bar((-w_ * .13, -d_ / 2 + .02, z + h_ * .34), (w_ * .13, -d_ / 2 + .02, z + h_ * .34), .03, h_ * .5, TORO if i else greywood); z += h_; tiles_(S_, w_, d_, z, .3 if i < 2 else .46, .3 - .03 * i); z += .16
    S_.bar((0, 0, z + .2), (0, 0, z + .85), .035, .035, iron); [S_.bar((-.075, 0, z + .4 + .09 * j), (.075, 0, z + .4 + .09 * j), .15, .022, capq) for j in range(5)]
def teahouse(x, y):
    S_ = Site(x, y, .06); floor(S_, 2.3, 1.6, .1); S_.bar((-.95, 0, .14), (.95, 0, .14), 1.25, .1, wood); S_.bar((-.75, .1, .48), (.75, .1, .48), .85, .62, plasterm)
    for u in np.linspace(-.9, .9, 5): S_.bar((u, -.56, .1), (u, -.56, .8), .06, .06, wood)
    for u in (-.48, 0, .48): S_.bar((u - .2, -.34, .46), (u + .2, -.34, .46), .02, .46, TORO if u else greywood); [S_.bar((u - .2, -.36, .3 + .15 * j), (u + .2, -.36, .3 + .15 * j), .02, .02, greywood) for j in range(3)]
    tiles_(S_, 1.95, 1.3, .8, .52, .2)
def torii(x, y, s_=1., lift=None):
    S_ = Site(x, y, 0., lift); a, h_ = .52 * s_, 1.25 * s_
    for u in (-a, a): vv, ff = tube((0, 0, -.6 if lift is not None else -.1), (-u * .1, 0, h_), .085 * s_, .07 * s_, 14); put(mesh('leg', vv, ff, lacquer, True), Matrix.Translation(S_.p(u, 0, 0))); S_.bar((u - .11 * s_, 0, .05), (u + .11 * s_, 0, .05), .22 * s_, .14 * s_, capq)
    S_.bar((-a * 1.35, 0, h_ * .77), (a * 1.35, 0, h_ * .77), .08 * s_, .1 * s_, lacquer); n_ = 12
    for j in range(n_): u0, u1 = -1.75 + 3.5 * j / n_, -1.75 + 3.5 * (j + 1) / n_; f_ = lambda u: h_ + .05 * s_ * u * u; S_.bar((u0 * a, 0, f_(u0)), (u1 * a, 0, f_(u1)), .13 * s_, .12 * s_, lacquer); S_.bar((u0 * a, 0, f_(u0) + .08 * s_), (u1 * a, 0, f_(u1) + .08 * s_), .19 * s_, .055 * s_, capq)
    S_.bar((-.08 * s_, -.02, h_ * .88), (.08 * s_, -.02, h_ * .88), .05 * s_, .2 * s_, plasterm)
def toro(x, y, s_=.9):                                    # a stone lantern
    S_ = Site(x, y, rng.uniform(-.2, .2)); t_ = lambda z0, z1, r0, r1, m, n_=6: put(mesh('toro', *tube((0, 0, z0 * s_), (0, 0, z1 * s_), r0 * s_, r1 * s_, n_), m), Matrix.Translation(S_.o))
    t_(-.05, .08, .2, .17, slab); t_(.08, .46, .07, .06, slab, 10); t_(.46, .54, .08, .17, slab); t_(.54, .74, .1, .1, TORO); [S_.bar((math.cos(a) * .115 * s_, math.sin(a) * .115 * s_, .54 * s_), (math.cos(a) * .115 * s_, math.sin(a) * .115 * s_, .74 * s_), .035 * s_, .035 * s_, slab) for a in np.arange(6) * 1.0472]
    t_(.74, .88, .25, .06, slab); t_(.88, .97, .05, .02, slab, 8)
coral = Sh('coral').surf(C('#e8543c'), .6, spec=.3); clothq = Sh('sailcloth'); clothm = clothq.surf(clothq.mix(clothq.noise(3., 3.), C('#efe6d2'), C('#ffffff')), .9); GLOWL = glow('beacon', '#ffd98a', 2.2)
def lighthouse(x, y):
    S_ = Site(x, y, 0.); t_ = lambda z0, z1, r0, r1, m, n_=28: put(mesh('light', *tube((0, 0, z0), (0, 0, z1), r0, r1, n_), m, True), Matrix.Translation(S_.o)); t_(-.1, .12, .42, .4, slab)
    h_ = 1.75; r_ = lambda z: .29 - .11 * z / h_; bands = np.linspace(.1, h_, 6)
    for i, (a, b_) in enumerate(zip(bands[:-1], bands[1:])): t_(a, b_, r_(a), r_(b_), whitem if i % 2 == 0 else coral)
    t_(h_, h_ + .06, .27, .27, slab); t_(h_ + .06, h_ + .3, .115, .115, GLOWL, 12); t_(h_ + .3, h_ + .52, .19, .01, coral)
    for a in np.arange(0, 6.2, .5236): S_.bar((math.cos(a) * .25, math.sin(a) * .25, h_ + .05), (math.cos(a) * .25, math.sin(a) * .25, h_ + .19), .018, .018, iron); a2 = a + .5236; S_.bar((math.cos(a) * .25, math.sin(a) * .25, h_ + .19), (math.cos(a2) * .25, math.sin(a2) * .25, h_ + .19), .018, .018, iron)
    S_.bar((-.08, -.31, .1), (-.08, -.31, .42), .16, .05, greywood); S_.bar((.06, -.26, .95), (.06, -.26, 1.08), .08, .03, iron)
    floor(S_, .9, .7, .3)
def sailboat(x, y, turn=0.):                              # a small fishing boat with a white sail
    canoe(x, y, turn, WATER); S_ = Site(x, y, turn, WATER); S_.bar((.05, 0, .05), (.05, 0, 1.05), .03, .03, wood); S_.bar((.05, 0, .22), (-.55, 0, .26), .025, .025, wood)
    u, t = np.meshgrid(np.linspace(0, 1, 12), np.linspace(0, 1, 12)); w_ = (1 - t) * u; v = np.c_[(.04 - .58 * w_).ravel(), (.1 * np.sin(w_ * 3.1) * (1 - t)).ravel(), (.27 + .75 * t).ravel()]; i = (np.arange(11)[:, None] * 12 + np.arange(11)).ravel(); put(mesh('sail', v, np.c_[i, i + 1, i + 13, i + 12], clothm, True), Matrix.Translation(S_.o) @ S_.R.to_4x4())
    v = np.array([(.08, 0, .95), (.08, 0, .3), (.6, 0, .24)]); put(mesh('jib', v, [[0, 1, 2]], clothm, False), Matrix.Translation(S_.o) @ S_.R.to_4x4())
def rocks():                                            # smooth boulders half in the water, off every shore
    sh = np.argwhere(abs(dRiver - .42) < .03); sh = sh[rng.permutation(len(sh))]; done = []
    for r_, q in sh:
        x, y = X0 + q / RES, Y0 + r_ / RES
        if at(dRoad, x, y)[0] < 1.0 or any((a - x) ** 2 + (b - y) ** 2 < 1.4 for a, b in done): continue
        done.append((x, y))
        for _ in range(rng.integers(2, 5)): s_ = rng.choice([.07, .11, .17, .23], p=[.35, .3, .22, .13]); u, v = x + rng.normal(0, .2), y + rng.normal(0, .16); block(u, v, max(at(H, u, v)[0], WATER - .04), s_ * 1.3, s_, s_ * .8, rng.uniform(0, 6), BLOCKS if s_ > .1 else STONES)
        if len(done) > 34: break
def driftwood(x, y, turn=0., long_=.8):                    # a bleached trunk thrown up by the waves, two stumps of branches on it
    S_ = Site(x, y, turn); vv, ff = tube((-long_ / 2, 0, .05), (long_ * .1, .03, .07), .06, .055, 10); put(mesh('drift', vv, ff, driftm, True), Matrix.Translation(S_.o) @ S_.R.to_4x4()); vv, ff = tube((long_ * .1, .03, .07), (long_ / 2, -.03, .1), .055, .03, 10); put(mesh('drift', vv, ff, driftm, True), Matrix.Translation(S_.o) @ S_.R.to_4x4())
    for a, b_ in (((-.1, 0, .08), (.02, .16, .2)), ((.16, .02, .08), (.3, -.12, .16))): vv, ff = tube(a, b_, .028, .012, 7); put(mesh('twig', vv, ff, driftm, True), Matrix.Translation(S_.o) @ S_.R.to_4x4())
def stack(x, y, s_=1.):                                 # a sea stack: black rocks the surf breaks on
    for u, v, q, t in ((0, 0, .34, 1.7), (.3, .12, .22, 1.2), (-.28, .1, .2, 1.1), (.08, .26, .15, .9), (-.5, .2, .12, .8), (.52, .22, .11, .8)): block(x + u * s_, y + v * s_, WATER - .06, q * s_ * 1.15, q * s_, q * s_ * t, rng.uniform(0, 6))
MOREMAKE = {'driftwood': driftwood, 'stack': stack, 'rocks': rocks, 'lighthouse': lighthouse, 'sailboat': sailboat, 'pagoda': pagoda, 'teahouse': teahouse, 'torii': torii, 'toro': toro, 'pyramid': pyramid, 'torch': torch, 'ruin': ruin, 'gate': gate, 'stele': stele, 'hut': hut, 'canoe': canoe, 'serpent': serpent, 'lilies': lilies, 'stepping': stepping, 'hanging': hanging}
if WINTER: exec(compile(open(os.path.join(HERE, 'winter.py')).read(), 'winter.py', 'exec'))
if SKY: exec(compile(open(os.path.join(HERE, 'sky.py')).read(), 'sky.py', 'exec'))
if HARB: exec(compile(open(os.path.join(HERE, 'harbour.py')).read(), 'harbour.py', 'exec'))
if GARD: exec(compile(open(os.path.join(HERE, 'garden.py')).read(), 'garden.py', 'exec'))
if RUIN: exec(compile(open(os.path.join(HERE, 'ruins.py')).read(), 'ruins.py', 'exec'))
if FALL: exec(compile(open(os.path.join(HERE, 'autumn.py')).read(), 'autumn.py', 'exec'))
if DUNE: exec(compile(open(os.path.join(HERE, 'desert.py')).read(), 'desert.py', 'exec'))
MAKE = {'lamp': lamp, 'fir': fir, 'gifts': gifts, 'chapel': chapel, 'mill': mill, 'hall': hall, 'house': house, 'well': well, 'tent': tent, 'logs': logs, 'crate': crate, 'fence': lambda *p: fence(p)}
kind = np.array(K['kind']).reshape(K['rows'], K['cols']); liftT = np.array(K['lift']).reshape(kind.shape)
keep = [(x + u * p, y + v * q - at(H, x + u * p, y + v * q)[0]) for x, y, p, q in D['zones'] for u in np.linspace(-1, 1, 9) for v in (-.7, 0, .8) if u * u + v * v < 1.2]
keep += [(p[0], p[1] - l) for p, l in zip(road[::3], rh[::3])]; keep += [(p[0], p[1] - l - .5) for p, l in zip(road[::3], rh[::3])]; keep += [(x + a, y + .1) for x, y, q in D['clear'] for a in np.linspace(-q * .8, q * .8, 5)]; keep = np.array(keep)      # nor in front of a building
def hides(x, y, h, w_): f = y - at(H, x, y)[0]; return ((abs(keep[:, 0] - x) < w_ * .5 + .04) & (keep[:, 1] < f + .12) & (keep[:, 1] > f - h * .97)).any()      # would it stand in front of the road or a building plot?
def free(x, y, r):
    if any(((x - a) / (p + r + .25)) ** 2 + ((y - b) / (q + r + .25)) ** 2 < 1 for a, b, p, q in D['zones']): return False
    return at(dRoad, x, y)[0] > .72 + r * .3 and at(dRiver, x, y)[0] > 1.0 + r * .25 and at(steep, x, y)[0] < 1.0
spots = [(x, y, .5) for x, y in D['fires']] + [tuple(q) for q in D['clear']]
MAKE.update(MOREMAKE)
def crag(x, y, rx, ry):                                 # an outcrop of pale rock, highest in the middle
    for _ in range(170):
        a, q = rng.uniform(0, 6.283), rng.random() ** .6; u, v = x + math.cos(a) * rx * q, y + math.sin(a) * ry * q; h = (1 - q) ** .8; s = rng.uniform(.16, .5) * (.55 + .7 * h); block(u, v, h * .75 * rng.uniform(.6, 1.05), s * 1.2, s, s * rng.uniform(.8, 1.25), rng.uniform(0, 6))
    for _ in range(90): a, q = rng.uniform(0, 6.283), rng.uniform(.9, 1.25); s = rng.uniform(.03, .1); block(x + math.cos(a) * rx * q, y + math.sin(a) * ry * q, .1, s * 1.3, s, s, rng.uniform(0, 6), STONES)
MAKE['crag'] = crag
if (HARB or GARD) and os.environ.get('OMW_SIGN'): D['props'] = []      # a thing on nothing needs no town built first
if WIDE and (HARB or GARD): D['props'] = D['props'] + E_['props']
for nm, *args in D['props']: MAKE[nm](*args)
DRAFT = os.environ.get('OMW_TREES')                    # propose trees inside the board; keep the good ones in citadel.json, walkers go round them
nt = 0; forest = field(1.6, 31); woods = []
def tree(kind_, x, y, s_):                              # what would stand in or right before the citadel is left out, but only after it was drawn by lot
    global nt; n_ = len(COL.objects); plant(kind_, x, y, s_); u, v = x - CX, y - at(H, x, y)[0] - CY + at(H, CX, CY)[0]
    if abs(u) < 1.75 and -.75 < v < (.95 if kind_.startswith(('bush', 'fern', 'banana', 'bloom')) else 2.6) and (v > 0 or abs(u) < 1.6): [bpy.data.objects.remove(o) for o in list(COL.objects)[n_:]]; print('no', kind_, round(x, 2), round(y - at(H, x, y)[0], 2)); return
    if D.get('castle2'):
        u, v = x - D['castle2'][0], y - at(H, x, y)[0] - D['castle2'][1]
        if abs(u) < 1.75 and -.75 < v < (.95 if kind_.startswith(('bush', 'fern')) else 2.6) and (v > 0 or abs(u) < 1.6): [bpy.data.objects.remove(o) for o in list(COL.objects)[n_:]]; return
    woods.append((x, y, s_, kind_)); nt += 1
if WIDE:
    D['trees'] = []
    for x, yl, s_, nm in json.load(open(WIDE)):          # back from the picture to the ground
        y = yl
        for _ in range(12): y = yl + at(H, x, y)[0]
        D['trees'].append((nm, x, y, s_))
for nm, x, y, s_ in D['trees']: tree(nm, x, y, s_); spots.append((x, y, s_ * .7))
TREES = D['mix'] if D.get('mix') else ['oak', 'umbra', 'olive', 'umbra', 'oak', 'olive', 'cypress'] if LAT else ['oak', 'silver', 'oak', 'rosy', 'oak', 'silver', 'cypress'] if GARD else ['oak', 'silver', 'pine', 'oak', 'silver', 'oak', 'pine'] if HARB else ['oak', 'oak', 'pine', 'silver', 'oak', 'gold', 'pine'] if SKY else ['pine', 'pine', 'bare', 'pine', 'pine', 'bare', 'pine'] if WINTER else ['palm'] * 7 if DUNE else ['palm', 'canopy', 'canopy2', 'palm', 'canopy3', 'palm'] if STORM else ['palm'] * 7 if SEA else ['sakura', 'sakura2', 'maple', 'sakura3', 'sakura', 'maple', 'sakura2'] if BLOOM else ['bare', 'bare', 'pine', 'bare', 'bare', 'bare', 'pine'] if SNOW else ['amber', 'gold', 'scarlet', 'amber', 'green', 'scarlet', 'pine'] if FALL else ['olive', 'oak', 'olive', 'oak', 'cypress', 'blush', 'oak'] if RUIN else ['canopy', 'canopy2', 'palm', 'canopy3', 'canopy', 'canopy2', 'palm'] if WILD else ['amber', 'gold', 'amber', 'gold', 'scarlet', 'green', 'pine']; BUSH = ['bush', 'bushrose', 'bush', 'bushwhite', 'bush', 'bushrose'] if GARD else ['bush', 'bushblue', 'bush', 'bushrose', 'bush', 'bushblue'] if HARB else ['bushdry', 'bushdry', 'bushdry', 'bushrose', 'bushdry', 'bushdry'] if DUNE else ['banana', 'fern', 'bushgreen', 'treefern', 'fern', 'bushhib'] if STORM else ['bushhib', 'fern', 'bushgreen', 'bushvio', 'fern', 'bushsun'] if SEA else ['bushazalea', 'bushgreen', 'bushpink', 'bushgreen', 'bushazalea', 'bushgreen'] if BLOOM else ['bush', 'bushfrost', 'bushfrost', 'bush', 'bushfrost', 'bushfrost'] if SNOW else ['fern', 'bushred', 'bush', 'bushgold', 'fern', 'bushwine'] if FALL else ['bushivy', 'bush', 'fern', 'bushrose', 'bushivy', 'bush'] if RUIN else ['bush', 'bushblue', 'fern', 'bush', 'bushwhite', 'bushblue'] if SKY else ['banana', 'fern', 'fern', 'bushjungle', 'fern', 'bloom'] if WILD else ['bush', 'bush', 'bushwine', 'bushred', 'bush', 'bushgold']
glade = field(2.6, 32) if WIDE else field(1.1, 33) if DUNE else None
for _ in range(9000 if not WIDE else int(9000 * SIZE)):
    x, y = rng.uniform(VIEW[0] - .8, VIEW[2] + .8), rng.uniform(VIEW[1] - 1, VIEW[3] + (2.2 if not WIDE else 4)); out = x < -.5 or x > 26.4 or y > 14.2 or y < 1.0; pines = at(forest, x, y)[0] > .35
    if WIDE:
        if within(x, y - at(H, x, y)[0], .3) or (at(glade, x, y)[0] > (.75 if SNOW else 1.15) and rng.random() < .93): continue
        out = True
    if LAT and (abs(y - 8.8) < 1.1 or y < 1.0 and x > 0 and rng.random() < 0): continue
    if LAT and y > 1.1 and (x < -.6 or x > 26.6 or y > 14.2) and rng.random() < .6: continue
    if GARD and (y > -4.6 if not WIDE else y > -4.6 and -4.5 < x < 29 and y < 15): continue
    if HARB and y > (-4.1 if not WIDE else -4.4) and not (WIDE and (x < -6 or x > 31) and y < 1.5): continue      # the woods stay behind the town
    if DUNE and at(glade, x, y)[0] < 1.75 and rng.random() < (.9985 if WIDE else .99): continue      # palms keep together, the rest is open sand
    kind_ = ('palm' if (WILD or SEA or DUNE) and not HARB else 'cypress' if RUIN or GARD else 'pine') if (pines and rng.random() < (.45 if WILD else .3 if BLOOM else .75)) else TREES[rng.integers(6)]; s_ = rng.uniform(.8, 1.12) if kind_ != 'pine' else rng.uniform(.75, 1.15); R_ = (1.0 if kind_ not in ('pine', 'palm') else .55 if kind_ == 'pine' else .75) * s_; s_ *= 1 if out else .82; R_ *= 1 if out else .82; tall = (2.3 if not (WILD or SEA) else 2.95) * s_ * CE + R_ * SE * .6
    r = R_ * (.62 if out else .8); near = any((a - x) ** 2 + ((b - y) * 1.25) ** 2 < (r + c * .85) ** 2 for a, b, c in spots)
    if not near and (out or (DRAFT and rng.random() < .07)) and free(x, y, r * .45) and not hides(x, y, tall, R_ * 2): tree(kind_, x, y, s_); spots.append((x, y, r)); continue
    kind_ = BUSH[rng.integers(6)]; s_ = rng.uniform(.4, .95); r = .5 * s_
    if LAT and 0 < x < 26 and 1.35 < y < 13.6: continue      # the meadow is for the player
    if rng.random() < (.3 if WILD or STORM else .12 if BLOOM or SEA or FALL or RUIN or SKY else .035) and free(x, y, r * .8) and not hides(x, y, .55 * s_, s_) and not any((a - x) ** 2 + (b - y) ** 2 < (r + c * .8) ** 2 for a, b, c in spots): tree(kind_, x, y, s_); spots.append((x, y, r))
json.dump([[round(float(x), 2), round(float(y - at(H, x, y)[0]), 2), round(float(s_), 2), k_] for x, y, s_, k_ in woods], open(os.path.join(WORK, 'woods.json'), 'w'))      # every tree and bush as the picture shows it, for the swaying in art-alive.js
if DRAFT: json.dump([[k_, round(float(x), 2), round(float(y), 2), round(float(s_), 2)] for x, y, s_, k_ in woods if s_ > .6 and not k_.startswith(('bush', 'fern', 'banana', 'bloom')) and -.6 < x < EASTEND and .2 < y < 14.6], open(os.path.join(WORK, 'trees.json'), 'w'))
# ---------- fallen leaves, thickest under the trees that dropped them ----------
P, V_ = [], []; tone = {'amber': ('#d9701a', '#e89a2c'), 'gold': ('#e8a81c', '#c98a1c'), 'scarlet': ('#c23a18', '#e0602a'), 'bushwine': ('#98183c', '#c03050'), 'bushred': ('#c23a18', '#e0602a'), 'sakura': ('#f7b9cd', '#ffe0ea'), 'sakura2': ('#ec86a8', '#f7b0c8'), 'sakura3': ('#fff2f6', '#f8d4e0')}
for x, y, s_, k_ in woods if not SNOW else []:
    if k_ not in tone: continue
    m = int((420 if k_[0] != 'b' or k_ not in ('bushwine', 'bushred') else 40) * s_ * (.4 if WIDE else 1)); a = rng.uniform(0, 6.28, m); q = rng.exponential(.8, m) * s_ + .25; px, py = x + np.cos(a) * q + .35 * s_, y + np.sin(a) * q * .8 + .1; P.append(np.c_[px, py]); V_.append(np.array([C(tone[k_][i])[:3] for i in rng.integers(0, 2, m)]))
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
i = (np.arange(25)[:, None] * m + np.arange(m)).ravel(); j = (np.arange(25)[:, None] * m + (np.arange(m) + 1) % m).ravel(); one = np.ones(len(bx)); (put if not GARD else lambda m_: None)(mesh('bank', np.c_[bx, -by / SE, bl / CE], np.c_[i, j, j + m, i + m][:, ::-1][~np.isin(i % m, np.flatnonzero((a > 1.85) & (a < 2.75)))], ground if not SNOW else snowm, True, {'green': np.array([[.12 if 1.75 < t < 3. else .45 + .16 * w_ for t, w_ in zip(a, wob)] for q in ring]).ravel(), 'pad': one * 9, 'road': one * 9, 'river': one * 9, 'steep': one * 0}))
def tufts(n_, lo, hi, tall):
    t = rng.uniform(0, 6.2832, n_ // 26); t = t[(t < 1.8) | (t > 2.85)]; q = rng.uniform(lo, hi, len(t)); t, q = np.repeat(t, 26), np.repeat(q, 26); x = CX + 1.32 * q * np.cos(t) + rng.normal(0, .035, len(t)); y = CY + .02 + .62 * q * np.sin(t) + rng.normal(0, .025, len(t)); k = len(x)
    idx = np.clip((court(x, y) - .5) / 25 * 625, 0, 25); l = at(H, x, y) + nd.map_coordinates((bl - at(H, bx, by)).reshape(26, m), [idx, t / 6.2832 * m], order=1, mode='wrap'); f_ = rng.uniform(0, 6.28, k); w_ = .008 + .007 * rng.random(k); h = tall * rng.uniform(.5, 1.3, k); ln = rng.uniform(.02, .11, k)
    p0 = np.c_[x - np.cos(f_) * w_, -y / SE - np.sin(f_) * w_, l / CE - .02]; p1 = np.c_[x + np.cos(f_) * w_, -y / SE + np.sin(f_) * w_, l / CE - .02]; p2 = np.c_[x - np.sin(f_) * ln, -y / SE + np.cos(f_) * ln, l / CE + h]; u = rng.random((k, 1)); tip = (lush * u + dry * (1 - u)) * rng.uniform(.7, 1.3, (k, 1)) * 1.2
    put(mesh('tufts', np.stack([p0, p1, p2], 1).reshape(-1, 3), np.arange(3 * k).reshape(-1, 3), blade, False, {'tint': np.stack([tip * .5, tip * .5, tip], 1).reshape(-1, 3)}))
if not GARD: tufts(6500 if not SNOW else 1500, .84, 1.16, .17); tufts(2600 if not SNOW else 900, 1.1, 1.5, .15)
for _ in range(95 if not GARD else 0):                                    # rubble and fallen facing stones
    t = rng.uniform(0, 6.2832); q = 1.03 + abs(rng.normal(0, .2)); x, y = CX + 1.32 * q * math.cos(t), CY + .02 + .62 * q * math.sin(t); s_ = rng.choice([.025, .045, .075, .11], p=[.45, .3, .17, .08])
    if 1.8 < t < 2.85 and s_ > .03: continue
    block(x, y, at(H, x, y)[0] + (.05 if q < 1.15 else 0), s_ * 1.4, s_, s_ * .8, rng.uniform(0, 6), BLOCKS if s_ > .07 else STONES)
def unseen(v, f): o = put(mesh('wall', v, f, bark, False)); o.visible_camera = False; o.visible_glossy = False
def drum(x, y, rx, ry, z0, z1, n_=28): t = np.linspace(0, 6.2832, n_, endpoint=False); c_ = np.c_[x + rx * np.cos(t), -y / SE + ry * np.sin(t)]; v = np.r_[np.c_[c_, np.full(n_, z0)], np.c_[c_, np.full(n_, z1)], [[x, -y / SE, z1]]]; i = np.arange(n_); j = (i + 1) % n_; f = np.r_[np.c_[i, j, j + n_], np.c_[i, j + n_, i + n_], np.c_[i + n_, j + n_, np.full(n_, 2 * n_)]]; unseen(v, f)
b0 = base / CE - .1; drum(CX + .02, CY - .1, .93, .55, b0, b0 + 3.3, 4 * 7)
for u, v, z in ((-.8, -.05, 3.6), (-.15, -.42, 4.1), (.88, -.2, 3.9), (.3, .3, 3.3)): drum(CX + u, CY + v, .24, .24, b0, b0 + z, 12)
# ---- end of the foot
if D.get('castle2') and not os.environ.get('OMW_FOOT2'):       # the same earth and shadow for the second castle
    os.environ['OMW_FOOT2'] = '1'; one_, (CX, CY) = (CX, CY), D['castle2']; src_ = open(os.path.join(HERE, 'scene.py')).read(); exec(src_[src_.index('# ---------- the foot of the citadel'):src_.index('# ---- end of the ' + 'foot')]); CX, CY = one_

MILL = os.environ.get('OMW_MILL')                      # the mill without its sails (bare), or the sails alone on nothing (sails): the game turns them
if MILL:
    for o in (list(SAILS) if MILL == 'bare' else [o for o in COL.objects if o not in set(SAILS)]): bpy.data.objects.remove(o)
    if MILL == 'sails': sc.render.film_transparent = True
if os.environ.get('OMW_SIGN'):                         # only the builder's sign, on nothing: OMW_SIGN=plain|high, crop -0.5 -0.9 0.5 0.3
    bpy.data.batch_remove(list(COL.objects))
    H = H * 0; S_ = Site(0, 0, 0); S_.bar((0, 0, -.05), (0, .0, .72), .07, .07, wood)
    for i, z in enumerate((.62, .76, .9)): S_.bar((-.27 + .02 * (i % 2), -.05, z), (.27 + .02 * (i % 2), -.05, z), .035, .135, sail)
    for u in (-.2, .2): S_.bar((u, -.075, .55), (u, -.075, .97), .05, .03, wood)
    S_.bar((-.05, -.1, .6), (.05, -.1, .84), .05, .055, wood); S_.bar((-.06, -.115, .9), (.15, -.115, .815), .075, .11, iron)      # a hammer
    if os.environ['OMW_SIGN'] == 'high': fl = Sh('flag'); S_.bar((.27, 0, .0), (.27, 0, 1.35), .035, .035, wood); vv = [(.28, 0, 1.33), (.28, 0, 1.06), (.66, .03, 1.2)]; put(mesh('flag', [tuple(S_.p(*q)) for q in vv], [[0, 1, 2]], fl.surf(C('#2f86c8'), .8), False))
    if os.environ['OMW_SIGN'] == 'lamp':                   # a street lantern: stone foot, iron post, a glass lamp on a bracket (crop -0.5 -1.3 0.7 0.3)
        bpy.data.batch_remove(list(COL.objects))
        gl = glow('glass', '#ffd9a0', .85); top = lambda x, z, r0, r1, h, m, n=8: put(mesh('t', *tube((x, 0, z), (x, 0, z + h), r0, r1, n), m, True))
        top(0, 0, .13, .11, .07, slab); top(0, .07, .09, .07, .06, slab); top(0, .12, .034, .024, .98, iron); top(0, .2, .05, .04, .05, iron); top(0, 1.08, .045, .012, .08, iron)
        S_.bar((0, 0, 1.03), (.25, 0, 1.03), .03, .03, iron); S_.bar((.02, 0, .86), (.16, 0, 1.02), .022, .022, iron); S_.bar((.23, 0, .96), (.23, 0, 1.03), .016, .016, iron)
        top(.23, .74, .05, .078, .17, gl, 6); top(.23, .71, .04, .055, .035, iron, 6); top(.23, .905, .1, .02, .065, iron, 6)
        for a in np.arange(0, 6.2, 1.0472): S_.bar((.23 + math.cos(a) * .05, math.sin(a) * .05, .74), (.23 + math.cos(a) * .079, math.sin(a) * .079, .91), .012, .012, iron)
    if os.environ['OMW_SIGN'] == 'swan':                   # a swan on nothing, bow to the right (crop -0.5 -0.6 0.5 0.2)
        bpy.data.batch_remove(list(COL.objects)); swan(0, 0, -.25, 0.)
    if os.environ['OMW_SIGN'] == 'sloop':                  # a boat under sail on nothing, for the bay of Gullhaven (crop -1.3 -1.7 1.3 0.5)
        bpy.data.batch_remove(list(COL.objects))
        WATER = 0.; sloop(0, 0)
    if os.environ['OMW_SIGN'] == 'balloon':                # a balloon on nothing, for the sky of Skyloop Isles (crop -0.9 -1.6 0.9 0.4)
        bpy.data.batch_remove(list(COL.objects))
        balloon(0, 0, 0.)
    if os.environ['OMW_SIGN'] == 'plants':                 # small jungle plants in a row, one tile apart, for the foot of the towers (crop -0.6 -1.1 7.6 0.5)
        bpy.data.batch_remove(list(COL.objects))
        for i, (k_, n_, q) in enumerate((('bushdry', 0, .65), ('bushdry', 1, .6), ('fern', 0, .55), ('bushrose', 0, .6), ('bushdry', 2, .65), ('fern', 1, .5), ('bushdry', 0, .5), ('bushrose', 1, .5)) if DUNE else (('bush', 0, .7), ('bushgold', 0, .65), ('fern', 0, .55), ('bushred', 0, .65), ('bush', 1, .65), ('fern', 1, .5), ('bushwine', 0, .6), ('bushgold', 1, .55)) if FALL else (('bushivy', 0, .7), ('fern', 0, .5), ('bush', 0, .65), ('bushrose', 0, .5), ('bushivy', 1, .65), ('fern', 1, .5), ('bushivy', 2, .6), ('bush', 1, .55)) if RUIN else (('bush', 0, .7), ('fern', 0, .5), ('bushblue', 0, .6), ('bushwhite', 0, .5), ('bush', 1, .65), ('fern', 1, .5), ('bushblue', 1, .6), ('bush', 0, .55)) if SKY else (('bushgreen', 0, .7), ('bushazalea', 0, .7), ('bushgreen', 1, .7), ('bushpink', 0, .7), ('bushgreen', 2, .7), ('bushazalea', 1, .7), ('bushpink', 1, .7), ('bushgreen', 0, .55)) if BLOOM else (('fern', 0, .8), ('bushhib', 0, .6), ('bushgreen', 0, .65), ('fern', 1, .75), ('bushvio', 0, .6), ('fern', 2, .7), ('bushgreen', 1, .6), ('fern', 0, .6)) if SEA else (('fern', 0, .8), ('fern', 1, .8), ('fern', 2, .7), ('banana', 0, .75), ('banana', 1, .7), ('bloom', 0, .7), ('bushjungle', 0, .7), ('fern', 0, .6))):
            for m_ in KINDS[k_][n_ % len(KINDS[k_])]: put(m_, Matrix.Translation((i, 0, 0)) @ Matrix.Rotation(i * 1.3, 4, 'Z') @ Matrix.Diagonal((q, q, q, 1)))
    if os.environ['OMW_SIGN'] == 'mine':
        bpy.data.batch_remove(list(COL.objects))
        red = Sh('lamp'); red_ = red.surf(C('#ff3a20'), .3, spec=.6); vv, ff = icos(4); put(mesh('body', vv * [.36, .36, .15] + [0, 0, .1], ff, iron)); put(mesh('lamp', vv * .075 + [0, 0, .27], ff, red_)); tv, tf = tube((0, 0, .02), (0, 0, .12), .41, .37, 28); put(mesh('rim', tv, tf, wood, True))
        for a in np.arange(0, 6.2, 1.047): put(mesh('stud', vv * .045 + [math.cos(a) * .25, math.sin(a) * .25, .21], ff, slab))
    sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'
# ---------- light and camera ----------
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.5 if SNOW else 5.0 if DUNE else 6.5 if WILD else 5.4 if BLOOM else 5.6 if SEA else 5.5 if FALL else 5.6 if RUIN else 5.3 if SKY else 5.2; sun.angle = math.radians(.9); sun.color = (1, .93, .82) if SNOW or DUNE else (1, .93, .74) if WILD else (1, .94, .84) if BLOOM or SEA else (1, .91, .77) if FALL else (1, .88, .7) if RUIN else (1, .94, .85) if SKY else (1, .9, .74); o = bpy.data.objects.new('sun', sun); COL.objects.link(o); o.rotation_euler = Vector((-1, -.45, 1.35)).to_track_quat('Z', 'Y').to_euler()
if STORM: sun.energy = 2.6; sun.angle = math.radians(34); sun.color = (.9, .96, 1)      # no sun, only the brighter side of the clouds: soft shadows
wl = bpy.data.worlds.new('sky'); sc.world = wl; wl.use_nodes = True; wl.node_tree.nodes['Background'].inputs[0].default_value = (.52, .66, 1, 1) if not STORM else (.8, .89, 1, 1); wl.node_tree.nodes['Background'].inputs[1].default_value = 1.05 if STORM else .52 if SNOW else .7 if WILD else .78 if SKY else .62 if BLOOM or SEA or FALL or RUIN else .55 if DUNE else .5
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; x0, y0, x1, y1 = CROP or VIEW; cam.clip_end = 400
co.rotation_euler = (math.pi / 2 - EL, 0, 0); co.location = Vector(W3((x0 + x1) / 2, (y0 + y1) / 2, 0)) + Vector((0, -CE, SE)) * 90; r = sc.render
r.resolution_x, r.resolution_y = round((x1 - x0) * PPT), round((y1 - y0) * PPT); cam.ortho_scale = max(x1 - x0, y1 - y0)
r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 5; cy.transparent_max_bounces = 24; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; r.threads_mode = 'FIXED'; r.threads = 4
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if os.environ.get('OMW_SIGN') or MILL == 'sails' else 'RGB'; r.filepath = os.path.join(WORK, 'crop.png' if CROP else 'render.png'); bpy.ops.render.render(write_still=True)
if FALL and os.environ.get('OMW_SPIN'):                 # the mill wheel turning: so many pictures of a sixth of a turn, after which it looks the same again
    n_ = int(os.environ['OMW_SPIN']); hub_, parts_ = WHEEL[0], WHEEL[1:]; was_ = [o.matrix_world.copy() for o in parts_]
    for k_ in range(n_):
        M_ = Matrix.Translation(hub_) @ Matrix.Rotation(-math.pi / 3 * k_ / n_, 4, 'Y') @ Matrix.Translation(-hub_)
        for o, m_ in zip(parts_, was_): o.matrix_world = M_ @ m_
        r.filepath = os.path.join(WORK, 'spin%02d.png' % k_); bpy.ops.render.render(write_still=True)
