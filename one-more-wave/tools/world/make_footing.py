"""What grows or drifts against the foot of a tower, one strip of three per land: python -I tools/world/make_footing.py <pieces from cut_details.py> <src/painted>"""
import sys, numpy as np
from PIL import Image, ImageFilter
P, O = sys.argv[1:3]; U = 8; W, H = 64 * U, 26 * U      # 8 pixels per art unit; the tower's middle is at x = 32, its lowest edge at y = 20
def piece(n, w, flip): m = Image.open(f'{P}/{n}.png'); m = m.resize((round(w * U), round(w * U * m.height / m.width)), Image.LANCZOS); return m.transpose(Image.FLIP_LEFT_RIGHT) if flip else m
def bank(m):      # a drift whose lower edge melts into the snow
    a = np.asarray(m).astype('f4').copy(); h = len(a); g = a[..., :3].mean(-1, keepdims=True); a[..., :3] = np.minimum(255, (a[..., :3] * .35 + g * .65) * 1.05); a[..., 3] *= np.clip((1 - np.arange(h) / h) / .55, 0, 1)[:, None] ** .8; return Image.fromarray(a.clip(0, 255).astype('u1'))
def gold(m): a = np.asarray(m).astype('f4').copy(); a[..., 1] = np.minimum(a[..., 1] * 1.4, a[..., 0] * .8); return Image.fromarray(a.clip(0, 255).astype('u1'))
def strip(name, sets, fade, tone):
    out = Image.new('RGBA', (W * 3, H))
    for k, items in enumerate(sets):
        v = Image.new('RGBA', (W, H))
        for n, x, y, w in sorted(items, key=lambda i: i[2]): m = piece(n, w, (k + int(x)) % 2 == 1); m = gold(m) if 'leaves' in n else bank(m) if 'drifts' in n else m; v.alpha_composite(m, (max(0, round((32 + x) * U - m.width / 2)), max(0, round((20 + y) * U - m.height * fade))))
        out.paste(v, (W * k, 0))
    a = np.asarray(out).astype('f4').copy(); a[..., :3] *= tone; Image.fromarray(a.clip(0, 255).astype('u1')).save(f'{O}/{name}.webp', quality=86, method=6)
T = 'autumn_plants_'; L = 'autumn_leaves_'
strip('foot_citadel', [[(T + '8', -19.5, -4, 11.5), (T + '9', -14.6, -.6, 9.5), (L + '6', 13, 1.5, 11), (T + '10', 19.5, -4.6, 8.5), (T + '0', 16.4, -1.2, 6.5)],
                       [(T + '9', 19.5, -4, 11.5), (T + '8', 15, -.6, 9.5), (L + '0', -13, 1.2, 11), (T + '7', -20.4, -5, 8), (T + '2', -16.6, -1.6, 6.5)],
                       [(T + '4', -20, -4, 10), (T + '9', -14.6, -.8, 7.5), (T + '8', 19.4, -3.4, 11.5), (T + '14', 15.4, -.8, 5), (L + '6', 8, 2.6, 10)]], .92, (1.02, .95, .84))
Q = 'winter_drifts_'; N = 'winter_plants_'
strip('foot_gorge', [[(Q + '2', -17, -1.6, 13), (Q + '5', 16, -1.2, 13), (N + '0', -20, -4.5, 7.5), (N + '1', 12, 1.8, 6)],
                     [(Q + '5', -16.4, -1.2, 13), (Q + '2', 17, -1.8, 12), (N + '1', 20, -3.8, 8), (N + '14', -11, 1.9, 6)],
                     [(Q + '2', -17.4, -1.8, 12), (Q + '5', 15.6, -1, 14), (N + '12', -20.5, -3, 6), (N + '3', 20.2, -4, 7.5)]], .8, (1, 1, 1))
