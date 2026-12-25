"""python3 -I tools/slice_walks.py <folder holding p1, p2 and p3, the three unpacked art packs>
Walk cycles become one strip of 8 frames each (a_*); props, shots, icons and tower ornaments become single pictures."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
def small(im, size):
    """premultiplied resize keeps the edges clean; size is (w, h)"""
    a = np.array(im.convert('RGBA')).astype('float32'); a[..., :3] *= a[..., 3:] / 255
    ch = [np.array(Image.fromarray(a[..., i]).resize(size, Image.LANCZOS)) for i in range(4)]
    al = np.clip(ch[3], 0, 255); rgb = [np.clip(c * 255 / np.maximum(al, 1), 0, 255) for c in ch[:3]]
    return Image.fromarray(np.dstack(rgb + [np.where(al < 5, 0, al)]).astype('uint8'), 'RGBA')
def save(im, name, q=84): im.save(os.path.join(OUT, name + '.webp'), quality=q, method=6, alpha_quality=88)
def fit(im, longest): k = longest / max(im.size); return small(im, (max(1, round(im.width * k)), max(1, round(im.height * k))))
def solid(im): return im.getchannel('A').point(lambda v: 255 if v > 20 else 0)

# name: (folder, height of the strip in px)
WALKS = {
    'grunt': ('p2/animations/hooded_raider', 150), 'runner': ('p2/animations/orange_skitter_beast', 112), 'tank': ('p2/animations/grey_bulwark', 160),
    'swarm': ('p2/animations/purple_mite', 96), 'regen': ('p2/animations/green_troll', 165), 'shield': ('p2/animations/blue_warden', 160),
    'splitter': ('p2/animations/red_abomination', 160), 'shard': ('p2/animations/red_splitling', 100), 'support': ('p2/animations/golden_hierophant', 170),
    'colossus': ('p3/animations/iron_colossus', 290), 'brood': ('p3/animations/magenta_broodmother', 260), 'shade': ('p3/animations/indigo_hollow_shade', 290), 'devourer': ('p3/animations/crimson_devourer', 270),
    'guard': ('p3/friendly_units/royal_guard', 130), 'archer': ('p3/friendly_units/archer', 130), 'slime': ('p3/animations/toxic_slime', 90),
}
for name, (folder, high) in WALKS.items():
    fr = [Image.open(f'{SRC}/{folder}/frames/frame_0{i}.png').convert('RGBA') for i in range(1, 9)]; mid = []
    for f in fr:   # hold the body, not the outstretched blade, at the centre
        a = np.array(f.getchannel('A')).astype(float); ys = np.nonzero(a.max(1) > 20)[0]; top = a[ys[0]:ys[0] + (ys[-1] - ys[0]) * 6 // 10]; mid.append((top.sum(0) * np.arange(512)).sum() / top.sum())
    off = [int(round(256 - m)) for m in mid]; fr = [Image.fromarray(np.roll(np.array(f), o, 1)) for f, o in zip(fr, off)]
    bx = [solid(f).getbbox() for f in fr]; half = max(max(256 - b[0], b[2] - 256) for b in bx) + 2; y0, y1 = min(b[1] for b in bx), max(b[3] for b in bx)
    assert half < 256, name
    w = round(2 * half * high / (y1 - y0)); strip = Image.new('RGBA', (w * 8, high))
    for i, f in enumerate(fr): strip.paste(small(f.crop((256 - half, y0, 256 + half, y1)), (w, high)), (w * i, 0))
    save(strip, 'a_' + name, 82)
    if name not in ('guard', 'archer', 'slime'):   # the portrait of the same monster, for cards and the codex
        f = fr[0].crop(bx[0]); save(fit(f, 330 if high > 200 else 210), name)

def cells(path, cols, rows, names, size, prefix):
    im = Image.open(f'{SRC}/{path}').convert('RGBA'); cw, ch = im.width / cols, im.height / rows
    for i, n in enumerate(names):
        if not n: continue
        x, y = i % cols, i // cols; c = im.crop((round(x * cw), round(y * ch), round((x + 1) * cw), round((y + 1) * ch))); save(fit(c.crop(solid(c).getbbox()), size), prefix + n)
cells('p2/environment/map_props.png', 3, 2, ['', 's_hut', 'rift', 's_pines', 's_boulder', 's_spikes'], 230, '')
cells('p1/effects/projectiles_and_impacts.png', 3, 3, ['arrow', 'fire', 'ice', 'bolt', 'gas', 'boom', 'sun', 'wind', 'goo'], 190, 'f_')
cells('p1/ui/resources_and_controls.png', 4, 3, ['coins', 'crystal', 'heart', 'rune', 'swords', 'shield', 'crown', 'clock', 'up', 'chest', '', ''], 112, 'u_')

# ornaments lifted off the painted towers: sheet, outline on the full sheet, longest side
if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ornaments.txt')):
    for line in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ornaments.txt')):
        if not line.strip() or line[0] == '#': continue
        name, path, size, pts = line.split(None, 3); im = Image.open(f'{SRC}/{path}').convert('RGBA'); pts = [tuple(map(float, p.split(','))) for p in pts.split()]
        m = Image.new('L', im.size); d = ImageDraw.Draw(m)
        if len(pts) == 2: d.ellipse([pts[0], pts[1]], fill=255)
        else: d.polygon(pts, fill=255)
        a = np.minimum(np.array(im.getchannel('A')), np.array(m.filter(ImageFilter.GaussianBlur(1.2)))); im.putalpha(Image.fromarray(a)); save(fit(im.crop(solid(im).getbbox()), int(size)), 'o_' + name)
