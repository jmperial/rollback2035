"""A child's face, made to be liked: round and soft, no bone showing. The cheeks swell below the eyes and not beside them, the nose is a button, the chin is small.
The two heroes and the sister share it; hair, eyes, brows and mouth tell them apart. Units: the head's (chin to crown = 1)."""
from parts import *
from PIL import ImageDraw
from face import EXPR

# ---------------------------------------------------------------- the head: [height, middle (z), half the width, front, back, squareness]
ROWS = [[-.450, .150, .042, .072, .10, 2.0], [-.426, .130, .102, .138, .17, 2.0], [-.386, .096, .176, .206, .22, 2.05], [-.328, .054, .248, .280, .27, 2.1], [-.258, .022, .306, .335, .30, 2.12], [-.178, .006, .342, .366, .33, 2.15], [-.090, .0, .354, .378, .36, 2.2], [.010, -.004, .355, .382, .385, 2.25],
        [.110, -.010, .350, .381, .400, 2.22], [.210, -.020, .333, .365, .400, 2.15], [.300, -.030, .298, .326, .378, 2.1], [.380, -.040, .240, .262, .318, 2.05], [.445, -.046, .160, .176, .218, 2.0], [.488, -.050, .060, .070, .088, 2.0]]
_T = np.array(ROWS, float); _I = [PchipInterpolator(_T[:, 0], _T[:, i]) for i in range(1, 6)]
def section(y): y = np.clip(y, _T[0, 0], _T[-1, 0]); return [float(i(y)) for i in _I]
def spot(a, y, out=0.):
    """a place on the head: a = degrees from the front (+ = its left), y = height, out = how far above the skin"""
    cz, rx, rf, rb, p = section(y); s, c = np.sin(a * D), np.cos(a * D); r = ((abs(s) / rx) ** p + (abs(c) / (rf if c > 0 else rb)) ** p) ** (-1 / p); return ((r + out) * s, y, cz + (r + out) * c)
def body_(grow=0.): return loft([[r[0] + (grow if i == len(ROWS) - 1 else -grow if i == 0 else 0), 0, r[1], r[2] + grow, r[3] + grow, r[4] + grow, r[5]] for i, r in enumerate(ROWS)], ends=.05)
def ears(c, h, e=.92, at=(.356, -.095, -.020), turn=26):
    for s in (1, -1):
        q = Clay([-.12, -.2, -.14], [.12, .2, .14], h); q.add(ball((0, .018, 0), (.030, .100, .066))); q.add(ball((0, -.070, .008), (.026, .040, .038)), .03); q.cut(ball((.036, .020, .012), (.024, .064, .036)), .016); R = rotm(6, turn, -7); o = np.array(at, F)
        def g(x, y, z, q=q, s=s, R=R): x, y, z = np.broadcast_arrays(x * s, y, z); P = np.stack([x - o[0], y - o[1], z - o[2]], -1) @ R / e; return q.get(P.reshape(-1, 3)).reshape(x.shape) * e
        c.add(func(g, [min(s * (o[0] - .1), s * (o[0] + .16)), o[1] - .2, -.2], [max(s * (o[0] - .1), s * (o[0] + .16)), o[1] + .2, .16]), .02)
def kidhead(h=.0085, neck=.100, lean=-.05, cheek=.015, nose=(.026, -.202, .358)):
    c = Clay([-.56, -.92, -.58], [.56, .60, .64], h); c.add(body_())
    for s in (1, -1): c.push(ball((s * .158, -.120, .372), (.054, .036, .020)), .008, .070); c.push(ball((s * .206, -.238, .252), (.032, .026, .030)), -cheek, .088)
    r, y, z = nose; c.add(ball((0, y, z), (r, r * .80, r)), .052); c.add(cone((0, -.34, -.03), (0, -.92, lean - .06), neck, neck * 1.08), .06); ears(c, h); c.o = dict(w=.35, top=.36, back=.41, eary=-.095, ny=nose[1], nr=nose[0]); return c
def smoothlight(P, N):
    """light falls on the face as on an egg: the way its skin looks is taken from a simple round shape, so that no shadow finds a bone"""
    x, y, z = P.T; E = np.stack([x / .37 ** 2, (y + .02) / .60 ** 2, (z + .03) / .40 ** 2], 1); E /= np.linalg.norm(E, axis=1)[:, None]; k = .92 * step(-.04, .12, z) * step(-.05, .35, N[:, 2]) * (1 - step(.325, .355, np.abs(x))) * (1 - .55 * np.exp(-((x / .030) ** 2 + ((y + .200) / .026) ** 2))); n = N * (1 - k)[:, None] + E * k[:, None]; return (n / np.linalg.norm(n, axis=1)[:, None]).astype(F)
