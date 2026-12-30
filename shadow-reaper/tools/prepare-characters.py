# Cuts the hero and guard turnaround paintings into jointed body parts, packed
# into one atlas each (src/art/<name>.webp + .json) for src/puppet.js.
# Usage: python3 -I tools/prepare-characters.py <folder with hero.png, enemy.png>
import sys, os, json, math
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageEnhance

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art')
SCALE = 0.34  # atlas pixels per source pixel
RIM = 1       # thickness of the silhouette rim, in atlas pixels

# All points are in "grid pixels": twice the source size, measured from the
# corner of each view. Part = (outline, pivot joint, far joint, image side).
ORIGIN = {'front': (30, 30), 'side': (450, 30), 'back': (830, 30)}


def P(text):
    return [tuple(map(int, p.split(','))) for p in text.split()]


HERO = {
    'front': {
        'head': ('388,48 440,75 470,130 505,245 470,285 440,330 390,345 340,330 300,285 272,245 300,140 340,75', '390,305', '390,60', 0),
        'torso': ('250,290 340,285 390,325 440,285 530,290 545,390 535,500 520,560 505,640 515,695 265,695 280,640 262,560 245,500 235,390', '390,665', '390,300', 0),
        'pelvis': ('268,650 512,650 520,700 545,800 575,985 515,1010 470,935 430,900 390,830 350,900 310,935 262,1005 202,985 240,850 265,720', '390,660', '390,990', 0),
        'uarm': ('255,272 292,360 262,420 242,520 218,590 118,590 130,500 125,440 140,390 155,325 230,290', '215,345', '166,590', -1),
        'farm': ('103,578 155,615 200,640 190,690 165,760 156,800 168,885 142,885 150,935 95,900 78,850 80,790 90,640', '164,598', '118,852', -1),
        'thigh': ('262,880 357,880 342,1080 322,1135 208,1135 202,1040 215,985', '300,850', '265,1100', -1),
        'shin': ('205,1060 340,1060 322,1180 322,1240 292,1300 270,1420 270,1495 222,1540 135,1540 128,1510 180,1450 195,1330 190,1260 175,1220 190,1150', '265,1095', '230,1470', -1),
    },
    'back': {
        'head': ('390,48 445,80 470,140 504,245 480,282 390,302 300,282 274,245 305,140 335,80', '390,292', '390,60', 0),
        'torso': ('272,270 390,240 508,270 548,300 602,330 640,470 682,560 560,540 530,520 516,640 522,695 260,695 265,640 240,520 235,390 268,320', '390,665', '390,290', 0),
        'pelvis': ('258,650 522,650 545,800 580,975 520,1010 470,935 390,882 310,935 250,1005 200,985 240,850', '390,660', '390,990', 0),
        'uarm': ('255,272 292,360 262,420 242,520 218,590 118,590 130,500 125,440 140,390 155,325 230,290', '215,345', '166,590', -1),
        'farm': ('103,578 155,615 200,640 190,690 165,760 156,800 168,885 150,935 95,900 78,850 80,790 90,640', '164,598', '118,852', -1),
        'thigh': ('225,900 362,900 342,1080 325,1140 200,1140 205,1040', '295,855', '263,1100', -1),
        'shin': ('200,1080 327,1080 317,1250 292,1300 272,1440 266,1532 210,1540 150,1510 140,1470 180,1440 190,1330 188,1240 173,1220 190,1150', '262,1100', '226,1465', -1),
    },
    'side': {
        'head': ('355,56 450,74 502,138 478,230 458,300 430,328 350,292 270,262 242,232 278,140 280,86', '398,300', '388,65', 0),
        'torso': ('250,262 350,285 440,320 492,420 502,520 490,640 502,700 300,700 300,560 215,520 200,420 170,380 195,300', '390,668', '370,292', 0),
        'uarm': ('200,330 262,308 340,350 346,420 322,520 312,605 215,612 198,560 204,420', '265,362', '262,598', 0),
        'farm': ('204,598 276,592 302,650 312,700 332,780 348,830 372,850 376,900 356,932 300,918 274,860 240,780 206,700', '250,610', '325,872', 0),
        'thigh': ('255,930 392,918 402,1060 380,1112 258,1112 244,1040', '335,850', '314,1092', 0),
        'shin': ('220,1090 350,1070 386,1100 332,1180 312,1300 307,1420 412,1515 412,1542 330,1550 203,1515 203,1450 215,1360 205,1250 193,1215 215,1150', '300,1100', '256,1456', 0),
    },
    'weapon': ('side', '410,646 447,668 428,696 398,760 398,836 375,838 345,812 320,872 300,918 255,958 215,1032 150,1082 44,1114 100,1068 170,976 205,944 250,874 290,844 335,770 380,694', '372,768', '48,1112'),
}

