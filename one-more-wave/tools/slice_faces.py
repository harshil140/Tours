"""Portraits (p_<id>) from the standing picture of a hero's walk_ sheet: python -I tools/slice_faces.py <folder>. Head and shoulders on a dark ground lit in the hero's colour."""
import sys, os, numpy as np, scipy.ndimage as nd
from PIL import Image, ImageFilter
D = sys.argv[1]; OUT = os.environ.get('OMW_OUT', 'src/painted')
TONE = {'marshal': (150, 60, 40), 'alchemist': (60, 120, 50), 'merchant': (160, 110, 40), 'necromancer': (100, 60, 160), 'sunpriest': (190, 140, 50), 'engineer': (50, 120, 160), 'tempest': (50, 140, 140)}
for t, tone in TONE.items():
    p = f'{D}/walk_{t}.png'
    if not os.path.exists(p): continue
    f = Image.open(p).convert('RGBA').crop((0, 1536, 512, 2048)); a = np.asarray(f)[..., 3] > 128
    body = a & (np.abs(np.arange(512) - 256)[None] < 90); top = np.where(body.sum(1) > 24)[0][0]; row = a[top + 10:top + 60]; row = row & (np.abs(np.arange(512) - 256)[None] < 70); cx = int(np.where(row)[1].mean())
    Y0 = np.arange(512)[:, None]; n = 176; g = np.array(f); hard = Image.fromarray(np.uint8(a) * 255); edge = np.asarray(hard.filter(ImageFilter.MinFilter(3))) > 0; w = (g[..., :3].min(-1) > 205) & (g[..., :3].max(-1).astype(int) - g[..., :3].min(-1) < 26); near = np.asarray(hard.filter(ImageFilter.MinFilter(9))) == 0        # the white rim of the cut-out, and paper left near it
    lab, k = nd.label((g[..., :3].min(-1) > 244) & a); w |= nd.binary_dilation(np.isin(lab, 1 + np.flatnonzero(nd.sum(lab > 0, lab, range(1, k + 1)) > 150)), iterations=2); near |= w & (Y0 < top + 90) & (lab > 0) | nd.binary_dilation(np.isin(lab, 1 + np.flatnonzero(nd.sum(lab > 0, lab, range(1, k + 1)) > 150)), iterations=2)
    m = Image.fromarray(np.uint8(edge & ~(w & near)) * 255).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.9)); g[..., 3] = np.asarray(m); f = Image.fromarray(g).crop((cx - n // 2, top - 14, cx + n // 2, top - 14 + n)).resize((384, 384), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.2, 70, 2))
    Y, X = np.mgrid[:384, :384]; q = np.clip(1 - np.hypot(X - 192, Y - 150) / 270, 0, 1)[..., None] ** 1.4
    bg = Image.fromarray((np.array((20, 14, 20)) * (1 - q) + np.array(tone) * q).astype('uint8')).convert('RGBA'); bg.alpha_composite(f)
    old = Image.open(f'{OUT}/p_{t}.webp').size; bg.convert('RGB').resize(old, Image.LANCZOS).save(f'{OUT}/p_{t}.webp', quality=90, method=6); print(t, old)
