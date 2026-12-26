"""Cut the sixteen-frame sheets (4 x 4 cells of 512): python -I tools/slice_smooth.py <folder with walk_ and attack_<name>.png>
a_<name>.webp: six frames of ONE step (the legs swap by themselves), soldiers then three of standing and breathing; x_<name>.webp: the frames of a blow, the eighth is the hit (their number is also in art-painted.js, CUT). The last cell carries the tool's mark and is a repeat."""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
D = sys.argv[1]; OUT = os.environ.get('OMW_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted'); TALL = {'raven': 240, 'archer': 200, 'slime': 110, 'guard': 200, 'knight': 200, 'swarm': 220, 'grunt': 260, 'runeback': 260, 'dome': 260, 'star': 220, 'jelly': 260, 'watcher': 260}; MEN = ('guard', 'knight'); BOSS = ('colossus', 'brood', 'devourer', 'shade')      # bosses keep the size of the picture
Y, X = np.mgrid[:512, :512]
def clean(a, wet=False, top=0):                                                        # paper between the limbs and stray specks go, white cloth stays
    a = a.copy(); c = a[..., :3].astype(int); lo, hi = c.min(-1), c.max(-1); sure = (lo > 244) & (hi - lo < 7) & (a[..., 3] > 120) & (Y >= top)
    lab, n = nd.label(sure); size = nd.sum(sure, lab, range(1, n + 1)); seed = np.isin(lab, 1 + np.flatnonzero(size > (9999 if wet else 45))); white = (lo > 212) & (hi - lo < 18) & (a[..., 3] > 0); empty = a[..., 3] < 20
    rim = nd.binary_propagation(empty, mask=white & (nd.distance_transform_edt(~empty) < 3) | empty); a[..., 3] = np.where(nd.binary_propagation(seed, mask=white) | rim, 0, a[..., 3])
    lab, n = nd.label(a[..., 3] > 40); size = nd.sum(lab > 0, lab, range(1, n + 1)); a[..., 3] = np.where(nd.binary_dilation(np.isin(lab, 1 + np.flatnonzero(size > 260)), iterations=2), a[..., 3], 0)
    solid = nd.gaussian_filter((a[..., 3] > 128).astype(float), .8); a[..., 3] = np.minimum(a[..., 3], np.clip((solid - .45) * 2.2, 0, 1) * 255); return a
def shrink(a, w, h):
    f = a.astype(float); f[..., :3] *= f[..., 3:] / 255; f = np.stack([np.array(Image.fromarray(f[..., i].astype('float32')).resize((w, h), Image.LANCZOS)) for i in range(4)], -1); al = np.clip(f[..., 3:], 0, 255)
    f[..., :3] = np.where(al > 1, f[..., :3] / np.maximum(al, 1) * 255, 0); k = nd.gaussian_filter(al[..., 0] / 255, 1.1)[..., None]; b = np.stack([nd.gaussian_filter(f[..., i] * al[..., 0] / 255, 1.1) for i in range(3)], -1) / np.maximum(k, .05)
    f[..., :3] = np.where(k > .6, f[..., :3] + .45 * (f[..., :3] - b), f[..., :3]); f[..., 3:] = al; return np.clip(f, 0, 255).astype('uint8')
def blade(p, q, r):                                                  # everything within r px of the line p-q
    d = np.array(q, float) - p; t = np.clip(((X - p[0]) * d[0] + (Y - p[1]) * d[1]) / (d @ d), 0, 1); return np.hypot(X - p[0] - t * d[0], Y - p[1] - t * d[1]) < r
def over(a, b):                                                      # b on top of a
    f, g = a.astype(float), b.astype(float); k = g[..., 3:] / 255; al = k + f[..., 3:] / 255 * (1 - k); c = np.where(al > 0, (g[..., :3] * k + f[..., :3] * f[..., 3:] / 255 * (1 - k)) / np.maximum(al, 1e-6), 0); return np.concatenate([c, al * 255], -1).astype('uint8')
