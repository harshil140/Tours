"""Lays the painted ground details over a finished render, between pack-ready strips and the files of the game:
   python tools/world/details.py <map id> <joined render at 220 per tile> <work folder with <id>.npz and woods.json> <pieces from cut_details.py> <out.png>
   Thin grass or wind grain goes over the bare ground, then single pieces, back to front, each with a shadow down and to the right and the
   light of its own spot. Road, river, cliffs and houses stay clear; clearings for towers only get things that lie flat."""
import sys, os, json, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None; ID, SRC, WORK, PIECES, OUT = sys.argv[1:6]; SNOW = ID == 'gorge'; PPT = 220; VX, VY = -3.7, -3.1
HERE = os.path.dirname(os.path.abspath(__file__)); D = json.load(open(f'{HERE}/{ID}.json')); Z = np.load(f'{WORK}/{ID}.npz'); woods = json.load(open(f'{WORK}/woods.json'))
gx0, gy0, RES = float(Z['x0']), float(Z['y0']), int(Z['res']); rng = np.random.default_rng(23 if SNOW else 7)
def at(k, x, y): return nd.map_coordinates(Z[k], [(np.atleast_1d(y) - gy0) * RES, (np.atleast_1d(x) - gx0) * RES], order=1, mode='nearest')
def px(x, y): return (x - VX) * PPT, (y - float(at('H', x, y)[0]) - VY) * PPT
base = Image.open(SRC).convert('RGB'); W, H = base.size
# ---------- what is bare ground? ---------- judged on the picture itself at a quarter of its size
Q = 4; sm = np.asarray(base.resize((W // Q, H // Q), Image.BOX)).astype('f4'); s1 = nd.gaussian_filter(sm, (1.2, 1.2, 0)); r, g, b = s1[..., 0], s1[..., 1], s1[..., 2]; hi, lo = s1.max(-1), s1.min(-1); lum = s1 @ np.array([.3, .59, .11], 'f4'); sat = (hi - lo) / np.maximum(hi, 1); h_, w_ = lum.shape
yy, xx = np.mgrid[:h_, :w_].astype('f4'); far = np.ones((h_, w_), bool)      # crowns of trees, houses and other models
def blot(x, y, rx, ry): u, v = (x - VX) * PPT / Q, (y - VY) * PPT / Q; far[((xx - u) / (rx * PPT / Q)) ** 2 + ((yy - v) / (ry * PPT / Q)) ** 2 < 1] = False
for x, y, s, kind in woods: up = float(at('H', x, y)[0]); pine = kind == 'pine'; blot(x, y - up - (.55 if pine else .62) * s, (.42 if pine else .62) * s, (.72 if pine else .66) * s)
for x, y, q in D['clear']: blot(x, y - float(at('H', x, y)[0]) - .3 * q, q * .95, q * 1.05)
for p in D['props']:
    if p[0] in ('lamp', 'gifts', 'crate', 'fir'): blot(p[1], p[2] - float(at('H', p[1], p[2])[0]) - (.3 if p[0] == 'lamp' else .1), .3, .55)
cx, cy = D['castle']; blot(cx, cy - 1.2, 2.3, 2.1); blot(D['way'][0][0], D['way'][0][1] - .4, 1.8, 1.3)
# road, river and cliffs, seen on the picture: each spot of land is thrown to where it shows
gy, gx = np.mgrid[-5:20:1 / 20, -5.5:36.5:1 / 20]; hh = at('H', gx.ravel(), gy.ravel()); u = ((gx.ravel() - VX) * PPT / Q).astype(int); v = ((gy.ravel() - hh - VY) * PPT / Q).astype(int); ok = (u >= 0) & (u < w_) & (v >= 0) & (v < h_)
def thrown(val, bad): m = np.zeros((h_, w_), 'f4'); np.maximum.at(m, (v[ok], u[ok]), bad(val)[ok]); return nd.maximum_filter(m, 5)
dR, dW, st = (at(k, gx.ravel(), gy.ravel()) for k in ('dRoad', 'dRiver', 'steep'))
road = nd.gaussian_filter(thrown(dR, lambda d: np.clip((.62 - d) / .14, 0, 1)), 2); wet = thrown(dW, lambda d: (d < 1.12).astype('f4')) > .5; rock = nd.binary_dilation(thrown(st, lambda d: (d > .95).astype('f4')) > .5, iterations=4)
if SNOW: soil = (sat < .3) & (b > r - 14) & (lum > 88); rough = nd.gaussian_filter(abs(lum - nd.gaussian_filter(lum, 3)), 4); soil &= rough < 9
else: sand = np.clip((np.minimum(r - 98, g - 78) / 40), 0, 1) * np.clip((g / np.maximum(r, 1) - .76) / .05, 0, 1) * np.clip((b / np.maximum(r, 1) - .44) / .07, 0, 1) * np.clip((r - b - 18) / 14, 0, 1); green = (g > r * .86) & (g > b * 1.12) & (lum > 34); soil = (sand > .4) | green
soil = nd.binary_closing(soil, iterations=3) & far & ~wet & ~rock; soil = nd.binary_opening(soil, iterations=3)
if not SNOW: sand = sand * soil
# the light on the spot: 1 in the sun, less in a shadow
if SNOW: ref = np.percentile(lum[soil], 80); light = np.where(soil, lum, 0)
else: ref = np.percentile(lum[(sand > .6) & soil], 72); light = np.where(soil, np.where(sand > .4, lum, lum * np.percentile(lum[(sand > .6) & soil], 72) / np.percentile(lum[(sand < .1) & soil], 74)), 0)
wg = nd.gaussian_filter(soil.astype('f4'), 6); light = np.clip(nd.gaussian_filter(light, 6) / np.maximum(wg, .02) / ref, .42, 1.06)
full = lambda m: np.asarray(Image.fromarray(m.astype('f4')).resize((W, H), Image.BICUBIC))
im = np.asarray(base).astype('f4').copy(); soft = nd.gaussian_filter(nd.binary_erosion(soil, iterations=2).astype('f4'), 3) * (1 - road)
def noise(sg): n = nd.gaussian_filter(rng.standard_normal((h_, w_)).astype('f4'), sg); return (n - n.mean()) / n.std()
# ---------- the ground itself ----------
def tiled(name, size): t = Image.open(f'{PIECES}/{name}.png').resize((size, size), Image.LANCZOS); t = np.asarray(t).astype('f4'); return np.tile(t, (H // size + 1, W // size + 1, 1))[:H, :W]
if SNOW:
    t = tiled('winter_ground', 1200) @ np.array([.3, .59, .11], 'f4'); grain = t / nd.uniform_filter(nd.uniform_filter(t, 121), 121); k = full(soft * np.clip(.8 + .35 * noise(26), .25, 1)); im *= (1 + (np.clip(grain, .72, 1.18) - 1) * 1.15 * k)[..., None]; del t, grain
else:
    t = tiled('autumn_ground', 1100); tg = np.clip((t[..., 1] - t[..., 0] * .92) / 14, 0, 1); tl = t @ np.array([.3, .59, .11], 'f4'); fine = tl / nd.uniform_filter(nd.uniform_filter(tl, 61), 61)
    n = np.clip(.8 + .55 * noise(24), 0, 1); k = full(soft * np.clip(sand * 1.3, 0, 1) * n); L = full(light)
    im *= (1 + (np.clip(fine, .6, 1.4) - 1) * .55 * full(soft * sand) * (1 - tg))[..., None]                                    # gravel and footmarks in the sand
    a = nd.gaussian_filter(tg, .8) * np.clip(k, 0, 1) * .9; blade = t * np.array([1.12, 1.1, .72], 'f4') * L[..., None]; im = im * (1 - a[..., None]) + blade * a[..., None]; del t, blade, fine, tl
# ---------- single pieces ----------
pics = {}
def piece(name, n, width, flip, mood):
    key = (name, n, round(width), flip, mood)
    if key not in pics:
        m = Image.open(f'{PIECES}/{name}_{n}.png'); m = m.resize((round(width), max(1, round(width * m.height / m.width))), Image.LANCZOS); m = m.filter(ImageFilter.UnsharpMask(1, 60, 0))
        if flip: m = m.transpose(Image.FLIP_LEFT_RIGHT)
        if name == 'autumn_leaves': m = m.rotate((mood - .5) * 70, Image.BICUBIC, expand=True)
        q = np.asarray(m).astype('f4').copy()
        if name == 'autumn_leaves': gold = (mood * 7.3) % 1; q[..., 1] = np.minimum(q[..., 1] * (1.12 + .55 * gold), q[..., 0] * .84); q[..., 0] *= .97
        if name in ('winter_plants', 'winter_stones'):
            h = len(q); snow = np.clip((q[..., :3].min(-1) - 135) / 40, 0, 1) * np.clip((np.arange(h) / h - .5) / .2, 0, 1)[:, None]; q[..., 3] *= 1 - .8 * nd.gaussian_filter(snow, 1.5)
        pics[key] = q
    return pics[key]
put = []; taken = []      # (screen y of the foot, name, n, width, flip, u, v, flat, shade)
zones = np.array(D['zones']); trees = np.array([[t[0], t[1], t[2]] for t in woods])
def fits(u, v, w, h, foot): a, c, e, f = int((u - w * foot / 2) / Q), int((u + w * foot / 2) / Q) + 1, int((v - h) / Q), int((v + h * .16) / Q) + 1; return a >= 0 and e >= 0 and c <= w_ and f <= h_ and soil[e:f, a:c].mean() > .97 and road[e:f, a:c].max() < .35
# a large pool of spots, looked up all at once
N = 240000; PX, PY = rng.uniform(-3, 34, N), rng.uniform(-2.4, 15.7, N); PD, PH = at('dRoad', PX, PY), at('H', PX, PY); PU, PV = (PX - VX) * PPT, (PY - PH - VY) * PPT; I, J = (PV / Q).astype(int), (PU / Q).astype(int)
good = (I > 0) & (J > 0) & (I < h_) & (J < w_); good[good] = soil[I[good], J[good]]; PX, PY, PD, PU, PV = (q[good] for q in (PX, PY, PD, PU, PV)); N = len(PX)
PT = np.full(N, 99.)
for t in trees: PT = np.minimum(PT, np.hypot(t[0] - PX, (t[1] - PY) * 1.2))
def zones_at(grow): return (((PX[:, None] - zones[:, 0]) / (zones[:, 2] + grow)) ** 2 + ((PY[:, None] - zones[:, 1]) / (zones[:, 3] + grow)) ** 2).min(1)
ZF, ZS = zones_at(.1), zones_at(.28); SIZE = {}
def ratio(name, n):
    if (name, n) not in SIZE: m = Image.open(f'{PIECES}/{name}_{n}.png'); SIZE[name, n] = m.height / m.width
    return SIZE[name, n]
def scatter(count, choices, width, flat, gap, near=None, inzone=False, bunch=0, roadside=None, clear=.62):
    """choices: (sheet, piece) pairs. near: how far from a tree at most. roadside: distance band from the middle of the road."""
    got = 0; ok = PD >= clear
    if roadside: ok &= (PD > roadside[0]) & (PD < roadside[1])
    if not inzone: ok &= (ZF if flat else ZS) >= 1
    if near: ok &= PT <= near
    spots = rng.permutation(np.nonzero(ok)[0])[:6000]
    for q in spots:
        if got >= count: break
        group = [q]
        if bunch: d2 = np.hypot(PX - PX[q], (PY - PY[q]) * 1.3); c = np.nonzero(ok & (d2 < .75) & (d2 > .2))[0]; group += list(rng.choice(c, min(len(c), 12), replace=False)) if len(c) else []
        want = 1 + (rng.integers(1, bunch + 1) if bunch else 0); n0 = got
        for i in group:
            if got - n0 >= want or i != q and got == n0: break
            u, v = PU[i], PV[i]; name, n = choices[rng.integers(len(choices))]; w = width * PPT * rng.uniform(.82, 1.18); h = w * ratio(name, n)
            if any(abs(u - a) < (w + c) * gap * .5 and abs(v - e) < (h + f) * gap * .5 for a, e, c, f in taken) or not fits(u, v if not flat else v + h / 2, w, h if flat else h * .8, .86): continue
            ly, lx = int(np.clip((v - (0 if flat else 4)) / Q, 0, h_ - 1)), int(np.clip(u / Q, 0, w_ - 1)); taken.append((u, v, w, h)); put.append((v - (9999 if flat else 0), name, n, w, bool(rng.integers(2)), round(rng.random(), 2), u, v, flat, float(light[ly, lx]))); got += 1
    print('  %-34s %d' % (str(choices[0]) + ' x' + str(len(choices)), got))
P = lambda s, *n: [(s, i) for i in n]
if SNOW:
    scatter(18, P('winter_drifts', 0, 1, 2, 3, 4, 5), 1.3, True, 1.1, inzone=True, clear=1.05); scatter(4, P('winter_drifts', 6), .95, True, 1.8, inzone=True, clear=1.1); scatter(6, P('winter_drifts', 7), .95, True, 2, inzone=True, clear=1.0)
    scatter(12, P('winter_stones', 0, 1, 4, 5), .62, False, 1.2, near=2.2); scatter(3, P('winter_stones', 2), .5, False, 2); scatter(9, P('winter_stones', 3), .42, True, 2.4, inzone=True)
    scatter(9, P('winter_stones', 6, 7, 8), .55, False, 1.4, near=1.8); scatter(3, P('winter_stones', 9), .72, False, 1.4); scatter(2, P('winter_stones', 10), .55, False, 1.4)
    scatter(14, P('winter_plants', 12, 13), .46, False, .9, near=2.2); scatter(12, P('winter_plants', 14, 15), .36, True, 1.6, near=.95, inzone=True)
    scatter(22, P('winter_plants', 4, 5, 7), .46, False, .9, near=2.4); scatter(50, P('winter_plants', 0, 1, 2, 3, 11), .42, False, .85, bunch=2); scatter(30, P('winter_plants', 8, 9, 10), .32, False, .8, bunch=2)
else:
    scatter(5, P('autumn_leaves', 3, 4, 5), .66, True, 2.6, near=.95, clear=.95, inzone=True); scatter(24, P('autumn_leaves', 0, 6), .85, True, 1.0, near=1.35, inzone=True); scatter(12, P('autumn_leaves', 6), .75, True, 1.6, inzone=True); scatter(7, P('autumn_leaves', 1, 2), .75, True, 2.2, near=1.6, inzone=True)
    scatter(10, P('autumn_stones', 0, 1, 4, 5), .62, False, 1.2, near=2.4); scatter(8, P('autumn_stones', 3), .42, True, 2.4, inzone=True)
    scatter(9, P('autumn_stones', 6, 7, 8, 9), .6, False, 1.4, near=1.9); scatter(3, P('autumn_stones', 10), .72, False, 1.4)
    scatter(14, P('autumn_plants', 12, 13), .5, False, .9, near=2.4); scatter(18, P('autumn_plants', 4, 5), .5, False, .9, near=1.9); scatter(9, P('autumn_plants', 14), .27, False, 1.0, near=1.4)
    scatter(54, P('autumn_plants', 7, 8, 9, 10), .44, False, .8, bunch=2); scatter(64, P('autumn_plants', 0, 1, 2, 3), .38, False, .72, bunch=3); scatter(14, P('autumn_plants', 6, 11), .4, False, .85, bunch=1)
def lay(u, v, rgba, tone, k):      # u, v: the upper left corner
    u, v = round(u), round(v); h, w = rgba.shape[:2]; x0, y0, x1, y1 = max(0, u), max(0, v), min(W, u + w), min(H, v + h)
    if x1 <= x0 or y1 <= y0: return
    s = rgba[y0 - v:y1 - v, x0 - u:x1 - u]; a = s[..., 3:] / 255 * k; im[y0:y1, x0:x1] = im[y0:y1, x0:x1] * (1 - a) + np.clip(s[..., :3] * tone, 0, 255) * a
def shadow(u, v, w, h, m, flat, sun):
    """u, v: the foot. Long and slanted like the shadows in the render; under a flat piece only a thin rim."""
    k = (.38 if SNOW else .55) * np.clip((sun - .5) / .4, .15, 1); A = m[..., 3] / 255; pad = 24
    if flat: s = np.pad(A, pad); s = nd.gaussian_filter(nd.shift(s, (3, 5), order=1), 2.5); x0, y0 = u - w / 2 - pad, v - h / 2 - pad
    else:
        long = int(h * 1.0) + pad * 2; s = np.zeros((round(h * 1.4) + pad * 2, round(w) + long + pad), 'f4'); hh_, ww_ = A.shape; ys, xs = np.nonzero(A > .3); up = (hh_ * .92 - ys).clip(0); X = xs + up * .95; Y = hh_ * .92 + up * .34 - np.where(ys > hh_ * .92, hh_ * .92 - ys, 0)
        Y0 = hh_ * .6; np.maximum.at(s, ((Y - Y0 + pad).astype(int).clip(0, s.shape[0] - 1), (X + pad).astype(int).clip(0, s.shape[1] - 1)), A[ys, xs]); s = nd.gaussian_filter(nd.maximum_filter(s, 3), 2.4); x0, y0 = u - w / 2 - pad, v - hh_ * .9 + Y0 - pad
    x0, y0 = round(x0), round(y0); a0, b0, a1, b1 = max(0, x0), max(0, y0), min(W, x0 + s.shape[1]), min(H, y0 + s.shape[0]); s = (s[b0 - y0:b1 - y0, a0 - x0:a1 - x0] * k)[..., None]
    im[b0:b1, a0:a1] *= 1 - s * (1 - np.array([.46, .55, .72] if SNOW else [.4, .38, .42], 'f4'))
for f, name, n, w, flip, mood, u, v, flat, sun in sorted(put):
    m = piece(name, n, w, flip, mood); h, w = m.shape[:2]; tone = (np.array([.99, 1, 1.03]) if SNOW else np.array([1.04, .97, .86])) * sun
    if SNOW: tone = tone * np.array([1, 1.01, 1.03]) ** ((1 - sun) * 9)
    drift = name == 'winter_drifts'
    if not drift: shadow(u, v, w, h, m, flat, sun)
    lay(u - w / 2, v - h / 2 if flat else v - h * .9, m, tone, .72 if drift and n < 6 else .94 if drift else 1)
Image.fromarray(im.clip(0, 255).astype('u1')).save(OUT, compress_level=1); Image.fromarray(im.clip(0, 255).astype('u1')).resize((2112, 1155), Image.LANCZOS).save(OUT[:-4] + '_s.png')
o = np.asarray(base.resize((w_, h_))).copy(); o[soil] = o[soil] * .5 + np.array([255, 0, 255]) * .5; Image.fromarray(o).save(OUT[:-4] + '_mask.png'); print(ID, len(put), 'pieces')
