"""The hero as the player wants her: seen steeply from above, always bent forward and ready to strike, a wide hat over her face. python tools/scout.py [trial <out.png> | base | <sets> | pack <sets> | portrait <sets>]. Needs VR_WORK, as heroes.py
   heroes.py still says which weapons there are, how a sheet is laid out and how it is packed; here are the figure and its bearing. `base` (legs, falling, the fist) is the same for all sets and is photographed once."""
import os, sys, math
ARGV = sys.argv[1:]; sys.argv = ['x']; MINE3 = os.path.dirname(os.path.abspath(__file__)); _s = open(os.path.join(MINE3, 'heroes.py')).read().rsplit("\nif __name__ == '__main__':", 1)[0]; __file__ = os.path.join(MINE3, 'heroes.py'); exec(compile(_s, 'heroes.py', 'exec'))
sin, cos, pi = math.sin, math.cos, math.pi
EL = math.radians(53); CE, SE = cos(EL), sin(EL); K_ = 1.2; PPT = 146; CW, CH, FY = 2.9, 2.8, 1.75
HAT, CAPE, COAT, GOLD, GLOVE, BOOT, LEG, HAIR = '#5e1420', '#b3262a', '#d9b98a', '#d99a2b', '#6a3a22', '#6a3a22', '#5a3a3a', '#8a3518'
PV, SHZ, ARM, REACH, LEGL = V(0, 0, .45), .82, .275, .53, .235
hat_ = lambda: M(HAT, .9, .2, 0, 'cloth'); gold = lambda: M(GOLD, .35, .7); lea = lambda c=GLOVE: M(c, .6, .45, 0, 'leather')
old_pose = pose
def pose(st, mode, k):         # the blows of heroes.py, larger, and from a crouch; standing and running are new
    q = old_pose(st, mode, k); a = k * TAU; sw, cw = sin(a), cos(a); up = lambda h: (V(*h) - V(0, 0, .73)) * V(1.22, 1.28, 1.05) + V(0, 0, SHZ); q['rh'], q['lh'] = up(q['rh']), up(q['lh']); tw = q['tw']; q['drop'] = 0.
    if st == 'bow' and mode in ('strike', 'raise'):      # an archer: side on, the bow arm straight out, the other hand draws the string to the cheek and lets go
        one = lambda *l: float(key(k, *[[v] for v in l])[0]); d_ = nrm(V(1, 0, .0)); hold = V(.56, .06, .92); pull = one(.5, .8, 1, 1, .0, .0, .2) if mode == 'strike' else .4 + .6 * k; loose = one(0, 0, 0, 0, 1, .8, .3) if mode == 'strike' else 0.
        q.update(lh=hold, d=d_, e=nrm(V(.0, 1, .16)),      # held flat, as the player wished: seen from above it is a bow from every side
                 rh=V(.4 - .32 * pull, -.04 - .06 * pull - .2 * loose, .9 + .04 * loose), tw=-.5, lean=.22, roll=0., drop=.03, t=pull if mode == 'strike' and k < .5 else 0.)
    elif mode == 'strike':
        e = min(1, k * 7, (1 - k) * 5); q['lean'] = .36 + q['lean'] * 1.25 + .1 * e; q['tw'] = tw * 1.3 - .3 * (1 - e); q['roll'] = -tw * .3; q['drop'] = .06 * e
        if st not in ('bow', 'pole', 'heavy'): q['lh'] = q['lh'] + V(-.08, .05, .02) * e
        if st == 'staff' or st == 'throw': q['lh'] = V(-.12 - .1 * sin(k * pi), .4, .8) * e + q['lh'] * (1 - e)
    elif mode == 'run':
        q.update(lean=.62, tw=-.34 * sw, roll=.13 * sw)
        if st == 'pole': q.update(rh=V(-.12 - .05 * sw, -.36, .62), d=V(-.8, -.6 + .1 * sw, .16 + .08 * cw), lh=V(.06 + .32 * sw, .32, .66 + .06 * abs(sw)), e=V(1, 0, 0))
        if st == 'heavy': q.update(rh=V(.1 - .05 * sw, -.3, .74), d=V(-.85, -.4, .3 + .08 * cw), lh=V(.04 + .32 * sw, .33, .66))
        if st == 'dual': q.update(rh=V(-.26, -.34 - .03 * sw, .74 + .03 * cw), lh=V(-.26, .34 - .03 * sw, .74 - .03 * cw), d=V(-.85, -.6, .2), d2=V(-.85, .6, .2))
        if st == 'bow': q.update(e=V(-.3, 1, .2), lh=V(.16 + .06 * sw, .36, .62), d=V(.85, .45, -.1), rh=V(-.04 - .32 * sw, -.32, .68))
        if st == 'staff': q.update(rh=V(-.06 - .06 * sw, -.36, .64), d=V(-.72, -.6, .4 + .06 * cw), lh=V(.05 + .32 * sw, .32, .67))
        if st == 'throw': q.update(rh=V(.12 - .26 * sw, -.33, .7), lh=V(.06 + .3 * sw, .32, .66))
    elif mode == 'idle':
        b = .03 * sw; q.update(lean=.4 + .035 * sw, tw=-.32 + .05 * cw, roll=.07 + .03 * cw)
        if st == 'pole': q.update(rh=V(.26, -.36, .56 + b), d=V(.62, -.78, .14 + .07 * cw), lh=V(-.02, .4, .74 - b), e=V(.8, .5, 0))
        if st == 'heavy': q.update(rh=V(.16, -.33, .7 + b), d=V(-.8, -.55, .3 + .04 * cw), lh=V(.14, .36, .62 - b))
        if st == 'dual': q.update(rh=V(.34, -.3, .58 + b), lh=V(-.06, .4, .76 - b), d=V(.9, -.35, .12), d2=V(.35, .95, .3))
        if st == 'bow': q.update(e=V(-.45, 1, .2), lh=V(.42, .24, .66 + b), d=V(.8, .5, -.12), rh=V(.02, -.34, .66 - b))
        if st == 'staff': q.update(rh=V(.28, -.34, .58 + b), d=V(.6, -.66, .45 + .05 * cw), lh=V(-.04, .4, .76 - b))
        if st == 'throw': q.update(rh=V(.22, -.36, .66 + b), lh=V(.1, .38, .68 - b))
    else: q.update(lean=.34 - .16 * k, tw=0., roll=0.)
    return q
