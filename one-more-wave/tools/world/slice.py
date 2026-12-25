"""Cut the painted terrain sheets into tools/world/art (used only while rendering maps). usage: slice.py <folder with the pngs>"""
import sys, os, glob
import numpy as np
from PIL import Image
from scipy import ndimage as nd
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'art')
def cut(im, box, name, size):
    c = im.crop(box); a = np.array(c)[..., 3] > 20; lab, n = nd.label(nd.binary_dilation(a, iterations=9)); 
    if n > 1: s = nd.sum(a, lab, range(1, n + 1)); keep = np.isin(lab, [i + 1 for i in range(n) if s[i] > s.max() * .04]); q = np.array(c); q[~keep] = 0; c = Image.fromarray(q); a &= keep
    y, x = np.where(a); c = c.crop((x.min(), y.min(), x.max() + 1, y.max() + 1)); k = min(1, size / max(c.size)); c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS).save(os.path.join(OUT, name + '.webp'), quality=90)
for f in sum([glob.glob(os.path.join(d, '*.png')) for d in sys.argv[1:]], []):
    land, _, what = os.path.basename(f)[:-4].partition('_'); im = Image.open(f).convert('RGBA')
    if what == 'ground_details': [cut(im, (i % 4 * 512, i // 4 * 512, i % 4 * 512 + 512, i // 4 * 512 + 512), f'{land}_d{i + 1}', 300) for i in range(16)]
    if what == 'cliffs': [cut(im, (i % 4 * 512, i // 4 * 512, i % 4 * 512 + 512, i // 4 * 512 + 512), f'{land}_c{i + 1}', 420) for i in range(8)]
    if what == 'landmarks': [cut(im, (i * 1024, 0, i * 1024 + 1024, 1024), f'{land}_big{i + 1}', 640) for i in range(2)]
    if what == 'bank': im.resize((1024, 256), Image.LANCZOS).save(os.path.join(OUT, f'{land}_bank.webp'), quality=88)
