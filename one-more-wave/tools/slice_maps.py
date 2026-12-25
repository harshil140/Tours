"""python3 -I tools/slice_maps.py <folder holding a maps pack>
Cuts one land's ground, road, water and sixteen props (m_<land>_*) plus the bridges (m_bridge_0..7) into src/painted."""
import os, sys
from PIL import Image, ImageDraw, ImageFilter
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted'); src = sys.argv[1]
def trim(im): return im.crop(im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
def save(im, n, q=84): im.save(os.path.join(P, 'm_' + n + '.webp'), quality=q, method=6, alpha_quality=90); print(n, im.size, end='  ')
def even(im):
    # a tile repeats, so its lower right corner is covered with a soft-edged piece of the same picture
    w, h = im.size; r = int(w * .055); cx, cy = int(w * .882), int(h * .882); m = Image.new('L', (w, h)); ImageDraw.Draw(m).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    return Image.composite(im.transform(im.size, Image.AFFINE, (1, 0, -int(w * .3), 0, 1, 0)), im, m.filter(ImageFilter.GaussianBlur(w * .012)))
for land in ('meadow', 'snow', 'swamp', 'volcano'):
    f = lambda n: os.path.join(src, land + '_' + n + '.png')
    for n, size in (('ground', 768), ('road', 640), ('water', 640)):
        if os.path.exists(f(n)): im = Image.open(f(n)).convert('RGB'); save((im if n == 'road' else even(im)).resize((size, size), Image.LANCZOS), land + '_' + n, 82)
    if os.path.exists(f('props')):
        a = Image.open(f('props')).convert('RGBA')
        for i in range(16):
            c = trim(a.crop((i % 4 * 512, i // 4 * 512, i % 4 * 512 + 512, i // 4 * 512 + 512))); save(c.resize((round(c.width * .5), round(c.height * .5)), Image.LANCZOS), f'{land}_{i + 1}')
f = os.path.join(src, 'bridges.png')
if os.path.exists(f):
    a = Image.open(f).convert('RGBA')
    for i in range(8): c = trim(a.crop((i % 4 * 512, i // 4 * 512, i % 4 * 512 + 512, i // 4 * 512 + 512))); save(c.resize((round(c.width * .6), round(c.height * .6)), Image.LANCZOS), f'bridge_{i}')
