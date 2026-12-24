"""Sculpting. Shapes are added, carved and creased on a grid of distances, turned into a light mesh, unwrapped, painted
(flat colour + pen lines kept as distances, so they stay sharp when the camera is close) and written out for the game."""
import numpy as np, base64, io, json, os
from skimage import measure
from scipy import ndimage as ndi
from scipy.interpolate import PchipInterpolator, CubicSpline
import fast_simplification, xatlas
from PIL import Image
F = np.float32
D = np.pi / 180

# ---------------------------------------------------------------- joining distances
def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * F(0.25)
def smax(a, b, k): return -smin(-a, -b, k)
def clamp(x, a=0., b=1.): return np.minimum(np.maximum(x, F(a)), F(b))
def step(a, b, x): t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t
def rotm(rx=0, ry=0, rz=0):
    a, b, c = rx * D, ry * D, rz * D; X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]]); Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return (Z @ Y @ X).astype(F)

class Prim:
    """a shape: f(x, y, z) -> distance; lo, hi: the box it lives in"""
    def __init__(s, f, lo, hi): s.f = f; s.lo = np.array(lo, F); s.hi = np.array(hi, F)
    def __call__(s, P): return s.f(P[..., 0], P[..., 1], P[..., 2])
    def moved(s, t):
        t = np.array(t, F); f = s.f; return Prim(lambda x, y, z: f(x - t[0], y - t[1], z - t[2]), s.lo + t, s.hi + t)
    def flip(s):
        f = s.f; return Prim(lambda x, y, z: f(-x, y, z), [-s.hi[0], s.lo[1], s.lo[2]], [-s.lo[0], s.hi[1], s.hi[2]])
    def grow(s, r): f = s.f; return Prim(lambda x, y, z: f(x, y, z) - F(r), s.lo - r, s.hi + r)

def local(c, R):
    c = np.array(c, F)
    if R is None: return lambda x, y, z: (x - c[0], y - c[1], z - c[2])
    return lambda x, y, z: ((x - c[0]) * R[0, 0] + (y - c[1]) * R[1, 0] + (z - c[2]) * R[2, 0], (x - c[0]) * R[0, 1] + (y - c[1]) * R[1, 1] + (z - c[2]) * R[2, 1], (x - c[0]) * R[0, 2] + (y - c[1]) * R[1, 2] + (z - c[2]) * R[2, 2])

def ball(c, r, rot=None):
    r = np.array([r] * 3 if np.isscalar(r) else r, F); L = local(c, None if rot is None else rotm(*rot)); m = r.max() if rot is not None else r
    def f(x, y, z):
        x, y, z = L(x, y, z); a = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2) + F(1e-6); b = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2) + F(1e-6); return a * (a - 1) / b
    return Prim(f, np.array(c) - m, np.array(c) + m)

def box(c, half, r=0.01, rot=None):
    h = np.array(half, F) - F(r); L = local(c, None if rot is None else rotm(*rot)); m = np.linalg.norm(half) if rot is not None else np.array(half)
    def f(x, y, z):
        x, y, z = L(x, y, z); a, b, e = np.abs(x) - h[0], np.abs(y) - h[1], np.abs(z) - h[2]; return np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2 + np.maximum(e, 0) ** 2) + np.minimum(np.maximum(a, np.maximum(b, e)), 0) - F(r)
    return Prim(f, np.array(c) - m, np.array(c) + m)

def cone(a, b, ra, rb):
    a, b = np.array(a, F), np.array(b, F); ab = b - a; L = F(ab @ ab)
    def f(x, y, z):
        px, py, pz = x - a[0], y - a[1], z - a[2]; t = clamp((px * ab[0] + py * ab[1] + pz * ab[2]) / L); return np.sqrt((px - ab[0] * t) ** 2 + (py - ab[1] * t) ** 2 + (pz - ab[2] * t) ** 2) - (F(ra) + F(rb - ra) * t)
    m = max(ra, rb); return Prim(f, np.minimum(a, b) - m, np.maximum(a, b) + m)