GUARD = {
    'front': {
        'head': ('435,68 502,98 518,170 528,262 482,302 435,318 388,302 342,266 357,170 364,108', '435,305', '435,80', 0),
        'torso': ('340,298 435,330 530,298 582,330 560,420 545,560 535,620 548,695 322,695 338,620 308,560 295,420 284,350', '435,680', '435,300', 0),
        'pelvis': ('310,650 562,650 600,760 626,1050 560,1070 500,1050 430,1195 378,1080 330,1050 282,1050 282,900 292,760', '435,660', '435,1080', 0),
        'uarm': ('188,350 280,286 345,330 345,420 290,470 262,600 196,592 232,470 188,465', '268,362', '226,588', -1),
        'farm': ('158,610 246,655 228,740 202,800 218,850 202,922 130,902 124,840 150,790 140,720', '212,615', '166,862', -1),
        'thigh': ('505,900 602,900 602,1080 622,1100 610,1150 530,1150 514,1080', '555,875', '570,1115', 1),
        'shin': ('520,1085 618,1085 628,1200 618,1350 642,1420 684,1496 662,1517 600,1522 548,1482 538,1420 545,1380 535,1280 513,1230 513,1130', '568,1110', '592,1445', 1),
    },
    'back': {
        'head': ('355,68 402,88 430,140 448,266 400,302 308,302 260,266 273,170 290,98', '353,300', '353,80', 0),
        'torso': ('250,298 355,288 452,298 492,340 502,430 482,600 452,640 446,695 258,695 248,600 214,540 204,420 224,330', '353,680', '353,300', 0),
        'pelvis': ('225,650 482,650 542,900 546,1050 470,1082 360,1195 260,1090 164,1060 170,900 200,760', '353,660', '353,1080', 0),
        'uarm': ('450,280 592,355 602,470 550,482 578,590 534,612 498,480 444,420', '520,350', '563,590', 1),
        'farm': ('544,598 632,612 646,750 662,800 656,892 610,918 574,880 574,800 548,700', '576,610', '615,872', 1),
        'thigh': ('205,930 292,930 288,1080 272,1142 194,1142 194,1080', '247,875', '232,1112', -1),
        'shin': ('170,1085 272,1085 277,1230 252,1350 252,1420 240,1502 190,1504 116,1468 116,1440 165,1420 182,1340 164,1230 158,1150', '226,1105', '205,1432', -1),
    },
    'side': {
        'head': ('355,72 422,93 448,140 442,262 432,312 378,312 298,272 238,256 264,200 262,128 298,92', '350,292', '356,80', 0),
        'torso': ('140,330 232,278 342,300 432,360 468,400 468,500 442,560 442,650 472,702 240,702 245,560 228,470 140,470', '350,680', '312,310', 0),
        'uarm': ('138,350 232,328 262,420 240,480 226,590 148,592 164,470 138,462', '200,368', '182,588', 0),
        'farm': ('124,628 192,622 237,770 252,880 232,932 190,918 168,860 168,820 128,720', '160,630', '215,890', 0),
        'thigh': ('232,930 342,930 332,1100 292,1142 234,1132', '295,875', '266,1118', 0),
        'shin': ('222,1110 322,1098 338,1150 292,1250 272,1400 372,1490 372,1512 310,1524 178,1482 183,1420 195,1330 183,1240 198,1150', '266,1125', '226,1440', 0),
    },
    'weapon': ('front', '86,766 132,748 152,808 238,868 218,900 202,916 282,1000 272,1050 312,1150 402,1240 432,1232 488,1336 398,1322 318,1262 258,1150 212,1050 228,1000 188,950 164,942 180,890 128,832 88,802', '170,858', '482,1330'),
}


