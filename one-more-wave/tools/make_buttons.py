"""The buttons of Meteor and Golden Guard, a picture on a soft round glow like the other heroes' buttons:
python3 tools/make_buttons.py catapult_strike_sheet.png attack_knight.png   (the player's sheets, 2048 x 1024)"""
import sys
import numpy as np
from PIL import Image
N, SIZE = 768, 256
def button(name, sheet, box, col, fit, soft):
    im = Image.open(sheet).convert('RGBA').crop(box); w = int(N * fit); im = im.resize((w, int(w * im.height / im.width)), Image.LANCZOS)
    y, x = np.mgrid[0:N, 0:N]; d = np.hypot(x - N / 2, y - N / 2) / (N / 2)
    g = np.zeros((N, N, 4)); g[..., :3] = col; g[..., 3] = 235 * np.clip((1 - d) / .55, 0, 1) ** .9
    out = Image.fromarray(g.astype('uint8'), 'RGBA'); out.alpha_composite(im, ((N - im.width) // 2, max(0, (N - im.height) // 2)))
    q = np.asarray(out).astype(float).copy(); q[..., 3] *= np.clip((1.0 - d) / soft, 0, 1)
    Image.fromarray(q.astype('uint8'), 'RGBA').resize((SIZE, SIZE), Image.LANCZOS).save(f'src/painted/i_{name}.webp', quality=95, method=6)
if __name__ == '__main__':
    button('meteor', sys.argv[1], (590, 105, 960, 400), (158, 62, 14), .96, .06)
    button('goldenguard', sys.argv[2], (125, 25, 435, 335), (150, 104, 22), 1, .1)
