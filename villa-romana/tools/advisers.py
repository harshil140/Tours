"""Quintus and Livia, who speak to the player: python tools/advisers.py . Uses the small modelling helpers of ../last-eclipse/tools/cast.py"""
import os, sys
_a = sys.argv[1:]; sys.argv = ['x']; MINE0 = os.path.dirname(os.path.abspath(__file__)); C0 = os.path.join(MINE0, '..', '..', 'last-eclipse', 'tools', 'cast.py'); _s = open(C0).read().split("if __name__ == '__main__':")[0]; __file__ = os.path.abspath(C0); exec(compile(_s, 'cast.py', 'exec')); OUTV = os.path.join(MINE0, '..', 'src', 'art')
SK = Sh('sk'); SKN = SK.surf(SK.mix(SK.noise(5., 3.), C('#d99a72'), C('#efbd96')), .55, spec=.3); W_ = tone('toga', '#d9ccb4', '#fffaf0', 4.); PURPLE = tone('purp', '#5a1f4a', '#8a3a6e', 5.); TEAL = tone('teal', '#1f6a64', '#4fa79a', 4.); SAF = tone('saf', '#c8842a', '#f2bf62', 4.); GREY = tone('grey', '#8f8a84', '#d8d4cc', 14.); BRN = tone('brn', '#2e1a12', '#6a3e24', 14.); GLD = M('#f0c050', .25, .9); PAR = tone('par', '#e8d8b0', '#fff6dc', 6.); LEA = M('#7a4a2a', .7)
K = 1.9      # friendly big heads, like everyone in the town
def head(hairm_, beard=None, her=False):
    c = np.array([.05, 0, 2.36]); P = lambda *p: c + np.array(p) * K; B = lambda p, r_, m, R=None: ball(P(*p), np.array([r_] * 3 if np.isscalar(r_) else r_) * K, m, R); L = lambda pts, a, b, m: line([P(*p) for p in pts], a * K, b * K, m)
    lim(c - [.04, 0, .3], c - [.05, 0, .62], .13, .15, SKN); B((0, 0, 0), (.2, .2, .195), SKN); B((.19, 0, -.035), (.026, .024, .021), SKN)
    for s_ in (-1, 1): B((.172, s_ * .078, .008), (.022, .029, .045), M(INK, .2, .9)); B((.19, s_ * .069, .026), .0105, G('#ffffff', 1.2)); B((.187, s_ * .083, -.008), .005, G('#ffffff', .9)); B((.158, s_ * .118, -.058), (.02, .033, .02), M('#f0988a', .8)); B((-.01, s_ * .195, -.015), (.034, .022, .05), SKN); L([(.185, s_ * .042, .088), (.179, s_ * .08, .096), (.158, s_ * .118, .072)], .0125 if not her else .0085, .007, hairm_)
    L([(.183, -.052, -.082), (.192, -.027, -.1), (.194, 0, -.106), (.192, .027, -.1), (.183, .052, -.082)], .0095, .0095, M('#a8483e' if not her else '#c8384e', .5, .4))
    if beard:
        r_ = np.random.default_rng(3)
        for a in np.linspace(-1.75, 1.75, 19):
            for z, q, r0 in ((-.075, .198, .034), (-.125, .185, .042), (-.17, .15, .046), (-.21, .1, .044)):
                if z > -.1 and abs(a) < .75: continue
                B((math.cos(a) * q * (.95 if z > -.16 else 1.0), math.sin(a) * q, z + r_.normal(0, .005)), (r0, r0, r0 * 1.15), beard)
        [L([(.192, s_ * .008, -.066), (.186, s_ * .05, -.072), (.165, s_ * .092, -.098)], .017, .008, beard) for s_ in (-1, 1)]
        for t in np.linspace(1.0, TAU - 1.0, 24):
            for z in (-.02, .05, .11): B((math.cos(t) * .195 * (1.03 - max(0, z) * .9), math.sin(t) * .205 * (1.03 - max(0, z) * .9), z), (.046, .046, .05), beard)
        [B((.08 - i * .05, y, .19 - .008 * i), (.045, .042, .03), beard) for i in range(4) for y in (-.07, -.025, .025, .07)]
        P0 = [(.02 + .212 * math.cos(t), .222 * math.sin(t), .1 - .02 * math.cos(t)) for t in np.linspace(.35, TAU - .35, 30)]; L(P0, .007, .007, GLD); LG = M('#e8b83a', .35, .8); [L([P0[i], ((P0[i][0] * .5 + P0[i + (2 if i < 15 else -2)][0] * .5) * 1.05, (P0[i][1] * .5 + P0[i + (2 if i < 15 else -2)][1] * .5) * 1.05, P0[i][2] + sg_ * .022), (P0[i + (3 if i < 15 else -3)][0] * 1.05, P0[i + (3 if i < 15 else -3)][1] * 1.05, P0[i][2] + sg_ * .034)], .013, .003, LG) for i in range(1, 29) for sg_ in (-1, 1) if (i < 15 and i + 3 < 30) or i - 3 >= 0]
    if her:
        B((-.035, 0, .045), (.215, .219, .195), hairm_); [L([(.03, y * .55, .22), (.135, y * .95, .17), (.172, y * 1.25, .095), (.165, y * 1.5, .055)], .045, .016, hairm_) for y in (-.105, -.05, .05, .105)]; B((-.2, 0, .13), (.1, .1, .1), hairm_); L([(-.13, 0, .17), (-.15, 0, .2)], .06, .05, GLD); [L([(.05, s_ * .19, .02), (.035, s_ * .215, -.08), (.055, s_ * .2, -.17), (.035, s_ * .205, -.24)], .032, .01, hairm_) for s_ in (-1, 1)]
        P0 = [(.0 + .212 * math.cos(t), .22 * math.sin(t), .115 + .02 * math.cos(t)) for t in np.linspace(-1.6, 1.6, 19)]; L(P0, .0095, .0095, GLD); B((.218, 0, .14), (.013, .02, .026), M('#2fa8a0', .1, .9)); [B((.0, s_ * .215, -.085), .017, GLD) for s_ in (-1, 1)]
