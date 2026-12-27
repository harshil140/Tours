"""Puppet wings for the flying heroes: python tools/cut_wings.py
One picture of the walk sheet is cut into body, far-left wing and right wing, saved side by side as src/painted/h_<id>_wings.webp.
src/art-hero.js bends the wings every frame (WINGS there holds the same hinges)."""
import os
from PIL import Image, ImageDraw, ImageChops, ImageFilter
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
CUT = {  # id: (cells in the walk sheet, the picture used, left wing, right wing), points in that picture's own pixels
    'sunpriest': (13, 9, [(0, 20), (60, 20), (105, 75), (135, 98), (150, 118), (173, 132), (178, 142), (170, 155), (153, 166), (146, 178), (134, 184), (100, 181), (60, 160), (0, 140)],
                  [(209, 118), (224, 105), (240, 82), (262, 66), (286, 32), (330, 38), (330, 110), (292, 138), (262, 155), (232, 178), (212, 180), (216, 152), (214, 134)]),
    'necromancer': (15, 8, [(0, 0), (95, 24), (145, 82), (174, 115), (179, 135), (175, 150), (180, 164), (171, 185), (152, 218), (143, 242), (122, 266), (96, 300), (0, 300)],
                    [(225, 108), (242, 80), (270, 42), (294, 26), (330, 34), (330, 62), (298, 130), (272, 158), (280, 180), (266, 212), (240, 238), (236, 268), (212, 296), (184, 298), (182, 282), (213, 262), (225, 240), (217, 216), (206, 192), (214, 171), (232, 160), (240, 148), (240, 128)]),
}
for id, (n, i, left, right) in CUT.items():
    sheet = Image.open(f'{P}/h_{id}.webp').convert('RGBA'); w, h = sheet.width // n, sheet.height; one = sheet.crop((i * w, 0, (i + 1) * w, h)); al = one.getchannel('A')
    def mask(poly, grow=0):
        m = Image.new('L', (w * 4, h * 4), 0); ImageDraw.Draw(m).polygon([(x * 4, y * 4) for x, y in poly], fill=255); m = m.resize((w, h), Image.LANCZOS)
        return m.filter(ImageFilter.MaxFilter(3)) if grow > 0 else m
    def layer(m):
        o = one.copy(); o.putalpha(ImageChops.multiply(al, m)); return o
    ml, mr = mask(left), mask(right)
    body = mask(left).filter(ImageFilter.MinFilter(5)); br = mr.filter(ImageFilter.MinFilter(5)); rest = ImageChops.invert(ImageChops.lighter(body, br))
    out = Image.new('RGBA', (w * 3, h), (0, 0, 0, 0))
    for k, m in enumerate((rest, mask(left, 1), mask(right, 1))): out.paste(layer(m), (k * w, 0))
    out.save(f'{P}/h_{id}_wings.webp', quality=92, method=6); print(id, out.size, os.path.getsize(f'{P}/h_{id}_wings.webp') // 1024, 'KB')
