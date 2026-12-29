"""The painted hero (five views, h0 to h4: towards us, half right, right, half away, away) brought to life: python tools/sela.py <folder with the cut-out pictures> [sets | portrait]. Needs VR_WORK, as heroes.py.
   How she stands, strikes and holds every weapon is still written in heroes.py (`pose`, `holds`); here the painting is taken apart (legs, arms, body with head and cloak) and put into these poses."""
import os, sys, math
ARGV = sys.argv[1:]; sys.argv = ['x']; MINE2 = os.path.dirname(os.path.abspath(__file__)); _s = open(os.path.join(MINE2, 'heroes.py')).read().rsplit("\nif __name__ == '__main__':", 1)[0]; __file__ = os.path.join(MINE2, 'heroes.py'); exec(compile(_s, 'heroes.py', 'exec'))
from PIL import Image, ImageFilter, ImageDraw
SRC_, TALL, PPT = ARGV[0], 1.25, 146; sin, cos = math.sin, math.cos; SX, SY = 1.12, 1.27; flat0 = flat
def flat(v, r): x, y, z = flat0(v, r); return x * SX, y * SY, z      # the painted figure has a larger head and stands a little taller than the modelled one
FX = (.5, .54, .63, .527, .495)                                       # where the middle between the feet is, across the picture
SH = (((.27, .455), (.745, .455)), ((.30, .455), (.80, .45)), ((.585, .445), (.56, .45)), ((.70, .45), (.24, .45)), ((.79, .455), (.205, .455)))      # her right shoulder, her left one, in every view
ARMS_ = ([[(.0, .5), (.12, .47), (.24, .41), (.292, .43), (.29, .57), (.2, .62), (.16, .73), (0, .73)], [(1, .5), (.86, .47), (.76, .41), (.708, .43), (.71, .57), (.8, .62), (.84, .73), (1, .73)]], [[(.0, .54), (.13, .47), (.2, .42), (.30, .40), (.37, .455), (.315, .56), (.262, .6), (.245, .72), (.0, .73)], [(.765, .42), (.82, .42), (1, .57), (1, .73), (.86, .73), (.765, .59)]],
         [[(.475, .5), (.51, .42), (.6, .388), (.685, .43), (.69, .555), (.76, .6), (.76, .73), (.52, .73), (.475, .6)]], [[(.665, .43), (.70, .395), (.77, .42), (1, .56), (1, .73), (.80, .73), (.735, .61), (.665, .56)], [(0, .53), (.12, .53), (.12, .7), (0, .7)]], [[(0, .43), (.25, .40), (.25, .73), (0, .73)], [(1, .43), (.75, .40), (.75, .73), (1, .73)]])
