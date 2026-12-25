"""python3 -I tools/slice_actions.py <folder with p2, p3> <unpacked batch folder>...
Attack and death sheets become strips of 8 frames at exactly the scale of the walk strip: x_<type> and d_<type>, standing on the bottom edge.
Commanders (walk, attack, death) become h_<id>, h_<id>_atk and h_<id>_fall."""
import os, sys, statistics
import numpy as np
from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
WALK = {'hooded_raider': ('grunt', 'p2/animations', 150), 'orange_skitter_beast': ('runner', 'p2/animations', 112), 'grey_bulwark': ('tank', 'p2/animations', 160), 'purple_mite': ('swarm', 'p2/animations', 96),
        'green_troll': ('regen', 'p2/animations', 165), 'blue_warden': ('shield', 'p2/animations', 160), 'red_abomination': ('splitter', 'p2/animations', 160), 'red_splitling': ('shard', 'p2/animations', 100), 'golden_hierophant': ('support', 'p2/animations', 170),
        'iron_colossus': ('colossus', 'p3/animations', 290), 'magenta_broodmother': ('brood', 'p3/animations', 260), 'indigo_hollow_shade': ('shade', 'p3/animations', 290), 'crimson_devourer': ('devourer', 'p3/animations', 270), 'royal_guard': ('guard', 'p3/friendly_units', 130)}
HEROES = ['alchemist', 'engineer', 'merchant', 'marshal', 'sunpriest', 'tempest', 'necromancer']
def small(im, size):
    a = np.array(im.convert('RGBA')).astype('float32'); a[..., :3] *= a[..., 3:] / 255
    ch = [np.array(Image.fromarray(a[..., i]).resize(size, Image.LANCZOS)) for i in range(4)]
    al = np.clip(ch[3], 0, 255); rgb = [np.clip(c * 255 / np.maximum(al, 1), 0, 255) for c in ch[:3]]
    return Image.fromarray(np.dstack(rgb + [np.where(al < 5, 0, al)]).astype('uint8'), 'RGBA')
def clean(im):
    """drop haze and stray specks: keep what survives next to a solid patch"""
    a = np.array(im.convert('RGBA')); core = Image.fromarray(((a[..., 3] > 60) * 255).astype('uint8')).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(21))
    a[..., 3] = np.where((np.array(core) > 0) & (a[..., 3] > 14), a[..., 3], 0); return Image.fromarray(a)
def cells(path):
    im = Image.open(path).convert('RGBA'); w, h = im.width // 4, im.height // 2; assert w == h, path
    return [clean(im.crop((i % 4 * w, i // 4 * h, i % 4 * w + w, i // 4 * h + h)).resize((512, 512)) if w != 512 else im.crop((i % 4 * 512, i // 4 * 512, i % 4 * 512 + 512, i // 4 * 512 + 512))) for i in range(8)]
box = lambda f: f.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
def strip(fr, k, name):
    bx = [box(f) for f in fr]; half = min(256, max(max(256 - b[0], b[2] - 256) for b in bx) + 3); top = min(b[1] for b in bx) - 1; foot = round(statistics.median(b[3] for b in bx))
    size = (round(2 * half * k), round((foot - top) * k)); s = Image.new('RGBA', (size[0] * 8, size[1]))
    for i, f in enumerate(fr): s.paste(small(f.crop((256 - half, top, 256 + half, foot)), size), (size[0] * i, 0))
    s.save(os.path.join(OUT, name + '.webp'), quality=82, method=6, alpha_quality=88); print(name, s.size)
for batch in sys.argv[2:]:
    for root, _, files in os.walk(batch):
        who = os.path.basename(root)
        if who in WALK:
            t, folder, high = WALK[who]; w = [box(Image.open(f'{SRC}/{folder}/{who}/frames/frame_0{i}.png').convert('RGBA')) for i in range(1, 9)]
            k = high / (max(b[3] for b in w) - min(b[1] for b in w)); first = box(cells(f'{root}/attack_sheet.png')[0]); k *= statistics.median(b[3] - b[1] for b in w) / (first[3] - first[1])
            atk, end = cells(f'{root}/attack_sheet.png'), cells(f'{root}/death_sheet.png')
            if 'batch_1' not in root: atk[7], end[7] = atk[0], end[6]  # the image tool puts its star on the last frame, so play its twin instead
            strip(atk, k, 'x_' + t); strip(end, k, 'd_' + t)
        elif who in HEROES and 'walk_sheet.png' in files:
            w = cells(f'{root}/walk_sheet.png'); bs = [box(f) for f in w]; k = 190 / (max(b[3] for b in bs) - min(b[1] for b in bs))
            for sheet, end in (('walk', ''), ('attack', '_atk'), ('death', '_fall')): strip(cells(f'{root}/{sheet}_sheet.png'), k, 'h_' + who + end)
