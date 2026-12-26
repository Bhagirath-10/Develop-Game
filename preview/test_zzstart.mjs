// Can everybody walk to every place the missions name in the built town (the four tiles)?  From each place the way is felt
// back to the street where the game starts, half a metre at a time, with the hero's own rules taken from main.js: the walls
// at knee and breast height, 0.65 m to step up, no deep water.  Without a browser, on the town's real tiles, the places
// where the game itself sets them (Game.location: freeSpot).  Found with it: the king's hall was a closed box, and the
// first step of the palace 0.9 m high (render/doorways.js).
//   node test_reach.mjs           TILES=<assets/tiles>  the real tiles        PROVE=0  without the second part
// The second part takes the palace's doors, then its lower step out again: then places must be out of reach.
// Not looked at: trunks, carts and the things a story place puts there.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const SWIM_M = 150, S = 0.5, BODY = 0.25, DEEP = 0.65 - 1.1, CELLS = 400000, DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// who names which place
const used = new Map(); const walk = (o, f) => { if (typeof o === 'string') { if (o.startsWith('loc_')) used.set(o, (used.get(o) || new Set()).add(f)); } else if (o && typeof o === 'object') for (const v of Object.values(o)) walk(v, f); };
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.json') ? [path.join(d, e.name)] : []));
for (const f of files(path.join(GAME, 'missions'))) walk(JSON.parse(fs.readFileSync(f, 'utf8')), path.basename(f, '.json'));

