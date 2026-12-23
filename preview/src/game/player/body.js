// Procedural body motion for the hero and the people he meets, laid over the clips of people.js (idle, walk, run,
// sprint, carry, crouch_walk, bow_draw/hold/release, talk, sit_cross) after the mixer posed them: strikes, blocks, a
// roll, a jump tuck, sitting a horse, swimming strokes, eating, the folded hands of namaskara, a flinch.
// A pose names where the limbs point, in the character's own frame [right, up, forward]: the upper arm, the forearm
// (or the thigh and the shin) and how much of it to take (w); the bones are turned to point there (a small aim, so it
// does not depend on how a bone's own axes lie).  The weapon in the hand can be pointed the same way (blade).
//   armR / armL: [ux, uy, uz, fx, fy, fz, w]   legs: [thigh x, y, z, shin x, y, z, w] (the right leg; the left mirrors)
//   blade: [x, y, z, w]                          spine: [twist (+ left), bend (+ forward), side]
import * as THREE from 'three';
import { crowd, holdBone } from '../../render/crowd.js';

const _pq = new THREE.Quaternion(), _q = new THREE.Quaternion(), _oq = new THREE.Quaternion(), _wq = new THREE.Quaternion();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3(), _c = new THREE.Vector3();
const AX = { right: new THREE.Vector3(), up: new THREE.Vector3(), fwd: new THREE.Vector3() };
const ID = new THREE.Quaternion();

function axes(obj) {
  obj.getWorldQuaternion(_oq);
  AX.fwd.set(0, 0, 1).applyQuaternion(_oq); AX.up.set(0, 1, 0).applyQuaternion(_oq); AX.right.set(-1, 0, 0).applyQuaternion(_oq);
  return AX;
}
// a direction of the character's frame in the world
function toWorld(out, x, y, z) { return out.set(0, 0, 0).addScaledVector(AX.right, x).addScaledVector(AX.up, y).addScaledVector(AX.fwd, z).normalize(); }
// turn bone b so that its child c lies along the world direction dir (by w, 0..1)
function aim(b, c, dir, w) {
  if (!b || !c || !b.parent || w <= 0.001) return;
  b.getWorldPosition(_a); c.getWorldPosition(_b);
  _d.subVectors(_b, _a); if (_d.lengthSq() < 1e-8) return; _d.normalize();
  _wq.setFromUnitVectors(_d, dir); if (w < 1) _wq.slerp(ID, 1 - w);      // (slerpQuaternions(ID, _wq, w) overwrites _wq first: no turn at all)
  b.parent.getWorldQuaternion(_pq);
  b.quaternion.premultiply(_q.copy(_pq).invert().multiply(_wq).multiply(_pq));
  b.updateMatrixWorld(true);
}
export function turnAbout(b, axis, angle) {
  if (!b || !b.parent || !angle) return;
  b.parent.getWorldQuaternion(_pq); _wq.setFromAxisAngle(axis, angle);
  b.quaternion.premultiply(_q.copy(_pq).invert().multiply(_wq).multiply(_pq)); b.updateMatrixWorld(true);
}
// The dhoti or skirt goes with the legs, as in the clips (pipeline/anim.py skirt_helpers): the front of it lies over the
// thigh that is furthest forward and falls from the knee, the back hangs or swings back with a leg, the sides go half
// with their thigh.  Without it a kneeling man's thighs came through his dhoti.
function cloth(rig, B, l, hold) {
  if (!B.skirt_front) return;
  const f = Math.max(0, l[2]), d = Math.min(-0.02, l[1]), n = Math.hypot(l[0], l[1], l[2]) || 1, fwd = f / n, dn = d / n, side = Math.max(0, l[0]) / n, back = Math.min(0, l[2]) / n;
  const seat = fwd > 0.85;                                                          // the thighs level: the cloth lies on the lap
  const set = (k, x, y, z, x2, y2, z2) => {
    const u = B['skirt_' + k], v = B['skirt_' + k + '.001']; if (!u || !v) return; hold('skirt_' + k); hold('skirt_' + k + '.001');
    const e = v.children.find((c) => c.isBone) || null;
    aim(u, v, toWorld(_t, x, y, z), l[6]);
    if (e) { aim(v, e, toWorld(_t, x2, y2, z2), l[6]); return; }
    // (the hem bone has no child to aim at: it goes on in the upper one's line, turned by the angle between the two)
    toWorld(_c, x, y, z); toWorld(_t, x2, y2, z2); _wq.setFromUnitVectors(_c, _t); if (l[6] < 1) _wq.slerp(ID, 1 - l[6]);
    v.parent.getWorldQuaternion(_pq); v.quaternion.premultiply(_q.copy(_pq).invert().multiply(_wq).multiply(_pq)); v.updateMatrixWorld(true);
  };
  const shinF = l[5] > 0 ? l[5] : 0, shinB = l[5] < 0 ? l[5] : 0;
  const lap = Math.min(1, Math.max(0, (fwd - 0.5) / 0.4));                            // (level thighs lift the cloth: a hand's width of thigh lies over the bone's line)
  set('front', 0, dn + 0.10 + 0.26 * lap, fwd + 0.06, 0, -1, Math.max(seat ? 0.12 : fwd * 0.35, shinF));
  set('back', 0, back ? dn : -1, back || -0.04, 0, -1, back ? back * 0.6 + shinB * 0.5 : Math.max(-0.5, shinB * 0.35));
  for (const [k, m] of [['R', 1], ['L', -1]]) set(k, m * (side + 0.10), (dn * 0.6 - 0.4) * (1 - 0.75 * lap), fwd * (0.55 + 0.45 * lap) + back * 0.5, m * (side * 0.5 + 0.05), -1, fwd * 0.25 + shinB * 0.2);
}
// a person not posed this frame (the phone tier's crowd skips far and unseen ones): leave him as he is
export function skipped(rig) { return crowd.on && rig.lod && rig.lod.frame === crowd.frame && rig.lod.skipped; }

