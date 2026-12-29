"""The three great ones as figures with a body, after the player's paintings: python tools/great.py [trial <out.png> names... | names]. Needs VR_WORK.
   c_<name>.webp and cast.json: 5 rows, 8 moments of the walk, then the blows (stag, queen: 3; king: mouth opening 3, crouching, flying, landing). Then tools/pack.py."""
import os, sys, math, json
ARGS_ = sys.argv[1:]; sys.argv = ['x']; MINE5 = os.path.dirname(os.path.abspath(__file__)); _s = open(os.path.join(MINE5, 'troupe.py')).read().rsplit("\nif __name__ == '__main__':", 1)[0]; __file__ = os.path.join(MINE5, 'troupe.py'); exec(compile(_s, 'troupe.py', 'exec'))
gold = lambda: shiny('gold', '#e8a93a', .28, .06, None, .4)
def gemstone(name, col, e=1.2): return shiny(name, col, .08, e)
def leaf(p, d, L, w, m, up=(0, 0, 1)):      # a pointed leaf with a folded spine
    d = nrm(d); side = nrm(np.cross(d, up)); n = nrm(np.cross(side, d)); p = np.array(p, float); P = [p, p + d * L * .45 + side * w + n * w * .25, p + d * L, p + d * L * .45 - side * w + n * w * .25, p + d * L * .5]
    put(mesh('lf', np.array(P), [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], m, False))
def poly(pts, m):      # a flat shape of any outline, seen from both sides
    P = np.array(pts, float); c = P.mean(0); V_ = np.vstack([P, c]); n = len(P); put(mesh('pl', V_, [[i, (i + 1) % n, n] for i in range(n)], m, False))
def disc(c, ry, rz, m, R=None, thick=.02): ball(c, (thick, ry, rz), m, R)

