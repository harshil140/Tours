"""python3 -I tools/slice_fx.py <folder holding the effects pack>
Cuts each 8-cell effect sheet into a 7-frame strip z_<name> and writes the frame sizes into src/art-sheets.js."""
import os, re, sys
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src'); src = sys.argv[1]; meta = []
# file, short name, scale, anchor (None = the ground point 256,410; 'mid' = centre of the picture)
for f, n, k, at in [('explosion', 'explosion', .5, None), ('lightning_strike', 'lightning', .42, None), ('ice_burst', 'ice', .4, None), ('fire_hit', 'fire', .36, None), ('acid_splash', 'acid', .36, None), ('sword_hit', 'sword', .34, 'mid'), ('magic_hit', 'magic', .4, 'mid'), ('death_puff', 'puff', .36, None), ('gold_burst', 'gold', .42, None), ('tower_built', 'built', .5, None), ('burning', 'burn', .36, None), ('poisoned', 'poison', .36, None), ('frozen_mist', 'mist', .36, 'mid'), ('shield', 'shield', .4, 'mid'), ('stunned', 'stun', .3, 'mid'), ('portal', 'portal', .4, 'mid')]:
    a = Image.open(os.path.join(src, f + '_sheet.png')).convert('RGBA'); cells = [a.crop((i % 4 * 512, i // 4 * 512, i % 4 * 512 + 512, i // 4 * 512 + 512)) for i in range(7)]
    bb = [c.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox() for c in cells]; bb = [b for b in bb if b]
    x0, y0, x1, y1 = max(0, min(b[0] for b in bb) - 4), max(0, min(b[1] for b in bb) - 4), min(512, max(b[2] for b in bb) + 4), min(512, max(b[3] for b in bb) + 4)
    w, h = round((x1 - x0) * k), round((y1 - y0) * k); out = Image.new('RGBA', (w * 7, h))
    for i, c in enumerate(cells): out.paste(c.crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS), (i * w, 0))
    out.save(os.path.join(R, 'painted', f'z_{n}.webp'), quality=82, method=6, alpha_quality=88)
    ax, ay = ((x1 - x0) / 2, (y1 - y0) / 2) if at else (256 - x0, 410 - y0); meta.append(f'{n}: [{x1 - x0}, {y1 - y0}, {ax:g}, {ay:g}]'); print(meta[-1], out.size)
p = os.path.join(R, 'art-sheets.js'); s = open(p).read(); open(p, 'w').write(re.sub(r'const META = \{.*?\};', lambda m: 'const META = { ' + ', '.join(meta) + ' };', s, flags=re.S))
