// Pages of the gallery of figures: node gallery.js <folder> [w h] [pr] ids…
const L = require('./lib.js'), fs = require('fs'); (async () => { const [dir, w, h, pr, ...ids] = process.argv.slice(2), g = await L({ w: +(w || 448), h: +(h || 997) }); fs.mkdirSync(dir, { recursive: true });
  await g.p.addInitScript(`try { localStorage.setItem('rollback2035-config-v1', JSON.stringify({ q: 2, speed: 0, sound: 0 })); } catch (e) {}`); await g.open(); await g.p.waitForSelector('#title', { timeout: 45000 }); await g.ev(v => { G.Main.testPr = v; G.Main.quality(); }, +(pr || 1.3)); await g.p.waitForTimeout(400);
  await g.p.click('text=登場人物'); await g.p.waitForSelector('#who', { timeout: 20000 }); await g.p.waitForTimeout(2500); for (let i = 0, n = +(ids[0] || 3); i < n; i++) { await g.shot(`${dir}/who${i}.png`); await g.ev(() => G.UI.press('right')); await g.p.waitForTimeout(3000); }
  console.log(g.errs.filter(e => !/KHR_par/.test(e)).slice(0, 4).join('\n')); await g.close(); })();
