// The open ground of the story places takes whole houses or none (src/land/open_ground.js, land.js clearTile): over every
// circle on every built tile the page has, and on a made-up street.  The page's own clearTile runs here on the tiles' files,
// the map's middle moving while it works.  Counted by another way than the page's: a body is what hangs together by its
// corners; torn is one that lost some of its triangles and kept others.
//   node preview/test_whole_houses.mjs            SITE_DIR: another page         HOUSES_OLD=1: the rule before this one (each triangle by itself): must fail
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SITE = process.env.SITE_DIR ? path.resolve(process.env.SITE_DIR) : path.join(HERE, 'site'), DATA = path.join(HERE, '../game'), json = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f)));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'houses-')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs');
fs.writeFileSync(entry, `export { Land } from ${JSON.stringify(path.join(HERE, 'src/land/land.js'))}; export { housesOn, yardsGone } from ${JSON.stringify(path.join(HERE, 'src/land/open_ground.js'))}; export { makeSpec } from ${JSON.stringify(path.join(HERE, 'src/land/spec.js'))}; export * as THREE from 'three'; export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; export { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';`);
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.glsl': 'text', '.txt': 'text' } });
const any = new Proxy(() => any, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any), set: () => true, apply: () => any });      // (a canvas nobody looks at)
let moved = null; const T0 = performance.now(); globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = { search: '', href: 'http://x/' }; globalThis.document = { hidden: false, createElement: () => ({ getContext: () => any, style: {} }), documentElement: { lang: 'en' }, addEventListener() {} }; globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.requestAnimationFrame = (f) => setTimeout(() => { if (moved) moved(); f(performance.now() - T0); }, 0);
const { Land, housesOn, yardsGone, makeSpec, THREE, GLTFLoader, MeshoptDecoder } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let failed = 0; const check = (n, ok, x) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x === undefined ? '' : ' ' + JSON.stringify(x))); if (!ok) failed++; };
const spec = makeSpec(json('world/regions.json'), json('world/locations.json')), all = [...spec.pois.filter((p) => p.clear > 0).map((p) => [p.x, p.y, p.clear, p.id]), ...spec.spots.filter((q) => q[4] > 0).map((q) => [q[0], q[1], q[4], q[3] || 'spot'])];
const OLD = !!process.env.HOUSES_OLD, FLAT = /^(road|street|river|water|moat|yard|crop|sand)/;

