"""The creatures of the Drowned Temple: python tools/temple_cast.py <scratch folder> [names]. Photographs them as cast.py does and packs every frame into src/art/temple_foes.webp + src/temple_foes.json (same shape as sheets.json 'cast'). Needs bpy scipy pillow and VR_WORK as for cast.py."""
import os, sys, math, json
TC_DIR = os.path.dirname(os.path.abspath(__file__)); WORKD = sys.argv[1]; WANT = sys.argv[2:]; _me = os.path.join(TC_DIR, 'cast.py'); sys.argv = sys.argv[:1]; __file__ = _me
exec(compile(open(_me).read().split("\nif __name__ == '__main__':")[0], 'cast.py', 'exec'))
OUTD = os.path.join(WORKD, 'art'); PETAL, PETAL2 = '#e0569a', '#ff9ac0'
def vine(k, mode, n):       # a creeping bulb of leaves on thick tendrils, a coral bloom on its head
    a = k * TAU; bob = .045 * abs(math.sin(a)); body, leaf = M('#2f7a5a', .8, .3, 8, 'moss'), M('#6fae4a', .8, .2, 14, 'moss')
    for i in range(5):
        t = i * TAU / 5 + .6; q = math.sin(a + i * 2.4); p0 = (math.cos(t) * .16, math.sin(t) * .16, .2); p1 = (math.cos(t) * .34 + q * .06, math.sin(t) * .34, .13 + max(0, q) * .09); p2 = (math.cos(t) * .46 + q * .1, math.sin(t) * .46, .045 + max(0, q) * .05); line([p0, p1, p2], .085, .045, body); ball(p2, (.07, .06, .045), body)
    ball((0, 0, .36 + bob), (.27, .26, .25), body)
    for i in range(9): t = i * TAU / 9 + .2; R = rot(0, .3 + .08 * math.sin(a + i), t); ball((math.cos(t) * .17 - .09, math.sin(t) * .2, .56 + bob), (.16, .09, .028), leaf, R)
    for i in range(6): t = i * TAU / 6 + .5; R = rot(0, -.35 + .08 * math.sin(a * 2), t); ball((math.cos(t) * .11 - .11, math.sin(t) * .11, .68 + bob), (.125, .078, .035), M(PETAL, .6, .3, 9, 'cap'), R)
    ball((-.11, 0, .69 + bob), (.09, .09, .075), M(PETAL2, .5, .4))
    [ball((.255, s * .095, .38 + bob), (.04, .06, .072), G('#e8ffb0', 1.7)) for s in (-1, 1)]
    ball((.265, 0, .25 + bob), (.02, .07, .022 if mode != 'atk' else .06), M(INK, .4, .4))
def guard(k, mode, n):      # a temple stone that got up: blocks, moss on the shoulders, one teal sign on its chest
    a = k * TAU; bob = .045 * abs(math.sin(a)); w = .06 * math.sin(a); m = M('#8f98a8', .95, .1, 5); dk_ = M('#6d7788', .95, .1, 5, 'stone'); g = M('#4f9a52', 1, .1, 14); gl = G('#7dffd8', 1.8); R = rot(w, .12); T = lambda p: tuple(R @ np.array(p) + [0, 0, bob])
    def block(c, r, mm, Rr=None): v = np.sign(BI) * np.abs(BI) ** .35 * np.array(r); tx = v; v = v @ Rr.T if Rr is not None else v; put(mesh('k', v + np.array(c), BF, mm, True, {'tx': tx + c[2]}))
    for s in (-1, 1): sw = math.sin(a) * s * .17; up = max(0, math.cos(a) * s) * .1; block((sw, s * .2, .14 + up), (.15, .13, .15), dk_)
    block(T((0, 0, .6)), (.29, .36, .3), m, R); block(T((.02, 0, .99)), (.22, .24, .17), m, R); block(T((.02, 0, 1.18)), (.25, .28, .05), dk_, R)
    for s in (-1, 1):
        sw = math.sin(a + (0 if s < 0 else math.pi)) * .13; block(T((-.02, s * .47, .8)), (.17, .15, .14), dk_, R); block(T((sw, s * .53, .48)), (.13, .12, .2), m, R); block(T((sw + .05, s * .53, .23)), (.15, .14, .11), dk_, R)
        for i in range(7): r_ = np.random.default_rng(i + 3 * (s > 0)); ball(T((-.05 + r_.uniform(-.1, .1), s * .47 + r_.uniform(-.09, .09), .94)), (.08, .08, .04), g)
    for s in (-1, 1): ball(T((.235, s * .1, 1.01)), (.02, .055, .028), gl)
    for j in range(12): t = j * TAU / 12; ball(T((.3, math.cos(t) * .13, .62 + math.sin(t) * .13)), .024, gl)
    ball(T((.3, 0, .62)), (.02, .045, .045), gl)