def joints(st, mode, k):       # everything the figure and the game must know about a moment
    q = pose(st, mode, k); R1 = np.array(Matrix.Rotation(q['lean'], 3, 'Y')) @ np.array(Matrix.Rotation(q['roll'], 3, 'X')); R2 = R1 @ np.array(Matrix.Rotation(q['tw'], 3, 'Z')); P = PV - V(.05 * (mode != 'run'), 0, q['drop']); body = lambda p: P + R2 @ (V(*p) - PV); c = P + R1 @ (V(0, 0, SHZ) - PV) - V(0, 0, SHZ); at = []
    for s, h in ((-1, q['rh']), (1, q['lh'])): sh = body((0, s * .165, SHZ)); h = h + c * V(.95, .95, .75); r = h - sh; h = sh + r * min(1, REACH / max(np.linalg.norm(r), 1e-6)); at.append((sh, elbow(sh, h, ARM, V(-.6, s * .9, -.35)), h))
    q.update(R1=R1, R2=R2, P=P, body=body, arm=at); return q
def legs(H_, mode, k, by=None):
    a = k * TAU
    for s in (-1, 1):
        p = a + (0 if s > 0 else pi); hip = V(-.05 * (mode != 'run'), s * .085, .44)
        if mode == 'run': b = bob(k); u = max(0, cos(p)); x = .34 * sin(p) - .05; z = .06 + .24 * u ** 1.3 * (1 if sin(p) < .5 else .55); foot = V(x, s * .075, z); hip = hip + V(0, 0, b * .9); toe = -.95 * u if sin(p) < .2 else .3 * max(0, sin(p)); out = 0.
        elif mode == 'lunge': foot = V(-.33 if s < 0 else .27, s * .2, .06); hip = hip - V(0, 0, .06); toe = -.35 if s < 0 else 0; out = s * .35
        else: foot = V(-.24 if s < 0 else .17, s * .2, .06); toe = -.15 if s < 0 else 0; out = s * .32
        kn = elbow(hip, foot + V(0, 0, .04), LEGL, V(1, s * .25, .1)); lim(hip, kn, .085, .066, M(LEG)); lim(kn, foot + V(0, 0, .05), .066, .052, lea(BOOT)); R = rot(0, -toe, out); ball(foot + R @ V(.045, 0, -.005), (.108, .058, .05), lea(BOOT), R); ball(foot + R @ V(-.03, 0, 0), (.055, .05, .055), lea(BOOT), R); u_ = kn - foot; u_ /= np.linalg.norm(u_); lat([(.068, -.02), (.082, 0), (.082, .035), (.068, .055)], lea('#7a4a2a'), kn - u_ * .055, R=np.array(Vector(u_).to_track_quat('Z', 'Y').to_matrix())); ball(kn + u_ * .0 + V(.05, 0, .01), (.03, .045, .045), lea('#7a4a2a'))
