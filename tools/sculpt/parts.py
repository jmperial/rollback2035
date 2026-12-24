"""The parts of a person: skull, hair, hands, shoes, clothes; and how paint is laid on them."""
from sdf import *

# ---------------------------------------------------------------- paint
INK = rgb('#1b1424')
def wash(col, P, N, c, brush=(0, 1, 0), size=0.05, k=1., edge=0.5, cool='#3c2f6e', top='#fff0d0', seed=0):
    """flat colour laid on with a broad brush: strokes along `brush`, darker in the hollows, dry highlights on the edges. Works in the figure's metres"""
    W, n = c['W'], c['WN']; b = np.array(brush, F); b = b / np.linalg.norm(b); a = np.cross(b, [0.31, 0.2, 0.93]); a /= np.linalg.norm(a); e = np.cross(a, b); u, v, w = W @ a / size, W @ b / (size * 3.6), W @ e / size
    q = noise(u + seed, v, w + 7) * 0.62 + noise(u * 2.3 + 5, v * 2.1 + seed, w * 2.3) * 0.38; s = step(0.40, 0.46, q) * 0.5 + step(0.56, 0.61, q) * 0.5
    col = col * (0.93 + 0.1 * k * s)[:, None]; g = np.clip(n[:, 1] * 0.5 + 0.5, 0, 1); col = tint(col, 0.10 * k * step(0.62, 1, g), top); col = col * (0.86 + 0.14 * step(0.0, 0.42, g))[:, None]
    sh = np.clip(1 - c['ao'], 0, 1); d = step(0.10, 0.24, sh + (q - 0.5) * 0.14) * 0.45 + step(0.3, 0.5, sh + (q - 0.5) * 0.14) * 0.55; col = mix(col, col * (rgb(cool) * 0.8 + 0.28), (d * 0.75 * k)[:, None])
    r = np.clip(-c['fine'] - 0.10, 0, 1) * step(0.44, 0.60, noise(u * 1.9 + 3, v * 2.6, w * 1.9)); col = tint(col, np.clip(r * 6 * edge, 0, 0.42), top); return col
def flat(h, n): return np.tile(rgb(h), (n, 1))
def cloth(h, brush=(0, 1, 0), size=0.05, edge=0.6, draw=None, k=1., cool='#3c2f6e', seed=0):
    """draw(P, N, c, col) -> col, ink adds patterns and seams"""
    def f(P, N, c):
        col = flat(h, len(P)) if isinstance(h, str) else h(P, N, c); ink = np.full(len(P), -1., F)
        if draw: col, ink = draw(P, N, c, col)
        return wash(col, P, N, c, brush, size, k, edge, cool, seed=seed), ink
    return f
def over(col, m, h, soft=0.0015):
    """a colour where the distance m is below zero"""
    return tint(col, 1 - step(-soft, soft, m), h) if isinstance(h, str) else mix(col, h, (1 - step(-soft, soft, m))[:, None])
