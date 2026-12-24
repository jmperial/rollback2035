/* 1950: things of tin, glass and black Bakelite, moved by the same cold light, now a hollow square; the avatars of the townspeople;
   and one who stands among copies of themself. */
(function (G) {
  'use strict';
  const T = THREE, R = G.Gfx, F = G.Figs, Foes = G.Foes, Machine = Foes.Machine, sm = G.smooth, TAU = Math.PI * 2, rx = Math.PI / 2, V = (x, y, z) => new T.Vector3(x, y, z);
  const cyl = (r0, r1, h, n) => new T.CylinderGeometry(r0, r1, h, n || 24), DARK = '#26242f', BR = '#d8a048', TIN = '#a9b6bc', GREEN = '#6f9a80', CREAM = '#f0e4c4', RED = '#c0383c';
  // the eye of this town's machines: black glass with a square of light, hollow
  const square = (m, parent, at, r, rot) => { const g = m.group(parent, at); if (rot) g.rotation.set(...rot); m.solid(B => { B.add(cyl(r * 1.22, r * 1.3, r * 0.36, 30), BR, 'root', { rot: [rx, 0, 0], mat: 'metal' }); B.ball([0, 0, r * 0.05], [r * 1.08, r * 1.08, r * 0.46], '#0a1018', 'root', { mat: 'gloss', seg: 26, seg2: 16 }); }, g); const s = r * 0.52, w = r * 0.17; for (const [x, y, a, b] of [[0, s, 2 * s + w, w], [0, -s, 2 * s + w, w], [s, 0, w, 2 * s + w], [-s, 0, w, 2 * s + w]]) m.lamp(new T.BoxGeometry(a, b, w * 0.8), g, [x, y, r * 0.5]); return g; };
  // a lathe whose plan is no circle but a square with round corners
  const squircle = (prof, k, seg) => { const g = F.lathe(prof, seg || 48), p = g.attributes.position, n = k || 5; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < 1e-4) continue; const c = Math.abs(x) / r, s = Math.abs(z) / r, f = 1 / Math.pow(Math.pow(c, n) + Math.pow(s, n), 1 / n); p.setX(i, x * f); p.setZ(i, z * f); } g.computeVertexNormals(); return g; };
  const glass = (geo, col, k) => new T.Mesh(geo, R.lighten(new T.MeshBasicMaterial({ color: col, transparent: true, opacity: k, blending: T.AdditiveBlending, depthWrite: false })));

  // ---------------------------------------------------------------- the tin tortoise: a brain of two valves, and an eye on a stalk that looks for the light
  Foes.D.tortoise = () => {
    const m = new Machine('tortoise', 0.98, 0), b = m.group(m.inner, [0, 0.2, 0]); m.reach = 1.25;
    m.solid(B => {
      B.add(cyl(0.42, 0.44, 0.06, 36), '#5a4a44', 'root', { at: [0, 0.02, 0], mat: 'metal' });
      B.turn(F.prof([[0.52, 0.02], [0.535, 0.06], [0.52, 0.12], [0.47, 0.26], [0.36, 0.4], [0.2, 0.485], [0.001, 0.51]], 26), GREEN, 'root', { seg: 44, mat: 'gloss' }); B.add(new T.TorusGeometry(0.525, 0.028, 10, 48), CREAM, 'root', { at: [0, 0.07, 0], rot: [rx, 0, 0], mat: 'gloss' });
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; B.add(F.sweep(F.curve([[Math.cos(a) * 0.485, 0.24, Math.sin(a) * 0.485], [Math.cos(a) * 0.375, 0.4, Math.sin(a) * 0.375], [Math.cos(a) * 0.2, 0.497, Math.sin(a) * 0.2]], 10), { seg: 6, w: () => 0.011 }), '#47705a', 'root'); for (const [r, y] of [[0.5, 0.17], [0.3, 0.448]]) B.ball([Math.cos(a + 0.45) * r, y, Math.sin(a + 0.45) * r], 0.017, CREAM, 'root', { seg: 8, seg2: 6 }); }
      B.box([0.24, 0.335, -0.32], [0.16, 0.012, 0.13], 0.004, TIN, 'root', { rot: [-0.85, -0.5, 0.35], mat: 'metal' });
      for (const s of [1, -1]) { B.add(cyl(0.045, 0.05, 0.06, 14), DARK, 'root', { at: [s * 0.1, 0.51, -0.06], mat: 'gloss' }); }
    }, b);
    for (const s of [1, -1]) { const v = glass(F.lathe(F.prof([[0.042, 0], [0.047, 0.05], [0.045, 0.12], [0.03, 0.17], [0.008, 0.19], [0.001, 0.2]], 14), 14), '#ffd8a0', 0.4); v.position.set(s * 0.1, 0.535, -0.06); b.add(v); m.lamp(cyl(0.017, 0.017, 0.09, 8), b, [s * 0.1, 0.6, -0.06], null, m.warm || (m.warm = R.glow('#ff9a48', 2.4))); }
    const neck = m.group(b, [0, 0.4, 0.3]); m.solid(B => { B.add(cyl(0.05, 0.06, 0.05, 16), BR, 'root', { mat: 'metal' }); B.add(F.sweep(F.curve([[0, 0, 0], [0, 0.14, 0.02], [0, 0.27, 0.06]], 10), { seg: 10, w: () => 0.026 }), TIN, 'root', { mat: 'metal' }); }, neck); const head = m.group(neck, [0, 0.33, 0.09]); square(m, head, [0, 0, 0.05], 0.115); m.solid(B => { B.add(cyl(0.13, 0.12, 0.14, 26), GREEN, 'root', { at: [0, 0, -0.03], rot: [rx, 0, 0], mat: 'gloss' }); B.box([0, 0.12, 0.03], [0.2, 0.02, 0.2], 0.008, CREAM, 'root', { rot: [0.12, 0, 0] }); }, head);
    const wh = [[0.36, -0.16], [-0.36, -0.16], [0, 0.33]].map(([x, z]) => { const g = m.group(m.inner, [x, 0.13, z]); m.solid(B => { B.add(new T.TorusGeometry(0.095, 0.04, 10, 26), DARK, 'root', { rot: [0, rx, 0] }); B.add(cyl(0.06, 0.06, 0.05, 14), RED, 'root', { rot: [0, 0, rx], mat: 'gloss' }); for (let i = 0; i < 3; i++) B.box([0, 0, 0], [0.056, 0.115, 0.018], 0.004, CREAM, 'root', { rot: [i * 1.047, 0, 0] }); }, g); return g; }); m.solid(B => { B.add(F.sweep(F.curve([[0, 0.14, -0.5], [0, 0.16, -0.62], [0, 0.26, -0.7]], 8), { seg: 6, w: q => 0.016 * (1 - q * 0.6) }), '#5a4a44', 'root'); B.ball([0, 0.28, -0.71], 0.03, RED, 'root', { mat: 'gloss' }); }, b);
    m.step = (dt, t, live) => { const v = m.speed * 7 + (m.anim === 'strike' ? 16 : 0); for (const w of wh) w.rotation.x += dt * v; neck.rotation.y = Math.sin(t * 1.3) * 0.75 * live * (m.anim === 'idle' ? 1 : 0.2); neck.position.y = 0.4 - (1 - live) * 0.16; head.rotation.x = Math.sin(t * 2.1) * 0.08 + (1 - live) * 0.7; b.position.y = 0.2 + Math.abs(Math.sin(t * 9)) * 0.006 * live; b.rotation.z = Math.sin(t * 1.3 + 1) * 0.03 * live; }; return m;
  };

  // ---------------------------------------------------------------- a valve that has climbed out of its socket and walks on its pins
  Foes.D.valve = () => {
    const m = new Machine('valve', 1.62, 0), b = m.group(m.inner, [0, 0.62, 0]); m.reach = 1.15; const env = F.prof([[0.16, 0], [0.24, 0.08], [0.285, 0.26], [0.27, 0.46], [0.19, 0.66], [0.1, 0.8], [0.055, 0.88], [0.001, 0.91]], 34);
    m.solid(B => {
      B.turn(F.prof([[0.001, -0.17], [0.17, -0.17], [0.215, -0.14], [0.22, 0.02], [0.2, 0.06], [0.17, 0.08]], 18), '#3a2a30', 'root', { seg: 32, mat: 'gloss' }); B.add(new T.TorusGeometry(0.212, 0.018, 8, 34), BR, 'root', { at: [0, 0.03, 0], rot: [rx, 0, 0], mat: 'metal' });
      // what is inside: plates on two posts, mica above and below, and the silver at the top
      B.add(cyl(0.115, 0.115, 0.3, 26), '#6a7480', 'root', { at: [0, 0.4, 0], scale: [1, 1, 0.55], mat: 'metal' }); for (const y of [0.24, 0.57]) B.add(cyl(0.2, 0.2, 0.012, 28), '#d8d0b8', 'root', { at: [0, y, 0], mat: 'gloss' }); for (const s of [1, -1]) B.add(cyl(0.011, 0.011, 0.56, 8), TIN, 'root', { at: [s * 0.155, 0.36, 0], mat: 'metal' }); B.ball([0, 0.79, 0], [0.105, 0.07, 0.105], '#dfe6ee', 'root', { mat: 'metal' });
    }, b); const g1 = glass(F.lathe(env, 34), '#9fd8f4', 0.2), g2 = glass(F.lathe(env.map(p => [p[0] * 0.985, p[1]]), 34), '#cfeaff', 0.1); g1.material.side = T.BackSide; b.add(g1, g2); const hot = m.lamp(cyl(0.05, 0.05, 0.4, 12), b, [0, 0.4, 0.075], null, m.warm = R.glow('#ff9a48', 2)), eye = square(m, b, [0, 0.43, 0.2], 0.13); m.solid(B => { for (const [x, y, r] of [[-0.17, 0.62, -0.5]]) B.add(F.sweep(F.curve([[x, y, 0.13], [x - 0.02, y - 0.16, 0.18], [x + 0.005, y - 0.3, 0.185]], 8), { seg: 6, w: q => 0.012 }), '#ffffff', 'root', { mat: 'bright' }); }, b);
    const legs = []; for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, g = m.group(b, [Math.sin(a) * 0.14, -0.15, Math.cos(a) * 0.14]); g.rotation.y = a; const j = m.group(g); m.solid(B => { B.add(F.sweep(F.curve([[0, 0, 0], [0, 0.17, 0.2], [0, 0.12, 0.4], [0, -0.44, 0.5]], 20), { seg: 8, w: q => 0.03 - q * 0.012 }), TIN, 'root', { mat: 'metal' }); B.ball([0, 0.15, 0.3], 0.04, BR, 'root', { mat: 'metal' }); B.ball([0, -0.44, 0.5], 0.035, BR, 'root', { mat: 'metal' }); }, j); legs.push(j); }
    m.step = (dt, t, live) => { const v = m.speed > 0.05 ? 1 : 0.1; legs.forEach((l, i) => { const k = Math.sin(t * 9 + (i % 2) * Math.PI); l.rotation.y = k * 0.24 * v; l.rotation.x = -Math.max(0, Math.cos(t * 9 + (i % 2) * Math.PI)) * 0.34 * v; }); const w = m.anim === 'strike' ? Math.sin(m.q * 3.14) : m.anim === 'guard' ? 0.5 : 0; legs[0].rotation.x -= w * 1.4; legs[5].rotation.x -= w * 1.4; b.position.y = 0.62 + Math.sin(t * 2.2) * 0.025 - (1 - live) * 0.3; b.rotation.z = Math.sin(t * 1.6) * 0.04; m.warm.color.set('#ff9a48').multiplyScalar((1.6 + Math.sin(t * 11) * 0.3 + (m.anim === 'cast' ? 3 : 0)) * live + 0.05); hot.scale.y = 1; eye.rotation.y = Math.sin(t * 0.9) * 0.12; }; return m;
  };

  // ---------------------------------------------------------------- a telephone that stands up on its own cord, and calls
  Foes.D.phone = () => {
    const m = new Machine('phone', 2.0, 0), b = m.group(m.inner, [0, 1.02, 0]), BK = '#34313f'; m.reach = 1.35;
    m.solid(B => {
      B.add(squircle(F.prof([[0.001, -0.32], [0.38, -0.32], [0.42, -0.28], [0.4, -0.2], [0.33, 0.0], [0.27, 0.18], [0.25, 0.26], [0.2, 0.3], [0.001, 0.31]], 26), 4.6, 56), BK, 'root', { scale: [1.05, 1, 0.82], mat: 'gloss' }); B.add(squircle([[0.4, -0.33], [0.43, -0.33], [0.43, -0.29], [0.4, -0.29]], 4.6, 56), BR, 'root', { scale: [1.05, 1, 0.82], mat: 'metal' }); for (const s of [1, -1]) { B.box([s * 0.17, 0.37, 0], [0.07, 0.16, 0.2], 0.03, BK, 'root', { mat: 'gloss' }); B.ball([s * 0.17, 0.46, 0.09], 0.028, BR, 'root', { mat: 'metal' }); }
    }, b);
    // the dial: ten holes, a finger stop; its middle is the eye
    const face = m.group(b, [0, -0.03, 0.305]); face.rotation.x = -0.27; const dial = m.solid(B => { B.add(cyl(0.225, 0.24, 0.035, 40), CREAM, 'root', { rot: [rx, 0, 0], mat: 'gloss' }); for (let i = 0; i < 10; i++) { const a = 0.9 + i * 0.5; B.add(cyl(0.031, 0.031, 0.012, 14), DARK, 'root', { at: [Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.018], rot: [rx, 0, 0] }); } B.add(new T.TorusGeometry(0.232, 0.012, 8, 44), BR, 'root', { at: [0, 0, 0.014], mat: 'metal' }); }, face); square(m, face, [0, 0, 0.03], 0.082);
    const set = m.group(b, [0, 0.5, 0]); m.solid(B => { B.add(F.sweep(F.curve([[-0.36, 0, 0], [-0.2, 0.075, 0], [0.2, 0.075, 0], [0.36, 0, 0]], 18), { seg: 14, w: () => 0.052 }), BK, 'root', { mat: 'gloss' }); for (const s of [1, -1]) { B.add(cyl(0.07, 0.115, 0.1, 24), BK, 'root', { at: [s * 0.39, -0.045, 0], mat: 'gloss' }); B.add(cyl(0.095, 0.095, 0.012, 24), DARK, 'root', { at: [s * 0.39, -0.1, 0] }); } }, set); const bells = [1, -1].map(s => m.solid(B => { B.turn(F.prof([[0.1, 0], [0.095, 0.05], [0.05, 0.09], [0.001, 0.1]], 12), BR, 'root', { seg: 24, mat: 'metal' }); }, b, [s * 0.3, 0.26, -0.12]));
    // the cord: wound like a spring, and it stands on it
    const helix = (r0, r1, h, n, x) => { const p = []; for (let i = 0; i <= n * 12; i++) { const q = i / (n * 12), a = q * n * TAU, r = r0 + (r1 - r0) * q; p.push(V((x || 0) + Math.cos(a) * r, -q * h, Math.sin(a) * r)); } return p; }; const cord = m.group(m.inner, [0, 0.72, 0]); m.solid(B => B.add(F.sweep(helix(0.15, 0.36, 0.68, 6), { seg: 7, w: () => 0.032 }), '#7a4a3a', 'root'), cord); const tail = m.group(b, [-0.39, 0.42, 0.02]); m.solid(B => B.add(F.sweep(F.curve([[0, 0, 0], [-0.2, -0.3, 0.1], [-0.24, -0.6, 0.05], [0, -0.74, 0]], 24), { seg: 7, w: () => 0.018 }), '#7a4a3a', 'root'), tail);
    m.step = (dt, t, live) => { const wk = m.speed > 0.1, hop = wk ? Math.abs(Math.sin(t * 6)) : 0.1 * Math.sin(t * 2.2), ring = m.anim === 'cast' || m.anim === 'strike' || (t % 5.2) < 0.7 && m.anim === 'idle' ? 1 : 0; b.position.y = 1.02 + hop * 0.12 - (1 - live) * 0.42; cord.scale.y = (b.position.y - 0.3) / 0.72; b.rotation.z = Math.sin(t * 1.4) * 0.05 + ring * live * Math.sin(t * 58) * 0.022; set.position.y = 0.5 + ring * live * (0.045 + Math.abs(Math.sin(t * 40)) * 0.03); set.rotation.z = ring * live * Math.sin(t * 47) * 0.1; const s = m.anim === 'strike' ? Math.sin(m.q * 3.14) : 0; set.position.z = s * 0.6; set.rotation.x = s * 1.2; dial.rotation.z = m.anim === 'cast' ? Math.sin(m.q * 6) * 1.2 : Math.max(0, Math.sin(t * 0.8) - 0.6) * 2.4; bells.forEach((g, i) => { g.rotation.z = ring * live * Math.sin(t * 60 + i) * 0.12; }); m.rings = ring; }; return m;
  };

  // ---------------------------------------------------------------- an avatar: the person's own shape, a hollow square in the eye. Struck out or beaten, it falls apart into squares of light
  F.P.off = () => ({ y: -0.02, hips: [0.04, 0, 0], chest: [0.34, 0, 0], head: [0.5, 0, 0.12], armL: [-0.36, 0, 0.05], armR: [-0.36, 0, -0.05], foreL: [-0.05, 0, 0], foreR: [-0.05, 0, 0], legL: [-0.14, 0, 0.05], shinL: [0.24, 0, 0], legR: [-0.14, 0, -0.05], shinR: [0.24, 0, 0] });
  const avatar = who => () => { const f = F.make(who), up = F.proto.update; f.id = 'av_' + who; f.avatar = true; f.reach = 0.95; f.update = function (dt, snap) { const mv = this.speed > 0.25; if (mv && this.anim === 'idle') this.set('walk'); else if (!mv && this.anim === 'walk') this.set('idle'); up.call(this, dt, snap); }; return f; };
  for (const w of ['pc', 'stan', 'edna', 'reg', 'doris', 'colin', 'alan']) Foes.D['av_' + w] = avatar(w);

  // ---------------------------------------------------------------- copies of one figure that move as one: a single body is worked out, and every copy is a picture of it.
  // master: a figure that stands nowhere itself; F.twin(master): one more of it
  F.crowd = who => { const m = F.make(who), bend = F.proto.bend; let last = -1; m.once = function () { if (last === G.time) return; last = G.time; this.root.updateMatrixWorld(true); bend.call(this); }; return m; };
  F.twin = function (m) {
    const root = new T.Group(), inner = new T.Group(), t = { root, inner, master: m, tall: m.tall, height: m.height, no: 0, meshes: [], twin: true, get spec() { return m.spec; }, get bones() { return m.bones; }, bend() { m.once(); }, dispose() { root.removeFromParent(); if (t.flat) t.flat.dispose(); } }; root.add(inner); root.scale.copy(m.root.scale); for (const a of [m.mat, m.line]) { const o = new T.Mesh(m.geo, a); o.frustumCulled = false; o.castShadow = o.receiveShadow = a === m.mat; inner.add(o); t.meshes.push(o); } root.userData.fig = t; return t;
  };

  // ---------------------------------------------------------------- one among many. Places in a shallow bow before the party; the true one moves a breath later than the rest, and looks away
  class Crowd {
    constructor(who, n) {
      this.id = who; this.crowd = true; this.n = n; this.root = new T.Group(); this.root.userData.crowd = this; this.master = F.crowd(who); this.real = F.make(who); this.height = this.real.height; this.tall = this.real.tall; this.reach = 0.7; this.anim = 'idle'; this.expr = 'normal'; this.speed = 0; this.t = 0; this.late = []; this.gather = 1; this.lag = 0.24; this.focus = null; this.shy = 1;
      this.body = Array.from({ length: n }, (_, i) => { const t = i ? F.twin(this.master) : this.real; this.root.add(t.root); return { t, i, real: !i, on: !i, x: 0, z: 0, k: i ? 0 : 1 }; }); this.spotOf = 0; this.set('idle'); for (const b of this.body) b.t.root.visible = b.on; this.put();
    }
    place(i) { const u = i - (this.n - 1) / 2, g = this.gather; return [u * 1.1 * g, Math.abs(u) * (0.34 * g + (1 - g) * 1.5)]; }
    // who stands where: at[place] = body
    set at(l) { this._at = l; } get at() { return this._at; }
    put() { this._at = this._at || this.body.map((_, i) => i); this._at.forEach((b, p) => { const [x, z] = this.place(p); Object.assign(this.body[b], { x, z, p }); }); }
    // the true one to the place s, copies where live[p]
    arrange(s, live) { const rest = this.body.map((_, i) => i).slice(1), at = []; for (let p = 0; p < this.n; p++) at[p] = p === s ? 0 : rest.shift(); this._at = at; at.forEach((b, p) => { const q = this.body[b]; q.p = p; q.on = q.real || !!live[p]; }); this.put(); }
    swap(a, b, ms) { const A = this.body[this._at[a]], B = this.body[this._at[b]], [ax, az] = this.place(a), [bx, bz] = this.place(b), d = 0.55 + Math.abs(a - b) * 0.12; this._at[a] = B.i; this._at[b] = A.i; A.p = b; B.p = a; return G.tween(ms, k => { const s = Math.sin(k * Math.PI) * d; A.x = ax + (bx - ax) * k; A.z = az + (bz - az) * k + s; B.x = bx + (ax - bx) * k; B.z = bz + (az - bz) * k - s; }, G.EASE.io); }
    set(a, o) { this.anim = a; this.o = o; this.master.set(a, o); this.late.push([this.lag, () => this.real.set(a, o)]); return this; }
    mood(e, mark) { this.expr = e || 'normal'; this.master.mood(e, ''); this.late.push([this.lag, () => this.real.mood(e, mark)]); return this; } show() { }
    flash(k, c) { const b = this.focus === null ? this.body[0] : this.body[this._at[this.focus]]; if (b.real) this.real.flash(k, c); }
    talk(on) { this.master.talking = on; this.real.talking = on; }
    // where the one stands that is looked at (or, with nobody in view, the middle of them all)
    spot(p) { p = p === undefined ? this.focus : p; const w = p === null || p === undefined ? [0, 0.2] : this.place(p), r = this.root, c = Math.cos(r.rotation.y), s = Math.sin(r.rotation.y); return V(r.position.x + w[0] * c + w[1] * s, r.position.y, r.position.z - w[0] * s + w[1] * c); }
    // above the head of one of them
    headOf(i) { const b = this.body[i], r = this.root, c = Math.cos(r.rotation.y), q = Math.sin(r.rotation.y); return V(r.position.x + b.x * c + b.z * q, r.position.y + this.height + 0.1, r.position.z - b.x * q + b.z * c); }
    alone() { return this.body.every(b => b.real || !b.on); }
    update(dt) {
      this.t += dt; const mv = this.speed > 0.25, an = mv && this.anim === 'idle' ? 'walk' : this.anim; for (const f of [this.master, this.real]) { f.speed = this.speed; if (f.anim !== an && (an === 'walk' || f.anim === 'walk')) f.set(an, this.o); }
      for (let i = this.late.length - 1; i >= 0; i--) if ((this.late[i][0] -= dt) <= 0) this.late.splice(i, 1)[0][1](); const g = this.anim === 'strike' && !this.alone() ? 0.52 : 1; this.gather = G.damp(this.gather, g, 9, dt); if (g !== 1 || Math.abs(this.gather - 1) > 0.002) this.put();
      // looking away, and back
      const q = this.t % 3.4, a = q < 0.8 ? Math.sin(q / 0.8 * Math.PI) : 0; this.real.look = [a * 0.5 * this.shy, a * 0.18 * this.shy]; if (this.copyLook) this.master.look = [a * 0.5, a * 0.18]; else this.master.look = [0, 0]; this.master.t = this.t; this.real.t = this.t - this.lag; this.master.update(dt); this.real.update(dt);
      for (const b of this.body) { b.k = G.damp(b.k, b.on ? 1 : 0, b.on ? 9 : 14, dt); const r = b.t.root; r.visible = b.k > 0.03; if (!r.visible) continue; r.position.set(b.x, 0, b.z); const s = this.master.root.scale.x; r.scale.set(s * (0.35 + 0.65 * b.k), s * (0.1 + 0.9 * b.k), s * (0.35 + 0.65 * b.k)); if (!b.real) { b.t.inner.position.copy(this.master.inner.position); b.t.inner.quaternion.copy(this.master.inner.quaternion); } }
    }
    dispose() { for (const b of this.body) b.t.dispose(); this.master.dispose(); this.root.removeFromParent(); }
  }
  // the sculpted figures a foe is made of
  Foes.needs = id => id === 'pico' || ['burger', 'fry', 'purin', 'sherbet', 'saltman', 'mack', 'kinton', 'almond'].includes(id) ? [id] : id.startsWith('av_') ? [id.slice(3)] : [];
  Foes.Crowd = Crowd; Foes.D.burger = () => new Crowd('burger', 4);
})(globalThis.G = globalThis.G || {});