def keyed(img, key):
    r, g, b = img.convert('RGB').split()
    if key == 'green':
        strength = ImageChops.subtract(g, ImageChops.lighter(r, b))
    else:
        strength = ImageChops.subtract(ImageChops.darker(r, b), g)
    alpha = strength.point(lambda v: max(0, min(255, int(255 - (v - 40) * 255 / 90))))
    spill = strength.point(lambda v: max(0, v - 30))
    if key == 'green':
        g = ImageChops.subtract(g, spill)
    else:
        r, b = ImageChops.subtract(r, spill), ImageChops.subtract(b, spill)
    return Image.merge('RGBA', (r, g, b, alpha))


def src(view, p):
    ox, oy = ORIGIN[view]
    return (ox + p[0] / 2, oy + p[1] / 2)


def poly(draw, view, text, **kw):
    draw.polygon([src(view, p) for p in P(text)], **kw)


def unskull(img):
    """Cover the skull with a bronze mask and the ribs with linen wraps."""
    d = ImageDraw.Draw(img)
    for view, band in (('front', '322,528 548,520 540,696 330,696'), ('back', '232,560 474,556 462,696 242,696'), ('side', '236,545 446,528 462,696 244,700')):
        poly(d, view, band, fill=(112, 92, 62, 255), outline=(30, 20, 12, 255))
        pts = [src(view, p) for p in P(band)]
        top, bottom = min(p[1] for p in pts), max(p[1] for p in pts)
        left, right = min(p[0] for p in pts), max(p[0] for p in pts)
        for i in range(6):
            y = top + (bottom - top) * (i + 0.5) / 6
            d.line([(left + 2, y + (4 if i % 2 else -3)), (right - 2, y + (-3 if i % 2 else 4))], fill=(176, 152, 108, 255), width=5)
            d.line([(left + 2, y + (8 if i % 2 else 1)), (right - 2, y + (1 if i % 2 else 8))], fill=(52, 40, 26, 255), width=2)
    # masks
    poly(d, 'front', '384,182 436,176 490,182 486,252 462,298 436,312 410,298 386,252', fill=(150, 112, 56, 255), outline=(36, 22, 10, 255))
    poly(d, 'front', '392,190 434,184 434,296 414,286 396,248', fill=(188, 146, 76, 255))
    poly(d, 'front', '428,196 444,196 448,252 424,252', fill=(214, 176, 100, 255), outline=(70, 46, 20, 255))
    poly(d, 'front', '412,268 460,268 456,276 416,276', fill=(40, 24, 10, 255))
    for eye in ('392,198 420,206 418,216 394,210', '480,198 452,206 454,216 478,210'):
        poly(d, 'front', eye, fill=(96, 250, 226, 255), outline=(14, 60, 54, 255))
    poly(d, 'side', '372,184 420,184 442,208 434,250 444,262 430,298 398,308 378,252', fill=(166, 124, 62, 255), outline=(36, 22, 10, 255))
    poly(d, 'side', '420,188 440,210 432,244 418,240', fill=(214, 176, 100, 255))
    poly(d, 'side', '388,198 420,204 416,216 392,212', fill=(96, 250, 226, 255), outline=(14, 60, 54, 255))
    poly(d, 'side', '402,268 432,268 428,275 404,275', fill=(40, 24, 10, 255))


