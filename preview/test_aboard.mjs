// The player's chariot and the people of the story: who rides with him stands on its floor (src/game/aboard.js), and every
// stage whose goal says "Drive <name>" has him as its passenger; in a scene it stands off from those who talk (ridepath.js
// talkRoom); no hint of the fight names a button a driver does not have (tactics_words.js hintFits); what he picks up or carries over is
// counted out loud to the last piece (systems.js, loads.js).  No browser.   node preview/test_aboard.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'aboard_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs');
fs.writeFileSync(entry, `export { Tactics } from ${JSON.stringify(path.join(HERE, 'src/game/player/tactics.js'))}; export { Acting } from ${JSON.stringify(path.join(HERE, 'src/game/acting.js'))}; export { goalTip } from ${JSON.stringify(path.join(HERE, 'src/game/fail_tips.js'))}; export { Loads } from ${JSON.stringify(path.join(HERE, 'src/game/loads.js'))}; export { Aboard, PLACES, notYet } from ${JSON.stringify(path.join(HERE, 'src/game/aboard.js'))}; export { ridden, MissionWorld } from ${JSON.stringify(path.join(HERE, 'src/game/systems.js'))}; export { Mount } from ${JSON.stringify(path.join(HERE, 'src/game/player/mount.js'))}; export { Rathin, HIT } from ${JSON.stringify(path.join(HERE, 'src/game/rathin.js'))}; export { talkRoom } from ${JSON.stringify(path.join(HERE, 'src/game/player/ridepath.js'))}; export { hintFits, TW } from ${JSON.stringify(path.join(HERE, 'src/game/player/tactics_words.js'))}; export { CHARIOT } from ${JSON.stringify(path.join(HERE, 'src/game/player/mount.js'))}; export * as THREE from 'three';`);
globalThis.self = globalThis;
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], loader: { '.glsl': 'text' } });
const { Aboard, PLACES, notYet, CHARIOT, THREE, talkRoom, hintFits, TW, ridden, Mount, MissionWorld, Loads, Rathin , Tactics, goalTip, Acting } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let n = 0, bad = 0;
const ok = (yes, text) => { n++; if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${text}`); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function world() {
  const car = { pos: V(100, 5, 50), yaw: 0.7 }, mount = { driving: true, chariot: car }, list = new Set();
  const g = { root: { position: V(10, 0, 20) }, c: { heroControls: { mount } }, cine: null, onGround: (p) => { p.y = 5; return p; }, ground: () => 5, free: (p) => p };
  const sys = { g, vehicle: 'obj_karna_chariot', ox: null, passengerOf: (x) => list.has(x), moveThing: (x, p) => { x.pos.copy(p); x.obj.position.copy(p); } };
  const man = (side) => { const m = { id: 'm' + side, rig: {}, task: null, pos: V(90 + side, 5, 32), obj: new THREE.Group(), yaw: 0, speed: 3 }; list.add(m); return m; };
  const A = new Aboard(sys), run = (s) => { for (let t = 0; t < s; t += 0.05) A.update(0.05); };
  return { car, mount, g, sys, list, man, A, run, local: (m) => { const d = m.pos.clone().add(g.root.position).sub(car.pos), s = Math.sin(car.yaw), c = Math.cos(car.yaw); return { x: d.x * c - d.z * s, y: d.y, z: d.x * s + d.z * c }; } };
}
const onFloor = (p) => Math.abs(p.x) < 0.575 && Math.abs(p.z) < 0.475 && Math.abs(p.y - CHARIOT.deck) < 0.1;

// a person of the story who only walks with him rides too while the goal has him drive (Dyuman ran behind the wheels for 1.4 km)
{
  const make = () => { const w = world(), all = new Set(), T = { active: [] }; const goal = (...L) => { T.active = L.map((d) => ({ state: 'active', def: { params: {}, ...d } })); };
    w.sys.ctx = { runner: { tracker: T } }; w.sys.entities = (id) => [...all].filter((x) => x.localId === id || x.npcId === id); w.sys.passengers = () => T.active.flatMap((o) => [o.def.params.passenger || []].flat()).flatMap((id) => w.sys.entities(id));
    const one = (id, side, more = {}) => { const m = w.man(side); w.list.delete(m); Object.assign(m, { localId: id, npcId: 'npc_o_' + id, model: 'suta', task: 'follow_player' }, more); all.add(m); return m; };
    return { ...w, goal, one }; };
  const lap = { type: 'drive_chariot', target: 'obj_car' };
  { const w = make(), m = w.one('dyuman', 1.5); w.goal(lap); ok(w.A.take(m), 'he who follows him steps up while he drives'); w.run(1); ok(onFloor(w.local(m)), 'and stands on the floor'); const p = w.local(m); ok(Math.hypot(p.x - 0.24, p.z - 0.24) > 0.4, 'not in the driver');
    w.goal({ type: 'talk_to', target: 'npc_x_other' }); w.car.speed = 5; w.run(0.2); ok(w.A.on.has(m), 'the drive is over: he does not jump off while it rolls'); w.car.speed = 0; w.run(0.2); ok(!w.A.on.has(m) && Math.abs(w.local(m).x) > 1.5, 'it stands: he steps down beside the wheel'); }
  { const w = make(), m = w.one('dyuman', 1.5); w.goal(lap); w.A.take(m); w.run(1); w.car.speed = 5; w.goal({ type: 'talk_to', target: 'npc_o_dyuman' }); w.run(0.1); ok(!w.A.on.has(m), 'a talk with him: down at once'); w.goal(lap); w.A.take(m); w.run(1); w.goal({ type: 'defeat', target: 'foes' }); w.run(0.1); ok(!w.A.on.has(m), 'a fight: down at once'); w.goal(lap); w.A.take(m); w.run(1); w.g.cine = { conv: 'c' }; w.run(0.1); ok(!w.A.on.has(m), 'a scene: down'); w.g.cine = null; m.task = null; ok(!w.A.take(m), 'told to stay: he stays'); }
  { const w = make(), m = w.one('shalya', 1.5); w.goal(lap, { type: 'watch_cutscene' }, { type: 'talk_to', target: 'shalya' }); ok(w.A.take(m), 'the talk at the end of the road is open already: he rides there all the same'); w.goal({ type: 'watch_cutscene' }, { type: 'talk_to', target: 'shalya' }); w.run(0.1); ok(!w.A.on.has(m), 'there: he steps down'); }
  for (const [what, id, more, goals] of [['no nameless man', 'runner', { npcId: 'npc_s_courier' }, [lap]], ['no beast', 'colts', { npcId: 'npc_horse_riding' }, [lap]], ['no troop', 'army', { model: 'host_x40' }, [lap]], ['nobody with a car of his own', 'ashu', { paceCar: true }, [lap]], ['no horseman', 'ashvajit', { role: { mount: 'horse' } }, [lap]], ['nobody the goal asks for', 'nila', { escort: {} }, [lap]], ['nobody in a fight', 'nila', {}, [{ type: 'defend', target: 'x' }, lap]], ['nobody on a goal on foot', 'nila', {}, [{ type: 'go_to', location: 'x' }]]]) { const w = make(), m = w.one(id, 1.5, more); w.goal(...goals); ok(!w.A.take(m), what); }
  { const w = make(), a = w.one('a', 1.5), b = w.one('b', 1), c = w.one('c', 0.5), k = w.one('karna', 2, { npcId: 'npc_karna' }); w.goal({ ...lap, params: { passenger: 'npc_karna' } }); ok(w.A.take(a) && w.A.take(b) && !w.A.take(c), 'the place of the one the goal names stays free'); ok(w.A.take(k), 'and he has it'); w.run(1); ok([a, b, k].every((x) => onFloor(w.local(x))), 'three on the floor');
    const v = make(), q = ['a', 'b', 'c'].map((id, i) => v.one(id, i * 0.5)), r = v.one('karna', 2, { npcId: 'npc_karna' }); v.goal(lap); q.forEach((x) => v.A.take(x)); v.run(1); ok(v.A.on.size === 3, 'three who follow him'); v.goal({ ...lap, params: { passenger: 'npc_karna' } }); ok(v.A.take(r) && v.A.on.size === 3, 'the one the goal names comes: the last of them makes room'); }
}

{ const W = world(), k = W.man(2);
  ok(W.A.take(k), 'beside the chariot he steps up'); W.run(1);
  ok(onFloor(W.local(k)) && k.yaw === W.car.yaw && k.speed === 0, 'he stands on the floor, inside the rails, looking ahead, not walking');
  ok(Math.hypot(W.local(k).x, W.local(k).z - 0.05) > 0.42, 'and not inside the driver');
  W.car.pos.add(V(40, 0, -25)); W.car.yaw = -2; W.run(0.05); ok(onFloor(W.local(k)), 'the chariot drives and turns: he is on it');
  W.list.delete(k); W.run(0.2); ok(onFloor(W.local(k)), 'the next goal is not a drive: he stays on while nothing else is asked of him');
  W.g.cine = {}; W.run(0.05); const p = W.local(k); ok(!W.A.on.size && Math.abs(p.y) < 0.01 && Math.abs(p.x) > 1.2, 'a scene: he stands on the ground beside the wheel'); W.g.cine = null;
  k.pos.copy(W.car.pos).sub(W.g.root.position); W.list.add(k); W.A.take(k); W.run(1); k.task = 'fight_player'; W.list.delete(k); W.run(0.05); ok(!W.A.on.size, 'he has to fight: down'); }
{ const W = world(), a = W.man(1), b = W.man(2), c = W.man(3); ok(W.A.take(a) && W.A.take(b), 'two fit on the floor'); W.run(1);
  ok(W.local(a).x * W.local(b).x < 0 && a.pos.distanceTo(b.pos) > 0.6, 'one on each side'); W.mount.driving = false; W.run(0.05); ok(!W.A.on.size && a.pos.y === 5 && b.pos.y === 5, 'the player gets off: they step down'); }
{ const W = world(), a = W.man(1), b = W.man(2), c = W.man(3), d = W.man(0); ok(W.A.take(a) && W.A.take(b) && W.A.take(c) && !W.A.take(d), 'three warriors on one chariot, the fourth keeps by it'); W.run(1);
  const P = [a, b, c].map(W.local), driver = { x: 0, z: 0.05 }, gap = Math.min(...[[0, 1], [0, 2], [1, 2]].map(([i, j]) => Math.hypot(P[i].x - P[j].x, P[i].z - P[j].z)), ...P.map((p) => Math.hypot(p.x - driver.x, p.z - driver.z)));
  ok(P.every(onFloor) && gap > 0.38, `all three on the floor, nobody in another (${gap.toFixed(2)} m)`); c.gone = true; W.run(1); ok(Math.abs(W.local(a).z + 0.3) < 0.01, 'the third is gone: the two stand back in their places'); }
{ const W = world(), M = [1, 2, 3].map(W.man); M.forEach((m) => W.A.take(m)); W.run(1); W.g.cine = {}; W.run(0.05); const P = M.map((m) => m.pos), d = Math.min(P[0].distanceTo(P[1]), P[0].distanceTo(P[2]), P[1].distanceTo(P[2]));
  ok(!W.A.on.size && d > 2 && M.every((m) => { const p = W.local(m); return Math.abs(p.y) < 0.01 && (Math.abs(p.x) > 1.2 || p.z < -1.2); }), `a scene: three step down, each to his own place (${d.toFixed(1)} m apart)`); }
{ const W = world(), far = W.man(2); far.pos.x += 30; ok(!W.A.take(far), 'thirty metres off he has to come first'); const o = W.man(2); W.sys.ox = {}; ok(!W.A.take(o), 'no place on the bullock cart among its sacks'); }
void PLACES;
// who holds the reins for the one he follows (params.driver of a follow: Shalya for Karna, ch16)
{ const W = world(), man = (id) => ({ id, rig: { root: new THREE.Group() }, task: 'walk_to', pos: V(120, 5, 40), obj: new THREE.Group(), yaw: 0.4, speed: 3 }), karna = man('karna'), shalya = man('shalya'); shalya.pos.x = 100; karna.raceCar = {};
  const o = { state: 'active', def: { type: 'follow', target: 'npc_karna', params: { driver: 'shalya' } } }, acts = []; W.sys.ctx = { runner: { tracker: { active: [o] } } }; W.sys.entities = (t) => (t === 'shalya' ? [shalya] : [karna]); W.g.acting = { perform: (id, act) => acts.push(id + ' ' + act), stop: (id) => acts.push(id + ' stop') };
  const on = () => { const d = shalya.pos.clone().sub(karna.pos), s = Math.sin(karna.yaw), c = Math.cos(karna.yaw); return { x: d.x * c - d.z * s, y: d.y, z: d.x * s + d.z * c }; }, r = karna.rig.root.position;
  W.run(0.1); let p = on(); ok(onFloor(p) && p.z > 0 && shalya.yaw === karna.yaw && acts.join() === 'shalya drive', 'the driver of the one he follows stands at the front of that chariot, the reins in his hands');
  ok(Math.abs(r.x) < 0.575 && Math.abs(r.z) < 0.475 && Math.hypot(p.x - r.x, p.z - r.z) > 0.6, `and the warrior behind him, not in him (${Math.hypot(p.x - r.x, p.z - r.z).toFixed(2)} m)`);
  karna.pos.x += 30; karna.yaw = 2; W.run(0.05); ok(onFloor(on()), 'the chariot drives on: he is on it'); W.g.cine = {}; W.run(0.05); p = on(); ok(Math.abs(p.y) < 0.01 && Math.abs(p.x) > 1.2 && !r.x && !r.z && shalya.task === 'walk_to', 'a scene: he stands beside the wheel and has his errand again');
  W.g.def = { dialogue: [{ id: 'far', lines: [{ speaker: 'npc_drona' }] }, { id: 'near', lines: [{ speaker: 'npc_shalya' }] }] }; W.g.npcByMission = (id) => (id === 'npc_shalya' ? shalya : null); W.g.cine = { conv: 'far' }; W.run(0.05); const far = onFloor(on()); W.g.cine = { conv: 'near' }; W.run(0.05); ok(far && Math.abs(on().x) > 1.2, 'in a scene that only looks at his chariot he drives on, for one in which he speaks he steps down'); W.g.def = null;
  W.g.cine = null; W.run(0.05); ok(onFloor(on()), 'after it he steps up again'); o.state = 'done'; W.run(0.05); ok(!shalya.reins && Math.abs(on().x) > 1.2 && !r.x, 'the ride is over: he steps down'); }
// the one he follows stands on a chariot wherever the goal names its driver, also where the player keeps his distance (then the led one
// has his own pace, and Karna and Uttara went on foot before the player's chariot)
{ const dir2 = path.join(HERE, '../game/missions'), L = []; for (const f of fs.readdirSync(dir2).filter((q) => q.endsWith('.json'))) for (const st of JSON.parse(fs.readFileSync(path.join(dir2, f), 'utf8')).stages || []) for (const d of st.objectives) if (d.type === 'follow' && d.params && d.params.driver && /^npc_/.test(d.target)) L.push([f, d]);
  const walk = L.filter(([, d]) => { let far = 0; const n = { id: 'x', rig: {}, pos: V(0, 0, 0) }, on = [], least = d.params.min_gap_m || (d.params.keep_distance_m || [0])[0], M = Object.create(MissionWorld.prototype); Object.assign(M, { ensureEntity() {}, planCut() {}, putAhead: (x, y, m) => { far = m; }, mount() {}, gap() {}, stageFailTimer: () => null, entities: () => [n], startAt() {}, paceCar: (x, y) => on.push(y), cuts: [], pickups: [], mgWait: [], boards: [], loads: { end() {} },
      g: { heroF0: () => V(2, 0, 0), c: {}, npcs: new Map([['x', n]]), props: new Map(), runner: {}, kmToF0: (k) => k } }); Object.defineProperty(M, 'ctx', { value: { stage: { id: 's' }, resolveLocation: () => ({ x: 1, y: 1 }), positionOf: () => ({ x: 0, y: 0 }) } });
    M.onObjective({ def: d }); const up = on.join() === 'true' && n.carFor === d.id && far >= 12 && far > least; M.onObjectiveEnd({ objectiveId: d.id, def: d }); return !(up && on.join() === 'true,false' && !n.carFor); }).map((q) => q[0]);
  ok(L.length >= 6 && !walk.length, `${L.length} follow goals name the driver: the one he follows is on his chariot, as far before him as the goal asks, and off it at the end ${walk.join()}`); }
// he stands on the floor of it, not on the ground with his legs through it: what he did before (acting.js) lets go of his body first
{ const root = new THREE.Group(), n = { id: 'k', rig: { root, bones: {} }, obj: new THREE.Group(), act: { id: 'talk', base: -0.02, props: {}, clip: null } }, Ac = Object.create(Acting.prototype), M = Object.create(MissionWorld.prototype); root.position.y = -0.02; Ac.props = () => {}; M.g = { acting: Ac, npcs: new Map(), props: new Map(), c: { heroControls: null } }; M.isProp = () => false;
  M.paceCar(n, true); Ac.release(n); const up = root.position.y; M.paceCar(n, false); ok(Math.abs(up + 0.02 - CHARIOT.deck) < 1e-6 && Math.abs(root.position.y + 0.02) < 1e-6, `on the chariot his feet are on its floor (${up.toFixed(2)} m), after it on the ground`); }
// "Wait with the horses" (ch13, on the road behind Krishna's chariot): he followed on foot and stood alone in the field.  He follows on his
// chariot, and it is there when the wait begins, also after a start at that checkpoint
{ const m = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions/ch13_the_mother_at_the_river.json'), 'utf8')), goal = (id) => m.stages.flatMap((q) => q.objectives).find((o) => o.id === id), at = (id, mount) => { const got = [], M = Object.create(MissionWorld.prototype); Object.assign(M, { ensureEntity() {}, planCut() {}, gap() {}, stageFailTimer: () => null, entities: () => [], mount: (d) => got.push(d.params.vehicle), cuts: [], g: { c: { heroControls: { mount } }, state: { pos: V(0, 0, 0) }, npcs: new Map(), props: new Map(), runner: {}, kmToF0: (k) => k } }); Object.defineProperty(M, 'ctx', { value: { stage: { id: 's' }, resolveLocation: () => ({ x: 1, y: 1 }), positionOf: () => null } }); M.onObjective({ def: goal(id) }); return got.join(); }, car = 'obj_bhanu_chariot', far = { driving: false, chariot: { pos: V(300, 0, 0) } }, near = { driving: false, chariot: { pos: V(6, 0, 0) } };
  ok(at('follow_krishna', far) === car && at('follow_krishna', { driving: true }) === '' && at('wait', { driving: false, chariot: null }) === car && at('wait', far) === car && at('wait', { driving: true }) === '' && at('wait', near) === '', 'behind Krishna he drives, and where he waits with the horses they are with him, also from the checkpoint'); }
// and on a chariot that is a thing of the mission (params.driver, params.riders of an escort): Daruka and Krishna
{ const W = world(), man = (id) => ({ id, rig: { root: new THREE.Group() }, task: 'follow_player', pos: V(100, 5, 40), obj: new THREE.Group(), yaw: 0.4, speed: 3 }), daruka = man('daruka'), krishna = man('krishna'), car = { id: 'car', look: {}, obj: new THREE.Group() }, U = { at: V(110, 5, 40), yaw: 1 };
  const o = { state: 'active', def: { type: 'escort', target: 'obj_car', params: { driver: 'daruka', riders: ['krishna'] } } }; W.sys.ctx = { runner: { tracker: { active: [o] } } }; W.sys.entities = (t) => ({ daruka: [daruka], krishna: [krishna] }[t] || [car]); W.sys.teams = { of: () => ({ units: [U] }) };
  const on = (n) => { const d = n.pos.clone().sub(U.at), s = Math.sin(U.yaw), c = Math.cos(U.yaw); return { x: d.x * c - d.z * s, y: d.y, z: d.x * s + d.z * c }; }; W.run(0.1); U.at.x += 9; U.yaw = 2; W.run(0.05); const a = on(daruka), b = on(krishna);
  ok(onFloor(a) && onFloor(b) && a.z > b.z && Math.hypot(a.x - b.x, a.z - b.z) > 0.6 && daruka.yaw === 2, `Krishna's chariot: Daruka drives, Krishna stands behind him (${Math.hypot(a.x - b.x, a.z - b.z).toFixed(2)} m)`);
  o.state = 'done'; W.run(0.05); ok([daruka, krishna].every((n) => !n.reins && n.task === 'follow_player' && Math.abs(on(n).x) > 1.2) && daruka.pos.distanceTo(krishna.pos) > 1, 'there: both step down, one at each side'); }
{ const ms = fs.readdirSync(path.join(HERE, '../game/missions')).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', f), 'utf8'))), W = [];
  for (const m of ms) for (const s of m.stages) for (const o of s.objectives || []) for (const who of o.params ? [o.params.driver, ...(o.params.riders || [])] : []) if (who) W.push([m.id, (o.type === 'follow' ? /^npc_|chariot/ : /chariot/).test(o.target) && ['follow', 'escort'].includes(o.type) && JSON.stringify(m.stages).includes(`"id":"${who}"`)]);
  ok(W.length >= 1 && W.every((w) => w[1]), `params.driver and riders name people of the mission, on a chariot that is followed or escorted: ${[...new Set(W.map((w) => w[0] + (w[1] ? '' : ' NOT')))].join(', ')}`); }
{ const W = world(), o = { state: 'active', def: { type: 'drive_chariot', params: { cargo: 'vrishasena_body' } } }; W.car.C = { g: new THREE.Group() }; W.sys.ctx = { runner: { tracker: { active: [o] } } }; W.run(0.2);
  const box = new THREE.Box3().setFromObject(W.car.C.g); ok(W.car.C.g.children.length === 1 && Math.abs(box.min.y - CHARIOT.deck) < 0.1 && box.max.y < CHARIOT.deck + 0.5 && box.max.x < 0.02 && box.min.x > -0.68 && box.max.z < 0.47, `one brought home dead lies on the floor beside the driver, once (${box.min.x.toFixed(2)}..${box.max.x.toFixed(2)}, ${box.min.z.toFixed(2)}..${box.max.z.toFixed(2)})`);
  o.state = 'done'; W.run(0.1); ok(!W.car.C.g.children.length, 'and is taken down when that way is over'); }
{ const T = (...a) => ({ stage: {}, active: a.map(([type, location, state = 'active', optional]) => ({ state, def: { type, location, optional } })) }), t = T(['watch_cutscene'], ['wait', 'bed'], ['escort', 'ghat']);
  ok(notYet(t, 'ghat'), 'a scene and a watch come first: who goes along to the river waits'); t.active[0].state = 'done'; ok(notYet(t, 'ghat'), 'the watch is still open: he waits'); t.active[1].state = 'done'; ok(!notYet(t, 'ghat'), 'its turn: he sets out');
  ok(!notYet(T(['talk_to', null, 'active', true], ['go_to', 'gate']), 'gate') && !notYet(T(['wait', 'bed']), 'elsewhere') && !notYet(null, 'gate'), 'an optional goal, a place that is no goal, no stage: nobody waits'); }

