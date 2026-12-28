"""The crests of the four battle modes: python tools/make_crests.py <work folder>  (needs bpy). Writes src/painted/crest_<mode>.webp (won, or chosen)
   and crest_<mode>_off.webp (the same in dull stone). Grander as the fight grows harder: shield, crossed swords, crown, flame."""
import bpy, bmesh, sys, os, math
from mathutils import Vector
W = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
def lin(h): return [((int(h[i:i + 2], 16) / 255) / 12.92 if int(h[i:i + 2], 16) / 255 <= .04045 else (((int(h[i:i + 2], 16) / 255) + .055) / 1.055) ** 2.4) for i in (1, 3, 5)] + [1]
def mat(col, metal, rough, coat=0.):
    m = bpy.data.materials.new(col); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = lin(col); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .08
    return m
def obj(name, verts, faces, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth = smooth
    return o
def lathe(prof, m, n=96):
    v = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for r, z in prof for i in range(n)]
    f = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(prof) - 1) for i in range(n)]
    return obj('lathe', v, f, m)
def slab(pts, z, h, m, bevel=.03):                        # a flat shape standing out of the medallion, its edges rounded
    bm = bmesh.new(); vs = [bm.verts.new((x, y, z)) for x, y in pts]; face = bm.faces.new(vs); face.normal_update()
    if face.normal.z < 0: face.normal_flip()
    r = bmesh.ops.extrude_face_region(bm, geom=[face]); bmesh.ops.translate(bm, verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(0, 0, h)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('slab'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('slab', me); bpy.context.collection.objects.link(o); me.materials.append(m)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'
    return o
def ball(x, y, z, r, m, sz=1.):
    n, k = 24, 12; v = [(x + r * math.sin(math.pi * j / k) * math.cos(2 * math.pi * i / n), y + r * math.sin(math.pi * j / k) * math.sin(2 * math.pi * i / n), z + r * sz * math.cos(math.pi * j / k)) for j in range(k + 1) for i in range(n)]
    return obj('ball', v, [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(k) for i in range(n)], m)
def turn(pts, a, dx=0, dy=0): c, s = math.cos(a), math.sin(a); return [(x * c - y * s + dx, x * s + y * c + dy) for x, y in pts]
def scale(pts, k, dy=0): return [(x * k, y * k + dy) for x, y in pts]
def curve(ctrl, n=10):                                    # a smooth closed outline through the points
    out = []; L = len(ctrl)
    for i in range(L):
        p0, p1, p2, p3 = (ctrl[(i + j - 1) % L] for j in range(4))
        for t in range(n):
            t /= n; out.append(tuple(.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t ** 3) for d in (0, 1)))
    return out
SHIELD = [(-.48, .46), (-.24, .5), (0, .56), (.24, .5), (.48, .46), (.47, .1), (.38, -.2), (.2, -.43), (0, -.58), (-.2, -.43), (-.38, -.2), (-.47, .1)]
BLADE = [(-.062, -.2), (-.062, .56), (0, .72), (.062, .56), (.062, -.2)]; GUARD = [(-.2, -.27), (-.2, -.2), (.2, -.2), (.2, -.27)]; GRIP = [(-.04, -.5), (-.04, -.27), (.04, -.27), (.04, -.5)]
CROWN = [(-.5, -.24), (-.58, .34), (-.3, .08), (0, .5), (.3, .08), (.58, .34), (.5, -.24)]
FLAME = [(0, -.6), (.3, -.5), (.46, -.24), (.4, .06), (.25, .22), (.27, -.02), (.14, .1), (.17, .36), (-.02, .66), (-.04, .4), (-.2, .24), (-.38, .06), (-.46, -.22), (-.3, -.5)]
CORE = [(0, -.5), (.17, -.4), (.23, -.2), (.12, -.02), (.02, .2), (-.06, .0), (-.2, -.14), (-.2, -.36)]
LOOK = dict(normal=('#c9d0da', '#56657c', '#eef2f7'), reinforced=('#cfd8e6', '#14559c', '#f2f6ff'), elite=('#e8b64a', '#53217f', '#ffd978'), nightmare=('#d8942e', '#8c1220', '#ffb53c'))
def build(mode):
    rimc, enam, symc = LOOK[mode]; rim = mat(rimc, 1, .24); face = mat(enam, .35, .22, 1.); sym = mat(symc, 1, .2); dark = mat('#1b130f', .6, .45); iron = mat('#4a3c38', 1, .34)
    if mode == 'nightmare':                               # a ring of tongues of iron and gold round it
        for i in range(12):
            a = i * math.pi / 6; slab(turn(curve([(-.15, .9), (-.07, 1.1), (.05, 1.25), (.03, 1.08), (.17, .9)], 6), a), -.06, .12, rim if i % 2 == 0 else iron, .025)
    if mode == 'elite':                                   # eight points
        for i in range(8):
            a = i * math.pi / 4; slab(turn([(-.16, .9), (0, 1.23), (.16, .9)], a), -.04, .1, rim, .025); ball(*turn([(0, 1.17)], a)[0], .08, .05, mat('#b36cff', .6, .08, 1.))
    lathe([(0, .02), (.78, .02), (.8, .03)], face)        # the enamel
    lathe([(.76, .02), (.79, .14), (.83, .17), (.87, .14), (.89, .09), (.94, .13), (.985, .1), (1.0, .02), (.99, -.12), (.0, -.12)], rim)
    lathe([(.74, .025), (.755, .06), (.775, .025)], dark)
    if mode == 'reinforced':
        for i in range(8): ball(*turn([(0, 1.0)], i * math.pi / 4 + math.pi / 8)[0], .06, .095, rim)
    if mode == 'normal': slab(scale(SHIELD, 1.06), .02, .09, dark); slab(SHIELD, .06, .1, sym, .045); slab(scale(SHIELD, .68), .12, .08, face, .02); slab([(-.045, -.34), (-.045, .34), (.045, .34), (.045, -.34)], .18, .06, sym, .02)
    if mode == 'reinforced':
        for a in (math.pi / 4.4, -math.pi / 4.4):
            z = .06 if a > 0 else .085
            for part, m in ((BLADE, sym), (GUARD, rim), (GRIP, iron)): slab(turn(part, a), z, .08, m, .022)
            ball(*turn([(0, -.54)], a)[0], .17 if a > 0 else .2, .07, rim)
        slab(scale(SHIELD, .56, -.02), .12, .1, dark); slab(scale(SHIELD, .48, -.02), .16, .1, sym, .035); slab(scale(SHIELD, .3, -.02), .22, .08, face, .02)
    if mode == 'elite':
        slab(scale(CROWN, 1.1, .05), .02, .08, dark); slab(scale(CROWN, 1.0, .06), .06, .11, sym, .04); slab([(-.52, -.36), (-.52, -.2), (.52, -.2), (.52, -.36)], .09, .12, sym, .04)
        for x, y in ((-.58, .42), (0, .6), (.58, .42)): ball(x, y, .15, .095, sym)
        for x, r, c in ((-.3, .065, '#4fd0ff'), (0, .09, '#ff4d8a'), (.3, .065, '#4fd0ff')): ball(x, -.26, .22, r, mat(c, .5, .08, 1.), .7)
        ball(0, .08, .18, .09, mat('#b36cff', .5, .08, 1.), .7)
    if mode == 'nightmare':
        slab(scale(curve(FLAME), 1.13, .0), .02, .08, dark); slab(curve(FLAME), .06, .12, sym, .045); slab(curve(CORE), .15, .07, mat('#fff0a8', .7, .2), .03)
for mode in LOOK:
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; build(mode)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.6; c = bpy.data.objects.new('c', cam); sc.collection.objects.link(c); c.location = (0, -1.05, 6); c.rotation_euler = (math.atan2(1.05, 6), 0, 0); sc.camera = c
    for energy, d, col in ((3.4, (-.55, .65, .75), (1, .95, .86)), (1.1, (.8, -.2, .6), (.75, .85, 1)), (1.6, (.1, -.9, .45), (1, .9, .8))):
        l = bpy.data.lights.new('s', 'SUN'); l.energy = energy; l.color = col; l.angle = .35; o = bpy.data.objects.new('s', l); sc.collection.objects.link(o); o.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; nt = wd.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); ns = nt.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 2.2; ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = .35; ramp.color_ramp.elements[0].color = (.08, .07, .08, 1); ramp.color_ramp.elements[1].position = .68; ramp.color_ramp.elements[1].color = (1.5, 1.4, 1.3, 1)
    nt.links.new(tc.outputs['Generated'], ns.inputs['Vector']); nt.links.new(ns.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.use_denoising = True; r.film_transparent = True; r.resolution_x = r.resolution_y = 480; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'; r.filepath = os.path.join(W, mode + '.png'); bpy.ops.render.render(write_still=True)
from PIL import Image, ImageEnhance, ImageFilter
for mode in LOOK:
    im = Image.open(os.path.join(W, mode + '.png')).resize((240, 240), Image.LANCZOS); im.save(f'{OUT}/crest_{mode}.webp', quality=92, method=6)
    a = im.getchannel('A'); g = ImageEnhance.Contrast(im.convert('L')).enhance(.75); g = ImageEnhance.Brightness(g).enhance(.8); off = Image.merge('RGBA', (g.point(lambda v: int(v * 1.08)), g, g.point(lambda v: int(v * .92)), a)); off.save(f'{OUT}/crest_{mode}_off.webp', quality=88, method=6)
