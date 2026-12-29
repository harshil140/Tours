"""The six class cards: src/art/i_card_<class>.webp. python tools/cards.py, after heroes.py portrait (needs VR_WORK/card_<weapon>.png)"""
import os, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(H, '..', 'src', 'art'); W = os.environ['VR_WORK']
MG = json.load(open(os.path.join(H, '..', 'src', 'magic.json'))); SH = Image.open(os.path.join(A, 'magic.webp')).convert('RGBA')
WHO = {'blade': ('greatsword', '#8a4ae8', ('cut4', 1.25, .12, -.02, -30)), 'hammer': ('hammer', '#e08a1a', ('crack1', 1.2, 0, .3, 0)), 'assassin': ('daggers', '#d02a50', ('cut3', 1.1, 0, .05, 60)), 'ranger': ('bow', '#2f9a58', ('fog1', 1.5, 0, .1, 0)), 'mage': ('stormstaff', '#2a72d8', ('vortex', 1.3, 0, -.08, 0)), 'wanderer': ('lantern', '#d8703a', ('fog1', 1.5, 0, .1, 0)), 'fortune': ('crescent', '#d8a81a', ('hit3', 1.5, 0, -.05, 0)), 'warlock': ('voidorb', '#1f8a4a', ('fog0', 1.5, 0, .1, 0))}
CW, CH = 330, 440; rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
def magic(k, w, c):
    x, y, ww, hh = MG[k][:4]; im = SH.crop((x, y, x + ww, y + hh)); a = np.asarray(im).astype(float); l = a[..., :3].max(-1) / 255; al = a[..., 3] / 255 * l; o = np.dstack([c + (255 - c) * (l[..., None] ** 2) * .8, al * 255]).clip(0, 255).astype('uint8'); im = Image.fromarray(o); s = w / max(im.size); return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
def card(c, n, hue, fx):
    b = rgb(hue); y, x = np.mgrid[:CH, :CW]; d = np.hypot((x - CW / 2) / CW, (y - CH * .42) / CH * 1.1); g = np.clip(1 - d * 1.55, 0, 1)[..., None]; bg = b * .16 + b * 1.0 * g ** 1.3 + 60 * g ** 4; o = Image.fromarray(np.dstack([bg, np.full((CH, CW), 255.)]).clip(0, 255).astype('uint8'))
    def lay(im, cx, cy): o.alpha_composite(im, (0, 0)) if False else o.paste(Image.alpha_composite(o.crop((round(cx - im.width / 2), round(cy - im.height / 2), round(cx - im.width / 2) + im.width, round(cy - im.height / 2) + im.height)).convert('RGBA'), im), (round(cx - im.width / 2), round(cy - im.height / 2)))
    k = 'rune' if 'rune' in MG else [q for q in MG if q.startswith('rune')][0]; lay(magic(k, CW * 1.12, b), CW / 2, CH * .42); m = magic(fx[0], CW * fx[1], b).rotate(fx[4], expand=True, resample=Image.BICUBIC); lay(m, CW * (.5 + fx[2]), CH * (.45 + fx[3]))
    h = Image.open(os.path.join(W, 'card_%s.png' % n)); s = min(CW * 1.02 / h.width, CH * .84 / h.height); s = max(s, CH * .62 / h.height); h = h.resize((round(h.width * s), round(h.height * s)), Image.LANCZOS); al = h.getchannel('A').filter(ImageFilter.GaussianBlur(9)); gl = Image.new('RGBA', h.size, tuple(int(v) for v in b * .4 + 150) + (0,)); gl.putalpha(al.point(lambda v: int(v * .55))); lay(gl, CW / 2, CH * .53); lay(h, CW / 2, CH * .53)
    v = np.clip((y / CH - .74) / .26, 0, 1)[..., None] ** 1.2; a = np.asarray(o).astype(float); a[..., :3] = a[..., :3] * (1 - v * .8) + b * .1 * v * .8; o = Image.fromarray(a.clip(0, 255).astype('uint8'))
    z = 3; m = Image.new('L', (CW * z, CH * z), 0); ImageDraw.Draw(m).rounded_rectangle((3 * z, 3 * z, (CW - 3) * z, (CH - 3) * z), 34 * z, fill=255); fr = Image.new('RGBA', (CW * z, CH * z)); dr = ImageDraw.Draw(fr)
    for t, col in ((0, (62, 38, 20)), (3, (232, 184, 92)), (11, (120, 78, 30)), (14, (250, 220, 140)), (16, (40, 24, 40))): dr.rounded_rectangle(((3 + t) * z, (3 + t) * z, (CW - 3 - t) * z, (CH - 3 - t) * z), max(4, 34 - t) * z, outline=col + (255,), width=(4 if t < 14 else 2) * z + 6)
    fr = fr.resize((CW, CH), Image.LANCZOS); o.putalpha(m.resize((CW, CH), Image.LANCZOS)); o = Image.alpha_composite(o, fr); o.resize((195, 260), Image.LANCZOS).save(os.path.join(A, 'i_card_%s.webp' % c), quality=90, method=6)
for c, (n, hue, fx) in WHO.items():
    if os.path.exists(os.path.join(W, 'card_%s.png' % n)): card(c, n, hue, fx); print('card', c)
