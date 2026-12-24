/* Small enough to be looked into, fifth part (2017): what does "it" mean? Every word looks at every other and asks how much that one matters to it; from those it takes its meaning; and does so twice.
   Nobody tells it where to look. It is only told, of a few thousand sentences, which word stood behind the "it", and where it was wrong is carried backwards (small.js, 1986) through the looking. All in plain JavaScript, trained while one watches. */
(function (G) {
  'use strict';
  const K = G.Small5 = {}, exp = Math.exp, sqrt = Math.sqrt;

  // ---------------------------------------------------------------- the sentences: who, whom, what; then "it was ...", and that one word decides which of the two is meant
  const BEAST = ['ネコ', 'イヌ', 'クマ', 'ゾウ', 'ウマ', 'ウシ'], KIND = [
    { x: BEAST, y: ['箱', 'かばん', '車', '家'], p: 'に', v: '入らない', a: ['大きすぎた', '太りすぎた'], b: ['小さすぎた', 'せますぎた'] },
    { x: BEAST, y: ['魚', 'パン', 'りんご', 'ケーキ'], p: 'を', v: '食べた', a: ['空腹だった', 'よろこんだ'], b: ['おいしかった', 'あまかった'] },
    { x: BEAST, y: ['道', '川', '橋', '森'], p: 'を', v: 'わたらない', a: ['つかれていた', 'こわがっていた'], b: ['広すぎた', '長すぎた'] },
    { x: BEAST, y: ['机', '石', '箱', '車'], p: 'を', v: '持てない', a: ['弱すぎた', 'つかれていた'], b: ['重すぎた', '大きすぎた'] },
  ];
  const V = []; const id = w => { let i = V.indexOf(w); if (i < 0) { i = V.length; V.push(w); } return i; }; for (const w of ['は', '。', 'それ']) id(w); for (const k of KIND) for (const w of [...k.x, ...k.y, k.p, k.v, ...k.a, ...k.b]) id(w); K.KIND = KIND; K.V = V; K.BEAST = BEAST;
  // one sentence of ten words. t: the kind; first: is the first of the two meant?
  K.line = (t, x, y, p) => { const k = KIND[t], first = k.a.includes(p), w = [x, 'は', y, k.p, k.v, '。', 'それ', 'は', p, '。']; return { w, ids: w.map(id), at: first ? 0 : 2, to: id(first ? x : y) }; };
  // (these pairs are kept back: it never reads them, so one can see whether it has understood or only remembered)
  const kept = (x, y) => (BEAST.indexOf(x) * 7 + y.length * 5 + y.charCodeAt(0)) % 9 === 0; K.kept = kept;
  K.draw = (R, held) => { for (;;) { const t = Math.floor(R() * KIND.length), k = KIND[t], q = L => L[Math.floor(R() * L.length)], x = q(k.x), y = q(k.y); if (kept(x, y) !== !!held) continue; return K.line(t, x, y, q(R() < 0.5 ? k.a : k.b)); } };

  // ---------------------------------------------------------------- the thing itself: rows of numbers for the words, L looks one after the other, each with H eyes
  const mat = (r, c, R, s) => { const d = new Float64Array(r * c); for (let i = 0; i < d.length; i++) d[i] = (R() + R() + R() - 1.5) * s; return { d, r, c, g: new Float64Array(r * c), m: new Float64Array(r * c), v: new Float64Array(r * c) }; };
  K.Heed = function (o) {
    o = Object.assign({ D: 24, H: 1, L: 2, seed: 5, N: 10 }, o); const R = G.rngOf(o.seed), { D, H, L, N } = o, h = this.h = Math.floor(D / H) || 1, W = H * h; this.o = o; this.E = mat(V.length, D, R, 0.5); this.P = mat(N, D, R, 0.5); this.U = mat(V.length, D, R, 0.12); this.A = []; for (let l = 0; l < L; l++) this.A.push({ q: mat(D, W, R, 0.7 / sqrt(D)), k: mat(D, W, R, 0.7 / sqrt(D)), v: mat(D, W, R, 0.7 / sqrt(D)), o: mat(W, D, R, 0.7 / sqrt(D)) }); this.all = [this.E, this.P, this.U, ...this.A.flatMap(a => [a.q, a.k, a.v, a.o])]; this.t = 0; this.seen = 0;
  };
  const mul = (X, n, M) => { const { d, r, c } = M, Y = new Float64Array(n * c); for (let i = 0; i < n; i++) for (let k = 0; k < r; k++) { const u = X[i * r + k]; if (u !== 0) for (let j = 0; j < c; j++) Y[i * c + j] += u * d[k * c + j]; } return Y; };
  // the way back through a table: what it got (X), what was wrong with what it gave (dY); returns what was wrong with what it got
  const kcab = (X, n, M, dY) => { const { d, g, r, c } = M, dX = new Float64Array(n * r); for (let i = 0; i < n; i++) for (let k = 0; k < r; k++) { const u = X[i * r + k]; let s = 0; for (let j = 0; j < c; j++) { const y = dY[i * c + j]; g[k * c + j] += u * y; s += y * d[k * c + j]; } dX[i * r + k] = s; } return dX; };
  K.Heed.prototype.run = function (ids) {
    const { D, H, L } = this.o, n = ids.length, h = this.h, W = H * h; let X = new Float64Array(n * D); for (let i = 0; i < n; i++) for (let j = 0; j < D; j++) X[i * D + j] = this.E.d[ids[i] * D + j] + this.P.d[i * D + j]; const S = [];
    for (let l = 0; l < L; l++) { const M = this.A[l], q = mul(X, n, M.q), k = mul(X, n, M.k), v = mul(X, n, M.v), a = [], Z = new Float64Array(n * W); for (let e = 0; e < H; e++) { const A = new Float64Array(n * n); for (let i = 0; i < n; i++) { let mx = -1e9, s = 0; for (let j = 0; j < n; j++) { let u = 0; for (let t = 0; t < h; t++) u += q[i * W + e * h + t] * k[j * W + e * h + t]; u /= sqrt(h); A[i * n + j] = u; if (u > mx) mx = u; } for (let j = 0; j < n; j++) s += A[i * n + j] = exp(A[i * n + j] - mx); for (let j = 0; j < n; j++) { const w = A[i * n + j] /= s; for (let t = 0; t < h; t++) Z[i * W + e * h + t] += w * v[j * W + e * h + t]; } } a.push(A); } const Y = mul(Z, n, M.o), X2 = new Float64Array(n * D); for (let i = 0; i < n * D; i++) X2[i] = X[i] + Y[i]; S.push({ X, q, k, v, a, Z }); X = X2; }
    // what stands behind the "it" (the seventh word)?
    const i0 = 6, z = new Float64Array(V.length); let mx = -1e9, s = 0; for (let w = 0; w < V.length; w++) { let u = 0; for (let j = 0; j < D; j++) u += X[i0 * D + j] * this.U.d[w * D + j]; z[w] = u; if (u > mx) mx = u; } for (let w = 0; w < z.length; w++) s += z[w] = exp(z[w] - mx); for (let w = 0; w < z.length; w++) z[w] /= s; return { X, S, z, n };
  };
  // one sentence read, and the error carried back
  K.Heed.prototype.learn = function (ids, to) {
    const F = this.run(ids), { D, H, L } = this.o, n = F.n, h = this.h, W = H * h, i0 = 6; let dX = new Float64Array(n * D); for (let w = 0; w < V.length; w++) { const e = F.z[w] - (w === to ? 1 : 0); for (let j = 0; j < D; j++) { this.U.g[w * D + j] += e * F.X[i0 * D + j]; dX[i0 * D + j] += e * this.U.d[w * D + j]; } }
    for (let l = L - 1; l >= 0; l--) { const M = this.A[l], C = F.S[l], dZ = kcab(C.Z, n, M.o, dX), dq = new Float64Array(n * W), dk = new Float64Array(n * W), dv = new Float64Array(n * W); for (let e = 0; e < H; e++) { const A = C.a[e]; for (let i = 0; i < n; i++) { const r = new Float64Array(n); let m = 0; for (let j = 0; j < n; j++) { let u = 0; for (let t = 0; t < h; t++) { const b = i * W + e * h + t, c = j * W + e * h + t; u += dZ[b] * C.v[c]; dv[c] += A[i * n + j] * dZ[b]; } r[j] = u; m += A[i * n + j] * u; } for (let j = 0; j < n; j++) { const s = A[i * n + j] * (r[j] - m) / sqrt(h); if (s !== 0) for (let t = 0; t < h; t++) { const b = i * W + e * h + t, c = j * W + e * h + t; dq[b] += s * C.k[c]; dk[c] += s * C.q[b]; } } } } const a = kcab(C.X, n, M.q, dq), b = kcab(C.X, n, M.k, dk), c = kcab(C.X, n, M.v, dv); for (let i = 0; i < n * D; i++) dX[i] += a[i] + b[i] + c[i]; }
    for (let i = 0; i < n; i++) for (let j = 0; j < D; j++) { this.E.g[ids[i] * D + j] += dX[i * D + j]; this.P.g[i * D + j] += dX[i * D + j]; } this.seen++; return -Math.log(Math.max(1e-9, F.z[to]));
  };
  // turning the knobs, after a handful of sentences (Adam)
  K.Heed.prototype.turn = function (B, lr) { const t = ++this.t, b1 = 0.9, b2 = 0.99, c1 = 1 - Math.pow(b1, t), c2 = 1 - Math.pow(b2, t); lr = lr || 0.01; for (const M of this.all) { const { d, g, m, v } = M; for (let i = 0; i < d.length; i++) { const u = g[i] / B; if (u === 0 && m[i] === 0) continue; m[i] = b1 * m[i] + (1 - b1) * u; v[i] = b2 * v[i] + (1 - b2) * u * u; d[i] -= lr * m[i] / c1 / (sqrt(v[i] / c2) + 1e-8); g[i] = 0; } } };
  K.Heed.prototype.batch = function (R, B, lr) { let s = 0; for (let i = 0; i < B; i++) { const q = K.draw(R); s += this.learn(q.ids, q.to); } this.turn(B, lr); return s / B; };
  // how often it is right, on sentences it has never read
  K.Heed.prototype.test = function (n, held, seed) { const R = G.rngOf(seed || 99); let ok = 0; for (let i = 0; i < n; i++) { const q = K.draw(R, held), z = this.run(q.ids).z; let b = 0; for (let w = 1; w < z.length; w++) if (z[w] > z[b]) b = w; if (b === q.to) ok++; } return ok / n; };
  // the looks of one word: for each of the L times, how much it gives to each of the ten (all its eyes taken together, or eye by eye)
  K.Heed.prototype.looks = function (ids, i, eye) { const F = this.run(ids), n = F.n; return F.S.map(s => { const o = new Array(n).fill(0); s.a.forEach((A, e) => { if (eye === undefined || eye === e) for (let j = 0; j < n; j++) o[j] += A[i * n + j] / (eye === undefined ? s.a.length : 1); }); return o; }); };
  K.Heed.prototype.says = function (ids) { const z = this.run(ids).z; let b = 0; for (let w = 1; w < z.length; w++) if (z[w] > z[b]) b = w; return { w: V[b], p: z[b] }; }; K.Heed.prototype.knobs = function () { return this.all.reduce((a, m) => a + m.d.length, 0); };
})(globalThis.G = globalThis.G || {});
