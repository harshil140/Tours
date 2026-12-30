# Turns frame-animation sheets (4x4 cells of walk / attack / fall, and the
# hero's crouch / dodge) into compact
# atlases for src/flipbook.js, and the relic icons into one card-art sheet.
# Usage: python3 -I tools/prepare-sprites.py <folder holding the unpacked packs>
import sys, os, json, glob
from PIL import Image, ImageChops, ImageEnhance, ImageFilter

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art')
CHARS = {  # name: (pack folder, sheet name, standing height in atlas pixels)
    'archer': ('smooth_enemies_3_1', 'archer', 140),
    'hound': ('smooth_enemies_3_1', 'hound', 96),
    'pavise': ('smooth_enemies_3_1', 'pavise', 150),
    'golem': ('heroes_2_part1', 'golem', 160),
    'necromancer': ('women_heroes_3_1', 'necromancer', 144),
    'colossus': ('hd_bosses_1', 'colossus', 220),
    'marshal': ('women_heroes_3_1', 'marshal', 150),
    'reaper': ('herosheets', 'hero', 180),  # the player, with the two daggers
}


def find(folder, file):
    hits = glob.glob(os.path.join(SRC, folder, '**', file), recursive=True)
    return hits[0] if hits else None


def cells(path):
    im = Image.open(path).convert('RGBA')
    cw = im.width // 4
    out = [im.crop((x * cw, y * cw, (x + 1) * cw, (y + 1) * cw)) for y in range(im.height // cw) for x in range(4)]
    return out


def unwhite(im):
    """Clear the flat white left in gaps the sheet's cut-out missed."""
    r, g, b, a = im.split()
    white = ImageChops.darker(ImageChops.darker(r, g), b).point(lambda v: 255 if v > 236 else 0)
    # only whole patches: single bright glints on metal survive
    patch = white.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(7))
    a.paste(0, mask=ImageChops.darker(white, patch))
    return Image.merge('RGBA', (r, g, b, a))


def defringe(im):
    """Peel the speckled white and pink rim a rough background removal leaves."""
    r, g, b, a = im.split()
    a = a.point(lambda v: 255 if v > 150 else 0)
    light = Image.merge('RGB', (r, g, b)).convert('L').point(lambda v: 255 if v > 138 else 0)
    for _ in range(7):
        edge = ImageChops.subtract(a, a.filter(ImageFilter.MinFilter(3)))
        a = ImageChops.subtract(a, ImageChops.darker(edge, light))
    # drop stray specks
    a = ImageChops.darker(a, a.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(7)))
    return Image.merge('RGBA', (r, g, b, a.filter(ImageFilter.GaussianBlur(0.7))))


def cleaned(im):
    """Remove the pale grey specks and halo a painted walk sheet comes with."""
    r, g, b, a = im.split()
    a = a.point(lambda v: 255 if v > 150 else 0)
    hi = ImageChops.lighter(ImageChops.lighter(r, g), b)
    lo = ImageChops.darker(ImageChops.darker(r, g), b)
    # grey and light: the violet daggers are saturated, so they survive
    grey = ImageChops.darker(ImageChops.subtract(hi, lo).point(lambda v: 255 if v < 38 else 0),
                             hi.point(lambda v: 255 if v > 80 else 0))
    for _ in range(5):
        edge = ImageChops.subtract(a, a.filter(ImageFilter.MinFilter(3)))
        a = ImageChops.subtract(a, ImageChops.darker(edge, grey))
    # keep only what is near a solid part of the figure
    core = a.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(17))
    a = ImageChops.darker(a, core)
    return Image.merge('RGBA', (r, g, b, a.filter(ImageFilter.GaussianBlur(0.6))))


