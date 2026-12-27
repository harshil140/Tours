"""Mortar tubes, seen from the same height as the painted towers. usage: python tools/make_tubes.py <out folder>
   short pots: plain iron, banded iron, dark steel with brass; tools/make_tubes.py writes PNGs, the last lines pack them as src/painted/tube_1..4.webp"""
import bpy, sys, math, os
from mathutils import Vector
out = sys.argv[-1]; os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.use_denoising = False
sc.render.film_transparent = True; sc.render.resolution_x = 288; sc.render.resolution_y = 384; sc.view_settings.view_transform = 'Standard'
def metal(name, col, rough, met=1, bump=.25):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = met; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 7; n.inputs['Detail'].default_value = 8
    r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .72
    r.color_ramp.elements[0].color = [c * .55 for c in col] + [1]; r.color_ramp.elements[1].color = list(col) + [1]
    q = t.nodes.new('ShaderNodeMapRange'); q.inputs['To Min'].default_value = rough - .1; q.inputs['To Max'].default_value = rough + .2
    u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .04
    t.links.new(n.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color']); t.links.new(n.outputs['Fac'], q.inputs[0]); t.links.new(q.outputs[0], b.inputs['Roughness']); t.links.new(n.outputs['Fac'], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal']); return m
IRON = metal('iron', (.105, .105, .112), .5); STEEL = metal('steel', (.075, .074, .080), .42); BRASS = metal('brass', (.50, .28, .09), .34); GOLD = metal('gold', (.78, .44, .10), .3, 1, .12); RICH = metal('rich', (.40, .19, .045), .34, 1, .12); BAND = metal('band', (.20, .185, .17), .5); BORE = metal('bore', (.002, .0016, .0016), .9, 0)
BORE.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .1
def turn(profile, mat, n=96):
    """a turned piece: profile is (radius, height) from the foot up"""
    v = [(r * math.cos(a), r * math.sin(a), z) for r, z in profile for a in (i * 2 * math.pi / n for i in range(n))]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(profile) - 1) for i in range(n)]
    m = bpy.data.meshes.new('t'); m.from_pydata(v, [], f); m.validate(); [setattr(p, 'use_smooth', True) for p in m.polygons]; m.materials.append(mat); o = bpy.data.objects.new('t', m); sc.collection.objects.link(o)
    e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = math.radians(38); return o
def ring(r, z, h, mat, out=.05): turn([(r - .02, z), (r + out, z + h * .15), (r + out, z + h * .85), (r - .02, z + h)], mat)
def rivets(r, z, n, mat, s=.035):
    for i in range(n):
        a = i * 2 * math.pi / n + .2; bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=s, location=(r * math.cos(a), r * math.sin(a), z)); bpy.context.object.data.materials.append(mat); bpy.ops.object.shade_smooth()
def tube(k):
    """mostly a hole: the pot is sunk into the roof, an iron collar round it and only a short length above"""
    body = [None, IRON, IRON, STEEL, RICH][k]; trim = BAND; H = .4
    turn([(.5, 0), (.72, 0), (.74, .02), (.74, .05), (.70, .085), (.52, .085)], BAND if k == 2 else GOLD if k == 4 else body)          # collar, bolted to the stones
    rivets(.655, .09, 10, STEEL if k == 4 else GOLD if k > 1 else BAND, .034)
    turn([(.53, .06), (.53, H - .16)], body)
    turn([(.52, H - .18), (.6, H - .15), (.635, H - .08), (.62, H - .015), (.585, H), (.51, H), (.48, H - .03), (.475, H - .12)], GOLD)   # thick golden lip (the player's wish)
    ring(.61, H - .11, .035, STEEL if k == 4 else body, .036)          # a dark groove, so that the gold reads as a rim and not as a lump
    if k == 3: ring(.715, .0, .06, GOLD, .035)
    turn([(.476, H - .11), (.47, -.15), (0, -.15)], BORE)   # no deeper, or it would show below the collar
# the light of the painted towers: warm from the upper left, cool sky all round
def lamp(x, y, z, e, s, c):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = s; l.color = c; o = bpy.data.objects.new('l', l); o.location = (x, y, z); o.rotation_euler = (-Vector((x, y, z - .7))).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .7, .85, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .5
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.2; co = bpy.data.objects.new('c', cam); up = math.radians(33); co.location = (0, -8 * math.cos(up), .7 + 8 * math.sin(up)); co.rotation_euler = (math.pi / 2 - up, 0, 0); sc.collection.objects.link(co); sc.camera = co
for k in (1, 2, 3, 4):   # the fourth, all gold, is the Golden Cannon's
    for o in list(sc.objects):
        if o.type in ('MESH', 'LIGHT'): bpy.data.objects.remove(o)
    lamp(-3.2, -2.6, 4.2, 520, 1.1, (1, .93, .82)); lamp(3, -3, 1.5, 60, 2, (.75, .85, 1)); tube(k); sc.render.filepath = os.path.join(out, f't{k}.png'); bpy.ops.render.render(write_still=True)
# one size and one foot for all three, so that the game can swap them
from PIL import Image
for k in (1, 2, 3, 4):   # the second and third stand on dark towers and must not melt into them
    im = Image.open(os.path.join(out, f't{k}.png')).crop((12, 164, 276, 372)).resize((132, 104), Image.LANCZOS); a = im.getchannel('A'); g = [1, 1.25, 1.2, 1.1][k - 1]
    im = im.convert('RGB').point(lambda v: round(255 * (v / 255) ** (1 / g))); im.putalpha(a); im.save(os.path.join(out, f'tube_{k}.webp'), quality=92, method=6)