// opts.blade: the mesh in the right hand (its +y is pointed along p.blade)
export function applyPose(rig, obj, p, opts = {}) {
  if (!rig || !p) return;
  const B = rig.bones; axes(obj);
  const hold = (n) => { if (B[n]) holdBone(rig, B[n]); };       // (its own turn, put back before the next frame: crowd.js)
  if (p.spine) {
    const [tw, bend, side] = p.spine;
    for (const [n, k] of [['DEF-spine.001', 0.3], ['DEF-spine.002', 0.35], ['DEF-spine.003', 0.35]]) {
      hold(n); turnAbout(B[n], AX.up, (tw || 0) * k); turnAbout(B[n], AX.right, -(bend || 0) * k); turnAbout(B[n], AX.fwd, (side || 0) * k);
    }
  }
  for (const s of ['R', 'L']) {
    const a = p['arm' + s]; if (!a || !(a[6] > 0)) continue;
    hold(`DEF-upper_arm.${s}`); hold(`DEF-forearm.${s}`);
    aim(B[`DEF-upper_arm.${s}`], B[`DEF-forearm.${s}`], toWorld(_t, a[0], a[1], a[2]), a[6]);
    aim(B[`DEF-forearm.${s}`], B[`DEF-hand.${s}`], toWorld(_t, a[3], a[4], a[5]), a[6]);
  }
  const l = p.legs;
  if (l && l[6] > 0) for (const [s, m] of [['R', 1], ['L', -1]]) {
    hold(`DEF-thigh.${s}`); hold(`DEF-shin.${s}`);
    aim(B[`DEF-thigh.${s}`], B[`DEF-shin.${s}`], toWorld(_t, l[0] * m, l[1], l[2]), l[6]);
    aim(B[`DEF-shin.${s}`], B[`DEF-foot.${s}`], toWorld(_t, l[3] * m, l[4], l[5]), l[6]);
  }
  if (l && l[6] > 0 && !rig.worn && !opts.bare) cloth(rig, B, l, hold);      // (in the saddle his clothes are laid over the horse: riding.js)
  const bl = p.blade, mesh = opts.blade;
  if (bl && mesh && mesh.parent && bl[3] > 0.001) {
    toWorld(_t, bl[0], bl[1], bl[2]);
    _wq.setFromUnitVectors(_b.set(0, 1, 0), _t);              // the world turn that points +y along the blade
    mesh.parent.getWorldQuaternion(_pq);
    _q.copy(_pq).invert().multiply(_wq);                        // in the hand's frame
    mesh.quaternion.slerp(_q, Math.min(1, bl[3]));
  }
}

