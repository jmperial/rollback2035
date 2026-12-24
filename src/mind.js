/* What OMNIA knows of the player. This is no trick of the story but a real, very small model of the same kind as the first models of language:
   it counts what comes after what, turns the counts into probabilities, and says what will come next. No drawing, no DOM. */
(function (G) {
  'use strict';
  const M = G.Mind = {}, KEEP = 0.95, TRUST = 2.2, r2 = v => Math.round(v * 100) / 100;
  // n: things noted; c: counts in each situation (they fade a little, so that it learns anew); tot, bi: plain counts, for people to read; pos: which of the choices is taken; log: what was done, in words
  const fresh = () => ({ n: 0, c: {}, tot: {}, bi: {}, last: '', hit: 0, miss: 0, run: [], pos: { u: 0, m: 0, d: 0 }, cnt: {}, log: [], said: {} });
  M.of = s => (s.mind && s.mind.c ? s.mind : (s.mind = Object.assign(fresh(), s.mind)));

  // ---------------------------------------------------------------- commands in a fight
  M.kind = id => (G.ITEMS[id] ? 'item' : id);
  M.name = k => ({ attack: 'こうげき', guard: 'まもる', item: 'どうぐ', flee: 'にげる', vow: '読みあげる' }[k] || (G.SKILLS[k] || {}).n || k);
  // the situation, as far as the machine tells them apart
  M.sit = (F, u) => (u.hp < u.max * 0.42 ? 'low' : F.foes.some(f => !f.out && f.charge > 1) ? 'big' : F.alive(1).length > 1 ? 'many' : 'one');
  const looks = (m, sit) => ['a', 's' + sit, 'l' + m.last, 'l' + m.last + '|' + sit];
  // what will be done next? From the roughest look to the finest: each starts from what the one before it says and corrects it by what has been seen
  M.guess = function (s, list, sit) {
    const m = M.of(s), L = [...new Set(list)], P = {}; for (const k of L) P[k] = 1 / L.length;
    for (const x of looks(m, sit)) { const c = m.c[x]; if (!c) continue; let t = 0; for (const k of L) t += c[k] || 0; if (t) for (const k of L) P[k] = ((c[k] || 0) + TRUST * P[k]) / (t + TRUST); }
    return L.map(k => ({ k, p: P[k] })).sort((a, b) => b.p - a.p);
  };
  M.learn = function (s, k, sit) {
    const m = M.of(s); for (const x of looks(m, sit)) { const c = m.c[x] || (m.c[x] = {}); for (const j in c) { c[j] = r2(c[j] * KEEP); if (c[j] < 0.03) delete c[j]; } c[k] = r2((c[k] || 0) + 1); }
    if (m.last) { const b = m.bi[m.last] || (m.bi[m.last] = {}); b[k] = (b[k] || 0) + 1; } m.tot[k] = (m.tot[k] || 0) + 1; m.last = k; m.n++;
  };
  // was it right? The surer it was of something else, the greater its surprise (bits), and the more the player gains by it
  M.judge = function (s, g, k) {
    const m = M.of(s), top = g[0], own = g.find(e => e.k === k) || { p: 0.02 }, hit = top.k === k, bits = -Math.log2(Math.max(0.02, own.p)); if (hit) m.hit++; else m.miss++; m.run.push(hit ? 1 : 0); if (m.run.length > 24) m.run.shift();
    return { hit, top: top.k, p: top.p, own: own.p, k, bits, mul: hit ? 0.82 : Math.min(1.5, 1.08 + 0.1 * bits) };
  };
  M.rate = s => { const m = M.of(s), n = m.hit + m.miss; return n ? m.hit / n : 0; };
  // of late (the last two dozen)
  M.late = s => { const r = M.of(s).run; return r.length < 6 ? 0 : r.reduce((a, b) => a + b, 0) / r.length; };
  // its clearest rule: after this comes that
  M.habit = function (s) { const m = M.of(s); let best = null; for (const a in m.bi) { let t = 0; for (const b in m.bi[a]) t += m.bi[a][b]; for (const b in m.bi[a]) { const n = m.bi[a][b], p = n / t, w = p * Math.min(1, t / 6); if (t >= 3 && (!best || w > best.w)) best = { a, b, p, n, t, w }; } } return best; };

  // ---------------------------------------------------------------- everything else that is done: noted, and told in words where it may be read out later
  M.see = function (s, kind, text) { const m = M.of(s); m.n++; m.cnt[kind] = (m.cnt[kind] || 0) + 1; if (text && m.log[m.log.length - 1] !== text) { m.log.push(text); if (m.log.length > 40) m.log.shift(); } return m.cnt[kind]; };
  // which of the choices: the first, one in the middle, the last
  const place = (i, n) => (i <= 0 ? 'u' : i >= n - 1 ? 'd' : 'm');
  M.pick = function (s, i, n) { const m = M.of(s); m.n++; m.pos[place(i, n)]++; };
  // how long an answer takes, on the average (seconds)
  M.pace = function (s, ms) { const m = M.of(s); if (ms !== undefined && !G.FAST) { m.pn = (m.pn || 0) + 1; m.pt = Math.round((m.pt || 0) + Math.min(20000, ms)); } return m.pn ? m.pt / m.pn / 1000 : 2.4; };
  M.place = function (s, n) { const p = M.of(s).pos, t = p.u + p.m + p.d, k = ['u', 'm', 'd'].sort((a, b) => p[b] - p[a])[0]; return { k, i: k === 'u' ? 0 : k === 'd' ? n - 1 : Math.floor((n - 1) / 2), n: p[k], of: t, word: { u: 'いちばん上', m: 'まん中', d: 'いちばん下' }[k] }; };
  M.placeOf = place;
})(globalThis.G = globalThis.G || {});
