// The still people of a market (city_market.js) in ONE draw: sellers, buyers, those who run away, and the things of the
// stalls (a mat with baskets, wares, the cloth over a closed stall, a lamp).
//   Kit      one of the street's own bodies (people.js far body, the veil and the shawl of city_look.js) with its bones read
//            out in some forty poses: sit_cross, idle, walk and run of its own clips with a pose of body.js laid over
//            them.  Bones that move together are one (about thirty are left); three to four lists of triangles, from
//            about 1300 down to about 130, serve it from ten metres to a hundred
//   Stills   one skinned mesh with the far bodies' own material: no shader of its own, nothing to make for the first
//            picture.  A person has a piece of its corners (his colours in them) and a piece of its bones; each frame his
//            bones are set between two poses: he breathes, turns his head, waves flies off, holds a cloth up, walks
//   actPose  the same pose for a real body: who comes near takes a still one's place without a jump
// Nothing is made while they live: the triangles of those in the picture are written into one list when that set changes.
import * as THREE from 'three';
import { applyPose, turnAbout } from './player/body.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ACTS } from './acting_acts.js';
import { unpose } from '../render/crowd.js';
import { runDress, wornOf, isBeard } from './city_look.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const A = (u, f, w = 1) => [...u, ...f, w];
const mir = (a) => [-a[0], a[1], a[2], -a[3], a[4], a[5], a[6]];
const both = (a) => ({ armR: a, armL: mir(a) });

