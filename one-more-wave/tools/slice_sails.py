"""Cut the sails out of the three windmill paintings, so that they can turn.
usage: slice_sails.py <folder with the uncut r1..r3_gale.webp>   (slice_real.py makes them)
Writes src/painted/r<n>_gale.webp (the tower with the wall behind the sails rebuilt) and k<n>_gale.webp (the rotor, its axle in the middle).
Prints each axle position as a fraction of the picture, for SAIL in src/art-wind.js."""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, sys
SRC, OUT, Z = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'src/painted/'), .875  # the outlines below were drawn on a picture 1.75 times a 190 px foot; the foot is 380 px now
HUB = {1: (170, 205), 2: (228, 246), 3: (195, 205)}; R = {1: 24, 2: 30, 3: 30}; AXIS = {1: 215, 2: 244, 3: 201}
ARMS = {
    1: [[(26, 42), (72, 6), (168, 146), (150, 190), (168, 205)], [(188, 190), (186, 175), (312, 86), (350, 142), (222, 208), (190, 212)], [(2, 268), (122, 196), (140, 216), (160, 205), (165, 222), (136, 244), (40, 324)], [(172, 216), (186, 212), (318, 366), (274, 398), (182, 268)]],
    2: [[(10, 62), (74, 0), (226, 158), (217, 232), (202, 222)], [(234, 232), (284, 160), (396, 36), (468, 112), (310, 244), (252, 250)], [(0, 370), (152, 238), (190, 272), (212, 250), (224, 262), (64, 438)], [(238, 262), (262, 262), (452, 430), (392, 488), (238, 326)]],
    3: [[(26, 42), (84, 0), (190, 140), (184, 194), (168, 186)], [(208, 190), (232, 150), (354, 40), (400, 102), (254, 204), (212, 208)], [(-2, 292), (142, 196), (162, 222), (180, 206), (188, 220), (44, 352)], [(202, 216), (220, 218), (366, 358), (312, 404), (204, 268)]]}
KEEP = {  # where the tower itself can be; everything else up there was sail
    1: [[(160, 0), (345, 0), (345, 82), (240, 100), (160, 100)], [(215, 92), (165, 148), (155, 165), (155, 235), (120, 262), (122, 304), (133, 312), (112, 440), (318, 440), (297, 312), (308, 304), (310, 262), (275, 235), (275, 165), (265, 148)]],
    2: [[(200, 0), (300, 0), (300, 150), (200, 150)], [(244, 130), (200, 185), (196, 285), (150, 345), (150, 385), (165, 420), (150, 540), (338, 540), (325, 420), (338, 385), (338, 345), (294, 285), (290, 185)], [(290, 258), (390, 262), (390, 312), (330, 300)]],
    3: [[(185, 100), (218, 100), (218, 140), (185, 140)], [(201, 130), (165, 165), (162, 232), (166, 268), (124, 318), (128, 350), (140, 356), (128, 420), (100, 445), (302, 445), (274, 420), (262, 356), (274, 350), (278, 318), (236, 268), (240, 232), (237, 165)]]}
BASE = {1: 376, 2: 400, 3: 392}  # below this line nothing is thrown away, apart from the sails
def mask(size, polys, dots=()):
    w, h = size; m = Image.new('L', (w * 4, h * 4), 0); d = ImageDraw.Draw(m)
    for p in polys: d.polygon([(x / Z * 4, y / Z * 4) for x, y in p], fill=255)
    for x, y, r in dots: d.ellipse([(x - r) * 4, (y - r) * 4, (x + r) * 4, (y + r) * 4], fill=255)
    return np.asarray(m.resize((w, h), Image.LANCZOS)) / 255.
for n in (1, 2, 3):
    im = Image.open(f'{SRC}/r{n}_gale.webp').convert('RGBA'); w, h = im.size; a = np.asarray(im).astype(float); hx, hy = HUB[n][0] / Z, HUB[n][1] / Z
    # the rotor: the lower left sail stands clear of the wall, so it serves for all four
    arm = a.copy(); arm[..., 3] *= mask(im.size, [ARMS[n][2]]); hub = a.copy(); hub[..., 3] *= mask(im.size, [], [(hx, hy, R[n])])
    far = int(max(np.hypot(x / Z - hx, y / Z - hy) for x, y in ARMS[n][2])) + 6; rot = Image.new('RGBA', (far * 2, far * 2))
    one = Image.new('RGBA', rot.size); one.paste(Image.fromarray(arm.astype('uint8')), (int(round(far - hx)), int(round(far - hy))))
    for i in range(4): rot.alpha_composite(one.rotate(90 * i, Image.BICUBIC))
    top = Image.new('RGBA', rot.size); top.paste(Image.fromarray(hub.astype('uint8')), (int(round(far - hx)), int(round(far - hy)))); rot.alpha_composite(top); rot.save(f'{OUT}k{n}_gale.webp', quality=88, method=6)
    # the wall: what the sails hid is taken from the other side of the tower, the rest grown in from its edges
    cut = mask(im.size, ARMS[n], [(hx, hy, R[n])]) > .02; cut = np.asarray(Image.fromarray((cut * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5))) > 0
    keep = mask(im.size, KEEP[n]) > .5; yy, xx = np.mgrid[0:h, 0:w]; low = yy >= BASE[n] / Z
    b = a.copy(); b[cut, 3] = 0; b[~keep & ~low, 3] = 0
    if n == 2: b[(xx > 390 / Z) & (yy < 500 / Z), 3] = 0
    mx = np.clip(np.round(2 * AXIS[n] / Z - xx).astype(int), 0, w - 1); mir = b[yy, mx]
    want = cut & keep & (b[..., 3] < 10); take = want & (mir[..., 3] > 200); b[take] = mir[take]
    solid = mask(im.size, [KEEP[n][1]]) > .5; hole = solid & (b[..., 3] < 200) & cut
    for _ in range(180):
        if not hole.any(): break
        s = np.zeros_like(b); c = np.zeros((h, w)); ok = b[..., 3] > 200
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): r = np.roll(ok, (dy, dx), (0, 1)); s += np.roll(b, (dy, dx), (0, 1)) * r[..., None]; c += r
        g = hole & (c > 0); b[g] = s[g] / c[g][:, None]; b[g, 3] = 255; hole &= ~g
    out = Image.fromarray(b.clip(0, 255).astype('uint8')); out.save(f'{OUT}r{n}_gale.webp', quality=88, method=6)
    print(n, 'axle', round(hx / w, 4), round(hy / h, 4), 'rotor', round(far * 2 / w, 4))
