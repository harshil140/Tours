"""The map of the empire, painted from the real coast: python tools/empire.py <ne_10m_land.geojson>   (Natural Earth, public domain). Writes src/art/empire.webp and the places of the towns to src/places.json"""
import sys, json, math, os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); W, H = 2400, 1100; L0, L1, B1 = 2.2, 22.2, 45.75; K = W / (L1 - L0); my = lambda b: math.degrees(math.log(math.tan(math.pi / 4 + math.radians(b) / 2))); Y = lambda b: (my(B1) - my(b)) * K; X = lambda l: (l - L0) * K
m = Image.new('L', (W, H)); d = ImageDraw.Draw(m)
for p in sys.argv[1:]:
    for f in json.load(open(p))['features']:
        g = f['geometry']; polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        for poly in polys:
            for k, ring in enumerate(poly):
                a = np.array(ring)[:, :2]
                if a[:, 0].max() < L0 - 3 or a[:, 0].min() > L1 + 3 or a[:, 1].max() < 33 or a[:, 1].min() > 50: continue
                d.polygon([(X(l), Y(min(max(b, 20), 70))) for l, b in a], fill=0 if k else 255)
land = np.asarray(m) > 127; r = np.random.default_rng(3); yy, xx = np.mgrid[0:H, 0:W]
def noise(s, seed): n = np.random.default_rng(seed).standard_normal((H, W)); n = nd.gaussian_filter(n, s, mode='wrap'); return n / n.std()
def ridge(pts, w, h):
    q = np.full((H, W), 9e9)
    for (a, b), (c, e) in zip(pts[:-1], pts[1:]):
        x0, y0, x1, y1 = X(a), Y(b), X(c), Y(e); t = np.clip(((xx - x0) * (x1 - x0) + (yy - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1); q = np.minimum(q, np.hypot(xx - x0 - t * (x1 - x0), yy - y0 - t * (y1 - y0)))
    return h * np.exp(-(q / w) ** 2)
mt = ridge([(8.6, 44.4), (10.5, 44.25), (12, 43.6), (13.2, 42.7), (13.9, 41.9), (15, 41), (15.9, 40.2), (16.3, 39.3), (16, 38.3)], 62, 1.) + ridge([(5.6, 47), (6.9, 45.9), (7, 44.9), (7.6, 44.2)], 80, 1.5) + ridge([(6.9, 46.2), (10, 46.6), (13, 46.7)], 70, 1.6) + ridge([(14.6, 45.4), (16.3, 44.2), (18, 43.2), (19.8, 42.4), (20.6, 41), (21.2, 39.6)], 85, 1.2) + ridge([(9.05, 42.5), (9.15, 41.9)], 34, .9) + ridge([(9.2, 40.7), (9.3, 39.8)], 42, .7) + ridge([(13, 37.9), (15, 37.8)], 40, .7) + ridge([(2.5, 44.6), (3.6, 44.2)], 70, .7) + ridge([(2.3, 42.5), (3, 42.4)], 40, 1.)
d_in = nd.distance_transform_edt(land); d_out = nd.distance_transform_edt(~land); fold = 1 - np.abs(noise(13, 1)) * .55 - np.abs(noise(5.5, 2)) * .3; Hh = np.clip(d_in / 26, 0, 1) * (.12 + .06 * noise(30, 4) + mt * np.clip(.35 + .75 * fold, 0, 2)); Hh = nd.gaussian_filter(Hh, 1.1)
gy, gx = np.gradient(Hh); sh = np.clip(.5 - (gx * 1.0 + gy * .75) * 17, 0, 1.15); C = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]; sm = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
north = sm(yy, 560, 0); g = mix(C('#c9b56a'), C('#8fae58'), np.clip(.35 + .5 * north + .16 * noise(46, 5), 0, 1)); g = mix(g, C('#5f8a44'), sm(noise(17, 6) + north * .7, .5, 1.5) * .7); g = mix(g, C('#a68f66'), sm(Hh, .5, .95)); g = mix(g, C('#f4f0e8'), sm(Hh, 1.15, 1.6)); g = g * (.62 + .62 * sh)[..., None]; g += noise(1.1, 7)[..., None] * 2.4
deep = sm(d_out, 0, 190); s = mix(C('#7cc4c8'), C('#2f7fa6'), deep); s = mix(s, C('#235f8c'), sm(d_out + 26 * noise(60, 8), 130, 330)); wv = np.sin(yy * .32 + 2.2 * noise(26, 9) + xx * .03); s += (sm(wv, .86, 1.) * (.35 + .65 * (noise(20, 10) > .3)) * 13)[..., None]; s += (np.exp(-((d_out - 5) / 2.2) ** 2) * 46 + np.exp(-((d_out - 14) / 2.4) ** 2) * 20)[..., None]
a = np.clip(nd.gaussian_filter(land.astype(float), .8), 0, 1); im = mix(s, g, a); im *= (1 - .32 * np.exp(-((nd.shift(d_out, (-5, -5)) - 0) / 7) ** 2) * (1 - a))[..., None]
v = np.clip(1.08 - .42 * (np.hypot((xx / W - .5) * 1.25, (yy / H - .5) * 1.1)) ** 2 * 1.6, 0, 1.05); im = im * v[..., None] * np.array([1.03, 1., .93]); Image.fromarray(im.clip(0, 255).astype('u1')).save(os.path.join(HERE, '..', 'src', 'art', 'empire.webp'), quality=88, method=6)
T = {'Roma': (12.49, 41.89), 'Ostia': (12.0, 41.55), 'Florentia': (11.25, 43.77), 'Capua': (14.25, 41.12), 'Mediolanum': (9.19, 45.2), 'Massilia': (5.37, 43.32), 'Panormus': (13.36, 38.05), 'Caralis': (9.1, 39.25), 'Brundisium': (17.9, 40.6), 'Salona': (16.6, 43.6), 'Ravenna': (12.15, 44.42), 'Aleria': (9.4, 42.1), 'Dyrrhachium': (19.5, 41.3)}
json.dump({k: [round(X(l) / W, 4), round(Y(b) / H, 4)] for k, (l, b) in T.items()}, open(os.path.join(HERE, '..', 'src', 'places.json'), 'w')); print(open(os.path.join(HERE, '..', 'src', 'places.json')).read())
