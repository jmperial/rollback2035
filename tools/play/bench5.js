// The machines of the fifth chapter to the end, worked as a finger would, with a picture at every step: node bench5.js <heed|scale|praise|deep|rule> <w> <h> out.png [dpr] ["presses, as button numbers, e.g. 0,1,0"]
const L = require('./lib.js'), { execFileSync } = require('child_process'); (async () => {
  const [what, w, h, out, dpr, seq] = process.argv.slice(2), S = process.env.SHOTS || require('os').tmpdir(), g = await L({ w: +w, h: +h, dpr: +(dpr || 1) }), p = g.p, tag = `${what}_${w}_${h}`, files = [], want = (seq || '').split(',').filter(q => q !== '').map(Number); let n = 0;
  await p.addInitScript(`try { localStorage.setItem('rollback2035-config-v1', JSON.stringify({ q: 1, speed: 0, sound: 0 })); } catch (e) {} window.ROLLBACK_TEST = async G => { document.getElementById('cover').classList.add('off'); G.Main.testPr = 0.4; G.Main.quality(); const s = G.state = G.newState('レン', 0); Object.assign(s.flags, { intro: 1, ask: 1, gate: 1, mind: 1, tunnel: 1, ch1: 1, ada: 1, man: 1, burger: 1, home2: 1, ch2: 1, ch3: 1, ch4: 1 }); s.told = { food: 'omu', fear: 'dark', dear: 'mio' }; for (let i = 0; i < 14; i++) { G.Mind.pick(s, [0, 0, 2, 1][i % 4], 3); G.Mind.pace(s, 2100 + i * 60); } G.healAll(s); G.Main.live = true; await G.Main.go('${process.env.STAGE || 'manchester'}'); document.getElementById('game').classList.add('touch'); G.UI.mood('talk'); await new Promise(r => setTimeout(r, 400)); G.Main.hold = true; window.ready = 1; };`);
  await g.open(); for (let i = 0; i < 200 && !(await g.ev(() => window.ready)); i++) await p.waitForTimeout(100);
  const shot = async () => { const f = `${S}/b5_${tag}_${n++}.png`; await g.shot(f); files.push(f); }, wait = ms => p.waitForTimeout(ms), done = () => g.ev(() => !!window.R), T1 = Date.now() + 1000 * (+process.env.SECS || 80);
  try {
    await g.ev(w => { G.Bench[w]().then(r => { window.R = r || {}; }, e => { window.R = { ERR: String(e && e.stack || e) }; }); }, what); await wait(300); let idle = 0;
    while (Date.now() < T1 && n < 60 && !(await done())) {
      const B = p.locator('.panel .ctl button'), b = await B.allTextContents(), pad = await p.locator('.panel canvas.pad, .panel .pad canvas, .panel canvas.ink').count();
      if (!b.length) { await wait(450); if (idle++ % 2 === 0) await shot(); continue; } idle = 0; await wait(150); await p.waitForFunction(() => !document.querySelector('.held'), null, { timeout: 9000 }); await shot(); const bad = await g.ev(([w, h]) => [...document.querySelectorAll('.panel .ctl button, .panel .says, .panel canvas, .panel h2')].map(q => { const r = q.getBoundingClientRect(); return r.width && (r.top < -1 || r.bottom > h + 1 || r.left < -1 || r.right > w + 1 || (q.tagName === 'BUTTON' && r.height < 40)) ? `${q.tagName} ${q.textContent.slice(0, 12)} ${Math.round(r.top)}-${Math.round(r.bottom)} ${Math.round(r.left)}-${Math.round(r.right)}` : ''; }).filter(Boolean), [+w, +h]); if (bad.length) console.log('!! outside or small:', bad.join(' | '));
      if (pad && process.env.DRAW) { const q = await p.locator('.panel canvas').first().boundingBox(); for (const s of JSON.parse(process.env.DRAW)) { await p.mouse.move(q.x + q.width * s[0][0], q.y + q.height * s[0][1]); await p.mouse.down(); for (const [a, c] of s.slice(1)) await p.mouse.move(q.x + q.width * a, q.y + q.height * c, { steps: 4 }); await p.mouse.up(); } await wait(300); await shot(); }
      const i = want.length ? want.shift() : b.length - 1; await B.nth(Math.min(i, b.length - 1)).tap(); await wait(450);
    }
    console.log(JSON.stringify(await g.ev(() => window.R)).slice(0, 900));
  } catch (e) { console.log('ERR', String(e).slice(0, 400)); await shot(); }
  console.log(g.errs.filter(e => !/KHR_par/.test(e)).slice(0, 5).join('\n')); await g.close(); execFileSync(process.env.PYTHON || 'python3', ['-c', `import sys
from PIL import Image
f=[Image.open(p) for p in sys.argv[2:]]; w,h=f[0].size; c=min(len(f), 7 if h>w else 3); r=(len(f)+c-1)//c; o=Image.new('RGB',(w*c,h*r))
for i,m in enumerate(f): o.paste(m,(i%c*w,i//c*h))
o.save(sys.argv[1])`, out, ...files]);
})();
