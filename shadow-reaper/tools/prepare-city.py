# Cuts the Sun City art sheets (green background) into one atlas.
# Usage: python3 -I tools/prepare-city.py <folder with the six sheets>
import json, os, sys
import numpy as np
from PIL import Image

src, art = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art')

def keyed(name):
    a = np.array(Image.open(os.path.join(src, name)).convert('RGB')).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    over = g - np.maximum(r, b)
    alpha = np.where(g > 150, np.clip((110 - over) * 255 // 70, 0, 255), 255)
    # pull the green spill out of soft edges
    edge = (over > 8) & (alpha < 255)
    a[..., 1] = np.where(edge, np.maximum(r, b), g)
    return Image.fromarray(np.dstack([a, alpha]).astype(np.uint8), 'RGBA')

# tight box of a grid cell, ignoring specks and the generator's faint sparkle
def cell(im, cols, rows, i):
    w, h = im.width / cols, im.height / rows
    part = im.crop((round(i % cols * w), round(i // cols * h), round((i % cols + 1) * w), round((i // cols + 1) * h)))
    m = np.array(part)[..., 3] > 200
    seen = np.zeros_like(m)
    blobs = []
    for y, x in zip(*np.nonzero(m)):
        if seen[y, x]:
            continue
        stack, pts = [(y, x)], []
        seen[y, x] = True
        while stack:
            cy, cx = stack.pop()
            pts.append((cy, cx))
            for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                if 0 <= ny < m.shape[0] and 0 <= nx < m.shape[1] and m[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        blobs.append(np.array(pts))
    biggest = max(len(b) for b in blobs)
    pts = np.concatenate([b for b in blobs if len(b) > max(60, biggest * 0.02)])
    y0, x0 = pts.min(0)
    y1, x1 = pts.max(0)
    return part.crop((max(0, x0 - 1), max(0, y0 - 1), x1 + 2, y1 + 2))

SHEETS = [
    ('2-walls.png', 3, 2, ['plain', 'window', 'door', 'frieze', 'relief', 'cracked']),
    ('3-roofs.png', 3, 2, ['roofA', 'roofB', 'roofPots', 'roofReed', 'roofRugs', 'roofHatch']),
    # plants and monuments are painted two to a sheet, for detail
    ('1-palms.png', 2, 1, ['palmA', 'palmB']),
    ('2-palm-reeds.png', 2, 1, ['palmLow', 'reeds']),
    ('3-papyrus-oleander.png', 2, 1, ['papyrus', 'oleander']),
    ('4-pot-lotus.png', 2, 1, ['potted', 'lotus']),
    ('5-colossus-pylon.png', 2, 1, ['colossus', 'pylon']),
    ('6-sphinx-fountain.png', 2, 1, ['sphinx', 'fountain']),
    ('6-street-props.png', 4, 3, ['jars', 'baskets', 'cart', 'stall', 'well', 'awning', 'columns', 'obelisk', 'cat', 'rugs', 'chest', 'chestOpen']),
]
pieces = []
for name, cols, rows, names in SHEETS:
    im = keyed(name)
    for i, n in enumerate(names):
        piece = cell(im, cols, rows, i)
        if name == '2-walls.png':   # a doorway is dark inside, not see-through
            dark = Image.new('RGBA', piece.size, (38, 22, 12, 255))
            dark.alpha_composite(piece)
            piece = dark
            q = np.array(piece).astype(np.int32)   # no green left round the frames
            q[..., 1] = np.minimum(q[..., 1], np.maximum(q[..., 0], q[..., 2]))
            piece = Image.fromarray(q.astype(np.uint8), 'RGBA')
        pieces.append((n, piece))

# shelf packing, tallest first
W, x, y, shelf, boxes = 2048, 0, 0, 0, {}
for n, p in sorted(pieces, key=lambda q: -q[1].height):
    if x + p.width > W:
        x, y, shelf = 0, y + shelf + 2, 0
    boxes[n] = [x, y, p.width, p.height]
    x, shelf = x + p.width + 2, max(shelf, p.height)
atlas = Image.new('RGBA', (W, y + shelf))
for n, p in pieces:
    atlas.paste(p, tuple(boxes[n][:2]))
atlas.save(os.path.join(art, 'city.webp'), quality=92, method=6)
Image.open(os.path.join(src, '1-paving.png')).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(os.path.join(art, 'paving.webp'), quality=92, method=6)
json.dump(boxes, open(os.path.join(art, 'city.json'), 'w'))
print(atlas.size, {n: b[2:] for n, b in boxes.items()})