def resized(frames, stand, ground, middle):
    """Scale a sheet to the given standing height, then align it."""
    heights = sorted(solid(f)[3] - solid(f)[1] for f in frames)
    k = stand / heights[len(heights) // 2]
    out = []
    for f in frames:
        small = f.resize((round(f.width * k), round(f.height * k)), Image.LANCZOS)
        cell = Image.new('RGBA', f.size, (0, 0, 0, 0))
        cell.paste(small, ((f.width - small.width) // 2, (f.height - small.height) // 2))
        out.append(cell)
    return aligned(out, ground, middle)


def aligned(frames, ground, middle):
    """Move a whole sheet so its figure stands where the walk sheet's does."""
    boxes = [solid(f) for f in frames]
    dy = ground - sorted(b[3] for b in boxes)[len(boxes) // 2]
    dx = round(middle - sum((b[0] + b[2]) / 2 for b in boxes) / len(boxes))
    return [ImageChops.offset(f, dx, dy) for f in frames]


def solid(im):
    return im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()


meta = {}
for name, (folder, sheet, tall) in CHARS.items():
    anims = {k: cells(find(folder, f'{k}_{sheet}.png')) for k in ('walk', 'attack', 'fall') if find(folder, f'{k}_{sheet}.png')}
    if name == 'reaper':
        # the generator's watermark sits on the last frame of each sheet
        anims['walk'] = anims['walk'][:15]
        for kind in ('attack', 'fall'):
            anims[kind][15] = anims[kind][14]
        base = [solid(f) for f in anims['walk']]
        ground = sorted(b[3] for b in base)[len(base) // 2]
        middle = sum((b[0] + b[2]) / 2 for b in base) / len(base)
        low = [defringe(f) for f in cells(find(folder, f'crouch_{sheet}.png'))]
        low = aligned(low[:15], ground, middle)
        # 10 frames of creeping, then 3 of holding still
        anims['crouch'] = low[1:11] + low[12:15]
        anims['dodge'] = aligned([defringe(f) for f in cells(find(folder, f'dodge_{sheet}.png'))[:15]], ground, middle)
        # painted walks: to the side, toward the camera and away from it.
        # The 16th frame of each carries the watermark.
        stand = sorted(b[3] - b[1] for b in base)[len(base) // 2]
        for kind, file in (('walk', 'walk_side'), ('down', 'walk_down'), ('up', 'walk_up')):
            path = find(folder, f'{file}_{sheet}.png')
            if path:
                # front and back stand a little taller than the leaning side view
                tall_ = stand if kind == 'walk' else stand * 1.06
                anims[kind] = resized([cleaned(f) for f in cells(path)[:15]], tall_, ground, middle)
        for kind, frames in anims.items():
            for n, f in enumerate(frames):
                r, g, b, a = f.split()
                rgb = ImageEnhance.Brightness(Image.merge('RGB', (r, g, b))).enhance(1.18)
                frames[n] = Image.merge('RGBA', (*rgb.split(), a))
    elif name != 'golem':  # its core really is white-hot
        for kind, frames in anims.items():
            # frames 6-8 of a strike carry the painted swoosh: leave them
            anims[kind] = [f if kind == 'attack' and 6 <= n <= 8 else unwhite(f) for n, f in enumerate(frames)]
    walk = [solid(f) for f in anims['walk']]
    stand = sorted(b[3] - b[1] for b in walk)[len(walk) // 2]
    ground = sorted(b[3] for b in walk)[len(walk) // 2]
    middle = sum((b[0] + b[2]) / 2 for b in walk) / len(walk)
    scale = tall / stand
    boxes = [solid(f) for fr in anims.values() for f in fr]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    w, h = round((box[2] - box[0]) * scale) + 4, round((box[3] - box[1]) * scale) + 4
    total = sum(len(f) for f in anims.values())
    cols = 8
    atlas = Image.new('RGBA', (cols * w, -(-total // cols) * h), (0, 0, 0, 0))
    info = {'w': w, 'h': h, 'cols': cols, 'ax': round((middle - box[0]) * scale + 2, 1), 'ay': round((ground - box[1]) * scale + 2, 1), 'tall': tall}
    i = 0
    for kind, frames in anims.items():
        info[kind] = [i, len(frames)]
        for f in frames:
            small = f.crop(box).resize((w - 4, h - 4), Image.LANCZOS)
            atlas.paste(small, (i % cols * w + 2, i // cols * h + 2))
            i += 1
    atlas.save(os.path.join(OUT, f'{name}.webp'), 'WEBP', quality=80, method=6)
    fat = atlas.getchannel('A').point(lambda v: 255 if v > 90 else 0).filter(ImageFilter.MaxFilter(3))
    white = Image.new('L', atlas.size, 255)
    Image.merge('RGBA', (white, white, white, fat)).save(os.path.join(OUT, f'{name}-rim.webp'), 'WEBP', quality=60, method=6)
    if name == 'reaper':
        info['strike'] = [6, 10]  # the frames with the violet swoosh
    meta[name] = info
    print(name, atlas.size, sum(os.path.getsize(os.path.join(OUT, f)) for f in (f'{name}.webp', f'{name}-rim.webp')) // 1024, 'KB')
with open(os.path.join(OUT, 'sprites.json'), 'w') as f:
    json.dump(meta, f, separators=(',', ':'))

sheet = Image.new('RGBA', (8 * 112, 7 * 112), (0, 0, 0, 0))
n = 0
for s, count in ((1, 16), (2, 16), (3, 16), (4, 8)):
    im = Image.open(find('relics', f'relics_{s}.png')).convert('RGBA')
    for c in range(count):
        cell = im.crop((c % 4 * 512, c // 4 * 512, (c % 4 + 1) * 512, (c // 4 + 1) * 512))
        sheet.paste(cell.resize((112, 112), Image.LANCZOS), (n % 8 * 112, n // 8 * 112))
        n += 1
sheet.save(os.path.join(OUT, 'relics.webp'), 'WEBP', quality=82, method=6)
print('relics', os.path.getsize(os.path.join(OUT, 'relics.webp')) // 1024, 'KB')
