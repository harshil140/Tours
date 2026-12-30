# Builds the hero's walk toward and away from the camera by bending the painted
# front and back views: each leg lifts in turn, the body bobs, arms counter-swing
# and the cape stirs. Writes 4x4 sheets for tools/prepare-sprites.py; painted
# sheets with the same names can simply replace them.
# Usage: python3 -I tools/make-turn-walk.py <hero.png turnaround> <walk_hero.png> <out folder>
import sys, os, math
import numpy as np
from PIL import Image, ImageEnhance

art = np.asarray(Image.open(sys.argv[1]).convert('RGB'), dtype=np.float32)
r, g, b = art[..., 0], art[..., 1], art[..., 2]
spill = g - np.maximum(r, b)
alpha = np.clip((90 - spill) / 60, 0, 1) * 255
g2 = np.where(spill > 0, np.maximum(r, b), g)  # take the green off the edges
# the generator's watermark overlaps the back view's right boot: paint its pale
# pixels back to boot leather inside the boot, and clear them outside it
box = (slice(680, 750), slice(1095, 1165))
pale = (np.minimum(r[box], b[box]) > 62) & (alpha[box] > 0)
inside = (np.arange(1095, 1165) < 1133)[None, :]
for channel, leather in zip((r, g2, b), (52, 40, 34)):
    channel[box] = np.where(pale & inside, leather, channel[box])
alpha[box] = np.where(pale & ~inside, 0, alpha[box])
keyed = Image.fromarray(np.dstack([r, g2, b, alpha]).astype(np.uint8), 'RGBA')

# how tall the side walk stands, so all three directions match
side = Image.open(sys.argv[2]).convert('RGBA')
cw = side.width // 4
heights = []
for n in range(15):
    box = side.crop((n % 4 * cw, n // 4 * cw, (n % 4 + 1) * cw, (n // 4 + 1) * cw)).getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    heights.append(box[3] - box[1])
STAND = sorted(heights)[7] * 1.09
CELL = 512
FOOT = 470  # ground line inside a cell
W = art.shape[1]


def view(x0, x1):
    im = keyed.crop((x0, 0, x1, art.shape[0]))
    box = im.getchannel('A').point(lambda v: 255 if v > 128 else 0).getbbox()
    im = im.crop(box)
    k = STAND / im.height
    im = im.resize((round(im.width * k), round(STAND)), Image.LANCZOS)
    cell = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
    cell.paste(im, ((CELL - im.width) // 2, FOOT - im.height))
    return np.asarray(cell, dtype=np.float32)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def sample(img, sx, sy):
    x0 = np.clip(np.floor(sx).astype(int), 0, CELL - 2)
    y0 = np.clip(np.floor(sy).astype(int), 0, CELL - 2)
    fx = np.clip(sx - x0, 0, 1)[..., None]
    fy = np.clip(sy - y0, 0, 1)[..., None]
    pre = img.copy()
    pre[..., :3] *= pre[..., 3:] / 255
    top = pre[y0, x0] * (1 - fx) + pre[y0, x0 + 1] * fx
    low = pre[y0 + 1, x0] * (1 - fx) + pre[y0 + 1, x0 + 1] * fx
    out = top * (1 - fy) + low * fy
    out[..., :3] /= np.maximum(out[..., 3:] / 255, 1e-3)
    return np.clip(out, 0, 255)


def walk(img, away):
    yy, xx = np.mgrid[0:CELL, 0:CELL].astype(np.float32)
    cx, top = CELL / 2, FOOT - STAND
    v = (yy - top) / STAND          # 0 at the hood, 1 at the soles
    u = (xx - cx) / STAND           # sideways, in body heights
    frames = []
    for n in range(16):
        ph = n / 16 * math.tau
        # one foot is in the air at a time
        lift = {-1: max(0.0, math.sin(ph)), 1: max(0.0, -math.sin(ph))}
        bob = (abs(math.sin(ph)) - 0.6) * 0.022 * STAND
        sx, sy = xx.copy(), yy.copy()
        sy += bob * (1 - smooth(0.62, 0.97, v))  # body rises, planted foot stays
        for side_, amount in lift.items():
            mine = smooth(-0.012, 0.012, u * side_)
            # below the hip the leg shortens: knee up, heel off the ground
            reach = np.clip((v - 0.56) / 0.44, 0, 1.2)
            legs = 1 - smooth(0.17, 0.23, np.abs(u))
            sy += mine * legs * amount * 0.105 * STAND * reach ** 1.15
            # the lifted knee and boot swing in a touch, and toward or away from us
            sx += mine * legs * amount * side_ * (0.016 if away else 0.022) * STAND * np.sin(np.clip(reach, 0, 1) * math.pi * 0.9)
            # the arm on the other side swings through
            arm = smooth(0.13, 0.17, u * -side_) * smooth(0.24, 0.36, v) * (1 - smooth(0.66, 0.74, v))
            sy += arm * amount * 0.035 * STAND * np.clip((v - 0.24) / 0.4, 0, 1)
        # shoulders roll and the loose hem of the cape stirs behind the legs
        sx += math.sin(ph) * 0.009 * STAND * (1 - smooth(0.35, 0.6, v))
        sx += smooth(0.45, 0.8, v) * smooth(0.14, 0.24, np.abs(u)) * np.sin(ph * 2 + v * 9 + np.sign(u)) * 0.012 * STAND
        frames.append(Image.fromarray(sample(img, sx, sy).astype(np.uint8), 'RGBA'))
    return frames


os.makedirs(sys.argv[3], exist_ok=True)
for name, (x0, x1), away in (('walk_down', (0, W // 3), False), ('walk_up', (2 * W // 3, W), True)):
    base = view(x0, x1)
    # the paintings are a shade darker than the side sheets: lift them to match
    r_, g_, b_, a_ = Image.fromarray(base.astype(np.uint8), 'RGBA').split()
    lit = ImageEnhance.Brightness(Image.merge('RGB', (r_, g_, b_))).enhance(1.16)
    base = np.asarray(Image.merge('RGBA', (*lit.split(), a_)), dtype=np.float32)
    sheet = Image.new('RGBA', (CELL * 4, CELL * 4), (0, 0, 0, 0))
    for n, f in enumerate(walk(base, away)):
        sheet.paste(f, (n % 4 * CELL, n // 4 * CELL))
    sheet.save(os.path.join(sys.argv[3], f'{name}_hero.png'))
    print(name)
