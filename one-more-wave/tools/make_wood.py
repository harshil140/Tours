"""Polished exotic wood for the interface, seamless both ways: python tools/make_wood.py [preview.png]     (needs numpy, scipy, pillow)
Writes src/ui-art/wood.webp (cocobolo: dark flowing figure over red-amber heartwood) and src/ui-art/burl.webp (a calmer, darker burl for small tiles)."""
import os, sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
N = 768; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'ui-art'); yy, xx = np.mgrid[0:N, 0:N] / N
def noise(sx, sy, seed):                                # periodic: filtered in the frequency domain; sx, sy in pixels
    r = np.random.default_rng(seed).standard_normal((N, N)); fy, fx = np.fft.fftfreq(N)[:, None], np.fft.fftfreq(N)[None]
    q = np.fft.ifft2(np.fft.fft2(r) * np.exp(-2 * np.pi ** 2 * ((fx * sx) ** 2 + (fy * sy) ** 2))).real; return q / q.std()
def ramp(t, stops):
    p = [s[0] for s in stops]; c = np.array([[(int(s[1][i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)] for s in stops]); return np.dstack([np.interp(t, p, c[:, k]) for k in range(3)])
def wood(name, rings, sway, eyes, seed, dark, size):
    f = yy * rings + noise(170, 58, seed) * sway + noise(80, 24, seed + 1) * sway * .22 + noise(210, 7, seed + 2) * .13
    rng = np.random.default_rng(seed + 9)
    for _ in range(eyes):                               # the grain flows round small knots
        x, y, r = rng.random(), rng.random(), rng.uniform(.03, .06); dx, dy = (xx - x + .5) % 1 - .5, (yy - y + .5) % 1 - .5; f = f + rng.choice([-1, 1]) * rng.uniform(1.2, 2.4) * np.exp(-((dx / (r * 3.2)) ** 2 + (dy / r) ** 2))
    f = f + noise(30, 2.2, seed + 11) * .05                # no line in wood is drawn with a pen
    p = f % 1; hard = np.clip(.5 + .32 * noise(140, 30, seed + 12) + .3 * np.sin(np.floor(f) * 2.4), .08, 1)      # some years leave a dark line, others hardly any
    late = np.clip((p - .35) / .6, 0, 1) ** 2.4 * np.clip((1 - p) / .10, 0, 1) * hard; fine = .5 + .5 * np.sin(f * 2 * np.pi * 5 + noise(60, 14, seed + 13)); band = .5 + .5 * np.sin(f * 2 * np.pi / 6 + noise(200, 60, seed + 3) * .8)
    fibre = noise(26, .8, seed + 4) * .5 + noise(9, .6, seed + 5) * .35; pores = np.clip((noise(11, .75, seed + 6) - 1.75) / .8, 0, 1)
    t = np.clip(.60 + .20 * (band - .5) * 2 + .085 * fibre + .09 * noise(90, 70, seed + 7) - .07 * fine - .62 * late, 0, 1)
    c = ramp(t, [(0, '#1a0806'), (.2, '#34110b'), (.42, '#5e2412'), (.64, '#87401d'), (.84, '#b0642c'), (1, '#d08f48')])
    silk = np.clip(noise(16, 120, seed + 8) * .5 + noise(40, 160, seed + 10) * .6, -2, 2)      # the shimmer across the grain when polished wood is turned
    h = nd.gaussian_filter(-late * .8 - pores + fibre * .12, .8, mode='wrap'); light = 1 + (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .5
    c = c * (1 - .55 * pores[..., None]) * (1 + .13 * silk[..., None]) * light[..., None] * dark; c = np.clip(c, 0, 1) ** (1 / 2.2)
    im = Image.fromarray((c * 255).astype('uint8')).resize((size, size), Image.LANCZOS); im.save(os.path.join(OUT, name + '.webp'), quality=84, method=6); return im        # the header plates use a 512px copy: src/painted/wood.webp
a, b = wood('wood', 24, 1.5, 3, 4, .62, 768), wood('burl', 18, 2.3, 10, 31, .46, 512)
if len(sys.argv) > 1: im = Image.new('RGB', (1500, 780)); [im.paste(a.resize((500, 500)), (x, y)) for x in (0, 500) for y in (0, 500)]; [im.paste(b.resize((380, 380)), (1010 + x, y)) for x in (0, 380) for y in (0, 380)]; im.save(sys.argv[1])