def kidskin(h='#fcdac8', warm='#f58d7c', blush=.60, draw=None, freckles=0, tape=None):
    def f(P, N, c):
        x, y, z = P.T; ax = np.abs(x); fr = z > .05; col = flat(h, len(P)); on = lambda d, k, e=.0042: k * (1 - step(-e, e, np.where(fr, d, 1.)))
        for s in (1, -1):
            col = tint(col, on(dab(P, (s * .226, -.226 + (.003 if s > 0 else 0)), .064, .034, s * 7, 2 + s), blush), warm)                                   # (the cheeks, and the strokes one draws there when somebody blushes)
            for i, (u, v, l) in enumerate(((.196, -.224, .016), (.222, -.226, .021), (.249, -.223, .017))): col = tint(col, np.where(fr, step(-.0016, .0016, pen(P, [(s * (u + l * .34), v + l * .62), (s * (u - l * .34), v - l * .62)], .0040, axes=(0, 1), taper=.45)), 0) * .74, '#e35d56')
        col = tint(col, on(dab(P, (.002, -.198), .018, .0115, 10, 5, .14), .50), '#ee8472')                                                                                                                                          # (the nose)
        col = tint(col, .34 * step(.335, .365, ax) * (np.abs(y + .09) < .16), warm); col = tint(col, .28 * step(-.44, -.52, y), '#d98672'); ink = np.full(len(P), -1., F)
        if freckles:
            for i, (u, v, r) in enumerate(((-.092, -.222, .0058), (-.066, -.208, .0050), (-.056, -.232, .0054), (.064, -.210, .0052), (.090, -.224, .0058), (.054, -.234, .0046))): col = tint(col, on(np.hypot(x - u, (y - v) * 1.15) - r, .62, .0030), '#c0674a')
        if tape:                                                          # a strip of work tape where other people have a plaster
            (u, v), a, L, w = tape; X, Y = (x - u) * np.cos(a * D) + (y - v) * np.sin(a * D), -(x - u) * np.sin(a * D) + (y - v) * np.cos(a * D); tear = .0052 * np.abs(((Y / w * 1.55 + .3) % 1) * 2 - 1); d = np.maximum(np.abs(X) - L - tear, np.abs(Y) - w); d = np.where(fr, d, 1.); col = tint(col, on(d, 1., .0030), '#c9d0dc'); col = tint(col, on(np.maximum(d, np.abs(Y + w * .42) - w * .20), .8, .0030), '#eef2f6'); ink = np.maximum(ink, .0030 - np.abs(d)); ink = np.maximum(ink, .0020 - np.where(np.abs(Y) < w * .62, np.abs(X - L * .52 - Y * .16), 1.) - (~fr))
        for s in (1, -1): ink = np.maximum(ink, pen(P, [(s * .386, -.030, .034), (s * .402, -.072, .022), (s * .392, -.128, .028)], .0060))
        if draw: col, ink = draw(P, N, c, col, ink)
        return wash(col, P, N, c, (0, 1, .2), .09, .30, .06, cool='#b06a66'), ink
    return f

# ---------------------------------------------------------------- the face, drawn. Four inks in three channels: red = line, green = white, blue = colour (iris, mouth), blue + green = its light part, red + green = a spark of light
class Pad:
    def __init__(s, box, cell=384, ss=3): s.b, s.cell, s.ss = box, cell, ss; s.n = cell * ss; s.k = s.n / box[2]; s.r, s.g, s.c = (np.zeros((s.n, s.n), bool) for _ in range(3))
    def px(s, p): return ((p[0] - s.b[0]) * s.k, (s.b[1] + s.b[2] - p[1]) * s.k)
    def poly(s, pts): im = Image.new('L', (s.n, s.n), 0); ImageDraw.Draw(im).polygon([s.px(q) for q in pts], fill=255); return np.asarray(im) > 0
    def lines_(s, *q): im = Image.new('L', (s.n, s.n), 0); ImageDraw.Draw(im).polygon(list(q), fill=255); return np.asarray(im) > 0
    def oval(s, c, rx, ry, tilt=0.): t = np.linspace(0, 2 * np.pi, 72)[:-1]; a = tilt * D; return s.poly([(c[0] + np.cos(q) * rx * np.cos(a) - np.sin(q) * ry * np.sin(a), c[1] + np.cos(q) * rx * np.sin(a) + np.sin(q) * ry * np.cos(a)) for q in t])
    def line(s, pts, w, n=72):
        q = np.array([s.px(a) for a in spline(pts, n)]); r = along(w, n) * s.k; im = Image.new('L', (s.n, s.n), 0); d = ImageDraw.Draw(im); t = np.gradient(q, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; m = np.stack([-t[:, 1], t[:, 0]], 1) * r[:, None]
        for (x, y), e in zip(q, r): d.ellipse([x - e, y - e, x + e, y + e], fill=255)
        for i in range(n - 1): d.polygon([tuple(q[i] + m[i]), tuple(q[i + 1] + m[i + 1]), tuple(q[i + 1] - m[i + 1]), tuple(q[i] - m[i])], fill=255)
        return np.asarray(im) > 0
    def lay(s, m, r, g, c): s.r[m], s.g[m], s.c[m] = r, g, c
    def ink(s, m): s.lay(m, 1, 0, 0)
    def white(s, m): s.lay(m, 0, 1, 0)
    def tone(s, m): s.lay(m, 0, 0, 1)
    def light(s, m): s.lay(m, 0, 1, 1)
    def spark(s, m): s.lay(m, 1, 1, 0)
    def out(s, R=7.):
        o = []
        for a in (s.r, s.g, s.c):
            if not a.any(): o.append(np.zeros((s.cell, s.cell), F)); continue
            d = ndi.distance_transform_edt(a) - ndi.distance_transform_edt(~a); d = d.reshape(s.cell, s.ss, s.cell, s.ss).mean((1, 3)) / s.ss; o.append(np.clip(.5 + d / R * .5, 0, 1).astype(F))
        return np.stack(o, -1)

# ---------------------------------------------------------------- the eyes of those who are awake: a sky before dawn, laid down in flat pieces, and one lit window in it.
# Built the way the eyes of drawn heroes are built at home (large and low in the face, a heavy upper lid with a wing, a fold above it, light that comes back from below),
# but cut from paper: every piece has an edge, nothing is quite even, and the great light is a window, not a gleam.
# The sky is one piece of colour here; where the dawn begins is decided while the game runs (gfx.js: uDawn), because it rises with the story.
KEXPR = EXPR + ['happy', 'awe', 'pout', 'dot']          # (twelve in three rows; the grown-ups have the first eight)
K0 = dict(ex=.157, ey=-.124, rx=.0655, ry=.0855, wob=.035, sq=2.25, white=.0125, lid=.0185, flat=0., over=.024, flick=0, lamp=.0295, lx=-.0160, ly=.0275,
          by=.026, bin=.095, bout=.206, bt=.0125, barch=.014, asym=.006, mx=.006, my=-.288, mw=.043, lift=.005, gap=0, fang=0, grin=1.)
def cut(I, c, rx, ry, k=.05, seed=1, tilt=0., sq=2., n=90):
    """an oval cut out by hand"""
    ph = np.random.RandomState(seed).rand(4) * 6.28; t = np.linspace(0, 2 * np.pi, n)[:-1]; w = 1 + k * (np.sin(2 * t + ph[0]) * .5 + np.sin(3 * t + ph[1]) * .6 + np.sin(5 * t + ph[2]) * .25); a = tilt * D
    x, y = np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / sq) * rx * w, np.sign(np.sin(t)) * np.abs(np.sin(t)) ** (2 / sq) * ry * w; return I.poly(list(zip(c[0] + x * np.cos(a) - y * np.sin(a), c[1] + x * np.sin(a) + y * np.cos(a))))
