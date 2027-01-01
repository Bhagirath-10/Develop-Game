// The rooms of the story (src/game/scene_rooms.js) with their furniture in: can everybody, everything and every mark that a mission
// puts into one be reached on foot from its door, and do the ways of the walkers (ways.js) lead in and out when the walk grid of the
// town was made before the room was there?  Without a browser, on the town's four real tiles and the big land, with the game's own
// code.  The faults it was made for: the way out of Vidura's house led through its wall, he stood before it for good (ch10_the_eve_of_the_game).
//   node test_room_ways.mjs       TILES=<assets/tiles>       ROOMS=<place>,<place>       PROVE=0  without the second part
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround } from './doc21_world.mjs';
import { PLANS } from './src/game/scene_rooms_plan.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const locs = read('world/locations.json').locations, only = (process.env.ROOMS || '').split(',').filter(Boolean), rooms = locs.filter((l) => PLANS[l.set] && (!only.length || only.includes(l.id)));
// what every mission puts into a room, stage by stage: people and things in the order they come, marks and pickups
const used = new Map(rooms.map((l) => [l.id, []])), kin = (id) => locs.filter((l) => PLANS[l.set] && l.id === id);
for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) {
  const m = read('missions/' + f), slots = new Map();
  for (const st of m.stages || []) {
    const go = (o) => { if (Array.isArray(o)) return o.forEach(go); if (!o || typeof o !== 'object') return;
      if ((o.do === 'spawn_npc' || o.do === 'spawn_prop') && used.has(o.location)) { const k = slots.get(o.location) || 0; used.get(o.location).push({ m: m.id, st: st.id, what: o.id, npc: o.do === 'spawn_npc', model: o.model || '', k }); if (o.do === 'spawn_npc') slots.set(o.location, k + 1); }
      if (o.type === 'collect' && used.has(o.location)) used.get(o.location).push({ m: m.id, st: st.id, what: o.id, pickups: o.count || 1 });
      Object.values(o).forEach(go); }; go(st);
  }
}
// where a mission wants him unseen in a room, and somebody stands in there who must not see him
const hide = []; for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) { const m = read('missions/' + f);
  for (const st of m.stages || []) for (const o of st.objectives || []) if (o.type === 'reach_unseen' && used.has(o.location)) for (const w of (o.params && o.params.watchers) || []) { const u = used.get(o.location).find((x) => x.m === m.id && x.what === w && x.npc); if (u) hide.push({ m: m.id, st: st.id, at: o.location, R: o.radius_m || 3, s: o.params.detect_meter_s || 1.5, goes: !!o.params.comes_and_goes, u }); } }
