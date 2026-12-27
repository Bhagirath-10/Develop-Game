// Where a thing carried on the head stands: on the hair, the veil or the turban of this body, measured from its own
// meshes (the bodies differ by several centimetres there; one number for all left the water pots a hand's width in the
// air).  The place is kept in the head bone's own frame, so it goes with the head when it nods, turns or walks.
import * as THREE from 'three';

const SEAT = 0.012;                          // the cloth ring sinks into the hair this much
const seats = new Map();                     // the head's meshes (their geometries) -> the seat in the head bone's frame
const _v = new THREE.Vector3(), _up = new THREE.Vector3(), _m = new THREE.Matrix4();
const HEAD = 'DEF-spine.006', ON = /^(human|hair|haircap|turban|veil)/i, OFF = /far_body|brow|lash|beard|moustache|eye|high-poly|feather/i;

function headParts(rig) {
  const out = [];
  rig.root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.skeleton || OFF.test(o.name)) return;
    const mat = (Array.isArray(o.material) ? o.material[0] : o.material) || {};
    if (OFF.test(mat.name || '') || !(ON.test(o.name) || ON.test(mat.name || ''))) return;
    out.push(o);
  });
  return out;
}
export function seatOf(rig) {
  const parts = headParts(rig); const key = parts.map((o) => o.geometry.uuid).join();
  if (seats.has(key)) return seats.get(key);
  let best = -1e9; const pts = [], top0 = new THREE.Vector3(0, 1, 0);
  for (const o of parts) {
    const i = o.skeleton.bones.findIndex((b) => b && b.name.replace(/[^\w]/g, '') === HEAD.replace(/[^\w]/g, '')); if (i < 0) continue;
    _m.multiplyMatrices(o.skeleton.boneInverses[i], o.bindMatrix);                 // the mesh as it is bound, seen from the head bone
    _up.set(0, 1, 0).transformDirection(_m); top0.copy(_up);
    const p = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
    for (let v = 0; v < p.count; v++) {
      let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(v, k) === i) w += sw.getComponent(v, k); if (w < 0.6) continue;
      _v.fromBufferAttribute(p, v).applyMatrix4(_m); const h = _v.dot(_up); if (h > best) best = h; if (h > best - 0.03) pts.push([h, _v.x, _v.y, _v.z]);
    }
  }
  let s = null;
  if (pts.length) {
    // the ring lies on the crown's upper 2 cm: its middle, at the height of the top
    const top = pts.filter((q) => q[0] > best - 0.02), c = new THREE.Vector3(); for (const q of top) c.add(_v.set(q[1], q[2], q[3])); c.divideScalar(top.length);
    s = c.addScaledVector(_up, best - c.dot(_up) - SEAT); s.up = top0;
  }
  seats.set(key, s); return s;
}
// the seat in the world now (the head as it is posed)
export function seatAt(rig, out) {
  const s = seatOf(rig), b = rig.bones[HEAD]; if (!s || !b) return null;
  b.updateWorldMatrix(true, false); return out.copy(s).applyMatrix4(b.matrixWorld);
}
// put it there at once, upright, before the first pose (someone far away is not posed every frame)
export function seatOn(mesh, rig, scale = 1) {
  const s = seatOf(rig); if (!s) { mesh.position.set(0, 0.17 / scale, 0); return; }
  mesh.position.copy(s); mesh.quaternion.setFromUnitVectors(_v.set(0, 1, 0), s.up);
}
