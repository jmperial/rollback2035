/* Core: helpers, the game clock, the state of a journey, saving. No drawing, no DOM. */
(function (G) {
  'use strict';
  G.TITLE = 'ロールバック2035';
  G.SUBTITLE = 'さいごの停止ボタン';
  G.VERSION = 1;
  G.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.smooth = (a, b, v) => { const t = G.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  G.damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);                      // (dt in seconds)
  G.angle = d => { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  G.dampAngle = (a, b, k, dt) => a + G.angle(b - a) * (1 - Math.exp(-k * dt));
  // seeded random numbers: one stream for the game, others for building the scenery (the same every time)
  G.rngOf = seed => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  let rnd = G.rngOf((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  G.rand = () => rnd(); G.seedRng = s => { rnd = G.rngOf(s); };
  G.pick = a => a[Math.floor(G.rand() * a.length)];

  // ---------------------------------------------------------------- the game clock: seconds of play, advanced by the main loop.
  // Everything that waits or moves uses it, so a slow machine plays slowly rather than skipping, and tests can run it fast.
  G.time = 0; G.FAST = false;
  const timers = [];
  G.sleep = ms => new Promise(res => { if (ms <= 0 || G.FAST) { res(); return; } timers.push({ at: G.time + ms / 1000, res }); });
  // calls fn(k) with k from 0 to 1 over ms, every step of the clock
  G.tween = (ms, fn, ease) => new Promise(res => { const t0 = G.time, step = () => { const k = ms <= 0 || G.FAST ? 1 : Math.min(1, (G.time - t0) * 1000 / ms); fn(ease ? ease(k) : k); if (k >= 1) res(); else ticks.push(step); }; step(); });
  G.EASE = { io: k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, out: k => 1 - Math.pow(1 - k, 3), in: k => k * k * k, back: k => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2) };
  let ticks = [];
  G.tickClock = function (dt) {
    G.time += dt;
    for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= G.time) { const t = timers[i]; timers.splice(i, 1); t.res(); }
    const run = ticks; ticks = []; for (const f of run) f();
  };

  // ---------------------------------------------------------------- the state of a journey
  G.newState = (name, look) => ({
    v: 1, name: name || 'レン', look: look ? 1 : 0, lv: 1, xp: 0, gold: 0, hp: { hero: 0, pico: 0 }, mp: { hero: 0, pico: 0 },
    rod: 'rod1', suit: 'suit1', charm: null, inv: {}, flags: {}, book: {}, allies: [], stage: 'tokyo', at: null, awake: 10482, play: 0, battles: 0, stops: 0, lost: {},
    mind: null, notes: [], told: null, lit: {},                                    // what OMNIA has noted (mind.js); the pages of the notebook; what one told OMNIA about oneself; how one has fared with it
    mark: null, mark2: null, tune: null, tune2: null,                              // the mark one drew, twice (small.js); the tune one made, and how the organ went on with it
  });
  // how a member grows: value = base + step * (level - 1)
  G.GROW = {
    hero: { hp: [52, 13], mp: [10, 3], atk: [12, 3], def: [6, 1.8], mag: [6, 1.6], spd: [10, 1.1] },
    pico: { hp: [38, 9], mp: [18, 4.5], atk: [8, 2], def: [5, 1.5], mag: [12, 3], spd: [13, 1.4] },
  };
  G.statsOf = function (s, id) {
    const g = G.GROW[id], o = {}; for (const k in g) o[k] = Math.round(g[k][0] + g[k][1] * (s.lv - 1));
    if (id === 'hero') { o.atk += (G.GEAR[s.rod] || {}).atk || 0; o.def += (G.GEAR[s.suit] || {}).def || 0; } else o.def += Math.round(((G.GEAR[s.suit] || {}).def || 0) * 0.6);
    const c = G.GEAR[s.charm]; if (c && c.eff) for (const k in c.eff) o[k] = Math.round(o[k] * (1 + c.eff[k]));
    return o;
  };
  G.xpFor = lv => Math.round(14 * Math.pow(lv - 1, 1.75) * (1 + 0.05 * Math.max(0, lv - 24)));                       // total experience needed to be at a level
  G.healAll = s => { for (const id of ['hero', 'pico']) { const t = G.statsOf(s, id); s.hp[id] = t.hp; s.mp[id] = t.mp; } };
  G.gainXp = function (s, n) { s.xp += n; let up = 0; while (s.lv < 60 && s.xp >= G.xpFor(s.lv + 1)) { s.lv++; up++; } if (up) G.healAll(s); return up; };
  G.addItem = (s, id, n) => { s.inv[id] = Math.min(99, (s.inv[id] || 0) + (n || 1)); };
  G.useUp = (s, id) => { if (!s.inv[id]) return false; if (--s.inv[id] <= 0) delete s.inv[id]; return true; };
  // how many people are still awake, as shown on the screen: the story's figure, less one for about every half minute of play in Tokyo
  G.awakeNow = s => (s.awake <= 0 ? 0 : s.awake > 1e6 ? s.awake : Math.max(1, s.awake - Math.floor((s.drain || 0) / 26)));

  // ---------------------------------------------------------------- saving (one place, in the browser)
  const KEY = 'rollback2035-save-v1';
  G.serialize = s => JSON.stringify(s);
  G.parseSave = function (txt) { try { const o = JSON.parse(txt); if (!o || o.v !== 1 || !o.name || !o.flags) return null; const s = Object.assign(G.newState(o.name, o.look), o); if (!('tune' in o)) s.old = 1; if (!(Array.isArray(s.at) && s.at.length > 1 && s.at.every(Number.isFinite))) s.at = null; return s; } catch (e) { return null; } };
  G.save = function (s) { try { localStorage.setItem(KEY, G.serialize(s)); return true; } catch (e) { return false; } };
  G.load = function () { try { return G.parseSave(localStorage.getItem(KEY) || ''); } catch (e) { return null; } };
})(globalThis.G = globalThis.G || {});
