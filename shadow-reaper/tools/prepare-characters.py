# Cuts the hero turnaround painting into jointed body parts, packed
# into one atlas (src/art/<name>.webp + .json) for src/puppet.js.
# Usage: python3 -I tools/prepare-characters.py <folder with hero.png and king.png>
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

# The Hollow King's painting. Points here are read off a 2000px-wide copy of it,
# measured from the corner of each view.
KING = {
    'front': {
        'head': ('180,40 258,15 340,40 340,150 352,225 310,270 258,285 200,270 160,228 178,150', '258,250', '258,25', 0),
        'torso': ('150,240 365,240 372,330 385,420 360,520 355,600 160,600 162,540 140,420 145,330', '258,580', '258,260', 0),
        'pelvis': ('140,555 380,555 432,740 425,790 380,830 340,805 262,882 195,815 135,832 90,780 110,670', '258,560', '258,860', 0),
        'uarm': ('110,200 180,240 172,330 142,420 122,480 108,520 42,500 40,420 15,330 55,255', '110,300', '76,505', -1),
        'farm': ('20,468 68,498 114,522 88,635 76,700 86,722 68,762 30,758 8,700 5,630 10,545', '76,505', '45,690', -1),
        'thigh': ('110,790 228,810 222,872 202,920 204,965 100,965 105,870', '180,775', '148,925', -1),
        'shin': ('95,925 208,930 207,1000 182,1080 172,1200 145,1242 55,1248 45,1225 82,1180 100,1080 84,990', '148,925', '118,1180', -1),
    },
    'back': {
        'head': ('180,40 262,15 345,40 345,150 358,228 300,252 228,252 168,230 185,150', '262,245', '262,25', 0),
        'torso': ('150,235 375,235 385,330 380,420 366,520 370,600 155,600 160,520 140,420 140,330', '262,580', '262,260', 0),
        'pelvis': ('148,555 372,555 432,760 425,790 380,832 340,810 262,882 190,815 140,832 95,780 110,680', '262,560', '262,860', 0),
        'uarm': ('140,200 192,250 168,340 142,420 122,500 106,530 45,512 42,420 18,330 60,255', '105,300', '80,505', -1),
        'farm': ('18,472 70,500 114,525 92,630 76,700 88,725 72,762 34,757 8,700 6,630 12,548', '80,505', '46,690', -1),
        'thigh': ('115,790 232,810 232,880 207,920 212,965 108,965 108,870', '180,775', '156,925', -1),
        'shin': ('88,928 212,930 207,1010 182,1050 172,1120 168,1222 132,1242 68,1232 60,1188 106,1150 106,1050 86,1000', '156,925', '122,1180', -1),
    },
    'side': {
        'head': ('168,45 250,20 345,22 352,130 338,220 322,262 262,272 200,238 150,200 176,130', '240,248', '240,30', 0),
        'torso': ('150,240 300,240 356,330 354,420 346,520 358,580 340,602 168,602 112,480 105,330', '260,580', '250,268', 0),
        'uarm': ('135,212 232,208 288,322 270,348 215,362 226,420 202,482 120,502 114,360 98,340 108,258', '185,268', '156,505', 0),
        'farm': ('118,478 182,488 218,540 238,650 262,700 272,742 242,762 198,752 190,690 150,640 104,522', '156,505', '215,700', 0),
        'thigh': ('155,788 272,820 277,862 256,902 217,962 143,948 164,860', '210,775', '194,932', 0),
        'shin': ('128,912 220,930 266,898 272,952 222,1050 207,1140 242,1190 298,1215 288,1248 198,1254 118,1218 126,1150 130,1050 108,1000', '194,932', '156,1192', 0),
    },
    # held near the top third; the far joint is the neck of the blade
    'weapon': ('12,160 80,95 200,56 326,68 346,96 362,92 375,30 386,98 380,122 408,106 440,158 452,222 420,184 396,184 376,210 378,222 358,248 340,292 340,332 322,412 304,520 266,900 256,1050 250,1100 256,1130 246,1168 256,1176 218,1240 190,1170 212,1138 208,1098 222,1092 226,1048 240,900 268,540 266,498 280,400 286,320 294,258 312,228 306,196 322,172 290,172 180,134 80,138', '290,520', '345,170'),
}
KING_ORIGIN = {'front': (100, 40), 'side': (700, 40), 'back': (1150, 40), 'weapon': (1520, 40)}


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