// a tile's meshes as the page has them: the drawn ones and the collider made of the solid ones, corner after corner
function tileOf(id, x, y, drawn) {
  const group = new THREE.Group(), P = [], I = [], meshes = []; let at = 0;
  for (const { name, p, i } of drawn) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(i), 1)); const o = new THREE.Mesh(g, { name }); o.name = name; group.add(o); if (FLAT.test(name) && !/^street|^sand/.test(name)) continue; meshes.push({ at, of: g.attributes.position, flat: FLAT.test(name) }); P.push(p); for (const k of i) I.push(k + at); at += p.length / 3; }
  const all = new Float32Array(at * 3); let n = 0; for (const p of P) { all.set(p, n); n += p.length; } const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(all, 3)); cg.setIndex(new THREE.BufferAttribute(Uint32Array.from(I), 1)); const collider = new THREE.Mesh(cg, { name: '' }); collider.name = 'collider'; collider.userData.meshes = meshes; group.add(collider);
  return { tile: { id, x, y }, group, collider, place: { trees: [] }, inAt: 0 };
}
async function clear(e, circles) {
  const L = Object.create(Land.prototype); Object.assign(L, { gt: 0, circles, world: { nearAt: null }, worker: { run: (m) => new Promise((ok) => setTimeout(() => { const { gone, plans } = housesOn(m.part, m.circles); ok(OLD ? { gone: gone.fill(2) } : { gone, yards: yardsGone(plans, m.yards) }); }, 0)) } });
  let k = 0; const step = []; let last = performance.now(); moved = () => { const now = performance.now(); step.push(now - last); last = now; k++; e.group.position.set(k * 500 % 3000, 0, -k * 1000 % 7000); e.group.updateMatrixWorld(true); }; e.group.position.set(700, 0, 300); e.group.updateMatrixWorld(true);
  const t0 = performance.now(); await L.clearTile(e); moved = null; const r = (v) => Math.round(v * 10) / 10, q = e.clearSteps; return { ms: Math.round(performance.now() - t0), frames: k, step: r(q.most), over: r(q.over), open: Math.round(q.open) };
}
// each body of a mesh: its triangles, which of them are gone
function bodies(p, i0, left) {
  const f = new Map(), key = new Map(), w = (v) => { const k = (Math.round((p[v * 3] + 200) * 100) * 200000 + Math.round((p[v * 3 + 2] + 1500) * 100)) * 20000 + Math.round((p[v * 3 + 1] + 50) * 100); let q = key.get(k); if (q === undefined) { key.set(k, (q = v)); f.set(v, v); } return q; }, find = (a) => { while (f.get(a) !== a) { f.set(a, f.get(f.get(a))); a = f.get(a); } return a; };
  const W = Int32Array.from({ length: p.length / 3 }, (_, v) => w(v)); for (let t = 0; t < i0.length; t += 3) { const a = find(W[i0[t]]); f.set(find(W[i0[t + 1]]), a); f.set(find(W[i0[t + 2]]), a); }
  const B = new Map(); for (let t = 0; t < i0.length; t += 3) { const r = find(W[i0[t]]); let b = B.get(r); if (!b) B.set(r, (b = { n: 0, left: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] })); b.n++; if (left(t)) b.left++; for (let q = 0; q < 3; q++) for (let c = 0; c < 3; c++) { const v = p[i0[t + q] * 3 + c]; b.lo[c] = Math.min(b.lo[c], v); b.hi[c] = Math.max(b.hi[c], v); } }
  return [...B.values()].map((b) => Object.assign(b, { x: (b.lo[0] + b.hi[0]) / 2, y: -(b.lo[2] + b.hi[2]) / 2, long: Math.max(b.hi[0] - b.lo[0], b.hi[2] - b.lo[2]) > 26 }));
}
async function tile(id, x, y, drawn, circles, life = []) {
  const C = circles.map(([a, b, r, n]) => [(a - x) * 1000, (b - y) * 1000, r, n]).filter(([a, b, r]) => a > -r && a < 1000 + r && b > -r && b < 1000 + r); if (!C.length) return null;
  const e = tileOf(id, x, y, drawn); e.place.life = life; const before = new Map(drawn.map((d, k) => [k, Uint32Array.from(d.i)])), t = await clear(e, circles), res = { walls: [], torn: [], old: 0, float: [], solid: [], split: [], floors: [], robbed: [], posts: 0, alone: [], lost: [], things: 0, apart: 0, gone: 0, stay: 0, ...t };
  const inside = (a, b) => C.some(([cx, cy, r]) => (a - cx) ** 2 + (b - cy) ** 2 < r * r), at = (b) => { let best = '', d = 1e9; for (const c of C) { const q = Math.hypot(b.x - c[0], b.y - c[1]) - c[2]; if (q < d) { d = q; best = c[3]; } } return best; };
  const stand = [], long = []; let n = 0;
  drawn.forEach((d, k) => { if (FLAT.test(d.name)) return; const i0 = before.get(k), now = e.group.children[k].geometry.index.array, mid = (t) => inside((d.p[i0[t] * 3] + d.p[i0[t + 1] * 3] + d.p[i0[t + 2] * 3]) / 3, -(d.p[i0[t] * 3 + 2] + d.p[i0[t + 1] * 3 + 2] + d.p[i0[t + 2] * 3 + 2]) / 3), left = (t) => now[t] !== now[t + 1] || i0[t] === i0[t + 1];
    for (const b of bodies(d.p, i0, left)) { b.name = d.name; if (b.long) { let n = 0, k = 0; for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) { n++; if (inside(b.lo[0] + (b.hi[0] - b.lo[0]) * (i + 0.5) / 20, -(b.lo[2] + (b.hi[2] - b.lo[2]) * (j + 0.5) / 20))) k++; } if (k < n * 0.4 && b.left < b.n) res.walls.push([d.name, at(b), Math.round(b.x), Math.round(b.y), `${b.left} of ${b.n} left`]); if (k < n * 0.4 && C.some((c) => Math.hypot(b.x - c[0], b.y - c[1]) < c[2] + 60)) long.push(b); continue; } if (b.left && b.left < b.n) res.torn.push([d.name, at(b), Math.round(b.x), Math.round(b.y), `${b.left} of ${b.n} left`, [0, 2, 1].map((c) => +(b.hi[c] - b.lo[c]).toFixed(2)).join(' x ')]); if (b.left) res.stay++; else { res.gone++; b.away = true; } if (C.some((c) => Math.hypot(b.x - c[0], b.y - c[1]) < c[2] + 30)) stand.push(b); }
    for (const b of bodies(d.p, i0, (t) => !mid(t))) if (!b.long && b.left && b.left < b.n) res.old++;
    for (let t = 0; t < now.length; t += 3) if (left(t)) n++; });
  // a long wall that stays keeps what it stands on
  for (const b of stand) if (b.away && b.hi[1] - b.lo[1] > 1) for (const w of long) if (b.x > w.lo[0] && b.x < w.hi[0] && b.y > -w.hi[2] && b.y < -w.lo[2] && Math.abs(b.hi[1] - w.lo[1]) < 0.3) res.walls.push([b.name, at(b), Math.round(b.x), Math.round(b.y), 'gone from under ' + w.name]);
  // the floors of the blocks, the fields: whole or not at all
  drawn.forEach((d, k) => { if (!/^(yard|crop)/.test(d.name)) return; const now = e.group.children[k].geometry.index.array; for (const b of bodies(d.p, before.get(k), (t) => now[t] !== now[t + 1])) { if (b.left && b.left < b.n) res.floors.push([d.name, at(b), Math.round(b.x), Math.round(b.y)]); if (!b.left) { const c = C.map((c) => Math.hypot(b.x - c[0], b.y - c[1]) - c[2]); if (Math.min(...c) > 5) res.floors.push([d.name, 'gone', at(b), Math.round(b.x), Math.round(b.y)]); } } });
  // the collider: the same triangles as the drawn solid meshes
  res.apart = e.collider.geometry.index.count / 3 - n;
  // left alone in the air: what stays, over a metre up, touched something before that went and touches nothing that stays
  const grid = new Map(), cells = (b, f) => { for (let i = Math.floor((b.lo[0] - 0.3) / 6); i <= Math.floor((b.hi[0] + 0.3) / 6); i++) for (let j = Math.floor((b.lo[2] - 0.3) / 6); j <= Math.floor((b.hi[2] + 0.3) / 6); j++) f(i + ' ' + j); }, touch = (a, b) => [0, 1, 2].every((c) => a.lo[c] - 0.25 < b.hi[c] && b.lo[c] - 0.25 < a.hi[c]);
  for (const b of stand) cells(b, (k) => { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b); });
  const lowest = new Map(); for (const [k, l] of grid) lowest.set(k, l.reduce((m, o) => Math.min(m, o.lo[1]), 1e9)); const near = (b) => { const r = []; cells(b, (k) => r.push(lowest.get(k))); return r; };
  for (const b of stand) { if (b.away) continue; const by = new Set(); if (b.lo[1] - Math.min(...near(b)) < 0.6) continue; cells(b, (k) => { for (const o of grid.get(k)) if (o !== b && touch(b, o)) by.add(o); }); const g = Math.min(b.lo[1], ...[...by].map((o) => o.lo[1])); if ([...by].some((o) => o.away) && ![...by].some((o) => !o.away) && b.lo[1] > Math.min(...[...by].map((o) => o.lo[1])) + 0.5) res.float.push([b.name, at(b), Math.round(b.x), Math.round(b.y), +(b.lo[1] - g).toFixed(1)]); }
  // left alone lower down (the post of a porch): what stood on something that went has something left under it or against it
  const close = (a, b) => [0, 1, 2].every((c) => a.lo[c] - 0.06 < b.hi[c] && b.lo[c] - 0.06 < a.hi[c]);
  // (and no house that stays loses a post: what went stood on something that went, or on the ground)
  for (const b of stand) { if (!b.away) continue; let under = false, own = false; cells(b, (k) => { for (const o of grid.get(k)) if (o !== b && close(b, o)) { if (o.away) own = true; else if (o.lo[1] < b.lo[1] - 0.1 && o.hi[1] < b.lo[1] + 0.15) under = true; } }); if (under && !own) res.robbed.push([b.name, at(b), Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, [0, 2, 1].map((c) => +(b.hi[c] - b.lo[c]).toFixed(2)).join(' x ')]); }
  for (const b of stand) { if (b.away) continue; let under = false, held = false; cells(b, (k) => { for (const o of grid.get(k)) if (o !== b && close(b, o)) { if (!o.away) held = true; else if (o.lo[1] < b.lo[1] - 0.1 && o.hi[1] < b.lo[1] + 0.15) under = true; } }); if (under && !held) res.float.push([b.name, at(b), Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, [0, 2, 1].map((c) => +(b.hi[c] - b.lo[c]).toFixed(2)).join(' x ')]); }
  // (and an upright post has it under its own foot: beside a neighbour's step it stands on nothing)
  const foot = (b, o) => o !== b && o.lo[0] < b.x && b.x < o.hi[0] && -o.hi[2] < b.y && b.y < -o.lo[2] && o.lo[1] < b.lo[1] - 0.05 && Math.abs(o.hi[1] - b.lo[1]) < 0.15;
  for (const b of stand) { if (b.hi[1] - b.lo[1] < 1 || Math.max(b.hi[0] - b.lo[0], b.hi[2] - b.lo[2]) > 0.4) continue; const on = new Set(); cells(b, (k) => { for (const o of grid.get(k)) if (foot(b, o)) on.add(o); }); if (!on.size) continue; res.posts++; if ([...on].every((o) => !!o.away !== !!b.away)) res[b.away ? 'robbed' : 'float'].push([b.name, 'post', at(b), Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, [...on].map((o) => [o.lo[0], o.hi[0], -o.hi[2], -o.lo[2], o.hi[1]].map((v) => v.toFixed(2)).join('/')).join(' ')]); }
  // walls and what is over their middle (the roof, the upper floor) go or stay together
  for (const b of stand) if (b.hi[0] - b.lo[0] > 3 && b.hi[2] - b.lo[2] > 3) cells(b, (k) => { for (const o of grid.get(k)) if (o !== b && b.lo[1] < o.lo[1] && o.lo[1] < b.hi[1] + 0.5 && Math.min(o.hi[0] - o.lo[0], o.hi[2] - o.lo[2]) > 3 && Math.hypot(o.x - b.x, o.y - b.y) < 1 && !!o.away !== !!b.away) res.split.push([b.name, o.name, at(b), Math.round(b.x), Math.round(b.y)]); });
  // what still stands in a man's way inside: how deep its middle lies in the circle
  for (const b of stand) if (!b.away && b.hi[1] - b.lo[1] > 0.5) for (const c of C) { const deep = c[2] - Math.hypot(b.x - c[0], b.y - c[1]); if (deep <= 1) continue; const low = stand.reduce((m, o) => (Math.abs(o.x - b.x) < 6 && Math.abs(o.y - b.y) < 6 ? Math.min(m, o.lo[1]) : m), 1e9); if (b.lo[1] < low + 2.1) res.solid.push([b.name, c[3], +deep.toFixed(1)]); }
  // the things before a house and in its yard: gone with the nearest walls, there with them
  const walls = stand.filter((b) => b.hi[0] - b.lo[0] > 2.5 && b.hi[2] - b.lo[2] > 2.5 && b.hi[1] - b.lo[1] > 1.6), rest = new Set(e.place.life);
  for (const l of life) { const [a, b] = l.pos; if ((l.zone !== 'house_front' && l.zone !== 'courtyard') || !C.some((c) => Math.hypot(a - c[0], b - c[1]) < c[2] + 14)) { if (!rest.has(l)) res.lost.push([l.id, l.zone]); continue; }
    let near = null, d0 = 8, d1 = 8; for (const w of walls) { const d = Math.hypot(Math.max(w.lo[0] - a, a - w.hi[0], 0), Math.max(-w.hi[2] - b, b + w.lo[2], 0)); if (d < d0) { d1 = d0; d0 = d; near = w; } else if (d < d1) d1 = d; }
    if (!rest.has(l)) res.things++; if (!near || d1 - d0 < 0.7) continue;          /* (between two houses it may be either's) */ if (near.away && rest.has(l)) res.alone.push([l.id, Math.round(a), Math.round(b)]); if (!near.away && !rest.has(l)) res.lost.push([l.id, Math.round(a), Math.round(b)]); }
  return res;
}
// ---- the page's tiles
async function load(file) {
  const b = fs.readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)); delete j.images; delete j.textures; delete j.samplers; j.materials = (j.materials || []).map((m) => ({ name: m.name })); j.extensionsUsed = (j.extensionsUsed || []).filter((x) => x !== 'KHR_texture_transform'); if (j.extensionsRequired) j.extensionsRequired = j.extensionsRequired.filter((x) => x !== 'KHR_texture_transform');
  let s = JSON.stringify(j); while (Buffer.byteLength(s) % 4) s += ' '; const jb = Buffer.from(s), o = Buffer.concat([b.subarray(0, 20), jb, b.subarray(20 + n)]); o.writeUInt32LE(o.length, 8); o.writeUInt32LE(jb.length, 12);
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); const g = await l.parseAsync(o.buffer.slice(o.byteOffset, o.byteOffset + o.length), ''); g.scene.updateMatrixWorld(true); const r = []; g.scene.traverse((q) => { if (q.isMesh) r.push(q); });
  return r.map((q) => { const a = q.geometry.attributes.position, v = new THREE.Vector3(), p = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(q.matrixWorld); p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z; } return { name: q.material.name, p, i: q.geometry.index.array }; });
}
const T = path.join(SITE, 'assets/tiles'), sum = { tiles: 0, old: 0, walls: [], torn: [], float: [], solid: [], split: [], floors: [], robbed: [], posts: 0, alone: [], lost: [], things: 0, apart: 0, gone: 0 };
for (const id of fs.existsSync(T) ? fs.readdirSync(T).filter((d) => /^t_\d+_\d+$/.test(d)).sort() : []) {
  const f = [`${id}_static_pbr.glb`, `${id}_static.glb`].map((n) => path.join(T, id, n)).find((q) => fs.existsSync(q)); if (!f) continue; const [, x, y] = id.split('_').map(Number), r = await tile(id, x, y, await load(f), all, JSON.parse(fs.readFileSync(path.join(T, id, `${id}_placements.json`))).life || []); if (!r) continue; sum.things += r.things; sum.posts += r.posts;
  console.log('INFO', id, JSON.stringify({ torn_by_the_old_rule: r.old, torn: r.torn.length, float: r.float.length, solid: r.solid.length, bodies_gone: r.gone, ms: r.ms, frames: r.frames, longest_step_ms: r.step, open_after_ms: r.open })); sum.tiles++; sum.old += r.old; sum.gone += r.gone; sum.apart += Math.abs(r.apart); for (const k of ['walls', 'torn', 'float', 'solid', 'split', 'floors', 'robbed', 'alone', 'lost']) sum[k].push(...r[k].map((q) => [id, ...q]));
}
if (sum.tiles) { const s = (l) => ({ n: l.length, first: l.slice(0, 6) }); 
  check('no house is torn: each body is there or gone', !sum.torn.length, { ...s(sum.torn), by_the_old_rule: sum.old });
  check('a long wall that a circle only touches stays as it was built, with its foot (the palace, right of its gate)', !sum.walls.length, s(sum.walls));
  check('walls, upper floor and roof go together', !sum.split.length, s(sum.split));
  check('pots, cots and cattle go with their house, and only they', !sum.alone.length && !sum.lost.length, { gone: sum.things, left_alone: s(sum.alone), lost: s(sum.lost) });
  check('nothing hangs in the air where a house was', !sum.float.length, { ...s(sum.float), posts_looked_at: sum.posts });
  check('a yard is whole or gone', !sum.floors.length, s(sum.floors));
  check('no house that stays loses a post or a beam', !sum.robbed.length, s(sum.robbed));
  check('nothing stands in the open ground', !sum.solid.length, s(sum.solid));
  check('what is drawn and what stands in the way are the same triangles', sum.apart === 0, sum.apart);
} else console.log('INFO no built tiles in this page: only the made-up street');
// ---- a made-up street: three houses turned a little, their eaves over each other, a wall of 60 m behind them, a cart
{
  const M = new Map(), put = (name, pts, faces) => { if (!M.has(name)) M.set(name, { name, p: [], i: [] }); const m = M.get(name); for (const f of faces) { const n = m.p.length / 3; for (const k of f) m.p.push(...pts[k]); for (let q = 1; q + 1 < f.length; q++) m.i.push(n, n + q, n + q + 1); } };
  const turn = (x, y, a) => (u, v, z) => [x + u * Math.cos(a) - v * Math.sin(a), z, -(y + u * Math.sin(a) + v * Math.cos(a))], F = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
  const box = (name, f, u, v, w, d, z0, h) => put(name, [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([a, b, c]) => f(u + a * w / 2, v + b * d / 2, z0 + c * h)), F);
  for (const x of [390, 400, 410]) { const f = turn(x, 500, 0.1); box('brick', f, 0, 0, 9.3, 7, 4, 0.4); box('mud', f, 0, 0, 9, 6, 4.4, 2.8); box('mud', f, 0, 0, 8.7, 5.7, 7.4, 2.5); put('thatch', [[-5.2, -3.7, 9.9], [5.2, -3.7, 9.9], [5.2, 3.7, 9.9], [-5.2, 3.7, 9.9], [-5.2, 0, 12.4], [5.2, 0, 12.4]].map((q) => f(...q)), [[0, 1, 5, 4], [2, 3, 4, 5], [0, 4, 3], [1, 2, 5], [0, 3, 2, 1]]); for (const u of [-4, 0, 4]) box('timber', f, u, -4.4, 0.16, 0.16, 4, 2.6); box('timber', f, 0, -4.4, 9, 0.14, 6.6, 0.16); box('timber', f, 2, -3.02, 1, 0.06, 4.4, 2); }
  const w = turn(400, 512, 0); for (let u = -28; u <= 28; u += 4) box('lime', w, u, 0, 4, 1, 4, 4); const c = turn(400, 470, 0.4); box('timber', c, 0, 0, 2.4, 1.3, 4.7, 0.12); box('timber', c, 0, 0.7, 1.4, 0.08, 4, 0.75); box('timber', c, 0, -0.7, 1.4, 0.08, 4, 0.75);
  const drawn = [...M.values()].map((m) => ({ name: m.name, p: Float32Array.from(m.p), i: m.i }));
  // the circle's edge runs through the middle house and just under the eaves of the first
  const r = await tile('t_00_00', 0, 0, drawn, [[0.403, 0.489, 11, 'the yard']]);
  check('a street: the houses the circle reaches go whole, nothing is torn or left hanging', r.gone > 0 && r.stay > 0 && !r.torn.length && !r.split.length && !r.float.length && !r.apart, { gone: r.gone, stay: r.stay, torn: r.torn.length, split: r.split.length, float: r.float.length, by_the_old_rule: r.old });
  const far = await tile('t_00_00', 0, 0, drawn.map((d) => ({ ...d, i: d.i.slice() })), [[0.4, 0.485, 10.2, 'before the houses']]);
  check('a street: a yard that touches no wall leaves every house', far.gone === 0 && !far.torn.length, { gone: far.gone });
  // a row, wall to wall, as at the royal stables: the gables of the middle house stand on the shared walls, one a hair (4 mm)
  // off its wall's top, one a hand over it (5 cm).  The circle reaches the first two houses; the third's middle is nearer to
  // those gables than their own house's.  They go with their house, and the third keeps all of its own
  M.clear(); const at = turn(0, 0, 0), HOUSES = [[242.43, 259.04, 250.62, 263.87], [250.62, 259.08, 258.38, 264.16], [258.38, 260.07, 264.1, 264.97]], res = {};
  for (const [k, [x0, y0, x1, y1]] of HOUSES.entries()) box('h' + k, at, (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, 5.87, 2.7825);
  const [, , [x2, y2, , y3]] = HOUSES; for (const [n, x, up] of [['gable_west', 250.618, 0.004], ['gable_east', 258.382, 0.004], ['trim_east', 258.382, 0.05], ['trim_third', x2 - 0.002, 0.05]]) { const [a, b] = n === 'trim_third' ? [y2, y3] : [259.08, 264.16]; put(n, [[x, a, 8.6525 + up], [x, b, 8.6525 + up], [x, (a + b) / 2, 10.16]].map((q) => at(...q)), [[0, 1, 2]]); }
  box('roof_third', at, 261.2, 262.5, 6.7, 5.9, 8.66, 2.3); box('pot_third', at, 258.2, 262.5, 0.24, 0.24, 10.97, 0.45);          // (its ridge pot, over its neighbour's wall)
  const row = [...M.values()], one = { name: 'brick', p: Float32Array.from(row.flatMap((m) => m.p)), i: [] }; let from = 0; for (const m of row) { one.i.push(...m.i.map((k) => k + from)); m.from = from; from += m.p.length / 3; }
  const e = tileOf('t_00_00', 0, 0, [one]), g = housesOn({ P: e.collider.geometry.attributes.position.array, I: e.collider.geometry.index.array, meshes: [0], flat: [false] }, [[250, 264, 8]]).gone; for (const m of row) res[m.name] = g[m.from];
  check('a row, wall to wall: a gable on a shared wall goes with its own house, not with the next', ['h0', 'h1', 'gable_west', 'gable_east', 'trim_east'].every((k) => res[k] === 1) && !res.h2 && !res.trim_third && !res.roof_third && !res.pot_third, res);
}
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
