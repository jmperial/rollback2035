// The same set of pictures each time, to compare one version of the drawing code with another:
//   node views.js <folder> [pr] [w h] [name…]      (PLAIN=1: the simplest way of drawing)
// Everything that runs on chance or on the clock is held fixed.
const L = require('./lib.js'), fs = require('fs');
const V = {
  title: `M.run(); await until(() => document.getElementById('title'));`,
  pod: `st0({}); await M.go('tokyo', [0.4, 24.6, 3.14]); W.on = false; const h = W.hero, k = F.make(G.Cast.kinton); k.root.position.set(-1.2, 0, 23.4); k.root.rotation.y = 0.7; M.st.scene.add(k.root); (M.st.guests = M.st.guests || []).push(k); k.set('talk'); W.put(0.35, 24.9, 3.6); C.use(() => C.on(M.st, k, h, {})); UI.text && 0;`,
  street35: `st0({ intro: 1 }); await M.go('tokyo', [0.4, 8, 3.14]); await S.arrive(false); M.st.foes.forEach(f => { f.shy = true; });`,
  gate35: `st0({ intro: 1 }); await M.go('tokyo', [0.6, -30, 3.14]); await S.arrive(false); M.st.foes.forEach(f => { f.shy = true; });`,
  street: `st0({ intro: 1, mack1: 1, keeper: 1, left: 1, tunnel: 1, ned: 1, rosie: 1 }); await M.go('london', [0.5, 14, 3.14]); await S.arrive(false); M.st.foes.forEach(f => { f.shy = true; });`,
  quay: `st0({ intro: 1, mack1: 1, keeper: 1, left: 1, tunnel: 1, ned: 1, rosie: 1 }); await M.go('london', [-12.2, 25.2, -2.6]); await S.arrive(false); M.st.foes.forEach(f => { f.shy = true; });`,
  square: `st0({ intro: 1, mack1: 1, keeper: 1, left: 1, tunnel: 1, ned: 1, rosie: 1 }); await M.go('london', [0, -14, 3.14]); await S.arrive(false); M.st.foes.forEach(f => { f.shy = true; });`,
  talk: `st0({ intro: 1, mack1: 1, keeper: 1, left: 1, tunnel: 1, ned: 1, rosie: 1 }); await M.go('london', [1.4, 7.4, 1.0]); await S.arrive(false); W.on = false; M.st.foes.forEach(f => { f.shy = true; }); const p = M.st.people.find(p => p.id === 'rosie') || M.st.people[0]; W.put(p.fig.root.position.x - 1.2, p.fig.root.position.z + 0.7, Math.atan2(1.2, -0.7)); p.fig.set('talk'); C.use(() => C.on(M.st, p.fig, W.hero, {}));`,
  hall: `st0(ALL); await M.go('hall', [0, 8, 3.14]); await S.arrive(false); M.st.foes.forEach(f => { f.shy = true; });`,
  engine: `st0(Object.assign({ hall1: 1 }, ALL)); await M.go('hall', [0.6, -10.5, 3.14]); await S.arrive(false); M.st.foes.forEach(f => { f.shy = true; });`,
  fight: `st0({ intro: 1, mack1: 1, keeper: 1, left: 1, tunnel: 1, ned: 1, rosie: 1 }); await M.go('london', [0, 14, 3.14]); G.Walk.on = true; B.fight(['gearrat', 'lampman'], {}); await until(() => document.querySelector('.cmds'), 20000);`,
  who: `await G.Main.go; M.run(); await until(() => document.getElementById('title')); [...document.querySelectorAll('#title button')].find(b => b.textContent.includes('登場人物')).click(); await until(() => document.getElementById('who')); await nap(500);`,
};
(async () => {
  const [dir, pr, w, h, ...names] = process.argv.slice(2), list = names.length ? names : Object.keys(V); fs.mkdirSync(dir, { recursive: true });
  for (const n of list) {
    const g = await L({ w: +(w || 390), h: +(h || 844) }); await g.p.addInitScript(`(() => { let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(); try { localStorage.setItem('rollback2035-config-v1', JSON.stringify({ q: 2, speed: 0, sound: 0 })); } catch (e) {} window.ROLLBACK_TEST = async G => { document.getElementById('cover').classList.add('off'); window.done = 0; const M = G.Main, S = G.Story, W = G.Walk, B = G.Battle, UI = G.UI, C = G.Cam, F = G.Figs, R = G.Gfx; M.maxDt = 0.2; M.testPr = ${pr || 1}; if (${process.env.PLAIN ? 1 : 0}) R.plain = true; M.quality(); const nap = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms) => { const t = Date.now() + (ms || 30000); while (Date.now() < t) { if (f()) return true; await nap(60); } throw new Error('waited too long'); };
      const st0 = (f, o) => { const s = G.state = G.newState('レン', 0); Object.assign(s.flags, f); Object.assign(s.inv, { rod1: 1, suit1: 1, gel: 4, cell: 1 }); s.lv = 3; Object.assign(s, o); G.healAll(s); M.live = true; return s; }; const ALL = { intro: 1, mack1: 1, keeper: 1, left: 1, tunnel: 1, ned: 1, rosie: 1, babbage: 1, organ: 1, doors: 1 };
      (async () => { ${V[n]} await nap(250); M.hold = true; const st = M.st, d = 1 / 30; G.time = 40; for (let i = 0; i < 45; i++) { G.tickClock(d); if (B.on) B.update(d); else if (st.act) st.act(d); else W.update(d); st.update(d, W.hero && W.hero.root.parent === st.scene ? W.hero.root.position : new THREE.Vector3()); C.update(d); if (st.L) st.L.face(!B.on && !W.on && C.of, C.p, C.l, d); } { const L = [W.hero, W.pico, ...(st.guests || []), ...st.people.map(p => p.gone ? null : p.fig)]; if (B.on ? C.of : !W.on && !st.act) C.part(L); else C.whole(L); } R.fade.k = 0; R.render(0.02); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); })().then(() => { window.done = 1; }, e => { window.done = 'ERR ' + (e && e.stack || e); }); };`);
    await g.open(); const T1 = Date.now() + 55000; let d = 0; while (Date.now() < T1 && !d) { d = await g.ev(() => window.done); if (!d) await g.p.waitForTimeout(120); } await g.p.waitForTimeout(150); await g.shot(`${dir}/${n}.png`); console.log(n, d, g.errs.filter(e => !/KHR_par/.test(e)).slice(0, 4).join('\n')); await g.close();
  }
})();
