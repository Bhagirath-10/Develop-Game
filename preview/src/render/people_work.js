// A body that was just read in is worn at once, with the plain look; its marks (people_marks.js) come after, into the same arrays:
// from a worker, so that no picture waits for them.  Without a worker (or ?meshworkers=0, or when it fails) here, in small pieces.
// (Seven people of a scene, put down together, came 1.5 to 2 s later when each waited for his marks.)
import { lookAt } from './pictures.js';
import * as THREE from 'three';
import { span, yieldNow } from './perf.js';
import { KIND, marks, nameOf } from './people_marks.js';
import { joinMarks } from './joined.js';
import { packEdges, putEdges } from './clean_edges.js';
import { packFace, placed } from './face_picture.js';
import { skinsAgain } from './people_look.js';
import { crowd } from './crowd.js';
import WORKER_SRC from '../workers/marks.worker.gen.txt';

let worker = null, failed = false, nextId = 1; const jobs = new Map();
// (it failed, or has not answered for SILENT ms, as when a phone short of memory stopped it: everybody who waits, and who comes later, is marked here)
const SILENT = 10000;
let heard = 0;          // (more than one waits for it: it is silent when nobody has heard of it, not when it is another's turn)
function listen(id, from = performance.now()) { setTimeout(() => { if (!jobs.has(id)) return; const last = Math.max(from, heard); if (performance.now() - last >= SILENT - 50) giveUp(); else listen(id, last); }, SILENT); }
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
  const t = m.map, seen = lookAt(t); if (!seen) return 1; if (mids.has(t.uuid)) return mids.get(t.uuid); let k = 1;
  try { const c = document.createElement('canvas'), n = (c.width = c.height = 32), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(seen, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, l = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) l.push(0.3 * d[i] + 0.6 * d[i + 1] + 0.1 * d[i + 2]); l.sort((a, b) => a - b); if (l.length) k = Math.max(0.004, (l[l.length >> 1] / 255) ** 2.2); } catch { /* a picture that cannot be read: any lightness */ }
  mids.set(t.uuid, k); return k;
}
const lightOf = (c) => 0.3 * c.r + 0.6 * c.g + 0.1 * c.b;
// (a copy of the numbers alone: the array may be a view into the whole file)
function plain(a) {
  if (!a.isInterleavedBufferAttribute) return { array: a.array.slice(0, a.count * a.itemSize), size: a.itemSize, normalized: a.normalized };
  const array = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { array[i * 3] = a.getX(i); array[i * 3 + 1] = a.getY(i); array[i * 3 + 2] = a.getZ(i); } return { array, size: 3, normalized: false };
}
// what a corner has before its marks come: no edge, no hollow, no hair on the skin
function plainMarks(geo, k, middle, skin) {
  const n = geo.attributes.position.count, a = new Uint8Array(n * 4), x = k === 'hair' ? 255 * Math.sqrt(middle) : 0, z = skin ? 128 : 0, w = skin ? 0 : k === 'hair' ? 177 : KIND[k]; for (let i = 0; i < a.length; i += 4) { a[i] = x; a[i + 2] = z; a[i + 3] = w; }
  geo.setAttribute('pl', new THREE.BufferAttribute(a, 4, true));
}
// kindOf says what a material is; -> what has to be called when the parts are joined (it brings the marks, and nobody waits for it)
export function markPeople(root, kindOf) {
  const t = performance.now(), list = []; let woman = false; root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh || Array.isArray(o.material) || o.name === 'far_body' || !o.geometry.index || o.geometry.attributes.pl) return; const m = o.material, k = kindOf(m); if (/^(choli|blouse|sari)/i.test(m.name || '')) woman = true; if (k) list.push({ o, k, middle: k === 'hair' ? middleOf(m) : 1, light: lightOf(m.color), pic: !!m.map }); });
  const geos = [...new Set(list.map((l) => l.o.geometry))]; for (const { o, k, middle } of list) if (!o.geometry.attributes.pl) plainMarks(o.geometry, k, middle, k === 'skin');
  span('people_marks', performance.now() - t); return (copies) => { if (list.length) { waiting.push({ root, list, geos, woman, copies }); next(); } };
}
// One body after the other, and who comes next is asked when the last one is done: first the one who speaks, then the nearest in the picture; who is not in the picture when nobody in it waits
export const speaker = { rig: null };
const waiting = [], _s = new THREE.Sphere(new THREE.Vector3(), 1.4), _p = new THREE.Vector3(); let busy = false;
function rank(copies) {
  let best = 1e9; for (const w of copies) {
    const rig = w.deref(); if (!rig) continue; if (rig === speaker.rig) return -1; let there = rig.root.visible, top = rig.root; while (top.parent) { top = top.parent; if (!top.visible) there = false; } if (!top.isScene) continue;
    rig.root.getWorldPosition(_p); _s.center.copy(_p).y += 1; const d = _p.distanceTo(crowd.cam); best = Math.min(best, there && (!crowd.on || crowd.frustum.intersectsSphere(_s)) ? d : 1e6 + d);
  }
  return best;
}
const tell = (e) => { const E = window.__preview && window.__preview.errors; if (E) E.push(`the marks of a body: ${(e && e.message) || e}`); };
async function next() {
  if (busy) return; busy = true;
  while (waiting.length) {
    let k = 0, low = Infinity; waiting.forEach((j, i) => { const v = rank(j.copies); if (v < low) { low = v; k = i; } }); const [j] = waiting.splice(k, 1);
    await make(j).then((got) => { grow(j, got).catch(tell); }, tell);          // (a fault: he keeps the plain look)
  }
  busy = false;
}
// his hairline and the edge of his sleeves (clean_edges.js), before he is worn: from the same worker.  false: it could not, then the page does it
export async function edgesAway(root) {
  const t = performance.now(), w = getWorker(), p = w && packEdges(root); if (!w) return false; if (!p) return true; const id = nextId++, answer = new Promise((ok) => jobs.set(id, ok)); listen(id);
  w.postMessage({ id, edges: p.data }, p.send); span('char_edges', performance.now() - t); const { error, got } = await answer; if (error || !got) return false; const t1 = performance.now(); putEdges(p.parts, got); span('char_edges', performance.now() - t1); return true;
}
// the face of his simple body (face_picture.js): painted there, the page only reads out the pieces of the pictures.  undefined: it could not, then the page does it
export async function faceAway(o) {
  let t = performance.now(); const w = getWorker(); if (!w) return undefined; const p = packFace(o), id = nextId++, ask = (m, send) => { const answer = new Promise((ok) => jobs.set(id, ok)); listen(id); w.postMessage(m, send); return answer; };
  const first = ask({ id, face: p.data }, p.send); span('char_face', performance.now() - t); let r = await first;
  if (r.want) { const seen = []; for (const [k, b] of r.want.entries()) { t = performance.now(); seen.push(p.piece(k, b)); if (b) span('char_face', performance.now() - t); if (b) await yieldNow(); } if (failed) return undefined; r = await ask({ id, seen }, seen.filter(Boolean).map((a) => a.buffer)); }
  return r.error ? undefined : placed(r.got);
}
async function make({ list, geos, woman }) {
  const t = performance.now(), w = getWorker(); let got = null;
  if (w) {
    const skels = [], send = [], at = (L, x) => { let i = L.indexOf(x); if (i < 0) i = L.push(x) - 1; return i; };
    const parts = list.map(({ o, k, middle, light, pic }) => ({ k, middle, light, pic, geo: at(geos, o.geometry), skel: o.isSkinnedMesh ? at(skels, o.skeleton) : -1, bind: o.isSkinnedMesh ? o.bindMatrix.elements.slice() : null }));
    const G = geos.map((g) => { const r = { position: plain(g.attributes.position), normal: g.attributes.normal ? plain(g.attributes.normal) : null, index: g.index.array.slice(0, g.index.count) }; send.push(r.position.array.buffer, r.index.buffer); if (r.normal) send.push(r.normal.array.buffer); return r; });
    const S = skels.map((s) => ({ names: s.bones.map(nameOf), inverses: s.boneInverses.map((m) => m.elements.slice()) })), id = nextId++;
    const answer = new Promise((ok) => jobs.set(id, ok)); listen(id);
    w.postMessage({ id, parts, geos: G, skels: S, woman }, send); span('people_marks', performance.now() - t);
    const { error, pl } = await answer; if (!error) got = pl;
  }
  if (!got) {          // (12 ms at a time; on stand-ins, the body itself is worn already)
    const stand = new Map(geos.map((g) => { const c = new THREE.BufferGeometry(); c.setAttribute('position', g.attributes.position); if (g.attributes.normal) c.setAttribute('normal', g.attributes.normal); c.setIndex(g.index); return [g, c]; }));
    const L = list.map((l) => ({ ...l, o: { geometry: stand.get(l.o.geometry), isSkinnedMesh: l.o.isSkinnedMesh, skeleton: l.o.skeleton, bindMatrix: l.o.bindMatrix } }));
    const it = marks(L, woman); let from = performance.now(); while (!it.next().done) if (performance.now() - from > 12) { span('people_marks', performance.now() - from); await new Promise((ok) => setTimeout(ok, 0)); from = performance.now(); }
    got = geos.map((g) => { const a = stand.get(g).attributes.pl; return a ? a.array : null; });
  }
  return got;
}
async function grow({ root, geos }, got) {
  // (they grow in over a third of a second: who is looked at in a close shot must not change at a stroke)
  const was = geos.map((g) => g.attributes.pl.array.slice()), joined = []; root.traverse((o) => { if (o.name === 'joined_parts') joined.push(o); });
  for (let n = 1; n <= STEPS; n++) {
    const t1 = performance.now(), k = n / STEPS;
    geos.forEach((g, i) => { if (!got[i]) return; const a = g.attributes.pl, A = a.array, X = was[i], Y = got[i]; if (n === STEPS) A.set(Y); else for (let q = 0; q < A.length; q++) A[q] = X[q] + (Y[q] - X[q]) * k; a.needsUpdate = true; skinsAgain(g); });
    joined.forEach(joinMarks); span('people_marks', performance.now() - t1); if (n < STEPS) await new Promise((ok) => setTimeout(ok, 330 / STEPS));
  }
}
const STEPS = 6;
