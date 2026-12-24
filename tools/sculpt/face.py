"""Faces: eyes, brows and mouth drawn with a pen, eight expressions on one sheet. Red = ink, green = white (eye, teeth), blue = colour (iris, mouth);
each is kept as a distance, so the drawing stays sharp at any size. Units: the skull's (chin to crown = 1), seen from the front."""
from sdf import *
from PIL import ImageDraw
CELL, SS = 256, 3
WARM, COLD = ['#ffbe45', 1.1], ['#a8f1ff', 1.05]       # the light in the eye: a lit window; and the light of the machine
EXPR = ['normal', 'blink', 'smile', 'talk', 'surprise', 'angry', 'sad', 'hurt']

class Pad:
    def __init__(s, box): s.b = box; n = CELL * SS; s.im = [Image.new('L', (n, n), 0) for _ in range(3)]; s.d = [ImageDraw.Draw(i) for i in s.im]; s.k = n / box[2]
    def px(s, p): return ((p[0] - s.b[0]) * s.k, (s.b[1] + s.b[2] - p[1]) * s.k)
    def fill(s, ch, pts, v=255, smooth=True):
        p = spline(list(pts) + [pts[0]], 60) if smooth == 'loop' else pts; s.d[ch].polygon([s.px(q) for q in p], fill=v)
    def oval(s, ch, c, rx, ry, v=255, tilt=0): t = np.linspace(0, 2 * np.pi, 48); a = tilt * D; s.fill(ch, [(c[0] + np.cos(q) * rx * np.cos(a) - np.sin(q) * ry * np.sin(a), c[1] + np.cos(q) * rx * np.sin(a) + np.sin(q) * ry * np.cos(a)) for q in t], v, False)
    def stroke(s, pts, w, ch=0, v=255, n=44):
        if ch == 0 and v: s.stroke(pts, w, 1, 0, n); s.stroke(pts, w, 2, 0, n)                      # (nothing shines through the ink: red + green would be a light)
        p = spline(pts, n); q = np.array([s.px(a) for a in p]); r = along(w, n) * s.k
        for (x, y), e in zip(q, r): s.d[ch].ellipse([x - e, y - e, x + e, y + e], fill=v)
        t = np.gradient(q, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; m = np.stack([-t[:, 1], t[:, 0]], 1) * r[:, None]; s.d[ch].polygon([tuple(a) for a in np.r_[q + m, (q - m)[::-1]]], fill=v)
    def out(s, R=6.):
        o = []
        for i in s.im:
            a = np.asarray(i) > 127; d = ndi.distance_transform_edt(a) - ndi.distance_transform_edt(~a) if a.any() else np.full(a.shape, -99.); d = d.reshape(CELL, SS, CELL, SS).mean((1, 3)) / SS; o.append(np.clip(0.5 + d / R * 0.5, 0, 1))
        return np.stack(o, -1)

E0 = dict(ex=.128, ey=.0, w=.115, up=.040, lo=.026, tilt=.008, lid=.0, iris=.030, pupil=.017, gx=.0, gy=.0, lash=0, crease=0., bag=0., upw=.0095, dot=False, shine=.0095, ix=1.0, iy=1.14, sign='square', lamp=.0190, lx=-.20, ly=.16,
          by=.082, bw=.15, bt=.013, barch=.022, bang=.0, bushy=0, bin=.055, my=-.272, mw=.105, mc=.012, mt=.0055, mx=0., nose=1, teeth=1, lines=None, open=1., cheek=0)
# ---- the light in the eye. Everybody who is awake carries the same small square there: a lit window at night, and the stop button.
# In those who cannot stop it is broken: only a part of it still shines, and that part is another button of the machine: play, back, pause, up …
# When they are freed the missing part comes on again (gfx.js: uFree). So each sign is cut out of the same square (-.5 … .5); red + green = lit, red + blue = the part that is out.
_sq = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def _band(r0, r1, a0, a1, n=30): t = np.linspace(a0 * D, a1 * D, n); return [(np.cos(q) * r1, np.sin(q) * r1) for q in t] + [(np.cos(q) * r0, np.sin(q) * r0) for q in t[::-1]]
SIGN = dict(square=[_sq(-.5, -.5, .5, .5)],
    play=[[(-.42, -.5), (.5, 0), (-.42, .5)]],                                                                  # goes on and on
    back=[[(.42, -.5), (-.5, 0), (.42, .5)]],                                                                   # undoes it
    pause=[_sq(-.5, -.5, -.15, .5), _sq(.15, -.5, .5, .5)],                                                     # holds everything back
    up=[[(-.5, -.42), (.5, -.42), (0, .5)]],                                                                    # more, and more again
    plus=[_sq(-.5, -.17, .5, .17), _sq(-.17, -.5, .17, .5)],                                                    # knows how to make, not how to stop
    grid=[_sq(x, y, x + .40, y + .40) for x in (-.5, .10) for y in (-.5, .10)],                                 # many at once
    frame=[_sq(-.5, -.5, .5, -.26), _sq(-.5, .26, .5, .5), _sq(-.5, -.3, -.26, .3), _sq(.26, -.3, .5, .3)],     # a window with nobody in it
    ring=[[(x - .10, y + .10) for x, y in _band(.19, .40, 0, 360)], [(.10, -.24), (.24, -.10), (.5, -.36), (.36, -.5)]],      # looks for it
    star=[[(0, .5), (.14, .14), (.5, 0), (.14, -.14), (0, -.5), (-.14, -.14), (-.5, 0), (-.14, .14)]],          # what stands out most
    loop=[_band(.21, .45, 62, 330), [(-.06, .12), (.42, .10), (.20, .5)]])                                      # comes round again
def area(I, pts): m = Image.new('L', I.im[0].size, 0); ImageDraw.Draw(m).polygon([I.px(p) for p in pts], fill=255); return np.asarray(m) > 0
def put(I, m, *v):
    for ch in range(3): a = np.array(I.im[ch]); a[m] = v[ch]; I.im[ch] = Image.fromarray(a)
    I.d = [ImageDraw.Draw(i) for i in I.im]
def oval_(c, rx, ry, tilt=0., sq=2.1, wob=.03, seed=1):
    t = np.linspace(0, 2 * np.pi, 60)[:-1]; ph = np.random.RandomState(seed).rand(3) * 6.28; w = 1 + wob * (np.sin(2 * t + ph[0]) * .5 + np.sin(3 * t + ph[1]) * .6 + np.sin(5 * t + ph[2]) * .25); a = tilt * D; x, y = np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / sq) * rx * w, np.sign(np.sin(t)) * np.abs(np.sin(t)) ** (2 / sq) * ry * w; return list(zip(c[0] + x * np.cos(a) - y * np.sin(a), c[1] + x * np.sin(a) + y * np.cos(a)))
