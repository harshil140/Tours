"""The workshop: starts Blender's python with the modelling kit of the land renderer (scene.py) on an empty flat plain, and adds everything Roman.
   Then `shot(name, build, box, ppt)` photographs one thing on nothing, with its own soft shadow. Needs: pip install bpy scipy pillow"""
import os, sys, math, json, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); WORK_ = os.environ['VR_WORK']; os.makedirs(WORK_, exist_ok=True)
_s = open(os.path.join(HERE, 'scene.py')).read(); _s = _s[:_s.index("sun = bpy.data.lights.new('sun', 'SUN')")]
for a, b in (("N = 620000 if LAT else 330000 if not WIDE else int(330000 * SIZE * .5)", "N = 200"), ("for _ in range(9000 if not WIDE else int(9000 * SIZE)):", "for _ in range(0):"), ("for _ in range(1500):", "for _ in range(0):")): assert a in _s, a; _s = _s.replace(a, b)
os.environ['OMW_MAP'] = 'plain'; sys.argv = ['scene.py', WORK_, '50', '8']; __file__ = os.path.join(HERE, 'scene.py'); exec(compile(_s, 'scene.py', 'exec')); __file__ = os.path.join(HERE, 'kit.py')
bpy.data.batch_remove(list(COL.objects)); H = H * 0; WATER = 0.; rng = np.random.default_rng(5); CROPS = {}
exec(compile(open(os.path.join(HERE, 'garden.py')).read(), 'garden.py', 'exec')); BLOOMS = petal
# ---------- light and camera ----------
def light():
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = 4.0; s.angle = math.radians(1.6); s.color = (1, .92, .78); o = bpy.data.objects.new('sun', s); COL.objects.link(o); o.rotation_euler = Vector((-1, -.45, 1.35)).to_track_quat('Z', 'Y').to_euler()
wl_ = bpy.data.worlds.new('air'); sc.world = wl_; wl_.use_nodes = True; wl_.node_tree.nodes['Background'].inputs[0].default_value = (.58, .7, 1, 1); wl_.node_tree.nodes['Background'].inputs[1].default_value = .62
OUT = {}
def shot(name, build, box, ppt=150, spp=48, ground=True, keep=None):
    """box: x0 y0 x1 y1 in tiles round the foot of the thing (0, 0). Trims the picture and notes where the foot is: OUT[name] = [w, h, foot x, foot y, pixels per tile]"""
    global rng; rng = np.random.default_rng(abs(hash_(name)) % 99991); bpy.data.batch_remove(list(COL.objects)); light(); build()
    if ground: g_ = put(mesh('catch', [(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [[0, 1, 2, 3]], catchm, False)); g_.is_shadow_catcher = True
    x0, y0, x1, y1 = box; cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; cam.clip_end = 400; co.rotation_euler = (math.pi / 2 - EL, 0, 0); co.location = Vector(W3((x0 + x1) / 2, (y0 + y1) / 2, 0)) + Vector((0, -CE, SE)) * 90
    r = sc.render; r.resolution_x, r.resolution_y = round((x1 - x0) * ppt), round((y1 - y0) * ppt); cam.ortho_scale = max(x1 - x0, y1 - y0); r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 5; cy.transparent_max_bounces = 16; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; r.threads_mode = 'FIXED'; r.threads = 4; r.film_transparent = True
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = os.path.join(WORK_, name + '.png'); bpy.ops.render.render(write_still=True)
    from PIL import Image
    im = Image.open(r.filepath).convert('RGBA'); a = np.asarray(im).copy(); a[a[..., 3] < 5] = 0; im = Image.fromarray(a); b = im.getchannel('A').getbbox() or (0, 0, 4, 4)
    if keep: b = keep
    im.crop(b).save(os.path.join(HERE, '..', 'src', 'art', name + '.webp'), quality=90, method=6); OUT[name] = [b[2] - b[0], b[3] - b[1], round(-x0 * ppt - b[0], 1), round(-y0 * ppt - b[1], 1), ppt]
    p = os.path.join(HERE, '..', 'src', 'art.json'); d = json.load(open(p)) if os.path.exists(p) else {}; d[name] = OUT[name]; json.dump(d, open(p, 'w'), sort_keys=True); print('shot', name, OUT[name], flush=True); return b
def hash_(t): h = 7
def hash_(t):
    h = 7
    for c in t: h = (h * 31 + ord(c)) % 1000003
    return h
catchm = Sh('catch').surf(C('#8a9a58'), 1.)
# ---------- Roman stuff ----------
CREAM = tone('cream', '#d9c08e', '#f7e8c6'); WHITE = tone('white', '#d6cfc0', '#fdf9ee'); OCHRE = tone('ochre', '#9c432a', '#bd6444'); TERRA = tone('terra', '#a84f30', '#d98456'); ROSE_ = tone('rose', '#cf8a66', '#edb893'); EARTH = tone('earth', '#8a6840', '#c09a66'); CLAYF = tone('soil', '#6e4a2c', '#9c7146', 7.)
tq_ = Sh('tegula'); tileT = tq_.surf(tq_.mix(tq_.attr('v'), C('#8f4630'), C('#cf8a63')), .8, tq_.noise(18., 4.), .3, .02); redc = Sh('redc').surf(C('#b9302a'), .8); bluec = Sh('bluec').surf(C('#3a6ea8'), .8); goldc = Sh('goldc').surf(C('#e8b23a'), .4, spec=.7); linen = tone('linen', '#ddd0b4', '#fff8e8', 9.); breadm = tone('bread', '#b8702a', '#eab25c', 9.); grainm = tone('grain', '#c08a2a', '#f6d266', 12.); woolm = tone('wool', '#d8d0c0', '#fffdf4', 14.); skinm = Sh('skin').surf(C('#d59a6c'), .7); hairm = Sh('hair').surf(C('#4a2e1c'), .8); darkm = Sh('dark').surf(C('#2c2018'), .9); embers = glow('embers', '#ff8a2c', 3.); lampw = glow('lampw', '#ffc56a', 1.6)
def roofT(S_, w_, d_, h_, rise, over=.14, m_=None, hip=0.):   # a real Roman roof: flat pans, and rows of half-round cover tiles running down to the eaves. The ridge runs along u
    r_ = np.random.default_rng(int(w_ * 97 + d_ * 31 + h_ * 7)); W_ = w_ / 2 + over; V_, F_, A_ = [], [], []
    def add(v, f, a): F_.append(np.asarray(f) + sum(len(x) for x in V_)); V_.append(np.asarray(v)); A_.append(np.full(len(v), a) if np.isscalar(a) else a)
    for sg in (-1, 1):
        e = np.array([sg * (d_ / 2 + over), h_ - rise * over / (d_ / 2)]); t = np.array([0, h_ + rise]); L_ = np.hypot(*(t - e)); n_ = max(6, round(2 * W_ / .125)); rows = max(4, round(L_ / .19)); up = np.array([-(t - e)[1] * -sg * -1, 0]); nrm = np.array([sg * (t - e)[1], abs((t - e)[0])]) / L_
        add([(u, *p) for u, p in ((-W_, e), (W_, e), (W_, t), (-W_, t))], [[0, 1, 2, 3]] if sg < 0 else [[3, 2, 1, 0]], .25)
        for i in range(n_ + 1):
            u = -W_ + 2 * W_ * i / n_
            for k in range(rows):
                p0, p1 = e + (t - e) * k / rows, e + (t - e) * min(1, (k + 1.12) / rows); a = np.linspace(0, math.pi, 6); ra, rb = .042, .034; v = [(u + math.cos(x) * ra, *(p0 + nrm * (math.sin(x) * ra + .016))) for x in a] + [(u + math.cos(x) * rb, *(p1 + nrm * (math.sin(x) * rb + .004))) for x in a]; f = [[j, j + 1, j + 7, j + 6] for j in range(5)]
                add(v, f, float(np.clip(.5 + r_.normal(0, .24), 0, 1)))
    for i in range(round(2 * W_ / .16)):
        u0 = -W_ + i * .16; a = np.linspace(-.2, math.pi + .2, 7); v = [(u0 + q, math.cos(x) * .06, h_ + rise + .01 + math.sin(x) * .06) for q in (0, .17) for x in a]; add(v, [[j, j + 1, j + 8, j + 7] for j in range(6)], float(r_.uniform(.3, .9)))
    put(mesh('tegulae', np.concatenate(V_), np.concatenate(F_), m_ or tileT, True, {'v': np.concatenate(A_)}), Matrix.Translation(S_.o) @ S_.R.to_4x4())
def shed(S_, u0, u1, v0, z0, v1, z1): # a lean-to of the same tiles, from the high edge (v1, z1) down to (v0, z0)
    Q = Site(0, 0, 0.); m = (v0 + v1) / 2; n_ = max(4, round((u1 - u0) / .125)); r_ = np.random.default_rng(int(u0 * 50 + 900)); V_, F_, A_ = [], [], []; e, t = np.array([v0, z0]), np.array([v1, z1]); L_ = np.hypot(*(t - e)); nrm = np.array([-(t - e)[1], (t - e)[0]]) / L_; nrm = nrm if nrm[1] > 0 else -nrm; rows = max(2, round(L_ / .19))
    V_.append([(u0, *e), (u1, *e), (u1, *t), (u0, *t)]); F_.append([[0, 1, 2, 3]]); A_ += [.25] * 4; c = 4
    for i in range(n_ + 1):
        u = u0 + (u1 - u0) * i / n_
        for k in range(rows):
            p0, p1 = e + (t - e) * k / rows, e + (t - e) * min(1, (k + 1.12) / rows); a = np.linspace(0, math.pi, 6); V_.append([(u + math.cos(x) * .042, *(p0 + nrm * (math.sin(x) * .042 + .016))) for x in a] + [(u + math.cos(x) * .034, *(p1 + nrm * (math.sin(x) * .034 + .004))) for x in a]); F_.append([[c + j, c + j + 1, c + j + 7, c + j + 6] for j in range(5)]); A_ += [float(np.clip(.5 + r_.normal(0, .24), 0, 1))] * 12; c += 12
    put(mesh('shed', np.concatenate(V_), np.concatenate(F_), tileT, True, {'v': np.array(A_)}), Matrix.Translation(S_.o) @ S_.R.to_4x4())
SHUT = Sh('shut').surf(C('#5f8a86'), .8); HK = 1.28; roof0, shed0 = roofT, shed
def roofT(S_, w_, d_, h_, *a, **k): return roof0(S_, w_, d_, h_ * HK, *a, **k)      # all houses a little taller than they are written down, so that their fronts show
def body_(S_, w_, d_, h_, rise, m_=None, band=True, gables=True):  # plastered walls with a red-painted foot, as in Pompeii
    h_ = h_ * HK; m_ = m_ or CREAM; a, b_ = w_ / 2, d_ / 2; S_.bar((-a, 0, h_ / 2), (a, 0, h_ / 2), d_, h_, m_)
    if band: S_.bar((-a - .008, 0, .11), (a + .008, 0, .11), d_ + .016, .22, OCHRE)
    S_.bar((-a - .03, 0, .025), (a + .03, 0, .025), d_ + .06, .05, slab)
    if gables and rise:
        for u in (-a, a): put(mesh('gable', [tuple(S_.p(u, v, z)) for v, z in ((-b_, h_ - .01), (b_, h_ - .01), (0, h_ + rise - .02))], [[0, 1, 2]], m_, False))
def pane(S_, u, v, z0, z1, w_, d_, m_): return S_.bar((u - w_ / 2, v, (z0 + z1) / 2), (u + w_ / 2, v, (z0 + z1) / 2), d_, z1 - z0, m_)      # an upright board: w_ wide, d_ deep
def door(S_, u, v, w_=.2, h_=.4, m_=None): pane(S_, u, v, .02, h_, w_, .03, m_ or oak); pane(S_, u, v - .02, .02, h_ - .02, .012, .02, darkm); [pane(S_, u + s * (w_ / 2 + .02), v - .01, 0, h_ + .02, .045, .045, marble) for s in (-1, 1)]; S_.bar((u - w_ / 2 - .05, v - .015, h_ + .03), (u + w_ / 2 + .05, v - .015, h_ + .03), .05, .05, marble); S_.bar((u - w_ / 2 - .06, v - .08, .02), (u + w_ / 2 + .06, v - .08, .02), .14, .04, slab)
def wind(S_, u, v, z, w_=.12, h_=.15, lit=False): pane(S_, u, v, z - h_ / 2, z + h_ / 2, w_, .02, lampw if lit else darkm); [pane(S_, u + s * (w_ / 2 + .035), v - .01, z - h_ / 2, z + h_ / 2, .055, .02, SHUT) for s in (-1, 1)]; [S_.bar((u - w_ / 2 - .015, v - .008, z + q * h_ / 2), (u + w_ / 2 + .015, v - .008, z + q * h_ / 2), .03, .02, oak) for q in (-1, 1)]; pane(S_, u, v - .008, z - h_ / 2, z + h_ / 2, .012, .02, oak)
def col_(S_, u, v, h_, r_=.05, m_=None): vv, ff = lathe([(r_ * 1.5, 0), (r_ * 1.5, .03), (r_ * 1.1, .05), (r_, .08), (r_ * .88, h_ - .08), (r_ * 1.2, h_ - .05), (r_ * 1.55, h_ - .03), (r_ * 1.55, h_)], 18); put(mesh('col', vv, ff, m_ or marble, True), Matrix.Translation(S_.p(u, v, 0)))
def ob(S_, u, v, z, prof, m_, n_=22, tilt=None): vv, ff = lathe(prof, n_); M_ = Matrix.Translation(S_.p(u, v, z)); put(mesh('ob', vv, ff, m_, True), M_ @ tilt if tilt else M_)
def amphora(S_, u, v, s_=1., m_=None): ob(S_, u, v, 0, [(a * s_, b * s_) for a, b in ((.02, 0), (.05, .03), (.085, .13), (.085, .19), (.04, .26), (.03, .32), (.045, .335), (.001, .33))], m_ or TERRA); [put(mesh('ear', *tube((sg * .03 * s_, 0, .31 * s_), (sg * .075 * s_, 0, .24 * s_), .01 * s_, .01 * s_, 6), m_ or TERRA, True), Matrix.Translation(S_.p(u, v, 0))) for sg in (-1, 1)]
def sack(S_, u, v, s_=1., m_=None, z=0.): ob(S_, u, v, z, [(a * s_, b * s_) for a, b in ((.001, 0), (.075, .01), (.095, .07), (.085, .14), (.04, .18), (.05, .21), (.03, .215), (.001, .2))], m_ or linen, 16)
def loaf(S_, u, v, z, s_=1.): put(mesh('loaf', IV2 * np.array([.055, .055, .03]) * s_, IF2, breadm, True), Matrix.Translation(S_.p(u, v, z + .02 * s_)))
def basket(S_, u, v, z=0., s_=1., fill=None): ob(S_, u, v, z, [(a * s_, b * s_) for a, b in ((.07, 0), (.1, .1), (.105, .12), (.09, .12), (.08, .09), (.001, .09))], straw); [put(mesh('in', IV2 * .032 * s_ * np.array([1, 1, .75]), IF2, fill, True), Matrix.Translation(S_.p(u + math.cos(k * 2.4) * .045 * s_ * (k > 0), v + math.sin(k * 2.4) * .045 * s_ * (k > 0), z + (.11 + .015 * (k % 2)) * s_))) for k in range(8)] if fill else None
def logs_(S_, u, v, n_=5, L_=.6): [put(mesh('log', *tube((-L_ / 2 + (i * 7 % 5) * .01, 0, 0), (L_ / 2, 0, 0), .05, .05, 12), bark, True), Matrix.Translation(S_.p(u, v + (i % 3) * .1 + (i // 3) * .05, .05 + (i // 3) * .085)) @ S_.R.to_4x4()) for i in range(n_)]; [put(mesh('cut', *lathe([(.001, 0), (.045, 0), (.045, .004), (.001, .005)], 12), wood, True), Matrix.Translation(S_.p(u + L_ / 2, v + (i % 3) * .1 + (i // 3) * .05, .05 + (i // 3) * .085)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')) for i in range(n_)]
def ashlar(S_, u, v, n_=5, s_=.17): [S_.bar((u + (i % 3) * s_ * 1.1 - s_ / 2, v + (i // 3 % 2) * .03, s_ * .4 + (i // 3) * s_ * .8), (u + (i % 3) * s_ * 1.1 + s_ / 2, v + (i // 3 % 2) * .03, s_ * .4 + (i // 3) * s_ * .8), s_ * 1.05, s_ * .78, marble) for i in range(n_)]
def fence_(S_, pts, h_=.2): 
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = np.array(a, float), np.array(b, float); n_ = max(1, round(np.hypot(*(b - a)) / .33))
        for i in range(n_ + 1): p = a + (b - a) * i / n_; S_.bar((*p, 0), (*p, h_ + .03), .04, .04, wood)
        for z in (.45, .9): S_.bar((*a, h_ * z), (*b, h_ * z), .025, .035, wood)