def window(c, w, h, tilt=-6.): a = tilt * D; e = w * .055; return [(c[0] + x * np.cos(a) - y * np.sin(a), c[1] + x * np.sin(a) + y * np.cos(a)) for x, y in ((-w / 2 + e, -h / 2), (w / 2, -h / 2 + e), (w / 2 - e, h / 2), (-w / 2, h / 2 - e))]
def brush(I, pts, w, split=.0):
    """a stroke that is pressed down and runs dry: its end parts in two"""
    I.ink(I.line(pts, w))
    if split: (x0, y0), (x1, y1) = pts[-2], pts[-1]; I.ink(I.line([(mix(x0, x1, .30), mix(y0, y1, .30)), (mix(x0, x1, .72), mix(y0, y1, .72) - split * .7), (x1 - (x1 - x0) * .06, y1 - split)], [w[-2] * .55, w[-2] * .34, .0008]))
def star(c, r, q=.30, n=4, tilt=0.): a = [tilt * D + np.pi / n * i for i in range(2 * n)]; return [(c[0] + np.sin(v) * r * (1 if i % 2 == 0 else q), c[1] + np.cos(v) * r * 1.12 * (1 if i % 2 == 0 else q)) for i, v in enumerate(a)]
def lashes(I, X, L, pts):
    for (u0, v0), (u1, v1), k in pts: I.ink(I.line([X(u0, v0), X((u0 + u1) / 2 + .02, (v0 + v1) / 2 - .02), X(u1, v1)], [L * .50 * k, L * .34 * k, .0008]))
