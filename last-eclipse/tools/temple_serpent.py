"""The Jade Serpent, seen from the side, facing right: head, body link, fin link, tail. python tools/temple_serpent.py  -> src/art/temple_serpent.webp + src/temple_serpent.json. Needs what cast.py needs."""
import os, sys, math, json
SP_DIR = os.path.dirname(os.path.abspath(__file__)); _me = os.path.join(SP_DIR, 'cast.py'); sys.argv = sys.argv[:1]; __file__ = _me
exec(compile(open(_me).read().split("\nif __name__ == '__main__':")[0], 'cast.py', 'exec'))
def J(hex_): return M(hex_, .25, .7, 6, 'cap')          # polished stone, lit from within a little
JADE, DEEP, PALE_, FIN = '#3fbf95', '#1f7f6a', '#b8f0d8', '#5fd0c0'
def petal(c, L, w, ry, rz, m): R = rot(0, ry, rz); ball(tuple(np.array(c) + R @ np.array([-L * .8, 0, 0])), (L, .035, w), m, R)
def curve(pts, r0, r1, m):      # a smooth bend through the given points
    P = np.array(pts, float)
    for _ in range(3): P = np.concatenate([P[:1], np.stack([P[:-1] * .75 + P[1:] * .25, P[:-1] * .25 + P[1:] * .75], 1).reshape(-1, 3), P[-1:]])
    line([tuple(q) for q in P], r0, r1, m)
def head():
    ball((0, 0, 0), (.5, .36, .34), J(JADE)); ball((.38, 0, -.04), (.34, .26, .2), J(JADE)); ball((.62, 0, -.03), (.17, .2, .14), J(JADE)); ball((.3, 0, -.22), (.38, .24, .11), J(PALE_))
    for s in (-1, 1):
        ball((.22, s * .29, .13), (.085, .06, .075), M('#0e2a2a', .2, .8)); ball((.25, s * .345, .155), .022, G('#e8fff4', 1.2)); ball((.2, s * .25, .24), (.17, .1, .06), J(DEEP), rot(0, .18))
        curve([(.0, s * .18, .28), (-.24, s * .24, .52), (-.52, s * .28, .6), (-.7, s * .3, .54)], .085, .03, J(PALE_)); line([(-.24, s * .24, .52), (-.3, s * .26, .74)], .055, .025, J(PALE_))
        curve([(.66, s * .15, -.06), (.8, s * .3, -.2), (.66, s * .42, -.34), (.46, s * .46, -.36)], .045, .022, J(PALE_)); ball((.73, s * .08, .04), .032, M('#0e2a2a', .5, .3))
        for i, (z, ry) in enumerate(((.24, .45), (.06, .05), (-.14, -.4))): petal((-.22, s * .32, z), .3 - .03 * i, .1, ry, -s * .25, J(FIN))
    for i in range(3): petal((-.02 - .2 * i, 0, .34 - .05 * i), .2, .085, .75, 0, J(FIN))
def body(): ball((0, 0, 0), (.42, .33, .32), J(JADE)); ball((0, 0, -.14), (.4, .28, .2), J(PALE_)); [ball((x, s * .3, z), (.1, .045, .075), J(JADE)) for s in (-1, 1) for x, z in ((.18, .1), (.0, .12), (-.18, .1), (.09, -.01), (-.09, -.01), (-.27, -.01), (.27, -.01))]; petal((.06, 0, .32), .17, .09, .6, 0, J(FIN))
def fin(): body(); [petal((.1, s * .3, -.08), .36, .13, -.45, -s * .2, J(FIN)) for s in (-1, 1)]; petal((.14, 0, .36), .3, .13, .65, 0, J(FIN))
def tail():
    ball((.16, 0, 0), (.34, .2, .2), J(JADE))
    for ry, L, w in ((.62, .42, .12), (.2, .52, .13), (-.22, .5, .12), (-.62, .38, .1)): petal((-.02, 0, 0), L, w, ry, 0, J(FIN))
PPT, out, pos, imgs = 150, {}, {}, []
for name, fn in (('head', head), ('body', body), ('fin', fin), ('tail', tail)):
    bpy.data.batch_remove(list(COL.objects)); fn()
    def sun(e, col, d, ang): s = bpy.data.lights.new('sun', 'SUN'); s.energy = e; s.angle = math.radians(ang); s.color = col; o = bpy.data.objects.new('sun', s); COL.objects.link(o); o.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
    sun(2.8, (.9, 1, .95), (-.4, -1, 1.2), 6); sun(2.6, (.45, .8, 1), (.8, .6, -.2), 8); wl_.node_tree.nodes['Background'].inputs[1].default_value = .55
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 2.4; co = bpy.data.objects.new('cam', cam); COL.objects.link(co); sc.camera = co; co.rotation_euler = (math.pi / 2 - .22, 0, 0); co.location = (0, -10 * math.cos(.22), 10 * math.sin(.22))
    r = sc.render; r.resolution_x = r.resolution_y = round(2.4 * PPT); r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = 24; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 4; r.threads_mode = 'FIXED'; r.threads = 4; r.film_transparent = True
    sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = os.path.join(WORK_, 's_' + name + '.png'); bpy.ops.render.render(write_still=True)
    im = Image.open(r.filepath).convert('RGBA'); b = im.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox(); imgs.append((name, im.crop(b), r.resolution_x / 2 - b[0], r.resolution_y / 2 - b[1]))
x = 2; sheet_ = Image.new('RGBA', (2048, max(q.height for _, q, _, _ in imgs) + 8))
for name, q, ax, ay in imgs: sheet_.paste(q, (x, 2)); pos[name] = [x, 2, q.width, q.height, round(ax, 1), round(ay, 1), PPT]; x += q.width + 4
sheet_.save(os.path.join(SP_DIR, '..', 'src', 'art', 'temple_serpent.webp'), quality=92, method=5, alpha_quality=95); json.dump(pos, open(os.path.join(SP_DIR, '..', 'src', 'temple_serpent.json'), 'w'), separators=(',', ':')); print('serpent', sheet_.size, x)
