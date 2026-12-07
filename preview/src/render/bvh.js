// The BVH of a tile's ground and collider (three-mesh-bvh: the walking rays, the ground height, the camera) built in a
// worker (src/workers/bvh.worker.js), so the main thread keeps drawing the title and taking input while a tile comes
// in.  Where a worker cannot be made (or fails), the BVH is built on the main thread as before.
import { MeshBVH } from 'three-mesh-bvh';
import WORKER_SRC from '../workers/bvh.worker.gen.txt';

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
function positions(g) {
  const p = g.attributes.position, out = new Float32Array(p.count * 3);
  if (!p.isInterleavedBufferAttribute && p.array instanceof Float32Array && p.itemSize === 3 && !p.normalized) out.set(p.array.subarray(0, p.count * 3));
  else for (let i = 0; i < p.count; i++) { out[i * 3] = p.getX(i); out[i * 3 + 1] = p.getY(i); out[i * 3 + 2] = p.getZ(i); }
  return out;
}

// geometry.boundsTree, made in the worker; resolves when it is set (its index is put in the BVH's triangle order,
// which three-mesh-bvh needs and the picture does not mind)
export function buildBvh(geometry) {
  const w = getWorker();
  if (!w) { geometry.computeBoundsTree(); return Promise.resolve(); }
  const id = nextId++;
  const index = geometry.index ? geometry.index.array.slice() : null;
  return new Promise((ok) => {
    jobs.set(id, (data) => {
      if (data.serialized) {
        try { geometry.boundsTree = MeshBVH.deserialize(data.serialized, geometry, { setIndex: true }); ok(); return; } catch { /* below */ }
      }
      geometry.computeBoundsTree(); ok();
    });
    try { w.postMessage({ id, position: positions(geometry), index }, index ? [index.buffer] : []); } catch { jobs.delete(id); geometry.computeBoundsTree(); ok(); }
  });
}