async function look(cut, quiet) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, BUILT); if (!tiles) return null;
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
  // swimming from p, nearest first and through no wall: how far to ground from where he walks on to the others; null: none within SWIM_M
  const bank = (from, known) => {
    const seen = new Set([key(from)]), no = new Set(); let Q = [from], d = (p) => Math.hypot(p.x - from.x, p.z - from.z);
    while (Q.length) { const next = []; for (const p of Q) { if (p.y >= DEEP && !no.has(key(p))) { if (feel(p, known).ok) return Math.round(d(p)); no.add(key(p)); }
      for (const [a, b] of DIR) { const q = go(p, a, b, true); if (!q || d(q) > SWIM_M || seen.has(key(q))) continue; seen.add(key(q)); next.push(q); } } Q = next; }
    return null;
  };
  const known = new Set(), out = []; for (const p of places) { const from = snap(p), r = feel(from, known); if (!r.ok) { r.swimM = quiet ? null : bank(from, known); r.swim = r.swimM !== null;          // (not in the counter-proof: from every step of a bricked-up hall, that took hours)
      out.push({ ...p, ...r, y: from.y }); if (!quiet) console.log(`  out of reach: ${p.id} at ${(8 + p.x / 1000).toFixed(4)}, ${(9 - p.z / 1000).toFixed(4)}: a closed piece of ${r.cells} steps, ${r.ext} m wide${r.swim ? ` (by swimming he gets there, ${r.swimM} m from ground he walks on)` : ''}; missions: ${[...used.get(p.id)].join(', ')}`); } }
  const by = {}; for (const id of w.tiles.keys()) by[id] = 0; for (const p of places) by[w.tileAt(8 + p.x / 1000, 9 - p.z / 1000).tile.id]++;
  if (quiet) return { all: places.length, out };
  // the way the radar draws (the grid of nav.js, the last metres felt: ways_tile.js; as ui/radar.js asks for it): no leg through a wall, and its end a short walk from the place
  g.sys.ways = new M.Ways(g); const nav = g.sys.ways.planner.tiles, run = (it) => { let v; do v = it.next(); while (!v.done); return v.value; }, km = (p) => ({ x: 8 + p.x / 1000, y: 9 - p.z / 1000 }), F = (k) => V((k.x - 8) * 1000, 0, -(k.y - 9) * 1000), lines = [], away = [], far = [];
  for (const p of places) {
    // (over 1.2 km the radar goes by the land's roads: such a town is asked from another of its places, 250 m off or more)
    if (out.some((q) => q.id === p.id)) continue; let src = start; const D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z); if (D2(p, start) > 1200) { const c = places.filter((q) => !out.some((o) => o.id === q.id) && D2(q, p) > 250 && D2(q, p) < 1200).sort((a, b) => D2(a, p) - D2(b, p))[0]; if (!c) { lines.push([p.id, 'nobody to start from']); continue; } src = snap(c); far.push(p.id); }
    const pts = run(nav.plan(km(src), km(p))); if (!pts) { lines.push([p.id, 'no way']); continue; } let at = F(pts[0]); at.y = g.ground(at); let bad = null, off = false;
    for (let i = 1; i < pts.length && !bad && !off; i++) { const to = F(pts[i]), l = Math.hypot(to.x - at.x, to.z - at.z), n = Math.max(1, Math.ceil(l / S)), dx = (to.x - at.x) / n, dz = (to.z - at.z) / n; for (let k = 0; k < n && !bad && !off; k++) { const q = V(at.x + dx, 0, at.z + dz); if (Math.abs(q.x - Math.round(q.x / 1000) * 1000) < 1e-3) q.x += 0.01;      // (the very seam of two tiles has no ground)
      if (!w.tileAt(km(q).x, km(q).y)) { off = true; break; } const y = near.floorAt(q, at.y), d = V(dx, 0, dz), m = d.length(); if (m < 1e-6) break; d.divideScalar(m); q.y = y; if (y === null || Math.abs(y - at.y) > 0.65 || near.wallAhead(at, d, Math.max(0, m - 0.3)) || near.wallAhead(q, d.clone().negate(), Math.max(0, m - 0.3))) bad = [+(8 + at.x / 1000).toFixed(4), +(9 - at.z / 1000).toFixed(4), y === null ? 'no floor' : +(y - at.y).toFixed(2)]; at = q; } }
    if (bad) { lines.push([p.id, 'through a wall at', ...bad]); continue; }
    if (off) { away.push(p.id); continue; }      // (over the wide land beyond the built tiles, which is not here)
    const end = snap(at), set = new Set([key(end)]); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) set.add(key(V(end.x + a * S, end.y, end.z + b * S))); const f = feel(snap(p), set, false, end, 4000); if (!f.ok) lines.push([p.id, `ends ${Math.round(Math.hypot(at.x - p.x, at.z - p.z))} m from it, behind a wall`]);
  }
  // from far away: the radar's own line, by the land's roads and then through the streets of each piece's town; as far as it lies on the
  // built pieces no leg of it runs through a wall (three goals a piece, from four sides 1.6 km off, where one can stand)
  // (up he steps 0.65 m at most, player/moves.js; down he drops: a line off a yard's edge 0.69 m high is no wall, one off a roof or a town wall is still wrong)
  const joint = {}; if (process.env.FAR !== '0') {
    const fn = new M.LandFn(spec), group = new T.Group(); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y })); const towns = new M.LandTowns({ world: w, group, fn, spec, phone: true }), roads = new M.LandRoads({ world: w, group, fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y) });
    const had = w.land; w.land = { towns, spec, fn, roads, heightAt: (v) => { const k = w.toWorldKm(v); return fn.height(k.x, k.y); }, route: (a, b) => { roads.last = null; return roads.route(a, b); } };
    const step = (a, b) => { const l = Math.hypot(b.x - a.x, b.y - a.y) * 1000, n = Math.max(1, Math.ceil(l / S)); return Array.from({ length: n }, (_, k) => ({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n })); };
    const through = (pts) => { const l = pts.slice(1).flatMap((q, i) => step(pts[i], q)); let at = null; for (const k of l) { if (Math.abs(k.x - Math.round(k.x)) < 1e-5 || Math.abs(k.y - Math.round(k.y)) < 1e-5) continue; if (!w.tileAt(k.x, k.y)) { at = null; continue; } const q = F(k); if (!at) { q.y = g.ground(q); at = q; continue; } const y = near.floorAt(q, at.y), d = V(q.x - at.x, 0, q.z - at.z), m = d.length(); if (m < 1e-6) continue; d.divideScalar(m); if (y === null) return [k.x, k.y, 'no floor']; q.y = y;
      if (y - at.y > 0.65 || at.y - y > 1.2 || near.wallAhead(at, d, Math.max(0, m - 0.3)) || near.wallAhead(q, d.clone().negate(), Math.max(0, m - 0.3))) return [+k.x.toFixed(4), +k.y.toFixed(4), +(y - at.y).toFixed(2)]; at = q; } return null; };
    for (const id of w.tiles.keys()) {
      const here = places.filter((p) => !out.some((q) => q.id === p.id) && w.tileAt(km(p).x, km(p).y).tile.id === id), J = joint[id] = { lines: 0, wrong: [], ms: 0 }; for (const p of [0, 0.5, 1].map((t) => here[Math.round(t * (here.length - 1))]).filter((p, i, l) => p && l.indexOf(p) === i)) for (const [dx, dy, side] of [[0, 1.6, 'north'], [1.6, 0, 'east'], [0, -1.6, 'south'], [-1.6, 0, 'west']]) {
        const b = km(p), a = { x: b.x + dx, y: b.y + dy }; if (fn.height(a.x, a.y) < 0.2 || (w.tileAt(a.x, a.y) && near.wallAhead(V(F(a).x, g.ground(F(a)), F(a).z), V(1, 0, 0), 1))) continue; if (w.tileAt(a.x, a.y) && !run(nav.exit(a)) && !run(nav.exit(a, null, 0.5))) continue;          // (nobody stands in a yard that is closed on all sides)
        const R = Object.create(M.Radar.prototype), pos = w.toLocal(a.x, a.y), game = { hud: null, sys: g.sys }; Object.assign(R, { o: { world: w, state: { pos }, game: () => game, waypoint: () => b, phone: true }, nav: new M.Nav(w), landNav: new M.LandNav(w), felt: null, route: null, job: null, target: null, planAt: { t: -1e9, x: 0, y: 0, tx: NaN, ty: NaN }, planMs: 0, jobMs: 0 });
        const t0 = performance.now(); let n = 0; do R.pump(1e6 + n * 500, 100); while (R.job && ++n < 400); J.lines++; J.ms = Math.max(J.ms, Math.round(R.jobMs));
        // (the river lies between and the land's roads say that they do not help, land/roads.js search(): the straight line is what the game draws there)
        const wet = () => { for (let k = 0; k <= 80; k++) if (fn.height(a.x + (b.x - a.x) * k / 80, a.y + (b.y - a.y) * k / 80) < 0) return true; return false; };
        if (!R.routeOk && !w.land.route(a, b) && wet()) (J.over_the_river || (J.over_the_river = [])).push([p.id, side]); else if (!R.routeOk) J.wrong.push([p.id, side, 'no way', Math.round(performance.now() - t0)]); else { const bad = through(R.route.slice(0, -1)); if (bad) { const i = R.route.findIndex((q, i, l) => i + 1 < l.length && Math.abs(Math.hypot(q.x - bad[0], q.y - bad[1]) + Math.hypot(l[i + 1].x - bad[0], l[i + 1].y - bad[1]) - Math.hypot(q.x - l[i + 1].x, q.y - l[i + 1].y)) < 1e-5); J.wrong.push([p.id, side, 'through a wall at', ...bad, 'no way between', ...((R.felt && R.felt.stats.none) || []).map((q) => `${q.x.toFixed(4)},${q.y.toFixed(4)}`), 'leg', i, ...R.route.slice(Math.max(0, i), i + 2).map((q) => `${q.x.toFixed(4)},${q.y.toFixed(4)}`)]); } }
      }
    }
{ const a = { x: 9.215, y: 9.445 }, v = F(a); v.y = g.ground(v); console.log('INFO loop done; at the start y', v.y, 'wide', [0.3, 1, 3].map((r) => [...Array(8).keys()].map((n) => near.wallAhead(v, V(Math.sin(n * Math.PI / 4), 0, Math.cos(n * Math.PI / 4)), r) ? 'x' : 'o').join('')).join(' ')); const L = w.land; w.land = null; console.log('INFO without the wide land', [0.3, 1, 3].map((r) => [...Array(8).keys()].map((n) => near.wallAhead(v, V(Math.sin(n * Math.PI / 4), 0, Math.cos(n * Math.PI / 4)), r) ? 'x' : 'o').join('')).join(' ')); w.land = L; }
    { const nav2 = nav, ang = [...Array(8).keys()].map((n) => n * Math.PI / 4);
      const free = (x, y, r = 0.35) => { const v = F({ x, y }); v.y = g.ground(v); return v.y !== null && ang.every((n) => !near.wallAhead(v, V(Math.sin(n), 0, Math.cos(n)), r)); };
      const ask = (a, b) => { const R = Object.create(M.Radar.prototype), pos = w.toLocal(a.x, a.y), game = { hud: null, sys: g.sys }; Object.assign(R, { o: { world: w, state: { pos }, game: () => game, waypoint: () => b, phone: true }, nav: new M.Nav(w), landNav: new M.LandNav(w), felt: null, route: null, job: null, target: null, planAt: { t: -1e9, x: 0, y: 0, tx: NaN, ty: NaN }, planMs: 0, jobMs: 0 }); let n = 0; do R.pump(1e6 + n * 500, 100); while (R.job && ++n < 400); return R; };
      const a0 = { x: 9.215, y: 9.445 }, goals = [{ x: 7.615, y: 9.445 }, km(places.find((p) => p.id === 'loc_sabha_throne'))];
      const fs1 = near.freeSpot(V(F(a0).x, g.ground(F(a0)), F(a0).z), 8, 0.8), fk = km(fs1); console.log('INFO the given start free for a body', free(a0.x, a0.y), 'freeSpot puts him at', fk.x.toFixed(4), fk.y.toFixed(4), 'free there', free(fk.x, fk.y));
      for (const b of goals) { for (const [n, a] of [['given', a0], ['freeSpot', fk]]) { const R = ask(a, b); console.log('INFO', n, 'to', b.x.toFixed(2), 'ok', R.routeOk, 'wall', JSON.stringify(R.route && through(R.route.slice(0, -1))), 'first', R.route.slice(0, 3).map((q) => `${q.x.toFixed(4)},${q.y.toFixed(4)}`).join(' ')); }
        let real = 0, badReal = [], tight = 0, badTight = 0; for (let i = -10; i <= 10; i += 1) for (let j = -10; j <= 10; j += 1) { const a = { x: a0.x + i / 1000 + 1.3e-5, y: a0.y + j / 1000 + 1.7e-5 }; const f = free(a.x, a.y); if (!run(nav.exit(a)) && !run(nav.exit(a, null, 0.5))) continue; const R = ask(a, b), bad = R.routeOk && through(R.route.slice(0, -1)); if (f) { real++; if (bad) badReal.push([i, j, ...bad]); } else { tight++; if (bad) badTight++; } }
        console.log('INFO round the start, a man can stand:', real, 'line through a wall:', badReal.length, JSON.stringify(badReal.slice(0, 12)), '| pressed in a wall:', tight, 'line through a wall:', badTight); } }
    if (process.env.ZZONLY) process.exit(0);
    w.land = had;
  }
  const throne = places.find((p) => p.id === 'loc_sabha_throne'), garden = run(nav.plan({ x: 9.04, y: 9.506 }, km(throne))), D = (w.tiles.get('t_09_09').place.doors || []).map((d) => ({ x: 9 + d.x / 1000, y: 9 + d.y / 1000 })), thru = (pts) => D.map((d) => !!pts && pts.some((q) => Math.hypot(q.x - d.x, q.y - d.y) < 0.0005));
  return { all: places.length, by, out, lines, away, joint, far: far.length, doors: { street: thru(run(nav.plan(km(start), km(throne)))), garden: thru(garden) } };
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
// (reached by water only, and meant so: an island, a ferry's middle; each with its reason)
// places in the water that are meant so, each with its reason: from the bank he swims there, not farther than so many metres and through no wall
const WATER = { loc_hastina_child: [80, 'the child is swept off the steps: 95 m along the bank, chest deep'], loc_hastina_current: [SWIM_M, 'the middle of the stream: where the swept men and the pot drift to'] };
const r = await look(null);
if (!r) console.log("skipped: the town's real tiles are not at hand");
else {
  const bad = r.out.filter((p) => !(p.swim && WATER[p.id] && p.swimM <= WATER[p.id][0])); say('every place of the missions in the built town is reached on foot', !bad.length && r.all > 100, { places: r.all, in_tile: r.by, out: bad.map((p) => p.id) });
  say('the way on the radar goes there, and through no wall', !r.lines.length && r.away.length < 12, { wrong: r.lines, over_the_wide_land: r.away, asked_from_nearer: r.far });
  for (const [id, J] of Object.entries(r.joint)) say(`from far away into ${id}: by the land's roads and through its streets, no wall`, J.lines > 0 && !J.wrong.length, J);
  say('from the street the way to the throne goes through the south door, from the garden through the east door', r.doors.street[0] && !r.doors.street[1] && r.doors.garden[1] && !r.doors.garden[0], r.doors);
  // no tree with its foot inside the city wall or the palace's terrace (a crown hung on the wall without a trunk)
  { const M = await code(null), T = await realTiles(M, ['t_08_09', 't_09_09']); T[0].place.trees.push({ pos: [510.7, 259.2], z: 4.1, size: 1.26, model: 3 });          // (one of school.js's own)
    const n = T.map((e) => { e.collider.geometry.computeBoundsTree(); return M.freeRoots(e.place.trees, e.collider.geometry.boundsTree); }), again = T.map((e) => M.freeRoots(e.place.trees, e.collider.geometry.boundsTree));
    say('trees whose foot was inside something built: lifted onto the terrace, or taken out of the wall', n[0][1] === 1 && n[0][0] === 0 && n[1][0] >= 17 && n[1][1] === 0 && !again.flat().some(Boolean), { lifted_out: n, again, trees: T.map((e) => e.place.trees.length) }); }
  // the grids are made before there is a goal, between two pictures: also on a phone, where the radar is drawn on every third
  // picture only (its own gap was taken for a slow page, and nothing was made ahead)
  { const M = await code(null), w = worldOf(M, await realTiles(M, ['t_08_09', 't_09_09'])), pos = w.toLocal(8.68, 9.28), turns = [], R = Object.create(M.Radar.prototype), now = performance.now; let add = 0, k = 0, slow = 0;
    Object.assign(R, { o: { world: w, state: { pos }, game: () => null, waypoint: () => null, phone: true }, nav: new M.Nav(w), route: null, job: null, foes: [], planAt: { t: -1e9 } }); globalThis.requestIdleCallback = (f) => turns.push(f); performance.now = () => now.call(performance) + add;
    const pictures = (most, ms) => { while (R.nav.stats.built < 2 && k++ < most) { add += ms; if (k % 3) R.hurry(performance.now()); else { R.picture(); R.idle(); } if (turns.length) turns.shift()({ timeRemaining: () => 9 }); } };
    pictures(300, 60); slow = R.nav.stats.built; k = 0; pictures(5000, 33); performance.now = now; delete globalThis.requestIdleCallback;
    say('the walk grids are made ahead between two pictures of a phone in time, not of one that is late', slow === 0 && R.nav.stats.built === 2 && k < 5000, { pictures: k, built: R.nav.stats.built, late: slow }); }
  if (process.env.PROVE !== '0') { const c = await look([['ui/radar.js', 'if (!p || !tiles) return p;', 'return p;']]), n = Object.values(c.joint).reduce((k, J) => k + J.wrong.length, 0); say('by the roads alone the line from far away runs through walls', n > 0, { wrong: n }); }
  if (process.env.PROVE !== '0') for (const [what, a, b] of [['without the doors', 'const w = cut(o, door, cx, cy); if (!w) continue;', 'continue; const w = null;'], ['without the lower step', 'if (!built && hi - lo > STEP.first) {', 'if (false) {']]) {
    const c = await look([['render/doorways.js', a, b]], true); say(`${what} the check fails`, c.out.some((p) => p.id === 'loc_sabha_throne'), c.out.map((p) => p.id));
  }
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
