// The parts of Hastinapura (plan 27, section 6; package M10): the smiths' lane under its smoke, the potters' with their kilns, the dyers' under wet cloth, the cloth market, the
// drivers' yards, the river quarter, the rich quarter, the priests' square, the king's yard; and what one is told as one walks into them.
//
// The town's tiles are built files and stay as they are.  While one is loaded (world.js finishTile) the things of town_dress_data.js are made (town_kit.js) and laid into the
// town's own surfaces before those are joined into one draw (render/town_one.js): they cost no draw.  In the same moment the house fronts take the colour of their part
// (the corners' own colours: nothing more to draw), and the things before the houses are changed for those of the craft (fewer kinds in one lane: fewer draws).
// What they are made of is in the list of the town's walls without a triangle there: who asks "is the sky open here" (the story's places, the people's streets) gets the
// answer he always got.  Hero, camera and horses meet them in walls of their own (dressWalls, near_walls.js) and as posts (place.dressSolids).
import * as THREE from 'three';
import { DRESS } from './town_dress_data.js';
import { Kit } from './town_kit.js';
import { zoneAt, TINT, SWAP, washesOf, itemsOf, tilePrint } from './town_zones.js';
import { ZONE_WORDS } from './town_zones_words.js';
import { lampsOf } from './door_lamp.js';          // (the doors that open: town_doors.js)

export const dressOff = { all: false };          // (for the tests: the town as it was)
if (typeof location !== 'undefined' && /[?&]plaintown=1/.test(location.search || '')) dressOff.all = true;
// the king's guards before his steps: where, which way they look (city_life.js sets its guards there, as at the town's gates)
const GUARDS = [[8990.6, 9443.6, 0, -1], [9009.4, 9443.6, 0, -1], [8990.6, 9428.5, 0, -1], [9009.4, 9428.5, 0, -1]];
const WALLS = new Set(['mud', 'lime', 'ochre', 'brick']), ROOFS = new Set(['thatch', 'tile']), LIKE = { slab: 'brick', stone: 'lime', tile: 'thatch', ochre: 'lime', gold: 'cloth' };
const NO_BODY = new Set(['cloth', 'slab', 'yard']);
const clothOf = (like, side) => { const m = like ? like.clone() : new THREE.MeshStandardMaterial({ flatShading: true }); m.name = 'cloth'; m.side = side; m.color.setRGB(1.25, 1.22, 1.18); m.roughness = 0.85; m.metalness = 0; return m; };          // (over 1: the sun comes through cloth; one for each tile: it goes with it)

