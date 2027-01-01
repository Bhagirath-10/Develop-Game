// Seven arrows in the dog's mouth (ch01_ekalavya, the picture everybody knows): seven reed shafts stand out between his jaws, he is
// quiet and not hurt.  They are there while the flag of the mission is true, and go one by one as the boy draws them out (the counter
// of the good rounds of params.hands).  One mesh of some 300 triangles on the bone of the head, one draw, only while it is asked for.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const FLAG = 'ch01_ekalavya.arrows', OUT = 'arrows_out', N = 7, MOUTH = [0, 0.115, 0.012];          // (the bone runs along y to the nose, z is down)
let geo = null, mat = null;
function arrow(i) {
  const a = (i - 3) * 0.12, b = [0, 0.09, -0.07, 0.05, -0.05, 0.1, -0.02][i], L = 0.5 + 0.03 * (i % 3), parts = [];
  const put = (g, c) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, C = new Float32Array(n * 3); for (let k = 0; k < n; k++) c.toArray(C, k * 3); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); q.deleteAttribute('uv'); parts.push(q); };
  const s = new THREE.CylinderGeometry(0.0055, 0.0055, L, 5, 1, true); s.translate(0, L / 2, 0); put(s, new THREE.Color(0x9b7a4a));
  for (const t of [0, Math.PI / 2]) { const f = new THREE.BoxGeometry(0.036, 0.1, 0.003); f.rotateY(t); f.translate(0, L - 0.07, 0); put(f, new THREE.Color(0xe9e2d0)); }
  const g = mergeGeometries(parts); g.rotateZ(-a); g.rotateX(b); g.translate(a * 0.09, 0, b * 0.05); return g;
}
export function dogArrows(g, n) {
  const F = g.flags.get(FLAG) === true, c = g.runner && g.runner.ctx, left = F ? Math.max(1, N - 2 * ((c && c.counters && c.counters.get(OUT)) || 0)) : 0;
  if (!left) { if (n.mouthArrows) { n.mouthArrows.removeFromParent(); n.mouthArrows = null; } return; }
  if (!n.mouthArrows) {
    const m = n.animal && n.animal.m[0], head = m && m.o.getObjectByName('head'); if (!head) return;
    if (!geo) { geo = mergeGeometries(Array.from({ length: N }, (_, i) => arrow([3, 1, 5, 0, 6, 2, 4][i]))); mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }); }
    n.mouthArrows = new THREE.Mesh(geo.clone(), mat); n.mouthArrows.name = 'seven_arrows'; n.mouthArrows.frustumCulled = false; n.mouthArrows.position.set(...MOUTH); head.add(n.mouthArrows);
  }
  n.mouthArrows.geometry.setDrawRange(0, (geo.attributes.position.count / N) * left);
}
