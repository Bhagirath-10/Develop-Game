// The people who run across the hero's way (src/game/press.js): each gets a direction whichever way he looks, also when he
// stands on the place itself (sin² + cos² is 0.9999.. for some angles: they had none, and every frame threw).  No browser:
//   node preview/test_press.mjs
import * as esbuild from 'esbuild';
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs'; import os from 'node:os';
const HERE = path.dirname(fileURLToPath(import.meta.url)), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'press')), 'p.mjs');
globalThis.window = globalThis; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null }), addEventListener() {} }; globalThis.addEventListener ??= () => {};
await esbuild.build({ stdin: { contents: "export { Press } from './src/game/press.js'; export { Post } from './src/game/mission.js'; export { FoesCome } from './src/game/foes_come.js'; export { Acting } from './src/game/acting.js'; export { clearOfTeam, fallsOff, layDown } from './src/game/arrow_bed.js'; export { ACTS } from './src/game/acting_acts.js'; export { Vector3, Group } from 'three';", resolveDir: HERE }, bundle: true, format: 'esm', platform: 'browser', outfile: out, logLevel: 'error', loader: { '.txt': 'text' } });
const { Press, Post, FoesCome, Acting, ACTS, clearOfTeam, fallsOff, layDown, Vector3, Group } = await import(out); let bad = 0, n = 0;
for (const at of [null, new Vector3(0, 0, 0), new Vector3(0.6, 0, 0), new Vector3(40, 0, 9)]) for (let i = 0; i < 3600; i++) {
  const yaw = i / 3600 * 6.2831853, g = { bus: { on() {} }, state: { yaw }, kmToF0: () => at, onGround: (p) => p }, sys = { g, moveThing() {}, ctx: { resolveLocation: () => at } }, P = Object.create(Press.prototype);
  Object.assign(P, { g, sys, on: { d: { location: at ? 'loc' : null } } }); const x = { pr: {} }; P.lane(x, new Vector3(0, 0, 0), 9); n++; if (!x.pr.dir || !(Math.abs(x.pr.dir.length() - 1) < 1e-6) || !(x.pr.left > 0)) bad++;
}
console.log(`${bad ? 'FAIL' : 'PASS'} the runners: ${n}, ${bad} without a direction`);
// Who keeps a place while people press (press) or where leaving it fails the stage (stay_in_radius_m with a flag of the stage's
// fail).  The midwife's door was lost 4 s after it began, three times of three: the men stand 13 m off, "stand in their way", and one
// step out of the 8 m was the end.  For every such goal of every mission, with the game's own Press and Post:
//   nothing is lost in the first 10 s, whatever he does: standing, or running out to meet the men
//   who does the sensible thing (stands in their way, inside his post) is never out of it, however they push, and wins
const DIR = path.join(HERE, '../game/missions'), DT = 0.05, list = [], F = (v) => new Vector3(v.x, 0, v.z);
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) { const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  for (const s of d.stages) for (const o of s.objectives || []) { const p = o.params || {}, flag = p.moved_flag || p.fail_flag, fails = (x) => x && JSON.stringify([s.fail || [], d.global_fail || []]).includes(`"${x}"`);
    const post = /^(wait|defend)$/.test(o.type) && flag && fails(flag); if (post || p.press) list.push({ at: `${d.id}/${s.id}/${o.id}`, o, post, flag, lost: p.press && fails(p.press.lost_flag) ? p.press.lost_flag : null, count: p.press && p.press.count_in ? (s.fail || []).map((x) => x.when).find((w) => w && w.counter === p.press.count_in) : null }); } }
