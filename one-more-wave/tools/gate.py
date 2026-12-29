"""Set the citadel picture into its ground: gate.webp -> gate_<map>.webp. The clean rim of the terrace is cut by ragged earth and blades of grass
(the map shows through there, where scene.py banks earth against it), the foot is darkened and stained, on the snow map every ledge of it is dusted."""
import os, sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
for ID in sys.argv[1:] or ('citadel', 'gorge', 'temple', 'blossom', 'lagoon', 'monsoon', 'desert', 'autumn', 'ruins', 'winter', 'sky', 'harbour', 'garden'):      # name one land to leave the others as they are
    im = np.asarray(Image.open(P + '/gate.webp').convert('RGBA')).astype('f4') / 255; k = 2; im = nd.zoom(im, (k, k, 1), order=3).clip(0, 1); h, w = im.shape[:2]; rgb, al = im[..., :3].copy(), im[..., 3].copy(); r = np.random.default_rng(4)
    yy, xx = np.mgrid[0:h, 0:w]; blue = (rgb[..., 2] > rgb[..., 0] * 1.35) & (al > .1) & (yy < h * .3); al[nd.binary_dilation(blue, iterations=3 * k) & (rgb[..., 0] < rgb[..., 2] * 1.05) & (yy < h * .3)] = 0      # the game flies its own pennants
    solid = al > .5; low = np.where(solid.any(0), h - 1 - solid[::-1].argmax(0), 0).astype('f4'); u = np.arange(w) / w
    rim = low > h * .72; low = np.where(rim, low, h * .8); low = nd.gaussian_filter1d(low, 3)
    n = lambda sg: (lambda q: q / q.std())(nd.gaussian_filter1d(r.standard_normal(w), sg))
    steps = np.clip(np.minimum((u - .07) / .05, (.48 - u) / .05), 0, 1)                    # the stair stays clear
    up = (17 + 7 * n(26) + 4 * n(7)).clip(3, 40) * k * (1 - .8 * steps); up += np.clip((abs(u - .5) - .4) / .1, 0, 1) * 7 * k
    edge = low - up; cut = np.clip((yy - edge[None]) / 3 + .5, 0, 1)
    if ID not in ('gorge', 'winter', 'desert'):                                                      # blades
        for _ in range(560):
            x = r.uniform(4, w - 4); i = int(x)
            if steps[i] > .3 and r.random() < .8: continue
            t = r.uniform(5, 17) * k * (1 - .5 * steps[i]); ln = r.normal(0, 4) * k; y0 = edge[i] + 4; q = np.linspace(0, 1, 40)
            for z in q:
                X = x + ln * z * z; Y = y0 - t * z; rad = 1.5 * k * (1 - z) + .3; a, b = int(X - 4), int(Y - 4)
                if a < 0 or b < 0 or a + 9 > w or b + 9 > h: continue
                d = np.hypot(xx[b:b + 9, a:a + 9] - X, yy[b:b + 9, a:a + 9] - Y); cut[b:b + 9, a:a + 9] = np.maximum(cut[b:b + 9, a:a + 9], np.clip(rad - d + .5, 0, 1))
    dep = np.clip(1 - (edge[None] - yy) / (46 * k), 0, 1) * (yy > h * .74); blot = nd.gaussian_filter(r.standard_normal((h, w)), 7 * k); blot /= blot.std(); spk = nd.gaussian_filter(r.standard_normal((h, w)), 1.4 * k); spk /= spk.std()
    rgb *= (1 - .5 * dep ** 2.2)[..., None]; lum = rgb.mean(2, keepdims=True)
    if ID == 'desert':                                                                    # sandstone in the sun, drifts of sand on the foot
        dull = 1 - np.clip((rgb.max(2) - rgb.min(2) - .3) * 5, 0, 1); dull *= np.clip((rgb[..., 0] * 1.12 - rgb[..., 2]) * 12, 0, 1); w_ = (.78 * dull)[..., None]; rgb = rgb * (1 - w_) + (lum * np.array([1.85, 1.52, 1.1])).clip(0, 1) * w_
        f = (np.clip(dep * 1.25 + .3 * blot + .12 * spk - .3, 0, 1) * .85)[..., None]; rgb = rgb * (1 - f) + np.array([.9, .7, .45]) * (.62 + .5 * lum) * f
    elif ID not in ('gorge', 'winter'):
        f = (np.clip(dep * 1.1 + .28 * blot + .12 * spk - .45, 0, 1) * .62)[..., None]; rgb = rgb * (1 - f) + (lum * ([1.02, .98, .5] if ID == 'citadel' else [.7, .98, .42]) + [.02, .03, 0]) * f                      # moss and earth creeping up
        g = (np.clip(.5 * blot + .3 * spk - .1, 0, 1) * .3 * (yy > h * .74))[..., None]; rgb = rgb * (1 - g) + lum * np.array([1.12, .98, .74]) * g
    else:
        top = nd.gaussian_filter(lum[..., 0], 2 * k); ledge = np.clip((nd.shift(top, (-5 * k, 0), order=1, mode='nearest') * -1 + top) * 7, 0, 1); flat = (yy > h * .77) & (yy < edge[None])
        f = np.clip(ledge * .95 + flat * np.clip(.55 + .4 * blot + .15 * spk, 0, .9) * np.clip((lum[..., 0] - .2) * 3.2, 0, 1) + dep * np.clip(.2 + .3 * blot, 0, .5), 0, .94)[..., None]
        f *= (1 - np.clip((rgb.max(2) - rgb.min(2) - .3) * 5, 0, 1))[..., None]                                       # not on cloth, gold or light
        rgb = rgb * (1 - f) + (np.array([.86, .91, 1.]) * (.62 + .45 * lum)).clip(0, 1) * f
    out = np.dstack([rgb, al * (1 - cut)]).clip(0, 1); o = Image.fromarray((out * 255 + .5).astype('u1')); o.save(f'{P}/gate_{ID}.webp', quality=88, method=6); print(ID, o.size, os.path.getsize(f'{P}/gate_{ID}.webp'))
