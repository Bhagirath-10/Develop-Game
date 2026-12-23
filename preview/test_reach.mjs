// Can everybody walk to every place the missions name in the built town (the four tiles)?  From each place the way is felt
// back to the street where the game starts, half a metre at a time, with the hero's own rules taken from main.js: the walls
// at knee and breast height, 0.65 m to step up, no deep water.  Without a browser, on the town's real tiles, the places
// where the game itself sets them (Game.location: freeSpot).  Found with it: the king's hall was a closed box, and the
// first step of the palace 0.9 m high (render/doorways.js).
//   node test_reach.mjs           TILES=<assets/tiles>  the real tiles        PROVE=0  without the second part
// The second part takes the palace's doors, then its lower step out again: then places must be out of reach.
// Not looked at: trunks, carts and the things a story place puts there.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const S = 0.5, BODY = 0.25, DEEP = 0.65 - 1.1, CELLS = 400000, DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// who names which place
const used = new Map(); const walk = (o, f) => { if (typeof o === 'string') { if (o.startsWith('loc_')) used.set(o, (used.get(o) || new Set()).add(f)); } else if (o && typeof o === 'object') for (const v of Object.values(o)) walk(v, f); };
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.json') ? [path.join(d, e.name)] : []));
for (const f of files(path.join(GAME, 'missions'))) walk(JSON.parse(fs.readFileSync(f, 'utf8')), path.basename(f, '.json'));

