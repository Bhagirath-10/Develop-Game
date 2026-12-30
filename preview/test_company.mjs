// "The crowd", "five guards", "the widows" are more than one man (src/game/company.js).  Without a browser:
//   1. over every mission: each person put down for a whole group (a model named _x20, _crowd, _group) either stands there and
//      gets company, or has a reason: he has to steal past him, he fights (the fights bring their own men), he rides, he walks or is led in that stage;
//   2. as many as the name says, with a limit for the phone: never more than MOST still people at a time, each group one draw;
//   3. they stand beside and behind him, on free ground, on nobody's feet and not where the hero stands; one group for three
//      bodies of the same name side by side; gone when he fights, when the mission ends, when the hero is far;
//   4. in a scene who stands at the lens or before the face of him who speaks is left out, and comes back after it;
//   5. they are solid: the hero walks round them.
//   node test_company.mjs        LIST=1: every group and what it gets
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'), out = path.join(HERE, 'out', `company_${process.pid}.mjs`);
const any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : any), set: () => true, apply: () => any, construct: () => any });
globalThis.window ??= globalThis; globalThis.self ??= globalThis; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.document ??= { hidden: false, body: any, head: any, documentElement: { lang: 'en' }, createElement: () => ({ getContext: () => any, style: {} }), createElementNS: () => any, getElementById: () => null, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };
fs.mkdirSync(path.dirname(out), { recursive: true });
await build({ stdin: { contents: "export * from './src/game/company.js'; export { roleOf } from './src/game/acting_rules.js'; export { ACTS } from './src/game/acting_acts.js'; export { listBodies } from './src/game/solid_bodies.js'; export * as THREE from 'three';", resolveDir: HERE }, bundle: true, format: 'esm', outfile: out, logLevel: 'error', loader: { '.txt': 'text', '.glsl': 'text' } });
let M; try { M = await import(out); } finally { fs.rmSync(out, { force: true }); }
const { Companies, stands, howMany, actOf, places, MOST, roleOf, ACTS, listBodies, THREE } = M;
let failed = 0; const say = (what, ok, d = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${typeof d === 'string' ? d : JSON.stringify(d)}`); };

// 1. ------------------------------------------------ every group
const walk = (o, f) => { if (Array.isArray(o)) for (const x of o) walk(x, f); else if (o && typeof o === 'object') { f(o); for (const k in o) walk(o[k], f); } };
let all = 0, given = 0; const why = {}, missions = new Set(), none = [], noAct = [];
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) { const m = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); for (const s of m.stages || []) walk(s, (a) => {
  if (a.do !== 'spawn_npc' || howMany(a.model) < 2) return; const role = roleOf(a.model, a.id, a.npc); if (role.animal) return; all++;
  const n = { localId: a.id, npcId: a.npc, model: a.model, task: a.task, role }, ok = stands(m, s, n); if (ok) { given++; missions.add(m.id); if (!ACTS[actOf(n, 'idle', 0)[0]]) noAct.push(a.model); }
  let r = ''; if (!ok) {
    const hit = (o, t) => o.type && t.includes(o.type) && (o.target === a.id || o.target === a.npc); let fights = a.task === 'fight_player', goes = false, steals = false; walk(m, (o) => { if (hit(o, ['defeat']) || (o.do === 'set_npc_task' && o.id === a.id && o.task === 'fight_player')) fights = true; }); walk(s, (o) => { if (/^(reach_unseen)$/.test(o.type || '')) steals = true; if (hit(o, ['escort', 'follow', 'hit_targets', 'defend']) || (o.do === 'set_npc_task' && o.id === a.id)) goes = true; });
    r = role.mount ? 'rides' : role.child ? 'children' : role.act === 'dead' ? 'dead' : fights ? 'fights' : goes ? 'walks, is led or is what the goal is about' : steals ? 'he has to steal past them' : ''; if (!r) none.push(`${m.id}/${s.id}/${a.id}`); why[r] = (why[r] || 0) + 1; }
  if (process.env.LIST) console.log(`   ${m.id}/${s.id}/${a.id} ${a.model}: ${ok ? 'with ' + (howMany(a.model) - 1) : r}`); }); }
say('every group stands there as a group, or has its reason', !none.length, none.length ? none : { groups: all, 'get company': given, missions: missions.size, ...why });
say('at least 95 groups get company', given >= 95, { given }); say('what they do is an act the game has', !noAct.length, noAct);
say('as many as the name says', howMany('guards_x2') === 2 && howMany('villagers_x6') === 6 && howMany('kuru_host_x60') === 12 && howMany('festive_crowd') === 9 && howMany('maid_group') === 4 && howMany('soldier') === 1);

// 2 and 3. ------------------------------------------ in a small world
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), made = [];
const fill = async (g, group, seats) => { made.push(seats); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(seats.flatMap((s) => [s.x, s.y, s.z, s.x, s.y + 1, s.z, s.x + 0.1, s.y, s.z]), 3)); geo.setIndex(seats.flatMap((_, i) => [i * 3, i * 3 + 1, i * 3 + 2])); const m = new THREE.Mesh(geo); m.userData.who = seats.map((_, i) => [i, i * 3, i * 3 + 3]); group.add(m); return seats.length; };
const npcs = new Map(), stage = { id: 's', on_enter: [] }, def = { id: 'm', stages: [stage] }, hero = V(0, 0, 6), cam = new THREE.PerspectiveCamera(60, 2, 0.1, 200); cam.position.set(0, 2, 9); cam.lookAt(0, 1, 0); cam.updateMatrixWorld(true);
const g = { npcs, props: new Map(), root: new THREE.Group(), runner: { ctx: { def, stage, stageId: 's' } }, camera: cam, cine: null, heroF0: () => hero.clone(), onGround: (v) => v.setY(0), free: (v) => (v.x > 1.5 ? v.clone().add(V(-1, 0, 0)) : v), lineOfSight: () => true, sceneOf: (v) => v.clone(), acting: { crowd: (n) => { n.crowdAct = 'cheer'; return 'cheer'; }, line: null }, face: (x) => x.pos.clone().setY(1.5) };
const sys = { g, isFoe: () => false, passengerOf: () => null }; g.sys = sys; const C = sys.companies = new Companies(sys, fill), put = (id, model, x, z, more = {}) => { const n = { id, localId: id, npcId: 'npc_' + id, model, role: roleOf(model, id, 'npc_' + id), pos: V(x, 0, z), yaw: 0, obj: new THREE.Group(), loaded: true, charId: 'body', speed: 0, ...more }; npcs.set(id, n); return n; }, go = async (t = 1) => { C.update(t); await new Promise((r) => setTimeout(r, 1)); C.update(t); return C.testApi(); };
const guard = put('guards', 'guards_x5', 0, 0), lord = put('lord', 'king', 0, -1.2); let r = await go();
say('five guards are five: four stand with him', r.length === 1 && r[0].with === 4 && r[0].act === 'spear_guard', r); const S0 = made[0];
say('each on free ground, a step from the next, from the king and from the hero, none before him', S0.every((s, i) => s.x <= 1.5 && s.z < 0.6 && Math.hypot(s.x - lord.pos.x, s.z - lord.pos.z) >= 1.4 && Math.hypot(s.x - hero.x, s.z - hero.z) > 1 && Math.hypot(s.x, s.z) > 0.6 && S0.every((q, j) => i === j || Math.hypot(q.x - s.x, q.z - s.z) > 0.6)), S0.map((s) => [+s.x.toFixed(1), +s.z.toFixed(1)]));
{ const B = listBodies({ state: { pos: hero.clone(), yaw: 0 }, hero: { obj: new THREE.Group() }, world: {}, game: () => g, ctl: () => null, npcs: () => [] }).filter((b) => b.name === 'one of a crowd'); say('they are solid, and nothing pushes them', B.length === 4 && B.every((b) => b.fixed && b.shape.r > 0.2), { bodies: B.length }); }
g.cine = {}; const back = S0[0]; g.acting.line = { n: { pos: V(back.x + (back.x - 0) * 0.9, 0, back.z - (9 - back.z) * 0.6) } }; cam.position.set(0, 1.6, 9); { const t = g.acting.line.n.pos, k = 2; t.set(cam.position.x + (back.x - cam.position.x) * k, 0, cam.position.z + (back.z - cam.position.z) * k); } C.update(0.01); r = C.testApi()[0]; const drawn = C.of.get(guard).mesh.geometry.drawRange.count / 3;
say('a scene: who stands before him who speaks is left out', r.off.split(',').includes('0') && drawn === 4 - r.off.split(',').filter(Boolean).length, { off: r.off, drawn }); g.cine = null; g.acting.line = null; C.update(0.01); say('and is there again after it', C.of.get(guard).mesh.geometry.drawRange.count === 12);
put('guards_2', 'guards_x5', 3, 0); r = await go(); say('two bodies of one group side by side: one company', r.length === 1);
for (let i = 0; i < 5; i++) put('crowd_' + i, 'festive_crowd_x30', -20 + i * 16, -20 - (i % 2) * 6); r = await go(); say(`never more than ${MOST} still people at a time`, C.people <= MOST && C.people >= MOST - 2 && r.length <= 4, { people: C.people, draws: r.length });
guard.task = 'fight_player'; r = await go(); say('he fights: his still companions are gone at once', !r.some((x) => x.of === 'guards')); hero.set(0, 0, 400); r = await go(); say('the hero is far: nobody is kept', !r.length && !g.root.children.length); hero.set(0, 0, 6); npcs.clear(); const w = put('walkers', 'cowherds_x10', 0, 0); stage.on_enter.push({ do: 'set_npc_task', id: 'walkers', task: 'follow_player' }); r = await go(); say('who walks along in this stage gets none', !r.length); void w;
stage.on_enter.length = 0; g.runner.ctx.stageId = 't'; r = await go(); say('and gets it in the stage where he stands', r.length === 1 && r[0].with === 9, r); C.reset(); say('the mission ends: all are gone', !C.of.size && !g.root.children.length);
say('the page makes them, keeps them up to date and takes them away', ((s) => /this\.companies = new Companies\(this\)/.test(s) && /this\.companies\.update\(dt\)/.test(s) && /this\.companies\.reset\(\)/.test(s))(fs.readFileSync(path.join(HERE, 'src/game/systems.js'), 'utf8')));
console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