{ const at = V(0, 0, 0), ring = [0, 1, 2, 3, 4, 5].map((i) => V(2 * Math.sin(i), 0, 2 * Math.cos(i))), T = talkRoom(at, 0, ring), to = T && V(T[1] * T[0], 0, T[2] * T[0]);
  ok(T && T[0] <= 6 && talkRoom(to, 0, ring) === null, `in the middle of the ring of those who talk, people behind it too: ${T && T[0]} m off, and nobody is near the horses`);
  const W = talkRoom(at, 0, ring, (x, z) => z < 0); ok(W && W[2] === -1 && talkRoom(V(0, 0, -W[0]), 0, ring) === null, `walls beside and before it: ${W && W[0]} m back`); ok(talkRoom(at, 0, ring, () => false) === null, 'no room anywhere: it stays');
  ok(talkRoom(at, 0, [V(2, 0, 1), V(-2.4, 0, 0)]) === null, 'people beside the wheels: it stays where it is'); ok(talkRoom(at, 0, [V(0, 0, 4)])[0] === 1, 'one before the horses: a metre'); }
{ const button = /block|roll|strike|shield/i, driver = Object.keys(TW.en).filter((k) => /^t_hint_/.test(k) && hintFits(k, 'chariot'));
  ok(driver.every((k) => !button.test(TW.en[k])), `on the chariot: only ${driver.join(', ')}`); ok(Object.keys(TW.en).filter((k) => /^t_hint_/.test(k)).every((k) => hintFits(k, 'melee')), 'in a fight on foot all of them'); }