LEGS_ = (((.27, .47), (.53, .75)), ((.27, .515), (.52, .81)), ((.46, .80),) * 2, ((.51, .81), (.26, .50)), ((.53, .75), (.25, .465)))      # her right leg, her left one: from, to
def parts(r):
    im = Image.open(os.path.join(SRC_, 'h%d.png' % r)).convert('RGBA'); a = np.asarray(im).astype(float) / 255; h, w = a.shape[:2]
    if r == 4: x0, x1 = int(.25 * w), int(.465 * w); y0 = int(.895 * h); q = a[y0:, x0:x1][:, ::-1].copy(); n = q.shape[1]; s = int(.53 * w); a[y0:, s:s + n] = q      # the maker's mark on one boot
    y, x = np.mgrid[:h, :w]; u, v = x / w, y / h; R, G_, B = a[..., 0], a[..., 1], a[..., 2]; red = (R > 1.9 * G_ + .02) & (R > 1.9 * B); red = red & ~((v > .5) & (R < .3)); lum = R * .3 + G_ * .6 + B * .1; al = a[..., 3]
    def poly(p): m = Image.new('L', (w, h)); ImageDraw.Draw(m).polygon([(px * w, py * h) for px, py in p], fill=255); return np.asarray(m) > 0
    arm = np.zeros((h, w), bool)
    for p in ARMS_[r]: arm |= poly(p)
    arm = arm & (~red if r != 2 else True) if r in (0, 1, 3, 4) else arm; arm = nd.binary_dilation(arm & (al > 0), iterations=3) & (~red | (r == 2))
    hem = (.765, .765, .765, .80, .80)[r]; leg = (v > hem) & ~red & ~((lum > .52) & (v < .81) & (R > .7)); leg = leg & (al > .02); body = a.copy(); hole = arm | leg
    # behind the arm: the cloak, or the tunic, drawn on from the nearest colour
    keep = (al > .9) & ~hole & ~nd.binary_dilation(hole, iterations=2); _, ix = nd.distance_transform_edt(~keep, return_indices=True); fill = np.dstack([nd.gaussian_filter(a[..., i][ix[0], ix[1]], 5) for i in range(3)]); body[..., 3] = np.where(hole, 0, al)
    cover = {0: [[(.285, .42), (.10, .79), (.29, .79)], [(.715, .42), (.90, .79), (.71, .79)]], 1: [[(.31, .42), (.06, .79), (.31, .79)]], 2: [ARMS_[2][0]], 3: [[(.665, .44), (.78, .47), (.80, .76), (.665, .76)]], 4: []}[r]; m = np.zeros((h, w), bool)
    for p in cover: m |= poly(p)
    m = m & arm; wide_ = nd.binary_dilation(m | hole, iterations=4) & (al > .02); body[..., :3] = np.where((wide_ | m | hole)[..., None], fill, body[..., :3]); body[..., 3] = np.where(m, 1, body[..., 3]); body[..., 3] = np.where(hole | m, nd.gaussian_filter(body[..., 3], .8), body[..., 3])
    out = []
    for x0, x1 in LEGS_[r]:
        g = a.copy(); in_ = (u > x0) & (u < x1); g[..., 3] = np.where(leg & in_, al, 0); top = int((hem + .035) * h); up_ = (v > .66) & (v <= hem + .035) & in_; line_ = g[top + 2] ; g[..., :3] = np.where(up_[..., None], line_[None] [..., :3] * .82, g[..., :3]); g[..., 3] = np.where(up_, line_[None][..., 3], g[..., 3]); out.append(g)
    return body, out, (w, h)
