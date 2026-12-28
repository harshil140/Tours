"""Saves a wide render (OMW_WIDE) for the game: python tools/world/wide.py <map id> <render.png> [quality]
   The colours at the rim are matched to the finished picture first, and the hidden middle is emptied, which saves a fifth of the file."""
import sys, os, json, numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None; ID, SRC = sys.argv[1:3]; Q = int(sys.argv[3]) if len(sys.argv) > 3 else 72; HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, '..', '..', 'src', 'painted')
a = json.load(open(os.path.join(HERE, 'wide.json')))[ID]['view']; v = json.load(open(os.path.join(HERE, ID + '.json'))).get('view', [-3.7, -3.1, 34.7, 17.9])
im = np.asarray(Image.open(SRC).convert('RGB')).astype('f4'); z = im.shape[1] / (a[2] - a[0]); x0, y0, x1, y1 = [round(q * z) for q in (v[0] - a[0], v[1] - a[1], v[2] - a[0], v[3] - a[1])]
fin = np.asarray(Image.open(os.path.join(ART, 'world_%s.webp' % ID)).convert('RGB').resize((x1 - x0, y1 - y0), Image.LANCZOS)).astype('f4'); mine = im[y0:y1, x0:x1]; r = round(1.6 * z); ring = np.ones(fin.shape[:2], bool); ring[r:-r, r:-r] = False
A, B = mine[ring], fin[ring]; print(ID, 'rim: mine', A.mean(0).round(), 'finished', B.mean(0).round(), 'spread', A.std(0).round(), B.std(0).round())
gain = np.clip(B.std(0) / A.std(0), .8, 1.25); im = np.clip((im - A.mean(0)) * gain + B.mean(0), 0, 255)
d = round((4.4 if ID in ('lagoon', 'monsoon', 'harbour') else 1.7) * z); im[y0 + d:y1 - d, x0 + d:x1 - d] = im[y0:y1, x0:x1].mean((0, 1))
out = Image.fromarray(im.astype('uint8')).filter(ImageFilter.UnsharpMask(1.2, 45, 2)); p = os.path.join(ART, 'hd', 'wide_%s.webp' % ID); out.save(p, quality=Q, method=6); print(p, out.size, os.path.getsize(p) // 1024, 'KB')
