"""The grown-ups, drawn by the same hand as the children: a round soft head with no bone showing, a nose one sees from the side only, a heavy upper lid, light that comes back from below.
Smaller eyes and a longer face make them older; what tells them apart is the jaw, the brows, the lids and the mouth, with as few wrinkles as will do. Units: the head's (chin to crown = 1)."""
from parts import *
from kid import Pad, KEXPR, cut, window, brush, star, lashes, mouth as kidmouth
from face import SIGN

# ---------------------------------------------------------------- the head. The words are those of skull() (parts.py), so that hair, hats and glasses fit as before
GH = dict(ex=.140, ey=-.060, ny=-.178, nz=.424, nr=.026, bridge=1., nhump=0., cheek=.10, eary=-.075, square=0.)
def grownhead(h=.0085, **o):
    o = {**H0, 'hollow': 0, **GH, **o}; w, j, ch, L, cy, sq, F_ = o['w'], o['jaw'], o['chin'], o['long'], o['chiny'], o['square'], o['fz']; c = Clay([-.56, -.92, -.58], [.56, .60, .64], h); Y = lambda y: y - L * step(.05, -.4, np.float32(y)) * .5
    m1, m3 = (ch * 1.35 + j * .80) / 2, (j * 1.08 + w * .985) / 2; c.add(ball((0, .13, -.05), (w, o['top'], o['back'])))
    c.add(loft([[Y(-.492) + cy, 0, .150, ch * .42, .082, .10, 2.0], [Y(-.466) + cy, 0, .132, ch * .95, .146, .17, 2.0 + sq * .5], [Y(-.420) + cy * .8, 0, .100, m1, .208, .22, 2.05 + sq], [Y(-.350) + cy * .4, 0, .058, j * .93, .276, .27, 2.1 + sq], [Y(-.270), 0, .026, j * 1.03, .326 + F_ * .5, .30, 2.12 + sq * .7], [Y(-.185), 0, .008, m3, .358 + F_, .33, 2.15 + sq * .3],
                [-.095, 0, 0, w * .985, .373 + F_, .36, 2.2], [.010, 0, -.004, w, .379 + F_, .385, 2.25], [.110, 0, -.010, w * .985, .377 + F_, .40, 2.2], [.210, 0, -.020, w * .94, .358 + F_, .40, 2.15], [.300, 0, -.030, w * .845, .318, .378, 2.1]], ends=.05), .05)
    for s in (1, -1): c.push(ball((s * o['ex'], o['ey'] + .004, .374 + F_), (.052, .034, .020)), .007, .070); c.push(ball((s * w * .60, -.236, .248 + F_ * .5), (.032, .026, .030)), -o['cheek'] * .12, .088)
    nz, ny, r, b = o['nz'] + F_, o['ny'], o['nr'], o['bridge']
    if b: c.add(tube([(0, o['ey'] + .010, .368 + F_), (0, (o['ey'] + ny) / 2, (.374 + F_ + nz) / 2 - .006 + o['nhump']), (0, ny + r * .35, nz - r * .60)], [.012 * b, .015 * b, r * .74]), .045)
    c.add(ball((0, ny, nz - r * .55), (r, r * .84, r)), .042); c.add(cone((0, -.34, -.03), (0, -.92, o['lean'] - .06), o['neck'], o['neck'] * 1.08), .06)
    if o['ear']:
        e = o['ear']
        for s in (1, -1):
            q = Clay([-.12, -.2, -.14], [.12, .2, .14], h); q.add(ball((0, .018, 0), (.030, .100, .066))); q.add(ball((0, -.072, .008), (.026, .040, .038)), .03); q.cut(ball((.035, .021, .012), (.024, .066, .037)), .015); R = rotm(6, o['eara'], -7); at = np.array([w * 1.0, o['eary'], -.02], F)
            def g(x, y, z, q=q, s=s, R=R, at=at): x, y, z = np.broadcast_arrays(x * s, y, z); P = np.stack([x - at[0], y - at[1], z - at[2]], -1) @ R / e; return q.get(P.reshape(-1, 3)).reshape(x.shape) * e
            c.add(func(g, [min(s * (w - .1), s * (w + .16)), o['eary'] - .2, -.2], [max(s * (w - .1), s * (w + .16)), o['eary'] + .2, .16]), .02)
    c.o = o; c.light = lambda P, N: grownlight(P, N, o); return c
