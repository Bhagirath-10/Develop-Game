// The soft dark where a thing meets the ground: under jars, baskets, troughs, carts, wheels and the animals of the street.
// Without it they looked laid on a picture of the ground.  No draw of their own: the patches
// under people's feet (crowd.js drawFeet, just before this) go into the same list, two triangles each.
//   the things of the streets    put down once in every eight metres he walks (life.js NearProps.update)
//   what may move                a mission's things and the animals: they are asked where they are before every picture
import * as THREE from 'three';

const MOST = 128, FAR = 32, LOW = 0.4;          // patches, metres from the camera, how far up a thing's foot reaches
const still = [], moving = new Set(), known = new WeakSet(); let list = null, count = 0;
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _b = new THREE.Box3(), _i = new THREE.Matrix4();

// the foot of a thing in its own space: the ground it covers within LOW metres of its lowest point; null: too big, flat or nothing
export function footOf(o) {
  o.updateMatrixWorld(true); _i.copy(o.matrixWorld).invert(); const all = new THREE.Box3(), low = new THREE.Box3(), each = (fn) => o.traverse((m) => {
    const a = m.isMesh && m.visible && !m.isSprite && m.geometry && m.geometry.attributes.position; if (!a) return; _m.multiplyMatrices(_i, m.matrixWorld); const n = a.count, k = Math.max(1, Math.floor(n / 1500)); for (let i = 0; i < n; i += k) fn(_p.fromBufferAttribute(a, i).applyMatrix4(_m));
  });
  each((p) => all.expandByPoint(p)); if (all.isEmpty()) return null; const floor = all.min.y; each((p) => { if (p.y < floor + LOW) low.expandByPoint(p); });
  const w = low.max.x - low.min.x, d = low.max.z - low.min.z; if (all.max.y - floor < 0.1 || w > 5 || d > 5 || w * d < 0.004) return null;
  return { x: (low.min.x + low.max.x) / 2, z: (low.min.z + low.max.z) / 2, y: floor, w: w * 1.3 + 0.16, d: d * 1.3 + 0.16 };
}
// several who lie there under their cloths are one thing: each has his own patch, a hand's breadth wider than he (one for all lay on the bare grass between them).
// Two may lie head to feet, so they are told apart by their corners: a sheet has 156 triangles (game/prop_plain.js shroud).  The patch is on the ground, a hair under the hem: over it the hem was grey
const COVERED = /^plain:.*(dead_covered|fallen_towns)/, SHEET = 156 * 3;
export function feetApart(o) {
  o.updateMatrixWorld(true); _i.copy(o.matrixWorld).invert(); const L = [], m = o.children.find((c) => c.isMesh), a = m && m.geometry.attributes.position; if (!a || a.count % SHEET) return footOf(o); _m.multiplyMatrices(_i, m.matrixWorld);
  for (let i = 0; i < a.count; i++) { if (i % SHEET === 0) L.push(new THREE.Box3()); L[L.length - 1].expandByPoint(_p.fromBufferAttribute(a, i).applyMatrix4(_m)); }
  return L.map((b) => ({ x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2, y: b.min.y - 0.032, w: b.max.x - b.min.x + 0.4, d: b.max.z - b.min.z + 0.4 }));
}
const patch = (m, F, out) => out.copy(m).multiply(_i.compose(_p.set(F.x, F.y + 0.025, F.z), _q.identity(), _s.set(F.w, 1, F.d)));
// the things of the streets anew: { matrix, foot } each
export function stillShade(things) { still.length = 0; for (const t of things) if (t.foot && still.length < MOST) still.push(patch(t.matrix, t.foot, new THREE.Matrix4())); }
// a thing that may be moved (a mission's cart, a jar): held weakly, it goes with it
export function shadeUnder(o) { if (o && !known.has(o)) { known.add(o); moving.add({ ref: new WeakRef(o), foot: undefined }); } return o; }

