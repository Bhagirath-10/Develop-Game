// The soft dark where a thing meets the ground: under jars, baskets, troughs, carts, wheels and the animals of the street.
// Without it they looked laid on a picture of the ground.  One draw for all of them, two triangles each, as the patches
// under people's feet are (crowd.js drawFeet).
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
const patch = (m, F, out) => out.copy(m).multiply(_i.compose(_p.set(F.x, F.y + 0.025, F.z), _q.identity(), _s.set(F.w, 1, F.d)));
// the things of the streets anew: { matrix, foot } each
export function stillShade(things) { still.length = 0; for (const t of things) if (t.foot && still.length < MOST) still.push(patch(t.matrix, t.foot, new THREE.Matrix4())); }
// a thing that may be moved (a mission's cart, a jar): held weakly, it goes with it
export function shadeUnder(o) { if (o && !known.has(o)) { known.add(o); moving.add({ ref: new WeakRef(o), foot: undefined }); } return o; }

function make() {
  const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), r = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  r.addColorStop(0, 'rgba(0,0,0,0.8)'); r.addColorStop(0.5, 'rgba(0,0,0,0.62)'); r.addColorStop(0.78, 'rgba(0,0,0,0.22)'); r.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r; c.fillRect(0, 0, S, S);
  const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0.62, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  list = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, MOST); list.name = 'ground_shade'; list.frustumCulled = false; list.renderOrder = -4; list.raycast = () => {}; list.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
}
const near = (e, c) => Math.hypot(e[12] - c.x, e[14] - c.z) < FAR;
// before every picture (look.js)
export function drawShade(scene, cam) {
  if (!cam) return; const c = _s.setFromMatrixPosition(cam.matrixWorld).clone(); let n = 0; const put = (m) => { if (n < MOST) list.setMatrixAt(n++, m); };
  if (!list) make(); for (const m of still) if (near(m.elements, c)) put(m);
  for (const x of moving) {
    const o = x.ref.deref(); if (!o) { moving.delete(x); continue; } if (!near(o.matrixWorld.elements, c)) continue;
    let up = o, shown = true; while (up && !up.isScene) { if (!up.visible) shown = false; up = up.parent; } if (!shown || up !== scene) continue;
    if (x.foot === undefined || (x.foot === null && !x.again)) { x.again = x.foot === null; x.foot = footOf(o); } if (x.foot) put(patch(o.matrixWorld, x.foot, _m));
  }
  if (list.parent !== scene) { if (!n) return; scene.add(list); list.updateMatrixWorld(true); } count = n; list.count = n; list.visible = n > 0; if (n) list.instanceMatrix.needsUpdate = true;
}
export const shadeState = () => ({ patches: count, still: still.length, moving: moving.size });
