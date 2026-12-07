// The one place the page makes its GLTFLoaders (world.js, life.js, people.js).  The phone copy of the page
// (mobile_pack.mjs, packed into the Android app) has EXT_meshopt_compression models with WebP textures: the meshopt
// decoder reads those; the plain models of the desktop page load as before.
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import WORKER_SRC from './workers/meshopt.worker.gen.txt';

// The meshopt data is unpacked in two workers (src/workers/meshopt.worker.js), not on the page's main thread, while
// it loads the next file or draws the title; without workers (or ?meshworkers=0, or a worker failing) on the main
// thread as before.
const pool = [];
let poolMade = false, next = 0, jobId = 0;
const jobs = new Map();
function workers() {
  if (poolMade) return pool;
  poolMade = true;
  if (typeof Worker === 'undefined' || new URLSearchParams(location.search).get('meshworkers') === '0') return pool;
  try {
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
    for (let i = 0; i < 2; i++) {
      const w = new Worker(url);
      w.onmessage = ({ data }) => { const j = jobs.get(data.id); if (!j) return; jobs.delete(data.id); if (data.error) j.no(new Error(data.error)); else j.ok(data.target); };
      w.onerror = () => { const k = pool.indexOf(w); if (k >= 0) pool.splice(k, 1); for (const [id, j] of jobs) if (j.w === w) { jobs.delete(id); j.no(new Error('meshopt worker failed')); } };
      pool.push(w);
    }
  } catch { pool.length = 0; }
  return pool;
}
function decodeHere(count, size, source, mode, filter) {
  return MeshoptDecoder.ready.then(() => { const t = new Uint8Array(count * size); MeshoptDecoder.decodeGltfBuffer(t, count, size, source, mode, filter); return t; });
}
const decoder = {
  supported: true,
  ready: MeshoptDecoder.ready,
  decodeGltfBuffer: (...a) => MeshoptDecoder.decodeGltfBuffer(...a),
  decodeGltfBufferAsync(count, size, source, mode, filter) {
    const ws = workers();
    if (!ws.length) return decodeHere(count, size, source, mode, filter);
    const w = ws[next++ % ws.length], id = ++jobId, copy = source.slice();      // a copy: the file's own buffer stays here
    return new Promise((ok, no) => { jobs.set(id, { ok, no, w }); w.postMessage({ id, count, size, source: copy, mode, filter }, [copy.buffer]); })
      .catch(() => decodeHere(count, size, source, mode, filter));
  },
};

export function gltfLoader() {
  return new GLTFLoader().setMeshoptDecoder(decoder);
}
