/* Walking about: the hero under the thumb, Pico at the shoulder, people who stand and stroll, machines that wander, notice and give chase, and what can be done here. */
(function (G) {
  'use strict';
  const T = THREE, F = G.Figs, R = G.Gfx, C = G.Cam, UI = G.UI, W = G.Walk = { st: null, hero: null, pico: null, x: 0, y: 0, z: 0, ry: 0, head: 0, v: 0, side: 1, on: false }, H = Math.hypot, RAD = 0.32;
  const Au = () => G.Audio || { sfx() { } };

  // ---------------------------------------------------------------- the rod: across the back when walking, in the hand when fighting
  // (a place given in the space of the whole figure, as it stands with its arms out, is turned into the space of the bone)
  const restOf = (fig, n) => { const v = [0, 0, 0]; for (let b = fig.bones[n]; b && b.isBone; b = b.parent) { const q = b.userData.rest || (b.userData.rest = b.position.clone()); v[0] += q.x; v[1] += q.y; v[2] += q.z; } return v; };
  function makeRod(id) {
    const g = new T.Group(), m = R.figMat(), P = Math.PI / 2, br = id !== 'rod1'; g.add(F.solid(m, B => {
      const cy = (r0, r1, h, z, c, mat) => B.add(new T.CylinderGeometry(r0, r1, h, 12), c, 'root', { at: [0, 0, z], rot: [P, 0, 0], mat: mat || 'gloss' });
      // home-made: a broom handle, tape, a coil of copper and the bulb of a bed lamp. The bought ones are brass
      cy(0.017, 0.019, 0.34, 0.02, br ? '#5a3020' : '#a8743c'); for (let i = 0; i < 5; i++) cy(0.0215, 0.0215, 0.022, -0.07 + i * 0.034, i % 2 ? (br ? '#d8a048' : '#ec5f1c') : (br ? '#7a3a22' : '#fbf2dd')); cy(0.028, 0.022, 0.04, 0.2, br ? '#e8b850' : '#4a5468', 'metal'); cy(0.014, 0.014, 0.2, 0.31, br ? '#b87a30' : '#8a94a8', 'metal');
      for (let i = 0; i < 7; i++) B.add(new T.TorusGeometry(0.0235, 0.0068, 7, 16), i % 2 ? '#e07a3a' : '#c8622a', 'root', { at: [0, 0, 0.245 + i * 0.019], mat: 'metal' }); cy(0.024, 0.03, 0.03, 0.395, br ? '#e8b850' : '#c8ccd8', 'metal'); if (id !== 'rod4') B.ball([0, 0, 0.452], [0.043, 0.043, 0.05], br ? '#ffd070' : '#fff0b0', 'root', { mat: 'bright' });
      else { cy(0.05, 0.046, 0.034, 0.415, '#3a2a30'); cy(0.053, 0.053, 0.009, 0.433, '#e8b850', 'metal'); B.ball([0, 0, 0.505], [0.053, 0.053, 0.082], '#ffdf9a', 'root', { mat: 'bright' }); B.ball([0, 0, 0.572], [0.031, 0.031, 0.026], '#dfe6ee', 'root', { mat: 'metal' }); for (const s of [1, -1]) B.add(new T.BoxGeometry(0.008, 0.008, 0.1), '#8a6a4a', 'root', { at: [s * 0.053, 0, 0.485] }); }
      if (id === 'rod3') B.add(G.Foes.gearGeo(0.088, 12, 0.028, 0), '#e8b050', 'root', { at: [0, 0, 0.36], mat: 'metal' });
    })); return g;
  }
  W.arm = function (inHand) {
    const S = G.state, h = W.hero; if (!h || !S) return; h.fist(inHand); if (!h.rod || h.rodId !== S.rod) { if (h.rod) h.rod.removeFromParent(); h.rod = makeRod(S.rod); h.rodId = S.rod; } const o = h.rod, put = (bone, p, r) => { o.position.set(...p); o.rotation.set(...r); h.bones[bone].add(o); };
    if (inHand) put('handR', [-0.02, -0.079, 0.02], [0, 0, 0]); else { const r = restOf(h, 'chest'); put('chest', [-0.10 - r[0], 0.70 - r[1], -0.205 - r[2]], [-Math.PI / 2 - 0.12, 0.62, 0]); }
  };

  // ---------------------------------------------------------------- the two travellers, carried from place to place
  W.party = function (S) { if (!W.hero || W.hero.spec.id !== 'hero' + S.look) { if (W.hero) { W.hero.root.removeFromParent(); W.hero.dispose(); } W.hero = F.make(G.Cast['hero' + S.look]); } if (!W.pico) W.pico = G.Foes.make('pico'); W.arm(false); };
  W.put = function (x, z, ry) { W.x = x; W.z = z; W.y = W.st.ground(x, z); W.ry = W.head = ry; W.v = 0; W.hero.root.position.set(x, W.y, z); W.hero.root.rotation.set(0, ry, 0); const p = W.pico.root, at = q => { const X = x + Math.cos(ry) * -0.74 * q - Math.sin(ry) * 0.3, Z = z + Math.sin(ry) * 0.74 * q - Math.cos(ry) * 0.35, r = solve(W.st, X, Z, 0.36); return [r[0], r[1], H(r[0] - X, r[1] - Z)]; }, A = at(1), O = at(-1), g = A[2] <= O[2] + 0.1 ? A : O; W.side = g === A ? 1 : -1; p.position.set(g[0], W.y, g[1]); p.rotation.y = ry; W.pv = 0; C.behind(ry); };
  W.enter = function (st, at) { W.st = st; W.hush = false; st.scene.add(W.hero.root, W.pico.root); W.hero.set('idle').mood(); W.hero.look = null; W.pico.set('idle').mood(); W.pico.root.visible = !W.alone; W.put(...at); C.use(C.follow(W, st)); };

  // ---------------------------------------------------------------- solid things
  function solve(st, x, z, r, me) {
    for (let k = 0; k < 4; k++) { let hit = false;
      for (const b of st.boxes) { const nx = G.clamp(x, b.x0, b.x1), nz = G.clamp(z, b.z0, b.z1), dx = x - nx, dz = z - nz, d = H(dx, dz); if (d >= r) continue; hit = true; if (d > 1e-5) { x = nx + dx / d * r; z = nz + dz / d * r; } else { const e = [[x - b.x0, -1, 0], [b.x1 - x, 1, 0], [z - b.z0, 0, -1], [b.z1 - z, 0, 1]].sort((p, q) => p[0] - q[0])[0]; x += e[1] * (e[0] + r); z += e[2] * (e[0] + r); } }
      const disc = (cx, cz, cr) => { const dx = x - cx, dz = z - cz, d = H(dx, dz), m = cr + r; if (d >= m) return; hit = true; if (d > 1e-5) { x = cx + dx / d * m; z = cz + dz / d * m; } else x += m; }; for (const q of st.rounds) disc(q.x, q.z, q.r); for (const p of st.people) if (p !== me && !p.gone) disc(p.x, p.z, p.r || 0.32); if (!hit) break; }
    const b = st.bounds; if (b) { x = G.clamp(x, b[0] + r, b[2] - r); z = G.clamp(z, b[1] + r, b[3] - r); } return [x, z];
  }
  W.solve = solve;
  // nothing tall between two points
  W.sees = (st, ax, az, bx, bz) => { const d = H(bx - ax, bz - az); return C.clear(st, ax, 1.2, az, (bx - ax) / d, 0, (bz - az) / d, d) > d - 0.4; };

  // ---------------------------------------------------------------- people: { id, x, z, ry, anim, talk(p), frozen, path, gone }
  W.addPerson = function (st, id, x, z, ry, o) { const p = Object.assign({ id, x, z, ry: ry || 0, home: ry || 0, anim: 'idle', v: 0, wait: 1, at: 0 }, o), f = p.fig = F.make(G.Cast[id]); f.root.position.set(x, st.ground(x, z) + (p.up || 0), z); f.root.rotation.y = p.ry; f.set(p.anim); st.scene.add(f.root); st.people.push(p); if (p.frozen) W.freeze(p, true); return p; };
  W.freeze = (p, on) => { p.frozen = on; if (on) { p.fig.update(0.4, true); p.fig.show(p.expr || 'surprise'); p.fig.flash(0.42, [0.12, 0.62, 0.86]); } else { p.fig.flash(0); p.fig.set(p.anim).mood(); } };
  function person(p, dt, st) {
    const f = p.fig, d = H(p.x - W.x, p.z - W.z); f.root.visible = !p.gone && (d < (st.crowd || 46) || !!p.far); if (!f.root.visible || p.frozen) return; if (p.busy) { f.update(dt); return; } if (p.path && !p.talkTo) { if (p.wait > 0) { p.wait -= dt; p.v = 0; } else { const to = p.path[p.at]; if (p.goes !== to || H(p.x - p.wx, p.z - p.wz) > 0.5) { p.goes = to; p.legs = W.way(st, p.x, p.z, to[0], to[1], p); } const [tx, tz] = p.legs[0], a = Math.atan2(tx - p.x, tz - p.z), l = H(tx - p.x, tz - p.z), stop = d < 1.5 && Math.abs(G.angle(Math.atan2(W.x - p.x, W.z - p.z) - a)) < 1; p.ry = G.dampAngle(p.ry, a, 6, dt); p.v = stop ? 0 : 1.15; const s = Math.min(l, p.v * dt); p.x += Math.sin(p.ry) * s; p.z += Math.cos(p.ry) * s; p.wx = p.x; p.wz = p.z; if (l < 0.25) { if (p.legs.length > 1) p.legs.shift(); else { p.at = (p.at + 1) % p.path.length; p.wait = to[2] || 0; p.goes = null; } } } f.speed = p.v; const an = p.v > 0.1 ? 'walk' : p.anim; if (f.anim !== an) f.set(an); } else if (!p.talkTo) p.ry = G.dampAngle(p.ry, p.home, 3, dt);
    const a = G.angle(Math.atan2(W.x - p.x, W.z - p.z) - p.ry), look = d < 3.6 && Math.abs(a) < 1.5 && !p.noLook ? G.clamp(a, -0.8, 0.8) : 0; f.look = f.look || [0, 0]; f.look[0] = G.damp(f.look[0], look, 5, dt); f.look[1] = G.damp(f.look[1], look && p.small !== undefined ? p.small : 0, 5, dt); f.root.position.set(p.x, st.ground(p.x, p.z) + (p.up || 0), p.z); f.root.rotation.y = p.ry; if (d < 28) f.update(dt);
  }

  // ---------------------------------------------------------------- machines that roam: { ids for the fight, x, z, r how far it strays, near how far it sees }
  W.addFoe = function (st, ids, x, z, o) { const q = Object.assign({ ids, x, z, hx: x, hz: z, r: 3, ry: Math.random() * 6, v: 0, t: Math.random() * 2, mode: 'roam', near: 5.6 }, o), m = q.m = G.Foes.make(ids[0]); m.root.position.set(x, st.ground(x, z), z); st.scene.add(m.root); st.foes.push(q); q.tx = x; q.tz = z; return q; };
  // a children's game: it moves only while nobody looks. In the picture it is stone; out of the picture it comes, and one hears it come
  const eyeV = new THREE.Vector3(); function stone(q, dt, st, d) {
    const m = q.m; eyeV.set(q.x, st.ground(q.x, q.z) + 1.1, q.z).project(G.Gfx.camera); const seen = eyeV.z < 1 && Math.abs(eyeV.x) < 1.15 && Math.abs(eyeV.y) < 1.4; if (q.near0 === undefined) { q.near0 = 1; m.root.position.set(q.x, st.ground(q.x, q.z), q.z); m.root.rotation.y = q.ry; m.update(0.3); }
    if (W.on && !seen && d < q.near && d > 0.6) { const a = Math.atan2(W.x - q.x, W.z - q.z), v = Math.min(2.9, 1.2 + d * 0.28); q.ry = G.dampAngle(q.ry, a, 9, dt); [q.x, q.z] = solve(st, q.x + Math.sin(q.ry) * v * dt, q.z + Math.cos(q.ry) * v * dt, 0.42, q); m.speed = v; m.root.position.set(q.x, st.ground(q.x, q.z), q.z); m.root.rotation.y = q.ry; m.update(dt); q.step = (q.step || 0) + dt; q.came = (q.came || 0) + v * dt; if (q.step > 0.42) { q.step = 0; Au().sfx('stepM'); } }
    else if (seen && q.came > 0.9) { q.came = 0; Au().sfx('spot'); UI.pop3(q.x, m.height + 0.35, q.z, '！', 'crit'); }
    if (W.on && d < 1.05 && G.onMeet) G.onMeet(q, seen ? 'hero' : null);
  }
  function foe(q, dt, st) {
    const m = q.m, dx = W.x - q.x, dz = W.z - q.z, d = H(dx, dz); m.root.visible = !q.gone && d < 46 && !(W.hush && !W.on); if (!m.root.visible) return; let want = 0, a = q.ry; q.t -= dt;
    if (q.statue) { stone(q, dt, st, d); return; }
    if (q.still) want = 0; else if (q.mode === 'roam') { if (q.t <= 0) { q.t = 2 + Math.random() * 3.5; const u = Math.random() * 6.283, l = Math.sqrt(Math.random()) * q.r; q.tx = q.hx + Math.cos(u) * l; q.tz = q.hz + Math.sin(u) * l; q.go = Math.random() < 0.75; } if (q.go && H(q.tx - q.x, q.tz - q.z) > 0.3) { a = Math.atan2(q.tx - q.x, q.tz - q.z); want = 1.1; } else q.go = false; const seeA = Math.abs(G.angle(Math.atan2(dx, dz) - q.ry)); if (W.on && !q.shy && d < q.near && (seeA < 1.15 || d < 1.7) && W.sees(st, q.x, q.z, W.x, W.z)) { q.mode = 'spot'; q.t = 0.55; m.set('cast'); Au().sfx('spot'); UI.pop3(q.x, m.height + 0.35, q.z, '！', 'crit'); } }
    else if (q.mode === 'spot') { a = Math.atan2(dx, dz); if (q.t <= 0) { q.mode = 'chase'; q.t = 6; m.set('idle'); } }
    else if (q.mode === 'chase') { a = Math.atan2(dx, dz); want = 3.7; if (q.t <= 0 || d > 10 || H(q.x - q.hx, q.z - q.hz) > q.r + 8 || !W.on) { q.mode = 'back'; q.t = 7; } }
    else if (q.mode === 'back') { a = Math.atan2(q.hx - q.x, q.hz - q.z); want = 1.9; if (H(q.hx - q.x, q.hz - q.z) < 0.6 || q.t <= 0) { q.mode = 'roam'; q.t = 1.5; } }
    q.ry = G.dampAngle(q.ry, a, q.mode === 'chase' ? 7 : 3.5, dt); q.v = G.damp(q.v, want, 5, dt); if (q.v > 0.02) { const x0 = q.x, z0 = q.z; [q.x, q.z] = solve(st, q.x + Math.sin(q.ry) * q.v * dt, q.z + Math.cos(q.ry) * q.v * dt, 0.42, q); if (q.mode === 'roam' && H(q.x - x0, q.z - z0) < q.v * dt * 0.3) q.t = Math.min(q.t, 0.2); } m.speed = q.v; m.root.position.set(q.x, st.ground(q.x, q.z), q.z); m.root.rotation.y = q.ry; if (d < 30) m.update(dt);
    if (W.on && d < 0.95 && G.onMeet) { const back = Math.abs(G.angle(Math.atan2(dx, dz) - q.ry)) > 1.9, first = q.mode === 'roam' || (q.mode === 'spot' && q.t > 0.3) || back ? 'hero' : null; G.onMeet(q, first); }
  }

  // ---------------------------------------------------------------- one step of the walk
  let stepN = 0;
  W.update = function (dt) {
    const st = W.st; if (!st) return; const h = W.hero, p = W.pico; if (W.on) {
      const [sx, sy] = UI.dir(), l = Math.min(1, H(sx, sy)); let want = 0; if (l > 0.05) { W.head = C.yaw + Math.atan2(-sx, sy); want = (1.5 + 3.7 * l * l) * (W.slow || 1); } W.v = G.damp(W.v, want, want > W.v ? 11 : 15, dt); if (W.v < 0.05) W.v = 0; const r0 = W.ry; if (l > 0.05) W.ry = G.dampAngle(W.ry, W.head, 13, dt); h.turn = G.angle(W.ry - r0) / Math.max(dt, 0.004) * 0.12;
      if (W.v) { const a = l > 0.05 ? W.head : W.ry, x0 = W.x, z0 = W.z; [W.x, W.z] = solve(st, W.x + Math.sin(a) * W.v * dt, W.z + Math.cos(a) * W.v * dt, RAD); const real = H(W.x - x0, W.z - z0) / dt; if (real < W.v * 0.4) W.v = Math.max(real, W.v * 0.7); } W.y = G.damp(W.y, st.ground(W.x, W.z), 16, dt); h.root.position.set(W.x, W.y, W.z); h.root.rotation.y = W.ry; h.speed = W.v; const an = W.v > 0.3 ? 'walk' : 'idle'; if (h.anim !== an) h.set(an); const n = Math.floor(h.phase / Math.PI); if (n !== stepN) { stepN = n; if (W.v > 0.8) Au().sfx(st.o.step || 'step'); }
      // Pico keeps at the shoulder, on the side away from walls
      if (!W.alone) { const a = W.ry, spot = q => { const x = W.x + Math.cos(a) * -0.72 * q - Math.sin(a) * 0.5, z = W.z + Math.sin(a) * 0.72 * q - Math.cos(a) * 0.5, [X, Z] = solve(st, x, z, 0.36, p); return [X, Z, H(X - x, Z - z)]; }; let at = spot(W.side); if (at[2] > 0.2) { const o = spot(-W.side); if (o[2] < at[2] - 0.12) { W.side = -W.side; at = o; } } const P = p.root.position, dx = at[0] - P.x, dz = at[1] - P.z, k = 1 - Math.exp(-(3.4 + W.v * 0.35) * dt); P.x += dx * k; P.z += dz * k; P.y = G.damp(P.y, W.y, 6, dt); W.pv = G.damp(W.pv || 0, H(dx * k, dz * k) / Math.max(dt, 0.004), 8, dt); p.speed = Math.min(5, W.pv); p.root.rotation.y = G.dampAngle(p.root.rotation.y, W.pv > 0.7 ? Math.atan2(dx, dz) : W.ry, 6, dt); }
    } else h.speed = h.anim === 'walk' ? h.speed : 0;
    h.update(dt); if (!W.alone) p.update(dt); for (const q of st.people) person(q, dt, st); for (const q of st.foes) if (!q.held) foe(q, dt, st);
    if (W.on) { near(st); for (const z of st.zones) if (!z.done && (!z.when || z.when()) && (z.r ? H(W.x - z.x, W.z - z.z) < z.r : W.x > z.x0 && W.x < z.x1 && W.z > z.z0 && W.z < z.z1)) { if (!z.again) z.done = true; z.fn(); break; } } else W.act = null; UI.act(W.on && W.act ? W.act.label : null); mark(st);
  };
  // what is within reach: the nearest, those before the face first
  function near(st) { let best = null, bd = 1e9; const look = (x, z, r, o) => { const d = H(x - W.x, z - W.z); if (d > r) return; const a = Math.abs(G.angle(Math.atan2(x - W.x, z - W.z) - W.ry)), s = d + a * 0.5; if (s < bd) { bd = s; best = o; } }; for (const p of st.people) if (!p.gone && p.talk) look(p.x, p.z, p.reach || 1.75, { label: p.frozen ? 'しらべる' : '話す', fn: () => p.talk(p), p }); for (const t of st.things) if (t.fn && (!t.when || t.when())) look(t.x, t.z, (t.r || 1.2) + 0.75, { label: t.label || 'しらべる', fn: () => t.fn(t) }); W.act = best; }
  // where to go next: a mark over it, or at the edge of the screen when it is out of sight
  const mk = document.getElementById('mark'); function mark(st) { const g = W.on && st.goal && st.goal(); if (!g) { if (!mk.hidden) mk.hidden = true; return; } const d = H(g[0] - W.x, g[2] - W.z); if (d < (g[3] || 2)) { mk.hidden = true; return; } mk.hidden = false; const [x, y, ok] = UI.at(g[0], g[1], g[2]), w = R.w, h = R.h, m = 30, T0 = 128, B0 = h * 0.62; let X = x, Y = y, side = false; if (!ok) { X = w - x; Y = B0 + 1; } if (X < m || X > w - m || Y < T0 || Y > B0 || !ok) { const cx = w / 2, cy = h * 0.4, vx = X - cx, vy = (ok ? Y : B0 + 200) - cy, s = Math.min(Math.abs((vx > 0 ? w - m - cx : cx - m) / (vx || 1e-6)), Math.abs((vy > 0 ? B0 - cy : cy - T0) / (vy || 1e-6))); X = cx + vx * s; Y = cy + vy * s; side = true; mk.style.setProperty('--a', (Math.atan2(vy, vx) * 57.3 + 90) + 'deg'); } mk.classList.toggle('side', side); mk.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; }
  // the way of those the story sends somewhere: straight on where nothing stands, otherwise round it, at an arm's length. What the start or the end touches does not count, and where there is no way round (a door, a lift) it is the straight line after all
  W.way = function (st, x0, z0, x1, z1, me) {
    const c = G.clamp, O = st.boxes.filter(b => !(b.h <= 0)).map(b => ({ b: [b.x0, b.z0, b.x1, b.z1], d: (x, z) => H(x - c(x, b.x0, b.x1), z - c(z, b.z0, b.z1)) })); for (const q of [...st.rounds, ...st.people.filter(p => p !== me && !p.gone && !p.off).map(p => ({ x: p.x, z: p.z, r: 0.2 }))]) O.push({ b: [q.x - q.r, q.z - q.r, q.x + q.r, q.z + q.r], d: (x, z) => Math.max(0, H(x - q.x, z - q.z) - q.r) });
    for (const r of [0.34, 0.24]) {
      const m = 5, s = 0.2, B = st.bounds || [-1e3, -1e3, 1e3, 1e3], X0 = Math.max(Math.min(x0, x1) - m, Math.min(B[0], x0, x1)), Z0 = Math.max(Math.min(z0, z1) - m, Math.min(B[1], z0, z1)), X1 = Math.min(Math.max(x0, x1) + m, Math.max(B[2], x0, x1)), Z1 = Math.min(Math.max(z0, z1) + m, Math.max(B[3], z0, z1)), D = []; for (const o of O) { const e = Math.min(r, o.d(x0, z0) - 0.02, o.d(x1, z1) - 0.02); if (e > 0.1 && o.b[0] - e < X1 && o.b[2] + e > X0 && o.b[1] - e < Z1 && o.b[3] + e > Z0) D.push([o, e]); }
      const free = (a, b) => { const l = H(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.08); for (const [o, e] of D) for (let i = 1; i < n; i++) if (o.d(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) < e) return false; return true; }, A = [x0, z0], E = [x1, z1]; if (free(A, E)) return [E];
      // squares of 0.2 m; from the start outward, the near ones first
      const nx = Math.ceil((X1 - X0) / s) + 1, nz = Math.ceil((Z1 - Z0) / s) + 1, no = new Uint8Array(nx * nz), from = new Int32Array(nx * nz).fill(-1), done = new Uint8Array(nx * nz), at = (x, z) => Math.round((x - X0) / s) + Math.round((z - Z0) / s) * nx, pt = i => [X0 + (i % nx) * s, Z0 + Math.floor(i / nx) * s]; for (const [o, e] of D) for (let j = Math.max(0, Math.floor((o.b[1] - e - Z0) / s)); j <= Math.min(nz - 1, Math.ceil((o.b[3] + e - Z0) / s)); j++) for (let i = Math.max(0, Math.floor((o.b[0] - e - X0) / s)); i <= Math.min(nx - 1, Math.ceil((o.b[2] + e - X0) / s)); i++) if (o.d(X0 + i * s, Z0 + j * s) < e) no[i + j * nx] = 1;
      const a = at(x0, z0), z = at(x1, z1), Q = [[a]]; no[a] = no[z] = 0; from[a] = a; const cost = new Int32Array(nx * nz).fill(1e9); cost[a] = 0; for (let k = 0; k < Q.length && !done[z]; k++) for (const q of Q[k] || []) { if (done[q]) continue; done[q] = 1; const i = q % nx, j = (q - i) / nx; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { if (!u && !v) continue; const I = i + u, J = j + v, n = I + J * nx, w = k + (u && v ? 14 : 10); if (I < 0 || J < 0 || I >= nx || J >= nz || no[n] || u && v && (no[i + J * nx] || no[I + j * nx]) || w >= cost[n]) continue; cost[n] = w; from[n] = q; (Q[w] = Q[w] || []).push(n); } }
      if (!done[z]) continue; const P = [E]; for (let q = from[z]; q !== a; q = from[q]) P.unshift(pt(q)); P.unshift(A);
      // pulled tight, and the corners taken round
      const L = [A]; for (let i = 0; i < P.length - 1;) { let j = i + 1; for (let n = i + 2; n < P.length && n < j + 6; n++) if (free(P[i], P[n])) j = n; L.push(P[j]); i = j; } const W1 = []; L.forEach((p, i) => { const f = L[i - 1], t = L[i + 1]; if (!f) return; if (!t) { W1.push(p); return; } const k = Math.min(0.5, H(p[0] - f[0], p[1] - f[1]) / 2, H(t[0] - p[0], t[1] - p[1]) / 2), u = q => { const l = H(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + (q[0] - p[0]) / l * k, p[1] + (q[1] - p[1]) / l * k]; }, g = u(f), h = u(t); for (let n = 0; n <= 4; n++) { const v = n / 4, w = 1 - v; W1.push([w * w * g[0] + 2 * w * v * p[0] + v * v * h[0], w * w * g[1] + 2 * w * v * p[1] + v * v * h[1]]); } }); return W1;
    } return [[x1, z1]];
  };
  // moving someone from the story: to a point, at a speed; fig-like: W for the hero, or a person of the place
  W.go = async function (who, x, z, v, face) {
    const h = who === 'hero', f = h ? W.hero : who === 'pico' ? W.pico : who.fig, o = h ? W : who === 'pico' ? { get x() { return f.root.position.x; }, get z() { return f.root.position.z; }, ry: f.root.rotation.y } : who, x0 = o.x, z0 = o.z, y = q => W.st.ground(q[0], q[1]); if (H(x - x0, z - z0) > 0.03) {
      const P = [[x0, z0], ...W.way(W.st, x0, z0, x, z, who)], L = P.map((p, i) => (i ? H(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0)), d = L.reduce((a, b) => a + b, 0); let i = 1, s = 0; f.set('walk'); f.speed = v || 2;
      await G.tween(d / (v || 2) * 1000, k => { while (i < P.length - 1 && d * k > s + L[i]) s += L[i++]; const u = L[i] ? Math.min(1, (d * k - s) / L[i]) : 1, A = P[i - 1], E = P[i], X = A[0] + (E[0] - A[0]) * u, Z = A[1] + (E[1] - A[1]) * u; f.root.position.set(X, y([X, Z]) + (who.up || 0), Z); f.root.rotation.y = G.dampAngle(f.root.rotation.y, Math.atan2(E[0] - A[0], E[1] - A[1]), 10, 1 / 60); if (h) { W.x = X; W.z = Z; W.y = y([X, Z]); } else if (who !== 'pico') { who.x = X; who.z = Z; } }); f.speed = 0; f.set(h || who === 'pico' ? 'idle' : who.anim);
    } if (h) W.ry = W.head = f.root.rotation.y; else if (who !== 'pico') who.ry = who.home = f.root.rotation.y; if (face !== undefined) await W.turn(who, face);
  };
  W.turn = async function (who, a) { const h = who === 'hero', f = h ? W.hero : who === 'pico' ? W.pico : who.fig; if (a && a.root) a = Math.atan2(a.root.position.x - f.root.position.x, a.root.position.z - f.root.position.z); const r0 = f.root.rotation.y, d = G.angle(a - r0); if (Math.abs(d) > 0.05) await G.tween(Math.min(420, 120 + Math.abs(d) * 130), k => { f.root.rotation.y = r0 + d * k; }, G.EASE.io); f.root.rotation.y = a; if (h) W.ry = W.head = a; else if (who !== 'pico') { who.ry = a; } };
})(globalThis.G = globalThis.G || {});
