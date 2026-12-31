// Whoever is to be caught gets away first.  "A looter grabbed Karna's sword. Get it back!" was over after 5 s: another looter of the same
// name, who had only stood in the way before, waited beside the player, and he was the one the goal measured.
// Every goal with chase, catch_m or must_catch of every mission, on the towns' real tiles and the big land, set up by the game's own
// onObjective (systems.js) after all the stages before it.  The player stands where the goal before it left him, on foot, in the
// saddle and on a chariot; and on foot 2 m beside the man himself.  He stands still for 5 s.
//   who is measured is the one who runs, and nobody else answers to the name
//   he is farther off than catch_m + 12 m as it begins, or gets that far in his first 5 s
//   who sprints after him on foot (6.6 m/s; a sprint costs no breath in this game, moves.js BALA.sprint), 1 s late and 10 % longer than the
//   straight way, has him with a quarter of the time left: the stage's clock, or till the runner is where he wants to go
//   and not in less than 6 s: a man with a place 60 m off ran so slowly that he was had at once (the linen of chapter 14, the rope cutter)
//   (the chases by chariot or in the saddle: test_drive_chase)
//   node test_chase_start.mjs      ONLY=ch16_...
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), ONLY = process.env.ONLY || '';
const files = fs.readdirSync(path.join(GAME, 'missions')).filter((f) => f.endsWith('.json')).sort();
const TIMED = /^(defend|survive)$/;

const M = await code(), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, BUILT);
if (!tiles) { console.log("skipped: the town's real tiles are not at hand"); process.exit(0); }
const w = worldOf(M, tiles), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')); clearGround(M, w, spec); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y }));
const fn = new M.LandFn(spec), group = new T.Group(), towns = new M.LandTowns({ world: w, group, fn, spec, phone: true }), roads = new M.LandRoads({ world: w, group, fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y) });
const land = w.land = { towns, roads, spec, fn, treeAt: (p, pad) => towns.bump(p, pad), wallAhead: (p, d, l) => towns.wallAhead(p, d, l), heightAt: (p) => { const k = w.toWorldKm(p); return fn.height(k.x, k.y); }, ready: async () => {} }; roads.buildGraph();
const spots = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0], y: q[1] }])), near = M.main.near({ world: w, land }), flat = (v) => V(v.x, 0, v.z), d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const camera = new T.PerspectiveCamera(60, 16 / 9, 0.1, 2000);
const g = Object.create(M.Game.prototype); Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), trail: [], npcs: new Map(), props: new Map(), locCache: new Map(), moved: new Map(), locs: new Map(read('world/locations.json').locations.map((l) => [l.id, l])), hub: { log() {}, clock: { hour: 10 }, missions: {} }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: w.m.tiles },
  state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt: () => null, camera }, camera, progress: { chapter: 1 }, flags: { get: () => null }, rawLocation: (id) => spots.get(id) || null }); g.ground = (v) => w.heightAt(v, false);
const s = Object.create(M.MissionWorld.prototype); let ctx = null; Object.assign(s, { g, cuts: [], dark: null, passengers: () => [], gaps: { places: {}, systems: {}, characters: {} } }); s.passengerOf = () => false; Object.defineProperty(s, 'ctx', { get: () => ctx }); g.sys = s; s.ways = new M.Ways(g); g.places = new M.ScenePlaces(g); g.places.walls = () => {};
const long = (a, b) => { const c = s.ways.whole(s.ways.km(a), s.ways.km(b), false); if (!c) return Infinity; let L = 0, q = s.ways.km(a); for (const p of c) { L += Math.hypot(p.x - q.x, p.y - q.y) * 1000; q = p; } return L; };