def pm(a): b = a.copy(); b[..., :3] *= b[..., 3:]; return b
P5 = [parts(r) for r in range(5)]; BODY = [pm(p[0]) for p in P5]; LEG = [[pm(g) for g in p[1]] for p in P5]; SIZE = [p[2] for p in P5]
# one arm, laid straight: from the shoulder (left) to the fist (right)
_f = np.asarray(Image.open(os.path.join(SRC_, 'h0.png')).convert('RGBA')).astype(float) / 255; _m = np.zeros(_f.shape[:2]); _w, _h = SIZE[0]; _q = Image.new('L', (_w, _h)); ImageDraw.Draw(_q).polygon([(x * _w, y * _h) for x, y in [(.0, .5), (.12, .46), (.24, .41), (.33, .43), (.30, .57), (.2, .62), (.17, .73), (0, .73)]], fill=255); _q = np.asarray(_q.filter(ImageFilter.GaussianBlur(1.5))) / 255.; _red = (_f[..., 0] > 2.6 * _f[..., 1]) & (_f[..., 0] > 2.4 * _f[..., 2]); _f[..., 3] *= _q * ~nd.binary_opening(_red, iterations=2); _f = pm(_f)
_A, _B = np.array([.262 * _w, .455 * _h]), np.array([.088 * _w, .66 * _h]); _L = np.hypot(*(_B - _A)); _d = (_B - _A) / _L; _n = np.array([-_d[1], _d[0]]); E0, E1, HW = 34, 52, 62
_t, _c = np.meshgrid(np.arange(-E0, _L + E1), np.arange(-HW, HW)); ARM = np.dstack([nd.map_coordinates(_f[..., i], [_A[1] + _t * _d[1] + _c * _n[1], _A[0] + _t * _d[0] + _c * _n[0]], order=1) for i in range(4)])
_k = np.clip((np.arange(ARM.shape[1]) - 2) / 26, 0, 1)[None, :, None]; _e = np.clip(1.25 - np.hypot(np.minimum(0, _t) / (E0 - 6), _c / 33), 0, .25) * 4; _e = np.where(_t < 26, _e, np.clip((54 - np.abs(_c)) / 5, 0, 1)); ARM = ARM * _e[..., None]
def samp(tex, y, x): return np.dstack([nd.map_coordinates(tex[..., i], [y, x], order=1, cval=0) for i in range(4)])
def over(dst, src): dst *= 1 - src[..., 3:]; dst += src
def frame(ppt, W_, H_): c = np.zeros((round(H_ * ppt), round(W_ * ppt), 4)); return c
def put_arm(c, ppt, ox, oy, S_, E_, H2, dark=1.):      # along a soft bend from the shoulder over the elbow to the hand
    k = ppt * TALL / 842.; S_, E_, H2 = [np.array(p, float) * ppt + [ox, oy] for p in (S_, E_, H2)]; t = np.linspace(0, 1, 46)[:, None]; C = (1 - t) ** 2 * S_ + 2 * t * (1 - t) * (E_ * 1.02 - (S_ + H2) * .01) + t ** 2 * H2; d0 = C[1] - C[0]; d1 = C[-1] - C[-3]; d0 /= max(1e-6, np.hypot(*d0)); d1 /= max(1e-6, np.hypot(*d1)); pre = [C[0] - d0 * E0 * k * f for f in np.linspace(1, .1, 6)]; post = [C[-1] + d1 * E1 * k * f for f in np.linspace(.08, 1, 9)]; Q = np.array([*pre, *C, *post]); ln = np.r_[0, np.cumsum(np.hypot(*np.diff(C, axis=0).T))] / k; Lc = max(ln[-1], 1e-3); GL = min(.46 * _L, .62 * Lc); u_ = np.where(ln > Lc - GL, _L - (Lc - ln) * (.46 * _L / GL), ln / max(1e-3, Lc - GL) * .54 * _L); U_ = np.r_[np.linspace(0, E0, 6, endpoint=False), E0 + u_, E0 + _L + np.linspace(.08, 1, 9) * E1]      # the glove keeps its length, the sleeve gives way
    x0, y0 = np.maximum(0, np.floor(Q.min(0) - HW * k - 2)).astype(int); x1, y1 = np.ceil(Q.max(0) + HW * k + 2).astype(int); x1, y1 = min(x1, c.shape[1]), min(y1, c.shape[0]); 
    if x1 <= x0 or y1 <= y0: return
    yy, xx = np.mgrid[y0:y1, x0:x1]; best = np.full(yy.shape, 1e9); uu = np.zeros(yy.shape); dd = np.zeros(yy.shape)
    for i in range(len(Q) - 1):
        a, b = Q[i], Q[i + 1]; e = b - a; L2 = max(1e-6, e @ e); s = ((xx - a[0]) * e[0] + (yy - a[1]) * e[1]) / L2; s = np.clip(s, 0, 1); px, py = xx - a[0] - s * e[0], yy - a[1] - s * e[1]; d = np.hypot(px, py); m = d < best; best = np.where(m, d, best); uu = np.where(m, U_[i] + s * (U_[i + 1] - U_[i]), uu); dd = np.where(m, np.sign(e[0] * py - e[1] * px) * d, dd)
    v = samp(TEX, (dd / k + HW) / TS, uu / TS); v[..., :3] *= dark; over(c[y0:y1, x0:x1], v)
def soft(a, s): return np.dstack([nd.gaussian_filter(a[..., i], s) for i in range(4)]) if s > .3 else a
def prep(ppt):             # the pictures at the size they are needed
    global BD, LG, TEX, TS, KS; KS = 842. / (ppt * TALL); s = max(0, KS * .42); BD = [soft(b, s) for b in BODY]; LG = [[soft(g, s) for g in l] for l in LEG]; TS = 1; TEX = soft(ARM, s)