// ---------------------------------------------------------------- the poses
// c: the clip (sit, idle, walk, run), at: where in it (0..1); p: laid over it; use: what is in the hands (city_market.js TOOLS)
const FAN1 = A([0.4, -0.5, 0.78], [-0.5, 0.62, 0.62]), FAN2 = A([0.4, -0.42, 0.82], [0.3, 0.8, 0.5]);
const OFFER1 = both(A([0.2, -0.55, 0.82], [-0.22, 0.32, 0.92])), OFFER2 = both(A([0.22, -0.4, 0.9], [-0.2, 0.42, 0.88]));
const CLOTH1 = both(A([0.42, 0.12, 0.9], [0.0, 0.72, 0.7])), CLOTH2 = both(A([0.46, 0.2, 0.87], [0.05, 0.82, 0.57]));
const CALL1 = A([0.35, 0.5, 0.75], [0.25, 0.95, 0.1]), CALL2 = A([0.4, 0.35, 0.85], [0.5, 0.75, 0.4]);
const TALK1 = { armR: A([0.25, -0.75, 0.6], [0.02, 0.2, 1]), armL: mir(A([0.24, -0.88, 0.38], [0.06, -0.28, 0.95])), spine: [0.1, 0.06, 0] }, TALK2 = { armR: A([0.35, -0.65, 0.65], [0.55, 0.35, 0.75]), armL: mir(A([0.25, -0.8, 0.45], [0.05, 0.1, 1])), spine: [-0.08, 0.02, 0] };
const POINT1 = { armR: A([0.2, -0.4, 0.9], [0.02, -0.22, 1]), spine: [-0.1, 0.16, 0] }, POINT2 = { armR: A([0.24, -0.34, 0.92], [0.1, -0.12, 1]), spine: [-0.06, 0.2, 0] };
const LEAN1 = { armR: A([0.15, -0.72, 0.68], [0.02, -0.55, 0.85]), armL: A([-0.2, -0.95, 0.25], [0.12, -0.9, 0.42]), spine: [0, 0.62, 0] }, LEAN2 = { armR: A([0.22, -0.62, 0.75], [0.1, -0.3, 0.95]), armL: LEAN1.armL, spine: [0.08, 0.56, 0] };
const HIPS = ACTS.proud.pose, FOLD = ACTS.attend.pose, CHIN = ACTS.think.pose, RUN = ACTS.flee.pose;
const DUCK = { ...both(A([0.42, 0.35, 0.85], [-0.1, 0.95, 0.1])) };
// what the people of the squares do (land/town_life.js): clay on the wheel, a hammer over the anvil, two hands that pull a cord by turns (churn, bellows, drum), folded hands,
// a guard with his spear, a hoe, two who hold each other, the rope of a well, a child that jumps, a pot on the head, a sack on the shoulder
const CLAY1 = both(A([0.3, -0.75, 0.6], [-0.3, -0.3, 0.9])), CLAY2 = both(A([0.34, -0.7, 0.62], [-0.25, -0.16, 0.95])), PULL1 = { armR: A([0.2, -0.4, 0.9], [-0.05, 0, 1]), armL: mir(A([0.35, -0.9, -0.1], [-0.1, 0.15, 1])) }, PULL2 = { armR: A([0.35, -0.9, -0.1], [-0.1, 0.15, 1]), armL: mir(A([0.2, -0.4, 0.9], [-0.05, 0, 1])) };
const STRIKE1 = { armR: A([0.35, 0.05, 0.93], [0.05, 0.95, -0.05]), armL: A([-0.25, -0.75, 0.6], [0.15, -0.5, 0.85]) }, STRIKE2 = { armR: A([0.2, -0.45, 0.88], [-0.15, -0.3, 0.95]), armL: STRIKE1.armL }, NAM = ACTS.namaste.pose, HOLD = ACTS.wrestle.pose.keys, SPEAR = { armR: A([0.32, -0.85, 0.3], [0.1, 0.3, 0.95]) };
const HOE1 = { armR: A([0.2, -0.2, 0.95], [-0.2, 0.6, 0.75]), armL: mir(A([0.2, -0.65, 0.72], [-0.3, 0.1, 0.95])) }, HOE2 = { armR: A([0.2, -0.65, 0.75], [-0.25, -0.25, 0.94]), armL: mir(A([0.2, -0.85, 0.45], [-0.3, -0.45, 0.84])) }, ROPE1 = { armR: A([0.15, 0.15, 0.97], [-0.15, 0.6, 0.8]), armL: mir(A([0.15, -0.45, 0.88], [-0.2, 0.1, 0.97])) }, ROPE2 = { armR: A([0.2, -0.6, 0.77], [-0.2, -0.1, 0.97]), armL: mir(A([0.15, 0.1, 0.97], [-0.15, 0.5, 0.85])) };
const LOADED = { armR: A([0.6, 0.62, 0.35], [-0.42, 0.88, 0.05]) }, JOY1 = both(A([0.5, 0.45, 0.45], [0.3, 0.9, 0.3])), JOY2 = both(A([0.45, 0.85, 0.2], [0.25, 1, 0]));
export const POSES = {
  sw0: { c: 'sit', at: 0, p: { ...CLAY1, spine: [0.04, 0.42, 0] } }, sw1: { c: 'sit', at: 0.1, p: { ...CLAY2, spine: [-0.04, 0.36, 0] } },
  sh0: { c: 'sit', at: 0, p: { ...STRIKE1, spine: [0.1, 0.1, 0] }, hammer: 1 }, sh1: { c: 'sit', at: 0.05, p: { ...STRIKE2, spine: [-0.06, 0.4, 0] }, hammer: 1 },
  sg0: { c: 'sit', at: 0, p: { ...PULL1, spine: [0.14, 0.2, 0] } }, sg1: { c: 'sit', at: 0.05, p: { ...PULL2, spine: [-0.14, 0.2, 0] } },
  sn0: { c: 'sit', at: 0, p: { ...NAM, spine: [0, 0.12, 0] } }, sn1: { c: 'sit', at: 0.3, p: { ...NAM, spine: [0, 0.75, 0] } },
  tn0: { c: 'idle', at: 0, p: { ...NAM, spine: [0, 0.06, 0] } }, tn1: { c: 'idle', at: 0.3, p: { ...NAM, spine: [0, 0.4, 0] } },
  tg0: { c: 'idle', at: 0, p: { ...SPEAR, spine: [0, -0.05, 0] }, pole: 1, tip: 1 }, tg1: { c: 'idle', at: 0.5, p: { ...SPEAR, spine: [0.05, -0.02, 0.02] }, pole: 1, tip: 1 },
  tb0: { c: 'idle', at: 0, p: { ...HOE1, spine: [0.06, 0.22, 0] }, hoe: 1 }, tb1: { c: 'idle', at: 0.1, p: { ...HOE2, spine: [-0.06, 0.62, 0] }, hoe: 1 },
  tm0: { c: 'idle', at: 0, p: { ...HOLD[0][1], spine: [0.16, 0.5, 0.06] }, drop: 0.08 }, tm1: { c: 'idle', at: 0.1, p: { ...HOLD[1][1], spine: [-0.16, 0.5, -0.06] }, drop: 0.08 },
  tu0: { c: 'idle', at: 0, p: { ...ROPE1, spine: [0.08, 0.16, 0] } }, tu1: { c: 'idle', at: 0.1, p: { ...ROPE2, spine: [-0.08, 0.34, 0] } },
  tj0: { c: 'idle', at: 0, p: { ...JOY1, spine: [0, 0.05, 0] } }, tj1: { c: 'idle', at: 0.2, p: { ...JOY2, spine: [0, -0.08, 0] }, drop: -0.16 },
  tv0: { c: 'idle', at: 0, p: LOADED, pot: 1, sack: 1 }, tv1: { c: 'idle', at: 0.5, p: { ...LOADED, spine: [0.03, -0.02, 0] }, pot: 1, sack: 1 },
  s0: { c: 'sit', at: 0, p: {}, fan: 1 }, s1: { c: 'sit', at: 0.5, p: { spine: [0.03, 0.04, 0] }, fan: 1 },
  sf0: { c: 'sit', at: 0, p: { armR: FAN1, spine: [0.05, 0, 0] }, fan: 1 }, sf1: { c: 'sit', at: 0.1, p: { armR: FAN2, spine: [-0.05, 0, 0] }, fan: 1 },
  so0: { c: 'sit', at: 0, p: { ...OFFER1, spine: [0, 0.1, 0] }, ware: 1, cloth: 1 }, so1: { c: 'sit', at: 0.3, p: { ...OFFER2, spine: [0, 0.16, 0] }, ware: 1, cloth: 1 },
  sc0: { c: 'sit', at: 0, p: { armR: CALL1, spine: [0, -0.05, 0] }, fan: 1 }, sc1: { c: 'sit', at: 0.2, p: { armR: CALL2, spine: [0, 0.04, 0] }, fan: 1 },
  st0: { c: 'sit', at: 0, p: TALK1, fan: 1 }, st1: { c: 'sit', at: 0.4, p: TALK2, fan: 1 },
  sd: { c: 'sit', at: 0, p: { ...DUCK, spine: [0, 1.0, 0] } },
  t0: { c: 'idle', at: 0, p: {} }, t1: { c: 'idle', at: 0.5, p: { spine: [0.03, 0.03, 0.02] } },
  tt0: { c: 'idle', at: 0, p: TALK1 }, tt1: { c: 'idle', at: 0.4, p: TALK2 },
  tp0: { c: 'idle', at: 0, p: POINT1 }, tp1: { c: 'idle', at: 0.3, p: POINT2 },
  tl0: { c: 'idle', at: 0, p: LEAN1 }, tl1: { c: 'idle', at: 0.3, p: LEAN2 },
  th0: { c: 'idle', at: 0, p: HIPS }, th1: { c: 'idle', at: 0.5, p: { ...HIPS, spine: [0.06, -0.06, 0.03] } },
  tf0: { c: 'idle', at: 0, p: FOLD }, tf1: { c: 'idle', at: 0.5, p: { ...FOLD, spine: [-0.03, 0.04, 0] } },
  tk0: { c: 'idle', at: 0, p: CHIN }, tk1: { c: 'idle', at: 0.5, p: { ...CHIN, spine: [0.05, 0.06, 0] } },
  tw0: { c: 'idle', at: 0, p: { ...CLOTH1, spine: [0, -0.06, 0] }, cloth: 1, ware: 1 }, tw1: { c: 'idle', at: 0.4, p: { ...CLOTH2, spine: [0.08, -0.04, 0] }, cloth: 1, ware: 1 },
  tc0: { c: 'idle', at: 0, p: { armR: CALL1, spine: [0, -0.05, 0] } }, tc1: { c: 'idle', at: 0.3, p: { armR: CALL2, spine: [0, 0.04, 0] } },
  td: { c: 'idle', at: 0, p: { ...DUCK, spine: [0, 0.85, 0] } },
};
export const WALK = 6, RUNS = 6;
for (let i = 0; i < WALK; i++) POSES['w' + i] = { c: 'walk', at: i / WALK, p: {} };
for (let i = 0; i < WALK; i++) POSES['v' + i] = { c: 'walk', at: i / WALK, p: LOADED, pot: 1, sack: 1 };
for (let i = 0; i < RUNS; i++) POSES['r' + i] = { c: 'run', at: i / RUNS, p: RUN };
export const KEYS = Object.keys(POSES), KEY = Object.fromEntries(KEYS.map((k, i) => [k, i]));
const CLIP = { sit: 'sit_cross', idle: 'idle', walk: 'walk', run: 'run' };
const SITS = KEYS.map((k) => POSES[k].c === 'sit');
export const clipOf = (key) => CLIP[POSES[KEYS[key]].c];