def grownlight(P, N, o):
    """the light falls as on an egg; only the nose keeps a little of its own shape"""
    x, y, z = P.T; w = o['w']; E = np.stack([x / (w * 1.06) ** 2, (y + .02) / .62 ** 2, (z + .03 - o['fz'] * .5) / .41 ** 2], 1); E /= np.linalg.norm(E, axis=1)[:, None]
    k = .90 * step(-.04, .12, z) * step(-.05, .35, N[:, 2]) * (1 - step(w * .93, w * 1.02, np.abs(x))) * (1 - .50 * np.exp(-((x / (o['nr'] * 1.3)) ** 2 + ((y - o['ny'] - .012) / .045) ** 2))); n = N * (1 - k)[:, None] + E * k[:, None]; return (n / np.linalg.norm(n, axis=1)[:, None]).astype(F)

# ---------------------------------------------------------------- the skin
def grownskin(h, warm='#ee8672', blush=.50, shy=0, nose=.42, age=0, stubble=None, draw=None, freckles=0):
    """shy: the strokes one draws on a cheek that blushes; age: 0 none, 1 the fold beside the mouth, 2 crow's feet too, 3 a forehead that has thought a lot"""
    def f(P, N, c):
        o = c['clay'].o; w, L = o['w'], o['long'] * .35; x, y, z = P.T; ax = np.abs(x); fr = z > .05; col = flat(h, len(P)); on = lambda d, k, e=.0042: k * (1 - step(-e, e, np.where(fr, d, 1.))); u0, v0 = w * .64, -.214 - L * .5; g = lambda pts, wd: pen(P, pts, wd, axes=(0, 1), taper=.45) - 1. * (~fr); ink = np.full(len(P), -1., F)
        for s in (1, -1):
            col = tint(col, on(dab(P, (s * u0, v0 + (.003 if s > 0 else 0)), .054, .034, s * 7, 2 + s), blush), warm)
            if shy:
                for u, v, l in ((-.028, .002, .015), (-.003, .0, .019), (.022, .003, .015)): col = tint(col, np.where(fr, step(-.0016, .0016, pen(P, [(s * (u0 + u + l * .34), v0 + v + l * .62), (s * (u0 + u - l * .34), v0 + v - l * .62)], .0036, axes=(0, 1), taper=.45)), 0) * .70, '#dd5a52')
        col = tint(col, on(dab(P, (.002, o['ny'] + .004), o['nr'] * .92, o['nr'] * .62, 10, 5, .14), nose), warm); col = tint(col, .34 * step(w * .95, w * 1.04, ax) * (np.abs(y - o['eary']) < .16), warm); col = tint(col, .28 * step(-.48, -.56, y + L), '#c98068')
        if stubble: col = tint(col, stubble[1] * step(-.262, -.300, y + .10 * np.cos(x * 9.) - .10) * (z > -.10) * step(-.60, -.50, y), stubble[0])
        if freckles:
            for i, (u, v, r) in enumerate(((.150, -.176, .0056), (.182, -.166, .0050), (.206, -.186, .0056), (.170, -.196, .0046))): col = tint(col, sum(on(np.hypot(x - s * u, (y - v) * 1.15) - r, .60, .0030) for s in (1, -1)), '#b85f40')
        ex, ey = o['ex'], o['ey']
        for s in (1, -1):
            if age >= 1: ink = np.maximum(ink, g([(s * .080, -.232 - L), (s * .104, -.262 - L), (s * .108, -.304 - L)], .0034))
            if age >= 2: ink = np.maximum(ink, np.maximum(g([(s * (ex + .084), ey - .004), (s * (ex + .108), ey + .008)], .0028), g([(s * (ex + .086), ey - .022), (s * (ex + .112), ey - .023)], .0028)))
            if o['ear']: e = o['ear']; ink = np.maximum(ink, pen(P, [(s * (w + .031 * e), o['eary'] + .062 * e, .034), (s * (w + .047 * e), o['eary'] + .020 * e, .022), (s * (w + .037 * e), o['eary'] - .036 * e, .028)], .0056))
        if age >= 3: ink = np.maximum(ink, np.maximum(g([(-.088, .150), (-.020, .160), (.060, .153)], .0028), g([(-.052, .184), (.010, .190), (.066, .185)], .0024)))
        if draw: col, ink = draw(P, N, c, col, ink)
        return wash(col, P, N, c, (0, 1, .2), .09, .30, .08, cool='#a8605e'), ink
    return f

