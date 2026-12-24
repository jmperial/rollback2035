/* The cast: which sculpted figure plays whom, how tall, and how each holds themselves. */
(function (G) {
  'use strict';
  const C = G.Cast = G.Cast || {}, add = (id, o) => { C[id] = Object.assign({ id, model: id }, o); };
  const v = new THREE.Vector3(), after = (fig, fn) => { const up = Object.getPrototypeOf(fig).update; fig.update = function (dt, snap) { up.call(this, dt, snap); fn(this, dt); }; fig.update(0, true); };
  // the referee: stooped, a hand on the stick; the stick follows the hand and stands on the ground
  add('kinton', { busy: 'R', pose: { any: { armR: [0.02, 0, -0.36], foreR: [-0.62, 0, 0], handR: [-0.62, 0, 0], head: [0.06, 0, 0.03], armL: [0, 0, -0.02], chest: [0.05, 0, 0], legL: [-0.05, 0, 0.05], legR: [0.06, 0, -0.03] } },
    after(fig) { const c = fig.bones.cane; after(fig, f => { v.set(0.03, -0.085, 0.0); f.bones.handR.updateWorldMatrix(true, false); f.bones.handR.localToWorld(v); f.inner.worldToLocal(v); const r = f.bones.root; c.position.set(v.x - r.position.x, Math.min(v.y + 0.01, 1.1) - r.position.y, v.z - r.position.z); c.rotation.set(Math.max(0, v.y - 0.86) * 0.5, 0, 0); }); } });
  // the hero stands a little sleepy, weight on one leg
  for (const n of [0, 1]) add('hero' + n, { pose: { any: { hips: [0, 0.05, 0.03], chest: [0, 0, -0.03], head: [0, 0.04, -0.03], legL: [-0.04, 0, 0.06], legR: [0.03, 0, -0.09] } } });
  add('son', { pose: { any: { armL: [-0.55, 0.1, 0.42], foreL: [-0.75, 0, 0.35], armR: [-0.55, -0.1, -0.42], foreR: [-0.75, 0, -0.35], chest: [-0.08, 0, 0], legL: [0, 0.3, 0.05], legR: [0, -0.3, -0.05] } } });
  add('mack', { pose: { any: { armL: [0.05, 0, 0.18], armR: [0.05, 0, -0.18], foreL: [-0.3, 0, 0.1], foreR: [-0.3, 0, -0.1], chest: [-0.07, 0.06, 0], head: [0.06, -0.08, 0.05], legL: [-0.04, 0.12, 0.15], legR: [0.02, -0.12, -0.15], footL: [0, 0, -0.15], footR: [0, 0, 0.15], root: [0, 0, 0] } } });
  add('fry', { pose: { any: { armR: [-0.12, 0, -0.1], foreR: [-0.3, 0, 0], armL: [-0.35, 0, 0.3], foreL: [-1.2, 0, 0.5], hips: [0, 0.1, 0.05], chest: [0, -0.1, -0.06], head: [0, 0.08, 0.05], legL: [-0.1, 0.1, 0.06], shinL: [0.1, 0, 0], legR: [0.03, 0, -0.11], footR: [0, 0, 0.06] } } });
  add('purin', { pose: { any: { armR: [0.15, 0, -0.42], foreR: [-1.3, 0, -0.75], armL: [0.1, 0, 0.18], foreL: [-0.6, 0, 0.1], hips: [0.02, -0.1, 0], chest: [0, 0.14, 0], head: [0, -0.1, -0.06], legL: [-0.3, 0.05, 0.05], shinL: [0.22, 0, 0], footL: [0.08, 0, 0], legR: [0.16, 0, -0.06], shinR: [0.1, 0, 0] } } });
  add('burger', { pose: { any: { armL: [0, 0, 0.03], armR: [0, 0, -0.03], foreL: [0.1, 0, 0], foreR: [0.1, 0, 0], head: [0.02, 0, 0] } } });
  add('sherbet', { pose: { any: { armR: [-0.5, 0, -0.12], foreR: [0.1, 0, 0], armL: [0, 0, 0.14], foreL: [-0.4, 0, 0.1], head: [0.02, 0, 0.06], chest: [0, 0, -0.03] } } });
  add('saltman', { pose: { any: { armL: [0, 0, 0.12], armR: [0, 0, -0.12], foreL: [-0.6, 0, 0.35], foreR: [-0.6, 0, -0.35], head: [-0.03, 0, -0.05], legL: [0, -0.32, 0.03], legR: [0, 0.32, -0.03] } } });
  add('almond', { pose: { any: { armL: [-0.35, 0.2, -0.05], foreL: [-1.15, 0, -0.55], armR: [-0.4, 0, -0.1], foreR: [-1.7, 0, 0], head: [0.04, 0, 0.07] } } });
  // London, 1843
  add('ned', { pose: { any: { armR: [-2.5, 0, -0.42], foreR: [-0.35, 0, 0], armL: [-0.35, 0, 0.32], foreL: [-1.1, 0, -0.5], chest: [-0.08, 0.08, 0.03], head: [-0.08, 0, -0.06], legL: [-0.12, 0.1, 0.08], legR: [0.08, 0, -0.1] }, walk: { armR: [0, 0, -0.1] } } });
  add('tom', { pose: { any: { armR: [-0.55, 0, -0.35], foreR: [-0.95, 0, 0], armL: [0.1, 0, 0.12], foreL: [-0.4, 0, 0], hips: [0, 0, 0.05], chest: [0, 0, -0.07], head: [0, 0, 0.09], legL: [-0.1, 0.2, 0.04], legR: [0, 0, -0.1] } } });
  add('rosie', { pose: { any: { armL: [-0.3, 0, 0.18], foreL: [-1.05, 0, 0], handL: [1.2, 0, 0], armR: [-0.45, 0, 0.1], foreR: [-1.0, 0, 0.35], head: [-0.04, 0, 0.07] } } });
  add('piewife', { pose: { any: { armL: [-0.55, 0, 0.12], foreL: [-1.05, 0, -0.08], armR: [-0.55, 0, -0.12], foreR: [-1.05, 0, 0.08], chest: [-0.07, 0, 0], head: [0.04, 0, 0.03] } } });
  add('bobby', { pose: { any: { armR: [0.35, 0, -0.1], foreR: [-0.7, 0, 0.5], armL: [0.35, 0, 0.1], foreL: [-0.7, 0, -0.5], chest: [-0.09, 0, 0], head: [0.03, 0, 0], legL: [0, 0.2, 0.08], legR: [0, -0.2, -0.08] } } });
  add('gent', { pose: { any: { armR: [-0.35, 0, -0.12], foreR: [-0.25, 0, 0], handR: [0.8, 0, 0], armL: [0.2, 0, 0.1], foreL: [-1.3, 0, -0.5], chest: [-0.08, 0, 0], head: [-0.1, 0, 0.03], legL: [-0.06, 0.15, 0.05], legR: [0.04, -0.15, -0.05] } } });
  add('dame', { pose: { any: { armL: [-0.45, 0, 0.12], foreL: [-1.15, 0, -0.6], armR: [-0.45, 0, -0.12], foreR: [-1.15, 0, 0.6], head: [-0.02, 0, 0.04] } } });
  add('grinder', { pose: { any: { chest: [0.06, 0, 0], armL: [-0.15, 0, 0.1], foreL: [-0.5, 0, 0], head: [-0.1, 0, 0] } } });
  add('clerk', { pose: { any: { armL: [-0.1, 0, -0.02], foreL: [-1.3, 0, -0.35], armR: [-0.7, 0, -0.1], foreR: [-0.9, 0, 0], chest: [0.12, 0.1, 0], head: [-0.06, 0, 0] } } });
  add('maid', { pose: { any: { armL: [-0.06, 0, 0.46], foreL: [0.05, 0, 0], armR: [0, 0, -0.42], foreR: [-0.3, 0, 0], chest: [0, 0, 0.09], hips: [0, 0, 0.03], head: [0, 0, 0.06] } } });
  add('babbage', { pose: { any: { chest: [0.09, 0, 0], head: [-0.03, 0, 0.03], legL: [-0.05, 0.12, 0.06], legR: [0.04, -0.12, -0.06] } } });
  add('ada', { pose: { any: { armL: [-0.42, 0, 0.08], foreL: [-1.0, 0, -0.62], armR: [-0.42, 0, -0.08], foreR: [-1.0, 0, 0.62], head: [-0.02, 0, 0.03] } } });
  add('mio', { pose: { any: { head: [0, 0, 0.05] } } });
  // Manchester, 1950. By that name each is an avatar: a straight back, arms down, a hollow square in the eye, all of them alike.
  // r_...: the person it was made from; they lean, fidget and hide their hands, and the square in their eye is whole and warm. u_...: the avatar under an umbrella
  const real = (id, pose, o) => add('r_' + id, Object.assign({ model: id, pose: { any: pose }, after(fig) { fig.free(1); } }, o));
  for (const id of ['doris', 'reg', 'edna', 'colin', 'stan', 'pc', 'alan']) { add(id, { pose: { any: { armL: [0, 0, 0.02], armR: [0, 0, -0.02] } } }); add('u_' + id, { model: id, busy: 'R', pose: { any: { armR: [-0.55, 0, -0.10], foreR: [-1.42, 0, 0.10] }, walk: { armR: [-0.55, 0, -0.10], foreR: [-1.42, 0, 0.10] } } }); }
  real('alan', { armR: [-0.42, 0, -0.10], foreR: [-1.32, 0, 0.62], armL: [0.12, 0, 0.20], foreL: [-0.55, 0, -0.10], hips: [0, 0.06, 0.04], chest: [0.05, 0, -0.05], head: [0.03, 0.05, 0.07], legL: [-0.10, 0.12, 0.05], legR: [0.05, 0, -0.09] });
  real('doris', { armL: [-0.42, 0, 0.08], foreL: [-1.0, 0, -0.62], armR: [-0.42, 0, -0.08], foreR: [-1.0, 0, 0.62], chest: [0.03, 0, 0.03], head: [0.02, 0, 0.07] });
  real('reg', { armR: [-0.40, 0, -0.08], foreR: [-1.36, 0, 0.78], armL: [0.10, 0, 0.14], foreL: [-0.35, 0, 0], hips: [0, 0, 0.05], chest: [0, 0.06, -0.06], head: [0, 0, 0.06], legL: [-0.06, 0.12, 0.06], legR: [0.03, 0, -0.09] });
  real('edna', { armL: [-0.30, 0, 0.04], foreL: [-0.55, 0, -0.35], armR: [-0.50, 0, -0.06], foreR: [-1.35, 0, 0.55], chest: [0.08, 0, 0], head: [0.08, 0, 0.07], legL: [0, -0.12, 0.02], legR: [0, 0.12, -0.02] });
  real('colin', { armL: [-0.40, 0, 0.22], foreL: [-1.95, 0, -0.45], armR: [-0.40, 0, -0.22], foreR: [-1.95, 0, 0.45], chest: [-0.05, 0, 0.04], head: [-0.05, 0, 0.08], legL: [-0.08, 0.15, 0.06], legR: [0.05, 0, -0.1] });
  real('stan', { armL: [0.10, 0, 0.10], foreL: [-0.4, 0, 0], armR: [-0.35, 0, -0.1], foreR: [-1.5, 0, 0.4], chest: [0.07, 0, 0], head: [0.05, 0, -0.06] }); real('pc', { armL: [0.05, 0, 0.10], armR: [0.05, 0, -0.10], chest: [-0.07, 0, 0.03], head: [0.04, 0, -0.05], legL: [0, 0.2, 0.08], legR: [0, -0.2, -0.08] });
  // the hands of the clock are a moustache: up when glad, down when sad
  const HANDS = { smile: 0.26, happy: 0.3, awe: 0.34, talk: 0.08, surprise: 0.04, dot: -0.1, angry: -0.2, pout: -0.16, sad: -0.42, hurt: -0.36, blink: 0 };
  add('pico', { after(fig) { const b = fig.bones, up = Object.getPrototypeOf(fig).update; let a = 0; fig.update = function (dt, snap) { up.call(this, dt, snap); const t = this.t, w = (HANDS[this.expr] || 0) + (this.talking ? Math.sin(t * 15) * 0.12 : 0) + Math.sin(t * 1.3) * 0.03; a += (w - a) * (snap ? 1 : 1 - Math.exp(-12 * (dt || 0))); b.big.rotation.z = Math.PI / 2 - a; b.small.rotation.z = -Math.PI / 2 + a; const r = this.ring ? Math.sin(t * 60) * 0.3 * this.ring : 0; b.hammer.rotation.z = r; b.bellL.rotation.z = -r * 0.25; b.bellR.rotation.z = -r * 0.25; b.key.rotation.z = -t * 0.8; b.footL.rotation.z = 0.12 + Math.sin(t * 2.2) * 0.1; b.footR.rotation.z = -0.12 - Math.sin(t * 2.2 + 0.6) * 0.1; }; } });
})(globalThis.G = globalThis.G || {});