def spline(pts, n):
    p = np.array(pts, float);
    if len(p) == 2: return (p[0] + (p[1] - p[0]) * np.linspace(0, 1, n)[:, None]).astype(F)
    s = np.r_[0, np.cumsum(np.maximum(1e-6, np.linalg.norm(np.diff(p, axis=0), axis=1)) ** 0.5)]; return CubicSpline(s / s[-1], p, axis=0)(np.linspace(0, 1, n)).astype(F)
def along(v, n):
    v = np.atleast_1d(np.array(v, float)); return np.full(n, v[0], F) if len(v) == 1 else PchipInterpolator(np.linspace(0, 1, len(v)), v)(np.linspace(0, 1, n)).astype(F)

def tube(pts, rad, n=0):
    """a round tube along a curve; rad: one radius or several along it"""
    n = n or max(6, len(pts) * 5); p, r = spline(pts, n), along(rad, n)
    def f(x, y, z):
        d = None
        for i in range(n - 1):
            a, ab = p[i], p[i + 1] - p[i]; L = F(ab @ ab) + F(1e-12); px, py, pz = x - a[0], y - a[1], z - a[2]; t = clamp((px * ab[0] + py * ab[1] + pz * ab[2]) / L); e = np.sqrt((px - ab[0] * t) ** 2 + (py - ab[1] * t) ** 2 + (pz - ab[2] * t) ** 2) - (r[i] + (r[i + 1] - r[i]) * t); d = e if d is None else np.minimum(d, e)
        return d
    return Prim(f, (p - r[:, None]).min(0), (p + r[:, None]).max(0))

class Lock(Prim):
    """a clump of hair (or a fold of cloth): a flat, ridged ribbon along a curve. w, t: half width and thickness along it; up: the way its face looks (away from `core`)"""
    def __init__(s, pts, w, t, core=(0, 0.1, -0.05), n=0, p=1.45, up=None, twist=0):
        n = n or max(8, len(pts) * 4); s.p = spline(pts, n); s.w, s.t, s.n, s.pw = along(w, n), along(t, n), n, p; T = np.gradient(s.p, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
        U = (s.p - np.array(core, F)) if up is None else np.tile(np.array(up, F), (n, 1)); U = U - T * (U * T).sum(1)[:, None]; U /= np.linalg.norm(U, axis=1)[:, None] + 1e-9
        if twist: a = np.linspace(0, twist * D, n)[:, None]; B = np.cross(T, U); U = U * np.cos(a) + B * np.sin(a)
        s.T, s.U, s.B = T.astype(F), U.astype(F), np.cross(T, U).astype(F); m = np.maximum(s.w, s.t)[:, None]; super().__init__(lambda x, y, z: s.full(x, y, z)[0], (s.p - m).min(0), (s.p + m).max(0))
    def full(s, x, y, z):
        """distance, place along (0..1), place across (-1..1)"""
        best = None
        for i in range(s.n - 1):
            a, ab = s.p[i], s.p[i + 1] - s.p[i]; L = F(ab @ ab) + F(1e-12); px, py, pz = x - a[0], y - a[1], z - a[2]; t = clamp((px * ab[0] + py * ab[1] + pz * ab[2]) / L); px, py, pz = px - ab[0] * t, py - ab[1] * t, pz - ab[2] * t
            q = px * px + py * py + pz * pz; U, B = s.U[i] + (s.U[i + 1] - s.U[i]) * 0.5, s.B[i] + (s.B[i + 1] - s.B[i]) * 0.5; w, h = s.w[i] + (s.w[i + 1] - s.w[i]) * t, s.t[i] + (s.t[i + 1] - s.t[i]) * t
            u, v = (px * B[0] + py * B[1] + pz * B[2]), (px * U[0] + py * U[1] + pz * U[2]); e = np.maximum(np.sqrt(np.maximum(q - u * u - v * v, 0)), 0)
            k = ((np.abs(u) / w) ** s.pw + (np.abs(v) / h) ** s.pw + F(1e-9)) ** F(1 / s.pw); r = np.sqrt(u * u + v * v) + F(1e-6); d = np.maximum(r * (1 - 1 / k), (k - 1) * np.minimum(w, h)) ; d = np.where(k > 1, np.sqrt(d * d + e * e), d + e)
            if best is None: best = [d, (i + t) / (s.n - 1), u / w]
            else: m = d < best[0]; best = [np.where(m, d, best[0]), np.where(m, (i + t) / (s.n - 1), best[1]), np.where(m, u / w, best[2])]
        return best

def loft(rows, o=(0, 0, 0), rot=None, ends=0.02):
    """a body given by its sections. rows: [y, cx, cz, rx, front, back, squareness]"""
    a = np.array([list(r) + [2.0] * (7 - len(r)) for r in rows], float); y0, y1 = a[0, 0], a[-1, 0]; q = [PchipInterpolator(a[:, 0], a[:, i]) for i in range(1, 7)]; R = None if rot is None else rotm(*rot); L = local(o, R); ys = np.linspace(y0, y1, 400); tab = [c(ys) for c in q]
    def f(x, y, z):
        x, y, z = L(x, y, z); yy = np.clip(y, y0, y1); cx, cz, rx, rf, rb, p = [np.interp(yy, ys, t).astype(F) for t in tab]; x, z = x - cx, z - cz; rz = np.where(z > 0, rf, rb); r = np.sqrt(x * x + z * z) + F(1e-6); k = ((np.abs(x) / rx) ** p + (np.abs(z) / rz) ** p + F(1e-9)) ** (1 / p); d = r * (1 - 1 / np.maximum(k, F(0.05))); return smax(d, np.maximum(y - F(y1), F(y0) - y), ends)
    m = np.array([np.max(np.abs(a[:, 1]) + a[:, 3]), 0, np.max(np.abs(a[:, 2]) + np.maximum(a[:, 4], a[:, 5]))]); lo, hi = np.array([-m[0], y0, -m[2]]), np.array([m[0], y1, m[2]])
    if R is not None: c = np.array([[lo[0], hi[0]][i & 1] * R[:, 0] + [lo[1], hi[1]][i >> 1 & 1] * R[:, 1] + [lo[2], hi[2]][i >> 2] * R[:, 2] for i in range(8)]); lo, hi = c.min(0), c.max(0)
    return Prim(f, lo + np.array(o), hi + np.array(o))

def poly2(pts):
    p = np.array(pts, F)
    def f(x, y):
        d = None; s = None; n = len(p)
        for i in range(n):
            a, b = p[i], p[i - 1]; ex, ey = b[0] - a[0], b[1] - a[1]; wx, wy = x - a[0], y - a[1]; t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey + F(1e-12))); q = (wx - ex * t) ** 2 + (wy - ey * t) ** 2; d = q if d is None else np.minimum(d, q)
            c1, c2, c3 = y >= a[1], y < b[1], ex * wy > ey * wx; m = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3); s = np.where(m, -1, 1).astype(F) if s is None else np.where(m, -s, s)
        return s * np.sqrt(d)
    return f
