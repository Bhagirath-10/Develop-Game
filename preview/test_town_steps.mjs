// The eight capitals come in a little in each picture (land/towns.js laid, go): their plan (up to 60 ms of work on a desk, several times that on a phone) and their meshes are made in steps with an eye on the clock.
//   the same town comes out as at one go: as many corners in every mesh, as many pieces and solids;   no step of it takes more than MOST ms (each step the best of four runs: other programs of the machine, the tidying of the memory);   the old mesh stands till the new one is there
//   node test_town_steps.mjs      TOWN=mathura
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = import.meta.dirname, read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8')), out = path.join(os.tmpdir(), `town_steps_${process.pid}.mjs`), MOST = +(process.env.MOST || 8);
await build({ stdin: { contents: "export { LandTowns, laying } from './src/land/towns.js'; export { makeSpec } from './src/land/spec.js'; export { LandFn } from './src/land/height.js'; export * as THREE from 'three';", resolveDir: HERE }, bundle: true, format: 'esm', outfile: out, logLevel: 'error', loader: { '.txt': 'text' } });
globalThis.document ||= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {} }) };
const M = await import(pathToFileURL(out)); fs.unlinkSync(out); const T = M.THREE, spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), fn = new M.LandFn(spec);
let bad = 0; const say = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d === undefined ? '' : ' ' + JSON.stringify(d)}`); };
const world = { origin: { x: 0, y: 0 }, m: {}, tileAt: () => null }, make = () => new M.LandTowns({ world, group: new T.Group(), fn, spec, phone: true, chapter: () => 3 });
const corners = (p) => { const r = {}; p.group.traverse((o) => { if (o.isMesh) r[o.name] = (r[o.name] || 0) + o.geometry.attributes.position.count * (o.isInstancedMesh ? o.count : 1); }); return JSON.stringify(Object.entries(r).sort()); };
for (const id of (process.env.TOWN || 'girivraja,takshashila,viratanagara,dwaraka,indraprastha,kampilya,mathura,ahichchhatra').split(',')) {
  const s = spec.settlements.find((q) => q.id === id), far = { x: s.x + s.size * 0.5 + 0.9, y: s.y }, one = make(); one.make(s, far); const want = corners(one.places.get(id)); let got, n, gap = 0, moved = '';
  for (let run = 0; run < 2; run++) {
    const t = make(); n = 0; while (!t.places.has(id) && n < 3000) { if (n % 15 === 0) t.update(far); else t.work(far); n++; } if (!t.places.has(id)) break; got = corners(t.places.get(id));
    // he goes on 100 m: made again, and never a moment without the town
    const on = { x: far.x - 0.1, y: s.y }, old = t.places.get(id); for (let i = 0; i < 3000 && t.places.get(id) === old; i++) { if (i % 15 === 0) t.update(on); else t.work(on); if (!t.places.has(id) || !t.group.children.some((g) => g.name === 'town_' + id)) gap++; } if (t.places.get(id) === old) gap = -1; else { const o2 = make(); o2.make(s, on); if (corners(t.places.get(id)) !== corners(o2.places.get(id))) moved = 'another town'; }
  }
  const best = [], step = (at, g) => { for (;;) { const t = performance.now(), r = g.next(), d = performance.now() - t; best[at] = Math.min(best[at] ?? Infinity, d); at++; if (r.done) return at; } };
  for (let run = 0; run < 4; run++) { const t = make(), i = step(0, M.laying(s, 3, spec.spots, (x, y) => fn.height(x, y), (x, y) => fn.roadAt(x, y))); while (!t.footed(s)); step(i, t.making(s, { x: s.x + 0.02, y: s.y })); } const most = Math.max(...best);
  { let nan = ''; one.places.get(id).group.traverse((o) => { if (o.isMesh) for (const [k, a] of Object.entries(o.geometry.attributes)) if (a.array.some && a.array.some((v) => v !== v)) nan += ` ${o.name}.${k}`; }); say(`${id}: every corner has its place and its colour`, !nan, nan || undefined); }
  say(`${id}: made in ${n} steps it is the town that it is at one go`, got === want, got === want ? undefined : [got, want]); say(`${id}: a new one takes the old one's place, no moment without`, gap === 0 && !moved, gap || moved || undefined); say(`${id}: none of its ${best.length} steps is longer than ${MOST} ms`, most <= MOST, +most.toFixed(1));
}
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exitCode = bad ? 1 : 0;