const IN_HOUSE = { loc_arena_gate: 'under the gate', loc_rope_ride_15: 'under the river gate, where the rider goes out', loc_gandhari_inner_room: 'an inner room, no mission goes there' };
async function look(cut) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, ['t_08_09', 't_09_09', 't_08_10', 't_09_10'], true); if (!tiles) return null;
  const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y }));
  const fn = new M.LandFn(spec), group = new T.Group(), towns = new M.LandTowns({ world: w, group, fn, spec, phone: true }), roads = new M.LandRoads({ world: w, group, fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y) });
  const land = w.land = { wallAhead: (...a) => towns.wallAhead(...a), towns, roads, spec, fn, treeAt: () => null, heightAt: (p) => { const k = w.toWorldKm(p); return fn.height(k.x, k.y); }, ready: async () => {} }; roads.buildGraph();
  const near = M.main.near({ world: w, land }), spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }]));
  const g = Object.create(M.Game.prototype); Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), slots: new Map(), moved: new Map(), locCache: new Map(), locs: new Map(locs.map((l) => [l.id, l])), manifest: { tiles: w.m.tiles }, bus: { emit() {}, on() {} }, flags: { get: () => null }, progress: { chapter: 9 }, def: null,
    state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, camera: null, hub: { log() {}, clock: { hour: 11 }, world: { playerPosition: () => w.toWorldKm(g.state.pos) } } });
  const solid = (p, pad) => { const k = w.toWorldKm(p), e = w.tileAt(k.x, k.y); if (!e) return g.places && g.places.bump(p, pad); const x = p.x - e.group.position.x, y = -(p.z - e.group.position.z); return (e.place.dressSolids || []).some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < (s.r + pad) ** 2); };
  g.c = { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt: solid }; g.ground = (v) => w.heightAt(v, false); g.rawLocation = (id) => spot.get(id) || null; g.location = (id) => spot.get(id);
  const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, cuts: [], rawPlace: (id) => spot.get(id) || null }); g.sys = s; const W = (s.ways = new M.Ways(g)), P = (g.places = new M.ScenePlaces(g));
  const run = (it) => { let v; do v = it.next(); while (!v.done); return v.value; }, home = { x: 8.7, y: 9.28 };
  run(W.planner.tiles.nav.plan({ x: 8.7, y: 9.28 }, { x: 9.3, y: 9.28 }));          // (the town's walk grid, made before a room is there)
  const byTile = new Map(tiles.map((e) => [e.tile.id, 0])), tileOf = (k) => `t_${String(Math.floor(k.x)).padStart(2, '0')}_${String(Math.floor(k.y)).padStart(2, '0')}`;          // (every built tile the page has: on GitHub all, here the four round the school)
  const bad = [], stats = [], hidden = []; let things = 0, crowds = 0, places = 0;
  for (const l of rooms) {
    const at = spot.get(l.id), o = g.onGround(g.kmToF0(at)); g.state.pos.copy(o); P.t = 0; P.real = 0; for (let i = 0; i < 3; i++) { P.at = null; P.tick(1); } const L = P.live.get(l.id); if (!L) { bad.push([l.id, 'not built']); continue; }
    const plan = PLANS[l.set], a = L.group.rotation.y, c = Math.cos(a), n = Math.sin(a), at2 = (x, z) => V(o.x + x * c + z * n, o.y, o.z + z * c - x * n), dx = (plan.door && plan.door.x) || 0, D = plan.d / 2;
    // the ground a man of 0.3 m can walk on, from before the door, 0.2 m at a time, round 14 m
    const S = 0.2, R = Math.hypot(plan.w, plan.d) / 2 + 7, own = L.solids.map((q) => (L.tile ? { x: 0, z: 0, q } : q)), key = (i, j) => i * 4096 + j, seen = new Set(), shut = (v) => !!solid(g.sceneOf(v), 0.28);
    const p0 = at2(dx, D + 1.6), Q = [[Math.round((p0.x - o.x) / S), Math.round((p0.z - o.z) / S)]]; seen.add(key(...Q[0])); void own;
    for (let q = 0; q < Q.length; q++) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = Q[q][0] + i, v = Q[q][1] + j, k = key(u, v); if (seen.has(k) || Math.hypot(u, v) * S > R || shut(V(o.x + u * S, o.y, o.z + v * S))) continue; seen.add(k); Q.push([u, v]); }
    const from = (v) => { let b = 1e9; const i0 = Math.round((v.x - o.x) / S), j0 = Math.round((v.z - o.z) / S); for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) if (seen.has(key(i0 + i, j0 + j))) b = Math.min(b, Math.hypot(i, j) * S); return b; };
    const inside = (v) => { const x = (v.x - o.x) * c - (v.z - o.z) * n, z = (v.z - o.z) * c + (v.x - o.x) * n; return Math.abs(x) < plan.w / 2 && Math.abs(z) < D; };
    if (from(at2(0, 0)) > 0.3) bad.push([l.id, 'its middle is shut off']);
    for (const t of used.get(l.id)) {
      const spots = []; if (t.npc) { g.slots.set(l.id, { prince: 0, other: t.k }); spots.push(g.slotFor({ location: l.id, model: t.model })); } else if (t.pickups) for (let i = 0; i < t.pickups; i++) { const r = 1.5 + 1.1 * Math.sqrt(i); spots.push(o.clone().add(V(Math.cos(i * 2.39996) * r, 0, Math.sin(i * 2.39996) * r))); } else spots.push(P.yard(o.clone(), t.model));
      for (const v of spots) { things++; const d = from(v), car = /cart|chariot|wagon|horse|bullock|elephant|_ox/.test(t.model || '');          // (before the door: ScenePlaces.yard)
        if (d > (t.pickups ? 0.5 : 0.8) || (!car && !inside(v))) bad.push([l.id, `${t.m}/${t.st}/${t.what}`, inside(v) ? 'out of reach' : 'stands outside', +d.toFixed(1), +((v.x - o.x)).toFixed(1), +((v.z - o.z)).toFixed(1)]); }
    }
    // the ways of the walkers, in from the town and out again: they end where they should and cross no wall
    const mid = { x: at.x, y: at.y }, free = L.tile ? [home] : [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: at.x + 0.09 * Math.cos(k * 0.8), y: at.y + 0.09 * Math.sin(k * 0.8) })).filter((q) => !W.walls.at(q.x, q.y, 1.4) && !W.walls.wet(q.x, q.y)),
      // (a free spot may lie in a house or a shut pen of the town: most of them must have a way here, and the first that has one is walked)
      open = L.tile ? free : free.filter((q) => (W.whole(q, mid, false) || []).length), far = open[0] || free[0], res = [];
    if (!L.tile && open.length * 2 <= free.length) bad.push([l.id, 'shut off from most sides', open.length, free.length]);
    for (const [p, q] of [[far, mid], [mid, far]]) {
      const r = W.whole(p, q, false); if (!r || !r.length) { res.push('none'); bad.push([l.id, p === mid ? 'way out' : 'way in', 'none']); continue; } const pts = [p, ...r], e = pts[pts.length - 1]; let hit = null, len = 0;
      for (let i = 0; i + 1 < pts.length; i++) { const A = g.kmToF0(pts[i]), B = g.kmToF0(pts[i + 1]), m = Math.ceil(A.distanceTo(B) / 0.1) || 1; len += A.distanceTo(B); if (Math.min(A.distanceTo(o), B.distanceTo(o), A.clone().add(B).multiplyScalar(0.5).distanceTo(o)) < 200) for (let k = 0; k <= m && !hit; k++) { const v = A.clone().lerp(B, k / m); if (v.distanceTo(o) < R && solid(g.sceneOf(v), 0.15)) hit = [+(v.x - o.x).toFixed(1), +(v.z - o.z).toFixed(1)]; } }
      const off = Math.hypot(e.x - q.x, e.y - q.y) * 1000; if (hit || off > 1.5) bad.push([l.id, p === mid ? 'way out' : 'way in', hit ? 'through a wall at' : 'ends away from it', ...(hit || [Math.round(off)])]); res.push(Math.round(len));
    }
    // unseen: from a spot nobody in there sees (a wall, the door post) to the goal's ring at a run, before the eye over the watcher is full.
    // He turns to whoever comes within 7 m of him in the open; further off he looks round and can be waited for (game.js watcherSees, postGuards)
    for (const h of hide.filter((x) => x.at === l.id)) {
      g.slots.set(l.id, { prince: 0, other: h.u.k }); const w = g.slotFor({ location: l.id, model: h.u.model }), eye = g.sceneOf(w).add(V(0, 1.5, 0)), memo = new Map();
      const seenAt = (i, j) => { const k = key(i, j); if (!memo.has(k)) { const v = V(o.x + i * S, o.y, o.z + j * S), q = g.sceneOf(v).add(V(0, 1.2, 0)); memo.set(k, Math.hypot(v.x - w.x, v.z - w.z) < 7.5 && g.lineOfSight(eye, q)); } return memo.get(k); };
      // the shortest way in sight, from the ring outward to the first spot out of his sight that is outside the room
      const best = new Map(), B = [[]]; for (const k of seen) { const i = Math.round(k / 4096), j = k - i * 4096; if (Math.hypot(i, j) * S < h.R * 0.9 && Math.hypot(i, j) * S > h.R * 0.9 - 0.3) { best.set(k, 0); B[0].push([i, j]); } }
      let got = null; for (let c = 0; c < B.length && got === null; c++) for (let q = 0; q < (B[c] || []).length; q++) { const [i, j] = B[c][q]; if (best.get(key(i, j)) < c) continue; if (!seenAt(i, j) && !inside(V(o.x + i * S, 0, o.z + j * S))) { got = c * S; break; }
        for (const [a1, b1] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a1, v = j + b1, k = key(u, v); if (!seen.has(k)) continue; const e = c + (seenAt(u, v) ? 1 : 0); if (best.has(k) && best.get(k) <= e) continue; best.set(k, e); (B[e] || (B[e] = [])).push([u, v]); } }
      const may = 3.6 * h.s * 0.92; hidden.push([h.m, h.st, l.id, `${got === null ? 'no way' : got.toFixed(1) + ' m'} in his sight`, `${may.toFixed(1)} m may be`]); if (!h.goes && (got === null || got > may)) bad.push([l.id, `${h.m}/${h.st}`, 'no cover near enough', got, +may.toFixed(1)]);
    }
    // no horse and no team is ever put into the room: whoever is put on one in there (the middle, the corners) comes to it before the door,
    // where the car and its two horses (2 m wide, from 1.6 m behind to 4 m before) have room, and 8 m to drive off
    { let ahead = 0; for (const [x, z] of [[0, 0], [plan.w / 2 - 0.6, D - 0.6], [0.6 - plan.w / 2, 0.6 - D], [plan.w / 2 - 0.6, 0.6 - D], [0.6 - plan.w / 2, D - 0.6]]) {
      const m = Object.create(M.Mount.prototype), car = { pos: g.sceneOf(at2(x, z)), yaw: 0 }; m.h = { game: g }; if (!m.beforeDoor(car)) { bad.push([l.id, 'a team put in at', x, z, 'stays in']); continue; }
      const v = car.pos.clone().sub(g.root.position), f = V(Math.sin(car.yaw), 0, Math.cos(car.yaw)), s = V(f.z, 0, -f.x); if (inside(v)) bad.push([l.id, 'a team is set down inside']);
      for (let u = -1.6; u <= 4; u += 0.4) for (const k of [-0.9, 0, 0.9]) if (solid(car.pos.clone().addScaledVector(f, u).addScaledVector(s, k), 0.1)) { bad.push([l.id, 'something stands where the team waits', +u.toFixed(1), k]); u = 9; break; }
      for (ahead = 0; ahead < 30 && !near.wallAhead(car.pos.clone().add(V(0, 0.9, 0)), f, ahead + 1); ahead++); if (ahead < 8) bad.push([l.id, 'no way ahead of the team', ahead]);
    } res.push('team ' + ahead); }
    stats.push([l.id, L.tile ? 'town' : 'land', used.get(l.id).length, ...res]);
  }
  // no place of the missions lies inside a house of the town (nobody could reach it, or only its edge; its light stood in a wall)
  if (!only.length) for (const l of locs) { const at = spot.get(l.id); if (!at || !tiles.some((e) => Math.floor(at.x) === e.tile.x && Math.floor(at.y) === e.tile.y) || (l.at && l.at.poi === 'sabha_hall') || IN_HOUSE[l.id]) continue; const p = g.sceneOf(g.onGround(g.kmToF0(at))), up = w.heightAt(p, true) - w.heightAt(p, false); places++; byTile.set(tileOf(at), (byTile.get(tileOf(at)) || 0) + 1); if (up > 2.2) bad.push([l.id, 'lies in a house', +up.toFixed(1)]); }
  // those who only watch, at every dressed place: set out after it is put together (the arena's guests: an error in the page, every mission there stood still)
  for (const l of only.length ? [] : locs.filter((x) => M.SETS[x.set] && M.SETS[x.set].people && spot.has(x.id))) {
    const Z = M.SETS[l.set], at = spot.get(l.id); g.state.pos.copy(g.onGround(g.kmToF0(at))); P.drop(l.id); P.build(l, Z, at, l.set === 'race_stand' ? 'race' : l.set === 'arena' ? 'show' : 'on'); const L = P.live.get(l.id); if (!L) continue;
    try { L.T.seats = []; Z.people(L.T, L.state, g); crowds++; } catch (e) { bad.push([l.id, 'its onlookers', String(e).slice(0, 120)]); } P.drop(l.id);
  }
  return { bad, stats, things, crowds, places, hidden, read: [...byTile].map(([id, n]) => `${id} ${n}`) };
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
const r = await look(null);
if (!r) console.log("skipped: the town's real tiles are not at hand");
else {
  for (const s of r.stats) console.log('  ', s.join(' ')); for (const h of r.hidden) console.log('  ', h.join(' ')); for (const b of r.bad) console.log('  ', JSON.stringify(b));
  say('all that the missions put into the rooms is reached from the door, the ways lead in and out by it, who must not be seen has cover, and no place lies in a house', !r.bad.length && r.things > (only.length ? 0 : 100), { rooms: rooms.length, things: r.things, crowds: r.crowds, places: r.places, tiles: r.read, unseen: r.hidden.length, bad: r.bad.length });
  if (process.env.PROVE !== '0' && !only.length) { const b = await look([['game/nav.js', 'if (!r.tile) continue;', 'continue;']]); say('without the rooms in the walk grid the check fails', b.bad.length > r.bad.length, b.bad.slice(0, 4)); }
}
void kin; console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