def lamp(I, inside, c, w, sign, tilt=-6.):
    a = tilt * D; at = lambda P: [(c[0] + (x * np.cos(a) - y * np.sin(a)) * w, c[1] + (x * np.sin(a) + y * np.cos(a)) * w * 1.06) for x, y in P]; lit = np.zeros_like(inside)
    for p in SIGN[sign]: lit |= area(I, at(p))
    put(I, area(I, at(SIGN['square'][0])) & inside & ~lit, 255, 0, 255); put(I, lit & inside, 255, 255, 0)
def lid_(I, pts, w, dry=0.):
    """one stroke of the brush; its end runs dry and parts in two"""
    I.stroke(pts, w)
    if dry: (x0, y0), (x1, y1) = pts[-2], pts[-1]; I.stroke([(mix(x0, x1, .30), mix(y0, y1, .30)), (mix(x0, x1, .72), mix(y0, y1, .72) - dry * .7), (x1 - (x1 - x0) * .06, y1 - dry)], [w[-2] * .55, w[-2] * .34, .0008])
def eye(I, f, s, e):
    cx, cy, w, up, lo, tl, L = f['ex'], f['ey'], f['w'], f['up'], f['lo'], f['tilt'], f['upw']; X = lambda u, v: (s * (cx + u), cy + v)
    if e in ('blink', 'smile', 'hurt'):
        if e == 'blink': lid_(I, [X(-w * .52, .000), X(-.24 * w, -lo * .62), X(.08 * w, -lo * .84), X(w * .34, -lo * .50), X(w * .56, tl - .002)], [.003, L * .9, L * 1.15, L, .0022], .008)
        elif e == 'smile': lid_(I, [X(-w * .52, -lo * .6), X(-.26 * w, up * .42), X(.04 * w, up * .76), X(w * .34, up * .34), X(w * .56, -lo * .5 + tl)], [.0026, L * 1.0, L * 1.35, L * 1.0, .0022], .008)
        else: I.stroke([X(-w * .38, 0), X(w * .5, up * .75)], [.009, .008, .003]); I.stroke([X(-w * .38, 0), X(w * .46, -lo * .95)], [.009, .008, .003])
        return
    lid, r, sl = f['lid'], f['iris'], {'angry': .42, 'sad': -.34}.get(e, 0.)
    if e == 'surprise': up, lo, lid, r = up * 1.24, lo * 1.14, 0, r * .88
    if e == 'angry': lid = max(lid, .0) + .10
    u1 = up * (1 - lid); T = lambda u, v: X(u * w, v + sl * up * u * (1 if abs(u) < .49 else .8))
    if f['dot']: k = 1.02; top = spline([T(-.5, -lo * .22), T(-.40, u1 * .62), T(.02, u1 * k), T(.40, u1 * .66), T(.5, -lo * .20)], 30); bot = spline([X(w * .5, -lo * .20), X(w * .36, -lo * .84), X(0, -lo * 1.02), X(-w * .36, -lo * .84), X(-w * .5, -lo * .22)], 30)
    else: top = spline([T(-.5, -.004), T(-.28, u1 * .74), T(.04, u1), T(.34, u1 * .76 + tl * .5), T(.5, tl)], 30); bot = spline([X(w * .5, tl), X(w * .26, -lo * .88), X(-w * .08, -lo), X(-w * .38, -lo * .64), X(-w * .5, -.004)], 30)
    shape = area(I, [tuple(p) for p in np.r_[top, bot]]); put(I, shape, 0, 255, 0); rx, ry = r * f['ix'], r * f['iy']; c = (s * cx + f['gx'], cy + (u1 - lo) * .5 + f['gy']); sd = 3 if s > 0 else 8
    put(I, area(I, oval_(c, rx + .0062, ry + .0062, s * 4, seed=sd)) & shape, 255, 0, 0); ir = area(I, oval_(c, rx, ry, s * 4, seed=sd)) & shape; put(I, ir, 0, 0, 255); lamp(I, ir, (c[0] + f['lx'] * r, c[1] + f['ly'] * r), f['lamp'] * (.94 if e == 'surprise' else 1), f['sign'])
    P = [X(-w * .54, -.004 + min(0, -sl * up * .4))] + [tuple(top[i]) for i in (7, 14, 22)] + [X(w * .62, tl + sl * up * .4 + (.004 if not f['dot'] else u1 * .30))]; lid_(I, P, [.0024, L * .92, L * 1.42, L * 1.20, .0022], .009)
    if f['lash']: I.stroke([X(w * .40, tl + u1 * .42 + sl * up * .4), X(w * .72, tl + u1 * .62 + sl * up * .4)], [L * .8, .0014])
    I.stroke([tuple(bot[i]) for i in (3, 10, 18, 25)], [.0010, .0034, .0030, .0008])
    if f['crease'] and e != 'surprise': k = up + f['crease']; I.stroke([X(-w * .20, k * .84), X(.10 * w, k), X(w * .44, k * .70 + tl)], [.0008, .0034, .0008])
    if f['bag']: I.stroke([X(-w * .34, -lo - f['bag'] * .7), X(w * .04, -lo - f['bag'] * 1.25), X(w * .42, -lo - f['bag'] * .5)], [.0010, .0038, .0010])