// how: 'stands' where he begins, 'runs' to the nearest man wherever he is, 'sensible' (the game's own goal for the test player)
function play(e, how, S) {
  const from = (e.o.params.press || {}).from, set = new Map(), sum = {}, hero = new Vector3(e.r - 1, 0, 0), npcs = new Map(), g = { bus: { on() {} }, state: { yaw: 0, pos: new Vector3() }, hud: { lang: 'en', toast() {} }, kmToF0: (k) => new Vector3(k.x * 100, 0, 0), onGround: (p) => p, free: (p) => p, heroF0: () => hero.clone(), npcs, simT: 1 };
  g.spawnNpc = (q) => { npcs.set(q.entityId, { id: q.entityId, pos: new Vector3(), loaded: true }); return q.entityId; }; let t = 0; const flags = { setFlag: (k) => { if (!set.has(k)) set.set(k, t); }, addCounter: (k) => { sum[k] = (sum[k] || 0) + 1; if (e.count && k === e.count.counter && sum[k] >= e.count.value) flags.setFlag(k); } };
  const ctx = { ...flags, resolveLocation: (id) => (id === from ? { x: 1, y: 0 } : { x: 0, y: 0 }), playerPosition: () => ({ x: hero.x / 1000, y: hero.z / 1000 }), hub: { hud: g.hud } };
  const sys = { g, ctx, entities: (id) => (e.o.params.press && e.o.params.press.own && id === e.o.params.press.who ? [one] : []), isProp: () => false, moveThing: (x, p) => x.pos.copy(p), step: (x, goal, dt, v, stop) => { const to = F(goal).sub(F(x.pos)), L = to.length(); if (L > stop) x.pos.addScaledVector(to.normalize(), Math.min(L - stop, v * dt)); } };
  const one = { id: 'one', pos: new Vector3(40, 0, 0), loaded: true }; npcs.set('one', one); if (!(e.o.params.press && e.o.params.press.own)) npcs.delete('one'); const P = new Press(sys), def = { ...e.o, location: 'loc' }, post = new Post({ def, ctx }, true); P.say = () => {}; delete def.target; P.begin(def); let far = 0, held = 0;
  for (; t < S; t += DT) {
    for (const x of npcs.values()) if (x.ai) x.ai(x, hero.clone(), DT);
    const near = [...npcs.values()].sort((a, b) => a.pos.distanceTo(hero) - b.pos.distanceTo(hero))[0], go = how === 'sensible' ? P.goal(hero) : how === 'runs' && near ? near.pos : null; if (go) { const to = F(go).sub(hero), L = to.length(); if (L > 0.5) hero.addScaledVector(to.normalize(), Math.min(L, 3.6 * DT)); }
    far = Math.max(far, hero.length()); if (post.inside(DT)) held += DT;
  }
  return { set, far, held, turned: P.on ? P.on.turned || 0 : 0, got: P.on ? P.on.got : 0 };
}
const say = (what, ok, extra) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
for (const e of list) { const p = e.o.params, S = e.o.time_limit_s || p.seconds || 60; e.r = Number(p.stay_in_radius_m) || e.o.radius_m || 5; const first = (r) => Math.min(Infinity, ...[e.post && e.flag, e.lost, e.count && e.count.counter].filter(Boolean).map((k) => (r.set.has(k) ? r.set.get(k) : Infinity)));
  const A = play(e, 'stands', S), B = play(e, 'runs', S), C = play(e, 'sensible', S), early = Math.min(first(A), first(B)), sec = (x) => (x === Infinity ? 'never' : Math.round(x * 10) / 10);
  say(`${e.at}: nothing is lost in the first 10 s`, early >= 10, { stands: sec(first(A)), runs_out: sec(first(B)) });
  if (e.o.params.press && S >= 20) say(`${e.at}: they do come, again and again`, C.turned >= S / 25 && A.got > 0, { turned_back: C.turned, through_if_he_only_stands: A.got });
  say(`${e.at}: who stands in their way keeps it to the end`, first(C) === Infinity && (!e.post || (C.far <= e.r && C.held > S - 1)), { lost: sec(first(C)), farthest: Math.round(C.far * 10) / 10, turned_back: C.turned, through: C.got, post: e.post ? e.r : null, seconds: S, held: Math.round(C.held) }); }
// (and where leaving the place is the end, the end does come: 10 s and more away is away)
for (const e of list.filter((x) => x.post)) { const set = []; let at = 30; const o = { def: { ...e.o, location: 'loc' }, ctx: { setFlag: (k) => set.push(k), resolveLocation: () => ({ x: 0, y: 0 }), playerPosition: () => ({ x: at / 1000, y: 0 }), hub: {} } }, post = new Post(o, true); at = 1; post.inside(1); at = 30; for (let i = 0; i < 15; i++) post.inside(1); say(`${e.at}: 15 s away is lost`, set.includes(e.flag), {}); }
// On a horse or a car he stands in nobody's way: he is told to get down, not to stand there.
{ const say1 = (mount) => { const told = [], P = Object.create(Press.prototype), g = { c: { heroControls: { mount } } }; Object.assign(P, { g, sys: { g }, on: { c: { words: 'lamps' }, d: {} } }); P.guarded = () => new Vector3(); P.say = (k) => told.push(k); P.near(new Vector3(3, 0, 0)); return told.join(); };
  const r = [say1({ driving: true }), say1({ riding: true }), say1({}), say1(undefined)]; say('from a seat he is told to get down first', r.join() === 'down,down,lamps,lamps', r); }