async function look(cut, quiet) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, ['t_08_09', 't_09_09', 't_08_10', 't_09_10']); if (!tiles) return null;
  const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec);
  const near = M.main.near({ world: w }), g = Object.create(M.Game.prototype);
  Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: { position: V() }, npcs: new Map(), hub: { log() {} }, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead }, locCache: new Map(), moved: new Map(), locs: new Map(), manifest: {}, sys: { rawPlace: () => null, builtTile: () => true } });
  const places = spec.spots.filter(([x, y, , id]) => id && used.has(id) && w.tileAt(x, y) && (!quiet || /sabha|palace_/.test(id))).map(([x, y, kind, id]) => { g.rawLocation = () => ({ x, y }); const q = g.location(id); return { id, kind, x: (q.x - 8) * 1000, z: -(q.y - 9) * 1000, off: Math.round(Math.hypot(q.x - x, q.y - y) * 1000) }; });
  // a point's floor when one comes to it with the feet at y; null: a wall, deep water, a step too high or a fall
  const go = (p, a, b, swim) => {
    const q = V(p.x + a * S, 0, p.z + b * S), y = near.floorAt(q, p.y); if (y === null || Math.abs(y - p.y) > 0.65) return null; q.y = y; if (!swim && y < DEEP) return null;
    // (from the middle and both shoulders: a crack between two houses is no way)
    const d = V(a, 0, b), n = d.clone().negate(); for (const k of [0, BODY, -BODY]) if (near.wallAhead(V(p.x + b * k, p.y, p.z + a * k), d, S) || near.wallAhead(V(q.x + b * k, q.y, q.z + a * k), n, S)) return null; return q;
  };
  const key = (p) => `${Math.round(p.x / S)},${Math.round(p.z / S)},${Math.round(p.y)}`, start = near.freeSpot(V(680, 0, -280), 80, 7), home = start, snap = (p) => { const q = V(Math.round(p.x / S) * S, 0, Math.round(p.z / S) * S); q.y = g.ground(q); return q; };
  // best first towards the start; `known`: what hangs together with it
  const feel = (from, known, swim, start = home, MOST = CELLS) => {
    const seen = new Set([key(from)]), heap = [[0, from]], push = (f, p) => { let i = heap.push([f, p]) - 1; while (i) { const j = (i - 1) >> 1; if (heap[j][0] <= heap[i][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let i = 0; ;) { let m = i; for (const j of [2 * i + 1, 2 * i + 2]) if (j < heap.length && heap[j][0] < heap[m][0]) m = j; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return r[1]; };
    let ext = 0; while (heap.length && seen.size < MOST) {
      const p = pop(); if (known.has(key(p)) || Math.hypot(p.x - start.x, p.z - start.z) < 2) { for (const k of seen) known.add(k); return { ok: true, cells: seen.size }; } ext = Math.max(ext, Math.hypot(p.x - from.x, p.z - from.z));
      for (const [a, b] of DIR) { const q = go(p, a, b, swim); if (!q) continue; const k = key(q); if (seen.has(k)) continue; seen.add(k); push(Math.hypot(q.x - start.x, q.z - start.z), q); }
    }
    return { ok: false, cells: seen.size, ext: Math.round(ext), open: heap.length > 0 };
  };
  const known = new Set(), out = []; for (const p of places) { const from = snap(p), r = feel(from, known); if (!r.ok) { r.swim = feel(from, new Set(known), true).ok; out.push({ ...p, ...r, y: from.y }); if (!quiet) console.log(`  out of reach: ${p.id} at ${(8 + p.x / 1000).toFixed(4)}, ${(9 - p.z / 1000).toFixed(4)}: a closed piece of ${r.cells} steps, ${r.ext} m wide${r.swim ? ' (by swimming he gets there)' : ''}; missions: ${[...used.get(p.id)].join(', ')}`); } }
  if (quiet) return { all: places.length, out };
  // the way the radar draws (the grid of nav.js, the last metres felt: ways_tile.js; as ui/radar.js asks for it): no leg through a wall, and its end a short walk from the place
  g.sys.ways = new M.Ways(g); const nav = g.sys.ways.planner.tiles, run = (it) => { let v; do v = it.next(); while (!v.done); return v.value; }, km = (p) => ({ x: 8 + p.x / 1000, y: 9 - p.z / 1000 }), F = (k) => V((k.x - 8) * 1000, 0, -(k.y - 9) * 1000), lines = [], away = [];
  for (const p of places) {
    if (out.some((q) => q.id === p.id)) continue; const pts = run(nav.plan(km(start), km(p))); if (!pts) { lines.push([p.id, 'no way']); continue; } let at = F(pts[0]); at.y = g.ground(at); let bad = null, off = false;
    for (let i = 1; i < pts.length && !bad && !off; i++) { const to = F(pts[i]), l = Math.hypot(to.x - at.x, to.z - at.z), n = Math.max(1, Math.ceil(l / S)), dx = (to.x - at.x) / n, dz = (to.z - at.z) / n; for (let k = 0; k < n && !bad && !off; k++) { const q = V(at.x + dx, 0, at.z + dz); if (Math.abs(q.x - Math.round(q.x / 1000) * 1000) < 1e-3) q.x += 0.01;      // (the very seam of two tiles has no ground)
      if (!w.tileAt(km(q).x, km(q).y)) { off = true; break; } const y = near.floorAt(q, at.y), d = V(dx, 0, dz), m = d.length(); if (m < 1e-6) break; d.divideScalar(m); q.y = y; if (y === null || Math.abs(y - at.y) > 0.65 || near.wallAhead(at, d, Math.max(0, m - 0.3)) || near.wallAhead(q, d.clone().negate(), Math.max(0, m - 0.3))) bad = [+(8 + at.x / 1000).toFixed(4), +(9 - at.z / 1000).toFixed(4), y === null ? 'no floor' : +(y - at.y).toFixed(2)]; at = q; } }
    if (bad) { lines.push([p.id, 'through a wall at', ...bad]); continue; }
    if (off) { away.push(p.id); continue; }      // (over the wide land beyond the four tiles, which is not here)
    const end = snap(at), set = new Set([key(end)]); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) set.add(key(V(end.x + a * S, end.y, end.z + b * S))); const f = feel(snap(p), set, false, end, 4000); if (!f.ok) lines.push([p.id, `ends ${Math.round(Math.hypot(at.x - p.x, at.z - p.z))} m from it, behind a wall`]);
  }
  const throne = places.find((p) => p.id === 'loc_sabha_throne'), garden = run(nav.plan({ x: 9.04, y: 9.506 }, km(throne))), D = (w.tiles.get('t_09_09').place.doors || []).map((d) => ({ x: 9 + d.x / 1000, y: 9 + d.y / 1000 })), by = (pts) => D.map((d) => !!pts && pts.some((q) => Math.hypot(q.x - d.x, q.y - d.y) < 0.0005));
  return { all: places.length, out, lines, away, doors: { street: by(run(nav.plan(km(start), km(throne)))), garden: by(garden) } };
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
// (reached by water only, and meant so: an island, a ferry's middle; each with its reason)
const WATER = { loc_hastina_current: 'the stream itself: the swept men and the drifting pot' };
const r = await look(null);
if (!r) console.log("skipped: the town's real tiles are not at hand");
else {
  const bad = r.out.filter((p) => !(p.swim && WATER[p.id])); say('every place of the missions in the built town is reached on foot', !bad.length && r.all > 100, { places: r.all, out: bad.map((p) => p.id) });
  say('the way on the radar goes there, and through no wall', !r.lines.length && r.away.length < 12, { wrong: r.lines, over_the_wide_land: r.away });
  say('from the street the way to the throne goes through the south door, from the garden through the east door', r.doors.street[0] && !r.doors.street[1] && r.doors.garden[1] && !r.doors.garden[0], r.doors);
  // no tree with its foot inside the city wall or the palace's terrace (a crown hung on the wall without a trunk)
  { const M = await code(null), T = await realTiles(M, ['t_08_09', 't_09_09']); T[0].place.trees.push({ pos: [510.7, 259.2], z: 4.1, size: 1.26, model: 3 });          // (one of school.js's own)
    const n = T.map((e) => { e.collider.geometry.computeBoundsTree(); return M.freeRoots(e.place.trees, e.collider.geometry.boundsTree); }), again = T.map((e) => M.freeRoots(e.place.trees, e.collider.geometry.boundsTree));
    say('trees whose foot was inside something built: lifted onto the terrace, or taken out of the wall', n[0][1] === 1 && n[0][0] === 0 && n[1][0] >= 17 && n[1][1] === 0 && !again.flat().some(Boolean), { lifted_out: n, again, trees: T.map((e) => e.place.trees.length) }); }
  // the grids are made in the page's idle time before anybody asks: then the first line comes at once
  { const M = await code(null), w = worldOf(M, await realTiles(M, ['t_08_09', 't_09_09'])), n = new M.Nav(w), turns = [], me = { x: 8.68, y: 9.28 }; globalThis.requestIdleCallback = (f) => turns.push(f);
    n.warm(me); let k = 0; while (turns.length && k++ < 5000) turns.shift()({ timeRemaining: () => 9 }); delete globalThis.requestIdleCallback;
    const made = n.stats.buildMs, g = n.plan(me, { x: 9.08, y: 9.27 }); while (!g.next().done);
    say('the walk grids are made in idle time, the first line on the radar does not wait for them', k > 1 && k < 5000 && n.stats.built === 2 && n.stats.buildMs === made, { turns: k, built: n.stats.built, grids_ms: Math.round(made) }); }
  if (process.env.PROVE !== '0') for (const [what, a, b] of [['without the doors', 'const w = cut(o, door, cx, cy); if (!w) continue;', 'continue; const w = null;'], ['without the lower step', 'if (!built && hi - lo > STEP.first) {', 'if (false) {']]) {
    const c = await look([['render/doorways.js', a, b]], true); say(`${what} the check fails`, c.out.some((p) => p.id === 'loc_sabha_throne'), c.out.map((p) => p.id));
  }
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
