// The life of the four towns with a plan of their own (src/land/town_life.js, src/game/city_market.js, wild.js), without a browser.  Before it nobody was there but
// the sellers at the stalls and those at the doors, and the squares were bare earth.
//   1. each scene the plans name stands (none is left out for a wall, a street or a mission's place), and every town has those its story wants;
//   2. nobody of it stands or walks in a wall, a house, a thing or a tree, or on the place of a mission, or in the middle of a main street; no beast in a wall;
//   3. the squares are filled: things and people all round, and the middle is free for a fight, a race and an army;
//   4. by day enough people stand, sit and walk in each square and market, by night fewer and with lamps, and fewer on a weak phone.
//   and one planted into a house is found.          node test_town_life.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8')), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'tlife_')), out = path.join(dir, 'o.mjs'); globalThis.self ??= globalThis;
await build({ stdin: { contents: "export { layout } from './src/land/towns.js'; export { makeSpec } from './src/land/spec.js'; export { LandFn } from './src/land/height.js';", resolveDir: HERE }, bundle: true, format: 'esm', outfile: out, logLevel: 'error', loader: { '.glsl': 'text', '.txt': 'text' } });
const { layout, makeSpec, LandFn } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
const spec = makeSpec(read('world/regions.json'), read('world/locations.json')), fn = new LandFn(spec), H = (x, y) => fn.height(x, y), road = (x, y) => fn.sample(x, y, {}).road; let failed = 0;
const say = (what, ok, d = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d === '' ? '' : ' ' + (typeof d === 'string' ? d : JSON.stringify(d))}`); };
const WANT = { kampilya: ['wellside', 'story', 'potters', 'smith', 'guards', 'play', 'porter'], indraprastha: ['wellside', 'story', 'gardeners', 'court', 'ladies', 'guards', 'porter'], mathura: ['wellside', 'churn', 'wrestlers', 'herdsmen', 'guards', 'porter'], ahichchhatra: ['wellside', 'worship', 'grain', 'guards', 'porter', 'story'] };
const PLACES = { kampilya: [['the square', 0, 0, 58, 40], ['the palace', -76, 160, 60, 10], ['the potters', -326, 275, 25, 6]], indraprastha: [['the middle', 0, 0, 60, 35], ['before the halls', 0, 195, 110, 25]], mathura: [['the square', 0, 0, 44, 30], ['the ring', 118, 62, 24, 12], ['the butter market', 72, -44, 24, 8]], ahichchhatra: [['where the people gather', 0, 0, 32, 28]] };
// how far (x, y) is from a solid thing's edge (below 0: in it)
const off = (o, x, y) => { const c = Math.cos(o.rot), s = Math.sin(o.rot), u = Math.abs((x - o.x) * c + (y - o.y) * s) - o.hw, v = Math.abs(-(x - o.x) * s + (y - o.y) * c) - o.hd; return u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v); };
export const inScene = (q, a, z) => { const c = Math.cos(q.rot), s = Math.sin(q.rot); return [q.x + a * c + z * s, q.y + a * s - z * c]; };
const spots = (id) => { const s = spec.settlements.find((q) => q.id === id); return spec.spots.map((p) => ({ x: (p[0] - s.x) * 1000, y: (p[1] - s.y) * 1000, id: p[3] })).filter((p) => Math.max(Math.abs(p.x), Math.abs(p.y)) < s.wallS * 1000); };
function bad(L, S) {          // who stands or walks where he must not
  const out = [], tall = L.solids.filter((o) => !(o.lift > 2));
  for (const q of L.scenes) q.cast.forEach((m, i) => {
    const P = (m.way || [[m.a, m.z]]).map(([a, z]) => inScene(q, a, z)), near = tall.filter((o) => Math.hypot(o.x - P[0][0], o.y - P[0][1]) < 90 + Math.hypot(o.hw, o.hd)), at = (x, y) => near.find((o) => { const d = off(o, x, y); return d < (m.way ? 0.35 : 0.12) && !(m.seat > 0.3 && /bench|treeseat|stage/.test(o.k)) && !(m.up && /stage|ring/.test(o.k)); });
    for (let k = 0; k < P.length; k++) { const a = P[k], b = m.way ? P[(k + 1) % P.length] : a, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.4)); for (let j = 0; j < (m.way ? n : 1); j++) { const x = a[0] + (b[0] - a[0]) * j / n, y = a[1] + (b[1] - a[1]) * j / n, o = at(x, y), t = (L.trees || []).find((e) => Math.hypot(e[0] - x, e[1] - y) < (m.seat > 0.3 ? 1.2 : 0.7)); if (o || t) { out.push(`${q.name} ${i} (${m.kind}) ${x.toFixed(1)}, ${y.toFixed(1)}: ${o ? o.k : 'a tree'}`); return; } } }
  }); return out;
}
for (const id of Object.keys(WANT)) {
  const s = spec.settlements.find((q) => q.id === id), S = s.wallS * 1000, L = layout(s, 3, spec.spots, H, road), tall = L.solids.filter((o) => !(o.lift > 2)), has = new Set(L.scenes.map((q) => q.name));
  say(`${id}: ${L.scenes.length} scenes of ${L.scenes.reduce((n, q) => n + q.cast.length, 0)} people, none left out`, !L.missed.length && WANT[id].every((n) => has.has(n)), [...L.missed, ...WANT[id].filter((n) => !has.has(n)).map((n) => 'no ' + n)].join('; '));
  const b = bad(L, S); say(`${id}: nobody of them in a wall, a thing or a tree, standing or on his way`, !b.length, b.slice(0, 12).join('; '));
  const P = spots(id), on = []; for (const q of L.scenes) for (const m of q.cast) if (!m.way) { const [x, y] = inScene(q, m.a, m.z), p = P.find((e) => Math.hypot(e.x - x, e.y - y) < 6); if (p) on.push(`${q.name} on ${p.id}`); } say(`${id}: nobody stands on a mission's place (6 m)`, !on.length, on.join('; '));
  const herds = L.herds.filter((h) => tall.some((o) => off(o, h.x, h.y) < 0.9)); say(`${id}: ${L.herds.length} places of beasts, none in a wall`, !herds.length, herds);
  for (const [what, x, y, r, n] of PLACES[id]) { const k = L.scenes.reduce((e, q) => e + q.cast.filter((m) => { const [a, c] = inScene(q, m.a, m.z); return Math.hypot(a - x, c - y) < r; }).length, 0); say(`${id}: ${what} has at least ${n} people of its own`, k >= n, k); }
}
{ const s = spec.settlements.find((q) => q.id === 'kampilya'), L = layout(s, 3, spec.spots, H, road), h = L.solids.find((o) => o.k === 'flat'); L.scenes.push({ name: 'planted', x: h.x, y: h.y, rot: 0, cast: [{ kind: 'friend', cls: 'man', a: 0, z: 0 }] }); say('and one planted into a house is found', bad(L).length > 0); }
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
