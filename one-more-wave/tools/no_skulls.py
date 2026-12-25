"""python3 -I tools/no_skulls.py  The owner wants no skulls anywhere: covers those painted on the necromancer's portrait and two towers with soul orbs.
Run once after a fresh slice of the art packs (it works on src/painted in place)."""
import os, colorsys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
load = lambda n: Image.open(os.path.join(D, n + '.webp')).convert('RGBA')
def save(im, n): im.save(os.path.join(D, n + '.webp'), quality=88, method=6, alpha_quality=90)
def orb(px, core, mid, edge):
    """a glass sphere with a bright heart, dark outline and a highlight, like the painted ones"""
    k = 4; n = px * k; y, x = np.mgrid[0:n, 0:n]; r = np.hypot(x - n / 2, y - n / 2) / (n / 2); h = np.hypot(x - n * .42, y - n * .56) / (n / 2)
    c = [np.array(v, float) for v in (core, mid, edge)]; t = np.clip(h, 0, 1)[..., None]
    rgb = np.where(t < .45, c[0] + (c[1] - c[0]) * t / .45, c[1] + (c[2] - c[1]) * (t - .45) / .55); rgb[r > .86] = (24, 14, 26)
    im = Image.fromarray(np.dstack([rgb, np.where(r < .98, 255, 0)]).astype('uint8'), 'RGBA'); g = Image.new('RGBA', (n, n)); d = ImageDraw.Draw(g)
    d.ellipse([n * .24, n * .18, n * .46, n * .34], fill=(255, 255, 255, 215)); d.arc([n * .16, n * .16, n * .84, n * .84], 20, 100, fill=(255, 255, 255, 120), width=n // 26)
    d.line([(n * .5, n * .3), (n * .42, n * .5), (n * .56, n * .56), (n * .48, n * .78)], fill=(255, 255, 255, 190), width=n // 24); im.alpha_composite(g.filter(ImageFilter.GaussianBlur(k * .5)))
    return im.resize((px, px), Image.LANCZOS)
VIO, GRN = ((250, 238, 255), (176, 104, 255), (66, 24, 128)), ((248, 255, 214), (150, 226, 44), (44, 92, 14))
def put(name, spots, pal):
    im = load(name)
    for x, y, px in spots:
        g = Image.new('RGBA', im.size); ImageDraw.Draw(g).ellipse([x - px * .75, y - px * .75, x + px * .75, y + px * .75], fill=pal[1] + (120,)); g = g.filter(ImageFilter.GaussianBlur(px * .16))
        a = np.array(g); a[..., 3] = np.minimum(a[..., 3], np.array(im)[..., 3]); im.alpha_composite(Image.fromarray(a)); im.alpha_composite(orb(px, *pal), (round(x - px / 2), round(y - px / 2)))
    save(im, name)
put('bone', [(96, 81, 58), (76, 199, 34), (138, 193, 29)], VIO); put('plaguecrypt', [(122, 82, 70)], GRN)
save(orb(96, *VIO), 'o_soul'); save(orb(96, *GRN), 'o_spore')
# the shoulder: cloth of the hooded stranger, dyed violet, laid over the bone
p, f = load('p_necromancer'), load('p_fate'); a = np.array(f).astype(float); lum = a[..., :3].max(2) / 255
dye = np.dstack([np.clip(lum * c, 0, 255) for c in (150, 74, 214)] + [np.full(lum.shape, 255.)]).astype('uint8'); cloth = Image.fromarray(dye).crop((40, 148, 175, 268)); m = Image.new('L', p.size)
ImageDraw.Draw(m).polygon([(-20, 178), (18, 152), (66, 146), (108, 160), (124, 196), (118, 220), (84, 226), (60, 262), (30, 262), (-20, 246)], fill=255); m = m.filter(ImageFilter.GaussianBlur(3.5))
lay = Image.new('RGBA', p.size); lay.paste(cloth.resize((150, 133), Image.LANCZOS), (-12, 142)); p.paste(lay, (0, 0), m); save(p, 'p_necromancer')