def prism(pts, z0, z1, r=0.004, o=(0, 0, 0), rot=None):
    """a flat outline (x, y), given thickness from z0 to z1"""
    g = poly2(pts); L = local(o, None if rot is None else rotm(*rot)); zc, hz = (z0 + z1) / 2, (z1 - z0) / 2 - r; p = np.array(pts); m = np.linalg.norm(np.abs(p).max(0).tolist() + [max(abs(z0), abs(z1))])
    def f(x, y, z):
        x, y, z = L(x, y, z); a, b = np.broadcast_arrays(g(x, y) + F(r), np.abs(z - F(zc)) - F(hz)); return np.minimum(np.maximum(a, b), 0) + np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) - F(r)
    if rot is None: return Prim(f, [p[:, 0].min() + o[0], p[:, 1].min() + o[1], z0 + o[2]], [p[:, 0].max() + o[0], p[:, 1].max() + o[1], z1 + o[2]])
    return Prim(f, np.array(o) - m, np.array(o) + m)
def plane(n, o):
    n = np.array(n, F); n /= np.linalg.norm(n); o = np.array(o, F); return Prim(lambda x, y, z: (x - o[0]) * n[0] + (y - o[1]) * n[1] + (z - o[2]) * n[2], [-9] * 3, [9] * 3)
def func(f, lo, hi): return Prim(f, lo, hi)

