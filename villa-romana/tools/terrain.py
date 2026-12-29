"""Step 1 of a rendered map: sculpt the land. Writes src/relief.js (heights the game walks on) and work/<id>.npz (for the renderer).
   usage: OMW_MAP=<id> python tools/world/terrain.py <work dir>     (needs numpy + scipy)
   Units are tiles. `lift` is how far a spot is raised ON SCREEN; screen y = y - lift."""
import sys, json, os
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree

WORK = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, '..', 'src')
MAP = os.environ.get('OMW_MAP', 'citadel'); D = json.load(open(os.path.join(HERE, MAP + '.json')))
WIDE = os.environ.get('OMW_WIDE')           # the same land with much more round it, for the zoomed-out view (wide.json, src/art-beyond.js). Changes nothing the game walks on
if WIDE:
    E = json.load(open(os.path.join(HERE, 'wide.json')))[MAP]; D['view'] = E['view']
    if E.get('river'): D['river'] = E['river'][0] + D['river'] + E['river'][1]
    if E.get('coast'): a = D['islands'][0]; i = a.index([2.3, -1.1]); j = a.index([11, 16.9]); D['islands'][0] = E['coast'] + a[i - 1:j + 1] + E['back']
    D['islands'] = D['islands'] + E['islands'] if E.get('islands') else D.get('islands')
RES = 16                                   # samples per tile
X0, Y0, X1, Y1 = (-5.0, -6.0, 36.0, 21.0) if not (D.get('islands') or D.get('theme') in ('desert', 'autumn', 'ruins', 'winter', 'garden', 'latium')) else (float(np.floor(D['view'][0] - 1.5)), -6.0, float(np.ceil(D['view'][2] + 1.5)), 21.0)
if D.get('theme') in ('sky', 'harbour', 'garden', 'latium'): Y0 = -12.0
if WIDE: X0, Y0, X1, Y1 = [float(v) for v in (np.floor(D['view'][0] - 1.5), np.floor(D['view'][1] - 2), np.ceil(D['view'][2] + 1.5), np.ceil(D['view'][3] + 4))]    # a little more than the picture shows
nx, ny = int((X1 - X0) * RES) + 1, int((Y1 - Y0) * RES) + 1
xs, ys = np.linspace(X0, X1, nx), np.linspace(Y0, Y1, ny); XX, YY = np.meshgrid(xs, ys)
rng = np.random.default_rng(7)

def noise(size, seed, octaves=3):
    r = np.random.default_rng(seed); out = 0; amp = 1; tot = 0
    for _ in range(octaves):
        g = r.standard_normal((int((Y1 - Y0) / size) + 5, int((X1 - X0) / size) + 5))
        out = out + amp * nd.map_coordinates(g, [(YY - Y0) / size + 1, (XX - X0) / size + 1], order=3, mode='nearest'); tot += amp * amp; amp *= .5; size /= 2
    return out / np.sqrt(tot) / .75
smooth = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))

def curve(pts, step=.05):                  # the same curve as OMW.curve in core.js
    P = lambda i: np.array(pts[max(0, min(len(pts) - 1, i))], float); raw = []
    for i in range(len(pts) - 1):
        a, b, c, d = P(i - 1), P(i), P(i + 1), P(i + 2)
        for t in np.arange(40) / 40: raw.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    raw = np.array(raw + [P(len(pts) - 1)]); s = np.r_[0, np.cumsum(np.hypot(*np.diff(raw, axis=0).T))]; q = np.arange(0, s[-1], step)
    return np.c_[np.interp(q, s, raw[:, 0]), np.interp(q, s, raw[:, 1])]
road, river = curve(D['way']), curve(D['river']); main = len(road)
if D.get('side'): z = np.array(D['side'][-1]); j = np.argmin(np.hypot(*(road - z).T)); road = np.r_[road, curve(D['side'][:-1] + [road[j].tolist()])]      # the side road follows on
if D.get('twin'): road = np.r_[road, curve(D['twin'])]      # a second road with an end of its own
for o in D.get('others', []): road = np.r_[road, curve(o)]      # more roads, each with a gate of its own
flat = np.c_[XX.ravel(), YY.ravel()]
def to(line): d, i = cKDTree(line).query(flat); return d.reshape(XX.shape), i.reshape(XX.shape)
dRoad, iRoad = to(road); dRiver, _ = to(river)
if D.get('lake'): lx, ly, lw, lh = D['lake']; dRiver = np.minimum(dRiver, .55 + (np.hypot((XX - lx) / lw, (YY - ly) / lh) - 1) * min(lw, lh) + .05 * np.sin(np.arctan2(YY - ly, XX - lx) * 5))

for px_, py_, pw_, ph_ in D.get('ponds', []): dRiver = np.minimum(dRiver, .55 + (np.hypot((XX - px_) / pw_, (YY - py_) / ph_) - 1) * min(pw_, ph_))      # garden ponds, clean ovals

def inside(poly):
    from matplotlib.path import Path
    return Path(poly).contains_points(flat).reshape(XX.shape)