// a race on horseback (systems.js ridden, mount.js missionHorse): the four goals that say so, and no other race
{ const M = (o) => Object.assign(Object.create(Mount.prototype), { log: [], riding: false, driving: false, h: { game: { cine: null, sys: {} }, moves: { swim: false }, state: { pos: V(10, 0, 10), yaw: 1, speed: 0 }, weapons: { refresh() {} }, melee: { unlock() {} }, sound() {} }, footSpot: (x) => x.pos.clone().add(V(2.6, 0, 0)) }, o), horse = () => ({ pos: V(300, 0, 0), yaw: 0, speed: 0, state: 'waiting' });
  let m = M({ horse: horse() }); m.missionHorse(); m.h.game.cine = {}; m.takeSaddle(); ok(!m.riding, 'a scene runs: he mounts when it is over'); m.h.game.cine = null; m.takeSaddle(); ok(m.riding && m.horse.pos.distanceTo(V(10, 0, 10)) < 0.01 && !m.saddleUp, 'his horse is brought to him and he is in the saddle, once');
  m.missionHorse(); m.takeSaddle(); ok(m.riding && !m.saddleUp, 'already in the saddle: nothing changes');
  const car = { pos: V(10, 0, 10), yaw: 0.5, state: 'driven', speed: 5 }; m = M({ horse: horse(), driving: true, chariot: car }); m.missionHorse(); m.takeSaddle(); ok(m.riding && !m.driving && car.state === 'waiting' && car.speed === 0 && car.pos.x === 10 && m.horse.pos.distanceTo(car.pos) > 2, 'he drives: the chariot stays where it stands, the horse is beside it, not in it');
  let asked = 0; m = M({ spawnHorse: () => { asked++; m.horseP = Promise.resolve(); return m.horseP; } }); m.missionHorse(); m.takeSaddle(); m.takeSaddle(); ok(asked === 1 && m.saddleUp, 'he has no horse yet: one is asked for, once'); m.missionHorse(false); ok(!m.saddleUp, 'the race is over before it came: he stays on foot'); }

