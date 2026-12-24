"""The end: the mother of the hero, thirty-four and fourteen; the referee when his hair was still brown; and the man who sold the button, asleep.
Mother and daughter have the family's eyes and hair (kid.py), everything else is made as in townmod.py."""
from townmod import *
import kid as K
from kid import KidHair, kidhead, kidskin, kidface, smoothlight
Q = 1.
EYES = dict(iris='#38408c', mouth='#7a2c33', lamp=WARM)
FAMILY = lambda y, ry: dict(iris2='#f78c56', mouth2='#f0958a', pen='#3a2230', split=-.236, ey=y, ry=ry, dawn=1)
def tuft(H): H.lock([(.0, .485, -.10), (.026, .585, -.080), (.092, .652, -.018), (.166, .622, .060)], [.040, .034, .022, .003], [.024, .020, .014, .003], p=1.7)      # (the one that will not lie down: the sister has it, the hero has it, and here is where they have it from)
def longer(H, y=-1.5, z=-.74):
    """room for long hair, below the head and behind it"""
    c = H.c; m, n = [max(0, int(np.ceil((float(c.lo[i]) - v) / float(c.h)))) for i, v in ((1, y), (2, z))]; q = Clay.__new__(Clay); q.h = c.h; q.lo = (c.lo - np.array([0, m, n], F) * c.h).astype(F); q.n = c.n + np.array([0, m, n]); q.ax = [q.lo[i] + q.h * np.arange(q.n[i], dtype=F) for i in range(3)]; q.d = np.full(q.n, .5, F); q.d[:, m:, n:] = c.d; H.c = q; return H
def smallhands(R, s, h, tris):
    o = hands_(R, 'relax', 'relax', s, h, '#f58d7c')
    for p in o: p.tris, p.line, p.margin = tris, .42, .03
    return o
def family(name, R, P, face, ey, ry, px=640, pen=.9, **m):
    for p in P:
        if type(p.clay) is Clay:
            p.clay.__class__ = Lean
            if p.bone in ('torso', 'coat', 'sleeve') and p.name in ('coat', 'shirt', 'sleeves', 'gown', 'arms'): p.clay.bend = R
    finish(name, R, P, px, face + (1,), pen=pen, kid=FAMILY(ey, ry), **{**EYES, **m})
def wrap_(R, on, h, up_, low_, g=.012, t=.0065, stiff=.036, tris=1100, draw=None, ends=None, edge_=.14):
    """a knitted cloth round the shoulders. up_, low_: its upper and its lower edge, [(degrees from the front, height), ...]"""
    S, W, tn = R.sy, R.waist, np.tan(R.a * D); z0 = R.nz * .3; lo, hi = [-R.sx - .24, W - .20, -.27], [R.sx + .24, R.neck + .08, .27]; b = Clay(lo, hi, .0078); P = np.stack([v.ravel() for v in np.meshgrid(*b.ax, indexing='ij')], 1).astype(F); b.d = np.minimum.reduce([q.clay.get(P) for q in on]).reshape(b.d.shape)
    b.add(loft([[S - .26, 0, 0, R.sx + .26 * tn, .046, .052, 2.4], [S - .10, 0, 0, R.sx + .10 * tn, .054, .062, 2.4], [S - .005, 0, 0, R.sx - .010, .050, .058, 2.2]], ends=.01), .05); b.d = np.minimum(b.d, gaussian_filter(np.minimum(b.d, .05), stiff / .0078))
    under = lambda x, y, z: (lambda S_: b.get(np.stack([np.broadcast_to(v, S_).ravel() for v in (x, y, z)], 1).astype(F)).reshape(S_))(np.broadcast_shapes(np.shape(x), np.shape(y), np.shape(z)))
    A = lambda x, z: np.degrees(np.arctan2(np.abs(x), z - F(z0))); I = lambda q, a: np.interp(a, [v[0] for v in q], [v[1] for v in q]).astype(F); low = lambda x, z: I(low_, A(x, z)) - F(.0055) * np.cos(np.arctan2(x, z - F(z0)) * F(26))
    c = Clay(lo, hi, .0066 * Q); c.add(layer(under, g, t, lambda x, y, z: smax(y - I(up_, A(x, z)), low(x, z) - y, .006), lo, hi, .006, .7))
    if ends: ends(c)
    def pt(P, N, k, col): x, y, z = P.T; return draw(P, N, col, y - low(x, z), I(up_, A(x, z)) - y) if draw else (col, NOINK(P))
    return Piece('shawl', c, tris, cloth(h, size=.05, edge=edge_, draw=pt), 'cape', even=True, crease=.6, margin=.02, dens=1.35)
