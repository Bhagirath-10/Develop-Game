// The body of a ridden elephant (elephant.js): the model's own clips, blended by the strides (elephant_rules.js gaitMix)
// so that a foot on the ground stays where it is at every speed, and over them a few small turns of the bones that the
// clips do not have: the neck leads a turn, a foot on the ground goes sideways in it, the ears open when he is alarmed,
// he holds up a bent foreleg for the man who climbs on, he shakes his head when he will not go.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { gaitMix, sideStep, FEET } from './elephant_rules.js';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const _ax = new THREE.Vector3(), _p = new THREE.Quaternion(), _q = new THREE.Quaternion(), _w = new THREE.Quaternion();
const clamp = THREE.MathUtils.clamp, bone = (n) => n.replace(/\./g, '');          // (three.js drops the dots of bone names)
const UPPER = /^(neck1|neck2|head|jaw|trunk\d|ear[LR]|ear_tip[LR])\./;
const HIP = 1.75;                                                                  // from the ground to where a leg swings
const near = (a, b, k) => a + (b - a) * Math.min(1, k);

export class Beast {
  constructor(src, shadows) {
    const o = this.o = cloneSkinned(src.g.scene); this.bones = {};
    o.traverse((c) => {
      if (c.isMesh) { if (/_LOD1/.test(c.name) || (c.parent && /_LOD1/.test(c.parent.name))) c.visible = false; c.castShadow = !!shadows; c.receiveShadow = true; c.frustumCulled = false; }
      if (c.isBone) this.bones[c.name] = c;
    });
    o.name = 'elephant'; o.rotation.order = 'YXZ';
    this.mixer = new THREE.AnimationMixer(o); this.acts = {}; this.T = {};
    const add = (n, clip) => { const a = this.acts[n] = this.mixer.clipAction(clip); this.T[n] = clip.duration; a.play(); a.setEffectiveWeight(0); return a; };
    for (const n of ['idle', 'graze', 'walk', 'trot', 'charge']) { const c = THREE.AnimationClip.findByName(src.g.animations, n); if (c) add(n, c); }
    for (const n of ['walk', 'trot', 'charge']) this.acts[n].timeScale = 0;                 // (their time is set here: one step for all three)
    const t = THREE.AnimationClip.findByName(src.g.animations, 'trumpet');
    const up = new THREE.AnimationClip('trumpet_up', t.duration, t.tracks.filter((k) => UPPER.test(k.name)));
    const a = add('trumpet', up); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.stop();
    this.ph = Math.random(); this.grazing = 0; this.tr = null; this.lead = 0; this.ears = 0; this.lift = { L: 0, R: 0 }; this.t = Math.random() * 9;
    this.keep = new Map(); this.seat = this.bones.seat_mahout; this.stepped = [];
    this.acts.idle.time = Math.random() * 9;
  }
  // from: where in the clip to begin (the trunk is up at about 1 s)
  trumpet(from = 0, until = this.T.trumpet) { this.tr = { t: from, until }; const a = this.acts.trumpet; a.reset(); a.time = from; a.play(); }
  turn(name, axis, angle) {
    const b = this.bones[name]; if (!b || Math.abs(angle) < 1e-4) return;
    if (!this.keep.has(b)) this.keep.set(b, b.quaternion.clone());
    _ax.copy(axis).applyQuaternion(this.o.quaternion); b.parent.getWorldQuaternion(_p); _w.setFromAxisAngle(_ax, angle);
    b.quaternion.premultiply(_q.copy(_p).invert().multiply(_w).multiply(_p));
  }
  // c: { v (m/s along his way, behind him < 0), w (rad/s), graze, alarm 0..1, lift: 'L' | 'R' | null, shake, sweep: null or
  // { k 0..1, s 1 | -1 } (the head draws back to one side and swings the trunk across) }
  animate(dt, c) {
    this.t += dt; const A = this.acts;
    for (const [b, q] of this.keep) b.quaternion.copy(q); this.keep.clear();
    // ---- the strides
    const v = Math.abs(c.v), m = gaitMix(v, this.T), was = this.ph; this.ph = (((this.ph + m.hz * Math.sign(c.v) * dt) % 1) + 1) % 1;
    this.stepped.length = 0;
    if (v > 0.25) for (const f of FEET) { const d = (((this.ph - f.off) % 1) + 1) % 1, e = (((was - f.off) % 1) + 1) % 1; if (c.v > 0 && d < e) this.stepped.push(f); }
    this.grazing = near(this.grazing, c.graze && v < 0.05 ? 1 : 0, dt * 1.6);
    for (const n of ['walk', 'trot', 'charge']) { A[n].time = this.ph * this.T[n]; A[n].setEffectiveWeight(m.w[n]); }
    A.idle.setEffectiveWeight(m.w.idle * (1 - this.grazing)); A.graze.setEffectiveWeight(m.w.idle * this.grazing);
    let up = 0;
    if (this.tr) { this.tr.t += dt; up = Math.min(1, this.tr.t / 0.35, Math.max(0, (this.tr.until - this.tr.t) / 0.5)); if (this.tr.t >= this.tr.until) { this.tr = null; A.trumpet.stop(); up = 0; } }
    if (up > 0) A.trumpet.setEffectiveWeight(up > 0.97 ? 32 : up / (1 - up));
    this.mixer.update(dt);
    // ---- what the clips do not have
    this.o.updateMatrixWorld(true);
    this.lead = near(this.lead, clamp((c.w || 0) * 0.7, -0.42, 0.42), dt * 3);
    this.turn('neck1', Y, this.lead * 0.35); this.turn('head', Y, this.lead * 0.65 + (c.shake ? Math.sin(this.t * 5.2) * 0.3 * c.shake : 0));
    if (this.lead) for (const [i, k] of [[2, 0.2], [4, 0.25]]) this.turn('trunk' + i, Y, this.lead * k);
    if (c.sweep) {
      const { k, s } = c.sweep, a = k < 0.3 ? -0.45 * (k / 0.3) : k < 0.62 ? -0.45 + 1.25 * ((k - 0.3) / 0.32) : 0.8 * (1 - (k - 0.62) / 0.38), up = Math.sin(Math.min(1, k * 1.3) * Math.PI);
      this.turn('neck2', Y, a * s * 0.45); this.turn('head', Y, a * s * 0.5); this.turn('head', X, 0.22 * up);
      for (const i of [1, 2, 3]) this.turn('trunk' + i, Y, a * s * 0.28); for (const i of [2, 3]) this.turn('trunk' + i, X, -0.42 * up);
    }
    this.ears = near(this.ears, c.alarm || 0, dt * 4);
    if (this.ears > 0.01) { const e = this.ears * (0.62 + 0.2 * Math.sin(this.t * 7)); this.turn('earL', Y, e); this.turn('earR', Y, -e); }
    if (m.hz > 0 && Math.abs(c.w || 0) > 0.01) for (const f of FEET) this.turn(bone(f.n), Z, clamp(sideStep(f, this.ph, c.w * Math.sign(c.v || 1), m.hz) / HIP, -0.3, 0.3) * Math.min(1, m.w.idle < 1 ? 1 - m.w.idle : 0));
    for (const s of ['L', 'R']) {
      this.lift[s] = near(this.lift[s], c.lift === s ? 1 : 0, dt * 3.2); const k = this.lift[s] * this.lift[s] * (3 - 2 * this.lift[s]);
      if (k > 0.01) { this.turn('front_upper' + s, X, -0.95 * k); this.turn('front_lower' + s, X, 1.25 * k); this.turn('front_foot' + s, X, 0.25 * k); }
    }
    this.o.updateMatrixWorld(true);
  }
  // the top of the raised foreleg, for the foot of the man who climbs on (scene)
  knee(s, out) { return this.bones['front_lower' + s].getWorldPosition(out); }
  seatPos(out) { return this.seat.getWorldPosition(out); }
}
