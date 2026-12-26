// The story's own places out on the open land (scene_places.js: a market, a well, a camp, a village) and the ways: does the
// way of the people, of the radar's gold line and of a cut road go round what stands there and in where it is open?
// test_set_ways.mjs asks the same on the towns' real tiles.  Without a browser and without tiles, in seconds.
//   node test_set_ways_land.mjs       SET_ONLY=loc_kampilya,...    SET_ALL=1 every way    PROVE=0 without the second part
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf } from './doc21_world.mjs';
import { raceStarts, sayStarts } from './race_starts.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const only = process.env.SET_ONLY ? process.env.SET_ONLY.split(',') : null, BUILT = [[8, 9], [9, 9], [8, 10], [9, 10], [6, 9], [7, 8], [7, 9], [8, 8], [9, 8]];
const used = new Map(); for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((f) => f.endsWith('.json'))) { const s = JSON.stringify(read('missions/' + f)); for (const m of s.matchAll(/"location": ?"(loc_\w+)"/g)) { if (!used.has(m[1])) used.set(m[1], new Set()); used.get(m[1]).add(f.slice(0, -5)); } }
Math.random = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);

async function look(cut) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), w = worldOf(M, []), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), fn = new M.LandFn(spec);
  w.m.tiles = BUILT.map(([x, y]) => ({ x, y })); w.heightAt = (p) => { const k = w.toWorldKm(p); return fn.height(k.x, k.y); };
  const towns = new M.LandTowns({ world: w, group: new T.Group(), fn, spec, phone: true }), roads = new M.LandRoads({ world: w, group: new T.Group(), fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y) }); w.land = { towns, roads, spec, fn };
  const list = read('world/locations.json').locations, spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }]));
  const g = Object.create(M.Game.prototype); Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), locs: new Map(list.map((l) => [l.id, l])), locCache: new Map(), moved: new Map(), hub: { log() {}, clock: { hour: 10 }, missions: {} }, flags: { get: () => null }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles }, params: new URLSearchParams(), state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, c: { freeSpot: (p) => p, wallAhead: () => null, treeAt: () => null }, camera: null });
  g.rawLocation = (id) => spot.get(id) || null; g.ground = (v) => w.heightAt(v, false);
  const s = Object.create(M.MissionWorld.prototype), built = (k) => BUILT.some(([a, b]) => Math.floor(k.x) === a && Math.floor(k.y) === b); Object.assign(s, { g, cuts: [], dark: null, builtTile: built, rawPlace: () => null }); g.sys = s; const W = s.ways = new M.Ways(g);
  const SP = g.places = new M.ScenePlaces(g); SP.walls = () => {}; SP.list = list.filter((l) => M.SETS[l.set]); g.progress = { chapter: 12 }; SP.plans();
  const run = (it) => { let r; do r = it.next(); while (!r.done); return r.value; }, m = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000, bad = [], none = []; let ways = 0, sets = 0; const times = [], longer = [];
  for (const l of list) {
    const at = spot.get(l.id), S = l.set && M.SETS[l.set]; if (!at || !S || S.plan || built(at) || (only && !only.some((o) => l.id.startsWith(o)))) continue;
    let st = 'on'; try { st = S.state ? S.state(g) : 'on'; } catch { st = 'on'; } SP.build(l, S, at, st || 'on'); const L = SP.live.get(l.id); if (!L || !L.solids.length) { if (L) SP.drop(l.id); continue; } SP.plans(); sets++;
    const solids = L.solids.map((o) => ({ ...W.km(o), r: o.r })), inIt = (p, pad = 0) => solids.some((o) => Math.hypot(o.x - p.x, o.y - p.y) * 1000 < o.r + pad);
    // (the goal is where the game puts him: open ground at the place, or beside the thing that stands on it)
    let goal = at; for (let r = 0; r < 8 && inIt(goal, 0.6); r += 0.4) for (let a = 0; a < 6.28 && inIt(goal, 0.6); a += 0.4) goal = { x: at.x + Math.sin(a) * r / 1000, y: at.y + Math.cos(a) * r / 1000 };
    let wrong = 0, n = 0; const why = [];
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, far = Math.max(0.04, (Math.max(...solids.map((o) => m(o, at))) + 12) / 1000), from = { x: at.x + Math.sin(a) * far, y: at.y + Math.cos(a) * far }; if (inIt(from, 0.6) || W.walls.at(from.x, from.y, 0.5) || W.walls.wet(from.x, from.y)) continue; n++; ways++;
      const t0 = performance.now(), r = run(W.planner.plan(from, goal, {})); times.push(performance.now() - t0); if (!r || !r.ok) { none.push(`${l.id} from ${k * 45}: ${r ? r.why : 'no plan'}`); continue; }
      let hit = null; const P = r.path; for (let i = 1; i < P.length && !hit; i++) { const D = m(P[i - 1], P[i]), N = Math.max(1, Math.ceil(D / 0.25)), ux = (P[i].x - P[i - 1].x) * 1000 / (D || 1), uy = (P[i].y - P[i - 1].y) * 1000 / (D || 1); let held = 0;
        for (let q = 0; q <= N; q++) { const c = { x: P[i - 1].x + (P[i].x - P[i - 1].x) * q / N, y: P[i - 1].y + (P[i].y - P[i - 1].y) * q / N }; if (m(c, goal) < 1.2) break; const shut = [0, 0.7, -0.7, 1.4, -1.4].every((o) => inIt({ x: c.x - uy * o / 1000, y: c.y + ux * o / 1000 }, 0.05)); held = shut ? held + 1 : 0; if (held >= 2) { hit = [Math.round((c.x - at.x) * 1000), Math.round((c.y - at.y) * 1000)]; break; } } }
      longer.push([Math.round(P.reduce((q, p, i) => q + (i ? m(P[i - 1], p) : 0), 0)), l.id, k * 45]);
      if (hit) { wrong++; why.push([k * 45, ...hit]); } else if (process.env.SET_ALL) console.log('   ok', l.id, k * 45, `${Math.round(P.reduce((q, p, i) => q + (i ? m(P[i - 1], p) : 0), 0))} m`);
    }
    if (wrong) bad.push([l.id, l.set, `${wrong} of ${n}`, [...(used.get(l.id) || [])].slice(0, 3).join(' '), why[0]]); SP.drop(l.id); SP.plans();
  }
  const starts = cut ? [] : raceStarts({ M, g, SP, W, w, list, spot, only });
  times.sort((a, b) => a - b); return { starts, longer, bad, none, ways, sets, ms: Math.round(times[Math.floor(times.length * 0.95)] || 0) };
}
const ONE_GATE = new Set(['loc_captive_kings']);          // a prison: a walled yard with one gate, from behind it is a way round the whole wall
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
const r = await look(null); for (const b of r.bad) console.log('  ', ...b); for (const b of r.none) console.log('   no way:', b);
say('the way to a place of the story on the open land goes round what stands there and in where it is open', !r.bad.length && r.sets > (only ? 0 : 20), { sets: r.sets, ways: r.ways, places_wrong: r.bad.length, ms_95: r.ms });
say('to every one of them a way is found', !r.none.length, { none: r.none.length });
sayStarts(r.starts, say, only ? -1 : 5);
if (process.env.PROVE !== '0' && !only) {
  const c = await look([['game/scene_places.js', 'for (const [, L] of stand) out.push(L.wall);', '']]), was = new Map(c.longer.map(([d, id, a]) => [id + a, d])); say('without the repair the way goes through what stands there', c.bad.length >= 5, { places: c.bad.length });
  // (against the way without them, not the straight line: a town's own wall makes some long)
  const more = r.longer.map(([d, id, a]) => [+(d / was.get(id + a)).toFixed(2), id, a]).filter((q) => q[0] > 0 && !(ONE_GATE.has(q[1]) && q[0] < 2.4)).sort((a, b) => b[0] - a[0]); say('the way round is short: never twice as long as straight through', more.length > 100 && more[0][0] < 2, more.slice(0, 3));
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