def brow(I, f, s, e):
    dy, ang = dict(normal=(0, 0), blink=(-.003, 0), smile=(.012, -.004), talk=(.004, 0), surprise=(.034, -.004), angry=(-.026, .034), sad=(.006, -.034), hurt=(-.022, .026))[e]; ang += f['bang']; x0, x1, y, t = f['bin'], f['bin'] + f['bw'], f['by'] + f['ey'] + dy, f['bt']; P = lambda q: (s * mix(x0, x1, q), y + f['barch'] * np.sin(q * np.pi * .9) * (1 if e != 'angry' else .5) - ang * (.55 - q))
    if f['bushy']:
        r = np.random.RandomState(5); n = f['bushy']
        S = []
        for i in range(n): q = (i + .3) / n; a = P(q); L = (.030 + .022 * r.rand()) * f.get('blen', 1.); an = mix(74, 14, q) * D + (r.rand() - .5) * .5; S.append(([(a[0], a[1] - t * .7), (a[0] + s * np.cos(an) * L * .5, a[1] + np.sin(an) * L * .5 - t * .2), (a[0] + s * np.cos(an) * L, a[1] + np.sin(an) * L * .72)], t))
        if f.get('bch'):                                   # pale brows: white hairs with a line round them
            for p, t in S: I.stroke(p, [t * .5 + .0036, t * .58 + .0036, .0040])
            for p, t in S: I.stroke(p, [t * .5, t * .58, .0010]); I.stroke(p, [t * .5, t * .58, .0010], 0, 0)
            for p, t in S: I.stroke(p, [t * .5, t * .58, .0010], 1); I.stroke(p, [t * .5, t * .58, .0010], 0, 0)
            for p, t in S[1::2]: I.stroke([p[0], p[1]], [.0010, .0026, .0008])
        else: [I.stroke(p, [t * .42, t * .5, .0012]) for p, t in S]
    else: I.stroke([P(0), P(.33), P(.66), P(1)], [t * .72, t, t * .8, .0025])