def eye(I, f, s, e):
    rx, ry, W, sd = f['rx'], f['ry'], f['white'], 11 if s > 0 else 23; c = (s * f['ex'], f['ey']); L = f['lid']; X = lambda u, v: (c[0] + s * u * rx, c[1] + v * ry)
    if e == 'hurt' and s > 0: e = 'squeeze'
    if e == 'blink':
        brush(I, [X(-1.10, -.16), X(-.55, -.50), X(.10, -.61), X(.72, -.46), X(1.30, -.06)], [.0020, L * .62, L * .84, L * .80, .0020], .010)
        if f['flick']: lashes(I, X, L, [((.62, -.52), (.94, -.78), 1.), ((.98, -.30), (1.34, -.46), .9)])
        return
    if e == 'happy':                                        # shut with joy: two hills
        brush(I, [X(-1.12, -.52), X(-.62, -.06), X(.02, .14), X(.66, -.04), X(1.20, -.50)], [.0022, L * .74, L * .98, L * .80, .0022], .008)
        if f['flick']: lashes(I, X, L, [((.80, -.10), (1.20, .10), 1.)])
        return
    if e == 'dot': I.ink(cut(I, (c[0] - s * .004, c[1] - ry * .12), .0165, .0225, .05, sd)); I.spark(I.oval((c[0] - s * .004 - .004, c[1] - ry * .12 + .008), .0040, .0046)); return
    if e == 'squeeze': brush(I, [X(-1.02, .22), X(-.30, .06), X(.42, -.16), X(1.02, -.40)], [.0016, L * .80, L * .86, .0030]); I.ink(I.line([X(-.98, -.62), X(-.30, -.50), X(.46, -.34), X(.98, -.32)], [.0014, L * .52, L * .60, .0020])); return
    flat, low, slope, k, o = f['flat'], 0., -.10, 1., 0.
    if e == 'smile': low, flat = .34, .02
    if e == 'talk': flat -= .03
    if e == 'surprise': flat, k, slope = 0., .80, 0.; W = W * 2.0
    if e == 'awe': flat, k, slope = 0., 1.05, 0.; W = W * 1.15
    if e == 'angry': flat, slope = flat + .09, .44
    if e == 'sad': flat, slope = flat + .04, -.62
    if e == 'pout': flat, slope, o = flat + .30, .10, .16
    if e == 'hurt': low, flat, slope = .40, .24, .30
    c = (c[0] + (o * rx if e == 'pout' else 0), c[1])                                 # (sulking, one looks away: both eyes to the same side)
    wide = e in ('surprise', 'awe')
    up = lambda u: -1 + low * 1.36 - .46 * u * u                                    # the lower lid, pushed up by the cheek
    top = lambda u: 1 - flat * 1.6 + slope * .5 * u * (1 if e in ('angry', 'sad') else abs(u)) if (flat or slope) else 9.
    lidpoly = I.poly([X(-2.4, -3), X(2.4, -3)] + [X(u, min(top(u), 1.6)) for u in np.linspace(2.4, -2.4, 24)]) if not wide else np.ones((I.n, I.n), bool)
    floor = I.poly([X(-2.6, 3), X(2.6, 3)] + [X(u, up(u)) for u in np.linspace(2.6, -2.6, 30)]) if low else np.ones((I.n, I.n), bool)
    I.white(cut(I, (c[0] + s * W * .30, c[1] + ry * .08), rx + W, ry * (1.08 if e == 'surprise' else .92), f['wob'], sd + 5, s * 3, 2.) & lidpoly & floor)
    body = cut(I, c, rx * k, ry * k, f['wob'], sd, s * 4, f['sq']) & lidpoly & floor; I.ink(body); iris = cut(I, (c[0], c[1] - .0012), rx * k - .0066, ry * k - .0072, f['wob'], sd, s * 4, f['sq']) & lidpoly & floor; I.tone(iris)
    # the light that comes back from below; the pupil; the window; a second, smaller light on the other side
    I.light(cut(I, (c[0] - f['lx'] * .30, c[1] - ry * k * .60), rx * k * .50, ry * k * .17, .10, sd + 2, 0, 2.) & iris)
    I.ink(cut(I, (c[0], c[1] + ry * .02), rx * k * .38, ry * k * .42, .05, sd + 1) & iris)
    dy = (.004 if low else 0) - (.018 if e in ('angry', 'sad') else 0) - (.010 if e == 'hurt' else 0) - (.026 if e == 'pout' else 0); w = f['lamp'] * (1.05 if e == 'surprise' else 1.); q = (c[0] + f['lx'], c[1] + f['ly'] + dy)
    if e == 'awe': I.spark(I.poly(star(q, w * 1.02, .34, 4, -6)) & body); I.spark(I.poly(star((c[0] - f['lx'] * 1.25, c[1] - ry * .36), w * .56, .36, 4, 8)) & body); I.spark(I.oval((c[0] + f['lx'] * 1.25, c[1] - ry * .46), .0052, .0058) & body)
    else: I.spark(I.poly(window(q, w, w * 1.12)) & body); I.spark(I.oval((c[0] - f['lx'] * 1.30, c[1] - ry * k * .36 + dy * .3), .0078, .0088) & body)
    if e == 'sad': I.spark(I.poly(window((c[0] + f['lx'] * .9, c[1] - ry * .60), w * .56, w * .34, 4)) & body)
    # the upper lid, in one go, with its wing
    T = lambda u, d=0.: X(u, min(top(u), np.sqrt(max(0., 1 - min(1., abs(u) / 1.16) ** 2.4)) * 1.04) + d)
    if wide: P = [X(-1.04, .50), X(-.52, 1.04), X(.06, 1.22), X(.62, 1.08), X(1.04 + f['over'] / rx * .5, .54)]
    else: P = [T(-1.10, .0), T(-.58, .04), T(.06, .06), T(.66, .05), (c[0] + s * (rx + f['over']), T(1.02)[1] - (.003 if e != 'angry' else -.004))]
    brush(I, P, [.0022, L * .70, L * 1.04, L * 1.02, .0020], .010)
    if f['flick']: lashes(I, X, L, [((.72, min(top(.72), .86) + .02 if not wide else 1.04), (1.30, min(top(1.), .86) + .16 if not wide else 1.14), 1.1)])
    if e not in ('angry', 'pout', 'surprise'): I.ink(I.line([T(-.46, .34), T(.12, .36), T(.74, .30)], [.0006, .0026, .0006]))          # (the fold above it)
    if low: I.ink(I.line([X(u, up(u)) for u in (-1.02, -.55, 0., .55, 1.04)], [.0012, .0046, .0056, .0046, .0012]))
    elif e != 'surprise': I.ink(I.line([X(.30, -1.08), X(.74, -.90), X(1.12, -.50)], [.0006, .0044, .0012]))                             # (below only the outer corner has a line)
    if e == 'sad' and s > 0: I.white(cut(I, X(.72, -1.16), .0092, .0118, .06, 4)); I.ink(I.line([X(.52, -1.10), X(.60, -1.40), X(.86, -1.40), X(.92, -1.12)], [.0010, .0026, .0026, .0010]))
def brow(I, f, s, e):
    di, do, ar = dict(normal=(0, 0, 0), blink=(-.003, -.003, 0), smile=(.008, .004, .006), talk=(.006, .002, 0), surprise=(.030, .026, .008), angry=(-.030, .010, -.008), sad=(.020, -.014, -.006), hurt=(-.024, .004, -.008), happy=(.012, .006, .008), awe=(.026, .020, .008), pout=(-.016, .010, -.004), dot=(.020, .016, .004))[e]; t = f['bt']; hi = f['asym'] * (1 if s > 0 else 0) * (1.9 if e in ('talk', 'surprise') else 1)
    P = lambda q: (s * mix(f['bin'], f['bout'], q), f['by'] + hi + di * (1 - q) + do * q + (f['barch'] + ar) * np.sin(np.pi * (.15 + .75 * q)) - .010 * q * q); I.ink(I.line([P(0), P(.25), P(.6), P(1)], [t * .55, t * 1.02, t * .80, t * .16]))
