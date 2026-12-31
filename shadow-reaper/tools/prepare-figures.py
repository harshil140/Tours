# Builds the hero and palace guard sprites from painted sheets (green background):
# a five-view turnaround animated as a paper doll (legs move under the robe) and
# the hero's painted action poses. Writes the same atlas layout as render-hero.mjs.
# Usage: python3 -I tools/prepare-figures.py <folder with all the sheets>
import json, math, os, sys
import numpy as np
from PIL import Image, ImageFilter

src, art = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art')
W, H, AX, AY, TALL = 230, 204, 115, 176, 132
VIEWS = [0, 1, 2, 6, 7]                      # east, south-east, south, north, north-east
PANEL = {2: 0, 1: 1, 0: 2, 7: 3, 6: 4}       # where each view stands on a turnaround
SS = 2                                       # compose at twice size, then shrink

def keyed(name):
    a = np.array(Image.open(os.path.join(src, name)).convert('RGB')).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    over = g - np.maximum(r, b)
    alpha = np.where(g > 150, np.clip((110 - over) * 255 // 70, 0, 255), 255)
    # nothing drawn is greener than it is red or blue, so any excess is the screen
    a[..., 1] = np.minimum(g, np.maximum(r, b) + 2)
    return Image.fromarray(np.dstack([a, alpha]).astype(np.uint8), 'RGBA')

def blobs(mask):
    seen = np.zeros_like(mask)
    for y, x in zip(*np.nonzero(mask)):
        if seen[y, x]:
            continue
        seen[y, x] = True
        stack, pts = [(y, x)], []
        while stack:
            cy, cx = stack.pop()
            pts.append((cy, cx))
            for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                if 0 <= ny < mask.shape[0] and 0 <= nx < mask.shape[1] and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        yield np.array(pts)

def cell(im, cols, rows, i):
    w, h = im.width / cols, im.height / rows
    part = im.crop((round(i % cols * w), round(i // cols * h), round((i % cols + 1) * w), round((i // cols + 1) * h)))
    found = list(blobs(np.array(part)[..., 3] > 200))
    big = max(len(b) for b in found)
    keep = [b for b in found if len(b) > max(60, big * 0.03)]
    mask = np.zeros(part.size[::-1], bool)
    for b in keep:
        mask[b[:, 0], b[:, 1]] = True
    a = np.array(part)
    soft = mask.copy()                        # keep the soft edge round what survives
    for axis in (0, 1):
        for step in (1, -1, 2, -2):
            soft |= np.roll(mask, step, axis)
    a[..., 3] = np.where(soft, a[..., 3], 0)
    out = Image.fromarray(a, 'RGBA')
    return out.crop(out.getbbox())

def centre(a):
    h = a.shape[0]
    xs = np.nonzero(a[int(h * 0.3):int(h * 0.62), :, 3] > 200)[1]
    return int(np.median(xs))

class Figure:
    """A standing view, with whatever shows below the hem cut into two legs."""
    def __init__(self, im, hem, scale):
        self.scale, self.full = scale, im
        a = np.array(im)
        self.cx, self.h = centre(a), a.shape[0]
        cut = self.cut = int(self.h * hem)
        low = a[..., 3] > 40
        low[:cut] = False
        low[:, :max(0, self.cx - int(self.h * 0.17))] = False   # spear and shield stay with the body
        low[:, self.cx + int(self.h * 0.17):] = False
        legs = np.zeros_like(low)
        for b in blobs(low):
            if np.ptp(b[:, 1]) + 1 > self.h * 0.045 and b[:, 0].max() > self.h * 0.93:
                legs[b[:, 0], b[:, 1]] = True
        mid = int(np.median(np.nonzero(legs)[1]))
        upper = a.copy()
        upper[..., 3] = np.where(legs & (np.arange(self.h)[:, None] > cut + 2), 0, a[..., 3])
        self.upper = Image.fromarray(upper, 'RGBA')
        row = np.arange(self.h)[:, None]
        column = np.arange(a.shape[1])[None, :]
        under = (row > cut - self.h * 0.05) & (row <= cut)       # hidden overlap under the hem
        self.legs = []
        for side in (-1, 1):
            half = (column < mid) if side < 0 else (column >= mid)
            ys, lx = np.nonzero((legs & half)[cut:cut + int(self.h * 0.05)])
            stem = under & (column >= lx.min()) & (column <= lx.max()) if len(lx) else under & False
            leg = a.copy()
            leg[..., 3] = np.where((legs & half) | stem, a[..., 3], 0)
            self.legs.append(Image.fromarray(leg, 'RGBA'))

def place(canvas, im, pivot, at, scale, angle=0, shear=0, sy=1):
    """Draw im so that its point `pivot` lands on `at` (cell units)."""
    c, s = math.cos(angle), math.sin(angle)
    k = scale * SS
    a, b, d, e = c * k, (c * shear - s * sy) * k, s * k, (s * shear + c * sy) * k
    X, Y = at[0] * SS, at[1] * SS
    det = a * e - b * d
    inv = (e / det, -b / det, pivot[0] - (e * X - b * Y) / det, -d / det, a / det, pivot[1] - (-d * X + a * Y) / det)
    layer = im.transform(canvas.size, Image.AFFINE, inv, Image.BICUBIC)
    canvas.alpha_composite(layer)

def doll(fig, view, phase=0.0, swing=0.0, bob=0.0, lean=0.0, squat=0.0, shift=(0, 0)):
    cv = Image.new('RGBA', (W * SS, H * SS))
    k = fig.scale
    side = {0: 1.0, 1: 0.55, 7: 0.55}.get(view, 0.0)   # how much the stride shows sideways
    bx, by = AX + shift[0], AY + shift[1]
    drop = (fig.h - fig.cut) * k
    hip = by - drop * (1 - squat)
    for i, leg in enumerate(fig.legs):
        t = math.sin(phase * math.tau + i * math.pi)
        lift = max(0.0, math.cos(phase * math.tau + i * math.pi)) * swing * (0.34 - side * 0.16)
        back = 1 - swing * (1 - side) * 0.1 * max(0.0, -t)
        place(cv, leg, (fig.cx, fig.cut), (bx, hip), k, shear=t * swing * 0.55 * side, sy=(1 - squat) * (1 - lift) * back)
    place(cv, fig.upper, (fig.cx, fig.cut), (bx, hip - bob), k, angle=lean)
    return cv

def fallen(fig, i):
    cv = Image.new('RGBA', (W * SS, H * SS))
    place(cv, fig.full, (fig.cx, fig.h), (AX + i * 9, AY - i * 3), fig.scale, angle=-(i / 5) ** 1.5 * 1.4, sy=1 - i * 0.03)
    return cv

def pose(im, scale, shift=(0, 0), angle=0.0):
    cv = Image.new('RGBA', (W * SS, H * SS))
    a = np.array(im)
    ys, xs = np.nonzero(a[..., 3] > 200)
    low = xs[ys > a.shape[0] * 0.86]          # stand it on the middle of its feet
    place(cv, im, ((low.min() + low.max()) / 2, a.shape[0]), (AX + shift[0], AY + shift[1]), scale, angle=angle)
    return cv

def facing(view):
    q = view / 8 * math.tau
    return math.cos(q), math.sin(q) * 0.6

def atlas(name, anims):
    per = sum(len(anims[0][k]) for k in anims[0])
    total = per * len(VIEWS)
    cols = min(4096 // W, math.ceil(math.sqrt(total * H / W)) + 1)
    rows = math.ceil(total / cols)
    body = Image.new('RGBA', (cols * W, rows * H))
    info = {'w': W, 'h': H, 'cols': cols, 'ax': AX, 'ay': AY, 'tall': TALL, 'views': VIEWS, 'per': per}
    at = 0
    for key, frames in anims[0].items():
        info[key] = [at, len(frames)]
        at += len(frames)
    for d in range(len(VIEWS)):
        i = d * per
        for frames in anims[d].values():
            for f in frames:
                body.paste(f.resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.0, 70, 2)), ((i % cols) * W, (i // cols) * H))
                i += 1
    a = np.array(body.resize((body.width // 2, body.height // 2), Image.BILINEAR))[..., 3]
    fat = a.copy()
    for axis in (0, 1):
        for step in (1, -1):
            fat = np.maximum(fat, np.roll(a, step, axis))
    rim = np.full(fat.shape + (4,), 255, np.uint8)
    rim[..., 3] = fat
    body.save(os.path.join(art, name + '.webp'), quality=88, method=4)
    Image.fromarray(rim, 'RGBA').save(os.path.join(art, name + '-rim.webp'), quality=50, method=4)
    meta[name] = info
    print(name, body.size, per, 'frames x', len(VIEWS))

meta = json.load(open(os.path.join(art, 'sprites.json')))

# ---------- the hero ----------
turn = keyed('1-hero-turnaround.png')
stand = [cell(turn, 5, 1, i) for i in range(5)]
scale = TALL / stand[0].height
acts = keyed('2-hero-attacks.png')
sneak, run, windup, slash, spin, lunge = [cell(acts, 3, 2, i) for i in range(6)]
# the action sheet is drawn at its own size: match the hoods
act = scale * 1.2

def cycle(name):
    sheet = keyed(name)
    frames = [cell(sheet, 4, 2, i) for i in range(8)]
    return frames, TALL * 0.97 / np.median([f.height for f in frames])

def stride(im, k, lean=0.0, lift=0.0):
    """One painted walk frame, stood on its lowest foot and centred on the body."""
    cv = Image.new('RGBA', (W * SS, H * SS))
    a = np.array(im)
    hood = np.nonzero(a[:int(a.shape[0] * 0.2), :, 3] > 200)[1]     # the head is the steadiest thing
    place(cv, im, ((np.median(hood) * 0.5 + centre(a) * 0.5), a.shape[0]), (AX, AY - lift), k, angle=lean)
    return cv

walks = {0: cycle('1-hero-walk-side.png'), 2: cycle('2-hero-walk-front.png'), 6: cycle('3-hero-walk-back.png')}
walks[1], walks[7] = walks[2], walks[6]

def hood_width(frames):
    # the hood is drawn the same size standing or crouched, so it sets the scale
    return np.median([np.count_nonzero(np.array(f)[int(f.height * 0) + 28, :, 3] > 200) for f in frames])

def creep(name, walk):
    sheet = keyed(name)
    frames = [cell(sheet, 4, 2, i) for i in range(8)]
    return frames, walk[1] * hood_width(walk[0]) / hood_width(frames)

creeps = {0: creep('1-crouch-walk-side.png', walks[0]), 2: creep('2-crouch-walk-front.png', walks[2]), 6: creep('3-crouch-walk-back.png', walks[6])}
creeps[1], creeps[7] = creeps[2], creeps[6]
for v in (0, 2, 6):
    print('view', v, 'crouch / walk height', round(float(np.median([f.height for f in creeps[v][0]]) * creeps[v][1] / (np.median([f.height for f in walks[v][0]]) * walks[v][1])), 2))

views = []
for view in VIEWS:
    fig = Figure(stand[PANEL[view]], 0.755, scale)
    dx, dy = facing(view)
    side = view == 0
    views.append({
        'idle': [doll(fig, view, bob=b) for b in (0, 0.7, 1.2, 0.6)],
        'walk': [stride(f, walks[view][1], 0, abs(math.sin(i / 4 * math.pi)) * 2.5) for i, f in enumerate(walks[view][0])],
        'run': [stride(f, walks[view][1], 0.14 * dx, abs(math.sin(i / 8 * math.tau)) * 4) for i, f in enumerate(walks[view][0])],
        'creep': [stride(f, creeps[view][1]) for f in creeps[view][0]],
        'crouch': [stride(creeps[view][0][1], creeps[view][1], 0, b) for b in (0, 0.8)],
        'slashA': [pose(windup, act, (-4, 0)), pose(windup, act, (-7, 0), -0.06), pose(slash, act, (2, 0)), pose(slash, act, (9, 0), 0.05),
                   pose(slash, act, (11, 0), 0.06), pose(slash, act, (9, 0)), pose(slash, act, (5, 0)), pose(spin, act, (2, 0))],
        'slashB': [pose(windup, act, (-4, 0)), pose(spin, act, (-2, 0), -0.08), pose(spin, act, (6, 0)), pose(slash, act, (10, 0), 0.08),
                   pose(slash, act, (8, 0)), pose(spin, act, (4, 0)), pose(spin, act), doll(fig, view, lean=0.08 * dx)],
        'roll': [pose(run, act, (0, -3), 0.12)] * 2 + [pose(lunge, act, (0, -7), 0.1)] * 4 + [pose(run, act, (0, -2))] * 2,
        'fall': [fallen(fig, i) for i in range(6)],
    })
atlas('reaper', views)

# ---------- the palace soldiers ----------
def soldier(name, sheet, hem, rise):
    """rise: how much of the drawing is the man rather than what stands above him."""
    turn = keyed(sheet)
    stand = [cell(turn, 5, 1, i) for i in range(5)]
    scale = TALL / (stand[0].height * rise)
    views = []
    for view in VIEWS:
        fig = Figure(stand[PANEL[view]], hem, scale)
        dx, dy = facing(view)
        def thrust(t):
            # draw back, drive the spear forward, recover
            k = -t / 0.4 if t < 0.4 else -1 + (t - 0.4) / 0.2 * 2.4 if t < 0.6 else 1.4 * (1 - (t - 0.6) / 0.4)
            return doll(fig, view, lean=0.2 * k * (dx if abs(dx) > 0.3 else 0.3), shift=(dx * k * 14, dy * k * 14), squat=max(0, k) * 0.06)
        views.append({
            'idle': [doll(fig, view, bob=b) for b in (0, 0.6, 1.0, 0.5)],
            'walk': [doll(fig, view, i / 10, 0.75, abs(math.sin(i / 10 * math.tau)) * 2.2, 0.03 * dx) for i in range(10)],
            'attack': [thrust(i / 10) for i in range(10)],
            'hit': [doll(fig, view, lean=-0.22 if dx >= 0 else 0.22, squat=0.08, shift=(-dx * 6, -dy * 6))],
            'fall': [fallen(fig, i) for i in range(6)],
        })
    atlas(name, views)

soldier('guard', '3-guard-turnaround.png', 0.73, 0.89)
soldier('archer', '4-archer-turnaround.png', 0.73, 0.97)
soldier('mage', '5-mage-turnaround.png', 0.87, 0.93)
for gone in ('knight', 'shield'):
    meta.pop(gone, None)
json.dump(meta, open(os.path.join(art, 'sprites.json'), 'w'))
