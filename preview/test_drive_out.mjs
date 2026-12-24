// Can he drive away with it?  Every chariot, cart and horse of the missions that he is to drive or ride stands so that its
// team goes out: a free lane of its own width before its nose, and from there a way for a team toward the first mark (or, when
// that lies beyond the towns on this page, out to open street 30 m off).  On the towns' real tiles with the story's own
// places built, with the game's own code that stands it there (game.js spawnProp, set_down.js) and that brings his own to
// him when the mission has none (systems.js carSpot).  No browser.
// The fault it was made for: the spare car of side_w_old_charioteer stood under the stables' roof between the posts, its
// team before the trough: it did not move in 900 s.
//   node test_drive_out.mjs       TILES=<assets/tiles>    ONLY=<mission or place,...>    MAP=1 draws the ground of the faults
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const only = process.env.ONLY ? process.env.ONLY.split(',') : null, P = (o, k) => (o.params || {})[k];
const M = await code(), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, BUILT);
if (!tiles) { console.log('NOT ASKED: no towns here'); process.exit(process.env.CI && !process.env.NO_TOWNS ? 1 : 0); }
const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y }));
const near = M.main.near({ world: w }), list = read('world/locations.json').locations, spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }]));
const treeAt = (p, pad = 0) => { const k = w.toWorldKm(p), e = w.tileAt(k.x, k.y); if (!e) return null; const x = (k.x - e.tile.x) * 1000, y = (k.y - e.tile.y) * 1000; if ((e.place.trees || []).some((t) => (t.pos[0] - x) ** 2 + (t.pos[1] - y) ** 2 < (0.3 + 0.25 * (t.size || 1) + pad) ** 2)) return 'tree'; return (e.place.dressSolids || []).some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < (s.r + pad) ** 2) ? 'solid' : null; };
const g = Object.create(M.Game.prototype), noEl = { classList: { add() {}, remove() {} } };
Object.assign(g, { solidsAt: (p) => near.solidsNear(p), world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), locs: new Map(list.map((l) => [l.id, l])), locCache: new Map(), moved: new Map(), hub: { log() {}, clock: { hour: 10 }, missions: {} }, flags: { get: () => null }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles }, params: new URLSearchParams(), fadeEl: noEl, state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt, heroControls: null }, camera: null, nextId: 1, settled: { put() {} }, solid: { on: true }, progress: { chapter: 12 } });
g.rawLocation = (id) => spot.get(id) || null; g.ground = (v) => w.heightAt(v, false);
const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, cuts: [], dark: null, builtTile: (k) => !!w.tileAt(k.x, k.y), rawPlace: () => null, gap() {} }); g.sys = s; Object.defineProperty(s, 'ctx', { value: { resolveLocation: (x) => spot.get(x) || null } }); const W = s.ways = new M.Ways(g), N = W.planner.tiles.nav, felt = W.planner.tiles;
const SP = g.places = new M.ScenePlaces(g); SP.walls = () => {}; if (SP.plans) { SP.list = list.filter((l) => M.SETS[l.set] && M.SETS[l.set].plan); SP.plans(); } SP.list = list.filter((l) => l.set && M.SETS[l.set]);
const run = (it) => { let r; do r = it.next(); while (!r.done); return r.value; }, m = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000;
const plans = new Map(), plan = (a, b) => { const k = [a.x, a.y, b.x, b.y].map((v) => v.toFixed(4)).join(); if (!plans.has(k)) plans.set(k, run(felt.plan(a, b))); return plans.get(k); };
W.planNow = (a, b) => { const r = plan(a, b); return r ? { path: r } : null; };
// the places as they stand when he is there
let built = []; const build = (at) => { const ids = list.filter((l) => l.set && M.SETS[l.set] && spot.get(l.id) && w.tileAt(spot.get(l.id).x, spot.get(l.id).y) && m(spot.get(l.id), at) < 90).map((l) => l.id); for (const id of built) if (!ids.includes(id) && SP.live.has(id)) SP.drop(id); for (const id of ids) if (!SP.live.has(id)) { const l = g.locs.get(id), S = M.SETS[l.set]; let st = 'on'; try { st = S.state ? S.state(g) : 'on'; } catch { st = 'on'; } try { SP.build(l, S, spot.get(id), st || 'on'); } catch { /* a place that needs the page */ } } built = ids; N.fresh && N.fresh(); for (const e of w.tiles.values()) if (m(at, { x: e.tile.x + 0.5, y: e.tile.y + 0.5 }) < 900) { const gr = N.grid(e); while (gr && !gr.done) if (gr.job.next().done) { gr.done = true; gr.job = null; } } };
const { lane } = M.setDown;
// out: from its nose a team's way toward the mark
const out = (pos, yaw, body, goal) => {
  if (!lane(g, pos, yaw, body)) return 'no free lane before its nose';
  const nose = g.onGround(pos.clone().add(V(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(body === 'team' ? 7 : 3))), from = W.km(nose), marks = [];
  if (goal) { const r = plan(from, goal); if (r) { let l = 0, i = 1, p = r[0]; for (; i < r.length && l < 30; i++) { l += m(p, r[i]); p = r[i]; } if (l > 12 || m(from, goal) < 12) marks.push(W.f0(p)); } }
  if (goal && m(from, goal) < 12) return null;
  for (const [x, z] of [[30, 0], [-30, 0], [0, 30], [0, -30], [22, 22], [-22, 22], [22, -22], [-22, -22]]) { const q = g.free(g.onGround(V(nose.x + x, 0, nose.z + z)), 12, 1.5), k = W.km(q); if (w.tileAt(k.x, k.y) && Math.hypot(q.x - nose.x, q.z - nose.z) > 20) marks.push(q); }
  for (const q of marks) { const r = M.carWay(g, nose, q, 8); if (r) return null; } return `no way out for a team (${marks.length} ways tried)`;
};
const WHOLE = /(chariot|cart|wagon)/, NOT = /broken|wheel|sunk|_x\d|column|group|caravan|carter|bound|torch|_\d+$/, drives = (o) => o.type === 'drive_chariot' || (o.type === 'race' && !P(o, 'on_foot') && !P(o, 'mounted') && !P(o, 'mount')) || P(o, 'cart') || P(o, 'drive') || P(o, 'by_chariot') === true, rides = (o) => P(o, 'on_horse') || P(o, 'mounted') || typeof P(o, 'mount') === 'string', boat = (o) => P(o, 'boat_ride') || P(o, 'rowing') || /boat|raft|ferry/.test(`${P(o, 'vehicle') || ''} ${o.target || ''}`);
const bad = new Map(), far = new Set(); let asked = 0, cars = 0, brought = 0, horses = 0; const TURNS = [0.3, 1.9, 3.4, 5.0];
const say = (k, t) => { if (!bad.has(k)) bad.set(k, new Set()); bad.get(k).add(t); };
for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) {
  const d = read('missions/' + f), things = new Map(); let hero = (d.trigger || {}).location || (d.giver || {}).location || null;
  for (const st of d.stages) {
    for (const a of st.on_enter || []) if ((a.do === 'spawn_prop' || a.do === 'spawn_npc') && a.location && a.id) things.set(a.id, a);
    for (const o of st.objectives || []) {
      if (boat(o)) { if (o.location) hero = o.location; continue; }
      const team = drives(o), horse = !team && rides(o); if ((team || horse) && hero) {
        const goal = P(o, 'start_at') ? null : o.location || P(o, 'turning_post') || null, name = [o.target, P(o, 'vehicle'), P(o, 'mount')].find((x) => typeof x === 'string' && things.has(x)), whole = [...things.values()].filter((a) => (team ? WHOLE.test(a.model || '') && !NOT.test(a.model) : /^horse_riding/.test(a.model || ''))), car = name ? things.get(name) : whole.length === 1 ? whole[0] : null, at = P(o, 'start_at') || (car && car.location) || hero, k0 = spot.get(at), id = `${d.id}/${st.id}/${o.id}`;
        if ((!only || only.some((x) => d.id.startsWith(x) || at.startsWith(x))) && k0) {
          if (!w.tileAt(k0.x, k0.y)) far.add(at); else {
            asked++; const T0 = performance.now(); build(k0); g.locCache.clear(); const km = g.location(at), to = goal && spot.get(goal) && w.tileAt(spot.get(goal).x, spot.get(goal).y) ? spot.get(goal) : null, body = team ? 'team' : 'horse'; g.props.clear();
            if (car && WHOLE.test(car.model || '')) { cars++; const r0 = Math.random; for (const t of TURNS) { Math.random = () => t / (2 * Math.PI); let p; try { for (const q of [...SP.live.keys()]) SP.drop(q); built = []; g.props.clear(); const pid = g.spawnProp(car.model, km, { localId: car.id, location: at }); p = g.props.get(pid); } finally { Math.random = r0; } build(k0); const why = p.look ? out(p.pos, p.look.rotation.y, 'team', to) : 'no model'; if (why) say(`${at} ${car.id}`, `${id}: ${why}, turned ${t} (${W.km(p.pos).x.toFixed(4)},${W.km(p.pos).y.toFixed(4)} yaw ${p.look ? p.look.rotation.y.toFixed(1) : '-'})`); } }
            else if (team) { brought++; const h = g.free(g.onGround(g.kmToF0(km)), 6, 0.6); for (const t of TURNS) { g.state.pos.copy(g.sceneOf(h)); g.state.yaw = t; s.vehicle = 'none'; s.entities = () => []; const c = s.carSpot({ ...o, location: goal || undefined }); const why = !c ? 'no spot for a team near him' : out(c.pos.clone().sub(g.root.position), c.yaw, 'team', to); if (why) say(`${at} brought`, `${id}: ${why}, turned ${t}${c ? ` (${w.toWorldKm(c.pos).x.toFixed(4)},${w.toWorldKm(c.pos).y.toFixed(4)} yaw ${c.yaw.toFixed(1)})` : ''}`); } }
            else { horses++; const h = g.free(g.onGround(g.kmToF0(km)), 6, 0.6), y = M.setDown.turnAt(g, h, 0, 'horse'); const why = y === null ? 'no room for a horse' : out(h, y, 'horse', to); if (why) say(`${at} horse`, `${id}: ${why}`); }
            if (process.env.ALL) console.log(`   ${id} ${at} ${Math.round(performance.now() - T0)} ms`);
          }
        }
      }
      if (o.location) hero = o.location;
    }
  }
}
// a horse or a team stops before the door and the steps of a room (mount.js atDoor): a goal he drives or rides to there is done from outside
const UNBUILT = { 'ch07_timber_for_the_hall/down_the_ridge/bring_cart': 'the hall is still a building site: he brings its timber' };
let doors = 0; for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) { const d = read('missions/' + f); for (const st of d.stages) for (const o of st.objectives || []) {
  const l = o.location && g.locs.get(o.location), S = l && M.SETS[l.set]; if (!S || !S.plan || boat(o) || !(drives(o) || rides(o)) || UNBUILT[`${d.id}/${st.id}/${o.id}`]) continue; doors++; const need = S.plan.d / 2 + 0.5 + (S.plan.porch ? 2.8 : 0) + (drives(o) ? 4.2 : 1.7) + 1; if ((o.radius_m || 8) < need) say(`${o.location} door`, `${d.id}/${st.id}/${o.id}: done within ${o.radius_m || 8} m, but his axle stops ${need.toFixed(1)} m from the middle of the room`); } }
