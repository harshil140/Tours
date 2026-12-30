# Cuts the weapon sheet (green backdrop) into one atlas for src/puppet.js. Each
# weapon is stored grip-up with its striking end below, like the body parts.
# Usage: python3 -I tools/prepare-weapons.py <weapons.png>
import sys, os, json, math
from PIL import Image, ImageChops, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art')
TALL = 150  # atlas pixels from grip to tip (from grip to end for the bow)

# Read off a 2000px-wide copy: (box, grip, tip)
WEAPONS = {
    'katana': ((180, 40, 320, 680), (252, 560), (299, 58)),
    'bow': ((635, 40, 830, 690), (712, 362), (712, 58)),
    'scythe': ((1040, 30, 1460, 690), (1294, 450), (1356, 165)),
    'spear': ((1670, 30, 1830, 690), (1749, 470), (1749, 52)),
    'chain': ((170, 715, 330, 1300), (256, 1085), (298, 735)),
    'frost': ((670, 715, 830, 1300), (758, 1185), (798, 737)),
    'hammer': ((1100, 715, 1400, 1300), (1250, 1090), (1250, 738)),
    'mirror': ((1650, 715, 1838, 1300), (1749, 1185), (1749, 732)),
}


def keyed(img):
    r, g, b = img.convert('RGB').split()
    strength = ImageChops.subtract(g, ImageChops.lighter(r, b))
    alpha = strength.point(lambda v: max(0, min(255, int(255 - (v - 40) * 255 / 90))))
    g = ImageChops.subtract(g, strength.point(lambda v: max(0, v - 30)))
    return Image.merge('RGBA', (r, g, b, alpha))


def to_soul_green(im):
    """The soul scythe was painted with cyan fire so it survives the keying."""
    r, g, b, a = im.split()
    cyan = ImageChops.subtract(b, r).point(lambda v: max(0, min(255, (v - 30) * 4)))
    g2 = ImageChops.add(g, ImageChops.subtract(b, g).point(lambda v: v))
    green = Image.merge('RGB', (r, g2, b.point(lambda v: int(v * 0.62))))
    return Image.merge('RGBA', (*Image.composite(green, im.convert('RGB'), cyan).split(), a))


def rim_of(part):
    fat = part.getchannel('A').point(lambda v: 255 if v > 90 else 0).filter(ImageFilter.MaxFilter(3))
    white = Image.new('L', part.size, 255)
    return Image.merge('RGBA', (white, white, white, fat))


img = keyed(Image.open(sys.argv[1]))
k = img.width / 2000
parts = []
for name, (box, grip, tip) in WEAPONS.items():
    crop = img.crop(tuple(round(v * k) for v in box))
    if name == 'scythe':
        crop = to_soul_green(crop)
    a = ((grip[0] - box[0]) * k, (grip[1] - box[1]) * k)
    b = ((tip[0] - box[0]) * k, (tip[1] - box[1]) * k)
    half = int(math.hypot(*crop.size)) + 8
    big = Image.new('RGBA', (half * 2, half * 2), (0, 0, 0, 0))
    big.paste(crop, (round(half - a[0]), round(half - a[1])))
    # the bow stays upright; everything else turns so grip to tip points down
    if name != 'bow':
        turn = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) - 90
        big = big.rotate(turn, Image.BICUBIC, center=(half, half))
    scale = TALL / math.dist(a, b)
    small = big.resize((round(half * 2 * scale), round(half * 2 * scale)), Image.LANCZOS)
    alpha = small.getchannel('A').point(lambda v: 0 if v < 20 else v)
    small.putalpha(alpha)
    x0, y0, x1, y1 = alpha.getbbox()
    bounds = (x0 - 3, y0 - 3, x1 + 3, y1 + 3)
    c = half * scale
    part = small.crop(bounds)
    parts.append((name, part, (c - bounds[0], c - bounds[1]), TALL))
    parts.append((name + '.rim', rim_of(part), (c - bounds[0], c - bounds[1]), TALL))

parts.sort(key=lambda t: -t[1].height)
width, x, y, row, frames, places = 900, 0, 0, 0, {}, []
for name, im, anchor, length in parts:
    if x + im.width > width:
        x, y, row = 0, y + row + 2, 0
    places.append((im, x, y))
    frames[name] = [x, y, im.width, im.height, round(anchor[0], 1), round(anchor[1], 1), length, 0]
    x += im.width + 2
    row = max(row, im.height)
atlas = Image.new('RGBA', (width, y + row), (0, 0, 0, 0))
for im, px, py in places:
    atlas.paste(im, (px, py))
atlas.save(os.path.join(OUT, 'weapons.webp'), 'WEBP', quality=86, method=6)
with open(os.path.join(OUT, 'weapons.json'), 'w') as f:
    json.dump(frames, f, separators=(',', ':'))
print(atlas.size, os.path.getsize(os.path.join(OUT, 'weapons.webp')) // 1024, 'KB')
