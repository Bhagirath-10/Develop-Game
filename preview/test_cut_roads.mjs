// A road a mission cuts (params.cut_to_m: he is set down that many metres before its end): is the way he still has to go
// about that long, and is there one?  Without a browser, on the towns' real tiles (nine on GitHub, four here) and the big land, with the game's own
// cutRoad (game/systems.js): as on a phone the map piece of the goal is not there yet when he is set down, and comes in then.
// The fault it was made for: he was set down in a yard, 80 m from the stables and 150 m of lanes away.
//   LIST=1: also which led walks are shorter than under the rule before (the straight line decided), and by how much
//   node test_cut_roads.mjs       TILES=<assets/tiles>       CUT_ONLY=ch04_horses,...       PROVE=0  without the second part
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const startOf = (d) => (d.trigger && d.trigger.location) || (d.giver && d.giver.location);          // (where the Start button is: campaign.js)
// where a mission puts the one who is carried: this stage's own spawn of him, else the last one before it in the file
const layAt = (d, s, target) => { let at = null; for (const st of d.stages) { for (const e of st.on_enter || []) if (/^spawn_/.test(e.do) && (e.id === target || 'obj_' + e.id === target || e.npc === target)) at = e.location || at; if (st === s) return at; } return at; };
const LONGER = 1.6, SHORT = 0.6;          // (the yard: 1.8 times)
const files = fs.readdirSync(path.join(GAME, 'missions')).filter((f) => f.endsWith('.json')).sort();
// known and meant so: [mission/goal, why]
const MEANT = new Map();
// known and not repaired for this release, this one road only, with limits of its own (metres of water): he is set down on horseback at the Hindon's edge, a hoof 0.45 m deep,
// 15 m beside dry land, and rides along it through 0.62 m at the most, 63 m of it over the knee (measured 26 Dec 2026).  A horse stops at 0.9; the mission was won honestly on 25 Dec.
// Cause: nobody waits for the piece of the map he is set down on, and on a built piece the plan of the way counts no water.  To repair it is to take the line out
const KNOWN = { 'ch13_deed_envoys_road_scout/ride_vrika': { way: 0.7, spot: 0.5 } };
// only water, and no deeper than that: no other fault of the same road, and no other road
const knownPoint = (e) => { const k = KNOWN[e.id]; return !!k && !!e.ford && e.ford[0] <= k.way && !(e.turn > 75) && (!e.tight || e.onlyWater === true); };
// left whole on purpose: mission/stage/goal, what happens on the way
const WHOLE = {
  'ch13_deed_envoys_road/vrikasthala_bhanu/fire': 'the hero changes: Bhanu begins in the village',
  'side_job_suta_driver/to_river/drive': 'the drive is the work: smooth, against the hour of the court, and the minister speaks', 'side_job_suta_driver/drive_back/back': 'the drive is the work, as on the way out',
  'side_courier_palace/travel_forest/reach_steps_travel_forest': 'two robbers at the stream on the way',
  'ch02_sons_of_the_reins/to_river/drive_river': 'his first drive alone, through the town', 'ch02_karnas_challenge/fetch_rites/drive_store': 'against the clock of the rite', 'ch02_karnas_challenge/bring_rites/bring_things': 'against the clock of the rite',
  'ch17_deed_night_raid/p_fire/wake_men': 'through the burning camp', 'ch04_the_buyers_of_lac/the_wall/reach_wall': 'the trail he followed ends at this wall',
};

