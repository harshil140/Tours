# Packs the painted button icons (4 x 2 sheet) into a small atlas.
# Usage: python3 -I tools/prepare-icons.py <icons.png>
import sys, os
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art', 'icons.webp')
SIZE = 192
sheet = Image.open(sys.argv[1]).convert('RGBA')
cell = sheet.width // 4
atlas = Image.new('RGBA', (4 * SIZE, 2 * SIZE), (0, 0, 0, 0))
for n in range(8):
    x, y = n % 4 * cell, n // 4 * cell
    im = sheet.crop((x, y, x + cell, y + cell))
    box = im.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()
    im = im.crop(box)
    side = max(im.size)
    square = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    square.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    atlas.paste(square.resize((SIZE, SIZE), Image.LANCZOS), (n % 4 * SIZE, n // 4 * SIZE))
atlas.save(OUT, 'WEBP', quality=86, method=6)
print(atlas.size, os.path.getsize(OUT) // 1024, 'KB')
