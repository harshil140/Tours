"""Step 3: join the strips of a render and save what the game loads: python tools/world/pack.py <map id> <folder with s0.png..s3.png> [older render.png to compare with]
   A finished whole.png in that folder is used instead (join, then foam.py for Citadel Walk, then cut_details.py + details.py).
   Each strip is 9.6 tiles wide at 220 pixels per tile and carries .2 tile more at its inner edges, which is blended."""
import sys, os, json, numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None; ID, D = sys.argv[1:3]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'painted'); LAP = 44; HERE = os.path.dirname(os.path.abspath(__file__))
VIEW = json.load(open(f'{HERE}/{ID}.json')).get('view', [-3.7, -3.1, 34.7, 17.9]); W, H, STEP = round((VIEW[2] - VIEW[0]) * 220), round((VIEW[3] - VIEW[1]) * 220), 2112; STRIPS = W // STEP      # a small land names its own view
if os.path.exists(f'{D}/whole.png'): im = Image.open(f'{D}/whole.png').convert('RGB')      # joined before, with the ground details of details.py
else:
  sum_ = np.zeros((H, W, 3), 'f4'); wt = np.zeros((1, W, 1), 'f4')
  for i in range(STRIPS):
      a = np.asarray(Image.open(f'{D}/s{i}.png').convert('RGB')).astype('f4'); x = STEP * i - (LAP if i else 0); w = np.ones(a.shape[1], 'f4'); ramp = (np.arange(2 * LAP) + .5) / (2 * LAP)
      assert a.shape[:2] == (H, STEP + (LAP if i else 0) + (LAP if i < STRIPS - 1 else 0)), a.shape
      if i: w[:2 * LAP] = ramp
      if i < STRIPS - 1: w[-2 * LAP:] = ramp[::-1]
      sum_[:, x:x + a.shape[1]] += a * w[None, :, None]; wt[:, x:x + a.shape[1]] += w[None, :, None]
  im = Image.fromarray((sum_ / wt + .5).clip(0, 255).astype('u1'))
os.makedirs(OUT + '/hd', exist_ok=True)
im.resize((W // 2, H // 2), Image.LANCZOS).save(f'{OUT}/world_{ID}.webp', quality=84, method=6); size = os.path.getsize(f'{OUT}/world_{ID}.webp')
for y in range(H // 924):
    for x in range(W // 1056): f = f'{OUT}/hd/{ID}_{x}_{y}.webp'; im.crop((x * 1056, y * 924, x * 1056 + 1056, y * 924 + 924)).save(f, quality=86, method=5); size += os.path.getsize(f)
print(ID, round(size / 1e6, 1), 'MB')
if len(sys.argv) > 3:
    o = Image.open(sys.argv[3]).convert('RGB'); b = lambda q: np.asarray(q.filter(ImageFilter.GaussianBlur(6))).astype('f4'); d = abs(b(im.resize(o.size, Image.LANCZOS)) - b(o)).mean(2)
    print('mean change once blurred %.2f, 99.9%% of spots under %.1f, worst %.0f at' % (d.mean(), np.percentile(d, 99.9), d.max()), np.unravel_index(d.argmax(), d.shape))
