/* The fourth part of the small machines (1998 and 2013): pages that vote for each other, somebody who strolls from page to page, and words that are known by the company they keep.
   Everything is counted when it is asked for: no table of answers. No drawing, no DOM. */
(function (G) {
  'use strict';
  const K = G.Small4 = {};

  // ---------------------------------------------------------------- links. L: [[from, to], …] between n pages. What share of their time does somebody spend on each page who follows one link after another at random
  // and now and then (15 times in 100) has had enough and starts anew anywhere? Worked out by going round until nothing moves any more
  K.JUMP = 0.15;
  K.out = (L, n) => { const o = Array.from({ length: n }, () => []); for (const [a, b] of L) o[a].push(b); return o; };
  K.rank = (L, n, jump) => { const q = jump === undefined ? K.JUMP : jump, o = K.out(L, n); let v = new Array(n).fill(1 / n); for (let k = 0; k < 200; k++) { const w = new Array(n).fill(q / n); let lost = 0; for (let i = 0; i < n; i++) { if (!o[i].length) lost += v[i]; else for (const j of o[i]) w[j] += (1 - q) * v[i] / o[i].length; } let d = 0; for (let i = 0; i < n; i++) { w[i] += (1 - q) * lost / n; d += Math.abs(w[i] - v[i]); } v = w; if (d < 1e-10) break; } return v; };
  K.votes = (L, n) => { const c = new Array(n).fill(0); for (const [, b] of L) c[b]++; return c; };
  // one more step of the stroll. r(): a random number. jump: they started anew
  K.stroll = (o, at, r, n) => (o[at].length && r() > K.JUMP ? { to: o[at][Math.floor(r() * o[at].length)], jump: false } : { to: Math.floor(r() * n), jump: true });
  // places in the order, 1 for the first
  K.order = v => { const i = v.map((_, k) => k).sort((a, b) => v[b] - v[a]), p = []; i.forEach((k, n) => { p[k] = n + 1; }); return p; };

  // ---------------------------------------------------------------- words. T: sentences; V: the words that count. Which of them stand together in a sentence? From that alone each word gets a row of numbers:
  // how much more often it is found beside each other word than it would be by chance. Words that keep the same company have like rows
  K.read = (T, V) => { const by = [...V].sort((a, b) => b.length - a.length); return T.map(t => { let s = t; const has = new Set(); for (const w of by) while (s.includes(w)) { has.add(w); s = s.replace(w, '｜'); } return has; }); };
  K.words = (T, V) => {
    const R = K.read(T, V), n = V.length, at = {}; V.forEach((w, i) => { at[w] = i; }); const M = Array.from({ length: n }, () => new Array(n).fill(0)), sum = new Array(n).fill(0); let all = 0;
    for (const h of R) { const L = [...h].map(w => at[w]); for (const a of L) for (const b of L) if (a !== b) { M[a][b]++; sum[a]++; all++; } }
    const P = M.map((row, i) => row.map((c, j) => (c ? Math.max(0, Math.log2(c * all / (sum[i] * sum[j]))) : 0))), len = v => Math.hypot(...v) || 1, unit = v => { const l = len(v); return v.map(q => q / l); }, U = P.map(unit); return { V, at, M, P, U, seen: R, of: w => U[at[w]], len, unit };
  };
  K.dot = (a, b) => a.reduce((s, q, i) => s + q * b[i], 0);
  // the words nearest to a place on the map, the ones that were used to get there left out
  K.near = (W, v, not, n, among) => { const u = W.unit(v); return W.V.map((w, i) => ({ w, k: K.dot(W.U[i], u) })).filter(q => !(not || []).includes(q.w) && (!among || among.includes(q.w))).sort((a, b) => b.k - a.k).slice(0, n || 5); };
  // a − b ＋ c
  K.sum = (W, a, b, c) => { const A = W.of(a), B = b ? W.of(b) : null, C = c ? W.of(c) : null; return A.map((q, i) => q - (B ? B[i] : 0) + (C ? C[i] : 0)); };
  // a map that can be drawn: the two directions in which these words differ most (found by going round, as everything here is)
  K.flat = (W, L) => {
    const X = L.map(w => W.of(w).slice()), n = X[0].length, mean = X[0].map((_, j) => X.reduce((s, r) => s + r[j], 0) / X.length), Y = X.map(r => r.map((q, j) => q - mean[j])), ax = []; for (let k = 0; k < 2; k++) { let v = Array.from({ length: n }, (_, j) => Math.sin(j * 12.9898 + k * 7) + 0.01); for (let t = 0; t < 160; t++) { const s = Y.map(r => K.dot(r, v)); v = v.map((_, j) => Y.reduce((q, r, i) => q + r[j] * s[i], 0)); for (const u of ax) { const d = K.dot(u, v); v = v.map((q, j) => q - d * u[j]); } const l = Math.hypot(...v) || 1; v = v.map(q => q / l); } ax.push(v); }
    const put = v => ax.map(u => K.dot(v.map((q, j) => q - mean[j]), u)); return { ax, mean, put, at: Object.fromEntries(L.map((w, i) => [w, ax.map(u => K.dot(Y[i], u))])) };
  };
})(globalThis.G = globalThis.G || {});