// the missions: "Drive <someone> ..." and he is the passenger
const D = path.join(HERE, '../game/missions'); let seen = 0; const races = [], rides = [];
for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.json')).sort()) {
  const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), ids = new Map();
  for (const s of m.stages) for (const a of [...(s.on_enter || []), ...(s.on_exit || [])]) if (a.do === 'spawn_npc') ids.set(a.id, a.npc);
  for (const s of m.stages) for (const o of s.objectives) if (o.type === 'race') { races.push(m.id + ' ' + o.id); if (ridden(o)) rides.push(m.id + ' ' + o.id); else ok(!/^Ride |charge!/.test(o.hud.en), `${m.id} ${o.id}: not on horseback, and its line does not say so`); }
  for (const s of m.stages) for (const o of s.objectives) {
    const p = (o.params || {}).passenger; if (!p && o.type !== 'drive_chariot') continue; const w = /^(?:Drive|Get) (Karna|the prince|the old king|the king)\b(?!')/.exec(o.hud.en); if (!p && !w) continue; seen++;
    if (p) for (const x of [].concat(p)) ok(ids.has(x) || [...ids.values()].includes(x), `${m.id} ${s.id}: the passenger ${x} is somebody of the mission`); else ok(false, `${m.id} ${s.id}: "${o.hud.en}" has no passenger`);
  }
}
// a battle from the chariot (rathin.js): the warrior on it shoots at the nearest in bowshot, turned to him; who fights falls by it, a chariot that only
// stands there is hit; both are counted; the time left is shown, and when he is out of range; at the end the bow is down and no arrow is left
{ const W = world(), k = W.man(2), log = [], cnt = {}, foe = (id, x, fights) => ({ id, pos: V(x, 5, 30), tac: fights ? { state: 'circle' } : undefined, obj: {} }), near = foe('near', 130, true), far = foe('far', 400, true);
  const o = { state: 'active', held: 30, far: false, durationS: 120, def: { id: 'fight', type: 'drive_chariot', target: 'car', params: { seconds: 120, range_of: ['band'], range_m: [0, 120], band: 9, warrior_hits_counter: 'hits', damage_counter: 'struck' } } }; let list = [far, near];
  Object.assign(W.g, { sceneOf: (p) => p.clone().add(W.g.root.position), ground: () => 0, bus: { emit: (e, x) => log.push(e + ' ' + x.entityId) }, hud: { showTimer: (a, b, t) => { W.time = t; }, hideTimer: () => { W.time = null; }, farWarning: (x) => { W.warn = x; } }, acting: { performs: new Map(), perform(id, act) { this.performs.set(id, act); k.act = { id: act, cycle: 0 }; }, stop(id) { this.performs.delete(id); k.act = null; } } });
  const at0 = W.g.root.position; W.g.root = new THREE.Group(); W.g.root.position.copy(at0); Object.assign(W.sys, { ctx: { runner: { tracker: { active: [o] } }, addCounter: (c, n) => { if (c) cnt[c] = (cnt[c] || 0) + n; } }, entities: () => list, aboard: W.A, damage: (x) => { x.down = true; } });
  const R = new Rathin(W.sys), run = (s) => { for (let t = 0; t < s; t += 0.05) { W.A.update(0.05); R.update(0.05); } }, rnd = Math.random; W.A.take(k); W.run(1); run(0.2);
  const to = near.pos.clone().sub(k.pos); ok(k.act && k.act.id === 'shoot_bow' && Math.abs(Math.atan2(to.x, to.z) - k.yaw) < 0.05, 'he draws, turned to the nearest foe in bowshot, not the way he is driven'); ok(W.time === 90, `the time left is shown (${W.time})`);
  ok(near.downsLeft + far.downsLeft === 9, `nine men stand for the band: ${near.downsLeft} and ${far.downsLeft}`); Math.random = () => 0.9; k.act.cycle = 2; run(1.5); ok(R.shots === 1 && !near.down && !cnt.hits, 'one arrow as his hand lets go; it goes wide, nobody falls');
  Math.random = () => 0.1; k.act.cycle = 3; run(0.1); k.act.cycle = 2; run(1.5); Math.random = rnd; ok(R.shots === 2 && near.down && cnt.hits === 1 && log.join() === 'TargetHit near', 'the next one hits: he falls, and it is counted');
  run(0.1); ok(!W.g.acting.performs.size, 'nobody else in bowshot: the bow comes down'); o.far = true; run(0.1); ok(W.warn === 0, 'too far: he is told'); o.far = false; run(0.1); ok(W.warn === null, 'near again: the word goes'); R.hurt(); ok(cnt.struck === 1, 'a blow on the chariot is counted');
  const shots = { state: 'active', def: { id: 'hits', type: 'hit_targets', count: 10, params: { counter: 'hits' } }, get hits() { return cnt.hits; }, count: () => 10 }; W.sys.ctx.runner.tracker.active.push(shots); W.g.hud.toast = (t) => { W.said = t; };
  const car = foe('car', 120, false); list = [car]; run(0.1); Math.random = () => 0.1; k.act.cycle = 3; run(0.1); k.act.cycle = 2; run(1.5); Math.random = rnd; ok(cnt.hits === 2 && !car.down, 'a chariot that stands there is hit and stands'); ok(W.said === '2 / 10', `his good shots are told: ${W.said}`);
  { const at = (stage) => { try { MissionWorld.prototype.setupTargets.call({ warriorsShots: MissionWorld.prototype.warriorsShots, ctx: { stage }, g: {}, armTargets() {} }, shots.def); return 'left alone'; } catch { return 'butts and a bow'; } }; ok(at({ objectives: [o.def, shots.def] }) === 'left alone' && at({ objectives: [shots.def] }) === 'butts and a bow', 'the driver whose warrior shoots gets no bow of his own'); }
  k.act.cycle = 3; run(0.1); k.act.cycle = 2; run(0.05); o.state = 'done'; run(0.1); ok(W.time === null && !W.g.acting.performs.size && !R.arrows.length && !W.g.root.children.length, 'the battle is over: bow down, no arrow in the air, no time shown'); }
{ const moved = [], men = ['m_1', 'm_2', 'arch_1', 'old'].map((id, i) => ({ localId: id, npcId: id.startsWith('arch') ? 'npc_archer' : 'npc_foot', pos: V(i, 0, 1) })), R = new Rathin({ g: { heroF0: () => V(), onGround: (p) => p, free: (p) => p }, ctx: { stage: { on_enter: ['m_1', 'm_2', 'arch_1'].map((id) => ({ do: 'spawn_npc', id })) } }, moveThing: (x, p) => { x.pos = p; moved.push(x.localId); } });
  R.around(men); ok(moved.join() === 'm_1,m_2,arch_1' && Math.round(men[0].pos.length()) === 20 && Math.round(men[2].pos.length()) === 30 && men[0].pos.distanceTo(men[1].pos) > 15, `who comes with the battle comes from round about, not at his wheels: ${moved}`); }
