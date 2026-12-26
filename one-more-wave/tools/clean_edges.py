"""Takes the pale, jagged rim off cut-out strips: python -I tools/clean_edges.py <in.webp...> <out folder>. A rim pixel lighter than the figure just inside it takes the inner colour; dark lines stay."""
import sys, os, io, numpy as np
from PIL import Image
from scipy import ndimage as nd
from multiprocessing import Pool
OUT = sys.argv[-1]; L = np.array([.3, .59, .11], 'f4')
def one(f):
    m = np.asarray(Image.open(f).convert('RGBA')).astype('f4'); c, a = m[..., :3], m[..., 3]; opaque = a > 200; d = nd.distance_transform_edt(np.pad(opaque, 1))[1:-1, 1:-1]
    far, (i, j) = nd.distance_transform_edt(d <= 2.6, return_indices=True); inner = nd.uniform_filter(np.where((d > 2.6)[..., None], c, 0), (3, 3, 1)) / np.maximum(nd.uniform_filter((d > 2.6).astype('f4'), 3), .05)[..., None]; q = inner[i, j]
    light = c @ L - q @ L; t = np.clip((light - 8) / 26, 0, 1) * (d <= 2.6) * (far < 6) * np.clip((3.2 - d) / 1.2, 0, 1); c = c * (1 - t[..., None]) + q * t[..., None] * np.where(d <= 1, .82, .94)[..., None]
    rim = (a > 0) & (d <= 1); a = np.where(rim & (light > 14) & (far < 6), a * .8, a)
    b = io.BytesIO(); Image.fromarray(np.dstack([c, a]).clip(0, 255).round().astype('u1')).save(b, 'webp', quality=88, method=5, alpha_quality=92); open(os.path.join(OUT, os.path.basename(f)), 'wb').write(b.getvalue()); return os.path.getsize(f), len(b.getvalue())
if __name__ == '__main__':
    with Pool(4) as p: r = p.map(one, sys.argv[1:-1])
    print(len(r), 'strips', sum(x[0] for x in r) >> 10, 'KB ->', sum(x[1] for x in r) >> 10, 'KB')