def body(fn):       # everything under the head a little shorter and rounder
    seen = set(COL.objects); fn(); M_ = Matrix.Diagonal((1.12, 1.12, .72, 1))
    for o in list(COL.objects):
        if o not in seen: o.matrix_world = M_ @ o.matrix_world
def robe(prof, m, folds=11, deep=.028, sq=.8, seed=1):       # a long garment with falling folds
    r_ = np.random.default_rng(seed); ph = r_.uniform(0, 6, 3); z_ = np.array([p[1] for p in prof]); q_ = np.array([p[0] for p in prof])
    def f(u, v): t = u * TAU; z = z_[-1] + (z_[0] - z_[-1]) * v; a = np.interp(z, z_, q_); w = deep * (.25 + v) * (math.sin(t * folds + ph[0] + math.sin(z * 2) * .7) + .5 * math.sin(t * (folds + 6) + ph[1])); return (math.cos(t) * (a + w), math.sin(t) * (a + w) * sq * 1.15, z)
    cloth(f, 150, 60, m, .02)
def drape(pts, w0, w1, m, n_=9, deep=.03):   # a wide band of cloth laid along points, in folds
    pts = [np.array(p, float) for p in pts]; P = np.array(pts); s = np.linspace(0, 1, len(P)); at_ = lambda t: np.array([np.interp(t, s, P[:, k]) for k in range(3)]); S_ = np.array([at_(t) for t in np.linspace(0, 1, 60)]); S_ = np.stack([nd.gaussian_filter1d(S_[:, k], 3.2, mode='nearest') for k in range(3)], 1); T_ = np.gradient(S_, axis=0); T_ /= np.linalg.norm(T_, axis=1)[:, None]; O_n = S_ * [1, 1, 0]; O_n /= np.maximum(.05, np.linalg.norm(O_n, axis=1))[:, None]; B_ = np.cross(T_, O_n); B_ /= np.linalg.norm(B_, axis=1)[:, None]
    cloth(lambda u, v: tuple(S_[int(u * 59)] + B_[int(u * 59)] * (v - .5) * (w0 + (w1 - w0) * u) + O_n[int(u * 59)] * deep * (1 + math.sin(v * n_ * 3.1 + u * 2.2))), 60, 36, m, .02)
def arm(sh, el, ha, m, r0=.105, r1=.07): lim(sh, el, r0, r0 * .95, m); lim(el, ha, r1, .052, SKN); d = (np.array(ha) - el); d /= np.linalg.norm(d); ball(np.array(ha) + d * .05, (.055, .05, .07), SKN); [lim(np.array(ha) + d * .08 + [0, (i - 1.5) * .024, .0], np.array(ha) + d * .17 + [0, (i - 1.5) * .026, -.02], .017, .013, SKN) for i in range(4)]
def feet(): [(ball((.12, s * .13, .045), (.14, .06, .045), SKN), ball((.12, s * .13, .015), (.155, .07, .02), LEA), lim((.1, s * .13 - .06, .07), (.1, s * .13 + .06, .07), .014, .014, LEA)) for s in (-1, 1)]
def quintus():
    feet(); robe([(.3, .1), (.33, .5), (.3, 1.2), (.27, 1.75), (.31, 2.3), (.25, 2.6), (.1, 2.68)], W_, 10, .03, .8, 2); drape([(-.05, .33, 2.62), (.2, .24, 2.3), (.33, -.02, 1.85), (.22, -.33, 1.55), (-.15, -.36, 1.45), (-.34, 0, 1.6), (-.2, .36, 1.9), (.12, .4, 1.75), (.3, .3, 1.5)], .5, .85, W_, 8, .035); drape([(-.08, .3, 2.68), (.17, .22, 2.4), (.31, -.02, 2.08), (.24, -.3, 1.84)], .09, .1, PURPLE, 1, .05); drape([(-.1, .3, 2.66), (.1, .36, 2.2), (.2, .38, 1.5), (.2, .36, .8)], .34, .42, W_, 6, .04);
    arm((0, -.32, 2.4), (.12, -.46, 2.0), (.44, -.2, 2.02), W_); arm((0, .32, 2.4), (.12, .46, 1.98), (.42, .2, 1.8), W_); lim((.5, -.13, 1.8), (.54, -.2, 2.36), .06, .06, PAR); [ball(p, (.068, .068, .03), LEA) for p in ((.498, -.127, 1.78), (.542, -.203, 2.38))]; lim((.505, -.14, 2.05), (.51, -.15, 2.11), .066, .066, M('#b8302a', .6))