def hat(at, R, a, w):          # wide and soft: the brim hangs lower in front and behind, the tip falls backwards
    def brim(u, v): t = u * TAU; r = .09 + (.158 + .012 * cos(2 * t)) * v; z = -.02 - .062 * v * v * (1 - .7 * sin(t) ** 2) + .012 * sin(3 * t + a) * v * v * (1 + w); return at + R @ V(cos(t) * r * 1.04 + .01, sin(t) * r, z)
    cloth(brim, 65, 12, hat_(), .02); E = [brim(i / 40, 1.) for i in range(41)]; [lim(E[i], E[i + 1], .0125, .0125, gold()) for i in range(40)]
    lat([(.142, -.02), (.14, .02), (.128, .07), (.112, .11), (.095, .145)], hat_(), at, R=R, n=36); f = .05 * sin(a) * (1 + w); P = [at + R @ V(*p) for p in ((0, 0, .12), (-.03, 0, .175), (-.08, .01 + f * .3, .21), (-.15, .02 + f * .7, .215), (-.22, .035 + f, .185))]; Q_ = [P[0] * (1 - t) ** 4 + 4 * P[1] * t * (1 - t) ** 3 + 6 * P[2] * t ** 2 * (1 - t) ** 2 + 4 * P[3] * t ** 3 * (1 - t) + P[4] * t ** 4 for t in np.linspace(0, 1, 14)]; line(Q_, .097, .018, hat_()); ball(P[-1], .028, gold())
    lat([(.143, -.004), (.15, .004), (.147, .042), (.136, .048)], gold(), at, R=R, n=36); ball(at + R @ V(.146, 0, .024), (.016, .034, .03), gold(), R); ball(at + R @ V(.158, 0, .024), (.01, .02, .019), G('#ffb347', 1.4), R)
    n = 13; B = [at + R @ V(.03 - .3 * (i / n) ** 1.1, .14 + .08 * sin(i / n * 2.2), .03 + .12 * sin(i / n * 2.4) + .02 * sin(a + i * .4)) for i in range(n + 1)]; line(B, .007, .003, M('#eadfc0'))      # a feather
    for i in range(2, n): d = nrm(B[i + 1] - B[i - 1]); o = np.cross(d, R @ V(0, 0, 1)); l = .062 * sin(i / n * pi) ** .6; [put(mesh('fe', [B[i], B[i] + d * .035, B[i] + d * .055 + o * s * l, B[i] + d * .012 + o * s * l * .92], [[0, 1, 2, 3]], M('#e8d8f0' if i < n - 3 else '#f0c050', .8, .2, 0, 'silk'), False)) for s in (-1, 1)]
