"""Shared by forest.py: camera, light, stones, lamps and ruins"""
import os, sys, math, json
MINE = os.path.dirname(os.path.abspath(__file__)); VT = os.path.join(MINE, '..', '..', 'villa-romana', 'tools'); ARGS = sys.argv[1:]; __file__ = os.path.abspath(os.path.join(VT, 'kit.py')); exec(compile(open(__file__).read(), 'kit.py', 'exec')); exec(compile(open(os.path.join(VT, 'ruins.py')).read(), 'ruins.py', 'exec'))
from PIL import Image
OUTD = os.path.join(MINE, '..', 'src', 'art'); TAU = 2 * math.pi
def view_(x0, y0, x1, y1, ppt, spp, path, clear=True):
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; cam.clip_end = 400; co.rotation_euler = (math.pi / 2 - EL, 0, 0); co.location = Vector(W3((x0 + x1) / 2, (y0 + y1) / 2, 0)) + Vector((0, -CE, SE)) * 90; r = sc.render; r.resolution_x, r.resolution_y = round((x1 - x0) * ppt), round((y1 - y0) * ppt); cam.ortho_scale = max(x1 - x0, y1 - y0); r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 4; cy.transparent_max_bounces = 12; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .04; r.threads_mode = 'FIXED'; r.threads = 4; r.film_transparent = clear
    sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = path; bpy.ops.render.render(write_still=True); return Image.open(path).convert('RGBA')
def lights(k=1.):
    for e, col, d, ang in ((2.9 * k, (1, .93, .8), (-1, -.55, 1.35), 3), (1.0 * k, (.5, .72, 1), (1., 1.2, 1.), 10)): s = bpy.data.lights.new('sun', 'SUN'); s.energy = e; s.angle = math.radians(ang); s.color = col; o = bpy.data.objects.new('sun', s); COL.objects.link(o); o.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
    wl_.node_tree.nodes['Background'].inputs[0].default_value = (.5, .66, 1, 1); wl_.node_tree.nodes['Background'].inputs[1].default_value = .6 * k
FIRE = glow('nfire', '#ffc060', 3.); RUNE = glow('nrune', '#7fe8ff', 3.); CAPG = glow('ncap', '#2fb8b0', .8)
def rockset(n, big): [put(mesh('rk', boulder(int(rng.integers(1e6)), 15, .8, icos(4)[0]) * (big if i == 0 else big * rng.uniform(.3, .55)), icos(4)[1], sm_, True), Matrix.Translation(W3(0 if i == 0 else math.cos(i * 2.1) * big * 1.1, 0 if i == 0 else math.sin(i * 2.1) * big * .6 + .05, .02)) @ Matrix.Rotation(rng.uniform(0, 6), 4, 'Z')) for i in range(n)]
_q = Sh('mossrock'); _n = _q.n('SeparateXYZ', {0: _q.n('NewGeometry', out='Normal')}, 2); sm_ = _q.surf(_q.mix(_q.ramp(_q.math('ADD', _n, _q.math('MULTIPLY', _q.math('SUBTRACT', _q.noise(3., 5.), .5), 1.2)), .5, .85, 0, .9), _q.mix(_q.noise(4., 6.), C('#5f6a78'), C('#a9b4be')), _q.mix(_q.noise(8., 3.), C('#2a6a4a'), C('#7ab56a'))), .95, _q.noise(12., 5.), .4, .03)
def rune():
    S_ = Site(0, 0, .12); S_.bar((-.3, 0, .06), (.3, 0, .06), .44, .14, sm_); S_.bar((-.17, 0, .72), (.17, 0, .72), .2, 1.2, sm_); [S_.bar((-.07 + .04 * (i % 2), -.105, .4 + i * .16), (.07 - .04 * ((i + 1) % 2), -.105, .4 + i * .16), .014, .03, RUNE) for i in range(5)]
def lamp():
    S_ = O2(); ob(S_, 0, 0, 0, [(.2, 0), (.2, .08), (.1, .12), (.07, .2), (.07, .75), (.12, .8), (.17, .84), (.17, .88), (.001, .88)], sm_, 8); ob(S_, 0, 0, .88, [(.1, 0), (.1, .2), (.001, .2)], FIRE, 8); [S_.bar((math.cos(a) * .125, math.sin(a) * .125, .88), (math.cos(a) * .125, math.sin(a) * .125, 1.09), .035, .035, sm_) for a in np.arange(4) * TAU / 4 + .78]; ob(S_, 0, 0, 1.08, [(.26, 0), (.27, .03), (.1, .16), (.05, .18), (.05, .22), (.001, .27)], sm_, 8)
O2 = lambda: Site(0, 0, 0.)
def glowcaps():
    S_ = O2()
    for u, v, k_ in ((0, 0, 1.5), (.2, .06, 1.), (-.17, .1, .9), (.08, -.16, .75), (-.12, -.12, .55)): ob(S_, u, v, 0, [(.03 * k_, 0), (.022 * k_, .1 * k_), (.02 * k_, .16 * k_)], linen, 12); ob(S_, u, v, 0, [(.02 * k_, .13 * k_), (.1 * k_, .13 * k_), (.105 * k_, .15 * k_), (.08 * k_, .2 * k_), (.035 * k_, .235 * k_), (.001, .24 * k_)], CAPG, 20)
def archway():
    S_ = O2(); [pier(S_, u, 1.35, .34, .42) for u in (-.75, .75)]; arcade(S_, -.58, .58, 1.35, .4, .26); [ivy(S_, (a, .0), (b, .0), .5, 1.75, 260, .24) for a, b in ((-.95, -.5), (.5, .9))]
def bcolumn(): S_ = O2(); fluted(S_, 0, 0, .95, .17, False); lump(S_, .35, -.1, .05, .12, .09, .08, slab); lump(S_, -.3, .1, .04, .08, .07, .06, slab)
def logp(): put(mesh('log', *tube((-.6, 0, .13), (.6, .08, .15), .15, .13, 18), bark, True)); [put(mesh('cut', *lathe([(.001, 0), (.135, 0), (.001, .004)], 18), wood, True), Matrix.Translation((.6, .08, .15)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))]; leafy([(rng.uniform(-.5, .4), rng.normal(0, .06), .28 + rng.normal(0, .01)) for _ in range(500)], IVY, .035)
