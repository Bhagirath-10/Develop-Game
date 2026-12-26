// Can a man come to everything the missions put down in the built town?  Every person, thing and piece (each single one of a
// "collect 3") that a stage puts on one of the four tiles is put there by the game's own rules (game.js slotFor and
// spawnProp, systems.js setupCollect, settled.js), once after the houses on the place's open ground are gone and once
// while they still stand (then they go, and it is looked at again).  Then the way out is felt from beside it to open
// ground 25 m off, half a metre at a time, past walls, trunks, the stalls and sheds of the place and standing chariots.
// Without a browser, on the town's real tiles.  Found with it and by a play: the third mark on the chariots' wheels in
// the royal stables lay in the chariot.
// And the player: from every place he is brought to (params.start_at) he can walk away.
//   node test_put_down.mjs        PUT_ONLY=ch04,...   these missions        PROVE=0  without the second part        PUT_OLD=1  as it was
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, tilesAt, BUILT } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.json') ? [path.join(d, e.name)] : [])).sort();
const IDS = BUILT, S = 0.5, OUT = 25, DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// (meant so, each with its reason)
const MEANT = {};
Math.random = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);

async function look(cut, only, moved = false) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), raw = await realTiles(M, IDS), done = raw && await realTiles(M, IDS); if (!raw) return null;
  const w = worldOf(M, done), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); const after = w.tiles, w2 = worldOf(M, raw), before = w2.tiles;
  const state = { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, g = Object.create(M.Game.prototype); let frame = 0;
  const solid = new M.Solid({ state, hero: { obj: new T.Group(), rig: null }, world: w, game: () => g, ctl: () => null, npcs: () => [], frame: () => ++frame }), near = M.main.near({ world: w, solid, state, game: g }); solid.c.floorAt = near.floorAt;
  const spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }])), list = read('world/locations.json').locations, circles = spec.spots.filter((q) => q[4] > 0);
  Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), slots: new Map(), locCache: new Map(), moved: new Map(), locs: new Map(list.map((l) => [l.id, l])), hub: { log() {}, world: { heroId: 'npc_karna' } }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles }, params: new URLSearchParams(), nextId: 1, solid, state, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt: null, hero: { obj: new T.Group(), rig: { height: 1.75 } } }, camera: null });
  g.rawStand = () => null; g.poiOf = () => null; const page = path.join(tilesAt(IDS), '../manifest.json'); if (fs.existsSync(page)) g.manifest.pois = JSON.parse(fs.readFileSync(page, 'utf8')).pois; const pois = new Map(read('world/regions.json').regions.flatMap((q) => (q.poi || []).map((p) => [p.id, p.pos_km]))); if (!g.manifest.pois) throw new Error('no manifest beside the tiles: ' + page);
  // (one place as if it had been moved since these tiles were built, so that the check asks this on every page)
  if (moved) g.manifest.pois.find((p) => p.id === 'school_of_arms').pos_km[0] -= 0.16; g.manifest.tiles = JSON.parse(fs.readFileSync(page, 'utf8')).tiles; M.placesOfNow(g.manifest, read('world/regions.json')); const settlements = new Map(read('world/regions.json').regions.flatMap((q) => (q.settlements || []).map((p) => [p.id, p.pos_km])));
  const cleanup = [], ctx = { cleanup, entitiesFor: (t) => cleanup.filter((e) => e.localId === t || e.npcId === t), positionOf: (id) => g.location(id), resolveLocation: (id) => g.location(id), playerPosition: () => g.f0ToKm(g.heroF0()), runner: { tracker: { active: [] }, dialogue: { queue: [] } } };
  const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, gaps: { places: {}, characters: {}, props: {}, systems: {}, notes: [] }, pickups: [], cuts: [], dark: null, builtTile: (k) => !!w.tileAt(k.x, k.y), standInPlace: (id, r) => r || { x: 0, y: 0 } }); s.loads = new M.Loads(s); s.apart = new M.Apart(s); Object.defineProperty(s, 'ctx', { value: ctx }); g.sys = s; Object.assign(s, { pois, settlements }); g.runner = { ctx, dialogue: null };
  let hold = false; g.beingCleared = (v) => { if (!hold) return false; const k = g.f0ToKm(v); return circles.some((c) => Math.hypot(c[0] - k.x, c[1] - k.y) * 1000 < c[4]); };
  g.settled = new M.Settled(g); g.settled.seen = () => false;
  // the stalls and sheds of the places (scene_places.js), on both states of the ground
  const SP = new M.ScenePlaces(g); SP.walls = () => {}; if (SP.plans) { g.places = SP; SP.list = list.filter((l) => M.SETS[l.set] && M.SETS[l.set].plan); const had = g.progress; g.progress = { chapter: 12 }; SP.plans(); g.progress = had; }          // (a cart or a chariot of a mission stands before the door of a room: ScenePlaces.yard)
  const sets = []; for (const l of list) { const at = spot.get(l.id), D = l.set && M.SETS[l.set]; if (!at || !D || !w.tileAt(at.x, at.y)) continue; let st = 'on'; try { st = D.state ? D.state({ ...g, flags: { get: () => null }, hub: { clock: { hour: 10 }, missions: {} } }) : 'on'; } catch { st = 'on'; } try { SP.build(l, D, at, st || 'on'); sets.push(l.set); } catch (x) { console.log('  a set was not built:', l.id, String(x.message).slice(0, 90)); } }
  for (const [id, e] of after) before.get(id).place.dressSolids = e.place.dressSolids;
  // from beside p (within `reach`) to open ground
  // (a car that was moved: its place is p.pos; the look's own position stays the one of the first spot, systems.js moveThing)
  const own = { chariot: null }; g.c.heroControls = { mount: own }; const cars = () => [...[...g.props.values()].filter((p) => p.car && p.look).map((p) => ({ model: p.model, look: { rotation: p.look.rotation, position: p.pos } })), ...(own.chariot ? [{ model: 'chariot', look: { rotation: { y: own.chariot.yaw }, position: own.chariot.pos } }] : [])], free = (q) => { if (solid.trunkAt(q, 0)) return false; for (const p of cars()) { const y = p.look.rotation.y, dx = q.x - p.look.position.x, dz = q.z - p.look.position.z, a = dx * Math.sin(y) + dz * Math.cos(y), b = dx * Math.cos(y) - dz * Math.sin(y); if (a > -1.05 && a < (/chariot/.test(p.model) ? 3.55 : 2.65) && Math.abs(b) < 0.95) return false; } return true; };
  const out = (p, reach) => {
    const o = V(p.x, 0, p.z); if (!w.tileAt(g.f0ToKm(o).x, g.f0ToKm(o).y)) return true; o.y = g.ground(o); if (o.y === null) return true; const put = new Map(), todo = [];
    const n = Math.ceil(reach / S); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { if (Math.hypot(i, j) * S > reach) continue; const q = V(o.x + i * S, 0, o.z + j * S); q.y = near.floorAt(q, o.y); if (q.y === null || !free(q) || !solid.clearAt(q, { r: 0.25, things: true })) continue; put.set(i * 1000 + j, q); todo.push([i, j]); }
    while (todo.length) { const [i, j] = todo.pop(), at = put.get(i * 1000 + j); if (Math.hypot(at.x - o.x, at.z - o.z) >= OUT && at.y - w.heightAt(g.sceneOf(at.clone()), false) < 0.3) return true;          // (on the ground there: the walk on a town wall goes on for more than 25 m, and nobody comes down from it)
     
      for (const [a, b] of DIR) { const k = (i + a) * 1000 + j + b; if (put.has(k)) continue; const q = V(at.x + a * S, 0, at.z + b * S); if (!w.tileAt(g.f0ToKm(q).x, g.f0ToKm(q).y)) return true; const y = near.floorAt(q, at.y); if (y === null || Math.abs(y - at.y) > 0.65) continue; q.y = y; if (!free(q)) continue; const d = V(a, 0, b); if (near.wallAhead(at, d, S) || near.wallAhead(q, d.clone().negate(), S)) continue; put.set(k, q); todo.push([i + a, j + b]); } if (put.size > 12000) return true; }
    return false;
  };
  // the game's own word for each place on these tiles, against the map data's
  const off = list.filter((l) => spot.has(l.id) && w.tileAt(spot.get(l.id).x, spot.get(l.id).y)).map((l) => { const a = g.rawLocation(l.id, 0) ?? s.rawPlace(l.id), b = spot.get(l.id); return [l.id, a ? Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 1000) : -1]; }).filter((x) => x[1] !== 0);
  const bad = [], count = { people: 0, things: 0, pieces: 0, set_down: 0 };
  for (const f of files(path.join(GAME, 'missions'))) {
    const d = JSON.parse(fs.readFileSync(f, 'utf8')), id = path.basename(f, '.json'); if ((only && !only.some((o) => id.startsWith(o))) || !d.stages) continue;
    for (const early of [false, true]) {
      g.npcs.clear(); g.props.clear(); g.slots.clear(); g.settled.clear(); g.root.clear(); let from = d.giver && d.giver.location; g.nextId = 1; cleanup.length = 0;
      for (const st of d.stages) {
        const spawns = (st.on_enter || []).filter((a) => /^spawn_(npc|prop)$/.test(a.do) && a.location && spot.has(a.location) && after.size && w.tileAt(spot.get(a.location).x, spot.get(a.location).y)), first = (st.objectives || []).map((o) => o.location).find((l) => spot.has(l)) || ((st.on_enter || []).find((a) => /^spawn_/.test(a.do) && spot.has(a.location)) || {}).location || from;
        // where the player himself is brought to (systems.js startAt), from the place as it is found with the houses there and without
        for (const o of st.objectives || []) {
          const at = o.params && o.params.start_at, k = at && spot.get(at); if (!k || !w.tileAt(k.x, k.y)) continue; hold = early; w.tiles = early ? before : after; g.locCache.clear();
          const p = g.onGround(g.free(g.kmToF0(g.location(at)).add(V(0, 0, 3.2)), 8, 0.6)); hold = false; w.tiles = after; g.locCache.clear(); count.set_down++; if (early) for (let n = 0; n < 3; n++) g.settled.update(0.1);
          const km = g.f0ToKm(p), up = p.y - w.heightAt(g.sceneOf(p.clone()), false); if (!out(p, 0.5)) bad.push([`${id}/${o.id}`, 'player', early ? 'early' : 'late', at, +km.x.toFixed(4), +km.y.toFixed(4), `${up.toFixed(1)} m up`]);
        }
        from = first; if (!spot.has(first) || !w.tileAt(spot.get(first).x, spot.get(first).y)) continue;
        const hold2 = () => { hold = early; w.tiles = early ? before : after; g.locCache.clear(); }, clear = () => { hold = false; w.tiles = after; g.locCache.clear(); for (let k = 0; k < 3; k++) g.settled.update(0.1); };
        hold2(); const h = g.kmToF0(spot.get(first)); state.pos.copy(g.onGround(h.add(V(12, 0, 0)))); const mine = [];
        try {
          for (const a of spawns) if (a.do === 'spawn_npc') { if (/horse|cow|dog|mule|deer|bull|goat|elephant|buffalo/.test(a.model || '')) continue; for (let i = 0; i < Math.min(8, a.count || 1); i++) { const pos = g.slotFor({ location: a.location, model: a.model }), n = { id: `n${g.nextId++}`, npcId: a.npc, localId: a.id, pos, home: pos.clone(), obj: new T.Group() }; g.npcs.set(n.id, n); cleanup.push({ kind: 'npc', entityId: n.id, npcId: a.npc, localId: a.id }); g.settled.put(n, 'npc'); mine.push([n, 'people', 2.5]); } } else {
            const pid = g.spawnProp(a.model || a.prop || 'jar', spot.get(a.location) && g.location(a.location), { localId: a.id }), p = g.props.get(pid); cleanup.push({ kind: 'prop', entityId: pid, localId: a.id, model: a.model }); mine.push([p, 'things', p.car ? 3 : 2.5]); }
          if (early) clear();
          // the player's own chariot, kept from the road before, left right beside the mission's: it is led aside and the pieces stay in reach
          const car = !early && [...g.props.values()].find((p) => p.car && p.look && p.look.rotation), look = !early && car && (st.objectives || []).find((o) => o.type === 'collect' && s.entities(o.target).length && s.entities(o.target)[0].kind !== 'npc');
          if (look) for (const [side, turn, scene] of [[1.9, 0, true], [-1.9, 3.1, true], [0, 1.57, true], [1.9, 0, false], [-1.9, 3.1, false]]) {
            const y = car.look.rotation.y; own.chariot = { pos: g.sceneOf(car.pos.clone().add(V(Math.cos(y) * side, 0, -Math.sin(y) * side))), yaw: y + turn, state: 'waiting' }; s.pickups = []; s.loads.reset(); if (scene) g.settled.aside(true); s.setupCollect(look);
            for (const p of s.pickups) if (p.objectiveId === look.id) { count.pieces++; count.beside = (count.beside || 0) + 1; if (!out(p.pos, 0.75)) bad.push([`${id}/${look.id}`, 'piece', `own chariot ${side} ${scene ? 'scene' : 'no scene'}`, ...Object.values(g.f0ToKm(p.pos)).map((v) => +v.toFixed(4))]); }
            if (scene && own.chariot.pos.distanceTo(g.sceneOf(car.pos.clone())) < 5) bad.push([`${id}/${look.id}`, 'chariot', 'stayed beside the mission car']); own.chariot = null; s.pickups = [];
          }
          for (const o of st.objectives || []) {
            if (o.type !== 'collect' || (o.params && (o.params.drift || o.params.spot_by || o.params.herd_from)) || !o.target || (o.location && !(spot.has(o.location) && w.tileAt(spot.get(o.location).x, spot.get(o.location).y)))) continue; if (early) hold2(); s.pickups = []; s.loads.reset(); s.setupCollect(o); if (early) clear();
            const E = s.entities(o.target); if (E.length && E[0].kind === 'npc') continue; for (const p of s.pickups) if (p.objectiveId === o.id) { count.pieces++; const under = !free(p.pos); if (under || !out(p.pos, 0.75)) bad.push([`${id}/${o.id}`, under ? 'piece under a chariot or its horses' : 'piece', early ? 'early' : 'late', ...Object.values(g.f0ToKm(p.pos)).map((x) => +x.toFixed(4))]); }
          }
        } catch (x) { bad.push([`${id}/${st.id}`, 'error', String(x && x.stack).slice(0, 260)]); }
        for (const [x, kind, reach] of mine) { count[kind]++; if (kind === 'people' && !free(x.pos)) bad.push([`${id}/${st.id}/${x.localId}`, 'stands in a chariot or cart', early ? 'early' : 'late', ...Object.values(g.f0ToKm(x.pos)).map((v) => +v.toFixed(4))]); if (!out(x.pos, reach)) bad.push([`${id}/${st.id}/${x.localId}`, kind, early ? 'early' : 'late', x.model || '', ...Object.values(g.f0ToKm(x.pos)).map((v) => +v.toFixed(4))]); }
      }
    }
  }
  // and the test's own player (autopilot_walk.js) comes to every piece that lies by a chariot or a cart, round it, however it stands: the pieces are
  // laid out while he is still far off (the bodies the solid world knows end 20 m from him), as in the game, and taken with the hand's reach
  const round = { tries: 0, stages: new Set(), stuck: [] }; if (!cut && M.Feet) {
    w.tiles = after; hold = false; g.locCache.clear(); s.ways = new M.Ways(g); g.hud.name = (x) => x; const h = { state, world: w, wallAhead: near.wallAhead, floorAt: near.floorAt, bumpInto: (p, f) => g.bump(p, f), treeAt: () => null, freeSpot: near.freeSpot, solidsNear: near.solidsNear, hero: { obj: new T.Group(), rig: null }, game: g, input: {}, melee: {}, mount: { riding: false, driving: false } };
    h.moves = new M.Moves(h); g.c.heroControls = h; g.state = state; solid.c.ctl = () => h;
    for (const f of files(path.join(GAME, 'missions'))) {
      const d = JSON.parse(fs.readFileSync(f, 'utf8')), id = path.basename(f, '.json'); if ((only && !only.some((o) => id.startsWith(o))) || !d.stages) continue; const kept = [];
      for (const st of d.stages) {
        const on = (st.on_enter || []).filter((a) => /^spawn_(npc|prop)$/.test(a.do) && a.location && spot.has(a.location) && w.tileAt(spot.get(a.location).x, spot.get(a.location).y)); for (const a of on) { const i = kept.findIndex((k) => k.id === a.id); if (i >= 0) kept.splice(i, 1); kept.push(a); }
        for (const x of (st.on_enter || []).filter((a) => a.do === 'despawn')) { const i = kept.findIndex((k) => k.id === x.id && !on.includes(k)); if (i >= 0) kept.splice(i, 1); }
        for (const o of st.objectives || []) {
          const P = o.params || {}, own = kept.find((a) => a.id === o.target && a.do === 'spawn_prop'); if (o.type !== 'collect' || !own || P.drift || P.spot_by || P.trail_to || P.herd_from) continue; const at = spot.get(own.location), by = kept.filter((a) => { const k = spot.get(a.location); return Math.hypot(k.x - at.x, k.y - at.y) < 0.03; });
          for (let k = 0; k < Number(process.env.TURNS || 12); k++) {
            g.npcs.clear(); g.props.clear(); g.slots.clear(); g.settled.clear(); g.root.clear(); cleanup.length = 0; s.pickups = []; s.loads.reset(); s.ways.shun = [];
            const T0 = g.kmToF0(at), a0 = k * 1.9, far = V(T0.x + Math.sin(a0) * 60, 0, T0.z + Math.cos(a0) * 60); far.y = w.heightAt(g.sceneOf(far), false) ?? T0.y; state.pos.copy(g.sceneOf(far)); solid.step(0.05);
            for (const a of by) if (a.do === 'spawn_npc') { if (/horse|cow|dog|mule|deer|bull|goat|elephant|buffalo/.test(a.model || '')) continue; const pos = g.slotFor({ location: a.location, model: a.model }), n = { id: `n${g.nextId++}`, npcId: a.npc, localId: a.id, pos, home: pos.clone(), obj: new T.Group() }; g.npcs.set(n.id, n); cleanup.push({ kind: 'npc', entityId: n.id, npcId: a.npc, localId: a.id }); g.settled.put(n, 'npc'); } else cleanup.push({ kind: 'prop', entityId: g.spawnProp(a.model || a.prop || 'jar', g.location(a.location), { localId: a.id }), localId: a.id, model: a.model });
            const C = [...g.props.values()].filter((p) => p.car && p.look); if (!C.length) break; round.stages.add(`${id}/${o.id}`); s.setupCollect(o); const laid = s.pickups.map((p) => [+(p.pos.x - T0.x).toFixed(1), +(p.pos.z - T0.z).toFixed(1)]);
            for (let q = 0; q < 3; q++) g.settled.update(0.1);
            const from = g.free(T0.clone().add(V(Math.sin(a0) * 9, 0, Math.cos(a0) * 9)), 8, 0.6); state.pos.copy(g.sceneOf(g.onGround(from))); const feet = new M.Feet({ g, opts: { step: 0.1 }, simT: 0 }); feet.refuse = () => {}; let t = 0; const me = () => g.heroF0(), dist = (p) => Math.hypot(p.pos.x - me().x, p.pos.z - me().z);
            for (; t < 90 && s.pickups.some((p) => !p.taken); t += 0.1) { const p = s.pickups.find((x) => !x.taken); if (dist(p) > 0.35) feet.go(p.pos, 3.6, 0.1, 0.3); frame++; solid.step(0.05); for (const q of s.pickups) if (dist(q) < 1.3) q.taken = true; }
            round.tries++; if (s.pickups.some((p) => !p.taken)) round.stuck.push([`${id}/${o.id}`, 'yaw ' + C.map((c) => c.look.rotation.y.toFixed(2)).join('/'), 'left ' + JSON.stringify(s.pickups.map((p, i) => (p.taken ? null : laid[i])).filter(Boolean)), `he ${(me().x - T0.x).toFixed(1)} ${(me().z - T0.z).toFixed(1)}`].join(' '));
          }
        }
      }
    }
    // and to a piece as near to the wheel as settled.js lets it lie, on the side away from him (a play: chapter 2, the second linchpin, chariot at 5.07)
    for (let k = 0; k < 16; k++) {
      g.npcs.clear(); g.props.clear(); g.slots.clear(); g.settled.clear(); g.root.clear(); cleanup.length = 0; s.pickups = []; s.loads.reset(); s.ways.shun = []; const at = spot.get('loc_royal_stables'); if (!at) break; const T0 = g.kmToF0(at);
      g.spawnProp('chariot', g.location('loc_royal_stables'), { localId: 'c' }); const c = [...g.props.values()][0], y = c.look.rotation.y = 5.07 + k * Math.PI / 8, sd = k % 2 ? 1 : -1, by = (a, b) => g.onGround(V(c.pos.x + a * Math.sin(y) + b * Math.cos(y), 0, c.pos.z + a * Math.cos(y) - b * Math.sin(y))), pin = { pos: by((k % 4) * 0.5, sd * 0.98) };
      if (!g.settled.open(pin.pos, 0.6)) continue; state.pos.copy(g.sceneOf(by(0.3, -sd * 3))); const feet = new M.Feet({ g, opts: { step: 0.1 }, simT: 0 }); feet.refuse = () => {}; let t = 0; const d = () => Math.hypot(pin.pos.x - g.heroF0().x, pin.pos.z - g.heroF0().z);
      for (; t < 60 && d() >= 1.3; t += 0.1) { feet.go(pin.pos, 3.6, 0.1, 0.3); frame++; solid.step(0.05); } round.tight = (round.tight || 0) + 1; if (d() >= 1.3) round.stuck.push(`close by the wheel, yaw ${y.toFixed(2)}, side ${sd}: ${d().toFixed(1)} m short`);
    }
    round.stages = [...round.stages];
  }
  return { bad, off, count, sets, round, towns: [...after.keys()] };
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
// (as it was: the page's own list of places, written when the town was built.  In chapter 4 the hero, the baskets and the ditch of the
// house of lac were 160 m from the ground that is cleared for them)
const OLD = [['game/systems.js', 'if (!manifest || !manifest.pois || !regions) return;', 'if (manifest) return;']];
const only = process.env.PUT_ONLY ? process.env.PUT_ONLY.split(',') : null, r = await look(process.env.PUT_OLD ? OLD : null, only);
if (!r) console.log("skipped: the town's real tiles are not at hand");
else {
  const bad = r.bad.filter((b) => !MEANT[b[0]]); for (const b of bad) console.log('  ', b.join(' '));
  say('a man can come to every person, thing and piece the missions put down in the built town, put down before or after its houses are gone', !bad.length && (only ? r.count.people + r.count.things + r.count.pieces > 0 : r.count.people > 400 && r.count.pieces > 100), { ...r.count, sets: r.sets.length, out_of_reach: bad.length });
  if (r.round.tries) say("the test's own player comes to every piece by a chariot or a cart, round it, however it stands", !r.round.stuck.length && (only || r.round.stages.length > 6), { stages: r.round.stages.length, tries: r.round.tries, close_by_the_wheel: r.round.tight, stuck: r.round.stuck.length, which: r.round.stuck.slice(0, 12) });
  say('every place on these tiles is where the map data say, though the list of the page is older', !r.off.length, r.off);
  if (process.env.PROVE !== '0') { const a = await look(null, ['ch04_deed_the_tunnel'], true), c = await look(OLD, ['ch04'], true); say('a place moved since the town was built: found where it is now, and not without the repair', !a.off.length && c.off.length > 0, { now: a.off, before: c.off, out_of_reach_before: c.bad.map((b) => b.join(' ')).slice(0, 12) }); }
  if (process.env.PROVE !== '0') { const c = await look([['game/settled.js', '    if (!this.list.size) return; const g', '    return; const g'], ['game/settled.js', '  aside(unseen = false) {', '  aside(unseen = false) { return false;'], ['game/settled.js', '  piece(p) { ', '  piece(p) { return p; '], ['game/systems.js', "const on = P(d, 'on') &&", 'const on = false &&']], ['ch02', 'ch04', 'ch11']); say('without the second look and the look at each piece the check fails', c.bad.some((b) => b[1] !== 'error'), c.bad.map((b) => b.slice(0, 3).join(' '))); }
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