// The line on the screen is the first goal's: while people press, no goal before it may call him somewhere else.
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) { const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  for (const s of d.stages) (s.objectives || []).forEach((o, i) => { const p = o.params || {}; if (!p.press) return; const need = new Set(), up = (id) => { const x = s.objectives.find((q) => q.id === id), a = x && x.params && x.params.after; for (const k of [].concat(a || [])) if (!need.has(k)) { need.add(k); up(k); } }; up(o.id);
    const calls = s.objectives.slice(0, i).filter((x) => !x.optional && !need.has(x.id) && !(x.location && x.location === (o.location || p.press.at))); say(`${d.id}/${s.id}/${o.id}: nothing before it on the screen calls him away`, !calls.length, calls.map((x) => x.id)); }); }
// The riders of the ford (chapter 12) come to the player who stands at the ford, also while the herd he guards is far behind.
{ const to = (cow, hero) => { const h = new Vector3(hero, 0, 0), g = { bus: { on() {} }, heroF0: () => h, kmToF0: () => new Vector3(0, 0, 0) }, F = new FoesCome({ g, ctx: { resolveLocation: () => ({ x: 0, y: 0 }) }, entities: () => [{ pos: new Vector3(cow, 0, 0) }] }), p = F.guarded({ target: 'npc_cow', location: 'loc_ford' }); return p && p.x; };
  const r = [to(4000, 5), to(9, 5), to(4000, 900)]; say('they come to the ford, to the herd when it is there, to nobody while he is far off', r[0] === 0 && r[1] === 9 && r[2] === null, r); }
// Who gets a chariot or a horse under him (acting.js setup, room), on a phone with room for two of each: the game's own setup, the horse without its model.
// Red with the old list, that nobody left: the first of the day were the last.
{ const NEW = () => { const npcs = new Map(), A = Object.create(Acting.prototype); let id = 0; Object.assign(A, { g: { npcs, c: {} }, caps: { chariot: 2, horse: 2 }, counts: { horses: 0, chariots: 0 }, mounted: { chariot: new Set(), horse: new Set() } });
    A.mountHorse = (n) => { A.mounted.horse.add(n.id); n.mountObj = {}; };
    const come = (mount, id0) => { const n = { id: id0 || 'n' + ++id, obj: { add() {}, remove() {} }, rig: { root: { position: { y: 0 }, scale: { setScalar() {} } }, height: 1.75 } }; npcs.set(n.id, n); A.setup(n, { mount }); return n; }, go = (n) => { n.gone = true; npcs.delete(n.id); }; return { come, go }; };
  for (const kind of ['chariot', 'horse']) { const up = (n) => !!n.mountObj;
    { const { come, go } = NEW(), r = []; for (let i = 0; i < 3; i++) { const n = come(kind); r.push(up(n)); go(n); } say(`${kind}: three one after the other, each gone before the next: all three have theirs`, r.every(Boolean), r); }
    { const { come, go } = NEW(), a = come(kind), b = come(kind), c = come(kind), r = [up(a), up(b), up(c)]; go(a); const d = come(kind); say(`${kind}: two at once both have it, the third stands on foot and holds no place: when one goes the next has his`, r[0] && r[1] && !r[2] && up(d), [...r, up(d)]); }
    { const { come, go } = NEW(), a = come(kind, 'bhishma'); go(a); const b = come(kind, 'bhishma'), c = come(kind); say(`${kind}: the same man again (a stage puts him down anew, a mission begun again) counts once`, up(b) && up(c), [up(b), up(c)]); }
    { const { come } = NEW(), a = come(kind), b = come(kind); a.mountObj = null; a.unseated = true; const c = come(kind); b.mountObj = null; b.tac = { mounted: true }; const d = come(kind); say(`${kind}: who was thrown off or got down holds no place, who fights from the saddle does`, up(c) && !up(d), [up(c), up(d)]); } } }