def put_leg(c, ppt, ox, oy, r, i, dx, dy, dark=1.):      # the hip stays, the foot goes where it is led
    w, h = SIZE[r]; yy, xx = np.mgrid[:c.shape[0], :c.shape[1]]; X = (xx - ox) * KS; Y = (yy - oy) * KS + h * .985; hip = .70 * h; foot = .93 * h; ex, ey = dx * ppt * KS, dy * ppt * KS; span = foot - hip; t = np.clip((Y - hip) / (span + ey), 0, 1); Ys = np.where(Y < foot + ey, hip + t * span, Y - ey); Xs = X - ex * t + FX[r] * w; v = samp(LG[r][i], Ys, Xs) * (Y > hip)[..., None]; v[..., :3] *= dark; over(c, v)
def put_body(c, ppt, ox, oy, r, lean, a, flow, nod, tw):
    w, h = SIZE[r]; yy, xx = np.mgrid[:c.shape[0], :c.shape[1]]; X = (xx - ox) * KS; Y = (yy - oy) * KS; hip = -.29 * h; ca, sa = cos(lean), sin(lean); y_ = Y - hip; Xr = X * ca + y_ * sa; Yr = -X * sa + y_ * ca + hip; up = np.clip(-Yr / h - .52, 0, .5) / .48; low = np.clip(1 - (-Yr / h) / .58, 0, 1); face = cos(math.radians(DIRS[r]))
    n = math.radians(nod); y2 = Yr + .56 * h; f = np.clip(up * 4, 0, 1); Xh = Xr * cos(n) + y2 * sin(n); Yh = -Xr * sin(n) + y2 * cos(n) - .56 * h; Xr = Xr + (Xh - Xr) * f; Yr = Yr + (Yh - Yr) * f; Xr = Xr - tw * h * .02 * np.clip(-Yr / h - .25, 0, 1)
    side = np.clip((-Xr / w * (1 if face > .1 else 0) + .02) * 5, 0, 1) if face > .1 else np.clip(np.abs(Xr / w) * 3 - .35, 0, 1) if r == 0 else 1.      # what is cloak and may wave
    wave = np.sin(a - (1 - low) * 3.2 + Xr / w * 2.2); Xr = Xr + low ** 1.5 * side * (flow * h * (.055 * wave + (.13 if face > .1 else 0)) + .006 * h * wave) * (1 if face > .1 else np.sign(Xr) * .5 if r in (0, 4) else 1); Yr = Yr + low ** 1.6 * side * flow * h * (.03 * wave + (.05 if face > .1 else .03 if r == 4 else .0))
    over(c, samp(BD[r], Yr + h * .985, Xr + FX[r] * w))
