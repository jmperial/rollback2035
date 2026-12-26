/* What lies over the picture: words, choices, the numbers at the edge of the screen, the thumb stick. All DOM, so that text stays sharp. */
(function (G) {
  'use strict';
  const UI = G.UI = {}, $ = id => document.getElementById(id), Au = () => G.Audio || { sfx() { }, unlock() { } };
  const el = UI.el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const esc = UI.esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // (a line that may be broken only after a comma, a stop, a closing bracket or a space; for places with word-break: keep-all)
  UI.nb = s => esc(s).replace(/([、。！？」])(?=[^、。！？」])/g, '$1<wbr>');
  UI.$ = $; UI.num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
  G.tx = s => String(s).replace(/＠/g, G.state ? G.state.name : 'レン');
  UI.wait = ms => new Promise(r => setTimeout(r, G.FAST ? 0 : ms));
  UI.mood = m => { $('game').dataset.mode = m; };        // title, walk, talk, battle, film
  // Some phones make every letter of a page larger (the size of letters in their settings), and nothing that stands around the letters. All boxes here are measured for letters as they are written: so that is divided out
  // again (--z). What people say may stay a little larger, where the screen is wide enough for it (--zt)
  UI.letters = () => { let e = $('tz'); if (!e) { e = el('i', '', 'M'); e.id = 'tz'; e.setAttribute('aria-hidden', 'true'); document.body.appendChild(e); } const k = e.offsetHeight / 100 || 1, r = document.documentElement.style; r.setProperty('--z', Math.min(1, 1 / k).toFixed(4)); r.setProperty('--zt', Math.min(1, (window.innerWidth < 360 ? 1 : 1.12) / k).toFixed(4)); return k; };
  UI.letters(); window.addEventListener('resize', UI.letters); window.addEventListener('pageshow', UI.letters); document.addEventListener('visibilitychange', () => { if (!document.hidden) UI.letters(); });
  // A browser that makes everything larger, the boxes too, leaves less of a small phone than anything here was drawn for (246 of 320, say): then the page is shown as if the screen were 324 wide
  { const v = document.querySelector('meta[name=viewport]'), a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height), w = window.innerWidth > window.innerHeight ? window.innerWidth * a / b : window.innerWidth; if (v && window === window.top && w > 120 && w < 316) { const s = (w / 324).toFixed(4); v.content = `width=device-width, initial-scale=${s}, minimum-scale=${s}, maximum-scale=${s}, viewport-fit=cover`; } }
  // small line drawings for the buttons
  const IC = { hit: 'M14 3l7 7-9 4-2 7-7-7zM3 21l5-5', swing: 'M4 20C5 9 12 4 21 4c-1 6-6 12-13 13zM4 20l4-4', short: 'M13 2L5 14h6l-1 8 8-12h-6z', sweep: 'M3 15c4-9 14-9 18 0M6 19c3-5 9-5 12 0', erase: 'M4 7h16M4 12h9M4 17h6M15 14l6 6M21 14l-6 6', mend: 'M12 5v14M5 12h14', mendall: 'M8 4v9M3.5 8.500h9M17 11v9M12.500 15.500h9', beam: 'M3 12h11M14 6l7 6-7 6zM3 7h5M3 17h5', wall: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', guard: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 3v18', item: 'M6 8h12l1 12H5zM9 8V6a3 3 0 016 0v2', flee: 'M13 4l-8 8 8 8M5 12h15', menu: 'M4 7h16M4 12h16M4 17h16', bag: 'M6 8h12l1 12H5zM9 8V6a3 3 0 016 0v2', gear: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.500 1.500M16.900 16.900l1.500 1.500M5.600 18.400l1.500-1.500M16.900 7.100l1.500-1.500', save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6', log: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5', note: 'M7 3h12v18H7zM4 7h5M4 12h5M4 17h5M11 8h5M11 12h5', person: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-5 4-7 8-7s7 2 8 7', suit: 'M8 3L3 7l2 5 2-1v10h10V11l2 1 2-5-5-4c-1 2-7 2-8 0z', back: 'M10 6l-6 6 6 6M4 12h16', arts: 'M12 2.500l2.500 7 7 2.500-7 2.500-2.500 7-2.500-7-7-2.500 7-2.500zM19 3v4M17 5h4' };
  UI.icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k] || IC.hit}"/></svg>`;

  // ---------------------------------------------------------------- who has the buttons: a stack; the top one gets the keys
  const stack = []; let turn = -1e9; const sync = () => { turn = performance.now(); $('game').classList.toggle('modal', stack.length > 0); };
  UI.push = h => { stack.push(h); sync(); return h; }; UI.pop = h => { const i = stack.lastIndexOf(h); if (i >= 0) stack.splice(i, 1); sync(); }; UI.modal = () => stack.length > 0; UI.top = h => stack[stack.length - 1] === h;
  // ---------------------------------------------------------------- taps that were meant for something else
  // The finger that sends the talk on goes up again a moment later, over whatever stands there by then, and the browser calls that a click. So a click counts only where the finger also came down.
  // And whoever taps on and on, in one rhythm and in one place (or two: there are two thumbs), has not yet seen that there is something to choose: UI.hold.
  const now = () => performance.now(), KEY = 'button, a, .foe, .mem, .prog li, .pick', taps = []; let down = null, downAt = -1e9, beat = 1e9, before = 1e9, moved = 1e9, near = 1e9, sent = -1e9, over = -1e9, said = -1e9;
  const tapped = (x, y) => { const t = now(), l = taps[taps.length - 1]; before = beat; beat = t - downAt; near = l && x !== undefined ? Math.hypot(l[0] - x, l[1] - y) : 1e9; moved = x === undefined ? 0 : Math.min(1e9, ...taps.filter(q => t - q[2] < 2000).map(q => Math.hypot(q[0] - x, q[1] - y))); taps.push([x || 0, y || 0, t]); if (taps.length > 4) taps.shift(); downAt = t; }, FAR = 56, pace = lim => (beat < 1500 && now() - downAt < 1500 ? Math.min(lim, beat * 1.35) : 0), onward = () => { sent = over = now(); };
  window.addEventListener('pointerdown', e => { tapped(e.clientX, e.clientY); down = e.target.closest ? e.target.closest(KEY) : null; if (!stack.length && !(G.Walk && G.Walk.on) && !(G.Battle && G.Battle.on)) onward(); /* (whoever taps while there is nothing to tap on is still in a hurry) */ }, true);
  window.addEventListener('click', e => { const b = e.target.closest ? e.target.closest(KEY) : null; if (!b || !e.detail || b === down || now() - downAt > 1500 || down && (b.contains(down) || down.contains(b) || !down.isConnected && down.textContent === b.textContent)) return; e.stopImmediatePropagation(); e.preventDefault(); }, true);
  // What comes up in the middle of the tapping is pale at first and cannot be pressed for so many ms; every tap that comes too soon makes that last until the rhythm has been broken, but not for ever (o.lim). A finger that has gone to another place knows what it wants.
  // o.any: also after a tap on something else than talk; o.always: also when nobody has been tapping; o.more: too soon counts then too. Gives back { on, key(k): was that key too soon?, end() }
  const holds = new WeakMap(); UI.sent = onward;
  UI.hold = function (root, ms, o) {
    o = o || {}; const old = holds.get(root), t0 = now(), lim = t0 + (o.lim || 6000), more = o.more || t0 - sent < 900, h = { on: false, key: () => false, end() { } }; if (old) old.end(); if (G.FAST || !o.always && t0 - Math.max(sent, o.any ? downAt : -1e9) > 900) return h; let till = t0 + Math.max(ms, more ? pace(1500) : 0), timer = 0; h.on = true; root.classList.add('held');
    const soon = on => { const t = now(); if (on && moved > FAR && t - t0 > 450) { h.end(); return; } if (!more) return; till = Math.min(lim, Math.max(till, t + Math.max(520, t - t0 < 1600 ? pace(1500) : 0))); root.classList.remove('nod'); void root.offsetWidth; root.classList.add('nod'); };
    const any = e => soon(root.contains(e.target)), deaf = e => { e.stopPropagation(); e.preventDefault(); if (e.type === 'pointerdown') down = null; }, look = () => { const d = till - now(); if (d > 0) timer = setTimeout(look, d + 3); else h.end(); };
    window.addEventListener('pointerdown', any, true); root.addEventListener('pointerdown', deaf, true); root.addEventListener('click', deaf, true);
    h.end = () => { h.on = false; clearTimeout(timer); root.classList.remove('held', 'nod'); window.removeEventListener('pointerdown', any, true); root.removeEventListener('pointerdown', deaf, true); root.removeEventListener('click', deaf, true); if (holds.get(root) === h) holds.delete(root); };
    h.key = k => { if (!h.on) return false; if (k === 'a' || k === 'b') { soon(false); return true; } if (now() - t0 > 300) h.end(); return false; }; holds.set(root, h); look(); return h;
  };
  // Is this only the second half of a double tap (or the third tap of three)? It was meant for the button that is gone, not for what has opened under the finger since then: a thing would be used up, or a blow struck, that nobody chose. (e: the click, if it is one; one that no finger made has none before it. UI.turn: something has opened without a change of who has the buttons)
  let heard = -1e9; UI.echo = e => { if (G.FAST || e && !e.detail || near >= FAR || beat >= 600 || downAt < turn || downAt - turn > 1100 || downAt - Math.max(turn, heard) >= 420) return false; heard = downAt; return true; }; UI.turn = () => { turn = now(); };
  // the talk is over: the same tap once more, in the same rhythm, does not begin it again
  UI.soon = () => { if (G.FAST || moved > FAR || downAt - over > 1700 || downAt - sent > Math.max(420, before < 1500 ? Math.min(1200, before * 1.35) : 0)) return false; sent = downAt; return true; };

  const In = G.Input = { keys: new Set(), sx: 0, sy: 0, dx: 0, dy: 0, stick: null, drag: null };
  const MAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right', Enter: 'a', ' ': 'a', e: 'a', E: 'a', Escape: 'b', x: 'b', X: 'b', Backspace: 'b', m: 'b', M: 'b', q: 'ql', Q: 'ql', r: 'qr', R: 'qr' };
  UI.press = (k, rep) => { Au().unlock(); if (!rep && (k === 'a' || k === 'b')) tapped(); const t = stack[stack.length - 1]; if (t) { if (t.onKey) t.onKey(k, rep); return; } In.keys.add(k); if (!rep && G.onButton) G.onButton(k); };
  UI.bindInput = function () {
    const game = $('game'), pad = $('touch'), st = $('stick'), nub = $('nub');
    window.addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = MAP[e.key]; if (!k) return; e.preventDefault(); game.classList.remove('touch'); UI.press(k, e.repeat); });
    window.addEventListener('keyup', e => { const k = MAP[e.key]; if (k) In.keys.delete(k); });
    const rest = () => { In.keys.clear(); In.sx = In.sy = 0; In.stick = In.drag = null; st.classList.remove('on'); }; window.addEventListener('blur', rest); document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); }); UI.restInput = rest;
    window.addEventListener('pointerdown', e => { Au().unlock(); if (e.pointerType !== 'mouse') game.classList.add('touch'); }, true); for (const n of ['touchend', 'click']) window.addEventListener(n, () => Au().unlock(), true); if (window.matchMedia && matchMedia('(pointer: coarse)').matches) game.classList.add('touch');
    // left thumb: a stick wherever it comes down; right thumb (or the mouse): turn the view
    pad.addEventListener('pointerdown', e => { if (UI.modal()) return; e.preventDefault(); const r = pad.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; try { pad.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } if (e.pointerType !== 'mouse' && x < r.width * 0.55 && !In.stick) { In.stick = { id: e.pointerId, x, y }; st.style.transform = `translate(${x}px,${y}px)`; nub.style.transform = ''; st.classList.add('on'); } else if (!In.drag) In.drag = { id: e.pointerId, x, y, x0: x, y0: y, t: performance.now(), far: 0 }; });
    pad.addEventListener('pointermove', e => { const r = pad.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, s = In.stick, d = In.drag; if (s && s.id === e.pointerId) { let a = x - s.x, b = y - s.y; const l = Math.hypot(a, b), M = 52; if (l > M) { s.x += a * (1 - M / l) * 0.35; s.y += b * (1 - M / l) * 0.35; a *= M / l; b *= M / l; st.style.transform = `translate(${s.x}px,${s.y}px)`; } nub.style.transform = `translate(${a}px,${b}px)`; const q = Math.min(1, l / M), k = q < 0.16 ? 0 : (q - 0.16) / 0.84; In.sx = l ? a / Math.min(l, M) * k : 0; In.sy = l ? -b / Math.min(l, M) * k : 0; } else if (d && d.id === e.pointerId) { In.dx += x - d.x; In.dy += y - d.y; d.far = Math.max(d.far, Math.hypot(x - d.x0, y - d.y0)); d.x = x; d.y = y; } });
    const up = e => { if (In.stick && In.stick.id === e.pointerId) { In.stick = null; In.sx = In.sy = 0; st.classList.remove('on'); } else if (In.drag && In.drag.id === e.pointerId) { const d = In.drag; In.drag = null; if (d.far < 9 && performance.now() - d.t < 320 && !UI.modal() && G.onButton) G.onButton('tap'); } }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, up);
    pad.addEventListener('contextmenu', e => e.preventDefault());
    $('act').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!UI.modal() && G.onButton) G.onButton('a'); }); $('btn-menu').addEventListener('click', () => { if (!UI.modal() && G.onButton) G.onButton('b'); });
    $('btn-menu').innerHTML = UI.icon('menu') + '<span>メニュー</span>';
  };
  // the walk's direction from keys or stick: [right, forward]
  UI.dir = function () { const k = In.keys; let x = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0), y = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0); const l = Math.hypot(x, y); if (l) return [x / l, y / l]; return [In.sx, In.sy]; };

  // ---------------------------------------------------------------- talk. lines: 'text' | ['who', 'text', { s: the sound of the voice }] | function (something to do between two lines)
  // the label with the name is as long as the name; the tail of the bubble makes room for it, and only where both do not fit do the letters become smaller
  const label = () => { const n = $('msg-name'), b = $('msg'); if (G.FAST || b.hidden || n.hidden) return; n.style.setProperty('--s', 1); const W = b.clientWidth - 48, w = n.offsetWidth, pad = 33, k = Math.min(1, (W - 26 - pad) / (w - pad)); if (k < 1) n.style.setProperty('--s', k.toFixed(3)); b.style.setProperty('--tr', Math.max(26, Math.min(64, W - pad - (w - pad) * k)).toFixed(1) + 'px'); };
  // under a question stays what was said last: what is it about? (and if that was the question itself, it is not written twice)
  const bare = t => t.replace(/[\s\u200b\u2060]/g, ''), under = () => { const q = document.querySelector('.menu.over'); if (q) q.style.setProperty('--m', $('msg').offsetHeight + 'px'); }, refit = () => { label(); under(); };
  const recall = (root, title) => { const b = $('msg'), t = bare($('msg-text').textContent); if (G.FAST || !t || now() - said > 6000) return false; b.hidden = false; b.classList.remove('wait'); b.classList.add('asked'); label(); root.classList.add('over'); if (title && t.endsWith(bare(title))) root.classList.add('same'); under(); return true; };
  window.addEventListener('resize', refit); if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', refit);
  UI.say = async function (lines, o) {
    o = o || {}; if (!Array.isArray(lines)) lines = [lines]; else if (lines.length === 2 && typeof lines[0] === 'string' && (G.PEOPLE[lines[0]] || lines[0] === '＠')) lines = [lines];
    const box = $('msg'), nm = $('msg-name'), tx = $('msg-text'), tap = el('div', 'tapper'); $('layer').appendChild(tap); let go = null; const h = UI.push({ onKey: (k, rep) => { if ((k === 'a' || k === 'b') && !rep && go) go(); } }), hit = e => { e.preventDefault(); if (go) go(); }; tap.addEventListener('pointerdown', hit); box.addEventListener('pointerdown', hit);
    try {
      for (const ln of lines) {
        if (typeof ln === 'function') { box.classList.remove('wait'); await ln(); continue; } if (!ln) continue;
        const own = Array.isArray(ln) && ln[2] && ln[2].s, who = Array.isArray(ln) ? ln[0] : (o.speaker || ''), body = lay(G.tx(Array.isArray(ln) ? ln[1] : ln)), name = who === '＠' ? G.state.name : G.PEOPLE[who] || who;
        nm.textContent = G.tx(name); nm.hidden = !name; box.dataset.who = who === '＠' ? 'hero' : who; const seen = document.createTextNode(''), rest = el('span', 'tc', esc(body)); tx.replaceChildren(seen, rest); box.classList.remove('wait'); box.hidden = false; label(); if (G.onSpeak) G.onSpeak(who === '＠' ? 'hero' : who, true);
        let skip = !!G.FAST; go = () => { skip = true; }; const ms = (G.cfg && G.cfg.textMs) || 24, chars = [...body];
        // (by the clock, so that a slow device does not speak slowly)
        let at = 0, i = 0, snd = 0; const due = chars.map(c => { const d = at; at += c === '\u200b' || c === '\u2060' ? 0 : /[。？！]/.test(c) ? ms * 5 : /[、…—]/.test(c) ? ms * 3 : ms; return d; }), t0 = performance.now();
        while (i < chars.length && !skip) { const t = performance.now(); let j = i; while (j < chars.length && due[j] <= t - t0) j++; if (j > i) { i = j; seen.data = chars.slice(0, i).join(''); rest.textContent = chars.slice(i).join(''); if (t - snd > ms * 1.9 && /[^\s　。、…—]/.test(chars[i - 1])) { snd = t; Au().sfx(own || (who === 'omnia' ? 'textO' : who === 'pico' ? 'textP' : 'text')); } } await new Promise(r => setTimeout(r, ms)); }
        tx.textContent = body; if (G.onSpeak) G.onSpeak(who === '＠' ? 'hero' : who, false); box.classList.add('wait'); if (G.LOG) G.LOG.push([name, body.replace(/[\u200b\u2060]/g, '')]);
        if (!G.FAST) { const full = skip ? 0 : now() + 170; /* (a tap that was to finish the line does not also leave it, if the line has just finished by itself) */ await new Promise(r => { go = () => { if (now() >= full) r(); }; }); onward(); said = sent; Au().sfx('next'); } go = null;
      }
    } finally { tap.remove(); box.removeEventListener('pointerdown', hit); UI.pop(h); box.classList.remove('wait'); if (!o.keep) box.hidden = true; }
  };
  UI.hush = () => { $('msg').hidden = true; };
  // lines of a film: large, in the middle, one after another
  // where a line may end: before a pause that opens a phrase, never between a quotation and what hangs on it
  const lay = t => t.replace(/([。！？])(……)/g, '$1\u200b$2\u2060').replace(/^(……)/, '$1\u2060').replace(/([」』])(?=[ぁ-ん])/g, '$1\u2060'); UI.lay = lay;
  UI.film = async function (lines, o) {
    o = o || {}; const f = $('film'), h = UI.push({ onKey: (k, r) => { if (!r && go) go(); } }); let go = null; const hit = e => { e.preventDefault(); onward(); if (go) go(); }; f.hidden = false; f.className = o.cls || ''; f.addEventListener('pointerdown', hit);
    for (const ln of lines) { if (typeof ln === 'function') { await ln(); continue; } const p = el('p', '', G.tx(ln).split('\n').map(esc).join('<br>')); f.replaceChildren(p); if (G.LOG) G.LOG.push(['', G.tx(ln)]); void p.offsetWidth; p.classList.add('on'); if (G.FAST) continue; await Promise.race([new Promise(r => { go = r; }), new Promise(r => setTimeout(r, o.hold || 1500 + ln.length * 95))]); if (o.until && ln === lines[lines.length - 1]) while (!o.until()) await UI.wait(40); /* (its last words stay as long as something is being made ready behind them) */ p.classList.remove('on'); await UI.wait(420); }
    f.removeEventListener('pointerdown', hit); f.hidden = true; f.replaceChildren(); UI.pop(h);
  };

  // ---------------------------------------------------------------- choices. items: { label, sub, desc, value, off, icon } ; o: { title, right, pos: 'side' | 'center' | 'sheet', cancel, cols, index, empty, onFocus, safe }
  // What a thing does (desc) stands in its own row, under the name: a finger does not rest on a row as the keys do, so all of it must be there to be read before anything is touched.
  // o.safe: what is chosen here is spent; so the second half of a double tap, meant for the list before, does not count.
  // A question of the story (o.q) comes with the last thing that was said, and waits until it can have been read.
  // (o.look: the answer is to be seen in the picture, which must not be covered; so without the words, and low down)
  UI.ask = (title, items, o) => { UI.hush(); return UI.choose(items.map(([value, label]) => ({ value, label })), Object.assign({ title, pos: 'center', cls: 'low', cancel: false, q: 1 }, o)); };
  UI.choose = function (items, o) {
    o = o || {}; return new Promise(res => {
      const root = el('div', 'menu ' + (o.pos || 'side') + (o.cls ? ' ' + o.cls : '')), back = o.cancel !== false; root.setAttribute('role', 'menu');
      if (o.title || back) { const hd = el('div', 'mh', `<b${(o.title || '').length > 10 && back ? ' class="much"' : ''}>${esc(G.tx(o.title || ''))}</b>` + (o.right ? `<i>${esc(o.right)}</i>` : '')); if (back) { const x = el('button', 'x', UI.icon('back') + '<span>もどる</span>'); x.type = 'button'; x.addEventListener('click', e => { if (UI.top(h) && !UI.echo(e)) { Au().sfx('back'); done(null); } }); hd.appendChild(x); } root.appendChild(hd); }
      const list = el('div', 'ml' + (o.cols === 2 ? ' c2' : '')); root.appendChild(list); if (!items.length) root.appendChild(el('div', 'md', esc(o.empty || 'なにもない。'))); let ix = Math.max(0, Math.min(items.length - 1, o.index || 0));
      const bs = items.map((it, i) => { const b = el('button', 'mi' + (it.desc ? ' does' : ''), (it.icon ? UI.icon(it.icon) : '') + `<span>${esc(G.tx(it.label))}</span>` + (it.sub !== undefined ? `<i>${esc(it.sub)}</i>` : '') + (it.desc ? `<small>${it.desc}</small>` : '')); b.type = 'button'; b.setAttribute('role', 'menuitem'); if (it.off) b.setAttribute('aria-disabled', 'true'); b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') focus(i); }); b.addEventListener('click', e => { if (!UI.top(h) || UI.echo(e)) return; focus(i); pick(); }); list.appendChild(b); return b; });
      function focus(i) { ix = i; bs.forEach((b, j) => b.classList.toggle('on', j === i)); if (bs[i]) bs[i].scrollIntoView({ block: 'nearest' }); if (o.onFocus && items[i]) o.onFocus(items[i], i); }
      // (a list longer than its box says so: an arrow at the foot, until its last row has been seen)
      const more = () => { const d = list.scrollHeight - list.clientHeight; root.classList.toggle('long', d > 4); root.classList.toggle('more', d - list.scrollTop > 6); }; list.addEventListener('scroll', more, { passive: true });
      function done(v) { hold.end(); UI.pop(h); root.remove(); $('game').classList.remove('sheet'); if (talk) { $('msg').hidden = true; $('msg').classList.remove('asked'); } if (yr) yr.classList.remove('under'); res(v); } function pick() { const it = items[ix]; if (!it) return; if (it.off) { Au().sfx('ng'); if (it.why) UI.toast(it.why); return; } Au().sfx('ok'); if (o.q && G.state) { G.Mind.pick(G.state, ix, items.length); G.Mind.pace(G.state, performance.now() - t0); } done(it.value === undefined ? ix : it.value); }
      const n = items.length, c = o.cols === 2 ? 2 : 1, h = UI.push({ onKey: (k, rep) => { if (rep && (k === 'a' || k === 'b') || hold.key(k)) return; if (!n) { if (k === 'a' || k === 'b') done(null); return; } const m = { up: -c, down: c, left: c === 2 ? -1 : 0, right: c === 2 ? 1 : 0 }[k]; if (m) { focus((ix + m + n) % n); Au().sfx('move'); } else if (k === 'a') pick(); else if (k === 'b' && back) { Au().sfx('back'); done(null); } } });
      root.dataset.n = n; if (o.q) root.classList.add('ask'); if (o.pos === 'sheet') $('game').classList.add('sheet'); $(o.over ? 'layer2' : 'layer').appendChild(root); const talk = !!o.q && !o.look && recall(root, G.tx(o.title || '')), yr = o.q && $('year'), hold = UI.hold(root, o.q ? 850 : 520, { always: o.q, any: o.safe, more: 1, lim: o.q ? 6000 : 2400 }); if (yr) yr.classList.toggle('under', yr.getBoundingClientRect().bottom > root.getBoundingClientRect().top + 4);
      const t0 = performance.now(); focus(ix); more(); if (window.ResizeObserver) new ResizeObserver(more).observe(list); if (G.FAST && G.autoPick) { const v = G.autoPick(items, o); if (v !== undefined) setTimeout(() => { const i = items.findIndex((it, j) => (it.value === undefined ? j : it.value) === v); if (i >= 0 && !items[i].off) { ix = i; pick(); } else done(null); }, 0); }
    });
  };
  UI.confirm = async (t, y, n, does) => (await UI.choose([{ label: y || 'はい', desc: does, value: true }, { label: n || 'いいえ', value: false }], { title: t, pos: 'center', cancel: false })) === true;
  UI.panel = function (html, o) { o = o || {}; return new Promise(res => { const root = el('div', 'panel ' + (o.cls || ''), `<div class="in">${html}</div>`), b = el('button', 'btn', esc(o.close || 'とじる')); b.type = 'button'; if (o.other) { const p = el('div', 'pair'), c = el('button', 'btn', esc(o.other)); c.type = 'button'; c.addEventListener('click', e => { if (UI.echo(e)) return; Au().sfx('back'); done('other'); }); p.append(b, c); root.appendChild(p); } else root.appendChild(b); const done = v => { hold.end(); if (flow) onward(); UI.pop(h); root.remove(); res(v); }, h = UI.push({ onKey: (k, rep) => { if (rep && (k === 'a' || k === 'b') || hold.key(k)) return; if (k === 'a' || k === 'b') { Au().sfx('back'); done(k === 'b' && o.other ? 'other' : undefined); } else if (k === 'down') root.scrollTop += 60; else if (k === 'up') root.scrollTop -= 60; } }); b.addEventListener('click', e => { if (UI.echo(e)) return; Au().sfx('back'); done(); }); $('layer').appendChild(root); const hold = UI.hold(root, 700, { lim: 2400 }), flow = hold.on; if (window.ResizeObserver) new ResizeObserver(() => root.classList.toggle('fit', root.scrollHeight <= root.clientHeight + 4)).observe(root); if (G.FAST) setTimeout(() => done(), 0); }); };

  // ---------------------------------------------------------------- a name of up to six letters, from a table of kana
  UI.nameEntry = initial => new Promise(res => {
    if (G.FAST) { res(initial); return; } const P = G.Names, MAX = 6; let page = 'KATA', name = [...initial], x = 0, y = 0; const root = el('div', 'panel namebox', '<h2>名前</h2><div class="cur"></div><div class="grid"></div><div class="ctl"></div>'), cur = root.querySelector('.cur'), grid = root.querySelector('.grid'), ctl = root.querySelector('.ctl');
    const rows = () => { const s = P[page], o = []; for (let i = 0; i < s.length; i += 2) o.push([...s[i], ...s[i + 1]]); return o; }, C = [['', 'page'], ['1文字けす', 'back'], ['きめる', 'done']], show = () => { cur.innerHTML = name.map(esc).join('') + '<i></i>'.repeat(name.length < MAX ? 1 : 0); }, add = c => { if (name.length < MAX) { name.push(c); Au().sfx('ok'); } else Au().sfx('ng'); show(); };
    const act = a => { if (a === 'page') { page = page === 'KATA' ? 'HIRA' : 'KATA'; build(); Au().sfx('move'); } else if (a === 'back') { name.pop(); show(); Au().sfx('back'); } else if (!name.join('').trim()) Au().sfx('ng'); else { UI.pop(h); root.remove(); Au().sfx('ok'); res(name.join('')); } };
    function build() { grid.replaceChildren(); ctl.replaceChildren(); rows().forEach((r, j) => r.forEach((c, i) => { const b = el('button', '', esc(c)); b.type = 'button'; b.addEventListener('click', () => { x = i; y = j; hl(); add(c); }); b._ = [i, j]; grid.appendChild(b); })); C.forEach(([l, a], i) => { const b = el('button', 'btn' + (a === 'done' ? ' main' : ''), a === 'page' ? (page === 'KATA' ? 'ひらがな' : 'カタカナ') : l); b.type = 'button'; b.addEventListener('click', () => { y = 8; x = i; hl(); act(a); }); ctl.appendChild(b); }); hl(); }
    const hl = () => { for (const b of grid.children) b.classList.toggle('on', y < 8 && b._[0] === x && b._[1] === y); [...ctl.children].forEach((b, i) => b.classList.toggle('on', y === 8 && i === Math.min(2, x))); };
    const h = UI.push({ onKey: k => { if (k === 'up') y = (y + 8) % 9; else if (k === 'down') y = (y + 1) % 9; else if (k === 'left') x = y === 8 ? (Math.min(2, x) + 2) % 3 : (x + 9) % 10; else if (k === 'right') x = y === 8 ? (Math.min(2, x) + 1) % 3 : (x + 1) % 10; else if (k === 'a') { if (y === 8) act(C[Math.min(2, x)][1]); else add(rows()[y][x]); } else if (k === 'b') act('back'); hl(); } }); $('layer').appendChild(root); build(); show();
  });

  // ---------------------------------------------------------------- settings of this device
  UI.SPEEDS = [['はやい', 9], ['ふつう', 24], ['ゆっくり', 44]]; const CK = 'rollback2035-config-v1';
  UI.loadCfg = () => { G.cfg = { speed: 1, textMs: 24, sound: 1, q: -1, turn: 1, easy: 0 }; try { Object.assign(G.cfg, JSON.parse(localStorage.getItem(CK) || '{}')); } catch (e) { /* ignore */ } G.cfg.textMs = (UI.SPEEDS[G.cfg.speed] || UI.SPEEDS[1])[1]; };
  UI.saveCfg = () => { G.cfg.textMs = UI.SPEEDS[G.cfg.speed][1]; try { localStorage.setItem(CK, JSON.stringify(G.cfg)); } catch (e) { /* ignore */ } };

  // ---------------------------------------------------------------- at the edges: news, places, the count of those awake
  // News keep out of the way. In a fight they stand right over the commands, or over the two of us while there is nothing to choose; at a list under it, or over it, and where there is no room for that, they wait until something has been chosen.
  const aside = () => {
    const T = $('toasts'), g = $('game').getBoundingClientRect(), q = $('bt'), m = [...document.querySelectorAll('.menu')].pop(), r = m && m.getBoundingClientRect(), h = T.offsetHeight; let y = [];
    if (r && g.bottom - r.bottom > h + 14) y = [r.bottom + h + 17]; else if (r) y = [r.top]; else if (q && !q.hidden) y = ['bt-cmd', 'bt-party'].map(i => $(i)).filter(e => e && !e.hidden && e.children.length).map(e => e.getBoundingClientRect()).filter(r => r.height > 8).map(r => r.top);
    const top = Math.min(...y), v = y.length ? Math.round(g.bottom - top + 10) + 'px' : ''; if (T.style.bottom !== v) T.style.bottom = v; T.classList.toggle('later', !!m && h > top - g.top - 14); return T;
  };
  UI.toast = (t, cls) => { const e = el('div', 'toast ' + (cls || ''), esc(G.tx(t))), T = $('toasts'); T.appendChild(e); aside(); let at = now(), ms = 0; const by = setInterval(() => { const n = now(); if (!aside().classList.contains('later')) ms += Math.min(400, n - at); at = n; if (ms > 2700) e.classList.add('off'); if (ms > 3200 || !e.isConnected) { e.remove(); clearInterval(by); } }, 100); while (T.children.length > 4) T.firstChild.remove(); };
  let bt = 0; UI.banner = (a, b, ms, cls) => { const e = $('banner'); e.className = cls || ''; e.innerHTML = (b ? `<i>${esc(b)}</i>` : '') + `<b>${esc(a).replace(/　(\d+年)$/, '　<span>$1</span>').replace(/・/g, '・<wbr>')}</b>`; void e.offsetWidth; e.classList.add('on'); clearTimeout(bt); bt = setTimeout(() => e.classList.remove('on'), ms || 2400); };
  let shown = null; UI.count = function (n, jump) { const e = $('awake-n'), was = shown; if (shown === null || jump || G.FAST) shown = n; else if (shown !== n) { const d = n - shown; shown += Math.abs(d) <= 1 ? d : Math.sign(d) * Math.max(1, Math.round(Math.abs(d) * 0.035)); } const t = UI.num(shown); if (e.textContent !== t) { e.textContent = t; const p = e.parentNode; p.classList.toggle('far', t.length > 10); if (!jump) { p.classList.remove('tick'); if (was !== null && shown < was) { void p.offsetWidth; p.classList.add('tick'); } } } return shown; };
  let had = -1; UI.data = n => { if (n === had) return; const e = $('data'), up = had >= 0 && n > had; had = n; e.hidden = !n; $('data-n').textContent = UI.num(n); if (up) { e.classList.remove('tick'); void e.offsetWidth; e.classList.add('tick'); } };
  UI.goal = t => { $('goal-t').textContent = G.tx(t || ''); $('goal').hidden = !t; };
  UI.act = t => { const e = $('act'); if (e._t === t) return; e._t = t; e.hidden = !t; if (t) { const L = t.length > 4 ? t.split(' ') : [t]; e.innerHTML = `<span${L.length > 2 || L[1] && L.some(q => q.length > 3) ? ' class="many"' : ''}>${L.map(esc).join('<br>')}</span><small>${$('game').classList.contains('touch') ? '' : 'Enter'}</small>`; } };
  // the scene goes to a colour and comes back
  // somebody has to wait: a small ring in the corner, in ink or in paper as the colour of the change wants it; it comes only after some seconds (style.css), so that a short wait shows nothing at all
  UI.late = () => { const c = G.Gfx.fade.c, e = el('div', c[0] + c[1] + c[2] > 1.5 ? 'dark' : ''); e.id = 'late'; $('game').appendChild(e); return e; };
  // the curtain. Where it is down already and only its colour is another, the colour goes over as well: from the dark after a fight to the light of a morning within one picture would be a flash. (Without a colour it is the dark one)
  let fades = 0; UI.DARK = [0.05, 0.04, 0.09]; UI.fade = (to, ms, col) => { const f = G.Gfx.fade, a = f.k, c = f.c, me = ++fades, /* (a newer one takes over from one that is still going on) */ d = col && a > 0.02 && !G.FAST ? col : null; if (!to) UI.keep(); if (!col && to && a <= 0.02) col = UI.DARK; if (col && !d) f.c = col; if (G.FAST) { f.k = to; return Promise.resolve(); } return G.tween(ms === undefined ? 500 : ms, k => { if (me !== fades) return; f.k = a + (to - a) * k; if (d) f.c = c.map((v, i) => v + (d[i] - v) * k); }); };
  // something that stays on the closed curtain until it opens, or until something else is written there (the year, at the end of the way through time: so the page is never empty while the place is built)
  let kept = null; UI.keep = e => { const o = kept; kept = e || null; if (o && o !== e) { o.style.transition = 'opacity .4s'; o.style.opacity = 0; setTimeout(() => o.remove(), 420); } };
  // words that rise from a point in the scene
  const pv = typeof THREE !== 'undefined' ? new THREE.Vector3() : null; UI.at = (x, y, z) => { pv.set(x, y, z).project(G.Gfx.camera); return [(pv.x * 0.5 + 0.5) * G.Gfx.w, (0.5 - pv.y * 0.5) * G.Gfx.h, pv.z < 1]; };
  // (a word over a head: never behind the card of the machines, never above the picture)
  UI.pop3 = (x, y, z, t, cls) => { if (G.FAST) return; const p = UI.at(x, y, z), c = $('bt-foes').getBoundingClientRect(), g = $('game').getBoundingClientRect(), d = el('div', 'num ' + (cls || ''), `<b>${esc(t)}</b>`); p[1] = Math.max(p[1], c.height > 20 && g.height > g.width && !$('bt').hidden && !$('bt-foes').matches('.mute, .gone') ? c.bottom - g.top + 46 : 34); d.style.left = p[0] + 'px'; d.style.top = p[1] + 'px'; $('fx').appendChild(d); const w = d.firstChild.offsetWidth * 0.64 + 3; /* (at its largest it is a quarter wider) */ d.style.left = G.clamp(p[0], Math.min(w, g.width / 2), Math.max(g.width - w, g.width / 2)) + 'px'; setTimeout(() => d.remove(), 1150); };
  // ---------------------------------------------------------------- marks beside a head, as in the comics of Japan: what the face says, said once more by the pen. (The dot of the ！ and the sparkles are the square light of this story)
  const MK = {
    bang: '<path d="M25 5L44 3L38 37L29 38Z" fill="#ec5f1c"/><path d="M28 45L38 44L39 54L29 55Z" fill="#ffd84a"/>',
    what: '<path d="M17 20C17 9 25 4 33 4C43 4 49 11 48 19C47 28 37 28 36 38L27 38C26 27 37 26 37 19C37 15 34 13 32 13C28 13 26 16 26 21Z" fill="#7eeeff"/><path d="M27 45L37 44L38 54L28 55Z" fill="#ffd84a"/>',
    spark: '<g><path d="M21 22L33 38L21 54L9 38Z" fill="#ffe680"/></g><g><path d="M44 3L54 16L44 29L34 16Z" fill="#fff6d8"/></g><g><path d="M49 37L56 46L49 55L42 46Z" fill="#ffd84a"/></g>',
    drop: '<path d="M35 4C39 19 49 27 49 41C49 51 42 58 33 58C23 58 17 50 18 41C19 28 31 20 35 4Z" fill="#a8e6f2"/><path d="M25 43C25 48 28 51 32 52" stroke="#fff" stroke-width="4"/>',
    cross: '<path d="M8 25C21 25 26 20 25 7M39 7C39 20 44 25 57 24M57 39C44 39 39 44 40 57M25 57C25 44 20 39 7 40" stroke="#1b1424" stroke-width="13"/><path d="M8 25C21 25 26 20 25 7M39 7C39 20 44 25 57 24M57 39C44 39 39 44 40 57M25 57C25 44 20 39 7 40" stroke="#ff5a48" stroke-width="6"/>',
    ray: '<path d="M10 45L25 50L22 56L6 53ZM17 19L31 34L25 39L12 26ZM42 7L43 28L35 28L33 8Z" fill="#ffd84a"/>',
    note: '<path d="M27 8L53 3L53 40C53 46 48 50 42 50C36 50 33 47 33 43C33 39 38 36 45 37L45 16L34 18L34 47C34 53 29 57 23 57C17 57 14 54 14 50C14 45 19 42 27 43Z" fill="#f4b62f"/>',
  }, live = [];
  // fig: whose head; kind: a word above; ms: how long
  UI.mark = function (fig, kind, ms) {
    if (G.FAST || !fig || !MK[kind]) return; for (const m of live) if (m.fig === fig) m.end = 0; while (live.length > 3) { const m = live.shift(); m.e.remove(); }
    const e = el('div', 'mk-' + kind, `<svg viewBox="0 0 64 64">${MK[kind]}</svg>`); e.hidden = true; $('fx').appendChild(e); const m = { fig, e, t: 0, end: (ms || (kind === 'note' ? 1900 : 1250)) / 1000 }; live.push(m); return m;
  };
  // each frame, once the camera stands: beside the head, on the side with more room, never under the words
  const hv = pv && new THREE.Vector3(), pic = () => (G.Gfx.camera.fov * Math.PI) / 360;
  UI.marks = function (dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const m = live[i], f = m.fig, g = f.fig || f; m.t += dt; if (m.t > m.end || f.gone || g.gone || !g.root) { m.e.remove(); live.splice(i, 1); continue; }
      let on = !!f.root.parent && f.root.visible; for (let q = f.root; on && q; q = q.parent) if (!q.visible) on = false; if (!on) { m.e.hidden = true; continue; }
      const head = g.bones.head, big = g.root.scale.y * (g.spec.scale || 1); if (head) { head.getWorldPosition(hv); hv.y += 0.17 * big; } else { g.root.getWorldPosition(hv); hv.y += g.d.top * big * 0.45; }
      const d = hv.distanceTo(G.Gfx.camera.position), k = G.Gfx.h / (2 * d * Math.tan(pic())), p = UI.at(hv.x, hv.y, hv.z), r = head ? 0.2 * big : g.d.top * big * 0.44, s = Math.max(30, Math.min(92, k * 0.25)), W = G.Gfx.w, H = G.Gfx.h; if (!p[2] || p[0] < -20 || p[0] > W + 20 || p[1] < 0 || p[1] > H) { m.e.hidden = true; continue; }
      const off = k * r * 0.9 + s * 0.5, side = p[0] + off + s * 0.5 < W - 6 ? 1 : p[0] - off - s * 0.5 > 6 ? -1 : p[0] > W / 2 ? -1 : 1, x = Math.max(s * 0.5 + 6, Math.min(W - s * 0.5 - 6, p[0] + side * off)), y = Math.max(s * 0.5 + 8, p[1] - k * r * 0.7 - s * 0.4);
      m.e.hidden = false; m.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${side * s / 64},${s / 64})`; m.e.style.setProperty('--f', side); m.e.classList.toggle('bye', m.end - m.t < 0.18);
    }
  };
  UI.unmark = () => { for (const m of live.splice(0)) m.e.remove(); };
})(globalThis.G = globalThis.G || {});
