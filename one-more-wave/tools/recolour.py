"""Interim art for the dire hound (from the runner) and the pavise bearer (from the warden) until they get pictures of their own.
   usage: python tools/recolour.py"""
import os, numpy as np
from PIL import Image
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
def hsv(a): return np.asarray(Image.fromarray(a[..., :3]).convert('HSV')).astype('f4')
for src, dst in (('runner', 'hound'), ('shield', 'pavise')):
    for k in ('', 'a_', 'x_', 'd_'):
        im = Image.open(os.path.join(P, f'{k}{src}.webp')).convert('RGBA'); a = np.asarray(im); h = hsv(a); c = a[..., :3].astype('f4') / 255; l = c @ [.3, .59, .11]
        if dst == 'hound':   # charcoal coat, embers where the fur was brightest
            e = np.clip((l - .42) / .3, 0, 1)[..., None]; o = np.stack([l * .5, l * .46, l * .52], -1) * (1 - e) + np.stack([.35 + l, l * .55, l * .16], -1) * e; keep = (h[..., 1] < 60) & (l > .5); o[keep] = c[keep]
        else:                # the cold runes turn to gold, the steel to bronze
            cold = np.clip((c[..., 2] - c[..., 0]) * 5 - .4, 0, 1)[..., None]; g = np.stack([l * 1.35 + .12, l * 1.02 + .04, l * .42], -1); b = np.stack([l * 1.5, l * 1.18, l * .84], -1); o = b * (1 - cold) + g * cold
        Image.fromarray(np.dstack([(np.clip(o, 0, 1) * 255).astype('u1'), a[..., 3]])).save(os.path.join(P, f'{k}{dst}.webp'), quality=82, method=6, alpha_quality=88)
