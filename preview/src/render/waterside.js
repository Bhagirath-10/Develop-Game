// The edge of a built tile's river.  The tile's water is a flat ribbon that ends in a straight line some metres before
// the bank; the land's own sheet of water (land/terrain.js) lies under it everywhere and goes on to the bank and past
// the tile.  One sheet beside two showed as a hard line through the water, light on one side and dark on the other:
// the ribbon thins out to nothing at its shore, and at a tile's border where no built tile goes on with it.
import * as THREE from 'three';
import { positions } from './bvh.js';
import { WATER_Y } from '../land/spec.js';

const LOOKS = new Map();
// mesh: the tile's water; goesOn(dx, dy): is the square beside it built?  Its corners get a colour (white) with how much
// of the water shows; water at other heights (tanks, wells) stays whole.
export function softShore(mesh, goesOn = () => false, size = 1000) {
  const g = mesh.geometry, I = g.index && g.index.array; if (!I) return;
  mesh.updateMatrix(); const P = positions(g), v = new THREE.Vector3(), n = P.length / 3, key = new Array(n), at = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { v.fromArray(P, i * 3).applyMatrix4(mesh.matrix).toArray(at, i * 3); key[i] = Math.round(v.x * 10) + ',' + Math.round(v.z * 10); }
  const sides = new Map(), low = (i) => Math.abs(at[i * 3 + 1] - WATER_Y) < 0.1;
  for (let k = 0; k < I.length; k += 3) for (let e = 0; e < 3; e++) { const a = I[k + e], b = I[k + (e + 1) % 3]; if (!low(a) || !low(b)) continue; const id = key[a] < key[b] ? key[a] + '|' + key[b] : key[b] + '|' + key[a], s = sides.get(id); if (s) s.n++; else sides.set(id, { n: 1, a, b }); }
  // a side of one triangle only is the edge of the water, unless the next tile's water goes on there
  const on = (a, b, c, to) => Math.abs(at[a * 3 + c] - to) < 0.3 && Math.abs(at[b * 3 + c] - to) < 0.3, edge = new Set();
  for (const { n: used, a, b } of sides.values()) {
    if (used > 1) continue;
    if ((on(a, b, 0, 0) && goesOn(-1, 0)) || (on(a, b, 0, size) && goesOn(1, 0)) || (on(a, b, 2, 0) && goesOn(0, -1)) || (on(a, b, 2, -size) && goesOn(0, 1))) continue;
    edge.add(key[a]); edge.add(key[b]);
  }
  if (!edge.size) return;
  const out = (i) => (on(i, i, 0, 0) && !goesOn(-1, 0)) || (on(i, i, 0, size) && !goesOn(1, 0)) || (on(i, i, 2, 0) && !goesOn(0, -1)) || (on(i, i, 2, -size) && !goesOn(0, 1));
  const col = new Uint8Array(n * 4).fill(255); for (let i = 0; i < n; i++) if (low(i) && (edge.has(key[i]) || out(i))) col[i * 4 + 3] = 0;
  g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  const from = mesh.material; let m = LOOKS.get(from);
  if (!m) { m = from.clone(); m.vertexColors = true; m.onBeforeCompile = from.onBeforeCompile; m.customProgramCacheKey = from.customProgramCacheKey; LOOKS.set(from, m); }
  mesh.material = m;
}
