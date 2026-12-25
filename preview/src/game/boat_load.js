// What the boat he rows carries (params.boat_ride.load of a goal, boat.js): { "kind": "pots", "count": 9, "from": "set_pots" }.  One mesh, one draw,
// laid into the boat's own frame (x across, z to the bow, y from its keel): a child of the boat's look, gone when he lands.  from: what stood on the bank
// and is now aboard; it is not shown there meanwhile.  The kinds and their places are plain numbers: test_boat_loads.mjs reads them without a browser.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const FLOOR = 0.2;          // (the boat's floor, prop_plain.js boat; its three benches are at z -0.9, 0 and 0.9)
// r: half its width, half: half its length, most: so many have room, at: its outline low down, [across, along, up from the floor].  places: [x, z, turn]
const ring = (r, y) => Array.from({ length: 16 }, (_, i) => [Math.sin(i * Math.PI / 8) * r, Math.cos(i * Math.PI / 8) * r, y]);
export const LOADS = {
  pots: { r: 0.15, half: 0.15, at: [...ring(0.087, 0.01), ...ring(0.151, 0.136), ...ring(0.137, 0.248)], most: 10, places: [[-0.31, -0.62], [0, -0.6], [0.31, -0.62], [-0.31, 0.62], [0, 0.6], [0.31, 0.62], [-0.155, -1.18], [0.155, -1.18], [0.155, 1.18], [-0.155, 1.18]] },
  goats: { r: 0.17, half: 0.5, at: [[-0.09, -0.36, 0], [0.09, -0.36, 0], [-0.09, 0.36, 0], [0.09, 0.36, 0]], most: 4, places: [[-0.19, -0.84, 0.05], [0.19, 0.82, -0.05], [0.19, -0.8, 3.1], [-0.19, 0.86, 0.06]] },
};
export const places = (kind, n) => LOADS[kind].places.slice(0, n);
// who goes with him sits: one behind the other, the third and fourth before him (the boat is too narrow for two)
export const SEATS = [[0, -0.55], [0, -1.1], [0, 0.65], [0, 1.2]], SEAT_Y = FLOOR + 0.1;          // (the cloth hangs a hand's breadth below the hips)

function lay(kind, n, one) {          // the same shape at every place, in one list: the first k of them are drawn by a shorter list (a pot breaks)
  const all = places(kind, n).map(([x, z, a = 0]) => one.clone().rotateY(a).translate(x, FLOOR, z)), g = mergeGeometries(all, false); for (const q of all) q.dispose();
  const m = new THREE.Mesh(g); m.name = 'boat_load'; m.castShadow = m.receiveShadow = true; m.raycast = () => {}; const per = (g.index ? g.index.count : g.attributes.position.count) / all.length;
  return { mesh: m, n: all.length, left(k) { g.setDrawRange(0, per * Math.max(0, Math.min(all.length, k))); }, dispose() { m.removeFromParent(); g.dispose(); } };
}
// a beast as it stands at this moment, its skin laid down as a plain shape: it stands still in the boat and costs no bones
function still(o, low) {
  let s = null; o.updateMatrixWorld(true); o.traverse((c) => { if (c.isSkinnedMesh && (!s || /_LOD1(_\d+)?$/.test(c.name) === low)) s = c; }); if (!s) return null;
  const g = s.geometry, P = g.attributes.position, Q = g.attributes.normal, pos = new Float32Array(P.count * 3), nor = new Float32Array(P.count * 3), a = new THREE.Vector3(), b = new THREE.Vector3(); s.skeleton.update();
  for (let i = 0; i < P.count; i++) {
    s.applyBoneTransform(i, a.fromBufferAttribute(P, i)); s.applyBoneTransform(i, b.fromBufferAttribute(P, i).addScaledVector(nor3.fromBufferAttribute(Q, i), 0.01)); a.applyMatrix4(s.matrixWorld); b.applyMatrix4(s.matrixWorld).sub(a).normalize();
    a.toArray(pos, i * 3); b.toArray(nor, i * 3);
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (g.attributes.uv) out.setAttribute('uv', g.attributes.uv.clone()); if (g.index) out.setIndex(g.index.clone());
  return { g: out, mat: s.material };
}
const nor3 = new THREE.Vector3();
// a promise: the model of a beast may still be on its way
export async function makeLoad(kind, count, hc, low) {
  const K = LOADS[kind]; if (!K) return null; const n = Math.max(1, Math.min(K.most, count || 1)), P = await import('./prop_plain.js');
  if (kind === 'pots') { const q = []; P.SHAPES.jar(q, 0, 0); const one = mergeGeometries(q, false).scale(0.72, 0.8, 0.72), L = lay(kind, n, one); L.mesh.material = P.plainMat; one.dispose(); return L; }
  const { makeHorse } = await import('./player/mount.js'), src = await P.animal('goat', hc), h = makeHorse(src); h.mixer.update(0.4); const s = still(h.o, low); if (!s) return null;
  const L = lay(kind, n, s.g); L.mesh.material = s.mat; s.g.dispose(); return L;
}