// ---- mixing poses
const ARR = ['armR', 'armL', 'legs', 'blade'];
// a and b at k (a key missing on one side keeps the other's directions with no weight)
export function blend(a, b, k) {
  const out = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    let x = a[key], y = b[key];
    if (ARR.includes(key)) {
      if (!x) { x = y.slice(); x[x.length - 1] = 0; } if (!y) { y = x.slice(); y[y.length - 1] = 0; }
      out[key] = x.map((v, i) => v + (y[i] - v) * k);
    } else if (key === 'spine') { x = x || [0, 0, 0]; y = y || [0, 0, 0]; out[key] = x.map((v, i) => v + (y[i] - v) * k); }
  }
  return out;
}
const ease = (x) => x * x * (3 - 2 * x);
// keyframes [[t, pose], ...] at t in 0..1
export function track(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, a] = keys[i], [t1, b] = keys[i + 1];
    if (t <= t1) return blend(a, b, ease((t - t0) / Math.max(1e-4, t1 - t0)));
  }
  return keys[keys.length - 1][1];
}
// layers: limbs are a weighted mean of their directions (a later layer of full weight wins), the spine adds up
export function addPoses(...ps) {
  const out = {};
  for (const p of ps) if (p) for (const k of Object.keys(p)) {
    const v = p[k];
    if (ARR.includes(k)) {
      const o = out[k]; const w = v[v.length - 1];
      if (!o || w >= 0.999) { out[k] = v.slice(); continue; }
      const ow = o[o.length - 1], tw = ow + w; if (tw <= 0) continue;
      out[k] = o.map((x, i) => (i === o.length - 1 ? Math.min(1, tw) : (x * ow + v[i] * w) / tw));
    } else if (k === 'spine') { const o = out[k] || [0, 0, 0]; out[k] = o.map((x, i) => x + (v[i] || 0)); }
  }
  return out;
}
export function scalePose(p, k) {
  const out = {};
  for (const key of Object.keys(p)) { const v = p[key]; if (ARR.includes(key)) { out[key] = v.slice(); out[key][v.length - 1] *= k; } else out[key] = v.map((x) => x * k); }
  return out;
}
const mirror = (a) => [-a[0], a[1], a[2], -a[3], a[4], a[5], a[6]];
const arm = (u, f, w = 1) => [...u, ...f, w];