def livia():
    feet(); robe([(.36, .06), (.34, .5), (.29, 1.2), (.24, 1.85), (.2, 2.02), (.265, 2.35), (.2, 2.6), (.09, 2.66)], TEAL, 12, .032, .82, 5); lat([(.212, 1.98), (.226, 2.02), (.212, 2.07)], GLD, sq=(1, .94, 1)); drape([(-.1, -.3, 2.62), (.14, -.24, 2.36), (.29, .02, 2.02), (.2, .33, 1.72), (-.16, .36, 1.6), (-.32, 0, 1.75), (-.15, -.38, 1.7), (.16, -.42, 1.5), (.26, -.4, .9)], .32, .5, SAF, 7, .035)
    arm((0, -.27, 2.4), (.08, -.44, 2.03), (.36, -.34, 1.82), TEAL, .085, .058); arm((0, .27, 2.4), (.14, .44, 2.08), (.4, .27, 2.4), TEAL, .085, .058); [lim((.27, .335 + .0 * i, 2.23 + .02 * i), (.285, .325, 2.25 + .02 * i), .064, .064, GLD) for i in range(2)]; basket_ = (.52, -.32, 1.74); lat([(.09, 0), (.17, .1), (.18, .13), (.16, .13), (.001, .08)], straw, basket_); [ball(np.array(basket_) + [math.cos(a) * q, math.sin(a) * q, .13], .05, M(c_, .5, .3)) for a, q, c_ in ((0, .0, '#c83a2a'), (1, .09, '#e8a03a'), (2.3, .09, '#8a3a8a'), (3.6, .09, '#c83a2a'), (5, .09, '#7aa83a'))]
for n, f in (('quintus', quintus), ('livia', livia)):
    if _a and n not in _a: continue
    bpy.data.batch_remove(list(COL.objects)); body(f); head(*((GREY, GREY) if n == 'quintus' else (BRN, None, True))); Rz = Matrix.Rotation(math.radians(-62 if n == 'quintus' else -112), 4, 'Z')
    for o in list(COL.objects): o.matrix_world = Rz @ o.matrix_world
    for e, col, d_, ang in ((2.6, (1, .93, .82), (-1, -1.3, 1.2), 8), (2.4, (.62, .78, 1), (1.2, 1., .8), 12)): s = bpy.data.lights.new('sun', 'SUN'); s.energy = e; s.angle = math.radians(ang); s.color = col; o = bpy.data.objects.new('sun', s); COL.objects.link(o); o.rotation_euler = Vector(d_).to_track_quat('Z', 'Y').to_euler()
    bg = wl_.node_tree.nodes['Background'].inputs; bg[0].default_value = (.7, .78, 1, 1); bg[1].default_value = .6; cam = bpy.data.cameras.new('cam'); cam.lens = 86; cam.sensor_fit = 'VERTICAL'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; co.location = (0, -12, 2.1); co.rotation_euler = (Vector((0, 0, 1.46)) - Vector((0, -12, 2.1))).to_track_quat('-Z', 'Y').to_euler()
    q = sc.render; q.resolution_x, q.resolution_y = 620, 1040; q.engine = 'CYCLES'; cy = sc.cycles; cy.samples = 90; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 5; q.threads_mode = 'FIXED'; q.threads = 4; q.film_transparent = True; sc.view_settings.view_transform = 'Standard'; q.image_settings.file_format = 'PNG'; q.image_settings.color_mode = 'RGBA'; q.filepath = os.path.join(WORK_, 'a_' + n + '.png'); bpy.ops.render.render(write_still=True); im = Image.open(q.filepath).convert('RGBA'); im.crop(im.getchannel('A').getbbox()).save(os.path.join(OUTV, n + '.webp'), quality=92, method=6); print('adviser', n, im.size, flush=True)
