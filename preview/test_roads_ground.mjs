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

const HERE = path.dirname(fileURLToPath(import.meta.url)), J = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/world', f)));
let failed = 0; const check = (w, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${w} ${JSON.stringify(d).slice(0, 600)}`); };
const spec = makeSpec(J('regions.json'), J('locations.json')), fn = new LandFn(spec);
const landing = (x, y) => spec.fords.some((f) => Math.hypot(f.x - x, f.y - y) < Math.max(f.r, 0.03)) || spec.ferries.some((f) => Math.hypot(f.x - x, f.y - y) < (f.w || 0) / 2000 + 0.05);
for (const grid of (process.env.ROADS_GRID || '64,32').split(',').map(Number)) {
  const squares = new Map(); let last = null;
  const ground = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y); if (last && last.x0 === i && last.y0 === j) return gridHeight(last, x, y);
    const key = i + ',' + j; last = squares.get(key); if (!last) { if (squares.size > 60) squares.delete(squares.keys().next().value); squares.set(key, (last = buildChunk(fn, i, j, 1, grid))); } return gridHeight(last, x, y);
  };
  const world = { origin: { x: 0, y: 0 }, tiles: new Map(), tileAt: () => null };
  const roads = new LandRoads({ world, group: new THREE.Group(), fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y), drawnKm: ground }); roads.R = 0.3;
  const all = roads.lines, bad = { over: [], under: [], wet: [] }; let points = 0, most = 0;
  for (const L of all) {
    roads.lines = [L]; let from = null;
    for (let i = 0; i < L.P.length; i += 2) {
      const x = L.P[i], y = L.P[i + 1]; if (from && Math.hypot(x - from[0], y - from[1]) < 0.5 && i < L.P.length - 2) continue; from = [x, y];
      const O = (world.origin = { x: Math.floor(x), y: Math.floor(y) }); do { roads.at = null; roads.update({ x, y }, true); } while (roads.at === null);          // (its heights come a few a frame)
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
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
