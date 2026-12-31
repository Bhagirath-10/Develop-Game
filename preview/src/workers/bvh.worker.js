// Worker: builds the BVH (three-mesh-bvh) of a mesh's triangles off the page's main thread (src/render/bvh.js).
// Bundled on its own by `npm run build` (bvh.worker.gen.txt) and started from a Blob inside app.js, so the page stays
// one script (the Android app serves it from the APK).
// in:  { id, position: Float32Array (x y z per vertex), index: Uint16Array | Uint32Array | null, leaf: triangles in a box at the most }
// out: { id, serialized: MeshBVH.serialize(...) } (its buffers transferred) or { id, error }
import { BufferGeometry, BufferAttribute } from 'three';
import { MeshBVH } from 'three-mesh-bvh/src/core/MeshBVH.js';

self.onmessage = ({ data }) => {
  const { id, position, index, leaf } = data;
  try {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(position, 3, false));
    if (index) g.setIndex(new BufferAttribute(index, 1, false));
    const bvh = new MeshBVH(g, { maxLeafTris: leaf || 10 });
    const s = MeshBVH.serialize(bvh, { cloneBuffers: false });
    const transfer = [...s.roots];
    if (s.index) transfer.push(s.index.buffer);
    if (s.indirectBuffer) transfer.push(s.indirectBuffer.buffer);
    self.postMessage({ id, serialized: s }, transfer);
  } catch (e) {
    self.postMessage({ id, error: String((e && e.message) || e) });
  }
};