// Who lies has no gait (acting.js pose): the clip of quiet breathing, turned to a speaker or carried on a stretcher as well
{ const out = []; for (const id of ['lie', 'sleep', 'dead']) for (const speed of [0, 1.2]) { const play = { reset() { return { play() {} }; } }, rig = { root: new Group(), anim: { by: { idle: {} }, act: { idle: play }, w: { idle: 1 }, meta: {}, mixer: {}, override: null }, bones: {} }, n = { id: 'x', model: 'soldier_lying', rig, obj: new Group(), speed, yaw: 0, height: 1.75, role: { act: id, props: {} }, act: { id, def: ACTS[id], t: 0, base: 0, baseH: 1.75, props: {}, clip: null, head: 0, pitch: 0 } }; n.obj.add(rig.root);
    try { const A = Object.create(Acting.prototype); A.g = { sys: {} }; A.pose(n, 0.05); } catch (e) { void e; } out.push([id, speed, rig.anim.override]); }
  say('who lies has no gait, also when he is turned or carried', out.every((x) => x[2] === 'idle'), out); }
// Krishna drives Arjuna (acting.js withLord): one car for the two, he stands before him; no car: he stands where the mission put him
{ const man = (id, npcId, x) => { const n = { id, npcId, pos: new Vector3(x, 0, 0), obj: new Group(), yaw: 1, height: 1.75, act: { lift: 0, baseH: 1.75 } }; n.obj.position.copy(n.pos); return n; }, a = man('a', 'npc_arjuna', 0), k = { ...man('k', 'npc_krishna', 3), drives: 'npc_arjuna' }, A = Object.create(Acting.prototype); A.g = { npcs: new Map([['a', a], ['k', k]]), onGround: (v) => v };
  A.withLord(k); const foot = !k.rideOn && k.pos.x === 3; a.mountObj = new Group(); A.withLord(k); const on = k.rideOn === a && k.act.lift > 0.7 && Math.abs(k.pos.distanceTo(a.pos) - 0.3) < 0.01 && a.act.seatZ < 0; a.pos.x = 9; a.obj.position.x = 9; A.withLord(k); const goes = Math.abs(k.pos.distanceTo(a.pos) - 0.3) < 0.01; a.mountObj = null; A.withLord(k);
  say('Krishna stands on Arjuna\'s car, goes with it, and gets down when it is gone', foot && on && goes && !k.rideOn && !k.mountObj && k.act.lift === 0, [foot, on, goes, !k.rideOn]); }
// The tenth day: as the line "He is falling" comes Bhishma lies on the arrows where his car stood, not before; and who speaks from behind the horses steps out
{ const b = { id: 'e1', npcId: 'npc_bhishma', localId: 'bhishma', model: 'elder_warrior_chariot', pos: new Vector3(4, 0, 5), yaw: 0.7 }, npcs = new Map([['e1', b]]), g = { npcs, onGround: (v) => v, despawnNpc(id) { npcs.get(id).gone = true; npcs.delete(id); }, spawnNpc(r) { npcs.set(r.entityId, { ...r, id: r.entityId, pos: new Vector3(), obj: new Group() }); return r.entityId; }, placeNpc(n, p) { n.pos.copy(p); } };
  const at = (index, conversation = 'c_fall') => !!fallsOff(g, { conversation, index }); const early = at(0) || at(1) || at(4, 'c_day10'), now = at(2) && at(3); const m = layDown(g, b), after = at(3); say('Bhishma lies on the arrows from "He is falling" on', !early && now && !after && m.id === 'e1' && m.localId === 'bhishma' && /arrow_bed/.test(m.model) && m.pos.x === 4 && m.pos.z === 5 && m.yaw === 0.7, [early, now, after]);
  const car = { pos: new Vector3(10, 0, 10), yaw: Math.PI / 2 }, q = clearOfTeam({ pos: new Vector3(12.5, 0, 10.4) }, car), ok = q && Math.abs(q.z - 10) > 3 && q.x < 10 && !clearOfTeam({ pos: new Vector3(q.x, 0, q.z) }, car); say('who speaks from behind the horses of a car steps out beside it', ok && !clearOfTeam({ pos: new Vector3(7, 0, 10) }, car), q); }
say('there are such goals', list.length >= 2, list.map((e) => e.at));
console.log(bad ? 'FAILED' : 'PASSED'); process.exit(bad ? 1 : 0);