def poly_mask(poly, straight=False):
    if not straight: poly = curve(poly + [poly[0]], .1)
    x, y = (XX, YY) if straight else (XX + wobX, YY + wobY); m = np.zeros(XX.shape, bool); j = len(poly) - 1
    for i in range(len(poly)):
        (ax, ay), (bx, by) = poly[i], poly[j]
        if ay != by: m ^= ((ay > y) != (by > y)) & (x < (bx - ax) * (y - ay) / (by - ay) + ax)
        j = i
    return m
wobX, wobY = noise(1.6, 1) * .16 + noise(.5, 21) * .05, noise(1.6, 2) * .16 + noise(.5, 22) * .05

SEA = bool(D.get('islands')); SKY = D.get('theme') == 'sky'      # sky: the same islands, but round them the land falls sheer into the clouds
if SEA:                                    # islands in the sea: the distance to the shore takes the place of the river's (.65 on the shore line, less out in the water)
    land = np.zeros(XX.shape, bool)
    for p in D['islands']: land |= poly_mask(p)
    for p in D.get('quays', []): land |= poly_mask(p, True)      # dressed stone: straight walls
    dRiver = nd.gaussian_filter(.65 + (nd.distance_transform_edt(land) - nd.distance_transform_edt(~land)) / RES, 3. if D.get('quays') else 1.5)
H = noise(5, 3, 2) * .05
if D.get('theme') == 'desert':                          # dunes beyond the board: long windward slopes, a sharp crest, a short lee side
    u = (XX * .55 + YY * 1.0) / 3.1 + noise(4.5, 31, 2) * .32; t = u % 1; crest_ = np.where(t < .74, smooth(t / .74), smooth((1 - t) / .26)); out_ = np.maximum(np.maximum(-1.3 - XX, XX - 8.7), np.maximum(-.9 - YY, YY - 15.6)); H = H + nd.gaussian_filter(crest_, 3.5) * smooth((out_ + .3) / 2.4) * (.42 + .15 * noise(3.5, 32, 2)).clip(.1, .6)
for p in D['plateaus']:                    # sheer where the edge faces the viewer, a soft hillside where it faces away
    m = poly_mask(p['edge']); sd = (nd.distance_transform_edt(m) - nd.distance_transform_edt(~m)) / RES
    gy, gx = np.gradient(nd.gaussian_filter(sd, 6)); n = np.hypot(gx, gy) + 1e-9; face = np.clip(-gy / n, -1, 1)      # 1: falls away to the south
    w = .16 + 1.5 * smooth((.25 - face) / .7)
    H = np.maximum(H, p['h'] * smooth(sd / w + .5) + noise(5, 3, 2) * .05)
mount = D['mountains']; crest = mount['y'] + noise(3, 5) * .35 + mount['gap'] * 0
rise = smooth((crest - YY) / .55) * mount['h'] * (1 + noise(2, 6) * .16)
H = H + rise

valley = smooth(1 - (dRiver - 1.0) / 1.5); keep = smooth((YY - mount['y'] - .1) / .4)      # the river keeps its own level through the land
H = H * (1 - valley * keep) + (.12) * valley * keep
rh = nd.map_coordinates(H, [(road[:, 1] - Y0) * RES, (road[:, 0] - X0) * RES], order=1)
rh = np.r_[nd.gaussian_filter1d(rh[:main], 26, mode='nearest'), nd.gaussian_filter1d(rh[main:], 26, mode='nearest')]                                    # ramps: the road climbs evenly
cut = smooth(1 - (dRoad - .5) / 1.05)
H = H * (1 - cut) + rh[iRoad] * cut
H = H - .05 * smooth(1 - dRoad / .5)                                                   # worn into the ground
bed = smooth(1 - (dRiver - .42) / .42) * keep if not SEA else smooth((1.0 - dRiver) / 1.05); H = H * (1 - bed) + (-.62) * bed
if SKY: bed = smooth((.62 - dRiver) / .26); H = (H + .62 * smooth((1.0 - dRiver) / 1.05)) * 0 + noise(5, 3, 2) * .05 + noise(1.1, 41) * .02; H = H * (1 - cut) + rh[iRoad] * cut - .05 * smooth(1 - dRoad / .5); H = H * (1 - bed) - 3.7 * bed
elif D.get('theme') == 'latium': H = H * 0 + .1 - .03 * smooth(1 - dRoad / .5)
if D.get('coast'):      # the sea in the west: a sandy shore, shallow at first
    c_ = np.array(D['coast'], float); dRiver = .64 + (XX - np.interp(YY, c_[:, 1], nd.gaussian_filter1d(np.interp(np.linspace(c_[0, 1], c_[-1, 1], 400), c_[:, 1], c_[:, 0]), 9)[np.clip(((np.linspace(c_[0, 1], c_[-1, 1], len(c_)) - c_[0, 1]) / (c_[-1, 1] - c_[0, 1]) * 399).astype(int), 0, 399)] * 0 + c_[:, 0]) + noise(1.1, 77) * .1) * .8; dRiver = nd.gaussian_filter(dRiver, 6); H = H - .34 * smooth((1.15 - dRiver) / .8) - .75 * smooth((.5 - dRiver) / 2.6)
