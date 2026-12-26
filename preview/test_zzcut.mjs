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
// left whole on purpose: mission/stage/goal, what happens on the way
const WHOLE = {
  'ch13_deed_envoys_road/vrikasthala_bhanu/fire': 'the hero changes: Bhanu begins in the village',
  'side_job_suta_driver/to_river/drive': 'the drive is the work: smooth, against the hour of the court, and the minister speaks', 'side_job_suta_driver/drive_back/back': 'the drive is the work, as on the way out',
  'side_courier_palace/travel_forest/reach_steps_travel_forest': 'two robbers at the stream on the way',
  'ch02_sons_of_the_reins/to_river/drive_river': 'his first drive alone, through the town', 'ch02_karnas_challenge/fetch_rites/drive_store': 'against the clock of the rite', 'ch02_karnas_challenge/bring_rites/bring_things': 'against the clock of the rite',
  'ch17_deed_night_raid/p_fire/wake_men': 'through the burning camp', 'ch04_the_buyers_of_lac/the_wall/reach_wall': 'the trail he followed ends at this wall',
};

async function look(cut, only) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, BUILT); if (!tiles) return null;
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
        const body = M.setDown.bodyOn(g, k.d), yaw = g.state.yaw0; e.body = body; if (body !== 'boat') { e.wet = !M.setDown.dry(g, h, 0.5); if (body !== 'foot') { e.tight = !M.setDown.roomFor(g, h, yaw, body); const q = c && c.find((r) => Math.hypot(r.x - W.km(h).x, r.y - W.km(h).y) > 0.004); if (q) { const want = Math.atan2(q.x - W.km(h).x, -(q.y - W.km(h).y)); if (body === 'team') e.dry = !!W.whole(W.km(h), W.km(goal), false); e.turn = Math.round(Math.abs(Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw))) * 57.3); } } }
        // how wide is the lane on the way that is left, up to the mark's edge?  (free metres to the left and right of the line, houses, walls and trunks)
        if (body === 'team' && c) { let q = { x: W.km(h).x, y: W.km(h).y }, least = [99], y0 = g.sceneOf(h.clone()).y; for (const r of c) { const L = Math.hypot(r.x - q.x, r.y - q.y) * 1000, ux = (r.x - q.x) * 1000 / L, uy = (r.y - q.y) * 1000 / L; for (let d = 1; d < L; d += 1.5) { const x = q.x + ux * d / 1000, y = q.y + uy * d / 1000, p = g.sceneOf(g.onGround(g.kmToF0({ x, y }))); if (Math.hypot(x - to.x, y - to.y) * 1000 < (o.radius_m || 8)) break;
          const fl = near.floorAt(p, y0 + 0.6); if (fl !== null && fl !== undefined) p.y = fl; y0 = p.y;          // (under a gate's roof, not on it)
          // (the line may cut a corner or have a trunk on it: the widest of the lanes up to 3 m to its sides)
          let wide = 0; for (const o2 of [0, 1, -1, 2, -2, 3, -3]) { const c0 = p.clone().add(V(-uy * o2, 0, -ux * o2)); if (treeAt(c0, 0)) continue; let one = 0; for (const s of [1, -1]) { let f = 0; for (; f < 5; f += 0.25) { const b = c0.clone().add(V(-uy * s * f, 0, -ux * s * f)); if (near.wallAhead(c0, V(-uy * s, 0, -ux * s), f) || treeAt(b, 0)) break; } one += f; } wide = Math.max(wide, one); if (wide > 5) break; } if (wide < least[0]) least = [wide, +x.toFixed(4), +y.toFixed(4), Math.round(Math.hypot(x - to.x, y - to.y) * 1000) + ' m before the mark']; } q = r; } e.lane = least; }
        // how deep is the water on the way that is left (a rider, a car: a ford is knee deep), and for how many metres deeper
        const kn = body !== 'boat' && body !== 'foot' && c && (W.ford(W.km(h), W.km(goal)) || c); if (kn) { let q = W.km(h), most = 0, far = 0, where = null; for (const r of kn) { const L = Math.hypot(r.x - q.x, r.y - q.y) * 1000; for (let d = 0; d <= L; d += 1) { const x = q.x + (r.x - q.x) * d / (L || 1), y = q.y + (r.y - q.y) * d / (L || 1), t = 0.65 - g.ground(g.kmToF0({ x, y })); if (t > most) { most = t; where = [+x.toFixed(4), +y.toFixed(4)]; } if (t > 0.45) far++; } q = r; } e.ford = [+most.toFixed(2), far, ...(where || [])]; }
        const kh = W.km(h); Object.assign(e, { way: c ? Math.round(len) : null, at: [+kh.x.toFixed(4), +kh.y.toFixed(4)], straight: Math.round(Math.hypot(h.x - goal.x, h.z - goal.z)) });
      } catch (x) { e.error = String(x && x.stack).slice(0, 300); }
      if (/ride_vrika$/.test(e.id)) { const h = g.heroF0(), H = W.km(h), G = W.km(k.goal), dep = (x, y) => 0.65 - g.ground(g.kmToF0({ x, y })), D = M.setDown, yaw = g.state.yaw0, f2 = (v) => +v.toFixed(4);
        console.log('INFO set down', f2(H.x), f2(H.y), 'yaw', yaw.toFixed(2), 'goal', f2(G.x), f2(G.y), 'log', JSON.stringify(e)); const show = (n, c) => { if (!c) { console.log('INFO way', n, 'none'); return; } let q = H, most = 0, far9 = 0, m = 0, over = 0; for (const r of c) { const L = Math.hypot(r.x - q.x, r.y - q.y) * 1000; for (let d = 0; d < L; d += 0.5) { const t = dep(q.x + (r.x - q.x) * d / L, q.y + (r.y - q.y) * d / L); most = Math.max(most, t); if (t > 0.45) over += 0.5; if (t > 0.9) far9 += 0.5; } m += L; q = r; } console.log('INFO way', n, 'm', Math.round(m), 'deepest', most.toFixed(2), 'm over the knee', over, 'm where a horse stops (0.9)', far9, c.map((r) => `${f2(r.x)},${f2(r.y)}`).join(' ')); };
        show('dry', W.whole(H, G, false)); show('swim', W.whole(H, G, true)); show('ford 0.42', W.ford(H, G)); show('ford 0.3', W.ford(H, G, 0.3));
        for (const [n, y, bd] of [['horse', yaw, 'horse'], ['horse back', yaw + Math.PI, 'horse'], ['foot', yaw, 'foot'], ['horse wade 0.42', yaw, 'horse']]) console.log('INFO room', n, D.roomFor(g, h, y, bd, n.includes('0.42') ? 0.42 : undefined));
        { const F = V(Math.sin(yaw), 0, Math.cos(yaw)), S = V(Math.cos(yaw), 0, -Math.sin(yaw)); for (const b of [-0.45, 0, 0.45]) console.log('INFO under him', b, [-1.1, -0.5, 0, 0.5, 1.1, 1.7].map((a) => { const q = g.onGround(h.clone().addScaledVector(F, a).addScaledVector(S, b)), s = g.sceneOf(q); return `${a}: y ${q.y.toFixed(2)} dry ${D.dry(g, q)} ${treeAt(s, 0.12) || ''} ${near.wallAhead(s, F, 1) ? 'wall' : ''}`; }).join(' | ')); }
        console.log('INFO depth: # over 0.9, = over 0.45, ~ wet, . dry; every 5 m, x', f2(H.x - 0.075)); for (let y = H.y + 0.03; y >= G.y - 0.03; y -= 0.005) { let s = ''; for (let x = H.x - 0.075; x <= H.x + 0.06; x += 0.005) { const t = dep(x, y); s += Math.hypot(x - H.x, y - H.y) < 0.0026 ? 'S' : Math.hypot(x - G.x, y - G.y) < 0.0026 ? 'O' : t > 0.9 ? '#' : t > 0.45 ? '=' : t > 0 ? '~' : '.'; } console.log('INFO', y.toFixed(3), s); } }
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
await look(null, ['ch13_deed_envoys_road_scout']);
