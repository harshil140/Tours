# Turns the supplied paintings into small game-ready WebP files in src/art.
# Usage: python3 -I tools/prepare-art.py <folder with floor.png, wall.png, ...>
import sys, os
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art')


def load(name):
    return Image.open(os.path.join(SRC, name + '.png'))


def save(img, name, q=82):
    path = os.path.join(OUT, name + '.webp')
    img.save(path, 'WEBP', quality=q, method=6)
    print(name, img.size, os.path.getsize(path) // 1024, 'KB')


def main_object(alpha):
    """Mask of the largest connected shape, so stray marks are left behind."""
    small = alpha.resize((256, 256)).point(lambda v: 255 if v > 128 else 0)
    px = small.load()
    seen, best = set(), []
    for y in range(256):
        for x in range(256):
            if not px[x, y] or (x, y) in seen:
                continue
            todo, part = [(x, y)], []
            seen.add((x, y))
            while todo:
                cx, cy = todo.pop()
                part.append((cx, cy))
                for n in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= n[0] < 256 and 0 <= n[1] < 256 and n not in seen and px[n]:
                        seen.add(n)
                        todo.append(n)
            if len(part) > len(best):
                best = part
    mask = Image.new('L', (256, 256), 0)
    m = mask.load()
    for x, y in best:
        for dx in range(-2, 3):
            for dy in range(-2, 3):
                if 0 <= x + dx < 256 and 0 <= y + dy < 256:
                    m[x + dx, y + dy] = 255
    return mask.resize(alpha.size)


def cutout(name, width):
    r, g, b = load(name).convert('RGB').split()
    magenta = ImageChops.subtract(ImageChops.darker(r, b), g)
    alpha = magenta.point(lambda v: max(0, min(255, int(255 - (v - 45) * 255 / 100))))
    alpha = ImageChops.darker(alpha, main_object(alpha))
    # take the pink fringe out of edge pixels
    spill = magenta.point(lambda v: max(0, v - 50))
    img = Image.merge('RGBA', (ImageChops.subtract(r, spill), g, ImageChops.subtract(b, spill), alpha))
    img = img.crop(alpha.point(lambda v: 255 if v > 40 else 0).getbbox())
    save(img.resize((width, round(width * img.height / img.width)), Image.LANCZOS), name, 86)


floor = load('floor').convert('RGB')
save(floor.resize((640, 640), Image.LANCZOS), 'floor', 78)
# wall: a strip of plain courses and one with the painted band
wall = load('wall').convert('RGB')
w, h = wall.size
save(wall.crop((0, int(h * 0.60), w, int(h * 0.90))).resize((624, 125), Image.LANCZOS), 'wall-plain')
save(wall.crop((0, int(h * 0.43), w, int(h * 0.73))).resize((624, 125), Image.LANCZOS), 'wall-carved')
cutout('sarcophagus', 256)
cutout('statue', 144)
cutout('column', 128)
title = load('title').convert('RGB').resize((1600, 900), Image.LANCZOS)
# paint over the generator's watermark with the stonework beside it
box = (1404, 710, 1514, 820)
donor = title.crop((box[0] + 84, box[1] - 6, box[2] + 84, box[3] - 6))
hole = Image.new('L', donor.size, 0)
ImageDraw.Draw(hole).ellipse((6, 6, 104, 104), fill=255)
title.paste(donor, box, hole.filter(ImageFilter.GaussianBlur(5)))
save(title.filter(ImageFilter.UnsharpMask(radius=1.6, percent=70, threshold=2)), 'title', 80)