# ---------- the Marsh King ----------
def king(k, mode='walk'):
    a = k * TAU; e = round(k * 6) if mode == 'atk' else 0; mouth = {1: .35, 2: .8, 3: 1.}.get(e, 0); crouch = {4: 1, 6: .75}.get(e, 0); fly = e == 5; walk = mode == 'walk'
    bob = (.06 * abs(sin(a)) if walk else 0) - .2 * crouch + (.65 if fly else 0); sq = 1 + .1 * crouch - (.08 if fly else 0); puff = .03 * sin(a) if walk else (.07 if e < 4 else 0); tilt = .07 * sin(a) if walk else 0
    R = rot(tilt, -.04); T = lambda x, y, z: tuple(R @ V(x, y, z) + [0, 0, bob])
    skin, dark, lime = mat('#637f2a', .75, .3, 'wet'), mat('#3f5a1c', .8, .25, 'wet'), mat('#86993a', .7, .3, 'wet'); belly = mat('#e0cf8a', .7, .3, 'skin'); wart = shiny('wart', '#a7b84a', .35); spot = G('#d8ff5a', 1.5); g = gold()
    ball(T(-.18, 0, .82), (.88, .95 * sq, .74 / sq), skin, R); ball(T(.16, 0, .62), (.74, .8 * sq, .58 / sq), belly, R); ball(T(.42, 0, .5), (.52 + puff, .62 + puff, .42 + puff), belly, R)
    r_ = np.random.default_rng(4)
    for i in range(130):
        t, u = r_.uniform(0, TAU), r_.uniform(-.55, .98); d = V(cos(t) * math.sqrt(1 - u * u), sin(t) * math.sqrt(1 - u * u), u); p = V(-.18, 0, .82) + d * V(.875, .945 * sq, .735 / sq)
        if d[0] < .45: ball(T(*p), r_.uniform(.025, .062) * (1 if i % 9 else 1.4), spot if i % 17 == 0 else wart if i % 3 else dark)
    hz = 1.4; ball(T(.34, 0, hz), (.6, .72 * sq, .4), skin, R); ball(T(.6, 0, hz - .03), (.4, .6, .24), lime, R)      # the head
    jaw = .42 * mouth
    if mouth:
        ball(T(.74, 0, hz - .15 - jaw * .5), (.24, .46, .07 + jaw * .52), shiny('maw', '#3a0c18', .5, 0, None, 0), R); ball(T(.72, 0, hz - .2 - jaw * .8), (.23, .34, .05 + jaw * .12), shiny('tongue', '#d0506a', .3), R)
        ball(T(.56, 0, hz - .2 - jaw), (.4, .56, .13), belly, R)
    else:
        ball(T(.52, 0, hz - .24), (.42, .58, .17), belly, R); line([T(.82 - .2 * (s / .6) ** 2, s, hz - .1 - .05 * (s / .55) ** 2 + .055 * (abs(s) > .46)) for s in np.linspace(-.56, .56, 15)], .022, .022, shiny('lip', '#2c3a10', .5, 0, None, 0))
    for s in (-1, 1):
        ball(T(.86, s * .11, hz + .09), (.03, .045, .028), dark)
        e_ = V(.55, s * .4, hz + .31); ball(T(*e_), (.21, .23, .19), skin, R); ball(T(e_[0] + .1, e_[1] + s * .025, e_[2] + .02), (.165, .19, .175), gemstone('toadeye', '#f0a018', .8), R)
        ball(T(e_[0] + .262, e_[1] + s * .04, e_[2] + .02), (.016, .115, .04), shiny('slit', '#1a0d05', .1, 0, None, 0), R); ball(T(e_[0] + .27, e_[1] + s * .09, e_[2] + .09), .034, G('#ffffff', 2.4)); ball(T(e_[0] - .0, e_[1] + s * .02, e_[2] + .2), (.17, .2, .05), lime, R @ rot(0, -.25))
    # the crown with its water lilies and reeds
    cz = hz + .47; cx = .22; rc = .34
    ring = [V(cx + cos(t) * rc * .85, sin(t) * rc, cz) for t in np.linspace(0, TAU, 37)]; [(lim(T(*ring[i]), T(*ring[i + 1]), .055, .055, g), lim(T(*(ring[i] + [0, 0, .11])), T(*(ring[i + 1] + [0, 0, .11])), .035, .035, g)) for i in range(36)]
    for i in range(36): lim(T(*ring[i]), T(*(ring[i] + [0, 0, .11])), .04, .04, g)
    for j in range(8):
        t = j * TAU / 8; b = V(cx + cos(t) * rc * .85, sin(t) * rc, cz + .1); tip = b + V(cos(t) * .09, sin(t) * .1, .42 if j == 0 else .3 if j % 2 == 0 else .2); side = V(-sin(t), cos(t), 0) * .1
        poly([T(*(b - side)), T(*(tip)), T(*(b + side))], g); ball(T(*tip), .035, g); ball(T(*(b + V(cos(t) * .03, sin(t) * .03, -.05))), .042, gemstone('topaz', '#ffcf3a', .9))
    petal, petal2 = shiny('lily', '#f5a8c8', .5, .25, '#ff9ac0'), shiny('lily2', '#ffd8e6', .5, .25)
    for s in (-1, 1):
        c_ = V(cx + .16, s * .32, cz + .14)
        for j in range(7): t = j * TAU / 7; leaf(T(*c_), (cos(t), sin(t), .55), .16, .055, petal if j % 2 else petal2)
        ball(T(*(c_ + [0, 0, .06])), .045, gemstone('pollen', '#ffd83a', 1.))
        for j in range(3): b = V(cx - .2, s * (.14 + j * .12), cz + .08); top = b + V(-.06, s * .05 * j, .34 + .06 * ((j + 1) % 2) + .02 * sin(a + j)); line([T(*b), T(*top)], .012, .01, mat('#5a7a22', .8, .2)); lim(T(*(top + [0, 0, -.02])), T(*(top + [0, 0, .11])), .032, .028, mat('#7a3c14', .8, .2, 'leather')); leaf(T(*b), (-.3, s * (.3 + j * .2), 1), .4, .035, mat('#6a9a2a', .7, .3))
    # a cape of ferns and moss down the back
    greens = [mat(c, .75, .25, 'moss') for c in ('#4e8a2a', '#6aa834', '#8a8a2a', '#3a6a2a')]; r_ = np.random.default_rng(9)
    for i in range(170):
        t = r_.uniform(1.15, TAU - 1.15); u = r_.uniform(.12, .86); d = V(cos(t) * math.sqrt(1 - u * u), sin(t) * math.sqrt(1 - u * u), u); p = V(-.18, 0, .82) + d * V(.9, .97 * sq, .75 / sq)
        leaf(T(*p), (d[0] * .7 - .2, d[1] * .9, -.55 + .1 * sin(a + i)), r_.uniform(.2, .38), r_.uniform(.05, .09), greens[i % 4], d)
    # the chain with its medals
    chain = [V(.52 + .42 * (1 - (s / .72) ** 2), s, 1.18 - .42 * (1 - (s / .72) ** 2) - .02) for s in np.linspace(-.72, .72, 25)]; [lim(T(*chain[i]), T(*chain[i + 1]), .028, .028, g) for i in range(24)]; [ball(T(*p), .046, g) for p in chain[::2]]
    for i, r2 in ((12, .17), (5, .11), (19, .11)):
        p = chain[i] + V(.05, 0, -.03); Rm = R @ rot(0, -.35); ball(T(*p), (.04, r2, r2), g, Rm); [ball(T(*(p + V(.035, cos(t) * r2 * .55, sin(t) * r2 * .55))), (.02, r2 * .25, r2 * .25), shiny('gold2', '#ffcc55', .25, .15), Rm) for t in np.arange(6) * TAU / 6]; ball(T(*(p + V(.045, 0, 0))), r2 * .2, gemstone('topaz', '#ffcf3a', .9))
    for s in (-1, 1):      # legs, with toes and golden rings
        lift = max(0, cos(a) * s) * .12 if walk else 0; reach = sin(a) * s * .14 if walk else 0
        sh = V(.35, s * .68, .68 + bob * .6); el = V(.52 + reach * .5, s * .98, .36 + lift * .5 + bob * .4); f = V(.86 + reach, s * .84, .07 + lift + (.4 if fly else 0))
        lim(sh, el, .2, .16, skin); lim(el, f, .15, .1, skin); ball(f, (.15, .14, .07), skin)
        for j, dy in enumerate((-.62, -.2, .22, .66)):
            tp = f + V(.26 * cos(dy * .7), s * .02 + .26 * sin(dy), -.03); lim(f, tp, .06, .034, lime); ball(tp, .048, lime)
            if j in (1, 2): mid = (f + tp) / 2; lim(mid - (tp - f) * .08, mid + (tp - f) * .08, .06, .058, g)
        hip = V(-.42, s * .76, .62 + bob * .7); kn = V(-.02 - reach * .4, s * 1.16, .5 + bob * .6 - (0 if not fly else .2)); heel = V(-.34 - reach - (.6 if fly else 0), s * 1.0, .12 + (.3 if fly else 0))
        ball(hip, (.34, .24, .3), skin); lim(hip, kn, .2, .15, skin); lim(kn, heel, .14, .09, skin)
        for dy in (-.5, 0, .5): tp = heel + V(.34 * cos(dy), s * .34 * sin(dy) + s * .05, -.07); lim(heel, tp, .055, .03, lime); ball(tp, .044, lime)
        r_ = np.random.default_rng(20 + s)
        for i in range(14): t = r_.uniform(0, 1); p = sh * (1 - t) + el * t + r_.normal(0, .09, 3); ball(p, r_.uniform(.022, .045), wart if i % 5 else spot)

