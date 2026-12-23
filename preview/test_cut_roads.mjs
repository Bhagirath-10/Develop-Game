// A road a mission cuts (params.cut_to_m: he is set down that many metres before its end): is the way he still has to go
// about that long, and is there one?  Without a browser, on the town's four real tiles and the big land, with the game's own
// cutRoad (game/systems.js): as on a phone the map piece of the goal is not there yet when he is set down, and comes in then.
// The fault it was made for: he was set down in a yard, 80 m from the stables and 150 m of lanes away.
//   node test_cut_roads.mjs       TILES=<assets/tiles>       CUT_ONLY=ch04_horses,...       PROVE=0  without the second part
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const LONGER = 1.6, SHORT = 0.6;          // (the yard: 1.8 times)
const files = fs.readdirSync(path.join(GAME, 'missions')).filter((f) => f.endsWith('.json')).sort();
// known and meant so: [mission/goal, why]
const MEANT = new Map([['ch07_the_road_to_girivraja/escort_shona', 'the Ganga is half a kilometre broad there: he goes on from its near bank']]);
const WADES = new Map([['ch06_warn_the_naga_village/to_ford', 'the goal is a ford: he wades, half a metre deep']]);

async function look(cut, only) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, ['t_08_09', 't_09_09', 't_08_10', 't_09_10']); if (!tiles) return null;
  const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); const all = new Map(w.tiles); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y }));
  const fn = new M.LandFn(spec), group = new T.Group(), towns = new M.LandTowns({ world: w, group, fn, spec, phone: true }), roads = new M.LandRoads({ world: w, group, fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y) });
  const land = w.land = { towns, roads, spec, fn, treeAt: () => null, heightAt: (p) => { const k = w.toWorldKm(p); return fn.height(k.x, k.y); }, ready: async () => {} }; roads.buildGraph();
  const near = M.main.near({ world: w, land }), origin = { x: 8, y: 9 };
  const mk = () => {
    const g = Object.create(M.Game.prototype); Object.assign(g, { world: w, origin0: { ...origin }, root: { position: V() }, npcs: new Map(), props: new Map(), locs: new Map(read('world/locations.json').locations.map((l) => [l.id, l])), hub: { log() {} }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles },
      state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt: null }, camera: null });
    g.placeHero = (at) => { g.state.pos.copy(at); }; g.ground = (v) => w.heightAt(v, false);
    const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, cuts: [], passengers: () => [] }); s.passengerOf = () => false; Object.defineProperty(s, 'ctx', { value: { entitiesFor: () => [], cleanup: [], runner: { dialogue: { queue: [], current: null, speakerTooFar: () => false }, tracker: { active: [] } } } }); g.sys = s; s.ways = new M.Ways(g); return g;
  };
  const spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }])), out = [], g = mk(), W = g.sys.ways, seen = new Set(); let n = 0;
  for (const f of files) {
    const id = f.slice(0, -5); if (only && !only.some((o) => id.startsWith(o))) continue; const d = read('missions/' + f); let at = spot.get(d.giver && d.giver.location) || null;
    for (const st of d.stages || []) for (const o of st.objectives || []) {
      const p = o.params || {}, place = o.location || (/^loc_/.test(o.target || '') ? o.target : null), to = spot.get(place), from = spot.get(p.start_at) || at, m = Number(p.cut_to_m) || 0; if (to) at = to;
      if (!to || !from || !(m > 0) || Math.hypot(to.x - from.x, to.y - from.y) * 1000 <= m + Math.min(80, 2 * m)) continue; const key = [from.x, from.y, to.x, to.y, m].join(); if (seen.has(key)) continue; seen.add(key); n++;
      // the pieces round him are in, those of the goal come only when he is there
      w.tiles = new Map([...all].filter(([, e]) => Math.hypot(e.tile.x + 0.5 - from.x, e.tile.y + 0.5 - from.y) < 0.75 && !(Math.floor(to.x) === e.tile.x && Math.floor(to.y) === e.tile.y)));
      const goal = g.onGround(g.kmToF0(to)); g.placeHero(g.onGround(g.kmToF0(from))); g.sys.dark = null; g.sys.cuts = []; const k = { d: { type: o.type, id: o.id, target: o.target, params: p }, id: place, goal, m, t: 9, from: g.heroF0() };
      g.sys.boat = { on: !!(p.boat_ride || p.by_boat) };
      const e = { id: `${id}/${o.id}`, m, place }; try {
        g.sys.cutRoad(k); w.tiles = new Map(all); if (g.sys.dark) g.sys.updateCut(0.05);
        const h = g.heroF0(), c = W.whole(W.km(h), W.km(goal), true); let len = 0; if (c) { let q = W.km(h); for (const r of c) { len += Math.hypot(r.x - q.x, r.y - q.y) * 1000; q = r; } }
        const kh = W.km(h); Object.assign(e, { way: c ? Math.round(len) : null, at: [+kh.x.toFixed(4), +kh.y.toFixed(4)], straight: Math.round(Math.hypot(h.x - goal.x, h.z - goal.z)) }); const gd = w.heightAt(h, false); e.water = +Math.max(0, 0.65 - (gd ?? 9)).toFixed(2); e.boat = !!(p.boat_ride || p.by_boat);
      } catch (x) { e.error = String(x && x.stack).slice(0, 300); }
      e.bad = !!e.error || e.way === null || e.way > m * LONGER || e.way < m * SHORT; out.push(e);
    }
  }
  return { n, out };
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
const only = process.env.CUT_ONLY ? process.env.CUT_ONLY.split(',') : null, r = await look(null, only);
if (!r) console.log("skipped: the town's real tiles are not at hand");
else {
  if (process.env.CUT_ALL) for (const e of r.out) console.log('  ', e.id, e.m, e.way, e.straight, (e.at || [e.error]).join());
  const bad = r.out.filter((e) => e.bad && !MEANT.has(e.id)); for (const e of bad) console.log('  ', JSON.stringify(e));
  say('after a cut road the way that is left is about as long as the mission says', !bad.length && r.n > (only ? 0 : 100), { roads: r.n, too_long_or_none: bad.length });
  const wet = r.out.filter((e) => e.water > (WADES.has(e.id) ? 0.55 : 0.2) && !e.boat); for (const e of wet) console.log('  in the water:', JSON.stringify(e));
  say('nobody is set down in the water after a cut road (but for a boat)', !wet.length, { in_the_water: wet.length, by_boat: r.out.filter((e) => e.boat).length });
  if (process.env.PROVE !== '0') { const c = await look([['game/systems.js', 'if (this.dark.road) this.dark.road(); else this.putHero(', 'this.putHero(']], ['ch04_horses_for']); say('without the second look the check fails', c.out.some((e) => e.bad), c.out.map((e) => [e.id, e.m, e.way])); }
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
