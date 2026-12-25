"""The storm raven: a small bird built and rendered in Blender, eight frames of one wing beat, facing right.
   usage: python tools/world/raven.py <work dir>   -> src/painted/a_raven.webp and raven.webp"""
import bpy, sys, os, math
import numpy as np
from mathutils import Vector
from PIL import Image
WORK = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'painted'); PX = 300
def mat(name, col, rough, coat=0, glow=0, two=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .5; b.inputs['Coat Weight'].default_value = coat
    b.inputs['Sheen Weight'].default_value = .04; b.inputs['Sheen Tint'].default_value = (.35, .5, 1, 1)
    if glow: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = glow
    if two:
        t = m.node_tree; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 26; r = t.nodes.new('ShaderNodeMix'); r.data_type = 'RGBA'; r.inputs[6].default_value = (*col, 1); r.inputs[7].default_value = (*two, 1)
        t.links.new(n.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[2], b.inputs['Base Color'])
    return m
def add(name, v, f, m, smooth=True):
    d = bpy.data.meshes.new(name); d.from_pydata([tuple(p) for p in v], [], f); d.materials.append(m)
    for p in d.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new(name, d); bpy.context.scene.collection.objects.link(o); return o
def tube(rows, m, n=18):   # rows: (x, z, ry, rz)
    v, f = [], []
    for x, z, ry, rz in rows: v += [(x, math.cos(a) * ry, z + math.sin(a) * rz) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    for i in range(len(rows) - 1): f += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    add('tube', v, f, m)
def feather(p, d, up, L, w, m, bend=.12):   # a slim blade with a raised quill, bowed along its length
    d = d.normalized(); side = d.cross(up).normalized(); nrm = side.cross(d).normalized(); v, f = [], []
    for i, t in enumerate((0, .15, .4, .7, .9, 1)):
        c = p + d * (L * t) - nrm * (bend * L * t * t); k = w * (.45, .85, 1, .92, .55, .05)[i]
        v += [c - side * k, c + nrm * w * .22, c + side * k * .75]
    for i in range(5):
        for j in (0, 1): f.append((i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3))
    add('feather', v, f, m)
strips = []
for fr in range(8):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    dark, mid, edge = mat('dark', (.016, .02, .034), .34, .4), mat('mid', (.03, .042, .075), .36, .4), mat('edge', (.065, .09, .15), .42, .2)
    body = mat('body', (.012, .016, .03), .5, 0, 0, (.05, .065, .11)); horn = mat('horn', (.06, .055, .05), .3, .5); eye = mat('eye', (.25, .75, 1), .2, 0, 9); claw = mat('claw', (.1, .08, .06), .5)
    q = fr / 8 * 2 * math.pi; lift = -math.cos(q) * .035
    r = lambda x, z, a, b=None: (x, z + lift, a, b or a)
    tube([r(-.42, .03, .02), r(-.34, .02, .07, .05), r(-.2, 0, .12, .11), r(0, -.01, .155, .15), r(.16, .01, .145, .14), r(.27, .045, .11), r(.34, .075, .1), r(.42, .085, .092), r(.48, .08, .07), r(.52, .07, .04)], body)
    tube([r(.49, .075, .042, .04), r(.56, .066, .032, .034), r(.63, .045, .017, .02), r(.665, .012, .004)], horn)
    for s in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.017, location=(.445, s * .078, .105 + lift)); bpy.context.object.data.materials.append(eye)
        for j in range(3): feather(Vector((-.02 + j * .03, s * .06, -.12 + lift)), Vector((-1, 0, -.35 - .1 * j)), Vector((0, 0, 1)), .17, .012, claw, -.3)
    for j in range(-4, 5): feather(Vector((-.33, j * .012, .02 + lift)), Vector((-1, j * .1, -.08)), Vector((0, 0, 1)), .36 - abs(j) * .018, .036, dark if j % 2 else mid)
    for j in range(16): a = j * 2.4; feather(Vector((.3 - .035 * j, math.cos(a) * .09, .08 + abs(math.sin(a)) * .05 + lift - .004 * j)), Vector((-1, math.cos(a) * .2, .02)), Vector((0, 0, 1)), .13, .03, mid if j % 3 else edge)
    th1 = math.radians(14 + 46 * math.cos(q)); th2 = math.radians(14 + 58 * math.cos(q - .95))
    for s in (-1, 1):
        root = Vector((.12, s * .1, .08 + lift)); d1, d2 = Vector((.12, s * math.cos(th1), math.sin(th1))), Vector((-.1, s * math.cos(th2), math.sin(th2)))
        wrist = root + d1 * .36; tip = wrist + d2 * .3; back = Vector((-1, 0, 0)); u1, u2 = [Vector((0, -s * math.sin(t), math.cos(t))) for t in (th1, th2)]
        for i in range(9): t = i / 8; feather(root + d1 * .36 * t, back + d1 * (.08 + .25 * t), u1, .44 + .05 * t, .055, dark if i % 2 else mid)
        for i in range(10): t = i / 9; feather(wrist + d2 * .26 * t, back * (1 - .72 * t) + d2 * (.25 + 1.1 * t), u2, .5 + .16 * t - .12 * t * t, .046, dark if i % 2 else mid)
        for k, (L, w, m) in enumerate(((.27, .046, mid), (.16, .04, edge))):
            for i in range(11): t = i / 10; feather(root + d1 * .36 * t + u1 * (.012 + .012 * k), back + d1 * (.1 + .3 * t), u1, L, w, m)
            for i in range(8): t = i / 7; feather(wrist + d2 * .24 * t + u2 * (.012 + .012 * k), back * (1 - .6 * t) + d2 * (.3 + .8 * t), u2, L, w * .9, m)
        for a, b in ((root, wrist), (wrist, tip)):
            for i in range(10): bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=.032 - .0008 * i, location=a.lerp(b, i / 9)); bpy.context.object.data.materials.append(mid)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.8
    v = Vector((.42, -1, .8)).normalized(); cam.location = v * 5 + Vector((.02, 0, .04)); cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
    for d, e, c in (((.5, .6, -1), 6.5, (1, .88, .72)), ((-.9, -.3, -.25), 3.4, (.4, .6, 1))):
        l = bpy.data.lights.new('sun', 'SUN'); l.energy = e; l.color = c; l.angle = .1; o = bpy.data.objects.new('sun', l); o.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .65, .85, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .45; sc.world = w
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = PX
    sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = os.path.join(WORK, f'raven_{fr}.png'); bpy.ops.render.render(write_still=True); strips.append(Image.open(sc.render.filepath).convert('RGBA'))
bb = [i.getchannel('A').point(lambda a: 255 if a > 10 else 0).getbbox() for i in strips]; x0, y0, x1, y1 = [f(b[k] for b in bb) for k, f in enumerate((min, min, max, max))]
h = 150; w = round((x1 - x0) * h / (y1 - y0)); out = Image.new('RGBA', (w * 8, h))
for i, im in enumerate(strips): out.paste(im.crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS), (i * w, 0))
deep = lambda im: Image.merge('RGBA', [b.point([min(255, int(255 * (v / 255) ** 1.3 * k)) for v in range(256)]) for b, k in zip(im.split()[:3], (.86, .88, 1))] + [im.getchannel('A')]); out = deep(out)
out.save(os.path.join(OUT, 'a_raven.webp'), quality=84, method=6, alpha_quality=90); one = deep(strips[0]); one.crop(one.getchannel('A').getbbox()).save(os.path.join(OUT, 'raven.webp'), quality=86, method=6); print(out.size)