// a pose with its spine bent forward (+) or back about his own left to right line, whatever sign the body's own bend has
const _ax = V(), _tq = new THREE.Quaternion(), _bend = { spine: [0, 0, 0] }, _rest = { armR: null, armL: null, legs: null };
export function strike(rig, obj, p) {
  const s = p.spine; if (s) { _bend.spine[0] = s[0]; _bend.spine[2] = s[2]; applyPose(rig, obj, _bend); if (s[1]) { _ax.set(1, 0, 0).applyQuaternion(obj.getWorldQuaternion(_tq)); for (const [n, k] of BACKBONE) turnAbout(rig.bones[n], _ax, s[1] * k); } }
  _rest.armR = p.armR; _rest.armL = p.armL; _rest.legs = p.legs; applyPose(rig, obj, _rest);
}
const BACKBONE = [['DEF-spine.001', 0.3], ['DEF-spine.002', 0.35], ['DEF-spine.003', 0.35]];
// one pose between two of them, for a real body (its arrays are used again, nothing is made)
const _mix = { armR: new Array(7), armL: new Array(7), legs: new Array(7), spine: [0, 0, 0] }, _out = {};
export function actPose(rig, obj, a, b, k) {
  const p = POSES[KEYS[a]].p, q = POSES[KEYS[b]].p;
  for (const n of ['armR', 'armL', 'legs']) {
    const x = p[n], y = q[n]; if (!x && !y) { _out[n] = undefined; continue; } const o = _mix[n], u = x || y, v = y || x;
    for (let i = 0; i < 6; i++) o[i] = u[i] + (v[i] - u[i]) * k; o[6] = (x ? x[6] : 0) + ((y ? y[6] : 0) - (x ? x[6] : 0)) * k; _out[n] = o;
  }
  for (let i = 0; i < 3; i++) { const x = p.spine ? p.spine[i] : 0, y = q.spine ? q.spine[i] : 0; _mix.spine[i] = x + (y - x) * k; } _out.spine = _mix.spine;
  strike(rig, obj, _out);
}
// how much of a thing in the hands is there now (it opens and folds with the pose)
export const useOf = (tool, a, b, k) => { const x = POSES[KEYS[a]][tool] ? 1 : 0, y = POSES[KEYS[b]][tool] ? 1 : 0; return x + (y - x) * k; };
export const dropOf = (a, b, k) => { const x = POSES[KEYS[a]].drop || 0, y = POSES[KEYS[b]].drop || 0; return x + (y - x) * k; };

