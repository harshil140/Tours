"""The turning mill wheel of Amber Hollow: python tools/world/wheel.py <folder with spin00.png ...>  (rendered with OMW_SPIN=20 and the crop WHEEL.box of src/art-autumn.js).
   Only what the turning changes is kept, with a soft edge; the land round it stays the land's own picture."""
import sys, glob, numpy as np
from PIL import Image
from scipy import ndimage as nd
a = np.stack([np.asarray(Image.open(f).convert('RGB')).astype('f4') for f in sorted(glob.glob(sys.argv[1] + '/spin*.png'))]); n, h, w, _ = a.shape; assert n == 20
move = nd.gaussian_filter((a.max(0) - a.min(0)).max(-1), 1.2) > 26; move = nd.binary_opening(move, iterations=1); lab, m = nd.label(nd.binary_dilation(move, iterations=5)); size = nd.sum(move, lab, range(1, m + 1)); move = nd.binary_fill_holes(lab == 1 + np.argmax(size)); al = np.clip(nd.distance_transform_edt(move) / 5, 0, 1) * 255
out = np.zeros((h * 4, w * 5, 4), 'u1')
for k in range(n): y, x = k // 5 * h, k % 5 * w; out[y:y + h, x:x + w, :3] = a[k]; out[y:y + h, x:x + w, 3] = al
out[out[..., 3] == 0] = 0; Image.fromarray(out).save('src/painted/wheel_autumn.webp', quality=86, alpha_quality=90, method=6); print((w, h), 'moving part', round(float((al > 0).mean()), 2))
