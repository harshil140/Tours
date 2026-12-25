"""Cut the realistic tower and enemy pictures: python -I tools/slice_real.py <towers dir> <enemies dir> <second enemies dir>
Towers: <name>_1..3.png become r1_..r3_<name>.webp with the stone foot 190 px wide and centred; weapons become rw_<name>.webp.
Enemies: walk_<name>.png (4 x 2 cells) become a_<name>.webp, eight frames in a row on one ground line, and <name>.webp, the portrait."""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
A, E1, E2 = sys.argv[1:4]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
def clean(im):                                          # keep the figure and whatever large belongs to it; stray marks and dust go
    a = np.array(im.convert('RGBA')); lab, n = nd.label(a[..., 3] > 70); size = nd.sum(np.ones_like(lab), lab, range(1, n + 1)); keep = np.isin(lab, 1 + np.flatnonzero(size > max(size) * .012))
    # a mark at the lower right corner is never part of the figure
    main = lab == 1 + int(np.argmax(size)); x1 = np.flatnonzero(main.any(0))[-1]
    for i in np.flatnonzero(size > max(size) * .012) + 1:
        if i != 1 + int(np.argmax(size)) and np.flatnonzero((lab == i).any(0))[0] > x1: keep &= lab != i
    a[..., 3] = np.where(nd.binary_dilation(keep, iterations=4), a[..., 3], 0); a[..., 3] = np.clip((a[..., 3].astype(int) - 12) * 255 // 243, 0, 255); return a
def save(a, name, q=88): Image.fromarray(a).save(os.path.join(OUT, name + '.webp'), quality=q, method=6)
def shrink(a, w, h):                                    # premultiplied, so no dark or light fringe creeps in
    f = a.astype(float); f[..., :3] *= f[..., 3:] / 255; f = np.stack([np.array(Image.fromarray(f[..., i].astype('float32')).resize((w, h), Image.LANCZOS)) for i in range(4)], -1); al = np.clip(f[..., 3:], 0, 255); f[..., :3] = np.where(al > 1, f[..., :3] / np.maximum(al, 1) * 255, 0); f[..., 3:] = al; return np.clip(f, 0, 255).astype('uint8')
for t in ('ballista', 'inferno', 'frost', 'venom', 'tesla', 'mortar', 'barracks'):
    for i in (1, 2, 3):
        a = clean(Image.open(f'{A}/{t}_{i}.png')); ys, xs = np.nonzero(a[..., 3] > 60); y0, y1 = ys.min(), ys.max() + 1; low = a[int(y1 - (y1 - y0) * .12):y1, :, 3] > 90; c = np.flatnonzero(low.any(0)); f0, f1 = c[0], c[-1] + 1; mid = (f0 + f1) / 2; half = max(mid - xs.min(), xs.max() + 1 - mid) + 2
        k = 190 / (f1 - f0); p = np.pad(a, ((0, 0), (400, 400), (0, 0))); b = p[y0:y1, int(400 + mid - half):int(400 + mid + half)]; b = shrink(b, round(b.shape[1] * k), round(b.shape[0] * k)); save(b, f'r{i}_{t}'); print(t, i, b.shape[1], b.shape[0])
for t in ('ballista', 'mortar'):
    a = clean(Image.open(f'{A}/{t}_weapon.png')); ys, xs = np.nonzero(a[..., 3] > 60); b = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; k = 190 / b.shape[1]; b = shrink(b, 190, round(b.shape[0] * k)); save(b, 'rw_' + t); print('weapon', t, b.shape[:2])
for t in ('grunt', 'tank', 'regen', 'shield', 'splitter', 'support', 'runner', 'swarm'):
    im = Image.open(f'{E2 if t in ("runner", "swarm") else E1}/walk_{t}.png').convert('RGBA'); fr = [clean(im.crop((x * 512, y * 512, x * 512 + 512, y * 512 + 512))) for y in (0, 1) for x in range(4)]
    box = [(np.nonzero(f[..., 3] > 60)) for f in fr]; bot = [b[0].max() for b in box]; top = min(b[0].min() for b in box); l = min(b[1].min() for b in box); r = max(b[1].max() for b in box); ground = int(np.median(bot)); H = {'runner': 118, 'swarm': 112}.get(t, 176); hh = ground + 1 - top; k = H / 1.06 / hh; pad = int(hh * .06)
    cells = []
    for f, b in zip(fr, bot):
        d = b - ground if abs(b - ground) > 14 else 0        # a frame that slipped off the line is put back
        g = np.zeros((hh + pad, r - l + 9, 4), 'uint8'); src = f[max(0, top - pad + d):ground + 1 + d, max(0, l - 4):r + 5]; g[-src.shape[0]:, :src.shape[1]] = src; cells.append(shrink(g, round(g.shape[1] * k), H))
    save(np.concatenate(cells, 1), 'a_' + t, 86); f = cells[0]; ys, xs = np.nonzero(f[..., 3] > 60); save(f[ys.min():, xs.min():xs.max() + 1], t); print(t, cells[0].shape[:2], [int(b) for b in bot])
