"""The Frost Mortar's look, out of the player's own painted towers: python tools/make_frostmortar.py
   The mortar's walls in frosted stone, snow on its battlements, the ice tower's crystals round its foot and between its merlons, a silver pot with a rim of ice."""
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
P = 'src/painted/'; load = lambda n: Image.open(P + n + '.webp').convert('RGBA')
def ice(im, k=1.):                                        # stone and wood turn to blue-grey frost; light and shade stay as painted
    a = np.asarray(im).astype('f4') / 255; l = a[..., :3] @ [.3, .59, .11]; m = a[..., 3] > .5; lo, hi = np.percentile(l[m], [2, 98]); t = np.clip((l - lo) / (hi - lo), 0, 1) ** 1.05
    ramp = np.array([[.05, .08, .15], [.16, .24, .36], [.33, .45, .59], [.56, .70, .82], [.88, .95, 1.]]); x = t * 4; i = np.minimum(x.astype(int), 3); f = (x - i)[..., None]; c = ramp[i] * (1 - f) + ramp[i + 1] * f
    a[..., :3] = a[..., :3] * (1 - .86 * k) + c * .86 * k; return a
def snow(a, seed, amount=.5):                             # settles where something bright lies just under something dark: the upper edges
    l = nd.gaussian_filter(a[..., :3].mean(-1) * a[..., 3], 1.2); up = np.clip((l - np.roll(l, 6, 0) - .1) * 4, 0, 1); r = nd.gaussian_filter(np.random.default_rng(seed).standard_normal(l.shape), 7); r = np.clip(r / r.std() * .6 + amount, 0, 1); s = (nd.gaussian_filter(nd.maximum_filter(up * r, (5, 7)), 1.) * a[..., 3])[..., None]; s = np.clip(s * 1.5, 0, .94); a[..., :3] = a[..., :3] * (1 - s) + np.array([.95, .985, 1.]) * s; return a
def crystals(name, box):                                  # cut a cluster out of the ice tower: only what is clearly blue
    im = np.asarray(load(name).crop(box)).astype('f4') / 255; mx, mn = im[..., :3].max(-1), im[..., :3].min(-1); blue = (im[..., 2] - im[..., 0] > .10) & (im[..., 2] >= im[..., 1] - .02) & (im[..., 3] > .4) | (mn > .8) & (im[..., 3] > .4)
    blue = nd.binary_opening(blue, iterations=1); lab, n = nd.label(nd.binary_closing(blue, iterations=3)); keep = lab == (1 + np.argmax(nd.sum(blue, lab, range(1, n + 1)))); keep = nd.binary_fill_holes(keep); im[..., 3] *= im[..., 2] > im[..., 0] - .02; im[..., 3] *= np.clip(nd.gaussian_filter(keep.astype('f4'), .9) * 1.5 - .25, 0, 1); q = Image.fromarray((im * 255).clip(0, 255).astype('u1')); return q.crop(q.getchannel('A').getbbox())
def paste(base, c, x, foot, w, flip=False):               # x: middle, foot: where it stands
    if flip: c = c.transpose(Image.FLIP_LEFT_RIGHT)
    h = round(c.height * w / c.width); c = c.resize((round(w), h), Image.LANCZOS); sh = Image.new('RGBA', base.size); s = Image.new('RGBA', c.size, (8, 22, 48, 0)); s.putalpha(c.getchannel('A').point(lambda v: v // 2)); sh.paste(s, (round(x - w / 2 + 4), round(foot - h + 5)), s); base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(4))); o = Image.new('RGBA', base.size); o.paste(c, (round(x - w / 2), round(foot - h))); base.alpha_composite(o)
if __name__ == '__main__':
    f1, f2 = load('r1_frost'), load('r2_frost'); W, H = f2.size; big = crystals('r2_frost', (int(W * .66), int(H * .56), W, int(H * .92))); small = crystals('r2_frost', (0, int(H * .5), int(W * .27), int(H * .95))); top = crystals('r2_frost', (int(W * .28), 0, int(W * .72), int(H * .30))); print(big.size, small.size, top.size)
    for n, src, sd in ((1, 'r1_mortar', 4), (2, 'r3_mortar', 9)):
        a = snow(ice(load(src), .8), sd, .12); im = Image.fromarray((a * 255).clip(0, 255).astype('u1')); pad = Image.new('RGBA', im.size); pad.alpha_composite(im); im = pad; w, h = im.size
        m = np.asarray(im)[..., 3] > 128; foot = np.where(m.any(1))[0][-1]
        if n == 1: paste(im, small, w * .13, foot - h * .10, w * .19); paste(im, big, w * .80, foot - h * .03, w * .28); paste(im, small, w * .33, foot - h * .015, w * .15, True)
        else: paste(im, small, w * .12, foot - h * .08, w * .2); paste(im, big, w * .83, foot - h * .045, w * .33); paste(im, big, w * .24, foot - h * .012, w * .22, True); paste(im, small, w * .60, foot - h * .008, w * .17)
        im.save(f'{P}r{n}_frostmortar.webp', quality=93, method=6)
    t = load('tube_1'); a = np.asarray(t).astype('f4') / 255; l = a[..., :3] @ [.3, .59, .11]; yellow = (a[..., 0] - a[..., 2] > .12)[..., None]; cold = np.stack([l * .78 + .10, l * .95 + .17, l * 1.05 + .28], -1); steel = np.stack([l * 1.5 + .06, l * 1.62 + .10, l * 1.8 + .17], -1); a[..., :3] = np.where(yellow, cold, np.where((l < .07)[..., None], a[..., :3] * .6 + np.array([.02, .07, .13]), steel)); a = snow(a, 3, .1); Image.fromarray((a * 255).clip(0, 255).astype('u1')).save(P + 'tube_5.webp', quality=94, method=6)