def upper(st, mode, k):
    a = k * TAU; q = joints(st, mode, k); run = mode == 'run'; R1, R2, P, body = q['R1'], q['R2'], q['P'], q['body']; f = {'run': 1., 'strike': .75, 'raise': .5}.get(mode, .22); T = Matrix.Translation(Vector(P)) @ Matrix(R2.tolist()).to_4x4() @ Matrix.Translation(Vector(-PV))
    def trunk():
        robe([(.215, .33), (.2, .39), (.172, .46), (.148, .53), (.146, .58), (.172, .69), (.165, .78), (.09, .86), (.001, .87)], M(COAT), folds=8, deep=.1, turn=a * .3); robe([(.224, .325), (.218, .343), (.21, .365)], gold(), folds=8, deep=.1, turn=a * .3); lat([(.15, .51), (.166, .53), (.164, .57), (.15, .59)], lea()); ball((.162, 0, .55), (.016, .036, .032), gold()); ball((.02, -.17, .5), (.055, .035, .055), lea('#b89a78'))
        line([(.12, -.15, .83), (.17, -.04, .72), (.16, .1, .6)], .02, .02, lea()); line([(-.12, -.15, .83), (-.17, .0, .7), (-.15, .1, .6)], .02, .02, lea()); lat([(.12, .8), (.145, .84), (.115, .9), (.07, .91)], M(CAPE))
        [(ball((0, s * .185, .835), (.092, .08, .066), lea()), lat([(.093, -.012), (.1, 0), (.093, .014)], gold(), (0, s * .19, .815), sq=(1, .86, 1), R=rot(s * -.35))) for s in (-1, 1)]
    grp(trunk, T)
    def clear(p): l = R2.T @ (p - P) + PV; rr = float(np.interp(l[2], [.2, .33, .46, .55, .7, .8, .88], [.3, .28, .225, .19, .205, .19, .1])); l[0] = min(l[0], -math.sqrt(max(0, rr * rr - l[1] ** 2)) - .012) if abs(l[1]) < rr else l[0]; return P + R2 @ (l - PV)      # the cape lies over the body, never in it
    def cape(u, v): s = u * 2 - 1; w = sin(a * (2 if run else 1) - v * 5 + s * 1.3); ww = .105 + .085 * v; fl = .05 + .4 * f; back = .15 + fl * v ** 1.1 + (.04 * f + .01) * w * v - .05 * (1 - s * s) * (v * .4 - .5); z = .86 - (.42 - .22 * f) * v + (.04 * f + .006) * w * v; p = body((-.13, s * .13, .86)) ; o = V(-back + .15 - .02 * cos(u * 25) * v, s * ww * 1.02 - s * .13 * .6 + (-.3 * q['tw']) * v * v * .4, z - .86); o = V(*np.array(Matrix.Rotation(q['tw'] * .5 * (1 - v * .5), 3, 'Z')) @ o); return clear(p + o - V(.03, 0, 0))
    cloth(cape, 45, 22, M(CAPE)); E = [cape(i / 44, 1.) for i in range(45)]; [lim(E[i], E[i + 1], .011, .011, gold()) for i in range(44)]
    hl = q['lean'] * .62 + (0 if mode != 'raise' else -.05); Rh = np.array(Matrix.Rotation(hl, 3, 'Y')) @ np.array(Matrix.Rotation(q['roll'] * .4, 3, 'X')) @ np.array(Matrix.Rotation(q['tw'] * .3, 3, 'Z')); hd = body((.05, 0, .985)); lim(body((0, 0, .84)), hd, .06, .06, M(SKIN)); ball(hd, (.13, .125, .14), M(SKIN), Rh); ball(hd + Rh @ V(-.03, 0, .01), (.137, .14, .137), M(HAIR, .6), Rh); [line([hd + Rh @ V(.09, s * .11, .0), hd + Rh @ V(.09, s * .135, -.09), hd + Rh @ V(.08, s * .12, -.17)], .034, .01, M(HAIR, .6)) for s in (-1, 1)]
    sw = sin(a) * (.04 + .06 * f) - q['tw'] * .16; B = [hd + Rh @ V(-.125, 0, -.05)]      # the braid
    for i in range(1, 9): t = i / 8; B.append(B[0] + V(-(.03 + .34 * (.35 + .65 * f)) * t - .02, sw * t * 1.6 + .015 * sin(a * 2 - t * 5), -(.30 - .2 * f) * t + .02 * f * sin(a * 2 - t * 4)))
    [ball(B[i], .058 * (1 - .055 * i), M(HAIR, .6)) for i in range(8)]; [ball((B[i] + B[i + 1]) / 2 + V(0, .012 * (-1) ** i, .008), .05 * (1 - .055 * i), M(HAIR, .6)) for i in range(8)]; ball(B[7] + V(0, 0, .0), .036, gold()); lim(B[7], B[8] + (B[8] - B[7]) * .8, .03, .006, M(HAIR, .6)); hat(hd + Rh @ V(-.01, 0, .05), Rh, a * (1 if not run else 2), f)
    for sh, el, h in q['arm']:
        lim(sh, el, .068, .062, M(COAT)); mid = el * .55 + h * .45; lim(el, mid, .06, .058, M(COAT)); d = nrm(h - el); Rq = np.array(Vector(d).to_track_quat('Z', 'Y').to_matrix()); lat([(.05, -.12), (.079, -.115), (.076, -.09), (.056, -.03), (.052, .0)], lea(), h, R=Rq); lat([(.079, -.122), (.086, -.112), (.079, -.1)], gold(), h, R=Rq); fist(h, d)
    return q