def mouth(I, f, e):
    x, y, W, L = f['mx'], f['my'], f['mw'], f['lift']; M = lambda u, v: (x + u * W, y + v + L * max(0., u) ** 1.4)
    def open_(rw, rh, up, teeth, tongue):
        top = spline([M(-rw, up), M(-rw * .5, up * .25), M(0, 0), M(rw * .5, up * .30), M(rw, up + .002)], 40); bot = spline([M(rw, up + .002), M(rw * .84, -rh * .52), M(rw * .40, -rh * .96), M(-.06, -rh), M(-rw * .46, -rh * .90), M(-rw * .84, -rh * .48), M(-rw, up)], 60); m = I.poly(np.r_[top, bot]); I.tone(m)
        if tongue: I.light(cut(I, M(-.12, -rh * 1.02), rw * W * .62, rh * tongue, .06, 3) & m)
        if teeth:
            q = int(teeth * I.k); sh = np.zeros_like(m); sh[q:] = m[:-q]; I.white(m & ~sh & I.poly([M(-rw * .84, .1), M(rw * .84, .1), M(rw * .84, -.1), M(-rw * .84, -.1)]))
            if f['gap']: I.tone(I.poly([M(.10, .02), M(.42, .02), M(.40, -.05), M(.13, -.05)]) & m & I.g & ~I.c)       # (a milk tooth is missing)
            if f['fang']: x0 = int(I.px(M(rw * .56, 0))[0]); y0 = int(np.nonzero(m[:, x0])[0][0]); I.white(I.lines_((x0 - .0125 * I.k, y0 + q * .7), (x0 + .0115 * I.k, y0 + q * .7), (x0 + .001 * I.k, y0 + q * 2.35)) & m)     # (one tooth that is a little too pointed)
        I.ink(I.line(np.r_[bot[::6], bot[-1:]], [.0028, .0040, .0044, .0038, .0028])); I.ink(I.line(top[::3], [.0032, .0056, .0050, .0054, .0028])); I.ink(I.line([M(rw * .96, up - .004), M(rw + .16, up + .012)], [.0042, .0010]))
    if e in ('normal', 'blink'): I.ink(I.line([M(-1, .008), M(-.55, -.005), M(0, -.010), M(.55, -.003), M(1, .012)], [.0018, .0050, .0056, .0046, .0014])); I.ink(I.line([M(.92, .003), M(1.12, .019)], [.0030, .0010]))
    elif e == 'smile': open_(1.24 * f['grin'], .058 * f['grin'], .015, .0125, .50)
    elif e == 'happy': open_(1.42 * f['grin'], .070 * f['grin'], .018, .0140, .50)
    elif e == 'awe': open_(.92, .052, .010, .0100, .46)
    elif e == 'talk': open_(.80, .038, .006, .0085, .44)
    elif e == 'surprise': m = cut(I, M(-.05, -.012), .0210, .0270, .06, 9); I.ink(m); I.tone(cut(I, M(-.05, -.012), .0160, .0220, .06, 9)); I.light(I.oval(M(-.05, -.030), .0125, .0095) & cut(I, M(-.05, -.012), .0160, .0220, .06, 9))
    elif e == 'angry': I.ink(I.line([M(-.90, -.012), M(-.42, .000), M(.05, .002), M(.50, -.003), M(.92, -.018)], [.0016, .0054, .0058, .0052, .0016]))
    elif e == 'pout': I.ink(I.line([M(-.40, -.013), M(-.16, .004), M(.14, .005), M(.44, -.014)], [.0014, .0054, .0054, .0014]))
    elif e == 'dot': I.ink(I.line([M(-.52, .000), M(-.26, -.007), M(.0, .001), M(.26, -.007), M(.52, .001)], [.0014, .0044, .0044, .0044, .0014]))
    elif e == 'sad': I.ink(I.line([M(-.70, -.012), M(-.30, .003), M(.06, -.003), M(.42, .003), M(.74, -.018)], [.0014, .0048, .0050, .0048, .0014]))
    else: m = I.poly(spline([M(-.90, .002), M(-.40, .014), M(.40, .012), M(.90, .000), M(.66, -.024), M(0, -.028), M(-.62, -.022), M(-.90, .002)], 90)); I.ink(m); I.white(I.poly(spline([M(-.72, .000), M(-.38, .0076), M(.38, .0060), M(.72, -.002), M(.54, -.0176), M(0, -.0214), M(-.52, -.0160), M(-.72, .000)], 90))); I.ink(I.line([M(-.70, -.006), M(-.1, -.0085), M(.70, -.008)], [.0012, .0022, .0012]))
def _cell(a): e, f, box, cell = a; I = Pad(box, cell); [eye(I, f, s, e) for s in (1, -1)]; [brow(I, f, s, e) for s in (1, -1)]; mouth(I, f, e); I.ink(I.line([(-.0080, -.2145), (.0010, -.2185), (.0095, -.2130)], [.0008, .0028, .0008])); return I.out()
def kidface(box=(-.35, -.47, .70), cell=312, **o):
    from concurrent.futures import ThreadPoolExecutor
    f = {**K0, **o}
    with ThreadPoolExecutor(4) as q: r = list(q.map(_cell, [(e, f, box, cell) for e in KEXPR]))
    W = np.concatenate([np.concatenate(r[i:i + 4], 1) for i in (0, 4, 8)], 0); return Image.fromarray((W * 255 + .5).astype(np.uint8)), [round(float(v), 4) for v in box] + [3]