# ---------------------------------------------------------------- the face, drawn
G0 = dict(ex=.140, ey=-.060, rx=.0440, ry=.0560, wob=.03, sq=2.12, white=.0200, lid=.0150, flat=.06, slope=0., low=0., over=.018, flick=0, fold=1, bag=0, glee=0, pupil=.40, sign='square', lamp=.0215, lx=-.0115, ly=.0175,
          by=.036, bin=.072, bout=.206, bt=.0115, barch=.012, bang=0., bushy=0, blen=1., asym=.0, mx=.004, my=-.302, mw=.056, lift=.004, curve=0., smirk=0., gap=0, fang=0, grin=1., nw=.020, ny=-.178)
def lamp(I, inside, c, w, sign, tilt=-6.):
    """the button in the eye (face.py: SIGN); the part of the window that is out comes on again when they are freed"""
    a = tilt * D; at = lambda P: [(c[0] + (x * np.cos(a) - y * np.sin(a)) * w, c[1] + (x * np.sin(a) + y * np.cos(a)) * w * 1.06) for x, y in P]; lit = np.zeros_like(inside)
    for p in SIGN[sign]: lit |= I.poly(at(p))
    I.lay(I.poly(at(SIGN['square'][0])) & inside & ~lit, 1, 0, 1); I.spark(lit & inside)
