"""The Dragon's second power, Three Breaths: fire, poison and frost chase each other in a ring. Her own painted breaths (j_*.webp), bent round a circle.
   python tools/make_threebreaths.py"""
import os, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted'); N = 960; y, x = np.mgrid[0:N, 0:N]; u, v = (x + .5) / N * 2 - 1, (y + .5) / N * 2 - 1; r, a = np.hypot(u, v), np.arctan2(v, u)
back = np.array([16, 26, 30.]) + np.exp(-(r / .5) ** 2)[..., None] * np.array([46, 62, 58.]); out = back.copy()
for i, (name, cell) in enumerate((('flame', 5), ('plaguefire', 5), ('frost', 5))):
    im = np.asarray(Image.open(f'{P}/j_{name}.webp').convert('RGBA')).astype('f4'); W, H = 512, 192; im = im[cell // 4 * H:(cell // 4 + 1) * H, cell % 4 * W:(cell % 4 + 1) * W]; im = np.dstack([im[..., :3] * im[..., 3:] / 255, im[..., 3]])
    q = ((a - i * 2 * np.pi / 3 + 1.2) % (2 * np.pi)) / (2 * np.pi * .47)                  # 0 at the thin start, 1 past the round head
    mid = .4 + .22 * q; wide = 1.25 + .1 * q                                                # the tongue drifts outward as it runs
    X, Y = q * W * .9, (.5 - (r - mid) / wide) * H; s = np.dstack([nd.map_coordinates(im[..., c], [Y, X], order=1, cval=0) for c in range(4)]) * (np.clip(q / .3, 0, 1) * (q < 1.1) * (r > .05))[..., None]
    glow = nd.gaussian_filter(s[..., :3], (26, 26, 0)); out = out + glow * .75; al = np.clip(s[..., 3:] / 255 * 1.12, 0, 1); out = out * (1 - al) + np.clip(s[..., :3] * 1.12, 0, 255)
out = out + np.exp(-(r / .2) ** 2)[..., None] * np.array([52, 60, 44.])
al = np.clip((1 - r) / .05, 0, 1) * 255
Image.fromarray(np.dstack([out.clip(0, 255), al]).astype('u1')).resize((240, 240), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 40, 2)).save(f'{P}/i_threebreaths.webp', quality=92, method=6)
