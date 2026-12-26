/* Picture: light, fog, colour, and the surfaces everything is made of.
   One look throughout: a miniature world of smooth painted figures and buildings, lit like a film set — a key light that throws
   shade (sun.js), lamps that pool on the ground, fog that lies low and takes the colour of the light behind it. The passes: screen.js.
   What stops the drivers of some phones is left out everywhere: depth pictures read by surfaces, bones kept in the graphics card. */
(function (G) {
  'use strict';
  const T = THREE, R = G.Gfx = { q: 2, scene: null, camera: null, NEAR: 0.12, FAR: 420 };
  const C = h => new T.Color(h);
  R.C = C; R.NOSUN = new T.DataTexture(new Uint8Array(4), 1, 1); R.NOSUN.userData.keep = 1; R.NOSUN.needsUpdate = true;

  // ---------------------------------------------------------------- fog: thicker near the ground, glowing toward the light.
  // (three's fog chunks, rewritten; every material made by R.mat carries the extra uniforms)
  const U = R.U = {
    uFogG: { value: new T.Vector4(1, 0.25, 0, 0) },      // x: how much thicker the fog is on the ground, y: how fast it thins with height, z: strength of the glow, w: height of the ground
    uGlowD: { value: new T.Vector3(0, 0.1, -1) }, uGlowC: { value: C('#ffb070') }, uTime: { value: 0 }, uRimF: { value: C('#a8c4ff').multiplyScalar(0.3) },
    uHatch: { value: 1 }, uFogK: { value: 0 }, uSun: { value: R.NOSUN }, uSunA: { value: new T.Vector4() }, uSunB: { value: new T.Vector3() }, uSunP: { value: new T.Vector4(1, 1, 0, 0) },      // (the shade of the place: sun.js)
  };
  T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogW;\n#endif';
  T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = length(mvPosition.xyz); vFogW = mvPosition.xyz * mat3(viewMatrix) + cameraPosition;\n#endif';
  T.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogW; uniform float fogDensity;\n#ifdef GFOG\n uniform vec4 uFogG; uniform vec3 uGlowD; uniform vec3 uGlowC;\n#endif\n#endif';
  T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
    float fogK = fogDensity; vec3 fogC = fogColor;
    #ifdef GFOG
      float hy = max(0.0, 0.5 * (vFogW.y + cameraPosition.y) - uFogG.w); fogK *= 1.0 + uFogG.x * exp(-hy * uFogG.y);
      vec3 fd = normalize(vFogW - cameraPosition); float gl = max(0.0, dot(fd, uGlowD)); fogC += uGlowC * (uFogG.z * (0.25 * gl * gl + 0.75 * pow(gl, 9.0)));
    #endif
    float fogFactor = 1.0 - exp(-fogK * vFogDepth);
    #ifdef FOGADD
      gl_FragColor.rgb *= 1.0 - fogFactor;
    #else
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogC, fogFactor);
    #endif
  #endif
  #ifdef TONE_MAPPING
    gl_FragColor.rgb = plainLook(gl_FragColor.rgb);
  #endif`;
  // (drawing straight onto the screen: each surface brings its own colours into the range of the screen. Light that is added is not bent, or every halo would double)
  R.LOOK = `vec3 plainLook(vec3 c) { c = max(c, 0.0) * toneMappingExposure * 0.82;
    #ifdef LIGHTEN
      return min(c, 1.0) * 0.9;
    #endif
    c = clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14), 0.0, 1.0); c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.08); c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); return mix(c, c * c * (3.0 - 2.0 * c), 0.22); }`;
  T.ShaderChunk.tonemapping_pars_fragment += '\n' + R.LOOK;
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };
  const tex = R.tex = (c, srgb, rep) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep !== false) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }, held = t => { t.userData.keep = 1; return t; };                       // (held: shared between places, and not thrown away with one of them)
  // ---------------------------------------------------------------- paint and pen. Light falls in a few flat steps whose edges wander like a brush; shadows keep their colour;
  // drawn lines are kept as distances and stay sharp at any size
  const PAINT = R.PAINT = {
    noise: { value: null }, amb: { value: 1 }, ink: { value: C('#1b1424') },
    pars: `uniform sampler2D uNoise; const float uFloor = 0.13; float gShade = 1.0; float gBrush = 0.0; float gLit = 0.0; float gFace = 0.0;
      vec3 paintStep(float d, float s) { float fl = mix(uFloor, 0.40, gFace); d += 0.24 * gFace; float a = smoothstep(-0.02, 0.045, d - 0.03 + gBrush), b = smoothstep(-0.015, 0.035, d - 0.50 + gBrush * 1.4), h = smoothstep(0.34, 0.60, s + gBrush * 0.8); gLit = max(gLit, a * h); return vec3(fl + (1.0 - fl) * h * (a * 0.72 + b * 0.28)); }`,
    // (the key light is the first of the directional lights)
    lights: T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX == 0\n gShade = receiveShadow && dot( geometryNormal, directLight.direction ) > -0.1 ? sunShade() : 1.0;\n#endif'),
    toon: T.ShaderChunk.lights_toon_pars_fragment.replace('vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;', 'vec3 irradiance = paintStep( dot( geometryNormal, directLight.direction ), gShade ) * directLight.color; gShade = 1.0;'),
    // where a point lies in the picture of the shade, and whether something stands between it and the light: nine points round it, weighed so that edges run smoothly
    sunV: 'uniform vec4 uSunA; uniform vec3 uSunB; varying vec3 vSun; vec3 sunAt(vec3 p, vec3 n) { p += n * vec3(0.05, 0.02, 0.05); return vec3((p.xz - uSunA.xy * p.y - uSunA.zw) * uSunB.x, (p.y + 0.04) * uSunB.y + uSunB.z); }',
    sunF: `uniform sampler2D uSun; uniform vec4 uSunP; varying vec3 vSun;
      float sunLit(ivec2 p) { return step(dot(texelFetch(uSun, p, 0).rg, vec2(255.0, 65280.0) / 65535.0), vSun.z); }
      float sunShade() { if (uSunP.w <= 0.0 || vSun.x < 2.0 || vSun.y < 2.0 || vSun.x > uSunP.x - 3.0 || vSun.y > uSunP.y - 3.0) return 1.0;
        ivec2 p = ivec2(vSun.xy); vec2 t = fract(vSun.xy) - 0.5, a = 0.5 * (0.5 - t) * (0.5 - t), b = 0.75 - t * t, c = 0.5 * (0.5 + t) * (0.5 + t);
        float s = a.y * (a.x * sunLit(p + ivec2(-1, -1)) + b.x * sunLit(p + ivec2(0, -1)) + c.x * sunLit(p + ivec2(1, -1))) + b.y * (a.x * sunLit(p + ivec2(-1, 0)) + b.x * sunLit(p) + c.x * sunLit(p + ivec2(1, 0))) + c.y * (a.x * sunLit(p + ivec2(-1, 1)) + b.x * sunLit(p + ivec2(0, 1)) + c.x * sunLit(p + ivec2(1, 1)));
        return mix(1.0, s, uSunP.w); }`,
    // pen hatching that keeps its width on the screen: q in metres, d: how far away
    hatch: `float hatchL(vec2 p, float f) { float q = (p.x + p.y * 0.86) * f + (texture2D(uNoise, p * f * 0.021).r - 0.5) * 0.9, w = fwidth(q); return smoothstep(0.15 + w, 0.15 - w, abs(fract(q) - 0.5)) * (1.0 - smoothstep(0.3, 0.7, w)); }
      float hatchAt(vec2 q, float d) { float lv = log2(max(1.0, d * 0.55)), f0 = floor(lv), fr = lv - f0, f = 21.0 / exp2(f0); return mix(hatchL(q, f), hatchL(q, f * 0.5), smoothstep(0.35, 0.65, fr)); }`,
  };
  const SUNU = sh => Object.assign(sh.uniforms, { uSun: U.uSun, uSunA: U.uSunA, uSunB: U.uSunB, uSunP: U.uSunP });
  if (PAINT.lights.indexOf('gShade') < 0 || PAINT.toon.indexOf('paintStep') < 0) console.warn('paint: the shader has changed');
  // brush marks: a small tile of streaks
  PAINT.make = () => { const n = 128, c = cv(n), x = c.getContext('2d'), r = G.rngOf(77); x.fillStyle = '#808080'; x.fillRect(0, 0, n, n); for (let i = 0; i < 420; i++) { const px = r() * n, py = r() * n, w = 6 + r() * 26, h = 1.5 + r() * 4, v = r() < 0.5 ? 40 : 215; x.globalAlpha = 0.10 + r() * 0.16; x.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) { x.beginPath(); x.ellipse(px + ox, py + oy, w, h, -0.5, 0, 6.29); x.fill(); } } x.globalAlpha = 1; const t = tex(c); t.generateMipmaps = true; return t; };
  // the surface of places: the same paint as the figures. Light in flat steps, a wash of colour that varies like watercolour, pen hatching where no light falls.
  // o: options as for a standard surface (roughness and metal become painted gloss)
  const KEEP = ['map', 'color', 'emissive', 'emissiveMap', 'emissiveIntensity', 'transparent', 'opacity', 'side', 'vertexColors', 'alphaTest', 'alphaMap', 'depthWrite', 'depthTest', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'fog', 'name', 'blending', 'shadowSide'];
  const PLACE = {
    v0: '#include <common>\nvarying vec3 vWP; varying vec3 vWN; ' + PAINT.sunV, v1: '#include <project_vertex>\n{ vec4 wp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n wp = instanceMatrix * wp;\n#endif\n vWP = (modelMatrix * wp).xyz; vWN = inverseTransformDirection(transformedNormal, viewMatrix); vSun = sunAt(vWP, vWN); }',
    pars: 'varying vec3 vWP; varying vec3 vWN; float gLum = 0.0; vec2 gUV = vec2(0.0); ' + PAINT.sunF + PAINT.hatch,
    map: `vec3 an = abs(vWN); gUV = an.y > max(an.x, an.z) ? vWP.xz : an.x > an.z ? vWP.zy : vWP.xy; float nz = texture2D(uNoise, gUV * 0.23).r, nz2 = texture2D(uNoise, gUV * 0.071 + 0.3).r; gBrush = (texture2D(uNoise, gUV * 0.9).r - 0.5) * 0.42;
      diffuseColor.rgb *= 0.90 + 0.16 * smoothstep(0.44, 0.52, nz) * 0.6 + 0.10 * smoothstep(0.47, 0.55, nz2);`,
    shade: `float hk = (1.0 - smoothstep(0.10, 0.42, gLum)) * uHatch; if (hk > 0.01) outgoingLight *= 1.0 - hatchAt(gUV, length(vViewPosition)) * hk * 0.34;`,
  };
  const place = (m, gloss, rim, surf) => {
    PAINT.noise.value = PAINT.noise.value || held(PAINT.make());
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uFogG: U.uFogG, uGlowD: U.uGlowD, uGlowC: U.uGlowC, uRim: { value: rim }, uSky: U.uRimF, uTime: U.uTime, uNoise: PAINT.noise, uGloss: { value: gloss }, uHatch: U.uHatch, uHit: m.userData.hit || { value: new T.Vector4() } }); SUNU(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', PLACE.v0 + (surf ? '\nattribute vec3 surf; varying vec3 vSurf;' : '')).replace('#include <project_vertex>', PLACE.v1 + (surf ? '\nvSurf = surf;' : ''));
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim, uSky; uniform float uGloss, uHatch; uniform vec4 uHit;' + (surf ? ' varying vec3 vSurf;' : '') + '\n' + PAINT.pars + PLACE.pars)
        .replace('#include <lights_toon_pars_fragment>', PAINT.toon.replace('gShade = 1.0;', 'gLum += dot(irradiance, vec3(0.3)); gShade = 1.0;')).replace('#include <lights_fragment_begin>', PAINT.lights).replace('#include <gradientmap_pars_fragment>', '')
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + PLACE.map)
        .replace('#include <opaque_fragment>', `{ ${surf ? 'float gl = saturate(0.66 - vSurf.x) * 1.5 + vSurf.y * 0.5;' : 'float gl = uGloss;'} vec3 vd = normalize(vViewPosition), rd = inverseTransformDirection(reflect(-vd, normal), viewMatrix); float nv = saturate(dot(normal, vd)); ${PLACE.shade}
          if (gl > 0.01) { float br = gBrush * 0.5; outgoingLight += gl * (uSky * 1.5 + 0.04) * (0.4 + diffuseColor.rgb) * (0.9 * smoothstep(0.30, 0.34, rd.y + br) + 0.7 * smoothstep(0.62, 0.66, rd.y - rd.x * 0.3 + br)) * (0.35 + 0.65 * pow(1.0 - nv, 2.0));
            #if NUM_DIR_LIGHTS > 0
            float sp = pow(saturate(dot(normal, normalize(vd + directionalLights[0].direction))), 24.0); outgoingLight += directionalLights[0].color * gl * 0.40 * smoothstep(0.36, 0.44, sp + br) * (0.3 + 0.7 * gLit);
            #endif
          }
          float rf = smoothstep(0.66, 0.74, 1.0 - nv + gBrush * 0.3); outgoingLight += uRim * (0.3 + diffuseColor.rgb) * rf;
          ${surf ? 'outgoingLight += diffuseColor.rgb * vSurf.z; outgoingLight = mix(outgoingLight, uHit.rgb, uHit.a);' : ''} }\n#include <opaque_fragment>`);
    };
    m.defines = Object.assign(m.defines || {}, { GFOG: 1 }); return m;
  };
  R.mat = function (o) {
    o = Object.assign({ roughness: 0.75, metalness: 0, vertexColors: true }, o); const p = {}; for (const k of KEEP) if (o[k] !== undefined) p[k] = o[k];
    const m = new T.MeshToonMaterial(p), g = o.gloss !== undefined ? o.gloss : G.clamp((0.5 - o.roughness) * 1.9, 0, 0.8) + o.metalness * 0.3; place(m, g, C(o.rim || '#8fb4ff').multiplyScalar((o.rimK === undefined ? 0.16 : o.rimK) * 0.5), false); m.customProgramCacheKey = () => 'place'; return m;
  };
  // the surface of machines: roughness, metal and glow given at each vertex (one draw for each figure)
  R.figMat = function () { const m = new T.MeshToonMaterial({ vertexColors: true }); m.userData.hit = { value: new T.Vector4(1, 1, 1, 0) }; place(m, 0, U.uRimF.value, true); m.customProgramCacheKey = () => 'machine'; return m; };
  // light itself: flames, screens, glass with a lamp behind it (k: how bright; above 1 it blooms)
  R.glow = (col, k, o) => { const m = new T.MeshBasicMaterial(Object.assign({ color: C(col).multiplyScalar(k === undefined ? 2 : k), vertexColors: false }, o)); m.defines = { GFOG: 1 }; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uFogG: U.uFogG, uGlowD: U.uGlowD, uGlowC: U.uGlowC }); }; m.customProgramCacheKey = () => 'b'; return m; };

  // light that is added to what lies behind it
  R.lighten = m => { m.defines = Object.assign(m.defines || {}, { LIGHTEN: 1 }); return m; };

  // ---------------------------------------------------------------- painted surfaces: small tiles drawn once, with the bumps worked out from their heights
  R.cv = cv;
  function bump(hc, k) {                                  // heights (grey) -> normal map; the tile wraps
    const w = hc.width, h = hc.height, s = hc.getContext('2d').getImageData(0, 0, w, h).data, out = cv(w, h), x = out.getContext('2d'), im = x.createImageData(w, h), d = im.data, H = (i, j) => s[(((j + h) % h) * w + ((i + w) % w)) * 4] / 255;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const dx = (H(i - 1, j) - H(i + 1, j)) * k, dy = (H(i, j + 1) - H(i, j - 1)) * k, l = Math.hypot(dx, dy, 1), p = (j * w + i) * 4; d[p] = (dx / l * 0.5 + 0.5) * 255; d[p + 1] = (-dy / l * 0.5 + 0.5) * 255; d[p + 2] = (1 / l * 0.5 + 0.5) * 255; d[p + 3] = 255; }
    x.putImageData(im, 0, 0); return out;
  }
  // draw(cx colour, hx heights, n size, r random) -> { map, normalMap, uv }: uv = tiles per metre
  R.tile = function (n, metres, seed, k, draw) { const c = cv(n), h = cv(n), r = G.rngOf(seed); const cx = c.getContext('2d'), hx = h.getContext('2d'); hx.fillStyle = '#808080'; hx.fillRect(0, 0, n, n); draw(cx, hx, n, r); return { map: held(tex(c, true)), normalMap: held(tex(bump(h, k))), uv: 1 / metres, c, h }; };
  const shade = (hex, f) => { const c = parseInt(hex.slice(1), 16), q = v => Math.max(0, Math.min(255, Math.round(v * f))); return `rgb(${q(c >> 16)},${q(c >> 8 & 255)},${q(c & 255)})`; };
  R.shade = shade;
  const speck = (x, n, r, count, col, a0, a1, s0, s1) => { for (let i = 0; i < count; i++) { x.globalAlpha = a0 + r() * (a1 - a0); x.fillStyle = col; const s = s0 + r() * (s1 - s0), px = r() * n, py = r() * n; for (const ox of [0, -n]) for (const oy of [0, -n]) { x.beginPath(); x.ellipse(px + ox + (px < s ? n * 0 : 0), py + oy, s, s * (0.5 + r() * 0.5), r() * 3, 0, 6.29); x.fill(); } } x.globalAlpha = 1; };
  const rrect = (x, a, b, w, h, q) => { x.beginPath(); x.moveTo(a + q, b); x.arcTo(a + w, b, a + w, b + h, q); x.arcTo(a + w, b + h, a, b + h, q); x.arcTo(a, b + h, a, b, q); x.arcTo(a, b, a + w, b, q); x.closePath(); };
  R.rrect = rrect;
  const S = {};                                           // the tiles, made when first asked for
  const TILES = {
    // bricks in running bond (white-based, so that the colour of a wall comes from the vertices)
    brick: () => R.tile(512, 3.2, 3, 2.6, (c, h, n, r) => { c.fillStyle = '#b7ada3'; c.fillRect(0, 0, n, n); h.fillStyle = '#303030'; h.fillRect(0, 0, n, n); const rows = 16, bh = n / rows, bw = n / 7; for (let j = 0; j < rows; j++) for (let i = -1; i < 8; i++) { const x = (i + (j % 2) * 0.5) * bw + 2.5, y = j * bh + 2.5, w = bw - 5, hh = bh - 5, f = 0.86 + r() * 0.2 - (r() < 0.12 ? 0.14 : 0), warm = r(); c.fillStyle = `rgb(${255 * f | 0},${(244 + warm * 8) * f | 0},${(232 + warm * 14) * f | 0})`; if (i === 7 || i === -1) { const g = G.rngOf(j * 31 + 7); const f2 = 0.86 + g() * 0.2; c.fillStyle = `rgb(${255 * f2 | 0},${248 * f2 | 0},${238 * f2 | 0})`; } rrect(c, x, y, w, hh, 4); c.fill(); h.fillStyle = `rgb(${190 + (r() * 40 | 0)},0,0)`; rrect(h, x, y, w, hh, 5); h.fill(); } speck(c, n, r, 160, '#6b5a4c', 0.03, 0.1, 1, 5); }),
    slate: () => R.tile(512, 3.2, 5, 2.4, (c, h, n, r) => { c.fillStyle = '#8a8f98'; c.fillRect(0, 0, n, n); h.fillStyle = '#101010'; h.fillRect(0, 0, n, n); const rows = 10, bh = n / rows, bw = n / 8; for (let j = 0; j < rows; j++) for (let i = -1; i < 9; i++) { const x = (i + (j % 2) * 0.5) * bw, y = j * bh, f = 0.78 + G.rngOf((((i + 8) % 8) * 17 + j * 131 + 1))() * 0.3; c.fillStyle = `rgb(${232 * f | 0},${238 * f | 0},${250 * f | 0})`; rrect(c, x + 1.5, y, bw - 3, bh - 2, 5); c.fill(); const g = h.createLinearGradient(0, y, 0, y + bh); g.addColorStop(0, '#5a5a5a'); g.addColorStop(0.92, '#e8e8e8'); g.addColorStop(1, '#303030'); h.fillStyle = g; rrect(h, x + 1.5, y, bw - 3, bh - 2, 5); h.fill(); } }),
    // setts, with water standing between them
    cobble: () => { const t = R.tile(512, 3.0, 9, 4.2, (c, h, n, r) => { c.fillStyle = '#4d4a4a'; c.fillRect(0, 0, n, n); h.fillStyle = '#181818'; h.fillRect(0, 0, n, n); const rows = 12, bh = n / rows; for (let j = 0; j < rows; j++) { const cols = 8, bw = n / cols, off = (j % 2) * 0.5; for (let i = 0; i <= cols; i++) { const g = G.rngOf((i % cols) * 97 + j * 13 + 5), f = 0.7 + g() * 0.34, x = (i - 1 + off) * bw + 3 + g() * 3, y = j * bh + 3 + g() * 2, w = bw - 7 - g() * 3, hh = bh - 6 - g() * 2; c.fillStyle = `rgb(${226 * f | 0},${220 * f | 0},${216 * f | 0})`; rrect(c, x, y, w, hh, 11); c.fill(); if (i === cols && off) { rrect(c, x - n + 0, y, w, hh, 11); } const q = h.createRadialGradient(x + w / 2, y + hh / 2, 2, x + w / 2, y + hh / 2, w * 0.62); q.addColorStop(0, '#f2f2f2'); q.addColorStop(0.7, '#c0c0c0'); q.addColorStop(1, '#4a4a4a'); h.fillStyle = q; rrect(h, x, y, w, hh, 11); h.fill(); } } speck(c, n, r, 120, '#221f22', 0.05, 0.14, 2, 9); });
      const rc = cv(256), x = rc.getContext('2d'), r = G.rngOf(4); x.fillStyle = '#009c00'; x.fillRect(0, 0, 256, 256); x.drawImage(t.h, 0, 0, 256, 256); x.globalCompositeOperation = 'source-over'; const im = x.getImageData(0, 0, 256, 256), d = im.data; for (let i = 0; i < d.length; i += 4) { const v = d[i] / 255; d[i] = 0; d[i + 1] = 255 * (0.16 + 0.5 * v); d[i + 2] = 0; } x.putImageData(im, 0, 0); for (let i = 0; i < 7; i++) { const px = r() * 256, py = r() * 256, s = 18 + r() * 34; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, s); g.addColorStop(0, 'rgba(0,26,0,.85)'); g.addColorStop(0.7, 'rgba(0,30,0,.6)'); g.addColorStop(1, 'rgba(0,40,0,0)'); x.fillStyle = g; x.fillRect(px + ox - s, py + oy - s, s * 2, s * 2); } } t.roughnessMap = tex(rc); return t; },
    slab: () => R.tile(512, 3.6, 12, 2.2, (c, h, n, r) => { c.fillStyle = '#8c8884'; c.fillRect(0, 0, n, n); h.fillStyle = '#202020'; h.fillRect(0, 0, n, n); const rows = 4, bh = n / rows; for (let j = 0; j < rows; j++) { const cols = 3, bw = n / cols; for (let i = -1; i <= cols; i++) { const g = G.rngOf(((i + cols) % cols) * 7 + j * 29 + 3), f = 0.84 + g() * 0.16, x = (i + (j % 2) * 0.5) * bw + 2, y = j * bh + 2; c.fillStyle = `rgb(${246 * f | 0},${242 * f | 0},${236 * f | 0})`; rrect(c, x, y, bw - 4, bh - 4, 5); c.fill(); h.fillStyle = `rgb(${200 + (g() * 30 | 0)},0,0)`; rrect(h, x, y, bw - 4, bh - 4, 6); h.fill(); } } speck(c, n, r, 220, '#4a4540', 0.03, 0.09, 1, 6); }),
    plank: () => R.tile(256, 1.6, 21, 2.2, (c, h, n, r) => { const k = 4, w = n / k; for (let i = 0; i < k; i++) { const f = 0.86 + r() * 0.16; c.fillStyle = `rgb(${250 * f | 0},${242 * f | 0},${230 * f | 0})`; c.fillRect(i * w, 0, w, n); h.fillStyle = '#c0c0c0'; h.fillRect(i * w + 1, 0, w - 2, n); for (let q = 0; q < 9; q++) { c.globalAlpha = 0.09 + r() * 0.12; c.strokeStyle = '#4a3420'; c.lineWidth = 0.8 + r() * 1.4; const x = i * w + 4 + r() * (w - 8), a = r() * 6; c.beginPath(); for (let y = 0; y <= n; y += 16) c.lineTo(x + Math.sin(y / n * 6.283 + a) * 2.4, y); c.stroke(); h.globalAlpha = 0.25; h.strokeStyle = '#505050'; h.stroke(); c.globalAlpha = 1; h.globalAlpha = 1; } c.fillStyle = 'rgba(30,18,10,.6)'; c.fillRect(i * w - 1, 0, 2, n); h.fillStyle = '#101010'; h.fillRect(i * w - 1.5, 0, 3, n); } }),
    plaster: () => R.tile(256, 4, 31, 0.8, (c, h, n, r) => { c.fillStyle = '#f4f1ec'; c.fillRect(0, 0, n, n); speck(c, n, r, 90, '#c9bfb2', 0.05, 0.16, 6, 26); speck(c, n, r, 60, '#ffffff', 0.05, 0.18, 6, 26); speck(h, n, r, 200, '#a0a0a0', 0.1, 0.4, 1, 6); }),
    // 2045: white panels with hairline joints
    panel: () => R.tile(512, 4, 41, 1.6, (c, h, n, r) => { c.fillStyle = '#f2f5f8'; c.fillRect(0, 0, n, n); h.fillStyle = '#c0c0c0'; h.fillRect(0, 0, n, n); const line = (x, a, b, w, q) => { x.fillRect(a, b, w, q); }; c.fillStyle = 'rgba(70,90,110,.5)'; h.fillStyle = '#202020'; for (const x of [c, h]) { line(x, 0, 0, n, 3); line(x, 0, 0, 3, n); line(x, 0, n / 2, n, 2); line(x, n / 2, 0, 2, n / 2); line(x, n / 4, n / 2, 2, n / 2); } speck(c, n, r, 60, '#b8c6d2', 0.05, 0.14, 8, 40); }),
    floor35: () => { const t = R.tile(512, 6, 43, 1.4, (c, h, n, r) => { c.fillStyle = '#c4ccd6'; c.fillRect(0, 0, n, n); h.fillStyle = '#b0b0b0'; h.fillRect(0, 0, n, n); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const f = 0.88 + r() * 0.14; c.fillStyle = `rgb(${236 * f | 0},${244 * f | 0},${252 * f | 0})`; c.fillRect(i * n / 4 + 1.5, j * n / 4 + 1.5, n / 4 - 3, n / 4 - 3); h.fillStyle = '#d8d8d8'; h.fillRect(i * n / 4 + 2, j * n / 4 + 2, n / 4 - 4, n / 4 - 4); } }); return t; },
    iron: () => R.tile(256, 2, 51, 1, (c, h, n, r) => { c.fillStyle = '#e8e8ea'; c.fillRect(0, 0, n, n); speck(c, n, r, 130, '#8a7a70', 0.05, 0.2, 2, 12); speck(h, n, r, 200, '#606060', 0.1, 0.4, 1, 5); }),
  };
  R.surface = name => S[name] || (S[name] = TILES[name]());
  // a surface with its tile: R.skin('brick', { roughness... }); userData.uv scales the metres of the geometry to the tile
  R.skin = function (name, o) { const t = R.surface(name), m = R.mat(Object.assign({ map: t.map, }, o)); m.userData.uv = t.uv; return m; };


  R.dawn = { value: 0.24 };                                // how far the dawn has risen in the eyes of those who are awake (0 night … 1 day)
  R.paint = function (o) {
    const kid = o.kid, m = new T.MeshToonMaterial({ map: o.map }); m.defines = Object.assign(m.defines || {}, { GFOG: 1 }, o.face ? { FACE: 1 } : {}); const u = m.userData; u.hit = { value: new T.Vector4(1, 1, 1, 0) }; u.cell = { value: new T.Vector2(0, 0) }; u.dawn = kid && kid.dawn ? R.dawn : { value: 0 }; u.free = { value: 0 }; PAINT.noise.value = PAINT.noise.value || held(PAINT.make());
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uFogG: U.uFogG, uGlowD: U.uGlowD, uGlowC: U.uGlowC, uRim: U.uRimF, uHit: u.hit, uNoise: PAINT.noise, uInk: { value: o.ink }, uInkC: PAINT.ink, uCell: u.cell, uDawn: u.dawn, uFree: u.free, uFace: { value: o.face || null }, uBox: { value: new T.Vector4(...(o.box || [0, 0, 1]).slice(0, 3), (o.box && o.box[3]) || 2) }, uIris: { value: C(o.iris || '#4a6a8a') }, uMouth: { value: C(o.mouth || '#7a2030') }, uIris2: { value: C(kid ? kid.iris2 : o.iris || '#4a6a8a') }, uMouth2: { value: C(kid ? kid.mouth2 : o.mouth || '#7a2030') }, uPenF: { value: C(kid ? kid.pen : '#1b1424') }, uKid: { value: kid ? new T.Vector4(kid.split, kid.ey, kid.ry, 1) : new T.Vector4(-0.16, 0, 1, 0) }, uLamp: { value: (() => { const l = o.lamp, c = C(l ? l[0] : '#ffffff'); return new T.Vector4(c.r, c.g, c.b, l ? l[1] : 0); })() } }); SUNU(sh);
      // (rest: where the point is when the figure stands straight; brush marks stay on the cloth when it moves)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; attribute vec2 fuv; attribute vec2 surf; varying vec2 vFuv; varying vec3 vBind; varying vec2 vSurf; ' + PAINT.sunV).replace('#include <begin_vertex>', '#include <begin_vertex>\nvFuv = fuv; vBind = rest; vSurf = surf;').replace('#include <project_vertex>', '#include <project_vertex>\nvSun = sunAt((modelMatrix * vec4(transformed, 1.0)).xyz, inverseTransformDirection(transformedNormal, viewMatrix));');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim, uInkC, uIris, uMouth, uIris2, uMouth2, uPenF; uniform vec4 uHit, uKid, uLamp, uBox; uniform vec2 uCell; uniform float uDawn, uFree; uniform sampler2D uInk, uFace; varying vec2 vFuv; varying vec3 vBind; varying vec2 vSurf; float gInk = 0.0, gSpark = 0.0, gDraw = 0.0;\n' + PAINT.pars + PAINT.sunF)
        .replace('#include <lights_toon_pars_fragment>', PAINT.toon).replace('#include <lights_fragment_begin>', PAINT.lights).replace('#include <gradientmap_pars_fragment>', '')
        .replace('#include <map_fragment>', `#include <map_fragment>
          gBrush = (texture2D(uNoise, vec2(vBind.x + vBind.z * 0.7, vBind.y) * 1.7).r - 0.5) * 0.34;
          { float a = texture2D(uInk, vMapUv).g, w = max(0.02, fwidth(a) * 0.8); gInk = smoothstep(0.5 - w, 0.5 + w, a); }
          #ifdef FACE
          // (the drawing: red = line, green = white, blue = colour; in the soft faces also blue with green = its light part, red with green = a spark in the eye)
          { gFace = uKid.w * step(-2.0, vFuv.x) * step(vFuv.y, 2.0); gBrush *= 1.0 - 0.72 * gFace; vec2 f = (vFuv - uBox.xy) / uBox.z; float on = step(0.0, f.x) * step(0.0, f.y) * step(f.x, 1.0) * step(f.y, 1.0); f = clamp(f, 0.012, 0.988); vec3 q = texture2D(uFace, vec2((f.x + uCell.x) * 0.25, 1.0 - (1.0 - f.y + uCell.y) / uBox.w)).rgb, w = max(vec3(0.03), fwidth(q) * 0.8), c = vec3(0.5 - uKid.w * min(0.16, w.r * 0.30), 0.5, 0.5); q = smoothstep(c - w, c + w, q) * on; gDraw = max(q.r, q.b);
            float up = step(uKid.x, vFuv.y), lamp = step(0.01, uLamp.a), h = smoothstep(uKid.y - uKid.z * 0.6, uKid.y + uKid.z, vFuv.y) * up * uKid.w * (1.0 - lamp); gSpark = max(smoothstep(0.30, mix(0.75, 0.60, lamp), q.r * q.g) * max(uKid.w, lamp), smoothstep(0.30, 0.50, q.r * max(q.g, q.b)) * lamp * uFree);
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.93, 0.90, 0.84), vec3(1.0, 0.98, 0.96) * (1.0 - 0.20 * h), uKid.w), q.g); float hz = uKid.y - uKid.z + 2.0 * uKid.z * (uDawn + 0.16 * step(abs(uCell.x - 2.0) + uCell.y, 0.5)) + 0.0030 * sin(vFuv.x * 74.0 + 1.0) + 0.0016 * sin(vFuv.x * 173.0), wz = fwidth(vFuv.y) * 0.7 + 0.0004, sky = up * step(0.001, uDawn) * (1.0 - smoothstep(hz - wz, hz + wz, vFuv.y));      // (the eyes of the awake: a night sky above, the dawn below; it rises with the story)
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(mix(uMouth, uIris * (1.0 + (0.20 - 0.45 * h) * uKid.w * up * (1.0 - lamp)), up), mix(uMouth2, uIris2, up), mix(q.g, sky, up * step(0.001, uDawn))) + up * uKid.w * q.g * (vec3(1.0, 0.84, 0.62) - uIris2) * 0.62, q.b); gInk = max(gInk * (1.0 - max(q.g, q.b)), q.r * (1.0 - lamp * smoothstep(0.55, 0.95, q.b)) - gSpark); }
          #endif`)
        .replace('#include <opaque_fragment>', `{ vec3 vd = normalize(vViewPosition); float nv = saturate(dot(normal, vd)), rf = smoothstep(0.62, 0.72, 1.0 - nv + gBrush * 0.6) * saturate(normal.y * 0.7 + 0.45); outgoingLight += uRim * (0.25 + diffuseColor.rgb) * rf * 0.9;
          #if NUM_DIR_LIGHTS > 0
          if (vSurf.x > 0.01) { vec3 hv = normalize(vd + directionalLights[0].direction); float sp = pow(saturate(dot(normal, hv)), 26.0); outgoingLight += directionalLights[0].color * vSurf.x * 0.42 * smoothstep(0.36, 0.44, sp + gBrush * 0.5) * (0.35 + 0.65 * gLit); }
          #endif
          outgoingLight += diffuseColor.rgb * vSurf.y * 2.2 * (1.0 - gDraw);
          // (a child's skin keeps most of its own warmth, whatever the colour of the light)
          { vec3 lw = vec3(0.2126, 0.7152, 0.0722); outgoingLight = mix(outgoingLight, diffuseColor.rgb * vec3(1.26, 1.14, 1.05) * dot(outgoingLight, lw) / max(0.02, dot(diffuseColor.rgb, lw)), 0.78 * gFace); }
          outgoingLight = mix(outgoingLight, mix(uInkC, uPenF, gFace) * (0.35 + 0.5 * dot(outgoingLight, vec3(0.33))), gInk); outgoingLight = mix(outgoingLight, mix(max(outgoingLight * 1.3, vec3(0.5)), mix(uLamp.rgb, vec3(1.0, 0.515, 0.06), uFree) * (uLamp.a + 0.35 * dot(outgoingLight, vec3(0.33))), step(0.01, uLamp.a)), gSpark); outgoingLight = mix(outgoingLight, uHit.rgb, uHit.a); }\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'paint' + (o.face ? 'f' : ''); return m;
  };
  // the pen round a figure: its own shape, a little larger, seen from inside. Thicker below and where the hand leans
  const HULL = `vec3 pn = normalize(normalMatrix * normal); vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); float far = max(0.4, -mvPosition.z);
        float wob = 0.78 + 0.34 * sin(rest.x * 31.0 + rest.y * 23.0) * sin(rest.z * 29.0 + rest.y * 17.0) - 0.22 * pn.y; mvPosition.xyz += pn * uK * wob * min(0.0095, 0.0011 + 0.00205 * far * projectionMatrix[1][1] * 0.42) ; gl_Position = projectionMatrix * mvPosition;`;
  // how far away things are, written as a colour (for the pen lines of the last pass): one over the distance, in four bytes
  R.deepMat = (side, hull) => new T.ShaderMaterial({ side, uniforms: hull ? { uK: { value: hull } } : {}, vertexShader: hull ? 'uniform float uK; attribute vec3 rest; void main(){ ' + HULL + ' }' : 'void main(){ vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n gl_Position = projectionMatrix * modelViewMatrix * p; }', fragmentShader: '#include <packing>\nvoid main(){ gl_FragColor = packDepthToRGBA(' + R.NEAR.toFixed(3) + ' * gl_FragCoord.w); }' });
  R.penline = function (k, hit) {
    const m = new T.MeshBasicMaterial({ color: PAINT.ink.value, side: T.BackSide }); m.defines = { GFOG: 1 };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uFogG: U.uFogG, uGlowD: U.uGlowD, uGlowC: U.uGlowC, uK: { value: k }, uHit: hit || { value: new T.Vector4() } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uK; attribute vec3 rest;').replace('#include <project_vertex>', HULL);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uHit;').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight * 0.35, uHit.rgb, uHit.a * 0.6);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'pen'; m.userData.deep = R.deepMat(T.BackSide, k); return m;
  };

  // ---------------------------------------------------------------- sky
  // sky({ top, mid, low, sunDir, sun, sunK, cloud, cloudCol, stars }) -> a dome that follows the camera
  R.sky = function (o) {
    const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: C(o.top) }, b: { value: C(o.mid) }, c: { value: C(o.low) }, sd: { value: new T.Vector3(...(o.sunDir || [0, 0.2, -1])).normalize() }, sc: { value: C(o.sun || '#ffffff') }, sk: { value: o.sunK === undefined ? 1 : o.sunK }, cl: { value: o.cloud || 0 }, cc: { value: C(o.cloudCol || '#ffffff') }, cs: { value: C(o.cloudShade || o.mid) }, st: { value: o.stars || 0 }, disc: { value: o.disc || 0 }, uTime: U.uTime },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 a,b,c,sd,sc,cc,cs; uniform float sk,cl,st,disc,uTime;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float s = 0.0, k = 0.5; for (int i = 0; i < 4; i++) { s += k * n(p); p = p * 2.03 + 11.7; k *= 0.5; } return s; }
        void main(){ vec3 v = normalize(d); float y = max(v.y, 0.0); vec3 col = mix(c, b, smoothstep(0.0, 0.22, y)); col = mix(col, a, smoothstep(0.16, 0.75, y));
          float g = max(0.0, dot(v, sd)); col += sc * sk * (0.10 * g * g + 0.35 * pow(g, 14.0) + 0.8 * pow(g, 160.0)); col += sc * disc * smoothstep(0.99955, 0.9997, g) * 3.0;
          if (st > 0.0 && v.y > 0.02) { vec2 q = v.xz / (v.y + 0.35) * 60.0; vec2 i = floor(q); float r = h(i); vec2 f = fract(q) - 0.5 - (vec2(h(i + 3.1), h(i + 7.7)) - 0.5) * 0.7; col += st * step(0.93, r) * smoothstep(0.09, 0.0, length(f)) * (0.4 + 0.6 * h(i + 1.3)) * smoothstep(0.02, 0.35, v.y); }
          if (cl > 0.0 && v.y > 0.0) { vec2 q = v.xz / (v.y + 0.16); float k = fbm(q * 0.9 + vec2(uTime * 0.006, 0.0)), k2 = fbm(q * 0.9 + sd.xz * 0.22 + vec2(uTime * 0.006, 0.0)); float w = smoothstep(0.62 - cl * 0.42, 0.98 - cl * 0.36, k) * smoothstep(0.0, 0.16, v.y); vec3 lit = mix(cs, cc + sc * 0.5 * pow(g, 3.0), clamp(0.5 + (k - k2) * 3.4, 0.0, 1.0)); col = mix(col, lit, w * 0.92); }
          gl_FragColor = vec4(col, 1.0);
          #ifdef TONE_MAPPING
          gl_FragColor.rgb = plainLook(gl_FragColor.rgb);
          #endif
        }` });
    const s = new T.Mesh(new T.SphereGeometry(10, 40, 24), m); s.frustumCulled = false; s.renderOrder = -10; s.name = 'sky'; return s;
  };
  // ---------------------------------------------------------------- the light of a place: a key light, light from the sky and the ground,
  // and the lamps — many are drawn, but only the nearest few truly light what is around them
  R.lights = function (scene, o) {
    const L = { lamps: [], pool: [] };
    L.hemi = new T.HemisphereLight(C(o.sky || '#bcd4ff'), C(o.ground || '#5a4a40'), o.hemi === undefined ? 0.7 : o.hemi); scene.add(L.hemi);
    const k = L.key = new T.DirectionalLight(C(o.key || '#fff0d8'), o.keyK === undefined ? 2 : o.keyK); L.shade = o.shadowK === undefined ? 1 : o.shadowK; scene.userData.L = L;
    L.dir = new T.Vector3(...(o.keyDir || [0.5, 1, 0.6])).normalize(); k.position.copy(L.dir); scene.add(k, k.target);
    { const f = L.fill = new T.DirectionalLight(C(o.fill || '#ffffff'), o.fill ? o.fillK || 0.5 : 0), at0 = new T.Vector3(...(o.fillDir || [-0.6, 0.4, -0.8])).normalize(), c0 = f.color.clone(), k0 = f.intensity, at1 = new T.Vector3(), c1 = C(o.faceCol || '#ffe4c8'); f.position.copy(at0); scene.add(f); let kf = 0;
      // a soft light from beside the camera when a face fills the picture
      L.face = (of, cam, to, dt) => { kf += ((of ? 1 : 0) - kf) * (1 - Math.exp(-14 * dt)); if (kf < 0.002) { f.position.copy(at0); f.color.copy(c0); f.intensity = k0; return; } at1.copy(cam).sub(to).normalize(); at1.y += 0.3; at1.x += at1.z * 0.35; at1.z -= at1.x * 0.35; f.position.copy(at0).lerp(at1.normalize(), kf).normalize(); f.color.copy(c0).lerp(c1, kf * 0.85); f.intensity = k0 + ((o.face === undefined ? 0.9 : o.face) - k0) * kf; }; }
    for (let i = 0; i < (o.pool === undefined ? 4 : o.pool); i++) { const p = new T.PointLight('#ffb060', 0, 14, 1.6); p.position.set(0, -50, 0); scene.add(p); L.pool.push({ p, lamp: null, k: 0 }); }
    L.lamp = (x, y, z, col, k2, dist, fl) => { const q = { x, y, z, col: C(col), k: k2, dist: dist || 12, fl: fl || 0, ph: Math.random() * 9 }; L.lamps.push(q); return q; };
    L.update = function (at, dt) {
      const near = L.lamps.filter(q => !q.off).map(q => [Math.hypot(q.x - at.x, q.z - at.z, (q.y - at.y) * 0.5), q]).sort((m, n) => m[0] - n[0]).slice(0, L.pool.length), want = new Set(near.map(n => n[1]));
      for (const l of L.pool) if (l.lamp && !want.has(l.lamp)) { l.k = Math.max(0, l.k - dt * 3); if (l.k <= 0) l.lamp = null; } else if (l.lamp) l.k = Math.min(1, l.k + dt * 3);
      const held = new Set(L.pool.map(l => l.lamp)); for (const [, q] of near) if (!held.has(q)) { const l = L.pool.find(z => !z.lamp); if (l) { l.lamp = q; l.k = 0.001; held.add(q); } }
      for (const l of L.pool) { const q = l.lamp; if (!q) { l.p.intensity = 0; continue; } l.p.position.set(q.x, q.y, q.z); l.p.color.copy(q.col); l.p.distance = q.dist; const f = q.fl ? 1 - q.fl * (0.5 + 0.5 * Math.sin(G.time * 11 + q.ph) * Math.sin(G.time * 7.3 + q.ph * 2)) : 1; l.p.intensity = q.k * l.k * f; }
    };
    return L;
  };

  // ---------------------------------------------------------------- soft light painted on the air and the ground: halos, pools, shafts, dust, smoke
  const soft = (() => { let t = null; return () => { if (t) return t; const c = cv(128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.48)'); g.addColorStop(0.55, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (t = held(tex(c, false, false))); }; })();
  const puffT = (() => { let t = null; return () => { if (t) return t; const c = cv(128), x = c.getContext('2d'), r = G.rngOf(8); for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = r() * 30, s = 14 + r() * 20, px = 64 + Math.cos(a) * d, py = 64 + Math.sin(a) * d, g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } return (t = held(tex(c, false, false))); }; })();
  R.softTex = soft; R.puffTex = puffT;
  // points that always face the camera, all in one draw: { n, col, size, tex, blend } ; set(i, x, y, z, size, r, g, b, a)     (low: they lie on the ground, and thin out towards it: no straight edge where it cuts them)
  R.points = function (n, o) {
    const g = new T.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 4), s = new Float32Array(n); for (let i = 0; i < n; i++) p[i * 3 + 1] = -99;
    g.setAttribute('position', new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('col', new T.BufferAttribute(c, 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('size', new T.BufferAttribute(s, 1).setUsage(T.DynamicDrawUsage));
    const add = o.add !== false, m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { t: { value: o.tex || soft() }, sc: { value: 1 }, fk: { value: o.fog || 0.03 } }, vertexShader: 'attribute vec4 col; attribute float size; varying vec4 vc; ' + (o.low ? 'varying vec2 vy; ' : '') + 'uniform float sc, fk; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = size * sc / max(0.2, -mv.z); vc = col; vc.a *= exp(-fk * max(0.0, -mv.z - 4.0)) * smoothstep(0.3, 1.2, -mv.z);' + (o.low ? ' vy = vec2(position.y, size);' : '') + ' }', fragmentShader: 'varying vec4 vc; ' + (o.low ? 'varying vec2 vy; ' : '') + 'uniform sampler2D t; void main(){ float a = texture2D(t, gl_PointCoord).a * vc.a;' + (o.low ? ' a *= smoothstep(0.0, 1.3, vy.x + (0.5 - gl_PointCoord.y) * vy.y);' : '') + ' if (a < 0.003) discard; gl_FragColor = vec4(vc.rgb' + (add ? ' * a, a' : ', a') + ');\n#ifdef TONE_MAPPING\n gl_FragColor.rgb = plainLook(gl_FragColor.rgb);\n#endif\n }' }); if (add) m.defines.LIGHTEN = 1;
    const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = o.order || 5;
    pts.onBeforeRender = () => { m.uniforms.sc.value = R.h * R.pr / (2 * Math.tan(R.camera.fov * Math.PI / 360)); };
    pts.put = (i, x, y, z, size, r, gg, b, a) => { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; s[i] = size; c[i * 4] = r; c[i * 4 + 1] = gg; c[i * 4 + 2] = b; c[i * 4 + 3] = a; };
    pts.flush = () => { g.attributes.position.needsUpdate = g.attributes.col.needsUpdate = g.attributes.size.needsUpdate = true; };
    pts.n = n; return pts;
  };
  // pools of light on the ground (one draw): pools([[x, z, radius, colour, strength], ...], y)
  R.pools = function (list, y) {
    const g = new T.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); const m = R.lighten(new T.MeshBasicMaterial({ map: soft(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), im = new T.InstancedMesh(g, m, list.length), q = new T.Matrix4();
    list.forEach(([x, z, r, col, k, sx], i) => { q.makeScale(r * (sx || 1), 1, r); q.setPosition(x, y, z); im.setMatrixAt(i, q); im.setColorAt(i, C(col).multiplyScalar(k)); }); im.renderOrder = 2; return im;
  };
  // a surface and the pictures only it uses
  R.free = function (m) { const off = t => { if (t && t.isTexture && !t.userData.keep) t.dispose(); }; for (const k in m) off(m[k]); if (m.uniforms) for (const k in m.uniforms) off(m.uniforms[k] && m.uniforms[k].value); m.dispose(); };
  R.disposeScene = function (sc) { sc.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); const ms = o.material ? [].concat(o.material) : []; for (const m of ms) if (!m.userData.keep) R.free(m); if (o.isInstancedMesh && !o.userData.lay) o.dispose(); }); if (sc.userData.sun) { sc.userData.sun.tex.dispose(); sc.userData.sun = null; } };
})(globalThis.G = globalThis.G || {});
