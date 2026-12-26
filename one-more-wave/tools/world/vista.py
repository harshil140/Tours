"""The grand picture behind the start page: a snowbound citadel, mountains, and an army marching up with torches.
   usage: python -I tools/world/vista.py <tall|wide> <width px> <samples> <out.webp>      (pip install bpy numpy pillow scipy)"""
import bpy, sys, math, os
import numpy as np
from scipy import ndimage as nd
from mathutils import Matrix, Vector
from PIL import Image
KIND, W, SPP, OUT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; TALL = KIND == 'tall'
HPX = int(W * (2.0 if TALL else .5)); rng = np.random.default_rng(5)
# ---------- places (metres; the eye looks along +y) ----------
CX, CY, CZ = (18., 640., 58.) if TALL else (205., 600., 58.)          # the citadel's rock
EYE = np.array([0., 0., 62.]); FOV = math.radians(56 if TALL else 74); PITCH = math.radians(-1.5 if TALL else 1.)
SUN = np.array([-.42 if TALL else -.30, 1., .13]); SUN /= np.linalg.norm(SUN)
WARM, COOL, ZEN = np.array([1.0, .47, .335]) * .84, np.array([.17, .25, .42]) * .85, np.array([.022, .042, .10])

def lat(ix, iy, s): h = (ix * 374761393 + iy * 668265263 + s * 974711) & 0xffffffff; h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; return ((h ^ (h >> 16)) & 0xffff) / 65535.
def noise(x, y, s=0):
    ix, iy = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64); fx, fy = x - ix, y - iy; u, v = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    return ((lat(ix, iy, s) * (1 - u) + lat(ix + 1, iy, s) * u) * (1 - v) + (lat(ix, iy + 1, s) * (1 - u) + lat(ix + 1, iy + 1, s) * u) * v) * 2 - 1
def fbm(x, y, o, s=0, g=.5): return sum(noise(x * 2.03 ** i, y * 2.03 ** i, s + i) * g ** i for i in range(o))
def ridge(x, y, o, s=0):                                              # sharp crests, each octave rough only where the last one was high
    t, a, w = 0, .5, 1.
    for i in range(o): n = (1 - np.abs(noise(x * 2.07 ** i, y * 2.07 ** i, s + i))) ** 2 * w; t = t + n * a; w = np.clip(n * 1.8, 0, 1); a *= .5
    return t
st = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def road(y): q = np.clip(y / (CY - 60), 0, 1); return CX * st(q, .15, 1) + (30 if TALL else 95) * np.sin(q * 5.6 + (.5 if TALL else 2.4)) * (1 - q) ** .8 * (.55 + .45 * q) - (0 if TALL else 55) * (1 - q)
def land(x, y):
    r = np.hypot(x - CX, (y - CY) * 1.05); d = np.abs(x - road(y)); far = st(y, 900, 3800)
    z = 7 * fbm(x / 130, y / 130, 5, 1) + 1.1 * fbm(x / 14, y / 14, 4, 9)
    z = z * (.25 + .75 * st(d, 5, 40))
    side = st(np.abs(x) / (y * .5 + 130), .42, 1.15); z = z + side * (40 + 95 * ridge(x / 420, y / 420, 7, 20)) * st(y, 60, 700)
    # the rock the citadel stands on
    e = r + 26 * fbm(x / 40, y / 40, 6, 33); rock = st(e, 138, 80) ** 1.25; z = z * (1 - rock) + rock * (CZ + 5 * fbm(x / 20, y / 20, 3, 40)) + (rock * (1 - rock)) * 120 * (ridge(x / 46, y / 60, 7, 50) - .52)
    ramp = st(d, 11, 5) * st(y, CY - 210, CY - 190) * st(CY - y, 40, 60); lift = CZ * st(y, CY - 205, CY - 78); z = z * (1 - ramp) + (lift + .5) * ramp
    # three ranges, one behind the other
    for y0, hi, wide, sd in ((1700, 520, 900, 60), (3300, 1250, 1700, 80), (6200, 2350, 2900, 100)):
        gap = (1.02 if TALL else .66) + .45 * np.clip(np.abs(x / (y + 1) - (CX / CY - .10)) * 2.2, 0, .9); z = z + np.exp(-((y - y0) / (y0 * .24)) ** 2) * hi * gap * (ridge(x / wide + (1.72 if TALL else 3.3), y / wide, 9, sd) * 1.35 - .12)
    # a near shoulder of snow in both corners
    near = st(np.abs(x + (0 if TALL else -4)) / (y * .33 + 4), .55, 1.5) * st(y, 150, 30); return z + near * 40
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; COL = sc.collection
def mesh(name, v, f, mat, smooth=False, at=None):
    m = bpy.data.meshes.new(name); m.from_pydata([], [], []); v = np.asarray(v, 'f4'); f = np.asarray(f, 'i4'); n = f.shape[1]
    m.vertices.add(len(v)); m.vertices.foreach_set('co', v.ravel()); m.loops.add(f.size); m.loops.foreach_set('vertex_index', f.ravel()); m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', np.arange(0, f.size, n, dtype='i4')); m.polygons.foreach_set('use_smooth', np.full(len(f), smooth)); m.update(calc_edges=True)
    for k, a in (at or {}).items(): m.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(a, 'f4'))
    m.materials.append(mat); return m