# ---------------------------------------------------------------- smooth random numbers
_rs = np.random.RandomState(7); _lat = _rs.rand(32, 32, 32).astype(F)
def noise(x, y, z):
    x, y, z = np.broadcast_arrays(x, y, z); i, j, k = np.floor(x).astype(int), np.floor(y).astype(int), np.floor(z).astype(int); a, b, c = x - i, y - j, z - k; a, b, c = a * a * (3 - 2 * a), b * b * (3 - 2 * b), c * c * (3 - 2 * c); g = lambda p, q, r: _lat[(i + p) & 31, (j + q) & 31, (k + r) & 31]
    return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), a), mix(g(0, 1, 0), g(1, 1, 0), a), b), mix(mix(g(0, 0, 1), g(1, 0, 1), a), mix(g(0, 1, 1), g(1, 1, 1), a), b), c).astype(F)

# ---------------------------------------------------------------- the grid
class Clay:
    def __init__(s, lo, hi, h):
        s.lo = np.array(lo, F); s.h = F(h); s.n = np.ceil((np.array(hi) - s.lo) / h).astype(int) + 1; s.ax = [s.lo[i] + s.h * np.arange(s.n[i], dtype=F) for i in range(3)]; s.d = np.full(s.n, 0.5, F)
    def like(s): q = Clay.__new__(Clay); q.lo, q.h, q.n, q.ax = s.lo, s.h, s.n, s.ax; q.d = np.full(s.n, 0.5, F); return q
    def sub(s, p, m):
        a = np.clip(np.floor((p.lo - m - s.lo) / s.h).astype(int), 0, s.n - 1); b = np.clip(np.ceil((p.hi + m - s.lo) / s.h).astype(int) + 1, 1, s.n); return tuple(slice(i, j) for i, j in zip(a, b))
    def at(s, p, q): return p.f(s.ax[0][q[0]][:, None, None], s.ax[1][q[1]][None, :, None], s.ax[2][q[2]][None, None, :])
    def add(s, p, k=0.): q = s.sub(p, k + 0.02); s.d[q] = smin(s.d[q], s.at(p, q), k); return s
    def cut(s, p, k=0.): q = s.sub(p, k + 0.02); s.d[q] = smax(s.d[q], -s.at(p, q), k); return s
    def keep(s, p, k=0.): q = (slice(None),) * 3; s.d[q] = smax(s.d[q], s.at(p, q), k); return s
    def join(s, o, k=0.): s.d = smin(s.d, o.d, k); return s
    def push(s, p, depth, w):
        """a soft dent (depth > 0) or swelling (depth < 0) round a shape, w wide"""
        q = s.sub(p, w * 2.5); e = s.at(p, q); s.d[q] += F(depth) * np.exp(-(np.maximum(e, 0) / F(w)) ** 2); return s
    def crease(s, pts, r, depth):
        """a fold: a groove along a curve that fades at both ends"""
        n = max(6, len(pts) * 4); return s.push(tube(pts, [r * 0.2, r, r * 0.2], n), depth, r * 1.1)
    def warp(s, f): X, Y, Z = s.ax[0][:, None, None], s.ax[1][None, :, None], s.ax[2][None, None, :]; s.d += f(X, Y, Z).astype(F); return s
    def smooth(s, vox): s.d = ndi.gaussian_filter(s.d, vox); return s
    def get(s, P, d=None, fill=0.5): return ndi.map_coordinates(s.d if d is None else d, ((P - s.lo) / s.h).T, order=1, mode='constant', cval=fill).astype(F)
    def grad(s, P, d=None):
        e = float(s.h); d = s.d if d is None else d; g = np.stack([s.get(P + np.eye(3, dtype=F)[i] * e, d) - s.get(P - np.eye(3, dtype=F)[i] * e, d) for i in range(3)], 1); return g / (np.linalg.norm(g, axis=1)[:, None] + 1e-9)
    def mesh(s, tris, even=False, soft=1.2):
        d = np.minimum(s.d, 0.5).copy(); d[[0, -1]] = 0.5; d[:, [0, -1]] = 0.5; d[:, :, [0, -1]] = 0.5; v, f, _, _ = measure.marching_cubes(d, 0.0); v = v.astype(F); f = f.astype(np.int32)
        lab, n = split(len(v), f)
        if n > 1: cnt = np.bincount(lab[f[:, 0]]); keep = cnt[lab[f[:, 0]]] > 60; f = f[keep]; u, inv = np.unique(f, return_inverse=True); v = v[u]; f = inv.reshape(-1, 3).astype(np.int32)
        if even:  # an even net bends well: thin it in small steps
            for t in np.geomspace(len(f), tris, 4)[1:]: v, f = fast_simplification.simplify(v, f, target_count=int(t), agg=5)
        elif len(f) > tris: v, f = fast_simplification.simplify(v, f, target_count=int(tris), agg=5)
        P = s.lo + v.astype(F) * s.h; b = ndi.gaussian_filter(s.d, soft) if soft else s.d
        for _ in range(2): P = P - np.clip(s.get(P), -s.h * 1.5, s.h * 1.5)[:, None] * s.grad(P)
        N = s.grad(P, b); s.soft = b; return P.astype(F), f.astype(np.int32), N.astype(F)