# ---------- Old Antler ----------
def stag(k, mode='walk'):
    a = k * TAU; atk = k if mode == 'atk' else 0; walk = mode == 'walk'; bob = .035 * abs(sin(a)) if walk else 0; lower = sin(min(1, atk) * pi) * .55 + atk * .1
    coat, coat2, plum = mat('#1d6a72', .6, .35, 'fur'), mat('#15505e', .7, .3, 'fur'), mat('#43307a', .7, .3, 'fur'); g = gold(); hoof = shiny('hoof', '#d9a23a', .3, .05); cyan = G('#aef8ff', 3.)
    leaves = [mat(c, .65, .35, 'moss') for c in ('#1f8a86', '#2aa0a8', '#5b3fa0', '#7a4ab8', '#1d6a7a')]
    B = V(0, 0, bob)
    ball(V(.22, 0, 1.3) + B, (.46, .38, .43), coat); ball(V(-.42, 0, 1.32) + B, (.5, .36, .4), coat); lim(V(.2, 0, 1.3) + B, V(-.42, 0, 1.32) + B, .37, .35, coat); ball(V(-.45, 0, 1.2) + B, (.4, .34, .3), plum)
    for i, (x, fwd) in enumerate(((.46, 1), (-.62, 0))):
        for s in (-1, 1):
            ph = a + (0 if (s > 0) == (i == 0) else pi); sw = sin(ph) * .26 if walk else 0; up = max(0, cos(ph)) * .2 if walk else 0
            if mode == 'atk' and fwd and s > 0: up = .3 * sin(atk * pi)
            top = V(x, s * .24, 1.2) + B; kn = V(x + sw * .5 + (.02 if fwd else -.14), s * .25, .66 + up * .6); foot = V(x + sw + (.02 if fwd else -.04), s * .26, .09 + up)
            lim(top, kn, .17 if not fwd else .14, .075, coat); ball(kn, .082, coat2); lim(kn, foot + V(0, 0, .06), .066, .055, plum if not fwd else coat2); lat([(.001, -.09), (.095, -.09), (.072, .01), (.05, .06)], hoof, foot, n=16); ball(foot + V(0, 0, .1), .068, mat('#2ab0b8', .6, .3, 'fur'))
    for s in (-1, 1):      # golden scrolls on the flanks
        for cx, cz, r0, turn in ((-.5, 1.36, .2, 1), (-.12, 1.2, .14, -1), (.2, 1.38, .13, 1), (-.7, 1.18, .1, -1)):
            P = []
            for i in range(20): u = i / 19; t = u * 4.6 * turn + 1; rr = r0 * (1 - u * .75); x, z = cx + cos(t) * rr, cz + sin(t) * rr; half = .365 if x > -.2 else .35; y = half * math.sqrt(max(.1, 1 - ((z - 1.31) / .43) ** 2)); P.append(V(x, s * (y + .012), z) + B)
            line(P, .022, .006, g)
    leaf(V(-.9, 0, 1.45) + B, (-1, 0, .4 + .15 * sin(a * 2)), .35, .1, leaves[2]); leaf(V(-.9, 0, 1.4) + B, (-1, .3, .1), .28, .08, leaves[0])
    nk = V(.5, 0, 1.55) + B; hd = V(.98 + .12 * lower, 0, 2.18 - lower * .95) + B; lim(nk, hd, .24, .15, coat); lim(V(.42, 0, 1.3) + B, nk, .3, .24, coat)
    r_ = np.random.default_rng(12)
    for i in range(190):      # the mane of leaves
        u = r_.uniform(0, 1) ** 1.2; t = r_.uniform(0, TAU); ax_ = V(.42, 0, 1.25) * (1 - u) + (hd - B) * u * .82 + V(.0, 0, .0) * u + B; d = V(cos(t), sin(t), 0); d = V(d[0] * .5 + .5 * (d[0] > 0), d[1], -.1); p = ax_ + V(cos(t) * (.3 - .15 * u), sin(t) * (.33 - .17 * u), r_.uniform(-.06, .06))
        leaf(p, (d[0] * .55, d[1] * .75, -.85), r_.uniform(.17, .3), r_.uniform(.055, .085), leaves[i % 5], nrm(d + V(0, 0, .5)))
    bz = hd + V(.06, 0, -.16); br = [V(bz[0] + .04 * sin(i), .012 * (-1) ** i + .03 * sin(a + i * .5), bz[2] - i * .095) + V(.02 * i, 0, 0) for i in range(8)]; [ball(br[i], .085 - i * .006, mat('#2a9a94' if i % 2 else '#5b3fa0', .6, .3, 'fur')) for i in range(7)]; lat([(.052, 0), (.06, .03), (.052, .07)], g, br[6] - V(0, 0, .06)); ball(br[7] - V(0, 0, .03), (.035, .035, .07), mat('#2a9a94', .6, .3, 'fur'))
    pit = -.1 + lower * .9; Rh = rot(0, pit); H_ = lambda *p: hd + Rh @ (V(*p) * 1.3)
    ball(H_(0, 0, 0), (.27, .26, .26), coat, Rh); lim(H_(.05, 0, -.01), H_(.36, 0, -.09), .195, .125, coat); ball(H_(.4, 0, -.09), (.11, .123, .11), coat2, Rh); ball(H_(.47, 0, -.07), (.052, .09, .058), shiny('nose', '#140f22', .2, 0, None, .6), Rh)
    for s in (-1, 1):
        ball(H_(.19, s * .135, .055), (.045, .08, .055), cyan, Rh @ rot(s * .5)); line([H_(.17, s * .1, .11), H_(.22, s * .15, .1), H_(.15, s * .2, .07)], .018, .012, plum)
        ear = [H_(-.08, s * .16, .12), H_(-.14, s * .34, .24), H_(-.12, s * .48, .25), H_(-.02, s * .34, .12)]; poly(ear, coat2); poly([H_(-.07, s * .2, .135), H_(-.12, s * .34, .22), H_(-.11, s * .42, .22), H_(-.04, s * .32, .135)], mat('#7a4ab8', .7, .3))
        for j in range(4): leaf(H_(.02 - .05 * j, s * (.02 + .035 * j), .19), (-.6 - .1 * j, s * .2 * j, .6), .2, .05, leaves[(j + 2) % 5])
    poly([H_(.2, 0, .2), H_(.235, -.05, .12), H_(.25, 0, .05), H_(.235, .05, .12)], g)
    am, am2 = shiny('antler', '#4a5aa0', .35, .12, '#5a6ad0', .5), shiny('antler2', '#7a5ab8', .35, .15, '#8a60c8', .5); tipm = shiny('antip', '#f0cc7a', .3, .3)
    for s in (-1, 1):
        base = [V(-.02, s * .1, .16), V(-.08, s * .28, .42), V(-.1, s * .55, .62), V(-.06, s * .74, .92), V(.04, s * .72, 1.24), V(.12, s * .56, 1.46)]; P = [H_(*(p * V(1, 1.05, 1.02))) for p in base]
        line(P[:4], .115, .08, am); line(P[3:], .08, .036, am2); line([P[-1], P[-1] + V(.03, -s * .09, .15)], .025, .006, tipm)
        for i, d, L in ((1, (.55, .0, .72), .42), (2, (.45, -.1, .75), .46), (3, (-.1, .55, .75), .42), (4, (.1, -.5, .6), .3), (3, (.5, -.45, .55), .36)):
            d = nrm(V(d[0], s * d[1], d[2])); m1 = P[i] + d * L * .55 + V(.04, 0, 0); m2 = P[i] + d * L * .9 + V(.02, -s * .02, .08); line([P[i], m1, m2], .07, .028, am2); line([m2, m2 + nrm(d + V(0, 0, 1.2)) * .14], .02, .005, tipm)
        line([P[0] + V(.06, 0, 0), P[2] + V(.075, 0, 0), P[4] + V(.06, 0, 0)], .012, .012, g)
        for i, L, big in ((2, .5, 1), (3, .36, 1), (4, .24, 0), (1, .28, 0)):
            sway = .05 * sin(a + i + s); top = P[i]; bot = top + V(sway, sway * s, -L); line([top, (top + bot) / 2 + V(.02, 0, 0), bot], .008, .008, mat('#2a7a78', .7, .3))
            if big: lat([(.001, -.17), (.05, -.15), (.085, -.09), (.075, -.02), (.035, .01)], gemstone('lantern', '#ffd27a', 2.2), bot, n=16); lat([(.04, .0), (.05, .02), (.012, .055)], g, bot, n=16); lat([(.04, -.19), (.055, -.165), (.04, -.15)], g, bot, n=16); [line([bot + V(cos(t) * .045, sin(t) * .045, 0), bot + V(cos(t) * .09, sin(t) * .09, -.085), bot + V(cos(t) * .045, sin(t) * .045, -.165)], .009, .009, g) for t in np.arange(4) * TAU / 4]
            else: shard(bot, (0, 0, -1), .12, .038, gemstone('drop', '#8fe8ff', 1.2))

