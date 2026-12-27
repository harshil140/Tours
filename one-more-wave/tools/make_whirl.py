# The Sky Stag's whirlwind: hundreds of soft streaks of wind running round a funnel, sixteen pictures that close into a loop. python tools/make_whirl.py <out folder>
import sys, numpy as np; from PIL import Image, ImageDraw, ImageFilter
rng = np.random.default_rng(7); N, W, H, Q = 16, 256, 320, 2
hs = rng.beta(1.15, 1.0, 620); a0 = rng.uniform(0, 2 * np.pi, 620); ln = rng.uniform(.5, 1.7, 620); jit = rng.normal(1, .09, 620); wd = rng.uniform(1.5, 8, 620); dark = rng.random(620) < .3; turns = np.where(hs < .4, 2, 1)
sheet = Image.new('RGBA', (W * 4, H * 4))
for f in range(N):
    t = f / N * 2 * np.pi; back, front = [np.zeros((H * Q, W * Q, 4)) for _ in range(2)]; L = [Image.new('RGBA', (W * Q, H * Q), (225, 248, 246, 0)) for _ in range(2)]; D = [ImageDraw.Draw(l, 'RGBA') for l in L]
    order = np.argsort(dark)[::-1]
    for i in order:
        h = hs[i]; r = (9 + 92 * h ** 1.35) * jit[i]; cy = H - 18 - h * 262; cx = W / 2 + np.sin(t + h * 4.2) * 9 * h ** .6
        for s in range(9):
            q = s / 8; a = a0[i] + t * turns[i] - q * ln[i]; b = a - ln[i] / 8; fade = np.sin(np.pi * min(1, .12 + q * .88)) ** 1.0; z = np.sin((a + b) / 2)
            al = (.62 if z > 0 else .3) * fade * (.55 + .45 * abs(np.cos(a)) ** 2) * (1 if h < .9 else (1 - h) / .1) * (.75 if dark[i] else 1); col = (92, 142, 152) if dark[i] else (236, 253, 251)
            p = [(cx + np.cos(u) * r, cy + np.sin(u) * r * .27) for u in (a, b)]; D[int(z > 0)].line([(x * Q, y * Q) for x, y in p], fill=col + (int(255 * al),), width=max(1, round(wd[i] * Q * (.5 + h * .7) * (1.25 if dark[i] else .8))))
    im = Image.new('RGBA', (W * Q, H * Q), (150, 200, 206, 0)); core = ImageDraw.Draw(im)
    for h in np.linspace(0, .93, 60): r = (9 + 88 * h ** 1.35) * Q; cy = (H - 18 - h * 262) * Q; cx = (W / 2 + np.sin(t + h * 4.2) * 9 * h ** .6) * Q; core.ellipse((cx - r, cy - r * .27, cx + r, cy + r * .27), fill=(150, 200, 206, round(80 * (1 - h * .55))))
    im = im.filter(ImageFilter.GaussianBlur(6 * Q))
    for l in L:
        v = np.array(l.filter(ImageFilter.GaussianBlur(1.5 * Q))).astype(float); g = np.array(l).astype(float); p, o = [np.concatenate([m[..., :3] * m[..., 3:] / 255, m[..., 3:]], -1) for m in (v, g)]; m = o * .4 + p * .85; m[..., 3] = np.minimum(m[..., 3], 255); m[..., :3] = np.where(m[..., 3:] > 0, m[..., :3] / np.maximum(m[..., 3:], 1) * 255, 225); im.alpha_composite(Image.fromarray(np.clip(m, 0, 255).astype('uint8')))
    sheet.paste(im.resize((W, H), Image.LANCZOS), (f % 4 * W, f // 4 * H))
sheet.save(sys.argv[1] + '/j_whirl.webp', quality=80, method=6); print(sheet.size)