# ---------------------------------------------------------------- hair: soft clumps that run from the whorl over the head
C0 = np.array([0, .06, -.03], float); _B = body_(); WHORL = (.03, .47, -.20)
def surf(p, out=0.):
    """the skin in the direction of p, seen from the middle of the head; out = how far above it"""
    d = np.array(p, float) - C0; d /= np.linalg.norm(d); lo, hi = .1, .9
    for _ in range(18): m = (lo + hi) / 2; q = (C0 + d * m).astype(F); v = float(_B.f(q[:1], q[1:2], q[2:3])[0]); lo, hi = (m, hi) if v < 0 else (lo, m)
    return tuple(C0 + d * (lo + out))
def arc(p, q, outs, bend=0., side=0.):
    """from one place on the head to another by the shortest way. outs: heights above the skin along it; bend: how far it swings to one side; side: how far its tip turns away"""
    a, b = [np.array(surf(spot(*k) if len(k) == 2 else k), float) - C0 for k in (p, q)]; ra, rb = np.linalg.norm(a), np.linalg.norm(b); a, b = a / ra, b / rb; w = np.arccos(np.clip(a @ b, -1, 1)); c = np.cross(a, b); c /= np.linalg.norm(c) + 1e-9; n = len(outs); P = []
    for i, o in enumerate(outs): t = i / (n - 1); d = (np.sin((1 - t) * w) * a + np.sin(t * w) * b) / np.sin(w) + c * (bend * np.sin(np.pi * t) + side * t ** 3); P.append(surf(C0 + d, o))
    return P
FACE_ = [(-.345, .02), (-.330, .10), (-.27, .18), (-.14, .225), (.14, .225), (.27, .18), (.330, .10), (.345, .02), (.50, .0), (.50, -1), (-.50, -1), (-.50, .0)]
class KidHair(Hair):
    def __init__(s, h=.0085, grow=.028, line=FACE_, low=None):
        super().__init__(h); q = s.c.like(); q.add(body_(grow)); q.cut(prism(line, -.03, .9, .01), .03)
        q.cut(prism([(-.5, .03), (.5, .03), (.5, -1), (-.5, -1)], -.15, .9, .01), .05)
        if low is not None: q.cut(func(lambda x, y, z: y - F(low), [-.6, -.9, -.6], [.6, low + .05, .6]), .03)
        s.c.join(q)
    def fall(s, path, w, t, both=False, p=1.7, k=.014, core=(0, .06, -.03), hang=False):
        """a clump along [(angle, height, above the skin), ...]; hang: below the ears it falls straight down, whatever the head does there"""
        for m in ((1, -1) if both else (1,)): s.lock([(lambda q: (q[0], y, q[2]))(spot(a * m, max(y, -.15) if hang else y, o)) for a, y, o in path], w, t, p=p, k=k, core=core)
        return s
    def sweep(s, q, outs, w, t, p=WHORL, bend=0., side=0., k=.014, pw=1.7, core=(0, .06, -.03)): s.lock(arc(p, q, outs, bend, side), w, t, p=pw, k=k, core=core); return s
T_ = [.020, .034, .036, .028, .005]
def hair0(h):
    """short, and dried by a pillow"""
    H = KidHair(h, low=-.28); f, g = H.fall, H.sweep
    # the back and the sides, down to the nape
    for a, y, b in ((180, -.265, .0), (155, -.27, .05), (206, -.26, -.05), (130, -.25, .06), (232, -.25, -.06)): g((a, y), [.022, .054, .066, .060, .054, .082], [.05, .090, .092, .084, .060, .005], [.03, .042, .044, .040, .030, .005], bend=b * .5, side=b * 1.6)
    for s in (1, -1): f([(s * 56, .44, .02), (s * 82, .30, .058), (s * 100, .15, .064), (s * 112, .03, .060), (s * 124, -.10, .052)], [.04, .078, .076, .056, .005], T_); f([(s * 96, .42, .02), (s * 112, .26, .054), (s * 117, .06, .062), (s * 117, -.11, .056), (s * 114, -.235, .044)], [.05, .080, .080, .058, .005], T_)
    # the fringe and the hair before the ears, from under the mask
    f([(44, .45, .02), (60, .31, .054), (70, .14, .058), (73, -.03, .042), (68, -.185, .016)], [.04, .062, .060, .044, .005], T_); f([(-46, .45, .02), (-62, .31, .054), (-71, .14, .058), (-74, -.02, .042), (-70, -.165, .016)], [.04, .062, .060, .044, .005], T_)
    for q, w in (([(20, .47, .025), (36, .35, .052), (47, .21, .056), (51, .095, .048), (47, .000, .034)], .060), ([(-16, .47, .025), (-31, .35, .052), (-45, .21, .056), (-52, .095, .048), (-56, .008, .032)], .058), ([(-8, .475, .03), (-17, .36, .056), (-27, .23, .062), (-34, .125, .054), (-40, .046, .040)], .062), ([(12, .475, .03), (21, .36, .056), (29, .22, .062), (30, .115, .054), (22, .044, .042)], .064), ([(-1, .48, .035), (-5, .37, .060), (-10, .24, .068), (-17, .145, .060), (-25, .072, .044)], .062), ([(6, .48, .035), (8, .37, .060), (9, .24, .068), (4, .145, .060), (-6, .070, .044)], .064)): f(q, [.034, w, w, w * .72, .005], T_)
    # over the crown, some of it standing the way it was slept on
    for (a, y), o, b, s in (((66, .150), .128, -.12, -.16), ((-62, .165), .122, .12, .16), ((100, .120), .150, -.06, -.20), ((-98, .105), .150, .08, .24), ((134, .090), .140, .08, .20), ((-140, .100), .142, -.08, -.20), ((174, .080), .132, .04, .14), ((34, .330), .062, .08, .0), ((-30, .335), .062, -.06, .0), ((2, .350), .064, .03, .0)): g((a, y), [.026, .058, .078, .090, o], [.045, .088, .094, .064, .004], [.026, .042, .044, .032, .004], bend=b, side=s)
    # slept on: a tuft at the crown that will not lie down
    for q, w in (([(.02, .475, -.17), (.055, .565, -.185), (.115, .625, -.165), (.190, .640, -.120)], .056), ([(-.03, .480, -.20), (-.060, .560, -.235), (-.125, .600, -.245), (-.195, .585, -.225)], .050), ([(.03, .470, -.24), (.055, .545, -.300), (.075, .580, -.375), (.085, .565, -.450)], .052), ([(.07, .478, -.16), (.150, .530, -.140), (.225, .535, -.110), (.290, .500, -.090)], .046)): H.lock(q, [.050, w, w * .70, .004], [.034, .034, .022, .004], p=1.7)
    return H