class Strip:
    """a thin ribbon (paper, a strap) made directly as a mesh: two faces along a curve. up: function(point) -> the way the paper stands"""
    def __init__(s, pts, w, n=60, m=2, t=.0022, up=None, lift=None):
        p = spline(pts, n); T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; U = np.array([up(q) for q in p], F); U -= T * (U * T).sum(1)[:, None]; U /= np.linalg.norm(U, axis=1)[:, None]; B = np.cross(T, U); W = along(w, n); a = np.linspace(-1, 1, m + 1); s.ln = float(np.linalg.norm(np.diff(p, axis=0), axis=1).sum())
        V, N, X = [], [], []
        for sd in (1, -1):
            for i in range(n):
                for q in a: V.append(p[i] + B[i] * q * W[i] + U[i] * sd * t); N.append(U[i] * sd); X.append((i / (n - 1), q))
        k = m + 1; f = []
        for sd in (0, 1):
            for i in range(n - 1):
                for j in range(m): o = sd * n * k; q = [o + i * k + j, o + i * k + j + 1, o + (i + 1) * k + j + 1, o + (i + 1) * k + j]; g = [(q[0], q[1], q[2]), (q[0], q[2], q[3])]; f += [c[::-1] for c in g] if sd == 0 else g
        s.V, s.N, s.f, s.X = np.array(V, F), np.array(N, F), np.array(f, np.int32), np.array(X, F); s.lo, s.h, s.n, s.d = s.V.min(0) - .02, F(.01), np.array([2, 2, 2]), np.full((2, 2, 2), .5, F); s.b1 = s.b2 = s.d; a, b, c = s.V[s.f[0]]; 
        if np.dot(np.cross(b - a, c - a), s.N[s.f[0][0]]) < 0: s.f = s.f[:, ::-1]
        from scipy.spatial import cKDTree; s.T = cKDTree(p); s.P, s.B, s.W, s.cnt = p, B, W, n
    def mesh(s, tris, even=False, soft=0): return s.V.copy(), s.f.copy(), s.N.copy()
    def get(s, P, d=None, fill=.5): return np.full(len(P), .5, F)
    def place(s, P):
        """metres along the ribbon and across it"""
        d, i = s.T.query(P, k=2); w = d[:, 1] / (d.sum(1) + 1e-9); a = i[:, 0] * w + i[:, 1] * (1 - w); j = i[:, 0]; return (a / (s.cnt - 1) * s.ln).astype(F), ((P - s.P[j]) * s.B[j]).sum(1)
def split(n, f):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e = np.r_[f[:, [0, 1]], f[:, [1, 2]]]; c, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False); return lab, c

