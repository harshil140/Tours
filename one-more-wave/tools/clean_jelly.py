"""White paper left between the lantern jelly's tentacles: gone. The light on its bell stays.
   python3 -I tools/clean_jelly.py <strip.webp> <cells> <out.webp>"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
a = np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(float); n = int(sys.argv[2]); w = a.shape[1] // n
for i in range(n):
    f = a[:, i * w:i * w + w]; lo = f[..., :3].min(-1); hi = f[..., :3].max(-1); pale = (lo > 178) & (hi - lo < 62); body = (f[..., 3] > 150) & ~pale; rim = 0
    for y in range(f.shape[0]):                          # the bell ends where the row is no longer one solid piece
        x = np.flatnonzero(f[y, :, 3] > 150)
        if len(x) > 20 and body[y, x[0]:x[-1] + 1].mean() > .86: rim = y
        elif rim and y - rim > 14 and y > f.shape[0] * .4: break
    low = np.arange(f.shape[0])[:, None] > rim; seed = low & (lo > 222) & (hi - lo < 34) & (f[..., 3] > 60); gone = nd.binary_propagation(seed, mask=low & pale); near = nd.binary_dilation(gone, iterations=2) & ~gone & low
    f[..., 3] = np.where(gone, 0, np.where(near, f[..., 3] * np.clip((250 - lo) / 90, 0, 1), f[..., 3]))
Image.fromarray(a.astype('uint8'), 'RGBA').save(sys.argv[3], quality=88, method=6)
