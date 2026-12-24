// The rule for the land's roads without a browser (src/land/roads.js): the strip is made along every road of the plan as
// it is made round the hero, on the ground as it is drawn (both grids), and no point of it that can be seen stands more
// than 15 cm over the ground, lies under it, or is more than 20 cm under the water (but at a ford or a ferry's landing).
// The tiles' own roads: test_roadedge.mjs.              node preview/test_roads_ground.mjs [ROADS_GRID=64,32]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { makeSpec, WATER_Y } from './src/land/spec.js';
import { LandFn } from './src/land/height.js';
import { LandRoads } from './src/land/roads.js';
import { buildChunk, gridHeight } from './src/land/build.js';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), J = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/world', f)));
let failed = 0; const check = (w, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${w} ${JSON.stringify(d).slice(0, 600)}`); };
const spec = makeSpec(J('regions.json'), J('locations.json')), fn = new LandFn(spec);
const landing = (x, y) => spec.fords.some((f) => Math.hypot(f.x - x, f.y - y) < Math.max(f.r, 0.03)) || spec.ferries.some((f) => Math.hypot(f.x - x, f.y - y) < (f.w || 0) / 2000 + 0.05);
for (const grid of (process.env.ROADS_GRID || '64,32').split(',').map(Number)) {
  const squares = new Map(); let last = null;
  const ground = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y); if (last && last.x0 === i && last.y0 === j) return gridHeight(last, x, y);
    const key = i + ',' + j; last = squares.get(key); if (!last) { if (squares.size > 60) squares.delete(squares.keys().next().value); squares.set(key, (last = buildChunk(fn, i, j, 1, grid, 0, grid === 64))); } return gridHeight(last, x, y);
  };
  const world = { origin: { x: 0, y: 0 }, tiles: new Map(), tileAt: () => null };
  const roads = new LandRoads({ world, group: new THREE.Group(), fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y), drawnKm: ground }); roads.R = 0.3;
  const all = roads.lines, bad = { over: [], under: [], wet: [] }; let points = 0, most = 0;
  for (const L of all) {
    roads.lines = [L]; let from = null;
    for (let i = 0; i < L.P.length; i += 2) {
      const x = L.P[i], y = L.P[i + 1]; if (from && Math.hypot(x - from[0], y - from[1]) < 0.5 && i < L.P.length - 2) continue; from = [x, y];
      const O = (world.origin = { x: Math.floor(x), y: Math.floor(y) }); roads.update({ x, y }, true);
      const g = roads.mesh.geometry, p = g.attributes.position.array, c = g.attributes.color.array, I = g.index.array; most = Math.max(most, roads.tris);
      for (let k = 0; k < I.length; k += 3) for (const [a, b] of [[1 / 3, 1 / 3], [0.5, 0.5], [0.5, 0], [0, 0.5], [0, 0]]) {
        const at = (A, n, o) => A[I[k] * n + o] * (1 - a - b) + A[I[k + 1] * n + o] * a + A[I[k + 2] * n + o] * b; if (at(c, 4, 3) < 0.05) continue;
        const u = at(p, 3, 0) / 1000 + O.x, v = -at(p, 3, 2) / 1000 + O.y, h = at(p, 3, 1), up = h - ground(u, v), e = [L.r.id, +u.toFixed(3), +v.toFixed(3), +up.toFixed(2)]; points++;
        if (up > 0.15) bad.over.push(e); if (up < 0) bad.under.push(e); if (h < WATER_Y - 0.2 && !landing(u, v)) bad.wet.push([...e, +(h - WATER_Y).toFixed(2)]);
      }
    }
  }
  console.log(`INFO grid ${grid}: ${all.length} roads, ${points} points, most triangles of one road within 300 m ${most}`);
  check(`grid ${grid}: no road stands more than 15 cm over the ground`, !bad.over.length, { n: bad.over.length, some: bad.over.slice(0, 5) });
  check(`grid ${grid}: no road lies under the ground`, !bad.under.length, { n: bad.under.length, some: bad.under.slice(0, 5) });
  check(`grid ${grid}: no road goes on under the water`, !bad.wet.length, { n: bad.wet.length, some: bad.wet.slice(0, 5) });
}
// made in slices while he rides on (in the game: about a millisecond a frame), the old strip stays until the new one is
// ready, and what comes out is the same strip as when made at once
{
  const world = { origin: { x: 8, y: 9 }, tiles: new Map(), tileAt: () => null }, squares = new Map();
  const ground = (x, y) => { const i = Math.floor(x), j = Math.floor(y), key = i + ',' + j; let c = squares.get(key); if (!c) squares.set(key, (c = buildChunk(fn, i, j, 1, 32))); return gridHeight(c, x, y); };
  const make = () => new LandRoads({ world, group: new THREE.Group(), fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y), drawnKm: ground });
  const once = make(); once.update({ x: 8.2, y: 9.6 }, true); once.update({ x: 7.9, y: 9.6 }, true); const whole = once.slices.max;
  const ride = make(); ride.update({ x: 8.2, y: 9.6 }, true); ride.slices = null; const old = ride.mesh.geometry; let frames = 0, kept = true;
  do { ride.update({ x: 7.9, y: 9.6 }); frames++; if (ride.job && ride.mesh.geometry !== old) kept = false; } while (ride.job && frames < 5000);
  const S = ride.slices, same = Buffer.from(ride.mesh.geometry.attributes.position.array.buffer).equals(Buffer.from(once.mesh.geometry.attributes.position.array.buffer));
  check('made in slices, the old strip stays until the new one is ready', kept && !ride.job && frames > 1 && ride.mesh.geometry !== old, { frames, 'longest slice ms': +S.max.toFixed(1), 'all of it ms': +S.ms.toFixed(1), 'at once ms': +whole.toFixed(1) });
  check('made in slices it is the same strip', same, { triangles: ride.tris });
}
// where a fine square meets a coarser one (the phone) the ground has the same height and colour on both sides
{
  let worst = 0, gap = 0, n = 0; const at = [[7, 10], [7, 8], [10, 8], [9, 12], [6, 12]];
  for (const [x, y] of at) { const a = buildChunk(fn, x, y, 1, 64, 0, true), b = buildChunk(fn, x, y + 1, 1, 32), c = buildChunk(fn, x + 1, y, 1, 32);
    for (let i = 0; i <= 64; i++) for (const [k, B, s] of [[64 * 65 + i, b, 1], [i * 65 + 64, c, 33]]) { const p = Math.floor(i / 2); gap = Math.max(gap, Math.abs(a.h[k] - (i % 2 ? (B.h[p * s] + B.h[(p + 1) * s]) / 2 : B.h[p * s]))); for (let q = 0; q < 3; q++) { const o = Math.floor(i / 2), v = i % 2 ? (B.col[o * s * 3 + q] + B.col[(o + 1) * s * 3 + q]) / 2 : B.col[o * s * 3 + q]; worst = Math.max(worst, Math.abs(a.col[k * 3 + q] - v)); n++; } } }
  check('no hard line of colour where squares of different detail meet', worst < 0.002, { points: n, worst: +worst.toFixed(4) });
  check('no gap in the ground where squares of different detail meet', gap < 0.001, { points: n / 3, metres: +gap.toFixed(4) });
}
// a built tile's road: the same edge from the file as built (all first triangles of the pieces, then all second ones:
// pipeline/tile_export.py flat_mesh) and from the phone's packed one (the two of a piece side by side: mobile_pack.mjs)
{
  const tmp = path.join(HERE, `.roadedge_${process.pid}.mjs`); let roadEdge;          // (bvh.js reads its worker as text: bundled, with the same three)
  try { await build({ entryPoints: [process.env.ROADEDGE_SRC || path.join(HERE, 'src/render/roadedge.js')], bundle: true, format: 'esm', external: ['three'], loader: { '.txt': 'text' }, logLevel: 'error', outfile: tmp }); ({ roadEdge } = await import(tmp)); } finally { fs.rmSync(tmp, { force: true }); }
  const N = 24, h = (z) => 2.4 - 1.9 * Math.max(0, (-z - 400) / 200), pos = [], uv = [], one = [], two = [], packed = [], grid = [];
  for (let k = 0; k < N; k++) { const z = -390 - k * 10, o = k * 4; for (const [x, d] of [[495.5, 0.6], [504.5, 0.6], [504.5, -10.6], [495.5, -10.6]]) { pos.push(x, h(z + d) + 0.1, z + d); uv.push(x / 9, d / 9); } one.push(o, o + 1, o + 2); two.push(o, o + 2, o + 3); packed.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  for (let b = 0; b <= 100; b++) for (let a = 0; a <= 100; a++) grid.push(a * 10, h(-b * 10), -b * 10);
  const mesh = (p, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (i) { g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(i); } return new THREE.Mesh(g, new THREE.MeshStandardMaterial()); };
  const lay = async (i) => { const r = mesh(pos, i), g = new THREE.Group(), e = await roadEdge(r, mesh(grid), g); const I = r.geometry.index.array; let left = 0; for (let k = 0; k < I.length; k += 3) if (I[k] !== I[k + 1]) left++; return e && { pieces: e.userData.at.length / 2, bank: e.userData.bank.length / 2, left, p: [...e.geometry.attributes.position.array].join(), i: [...e.geometry.index.array].join() }; };
  const A = await lay(packed.slice()), B = await lay([...one, ...two]);
  check("a tile's road has its faded edge in both orders of the file, the same one", !!A && !!B && A.pieces === N && A.bank > 0 && A.left === 2 * (N - A.bank) && B.left === A.left && A.p === B.p && A.i === B.i, { packed: A && [A.pieces, A.bank, A.left], built: B && [B.pieces, B.bank, B.left] });
}
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