# ---------------------------------------------------------------- drawing on the surface: every line is a distance (metres, positive inside the ink)
def pen(P, pts, w, n=0, axes=(0, 1, 2), taper=0.75):
    """a pen stroke along a curve on the surface; axes (0, 1): drawn from the front, whatever the depth"""
    n = n or max(8, len(pts) * 5); p = spline(pts, n)[:, :len(axes)] if len(np.array(pts[0])) == len(axes) else spline(pts, n)[:, list(axes)]; Q = P[:, list(axes)]; lo, hi = p.min(0) - 0.05, p.max(0) + 0.05; out = np.full(len(P), -1., F); m = np.all((Q > lo) & (Q < hi), axis=1); Q = Q[m]
    if not len(Q): return out
    wd = (along(w, n) if not np.isscalar(w) else np.full(n, w, F)) * (np.clip(np.sin(np.linspace(0, np.pi, n)), 0, 1) ** taper * 0.88 + 0.12 if np.isscalar(w) else 1); best = np.full(len(Q), -1., F)
    for i in range(n - 1): a, ab = p[i], p[i + 1] - p[i]; t = np.clip(((Q - a) @ ab) / (ab @ ab + 1e-12), 0, 1); best = np.maximum(best, wd[i] + (wd[i + 1] - wd[i]) * t - np.linalg.norm(Q - a - ab * t[:, None], axis=1))
    out[m] = best; return out
def rgb(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], F)
def lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def tint(col, k, to): return col + (rgb(to) - col) * np.asarray(k)[..., None]

class Piece:
    """one part of a figure. clay: its shape (in its own space); s, at, R: size and place in the figure; paint(P, N, c) -> colour, ink"""
    def __init__(p, name, clay, tris, paint, bone='head', s=1., at=(0, 0, 0), R=None, dens=1., even=False, soft=1.2, mirror=False, face=False, line=1., margin=0.012, crease=1., gloss=0., glow=0., light=None, flesh=False):
        p.name, p.clay, p.tris, p.paint, p.bone, p.s, p.at, p.R, p.dens, p.even, p.soft, p.mirror, p.face, p.line, p.margin, p.crease, p.gloss, p.glow, p.light, p.flesh = name, clay, tris, paint, bone, F(s), np.array(at, F), None if R is None else rotm(*R), dens, even, soft, mirror, face, line, margin, crease, gloss, glow, light or getattr(clay, 'light', None), flesh
    def out(p, P): P = P * p.s; return (P if p.R is None else P @ p.R.T) + p.at
    def into(p, W): Q = W - p.at; return (Q if p.R is None else Q @ p.R) / p.s
    def dist(p, W): return p.clay.get(p.into(W)) * p.s

