"""python3 -I tools/slice_ui.py <folder holding the ui pack>
Cuts the painted interface kit into src/ui-art (used by style.css as var(--ui-<name>)) and src/painted (logo and end scenes)."""
import os, sys
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(H, '..', 'src', 'ui-art'); P = os.path.join(H, '..', 'src', 'painted'); src = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
op = lambda n: Image.open(os.path.join(src, n + '.png'))
def trim(im): return im.crop(im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
def save(im, n, h=None, w=None, d=OUT, q=86):
    k = h / im.height if h else w / im.width if w else 1
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); im.save(os.path.join(d, n + '.webp'), quality=q, method=6, alpha_quality=92); print(n, im.size)
a = op('buttons').convert('RGBA')
for i, n in enumerate(['gold', 'gold-on', 'steel', 'steel-on', 'red', 'red-on', 'green']): save(trim(a.crop((i % 2 * 1024, i // 2 * 256, i % 2 * 1024 + 1024, i // 2 * 256 + 256))), 'btn-' + n, h=120)
a = op('round_buttons').convert('RGBA')
for i, n in enumerate(['play', 'pause', 'fast', 'cog', 'look', 'back', 'close', 'blank']): save(trim(a.crop((i % 4 * 512, i // 4 * 512, i % 4 * 512 + 512, i // 4 * 512 + 512))), 'round-' + n, h=128)
a = trim(op('panel').convert('RGBA')); w = a.width; f = a.copy(); px = f.load(); band = int(w * .096)
for y in range(f.height): # only the frame and its corner pieces; the boards inside are a separate picture
    for x in range(w):
        u, v = min(x, w - 1 - x), min(y, f.height - 1 - y)
        if u > band and v > band and u + v > w * .222: px[x, y] = (0, 0, 0, 0)
save(f, 'panel', h=460)
save(a.crop((int(w * .12), int(w * .12), int(w * .88), int(w * .88))).convert('RGB'), 'wood', w=560, q=78)
b = op('topbar').convert('RGB'); save(b.crop((int(b.width * .1214), 0, int(b.width * .8667), b.height)), 'beam', h=104, q=82); save(trim(op('ribbon').convert('RGBA')), 'ribbon', h=130)
a = op('cards').convert('RGBA'); x = [21, 512, 1024, 1536, 2048]
for i, n in enumerate(['common', 'rare', 'epic', 'legendary']):
    c = trim(a.crop((i * 512, 0, i * 512 + 512, 1024))); W, Hh = c.size
    # the crossbar carries the rarity label, so it is cut out on its own and the frame closes up behind it
    mid = [(.478, .59), (.478, .59), (.475, .595), (.47, .60)][i]; bar = c.crop((0, int(Hh * mid[0]), W, int(Hh * mid[1])))
    frame = Image.new('RGBA', (W, Hh - bar.height)); frame.paste(c.crop((0, 0, W, int(Hh * mid[0]))), (0, 0)); frame.paste(c.crop((0, int(Hh * mid[1]), W, Hh)), (0, int(Hh * mid[0])))
    e = int(W * .13); frame.paste((0, 0, 0, 0), (e, int(e * 1.1), W - e, frame.height - e)); save(frame, 'card-' + n, w=300); save(bar.crop((0, int(bar.height * .12), W, int(bar.height * [.92, .94, .94, .88][i]))), 'bar-' + n, w=300)
    if i == 0: save(c.crop((int(W * .16), int(Hh * .64), int(W * .84), int(Hh * .88))).convert('RGB'), 'parchment', w=300, q=80)
save(trim(op('logo').convert('RGBA')), 'logo', w=1000, d=P); save(op('victory').convert('RGB'), 'end_win', w=2048, d=P, q=82); save(op('defeat').convert('RGB'), 'end_loss', w=1400, d=P, q=80)