// The soft patch of one who lies: along him from head to feet.  It hung at his feet, round, as under one who stands, and he
// seemed to float.  As he goes over it goes with him, and who gets up has the round one again.  None under who is carried or
// lies on the arrows.  (A rider's is his horse's: player/riding.js.)
const _u = new THREE.Vector3(), _f = new THREE.Vector3(), _k = new THREE.Vector3(), _qa = new THREE.Quaternion(), _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), UPWARD = new THREE.Vector3(0, 1, 0);
export function patchUnder(n, none) {
  const rig = n.rig, m = rig.contact, root = rig.root, o = n.obj, D = m.userData; if (rig.worn || root.parent !== o) return;
  if (!D.lies && Math.abs(root.rotation.x) < 0.02 && Math.abs(o.rotation.z) < 0.02) return;
  if (!D.lies) D.lies = { p: m.position.clone(), s: m.scale.clone() };
  _u.copy(UPWARD).applyQuaternion(root.quaternion).applyQuaternion(o.quaternion); const lie = Math.min(1, Math.hypot(_u.x, _u.z));
  if (lie < 0.02) { m.position.copy(D.lies.p); m.scale.copy(D.lies.s); m.quaternion.identity(); D.lies = null; return; }
  const H = n.height || 1.75, wide = none ? 0 : 1;
  o.updateMatrix(); root.updateMatrix(); _m1.multiplyMatrices(o.matrix, root.matrix); _f.set(0, rig.footY || 0, 0).applyMatrix4(_m1);
  _f.x += _u.x * H * 0.5; _f.z += _u.z * H * 0.5; _f.y = o.position.y + (n._lie ? -0.17 : 0.03);          // (a beaten man is laid 20 cm up, half his thickness: game/solid.js)
  if (!n._lie || n._lie.lean) _u.y = 0; _u.normalize(); if (_u.y) _f.y += _u.y * H * 0.5; _k.crossVectors(UPWARD, _u).normalize(); _qa.setFromRotationMatrix(_m2.makeBasis(_k, _k.clone().cross(_u).negate(), _u));          // (on a slope it lies as he does)
  _m2.compose(_f, _qa, _k.set(wide * (0.75 + 0.25 * lie) || 1e-4, 1, wide * (0.62 + (H - 0.2) * lie) || 1e-4));
  _m1.invert().multiply(_m2).decompose(m.position, m.quaternion, m.scale);
}

function make(feet) {
  list = new THREE.InstancedMesh(feet.geometry, feet.material, MOST); list.name = 'ground_shade'; list.frustumCulled = false; list.renderOrder = feet.renderOrder; list.raycast = () => {}; list.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
}
const near = (e, c) => Math.hypot(e[12] - c.x, e[14] - c.z) < FAR;
// before every picture (look.js)
export function drawShade(scene, cam) {
  const feet = cam && scene.children.find((o) => o.name === 'feet_patches'); if (!feet || !feet.visible) { if (list) list.visible = false; return; } const c = _s.setFromMatrixPosition(cam.matrixWorld).clone(); let n = 0; const put = (m) => { if (n < MOST) list.setMatrixAt(n++, m); };
  if (!list) make(feet); for (let i = 0; i < feet.count; i++) { feet.getMatrixAt(i, _m); put(_m); } feet.visible = false; for (const m of still) if (near(m.elements, c)) put(m);
  for (const x of moving) {
    const o = x.ref.deref(); if (!o) { moving.delete(x); continue; } if (!near(o.matrixWorld.elements, c)) continue;
    let up = o, shown = true; while (up && !up.isScene) { if (!up.visible) shown = false; up = up.parent; } if (!shown || up !== scene) continue;
    if (x.foot === undefined || (x.foot === null && !x.again)) { x.again = x.foot === null; x.foot = COVERED.test(o.name) ? feetApart(o) : footOf(o); } if (x.foot) for (const F of Array.isArray(x.foot) ? x.foot : [x.foot]) put(patch(o.matrixWorld, F, _m));
  }
  if (list.parent !== scene) { scene.add(list); list.updateMatrixWorld(true); } count = n; list.count = n; list.visible = n > 0; if (n) list.instanceMatrix.needsUpdate = true;
}
export const shadeState = () => ({ patches: count, still: still.length, moving: moving.size });