# ---------- the Eclipse queen ----------
def queen(k, mode='walk'):
    a = k * TAU; atk = k if mode == 'atk' else 0; z0 = .3 + .06 * sin(a) + .12 * sin(atk * pi); B = V(0, 0, z0); g = gold()
    teal, teal2, plum, plum2 = mat('#17727e', .55, .35, 'silk'), mat('#0f5662', .6, .3, 'silk'), mat('#4a2178', .55, .35, 'silk'), mat('#6a34a8', .55, .35, 'silk'); skin = mat('#8a80b8', .6, .3, 'skin')
    w1, w2, w3, edge = shiny('wing1', '#3a1e6a', .55, .1), shiny('wing2', '#6a2a8a', .55, .1), shiny('wing3', '#1a6a80', .55, .1), shiny('wingrim', '#e8cf8a', .5, .12); void_ = shiny('void', '#0a0512', .8, 0, None, 0); glow_ = G('#ffd86a', 2.4); star = G('#fff2c0', 2.6)
    for s in (-1, 1):      # four wings; each opens and closes about its root
        fl = .42 + .13 * sin(a) - .25 * sin(atk * pi)
        def W(u, z, off=0., fl=fl, s=s): return V(-.2 - sin(fl) * u + off, s * cos(fl) * u, z + z0 + sin(a) * u * .06 + atk * u * .12)
        up = [(.06, 1.55), (.2, 2.08), (.55, 2.55), (1.0, 2.83), (1.55, 2.88), (1.73, 2.64), (1.6, 2.3), (1.42, 1.96), (1.22, 1.64), (.82, 1.48), (.4, 1.42)]
        lo = [(.08, 1.42), (.55, 1.46), (1.05, 1.5), (1.36, 1.22), (1.32, .86), (1.12, .6), (1.22, .28), (1.38, .12), (1.2, .0), (.98, .18), (.82, .48), (.48, .5), (.2, .86)]
        for out, inner_m, mm, depth in ((up, w3, w1, 0.), (lo, w2, w1, -.02)):
            P = [W(u, z, depth) for u, z in out]; poly(P, mm); c = np.mean([(u, z) for u, z in out], 0); inn = [W(c[0] + (u - c[0]) * .66, c[1] + (z - c[1]) * .66, depth + .012) for u, z in out]; poly(inn, inner_m); poly([W(c[0] + (u - c[0]) * .66, c[1] + (z - c[1]) * .66, depth - .012) for u, z in out], inner_m)
            [lim(P[i], P[(i + 1) % len(P)], .04, .04, edge) for i in range(len(P))]
            for j in range(1, len(out) - 1, 1): line([W(.1, c[1], depth + .016), W(out[j][0] * .9 + .03, out[j][1] * .9 + c[1] * .1, depth + .016)], .012, .004, edge)
        for u, z, r, rays in ((1.12, 2.28, .25, 14), (.88, .98, .19, 0)):      # the eclipses on the wings
            for off in (.04, -.04):
                c_ = W(u, z, off); face = rot(0, 0, s * fl); ring = [c_ + face @ V(0, cos(t) * r, sin(t) * r) for t in np.linspace(0, TAU, 27)]; disc(c_, r * .92, r * .92, void_, face); [lim(ring[i], ring[i + 1], .034, .034, glow_) for i in range(26)]
                [lim(c_ + face @ V(0, cos(t) * r * 1.16, sin(t) * r * 1.16), c_ + face @ V(0, cos(t) * r * (1.42 if i % 2 else 1.62), sin(t) * r * (1.42 if i % 2 else 1.62)), .022, .004, glow_) for i, t in enumerate(np.arange(rays) * TAU / max(1, rays))] if rays else None
        for u, z in ((1.45, 2.66), (.55, 2.35), (1.2, 1.78), (1.05, .42)):
            for off in (.035, -.035): ball(W(u, z, off), .032, star); [lim(W(u, z, off), W(u + du, z + dz, off), .012, .002, star) for du, dz in ((.08, 0), (-.08, 0), (0, .08), (0, -.08))]
        for off in (.035, -.035): P = [W(1.42 - .13 * cos(t), 2.5 + .13 * sin(t), off) for t in np.linspace(.7, TAU - .7, 14)]; [lim(P[i], P[i + 1], .008 + .025 * sin(pi * i / 13), .008 + .025 * sin(pi * (i + 1) / 13), glow_) for i in range(13)]
    # the gown, open in front, with golden edges
    robe([(.62, .2), (.52, .42), (.36, .75), (.23, 1.05), (.165, 1.28)], plum, (0, 0, z0), None, 10, .08, a)
    for s in (-1, 1):
        panel = [V(.17, s * .07, 1.28), V(.31, s * .25, 1.05), V(.47, s * .4, .7), V(.58, s * .52, .26), V(.66, s * .18, .34), V(.46, s * .05, .82)]; poly([p + B for p in panel], teal); [lim(panel[i] + B, panel[(i + 1) % 6] + B, .026, .026, g) for i in range(6)]
        for cx, cz, r0 in ((.5, .66, .09), (.56, .42, .07)): line([V(cx + .03 + (cz - z) * .25, s * (.24 + cos(t) * r0 * (1 - i / 18)), z) + B for i, t in enumerate(np.linspace(0, 4.4, 14)) for z in [cz + sin(t) * r0 * (1 - i / 18)]], .016, .005, g)
        lim(V(.02, s * .09, .7) + B, V(.08 + .03 * sin(a) * s, s * .1, .14) + B, .075, .055, teal2); ball(V(.13 + .03 * sin(a) * s, s * .1, .08) + B, (.13, .065, .06), plum2); lat([(.06, 0), (.07, .03), (.058, .06)], g, V(.07, s * .1, .2) + B)
    mid = [V(.21, -.07, 1.25), V(.21, .07, 1.25), V(.46, .1, .86), V(.6, .0, .34), V(.46, -.1, .86)]; poly([p + B for p in mid], plum2); [lim(mid[i] + B, mid[(i + 1) % 5] + B, .02, .02, g) for i in range(5)]; line([V(.3, 0, 1.13) + B, V(.47, 0, .87) + B, V(.56, 0, .56) + B], .016, .01, g); ball(V(.5, 0, .76) + B, (.03, .045, .06), gemstone('amethyst', '#b44aff', 1.6))
    lat([(.165, 1.25), (.145, 1.38), (.2, 1.55), (.215, 1.66), (.15, 1.78), (.07, 1.82)], teal, B, (1, 1.1, 1)); lat([(.175, 1.27), (.185, 1.3), (.165, 1.34)], g, B)
    for s in (-1, 1):
        line([V(.17, s * .03, 1.34) + B, V(.23, s * .14, 1.55) + B, V(.17, s * .2, 1.74) + B], .018, .012, g)
        ball(V(0, s * .26, 1.72) + B, (.13, .12, .09), teal2); [leaf(V(.02, s * .3, 1.75) + B, (dx, s, .15), .24, .06, g) for dx in (.35, -.25)]
    ball(V(.03, 0, 1.9) + B, (.2, .27, .15), mat('#8a52c8', .9, .1, 'fur')); tufts(V(.04, 0, 1.9) + B, (.2, .28, .16), mat('#a26ae0', .9, .1, 'fur'), 260, 6, .12, (0, 0, -1), None, .018)
    hd = V(.09, 0, 2.18) + B; ball(hd, (.185, .2, .2), skin); ball(hd + V(.12, 0, -.075), (.09, .085, .07), skin)
    for s in (-1, 1):
        ball(hd + V(.162, s * .083, .01), (.028, .06, .048), gemstone('qeye', '#d8a0ff', 2.6), rot(s * -.32)); ball(hd + V(.19, s * .08, .02), .016, G('#ffffff', 4)); line([hd + V(.17, s * .035, .07), hd + V(.165, s * .1, .095), hd + V(.11, s * .165, .075)], .014, .006, plum)
        poly([hd + V(-.02, s * .16, .06), hd + V(-.08, s * .38, .26), hd + V(-.05, s * .2, .2)], mat('#6a40a0', .7, .2, 'fur'))
        sh_ = hd + V(-.02, s * .07, .2); tip = hd + V(-.1, s * .34, .75 + .03 * sin(a + s)); c1 = hd + V(-.02, s * .1, .55); P = [sh_ * (1 - t) ** 2 + c1 * 2 * t * (1 - t) + tip * t * t for t in np.linspace(0, 1, 11)]; feather = shiny('plume', '#e8c070', .6, .1); line(P, .016, .006, g)
        for i in range(1, 10):
            d = nrm(P[i + 1] - P[i - 1]); o = nrm(np.cross(d, V(1, 0, 0))); L = .17 * sin(i / 10 * pi) ** .6 + .03; leaf(P[i], o + d * .9, L, .028, feather, (1, 0, 0)); leaf(P[i], -o + d * .9, L * .8, .025, feather, (1, 0, 0))
    ring = [hd + V(cos(t) * .15, sin(t) * .165, .14) for t in np.linspace(0, TAU, 21)]; [lim(ring[i], ring[i + 1], .026, .026, g) for i in range(20)]
    for dy, h_ in ((0, .24), (-.09, .16), (.09, .16), (-.155, .1), (.155, .1)): x_ = .15 * math.sqrt(max(0, 1 - (dy / .165) ** 2)); poly([hd + V(x_, dy - .035, .15), hd + V(x_ + .015, dy, .15 + h_), hd + V(x_, dy + .035, .15)], g)
    ball(hd + V(.17, 0, .17), (.018, .03, .042), gemstone('amethyst', '#b44aff', 1.6))
    # arms, and the staff with the crescent and the pearl
    raise_ = sin(atk * pi) * .55 + atk * .12
    sh = V(0, -.25, 1.7) + B; el = V(.14, -.5, 1.43 + raise_ * .5) + B; ha = V(.36, -.56, 1.4 + raise_ + .04 * sin(a)) + B      # her right hand holds the staff
    lim(sh, el, .065, .05, teal); lim(el, ha, .06, .045, teal2); lat([(.052, 0), (.064, .03), (.05, .07)], g, (el + ha) / 2 - V(0, 0, .035)); ball(ha, .058, plum2)
    bot = V(.4, -.58, .12 + raise_) + B; top = V(.33, -.55, 2.5 + raise_) + B; lim(bot, top, .022, .024, g); shard(bot, (0, 0, -1), .14, .04, g)
    for j in range(2): line([top + V(cos(t + j * pi) * .06 * (1 - i / 14), sin(t + j * pi) * .06 * (1 - i / 14), -.3 + i * .025) for i, t in enumerate(np.linspace(0, 5.5, 14))], .014, .012, g)
    cc = top + V(0, 0, .22); P = [cc + V(0, cos(t) * .21, sin(t) * .21) for t in np.linspace(1.9, TAU + .9, 20)]; [lim(P[i], P[i + 1], .01 + .045 * sin(pi * i / 19), .01 + .045 * sin(pi * (i + 1) / 19), g) for i in range(19)]; ball(cc + V(0, .03, .03), .085 + .03 * sin(atk * pi), gemstone('pearl', '#fff0d8', .9 + 2.5 * sin(atk * pi)))
    sh = V(0, .25, 1.7) + B; el = V(.08, .48, 1.45 + raise_ * .7) + B; ha = V(.27, .6, 1.28 + raise_ * 1.3 - .03 * sin(a)) + B; lim(sh, el, .065, .05, teal); lim(el, ha, .06, .042, teal2); ball(ha, .05, plum2); [lim(ha, ha + V(.06, dy, -.08 + raise_ * .2), .018, .008, plum2) for dy in (-.04, 0, .045)]