def cut(img, at, outline, a, b, scale):
    """Cut one part and turn it so the line from a to b points straight down."""
    mask = Image.new('L', img.size, 0)
    ImageDraw.Draw(mask).polygon([at(p) for p in P(outline)], fill=255)
    part = img.copy()
    part.putalpha(ImageChops.darker(img.getchannel('A'), mask))
    a, b = at(P(a)[0]), at(P(b)[0])
    x0, y0, x1, y1 = part.getchannel('A').getbbox()
    half = int(max(math.dist(a, (x, y)) for x in (x0, x1) for y in (y0, y1))) + 8
    big = Image.new('RGBA', (half * 2, half * 2), (0, 0, 0, 0))
    big.paste(part, (round(half - a[0]), round(half - a[1])))
    turn = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) - 90
    big = big.rotate(turn, Image.BICUBIC, center=(half, half))
    small = big.resize((round(half * 2 * scale), round(half * 2 * scale)), Image.LANCZOS)
    alpha = small.getchannel('A').point(lambda v: 0 if v < 24 else v)
    small.putalpha(alpha)
    x0, y0, x1, y1 = alpha.getbbox()
    pad = RIM + 1
    box = (x0 - pad, y0 - pad, x1 + pad, y1 + pad)
    c = half * scale
    return small.crop(box), (c - box[0], c - box[1]), math.dist(a, b) * scale


def rim_of(part):
    fat = part.getchannel('A').point(lambda v: 255 if v > 90 else 0).filter(ImageFilter.MaxFilter(RIM * 2 + 1))
    white = Image.new('L', part.size, 255)
    return Image.merge('RGBA', (white, white, white, fat))


def build(name, file, key, spec, mapping, scale, brighten=1.0, contrast=1.0):
    img = keyed(Image.open(os.path.join(SRC, file)), key)
    rgb = ImageEnhance.Brightness(img.convert('RGB')).enhance(brighten)
    rgb = ImageEnhance.Contrast(rgb).enhance(contrast)
    img = Image.merge('RGBA', (*rgb.split(), img.getchannel('A')))
    parts = {}
    for view in ('front', 'back', 'side'):
        for part, (outline, a, b, side) in spec[view].items():
            parts[f'{view}.{part}'] = (*cut(img, mapping(img, view), outline, a, b, scale), side)
    if name == 'hero':
        view, outline, a, b = spec['weapon']
    else:
        view, (outline, a, b) = 'weapon', spec['weapon']
    parts['weapon'] = (*cut(img, mapping(img, view), outline, a, b, scale), 0)
    # shelf packing, each part beside its rim
    tiles = []
    for key_, (im, anchor, length, side) in parts.items():
        tiles.append((key_, im, anchor, length, side))
        tiles.append((key_ + '.rim', rim_of(im), anchor, length, side))
    tiles.sort(key=lambda t: -t[1].height)
    width, x, y, row, frames = 800, 0, 0, 0, {}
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


def hero_points(img, view):
    ox, oy = ORIGIN[view]
    return lambda p: (ox + p[0] / 2, oy + p[1] / 2)


def king_points(img, view):
    ox, oy = KING_ORIGIN[view]
    k = img.width / 2000
    return lambda p: ((ox + p[0]) * k, (oy + p[1]) * k)


build('hero', 'hero.png', 'green', HERO, hero_points, 0.34, brighten=1.42, contrast=1.28)
build('king', 'king.png', 'green', KING, king_points, 0.216, brighten=1.3)