def hair1(h):
    """to the shoulders, the ends turned outward"""
    H = KidHair(h, low=-.36); f, g = H.fall, H.sweep
    for a, L, o in ((180, -.500, .020), (158, -.476, .012), (202, -.488, .024), (136, -.506, .022), (224, -.494, .014), (116, -.482, .026), (244, -.500, .022)): j = ((a * 5) % 11 - 5) * .6; f([(a, .44, .02), (a, .30, .052), (a, .06, .062), (a + j, -.16, .056), (a + j, -.35, .024), (a + j * 2, L + .02, o + .050)], [.05, .090, .096, .092, .070, .005], [.03, .044, .046, .042, .032, .006], hang=True)
    for a, L, o in ((169, -.522, .040), (127, -.526, .046), (233, -.522, .044)): f([(a, .10, .062), (a, -.12, .066), (a, -.35, .034), (a + 4, L, o)], [.03, .046, .040, .004], [.02, .030, .024, .004], hang=True)
    for s, L in ((1, -.490), (-1, -.472)): f([(s * 46, .45, .02), (s * 62, .31, .050), (s * 72, .11, .054), (s * 76, -.11, .044), (s * 77, -.29, .020), (s * 72, L + .055, .058)], [.04, .060, .062, .056, .044, .004], [.022, .034, .036, .034, .026, .005], hang=True); f([(s * 72, .43, .02), (s * 90, .28, .056), (s * 97, .06, .064), (s * 98, -.16, .056), (s * 97, -.33, .030), (s * 100, L + .01, .088)], [.04, .080, .088, .084, .062, .005], [.024, .040, .042, .040, .032, .006], hang=True)
    # the fringe: broad soft clumps that lean on each other, with small gaps between their ends
    t = [.020, .034, .036, .032, .016]
    for q, w, e in (([(21, .47, .025), (37, .35, .052), (47, .21, .055), (52, .095, .046), (52, .000, .030)], .060, .016), ([(-21, .47, .025), (-37, .35, .052), (-47, .21, .055), (-52, .095, .046), (-54, .004, .030)], .060, .016), ([(13, .475, .03), (25, .36, .055), (34, .21, .060), (37, .115, .052), (34, .040, .038)], .066, .020), ([(-13, .475, .03), (-25, .36, .055), (-33, .21, .060), (-36, .115, .052), (-39, .036, .038)], .066, .020), ([(5, .48, .035), (12, .37, .060), (18, .22, .066), (19, .125, .057), (14, .054, .042)], .068, .022), ([(-7, .48, .035), (-12, .37, .060), (-17, .22, .066), (-20, .125, .057), (-25, .052, .042)], .068, .022), ([(0, .48, .036), (1, .37, .062), (1, .24, .071), (-2, .140, .062), (-8, .066, .046)], .060, .018)): f(q, [.034, w, w, w * .88, e], t, p=1.9)
    for (a, y), o, b, s in (((62, .100), .084, -.10, .0), ((-60, .115), .084, .10, .0), ((96, .040), .092, -.05, .05), ((-94, .050), .092, .06, -.05), ((130, .030), .090, .05, .06), ((-134, .040), .090, -.05, -.06), ((174, .020), .088, .03, .05), ((30, .340), .058, .05, .0), ((-28, .340), .058, -.05, .0), ((1, .350), .062, .0, .0)): g((a, y), [.026, .056, .070, .076, o], [.045, .092, .098, .074, .006], [.026, .040, .042, .034, .006], bend=b, side=s)
    H.lock([(.05, .49, -.16), (.10, .560, -.13), (.17, .588, -.08), (.225, .560, -.03)], [.034, .032, .022, .004], [.022, .020, .014, .004], p=1.7); return H

