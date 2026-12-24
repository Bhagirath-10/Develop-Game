// A foe on a chariot or in the saddle never stands in the hero, in node with the game's own code (player/tactics.js, foe_car.js):
// a chariot and a rider against a man, a horseman and a team that stand still for 90 s, one put down in the hero, a hero who rides
// off across its way, one who has not been seen; and no fighting foe on the spot of a talk in any mission.
//   node preview/test_foe_car.mjs          (OLD=1: the driving as it was, on foot with a team before him: must fail)
import fs from 'node:fs'; import path from 'node:path'; import { code } from './doc21_world.mjs';
const OLD = !!process.env.OLD, M = await code(OLD ? [['game/player/tactics.js', "if (onCar(n) && T.state !== 'relieve') return driveCar", 'if (false) return driveCar']] : null), T3 = M.THREE, V = (x = 0, y = 0, z = 0) => new T3.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z);
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${d === undefined ? '' : JSON.stringify(d)}`); };
let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const { gapTo, SHAPE } = M.foeCar;
function world(seat, kind, at, chapter = 15) {
  const root = new T3.Group(), npcs = new Map(), state = { pos: V(), yaw: 0.7, camYaw: 0, speed: 0 }, x = { pos: state.pos, yaw: 0.7 }, blows = [];
  const mount = { riding: seat === 'horse', driving: seat === 'team', horse: x, chariot: x };
  const sys = { heroHp: 100, ctx: null, foes: () => [...npcs.values()].filter((n) => n.task === 'fight_player' && !n.down), isFoe: () => true, activeDefeat: () => [], defeatEntities: () => [], moveThing: (n, to) => { n.pos.copy(to); n.obj.position.copy(to); }, hurtHero(v) { blows.push(v); },
    step(n, goal, dt, speed, stop) { const to = flat(goal).sub(flat(n.pos)), l = to.length() - stop; if (l <= 1e-3) return; to.normalize(); n.pos.addScaledVector(to, Math.min(l, speed * dt)); n.speed = speed; n.walkDir = to; } };
  const g = { npcs, sys, root, simT: 0, ground: () => 0, onGround: (v) => { v.y = 0; return v; }, sceneOf: (v) => v.clone().add(root.position), heroF0: () => state.pos.clone(), bus: { emit() {} }, runner: { ctx: { def: { id: `ch${chapter}_x` } } }, free: (p) => p, hud: { toast() {} } };
  const h = { ready: true, state, mount, moves: { crouch: false, dash() {}, vel: V() }, melee: { attack: null, foes: () => [], flinch: 0 }, bow: {}, game: g, w: (k) => k, toast() {}, say() {}, sound() {}, wallAhead: () => false, treeAt: () => null, world: { heightAt: () => 0 }, camera: new T3.PerspectiveCamera() };
  const tac = new M.Tactics(h); if (!tac.g) Object.defineProperty(tac, 'g', { value: g, writable: true }); tac.hint = () => {}; tac.say = () => {}; tac.wallTo = () => false; tac.seesHero = () => true; tac.drawSigns = () => {}; tac.autoDraw = () => {};
  const n = { id: 'foe', npcId: kind === 'chariot' ? 'npc_s_rathin' : 'npc_x_panchala_rider', model: kind === 'chariot' ? 'panchala_chariot' : 'horseman', pos: at.clone(), yaw: Math.atan2(-at.x, -at.z), obj: new T3.Group(), task: 'fight_player', hp: 100, loaded: true, speed: 0 };
  if (kind === 'chariot') { n.mountObj = new T3.Group(); n.role = { mount: 'chariot' }; } npcs.set('foe', n); const T = tac.init(n); if (kind === 'horse') { T.mounted = true; T.horse = { o: new T3.Group() }; T.state = 'ride'; }
  return { h, g, sys, tac, n, T, state, x, blows, shape: SHAPE[kind] };
}
const step = (W, dt) => { W.g.simT += dt; if (W.T.state !== 'gone') W.tac.drive(W.n, W.state.pos.clone(), dt); const face = W.n.faceTarget ? Math.atan2(W.n.faceTarget.x - W.n.pos.x, W.n.faceTarget.z - W.n.pos.z) : W.n.speed > 0.05 && W.n.walkDir ? Math.atan2(W.n.walkDir.x, W.n.walkDir.z) : W.n.yaw; W.n.yaw = face; W.sys.heroHp = 100; W.tac.tick(dt); };
const NAME = { foot: 'a standing man', horse: 'a standing horseman', team: 'a standing team' };
for (const kind of ['chariot', 'horse']) for (const seat of ['foot', 'horse', 'team']) {
  let least = 9, touch = 0, charges = 0, blows = 0, near = 9, gone = 0, spin = 0;
  for (let k = 0; k < 6; k++) { const a = k * 1.05, W = world(seat, kind, V(Math.sin(a) * 20, 0, Math.cos(a) * 20)); let was = W.n.yaw, at0 = W.n.pos.clone();
    for (let i = 0; i < 90 * 30; i++) { step(W, 1 / 30); if (W.T.mounted === false && kind === 'horse') { gone++; break; } const d = gapTo(W.h, W.g, W.n, W.shape); least = Math.min(least, d); if (d < 0) touch += 1 / 30;
      if (kind === 'chariot' && W.n.pos.distanceTo(at0) < 0.004 && Math.abs(Math.atan2(Math.sin(W.n.yaw - was), Math.cos(W.n.yaw - was))) > 0.02) spin++; was = W.n.yaw; at0.copy(W.n.pos); }
    charges += W.tac.counts.charges; blows += W.blows.length; }
  check(`${kind === 'chariot' ? 'a chariot' : 'a rider'} against ${NAME[seat]}, 6 times 90 s: never in him, comes again and again, and strikes`, least > (kind === 'chariot' ? 0.3 : 0) && touch < 0.05 && charges >= 18 && blows >= 12 && !spin, { least_gap_m: +least.toFixed(2), s_touching: +touch.toFixed(1), charges, blows, turned_on_the_spot: spin, got_down: gone }); void near;
}
for (const seat of ['foot', 'horse', 'team']) { let worst = 0, moved = 0; for (let k = 0; k < 8; k++) { const W = world(seat, 'chariot', V(Math.sin(k), 0, Math.cos(k)).multiplyScalar(0.4 + k * 0.3)); W.T.engaged = true; W.n.yaw = k * 0.8; let t = 0; while (t < 12 && gapTo(W.h, W.g, W.n, W.shape) < 0.2) { step(W, 1 / 30); t += 1 / 30; } worst = Math.max(worst, t); moved = Math.max(moved, W.state.pos.length()); }
  check(`a chariot that stands in ${NAME[seat].replace('standing ', '')} moves off him, and he stays where he is`, worst < 2.5 && moved === 0, { longest_s: +worst.toFixed(1) }); }
{ let most = 0; for (const speed of [3.6, 7.2]) for (let k = 0; k < 12; k++) { const W = world('horse', 'chariot', V(Math.sin(k * 0.5) * 18, 0, Math.cos(k * 0.5) * 18)); let t = 0; for (let i = 0; i < 20 * 30; i++) { if (i > 90) { const f = V(Math.sin(0.7 + k), 0, Math.cos(0.7 + k)); W.x.yaw = 0.7 + k; W.state.pos.addScaledVector(f, speed / 30); } step(W, 1 / 30); t = gapTo(W.h, W.g, W.n, W.shape) < 0 ? t + 1 / 30 : 0; most = Math.max(most, t); } }
  check('he rides off across its way, 24 times: the two are never in each other for longer than half a second', most < 0.5, { longest_s: +most.toFixed(2) }); }
{ let least = 999, seen = 0, far = 0; const W = world('horse', 'chariot', V(75, 0, 0)); W.g.runner.ctx.stage = { objectives: [{ id: 'north', type: 'race' }, { id: 'find', type: 'talk_to' }] }; W.state.pos.set(0, 0, -200); for (let i = 0; i < 100 * 30; i++) { if (W.state.pos.z < 0) W.state.pos.z += 7.2 / 30; step(W, 1 / 30); const d = W.n.pos.distanceTo(W.state.pos); least = Math.min(least, d); far = d; if (W.T.engaged) seen++; }
  check('one he passes at 75 m follows him far off, and he has his peace at the goal', least > 40 && !seen && far < 80, { nearest_m: Math.round(least), at_the_end_m: Math.round(far) }); }
// ---- no fighting foe on the spot of a talk (both engines read these files)
{ const G = path.join(import.meta.dirname, '..', 'game'), read = (f) => JSON.parse(fs.readFileSync(path.join(G, f), 'utf8')), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), P = new Map(spec.spots.map((q) => [q[3], q])), list = []; let talks = 0;
  for (const f of fs.readdirSync(path.join(G, 'missions')).filter((x) => x.endsWith('.json')).sort()) { const d = read('missions/' + f), all = new Map(), fight = new Set(); const go = (L) => { for (const a of L || []) { if (a.do === 'spawn_npc') all.set(a.id, a); if (a.do === 'spawn_npc' || a.do === 'set_npc_task') { if (a.task === 'fight_player') fight.add(a.id); else fight.delete(a.id); } if (a.do === 'despawn') fight.delete(a.id); } };
    for (const s of d.stages || []) { go(s.on_enter); for (const o of s.objectives || []) {
      if (/^(talk_to|recite|choose|watch_cutscene)$/.test(o.type) && P.get(o.location)) { talks++; const p = P.get(o.location); for (const i of fight) { const x = all.get(i), q = x && P.get(x.location); if (!q || o.target === i || o.target === x.npc) continue; const m = Math.hypot(p[0] - q[0], p[1] - q[1]) * 1000; if (m < 45) list.push(`${d.id} ${s.id}/${o.id}: ${i} ${Math.round(m)} m off`); } }
      if (o.type === 'defeat') for (const i of [...fight]) { const x = all.get(i); if (o.target === i || (x && o.target === x.npc) || JSON.stringify(o.params || {}).includes(i)) fight.delete(i); } } go(s.on_exit); } }
  check('nobody who fights him stands within 45 m of a talk before his fight is a goal', !list.length && talks > 100, { talks, list }); }
console.log(bad ? `FAILED ${bad}` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
