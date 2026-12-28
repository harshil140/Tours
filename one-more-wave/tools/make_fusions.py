"""Looks of the later fusions, out of the player's own painted towers: python tools/make_fusions.py [only]
   volcano, plaguemortar (mortar bodies), blizzard (the fire tornado turned to ice), sunlens (the prism's crystal turned to sunlight), eternity (the hourglass on the reactor)."""
import sys, os, colorsys, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from make_frostmortar import load, paste, P
from PIL import Image
from scipy import ndimage as nd
arr = lambda im: np.asarray(im).astype('f4') / 255
img = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1'))
def hsv(a): return np.stack([x for x in (lambda r, g, b: (lambda mx, mn: (np.where(mx == mn, 0, np.where(mx == r, ((g - b) / (mx - mn + 1e-6)) % 6, np.where(mx == g, (b - r) / (mx - mn + 1e-6) + 2, (r - g) / (mx - mn + 1e-6) + 4))) / 6, (mx - mn) / (mx + 1e-6), mx))(np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b)))(a[..., 0], a[..., 1], a[..., 2])], -1)
def rgb(h): i = (h[..., 0] % 1) * 6; k = lambda n: (n + i) % 6; f = lambda n: h[..., 2] - h[..., 2] * h[..., 1] * np.clip(np.minimum(k(n), 4 - k(n)), 0, 1); return np.stack([f(5), f(3), f(1)], -1)
def tone(a, ramp, k):                                     # walls in another stone: light and shade stay as painted
    l = a[..., :3] @ [.3, .59, .11]; m = a[..., 3] > .5; lo, hi = np.percentile(l[m], [2, 98]); x = np.clip((l - lo) / (hi - lo), 0, 1) * (len(ramp) - 1); i = np.minimum(x.astype(int), len(ramp) - 2); f = (x - i)[..., None]; r = np.array(ramp); a[..., :3] = a[..., :3] * (1 - k) + (r[i] * (1 - f) + r[i + 1] * f) * k; return a
def swap(a, h0, h1, to, sat=1., val=1., smin=.45, vmin=.35): # everything of one strong colour takes another
    h = hsv(a[..., :3]); hit = (h[..., 0] >= h0) & (h[..., 0] <= h1) & (h[..., 1] > smin) & (h[..., 2] > vmin); w = np.clip(nd.gaussian_filter(hit.astype('f4'), 1.2) * 1.3, 0, 1)[..., None]; n = h.copy(); n[..., 0] = to + (h[..., 0] - (h0 + h1) / 2) * .5; n[..., 1] *= sat; n[..., 2] = np.clip(n[..., 2] * val, 0, 1); a[..., :3] = a[..., :3] * (1 - w) + rgb(n) * w; return a
def cut(name, box, test):                                 # one thing out of a painting
    a = arr(load(name).crop(box)); h = hsv(a[..., :3]); m = test(a, h) & (a[..., 3] > .4); m = nd.binary_closing(m, iterations=4); lab, n = nd.label(m); m = nd.binary_fill_holes(lab == 1 + np.argmax(nd.sum(m, lab, range(1, n + 1)))); m = nd.binary_dilation(m, iterations=2); a[..., 3] *= np.clip(nd.gaussian_filter(m.astype('f4'), .9) * 1.4 - .2, 0, 1); q = img(a); return q.crop(q.getchannel('A').getbbox())