// ---------------------------------------------------------------- what is held: a palm leaf fan, a cloth between the hands, a piece of the wares
const TOOLG = {};
export function toolGeo(id) {
  if (TOOLG[id]) return TOOLG[id]; let g;
  if (id === 'fan') { const s = new THREE.Shape(); s.moveTo(-0.012, -0.05); s.lineTo(-0.012, 0.12); s.quadraticCurveTo(-0.17, 0.2, -0.13, 0.33); s.quadraticCurveTo(0, 0.44, 0.13, 0.33); s.quadraticCurveTo(0.17, 0.2, 0.012, 0.12); s.lineTo(0.012, -0.05); g = new THREE.ShapeGeometry(s, 3); }
  else if (id === 'cloth') {
    g = new THREE.PlaneGeometry(1, 0.72, 6, 4); const p = g.attributes.position;       // (its upper edge between the hands, hanging)
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - 0.36, d = -y / 0.72; p.setXYZ(i, x * (1 - 0.1 * d), y - 0.07 * (1 - 4 * x * x) * (1 - d * 0.5), 0.03 * Math.sin(x * 13 + 1) * (0.4 + d) - 0.05 * d); }
    g.computeVertexNormals();
  } else if (id === 'pole') g = new THREE.CylinderGeometry(0.014, 0.016, 1.95, 4, 1, true).translate(0, 0.02, 0);          // (a guard's spear, a herdsman's staff: 0 at the hand)
  else if (id === 'tip') g = new THREE.CylinderGeometry(0, 0.045, 0.26, 4, 1, true).scale(1, 1, 0.35).translate(0, 1.12, 0);
  else if (id === 'hammer') g = mergeGeometries([new THREE.CylinderGeometry(0.015, 0.015, 0.34, 4, 1, true).translate(0, 0.12, 0), new THREE.CylinderGeometry(0.045, 0.045, 0.17, 5, 1).rotateX(Math.PI / 2).translate(0, 0.3, 0)]);
  else if (id === 'hoe') g = mergeGeometries([new THREE.CylinderGeometry(0.014, 0.016, 1.35, 4, 1, true).translate(0, -0.35, 0), new THREE.CylinderGeometry(0.02, 0.1, 0.2, 4, 1, true).scale(1, 1, 0.25).rotateX(-1.1).translate(0, -1.03, 0.1)]);
  else if (id === 'pot') g = new THREE.LatheGeometry([[0.05, 0], [0.155, 0.09], [0.15, 0.19], [0.06, 0.27], [0.09, 0.32]].map(([x, y]) => new THREE.Vector2(x, y)), 7);
  else if (id === 'sack') g = new THREE.SphereGeometry(0.19, 6, 4).scale(1.5, 0.72, 0.9);
  else g = new THREE.LatheGeometry([[0.0, 0], [0.07, 0.01], [0.105, 0.07], [0.095, 0.125], [0.05, 0.155], [0.062, 0.18]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
  g.deleteAttribute('uv'); return (TOOLG[id] = g);
}
const _r = V(), _l = V(), _f = V(), _x = V(), _y = V(), _z = V(), _q = V();
const hand = (rig, s) => rig.bones['DEF-hand.' + s] || rig.bones['socket_hand_' + s];
// its place in his own frame (obj), size 0..1
export function toolAt(id, rig, obj, use, out) {
  const at = (b, v) => obj.worldToLocal(b.getWorldPosition(v)); const HR = hand(rig, 'R'), HL = hand(rig, 'L'); if (!HR || !HL) return out.identity().scale(_x.setScalar(1e-4));
  at(HR, _r); at(HL, _l); const k = Math.max(1e-3, use);
  if (id === 'fan') { at(rig.bones['DEF-forearm.R'], _f); _y.copy(_r).sub(_f).normalize(); _q.copy(_r).addScaledVector(_y, 0.09); _y.multiplyScalar(0.75).add(_f.set(0.1, 0.65, 0)).normalize(); _z.set(-0.35, 0, 1).addScaledVector(_y, -_y.z + 0.35 * _y.x).normalize(); _x.crossVectors(_y, _z); return out.makeBasis(_x, _y, _z).scale(_f.setScalar(k)).setPosition(_q); }
  if (id === 'cloth') { _x.copy(_l).sub(_r); const w = Math.max(0.05, _x.length()); _x.y *= 0.5; _x.normalize(); _y.set(0, 1, 0).addScaledVector(_x, -_x.y).normalize(); _z.crossVectors(_x, _y); _q.copy(_r).add(_l).multiplyScalar(0.5); _q.y += 0.05; _q.z += 0.06; return out.makeBasis(_x, _y, _z).scale(_f.set(w * 1.08 * k, k, k)).setPosition(_q); }
  if (id === 'pole' || id === 'tip') return out.makeScale(k, k, k).setPosition(_q.set(_r.x, Math.max(_r.y + 0.02, 0.98), _r.z + 0.03));
  if (id === 'hammer') { at(rig.bones['DEF-forearm.R'], _f); _z.copy(_r).sub(_f).normalize(); _x.set(1, 0, 0); _y.crossVectors(_z, _x).normalize(); _x.crossVectors(_y, _z); return out.makeBasis(_x, _y, _z).scale(_f.setScalar(k)).setPosition(_q.copy(_r).addScaledVector(_z, 0.06)); }
  if (id === 'hoe') { _y.copy(_r).sub(_l).normalize(); if (_y.y < 0.2) _y.set(0, 0.6, -0.8); _x.set(1, 0, 0).addScaledVector(_y, -_y.x).normalize(); _z.crossVectors(_x, _y); return out.makeBasis(_x, _y, _z).scale(_f.setScalar(k)).setPosition(_q.copy(_r)); }
  if (id === 'pot') { at(rig.bones['DEF-spine.006'] || rig.bones['DEF-spine.005'], _q); _q.y += 0.17 * ((rig.height || 1.7) / 1.7); return out.makeScale(k, k, k).setPosition(_q); }
  if (id === 'sack') { at(rig.bones['DEF-spine.005'] || rig.bones['DEF-spine.006'], _q); _q.x += (_r.x > 0 ? 0.2 : -0.2); _q.y += 0.08; _q.z -= 0.03; return out.makeRotationY(_r.x > 0 ? 1.35 : -1.35).scale(_f.setScalar(k)).setPosition(_q); }
  _q.copy(_r).add(_l).multiplyScalar(0.5); _q.y += 0.0; _q.z += 0.09; return out.makeScale(k, k, k).setPosition(_q);
}
export const TOOLS = ['fan', 'cloth', 'ware', 'pole', 'tip', 'hammer', 'hoe', 'pot', 'sack'];

export const BONES = 44, CORNERS = 1390;
// DEEP, NECK: the bones that turn with the head, wholly and by half (an ear at the name's beginning only: "forearm" has one too, and the forearms swung with the head)
const PARTS = 16, DEEP = /spine\.?00[56]|head|face|jaw|(^|-)ear|eye/i, NECK = /spine\.?004|neck/i, boneName = (b) => (b.userData && b.userData.name) || b.name;
// a body: { nv, P, N, SI, SW: its corners, lists: [Uint16Array x 4], run: which part each corner is of, parts, nb, M: the bones' twelve numbers for each pose }
export function* makeKit(n) {
  const rig = n.rig, ward = n.ward, far = rig.far.mesh, runs = ward.runs, src = far.geometry.attributes, sk = far.skeleton, si = src.skinIndex, sw = src.skinWeight;
  const woman = /female/.test(n.c.sex); const F0 = new Float32Array(src.position.count * 3); for (let i = 0; i < src.position.count; i++) { F0[i * 3] = src.position.getX(i); F0[i * 3 + 1] = src.position.getY(i); F0[i * 3 + 2] = src.position.getZ(i); }
  // the parts nobody here ever wears are left out before anything is made lighter
  const probe = { skin: 1, shawl: true, beard: 'dark' }, dressed = { up: [1, 1, 1], lo: [1, 1, 1], hd: [1, 1, 1], woman, beard: 'dark', grey: false }, rgb = [0, 0, 0];
  const worn = runs.map((r) => runDress(r, probe, dressed, rgb) > 0), of = ward.folk.of; const L = ward.folk.lists.slice(1).map((l) => { const o = []; for (let t = 0; t < l.length; t += 3) if (worn[of[l[t]]]) o.push(l[t], l[t + 1], l[t + 2]); return o; }); yield;
  // the corners that are used, in a new order; parts: runs of the same cloth together
  const now = new Map(), order = []; for (const l of L) for (const v of l) if (!now.has(v)) { now.set(v, order.length); order.push(v); }
  const parts = [], partOf = runs.map((r, i) => { if (!worn[i]) return -1; let k = parts.findIndex((p) => p.r.mat === r.mat && p.r.c[0] === r.c[0] && p.r.c[1] === r.c[1] && p.r.shade === r.shade); if (k < 0 && parts.length >= PARTS - 5) k = 0; if (k < 0) { k = parts.length; parts.push({ r }); } return k; });
  // the made veil and shawl, and what is held: rigid, each with a finer and a coarser list
  const extra = []; let nv = order.length;
  const grid = (g, nu, us, vs, us2, vs2, kind, mesh, us3 = us2, vs3 = vs2) => {
    const at = new Map(), pick = []; const id = (i, j) => { const k = j * (nu + 1) + i; let x = at.get(k); if (x === undefined) { x = pick.length; at.set(k, x); pick.push(k); } return x; };
    const list = (U, W2) => { const o = []; for (let j = 0; j + 1 < W2.length; j++) for (let i = 0; i + 1 < U.length; i++) { const a = id(U[i], W2[j]), b = id(U[i + 1], W2[j]), c = id(U[i], W2[j + 1]), d = id(U[i + 1], W2[j + 1]); o.push(a, c, b, b, c, d); } return o; };
    const l0 = list(us, vs), l1 = list(us2, vs2), l2 = list(us3, vs3); extra.push({ kind, g, pick, l: [l0, kind === 'veil' || kind === 'mantle' ? l1 : l0, l1, l2], v0: nv, mesh }); nv += pick.length; };
  const step = (n2, s) => { const o = []; for (let i = 0; i < n2; i += s) o.push(i); o.push(n2); return o; };
  if (ward.veil) grid(ward.veil.geometry, 16, step(16, 2), step(14, 2), [0, 3, 5, 8, 11, 13, 16], [0, 2, 6, 9, 14], 'veil', ward.veil, step(16, 4), [0, 2, 6, 14]);
  if (ward.mantle) grid(ward.mantle.geometry, 16, step(16, 2), [0, 1, 2, 3, 5], [0, 3, 5, 8, 11, 13, 16], [0, 2, 5], 'mantle', ward.mantle, step(16, 4), [0, 2, 5]);
  if (ward.shawl) grid(ward.shawl.geometry, 5, [0, 2, 5], step(16, 2), [0, 5], step(16, 4), 'shawl', ward.shawl);
  for (const id of TOOLS) { const g = toolGeo(id), all = Array.from({ length: g.attributes.position.count }, (_, q) => q), i = g.index ? [...g.index.array] : all; extra.push({ kind: id, g, pick: all, l: [i, i, i, []], v0: nv }); nv += all.length; }
  for (const e of extra) { e.part = parts.length; parts.push({ kind: e.kind }); }
  const run = new Uint8Array(nv); order.forEach((v, i) => { run[i] = Math.max(0, partOf[of[v]]); }); for (const e of extra) run.fill(e.part, e.v0, e.v0 + e.pick.length);
  // (the beard's corners: left out for a shaved man)
  const beard = new Uint8Array(nv); order.forEach((v, i) => { const m = parts[run[i]].r.mat; beard[i] = /^hair/i.test(m) && isBeard(F0[v * 3 + 1], F0[v * 3 + 2], ward.head.y, ward.head.z) ? 1 : 0; });
  // (a woman's feet and shins: left out while she sits, for they lay bare on her skirt; the simple one has few folds to lie over them.  She stands and walks with them)
  let leg = null; if (woman && ward.folk.waist) { leg = new Uint8Array(nv); order.forEach((v, i) => { let k = 0; for (let e = 1; e < 4; e++) if (sw.getComponent(v, e) > sw.getComponent(v, k)) k = e; if (/^human/i.test(parts[run[i]].r.mat) && /thigh|shin|foot|toe|heel/i.test(boneName(sk.bones[si.getComponent(v, k)]))) leg[i] = 1; }); }
  const lists = L.map((l, q) => { const o = Array.from(l, (v) => now.get(v)); for (const e of extra) for (const v of e.l[q]) o.push(v + e.v0); return new Uint16Array(o); });
  const kit = { id: n.body, nv, run, parts, lists, beard, leg, woman, pivot: new Float32Array(KEYS.length * 3), height: ward.height, stride: {}, tris: lists.map((l) => l.length / 3), order: new Uint32Array(order) };
  for (const c of rig.anim.loco) kit.stride[c.n] = { v: c.v / (ward.k || 1), stride: c.stride / (ward.k || 1) };

  // the bones that hold a corner here, and some of the corners each holds
  const hold = new Map(); for (const v of order) for (let k = 0; k < 4; k++) { const w = sw.getComponent(v, k); if (w > 0.02) { const j = si.getComponent(v, k); let h = hold.get(j); if (!h) hold.set(j, (h = { j, w: 0, at: [], most: 0, v })); h.w += w; if (w > h.most) { h.most = w; h.v = v; } if (w > 0.15 && h.at.length < 60) h.at.push(v); } }
  // every bone in every pose.  The body stands at nothing, in its own size (put back between two steps: it may be somebody's)
  const root = rig.root, obj = n.obj, act = rig.anim, used = [...hold.values()], E = new Map(used.map((h) => [h.j, new Float32Array(KEYS.length * 12)])), X = extra.map(() => new Float32Array(KEYS.length * 12)), B = new THREE.Matrix4(), v = V();
  const twelve = (m, to, key, drop) => { const e = m.elements, o = key * 12; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) to[o + c * 3 + r] = e[c * 4 + r]; to[o + 10] -= drop; };
  for (let key = 0; key < KEYS.length; key++) {
    const keepP = obj.position.clone(), keepR = obj.rotation.y, par = obj.parent, s0 = root.scale.clone(), y0 = root.position.y; if (par) par.remove(obj);
    obj.position.set(0, 0, 0); obj.rotation.y = 0; root.scale.set(1, 1, 1); root.position.y = -ward.footY; root.rotation.x = 0; obj.visible = root.visible = true;
    const P = POSES[KEYS[key]], clip = act.act[CLIP[P.c]] ? CLIP[P.c] : clipReady(rig, CLIP[P.c]); unpose(rig); for (const a in act.act) act.act[a].setEffectiveWeight(a === clip ? 1 : 0); if (clip) act.act[clip].time = P.at * act.by[clip].duration; act.mixer.update(0);
    obj.updateMatrixWorld(true); strike(rig, obj, P.p); obj.updateMatrixWorld(true); const drop = P.drop ? P.drop * (ward.height / 1.75) : 0;
    (rig.bones['DEF-spine.005'] || rig.bones['DEF-spine.006']).getWorldPosition(v); kit.pivot[key * 3] = v.x; kit.pivot[key * 3 + 1] = v.y - drop; kit.pivot[key * 3 + 2] = v.z;
    for (const h of used) twelve(B.multiplyMatrices(sk.bones[h.j].matrixWorld, sk.boneInverses[h.j]).multiply(far.bindMatrix), E.get(h.j), key, drop);
    extra.forEach((e, i) => twelve(e.mesh ? e.mesh.matrixWorld : toolAt(e.kind, rig, obj, P[e.kind] ? 1 : 0, B), X[i], key, drop));
    unpose(rig); for (const a in act.act) act.act[a].setEffectiveWeight(act.w[a] || 0); root.scale.copy(s0); root.position.y = y0; obj.position.copy(keepP); obj.rotation.y = keepR; if (par) par.add(obj); yield;
  }
  // bones that move as one (fingers with the hand, the halves of an arm, the face with the head) become one: the least error first
  const off = (a, b, at, lim) => { let m = 0; lim *= lim; const s = Math.max(1, at.length / 9); for (let e = 0; e < at.length; e += s) { const i = Math.floor(e), x = F0[at[i] * 3], y = F0[at[i] * 3 + 1], z = F0[at[i] * 3 + 2]; for (let o = 0; o < a.length; o += 12) { const p = (a[o] - b[o]) * x + (a[o + 3] - b[o + 3]) * y + (a[o + 6] - b[o + 6]) * z + a[o + 9] - b[o + 9], q = (a[o + 1] - b[o + 1]) * x + (a[o + 4] - b[o + 4]) * y + (a[o + 7] - b[o + 7]) * z + a[o + 10] - b[o + 10], r = (a[o + 2] - b[o + 2]) * x + (a[o + 5] - b[o + 5]) * y + (a[o + 8] - b[o + 8]) * z + a[o + 11] - b[o + 11]; m = Math.max(m, p * p + q * q + r * r); if (m > lim) return 1e9; } } return Math.sqrt(m); };      // (every pose is asked: an arm that is still in most of them flies in one)
  const most = BONES - extra.length, into = new Map(); let live = used.slice().sort((a, b) => a.w - b.w); for (const h of live) if (!h.at.length) h.at.push(h.v);
  for (let limit = 0.004; limit < 1; limit *= 1.7) {
    for (const h of [...live]) { if (limit > 0.02 && live.length <= most) break; let best = null, bd = limit; for (const g of live) { if (g === h || g.w < h.w) continue; const d = off(E.get(h.j), E.get(g.j), h.at, bd); if (d < bd) { bd = d; best = g; } } if (best) { into.set(h.j, best.j); best.w += h.w; for (const x of h.at) if (best.at.length < 90) best.at.push(x); live = live.filter((g) => g !== h); } yield; }
    yield; if (live.length <= most && limit > 0.012) break;
  }
  const to = (j) => { while (into.has(j)) j = into.get(j); return j; }, num = new Map(live.map((h, i) => [h.j, i])), nb = (kit.nb = live.length + extra.length); kit.M = new Float32Array(KEYS.length * nb * 12); kit.turn = new Float32Array(nb);
  live.forEach((h, i) => { const nm = boneName(sk.bones[h.j]); kit.turn[i] = DEEP.test(nm) ? 1 : NECK.test(nm) ? 0.5 : 0; for (let k = 0; k < KEYS.length; k++) kit.M.set(E.get(h.j).subarray(k * 12, k * 12 + 12), (k * nb + i) * 12); });
  kit.arms = live.flatMap((h, i) => (/forearm/i.test(boneName(sk.bones[h.j])) ? [i] : []));      // (for the check alone)
  extra.forEach((e, i) => { kit.turn[live.length + i] = e.kind === 'veil' ? 1 : 0; for (let k = 0; k < KEYS.length; k++) kit.M.set(X[i].subarray(k * 12, k * 12 + 12), (k * nb + live.length + i) * 12); });
  corners(kit); const w4 = [0, 0, 0, 0], b4 = [0, 0, 0, 0];
  order.forEach((o, i) => { let q = 0; for (let k = 0; k < 4; k++) { const w = sw.getComponent(o, k); if (w <= 0.02) continue; const b = num.get(to(si.getComponent(o, k))); let f = -1; for (let e = 0; e < q; e++) if (b4[e] === b) f = e; if (f < 0) { b4[q] = b; w4[q] = 0; f = q++; } w4[f] += w; } corner(kit, i, F0[o * 3], F0[o * 3 + 1], F0[o * 3 + 2], src.normal.getX(o), src.normal.getY(o), src.normal.getZ(o), b4, w4, q); });
  extra.forEach((e, i) => { const g = e.g.attributes; b4[0] = live.length + i; w4[0] = 1; e.pick.forEach((o, k) => corner(kit, e.v0 + k, g.position.getX(o), g.position.getY(o), g.position.getZ(o), g.normal.getX(o), g.normal.getY(o), g.normal.getZ(o), b4, w4, 1)); });
  return kit;
}
function corners(k) { k.P = new Float32Array(k.nv * 3); k.N = new Int8Array(k.nv * 4); k.SI = new Uint8Array(k.nv * 4); k.SW = new Uint8Array(k.nv * 4); }
function corner(k, i, x, y, z, a, b, c, bones, w, q) {
  k.P[i * 3] = x; k.P[i * 3 + 1] = y; k.P[i * 3 + 2] = z; const l = Math.hypot(a, b, c) || 1; k.N[i * 4] = Math.round((a / l) * 127); k.N[i * 4 + 1] = Math.round((b / l) * 127); k.N[i * 4 + 2] = Math.round((c / l) * 127);
  let s = 0, m = 0, big = 0; for (let e = 0; e < q; e++) { s += w[e]; if (w[e] > w[big]) big = e; } if (!q) { k.SW[i * 4] = 255; return; } for (let e = 0; e < q; e++) { const u = Math.round((w[e] / s) * 255); k.SI[i * 4 + e] = bones[e]; k.SW[i * 4 + e] = u; m += u; } k.SW[i * 4 + big] += 255 - m;
}
function clipReady(rig, name) { const act = rig.anim; if (!act.by[name]) return act.by.idle ? 'idle' : null; const a = act.mixer.clipAction(act.by[name]); a.play(); act.act[name] = a; act.w[name] = 0; a.setEffectiveWeight(0); return name; }

