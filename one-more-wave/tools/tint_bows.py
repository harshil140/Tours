"""The three fused ballistas until they have paintings of their own: the finished ballista tower and its bow, their timber dyed.
   python3 tools/tint_bows.py   (writes r1_/r2_/rw_ of dragonbow, stormlance, winterbow and serpentbow)"""
import os, numpy as np
from PIL import Image
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
# dark, middle and light of the timber; how much the stone takes on; the colour of the lamps
DYE = {'dragonbow': [(26, 10, 10), (122, 34, 22), (255, 176, 84), (1.04, .93, .88)],
       'stormlance': [(18, 14, 40), (76, 60, 140), (206, 190, 255), (.94, .93, 1.08)],
       'winterbow': [(22, 40, 62), (92, 142, 178), (238, 250, 255), (.95, 1.02, 1.1)],
       'serpentbow': [(14, 30, 14), (62, 92, 40), (206, 222, 120), (.95, 1.04, .92)]}
def dye(im, d):
    a = np.asarray(im.convert('RGBA')).astype(float); rgb = a[..., :3]; hi = rgb.max(-1); lo = rgb.min(-1); sat = (hi - lo) / np.maximum(hi, 1); l = (rgb @ [.3, .59, .11]) / 255
    wood = np.clip((sat - .2) / .16, 0, 1) * (rgb[..., 0] > rgb[..., 2])
    ramp = np.stack([np.interp(np.clip(l * 1.25, 0, 1), [0, .42, 1], [d[0][k], d[1][k], d[2][k]]) for k in range(3)], -1)
    out = rgb * np.array(d[3]) * (1 - wood[..., None]) + (ramp * .72 + rgb * np.array(d[3]) * .28) * wood[..., None]
    return Image.fromarray(np.dstack([np.clip(out, 0, 255), a[..., 3]]).astype('uint8'), 'RGBA')
for name, d in DYE.items():
    for src, to in (('r2_ballista', 'r1_'), ('r3_ballista', 'r2_'), ('rw_ballista', 'rw_')):
        dye(Image.open(f'{P}/{src}.webp'), d).save(f'{P}/{to}{name}.webp', quality=90, method=6)
