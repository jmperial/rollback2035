// Opens the real page in a browser the size of a phone. The two web fonts are left out if the net is closed.
const { chromium } = require('playwright'), http = require('http'), { fork } = require('child_process'), path = require('path');
module.exports = async function (o) {
  o = o || {}; const port = o.port || 10000 + process.pid % 40000, sv = fork(path.join(__dirname, 'serve.js'), [String(port)]); await new Promise(r => setTimeout(r, 350));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)] }), c = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: o.dpr || 1, hasTouch: !o.mouse, isMobile: !o.mouse, serviceWorkers: 'block' }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push('PAGE ' + String(e.stack || e).slice(0, 700))); p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/ReadPixels|fonts\.g|ERR_|GPU stall/.test(m.text())) errs.push('CONSOLE ' + m.text().slice(0, 500)); });
  if (o.init) await p.addInitScript(o.init); const url = `http://127.0.0.1:${port}/index.html`; const out = { b, c, p, errs, url, async open() { await p.goto(url, { waitUntil: 'domcontentloaded' }); }, async close() { await b.close(); sv.kill(); }, shot: f => p.screenshot({ path: f }), ev: (f, a) => p.evaluate(f, a) }; void http; return out;
};
