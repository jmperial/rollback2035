/* Battle rules, with no picture: a side of two against machines that do exactly what their lines say, one line a turn.
   Every action returns the list of what happened; the battle scene plays it back, and the tests just count it. */
(function (G) {
  'use strict';
  const R = () => G.rand(), roll = () => 0.92 + R() * 0.16, ever = l => l.op === 'invest' || l.op === 'copy' || l.op === 'find';          // (lines that always run, and are no step of the program)
  // what a single boss does unlike all others (battle2.js): { init, round, grow, plan, act, mul, done, strike, fell, tag, now, card }, each of (F, f, …)
  G.Boss = {};
  // what has been learned from a fight that was lost (n of them): so much of every blow is left
  G.learned = n => Math.pow(0.86, Math.min(4, n));
  class Fight {
    constructor(S, ids, o) {
      this.S = S; this.o = o || {}; this.turn = 0; this.wall = 0; this.decoy = S.allies.includes('burger') ? 1 : 0;
      this.party = (this.o.solo ? ['hero'] : ['hero', 'pico']).map(id => { const st = G.statsOf(S, id); return { id, side: 0, n: id === 'hero' ? S.name : 'ピコ', hp: Math.max(0, Math.min(st.hp, S.hp[id])), max: st.hp, mp: Math.min(st.mp, S.mp[id]), mmax: st.mp, st, guard: 0, sleep: 0 }; });
      const seen = {}; this.foes = ids.map(id => { const d = G.FOES[id], many = ids.filter(x => x === id).length > 1; seen[id] = (seen[id] || 0) + 1; return { id, side: 1, d, n: d.n + (many ? ' ' + 'ＡＢＣ'[seen[id] - 1] : ''), hp: d.hp, max: d.hp, prog: d.prog, off: d.prog.map(() => false), pc: 0, charge: 1, guard: 0, stun: 0, out: null, heart: d.heart ? 2 : -1, known: false, gain: 1, back: 0, turns: 0, cop: null, spot: -1, B: G.Boss[id] || null }; });
      this.dodge = this.cheer = 0; for (const f of this.foes) { f.tag = 0; this.skip(f); if (f.d.copies) this.muster(f); if (f.B && f.B.init) f.B.init(this, f); }
      // (two of a kind do not move in step)
      this.foes.forEach((f, i) => { if (i && f.id === this.foes[0].id) f.pc = i % f.prog.length; });
    }
    // a line that always runs (the investment) is no step of the program: the pointer passes over it
    skip(f) { let n = 0; while (ever(f.prog[f.pc]) && n++ < 9) f.pc = (f.pc + 1) % f.prog.length; }
    // one who stands among copies of themself: the true one somewhere (spot), copies everywhere else (cop[place])
    muster(f) { const n = f.d.copies + 1; f.spot = Math.floor(R() * n); f.cop = Array.from({ length: n }, (_, i) => i !== f.spot); }
    many(f) { return f.cop ? f.cop.filter(Boolean).length : 0; }
    // two of them change places
    swap(f, a, b) { [f.cop[a], f.cop[b]] = [f.cop[b], f.cop[a]]; if (f.spot === a) f.spot = b; else if (f.spot === b) f.spot = a; }
    // a blow lands where it is aimed: on a copy, which bursts, or on the true one, and then all the copies are gone
    blow(u, to, p, o, c, all, ev) {
      if (to.B && to.B.blow) { const r = to.B.blow(this, to, u, p, o, c, ev); if (r !== undefined) return r; }
      if (this.many(to)) {
        if (all) { to.cop = to.cop.map(() => false); ev.push({ t: 'found', to, all: true }); p *= 0.5; }
        else { let k = c.place; if (k === undefined || k !== to.spot && !to.cop[k]) { const L = to.cop.map((x, i) => x || i === to.spot ? i : -1).filter(i => i >= 0); k = L[Math.floor(R() * L.length)]; } if (k !== to.spot) { to.cop[k] = false; ev.push({ t: 'pop', to, place: k }); return false; } to.cop = to.cop.map(() => false); ev.push({ t: 'found', to }); o = Object.assign({}, o, { mul: (o.mul || 1) * 1.25 }); }
      }
      ev.push(this.dmg(u, to, p, o)); this.fell(to, ev); return true;
    }
    // what an avatar makes of the last thing the hero did
    mimic(l) { const d = this.did, say = d && `${this.S.name}の「${d.n}」を まねた！`, o = (op, p) => ({ n: l.n, op, p: p || 0, say }); if (!d) return { n: l.n, op: 'idle', p: 0, say: 'こちらを、じっと見ている' }; const sk = G.SKILLS[d.id]; return d.id === 'attack' ? o('hit', 1.05) : d.id === 'guard' ? o('shell') : sk && sk.kind === 'hit' ? (sk.all ? o('all', 0.68) : o('hit', Math.min(1.55, sk.p))) : o('mend', 0.12); }
    // somebody comes to help while it is going on (in full health)
    join(id) { const S = this.S, st = G.statsOf(S, id), u = { id, side: 0, n: id === 'hero' ? S.name : 'ピコ', hp: st.hp, max: st.hp, mp: st.mp, mmax: st.mp, st, guard: 0, sleep: 0 }; this.party.push(u); return u; }
    alive(side) { return (side ? this.foes : this.party).filter(u => side ? !u.out : u.hp > 0); }
    over() { return !this.alive(0).length ? 'lose' : !this.alive(1).length ? 'win' : null; }
    dmg(from, to, p, o) {
      o = o || {}; if (!to.side && this.decoy && !o.kill) { this.decoy = 0; return { t: 'decoy', by: from, to }; } const a = o.mag ? from.st.mag : from.side ? from.d.atk * from.gain * (from.cop ? 0.8 + 0.08 * this.many(from) : 1) : from.st.atk, d = (to.side ? to.d.def : to.st.def) * (o.mag ? 0.35 : 1); let n = a * p * 17 / (17 + d) * roll(); if (o.good) n *= to.side ? 1.3 : 0.68; if (o.mul) n *= o.mul; if (to.side && to.B && to.B.mul) n *= to.B.mul(this, to, from, this.cmd || {}, o); if (from.side && from.B && from.B.force) n *= from.B.force(this, from, to, o); if (!from.side && this.cheer > 0) n *= 1.3; if (to.side && to.tag > 0) n *= 1.35; const crit = !from.side && !o.mag && R() < (this.S.allies.includes('purin') ? 0.15 : 0.06); if (crit) n *= 1.6;
      if (to.guard) n *= to.side ? 0.45 : 0.5; if (!to.side && this.wall > 0) n *= 0.62; if (!to.side && this.dodge) n *= 0.35; if (!to.side && this.o.lost) n *= G.learned(this.o.lost); if (o.kill === false) n = Math.min(n, to.hp - 1); n = Math.max(1, Math.round(n)); to.hp = Math.max(0, to.hp - n); return { t: 'dmg', by: from, to, n, crit, good: !!o.good, mag: !!o.mag };
    }
    fell(to, ev) { if (to.hp > 0) return; if (to.side) { if (to.B && to.B.fell && to.B.fell(this, to, ev)) return; if (this.o.spare && this.foes.length === 1) { to.hp = 1; return; } to.out = 'broken'; ev.push({ t: 'out', to, how: 'broken' }); } else { to.guard = to.sleep = 0; if (this.S.allies.includes('saltman') && !this.returned) { this.returned = 1; to.hp = Math.round(to.max * 0.4); ev.push({ t: 'return', to, n: to.hp }); return; } ev.push({ t: 'down', to }); } }
    // strike a line out of a machine's program
    strike(f, i, by) {
      const ev = []; if (!f.prog[i] || f.off[i] || f.out) return ev; if (f.lock && f.lock.includes(i)) return [{ t: 'locked', to: f, line: i }]; if (!f.away) f.cutNow = 1; if (f.B && f.B.strike) { const r = f.B.strike(this, f, i, by); if (r) return r; } f.off[i] = true; ev.push({ t: 'erase', to: f, line: i, by });
      if (f.prog[i].op === 'invest') { const was = f.gain; f.gain = 1; f.back = 3; ev.push({ t: 'cut', to: f, was }); return ev; }
      if (f.prog[i].op === 'copy') { f.back = 3; ev.push({ t: 'nocopy', to: f }); return ev; }
      if (f.prog[i].op === 'find') { f.back = 3; if (f.B && f.B.blind) f.B.blind(this, f); ev.push({ t: 'nofind', to: f }); return ev; }
      if (f.heart === i) { const n = Math.round(f.max * 0.13); f.hp = Math.max(1, f.hp - n); f.stun = 1; f.charge = 1; ev.push({ t: 'heart', to: f, n }); }
      if (!f.d.boss && f.off.every(Boolean)) { f.out = 'stopped'; this.S.stops++; ev.push({ t: 'out', to: f, how: 'stopped' }); } return ev;
    }
    // cmd: { id: 'attack' | 'guard' | 'flee' | skill | item, to: unit, line, good }
    act(u, c) {
      const ev = [], S = this.S; u.guard = 0; this.cmd = c; if (u.id === 'hero' && !u.sleep && c.id !== 'flee') this.did = { id: c.id, n: c.id === 'attack' ? 'こうげき' : c.id === 'guard' ? 'まもる' : (G.SKILLS[c.id] || G.ITEMS[c.id] || {}).n }; if (u.sleep > 0) { u.sleep--; ev.push({ t: 'asleep', to: u }); return ev; } const all = this.alive(1), sk = G.SKILLS[c.id], it = G.ITEMS[c.id];
      if (c.id === 'attack') { const to = c.to && !c.to.out ? c.to : all[0]; ev.push({ t: 'move', by: u, to, kind: 'attack' }); this.blow(u, to, 1, { good: c.good, mul: c.mul }, c, false, ev); u.mp = Math.min(u.mmax, u.mp + 1); }
      else if (c.id === 'guard') { u.guard = 1; const m = Math.min(u.mmax - u.mp, 2 + Math.floor(u.mmax * 0.08)); u.mp += m; ev.push({ t: 'guard', to: u, mp: m }); }
      else if (c.id === 'flee') { const ok = !this.o.noflee && R() < 0.75; ev.push({ t: 'flee', ok }); if (ok) this.fled = true; }
      else if (sk) {
        if (u.mp < sk.mp) return [{ t: 'nomp', to: u }]; u.mp -= sk.mp; ev.push({ t: 'move', by: u, to: c.to, kind: c.id, sk });
        if (sk.kind === 'hit' || sk.kind === 'mag') { const ts = sk.all ? all : [c.to && !c.to.out ? c.to : all[0]]; if (sk.cut) for (const to of ts) { if (to.guard || to.charge > 1) ev.push({ t: 'loose', to }); to.guard = 0; to.charge = 1; } for (const to of ts) for (let k = 0; k < (sk.hits || 1) && !to.out && (k === 0 || !to.away); k++) { const hit = this.blow(u, to, sk.p, { mag: sk.kind === 'mag', good: c.good, mul: c.mul }, c, sk.all, ev); if (sk.skip && hit && !to.out && !to.away) { to.charge = 1; const from = to.pc; to.pc = (to.pc + 1) % to.prog.length; this.skip(to); ev.push({ t: 'skip', to, from }); } } }
        else if (sk.kind === 'heal') { for (const to of sk.all ? this.alive(0) : [c.to && c.to.hp > 0 ? c.to : u]) { const n = Math.min(to.max - to.hp, Math.round((sk.base + u.st.mag * sk.p) * roll())); to.hp += n; to.sleep = 0; ev.push({ t: 'heal', to, n }); } }
        else if (sk.kind === 'erase') ev.push(...this.strike(c.to && !c.to.out ? c.to : all[0], c.line || 0, u)); else if (sk.kind === 'wall') { this.wall = 3; ev.push({ t: 'wall' }); } else if (sk.kind === 'read') { this.dodge = 1; ev.push({ t: 'read', by: u }); }
        else if (sk.kind === 'tag') { const to = c.to && !c.to.out ? c.to : all[0]; to.tag = 3; ev.push({ t: 'tagged', to }); } else if (sk.kind === 'praise') { this.cheer = 3; ev.push({ t: 'cheer', by: u }); }
        else if (sk.kind === 'dim') { ev.push({ t: 'dim', by: u }); for (const to of all) { to.charge = 1; if (to.B && to.B.dim) to.B.dim(this, to, ev); else if (R() < (to.d.boss ? 0.4 : 0.75)) { to.stun = 1; ev.push({ t: 'dazed', to }); } else ev.push({ t: 'undazed', to }); } }
      } else if (it) { if (!G.useUp(S, c.id)) return [{ t: 'none' }]; ev.push({ t: 'item', by: u, to: c.to, it }); if (it.erase) ev.push(...this.strike(c.to && !c.to.out ? c.to : all[0], c.line || 0, u)); else for (const to of it.all ? this.party : [c.to || u]) { if (it.up && to.hp <= 0) { to.hp = Math.round(to.max * it.up); ev.push({ t: 'rise', to, n: to.hp }); } if (it.hp && to.hp > 0) { const n = Math.min(to.max - to.hp, it.hp); to.hp += n; to.sleep = 0; ev.push({ t: 'heal', to, n }); } if (it.mp && to.hp > 0) { const n = Math.min(to.mmax - to.mp, it.mp); to.mp += n; ev.push({ t: 'mp', to, n }); } } }
      else if (c.id === 'vow') { const f = this.foes.find(q => !q.out && q.B && q.B.vow); if (f) f.B.vow(this, f, u, ev, c); }
      for (const f of this.foes) if (!f.out && f.B && f.B.saw) ev.push(...(f.B.saw(this, f, u, c, ev) || [])); return ev;
    }
    // before the hero chooses, OMNIA writes down what will be chosen (mind.js); once it is chosen, it is held against that. Read: a weaker blow. Not foreseen: a stronger one, and some MP
    can(u) { const S = this.S, L = ['attack', 'guard']; for (const k of G.skillsOf(S, u.id)) if (u.mp >= G.SKILLS[k].mp) L.push(k); if (Object.keys(S.inv).some(k => G.ITEMS[k])) L.push('item'); if (!this.o.noflee) L.push('flee'); if (u.id === 'hero' && this.vows()) L.push('vow'); return L; }
    // is there something that can be read out to one of them? (the last two)
    vows() { return this.foes.find(f => !f.out && f.B && f.B.vow && f.B.open(this, f)) || null; }
    foresee(u) { this.sit = G.Mind.sit(this, u); this.guess = G.Mind.guess(this.S, this.can(u), this.sit); return this.guess; }
    held(u, c) { const k = G.Mind.kind(c.id); let r = null; if (this.mind && this.guess && k !== 'flee') { r = G.Mind.judge(this.S, this.guess, k); c.mul = r.mul; if (!r.hit) u.mp = Math.min(u.mmax, u.mp + 2); } if (this.guess) G.Mind.learn(this.S, k, this.sit); this.guess = null; return r; }
    // a machine's turn: it runs the line it has come to. (plan(f) tells which, so that the picture can prepare)
    plan(f) { if (f.B && f.B.plan && !(f.stun > 0)) { const p = f.B.plan(this, f); if (p) return p; } const bossErased = f.off.filter((x, i) => x && !ever(f.prog[i])).length; if (f.stun > 0) return { what: 'stun' }; if (f.d.rewrite && (bossErased >= f.d.rewrite || f.d.copies && f.prog !== f.d.prog2 && f.hp < f.max * 0.55)) return { what: 'rewrite' }; const l = f.prog[f.pc]; return { what: 'line', i: f.pc, off: f.off[f.pc], line: l.op === 'mimic' ? this.mimic(l) : l }; }
    // at the head of its turn: money comes in, and its strength doubles (unless the line has been struck out; three turns later there is a new one)
    grow(f) {
      if (f.B && f.B.grow) return f.B.grow(this, f);
      if (f.d.copies) { const i = f.prog.findIndex(l => l.op === 'copy'), first = !f.turns++; if (f.stun > 0) return []; const ev = []; if (f.back > 0) { if (--f.back > 0) return []; f.off[i] = false; ev.push({ t: 'again', to: f, line: i }); } if (first || this.many(f) >= f.d.copies) return ev; this.muster(f); ev.push({ t: 'copy', to: f, line: i }); return ev; }
      const i = f.prog.findIndex(l => l.op === 'invest'), first = !f.turns++; if (i < 0 || f.stun > 0) return []; if (f.back > 0) { if (--f.back > 0) return []; f.off[i] = false; return [{ t: 'refund', to: f, line: i }]; } if (first) return []; f.gain *= 2; return [{ t: 'invest', to: f, line: i, n: f.gain }];
    }
    foeAct(f, good, deep) {
      const ev = [], p = this.plan(f); if (!deep) f.guard = 0;
      if (p.what === 'stun') { f.stun--; ev.push({ t: 'stun', to: f }); return ev; }
      if (p.what === 'own') return f.B.act(this, f, good);
      if (p.what === 'rewrite') { if (f.B && f.B.rewrite) f.B.rewrite(this, f); if (f.d.prog2 && f.hp < f.max * 0.55) f.prog = f.d.prog2; const cut = f.back > 0; f.off = f.prog.map(l => cut && ever(l)); f.pc = 0; this.skip(f); f.charge = 1; if (f.d.heart) { const c = f.prog.map((_, i) => i).filter(i => i !== f.heart && f.prog[i].op !== 'mend' && !ever(f.prog[i])); f.heart = c[Math.floor(R() * c.length)]; f.known = false; } ev.push({ t: 'rewrite', to: f }); return ev; }
      const l = p.line, i = p.i; f.pc = (f.pc + 1) % f.prog.length; this.skip(f); if (p.off) { ev.push({ t: 'blank', to: f, line: i }); return ev; }
      return this.exec(f, l, i, good, deep, ev);
    }
    // one line, carried out
    exec(f, l, i, good, deep, ev) {
      ev.push({ t: 'line', by: f, line: i, l }); const P = this.alive(0); if (!P.length) return ev; const pick = () => { const q = f.tgt; f.tgt = null; if (q && q.hp > 0) return q; const w = P.map(u => u.id === 'hero' ? 1.25 : 1), s = w.reduce((a, b) => a + b, 0); let r = R() * s; for (let k = 0; k < P.length; k++) if ((r -= w[k]) < 0) return P[k]; return P[0]; };
      if (l.op === 'hit') { const to = pick(); ev.push(this.dmg(f, to, l.p * f.charge, { good })); f.charge = 1; if (to.sleep && to.hp > 0) { to.sleep = 0; ev.push({ t: 'wake', to }); } this.fell(to, ev); }
      else if (l.op === 'all') { for (const to of P) { ev.push(this.dmg(f, to, l.p * f.charge, { good })); this.fell(to, ev); } f.charge = 1; }
      else if (l.op === 'charge') { f.charge = l.p; ev.push({ t: 'charge', to: f }); } else if (l.op === 'shell') { f.guard = 1; ev.push({ t: 'shell', to: f }); }
      else if (l.op === 'mend') { const n = Math.min(f.max - f.hp, Math.round(f.max * l.p)); f.hp += n; ev.push({ t: 'heal', to: f, n }); } else if (l.op === 'sleep') { const to = pick(); if (to.guard || good || R() > l.p) ev.push({ t: 'resist', to }); else { to.sleep = 1; ev.push({ t: 'sleep', to }); } }
      else if (f.B && f.B.op && f.B.op[l.op]) f.B.op[l.op](this, f, l, i, good, ev);
      else if (l.op === 'loop' && !deep) { f.pc = 0; this.skip(f); ev.push(...this.foeAct(f, good, true)); } else ev.push({ t: 'idle', to: f });
      return ev;
    }
    // whom it will turn to (chosen beforehand, so that the picture can show it coming)
    aim(f) { const P = this.alive(0); f.tgt = null; if (!P.length) return null; if (f.B && f.B.aim) { const t = f.B.aim(this, f); if (t && t.hp > 0) return (f.tgt = t); } f.tgt = P.length > 1 && R() < 0.45 ? P[1] : P[0]; return f.tgt; }
    endRound() { this.turn++; this.dodge = 0; if (this.wall > 0) this.wall--; if (this.cheer > 0) this.cheer--; for (const f of this.foes) { if (f.tag > 0) f.tag--; f.cuts = f.cutNow ? (f.cuts || 0) + 1 : 0; f.cutNow = 0; } }
    // from 1998 on this habit is read as well: whoever strikes out lines two turns running finds, in the third, that the line about to run is held fast (and one that was struck out already is put back). From 2023 on once is enough
    hold(f) { f.lock = null; if (f.out || f.away || !(f.d.boss >= 5) || !(f.cuts >= (f.d.boss >= 7 ? 1 : 2)) || f.stun > 0 || this.plan(f).what === 'rewrite') return []; const L = f.B && f.B.soon ? f.B.soon(this, f) : f.B && f.B.now ? f.B.now(this, f) : [f.pc], gone = L.filter(i => f.off[i]); if (gone.some(i => f.prog[i].op === 'find' || ever(f.prog[i]))) return []; gone.forEach(i => { f.off[i] = false; }); f.lock = L; f.cuts = 0; return [{ t: 'lock', to: f, L, back: gone.length }]; }
    // at the head of a round, before anybody is asked
    round() { const ev = []; if (!this.opened) { this.opened = 1; if (this.S.allies.includes('fry') && !this.o.plain) { ev.push({ t: 'volley' }); for (const f of this.foes) { if (f.out) continue; const n = Math.max(1, Math.min(f.hp - 1, Math.round(f.max * (f.d.boss ? 0.035 : 0.13)))); f.hp -= n; ev.push({ t: 'dmg', by: this.party[0], to: f, n, mag: true }); } } } for (const f of this.foes) ev.push(...this.hold(f)); for (const f of this.foes) if (!f.out && f.B && f.B.round) ev.push(...(f.B.round(this, f) || [])); return ev; }
    // what is won; the party's health goes back to the journey
    settle(res) { const S = this.S; for (const u of this.party) { S.hp[u.id] = Math.max(1, Math.round(u.hp)); S.mp[u.id] = Math.round(u.mp); } S.battles++; if (res !== 'win') return null; let xp = 0, g = 0, stopped = 0; for (const f of this.foes) { const k = f.out === 'stopped' ? 1.4 : 1; xp += f.d.xp * k; g += f.d.g * k; if (f.out === 'stopped') stopped++; } xp = Math.round(xp); const bonus = S.allies.includes('son') ? 1.2 : 1; g = Math.round(g * bonus); const lv0 = S.lv, up = G.gainXp(S, xp); S.gold += g; const learned = up ? Object.keys(G.SKILLS).filter(k => G.SKILLS[k].lv > lv0 && G.SKILLS[k].lv <= S.lv) : []; return { xp, g, up, learned, stopped, of: this.foes.length }; }
  }
  G.Fight = Fight;
  // a sensible player, for the tests and for the automatic play-through
  G.autoCmd = function (F, u) { return free(F, u, choose(F, u)); };
  const choose = function (F, u) { const f = F.foes[0]; let c = autoCmd(F, u); for (const q of F.foes) if (!q.out && q.B && q.B.bot && !G.lazyBot) c = q.B.bot(F, q, u, c, R) || c; if (c.to && c.to.side && F.many(c.to)) { const t = c.to, L = t.cop.map((x, i) => x ? i : -1).filter(i => i >= 0); c.place = R() < (G.lazyBot ? 0.4 : G.eyes === undefined ? 0.62 : G.eyes) ? t.spot : L[Math.floor(R() * L.length)]; } if (u.id === 'pico' && f && f.d.copies && !f.out && !G.lazyBot && !['mend', 'mendall', 'salts', 'gel', 'pie', 'toffee'].includes(c.id) && u.mp >= 4 && F.turn % 4 === 1 && !f.back) { const i = f.prog.findIndex(l => l.op === 'copy'); if (i >= 0 && !f.off[i]) return { id: 'erase', to: f, line: i }; } return c; };
  const free = (F, u, c) => (c && (c.id === 'erase' || c.id === 'rubber') && c.to && c.to.lock && c.to.lock.includes(c.line) ? (F.wall > 0 || u.mp < 6 || !G.skillsOf(F.S, u.id).includes('wall') ? { id: 'guard' } : { id: 'wall' }) : c);
  const autoCmd = function (F, u) {
    const S = F.S, foes = F.alive(1), P = F.party, lazy = G.lazyBot, low = P.filter(p => p.hp > 0 && p.hp < p.max * (lazy ? 0.24 : 0.42)), dead = P.find(p => p.hp <= 0), weak = foes.slice().sort((a, b) => a.hp - b.hp)[0], has = k => S.inv[k] > 0;
    if (dead && has('salts')) return { id: 'salts', to: dead };
    if (lazy && !low.length && !dead) { const sk = G.skillsOf(S, u.id).filter(k => G.SKILLS[k].mp <= u.mp && ['hit', 'mag', 'erase'].includes(G.SKILLS[k].kind)); return sk.length && R() < 0.45 ? { id: sk[Math.floor(R() * sk.length)], to: foes[Math.floor(R() * foes.length)], line: Math.floor(R() * foes[0].prog.length) } : { id: 'attack', to: foes[Math.floor(R() * foes.length)] }; }
    if (u.id === 'pico') { const rich = foes.find(f => f.gain >= 8 && !f.back); if (rich && (u.mp >= 4 || has('rubber'))) return { id: u.mp >= 4 ? 'erase' : 'rubber', to: rich, line: rich.prog.findIndex(l => l.op === 'invest') }; if (low.length > 1 && G.skillsOf(S, 'pico').includes('mendall') && u.mp >= 9) return { id: 'mendall' }; if (low.length && u.mp >= 4) return { id: 'mend', to: low[0] }; for (const k of ['sour', 'taco', 'burrito', 'dog', 'bun']) if (low.length && has(k)) return { id: k, to: low[0] }; if (low.length && has('toffee')) return { id: 'toffee', to: low[0] }; if (low.length && has('pie')) return { id: 'pie', to: low[0] }; if (low.length && has('gel')) return { id: 'gel', to: low[0] }; for (const k of ['matcha', 'brew', 'lemon']) if (u.mp < 9 && has(k)) return { id: k, to: u }; if (u.mp < 6 && has('soda')) return { id: 'soda', to: u }; if (u.mp < 5 && has('mint')) return { id: 'mint', to: u }; if (u.mp < 5 && has('tea')) return { id: 'tea', to: u }; if (u.mp < 5 && has('cell')) return { id: 'cell', to: u }; const boss = foes.find(f => f.d.boss); if (boss) { const iv = boss.prog.findIndex(l => l.op === 'invest'); if (iv >= 0 && !boss.off[iv] && boss.gain >= 4 && (u.mp >= 4 || has('rubber'))) return { id: u.mp >= 4 ? 'erase' : 'rubber', to: boss, line: iv }; if (boss.known && boss.heart >= 0 && !boss.off[boss.heart] && u.mp >= 4) return { id: 'erase', to: boss, line: boss.heart }; { const w = boss.B && boss.B.now ? boss.B.now(F, boss).filter(i => !boss.off[i] && ['hit', 'all'].includes(boss.prog[i].op)) : []; if (w.length >= 3 && G.skillsOf(S, 'pico').includes('read') && u.mp >= 7 && R() < 0.6) return { id: 'read' }; if (w.length >= 2 && u.mp >= 4 && boss.off.filter(Boolean).length < boss.d.rewrite && !(boss.off.filter(Boolean).length === boss.d.rewrite - 1 && boss.core < 3)) return { id: 'erase', to: boss, line: w[0] }; } if (G.skillsOf(S, 'pico').includes('wall') && F.wall <= 0 && u.mp > 14) return { id: 'wall' }; const n = boss.pc, op = boss.prog[n].op; if (!boss.off[n] && (op === 'all' || op === 'hit') && boss.charge > 1 && u.mp >= 8) return { id: 'erase', to: boss, line: n }; } else { const f = foes.find(q => q.off.filter(x => !x).length === 1); if (f && u.mp >= 4 && f.hp > 14) return { id: 'erase', to: f, line: f.off.indexOf(false) }; } if (u.mp >= 7) return { id: 'beam', to: weak }; return R() < 0.5 && u.mp < 6 ? { id: 'guard' } : { id: 'attack', to: weak }; }
    for (const k of ['sour', 'taco', 'burrito', 'dog', 'bun']) if (low.includes(u) && has(k) && R() < 0.5) return { id: k, to: u }; for (const k of ['matcha', 'brew', 'lemon']) if (u.mp < 10 && has(k)) return { id: k, to: u }; if (low.includes(u) && has('toffee') && R() < 0.5) return { id: 'toffee', to: u }; if (low.includes(u) && has('pie') && R() < 0.5) return { id: 'pie', to: u }; if (low.includes(u) && has('gel') && R() < 0.5) return { id: 'gel', to: u }; const boss = foes[0].d.boss; if (foes.length > 1 && G.skillsOf(S, 'hero').includes('sweep') && u.mp >= 6) return { id: 'sweep' }; if (boss && foes[0].charge > 1 && G.skillsOf(S, 'hero').includes('short') && u.mp >= 4 && R() < 0.6) return { id: 'short', to: weak }; { const own = G.skillsOf(S, 'hero'); if (boss && own.includes('praise') && u.mp >= 30 && !F.cheer && R() < 0.5) return { id: 'praise' }; if (own.includes('focus') && u.mp >= 14 && weak.hp > u.st.atk * 2 && R() < 0.5) return { id: 'focus', to: weak }; if (own.includes('cut') && u.mp >= 10 && weak.hp > u.st.atk * 1.6 && (weak.guard || weak.charge > 1 || R() < 0.4)) return { id: 'cut', to: weak }; } if (u.mp >= 8 && weak.hp > u.st.atk * 1.4 && G.skillsOf(S, 'hero').includes('rush') && R() < 0.75) return { id: 'rush', to: weak }; if (u.mp >= 3 && weak.hp > u.st.atk) return { id: 'swing', to: weak }; return { id: 'attack', to: weak };
  };
  G.simFight = function (S, ids, o) { const F = new Fight(S, ids, o); F.mind = o && o.mind; let n = 0; while (!F.over() && n++ < 80) { F.round(); for (const u of F.party) { if (u.hp <= 0 || F.over()) continue; if (u.id === 'hero') F.foresee(u); const c = Object.assign(G.autoCmd(F, u), { good: R() < ((o && o.skill) || 0) }); if (u.id === 'hero' && !u.sleep) F.held(u, c); F.act(u, c); } for (const f of F.foes) { if (f.out || F.over()) continue; if (f.d.heart && f.hp < f.max * 0.5) f.known = true; F.grow(f); F.foeAct(f, R() < ((o && o.skill) || 0)); } F.endRound(); } const res = F.over() || 'lose'; return { res, rounds: n, F, gain: F.settle(res) }; };
})(globalThis.G = globalThis.G || {});
