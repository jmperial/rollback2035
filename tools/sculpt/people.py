"""Who they are. Each person has a build, a bearing and clothes of their own.   python people.py kinton son [--fast]"""
import sys, time
from parts import *
from face import sheet, WARM, COLD
from grown import *
OUT = os.environ.get('MODELS') or os.path.join(os.path.dirname(__file__), '../../src/models/'); HEAD = bool(os.environ.get('HEAD')); WHO = {}; Q = 1.          # (MODELS: another folder; HEAD: heads only, for trying out)
def who(f): WHO[f.__name__] = f; return f
def finish(name, rig, pieces, size=1024, face=None, **meta):
    if (Q != 1 or HEAD) and not os.environ.get('MODELS'): raise RuntimeError('a coarse figure would replace the real one: name another folder with MODELS=')
    m = dict(arm=rig.a, leg=rig.hip, top=max(float(p.out(np.array([[0, p.clay.lo[1] + p.clay.h * (p.clay.n[1] - 1), 0]], F))[0, 1]) for p in pieces if p.name == 'head'), chains=rig.chains, **meta); return build(name, pieces, rig.bones, rig.weights, size, m, OUT + name + '.js', face, quick=HEAD)
# trousers: rows of one leg [y, x, z, rx, front, back]; pelvis rows
def trousers(leg, hips, folds=(), h=.0062, k=.035, leg2=None):
    a = np.array([l[:6] for l in leg]); w = a[:, 1].max() + a[:, 3].max() + .02; top = hips[-1][0] + .01; c = Clay([-max(w, max(r[3] for r in hips) + .02), a[0, 0] - .012, -.24], [max(w, max(r[3] for r in hips) + .02), top, .24], h * Q)
    c.add(loft(leg, ends=.008)); r = leg2 or leg; c.add(loft([[l[0], -l[1]] + l[2:] for l in r], ends=.008)); c.add(loft(hips, ends=.01), k); [c.crease(*f) for f in folds]; return c
def pair(name, make, at, paint, bone, s=1., R=None, **o):
    """left and right of the same thing"""
    c = make; return [Piece(name + 'L', c, bone=bone + 'L', s=s, at=at, R=R, paint=paint, **o), Piece(name + 'R', mirror_(c), bone=bone + 'R', s=s, at=(-at[0], at[1], at[2]), R=None if R is None else (R[0], -R[1], -R[2]), paint=paint, **o)]
def mirror_(c):
    q = mirror(c)
    for k in ('so', 'sole', 'm', 'z'):
        if hasattr(c, k): setattr(q, k, getattr(c, k))
    return q

# a garment with both arms; the folds where the arms bend; where on the arm a point lies
def top_(R, B, A, k=.055, h=.0062, ends=.012, pad=.0):
    d = max(max(r[4], r[5]) for r in B) + .05 + pad; w = max(R.Wr[0] + .13, max(r[3] for r in B) + .04); y0 = min(B[0][0] - .04, float(R.Wr[1]) - .10); c = Clay([-w, y0, -d], [w, B[-1][0] + .05 + pad, d], h * Q); c.add(loft(B, ends=ends)); a = R.arm(A); c.add(a, k); c.add(a.flip(), k); c.split = (loft(B, ends=ends), a); return c
def am(R, s, t, x, z): return tuple(np.array(R.onarm(t, x, z)) * np.array([s, 1, 1]))
def folds(R, c, d=1., under=True):
    u = R.up
    for s in (1, -1):
        c.crease([am(R, s, u - .07, -.045, .052), am(R, s, u - .015, .01, .066), am(R, s, u + .035, .055, .03)], .011, .010 * d); c.crease([am(R, s, u + .055, -.03, .056), am(R, s, u + .005, .02, .066), am(R, s, u - .005, .06, .02)], .010, .009 * d)
        if under: c.crease([am(R, s, .04, -.07, .045), am(R, s, .10, -.055, .055), am(R, s, .155, -.02, .064)], .011, .009 * d)