def foot(a): return np.where((a[..., 3] > .5).any(1))[0][-1]
def save(a, n): (a if isinstance(a, Image.Image) else img(a)).save(P + n + '.webp', quality=93, method=6)
def volcano():
    for n, src, sd in ((1, 'r1_mortar', 3), (2, 'r3_mortar', 8)):
        a = tone(arr(load(src)), [[.05, .035, .035], [.17, .12, .12], [.33, .25, .23], [.55, .43, .38], [.84, .70, .60]], .82); l = a[..., :3].mean(-1); hh, ww = l.shape; f = foot(a); y = np.arange(hh)[:, None] / f
        seam = np.clip((nd.gaussian_filter(l, 3.2) - nd.gaussian_filter(l, .7) - .035) * 11, 0, 1); r = nd.gaussian_filter(np.random.default_rng(sd).standard_normal(l.shape), 15); r = np.clip(r / r.std() * .9 + .1 + (y - .62) * 1.6, 0, 1); hot = seam * r * a[..., 3] * (y > .28); hot = np.maximum(hot, nd.gaussian_filter(hot, 1.1)); glow = nd.gaussian_filter(hot, 9) * 1.7
        a[..., :3] += glow[..., None] * np.array([1., .30, .05]) * a[..., 3:4]; h = np.clip(hot * 1.5, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - h) + (np.array([1., .42, .06]) * (1 - h * .6) + np.array([1., .93, .55]) * h * .6) * h; im = img(a)
        fire = cut('r2_inferno', (0, int(load('r2_inferno').height * .60), int(load('r2_inferno').width * .24), int(load('r2_inferno').height * .82)), lambda a, h: (h[..., 1] > .5) & (h[..., 2] > .55) | (h[..., 2] < .35)); w = im.width
        paste(im, fire, w * .11, f - hh * .10, w * .15); paste(im, fire, w * .89, f - hh * .10, w * .15, True)
        if n == 2: paste(im, fire, w * .33, f - hh * .012, w * .15); paste(im, fire, w * .68, f - hh * .012, w * .15, True)
        save(im, f'r{n}_volcano')
    t = arr(load('tube_1')); y = hsv(t[..., :3]); l = t[..., :3].mean(-1); hole = nd.binary_erosion(nd.binary_opening((l < .16) & (np.arange(l.shape[0])[:, None] < l.shape[0] * .55), iterations=2), iterations=2); g = np.clip(nd.gaussian_filter(hole.astype('f4'), 3), 0, 1)[..., None]; yy = np.linspace(0, 1, l.shape[0])[:, None, None]; t[..., :3] = t[..., :3] * [1.05, .82, .72] * (1 - g) + (np.array([.95, .25, .03]) + np.array([.05, .55, .35]) * np.clip((yy - .28) * 3, 0, 1)) * g; save(t, 'tube_6')
def plaguemortar():
    v = load('r3_venom'); W, H = v.size; green = lambda a, h: (h[..., 0] > .2) & (h[..., 0] < .45) & (h[..., 1] > .28) | (a[..., :3].min(-1) > .62)
    big = cut('r2_venom', (int(load('r2_venom').width * .38), int(load('r2_venom').height * .70), int(load('r2_venom').width * .62), int(load('r2_venom').height * .97)), green); small = cut('r3_venom', (int(W * .04), int(H * .58), int(W * .2), int(H * .78)), green); print('flasks', big.size, small.size)
    for n, src, sd in ((1, 'r1_mortar', 5), (2, 'r3_mortar', 6)):
        a = tone(arr(load(src)), [[.05, .07, .05], [.18, .22, .15], [.36, .42, .28], [.58, .64, .45], [.86, .90, .72]], .62); l = a[..., :3].mean(-1); hh, ww = l.shape; f = foot(a); r = np.random.default_rng(sd); slime = np.zeros(l.shape, 'f4'); y0 = int(f * (.40 if n == 1 else .27))
        for x in np.linspace(ww * .24, ww * .76, 9):        # slime runs down from the battlements
            x = int(x + r.normal(0, 7)); L = int(f * r.uniform(.07, .28)); w = r.uniform(4.5, 8.5); c = y0 + int(10 * np.sqrt(max(0, 1 - ((x - ww / 2) / (ww * .33)) ** 2)) * 2.2)
            yy, xx = np.mgrid[0:hh, 0:ww]; t = np.clip((yy - c) / L, 0, 1); slime = np.maximum(slime, ((np.abs(xx - x) < w * (1 - .55 * t)) & (yy >= c) & (yy <= c + L)).astype('f4')); slime = np.maximum(slime, ((xx - x) ** 2 + (yy - c - L) ** 2 < (w * .85) ** 2).astype('f4'))
        s = np.clip(nd.gaussian_filter(slime, 1.) * 1.2, 0, 1) * a[..., 3]; hl = np.clip((s - np.roll(s, 3, 1)) * 2, 0, 1); dk = np.clip((s - np.roll(s, -3, 1)) * 1.6, 0, 1); c = np.array([.43, .80, .16]) * (1 - dk[..., None] * .5) + hl[..., None] * .45; a[..., :3] = a[..., :3] * (1 - .92 * s[..., None]) + c * .92 * s[..., None]; im = img(a); w = ww
        paste(im, small, w * .13, f - hh * .09, w * .15); paste(im, big, w * .84, f - hh * .05, w * .24); paste(im, small, w * .69, f - hh * .01, w * .13, True)
        if n == 2: paste(im, big, w * .28, f - hh * .02, w * .22, True)
        save(im, f'r{n}_plaguemortar')
    t = arr(load('tube_1')); t[..., :3] = t[..., :3] * [.72, .92, .56] + [.01, .04, .0]; l = t[..., :3].mean(-1); hole = nd.binary_erosion(nd.binary_opening((l < .16) & (np.arange(l.shape[0])[:, None] < l.shape[0] * .55), iterations=2), iterations=2); g = np.clip(nd.gaussian_filter(hole.astype('f4'), 2.5), 0, 1)[..., None]; yy = np.linspace(0, 1, l.shape[0])[:, None, None]; t[..., :3] = t[..., :3] * (1 - g) + (np.array([.10, .28, .04]) + np.array([.38, .60, .12]) * np.clip((yy - .26) * 3, 0, 1)) * g; save(t, 'tube_7')
