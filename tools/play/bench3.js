// The machines of the third and fourth chapter, worked as a finger would, with a picture at every step: node bench3.js <search|many|link|map> <w> <h> out.png [dpr]
const L = require('./lib.js'), { execFileSync } = require('child_process'); (async () => {
  const [what, w, h, out, dpr] = process.argv.slice(2), S = process.env.SHOTS || require('os').tmpdir(), g = await L({ w: +w, h: +h, dpr: +(dpr || 1) }), p = g.p, tag = `${what}_${w}_${h}`, files = []; let n = 0;
  await p.addInitScript(`try { localStorage.setItem('rollback2035-config-v1', JSON.stringify({ q: 1, speed: 0, sound: 0 })); } catch (e) {} window.ROLLBACK_TEST = async G => { document.getElementById('cover').classList.add('off'); G.Main.testPr = 0.4; G.Main.quality(); const s = G.state = G.newState('レン', 0); Object.assign(s.flags, { intro: 1, ask: 1, gate: 1, mind: 1, tunnel: 1, ch1: 1, ada: 1, man: 1, burger: 1, home2: 1, ch2: 1 }); s.told = { food: 'omu', fear: 'dark', dear: 'mio' }; for (let i = 0; i < 14; i++) { G.Mind.pick(s, [0, 0, 2, 1][i % 4], 3); G.Mind.pace(s, 2100 + i * 60); } G.healAll(s); G.Main.live = true; await G.Main.go('${process.env.STAGE || 'manchester'}'); document.getElementById('game').classList.add('touch'); G.UI.mood('talk'); await new Promise(r => setTimeout(r, 400)); G.Main.hold = true; window.ready = 1; };`);
  await g.open(); for (let i = 0; i < 200 && !(await g.ev(() => window.ready)); i++) await p.waitForTimeout(100);
  const shot = async () => { const f = `${S}/b3_${tag}_${n++}.png`; await g.shot(f); files.push(f); }, wait = ms => p.waitForTimeout(ms), btns = () => p.locator('.panel .ctl button').allTextContents(), done = () => g.ev(() => !!window.R);
  const press = async t => { const b = typeof t === 'number' ? p.locator('.panel .ctl button').nth(t) : p.locator('.panel button', { hasText: t }).first(); await b.waitFor({ timeout: 12000 }); await p.waitForFunction(() => !document.querySelector('.held'), null, { timeout: 9000 }); const q = await b.boundingBox(); if (!q || q.height < 40 || q.y + q.height > +h + 1 || q.y < 0) console.log('!! small or outside:', t, JSON.stringify(q)); await b.tap(); };
  const tapAt = async (fx, fy) => { const q = await p.locator('.panel canvas').boundingBox(); await p.touchscreen.tap(q.x + q.width * fx, q.y + q.height * fy); };
  const text = () => g.ev(() => (document.querySelector('.panel .says') || {}).innerText || '');
  try {
    if (what === 'search') {
      await g.ev(() => { G.Bench.search().then(r => { window.R = r; }); }); await wait(400); await shot(); await press('やってみる'); await wait(500); await shot();
      // one game, always with the first move that is offered: the pieces are found by the same sums as the canvas uses
      for (let q = 0; q < 6; q++) { const b = await btns(); if (b.length) break; const cv = await p.locator('.panel canvas').boundingBox(), s = Math.min(cv.height - 14, cv.width * 0.64), u = s / 3, x0 = 4 / cv.width, at = i => [(4 + (i % 3 + 0.5) * u) / cv.width, ((cv.height - s) / 2 + (Math.floor(i / 3) + 0.5) * u) / cv.height]; void x0; for (const i of [8, 7, 6, 5, 4, 3, 2, 1, 0]) { await tapAt(...at(i)); await wait(60); } if (q === 0) await shot(); for (const i of [2, 1, 0, 5, 4, 3]) { await tapAt(...at(i)); await wait(50); } await wait(1500); await shot(); }
      await press('なぜ わかるの'); await wait(1700); await shot(); await press(0); await wait(1900); await shot(); await press(0); await wait(400); await shot();
      for (let q = 0; q < 2; q++) { for (let i = 0; i < 12; i++) { const t0 = await text(); await tapAt(0.03 + i * 0.085, 0.72); await wait(200); const t1 = await text(); if (i === 0) await shot(); if (/まん中の 枝|右の 枝|さあ、/.test(t1) && t1 !== t0) break; } await wait(900); await shot(); }
      await wait(1600); await shot(); await tapAt(0.5, 0.42); await wait(900); await shot(); for (let i = 0; i < 12 && !(await done()); i++) { const b = await btns(); if (b.length) { await shot(); await press(0); await wait(400); } await wait(1100); await shot(); if (/切る/.test(b.join())) await wait(600); }
    }
    if (what === 'many') {
      await g.ev(() => { G.Bench.many().then(r => { window.R = r; }); }); await wait(300); for (let i = 0; i < 40 && !(await done()); i++) { const b = await btns(); if (!b.length) { await wait(700); if (i % 2) await shot(); continue; } await shot(); await press(b.length === 2 ? (i % 2) : 0); await wait(500); }
    }
    if (what === 'link' || what === 'map') {
      await g.ev(w => { G.Bench[w]().then(r => { window.R = r; }); }, what); await wait(300); let same = 0;
      for (let i = 0; i < 90 && !(await done()); i++) {
        const b = await btns(), t = await text(), chips = await p.locator('.chips button').count();
        if (chips) { await shot(); const L = [['子犬', '犬', '猫'], ['東京', '日本', 'フランス'], ['父', '男', '女']][same++ % 3]; for (const w of L) await p.locator('.chips button', { hasText: new RegExp(`^${w}$`) }).tap(); await shot(); await wait(1500); await shot(); continue; }
        if (!b.length) { if (/さわって|あと /.test(t)) { if (i % 3 === 0 || /さわって/.test(t)) await shot(); for (const [fx, fy] of [[0.5, 0.17], [0.5, 0.53], [0.17, 0.51], [0.16, 0.2], [0.84, 0.2]]) { const t0 = await g.ev(() => document.querySelector('.panel .says').innerText); await tapAt(fx, fy); await wait(90); void t0; } await wait(520); continue; } await wait(600); if (i % 3 === 0) await shot(); continue; }
        await shot(); const again = b.findIndex(q => /もう1回/.test(q)); await press(again >= 0 && same < 3 ? again : again >= 0 ? 1 : 0); await wait(500);
      }
    }
    console.log(await g.ev(() => JSON.stringify(window.R)));
  } catch (e) { console.log('ERR', String(e).slice(0, 400)); await shot(); }
  console.log(g.errs.filter(e => !/KHR_par/.test(e)).slice(0, 5).join('\n')); await g.close(); execFileSync(process.env.PYTHON || 'python3', ['-c', `import sys
from PIL import Image
f=[Image.open(p) for p in sys.argv[2:]]; w,h=f[0].size; c=min(len(f), 6 if h>w else 3); r=(len(f)+c-1)//c; o=Image.new('RGB',(w*c,h*r))
for i,m in enumerate(f): o.paste(m,(i%c*w,i//c*h))
o.save(sys.argv[1])`, out, ...files]);
})();