elif D.get('theme') == 'garden': bed = smooth((.64 - dRiver) / .16); H = H * 0 + .1 - .025 * smooth(1 - dRoad / .5); H = H * (1 - bed) - .75 * bed
elif D.get('quays'): bed = smooth((.64 - dRiver) / .14); H = noise(5, 3, 2) * .02 * 0 + .12; H = H - .03 * smooth(1 - dRoad / .5); H = H * (1 - bed) - (1.0 + .5 * smooth(-dRiver / 2.5)) * bed
elif SEA: H = H - 1.1 * smooth((-.1 - dRiver) / 2.4) + noise(1.3, 9) * .07 * smooth((.4 - dRiver) / .6)
if WIDE and not SEA and not D.get('nofall') and D.get('theme') != 'snow':      # above the fall the river comes from far away, through the high forest
    up = smooth((mount['y'] - .35 - YY) / .3); top = mount['h']; H = H * (1 - up * smooth(1 - (dRiver - .9) / 1.2)) + (top - .05) * up * smooth(1 - (dRiver - .9) / 1.2)
    b_ = up * smooth(1 - (dRiver - .42) / .42); H = H * (1 - b_) + (top - .85) * b_
steep = np.hypot(*np.gradient(H)) * RES

# what the game needs: heights every quarter tile, over the tiles and one more each side
G = 4; gx0, gy0, gw, gh = -2, -2, (D['cols'] + 3) * G + 1, (D['rows'] + 3) * G + 1
px, py = np.meshgrid(gx0 + np.arange(gw) / G, gy0 + np.arange(gh) / G)
S = lambda A: nd.map_coordinates(A, [(py - Y0) * RES, (px - X0) * RES], order=1)
walk = np.where(dRiver < .9, np.maximum(H, .1), H); lift = np.clip(np.round(S(nd.gaussian_filter(walk, 1.5)) * 25) + 8, 0, 89).astype(int)
cliff = nd.maximum_filter(steep, 5) > 1.15; cliff &= dRiver > (.85 if not SEA else 1.0); crag = S(cliff.astype(float)) > .4
text = ''.join(chr(35 + v if 35 + v < 92 else 36 + v) for v in lift.ravel())
rocks = ''.join('1' if v else '0' for v in crag.ravel())
bits = ''.join('%x' % int(rocks[i:i + 4].ljust(4, '0'), 2) for i in range(0, len(rocks), 4))
def crowns():                                            # where a tree covers whoever walks behind it: [x, y, radius]
    out = []
    for k, x, y, q in D['trees']:
        cy, r = y - (.9 if k == 'pine' else 1.) * q, (.5 if k == 'pine' else .75) * q
        if r > .28: out.append([round(x, 2), round(cy, 2), round(float(r), 2)])
    return out
sea = ''
if SEA or D.get('ponds'): wet = ''.join('1' if v else '0' for v in (S(dRiver) < .55).ravel()); sea = ", sea: '%s'" % ''.join('%x' % int(wet[i:i + 4].ljust(4, '0'), 2) for i in range(0, len(wet), 4))      # open water, every quarter tile
RELIEF = os.path.join(SRC, 'relief.js'); lines = [l for l in open(RELIEF) if l.startswith('OMW_RELIEF.') and not l.startswith('OMW_RELIEF.%s ' % MAP)]
lines.append("OMW_RELIEF.%s = { x: %d, y: %d, w: %d, h: %d, g: %d, lift: %s, crag: '%s', trees: %s%s };\n" % (MAP, gx0, gy0, gw, gh, G, json.dumps(text), bits, json.dumps(crowns(), separators=(',', ':')), sea))
if not WIDE: open(RELIEF, 'w').write("'use strict';\n/* Written by tools/world/terrain.py, one line per rendered map: heights and cliffs, every quarter tile. Do not edit. */\nglobalThis.OMW_RELIEF = {};\n" + ''.join(sorted(lines)))
np.savez(os.path.join(WORK, MAP + '.npz'), H=H, steep=steep, dRoad=dRoad, iRoad=iRoad, dRiver=dRiver, road=road, river=river, rh=rh, main=main, x0=X0, y0=Y0, res=RES, keep=keep)
from PIL import Image
light = np.clip(.62 + (-np.gradient(H)[1] * .7 - np.gradient(H)[0] * .7) * 5, 0, 1); im = np.dstack([light * 130, light * 170, light * 80]); im[dRoad < .33] = [215, 180, 120]; im[(dRiver < (.55 if SEA else .75))] = [60, 140, 190]; im[steep > 1.15] = im[steep > 1.15] * .5 + 50
Image.fromarray(im.astype('uint8')).resize((nx * 2, ny * 2)).save(os.path.join(WORK, 'plan.png'))
print('lift %.2f..%.2f  road %.1f tiles' % (H.min(), H.max(), len(road) * .05))