async function look(cut, only, ids = BUILT) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, ids); if (!tiles) return null;
  const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); const all = new Map(w.tiles); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y }));
  const fn = new M.LandFn(spec), group = new T.Group(), towns = new M.LandTowns({ world: w, group, fn, spec, phone: true }), roads = new M.LandRoads({ world: w, group, fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y) });
  const land = w.land = { towns, roads, spec, fn, treeAt: (p, pad) => towns.bump(p, pad), wallAhead: (p, d, l) => towns.wallAhead(p, d, l), heightAt: (p) => { const k = w.toWorldKm(p); return fn.height(k.x, k.y); }, ready: async () => {} }; roads.buildGraph();
  const spot = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0], y: q[1] }]));          // (one without a name was found for every goal without params.start_at: all roads were looked at from 2, 15.6)
  const near = M.main.near({ world: w, land }), origin = { x: 8, y: 9 };
  // the trunks of the built tiles and what stands in the story's places (main.js treeAt)
  const treeAt = (p, pad = 0) => { const k = w.toWorldKm(p), e = w.tileAt(k.x, k.y); if (!e) return null; const x = (k.x - e.tile.x) * 1000, y = (k.y - e.tile.y) * 1000; if (((e.place && e.place.trees) || []).some((t) => (t.pos[0] - x) ** 2 + (t.pos[1] - y) ** 2 < (0.3 + 0.25 * (t.size || 1) + pad) ** 2)) return 'tree'; return (e.place.dressSolids || []).some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < (s.r + pad) ** 2) ? 'solid' : null; };
  const mk = () => {
    const g = Object.create(M.Game.prototype); Object.assign(g, { world: w, origin0: { ...origin }, root: new T.Group(), npcs: new Map(), props: new Map(), locCache: new Map(), moved: new Map(), locs: new Map(read('world/locations.json').locations.map((l) => [l.id, l])), hub: { log() {} }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles },
      state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt }, camera: null });
    g.placeHero = (at, yaw) => { g.state.pos.copy(at); g.state.yaw0 = yaw; }; g.ground = (v) => w.heightAt(v, false);
    const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, cuts: [], passengers: () => [] }); s.passengerOf = () => false; Object.defineProperty(s, 'ctx', { value: { entitiesFor: () => [], resolveLocation: (id) => g.location(id), cleanup: [], runner: { dialogue: { queue: [], current: null, speakerTooFar: () => false }, tracker: { active: [] } } } }); g.sys = s; s.ways = new M.Ways(g); s.builtTile = (k) => w.m.tiles.find((t) => t.x === Math.floor(k.x) && t.y === Math.floor(k.y)); s.rawPlace = () => null; s.standInPlace = (id, raw) => raw;
    // the yards and sheds of the story's places: as in the game, the place of the goal stands only when he is there
    g.hub.clock = { hour: 10 }; g.hub.missions = {}; g.progress = { chapter: 1 }; g.flags = { get: () => null }; g.rawLocation = (id) => spot.get(id) || null; g.places = new M.ScenePlaces(g); g.places.walls = () => {}; return g;
  };
  // the free metres before the axle, 40 at most, over the width of a car: houses, trunks and what the story has standing there, which
  // comes up when he is near (asked by itself, not with the game's own roomFor)
  const freeAhead = (g, h, yaw) => {
    g.places.ensure(g.f0ToKm(h), 90); g.places.plans(); const f = V(Math.sin(yaw), 0, Math.cos(yaw)), s = V(Math.cos(yaw), 0, -Math.sin(yaw));
    for (let d = 0; d < 40; d += 0.5) for (const b of [0, 0.7, -0.7]) { const q = g.onGround(h.clone().addScaledVector(f, d).addScaledVector(s, b)), p = g.sceneOf(q.clone()); if (treeAt(p, 0.1) || g.places.bump(q, 0.1) || near.wallAhead(p, f, 0.5)) return d; }
    return 40;
  };
  const out = [], g = mk(), W = g.sys.ways, seen = new Set(); let n = 0;
  for (const f of files) {
    const id = f.slice(0, -5); if (only && !only.some((o) => id.startsWith(o))) continue; const d = read('missions/' + f); g.progress = { chapter: d.chapter || Number((id.match(/^ch(\d+)/) || [0, 1])[1]) }; g.def = d; let at = spot.get(startOf(d)) || null;
    for (const st of d.stages || []) for (const o of st.objectives || []) {
      const p = o.params || {}, place = o.location || (/^loc_/.test(o.target || '') ? o.target : null), to = spot.get(place), from = spot.get(p.start_at) || at, m = Number(p.cut_to_m) || 0; if (to) at = to;
      if (!to || !from || !(m > 0)) continue; g.sys.cuts = []; w.tiles = new Map(all); g.placeHero(g.onGround(g.kmToF0(from))); if (!g.sys.far({ d: { type: o.type, id: o.id, target: o.target, params: p }, goal: g.onGround(g.kmToF0(to)), m })) continue; const key = [from.x, from.y, to.x, to.y, m].join(); if (seen.has(key)) continue; seen.add(key); n++;
      // the pieces round him are in, those of the goal come only when he is there
      w.tiles = new Map([...all].filter(([, e]) => Math.hypot(e.tile.x + 0.5 - from.x, e.tile.y + 0.5 - from.y) < 0.75 && !(Math.floor(to.x) === e.tile.x && Math.floor(to.y) === e.tile.y)));
      for (const id of [...g.places.live.keys()]) g.places.drop(id); const goal = g.onGround(g.kmToF0(to)); g.placeHero(g.onGround(g.kmToF0(from))); g.sys.dark = null; g.sys.cuts = []; g.locCache.clear(); const k = { d: { type: o.type, id: o.id, target: o.target, params: p }, id: place, goal, m, t: 9, from: g.heroF0() };
      const e = { id: `${id}/${o.id}`, m, place }; try {
        g.sys.cutRoad(k); w.tiles = new Map(all); if (g.sys.dark) g.sys.updateCut(0.05); const goal = k.goal;
        const h = g.heroF0(), rides = !/^(foot|boat)$/.test(M.setDown.bodyOn(g, k.d)), c = (rides && W.whole(W.km(h), W.km(goal), false)) || W.whole(W.km(h), W.km(goal), true); let len = 0; if (c) { let q = W.km(h); for (const r of c) { len += Math.hypot(r.x - q.x, r.y - q.y) * 1000; q = r; } }
        // with a team or a horse: room for all of it as he is set down, along the way; nobody stands in water (two fords have none but ankle-deep ground round them: 0.35 m)
        const body = M.setDown.bodyOn(g, k.d), yaw = g.state.yaw0; e.body = body; if (body !== 'boat') { e.wet = !M.setDown.dry(g, h, 0.5); if (body !== 'foot') { e.tight = !M.setDown.roomFor(g, h, yaw, body); if (e.tight && KNOWN[e.id]) e.onlyWater = M.setDown.roomFor(g, h, yaw, body, KNOWN[e.id].spot); e.yaw = +yaw.toFixed(2); e.ahead = freeAhead(g, h, yaw); const q = c && c.find((r) => Math.hypot(r.x - W.km(h).x, r.y - W.km(h).y) > 0.004); if (q) { const want = Math.atan2(q.x - W.km(h).x, -(q.y - W.km(h).y)); if (body === 'team') e.dry = !!W.whole(W.km(h), W.km(goal), false); e.turn = Math.round(Math.abs(Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw))) * 57.3); } } }
        // how wide is the lane on the way that is left, up to the mark's edge?  (free metres to the left and right of the line, houses, walls and trunks)
        if (body === 'team' && c) { let q = { x: W.km(h).x, y: W.km(h).y }, least = [99], y0 = g.sceneOf(h.clone()).y; for (const r of c) { const L = Math.hypot(r.x - q.x, r.y - q.y) * 1000, ux = (r.x - q.x) * 1000 / L, uy = (r.y - q.y) * 1000 / L; for (let d = 1; d < L; d += 1.5) { const x = q.x + ux * d / 1000, y = q.y + uy * d / 1000, p = g.sceneOf(g.onGround(g.kmToF0({ x, y }))); if (Math.hypot(x - to.x, y - to.y) * 1000 < (o.radius_m || 8)) break;
          const fl = near.floorAt(p, y0 + 0.6); if (fl !== null && fl !== undefined) p.y = fl; y0 = p.y;          // (under a gate's roof, not on it)
          // (the line may cut a corner or have a trunk on it: the widest of the lanes up to 3 m to its sides)
          let wide = 0; for (const o2 of [0, 1, -1, 2, -2, 3, -3]) { const c0 = p.clone().add(V(-uy * o2, 0, -ux * o2)); if (treeAt(c0, 0)) continue; let one = 0; for (const s of [1, -1]) { let f = 0; for (; f < 5; f += 0.25) { const b = c0.clone().add(V(-uy * s * f, 0, -ux * s * f)); if (near.wallAhead(c0, V(-uy * s, 0, -ux * s), f) || treeAt(b, 0)) break; } one += f; } wide = Math.max(wide, one); if (wide > 5) break; } if (wide < least[0]) least = [wide, +x.toFixed(4), +y.toFixed(4), Math.round(Math.hypot(x - to.x, y - to.y) * 1000) + ' m before the mark']; } q = r; } e.lane = least; }
        // how deep is the water on the way that is left (a rider, a car: a ford is knee deep), and for how many metres deeper
        const kn = body !== 'boat' && body !== 'foot' && c && (W.ford(W.km(h), W.km(goal)) || c); if (kn) { let q = W.km(h), most = 0, far = 0, where = null; for (const r of kn) { const L = Math.hypot(r.x - q.x, r.y - q.y) * 1000; for (let d = 0; d <= L; d += 1) { const x = q.x + (r.x - q.x) * d / (L || 1), y = q.y + (r.y - q.y) * d / (L || 1), t = 0.65 - g.ground(g.kmToF0({ x, y })); if (t > most) { most = t; where = [+x.toFixed(4), +y.toFixed(4)]; } if (t > 0.45) far++; } q = r; } e.ford = [+most.toFixed(2), far, ...(where || [])]; }
        const kh = W.km(h); Object.assign(e, { way: c ? Math.round(len) : null, at: [+kh.x.toFixed(4), +kh.y.toFixed(4)], straight: Math.round(Math.hypot(h.x - goal.x, h.z - goal.z)) });
      } catch (x) { e.error = String(x && x.stack).slice(0, 300); }
      e.bad = !!e.error || e.way === null || e.way > m * LONGER || e.way < m * SHORT; out.push(e);
    }
  }
  // the races: a team finds a dry way from each mark to the next, and from where a cut road puts him down, from whichever side he
  // comes (the race home from Magadha: he stood on the far bank of the Ganga, no ford, and nobody could win it)
  const legs = { n: 0, bad: [] }; if (!cut || cut.legs) { w.tiles = new Map(all); const done = new Set();
    for (const f of files) { const id = f.slice(0, -5); if (only && !only.some((o) => id.startsWith(o))) continue; const d = read('missions/' + f); g.def = d; let last = spot.get(startOf(d)) || null;
      for (const st of d.stages || []) for (const o of st.objectives || []) {
        const p = o.params || {}, to = spot.get(o.location), m = Number(p.cut_to_m) || 0, was = last; if (to) last = to; if (o.type !== 'race' || !to || p.on_foot) continue;
        const marks = [p.checkpoints, p.relays, p.route_via].find(Array.isArray) || [], post = spot.get(p.turning_post), at = marks.map((x) => spot.get(x)).filter(Boolean).map((km) => ({ km })), key = [id, o.id].join('/'); if (done.has(key)) continue; done.add(key);
        const starts = m ? [0, 1, 2, 3].map((q) => ({ x: to.x + 6 * Math.sin(q * Math.PI / 2), y: to.y + 6 * Math.cos(q * Math.PI / 2) })) : [post ? to : was || to];
        for (const from of starts) { for (const x of [...g.places.live.keys()]) g.places.drop(x); g.placeHero(g.onGround(g.kmToF0(from))); g.sys.dark = null; g.sys.cuts = []; g.locCache.clear();
          if (m) g.sys.cutRoad({ d: { type: o.type, id: o.id, target: o.target, params: p }, id: o.location, goal: g.onGround(g.kmToF0(to)), m, t: 9, from: g.heroF0() });
          const h = W.km(g.heroF0()); let a = h; for (const b of [...(m ? M.stillAhead(h, at, to) : at).map((x) => x.km), ...(post ? [post] : []), to]) { legs.n++; if (Math.hypot(a.x - b.x, a.y - b.y) > 0.01 && !W.whole(a, W.km(g.kmToF0(b)), false)) legs.bad.push(`${key}: ${a.x.toFixed(2)},${a.y.toFixed(2)} to ${b.x.toFixed(2)},${b.y.toFixed(2)}`); a = b; } }
      } } }
  // who is led or followed on foot, set out from places round the goal before it (a fight ends anywhere): cut or not, his way is
  // never longer than a road that is left whole (home from the race it was 700 m round a wall, 210 as the crow flies)
  const round = { n: 0, bad: [], long: new Map() }; if (!cut || cut.round) { w.tiles = new Map(all); g.sys.brought = 0; const FROM = [[0, 0], ...[0, 1, 2, 3, 4, 5].map((i) => [i % 2 ? 90 : 190, i * Math.PI / 3])];
    for (const f of files) { const id = f.slice(0, -5); if (only && !only.some((o) => id.startsWith(o))) continue; const d = read('missions/' + f); g.def = d; let last = spot.get(startOf(d)) || null;
      for (const st of d.stages || []) for (const o of st.objectives || []) {
        const p = o.params || {}, place = o.location || (/^loc_/.test(o.target || '') ? o.target : null), to = spot.get(place), was = spot.get(p.start_at) || last, m = Number(p.cut_to_m) || 0; if (to) last = to;
        if (!to || !was || !(m > 0) || !/^(escort|follow)$/.test(o.type) || p.boat_ride || (!process.env.LIST && ![...all.values()].some((e) => Math.floor(to.x) === e.tile.x && Math.floor(to.y) === e.tile.y))) continue;
        for (const [r, a] of FROM) { for (const x of [...g.places.live.keys()]) g.places.drop(x); const p0 = g.onGround(g.kmToF0({ x: was.x + r * Math.sin(a) / 1000, y: was.y + r * Math.cos(a) / 1000 })), at = g.onGround(g.free(p0, 20, 1)); if (!M.setDown.dry(g, at)) continue;
          g.placeHero(at); g.sys.dark = null; g.sys.cuts = []; g.locCache.clear(); const def = { type: o.type, id: o.id, target: o.target, location: place, params: p }; g.sys.planCut(def); const k = g.sys.cuts.shift(); if (k) g.sys.cutRoad(k);
          const goal = k ? k.goal : g.kmToF0(g.location(place)), h = g.heroF0(), long = Math.round(g.sys.wayLong(h, goal)), most = Math.max(m * LONGER, m + Math.min(80, 2 * m)) + 25; round.n++; round.long.set(`${id}/${o.id} ${r} ${(a * 57.3).toFixed(0)}`, long); if (long > most) round.bad.push(`${id}/${o.id}: ${long} m for ${m}, from ${r} m ${(a * 57.3).toFixed(0)}${k ? ' cut' : ''}`); }
      } } }
  // a goal on the other side of a river, asked directly, on the open land without the towns: the first places along the Ganga
  // (asked here by itself: which race needs the look depends on the map's pieces.  On the full page 8 roads end elsewhere without it, none of them wrong)
  // whose two banks no team can go between.  Set down by the cut road, has it a dry way to the goal?
  const bank = []; if (!cut || cut.bank) { const own = w.m.tiles; w.tiles = new Map(); w.m.tiles = []; for (const x of [...g.places.live.keys()]) g.places.drop(x);
    const river = spec.rivers.find((r) => r.id === 'ganga'), P = river.pts; for (let i = 1; i < P.length && bank.length < 3; i++) {
      const [p, q] = [P[i - 1], P[i]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L], mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], at = (s) => ({ x: mid[0] + n[0] * s, y: mid[1] + n[1] * s }), a = at(1.5), to = at(-0.4);          // (the river is nearer to the goal than the road that is left: 900 m)
     
      if (![a, to].every((k) => k.x > 0.5 && k.y > 0.5 && k.x < 15.5 && k.y < 15.5 && fn.height(k.x, k.y) > 2) || W.whole(a, to, false)) continue;
      g.placeHero(g.onGround(g.kmToF0(a))); g.sys.dark = null; g.sys.cuts = []; g.locCache.clear(); g.sys.cutRoad({ d: { type: 'race', id: 'bank', params: { cut_to_m: 900 } }, id: 'bank', goal: g.onGround(g.kmToF0(to)), m: 900, t: 9, from: g.heroF0() });
      const h = W.km(g.heroF0()); bank.push({ from: [a.x, a.y].map((v) => +v.toFixed(2)).join(), goal: [to.x, to.y].map((v) => +v.toFixed(2)).join(), way: !!W.whole(h, to, false) }); }
    w.m.tiles = own; }
  // the ways no cut shortens, first of all the one from where the mission begins: more than 400 m on foot or 600 m with a horse or a
  // team before the next thing is a road that is cut, or it stands in WHOLE with what happens on it (the ascetic's rope: 839 m of
  // empty road there and back, 471 s).  A race and a chase are the way itself; a fight and a small game are
  // done where he stands (test_goal_marks.mjs), and so is a guard: the stage sets him down there
  const lifts = { n: 0, far: [] }, whole = []; if (!cut) for (const f of files) {
    const id = f.slice(0, -5); if (only && !only.some((o) => id.startsWith(o))) continue; const d = read('missions/' + f), S = new Map((d.stages || []).map((s) => [s.id, s])), to = (o) => spot.get(o.location || (/^loc_/.test(o.target || '') ? o.target : '')) || spot.get((o.params || {}).start_at);
    // every place a stage can be entered from: the last place of each stage before it, or the start
    const into = new Map([[d.start_stage, new Map([[startOf(d), spot.get(startOf(d))]])]]), todo = [d.start_stage]; let guard = 0;
    while (todo.length && guard++ < 4000) { const s = S.get(todo.shift()); if (!s) continue; for (const [name, from0] of into.get(s.id)) { let from = from0, at = name;
      for (const o of s.objectives || []) { const p = o.params || {}, lay = !p.carry && o.type === 'collect' && layAt(d, s, o.target), q = to(o) || spot.get(lay); if (!q || o.optional) continue; const a = spot.get(p.start_at) || from; if (spot.get(p.start_at)) at = p.start_at;
        if (a && !(Number(p.cut_to_m) > 0) && !/^(race|defeat|defend|survive|minigame)$/.test(o.type) && !p.trail_to && !(o.type === 'follow' && (p.catch || p.catch_m || p.chase || p.lose_distance_m))) { const L = Math.hypot(q.x - a.x, q.y - a.y) * 1000, body = M.setDown.bodyOn(g, { type: o.type, id: o.id, target: o.target, params: p }); if (L > (body === 'foot' ? 400 : 600)) whole.push({ id: `${id}/${s.id}/${o.id}`, type: o.type, from: at, m: Math.round(L), body }); }
        // whom or what he is to carry lies where he is, not over a road that is skipped only with the load on his shoulder (systems.js toLift): 150 m at most
        const lies = p.carry && spot.get(layAt(d, s, o.target)); if (lies && a) { lifts.n++; const L = Math.hypot(lies.x - a.x, lies.y - a.y) * 1000; if (L > 150) lifts.far.push(`${id}/${s.id}/${o.id}: ${Math.round(L)} m from ${at} to ${layAt(d, s, o.target)}`); }
        from = q; at = o.location || lay || o.target || p.start_at; }
      const nx = [].concat(s.next || []).map((n) => (typeof n === 'string' ? n : n && n.goto)).concat((s.branches || []).map((b) => b.goto)).filter(Boolean); for (const n of nx) { const I = into.get(n) || into.set(n, new Map()).get(n); if (!I.has(at) && I.size < 6) { I.set(at, from); todo.push(n); } } } }
  }
  // the goals on foot no cut shortens: how long is the walk for a man on foot, against the straight line the goal shows him?  Behind the
  // town's moat "196 m" were 690 (the steward's cooks, chapter 9).  From the place of the goal before it, or where the stage sets him down
  const walks = [];
  if (!cut) { w.tiles = new Map(all); for (const f of files) {
    const id = f.slice(0, -5); if (only && !only.some((o) => id.startsWith(o))) continue; const d = read('missions/' + f); g.def = d; let at = spot.get(startOf(d)) || null;
    for (const st of d.stages || []) for (const o of st.objectives || []) {
      const p = o.params || {}, to = spot.get(o.location || (/^loc_/.test(o.target || '') ? o.target : '')), from = spot.get(p.start_at) || at; if (to) at = to; if (!to || !from || Number(p.cut_to_m) > 0 || !/^(go_to|collect|deliver|talk_to|reach_unseen|follow|escort|wait|minigame|defend)$/.test(o.type)) continue;
      const L = Math.hypot(to.x - from.x, to.y - from.y) * 1000; if (L < 25 || L > 1500 || M.setDown.bodyOn(g, { type: o.type, id: o.id, target: o.target, params: p }) !== 'foot') continue;
      const c = W.whole(from, to, true); let len = 0, q = from; for (const r of c || []) { len += Math.hypot(r.x - q.x, r.y - q.y) * 1000; q = r; }
      walks.push({ id: `${id}/${o.id}`, line: Math.round(L), way: c ? Math.round(len) : null });
    } } }
  return { n, out, legs, round, bank, walks, whole, lifts };
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
const only = process.env.CUT_ONLY ? process.env.CUT_ONLY.split(',') : null, r = await look(null, only);
if (!r) console.log("skipped: the town's real tiles are not at hand");
else {
  if (process.env.CUT_ALL) for (const e of r.out) console.log('  ', e.id, e.m, e.way, e.straight, (e.at || [e.error]).join());
  const rode = r.out.filter((e) => e.body && e.body !== 'boat' && e.body !== 'foot'), tight = rode.filter((e) => (e.tight || e.turn > 75) && !knownPoint(e)), wet = r.out.filter((e) => e.wet); for (const e of new Set([...tight, ...wet])) console.log('  ', JSON.stringify(e));
  say('a team or a horse is set down with room for all of it, facing along the way', !tight.length && (only ? r.n > 0 : rode.length > 60), { rode: rode.length, wrong: tight.length }); { const shut = rode.filter((e) => e.ahead < (e.body === 'team' ? 7 : 3)), near = rode.filter((e) => e.ahead < 14); for (const e of near) console.log('   less than 14 m free ahead:', e.id, e.body, `${e.ahead} m`, e.at.join());
    say('nothing stands before his horses where he is set down, also not what the story has standing there', !shut.length, { rode: rode.length, shut: shut.map((e) => e.id), less_than_14_m: near.length }); }
  // the case itself, on the phone's pack: its four tiles.  (With all nine the town of Varanavata is a built one, and he stands elsewhere.)
  const PACK = BUILT.slice(0, 4), CHASE = ['ch10_the_second'], chase = (c) => c && c.out.find((x) => /catch_column/.test(x.id)), of = (e) => e && { ahead: e.ahead, at: e.at }, AS_IT_WAS = [['game/set_down.js', "body === 'team' || body === 'horse' ? [true, false] : [false]", '[false]'], ['game/set_down.js', ' || set(q)', ''], ['game/systems.js', "if (fit && body !== 'foot' && g.places", 'if (false && g.places']];
  { const e = chase(await look(null, CHASE, PACK)); say('in the chase to the ford (ch10) he drives off freely on the phone\'s pack', !!e && e.ahead >= 14, of(e)); }
  if (process.env.PROVE !== '0') { const e = chase(await look(AS_IT_WAS, CHASE, PACK)); say('as it was, the miner\'s hut stands before the horses there', !!e && e.ahead < 7 && Math.hypot(e.at[0] - 7.5686, e.at[1] - 9.5523) < 0.005, of(e)); }
  // MOVED=1: every road again as it was: which cars and horses are set down at another place now, how far off, and with how much free before them
  if (process.env.MOVED) {
    const c = await look(AS_IT_WAS, only), was = new Map(c.out.map((e) => [e.id, e])), all = r.out.filter((e) => e.at && was.get(e.id) && was.get(e.id).at).map((e) => { const o = was.get(e.id); return { e, o, m: Math.round(Math.hypot(e.at[0] - o.at[0], e.at[1] - o.at[1]) * 1000) }; }), L = all.filter((q) => q.m > 0).sort((p, q) => q.m - p.m);
    for (const { e, o, m } of L) console.log(`   MOVED ${m} m: ${e.id} ${e.body}, free ahead ${o.ahead} -> ${e.ahead} m, the way ${o.way} -> ${e.way} m of ${e.m}`);
    const few = (l) => l.filter((e) => e.ahead < 14).length; console.log(`   ${L.length} of ${all.length} roads end at another place, the farthest ${L.length ? L[0].m : 0} m off; less than 14 m free: ${few(c.out)} before, ${few(r.out)} now`);
  }
  say('nobody is set down in water', !wet.length, { wet: wet.length });
  for (const e of rode.filter((e) => (e.tight || (e.ford && e.ford[0] > 0.45)) && knownPoint(e))) console.log(`KNOWN POINT, NOT REPAIRED: ${e.id}: set down at ${e.at.join()}${e.tight ? ' in the shallows' : ''}, the way ${e.ford[0]} m deep at the most, ${e.ford[1]} m of it over the knee (its own limit ${KNOWN[e.id].way} m)`);
  { const v = { id: 'ch13_deed_envoys_road_scout/ride_vrika', tight: true, onlyWater: true, turn: 8, ford: [0.62, 63] }; say('the known point is this road alone, and only in water no deeper than its own limit', knownPoint(v) && ![{ id: 'ch13_deed_envoys_road_scout/ride_north' }, { ford: [0.71, 63] }, { onlyWater: false }, { turn: 80 }].some((o) => knownPoint({ ...v, ...o })), KNOWN); }
  const fords = rode.filter((e) => e.ford && e.ford[0] > 0.45 && !knownPoint(e)); for (const e of fords) console.log('   deep', e.id, e.place, 'most (m), metres deeper than the knee, where:', e.ford.join(' '));
  say('a rider and a car reach the mark on dry ground or through a ford that is knee deep at the most', !fords.length, { ways: rode.length, deep: fords.length });
  const lanes = rode.filter((e) => e.lane), narrow = lanes.filter((e) => e.lane[0] < 4); if (process.env.CUT_ALL || narrow.length) for (const e of (process.env.CUT_ALL ? lanes : narrow).sort((p, q) => p.lane[0] - q.lane[0])) console.log('   lane', e.id, e.place, e.lane.join(' '));
  say('a team finds a lane at least 4 m wide all the way to the mark', !narrow.length, { ways: lanes.length, narrow: narrow.length });
  if (process.env.CUT_ALL) for (const e of rode.filter((x) => x.dry === false)) console.log('   no dry way', e.id, e.place, e.at.join());
  const bad = r.out.filter((e) => e.bad && !MEANT.has(e.id)); for (const e of bad) console.log('  ', JSON.stringify(e));
  say('after a cut road the way that is left is about as long as the mission says', !bad.length && r.n > (only ? 0 : 100), { roads: r.n, too_long_or_none: bad.length });
  say('races: a team has a dry way from every mark to the next, whichever side a cut road brings him from', !r.legs.bad.length && r.legs.n > (only ? -1 : 20), { legs: r.legs.n, no_way: r.legs.bad });
  say('who leads or follows somebody on foot never walks a longer way than the mission says, from wherever he sets out', !r.round.bad.length && r.round.n > (only ? -1 : 100), { starts: r.round.n, too_long: r.round.bad.length }); for (const b of r.round.bad.slice(0, 40)) console.log('   ', b);
  if (process.env.LIST) {
    const c = await look(Object.assign([['game/systems.js', 'if (left > cutFrom(k.m) || ', 'if (left >= 0 || '], ['game/systems.js', 'if (left < 40 || ', 'if (left >= 0 || '], ['game/systems.js', 'this.wayLong(at, k.goal) > k.m * 1.3', 'false']], { round: true }), only), by = new Map();
    for (const [key, now] of r.round.long) { const was = c.round.long.get(key); if (was - now > 100) { const id = key.split(' ')[0], e = by.get(id) || [0, 0, 0, false]; if (was - now > e[1] - e[2]) { e[1] = was; e[2] = now; } e[0]++; e[3] = e[3] || / 0 0$/.test(key); by.set(id, e); } }
    for (const [id, e] of by) console.log(`   SHORTER ${id}: from ${e[0]} of 7 starts, at most ${e[1]} -> ${e[2]} m${e[3] ? ', also from the usual place' : ''}`);
    console.log(`   ${by.size} walks shorter by more than 100 m, ${r.round.long.size} starts`);
  }
  { const by = new Map(); for (const e of r.whole) if (!by.has(e.id) || by.get(e.id).m < e.m) by.set(e.id, e); const L = [...by.values()], open = L.filter((e) => !WHOLE[e.id]); for (const e of open.sort((p, q) => q.m - p.m)) console.log('   road', JSON.stringify(e));
    say('no long empty road is left whole: 400 m on foot, 600 m with a horse or a team, from the start of the mission on', !open.length, { open: open.length, by_name: L.length - open.length });
    const far = [...new Set(r.lifts.far)]; say('who is to be carried lies within 150 m of where the hero is', !far.length && r.lifts.n > (only ? -1 : 10), { looked: r.lifts.n, far });
    if (!only) say('no name is left over in WHOLE', Object.keys(WHOLE).every((k) => by.has(k)), Object.keys(WHOLE).filter((k) => !by.has(k))); }
  const long = r.walks.filter((e) => e.way === null || (e.way > 200 && e.way > 2 * e.line)); for (const e of long.sort((p, q) => q.way - p.way)) console.log('   walk', JSON.stringify(e));
  console.log(`   ${r.walks.length} walks without a cut, ${long.length} more than twice the line and over 200 m; ${r.walks.filter((e) => e.way > 400).length} over 400 m`);
  if (process.env.PROVE !== '0') { const c = await look([['game/systems.js', 'if (this.dark.road) this.dark.road(); else this.putHero(', 'this.putHero(']], ['ch04_horses_for']); say('without the second look the check fails', c.out.some((e) => e.bad), c.out.map((e) => [e.id, e.m, e.way])); }
  // (the race from Magadha asked for this look, ch08_word_from_anga.  With all map pieces of the page it finds a way
  // without it, with four of them not: so it is asked by itself.  LIST=1 says which roads use it: 8 of 490 here)
  if (!only) say('set down for a goal beyond the river he stands on the goal\'s own bank', r.bank.length === 3 && r.bank.every((b) => b.way), r.bank);
  if (process.env.PROVE !== '0') { const c = await look(Object.assign([['game/systems.js', 'const f = look(false) || bank();', 'const f = look(false);']], { bank: true }), ['none']); say('without the look for the goal\'s own bank there is no way', c.bank.length === 3 && c.bank.every((b) => !b.way), c.bank); }
  if (process.env.LIST) { const c = await look(Object.assign([['game/systems.js', 'const f = look(false) || bank();', 'const f = look(false);']], { legs: true }), only), was = new Map(r.out.map((e) => [e.id, e])), d = c.out.filter((e) => { const o = was.get(e.id); return o && (e.bad && !o.bad || (e.at && o.at && e.at.join() !== o.at.join())); }); console.log(`   without that look: ${d.length} of ${c.out.length} roads end elsewhere, ${d.filter((e) => e.bad).length} of them wrong; ${c.legs.bad.length} of ${c.legs.n} legs of races without a way`); for (const e of d) console.log('     ', e.id, e.bad ? 'wrong' : 'elsewhere'); for (const b of c.legs.bad) console.log('     ', b); }
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
