"""Ages the interface wood: ash grey instead of red-brown, dry pale grain, moss where it is damp.
   usage: python -I tools/old_wood.py <folder with the fresh wood.webp, burl.webp, beam.webp> <out folder>"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
for name, damp in (('wood', .9), ('burl', .55), ('beam', .8)):
    a = np.array(Image.open(f'{sys.argv[1]}/{name}.webp').convert('RGB')).astype(float) / 255; h, w = a.shape[:2]; rng = np.random.default_rng(3)
    l = a @ [.35, .5, .15]; l = (l - l.min()) / (np.percentile(l, 99.5) - l.min()); f = lambda s, k=1.: (lambda q: q / q.std())(nd.gaussian_filter(rng.standard_normal((h, w)), (s, s * k), mode='wrap'))
    grain = .55 * f(.6, 14) + .45 * f(1.4, 30); t = np.clip(.10 + .62 * np.clip(l, 0, 1.1) ** .9 + .030 * grain + .03 * f(60), 0, 1)[..., None]
    dark, mid, pale = (np.array(c) / 255. for c in ((22, 19, 17), (84, 75, 66), (150, 139, 123))); o = np.where(t < .5, dark + (mid - dark) * t * 2, mid + (pale - mid) * (t - .5) * 2) * .82 + a * .10
    crack = np.clip((grain - 2.15) / .7, 0, 1)[..., None] * .5; o = o * (1 - crack)
    wet = np.clip((.42 - l) / .3, 0, 1); m = np.clip((f(26, 1.8) * .6 + f(7, 1.5) * .45 + f(2) * .30 + wet * 1.1 - 1.75) / .55, 0, 1) * damp; m = nd.gaussian_filter(m, .5, mode='wrap')[..., None]
    lit = np.clip(.5 + .28 * f(.8)[..., None] + .14 * f(3)[..., None], 0, 1); moss = np.array([34, 44, 22]) / 255. * (1 - lit) + np.array([98, 116, 56]) / 255. * lit; sh = np.clip(nd.gaussian_filter(m[..., 0], 2, mode='wrap') - m[..., 0], 0, 1)[..., None]
    o = (o * (1 - sh * .5)) * (1 - m * .86) + moss * m * .86
    Image.fromarray((np.clip(o, 0, 1) * 255 + .5).astype('u1')).save(f'{sys.argv[2]}/{name}.webp', quality=88, method=6)