// their arrows at a chariot (tactics.js): who drives straight on is hit now and then, who turns seldom, who stands nearly always; the rail
// takes half of an arrow, nothing of a sword; the tip on the fail card says how to drive, not "Block first"
{ const S = (vel, turn) => { let hits = 0; const n = 600; for (let i = 0; i < n; i++) { const hero = V(0, 0, 0), arrows = [], me = { g: { sys: { rathin: { o: {} } }, root: new THREE.Group() }, D: { lead: 0.5 }, h: { moves: { vel: vel.clone() } }, arrows, counts: { arrows: 0 }, log: [], fromCar: Tactics.prototype.fromCar };
      const b = i / n * 6.283; Tactics.prototype.loose.call(me, { id: 'a', pos: V(Math.sin(b) * 35, 0, Math.cos(b) * 35), yaw: b + Math.PI, tac: {} }, hero); const A = arrows[0]; let v = vel.clone(), near = 99;
      for (let t = 0; t < 2.5; t += 0.02) { A.pos.addScaledVector(A.vel, 0.02); v.applyAxisAngle(V(0, 1, 0), turn * 0.02); hero.addScaledVector(v, 0.02); near = Math.min(near, A.pos.distanceTo(hero.clone().add(V(0, 1.25, 0)))); } if (near < 0.9) hits++; } return hits / n; };
  const still = S(V(), 0), straight = S(V(0, 0, 9), 0), turns = S(V(0, 0, 9), 1); console.log('hit of 100 arrows: standing', Math.round(still * 100), 'straight on', Math.round(straight * 100), 'turning', Math.round(turns * 100));
  ok(still > 0.35 && still < 0.8, `standing still: ${still}`); ok(straight > 0.2 && straight < 0.7, `straight on: ${straight}`); ok(turns < straight / 2, `turning helps: ${turns} against ${straight}`);
  const blow = (kind, car) => { let took = 0; const sys = { heroHp: 100, rathin: { o: car ? {} : null, hurt() {} }, hurtHero: (x) => { took = x; } }; Tactics.prototype.hitHero.call({ g: { sys }, D: { dmg: 1 }, diff: 'normal', log: [], fromCar: Tactics.prototype.fromCar, h: {} }, { id: 'a', tac: {} }, 10, kind); return took; };
  ok(blow('arrow', true) === 5 && blow('arrow', false) === 10 && blow('light', true) === 10, 'the rail takes half of an arrow');
  const foot = (speed) => { let hit = 0; Tactics.prototype.strike.call({ g: { sys: { rathin: { o: {} } } }, h: { mount: { chariot: { speed } } }, log: [], fromCar: Tactics.prototype.fromCar, wallTo: () => false, hitHero: () => hit++ }, { id: 'a', tac: { K: { reach: 2, light: 9 } } }, 1.5); return hit; };
  const turn = (car, diff) => { const men = ['a', 'b', 'c'].map((id) => ({ id, tac: {} })), me = { g: { sys: { rathin: { o: car ? {} : null }, foes: () => men } }, D: { attackers: 2, riders: 1, archers: 1 }, diff, fromCar: Tactics.prototype.fromCar }; return men.filter((n) => Tactics.prototype.turnFree.call(me, 'foot', n)).length; };
  const cap = (ch, diff, own) => Tactics.prototype.strikesCap.call({ g: { runner: { ctx: { def: { id: `ch${ch}_x` } } }, sys: { activeDefeat: () => [{ def: { params: own ? { strikes_at_once: own } : {} } }] } }, h: {}, diff, tier: Tactics.prototype.tier });
  ok(cap(15, 'normal') === 2 && cap(15, 'hard') > 3 && cap(15, 'normal', 1) === 1 && cap(15, 'hard', 2) === 3 && cap(5, 'normal') > 3, 'from chapter 10 on two strike at once on Normal, unless the fight says so itself; Hard as it was');
  ok(turn(true, 'normal') === 1 && turn(false, 'normal') === 2 && turn(true, 'hard') === 2, 'at the wheels one strikes at a time, on foot two');
  ok(foot(0) === 1 && foot(9) === 0, 'a sword reaches the car that stands, not the one that drives past');
  const tip = (params) => { const info = { tip: 'Block first, then strike.' }; goalTip({ hud: { lang: 'en' }, runner: { ctx: { doneObjectives: new Set(), stage: { objectives: [{ id: 'd', type: 'drive_chariot', params }] } } } }, info); return info.tip; };
  ok(tip({ seconds: 120 }) === 'Do not stop. Keep turning.' && tip({}) === 'Block first, then strike.', `the tip after a battle from the chariot: ${tip({ seconds: 120 })}`); }
