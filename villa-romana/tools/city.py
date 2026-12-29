"""The city on the title page: python tools/city.py [ppt] [samples]"""
import os, sys
_a = sys.argv[1:]; MINE0 = os.path.dirname(os.path.abspath(__file__)); sys.argv = ['x']; __file__ = os.path.join(MINE0, 'buildings.py'); exec(compile(open(__file__).read().split("if __name__ == '__main__':")[0], 'buildings.py', 'exec')); from PIL import Image
PPT, SPP = float(_a[0]) if _a else 60, int(_a[1]) if len(_a) > 1 else 24; rng = np.random.default_rng(12); W, HH = 34., 19.; bpy.data.batch_remove(list(COL.objects)); light(); sun_ = [o for o in COL.objects if o.type == 'LIGHT'][0]; sun_.data.color = (1, .86, .66); sun_.data.energy = 4.6
pav = Sh('pave'); br = pav.n('TexBrick', {'Vector': pav.pos(1.), 'Color1': C('#cdb894'), 'Color2': C('#e2d2b0'), 'Mortar': C('#9c8866'), 'Scale': 2.6, 'Mortar Size': .012, 'Brick Width': .55, 'Row Height': .3}); pavm = pav.surf(pav.mix(pav.math('MULTIPLY', pav.noise(.5, 4.), .45), br, C('#b89c6e')), .95); g = 60; put(mesh('ground', [(-g, -g, 0), (g, -g, 0), (g, g, 0), (-g, g, 0)], [[0, 1, 2, 3]], pavm, False))
XY = lambda x, y: (x - W / 2, y - HH / 2)          # picture tiles -> here, the middle is (0, 0)
taken = []
def free(x, y, r): return all(np.hypot(x - a, (y - b) * 1.15) > r + c for a, b, c in taken)
def lawn(x, y, a, b): u, v = XY(x, y); put(mesh('lawn', [tuple(W3(u + math.cos(t) * a, v + math.sin(t) * b, .012)) for t in np.linspace(0, 6.283, 48, endpoint=False)], [list(range(48))], tone('lawnm', '#5a7a34', '#8aa850', 3.), False)) if False else None
# the arena, half out of the picture
def arena(x, y, rx, ry, tiers=3):
    u, v = XY(x, y); n = 56; S_ = Site(u, v, 0.)
    for k in range(tiers):
        h = .95; z = k * h; q = 1 - .035 * k
        for i in range(n):
            a0, a1 = i / n * 6.2832, (i + 1) / n * 6.2832; p = lambda a, f=1.: np.array([math.cos(a) * rx * q * f, math.sin(a) * ry * q * f]); m = (a0 + a1) / 2; L_ = np.hypot(*(p(a1) - p(a0)))
            for a in (a0,): S_.bar((*p(a), z), (*p(a), z + h - .12), .2, .17, WHITE)
            S_.bar((*p(a0), z + h - .1), (*p(a1), z + h - .1), .3, .2, marble); S_.bar((*p(a0, .955), z + h * .42), (*p(a1, .955), z + h * .42), .06, h * .86, darkm)
            for j in range(4): b0, b1 = math.pi * j / 4, math.pi * (j + 1) / 4; w0, w1 = p(m) + (p(a1) - p(a0)) * -.36 * math.cos(b0), p(m) + (p(a1) - p(a0)) * -.36 * math.cos(b1); S_.bar((*w0, z + .5 + math.sin(b0) * L_ * .3), (*w1, z + .5 + math.sin(b1) * L_ * .3), .16, .07, CREAM)
    for k in range(7): q = .9 - k * .08; [S_.bar((math.cos(i / 40 * 6.2832) * rx * q, math.sin(i / 40 * 6.2832) * ry * q, tiers * .95 - .35 - k * .33), (math.cos((i + 1) / 40 * 6.2832) * rx * q, math.sin((i + 1) / 40 * 6.2832) * ry * q, tiers * .95 - .35 - k * .33), rx * .085, .3, slab) for i in range(40)]
    ob(S_, 0, 0, .3, [(rx * .4, 0), (.001, .002)], tone('sand', '#d8b87a', '#f0dcaa', 4.), 40); taken.append((x, y, rx * 1.12))
def house(x, y, w_, d_, two, m_): u, v = XY(x, y); domus(u, -v, w_, d_, .56, m_, 0., .34, two)
arena(17, 2.2, 5.4, 3.4)
def colonnade(x0, x1, y, h_=.95):       # a long covered walk
    u0, v = XY(x0, y); u1, _ = XY(x1, y); S_ = Site((u0 + u1) / 2, v, 0.); L_ = u1 - u0; [col_(S_, q, -.28, h_, .055) for q in np.linspace(-L_ / 2 + .1, L_ / 2 - .1, int(L_ / .52))]; S_.bar((-L_ / 2, .28, h_ / 2), (L_ / 2, .28, h_ / 2), .12, h_, CREAM); S_.bar((-L_ / 2, .2, .13), (L_ / 2, .2, .13), .06, .26, OCHRE); roof0(S_, L_, .74, h_ + .02, .26, .1); taken.extend([(x, y, .9) for x in np.arange(x0, x1, .8)])
