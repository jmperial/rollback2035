// Look at a place from anywhere:  node peek.js <file prefix> <place> <pr> "x,y,z,tx,ty,tz[,fov]" …       (PLAIN=1: the simplest way of drawing)
const L = require('./lib.js');
(async () => {
  const [out, place, pr, ...views] = process.argv.slice(2), g = await L({ w: 390, h: 844 });
  await g.p.addInitScript(`(() => { let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(); try { localStorage.setItem('rollback2035-config-v1', JSON.stringify({ q: 2, speed: 0, sound: 0 })); } catch (e) {} window.ROLLBACK_TEST = async G => { document.getElementById('cover').classList.add('off'); window.done = 0; const M = G.Main, S = G.Story, R = G.Gfx; M.maxDt = 0.2; M.testPr = ${pr}; if (${process.env.PLAIN ? 1 : 0}) R.plain = true; M.quality(); const s = G.state = G.newState('レン', 0); Object.assign(s.flags, { intro: 1, mack1: 1, keeper: 1, left: 1, tunnel: 1, ned: 1, rosie: 1, babbage: 1, organ: 1, doors: 1 }); G.healAll(s); M.live = true;
    (async () => { await M.go('${place}', null); await S.arrive(false); M.st.foes.forEach(f => { f.shy = true; }); M.hold = true; R.fade.k = 0; document.getElementById('ui') && (document.getElementById('ui').style.display = 'none'); })().then(() => { window.done = 1; }, e => { window.done = 'ERR ' + (e && e.stack || e); }); };`);
  await g.open(); const T1 = Date.now() + 50000; let d = 0; while (Date.now() < T1 && !d) { d = await g.ev(() => window.done); if (!d) await g.p.waitForTimeout(120); }
  for (let i = 0; i < views.length; i++) { await g.ev(v => { const R = window.G.Gfx, c = R.camera, a = v.split(',').map(Number); c.position.set(a[0], a[1], a[2]); c.fov = a[6] || 45; c.updateProjectionMatrix(); c.lookAt(a[3], a[4], a[5]); R.render(0.02); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, views[i]); await g.shot(`${out}${i}.png`); }
  console.log(d, g.errs.filter(e => !/KHR_par/.test(e)).slice(0, 4).join('\n')); await g.close();
})();