def put(m, M=None): o = bpy.data.objects.new(m.name, m); COL.objects.link(o); o.matrix_world = M or Matrix(); return o

# ---------- materials: every one ends in the same air, blue in the shade and gold towards the sun ----------
class Mt:
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
    def n(s, kind, ins=None, out=0, **kw):
        q = s.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items(): setattr(q, k, v)
        for k, v in (ins or {}).items():
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, q.inputs[k])
            else: q.inputs[k].default_value = v
        return q.outputs[out]
    def ma(s, op, a, b=0., c=0.): return s.n('Math', {0: a, 1: b, 2: c}, operation=op)
    def ramp(s, v, a, b, lo=0., hi=1.): return s.n('MapRange', {'Value': v, 'From Min': a, 'From Max': b, 'To Min': lo, 'To Max': hi}, interpolation_type='SMOOTHSTEP')
    def mix(s, f, a, b):
        q = s.t.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA'
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v if i == 0 else tuple(v) + (1,)
        return q.outputs[2]
    def noise(s, scale, d=5., vec=None): return s.n('TexNoise', {'Vector': vec or s.n('NewGeometry'), 'Scale': scale, 'Detail': d, 'Roughness': .62})
    def up(s): return s.n('SeparateXYZ', {0: s.n('NewGeometry', out='Normal')}, out=2)
    def end(s, sh, air=1.):
        dist = s.n('CameraData', out='View Distance'); z = s.n('SeparateXYZ', {0: s.n('NewGeometry')}, out=2); v = s.n('NewGeometry', out='Incoming')
        low = s.ma('EXPONENT', s.ma('MULTIPLY', s.ma('MAXIMUM', z, 0.), -1 / 60)); k = s.ma('ADD', 1 / 4300, s.ma('MULTIPLY', low, 1 / 1500)); f = s.ma('SUBTRACT', 1., s.ma('EXPONENT', s.ma('MULTIPLY', s.ma('MULTIPLY', s.ma('MAXIMUM', s.ma('SUBTRACT', dist, 90.), 0.), k), -air)))
        flat = Vector((SUN[0], SUN[1], .02)).normalized(); a = s.ma('MAXIMUM', s.ma('MULTIPLY', s.n('VectorMath', {0: v, 1: tuple(flat)}, out='Value', operation='DOT_PRODUCT'), -1.), 0.); w = s.ma('POWER', a, 9.)
        glow = s.n('Emission', {'Color': s.mix(w, COOL, WARM), 'Strength': .92}); out = s.t.nodes.new('ShaderNodeOutputMaterial'); s.t.links.new(s.n('MixShader', {0: f, 1: sh, 2: glow}), out.inputs[0]); return s.m
    def surf(s, col, rough=.9, bump=None, dist=.4, spec=.15):
        q = {'Base Color': col if isinstance(col, bpy.types.NodeSocket) else tuple(col) + (1,), 'Roughness': rough, 'Specular IOR Level': spec}
        if bump: q['Normal'] = s.n('Bump', {'Height': bump, 'Strength': .6, 'Distance': dist})
        return s.end(s.n('BsdfPrincipled', q))