def fist(h, d): d = nrm(d); o = nrm(np.cross(d, V(0, 0, 1)) + 1e-4); ball(h + d * .012, .056, lea()); [ball(h + d * .042 + o * (i - 1.5) * .024 + V(0, 0, .012), .021, lea()) for i in range(4)]; ball(h + o * .04 + d * .015 + V(0, 0, .03), .021, lea())
COLS = [('L', 'run', i / 12) for i in range(12)] + [('L', 'stand', 0), ('L', 'lunge', 0)] + [('U', 'run', i / 12) for i in range(12)] + [('U', 'idle', i / 6) for i in range(6)] + [('U', 'strike', i / 9) for i in range(10)] + [('U', 'raise', i / 3) for i in range(4)] + [('F', 'fall', (i + 1) / 6) for i in range(6)] + [('H', 'fist', 0)]
def fall(st, k): q = k * k * (3 - 2 * k); grp(lambda: (legs(0, 'stand', 0), upper(st, 'idle', 0)), Matrix.Translation((-.1 * q, 0, .06 * q)) @ Matrix.Rotation(1.05 * q, 4, 'Y') @ Matrix.Translation((0, 0, -.12 * q)))
def draw(p, st, m, k):
    if p == 'L': legs(0, m, k)
    elif p == 'U': upper(st, m, k)
    elif p == 'F': fall(st, k)
    elif p == 'H': fist(V(0, 0, .6), V(.8, -.6, 0))
    else: legs(0, 'run' if m == 'run' else 'lunge' if m == 'strike' and .12 < k < .9 else 'stand', k); grp(lambda: upper(st, m, k), Matrix.Translation((0, 0, bob(k) if m == 'run' else 0)))
