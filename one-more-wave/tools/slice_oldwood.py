"""Cuts the user's weathered-wood interface sheets (flat magenta behind) into src/ui-art.
   usage: python -I tools/slice_oldwood.py <folder with old_*.png> <out folder>"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
IN, OUT = sys.argv[1:3]
def load(name): return np.array(Image.open(f'{IN}/{name}.png').convert('RGB')).astype(float)
# the drawing tool leaves a faint white star at one spot on every sheet; the card sheet shows it on bare magenta, which gives its exact strength
ST = (slice(1730, 1880), slice(1730, 1880)); star = np.clip((nd.gaussian_filter(load('old_cards')[ST][..., 1], .7) - 12) / 243, 0, .9)[..., None]
def unstar(p): p[ST] = np.clip((p[ST] - star * 255) / (1 - star), 0, 255); return p
def key(name):
    p = unstar(load(name)); m = np.minimum(p[..., 0], p[..., 2]) - p[..., 1]
    lab, n = nd.label(m > 95); good = np.zeros(n + 1, bool); good[np.unique(lab[(m > 200) | ((m > 118) & (np.abs(p[..., 0] - p[..., 2]) < 46))])] = True; good[0] = False; bg = good[lab]      # violet stones never reach 200
    near = nd.binary_dilation(bg, iterations=5); a = np.where(near, 1 - np.clip((m - 6) / 215, 0, 1), 1.); a[nd.binary_erosion(bg, iterations=2)] = 0; a = np.clip((a - .12) / .8, 0, 1)
    c = (p - (1 - a[..., None]) * np.array([252, 3, 252])) / np.maximum(a, .08)[..., None]; c = np.where(near[..., None], c, p)
    lim = np.maximum(c[..., 1] * 1.12, c[..., 1] + 8); 
    for j in (0, 2):                                    # no pink rim: red and blue may not both rise over green next to the background
        over = near & (np.minimum(c[..., 0], c[..., 2]) > lim); c[..., j] = np.where(over, lim, c[..., j])
    return np.dstack([np.clip(c, 0, 255), a * 255])
def pieces(q, least=9000):                              # separate things on the sheet, top to bottom and left to right
    lab, n = nd.label(nd.binary_dilation(q[..., 3] > 40, iterations=9)); out = [(s, int((lab[s] == i + 1).sum())) for i, s in enumerate(nd.find_objects(lab))]; return [s for s, k in out if k > least]
def cut(q, s, pad=2):
    y, x = s; r = q[max(0, y.start - pad):y.stop + pad, max(0, x.start - pad):x.stop + pad]; ys, xs = np.nonzero(r[..., 3] > 30); return r[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def save(a, name, w=None, h=None, q=90):
    pre = a.copy(); pre[..., :3] *= pre[..., 3:] / 255; W, H = a.shape[1], a.shape[0]
    if w: H = round(H * w / W); W = w
    elif h: W = round(W * h / H); H = h
    r = np.stack([np.array(Image.fromarray(pre[..., k].astype('f4')).resize((W, H), 3)) for k in range(4)], -1); al = np.clip(r[..., 3:], 0, 255); r[..., :3] = np.clip(r[..., :3] * 255 / np.maximum(al, 1), 0, 255)
    Image.fromarray(np.dstack([r[..., :3], al]).clip(0, 255).astype('u1'), 'RGBA').save(f'{OUT}/{name}.webp', quality=q, method=6); print(name, W, H)
def plain(a, name, w, k, warm=(1.05, .97, .92), q=86):       # wood without a hole: darker, so that text can stand on it
    h = round(a.shape[0] * w / a.shape[1]); a = np.stack([np.array(Image.fromarray(a[..., j].astype('f4')).resize((w, h), 3)) for j in range(3)], -1); l = a.mean(-1, keepdims=True); a = (l + (a - l) * 1.25) * k * np.array(warm)
    Image.fromarray(np.clip(a, 0, 255).astype('u1')).save(f'{OUT}/{name}.webp', quality=q, method=6); print(name, w, h)
if __name__ == '__main__':
    q = key('old_buttons'); P = sorted(pieces(q), key=lambda s: s[0].start); print(len(P))
    for s, n in zip(P, ('gold', 'green', 'red', 'steel', 'wood')): save(cut(q, s), 'btn-' + n, w=760)
    q = key('old_beams'); P = sorted(pieces(q), key=lambda s: s[0].start); print(len(P), [(s[0].start, s[0].stop, s[1].start, s[1].stop) for s in P])
    for s, n in zip(P, ('top', 'foot', 'sign')):
        a = cut(q, s)
        if n == 'sign': a = a[int(a.shape[0] * .485):]; a[:6, :, 3] *= np.linspace(0, 1, 6)[:, None]      # the plank without its ropes
        save(a, 'beam-' + n, w=1000)
    q = key('old_rounds')
    for i, n in enumerate(('blank', 'play', 'pause', 'fast', 'look', 'back', 'close', 'cog', 'book')): y, x = i // 3 * 683, i % 3 * 683; save(cut(q, (slice(max(2, y), y + 681), slice(max(2, x), x + 681))), 'round-' + n, w=190)
    q = key('old_emblems')
    for i, n in enumerate(('towers', 'shop', 'items', 'relics')): y, x = i // 2 * 1024, i % 2 * 1024; save(cut(q, (slice(y + 2, y + 1022), slice(x + 2, x + 1022))), 'btn-' + n, w=300)
    q = key('old_frame'); save(cut(q, max(pieces(q), key=lambda s: s[0].stop - s[0].start)), 'panel', w=1000)
    q = key('old_cards'); P = sorted(pieces(q, 40000), key=lambda s: s[1].start); print(len(P))
    for s, n in zip(P, ('common', 'rare', 'epic', 'legendary')): save(cut(q, s), 'card-' + n, w=420)
    q = key('old_growth')
    for i, n in enumerate(('tl', 'tr', 'bl', 'br', 'moss', 'daisymoss', 'ivy', 'threads', 'daisy', 'blue', 'yellow', 'fern', 'cushion', 'lichen', 'sprig', 'mushroom')):
        y, x = i // 4 * 512, i % 4 * 512; a = cut(q, (slice(y + 2, y + 510), slice(x + 2, x + 510)))
        if n in ('tl', 'tr', 'bl', 'br', 'moss', 'ivy', 'threads', 'fern', 'cushion', 'sprig'): a[..., 2] = np.minimum(a[..., 2], a[..., 1] * .95); a[..., 0] = np.minimum(a[..., 0], a[..., 1] * 1.25)      # nothing pink in a green plant
        save(a, 'g-' + n, w=260 if i > 3 else 300)
    w = unstar(load('old_wood')); plain(w, 'wood', 900, .60); a = w[862:1196]; plain(np.concatenate([a, a[::-1]]), 'burl', 1100, .66)
