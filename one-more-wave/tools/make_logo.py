"""The name on the start page: python tools/make_logo.py <old logo.png, 1600x800, for its sword> <Cinzel 900 .ttf> [NAME]
   Keeps the player's painted sword and carves the name in the same manner: chiselled gold letters with a ridge along every stroke, set in cracked dark stone."""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
OLD, FONT = sys.argv[1:3]; NAME = sys.argv[3] if len(sys.argv) > 3 else 'STRONGHOLD'; K = 2; WIDE = 1790; W, H = WIDE * K, 800 * K; MID = 336 * K; rng = np.random.default_rng(5)
C = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], 'f4'); mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
def noise(sx, sy, seed, turn=0): n = nd.gaussian_filter(np.random.default_rng(seed).standard_normal((H // 4, W // 4)), (sy, sx)); n = nd.rotate(n, turn, reshape=False, mode='wrap') if turn else n; n = nd.zoom(n, 4, order=1); return n / n.std()
# ---- the sword: its two ends as painted, the blade between them drawn on under the letters
old = Image.open(OLD).convert('RGBA'); a = np.asarray(old).astype('f4').copy(); L0, R0 = 335, 1262; a[:110] = 0; a[565:] = 0; a[408:, R0:1288] = 0; a[:268, R0:1275] = 0; a[205:268, 338:] = np.where(np.arange(1600)[338:, None] < 1275, 0, a[205:268, 338:]); more = WIDE - 1600; clean = np.zeros((800, WIDE, 4), 'f4'); clean[:, :L0] = a[:, :L0]; clean[:, R0 + more:] = a[:, R0:]
col = a[273:399, 1266:1272].mean(1, keepdims=True); col[..., 3] = 255; fade = np.linspace(0, 1, 40)[None, :, None]; clean[273:399, L0 - 8:R0 + more + 6] = col
sword = Image.fromarray(clean.astype('u1')).resize((W, H), Image.LANCZOS)
# ---- the letters: first and last a little taller
LONG = len(NAME) > 8; size = (262 if LONG else 286) * K; tall = [1.17] + [1.] * (len(NAME) - 2) + [1.17]; glyph = []
for ch, t in zip(NAME, tall): f = ImageFont.truetype(FONT, int(size * t)); b = f.getbbox(ch); im = Image.new('L', (b[2] - b[0] + 8, b[3] - b[1] + 8)); ImageDraw.Draw(im).text((4 - b[0], 4 - b[1]), ch, font=f, fill=255); glyph.append(im.resize((int(im.width * (.59 if LONG else .655)), im.height), Image.LANCZOS))
gap = (7 if LONG else 11) * K; total = sum(g.width for g in glyph) + gap * (len(glyph) - 1); x = (328 + 1660) / 2 * K - total / 2; mask = Image.new('L', (W, H)); print('letters', round(x / K), round((x + total) / K))
for g in glyph: mask.paste(255, (int(x), int(MID - g.height / 2 + 4 * K)), g); x += g.width + gap
m = np.asarray(mask).astype('f4') / 255; inside = m > .5; d = nd.distance_transform_edt(inside); out = nd.distance_transform_edt(~inside); yy, xx = np.mgrid[0:H, 0:W].astype('f4')
# ---- gold: every stroke rises to a ridge
h = nd.gaussian_filter(np.minimum(d, 46 * K), 1.3 * K); gy, gx = np.gradient(h); q = np.hypot(gx, gy) + 1e-6; 
top = MID - 118 * K; run = np.clip((yy - top) / (236 * K), 0, 1)
s = np.clip(.5 + .5 * -(gx * -.66 + gy * -.7) * -1 / np.maximum(q, .35) * np.clip(q, 0, 1), 0, 1)
brush = .055 * noise(5, 1.6, 1, 58) + .035 * noise(1.5, .8, 2, 58) + .05 * noise(14, 9, 3); s = np.clip(s + brush + .10 * (.5 - run), 0, 1)
ramp = [(0, '#6b3a0e'), (.22, '#9a5c16'), (.45, '#cf8f26'), (.62, '#eab540'), (.8, '#ffd96b'), (1, '#fff2b0')]; gold = np.zeros((H, W, 3), 'f4')
for (p, c0), (q_, c1) in zip(ramp[:-1], ramp[1:]): k = (s >= p) & (s <= q_); t = np.clip((s - p) / (q_ - p), 0, 1); gold[k] = mix(C(c0), C(c1), t)[k]
ridge = np.exp(-((q - 0) / .42) ** 2) * (d > 7 * K); gold = mix(gold, C('#ffe998'), np.clip(ridge * .5, 0, 1))
rim = np.clip(1 - np.abs(d - 2.6 * K) / (2.0 * K), 0, 1); up = np.clip(.5 + .75 * (gx * .42 + gy * .78), 0, 1); gold = mix(gold, C('#fff0a6'), rim * up * .85); gold = mix(gold, C('#7a430f'), rim * (1 - up) * .6)
groove = np.clip(1 - np.abs(d - 6.4 * K) / (1.5 * K), 0, 1); gold = mix(gold, C('#8a5214'), groove * .38)
# ---- stone behind them, thick towards the viewer
B, DEEP = 18 * K, 20 * K; ragged = out + 1.6 * K * noise(3, 3, 8) * .3; face = ragged < B; notch = Image.new('L', (W, H)); dr = ImageDraw.Draw(notch); edge = np.argwhere(np.abs(out - B) < 1)
def crack(p, long_, wide, away):
    pts = [np.array(p, 'f4')]; v = away / (np.hypot(*away) + 1e-6)
    for _ in range(4): v2 = v + rng.normal(0, .55, 2); pts.append(pts[-1] + v2 * long_ / 4)
    for i in range(4): dr.line([*pts[i], *pts[i + 1]], fill=255, width=max(1, int(wide * (1 - i / 4.5))))
gyo, gxo = np.gradient(nd.gaussian_filter(out, 2))
for _ in range(34): y, x_ = edge[rng.integers(len(edge))]; crack((x_, y), rng.uniform(9, 17) * K, rng.uniform(2.2, 5.) * K, -np.array([gxo[y, x_], gyo[y, x_]]))
nk = np.asarray(notch.filter(ImageFilter.GaussianBlur(K * .5))).astype('f4') / 255; face &= nk < .5
body = face.copy()
for i in range(1, DEEP): body |= np.roll(face, i, 0) if i % 2 == 0 or i == DEEP - 1 else False
db = nd.distance_transform_edt(body); grown = nd.distance_transform_edt(~body); df = nd.distance_transform_edt(face); fy, fx = np.gradient(nd.gaussian_filter(np.minimum(df, 6 * K), K)); lf = np.clip(.5 + .62 * (fx * .42 + fy * .78), 0, 1)
stone = mix(C('#4a4442'), C('#77706b'), np.clip(.5 + .22 * noise(4, 3, 11) + .16 * noise(1.4, 1.2, 12), 0, 1)); stone = mix(stone, C('#a9a29a'), np.clip(lf - .55, 0, 1) * 1.7 * (df < 6 * K)); stone = mix(stone, C('#2a2524'), np.clip(.45 - lf, 0, 1) * 1.6 * (df < 6 * K)); stone = mix(stone, C('#211b1a'), np.clip(1 - np.abs(out - 3 * K) / (5.5 * K), 0, 1) * .8)
side = mix(C('#2d2929'), C('#403a39'), np.clip(.5 + .25 * noise(2, 7, 14), 0, 1)); rgb = np.where(face[..., None], stone, side); rgb = mix(rgb, C('#120d0c'), (np.clip(1 - db / (2.4 * K), 0, 1) + (np.clip(1 - df / (1.6 * K), 0, 1) * face) * .45).clip(0, 1)); al = np.clip(1 - grown / (1.6 * K), 0, 1); rgb[~body] = C('#120d0c')
# a dark line round the gold, then the gold with a few chips
rgb = mix(rgb, C('#1a0f08'), np.clip(1 - np.clip(out - .6 * K, 0, None) / (2.4 * K), 0, 1)); chips = Image.new('L', (W, H)); dr = ImageDraw.Draw(chips); eg = np.argwhere(np.abs(d - 1.5) < .8); gyi, gxi = np.gradient(nd.gaussian_filter(d, 2))
for _ in range(13): y, x_ = eg[rng.integers(len(eg))]; crack((x_, y), rng.uniform(9, 19) * K, rng.uniform(1.6, 3.) * K, np.array([gxi[y, x_], gyi[y, x_]]))
ck = np.asarray(chips.filter(ImageFilter.GaussianBlur(K * .4))).astype('f4') / 255; gold = mix(gold, C('#5a300c'), ck * .85); gold = mix(gold, C('#ffe9a0'), np.clip(np.roll(ck, (K * 2, K), (0, 1)) - ck, 0, 1) * .5); rgb = mix(rgb, gold, np.clip(m, 0, 1))
name = Image.fromarray(np.dstack([rgb.clip(0, 255), al * 255]).astype('u1'))
# ---- together: the letters throw a shadow on the blade
sh = Image.new('RGBA', (W, H), (10, 6, 10, 0)); sh.putalpha(name.getchannel('A').filter(ImageFilter.GaussianBlur(9 * K)).point(lambda v: int(v * .62))); shade = Image.new('RGBA', (W, H)); shade.paste(sh, (4 * K, 8 * K)); on = np.asarray(shade).copy(); on[..., 3] = (on[..., 3] * (np.asarray(sword)[..., 3] / 255.)).astype('u1')
full = Image.alpha_composite(Image.alpha_composite(sword, Image.fromarray(on)), name); full = full.resize((WIDE, 800), Image.LANCZOS); al = np.asarray(full)[..., 3] > 24; ys, xs = np.where(al.any(1))[0], np.where(al.any(0))[0]; full = full.crop((xs[0] - 2, ys[0] - 2, xs[-1] + 3, ys[-1] + 3));
out_ = full.resize((1200, round(1200 * full.height / full.width)), Image.LANCZOS); out_.save('src/painted/logo.webp', quality=92, alpha_quality=95, method=6); print(full.size, out_.size)
