/* The screen: the renderer, and the passes one picture goes through.
   The full way: how far away everything is, written as a colour; the scene; the glow round bright things, worked out small; and the
   last pass with pen lines, film curve, colour and paper. Only the glow and the last pass read what was drawn before: eight draws in all.
   The plain way (R.plain): the scene straight onto the screen, and nothing else. For devices whose driver gives up on the full way. */
(function (G) {
  'use strict';
  const T = THREE, R = G.Gfx, U = R.U, C = R.C, V2 = (x, y) => new T.Vector2(x, y);
  R.fade = { k: 0, c: [0, 0, 0] }; R.ab = 0; R.plain = false; R.look = {};

  // ---------------------------------------------------------------- the passes over the whole picture
  const one = new T.BufferGeometry(); one.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); one.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); one.userData.keep = true;
  const quad = new T.Mesh(one, null), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
  const over = (uniforms, frag) => { const m = new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 vUv; ' + frag }); return m; };
  const pass = (m, to) => { quad.material = m; R.gl.setRenderTarget(to || null); R.gl.render(quad, flat); };
  // what is brighter than the paper, at a quarter of the size; then at a sixteenth and a sixty-fourth; both smeared across and down, and put together
  const BRIGHT = over({ t: { value: null }, px: { value: V2(1, 1) }, th: { value: 1 } }, 'uniform sampler2D t; uniform vec2 px; uniform float th; vec3 b(float x, float y){ vec3 c = min(texture2D(t, vUv + vec2(x, y) * px).rgb, vec3(24.0)); return c * smoothstep(th, th + 0.1, dot(c, vec3(0.299, 0.587, 0.114))); } void main(){ gl_FragColor = vec4(0.25 * (b(-1.0, -1.0) + b(1.0, -1.0) + b(-1.0, 1.0) + b(1.0, 1.0)), 1.0); }');
  const SMALL = over({ t: { value: null }, px: { value: V2(1, 1) } }, 'uniform sampler2D t; uniform vec2 px; void main(){ gl_FragColor = vec4(0.25 * (texture2D(t, vUv + px * vec2(-1.0, -1.0)).rgb + texture2D(t, vUv + px * vec2(1.0, -1.0)).rgb + texture2D(t, vUv + px * vec2(-1.0, 1.0)).rgb + texture2D(t, vUv + px).rgb), 1.0); }');
  const LINE = t => { const w = [], sg = 2.4; let s = 0; for (let i = 0; i <= 8; i++) { w[i] = Math.exp(-i * i / (2 * sg * sg)); s += i ? 2 * w[i] : w[i]; } let f = `texture2D(${t}, vUv).rgb * ${(w[0] / s).toFixed(5)}`; for (let i = 1; i < 8; i += 2) { const a = w[i] + w[i + 1], o = (i * w[i] + (i + 1) * w[i + 1]) / a; f += ` + (texture2D(${t}, vUv + d * ${o.toFixed(4)}).rgb + texture2D(${t}, vUv - d * ${o.toFixed(4)}).rgb) * ${(a / s).toFixed(5)}`; } return f; };
  const SMEAR = over({ t: { value: null }, d: { value: V2(0, 0) } }, `uniform sampler2D t; uniform vec2 d; void main(){ gl_FragColor = vec4(${LINE('t')}, 1.0); }`);
  const NINE = (t, d) => { let f = ''; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) f += `${f ? ' + ' : ''}texture2D(${t}, vUv + ${d} * vec2(${i}.0, ${j}.0)).rgb * ${((2 - Math.abs(i)) * (2 - Math.abs(j)) / 16).toFixed(4)}`; return f; };
  const JOIN = over({ t: { value: null }, u: { value: null }, d: { value: V2(0, 0) }, e: { value: V2(0, 0) }, k: { value: V2(1.25, 1.6) } }, `uniform sampler2D t, u; uniform vec2 d, e, k; void main(){ gl_FragColor = vec4(k.x * (${LINE('t')}) + k.y * (${NINE('u', 'e')}), 1.0); }`);
  // the last pass: smooth edges, exposure, film curve, colour, pen lines, paper, fades
  const FINAL = R.final = over({ tDiffuse: { value: null }, tFar: { value: null }, tG1: { value: null }, tG2: { value: null }, uGlow: { value: V2(0, 0) }, uG1: { value: V2(1, 1) }, uExp: { value: 1 }, uSat: { value: 1.06 }, uLift: { value: C('#000000') }, uGain: { value: new T.Vector3(1, 1, 1) }, uVig: { value: 0.34 }, uFade: { value: 0 }, uFadeC: { value: new T.Vector3(0, 0, 0) }, uTime: U.uTime, uAb: { value: 0 }, uRes: { value: V2(1, 1) }, uPen: { value: new T.Vector4(1, 0.001, 0.03, 1) }, uNoise: R.PAINT.noise },
    `uniform sampler2D tDiffuse, tG1, tG2; uniform vec2 uGlow, uG1; uniform float uExp,uSat,uVig,uFade,uTime,uAb; uniform vec3 uLift,uGain,uFadeC; uniform vec2 uRes; uniform sampler2D tFar,uNoise; uniform vec4 uPen;
      #include <packing>
      float W(vec2 p){ return max(${(1 / R.FAR).toFixed(7)}, unpackRGBAToDepth(texture2D(tFar, p)) * ${(1 / R.NEAR).toFixed(7)}); }
      float lum(vec3 c){ return sqrt(min(dot(c, vec3(0.3, 0.59, 0.11)) * uExp, 4.0)); }
      vec3 film(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
      void main(){ vec2 q = vUv - 0.5; vec3 c;
        if (uAb > 0.0) { vec2 o = q * uAb * 0.03; c = vec3(texture2D(tDiffuse, vUv + o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - o).b); } else { vec2 p = 1.0 / uRes; c = texture2D(tDiffuse, vUv).rgb; float m = lum(c), a = lum(texture2D(tDiffuse, vUv + p * vec2(-1.0, -1.0)).rgb), b = lum(texture2D(tDiffuse, vUv + p * vec2(1.0, -1.0)).rgb), d = lum(texture2D(tDiffuse, vUv + p * vec2(-1.0, 1.0)).rgb), e = lum(texture2D(tDiffuse, vUv + p).rgb); float lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e)));
          if (hi - lo > max(0.06, hi * 0.10)) { vec2 dr = vec2(-((a + b) - (d + e)), (a + d) - (b + e)); float k = 1.0 / (min(abs(dr.x), abs(dr.y)) + max((a + b + d + e) * 0.03, 0.008)); dr = clamp(dr * k, -6.0, 6.0) * p; vec3 x = 0.5 * (texture2D(tDiffuse, vUv + dr * -0.1667).rgb + texture2D(tDiffuse, vUv + dr * 0.1667).rgb), y = x * 0.5 + 0.25 * (texture2D(tDiffuse, vUv + dr * -0.5).rgb + texture2D(tDiffuse, vUv + dr * 0.5).rgb); float ly = lum(y); c = ly < lo || ly > hi ? x : y; } }
        if (uGlow.y > 0.0) { vec2 g = uG1 * 0.75; c += uGlow.x * 0.25 * (texture2D(tG1, vUv + vec2(-g.x, -g.y)).rgb + texture2D(tG1, vUv + vec2(g.x, -g.y)).rgb + texture2D(tG1, vUv + vec2(-g.x, g.y)).rgb + texture2D(tG1, vUv + g).rgb) + uGlow.y * texture2D(tG2, vUv).rgb; }
        c = film(max(c, 0.0) * uExp * 0.82); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, uSat); c = c * uGain + uLift * (1.0 - c);
        c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
        if (uPen.x > 0.0) { vec2 asp = vec2(uRes.x / uRes.y, 1.0); vec3 nz = texture2D(uNoise, vUv * asp * 2.6).rgb; float nb = texture2D(uNoise, vUv.yx * asp.yx * 1.1 + 0.4).r;
          // (whole pixels only: the distance is not smoothed between them, and half steps would draw marks on flat ground)
          vec2 o = (floor(gl_FragCoord.xy + (nz.r - 0.5) * 1.7 * uPen.w) + 0.5) / uRes, p = vec2(floor(uPen.w + 0.5)) / uRes;
          float w0 = W(o), wl = W(o - vec2(p.x, 0.0)), wr = W(o + vec2(p.x, 0.0)), wu = W(o + vec2(0.0, p.y)), wd = W(o - vec2(0.0, p.y)), mx = max(w0, max(max(wl, wr), max(wu, wd))); float e = (abs(wl + wr - 2.0 * w0) + abs(wu + wd - 2.0 * w0)) / mx / uPen.y; float k = smoothstep(0.7 + 1.1 * nb, 1.5 + 1.3 * nb, e) * exp(-uPen.z / mx) * uPen.x; k *= step(p.x, o.x) * step(p.y, o.y) * step(o.x, 1.0 - p.x) * step(o.y, 1.0 - p.y);      // (no line along the edge of the screen, where one neighbour is missing)
          c = mix(c, vec3(0.085, 0.06, 0.12) + c * 0.12, k); }
        c *= 0.965 + 0.07 * texture2D(uNoise, gl_FragCoord.xy / 190.0).r; float v = dot(q * vec2(1.0, 0.86), q * vec2(1.0, 0.86)); c *= 1.0 - uVig * smoothstep(0.08, 0.62, v);
        float gr = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 91.7, vec2(12.9898, 78.233))) * 43758.5453); c += (gr - 0.5) * 0.010;
        gl_FragColor = vec4(mix(c, uFadeC, uFade), 1.0); }`);

  // ---------------------------------------------------------------- the renderer. Throws where the browser gives no 3D
  R.boot = function (canvas) {
    const gl = R.gl = new T.WebGLRenderer({ canvas, antialias: !!R.plain, stencil: true, powerPreference: 'high-performance' });
    gl.outputColorSpace = T.LinearSRGBColorSpace; gl.info.autoReset = false; R.canvas = canvas; R.to = null; R.camera = R.camera || new T.PerspectiveCamera(45, 1, R.NEAR, R.FAR); R.scene = R.scene || new T.Scene();
    // (targets that hold more light than a screen can show are an extra some devices lack)
    const c = gl.getContext(); if (!c.getExtension('EXT_color_buffer_float') && !c.getExtension('EXT_color_buffer_half_float')) R.plain = R.only = true;
    if (!R.veil && canvas.parentNode) { const v = R.veil = document.createElement('div'); v.style.cssText = 'position:absolute;inset:0;pointer-events:none;display:none'; v.innerHTML = '<i style="position:absolute;inset:0"></i><i style="position:absolute;inset:0;opacity:0"></i>'; canvas.after(v); }
  };
  const drop = () => { if (R.to) for (const k in R.to) R.to[k].dispose(); R.to = null; };
  // size and quality: 2 full, 1 light (no glow, smaller picture), 0 lightest (no pen lines either)
  R.resize = function (w, h) {
    R.w = w; R.h = h; const q = R.q, gl = R.gl, dpr = Math.min(R.bare ? 1 : q >= 2 ? 2 : q === 1 ? 1.35 : 1, window.devicePixelRatio || 1, Math.sqrt((q >= 2 ? 2.6e6 : 1.1e6) / Math.max(1, w * h))), pr = R.pr = R.bare ? dpr : R.forcePr || Math.max(0.5, dpr), pw = Math.round(w * pr), ph = Math.round(h * pr);
    gl.setPixelRatio(pr); gl.setSize(w, h, false); R.canvas.style.width = w + 'px'; R.canvas.style.height = h + 'px'; drop(); gl.toneMapping = R.plain ? T.CustomToneMapping : T.NoToneMapping;
    if (!R.plain) {
      const rt = (a, b, o) => new T.WebGLRenderTarget(a, b, Object.assign({ type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false }, o)), a = Math.ceil(pw / 4), b = Math.ceil(ph / 4), c = Math.ceil(a / 4), d = Math.ceil(b / 4), t = R.to = { main: rt(pw, ph, { depthBuffer: true, stencilBuffer: true }) }, f = FINAL.uniforms;
      if (q >= 1) t.far = rt(pw, ph, { type: T.UnsignedByteType, depthBuffer: true, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); if (q >= 2) { const e = Math.ceil(c / 4), g = Math.ceil(d / 4); t.g1 = rt(a, b); t.g2 = rt(c, d); t.g3 = rt(c, d); t.g4 = rt(e, g); t.g5 = rt(e, g); JOIN.uniforms.d.value.set(0, 1 / d); JOIN.uniforms.e.value.set(0.8 / e, 0.8 / g); BRIGHT.uniforms.px.value.set(1 / pw, 1 / ph); f.uG1.value.set(1 / a, 1 / b); }
      f.uRes.value.set(pw, ph); f.tDiffuse.value = t.main.texture; f.tFar.value = t.far ? t.far.texture : null; f.tG1.value = t.g1 ? t.g1.texture : null; f.tG2.value = t.g2 ? t.g2.texture : null;
    }
    R.camera.aspect = w / h; R.applyLook(); R.camera.updateProjectionMatrix();
  };
  // the look of a place: { exp, sat, lift, gain, vig, bloom, bloomT, fog, fogCol, fogG:[ground, falloff, glow, y], glowDir, glowCol }
  R.applyLook = function (o) {
    if (o) R.look = o; const L = R.look, f = FINAL.uniforms, k = L.bloom === undefined ? 0.5 : L.bloom; if (!R.gl) return;
    f.uExp.value = L.exp || 1; f.uSat.value = L.sat || 1.06; f.uLift.value.set(L.lift || '#000000'); f.uGain.value.set(...(L.gain || [1, 1, 1])); f.uVig.value = L.vig === undefined ? 0.34 : L.vig; R.gl.toneMappingExposure = L.exp || 1;
    if (R.to && R.to.g1) f.uGlow.value.set(k * 0.75, k); else f.uGlow.value.set(0, 0); BRIGHT.uniforms.th.value = L.bloomT || 0.95;
    if (L.fogCol) { R.scene.fog = new T.FogExp2(C(L.fogCol), L.fog || 0.012); const g = L.fogG || [1.5, 0.3, 0, 0]; U.uFogG.value.set(g[0], g[1], g[2], g[3] || 0); U.uFogK.value = (L.fog || 0.012) * (1 + g[0]); if (L.glowDir) U.uGlowD.value.set(...L.glowDir).normalize(); if (L.glowCol) U.uGlowC.value.set(L.glowCol); } else { R.scene.fog = null; U.uFogK.value = 0; }
    U.uRimF.value.set(L.rim || '#a8c4ff').multiplyScalar(L.rimK === undefined ? 0.3 : L.rimK);
    if (R.veil) { R.veil.style.display = R.plain ? 'block' : 'none'; if (R.plain) { R.veil.children[0].style.background = `radial-gradient(ellipse 78% 78% at 50% 50%, transparent 36%, rgba(10,6,20,${(f.uVig.value * 0.9).toFixed(2)}) 100%)`; R.veil.now = -1; } }
  };
  R.setScene = function (sc) { R.scene = sc; R.useSun(sc); };
  R.compile = sc => R.gl.compileAsync(sc, R.camera);

  // ---------------------------------------------------------------- one picture
  const ghost = new T.Scene(); ghost.matrixWorldAutoUpdate = false;                       // (the same things without the lights: a scene of its own, or every surface would be made ready again for each pass)
  R.render = function () {
    if (R.lost || !R.gl || (!R.plain && !R.to)) return; const gl = R.gl, sc = R.scene, cam = R.camera, t = R.to, f = FINAL.uniforms; U.uTime.value = G.time;
    const list = R.gather(sc, cam); gl.info.reset();
    if (R.plain) { gl.setRenderTarget(null); gl.render(sc, cam); const v = R.veil; if (v && (v.now !== R.fade.k || v.col !== R.fade.c)) { v.now = R.fade.k; v.col = R.fade.c; const s = v.children[1].style, c = R.fade.c; s.background = `rgb(${c.map(x => Math.round(Math.min(1, x) * 255)).join()})`; s.opacity = R.fade.k; } return; }
    const lw = Math.max(1, R.pr * 0.62), pen = t.far ? (R.look.pen === undefined ? 1 : R.look.pen) : 0; f.uPen.value.set(pen, lw * 2 * Math.tan(cam.fov * Math.PI / 360) / (R.h * R.pr), R.look.penFar || 0.022, lw); f.uFade.value = R.fade.k; f.uFadeC.value.set(...R.fade.c); f.uAb.value = R.ab;
    if (pen > 0) { const { list: L, deep, real } = list, n = L.length; for (let i = 0; i < n; i++) L[i].material = deep[i]; ghost.children = sc.children; cam.layers.mask = 2; gl.setClearColor(0, 0); gl.setRenderTarget(t.far); gl.render(ghost, cam); cam.layers.mask = 1; for (let i = 0; i < n; i++) L[i].material = real[i]; }
    gl.setRenderTarget(t.main); gl.render(sc, cam);
    if (t.g1) { const S = SMALL.uniforms, D = SMEAR.uniforms, J = JOIN.uniforms; BRIGHT.uniforms.t.value = t.main.texture; pass(BRIGHT, t.g1); S.t.value = t.g1.texture; S.px.value.set(1 / t.g1.width, 1 / t.g1.height); pass(SMALL, t.g2); S.t.value = t.g2.texture; S.px.value.set(1 / t.g2.width, 1 / t.g2.height); pass(SMALL, t.g4); D.t.value = t.g4.texture; D.d.value.set(1 / t.g4.width, 0); pass(SMEAR, t.g5); D.t.value = t.g5.texture; D.d.value.set(0, 1 / t.g4.height); pass(SMEAR, t.g4); D.t.value = t.g2.texture; D.d.value.set(1 / t.g2.width, 0); pass(SMEAR, t.g3); J.t.value = t.g3.texture; J.u.value = t.g4.texture; pass(JOIN, t.g2); }
    pass(FINAL, null);
  };
  // is the picture one flat colour? (read back from six places; only straight after a picture has been drawn)
  R.blank = function () { const g = R.gl.getContext(), b = new Uint8Array(256), W = g.drawingBufferWidth, H = g.drawingBufferHeight; let lo = 999, hi = 0; for (const [u, v] of [[0.5, 0.5], [0.22, 0.3], [0.8, 0.36], [0.26, 0.74], [0.74, 0.68], [0.5, 0.2]]) { g.readPixels(Math.round(u * W) - 4, Math.round(v * H) - 4, 8, 8, g.RGBA, g.UNSIGNED_BYTE, b); for (let i = 0; i < 256; i += 4) { const s = b[i] + b[i + 1] + b[i + 2]; if (s < lo) lo = s; if (s > hi) hi = s; } } return hi - lo < 44; };
})(globalThis.G = globalThis.G || {});
