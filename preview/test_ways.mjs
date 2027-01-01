// The people of the missions on the big land, without a browser: the led, the escorted, companions, foes and the watch
// walk with the game's own steps (systems.js npcTask / step, game.js moveToward, ways.js) through every town and village
// that has walls and houses.  Their places are looked at against the walls of land/towns.js (lay(s).solids) ten times a
// second: nobody ever goes into one, or from a bank into deep water; those who are led arrive; a companion on the other
// side of a wall comes round it; a foe may lose the player but does not come through.
//   node preview/test_ways.mjs        WAYS_OFF=1: as it was before, straight on (it must fail)      WAYS_TOWN=<id>  WAYS_SHOW=1
import './cpu_clock.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { knownParts } from './part_names.mjs'; knownParts('WAYS_ONLY', ['races'], true);

const HERE = path.dirname(fileURLToPath(import.meta.url)), json = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/world', f)));
const el = () => ({ style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getContext: () => null, querySelectorAll: () => [], querySelector: () => null });
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.document = { createElement: el, createElementNS: el, getElementById: () => null, addEventListener() {}, removeEventListener() {}, head: el(), body: el(), querySelector: () => null, querySelectorAll: () => [] };
globalThis.location = { search: '', href: 'http://x/', hostname: 'x' }; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} }); globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'ways_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs'), src = (f) => JSON.stringify(path.join(HERE, 'src', f));
fs.writeFileSync(entry, `export * as THREE from 'three'; export { courseSpots, forSport, toTeam } from ${src('game/race_course.js')}; export { besideCars } from ${src('game/set_down.js')}; export { LandTowns } from ${src('land/towns.js')}; export { makeSpec } from ${src('land/spec.js')}; export { LandFn } from ${src('land/height.js')}; export { LandRoads } from ${src('land/roads.js')}; export { Game } from ${src('game/game.js')}; export { MissionWorld } from ${src('game/systems.js')}; export { Ways } from ${src('game/ways.js')}; export { Lanes, laneOf, cornersOf, stillAhead } from ${src('game/race_lane.js')};`);
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.glsl': 'text' } });
const { THREE, LandTowns, makeSpec, LandFn, LandRoads, Game, MissionWorld, Ways, Lanes, laneOf, cornersOf, stillAhead, besideCars, courseSpots, forSport, toTeam } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });

// ---------------------------------------------------------------- the land and a game with nothing in it but people
const BUILT = [[8, 9], [8, 10], [9, 9], [9, 10]], isBuilt = (x, y) => BUILT.some(([a, b]) => Math.floor(x) === a && Math.floor(y) === b), OFF = !!process.env.WAYS_OFF, SHOW = !!process.env.WAYS_SHOW;
const spec = makeSpec(json('regions.json'), json('locations.json')), fn = new LandFn(spec), O = { x: 8, y: 9 };
const world = { origin: O, tiles: new Map(), tileAt: () => null, m: { tiles: BUILT.map(([x, y]) => ({ x, y })) }, toWorldKm: (p) => ({ x: O.x + p.x / 1000, y: O.y - p.z / 1000 }), heightAt: (p) => fn.height(O.x + p.x / 1000, O.y - p.z / 1000) };
const group = new THREE.Group(), towns = new LandTowns({ world, group, fn, spec, phone: true }), roads = new LandRoads({ world, group, fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y) });
world.land = { towns, roads, spec, fn, treeAt: () => null }; roads.buildGraph();          // (the page makes the road graph 4 s after its start)
const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 500);
function game() {
  const g = Object.create(Game.prototype); Object.assign(g, { world, origin0: { ...O }, root: { position: new THREE.Vector3() }, npcs: new Map(), props: new Map(), trail: [], hub: { log() {} }, bus: { emit(k, e) { if (k === 'NpcArrived') g.arrived.add(e.entityId); }, on() {} }, arrived: new Set(), hud: { lang: 'en', toast() {} },
    state: { pos: new THREE.Vector3(), yaw: 0, camYaw: 0, speed: 0 }, camera, c: { camera, wallAhead: (p, d, m) => towns.wallAhead(p, d, m), treeAt: null } });
  g.onGround = (v) => { v.y = Math.max(-3, world.heightAt(v)); return v; }; g.ground = (v) => world.heightAt(v);
  g.free = (v) => v.clone(); const s = Object.create(MissionWorld.prototype); Object.assign(s, { g, gaps: {}, cuts: [], passengers: () => [], isFoe: (n) => n.task === 'fight_player', heroHp: 100, vehicle: null }); s.passengerOf = () => false; s.hurtHero = () => { g.hits = (g.hits || 0) + 1; }; g.sys = s; s.ways = new Ways(g); s.ways.on = !OFF; return g;
}
let serial = 0; const V = (x, y, z) => new THREE.Vector3(x, y, z);
const person = (g, km, o = {}) => { const n = { id: 'p' + ++serial, npcId: 'npc_t', rig: {}, loaded: true, obj: { position: V(), rotation: {} }, pos: g.onGround(g.kmToF0(km)), yaw: 0, speed: 0, ...o }; g.npcs.set(n.id, n); return n; };
const inside = (b, x, y) => { const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dy = y - b.y; return Math.abs(dx * c + dy * s) < b.hw && Math.abs(-dx * s + dy * c) < b.hd; };
const near = (k) => spec.settlements.filter((s) => !isBuilt(s.x, s.y) && Math.hypot(s.x - k.x, s.y - k.y) < s.size + 2 && Math.max(Math.abs(s.x - k.x), Math.abs(s.y - k.y)) * 1000 < towns.lay(s).R + 40);
const cells = new Map(), listed = new Set();          // (the test's own list of the walls, by 20 m: not the one of ways_land.js)
const list = (s) => { listed.add(s.id); for (const o of towns.lay(s).solids) { if (o.ring) continue; const r = o.hw + o.hd; for (let i = Math.floor((o.x - r) / 20); i <= Math.floor((o.x + r) / 20); i++) for (let j = Math.floor((o.y - r) / 20); j <= Math.floor((o.y + r) / 20); j++) { const k = s.id + i + ',' + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o); } } };
const solidAt = (k) => { for (const s of near(k)) { if (!listed.has(s.id)) list(s); const x = (k.x - s.x) * 1000, y = (k.y - s.y) * 1000, a = cells.get(s.id + Math.floor(x / 20) + ',' + Math.floor(y / 20)); if (a && a.some((o) => inside(o, x, y))) return s.id; } return null; };
// one is in a wall: he came into it (whoever was put into one may walk out)
const faults = new Map(); let looks = 0;
function look(g, n, what) { looks++; const k = g.f0ToKm(n.pos), s = solidAt(k), wet = fn.height(k.x, k.y) < 0.65 - 1.1; if (n.was === undefined) { n.was = { s: !!s, wet }; return; }
  if (s && !n.was.s) { const e = `${what}: into a wall`; if (!faults.has(e)) faults.set(e, []); faults.get(e).push([s, n.id, Math.round(k.x * 1e4) / 1e4, Math.round(k.y * 1e4) / 1e4]); } if (wet && !n.was.wet && n.dryRule) { const e = `${what}: into deep water`; if (!faults.has(e)) faults.set(e, []); faults.get(e).push([n.id, Math.round(k.x * 1e4) / 1e4, Math.round(k.y * 1e4) / 1e4]); } n.was = { s: !!s, wet }; }
