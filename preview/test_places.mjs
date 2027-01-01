// Can a player walk to every place of the missions (game/world/locations.json)?  The towns the land makes at run time (src/land/towns.js) have
// solid walls, towers and houses; an automatic walk goes through them, a player does not.  Here each of those places is
// checked against the town's own plan, without a browser: nobody can stand in a wall or a house, and from the open land
// outside a way leads there through a gate.   node preview/test_places.mjs     (PLACES_ALL=1: every place in the list)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), json = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f)));
globalThis.self = globalThis;
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'places_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs');
fs.writeFileSync(entry, `export { PLANS } from ${JSON.stringify(path.join(HERE, 'src/game/scene_rooms_plan.js'))}; export { layout } from ${JSON.stringify(path.join(HERE, 'src/land/towns.js'))}; export { LandExplore } from ${JSON.stringify(path.join(HERE, 'src/land/explore.js'))}; export { LandRoads } from ${JSON.stringify(path.join(HERE, 'src/land/roads.js'))}; export { Group } from 'three'; export { makeSpec } from ${JSON.stringify(path.join(HERE, 'src/land/spec.js'))}; export { LandFn } from ${JSON.stringify(path.join(HERE, 'src/land/height.js'))}; export { buildTrees } from ${JSON.stringify(path.join(HERE, 'src/land/build.js'))}; export { cropPlot } from ${JSON.stringify(path.join(HERE, 'src/land/cover.js'))}; export { CLEAR_KM, WATER_Y } from ${JSON.stringify(path.join(HERE, 'src/land/spec.js'))};`);
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.glsl': 'text' } });
const { PLANS, layout, LandExplore, LandRoads, Group, makeSpec, LandFn, buildTrees, cropPlot, CLEAR_KM, WATER_Y } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });

const spec = makeSpec(json('world/regions.json'), json('world/locations.json'));
const land = new LandFn(spec);          // (it says which places have a wall, and where: spec.settlements[].walled, .wallS)
const roadAt = (x, y) => land.sample(x, y, {}).road;
// which missions name a place
const used = new Map();
for (const f of fs.readdirSync(path.join(HERE, '../game/missions')).filter((x) => x.endsWith('.json'))) { const t = fs.readFileSync(path.join(HERE, '../game/missions', f), 'utf8'); for (const m of new Set(t.match(/\bloc_[a-z0-9_]+/g) || [])) { if (!used.has(m)) used.set(m, []); used.get(m).push(f.replace('.json', '')); } }
// the squares with a built tile have their own town (checked in the page): the heart of Hastinapura
const BUILT = (process.env.PLACES_BUILT || '8_9,8_10,9_9,9_10').split(',').map((s) => s.split('_').map(Number)), built = (x, y) => BUILT.some(([a, b]) => Math.floor(x) === a && Math.floor(y) === b);
const R = 0.35;          // half the width of a man
const inside = (b, x, y, pad) => { const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dy = y - b.y; return Math.abs(dx * c + dy * s) < b.hw + pad && Math.abs(-dx * s + dy * c) < b.hd + pad; };
let failed = 0, seen = 0; const bad = [];
for (const s of spec.settlements) for (const chapter of s.kind === 'war_camp' ? [1, 13] : [1]) {
  const reach = s.size * 0.5 + 0.1, here = spec.spots.filter((p) => p[3] && Math.abs(p[0] - s.x) < reach && Math.abs(p[1] - s.y) < reach && !built(p[0], p[1])); if (!here.length || built(s.x, s.y)) continue;
  const L = layout(s, chapter, spec.spots, (x, y) => land.height(x, y), roadAt), H = Math.ceil(L.R + 40), N = 2 * H + 1, free = new Uint8Array(N * N).fill(1);
  for (const b of L.solids) { if (b.ring) continue; const r = Math.hypot(b.hw, b.hd) + 1; for (let j = Math.max(0, Math.floor(b.y - r + H)); j <= Math.min(N - 1, Math.ceil(b.y + r + H)); j++) for (let i = Math.max(0, Math.floor(b.x - r + H)); i <= Math.min(N - 1, Math.ceil(b.x + r + H)); i++) if (free[j * N + i] && inside(b, i - H, j - H, R)) free[j * N + i] = 0; }
  // from the edge of the place inwards, metre by metre
  const way = new Uint8Array(N * N), q = [0]; way[0] = 1;
  while (q.length) { const k = q.pop(), i = k % N, j = (k - i) / N; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= N || y >= N) continue; const n = y * N + x; if (free[n] && !way[n]) { way[n] = 1; q.push(n); } } }
  for (const [px, py, kind, id] of here) {
    seen++; const x = (px - s.x) * 1000, y = (py - s.y) * 1000, hit = L.solids.find((b) => !b.ring && inside(b, x, y, R)), k = (Math.round(y) + H) * N + Math.round(x) + H;
    const item = hit && L.items.find((t) => Math.hypot(t.x - hit.x, t.y - hit.y) < 0.01), reached = Math.max(Math.abs(x), Math.abs(y)) >= H || !!way[k];
    // the way in for him who comes from outside: how far the straight line to the place meets a wall
    const S = s.walled ? s.wallS * 1000 : 0, inTown = S && Math.max(Math.abs(x), Math.abs(y)) < S;
    // (the kings' gate of the rajasuya is the gate of the sacrifice ground outside the walls, not one of the town)
    const gate = /gate/.test(id) && !/palace|yard|stable|rajasuya/.test(id) && S && Math.max(Math.abs(x), Math.abs(y)) < S + 100 ? Math.min(...[[0, S], [0, -S], [S, 0], [-S, 0]].map(([a, b]) => Math.hypot(a - x, b - y))) : 0;
    // a well, an altar or a camp's logs within 3 m of a place: a person set there stands in it (towns.js sets them aside)
    const mid = L.items.find((t) => /^(well|altar|logs)$/.test(t.k) && Math.hypot(t.x - x, t.y - y) < 3);
    const why = mid ? `has a ${mid.k} ${Math.hypot(mid.x - x, mid.y - y).toFixed(1)} m off` : hit ? `stands in a ${item ? item.k : 'solid thing'}` : !reached ? 'no way leads there' : gate > 120 ? `is a gate, but the next opening is ${Math.round(gate)} m off` : null;
    const u = used.get(id) || []; if (why) bad.push({ id, town: s.id, chapter, why, at: [Math.round(x), Math.round(y)], wall: S || null, missions: u });
    if (process.env.PLACES_ALL) console.log(`${why ? 'FAIL' : 'ok  '} ${id} ${s.id} ${Math.round(x)},${Math.round(y)} ${inTown ? 'inside' : 'outside'} ${why || ''}`);
  }
}
// no tent, hut, fire or stake of a camp or a village stands in a river: the lowest corner of each piece is at least half
// a metre over the water line (PLACES_DRY=0: the layout without the ground's heights, to see what this finds)
{
  let wet = 0, pieces = 0; const some = [];
  for (const s of spec.settlements) { if (built(s.x, s.y)) continue; const L = layout(s, 13, spec.spots, process.env.PLACES_DRY === '0' ? null : (x, y) => land.height(x, y), roadAt); let n = 0;
    for (const t of L.items) { if (t.k === 'ship') continue; /* (ships belong there: test_town_streets sees that they float) */ pieces++; const c = Math.cos(t.rot), q = Math.sin(t.rot); if ([[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]].some(([u, v]) => { const a = (u * t.w) / 2, b = (v * t.d) / 2; return land.height(s.x + (t.x + a * c - b * q) / 1000, s.y + (t.y + a * q + b * c) / 1000) < WATER_Y + 0.5; })) n++; }
    if (n) { wet += n; some.push(`${s.id} ${n} of ${L.items.length}`); }
    if (!L.items.length) { wet++; some.push(`${s.id} has nothing left`); } }
  if (wet) failed++; console.log(`${wet ? 'FAIL' : 'PASS'} no piece of a camp or a village stands in water: ${wet} of ${pieces} do${some.length ? ' (' + some.join(', ') + ')' : ''}`);
}
// the fast ride sets him down at a place on dry ground, not in a tent or a hut
{
  const h = (x, y) => land.height(x, y), roads = new LandRoads({ world: { origin: { x: 0, y: 0 }, tiles: new Map(), tileAt: () => null }, group: new Group(), fn: land, spec, phone: true, heightKm: h }); roads.buildGraph();
  const lays = new Map(), towns = { lay: (s) => { if (!lays.has(s)) lays.set(s, layout(s, 13, spec.spots, h, roadAt)); return lays.get(s); } }, me = Object.assign(Object.create(LandExplore.prototype), { land: { fn: land, roads, spec, towns } });
  const wrong = []; let n = 0;
  for (const s of spec.settlements) { if (!s.name || built(s.x, s.y)) continue; n++; const p = me.gateOf(s), at = h(p.x, p.y);
    if (at < WATER_Y + 0.3) wrong.push(`${s.id} ${at.toFixed(1)} m`); else if (towns.lay(s).solids.some((b) => !b.ring && inside(b, (p.x - s.x) * 1000, (p.y - s.y) * 1000, R))) wrong.push(s.id + ' in a solid thing'); }
  if (wrong.length) failed++; console.log(`${wrong.length ? 'FAIL' : 'PASS'} the fast ride ends on dry, free ground: ${n} places${wrong.length ? ', wrong: ' + wrong.join(', ') : ''}`);
}
// a place on the land in deep water (a ford, a ferry, a boat or a landing may be)
for (const [x, y, kind, id, , , wet] of spec.spots) { if (!id || wet || built(x, y)) continue; const h = land.height(x, y); if (h < 0.65 - 1.1) { const t = spec.settlements.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a)); bad.push({ id, town: t.id, chapter: 1, why: `lies in water ${(0.65 - h).toFixed(1)} m deep (${kind})`, at: [Math.round((x - t.x) * 1000), Math.round((y - t.y) * 1000)], wall: null, missions: used.get(id) || [] }); } }
// Round a place of a mission, 35 m clear of crops and trees (people fight there and must be seen), save the places
// meant to lie among them (spec.js greenPlace: a forest place that is no glade or ground, a field named for its crop);
// people and things a mission sets down (spawn_npc, spawn_prop, the end of walk_to) stand on dry ground, as far round the
// place as they are put (6 m; game.js slotFor); in a river scene (kind river, ghat, ferry, boat) they may be in it
const WET_KIND = /river|ghat|ferry|boat|bath|pool|lake|tank/, settled = new Map();
for (const f of fs.readdirSync(path.join(HERE, '../game/missions')).filter((x) => x.endsWith('.json'))) for (const s of json('missions/' + f).stages || []) for (const a of [...(s.on_enter || []), ...(s.on_exit || [])])
  if (a.location && (a.do === 'spawn_npc' || a.do === 'spawn_prop' || (a.do === 'set_npc_task' && a.task === 'walk_to'))) { if (!settled.has(a.location)) settled.set(a.location, new Set()); settled.get(a.location).add(`${f.replace('.json', '')}/${s.id}/${a.id}`); }
