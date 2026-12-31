// A mission puts things down far ahead of him: the tree at the end of the road, a fire's ring of sand.  Half a kilometre away each was a draw or five in every picture for less than two
// points of it.  On a phone a part of such a thing is not drawn while it is a speck: its width and its height in the picture, one times the other, under LEAST points (375 points a
// radian).  What shines (a flame, a lamp) stays: a light is seen from far.
import * as THREE from 'three';
const LEAST = 3, NEAR = 120, EVERY = 0.5, _b = new THREE.Box3(), _c = new THREE.Vector3(), _s = new THREE.Vector3();
const shines = (m) => !m || Array.isArray(m) || m.transparent || m.isShaderMaterial || m.isPointsMaterial || m.isMeshBasicMaterial || (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0);
const plain = (o) => o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !o.isBatchedMesh && !o.userData.coming && !shines(o.material);
// is this mesh a speck for an eye at `cam`?
export function speck(o, cam, slack = 1) {
  const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); _b.copy(g.boundingBox).applyMatrix4(o.matrixWorld); _b.getCenter(_c); const d = Math.max(1, _c.distanceTo(cam)); if (d < NEAR) return false;
  _b.getSize(_s); const w = Math.hypot(_s.x, _s.z), k = 375 / d; return w * k * (_s.y + w * Math.abs(cam.y - _c.y) / d) * k < LEAST * slack;
}
export class Specks {
  constructor() { this.t = 0; this.n = 0; }
  tick(props, cam, dt) {
    if ((this.t -= dt) > 0) return; this.t = EVERY; let n = 0;
    for (const p of props) if (p.obj) p.obj.traverse((o) => { const had = !!o.userData.speck; if (!had && (o.layers.mask !== 1 || !plain(o))) return; const now = plain(o) && speck(o, cam, had ? 1.2 : 1); if (now) n++; if (now !== had) { o.userData.speck = now; o.layers.mask = now ? 0 : 1; } });
    this.n = n;
  }
}
