/* The third part of the small machines (1997): a game so small that it can be looked through to its very end; the counting of ways; work done one after another and all at once;
   where somebody will set their foot next; and what will be done in a whole city, written down beforehand. Nothing here is made up: it is all worked out when it is asked. No drawing, no DOM. */
(function (G) {
  'use strict';
  const K = G.Small3 = {}, sq = i => [Math.floor(i / 3), i % 3];

  // ---------------------------------------------------------------- three pawns against three, on a board of three by three (Martin Gardner's game of 1962). 'w' goes up and begins, 'b' goes down.
  // A pawn steps one ahead if that is empty, or takes slantwise. Who gets across, or leaves the other without a move, has won
  K.START = 'bbb...www'; const other = s => (s === 'w' ? 'b' : 'w'), put = (b, i, j) => { const a = [...b]; a[j] = a[i]; a[i] = '.'; return a.join(''); };
  K.moves = (b, s) => { const L = [], d = s === 'w' ? -1 : 1; for (let i = 0; i < 9; i++) { if (b[i] !== s) continue; const [r, c] = sq(i), q = r + d; if (q < 0 || q > 2) continue; if (b[q * 3 + c] === '.') L.push([i, q * 3 + c]); for (const e of [-1, 1]) if (c + e >= 0 && c + e < 3 && b[q * 3 + c + e] === other(s)) L.push([i, q * 3 + c + e]); } return L; };
  K.play = (b, m) => put(b, m[0], m[1]);
  // is it over, with s to move? (the other one has just moved)
  K.lost = (b, s) => { const o = other(s); for (let c = 0; c < 3; c++) if (b[(o === 'w' ? 0 : 6) + c] === o) return true; return !K.moves(b, s).length; };
  const memo = {};
  // who wins, and in how many moves from here, if both play as well as can be: the one who wins hurries, the one who loses drags it out
  K.solve = (b, s) => { const key = b + s; if (memo[key]) return memo[key]; if (K.lost(b, s)) return (memo[key] = { w: -1, n: 0, m: null }); let best = null; for (const m of K.moves(b, s)) { const r = K.solve(put(b, m[0], m[1]), other(s)), v = { w: -r.w, n: r.n + 1, m }; if (!best || v.w > best.w || v.w === best.w && (v.w > 0 ? v.n < best.n : v.n > best.n)) best = v; } return (memo[key] = best); };
  // all the ways from here to an end, one by one: how many ends, how many positions are looked at. With the cut: a branch is left as soon as it is clear that it will not be taken
  K.ways = (b, s) => { if (K.lost(b, s)) return { ends: 1, seen: 1 }; let ends = 0, seen = 1; for (const m of K.moves(b, s)) { const r = K.ways(put(b, m[0], m[1]), other(s)); ends += r.ends; seen += r.seen; } return { ends, seen }; };
  K.cut = (b, s) => { let seen = 0; const go = (b, s) => { seen++; if (K.lost(b, s)) return -1; for (const m of K.moves(b, s)) if (go(put(b, m[0], m[1]), other(s)) < 0) return 1; return -1; }; const w = go(b, s); return { w, seen }; };
  // the tree below a position, to be drawn: { b, s, m, kids, w (for the one to move), n }
  K.tree = (b, s, m) => { const r = K.solve(b, s); return { b, s, m: m || null, w: r.w, n: r.n, kids: K.lost(b, s) ? [] : K.moves(b, s).map(q => K.tree(put(b, q[0], q[1]), other(s), q)) }; };
  K.mirror = b => [0, 1, 2].map(r => [...b.slice(r * 3, r * 3 + 3)].reverse().join('')).join('');
  K.other = other;

  // ---------------------------------------------------------------- work: one quick hand after another, or many slow ones at once. n pieces; one hand needs `each` ms for a piece; hands: how many. How much of piece i is done after t ms
  K.done = (i, t, n, hands, each) => { const row = Math.floor(i / hands); return Math.max(0, Math.min(1, t / each - row)); };
  K.time = (n, hands, each) => Math.ceil(n / hands) * each;
  // a knob times a number, and all of it added up: what a net does for one nerve cell. How many times it multiplies in all
  K.mults = net => net.w.reduce((a, r) => a + r.length, 0) + net.v.length;

  // ---------------------------------------------------------------- the next steps. The last places [t, x, z] are looked at: how fast, which way, and how the way turns; from that, the squares ahead (2 m each, centres on odd numbers; cell(x, z) -> { k, x, z } or null: other squares)
  K.steps = (L, n, cell) => {
    if (L.length < 3) return []; const a = L[0], b = L[Math.floor(L.length / 2)], c = L[L.length - 1], dt = c[0] - a[0]; if (dt < 0.05) return []; const v = Math.hypot(c[1] - a[1], c[2] - a[2]) / dt; if (v < 0.35) return []; const h1 = Math.atan2(b[1] - a[1], b[2] - a[2]), h2 = Math.atan2(c[1] - b[1], c[2] - b[2]); let w = Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1)) / (dt / 2); w = Math.max(-1.1, Math.min(1.1, w)); if (Math.abs(w) < 0.12) w = 0;
    const out = [], odd = v => Math.floor(v / 2) * 2 + 1; cell = cell || ((x, z) => ({ k: odd(x) + ',' + odd(z), x: odd(x), z: odd(z) })); let x = c[1], z = c[2], h = h2, last = (cell(x, z) || { k: '' }).k; for (let i = 0; i < 400 && out.length < n; i++) { h += w * 0.05; w *= 0.985; x += Math.sin(h) * 0.1; z += Math.cos(h) * 0.1; const q = cell(x, z); if (!q) break; if (q.k !== last) { last = q.k; if (!out.some(p => p.k === q.k)) out.push(q); } } return out;
  };

  // ---------------------------------------------------------------- the sealed letter: what somebody will do in a city, worked out from what they have done so far. s: the save; o: { trunks: how many there are, boss }
  // Each line keeps what was counted when it was written, so that afterwards it can be held against what came of it
  K.seal = function (s, o) {
    const m = G.Mind.of(s), tot = Object.assign({}, m.tot), top = Object.keys(tot).sort((a, b) => tot[b] - tot[a])[0] || 'attack', pl = G.Mind.place(s, 3), chap = Math.max(1, o.chapters || 2), had = Object.keys(s.flags).filter(k => /^t_/.test(k)).length, rate = Math.min(1, had / Math.max(1, o.sofar || had || 1)), sp = G.Mind.pace(s);
    // the last fight, fought beforehand: how often it is won, and in how many rounds
    const c = K.ahead(s, o.road || [], o.gear), r = K.trial(c, o.boss, o.runs || 160);
    return { lv: c.lv, cmd: top, place: pl.k, trunks: Math.max(0, Math.round(rate * o.trunks)), of: o.trunks, rest: Math.round((m.cnt.save || 0) / chap), pace: Math.round(sp * 10) / 10, rounds: r.rounds, odds: r.odds, runs: r.runs, at: { tot, pos: Object.assign({}, m.pos), save: m.cnt.save || 0, pn: m.pn || 0, pt: m.pt || 0, hit: m.hit, miss: m.miss } };
  };
  // held against what has been done since. Lines: { t: the sentence, got: what it came to, ok }
  K.open = function (s, E, o) {
    const m = G.Mind.of(s), d = {}; for (const k in m.tot) d[k] = m.tot[k] - (E.at.tot[k] || 0); const top = Object.keys(d).filter(k => d[k] > 0).sort((a, b) => d[b] - d[a])[0], N = G.Mind.name, L = [], W = { u: 'いちばん上', m: 'まん中', d: 'いちばん下' }, p = {}; for (const k of 'umd') p[k] = m.pos[k] - (E.at.pos[k] || 0); const pk = ['u', 'm', 'd'].sort((a, b) => p[b] - p[a])[0], pt = p.u + p.m + p.d, tr = Object.keys(s.flags).filter(k => o.trunk.test(k)).length, rs = (m.cnt.save || 0) - E.at.save, pn = (m.pn || 0) - E.at.pn, sp = pn ? ((m.pt || 0) - E.at.pt) / pn / 1000 : 0;
    if (E.lv && o.lv) L.push({ t: `塔の 上に 着くとき、レベルは ${E.lv}`, got: 'レベル' + o.lv, ok: o.lv === E.lv });
    if (top) L.push({ t: `いちばん 多く えらぶのは「${N(E.cmd)}」`, got: top === E.cmd ? `${d[top]}回` : `「${N(top)}」だった`, ok: top === E.cmd }); if (pt > 2) L.push({ t: `えらぶ 場所は「${W[E.place]}」が 多い`, got: pk === E.place ? `${pt}回のうち ${p[pk]}回` : `「${W[pk]}」だった`, ok: pk === E.place });
    L.push({ t: `見つける トランクは ${E.trunks}個`, got: tr + '個', ok: tr === E.trunks }, { t: `ランタンに さわるのは ${E.rest}回`, got: rs + '回', ok: rs === E.rest }); if (pn > 2) L.push({ t: `答えるまでに 平均 ${E.pace.toFixed(1)}秒`, got: sp.toFixed(1) + '秒', ok: Math.abs(sp - E.pace) <= Math.max(0.4, E.pace * 0.3) }); return L;
  };

  // ---------------------------------------------------------------- fights fought beforehand, with a copy of the save: nothing of the real one is touched. Resolves at once: { odds, rounds (the middle one), runs, won }
  const copy = s => ({ name: s.name, lv: s.lv, xp: s.xp, gold: 0, rod: s.rod, suit: s.suit, charm: s.charm, inv: Object.assign({}, s.inv), allies: s.allies.slice(), hp: {}, mp: {}, flags: Object.assign({}, s.flags), stops: 0, battles: 0, mind: null });
  // the same save further on: with what all the machines on the way are worth, and what can be bought there
  K.ahead = (s, road, gear) => { const c = copy(s); for (const id of road) G.gainXp(c, G.FOES[id].xp); for (const g of gear || []) { const q = G.GEAR[g], k = q.slot, v = x => (G.GEAR[x] || {}).atk || (G.GEAR[x] || {}).def || 0; if (k !== 'charm' && v(g) > v(c[k])) c[k] = g; } return c; };
  K.once = (s, ids, o) => { const c = copy(s); G.healAll(c); const r = G.simFight(c, Array.isArray(ids) ? ids : [ids], Object.assign({ skill: 0.35 }, o)); return { win: r.res === 'win', rounds: r.rounds, F: r.F }; };
  K.trial = (s, ids, n, o) => { let won = 0; const R = []; for (let i = 0; i < n; i++) { const r = K.once(s, ids, o); if (r.win) { won++; R.push(r.rounds); } } R.sort((a, b) => a - b); return { odds: won / n, won, runs: n, rounds: R.length ? R[Math.floor(R.length / 2)] : 0 }; };
})(globalThis.G = globalThis.G || {});