BI, BF = icos(3)      # thousands of small rounded parts: finer ones do not fit into the memory, and nobody sees the difference
# name: maker, width, height of a picture, the feet, pixels a tile, blows
GREAT = {'king': (king, 3.8, 3.7, 2.75, 104, 6), 'stag': (stag, 3.8, 5.0, 4.05, 100, 3), 'queen': (queen, 4.6, 4.9, 4.0, 96, 3)}
if __name__ == '__main__':
    if ARGS_[:1] == ['trial']:
        for n in ARGS_[2:] or list(GREAT):
            fn, cw, ch, fy, ppt, ex = GREAT[n]; outline(photo([(fn, .1, r) for r in (0, 1, 2, 4)], cw, ch, fy, 100, 4, os.path.join(WORK_, 't_%s.png' % n), 10)).save(ARGS_[1] + '_' + n + '.png')
    else:
        for n in ARGS_ or GREAT:
            fn, cw, ch, fy, ppt, ex = GREAT[n]; cols = 8 + ex; show = 86 if n == 'stag' else ppt      # on screen: the stag a little larger
            import gc; full = None      # one direction after the other: all of them in one scene do not fit into the memory
            for r in range(5):
                cells = [(fn if c < 8 else (lambda k, f=fn: f(k, 'atk')), c / 8 if c < 8 else (c - 7) / ex, r) for c in range(cols)]
                row = photo(cells, cw, ch, fy, ppt, cols, os.path.join(WORK_, 'c_%s_row.png' % n), 14); full = full or Image.new('RGBA', (row.width, round(5 * ch * ppt))); full.paste(row, (0, round(r * ch * ppt))); gc.collect(); print('row', n, r, flush=True)
            im = outline(full)
            im.save(os.path.join(OUTD, 'c_%s.webp' % n), quality=92, method=5); p = os.path.join(OUTD, '..', 'cast.json'); d = json.load(open(p)); d[n] = dict(cols=cols, walk=8, w=cw, h=ch, fy=fy, ppt=show, rows=5); json.dump(d, open(p, 'w'), sort_keys=True); print('figure', n, im.size, flush=True)