HAIR14, HAIR34 = ('#7d5044', '#45282a', '#bd8a6c'), ('#6d463e', '#3b2428', '#a87a66')
@who
def mom14():  # 2025: she has just written down a question
    R = Rig(hip=.752, waist=.872, neck=1.128, sx=.118, sy=1.062, hx=.063, knee=.402, ank=.09, up=.224, fore=.208, a=38, nz=.014); hs = .450; ha = (0, R.neck + .492 * hs, .024); h = .0092 * Q; SK = '#fddccb'
    H = KidHair(h, low=-.36); f, g = H.fall, H.sweep
    for a, L in ((180, -.440), (157, -.428), (203, -.432), (135, -.444), (225, -.436), (115, -.430), (245, -.442)): f([(a, .44, .02), (a, .30, .052), (a, .06, .064), (a, -.16, .062), (a, -.33, .042), (a, L, .020)], [.05, .092, .098, .096, .082, .016], [.03, .044, .046, .042, .034, .010], hang=True)
    for s, L in ((1, -.405), (-1, -.395)): f([(s * 46, .45, .02), (s * 62, .31, .050), (s * 71, .11, .054), (s * 74, -.11, .046), (s * 74, -.28, .026), (s * 69, L, .012)], [.04, .062, .064, .060, .050, .010], [.022, .034, .036, .034, .026, .008], hang=True); f([(s * 72, .43, .02), (s * 90, .28, .056), (s * 97, .06, .066), (s * 98, -.16, .060), (s * 97, -.32, .040), (s * 93, L - .025, .020)], [.04, .080, .088, .086, .072, .012], [.024, .040, .042, .040, .032, .010], hang=True)
    for s in (1, -1): f([(s * 8, .47, .02), (s * 30, .39, .036), (s * 47, .27, .042), (s * 58, .14, .038)], [.05, .092, .094, .030], [.02, .030, .030, .010])
    # parted on her left, and swept to both sides
    t = [.020, .034, .036, .030, .007]
    for q, w in (([(4, .47, .025), (-24, .35, .052), (-45, .21, .055), (-55, .09, .046), (-62, -.030, .030)], .062), ([(8, .475, .03), (-12, .36, .058), (-29, .23, .062), (-42, .125, .052), (-52, .020, .036)], .068), ([(10, .475, .03), (-2, .37, .060), (-14, .24, .068), (-27, .140, .058), (-39, .048, .042)], .070), ([(12, .48, .035), (6, .37, .062), (-1, .24, .071), (-10, .145, .062), (-22, .058, .046)], .068), ([(20, .47, .025), (36, .35, .052), (48, .21, .055), (55, .09, .046), (60, -.020, .030)], .060), ([(16, .475, .03), (25, .36, .056), (34, .23, .062), (41, .125, .054), (47, .030, .040)], .064)): f(q, [.034, w, w * 1.04, w * .84, .006], t, p=1.8)
    for (a, y), o, b, s in (((62, .080), .078, -.08, .0), ((-60, .090), .078, .08, .0), ((96, .02), .082, -.04, .0), ((-94, .030), .082, .04, .0), ((132, .00), .082, .04, .0), ((-134, .01), .082, -.04, .0), ((178, -.01), .082, .0, .0), ((46, .200), .074, -.06, .0), ((-26, .200), .084, .06, .12), ((-54, .150), .076, .06, .06)): g((a, y), [.026, .056, .070, .074, o], [.045, .092, .098, .078, .008], [.026, .040, .042, .034, .007], bend=b, side=s)
    tuft(H); P = [Piece('head', kidhead(h, nose=(.0215, -.202, .364)), 1200, kidskin(SK, blush=.56), 'head', hs, ha, dens=1.8, face=True, soft=3., line=0., light=smoothlight), Piece('hair', H.c, 1650, H.colour(*HAIR14, ring=(.262, .09, .048, '#e2b698')), 'head', hs, ha, dens=.80)]
    q = K.spot(-38, .140, .084); cl = Clay([q[0] - .07, q[1] - .07, q[2] - .07], [q[0] + .07, q[1] + .07, q[2] + .07], .0070 * Q); cl.add(box(q, (.033, .033, .013), .009, (-16, -38, 9))); P.append(Piece('clip', cl, 60, cloth('#ffce38', edge=.5), 'head', hs, ha, gloss=.6, margin=.05, dens=1.1))      # (one day the little sister will wear it)
    face = kidface(cell=208, ex=.154, ey=-.118, rx=.0610, ry=.0790, white=.0130, lid=.0180, flick=1, lamp=.0280, lx=-.0150, ly=.0250, by=.030, bin=.090, bout=.208, bt=.0112, barch=.017, asym=.005, my=-.292, mw=.044, lift=.007)
    # the school's blazer, a white blouse, a ribbon
    NV = '#33426f'; W, H_, S, N_ = R.waist, R.hip, R.sy, R.neck; B = rows(R, g=.011, y0=H_ - .062, w_=1.04, flare=.014, waist=.98); gp = (.026, .010, .040, .044); L_ = R.up + R.fore
    def relief(j): [j.add(box((s * .066, H_ - .012, sect(B, H_)[3] * .90 + .008), (.031, .010, .012), .004, (0, s * 26, s * -3)), .003) for s in (1, -1)]
    def blazer(P, N, c, col):
        x, y, z = P.T; t, on, th = onarm_(R, P); f = ~on & (z > 0); L = [np.where(f & (np.abs(x) < .045) & (y < W + .10), .0010 - np.abs(x - .017), -1), np.where(on & (th < -.6), .0010 - np.abs(t - L_ + .050), -1)]
        for yy in (W + .052, W - .012): d = np.where(f, np.hypot(x - .002, y - yy) - .0088, 1); col = over(col, d, '#e4b956'); L.append(edge(d, .0014))
        for t_ in (.036, .058): d = np.where(on & (np.abs(th + 1.35) < .3), np.hypot(t - L_ + t_, (th + 1.35) * .046) - .0062, 1); col = over(col, d, '#e4b956')
        return col, lines(*L)
    J = [coat(R, NV, B, gp, k=1.0, cuff=1.05, tris=1500, lap=.80, draw=blazer, relief=relief, lapy=.030, edge_=.13), inner(R, B, '#fbf8f0', gp, lambda P, N, c, col: (col, NOINK(P)), t=.013, y0=H_ - .040, tris=260)]; P += J + [flatcollar(R, J, '#fdfbf5', [(-30, .075), (-30, -.022), (60, -.026), (110, -.036), (140, -.058), (152, -.074), (162, -.058), (168, -.004), (171, .075)], g=.0100, t=.0052, tris=300, draw=lambda P, N, c, col: (col, NOINK(P)))]
    zb = sect(B, S - .02)[1] + sect(B, S - .02)[3] + .013; yb = N_ - .074; bw = Clay([-.09, yb - .13, zb - .07], [.09, yb + .06, zb + .06], .0052 * Q); bw.add(ball((0, yb, zb), (.0135, .0140, .0120)))
    for s in (1, -1): bw.add(Lock([(s * .005, yb, zb), (s * .030, yb + .012, zb + .008), (s * .054, yb + .002, zb - .008)], [.008, .022, .018], [.007, .011, .007], core=(0, yb, 0), p=2.2), .005); bw.add(Lock([(s * .004, yb - .006, zb), (s * .017, yb - .040, zb + .003), (s * .024, yb - .074, zb + .001)], [.007, .012, .014], [.006, .0055, .005], core=(0, yb, 0), p=2.4), .004)
    P.append(Piece('bow', bw, 330, cloth('#c8434c', edge=.45, cool='#6a2a5e'), 'chest', margin=.05, dens=1.1))
    # a pleated skirt to the knee
    def plaid(P, N, c, col): x, y, z = P.T; u = np.arctan2(x, z) * .150; v = y - .372; m = .0785; a, b = np.abs((u + m / 2) % m - m / 2), np.abs((v + .02) % .078 - .039); col = over(col, a - .0165, '#6d7f9c'); col = np.where((b < .0165)[:, None], mix(col, rgb('#4a5a80'), .55), col); col = over(col, np.abs(a - .0290) - .0024, '#f0dcb0'); col = over(col, np.abs(b - .0290) - .0024, '#f0dcb0'); return col, NOINK(P)
    P += [skirt(R, '#94a5b8', .372, .172, plaid, pleat=16, deep=.0070, tris=1050, top=.0, edge_=.18)]; P[-1].dens = 1.25; P += [barelegs(R, SK, '#f0907c', .80, .285, .50, 220)] + socks(R, '#fbf8f0', None, .315, .88, 110)[:] + boots(R, '#6b3a2c', '#2a1a18', L=.232, w=.046, high=.0, tris=260, gloss=.55)
    P += smallhands(R, .150, SK, 400)
    family('mom14', R, P, face, -.118, .0790, hand=.150)
