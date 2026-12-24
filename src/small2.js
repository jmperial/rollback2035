/* The small machines of the second chapter, each doing for real what it is said to do: a game of telling a person from a machine by their answers; a child machine that learns by praise and blame;
   one nerve cell with knobs that turn themselves; and the check of who somebody is. No drawing, no DOM. */
(function (G) {
  'use strict';
  const K = G.Small2 = {}, gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(Math.PI * 2 * r()), clamp = G.clamp;

  // ---------------------------------------------------------------- the imitation game (Turing, 1950)
  // How answers come: the time they take (median seconds, spread), how often they are wrong, how often they are smooth. The machine begins far too fast, always right, always smooth
  const HUMAN = { t: [4.6, 0.85], err: 0.42, soft: 0.28 }, MACHINE = { t: [0.6, 0.85], err: 0, soft: 1 }, FLOOR = 0.004; K.PARTS = ['fast', 'right', 'polite'];
  K.Mimic = class {
    constructor(r) { this.r = r; this.fixed = {}; }
    // told by what it was known, it takes over just that from the person
    fix(part) { this.fixed[part] = true; } done() { return K.PARTS.every(p => this.fixed[p]); }
    of(who) { return who === 'human' ? HUMAN : { t: this.fixed.fast ? HUMAN.t : MACHINE.t, err: this.fixed.right ? HUMAN.err : MACHINE.err, soft: this.fixed.polite ? HUMAN.soft : MACHINE.soft }; }
    answer(who, slow) { const d = this.of(who), r = this.r; return { t: d.t[0] * Math.exp(d.t[1] * gauss(r)) * (slow && d.t === HUMAN.t ? slow : 1), err: r() < d.err, soft: r() < d.soft }; }
    // how much an answer speaks for a person (the logarithm of the ratio)
    speaks(x) { const m = this.of('machine'), ln = (t, d) => -Math.log(d[1]) - Math.pow(Math.log(t / d[0]) / d[1], 2) / 2, b = (v, p) => Math.log(Math.max(FLOOR, v ? p : 1 - p)); return (m.t === HUMAN.t ? 0 : clamp(ln(x.t, HUMAN.t) - ln(x.t, m.t), -40, 40)) + b(x.err, HUMAN.err) - b(x.err, m.err) + b(x.soft, HUMAN.soft) - b(x.soft, m.soft); }
    // how often somebody who weighs everything rightly tells the two apart after n questions: played out N times
    odds(n, N) { let ok = 0; N = N || 3000; for (let i = 0; i < N; i++) { let h = 0, m = 0; for (let k = 0; k < n; k++) { h += this.speaks(this.answer('human')); m += this.speaks(this.answer('machine')); } ok += h > m + 1e-9 ? 1 : m > h + 1e-9 ? 0 : 0.5; } return ok / N; }
  };

  // ---------------------------------------------------------------- the child machine: at each crossing a few ways, and how much it feels like each. Praise: more. Blame: less. Nobody writes the way into it
  const DIR = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }, BACK = { n: 's', s: 'n', e: 'w', w: 'e' }; K.DIR = DIR; K.BACK = BACK;
  // the boards between the cells, as they stand on the floor of the hall: corners [x, z, x, z]
  K.WALLS = [[0, 0, 4, 0], [0, 4, 1, 4], [2, 4, 4, 4], [0, 0, 0, 4], [4, 0, 4, 3], [1, 4, 1, 2], [2, 4, 2, 3], [2, 3, 3, 3], [1, 1, 3, 1], [3, 1, 3, 2]]; K.START = [1, 3]; K.GOAL = [4, 3];
  const shut = (c, d) => { const [x, z] = c, [dx, dz] = DIR[d]; for (const w of K.WALLS) { const x0 = Math.min(w[0], w[2]), x1 = Math.max(w[0], w[2]), z0 = Math.min(w[1], w[3]), z1 = Math.max(w[1], w[3]); if (dx && x0 === x1 && x0 === x + (dx > 0 ? 1 : 0) && z0 <= z && z1 >= z + 1) return true; if (dz && z0 === z1 && z0 === z + (dz > 0 ? 1 : 0) && x0 <= x && x1 >= x + 1) return true; } return false; };
  K.goal = c => c[0] === K.GOAL[0] && c[1] === K.GOAL[1]; K.step = (c, d) => [c[0] + DIR[d][0], c[1] + DIR[d][1]];
  // the ways out of a cell, not back where it came from (from: the way it was going)
  K.ways = (c, from) => ['n', 'e', 's', 'w'].filter(d => !shut(c, d) && d !== (from ? BACK[from] : 's') && !(c[0] === K.START[0] && c[1] === K.START[1] && d === 's'));
  // how far it is to the light, by every way
  K.far = (() => { const D = { [K.GOAL]: 0 }, Q = [K.GOAL.slice()]; while (Q.length) { const c = Q.shift(); for (const d of 'nesw') { const n = K.step(c, d); if (n[0] < 0 || n[0] > 3 || n[1] < 0 || n[1] > 3 || D[n] !== undefined || shut(n, BACK[d])) continue; D[n] = D[c] + 1; Q.push(n); } } return D; })();
  K.nearer = (c, d) => (K.far[K.step(c, d)] === undefined ? 99 : K.far[K.step(c, d)]) < K.far[c];
  K.Child = class {
    constructor(r) { this.r = r; this.w = {}; this.up = 0; this.down = 0; }
    row(c) { return this.w[c] || (this.w[c] = {}); }
    like(c, ways) { const q = this.row(c), s = ways.reduce((a, d) => a + (q[d] || 1), 0); return ways.map(d => ({ d, p: (q[d] || 1) / s })); }
    choose(c, ways, sure) { const L = this.like(c, ways); if (sure) return L.sort((a, b) => b.p - a.p)[0].d; let v = this.r(); for (const e of L) if ((v -= e.p) < 0) return e.d; return L[L.length - 1].d; }
    praise(c, d) { const q = this.row(c); q[d] = Math.min(256, (q[d] || 1) * 4); this.up++; } scold(c, d) { const q = this.row(c); q[d] = Math.max(1 / 256, (q[d] || 1) * 0.2); this.down++; }
    // how surely it would find the light by itself
    sure() { let p = 1, c = K.START.slice(), from = 'n', n = 0; while (!K.goal(c) && n++ < 30) { const L = K.ways(c, from); if (!L.length) return 0; const e = this.like(c, L).sort((a, b) => b.p - a.p)[0]; p *= e.p; from = e.d; c = K.step(c, e.d); } return K.goal(c) ? p : 0; }
  };

  // ---------------------------------------------------------------- one nerve cell (Rosenblatt, 1958): each eye has a knob; what the eyes see, times the knobs, added up. Above nought: one side; below: the other. Wrong: the knobs are turned, and only then
  K.Cell = class {
    constructor(n) { this.w = Array(n).fill(0); this.seen = 0; this.fix = 0; this.run = 0; }
    sum(x) { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * this.w[i]; return s; } say(x) { return this.sum(x) > 0 ? 1 : -1; }
    learn(x, y, rate, margin) { const s = this.sum(x), ok = margin ? s * y > margin : (s > 0 ? 1 : -1) === y; this.seen++; if (ok) this.run++; else { this.run = 0; this.fix++; for (let i = 0; i < x.length; i++) this.w[i] += y * x[i] * (rate || 1); } return ok; }
  };
  // a card with a mark on the left or on the right half: 4 x 4 eyes; here and there a speck of dirt
  K.card = (side, r, dirt) => { const x = Array(16).fill(0), a = Math.floor(r() * 3), b = side > 0 ? 2 : 0; for (const j of [0, 1]) for (const i of [0, 1]) x[(a + j) * 4 + b + i] = 1; for (let i = 0; i < 16; i++) if (!x[i] && r() < (dirt || 0)) x[i] = 1; return x; };

  // people, as the cell sees them: [smiles, how quick the answers come, how surely it can be foreseen], from 0 to 1, and a constant. Citizens (1): the avatars. Not citizens (-1): those who do not come out of their houses
  K.folk = r => { const L = []; for (let i = 0; i < 12; i++) { L.push([[1, 0.97 + r() * 0.03, 0.98 + r() * 0.02, 1], 1]); L.push([[r() < 0.3 ? 0.5 : 0.1 + r() * 0.2, 0.15 + r() * 0.35, 0.45 + r() * 0.25, 1], -1]); } return L; };
  K.quick = sec => clamp(1 - (sec - 0.2) / 3.4, 0, 0.96);
  // the cell taught who a citizen is, until each is judged with some room to spare
  K.guardCell = r => { const c = new K.Cell(4), L = K.folk(r); for (let n = 0, ok = 0; n < 6000 && ok < L.length * 2; n++) ok = c.learn(...L[Math.floor(r() * L.length)], 0.25, 0.3) ? ok + 1 : 0; return c; };

  // ---------------------------------------------------------------- who somebody is: how probable each answer is for this person, from what has been counted about them. qs: [{ n, told }] (told: the answer once given to OMNIA)
  K.like = (s, q, i) => { const n = q.n; if (q.told !== undefined && q.told >= 0) return i === q.told ? 0.88 : 0.12 / (n - 1); const p = G.Mind.of(s).pos, L = Array.from({ length: n }, (_, k) => (p[G.Mind.placeOf(k, n)] || 0) + 1), t = L.reduce((a, b) => a + b, 0); return L[i] / t; };
  K.likeliest = (s, q) => { let b = 0; for (let i = 1; i < q.n; i++) if (K.like(s, q, i) > K.like(s, q, b)) b = i; return b; };
  K.proof = (s, qs, picks) => picks.reduce((a, i, k) => a + K.like(s, qs[k], i), 0) / qs.length;
})(globalThis.G = globalThis.G || {});