def eye(I, f, s, e):
    rx, ry, W, L, sd = f['rx'], f['ry'], f['white'], f['lid'], 11 if s > 0 else 23; c0 = (s * f['ex'], f['ey']); R = rx + W; X = lambda u, v: (c0[0] + s * u * R, c0[1] + v * ry)
    if e == 'smile' and f['glee']: e = 'happy'
    if e == 'hurt' and s > 0: e = 'squeeze'
    if e == 'blink':
        brush(I, [X(-1.04, -.10), X(-.55, -.46), X(.08, -.58), X(.66, -.44), X(1.16, -.06)], [.0020, L * .62, L * .86, L * .80, .0020], .009)
        if f['flick']: lashes(I, X, L, [((.58, -.50), (.90, -.80), 1.), ((.92, -.28), (1.26, -.46), .9)])
        return
    if e == 'happy':
        brush(I, [X(-1.04, -.58), X(-.58, -.02), X(.02, .20), X(.62, .0), X(1.12, -.56)], [.0022, L * .76, L * 1.02, L * .84, .0022], .008)
        if f['flick']: lashes(I, X, L, [((.76, -.10), (1.14, .12), 1.)])
        return
    if e == 'dot': I.ink(cut(I, (c0[0] - s * .004, c0[1] - ry * .10), .0140, .0190, .05, sd)); I.spark(I.oval((c0[0] - s * .004 - .0034, c0[1] - ry * .10 + .0066), .0034, .0040)); return
    if e == 'squeeze': brush(I, [X(-.96, .26), X(-.28, .08), X(.40, -.14), X(.98, -.40)], [.0016, L * .84, L * .90, .0030]); I.ink(I.line([X(-.92, -.64), X(-.28, -.50), X(.42, -.34), X(.94, -.32)], [.0014, L * .54, L * .62, .0020])); return
    flat, low, slope, k, o = f['flat'], f['low'], f['slope'], 1., 0.
    if e == 'smile': low, flat = low + .32, flat - .03
    if e == 'talk': flat -= .03
    if e == 'surprise': flat, k, slope, low = 0., .80, slope * .3, 0.; W = W * 1.35
    if e == 'awe': flat, k, slope, low = 0., 1.04, slope * .3, 0.
    if e == 'angry': flat, slope = flat + .07, max(slope, 0) + .46
    if e == 'sad': flat, slope = flat + .04, min(slope, 0) - .52
    if e == 'pout': flat, slope, o = flat + .26, slope + .10, .20
    if e == 'hurt': low, flat, slope = .40, .24, .30
    wide = e in ('surprise', 'awe'); R = rx + W; sharp = e in ('angry', 'sad')
    up = lambda u: -1 + low * 1.30 - .34 * u * u                                    # the lower lid
    top = lambda u: 1 - flat * 1.6 + slope * .5 * u * (1 if sharp else abs(u) ** .5) if (flat or slope) else 9.
    lidpoly = I.poly([X(-2.4, -3), X(2.4, -3)] + [X(u, min(top(u), 1.7)) for u in np.linspace(2.4, -2.4, 30)]) if not wide else np.ones((I.n, I.n), bool)
    floor = I.poly([X(-2.6, 3), X(2.6, 3)] + [X(u, up(u)) for u in np.linspace(2.6, -2.6, 30)]) if low else np.ones((I.n, I.n), bool)
    I.white(cut(I, (c0[0], c0[1] + ry * .03), R, ry * (1.10 if e == 'surprise' else .96), f['wob'], sd + 5, s * 3, 2.) & lidpoly & floor)
    c = (c0[0] + o * rx, c0[1]); body = cut(I, c, rx * k, ry * k, f['wob'], sd, s * 4, f['sq']) & lidpoly & floor; I.ink(body); iris = cut(I, (c[0], c[1] - .0010), rx * k - .0054, ry * k - .0058, f['wob'], sd, s * 4, f['sq']) & lidpoly & floor; I.tone(iris)
    I.light(cut(I, (c[0] + rx * .10, c[1] - ry * k * .58), rx * k * .52, ry * k * .19, .10, sd + 2, 0, 2.) & iris)          # (the light that comes back from below)
    dy = (.003 if low else 0) - (.012 if sharp else 0) - (.008 if e == 'hurt' else 0) - (.016 if e == 'pout' else 0) - max(0, flat - .10) * ry * .9; w = f['lamp'] * (1.05 if e == 'surprise' else 1.)
    if f['sign'] == 'square':
        I.ink(cut(I, (c[0], c[1] + ry * .02), rx * k * f['pupil'], ry * k * (f['pupil'] + .03), .05, sd + 1) & iris); q = (c[0] + f['lx'], c[1] + f['ly'] + dy)
        if e == 'awe': I.spark(I.poly(star(q, w * 1.02, .34, 4, -6)) & body); I.spark(I.poly(star((c[0] - f['lx'] * 1.25, c[1] - ry * .36), w * .56, .36, 4, 8)) & body)
        else: I.spark(I.poly(window(q, w, w * 1.12)) & body); I.spark(I.oval((c[0] - f['lx'] * 1.25, c[1] - ry * k * .36 + dy * .3), w * .26, w * .29) & body)
    else: q = (c[0] + f['lx'], c[1] + f['ly'] + dy * .8); I.ink(I.poly(window(q, w * 1.24, w * 1.30)) & iris); lamp(I, iris, q, w, f['sign'])
    # the upper lid, in one go, with its wing
    T = lambda u, d=0.: X(u, min(top(u), np.sqrt(max(0., 1 - min(1., abs(u) / 1.10) ** 2.3)) * 1.03) + d)
    if wide: P = [X(-1.02, .44), X(-.52, 1.00), X(.06, 1.18), X(.60, 1.02), X(1.04 + f['over'] / R * .5, .48)]
    else: P = [T(-1.05, .0), T(-.56, .04), T(.06, .06), T(.64, .05), (c0[0] + s * (R + f['over']), T(.98)[1] - (.003 if e != 'angry' else -.004))]
    brush(I, P, [.0022, L * .72, L * 1.06, L * 1.04, .0020], .009)
    if f['flick']: v = min(top(.72), .84) if not wide else 1.02; lashes(I, X, L, [((.70, v + .03), (1.22, v + .20), 1.1)] + ([((.92, v - .24), (1.36, v - .16), .9)] if f['flick'] > 1 else []))
    if f['fold'] and not sharp and e not in ('pout', 'surprise'): I.ink(I.line([T(-.50, .32), T(.10, .35), T(.70, .30)], [.0006, .0026, .0006]))
    if low: I.ink(I.line([X(u, up(u)) for u in (-.98, -.55, 0., .55, 1.00)], [.0012, .0038, .0046, .0040, .0012]))
    elif e != 'surprise': I.ink(I.line([X(.22, -1.02), X(.66, -.86), X(1.02, -.44)], [.0006, .0040, .0012]))
    if f['bag'] and e != 'surprise': b = f['bag']; I.ink(I.line([X(-.50, -1.22 - b * .5), X(.05, -1.36 - b), X(.60, -1.16 - b * .5)], [.0006, .0028, .0008]))