const DT = 0.1; let ms = 0, plan = 0, worst = 0, worstPlan = 0, steps = 0, people = 0;
const step = (g, hero, what) => { const t0 = performance.now(); g.sys.ways.tick(DT); const t1 = performance.now(); for (const n of g.npcs.values()) g.sys.npcTask(n, hero, DT); const t = performance.now() - t1; ms += t; plan += t1 - t0; worst = Math.max(worst, t); worstPlan = Math.max(worstPlan, t1 - t0); steps++; people += g.npcs.size; for (const n of g.npcs.values()) look(g, n, what); };
const setHero = (g, k, yaw) => { g.state.pos.copy(g.onGround(g.kmToF0(k))); if (yaw !== undefined) g.state.yaw = g.state.camYaw = yaw; const b = V(-Math.sin(g.state.yaw), 0, -Math.cos(g.state.yaw)); camera.position.copy(g.state.pos).addScaledVector(b, 4).add(V(0, 2, 0)); camera.lookAt(g.state.pos.x, g.state.pos.y + 1.5, g.state.pos.z); camera.updateMatrixWorld(); };

const places = spec.settlements.filter((s) => !isBuilt(s.x, s.y) && s.kind !== 'war_camp' && towns.lay(s).solids.length && (!process.env.WAYS_TOWN || s.id === process.env.WAYS_TOWN));
const open = (s) => { towns.places.clear(); for (const q of spec.settlements) if (!isBuilt(q.x, q.y) && Math.hypot(q.x - s.x, q.y - s.y) < 2 + q.size) towns.places.set(q.id, { s: q, lay: towns.lay(q) }); };
const RACES = process.env.WAYS_ONLY === 'races';          // (only part 6, for work on it)
let failed = 0; const check = (w, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${w} ${JSON.stringify(d)}`); };
const free = (x, y) => fn.height(x, y) > 0.3 && !new Ways(game()).walls.at(x, y, 0.8);

// ---------------------------------------------------------------- 1. led to every place of the missions, from outside
if (!RACES) {
  let n = 0, came = 0; const lost = [], t0 = performance.now(), slow = [];
  for (const s of places) {
    const L = towns.lay(s), spots = spec.spots.filter(([x, y, , id]) => id && !isBuilt(x, y) && Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) * 1000 < L.R + 20); if (!spots.length) continue; open(s); const g = game(); setHero(g, { x: s.x + 3, y: s.y + 3 }, 0); const all = [];
    spots.forEach(([x, y, , id], i) => { for (let k = 0; k < 2; k++) { const a = (i * 0.9 + k * 2.6) % 6.28, r = L.R / 1000 + 0.12, me = { x: s.x + Math.sin(a) * r, y: s.y + Math.cos(a) * r }; if (!free(me.x, me.y)) continue; const p = person(g, me, { task: 'walk_to', taskArgs: { x_km: x, y_km: y, location: id } }); all.push({ p, id, d: Math.hypot(me.x - x, me.y - y) * 1000 }); } });
    const most = Math.max(...all.map((q) => q.d), 1) / 1.35 * 3 + 60; let t = 0; for (; t < most && all.some((q) => !g.arrived.has(q.p.id)); t += DT) { for (const n of g.npcs.values()) if (!g.arrived.has(n.id) && !n.task) n.task = 'walk_to'; step(g, g.heroF0(), 'led'); for (const q of all) if (g.arrived.has(q.p.id)) g.npcs.delete(q.p.id); }
    for (const q of all) { n++; if (g.arrived.has(q.p.id)) came++; else { const k = g.f0ToKm(q.p.pos), w = q.p.way || {}; lost.push([s.id, q.id, Math.round((k.x - s.x) * 1000), Math.round((k.y - s.y) * 1000), w.none ? 'no way' : w.straight ? 'straight' : 'path']); } } slow.push([s.id, Math.round(t)]);
  }
  check(`the led: ${n} people to the places in and at the towns arrive`, n > 60 && came === n, { came, lost: lost.slice(0, 12), more: Math.max(0, lost.length - 12), took_s: Math.round((performance.now() - t0) / 1000) });
}
// ---------------------------------------------------------------- 2. a companion: the player goes through the town and out again
if (!RACES) {
  let n = 0, far = 0, seenJump = 0; const bad = [];
  for (const s of places.filter((q) => q.walled || q.size > 0.12).slice(0, 14)) {
    open(s); const L = towns.lay(s), g = game(), W = g.sys.ways, R = L.R / 1000; let a = null, b = null; for (let k = 0; k < 24 && (!a || !b); k++) { const u = k * 0.785 + 0.3, p = { x: s.x + Math.sin(u) * (R + 0.02), y: s.y + Math.cos(u) * (R + 0.02) }; if (!free(p.x, p.y)) continue; if (!a) a = p; else if (Math.hypot(p.x - a.x, p.y - a.y) > R) b = p; } if (!a || !b) continue;
    const mid = W.walls.free({ x: s.x + 0.02, y: s.y + 0.03 }) || s, w1 = W.planNow(a, mid), w2 = W.planNow(mid, b); if (!w1.ok || !w2.ok) { bad.push([s.id, 'no way for the player', w1.why, w2.why]); continue; }
    const way = [...w1.path, ...w2.path.slice(1)]; setHero(g, a, 0); const c = person(g, W.walls.free({ x: a.x + 0.003, y: a.y }) || a, { task: 'follow_player' }), e = person(g, W.walls.free({ x: a.x, y: a.y + 0.004 }) || a, { escort: 'x' }); n += 2; g.state.speed = 3.6;
    let at = { ...a }, i = 1, over = 0; const was = new Map();
    for (let t = 0; i < way.length && t < 1200; t += DT) { let left = 3.6 * DT / 1000; while (i < way.length && left > 0) { const d = Math.hypot(way[i].x - at.x, way[i].y - at.y); if (d <= left) { left -= d; at = { ...way[i++] }; } else { at = { x: at.x + (way[i].x - at.x) * left / d, y: at.y + (way[i].y - at.y) * left / d }; left = 0; } } const to = way[Math.min(i, way.length - 1)];
      setHero(g, at, Math.atan2(to.x - at.x, -(to.y - at.y))); const h = g.heroF0(), l = g.trail[g.trail.length - 1]; if (!l || l.distanceTo(h) > 0.7) g.trail.push(h.clone()); if (g.trail.length > 360) g.trail.splice(0, 60);
      for (const p of g.npcs.values()) was.set(p, p.pos.clone()); step(g, h, 'companion'); for (const p of g.npcs.values()) { if (p.pos.distanceTo(was.get(p)) > 2 && (W.seen(p.pos) || W.seen(was.get(p)))) seenJump++; if (Math.hypot(p.pos.x - h.x, p.pos.z - h.z) > 30) over += DT; } }
    g.state.speed = 0; for (let t = 0; t < 40; t += DT) step(g, g.heroF0(), 'companion'); for (const p of [c, e]) { const d = Math.hypot(p.pos.x - g.heroF0().x, p.pos.z - g.heroF0().z); if (d > 6) { far++; bad.push([s.id, Math.round(d) + ' m behind', p.way && p.way.none]); } } if (over > 30) bad.push([s.id, 'over 30 m behind for s', Math.round(over)]);
  }
  check(`companions: ${n} go with the player through the towns and are by him at the end`, n >= 10 && !far && !bad.length, { bad: bad.slice(0, 8) }); check('nobody is moved before the player\'s eyes', seenJump === 0, { seenJump });
}
// ---------------------------------------------------------------- 2b. a companion 30 m off, just beside the edge of the picture (doc 21 A9)
if (!RACES) {
  // open ground with nothing within 30 m; he comes, and after 2.5 s, some 17 m off, is so many degrees beyond the edge (his own breadth on top): near to the
  // edge he runs, never more than 2 m in a step; well away from it (40 degrees) he may catch up at once
  const s = places.find((q) => q.walled), L = towns.lay(s), out = []; open(s); let h = null; for (let k = 0; k < 200 && !h; k++) { const u = k * 0.7, r = (L.R + 60 + k) / 1000, p = { x: s.x + Math.sin(u) * r, y: s.y + Math.cos(u) * r }; if ([...Array(17)].every((_, i) => free(p.x + (i ? Math.sin(i * 0.393) * 0.03 : 0), p.y + (i ? Math.cos(i * 0.393) * 0.03 : 0)))) h = p; }
  for (const side of [1, -1]) for (const off of [1, 3, 5, 40]) {
    const g = game(), W = g.sys.ways, half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect); setHero(g, h, 0); const c = person(g, { x: h.x + 0.03, y: h.y }, { task: 'follow_player' }), q = g.sceneOf(g.kmToF0({ x: h.x + 0.017, y: h.y })), at = (yaw) => { setHero(g, h, yaw); const f = camera.getWorldDirection(V()), a = Math.atan2(q.x - camera.position.x, q.z - camera.position.z) - Math.atan2(f.x, f.z); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
    const y0 = Math.atan2(q.x - g.state.pos.x, q.z - g.state.pos.z); let yaw = y0; const want = half + Math.asin(1 / 20) + off * Math.PI / 180; for (let k = 0; k < 400 && at(yaw) < want; k++) yaw += side * 0.01; g.trail.push(g.heroF0().clone());
    let most = 0, t = 0; for (; t < 15 && Math.hypot(c.pos.x - g.heroF0().x, c.pos.z - g.heroF0().z) > 5; t += DT) { const was = c.pos.clone(); step(g, g.heroF0(), 'companion'); most = Math.max(most, c.pos.distanceTo(was)); } out.push({ side, off, most: +most.toFixed(1), s: Math.round(t) });
  }
  check('a companion beside the edge of the picture runs, and is set on only well away from it', h && out.length === 8 && out.every((o) => o.s < 14 && (o.off < 9 ? o.most < 2 : o.most > 2)), out);
}
// ---------------------------------------------------------------- 3. across a wall: the companion comes round, the foe too or not at all
if (!RACES) {
  let n = 0, came = 0, foes = 0; const bad = [];
  for (const s of places.filter((q) => q.walled).slice(0, 12)) {
    open(s); const S = s.wallS * 1000; for (const [ux, uy] of [[1, 0.35], [-0.4, 1], [0.3, -1]]) {
      const k = (m) => { const q = Math.abs(ux) === 1 ? { x: s.x + ux * (S + m) / 1000, y: s.y + uy * S / 1000 } : { x: s.x + ux * S / 1000, y: s.y + uy * (S + m) / 1000 }; return q; }, g = game(), W = g.sys.ways, inn = W.walls.free(k(-9)), oo = W.walls.free(k(6)); if (!inn || !oo || !W.walls.cross(oo, inn, 0)) continue;
      setHero(g, inn, 0); const c = person(g, oo, { task: 'follow_player' }), f = person(g, { ...oo, x: oo.x + 0.0012 }, { task: 'fight_player', dryRule: true }); n++; foes++; camera.position.set(1e6, 0, 0); camera.updateMatrixWorld(); if (n % 2) W.seen = () => true;          // (every second one before the player's eyes: he walks all of it)
      const far0 = Math.hypot(oo.x - inn.x, oo.y - inn.y) * 1000; let t = 0, walked = 0; const at0 = c.pos.clone(); for (; t < 400; t += DT) { step(g, g.heroF0(), 'across a wall'); walked += c.pos.distanceTo(at0); at0.copy(c.pos); if (Math.hypot(c.pos.x - g.heroF0().x, c.pos.z - g.heroF0().z) < 3.2) { came++; if (walked < far0 * 1.2) bad.push([s.id, ux, uy, 'too short a way', Math.round(walked), Math.round(far0)]); break; } } if (t >= 400) bad.push([s.id, ux, uy, Math.round(Math.hypot(c.pos.x - g.heroF0().x, c.pos.z - g.heroF0().z)), c.way && c.way.none]);
    }
  }
  check(`across the town wall: ${n} companions come round`, n >= 4 && came === n && !bad.length, { came, foes, bad: bad.slice(0, 8) });
}
// ---------------------------------------------------------------- 4. one who runs from the player in a street; the watch at a river
if (!RACES) {
  let n = 0; for (const s of places.filter((q) => q.walled).slice(0, 8)) { open(s); const g = game(), W = g.sys.ways; for (let k = 0; k < 4; k++) { const p = W.walls.free({ x: s.x + Math.sin(k * 1.6) * 0.05, y: s.y + Math.cos(k * 1.6) * 0.05 }); if (!p) continue; g.npcs.clear(); setHero(g, { x: p.x, y: p.y + 0.004 }, 0); person(g, p, { task: 'flee' }); n++; for (let t = 0; t < 40; t += DT) { step(g, g.heroF0(), 'one who flees'); } } }
  // the watch on one bank, the player on the other; and a friend, who may swim it as the player does
  let m = 0, over = 0; for (const v of spec.rivers) for (let i = 1; i < v.pts.length - 1 && m < 24; i += 4) {
    const [qx, qy] = v.pts[i], l = Math.hypot(v.pts[i + 1][0] - qx, v.pts[i + 1][1] - qy) || 1, nx = -(v.pts[i + 1][1] - qy) / l, ny = (v.pts[i + 1][0] - qx) / l, bank = (w) => { for (let d = 0.006; d < 0.4; d += 0.004) { const p = { x: qx + nx * w * d, y: qy + ny * w * d }; if (fn.height(p.x, p.y) > 1) return p; } return null; }, a = bank(1), b = bank(-1), g = game();
    if (!a || !b || isBuilt(a.x, a.y) || isBuilt(b.x, b.y) || isBuilt(qx, qy) || !g.sys.ways.walls.river(a, b) || g.sys.ways.walls.at(a.x, a.y, 1) || g.sys.ways.walls.at(b.x, b.y, 1)) continue;
    towns.places.clear(); setHero(g, b, 0); camera.position.set(1e6, 0, 0); camera.updateMatrixWorld(); m++; person(g, a, { task: 'fight_player', dryRule: true, watch: true, ai: (n, h, dt) => { g.sys.step(n, h, dt, 4.2, 1.6); return true; } }); const c = person(g, a, { task: 'walk_to', taskArgs: { x_km: b.x, y_km: b.y } });
    const most = Math.max(420, Math.hypot(a.x - b.x, a.y - b.y) * 1000 / 1.35 * 1.8 + 60); for (let t = 0; t < most && !g.arrived.has(c.id); t += DT) step(g, g.heroF0(), 'at a river'); if (g.arrived.has(c.id)) over++; else if (SHOW) console.log('not over', v.name, a, b, c.way && [c.way.none, c.way.swim]);
  }
  check(`rivers: ${m} times the watch stands on the other bank; a friend comes over (by the ford or swimming), at worst in 1.8 times the straight walk`, m > 8 && over === m, { m, over });
  check(`${n} who flee were watched`, n > 8, { n });
}
// ---------------------------------------------------------------- 5b. a long way in pieces; a goal in a house's wall; one who is stuck is set on along his way only (headway.js)
if (!OFF && !RACES) {
  const g = game(), W = g.sys.ways, P = W.planner.plan.bind(W.planner); const run = (n, goal, secs, ok) => { for (let t = 0; t < secs; t += DT) { W.tick(DT); g.sys.step(n, goal, DT, 6, 0); if (ok()) return t; } return null; };
  // the finder answers in pieces of 15 m: he must ask on and arrive
  const s = places.find((q) => q.walled); open(s); const a = W.walls.free({ x: s.x, y: s.y }), R1 = (towns.lay(s).R + 60) / 1000, tries = Array.from({ length: 12 }, (_, i) => W.walls.free({ x: s.x + Math.sin(i * 0.5236) * R1, y: s.y + Math.cos(i * 0.5236) * R1 })).filter(Boolean).map((o) => ({ o, w: W.planNow(a, o, false) })).filter((q) => q.w.ok && !q.w.more).sort((p, q) => q.w.path.length - p.w.path.length), out = tries[0].o;
  const whole = tries[0].w; let pieces = 0; W.planner.plan = function* (f, t) { const r = yield* P(f, t, { swim: false }); if (!r.ok) return r; let m = 0, k = 1; for (; k < r.path.length - 1; k++) { m += Math.hypot(r.path[k].x - r.path[k - 1].x, r.path[k].y - r.path[k - 1].y) * 1000; if (m > 15) break; } if (k >= r.path.length - 1) return r; pieces++; return { ...r, path: r.path.slice(0, k + 1), end: r.path[k], more: true }; };
  setHero(g, { x: s.x + 5, y: s.y + 5 }, 0); const n = person(g, a, { task: 'walk_to' }), to = g.onGround(g.kmToF0(out)); const t = whole.ok ? run(n, to, 400, () => n.pos.distanceTo(to) < 1.5) : null;
  check('a long way found in pieces is walked to its end', whole.ok && pieces > 2 && t !== null, { ok: whole.ok, pieces, t, left: Math.round(n.pos.distanceTo(to)) }); W.planner.plan = P;
  // the middle of a house as goal: he stops at the house and that counts as there
  const h = towns.lay(s).solids.map((q) => ({ ...q, d: Math.hypot(q.x, q.y) })).filter((q) => !q.ring && q.hw > 2.5 && q.hd > 2.5 && q.hw < 12).sort((p, q) => p.d - q.d)[0], goal = h && [[1, 1], [1, -1]].map(([u, v]) => ({ x: s.x + u * h.x / 1000, y: s.y + v * h.y / 1000 })).find((k) => W.walls.at(k.x, k.y, 0)), G = goal && g.onGround(g.kmToF0(goal));
  const m = person(g, a, { task: 'walk_to' }), u = G ? run(m, G, 300, () => W.atEnd(m, G)) : null; check('a goal inside a house: he comes to its side and that is there', u !== null && m.pos.distanceTo(G) < 14, { house: !!h, goal, left: G && Math.round(m.pos.distanceTo(G)), way: m.way && { at: m.way.at, short: m.way.short, none: m.way.none, more: m.way.more } });
  // stuck behind the town's wall: the spot he is set on lies on his way, never across the wall
  let set = 0, over = 0; for (const f of [0, 1]) { const b = person(g, a, { task: 'follow_player' }); for (let t2 = 0; t2 < 3; t2 += DT) { W.tick(DT); W.turn(b, b.pos, to, DT); } const v = W.past(b, to, 0, () => true); if (v) { set++; let at = b.pos.clone(), okc = false; for (const q of [b.way.straight ? to : null, ...(b.way.path || [])].filter(Boolean)) { if (W.clear(at, v, 0.05)) { okc = true; break; } at = V(q.x, 0, q.z); } if (!okc) over++; } b.way.none = true; if (W.past(b, to, 0, () => true)) over++; }
  check('one who is stuck is set on along his way; without a way he stays', set === 2 && over === 0, { set, over });
  // one who comes with the player and whose way ended metres short of him, round a corner, while the player stands and waits: he
  // looks again and comes (the led bull stood 10 m off for good), and not more often than every 6 s while there is no better way
  const at = (p, q, m) => { const l = Math.hypot(q.x - p.x, q.y - p.y) * 1000; return l < m ? null : { x: p.x + (q.x - p.x) * m / l, y: p.y + (q.y - p.y) * m / l }; }, km0 = (k) => g.onGround(g.kmToF0(k)); let corner = null;
  for (const { w } of tries) for (let i = 1; i + 1 < w.path.length && !corner; i++) { const c = w.path[i], p = at(c, w.path[i - 1], 6), h2 = at(c, w.path[i + 1], 6); if (p && h2 && !W.clear(km0(p), km0(h2), 0.55) && Math.hypot(p.x - h2.x, p.y - h2.y) * 1000 > 5) corner = { p, c, h: h2 }; }
  let near2 = null, asks = [], clock = 0; const wait = (secs, short) => { const c = person(g, corner.p, { escort: 'lead' }), hero = km0(corner.h); setHero(g, corner.h, 0); let told = 0; clock = 0; asks = [];
    W.planner.plan = function* (f, t, o) { asks.push(clock); if (told++ < short) return { ok: true, more: false, loose: false, path: [f, { ...corner.p }], end: { ...corner.p } }; return yield* P(f, t, o); };
    for (; clock < secs; clock += DT) { W.tick(DT); g.sys.npcTask(c, hero, DT); } W.planner.plan = P; g.npcs.delete(c.id); return Math.round(c.pos.distanceTo(hero) * 10) / 10; };
  if (corner) { near2 = wait(30, 1); const first = asks.length; const left = wait(60, 1e9), gaps = asks.slice(1).map((t, i) => t - asks[i]);
    check('a follower whose way ended metres short of the player looks again and comes, at most every 6 s', near2 < 4 && first === 2 && left > 4 && gaps.length > 3 && Math.min(...gaps) >= 5.9, { left_m: near2, asked: first, no_better_way: { left_m: left, asked: asks.length, least_gap_s: Math.round(Math.min(...gaps) * 10) / 10 } }); } else check('a corner to wait behind is found', false, {});
}
// ---------------------------------------------------------------- 5c. a strip of deep water narrower than the 4 m the long look sees: at the ford below
// the hermitage Bhima's chariot stood before two metres of it for ten minutes, 18 m from the place (the look said straight on, every step said no).
// Into a river nobody goes this way, and the watch and the foes stay on their bank before a strip as well
if (!OFF && !RACES) {
  const d2x = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), ford = spec.spots.find((q) => q[3] === 'loc_ganga_hermitage_ford'), F = { x: ford[0], y: ford[1] }, wet = (k) => fn.height(k.x, k.y) < 0.65 - 1.1; towns.places.clear();
  const go = (g, a, F, speed, o = {}, thing = false, secs = 90) => { const n = person(g, a, { task: 'walk_to', ...o }), to = g.onGround(g.kmToF0(F)); if (thing) { g.npcs.delete(n.id); g.props.set(n.id, n); delete n.rig; n.kind = 'prop'; n.model = 'ox_cart'; } let t = 0, off = 0; for (; t < secs && n.pos.distanceTo(to) > 2; t += DT) { g.sys.ways.tick(DT); g.sys.step(n, to, DT, speed, 0); if (wet(g.f0ToKm(n.pos))) off += DT; } return { t, left: n.pos.distanceTo(to), wet: off }; };
  const near = (a, f) => { const g = game(); setHero(g, a, 1.2); g.sys.ways.seen = g.sys.ways.nearlySeen = () => true; if (f) f(g); return g; }, far = () => { const g = game(); setHero(g, { x: F.x + 3, y: F.y }, 0); return g; };
  const out = { car: [], cart: [], man: [], foe: [] }; let strips = 0;
  for (let i = -6; i <= 6; i++) { const a = { x: F.x - 0.075 + Math.abs(i) * 0.001, y: F.y - 0.025 + i * 0.004 }; if (wet(a)) continue; let w = false, l = Math.hypot(F.x - a.x, F.y - a.y) * 1000; for (let m = 0; m < l; m += 0.2) if (wet({ x: a.x + (F.x - a.x) * m / l, y: a.y + (F.y - a.y) * m / l })) w = true; if (w && !game().sys.ways.walls.river(a, F)) strips++;
    out.car.push(go(near(a), a, F, 6)); out.cart.push(go(near(a), a, F, 1.35, {}, true)); out.man.push(go(far(), a, F, 1.35)); out.foe.push(go(near(a), a, F, 1.35, { task: 'fight_player' })); }
  const most = (l) => Math.round(Math.max(...l.map((q) => q.t))), lost = (l) => l.filter((q) => q.left > 2).length;
  check('a strip of deep water the long look missed: one on a car, a cart and a man wade through it, seen or not', strips > 2 && !lost(out.car) && !lost(out.cart) && !lost(out.man) && most(out.car) < 40, { tries: out.car.length, missed_by_the_look: strips, lost: { car: lost(out.car), cart: lost(out.cart), man: lost(out.man) }, longest_s: { car: most(out.car), cart: most(out.cart), man: most(out.man) } });
  check('a foe does not go into it after the player', out.foe.every((q) => q.wet === 0), { in_water_s: out.foe.map((q) => Math.round(q.wet)) });
  // the rivers: also where the long look is made blind he stays on the bank
  const banks = []; for (const id of ['yamuna', 'ganga']) { let k = 0; for (const v of spec.rivers) { if (!String(v.id || v.name || '').toLowerCase().includes(id)) continue; for (let i = 1; i < v.pts.length - 1 && k < 4; i += 3) {
    const [qx, qy] = v.pts[i], l = Math.hypot(v.pts[i + 1][0] - qx, v.pts[i + 1][1] - qy) || 1, nx = -(v.pts[i + 1][1] - qy) / l, ny = (v.pts[i + 1][0] - qx) / l, bank = (w) => { for (let d = 0.004; d < 0.4; d += 0.002) { const p = { x: qx + nx * w * d, y: qy + ny * w * d }; if (!wet(p)) return { x: p.x + nx * w * 0.004, y: p.y + ny * w * 0.004 }; } return null; }, a = bank(1), b = bank(-1);
    if (!a || !b || wet(a) || wet(b) || Math.hypot(a.x - b.x, a.y - b.y) < 0.025 || isBuilt(a.x, a.y) || isBuilt(b.x, b.y) || isBuilt(qx, qy)) continue; k++;
    for (const [sp, thing] of [[6, false], [1.35, true]]) { const r = go(near(a, (g) => { const W = g.sys.ways.walls, r = W.river.bind(W); W.river = (p, q) => (Math.hypot(p.x - q.x, p.y - q.y) > 0.008 ? null : r(p, q)); }), a, b, sp, {}, thing, 40); banks.push([id, Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 1000), +r.wet.toFixed(1)]); } } } }
  check('nobody wades into a river this way', banks.length >= 8 && ['yamuna', 'ganga'].every((id) => banks.some((q) => q[0] === id)) && banks.every((q) => q[2] === 0), { river_width_m_and_seconds_in_it: banks });
  // the last guard: he who leads and is held by something nobody foresaw (here every step is taken back) is set on along his way after 45 s
  const held = (lead) => { const a = { x: F.x + 0.01, y: F.y + 0.06 }, b = { x: F.x + 0.01, y: F.y + 0.02 }, g = near(a); g.sys.headway = { spot: (n, goal) => g.sys.ways.past(n, goal, 0, () => true), watch: () => false, tick: 1 }; const p = person(g, a, lead ? { lead: { goal: b, speed: 1.35 } } : { task: 'walk_to' }), at = p.pos.clone(), to = g.onGround(g.kmToF0(b)); g.moveToward = () => false; g.sys.ways.clear = () => true; let t = 0; const put = g.sys.ways.put.bind(g.sys.ways); g.sys.ways.put = (n, q, s, v, dx, dz) => { if (v === 0) put(n, q, s, v, dx, dz); }; for (; t < 70 && p.pos.distanceTo(at) < 2.5; t += DT) { g.sys.ways.tick(DT); g.sys.ways.walk(p, to, DT, 1.35, 0); } return Math.round(t); };
  const waits = { leads: held(true), walks_to_his_place: held(false) }; check('one who leads, or walks to his place before the player, and gets no nearer for 45 s is set some metres on along his way', Object.values(waits).every((q) => q >= 44 && q <= 56), waits);
  // the covered carts of the women stood 98 m behind him for 15 minutes in a yard with no way out (the way he was told went through its wall):
  // they come beside him; and who keeps up with one who walks on is never set anywhere
  const s = places.find((q) => q.walled), at2 = (m) => game().sys.ways.walls.free({ x: s.x + (s.wallS * 1000 + m) / 1000, y: s.y + s.wallS * 0.35 }); open(s); const inn = at2(-9), out2 = at2(60); const follows = (walks, loose = false) => { const g = game(), W = g.sys.ways, from = walks ? { x: out2.x + 0.004, y: out2.y } : inn; setHero(g, out2, 0); g.sys.headway = { spot: (n, goal) => W.past(n, goal, 0, () => true), watch: () => false, tick: 1 }; W.seen = W.nearlySeen = (p) => !!p && d2x(p, g.heroF0()) > 14;
    const n = person(g, from, { escort: 'home' }); g.npcs.delete(n.id); g.props.set(n.id, n); delete n.rig; n.kind = 'prop'; n.model = 'ox_cart'; if (!walks) W.planner.plan = function* (f, t) { return { ok: true, more: false, loose, path: [f, t], end: t }; };
    let t = 0, x = out2.x; const jumps = () => (W.counts.led || 0) + (loose ? W.counts.rejoined : 0); for (; t < 100 && (walks || !jumps()); t += DT) { if (walks) { x += 1.3 * DT / 1000; setHero(g, { x, y: out2.y }, Math.PI / 2); } W.tick(DT); W.follow(n, g.heroF0(), DT, 4, 1.5); } return { t: Math.round(t), jumps: jumps(), from_him_m: Math.round(d2x(n.pos, g.heroF0())) }; };
  const shut = follows(false), known = follows(false, true), keeps = follows(true); check('an escorted cart with no way out is beside the player after 45 s; one that keeps up is never moved', shut.jumps === 1 && shut.t >= 44 && shut.t <= 50 && shut.from_him_m < 15 && keeps.jumps === 0 && keeps.from_him_m < 15, { shut, keeps }); check('one whose way is known to be none (drawn through the houses) is beside him within 5 s', known.jumps === 1 && known.t <= 5 && known.from_him_m < 15, known);
  // ... and always on ground to stand on: he is held on the bank and his place is straight over the water (the long look made blind)
  const over = []; for (const v of spec.rivers) for (let i = 1; i < v.pts.length - 1; i++) {
    const [qx, qy] = v.pts[i], l = Math.hypot(v.pts[i + 1][0] - qx, v.pts[i + 1][1] - qy) || 1, nx = -(v.pts[i + 1][1] - qy) / l, ny = (v.pts[i + 1][0] - qx) / l; if (!wet({ x: qx, y: qy }) || isBuilt(qx, qy)) continue;
    const edge = (w) => { for (let d = 0.001; d < 0.4; d += 0.001) { const p = { x: qx + nx * w * d, y: qy + ny * w * d }; if (!wet(p)) return { x: p.x + nx * w * 0.0005, y: p.y + ny * w * 0.0005 }; } return null; }, a = edge(1), b = edge(-1); if (!a || !b || wet(a) || wet(b) || isBuilt(a.x, a.y) || isBuilt(b.x, b.y)) continue;
    over.push({ id: v.id || v.name, a, b, mid: { x: qx, y: qy }, w: Math.hypot(a.x - b.x, a.y - b.y) * 1000 }); }
  over.sort((p, q) => p.w - q.w); const few = [...over.slice(0, 6), ...over.filter((q) => /yamuna|ganga/i.test(q.id)).filter((q, i, l) => i % Math.ceil(l.length / 6) === 0)];
  const bankHeld = (q, o) => { const g = near(q.a, (h) => { const W = h.sys.ways.walls, r = W.river.bind(W); W.river = (p, z) => (Math.hypot(p.x - z.x, p.y - z.y) > 0.008 ? null : r(p, z)); }), W = g.sys.ways; g.sys.headway = { spot: (n, goal) => W.past(n, goal, 0, () => true), watch: () => false, tick: 1 }; if (o.escort) setHero(g, o.at, 0);
    const n = person(g, q.a, o.escort ? { escort: 'home' } : { task: 'walk_to' }), to = o.escort ? g.heroF0() : g.onGround(g.kmToF0(q.b)); if (o.thing) { g.npcs.delete(n.id); g.props.set(n.id, n); delete n.rig; n.kind = 'prop'; n.model = 'ox_cart'; } g.moveToward = () => false; const put = W.put.bind(W); W.put = (m2, p, s2, v, dx, dz) => { if (v === 0) put(m2, p, s2, v, dx, dz); };
    for (let t = 0; t < 70 && !W.counts.led; t += DT) { W.tick(DT); W.walk(n, to, DT, 1.35, 0); } const k = g.f0ToKm(n.pos); return { m: Math.round(q.w), set: W.counts.led || 0, in_water: wet(k), over: Math.hypot(k.x - q.b.x, k.y - q.b.y) < Math.hypot(k.x - q.a.x, k.y - q.a.y) }; };
  const lead = few.map((q) => bankHeld(q, {})); check('one who is held on the bank of a river is set on ground to stand on, on either bank, or stays', lead.length >= 10 && lead.some((q) => q.m > 60) && lead.every((q) => !q.in_water), { tries: lead.length, widths_m: lead.map((q) => q.m), set: lead.filter((q) => q.set).length, in_water: lead.filter((q) => q.in_water).length });
  const wade = few.flatMap((q) => [bankHeld(q, { escort: true, at: q.mid }), bankHeld(q, { escort: true, at: q.mid, thing: true })]); check('one who is escorted is not set into the water beside a player who swims or is on a boat', wade.length >= 20 && wade.every((q) => !q.in_water), { tries: wade.length, set: wade.filter((q) => q.set).length, in_water: wade.filter((q) => q.in_water).length });
  // the player in a house, on a roof or in a room of the story: nobody is set in there beside him
  const house = towns.lay(s).solids.filter((q) => !q.ring && q.hw > 2.5 && q.hd > 2.5 && q.hw < 12)[0], hk = { x: s.x + house.x / 1000, y: s.y + house.y / 1000 }, W0 = game(); const where = (k, up = 0, room) => { setHero(W0, k, 0); const h = W0.heroF0().clone(); h.y += up; if (room) world.rooms = [{ id: 'room_t', x: k.x, y: k.y, size: 0, L: { solids: [], R: 8 } }]; const r = W0.sys.ways.open(h); delete world.rooms; return r; };
  const opens = { field: where(out2), house: where(hk), roof: where(out2, 3), room: where(out2, 0, true), river: where(few[few.length - 1].mid) }; check('beside a player in the open only: not in a house, on a roof, in a room of the story or on the water', opens.field && !opens.house && !opens.roof && !opens.room && !opens.river, opens);
}
// ---------------------------------------------------------------- 6. the rivals of the races on the land: the whole car, 5.5 m by 1.6 m
if (!OFF) {
  const at = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0], y: q[1] }])), dirM = path.join(HERE, '../game/missions'); let races = 0, stands = 0; const inWall = {}, inCar = {}, thru = {}; const t0 = performance.now(); let looks2 = 0;
  const box = (p, yaw, H) => { const out = []; for (let l = H ? -1 : -1.5; l <= (H ? 1.25 : 4); l += H ? 0.45 : 0.5) for (const w of H ? [-0.4, 0, 0.4] : [-0.8, 0, 0.8]) out.push([p.x + Math.sin(yaw) * l + Math.cos(yaw) * w, p.z + Math.cos(yaw) * l - Math.sin(yaw) * w]); return out; };
  const within = (q, p, yaw, H) => { const dx = q[0] - p.x, dz = q[1] - p.z; return Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw) - (H ? 0.125 : 1.25)) < (H ? 1.125 : 2.75) && Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < (H ? 0.4 : 0.8); };
  for (const f of fs.readdirSync(dirM).filter((q) => q.endsWith('.json'))) {
    const d = JSON.parse(fs.readFileSync(path.join(dirM, f)));
    for (const st of d.stages) for (const o of st.objectives) {
      if (o.type !== 'race') continue; const P = o.params || {}, end = at.get(o.location), post = at.get(P.turning_post), via = [P.checkpoints, P.relays, P.route_via].find(Array.isArray) || [], marks = [...via.map((v) => at.get(v)).filter(Boolean), ...(post ? [post] : []), end].filter(Boolean); if (!end || !marks.length) continue;
      const from = post || via.length ? end : null; if (!from || [from, ...marks].some((q) => isBuilt(q.x, q.y))) continue; races++; const H = !!(P.mount || P.mounted);          // (on horseback: a horse's length and width)
      const g = game(); for (const q of [from, ...marks]) for (const s of spec.settlements) if (!isBuilt(s.x, s.y) && Math.hypot(s.x - q.x, s.y - q.y) < 3) towns.places.set(s.id, { s, lay: towns.lay(s) }); setHero(g, from, 0.7);
      const pth = g.sys.ways.course(from, marks), r = { start: from, path: pth }; let len = 0, prev = from; for (const k of pth) { len += Math.hypot(k.km.x - prev.x, k.km.y - prev.y) * 1000; prev = k.km; } const L = new Lanes(g, (m) => g.kmToF0(MissionWorld.prototype.along.call(null, r, m)), len, cornersOf(from, pth), !!P.on_foot, H), rv = [0, 1, 2, 3, 4].map(() => ({}));
      if (P.on_foot) continue; const hero = { x: g.heroF0().x, z: g.heroF0().z, yaw: 0.7 };
      let hm = 0, hv = 0, home = null; for (let t = 0; t < len / 6.75 * 1.2; t += 0.1) { L.t = t; if (t > 2 && hm < len) { const F0 = L.at(hm), yaw = Math.atan2(F0.x, F0.z); hv = Math.min(7.5, hv + 0.3); hero.yaw = yaw; const pace = L.stops(hero, yaw, hv * 0.1); if (pace === null) hm += hv * 0.1; else hv = Math.min(hv, pace); const F1 = L.at(hm); hero.x = F1.p.x; hero.z = F1.p.z; if (hm >= len) home = t; } const others = [hero];          // (the player stands across the road for 2 s, then drives down its middle, held behind a rival as mount.js holds him)
         for (const [i, v] of rv.entries()) { const q = L.drive(v, Math.min(len, t * 6.75 / (1 + 0.04 * i)), laneOf(i), hero, 0.1); v.at = { x: q.pos.x, z: q.pos.z, yaw: q.yaw }; others.push(v.at);
        if (Math.round(t * 10) % 3) continue; stands++; const B = box(q.pos, q.yaw, H); for (const b of B) { const s = solidAt(g.f0ToKm(V(b[0], 0, b[1]))); if (s) { (inWall[d.id] = inWall[d.id] || new Set()).add(Math.round(v.m)); break; } } for (const e of others.slice(0, -1)) if (B.some((b) => within(b, e, e.yaw, H))) { if (e === hero && v.thru > 0) { thru[d.id] = (thru[d.id] || 0) + 0.3; continue; } (inCar[d.id] = inCar[d.id] || new Set()).add(`${others.indexOf(e) ? 'rival' : 'hero'} at ${Math.round(t)} s, ${Math.round(v.m)} m of ${Math.round(len)}`); } } }
      looks2 += L.looks; if (home === null) (inCar[d.id] = inCar[d.id] || new Set()).add('the player is held and never home'); console.log(`  ${d.id}: ${Math.round(len)} m, the player home after ${home && Math.round(home)} s (alone ${Math.round(len / 7.5 + 3)} s), the rivals stand at ${rv.map((v) => Math.round(v.m)).join()}`);
    }
  }
  const show = (w) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, { times: v.size, first: [...v].slice(0, 4) }]));
  check(`races: the rivals of ${races} races on the land, ${stands} stands of a whole car: never in a wall`, races > 2 && !Object.keys(inWall).length, show(inWall));
  check('races: never in the player\'s chariot or in each other\'s', !Object.keys(inCar).length, show(inCar)); check('races: a jam nose to nose with the player at the post ends within 3 s of touching', Object.values(thru).every((s) => s <= 3), thru); console.log('  walls asked', looks2, 'in', Math.round(performance.now() - t0), 'ms');
}
// the player stands before a rival, nose to nose, on an open road: across it, against him, or as at the post in his turn.  He
// backs off and comes round him, never through him (both chariots stood in each other for 1.6 s)
if (!OFF) {
  const far = {}, deep = {}, H = { b: 1.5, f: 4, w: 0.75 }, inIt = (x, z, yaw, c) => { let n = 0; for (let l = -H.b; l <= H.f; l += 0.5) for (const w of [-H.w, 0, H.w]) { const dx = x + Math.sin(yaw) * l + Math.cos(yaw) * w - c.x, dz = z + Math.cos(yaw) * l - Math.sin(yaw) * w - c.z; if (Math.abs(dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw) - 1.25) < 2.75 && Math.abs(dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)) < 0.8) n++; } return n; };
  for (const [name, corner, at, yaws] of [['on the straight', [0, 200], 60, [Math.PI, 0, Math.PI / 2, 2.6, 0.5]], ['at the post', [0, 100, 200], 97, [Math.PI, 0, Math.PI / 2, 2.6, 4]]]) for (const yaw of yaws) for (const side of [0, 2.4, 4.6]) {
    const line = (m) => corner.length > 2 && m > 100 ? { x: 0, z: 200 - m } : { x: 0, z: m }, g = { c: {}, world: {}, heroF0: () => new THREE.Vector3(0, 0, at), sceneOf: (p) => p.clone(), onGround: (p) => p };
    const L = new Lanes(g, line, 200, corner, false, false), F = L.at(at), hero = { x: F.p.x + F.sx * side, z: F.p.z + F.sz * side, yaw }, v = {}; let t = 0, bad = 0;
    for (; t < 60; t += 0.1) { L.t = t; const q = L.drive(v, Math.min(200, t * 7), 2.4, hero, 0.1); if (t > 3 && inIt(q.pos.x, q.pos.z, q.yaw, hero)) bad += 0.1; if (v.m > at + 25) break; }
    const k = `${name}, ${side} m beside the line, turned ${Math.round(yaw * 57.3)}`; if (bad > (corner.length > 2 && side && [Math.PI / 2, 4].includes(yaw) ? 0.75 : 0.05)) deep[k] = +bad.toFixed(1);          // (across the way outside of the post there is no lane left: once through him, under a second, after two tries)
    if (t > at / 7 + 3.6 + 12) far[k] = Math.round(t);
  }
  check('races: the player stands in a rival\'s way: he never drives through him', !Object.keys(deep).length, deep); check('... and he is past him in a few seconds', !Object.keys(far).length, far);
}
// the poles, the gates and the posts of every race's course keep 2 m off every team and horse that stands at the start, and off
// the lanes all round the course (the posts of the line stood on the spot he starts from, through the floor of his chariot)
if (!OFF) {
  const at = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0], y: q[1] }])), dirM = path.join(HERE, '../game/missions'), hit = [], way = [], none = [], ring = [], wet = [], lowest = {}; let races = 0, poles = 0;
  for (const f of fs.readdirSync(dirM).filter((q) => q.endsWith('.json'))) { const d = JSON.parse(fs.readFileSync(path.join(dirM, f)));
    for (const st of d.stages) for (const o of st.objectives) {
      if (o.type !== 'race') continue; const P = o.params || {}, end = at.get(o.location), post = at.get(P.turning_post), via = [P.checkpoints, P.relays, P.route_via].find(Array.isArray) || [], marks = [...via.map((v) => at.get(v)).filter(Boolean), ...(post ? [post] : []), end].filter(Boolean); if (!end) continue;
      for (const t of d.stages) for (const x of t.on_enter || []) if (x.do === 'spawn_prop' && x.location === o.location && /marker|_posts|garland/.test(x.model)) ring.push([d.id, x.id]);          // (four little posts in a ring stood among the riders' horses, ch13)
      const laps = Number(P.laps) || 1, west = { x: end.x - 0.3, y: end.y }, before = d.stages.slice(0, d.stages.indexOf(st)).flatMap((t) => t.objectives.map((q) => q.location)).filter((id) => id !== o.location && at.has(id)).at(-1), from = post || via.length ? end : fn.height(west.x, west.y) < 0.65 && before ? at.get(before) : west, g = game();          // (west of the goal is the sea, at Dwaraka: from where the mission has led him last)
      if (![from, ...marks].some((q) => isBuilt(q.x, q.y))) for (const q of [from, ...marks]) for (const s of spec.settlements) if (!isBuilt(s.x, s.y) && Math.hypot(s.x - q.x, s.y - q.y) < 3) towns.places.set(s.id, { s, lay: towns.lay(s) });
      races++; const F1 = marks[0], yaw = Math.atan2(F1.x - from.x, -(F1.y - from.y)); setHero(g, from, yaw); const route = Array.from({ length: laps }, () => marks.map((km) => ({ km }))).flat(), pth = g.sys.ways.course(from, route.map((k) => k.km)), r = { start: from, path: pth, route, perLap: marks.length };
      const car = P.on_foot ? null : { x: g.heroF0().x, z: g.heroF0().z, yaw }; if (car) g.c.heroControls = { mount: { driving: true, chariot: { pos: V(car.x, 0, car.z), yaw } } }; const S = courseSpots(g, r), all = [...S.pairs.map((q) => ['pole', q.p]), ...S.gates.flatMap((q) => [q.a, q.b]).filter(Boolean).map((p) => ['gate', p])]; poles += all.length; if (!S.gates.some((q) => q.a && q.b)) none.push(d.id);
      let len = 0, prev = from; for (const k of pth) { len += Math.hypot(k.km.x - prev.x, k.km.y - prev.y) * 1000; prev = k.km; } const L = new Lanes(g, (m) => g.kmToF0(MissionWorld.prototype.along.call(null, r, m)), len, cornersOf(from, pth), !!P.on_foot, !!(P.mount || P.mounted)), rv = [0, 1, 2, 3, 4].map(() => ({})), hero = car || { x: g.heroF0().x, z: g.heroF0().z, yaw };
      const start = [hero, ...rv.map((v, i) => { const q = L.drive(v, 0, laneOf(i), hero, 0.1); return { x: q.pos.x, z: q.pos.z, yaw: q.yaw }; })]; for (const [w, p] of all.concat(S.turns.map((q) => ['turning post', q.p]))) for (const [i, c] of start.entries()) { const m = toTeam(p, c); if (m < 2) hit.push([d.id, w, i ? 'rival ' + i : 'player', +m.toFixed(1)]); }
      const high = (p) => { const k = g.f0ToKm(V(p.x, 0, p.z)); return isBuilt(k.x, k.y) ? 99 : fn.height(k.x, k.y); }, dry = (p, what, y = 0.75) => { const h = high(p); if (h < 90) lowest[d.id] = Math.min(lowest[d.id] ?? 99, +h.toFixed(1)); if (h < y) wet.push([d.id, what, +h.toFixed(2)]); };          // (the water stands at 0.65; the built tiles are test_dry.mjs's)
      for (const c of start) for (const [l, q] of [[-1.55, 0.8], [-1.55, -0.8], [4.05, 0.8], [4.05, -0.8]]) dry({ x: c.x + Math.sin(c.yaw) * l + Math.cos(c.yaw) * q, z: c.z + Math.cos(c.yaw) * l - Math.sin(c.yaw) * q }, 'a team at the start'); for (const [w, p] of all) dry(p, w);
      if (!P.cut_to_m) for (let m = 0; m < len; m += 4) { const F = L.at(m); for (const l of [0, 2.4, 4.6]) dry({ x: F.p.x + F.sx * l, z: F.p.z + F.sz * l }, `the lane ${l} at ${m} m`, 0.65 - 0.5); }          // (through a ford: at most half a metre deep; a road of many kilometres that is cut: test_cut_roads.mjs looks at each leg of it)
      for (let m = 0; m < Math.min(len, 4000); m += 2) { const F = L.at(m); for (const l of [0, 2.4, 4.6]) { const c = { x: F.p.x + F.sx * l, z: F.p.z + F.sz * l, yaw: Math.atan2(F.x, F.z) }; for (const [w, p] of all) if (toTeam(p, c) < 0.5) way.push([d.id, w, Math.round(m), l]); } }
    } }
  check(`races: ${races} courses, ${poles} poles and posts: each 2 m and more off every team at the start`, races > 20 && poles > 400 && !hit.length, hit.slice(0, 12)); check('... none stands in a lane anywhere on the course', !way.length, way.slice(0, 12)); check('... and each has its gate at the line', !none.length, none); console.log('  the lowest ground of each course on the land, m (water 0.65)', JSON.stringify(lowest)); check('... every team, post and lane is dry (a ford at most half a metre deep)', !wet.length, [wet.length, ...wet.slice(0, 12)]); check('... and no mission puts posts of its own on the spot they start from', !ring.length, ring);
}
// only a race for sport has flags, gates and coloured cloths; a run in earnest had them too (a messenger on day 17 drove under bunting)
{ const dirM = path.join(HERE, '../game/missions'), sport = new Set(), earnest = new Set(); for (const f of fs.readdirSync(dirM).filter((q) => q.endsWith('.json'))) { const d = JSON.parse(fs.readFileSync(path.join(dirM, f))); for (const st of d.stages) for (const o of st.objectives) if (o.type === 'race') (forSport(o) ? sport : earnest).add(d.id); }
  const war = [...sport].filter((id) => /^ch1[4-8]_/.test(id)), want = ['ch02_race_for_anga', 'ch06_race_of_the_new_city', 'ch13_prep_escort_riders', 'side_act_chariot_race', 'side_act_raivataka_road_race'].filter((id) => !sport.has(id)); check(`races: ${sport.size} missions race for sport and are dressed for it, ${earnest.size} in earnest and are not; none of the war is`, !war.length && !want.length && earnest.size > 8, [war, want, [...earnest]]); }
// a race whose road is cut goes on to the marks that are still before him, not back to the ones he skipped (ch08 word from Anga)
{ const at = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0], y: q[1] }])), back = []; let cut = 0; const dirM = path.join(HERE, '../game/missions');
  for (const f of fs.readdirSync(dirM).filter((q) => q.endsWith('.json'))) for (const st of JSON.parse(fs.readFileSync(path.join(dirM, f))).stages) for (const o of st.objectives) { const P = o.params || {}; if (o.type !== 'race' || !P.cut_to_m) continue; const end = at.get(o.location), marks = [P.checkpoints, P.relays, P.route_via].find(Array.isArray) || []; if (!end || !marks.length) continue; cut++;
    const start = { x: end.x + P.cut_to_m / 1000, y: end.y }, all = marks.map((id) => ({ id, km: at.get(id) })).filter((k) => k.km); for (const k of stillAhead(start, all, end)) if (Math.hypot(k.km.x - end.x, k.km.y - end.y) > P.cut_to_m / 1000) back.push(`${f} ${k.id}`); if (stillAhead(start, [{ km: { x: end.x + P.cut_to_m / 2000, y: end.y } }], end).length !== 1) back.push('a mark before him was dropped'); }
  const systems = fs.readFileSync(path.join(HERE, 'src/game/systems.js'), 'utf8'); check(`races: ${cut} with a road that is cut: no mark lies behind the start`, cut > 0 && !back.length && /raceCut === d\.id \? stillAhead/.test(systems), back); }
{ const set = []; try { MissionWorld.prototype.updateRace.call({ race: { laps: 2, route: [{ km: { x: 0, y: 0 } }], next: 0, t: 0 }, watching: false, g: { hud: { lang: 'en', toast() {} } }, raceMark: () => set.push(1) }, 0.1); } catch { /* (no land here: only its first step counts) */ } check('races: at the start the marker is put at the first mark (the finish had taken it)', set.length === 1, set.length); }
// two who come after him, 60 m behind, out of his sight and before his eyes: they were set on one spot of the way and ran on in each other
{ const s = places.find((q) => !q.walled) || places[0], out = [], far = 0.06; open(s); let n = 0; for (const eyes of [false, true]) for (const [ux, uy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const g = game(), W = g.sys.ways, R = (towns.lay(s).R + 80) / 1000, h = W.walls.free({ x: s.x + ux * R, y: s.y + uy * R }), o = h && W.walls.free({ x: h.x + ux * far, y: h.y + uy * far }); if (!o) continue; n++;
    g.solid = { on: true }; g.free = (p) => p; g.sys.headway = { tick: 0, seen: () => eyes, watch: () => false }; g.world.heightAt = ((f) => (p, k) => f.call(g.world, p, k))(g.world.heightAt); setHero(g, h, Math.atan2(-ux, uy)); W.seen = () => eyes; const a = person(g, o, { task: 'follow_player' }), b = person(g, { x: o.x + 0.0009 * uy, y: o.y + 0.0009 * ux }, { task: 'follow_player' });
    let least = 9, t = 0; for (; t < 60; t += DT) { g.sys.headway.tick++; W.tick(DT); for (const q of g.npcs.values()) g.sys.npcTask(q, g.heroF0(), DT); least = Math.min(least, Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z)); } if (least < 0.55) out.push([eyes ? 'seen' : 'unseen', ux, uy, +least.toFixed(2)]); }
  check(`two who come after him do not run in each other: ${n} times`, n > 5 && !out.length, out); }
// a scene that puts him where the mission stood a chariot: beside it, not in the horses (ch13 the envoys' road: Bhanu's own chariot)
if (!OFF) {
  const inside = [], ground = (p) => { const q = p.clone(); q.y = 5; return q; }, near = (c, q) => { const f = [Math.sin(c.look.rotation.y), Math.cos(c.look.rotation.y)], dx = q.x - c.pos.x, dz = q.z - c.pos.z, a = dx * f[0] + dz * f[1], b = Math.abs(dx * f[1] - dz * f[0]); return a > -1.9 && a < 4.5 && b < 1.2; }; let far = 0;
  for (let k = 0; k < 24; k++) for (const [x, z] of [[0, 0], [0.6, 0], [0, 3], [-0.5, -1]]) { const c = { car: true, pos: V(0, 5, 0), look: { rotation: { y: k * Math.PI / 12 } }, obj: { visible: true } }, g = { props: new Map([['a', c]]), onGround: ground, free: (p) => p.clone(), world: {}, f0ToKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }) };
    const p = V(x, 5, z), q = besideCars(g, p), t = `turned ${k * 15}, at ${x},${z}`; if (near(c, q)) inside.push(t); far = Math.max(far, Math.hypot(q.x - p.x, q.z - p.z)); if (besideCars(g, V(3, 5, -9)).z !== -9) inside.push('moved for nothing'); }
  check('a scene puts him beside a chariot that stands there, not in it, at most 5 m off', !inside.length && far < 5, { inside, far: +far.toFixed(1) });
}
if (!RACES) check(`nobody went into a wall, a house or (foes) deep water: ${looks} looks`, faults.size === 0 && looks > 1e5, Object.fromEntries([...faults].map(([k, v]) => [k, { times: v.length, first: v.slice(0, 4) }])));
if (!OFF && !RACES) check('cheap: a step of one of them, and the planning a step', ms / people < 0.15 && plan / steps < 1.5 && worstPlan < 150, { a_person_us: Math.round(ms / people * 1000), planning_us_a_step: Math.round(plan / steps * 1000), worst_step_ms: Math.round(worst), worst_planning_ms: Math.round(worstPlan), steps });
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