@who
def mom():  # she has slept for five years. The first thing she says is his name
    R = Rig(hip=.836, waist=.968, neck=1.246, sx=.133, sy=1.178, hx=.070, knee=.446, up=.250, fore=.234, a=36, nz=.016); R.follow, R.part, R.hang = .88, 2.2, .36; hs = .446; ha = (0, R.neck + .488 * hs, R.nz + .024); h = .0092 * Q; SK = '#fddccb'
    o = dict(w=.344, jaw=.270, chin=.114, chinz=.004, cheek=.15, ex=.150, ey=-.100, ny=-.196, nz=.390, nr=.0175, bridge=.25, ear=.9, eary=-.095, neck=.092); W, H_, S, N_ = R.waist, R.hip, R.sy, R.neck
    H = longer(KidHair(h, low=-.36), -1.44, -.80); f, g = H.fall, H.sweep; core = (0, .06, -.03)
    # five years of hair, down the back
    for a, x1, L, z1 in ((180, .0, -1.20, -.500), (158, .110, -1.13, -.495), (202, -.115, -1.16, -.495), (136, .215, -1.03, -.470), (224, -.220, -1.07, -.470), (118, .285, -.90, -.420), (242, -.290, -.94, -.420)):
        q = [K.spot(a, y, e) for y, e in ((.44, .02), (.30, .052), (.06, .070), (-.15, .078))]; x0 = q[-1][0]; q += [(x0 * .92 + x1 * .08, -.42, q[-1][2] - .02), (x1 * 1.12, -.72, z1), (x1 * 1.05, (L - .72) / 2 - .02, z1 + .005), (x1 * .92 + .012, L, z1 + .035)]; H.lock(q, [.05, .092, .100, .100, .098, .094, .074, .008], [.03, .044, .046, .044, .042, .042, .034, .007], p=1.6, core=(0, -.1, .4))
    for a, L in ((169, -1.03), (213, -1.00), (147, -.94)): x = K.spot(a, -.15, .09); H.lock([(x[0], -.10, x[2] - .01), (x[0] * .95, -.45, x[2] - .055), (x[0] * .85, -.76, -.535), (x[0] * .80, L, -.500)], [.02, .046, .042, .005], [.012, .026, .024, .005], p=1.6, core=(0, -.4, .4))
    # what fell forward over the shoulders
    for s, L in ((1, -1.00), (-1, -.90)):
        H.lock([K.spot(s * 72, .43, .02), K.spot(s * 90, .28, .056), K.spot(s * 96, .06, .068), K.spot(s * 93, -.15, .062), (s * .356, -.36, .055), (s * .312, -.56, .170), (s * .290, -.76, .268), (s * .235, L, .272)], [.04, .080, .088, .086, .078, .070, .056, .006], [.024, .040, .042, .040, .036, .034, .028, .006], p=1.6, core=(0, -.2, -.10))
        H.lock([K.spot(s * 100, .20, .058), K.spot(s * 108, -.04, .078), (s * .372, -.28, -.045), (s * .345, -.52, -.030)], [.03, .076, .074, .010], [.02, .038, .036, .008], p=1.6)
        H.lock([K.spot(s * 46, .45, .02), K.spot(s * 63, .31, .054), K.spot(s * 73, .11, .058), K.spot(s * 75, -.11, .050), (s * .315, -.31, .140), (s * .290, -.47, .185)], [.04, .062, .064, .056, .040, .005], [.022, .034, .036, .032, .024, .005], p=1.7)
    for s in (1, -1): f([(s * 8, .47, .02), (s * 30, .39, .036), (s * 47, .27, .042), (s * 58, .14, .038)], [.05, .092, .094, .030], [.02, .030, .030, .010])
    # the fringe has grown out: parted, and round the face
    t = [.020, .034, .036, .030, .006]
    for q, w in (([(16, .475, .03), (13, .38, .040), (8, .305, .042), (0, .245, .036)], .064), ([(12, .475, .03), (-8, .39, .054), (-27, .27, .060), (-47, .13, .058), (-64, -.045, .046)], .072), ([(14, .475, .03), (2, .385, .052), (-10, .295, .060), (-28, .190, .058), (-46, .070, .046)], .070), ([(20, .47, .03), (34, .36, .054), (48, .22, .060), (61, .075, .056), (70, -.080, .044)], .070), ([(18, .475, .03), (23, .375, .050), (30, .275, .058), (41, .170, .056), (52, .060, .044)], .064)): f(q, [.034, w, w * 1.04, w * .84, .006], t, p=1.8)
    for (a, y), o_, b, s in (((62, .100), .078, -.08, .0), ((-60, .110), .078, .08, .0), ((96, .02), .084, -.04, .0), ((-94, .030), .084, .04, .0), ((132, .00), .084, .04, .0), ((-134, .01), .084, -.04, .0), ((178, -.01), .084, .0, .0), ((48, .215), .070, -.06, .0), ((-30, .215), .076, .06, .10), ((-58, .165), .074, .06, .06)): g((a, y), [.026, .056, .070, .074, o_], [.045, .092, .098, .078, .008], [.026, .040, .042, .034, .007], bend=b, side=s)
    tuft(H); P = [Piece('head', grownhead(h, **o), 1200, grownskin(SK, warm='#f58d7c', blush=.50, shy=1, nose=.24), 'head', hs, ha, dens=1.8, face=True, soft=2.6, line=0.), Piece('hair', H.c, 2250, H.colour(*HAIR34, ring=(.270, .08, .046, '#dcb09a')), 'lay:%f,%f' % (N_ - .100, N_ + .012), hs, ha, dens=.72)]
    face = kidface(cell=208, ex=.150, ey=-.100, rx=.0525, ry=.0655, white=.0142, lid=.0170, flat=.03, over=.022, flick=1, lamp=.0258, lx=-.0135, ly=.0215, by=.036, bin=.082, bout=.206, bt=.0104, barch=.018, asym=.004, my=-.296, mw=.046, lift=.010)
    # a long gown, a frill at its hem, and the shawl somebody has put round her
    CR = '#f8edd4'; hem = .135; B = rows(R, g=.014, y0=hem, flare=.078, waist=1.0); L_ = R.up + R.fore; j = top_(R, B, sleeves(R, .95, 1.10), h=.0074, pad=.02); R.split = j.split; folds(R, j, .8, under=False); j.warp(lambda X, Y, Z: F(.0100) * np.cos(np.arctan2(X, Z) * F(9)) * step(H_, hem, Y + 0 * X))
    def linen(P, N, c, col):
        x, y, z = P.T; t, on, th = onarm_(R, P); s = np.where(on, th * .050, np.arctan2(x, z) * .200); e = np.where(on, L_ - .050 - t, y - hem - .046); col = over(col, e, '#fffaf0'); u = ((s / .105) % 1 - .5) * .105; k_ = np.where(on, 1, flower(u, y - hem - .098, .026, .018)); lf = np.where(on, 1, np.minimum(leaf(u - .030, y - hem - .082, .10, .020, .0085)[0], leaf(u + .030, y - hem - .082, .40, .020, .0085)[0])); col = over(col, lf, '#a9bb8c'); col = over(col, k_, '#e79a80'); col = over(col, np.where(on, 1, np.hypot(u, y - hem - .098) - .0072), '#fbe3a6'); pl = np.where(~on & (z > 0) & (y > S - .16), np.abs(x) - .0022, 1); col = over(col, pl, '#e6cfa6'); return col, lines(edge(e, .0015))
    G_ = Piece('gown', j, 1500, cloth(CR, size=.06, draw=linen, edge=.25, k=.55, cool='#8a6a86'), 'coat', even=True, crease=.6, dens=1.05); P += [G_, flatcollar(R, [G_], '#fffaf0', [(-30, .060), (-30, -.020), (60, -.026), (110, -.038), (140, -.056), (156, -.060), (166, -.040), (171, -.004), (173, .060)], g=.0075, t=.0050, tris=260, draw=lambda P, N, c, col: (col, NOINK(P)))]
    zf = lambda y: sect(B, y)[1] + sect(B, y)[3] + .022
    def knot(c):
        y = S - .106; c.add(ball((0, y, zf(y)), (.024, .021, .017)), .010)
        for s, l, e in ((1, .150, .052), (-1, .118, .040)): c.add(Lock([(s * .004, y - .004, zf(y)), (s * (e * .55), y - l * .45, zf(y - l * .45) + .004), (s * e, y - l, zf(y - l) - .002)], [.014, .026, .034], [.010, .0080, .0070], core=(0, y - .05, -.2), p=2.8), .006)
    def wool(P, N, col, d, u):
        x, y, z = P.T; a = np.arctan2(x, z) * .19; tail = (np.abs(x) < .10) & (z > 0) & (d < -.004); b1 = np.where(tail, 1, np.abs(d - .028) - .0100); col = over(col, b1, '#fbe9cc'); row = (np.floor((d - .062) / .040) % 2) * .5; q = np.hypot((((a / .052 + row) % 1) - .5) * .052, ((d - .062) % .040) - .020) - .0082; col = over(col, np.where(tail | (d < .062) | (u < .016), 1, q), '#f6cdb4'); yy = S - .106 - y; b2 = np.where(tail, np.abs(yy - np.where(x > 0, .124, .092)) - .0085, 1); col = over(col, b2, '#fbe9cc'); return col, lines(edge(b1, .0013), edge(b2, .0013))
    P += [wrap_(R, [G_], '#d07a70', [(0, S - .080), (18, S - .055), (40, S + .018), (62, N_ - .018), (90, N_ + .010), (180, N_ + .016)], [(0, S - .128), (20, S - .136), (50, S - .150), (90, S - .150), (120, S - .165), (150, W + .070), (180, W - .030)], tris=1300, draw=wool, ends=knot)]
    P += socks(R, '#fbf1dc', None, .27, .92, 110) + pair('shoe', shoe(.236, .050, .016, high=.0, heel=.0, h=.0056 * Q, bulk=1.06, round_=1.), (R.foot, 0, .002), shoepaint('#dfa07e', '#fbf1dc', edge=.4), 'foot', R=(0, 8, 0), tris=230)
    P += smallhands(R, .160, SK, 380)
    family('mom', R, P, face, -.100, .0655)