def monkey(k, mode, n):     # a little temple monkey on all fours, grey-blue with a pale face and a curled tail
    a = k * TAU; bob = .06 * abs(math.sin(a)); fur, dkf, face = M('#8a9ac0', .85, .2, 0, 'fur'), M('#5a6890', .85, .2, 0, 'fur'), M('#f4e6c8', .6, .2, 0, 'skin')
    for sx, ph in ((.17, 0), (-.19, math.pi * .8)):
        for s in (-1, 1): q = math.sin(a + ph + s * .3); up = max(0, math.cos(a + ph + s * .3)) * .12; p0 = (sx, s * .11, .34 + bob); p1 = (sx + q * .11, s * .15, .2 + up * .6); p2 = (sx + q * .22 + .02, s * .15, .045 + up); lim(p0, p1, .06, .048, fur); lim(p1, p2, .046, .036, dkf); ball((p2[0] + .025, p2[1], p2[2]), (.06, .045, .032), face)
    ball((-.05, 0, .4 + bob), (.24, .15, .16), fur); ball((.12, 0, .45 + bob), (.15, .14, .15), fur); h = (.27, 0, .66 + bob)
    ball(h, (.18, .19, .17), fur); ball((h[0] + .1, 0, h[2] - .015), (.1, .145, .12), face); ball((h[0] + .18, 0, h[2] - .06), (.06, .08, .05), face); ball((h[0] + .235, 0, h[2] - .045), (.018, .028, .018), M(INK, .3, .6))
    for s in (-1, 1): ball((h[0] - .01, s * .2, h[2] + .02), (.045, .075, .085), fur); ball((h[0] + .01, s * .21, h[2] + .02), (.03, .05, .055), face); ball((h[0] + .19, s * .058, h[2] + .025), (.022, .03, .036), M(INK, .3, .8)); ball((h[0] + .212, s * .052, h[2] + .04), .009, G('#ffffff', 1.3))
    tufts((h[0] - .02, 0, h[2] + .12), (.09, .09, .07), dkf, 24, 3, .09, (-.6, 0, .7)); lim((.0, -.16, .45 + bob), (.0, .16, .45 + bob), .03, .03, M('#b3262a', .8, .2, 0, 'cloth'))
    s_ = .05 * math.sin(a); line([(-.26, 0, .44 + bob), (-.46, s_, .5 + bob), (-.55, s_ * 2, .7 + bob), (-.45, s_ * 2.4, .86 + bob), (-.33, s_ * 2, .81 + bob), (-.36, s_ * 2, .72 + bob)], .055, .034, dkf)
def wisp(k, mode, n):       # a small spirit under a leaf hat, floating; soft see-through light, never a glare
    a = k * TAU; z = .52 + .06 * math.sin(a); skin = M('#bfe8f0', .5, .4, 0, 'skin'); robe([(.04, -.36), (.13, -.24), (.21, -.06), (.2, .08), (.12, .2), (.001, .22)], M('#7a9ae0', .7, .3, 0, 'silk'), (0, 0, z), rot(0, .18), 7, .2, a, rag=.06)
    ball((.04, 0, z + .14), (.19, .2, .17), skin); [ball((.225, s * .078, z + .14), (.028, .048, .064), M('#203048', .3, .8)) for s in (-1, 1)]
    for i in range(7): t = i * TAU / 7 + .3; R = rot(0, .38, t); ball((math.cos(t) * .12 - .09, math.sin(t) * .14, z + .34), (.14, .085, .03), M('#4f9a52', .8, .2, 14, 'moss'), R)
    ball((-.09, 0, z + .37), (.11, .11, .08), M('#6fae4a', .8, .2, 14, 'moss')); line([(.02, 0, z + .4), (-.04, 0, z + .5), (-.12, .03 * math.sin(a), z + .52)], .028, .016, M('#6a8a3a', .8, .2, 0, 'moss'))
    for s in (-1, 1): p = (.06 + .03 * math.sin(a + s), s * .25, z - .03 + .04 * math.sin(a + s)); ball(p, (.055, .05, .05), skin)
    ball((.22, 0, z - .08), (.035, .065, .065), G('#8fffe8', 1.35))
MINE_ = {'vine': (vine, 1.5, 1.5, 1.08, 112, 8, 'walk', 0), 'guard': (guard, 1.8, 1.9, 1.45, 112, 8, 'walk', 0), 'monkey': (monkey, 1.7, 1.6, 1.12, 112, 8, 'walk', 0), 'wisp': (wisp, 1.15, 1.5, 1.2, 112, 8, 'walk', 0)}
CAST.update(MINE_)
for n in MINE_:
    if not WANT or n in WANT: sheet(n)
# ---- every frame, trimmed, on one sheet ----
d = json.load(open(os.path.join(WORKD, 'cast.json'))); items, anch = [], {}
for n in MINE_:
    c = d[n]; im = Image.open(os.path.join(OUTD, 'c_%s.webp' % n)).convert('RGBA'); cw, ch = im.width / c['cols'], im.height / 5
    for r in range(5):
        for i in range(c['cols']): q = im.crop((round(i * cw), round(r * ch), round((i + 1) * cw), round((r + 1) * ch))); b = q.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox(); items.append(((n, r, i), q.crop(b))); anch[n, r, i] = (cw / 2 - b[0], c['fy'] * c['ppt'] - b[1])
x = y = 2; h = 0; pos = {}; out = Image.new('RGBA', (2048, 2088))
for key, q in sorted(items, key=lambda t: -t[1].height):
    if x + q.width + 3 > 2048: x = 2; y += h + 3; h = 0
    assert y + q.height < 2088, 'full'; out.paste(q, (x, y)); pos[key] = (x, y, q.width, q.height); x += q.width + 3; h = max(h, q.height)
a = np.asarray(out.crop((0, 0, 2048, (y + h + 6) // 4 * 4))).copy(); a[a[..., 3] == 0] = 0; A_ = os.path.join(TC_DIR, '..', 'src', 'art'); Image.fromarray(a).save(os.path.join(A_, 'temple_foes.webp'), quality=90, method=5, alpha_quality=95)
json.dump({n: dict(walk=8, ppt=d[n]['ppt'], f=[[[*pos[n, r, i], round(anch[n, r, i][0], 1), round(anch[n, r, i][1], 1)] for i in range(d[n]['cols'])] for r in range(5)]) for n in MINE_}, open(os.path.join(TC_DIR, '..', 'src', 'temple_foes.json'), 'w'), separators=(',', ':'))
print('packed', a.shape)
