// The near horsemen and war chariots of an army (army.js): within about 28 m of the hero they are drawn with the game's
// own horse (assets/animals/horse.glb, the light version made lighter still, the colours of its picture kept at the
// corners) and with the men of the ranks (army_men.js) in the saddle and in the car, not with the small figures of
// army_look.js.  Each kind is ONE static geometry with the army's per-vertex parts, drawn as one more InstancedMesh:
// at most two draws more.  Who is near is chosen a few times a second; the far mesh hides him (aB.y), this one draws him
// from the far one's own matrix, so all the rules of the ranks (the ring of a goal, the water, the camera) hold for both.
// Until the horse and the men are in, the far figures stand there as before.
import { lookAt } from '../render/pictures.js';
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RQ } from '../render/quality.js';
import { loadHorse } from './player/mount.js';
import { armyMaterial, chariotGeometry, CREW, saddleGeometry, HIP } from './army_look.js';
import { bakedMan, nearBudget, menNote, pause, pieceStart } from './army_men.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), KEYS = ['position', 'normal', 'color', 'aPart', 'aCloth'];
const SEAT_Z = -0.2;      // where on its back he sits (m before the middle of the horse)
export const riderNote = { why: null, ms: 0, worst: 0 };
export const riderBudget = () => (RQ.phone ? { horse: 10, chariot: 4, body: 620, hair: 110, man: 500 } : { horse: 20, chariot: 8, body: 1500, hair: 260, man: 700 });

// On a phone the picture itself says how many of them there is room for (load): its triangles without them, a mean of each second, and up to ROOM.most
// is theirs.  Less room at once when it is too much; more only when the last ten seconds all had ROOM.gap to spare; never two changes within ROOM.every s
const ROOM = { most: 440000, gap: 10000, every: 5, means: 10, men: 4 };

