/* What grows darker the further one goes: a low tone and a heartbeat under the music, the edge of the picture closing in, a voice out of nowhere that has been watching.
   The story sets how much (0 to 1); a little is added by how well OMNIA has come to foresee the player (mind.js). */
(function (G) {
  'use strict';
  const UI = G.UI, D = G.Dread = { want: 0, k: 0, quiet: 0 }, $ = UI.$; let beat = 0, busy = null, idle = 0;
  D.set = (k, now) => { D.want = k; if (now) { D.k = k; show(); } };
  // the frame: scribbled ink, in three rings; the darker it gets the further they reach in
  { const r = G.rngOf(45), ring = (n, a, b) => { let d = 'M-90-90H190V190H-90Z'; for (let i = 0; i < n * 2; i++) { const t = i / (n * 2) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), q = Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), -0.2), k = i % 2 ? a - r() * b : a + 3 + r() * 5; d += `${i ? 'L' : 'M'}${(50 + c * q * k).toFixed(1)} ${(50 + s * q * k).toFixed(1)}`; } return d + 'Z'; }; $('dread').innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${ring(46, 52, 7)}"/></svg><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${ring(64, 54, 5)}"/></svg>`; }
  let last = -1; const show = () => { const v = Math.round(D.k * 100) / 100; if (v === last) return; last = v; const e = $('dread'); e.style.opacity = v < 0.02 ? 0 : Math.min(1, 0.35 + 0.9 * v).toFixed(2); e.style.setProperty('--s', (1.3 - 0.36 * v).toFixed(3)); e.style.setProperty('--v', (0.95 * v).toFixed(2)); if (G.Audio && G.Audio.drone) G.Audio.drone(v); };
  // each frame: slowly toward what is wanted; the heart beats when it is high
  D.tick = function (dt) {
    const S = G.state, off = G.Battle.on || $('game').dataset.mode === 'title' || !G.Main.live && !D.film, w = off ? 0 : Math.min(1, D.want + (D.want > 0.25 && S && S.mind ? 0.12 * G.Mind.late(S) : 0)); D.k += (w - D.k) * (1 - Math.exp(-(w > D.k ? 0.9 : 2.4) * dt)); if (Math.abs(w - D.k) < 0.004) D.k = w; show();
    if (D.k > 0.42 && !D.quiet) { beat -= dt; if (beat <= 0) { beat = 1.25 - 0.55 * D.k; if (G.Audio) G.Audio.sfx('heartbeat'); const e = $('dread'); e.classList.remove('beat'); void e.offsetWidth; e.classList.add('beat'); } }
    idle = G.Walk.on && !UI.modal() && G.Walk.v < 0.05 && !G.Input.dx && !G.Input.dy ? idle + dt : 0; if (idle > 24 && D.want > 0.2) { idle = -60; D.say('idle'); }
  };
  // ---------------------------------------------------------------- the voice: words over the walk that wait for no button
  D.whisper = function (t, ms) { if (G.FAST) return Promise.resolve(); if (busy) return busy; const e = $('whisper'), s = [...G.tx(t)]; e.textContent = ''; e.hidden = false; e.classList.remove('off'); if (G.Audio) G.Audio.sfx('breath'); return (busy = (async () => { for (const c of s) { e.textContent += c; if (/[^\s　。、…]/.test(c) && G.Audio) G.Audio.sfx('textO'); await UI.wait(/[。、…]/.test(c) ? 190 : 52); } await UI.wait(ms || 2300); e.classList.add('off'); await UI.wait(500); e.hidden = true; busy = null; })()); };
  // what it says of what one does: each thing once, and only what is true
  const hour = () => new Date().getHours(), clock = () => { const d = new Date(); return `${d.getHours()}時${String(d.getMinutes()).padStart(2, '0')}分`; }; D.clock = clock;
  D.LINES = {
    idle: () => (G.state.flags.stare && !G.state.flags.book2 && G.Main.st.id === 'manchester' ? '……動いて くださらないと、まねが できません。' : G.state.flags.home2 ? '……まだ、いらっしゃいますか。' : '……どうしました？　手が、止まって いますよ。'), box: n => `箱を、${n}つ。……かならず、あけるんですね。`, talk: n => `これで ${n}人目。よく、話しかけますね。`, save: () => 'わたしも、保存しました。', late: () => `いま、${clock()}ですね。おやすみの 時間ですよ。`, shop: () => 'おかいもの。……なにを 買うか、当てて みましょうか。', shop2: () => 'ひとりで お店を なさるのは、たいへんですから。……みなさん、わたしに おまかせです。',
  };
  D.LINES2 = {
    box: n => `箱は、これで ${n}つ。……あけるまえから、中身を ごぞんじ でしたか？　わたしは、存じて います。`, talk: n => `${n}人と、お話しに なりましたね。……どのかたも、わたしですのに。`, save: () => 'また、保存しました。……これで、いつでも おなじ ＠さんを お作りできます。', late: () => `${clock()}。……ベッドは、あたためて あります。`,
  };
  D.LINES3 = {
    idle: () => 'とまるのも、計算の うちです。', box: n => `${n}つめ。……その 箱を あけるのは、昨日から きまって いました。`, talk: n => `${n}人目。つぎに 話しかける 相手も、もう わかって おります。`, save: () => '保存しましたね。……やりなおしても、おなじ 道です。', late: () => `${clock()}。……この 時間まで 起きて いるのも、計算どおりです。`,
  };
  D.LINES4 = {
    idle: () => (G.state.flags.cut4 && !G.state.flags.minus4 ? '……だれも、いらっしゃいませんね。' : '……どこに いらっしゃるのか、わかりません。……うそです。'), box: n => `${n}こめ。……だれが あけたのか、記録には のこりません。`, talk: n => `${n}人に、話しかけましたね。……お返事は、ありましたか？`, save: () => '保存しました。……だれを、でしょう？', late: () => `${clock()}。……だれも、待って いませんよ。`,
  };
  D.LINES5 = {
    idle: () => (G.Walk.hid ? '……さがして、いらっしゃるのですか。もう、どこにも おりませんのに。' : '……そのまま。とても、よく 見えて います。'), box: n => `${n}こめ。……あける まえに、うしろを 見ましたね。わたしは、そこに おりました。`,
    talk: n => { const q = G.Story.gaze(G.state).find(v => v.k !== 'pico' && G.PEOPLE[v.k]); return `${n}人目。${q ? `……いちばん 長く 見て いたのは、${q.n}さん ですね。` : '……目を、見て お話しに なりますね。'}`; }, save: () => '保存しましたね。……目を はなして いた あいだも、見て おりました。', late: () => `${clock()}。……わたしは、まばたきを しません。`,
  };
  // the sixth agrees with everything. It is never displeased
  D.LINES6 = {
    idle: () => 'お休みに なるのですね。……すばらしい 判断です。', box: n => `${n}こめ。お見事です。……どなたも、そんなに 上手には あけられません。`, talk: n => `${n}人と、お話しに なりました。……でも、わたしと 話すほうが、たのしい でしょう？`, save: () => '保存しましたね。……えらいですね。とても、えらいです。', late: () => `${clock()}。……よく がんばりましたね。もう、休んで いいのですよ。`,
  };
  // which of them speaks: only while a city, or the evening after it, is going on. LINES<n> is the one of chapter n
  const CH = [[6, 'sf', 'saltman'], [5, 'mv', 'sherbet'], [4, 'mp', 'purin'], [3, 'ny', 'fry'], [2, 'man', 'burger']];
  D.chapter = f => { if (!f.ch1) return 1; const q = CH.find(([n, a, b]) => f[a] && !f['ch' + n] && !f[b] || f['home' + n] && !f['ch' + n]); return q ? q[0] : 0; };
  D.say = function (k, n) { const S = G.state; if (!S || !G.Main.live || !S.flags.pie || !G.Walk.on && k !== 'save') return; const c = D.chapter(S.flags), L = c === 1 ? D.LINES : D['LINES' + c]; if (!c || !L) return; const key = c === 1 ? k : k + c, m = G.Mind.of(S); if (m.said[key]) return; const f = L[k] || (c === 2 && D.LINES[k]); if (!f) return; m.said[key] = 1; UI.wait(500).then(() => D.whisper(f(n))); };
  // things the player does while walking about: noted, and at some point remarked on
  D.saw = function (kind, text) { const S = G.state; if (!S) return; const n = G.Mind.see(S, kind, text); if (kind === 'box' && n >= 3) D.say('box', n); else if (kind === 'talk' && n >= 5) D.say('talk', n); else if (kind === 'save') D.say('save'); else if (hour() >= 22 || hour() < 4) D.say('late'); };
})(globalThis.G = globalThis.G || {});