def cut(img, view, outline, a, b):
    """Cut one part and turn it so the line from a to b points straight down."""
    mask = Image.new('L', img.size, 0)
    poly(ImageDraw.Draw(mask), view, outline, fill=255)
    part = img.copy()
    part.putalpha(ImageChops.darker(img.getchannel('A'), mask))
    a, b = src(view, P(a)[0]), src(view, P(b)[0])
    big = Image.new('RGBA', (900, 900), (0, 0, 0, 0))
    big.paste(part, (round(450 - a[0]), round(450 - a[1])))
    turn = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) - 90
    big = big.rotate(turn, Image.BICUBIC, center=(450, 450))
    small = big.resize((round(900 * SCALE), round(900 * SCALE)), Image.LANCZOS)
    alpha = small.getchannel('A').point(lambda v: 0 if v < 24 else v)
    small.putalpha(alpha)
    x0, y0, x1, y1 = alpha.getbbox()
    pad = RIM + 1
    box = (x0 - pad, y0 - pad, x1 + pad, y1 + pad)
    c = 450 * SCALE
    return small.crop(box), (c - box[0], c - box[1]), math.dist(a, b) * SCALE


def rim_of(part):
    fat = part.getchannel('A').point(lambda v: 255 if v > 90 else 0).filter(ImageFilter.MaxFilter(RIM * 2 + 1))
    white = Image.new('L', part.size, 255)
    return Image.merge('RGBA', (white, white, white, fat))


def build(name, file, key, spec, fix=None, brighten=1.0):
    img = keyed(Image.open(os.path.join(SRC, file)), key)
    if fix:
        fix(img)
    rgb = ImageEnhance.Brightness(img.convert('RGB')).enhance(brighten)
    img = Image.merge('RGBA', (*rgb.split(), img.getchannel('A')))
    parts = {}
    for view in ('front', 'back', 'side'):
        for part, (outline, a, b, side) in spec[view].items():
            parts[f'{view}.{part}'] = (*cut(img, view, outline, a, b), side)
    view, outline, a, b = spec['weapon']
    parts['weapon'] = (*cut(img, view, outline, a, b), 0)
    if name == 'guard':
        # the round shield, lifted whole from the front view
        mask = Image.new('L', img.size, 0)
        ImageDraw.Draw(mask).ellipse((320, 308, 443, 522), fill=255)
        disc = img.copy()
        disc.putalpha(ImageChops.darker(img.getchannel('A'), mask))
        disc = disc.crop((318, 306, 445, 524))
        disc = disc.resize((round(disc.width * SCALE), round(disc.height * SCALE)), Image.LANCZOS)
        parts['shield'] = (disc, (disc.width / 2, disc.height / 2), disc.height, 0)

    # shelf packing, each part beside its rim
    tiles = []
    for key_, (im, anchor, length, side) in parts.items():
        tiles.append((key_, im, anchor, length, side))
        tiles.append((key_ + '.rim', rim_of(im), anchor, length, side))
    tiles.sort(key=lambda t: -t[1].height)
    width, x, y, row, frames = 640, 0, 0, 0, {}
    places = []
    for k, im, anchor, length, side in tiles:
        if x + im.width > width:
            x, y, row = 0, y + row + 2, 0
        places.append((im, x, y))
        frames[k] = [x, y, im.width, im.height, round(anchor[0], 1), round(anchor[1], 1), round(length, 1), side]
        x += im.width + 2
        row = max(row, im.height)
    atlas = Image.new('RGBA', (width, y + row), (0, 0, 0, 0))
    for im, px, py in places:
        atlas.paste(im, (px, py))
    atlas.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=86, method=6)
    with open(os.path.join(OUT, name + '.json'), 'w') as f:
        json.dump(frames, f, separators=(',', ':'))
    print(name, atlas.size, os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024, 'KB')


build('hero', 'hero.png', 'green', HERO, brighten=1.28)
build('guard', 'enemy.png', 'magenta', GUARD, fix=unskull, brighten=1.08)
