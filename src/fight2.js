/* The single bosses as they are seen: what battle2.js decides is played here, with the tools of fight.js (B.api). */
(function (G) {
  'use strict';
  const T = THREE, R = G.Gfx, UI = G.UI, B = G.Battle, Show = G.Show, H = Math.hypot, E = G.EASE, TAU = Math.PI * 2;
  const flash = li => { if (!li) return; li.classList.remove('run'); void li.offsetWidth; li.classList.add('run'); };

  // ================================================================ Jensen Fry: several lines at once
  // little pawns that run out together, one for each line that strikes, and are gone when they have struck
  const squad = (f, a, n) => { const L = f.squad || (f.squad = []); while (L.length < n) { const m = a.made(G.Foes.make('pawn')); m.root.scale.setScalar(0.62); m.root.visible = false; a.st.scene.add(m.root); L.push(m); } return L; };
  Show.foe.fry = {
    async machine(f, a) {
      const F = a.F, p = F.plan(f); if (p.what !== 'own') return false; const L = p.many, live = L.filter(i => !f.off[i]), names = live.map(i => f.prog[i].n), P = F.alive(0), fig = f.fig, hot = live.filter(i => ['hit', 'all'].includes(f.prog[i].op)); fig.cores && fig.cores(f.core);
      const lis = [...f.pr.children]; for (const i of L) flash(lis[i]); a.sfx('line'); a.say(live.length ? `${f.n}：${live.length > 1 ? live.length + '行、いっせいに！' : names[0]}` : `${f.n}：……動く 行が、ない！`, live.length > 1 ? names.join('　＋　') : live.length ? f.prog[live[0]].say || '' : '消した行は、板が 休んでいる'); L.forEach((i, k) => { if (!f.off[i]) G.sleep(k * 80).then(() => fig.fire && fig.fire(k)); }); if (!live.length) { a.sfx('blank'); await a.wait(800); F.foeAct(f, false); a.sync(); return; }
      let good = false; if (hot.length) {
        a.aimCam(); fig.set('cast'); a.sfx('charge'); const Q = squad(f, a, hot.length), s = a.posOf(f), [fx, fz] = a.fX(), [rx, rz] = a.rX(), goal = hot.map((i, k) => P[k % P.length]), rg = a.ring(P[0]); await a.wait(260 * (G.speed || 1)); fig.set('strike');
        // all of them, in the same moment
        const from = hot.map((_, k) => { const u = (k - (hot.length - 1) / 2) * 0.85; return [s.x + rx * u - fx * 0.5, s.z + rz * u - fz * 0.5]; }), run = a.tween(G.FAST ? 0 : 560 * (G.speed || 1), k => { hot.forEach((i, j) => { const m = Q[j], q = a.posOf(goal[j]), x0 = from[j][0], z0 = from[j][1], d = H(q.x - x0, q.z - z0), e = Math.max(0, d - 0.6) / d, o = (j - (hot.length - 1) / 2) * 0.22, x = x0 + (q.x + rx * o - x0) * e * k, z = z0 + (q.z + rz * o - z0) * e * k; m.root.visible = true; m.root.position.set(x, a.st.ground(x, z) + Math.abs(Math.sin(k * Math.PI * 3)) * 0.16, z); m.root.rotation.y = Math.atan2(q.x - x0, q.z - z0); m.speed = 0; m.update(1 / 60); }); }, E.in);
        good = await rg; await run; if (good) for (const t of P) t.fig.set('guard'); a.sfx('slam'); for (let j = 0; j < hot.length; j++) { const q = Q[j].root.position; a.fx.sparks(q.x, q.y + 0.5, q.z, '#ffd685', 16, { v: 3, up: 1, s: 0.11 }); a.fx.ring(q.x, a.gy + 0.05, q.z, '#ffd685', 1.2, 420); } G.Cam.shake(0.4 + hot.length * 0.25);
      } else { fig.set('cast'); await a.wait(420); }
      const ev = F.foeAct(f, good); if (good && hot.length) { const m = a.mid(P[0]); UI.pop3(m[0], m[1] + 0.95, m[2], 'ふせいだ！', 'gd'); } await a.play(ev.filter(e => e.t !== 'line' && e.t !== 'idleCore' && e.t !== 'idle')); if (f.squad) { const Q = f.squad.filter(m => m.root.visible); a.tween(260, k => Q.forEach(m => m.root.scale.setScalar(0.62 * (1 - k)))).then(() => Q.forEach(m => { m.root.visible = false; m.root.scale.setScalar(0.62); })); } if (!f.out) a.rest(f); for (const t of F.party) if (t.hp > 0 && !t.guard) a.rest(t); a.aimCam(); a.sync();
    },
  };
  // one more board
  Show.ev.core = async (e, a) => { const f = e.to, m = a.mid(f), n = e.n; if (f.fig.cores) f.fig.cores(n); a.sfx('ready'); const p = f.fig.paneAt ? f.fig.paneAt(n - 1) : { x: m[0], y: m[1] + 0.8, z: m[2] }; a.fx.flash(p.x, p.y, p.z, '#8dffa8', 30, 380); a.fx.sparks(p.x, p.y, p.z, '#8dffa8', 30, { v: 1.6, g: -0.4, life: 0.9, s: 0.11, r: 0.4 }); a.say(`板が ${n}枚に なった！`, `いちどに ${n}行ずつ 動く`); a.sync(); await a.wait(760); await a.tell('core', f); };
  Show.ev.idleCore = async () => { };
  // his board, lent: at the beginning of every fight
  Show.ev.volley = async (e, a) => { a.say('フライの 板：いっせいに！', '敵ぜんぶへ'); a.sfx('charge'); const h = a.mid(a.F.party[0]); for (let i = 0; i < 4; i++) { const s = { x: h[0] + (i % 2 ? 0.5 : -0.5), y: h[1] + 1.1 + (i > 1 ? 0.5 : 0), z: h[2] }; a.fx.flash(s.x, s.y, s.z, '#8dffa8', 12, 300); for (const f of a.F.alive(1)) { const m = a.mid(f); a.fx.beam(s, { x: m[0], y: m[1], z: m[2] }, '#8dffa8', 360, 0.18); } } a.sfx('beam'); await a.wait(260); };
  void T; void R; void TAU; void B;
})(globalThis.G = globalThis.G || {});