// a picture's colours at 128 points a side, read once: (u, v) -> linear colour
function reader(mat) {
  const base = mat.color ? mat.color.clone() : new THREE.Color(1, 1, 1), t = mat.map, seen = lookAt(t); if (!seen) return () => base;
  try {
    const n = 128, cv = document.createElement('canvas'); cv.width = cv.height = n; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(seen, 0, 0, n, n); const D = x.getImageData(0, 0, n, n).data, c = new THREE.Color();
    const w = (q) => Math.min(n - 1, Math.floor((q - Math.floor(q)) * n));
    return (u, v) => { const i = (w(t.flipY ? 1 - v : v) * n + w(u)) * 4; return c.setRGB(D[i] / 255, D[i + 1] / 255, D[i + 2] / 255, t.colorSpace === THREE.SRGBColorSpace ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace).multiply(base); };
  } catch { return () => base; }
}
// the horse at rest facing +z, feet at 0: { geo, seat (the height of its back) }
export async function bakeHorse(scene, want) {
  scene.updateMatrixWorld(true); const all = []; scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes.position) all.push(o); });
  let parts = all.filter((o) => /_LOD1(_\d+)?$/.test(o.name)); if (!parts.length) parts = all.filter((o) => !/_LOD[2-9]/.test(o.name)); if (!parts.length) return null;
  const geos = [], p = V();
  for (const o of parts) {
    await pause(); const g = o.geometry, pos = g.attributes.position, uv = g.attributes.uv, mat = Array.isArray(o.material) ? o.material[0] : o.material, hair = /hair|mane|tail/i.test(mat.name || ''), at = reader(mat);
    // (corners at one place are one corner: the seams of the picture would hold the simplifier fast)
    const P = [], C = [], id = new Map(), to = new Uint32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      if (o.isSkinnedMesh) o.getVertexPosition(i, p); else p.fromBufferAttribute(pos, i); p.applyMatrix4(o.matrixWorld);
      const k = `${Math.round(p.x * 2000)},${Math.round(p.y * 2000)},${Math.round(p.z * 2000)}`; let j = id.get(k);
      if (j === undefined) { j = P.length / 3; id.set(k, j); P.push(p.x, p.y, p.z); const c = uv ? at(uv.getX(i), uv.getY(i)) : at(0, 0); C.push(c.r, c.g, c.b); } to[i] = j;
    }
    let I = []; const n = g.index ? g.index.count : pos.count; for (let i = 0; i < n; i += 3) { const a = to[g.index ? g.index.getX(i) : i], b = to[g.index ? g.index.getX(i + 1) : i + 1], c = to[g.index ? g.index.getX(i + 2) : i + 2]; if (a !== b && b !== c && a !== c) I.push(a, b, c); }
    await pause(); const F = new Float32Array(P), T = hair ? want.hair : want.body; I = new Uint32Array(I);
    if (I.length / 3 > T) { let [r] = MeshoptSimplifier.simplify(I, F, 3, T * 3, 0.06); if (r.length / 3 > T * 1.5) [r] = MeshoptSimplifier.simplifySloppy(I, F, 3, null, T * 3, 0.15); if (r.length >= 3) I = r; }
    let q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(F, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); q.setIndex(new THREE.BufferAttribute(I, 1)); q.computeVertexNormals(); geos.push(q.toNonIndexed());
  }
  await pause(); const geo = mergeGeometries(geos); if (!geo) return null; geo.computeBoundingBox(); let b = geo.boundingBox; const sz = b.getSize(V());
  if (sz.x > sz.z * 1.15) { geo.rotateY(-Math.PI / 2); geo.computeBoundingBox(); b = geo.boundingBox; } geo.translate(0, -b.min.y, 0);
  const A = geo.attributes.position, n = A.count, part = new Float32Array(n); let seat = 0;
  for (let i = 0; i < n; i++) { const x = A.getX(i), y = A.getY(i), z = A.getZ(i); if (Math.abs(x) < 0.12 && Math.abs(z) < 0.25) seat = Math.max(seat, y); }
  // (a whole triangle swings with a leg or none of it does; the tail hangs behind the hind legs and stays)
  for (let i = 0; i < n; i += 3) { const y = (A.getY(i) + A.getY(i + 1) + A.getY(i + 2)) / 3, z = (A.getZ(i) + A.getZ(i + 1) + A.getZ(i + 2)) / 3, x = (A.getX(i) + A.getX(i + 1) + A.getX(i + 2)) / 3; if (y < seat * 0.56 && Math.abs(x) > 0.03) part[i] = part[i + 1] = part[i + 2] = (x < 0) === (z > 0) ? 1 : 2; }
  geo.setAttribute('aPart', new THREE.BufferAttribute(part, 1)); geo.setAttribute('aCloth', new THREE.BufferAttribute(new Float32Array(n), 1));
  return { geo, seat };
}
const plain = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!KEYS.includes(k)) g.deleteAttribute(k); return g; };
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

const MADE = new Map();
export function makeRiders(g) {
  const w = riderBudget(), key = JSON.stringify(w); let p = MADE.get(key); if (p) return p;
  p = (async () => {
    await MeshoptSimplifier.ready; const src = await loadHorse(g.c.base, g.world); if (!src || !src.scene) return null;
    pieceStart(); const h = await bakeHorse(src.scene, w); if (!h) return null;
    const [sit, stand] = [await bakedMan(g, w.man, 'sit'), await bakedMan(g, w.man, 'car')]; if (!sit || !stand) return null;
    await pause(); const horse = mergeGeometries([plain(h.geo.clone()), plain(saddleGeometry(h.seat, SEAT_Z, h.geo)), plain(sit.geo.clone()).translate(0, h.seat + 0.1, SEAT_Z + 0.02)]);
    await pause(); const team = [-0.42, 0.42].map((x) => plain(h.geo.clone()).translate(x, 0, 2.05)), crew = CREW.map(([x, z]) => plain(stand.geo.clone()).translate(x, 0.8, z));
    const chariot = mergeGeometries([plain(chariotGeometry(true)), ...team, ...crew]); if (!horse || !chariot) return null;
    return { horse, chariot, standIn: sit.standIn || stand.standIn };
  })().catch((e) => { riderNote.why = String((e && e.message) || e).slice(0, 200); return null; });
  MADE.set(key, p); const t0 = performance.now(); p.then((r) => { riderNote.ms = Math.round(performance.now() - t0); riderNote.worst = menNote.worst; if (!r || r.standIn) MADE.delete(key); });
  return p;
}

