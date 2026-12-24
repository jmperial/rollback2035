/* Sound: the music (recordings made by tools/music, one file for each, looped without a seam) and the small sounds, which are made here.
   Nothing plays before the first touch. */
/* The music of this game was written for it. It is played with the instruments of the MuseScore_General SoundFont,
   which comes with the following notice.

   MuseScore_General SoundFont (MIT, parts PD or CC0):

   MuseScore Drumline (MDL) samples (CC0) by S. Christian Collins & Amir Oosman
   Splendid Grand piano from AKAI S5000 (verified Public Domain)

   Marching Cymbals: open crash samples from Versilian Community Sample Library
   https://github.com/sgossner/VCSL (CC0) by Sam Gossner

   Adaptation for MuseScore_General Copyright © 2018-2021 S. Christian Collins
   Debian packaging, Metronome/documentation © 2018-2021 mirabilos <m@mirbsd.org>

   Fluid (R3) Mono GM soundfont (MIT):

   Mono version Copyright © 2014-2017 Michael Cowgill
   Temple Blocks instrument Copyright © 2002 Ethan Winer
   Drumline Cymbals Copyright © 2016 Michael Schorsch

   (Original Stereo version) Fluid (R3) GM SoundFont (MIT):

   Copyright © 2000-2002, 2008 Frank Wen <getfrank@gmail.com>
   Inclusion into Debian derivatives © 2008 Toby Smithe

   Fluid was constructed in part from samples found in the public
   domain that I [Frank Wen] edited/cleaned/remixed/programmed and
   largely from recordings of my own and in conjunction with the
   people below who helped along the way: Suren M. Seron,
   Scott Hanan, Steve Aupperle, Chris Gillman, Alex Taubr,
   Chris Prola, Andrew Klenk, Winfried Hubbe, Dylan, Tim, Gort,
   Uros Katic, Ethan Winer (http://www.ethanwiner.com)

   Permission is hereby granted, free of charge, to any person
   obtaining a copy of this software and associated documentation
   files (the "Software"), to deal in the Software without
   restriction, including without limitation the rights to use,
   copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the
   Software is furnished to do so, subject to the following
   conditions:

   The above copyright notice and this permission notice shall be
   included in all copies or substantial portions of the Software.

   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
   EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
   OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
   NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
   HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
   WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
   FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
   OTHER DEALINGS IN THE SOFTWARE. */
