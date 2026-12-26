/* A place: its scene, light, walls to walk round, people, machines, chests; and the particles in its air. */
(function (G) {
  'use strict';
  const T = THREE, R = G.Gfx;
  class Stage {
    constructor(id, o) { this.id = id; this.o = o; this.scene = new T.Scene(); this.boxes = []; this.rounds = []; this.steps = []; this.ups = []; this.people = []; this.foes = []; this.chests = []; this.spots = []; this.zones = []; this.things = []; this.beacons = []; this.marks = {}; this.scene.userData.ground = (x, z) => this.ground(x, z); }
    wall(x0, z0, x1, z1, h) { this.boxes.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), h: h === undefined ? 12 : h }); return this; }
    round(x, z, r, h) { this.rounds.push({ x, z, r, h: h === undefined ? 1 : h }); return this; }
    raise(x0, z0, x1, z1, y) { this.steps.push({ x0, z0, x1, z1, y }); return this; }
    ground(x, z) { let y = 0; for (const s of this.steps) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) { const e = Math.min(x - s.x0, s.x1 - x, z - s.z0, s.z1 - z); const q = s.y * Math.min(1, e / 0.16); if (Math.abs(q) > Math.abs(y)) y = q; } return y; }
    // light, sky and air together
    light(o) { this.L = R.lights(this.scene, o); return this.L; }
    air(sky, look, env) { this.scene.add(R.sky(sky)); this.look = look; }
    lamp(x, y, z, col, k, dist, fl, halo) { const q = this.L.lamp(x, y, z, col, k, dist, fl); (this.halos = this.halos || []).push([x, y, z, col, halo === undefined ? 1 : halo, q]); return q; }
    update(dt, at) { if (this.L) this.L.update(at, dt); for (const f of this.ups) f(dt, at); }
    // the glow round every lamp, one draw for all
    glowLamps() { const H = this.halos || []; if (!H.length) return; const p = R.points(H.length, { add: true, fog: 0.012 }), c = H.map(h => R.C(h[3])); this.scene.add(p); this.ups.push(() => { H.forEach((h, i) => { const f = 0.94 + 0.06 * Math.sin(G.time * 9 + i * 2.1) * Math.sin(G.time * 5.7 + i); p.put(i, h[0], h[1], h[2], 2.5 * h[4], c[i].r, c[i].g, c[i].b, h.off || h[5] && h[5].off ? 0 : 0.62 * f); }); p.flush(); }); }
    dispose() { R.disposeScene(this.scene); }
  }
  G.Stage = Stage;

  // particles: n of them, each born by birth(p) -> sets x y z vx vy vz life size grow r g b a; they fade in and out
  G.Air = {
    make(stage, n, o) {
      const p = R.points(n, { add: o.add !== false, tex: o.puff ? R.puffTex() : null, fog: o.fog === undefined ? 0.02 : o.fog, order: o.order, low: o.low }), L = [], r = Math.random; stage.scene.add(p);
      for (let i = 0; i < n; i++) { const q = { t: 0 }; o.birth(q, i); q.t = r() * q.life; L.push(q); }
      const e = { p, L, k: 1 }; stage.ups.push((dt, at) => { for (let i = 0; i < n; i++) { const q = L[i]; q.t += dt; if (q.t > q.life) { if (o.stop && o.stop()) { p.put(i, 0, -99, 0, 0, 0, 0, 0, 0); continue; } q.t = 0; o.birth(q, i, at); } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (o.move) o.move(q, dt, at); const k = q.t / q.life, a = q.a * Math.min(1, k * (o.inn || 5)) * Math.min(1, (1 - k) * (o.out || 3)) * e.k; p.put(i, q.x, q.y, q.z, q.size + (q.grow || 0) * q.t, q.r, q.g, q.b, a); } p.flush(); }); return e;
    },
    // specks of dust round the hero, catching the light
    dust(stage, n, col, o) { o = o || {}; const c = R.C(col), r = Math.random, W = o.w || 9; return G.Air.make(stage, n, { fog: 0.05, birth(q, i, at) { const a = at || { x: 0, z: 0 }; q.x = a.x + (r() - 0.5) * W * 2; q.y = 0.2 + r() * (o.h || 4); q.z = a.z + (r() - 0.5) * W * 2; q.vx = (r() - 0.5) * 0.16 + (o.wx || 0); q.vy = (r() - 0.4) * 0.12 + (o.wy || 0); q.vz = (r() - 0.5) * 0.16; q.life = 4 + r() * 5; q.size = (o.size || 0.045) * (0.5 + r()); q.r = c.r; q.g = c.g; q.b = c.b; q.a = o.a || 0.55; } }); },
    // banks of low mist drifting along
    mist(stage, n, col, o) { const c = R.C(col), r = Math.random; return G.Air.make(stage, n, { add: false, puff: 1, fog: 0.012, out: 2, inn: 3, order: 4, low: 1, birth(q, i, at) { const a = at || { x: 0, z: 0 }; q.x = a.x + (r() - 0.5) * (o.w || 34); q.z = a.z + (r() - 0.5) * (o.w || 34); q.y = (o.y || 0.35) + r() * (o.h || 0.7); q.vx = (o.wx === undefined ? 0.35 : o.wx) * (0.5 + r()); q.vy = 0.01; q.vz = (r() - 0.5) * 0.1; q.life = 9 + r() * 9; q.size = (o.size || 7) * (0.6 + r() * 0.7); q.grow = 0.1; q.r = c.r; q.g = c.g; q.b = c.b; q.a = o.a || 0.16; } }); },
    smoke(stage, at, o) { const c = R.C(o.col || '#8a8a96'), r = Math.random, n = o.n || 14, S = at; return G.Air.make(stage, n * S.length, { add: !!o.add, puff: 1, fog: o.fog === undefined ? 0.008 : o.fog, birth(q, i) { const s = S[i % S.length], w = o.w || 0.12; q.x = s[0] + (r() - 0.5) * w; q.y = s[1]; q.z = s[2] + (r() - 0.5) * w; q.vx = (o.wx || 0.25) * (0.6 + r() * 0.8); q.vy = (o.up || 0.8) * (0.7 + r() * 0.6); q.vz = (r() - 0.5) * 0.14; q.life = (o.life || 5) * (0.7 + r() * 0.6); q.size = o.size || 0.7; q.grow = o.grow || 0.5; q.r = c.r; q.g = c.g; q.b = c.b; q.a = o.a || 0.35; } }); },
  };
  G.Stages = {};
})(globalThis.G = globalThis.G || {});