def onarm_(R, P):
    """distance along the nearer arm, whether the point belongs to it, the angle round it"""
    s = np.where(P[:, 0] >= 0, 1, -1).astype(F); q = P * np.stack([s, s * 0 + 1, s * 0 + 1], 1) - R.S; t = q @ R.dir; n = np.array([np.cos(R.a * D), np.sin(R.a * D), 0], F); r = np.linalg.norm(q - t[:, None] * R.dir, axis=1); return t, (r < .112) & ((np.abs(P[:, 0]) > R.sx + .012) | (t > .10)) & (np.abs(P[:, 0]) > R.sx * .6), np.arctan2(q[:, 2], q @ n)
def seam(col, d, w, h): return over(col, np.abs(d) - w, h)

@who
def kinton():
    R = Rig(hip=.90, waist=1.04, neck=1.335, sx=.150, sy=1.245, sz=-.012, hx=.074, knee=.48, up=.27, fore=.26, a=27, wz=-.01, nz=.045)
    # ---- the head: narrow, soft with age; white brows like two small clouds, eyes that have forgiven much
    o = dict(w=.312, back=.40, jaw=.224, chin=.108, long=.05, cheek=.06, ex=.134, ey=-.050, ny=-.178, nz=.438, nr=.031, bridge=1.2, nhump=.005, ear=1.06, eara=30, neck=.112, lean=-.14)
    k = grownhead(.0082 * Q, **o)
    H = Hair(.0085 * Q, **o); H.cap([(-.30, .02), (-.288, .12), (-.25, .25), (-.16, .345), (-.05, .375), (.10, .352), (.22, .272), (.272, .13), (.29, .02), (.40, -.02), (.40, -1), (-.40, -1), (-.40, -.02)], grow=.026)
    # a wave of white that starts at the parting and rolls over like a cloud
    for y, z, w, up, end in ((.37, .20, .070, .60, (.355, .235, .20)), (.41, .09, .080, .655, (.405, .20, .06)), (.43, -.04, .085, .670, (.41, .17, -.08)), (.41, -.18, .085, .635, (.385, .12, -.21)), (.34, -.30, .080, .55, (.33, .04, -.32))):
        H.lock([(-.165, y, z), (-.06, up - .035, z + .035), (.10, up, z + .045), (.265, up - .125, z + .02), end], [.05, w, w * 1.12, w, .012], [.03, .05, .062, .05, .008], p=1.5)
    H.lock([(-.12, .385, .235), (.0, .475, .33), (.14, .43, .345), (.225, .315, .30), (.215, .225, .30)], [.03, .055, .06, .045, .006], [.02, .034, .036, .024, .005], p=1.45)
    for y, z, e in ((.36, .15, (-.375, .05, .03)), (.38, .0, (-.40, .03, -.10)), (.36, -.15, (-.385, -.02, -.22)), (.30, -.28, (-.31, -.08, -.34))): H.lock([(-.155, y + .02, z), (-.25, y + .06, z + .01), (-.345, y - .10, z), e], [.04, .066, .066, .008], [.02, .036, .036, .006])
    for z, e in ((.10, -.02), (.02, -.10), (-.08, -.16)): H.lock([(.32, .16, z), (.372, .06, z - .05), (.352, -.05 + e * .3, z - .13), (.285, -.15 + e * .5, z - .20)], [.03, .052, .044, .006], [.016, .030, .026, .005], both=True)
    for x in (-.20, -.07, .07, .20): H.lock([(x * .9, .24, -.42 + abs(x) * .3), (x * 1.15, .05, -.475 + abs(x) * .4), (x * 1.1, -.14, -.42 + abs(x) * .3), (x * .95, -.27, -.31 + abs(x) * .2)], [.05, .078, .066, .008], [.02, .036, .03, .006])
    hs, ha = .440, (0, 1.565, .088)
    face = grownface(cell=288, ex=.134, ey=-.050, rx=.0425, ry=.0510, white=.0195, lid=.0145, flat=.14, slope=-.20, low=.08, bag=.10, sign='back', lamp=.0370, lx=-.002, ly=.004, by=.036, bin=.062, bout=.206, bt=.0150, barch=.014, bushy=5, blen=1.1, my=-.318, mw=.048, curve=-.007, ny=-.178, nw=.026)
    P = [Piece('head', k, 2300, grownskin('#f9d8c4', blush=.42, age=3), 'head', hs, ha, dens=1.9, face=True, soft=2.4, line=0.), Piece('hair', H.c, 2200, H.colour('#e6e6f0', '#a3a6c4', '#ffffff', ring=(.40, .10, .040, '#ffffff')), 'head', hs, ha, dens=1.15)]
    # ---- a referee's shirt under an old cardigan
    B = [[.80, 0, .006, .146, .104, .112, 2.4], [.90, 0, .006, .148, .108, .115, 2.4], [1.02, 0, 0, .140, .102, .112, 2.3], [1.13, 0, -.008, .150, .100, .124, 2.3], [1.22, 0, -.012, .146, .088, .122, 2.3], [1.285, 0, .0, .100, .070, .096, 2.2], [1.345, 0, .022, .062, .058, .066, 2]]
    sh = Clay([-.18, .86, -.16], [.18, 1.40, .18], .0062 * Q); sh.add(loft([[r[0], r[1], r[2], r[3] - .011, r[4] - .011, r[5] - .011, r[6]] for r in B], ends=.01)); sh.add(loft([[1.31, 0, .020, .066, .066, .066], [1.372, 0, .032, .060, .058, .060]], ends=.006), .01)
    for s in (1, -1): sh.add(Lock([(0, 1.375, -.045), (s * .058, 1.375, .0), (s * .050, 1.340, .072), (s * .026, 1.285, .092)], [.020, .024, .026, .008], [.006, .006, .006, .004], core=(0, 1.2, 0), p=2.2), .004)
    def stripes(P, N, c, col):
        x = P[:, 0] + .006 * np.sin(P[:, 1] * 16); d = np.abs(((x + .013) % .052) - .026) - .0130; body = P[:, 1] < 1.325; col = over(col, np.where(body & (N[:, 2] > -.4), d, 1), '#26222e'); col = over(col, np.where(body, 1, -1) * 1., '#26222e'); return col, lines(edge(np.abs(P[:, 0]) - .016, .0014) - (P[:, 1] > 1.29) - (P[:, 2] < 0), np.where(P[:, 2] > 0, .0045 - np.linalg.norm(np.stack([P[:, 0], ((P[:, 1] - .90) % .075) - .0375], 1), axis=1), -1))
    cg = Clay([-.60, .76, -.18], [.60, 1.40, .19], .0062 * Q); cg.add(loft(B, ends=.012)); arm = R.arm([[-.03, 0, 0, .046, .046, .05], [.05, 0, 0, .066, .064, .070], [.16, 0, 0, .061, .058, .064], [.27, .002, -.004, .059, .056, .064], [.36, 0, 0, .060, .058, .060], [.46, 0, 0, .061, .058, .058], [.505, 0, 0, .053, .052, .052], [.535, 0, 0, .050, .049, .049]]); cg.add(arm, .05); cg.add(arm.flip(), .05)
    cg.cut(prism([(-.014, .70), (.050, .70), (.056, .95), (.060, 1.14), (.064, 1.27), (.052, 1.45), (-.052, 1.45), (-.062, 1.27), (-.054, 1.12), (-.026, .93)], .0, .3, .004), .004)
    for pts in ([(-.0, 1.352, -.062), (.055, 1.350, -.02), (.071, 1.300, .058), (.066, 1.20, .086), (.062, 1.05, .104), (.058, .90, .110), (.054, .795, .106)], [(.0, 1.352, -.062), (-.055, 1.350, -.02), (-.071, 1.300, .058), (-.064, 1.18, .088), (-.050, 1.03, .108), (-.028, .92, .113), (-.018, .795, .108)]): cg.add(Lock(pts, [.014, .017, .021, .021, .018, .015, .013], [.010, .011, .011, .010, .009, .009, .008], core=(0, 1.1, 0), p=2.2, n=26), .004)
    for s in (1, -1): cg.add(box((s * .098, .905, .082), (.041, .047, .022), .012, (0, s * 30, 0)), .006); cg.push(tube([(s * .062, .952, .118), (s * .13, .945, .080)], .006), .005, .006)
    cg.push(func(lambda x, y, z: np.abs(y - F(.835)) - F(.001), [-.2, .82, -.2], [.2, .85, .2]), .006, .006)
    for s in (1, -1):
        for t in (.468,): e = R.onarm(t); d_ = R.dir * np.array([s, 1, 1], F); o_ = np.array(e) * np.array([s, 1, 1]); cg.push(func(lambda x, y, z, d_=d_, o_=o_: np.where(x * s > .2, np.abs((x - F(o_[0])) * d_[0] + (y - F(o_[1])) * d_[1] + (z - F(o_[2])) * d_[2]) - F(.001), F(1)), [min(s * .2, s * .6), .78, -.12], [max(s * .2, s * .6), 1.1, .12]), .006, .006)
        m = lambda t, x, z: tuple(np.array(R.onarm(t, x, z)) * np.array([s, 1, 1])); cg.crease([m(.20, -.03, .055), m(.255, .01, .062), m(.30, .05, .03)], .012, .012); cg.crease([m(.33, -.02, .058), m(.285, .02, .062), m(.27, .055, .02)], .011, .010); cg.crease([m(.38, .02, .052), m(.42, -.03, .050)], .010, .008); cg.crease([m(.06, -.055, .04), m(.12, -.045, .045), m(.17, -.02, .055)], .012, .010)
    cg.crease([(.13, 1.13, .07), (.10, 1.04, .102), (.115, .97, .098)], .013, .010); cg.crease([(-.14, 1.10, .055), (-.11, 1.02, .098), (-.075, .96, .115)], .013, .010); cg.crease([(-.10, 1.10, -.128), (-.02, 1.05, -.135), (.09, 1.09, -.128)], .015, .010); cg.crease([(-.12, 1.0, -.10), (.0, .955, -.122), (.12, 1.0, -.10)], .013, .008)
    def knit(P, N, c, col):
        x, y, z = P.T; rib = np.where(y < .834, .0016 - np.abs(((np.arctan2(x, z) * 22) % 1) - .5) * .02, -1); L = [rib]
        for s in (1, -1):
            t, r = R.along(P, s); a = np.arctan2(z, x * s * .8 - .2 + y * .6); L.append(np.where((t > .472) & (x * s > .2), .0016 - np.abs(((np.arctan2(z, (P * np.array([s, 1, 1], F) - R.S) @ np.array([np.cos(R.a * D), np.sin(R.a * D), 0], F)) * 9 / 3.14) % 1) - .5) * .02, -1)); q = (P * np.array([s, 1, 1], F) - np.array(R.onarm(.285, .035, -.05), F)); e = np.linalg.norm(q * np.array([.8, .8, 1]), axis=1) - .046; m = np.where(z < -.004, e, 1.); col = over(col, m, '#7a4a34'); L.append(np.where(z < 0, edge(e, .002), -1)); L.append(np.where((z < 0) & (np.sin(np.arctan2(q[:, 1], q[:, 0]) * 13) > 0), edge(e + .008, .0014), -1))
        for i, yy in enumerate((.88, .985, 1.09)): d = np.linalg.norm(P - np.array([[-.030, -.040, -.053][i], yy, [.112, .108, .094][i]], F), axis=1) - .0098; col = over(col, d, '#5a3828'); L.append(edge(d, .0018))
        return col, lines(*L)
    P += [Piece('shirt', sh, 1100, cloth('#f1ece2', size=.05, draw=stripes, edge=.2), 'torso'), Piece('cardigan', cg, 3400, cloth('#5d7396', size=.045, draw=knit, edge=.45), 'torso', even=True, crease=1.1)]
    P += [Piece('card', Clay([-.12, 1.06, .02], [-.03, 1.2, .14], .004).add(box((-.078, 1.135, .093), (.0215, .036, .005), .003, (-9, -14, 8))), 60, cloth('#d8262c'), 'chest', margin=.05)]
    w = Clay([-.06, .98, .06], [.06, 1.36, .16], .0036); [w.add(tube([(s * .052, 1.345, .072), (s * .040, 1.24, .098), (s * .012, 1.115, .116), (0, 1.090, .118)], .0040, 14)) for s in (1, -1)]; P += [Piece('cord', w, 420, cloth('#c8302c', edge=.2), 'torso', margin=.03)]
    w = Clay([-.05, 1.0, .08], [.05, 1.12, .17], .0033); w.add(ball((.004, 1.052, .126), (.0235, .0235, .0150))); w.add(box((-.020, 1.066, .126), (.024, .0095, .0125), .004)); w.cut(box((.004, 1.078, .126), (.006, .012, .02), .001)); w.add(tube([(0, 1.075, .124), (.006, 1.086, .122)], .005)); P += [Piece('whistle', w, 300, cloth('#e6b43c', edge=1.), 'chest', gloss=.9, margin=.03)]
    # ---- corduroys, brown shoes, a stick
    leg = [[.095, .088, .004, .056, .064, .062, 2.2], [.13, .087, .004, .059, .064, .063, 2.2], [.30, .083, .0, .056, .060, .062], [.48, .080, .004, .060, .062, .064], [.66, .076, .004, .066, .070, .074], [.78, .070, .002, .066, .080, .088], [.86, .060, .0, .062, .080, .088]]
    tr = trousers(leg, [[.78, 0, .002, .118, .084, .092, 2.3], [.86, 0, .002, .118, .084, .092, 2.3], [.93, 0, .0, .110, .080, .088, 2.3]], [([(s * .035, .17, .055), (s * .085, .150, .070), (s * .135, .175, .040)], .012, .013) for s in (1, -1)] + [([(s * .045, .225, .05), (s * .09, .205, .062), (s * .13, .22, .04)], .011, .009) for s in (1, -1)] + [([(s * .04, .50, .055), (s * .085, .47, .066), (s * .13, .49, .045)], .012, .010) for s in (1, -1)] + [([(.012, .80, .085), (.05, .75, .082), (.10, .735, .070)], .013, .011), ([(-.012, .79, .085), (-.055, .73, .080), (-.10, .72, .066)], .013, .011)])
    P += [Piece('trousers', tr, 1500, cloth('#7d6248', size=.04, draw=lambda P, N, c, col: (col, .0011 - np.abs(((P[:, 0] + .003 * np.sin(P[:, 1] * 30)) % .017) - .0085) - .4 * (N[:, 2] < .1) - .4 * (noise(P[:, 0] * 60, P[:, 1] * 9, P[:, 2] * 9) < .46))), 'legs', even=True)]
    P += pair('shoe', shoe(.295, .053, .022, heel=.008, h=.0045 * Q), (R.foot, 0, 0), shoepaint('#6b3a22', '#2c1c18', cap='#5a2e1c', laces='#2c1c18'), 'foot', R=(0, 6, 0), tris=420, gloss=.45)
    P += pair('hand', hand('grip', .019 * Q), tuple(R.Wr + R.dir * .0), handskin('#f9d8c4'), 'hand', s=.185, flesh=True, R=(0, 0, R.a), tris=720, dens=1.1)
    # the stick stands on its own bone: the hand rests on it
    R.bones.append(['cane', 'root', -.36, .80, .16]); ca = Clay([-.42, -.01, .10], [-.30, .90, .30], .0055); ca.add(cone((-.36, .012, .16), (-.36, .80, .16), .0098, .0125)); ca.add(cone((-.36, 0, .16), (-.36, .035, .16), .0145, .0145)); ca.add(tube([(-.36, .79, .115), (-.36, .826, .135), (-.36, .832, .175), (-.36, .812, .225)], [.013, .017, .018, .014]), .01)
    P += [Piece('cane', ca, 420, cloth('#4a2c20', draw=lambda P, N, c, col: (over(over(col, P[:, 1] - .035, '#2a2430'), np.abs(P[:, 1] - .775) - .012, '#d8a840'), edge(np.abs(P[:, 1] - .775) - .012, .0016))), 'cane', gloss=.4)]
    finish('kinton', R, P, 1024, face, iris='#33507c', lamp=WARM, mouth='#7c2a34', kid=soft(face, '#9cc6ea'), pen=.92)