let wetN = 0; for (const [x, y, kind, id] of spec.spots) { if (!settled.has(id) || built(x, y)) continue; wetN++; let deep = 0; for (let k = 0; k < 9; k++) { const r = k ? 0.006 : 0; deep = Math.max(deep, WATER_Y - land.height(x + Math.sin(k * 0.785) * r, y + Math.cos(k * 0.785) * r)); }
  if (deep > 0.3 && !WET_KIND.test(kind || '')) { const t = spec.settlements.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a)); bad.push({ id, town: t.id, chapter: 1, why: `sets people or things down in water ${deep.toFixed(1)} m deep: ${[...settled.get(id)].slice(0, 3).join(', ')}`, at: [Math.round((x - t.x) * 1000), Math.round((y - t.y) * 1000)], wall: null, missions: used.get(id) || [], must: true }); } }
console.log(`  (${wetN} places where missions set people or things down: dry ground 6 m round)`);
// and every place reached on foot from the open land (no island, no bank cut off by deep water)
const deep = WATER_Y - 1.1, green = [];
for (const [x, y, kind, id, , g] of spec.spots) {
  if (!id || built(x, y) || x < -23 || y < -19 || x > 39 || y > 43) continue;
  const t = spec.settlements.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a)), u = used.get(id) || [];
  const at = [Math.round((x - t.x) * 1000), Math.round((y - t.y) * 1000)];
  if (g) { green.push(id); } else {
    let crops = 0; const o = {};
    for (let dy = -34; dy <= 34; dy += 2) for (let dx = -34; dx <= 34; dx += 2) { if (dx * dx + dy * dy > 34 * 34) continue; const X = x + dx / 1000, Y = y + dy / 1000; land.sample(X, Y, o); if (cropPlot({ farm: o.farm, forest: o.forest, road: Math.max(o.road, o.street || 0), h: o.h }, X * 1000, Y * 1000, land)) crops++; }
    const tr = buildTrees(land, Math.floor(x), Math.floor(y), 0.011, 1e6, [x - CLEAR_KM, y - CLEAR_KM, x + CLEAR_KM, y + CLEAR_KM]);
    let trees = 0; for (let i = 0; i < tr.length; i += 6) { const X = Math.floor(x) + tr[i] / 1000, Y = Math.floor(y) - tr[i + 2] / 1000; if (Math.hypot(X - x, Y - y) < CLEAR_KM - 0.002) trees++; }
    if (crops || trees) bad.push({ id, town: t.id, chapter: 1, why: `has ${crops ? crops + ' crop clumps' : ''}${crops && trees ? ' and ' : ''}${trees ? trees + ' trees or bushes' : ''} within 35 m`, at, missions: u, must: true });
  }
  // on foot from here (5 m steps) out to 400 m, never through water deeper than a wade
  if (land.height(x, y) >= deep) {
    const ST = Number(process.env.PLACES_STEP || 5), seen = new Set(["0,0"]), q = [[0, 0]]; let out = false;
    while (q.length && !out) { const [i, j] = q.shift(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b, k = I + ',' + J; if (seen.has(k)) continue; seen.add(k); if (Math.hypot(I, J) * ST > 400) { out = true; break; } if (land.height(x + I * ST / 1000, y + J * ST / 1000) >= deep) q.push([I, J]); } if (seen.size > 30000) break; }
    if (!out && seen.size <= 30000) bad.push({ id, town: t.id, chapter: 1, why: 'lies on an island or a bank cut off by deep water (no way on foot to the land 400 m round)', at, missions: u, must: true });
  }
}
// The rooms of the story (halls, chambers, houses: scene_rooms_plan.js) stand on level, dry ground, in no house and no other room, and no
// place of a mission lies in one of their walls (its people and rings would stand in it)
{
  const locs = json('world/locations.json').locations, at = new Map(spec.spots.filter((p) => p[3]).map((p) => [p[3], p])), rooms = [];
  for (const l of locs) { const P = l.set && PLANS[l.set], p = at.get(l.id); if (P && p) rooms.push({ l, P, x: p[0], y: p[1], a: (l.set_turn || 0) * Math.PI / 180 }); }
  const local = (r, x, y) => { const e = (x - r.x) * 1000, s = -(y - r.y) * 1000, c = Math.cos(r.a), n = Math.sin(r.a); return [e * c - s * n, s * c + e * n]; }, world = (r, x, z) => { const c = Math.cos(r.a), n = Math.sin(r.a); return [r.x + (x * c + z * n) / 1000, r.y - (z * c - x * n) / 1000]; };
  for (const r of rooms) {
    const { P, l } = r, tell = (why) => bad.push({ id: l.id, town: l.set, chapter: 1, why, at: [0, 0], missions: used.get(l.id) || [], must: true }), W = P.w / 2, D = P.d / 2, F = D + (P.porch ? 3.4 : 0.6);
    for (const [id, p] of at) { const [x, z] = local(r, p[0], p[1]); if (Math.abs(x) > W + 0.9 || Math.abs(z) > D + 0.9 || (Math.abs(x) < W - 0.5 && Math.abs(z) < D - 0.5)) continue; if (used.has(id)) tell(`has the place ${id} in its wall (${x.toFixed(1)}, ${z.toFixed(1)})`); }
    for (const q of rooms) if (q !== r) { const [x, z] = local(r, q.x, q.y); if (Math.abs(x) < W + q.P.w / 2 + 1 && Math.abs(z) < D + q.P.d / 2 + 1) tell(`stands in ${q.l.id}`); }
    if (built(r.x, r.y)) continue; let lo = 1e9, hi = -1e9; const t = spec.settlements.filter((s) => Math.hypot(s.x - r.x, s.y - r.y) < s.size + 0.2).flatMap((s) => { const L = layout(s, 1, spec.spots, null, roadAt); return L.solids.filter((b) => !b.ring).map((b) => [s, b]); });
    const hits = new Set(); for (let x = -W - 0.5; x <= W + 0.5; x += 1) for (let z = -D - 0.5; z <= F; z += 1) { const [X, Y] = world(r, x, z), h = land.height(X, Y); lo = Math.min(lo, h); hi = Math.max(hi, h); for (const [s, b] of t) if (inside(b, (X - s.x) * 1000, (Y - s.y) * 1000, 0.3)) hits.add(b); }
    if (process.env.PLACES_ALL) console.log(`room ${l.id} ${l.set}: ground ${lo.toFixed(2)} to ${hi.toFixed(2)}, ${hits.size} houses in it`); if (hits.size) tell(`has ${hits.size} houses of the town in it`); if (hi - lo > (P.porch ? 1.3 : 0.4)) tell(`stands on a slope of ${(hi - lo).toFixed(1)} m`); if (lo < WATER_Y + 0.1) tell('stands in water');
  }
  console.log(`  ${rooms.length} rooms of the story looked at`);
}
console.log(`  (kept among crops or trees, as meant: ${green.join(', ')})`);
for (const b of bad) { const use = b.missions.length || /^has a /.test(b.why) || b.must;
  if (use) failed++; console.log(`${use ? 'FAIL' : 'note'} ${b.id} (${b.town}${b.chapter > 1 ? ', in the war' : ''}) ${b.why}; it is ${b.at[0]} m east, ${b.at[1]} m north of the middle${b.wall ? `, the wall is at ${Math.round(b.wall)} m` : ''}; used by ${b.missions.join(', ') || 'no mission'}`); }
console.log(`${failed ? 'FAILED' : 'PASSED'}: ${seen} places in ${spec.settlements.length} towns, villages and camps looked at, ${failed} wrong`); process.exit(failed ? 1 : 0);