// the last piece ends the goal, and the goal's end clears its things: the count said "0 / 0" there in every mission
for (const carry of [false, true]) {
  const said = [], hero = V(0, 0, 0), own = new THREE.Group(), mw = Object.create(MissionWorld.prototype), g = { root: new THREE.Group(), c: { hero: { obj: own } }, state: { speed: 1 }, onGround: (p) => p, heroF0: () => hero.clone(), hub: { inventory: { give() {} } }, hud: { lang: 'en', toast: (t) => said.push(t) },
    bus: { emit: (e) => { if (e === 'ItemPicked' && ++got === 3) { mw.loads.end('c'); mw.pickups = mw.pickups.filter((p) => p.objectiveId !== 'c'); } } } }; let got = 0;
  Object.assign(mw, { g, pickups: [1, 2, 3].map((i) => ({ objectiveId: 'c', pos: V(i * 4, 0, 0), taken: false, mesh: new THREE.Object3D() })), entities: () => [{ pos: V(0, 0, 0) }] }); mw.loads = new Loads(mw); if (carry) mw.loads.def = { id: 'c', params: { carry_to: 'obj_cart' } };
  for (const i of [1, 2, 3]) { hero.set(i * 4, 0, 0); mw.updatePickups(0); if (carry) { hero.set(0, 0, 0); mw.loads.update(0.1); } }
  const counts = said.filter((t) => t.includes('/')).join(); ok(counts === '1 / 3,2 / 3,3 / 3', `three things ${carry ? 'carried over' : 'picked up'} are counted: ${counts}`);
}
ok(rides.length === 4 && races.length > 15, `${races.length} races, on horseback: ${rides.join(', ')}`);
ok(seen > 10, `${seen} drives with somebody on the chariot`);
console.log(`${bad ? 'FAILED' : 'PASSED'}: ${n - bad} of ${n} checks`); process.exit(bad ? 1 : 0);
