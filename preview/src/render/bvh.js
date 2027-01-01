// The BVH of a tile's ground and collider (three-mesh-bvh: the walking rays, the ground height, the camera) built in a
// worker (src/workers/bvh.worker.js), so the main thread keeps drawing the title and taking input while a tile comes
// in.  Where a worker cannot be made (or fails), the BVH is built on the main thread as before.
import { MeshBVH } from 'three-mesh-bvh';
import WORKER_SRC from '../workers/bvh.worker.gen.txt';

// triangles in one box at the most.  Measured on the town by the palace (592 000 triangles): with 24 a ray takes as long as with 10 (5.4 us), and the boxes are 2.7 MB, not 5.7
export const LEAF = 24, TREE = { maxLeafTris: LEAF };
let worker = null, failed = false, nextId = 1;
const jobs = new Map();
function getWorker() {
  if (worker || failed) return worker;
  try {
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
    worker = new Worker(url);
    worker.onmessage = ({ data }) => { const j = jobs.get(data.id); if (j) { jobs.delete(data.id); j(data); } };
    worker.onerror = (e) => { failed = true; worker = null; for (const [id, j] of jobs) { jobs.delete(id); j({ error: 'worker: ' + (e.message || e) }); } };
  } catch { failed = true; worker = null; }
  return worker;
}

// a copy of the positions as plain x y z floats (the attribute may be interleaved or quantized)
const NORM = { Int16Array: 32767, Uint16Array: 65535, Int8Array: 127, Uint8Array: 255 };
export function positions(g) {
  const p = g.attributes.position, out = new Float32Array(p.count * 3);
  const a = p.isInterleavedBufferAttribute ? p.data.array : p.array, st = p.isInterleavedBufferAttribute ? p.data.stride : p.itemSize, o0 = p.offset || 0;
  if (!p.normalized || NORM[a.constructor.name]) {        // straight from the array: ten times faster than getX
    const n = p.normalized ? 1 / NORM[a.constructor.name] : 1, lo = p.normalized ? -1 : -Infinity;
    for (let i = 0, j = o0; i < out.length; i += 3, j += st) { out[i] = Math.max(a[j] * n, lo); out[i + 1] = Math.max(a[j + 1] * n, lo); out[i + 2] = Math.max(a[j + 2] * n, lo); }
    return out;
  }
  if (!p.isInterleavedBufferAttribute && p.array instanceof Float32Array && p.itemSize === 3 && !p.normalized) out.set(p.array.subarray(0, p.count * 3));
  else for (let i = 0; i < p.count; i++) { out[i * 3] = p.getX(i); out[i * 3 + 1] = p.getY(i); out[i * 3 + 2] = p.getZ(i); }
  return out;
}

// geometry.boundsTree, made in the worker; resolves when it is set (its index is put in the BVH's triangle order,
// which three-mesh-bvh needs and the picture does not mind)
export function buildBvh(geometry) {
  const w = getWorker();
  if (!w) { geometry.computeBoundsTree(TREE); return Promise.resolve(); }
  const id = nextId++;
  const index = geometry.index ? geometry.index.array.slice() : null;
  return new Promise((ok) => {
    jobs.set(id, (data) => {
      if (data.serialized) {
        try { geometry.boundsTree = MeshBVH.deserialize(data.serialized, geometry, { setIndex: true }); ok(); return; } catch { /* below */ }
      }
      geometry.computeBoundsTree(TREE); ok();
    });
    try { w.postMessage({ id, position: positions(geometry), index, leaf: LEAF }, index ? [index.buffer] : []); } catch { jobs.delete(id); geometry.computeBoundsTree(TREE); ok(); }
  });
}
