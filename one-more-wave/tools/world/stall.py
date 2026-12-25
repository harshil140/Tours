"""The merchant's stall for the shop button. usage: python tools/world/stall.py <work dir> -> src/ui-art/btn-shop.webp (the stall in front of the round wooden button)"""
import bpy, sys, os, math
from mathutils import Vector
from PIL import Image, ImageFilter
WORK = sys.argv[1]; UI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'ui-art')
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def mat(n, col, rough=.6, metal=0, glow=0, grain=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if glow: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = glow
    if grain:
        c = t.nodes.new('ShaderNodeTexCoord'); p = t.nodes.new('ShaderNodeMapping'); p.inputs['Scale'].default_value = (3, 14, 14); w = t.nodes.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 3; r = t.nodes.new('ShaderNodeMix'); r.data_type = 'RGBA'; r.inputs[6].default_value = (*[v * .35 for v in col], 1); r.inputs[7].default_value = (*[min(1, v * 1.7) for v in col], 1)
        t.links.new(c.outputs['Object'], p.inputs[0]); t.links.new(p.outputs[0], w.inputs['Vector']); t.links.new(w.outputs[0], r.inputs[0]); t.links.new(r.outputs[2], b.inputs['Base Color'])
    return m
wood, dark, red, cream = mat('w', (.27, .12, .045), .5, grain=1), mat('d', (.12, .05, .02), .5, grain=1), mat('r', (.3, .012, .014), .8), mat('c', (.56, .4, .22), .8)
gold, gem, gem2, gem3, lamp = mat('g', (1, .62, .14), .25, 1), mat('ge', (.8, .02, .06), .08, 0, .5), mat('g2', (.05, .3, .95), .08, 0, .5), mat('g3', (.35, .05, .8), .08, 0, .6), mat('l', (1, .55, .16), .4, 0, 7)
def box(p, s, m, rot=(0, 0, 0), bev=.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p, rotation=rot); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False); q = o.modifiers.new('b', 'BEVEL'); q.width = bev; q.segments = 3; o.data.materials.append(m); return o
for i in range(5): box((-.4 + i * .2, 0, .2), (.19, .42, .4), wood if i % 2 else dark)
box((0, -.02, .43), (1.16, .54, .06), wood); box((0, -.215, .36), (1.06, .03, .05), gold)
for x in (-.5, .5): box((x, .2, .75), (.06, .06, .7), dark); box((x, -.2, .72), (.05, .05, .6), dark)
n = 8                                                     # a striped awning with a scalloped edge
for i in range(n):
    v, f = [], []; x0, x1 = -.66 + i * 1.32 / n, -.66 + (i + 1) * 1.32 / n; K, J = 8, 7
    for j in range(J + 1):
        t = j / J; y = .3 - .78 * t; z = 1.3 - .3 * t - .07 * math.sin(t * math.pi)
        for k in range(K + 1): u = k / K; v.append((x0 + (x1 - x0) * u, y, z + .025 * math.sin(u * math.pi)))
    for d in range(1, 5):
        for k in range(K + 1): u = k / K; v.append((x0 + (x1 - x0) * u, -.48 - .012 * d, 1.0 - .04 * d * math.sqrt(max(0, 1 - (2 * u - 1) ** 2)) - .012 * d + .025 * math.sin(u * math.pi)))
    for j in range(J + 4): f += [(j * (K + 1) + k, j * (K + 1) + k + 1, (j + 1) * (K + 1) + k + 1, (j + 1) * (K + 1) + k) for k in range(K)]
    d = bpy.data.meshes.new('a'); d.from_pydata(v, [], f); d.materials.append(cream if i % 2 else red); [setattr(p, 'use_smooth', True) for p in d.polygons]; o = bpy.data.objects.new('a', d); sc.collection.objects.link(o); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .015
for x, m, r in ((-.3, gem, .1), (.02, gem2, .12), (.33, gem3, .095)):   # what is for sale
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=r, radius2=r * .55, depth=r * .7, location=(x, -.1, .46 + r * 1.45)); bpy.context.object.data.materials.append(m)
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0, radius2=r, depth=r * 1.1, location=(x, -.1, .46 + r * .55)); bpy.context.object.data.materials.append(m)
for i in range(9): bpy.ops.mesh.primitive_cylinder_add(radius=.045, depth=.018, location=(-.14 + (i % 3) * .16 + (i // 3) * .02, -.25 + (i // 3) * .015, .47 + (i // 3) * .018), rotation=(.05 * i, 0, i)); bpy.context.object.data.materials.append(gold)
for x in (-.58, .58): bpy.ops.mesh.primitive_uv_sphere_add(radius=.055, location=(x, -.42, .8)); bpy.context.object.data.materials.append(lamp); box((x, -.42, .87), (.07, .07, .025), dark); l = bpy.data.lights.new('p', 'POINT'); l.energy = 5; l.color = (1, .6, .25); o = bpy.data.objects.new('p', l); o.location = (x * .8, -.5, .78); sc.collection.objects.link(o)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.62; v = Vector((.1, -1, .36)).normalized(); cam.location = v * 6 + Vector((0, 0, .72)); cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
for d, e, c in (((.6, .8, -1), 4.5, (1, .9, .74)), ((-.8, .5, -.3), 1.4, (.6, .7, 1))): l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = c; l.angle = .08; o = bpy.data.objects.new('s', l); o.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.8, .75, .7, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .5; sc.world = w
sc.render.engine = 'CYCLES'; sc.cycles.samples = 90; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 420; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = os.path.join(WORK, 'stall.png'); bpy.ops.render.render(write_still=True)
st = Image.open(sc.render.filepath).convert('RGBA'); st = st.crop(st.getchannel('A').getbbox()); back = Image.open(os.path.join(UI, 'round-blank.webp')).convert('RGBA').resize((220, 220), Image.LANCZOS); k = 196 / st.width; st = st.resize((196, round(st.height * k)), Image.LANCZOS)
H = 236; out = Image.new('RGBA', (220, H)); out.paste(back, (0, H - 220), back); sh = Image.new('RGBA', out.size); sh.paste((0, 0, 0, 150), (12, 26), st.getchannel('A')); out = Image.alpha_composite(out, sh.filter(ImageFilter.GaussianBlur(6))); out.alpha_composite(st, (12, 16)); out.save(os.path.join(UI, 'btn-shop.webp'), quality=88, method=6); print(out.size)