def compose(c, ppt, ox, oy, st, r, mode, k, legs_='', arms=True, body=True):
    q = pose(st, mode, k); T1 = np.array(Matrix.Rotation(q['lean'], 3, 'Y')); TT = T1 @ np.array(Matrix.Rotation(q['tw'], 3, 'Z')); D = math.radians(DIRS[r]); fc, fs = cos(D), sin(D); run = mode == 'run'; a = k * TAU
    if legs_:
        order = sorted((-1, 1), key=lambda s: -(s * fc))      # the far leg first
        for s in order:
            p = a + (0 if s > 0 else math.pi); fx = z = 0.
            if legs_ == 'run': fx = .24 * sin(p); u_ = max(0, cos(p)); z = .17 * u_ ** 1.4 * (1 if sin(p) < .5 else .6)
            elif legs_ == 'lunge': fx = -.17 if s < 0 else .17
            i = 0 if s < 0 else 1; far = r == 2 and s > 0; put_leg(c, ppt, ox, oy, r, i, fx * fc * 1.05 + (.03 if far else 0), -(fx * fs * SE * (.42 if fx * fs < 0 else .55) + z * CE) - (.012 if far else 0), .74 if far else .9 if s * fc > .3 else 1.)
    if not body: return
    lean = q['lean'] * fc; hipy = -.29 * TALL; w, h = SIZE[r]; ls = []
    for i, (s, ha) in enumerate(((-1, q['rh']), (1, q['lh']))):
        hd = T1 @ ha; sh = TT @ V(0, s * .155, .73); v = hd - sh; hd = sh + v * min(1, .47 / max(np.linalg.norm(v), 1e-6)); el = elbow(sh, hd, .24, V(-.5, s * .8, -.6)); hx, hy, hz = flat(hd, r); ex, ey, ez = flat(el, r); mx, my, mz = flat(sh, r); u, vv = SH[r][i]; sx, sy = (u - FX[r]) * w / h * TALL, (vv - .985) * TALL; yq = sy - hipy; sx, sy = sx * cos(lean) - yq * sin(lean), sx * sin(lean) + yq * cos(lean) + hipy; sx += q['tw'] * .02 * (1 if r < 2 else -1)
        near = -((hd[0] * .75 + el[0] * .25) * fs + (hd[1] * .75 + el[1] * .25) * fc); ls.append((s < 0 if r == 2 else near > (-.1 if s < 0 and r == 3 else -.02), (sx, sy), (ex + (sx - mx), ey + (sy - my)), (hx, hy), .8 if r == 2 and s > 0 else 1.))
    if arms:
        for fr, A_, E_, H2, dk in ls:
            if not fr: put_arm(c, ppt, ox, oy, A_, E_, H2, dk)
    put_body(c, ppt, ox, oy, r, lean, a * (1 if mode != 'idle' else 1), {'run': 1, 'strike': .55, 'raise': .5}.get(mode, .12), (2.2 * sin(a * 2) if run else 1.2 * sin(a) if mode == 'idle' else -6 * k if mode == 'raise' and r != 4 else q['tw'] * 4) * (1 if fc >= 0 else -1), q['tw'])
    if arms:
        for fr, A_, E_, H2, dk in ls:
            if fr: put_arm(c, ppt, ox, oy, A_, E_, H2, dk)
def toim(c): al = np.clip(c[..., 3:], 0, 1); return Image.fromarray((np.dstack([np.clip(c[..., :3] / np.maximum(al, 1e-3), 0, 1), al]) * 255).round().astype('uint8'))
def cell(st, r, p, m, k):
    c = frame(PPT, CW, CH); ox, oy = CW / 2 * PPT, FY * PPT
    if p == 'L': compose(c, PPT, ox, oy, st, r, 'run' if m == 'run' else 'idle', k if m == 'run' else 0, m if m != 'stand' else 'stand', body=False)
    elif p == 'U': compose(c, PPT, ox, oy, st, r, m, k)
    elif p == 'F':
        q = k * k * (3 - 2 * k); compose(c, PPT, ox, oy, st, r, 'idle', 0, 'stand'); sg = 1 if r in (0, 4) else -1; im = toim(c).rotate(-sg * 80 * q, Image.BICUBIC, center=(ox, oy - 8 * q)); return im.transform(im.size, Image.AFFINE, (1, 0, 0, 0, 1 + .25 * q, -.25 * q * oy), Image.BICUBIC)
    else:                  # the fist that closes round the handle
        n = 58; t = np.asarray(toim(ARM[HW - 44:HW + 44, int(E0 + _L - 40):int(E0 + _L + 48)])).copy(); im = Image.fromarray(t).resize((round(.135 * PPT),) * 2, Image.LANCZOS); m_ = Image.new('L', im.size); ImageDraw.Draw(m_).ellipse((0, 0, im.width - 1, im.height - 1), fill=255); b = np.asarray(im).copy(); b[..., 3] = np.minimum(b[..., 3], np.asarray(m_)); o = Image.new('RGBA', (c.shape[1], c.shape[0])); o.paste(Image.fromarray(b), (round(ox - im.width / 2), round(oy - .6 * PPT))); return o
    return toim(c)
def sharp(im): r_, g, b, a = im.split(); q = Image.merge('RGB', (r_, g, b)).filter(ImageFilter.UnsharpMask(1., 45, 2)); return Image.merge('RGBA', (*q.split(), a))
def shoot(st):
    prep(PPT); full = Image.new('RGBA', (round(len(COLS) * CW * PPT), round(5 * CH * PPT)))
    for r in range(5):
        for c, (p, m, k) in enumerate(COLS): full.paste(sharp(cell(st, r, p, m, k)), (round(c * CW * PPT), round(r * CH * PPT)))
    full.save(os.path.join(WORK_, 'k_' + st + '.png')); print('drawn', st, flush=True)