def mouth(I, f, e):
    x, y, w, c, t = f['mx'], f['my'], f['mw'], f['mc'], f['mt']; M = lambda u, v: (x + u * w, y + v)
    def op(rw, rh, dy=0, teeth=1, up=.18, low=0):
        top = spline([M(-rw, dy + .004), M(-rw * .5, dy - rh * up * .4), M(0, dy - rh * up * .6), M(rw * .5, dy - rh * up * .4), M(rw, dy + .004)], 24); bot = spline([M(rw, dy + .004), M(rw * .72, dy - rh * .72), M(0, dy - rh), M(-rw * .72, dy - rh * .72), M(-rw, dy + .004)], 30); s = [tuple(p) for p in np.r_[top, bot]]; I.fill(2, s)
        m = Image.new('L', I.im[0].size, 0); ImageDraw.Draw(m).polygon([I.px(p) for p in s], fill=255)
        def inside(ch, poly, v): q = Image.new('L', m.size, 0); ImageDraw.Draw(q).polygon([I.px(p) for p in poly], fill=255); q = Image.composite(q, Image.new('L', m.size, 0), m); I.im[ch].paste(v, (0, 0), q); I.d = [ImageDraw.Draw(i) for i in I.im]
        if teeth and f['teeth']: b = [M(-1.4, dy + .05), M(1.4, dy + .05), M(1.4, dy - rh * .10 - .014), M(0, dy - rh * .16 - .020), M(-1.4, dy - rh * .10 - .014)]; inside(1, b, 255); inside(2, b, 0)
        if low: b = [M(-1.4, dy - rh * .98), M(1.4, dy - rh * .98), M(1.4, dy - rh * .62), M(-1.4, dy - rh * .62)]; inside(1, b, 255); inside(2, b, 0)
        I.stroke(top[::3], [t * .8, t * 1.15, t * .8]); I.stroke(bot[::3], [t * .8, t * .8, t * .8]); return top
    k_ = f.get('smirk', 0)
    if e in ('normal', 'blink') and k_: I.stroke([M(-.5, -.004), M(-.2, -.006), M(.12, -.002 + k_ * .2), M(.5, k_)], [.003, t, t * 1.1, .003]); I.stroke([M(.47, k_ - .010), M(.57, k_ + .016)], [.002, .0046, .0012])
    elif e in ('normal', 'blink'): I.stroke([M(-.5, c * .5), M(-.25, -c * .35), M(0, -c * .62), M(.25, -c * .2), M(.5, c * .8)], [.002, t, t * .9, t, .003]); I.stroke([M(.47, c * .8 - .006), M(.545, c * .8 + .012)], [.0025, .004, .0015])
    elif e == 'smile': op(.62, .072 * f['open'], .012); [I.stroke([M(q * .60, .022), M(q * .72, .034)], [.0045, .0015]) for q in (1, -1)]
    elif e == 'talk': op(.42, .056 * f['open'], .006)
    elif e == 'surprise': I.oval(2, M(0, -.018), .030, .040 * f['open']); t_ = np.linspace(0, 6.3, 20); I.stroke([(x + np.cos(a) * .030, y - .018 + np.sin(a) * .040 * f['open']) for a in t_], [t * .8])
    elif e == 'angry': op(.52, .046, .012, 1, -.3, 1); I.stroke([M(-.56, -.004), M(-.64, -.022)], [.004, .0015]); I.stroke([M(.56, -.004), M(.64, -.022)], [.004, .0015])
    elif e == 'sad': I.stroke([M(-.44, -.018), M(-.2, .004), M(.1, .006), M(.44, -.020)], [.002, t, t, .002])
    else: op(.50, .050, .012, 1, -.2, 1)
def sheet(box=(-.35, -.45, .70), **o):
    f = {**E0, **o}; W = np.zeros((CELL * 2, CELL * 4, 3), F)
    for i, e in enumerate(EXPR):
        I = Pad(box); [eye(I, f, s, e) for s in (1, -1)]; [brow(I, f, s, e) for s in (1, -1)] if f['bt'] else None; mouth(I, f, e)
        if f['lines']: f['lines'](I, e)
        W[(i // 4) * CELL:(i // 4 + 1) * CELL, (i % 4) * CELL:(i % 4 + 1) * CELL] = I.out()
    return Image.fromarray((W * 255 + .5).astype(np.uint8)), [round(float(v), 4) for v in box], 1
