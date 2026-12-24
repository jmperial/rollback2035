/* The last six as they are seen: one who looks up where it hurts, one with eight eyes, one who comes back, a recording that runs faster and faster,
   one who takes everything back, and one who means nothing but well. What they do is decided in battle2.js; here it is only shown, with the tools of fight.js (B.api). */
(function (G) {
  'use strict';
  const R = G.Gfx, UI = G.UI, Show = G.Show, H = Math.hypot, E = G.EASE, $ = UI.$, esc = UI.esc, sp = () => G.speed || 1;
  const flash = li => { if (!li) return; li.classList.remove('run'); void li.offsetWidth; li.classList.add('run'); }, row = (f, i) => f.pr && f.pr.children[i];
  // something written over the picture for a moment
  const over = (cls, html, ms) => { if (G.FAST) return { off() { } }; const d = UI.el('div', 'ov ' + cls, html); $('bt').appendChild(d); void d.offsetWidth; d.classList.add('on'); const off = () => { d.classList.remove('on'); setTimeout(() => d.remove(), 320); }; if (ms) setTimeout(off, ms); return { d, off }; };
  const rings = (a, u, col, r, n) => { const p = a.posOf(u); for (let i = 0; i < (n || 2); i++) G.sleep(i * 150).then(() => a.fx.ring(p.x, p.y + 0.06, p.z, col, r, 620)); };
  // after a turn of one's own making: everyone stands as they stood
  const settle = (f, a) => { const F = a.F; if (!f.out && f.fig.root.visible) a.rest(f); for (const t of F.party) if (t.hp > 0 && !t.guard) a.rest(t); a.aimCam(); a.sync(); };

  // ================================================================ what the skills of the later cities look like
  Show.ev.tagged = async (e, a) => { const m = a.mid(e.to); a.sfx('spot'); a.fx.ring(m[0], m[1], m[2], '#ffd040', 1.15, 620, true); G.sleep(140).then(() => a.fx.ring(m[0], m[1], m[2], '#ff7a3a', 0.72, 620, true)); a.say('弱点に、しるしを つけた！', '3ターンのあいだ、その敵への 威力が 1.35倍'); a.number(e.to, 'しるし', 'cy'); a.sync(); await a.wait(760); };
  Show.ev.cheer = async (e, a) => { const P = a.F.alive(0), h = a.F.party[0]; a.say(P.length > 1 ? `${h.n}「いいよ、ピコ！　その 調子！」` : `${h.n}「……だいじょうぶ。わたしなら、できる。」`, '3ターンのあいだ、威力が 1.3倍'); h.fig.set('cheer').mood('happy'); a.sfx('good'); for (const u of P) { const m = a.mid(u); a.fx.sparks(m[0], m[1], m[2], '#ffd040', 34, { v: 1.3, up: 1.8, g: 0.6, life: 1.1, s: 0.13, r: 0.4 }); if (u.id === 'pico') u.fig.mood('happy'); a.number(u, '威力 ×1.3', 'gd'); } a.sync(); await a.wait(980); for (const u of P) a.rest(u); };
  Show.ev.dim = async (e, a) => { const m = a.mid(e.by); a.sfx('beam'); a.fx.flash(m[0], m[1] + 0.6, m[2], '#ffffff', 150, 620); a.fx.hit(m[0], m[1] + 0.3, m[2], '#ffffff', 6); if (!G.FAST) { R.ab = 0; await a.tween(320, k => { R.ab = 1.3 * Math.sin(k * Math.PI); }); R.ab = 0; } await a.wait(160); };
  Show.ev.dazed = async (e, a) => { a.number(e.to, '目が くらんだ', 'cy'); a.say(`${e.to.n}は、目が くらんだ！`, 'つぎの ターン、動けない'); a.sync(); await a.wait(620); };
  // the habit of striking out has been read: the line about to run is held fast for this turn
  Show.ev.lock = async (e, a) => {
    const f = e.to, J = G.state.flags, late = f.d.boss >= 7; a.sfx('slot'); a.sync(); for (const i of e.L) flash(row(f, i)); a.say(f.B && f.B.lock || 'オムニアに、読まれた！', e.back ? '消した 行が、もどされた。このターンは、消せない' : 'つぎの 行は、このターン 消せない'); a.F.locked = (a.F.locked || 0) + 1; await a.wait(a.F.locked > 2 ? 760 : 1250); if (G.FAST) return;
    const p = a.F.party.find(u => u.id === 'pico' && u.hp > 0); if (!late && !J.lock1 && p) { J.lock1 = 1; await UI.say([['pico', '……あっ！　「デバッグ」するのを、読まれてる！'], ['pico', '2回 つづけて 消すと、3回めは 守られちゃう。……この ターンは、べつの 手で いこう！']]); UI.hush(); } else if (late && !J.lock2 && !(f.B && f.B.lock)) { J.lock2 = 1; await UI.say([['＠', '（……もう、1回 消した だけで 読まれるように なってる。）'], ['＠', '（消せない ターンは、守りを かためて、しのがなくちゃ。）']]); UI.hush(); }
  };
  Show.ev.locked = async (e, a) => { a.sfx('ng'); flash(row(e.to, e.line)); a.number(e.to, 'まもられている', 'cy'); await a.wait(420); };
  Show.ev.undazed = async (e, a) => { a.number(e.to, 'ためた 力が、消えた', 'cy'); a.sync(); await a.wait(480); };
  Show.ev.loose = async (e, a) => { a.sfx('erase'); a.number(e.to, '守りと ためを 切った', 'cy'); a.sync(); await a.wait(320); };
  Show.ev.return = async (e, a) => { const u = e.to, m = a.mid(u); a.sync(); a.sfx('warp'); a.say(`${u.n}は、もどって きた！`, 'ソルトマンが かして くれた「もどる 手順」'); a.fx.ring(m[0], a.posOf(u).y + 0.06, m[2], '#ffd685', 1.8, 900); a.fx.sparks(m[0], m[1], m[2], '#ffd685', 40, { v: 1, up: 2, g: -1, life: 1.2, r: 0.4 }); a.number(u, '+' + e.n, 'heal'); a.rest(u); a.sync(); await a.wait(980); };

  // ================================================================ Sergey Purin: a search, and what came out on top. Whom it names is ringed before anybody moves
  Show.ev.rank = async (e, a) => {
    const f = e.to, r = f.rank[0]; flash(row(f, e.line)); a.sync(); a.sfx('scan'); if (!r) return; const o = over('srch', `<span>${esc(r.u.n)}　弱点</span>`, 900), first = !f.sought; f.sought = 1; await a.wait(first ? 760 : 520); a.say(`${f.n}：弱点を 検索`, `1位　${r.n}`); rings(a, r.u, '#ffd040', 0.95, 3); a.sfx('eye'); a.number(r.u, '1位 ' + r.n.replace(/^.*の /, ''), 'word'); await a.wait(first ? 900 : 520); void o;
  };
  Show.ev.nofind = async (e, a) => { a.say('検索が、できなく なった！', '3ターンのあいだ、弱点は みつからない'); a.number(e.to, '0件', 'cy'); a.sync(); await a.wait(820); };

  // ================================================================ Noam Sherbet: eight eyes. In the theatre they are eight lights, and where they lie one can see who stands out
  const COL = { hero: '#ffd9a0', pico: '#ffb48a' };
  const lights = (a, f) => { const S = a.st.spots, F = a.F; if (!S || f.out) return; const q = f.lost ? [] : f.B.deal(F, f), who = []; for (const s of q) for (let k = 0; k < s.n; k++) who.push(s.u); S.forEach((s, i) => { const u = who[i]; if (u) { const p = a.posOf(u), w = i * 2.4; s.to(p.x + Math.sin(w) * 0.22, p.z + Math.cos(w) * 0.22, 1, COL[u.id]); } else { const w = i / S.length * 6.283, p = a.posOf(f); s.to(p.x + Math.sin(w + G.time) * 3.4, p.z + Math.cos(w + G.time) * 2.4, 0.55, '#bfe6ff'); } }); };
  Show.ev.gaze = async (e, a) => { a.sync(); lights(a, e.to); };
  Show.ev.narrow = async (e, a) => { const f = e.to, q = f.B.share(a.F, f).sort((x, y) => y.k - x.k)[0]; a.sync(); a.sfx('spot'); lights(a, f); if (q) { rings(a, q.u, '#ff5a4a', 0.9, 3); a.number(q.u, '見られて いる', 'word'); a.say('8つの 目が、ひとつの ほうを むいた', `いちばん 目立つのは、${q.u.n}`); } await a.wait(980); };
  Show.ev.dazed2 = async (e, a) => { a.say('8つの 目が、くらんだ！', 'つぎの「8つの 目」は、はずれる'); a.number(e.to, '見えない', 'cy'); lights(a, e.to); a.sync(); await a.wait(720); };
  Show.ev.heads = async (e, a) => {
    const f = e.to, m = a.mid(f); if (!e.L.length) { a.sfx('blank'); a.say('8つの 目が、べつべつの ほうを むいた！', 'どこを 見れば いいか、わからない'); a.sync(); await a.wait(860); return; }
    let n = 0; for (const s of e.L) for (let k = 0; k < s.n; k++) { const i = n++; G.sleep(i * 62).then(() => { const S = a.st.spots, w = i / 8 * 6.283, from = S && S[i] && S[i].from ? S[i].from : { x: m[0] + Math.sin(w) * 1.5, y: m[1] + 1.7 + Math.cos(w) * 0.5, z: m[2] + Math.cos(w) * 0.8 }, t = a.mid(s.u); a.fx.beam(from, { x: t[0], y: t[1], z: t[2] }, '#aee8ff', 190, 0.16); if (i % 2 === 0) a.sfx('beam'); }); } await a.wait(300);
  };
  Show.foe.sherbet = {
    async machine(f, a) {
      const F = a.F, p = F.plan(f), fig = f.fig; if (p.what !== 'line' || p.off || p.line.op !== 'heads') return false; const q = f.B.deal(F, f).filter(s => s.n).sort((x, y) => y.n - x.n); flash(row(f, p.i)); a.sfx('line'); a.say(`${f.n}：${p.line.n}`, f.lost ? '……' : q.map(s => `${s.u.n}に ${s.n}つ`).join('、')); a.aimCam(); fig.set('cast'); a.sfx('charge'); lights(a, f);
      let good = false; if (f.lost) await a.wait(520); else { const rg = a.ring(q[0].u); await a.wait(430 * sp()); fig.set('strike'); good = await rg; } const ev = F.foeAct(f, good); if (good) { for (const s of q) if (s.u.hp > 0) s.u.fig.set('guard'); const m = a.mid(q[0].u); UI.pop3(m[0], m[1] + 0.95, m[2], 'ふせいだ！', 'gd'); } await a.play(ev.filter(e => e.t !== 'line')); settle(f, a); lights(a, f);
    },
  };

  // ================================================================ Sam Saltman: gone, and five steps later he is there again
  const turnTo = (a, k0, k1, ms) => (a.st.turn ? a.tween(ms, k => a.st.turn(k0 + (k1 - k0) * k), E.io) : null);
  Show.ev.leave = async (e, a) => {
    const f = e.to, m = a.mid(f), r = f.fig.root; f.shown = null; a.sync(); a.sfx('down'); f.fig.set('down'); a.fx.sparks(m[0], m[1], m[2], '#ffffff', 90, { v: 2.4, up: 1.6, g: 3, life: 1.2, s: 0.11 }); a.say(`${f.n}は、いなくなった。`, `もどる 手順が、${e.left}行 うごきだした`); if (f.falls === 1) UI.banner('復帰まで、あと 5ターン', f.n, 1900); G.sleep(300).then(() => a.sfx('gear')); const y0 = r.rotation.y; turnTo(a, 0, 1, 1500); await a.tween(G.FAST ? 0 : 1100, k => { r.rotation.y = y0 + k * 3.1; if (r.position && k > 0.45) f.fig.flash((k - 0.45) * 1.6, [1, 1, 1]); }, E.io); if (f.fig.vanish) { f.fig.vanish(true); f.fig.set('idle'); } else r.visible = false; f.fig.flash(0); r.rotation.y = y0; a.fx.sparks(m[0], m[1], m[2], '#ffffff', 60, { v: 0.8, up: 0.6, g: -0.2, life: 1.5, s: 0.16, r: 0.6 }); a.sync(); await a.wait(700); await a.tell('leave', f);
  };
  // what each of the five steps looks like: a call, hearts, names, chairs, footsteps
  const STEP = [['dial', '#8fd0ff'], ['heart', '#ff7ab0'], ['pen', '#ffd685'], ['tick', '#c8b8ff'], ['steps', '#ffffff']];
  Show.ev.call = async (e, a) => { const f = e.to, [s, c] = STEP[e.line] || STEP[0], p = a.at(2.0, 0); a.aimCam(); flash(row(f, e.line)); a.sfx(s); a.say(`もどる 手順 ${e.line + 1}：${e.l.n}`, e.left ? `復帰まで、あと ${e.left}ターン` : '……足音が、近づいて くる'); for (let i = 0; i < 3; i++) G.sleep(i * 160).then(() => a.fx.ring(p[0], a.gy + 0.06, p[1], c, 1.1 + i * 0.6, 760)); a.fx.sparks(p[0], a.gy + 0.4, p[1], c, 46, { v: 1.3, up: 1.6, g: -0.5, life: 1.3, s: 0.13, r: 0.9 }); a.sync(); await a.wait(980); };
  Show.ev.blank2 = async (e, a) => { const f = e.to; a.aimCam(); flash(row(f, e.line)); a.sfx('blank'); a.say(`もどる 手順 ${e.line + 1}は、もう 消えて いる`, 'なにも 起きない'); a.sync(); await a.wait(860); };
  Show.ev.nobody = async (e, a) => { a.sfx('ng'); a.say('そこには、だれも いない。', 'もどる 手順の 行を、消そう'); await a.wait(700); };
  Show.ev.back = async (e, a) => { const f = e.to, r = f.fig.root; f.shown = null; a.aimCam(); a.sfx('gear'); r.visible = true; if (f.fig.vanish) f.fig.vanish(false); const y0 = r.rotation.y; f.fig.set('idle'); turnTo(a, 1, 0, 1200); f.fig.flash(1, [1, 1, 1]); await a.tween(G.FAST ? 0 : 1000, k => { r.rotation.y = y0 - (1 - k) * 3.1; f.fig.flash(1 - k, [1, 1, 1]); }, E.io); f.fig.flash(0); r.rotation.y = y0; a.sfx('boss'); a.sync(); UI.banner('もどって きました', f.n, 1900, 'boss'); f.fig.set('wave').mood('smile'); a.say(`${f.n}が、もどって きた！`, `のこった 手順 ${e.left}行ぶんの、体力で`); a.sync(); await a.wait(1300); f.fig.mood(); a.rest(f); await a.tell('back', f); };

  // ================================================================ Elon Mack: a recording. Every turn it runs faster; a line that is missing makes it jump
  const pace = (f, k) => { f.fig.pace = k; if (G.Audio && G.Audio.tempo) G.Audio.tempo(1 + (k - 1) * 0.09); };
  Show.ev.faster = async (e, a) => { const f = e.to; pace(f, e.n); a.sync(); a.sfx('ready'); over('play', `<b>▶</b><span>×${e.n}</span>`, 700); if (!G.FAST) a.tween(260, k => { R.ab = Math.sin(k * Math.PI) * 0.35 * e.n; }).then(() => { R.ab = 0; }); a.say(`${f.n}：再生 ×${e.n}`, e.n > 1.6 ? '1ターンに、なん行も 動く！' : 'だんだん、はやく なる'); await a.wait(e.n > 1.6 ? 620 : 420); };
  Show.ev.jump = async (e, a) => { const f = e.to, m = a.mid(f), r = f.fig.root, x = r.position.x; flash(row(f, e.line)); pace(f, 1); a.sfx('glitch'); a.say('ガガッ……！　とんだ！', '消えた 行で つまずいて、再生は ×1に もどった'); a.number(f, '再生 ×1', 'cy'); a.fx.sparks(m[0], m[1], m[2], '#58e8ff', 50, { v: 3, g: 0, s: 0.1, life: 0.7 }); if (!G.FAST) { await a.tween(420, k => { r.position.x = x + Math.sin(k * 90) * 0.07 * (1 - k); R.ab = (1 - k) * 1.6; }); r.position.x = x; R.ab = 0; } a.sync(); await a.wait(520); await a.tell('jump', f); };
  Show.ev.noreplay = async (e, a) => { a.say('「くりかえし 再生」が、消えた！', 'つぎに 体力が なくなれば、こんどこそ 止まる'); a.number(e.to, 'くりかえし 停止', 'cy'); a.sync(); await a.wait(1000); };
  Show.ev.replay = async (e, a) => {
    const f = e.to, m = a.mid(f); a.sfx('down'); f.fig.set('down'); a.say(`${f.n}は、たおれた。……`); a.sync(); await a.wait(1000); flash(row(f, e.line)); a.sfx('rewrite'); over('play', '<b>◀◀</b><span>はじめから</span>', 1100); if (!G.FAST) await a.tween(700, k => { R.ab = Math.sin(k * Math.PI) * 2; f.fig.flash(Math.sin(k * Math.PI) * 0.6, [0.5, 0.95, 1]); }); R.ab = 0; f.fig.flash(0); f.fig.set('cheer').mood('smile'); pace(f, 1.5); a.fx.sparks(m[0], m[1], m[2], '#58e8ff', 60, { v: 1.4, up: 1.2, g: -0.6, life: 1.2, s: 0.13, r: 0.7 }); a.say(`${f.n}：くりかえし 再生`, 'この 行が あるかぎり、はじめに もどる'); a.number(f, '再生 ' + (e.n + 1) + '回目', 'word'); a.sync(); await a.wait(1200); f.fig.mood(); a.rest(f); await a.tell('replay', f);
  };
  // the lines of one turn, one straight after the other
  Show.foe.mack = {
    async machine(f, a) {
      const F = a.F, p = F.plan(f); if (p.what !== 'own' || f.stun > 0) return false; const fig = f.fig, L = f.B.now(F, f), k = fig.pace || 1, P = F.alive(0), t0 = P[0], hot = L.some(i => !f.off[i] && ['hit', 'all'].includes(f.prog[i].op)); a.aimCam(); a.say(`${f.n}：再生 ×${k}`, L.map(i => (f.off[i] ? '……' : f.prog[i].n)).join('　')); fig.set('cast'); a.sfx('charge');
      let good = false; if (hot && !f.off[L[0]]) { const q = a.posOf(f), t = a.posOf(t0), d = H(t.x - q.x, t.z - q.z), g = 1.85, e = Math.max(0, d - g) / d; const rg = a.ring(t0); await a.wait(260 * sp()); if (e > 0) await a.dash(f, q.x + (t.x - q.x) * e, q.z + (t.z - q.z) * e, 260 / Math.sqrt(k)); fig.q = 0; fig.set('strike', { dur: 0.5 / Math.sqrt(k) }); good = await rg; } else await a.wait(300);
      const ev = F.foeAct(f, good); if (good && hot) { for (const u of P) if (u.hp > 0) u.fig.set('guard'); const m = a.mid(t0); UI.pop3(m[0], m[1] + 0.95, m[2], 'ふせいだ！', 'gd'); }
      let n = 0; for (let i = 0; i < ev.length; i++) { const e = ev[i]; if (e.t === 'line') { flash(row(f, e.line)); a.sfx('line'); if (n++) { fig.q = 0; fig.set('strike', { dur: 0.42 / Math.sqrt(k) }); const m = a.mid(f); a.fx.sparks(m[0], m[1], m[2], '#ffb45a', 18, { v: 2.6, s: 0.1, life: 0.5 }); await a.wait(200 / Math.sqrt(k)); } a.say(`${f.n}：${e.l.n}`, n > 1 ? `${n}行目！` : `再生 ×${k}`); continue; } const j = ev.findIndex((q, z) => z > i && q.t === 'line'), part = ev.slice(i, j < 0 ? ev.length : j); await a.play(part); i += part.length - 1; }
      if (!f.out) await a.goHome(f); settle(f, a);
    },
  };

  // ================================================================ Lefley Kinton: everything back to where it was, but for what stands on paper
  Show.ev.rewound = async (e, a) => {
    const f = e.to, F = a.F, was = [...F.party.map(u => u.el.querySelector('p b')).map(b => (b ? +b.textContent : 0))]; if (f.fig.set) f.fig.set('cast'); a.sfx('rewrite'); a.sfx('warp'); const o = over('rew', '<b>◀◀</b><i></i>', 0), D = f.d.every; if (!G.FAST) { for (const u of F.party) { u.fig.set('hurt'); u.fig.mood('surprise'); } let t = 0; await a.tween(1500, k => { R.ab = Math.sin(k * Math.PI) * 2.6; const n = Math.floor(k * (D + 0.99)); if (n !== t && o.d) { t = n; a.sfx('tick'); o.d.querySelector('i').textContent = `${Math.min(D, n)}ターン 前`; } }); R.ab = 0; }
    a.sync(); f.shown = null; a.sync(); F.party.forEach((u, i) => { const d = u.hp - was[i]; if (d) a.number(u, (d > 0 ? '+' : '−') + Math.abs(d), d > 0 ? 'heal' : 'ally'); a.rest(u); }); a.say(`${f.n}：まきもどす`, '傷も、力も、道具も。……ぜんぶ、まえの とおり'); await a.wait(900); o.off(); if (!f.out) a.rest(f); await a.tell('rewound', f);
  };
  Show.ev.torn = async (e, a) => { a.sfx('rip'); a.number(e.to, 'ページが やぶれた', 'word'); a.say('ページが、1枚 やぶられた！', `読みあげた 行が、${e.n}行に へった`); const m = a.mid(e.to); a.fx.sparks(m[0], m[1] + 0.2, m[2], '#fffaf0', 40, { v: 2.2, up: 1.4, g: 2.4, life: 1.3, s: 0.15 }); G.Cam.shake(0.8); a.sync(); await a.wait(1000); };
  Show.ev.kept = async (e, a) => { a.sfx('guard'); a.number(e.to, 'ノートを まもった', 'gd'); a.sync(); await a.wait(720); };
  // one line, read out loud: it stands in the air as it was written
  Show.ev.vow = async (e, a) => {
    const f = e.to, m = a.mid(f), h = a.mid(e.by), T = f.B.text ? f.B.text(a.F.S, e.n) : ''; const o = over('vow', `<i>${e.n}／${f.d.vows}</i>${T ? `<p>${UI.nb(T)}</p>` : '<p class="none"></p>'}`, 0); a.sfx('page'); if (T) G.sleep(160).then(() => a.sfx('pen')); await a.wait(1150); a.fx.sparks(h[0], h[1] + 0.3, h[2], '#ffd685', 40, { v: 0.8, r: 0.4, g: 0, life: 1, s: 0.13, to: { x: m[0], y: m[1], z: m[2] }, pull: 4 }); await a.wait(320); a.sfx('heart'); f.fig.set('hurt'); if (f.fig.mood) f.fig.mood('surprise'); a.fx.ring(m[0], m[1], m[2], '#ffd685', 1.6, 700, true); a.number(f, `${e.n}行目`, 'cy'); a.sync(); await a.wait(620); o.off(); if (!f.out) { a.rest(f); if (f.fig.mood) f.fig.mood('normal'); } a.rest(e.by); await a.tell('vow', f);
  };

  // ================================================================ Dario Almond: a rule, and one more, and one more
  Show.ev.rule = async (e, a) => { const f = e.to, P = a.F.alive(0); f.fig.set('cast'); a.sfx('chest'); a.sync(); over('rule', `<i>ルール</i><p>${UI.nb(e.r.t)}</p>`, 1300); a.say(`${f.n}：ルールを 足す`, 'あなたを、守る ために'); for (const u of P) rings(a, u, '#ffffff', 0.8, 2); await a.wait(1150); a.rest(f); await a.tell('rule', f); };
  Show.ev.broke = async (e, a) => { const u = e.to, p = a.posOf(u), d = a.fx.dome(p.x, p.y + 0.7, p.z, 0.9, '#ffffff'); a.sfx('shut'); a.sync(); a.say(`ルール「${e.r.t}」`, `${u.n}は、つぎの ターン 止められる`); a.number(u, '止められた', 'word'); u.fig.mood('sad'); await a.wait(1150); d.off(); };
  Show.ev.freed = async (e, a) => { const f = e.to, m = a.mid(f); const o = over('rule free', `<i>ルール</i><p><s>${esc(e.r.t)}</s></p><p class="to">${esc(e.r.to)}</p>`, 0); a.sfx('pen'); await a.wait(900); a.sfx('chime'); for (const u of a.F.alive(0)) { const q = a.mid(u); a.fx.sparks(q[0], q[1], q[2], '#9ff5a8', 26, { v: 0.7, up: 1.6, g: -0.8, life: 1.1, s: 0.1, r: 0.5 }); } a.fx.ring(m[0], m[1], m[2], '#ffd685', 1.5, 700, true); f.fig.mood && f.fig.mood('surprise'); a.say('ルールが、変わった！', `あと ${f.B.RULES.length - e.n}つ`); a.sync(); await a.wait(1100); o.off(); if (f.fig.mood) f.fig.mood('normal'); await a.tell('freed', f); };
  Show.ev.held = async (e, a) => { const f = e.to; a.sfx('heartbeat'); f.fig.set('guard'); a.say(`${f.n}「……まだ、手を はなせません。」`, 'ルールを、ぜんぶ 変えるまで'); a.sync(); await a.wait(1100); a.rest(f); await a.tell('held', f); };
  // which of the rules on his card is to be changed
  Show.rulePick = async (f, a) => { const L = f.rules.filter(r => !r.free); if (L.length < 2) return { rule: 0 }; const v = await UI.choose(L.map((r, i) => ({ label: f.B.RULES[r.i].t, desc: '→　' + f.B.RULES[r.i].to, value: i })), { title: 'どの ルールを、変える？', pos: 'sheet' }); return v === null || v === undefined ? null : { rule: v }; };
  // the reader: the notebook in both hands, turned to whom it is read to
  Show.vow = async (u, c, a) => { const F = a.F, f = F.vows() || F.foes.find(q => !q.out); u.fig.mood('normal'); a.aimCam(); a.face(u, f); u.fig.set('hold'); a.say(`${u.n}：${f.B.word || '止め方を 読む'}`, f.id === 'almond' ? `「${f.B.RULES[(f.rules.filter(r => !r.free)[c.rule || 0] || f.rules[0]).i].t}」` : 'ノートに 書いた、とおりに'); a.sfx('page'); await a.wait(480); await a.play(F.act(u, c).filter(e => e.t !== 'move')); if (u.hp > 0) a.rest(u); u.fig.root.rotation.y = u.home[2]; a.aimCam(); a.sync(); };
})(globalThis.G = globalThis.G || {});