// a tile's things.  In steps: the loading goes on between them
export function* dressTown(tile, place, scene, ground) {
  const D = DRESS[tile.id]; if (!D || dressOff.all) return null; if (D.print !== tilePrint(place)) { console.warn(`town_districts: ${tile.id} is another build of the town than the one its things were fitted to (npm run build on GitHub does it, fit_town_dress.mjs): it stays without them`); return null; } const ox = tile.x * 1000, oy = tile.y * 1000;
  // the things before the houses
  { const drop = new Set(); for (let i = 0; i < D.drop.length; i += 2) drop.add(D.drop[i] * 20000 + D.drop[i + 1]); const out = []; let n = 0;
    for (const l of place.life || []) {
      if (++n % 1500 === 0) yield; if (l.zone !== 'house_front') { out.push(l); continue; } if (drop.has(Math.round(l.pos[0] * 10) * 20000 + Math.round(l.pos[1] * 10))) continue;
      if (l.type === 'prop') { const S = SWAP[zoneAt(ox + l.pos[0], oy + l.pos[1])], to = S && S[l.id]; if (to === '') continue; if (to) l.id = to; } out.push(l);
    } place.life = out; } yield;
  // the ground's height: its squares of 10 m, cut from the south-west to the north-east
  const n = tile.grid_n || 101, s = tile.grid_m || 10, H = new Float32Array(n * n), G = ground.geometry.attributes.position; for (let k = 0; k < G.count; k++) { const i = Math.round(G.getX(k) / s), j = Math.round(-G.getZ(k) / s); if (i >= 0 && j >= 0 && i < n && j < n) H[j * n + i] = G.getY(k); }
  const high = (x, y) => { for (const f of D.floors) if (x > f[0] && x < f[2] && y > f[1] && y < f[3]) return f[4]; const u = Math.min(n - 1.0001, Math.max(0, x / s)), v = Math.min(n - 1.0001, Math.max(0, y / s)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = H[j * n + i], q = H[(j + 1) * n + i + 1]; return a > b ? p + (H[j * n + i + 1] - p) * a + (q - H[j * n + i + 1]) * b : p + (H[(j + 1) * n + i] - p) * b + (q - H[(j + 1) * n + i]) * a; };
  yield; const K = new Kit(high); let c = 0; for (const it of itemsOf(D.items)) { K.add(it); if (++c % 50 === 0) yield; } lampsOf(K, tile, D.print, place); for (const B of Object.values(K.b)) B.upTo = [B.I.length, B.O.length, B.P.length / 3];          // (the wash lies on the walls and is none)
  for (const it of washesOf(D.wash)) { K.add(it); if (++c % 250 === 0) yield; }
  // into the town's surfaces
  const mats = new Map(); scene.traverse((o) => { if (o.isMesh) mats.set(o.material.name, o.material); }); const own = [], side = (mats.get('mud') || {}).side ?? THREE.DoubleSide;
  for (const [name, B] of Object.entries(K.b).sort((a, b) => NO_BODY.has(a[0]) - NO_BODY.has(b[0]))) {          // (what stops him first, one after the other: dressWalls)
    if (!B.I.length) continue; const m = name === 'cloth' ? clothOf(mats.get('cloth'), side) : mats.get(name) || mats.get(LIKE[name]) || mats.get('mud'); if (!m) continue; const map = m.map, rx = map ? map.repeat.x || 1 : 1, ry = map ? map.repeat.y || 1 : 1, nv = B.P.length / 3, C = new Uint8Array(nv * 4), U = new Float32Array(nv * 2);
    for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) C[i * 4 + k] = Math.max(0, Math.min(255, Math.round(B.C[i * 3 + k] * 255))); C[i * 4 + 3] = 255; U[i * 2] = B.U[i * 2] / rx; U[i * 2 + 1] = B.U[i * 2 + 1] / ry; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.P), 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(B.I) : new Uint16Array(B.I), 1));
    const mesh = new THREE.Mesh(g, m); mesh.name = 'dress_' + name; mesh.userData.dress = name; const [upTo, open, wash] = B.upTo || [0, 0, 0]; mesh.userData.upTo = upTo; mesh.userData.wash = wash; mesh.userData.open = NO_BODY.has(name) ? null : B.O.slice(0, open); own.push(mesh); yield;
  }
  for (const o of own) scene.add(o); 
  if (K.covers.length) { const B = K.b.cloth, map = new Map(), pos = [], idx = []; for (let q = 0; q < K.covers.length; q += 2) for (let k = K.covers[q]; k < K.covers[q + 1]; k++) { const c = B.I[k]; let m = map.get(c); if (m === undefined) { m = pos.length / 3; map.set(c, m); pos.push(B.P[c * 3], B.P[c * 3 + 1], B.P[c * 3 + 2]); } idx.push(m); } scene.userData.covers = [new Float32Array(pos), new Uint32Array(idx)]; }
  // trees: among the tile's own, so they are in its one draw, stop a man and are looked through as those are (made after this, world.js)
  if (K.trees.length) place.trees = (place.trees || []).filter((t) => !t.town).concat(K.trees.map(([x, y, model, size]) => ({ pos: [x, y], z: high(x, y), size, model, rot: (x * 7.3 + y * 3.1) % 6.28, yaw_deg: 0, town: true })));
  // posts, fires, smoke
  const posts = K.solid.map(([x, y, r]) => ({ x, y, r, town: true, kind: 'solid' })); place.dressSolids = posts.concat(place.dressSolids || []); place.townPosts = squares(posts);          // (first in the list: main.js treeAt)
  place.townFires = K.fires.map(([x, y, h, kind]) => ({ kind, x, y, z: high(x, y) + Math.max(0, h - 0.35) })); place.townSmoke = K.smoke.map(([x, y, z]) => ({ x: ox + x, y: oy + y, z }));
  place.townSounds = []; for (const it of itemsOf(D.items)) if (it[0] === 'forge' || it[0] === 'kiln') place.townSounds.push({ id: it[0], x: it[1], y: it[2], z: high(it[1], it[2]) + 1 });          // (the sound of the hammers and the fires: audio/ambience.js)
  place.townGuards = GUARDS.filter((q) => q[0] >= ox && q[0] < ox + 1000 && q[1] >= oy && q[1] < oy + 1000).map((q) => [q[0] - ox, q[1] - oy, q[2], q[3]]);
  // the colour of each part, on its walls and its roofs (a table of 5 m squares: each corner asks it)
  yield; const N = 202, T = new Uint8Array(N * N), L = Object.keys(TINT); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) T[j * N + i] = L.indexOf(zoneAt(ox + i * 5 - 2.5, oy + j * 5 - 2.5)) + 1; yield;
  for (const o of scene.children) {
    const w = o.isMesh && !o.userData.dress && (WALLS.has(o.material.name) ? 0 : ROOFS.has(o.material.name) ? 1 : -1); if (w === false || w < 0) continue; const a = o.geometry.attributes.color, p = o.geometry.attributes.position; if (!a) continue; const raw = !a.isInterleavedBufferAttribute && a.array instanceof Uint8Array ? a.array : null;
    for (let i = 0; i < p.count; i++) {
      if (i % 20000 === 19999) yield; const u = Math.floor((p.getX(i) + 5) / 5), v = Math.floor((5 - p.getZ(i)) / 5), k = u >= 0 && v >= 0 && u < N && v < N ? T[v * N + u] : 0; if (!k) continue; const c = TINT[L[k - 1]][w];
      if (raw) { const q = i * a.itemSize; raw[q] = Math.min(255, raw[q] * c[0]); raw[q + 1] = Math.min(255, raw[q + 1] * c[1]); raw[q + 2] = Math.min(255, raw[q + 2] * c[2]); } else a.setXYZ(i, Math.min(1, a.getX(i) * c[0]), Math.min(1, a.getY(i) * c[1]), Math.min(1, a.getZ(i) * c[2]));
    } a.needsUpdate = true; yield;
  } return null;
}
// (a closed thing is a wall from outside only, as the town's own are: who was put into it can step out; a sheet, a rail or a roof from both sides)
// the posts by squares of 4 m: is one of them nearer than pad to x, y (metres in the tile)
const SQ = 4, REACH = 1;
// (in rows of numbers, by square: a list for each of 4 000 squares was half a megabyte of a small phone)
function squares(L) {
  const all = []; L.forEach((s, n) => { for (let i = Math.floor((s.x - s.r - REACH) / SQ); i <= Math.floor((s.x + s.r + REACH) / SQ); i++) for (let j = Math.floor((s.y - s.r - REACH) / SQ); j <= Math.floor((s.y + s.r + REACH) / SQ); j++) all.push((i + 64) * 4096 + j + 64, n); });
  const m = all.length / 2, order = Uint32Array.from({ length: m }, (_, i) => i).sort((a, b) => all[a * 2] - all[b * 2] || a - b); return { L, key: Uint32Array.from(order, (i) => all[i * 2]), of: Uint16Array.from(order, (i) => all[i * 2 + 1]) };
}
export function townPost(place, x, y, pad) {
  const M = place.townPosts; if (!M) return false; const k = (Math.floor(x / SQ) + 64) * 4096 + Math.floor(y / SQ) + 64, K = M.key; let a = 0, b = K.length; while (a < b) { const c = (a + b) >> 1; if (K[c] < k) a = c + 1; else b = c; }
  for (; K[a] === k; a++) { const s = M.L[M.of[a]]; if ((s.x - x) ** 2 + (s.y - y) ** 2 < (s.r + Math.min(pad, REACH)) ** 2) return true; } return false;
}
// what he walks on and against, and the cloth the camera stays under: meshes of their own that nobody draws
// The corners are those of the drawn things, read where they lie already: in the list of the town's walls (collider, world.js; a phone) or in their own.  A second list of them for
// walking alone was 2 MB of a small phone.
export function dressWalls(scene, group, buildBvh, collider = null) {
  const ready = [], out = { walls: null, covers: null, ready: null }, hidden = (name, pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingBox(); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ visible: false })); m.name = name; m.visible = false; group.add(m); ready.push(buildBvh(g)); return m; };
  const L = scene.children.filter((o) => o.userData.dress && !NO_BODY.has(o.userData.dress)), M = collider && collider.userData.meshes, C = M && collider.geometry.attributes.position.array, at = new Map(); let lo = Infinity, hi = 0, n = 0, sum = 0;
  if (M) for (const m of M) at.set(m.of, m.at);
  for (const o of L) { const p = o.geometry.attributes.position, a = at.get(p); sum += p.count; if (a === undefined) lo = -1; else { lo = Math.min(lo, a); hi = Math.max(hi, a + p.count); } n += o.userData.upTo; for (let q = 1; q < o.userData.open.length; q += 2) n += o.userData.open[q]; }
  if (L.length) {
    const shared = lo >= 0 && hi - lo === sum, pos = shared ? C.subarray(lo * 3, hi * 3) : new Float32Array(sum * 3), idx = sum > 65535 ? new Uint32Array(n) : new Uint16Array(n); let v = 0, k = 0;
    for (const o of L) { const p = o.geometry.attributes.position, i = o.geometry.index.array; if (shared) v = at.get(p) - lo; else pos.set(p.array.length === p.count * 3 ? p.array : p.array.subarray(0, p.count * 3), v * 3);
      for (let q = 0; q < o.userData.upTo; q++) idx[k++] = i[q] + v; const O = o.userData.open; for (let q = 0; q < O.length; q += 2) for (let r = 0; r < O[q + 1]; r += 3) { idx[k++] = i[O[q] + r] + v; idx[k++] = i[O[q] + r + 2] + v; idx[k++] = i[O[q] + r + 1] + v; } o.userData.open = null; if (!shared) v += p.count; }
    out.walls = hidden('dress_walls', pos, idx); out.shared = shared; }
  const R = scene.userData.covers; if (R) { out.covers = hidden('dress_covers', R[0], R[1]); out.covers.material.side = THREE.DoubleSide; scene.userData.covers = null; }
  out.ready = Promise.all(ready); return out;
}

// ------------------------------------------------------------ what he is told as he walks into a part of the town
export function make(o) {
  let zone = '', t = 0, stay = 0, want = ''; const told = new Map();
  return {
    update(f) {
      const g = o.game && o.game(); if (!f.dt || !g || dressOff.all) return; t += f.dt; if ((stay += f.dt) < 0.5) return; const k = f.hero, z = k ? zoneAt(k.x * 1000, k.y * 1000) : ''; const dt = stay; stay = 0;
      if (z !== want) { want = z; this.held = 0; return; } this.held = (this.held || 0) + dt; if (z === zone || this.held < 2) return; zone = z;
      const w = ZONE_WORDS[z]; if (!w || (told.has(z) && t - told.get(z) < 240)) return; if ((g.inputLocked && g.inputLocked()) || (g.runner && g.runner.state === 'stage')) { zone = ''; return; } told.set(z, t); if (g.hud && g.hud.toast) g.hud.toast(w[o.lang && o.lang() === 'hi' ? 'hi' : 'en'], 2.6);
    },
    testApi() { return { zone: () => zone, zoneAt }; },
  };
}
