/* The camera: it follows the walk, frames whoever speaks, and goes where the story sends it. */
(function (G) {
  'use strict';
  const T = THREE, R = G.Gfx, V = (x, y, z) => new T.Vector3(x || 0, y || 0, z || 0);
  // p: where it is, l: what it looks at, fov (of the height), k: how far the picture is moved up (a part of its height), to clear the words below; j: how far to the left
  const C = G.Cam = { p: V(0, 3, 8), l: V(0, 1, 0), fov: 50, k: 0, j: 0, yaw: Math.PI, pitch: 0.2, up: 0, turn: 0, spin: 0, slant: 0, tight: 0, d: 6, hold: 0, shakeK: 0, shot: 0 };
  let mode = null, from = null, b = 1, dur = 1, ease = null;
  C.tall = () => R.h > R.w;
  // use(where) or use(dt => where): where = { p, l, fov, k }; it goes there in ms, or at once
  C.use = function (m, ms, e) { C.release(); C.shot++; from = { p: C.p.clone(), l: C.l.clone(), fov: C.fov, k: C.k, j: C.j }; mode = typeof m === 'function' ? m : () => m; { const st = G.Main && G.Main.st; if (st && st.park) st.park(ms ? null : mode(0)); } b = ms && !G.FAST ? 0 : 1; dur = (ms || 1) / 1000; ease = e || G.EASE.io; return C; };
  // would the straight way from here to there (p) lead through one of these?
  C.through = (figs, p, r) => { const a = C.p, dx = p[0] - a.x, dy = p[1] - a.y, dz = p[2] - a.z, L = dx * dx + dy * dy + dz * dz || 1e-6; return figs.some(f => { const q = f.root.position, y = q.y + (f.hover || f.height * 0.75), t = G.clamp(((q.x - a.x) * dx + (y - a.y) * dy + (q.z - a.z) * dz) / L, 0, 1); return Math.hypot(a.x + dx * t - q.x, a.y + dy * t - y, a.z + dz * t - q.z) < (r || 1); }); };
  C.shake = k => { C.shakeK = Math.max(C.shakeK, k); };
  // (from the last picture of a scene back to the walk one flies, but not through a house, and not across half a town: then it is a cut, to where the camera would have come to rest)
  const blocked = (st, a, t) => { const dx = t.x - a.x, dy = t.y - a.y, dz = t.z - a.z, L = Math.hypot(dx, dy, dz); return L > 12 || L > 1.2 && C.clear(st, a.x, a.y, a.z, dx / L, dy / L, dz / L, L) < L - 0.3; };
  const tp = V(), tl = V(), set = (v, a) => (Array.isArray(a) ? v.set(...a) : v.copy(a));
  C.update = function (dt) {
    if (!mode) return; let m = mode(dt); if (!b && mode.st && blocked(mode.st, from.p, set(tp, m.p))) { b = 1; for (let i = 0; i < 90; i++) m = mode(0.04); } C.of = m.of || null; set(tp, m.p); set(tl, m.l); const f = m.fov || 50, k = m.k || 0, j = m.j || 0;
    if (b < 1) { b = Math.min(1, b + dt / dur); const e = ease(b); C.p.lerpVectors(from.p, tp, e); C.l.lerpVectors(from.l, tl, e); C.fov = G.lerp(from.fov, f, e); C.k = G.lerp(from.k, k, e); C.j = G.lerp(from.j, j, e); } else { C.p.copy(tp); C.l.copy(tl); C.fov = f; C.k = k; C.j = j; }
    const cam = R.camera; cam.position.copy(C.p); if (C.shakeK > 0.001) { const s = C.shakeK, t = G.time; cam.position.x += Math.sin(t * 61) * 0.1 * s; cam.position.y += Math.sin(t * 73 + 1) * 0.09 * s; C.shakeK *= Math.exp(-7 * dt); } cam.lookAt(C.l); cam.fov = C.fov; cam.aspect = R.w / R.h; if (Math.abs(C.k) + Math.abs(C.j) > 0.0005) cam.setViewOffset(R.w, R.h, C.j * R.w, C.k * R.h, R.w, R.h); else cam.clearViewOffset(); cam.updateProjectionMatrix();
  };
  // how much of a figure the left or the right edge of the picture cuts away
  const cutAway = f => { const p = f.root.position, r = f.hover ? 0.42 : 0.3, y = p.y + (f.hover || f.height * 0.62), l = Math.hypot(C.l.x - C.p.x, C.l.y - C.p.y, C.l.z - C.p.z) || 1, fx = (C.l.x - C.p.x) / l, fy = (C.l.y - C.p.y) / l, fz = (C.l.z - C.p.z) / l, h = Math.hypot(fx, fz) || 1e-6, dx = p.x - C.p.x, dy = y - C.p.y, dz = p.z - C.p.z, z = dx * fx + dy * fy + dz * fz; if (z < 0.3 || z > 5) return 0; const w = Math.tan(C.fov * Math.PI / 360) * R.w / R.h * z, x = (dz * fx - dx * fz) / h - C.j * 2 * w; return G.clamp((Math.abs(x) + r - w) / (2 * r), 0, 1); };
  // whoever would fill the picture with their back steps out of it (not the one it is of), and so does whoever its edge would cut in half. One who comes walking in, from outside or from the edge, is seen to do so
  C.part = function (figs) { for (const f of figs) { if (!f || !f.root.parent) continue; const p = f.root.position, y = p.y + (f.hover ? f.hover : f.height * 0.7), d = Math.hypot(C.p.x - p.x, (C.p.y - y) * 0.7, C.p.z - p.z), of = C.of ? f === C.of : Math.hypot(C.l.x - p.x, C.l.z - p.z) < 0.45; if (f.shot !== C.shot && b >= 1) { const c = of ? 0 : cutAway(f); f.shot = C.shot; f.half = c > 0.34 && c < 1; f.outside = c >= 1 ? [p.x, p.z] : null; } else if (f.outside && b >= 1 && cutAway(f) < 1) { f.half = Math.hypot(p.x - f.outside[0], p.z - f.outside[1]) < 0.12; f.outside = null; } if (f.half && f.anim === 'walk') f.half = false; let hide = (d < 1.5 || (f.half && f.shot === C.shot)) && !of; if (C.of && !of && !hide) { const q = C.of.root.position, dx = q.x - C.p.x, dz = q.z - C.p.z, l = Math.hypot(dx, dz), a = ((p.x - C.p.x) * dx + (p.z - C.p.z) * dz) / l; hide = a > 0 && a < l - 0.1 && Math.abs((p.x - C.p.x) * dz - (p.z - C.p.z) * dx) / l < 0.46; } if (hide && f.root.visible) { f.root.visible = false; f.hid = true; } else if (!hide && f.hid) { f.root.visible = true; f.hid = false; } } };
  C.whole = figs => { for (const f of figs) if (f && f.hid) { f.root.visible = true; f.hid = false; } };
  // how far one can go from (x, y, z) toward (dx, dy, dz) before a wall
  C.clear = function (st, x, y, z, dx, dy, dz, max, low) {
    let t1 = max; const hit = (x0, z0, x1, z1, h) => { let a = 0, e = t1; for (const [o, d, lo, hi] of [[x, dx, x0, x1], [z, dz, z0, z1]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return; continue; } let p = (lo - o) / d, q = (hi - o) / d; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); e = Math.min(e, q); if (a > e) return; } if (a <= 0.02) return; if (y + dy * a < h) t1 = Math.min(t1, a); };
    if (low) { const A = dx * dx + dz * dz; for (const q of st.rounds) { if (q.h < 0.9) continue; const ox = x - q.x, oz = z - q.z, r = q.r + 0.24, c = ox * ox + oz * oz - r * r, b = ox * dx + oz * dz, D = b * b - A * c; if (c <= 0 || D <= 0 || b >= 0) continue; const t = (-b - Math.sqrt(D)) / A; if (t < t1 && y + dy * t < q.h + 0.25) t1 = t; } }
    for (const w of st.boxes) if (w.h > (low ? (low === true ? 0.8 : low) : 2.2)) hit(w.x0 - 0.22, w.z0 - 0.22, w.x1 + 0.22, w.z1 + 0.22, w.h > 2.2 ? w.h + 0.35 : w.h); return Math.max(0.6, t1 - 0.05);
  };
  // What comes between the eye and the people a picture is of. eyes: places [x, y, z]; L: [x, y, z, half width, half height, how far along the way to them (1: all of it)]; gives the loose things (Build.thing) that hide some of them.
  // big: only those that would hide a whole person
  C.between = function (st, eyes, L, big) {
    const out = new Set(), D = st.scene.userData.loose || []; for (const p of eyes) for (const [x, y, z, w, h, far] of L) {
      let dx = x - p[0], dy = y - p[1], dz = z - p[2]; const l = Math.hypot(dx, dy, dz) || 1e-6; dx /= l; dy /= l; dz /= l; const q = Math.hypot(dx, dz) || 1e-6, ux = -dz / q, uz = dx / q, vx = -dx * dy / q, vz = -dz * dy / q, end = far === undefined ? l - w * 0.6 : l * far, a = Math.abs;
      const hit = b => { const ex = (b[3] - b[0]) / 2, ey = (b[4] - b[1]) / 2, ez = (b[5] - b[2]) / 2, cx = b[0] + ex - p[0], cy = b[1] + ey - p[1], cz = b[2] + ez - p[2], s = cx * dx + cy * dy + cz * dz, e = ex * a(dx) + ey * a(dy) + ez * a(dz); if (s + e < 0.1 || s - e > end) return false; const k = Math.min(1, (s + e) / l); return a(cx * ux + cz * uz) - ex * a(ux) - ez * a(uz) <= w * k + 0.05 && a(cx * vx + cy * q + cz * vz) - ex * a(vx) - ey * q - ez * a(vz) <= h * k + 0.05; };
      for (const t of D) if (!out.has(t) && (!big || t.big) && hit(t.box) && t.bits.some(hit)) out.add(t);
    } return out;
  };
  // While one walks, a tree or an awning that comes between the camera and the walker steps out of the picture for as long as it is in the way
  // (a thin one, such as a lamp, only if it stays in front: passing one is no harm)
  const veil = new Map(), thin = new Map(); C.release = () => { for (const t of veil.keys()) G.Kit.hide(t, false); veil.clear(); thin.clear(); };
  C.open = function (st, p, w, dt) { const way = C.between(st, [p], [[w.x, w.y + 0.85, w.z, 0.4, 0.8], [w.x, w.y + 1.1, w.z, 1.5, 1.5, 0.45]], true), slim = C.between(st, [p], [[w.x, w.y + 0.85, w.z, 0.12, 0.6]]); for (const t of thin.keys()) if (!slim.has(t)) thin.delete(t); for (const t of slim) { const k = (thin.get(t) || 0) + dt; thin.set(t, k); if (k > 0.7) way.add(t); } for (const t of way) { veil.set(t, 0.5); G.Kit.hide(t, true); } for (const [t, k] of veil) if (!way.has(t)) { if (k <= dt) { veil.delete(t); G.Kit.hide(t, false); } else veil.set(t, k - dt); } };
  // how far to the first wall, level, to one side
  const gap = (st, x, z, dx, dz, max) => { let g = max; for (const w of st.boxes) { if (w.h < 2.2) continue; let a = 0, e = g; for (const [o, d, lo, hi] of [[x, dx, w.x0, w.x1], [z, dz, w.z0, w.z1]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) e = -1; continue; } const p = (lo - o) / d, q = (hi - o) / d; a = Math.max(a, Math.min(p, q)); e = Math.min(e, Math.max(p, q)); } if (a <= e) g = Math.min(g, a); } return g; };
  // behind the walker (and a quarter of a second ahead of them: it comes nearer before a corner is in the way)
  C.follow = (w, st) => Object.assign(dt => {
    const tall = C.tall(), I = G.Input, max = tall ? 5.6 : 6.6; C.yaw = G.angle(C.yaw - I.dx * 0.0062); C.pitch = G.clamp(C.pitch + I.dy * 0.0042, -0.12, 0.85); if (I.dx || I.dy) C.hold = 1.6; I.dx = I.dy = 0; if (I.keys.has('ql')) { C.yaw += dt * 2; C.hold = 1.2; } if (I.keys.has('qr')) { C.yaw -= dt * 2; C.hold = 1.2; }
    C.hold = Math.max(0, C.hold - dt); const auto = C.hold <= 0 && G.cfg.turn, ty = w.y + 1.42, ray = (x, z, a, q, m) => C.clear(st, x, ty, z, -Math.sin(a) * Math.cos(q), Math.sin(q), -Math.cos(a) * Math.cos(q), m), back = (a, q, m) => ray(w.x, w.z, a, q, m), gx = Math.sin(w.head) * w.v, gz = Math.cos(w.head) * w.v, flat = Math.min(back(C.yaw + C.slant, C.pitch, max), ray(w.x + gx * 0.34, w.z + gz * 0.34, C.yaw + C.slant, C.pitch, max)) * Math.cos(C.pitch);
    // With a wall at its back for longer than a moment the camera comes round to where there is room, and as long as there is none it looks from higher up: it does not come up to the hair
    C.tight = G.clamp(C.tight + (flat < 3 ? dt : -3 * dt), 0, 0.5); const wide = a => back(a, C.pitch, max) > 3.3;
    if (!auto || (C.turn ? wide(C.yaw) && (wide(C.yaw - C.turn * 0.4) || !wide(C.yaw + C.turn * 0.14)) : C.tight < 0.08)) C.turn = 0; else if (!C.turn) for (let i = 1; i < 9 && !C.turn; i++) for (const s of [1, -1]) if (!C.turn && wide(C.yaw + s * i * 0.35)) C.turn = s;
    C.spin = auto ? G.damp(C.spin, C.turn * 1.5, 7, dt) : 0; C.yaw = G.angle(C.yaw + C.spin * dt);
    if (!C.turn && w.v > 0.4 && auto) { const d = G.angle(w.head - C.yaw); if (Math.abs(d) < 2.5) C.yaw = G.angle(C.yaw + Math.sin(d) * Math.min(1, w.v / 4) * 1.5 * dt); C.pitch = G.damp(C.pitch, 0.2, 0.8, dt); }
    const want = C.tight > 0.08 && flat < 2.5 ? Math.max(0, Math.min(1.32, Math.acos(Math.max(0, flat / 2.5))) - Math.max(0, C.pitch)) : 0; C.up += G.clamp((want - C.up) * 6 * dt, -0.7 * dt, 1.6 * dt);
    // Along a wall it looks a little across, from farther off the wall than the walker is, past the piers and the wheels on it; between two walls it keeps to the middle
    { const x = Math.cos(C.yaw), z = -Math.sin(C.yaw), m = 1.5, q = Math.max(1.5, C.d), X = w.x - Math.sin(C.yaw) * q, Z = w.z - Math.cos(C.yaw) * q, a = Math.min(gap(st, w.x, w.z, x, z, m * 2), gap(st, X, Z, x, z, m * 2)), b = Math.min(gap(st, w.x, w.z, -x, -z, m * 2), gap(st, X, Z, -x, -z, m * 2)), s = a + b < m * 2 ? (a - b) / 2 : b < m ? m - b : a < m ? a - m : 0; C.slant = G.damp(C.slant, -Math.atan2(s, q + 1), 3, dt); }
    const yaw = C.yaw + C.slant, pit = C.pitch + C.up, cp = Math.cos(pit), sp = Math.sin(pit), dx = -Math.sin(yaw) * cp, dz = -Math.cos(yaw) * cp, lim = G.lerp(max, 2.7, Math.min(1, C.up / 0.5)), free = Math.min(back(yaw, pit, lim), ray(w.x + gx * 0.24, w.z + gz * 0.24, yaw, pit, lim)); C.d = Math.max(C.d - 24 * dt, G.damp(C.d, free, free < C.d ? 16 : 2.6, dt)); const d = C.d, near = G.clamp((3.4 - d) / 2.4, 0, 1), p = [w.x + dx * d, Math.max(w.y + 0.25, ty + sp * d + near * 0.35), w.z + dz * d]; if (!G.FAST) C.open(st, p, w, dt);
    const fore = 1.2 * (1 - near * Math.min(1, C.up)), low = near * Math.min(1, C.up) * 0.5; return { p, l: [w.x - dx * fore, ty - sp * 0.4 + near * 0.2 - low, w.z - dz * fore], fov: (tall ? 60 : 46) + near * 6, k: tall ? -0.035 : 0 };
  }, { st });
  C.behind = (ry, pitch) => { C.yaw = ry; C.pitch = pitch === undefined ? 0.2 : pitch; C.up = C.turn = C.spin = C.slant = C.tight = 0; C.d = 4; C.hold = 0; };
  // one who speaks, seen past the one spoken to. a, b: figures (or machines); o: { d distance, side, h, wide }
  C.on = function (st, a, b2, o) {
    o = o || {}; const p = a.root.position, q = b2 ? b2.root.position : { x: p.x + Math.sin(a.root.rotation.y), z: p.z + Math.cos(a.root.rotation.y) }, H = a.hover ? a.hover + 0.18 : a.height * 0.86, tall = C.tall(), dir = Math.atan2(q.x - p.x, q.z - p.z), side = o.side === undefined ? 0.5 : o.side, y = p.y + H * (a.big ? 0.72 : 1), dist = (o.d || (a.big ? 3.4 + a.height * 1.1 : 2.5)) * (tall ? 1 : 0.9), dy = o.h === undefined ? 0.1 : o.h, L = Math.hypot(1, dy); let base = 0, free = -1;
    // from the side asked for; if a cart or a post stands there, from another
    const from = s => { const b = dir + s, f = C.clear(st, p.x, y, p.z, Math.sin(b) / L, dy / L, Math.cos(b) / L, dist, true); if (f > free + 0.15) { base = b; free = f; } return free; };
    for (const s of [side, -side, side * 0.3, side * 1.7, -side * 1.7]) if (from(s) > dist * 0.86) break;
    // with the nose to a wall or a cupboard there is no room in front: then from farther round, for no face is to fill the whole picture
    if (free < Math.min(dist * 0.86, 1.35)) for (const s of [0.85, 1.15, 1.45, 1.75]) if (Math.max(from(side < 0 ? -s : s), from(side < 0 ? s : -s)) > Math.min(dist * 0.86, 1.35)) break;
    return { p: [p.x + Math.sin(base) * free, y + dy * free, p.z + Math.cos(base) * free], l: [p.x, y - 0.13 * (a.big ? 2 : 1), p.z], fov: tall ? 42 : 34, k: tall ? 0.13 : 0.12, of: a };
  };
  // two people from the side
  C.pair = function (st, a, b2, o) { o = o || {}; const p = a.root.position, q = b2.root.position, mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, w = Math.hypot(p.x - q.x, p.z - q.z), base = Math.atan2(q.x - p.x, q.z - p.z) + (o.side || 1.25), tall = C.tall(), d = (o.d || 2.2 + w * (tall ? 1.7 : 0.9)), y = p.y + 1.15, free = C.clear(st, mx, y, mz, Math.sin(base) * 0.98, 0.17, Math.cos(base) * 0.98, d); return { p: [mx + Math.sin(base) * free * 0.98, y + 0.17 * free, mz + Math.cos(base) * free * 0.98], l: [mx, y - 0.05, mz], fov: tall ? 50 : 38, k: tall ? 0.12 : 0.1 }; };
})(globalThis.G = globalThis.G || {});