# ================================================================ before it all
@who
def kinton12():  # his hair is still brown, the whistle not yet bought, and the night at the desk was long and good
    R = Rig(hip=.902, waist=1.046, neck=1.352, sx=.152, sy=1.262, sz=-.002, hx=.076, knee=.482, up=.270, fore=.258, a=36, nz=.028); hs = .440; SK = '#f9d8c4'; BL, B2 = '#5676a4', '#40598a'
    o = dict(w=.312, back=.40, jaw=.226, chin=.110, long=.035, cheek=.08, ex=.134, ey=-.052, ny=-.178, nz=.438, nr=.030, bridge=1.2, nhump=.005, ear=1.04, eara=28, neck=.112, lean=-.10)
    def wave(H):                                             # the same wave from the same parting; it will only have to turn white
        H.cap([(-.30, .02), (-.290, .12), (-.255, .235), (-.17, .318), (-.05, .342), (.10, .322), (.22, .255), (.276, .13), (.292, .02), (.40, -.02), (.40, -1), (-.40, -1), (-.40, -.02)], grow=.028)
        for y, z, w, up, end in ((.375, .20, .076, .610, (.362, .215, .205)), (.41, .09, .086, .660, (.415, .180, .06)), (.43, -.04, .090, .675, (.425, .145, -.08)), (.41, -.18, .090, .640, (.400, .09, -.21)), (.34, -.30, .086, .555, (.345, .01, -.32))):
            H.lock([(-.165, y, z), (-.06, up - .035, z + .035), (.10, up, z + .045), (.272, up - .125, z + .02), end], [.05, w, w * 1.12, w, .012], [.03, .05, .062, .052, .008], p=1.5)
        H.lock([(-.12, .375, .245), (.0, .468, .338), (.14, .425, .352), (.232, .305, .310), (.232, .195, .305)], [.03, .058, .064, .050, .006], [.02, .034, .037, .026, .005], p=1.45)
        for y, z, e in ((.36, .15, (-.378, .02, .03)), (.38, .0, (-.405, .0, -.10)), (.36, -.15, (-.390, -.05, -.22)), (.30, -.28, (-.315, -.11, -.34))): H.lock([(-.155, y + .02, z), (-.255, y + .06, z + .01), (-.352, y - .10, z), e], [.04, .070, .070, .008], [.02, .038, .038, .006])
        for z, e in ((.10, -.02), (.02, -.10), (-.08, -.16)): H.lock([(.32, .16, z), (.376, .06, z - .05), (.358, -.06 + e * .3, z - .13), (.290, -.17 + e * .5, z - .20)], [.03, .054, .048, .006], [.016, .032, .028, .005], both=True)
        for x in (-.20, -.07, .07, .20): H.lock([(x * .9, .24, -.42 + abs(x) * .3), (x * 1.15, .05, -.480 + abs(x) * .4), (x * 1.1, -.16, -.43 + abs(x) * .3), (x * .95, -.31, -.33 + abs(x) * .2)], [.05, .080, .070, .008], [.02, .037, .032, .006])
        H.lock([(-.075, .415, .300), (-.040, .395, .388), (-.062, .300, .420), (-.118, .228, .405)], [.016, .030, .024, .003], [.012, .018, .014, .003]); g, G_ = H.colour('#857262', '#4b3c38', '#bfab98', ring=shine(.415, '#d2c0ae')), H.colour('#b4acaa', '#7c7278', '#e2dcda')
        def pt(P, N, c): a, b = g(P, N, c), G_(P, N, c); x, y, z = P.T; return mix(a[0], b[0], (step(.27, .32, np.abs(x)) * step(.14, .02, y) * step(-.22, -.08, z) * .85)[:, None]), a[1]      # (at the temples it has begun)
        return 1500, pt
    P, ha = head(R, o, hs, wave, SK, warm='#ee8672', blush=.42, nose=.40, age=1, dens=1.0); f = eyes(cell=230, ex=.134, ey=-.052, rx=.0450, ry=.0540, white=.0190, lid=.0150, flat=.11, slope=-.21, low=.05, bag=.05, by=.040, bin=.064, bout=.210, bt=.0165, barch=.020, asym=.005, my=-.318, mw=.052, lift=.007, ny=-.178, nw=.026)
    # the cardigan is new, its sleeves are pushed up and those of the shirt rolled; the tie has given up some hours ago
    W, H_, S, N_ = R.waist, R.hip, R.sy, R.neck; B = rows(R, g=.013, y0=H_ - .092, flare=.016, waist=.98); gp = (.036, .034, .052, .054); u = R.up; y0 = B[0][0]; gx = lambda y: np.interp(y, [y0, W, W + (S - W) * .6, N_ - .05], gp); fz = lambda y: sect(B, y)[1] + sect(B, y)[3]
    def relief(j):
        for s in (1, -1): q, a = spot_(B, s * .108, H_ + .004, -.003); j.add(box(q, (.037, .046, .011), .009, (0, a, 0)), .004)
    def knit(P, N, c, col):
        x, y, z = P.T; t, on, th = onarm_(R, P); fr = ~on & (z > 0); e_ = np.where(fr | (~on & (y > S)), np.abs(x) - gx(y) - .027, 1); lo = np.where(~on, y - y0 - .032, u + .046 - t); w_ = np.minimum(np.where(z > -.02, e_, 1), lo); col = over(col, w_, B2); s = np.where(on, th * .060, np.arctan2(x, z) * .150); L = [edge(w_, .0015), np.where((lo < 0) & (w_ == lo), .0012 - np.abs(((s / .021) % 1) - .5) * .021, -1)]
        for s_ in (1, -1): L.append(np.where(fr & (np.abs(x - s_ * .108) < .034), .0015 - np.abs(y - H_ - .034), -1))
        return dots(P, col, L, [(-gx(yy) - .0145, yy) for yy in (H_ - .050, W - .055, W + .035)], .0105, '#6a4630', .0017), lines(*L)
    def shirt(P, N, c, col): x, y, z = P.T; v = N_ - .058 + 1.25 * np.abs(x) - y; return np.where((v < 0)[:, None], rgb(SK), col), lines(edge(v, .0017), np.where((v > .004) & (np.abs(x) < .03), .0011 - np.abs(x - .017), -1))
    K = coat(R, BL, B, gp, k=1.0, cuff=1.17, tris=1750, draw=knit, relief=relief, end=u + .094, edge_=.11); P += [K, inner(R, B, '#fdfaf2', gp, shirt, t=.015, y0=H_ - .050, tris=380), collar(R, '#fdfaf2', big=.92, open_=1.30, tris=320, draw=lambda P, N, c, col: (col, NOINK(P)))]
    q = Clay([-.42, .86, -.13], [.42, 1.26, .13], .0064 * Q); r = R.arm([[u + .050, 0, 0, .046, .045, .048], [u + .070, 0, 0, .053, .051, .055], [u + .104, 0, 0, .053, .051, .055], [u + .112, 0, 0, .044, .043, .046]]); q.add(r); q.add(r.flip()); P += [Piece('cuffs', q, 236, cloth('#fdfaf2', edge=.2, draw=lambda P, N, c, col: (col, np.where(onarm_(R, P)[0] > u + .086, .0014 - np.abs(onarm_(R, P)[0] - u - .092), -1))), 'sleeve', even=True, margin=.02), arms(R, SK, u + .070, 1.0, tris=300)]
    yk = N_ - .096; zk = fz(yk) - .004; q = Clay([-.10, W - .13, .02], [.10, N_ + .03, zk + .06], .0052 * Q); q.add(Lock([(.002, yk + .020, zk - .002), (.004, yk - .018, zk + .003)], [.0205, .0145], [.0140, .0120], core=(0, yk, 0), p=2.8)); q.add(Lock([(.004, yk - .012, zk + .001), (.008, yk - .080, fz(yk - .08) - .003), (.014, W + .015, fz(W) - .001), (.018, W - .070, fz(W - .07) + .004), (.020, W - .108, fz(W - .10) + .004)], [.0115, .0195, .0255, .0285, .004], [.0075, .0070, .0065, .0060, .004], core=(0, W, 0), p=3.2), .003)
    for s in (1, -1): q.add(Lock([(s * .010, yk + .014, zk - .002), (s * .038, N_ - .044, zk - .024), (s * .060, N_ + .002, zk - .070)], [.010], [.0055], core=(0, N_ - .05, 0), p=2.8), .003)
    P.append(Piece('tie', q, 320, cloth('#96343e', size=.04, edge=.15, k=.7, draw=lambda P, N, c, col: (over(col, np.where(P[:, 1] < yk - .02, np.abs(((P[:, 1] + P[:, 0] * .9) / .058) % 1 - .5) * .058 - .0036, 1), '#e0a48c'), NOINK(P))), 'chest', margin=.04))
    # what he drew at lunch: three circles, and three, and one
    (tx, ty, tz), ta = spot_(B, .108, H_ + .064, -.002); n_ = Clay([-.045, -.06, -.02], [.045, .06, .02], .0036 * Q); n_.add(box((0, 0, 0), (.0275, .040, .0030), .003)); D_ = [(-.016, y) for y in (.004, .016, .028)] + [(.001, y) for y in (.010, .022)] + [(.016, .016)]
    P.append(Piece('note', n_, 60, cloth('#fffdf4', edge=.1, draw=lambda P, N, c, col: (over(over(col, np.where(N[:, 2] > .5, -lines(*[pen(P, [D_[a], D_[b]], .0011, axes=(0, 1), taper=.0) for a, b in ((0, 3), (1, 3), (1, 4), (2, 4), (0, 4), (2, 3), (3, 5), (4, 5))]), 1), '#4a5a86'), np.where(N[:, 2] > .5, np.minimum.reduce([np.hypot(P[:, 0] - a, P[:, 1] - b) - .0040 for a, b in D_]), 1), '#c8434c'), NOINK(P))), 'torso', at=(tx, ty, tz), R=(-3, ta, 7), dens=3.0, margin=.05, line=.6))
    P += [slacks(R, '#8a6b4c', .98, hem=1.05, tris=760, patt=lambda P, N, c, col: (tint(col, np.where(np.abs(N[:, 2]) > .35, .30 * step(.32, .14, np.abs(((P[:, 0] + .003 * np.sin(P[:, 1] * 30)) / .0215) % 1 - .5)), 0), '#4c3626'), np.where(np.abs(N[:, 2]) < .35, .0011 - np.abs(P[:, 2]), -1)))] + boots(R, '#6b3a22', '#2c1c18', L=.290, w=.053, cap='#5a2e1c', laces='#e0c8a0')
    P += hands_(R, 'relax', 'relax', .184, SK); done('kinton12', R, P, f, px=600, light='#9cc6ea', iris='#33507c')
