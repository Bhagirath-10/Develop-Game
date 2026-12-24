// The houses on a story place's open ground stand far longer than the page waits for them (land/land.js LATE_S, a very slow
// phone; test_clearing.mjs plays it): what a mission then stands there, its chariot and the pieces on the chariot's wheels,
// must be where a man can come from the street, not in a yard between the old houses (settled.js held, street, stand).  In
// chapter 4 Kunti's chariot stood in such a yard by the royal stables, with one gap a man wide, and he could not drive it out.
// Without a browser, on the town's real tiles, each thing put down many times: how it stands is left to chance.
//   node test_held_ground.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, tilesAt } from './doc21_world.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const IDS = ['t_08_09', 't_09_09', 't_08_10', 't_09_10'], THINGS = [['ch04_horses_for_varanavata', 'stables', 'obj_chariots'], ['ch04_horses_for_varanavata', 'gate', 'obj_kunti_chariot']], TIMES = Number(process.env.TIMES || 16);
let failed = 0; const say = (what, ok, more) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(more)}`); };
async function look(cut) {
  Math.random = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), raw = await realTiles(M, IDS); if (!raw) return null; const w = worldOf(M, raw), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json'));
  const state = { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, g = Object.create(M.Game.prototype); let frame = 0; const solid = new M.Solid({ state, hero: { obj: new T.Group(), rig: null }, world: w, game: () => g, ctl: () => null, npcs: () => [], frame: () => ++frame }), near = M.main.near({ world: w, solid, state, game: g }); solid.c.floorAt = near.floorAt;
  const spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }])), list = read('world/locations.json').locations;
  Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), slots: new Map(), locCache: new Map(), moved: new Map(), locs: new Map(list.map((l) => [l.id, l])), hub: { log() {}, world: { heroId: 'npc_karna' } }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles, pois: JSON.parse(fs.readFileSync(path.join(tilesAt(IDS), '../manifest.json'), 'utf8')).pois }, params: new URLSearchParams(), nextId: 1, solid, state, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt: null, hero: { obj: new T.Group(), rig: { height: 1.75 } } }, camera: null, rawStand: () => null, poiOf: () => null });
  M.placesOfNow(g.manifest, read('world/regions.json')); w.land = { openCircles: () => spec.spots.filter((q) => q[4] > 0).map((q) => [q[0], q[1], q[4]]), beingCleared: () => false }; for (const e of w.tiles.values()) e.cleared = false;
  const cleanup = [], ctx = { cleanup, entitiesFor: (t) => cleanup.filter((e) => e.localId === t), positionOf: (id) => g.location(id), resolveLocation: (id) => g.location(id), playerPosition: () => g.f0ToKm(g.heroF0()), runner: { tracker: { active: [] }, dialogue: { queue: [] } } }, s = Object.create(M.MissionWorld.prototype);
  Object.assign(s, { g, gaps: { places: {}, characters: {}, props: {}, systems: {}, notes: [] }, pickups: [], cuts: [], dark: null, rawPlace: (id) => spot.get(id) || null, builtTile: (k) => !!w.tileAt(k.x, k.y), standInPlace: (id, r) => r || { x: 0, y: 0 } }); s.loads = new M.Loads(s); Object.defineProperty(s, 'ctx', { value: ctx }); g.sys = s; g.runner = { ctx, dialogue: null }; g.settled = new M.Settled(g); g.settled.seen = () => false;
  s.ways = new M.Ways(g); const P = s.ways.planner.tiles, run = (it) => { let o; do o = it.next(); while (!o.done); return o.value; }; for (const e of w.tiles.values()) { const q = P.nav.grid(e); while (P.nav.make(q, e)); } P.nav.fresh();
  const out = (p) => { for (let k = 0; k < 8; k++) { const q = g.onGround(V(p.x + Math.sin(k * 0.785) * 1, p.y, p.z + Math.cos(k * 0.785) * 1)); if (!solid.clearAt(g.sceneOf(q.clone()), { r: 0.3, things: true })) continue; const c = g.f0ToKm(q); if (run(P.exit(c)) || run(P.exit(c, null, 0.5))) return true; } return false; };          // (from beside it he comes to a street)
  // the stalls and sheds of the places (scene_places.js)
  const SP = new M.ScenePlaces(g); if (SP.plans) { g.places = SP; SP.live = SP.live || new Map(); SP.list = list.filter((l) => M.SETS[l.set] && M.SETS[l.set].plan); g.progress = { chapter: 4 }; SP.plans(); g.progress = undefined; }
  for (const l of list) { const at = spot.get(l.id), D = l.set && M.SETS[l.set]; if (!at || !D || !w.tileAt(at.x, at.y)) continue; let st = 'on'; try { st = D.state ? D.state({ ...g, flags: { get: () => null }, hub: { clock: { hour: 10 }, missions: {} } }) : 'on'; } catch { st = 'on'; } try { SP.build(l, D, at, st || 'on'); } catch (x) { console.log('  a set was not built:', l.id, String(x.message).slice(0, 90)); } }
  const team = (p) => { const c = g.f0ToKm(p), x = run(P.exit(c)) || run(P.exit(c, null, 0.5)); return !!x && !!M.carWay(g, p, g.kmToF0(x.end), 4); };          // (and a team, a chariot wide)
  const res = {};
  for (const [id, stage, thing] of THINGS) {
    const d = ctx.def = read(`missions/${id}.json`), st = d.stages.find((x) => x.id === stage), a = st.on_enter.find((x) => x.id === thing), o = st.objectives.find((x) => (x.params || {}).on === thing), r = res[`${id}/${thing}`] = { stood: 0, shut_in: 0, team_shut_in: 0, pieces: 0, pieces_shut_in: 0, m: [] };
    for (let i = 0; i < TIMES; i++) {
      g.props.clear(); g.slots.clear(); g.locCache.clear(); g.settled.clear(); g.root.clear(); cleanup.length = 0; s.pickups = []; const at = g.kmToF0(spot.get(a.location)); state.pos.copy(g.onGround(at.clone().add(V(80, 0, 0))));
      const pid = g.spawnProp(a.model, g.location(a.location), { localId: a.id }), p = g.props.get(pid); cleanup.push({ kind: 'prop', entityId: pid, localId: a.id, model: a.model }); for (let n = 0; n < 3; n++) g.settled.update(0.1);
      r.stood++; { const k = g.f0ToKm(p.pos); (r.at = r.at || new Set()).add(k.x.toFixed(4) + "," + k.y.toFixed(4)); } r.m.push(Math.round(Math.hypot(p.pos.x - at.x, p.pos.z - at.z))); const y = p.look.rotation.y; if (![-1, 1].some((b) => out(p.pos.clone().add(V(Math.cos(y) * 1.6 * b, 0, -Math.sin(y) * 1.6 * b))))) r.shut_in++; if (st.objectives.some((x) => (x.params || {}).vehicle === thing) && !team(p.pos)) { r.team_shut_in++; (r.shut = r.shut || []).push(Object.values(g.f0ToKm(p.pos)).map((v) => +v.toFixed(4)).join()); };
      if (o) { const q = st.on_enter.find((x) => x.id === o.target), qid = g.spawnProp(q.model, g.location(q.location), { localId: q.id }); cleanup.push({ kind: 'prop', entityId: qid, localId: q.id, model: q.model }); s.loads.reset(); s.setupCollect(o); for (const k of s.pickups) if (k.objectiveId === o.id) { r.pieces++; if (!out(k.pos)) r.pieces_shut_in++; } }
    }
  }
  for (const r of Object.values(res)) r.at = [...r.at]; res.loc = g.location("loc_royal_stables"); return res;
}
const now = await look(null); if (!now) { console.log("skipped: the town's real tiles are not at hand"); process.exit(0); }
delete now.loc; for (const [k, r] of Object.entries(now)) say(`${k}: with the old houses standing, a man comes to it from the street, and he drives it out`, r.stood === TIMES && !r.shut_in && !r.team_shut_in && !r.pieces_shut_in, r);
if (process.env.PROVE !== '0') { const was = await look([['game/settled.js', 'held(p) { const g', 'held(p) { return false; const g']]); delete was.loc; say('without the look at the street it is shut in (so the check sees it)', Object.values(was).some((r) => r.shut_in + r.team_shut_in + r.pieces_shut_in > 0), was); }
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