// where the player is when a stage begins: the place of its goals, what is guarded, the place he came from
function places(d) {
  const at = new Map(); let last = spots.get((d.trigger || {}).location || (d.giver || {}).location); const lies = new Map();
  for (const st of d.stages) {
    for (const e of st.on_enter || []) if (/^spawn_/.test(e.do) && spots.get(e.location)) { lies.set(e.id, spots.get(e.location)); lies.set('obj_' + e.id, spots.get(e.location)); if (e.npc) lies.set(e.npc, spots.get(e.location)); }
    const O = (st.objectives || []).filter((o) => !o.optional), timed = O.filter((o) => TIMED.test(o.type)), by = O.map((o) => (o.params || {}).start_at).find((x) => spots.get(x)), way = O.find((o) => !TIMED.test(o.type) && spots.get(o.location));
    let hero = spots.get(by) || timed.map((o) => spots.get(o.location) || lies.get(o.target)).find(Boolean) || last; const m = way && Number((way.params || {}).cut_to_m);
    if (way && !timed.some((o) => spots.get(o.location)) && last) { hero = spots.get(by) || last; const to = spots.get(way.location); if (m > 0 && Math.hypot(to.x - hero.x, to.y - hero.y) * 1000 > m) { const p = s.ways.before(g.kmToF0(to), g.kmToF0(hero), m); if (p) hero = s.ways.km(p); } }
    at.set(st.id, hero); last = [O.filter((o) => !TIMED.test(o.type)), O].flatMap((l) => l.map((o) => spots.get(o.location)).filter(Boolean).slice(-1))[0] || hero || last;
  }
  return at;
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
const HUB = { npcs: { position: (id) => (g.npcs.has(id) ? g.f0ToKm(g.npcs.get(id).pos) : null) }, world: { position: () => null }, log() {} };
const SEATS = { foot: null, saddle: { riding: true }, chariot: { driving: true } }, out = [], other = [];
// all the stages up to this one as the file says; back: the goal set up, and the man
function begin(d, sid, o, seat, beside, after = false) {
  g.npcs.clear(); g.def = d; g.progress = { chapter: d.chapter || 1 }; let n = 0; const cleanup = [], hero = at.get(sid); ctx = Object.create(M.MissionCtx.prototype); Object.assign(ctx, { hub: HUB, def: d, cleanup, past: [], locCache: new Map(), timers: new Map(), conversation: () => null, resolveLocation: (id) => spots.get(id) || null }); s.vehicle = seat === 'chariot' ? 'chariot' : null;
  const m = SEATS[seat] && { ...SEATS[seat], chariot: { pos: V(), yaw: 0 }, leaveChariot() { this.driving = false; s.vehicle = null; return true; }, dismount() { this.riding = false; return true; } }; g.c.heroControls = m ? { mount: m } : {}; g.state.camYaw = g.state.yaw = 0; s.faceHim = () => {}; s.makeRoom = () => {}; s.mount = () => {}; g.leavers = { seen: () => true };
  const act = (a) => {
    if (a.do === 'spawn_npc' && spots.get(a.location)) { for (const e of cleanup) if (e.npcId === a.npc && /^npc_[^x]/.test(a.npc) && !/^npc_s_/.test(a.npc) && e.localId !== a.id) e.past = true; const id = 'e' + n++; cleanup.push({ kind: 'npc', entityId: id, localId: a.id, npcId: a.npc, model: a.model }); g.npcs.set(id, { id, localId: a.id, npcId: a.npc, model: a.model, pos: g.onGround(g.kmToF0(spots.get(a.location))), obj: new T.Object3D(), task: a.task || null, yaw: 0, rig: {} }); }
    if (a.do === 'set_npc_task') for (const e of ctx.entitiesFor(a.id)) if (g.npcs.get(e.entityId)) { g.npcs.get(e.entityId).task = a.task; e.lastTaskAction = a; }
    if (a.do === 'despawn') for (const e of ctx.entitiesFor(a.id)) { g.npcs.delete(e.entityId); cleanup.splice(cleanup.indexOf(e), 1); } };
  const kmHero = hero, put = (q) => { g.state.pos.copy(g.sceneOf(g.onGround(q))); g.root.updateMatrixWorld(true); };
  for (const st of d.stages) {
    Object.defineProperty(ctx, 'stage', { value: st, configurable: true }); ctx.stageId = st.id; for (const a of st.on_enter || []) act(a);
    if (st.id === sid) break; for (const a of st.on_exit || []) act(a);
    // (who follows the player is beside him at the next goal)
    for (const x of g.npcs.values()) if (x.task === 'follow_player' && at.get(sid)) x.pos.copy(g.onGround(g.kmToF0(at.get(sid)).add(V(2, 0, 1))));
  }
  ctx.runner = { tracker: { active: [{ def: o, state: 'active' }] }, dialogue: { queue: [], current: null } }; g.runner = { state: 'stage', ctx };
  for (const e of cleanup) { const x = g.npcs.get(e.entityId); if (x && e.lastTaskAction && e.lastTaskAction.task === 'follow_player') x.pos.copy(g.onGround(g.kmToF0(kmHero).add(V(2, 0, 1)))); }
  const whom = typeof (o.params || {}).chase === 'string' && o.type !== 'defeat' ? o.params.chase : o.target, all = s.entities(whom), run = all.filter((x) => x.task === 'flee' || o.location); if (!all.length) return { none: true };
  if (o.type === 'defeat' && !all.some((x) => x.task === 'flee')) return { fights: true };
  put(beside ? (run[0] || all[0]).pos.clone().add(V(2, 0, 0)) : g.free(g.onGround(g.kmToF0(hero)), 4, 0.6)); s.onObjective({ def: o });
  const H = () => g.heroF0(), first = ctx.entitiesFor(whom)[0], x = g.npcs.get(first.entityId), start = d2(x.pos, H()); let most = start; s.headway = null; s.step = (q, to, dt, v, stop) => { const e = flat(to).sub(flat(q.pos)), L = e.length(); if (L > stop) q.pos.addScaledVector(e.divideScalar(L), Math.min(L - stop, v * dt)); }; s.lane = null;
  if (after) {
    const c = (id) => (ctx.stage.on_enter || []).filter((a) => a.do === 'start_timer' && a.timer === id).map((a) => a.seconds)[0], clock = Math.min(...(ctx.stage.fail || []).filter((f) => f.when && f.when.type === 'timer_expired').map((f) => c(f.when.timer) || Infinity), ...ctx.stage.objectives.filter((q) => q !== o && ctx.stage.complete_when === 'any' && q.done_when && q.done_when.type === 'timer_expired').map((q) => c(q.done_when.timer) || Infinity), Number(o.time_limit_s) || Infinity), p = o.params || {}, end = o.location && spots.get(o.location) && g.kmToF0(spots.get(o.location)), near = o.type === 'defeat' ? 2 : Number(p.catch_m) || 3;
    const chase = (v) => { let far = 0; for (let t = 0; t < 240; t += 0.05) {
      if (s.chase && s.chase.n === x) s.chase.run(x, 0.05, H()); else s.npcTask(x, H(), 0.05); const e = flat(x.pos).sub(flat(H())), L = e.length();
      if (v && L <= near && t > 1) return { t }; if (end && d2(x.pos, end) < (o.radius_m || 8)) return { t, gone: true }; if (v) { far = p.lose_distance_m && L > p.lose_distance_m ? far + 0.05 : 0; if (far > (p.lost_after_s || 10)) return { t, gone: true }; }
      if (v && t > 1) { const w = s.chase && s.chase.n === x ? flat(s.chase.next(H())).sub(flat(H())) : e, l = w.length(); if (l > 0.01) put(H().addScaledVector(w.divideScalar(l), Math.min(L, v * 0.05))); } } return { t: Infinity }; };
    const r = chase(after === 'stands' ? 0 : 6.6 / 1.1); delete s.step; if (s.chase && s.chase.clear) s.chase.clear(); s.chase = null; return { ...r, start, clock };
  }
  for (let t = 0; t < 5; t += 0.05) { if (s.chase && s.chase.n === x) s.chase.run(x, 0.05, H()); else s.npcTask(x, H(), 0.05); most = Math.max(most, d2(x.pos, H())); }
  const same = all.length === run.length && run.includes(x); delete s.step; if (s.chase && s.chase.clear) s.chase.clear(); s.chase = null; return { start: Math.round(start), most: Math.round(most), same, names: all.map((q) => `${q.localId}:${q.task}`) };
}
// (the stages on the way to this one: after a choice only the branch that leads here)
// (a chase that is a walk to a place cannot be won by catching him: the man at the treasury of chapter 8, his 60 s always ran out)
const CATCH = new Set(['follow', 'defeat', 'drive_chariot', 'race']);
const next = (st) => (Array.isArray(st.next) ? st.next : [st.next]).map((x) => (x && typeof x === 'object' ? x.goto : x)).filter(Boolean);
function road(d, sid) { const by = new Map(d.stages.map((x) => [x.id, x])), todo = [[d.stages[0].id]], seen = new Set(); while (todo.length) { const w = todo.shift(), last = w.at(-1); if (last === sid) return { ...d, stages: w.map((x) => by.get(x)) }; if (seen.has(last) || !by.get(last)) continue; seen.add(last); for (const x of next(by.get(last))) todo.push([...w, x]); } return d; }
let at = null;
for (const f of files) { if (ONLY && !f.startsWith(ONLY)) continue; const whole = read('missions/' + f);
  for (const st of whole.stages) for (const o of st.objectives || []) { const p = o.params || {}; if (!(p.must_catch || p.chase || p.catch || p.catch_m > 0)) continue;
    const d = road(whole, st.id); at = places(d); if (!CATCH.has(o.type)) say(`${whole.id}/${st.id}/${o.id}: the goal is done by catching him, not by a place`, false, o.type); const name = `${d.id}/${st.id}/${o.id}`, need = (Number(p.catch_m) || 3) + 12; const first = p.after && st.objectives.find((x) => x.id === p.after), there = first && (spots.get((first.params || {}).deliver_to) || spots.get(first.location)); if (there) at.set(st.id, there); if (!at.get(st.id)) { say(`${name}: where the player stands is known`, false, null); continue; }
    const r = { foot: begin(d, st.id, o, 'foot'), saddle: begin(d, st.id, o, 'saddle'), chariot: begin(d, st.id, o, 'chariot'), ...(typeof p.chase === 'string' && o.type !== 'defeat' ? {} : { beside: begin(d, st.id, o, 'foot', true) }) };          // (a column on its road is not beside him)
    if (r.foot.none) { other.push(`${name}: made by the world (${o.type}, ${o.target})`); continue; } if (r.foot.fights) { other.push(`${name}: he fights first`); continue; }
    const all = Object.entries(r); out.push(name); say(`${name}: ${all.map(([k, v]) => `${k} ${v.start} > ${v.most} m`).join(', ')}; needs ${need}`, all.every(([, v]) => v.same && v.most >= need), all.every(([, v]) => v.same) ? '' : r.foot.names);
    if (['by_chariot', 'vehicle', 'mount', 'on_horse', 'mounted', 'drive'].some((k) => p[k]) || (typeof p.chase === 'string' && o.type !== 'defeat')) continue;
    const c = begin(d, st.id, o, 'foot', false, 'runs'), away = begin(d, st.id, o, 'foot', false, 'stands'), time = Math.min(c.clock, away.gone ? away.t : Infinity), R = (n) => (Number.isFinite(n) ? n.toFixed(0) : 'no end');
    say(`${name}: a sprint has him: ${R(c.start)} m ahead, ${c.gone ? 'he got away after' : 'caught after'} ${R(c.t)} s of ${R(time)} s`, !c.gone && c.t >= 6 && c.t <= time * 0.75 && c.t < 100, ''); } }
for (const x of other) console.log('     ', x);
if (!ONLY) say('there are such goals', out.length >= 12, out.length);
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
