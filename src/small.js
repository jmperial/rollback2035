/* Small machines that really work, the forefathers of the great one: a net of numbers that learns a picture from its mistakes (backpropagation, 1986);
   a way out of noise back to a picture (diffusion, 2020); a tune that goes on by itself (a Markov chain, 1913). Nothing here is staged. No drawing, no DOM. */
(function (G) {
  'use strict';
  const N = 16, NN = N * N, K = G.Small = { N }, H = Math.hypot;

  // ---------------------------------------------------------------- a mark: strokes of points [x, y] in 0..1, kept in the save as short text
  K.pack = L => L.map(s => s.map(p => p.map(v => String.fromCharCode(48 + Math.round(Math.max(0, Math.min(1, v)) * 74))).join('')).join('')).join(' ');
  K.unpack = t => (typeof t === 'string' ? t : '').split(' ').filter(s => s.length > 1).map(s => { const o = []; for (let i = 0; i + 1 < s.length; i += 2) o.push([(s.charCodeAt(i) - 48) / 74, (s.charCodeAt(i + 1) - 48) / 74]); return o; });
  // fewer points on a line, still the same line
  K.thin = (s, d) => { const o = [s[0]]; for (const p of s) { const q = o[o.length - 1]; if (H(p[0] - q[0], p[1] - q[1]) >= (d || 0.045)) o.push(p); } const e = s[s.length - 1], q = o[o.length - 1]; if (e !== q && H(e[0] - q[0], e[1] - q[1]) > 0.01) o.push(e); return o; };
  // to the middle, and to one size: where on the board it was drawn does not matter
  K.fit = L => { let a = 9, b = 9, c = -9, d = -9; for (const s of L) for (const [x, y] of s) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } const k = 0.74 / Math.max(c - a, d - b, 0.2), mx = (a + c) / 2, my = (b + d) / 2; return L.map(s => s.map(([x, y]) => [0.5 + (x - mx) * k, 0.5 + (y - my) * k])); };
  // the same mark by another hand: turned, stretched, bent a little. k: how much
  K.vary = (L, r, k) => { const u = () => (r() * 2 - 1) * k, a = 0.24 * u(), c = Math.cos(a), s = Math.sin(a), sx = 1 + 0.13 * u(), sy = 1 + 0.13 * u(), h = 0.16 * u(), dx = 0.035 * u(), dy = 0.035 * u(), w = [0.024 * u(), 0.024 * u(), 0.018 * u(), 0.018 * u()], f = [5 + 5 * r(), 5 + 5 * r(), r() * 6, r() * 6]; return L.map(q => q.map(([x, y]) => { let X = (x - 0.5) * sx + (y - 0.5) * h, Y = (y - 0.5) * sy; X += w[0] * Math.sin(Y * f[0] + f[2]) + w[2] * Math.sin(X * 12 + f[3]); Y += w[1] * Math.sin(X * f[1] + f[3]) + w[3] * Math.sin(Y * 12 + f[2]); return [0.5 + X * c - Y * s + dx, 0.5 + X * s + Y * c + dy]; })); };
  // into cells: how much ink lies on each
  K.cells = (L, w) => { const o = new Float32Array(NN), R = (w || 0.95) / N; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) / N, y = (j + 0.5) / N; let m = 9; for (const s of L) for (let k = 0; k < s.length; k++) { const p = s[k], q = s[Math.min(k + 1, s.length - 1)], ex = q[0] - p[0], ey = q[1] - p[1], l = ex * ex + ey * ey, t = l ? Math.max(0, Math.min(1, ((x - p[0]) * ex + (y - p[1]) * ey) / l)) : 0; m = Math.min(m, H(x - p[0] - ex * t, y - p[1] - ey * t)); } o[j * N + i] = Math.max(0, Math.min(1, 1.5 - m / R)); } return o; };
  const like = (a, b) => { let s = 0, p = 0, q = 0; for (let i = 0; i < NN; i++) { s += a[i] * b[i]; p += a[i] * a[i]; q += b[i] * b[i]; } return s / Math.sqrt(p * q || 1); }; K.like = like;
  // other shapes, against which the mark has to be told apart
  const arc = (x, y, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; }), T = Math.PI * 2;
  K.SHAPES = { maru: [arc(0.5, 0.5, 0.36, 0, T, 22)], batsu: [[[0.16, 0.16], [0.84, 0.84]], [[0.84, 0.16], [0.16, 0.84]]], sankaku: [[[0.5, 0.14], [0.86, 0.82], [0.14, 0.82], [0.5, 0.14]]], shikaku: [[[0.16, 0.16], [0.84, 0.16], [0.84, 0.84], [0.16, 0.84], [0.16, 0.16]]], hoshi: [[0, 2, 4, 1, 3, 0].map(i => [0.5 + 0.4 * Math.sin(i * T / 5), 0.52 - 0.4 * Math.cos(i * T / 5)])], nami: [Array.from({ length: 20 }, (_, i) => [0.1 + i * 0.042, 0.5 + 0.2 * Math.sin(i * 0.95)])], tate: [[[0.5, 0.12], [0.5, 0.88]]], yoko: [[[0.12, 0.5], [0.88, 0.5]]] };
  K.STAR = K.fit(K.SHAPES.hoshi); K.TUNE = [2, 3, 4, 3, 2, 0, 1, 2]; // (for those who leave it to chance, and for journeys begun before there was a mark)
  const scrawl = r => [Array.from({ length: 5 + Math.floor(r() * 5) }, () => [0.12 + 0.76 * r(), 0.12 + 0.76 * r()])];

  // ---------------------------------------------------------------- the net: 256 cells, six nerve cells, one answer. Its memory is nothing but the strength of the lines
  const HID = 6, LR = 0.011, sig = z => 1 / (1 + Math.exp(-z));
  K.Net = class {
    constructor(r) { this.r = r; this.w = Array.from({ length: HID }, () => Float32Array.from({ length: NN }, () => (r() - 0.5) * 0.024)); this.b = new Float32Array(HID); this.v = Float32Array.from({ length: HID }, (_, i) => (i % 2 ? -1 : 1) * (0.35 + 0.35 * r())); this.c = -3.1; this.good = []; this.bad = []; this.n = 0; }
    // from the picture to the answer
    see(x) { const h = this.h = new Float32Array(HID); let z = this.c; for (let j = 0; j < HID; j++) { let s = this.b[j]; const w = this.w[j]; for (let i = 0; i < NN; i++) s += w[i] * x[i]; h[j] = Math.tanh(s); z += this.v[j] * h[j]; } return sig(z); }
    // from the mistake back to every line: how much was it to blame? A little stronger, or a little weaker
    mend(x, want) { this.n++; const p = this.see(x), e = p - want, h = this.h; for (let j = 0; j < HID; j++) { const g = e * this.v[j] * (1 - h[j] * h[j]), w = this.w[j]; for (let i = 0; i < NN; i++) if (x[i]) w[i] -= LR * g * x[i]; this.b[j] -= LR * g; this.v[j] -= LR * e * h[j]; } this.c -= LR * e; return e; }
    // what it is shown: the mark, as many hands would draw it, and shapes that are not it
    show(L) { for (let i = 0; i < 26; i++) this.good.push(K.cells(K.vary(L, this.r, 0.75))); const me = K.cells(L); if (!this.bad.length) { const S = Object.values(K.SHAPES); for (let i = 0; i < 60 && this.bad.length < 34; i++) { const c = K.cells(K.vary(i % 2 ? S[i % S.length] : K.fit(scrawl(this.r)), this.r, 0.8)); if (like(c, me) < 0.62) this.bad.push(c); } } }
    // one lesson: mistakes are sent back until the answer for x has come as far as `goal`. Returns how many it took
    lesson(x, goal) { let n = 0; const pick = L => L[Math.floor(this.r() * L.length)]; while (n < 900 && this.see(x) < goal) { this.mend(n % 3 ? pick(this.good) : x, 1); if (n % 2) this.mend(pick(this.bad), 0); n++; } return n; }
    // and then the same again and again, drawn a little differently each time, until the hand does not matter
    practise(L, n) { const wide = L.flatMap(s => Array.from({ length: 34 }, () => K.cells(K.fit(K.vary(s, this.r, 1.5))))), pick = q => q[Math.floor(this.r() * q.length)]; for (let i = 0; i < n; i++) { this.mend(pick(i % 3 ? wide : this.good), 1); this.mend(pick(this.bad), 0); } }
    // for the picture: what each nerve cell looks for (above 0: speaks for the answer; below 0: against it), and how much it is heeded
    look() { return { w: this.w.map((w, j) => w.map(q => q * Math.sign(this.v[j]))), v: Array.from(this.v, Math.abs) }; }
  };

  // ---------------------------------------------------------------- out of noise: at every step the best guess of the picture that may lie under it, and a little of the noise taken away
  K.Dream = class {
    constructor(L, r, n, far) { this.r = r; this.set = Array.from({ length: n || 90 }, () => K.cells(K.vary(L, r, far || 1.15)).map(v => v * 2 - 1)); this.reset(); }
    reset() { this.s = 3.2; const r = this.r; this.x = Float32Array.from({ length: NN }, () => { const a = Math.sqrt(-2 * Math.log(1 - r())), b = T * r(); return a * Math.cos(b) * 3.2; }); this.last = this.last || []; return this; }
    step(k) {
      const s = this.s, x = this.x, set = this.set, d = new Float64Array(set.length); let m = 1e18; for (let j = 0; j < set.length; j++) { const y = set[j]; let e = 0; for (let i = 0; i < NN; i++) { const q = x[i] - y[i]; e += q * q; } d[j] = e / (2 * s * s); m = Math.min(m, d[j]); } let t = 0; const g = new Float32Array(NN); for (let j = 0; j < set.length; j++) { const w = Math.exp(m - d[j]); if (w < 1e-6) continue; t += w; const y = set[j]; for (let i = 0; i < NN; i++) g[i] += w * y[i]; }
      const s2 = this.s = s * (k || 0.8), q = s2 / s; for (let i = 0; i < NN; i++) { const y = g[i] / t; x[i] = y + (x[i] - y) * q; } return s2;
    }
    // to the end at once
    run() { while (this.s > 0.03) this.step(0.75); return this.cells(); }
    cells() { return this.x.map(v => Math.max(0, Math.min(1, (v + 1) / 2))); }
  };

  // ---------------------------------------------------------------- letters as numbers: a is 1, i is 2 ... and a number as holes in a card
  K.KANA = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'];
  const SMALL = { ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お', っ: 'つ', ゃ: 'や', ゅ: 'ゆ', ょ: 'よ' };
  K.kana = t => [...String(t).replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).normalize('NFD')].map(c => SMALL[c] || c).filter(c => K.KANA.includes(c)); K.code = c => K.KANA.indexOf(c) + 1; K.bits = n => [32, 16, 8, 4, 2, 1].map(b => (n & b ? 1 : 0));

  // ---------------------------------------------------------------- a tune: a row (0 to 4, or -1 for silence) for each of eight pins; the next eight are drawn from what followed what in the first
  K.NOTES = ['ド', 'レ', 'ミ', 'ソ', 'ラ']; K.HZ = [523.25, 587.33, 659.25, 783.99, 880];
  K.goOn = (tune, r, n) => {
    const c = Array.from({ length: 6 }, () => new Float32Array(6)), u = new Float32Array(6); tune.forEach((v, i) => { u[v + 1]++; if (i) c[tune[i - 1] + 1][v + 1] += 2.2; }); if (tune.length > 1) c[tune[tune.length - 1] + 1][tune[0] + 1] += 0.7;
    const out = []; let a = tune[tune.length - 1]; for (let i = 0; i < (n || 8); i++) { const w = Array.from({ length: 6 }, (_, k) => c[a + 1][k] + 0.22 * u[k] + (k && a >= 0 && Math.abs(k - 1 - a) === 1 ? 0.18 : 0)), t = w.reduce((x, y) => x + y, 0); let q = r() * t, k = 0; while (k < 5 && (q -= w[k]) > 0) k++; a = k - 1; out.push(a); } if (out[out.length - 1] < 0) out[out.length - 1] = tune.find(v => v >= 0); return out;
  };
})(globalThis.G = globalThis.G || {});