def hair2(h):
    """the younger sister: cut even over the brows, to the jaw"""
    H = KidHair(h, low=-.34); f, g = H.fall, H.sweep
    for a, L in ((180, -.400), (157, -.388), (203, -.392), (135, -.404), (225, -.396), (115, -.390), (245, -.402)): f([(a, .44, .02), (a, .30, .052), (a, .06, .064), (a, -.16, .058), (a, -.31, .030), (a, L, .002)], [.05, .092, .098, .094, .076, .014], [.03, .044, .046, .042, .034, .010], hang=True)
    f([(46, .45, .02), (62, .31, .050), (71, .11, .054), (74, -.11, .044), (74, -.27, .018), (70, -.375, -.004)], [.04, .062, .064, .060, .048, .010], [.022, .034, .036, .034, .026, .008], both=True, hang=True); f([(72, .43, .02), (90, .28, .056), (97, .06, .066), (98, -.16, .058), (97, -.30, .030), (94, -.392, .002)], [.04, .080, .088, .084, .068, .012], [.024, .040, .042, .040, .032, .010], both=True, hang=True)
    t = [.020, .034, .036, .030, .007]
    for q, w in (([(21, .47, .025), (37, .35, .052), (48, .21, .055), (54, .095, .046), (57, -.005, .030)], .062), ([(-21, .47, .025), (-37, .35, .052), (-48, .21, .055), (-54, .095, .046), (-58, -.005, .030)], .062), ([(12, .475, .03), (24, .36, .055), (33, .21, .060), (37, .115, .052), (40, .030, .040)], .070), ([(-13, .475, .03), (-24, .36, .055), (-33, .21, .060), (-37, .115, .052), (-38, .030, .040)], .070), ([(5, .48, .035), (11, .37, .060), (17, .22, .066), (20, .125, .057), (22, .046, .044)], .072), ([(-6, .48, .035), (-11, .37, .060), (-17, .22, .066), (-19, .125, .057), (-17, .040, .044)], .072), ([(0, .48, .036), (0, .37, .062), (1, .24, .071), (3, .140, .062), (6, .056, .048)], .068)): f(q, [.034, w, w * 1.04, w * .86, .007], t, p=1.8)
    for (a, y), o, b, s in (((62, .060), .076, -.08, .0), ((-60, .070), .076, .08, .0), ((96, .0), .080, -.04, .0), ((-94, .010), .080, .04, .0), ((132, -.02), .080, .04, .0), ((-134, -.01), .080, -.04, .0), ((178, -.03), .080, .0, .0), ((34, .200), .072, -.05, .0), ((-34, .205), .072, .05, .0), ((1, .230), .080, .0, .0)): g((a, y), [.026, .056, .070, .074, o], [.045, .092, .098, .078, .008], [.026, .040, .042, .034, .007], bend=b, side=s)
    H.lock([(.0, .485, -.10), (.030, .572, -.075), (.092, .622, -.015), (.150, .592, .055)], [.034, .028, .018, .003], [.020, .017, .012, .003], p=1.7); return H

# the sleep mask, pushed up to the hair: two sleeping eyes, and a strap that presses the hair flat
def sleepmask(H, h, y=.372, out=.052, tilt=-45, colour='#1f8088'):
    c = Clay([-.48, .05, -.60], [.48, .62, .60], h); R0 = rotm(tilt, 0, 0); o = np.array(spot(0, y, 0), F) + R0 @ np.array([0, 0, out], F)
    def lens(x, y, z, g=0., a0=-.024, a1=.024):
        x, y, z = np.broadcast_arrays(x, y, z); q = np.stack([x - o[0], y - o[1], z - o[2]], -1) @ R0; u, v = q[..., 0], q[..., 1]; w = q[..., 2] + 1.12 * u ** 2 + 1.1 * v ** 2; a = (np.sqrt(((np.abs(u) - .118) / .128) ** 2 + ((v - .002) / .092) ** 2) - 1) * .092; a = smin(a, np.sqrt((u / .10) ** 2 + ((v - .014) / .056) ** 2) * .056 - .056, .03) - g; return smax(a, np.maximum(a0 - w, w - a1), .022)
    lo, hi = [-.30, .16, .05], [.30, .60, .52]; c.add(func(lens, lo, hi)); H.c.cut(func(lambda x, y, z: lens(x, y, z, .004, -.018, .30), [-.32, .14, .0], [.32, .62, .64]), .012)
    for m in (1, -1): p = [spot(m * a, yy, oo) for a, yy, oo in ((44, .352, .058), (54, .338, .064), (66, .318, .064), (80, .290, .058), (96, .255, .040))]; c.add(Lock(p, [.022], [.010], core=(0, .24, -.04), p=2.6, n=24), .006); H.c.cut(Lock([spot(m * a, yy, oo + .030) for a, yy, oo in ((40, .358, .058), (54, .338, .064), (66, .318, .064), (78, .294, .062))], [.026, .026, .024, .012], [.036, .036, .032, .010], core=(0, .24, -.04), p=2.4, n=20), .014)
    def eyes(P, N, k, col):
        q = (P - o) @ R0; u, v = q[:, 0], q[:, 1]; f = (N @ R0)[:, 2] > .35; L_ = []; U = np.stack([u, v, 0 * u], 1)
        for s in (1, -1): L_.append(np.where(f, pen(U, [(s * .064, .010), (s * .090, -.014), (s * .118, -.022), (s * .147, -.014), (s * .173, .010)], .0085, axes=(0, 1), taper=.4), -1))
        w = lines(*L_); col = over(col, -w, '#fff4dc', .003); a = (np.sqrt(((np.abs(u) - .118) / .128) ** 2 + ((v - .002) / .092) ** 2) - 1) * .092; return col, np.where(f & (np.sin(np.arctan2(v, np.abs(u) - .118) * 15) > -.2), edge(a + .014, .0026), -1.)
    return c, cloth(colour, draw=eyes, edge=.3, size=.04)