g = Mt('land'); sl = g.n('Attribute', out='Fac', attribute_name='flat'); tr = g.n('Attribute', out='Fac', attribute_name='trod'); rag = g.ma('ADD', sl, g.ma('MULTIPLY', g.ma('SUBTRACT', g.noise(.05, 9.), .5), .55)); rag = g.ma('ADD', rag, g.ma('MULTIPLY', g.ma('SUBTRACT', g.noise(.006, 6.), .5), .4))
stone = g.mix(g.noise(.09, 8.), (.022, .024, .030), (.15, .14, .14)); snow = g.mix(g.noise(.25, 4.), (.70, .76, .86), (.86, .89, .94)); c = g.mix(g.ramp(rag, .56, .70), stone, snow); mud = g.mix(g.noise(.9, 6.), (.10, .085, .075), (.42, .43, .47)); LAND = g.surf(g.mix(g.ma('MULTIPLY', tr, g.ramp(g.noise(.35, 6.), .3, .55, .45, 1.)), c, mud), .85, g.noise(.4, 8.), 1.1)
g = Mt('stone'); q = g.mix(g.noise(.22, 7.), (.10, .10, .115), (.34, .31, .29)); q = g.mix(g.ramp(g.noise(1.3, 5.), .52, .7, 0, .5), q, (.06, .062, .07)); STONE = g.surf(g.mix(g.ramp(g.up(), .6, .85), q, (.80, .84, .92)), .9, g.noise(1.6, 5.), .5)
g = Mt('roof'); q = g.mix(g.noise(.5, 5.), (.035, .05, .085), (.09, .115, .16)); ROOF = g.surf(g.mix(g.ramp(g.ma('ADD', g.up(), g.ma('MULTIPLY', g.ma('SUBTRACT', g.noise(.35, 6.), .5), 1.1)), .32, .5), q, (.78, .83, .92)), .8)
g = Mt('fir'); FIR = g.surf(g.mix(g.ramp(g.ma('ADD', g.up(), g.ma('MULTIPLY', g.ma('SUBTRACT', g.noise(1.4, 4.), .5), .9)), .42, .72), (.010, .021, .020), (.62, .70, .82)), .95)
STEEL = Mt('steel').surf((.045, .05, .062), .45, spec=.6); CLOAK = Mt('cloak').surf((.10, .022, .022), .95); DARK = Mt('dark').surf((.028, .026, .03), .95); WOOD = Mt('wood').surf((.05, .032, .022), .9)
g = Mt('banner'); BANNER = g.surf((.16, .018, .02), .9); BLUE = Mt('blue').surf((.02, .045, .16), .9)
def lamp(name, col, k): g = Mt(name); return g.end(g.n('Emission', {'Color': tuple(col) + (1,), 'Strength': k}), .35)
WINDOW, FLAME = lamp('window', (1., .50, .15), 5.5), lamp('flame', (1., .42, .10), 26.)

