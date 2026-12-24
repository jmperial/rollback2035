/* Shade. A place and its light do not move, so the shade of its buildings is worked out once, by the processor, when one arrives:
   for every point of the ground, how high the topmost thing stands between it and the light. From then on it is an ordinary picture.
   Whoever moves is drawn a second time, pressed flat along the light onto the ground.
   (A shadow map as 3D libraries make it — a depth picture drawn by the graphics card and read again by every surface — stops the
   driver of some phones, and the page turns white. Nothing here draws or reads such a picture.) */
(function (G) {
  'use strict';
  const T = THREE, R = G.Gfx, U = R.U, P = R.PAINT;
  const LOW = -4, STEP = 0.025, MOST = 3584;               // heights are kept from LOW up; metres for one point of the picture; the longest side

  // ---------------------------------------------------------------- the shade of a place
  // X, Z: corners measured in points of the picture, along the light; Y: their heights. Keeps the greatest height at each point
  function fill(M, W, H, X, Z, Y, I, both, sign, top, k) {
    const n = I ? I.length : X.length, k0 = 0.5 - LOW * k;
    for (let t = 0; t < n; t += 3) {
      const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2, ax = X[a], az = Z[a], bx = X[b], bz = Z[b], cx = X[c], cz = Z[c], ar = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
      if (!(ar > 1e-7 || ar < -1e-7) || (!both && ar * sign < 0)) continue;                                       // (only the sides turned away from the light, or a wall would shade itself)
      const z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz); if (z1 < 0.5 || z0 > H - 0.5 || Math.max(ax, bx, cx) < 0.5 || Math.min(ax, bx, cx) > W - 0.5) continue;
      const ya = Y[a], yb = Y[b], yc = Y[c], lo = Math.min(ya, yb, yc), hi = Math.max(ya, yb, yc); if (lo > top || hi < LOW) continue;
      const gx = ((yb - ya) * (cz - az) - (yc - ya) * (bz - az)) / ar, gz = ((yc - ya) * (bx - ax) - (yb - ya) * (cx - ax)) / ar, j1 = Math.min(H - 1, Math.floor(z1 - 0.5)), ab = (bx - ax) / (bz - az), bc = (cx - bx) / (cz - bz), ca = (ax - cx) / (az - cz);
      for (let j = Math.max(0, Math.ceil(z0 - 0.5)); j <= j1; j++) {
        const z = j + 0.5; let l = 1e9, r = -1e9, x;
        if ((az <= z) !== (bz <= z)) { x = ax + (z - az) * ab; if (x < l) l = x; if (x > r) r = x; } if ((bz <= z) !== (cz <= z)) { x = bx + (z - bz) * bc; if (x < l) l = x; if (x > r) r = x; } if ((cz <= z) !== (az <= z)) { x = cx + (z - cz) * ca; if (x < l) l = x; if (x > r) r = x; }
        const i0 = Math.max(0, Math.ceil(l - 0.5)), i1 = Math.min(W - 1, Math.floor(r - 0.5)); let v = ya + gx * (i0 + 0.5 - ax) + gz * (z - az);
        for (let i = i0, p = j * W + i0; i <= i1; i++, p++, v += gx) { const y = v < lo ? lo : v > hi ? hi : v; if (y < top) { const q = y * k + k0; if (q > M[p]) M[p] = q; } }
      }
    }
  }
  // everything in the scene that stands still and is solid. bounds: [x0, z0, x1, z1], where one can walk
  R.bake = function (sc, bounds) {
    const L = sc.userData.L; if (!L || !L.shade || !bounds) return null; const d = L.dir, sx = d.x / d.y, sz = d.z / d.y, tall = 9, m = 3, top = 44 * d.y, B = [bounds[0] - m, bounds[1] - m, bounds[2] + m, bounds[3] + m];
    const x0 = Math.min(B[0], B[0] - sx * tall), x1 = Math.max(B[2], B[2] - sx * tall), z0 = Math.min(B[1], B[1] - sz * tall), z1 = Math.max(B[3], B[3] - sz * tall), s = Math.max(STEP, (x1 - x0) / MOST, (z1 - z0) / MOST), W = Math.ceil((x1 - x0) / s), H = Math.ceil((z1 - z0) / s), k = 65534 / (top - LOW), M = new Uint16Array(W * H), w = new T.Matrix4(), im = new T.Matrix4();
    let X = new Float32Array(0), Z = X, Y = X; sc.updateMatrixWorld(true);
    const put = (g, mx, mat) => {
      const p = g.attributes.position.array, n = p.length / 3, e = mx.elements; if (X.length < n) { X = new Float32Array(n * 2); Z = new Float32Array(n * 2); Y = new Float32Array(n * 2); }
      for (let i = 0, j = 0; i < n; i++, j += 3) { const a = p[j], b = p[j + 1], c = p[j + 2], y = e[1] * a + e[5] * b + e[9] * c + e[13]; X[i] = (e[0] * a + e[4] * b + e[8] * c + e[12] - sx * y - x0) / s; Z[i] = (e[2] * a + e[6] * b + e[10] * c + e[14] - sz * y - z0) / s; Y[i] = y; }
      fill(M, W, H, g.index ? X : X.subarray(0, n), Z, Y, g.index && g.index.array, mat.side === T.DoubleSide, (mat.side === T.BackSide ? -1 : 1) * (mx.determinant() < 0 ? -1 : 1), top, k);
    };
    (function walk(o) { if (!o.visible || o.userData.fig || o.userData.moves) return; if (o.isMesh && o.castShadow) { if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); put(o.geometry, w.multiplyMatrices(o.matrixWorld, im), o.material); } else put(o.geometry, o.matrixWorld, o.material); } for (const c of o.children) walk(c); })(sc);
    // (two bytes a point, low and high; the height at a point is (r + 256 g) / 65535 of the range)
    const t = new T.DataTexture(new Uint8Array(M.buffer), W, H, T.RGFormat, T.UnsignedByteType); t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true;
    if (sc.userData.sun) sc.userData.sun.tex.dispose(); const kk = k / 65535; sc.userData.sun = { tex: t, W, H, step: s, M, a: [sx, sz, x0, z0], b: [1 / s, kk, 0.5 / 65535 - LOW * kk], k: L.shade }; if (R.scene === sc) R.useSun(sc); return sc.userData.sun;
  };
  // the surfaces look up the shade of the place that is on the screen
  R.useSun = function (sc) { const s = !R.bare && sc && sc.userData.sun; U.uSun.value = s ? s.tex : R.NOSUN; U.uSunP.value.set(s ? s.W : 1, s ? s.H : 1, 0, s ? s.k : 0); if (s) { U.uSunA.value.set(...s.a); U.uSunB.value.set(s.b[0], s.b[1], s.b[2]); } };

  // ---------------------------------------------------------------- the shade of whoever moves
  // how much darker the ground is where the key light does not reach (its colour comes from the light that is left), and how much pen work it gets
  const step = (a, b, v) => G.smooth(a, b, v), paint = (d, s) => 0.13 + 0.87 * s * (0.72 * step(-0.02, 0.045, d - 0.03) + 0.28 * step(-0.015, 0.035, d - 0.5));
  function toneAt(L, x, y, z, mat) {
    const u = mat.uniforms, t = u.uTone.value, T0 = R.scene.userData.tone; if (T0) { t.set(T0[0], T0[1], T0[2]); u.uHk.value = 0; return; }
    const h = L.hemi, f = L.fill, k = L.key, pf = paint(f.position.y / (f.position.length() || 1), 1) * f.intensity, pk = paint(L.dir.y, 1) * k.intensity, pn = 0.13 * k.intensity; let r = f.color.r * pf, g = f.color.g * pf, b = f.color.b * pf;
    for (const l of L.pool) { const p = l.p; if (p.intensity <= 0) continue; const dx = p.position.x - x, dy = p.position.y - y, dz = p.position.z - z, D = Math.hypot(dx, dy, dz) || 0.01; if (D > p.distance) continue; const q = 1 - Math.pow(D / p.distance, 4), a = p.intensity * q * q / Math.max(Math.pow(D, p.decay), 0.01) * paint(dy / D, 1); r += p.color.r * a; g += p.color.g * a; b += p.color.b * a; }
    const lum = (r + g + b + (k.color.r + k.color.g + k.color.b) * pn) * 0.3; r += h.color.r * h.intensity; g += h.color.g * h.intensity; b += h.color.b * h.intensity; const s = L.shade, m = (a, c) => 1 - s * (1 - (a + c * pn) / (a + c * pk)); t.set(m(r, k.color.r), m(g, k.color.g), m(b, k.color.b)); u.uHk.value = (1 - step(0.10, 0.42, lum)) * s;
  }
  const flatMat = () => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    stencilWrite: true, stencilFunc: T.EqualStencilFunc, stencilRef: 0, stencilZPass: T.IncrementStencilOp,          // (each point of the ground darkens once, however many arms and legs lie over it)
    uniforms: { uTone: { value: new T.Vector3(1, 1, 1) }, uHk: { value: 0 }, uFogK: U.uFogK, uNoise: P.noise, uHatch: U.uHatch, uSun: U.uSun, uSunA: U.uSunA, uSunB: U.uSunB, uSunP: U.uSunP },
    vertexShader: `${P.sunV} varying vec3 vWP; varying float vD; void main(){ vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n p = modelMatrix * p; vWP = p.xyz; vSun = sunAt(p.xyz, vec3(0.0, 1.0, 0.0)); vec4 v = viewMatrix * p; vD = length(v.xyz); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform sampler2D uNoise; uniform vec3 uTone; uniform float uHk, uHatch, uFogK; varying vec3 vWP; varying float vD; ${P.sunF} ${P.hatch}
      void main(){ float s = smoothstep(0.34, 0.60, sunShade() + (texture2D(uNoise, vWP.xz * 0.9).r - 0.5) * 0.336); if (s < 0.004) discard; vec3 m = uTone * (1.0 - hatchAt(vWP.xz, vD) * uHk * uHatch * 0.34); m = mix(vec3(1.0), m, s * exp(-uFogK * vD));
        #ifdef TONE_MAPPING
        m = pow(m, vec3(0.4545));
        #endif
        gl_FragColor = vec4(m, 1.0); }`,
  });
  const press = new T.Matrix4(), POOL = new Map();         // POOL: a mesh -> the same mesh lying flat
  function twin(m, mat) {
    let t = POOL.get(m); if (!t) { if (m.isInstancedMesh) { t = new T.InstancedMesh(m.geometry, mat, 1); t.instanceMatrix = m.instanceMatrix; } else t = new T.Mesh(m.geometry, mat); t.matrixAutoUpdate = t.matrixWorldAutoUpdate = t.frustumCulled = false; t.renderOrder = 1; POOL.set(m, t); const off = () => { m.geometry.removeEventListener('dispose', off); POOL.delete(m); }; m.geometry.addEventListener('dispose', off); }
    t.material = mat; if (m.isInstancedMesh) t.count = m.count; t.matrixWorld.multiplyMatrices(press, m.matrixWorld); return t;
  }

  // ---------------------------------------------------------------- once for each picture: who is in it. Their bodies are bent, their shade is laid on the ground,
  // and everything solid is listed for the pen
  const view = new T.Frustum(), vm = new T.Matrix4(), ball = new T.Sphere(), one = new T.Vector3(); let pen = null, cam = null, L = null, lay = null, ground = null, tick = 0;
  const GEN = {}, deepOf = o => { const m = o.material; if (m.userData.deep) return m.userData.deep; const k = m.side + (o.isInstancedMesh ? 'i' : ''); return GEN[k] || (GEN[k] = R.deepMat(m.side)); };
  R.gather = function (sc, camera) {
    if (sc.matrixWorldAutoUpdate) sc.matrixWorldAutoUpdate = false; sc.updateMatrixWorld(); camera.updateMatrixWorld(); const D = sc.userData; if (!D.lay) { D.lay = new T.Group(); D.lay.matrixAutoUpdate = false; D.lay.userData.lay = true; D.pen = { list: [], deep: [], real: [] }; sc.add(D.lay); }
    pen = D.pen; pen.list.length = pen.deep.length = pen.real.length = 0; lay = D.lay; lay.children.length = 0; L = D.L; ground = D.ground; cam = camera.position; tick++; vm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); view.setFromProjectionMatrix(vm); walk(sc, null); return pen;
  };
  const enter = function (f, o) {
    const e = o.matrixWorld.elements, s = Math.hypot(e[4], e[5], e[6]), h = (f.tall || f.height || 1.6) * s, x = e[12], y = e[13] - (f.low || 0), z = e[14], a = f.act || (f.act = {}); one.set(x, y + h * 0.5, z); ball.set(one, h * 0.75 + 0.6); a.far = one.distanceTo(cam); a.seen = view.intersectsSphere(ball); a.shade = false;
    if (L && L.shade && !f.light && !R.bare) { const g = ground ? ground(x, z) : 0, d = L.dir, sx = d.x / d.y, sz = d.z / d.y, up = Math.max(0, y - g) + h * 0.5; one.set(x - sx * up, g, z - sz * up); ball.set(one, h * 0.5 * Math.hypot(sx, sz) + 0.9); if (a.far < 46 && view.intersectsSphere(ball)) { a.shade = true; const t = f.flat || (f.flat = flatMat()), q = g + 0.024; press.set(1, -sx, 0, sx * q, 0, 0, 0, q, 0, -sz, 1, sz * q, 0, 0, 0, 1); toneAt(L, x, g, z, t); } }
    return f;
  };
  function walk(o, who) {
    if (!o.visible || o === lay) return; const f = o.userData.fig || o.userData.moves; if (f) { if (!who) who = enter(f, o); if (f.bend) { const a = who.act, on = a.seen || a.shade; if (a.seen !== f.shown2) { f.shown2 = a.seen; for (const m of f.meshes) m.layers.mask = a.seen ? 3 : 0; } if (on && (f.stale || a.far < 15 || (tick + f.no) % (a.far < 28 ? 2 : 4) === 0)) f.bend(); else if (!on) f.stale = true; } }
    if (o.isMesh) { const m = o.material; if (!m.transparent && m.depthWrite) { if (o.layers.mask) { o.layers.mask |= 2; pen.list.push(o); pen.real.push(m); pen.deep.push(deepOf(o)); } if (who && who.act.shade && o.castShadow) { const t = twin(o, who.flat); t.parent = lay; lay.children.push(t); } } else if (o.layers.mask & 2) o.layers.mask &= ~2; }
    const c = o.children; for (let i = 0, n = c.length; i < n; i++) walk(c[i], who);
  }
})(globalThis.G = globalThis.G || {});
