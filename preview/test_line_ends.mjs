// The search for the gold line always ends: with a way, with a way to beside the goal, or with "no way" and the straight line.
// The radar's own code in node, 3 ms of work a picture as on a phone, without the time between the pictures; what is counted is
// pictures and work, not the clock.       node test_line_ends.mjs        TILES=<assets/tiles>
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8'));
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
const M = await code(null), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, BUILT);
if (tiles) {
  const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y })); const all = new Map(w.tiles);
  const near = M.main.near({ world: w }), list = read('world/locations.json').locations, spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }]));
  const g = Object.create(M.Game.prototype); Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), locs: new Map(list.map((l) => [l.id, l])), locCache: new Map(), moved: new Map(), hub: { log() {} }, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt: () => null }, state: { pos: V(), yaw: 0 }, heat: null, manifest: { tiles: w.m.tiles } });
  g.rawLocation = (id) => spot.get(id) || null; g.ground = (v) => w.heightAt(v, false); const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, cuts: [], dark: null, builtTile: (k) => !!w.tileAt(k.x, k.y), rawPlace: () => null }); g.sys = s; s.ways = new M.Ways(g);
  // a radar without its picture
  let target = null, clock = 0; const radar = () => { const R = Object.create(M.Radar.prototype); Object.assign(R, { o: { world: w, state: g.state, game: () => g, waypoint: () => target, phone: true }, nav: new M.Nav(w), landNav: null, felt: null, route: null, job: null, target: null, planAt: { t: -1e9, x: 0, y: 0, tx: NaN, ty: NaN }, planMs: 0, jobMs: 0 }); R.nav.grids.clear(); return R; };
  // so many pictures of 1/30 s until the search has ended; `each`: what happens on the way
  const until = (R, from, to, each = null, most = 6000) => { g.state.pos.copy(w.toLocal(from.x, from.y)); target = to; const t0 = performance.now(); let n = 0; do { clock += 33; if (each) each(n, R); R.pump(clock, 3); n++; } while ((R.job || !R.route) && n < most); return { ended: !R.job && !!R.route, pictures: n, work_ms: Math.round(performance.now() - t0), way: R.routeOk ? Math.round(R.routeLengthM()) : null, last: R.route && R.route[R.route.length - 1] }; };
  const m = (a, b) => Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 1000), at = { x: 8.75, y: 9.3 }, to = { x: 8.95, y: 9.35 };

  // A: a grid that is being made when the houses of its tile are cut (a new collider) or the tile is taken away
  { let R = radar(); const e = w.tiles.get('t_08_09'), geo = e.collider.geometry, r = until(R, at, to, (n) => { if (n === 20 || n === 60) { const c = new T.BufferGeometry(); c.setAttribute('position', geo.attributes.position); c.setIndex(geo.index); c.boundsTree = geo.boundsTree; e.collider.geometry = c; } }); e.collider.geometry = geo; say('A: the houses are cut while the grid is made: it ends, with a way', r.ended && r.way > 0, r);
    R = radar(); const q = until(R, at, { x: 9.2, y: 9.6885 }, (n) => { if (n === 30) w.tiles.delete('t_09_09'); if (n === 90) w.tiles = new Map(all); }); w.tiles = new Map(all); say('A: a tile goes while its grid is made: it ends', q.ended, q); }
  // B: a first search fails (the goal is in a house): the way ends beside it, and it goes on being asked
  { const e = w.tiles.get('t_08_09'), R = radar(); let inside = null; for (let i = 0; i < 400 && !inside; i++) { const p = { x: 8.7 + (i % 20) * 0.011, y: 9.25 + Math.floor(i / 20) * 0.009 }, v = w.toLocal(p.x, p.y), gy = w.heightAt(v, false); v.y = 400; const ray = new T.Raycaster(v, V(0, -1, 0), 0, 500), h = ray.intersectObject(e.collider, false)[0]; if (h && gy !== null && h.point.y > gy + 2.2) inside = p; }
    const r = inside && until(R, at, inside); say('B: a goal inside a house: the line ends beside it', !!r && r.ended && r.way > 0 && m(R.route[R.route.length - 2] || R.route[0], inside) < 45, { inside, ...r });
    // 30 s on, moving: never without a line, and every search ends
    let none = 0, long = 0, run = 0; if (inside) for (let i = 0; i < 900; i++) { clock += 33; const k = i / 900; g.state.pos.copy(w.toLocal(at.x + (inside.x - at.x) * k * 0.5, at.y + (inside.y - at.y) * k * 0.5)); R.pump(clock, 3); if (!R.route) none++; run = R.job ? run + 1 : 0; long = Math.max(long, run); } say('B: on the way there the line stays, and every search ends', none === 0 && long < 700, { pictures_without: none, longest_search_pictures: long }); }
  // C: nobody can go there at all, or the search never comes to an end by itself
  { let R = radar(), asked = 0; const spots = [...spot].filter(([id]) => /minister_house|hastina_ghat|royal_stables|market_lane/.test(id)); for (const [id, p] of spots) if (w.tileAt(p.x, p.y)) for (const [dx, dy, side] of [[0, 0.35, 'north'], [0.35, 0, 'east'], [0, -0.35, 'south'], [-0.35, 0, 'west']]) { let a = { x: p.x + dx, y: p.y + dy }; if (!w.tileAt(a.x, a.y)) continue; a = g.f0ToKm(g.free(g.onGround(g.kmToF0(a)), 12, 0.8));
      // (not from a yard that is closed on all sides, no man gets in there; not beside a piece that is not on this page)
      const felt = s.ways.planner.tiles, it = felt.exit(a); let o; do o = it.next(); while (!o.done); if (!o.value || [a, p].some((k) => [[4, 0], [-4, 0], [0, 4], [0, -4]].some(([u, v]) => !w.tileAt(k.x + u / 1000, k.y + v / 1000)))) continue; asked++; const goal = g.location(id), r = until(R, a, goal); R.route = null; if (!r.ended || r.way === null) say(`C: ${id} from the ${side} ends with a way`, false, r); else console.log(`   ${id} from the ${side}: ${r.way} m, ${r.pictures} pictures, ${r.work_ms} ms`); }
    say('C: starts asked', asked >= 8, asked);
    R = radar(); R.pump = function (now, ms) { this.target = target; if (!this.route && !this.job) this.job = (function* () { for (;;) { const t = performance.now(); while (performance.now() - t < 0.6); yield; } })(); this.search(ms); }; const r = until(R, at, to); say('C: a search that would never end is ended, with the straight line, and says so', r.ended && r.way === null && R.route.length === 2, r);
    // a gallop: 14 m a second, the search is begun again while he rides, but not for ever
    R = radar(); const k = until(R, at, { x: 9.3, y: 9.6885 }, (n) => { if (n > 5) { const v = w.toLocal(at.x, at.y); v.x += Math.min(500, n * 0.47); g.state.pos.copy(v); } }); say('C: at a gallop the search still ends', k.ended, k); }
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