# ---------- shapes ----------
class Bag:
    def __init__(s): s.p = {}
    def add(s, mat, v, f): vs, fs, k = s.p.setdefault(mat.name, [[], [], 0]); vs.append(np.asarray(v, float)); fs.append(np.asarray(f, int) + k); s.p[mat.name][2] += len(v)
    def lathe(s, mat, x, y, rows, n=20):                               # rows of (radius, z)
        a = np.arange(n) * 2 * np.pi / n; v = np.concatenate([np.c_[x + r * np.cos(a), y + r * np.sin(a), np.full(n, z)] for r, z in rows]); i = np.arange(n); j = (i + 1) % n; s.add(mat, v, np.concatenate([np.c_[i + k * n, j + k * n, j + k * n + n, i + k * n + n] for k in range(len(rows) - 1)]))
    def box(s, mat, x, y, z, a, b, c, ang=0):                          # middle of the foot, half sizes a, b, height c
        v = np.array([(i * a, j * b, k * c) for k in (0, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); ca, sa = math.cos(ang), math.sin(ang); v = np.c_[v[:, 0] * ca - v[:, 1] * sa + x, v[:, 0] * sa + v[:, 1] * ca + y, v[:, 2] + z]; s.add(mat, v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    def flag(s, mat, x, y, z, w, h, seed=0): n = 8; t = np.linspace(0, 1, n); b = np.sin(t * 7 + seed) * .12 * w * t; v = np.concatenate([np.c_[x + t * w, y + b, z - t * h * .12 + b * .2], np.c_[x + t * w, y + b, z - h * (1 - .45 * t) - t * h * .12 + b * .2]]); i = np.arange(n - 1); s.add(mat, v, np.c_[i, i + 1, i + n + 1, i + n])
    def out(s, name): return [mesh(name + k, np.concatenate(v), np.concatenate(f), bpy.data.materials[k]) for k, (v, f, _) in s.p.items()]
def tower(b, x, y, z, r, h, roof, win=3, flag=False):
    b.lathe(STONE, x, y, [(r * 1.16, z - 30), (r * 1.12, z), (r, z + h * .12), (r * .95, z + h * .86), (r * 1.16, z + h * .92), (r * 1.18, z + h), (r * 1.02, z + h), (r * 1.0, z + h - r * .1), (.01, z + h - r * .1)], 24); n = 14
    for i in range(n): a = i * 2 * np.pi / n; b.box(STONE, x + math.cos(a) * r * 1.1, y + math.sin(a) * r * 1.1, z + h, r * .15, r * .09, r * .3, a + math.pi / 2)
    if roof: b.lathe(STONE, x, y, [(r * .84, z + h - 1), (r * .82, z + h + r * .8)], 20); b.lathe(ROOF, x, y, [(r * 1.04, z + h + r * .68), (r * .6, z + h + r * .8 + roof * .30), (r * .26, z + h + r * .8 + roof * .68), (.02, z + h + r * .8 + roof)], 20)
    top = z + h + (r * .8 + roof if roof else 0)
    if flag: b.lathe(WOOD, x, y, [(.25, top - 2), (.2, top + 13)], 5); b.flag(BLUE, x, y, top + 12.5, 13, 6, x)
    for i in range(win):
        for a in (-.55, .05, .6):
            if rng.random() < .62: t = -math.pi / 2 + a + rng.normal(0, .08); b.box(WINDOW, x + math.cos(t) * r * 1.0, y + math.sin(t) * r * 1.0, z + h * (.30 + .52 * i / max(1, win - 1)), .55 + r * .02, .5, 2.2 + r * .06, t + math.pi / 2)
def wall(b, x0, y0, x1, y1, z, h, t=2.6):
    L, a = math.hypot(x1 - x0, y1 - y0), math.atan2(y1 - y0, x1 - x0); b.box(STONE, (x0 + x1) / 2, (y0 + y1) / 2, z - 28, L / 2, t, h + 28, a); n = int(L / 3.6)
    for i in range(n): q = (i + .5) / n; b.box(STONE, x0 + (x1 - x0) * q + math.sin(a) * t * .8, y0 + (y1 - y0) * q - math.cos(a) * t * .8, z + h, .95, .6, 2.2, a)
b = Bag(); P = lambda x, y: (CX + x, CY + y); z = CZ
ring = [(-74, -8), (-52, -48), (-15, -64), (17, -64), (54, -46), (76, -4), (52, 44), (-50, 44)]
for i, (x, y) in enumerate(ring):
    x2, y2 = ring[(i + 1) % len(ring)]
    if i != 2: wall(b, *P(x, y), *P(x2, y2), z, 21)
    big = i in (2, 3); tower(b, *P(x, y), z, 8.6 if big else 7.2, 37 if big else 31 + rng.uniform(-3, 5), 15 if not big else 0, 2, big)
wall(b, *P(-15, -63), *P(17, -63), z, 28, 4); x, y = P(1, -67.4); b.box(WINDOW, x, y, z, 4.2, .4, 8.5); b.lathe(WINDOW, x, y + .1, [(4.2, z + 8.4), (.1, z + 12)], 12)
inner = [(-40, 6, 8.5, 62, 26), (-20, -26, 7, 50, 22), (24, -22, 7.6, 56, 24), (44, 10, 8.8, 70, 28), (20, 26, 8, 84, 30), (-18, 28, 8.6, 92, 34)]
for i, (x, y, r, h, rf) in enumerate(inner): tower(b, *P(x, y), z, r, h, rf, 5, i in (3, 5))
b.box(STONE, *P(2, 2), z - 10, 32, 22, 60); wall(b, *P(-30, -20), *P(34, -20), z, 50)
for x in (-24, -14, -4, 8, 18, 28):
    for h in (22, 36): b.box(WINDOW, *P(x, -23.4), z + h, .9, .5, 4)
x, y = P(2, 4); b.add(ROOF, [(x - 34, y - 25, z + 50), (x + 34, y - 25, z + 50), (x + 34, y + 25, z + 50), (x - 34, y + 25, z + 50), (x - 22, y, z + 76), (x + 22, y, z + 76)], [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5, 5), (3, 0, 4, 4)])
tower(b, *P(3, 6), z, 12.5, 118, 44, 7, True)                         # the great keep
for a in range(4): t = a * math.pi / 2 + .78; tower(b, CX + 3 + math.cos(t) * 13, CY + 6 + math.sin(t) * 13, z + 66, 3.6, 48, 15, 2)
for m in b.out('castle'): put(m)

# ---------- the land ----------
nr, nc = (1500, 900) if TALL else (1150, 1700); ys = np.concatenate([np.geomspace(14, 11000, nr)]); wide = .50 if TALL else 1.0; u = np.linspace(-1, 1, nc); Y, U = np.meshgrid(ys, u, indexing='ij'); X = U * (Y * wide + 26); Z = land(X, Y)
gy = np.gradient(Z, axis=0) / np.gradient(Y, axis=0); gx = np.gradient(Z, axis=1) / np.gradient(X, axis=1); flat = 1 / np.sqrt(1 + gx ** 2 + gy ** 2); i = np.arange((nr - 1) * nc).reshape(nr - 1, nc)[:, :-1].ravel()
trod = st(np.abs(X - road(Y)) + 2.5 * fbm(X / 9, Y / 9, 3, 7), 10, 5) * (Y < CY - 60); put(mesh('land', np.c_[X.ravel(), Y.ravel(), Z.ravel()], np.c_[i, i + 1, i + nc + 1, i + nc], LAND, True, {'flat': flat.ravel(), 'trod': trod.ravel()}))

# ---------- firs ----------
firs = []
for k in range(5):
    b = Bag(); h = 15.; b.lathe(WOOD, 0, 0, [(.35, -2), (.2, h * .5)], 6)
    for j in range(11):
        q = j / 11; r = (1 - q) ** .85 * 3.6 + .25; z0 = 1.6 + q * (h - 2.2); n = 18; a = np.arange(n) * 2 * np.pi / n + j * .7; e = np.where(np.arange(n) % 2, 1., .62) * r * rng.uniform(.8, 1.12, n); m = r * .30; tip = np.c_[np.cos(a) * e, np.sin(a) * e, np.full(n, z0) - e * .34 + rng.normal(0, .08, n)]; top = np.c_[np.cos(a) * m, np.sin(a) * m, np.full(n, z0 + (h / 11) * 1.25)]; i = np.arange(n); b.add(FIR, np.r_[tip, top], np.c_[i, (i + 1) % n, (i + 1) % n + n, i + n])
    firs.append(b.out('fir%d' % k))
def stand(parts, x, y, s, zz=None, spin=None):
    M = Matrix.Translation((x, y, float(land(np.array([x]), np.array([y]))[0]) if zz is None else zz)) @ Matrix.Rotation(rng.uniform(0, 6.28) if spin is None else spin, 4, 'Z') @ Matrix.Scale(s, 4)
    for m in parts: put(m, M)
n = 5200; y = np.geomspace(70, 1900, n) * rng.uniform(.94, 1.06, n); x = rng.uniform(-1, 1, n) * (y * wide * .95 + 20); zz = land(x, y); keep = (np.hypot(x - CX, y - CY) > 118) & (np.abs(x - road(y)) > 24 + y * .05) & (fbm(x / 90, y / 90, 4, 66) + .55 * st(np.abs(x) / (y * wide), .3, .9) > .22)
for x, y, z in zip(x[keep], y[keep], zz[keep]): stand(firs[rng.integers(5)], x, y, rng.uniform(.75, 1.45), z - .3)
for x, y, s in (((-14, 38, 1.0), (-19, 47, 1.35), (15, 40, .95), (20.5, 50, 1.4), (-25, 60, 1.3), (27, 66, 1.3)) if TALL else ((-31, 42, 1.0), (-38, 50, 1.35), (-46, 58, 1.2), (36, 44, 1.05), (44, 54, 1.45), (54, 62, 1.2), (-60, 72, 1.4), (66, 78, 1.3))): stand(firs[rng.integers(5)], x, y, s)

# ---------- the army, seen from behind ----------
men = []
for k in range(4):
    b = Bag(); sw = (k % 2) * .16 - .08
    for s in (-1, 1): b.lathe(DARK, s * .13, s * sw * 2.4, [(.10, 0), (.12, .5), (.13, .95)], 7)
    b.lathe(CLOAK if k % 2 else DARK, 0, -.06, [(.40, .28), (.36, .7), (.30, 1.15), (.27, 1.42), (.10, 1.56)], 10); b.lathe(STEEL, 0, 0, [(.23, 1.36), (.31, 1.45), (.12, 1.56), (.125, 1.62), (.145, 1.72), (.11, 1.84), (.01, 1.92)], 10)
    if k != 3: b.lathe(WOOD, .40, .05, [(.022, .1), (.022, 2.75)], 4); b.lathe(STEEL, .40, .05, [(.05, 2.72), (.01, 3.08)], 4)
    else: b.lathe(WOOD, .40, .1, [(.03, 1.0), (.035, 2.15)], 4); b.lathe(FLAME, .40, .1, [(.05, 2.12), (.12, 2.28), (.07, 2.5), (.01, 2.72)], 6)
    b.lathe(STEEL, -.36, .06, [(.02, .72), (.30, .80), (.32, 1.05), (.02, 1.35)], 8); men.append(b.out('man%d' % k))
std = Bag(); std.lathe(WOOD, 0, 0, [(.05, 0), (.04, 6.4)], 5); std.box(WOOD, .0, 0, 6.0, 0.62, .04, .08)
v = [(-.55, -.05, 6.0), (.55, -.05, 6.0), (.50, .10, 3.9), (0, .02, 3.3), (-.50, .16, 3.9)]; std.add(BANNER, v, [(0, 1, 2, 3), (0, 3, 4, 4)]); STD = std.out('std')
y = 76. if TALL else 92.; row = 0
while y < CY - 70:
    c, dx = float(road(np.array(y))), float(road(np.array(y + 1.)) - road(np.array(y))); a = -math.atan(dx); px, py = math.cos(a), math.sin(a)
    if row % 22 < 18:
        for i in range(6): o = (i - 2.5) * 1.35 + rng.normal(0, .12); fire = i in (0, 5) and row % 3 == 0; stand(men[3 if fire else rng.integers(3)], c + px * o, y + py * o + rng.normal(0, .14), rng.uniform(.98, 1.12), None, a)
    elif row % 22 == 20:
        for o in (-2.9, 2.9): stand(STD, c + px * o, y + py * o, 1.25, None, a)
    y += 2.3; row += 1
fires = []
for x, y in ((-60, 330), (-95, 420), (70, 300), (105, 390), (-40, 470), (60, 480)) if TALL else ((-170, 260), (-235, 340), (-120, 420), (60, 330), (90, 450), (-300, 430), (330, 420)):          # camp fires in the valley
    m = Bag(); m.lathe(FLAME, 0, 0, [(.7, 0), (.8, .8), (.4, 1.8), (.02, 2.8)], 7); stand(m.out('camp'), x, y, 1.2)

# ---------- light, eye, picture ----------
L = bpy.data.lights.new('sun', 'SUN'); L.energy = 3.4; L.color = (1., .60, .34); L.angle = .03; o = bpy.data.objects.new('sun', L); COL.objects.link(o); o.matrix_world = Vector((SUN[0] * 1.35, SUN[1], .24)).to_track_quat('Z', 'Y').to_matrix().to_4x4()
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.30, .42, .70, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .62
cam = bpy.data.cameras.new('c'); cam.sensor_fit = 'VERTICAL' if TALL else 'HORIZONTAL'; cam.angle = FOV; cam.clip_end = 30000; co = bpy.data.objects.new('c', cam); COL.objects.link(co); R = Matrix.Rotation(math.pi / 2 + PITCH, 4, 'X'); co.matrix_world = Matrix.Translation(EYE) @ R; sc.camera = co
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = True; cy.max_bounces = 3; cy.diffuse_bounces = 2; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03
r = sc.render; r.resolution_x, r.resolution_y = W, HPX; r.film_transparent = True; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '16'; r.image_settings.color_mode = 'RGBA'; r.filepath = OUT + '.exr'; bpy.ops.render.render(write_still=True)
im = bpy.data.images.load(OUT + '.exr'); A = np.array(im.pixels[:], 'f4').reshape(HPX, W, 4)[::-1]; os.remove(OUT + '.exr')
# the sky, painted behind it
yy, xx = np.mgrid[0:HPX, 0:W]; t = math.tan(FOV / 2) / ((HPX if TALL else W) / 2); a, c = (xx - W / 2) * t, (HPX / 2 - yy) * t; cp, sp = math.cos(PITCH), math.sin(PITCH); d = np.stack([a, cp - c * sp, sp + c * cp], -1); d /= np.linalg.norm(d, axis=-1, keepdims=True)
fl = np.array([SUN[0], SUN[1], .02]); fl /= np.linalg.norm(fl); w = np.clip(d @ fl, 0, 1)[..., None]; e = np.clip(d[..., 2:], 0, 1); hor = COOL * (1 - w ** 9) + WARM * w ** 9; q = 1 - np.exp(-e * 5.2); sky = hor * (1 - q) + (ZEN * (1 - .5 * w ** 4) + np.array([.10, .06, .09]) * w ** 5) * q
u, v = d[..., 0] / (d[..., 2] + .10), d[..., 1] / (d[..., 2] + .10); cl = fbm(u * .55 + 2.1, v * .9, 8, 200, .56); cl2 = fbm(u * .55 + 2.1 - .05, v * .9 + .10, 8, 200, .56); cov = st(cl, -.05, .75)[..., None] * st(e, .01, .10); lit = np.clip((cl - cl2) * 1.5 + .30, 0, 1)[..., None]
cloud = np.array([.055, .075, .13]) * (1 - .3 * q) + lit * (np.array([.85, .42, .24]) * w ** 3 * 1.05 + np.array([.13, .16, .25])) ; sky = sky * (1 - cov * .82) + cloud * cov * .82
P0 = sky * (1 - A[..., 3:]) + A[..., :3]
hot = np.clip(P0 - 1.05, 0, 9) * np.array([1, .8, .6]); k = W / 1240; glow = sum(np.stack([nd.gaussian_filter(hot[..., j], s * k) for j in range(3)], -1) * g for s, g in ((3, .55), (11, .5), (34, .45))); P0 = P0 + glow
def film(x): x = np.maximum(x, 0) * 1.18; return np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1)
O = film(P0) ** (1 / 2.2); r2 = ((xx / W - .5) ** 2 + (yy / HPX - .5) ** 2)[..., None]; O = O * (1 - r2 * .42); O = O + (rng.normal(0, .006, O.shape[:2]))[..., None]
Image.fromarray((np.clip(O, 0, 1) * 255 + .5).astype('u1')).save(OUT, quality=92, method=6)