def raster(uv, f, n):
    """for each texel: the triangle that covers it and the place within"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    tri = np.full((n, n), -1, np.int32); bar = np.zeros((n, n, 3), F); p = uv * n - 0.5
    # (the large charts last: slivers without a place of their own lie scattered over them and would leave specks)
    k, lab = connected_components(coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(len(uv), len(uv))), directed=False); e1, e2 = p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]; area = np.bincount(lab[f[:, 0]], np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]), k)
    for i in np.argsort(area[lab[f[:, 0]]], kind='stable'):
        a, b, c = f[i]; A, B, C = p[a], p[b], p[c]; x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(A, B), C)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(A, B), C)).astype(int) + 2, n)
        if x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); det = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1])
        if abs(det) < 1e-9: continue
        l0 = ((B[1] - C[1]) * (X - C[0]) + (C[0] - B[0]) * (Y - C[1])) / det; l1 = ((C[1] - A[1]) * (X - C[0]) + (A[0] - C[0]) * (Y - C[1])) / det; l2 = 1 - l0 - l1; e = 0.6 / max(1e-6, np.sqrt(abs(det))); m = (l0 > -e) & (l1 > -e) & (l2 > -e); s = tri[y0:y1, x0:x1]; inside = (l0 >= 0) & (l1 >= 0) & (l2 >= 0); m &= (s < 0) | inside; s[m] = i; bb = bar[y0:y1, x0:x1]; w = np.maximum(np.stack([l0, l1, l2], -1)[m], 0); bb[m] = w / w.sum(-1, keepdims=True)          # (kept inside: beyond a sliver the colour would come from somewhere else)
    return tri, bar

INKR = 0.0055                                             # how far the distance to a line is kept, in metres
def build(name, pieces, bones, weights, size=1024, meta=None, out=None, face=None, q=86, quick=False):
    """pieces -> one mesh, one sheet of colour and one of lines, written as a script for the game"""
    V, N, FC, G_, LP, LN = [], [], [], [], [], []; base = 0
    for gi, p in enumerate(pieces):
        P, f, n = p.clay.mesh(p.tris, p.even, p.soft); n = n if p.light is None else p.light(P, n); W = p.out(P); V.append(W); N.append(n if p.R is None else n @ p.R.T); FC.append(f + base); G_.append(np.full(len(P), gi)); LP.append(P); LN.append(n); base += len(P)
    V, N, f, g, LP, LN = np.concatenate(V), np.concatenate(N), np.concatenate(FC), np.concatenate(G_), np.concatenate(LP), np.concatenate(LN)
    # what lies hidden inside another part is thrown away
    hid = np.zeros(len(V), bool)
    for gi, p in enumerate(pieces):
        o = g != gi; twin = {'handR': 'palmR', 'palmR': 'handR'}.get(p.name)
        if twin: o &= np.array([q.name != twin for q in pieces])[g]                 # (two hands for one arm, never seen together)
        hid[o] |= p.dist(V[o]) < -p.margin
    f = f[~hid[f].all(1)]
    # mirrored parts share their drawing
    dens = np.array([p.dens for p in pieces], F)[g]; at = xatlas.Atlas(); at.add_mesh(V * dens[:, None], f.astype(np.uint32), N); co, po = xatlas.ChartOptions(), xatlas.PackOptions(); co.max_cost = 6.0; co.normal_deviation_weight = 1.2; co.max_iterations = 2; po.resolution = size; po.padding = 5; po.bruteForce = not quick; po.create_image = False
    po.texels_per_unit = 0.; at.generate(co, po); tpu = at.texels_per_unit * .985
    for _ in range(12):                                   # the largest scale at which everything fits on one sheet
        po.texels_per_unit = float(tpu); at.generate(co, po)
        if at.atlas_count <= 1 and at.width <= size and at.height <= size: break
        tpu *= .955
    vm, ix, uv = at[0]; uv = uv * np.array([at.width, at.height]) / size
    V, N, g, LP, LN = V[vm], N[vm], g[vm], LP[vm], LN[vm]; f = ix.astype(np.int64)
    # paint
    tri, bar = raster(uv, f, size); ys, xs = np.nonzero(tri >= 0); t = f[tri[ys, xs]]; b = bar[ys, xs][..., None]; lp, ln, wp, wn, gg = (LP[t] * b).sum(1), (LN[t] * b).sum(1), (V[t] * b).sum(1), (N[t] * b).sum(1), g[t[:, 0]]; ln /= np.linalg.norm(ln, axis=1)[:, None] + 1e-9; wn /= np.linalg.norm(wn, axis=1)[:, None] + 1e-9
    h = 0.012; lo3 = V.min(0) - 0.1; nn = np.ceil((V.max(0) + 0.1 - lo3) / h).astype(int); X = np.stack(np.meshgrid(*[lo3[i] + h * np.arange(nn[i]) for i in range(3)], indexing='ij'), -1).reshape(-1, 3).astype(F); occ = np.zeros(len(X), F)
    for p in pieces: occ = np.maximum(occ, (p.dist(X) < 0).astype(F))
    occ = occ.reshape(nn); blur = [(r, ndi.gaussian_filter(occ, r / h)) for r in (0.02, 0.05)]; ao = np.ones(len(wp), F)
    for r, o in blur: ao *= 1 - 0.75 * np.clip(ndi.map_coordinates(o, ((wp + wn * r * 1.1 - lo3) / h).T, order=1, mode='constant') * 1.5 - 0.08, 0, 1)
    ao *= 0.72 + 0.28 * np.clip(wp[:, 1] / 0.35, 0, 1)
    img, ink = np.zeros((size, size, 3), F), np.full((size, size), -1., F)
    for gi, p in enumerate(pieces):
        m = gg == gi
        if not m.any(): continue
        P, n = lp[m], ln[m]; c = p.clay
        if not hasattr(c, 'b2'): c.b2 = ndi.gaussian_filter(c.d, 2.2); c.b1 = ndi.gaussian_filter(c.d, 1.1); c.b3 = ndi.gaussian_filter(c.d, 5.5)
        # (a wide hollow such as an armpit is shaded, not filled with ink: only narrow creases become lines)
        cav = (c.get(P) - c.get(P, c.b2)) / c.h; fine = (c.get(P) - c.get(P, c.b1)) / c.h
        ctx = dict(ao=ao[m], cav=cav, fine=fine, W=wp[m], WN=wn[m], h=c.h * p.s, s=p.s, clay=c); col, ik = p.paint(P, n, ctx); ik = np.maximum(ik * p.s, (cav - (0.52 if p.face else 0.38) / p.crease - 0.5 * np.maximum(0, (c.get(P) - c.get(P, c.b3)) / c.h - 0.5)) * 0.014 * p.line) if p.line else ik * p.s
        img[ys[m], xs[m]] = col; ink[ys[m], xs[m]] = ik
    fill = ndi.distance_transform_edt(tri < 0, return_distances=False, return_indices=True); img = img[fill[0], fill[1]]; ink = ink[fill[0], fill[1]]
    pic = Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)); lines = Image.fromarray((np.clip(0.5 + ink / INKR * 0.5, 0, 1) * 255 + 0.5).astype(np.uint8))
    # bones
    bi = {b[0]: i for i, b in enumerate(bones)}; SI, SW = np.zeros((len(V), 4), np.uint8), np.zeros((len(V), 4), F)
    for gi, p in enumerate(pieces):
        m = np.nonzero(g == gi)[0]
        if not len(m): continue
        w = weights(p.bone, V[m]) if not isinstance(p.bone, str) or p.bone not in bi else {p.bone: np.ones(len(m), F)}; names = list(w); M = np.stack([np.broadcast_to(w[k], len(m)) for k in names], 1).astype(F); o = np.argsort(-M, axis=1)[:, :4]
        for k in range(o.shape[1]): SI[m, k] = np.array([bi[q] for q in names], np.uint8)[o[:, k]]; SW[m, k] = np.take_along_axis(M, o[:, k:k + 1], 1)[:, 0]
    SW /= SW.sum(1)[:, None]; sw = np.round(SW * 255).astype(int); sw[:, 0] += 255 - sw.sum(1); fuv = np.full((len(V), 2), -9., F)
    for gi, p in enumerate(pieces):
        if p.flesh: fuv[g == gi] = -1.5                      # (bare hands take the light as the face does: gfx.js, gFace)
        if p.face: m = g == gi; fuv[m] = LP[m][:, :2]; fz = LN[m][:, 2]; k = np.nonzero(m)[0]; fuv[k[fz < -0.15]] = LP[k[fz < -0.15]][:, :2] + 5
    surf = np.array([[round(p.gloss * 255), round(p.glow * 255)] for p in pieces], np.uint8)[g]
    lo3, hi3 = V.min(0), V.max(0); sc = (hi3 - lo3) / 65535; qp = np.round((V - lo3) / sc).astype(np.uint16); buf = b''.join([qp.tobytes(), np.round(np.clip(uv * [1, -1] + [0, 1], 0, 1) * 65535).astype(np.uint16).tobytes(), np.round(np.clip(fuv, -4, 6) * 3000).astype(np.int16).tobytes(), np.round(N * 127).astype(np.int8).tobytes(), SI.tobytes(), sw.astype(np.uint8).tobytes(), surf.tobytes(), f.astype(np.uint16).tobytes()])
    def enc(im, q, **k): b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6, **k); return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    o = dict(n=len(V), t=len(f), lo=[round(float(v), 5) for v in lo3], sc=[float('%.6g' % v) for v in sc], bones=[[b[0], b[1]] + [round(float(v), 4) for v in b[2:5]] for b in bones], geo=base64.b64encode(buf).decode(), map=enc(pic, q), ink=enc(lines, 80), **(meta or {}))
    if face is not None: o['face'] = enc(face[0], 90, lossless=len(face) > 2); o['fb'] = face[1]                # (a third word: the soft faces, kept without loss)
    if out:
        with open(out, 'w') as fh: fh.write('(globalThis.G=globalThis.G||{}).MODEL=Object.assign(G.MODEL||{},{%s:%s});\n' % (json.dumps(name), json.dumps(o, separators=(',', ':'))))
    print('%-9s %5d v %5d t  %4.0f px/m  %d charts  %4d KB' % (name, len(V), len(f), tpu, at.chart_count, (os.path.getsize(out) if out else 0) // 1024), flush=True); return o, pic, lines
