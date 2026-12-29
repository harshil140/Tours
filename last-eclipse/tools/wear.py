"""Everything that is worn, and the six first weapons, from the player's paintings: python tools/wear.py <folder with the cut-out pictures: helm_sun.png ... amulet_moon.png, lantern.png ... flask.png>
   Gives src/art/i_<piece>_<family>.webp and the icons a_<weapon> in src/packs.json; in full size (VR_WORK) for tools/sela.py. Run it after tools/packs.py, which only knows the older pictures of these weapons."""
import os, sys, io, json, base64
from PIL import Image, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); SRC = sys.argv[1]; OUT = os.path.join(H, '..', 'src')
def fit(im, n): s = n / max(im.size); return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
def crisp(im): r, g, b, a = im.split(); return Image.merge('RGBA', (*Image.merge('RGB', (r, g, b)).filter(ImageFilter.UnsharpMask(1., 40, 2)).split(), a))
for k in ('helm', 'plate', 'glove', 'boot', 'ring', 'amulet'):
    for f in ('sun', 'frost', 'storm', 'moon'): crisp(fit(Image.open(os.path.join(SRC, '%s_%s.png' % (k, f))).convert('RGBA'), 256)).save(os.path.join(OUT, 'art', 'i_%s_%s.webp' % (k, f)), quality=90, method=6)
J = json.load(open(os.path.join(OUT, 'packs.json')))
for k in ('lantern', 'rod', 'crescent', 'maul', 'bow', 'flask'): im = Image.open(os.path.join(SRC, k + '.png')).convert('RGBA'); b = io.BytesIO(); crisp(fit(im, 230)).save(b, 'WEBP', quality=90, method=6); J['a_' + k] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode(); fit(im, 690).save(os.path.join(os.environ['VR_WORK'], 'arm_%s.png' % k))
json.dump(J, open(os.path.join(OUT, 'packs.json'), 'w')); print('24 pieces, 6 weapons')