@who
def mack0():  # ten years ago he sold everybody a button. Then he lay down to try it himself
    R = Rig(hip=.870, waist=1.020, neck=1.405, sx=.186, sy=1.302, sz=-.004, hx=.088, knee=.470, up=.284, fore=.266, a=33, nz=.020); hs = .452; SK = '#f8d2b6'
    o = dict(w=.330, back=.41, top=.36, jaw=.284, chin=.148, square=.32, cheek=.08, ex=.138, ey=-.054, ny=-.176, nz=.428, nr=.027, bridge=1.15, ear=.95, eara=20, neck=.172, lean=-.06)
    def slept(H):                                            # what stood up like a crown has lain on a pillow ever since
        H.cap([(-.315, .0), (-.312, .12), (-.285, .235), (-.20, .310), (-.09, .310), (.0, .322), (.10, .310), (.20, .315), (.285, .235), (.312, .12), (.315, .0), (.45, -.03), (.45, -1), (-.45, -1), (-.45, -.03)], grow=.024)
        for q, w in (([(-.150, .420, .02), (-.050, .428, .200), (.075, .355, .345), (.190, .262, .352), (.262, .160, .300)], .070), ([(-.165, .400, .06), (-.095, .385, .260), (.010, .315, .378), (.115, .240, .392), (.200, .168, .345)], .068), ([(-.180, .385, .08), (-.150, .350, .275), (-.075, .285, .378), (.010, .225, .410), (.085, .178, .398)], .062), ([(-.130, .440, -.03), (.030, .458, .110), (.170, .390, .220), (.275, .270, .240), (.318, .130, .190)], .078), ([(-.175, .400, .04), (-.245, .325, .170), (-.296, .215, .200), (-.312, .105, .170)], .062)): H.lock(q, [.026, w, w * .96, w * .72, .006][:len(q) - 1] + [.006], [.012, .030, .028, .022, .006][:len(q) - 1] + [.006], p=1.7)
        for s in (1, -1):
            H.lock([(s * .235, .345, .06), (s * .315, .215, .120), (s * .335, .070, .110), (s * .332, -.060, .090)], [.034, .066, .052, .007], [.014, .028, .024, .006])
            for y in (.20, .09): H.lock([(s * .322, y + .04, .06), (s * .366, y - .02, -.05), (s * .352, y - .12, -.18), (s * .27, y - .22, -.30)], [.03, .062, .058, .009], [.014, .028, .026, .006])
        for x in (-.2, -.07, .07, .2): H.lock([(x * .8, .38, -.26 + abs(x) * .2), (x * 1.05, .20, -.425 + abs(x) * .3), (x * 1.1, .0, -.455 + abs(x) * .3), (x * 1.0, -.215, -.375 + abs(x) * .3)], [.05, .076, .076, .010], [.02, .032, .030, .006])
        H.lock([(-.05, .40, -.27), (-.03, .455, -.36), (.02, .445, -.445), (.07, .400, -.480)], [.022, .034, .024, .003], [.014, .018, .013, .003]); return 1150, H.colour('#5c3a2a', '#2f1a1e', '#a06a44', ring=shine(.275, '#c08a5e'))
    P, ha = head(R, o, hs, slept, SK, blush=.32, nose=.36, age=1, stubble=('#8a6a72', .16)); f = eyes(cell=230, ex=.138, ey=-.054, rx=.0420, ry=.0500, white=.0200, lid=.0165, flat=.16, slope=-.10, low=.12, bag=.26, by=.034, bin=.060, bout=.206, bt=.0160, barch=.012, asym=.004, my=-.304, mw=.054, lift=.003, ny=-.176, nw=.022)
    P += nightclothes(R, '#fbfaf6', '#e6e9ee', '#d3dae2', clip=None) + hands_(R, 'relax', 'relax', .190, SK); done('mack0', R, P, f, px=600, light='#63c8ae', iris='#1f5a52')