// and no team drives into the stone: the outer stairs of the palace of Hastinapura and the plinth behind them stand on the ground it drives on (ch06: he came out through its face)
if (!only || only.includes('plinth')) { const at = (x, y) => g.sceneOf(g.onGround(g.kmToF0({ x, y }))), mt = Object.create(M.Mount.prototype); mt.h = { game: g };
  const in1 = mt.atDoor(at(9, 9.452), at(9, 9.46)), in2 = mt.atDoor(at(8.98, 9.584), at(8.98, 9.576)), out = mt.atDoor(at(8.98, 9.576), at(8.98, 9.584)), by = mt.atDoor(at(8.918, 9.54), at(8.918, 9.548)), set = M.setDown.roomFor(g, g.onGround(g.kmToF0({ x: 8.98, y: 9.52 })), 0, 'team');
  if (in1 !== 'door' || in2 !== 'door' || out || by || set) say('palace plinth', `into the stairs ${in1}, into the plinth ${in2}, out again ${out}, along beside it ${by}, set down inside it ${set}`); }
const wrong = [...bad]; for (const [k, l] of wrong) { console.log(`FAIL ${k}: ${l.size} faults, ${[...l][0]}`); if (process.env.ALL) for (const x of [...l].slice(1)) console.log('       ' + x); }
console.log(`${asked} goals to drive or ride in the towns: ${cars} on a mission's own car, ${brought} with his team brought to him, ${horses} on horses; ${doors} goals at the door of a room; ${far.size} places are not on a town's tile here, not asked`);
console.log(wrong.length ? `FAILED: ${wrong.length} places` : 'PASSED'); process.exit(wrong.length ? 1 : 0);