def part(a, m): a = a.copy(); a[..., 3] = a[..., 3] * nd.gaussian_filter(m.astype(float), .8); return a
def steady(fr):                                                      # the guard flung sword and arm forward halfway through each step: the later legs go under the calm upper body
    sword = {1: ((219, 300), (358, 379)), 2: ((227, 300), (350, 385))}
    for n, body in ((3, 2), (4, 1), (5, 1)):
        top = part(fr[body], (Y < 316) | (X < 180) & (Y < 340) | blade(*sword[body], 13)); p, q = (309, 268), (425, 340); side = (q[0] - p[0]) * (Y - p[1]) - (q[1] - p[1]) * (X - p[0]) > 19 * 137
        legs = part(fr[n], (Y > 288) & side & ((X < 322) | (Y > 345)) & ((X > 195) | (Y > 335))); fr[n] = over(np.roll(legs, 18, 1), top)
    return fr
CELL = 241.5; px = lambda x, y, c: ((x - c % 8 * CELL) * 512 / CELL, (y - c // 8 * CELL) * 512 / CELL)
def warden(fr):                                                      # the shield showed now its face, now its back: the first upper body carries all six steps
    top = part(fr[0], (Y < 306) | (X > 322) & (Y < 356) | blade((167, 280), (367, 369), 15))
    for n, dx in ((1, 0), (2, -14), (3, 0), (4, 0), (5, -10)):
        f = fr[n].copy(); c = f[..., :3].astype(int); ice = (c[..., 2] > c[..., 0] + 28) & (c[..., 2] > 105) & (Y > 262) & (Y < 380); f[..., 3] = np.where(nd.binary_dilation(ice, iterations=3), 0, f[..., 3])
        fr[n] = over(np.roll(part(f, (Y > 284) & ((X < 292) | (Y > 338))), dx, 1), top)
    return fr
def flaskless(fr):                                                   # the flask came and went between the steps: she walks with free hands and takes one out for the throw
    for n, spots in {0: ((365, 252, 26), (380, 211, 11)), 1: ((363, 259, 26), (378, 220, 11)), 5: ((359, 260, 26), (376, 221, 11)), 6: ((365, 253, 26), (384, 213, 11)), 7: ((372, 215, 10),), 11: ((360, 257, 26), (378, 220, 11))}.items():
        for x, y, r in spots: c = fr[n][..., :3].astype(int); skin = (c[..., 0] > c[..., 1] + 22); fr[n] = part(fr[n], ~((np.hypot(X - x, Y - y) < r) & ~skin))
    m = np.hypot(X - 312, Y - 259) < 20; fr[8] = over(fr[8], part(np.roll(fr[8], 36, 1), m)); return fr
def cane(fr): fr[10] = over(fr[10], np.roll(part(fr[2], blade((303, 274), (150, 421), 8)), (-10, -25), (0, 1))); return fr       # one step had lost it
def staff(fr):                                                       # in the step that lands she held the staff upright: arms, staff and hood of the step before it
    keep = part(fr[6], ~blade((352, 236), (310, 386), 7) & (Y > 262) & ~((X > 302) & (Y < 338))); top = (Y < 268) | blade((382, 199), (138, 372), 9) | (np.hypot(X - 212, Y - 282) < 34); fr[6] = over(keep, part(fr[5], top)); return fr
def flash(f, at, R):                                                 # a flash on a paper disc becomes light that fades outwards
    d = np.hypot(X - at[0], Y - at[1]); c = f[..., :3].astype(int); pale = (c[..., 0] > 205) & (c[..., 2] > 118) & (d < R * 1.7); f = f.copy(); f[..., 3] = np.where(pale, f[..., 3] * np.clip(1 - d / R, 0, 1) ** 1.2, f[..., 3]); return f
def soften(f, line, far=345, low=395, left=0, pale=150, tint=90, top=0):                               # the trail behind the blade is light, not paint
    c = f[..., :3].astype(int); m = (c.min(-1) > pale) & (c.max(-1) - c.min(-1) < tint) & ((X > far) | (Y > low) | (Y > 362) & (X > 212) | (X < left) | (Y < top)) & ~blade(*line, 9); f = f.copy(); f[..., 3] = f[..., 3] * (1 - .62 * nd.gaussian_filter(m.astype(float), .7)); return f
NONE = ((0, 0), (1, 1)); TRAILS = {'hound': {6: [NONE, 345, 512, 0, 165, 120], 7: [NONE, 390, 512, 0, 175, 120]}, 'runner': {6: [NONE, 512, 512, 215, 165, 110], 7: [NONE, 512, 512, 190, 165, 110]}, 'grunt': {6: [NONE, 512, 512, 140, 150, 120], 7: [NONE, 385, 512, 140, 150, 120], 8: [NONE, 385, 512, 0, 150, 120], 9: [NONE, 370, 512, 0, 150, 120]}, 'runeback': {6: [NONE, -1, 512, 0, 170, 110], 7: [NONE, -1, 512, 0, 170, 110], 8: [NONE, -1, 512, 0, 170, 110]}, 'dome': {6: [NONE, -1, 512, 0, 190, 70], 7: [NONE, -1, 512, 0, 190, 70]}, 'colossus': {6: [NONE, -1, 512, 0, 150, 110], 7: [NONE, -1, 512, 0, 150, 110]}, 'brood': {6: [NONE, -1, 512, 0, 150, 80], 7: [NONE, -1, 512, 0, 150, 80]}, 'devourer': {6: [NONE, 512, 400, 190, 190, 70], 7: [NONE, 512, 400, 150, 190, 70]}, 'shade': {6: [NONE, 290, 512, 0, 110, 140], 7: [NONE, 270, 512, 0, 110, 140]}, 'guard': {6: [((304, 314), (460, 321))], 7: [((293, 315), (436, 378))]}, 'knight': {6: [((290, 306), (446, 375))], 7: [((303, 314), (437, 392))]}, 'tank': {6: [NONE], 7: [NONE]}, 'regen': {6: [NONE, 280], 7: [NONE, 290]}, 'splitter': {6: [NONE, 512, 512, 330, 188, 34], 7: [NONE, 512, 512, 330, 188, 34]}, 'swarm': {6: [NONE, 330, 395, 0, 168, 48], 7: [NONE, 380, 395, 0, 168, 48]}, 'marshal': {6: [((322, 278), (430, 342)), 350, 330, 0, 150, 50], 7: [((307, 255), (453, 301)), 335, 300, 90, 150, 50]}, 'merchant': {6: [NONE, 300, 330], 7: [NONE, 300, 330]}, 'alchemist': {6: [NONE, 512, 512, 512, 150, 100], 7: [NONE, 512, 512, 512, 150, 100]}, 'necromancer': {6: [((240, 240), (440, 158)), 290, 512, 0, 150, 95]}, 'sunpriest': {6: [((54, 266), (384, 210)), 300, 512, 0, 170, 90]}, 'engineer': {6: [NONE, 282, 512, 0, 150, 90, 66], 7: [NONE, 300, 512, 0, 120, 130]}, 'tempest': {6: [NONE, 268, 512, 172], 7: [NONE, 262, 512, 172]}}
FLASH = {'shade': {5: ((143, 140), 62)}, 'support': {5: ((177, 96), 62), 6: ((386, 203), 62), 7: ((404, 232), 77), 8: ((365, 231), 72)}, 'necromancer': {7: ((418, 173), 70), 8: ((430, 167), 62)}, 'sunpriest': {7: ((402, 205), 76)}}
STEP = {'regen': (0, 1, 2, 8, 9, 10, 6, 7, 3, 4, 5, 11), 'star': range(12), 'jelly': range(12), 'watcher': range(12), 'grunt': range(12), 'runeback': range(12), 'dome': range(12), 'pavise': (0, 1, 2, 3, 10, 11), 'tank': range(12), 'raven': range(12), 'slime': (0, 1, 2, 4, 6, 7, 8, 11), 'colossus': (0, 9, 10, 7, 8, 1, 4, 5), 'devourer': (9, 5, 2, 8, 10, 3, 4, 7), 'brood': (8, 4, 6, 3, 9, 2, 7, 0), 'shade': (7, 6, 0, 1, 4, 3, 10, 8), 'support': (6, 7, 2, 3, 4, 5), 'splitter': range(12), 'swarm': range(12), 'marshal': range(12), 'alchemist': range(12), 'merchant': (0, 1, 2, 3, 10, 11), 'necromancer': range(12), 'sunpriest': (6, 7, 8, 3, 4, 5), 'engineer': (0, 1, 2, 3, 4, 11)}; BLOW = {'shield': range(12)}; GROW = {'support': 1.14, 'tank': 1.12, 'regen': 1.08, 'marshal': 1.09, 'merchant': 1.06, 'necromancer': 1.03}      # which cells make the step and the blow; how much smaller the figure was drawn in the blow
FIX = {'guard': steady, 'shield': warden, 'alchemist': flaskless, 'merchant': cane, 'sunpriest': staff}
HERO = ('marshal', 'alchemist', 'merchant', 'necromancer', 'sunpriest', 'engineer', 'tempest')       # walk_, attack_ and fall_ become h_<id>, h_<id>_atk and h_<id>_fall
SPOTS = {'grunt': {'walk': [330] * 16, 'attack': [330] * 16, 'fall': [330] * 8 + [512] * 8}, 'jelly': {'walk': [250] * 16, 'attack': [250] * 16, 'fall': [250] * 6 + [290] * 3 + [512] * 7}}      # the mushroom's spots and the light on the jelly's bell are nearly paper white: only below them may white be cut away
EYE = np.hypot(X - 254, Y - 235) < 88      # the watcher's eye is white and stays
GLOW = {'hound': (2, 3, 4, 5, 7, 8, 9), 'runner': (6, 7)}      # white light inside the crystals, sparks
def largest(a): lab, n = nd.label(a[..., 3] > 60); size = nd.sum(lab > 0, lab, range(1, n + 1)); b = a.copy(); b[..., 3] = np.where(nd.binary_dilation(lab == 1 + int(np.argmax(size)), iterations=2), b[..., 3], 0); return b
BALL = 240                                                           # ball_<name>.png: one picture that the game itself turns (a_<name>.webp, square, the hub in the middle); its blow and its fall are cut to the same size
for t in sorted(f[5:-4] for f in os.listdir(D) if f.startswith('ball_') and f.endswith('.png')):
    a = largest(np.array(Image.open(f'{D}/ball_{t}.png').convert('RGBA').resize((1024, 1024), Image.LANCZOS))); m = a[..., 3] > 128; core = nd.distance_transform_edt(m); cy, cx = np.unravel_index(core.argmax(), core.shape); hub = float(core.max()); yy, xx = np.nonzero(m); R = float(np.hypot(yy - cy, xx - cx).max()) + 3
    q = Image.fromarray(a).transform((round(2 * R),) * 2, Image.AFFINE, (1, 0, cx - R, 0, 1, cy - R), Image.BICUBIC); Image.fromarray(shrink(np.array(q), BALL, BALL)).save(os.path.join(OUT, f'a_{t}.webp'), quality=92, method=6); print('ball', t, cx, cy, round(R), 'hub', round(hub / R, 3)); size = float(np.sqrt(m.sum())) * BALL / 2 / R
    for what, out in (('attack', 'x_'), ('fall', 'd_')):
        im = np.array(Image.open(f'{D}/{what}_{t}.png').convert('RGBA')); fr = [clean(im[n // 4 * 512:n // 4 * 512 + 512, n % 4 * 512:n % 4 * 512 + 512], what == 'attack' and n in GLOW.get(t, ())) for n in range(15)]
        for n, line in (TRAILS.get(t, {}) if what == 'attack' else {}).items(): fr[n] = soften(fr[n], *line)
        k = size / float(np.sqrt((largest(fr[0])[..., 3] > 128).sum())); box = [np.nonzero(f[..., 3] > 60) for f in fr]; line = int(np.median([b[0].max() for b in box])); top = max(0, min(b[0].min() for b in box) - 2); half = min(256, max(max(256 - b[1].min(), b[1].max() - 256) for b in box) + 4)
        a = np.concatenate([shrink(np.roll(f, line - int(b[0].max()) if n not in (6, 7) else 0, 0)[top:line + 1, 256 - half:256 + half], round(2 * half * k), round((line + 1 - top) * k)) for n, (f, b) in enumerate(zip(fr, box))], 1); Image.fromarray(a).save(os.path.join(OUT, out + t + '.webp'), quality=88, method=6); print(out + t, a.shape, 'k', round(k, 3))
for t in sorted(f[5:-4] for f in os.listdir(D) if f.startswith('walk_') and f.endswith('.png')):
    k = 0
    for what, out, use in (('walk', 'a_', (*STEP.get(t, range(6)), *((12, 13, 14) if t in MEN + HERO else ()))), ('attack', 'x_', BLOW.get(t, range(15))), ('fall', 'd_', range(15))):
        if not os.path.exists(f'{D}/{what}_{t}.png'): continue
        im = np.array(Image.open(f'{D}/{what}_{t}.png').convert('RGBA')); cell = [im[n // 4 * 512:n // 4 * 512 + 512, n % 4 * 512:n % 4 * 512 + 512] for n in range(16)]
        for n, (at, R) in FLASH.get(t, {}).items() if what == 'attack' else (): c = cell[n]; c[(np.hypot(X - at[0], Y - at[1]) < R * .45) & (c[..., :3].min(-1) > 235), 1] = 226      # the white heart of a flash is no paper
        fr = [clean(c, t == 'slime', SPOTS[t][what][n] if t in SPOTS else 0) for n, c in enumerate(cell)]
        if t == 'watcher':
            for n in range(4 if what == 'fall' else 16): fr[n][EYE] = cell[n][EYE]      # the slime's highlights are pure white and stay
        if what == 'walk' and t in FIX: fr = FIX[t](fr)
        if what == 'attack':
            for n, (at, R) in FLASH.get(t, {}).items(): fr[n] = flash(fr[n], at, R)
            for n, line in TRAILS.get(t, {}).items(): fr[n] = soften(fr[n], *line)
        fr = [fr[n] for n in use]
        if t in ('jelly', 'watcher') and what != 'fall': fr = [part(f, Y < 511) for f in fr]
        if t == 'raven': fr = [np.roll(np.pad(f, ((90, 110), (0, 0), (0, 0))), int((105 - e) * 2.04), 0) for f, e in zip(fr, (142, 142, 126, 102, 62, 60, 62, 64, 111, 126, 142, 144))]      # the eye's height in each cell: the body rides the wing beat but does not jump
        box = [np.nonzero(f[..., 3] > 60) for f in fr]; bot = [int(b[0].max()) for b in box]; line = max(bot) if t == 'raven' else int(np.median(bot)); top = max(0, min(b[0].min() for b in box) - 2); half = min(256, max(max(256 - b[1].min(), b[1].max() - 256) for b in box) + 4); K = K if k else 0; k = k and K * (GROW.get(t, 1) if what == 'attack' else 1) or (1 if t in BOSS else TALL.get(t, 300) / (line + 1 - top))
        K = K or k; cells = [shrink(np.roll(f, line - b if what != 'fall' and t != 'raven' else 0, 0)[top:line + 1, 256 - half:256 + half], round(2 * half * k), round((line + 1 - top) * k)) for f, b in zip(fr, bot)]
        a = np.concatenate(cells, 1)
        Image.fromarray(a).save(os.path.join(OUT, (f'h_{t}' + {'a_': '', 'x_': '_atk', 'd_': '_fall'}[out] if t in HERO else out + t) + '.webp'), quality=88, method=6); print(out + t, a.shape, bot)
