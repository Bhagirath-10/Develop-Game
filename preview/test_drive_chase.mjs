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
await build({ stdin: { contents: `export { Feet } from ${src('game/autopilot_walk.js')}; export { buildTrees } from ${src('land/build.js')}; export { LandFlora } from ${src('land/flora.js')};`, resolveDir: HERE }, outfile: path.join(tmp, 'o.mjs'), bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.txt': 'text', '.glsl': 'text' } });
const { Feet, buildTrees, LandFlora } = await import(pathToFileURL(path.join(tmp, 'o.mjs'))); fs.rmSync(tmp, { recursive: true, force: true });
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
console.log(bad ? `FAILED: ${bad} of ${n} checks` : `PASSED: ${n} checks of the chases by chariot`); process.exit(bad ? 1 : 0);
