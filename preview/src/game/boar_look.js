// The wild boar of the hunt (ch01_ekalavya) has no model of its own: it was a dark calf.  From the calf's body: broad and low, the head
// big and carried low, a short tail, and two tusks, a snout and a comb of bristles.  Two small meshes (some 200 triangles) on its bones,
// and five bones moved after its walk is set; nothing for any other beast.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const WIDE = 1.42, LOW = 0.94, NECK = 0.5, HEAD = -0.16, BIG = 1.28, TAIL = 0.42;
let face = null, comb = null, mat = null;
const dye = (g, hex) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, C = new Float32Array(n * 3), c = new THREE.Color(hex); for (let i = 0; i < n; i++) c.toArray(C, i * 3); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); q.deleteAttribute('uv'); return q; };
function build() {          // (a bone of the head and of the back: y runs ahead, z is down)
  const P = [], B = [];
  for (const s of [-1, 1]) { const t = new THREE.ConeGeometry(0.014, 0.11, 6); t.rotateX(-Math.PI / 2 + 0.35); t.rotateY(s * 0.5); t.translate(s * 0.05, 0.215, -0.015); P.push(dye(t, 0xe8dfc8)); }
  const n = new THREE.CylinderGeometry(0.042, 0.05, 0.05, 10); n.translate(0, 0.262, 0.004); P.push(dye(n, 0x6a4a42));
  for (let i = 0; i < 15; i++) { const k = i / 14, h = 0.075 + 0.075 * Math.sin(Math.PI * Math.min(1, 0.25 + k * 0.8)), c = new THREE.ConeGeometry(0.03, h, 4); c.scale(0.45, 1, 1.5); c.rotateX(-Math.PI / 2 - 0.55); c.translate(0, -0.32 + 0.78 * k, -0.17 - h * 0.3); B.push(dye(c, i % 3 ? 0x241a14 : 0x3a2a1e)); }
  face = mergeGeometries(P); comb = mergeGeometries(B); mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
}
export function boarLook(n) {
  const m = n.animal && n.animal.m && n.animal.m[0]; if (!m) return; let L = n.boar;
  if (!L || L.o !== m.o) {
    const b = Object.fromEntries(['neck1', 'head', 'tail1', 'spine'].map((k) => [k, m.o.getObjectByName(k)])); L = n.boar = { o: m.o, b, set: new Map(), no: !b.neck1 || !b.head || !b.tail1 || !b.spine }; if (L.no) return; if (!face) build();
    for (const [k, g] of [['head', face], ['spine', comb]]) { const x = new THREE.Mesh(g, mat); x.name = 'boar_' + k; x.frustumCulled = false; b[k].add(x); } const s = m.o.scale.x; m.o.scale.set(s * WIDE, s * LOW, s); }
  if (L.no) return; const b = L.b; for (const [x, r] of [[b.neck1, NECK], [b.head, HEAD]]) { const w = L.set.get(x); if (w && w.equals(x.quaternion)) continue; x.rotateX(r); L.set.set(x, x.quaternion.clone()); }          // (the walk writes a bone only when it moves)
  b.head.scale.setScalar(BIG); b.tail1.scale.setScalar(TAIL);
}
