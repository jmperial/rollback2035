/* What a single boss does unlike all others. Rules only, no picture (that is fight2.js); battle.js asks here at its turns. */
(function (G) {
  'use strict';
  const R = () => G.rand(), X = G.Boss, ever = l => l.op === 'invest' || l.op === 'copy', hits = l => l.op === 'hit' || l.op === 'all';

  // ---------------------------------------------------------------- Jensen Fry, 1997: works on several lines at once, on one more every turn, up to four. A line struck out leaves one of his boards idle;
  // and when three are gone he has to write them anew, and begins again with one
  X.fry = {
    init(F, f) { f.core = 1; },
    grow(F, f) { const first = !f.turns++; if (first || f.stun > 0 || f.core >= f.d.cores) return []; f.core++; return [{ t: 'core', to: f, n: f.core }]; },
    // the lines he is about to run
    now(F, f) { const L = [], n = f.prog.length; for (let k = 0; k < Math.min(f.core, n); k++) L.push((f.pc + k) % n); return L; },
    plan(F, f) { const gone = f.off.filter(Boolean).length; if (gone >= f.d.rewrite) return null; return { what: 'own', many: this.now(F, f) }; },
    act(F, f, good) { const L = this.now(F, f), ev = []; f.pc = (f.pc + L.length) % f.prog.length; f.guard = 0; for (const i of L) { if (F.over()) break; const l = f.prog[i]; if (f.off[i]) { ev.push({ t: 'idleCore', to: f, line: i }); continue; } ev.push(...F.exec(f, l, i, good, true, [])); } return ev; },
    rewrite(F, f) { f.core = 1; },
    tag: (F, f) => (f.stun ? 'うごけない' : f.core + '行を いっせいに'),
  };

  // ---------------------------------------------------------------- Sergey Purin, 1998: before anybody has moved he has looked up where it hurts, and strikes at what came out on top. Whoever stands there and guards has nothing to fear;
  // whoever always does the same is written down as "dealt with". The line that searches can be struck out: for three turns he knows nothing
  const top3 = (F, f) => { const L = []; for (const u of F.alive(0)) { const h = u.hp / u.max, m = u.mp / u.mmax, st = u.st; L.push({ u, why: 'hp', n: `${u.n}の HP`, k: Math.round(12 + (1 - h) * 86) }, { u, why: 'mp', n: `${u.n}の MP`, k: Math.round(4 + (1 - m) * 58) }, { u, why: 'def', n: `${u.n}の 守り`, k: Math.round(4000 / (60 + st.def)) }); if (u.sleep) L.push({ u, why: 'sleep', n: `${u.n}の ねむけ`, k: 88 }); } return L.sort((a, b) => b.k - a.k).slice(0, 3); };
  X.purin = {
    init(F, f) { f.rank = []; f.used = {}; f.known2 = null; const t = G.Mind.of(F.S).tot, k = Object.keys(t).filter(q => q !== 'guard' && q !== 'item' && q !== 'flee').sort((a, b) => t[b] - t[a])[0] || 'attack'; f.used[k] = 1.6; f.known2 = k; },
    blind(F, f) { f.rank = []; },
    round(F, f) { const i = f.prog.findIndex(l => l.op === 'find'); if (f.stun > 0) { f.rank = []; return []; } if (f.back > 0) { if (--f.back > 0) { f.rank = []; return []; } f.off[i] = false; } f.rank = top3(F, f); const L = Object.keys(f.used).sort((a, b) => f.used[b] - f.used[a]); f.known2 = f.used[L[0]] > 1.15 ? L[0] : null; return [{ t: 'rank', to: f, line: i }]; },
    aim: (F, f) => (f.rank[0] && f.rank[0].u.hp > 0 ? f.rank[0].u : null),
    force: (F, f, to) => { const r = f.rank[0]; return !r || r.u !== to ? 1 : to.guard ? 0.62 : 1.18 + Math.min(0.5, r.k / 160); },
    mul: (F, f, from, c) => (from && from.id === 'hero' && f.rank.length && G.Mind.kind(c.id) === f.known2 ? 0.62 : 1),
    saw(F, f, u, c) { if (u.id !== 'hero' || c.id === 'item' || G.ITEMS[c.id]) return; for (const k in f.used) f.used[k] *= 0.66; if (c.id !== 'guard') f.used[c.id] = (f.used[c.id] || 0) + 1; },
    now(F, f) { return [f.pc]; },
    tag: (F, f) => (f.stun ? 'うごけない' : f.back > 0 ? `検索できない あと${f.back}` : f.charge > 1 ? '力 ×' + f.charge : '検索中'),
    card(F, f) { if (!f.rank.length) return `<p class="xq off">弱点は、みつからない</p>`; return `<p class="xq"><i>弱点</i>${f.rank.slice(0, 2).map((r, i) => `<span class="${i ? '' : 'one'}"><b>${i + 1}</b>${r.n}<em>${r.k}</em></span>`).join('')}</p>${f.known2 ? `<p class="xk"><i>対策済み</i><span>${G.Mind.name(f.known2)}</span></p>` : ''}`; },
    // (what somebody does who has understood)
    bot(F, f, u, c, R) { const r = f.rank[0]; if (u.id === 'pico' && f.rank.length && !f.off[0] && f.prog[0].op === 'find' && u.mp >= 4 && !['mend', 'mendall', 'salts'].includes(c.id) && R() < 0.45) return { id: 'erase', to: f, line: 0 }; if (r && r.u === u && r.k > 34 && !G.ITEMS[c.id] && f.prog[f.pc].op === 'hit' && R() < 0.5) return { id: 'guard' }; if (u.id === 'hero' && c.id === f.known2) { const L = ['cut', 'rush', 'swing', 'attack'].filter(k => k !== f.known2 && (k === 'attack' || G.skillsOf(F.S, 'hero').includes(k) && u.mp >= G.SKILLS[k].mp)); return { id: L[0], to: f }; } return null; },
  };

  // ---------------------------------------------------------------- Noam Sherbet, 2017: eight eyes, and each of them turns to what stands out most. How much that is, for each of the two, is worked out after every move (and added up to 100); the eight glances are dealt out by it
  const LOUD = { attack: 1.0, swing: 1.7, short: 1.1, sweep: 1.4, rush: 1.9, cut: 2.1, focus: 3.0, praise: 1.6, erase: 1.2, mend: 0.7, beam: 1.1, wall: 0.8, mendall: 1.1, read: 0.3, tag: 1.0, item: 0.5, guard: -1.5 };
  X.sherbet = {
    init(F, f) { f.att = { hero: 0.8, pico: 0.3 }; f.temp = 0.8; f.eyes = 8; },
    share(F, f) { const P = F.alive(0), e = P.map(u => Math.exp(f.att[u.id] / f.temp)), t = e.reduce((a, b) => a + b, 0); return P.map((u, i) => ({ u, k: e[i] / t })); },
    // eight glances, shared out by those numbers (what is left over goes to the larger remainders)
    deal(F, f) { const S = this.share(F, f), q = S.map(s => ({ u: s.u, n: Math.floor(s.k * f.eyes), r: s.k * f.eyes % 1 })); let left = f.eyes - q.reduce((a, b) => a + b.n, 0); for (const s of [...q].sort((a, b) => b.r - a.r)) if (left-- > 0) s.n++; return q; },
    saw(F, f, u, c) { const k = G.Mind.kind(c.id), w = LOUD[k] === undefined ? 1 : LOUD[k]; f.att[u.id] = f.att[u.id] * 0.3 + w; return [{ t: 'gaze', to: f }]; },
    dim(F, f, ev) { f.lost = 1; ev.push({ t: 'dazed2', to: f }); },
    op: {
      narrow(F, f, l, i, good, ev) { f.temp = 0.36; ev.push({ t: 'narrow', to: f }); },
      heads(F, f, l, i, good, ev) { if (f.lost) { f.lost = 0; ev.push({ t: 'heads', to: f, L: [] }); f.temp = 0.8; f.charge = 1; return; } const q = X.sherbet.deal(F, f); ev.push({ t: 'heads', to: f, L: q.filter(s => s.n) }); for (const s of q) { let n = 0; for (let k = 0; k < s.n && s.u.hp > 0; k++) { const e = F.dmg(f, s.u, l.p * f.charge, { good }); if (e.t === 'decoy') { ev.push(e); continue; } n += e.n; ev.push(e); } if (n) F.fell(s.u, ev); } f.charge = 1; f.temp = 0.8; },
    },
    tag: (F, f) => (f.stun ? 'うごけない' : f.lost ? '見えていない' : f.temp < 0.5 ? '1点に しぼった' : f.charge > 1 ? '力 ×' + f.charge : f.eyes + 'つの 目'),
    card(F, f) { return `<div class="xa"><i>注目</i>${this.share(F, f).map(s => `<p><b>${s.u.n}</b><span style="--k:${s.k.toFixed(3)}"></span><em>${Math.round(s.k * 100)}%</em></p>`).join('')}</div>`; },
    bot(F, f, u, c, R) { const S = this.share(F, f), me = S.find(s => s.u === u), l = f.prog[f.pc]; if (l && l.op === 'heads' && !f.off[f.pc]) { if (u.id === 'pico' && u.mp >= 11 && G.skillsOf(F.S, 'pico').includes('dim') && f.temp < 0.5 && R() < 0.6) return { id: 'dim' }; if (me && me.k > 0.72 && u.hp < u.max * 0.6 && R() < 0.6) return { id: 'guard' }; } if (u.id === 'pico' && l && (l.op === 'narrow') && !f.off[f.pc] && u.mp >= 4 && R() < 0.4) return { id: 'erase', to: f, line: f.pc }; return null; },
  };

  // ---------------------------------------------------------------- Sam Saltman, 2023: beaten, he is gone, and five turns later he is back, for the five lines of his return are run one after another. What has been struck out of them stays struck out; when none is left he does not come again
  X.saltman = {
    init(F, f) { f.home = f.prog; f.gone = f.d.back.map(() => false); f.away = 0; f.falls = 0; },
    fell(F, f, ev) { if (f.away) return true; const left = f.gone.filter(x => !x).length; if (!left) { f.out = 'stopped'; F.S.stops++; ev.push({ t: 'out', to: f, how: 'stopped' }); return true; } f.falls++; f.away = f.d.back.length; f.hp = 0; f.keep = f.prog; f.prog = f.d.back; f.off = f.gone.slice(); f.pc = 0; f.charge = 1; f.guard = f.stun = 0; f.tag = 0; f.lock = null; f.cuts = f.cutNow = 0; ev.push({ t: 'leave', to: f, left }); return true; },
    blow(F, f, u, p, o, c, ev) { if (!f.away) return undefined; const sk = G.SKILLS[c.id]; if (sk && sk.cut && !f.off[f.pc]) { ev.push(...F.strike(f, f.pc, u)); return false; } ev.push({ t: 'nobody', to: f }); return false; },
    // (with the last of the lines the way back is gone: there is nothing more to wait for)
    strike(F, f, i, by) { if (!f.away) return null; f.off[i] = f.gone[i] = true; const ev = [{ t: 'erase', to: f, line: i, by }]; if (f.gone.every(Boolean)) { f.away = 0; f.out = 'stopped'; F.S.stops++; ev.push({ t: 'out', to: f, how: 'stopped' }); } return ev; },
    plan(F, f) { if (f.away) return { what: 'own', i: f.pc, off: f.off[f.pc], line: f.prog[f.pc] }; const n = f.off.filter(Boolean).length; return n >= f.d.rewrite ? { what: 'rewrite' } : null; },
    act(F, f, good) {
      const ev = [], i = f.pc, l = f.prog[i]; f.away--; f.pc++; if (f.off[i]) ev.push({ t: 'blank2', to: f, line: i }); else { ev.push({ t: 'line', by: f, line: i, l }, { t: 'call', to: f, line: i, left: f.away, l }); for (const to of F.alive(0)) { ev.push(F.dmg(f, to, 0.26, { good })); F.fell(to, ev); } }
      if (!f.away) { const left = f.gone.filter(x => !x).length; f.pc = 0; if (!left) { f.out = 'stopped'; F.S.stops++; ev.push({ t: 'out', to: f, how: 'stopped' }); return ev; } f.prog = f.d.prog2 || f.home; f.off = f.prog.map(() => false); f.hp = Math.round(f.max * (0.1 + 0.1 * left)); ev.push({ t: 'back', to: f, left }); } return ev;
    },
    now(F, f) { return [f.pc]; },
    tag: (F, f) => (f.away ? `あと ${f.away}ターンで 復帰` : f.stun ? 'うごけない' : f.charge > 1 ? '力 ×' + f.charge : f.guard ? '守り' : f.falls ? `${f.falls}回 復帰` : ''),
    bot(F, f, u, c, R) { if (!f.away) return null; const L = f.off.map((x, i) => (x || i < f.pc ? -1 : i)).filter(i => i >= 0), any = f.off.map((x, i) => (x ? -1 : i)).filter(i => i >= 0), low = F.party.some(p => p.hp > 0 && p.hp < p.max * 0.4); if (!any.length) return u.id === 'hero' ? { id: 'guard' } : null; if (u.id === 'pico' && u.mp >= 4 && !(low && R() < 0.5)) return { id: 'erase', to: f, line: any[0] }; if (u.id === 'hero') { if (G.skillsOf(F.S, 'hero').includes('cut') && u.mp >= 10 && L[0] === f.pc && any.length > 1 && R() < 0.7) return { id: 'cut', to: f }; return u.mp < u.mmax * 0.6 || !['burrito', 'taco', 'sour', 'dog', 'bun', 'matcha', 'brew', 'lemon', 'salts'].includes(c.id) ? { id: 'guard' } : null; } return ['mend', 'mendall', 'salts', 'matcha', 'brew', 'lemon'].includes(c.id) ? null : { id: 'guard' }; },
  };

  // ---------------------------------------------------------------- Elon Mack, 2045: a recording that never stops and runs faster every turn. A line that has been struck out makes it jump, and for that moment it is slow again. When his strength is gone he starts from the beginning,
  // as long as the line that repeats is there
  const PACE = [1, 1.25, 1.5, 2, 3], NUM = [1, 1, 2, 2, 3];
  X.mack = {
    init(F, f) { f.pace = 0; f.seen = 0; },
    grow(F, f) { if (f.stun > 0 || !f.turns++) return []; if (f.pace < PACE.length - 1) { f.pace++; return [{ t: 'faster', to: f, n: PACE[f.pace] }]; } return []; },
    now(F, f) { const L = [], n = f.prog.length - 1; for (let k = 0; k < NUM[f.pace]; k++) L.push((f.pc + k) % n); return L; },
    soon(F, f) { const L = [], n = f.prog.length - 1; for (let k = 0; k < NUM[Math.min(PACE.length - 1, f.pace + 1)]; k++) L.push((f.pc + k) % n); return L; },
    plan(F, f) { return { what: 'own', many: this.now(F, f) }; },
    act(F, f, good) {
      const L = this.now(F, f), ev = [], n = f.prog.length - 1; for (const i of L) { if (F.over()) break; f.pc = (i + 1) % n; if (f.off[i]) { f.off[i] = false; f.pace = 0; ev.push({ t: 'jump', to: f, line: i }); break; } ev.push(...F.exec(f, f.prog[i], i, good, true, [])); } return ev;
    },
    strike(F, f, i, by) { if (f.prog[i].op !== 'replay') return null; f.off[i] = true; return [{ t: 'erase', to: f, line: i, by }, { t: 'noreplay', to: f }]; },
    fell(F, f, ev) { const i = f.prog.findIndex(l => l.op === 'replay'); if (!f.off[i]) { f.seen++; f.hp = Math.round(f.max * 0.3); f.pace = 2; f.off = f.off.map(() => false); f.pc = 0; ev.push({ t: 'replay', to: f, line: i, n: f.seen }); return true; } f.out = 'stopped'; F.S.stops++; ev.push({ t: 'out', to: f, how: 'stopped' }); return true; },
    tag: (F, f) => (f.stun ? 'うごけない' : `再生 ×${PACE[f.pace]}`),
    bot(F, f, u, c, R) { const i = f.prog.length - 1; if (u.id !== 'pico' || u.mp < 4 || ['mend', 'mendall', 'salts'].includes(c.id)) return null; if (f.seen && !f.off[i]) return { id: 'erase', to: f, line: i }; const L = this.now(F, f).filter(q => !f.off[q]); if (NUM[f.pace] > 1 && L.length === NUM[f.pace] && R() < 0.75) return { id: 'erase', to: f, line: L[0] }; return null; },
  };

  // ---------------------------------------------------------------- Lefley Kinton, 2012: every fourth turn he turns everything back to where it was, wounds and strength, on both sides. Only what is written on paper stays. Seven lines there are; each that is read out cannot be taken back
  X.kinton = {
    lock: 'キントンは、その 手を もう 見ている', word: '止め方を 読む', sub: (F, f) => `${f.said + 1}行目 ／ ${f.d.vows}`, text: (S, n) => (G.stopLines ? G.stopLines(S)[n - 1] || '' : ''),
    init(F, f) { f.said = 0; f.cap = f.max; f.left = f.d.every; f.met = 0; this.keep(F, f); },
    keep(F, f) { f.shot = { hp: f.hp, P: F.party.map(u => ({ hp: u.hp, mp: u.mp })), inv: Object.assign({}, F.S.inv), pc: 0 }; },
    // is there anything to read yet? Not before one has seen what he does
    open: (F, f) => f.met > 0,
    vow(F, f, u, ev) { f.said++; f.cap = Math.round(f.max * (1 - f.said / f.d.vows)); f.hp = Math.min(f.hp, f.cap); f.shot.hp = Math.min(f.shot.hp, f.cap); ev.push({ t: 'vow', by: u, to: f, n: f.said }); if (f.said >= f.d.vows) { f.hp = 0; f.out = 'stopped'; F.S.stops++; ev.push({ t: 'out', to: f, how: 'stopped' }); } },
    fell(F, f, ev) { f.hp = 1; this.back(F, f, ev); return true; },
    back(F, f, ev) { const s = f.shot; f.hp = Math.min(s.hp, f.cap); F.party.forEach((u, i) => { u.hp = Math.max(1, s.P[i].hp); u.mp = s.P[i].mp; u.sleep = u.guard = 0; }); for (const k in F.S.inv) if (G.ITEMS[k]) delete F.S.inv[k]; for (const k in s.inv) if (G.ITEMS[k]) F.S.inv[k] = s.inv[k]; F.wall = F.cheer = 0; f.tag = 0; f.charge = 1; f.off = f.prog.map(() => false); f.left = f.d.every; f.met++; f.pc = 0; ev.push({ t: 'rewound', to: f, n: f.met }); this.keep(F, f); },
    plan(F, f) { return f.left <= 1 ? { what: 'own', i: 3, off: f.off[3], line: f.prog[3] } : { what: 'own', i: f.pc % 3, off: f.off[f.pc % 3], line: f.prog[f.pc % 3] }; },
    now(F, f) { return [f.left <= 1 ? 3 : f.pc % 3]; },
    act(F, f, good) {
      const p = this.plan(F, f), ev = []; f.left--; if (p.i < 3) f.pc = (f.pc + 1) % 3; if (p.off) { ev.push({ t: 'blank', to: f, line: p.i }); f.off[p.i] = false; if (p.i === 3) f.left = 1; return ev; }
      if (p.i === 3) { ev.push({ t: 'line', by: f, line: 3, l: p.line }); this.back(F, f, ev); return ev; } if (p.line.op === 'tear') { ev.push({ t: 'line', by: f, line: p.i, l: p.line }); const h = F.party.find(u => u.id === 'hero'); if (!f.said || h.guard || good) ev.push({ t: 'kept', to: h }); else { f.said--; f.cap = Math.round(f.max * (1 - f.said / f.d.vows)); ev.push({ t: 'torn', to: h, n: f.said }); } return ev; }
      return F.exec(f, p.line, p.i, good, true, ev);
    },
    tag: (F, f) => (f.stun ? 'うごけない' : f.left <= 1 ? '……まきもどす' : `あと ${f.left - 1}ターンで まきもどし`),
    card(F, f) { return f.met ? `<p class="xv"><i>止め方</i>${Array.from({ length: f.d.vows }, (_, i) => `<b class="${i < f.said ? 'on' : ''}"></b>`).join('')}</p>` : ''; },
    bot(F, f, u, c, R) { if (u.id === 'hero' && this.open(F, f)) { const l = f.prog[f.pc % 3]; if (f.left > 1 && l.op === 'tear' && !f.off[f.pc % 3] && R() < 0.45) return { id: 'guard' }; if (u.hp < u.max * 0.22 && R() < 0.5) return null; return { id: 'vow' }; } if (u.id === 'pico' && f.met && u.mp >= 4 && !['mend', 'mendall', 'salts'].includes(c.id)) { if (f.left > 1 && f.prog[f.pc % 3].op === 'tear' && !f.off[f.pc % 3] && R() < 0.6) return { id: 'erase', to: f, line: f.pc % 3 }; } return null; },
  };

  // ---------------------------------------------------------------- Dario Almond, behind the white door: a rule more every turn, all of them for one's own good. Break one, and one is stopped for a turn. From half time on there is something that can be said to a rule: it may be changed; and when all have been changed, he need not hold on any longer
  const kindOf = c => (G.ITEMS[c.id] ? 'item' : c.id === 'attack' ? 'hit' : (G.SKILLS[c.id] || {}).kind || c.id), hurts = c => ['hit', 'mag'].includes(kindOf(c));
  X.almond = {
    lock: 'アーモンドは、行に カバーを かけた', word: 'ルールを 変える', sub: (F, f) => `のこり ${f.d.rules - f.free}つ`,
    // t: what it says; bad(F, f, u, c): is this command against it?; to: what one can make of it
    RULES: [
      { t: 'おなじ手を、つづけない', bad: (F, f, u, c) => f.was[u.id] === c.id, to: 'おなじ手でも、いい' },
      { t: 'ふたりで、せめない', bad: (F, f, u, c) => u.id === 'pico' && hurts(c) && f.hit, to: 'いっしょに、やる' },
      { t: 'MPは、10まで', bad: (F, f, u, c) => ((G.SKILLS[c.id] || {}).mp || 0) > 10, to: 'ときどきは、全力' },
      { t: 'けがを したら、守る', bad: (F, f, u, c) => u.hp < u.max * 0.3 && hurts(c), to: 'けがを しても、えらべる' },
      { t: '道具は、つかわない', bad: (F, f, u, c) => !!G.ITEMS[c.id], to: 'たべたい ときに、たべる' },
      { t: 'ぴったり 打たない', bad: (F, f, u, c) => hurts(c) && c.good === true && !(G.cfg && G.cfg.easy), to: 'おもいきり、やる' },
    ],
    init(F, f) { f.rules = []; f.pile = this.RULES.map((_, i) => i); for (let i = f.pile.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [f.pile[i], f.pile[j]] = [f.pile[j], f.pile[i]]; } f.was = {}; f.hit = false; f.free = 0; f.broke = 0; },
    round(F, f) { f.hit = false; if (f.stun > 0 || f.rules.filter(r => !r.free).length >= 4 || !f.pile.length) return []; const r = { i: f.pile.shift(), free: false, bad: 0 }; f.rules.push(r); return [{ t: 'rule', to: f, r: this.RULES[r.i] }]; },
    open: (F, f) => f.hp < f.max * 0.6 && f.rules.some(r => !r.free),
    // would this command be against one of them? (as far as that can be known before it is given)
    veto(F, f, u, id) { return f.rules.some(r => !r.free && this.RULES[r.i].bad(F, f, u, { id })); },
    vow(F, f, u, ev, c) { const L = f.rules.filter(r => !r.free), r = L[Math.min(L.length - 1, c.rule || 0)]; r.free = true; f.free++; f.hp = Math.max(1, f.hp - Math.round(f.max * 0.05)); for (const p of F.party) if (p.hp > 0) { const n = Math.min(p.max - p.hp, Math.round(p.max * 0.16)); p.hp += n; } ev.push({ t: 'freed', by: u, to: f, r: this.RULES[r.i], n: f.free }); if (f.free >= this.RULES.length) { f.out = 'stopped'; F.S.stops++; ev.push({ t: 'out', to: f, how: 'stopped' }); } },
    fell(F, f, ev) { f.hp = 1; ev.push({ t: 'held', to: f }); return true; },
    saw(F, f, u, c) { const ev = []; if (c.id !== 'vow') for (const r of f.rules) { r.bad = 0; if (!r.free && this.RULES[r.i].bad(F, f, u, c)) { r.bad = 1; f.broke++; u.sleep = 1; ev.push({ t: 'broke', to: u, by: f, r: this.RULES[r.i] }); break; } } f.was[u.id] = c.id; if (hurts(c)) f.hit = true; return ev; },
    // he takes little harm while his rules are kept in place
    mul: (F, f) => 1 / (1 + 0.16 * f.rules.filter(r => !r.free).length),
    tag: (F, f) => (f.stun ? 'うごけない' : `ルール ${f.rules.filter(r => !r.free).length}つ`),
    op: { rule(F, f, l, i, good, ev) { f.guard = 1; ev.push({ t: 'shell', to: f }); } },
    card(F, f) { return `<ul class="xr">${f.rules.map(r => { const q = X.almond.RULES[r.i]; return `<li class="${r.free ? 'free' : r.bad ? 'bad' : ''}">${r.free ? q.to : q.t}</li>`; }).join('')}</ul>`; },
    bot(F, f, u, c, R) { if (u.id === 'hero' && this.open(F, f) && R() < 0.8) return { id: 'vow', rule: 0 }; const bad = q => f.rules.some(r => !r.free && this.RULES[r.i].bad(F, f, u, q)), own = G.skillsOf(F.S, u.id); if (!bad(c)) return null; for (const id of u.id === 'hero' ? ['focus', 'rush', 'cut', 'swing', 'attack', 'short', 'guard', 'praise'] : ['mendall', 'wall', 'tag', 'read', 'mend', 'beam', 'attack', 'guard']) { const q = { id, to: ['mend', 'mendall', 'wall', 'read'].includes(id) ? u : f }; if (id !== 'attack' && id !== 'guard' && (!own.includes(id) || u.mp < G.SKILLS[id].mp)) continue; if (!bad(q)) return q; } return null; },
  };
  void ever; void hits; void R;
})(globalThis.G = globalThis.G || {});