colonnade(1.2, 10.6, 13.4); colonnade(24, 33, 13.6); u, v = XY(5.6, 9.6); temple(u, -v, 2.1); taken.append((5.6, 9.2, 2.4)); u, v = XY(29.0, 9.2); temple(u, -v, 1.7); taken.append((29., 8.9, 2.1)); u, v = XY(17, 11.2); fount(Site(u, v, 0.), 0, 0, 1.25); taken.append((17, 11.2, 1.6))
for y in np.arange(-.6, 25, 1.72):
    for x in np.arange(-.6, 35, 1.95):
        x_, y_ = x + rng.uniform(-.18, .18), y + rng.uniform(-.12, .12); mid = abs(x_ - 17) < 7.2 and 6. < y_ < 15.2
        if mid or not free(x_, y_, 1.0) or 14.4 < y_ < 15.9: continue
        w_, d_ = rng.uniform(1.35, 1.75), rng.uniform(.95, 1.15); house(x_, y_, w_, d_, rng.random() < .45, [CREAM, ROSE_, WHITE, CREAM, OCHRE][rng.integers(5)]); taken.append((x_, y_, .82))
full = lambda q: broadleaf(q, 12000, 1.0, 1.55, .055); grow('olive', (1, 2, 3), full, leafmat('ol', '#55703a', '#93a860', '#dbe2a4')); grow('gold', (3, 4), full, leafmat('go2', '#b8780c', '#f2b02a', '#ffe07a')); grow('oak', (4, 5, 6), full, leafmat('oa', '#3f6426', '#77993a', '#c2d064'))
def umbra(seed): v, f, l, _w = broadleaf(seed, 11000, 1.05, 2.2, .055); z = v[:, 2]; v[:, 2] = 2.35 + (z - 2.2) * .42; return v, f, l, tube((0, 0, -.1), (.05, 0, 2.3), .085, .05, 9)
grow('umbra', (1, 2, 3), umbra, leafmat('um', '#1f4a26', '#4a7a34', '#94ac56'))
TR = ['oak', 'umbra', 'olive', 'gold', 'cypress', 'umbra']
def tree(k, x, y, s_): u, v = XY(x, y); a, w2 = KINDS[k][int(rng.integers(len(KINDS[k])))]; M_ = Matrix.Translation(W3(u, v, 0)) @ Matrix.Rotation(rng.uniform(0, 6), 4, 'Z') @ Matrix.Diagonal((s_, s_, s_, 1)); put(a, M_); put(w2, M_)
for x in (11.2, 12.6, 21.4, 22.8): tree('cypress', x, 7.9, .6); taken.append((x, 7.9, .4))
n = 0
for _ in range(900):
    x, y = rng.uniform(0, W), rng.uniform(-1, HH + 3)
    if (abs(x - 17) < 5.6 and 7.2 < y < 15) or not free(x, y, .42): continue
    tree(TR[rng.integers(6)], x, y, rng.uniform(.5, .72)); taken.append((x, y, .4)); n += 1
    if n > 84: break
for x, y in ((12.4, 12.8), (13.5, 13.5), (20.4, 13.5), (21.6, 12.8), (12.0, 10.4), (22., 10.4)): tree(TR[rng.integers(4)], x, y, .72); taken.append((x, y, .5))
CLO = [tone('c%d' % i, a, b, 9.) for i, (a, b) in enumerate((('#d8c8a8', '#fffaf0'), ('#a8322c', '#d85a4a'), ('#4a7a9c', '#86b2cc'), ('#b98a4a', '#dcb676'), ('#5a7a3a', '#8aaa5a'), ('#8a4a7a', '#b87aa8')))]; n = 0
for _ in range(6000):       # the crowd
    x, y = (rng.normal(17, 4.6), rng.normal(11.4, 2.1)) if rng.random() < .72 else (rng.uniform(0, W), 15.1 + rng.normal(0, .28))
    if not free(x, y, .12): continue
    u, v = XY(x, y); S_ = Site(u, v, rng.uniform(0, 6)); s_ = rng.uniform(.9, 1.08); ob(S_, 0, 0, 0, [(.085 * s_, 0), (.09 * s_, .05), (.06 * s_, .24 * s_), (.03 * s_, .33 * s_), (.001, .335 * s_)], CLO[rng.integers(6)], 9); put(mesh('hd', IV2 * .055 * s_ + np.array(S_.p(0, 0, .385 * s_)), IF2, hairm if rng.random() < .6 else skinm, True)); taken.append((x, y, .1)); n += 1
    if n > 330: break
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; cam.clip_end = 600; co.rotation_euler = (math.pi / 2 - EL, 0, 0); co.location = Vector(W3(0, 0, 0)) + Vector((0, -CE, SE)) * 120; q = sc.render; q.resolution_x, q.resolution_y = round(W * PPT), round(HH * PPT); cam.ortho_scale = W; q.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 4; cy.transparent_max_bounces = 12; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .04; q.threads_mode = 'FIXED'; q.threads = 4; q.film_transparent = False; sc.view_settings.view_transform = 'Standard'; q.image_settings.file_format = 'PNG'; q.filepath = os.path.join(WORK_, 'city.png'); bpy.ops.render.render(write_still=True)
Image.open(q.filepath).convert('RGB').save(os.path.join(MINE0, '..', 'src', 'art', 'city.webp'), quality=88, method=6); print('city', q.resolution_x, q.resolution_y, flush=True)
