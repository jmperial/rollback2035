/* Keeps the picture alive on devices whose 3D driver gives up. When that happens the browser throws away all that the graphics card
   held and shows a white page with a sad face. Here the canvas is hidden at once, the game waits, the picture is made again in a
   simpler way, and the game goes on where it was. What happened is remembered: the next visit starts with what has worked.
   How much is asked of the device: 0 everything; 1 straight onto the screen, nothing that was drawn is read again (R.plain);
   2 as 1, but small and without shade (R.bare). */
(function (G) {
  'use strict';
  const R = G.Gfx, KEY = 'rollback2035-view-v1', VER = 2, P = G.Guard = {};             // (VER: raise it when the way of drawing changes, and every device tries the full way again)
  const now = () => Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)), $ = id => document.getElementById(id), LONG = '描きなおしに時間がかかっています。そのまま少し待つか、アプリを一度閉じて、開きなおしてください。';
  let M = null, r = null, timer = 0, back = 0, drawn = 0, sum = 0, cnt = 0, flat = 0, next = 1.2, tries = 0, box = null;

  const read = () => { let o = null; try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* ignore */ } return o && o.ver === VER ? o : { ver: VER, cap: 0, died: 0, gpu: '', log: ((o && o.log) || []).slice(-6) }; };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch (e) { /* ignore */ } };
  const note = what => { r.log.push([now(), what, (M.st && M.st.id) || '', G.Battle && G.Battle.on ? 1 : 0, R.cap, +(R.pr || 0).toFixed(2)]); if (r.log.length > 24) r.log.splice(0, r.log.length - 24); keep(); };
  const use = c => { R.cap = c; R.plain = c > 0 || !!R.only; R.bare = c > 1; };

  function make() {
    let c = $('view'); if (c.dataset.used) { const n = c.cloneNode(false); c.replaceWith(n); c = n; } c.dataset.used = 1; try { R.boot(c); } catch (e) { P.err = String((e && e.message) || e); return false; }
    c.addEventListener('webglcontextlost', lost); c.addEventListener('webglcontextrestored', e => { if (e.target === R.canvas && R.lost) go(); }); const g = R.gl.getContext(); if (g.isContextLost()) return false; const x = g.getExtension('WEBGL_debug_renderer_info'); r.gpu = String((x && g.getParameter(x.UNMASKED_RENDERER_WEBGL)) || g.getParameter(g.RENDERER) || '').slice(0, 120); return true;
  }
  const say = t => { if (!box) { if (!t) return; box = document.createElement('div'); box.id = 'lost'; box.setAttribute('role', 'status'); $('game').appendChild(box); } box.hidden = !t; if (t) box.textContent = t; };

  // ---------------------------------------------------------------- the driver has given up
  function lost(e) {
    e.preventDefault(); if (e.target !== R.canvas || R.lost) return; R.lost = true; R.canvas.style.visibility = 'hidden';
    const away = document.hidden || now() - back < 2500; note(away ? 'away' : 'lost'); if (!away) r.cap = Math.min(2, R.cap + 1);            // (while the page is out of sight, browsers take the picture away without anything being wrong)
    r.trying = 0; keep(); if (M.live && G.state && G.Walk.on) M.save(); tries = 0; say('絵を描きなおしています'); clearTimeout(timer); timer = setTimeout(again, 3000);
  }
  // the browser has given the graphics card back, or a new canvas has been made
  function go() { clearTimeout(timer); use(r.cap); R.lost = false; M.size(); R.canvas.style.visibility = ''; drawn = sum = cnt = flat = 0; next = 1.2; r.trying = 1; note('again'); setTimeout(() => { if (!R.lost) say(''); }, 600); }
  function again() { if (!R.lost) return; if (document.hidden) { timer = setTimeout(again, 1500); return; } use(r.cap); if (make()) { go(); return; } if (++tries > 1) say(LONG); timer = setTimeout(again, 5000); }

  // ---------------------------------------------------------------- the first picture. Where the browser refuses 3D for the moment (it does so for a while after a failure), wait and ask again
  P.boot = async function (main) {
    M = main; r = P.rec = read(); if (r.trying) { r.trying = 0; note('died'); if (++r.died > (/PowerVR/i.test(r.gpu) ? 0 : 1)) { r.died = 0; r.cap = Math.min(2, r.cap + 1); } } use(r.cap); const p = $('cover').querySelector('p'), said = p.textContent;
    for (let n = 0; !make(); n++) { if (!n) note('refused'); p.textContent = n < 2 ? '絵を描く準備を待っています' : n < 14 ? '準備に時間がかかっています。始まらないときは、アプリを一度閉じて、開きなおしてください' : 'このアプリの中では3Dの絵を描けないようです。Chromeなど、別のブラウザで開いてください'; await wait(n ? 5000 : 1000); use(r.cap); }
    p.textContent = said; keep();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (r.trying) { r.trying = 0; keep(); } } else { back = now(); if (drawn < 20 && !R.lost) { r.trying = 1; keep(); } } }); window.addEventListener('pagehide', () => { if (r.trying) { r.trying = 0; keep(); } });
  };
  // after each picture: is there anything on it? And once it has gone well for a while, that is remembered too
  P.tick = function (real) {
    if (!r || R.lost) return; if (!drawn) { r.trying = 1; keep(); } const was = drawn; drawn += real; if (drawn > 3) { sum += real; cnt++; }
    if (next && drawn > next && !M.hold && R.fade.k < 0.01) { if (!R.blank()) next = 0; else if (++flat < 3) next = drawn + 1.2; else { next = 0; if (R.cap < 2) { r.cap = R.cap + 1; use(r.cap); M.size(); flat = 0; next = drawn + 1.2; } note('flat'); } }
    if (was < 20 && drawn >= 20) { r.trying = 0; r.died = 0; r.ms = +(sum / cnt * 1000).toFixed(1); note('good'); }
  };
  // (the person asks for the full picture: it is tried again)
  P.more = () => { if (r && r.cap) { r.cap = 0; r.died = 0; use(0); note('asked'); } };
})(globalThis.G = globalThis.G || {});