_font = None
def sign(text, px=256, font='/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', fat=.0):
    """letters as a distance (1 = the height of the picture)"""
    from PIL import ImageDraw, ImageFont
    f = ImageFont.truetype(font, px * 3 // 4); w = int(f.getlength(text)) + px // 4; im = Image.new('L', (w, px), 0); ImageDraw.Draw(im).text((w / 2, px / 2), text, 255, f, anchor='mm'); a = np.asarray(im) > 127; return ((ndi.distance_transform_edt(~a) - ndi.distance_transform_edt(a)) / px - fat).astype(F)
def stamp(P, pic, c, h, axes=(0, 1), front=1, rot=0):
    """distance to a sign of height h laid at c, seen from the front (front = 1) or the back (-1)"""
    u, v = (P[:, axes[0]] - c[0]) * front, P[:, axes[1]] - c[1]; a = rot * D; u, v = u * np.cos(a) + v * np.sin(a), -u * np.sin(a) + v * np.cos(a); H, W = pic.shape; x, y = (u / h) * H + W / 2, H / 2 - (v / h) * H; d = ndi.map_coordinates(pic, [y, x], order=1, mode='constant', cval=1.) * h; return np.where(P[:, 2] * front > 0, d, 1.)
def lines(*a): return np.maximum.reduce(a)
def edge(d, w): return w - np.abs(d)                       # a line along the border of a shape

# ---------------------------------------------------------------- the skull. One unit = from chin to crown
H0 = dict(w=.335, top=.37, back=.42, jaw=.25, chin=.115, chinz=.0, chiny=0., cheek=.10, hollow=0., brow=.022, ex=.128, ey=.0, eye=.075, socket=.022, nz=.445, ny=-.13, nr=.052, nw=.036, nhump=.0, nbr=.03, muzzle=1., lip=.013, ear=1., eary=-.05, eara=24, neck=.15, lean=-.06, fz=0., long=0.)
def skull(h=.0085, **o):
    o = {**H0, **o}; w, j, ch, L = o['w'], o['jaw'], o['chin'], o['long']; c = Clay([-.56, -.92, -.58], [.56, .60, .64], h); Y = lambda y: y - L * step(.05, -.4, np.float32(y)) * .5
    c.add(ball((0, .13, -.05), (w, o['top'], o['back'])))
    c.add(loft([[Y(-.51) + o['chiny'], 0, .19 + o['chinz'], ch * .6, .11, .12, 2.1], [Y(-.45) + o['chiny'], 0, .15 + o['chinz'] * .8, ch * 1.12, .195, .2, 2.3], [Y(-.34), 0, .07 + o['chinz'] * .4, j * .87, .285, .26, 2.18], [Y(-.21), 0, .02, j * 1.067, .345, .27, 2.18], [-.06, 0, 0, w * .935, .37 + o['fz'], .3, 2.2], [.1, 0, -.005, w * .965, .37 + o['fz'], .3, 2.2], [.24, 0, -.02, w * .9, .345 + o['fz'], .3, 2.1], [.34, 0, -.03, w * .7, .27, .26, 2]], ends=.05), .10)
    for s in (1, -1):
        c.add(ball((s * w * .52, -.160, .254 + o['fz']), (.091, .092, .069)), o['cheek'] + .02)          # (a full cheek under the eye, not a bone beside it)
        if o['hollow']: c.push(ball((s * j * .98, Y(-.24), .17), (.03, .06, .05)), o['hollow'], .075)
        c.add(tube([(s * .03, .055 + o['ey'], .335 + o['fz']), (s * .12, .085 + o['ey'], .335 + o['fz']), (s * w * .72, .055 + o['ey'], .235 + o['fz'])], [.02, o['brow'] + .012, .02]), .07)
    c.add(ball((0, Y(-.265), .285 + o['fz'] * .6), (.135, .085, .095 * o['muzzle'])), .09); c.add(ball((0, Y(-.435) + o['chiny'], .28 + o['chinz']), (ch * .82, .062, .075)), .06)
    for s in (1, -1):
        c.push(ball((s * o['ex'], o['ey'] + .004, .372 + o['fz']), (.055, .03, .03)), o['socket'], .05)
        c.add(ball((s * o['ex'], o['ey'] - .002, .372 + o['fz'] - o['eye'] - o['ex'] * .22), o['eye']), .018)
    nz, ny, nr = o['nz'] + o['fz'], o['ny'], o['nr']
    c.add(tube([(0, .05 + o['ey'], .335 + o['fz']), (0, -.03 + (ny + .13) * .4, (.335 + nz) / 2 + .012 + o['nhump'] + o['fz'] * .5), (0, ny + nr * .3, nz - nr * .45)], [o['nbr'] * .8, o['nbr'], nr * .7]), .045); c.add(ball((0, ny, nz - nr * .12), (nr, nr * .88, nr)), .03)
    for s in (1, -1): c.add(ball((s * nr * .98, ny - nr * .24, nz - nr * .95), (o['nw'], o['nw'] * .86, o['nw'] * 1.2)), .022)
    if o['lip']:
        zl = .37 + o['fz'] * .6 + (o['muzzle'] - 1) * .06
        c.add(tube([(-.08, Y(-.263), zl - .032), (0, Y(-.252), zl + .008), (.08, Y(-.263), zl - .032)], [.004, o['lip'] * .85, .004]), .018); c.add(tube([(-.06, Y(-.295), zl - .025), (0, Y(-.303), zl + .003), (.06, Y(-.295), zl - .025)], [.004, o['lip'], .004]), .018); c.crease([(-.07, Y(-.328), zl - .04), (0, Y(-.342), zl - .012), (.07, Y(-.328), zl - .04)], .012, .007)
    c.add(cone((0, -.34, -.03), (0, -.92, o['lean'] - .06), o['neck'], o['neck'] * 1.08), .06)
    if o['ear']:
        e = o['ear']
        for s in (1, -1):
            q = Clay([-.12, -.2, -.14], [.12, .2, .14], h); q.add(ball((0, .018, 0), (.030, .105, .068))); q.add(ball((0, -.075, .008), (.026, .04, .038)), .03); q.cut(ball((.034, .022, .012), (.024, .068, .038)), .014); q.cut(ball((.03, -.02, .022), (.024, .035, .024)), .012); R = rotm(6, o['eara'], -7); at = np.array([w * 1.0, o['eary'], -.02], F)
            def g(x, y, z, q=q, s=s, R=R, at=at, e=e): x, y, z = np.broadcast_arrays(x * s, y, z); P = np.stack([x - at[0], y - at[1], z - at[2]], -1) @ R / e; return q.get(P.reshape(-1, 3)).reshape(x.shape) * e
            c.add(func(g, [min(s * (w - .1), s * (w + .16)), o['eary'] - .2, -.2], [max(s * (w - .1), s * (w + .16)), o['eary'] + .2, .16]), .02)
    c.o = o; c.light = lambda P, N: softlight(P, N, o); return c
def softlight(P, N, o):
    """cheeks and jaw take the light as an egg does, so that no shadow finds a bone; nose, brow and ears keep their own shape"""
    x, y, z = P.T; w = o['w']; E = np.stack([x / (w * 1.12) ** 2, (y + .02) / .62 ** 2, (z + .03 - o['fz'] * .5) / .41 ** 2], 1); E /= np.linalg.norm(E, axis=1)[:, None]
    k = (.48 if o['hollow'] else .72) * step(-.04, .12, z) * step(-.05, .35, N[:, 2]) * (1 - step(w * .95, w * 1.04, np.abs(x))) * (1 - .9 * np.exp(-((x / (o['nr'] * 2.1)) ** 2 + ((y - o['ny'] - .05) / .13) ** 2))) * (1 - .5 * step(.02, .12, y)) * step(-.58, -.47, y)
    n = N * (1 - k)[:, None] + E * k[:, None]; return (n / np.linalg.norm(n, axis=1)[:, None]).astype(F)
def dab(P, c, rx, ry, tilt=0., seed=0, rough=.20):
    """a dab of the brush, seen from the front: below zero inside; its edge is ragged along the stroke"""
    x, y = P[:, 0] - c[0], P[:, 1] - c[1]; a = tilt * D; u, v = (x * np.cos(a) + y * np.sin(a)) / rx, (-x * np.sin(a) + y * np.cos(a)) / ry; r = (np.abs(u) ** 2.4 + np.abs(v) ** 2.4) ** (1 / 2.4)
    n = noise(u * 1.1 + seed * 3.1, v * 3.4 + seed, 0 * u + seed) - .5; m = noise(u * 2.6 + seed, v * 8. + 2.7 * seed, 0 * u + 4.) - .5; return (r - 1 + rough * (n * .8 + m * .55 * step(.3, 1.1, np.abs(u)))) * min(rx, ry)
def skin(h, c1='#e0604a', c2=None, blush=.5, draw=None, hair=None, stubble=None, nose=.35):
    """skin: warmer at nose, cheeks and ears; hair: (colour, function(P) -> distance below zero under the hair)"""
    def f(P, N, c):
        o = c['clay'].o; col = flat(h, len(P)); x, y, z = P.T; e = np.exp
        on = lambda d, m, k: k * (1 - step(-.0042, .0042, np.where(m, d, 1.)))           # (flat dabs of the brush, no spray)
        for q in (1, -1): col = tint(col, on(dab(P, (q * o['w'] * .60, -.122 + q * .003), .074, .036, q * 8, 2 + q), z > .1, min(.62, blush * .56)), c1)
        col = tint(col, on(dab(P, (.004, o['ny'] - .004), o['nr'] * 1.15, o['nr'] * .86, 12, 5, .16), z > .30, min(.60, nose * .8)), c1); col = tint(col, .3 * step(o['w'] * .96, o['w'] * 1.06, np.abs(x)) * (np.abs(y - o['eary']) < .16), c1); col = tint(col, .16 * step(-.1, -.5, y), c1)
        if stubble: col = tint(col, stubble[1] * step(.012, -.02, -y - .20 + .0 * x) * (z > -.12) * step(-.62, -.5, y) * (1 - e(-((x / .05) ** 2 + ((y + .28) / .02) ** 2))), stubble[0])
        ink = np.full(len(P), -1., F)
        # nostrils, the lip's shadow, the inside of the ears
        for s in (1, -1): ink = np.maximum(ink, pen(P, [(s * o['nr'] * .35, o['ny'] - o['nr'] * .72), (s * o['nr'] * .95, o['ny'] - o['nr'] * .78)], [.004, .009, .004], axes=(0, 1)) * (z > .3) - (z <= .3))
        if hair is not None: m = hair[1](P); col = over(col, m, hair[0], .006)
        if draw: col, ink = draw(P, N, c, col, ink)
        return wash(col, P, N, c, (0, 1, .2), .06, .8, .35, cool='#8a3a4a'), ink
    return f

# ---------------------------------------------------------------- hair: a cap over the skull and clumps laid on it, each with its own direction for the pen
class Hair:
    def __init__(s, h=.0085, **o): s.c = Clay([-.72, -.86, -.74], [.72, .86, .66], h); s.L = []; s.o = {**H0, **o}
    def cap(s, line, k=.03, grow=.03):
        """line: outline of the bare face seen from the front [(x, y), ...]; behind z = back it all stays covered"""
        o = s.o; q = s.c.like(); q.add(ball((0, .13, -.05), (o['w'] + grow, o['top'] + grow, o['back'] + grow))); q.add(ball((0, -.1, -.13), (o['w'] * .9 + grow, .28, .30 + grow)), .1); q.cut(prism(line, -.03, .9, .01), k); s.c.join(q); return s
    def lock(s, pts, w, t, both=False, k=.012, **o):
        for m in ((1, -1) if both else (1,)): l = Lock([(p[0] * m, p[1], p[2]) for p in pts], w, t, **o); s.L.append(l); s.c.add(l, k)
        return s
    def mop(s, rows, w, t, angles, seed=1, jit=.03, centre=(0, -.05), k=.012, p=1.45, wav=0., scale=None):
        """clumps laid like tiles round the head: rows = [(distance out, height), ...] from the crown to the tip"""
        r = np.random.RandomState(seed)
        for a in angles:
            u, v = np.sin(a * D), np.cos(a * D); j = (r.rand(len(rows), 3) - .5) * jit * np.linspace(.3, 1.6, len(rows))[:, None]; f = 1 if scale is None else scale(a); sw = wav * (r.rand() - .35); pts = [(u * o + v * sw * i / len(rows) + q[0], y * (1 if i < 2 else f + (1 - f) * .5) + q[1], v * o + centre[1] - u * sw * i / len(rows) + q[2] + centre[0]) for i, ((o, y), q) in enumerate(zip(rows, j))]
            e = .85 + .3 * r.rand(); s.lock(pts, [q * e for q in w], t, k=k, p=p)
        return s
    def curls(s, test, r=(.05, .08), n=260, lift=.03, seed=3, k=.010, skin=None):
        """a head of curls: balls scattered evenly where test(x, y, z) says so"""
        q = np.random.RandomState(seed); o = s.o; s.C = getattr(s, 'C', [])
        for i in range(n):
            y = 1 - 2 * (i + .5) / n; a = i * 2.39996; h = np.sqrt(1 - y * y); g = (o['w'] + lift, o['top'] + lift, o['back'] + lift); c = np.array([np.cos(a) * h * g[0], y * g[1] + .13, np.sin(a) * h * g[2] - .05]) if skin is None else np.array(skin(np.cos(a) * h, y, np.sin(a) * h))
            if not test(*c): continue
            b = r[0] + (r[1] - r[0]) * q.rand(); c = c + (q.rand(3) - .5) * .03; s.C.append((c, b, q.rand() * 6.28)); s.c.add(ball(c, (b, b * .92, b)), k)
        return s
    def curlpaint(s, h, lo, hi, lw=.0055, edge=.4, cool='#3c2f6e', ring=None):
        cs = np.array([c for c, _, _ in s.C], F); rs = np.array([b for _, b, _ in s.C], F); ps = np.array([a for _, _, a in s.C], F)
        def f(P, N, c):
            from scipy.spatial import cKDTree
            d, ix = cKDTree(cs).query(P, k=4); e = d / rs[ix]; j = np.argmin(e, 1); i = np.take_along_axis(ix, j[:, None], 1)[:, 0]; v = P - cs[i]; m = cs[i] - np.array([0, .1, -.05], F); m /= np.linalg.norm(m, axis=1)[:, None]; a = np.cross(m, np.array([.2, 1, .1], F)); a /= np.linalg.norm(a, axis=1)[:, None] + 1e-6; b = np.cross(m, a); x, y = (v * a).sum(1) / rs[i], (v * b).sum(1) / rs[i]; r = np.hypot(x, y); th = (np.arctan2(y, x) + ps[i]) % 6.2832; q = th / 6.2832; near = np.min(e, 1) < 1.35
            col = flat(h, len(P)); col = tint(col, near * step(.9, 1.15, r) * .5, lo); col = tint(col, near * step(.62, .2, np.hypot(x + .15, y - .25)) * .45, hi); ink = np.where(near, np.maximum(lw * np.maximum(np.sin(np.clip(q * 1.25, 0, 1) * np.pi), 0) ** .6 - np.abs(r - (.30 + .50 * q)) * rs[i], -1), -1.)
            if ring is not None: g = step(.06, .02, np.abs(P[:, 1] - ring + (noise(P[:, 0] * 12, P[:, 2] * 12, 0 * P[:, 1]) - .5) * .12)); col = tint(col, g * .4, hi)
            return wash(col, P, N, c, (0, 1, 0), .05, .8, edge, cool), ink
        return f
    def colour(s, h, lo, hi, cool='#3c2f6e', ring=None):
        """every clump in two flat tones, with one broad stroke of light and a line or two of the pen. ring = (height, how much lower in front, thickness, colour): a band of light round the head, cut by hand, one leaf for each clump"""
        def f(P, N, c):
            B = None
            for i, l in enumerate(s.L):
                m = np.all((P > l.lo - .06) & (P < l.hi + .06), axis=1); d, a, b = np.full(len(P), 9., F), np.zeros(len(P), F), np.zeros(len(P), F)
                if m.any(): d[m], a[m], b[m] = l.full(*P[m].T)
                wd = np.interp(a, np.linspace(0, 1, l.n), l.w); B = [d, a, b, np.full(len(P), i), wd] if B is None else [np.where(d < B[0], v, o) for v, o in zip([d, a, b, i, wd], B)]
            d, a, b, i, wd = B; on = d < .03; col = flat(h, len(P)); r = lambda k: noise(i * 3.7 + k, k * 1.3, i * 0 + .5); e = .0075; ed = lambda m, k: on * k * step(-e, e, m); rag = lambda k: (noise(a * 9. + k, b * 3. + i, i * 0 + k) - .5) * .030
            sd = np.sign(r(4.) - .5) + (r(4.) == .5); u = b * sd                                                    # the side that lies in shade, and the root under the clump above
            col = tint(col, ed(np.minimum((u - .30 - .22 * np.sin(a * 3.2 + r(1.) * 5)) * wd, .05) + rag(2.), .46), lo); col = tint(col, ed((.17 + .10 * r(6.) - a) * .22 + rag(3.) * .6, .52), lo)
            a0, a1, x0 = .20 + .16 * r(2.), .66 + .22 * r(3.), -.30 - .16 * r(5.); tp = np.clip(np.minimum(a - a0, a1 - a) * 3.4, 0, 1) ** .7; col = tint(col, ed(tp * wd * .20 - np.abs(u - x0 - .16 * np.sin(a * 3 + i)) * wd * .9 + rag(5.) * .60 - .004, .46) * (wd > .030), hi)
            ink = np.where(on & (wd > .040), .0088 * np.clip(np.minimum(a - .34 - .2 * r(7.), .90 - a) * 5, 0, 1) - np.abs(u - .18 - .12 * np.sin(a * 2.6 + i * 1.7)) * wd * .9, -1.) * (r(8.) > .34) - (r(8.) <= .34)
            if ring:
                y0, tilt, th, hr = ring; q = np.clip(np.abs(b - .10 * sd) / .82, 0, 1); leaf = 1 - q ** 1.6; y = P[:, 1] - (y0 - tilt * P[:, 2]) + (r(9.) - .5) * .014; m = np.minimum(th * (.50 + .16 * r(10.)) * (.62 + .38 * leaf) - y, y + th * (.55 + .95 * r(11.)) * (.14 + .86 * leaf)) + rag(12.) * .16 - .002
                col = tint(col, np.where(on & (wd > .034) & (N[:, 1] < .93), step(-.0035, .0035, m), 0) * .66, hr)
            return wash(col, P, N, c, (0, 1, 0), .06, .25, .06, cool), ink
        return f
    def paint(s, h, lo, hi, n=5, lw=.0055, ring=None, edge=.5, cool='#3c2f6e'):
        """pen lines run along each clump; ring: height of the band of light"""
        def f(P, N, c):
            best = None
            for i, l in enumerate(s.L):
                m = np.all((P > l.lo - .06) & (P < l.hi + .06), axis=1); d, a, b = np.full(len(P), 9., F), np.zeros(len(P), F), np.zeros(len(P), F)
                if m.any(): d[m], a[m], b[m] = l.full(*P[m].T)
                wd = np.interp(a, np.linspace(0, 1, l.n), l.w)
                if best is None: best = [d, a, b, np.full(len(P), i), wd]
                else: q = d < best[0]; best = [np.where(q, v, o) for v, o in zip([d, a, b, i, wd], best)]
            col = flat(h, len(P)); ink = np.full(len(P), -1., F)
            if best is not None:
                d, a, b, i, wd = best; on = d < .03; r = noise(i * 3.7 + .5, b * 0 + 2.5, a * 2.2); col = tint(col, on * .55 * step(.55, .0, a) * .6, lo); col = tint(col, on * step(.25, .9, a) * .38, hi); sgn = noise(i * 9.1 + .3, b * 2.2 + 4, a * 1.2); col = tint(col, on * step(.52, .56, sgn) * .22, lo)
                for q in range(n):
                    x0 = (q + .5) / n * 1.7 - .85 + (noise(i * 5.3 + q * 7.7, a * 2.5 + q, 0 * a) - .5) * .22; a0, a1 = noise(i * 2.1 + q * 3.3 + .4, 0 * a, 1.7 + 0 * a) * .42, .58 + noise(i * 4.1 + q * 1.9 + .8, 0 * a, 3.1 + 0 * a) * .5; tp = np.clip(np.minimum(a - a0, a1 - a) * 7, 0, 1); ink = np.maximum(ink, np.where(on & (tp > 0), lw * tp * (.5 + .8 * noise(i * 7.7 + q * 5.1, a * 3, 0 * a)) - np.abs(b - x0) * wd, -1.))
            if ring is not None:
                y = P[:, 1] + (noise(P[:, 0] * 14, P[:, 2] * 14, P[:, 1] * 0) - .5) * .11; g = step(.055, .02, np.abs(y - ring)) * (P[:, 2] > -.42); col = tint(col, g * .62, hi)
            return wash(col, P, N, c, (0, 1, 0), .05, .8, edge, cool), ink
        return f

# spectacles: rims in front of the eyes, a bridge, arms that reach the ears
def glasses(o, kind='round', r=.098, ry=None, y=0., z=.0, t=.0085, h=.0085):
    o = {**H0, **o}; ex, ey, w, ry = o['ex'], o['ey'] + y, o['w'], ry or r; c = Clay([-.46, -.22, -.12], [.46, .22, .56], h); zf = .415 + o['fz'] + z; cv = lambda x: zf - 1.05 * x * x
    for s in (1, -1):
        a = np.linspace(0, 2 * np.pi, 25); q = [(np.cos(b) * r, np.sin(b) * ry) for b in a] if kind == 'round' else [(np.sign(np.cos(b)) * abs(np.cos(b)) ** .42 * r, np.sign(np.sin(b)) * abs(np.sin(b)) ** .42 * ry) for b in a]; c.add(tube([(s * ex + u, ey + v, cv(s * ex + u)) for u, v in q], [t], 26)); c.add(tube([(s * (ex + r * .96), ey + ry * .3, cv(ex + r)), (s * (w + .035), ey + ry * .3, .16), (s * (w + .045), ey + .02, -.04)], [t * .85], 10))
    c.add(tube([(-(ex - r) - .004, ey + ry * .25, cv(ex - r)), (0, ey + ry * .42, zf + .012), (ex - r + .004, ey + ry * .25, cv(ex - r))], [t * .9], 10)); return c

# ---------------------------------------------------------------- hands. One unit = wrist to fingertip; left hand, fingers down, palm toward the body (-x), thumb forward
def hand(pose='relax', h=.017):
    c = Clay([-.62, -1.12, -.42], [.34, .22, .62], h); curl = dict(relax=[(18, 26, 20), (24, 32, 24), (30, 36, 26), (36, 40, 28)], fist=[(82, 88, 46)] * 4, grip=[(62, 78, 52)] * 4, open=[(-4, 6, 6), (0, 6, 6), (2, 8, 8), (6, 10, 8)], point=[(4, 4, 4), (82, 88, 46), (84, 88, 46), (86, 88, 46)], cup=[(26, 34, 24)] * 4)[pose]; sp = dict(open=(13, 4, -5, -15), relax=(4, 1, -3, -7)).get(pose, (2, 0, -1, -3))
    c.add(loft([[-.50, 0, .0, .092, .235, .235, 2.6], [-.34, .005, .0, .105, .235, .23, 2.5], [-.16, 0, .0, .10, .185, .18, 2.3], [.0, 0, 0, .092, .125, .125, 2], [.2, 0, 0, .09, .11, .11, 2]], ends=.04))
    for i, (z, L, r) in enumerate([(.165, .44, .066), (.058, .49, .068), (-.052, .46, .066), (-.158, .37, .059)]):
        p = np.array([-.008, -.47 + (.02 if i in (0, 3) else 0), z]); a = 0.; pts = [p.copy()]
        for q, l in zip(curl[i], (.44, .32, .26)): a += q * D; p = p + np.array([-np.sin(a), -np.cos(a) * np.cos(sp[i] * D), np.cos(a) * np.sin(sp[i] * D)]) * L * l; pts.append(p.copy())
        for j in range(3): c.add(cone(pts[j], pts[j + 1], r * (1.02 - .06 * j), r * (.97 - .07 * j)), .012 if j else .035)
    th = dict(relax=[(-.01, -.10, .13), (-.05, -.27, .30), (-.10, -.45, .34), (-.13, -.57, .33)], fist=[(-.02, -.10, .13), (-.09, -.28, .28), (-.22, -.44, .24), (-.29, -.52, .11)], grip=[(-.02, -.10, .13), (-.11, -.25, .28), (-.26, -.36, .27), (-.36, -.42, .16)], open=[(-.01, -.10, .13), (-.03, -.22, .33), (-.05, -.34, .47), (-.06, -.42, .57)], point=[(-.02, -.10, .13), (-.09, -.28, .28), (-.22, -.44, .24), (-.29, -.52, .11)], cup=[(-.02, -.10, .13), (-.12, -.24, .30), (-.24, -.36, .34), (-.32, -.44, .32)])[pose]
    for j in range(3): c.add(cone(th[j], th[j + 1], (.088, .078, .068)[j], (.078, .068, .056)[j]), .03 if j == 0 else .012)
    return c
def mirror(c): q = Clay.__new__(Clay); q.lo = c.lo.copy(); q.h = c.h; q.n = c.n.copy(); q.lo[0] = -(c.lo[0] + c.h * (c.n[0] - 1)); q.ax = [q.lo[i] + q.h * np.arange(q.n[i], dtype=F) for i in range(3)]; q.d = c.d[::-1].copy(); q.o = getattr(c, 'o', None); return q
def handskin(h, c1='#d8604a', nails=True):
    def f(P, N, c): col = tint(flat(h, len(P)), .35 * step(-.55, -.95, P[:, 1]) + .1, c1); return wash(col, P, N, c, (0, 1, 0), .04, .7, .35, cool='#8a3a4a'), np.full(len(P), -1., F)
    return f

# ---------------------------------------------------------------- shoes: metres, standing on y = 0, toes to +z, the ankle over (0, 0)
def shoe(L=.29, w=.056, sole=.026, toe=1., high=.0, heel=0., h=.0042, bulk=1., round_=.9):
    c = Clay([-.12, -.006, -.16], [.12, .22 + high, .30], h); z0, z1 = -.095 * L / .29, L - .095 * L / .29; m = z0 + L * .62; out = [(0, z0), (w * .55, z0 + .006), (w * .82, z0 + .04), (w * .80, z0 + L * .38), (w * 1.05, m), (w * .98 * round_, z1 - L * .12), (w * .55 * round_, z1 - .012), (0, z1)]; out = [tuple(p) for p in spline(out, 26)]; out += [(-x, z) for x, z in out[-2:0:-1]]
    up = c.like(); b = bulk
    up.add(ball((0, sole + .022 * b, z1 - L * .24), (w * 1.0, .044 * b * toe, L * .245))); up.add(ball((0, sole + .03 * b, m - .03), (w * .96, .052 * b, L * .27)), .03); up.add(ball((0, sole + .034 * b, z0 + .058), (w * .83, .060 * b, .062)), .03); up.add(cone((0, sole + .04, z0 + .068), (0, .118 + high, z0 + .082), w * .80, w * .84), .035); up.add(cone((0, sole + .045 * b, m + .0), (0, .10 + high * .4, z0 + .10), w * .62, w * .70), .035)
    up.cut(plane((0, 1, 0), (0, sole * .6, 0)), .004); up.cut(cone((0, .105 + high, z0 + .078), (0, .3 + high, z0 + .09), w * .66, w * .7), .006); c.join(up)
    so = c.like(); g = poly2(out); so.add(func(lambda x, y, z: smax(g(x, z) - F(.004), np.abs(y - F(sole / 2)) - F(sole / 2), .006), [-.12, 0, -.16], [.12, sole, .30]))
    if heel: so.cut(box((0, 0, z0 + L * .46), (.2, heel, L * .16), .006), .006)
    c.join(so); c.so = so; c.sole = sole; c.m = m; c.z = (z0, z1); return c
def shoepaint(h, soleC='#efe6d6', cap=None, laces=None, stripe=None, k=1., edge=.8):
    def f(P, N, c):
        q = c['clay']; x, y, z = P.T; col = flat(h, len(P)); ink = np.full(len(P), -1., F); s = q.sole + .001; z0, z1 = q.z; L = z1 - z0
        if cap: d = (z1 - L * .27) - z + (x / .06) ** 2 * .012; col = over(col, np.maximum(d, s - y), cap); ink = np.maximum(ink, np.where(y > s, edge_(d), -1))
        if stripe: d = np.abs(z - (q.m - .035) - (y - s) * .7) - .011; col = over(col, np.maximum(d, s - y), stripe)
        if laces:
            for i in range(4): a = i / 3; yy, zz = mix(.088, .058, a), mix(z0 + L * .44, z0 + L * .66, a); ink = np.maximum(ink, np.where((y > s + .02) & (np.abs(x) < .034), .0026 - np.abs((z - zz) - (.006 if i % 2 else -.006) * x / .03), -1)); col = over(col, np.where((y > s + .02) & (np.abs(x) < .032), np.abs((z - zz - .004)) - .0042, 1), laces)
        col = over(col, y - s, soleC); ink = np.maximum(ink, .0022 - np.abs(y - s)); return wash(col, P, N, c, (0, .3, 1), .045, k, edge), ink
    return f
def edge_(d, w=.0022): return w - np.abs(d)

# ---------------------------------------------------------------- the skeleton of a person: measures -> joints, bones, and how the clothes follow them
class Rig:
    def __init__(s, hip=.80, waist=.92, neck=1.24, sx=.165, sy=1.17, sz=0., hx=.082, knee=.43, ank=.095, up=.26, fore=.24, a=38, wz=0., nz=0., hz=0., lx=1.12):
        s.__dict__.update(hip=hip, waist=waist, neck=neck, sx=sx, sy=sy, sz=sz, hx=hx, knee=knee, ank=ank, up=up, fore=fore, a=a, nz=nz); s.dir = np.array([np.sin(a * D), -np.cos(a * D), 0], F); S = np.array([sx, sy, sz], F); E = S + s.dir * up; Wr = E + s.dir * fore; s.S, s.E, s.Wr = S, E, Wr; m = lambda v: [-float(v[0]), float(v[1]), float(v[2])]
        s.bones = [['root', '', 0, 0, 0], ['hips', 'root', 0, hip, hz], ['chest', 'hips', 0, waist, wz], ['head', 'chest', 0, neck, nz], ['armL', 'chest', *map(float, S)], ['foreL', 'armL', *map(float, E)], ['handL', 'foreL', *map(float, Wr)], ['armR', 'chest', *m(S)], ['foreR', 'armR', *m(E)], ['handR', 'foreR', *m(Wr)], ['legL', 'hips', hx, hip - .04, hz], ['shinL', 'legL', hx * lx, knee, hz * .5], ['footL', 'shinL', hx * lx, ank, 0], ['legR', 'hips', -hx, hip - .04, hz], ['shinR', 'legR', -hx * lx, knee, hz * .5], ['footR', 'shinR', -hx * lx, ank, 0]]; s.foot = hx * lx
        s.chains = []; s.split = None
    def chain(s, name, on, pts, k=1., sway=.05):
        """a row of small bones for something that swings"""
        for i, p in enumerate(pts): s.bones.append([name + str(i), name + str(i - 1) if i else on, *map(float, p)])
        s.chains.append(dict(name=name, n=len(pts), k=k, sway=sway)); return s
    def along(s, V, side): d = V * np.array([side, 1, 1], F) - s.S; t = d @ s.dir; return t, np.linalg.norm(d - t[:, None] * s.dir, axis=1)
    def weights(s, kind, V):
        x, y, z = V.T; out = {}
        def put(k, w): out[k] = out.get(k, 0) + w
        if kind in ('torso', 'sleeve', 'coat'):
            rest = np.ones(len(V), F)
            for q, sd in (('L', 1), ('R', -1)):
                t, r = s.along(V, sd); w = step(-.045, .075, t) * (1 - step(.105, .17, r)) * (sd * x > s.sx * .55) if kind != 'sleeve' else (sd * x > 0) * step(-.06, .04, t)
                if s.split and kind == 'torso':               # (small bodies: what lies nearer to the body than to the arm stays with the body, or its side is lifted with the arm)
                    db, da = s.split[0].f(sd * x, y, z), s.split[1].f(sd * x, y, z); w = step(-.045, .075, t) * step(-.030, .008, db - np.maximum(da, 0)) * (sd * x > s.sx * .4)
                k = step(s.up - .055, s.up + .055, t); put('arm' + q, w * (1 - k)); put('fore' + q, w * k); rest = rest - w
            rest = np.clip(rest, 0, 1); c = step(s.waist - .10, s.waist + .09, y); low = step(s.hip - .02, s.hip - .30, y) * (.72 if kind == 'coat' else .55); l = np.clip(x / (s.hx * 2.6) + .5, 0, 1); put('chest', rest * c); put('hips', rest * (1 - c) * (1 - low)); put('legL', rest * (1 - c) * low * l); put('legR', rest * (1 - c) * low * (1 - l))
        elif kind == 'legs':
            l = step(-.018, .018, x); k = step(s.knee + .06, s.knee - .06, y); h = step(s.hip - .13, s.hip + .0, y)
            for q, w in (('L', l), ('R', 1 - l)): put('leg' + q, w * (1 - k) * (1 - h)); put('shin' + q, w * k)
            put('hips', h * (1 - k))
        elif kind.startswith('chain:'):
            nm, y0, y1, n, on = kind[6:].split(','); y0, y1, n = float(y0), float(y1), int(n); q = np.clip((y0 - y) / (y0 - y1), -.3, .9999) * n - .5; i = np.floor(q).astype(int); fr = q - i
            for j in range(-1, n): w = np.where(i == j, 1 - fr, 0) + np.where(i == j - 1, fr, 0); put(nm + str(j) if j >= 0 else on, w)
        elif kind.startswith('cape:'):                      # three rows of bones side by side
            nm, y0, y1, n, on, wd = kind[5:].split(','); y0, y1, n, wd = float(y0), float(y1), int(n), float(wd); q = np.clip((y0 - y) / (y0 - y1), -.3, .9999) * n - .5; i = np.floor(q).astype(int); fr = q - i; u = np.clip(x / wd + 1, 0, 1.9999); ui = np.floor(u).astype(int); uf = u - ui
            for j in range(-1, n):
                w = np.where(i == j, 1 - fr, 0) + np.where(i == j - 1, fr, 0)
                if j < 0: put(on, w)
                else:
                    for e in range(3): put('%s%s%d' % (nm, 'abc'[e], j), w * (np.where(ui == e, 1 - uf, 0) + np.where(ui == e - 1, uf, 0)))
        else: raise KeyError(kind)
        return out
    def arm(s, rows): return loft(rows, s.S, (0, 0, 180 + s.a))   # rows along the left arm, from the shoulder: [distance, -, dz, r, front, back]
    def onarm(s, t, x=0., z=0.): n = np.array([np.cos(s.a * D), np.sin(s.a * D), 0]); return tuple(s.S + s.dir * t + n * x + np.array([0, 0, z]))