def shoot(CL, path, spp=int(os.environ.get('VR_SPP', 24)), rows=range(5), threads=4):
    import gc, time; view = Vector((0, -CE, SE)); full = Image.new('RGBA', (round(len(CL) * CW * PPT), round(len(rows) * CH * PPT))); w_, h_ = round(CW * PPT), round(CH * PPT); N_ = 8; t0 = time.time()
    for ri, r in enumerate(rows):
        for c0 in range(0, len(CL), N_):
            part = CL[c0:c0 + N_]; bpy.data.batch_remove(list(COL.objects)); bpy.data.batch_remove([m for m in bpy.data.meshes if m.users == 0]); bpy.data.batch_remove(list(bpy.data.lights)); bpy.data.batch_remove(list(bpy.data.cameras)); gc.collect(); suns(((4.2, (1, .93, .82), (-1, -.8, 1.7), 3), (3., (.5, .72, 1), (1., 1.35, .75), 5)), .55)
            for c, (p, st, m, k) in enumerate(part): grp(lambda: draw(p, st, m, k), Matrix.Translation(Vector(W3((c + .5) * CW, FY, 0)) + view * ((c % 4) * 6 - 9)) @ Matrix.Rotation(math.radians(DIRS[r]), 4, 'Z') @ Matrix.Scale(K_, 4))
            W, Hh = len(part) * CW, CH; cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; cam.clip_end = 400; co.rotation_euler = (pi / 2 - EL, 0, 0); co.location = Vector(W3(W / 2, Hh / 2, 0)) + view * 120
            r_ = sc.render; r_.resolution_x, r_.resolution_y = len(part) * w_, h_; cam.ortho_scale = max(W, Hh); r_.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 3; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .06; r_.threads_mode = 'FIXED'; r_.threads = threads; r_.film_transparent = True; sc.view_settings.view_transform = 'Standard'; r_.image_settings.file_format = 'PNG'; r_.image_settings.color_mode = 'RGBA'; r_.filepath = path + '.part.png'; bpy.ops.render.render(write_still=True)
            im = Image.open(r_.filepath).convert('RGBA')
            for c in range(len(part)): full.paste(im.crop((c * w_, 0, (c + 1) * w_, h_)), (round((c0 + c) * CW * PPT), round(ri * CH * PPT)))
        print('row', r, round(time.time() - t0), 's', flush=True)
    full.save(path); print('photographed', path, flush=True)
YAW, UP = math.radians(-52), math.radians(27)      # the portraits: from a little above
def flat(v, r): c, s = cos(math.radians(DIRS[r])), sin(math.radians(DIRS[r])); v = np.asarray(v, float) * K_; x, y, z = v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]; return x, -(z * CE + y * SE), -y * CE + z * SE
def holds(st, mode, k, big=None):
    q = joints(st, mode, k); out = []; R_, L_ = q['arm'][0][2], q['arm'][1][2]; mid0 = q['body']((0, 0, .7)); pr = flat if big is None else (lambda v, r: big_(np.asarray(v, float)))
    for r in range(5) if big is None else (big,):
        row = []
        for hand, d in (((L_, q['d']),) if st == 'bow' else ((R_, q['d']),) + (((L_, q['d2']),) if q['d2'] is not None else ())):
            d = nrm(d); e = q['e'] * (-1 if hand is L_ and st == 'dual' else 1); x, y, _ = pr(hand, r); z_ = K_ if big is None else 1.; dx, dy, _ = [v / z_ for v in pr(d, r)]; ex, ey, _ = [v / z_ for v in pr(e, r)]; ln = math.hypot(dx, dy); f = pr(hand + d * .2, r)[2] - pr(mid0, r)[2]; cr = (dx * ey - dy * ex) / max(ln, .2)
            row.append([round(x, 3), round(y, 3), round(math.atan2(dy, dx), 3), round(max(.55, ln), 3), round(max(.55, abs(cr)) * (1 if cr > 0 else -1), 2) if st == 'bow' else (1 if cr >= 0 else -1), int(f > -.04)])
        out.append(row + ([round(q['t'], 2)] if st == 'bow' else []) if not q['gone'] else 0)
    return out
