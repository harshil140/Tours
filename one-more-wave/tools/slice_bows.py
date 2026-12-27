"""The four elemental bows: python3 -I tools/slice_bows.py <dir>   (tower_ and bow_ fire|frost|storm|venom .png on white)
   become r1_<type>.webp, the stone foot 380 px wide and centred like every other tower, and rw_<type>.webp, 480 px wide."""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
D = sys.argv[1]; OUT = os.environ.get('OMW_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
NAME = {'fire': 'dragonbow', 'frost': 'winterbow', 'storm': 'stormlance', 'venom': 'serpentbow'}
def cut(im, holes, glow=None):
    c = np.asarray(im.convert('RGB')).astype(float); lo = c.min(-1); hi = c.max(-1); paper = (lo > 238) & (hi - lo < 10); lab, n = nd.label(paper); size = nd.sum(paper, lab, range(1, n + 1)); edge = set(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
    gone = np.isin(lab, [i + 1 for i in range(n) if i + 1 in edge or size[i] > holes]); d = nd.distance_transform_edt(~gone); al = np.where(gone, 0, np.where(d < 4, np.clip((255 - lo) / 120, 0, 1), 1.))
    if glow: x0, y0, y1 = glow; al[y0:y1, x0:] = np.where(d[y0:y1, x0:] < 90, np.clip((255 - lo[y0:y1, x0:]) / 170, 0, 1), al[y0:y1, x0:])          # light round the burning head: it was painted over white, so the white is taken out again
    out = np.where(al[..., None] > .02, (c - 255 * (1 - al[..., None])) / np.maximum(al[..., None], .02), 0); lab, n = nd.label(al > .4); size = nd.sum(al > .4, lab, range(1, n + 1)); keep = nd.binary_dilation(np.isin(lab, 1 + np.flatnonzero(size > 500)), iterations=30 if glow else 5)
    return np.dstack([np.clip(out, 0, 255), al * keep * 255])
def shrink(a, w, h):
    f = a.copy(); f[..., :3] *= f[..., 3:] / 255; f = np.stack([np.asarray(Image.fromarray(f[..., i].astype('float32')).resize((w, h), Image.LANCZOS)) for i in range(4)], -1); al = np.clip(f[..., 3:], 0, 255); return Image.fromarray(np.dstack([np.clip(np.where(al > 1, f[..., :3] / np.maximum(al, 1) * 255, 0), 0, 255), al]).astype('uint8'), 'RGBA')
def crisp(im):                                          # as in slice_real.py: the grain lost in shrinking is drawn again
    f = np.asarray(im).astype(float).copy(); al = f[..., 3] / 255; lum = f[..., :3] @ [.35, .5, .15]; soft = lambda r: nd.gaussian_filter(lum * al, r) / np.maximum(nd.gaussian_filter(al, r), .05); inside = np.clip(nd.gaussian_filter(nd.grey_erosion(al, size=(5, 5)), 1.2), 0, 1)
    f[..., :3] += ((np.clip((lum - soft(1.1)) * .75, -26, 26) + np.clip((lum - soft(9)) * .2, -16, 16)) * inside)[..., None]; return Image.fromarray(np.clip(f, 0, 255).astype('uint8'))
for k, t in NAME.items():
    a = cut(Image.open(f'{D}/tower_{k}.png'), 1e9); ys, xs = np.nonzero(a[..., 3] > 60); y0, y1 = ys.min(), ys.max() + 1; f = np.flatnonzero((a[int(y1 - (y1 - y0) * .12):y1, :, 3] > 90).any(0)); f0, f1 = f[0], f[-1] + 1; mid = (f0 + f1) // 2; half = int(max(mid - xs.min(), xs.max() + 1 - mid)) + 4; z = 380 / (f1 - f0)
    b = np.pad(a, ((0, 0), (400, 400), (0, 0)))[y0:y1, 400 + mid - half:400 + mid + half]; im = crisp(shrink(b, round(b.shape[1] * z), round(b.shape[0] * z))); im.save(f'{OUT}/r1_{t}.webp', quality=90, method=6)
    a = cut(Image.open(f'{D}/bow_{k}.png'), 1500, (1690, 880, 1170) if k == 'fire' else None); ys, xs = np.nonzero(a[..., 3] > 60); b = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; w = crisp(shrink(b, 480, round(b.shape[0] * 480 / b.shape[1]))); w.save(f'{OUT}/rw_{t}.webp', quality=90, method=6); print(t, im.size, w.size, 'top row', y0)
