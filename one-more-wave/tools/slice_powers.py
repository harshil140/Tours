"""python3 -I tools/slice_powers.py <folder with powers_1 and powers_2>
Packs the hero-power sheets (4x2 cells of 512, last cell empty) into seven-frame strips, cuts the power buttons,
and prints the SHEET table for src/art-powers.js: frame width, height, anchor x, anchor y (all in cell units)."""
import os, sys
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted'); src = sys.argv[1]
# sheet: (folder, name, ground line in the 512 cell, scale)
SHEETS = [('powers_1', n, y, .66) for n, y in dict(volatile_flask=292, arc_charge=310, treasure_drop=370, catapult_strike=318, sunstrike=325, twister=402, grave_burst=330).items()] + \
         [('powers_2', n, y, .78) for n, y in dict(catalyst=307, overclock=310, paid_in_full=300, hold_the_line=356, blessing=351, cold_front=328, raise_the_fallen=330).items()]
ICON = dict(volatile_flask=(3, None), arc_charge=(3, None), treasure_drop=(2, None), catapult_strike=(1, None), sunstrike=(3, (110, 90, 410, 390)), twister=(0, None), grave_burst=(3, None), cold_front=(3, None), raise_the_fallen=(3, (90, 240, 190, 380)))
save = lambda im, n: im.save(os.path.join(D, n + '.webp'), quality=84, method=6, alpha_quality=88)
for folder, name, gy, k in SHEETS:
    a = Image.open(os.path.join(src, folder, name + '_sheet.png')).convert('RGBA')
    cells = [a.crop((i % 4 * 512, i // 4 * 512, i % 4 * 512 + 512, i // 4 * 512 + 512)) for i in range(7)]
    solid = [c.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox() for c in cells]; solid = [b for b in solid if b]
    x0, y0, x1, y1 = min(b[0] for b in solid), min(b[1] for b in solid), max(b[2] for b in solid), max(b[3] for b in solid)
    x0, y0, x1, y1 = max(0, x0 - 3), max(0, y0 - (0 if name == 'sunstrike' else 3)), min(512, x1 + 3), min(512, y1 + 3); w, h = round((x1 - x0) * k), round((y1 - y0) * k)
    strip = Image.new('RGBA', (w * 7, h))
    for i, c in enumerate(cells): strip.paste(c.crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS), (i * w, 0))
    save(strip, 'e_' + name); print(f"    {name}: [{(x1 - x0) / 512:.3f}, {(y1 - y0) / 512:.3f}, {(256 - x0) / 512:.3f}, {(gy - y0) / 512:.3f}],")
    if name in ICON:
        f, box = ICON[name]; c = cells[f]; c = c.crop(box or c.getbbox()); c = c.crop(c.getbbox()); q = 132 / max(c.size); save(c.resize((round(c.width * q), round(c.height * q)), Image.LANCZOS), 'i_' + name)