def seen(cells, path, w=1.9, h=1.75, ax=.95, ay=1.12, n=9):      # as the game puts it together: for looking at
    A_ = {}; o = Image.new('RGBA', (round(n * w * PPT), round(-(-len(cells) // n) * h * PPT)), (34, 66, 56, 255)); full = Image.open(path).convert('RGBA')
    for i, (im, st, m, k, r, wn) in enumerate(cells):
        A_.setdefault(st, arms(st)); q = Image.new('RGBA', im.size); hold = holds(st, m, k)[r]; X0, Y0 = CW / 2 * PPT, FY * PPT; b = bob(k) * CE * K_ if m == 'run' else 0; I, ox, oy = A_[st][wn]
        def lay(hd, front):
            if bool(hd[5]) != front: return
            x, y, a, ln, side = X0 + hd[0] * PPT, Y0 + (hd[1] - b) * PPT, hd[2], hd[3], hd[4]; c_, s_ = cos(a), sin(a); Q = np.linalg.inv(np.array([[c_ * ln, -s_ * side], [s_ * ln, c_ * side]])); t = np.array([ox, oy]) - Q @ np.array([x, y]); q.alpha_composite(I.transform(q.size, Image.AFFINE, (Q[0, 0], Q[0, 1], t[0], Q[1, 0], Q[1, 1], t[1]), Image.BICUBIC))
        H2 = [] if not hold else hold[:1] if st == 'bow' else hold; [lay(h_, False) for h_ in H2]; q.alpha_composite(outline(im)); [lay(h_, True) for h_ in H2]
        c = q.crop((round(X0 - ax * PPT), round(Y0 - ay * PPT), round(X0 - ax * PPT) + round(w * PPT), round(Y0 - ay * PPT) + round(h * PPT))); o.alpha_composite(c, (round(i % n * w * PPT), round(i // n * h * PPT)))
    return o
if __name__ == '__main__':
    if ARGV[:1] == ['trial']:
        L = [('A', 'pole', 'idle', 0), ('A', 'pole', 'run', .08), ('A', 'pole', 'run', .33), ('A', 'pole', 'strike', 2 / 9), ('A', 'pole', 'strike', 4 / 9), ('A', 'heavy', 'strike', 3 / 9), ('A', 'heavy', 'strike', 6 / 9), ('A', 'dual', 'run', .58), ('A', 'bow', 'strike', 3 / 9)]; W_ = dict(pole='scythe', heavy='hammer', dual='daggers', bow='starbow'); p = os.path.join(WORK_, 'scout.png'); R_ = [int(v) for v in ARGV[2]] if len(ARGV) > 2 else range(5); shoot(L, p, 10, R_); im = Image.open(p).convert('RGBA'); cells = []
        for ri, r in enumerate(R_):
            for c, (_, st, m, k) in enumerate(L): cells.append((im.crop((round(c * CW * PPT), round(ri * CH * PPT), round((c + 1) * CW * PPT), round((ri + 1) * CH * PPT))), st, m, k, r, W_[st]))
        seen(cells, p).save(ARGV[1])
    elif ARGV[:1] == ['portrait']:
        for n in ARGV[1:] or SETS: BI, BF = icos(4); portrait(n, 'idle'); portrait(n, 'card')
    elif ARGV[:1] == ['base']: shoot([('L', 'pole', m, k) for p, m, k in COLS if p == 'L'] + [('F', 'pole', m, k) for p, m, k in COLS if p == 'F'] + [('H', 'pole', 'fist', 0)], os.path.join(WORK_, 's_base.png'), threads=2)
    else:
        for n in (ARGV[1:] if ARGV[:1] == ['pack'] else ARGV) or SETS:
            if ARGV[:1] != ['pack']: shoot([(p, n, m, k) for p, m, k in COLS if p == 'U'], os.path.join(WORK_, 's_%s.png' % n), threads=2)
            else:              # the legs and the falling from the one, the upper body from the other
                A_ = Image.open(os.path.join(WORK_, 's_base.png')).convert('RGBA'); B_ = Image.open(os.path.join(WORK_, 's_%s.png' % n)).convert('RGBA'); full = Image.new('RGBA', (round(len(COLS) * CW * PPT), round(5 * CH * PPT))); w_ = CW * PPT; i = {'A': 0, 'B': 0}
                for c, (p, m, k) in enumerate(COLS): t = 'B' if p == 'U' else 'A'; src = B_ if p == 'U' else A_; full.paste(src.crop((round(i[t] * w_), 0, round(i[t] * w_) + round(w_), src.height)), (round(c * w_), 0)); i[t] += 1
                P0 = PPT; PPT = 130; full = full.resize((round(len(COLS) * CW * PPT), round(5 * CH * PPT)), Image.LANCZOS); full.save(os.path.join(WORK_, 'k_' + n + '.png')); pack(n); PPT = P0      # a little smaller than photographed: sharp, and lighter for the phone
