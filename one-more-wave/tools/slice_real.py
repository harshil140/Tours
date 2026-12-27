"""Cut the realistic tower and enemy pictures: python -I tools/slice_real.py <towers 1 dir> <towers 2 dir> <enemies dir> <second enemies dir> [bosses dir|-] [heroes dir|-] [soldiers dir|-] [fused towers dir|-] [hound and pavise dir]     (- skips one)
       attack_<name>.png and fall_<name>.png beside a walk become x_ and d_<name>.webp at the same scale and ground line
Towers: <name>_1..3.png become r1_..r3_<name>.webp with the stone foot 380 px wide and centred; weapons become rw_<name>.webp.
Enemies: walk_<name>.png (4 x 2 cells) become a_<name>.webp, eight frames in a row on one ground line, and <name>.webp, the portrait."""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
FOOT = 380; A1, A2, E1, E2 = sys.argv[1:5]; OUT = os.environ.get('OMW_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
def clean(im, loose=False):                                          # keep the figure and whatever large belongs to it; stray marks and dust go
    a = np.array(im.convert('RGBA')); lab, n = nd.label(a[..., 3] > 70); size = nd.sum(np.ones_like(lab), lab, range(1, n + 1)); keep = np.isin(lab, 1 + np.flatnonzero(size > max(size) * (.002 if loose else .012)))
    # a mark at the lower right corner is never part of the figure
    main = lab == 1 + int(np.argmax(size)); x1 = np.flatnonzero(main.any(0))[-1]
    for i in np.flatnonzero(size > max(size) * .012) + 1:
        if not loose and i != 1 + int(np.argmax(size)) and np.flatnonzero((lab == i).any(0))[0] > x1: keep &= lab != i
    a[..., 3] = np.where(nd.binary_dilation(keep, iterations=4), a[..., 3], 0); a[..., 3] = np.clip((a[..., 3].astype(int) - 12) * 255 // 243, 0, 255); return a
def save(a, name, q=88): Image.fromarray(a).save(os.path.join(OUT, name + '.webp'), quality=q, method=6)
def shrink(a, w, h):                                    # premultiplied, so no dark or light fringe creeps in
    f = a.astype(float); f[..., :3] *= f[..., 3:] / 255; f = np.stack([np.array(Image.fromarray(f[..., i].astype('float32')).resize((w, h), Image.LANCZOS)) for i in range(4)], -1); al = np.clip(f[..., 3:], 0, 255); f[..., :3] = np.where(al > 1, f[..., :3] / np.maximum(al, 1) * 255, 0); f[..., 3:] = al; return np.clip(f, 0, 255).astype('uint8')
def crisp(a, z=1.):                                     # shrinking softens stone and wood: the joints and grain are drawn again, the light a little deeper; edges and see-through glow stay as they are
    f = a.astype(float); al = f[..., 3:] / 255; lum = f[..., :3] @ [.35, .5, .15]; soft = lambda r: nd.gaussian_filter(lum * al[..., 0], r) / np.maximum(nd.gaussian_filter(al[..., 0], r), .05)
    inside = np.clip(nd.gaussian_filter(nd.grey_erosion(al[..., 0], size=(5, 5)), 1.2), 0, 1); add = np.clip((lum - soft(1.1 * z)) * .75, -26, 26) + np.clip((lum - soft(9 * z)) * .2, -16, 16); f[..., :3] += (add * inside)[..., None]
    return np.clip(f, 0, 255).astype('uint8')
def unpaper(im):                                        # white paper left between the legs and as a rim: gone, and the edge beside it softened
    a = np.array(im.convert('RGBA')); c = a[..., :3].astype(int); lo, hi = c.min(-1), c.max(-1); white = (lo > 214) & (hi - lo < 16) & (a[..., 3] > 0)
    lab, n = nd.label((lo > 243) & (hi - lo < 8) & (a[..., 3] > 200)); size = nd.sum(lab > 0, lab, range(1, n + 1)); seed = np.isin(lab, 1 + np.flatnonzero(size > 90)) | (a[..., 3] < 20)
    gone = nd.binary_propagation(nd.binary_dilation(seed) & (white | seed), mask=white | seed); near = nd.binary_dilation(gone & (a[..., 3] > 20), iterations=2) & ~gone
    al = a[..., 3].astype(float); al[gone] = 0; al[near] *= np.clip((235 - lo[near]) / 90, 0, 1); a[..., 3] = al; return Image.fromarray(a)
sheet = lambda path, t: unpaper(Image.open(path)) if t in NEW else Image.open(path).convert('RGBA')
def figures(im):                                        # whole figures, each on a cell 150 px wider at both sides: a blade that reaches into the next cell stays with its owner
    a = np.pad(np.array(im.convert('RGBA')), ((0, 0), (150, 150), (0, 0))); lab, n = nd.label(a[..., 3] > 40); size = nd.sum(lab > 0, lab, range(1, n + 1)); mid = nd.center_of_mass(lab > 0, lab, range(1, n + 1)); near = nd.grey_dilation(lab, size=(7, 7)); out = []
    for y in (0, 1):
        for x in range(4):
            mine = [i + 1 for i in range(n) if int(mid[i][0] // 512) == y and int((mid[i][1] - 150) // 512) == x]; win = np.s_[y * 512:y * 512 + 512, x * 512:x * 512 + 812]; f = a[win].copy(); f[..., 3] = np.where(np.isin(np.where(lab[win] > 0, lab[win], near[win]), mine), f[..., 3], 0); out.append(clean(Image.fromarray(f)))
    return out
def headon(fr):                                         # the colossus was drawn losing his head as he falls: it is lifted off the ground and set back into the collar
    from PIL import ImageDraw, ImageFilter
    def mask(pts, soft=1.): m = Image.new('L', (3248, 2048)); ImageDraw.Draw(m).polygon([(4 * x, 4 * y) for x, y in pts], fill=255); return np.array(m.filter(ImageFilter.GaussianBlur(4 * soft)).resize((812, 512), Image.LANCZOS)).astype(float) / 255
    z1 = lambda P: [(150 + 250 + x / 4, 160 + y / 4) for x, y in P]; z2 = lambda P: [(150 + 230 + (x - 720) / 4, 260 + y / 4) for x, y in P]; src = fr[4].astype(float)
    hm = mask(z1([(345, 178), (366, 215), (412, 192), (425, 250), (476, 260), (468, 325), (432, 384), (396, 402), (402, 440), (362, 492), (300, 532), (264, 552), (228, 505), (204, 450), (212, 392), (240, 345), (262, 330), (252, 295), (284, 232)]), .6)
    chin = z1([(268, 560)])[0]; to = z2([(1072, 372)])[0]; k = .9; t = np.radians(9); c, s = np.cos(t) / k, np.sin(t) / k
    warp = lambda ch: np.array(Image.fromarray(ch.astype('float32')).transform((812, 512), Image.AFFINE, (c, s, chin[0] - c * to[0] - s * to[1], -s, c, chin[1] + s * to[0] - c * to[1]), Image.BICUBIC))
    H_ = np.stack([warp(src[..., i]) for i in range(3)], -1); hm = np.clip(warp(hm * src[..., 3] / 255), 0, 1)[..., None]
    lost = mask(z2([(972, 600), (1000, 575), (1040, 545), (1050, 495), (1080, 440), (1106, 470), (1140, 478), (1155, 522), (1208, 518), (1246, 565), (1240, 615), (1180, 690), (1120, 738), (1040, 758), (1000, 712), (974, 650)]), .3) > .5; cloth = mask(z2([(960, 590), (1080, 655), (1225, 698), (1225, 745), (1040, 762), (960, 720)]), .5)
    for n in (5, 6):
        f = fr[n].astype(float); red = (f[..., 0] > f[..., 1] * 1.9) & (f[..., 0] > 60) & (f[..., 3] > 200) & ~nd.binary_dilation(lost, iterations=3); red[:395] = False; near = nd.distance_transform_edt(~red, return_distances=False, return_indices=True)
        r = np.random.default_rng(3); grain = nd.gaussian_filter(r.standard_normal(lost.shape), (3, .8)); grain = 1 + .13 * grain / grain.std(); C_ = np.stack([nd.gaussian_filter(f[..., i][tuple(near)], 1.5) * grain for i in range(3)], -1)
        f[..., :3] = np.where(lost[..., None], C_, f[..., :3]); f[..., 3] = np.where(lost, cloth * 255, f[..., 3])
        shade = np.clip(hm + 0, 0, 1); f[..., :3] = f[..., :3] * (1 - shade) + H_ * .92 * shade; f[..., 3] = np.maximum(f[..., 3], shade[..., 0] * 255); fr[n] = np.clip(f, 0, 255).astype('uint8')
    return fr
SETS = [(d, t) for d, ts in ((A1, ('ballista', 'inferno', 'frost', 'venom', 'tesla', 'mortar', 'barracks')), (A2, ('chronos', 'midas', 'parasite', 'reactor', 'mirror', 'gale', 'bone'))) if d != '-' for t in ts]
if len(sys.argv) > 8 and sys.argv[8] != '-': SETS += [(sys.argv[8], t) for t in ('plaguefire', 'thunderstorm', 'goldcannon', 'overload', 'frozeninfection', 'royalguard', 'prism', 'cyclone', 'plaguecrypt')]        # two buildings each: fused and mastered
for A, t in SETS:
    for i in (1, 2, 3):
        if not os.path.exists(f'{A}/{t}_{i}.png'): continue
        a = clean(Image.open(f'{A}/{t}_{i}.png')); ys, xs = np.nonzero(a[..., 3] > 60); y0, y1 = ys.min(), ys.max() + 1; low = a[int(y1 - (y1 - y0) * .12):y1, :, 3] > 90; c = np.flatnonzero(low.any(0)); f0, f1 = c[0], c[-1] + 1; mid = (f0 + f1) / 2; half = max(mid - xs.min(), xs.max() + 1 - mid) + 2
        k = FOOT / (f1 - f0); p = np.pad(a, ((0, 0), (400, 400), (0, 0))); b = p[y0:y1, int(400 + mid - half):int(400 + mid + half)]; b = shrink(b, round(b.shape[1] * k), round(b.shape[0] * k)); save(crisp(b), f'r{i}_{t}'); print(t, i, b.shape[1], b.shape[0])
if len(sys.argv) > 8 and sys.argv[8] != '-':                                   # the castle gate at the end of the road is the mastered keep, cut larger
    a = clean(Image.open(sys.argv[8] + '/royalguard_2.png')); ys, xs = np.nonzero(a[..., 3] > 60); b = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; save(shrink(b, 360, round(b.shape[0] * 360 / b.shape[1])), 'gate')
for A, t in SETS:
    if not os.path.exists(f'{A}/{t}_weapon.png'): continue
    a = clean(Image.open(f'{A}/{t}_weapon.png')); ys, xs = np.nonzero(a[..., 3] > 60); b = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; k = FOOT / b.shape[1]; b = shrink(b, FOOT, round(b.shape[0] * k)); save(crisp(b), 'rw_' + t); print('weapon', t, b.shape[:2])
NEW = ('hound', 'pavise') if len(sys.argv) > 9 else ()
im_path = lambda t: f'{sys.argv[9] if t in NEW else sys.argv[5] if t in BOSS else E2 if t in ("runner", "swarm") else E1}/walk_{t}.png'
BOSS = ('colossus', 'brood', 'shade', 'devourer') if len(sys.argv) > 5 and sys.argv[5] != '-' else ()
for t in (('grunt', 'tank', 'regen', 'shield', 'splitter', 'support', 'runner', 'swarm') if E1 != '-' else ()) + BOSS + NEW:
    im = sheet(im_path(t), t); fr = [clean(im.crop((x * 512, y * 512, x * 512 + 512, y * 512 + 512))) for y in (0, 1) for x in range(4)]
    if t in NEW or t in BOSS and t != 'shade': fr[7] = fr[3]        # the last cell carries a mark; the fourth holds the same step
    box = [(np.nonzero(f[..., 3] > 60)) for f in fr]; bot = [b[0].max() for b in box]; top = min(b[0].min() for b in box); l = min(b[1].min() for b in box); r = max(b[1].max() for b in box); ground = int(np.median(bot)); H = 400 if t in BOSS else {'runner': 170, 'swarm': 126, 'hound': 192, 'pavise': 270}.get(t, 246); hh = ground + 1 - top; k = H / 1.06 / hh; pad = int(hh * .06)
    cells = []
    for f, b in zip(fr, bot):
        d = b - ground if abs(b - ground) > 14 and t != 'shade' else 0        # a frame that slipped off the line is put back
        g = np.zeros((hh + pad, r - l + 9, 4), 'uint8'); src = f[max(0, top - pad + d):ground + 1 + d, max(0, l - 4):r + 5]; g[-src.shape[0]:, :src.shape[1]] = src; cells.append(shrink(g, round(g.shape[1] * k), H))
    save(np.concatenate(cells, 1), 'a_' + t, 90); f = cells[0]; ys, xs = np.nonzero(f[..., 3] > 60); save(f[ys.min():, xs.min():xs.max() + 1], t); print(t, cells[0].shape[:2], [int(b) for b in bot])
    for what, out in (('attack', 'x_'), ('fall', 'd_')):
        path = os.path.join(os.path.dirname(im_path(t)), f'{what}_{t}.png')
        if not os.path.exists(path): continue
        fr = figures(sheet(path, t)); fr = headon(fr) if (what, t) == ('fall', 'colossus') else fr; fr[7] = fr[0] if what == 'attack' else fr[6]; box = [(q[0], q[1] - 150) for q in (np.nonzero(f[..., 3] > 60) for f in fr)]; bot = [b[0].max() for b in box]; line = int(np.median(bot)); top = min(b[0].min() for b in box); mid = 256; half = max(max(mid - b[1].min(), b[1].max() - mid) for b in box) + 4; mid0 = (l + r) / 2
        cells = [shrink(np.pad(f, ((0, 0), (150, 150), (0, 0)))[top:line + 1, int(300 + mid0 - half - 20):int(300 + mid0 + half + 20)], round((2 * half + 40) * k), round((line + 1 - top) * k)) for f in fr]
        save(np.concatenate(cells, 1), out + t, 90); print(out + t, cells[0].shape[:2], [int(b) for b in bot])
# soldiers (guard, knight = royal guard, spirit) become a_, x_ and d_<name> the same way; commanders: walk_, attack_ and fall_<id>.png become h_<id>, h_<id>_atk and h_<id>_fall at one scale, centred on the middle of the cell, feet on the lower edge
for HD in [d for d in sys.argv[6:8] if d != '-']:
  MEN = len(sys.argv) > 7 and HD == sys.argv[7]
  for t in sorted(f[5:-4] for f in os.listdir(HD) if f.startswith('walk_') and f.endswith('.png')):
      k = 0
      for what, end, last in (('walk', '', 3), ('attack', '_atk', 0), ('fall', '_fall', 6)):
          if not os.path.exists(f'{HD}/{what}_{t}.png'): continue
          im = Image.open(f'{HD}/{what}_{t}.png').convert('RGBA'); fr = [clean(im.crop((x * 512, y * 512, x * 512 + 512, y * 512 + 512)), True) for y in (0, 1) for x in range(4)]; fr[7] = fr[last]        # the last cell carries a mark
          if t == 'necromancer' and what == 'walk': fr = [fr[i] for i in (0, 2, 4, 6) * 2]        # two of the steps crouch, which would make the walk bob
          box = [np.nonzero(f[..., 3] > 60) for f in fr]; bot = [int(b[0].max()) for b in box]; line = int(np.median(bot)); top = max(0, min(b[0].min() for b in box) - 3); half = min(256, max(max(256 - b[1].min(), b[1].max() - 256) for b in box) + 5); k = k or (150 if MEN else 230) / (line + 1 - top)
          cells = [shrink(f[top:line + 1, 256 - half:256 + half], round(2 * half * k), round((line + 1 - top) * k)) for f in fr]; save(np.concatenate(cells, 1), {'walk': 'a_', 'attack': 'x_', 'fall': 'd_'}[what] + t if MEN else f'h_{t}{end}', 86); print(t, what, cells[0].shape[:2], bot)