def picture(st, what, big=400):      # large, with every weapon of the set in her hands: for the menus (h_<weapon>.webp) and for the class cards (into VR_WORK)
    global PPT
    mode, k = ('idle', 0) if what != 'card' else {'pole': ('strike', .2), 'heavy': ('strike', .34), 'dual': ('strike', .2), 'bow': ('strike', .36), 'staff': ('strike', .56), 'throw': ('strike', .2)}[st]; r = 1; W_, H__ = 3.2, 2.5; prep(big); c = frame(big, W_, H__); ax, ay = W_ / 2 * big, 1.95 * big; compose(c, big, ax, ay, st, r, mode, k, 'lunge' if mode == 'strike' else 'stand'); body = outline(toim(c), 2.2); hold = holds(st, mode, k)[r]
    for n, (im, ox, oy) in arms(st, big).items():
        o = Image.new('RGBA', body.size); H2 = hold if st != 'bow' else hold[:1]
        def lay(h, front):
            x, y, a, ln, side, fr = h[:6]; x = ax + x * big; y = ay + y * big
            if front != (fr == 1): return
            c_, s_ = math.cos(a), math.sin(a); I_ = np.linalg.inv(np.array([[c_ * ln, -s_ * side], [s_ * ln, c_ * side]])); t = np.array([ox, oy]) - I_ @ np.array([x, y]); o.alpha_composite(im.transform(o.size, Image.AFFINE, (I_[0, 0], I_[0, 1], t[0], I_[1, 0], I_[1, 1], t[1]), Image.BICUBIC))
            if front: m = Image.new('L', body.size, 0); q = .072 * big; ImageDraw.Draw(m).ellipse((x - q, y - q, x + q, y + q), fill=255); g = body.copy(); g.putalpha(Image.fromarray(np.minimum(np.asarray(m.filter(ImageFilter.GaussianBlur(1.5))), np.asarray(body.getchannel('A'))))); o.alpha_composite(g)
        for h in H2: lay(h, False)
        o.alpha_composite(body)
        for h in H2: lay(h, True)
        b = o.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
        if what == 'card': o.crop(b).save(os.path.join(WORK_, 'card_%s.png' % n))
        else: q = o.crop((int(min(b[0], 2 * ax - b[2])), b[1], int(max(b[2], 2 * ax - b[0])), b[3])); q.save(os.path.join(OUTD, 'h_%s.webp' % n), quality=90, method=6)
    print('pictures', st, what, flush=True)
if __name__ == '__main__':
    if ARGV[1:2] == ['trial']:
        prep(PPT); L = [('pole', 'idle', 0), ('pole', 'run', .08), ('pole', 'run', .33), ('pole', 'run', .58), ('pole', 'strike', .22), ('pole', 'strike', .45), ('heavy', 'strike', .5), ('bow', 'strike', .36), ('dual', 'strike', .3), ('staff', 'raise', 1)]; o = Image.new('RGBA', (len(L) * 210, 5 * 235), (32, 64, 54, 255)); W2, H2_ = 210 / PPT, 235 / PPT
        for r in range(5):
            for i, (st, m, k) in enumerate(L):
                c = frame(PPT, W2, H2_); compose(c, PPT, 105, 212 - (.06 * abs(sin(k * TAU)) * CE * PPT if m == 'run' else 0) * 0, st, r, m, k, 'run' if m == 'run' else 'lunge' if m == 'strike' else 'stand'); o.alpha_composite(sharp(toim(c)), (i * 210, r * 235))
        o.save(ARGV[2])
    elif ARGV[1:2] == ['portrait']:
        for n in SETS: picture(n, 'idle'); picture(n, 'card')
    else:
        for n in ARGV[1:] or SETS: shoot(n); pack(n)
