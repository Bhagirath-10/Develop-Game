// A body that was just read in gets its marks (people_marks.js) before anybody wears it: in a worker, so that no picture waits
// for it and nobody comes later into the street.  Without a worker (or ?meshworkers=0, or when it fails) here, in small pieces.
import * as THREE from 'three';
import { span } from './perf.js';
import { marks, nameOf } from './people_marks.js';
import WORKER_SRC from '../workers/marks.worker.gen.txt';

let worker = null, failed = false, nextId = 1, heard = 0; const jobs = new Map();
// (it failed, or has not answered anybody for SILENT ms, as when a phone short of memory stopped it: everybody who waits, and who comes later, is marked here)
const SILENT = 10000;
function giveUp() { failed = true; if (worker) worker.terminate(); worker = null; const L = [...jobs.values()]; jobs.clear(); for (const ok of L) ok({ error: true }); }
function getWorker() {
  if (worker || failed) return worker;
  if (typeof Worker === 'undefined' || new URLSearchParams(location.search).get('meshworkers') === '0') { failed = true; return null; }
  try {
    worker = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' })));
    worker.onmessage = ({ data }) => { heard = performance.now(); const j = jobs.get(data.id); if (j) { jobs.delete(data.id); j(data); } };
    worker.onerror = giveUp;
  } catch { failed = true; worker = null; }
  return worker;
}
// how light most of a hair's picture is (the middle one of its points, without the clear ones), linear
const mids = new Map();
function middleOf(m) {
  const t = m.map; if (!t || !t.image) return 1; if (mids.has(t.uuid)) return mids.get(t.uuid); let k = 1;
  try { const c = document.createElement('canvas'), n = (c.width = c.height = 32), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(t.image, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, l = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) l.push(0.3 * d[i] + 0.6 * d[i + 1] + 0.1 * d[i + 2]); l.sort((a, b) => a - b); if (l.length) k = Math.max(0.004, (l[l.length >> 1] / 255) ** 2.2); } catch { /* a picture that cannot be read: any lightness */ }
  mids.set(t.uuid, k); return k;
}
const lightOf = (c) => 0.3 * c.r + 0.6 * c.g + 0.1 * c.b;
// (a copy of the numbers alone: the array may be a view into the whole file)
function plain(a) {
  if (!a.isInterleavedBufferAttribute) return { array: a.array.slice(0, a.count * a.itemSize), size: a.itemSize, normalized: a.normalized };
  const array = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { array[i * 3] = a.getX(i); array[i * 3 + 1] = a.getY(i); array[i * 3 + 2] = a.getZ(i); } return { array, size: 3, normalized: false };
}
// kindOf says what a material is
export async function markPeople(root, kindOf) {
  const t = performance.now(), list = []; let woman = false; root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh || Array.isArray(o.material) || o.name === 'far_body' || !o.geometry.index || o.geometry.attributes.pl) return; const m = o.material, k = kindOf(m); if (/^(choli|blouse|sari)/i.test(m.name || '')) woman = true; if (k) list.push({ o, k, middle: k === 'hair' ? middleOf(m) : 1, light: lightOf(m.color), pic: !!m.map }); });
  if (!list.length) return;
  const w = getWorker();
  if (w) {
    const geos = [], skels = [], send = [], at = (L, x) => { let i = L.indexOf(x); if (i < 0) i = L.push(x) - 1; return i; };
    const parts = list.map(({ o, k, middle, light, pic }) => ({ k, middle, light, pic, geo: at(geos, o.geometry), skel: o.isSkinnedMesh ? at(skels, o.skeleton) : -1, bind: o.isSkinnedMesh ? o.bindMatrix.elements.slice() : null }));
    const G = geos.map((g) => { const r = { position: plain(g.attributes.position), normal: g.attributes.normal ? plain(g.attributes.normal) : null, index: g.index.array.slice(0, g.index.count) }; send.push(r.position.array.buffer, r.index.buffer); if (r.normal) send.push(r.normal.array.buffer); return r; });
    const S = skels.map((s) => ({ names: s.bones.map(nameOf), inverses: s.boneInverses.map((m) => m.elements.slice()) })), id = nextId++;
    const got = new Promise((ok) => jobs.set(id, ok)), since = performance.now(), look = () => { if (!jobs.has(id)) return; if (performance.now() - Math.max(heard, since) > SILENT) giveUp(); else setTimeout(look, 1000); }; setTimeout(look, 1000);
    w.postMessage({ id, parts, geos: G, skels: S, woman }, send); span('people_marks', performance.now() - t);
    const { error, pl } = await got; if (!error) { geos.forEach((g, i) => { if (pl[i]) g.setAttribute('pl', new THREE.BufferAttribute(pl[i], 4, true)); }); return; }
  }
  // (one body after the other, 12 ms at a time: a scene's speaker stands there within some pictures)
  const mine = turn.then(async () => { const it = marks(list, woman); let from = performance.now(); while (!it.next().done) if (performance.now() - from > 12) { span('people_marks', performance.now() - from); await new Promise((ok) => setTimeout(ok, 0)); from = performance.now(); } });
  turn = mine.catch((e) => { const E = window.__preview && window.__preview.errors; if (E) E.push(`the marks of a body: ${e.message || e}`); }); await turn;          // (nobody stays away for that: he has the plain look)
}
let turn = Promise.resolve();
