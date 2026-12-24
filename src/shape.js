/* Shapes: bodies swept along a path, turned, and put together from pieces — what the machines are made of. */
(function (G) {
  'use strict';
  const T = THREE, R = G.Gfx, F = G.Figs = {}, V = (x, y, z) => new T.Vector3(x, y, z), sm = G.smooth;
  // ---------------------------------------------------------------- the skeleton (standing, arms at the sides; metres; facing +z)
  const BONES = [['root', '', 0, 0, 0], ['hips', 'root', 0, 0.55, 0], ['chest', 'hips', 0, 0.67, 0], ['head', 'chest', 0, 0.965, 0],
    ['armL', 'chest', 0.15, 0.885, 0], ['foreL', 'armL', 0.205, 0.715, 0], ['handL', 'foreL', 0.238, 0.555, 0.012],
    ['armR', 'chest', -0.15, 0.885, 0], ['foreR', 'armR', -0.205, 0.715, 0], ['handR', 'foreR', -0.238, 0.555, 0.012],
    ['legL', 'hips', 0.082, 0.5, 0], ['shinL', 'legL', 0.086, 0.285, 0], ['footL', 'shinL', 0.088, 0.075, 0],
    ['legR', 'hips', -0.082, 0.5, 0], ['shinR', 'legR', -0.086, 0.285, 0], ['footR', 'shinR', -0.088, 0.075, 0]];
  const dir = (az, el) => { const c = Math.cos(el); return [Math.sin(az) * c, Math.sin(el), Math.cos(az) * c]; };
  const D = Math.PI / 180;

  // ---------------------------------------------------------------- shapes
  // a body swept along a path: w, t: half width and half thickness at s (0..1); up: the direction of the thickness
  function sweep(path, o) {
    const n = path.length, m = LQ(o.seg || 10, 5), p = [], ix = [], tan = V(), up = V(), bi = V(), nn = V();
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1); tan.subVectors(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]).normalize(); up.copy(o.up ? o.up(s, path[i], tan) : Math.abs(tan.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0)); bi.crossVectors(tan, up).normalize(); nn.crossVectors(bi, tan).normalize();
      const w = Math.max(0.0004, o.w(s)), t = Math.max(0.0004, (o.t || o.w)(s));
      for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), sq = o.sq ? Math.pow(Math.abs(ca), o.sq) * Math.sign(ca) : ca; p.push(path[i].x + bi.x * w * sq + nn.x * t * sa, path[i].y + bi.y * w * sq + nn.y * t * sa, path[i].z + bi.z * w * sq + nn.z * t * sa); }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; ix.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); g.userData.rings = [n, m]; return g;
  }
  F.lod = 1; const LQ = (n, lo) => Math.max(lo, Math.round(n * F.lod));
  const curve = (pts, n) => new T.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', 0.5).getPoints(LQ(n || 10, 4));
  F.sweep = sweep; F.curve = curve;
  // a turned shape: profile [[radius, height], ...] from the bottom up
  const lathe = (prof, seg, a0, a1) => new T.LatheGeometry(prof.map(p => new T.Vector2(Math.max(0.0005, p[0]), p[1])), LQ(seg || 24, 7), a0 || 0, a1 === undefined ? Math.PI * 2 : a1);
  F.lathe = lathe;
  // a smooth profile through a few points
  F.prof = (pts, n) => new T.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0)), false, 'catmullrom', 0.5).getPoints(LQ(n || pts.length * 5, pts.length + 1)).map(p => [p.x, p.y]);

  // ---------------------------------------------------------------- the body being put together: vertices with colours and weights, one list for each kind of surface
  // kinds of surface: roughness, metal, own light
  const KIND = { skin: [0.58, 0, 0.1], cloth: [0.86, 0, 0], hair: [0.42, 0, 0.02], metal: [0.27, 0.95, 0], gloss: [0.2, 0, 0], leather: [0.5, 0, 0], glow: [1, 0, 2.4], bright: [0.6, 0, 0.35] };
  class Body {
    constructor(extra) { this.bones = BONES.concat(extra || []); this.ix = {}; this.bones.forEach((b, i) => { this.ix[b[0]] = i; }); this.L = { p: [], n: [], c: [], s: [], si: [], sw: [], ix: [] }; }
    // add geometry: col: a colour, [low, high], or fn(x, y, z) -> THREE.Color ; w: a bone, or fn(x, y, z) -> [[bone, weight], ...]
    add(geo, col, w, o) {
      o = o || {}; const L = this.L, kd = KIND[o.mat || 'cloth'], g = geo, m = new T.Matrix4(), q = new T.Quaternion(); if (o.rot) q.setFromEuler(new T.Euler(...o.rot)); m.compose(V(...(o.at || [0, 0, 0])), q, V(...(o.scale ? [].concat(o.scale, o.scale, o.scale).slice(0, 3) : [1, 1, 1])));
      g.applyMatrix4(m); const p = g.attributes.position, n = g.attributes.normal, base = L.p.length / 3, a = Array.isArray(col) ? [R.C(col[0]), R.C(col[1])] : typeof col === 'function' ? null : R.C(col), tmp = new T.Color(); let y0 = 0, y1 = 1; if (Array.isArray(a)) { g.computeBoundingBox(); y0 = g.boundingBox.min.y; y1 = g.boundingBox.max.y; }
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i); L.p.push(x, y, z); L.n.push(n.getX(i), n.getY(i), n.getZ(i)); const c = !a ? col(x, y, z) : Array.isArray(a) ? tmp.lerpColors(a[0], a[1], (y - y0) / Math.max(1e-6, y1 - y0)) : a; L.c.push(c.r, c.g, c.b); L.s.push(kd[0], kd[1], kd[2]);
        const ws = typeof w === 'function' ? w(x, y, z).filter(e => e[1] > 0.001) : [[w, 1]]; let sum = 0; for (const e of ws) sum += e[1]; for (let k = 0; k < 4; k++) { const e = ws[k]; L.si.push(e ? this.ix[e[0]] : 0); L.sw.push(e ? e[1] / sum : 0); }
      }
      const neg = (o.scale && [].concat(o.scale, o.scale, o.scale).slice(0, 3).reduce((s, v) => s * v, 1) < 0) || o.flip; if (g.index) { const t = g.index.array; for (let i = 0; i < t.length; i += 3) neg ? L.ix.push(base + t[i], base + t[i + 2], base + t[i + 1]) : L.ix.push(base + t[i], base + t[i + 1], base + t[i + 2]); } else for (let i = 0; i < p.count; i += 3) L.ix.push(base + i, base + i + 1, base + i + 2);
      g.dispose(); return this;
    }
    ball(at, r, col, w, o) { const s = [].concat(r); return this.add(new T.SphereGeometry(1, LQ((o && o.seg) || 18, 7), LQ((o && o.seg2) || 14, 5)), col, w, Object.assign({ at, scale: [s[0], s[1] === undefined ? s[0] : s[1], s[2] === undefined ? s[0] : s[2]] }, o)); }
    box(at, size, r, col, w, o) { return this.add(new T.RoundedBoxGeometry(size[0], size[1], size[2], LQ(3, 1), r), col, w, Object.assign({ at }, o)); }
    ring(at, r, t, col, w, o) { return this.add(new T.TorusGeometry(r, t, LQ(10, 5), LQ(28, 12)), col, w, Object.assign({ at, rot: [Math.PI / 2, 0, 0] }, o)); }
    turn(prof, col, w, o) { o = o || {}; const g = lathe(prof, o.seg, o.a0, o.a1); if (o.flat) g.scale(1, 1, o.flat); g.computeVertexNormals(); if (!o.a1) seam(g, prof.length); return this.add(g, col, w, o); }
  }
  // (the first and last column of a turned shape are the same line: one normal for both, or a seam shows)
  function seam(g, rows) { const n = g.attributes.normal, cols = n.count / rows; for (let j = 0; j < rows; j++) { const a = j, b = (cols - 1) * rows + j, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
  F.Body = Body;
  // a rigid piece: F.solid(material, B => ...)
  F.solid = function (mat, fn) { const B = new Body(); fn(B); const L = B.L, g = new T.BufferGeometry(); for (const [n, a, k] of [['position', L.p, 3], ['normal', L.n, 3], ['color', L.c, 3], ['surf', L.s, 3]]) g.setAttribute(n, new T.Float32BufferAttribute(a, k)); g.setIndex(L.ix); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };
})(globalThis.G = globalThis.G || {});
