/* The frame of the game: the loop, going from place to place, the quality of the picture, saving, the title. */
(function (G) {
  'use strict';
  const UI = G.UI, R = G.Gfx, C = G.Cam, W = G.Walk, B = G.Battle, F = G.Figs, $ = UI.$, el = UI.el, esc = UI.esc, M = G.Main = { st: null, live: false, busy: false };
  const sfx = k => G.Audio && G.Audio.sfx(k), cover = $('cover'); G.LOG = []; G.LOG.push = function (e) { Array.prototype.push.call(this, e); if (this.length > 90) this.splice(0, 30); };

  // ---------------------------------------------------------------- the picture: starts at its best, and steps down if this device cannot keep up
  const STEPS = [[2, 0], [2, 1.6], [2, 1.3], [1, 1.25], [1, 1], [0, 0.9]], perf = { n: 0, sum: 0, cool: 4, lv: 0, before: 0, fixed: false };
  const size = () => { R.resize(Math.max(1, window.innerWidth), Math.max(1, window.innerHeight)); if (M.st) { R.setScene(M.st.scene); R.applyLook(M.st.look); if (M.hold) R.render(0); } };
  const step = () => { const q = G.cfg.q, s = q === 2 ? STEPS[0] : q === 1 ? STEPS[3] : STEPS[perf.lv]; R.q = s[0]; R.forcePr = M.testPr || (s[1] ? Math.min(s[1], window.devicePixelRatio || 1) : 0); };
  M.size = () => { step(); size(); }; M.quality = () => { perf.lv = 0; perf.fixed = false; perf.cool = 3; perf.n = perf.sum = 0; step(); size(); };
  function watch(real) {
    if (G.cfg.q >= 0 || perf.fixed || M.busy || G.FAST) return; perf.sum += real; if (++perf.n < 50) return; const ms = perf.sum / perf.n * 1000; perf.n = perf.sum = 0; if (perf.cool > 0) { perf.cool--; return; }
    // (a phone that saves power shows 30 pictures a second whatever they cost: if a lighter picture is no faster, go back)
    if (perf.before && ms > perf.before * 0.94 && ms > 30 && ms < 37) { perf.lv = perf.from; perf.fixed = true; step(); size(); return; }
    if (ms > 23.5 && perf.lv < STEPS.length - 1) { if (!perf.before) perf.from = perf.lv; perf.before = ms; perf.lv++; perf.cool = 2; step(); size(); }
  }

  // ---------------------------------------------------------------- the loop
  let last = 0, tick = 0, shutNow = false; const zero = new THREE.Vector3();
  // everybody who might stand in the way of a picture
  M.folk = st => [W.hero, W.alone ? null : W.pico, ...(st.guests || []), ...st.people.map(p => p.gone ? null : p.fig)];
  function frame(now) {
    requestAnimationFrame(frame); const real = Math.min(0.25, Math.max(0.001, (now - last) / 1000)); last = now; if (document.hidden || R.lost) return; if ((R.fade.k > 0.5) !== shutNow) $('game').classList.toggle('shut', shutNow = !shutNow); const dt = Math.min(M.maxDt || 0.05, real) * (G.speed || 1); G.tickClock(dt); const st = M.st; if (!st || M.hold) return; const S = G.state;
    if (B.on) B.update(dt); else if (st.act) st.act(dt); else W.update(dt); st.update(dt, W.hero && W.hero.root.parent === st.scene ? W.hero.root.position : zero); C.update(dt); { const L = M.folk(st); if (B.on ? C.of : !W.on && !st.act) C.part(L); else C.whole(L); } if (st.L) st.L.face(!B.on && !W.on && C.of, C.p, C.l, dt); UI.marks(dt); watch(real); R.render(dt); /* (a change of size empties the picture: it comes before the drawing) */ G.Guard.tick(real); G.Dread.tick(real);
    if (M.live && S) { S.play += Math.min(0.1, real); if (W.on && st.id === 'tokyo') S.drain = (S.drain || 0) + Math.min(0.1, real); } tick += real; if (tick > 0.09) { tick = 0; if (S && !M.ownCount) UI.count(G.awakeNow(S)); UI.data(S && M.live && S.flags.ask && !S.flags.free ? G.Mind.of(S).n : 0); }
  }

  // a change of face says itself once more beside the head; not where it is meant to be frightening
  const FELT = { surprise: 'bang', awe: 'spark', happy: 'ray', pout: 'cross', dot: 'drop' }; F.felt = (f, e, mark) => { const k = mark === undefined ? FELT[e] : mark; if (!k || M.busy || M.hold || !M.st || G.Dread.k > 0.3 || G.Dread.want > 0.35) return; UI.mark(f, k); };

  // ---------------------------------------------------------------- from place to place
  function leave(st) { W.on = false; W.act = null; UI.unmark(); for (const f of [W.hero, W.pico]) if (f) f.root.removeFromParent(); for (const p of st.people) { p.fig.root.removeFromParent(); p.fig.dispose(); } for (const q of st.foes) { q.m.root.removeFromParent(); q.m.dispose(); } for (const f of st.guests || []) { f.root.removeFromParent(); f.dispose(); } for (const f of [st.mio, st.twin]) if (f) { f.root.removeFromParent(); f.dispose(); } if (G.Audio && G.Audio.rain) G.Audio.rain(0); st.dispose(); R.gl.renderLists && R.gl.renderLists.dispose(); }
  M.progress = k => { cover.style.setProperty('--k', Math.round(k * 100) + '%'); };
  // the figures a place needs, one after another where nothing is to be seen meanwhile
  M.load = async function (ids, bar) { const L = [...new Set(ids)]; let n = 0; if (bar) M.progress(0.06); await Promise.all(L.map(i => F.load(i).then(() => { n++; if (bar) M.progress(0.06 + 0.9 * n / L.length); }))); };
  // something to be fetched: where the line is down, it is said, and tried until the line is back
  M.again = async function (get) {
    const p = cover.querySelector('p'), was = p.textContent, shut = cover.classList.contains('off'); for (let k = 0; ; k++) try { const v = await get(); if (k > 1) { p.textContent = was; if (shut) cover.classList.add('off'); } return v; } catch (e) { if (k > 40 && !M.st) throw e; if (k > 0) { cover.classList.remove('off'); p.textContent = '電波が とどきません。つながると、自動で つづきます'; } await new Promise(r => setTimeout(r, Math.min(4000, 900 * (k + 1)))); }
  };
  // id: the place; at: [x, z, ry]; o: { col, out, in, keep (stay dark), noFill }
  M.go = async function (id, at, o) {
    o = o || {}; M.busy = true; W.on = false; UI.act(null); const S = G.state, first = !M.first, fd = R.fade, shut = fd.k > 0.99, col = o.col || (M.st && shut ? fd.c : UI.DARK), same = col.every((v, i) => Math.abs(v - fd.c[i]) < 0.01);
    // (the curtain may be down already; then only its colour changes, if it does)
    M.first = true; if (!M.st) { fd.k = 1; fd.c = col; } else if (!shut) await UI.fade(1, o.out === undefined ? 420 : o.out, col); else if (!same) await UI.fade(1, 420, col); M.hold = true;
    if (!G.FAST && !first) await UI.wait(40);      // (what has just been written on the curtain is painted before the work begins, which lets nothing else happen)
    const need = (o.cast || G.Story.cast(id, S)).concat(o.solo ? [] : ['hero' + S.look, 'pico']);
    // (the sheet that says "loading" belongs to the first place alone. From then on the colour of the change stays, and that is all there is to be seen; if it takes long, a small ring in the corner says that it goes on)
    const late = first ? null : UI.late(); await M.again(() => M.load(need, first));
    const old = M.st; if (old) leave(old); W.slow = 1; $('game').classList.remove('last7'); F.rest(need.map(i => (G.Cast[i] && G.Cast[i].model) || i)); const st = G.Stages[id](S); M.st = st; st.fx = new G.Fx(st); R.setScene(st.scene); R.applyLook(st.look); UI.goal(null); if (!o.solo) { W.party(S); if (!o.noFill) G.Story.fill(st, S); W.enter(st, at || (st.spawn && st.spawn.start) || [0, 0, 0]); }
    // everything is made ready behind the curtain: the shade of the buildings, shaders, pictures
    R.bake(st.scene, st.bounds); try { await Promise.race([R.compile(st.scene), new Promise(r => setTimeout(r, 6000))]); } catch (e) { /* ignore */ }
    for (let i = 0; i < 2; i++) { G.tickClock(0.02); if (!o.solo) W.update(0.02); st.update(0.02, o.solo ? zero : W.hero.root.position); C.update(0.02); R.render(0.02); } if (late) late.remove(); M.hold = false; if (!o.solo) S.stage = id; perf.n = perf.sum = 0; perf.cool = Math.max(perf.cool, 1); M.busy = false; if (!cover.classList.contains('off')) { M.progress(1); await UI.wait(120); cover.classList.add('off'); }
    if (!o.solo && !G.FAST) setTimeout(() => { if (M.st === st && M.live && id !== 'tunnel' && !(navigator.connection || {}).saveData) F.bring(G.Story.next(id, G.state)); }, 2500);
    if (o.ready) await o.ready(st); if (!o.keep) await UI.fade(0, o.in === undefined ? 600 : o.in); return st;
  };

  // ---------------------------------------------------------------- saving: in this browser at once, and to the person's own account when the page has one. The newest wins
  const Cloud = { doc: null, seen: null, busy: false, next: null, off: false, good: false };
  M.save = function () { const S = G.state; if (!S || !M.live) return false; if (M.st && M.st.id === S.stage) S.at = [+W.x.toFixed(2), +W.z.toFixed(2), +W.ry.toFixed(2)]; /* (else the story has said where: the last pictures are taken elsewhere) */ S.t = Date.now(); const a = G.save(S); M.mem = G.serialize(S); push(JSON.parse(M.mem)); return a || Cloud.good; };
  // (where the browser keeps nothing it is the account that counts: one waits for its answer)
  M.saveSure = async function () { if (M.save()) return true; for (let i = 0; i < 60 && (Cloud.busy || Cloud.next); i++) await new Promise(r => setTimeout(r, 100)); return Cloud.good; };
  // where a save stays: 'home' the person's account; 'here' this browser; 'short' this browser, until it is closed (so iPhone and Safari treat a page in the frame of another site); 'none' nowhere; '' not known yet
  M.keeps = function () { const no = Cloud.err && !Cloud.good; if (Cloud.doc && !no) return 'home'; if (!Cloud.off && !no) return ''; const k = 'rollback2035-try'; let ok = false; try { localStorage.setItem(k, '1'); ok = localStorage.getItem(k) === '1'; localStorage.removeItem(k); } catch (e) { /* ignore */ } if (!ok) return 'none'; const u = navigator.userAgent; if (!/AppleWebKit/.test(u) || /Chrome|Chromium|Android/.test(u)) return 'here'; return window.self !== window.top ? 'short' : navigator.standalone ? 'here' : 'week'; };
  async function push(o) { if (!Cloud.doc) { Cloud.wait = o; return; } if (Cloud.busy) { Cloud.next = o; return; } Cloud.busy = true; try { const old = Cloud.seen, body = { v: 1, t: o.t, run: o.run || '', save: JSON.stringify(o) }; if (old && old.run && old.run !== body.run) body.prev = old.save; else if (old && old.prev) body.prev = old.prev; await Cloud.doc.set(body); Cloud.seen = body; Cloud.good = true; } catch (e) { Cloud.good = false; Cloud.err = String(e && e.message || e); } Cloud.busy = false; if (Cloud.next) { const n = Cloud.next; Cloud.next = null; push(n); } }
  async function cloud() {
    try {
      const c = window.claude; if (!c || !c.use) return; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return; const doc = db.doc('data/users/' + id + '/save'); let snap = await doc.get(); for (let i = 0; i < 4 && snap.metadata && snap.metadata.fromCache && !snap.exists; i++) { await new Promise(r => setTimeout(r, 2500)); snap = await doc.get(); } if (snap.metadata && snap.metadata.fromCache && !snap.exists) return;
      Cloud.seen = snap.exists ? Object.assign({}, snap.data()) : null; Cloud.doc = doc; const w = Cloud.wait; Cloud.wait = null; if (w && (!Cloud.seen || w.t > (Cloud.seen.t || 0))) push(w);
    } catch (e) { Cloud.err = String(e && e.message || e); } finally { Cloud.off = !Cloud.doc; if (M.onCloud) M.onCloud(); }
  }
  // ---------------------------------------------------------------- passing the game on. The page does without the platform's own row of buttons (the picture has the whole screen), so the one that is needed stands on the title: it opens the sheet in which the owner says who may play
  const Share = M.share = { s: null, c: null };
  async function sharing() { try { const c = window.claude, ui = c && c.use ? await c.use('ui') : null; if (!ui || !ui.share) return; Share.c = await ui.share({ change(s) { Share.s = s; if (s && s.open) Share.up = true; if (M.onShare) M.onShare(); } }); if (M.onShare) M.onShare(); } catch (e) { Share.err = String(e && e.message || e); } }
  M.pass = async function () { const s = Share.s; if (!s || !Share.c) return; if (s.disabled) { sfx('ng'); UI.toast(s.disabled); return; } sfx('ok'); const no = () => UI.toast('いまは 開けませんでした'); Share.up = false; try { await Share.c.set({ open: true }); if (s.action === 'copy') UI.toast('リンクを コピーした', 'gold'); else setTimeout(() => { if (!Share.up) no(); }, 4000); } catch (e) { no(); } };
  M.cloud = Cloud; M.saved = () => [G.load(), M.mem ? G.parseSave(M.mem) : null, /* (a browser that keeps nothing: at least as long as the page is open) */ Cloud.seen && Cloud.seen.save ? G.parseSave(Cloud.seen.save) : null].filter(Boolean).sort((a, b) => (b.t || 0) - (a.t || 0))[0] || null;

  // ---------------------------------------------------------------- the title: the crossing at noon, the two of them with their backs to us, and the tower
  const where = s => ({ tokyo: '東京　2045年', london: 'ロンドン　1843年', hall: '機械工房　1843年', manchester: 'マンチェスター　1950年', lab: '計算機研究室　1950年', newyork: 'ニューヨーク　1997年', board: '塔の35階　1997年', menlo: 'メンロパーク　1998年', cards: '町の図書館　1998年', pages: '検索の部屋　1998年', view: 'マウンテンビュー　2017年', theatre: '劇場　2017年', frisco: 'サンフランシスコ　2023年', raters: '採点室　2023年', lab12: '研究室　2012年', top: 'オムニアの塔', white: '白い図書館', class25: '2025年の 教室' }[s.stage] || '');
  // (while one looks at it, whatever comes after the first button is fetched)
  const ahead = () => { const s = M.saved(); F.load(s && !s.old ? G.Story.cast(G.Story.where(s), s).concat('hero' + s.look) : ['kinton', 'mack', 'hero0', 'hero1']).catch(() => { }); };
  M.title = async function () {
    M.live = false; M.ownCount = false; W.alone = false; $('game').classList.remove('count'); G.Dread.set(0); UI.goal(null); UI.act(null); const s0 = M.saved(), S = G.state = s0 ? G.parseSave(JSON.stringify(s0)) : G.newState('レン', 0); S.stage = 'tokyo'; await M.go('tokyo', [-0.42, 17.5, Math.PI], { noFill: true, keep: true, cast: ['mio'], col: R.fade.k > 0.98 ? R.fade.c : undefined }); const st = M.st; W.on = false; UI.mood('title'); if (G.Audio) G.Audio.play('title'); W.pico.flash(0); W.pico.root.position.set(0.55, 0, 17.9);
    // the two before the tower: they look back at whoever holds the phone, and from time to time up at what awaits them
    { let q = 1, u = 0, was = 1; const place = () => { W.hero.root.rotation.y = 2.86 - 0.52 * q; W.hero.look = [-0.9 * q, 0.06 * q - 0.24 * (1 - q)]; W.pico.root.rotation.y = -2.96 + 2.6 * q; }, face = b => { W.hero.set(b ? 'back' : 'idle').mood(b ? 'smile' : ''); W.pico.mood(b ? 'smile' : ''); }; place(); face(1); st.ups.push(dt => { u += dt; const b = u % 15 > 10.5 ? 0 : 1; q = G.damp(q, b, 2.6, dt); place(); if (b !== was) { was = b; face(b); } }); }
    C.use(() => { const t = G.time * 0.16, tall = C.tall(); return tall ? { p: [0.06 + Math.sin(t) * 0.14, 0.62 + Math.sin(t * 0.7) * 0.06, 21.7], l: [0.0, 2.55, 0], fov: 54, k: 0.0 } : { p: [1.2 + Math.sin(t) * 0.4, 0.75, 21.4], l: [0.9, 2.3, 0], fov: 44, k: 0 }; }); void st;
    // (after the settings, or when somebody thinks better of it, the buttons are simply there again: the place behind them still stands)
    for (; ;) {
      const pick = await new Promise(res => {
        const root = el('div', '', `<h1 aria-label="ロールバック2035"><span>ロールバック</span><b>2<i class="stop"></i>35</b></h1><p class="sub">${esc(G.SUBTITLE)}</p><nav></nav><p class="foot">この物語はフィクションです。<br>実在の人物・団体とは関係ありません。</p>`); root.id = 'title'; const nav = root.querySelector('nav'), row = el('div', 'row'); let ix = 0, list = [];
        const done = v => { if (!UI.top(h)) return; sfx('ok'); UI.pop(h); root.remove(); M.onCloud = M.onShare = null; res(v); }, hl = () => list.forEach((b, i) => b.classList.toggle('on', i === ix && !$('game').classList.contains('touch')));
        const build = () => { nav.replaceChildren(); row.replaceChildren(); list = []; const s = M.saved(), f = s && s.flags || {}, q = Share.c && Share.s, no = s && M.keeps() !== 'none' ? '' : { short: 'ブラウザを閉じると、セーブは 消えることがあります', week: '7日 開かないと、セーブは 消えることがあります', none: 'この設定の ブラウザでは、セーブが のこりません' }[M.keeps()], add = (p, v, html, cls, fn) => { const b = el('button', cls || '', html); b.type = 'button'; b.addEventListener('click', e => { if (!UI.echo(e)) (fn || (() => done(v)))(e); }); p.appendChild(b); list.push(b); return b; }; if (s) { add(nav, 'load', `${f.end1 && !f.end2 ? 'つづきの お話へ' : 'つづきから'}<small>${f.end2 ? 'ぜんぶ クリア　' : f.end1 ? '本編 クリア　' : ''}${esc(s.name)}　Lv ${s.lv}　${f.end1 ? '' : esc(where(s)) + '　'}${G.Menu.hm(s.play || 0)}${no ? '<br>' + no : ''}</small>`, s.old ? '' : 'main'); if (s.old) add(nav, 'new', 'はじめから<small>物語が 新しくなりました。こちらが おすすめ</small>', 'main'); else add(nav, 'new', 'はじめから'); } else add(nav, 'new', 'はじめる' + (no ? `<small>${no}</small>` : ''), 'main'); add(row, 'who', '登場人物'); add(row, 'set', '設定'); if (q) { const b = add(row, '', q.access === 'owner' ? '公開する' : '共有', q.badge ? 'dot' : '', M.pass); if (q.disabled) b.setAttribute('aria-disabled', 'true'); } row.classList.toggle('three', !!q); nav.appendChild(row); hl(); const won = root.querySelector('.hana'); if (won) won.remove(); if (f.end1) root.querySelector('h1').insertAdjacentHTML('beforeend', G.Story.flower()); /* (the flower a teacher draws beside good homework: this one has been to the end) */ };
        let shown = ''; const again = () => { const q = Share.c && Share.s, k = q ? [q.access, !!q.disabled, !!q.badge].join() : ''; if (k !== shown) { shown = k; build(); } };      // (not at every small change: a button that is being pressed must stay where it is)
        const h = UI.push({ onKey: (k, r) => { if (r) return; if (k === 'up' || k === 'left') { ix = (ix + list.length - 1) % list.length; sfx('move'); hl(); } else if (k === 'down' || k === 'right') { ix = (ix + 1) % list.length; sfx('move'); hl(); } else if (k === 'a') list[ix].click(); } }); $('layer').appendChild(root); M.onCloud = build; M.onShare = again; build(); again(); UI.fade(0, 900); setTimeout(ahead, 1200); if (G.FAST && G.autoTitle) { const v = G.autoTitle(); if (v) setTimeout(() => done(v), 0); }
      });
      if (pick === 'set') { await G.Menu.settings(); continue; } if (pick === 'new' && M.saved() && !(await UI.confirm('はじめから遊ぶと、いまのセーブは消えます。', 'はじめから遊ぶ', 'やめる'))) continue; return pick;
    }
  };
  // one game, from where it begins until somebody goes back to the title: out of the menu, or because it is over (M.home; that may be while the first scene is still running)
  const game = async go => { G.LOG.length = 0; const out = new Promise(r => { M.toTitle = r; }); await Promise.race([out, go().then(() => out)]); M.live = false; };
  M.home = () => { W.on = false; M.left = M.st; if (M.toTitle) M.toTitle(); };
  M.run = async function () {
    for (; ;) {
      const v = await M.title();
      if (v === 'who') { await G.Who.open(); continue; }
      if (v === 'new') await game(() => G.Story.begin()); else { const s = M.saved(); if (!s) continue; await game(() => M.resume(s)); }
    }
  };
  M.resume = async function (S) { G.state = S; for (const k of ['hp', 'mp']) S[k] = Object.assign({ hero: 1, pico: 1 }, S[k]); G.Story.mend(S); M.live = true; await G.Story.resume(S); };

  // ---------------------------------------------------------------- buttons while walking
  G.onButton = async k => { if (!W.on || M.busy || B.on) return; if ((k === 'a' || k === 'tap') && UI.soon()) return; if ((k === 'a' || k === 'tap') && W.act) { const f = W.act.fn; sfx('ok'); f(); } else if (k === 'b') { W.on = false; UI.restInput(); const r = await G.Menu.open(); if (r === 'title') { M.home(); return; } W.on = true; } };

  // ---------------------------------------------------------------- start
  M.boot = async function (data) {
    UI.loadCfg(); if (G.Audio) G.Audio.setOn(G.cfg.sound); UI.bindInput(); R.q = 2; await G.Guard.boot(M); step(); size(); let t = 0; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(size, 120); });
    try { await Promise.race([Promise.all(['400 40px "Dela Gothic One"', '400 20px "Yusei Magic"', '700 18px "Zen Maru Gothic"'].map(f => document.fonts.load(f, 'ロールバック2035さいごの停止ボタン'))), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* ignore */ }
    requestAnimationFrame(n => { last = n; frame(n); }); cloud(); sharing(); if (window.ROLLBACK_TEST) { await window.ROLLBACK_TEST(G); return; } const s = data && data.state && G.parseSave(JSON.stringify(data.state)); if (s) await game(() => M.resume(s)); await M.run();
  };
  const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) try { hot.snapshot(() => { if (M.live && G.state && W.on) M.save(); return { state: M.live ? G.state : null }; }); } catch (e) { /* ignore */ }
  M.start = () => { const go = d => { M.boot(d || {}).catch(e => { M.failed = String(e && e.stack || e); cover.classList.remove('off'); cover.querySelector('p').textContent = 'うまく始められませんでした。ページを開きなおしてください'; }); }; if (hot && hot.ready) hot.ready(go); else go((hot && hot.data) || {}); };
})(globalThis.G = globalThis.G || {});