export class ArmyRiders {
  constructor(army) { this.army = army; this.m = {}; this.t = 0; this.room = Infinity; this.total = 0; this.seen = false; this.clock = () => performance.now() / 1000; this.fresh(); }
  fresh() { this.L = { sum: 0, n: 0, from: null, frame: -1, means: [], at: -99 }; }
  want() {
    const a = this.army, id = a.def && a.def.id; if (!nearBudget().n || (!a.meshes.horse && !a.meshes.chariot)) return;
    makeRiders(a.g).then((r) => { if (r && a.on && a.def && a.def.id === id && !this.m.horse && !this.m.chariot) this.put(r); });
  }
  put(r) {
    const a = this.army, B = riderBudget(); this.r = nearBudget().r;
    for (const k of ['horse', 'chariot']) {
      const far = a.meshes[k]; if (!far) continue; const n = B[k], geo = r[k].clone();
      for (const at of ['aA', 'aB']) geo.setAttribute(at, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
      const m = new THREE.InstancedMesh(geo, armyMaterial(a.U, HIP, 0, 0, 1), n); m.name = 'army_near_' + k; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.count = 0; m.visible = far.visible;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color()); m.userData.set = []; a.g.root.add(m); this.m[k] = m;
    }
    this.t = 0;
  }
  clear() { for (const m of Object.values(this.m)) { this.army.g.root.remove(m); m.geometry.dispose(); m.material.dispose(); } this.m = {}; this.army.nearCap = undefined; this.seen = false; }
  // how many triangles of them are in the picture that was drawn last
  own() { return Object.values(this.m).reduce((a, m) => a + (m.visible ? m.count * tris(m.geometry) : 0), 0); }
  load() {
    const a = this.army, r = a.g.c && a.g.c.renderer, I = r && r.info && r.info.render, L = this.L; if (!RQ.phone || !I) { this.room = Infinity; return; }
    if (this.room === Infinity) this.room = this.total = 0;          // (no rider near before the first second is measured)
    const now = this.clock(); if (I.frame === L.frame) return; L.frame = I.frame; if (L.from === null) L.from = now;
    const nm = a.meshes && a.meshes.near, one = nm ? tris(nm.geometry) : 0, most = nm ? nm.instanceMatrix.count : 0, here = nm && nm.visible ? Math.min(most, a.nearHere || 0) : 0, own = this.own() + (nm && nm.visible ? nm.count * one : 0);
    L.sum += I.triangles - own; L.n++; if (now - L.from < 1) return;
    L.means.push(L.sum / L.n); if (L.means.length > ROOM.means) L.means.shift(); L.sum = 0; L.n = 0; L.from = now; if (now - L.at < ROOM.every) return;
    const free = Math.max(0, ROOM.most - L.means[L.means.length - 1]), sure = Math.max(0, ROOM.most - Math.max(...L.means)), total = free < own ? free : sure > this.total + ROOM.gap ? sure : this.total;
    // (the foot soldiers of the near row are in the same room: all of it without riders before him, half of it with them, in steps of four men, never fewer than ROOM.men)
    const cap = one ? Math.min(most, Math.max(ROOM.men, Math.floor(total / (this.seen ? 2 : 1) / one / 4) * 4)) : most, room = Math.max(0, total - Math.min(cap, here) * one);
    if (total !== this.total || cap !== (a.nearCap ?? most) || Math.abs(room - this.room) > ROOM.gap) { this.total = total; this.room = room; a.nearCap = nm ? cap : undefined; L.at = now; }          // (their bodies have not come yet: a cap of nought stood for five seconds after they came)
  }
  // the nearest of the far meshes inside r, those before the camera first, as many as there is room for; the far mesh hides them
  choose() {
    const a = this.army, hero = a.g.heroF0(), cam = a.g.camera, f = cam.getWorldDirection(V()), l = Math.hypot(f.x, f.z) || 1, cx = cam.position.x - a.g.root.position.x, cz = cam.position.z - a.g.root.position.z, c = [], sets = { horse: [], chariot: [] };
    for (const k of ['horse', 'chariot']) {
      const m = this.m[k], far = a.meshes[k]; if (!m || !far || !far.visible) continue; const arr = far.instanceMatrix.array, A = far.geometry.attributes.aA.array, B = far.geometry.attributes.aB.array, cost = tris(m.geometry);
      for (let i = 0; i < far.count; i++) {
        if (B[i * 4 + 2] > 0.5 || (arr[i * 16] === 0 && arr[i * 16 + 5] === 0 && arr[i * 16 + 10] === 0)) continue; const o = B[i * 4] > 0.5 ? null : a.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off;
        const x = arr[i * 16 + 12] + (o ? o.x : 0), z = arr[i * 16 + 14] + (o ? o.z : 0), d = Math.hypot(x - hero.x, z - hero.z); if (d > this.r) continue;
        const ax = x - cx, az = z - cz; c.push({ d: d + ((ax * f.x + az * f.z) / l < 0.5 * Math.hypot(ax, az) ? 100 : 0), i, k, cost });
      }
    }
    this.seen = c.length > 0; let left = this.room; for (const q of c.sort((p, n) => p.d - n.d)) { if (sets[q.k].length >= this.m[q.k].instanceMatrix.count) continue; if (q.cost > left) break; left -= q.cost; sets[q.k].push(q.i); }
    for (const k of ['horse', 'chariot']) {
      const m = this.m[k], far = a.meshes[k]; if (!m || !far) continue; const set = sets[k], was = m.userData.set, Bt = far.geometry.attributes.aB, B = Bt.array; let turned = false;
      for (const i of was) if (!set.includes(i)) { B[i * 4 + 1] = 0; turned = true; } for (const i of set) if (!was.includes(i)) { B[i * 4 + 1] = 1; turned = true; }
      m.userData.set = set; if (turned) { Bt.clearUpdateRanges(); Bt.needsUpdate = true; }
    }
  }
  tick(dt, now) {
    if (now) this.fresh(); this.load(); const go = now || (this.t -= dt) <= 0; if (go) { this.t = 0.25; this.choose(); }
    for (const k of ['horse', 'chariot']) {
      const m = this.m[k], far = this.army.meshes[k]; if (!m || !far) continue; m.visible = far.visible;
      // (every frame from the far mesh's own row: he halts at a bank or falls there, and is the same one here)
      const S = m.userData.set, ga = m.geometry.attributes, fa = far.geometry.attributes, F = far.instanceMatrix.array, fc = far.instanceColor.array; m.count = S.length;
      S.forEach((i, n) => { for (let j = 0; j < 16; j++) m.instanceMatrix.array[n * 16 + j] = F[i * 16 + j]; for (let j = 0; j < 4; j++) { ga.aA.array[n * 4 + j] = fa.aA.array[i * 4 + j]; ga.aB.array[n * 4 + j] = j === 1 ? 0 : fa.aB.array[i * 4 + j]; } for (let j = 0; j < 3; j++) m.instanceColor.array[n * 3 + j] = fc[i * 3 + j]; });
      if (S.length) { m.instanceMatrix.needsUpdate = true; ga.aA.needsUpdate = true; ga.aB.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    }
  }
  api() { return Object.fromEntries(Object.entries(this.m).map(([k, m]) => [k, { now: m.count, most: m.instanceMatrix.count, tris: Math.round(tris(m.geometry)) }])); }
}
