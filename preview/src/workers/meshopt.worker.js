// Worker: unpacks the meshopt-compressed buffers of the phone pack's models (EXT_meshopt_compression) off the page's
// main thread (src/gltf.js).  Bundled on its own by `npm run build` (meshopt.worker.gen.txt), started from a Blob.
// (MeshoptDecoder.useWorkers() of three.js builds its worker from its own minified function text, which the page's
// minified bundle breaks.)
// in:  { id, count, size, source: Uint8Array, mode, filter }   out: { id, target: Uint8Array } or { id, error }
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

self.onmessage = async ({ data }) => {
  const { id, count, size, source, mode, filter } = data;
  try {
    await MeshoptDecoder.ready;
    const target = new Uint8Array(count * size);
    MeshoptDecoder.decodeGltfBuffer(target, count, size, source, mode, filter);
    self.postMessage({ id, target }, [target.buffer]);
  } catch (e) {
    self.postMessage({ id, error: String((e && e.message) || e) });
  }
};