def blizzard():
    for n in (1, 2):
        a = arr(load(f'r{n}_cyclone')); a = swap(a, .0, .17, .54, .62, 1.12, .50, .42); a = swap(a, .93, 1., .56, .75, 1.1, .4, .2); a = tone(a, [[.07, .10, .16], [.24, .32, .44], [.48, .60, .72], [.76, .87, .94], [.97, .99, 1.]], .38); l = a[..., :3].mean(-1); up = np.clip((nd.gaussian_filter(l, 1) - np.roll(nd.gaussian_filter(l, 1), 5, 0) - .08) * 4, 0, 1) * (np.arange(l.shape[0])[:, None] > l.shape[0] * .33); s = (np.clip(nd.gaussian_filter(nd.maximum_filter(up, (4, 6)), .9), 0, .85) * a[..., 3])[..., None]; a[..., :3] = a[..., :3] * (1 - s) + np.array([.95, .985, 1.]) * s; save(a, f'r{n}_blizzard')
def sunlens():
    for n in (1, 2):
        a = arr(load(f'r{n}_prism')); h = hsv(a[..., :3]); H_, W_ = h.shape[:2]; yy, xx = np.mgrid[0:H_, 0:W_]; cr = (a[..., 2] > a[..., 0] - .02) & (h[..., 2] > .42) & (a[..., 3] > .3) & (yy < H_ * .74); cr = nd.binary_closing(nd.binary_opening(cr, iterations=1), iterations=3); lab, k = nd.label(cr); sz = nd.sum(cr, lab, range(1, k + 1)); cr = np.isin(lab, 1 + np.where(sz > 90)[0]); w = np.clip(nd.gaussian_filter(cr.astype('f4'), 1.) * 1.3, 0, 1)[..., None]; l = a[..., :3].mean(-1, keepdims=True); t = np.clip((l - .25) / .75, 0, 1); sun = np.where(t < .5, np.array([.80, .22, .02]) * (1 - t * 2) + np.array([1., .62, .10]) * t * 2, np.array([1., .62, .10]) * (2 - t * 2) + np.array([1., .98, .78]) * (t * 2 - 1)); a[..., :3] = a[..., :3] * (1 - w) + sun * w; g = nd.gaussian_filter(w[..., 0], 12)[..., None]; a[..., :3] += g * np.array([.42, .20, .04]) * (1 - w); a[..., :3] *= [1.04, 1., .92]; save(a, f'r{n}_sunlens')
def eternity():
    for n, up, lo in ((1, 'r2_chronos', 'r2_reactor'), (2, 'r3_chronos', 'r3_reactor')):
        c, b = load(up), load(lo); u = c.crop((0, 0, c.width, int(c.height * (.40 if n == 1 else .42)))); base = b.crop((0, int(b.height * (.20 if n == 1 else .34)), b.width, b.height)); m = arr(u)[..., 3]; keep = np.zeros(m.shape, bool); keep[:] = m > .3; lab, k = nd.label(keep); q = lab == 1 + np.argmax(nd.sum(keep, lab, range(1, k + 1))); ua = arr(u); ua[..., 3] *= q; u = img(ua).crop(img(ua).getchannel('A').getbbox()); z = b.width * (.50 if n == 1 else .62) / u.width; u = u.resize((int(u.width * z), int(u.height * z)), Image.LANCZOS); lap = int(b.width * (.10 if n == 1 else .13)); W_ = b.width; H_ = u.height + base.height - lap; o = Image.new('RGBA', (W_, H_)); o.alpha_composite(base, (0, H_ - base.height)); sh = Image.new('RGBA', o.size); o.alpha_composite(sh); o.alpha_composite(u, ((W_ - u.width) // 2, 0)); a = arr(o); a = swap(a, .44, .60, .76, .82, 1.12, .28, .38); save(a, f'r{n}_eternity')
if __name__ == '__main__':
    for f in (sys.argv[1:] or ['volcano', 'plaguemortar', 'blizzard', 'sunlens', 'eternity']): globals()[f]()
