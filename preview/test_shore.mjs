// Where the hero is set down beside water (src/game/shore.js): every scene's start (params.start_at) of all missions on dry
// ground, the banks of the boat rides (params.boat_ride) from every side, and made-up banks: a slope, a cut bank, a bar of
// sand, a bath.                                     node preview/test_shore.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DATA = path.join(HERE, '../game'), json = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f)));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shore-')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs');
fs.writeFileSync(entry, ['game/shore.js', 'game/set_down.js', 'land/spec.js', 'land/height.js', 'land/towns.js'].map((f) => `export * from ${JSON.stringify(path.join(HERE, 'src', f))};`).join('\n') + "\nexport * as THREE from 'three';");
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.glsl': 'text', '.txt': 'text' } });
const { THREE, bodyOn, dryStart, walksOn, stepAshore, DRY_H, WATER_Y, makeSpec, LandFn } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let failed = 0; const check = (n, ok, x) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x === undefined ? '' : ' ' + JSON.stringify(x))); if (!ok) failed++; };
const V = (x, z) => new THREE.Vector3(x, 0, z), spec = makeSpec(json('world/regions.json'), json('world/locations.json')), land = new LandFn(spec), spots = new Map(spec.spots.filter((s) => s[3]).map((s) => [s[3], { x: s[0], y: s[1] }]));
const starts = new Map(), rides = new Map();
for (const f of fs.readdirSync(path.join(DATA, 'missions')).filter((f) => f.endsWith('.json'))) (function walk(o) { if (!o || typeof o !== 'object') return; if (!Array.isArray(o) && o.params) { if (o.params.start_at) starts.set(o.params.start_at, f.slice(0, -5)); if (o.params.boat_ride) rides.set(o.location || o.target, f.slice(0, -5)); } for (const v of Object.values(o)) walk(v); })(json('missions/' + f));
// metres round a place on the open land
const round = (id) => { const k = spots.get(id); return k && ((p) => land.height(k.x + p.x / 1000, k.y - p.z / 1000)); };

// the scene starts: also when the free spot found for him (8 m round, off things) lies on the water's side
{
  const lost = [], wet = []; let n = 0, before = 0;
  for (const [id, m] of starts) { const g = round(id); if (!g) { lost.push(id); continue; }
    for (let a = 0; a < 16; a++) for (const r of [0, 4, 8]) { const spot = V(Math.cos(a * Math.PI / 8) * r, 3.2 + Math.sin(a * Math.PI / 8) * r); n++; if (g(spot) < DRY_H) before++; const p = dryStart(g, (q) => q, V(0, 0), spot); if (g(p) < DRY_H) wet.push([m, id, +(g(p) - WATER_Y).toFixed(2)]); } }
  check('every scene starts on dry ground', starts.size > 20 && !lost.length && !wet.length, { places: starts.size, looks: n, before, wet: wet.slice(0, 5), lost });
}
// the banks of the boat rides, he coming from any side out of deep water
{
  let n = 0, none = 0; const bad = [];
  for (const [id, m] of rides) { const g = round(id); if (!g) { bad.push(id); continue; }
    for (let a = 0; a < 48; a++) for (let r = 58; r > 3; r -= 3) { const from = V(Math.cos(a * Math.PI / 24) * r, Math.sin(a * Math.PI / 24) * r), to = from.clone().negate().normalize(); if (!(g(from) < WATER_Y - 0.3)) continue; const on = (k) => g(from.clone().addScaledVector(to, k)) >= WATER_Y - 0.3; if (!on(3) || !on(7)) continue;
      n++; const p = stepAshore(g, from, to); if (!p) none++; else if (g(p) < WATER_Y - 0.11) bad.push([m, id, a, +(g(p) - WATER_Y).toFixed(2)]); } }
  check('out of the boat he stands on a bank he can walk up', rides.size > 0 && n > 20 && !bad.length && !none, { rides: rides.size, landings: n, 'no bank': none, bad: bad.slice(0, 5) });
}
// a road that is cut for one who rows (params.boat_ride and cut_to_m): he goes on in the boat, on the water.  Counted as a man
// on foot he was set down on a walker's way, in a corner of the far bank (systems.js putOnRoad, boat.js board).
{
  const bad = [], seen = []; let n = 0;
  for (const f of fs.readdirSync(path.join(DATA, 'missions')).filter((f) => f.endsWith('.json'))) { const m = json('missions/' + f); let last = m.giver && m.giver.location;
    for (const s of m.stages) for (const o of s.objectives) { const P = o.params || {}, to = o.location;
      if (P.boat_ride) { n++; const who = `${m.id} ${s.id}.${o.id}`; const on = bodyOn({ c: null }, o); if (on !== 'boat') bad.push([who, 'goes on as: ' + on]);
        const a = spots.get(P.start_at || last), b = spots.get(to); if (P.cut_to_m && a && b && a !== b) {
          const d = Math.hypot(a.x - b.x, a.y - b.y) * 1000; if (d > P.cut_to_m) { const g = round(to), at = V((a.x - b.x) * 1000 / d * P.cut_to_m, -(a.y - b.y) * 1000 / d * P.cut_to_m), wet = (p) => g(p) < WATER_Y - 0.3; let off = null;
            for (let r = 0; r <= 90 && off === null; r += 6) for (let i = 0; i < 16; i++) { const k = i * Math.PI / 8, e = V(Math.sin(k), Math.cos(k)); if (wet(at.clone().addScaledVector(e, r)) && wet(at.clone().addScaledVector(e, r + 4))) { off = r; break; } }
            seen.push(off); if (off === null || off > 30) bad.push([who, `water ${off === null ? 'nowhere near' : off + ' m aside'} where the road goes on, ${P.cut_to_m} m before ${to}`]); } } }
      if (to && !o.optional) last = to; } }
  check('who rows goes on in the boat, on the water, when his road is cut', n > 5 && !bad.length, { goals: n, 'metres to the water': seen, bad });
}
// made-up banks: the water is before z = 0, he comes along +z
{
  const to = V(0, 1), from = V(0, -5), W = WATER_Y, slope = (p) => W + p.z * 0.25, cut = (p) => (p.z < 1 ? W - 0.05 : W + 2.4), half = (p) => (p.x > -1.5 ? cut(p) : slope(p)), bar = (p) => (p.z < 0 || p.z > 2 ? W - 1 : W + 0.3), bath = (p) => (Math.hypot(p.x, p.z) < 6 ? W - 0.6 : W + 1);
  const a = stepAshore(slope, from, to), c = stepAshore(half, from, to);
  check('a slope: ashore straight on', !!a && Math.abs(a.x) < 0.01 && slope(a) > W - 0.11, a);
  const up = stepAshore(cut, from, to);
  check('a cut bank: never at its foot, on top of it if that is near', !walksOn(cut, V(0, 0.5), to) && !!up && cut(up) > W + 2 && stepAshore((p) => (p.z < 0 ? W - 1 : cut(p.clone().setZ(p.z - 16.5))), from, to).z < 10.6, up);
  check('a cut bank with a slope beside it: ashore where he can walk on', !!c && walksOn(half, c, to) && (c.x < -1.5 || half(c) > W + 2), c);
  check('a bar of sand in the water is no bank', stepAshore(bar, from, to) === null);
  const in_ = V(0, 3.2); check('a scene in a bath stays in the bath', dryStart(bath, (q) => q, V(0, 0), in_) === in_);
  const out_ = dryStart(slope, (q) => q, V(0, 6), V(0, -2)); check('a start that slid into the river comes back to the dry', slope(out_) >= DRY_H, out_);
}
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
