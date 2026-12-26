// The chases by chariot (follow with params.catch_m and by_chariot), driven by the numbers without a browser: the game's own
// drive (player/mount.js), its own runner (systems.js headStart, chase_way.js), the open land with its trunks as a phone and
// as a computer has it, the people of the stage where they stand.  Who drives well has him in time; one mistake (he stands
// for 4 s, or his team looks the other way) is not the end.  Red: more than 60 % of the clock for a good drive, more than all of it for a mistake.
// And every chase that ends by distance (catch_m, chase, catch) begins with a real start: the game gives one only to a follow goal
// (systems.js headStart, firstStart).  The pearl thief of chapter 9 was a drive_chariot goal: 10 m off, caught in one second, and
// not seen here, where only follow goals with a place were looked at.
//   node test_drive_chase.mjs         ONLY=<mission>   LOG=1 every 5 s: the gap, both speeds, what held him
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
import { code, worldOf } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), src = (f) => JSON.stringify(path.join(HERE, 'src', f));
const M = await code(), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'drive_chase_'));
await build({ stdin: { contents: `export { Feet } from ${src('game/autopilot_walk.js')}; export { buildTrees } from ${src('land/build.js')}; export { LandFlora } from ${src('land/flora.js')}; export { Lanes, laneOf } from ${src('game/race_lane.js')}; export { capsule, segDist, SHAPE } from ${src('game/solid_bodies.js')};`, resolveDir: HERE }, outfile: path.join(tmp, 'o.mjs'), bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.txt': 'text', '.glsl': 'text' } });
const { Feet, buildTrees, LandFlora, Lanes, laneOf, capsule, segDist, SHAPE } = await import(pathToFileURL(path.join(tmp, 'o.mjs'))); fs.rmSync(tmp, { recursive: true, force: true });
const spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), fn = new M.LandFn(spec), spot = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0], y: q[1] }]));
let n = 0, bad = 0; const check = (ok, t) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${t}`); };
const chunks = new Map(), chunk = (X, Y, cell) => { const k = [X, Y, cell].join(); if (!chunks.has(k)) chunks.set(k, { x: X, y: Y, list: ((t) => t.list || t)(buildTrees(fn, X, Y, cell, cell > 0.012 ? 2200 : 6500)) }); return chunks.get(k); };

// one chase; who: { robot } the test's own player, else { gait, react (s), stop: [from, to] (s), turned (rad) }
function chase(d, stage, from, who, cell) {
  const A = spot.get(from), B = spot.get(d.location), O = { x: Math.floor(A.x), y: Math.floor(A.y) }, w = worldOf(M, [], O), H = (p) => fn.height(O.x + p.x / 1000, O.y - p.z / 1000), at = (k) => V((k.x - O.x) * 1000, 0, -(k.y - O.y) * 1000);
  const flora = Object.assign(Object.create(LandFlora.prototype), { world: w, chunks: new Map(), solid: new Map() }); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) flora.chunks.set(`${i},${j}`, chunk(O.x + i, O.y + j, cell));
  w.origin = O; w.heightAt = (p) => H(p); w.land = { fn, spec, flora, heightAt: H, wallAhead: () => null, treeAt: (p, pad) => flora.treeAt(p, pad), ready: async () => {} };
  const g = Object.create(M.Game.prototype), state = { pos: V(), yaw: 0, camYaw: 0, speed: 0 }; Object.assign(g, { world: w, origin0: { ...O }, root: new T.Group(), npcs: new Map(), props: new Map(), locs: new Map(), locCache: new Map(), moved: new Map(), hub: { log() {} }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {}, name: (x) => x }, manifest: { tiles: [] }, state, solid: { on: false, bodies: [] }, camera: null });
  const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, cuts: [], passengers: () => [], vehicle: 'chariot', gap() {}, dangers: { round: () => false } }); s.passengerOf = () => false; Object.defineProperty(s, 'ctx', { value: { stage, cleanup: [], resolveLocation: (x) => spot.get(x) } }); g.sys = s;
  const near = (p, r) => [...g.npcs.values()].filter((x) => !x.gone && Math.hypot(x.pos.x - p.x, x.pos.z - p.z) < r), bumpInto = (p) => near(p, 0.55).some((x) => !x.down) && 'person', treeAt = (p, pad) => flora.treeAt(p, pad);
  const h = { state, world: w, game: g, wallAhead: () => null, treeAt, bumpInto, floorAt: H, moves: { waterDepth: (p) => Math.max(0, 0.65 - H(p)), swim: false }, say() {}, sound() {}, scene: new T.Group(), weapons: { refresh() {} }, melee: { unlock() {} }, actorsNear: (p, r) => near(p, r).map((x) => ({ kind: 'mission', ref: x, id: x.id, down: !!x.down, gone: false, pos: (o = V()) => o.copy(x.pos), setPos: (q) => x.pos.copy(q) })) };
  const m = h.mount = Object.assign(Object.create(M.Mount.prototype), { h, log: [], riding: false, driving: true, gait: 0, back: 0, horse: null }); g.c = { heroControls: h, wallAhead: () => null, treeAt, bumpInto, freeSpot: (p) => p }; g.free = (p) => p; s.ways = new M.Ways(g);
  // he comes to a stand 12 m before the place of the goal before this one, on any side of it; the people of the stage stand at that place
  const a = at(A), b = at(B), side = who.side || 0, hero = a.clone().add(V(Math.sin(side) * 12, 0, Math.cos(side) * 12)); hero.y = H(hero); state.pos.copy(hero); const to = b.clone().sub(hero); state.yaw = state.camYaw = Math.atan2(to.x, to.z) + (who.turned || 0); m.chariot = { C: { g: new T.Group() }, horses: [], pos: hero.clone(), yaw: state.yaw, speed: 0, state: 'driven' };
  const man = (id, p) => { const x = { id, localId: id, pos: p.clone(), obj: new T.Group(), speed: 0, task: null, pickups: undefined, gone: false }; x.pos.y = H(x.pos); g.npcs.set(id, x); return x; };
  const runs = stage.on_enter.find((q) => q.do === 'spawn_npc' && [q.id, q.npc].includes(d.target)), x = man(runs.id, runs.location && spot.has(runs.location) ? at(spot.get(runs.location)) : a); man('one_who_stands_there', a.clone().add(V(0.5, 0, 0.5)));
  x.lead = { objectiveId: d.id, goal: B, location: d.location, speed: 6 }; if (d.params.head_start_m > 0) s.headStart(x, d); else s.firstStart(x, d); if (!x.lead.run) return { none: Math.round(Math.hypot(x.pos.x - hero.x, x.pos.z - hero.z)) };
  const F = who.robot ? new Feet({ g, opts: { honest: true, step: 0.1 }, simT: 0 }) : null, dt = F ? 0.1 : 0.05, goal = b.clone(); goal.y = H(goal); const start = Math.hypot(x.pos.x - hero.x, x.pos.z - hero.z); let t = 0, last = null, k = 0, held = 0;
  for (; t < 150; t += dt, k++) {
    if (k % 20 === 0) { flora.solid.clear(); for (const c of flora.chunks.values()) { const ox = (c.x - O.x) * 1000, oz = -(c.y - O.y) * 1000, l = c.list; for (let i = 0; i < l.length; i += 6) { const X = ox + l[i], Z = oz + l[i + 2]; if ((X - state.pos.x) ** 2 + (Z - state.pos.z) ** 2 < 3600) { const q = `${Math.floor(X / 4)},${Math.floor(Z / 4)}`; if (!flora.solid.has(q)) flora.solid.set(q, []); flora.solid.get(q).push(X, Z, [0.45, 0.5, 0.4, 0.2, 0.2, 0.3, 0.32, 0.25, 0.25][l[i + 5] | 0] * l[i + 3]); } } } }
    s.npcTask(x, state.pos, dt); x.pos.y = H(x.pos); const e = flatTo(state.pos, x.pos), gap = e.length();
    if (process.env.LOG && k % Math.round(5 / dt) === 0) { const p = x.pos.clone(), q = state.pos.clone(), v = (i, j) => (i.distanceTo(j) / 5).toFixed(1); console.log(`       ${Math.round(t)} s: gap ${gap.toFixed(0)} m, he ${last ? v(p, last[0]) : 0} m/s, the team ${last ? v(q, last[1]) : 0} m/s ${state.blocked || ''}`); last = [p, q]; }
    if (gap <= d.params.catch_m && t > 1) return { t, start, held }; if (flatTo(x.pos, goal).length() < (d.radius_m || 8)) return { t, start, held, there: true };
    if (F) { F.hunt = true; F.go(F.behind(x, d.params.catch_m * 0.5, flatTo(goal, x.pos).normalize()), 11, dt, 0.3); }
    else { const go = t >= (who.react ?? 1.5) && !(who.stop && t > who.stop[0] && t < who.stop[1]), off = Math.abs(Math.atan2(Math.sin(Math.atan2(e.x, e.z) - m.chariot.yaw), Math.cos(Math.atan2(e.x, e.z) - m.chariot.yaw))), want = !go ? 0 : off > 1 ? 1 : who.gait || 4; if (m.gait > want) m.gait = want; else if (m.gait < want && k % 9 === 0) m.gait++; m.drive(dt, { dir: go ? e.normalize() : null, mag: 1, hold: go }); }
    if (state.blocked) held++;
  }
  return { t, start, held, there: true };
}
const flatTo = (a, b) => V(b.x - a.x, 0, b.z - a.z);

for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) {
  const m = read('missions/' + f); if (process.env.ONLY && m.id !== process.env.ONLY) continue; let here = null;
  for (const st of m.stages) { for (const d of st.objectives || []) {
    const p = d.params || {}; if (d.type !== 'follow' || !(p.catch_m > 0) || !(p.by_chariot || p.vehicle) || !d.location) continue; const clock = Math.min(...(st.fail || []).filter((x) => x.when.type === 'timer_expired').map((x) => ((st.on_enter || []).find((a) => a.do === 'start_timer' && a.timer === x.when.timer) || {}).seconds || 1e9)), name = `${m.id}/${st.id}`;
    if (!here || !spot.has(here)) { check(false, `${name}: where does he stand when it begins?`); continue; }
    const run = (who) => [0.011, 0.014].flatMap((c) => [0, 1.57, 3.14, 4.71].map((side) => chase(d, st, here, { ...who, side }, c))), say = (r) => r.map((q) => (q.there ? `lost at ${q.t.toFixed(0)}` : q.t.toFixed(0))).join(' '), worst = (r) => (r.some((q) => q.there) ? Infinity : Math.max(...r.map((q) => q.t)));
    const good = run({}); if (good[0].none !== undefined) { check(false, `${name}: he does not flee from the player (${good[0].none} m off as it begins, no head_start_m)`); continue; }
    check(worst(good) <= clock * 0.6 && Math.min(...good.map((q) => q.t)) >= 15, `${name}: ${good[0].start.toFixed(0)} m ahead; who drives well has him after ${say(good)} s; the clock ${clock} s`);
    for (const [t, who] of [['one who stands still for 4 s on the way', { stop: [8, 12] }], ['one whose team looks the other way', { turned: 2.6 }], ["the test's own player", { robot: true }]]) { const r = run(who); check(worst(r) <= clock, `${name}: ${t} has him after ${say(r)} s of ${clock}`); }
    console.log(`       (one who never lets them gallop: ${say(run({ gait: 3 }))})`);
  }
  for (const d of st.objectives || []) if (d.location && !d.optional) here = d.location; }
}
{ const START = 12, odd = []; let all = 0;          // (metres past catch_m)
  for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) { const m = read('missions/' + f); for (const st of m.stages) for (const d of st.objectives || []) {
    const p = d.params || {}, reach = p.catch_m > 0 ? p.catch_m : 3; if (d.type === 'defeat' || !(p.catch_m > 0 || p.chase || p.catch)) continue; all++;          // (defeat: by hand, test_chase_end.mjs)
    const who = [d.target, p.chase, p.catch].filter((x) => typeof x === 'string'), comes = (st.on_enter || []).some((a) => /^spawn_/.test(a.do) && (who.includes(a.id) || who.includes(a.npc)));
    const start = p.lead_m > 0 ? p.lead_m : d.type === 'follow' && p.head_start_m > 0 && d.location ? p.head_start_m * (p.by_chariot ? 2.89 : 1) : d.type === 'follow' && comes ? 25 : d.type === 'go_to' && d.location ? 999 : 0;          // (go_to: done at the place, test_at_once.mjs)
    if (start < reach + START && !(p.head_start_m > 0 && start >= reach + 4)) odd.push(`${m.id}/${st.id}/${d.id}: ${Math.round(start)} m ahead, caught at ${reach} m`); } }
  check(!odd.length && all > 50, `${all} chases that end by distance: each begins with a real start ${odd.join('; ')}`); }
// In a race a rival drives beside him: he turns into him, or drives up from behind and swings across.  A step forward was held
// (race_lane.js stops), a turn was not: his pole swept into the other car, and from there on nothing held either of them (96 cm, half a second)
{ const bad = [], stuck = []; let n2 = 0, deepest = 0, met = 0;
  for (const side of [-1, 1]) for (const ahead of [-6, -3, 0, 3, 6]) for (const beside of [2.2, 2.8, 3.6]) for (const gait of [0, 1, 2, 3, 4]) for (const hard of ['stick', 'key']) { n2++;
    const state = { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, flat = () => 1, w = { origin: { x: 0, y: 0 }, heightAt: flat, tileAt: () => null, toWorldKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }) };
    const g = { c: {}, world: w, root: { position: V() }, heroF0: () => state.pos.clone(), sceneOf: (p) => p.clone(), onGround: (p) => { p.y = 1; return p; }, bus: { emit() {} }, sys: {}, npcs: new Map(), props: new Map() };
    const h = { state, world: w, game: g, wallAhead: () => null, treeAt: () => null, bumpInto: () => null, floorAt: flat, moves: { waterDepth: () => 0 }, say() {}, sound() {}, scene: new T.Group(), weapons: { refresh() {} }, melee: { unlock() {} }, actorsNear: () => [] };
    const m = h.mount = Object.assign(Object.create(M.Mount.prototype), { h, log: [], riding: false, driving: true, gait, back: 0, horse: null }), L = new Lanes(g, (u) => ({ x: 0, z: u }), 600, [0, 600], false, false), rv = {}, v0 = [0, 2, 4, 7, 9][gait]; g.sys.race = { lanes: L }; g.c.heroControls = h;
    const x = m.chariot = { C: { g: new T.Group() }, horses: [], pos: V(-500, 1, 0), yaw: 0, speed: v0, state: 'driven' }; let z = 0; for (let t = 0; t < 8; t += 0.05) { L.t = t; z = L.drive(rv, t * 6.75, 0, { x: -500, z: 0, yaw: 0 }, 0.05).pos.z; }
    x.pos.set(side * beside, 1, z + ahead); state.pos.copy(x.pos); let deep = 0, gone = 0, was = x.pos.clone();
    for (let t = 8; t < 18; t += 0.05) { const turning = t < 13; L.t = t;
      const dir = turning ? V(-side, 0, 0.15).normalize() : V(side * 0.2, 0, 1).normalize(); m.gait = gait; m.drive(0.05, hard === 'key' && turning ? { turn: side, mag: 0 } : { dir, mag: 1, hold: gait > 0 });
      const q = L.drive(rv, t * 6.75, 0, { x: x.pos.x, z: x.pos.z, yaw: x.yaw }, 0.05), A = capsule({ pos: x.pos, yaw: x.yaw, shape: SHAPE.chariot }), B = capsule({ pos: q.pos.setY(1), yaw: q.yaw, shape: SHAPE.chariot }), d = segDist(A.a, A.b, B.a, B.b, V(), V()); if (!rv.thru || rv.thru <= 0) deep = Math.max(deep, (A.r + B.r - d) * 100); if (d < A.r + B.r + 0.4) met++;
      if (t >= 13) { gone += was.distanceTo(x.pos); } was.copy(x.pos); }
    deepest = Math.max(deepest, deep); if (deep > 8) bad.push(`${side < 0 ? 'left' : 'right'} ${beside} m, ${ahead} m ahead, gait ${gait}, ${hard}: ${deep.toFixed(0)} cm`); if (gait > 1 && gone < 5) stuck.push([side, ahead, beside, gait, hard, +gone.toFixed(1)].join()); }
  check(!bad.length && met > 120, `beside a rival of a race he turns into him, ${n2} times: never in his car (deepest ${deepest.toFixed(0)} cm, ${met} looks closer than 40 cm) ${bad.length} ${bad.slice(0, 6).join('; ')}`);
  check(!stuck.length, `and he drives on after it ${stuck.length} ${stuck.slice(0, 4).join('; ')}`);
  // and he gets free: the rival stands (held up himself), he has driven up to it, and asks for one thing: away from it, straight past,
  // round behind him, or only the button for slower.  He moves or turns within 2 s, whatever it is, and is out of it
  const fast = []; let n3 = 0, longest = 0;
  for (const yaw0 of [0, 0.4, 0.8, 1.57, 2.4, 3.14, -0.4, -0.8, -1.57]) for (const [bx, bz] of [[-2, 0], [-2, -3], [2, 2], [-3.4, 1], [0, -6.2], [3.4, -1]]) for (const ask of ['away', 'round', 'straight past', 'slower']) {
    const state = { pos: V(), yaw: yaw0, camYaw: 0, speed: 0 }, flat = () => 1, w = { origin: { x: 0, y: 0 }, heightAt: flat, tileAt: () => null, toWorldKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }) };
    const g = { c: {}, world: w, root: { position: V() }, heroF0: () => state.pos.clone(), sceneOf: (p) => p.clone(), onGround: (p) => { p.y = 1; return p; }, bus: { emit() {} }, sys: {}, npcs: new Map(), props: new Map() };
    const h = { state, world: w, game: g, wallAhead: () => null, treeAt: () => null, bumpInto: () => null, floorAt: flat, moves: { waterDepth: () => 0 }, say() {}, sound() {}, scene: new T.Group(), weapons: { refresh() {} }, melee: { unlock() {} }, actorsNear: () => [] };
    const m = h.mount = Object.assign(Object.create(M.Mount.prototype), { h, log: [], riding: false, driving: true, gait: 2, back: 0, horse: null }), L = new Lanes(g, (u) => ({ x: 0, z: u }), 600, [0, 600], false, false), r0 = { x: 0, z: 0, yaw: 0, v: 0, m: 0, n: 0 }; L.cars.set({}, r0); g.sys.race = { lanes: L }; g.c.heroControls = h;
    // (up to it as near as he can)
    const x = m.chariot = { C: { g: new T.Group() }, horses: [], pos: V(bx - Math.sin(yaw0) * 7, 1, bz - Math.cos(yaw0) * 7), yaw: yaw0, speed: 3, state: 'driven' }; state.pos.copy(x.pos); if (L.over(x.pos.x, x.pos.z, Math.sin(x.yaw), Math.cos(x.yaw), r0) > 0) continue;
    for (let t = 0; t < 4; t += 0.05) { m.gait = 2; m.drive(0.05, { dir: V(Math.sin(yaw0), 0, Math.cos(yaw0)), mag: 1, hold: true }); if (x.speed < 0.05 && t > 0.5) break; } if (x.speed > 0.7) continue; n3++;
    const a = x.pos.clone().setY(0), away = ask === 'round' ? V(-Math.sin(x.yaw), 0, -Math.cos(x.yaw)) : ask === 'away' ? V(Math.sign(a.x) || 1, 0, 0) : V((Math.sign(a.x) || 1) * 0.5, 0, Math.cos(x.yaw) >= 0 ? 1 : -1).normalize(); let still = 0, most = 0, t = 0; m.gait = 0; x.speed = 0;
    for (; t < 12; t += 0.05) { const p = x.pos.clone(), y = x.yaw; if (ask === 'slower') m.drive(0.05, { slower: t < 0.04 || Math.round(t * 20) % 20 === 0, dir: null, mag: 0 }); else m.drive(0.05, { dir: away, mag: 1, hold: true });
      still = p.distanceTo(x.pos) < 0.01 && Math.abs(x.yaw - y) < 0.004 ? still + 0.05 : 0; most = Math.max(most, still); if (ask === 'slower' ? t > 2 : Math.hypot(x.pos.x - a.x, x.pos.z - a.z) > 6) break; }
    longest = Math.max(longest, most); if (most > 2 || t >= 11.9) fast.push(`${ask}, at ${a.x.toFixed(1)},${a.z.toFixed(1)} turned ${Math.round(yaw0 * 57)}: held ${most.toFixed(1)} s${t >= 11.9 ? ', not away in 12 s' : ''}`); }
  check(!fast.length && n3 > 60, `up against a rival that stands, ${n3} times: he is never held for more than 2 s (longest ${longest.toFixed(1)} s) ${fast.length} ${fast.slice(0, 6).join('; ')}`); }
// At the turning post of a race he turns round, standing across the road, while five rivals come up behind him.  Their first stood with
// its pole at his side: his turn was held by it, and after 2.5 s it drove through him and stopped in his car (142 cm, 1.6 s; in 439 of these
// 576 tries).  Now it backs off, and it waits.  Only one who has stood across the road for 12 s without a stir is driven through, once
{ const POST = 120, bad = [], slow = [], late = []; let n4 = 0, deepest = 0, longest = 0;
  for (const wide of [7, 8.5, 12]) for (const lane of [0.2, 1.4, 2.4, 3.6]) for (const before of [2, 5, 9, 14]) for (const lead of [0, 6, 14]) for (const how of ['turns', 'waits', 'waits long', 'across']) { n4++;
    const state = { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, flat = () => 1, w = { origin: { x: 0, y: 0 }, heightAt: flat, tileAt: () => null, toWorldKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }) };
    const wall = (p, d, l) => { const a = d.x > 0 ? wide - p.x : d.x < 0 ? wide + p.x : 1e9; return Math.abs(d.x) > 0.01 && a / Math.abs(d.x) < l ? V(-Math.sign(d.x), 0, 0) : null; };
    const g = { c: { wallAhead: wall }, world: w, root: { position: V() }, heroF0: () => state.pos.clone(), sceneOf: (p) => p.clone(), onGround: (p) => { p.y = 1; return p; }, bus: { emit() {} }, sys: {}, npcs: new Map(), props: new Map() };
    const h = { state, world: w, game: g, wallAhead: wall, treeAt: () => null, bumpInto: () => null, floorAt: flat, moves: { waterDepth: () => 0 }, say() {}, sound() {}, scene: new T.Group(), weapons: { refresh() {} }, melee: { unlock() {} }, actorsNear: () => [] };
    const m = h.mount = Object.assign(Object.create(M.Mount.prototype), { h, log: [], riding: false, driving: true, gait: 2, back: 0, horse: null }), L = new Lanes(g, (u) => ({ x: 0, z: u < POST ? u : 2 * POST - u }), 2 * POST, [0, POST, 2 * POST], false, false); g.sys.race = { lanes: L }; g.c.heroControls = h;
    const R = [0, 1, 2, 3, 4].map((i) => ({ i, m0: 60 - 7 * Math.floor(i / 2) - (i % 2) * 0.5 })), x = m.chariot = { C: { g: new T.Group() }, horses: [], pos: V(lane, 1, 62 + lead), yaw: 0, speed: 4, state: 'driven' }; state.pos.copy(x.pos);
    // (he drives to `before` metres before the post, turns there and goes back; or he stands across the road for a while first)
    let phase = 'to', since = 0, still = 0, most = 0, deep = 0, t = 0, home = 0; const until = { waits: 4, 'waits long': 10, across: 1e9 }[how] || 0;
    for (; t < 70; t += 0.05) { L.t = t; const p = x.pos.clone(), y = x.yaw;
      if (phase === 'to') { m.gait = 2; m.drive(0.05, { dir: V((lane - x.pos.x) * 0.2, 0, 1).normalize(), mag: 1, hold: true }); if (x.pos.z > POST - before - 1.5) { phase = 'turn'; since = t; } }
      else if (phase === 'turn' && until && Math.abs(Math.sin(x.yaw)) > 0.96) { phase = 'stands'; since = t; }
      else if (phase === 'stands') { m.gait = 0; m.drive(0.05, { dir: null, mag: 0 }); if (t - since > until) phase = 'go'; }
      else { const ax = Math.max(-0.7, Math.min(0.7, (-0.55 * wide - x.pos.x) * 0.25)), to = Math.atan2(ax, -1), off = Math.abs(Math.atan2(Math.sin(to - x.yaw), Math.cos(to - x.yaw))); m.gait = off > 0.9 ? 0 : off > 0.35 ? 1 : 2; m.drive(0.05, { dir: V(ax, 0, -1).normalize(), mag: 1, hold: m.gait > 0 });
        still = p.distanceTo(x.pos) < 0.004 && Math.abs(x.yaw - y) < 0.002 ? still + 0.05 : 0; most = Math.max(most, still); }
      for (const r of R) { const q = L.drive(r, Math.min(2 * POST, r.m0 + t * 6.75), laneOf(r.i), { x: x.pos.x, z: x.pos.z, yaw: x.yaw }, 0.05), A = capsule({ pos: x.pos, yaw: x.yaw, shape: SHAPE.chariot }), B = capsule({ pos: q.pos.setY(1), yaw: q.yaw, shape: SHAPE.chariot }); if (!(phase === 'stands' && t - since > 11.8)) deep = Math.max(deep, (A.r + B.r - segDist(A.a, A.b, B.a, B.b, V(), V())) * 100); }
      if (phase !== 'to' && x.pos.z < POST - 45) { home = t; break; } }
    const say = `road ${2 * wide} m, lane ${lane}, ${before} m before the post, ${lead} m ahead, ${how}`; deepest = Math.max(deepest, deep); longest = Math.max(longest, most);
    if (deep > 8) bad.push(`${say}: ${deep.toFixed(0)} cm`); if (how !== 'across' && (most > 2.5 || !home)) slow.push(`${say}: held ${most.toFixed(1)} s${home ? '' : ', not back in 70 s'}`); if (how !== 'across' && home && R.filter((r) => r.m > POST).length < 3) late.push(`${say}: rivals at ${R.map((r) => Math.round(r.m)).join()}`); }
  check(!bad.length, `he turns round at the post before five rivals, ${n4} times: nobody in his car (deepest ${deepest.toFixed(0)} cm) ${bad.length} ${bad.slice(0, 6).join('; ')}`);
  check(!slow.length, `his turn is never held for more than 2.5 s (longest ${longest.toFixed(1)} s) ${slow.length} ${slow.slice(0, 8).join('; ')}`);
  check(!late.length, `and the rivals drive on round the post after it ${late.length} ${late.slice(0, 8).join('; ')}`); }
console.log(bad ? `FAILED: ${bad} of ${n} checks` : `PASSED: ${n} checks of the chases by chariot`); process.exit(bad ? 1 : 0);
