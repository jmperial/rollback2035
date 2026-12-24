/* Things that stand about: the lantern one can rest at, trunks to open, and the big blue picture of somebody that OMNIA hangs in the air. */
(function (G) {
  'use strict';
  const T = THREE, R = G.Gfx, F = G.Figs, P = G.Props = {}, X = Math.PI / 2, TAU = Math.PI * 2;
  const stick = (B, a, b, w, col, mat) => B.add(F.sweep(F.curve([a, [(a[0] + b[0]) / 2 + 0.006, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 - 0.006], b], 6), { seg: 7, w: s => w * (1 - 0.2 * s) }), col, 'root', { mat: mat || 'cloth' });
  const PATCH = ['#ec5f1c', '#1c7f86', '#f4b62f', '#3d62a8', '#c7362f', '#4d9a4a'];

  // three broomsticks tied at the top, a stable lamp hung between them, and a string of rags from the hero's blanket: a place to rest
  P.lantern = function (st, x, z, ry, fn) {
    const g = new T.Group(), y = st.ground(x, z); g.position.set(x, y, z); g.rotation.y = ry || 0.4; const m = R.figMat(), glow = R.glow('#ffc060', 2.5);
    g.add(F.solid(m, B => {
      for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5; stick(B, [Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46], [Math.cos(a) * -0.075, 1.52, Math.sin(a) * -0.075], 0.023, i % 2 ? '#a8743c' : '#96632e'); B.add(new T.CylinderGeometry(0.03, 0.033, 0.05, 9), '#3a3440', 'root', { at: [Math.cos(a) * 0.455, 0.025, Math.sin(a) * 0.455] }); }
      for (let i = 0; i < 4; i++) B.ring([0, 1.31 + i * 0.017, 0], 0.05, 0.011, i % 2 ? '#e8dcc0' : '#c8b890', 'root');
      // the lamp
      stick(B, [0, 1.3, 0], [0, 1.02, 0], 0.007, '#3a3440'); B.ring([0, 0.985, 0], 0.052, 0.008, '#c8903c', 'root', { rot: [0, 0.6, 0], mat: 'metal' }); B.turn([[0.001, 0.95], [0.035, 0.945], [0.05, 0.91], [0.115, 0.87], [0.12, 0.85], [0.06, 0.845]], '#d8a048', 'root', { seg: 18, mat: 'metal' }); B.turn([[0.001, 0.57], [0.125, 0.57], [0.135, 0.6], [0.12, 0.635], [0.075, 0.655], [0.06, 0.66]], '#c8842c', 'root', { seg: 18, mat: 'metal' });
      for (let i = 0; i < 4; i++) { const a = i * X + 0.4; stick(B, [Math.cos(a) * 0.1, 0.63, Math.sin(a) * 0.1], [Math.cos(a) * 0.1, 0.86, Math.sin(a) * 0.1], 0.008, '#a8702c', 'metal'); }
      // the rags, on a string down two of the sticks
      for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) { const a = k * TAU / 3 + 0.5, s = 0.24 + i * 0.22, r = 0.46 + (-0.075 - 0.46) * (1 - s), h = 1.52 * (1 - s); B.add(new T.ConeGeometry(0.062, 0.15, 3), PATCH[(k * 3 + i) % 6], 'root', { at: [Math.cos(a) * (r + 0.03), h - 0.07, Math.sin(a) * (r + 0.03)], rot: [Math.PI, -a + 0.3 * i, 0], scale: [1, 1, 0.16] }); }
      B.box([0.34, 0.09, 0.3], [0.3, 0.17, 0.22], 0.045, '#4a7a58', 'root', { rot: [0, 0.5, 0] }); B.box([0.34, 0.19, 0.3], [0.31, 0.045, 0.23], 0.02, '#3d6549', 'root', { rot: [0, 0.5, 0] }); B.ball([-0.34, 0.075, 0.22], [0.075, 0.075, 0.075], '#8a94a8', 'root', { mat: 'metal' });
    })); const f = new T.Mesh(new T.SphereGeometry(0.052, 14, 10), glow); f.position.y = 0.745; f.scale.y = 1.5; g.add(f); st.scene.add(g); st.round(x, z, 0.46, 1); const c = R.C('#ffb458'), hal = R.points(1, { add: true, fog: 0.012 }); st.scene.add(hal); st.L.lamp(x, y + 1.0, z, '#ffb058', 9, 8, 0.12);
    st.ups.push(() => { const k = 0.9 + 0.1 * Math.sin(G.time * 8 + x) * Math.sin(G.time * 5.3); f.scale.set(k, 1.5 * k, k); hal.put(0, x, y + 0.745, z, 1.9, c.r, c.g, c.b, 0.62 * k); hal.flush(); });
    const t = { x, z, r: 1.15, id: 'rest', label: 'やすむ', fn }; st.things.push(t); st.beacons.push(t); return t;
  };

  // a traveller's trunk. o: { open, label }
  P.trunk = function (st, x, z, ry, o) {
    o = o || {}; const g = new T.Group(), m = R.figMat(), y = st.ground(x, z), W2 = 0.36, D2 = 0.235, H0 = 0.3; g.position.set(x, y, z); g.rotation.y = ry || 0; const c = o.c || '#9a5a30', lid = new T.Group(); lid.position.set(0, H0, -D2);
    g.add(F.solid(m, B => { B.box([0, H0 / 2 + 0.01, 0], [W2 * 2, H0, D2 * 2], 0.03, c, 'root'); B.box([0, H0 - 0.012, 0.004], [W2 * 2 - 0.06, 0.03, D2 * 2 - 0.05], 0.01, '#241410', 'root'); for (const s of [-1, 1]) { B.box([s * 0.19, H0 / 2 + 0.01, 0], [0.065, H0 + 0.022, D2 * 2 + 0.022], 0.012, '#5a3018', 'root', { mat: 'leather' }); for (const q of [-1, 1]) B.box([s * (W2 - 0.03), 0.055, q * (D2 - 0.03)], [0.1, 0.11, 0.1], 0.02, '#d8a048', 'root', { mat: 'metal' }); B.ring([s * (W2 + 0.012), H0 * 0.6, 0], 0.055, 0.012, '#5a3018', 'root', { rot: [0, X, 0] }); } B.box([0, H0 - 0.05, D2 + 0.012], [0.09, 0.1, 0.03], 0.012, '#d8a048', 'root', { mat: 'metal' }); }));
    lid.add(F.solid(m, B => { const pr = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; pr.push([Math.cos(a), Math.sin(a)]); } B.add(F.sweep(F.curve([[-W2, 0, D2], [0, 0, D2], [W2, 0, D2]], 6), { seg: 20, w: () => D2 + 0.004, t: () => 0.13, up: () => new T.Vector3(0, 1, 0) }), c, 'root'); for (const s of [-1, 1]) { B.add(new T.CylinderGeometry(D2 + 0.004, D2 + 0.004, 0.012, 24), '#8a4e28', 'root', { at: [s * W2, 0, D2], rot: [0, 0, X], scale: [0.13 / D2, 1, 1] }); B.add(F.sweep(F.curve([[s * 0.19 - 0.033, 0, D2], [s * 0.19 + 0.033, 0, D2]], 3), { seg: 20, w: () => D2 + 0.016, t: () => 0.142, up: () => new T.Vector3(0, 1, 0) }), '#5a3018', 'root', { mat: 'leather' }); } B.box([0, 0.0, D2 * 2 + 0.012], [0.1, 0.07, 0.03], 0.012, '#e8b850', 'root', { mat: 'metal' });
      // stickers of cities it has been to
      B.add(new T.CylinderGeometry(0.05, 0.05, 0.006, 16), '#1c7f86', 'root', { at: [-0.02, 0.122, D2 + 0.06], rot: [0.25, 0, 0.0] }); B.box([0.075, 0.125, D2 - 0.03], [0.09, 0.006, 0.06], 0.002, '#f4b62f', 'root', { rot: [0, 0.35, 0] }); })); g.add(lid); st.scene.add(g); st.round(x, z, 0.4, 1);
    let k = o.open ? 1 : 0, want = k; const pose = () => { lid.rotation.x = -1.95 * k; }; pose(); st.ups.push(dt => { if (k === want) return; k = Math.min(1, k + dt * 2.6); pose(); }); const t = { x, z, r: 0.95, id: 'trunk', label: 'あける', when: () => !want, open: () => { want = 1; }, fn: o.fn, g }; st.things.push(t); st.chests.push(t); return t;
  };

  // the notebook of the hero's mother: a school notebook, a strip of cloth down its back, a white label with her name. It lies open before the chest, held at both edges
  // an umbrella in the raised right hand: eight ribs, the cloth hanging a little between them. fig: whose hand (or, with o.like, one of a crowd who moves as fig does)
  P.brolly = function (fig, col, o) {
    o = o || {}; const N = 8, RR = 0.66, HH = 0.27, nu = 7, na = N * 6, pos = [], ix = [], th = a => Math.abs(Math.sin(a * N / 2)), at = (u, a) => { const s = Math.pow(th(a), 0.8), r = RR * u * (1 - 0.055 * s * u); return [Math.cos(a) * r, HH * (1 - Math.pow(u, 1.9)) - 0.05 * s * u * u, Math.sin(a) * r]; };
    for (let i = 0; i <= nu; i++) for (let j = 0; j < na; j++) pos.push(...at(i / nu, j / na * TAU)); for (let i = 0; i < nu; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na, c = a + na, d = b + na; ix.push(a, b, c, b, d, c); } const n0 = pos.length / 3; for (let i = 0; i < n0; i++) pos.push(pos[i * 3] * 0.985, pos[i * 3 + 1] - 0.012, pos[i * 3 + 2] * 0.985); for (let k = 0, L = ix.length; k < L; k += 3) ix.push(ix[k] + n0, ix[k + 2] + n0, ix[k + 1] + n0); const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(ix); geo.computeVertexNormals();
    const c0 = new T.Color(col || '#33304a'), c1 = c0.clone().multiplyScalar(0.62), g = new T.Group(); g.add(F.solid(R.figMat(), B => {
      B.add(geo, (x, y, z) => { const a = Math.atan2(z, x), r = Math.hypot(x, z) / RR; return th(a) < 0.16 && r > 0.06 || r > 0.96 ? c1 : c0; }, 'root', { at: [0, 0.62, 0] }); B.add(new T.ConeGeometry(0.014, 0.09, 8), '#d8b070', 'root', { at: [0, 0.93, 0], mat: 'metal' }); for (let i = 0; i < N; i++) { const a = i / N * TAU, e = at(1, a); B.ball([e[0], e[1] + 0.62, e[2]], 0.012, '#d8b070', 'root', { seg: 7, seg2: 5 }); }
      B.add(F.sweep(F.curve([[0, 0.88, 0], [0, 0.4, 0], [0, -0.1, 0]], 6), { seg: 7, w: () => 0.0095 }), '#4a3a34', 'root'); B.add(F.sweep(F.curve([[0, -0.08, 0], [0, -0.2, 0], [0.012, -0.25, 0], [0.05, -0.272, 0], [0.085, -0.24, 0], [0.086, -0.2, 0]], 18), { seg: 9, w: () => 0.016 }), '#a86a34', 'root', { mat: 'gloss' });
    }));
    // the shaft goes up through the fist, a little back over the head
    const src = o.like || fig; src.update(0, true); src.root.updateMatrixWorld(true); const h = new T.Vector3(), b = fig.twin ? fig.inner : fig.bones.chest; src.bones.handR.getWorldPosition(h); (o.like ? src.inner : b).worldToLocal(h); g.position.copy(h); g.position.y += 0.05; if (!o.like) { const q = new T.Quaternion(), r = new T.Quaternion(); b.getWorldQuaternion(q); fig.root.getWorldQuaternion(r); g.quaternion.copy(q.invert().multiply(r)); } g.rotateX(-0.16); g.rotateZ(-0.12); b.add(g); fig.brolly = g; return g;
  };
  P.book = function (fig, o) {
    o = o || {}; const g = new T.Group(), m = R.figMat(), W2 = 0.150, H2 = 0.108, FO = 0.24, th = o.tilt === undefined ? 0.36 : o.tilt;
    g.add(F.solid(m, B => {
      for (const s of [-1, 1]) {
        // (the halves lean toward the reader; q: a place on one half, x from the back outward, y up, z toward the reader)
        const c = Math.cos(FO), n = Math.sin(FO), q = (x, y, z) => [s * (x * c - z * n), y, x * n + z * c], half = (x, y, z, w, h, d, r, col) => B.box(q(x, y, z), [w, h, d], r, col, 'root', { rot: [0, -s * FO, 0] });
        half(W2 / 2, 0, 0, W2, H2 * 2, 0.008, 0.0038, '#3f6fc0'); half(W2 / 2 - 0.002, 0, 0.0085, W2 - 0.012, H2 * 2 - 0.014, 0.011, 0.003, '#fbf2dd');
        for (let i = 0; i < 6; i++) half(W2 / 2 + 0.004 - (i % 3) * 0.008, H2 - 0.040 - i * 0.027, 0.0146, W2 - 0.050 - (i % 3) * 0.016, 0.004, 0.0016, 0.0007, i ? '#6d5f6b' : '#ec5f1c');
        if (s < 0) { half(W2 / 2 + 0.006, 0.030, -0.0048, 0.084, 0.058, 0.003, 0.0012, '#fffaf0'); half(W2 / 2 + 0.006, 0.038, -0.0066, 0.056, 0.0050, 0.0016, 0.0007, '#3a2c3e'); half(W2 / 2 + 0.001, 0.021, -0.0066, 0.040, 0.0040, 0.0016, 0.0007, '#8d7f8b'); }
      }
      B.box([0, 0, -0.003], [0.030, H2 * 2 + 0.002, 0.012], 0.0045, '#e0483f', 'root');
    }));
    // where it lies, seen from the chest; n: where its cover faces, u: its upper edge
    const b = fig.bones, S = b.armL.position, hand = (fig.d.hand || 0.145), n = [0, -Math.sin(th), Math.cos(th)], u = [0, Math.cos(th), Math.sin(th)], c = o.at || [0, S.y - 0.062, S.z + (b.foreL.position.length() + b.handL.position.length()) * 0.83], to = V3(n, u, 0.22), e = [W2 * Math.cos(FO), -0.026, -W2 * Math.sin(FO)];
    g.position.set(...c); g.rotation.set(th, Math.PI, 0); b.chest.add(g); const w = k => c[k] + u[k] * e[1] + n[k] * e[2] - to[k] * hand * 0.62, off = F.grip(fig, [e[0] + hand * 0.115, w(1), w(2)], to, [-1, 0.12, 0]);
    return { g, off() { off(); g.removeFromParent(); g.traverse(q => { if (q.geometry) q.geometry.dispose(); }); m.dispose(); } };
  };
  // a bowl of soup, held before the body in both hands
  P.bowl = function (fig) {
    const g = new T.Group(), m = R.figMat(), b = fig.bones, S = b.armL.position, hand = fig.d.hand || 0.145, r = 0.092, L = b.foreL.position.length() + b.handL.position.length(), c = [0, S.y - 0.150, S.z + L * 0.80];
    g.add(F.solid(m, B => { const pr = [[0.001, 0], [0.040, 0], [0.044, 0.012], [0.070, 0.026], [0.088, 0.052], [r, 0.082], [0.086, 0.084], [0.080, 0.064]].map(q => new T.Vector2(...q)); B.add(new T.LatheGeometry(pr, 28), '#fbf2dd', 'root'); B.ring([0, 0.066, 0], 0.0895, 0.0036, '#3f8f8a', 'root'); B.add(new T.CylinderGeometry(0.081, 0.081, 0.004, 28), '#e9963e', 'root', { at: [0, 0.066, 0] }); for (const [x, z, s, q] of [[-0.03, 0.02, 0.016, '#f6d9a0'], [0.022, 0.034, 0.013, '#7fae52'], [0.03, -0.018, 0.017, '#f6d9a0'], [-0.012, -0.034, 0.012, '#c94f33']]) B.box([x, 0.069, z], [s, 0.009, s], 0.003, q, 'root', { rot: [0, x * 30, 0] }); B.add(F.sweep(F.curve([[0.03, 0.070, -0.02], [0.072, 0.100, -0.048], [0.118, 0.138, -0.076]], 6), { seg: 8, w: t => 0.0055 + 0.002 * t }), '#b9b1be', 'root'); }));
    g.position.set(...c); b.chest.add(g); const off = F.grip(fig, [r + 0.020, c[1] + 0.030, c[2] - hand * 0.72], [-0.10, 0.10, 1], [-1, 0.25, 0]);
    return { g, off() { off(); g.removeFromParent(); g.traverse(q => { if (q.geometry) q.geometry.dispose(); }); m.dispose(); } };
  };
  const V3 = (a, b, k) => { const v = [0, 1, 2].map(i => a[i] + b[i] * k), l = Math.hypot(...v); return v.map(x => x / l); };

  // a picture of sixteen by sixteen small panes of light, each as large as its number. want: how bright it is to be (0: gone). o: { x, y, z, rx, ry, rz, s: how large, sy: how much longer than wide, col, bright, parent }
  P.mark = function (st, cells, o) {
    const n = 16, v = [], ix = []; let q = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = cells[j * n + i]; if (c < 0.2) continue; const x = (i + 0.5) / n - 0.5, y = 0.5 - (j + 0.5) / n, r = 0.5 / n * (0.36 + 0.58 * Math.min(1, c)); v.push(x - r, y - r, 0, x + r, y - r, 0, x + r, y + r, 0, x - r, y + r, 0); ix.push(q, q + 1, q + 2, q, q + 2, q + 3); q += 4; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); const m = R.glow(o.col || '#38e0ff', o.bright || 1.9, { fog: false, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), c0 = m.color.clone(), a = new T.Mesh(g, m), out = { g: a, want: 0, k: 0, now(k) { out.want = out.k = k; show(); return out; } }, ph = Math.random() * 9; let gone = false; a.position.set(o.x || 0, o.y || 0, o.z || 0); a.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); a.scale.set(o.s || 1, (o.s || 1) * (o.sy || 1), 1); a.visible = false; a.renderOrder = 3; a.userData.light = 1; (o.parent || st.scene).add(a);
    const show = () => { a.visible = out.k > 0.01; if (a.visible) m.color.copy(c0).multiplyScalar(out.k * (out.gain || 1) * (0.9 + 0.1 * Math.sin(G.time * 2.3 + ph)) * (Math.sin(G.time * 31 + ph * 7) > 0.985 ? 0.5 : 1)); }; st.ups.push(dt => { if (gone) return; out.k = G.damp(out.k, out.want, 7, dt); show(); }); out.off = () => { gone = true; a.removeFromParent(); g.dispose(); m.dispose(); }; return out;
  };
  // a number as such a picture
  P.number = t => { const c = R.cv(160, 160), x = c.getContext('2d', { willReadFrequently: true }), o = new Float32Array(256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${String(t).length > 1 ? 128 : 150}px "Zen Maru Gothic", "Hiragino Sans", sans-serif`; x.fillText(String(t), 80, 86); const d = x.getImageData(0, 0, 160, 160).data; for (let j = 0; j < 160; j++) for (let i = 0; i < 160; i++) o[Math.floor(j / 10) * 16 + Math.floor(i / 10)] += d[(j * 160 + i) * 4 + 3] / 25500; return o.map(v => (v > 0.3 ? Math.min(1, v * 1.25) : 0)); };
  // the eyes over the city look with the player's own mark
  P.wear = (st, cells, k) => (st.pups || []).map(p => { p.children[0].visible = false; const m = P.mark(st, cells, { parent: p, z: 1, s: 6.8, bright: 2.5 }); if (k) m.now(1); else m.want = 1; return m; });

  // OMNIA's eye, hanging in the dark: rings of light and a pupil (or the player's mark, if cells are given). want: how wide awake it is (0 to 1)
  P.eye = function (st, x, y, z, s, cells) {
    const g = new T.Group(), m = R.glow('#38e0ff', 2.4, { fog: false }), c0 = m.color.clone(), add = (geo, dz) => { const q = new T.Mesh(geo, m); q.position.z = dz; g.add(q); return q; }, out = { g, want: 0, k: 0 }; add(new T.TorusGeometry(8, 0.34, 10, 80), 0.1); add(new T.TorusGeometry(5.2, 0.16, 8, 70), 0.3); const pup = add(new T.SphereGeometry(2.1, 26, 18), 0.8); pup.scale.z = 0.4; let mk = null; if (cells) { pup.visible = false; mk = P.mark(st, cells, { parent: g, z: 1, s: 7, bright: 2.3 }); } g.position.set(x, y, z); g.visible = false; st.scene.add(g); let gone = false;
    st.ups.push(dt => { if (gone) return; out.k = G.damp(out.k, out.want, 5, dt); if (mk) { mk.want = out.want; mk.gain = out.gain; } g.visible = out.k > 0.02; if (!g.visible) return; g.scale.set(s, s * Math.max(0.02, out.k) * ((G.time % 7) < 0.14 ? 0.06 : 1), s); g.rotation.z = Math.sin(G.time * 0.3) * 0.08; m.color.copy(c0).multiplyScalar((0.4 + 0.6 * out.k) * (out.gain || 1) * (st.talk ? 1.15 + 0.35 * Math.sin(G.time * 19) * Math.sin(G.time * 7) : 1)); }); out.off = () => { gone = true; if (mk) mk.off(); g.removeFromParent(); g.traverse(q => { if (q.geometry) q.geometry.dispose(); }); m.dispose(); }; return out;
  };

  // somebody as tall as a house, made of blue light: scan lines run up over the figure. h: how many times life size
  P.ghost = function (st, id, x, z, ry, h) {
    const f = F.make(G.Cast[id]); f.root.position.set(x, st.ground(x, z) + 0.3, z); f.root.rotation.y = ry; f.root.scale.setScalar(h * (f.spec.scale || 1)); const c = R.C('#5ad8f0'), out = { f, k: 0, h: f.height * h }; f.light = true;                     // (light throws no shade)
    f.flash(0.36, [0.3, 0.86, 1]); st.scene.add(f.root); f.root.visible = false; const n = 110, p = R.points(n, { add: true, fog: 0.004 }), q = Array.from({ length: n }, () => [Math.random(), Math.random() * TAU, 0.2 + Math.random() * 0.5]); st.scene.add(p); const disc = new T.Mesh(new T.CylinderGeometry(h * 0.42, h * 0.5, 0.22, 40), R.glow('#5ae8ff', 1.4)); disc.position.set(x, st.ground(x, z) + 0.12, z); disc.visible = false; st.scene.add(disc);
    st.ups.push(dt => { const k = out.k; f.root.visible = k > 0.02; disc.visible = k > 0.02; if (k <= 0.02) { if (out.on) { for (let i = 0; i < n; i++) p.put(i, 0, -99, 0, 0, 0, 0, 0, 0); p.flush(); out.on = false; } return; } out.on = true; f.update(dt); const gl = Math.random() < 0.04 ? 0.9 : 1; f.root.scale.set(h * (0.2 + 0.8 * k) * (2 - gl), h * k * gl, h * (0.2 + 0.8 * k)); f.flash(0.3 + 0.12 * Math.sin(G.time * 23) * Math.sin(G.time * 7) + (1 - k) * 0.6, [0.32, 0.86, 1]); disc.scale.set(k, 1, k); for (let i = 0; i < n; i++) { const e = q[i]; e[0] += dt * e[2] * 0.5; if (e[0] > 1) e[0] = 0; const r = h * 0.44 * (0.7 + 0.3 * Math.sin(e[1] * 7)); p.put(i, x + Math.cos(e[1]) * r, 0.3 + e[0] * out.h, z + Math.sin(e[1]) * r, 0.16, c.r, c.g, c.b, 0.8 * k * (1 - e[0])); } p.flush(); });
    out.show = (v, ms) => { const a = out.k; if (G.FAST) { out.k = v; return Promise.resolve(); } return G.tween(ms || 700, t => { out.k = a + (v - a) * t; }, G.EASE.out); }; return out;
  };
})(globalThis.G = globalThis.G || {});
