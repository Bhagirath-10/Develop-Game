// A foe and the hero with a wall between them (the last jailer of the Captive Kings stood behind the yard's wall beside its open gate for
// 17 minutes, and the thumb ran into the wall after him): he comes round by the gate and strikes, he never takes his place on the far
// side, and the ring lets go of a man behind a wall.  The real tactics.js and melee.js, a made wall with one gate, no page.
//   node test_foe_wall.mjs        PROVE=1  also without the repair (it must be red then)
import { code } from './doc21_world.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { buildSync } from 'esbuild'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), M = await code(), T3 = M.THREE, V = (x = 0, y = 0, z = 0) => new T3.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z);
let bad = 0; const check = (what, ok, more) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(more ?? '')}`); };
let seed = 11; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// the wall: z = 0 from x = -40 to 40, with a gate from x = 5 to 8
const hits = (a, b) => { if ((a.z > 0) === (b.z > 0)) return false; const k = a.z / (a.z - b.z), x = a.x + (b.x - a.x) * k; return x < 5 || x > 8; };
const wallAhead = (p, dir, l) => hits(p, p.clone().addScaledVector(dir, l));
function play({ men = 1, hero = V(0, 0, 1.2), from = (i) => V(i * 1.5 - 1, 0, -5), repair = true, secs = 40, strikes = true }) {
  const npcs = new Map(), state = { pos: hero.clone(), yaw: Math.PI, camYaw: Math.PI, speed: 0 }, blows = [], root = new T3.Group();
  const sys = { heroHp: 100, ctx: null, foes: () => [...npcs.values()].filter((n) => !n.down), isFoe: () => true, activeDefeat: () => [], defeatEntities: () => [], mustCatch: () => false, moveThing: (n, to) => n.pos.copy(to), hurtHero: (v) => blows.push(v),
    // (ways.js in small: through the gate when the wall is in his way; he never goes through it)
    step(n, goal, dt, speed, stop) { const to0 = flat(goal); let to = to0; if (hits(n.pos, to0)) { const s = Math.sign(n.pos.z) || 1, mouth = V(6.5, 0, s * 0.6); to = flat(n.pos).distanceTo(mouth) > 0.4 ? mouth : V(6.5, 0, -s * 0.6); stop = 0; } const d = to.clone().sub(flat(n.pos)), l = d.length() - stop; if (l <= 1e-3) { n.speed = 0; return; } d.normalize(); const q = n.pos.clone().addScaledVector(d, Math.min(l, speed * dt)); if (!hits(n.pos, q)) n.pos.copy(q); n.speed = speed; n.walkDir = d; } };
  const g = { npcs, sys, root, simT: 0, ground: () => 0, onGround: (v) => { v.y = 0; return v; }, sceneOf: (v) => v.clone(), heroF0: () => state.pos.clone(), bus: { emit() {} }, runner: { ctx: { def: { id: 'ch07_x' } } }, free: (p) => p, hud: { toast() {} } };
  const h = { ready: true, state, mount: {}, moves: { crouch: false, dash() {}, vel: V() }, melee: { attack: null, foes: () => [], flinch: 0 }, bow: {}, game: g, w: (k) => k, toast() {}, say() {}, sound() {}, wallAhead, treeAt: () => null, world: { heightAt: () => 0 }, camera: new T3.PerspectiveCamera() };
  const tac = new M.Tactics(h); if (!tac.g) Object.defineProperty(tac, 'g', { value: g, writable: true }); tac.hint = () => {}; tac.say = () => {}; tac.seesHero = (n) => !hits(n.pos, state.pos); tac.drawSigns = () => {}; tac.autoDraw = () => {}; if (!repair) tac.cutOff = () => false;
  let struck = 0; tac.hitHero = (n) => { struck++; if (hits(n.pos, state.pos)) blows.push('through the wall'); };
  for (let i = 0; i < men; i++) { const n = { id: 'm' + i, npcId: 'npc_s_palace_guard', model: 'jailer', pos: from(i), yaw: 0, obj: new T3.Group(), task: 'fight_player', hp: 100, loaded: true, speed: 0 }; npcs.set(n.id, n); tac.init(n); n.tac.alerted = true; }
  let first = null, out = 0, t = 0; for (; t < secs; t += 1 / 30) { g.simT += 1 / 30; for (const n of npcs.values()) { tac.drive(n, state.pos.clone(), 1 / 30); if (n.faceTarget) n.yaw = Math.atan2(n.faceTarget.x - n.pos.x, n.faceTarget.z - n.pos.z); } sys.heroHp = 100; tac.tick(1 / 30); if (struck && first === null) first = t; if (t > secs - 15) for (const n of npcs.values()) if (hits(n.pos, state.pos)) out += 1 / 30; }
  return { first: first && Math.round(first * 10) / 10, struck, outside_s: Math.round(out * 10) / 10, through: blows.length, round: tac.log.filter((x) => /^comes_round/.test(x)).length };
}
const a = play({}); check('one man behind the wall: he comes round by the gate and strikes', a.first !== null && a.first < 15 && a.outside_s === 0 && !a.through, a);
const b = play({ men: 4 }); check('four men: all come in, none goes back out to a place behind the wall', b.struck > 3 && b.outside_s < 1 && !b.through, b);
const c = play({ hero: V(0, 0, 8), from: (i) => V(i - 1, 0, 14), men: 3 }); check('no wall between: nobody is sent round', c.round === 0 && c.struck > 1, c);
const d = play({ hero: V(0, 0, 1.2), from: (i) => V(i - 1, 0, 6), men: 4 }); check('the hero with his back to the wall: nobody goes out through the gate to stand behind it', d.outside_s === 0 && d.struck > 3, d);
if (process.env.PROVE) { const e = play({ repair: false, men: 4 }); check('without the repair they stay outside (this one has to be true for the test to be worth anything)', e.outside_s > 5 || e.first === null || e.first > 15, e); }
// the ring
{ const file = path.join(HERE, `.foe_wall_${process.pid}.mjs`); buildSync({ entryPoints: [path.join(HERE, 'src/game/player/melee.js')], absWorkingDir: HERE, bundle: true, format: 'esm', platform: 'node', outfile: file, external: ['three'], logLevel: 'error', loader: { '.txt': 'text' } }); let Melee; try { ({ Melee } = await import(file)); } finally { fs.rmSync(file, { force: true }); }
  const ring = (z) => { let t = 50; const s = { pos: V(0, 0, 2), yaw: 0, camYaw: 0 }, a = { id: 'x', kind: 'mission', down: false, pos: (v) => v.set(0, 0, z), ref: {} }, m = new Melee({ state: s, game: null, weapons: { def: {} }, moves: {}, mount: {}, wallAhead }); m.now = () => t; m.foes = () => [a]; m.isFoe = () => true; m.behindWall = () => hits(s.pos, V(0, 0, z)); m.lock = a; for (let i = 0; i < 90; i++) { t += 1 / 30; try { m.update(1 / 30, { device: 'touch' }); } catch { /* the hands' part needs a body */ } } return !!m.lock; };
  check('the ring lets go of a man behind a wall, and keeps the one before it', ring(-3) === false && ring(5) === true, [ring(-3), ring(5)]); }
console.log(bad ? `${bad} FAILED` : 'FOE WALL: ALL PASSED'); process.exit(bad ? 1 : 0);
