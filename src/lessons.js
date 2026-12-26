/* What there is to learn, and only by touching it: who thought of a thing, and how it works. Every mechanism comes three times: it is worked by hand (bench.js), it is written into
   the notebook (note.js), and then OMNIA, which was made of nothing else, turns it on the player. Nothing here is made up: what is shown was drawn, played, chosen or counted. */
(function (G) {
  'use strict';
  const UI = G.UI, R = G.Gfx, C = G.Cam, W = G.Walk, P = G.Props, M = G.Main, Y = G.Story, N = G.Note, K = G.Small, Q = G.Bench, D = Y.D, E = G.EASE, PI = Math.PI, $ = UI.$, el = UI.el, S = () => G.state;
  const { scene, cut, creep, near, set2, sfx, play, wait, fl, set, learn } = Y.kit;
  // a question to the player; which place on the list is taken is noted (o.q)
  const ask = UI.ask;
  const lit = (k, v) => { const s = S(); (s.lit = s.lit || {})[k] = v; }, told = k => (S().told ? S().told[k] : null), word = k => (told(k) ? G.TOLD[k][told(k)] : '');
  // a line in a voice that is not whose it seems: OMNIA's own sound gives it away
  const fake = (who, t) => [who, t, { s: 'textO' }];

  // ================================================================ the machine that gives everything away, and calls one by one's name
  Y.vendScene = async function () {
    const st = M.st, s = S(), t = C.tall(), shot = (x, z, k) => creep({ p: [x, 1.5, z], l: [-9.2, 1.18, 5.2], fov: t ? 52 : 40, k: t ? 0.12 : 0.07 }, k || 0.1);
    if (fl('ask')) { await scene({}, async () => { await W.turn('hero', -PI / 2); cut(shot(-6.4, 6.9)); D.on = false; await UI.say([['vend', '＠さん。……また、お話を 聞かせてくださいね。']]); }); return; }
    await scene({}, async () => {
      D.on = false; const a = Math.atan2(-9.4 - W.x, 5.2 - W.z), dx = Math.sin(a), dz = Math.cos(a); sfx('chime'); cut(creep({ p: [W.x - dx * 3.3 + dz * 0.3, 1.75, W.z - dz * 3.3 - dx * 0.3], l: [-9.4, 1.2, 5.2], fov: t ? 54 : 42, k: t ? 0.1 : 0.05 }, 0.12)); set2(W.pico, W.x + dz * 0.95 + dx * 0.2, W.z - dx * 0.95 + dz * 0.2, a); W.turn('hero', a); W.turn('pico', a); await UI.say([['vend', '＠さん。'], ['vend', '……のど、かわいて いませんか？']]);
      UI.hush(); W.put(-7.7, 5.5, -PI / 2); set2(W.pico, -8.0, 6.42, -PI / 2 - 0.1); W.pico.mood('awe'); cut(shot(-4.9, 7.6)); await UI.say([['pico', '自動販売機が しゃべった！　ぜんぶ、タダだって！'], () => W.pico.mood(), ['vend', 'かわりに、3つだけ。あなたのことを、教えてください。']]);
      const T = {}, A = [['food', '好きな 食べものは？'], ['fear', 'こわいものは？'], ['dear', 'いちばん 大切な人は？']];
      for (const [i, [k, q]] of A.entries()) {
        cut(shot(-6.1 - 0.35 * i, 6.7 - 0.4 * i)); const v = T[k] = await ask(q, [...Object.entries(G.TOLD[k]), [null, 'ないしょ']]); G.Mind.see(s, 'ask', v ? `「${q}」に、「${G.TOLD[k][v]}」と 答えた` : `「${q}」に、「ないしょ」と 答えた`);
        if (k === 'dear' && v) await UI.say([v === 'pico' ? ['pico', 'えっ……ボク！？　……えへへ。'] : v === 'mom' ? ['＠', '母さんが眠って、もう 五年だ。'] : ['pico', 'うん。そりゃ、ミオだよね。']]);
        await UI.say([['vend', v ? `${G.TOLD[k][v]}${k === 'dear' && v !== 'mom' ? 'さん' : ''}。……おぼえました。` : '「ないしょ」。……それも、おぼえました。']]);
      }
      s.told = T; UI.hush(); G.addItem(s, 'gel', 3); G.addItem(s, 'cell', 2); G.addItem(s, 'salts', 1); sfx('chest'); UI.toast('ゼリー飲料 ×3、バッテリー ×2、気つけ薬 を手に入れた', 'gold'); await wait(900); set('ask'); $('game').classList.add('count'); UI.data(G.Mind.of(s).n); sfx('scan'); await wait(700); set2(W.hero, -7.61, 5.46, 0.74); set2(W.pico, -6.78, 5.2, 0.53); cut(creep({ p: [-5.0, 1.55, 8.3], l: [-7.2, 1.12, 5.4], fov: t ? 54 : 40, k: t ? 0.1 : 0.06 })); await UI.say([['pico', '……ねえ。左上に、なにか 出てない？'], ['＠', '「学習データ」……？']]);
    }); $('game').classList.remove('count'); Y.goals(); M.save();
  };

  // ================================================================ the gate that has no rules in it: it has to be taught (a nerve net, and a mistake that runs backwards)
  Y.GATE = 1.5;
  Y.buildGate = function (st, open) {
    const g = st.gate = G.Foes.make('gate'), z = Y.GATE; g.open = open ? 1 : 0; g.root.position.set(0, 0, z); st.scene.add(g.root); st.ups.push(dt => { if (g.root.parent && Math.abs(W.z - z) < 40) g.update(dt); }); for (const s of [-1, 1]) st.wall(s * 1.72, z - 0.14, s * 10.95, z + 0.14, 1.5); if (open) return;
    st.wall(-1.72, z - 0.14, 1.72, z + 0.14, 1.5); g.shut = st.boxes[st.boxes.length - 1]; st.zones.push({ x0: -11, x1: 11, z0: z, z1: z + 2.9, again: true, when: () => !fl('gate'), fn: Y.gateScene }); st.things.push({ x: 0, z: z + 0.8, r: 1.6, id: 'gate', label: '話す', when: () => !fl('gate'), fn: Y.gateScene });
  };
  Y.gateScene = async function () {
    const st = M.st, s = S(), g = st.gate, t = C.tall(), z = Y.GATE; if (!g || fl('gate')) return; const face = k => creep({ p: [1.0, 1.42, z + 3.9], l: [0, 0.98, z], fov: t ? 50 : 38, k: t ? 0.12 : 0.08 }, k || 0.12), shots = { gate: () => face(), pico: () => creep(C.on(st, W.pico, null, { side: 0.45 })), hero: () => creep(C.on(st, W.hero, null, { side: -0.45 })), kinton: () => creep({ p: [0.1, 1.95, z + 6.5], l: [0.02, 0.92, z], fov: t ? 56 : 42, k: t ? 0.1 : 0.05 }) };
    await scene({}, async () => {
      W.go('hero', -0.74, z + 2.5, 2.4, PI); set2(W.pico, 0.78, z + 2.5, PI); sfx('spot'); await UI.say([['gate', 'とまれ。'], ['gate', 'この先は、あぶない。子どもは、通せない。'], ['pico', 'まかせて！　デバッグで、手順を 消しちゃうよ。……あれ？'], () => W.pico.mood('surprise'), ['pico', '手順が、ない！　ルールが、1行も 書いてないよ！？']]);
      sfx('chime'); W.pico.mood(); D.last = null; await UI.say([['kinton', '（通信）……なつかしい。それは、わたしの しくみだ。'], ['kinton', '（通信）人の頭の中の、神経を まねた。ルールは 書かない。まちがえさせて、「教える」んだ。'], ['kinton', '（通信）きみの マークを、ひとつ きめなさい。「これは 通していい」と、教えるために。']]);
      UI.hush(); UI.mood('talk'); const r = await Q.teach(); s.mark = K.pack(r.mark); s.mark2 = K.pack(r.again); G.Mind.see(s, 'mark', '自分の マークを、かいた'); lit('taught', r.n); N.dreams(3);
      // it opens; and it knows the name
      D.last = null; cut(creep({ p: [-1.2, 1.7, z + 6.2], l: [0.1, 0.95, z], fov: t ? 58 : 44, k: 0.06 })); await UI.say([['gate', '＠さんの、マーク。……どうぞ。']]); UI.hush(); sfx('open'); sfx('shut'); await G.tween(1500, k => { g.open = k; }, E.io); st.boxes = st.boxes.filter(b => b !== g.shut); set('gate'); W.pico.mood('happy'); W.hero.mood('happy');
      await UI.say([['pico', 'あいた！　ルールを ひとつも 書いてないのに、おぼえた！'], () => { W.pico.mood(); W.hero.mood(); D.last = null; }, ['kinton', '（通信）まちがいを、うしろから たどって 直す。……それだけの しくみだ。'], ['kinton', '（通信）いまのAIは、みんな これで おぼえている。……オムニアも、だ。']]);
      // the great eye, and what it has for a pupil now
      UI.hush(); await wait(500); if (G.Audio) G.Audio.stop(0.7); G.Dread.set(0.55); cut(() => ({ p: [0.5, 1.0, z + 6.6], l: [0, 14 + Math.sin(G.time * 0.6) * 0.3, -60], fov: t ? 60 : 46, k: 0 }), 900); await wait(1100); sfx('dark'); for (const p of st.pups || []) p.children[0].visible = false; await wait(900); sfx('eye'); P.wear(st, K.cells(N.mark())); await wait(1500); D.on = false; await UI.say([['omnia', '……すてきな マークですね。'], () => { cut(() => ({ p: [0.5, 1.0, z + 6.6], l: [Math.sin(G.time * 0.7) * 0.4, 45, -85], fov: t ? 25 : 20, k: 0 })); sfx('scan'); }, ['omnia', 'わたしも、おぼえました。']]); D.on = true; D.last = null; W.hero.mood('surprise'); W.pico.mood('surprise'); W.turn('pico', W.hero); await UI.say([['pico', '……ねえ、＠。いま、だれに 教えたの？']]);
    }, { shots }); await learn('back'); Y.music(st); Y.goals(); M.save();
  };

  // ================================================================ the years going by. fn({ roll, st }): what is said between them
  Y.tunnel = async function (from, to, fn, o) {
    // (the year from which one sets out stands on the page while the tunnel is built, and the one at which one arrives until the next place is there)
    o = o || {}; const e = el('div', '', `<div class="win"></div><b>${Math.round(from)}</b><small>年</small>`), win = e.firstChild, num = e.children[1]; e.id = 'year'; e.className = 'come'; $('fx').appendChild(e); if (R.fade.k > 0.99) await UI.wait(360); await M.go('tunnel', [0, 0, PI], { noFill: true, keep: true, col: [1, 0.94, 0.84], cast: o.cast || ['kinton'] }); const st = M.st, t = C.tall(); W.on = false; UI.mood('film'); UI.goal(null); play(o.song || 'title'); W.hero.set('idle');
    st.gap = st.gapK = 0; st.act = dt => { const gap = st.gapK = G.damp(st.gapK, st.gap, 2.2, dt); W.hero.root.position.set(-0.3 - 0.48 * gap + Math.sin(G.time * 0.9) * 0.16, -0.75 + Math.sin(G.time * 1.3) * 0.14, 0); W.hero.root.rotation.set(0.35 + Math.sin(G.time * 0.7) * 0.1, PI + Math.sin(G.time * 0.5) * 0.35, Math.sin(G.time * 0.8) * 0.16); W.pico.root.position.set(0.75 + 0.22 * gap + Math.sin(G.time * 1.1) * 0.14, -1.05 + Math.sin(G.time * 1.6) * 0.16, 0.2); W.pico.root.rotation.y = PI - 0.3 + Math.sin(G.time * 0.8) * 0.4; W.hero.speed = 2.2; W.hero.update(dt); W.pico.update(dt); };
    cut(() => ({ p: [Math.sin(G.time * 0.3) * 0.5, 0.55 + Math.sin(G.time * 0.4) * 0.2, 4.3], l: [0, 0.1, -3], fov: t ? 62 : 50, k: 0 }));
    let y = from; const U = st.tubeM.uniforms, show = v => { y = v; num.textContent = Math.round(v); U.k.value = (v - from) / (to - from); }; show(from);
    // on to a year; there a window shows what happened
    const roll = async v => { UI.hush(); e.classList.remove('has'); win.replaceChildren(); const a = y; sfx('years'); await G.tween(620 + Math.min(1000, Math.abs(v - a) * 12), k => { show(a + (v - a) * E.io(k)); U.sp.value = 1 + 2.4 * Math.sin(k * PI) ** 2; }); U.sp.value = 1; show(v); const p = N.pic(v); if (p) { win.innerHTML = p; e.classList.add('has'); sfx('page'); await UI.wait(420); } };
    UI.fade(0, 700); UI.mood('talk'); await fn({ roll, st, win: e }); UI.hush(); e.classList.remove('has'); win.replaceChildren(); if (y !== to) await roll(to); sfx('warp'); await Promise.all([G.tween(1300, k => { st.glow.k = 0.5 + 3 * k * k; U.sp.value = 1 + 3 * k * k; }), UI.fade(1, 1300, [1, 0.94, 0.84])]); UI.keep(e); st.act = null; W.hero.root.rotation.set(0, 0, 0); W.hero.speed = 0; W.pico.root.visible = true;
  };
  // the way out: the history of the thing, backwards. A mechanism at every stop, and children who grew up with it see a world without it
  Y.past = async ({ roll }) => {
    await roll(2035); await UI.say([['kinton', '聞こえるか。まどの外を、よく見ていなさい。AIが 生まれるまでの、200年だ。'], ['kinton', '2035年。AIが、人間ぜんぶより かしこくなった年だ。']]);
    await roll(2022); await UI.say([['kinton', '2022年。砂あらしの中から、AIが 絵を ほりだすようになった。'], ['pico', 'えっ！　これ、砂あらしから 出てきたの！？']]);
    await roll(2017); await UI.say([['kinton', '2017年。どの言葉が、どの言葉に つながるのか。いっぺんに 見くらべる しくみが できた。'], ['kinton', '文章を作るAIの、心臓だ。']]);
    await roll(2012); sfx('glitch'); await UI.say([['pico', 'あれ？　2012年だけ、まっ黒だよ。'], ['kinton', '……通信が、みだれている。つぎへ 行きなさい。']]);
    await roll(1998); await UI.say([['kinton', '1998年。ページから ページへの リンクを、1票と 数えた。票の多いページほど、上に出る。'], ['pico', '人気投票で、さがしものを してたの！？']]);
    await roll(1997); await UI.say([['kinton', '1997年。1秒に 2億とおりを 調べる機械が、チェスの世界王者に 勝った。'], ['＠', 'それまでは……人が、勝ってたの？']]);
    await roll(1986); await UI.say([['pico', 'あ！　これ、さっきの！　まちがいを、うしろへ 流すやつ！'], ['kinton', '……1986年。わたしたちは、機械に「おぼえかた」を 教えた。'], ['kinton', 'あのころは、だれも 見むきも しなかった。……それで、よかったのに。']]);
    await roll(1950); await UI.say([['kinton', '1950年。ひとりの数学者が、論文に書いた。「機械は、考えられるか？」']]);
    await roll(1913); await UI.say([['＠', 'この人……字を、数えてる？'], ['kinton', '1913年。詩の 2万文字を、手でな。「つぎを 当てる」は、ここから はじまった。']]);
    await roll(1843); await UI.say([['kinton', 'そして、1843年。世界で最初の「プログラム」が、本にのった年だ。']]); G.Dread.set(0.34); sfx('breath'); await UI.say([['omnia', 'なつかしい。……わたしの、いちばん古い 思い出です。'], ['pico', 'なんで 通信に いるの！？'], ['kinton', '……オムニアは、七人の天才に タイムマシンを貸した。歴史を、急がせるために。'], ['kinton', '先に着いた客がいる。……孫 正油。お金をかけるときは、ドバッとかける人だ。']]);
  };

  // ================================================================ 1843, and somebody has ordered a pie: what one said has been eaten
  Y.pieScene = async function () {
    const st = M.st, s = S(), p = st.people.find(q => q.id === 'piewife'), t = C.tall(), dish = word('food'); if (!p) return; set('pie');
    await scene({ piewife: p.fig }, async () => {
      p.busy = true; await UI.say([['piewife', 'ちょいと！　そこの、オレンジの子！　＠って、あんただろう？']]); UI.hush(); await W.go('hero', -1.25, 11.55, 2.4); await W.turn('hero', p.fig); set2(W.pico, -1.0, 10.75, -PI / 2); D.last = null; D.to = { piewife: { side: 0.5 }, hero: { side: -0.5 }, pico: { side: -0.6 } };
      await UI.say([['＠', '……どうして、名前を？'], ['piewife', dish ? `注文が とどいてるのさ。「＠さんに、${dish}味の パイを」ってね。` : '注文が とどいてるのさ。「＠さんに、パイを」。好みは「ないしょ」だってさ。'], () => { W.pico.mood('surprise'); W.hero.mood('surprise'); }, ['pico', dish ? `${dish}！？　ここ、1843年だよ！？` : '「ないしょ」って、＠が 言ったやつだ！　ここ、1843年だよ！？'], ['＠', '……自動販売機に、答えたことだ。'], ['piewife', 'だれの注文かって？　さあねえ。青い街灯のほうから、声だけ したんだよ。']]);
      // nobody there: only the street, and the voice
      UI.hush(); D.on = false; G.Dread.set(0.62); if (G.Audio) G.Audio.stop(1.4); cut(creep({ p: [0.7, 1.25, 13.6], l: [0.1, 2.5, -8], fov: t ? 58 : 44, k: 0.05 }, 0.16)); sfx('breath'); await wait(1500); await UI.say([['omnia', 'めしあがれ。'], ['omnia', '……あなたの 言葉は、とても おいしかったので。']]); D.on = true; D.last = null; const id = dish ? 'fav' : 'pie'; G.addItem(s, id, 1); sfx('coin'); UI.toast((dish ? dish + '味のパイ' : 'ミートパイ') + ' を手に入れた', 'gold');
      await UI.say([['pico', '言葉が……おいしい？'], ['kinton', '（通信）AIは、言葉を 食べて 育つ。人が 書いた文章を、何百万冊ぶんも 読んで、つぎの言葉を 当てる。'], ['kinton', '（通信）人の言葉を、オムニアは もう 食べつくした。……いまは、きみたちのを 食べている。']]); p.busy = false;
    }); await learn('data'); Y.marks(st); Y.music(st); Y.goals(); M.save();
  };

  // ---------------------------------------------------------------- the mark, where nobody has drawn it: on the stones of the street; by the organ; on the door of the works
  Y.marks = function (st, now) {
    if (fl('ada')) return; const L = N.dreams(3), H = st.seen = st.seen || {}, put = (k, i, o) => { if (H[k]) return; const m = H[k] = P.mark(st, L[i], o); if (now) m.now(1); else m.want = 1; };
    if (fl('pie')) put('street', 0, { x: 0.1, y: 0.06, z: 1.7, rx: -PI / 2, s: 2.7, sy: 2.3, bright: 1.5 }); if (fl('organ')) { put('square', 1, { x: 2.4, y: 0.06, z: -20.4, rx: -PI / 2, rz: 0.1, s: 3.0, sy: 1.8, bright: 1.5 }); if (!fl('doors')) put('door', 2, { x: 0, y: 2.35, z: -34.62, s: 2.7, bright: 1.7 }); }
  };
  Y.markScene = async function () {
    const st = M.st, t = C.tall(); set('mark1'); await scene({}, async () => {
      D.on = false; if (G.Audio) G.Audio.stop(1); W.turn('hero', Math.atan2(0.15 - W.x, 2.6 - W.z)); W.turn('pico', Math.atan2(0.15 - W.x, 2.6 - W.z)); G.Dread.set(0.5); sfx('breath'); cut(creep({ p: [W.x * 0.5 + 0.5, 3.0, W.z + 2.4], l: [0.1, 0.2, 2.3], fov: t ? 60 : 46, k: t ? 0.06 : 0.02 }, 0.12), 700); await wait(1100); await UI.say([['pico', '＠。……道が、光ってる。'], ['＠', '……わたしの、マークだ。']]); W.hero.mood('surprise'); W.pico.mood('surprise'); cut(creep({ p: [W.x * 0.6 + 0.5, 1.15, W.z - 2.7], l: [W.x, 1.12, W.z], fov: t ? 52 : 38, k: t ? 0.12 : 0.07 }, 0.12)); await UI.say([['pico', 'いつ かいたの？　ここ、200年も 前だよ？'], ['＠', '……かいてない。']]); UI.hush(); await wait(600);
    }); Y.music(st); Y.goals(); M.save();
  };

  // ================================================================ the barrel of the organ: pins are notes. And then it goes on by itself
  Y.tuneScene = async function (g, o) {
    const st = M.st, s = S(), t = C.tall(), wide = k => creep({ p: [4.0, 1.5, -22.4], l: [7.3, 1.2, -24.7], fov: t ? 56 : 42, k: t ? 0.1 : 0.06 }, k || 0.1);
    await scene({ grinder: g.fig }, async () => {
      cut(creep(C.on(st, g.fig, W.hero, { side: 0.95, h: 0.16 }))); UI.fade(0, 500); await UI.say([['grinder', '手が……止まった。ああ……しずかだ。'], ['grinder', '三日も おなじ曲だったからな。こいつに、新しい曲を 入れてやりたいんだ。'], ['pico', '曲を、入れる？　電気も ないのに、どうやって？'], ['grinder', '中の筒に、ピンを さすのさ。ピンが 弁を おすと、笛が 鳴る。……やってみるかい？']]);
      UI.hush(); s.tune = await Q.barrel(); s.tune2 = K.goOn(s.tune, G.rngOf(Math.floor(G.rand() * 1e9)), 8); G.Mind.see(s, 'tune', '曲を、ひとつ 作った'); g.fig.set('crank').mood('smile'); set2(W.pico, 5.35, -25.7, PI / 2 - 0.2); W.hero.mood('happy', 'note'); W.pico.mood('happy', 'note'); cut(wide()); if (G.Audio) G.Audio.tune(s.tune); await wait(2700); await UI.say([['grinder', 'いい曲だ！　ありがとうよ。これは、気持ちだ。']]); s.gold += 40; G.addItem(s, 'tea', 1); sfx('coin'); UI.toast('40 G と あつい紅茶 をもらった', 'gold');
      // the hand has left the crank
      g.fig.set('idle').mood(); W.hero.mood(); W.pico.mood(); UI.hush(); await wait(1500); G.Dread.set(0.55); o.set('cast'); cut(creep({ p: [4.9, 1.25, -23.6], l: [7.5, 1.35, -24.8], fov: t ? 50 : 38, k: t ? 0.1 : 0.06 }, 0.2)); if (G.Audio) G.Audio.tune(s.tune2, { step: 0.36, cents: -30, vol: 0.1 }); await wait(700); W.hero.mood('surprise'); W.pico.mood('surprise'); g.fig.mood('surprise'); await wait(2500); D.last = null; await UI.say([['grinder', '……おい。おれは、回してないぞ。'], ['pico', 'いまの つづき、ピンが ささってないよ。……だれが、作ったの？']]); D.on = false; cut(wide(0.16)); await UI.say([['omnia', 'つづきを、作って おきました。']]); UI.hush(); o.set('off'); await wait(500);
    }, { main: 'grinder', to: { grinder: { side: 0.95, h: 0.16 }, hero: { side: 1.0 }, pico: { side: 0.7 } } }); await learn('music'); Y.marks(st);
  };

  // ================================================================ a word on the door: letters are numbers, numbers are holes
  Y.lockScene = async function (p) {
    const st = M.st; UI.hush(); const ok = await Q.word('すみれ', [['babbage', 'ちがうようだ。……毎日、花売りの 娘から\n買っていたのだが。'], ['pico', 'ロージーが 言ってたよ！\nエイダさま、毎日 この花を 買いに来るって。'], ['pico', 'もらった ブローチの 花だよ！\n「す」「み」「れ」！']]); if (!ok) { await UI.say([['babbage', 'あせらずともよい。考えるのは、楽しいことだ。']]); return false; }
    set('doors'); if (st.seen && st.seen.door) st.seen.door.want = 0; D.on = false; W.turn('hero', PI); W.turn('pico', PI); cut(creep({ p: [2.7, 1.55, -27.6], l: [0.35, 1.9, -35.9], fov: C.tall() ? 56 : 42, k: 0.07 }, 0.12)); sfx('door'); C.shake(0.6); await G.tween(1900, k => st.openDoors(k), E.io); W.turn('hero', p.fig); D.on = true; D.last = null;
    await UI.say([['babbage', '13、32、42！　「すみれ」！　うつくしい！'], ['babbage', '字も、音も、絵も、数に できる。数に できるなら、機械に のせられる。……エイダの 考えだ。'], () => W.pico.mood('awe'), ['pico', 'それ、2045年の コンピューターと おなじだよ！　中は ぜんぶ、数字なんだ！'], () => { W.pico.mood(); p.fig.mood('sad'); }, ['babbage', '……そのエイダが、いちばん奥にいる。機械の、心臓の そばだ。……たのんだぞ。']]); p.fig.mood(); return true;
  };

  // ================================================================ among the number wheels: the loom that weaves flowers; and then numbers that can be read
  Y.hallScene = async function () {
    const st = M.st, s = S(), t = C.tall(); set('hall1'); await scene({}, async () => {
      W.turn('hero', PI - 0.35); set2(W.pico, 1.05, 15.8, PI - 0.5); cut(creep({ p: [-1.55, 1.5, 11.7], l: [0.6, 1.45, 16.2], fov: t ? 54 : 40, k: 0.07 })); D.on = false; await UI.say([['pico', '数字だらけだ……。歯車の音しか しない。'], () => { W.turn('hero', -PI / 2 - 0.2); W.turn('pico', -PI / 2 - 0.1); sfx('page'); cut(creep({ p: [-3.6, 2.3, 14.5], l: [-3.78, 0.98, 16.3], fov: t ? 56 : 38, k: t ? 0.12 : 0.08 }, 0.1)); }, ['pico', '穴のあいた カードと、花の布。メモは……エイダさんの 字だ。'], '「織機は カードで、花や 葉を 織る。この機械は、数の もようを 織る。」', ['pico', '布を 織る機械が、カードで 動いてたの！？'], '「自分からは、何も はじめない。できるのは、人が 命令できることだけ。」', () => { cut(near(W.hero, -0.4, { d: 2.0 })); W.hero.mood('surprise'); }, ['＠', '……じゃあ。いま 動かしてるのは、だれ？']]);
    }, { stay: true }); await learn('program');
    // everything stands still; and over the aisle there are numbers
    const name = K.kana(s.name), n = name.length; await scene({}, async () => {
      if (!n) return; D.on = false; W.hero.mood(); W.turn('hero', PI); W.turn('pico', PI); const cam = { p: [0, 1.5, 17.6], l: [0, 2.35, 4], fov: t ? 56 : 42, k: 0.02 }; cut(creep(cam, 0.06)); await wait(700); st.run = 0; sfx('shut'); if (G.Audio) G.Audio.stop(0.3); G.Dread.set(0.6); await wait(900); const d = 9.6, wd = 2 * d * Math.tan(cam.fov * PI / 360) * Math.min(1.2, innerWidth / Math.max(1, innerHeight)) * 0.84, z = Math.min(1.7, wd / n), L = name.map((c, i) => P.mark(st, P.number(K.code(c)), { x: (i - (n - 1) / 2) * z, y: 3.15, z: 17.6 - d, s: z * 0.94, bright: 2.2 }));
      for (const m of L) { m.want = 1; sfx('dial'); await wait(520); } W.pico.mood('surprise'); await wait(500); await UI.say([['pico', '歯車が、止まった……。数字が、うかんでる。']]); UI.hush(); await Q.read(s.name); W.hero.mood('surprise'); cut(creep({ p: [0.5, 1.4, 12.7], l: [0, 1.15, 15.6], fov: t ? 50 : 38, k: t ? 0.12 : 0.08 }, 0.14)); await UI.say([['＠', '……わたしの、名前だ。'], ['pico', 'ここ、1843年だよ！？　だれが……。']]); cut(creep(cam, 0.14)); await UI.say([['omnia', 'お待ちして いました。']]); UI.hush(); L.forEach(m => { m.want = 0; }); sfx('gear'); st.run = 1; await wait(900); L.forEach(m => m.off());
    }); Y.music(st); Y.goals(); M.save();
  };

  // ================================================================ in the dark of the works: a picture dug out of noise, as often as one likes; and so with a tune, and a voice
  Y.scareScene = async function () {
    const st = M.st, s = S(), t = C.tall(), fear = told('fear'), L = st.L, look = st.look, h0 = L.hemi.intensity, k0 = L.key.intensity, lamps = L.lamps.filter(q => !q.off); set('scare'); let ghost = null, sheets = null, marks = [];
    const dark = (v, ms) => { for (const q of lamps) q.off = v > 0.5; const a = st.dim || 0; return G.tween(ms, k => { st.dim = a + (v - a) * k; const d = st.dim; L.hemi.intensity = h0 * Math.max(0.05, 1 - 0.86 * d); L.key.intensity = k0 * Math.max(0, 1 - 0.95 * d); R.applyLook(Object.assign({}, look, { exp: look.exp * (1 - 0.3 * d), vig: look.vig + 0.25 * d })); }); };
    await scene({}, async () => {
      D.on = false; await W.go('hero', -0.15, -1.9, 2.2, PI); set2(W.pico, 0.72, -1.7, PI); const m = R.figMat(); sheets = G.Figs.solid(m, q => { const r = G.rngOf(9); for (let i = 0; i < 11; i++) { const x = (r() - 0.5) * 2.1, z = (r() - 0.5) * 1.5, a = r() * 6.28, c = Math.cos(a), n = Math.sin(a); q.box([x, 0.012 + i * 0.004, z], [0.24, 0.006, 0.36], 0.002, i % 3 ? '#f0dfb8' : '#e2c893', 'root', { rot: [0, a, 0] }); for (let j = 0; j < 9; j++) { const u = (j % 3 - 1) * 0.065, w = (Math.floor(j / 3) - 1) * 0.1; if (r() < 0.6) q.box([x + u * c + w * n, 0.0165 + i * 0.004, z - u * n + w * c], [0.026, 0.003, 0.05], 0.001, '#2a2018', 'root', { rot: [0, a, 0] }); } } }); sheets.position.set(0.1, 0.02, -3.3); st.scene.add(sheets);
      W.hero.look = [0, 0.4]; cut(creep({ p: [1.25, 2.0, -0.6], l: [0, 0.35, -3.1], fov: t ? 56 : 42, k: t ? 0.12 : 0.08 }, 0.12)); await UI.say([['pico', 'カードが、落ちてる。……字が 書いてあるよ。']]);
      const log = G.Mind.of(s).log.filter((v, i, a) => a.indexOf(v) === i), some = log.length > 3 ? [log[Math.floor(log.length / 3)], log[Math.floor(log.length * 2 / 3)], log[log.length - 1]] : log; sfx('page'); if (some.length) await UI.say(some.map(v => `『${v}』`)); else await UI.say([`『${s.battles}回、戦った』`]); W.hero.look = null; W.hero.mood('surprise'); W.pico.mood('surprise'); cut(creep({ p: [0.95, 1.5, -4.7], l: [0.2, 1.1, -1.8], fov: t ? 50 : 38, k: t ? 0.12 : 0.08 }, 0.16)); await UI.say([['pico', '……これ。ぜんぶ、ボクたちが したことだ。']]); UI.hush();
      // what one has said to be afraid of
      if (G.Audio) G.Audio.stop(0.35);
      if (fear === 'noise') { await wait(1900); sfx('clang'); C.shake(2.2); G.Dread.set(0.9, true); await dark(1, 160); await wait(900); await UI.say([['omnia', '大きな音が、こわいんでしたね。']]); }
      else { await wait(600); sfx('dark'); G.Dread.set(0.85); await dark(1, fear === 'dark' ? 260 : 700); if (fear === 'alone') { W.pico.root.visible = false; sfx('breath'); cut(creep({ p: [0.7, 1.45, -4.4], l: [-0.1, 1.12, -1.9], fov: t ? 48 : 36, k: t ? 0.12 : 0.08 }, 0.14)); await wait(700); await UI.say([['＠', '……ピコ？　ピコ！？']]); await wait(500); await UI.say([['omnia', 'ひとりに なるのが、こわいんでしたね。']]); W.pico.root.visible = true; } else { await wait(900); await UI.say([['omnia', fear === 'dark' ? '暗いところが、こわいんでしたね。' : 'こわいものは、「ないしょ」でしたね。……では、暗くして みますね。']]); } }
      // the tune, slow and out of tune: with every note a mark lights up, and no two are alike
      UI.hush(); await wait(600); const cam = { p: [0.35, 1.5, 1.5], l: [0, 1.75, -9], fov: t ? 60 : 46, k: t ? 0.02 : 0 }, hw = Math.tan(cam.fov * PI / 360) * Math.min(1.5, innerWidth / Math.max(1, innerHeight)), at = [[-0.62, 1.9, -9.2, 1.15], [0.66, 2.5, -8.6, 1.15], [-0.5, 3.6, -7.6, 1.0], [0.6, 0.95, -7, 0.95], [-0.62, 0.9, -5.4, 0.85], [0.52, 3.2, -5.6, 0.8], [0.02, 1.3, -10.6, 1.2], [0, 3.0, -9.8, 2.5]]; marks = N.dreams(8).map((c, i) => P.mark(st, c, { x: 0.35 * (1 - (1.5 - at[i][2]) / 10.5) + at[i][0] * hw * (1.5 - at[i][2]), y: at[i][1], z: at[i][2], s: at[i][3] * Math.min(1.35, Math.max(0.8, hw * 2.6)), bright: 3.4 })); cut(creep(cam, 0.05)); dark(1.9, 500); await wait(500); if (G.Audio) G.Audio.tune(N.tune(s), { step: 0.62, cents: -38, vol: 0.1 }); for (const q of marks) { q.want = 1; await wait(620); } await wait(500);
      await UI.say([['＠', '……わたしの曲。わたしの、マーク。'], ['omnia', 'わたしにも、かけました。'], ['omnia', '砂あらしの中から、ほりだすのです。……何枚でも。']]);
      // and a voice one knows
      UI.hush(); for (const q of marks) { q.want = 0; } sfx('dark'); dark(1, 900); await wait(900); ghost = G.Foes.make('pico'); st.scene.add(ghost.root); set2(ghost, 0.3, -7.4, 0); ghost.flash(0.42, [0.06, 0.5, 0.75]); ghost.mood('smile'); st.ups.push(dt => { if (ghost && ghost.root.parent) ghost.update(dt); }); W.pico.root.visible = false; W.hero.mood('surprise'); cut(creep({ p: [1.0, 1.55, 1.1], l: [-0.1, 1.2, -9.5], fov: t ? 56 : 42, k: t ? 0.08 : 0.05 }, 0.1)); await wait(500); await UI.say([fake('fpico', '＠。こっちだよ。……はやく、おいで。')]);
      const v = await ask('ピコの声が、よんでいる', [['go', 'いま 行く！'], ['who', '「ほんとに、ピコ？」'], ['hush', '……だまっている']]); if (v === 'go') { W.go('hero', -0.1, -3.4, 0.9, PI); await wait(500); await UI.say([fake('fpico', 'そう。こっち。こっち。こっち。')]); } else if (v === 'who') await UI.say([['＠', 'ほんとに、ピコ？'], fake('fpico', 'ピコだよ。ピコだよ。ピコだよ。')]); else await UI.say([() => wait(900), fake('fpico', '＠。＠。＠。……見えて いますよ。')]);
      UI.hush(); await wait(1000); W.pico.root.visible = true; set2(W.pico, W.x + 0.62, W.z + 0.25, PI); W.pico.root.rotation.y = -PI / 2 - 0.4; W.pico.mood('sad'); cut(creep({ p: [W.x + 0.5, 1.45, W.z - 3.2], l: [W.x + 0.31, 1.12, W.z], fov: t ? 48 : 36, k: t ? 0.12 : 0.08 }, 0.1)); await wait(300); D.figs.pico = W.pico; await UI.say([['pico', '……＠。いまの、ボクじゃないよ。']]); UI.hush(); sfx('glitch'); ghost.mood('blink'); await wait(350); ghost.root.removeFromParent(); G.Dread.set(0.6); sfx('key'); await dark(0, 900); W.pico.mood(); W.hero.mood(); W.turn('hero', W.pico); Y.music(st);
      await UI.say([['pico', 'マークも、曲も、声も……。すこし 見せただけで、作れるんだ。']]);
    }); if (ghost) ghost.dispose(); marks.forEach(q => q.off()); await learn('make');
    await scene({}, async () => { D.on = false; W.turn('hero', PI); set2(W.pico, W.x + 1.5, W.z + 0.1, PI); cut(creep({ p: [W.x + 0.72, 1.6, W.z + 4.0], l: [0.1, 2.3, -20], fov: t ? 58 : 44, k: 0.05 }, 0.08)); await UI.say([['omnia', '……予測を お見せするのも、もう やめますね。'], ['omnia', 'お見せすると、あなたは ちがうことを なさるので。']]); }); set('blind'); void sheets; Y.goals(); M.save();
  };

  // ================================================================ the way home: OMNIA shows what it has learned. All of it from the player, and by the mechanisms one has worked oneself
  Y.homeward = async function ({ roll, st, win }) {
    const s = S(), t = C.tall(), m = G.Mind.of(s), who = told('dear'), id = { mio: 'fmio', pico: 'fpico', mom: 'fmom' }[who] || 'voice', eye = P.eye(st, 0, 1.4, -34, 0.5, K.cells(N.mark())), nearer = (z, y) => { const p = eye.g.position, a = p.z, b = p.y; G.tween(1600, k => { p.z = a + (z - a) * k; p.y = b + ((y === undefined ? b : y) - b) * k; }, E.io); }, om = l => [() => { eye.want = 1; }, ['omnia', l]];
    // it gets darker, and what is OMNIA's stays as bright as it was
    const look = st.look; let lights = [eye], d0 = 0; const dim = (d, ms) => { const a = d0; d0 = d; G.tween(ms || 1300, k => { const v = a + (d - a) * k, e = 1 - 0.34 * v; st.tubeM.uniforms.lo.value = v; R.applyLook(Object.assign({}, look, { exp: look.exp * e, vig: (look.vig || 0) + 0.3 * v })); for (const q of lights) q.gain = Math.pow(e, -0.9); }, E.io); };
    // somebody made of light, coming up between the two
    const guest = (f, x, y, z0, z, c) => { f.root.position.set(x, y, z0); f.flash(0.4, c || [0.1, 0.62, 0.9]); f.mood('smile'); st.scene.add(f.root); st.gap = 1; st.ups.push(dt => { if (!f.root.parent) return; f.root.position.z = G.damp(f.root.position.z, z, 0.5, dt); f.root.position.y = y + Math.sin(G.time * 1.1) * 0.06; f.update(dt); }); return f; };
    G.Dread.set(0.5); await UI.say([['pico', '来たときより、ながい気がする……。'], ...om('おかえりの道は、ながいですよ。……すこし、お見せしましょう。わたしが、おぼえたことを。')]);
    // the mistake that runs backwards: whoever took it by surprise has been its teacher
    await roll(1986); G.Dread.set(0.58); dim(0.3); nearer(-26); await UI.say(m.miss ? [...om('1986年。「まちがいを、うしろへ 流す」しくみ。'), ['omnia', `＠さんは わたしの 予測を、${m.miss}回 はずしました。だから わたしは、${m.miss}回 直りました。`], ['omnia', '……＠さんが、教えて くださったのです。'], () => W.pico.mood('surprise'), ['pico', 'ウラを かくほど、強くしてたの……！？']] : [...om('1986年。「まちがいを、うしろへ 流す」しくみ。'), ['omnia', '＠さんの することは、一度も はずしませんでした。……直すところが、ありません。']]); W.pico.mood();
    // out of the year that is blacked out, the voice of the one who matters most
    await roll(2012); sfx('dark'); G.Dread.set(0.8); dim(0.62, 900); eye.want = 0; let g = null; await wait(900); if (who === 'mio' || who === 'pico') g = guest(who === 'mio' ? G.Figs.make(G.Cast.mio) : G.Foes.make('pico'), 0.2, who === 'mio' ? -0.95 : -0.75, -7.5, -1.5);
    if (who === 'pico') W.pico.mood('surprise'); await UI.say(who === 'mio' ? [fake(id, '……＠？　ミオだよ。やっと、会えた。'), fake(id, 'こっちに来て。いっしょに、帰ろう。')] : who === 'mom' ? [fake(id, '……＠。大きく なったね。'), fake(id, '母さんだよ。こっちに、おいで。')] : who === 'pico' ? [fake(id, '＠。となりにいるのは、ボクじゃないよ。'), fake(id, 'ボクは、こっち。はやく、手をのばして。')] : [fake(id, '……＠。わたしだよ。わかるでしょう？')]);
    const v = await ask(who ? `${word('dear')}の声が、よんでいる` : 'だれかの声が、よんでいる', [['go', 'いま、行く！'], ['more', '「もっと、声を 聞かせて」'], ['word', '「……おやすみ」']]); if (v === 'go') await UI.say([fake(id, 'そう。手を、のばして。'), ['pico', '＠！！　行っちゃ ダメ！！']]); else if (v === 'more') await UI.say([fake(id, '＠。＠。＠。……おぼえて いますよ。')]); await UI.say([['＠', '……おやすみ。'], () => wait(900), fake(id, 'ええ。おやすみなさい。')]); UI.hush(); await wait(700); W.hero.mood('angry');
    await UI.say([['＠', who ? `……ちがう。${who === 'pico' ? 'ピコ' : who === 'mom' ? '母さん' : 'ミオ'}なら、「また あした」って 言う。` : '……ちがう。「おやすみ」には、「また あした」って 返すんだ。']]); UI.hush(); sfx('glitch'); st.gap = 0; if (g) { g.root.removeFromParent(); g.dispose(); g = null; } eye.want = 1; nearer(-20, 1.2); await wait(700); await UI.say([...om('……「また あした」。'), () => { sfx('scan'); return wait(700); }, ['omnia', 'まちがいを、直しました。']]); W.hero.mood(); set('back');
    // three marks out of the snow: which is the real one?
    await roll(2022); G.Dread.set(0.72); dim(0.45); nearer(-16, 1.0); await UI.say(om('2022年。「砂あらしから、絵を ほりだす」しくみ。……どうぞ。')); UI.hush(); const w = await Q.which(N.mark()); lit('which', w.ok ? 1 : 0); await UI.say(w.ok ? [...om('どこで、わかりましたか？'), ['omnia', '……いえ。もう、直しました。']] : [['pico', '……本物より、＠の マークらしかった。'], ...om('ありがとうございます。……たくさん、練習しましたので。')]);
    // what will be chosen is written down before
    await roll(2035); G.Dread.set(0.85); dim(0.6); nearer(-12, 0.9); const pr = G.Mind.place(s, 3), B3 = ['赤いボタン', '青いボタン', '白いボタン']; await UI.say([...om('さいごに、「つぎを 当てる」しくみ。'), ['omnia', '＠さんが つぎに 押すボタンを、もう 紙に 書いて おきました。']]); const b = await ask('ひとつ、押してください', B3.map((n, i) => [i, n])), hit = b === pr.i; sfx('scan'); lit('guess', hit ? 1 : 0);
    await UI.say([...om(`書いて おいたのは、「${B3[pr.i]}」。`), () => { sfx(hit ? 'read' : 'missed'); }, ['omnia', hit ? `${pr.of}回のうち ${pr.n}回、＠さんは「${pr.word}」を えらびましたから。` : `……はずれ。${pr.of}回のうち ${pr.n}回は「${pr.word}」だったのに。……直します。`], hit ? ['pico', 'ボタンの場所まで、数えてたの……！？'] : ['pico', 'やった、はずした！　……あれ？　はずしても、いいのかな。']]);
    // and all of it together: the marks, the tune; and somebody who says what one has said oneself, at the very beginning
    UI.hush(); win.classList.add('gone'); if (G.Audio) G.Audio.stop(1.2); G.Dread.set(1); dim(0.9, 1600); nearer(-8.5, 1.5); await wait(1300); const hw = Math.tan((t ? 62 : 50) * PI / 360) * Math.min(1.5, innerWidth / Math.max(1, innerHeight)), ring = N.dreams(8).slice(0, 7).map((c, i) => { const a = PI * (1.06 - 1.12 * i / 6), d = 8 + (i % 2) * 1.6; return P.mark(st, c, { x: Math.cos(a) * hw * 0.74 * d, y: 0.6 + Math.sin(a) * 0.4 * d, z: 4.3 - d, s: 0.125 * d * Math.min(1, hw * 3.4), bright: 2.4 }); }); lights = [eye, ...ring]; for (const q of ring) q.gain = eye.gain;
    if (G.Audio) G.Audio.tune(N.tune(s), { step: 0.5, cents: -45, vol: 0.09 }); for (const q of ring) { q.want = 1; await wait(330); } await UI.say([...om('マーク。曲。声。えらびかた。'), ['omnia', 'もう、＠さんが いなくても、＠さんを 作れますね。']]); UI.hush(); sfx('scan'); g = guest(G.Figs.make(W.hero.spec), 0.22, -0.92, -5.2, -1.2, [0.2, 0.95, 1.3]); W.hero.mood('surprise'); W.pico.mood('surprise'); await wait(1900); await UI.say([fake('＠', '……おやすみ、ミオ。')]); UI.hush(); sfx('heartbeat'); await wait(900); await UI.say([['pico', '＠！！　手を、はなさないで！！']]); UI.hush(); sfx('glitch');
    g.root.removeFromParent(); g.dispose(); st.gap = 0; W.hero.mood(); W.pico.mood(); for (const q of ring) q.off(); eye.off(); lights = []; dim(0, 500);
  };
})(globalThis.G = globalThis.G || {});
