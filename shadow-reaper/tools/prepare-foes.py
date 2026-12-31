# Cuts the hound, sentinel and boss sheets (4x3 poses on green, facing right) into
# frame atlases with walk, attack and fall, plus the white rim drawn behind them.
# Usage: python3 -I tools/prepare-foes.py <folder with the four sheets>
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter

src, art = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art')

def keyed(name):
    a = np.array(Image.open(os.path.join(src, name)).convert('RGB')).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    alpha = np.where(g > 150, np.clip((110 - (g - np.maximum(r, b))) * 255 // 70, 0, 255), 255)
    # despill hard near the cut edge, gently inside so turquoise glows survive
    near = np.array(Image.fromarray(((alpha < 250) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    a[..., 1] = np.minimum(g, np.maximum(r, b) + np.where(near, 2, 40))
    return Image.fromarray(np.dstack([a, alpha]).astype(np.uint8), 'RGBA')

def cells(im):
    w, h = im.width / 4, im.height / 3
    out = []
    for i in range(12):
        c = im.crop((round(i % 4 * w), round(i // 4 * h), round((i % 4 + 1) * w), round((i // 4 + 1) * h)))
        out.append((c, c.getchannel('A').point(lambda v: 255 if v > 128 else 0).getbbox()))
    return out

meta = json.load(open(os.path.join(art, 'sprites.json')))

def build(name, sheet, tall, attack, strike, fall):
    pics = cells(keyed(sheet))
    scale = tall / np.median([pics[i][1][3] - pics[i][1][1] for i in range(4)])
    # each row has one ground line, so a leap stays in the air
    ground = [np.median([pics[r * 4 + i][1][3] for i in range(4)]) for r in range(3)]
    frames = []
    for i in [0, 1, 2, 3] + attack + fall:
        im, box = pics[i]
        a = np.array(im)[..., 3]
        band = a[int(box[1] + (box[3] - box[1]) * 0.35):int(box[1] + (box[3] - box[1]) * 0.7)]
        x = (box[0] + box[2]) / 2 if i in (10, 11) else float(np.median(np.nonzero(band > 200)[1]))
        base = box[3] if i == 11 else ground[i // 4]
        im = im.crop(box)
        size = (round(im.width * scale), round(im.height * scale))
        frames.append((im.resize(size, Image.LANCZOS), (box[0] - x) * scale, (box[1] - base) * scale))
    side = int(max(max(-dx, dx + f.width) for f, dx, dy in frames)) + 4
    up = int(max(-dy for f, dx, dy in frames)) + 4
    down = int(max(0, max(dy + f.height for f, dx, dy in frames))) + 4
    W, H = side * 2, up + down
    cols = min(len(frames), 4096 // W)
    body = Image.new('RGBA', (cols * W, -(-len(frames) // cols) * H))
    for n, (f, dx, dy) in enumerate(frames):
        body.alpha_composite(f, (n % cols * W + round(side + dx), n // cols * H + round(up + dy)))
    fat = body.getchannel('A').filter(ImageFilter.MaxFilter(5))
    rim = Image.new('RGBA', body.size, 'white')
    rim.putalpha(fat)
    body.save(os.path.join(art, name + '.webp'), quality=90, method=5)
    rim.save(os.path.join(art, name + '-rim.webp'), quality=50, method=5)
    meta[name] = {'w': W, 'h': H, 'cols': cols, 'ax': side, 'ay': up, 'tall': tall, 'walk': [0, 4],
                  'attack': [4, len(attack)], 'strike': strike, 'fall': [4 + len(attack), len(fall)]}
    print(name, body.size, meta[name])

# attack[0] doubles as the standing pose
build('hound', '1-guard-hound.png', 130, [8, 9, 4, 4, 5, 6, 6, 7], [4, 7], [10, 11, 11, 11])
build('golem', '2-sentinel.png', 220, [0, 4, 5, 5, 6, 6, 7, 4], [4, 6], [10, 10, 11, 11])
build('colossus', '3-boss-executioner.png', 270, [0, 4, 5, 5, 6, 7, 7, 4], [4, 6], [10, 10, 11, 11])
build('king', '4-boss-hollow-king.png', 290, [0, 4, 5, 5, 6, 6, 7, 4], [4, 6], [10, 10, 11, 11])
json.dump(meta, open(os.path.join(art, 'sprites.json'), 'w'))
