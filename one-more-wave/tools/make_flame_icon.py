"""The button of the Phoenix's Unbroken Flame, from the player's picture (transparent, 1024 x 1024): python3 tools/make_flame_icon.py picture.png
The grey halo round the flame goes, the torn lower edge melts into a red glow like that of the other buttons."""
import sys
import numpy as np
from PIL import Image, ImageFilter
SIZE, N = 256, 1024
p = np.asarray(Image.open(sys.argv[1]).convert('RGBA').resize((N, N), Image.LANCZOS)).astype(float)
rgb, a = p[..., :3], p[..., 3] / 255
y, x = np.mgrid[0:N, 0:N]
sat = rgb.max(2) - rgb.min(2)
flame = np.clip((x - 500) / 20, 0, 1) * (y < 660)          # only here is there a halo; the bird keeps its own edge
beak = (x < 580) & (y < 530) & (sat > 45)
keep = np.maximum(np.clip((sat - 45) / 70, 0, 1), np.clip((rgb.max(2) - 130) / 60, 0, 1))  # colour, or the white-hot heart
a = a * np.where(beak, 1, 1 - flame + flame * keep)
a *= np.clip((850 - y) / 170, 0, 1) ** .8 * (y < 850)      # the body fades out below
cx, cy, r = 515, 462, 452
bird = Image.fromarray(np.dstack([rgb, a * 255]).clip(0, 255).astype('uint8'), 'RGBA')
d = np.hypot(x - cx, y - cy) / r
glow = np.dstack([np.full((N, N), 151.), np.full((N, N), 40.), np.full((N, N), 11.), 235 * np.clip((1 - d) / .55, 0, 1) ** .9])
out = Image.fromarray(glow.astype('uint8'), 'RGBA'); out.alpha_composite(bird)
q = np.asarray(out).astype(float).copy(); q[..., 3] *= np.clip((1.02 - d) / .05, 0, 1)
box = (cx - r, cy - r, cx + r, cy + r)
im = Image.fromarray(q.astype('uint8'), 'RGBA').crop(box).resize((SIZE, SIZE), Image.LANCZOS).filter(ImageFilter.UnsharpMask(.8, 60, 2))
im.save('src/painted/i_unbrokenflame.webp', quality=95, method=6)