// ---- the moves ([right, up, forward] in the character's frame)
const SWORD_READY = { armR: arm([0.3, -0.85, 0.35], [0.05, 0.05, 1]), blade: [0.12, 0.75, 0.65, 1] };
const FISTS = { armR: arm([0.25, -0.65, 0.55], [-0.15, 0.8, 0.45]), armL: mirror(arm([0.25, -0.65, 0.55], [-0.15, 0.8, 0.45])) };
const STAFF = { armR: arm([0.3, -0.7, 0.5], [-0.35, 0.2, 0.9]), armL: arm([-0.3, -0.75, 0.45], [0.3, 0.35, 0.85]), blade: [0.1, 0.55, 0.85, 1] };
export const MOVES = {
  // a cut from the right to the left (sword), an overhead chop (heavy), a thrust (spear), a jab (fists)
  cut: [[0, SWORD_READY], [0.32, { armR: arm([0.85, 0.15, 0.3], [0.75, 0.25, -0.3]), blade: [0.6, 0.35, -0.7, 1], spine: [-0.45, 0, 0] }],
    [0.55, { armR: arm([0.15, 0.05, 1], [-0.2, 0, 1]), blade: [-0.75, 0.05, 0.65, 1], spine: [0.15, 0.1, 0] }],
    [0.75, { armR: arm([-0.55, -0.05, 0.75], [-0.9, -0.05, 0.3]), blade: [-0.8, -0.05, -0.4, 1], spine: [0.45, 0.1, 0] }], [1, SWORD_READY]],
  chop: [[0, SWORD_READY], [0.45, { armR: arm([0.2, 0.95, 0.05], [0, 0.55, -0.85]), armL: arm([-0.2, -0.3, 0.9], [0.2, 0.3, 0.9], 0.8), blade: [0, -0.1, -1, 1], spine: [0, -0.2, 0] }],
    [0.68, { armR: arm([0.1, 0.05, 1], [0, -0.35, 1]), blade: [0, -0.55, 0.85, 1], spine: [0.05, 0.4, 0] }], [1, SWORD_READY]],
  thrust: [[0, STAFF], [0.35, { armR: arm([0.35, -0.55, -0.6], [0.05, 0, 1]), armL: arm([-0.2, -0.5, 0.7], [0.1, 0.1, 1]), blade: [0, 0.05, 1, 1], spine: [-0.35, 0, 0] }],
    [0.6, { armR: arm([0.1, -0.05, 1], [0, 0, 1]), armL: arm([-0.15, -0.2, 0.95], [0.05, 0, 1]), blade: [0, 0, 1, 1], spine: [0.25, 0.15, 0] }], [1, STAFF]],
  sweep: [[0, STAFF], [0.4, { armR: arm([0.8, 0, 0.45], [0.6, 0, 0.8]), armL: arm([0.2, -0.3, 0.9], [0.6, 0, 0.7]), blade: [0.9, -0.1, 0.35, 1], spine: [-0.6, 0.1, 0] }],
    [0.7, { armR: arm([-0.3, 0, 0.9], [-0.7, 0, 0.7]), armL: arm([-0.7, -0.2, 0.6], [-0.9, 0, 0.3]), blade: [-0.9, -0.15, 0.35, 1], spine: [0.6, 0.15, 0] }], [1, STAFF]],
  smash: [[0, STAFF], [0.5, { armR: arm([0.15, 1, -0.1], [0, 0.45, -0.9]), armL: arm([-0.15, 1, -0.1], [0, 0.45, -0.9]), blade: [0, 0.1, -1, 1], spine: [0, -0.3, 0] }],
    [0.72, { armR: arm([0.1, -0.1, 1], [0, -0.45, 0.9]), armL: arm([-0.1, -0.1, 1], [0, -0.45, 0.9]), blade: [0, -0.6, 0.8, 1], spine: [0, 0.55, 0] }], [1, STAFF]],
  jabR: [[0, FISTS], [0.35, { armR: arm([0.05, -0.05, 1], [0, 0.05, 1]), armL: FISTS.armL, spine: [0.35, 0.05, 0] }], [1, FISTS]],
  jabL: [[0, FISTS], [0.35, { armL: arm([-0.05, -0.05, 1], [0, 0.05, 1]), armR: FISTS.armR, spine: [-0.35, 0.05, 0] }], [1, FISTS]],
  hook: [[0, FISTS], [0.4, { armR: arm([0.85, 0, 0.4], [0.2, 0.1, 1]), armL: FISTS.armL, spine: [-0.5, 0, 0] }], [0.65, { armR: arm([0.3, 0.05, 0.9], [-0.85, 0.1, 0.5]), armL: FISTS.armL, spine: [0.6, 0.1, 0] }], [1, FISTS]],
  kick: [[0, FISTS], [0.4, { ...FISTS, legs: [0, -0.1, 1, 0, -0.2, 1, 0.5], spine: [0, -0.25, 0] }], [1, FISTS]],
  // held poses
  guardFists: FISTS,
  guardBlade: { armR: arm([0.45, -0.35, 0.8], [-0.7, 0.5, 0.5]), blade: [-0.95, 0.3, 0.1, 1], armL: arm([-0.2, -0.8, 0.5], [0.2, 0.3, 0.9], 0.6) },
  guardStaff: { armR: arm([0.4, -0.3, 0.85], [-0.4, 0.6, 0.6]), armL: arm([-0.4, -0.3, 0.85], [0.4, 0.6, 0.6]), blade: [-0.95, 0.25, 0.1, 1] },
  readyBlade: SWORD_READY, readyStaff: STAFF,
  readyFists: { armR: arm([0.25, -0.8, 0.45], [-0.1, 0.6, 0.8]), armL: mirror(arm([0.25, -0.8, 0.45], [-0.1, 0.6, 0.8])) },
  shieldUp: { armL: arm([-0.15, -0.3, 0.95], [0.75, 0.45, 0.45]) },
  shieldCarry: { armL: arm([-0.2, -0.9, 0.3], [0.3, 0.1, 0.95], 0.8) },
  namaste: { armR: arm([0.3, -0.75, 0.45], [-0.7, 0.65, 0.3]), armL: arm([-0.3, -0.75, 0.45], [0.7, 0.65, 0.3]), spine: [0, 0.18, 0] },
  eat: [[0, {}], [0.35, { armR: arm([0.3, -0.7, 0.5], [-0.35, 0.9, 0.2]), spine: [0, -0.05, 0] }], [0.7, { armR: arm([0.3, -0.7, 0.5], [-0.35, 0.9, 0.25]) }], [1, {}]],
  throwR: [[0, {}], [0.45, { armR: arm([0.5, 0.6, -0.5], [0, 0.8, -0.5]), armL: arm([-0.2, -0.2, 1], [0, 0.2, 1], 0.7), spine: [-0.45, -0.15, 0] }],
    [0.7, { armR: arm([0.15, 0.45, 0.85], [0, 0.3, 1]), spine: [0.45, 0.2, 0] }], [1, {}]],
  carryR: { armR: arm([0.2, -0.8, 0.4], [0, 0.2, 1]) },
  ride: { legs: [0.5, -0.5, 0.7, 0.06, -1, -0.08, 1], armR: arm([0.18, -0.9, 0.3], [-0.28, -0.62, 0.72]), armL: arm([-0.18, -0.9, 0.3], [0.28, -0.62, 0.72]), spine: [0, 0.12, 0] },
  getOn: { armR: arm([0.18, -0.9, 0.3], [-0.28, -0.62, 0.72]), armL: mirror(arm([0.18, -0.9, 0.3], [-0.28, -0.62, 0.72])), spine: [0, 0.25, 0] },      // on the way into the saddle (riding.js astride)
  drive: { armR: arm([0.2, -0.7, 0.6], [-0.1, -0.1, 1]), armL: arm([-0.2, -0.7, 0.6], [0.1, -0.1, 1]), spine: [0, 0.1, 0] },
  tuck: { legs: [0.1, -0.35, 0.9, 0, -0.85, -0.5, 1], armR: arm([0.45, -0.5, 0.6], [0, 0.4, 0.9], 0.7), armL: arm([-0.45, -0.5, 0.6], [0, 0.4, 0.9], 0.7) },
  vault: { legs: [0.65, -0.15, 0.7, 0.55, -0.7, 0.1, 1], armL: arm([-0.3, -0.9, 0.2], [0, -1, 0.1]), armR: arm([0.6, 0.3, 0.6], [0.5, 0.5, 0.5]), spine: [0.3, 0.3, 0.2] },
  climb: { armR: arm([0.25, 0.95, 0.25], [0, 1, 0.2]), armL: arm([-0.25, 0.95, 0.25], [0, 1, 0.2]), legs: [0, -0.5, 0.8, 0, -0.9, -0.3, 0.8] },
  swimA: { armR: arm([0.15, 0.1, 1], [0.05, 0.1, 1]), armL: arm([-0.15, 0.1, 1], [-0.05, 0.1, 1]), legs: [0.1, -0.3, -1, 0.1, -0.2, -1, 0.6] },
  swimB: { armR: arm([0.95, -0.1, -0.1], [0.5, -0.2, -0.8]), armL: arm([-0.95, -0.1, -0.1], [-0.5, -0.2, -0.8]), legs: [0.25, -0.25, -1, 0.3, -0.1, -1, 0.6] },
  flinch: { spine: [0.15, -0.35, 0.1], armR: arm([0.35, -0.3, 0.8], [0, 0.7, 0.6], 0.8), armL: arm([-0.35, -0.3, 0.8], [0, 0.7, 0.6], 0.8) },
  windup: { armR: arm([0.3, 0.85, -0.35], [0, 0.6, -0.75]), spine: [-0.4, -0.15, 0] },
  strike: { armR: arm([0.05, 0.05, 1], [0, 0, 1]), spine: [0.4, 0.15, 0] },
  roll: { legs: [0.1, -0.35, 0.9, 0, -0.85, -0.5, 1], spine: [0, 0.9, 0], armR: arm([0.3, -0.3, 0.9], [0, 0, 1]), armL: arm([-0.3, -0.3, 0.9], [0, 0, 1]) },
  wave: { armR: arm([0.5, 0.8, 0.2], [0.3, 1, 0]) },
  bless: { armR: arm([0.3, 0.1, 0.95], [0, 0.75, 0.65]) },
  stepBack: { armR: arm([0.3, -0.4, 0.85], [0, 0.85, 0.5]), armL: arm([-0.3, -0.4, 0.85], [0, 0.85, 0.5]), spine: [0, -0.2, 0] },
  aimBow: null,
};
