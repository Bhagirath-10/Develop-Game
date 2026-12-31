// The classic open-world bugs of docs/design/21-open-world-bugs.md that a rule can check without a browser: the game's
// own code (mount.js, placed.js, camclear.js, heat.js, encounters.js, controls.js) run in node on a small flat world
// with walls.  About two seconds.  Run: node test_openworld.mjs
import { goOn } from './src/game/go_on.js';
import * as THREE from 'three';
import { readFileSync, readdirSync, mkdirSync, rmSync } from 'node:fs';
import { buildSync } from 'esbuild';

globalThis.navigator ??= { webdriver: true }; globalThis.matchMedia ??= () => ({ matches: false }); globalThis.innerWidth ??= 1280; globalThis.innerHeight ??= 720;
let pass = 0, fail = 0;
const check = (what, ok, info) => { if (ok) { pass++; console.log('PASS ' + what); } else { fail++; console.log('FAIL ' + what + (info === undefined ? '' : ' ' + JSON.stringify(info))); } };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// (bundled first, as the page is: some modules read text files through the bundler; three stays one copy)
mkdirSync('out/openworld', { recursive: true });
const file = `out/openworld/code_${process.pid}.mjs`;
buildSync({ stdin: { contents: `export { GreenPlace } from './src/render/green_place.js'; export { Heat } from './src/game/player/heat.js'; export { WatchEyes } from './src/game/player/heat_eyes.js'; export { Economy } from './src/game/economy.js'; export { Bow } from './src/game/player/bow.js'; export { W as HeroWords } from './src/game/player/words.js'; export { Mount } from './src/game/player/mount.js'; export { placed } from './src/game/player/placed.js'; export { camClear, NearHide, EaveDrop } from './src/game/camclear.js'; export { View } from './src/game/player/view.js'; export { Tactics } from './src/game/player/tactics.js'; export { Twists } from './src/game/mission_twists.js'; export { Hooves } from './src/audio/hooves.js'; export { Carry } from './src/game/player/satchel.js'; export { stepDownForFight } from './src/game/fight_on_foot.js'; export { MissionRunner, Bus } from './src/game/mission.js'; export { foeKind } from './src/game/player/foe_kind.js'; export { MissionWorld } from './src/game/systems.js'; export { Acting } from './src/game/acting.js'; export { setDetail } from './src/render/crowd.js'; export { Campaign } from './src/game/campaign.js';`, resolveDir: process.cwd() },
  bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], external: ['three', 'three/*'], loader: { '.txt': 'text' }, outfile: file, logLevel: 'error' });
let mod; try { mod = await import('./' + file); } finally { rmSync(file, { force: true }); }
const { GreenPlace, Heat, WatchEyes, Mount, placed, camClear, NearHide, EaveDrop, View, Tactics, Twists, Hooves, Carry, MissionRunner, Bus, Campaign, stepDownForFight, MissionWorld, foeKind, Economy, Bow, HeroWords, Acting, setDetail } = mod;

// ---- a flat world: walls are boxes; the hero's own tests on them (main.js wallAhead / freeSpot / bumpInto)
const box = (x, z, w, d, h = 3) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.position.set(x, h / 2, z); m.updateMatrixWorld(true); return m; };
function hero(walls = [], trees = []) {
  const ray = new THREE.Raycaster(); const mv = { waterDepth: () => 0, action: null, dashState: null };
  const inWall = (p) => walls.some((m) => { const g = m.geometry.parameters; return Math.abs(p.x - m.position.x) < g.width / 2 + 0.2 && Math.abs(p.z - m.position.z) < g.depth / 2 + 0.2; });
  const treeAt = (p, pad = 0) => trees.find((t) => Math.hypot(t.x - p.x, t.z - p.z) < 0.5 + pad) ? 'tree' : null;
  const tile = { group: { position: V() }, place: { trees: trees.map((t) => ({ pos: [t.x, -t.z], size: 0.6 })) } };
  const model = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.5, 2.2).translate(0, 0.75, 0))); return { scene: g, animations: [] }; };
  const h = {
    base: '', scene: new THREE.Scene(), state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, moves: mv, said: [], people: [],
    world: { heightAt: () => 0, toWorldKm: () => ({ x: 0, y: 0 }), tileAt: () => tile, animals: { src: new Map([['horse', { g: model() }]]) } }, game: null,
    say(k) { this.said.push(k); }, sound() {}, weapons: { refresh() {} }, melee: { unlock() {} }, floorAt: () => 0, treeAt, actorsNear: () => [],
    wallAhead: (p, dir, dist) => { ray.set(V(p.x, p.y + 0.75, p.z), dir.clone().normalize()); ray.far = dist + 0.3; const i = ray.intersectObjects(walls, false)[0]; return i ? i.face.normal.clone() : null; },
    freeSpot: (p, r = 3) => { for (let d = 0; d <= r; d += 0.5) for (let a = 0; a < 6.28; a += 0.4) { const q = p.clone().add(V(Math.sin(a) * d, 0, Math.cos(a) * d)); if (!inWall(q)) return q; } return p.clone(); },
    bumpInto: (p) => (h.people.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.55) ? 'person' : treeAt(p)),
  };
  h.mount = new Mount(h); h.inWall = inWall; return h;
}
const horses = (h) => h.scene.children.length;

