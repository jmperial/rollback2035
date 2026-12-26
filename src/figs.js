/* People. Each one is sculpted (tools/sculpt), painted flat and inked; here they are put on their bones, lit in a few flat steps
   like a painting, outlined with a pen, and moved. The face is a drawing with eight expressions.
   Their bodies are bent by the processor, not by the graphics card: bending in the card stops the driver of some phones. */
(function (G) {
  'use strict';
  const T = THREE, R = G.Gfx, F = G.Figs, V = (x, y, z) => new T.Vector3(x, y, z), sm = G.smooth;
  G.MODEL = G.MODEL || {}; G.Cast = G.Cast || {};

  // ---------------------------------------------------------------- loading: one script for each sculpted figure, fetched when a place needs it
  const wait = {}, model = id => (G.Cast[id] && G.Cast[id].model) || id;
  const get = m => (G.MODEL[m] ? Promise.resolve() : wait[m] || (wait[m] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = (F.base || 'src/models/') + m + '.js'; s.onload = () => { delete wait[m]; G.MODEL[m] ? ok() : no(new Error('model ' + m)); }; s.onerror = () => { delete wait[m]; no(new Error('model ' + m)); }; document.head.appendChild(s); })));
  F.load = ids => Promise.all([].concat(ids).map(id => get(model(id)).then(() => F.ready(model(id)))));
  // those who will be needed later are only brought here, one after another; they are unpacked behind the curtain, when the place is made (somebody is playing now, and the picture must not stumble). A newer list takes the place of an older one
  let turn = 0; F.bring = async ids => { const me = ++turn; try { for (const m of new Set(ids.map(model))) if (!G.MODEL[m]) { await get(m); await new Promise(r => setTimeout(r, 150)); if (me !== turn) return; } } catch (e) { /* the line is down: they are asked for again when they are needed */ } };
  // the pictures and meshes of figures that are not here leave the graphics card (they go back when they are needed)
  F.rest = keep => { for (const m in G.MODEL) { const d = G.MODEL[m]; if (!d.tex || keep.includes(m)) continue; for (const t of d.tex) if (t) t.dispose(); for (const w in d.wear) d.wear[w].dispose(); } };
  const pic = (src, o) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = new T.Texture(i); Object.assign(t, o); t.needsUpdate = true; ok(t); }; i.onerror = () => no(new Error('picture')); i.src = src; });
  // the pictures and the mesh are unpacked once and shared by every copy of the figure
  F.ready = function (m) {
    const d = G.MODEL[m]; if (d.done) return d.done;
    const all = d.done = (async () => {
      const s = atob(d.geo), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); const n = d.n, B = b.buffer; let o = 0; const take = (C, k) => { const a = new C(B.slice(o, o + n * k * C.BYTES_PER_ELEMENT)); o += n * k * C.BYTES_PER_ELEMENT; return a; };
      const p = take(Uint16Array, 3), uv = take(Uint16Array, 2), fu = take(Int16Array, 2), nr = take(Int8Array, 3), si = take(Uint8Array, 4), sw = take(Uint8Array, 4), su = take(Uint8Array, 2), ix = new Uint16Array(B.slice(o));
      // the points are put in order: all that hang on the first bone, all on the second, …; last those that hang on several. Most of a body is then one turn for a long run of points
      const key = new Uint16Array(n), at = new Uint16Array(n), ord = Array.from({ length: n }, (_, i) => i), K = d.bones.length; for (let i = 0; i < n; i++) { let k = K; for (let q = 0; q < 4; q++) if (sw[i * 4 + q] === 255) k = si[i * 4 + q]; key[i] = k; } ord.sort((x, y) => key[x] - key[y] || x - y); ord.forEach((v, i) => { at[v] = i; }); for (let i = 0; i < ix.length; i++) ix[i] = at[ix[i]];
      const P = new Float32Array(n * 3), N = new Int8Array(n * 3), UV = new Uint16Array(n * 2), FU = new Float32Array(n * 2), SU = new Uint8Array(n * 4), runs = []; ord.forEach((v, i) => { for (let k = 0; k < 3; k++) { P[i * 3 + k] = d.lo[k] + p[v * 3 + k] * d.sc[k]; N[i * 3 + k] = nr[v * 3 + k]; } for (let k = 0; k < 2; k++) { UV[i * 2 + k] = uv[v * 2 + k]; FU[i * 2 + k] = fu[v * 2 + k] / 3000; SU[i * 4 + k] = su[v * 2 + k]; } const r = runs[runs.length - 1]; if (key[v] < K) { if (r && r[0] === key[v]) r[2] = i + 1; else runs.push([key[v], i, i + 1]); } });
      const m0 = runs.length ? runs[runs.length - 1][2] : 0, MI = new Uint8Array((n - m0) * 4), MW = new Float32Array((n - m0) * 4); for (let i = m0; i < n; i++) for (let q = 0; q < 4; q++) { MI[(i - m0) * 4 + q] = si[ord[i] * 4 + q]; MW[(i - m0) * 4 + q] = sw[ord[i] * 4 + q] / 255; }
      d.skin = { n, P, N, runs, m0, MI, MW }; d.live = 0; d.fix = { rest: new T.BufferAttribute(P, 3), uv: new T.BufferAttribute(UV, 2, true), fuv: new T.BufferAttribute(FU, 2), surf: new T.BufferAttribute(SU, 4, true) }; d.index = new T.BufferAttribute(ix, 1);
      const [a, c, f] = await Promise.all([pic(d.map, { colorSpace: T.SRGBColorSpace, anisotropy: 4 }), pic(d.ink, { anisotropy: 4 }), d.face ? pic(d.face, { anisotropy: 2 }) : null]); d.tex = [a, c, f]; delete d.geo; delete d.map; delete d.ink; delete d.face; return d;
    })(); all.catch(() => { d.done = null; }); return all;      // (what went wrong once is tried again)
  };

  // The same person in other clothes, for those who only pass by: every colour of the painting that lies between two hues is turned round to another one (rules: [from, to, turn, how strong, how bright], hues in degrees). Skin and hair lie elsewhere and stay as they are
  F.dress = function (id, name, rules) {
    const m = (G.Cast[id] && G.Cast[id].model) || id, d = G.MODEL[m], W = d.wear || (d.wear = {}); if (W[name]) return name; const t = d.tex[0], im = t.image, c = R.cv(im.width, im.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const D = x.getImageData(0, 0, c.width, c.height), p = D.data;
    for (let i = 0; i < p.length; i += 4) { const r = p[i], g = p[i + 1], b = p[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), e = mx - mn; if (e < mx * 0.14 || mx < 14) continue; let h = mx === r ? (g - b) / e % 6 : mx === g ? (b - r) / e + 2 : (r - g) / e + 4; h = (h * 60 + 360) % 360; for (const [a, z, turn, k = 1, v = 1] of rules) { if (a < z ? h < a || h > z : h < a && h > z) continue; const s = Math.min(1, e / mx * k), V = Math.min(255, mx * v), H = ((h + turn) % 360 + 360) % 360 / 60, C = V * s, X = C * (1 - Math.abs(H % 2 - 1)), o = V - C, [u, w, q] = H < 1 ? [C, X, 0] : H < 2 ? [X, C, 0] : H < 3 ? [0, C, X] : H < 4 ? [0, X, C] : H < 5 ? [X, 0, C] : [C, 0, X]; p[i] = u + o; p[i + 1] = w + o; p[i + 2] = q + o; break; } }
    x.putImageData(D, 0, 0); const n = new T.CanvasTexture(c); n.colorSpace = t.colorSpace; n.anisotropy = t.anisotropy; n.flipY = t.flipY; n.wrapS = t.wrapS; n.wrapT = t.wrapT; W[name] = n; return name;
  };

  // The same person with nothing in the hand: of all that hangs on one bone, the loose piece with so many triangles (a telephone) is left out of the mesh. Points that lie on each other are one point
  const bare = (d, [bone, tris]) => {
    const k = 'bare_' + bone + tris; if (d[k]) return d[k]; const { n, P, runs } = d.skin, ix = d.index.array, b = d.bones.findIndex(q => q[0] === bone), r = runs.find(q => q[0] === b) || [0, 0, 0], up = Int32Array.from({ length: n }, (_, i) => i), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map(), num = {};
    for (let i = r[1]; i < r[2]; i++) { const at = P[i * 3] + ',' + P[i * 3 + 1] + ',' + P[i * 3 + 2]; if (seen.has(at)) up[top(i)] = top(seen.get(at)); else seen.set(at, i); } const mine = i => ix[i] >= r[1] && ix[i] < r[2]; for (let i = 0; i < ix.length; i += 3) if (mine(i) && mine(i + 1) && mine(i + 2)) { up[top(ix[i + 1])] = top(ix[i]); up[top(ix[i + 2])] = top(ix[i]); }
    for (let i = 0; i < ix.length; i += 3) if (mine(i)) { const t = top(ix[i]); num[t] = (num[t] || 0) + 1; } const out = []; for (let i = 0; i < ix.length; i += 3) if (!mine(i) || num[top(ix[i])] !== tris) out.push(ix[i], ix[i + 1], ix[i + 2]); return (d[k] = new Uint16Array(out));
  };

  // ---------------------------------------------------------------- movement: each returns the turn of the bones at time t; the figure eases from one to the next
  const s1 = Math.sin, P = F.P = {
    idle: t => { const b = s1(t * 1.8); return { chest: [0.02 + b * 0.012, 0, 0], head: [-0.01 - b * 0.012, s1(t * 0.55) * 0.05, 0], armL: [0.05 + b * 0.015, 0, 0.07 + b * 0.012], armR: [0.05 + b * 0.015, 0, -0.07 - b * 0.012], foreL: [-0.24, 0, 0], foreR: [-0.24, 0, 0], y: b * 0.004 }; },
    walk: (t, o) => { const f = o.phase, a = s1(f), c = Math.cos(f), k = o.run, A = G.lerp(0.52, 0.86, k); return { y: Math.abs(c) * G.lerp(0.018, 0.045, k) - 0.012, hips: [G.lerp(0.02, 0.1, k), a * 0.09, 0], chest: [G.lerp(0.04, 0.16, k), -a * 0.2, 0], head: [G.lerp(-0.03, -0.14, k), a * 0.1, 0], legL: [-a * A, 0, 0], legR: [a * A, 0, 0], shinL: [Math.max(0, -Math.cos(f + 0.5)) * G.lerp(0.6, 1.25, k) + 0.08, 0, 0], shinR: [Math.max(0, Math.cos(f + 0.5)) * G.lerp(0.6, 1.25, k) + 0.08, 0, 0], armL: [a * G.lerp(0.5, 0.85, k), 0, G.lerp(0.09, 0.2, k)], armR: [-a * G.lerp(0.5, 0.85, k), 0, -G.lerp(0.09, 0.2, k)], foreL: [-G.lerp(0.35, 1.25, k), 0, 0], foreR: [-G.lerp(0.35, 1.25, k), 0, 0] }; },
    talk: t => { const p = P.idle(t), g = s1(t * 2.3) * 0.5 + 0.5, h = s1(t * 0.9); p.head[0] += s1(t * 5.2) * 0.035; p.armR = [-0.55 * g * (h > 0 ? 1 : 0.2), 0, -0.14]; p.foreR = [-0.9 - 0.4 * g * (h > 0 ? 1 : 0), 0.2, 0]; return p; },
    ready: t => { const b = s1(t * 2.6); return { y: -0.035 + b * 0.007, hips: [0.03, -0.3, 0], chest: [0.12 + b * 0.015, 0.1, 0], head: [-0.09, 0.2, 0], legL: [-0.34, 0, 0.12], legR: [0.24, 0, -0.14], shinL: [0.36, 0, 0], shinR: [0.26, 0, 0], armL: [-0.5 + b * 0.02, 0, 0.3], foreL: [-1.15, 0, 0], armR: [-0.42 + b * 0.02, 0, -0.26], foreR: [-1.0, 0, 0] }; },
    // a blow: q runs from 0 to 1
    strike: (t, o) => { const q = o.q, w = sm(0, 0.36, q) * (1 - sm(0.4, 0.55, q)), k = sm(0.38, 0.54, q) * (1 - sm(0.82, 1, q)); return { y: -0.03 - 0.05 * k, hips: [0.05 + 0.1 * k, -0.35 * w + 0.45 * k, 0], chest: [-0.12 * w + 0.32 * k, -0.45 * w + 0.6 * k, 0], head: [-0.05 - 0.12 * k, 0.4 * w - 0.45 * k, 0], legL: [-0.45 - 0.35 * k, 0, 0.08], shinL: [0.4 + 0.25 * k, 0, 0], legR: [0.3 + 0.3 * k, 0, -0.1], shinR: [0.25, 0, 0], armR: [-2.7 * w - 0.9 * k, 0, -0.35 * w], foreR: [-0.9 * w - 0.15 * k, 0, 0], armL: [-0.4 + 0.7 * k, 0, 0.35], foreL: [-0.9, 0, 0] }; },
    cast: t => { const b = s1(t * 6) * 0.03; return { y: 0.012, chest: [-0.1, 0, 0], head: [-0.16, 0, 0], armL: [-1.75 + b, 0, 0.35], foreL: [-0.5, 0, 0], armR: [-1.75 - b, 0, -0.35], foreR: [-0.5, 0, 0], legL: [-0.12, 0, 0.1], legR: [0.12, 0, -0.1] }; },
    guard: t => ({ y: -0.055, chest: [0.2, 0.25, 0], head: [-0.05, -0.12, 0], armR: [-1.15, 0, 0.35], foreR: [-1.35, 0, 0], armL: [-1.05, 0, -0.3], foreL: [-1.45, 0, 0], legL: [-0.4, 0, 0.12], shinL: [0.5, 0, 0], legR: [0.2, 0, -0.14], shinR: [0.35, 0, 0] }),
    hurt: t => ({ y: -0.03, hips: [-0.1, 0, 0], chest: [-0.36, 0.15, 0], head: [0.3, -0.1, 0], armL: [-0.5, 0, 0.7], foreL: [-0.8, 0, 0], armR: [-0.5, 0, -0.7], foreR: [-0.8, 0, 0], legL: [-0.3, 0, 0.1], shinL: [0.5, 0, 0], legR: [0.25, 0, -0.1], shinR: [0.3, 0, 0] }),
    down: () => ({ y: 0.2, root: [-1.5, 0, 0], head: [0.1, 0.35, 0], armL: [0.1, 0, 0.9], armR: [0.1, 0, -0.7], legL: [-0.1, 0, 0.14], legR: [-0.3, 0, -0.1], shinR: [0.5, 0, 0], z: 0.75 }),
    cheer: t => { const b = Math.abs(s1(t * 5.4)); return { y: b * 0.1, chest: [-0.06, 0.12, 0.05], head: [-0.12, -0.1, -0.05], armL: [-2.75 - b * 0.15, 0, 0.5], foreL: [-0.12, 0, 0], armR: [-0.75 - b * 0.35, 0, -0.5], foreR: [-1.9 + b * 0.3, 0, 0], legL: [-0.1 * b, 0, 0.1], legR: [-0.16 * b, 0, -0.1] }; },
    point: t => ({ chest: [0.02, -0.15, 0], head: [-0.03, 0.1, 0], armR: [-1.5, 0, -0.1], foreR: [-0.06, 0, 0], armL: [0.08, 0, 0.1], foreL: [-0.25, 0, 0] }),
    press: t => ({ chest: [0.0, 0.05, 0], head: [-0.16, 0, 0], armR: [-1.95, 0, 0.22], foreR: [-0.05, 0, 0], armL: [0.08, 0, 0.12], foreL: [-0.3, 0, 0] }),       // (something that hangs higher than one's shoulder)
    think: t => ({ chest: [0.05, 0.05, 0], head: [0.12, 0.12, 0.05], armR: [-0.95, 0, 0.38], foreR: [-1.95, 0, 0], armL: [-0.35, 0, -0.32], foreL: [-1.35, 0.3, 0] }),
    crossed: t => ({ chest: [-0.02 + s1(t * 1.7) * 0.012, 0, 0], head: [0.06, s1(t * 0.5) * 0.08, 0], armR: [-0.5, 0.5, 0.12], foreR: [-1.55, 0, 0.95], armL: [-0.62, -0.5, -0.12], foreL: [-1.5, 0, -0.95] }),
    hold: t => { const b = s1(t * 1.7); return { chest: [b * 0.012, 0, 0], head: [0.02, s1(t * 0.6) * 0.07, 0], armL: [-0.72, 0, 0.02], foreL: [-1.15, 0, 0], armR: [-0.72, 0, -0.02], foreR: [-1.15, 0, 0] }; },      // (carrying something before the body)
    wave: t => ({ chest: [0, 0, 0.03], head: [-0.05, 0, -0.07], armR: [-0.35, 0, -1.22], foreR: [-0.25, 0, -1.42 + s1(t * 8) * 0.24], armL: [0.05, 0, 0.09], foreL: [-0.25, 0, 0] }),
    crank: t => { const a = t * 4.2; return { chest: [0.1, 0.06, 0], head: [0.04, s1(t * 0.8) * 0.1, 0], armR: [-0.85 + s1(a) * 0.28, 0, -0.05], foreR: [-1.0 + Math.cos(a) * 0.35, 0, 0], armL: [-0.3, 0, 0.12], foreL: [-0.9, 0, 0] }; },
    back: t => { const p = P.idle(t); p.hips = [0, -0.2, 0]; p.chest[1] = -0.55; p.head[1] = -0.04; p.armL[2] = 0.2; p.armR[2] = -0.16; return p; },                                   // (looking back over the shoulder)
    still: () => ({ armL: [0, 0, 0.06], armR: [0, 0, -0.06], foreL: [-0.12, 0, 0], foreR: [-0.12, 0, 0] }),
  };
  // ---------------------------------------------------------------- a figure
  const BM = new Float64Array(64 * 13), INV = new T.Matrix4(), REL = new T.Matrix4(); let serial = 0;
  const ZERO = [0, 0, 0], E = new T.Euler(), Q = new T.Quaternion(), CALM = { idle: 1, talk: 1, still: 1, crank: 1, hold: 1, back: 1 }, ARMS = { armL: 0, armR: 0, foreL: 1, foreR: 1, handL: 1, handR: 1 };
  const proto = {
    set(anim, o) { this.anim = anim; this.o = o || {}; if (o && o.fast) this.fast = 0.2; if (anim === 'strike') this.q = 0; return this; },
    // mark: a sign beside the head, other than the usual one for this face ('' for none)
    mood(e, mark) { e = e || 'normal'; if (e !== this.expr && F.felt) F.felt(this, e, mark); this.expr = e; return this; },
    // the light in the eye: 0 broken (only a sign of it is left), 1 whole again
    free(k) { this.mat.userData.free.value = k; return this; },
    // the right hand of the heroes: closed round a tool, or open
    fist(on) { const b = this.bones; if (b.palmR) { b.handR.scale.setScalar(on ? 1 : 0.001); b.palmR.scale.setScalar(on ? 0.001 : 1); } return this; },
    // a tint over the whole figure: a blow (white), the blue light that holds people still
    flash(k, c) { const q = c || [1, 1, 1]; this.mat.userData.hit.value.set(q[0], q[1], q[2], k); },
    show(e) { if (F.LIKE[e] && !(this.d.fb && this.d.fb[3] === 3)) e = F.LIKE[e]; const i = F.EXPR[e] === undefined ? 0 : F.EXPR[e]; if (i !== this.shown) { this.shown = i; this.mat.userData.cell.value.set(i % 4, i >> 2); } },
    update(dt, snap) {
      this.t += dt; const t = this.t, o = this.o || {}, S = this.spec; let p;
      if (this.anim === 'walk') { this.run = G.damp(this.run, this.speed > 3.4 ? 1 : 0, 8, dt); this.phase += dt * (this.speed || 1.6) * G.lerp(3.3, 2.3, this.run) / this.leg; p = P.walk(t, this); } else if (this.anim === 'strike') { this.q = Math.min(1, this.q + dt / (o.dur || 0.62)); p = P.strike(t, this); } else p = (P[this.anim] || P.idle)(t, this);
      const k = snap ? 1 : 1 - Math.exp(-(this.anim === 'strike' ? 26 : this.anim === 'walk' ? 18 : 11) * dt), own = S.pose && S.pose[this.anim], hold = own || (S.pose && this.anim !== 'walk' && this.anim !== 'down' && S.pose.any), all = S.pose && S.pose.all, calm = own || CALM[this.anim], rest = S.busy && !calm && this.anim !== 'walk' && this.anim !== 'down' ? P.idle(t) : null;
      for (const n in this.cur) {
        const arm = ARMS[n] !== undefined, kept = arm && rest && n[n.length - 1] === S.busy, c = this.cur[n], q = (kept ? rest : p)[n] || ZERO, h = (hold && (!arm || calm || kept) && hold[n]) || ZERO, a = (all && all[n]) || ZERO, b = this.bones[n]; for (let i = 0; i < 3; i++) c[i] += (q[i] + h[i] + a[i] - c[i]) * k;
        let x = c[0], y = c[1]; if (n === 'head' && this.look) { y += G.clamp(this.look[0], -0.9, 0.9); x += G.clamp(this.look[1], -0.4, 0.4); }
        Q.setFromEuler(E.set(x, y, c[2])); const w = ARMS[n]; if (w === undefined) b.quaternion.copy(Q); else { const s = n[n.length - 1] === 'L' ? this.qL : this.qR; if (w) b.quaternion.copy(s[1]).multiply(Q).multiply(s[0]); else b.quaternion.copy(Q).multiply(s[0]); }
      }
      if (this.grip) { this.gk = snap ? 1 : Math.min(1, this.gk + dt * 5); for (const n in this.grip) if (this.bones[n]) this.bones[n].quaternion.slerp(this.grip[n], sm(0, 1, this.gk)); }
      if (this.bones.palmR) this.bones.palmR.quaternion.copy(this.bones.handR.quaternion);
      this.y += ((p.y || 0) * this.leg - this.y) * k; this.zz += ((p.z || 0) - this.zz) * k; this.bones.root.position.set(0, this.y, this.zz);
      // cloth and long hair: they lag behind the walk and stir in the air
      for (const c of this.chains) { const back = G.clamp(this.speed * 0.15, 0, 0.8) * c.k; for (let i = 0; i < c.n; i++) { const a = c.a[i], b = this.bones[c.name + i], tx = back * (i ? 0.36 : 0.8) + Math.sin(t * 2.1 - i * 0.8 + c.ph) * c.sway * (1 + this.speed * 0.6), tz = Math.sin(t * 1.5 - i * 0.7 + c.ph * 2) * c.sway * 0.6 - G.clamp(this.turn || 0, -1, 1) * 0.2; a[0] = G.damp(a[0], tx, 7 - i, dt || 0.016); a[1] = G.damp(a[1], tz, 6 - i, dt || 0.016); b.rotation.set(a[0], 0, a[1]); } }
      // the face: blinking, talking
      let e = this.expr; if (this.hasFace) { this.blink -= dt; if (this.talking && (e === 'normal' || e === 'talk')) e = Math.sin(t * 17) + Math.sin(t * 11.3) > 0.1 ? 'talk' : 'normal'; if (this.blink < 0) { if (e === 'normal' || e === 'talk' || e === 'sad' || e === 'angry' || e === 'pout') e = 'blink'; else if (e === 'smile') e = 'happy'; if (this.blink < (e === 'happy' ? -0.55 : -0.12)) this.blink = 1.6 + Math.random() * 3.4; } this.show(e); }
    },
    // the body as the bones now stand: every point moved from where it rests. (The places of the bones have been worked out before)
    bend() {
      const d = this.d, S = d.skin, P = S.P, N = S.N, B = this.list, K = B.length, m = BM, OP = this.pos.array, ON = this.nor.array; INV.copy(this.inner.matrixWorld).invert(); this.stale = false;
      for (let i = 0, o = 0; i < K; i++, o += 13) { const e = REL.multiplyMatrices(INV, B[i].matrixWorld).elements, b = d.bones[i], x = b[2], y = b[3], z = b[4]; m[o] = e[0]; m[o + 1] = e[1]; m[o + 2] = e[2]; m[o + 3] = e[4]; m[o + 4] = e[5]; m[o + 5] = e[6]; m[o + 6] = e[8]; m[o + 7] = e[9]; m[o + 8] = e[10]; m[o + 9] = e[12] - e[0] * x - e[4] * y - e[8] * z; m[o + 10] = e[13] - e[1] * x - e[5] * y - e[9] * z; m[o + 11] = e[14] - e[2] * x - e[6] * y - e[10] * z; m[o + 12] = 256 / Math.hypot(e[0], e[1], e[2]); }
      for (const r of S.runs) {
        const o = r[0] * 13, a = m[o], b = m[o + 1], c = m[o + 2], e = m[o + 3], f = m[o + 4], g = m[o + 5], h = m[o + 6], k = m[o + 7], l = m[o + 8], tx = m[o + 9], ty = m[o + 10], tz = m[o + 11], s = m[o + 12];
        for (let i = r[1], j = i * 3, q = i * 4, n = r[2]; i < n; i++, j += 3, q += 4) { const x = P[j], y = P[j + 1], z = P[j + 2]; OP[j] = a * x + e * y + h * z + tx; OP[j + 1] = b * x + f * y + k * z + ty; OP[j + 2] = c * x + g * y + l * z + tz; const u = N[j] * s, v = N[j + 1] * s, w = N[j + 2] * s; ON[q] = a * u + e * v + h * w; ON[q + 1] = b * u + f * v + k * w; ON[q + 2] = c * u + g * v + l * w; }
      }
      for (let i = S.m0, p = 0, j = i * 3, q = i * 4, n = S.n; i < n; i++, p += 4, j += 3, q += 4) {
        const x = P[j], y = P[j + 1], z = P[j + 2], u = N[j] * 256, v = N[j + 1] * 256, w = N[j + 2] * 256; let X = 0, Y = 0, Z = 0, U = 0, W = 0, O = 0;
        for (let t = 0; t < 4; t++) { const k = S.MW[p + t]; if (k === 0) continue; const o = S.MI[p + t] * 13; X += k * (m[o] * x + m[o + 3] * y + m[o + 6] * z + m[o + 9]); Y += k * (m[o + 1] * x + m[o + 4] * y + m[o + 7] * z + m[o + 10]); Z += k * (m[o + 2] * x + m[o + 5] * y + m[o + 8] * z + m[o + 11]); U += k * (m[o] * u + m[o + 3] * v + m[o + 6] * w); W += k * (m[o + 1] * u + m[o + 4] * v + m[o + 7] * w); O += k * (m[o + 2] * u + m[o + 5] * v + m[o + 8] * w); }
        OP[j] = X; OP[j + 1] = Y; OP[j + 2] = Z; const s = 32600 / (Math.hypot(U, W, O) || 1); ON[q] = U * s; ON[q + 1] = W * s; ON[q + 2] = O * s;
      }
      this.pos.needsUpdate = this.nor.needsUpdate = true;
    },
    // (what all copies of a figure share leaves the graphics card with the last of them)
    dispose() { if (this.gone) return; this.gone = true; const g = this.geo, d = this.d; if (--d.live > 0) { for (const k in d.fix) g.deleteAttribute(k); if (!this.spec.drop) g.setIndex(null); } g.dispose(); this.mat.dispose(); this.line.userData.deep.dispose(); this.line.dispose(); if (this.flat) this.flat.dispose(); },
  };
  F.EXPR = { normal: 0, blink: 1, smile: 2, talk: 3, surprise: 4, angry: 5, sad: 6, hurt: 7, happy: 8, awe: 9, pout: 10, dot: 11 };
  F.LIKE = { happy: 'smile', awe: 'surprise', pout: 'angry', dot: 'surprise' };                       // (the last four are drawn for the children only)
  F.make = function (spec) {
    if (typeof spec === 'string') spec = G.Cast[spec]; const d = G.MODEL[spec.model || spec.id]; if (!d || !d.tex) throw new Error('not loaded: ' + (spec.model || spec.id)); if (spec.wear && spec.rules) F.dress(spec.model || spec.id, spec.wear, spec.rules);
    const bones = d.bones.map(b => { const o = new T.Object3D(); o.name = b[0]; o.isBone = true; return o; }), at = {}, ix = {}; d.bones.forEach((b, i) => { at[b[0]] = b; ix[b[0]] = i; const p = at[b[1]]; bones[i].position.set(b[2] - (p ? p[2] : 0), b[3] - (p ? p[3] : 0), b[4] - (p ? p[4] : 0)); if (p) bones[ix[b[1]]].add(bones[i]); });
    const root = new T.Group(), inner = new T.Group(); inner.add(bones[0]); root.add(inner); const a = (d.arm || 0) * Math.PI / 180, z = V(0, 0, 1), rot = r => [new T.Quaternion().setFromAxisAngle(z, r), new T.Quaternion().setFromAxisAngle(z, -r)];
    const fig = Object.assign(Object.create(proto), { root, inner, d, bones: {}, list: bones, no: serial++, stale: true, tall: d.top, meshes: [], spec, cur: {}, anim: 'idle', t: Math.random() * 20, phase: Math.random() * 6, run: 0, expr: 'normal', blink: 1 + Math.random() * 3, talking: false, chains: [], speed: 0, q: 0, y: 0, zz: 0, qL: rot(-a), qR: rot(a), leg: d.leg / 0.8 * (spec.scale || 1), hasFace: !!d.fb, height: d.top * (spec.scale || 1) });
    bones.forEach(b => { fig.bones[b.name] = b; }); for (const n of ['root', 'hips', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR']) if (fig.bones[n]) fig.cur[n] = [0, 0, 0];
    const mat = fig.mat = R.paint({ map: spec.wear && d.wear && d.wear[spec.wear] || d.tex[0], ink: d.tex[1], face: d.tex[2], box: d.fb, iris: spec.iris || d.iris, mouth: d.mouth, kid: d.kid, lamp: d.lamp }), line = fig.line = R.penline(d.pen || 1, mat.userData.hit), g = fig.geo = new T.BufferGeometry(); d.live++;
    fig.pos = new T.BufferAttribute(new Float32Array(d.skin.P), 3).setUsage(T.DynamicDrawUsage); fig.nor = new T.BufferAttribute(new Int16Array(d.skin.n * 4), 4, true).setUsage(T.DynamicDrawUsage); g.setAttribute('position', fig.pos); g.setAttribute('normal', fig.nor); for (const k in d.fix) g.setAttribute(k, d.fix[k]); g.setIndex(spec.drop ? new T.BufferAttribute(bare(d, spec.drop), 1) : d.index); g.userData.keep = true;
    const me = new T.Mesh(g, mat), ou = new T.Mesh(g, line); me.castShadow = me.receiveShadow = true; for (const m of [me, ou]) { m.frustumCulled = false; inner.add(m); fig.meshes.push(m); }
    fig.chains = (d.chains || []).map((c, i) => ({ name: c.name, n: c.n, k: c.k || 1, sway: c.sway || 0.05, ph: i * 1.3, a: Array.from({ length: c.n }, () => [0, 0]) }));
    if (spec.scale) root.scale.setScalar(spec.scale); if (spec.after) spec.after(fig); root.userData.fig = fig; fig.fist(false).show('normal'); fig.update(0, true); return fig;
  };
  // Both hands on a thing that is carried before the body. The arms are worked out from where the wrists are to lie, so that a hand holds the thing at its edge and never comes through it.
  // All seen from the chest and given for the left (the right is its mirror): at: the wrist; to: where the fingers point; palm: where the palm faces; pole: where the elbow goes
  F.grip = function (fig, at, to, palm, pole) {
    const out = {}, M = new T.Matrix4(), q = () => new T.Quaternion(), basis = (x, y, z) => q().setFromRotationMatrix(M.makeBasis(x, y, z));
    for (const [n, s, r] of [['L', 1, fig.qL], ['R', -1, fig.qR]]) {
      const my = v => V(v[0] * s, v[1], v[2]), S = fig.bones['arm' + n].position, a = fig.bones['fore' + n].position.length(), b = fig.bones['hand' + n].position.length(), d = my(at).sub(S), D = Math.min(d.length(), (a + b) * 0.999); d.normalize();
      const p = my(pole || [0.5, -1, -0.25]); p.addScaledVector(d, -p.dot(d)).normalize(); const k = (a * a - b * b + D * D) / (2 * D), h = Math.sqrt(Math.max(0, a * a - k * k)), u = d.clone().multiplyScalar(k).addScaledVector(p, h).divideScalar(a), f = d.clone().multiplyScalar(D).addScaledVector(u, -a).divideScalar(b), c = G.clamp(u.dot(f), -1, 1);
      const Z = f.clone().addScaledVector(u, -c).normalize(), Y = u.clone().negate(), A = basis(V().crossVectors(Y, Z), Y, Z), B = q().setFromAxisAngle(V(1, 0, 0), -Math.acos(c)), y = my(to).normalize().negate(), x = my(palm).multiplyScalar(-s), z = V().crossVectors(x, y).normalize(), H = A.clone().multiply(B).invert().multiply(basis(V().crossVectors(y, z), y, z));
      out['arm' + n] = A.multiply(r[0]); out['fore' + n] = r[1].clone().multiply(B).multiply(r[0]); out['hand' + n] = r[1].clone().multiply(H).multiply(r[0]);
    }
    fig.grip = out; fig.gk = 0; return () => { if (fig.grip === out) fig.grip = null; };
  };
  // one hand at the ear, as if a telephone lay in it ('L' or 'R'; without a word the arm that carries nothing); returns how to let it down again
  F.ear = function (fig, side) {
    const s = side || (fig.spec.busy === 'R' ? 'L' : 'R'), d = fig.d, i0 = d.bones.findIndex(b => b[0] === 'head'), hb = d.bones[i0], P = d.skin.P, h = fig.bones.head.position, y0 = h.y + (d.kid ? 0.115 : 0.1); let w = 0.12;
    if (d.ear) w = d.ear; else { for (const r of d.skin.runs) if (r[0] === i0) for (let i = r[1]; i < r[2]; i++) { const y = P[i * 3 + 1] - hb[3], z = P[i * 3 + 2] - hb[4]; if (y > 0.1 && y < 0.2 && z > -0.03 && z < 0.07) w = Math.max(w, Math.abs(P[i * 3] - hb[2])); } d.ear = w; }
    F.grip(fig, [w + 0.03, y0, h.z + 0.045], [-0.1, 1, -0.2], [-1, 0, 0.15], [0.42, -1, 0.5]); const g = fig.grip, my = fig.grip = { ['arm' + s]: g['arm' + s], ['fore' + s]: g['fore' + s], ['hand' + s]: g['hand' + s] }; fig.gk = 0; my.side = s; return () => { if (fig.grip === my) fig.grip = null; };
  };
  // hang something on a bone (its place is given in the space of the bone)
  F.hold = function (fig, bone, obj, at, rot) { obj.position.set(...(at || [0, 0, 0])); if (rot) obj.rotation.set(...rot); fig.bones[bone].add(obj); return obj; };
  F.proto = proto;
})(globalThis.G = globalThis.G || {});