def brow(I, f, s, e):
    di, do, ar = dict(normal=(0, 0, 0), blink=(-.003, -.003, 0), smile=(.008, .004, .006), talk=(.006, .002, 0), surprise=(.030, .026, .008), angry=(-.026, .010, -.008), sad=(.020, -.014, -.006), hurt=(-.022, .004, -.008), happy=(.012, .006, .008), awe=(.026, .020, .008), pout=(-.014, .010, -.004), dot=(.020, .016, .004))[e]; t = f['bt']; hi = f['asym'] * (1 if s > 0 else 0) * (1.9 if e in ('talk', 'surprise') else 1)
    P = lambda q: (s * mix(f['bin'], f['bout'], q), f['by'] + hi + di * (1 - q) + do * q - f['bang'] * (.55 - q) + (f['barch'] + ar) * np.sin(np.pi * (.15 + .75 * q)) - .010 * q * q)
    if f['bushy']:                                          # pale brows: a small cloud of hairs with a line round it
        r = np.random.RandomState(5); n = f['bushy']; S = []
        for i in range(n): q = (i + .5) / n; a = P(q); l = (.046 + .010 * r.rand()) * f['blen']; an = mix(40, -16, q) * D; S.append([(a[0] - s * l * .30, a[1] - t * .10), (a[0] + s * np.cos(an) * l * .35, a[1] + np.sin(an) * l * .35), (a[0] + s * np.cos(an) * l, a[1] + np.sin(an) * l)])
        root = [P(0), P(.33), P(.66), P(.95)]; I.ink(I.line(root, [t * .60 + .0040, t * .82 + .0040, t * .70 + .0040, .0050]))
        for p in S: I.ink(I.line(p, [t * .60 + .0036, t * .66 + .0036, .0040]))
        I.white(I.line(root, [t * .60, t * .82, t * .70, .0014]))
        for p in S: I.white(I.line(p, [t * .60, t * .66, .0012]))
        for p in S[1:-1]: I.ink(I.line([(p[0][0] + s * .010, p[0][1] - t * .25), (p[1][0] - s * .002, p[1][1] + t * .02)], [.0005, .0016]))
    else: I.ink(I.line([P(0), P(.25), P(.6), P(1)], [t * .55, t * 1.02, t * .80, t * .16]))
def mouth(I, f, e):
    x, y, W = f['mx'], f['my'], f['mw']; M = lambda u, v: (x + u * W, y + v)
    if e in ('normal', 'blink') and f['smirk']: k = f['smirk']; I.ink(I.line([M(-1, .002), M(-.45, -.006), M(.20, -.002 + k * .25), M(1, k)], [.0016, .0050, .0056, .0026])); I.ink(I.line([M(.94, k - .009), M(1.14, k + .014)], [.0022, .0040]))
    elif e in ('normal', 'blink') and f['curve']: k = f['curve']; I.ink(I.line([M(-1, k), M(-.5, k * .10), M(0, -.001), M(.5, k * .12), M(1, k * 1.05)], [.0016, .0048, .0054, .0046, .0014]))
    else: kidmouth(I, {**f, 'fang': f['fang'], 'gap': f['gap']}, e)
def _cell(a):
    e, f, box, cell = a; I = Pad(box, cell); [eye(I, f, s, e) for s in (1, -1)]; [brow(I, f, s, e) for s in (1, -1)] if f['bt'] else None; mouth(I, f, e); w, y = f['nw'], f['ny'] - f['nw'] * .80
    if w: I.ink(I.line([(-w * .52, y + .0035), (-w * .05, y - .0018), (w * .56, y + .0045)], [.0008, .0030, .0008]))
    return I.out()
def grownface(box=(-.35, -.47, .70), cell=256, **o):
    from concurrent.futures import ThreadPoolExecutor
    f = {**G0, **o}
    with ThreadPoolExecutor(4) as q: r = list(q.map(_cell, [(e, f, box, cell) for e in KEXPR]))
    W = np.concatenate([np.concatenate(r[i:i + 4], 1) for i in (0, 4, 8)], 0); return Image.fromarray((W * 255 + .5).astype(np.uint8)), [round(float(v), 4) for v in box] + [3], f
def soft(face, iris2, mouth2='#ea8f88', pen='#2e1c2a'):
    """what the game needs to paint a face of this kind (gfx.js: R.paint, kid)"""
    f = face[2]; return dict(iris2=iris2, mouth2=mouth2, pen=pen, split=round((f['ey'] - f['ry'] * 1.3 + f['my']) / 2, 4), ey=f['ey'], ry=f['ry'])
