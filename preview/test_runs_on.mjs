// Who runs away from a fight and gets away (player/tactics.js fled, systems.js flee) counts as beaten in that moment, is no foe any more,
// runs on and goes when nobody looks.  He was laid flat on the ground in the middle of his run (doc 21).  The game's own code, no browser.
//   node test_runs_on.mjs
import { code } from './doc21_world.mjs';
const M = await code(), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
let bad = 0, n = 0; const check = (what, ok, more) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'FAIL '} ${what}${more === undefined ? '' : ': ' + JSON.stringify(more)}`); };

// a wave of men at the hero, one goal of the mission's own class, open ground
function wave(men, def, seen = () => true) {
  const subs = [], bus = { on(t, f) { subs.push([t, f]); return () => {}; }, emit(t, d) { for (const [k, f] of subs) if (k === t) f(d); } };
  const gone = [], g = { npcs: new Map(), props: new Map(), root: new T.Group(), bus, world: { heightAt: () => 0 }, sceneOf: (v) => v.clone(), heroF0: () => hero.clone(), onGround: (v) => v, hud: { lang: 'en', toast() {} }, leavers: { seen },
    despawnNpc(id) { gone.push(id); g.npcs.delete(id); } }, hero = V();
  const s = Object.create(M.MissionWorld.prototype); g.sys = s;
  const list = Array.from({ length: men }, (_, i) => ({ id: 'e' + i, localId: 'raider', pos: V(i - men / 2, 0, -6), yaw: 0, hp: 100, maxHp: 100, task: 'fight_player', obj: new T.Group(), rig: null }));
  for (const x of list) g.npcs.set(x.id, x);
  const ctx = { doneObjectives: new Set(), stagesReached: new Set(['s']), stageId: 's', def: { stages: [{ id: 's' }] }, matches: (t, id, npc, tag) => t === tag, entitiesFor: () => list.map((x) => ({ entityId: x.id })), cleanup: [], setFlag() {}, addCounter() {}, bus };
  const goal = new M.OBJECTIVES.defeat({ id: 'g', type: 'defeat', target: 'raider', params: {}, ...def }, ctx); goal.listen = (t, f) => bus.on(t, f); ctx.runner = { tracker: { active: [goal] } }; g.runner = { ctx };
  Object.defineProperty(s, 'ctx', { value: ctx }); Object.defineProperty(s, 'watching', { value: false });
  Object.assign(s, { g, heroHp: 100, headway: null, dangers: { round: () => false }, folk: null, foesCome: { enough: () => false }, waits: () => false, ways: { walk: () => false, fleeTo: (x, h) => x.pos.clone().add(x.pos.clone().sub(h).setY(0).normalize().multiplyScalar(6)) } });
  s.step = (x, to, dt, v) => { const d = to.clone().sub(x.pos).setY(0), l = d.length(); if (l > 1e-6) x.pos.addScaledVector(d.divideScalar(l), Math.min(l, v * dt)); };
  const h = { game: g, state: { pos: hero, yaw: Math.PI }, weapons: { def: { reach: 1.2, dmg: [25, 42], lethal: true } }, melee: { attack: null }, sound() {}, buzz() {}, wallAhead: () => null };
  const tac = Object.create(M.Tactics.prototype); Object.assign(tac, { h, counts: { fled: 0 }, log: [], horses: [] }); tac.release = () => {}; g.c = { heroControls: { tactics: tac } };
  for (const x of list) x.tac = { state: 'flee', t: 0, kind: 'soldier', K: {} };
  goal.onStart(); const run = (secs, each) => { for (let t = 0; t < secs; t += 0.05) { if (each) each(t); for (const x of [...g.npcs.values()]) s.npcTask(x, hero, 0.05); } };
  return { g, s, list, goal, gone, tac, h, run };
}

{
  const w = wave(4, { count: 4 }); check('four men fight him: four foes, the goal is open', w.s.foes().length === 4 && !w.goal.ruleMet);
  for (const x of w.list) w.tac.fled(x);
  check('all of the wave run: the goal is done in that moment, not when they are out of sight', w.goal.ruleMet && w.goal.n === 4 && w.g.npcs.size === 4, { counted: w.goal.n, still_there: w.g.npcs.size });
  check('none of them is a foe any more (no lock, no sign, no blow)', w.s.foes().length === 0 && w.list.every((x) => x.task !== 'fight_player'));
  w.run(2); check('they run on', w.list.every((x) => x.pos.length() > 11 && !x.gone), w.list.map((x) => +x.pos.length().toFixed(1)));
  check('they are not counted twice', w.goal.n === 4);
  w.run(25); check('after 20 s or 60 m they are gone, though somebody looks', w.g.npcs.size === 0, w.g.npcs.size);
}
{ const w = wave(2, { count: 6 }); for (const x of w.list) w.tac.fled(x); check('two bodies who stand for six men: six are counted', w.goal.n === 6 && w.goal.ruleMet, w.goal.n); }
{ const w = wave(2, { count: 2 }, () => false); for (const x of w.list) w.tac.fled(x); w.run(8); check('nobody looks: they are gone when they are 25 m off', w.g.npcs.size === 0); }
// caught up with, and struck
{
  const w = wave(1, { count: 1 }), x = w.list[0]; w.tac.fled(x); x.pos.set(0, 0, -1.2);
  w.tac.strikeRunner(); check('no blow, nothing happens', x.fled);
  w.h.state.yaw = 0; w.h.melee.attack = { done: true, kind: 'light', weapon: 'sword' }; w.tac.strikeRunner(); check('a blow to the other side does not meet him', x.fled);
  w.h.state.yaw = Math.PI; w.h.melee.attack = { done: true, kind: 'light', weapon: 'sword' }; w.tac.strikeRunner();
  check('a blow that meets him fells him: he lies, and he is not counted again', x.down && !x.fled && x.task === null && w.goal.n === 1, { down: x.down, fled: x.fled, n: w.goal.n });
  const at = x.pos.clone(); w.run(3); check('he stays where he fell', x.pos.distanceTo(at) < 0.01 && w.g.npcs.has(x.id));
}
{ const w = wave(2, { count: 2 }), [x, y] = w.list; w.tac.fled(x); x.pos.set(0, 0, -1.2); y.pos.set(0.8, 0, -1.4); w.h.melee.attack = { done: true, kind: 'light', weapon: 'sword' }; w.tac.strikeRunner(); check('a man who still fights beside him has the blow, not he', x.fled); }
// on a leash: who is to be caught never gets away by running (params.must_catch)
{
  const w = wave(2, { count: 2, params: { must_catch: true } }), x = w.list[0]; check('who is to be caught does not lose heart', w.tac.mustStay(x));
  for (const y of w.list) { y.task = 'flee'; y.tac = null; } w.run(40); check('he runs, stays a foe and is never counted by it', !w.goal.ruleMet && w.goal.n === 0 && w.list.every((y) => !y.fled && !y.down) && w.g.npcs.size === 2, { n: w.goal.n, there: w.g.npcs.size });
}
console.log(bad ? `FAILED: ${bad} of ${n} checks` : `PASSED: ${n} checks`); process.exit(bad ? 1 : 0);
