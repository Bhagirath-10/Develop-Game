// The one place the page makes its GLTFLoaders (world.js, life.js, people.js).  The phone copy of the page
// (mobile_pack.mjs, packed into the Android app) has EXT_meshopt_compression models with WebP textures: the meshopt
// decoder reads those; the plain models of the desktop page load as before.
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import WORKER_SRC from './workers/meshopt.worker.gen.txt';
import { content } from './ui/content.js';
import { RQ } from './render/quality.js';
import { ownPictures } from './render/pictures.js';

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

// Pictures shared between files: the tiles' ground and town models all point at the same few pictures
// (tiles/textures/*.jpg, by relative path), and each file read on its own made its own copy of each, decoded and sent
// to the GPU again (141 textures for 51 pictures round the start).  This plugin hands every file the one texture of a
// picture file (with the same sampler), so it is decoded and uploaded once.
// A bad line: a file that did not come is asked for twice more, these ms later, before whoever wanted it is told that there is none.  Not
// one the server does not have (404 and the like): there the stand-in comes at once.
export const AGAIN = [1000, 4000];
const later = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const lineLost = (e) => { const s = e && e.response && e.response.status; return !s || s >= 500 || s === 429; };

const SHARED = new Map();
class SharedTextures {
  constructor(parser) { this.parser = parser; this.name = 'RY_shared_textures'; if (RQ.phone && typeof createImageBitmap === 'function') ownPictures(parser); }
  loadTexture(index) {
    const p = this.parser, json = p.json, def = json.textures[index];
    if (def.source === undefined || (def.extensions && Object.keys(def.extensions).length)) return null;     // WebP and the like: as before
    const img = json.images[def.source];
    if (!img || typeof img.uri !== 'string' || img.uri.startsWith('data:')) return null;
    let url; try { url = new URL(img.uri, new URL(p.options.path || '', location.href)).href; } catch { return null; }
    const key = url + '|' + JSON.stringify((json.samplers || [])[def.sampler] || {});
    let t = SHARED.get(key);
    if (!t) {
      // (a picture that did not come is null, for this file and, kept here, for every later one: walls without their pattern until the page
      // was loaded anew.  Asked for again; if it still does not come the next file asks)
      const go = (n) => p.loadTextureImage(index, def.source, p.textureLoader).then((x) => (x || n >= AGAIN.length ? x : later(AGAIN[n]).then(() => { delete p.sourceCache[def.source]; delete p.textureCache[`${img.uri || img.bufferView}:${def.sampler}`]; return go(n + 1); })));
      t = go(0); SHARED.set(key, t); t.then((x) => { if (!x) SHARED.delete(key); }, () => SHARED.delete(key));
    }
    // (let go with the last town that had it, and wanted again: unpacked before it is drawn, render/pictures.js)
    return t.then((x) => (x && x.source.open && !x.source.chip ? x.source.open().then(() => x, () => x) : x));
  }
}

// A model still to come in the phone app's download (src/ui/content.js) is read once its pack is in, not before.
export function gltfLoader() {
  const l = new GLTFLoader().setMeshoptDecoder(decoder).register((parser) => new SharedTextures(parser));
  // (the reader holds the whole file and every piece unpacked from it, and who kept the model kept that too: of a phone's animals 20 MB)
  const bare = (ok) => (g) => { if (RQ.phone && g.parser) { const p = g.parser; g.parser = null; p.cache.removeAll(); p.extensions = {}; p.sourceCache = {}; p.textureCache = {}; } ok(g); };
  const once = l.load.bind(l), load = (url, ok, progress, fail, n = 0) => once(url, bare(ok), progress, (e) => { if (n < AGAIN.length && lineLost(e)) later(AGAIN[n]).then(() => load(url, ok, progress, fail, n + 1)); else if (fail) fail(e); else console.error(e); });
  l.load = (url, ok, progress, fail) => { const w = content.wait(url); if (w) w.then(() => load(url, ok, progress, fail)); else load(url, ok, progress, fail); };
  return l;
}