// a thing of the stalls: pieces of [geometry, part's number, needed far off too], one bone, one pose
export function thingKit(id, pieces) {
  const nv = pieces.reduce((x, p) => x + p[0].attributes.position.count, 0), run = new Uint8Array(nv), near = [], far = [], kit = { id, nv, nb: 1, run, thing: true, pivot: new Float32Array(3), turn: new Float32Array(1), M: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]) }; let at = 0, parts = 0; corners(kit);
  for (const [g, part, keep] of pieces) { const p = g.attributes.position, n = g.attributes.normal, ix = g.index ? g.index.array : null, c = ix ? ix.length : p.count; for (let i = 0; i < p.count; i++) { corner(kit, at + i, p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), [0], [1], 1); run[at + i] = part; } for (let i = 0; i < c; i++) { const v = (ix ? ix[i] : i) + at; near.push(v); if (keep) far.push(v); } parts = Math.max(parts, part + 1); at += p.count; }
  const a = new Uint16Array(near), b = new Uint16Array(far); return Object.assign(kit, { parts: Array.from({ length: parts }, () => ({})), lists: [a, a, b, b], tris: [a, a, b, b].map((l) => l.length / 3) });
}

// ---------------------------------------------------------------- the one mesh
// its bones: a picture as three.js makes one for a skeleton, written by put() (nothing to do for update())
class Bones {
  constructor(n) { const w = Math.max(4, Math.ceil(Math.sqrt(n * 4) / 4) * 4); this.uuid = THREE.MathUtils.generateUUID(); this.bones = []; this.boneInverses = []; this.frame = -1; this.boneMatrices = new Float32Array(w * w * 4); this.boneTexture = new THREE.DataTexture(this.boneMatrices, w, w, THREE.RGBAFormat, THREE.FloatType); this.boneTexture.needsUpdate = true; for (let i = 15; i < this.boneMatrices.length; i += 16) this.boneMatrices[i] = 1; }
  update() {} dispose() { this.boneTexture.dispose(); }
}
const HALF = (x) => THREE.DataUtils.toHalfFloat(x);
export class Stills {
  // people, things: how many at most, vmax, tmax: corners of the largest; material: the far bodies' own (people.js farBody)
  constructor({ people = 96, things = 80, vmax = CORNERS, tmax = 460, tris = 34000, shadows = false, material } = {}) {
    this.P = people; this.cap = people + things; this.vmax = vmax; this.tmax = tmax; this.list = new Array(this.cap).fill(null); this.freeP = []; this.freeT = []; for (let i = this.cap - 1; i >= 0; i--) (i < people ? this.freeP : this.freeT).push(i);
    const n = people * vmax + things * tmax, g = (this.geo = new THREE.BufferGeometry()), A = (this.at = { position: new THREE.BufferAttribute(new Float32Array(n * 3), 3), normal: new THREE.BufferAttribute(new Int8Array(n * 4), 4, true), color: new THREE.Float16BufferAttribute(new Uint16Array(n * 3), 3), skinIndex: new THREE.BufferAttribute(new Uint16Array(n * 4), 4), skinWeight: new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true) }); for (const k in A) { A[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A[k]); }
    this.ix = new THREE.BufferAttribute(new Uint32Array(tris * 3), 1); this.ix.setUsage(THREE.DynamicDrawUsage); g.setIndex(this.ix); g.setDrawRange(0, 0); g.boundingSphere = new THREE.Sphere(V(), 1e6);
    this.sk = new Bones(people * BONES + things); const m = (this.mesh = new THREE.SkinnedMesh(g, material)); m.bindMode = 'detached'; m.bind(this.sk, new THREE.Matrix4()); m.name = 'city_stills'; m.frustumCulled = false; m.boundingSphere = g.boundingSphere; m.receiveShadow = true; m.castShadow = shadows; m.raycast = () => {};
    this.tris = 0; this.shown = 0; this.stat = { made: 0 };
  }
  // the first corner, the first bone of a place in the list
  v0(i) { return i < this.P ? i * this.vmax : this.P * this.vmax + (i - this.P) * this.tmax; }
  b0(i) { return i < this.P ? i * BONES : this.P * BONES + (i - this.P); }
  // one more: kit, his look (city_rules.js randomLook) or a thing's colours [[r, g, b], ...]; tools: { fan: rgb, cloth: rgb, ware: rgb }
  add(kit, look, tools = {}) {
    const free = kit.thing ? this.freeT : this.freeP; if (!free.length || kit.nv > (kit.thing ? this.tmax : this.vmax)) return null; const i = free.pop(), keep = new Uint8Array(kit.parts.length), C = new Float32Array(kit.parts.length * 3), rgb = [0, 0, 0]; let wide = 1, tall = 1;
    if (kit.thing) look.forEach((c, k) => { if (k >= kit.parts.length || !c) return; keep[k] = 1; for (let q = 0; q < 3; q++) C[k * 3 + q] = c[q]; });
    else {
      const o = wornOf(look, kit.woman); wide = look.tall * look.wide; tall = look.tall;
      kit.parts.forEach((p, k) => {
        if (p.r) keep[k] = runDress(p.r, look, o, rgb);
        else { const c = p.kind === 'veil' || p.kind === 'mantle' ? kit.woman && o.hd : p.kind === 'shawl' ? !kit.woman && look.shawl && o.up : tools[p.kind]; keep[k] = c ? 1 : 0; if (c) { rgb[0] = c[0]; rgb[1] = c[1]; rgb[2] = c[2]; } }
        for (let q = 0; q < 3; q++) C[k * 3 + q] = Math.min(1, rgb[q]);
      });
      // (a body with a shawl or veil of its own needs none of the made ones)
      const own = (re) => kit.parts.some((p) => p.r && re.test(p.r.mat)); kit.parts.forEach((p, k) => { if (((p.kind === 'veil' || p.kind === 'mantle') && own(/^veil/i)) || (p.kind === 'shawl' && own(/^(uttariya|shawl)/i))) keep[k] = 0; });
    }
    // his corners into their place, his colours in them
    const A = this.at, v0 = this.v0(i), b0 = this.b0(i), n = kit.nv; A.position.array.set(kit.P, v0 * 3); A.normal.array.set(kit.N, v0 * 4); A.skinWeight.array.set(kit.SW, v0 * 4); const S = A.skinIndex.array, H = A.color.array, half = Array.from(C, HALF);
    for (let v = 0; v < n; v++) { const r = kit.run[v] * 3, c = (v0 + v) * 3; H[c] = half[r]; H[c + 1] = half[r + 1]; H[c + 2] = half[r + 2]; } for (let v = 0; v < n * 4; v++) S[v0 * 4 + v] = kit.SI[v] + b0; for (const k in A) { A[k].addUpdateRange(v0 * A[k].itemSize, n * A[k].itemSize); A[k].needsUpdate = true; }
    const lists = kit.lists.map((l) => { const o = []; for (let t = 0; t < l.length; t += 3) { const k = keep[kit.run[l[t]]]; if (!k || (k === 2 && kit.beard[l[t]])) continue; o.push(l[t], l[t + 1], l[t + 2]); } return new Uint16Array(o); });
    const x = { i, v0, b0, kit, lists, lod: -1, wide, tall, colours: C }; this.list[i] = x; this.stat.made++; return x;
  }
  remove(x) { if (x && this.list[x.i] === x) { this.list[x.i] = null; if (x.lod >= 0) this.dirty = true; x.lod = -1; (x.i < this.P ? this.freeP : this.freeT).push(x.i); } }
  // his place (metres from the mesh), turn, the two poses he is between, how far his head is turned
  put(x, px, py, pz, yaw, a, b, k, head) {
    if (x.kit.leg) this.seat(x, SITS[a] && SITS[b]);
    const K = x.kit, M = K.M, nb = K.nb, D = this.sk.boneMatrices, c = Math.cos(yaw), s = Math.sin(yaw), w = x.wide, h = x.tall, ca = a * nb * 12, cb = b * nb * 12, P = K.pivot, hx = P[a * 3] + (P[b * 3] - P[a * 3]) * k, hz = P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * k; let o = x.b0 * 16;
    for (let j = 0; j < nb; j++) {
      const t = K.turn[j] * head, tc = t ? Math.cos(t) : 1, ts = t ? Math.sin(t) : 0;
      for (let q = 0; q < 4; q++) {
        const u = ca + (j * 4 + q) * 3, v = cb + (j * 4 + q) * 3; let X = M[u] + (M[v] - M[u]) * k, Z = M[u + 2] + (M[v + 2] - M[u + 2]) * k; const Y = M[u + 1] + (M[v + 1] - M[u + 1]) * k;
        if (t) { const e = q === 3 ? hx : 0, f = q === 3 ? hz : 0, g = X - e, i = Z - f; X = e + g * tc + i * ts; Z = f + i * tc - g * ts; }
        X *= w; Z *= w; D[o] = X * c + Z * s; D[o + 1] = Y * h; D[o + 2] = Z * c - X * s; if (q === 3) { D[o] += px; D[o + 1] += py; D[o + 2] += pz; } o += 4;
      }
    }
    this.moved = true;
  }
  // a woman who sits: her lists without feet and shins
  seat(x, v) {
    if ((x.sits || false) === v) return; x.sits = v; if (x.lod >= 0) this.dirty = true;
    if (v && !x.sitting) x.sitting = x.lists.map((l) => { const o = [], g = x.kit.leg; for (let t = 0; t < l.length; t += 3) if (!(g[l[t]] || g[l[t + 1]] || g[l[t + 2]])) o.push(l[t], l[t + 1], l[t + 2]); return new Uint16Array(o); });
  }
  // which of its lists each shows (-1: not drawn); the one list of triangles is written again when something changed
  set(x, lod) { if (x.lod !== lod) { x.lod = lod; this.dirty = true; } }
  end() {
    if (this.moved) { this.moved = false; this.sk.boneTexture.needsUpdate = true; } if (!this.dirty) return; this.dirty = false; const I = this.ix.array; let n = 0, shown = 0;
    for (let i = 0; i < this.cap; i++) { const x = this.list[i]; if (!x || x.lod < 0) continue; const l = (x.sits ? x.sitting : x.lists)[x.lod], b = x.v0; if (n + l.length > I.length) break; for (let q = 0; q < l.length; q++) I[n++] = l[q] + b; shown++; }
    this.ix.clearUpdateRanges(); this.ix.addUpdateRange(0, n); this.ix.needsUpdate = true; this.geo.setDrawRange(0, n); this.tris = n / 3; this.shown = shown; this.mesh.visible = n > 0;
  }
  dispose() { if (this.mesh.parent) this.mesh.parent.remove(this.mesh); this.geo.dispose(); this.sk.dispose(); }
}