// ---- 1: put somewhere while mounted (a journey, Retry, the watch): he stays there
{
  const h = hero(); await h.mount.spawnHorse(); h.mount.horse.pos.copy(h.state.pos); h.mount.mount(); h.mount.transit = null; h.mount.gait = 4; h.mount.horse.speed = 12;
  const at = V(500, 0, -300); h.state.pos.copy(at); placed(h, at, 1); h.mount.drive(1 / 60, { mag: 0 });
  check('a journey from the saddle takes the horse along', h.state.pos.distanceTo(at) < 0.5 && h.mount.horse.pos.distanceTo(at) < 0.5, h.state.pos);
  const c = hero(); await c.mount.missionVehicle; c.mount.wanted = 'obj_car'; await c.mount.missionVehicle('obj_car'); c.mount.gait = 3; c.mount.chariot.speed = 9;
  c.state.pos.copy(at); placed(c, at); c.mount.drive(1 / 60, { mag: 0 });
  check('Retry on a chariot puts him back at the checkpoint, standing', c.state.pos.distanceTo(at) < 0.5 && c.mount.chariot.speed < 1, c.state.pos);
  const man = { heldDown: true, busy: true }; const s = hero(); s.acts = { busy: { kind: 'takedown', a: { kind: 'walker', ref: man } } }; s.moves.action = { kind: 'climb' };
  placed(s, at); check('a climb or a hold under way ends, and the man held goes free', !s.moves.action && !s.acts.busy && !man.heldDown && !man.busy);
}
// ---- 2: one horse, one chariot
{
  const h = hero(); h.mount.whistle(); h.mount.whistle(); h.mount.whistle(); await new Promise((r) => setTimeout(r, 20));
  check('three whistles while the model loads: one horse', horses(h) === 1, horses(h));
  h.state.pos.set(900, 0, 0); h.mount.whistle(); await new Promise((r) => setTimeout(r, 20));
  check('a horse left 900 m behind comes, no second one is made', horses(h) === 1 && h.mount.horse.pos.distanceTo(h.state.pos) < 40, { n: horses(h), d: h.mount.horse.pos.distanceTo(h.state.pos) });
  const c = hero(); c.mount.callChariot(); c.mount.callChariot(); await new Promise((r) => setTimeout(r, 20)); check('two calls: one chariot', horses(c) === 1, horses(c));
}
// ---- 3: the mission's chariot
{
  const h = hero(); h.mount.wanted = 'a'; await h.mount.missionVehicle('a'); h.mount.leaveChariot(); h.state.pos.set(800, 0, 0);
  h.mount.wanted = 'b'; await h.mount.missionVehicle('b');
  check('a mission chariot comes to him: he is not taken back to where he left the last one', h.mount.driving && h.state.pos.distanceTo(V(800, 0, 0)) < 1, h.state.pos);
  const q = hero(); q.mount.wanted = 'a'; const p = q.mount.missionVehicle('a'); q.mount.wanted = null; await p;
  check('a mission that ended while the chariot loaded does not put him on it', !q.mount.driving);
}
// ---- 4: getting off
{
  const on = async (walls, trees, people) => { const h = hero(walls, trees); await h.mount.spawnHorse(); h.mount.horse.pos.set(0, 0, 0); h.mount.horse.yaw = 0; h.mount.mount(); h.people = people; h.mount.dismount(); return h; };
  const free = (h) => !h.inWall(h.state.pos) && !h.bumpInto(h.state.pos);
  check('off the horse in the open: on its left, close by', await on([], [], []).then((h) => free(h) && Math.abs(h.state.pos.x - 1.1) < 0.01));
  check('a tree at its left: not into the trunk', free(await on([], [V(1.1)], [])));
  check('a wall at its left: not behind it', (await on([box(1.0, 0, 0.3, 8)], [], [])).state.pos.x < 0.8);
  check('people at both sides: into none of them', free(await on([], [], [V(1.1), V(-1.1)])));
}
// ---- 5: a called chariot does not drive through a house
{
  const wall = box(0, -9, 30, 1); const h = hero([wall]); await h.mount.spawnChariot('chariot', 18); h.mount.chariot.pos.set(0, 0, -18); h.mount.callChariot();
  let crossed = false; for (let i = 0; i < 1500 && h.mount.chariot.state === 'coming'; i++) { h.mount.update(1 / 30); crossed ||= h.inWall(h.mount.chariot.pos); }
  check('a called chariot: never inside the wall, and it arrives', !crossed && h.mount.chariot.state === 'waiting' && h.mount.chariot.pos.distanceTo(h.state.pos) < 14, { crossed, p: h.mount.chariot.pos });
}
// ---- 5a: a called chariot and the river, and his own horse beside him
{
  const s = hero(); s.moves.swim = true; s.mount.callChariot(); await new Promise((r) => setTimeout(r, 20));
  check('a chariot called by one who swims does not come: he is told to call it from the bank', horses(s) === 0 && s.said.includes('chariot_shore') && !s.said.includes('chariot_coming'), { n: horses(s), said: s.said });
  for (const [deep, graze] of [[0, true], [0.8, false]]) {
    const h = hero(); h.c = { floorAt: () => 0 }; h.moves.waterDepth = () => deep; await h.mount.spawnHorse(); const x = h.mount.horse; x.state = 'waiting'; x.H.acts.graze ??= { setEffectiveWeight() {} }; for (let i = 0; i < 300; i++) h.mount.update(1 / 30);
    check(deep ? 'a horse that waits in the river keeps its head over the water' : 'a horse that waits on grass grazes', (x.H.w.graze > 0.5) === graze, x.H.w);
  }
  // (he stands in the water from z = -3 on, deeper with every step; the car comes from the land)
  const w = hero(); w.c = { floorAt: () => 0 }; w.moves.waterDepth = (p) => Math.max(0, (p.z + 6) * 0.25); await w.mount.spawnChariot('chariot', 18); w.mount.chariot.pos.set(0, 0, -20); w.mount.callChariot();
  for (let i = 0; i < 900 && w.mount.chariot.state === 'coming'; i++) w.mount.update(1 / 30);
  const wc = w.mount.chariot; check('he stands in the river: the chariot waits at the edge of it', wc.state === 'waiting' && w.moves.waterDepth(wc.pos) < 0.5 && wc.pos.distanceTo(w.state.pos) < 14, { p: wc.pos, state: wc.state });
  for (const [side, yaw] of [[-3, 0], [-1.8, 0], [1.8, 1.2], [-2.4, Math.PI / 2]]) {
    const h = hero(); h.c = { floorAt: () => 0 }; await h.mount.spawnHorse(); const x = h.mount.horse; x.pos.set(side, 0, 0.6); x.yaw = yaw; x.state = 'waiting'; await h.mount.spawnChariot('chariot', 18); const c = h.mount.chariot; c.pos.set(0, 0, -18); h.mount.callChariot();
    for (let i = 0; i < 900 && c.state === 'coming'; i++) h.mount.update(1 / 30);
    let near = 9; for (let a = -0.6; a <= 3.9; a += 0.25) for (let b = -1.2; b <= 1.2; b += 0.3) near = Math.min(near, Math.hypot(c.pos.x + Math.sin(c.yaw) * a - x.pos.x - Math.sin(x.yaw) * b, c.pos.z + Math.cos(c.yaw) * a - x.pos.z - Math.cos(x.yaw) * b));
    check(`a called chariot does not stop in his own horse, which stands ${side} m beside him`, c.state === 'waiting' && near > 1.15 && c.pos.distanceTo(h.state.pos) < 6.5, { near: Math.round(near * 100) / 100, at: [c.pos.x, c.pos.z] });
  }
}
// ---- 5b: a called horse in a street of trees, with a wall to go round
{
  const wall = box(0, -9, 12, 1); const trunks = [V(6, 0, -12), V(-6.6, 0, -7), V(2, 0, -5), V(-2, 0, -4), V(0, 0, -14)];
  let bad = 0, far = 0, worst = 0;
  for (let k = 0; k < 20; k++) {
    const h = hero([wall], trunks); await h.mount.spawnHorse(); const x = h.mount.horse; x.pos.set(Math.sin(k) * 9, 0, -18 - (k % 5)); h.state.camYaw = Math.PI * (k % 2); h.mount.comeTo(x);
    let last = x.pos.clone(), i = 0; for (; i < 1200 && x.state === 'coming'; i++) { h.mount.update(1 / 30); const jump = x.pos.distanceTo(last); if (jump > 1.5) worst = Math.max(worst, x.pos.z < 0 === (Math.cos(h.state.camYaw) > 0) ? 0 : 1); last = x.pos.clone(); if (h.inWall(x.pos) || h.treeAt(x.pos)) bad++; }
    if (x.state !== 'waiting' || x.pos.distanceTo(h.state.pos) > 3.2) far++;
  }
  check('twenty whistles: the horse is never in a wall or a trunk, and stands by him each time', bad === 0 && far === 0, { bad, far });
  check('and is never set down before his eyes', worst === 0, worst);
}
// ---- 5c: turning a chariot and a horse by a wall
{
  const wall = box(0, 3.1, 40, 0.4); const h = hero([wall]); h.mount.wanted = 'a'; await h.mount.missionVehicle('a'); const c = h.mount.chariot; c.yaw = Math.PI / 2; c.pos.set(0, 0, 1.6);
  const nose = () => c.pos.z + Math.cos(c.yaw) * 3.7; let deep = 0; for (let i = 0; i < 900; i++) { h.mount.drive(1 / 30, { mag: 1, dir: V(-1, 0, 0.02) }); h.mount.gait = 0; c.speed = 0; deep = Math.max(deep, nose()); }
  check('a team turned by a wall: it backs and turns, its front never through the wall', deep < 3.0 && Math.abs(Math.sin(c.yaw) + 1) < 0.1, { deep, yaw: c.yaw });
  const y = hero([box(0, 2.5, 6, 0.4), box(0, -2.5, 6, 0.4), box(3, 0, 0.4, 6), box(-3, 0, 0.4, 6)]); y.mount.wanted = 'a'; await y.mount.missionVehicle('a'); y.mount.chariot.yaw = 0; const y0 = y.mount.chariot;
  for (let i = 0; i < 900; i++) { y.mount.drive(1 / 30, { mag: 1, dir: V(0, 0, -1) }); y.mount.gait = 0; y0.speed = 0; } check('shut in on all sides he still turns: never held for good', Math.cos(y0.yaw) < -0.9, y0.yaw);
  // a beam at 2.2 m: the rider's head stops there, a man on foot goes under
  const beam = new THREE.Mesh(new THREE.BoxGeometry(6, 0.4, 0.4), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); beam.position.set(0, 2.3, 6); beam.updateMatrixWorld(true);
  const b = hero([beam]); const ray = new THREE.Raycaster(); b.wallAhead = (p, dir, dist) => { for (const hh of [0.75, 1.4]) { ray.set(V(p.x, p.y + hh, p.z), dir.clone().normalize()); ray.far = dist + 0.3; const hit = ray.intersectObject(beam, false)[0]; if (hit) return hit.face.normal.clone(); } return null; };
  await b.mount.spawnHorse(); b.mount.horse.pos.set(0, 0, 0); b.mount.horse.yaw = 0; b.mount.mount(); for (let i = 0; i < 300; i++) { b.mount.gait = Math.max(b.mount.gait, 2); b.mount.drive(1 / 30, { mag: 1 }); }
  check('a low beam stops the rider before his head', b.mount.horse.pos.z < 5.8 && b.mount.horse.pos.z > 4.5, b.mount.horse.pos.z); check('a man on foot goes under it', !b.wallAhead(V(0, 0, 5), V(0, 0, 1), 1));
}
// ---- 5d: Settings > Riding camera
{
  const look = (swing) => {
    const h = { state: { camYaw: 1, yaw: 0, view: 'follow' }, c: { tune: swing === undefined ? {} : { swing } }, mount: { riding: true, horse: { speed: 6 }, seat: () => ({ yaw: 0 }) }, bow: {}, moves: {} };
    const v = new View(h); for (let i = 0; i < 30; i++) v.update(1 / 30); return h.state.camYaw;
  };
  const on = look(), slow = look(0.35), off = look(0); check('riding camera: On swings back behind the horse, Slow does it slower, Off leaves the look alone', on < 0.2 && slow > on + 0.2 && slow < 1 && off === 1, { on, slow, off });
}
// ---- 6: the aim and cutscene cameras
{
  const wall = box(0, -1, 20, 0.4); const g = { solidsAt: () => [wall], world: { heightAt: () => 0 } };
  const c = camClear(g, V(0, 1.6, 0), V(0, 1.6, -1.9)); check('a wall 0.8 m behind him: the aim camera stays on his side of it', c.z > -0.8 && c.z < -0.25, c);
  check('nothing behind him: the camera keeps its distance', Math.abs(camClear(g, V(0, 1.6, 5), V(0, 1.6, 3.1)).z - 3.1) < 1e-6);
  { // the watch's men are near and fight him, but no tactics lead them: the sword that came out stays out
    const w = { drawn: false, current: null, selected: 'sword', waist: 'sword', back: null, def: { lethal: true }, carried: () => true, choose(id) { this.drawn = true; this.current = id; return true; }, holster() { this.drawn = false; } };
    const h = { weapons: w, said: [], say(k) { this.said.push(k); }, mount: {}, moves: {}, carry: {}, melee: {}, bow: {} }, t = { h, g: {}, log: [], calmT: 0, noKill: () => false }, run = (near, any, s) => { for (let i = 0; i < s * 10; i++) Tactics.prototype.autoDraw.call(t, near, any, 0.1); };
    run(true, false, 20); check('a fight with the watch: the sword comes out once and stays out', w.drawn && h.said.length === 1, h.said);
    run(false, false, 6); check('the fight is over: it is put away', !w.drawn && h.said.length === 2, h.said); }
  // a group shown by one body: the two men put beside it fight, and so does the body itself (it stands for all the others), but not what is only to be scared off or has its own task
  { const run = (task, params) => { const body = { npcId: 'npc_a', pos: new THREE.Vector3(9, 0, 0), task }, npcs = new Map(); const g = { npcs, sys: { defeatEntities: () => [body], isProp: () => false, moveThing() {} }, heroF0: () => new THREE.Vector3(), spawnNpc: (r) => { npcs.set(r.entityId, {}); return r.entityId; }, onGround: (v) => v, free: (v) => v };
      Twists.prototype.reinforce.call({ g }, { id: 'o', target: 'npc_a', count: 12, params }); return [body.task, npcs.size]; };
    const r = { plain: run(null), flees: run('flee'), scared: run(null, { scare_only: true }) };
    check('twelve foes shown by one body: that body fights too, not only the two beside it; one that flees or is only to be scared off does not', r.plain[0] === 'fight_player' && r.plain[1] === 2 && r.flees[0] === 'flee' && r.scared[0] === null, r);
    // the hero's own man of the same kind (patti, chapter 15) stays his friend, and the men sent beside the foes look like the foes
    const body = (id, task) => ({ npcId: 'npc_a', model: id, pos: new THREE.Vector3(9, 0, 0), task }), friend = body('friend', null), foe = body('foe', 'fight_player'), looks = [], npcs = new Map();
    Twists.prototype.reinforce.call({ g: { npcs, sys: { defeatEntities: () => [friend, foe], isProp: () => false, moveThing() {} }, heroF0: () => new THREE.Vector3(), spawnNpc: (q) => { looks.push(q.model); npcs.set(q.entityId, {}); return q.entityId; }, onGround: (v) => v, free: (v) => v } }, { id: 'o', target: 'npc_a', count: 10 });
    check("the hero's own man of the same name as the foes does not turn on him, and the foes' help looks like them", friend.task === null && looks.length === 2 && looks.every((x) => x === 'foe'), [friend.task, looks]);
    const kind = (npcId, localId, model) => Tactics.prototype.kindOf.call({ g: null }, { npcId, localId, model }), k = [kind('npc_x_panchala_footman', 'obj_driver_hunters', 'soldier'), kind('npc_x_slave_catcher', 'hunter_1', 'guard'), kind('npc_s_hunter', 'hunters', 'forest_tracker'), kind('npc_s_archer', 'pandava_skirmish', 'pandava_archers_x10'),
      kind('npc_x_kuru_standard_bearer', 'obj_kuru_standard', 'soldier'), kind('npc_s_elephant_crew', 'malava_guard', 'malava_foot_x10'), kind('npc_s_ashvapala', 'obj_chedi_grooms', 'suta'), kind('npc_x_dasyu', 'dasyus', 'bandit'), kind('npc_x_job_dasyu'), kind('npc_x_kichaka_kinsman', 'upakichakas', 'warrior_band_x12')];
    check('who hunts a driver or slaves is no bowman; a hunter and an archer are; nor is a bearer a bear, a groom a rider, a robber a champion', k.join() === 'soldier,soldier,archer,archer,soldier,soldier,bandit,bandit,champion,soldier', k); }
  // a charging rider is heard, from where he is; one who only rides round the hero is not
  { const run = (state) => { const heard = [], n = { tac: { state }, pos: new THREE.Vector3(12, 0, 0), speed: 8 }, ctl = { mount: {}, game: { npcs: new Map([[1, n]]), sceneOf: (p) => p.clone() } };
      const H = new Hooves({ c: { ctl: () => ctl, world: () => null }, voices: [], play: (name, o) => heard.push([name, o.pos.x]) }); for (let i = 0; i < 30; i++) H.update(0.05); return heard; };
    const r = { charge: run('charge'), ride: run('ride') }; check('a rider who charges is heard coming, from his side', r.charge.length > 4 && r.charge.every(([k, x]) => /^hoof_/.test(k) && x === 12) && r.ride.length === 0, [r.charge.length, r.ride.length]); }
  // the time between two charges: the goal's own; else 6 s (Easy 9, Hard 4.5) for three riders or more, none for one or two
  const pauseOf = (diff, def, riders = 0) => Tactics.prototype.chargePause.call({ diff, g: { sys: { activeDefeat: () => (def ? [{ def: { id: 'o', ...def } }] : []), foes: () => Array.from({ length: riders }, () => ({ tac: { kind: 'rider' } })) } } }, { hostileFor: def ? 'o' : undefined });
  { const own = (s) => ({ count: 8, params: { charge_every_s: s } }), r = [...['normal', 'easy', 'hard'].map((d) => pauseOf(d, own(8))), ...['normal', 'easy', 'hard'].map((d) => pauseOf(d, { count: 3 })), pauseOf('normal', null, 3), pauseOf('normal', null, 2), pauseOf('normal', { count: 2 }), pauseOf('normal', own(0))];
    check('three riders or more leave 6 s between their charges (Easy 9, Hard 4.5), in free roam too; what the goal says goes before; one or two as before', r.join() === '8,12,6,6,9,4.5,6,0,0,0', r); }
  // nobody fights on into a talk or a scene: in a stage with no goal to defeat them, who fights the hero is told to stop when
  // (an action for "grove_men" reaches grove_men_1 and _2: entitiesFor in mission.js)
  // the next stage begins with one (the robbers of the wounded traveller struck him while he read the letter)
  { const open = [], TALK = ['watch_cutscene', 'choose', 'talk_to', 'recite', 'wait']; let seen = 0;
    for (const f of readdirSync('../game/missions').filter((x) => x.endsWith('.json'))) { const d = JSON.parse(readFileSync('../game/missions/' + f, 'utf8')); if (!d.stages) continue;
      for (const s of d.stages) { if (s.objectives.some((o) => o.type === 'defeat' && !o.optional)) continue; const en = s.on_enter || [], fight = en.filter((x) => x.task === 'fight_player').map((x) => x.id); if (!fight.length) continue;
        for (const n of [s.next].flat().map((x) => (x && x.goto) || x)) { const t = d.stages.find((x) => x.id === n); if (!t || !TALK.includes(t.objectives[0].type)) continue; seen++;
          for (const id of fight) if (![...(s.on_exit || []), ...(t.on_enter || [])].some((x) => (x.id === id || String(x.id).startsWith(id + '_') || id.startsWith(x.id + '_')) && ['set_npc_task', 'despawn', 'spawn_npc'].includes(x.do))) open.push(`${d.id}/${s.id} > ${n}: ${id}`); } } }
    check('nobody fights on into a talk or a scene (told to stop when it begins)', !open.length && seen >= 15, [seen, open]); }
  // and who ran from the fight is gone when nobody sees him; not one whom anything to come names, in whatever word
  { const run = (more, seen, z, talk = [], now = {}, def = {}) => { const gone = [], n = { id: 'a', localId: 'rob_1', group: 'rob', npcId: 'npc_robber', task: 'flee', tac: {}, pos: V(0, 0, z) }; let steps = 0;
      const stages = [{ id: 's', on_enter: [{ do: 'set_npc_task', id: 'rob_1', task: 'flee' }], ...now }, ...more], sys = Object.create(MissionWorld.prototype); Object.assign(sys, { dangers: { round: () => false }, ways: { fleeTo: () => V() }, step: () => { steps++; }, isFoe: () => false, passengerOf: () => null });
      sys.g = { leavers: { seen: () => seen }, despawnNpc: (id) => gone.push(id), runner: { ctx: { stageId: 's', stagesReached: new Set(['s']), def: { stages, dialogue: talk, cleanup: [{ do: 'despawn', id: 'rob_1' }], ...def } } } };
      sys.npcTask(n, V(), 0.1); return gone.length ? 'gone' : steps ? 'runs' : 'stands'; };
    const later = (o) => run([{ id: 't', ...o }], false, 50), goal = (o) => later({ objectives: [o] });
    const goes = [run([], false, 30), run([], true, 95), later({ on_enter: [{ do: 'spawn_npc', id: 'rob_9', npc: 'npc_robber' }] }), run([], false, 50, [{ id: 'c_old', lines: [{ speaker: 'npc_robber' }] }])], runs = [run([], true, 60), run([], false, 10)];
    const stays = [later({ on_enter: [{ do: 'set_npc_task', id: 'rob_1' }] }), goal({ type: 'talk_to', target: 'rob_1' }), goal({ type: 'defeat', target: 'npc_robber' }), goal({ type: 'reach_unseen', params: { watchers: ['x', 'rob'] } }), later({ fail: [{ when: { entity: 'rob_1' } }] }),
      run([], false, 50, [{ id: 'c', choices: [{ effects: [{ id: 'rob' }] }] }]), run([{ id: 't', on_enter: [{ do: 'play_dialogue', conversation: 'c' }] }], false, 50, [{ id: 'c', lines: [{ speaker: 'npc_robber' }] }]),
      run([], false, 50, [], { objectives: [{ type: 'follow', target: 'rob_1' }] }), run([], false, 50, [], { fail: [{ when: { with: 'rob_1' } }] }), run([], false, 50, [], {}, { global_fail: [{ when: { entity: 'rob_1' } }] })];
    check('who ran from a fight that is over runs on and is gone when nobody sees him; one whom the mission still names stays', goes.every((x) => x === 'gone') && runs.every((x) => x === 'runs') && stays.every((x) => x === 'stands'), { goes, runs, stays }); }
  // "Drive them off" and they flee: they stay till he is near, run, and are driven off at 30 m, unseen for 5 s, or after 60 m with him behind
  // them; each counts for all the men he stands for; who is to be caught (params.must_catch) never counts by running
  { const run = (d0, hero, seen = true, more = {}, count = 2, max = 60) => { const at = V(), n = { id: 'a', npcId: 'npc_l', task: 'flee', pos: V(0, 0, d0) }, o = { n: 0, state: 'active', def: { id: 'g', type: 'defeat', target: 'npc_l', count, ...more } }; let downs = 0, t = 0, gone = false;
      const sys = Object.create(MissionWorld.prototype); Object.assign(sys, { dangers: { round: () => false }, ways: { fleeTo: (x, h) => x.pos.clone().add(x.pos.clone().sub(h).normalize().multiplyScalar(5)) }, step: (x, to, dt, v) => x.pos.add(to.clone().sub(x.pos).normalize().multiplyScalar(v * dt)), passengerOf: () => null, defeatEntities: () => [n], activeDefeat: () => [o], wantedLater: () => false });
      sys.g = { leavers: { seen: () => seen }, despawnNpc: () => { gone = true; }, bus: { emit: (e, x) => { if (e === 'NpcDown' && x.fled) { downs++; o.n++; } } }, runner: { ctx: { stageId: 's' } } };
      for (; t < max && !downs; t += 0.1) { hero(at, n, t); sys.npcTask(n, at, 0.1); } const when = Math.round(t), z = n.pos.z; for (let k = 0; k < 400 && !gone; k++) sys.npcTask(n, at, 0.1); return { downs, when, z: Math.round(z), gone: gone || n.pos.z > z + 5 }; };
    const still = () => {}, behind = (h, n) => { if (n.pos.z - h.z > 3) h.z = n.pos.z - 3; }, come = (h, n, t) => { h.z = Math.min(t * 3, 40); };
    const r = { waits: run(40, still), stands: run(8, still), behind: run(8, behind), unseen: run(9, (h, n, t) => { h.z = Math.min(t * 3.5, 200); }, false), comes: run(40, come), four: run(8, still, true, {}, 4), caught: run(8, behind, true, { params: { must_catch: true } }), far: run(8, still, true, { params: { must_catch: true } }) };
    check('who is to be driven off waits till the hero is near, runs, and counts at 30 m, unseen, or after 60 m; he runs on out of sight; who is to be caught does not count so soon',
      r.waits.downs === 0 && r.stands.downs === 2 && r.stands.z >= 30 && r.stands.z < 32 && r.stands.gone && r.behind.downs === 2 && r.behind.when < 25 && r.unseen.downs === 2 && r.unseen.when <= 7 && r.comes.downs === 2 && r.four.downs === 4 && r.caught.when >= 60 && r.far.downs === 0, r); }
  { const posed = (task, mounted) => { let n = 0; const T = Object.create(Tactics.prototype); T.h = { game: { npcs: new Map([['a', { task, rig: {}, tac: { state: 'windup', K: {}, mounted } }]]) } }; T.poseOf = () => { n++; return null; }; T.pose(); return n; };
    const r = [posed('fight_player'), posed('idle'), posed('flee')]; check('told to stop or to run, he does not hold his blow raised', r.join() === '1,0,0', r); }
  { const hands = (tac, props) => { let got = null; const A = Object.create(Acting.prototype); A.counts = { acts: {} }; A.props = (n, w) => { got = [w.R || '-', w.L || '-'].join('+'); };
      const n = { act: { props: {} }, role: { act: 'hold_weapon', props }, rig: { root: { traverse: () => {} } }, tac }; A.begin(n, 'fight'); return got; };
    const K = { weapon: 'sword' }, r = [hands(null, { R: 'sword', L: 'shield' }), hands({ dressed: true, blade: {}, shield: {}, K }, { R: 'sword', L: 'shield' }), hands({ dressed: true, blade: {}, K }, { R: 'sword', L: 'shield' })];
    const bow = hands({ dressed: true, bow: {}, K: { weapon: 'bow' } }, { L: 'bow' }), torch = { dressed: true, blade: {}, K }, seen = [];
    for (const act of ['fight', 'idle', 'fight']) { const A = Object.create(Acting.prototype); A.counts = { acts: {} }; A.props = (n, w) => seen.push((w.R || '-') + (torch.blade.visible ? '/sword' : '')); A.begin({ act: { props: {} }, role: { act: 'idle', props: { R: 'torch' } }, rig: { root: { traverse: () => {} } }, tac: torch }, act); }
    check('a foe has one sword in his fist, one shield, one bow: those of the fight; with a torch in that hand the sword is away', r.join() === 'sword+shield,-+-,-+shield' && bow === '-+-' && seen.join() === '-/sword,torch,-/sword', [r, bow, seen]); }
  { const own = { isMesh: true, visible: true, name: 'spear', material: { name: 'SpearWood_glb' }, userData: {} }, A = Object.create(Acting.prototype), seen = []; A.counts = { acts: {} }; A.props = (x, w) => { x.act.props = { R: w.R ? { id: w.R } : null }; };
    const n = { act: { props: {} }, role: { act: 'hold_weapon', props: { R: 'sword' } }, rig: { root: { traverse: (f) => f(own) } } }; for (const act of ['idle', 'pray', 'hold_weapon']) { A.begin(n, act); seen.push(own.visible); }
    const far = { hide: [own], mesh: { visible: true } }; n.rig.far = far; setDetail({ far }, false); setDetail({ far }, true); seen.push(own.visible); A.begin(n, 'pray'); setDetail({ far }, false); setDetail({ far }, true); seen.push(own.visible);
    check('a guard whose body has a spear in its hand puts it away while he holds a sword, also when he was far off meanwhile', seen.join() === 'false,true,false,false,true', seen); }
  // a fault in one part of a step: the rest of the step goes on, and the fault is told once (game/go_on.js)
  { const told = [], bad = () => { throw new Error('a man without a body'); }; let after = 0; for (let i = 0; i < 5; i++) { goOn(bad, (e) => told.push(e.message)); goOn(() => after++, () => {}); }
    check('a fault in one part of a step does not stop the loop, and is told once', after === 5 && told.length === 1, { after, told }); }
  // the game's first step: who follows him has a place in the row before the headway guard is there (it threw in every step, and the game stood still for good)
  { const sys = Object.create(MissionWorld.prototype), men = ['a', 'b'].map((id) => ({ id, rig: null, escort: true, pos: V(9, 0, 0) })); sys.g = { solid: { on: true }, state: { yaw: 0 }, npcs: new Map(men.map((n) => [n.id, n])) }; let r; try { r = men.map((n) => sys.followSpot(n, V(0, 0, 0)).x); } catch (e) { r = String(e).slice(0, 90); }
    check('the first step of the game with somebody at his side: they walk in their row', Array.isArray(r) && r[0] !== r[1], r); }
  // a fight without killing: the men the page sends beside a group's body (extraFor) are of the same goal, the sword kills none of them either
  { const play = (params, extraFor, type = 'defeat') => { const own = { id: 'm1', localId: 'mob', npcId: 'a', hp: 10, pos: V(0, 0, 0) }, more = { id: 'm2', localId: 'mob', npcId: 'a', hp: 10, extraFor, pos: V(1, 0, 0) }, told = [], sys = Object.create(MissionWorld.prototype);
      sys.g = { bus: { emit: (k, e) => { if (k === 'NpcDown') told.push(e.killed); } }, c: {}, npcs: new Map([['m1', own], ['m2', more]]), props: new Map() }; sys.entities = (id) => (id === 'mob' ? [own] : []); Object.defineProperty(sys, 'ctx', { value: { runner: { tracker: { active: [{ state: 'active', n: 0, def: { id: 'riot', type, target: 'mob', count: 2, params } }] } } } });
      sys.damage(more, 99, true, true); sys.damage(own, 99, true, true); return told.join(); };
    const r = [play({ nonlethal: true }, 'riot'), play({}, 'riot'), play({ nonlethal: true }, 'other'), play({ nonlethal: true }, undefined, 'defend'), play({}, undefined, 'defend')];
    check('a fight without killing: the sword kills neither the body of the group nor the men beside it, nor who comes to a door he guards', r.join(' ') === 'false,false true,true true,false false,false true,true', r); }
  // the crocodile at the ford (params.threat of a defend goal): beaten off it goes back to where it came from, and comes again; struck to kill it dies
  { const play = (dmg, lethal, name) => { const n = { id: 'm', localId: 'mug', npcId: 'npc_mug', hp: 80, maxHp: 80, task: 'fight_player', pos: V(0, 0, 0), den: V(0, 0, -20), tac: { state: 'windup', engaged: true } }, sys = Object.create(MissionWorld.prototype);
      const o = { state: 'active', def: { id: 'keep', type: 'defend', params: { threat: name } } }, run = { tracker: { active: [o] }, dialogue: {} }, g = { bus: { emit() {} }, runner: { ctx: null }, c: {}, npcs: new Map([['m', n]]), props: new Map() };
      Object.assign(sys, { g, dangers: { round: () => false }, passengerOf: () => false, entities: (id) => (id === 'mug' ? [n] : []), step: (x, to, dt, v) => { const d = to.clone().sub(x.pos); x.pos.add(d.clampLength(0, v * dt)); } }); Object.defineProperty(sys, 'ctx', { value: { runner: run, stageId: 's' } });
      const seen = []; for (let i = 0; i < 4 && n.task; i++) sys.damage(n, dmg, true, lethal); seen.push(n.dead ? 'dead' : n.down ? 'down' : n.task || 'off'); if (n.task || n.down) return seen.join(); let t = 0, far = 0; for (; t < 30 && !n.task; t += 0.1) { sys.npcTask(n, V(0, 0, 1), 0.1); far = Math.min(far, n.pos.z); } seen.push(far < -18, t > 6 && t < 16, n.task, n.hp); return seen.join(); };
    const r = [play(25, false, 'mug'), play(25, true, 'mug'), play(90, true, 'mug'), play(25, false, 'other')];
    check('the crocodile he keeps off goes back into the river and comes again; one blow to kill kills it', r[0] === 'off,true,true,fight_player,80' && r[1] === r[0] && r[2] === 'dead' && r[3] === 'down', r); }
  // how many strike at once: the goal's own number, one more on Hard; the real tick gives no more turns than that
  { const turns = (params) => { const men = Array.from({ length: 6 }, (_, i) => ({ id: 'm' + i, pos: V(Math.sin(i) * 3, 0, Math.cos(i) * 3), task: 'fight_player', tac: { engaged: true, state: 'circle', kind: 'soldier', cd: 0, waitT: 0, d: 3, band: 'b', K: {} } }));
      const g = { npcs: new Map(men.map((m) => [m.id, m])), army: { on: true, state: 'clash' }, heroF0: () => V(), sceneOf: (x) => x.clone(), runner: { ctx: { def: { id: 'ch14_x' } } }, sys: { foes: () => men, activeDefeat: () => [{ def: { id: 'o', params } }] } };
      const h = { state: { camYaw: 0, yaw: 0, pos: V() }, moves: { bala: 99, crouch: false }, melee: { flinch: 1, attack: null }, w: (k) => k, toast() {}, say() {} };
      h.game = g; const T = new Tactics(h); T.pickLeader = T.hint = () => {}; for (let i = 0; i < 5; i++) T.tick(0.1); return men.filter((m) => m.tac.token).length; };
    const cap = (diff) => Tactics.prototype.strikesCap.call({ diff, g: { sys: { activeDefeat: () => [{ def: { params: { strikes_at_once: 2 } } }] } } });
    const r = [turns({}), turns({ strikes_at_once: 1 }), cap('easy'), cap('normal'), cap('hard')]; { const d = (diff, on) => { const T = { diff, g: { sys: { activeDefeat: () => [] }, runner: { ctx: {}, tracker: { active: [{ state: on ? 'active' : 'done', def: { type: 'drive_chariot', params: { strikes_at_once: 1 } } }] } } }, driveCap: Tactics.prototype.driveCap, tier: () => 2 }; return `${T.driveCap()}/${Tactics.prototype.strikesCap.call(T)}`; }; const q = [d('normal', true), d('hard', true), d('normal', false)]; check('a drive through a battle says itself how many strike and shoot at once, one more on Hard', q.join() === '1/1,2/2,99/2', q); }
    check('from chapter 10 on two strike at once, where four came at a reeling hero; a fight that says its own number has that; one more on Hard', r.join() === '2,1,2,2,3', r); }
  // a goal in waves (wave_of 6 of twelve, three bodies): the last of a wave down, nobody comes for 5 s, then all three at once
  { const wave = (params) => { const men = Array.from({ length: 3 }, (_, i) => ({ id: 'm' + i, pos: V(i * 2 - 2, 0, 2), hp: 100, task: 'fight_player' })), o = { n: 0, def: { id: 'o', count: 12, params } }, seen = [], hero = V();
      const g = { npcs: new Map(men.map((m) => [m.id, m])), heroF0: () => hero.clone(), sceneOf: (x) => x.clone(), onGround: (x) => x, free: (x) => x, world: { heightAt: () => 0 }, solid: { on: true }, runner: { ctx: { def: { id: 'ch16_x' } } },
        sys: { heroHp: 100, foes: () => men, defeatEntities: () => men, activeDefeat: () => [o], moveThing: (x, to) => x.pos.copy(to), step: (x, to, dt, v) => { const L = to.clone().sub(x.pos).setY(0); if (L.length() > 0.1) x.pos.add(L.setLength(Math.min(L.length(), v * dt))); } } };
      const h = { state: { camYaw: 0, yaw: 0, pos: V() }, moves: { bala: 99, crouch: false }, melee: { flinch: 0, attack: null, log: [] }, w: (k) => k, toast() {}, say() {}, heal() {}, game: g, ready: true }; const T = new Tactics(h); T.pickLeader = T.hint = T.say = () => {}; let calm = 0, most = 0;
      for (const m of men) { T.init(m); m.tac.engaged = true; m.tac.state = 'circle'; } const step = () => { T.tick(0.05); for (const m of men) { m.tac.token = false; if (m.tac.state === 'approach') m.tac.state = 'circle'; if (['relieve', 'idle'].includes(m.tac.state) || m.waits) T.drive(m, hero, 0.05); } };
      for (let k = 0; k < 6; k++) { for (let i = 0; i < 40; i++) step(); const m = men.find((x) => x.tac.state === 'circle' && !x.waits); if (!m) return ['nobody comes', k]; o.n++; T.restand(m); seen.push(men.filter((x) => x.waits || x.tac.hold).length); }
      for (; calm < 40 && !men.some((x) => !x.waits && x.tac.state === 'circle'); calm += 0.05) { step(); most = Math.max(most, ...men.filter((x) => x.waits).map((x) => x.pos.length())); }
      return [seen.join(''), Math.round(calm), men.filter((x) => !x.waits && x.tac.state === 'circle').length, Math.round(most)]; };
    const w = wave({ wave_of: 6 }), no = wave({}); check('a fight in waves: who fell last waits at the side, 5 s of rest, then all come together; without waves the next man comes at once', w[0] === '000123' && w[1] === 5 && w[2] === 3 && w[3] >= 14 && no[0] === '000000' && no[1] <= 2, [w, no]); }
  // who waits at the side joins in when the others are on him
  { const hero = V(), man = (x, z) => ({ pos: V(x, 0, z), task: 'fight_player' }), out = man(0, 0.5), foot = man(0, 20), foes = [foot, out], bus = { on() {} };
    const g = { bus, npcs: new Map(), runner: { state: 'stage' }, heroF0: () => hero.clone(), onGround: (v) => v, free: (v) => v, sys: { foes: () => foes, defeatEntities: () => [out], isProp: () => false, moveThing: (x, to) => x.pos.copy(to) } };
    const T = new Twists(g); T.started({ id: 'o', type: 'defeat', target: 'x', count: 1, params: { comes_after_s: 10, comes_side_m: 18 } }); const d = out.pos.length(), side = Math.abs(out.pos.x), first = out.waits; const run = (s) => { for (let i = 0; i < s * 10; i++) T.tick(0.1); };
    run(5); const far = out.waits; foot.pos.set(0, 0, 3); run(9); const near = out.waits; run(1.5); check('an outrider who joins later waits 18 m off at the side of the others, and comes 10 s after the first footman is on him', d > 17 && d < 19 && side > 11 && !!first && !!far && !!near && !out.waits, [d, side, first, far, near, out.waits]);
    const foot2 = { state: 'active', n: 0, def: { id: 'foot' } }; g.sys.activeDefeat = () => [foot2]; T.started({ id: 'p', type: 'defeat', target: 'x', count: 1, params: { comes_after_felled: 6 } }); foot2.n = 5; run(40); const five = out.waits; foot2.n = 6; run(0.1); check('or when six of the footmen have fallen', !!five && !out.waits, [five, out.waits]);
    const still = { waits: { at: V(0, 0, 25), along: V(1, 0, 0), first: true }, pos: V(0, 0, 25), tac: { K: {}, state: 'idle', t: 0, cd: 0 } }, me = Object.create(Tactics.prototype); let said = 0, wide = 0, close = 99;
    for (const [k, value] of Object.entries({ D: {}, g: { sys: { heroHp: 100, step: (n, to, dt, v) => { n.speed = v; n.pos.add(to.clone().sub(n.pos).setLength(v * dt)); } } }, h: { ready: true }, say: () => said++ })) Object.defineProperty(me, k, { value });
    for (let i = 0; i < 400; i++) { me.drive(still, hero, 0.05); wide = Math.max(wide, Math.abs(still.pos.x)); close = Math.min(close, still.pos.length()); } check('until then he walks up and down there, says why, and keeps out of the fight', wide > 2 && wide < 3.5 && close > 24 && said === 2 && !still.tac.engaged, [wide, close, said]); }
  // the next man of a group beside a wall: the free place on that side lies 4 m from the hero, he comes from the other
  { const at = (x, z) => new THREE.Vector3(x, 0, z), hero = at(0, 0), n = { pos: at(0, 2) }, me = { g: { free: (q) => (q.x < 0 ? q.clone().setLength(4) : q) } }; let near = 99;
    for (let i = 0; i < 300; i++) near = Math.min(near, Tactics.prototype.nextAt.call(me, n, hero).length()); check('beside a wall the next man of a group still comes in from 6 m or more', near >= 6, near); }
  { const e = new EaveDrop(); let y = 0; for (let i = 0; i < 90; i++) y = e.update(0.06, 1.4, 1 / 30); check('close under an eave the camera sinks until there is air over it', y > 0.8 && y < 0.95, y);
    for (let i = 0; i < 90; i++) y = e.update(0.06, 0.3, 1 / 30); check('but not under his chest', Math.abs(y - 0.3) < 0.01, y);
    for (let i = 0; i < 90; i++) y = e.update(Infinity, 1.4, 1 / 30); check('in the open it is where it was', y === 0, y); }
  // every group fight of the game, by its file: who is counted among the foes but has no order to fight him.  All others fight or are the
  // hero's friends of the same kind: in chapter 15 he had to fell his own man ("patti") to get the ten, and stood there for ever at seven
  { const WHY = { 'ch12_the_night_watch/block_gate kin_a': 'he stands at the pyre, a later stage', 'ch12_the_night_watch/block_gate kin_b': 'he stands at the pyre, a later stage', 'ch12_the_night_watch/block_gate kin_c': 'he stands at the pyre, a later stage', 'ch08_the_western_march/the_gate_watch wall_watch': 'a watch to be surprised', 'ch08_the_western_march/the_gate_watch gate_watch': 'a watch to be surprised',
      'ch08_the_western_march/storm_gate wall_watch': 'a watch, struck where it stands', 'ch08_the_western_march/storm_gate gate_watch': 'a watch, struck where it stands', 'side_w_midwife/thieves robber_2': 'he runs away', 'side_w_midwife/door robber_2': 'he runs away' }, odd = [], calm = [], seen = new Set();
    for (const f of readdirSync(new URL('../game/missions/', import.meta.url))) {
      if (!f.endsWith('.json')) continue; const d = JSON.parse(readFileSync(new URL('../game/missions/' + f, import.meta.url), 'utf8')); if (!d.stages) continue; const who = new Map();
      const walk = (o) => { if (!o || typeof o !== 'object') return; if (o.do === 'spawn_npc') { if (!who.has(o.id)) who.set(o.id, { npc: o.npc, tasks: new Set() }); who.get(o.id).tasks.add(o.task); } if (o.do === 'set_npc_task' && who.has(o.id)) who.get(o.id).tasks.add(o.task); Object.values(o).forEach(walk); }; walk(d);
      for (const s of d.stages) for (const o of s.objectives || []) { if (o.type !== 'defeat') continue; const b = [...who].filter(([id, x]) => id === o.target || x.npc === o.target), fights = b.filter(([, x]) => x.tasks.has('fight_player')); if (!fights.length) { if ((o.count || 1) > 1 && ((o.params || {}).scare_only || b.some(([, x]) => x.tasks.has('flee')))) calm.push(`${f.slice(0, -5)}/${s.id} ${o.target}`); continue; }
        for (const [id, x] of b) if (!x.tasks.has('fight_player')) { const k = `${f.slice(0, -5)}/${s.id} ${id}`; if (WHY[k]) seen.add(k); else odd.push(k); } } }
    // a whole group that does not fight: these five, each for its reason
    const CALM = { 'ch14_the_idle_chariot/the_field npc_x_field_looter': 'looters of the dead: they run from him', 'ch16_the_search_at_the_lake_k/reeds npc_s_hunter': 'the hunters who saw the king run for their reward: caught or let go, they never fight', 'ch17_the_last_chariot/to_lake npc_jackal': 'jackals: driven off, not killed',
      'side_job_water_after_sunset/jackal_go npc_jackal': 'jackals: driven off, not killed', 'side_re_deer_on_the_field/see npc_jackal': 'dogs at a deer: driven off, not killed' };
    check('a group that is only driven off or runs: the five that are meant so', calm.sort().join() === Object.keys(CALM).sort().join(), calm);
    check('no friend of the hero is counted among the foes of a fight', !odd.length && seen.size === Object.keys(WHY).length, { odd, gone: Object.keys(WHY).filter((k) => !seen.has(k)) }); }
  // what every foe of every mission is (foe_kind.js), printed; whoever is not a soldier or a robber stands in this list: a new mission's foe who
  // is taken for a beast, a rider, a bowman or a champion by a word of his name is seen here
  { const LIST = readFileSync(new URL('./foe_kinds.txt', import.meta.url), 'utf8').split('\n').filter(Boolean), kinds = new Map(), pace = [];
    for (const f of readdirSync(new URL('../game/missions/', import.meta.url)).sort()) {
      if (!f.endsWith('.json')) continue; const d = JSON.parse(readFileSync(new URL('../game/missions/' + f, import.meta.url), 'utf8')); if (!d.stages) continue; const who = new Map(), hit = new Set();
      const walk = (o) => { if (!o || typeof o !== 'object') return; if (o.do === 'spawn_npc') who.set(o.id, o); if ((o.do === 'spawn_npc' || o.do === 'set_npc_task') && o.task === 'fight_player') hit.add(o.id); Object.values(o).forEach(walk); }; walk(d);
      for (const s of d.stages) for (const o of s.objectives || []) if (o.type === 'defeat') { const b = [...who].filter(([id, x]) => id === o.target || x.npc === o.target); if (!b.length) who.set(o.target, { id: o.target }), hit.add(o.target); for (const [id, x] of b) { hit.add(id);
        if (foeKind(x.npc, id, x.model) === 'rider' && (o.count || 1) >= 3 && !(o.params && 'charge_every_s' in o.params) && pauseOf('normal', { ...o, id: 'o' }) < 6) pace.push(f + '/' + s.id); } }
      for (const id of hit) { const x = who.get(id) || { id }; const t = [x.npc, id, x.model].filter(Boolean).join(' '), k = foeKind(x.npc, id, x.model) || 'robber'; kinds.set(`${k}: ${t}`, true); } }
    const all = [...kinds.keys()].sort(); for (const l of all) console.log('  ' + l); const odd = all.filter((l) => !/^(soldier|robber):/.test(l));
    check('every foe who is a beast, a rider, a bowman or a champion is meant to be one (foe_kinds.txt)', odd.length > 20 && !odd.some((l) => !LIST.includes(l)) && !LIST.some((l) => !odd.includes(l)), { new: odd.filter((l) => !LIST.includes(l)), gone: LIST.filter((l) => !odd.includes(l)) });
    check('no group of riders in any mission charges faster than every 6 s without its file saying so', !pace.length, pace); }
  // the night drive of chapter 13: three riders at the end of the drive
  { let down = 0; const stage = { objectives: [{ id: 'drive', type: 'drive_chariot' }, { id: 'riders', type: 'defeat' }] }, g = { npcs: new Map(), props: new Map(), root: { remove() {} }, c: { heroControls: { mount: { driving: true, leaveChariot() { down++; return true; } } } } };
    stepDownForFight(g, stage.objectives[1], stage); const onTheWay = down;
    try { MissionWorld.prototype.onObjectiveEnd.call({ g, ctx: { stage }, loads: { end() {} }, pickups: [], activeDefeat: () => [{ def: stage.objectives[1] }] }, { objectiveId: 'drive', type: 'drive_chariot' }); } catch { /* (the rest of it is of no matter here) */ }
    check('a drive with a fight at its end: he stays on the chariot on the way, and steps down when he is there', onTheWay === 0 && down === 1, [onTheWay, down]); }
  check('never under the ground', camClear({ ...g, solidsAt: () => [] }, V(0, 1.6, 0), V(0, -1, 2)).y >= 0.3);
}
{
  const obj = { visible: true }, n = new NearHide(), cam = (z) => ({ position: V(0, 1.6, z) }), head = V(0, 1.6, 0);
  n.update(obj, head, cam(4)); const a = obj.visible; n.update(obj, head, cam(0.6)); const b = obj.visible; n.update(obj, head, cam(0.93)); const c = obj.visible; n.update(obj, head, cam(1.1)); const d = obj.visible;
  check('back to a wall: his back does not fill the picture, and he does not flicker', a && !b && !c && d, [a, b, c, d]);
  n.update(obj, head, cam(0.5)); n.update(obj, head, cam(0.5), true); check('a menu or his own eyes: he is given back', obj.visible === true);
  check('a camera is never under the water', camClear({ solidsAt: () => [], world: { heightAt: () => -2 } }, V(0, 1, 0), V(0, -1, 2)).y >= 0.85);
}
// ---- 7: nobody made before the player's eyes (the rule as the two spawners have it)
{
  const heat = readFileSync('src/game/player/heat.js', 'utf8'), enc = readFileSync('src/game/encounters.js', 'utf8'), ctl = readFileSync('src/ui/controls.js', 'utf8');
  check('the watch: a spot in plain sight is never taken', /if \(this\.inView\(q\) && this\.plain\(q\)\) continue;/.test(heat) && !/k < 10 && this\.inView/.test(heat));
  check('chance meetings: a fallback spot is one hidden by a house', /!fallback && !g\.lineOfSight\(/.test(enc));
  check('the touch stick lets go when the app is put away', /addEventListener\('blur', drop\)/.test(ctl) && /'hidden'\) drop\(\)/.test(ctl));
  // (and run: a finger is on the stick, the app goes away, no lift comes)
  const body = ctl.match(/const drop = \(\) => \{([\s\S]*?)\n    \};/); const st = { x: 0.7, y: -0.7, edge: true, on: true }, pad = { h: { input: { stick: st } }, touches: new Map([[1, {}]]), swipe: {}, home: 0, stickHome() { this.home++; } };
  if (body) new Function(body[1]).call(pad); check('... it is let go: he stands, no finger is held on, the next one is a stick again', !!body && st.x === 0 && st.y === 0 && !st.on && !st.edge && !pad.touches.size && !pad.swipe && pad.home === 1, st);
}
// ---- 8: beaten outside a mission he gets up again (player/tactics.js)
{
  const h = hero(); h.melee.flinch = 0; const sys = { heroHp: 0 }; h.heal = (n) => { sys.heroHp += n; };
  const me = { g: { sys, runner: { ctx: null } }, h, downFor: 0, log: [] }, up = (n) => { for (let i = 0; i < n; i++) Tactics.prototype.getUp.call(me, 0.1); };
  up(20); check('beaten on the road: up again with a little strength, told once', sys.heroHp === 30 && h.said.filter((x) => x === 'hero_down').length === 1, sys.heroHp);
  sys.heroHp = 0; me.g.runner.ctx = {}; up(40); check('in a mission the fail card decides, not this', sys.heroHp === 0);
}
// ---- 9: a thrown stone stops at a wall
{
  const wall = box(0, 4, 20, 0.4); const h = hero([wall]); const C = new Carry(h); h.w = (k) => k; h.toast = () => {}; h.weapons.refresh = () => {}; h.state.yaw = h.state.camYaw = 0;
  C.add('stone', V()); C.pickUp(C.things[0]); C.throw(); for (let i = 0; i < 80 && C.flying.length; i++) C.update(1 / 15);
  check('a stone thrown at a house lands on his side of it', C.things.length === 1 && C.things[0].pos.z < 3.8 && C.things[0].pos.z > 2, C.things[0] && C.things[0].pos);
}
// ---- 9b: the one he follows gets away: he is told in time, and the note goes when he is close again
{
  const seen = []; let me = { x: 0, y: 0 }; const him = { x: 0.01, y: 0 }; const bus = new Bus(); const none = () => {};
  const hud = new Proxy({ farWarning: (l) => seen.push(l) }, { get: (t, k) => t[k] ?? none });
  const hub = { bus, flags: new Map(), progress: { standing: {}, skill: {} }, hud, log: none, clock: { hour: 9 }, inventory: { count: () => 0, give: none, take: none, addNishka: none, nishka: () => 0 },
    world: { heroId: 'p_sainik', playerPosition: () => me, resolveLocation: () => ({ x: 5, y: 5 }), position: () => null, spawnProp: none, despawn: none },
    npcs: { spawn: none, setTask: none, position: () => him, isDead: () => false, wasHurtByPlayer: () => false, exists: () => true, despawn: none } };
  const def = { id: 'm', start_stage: 's', dialogue: [], stages: [{ id: 's', next: 'pass', objectives: [{ id: 'o', type: 'follow', target: 'npc_x', location: 'loc_end', hud: { en: 'Follow' }, params: { max_distance_m: 40, lost_after_s: 8 } }] }] };
  const r = new MissionRunner(hub, { m: def }); r.start('m'); const run = (s) => { for (let t = 0; t < s; t += 0.25) r.tick(0.25); };
  run(1); check('close by: no warning', seen.every((x) => x === null), seen);
  me = { x: 0.2, y: 0 }; run(3); const told = seen.filter((x) => x !== null).length; me = { x: 0, y: 0 }; run(1);
  check('too far: warned with the seconds left, gone when he is close again', told > 5 && seen.at(-1) === null && r.state === 'stage', seen.slice(-3));
  me = { x: 0.2, y: 0 }; run(9); check('left behind for good: the mission fails, and the warning is gone', r.state === 'failed' && seen.at(-1) === null, r.state);
}
// ---- 9c: the hour goes on in free play and stands still in the opening (a fight of 90 s at the gate brought the day)
{
  const run = (coldOpen) => { const g = { hour: 8, coldOpen, runner: { busy: false }, setHour(h) { this.hour = h; } }, c = Object.assign(Object.create(Campaign.prototype), { g, freeT: 0, acc: -1e9, clockBucket: null, watchNumbers() {} }); for (let t = 0; t < 100; t += 0.5) c.tick(0.5); return +g.hour.toFixed(2); };
  check('the hour goes on in free play', run(false) > 9, run(false)); check('the opening stays one night, however long the fight lasts', run(true) === 8, run(true));
}
// ---- 9d: arrows: full at the start and at Retry of a mission that gives arrows, more is kept; none left: a word and the blade
{
  const none = () => {}, any = () => new Proxy({}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : none) });
  const at = (arrows, loadout, before) => {
    const bus = new Bus(), g = { bus, flags: new Map() }, w = { arrows, own: [], horseCarries: [], refresh: none, waist: 'sword', back: 'bow' };
    const hub = { bus, flags: g.flags, progress: { standing: {}, skill: {} }, hud: any(), log: none, clock: { hour: 9 }, inventory: { count: () => 0, give: none, take: none, addNishka: none, nishka: () => 0, all: () => ({}), restore: none },
      world: { heroId: 'p_sainik', playerPosition: () => ({ x: 0, y: 0 }), resolveLocation: () => null, position: () => null, spawnProp: none, despawn: none }, npcs: { spawn: none, setTask: none, position: () => null, isDead: () => false, wasHurtByPlayer: () => false, exists: () => true, despawn: none } };
    const def = { id: 'm', start_stage: 's', dialogue: [], player: { loadout }, stages: [{ id: 's', next: 'pass', objectives: [{ id: 'o', type: 'wait', hud: { en: 'Wait' }, params: { seconds: 99 } }] }] };
    const e = Object.assign(Object.create(Economy.prototype), { g, h: { weapons: w }, kit: null, kitStr: null }); g.flags.set('econ.kit', JSON.stringify({ arrows })); e.watchQuiver();
    const r = g.runner = new MissionRunner(hub, { m: def }); r.start('m'); const start = w.arrows;
    if (before) { w.arrows = 3; e.syncKit(); r.failMission('x', 'x', false); r.retry(); }
    return [start, w.arrows, JSON.parse(g.flags.get('econ.kit')).arrows];
  };
  const a = at(4, ['item_bow_great', 'item_arrow_iron'], true), b = at(44, ['item_reed_arrows_20']), c = at(4, ['item_bow_great', 'item_spear']);
  check('a mission that gives arrows: 24 at the start and at Retry', a.join() === '24,24,24', a);
  check('who bought more keeps more', b.join() === '44,44,44', b);
  check('a mission without arrows fills nothing', c.join() === '4,4,4', c);
  const press = (main, back, arrows) => { const said = [], w = { arrows, main, back, took: null, choose(id) { this.took = id; } }, bow = Object.assign(Object.create(Bow.prototype), { h: { weapons: w, say: (k) => said.push(k), audioBow: none }, log: [], aiming: true, setAim(on) { this.aiming = on; } }); bow.startDraw(); return [w.took, said[0], !!bow.drawing, bow.aiming]; };
  const p = [press('sword', 'bow', 0), press('fists', 'spear', 0), press('fists', 'bow', 0), press('sword', 'bow', 1)];
  check('no arrow left: "No arrows left", and the sword or what he has comes out; with one arrow he draws', JSON.stringify(p) === '[["sword","no_arrows",false,false],["spear","no_arrows",false,false],["fists","no_arrows",false,false],[null,null,true,true]]' && HeroWords.en.no_arrows === 'No arrows left' && !!HeroWords.hi.no_arrows, p);
}
// ---- 9b: giving up to the watch without the money: a night in jail, and the button says so ("Pay 3 nishka (too little)" looked like a button that does nothing)
for (const lang of ['en', 'hi']) {
  let got = null; const h = Object.assign(Object.create(Heat.prototype), { level: 3, log: [], canYield: () => true, nearestGuard: () => ({}), lang: () => lang, g: { money: 1, hud: { choices(o) { got = o; }, toast() {} } } }); h.offerYield();
  check(`${lang}: no money for the fine: the answer says the night in jail, not a sum`, !!got && got[0].id === 'fine' && !/[0-9(]/.test(got[0].label) && (lang === 'en' ? /jail/ : /कारागार/).test(got[0].label), got);
}
// ---- 9c: a rock is grey-brown: with 0.3 of the light (a white wall has 0.5) the rocks of the open land were white in the sun
{ const at = (r) => { const p = Object.assign(Object.create(GreenPlace.prototype), { g: { r: 0.08, g: 0.07, b: 0.04 } }); p.rock(r); return [p.r, p.gg, p.b]; }, all = Array.from({ length: 40 }, (_, i) => at(i / 39)).flat(); check('the rocks of the open land are not white', all.every((v) => v > 0.03 && v < 0.24), [Math.min(...all), Math.max(...all)]); }
// ---- 9d: on a carter's ox cart the watch looks for an ox cart ("Seen: chariot", "On a chariot." before), on his own car for a chariot
for (const [id, chip, line] of [['cart', 'ox cart', /ox cart/], ['chariot', 'chariot', /chariot/], [undefined, 'chariot', /chariot/]]) {
  const e = Object.assign(Object.create(WatchEyes.prototype), { H: { lang: () => 'en', hero: () => ({ hero: {}, weapons: { drawn: false }, mount: { driving: true, chariot: { vehicleId: id } } }) }, t: 0, hot: [] });
  e.desc = e.look(); e.callOut(false); const last = e.queue[e.queue.length - 1].text;
  check(`the watch names what he drives (${id || 'his own car'})`, e.desc.parts[0] === chip.replace('ox ', '') && line.test(last), [e.desc, last]);
}
// ---- 10: the review keys are not the player's
check('fast review travel and the views from above need the debug view', /if \(game && !document\.body\.classList\.contains\('debug'\) && e\.code !== 'Escape'\) return;\s+if \(e\.code === 'Backquote'\)/.test(readFileSync('src/main.js', 'utf8')));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