(function (G) {
  'use strict';
  const Au = G.Audio = { on: true, ctx: null, cur: null, want: null }, REC = G.MUSIC || {}, LEVEL = 0.6;
  // (an iPhone lets sound begin only as the finger leaves the glass, and stops it when a call comes in: ui.js asks at each of these moments)
  const wake = c => { if (document.hidden || c.state === 'running' || c.state === 'closed') return; const p = c.resume(); if (p && p.catch) p.catch(() => { }); };
  Au.unlock = function () {
    if (Au.ctx) { wake(Au.ctx); return; }
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = Au.ctx = new A(); Au.master = c.createGain(); Au.master.gain.value = Au.on ? 0.85 : 0;
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 6; Au.master.connect(lim); lim.connect(c.destination); Au.mg = c.createGain(); Au.mg.connect(Au.master); Au.sg = c.createGain(); Au.sg.gain.value = 0.8; Au.sg.connect(Au.master);
      const n = c.sampleRate * 0.5, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; Au.noise = b;
      // a small room for the sounds
      const w = c.createBuffer(2, c.sampleRate * 0.9, c.sampleRate); for (let k = 0; k < 2; k++) { const q = w.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); } const cv = c.createConvolver(); cv.buffer = w; const rg = c.createGain(); rg.gain.value = 0.16; Au.sg.connect(cv); cv.connect(rg); rg.connect(Au.master);
      if (Au.want) { const q = Au.want; Au.want = null; Au.play(q); } if (Au.wet) Au.rain(Au.wet); jingles();
    } catch (e) { Au.ctx = null; }
  };
  Au.setOn = v => { Au.on = !!v; if (Au.master) Au.master.gain.setTargetAtTime(v ? 0.85 : 0, Au.ctx.currentTime, 0.05); };
  document.addEventListener('visibilitychange', () => { const c = Au.ctx; if (!c) return; if (document.hidden) c.suspend(); else wake(c); });

  // ---------------------------------------------------------------- the recordings
  const bytes = {}, decoded = new Map(); let ok = typeof fetch === 'function' && !/^file:/.test(location.protocol); Au.ready = () => ok;
  const get = n => bytes[n] || (bytes[n] = fetch('music/' + n + '.mp3').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).catch(e => { delete bytes[n]; throw e; }));
  const decode = b => new Promise((y, x) => { const p = Au.ctx.decodeAudioData(b.slice(0), y, x); if (p && p.then) p.then(y, x); });
  async function song(n) { let b = decoded.get(n); if (b) decoded.delete(n); else b = await decode(await get(n)); decoded.set(n, b); while (decoded.size > 3) decoded.delete(decoded.keys().next().value); return b; }
  const NEXT = { title: ['tokyo'], tokyo: ['battle', 'mack'], london: ['battle'], works: ['battle', 'boss'], manchester: ['battle', 'lab'], lab: ['battle', 'boss2'], empty: ['mack'], battle: ['win'], boss: ['win', 'ada'], boss2: ['win', 'ada'], newyork: ['battle', 'board'], board: ['battle', 'boss3'], boss3: ['win', 'ada'], menlo: ['battle', 'ada'], pages: ['battle', 'boss4'], boss4: ['win', 'ada'], view: ['battle', 'boss5'], boss5: ['win', 'ada'], frisco: ['battle', 'voice'], voice: ['boss6'], boss6: ['win', 'ada'], zero: ['boss_mack', 'boss_kinton'], boss_mack: ['win'], boss_kinton: ['win', 'dawn'], dawn: ['title'], boss_almond: ['win', 'class'] };
  Au.play = function (n) {
    if (n === Au.want && !(REC[n] && REC[n].once)) return; Au.want = n; if (!Au.ctx || !ok || !REC[n]) return; hush(REC[n].once ? 0.15 : 0.6); const m = REC[n], c = Au.ctx, cur = Au.cur = { n, g: c.createGain(), src: [], rate: 1 }; cur.g.gain.value = 0; cur.g.connect(Au.mg);
    song(n).then(buf => {
      if (Au.cur !== cur) return; const t0 = c.currentTime + 0.05; cur.g.gain.setValueAtTime(0.0001, t0); cur.g.gain.linearRampToValueAtTime(LEVEL, t0 + (m.once ? 0.03 : 0.7)); const pass = t => { const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = cur.rate; s.connect(cur.g); s.start(t); s.t0 = t; cur.src.push(s); s.onended = () => { cur.src = cur.src.filter(q => q !== s); }; }; pass(t0);
      (NEXT[n] || []).forEach((q, i) => setTimeout(() => { if (ok && REC[q]) get(q).catch(() => { }); }, 1500 + i * 1500)); if (m.once) return;
      cur.next = t0 + m.loop; const keep = cur.keep = () => { if (Au.cur !== cur) return; while (cur.next - c.currentTime < m.loop / cur.rate + 2) { pass(cur.next); cur.next += m.loop / cur.rate; } }; keep(); cur.timer = setInterval(keep, 1000);
    }).catch(() => { if (Au.cur === cur) { Au.cur = null; Au.fails = (Au.fails || 0) + 1; if (Au.fails > 2) ok = false; } });
  };
  function hush(s) { const q = Au.cur; if (!q) return; Au.cur = null; clearInterval(q.timer); const t = Au.ctx.currentTime; try { q.g.gain.cancelScheduledValues(t); q.g.gain.setValueAtTime(q.g.gain.value, t); q.g.gain.linearRampToValueAtTime(0.0001, t + s); } catch (e) { /* ignore */ } setTimeout(() => { for (const x of q.src) try { x.stop(); } catch (e) { /* ignore */ } q.g.disconnect(); }, s * 1000 + 250); }
  // the recording runs faster (and higher), as a tape does. What was already waiting for its turn is taken back and set anew
  Au.tempo = function (r) { const q = Au.cur, c = Au.ctx; if (!q || !c || !q.keep || q.rate === r) return; const t = c.currentTime; let first = q.next; q.src = q.src.filter(s => { if (s.t0 <= t + 0.03) return true; first = Math.min(first, s.t0); s.onended = null; try { s.stop(); } catch (e) { /* ignore */ } s.disconnect(); return false; }); q.next = t + (first - t) * q.rate / r; q.rate = r; for (const s of q.src) s.playbackRate.setTargetAtTime(r, t, 0.08); q.keep(); };
  Au.stop = s => { Au.want = null; if (Au.ctx) hush(s || 0.8); };

  // ---------------------------------------------------------------- the tone under everything when it grows dark (dread.js): two notes that rub against each other, and air. High enough for the speaker of a phone
  let dr = null; Au.drone = function (k) {
    const c = Au.ctx; if (!c || !Au.noise) return; if (!dr) { if (k < 0.05) return; dr = { g: c.createGain(), osc: [] }; dr.g.gain.value = 0.0001; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; f.connect(dr.g); dr.g.connect(Au.master); dr.f = f; for (const [w, h, v] of [['sawtooth', 110, 0.3], ['sawtooth', 116.6, 0.24], ['sine', 164.4, 0.4], ['sine', 233.1, 0.12]]) { const q = c.createOscillator(), a = c.createGain(); q.type = w; q.frequency.value = h; a.gain.value = v; q.connect(a); a.connect(f); q.start(); dr.osc.push(q); } const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.buffer = Au.noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = 480; b.Q.value = 1.3; a.gain.value = 0.35; l.frequency.value = 0.13; lg.gain.value = 0.22; l.connect(lg); lg.connect(a.gain); s.connect(b); b.connect(a); a.connect(dr.g); s.start(); l.start(); }
    const t = c.currentTime; dr.g.gain.setTargetAtTime(k < 0.05 ? 0.0001 : 0.016 + 0.075 * k * k, t, 0.5); dr.f.frequency.setTargetAtTime(380 + 900 * k, t, 0.6);
  };

  // ---------------------------------------------------------------- the small sounds. o(wave, f0, f1, at, length, volume) a tone that slides; n(filter, f0, f1, at, length, volume, q) noise through a filter
  // ---------------------------------------------------------------- rain: a hiss, drops on stone, and a low rush that comes and goes. rain(k): how much (0: none; under a roof about 0.2)
  let rn = null; Au.rain = function (k) {
    const c = Au.ctx; Au.wet = k; if (!c || !Au.noise) return; if (!rn) { if (k < 0.02) return; rn = { g: c.createGain() }; rn.g.gain.value = 0.0001; rn.g.connect(Au.master); const lp = rn.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.connect(rn.g);
      const n = c.sampleRate * 3, b = c.createBuffer(2, n, c.sampleRate), r = G.rngOf(1950); for (let q = 0; q < 2; q++) { const d = b.getChannelData(q); let a = 0; for (let i = 0; i < n; i++) { const w = r() * 2 - 1; a += (w - a) * 0.34; d[i] = (w - a) * 0.13; } for (let i = 0; i < 620; i++) { const at = Math.floor(r() * n), f = 900 + r() * 2600, v = 0.05 + 0.22 * r() * r(), L = Math.floor(c.sampleRate * (0.006 + r() * 0.016)); for (let j = 0; j < L; j++) d[(at + j) % n] += Math.sin(j / c.sampleRate * 6.283 * f * (1 - j / L * 0.25)) * v * Math.exp(-j / L * 5); } }
      const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(lp); s.start(); const m = c.createBufferSource(), mf = c.createBiquadFilter(), mg = c.createGain(), l = c.createOscillator(), lg = c.createGain(); m.buffer = Au.noise; m.loop = true; mf.type = 'bandpass'; mf.frequency.value = 330; mf.Q.value = 0.7; mg.gain.value = 0.12; l.frequency.value = 0.09; lg.gain.value = 0.06; l.connect(lg); lg.connect(mg.gain); m.connect(mf); mf.connect(mg); mg.connect(rn.g); m.start(); l.start(); }
    const t = c.currentTime; rn.g.gain.setTargetAtTime(k < 0.02 ? 0.0001 : 0.06 + 0.34 * k, t, 0.35); rn.lp.frequency.setTargetAtTime(700 + 5200 * k, t, 0.35);
  };

  let T0 = 0; const env = (g, t, v, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0002, t + d); };
  const o = (w, f0, f1, at, d, v, a) => { const c = Au.ctx, q = c.createOscillator(), g = c.createGain(), t = T0 + at; q.type = w; q.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) q.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, v, a || 0.006, d); q.connect(g); g.connect(Au.sg); q.start(t); q.stop(t + d + 0.03); };
  const n = (type, f0, f1, at, d, v, Q, a) => { const c = Au.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = T0 + at; s.buffer = Au.noise; s.loop = true; f.type = type; f.Q.value = Q || 0.8; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, v, a || 0.004, d); s.connect(f); f.connect(g); g.connect(Au.sg); s.start(t, Math.random() * 0.3); s.stop(t + d + 0.03); };
  const bell = (f, at, d, v) => { o('sine', f, 0, at, d, v, 0.002); o('sine', f * 2.76, 0, at, d * 0.5, v * 0.4, 0.002); o('sine', f * 5.4, 0, at, d * 0.22, v * 0.2, 0.002); };
  const tick = (at, v, f) => { n('bandpass', f || 2600, 0, at, 0.03, v, 6); o('sine', (f || 2600) * 0.36, 0, at, 0.03, v * 0.5, 0.001); };
  const SFX = {
    text: () => tick(0, 0.05, 1700 + Math.random() * 300), textP: () => o('triangle', 1250 + Math.random() * 420, 0, 0, 0.035, 0.035), textO: () => { o('sine', 660, 0, 0, 0.06, 0.035, 0.02); o('sine', 990, 0, 0, 0.06, 0.012, 0.02); }, next: () => tick(0, 0.09, 2100), move: () => tick(0, 0.1, 2600), ok: () => { bell(1046, 0, 0.18, 0.09); bell(1568, 0.05, 0.22, 0.07); }, back: () => { bell(784, 0, 0.14, 0.08); bell(587, 0.05, 0.16, 0.07); }, ng: () => { o('triangle', 170, 150, 0, 0.12, 0.13); o('triangle', 170, 140, 0.13, 0.14, 0.12); },
    step: () => { n('lowpass', 500, 220, 0, 0.06, 0.09, 0.7); tick(0.004, 0.018, 1200); }, stepM: () => { n('bandpass', 900, 500, 0, 0.05, 0.06, 1.4); o('sine', 310, 260, 0, 0.05, 0.03); }, spot: () => { o('square', 880, 0, 0, 0.07, 0.05); o('square', 1320, 0, 0.08, 0.2, 0.06); }, encounter: () => { for (let i = 0; i < 8; i++) bell(i % 2 ? 1900 : 2300, i * 0.045, 0.1, 0.07); },
    hit: () => { n('lowpass', 2400, 300, 0, 0.14, 0.34, 0.8); o('triangle', 180, 60, 0, 0.13, 0.3); n('highpass', 3200, 0, 0, 0.04, 0.1); }, crit: () => { SFX.hit(); bell(880, 0.02, 0.5, 0.14); bell(1318, 0.05, 0.5, 0.1); n('highpass', 4200, 0, 0.02, 0.24, 0.1); }, hurt: () => { n('lowpass', 1100, 180, 0, 0.2, 0.3); o('sawtooth', 150, 62, 0, 0.18, 0.12); }, guard: () => { n('bandpass', 1500, 900, 0, 0.09, 0.3, 2.4); bell(520, 0, 0.24, 0.12); }, swing: () => n('bandpass', 700, 2400, 0, 0.17, 0.17, 1.6, 0.05), swing2: () => { n('bandpass', 500, 3200, 0, 0.26, 0.24, 1.6, 0.09); o('sawtooth', 110, 330, 0, 0.24, 0.05, 0.08); },
    beam: () => { o('sawtooth', 1700, 420, 0, 0.38, 0.07, 0.02); o('square', 860, 215, 0, 0.36, 0.05, 0.02); n('bandpass', 3000, 900, 0, 0.36, 0.1, 2); }, skill: () => { [523, 784, 1046, 1568].forEach((f, i) => o('triangle', f, f * 1.01, i * 0.055, 0.22, 0.08)); }, charge: () => { o('sawtooth', 90, 420, 0, 0.6, 0.05, 0.3); n('bandpass', 300, 2600, 0, 0.6, 0.09, 3, 0.4); }, slam: () => { o('sine', 120, 34, 0, 0.5, 0.5); n('lowpass', 900, 120, 0, 0.4, 0.4); }, line: () => { tick(0, 0.12, 1500); tick(0.05, 0.1, 1900); },
    erase: () => { n('bandpass', 5200, 900, 0, 0.3, 0.2, 2); [1760, 1480, 1174, 880].forEach((f, i) => o('square', f, 0, i * 0.05, 0.06, 0.035)); }, rewrite: () => { for (let i = 0; i < 12; i++) tick(i * 0.065, 0.12, 1300 + (i * 373) % 1200); o('triangle', 220, 440, 0.1, 0.7, 0.07, 0.3); }, blank: () => { o('triangle', 330, 290, 0, 0.16, 0.08); o('triangle', 247, 220, 0.2, 0.3, 0.08); }, stop: () => { [1046, 880, 698, 523].forEach((f, i) => o('triangle', f, f * 0.97, i * 0.13, 0.32, 0.1)); o('sine', 300, 60, 0.1, 1.0, 0.16); }, down: () => { n('lowpass', 1800, 90, 0, 0.6, 0.42); o('sawtooth', 220, 40, 0, 0.5, 0.12); for (let i = 0; i < 5; i++) tick(0.12 + i * 0.07, 0.12, 900 + i * 300); }, faint: () => { o('triangle', 392, 98, 0, 0.7, 0.13); n('lowpass', 500, 100, 0.35, 0.2, 0.2); },
    heart: () => { SFX.crit(); o('sine', 70, 36, 0, 0.7, 0.5); bell(1760, 0.12, 0.9, 0.1); }, ready: () => { bell(659, 0, 0.18, 0.07); }, run: () => { for (let i = 0; i < 4; i++) n('lowpass', 700, 260, i * 0.075, 0.05, 0.12); }, mend: () => { [330, 415, 494].forEach((f, i) => o('sine', f, 0, i * 0.09, 0.4, 0.09, 0.05)); n('highpass', 5000, 0, 0, 0.5, 0.03, 1, 0.2); }, heal: () => { [784, 988, 1175, 1568].forEach((f, i) => bell(f, i * 0.07, 0.5, 0.07)); }, wall: () => { o('sine', 220, 440, 0, 0.5, 0.12, 0.1); o('triangle', 440, 880, 0.04, 0.5, 0.06, 0.1); bell(1320, 0.16, 0.7, 0.05); }, sleep: () => { [784, 659, 523].forEach((f, i) => o('sine', f, f * 0.98, i * 0.17, 0.32, 0.08, 0.05)); }, lull: () => { [659, 784, 659, 523].forEach((f, i) => bell(f, i * 0.16, 0.6, 0.06)); }, good: () => { bell(1568, 0, 0.3, 0.12); bell(2093, 0.045, 0.4, 0.1); }, boss: () => { o('sawtooth', 58, 44, 0, 1.6, 0.2, 0.1); n('lowpass', 260, 90, 0, 1.6, 0.34, 1, 0.2); bell(196, 0.05, 2.2, 0.16); }, levelup: () => { [523, 659, 784, 1046].forEach((f, i) => bell(f, i * 0.09, 0.5, 0.1)); },
    coin: () => { bell(1976, 0, 0.12, 0.09); bell(2637, 0.06, 0.34, 0.09); }, chest: () => { n('lowpass', 700, 200, 0, 0.12, 0.3); [784, 988, 1318].forEach((f, i) => bell(f, 0.12 + i * 0.08, 0.4, 0.08)); }, rest: () => { [523, 784, 1046].forEach((f, i) => bell(f, i * 0.14, 0.8, 0.09)); }, chime: () => { bell(440, 0, 2, 0.14); bell(659, 0.3, 2, 0.12); }, key: () => { [440, 587, 659, 698].forEach((f, i) => bell(f * 2, i * 0.16, 0.7, 0.08)); }, save: () => { tick(0, 0.14, 1500); tick(0.12, 0.14, 1100); bell(1175, 0.2, 0.4, 0.08); }, door: () => { n('lowpass', 240, 120, 0, 1.4, 0.4, 1, 0.3); for (let i = 0; i < 9; i++) tick(i * 0.14, 0.12, 700 + (i % 3) * 260); o('sine', 64, 50, 0, 1.4, 0.24, 0.2); }, tick: () => tick(0, 0.22, 2300), tock: () => tick(0, 0.2, 1500), alarm: () => { for (let i = 0; i < 16; i++) bell(i % 2 ? 2093 : 2489, i * 0.05, 0.12, 0.1); }, gear: () => { for (let i = 0; i < 6; i++) tick(i * 0.05, 0.1, 1000 + i * 180); }, warp: () => { o('sawtooth', 60, 1400, 0, 2.2, 0.08, 1.4); n('bandpass', 200, 5200, 0, 2.3, 0.3, 1.4, 1.6); }, glitch: () => { for (let i = 0; i < 7; i++) o('square', 200 + Math.random() * 1800, 0, i * 0.035, 0.03, 0.05); }, eye: () => { o('sine', 330, 332, 0, 1.6, 0.09, 0.4); o('sine', 495, 498, 0.1, 1.5, 0.06, 0.4); }, doubled: () => { bell(1318, 0, 0.16, 0.1); bell(2637, 0.09, 0.3, 0.1); o('sawtooth', 110, 220, 0, 0.3, 0.06); }, dial: () => { tick(0, 0.16, 1900); }, pen: () => { for (let i = 0; i < 9; i++) n('bandpass', 2600 + (i * 577) % 1500, 1900, i * 0.075 + (i % 3) * 0.012, 0.06, 0.09, 1.6, 0.012); }, page: () => { n('bandpass', 1500, 4200, 0, 0.2, 0.13, 0.9, 0.05); n('highpass', 3800, 0, 0.12, 0.1, 0.05); },
    heartbeat: () => { for (const [at, v] of [[0, 0.34], [0.21, 0.22]]) { o('sine', 118, 58, at, 0.16, v, 0.012); n('lowpass', 420, 120, at, 0.1, v * 0.5, 0.9, 0.01); } }, breath: () => { n('bandpass', 900, 1700, 0, 0.55, 0.05, 2.2, 0.22); n('bandpass', 1500, 700, 0.5, 0.7, 0.04, 2.2, 0.25); }, scan: () => { for (let i = 0; i < 10; i++) o('sine', 1480 + (i * 397) % 900, 0, i * 0.045, 0.035, 0.03); }, foresee: () => { o('sine', 494, 523, 0, 0.34, 0.06, 0.05); o('sine', 740, 784, 0.02, 0.32, 0.035, 0.05); tick(0.02, 0.1, 1700); }, read: () => { [622, 587, 466].forEach((f, i) => o('triangle', f, f * 0.98, i * 0.09, 0.26, 0.085)); }, missed: () => { bell(1318, 0, 0.3, 0.1); bell(1976, 0.07, 0.45, 0.1); o('square', 190, 92, 0, 0.16, 0.05); },
    // 1950: thunder; many feet that go when one goes; the teleprinter; the telephone; the slot in a door; the motors that turn the knobs
    thunder: () => { n('highpass', 2600, 0, 0, 0.09, 0.3, 0.7); n('lowpass', 1600, 60, 0.05, 2.4, 0.6, 0.7, 0.03); n('lowpass', 300, 50, 0.5, 2.6, 0.5, 1, 0.3); o('sine', 74, 32, 0.05, 2.0, 0.34, 0.05); }, steps: () => { for (let i = 0; i < 5; i++) { n('lowpass', 520 - i * 30, 200, i * 0.013, 0.07, 0.085, 0.7); n('bandpass', 1700, 900, i * 0.013, 0.05, 0.02, 1.2); } }, stepW: () => { n('lowpass', 560, 230, 0, 0.06, 0.08, 0.7); n('bandpass', 2100, 1000, 0.006, 0.09, 0.035, 0.9); }, tele: () => { tick(0, 0.13, 950 + Math.random() * 240); n('bandpass', 2300, 0, 0.01, 0.03, 0.09, 2); }, ring: () => { for (let k = 0; k < 2; k++) for (let i = 0; i < 11; i++) { const t = k * 0.62 + i * 0.038; o('sine', i % 2 ? 1245 : 1480, 0, t, 0.09, 0.055, 0.002); o('sine', i % 2 ? 2790 : 3320, 0, t, 0.05, 0.022, 0.002); } }, slot: () => { tick(0, 0.16, 760); n('bandpass', 1300, 800, 0.02, 0.07, 0.12, 2); }, slotOff: () => { n('bandpass', 1100, 500, 0, 0.05, 0.2, 2); tick(0.02, 0.2, 620); },
    dark: () => { o('sine', 220, 46, 0, 1.3, 0.3, 0.02); n('lowpass', 900, 70, 0, 1.0, 0.34, 1, 0.01); o('sawtooth', 311, 293, 0.05, 1.2, 0.035, 0.2); o('sawtooth', 329, 311, 0.05, 1.2, 0.03, 0.2); }, clang: () => { n('bandpass', 1900, 700, 0, 0.3, 0.42, 1.8); bell(233, 0, 1.6, 0.26); bell(311, 0.01, 1.3, 0.16); bell(415, 0.02, 1.1, 0.12); o('sine', 130, 40, 0, 0.6, 0.4); }, years: () => { for (let i = 0; i < 16; i++) tick(i * (0.03 + i * 0.0035), 0.1, 1100 + (i % 4) * 160); n('bandpass', 400, 1500, 0, 0.9, 0.09, 1.4, 0.1); }, rip: () => { for (let i = 0; i < 7; i++) n('highpass', 1800 + i * 260, 0, i * 0.045, 0.06, 0.16 + (i % 2) * 0.06, 0.8, 0.004); }, lullaby: () => { [784, 659, 698, 587, 523].forEach((f, i) => bell(f, i * 0.26, 1.1, 0.1)); }, shut: () => { n('lowpass', 1500, 200, 0, 0.16, 0.32); o('sine', 160, 60, 0, 0.2, 0.28); }, open: () => { [392, 523, 659].forEach((f, i) => o('sine', f, f * 1.01, i * 0.07, 0.4, 0.07, 0.04)); n('highpass', 4200, 0, 0, 0.4, 0.03, 1, 0.2); }, wrong: () => { o('triangle', 196, 0, 0, 0.18, 0.12); o('triangle', 185, 0, 0.2, 0.3, 0.12); },
    // 1997: the pager on one's belt; and the same beep, far off, from everybody's
    pager: () => { for (let k = 0; k < 3; k++) { o('square', 2730, 0, k * 0.115, 0.075, 0.035, 0.002); o('sine', 2730, 0, k * 0.115, 0.075, 0.05, 0.002); } }, pagerq: () => { o('sine', 2730, 0, 0, 0.085, 0.034, 0.003); o('sine', 2730, 0, 0.012, 0.08, 0.018, 0.003); o('square', 2730, 0, 0, 0.06, 0.004, 0.003); },
  };
  // the pipes of a street organ. tune(rows, { step: seconds from note to note, cents: out of tune by, vol }): the player's own tune, the same whoever plays it
  const pipe = (f, at, d, v) => { for (const [k, w, a] of [['triangle', 0.5, 0.34], ['sine', 1, 1], ['sine', 2, 0.46], ['sine', 3, 0.2], ['triangle', 4, 0.07]]) o(k, f * w, 0, at, d, v * a, 0.03); o('sine', f * 1.006, 0, at, d, v * 0.5, 0.05); n('bandpass', f * 2.2, 0, at, 0.07, v * 0.35, 3); };
  Au.tune = function (L, q) { q = q || {}; const st = q.step || 0.27; if (!Au.ctx || !Au.on || Au.ctx.state !== 'running') return L.length * st * 1000; T0 = Au.ctx.currentTime + 0.01; try { L.forEach((v, i) => { if (v >= 0) pipe(G.Small.HZ[v] * Math.pow(2, (q.cents || 0) / 1200), i * st, Math.max(0.3, st * 1.35), q.vol || 0.12); }); } catch (e) { /* ignore */ } return L.length * st * 1000; };
  // the ones that are music are recorded too; until one has come, or if it cannot be had, its small version plays
  const JG = { levelup: 'j_levelup', rest: 'j_rest', chest: 'j_chest', chime: 'j_chime', key: 'j_key', encounter: 'j_encounter' }, jing = {}; let asked = false;
  function jingles() { if (asked || !ok) return; asked = true; Object.keys(JG).forEach((k, i) => setTimeout(() => { if (REC[JG[k]]) get(JG[k]).then(decode).then(b => { jing[k] = b; }).catch(() => { }); }, 700 + i * 220)); }
  let last = 0; Au.sfx = function (k) { if (!Au.ctx || !Au.on || Au.ctx.state !== 'running') return; const c = Au.ctx; if (k.slice(0, 4) === 'text') { if (c.currentTime - last < 0.045) return; last = c.currentTime; } T0 = c.currentTime + 0.004; try { if (jing[k]) { const s = c.createBufferSource(), g = c.createGain(); g.gain.value = 0.75; s.buffer = jing[k]; s.connect(g); g.connect(Au.master); s.start(T0); return; } if (SFX[k]) SFX[k](); } catch (e) { /* ignore */ } };
  Au.names = () => Object.keys(SFX);
})(globalThis.G = globalThis.G || {});
