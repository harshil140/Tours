# Packs ground details (4x4 sheets) into one atlas for the floor of the tombs.
# Usage: python3 -I tools/prepare-ground.py <folder holding the unpacked packs>
import sys, os, json, glob
from PIL import Image, ImageChops

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art')
SHEETS = {'meadow': 'meadow_ground_details', 'swamp': 'swamp_ground_details', 'volcano': 'volcano_ground_details', 'autumn': 'autumn_stones'}
PIECES = {  # name: (sheet, cell, counted across then down)
    'dirt': ('meadow', 0), 'clover': ('meadow', 4), 'moss': ('meadow', 6), 'rubble': ('meadow', 7), 'gravel': ('meadow', 8),
    'flowers': ('meadow', 15), 'roots': ('swamp', 14), 'fern': ('swamp', 4), 'broadleaf': ('swamp', 5), 'bog': ('swamp', 6),
    'pool': ('swamp', 9), 'pebbles': ('swamp', 7), 'leaves': ('swamp', 12), 'mossstone': ('swamp', 13), 'mushrooms': ('swamp', 15),
    'soot': ('volcano', 0), 'crackedearth': ('volcano', 1), 'crackedstone': ('volcano', 3), 'deadbush': ('volcano', 4),
    'drygrass': ('volcano', 5), 'cinders': ('volcano', 7), 'slabs': ('volcano', 13), 'flagstones': ('autumn', 2),
    'stones': ('autumn', 3), 'branches': ('autumn', 9),
}
CELL = 176
COLS = 5


def load(sheet):
    path = glob.glob(os.path.join(SRC, '**', sheet + '.png'), recursive=True)[0]
    im = Image.open(path)
    if im.mode == 'RGBA':
        return im
    r, g, b = im.convert('RGB').split()  # magenta backdrop
    strength = ImageChops.subtract(ImageChops.darker(r, b), g)
    alpha = strength.point(lambda v: max(0, min(255, int(255 - (v - 40) * 255 / 90))))
    spill = strength.point(lambda v: max(0, v - 30))
    return Image.merge('RGBA', (ImageChops.subtract(r, spill), g, ImageChops.subtract(b, spill), alpha))


sheets = {k: load(v) for k, v in SHEETS.items()}
atlas = Image.new('RGBA', (COLS * CELL, -(-len(PIECES) // COLS) * CELL), (0, 0, 0, 0))
meta = {}
for i, (name, (sheet, n)) in enumerate(PIECES.items()):
    im = sheets[sheet]
    size = im.width // 4
    cell = im.crop((n % 4 * size, n // 4 * size, (n % 4 + 1) * size, (n // 4 + 1) * size))
    cell = cell.crop(cell.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
    cell.thumbnail((CELL - 4, CELL - 4), Image.LANCZOS)
    x, y = i % COLS * CELL + 2, i // COLS * CELL + 2
    atlas.paste(cell, (x, y))
    meta[name] = [x, y, cell.width, cell.height]
atlas.save(os.path.join(OUT, 'ground.webp'), 'WEBP', quality=82, method=6)
with open(os.path.join(OUT, 'ground.json'), 'w') as f:
    json.dump(meta, f, separators=(',', ':'))
print(atlas.size, os.path.getsize(os.path.join(OUT, 'ground.webp')) // 1024, 'KB')
