// What a goal's words promise does happen.  "Walk the prince through the camps", and the hotheads who were to come stood 50 m off; "Let no one go down",
// and nobody came; the strap of Ashu's yoke was cut half through, and never broke; "Keep the horses fresh" was ticked off as the drive began.
// Each of them stood in the mission's file as a word that no code reads.  Without a browser:
//   1. those words are gone, or are read (settings that only tell the builder something are not looked at)
//   2. whoever is to be kept back does come: the goals named here have their press (test_press.mjs plays every one of them)
//   3. "Keep the horses fresh" is open as long as the drive is, is won with it, and lost when they are spent
//   4. a rival whose strap was cut stands in that lap and does not come in; one whose traces were cut is slower; both only if he did it
//   node preview/test_promises.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { code } from './doc21_world.mjs'; import { OBJECTIVES } from './src/game/mission.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'), M = await code(), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z); let bad = 0, n = 0;
const say = (what, ok, extra = '') => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); }, D = new Map(fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => { const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); return [d.id, d]; }));
const goals = [...D.values()].flatMap((d) => d.stages.flatMap((s) => (s.objectives || []).map((o) => ({ d, s, o, p: o.params || {}, at: `${d.id}/${s.id}/${o.id}` })))), goal = (at) => goals.find((g) => g.at === at) || { p: {}, o: {}, s: {} };

// 1.
// (crowd_control beside a press is only a note)
const DEAD = ['if_flag', 'turn_back_walkers', 'crowd_control', 'clear_path', 'deadline_flag', 'unseen_by', 'horse_stamina_above', 'sets_flag_on_fail', 'slow_zone', 'picket_cones'], TIMED = /^(defend|survive)$/;
const dead = goals.flatMap((g) => DEAD.filter((k) => g.p[k] !== undefined && !(k === 'crowd_control' && g.p.press)).map((k) => `${g.at}: ${k}`)); say('no goal has a word that promises something and that nobody reads', !dead.length, dead);
const alone = goals.filter((g) => g.p.attackers !== undefined && !TIMED.test(g.o.type)).map((g) => g.at); say('attackers stand only in goals that last (foes_come.js brings them there, nowhere else)', !alone.length, alone);
// 2.
for (const at of ['ch09_the_first_honour/the_son/walk_prince', 'ch14_the_news_at_night/walk_in/escort', 'ch13_the_mother_at_the_river/the_meeting/keep_away', 'ch18_the_son_at_manipura/the_gem/watch_the_gem']) say(`${at}: somebody comes`, !!(goal(at).p.press && goal(at).p.press.who), goal(at).p.press || null);
{ const s = goal('ch10_the_jackal_in_the_fire_house/fresh_wrap/give_wrap').s, t = (s.on_enter || []).find((a) => a.do === 'start_timer'); say('"before the Pandavas leave" (chapter 10): there is a clock, and its end is the end', !!t && (s.fail || []).some((f) => f.when.type === 'timer_expired' && f.when.timer === t.timer), t && t.seconds); }
// 3.
const fresh = goals.filter((g) => g.o.type === 'wait' && /horses fresh/.test((g.o.hud || {}).en || '')); say('there are goals to keep the horses fresh', fresh.length === 4, fresh.length);
for (const g of fresh) {
  const drive = (g.s.objectives || []).find((o) => o.id === g.p.until_objective), same = !!drive && (drive.params || {}).spent_flag === g.p.lost_if_flag && !!g.p.lost_if_flag;
  const run = (spent) => { const flags = new Map(), done = new Set(), c = { def: g.d, getFlag: (k) => flags.get(k), setFlag: (k, v) => flags.set(k, v), doneObjectives: done, playerPosition: () => ({ x: 0, y: 0 }), hub: { clock: { day: 1 }, bus: { on: () => () => {}, emit() {} } }, runner: { tracker: { active: [] }, dialogue: {} }, stage: g.s, resolveLocation: () => null, timerExpired: () => false }, o = new OBJECTIVES.wait(g.o, c), out = []; o.begin(); const now = () => (o.state === 'done' || o.ruleMet ? 'won' : o.state === 'failed' ? 'lost' : 'open'); o.tick(1); out.push(now()); if (spent) flags.set(g.p.lost_if_flag, true); else done.add(g.p.until_objective); o.tick(1); out.push(now()); return out.join(); };
  const a = run(false), b = run(true); say(`${g.at}: open while he drives, won with the drive, lost with spent horses`, same && a === 'open,won' && b === 'open,lost', { a, b }); }
// 4. the game's own race, with bodies that only have a place; the player drives nowhere
function race(at, flag) {
  const { o } = goal(at), told = [], here = { x: 0, y: 0 }, ids = [o.params.rivals || o.params.rival].flat(), body = new Map(ids.map((id) => [id, [{ id, npcId: id, pos: V(), yaw: 0, speed: 0 }]])), flags = new Map(flag ? [[flag, true]] : []);
  const g = { props: new Map(), npcs: new Map(), root: new T.Group(), bus: { emit() {}, on() {} }, hub: { log() {} }, hud: { lang: 'en', toast: (t) => told.push(t), name: (id) => id, setBlip() {} }, c: {}, state: { yaw: 0 }, heroF0: () => V(-40, 0, 0), kmToF0: (k) => V(k.x * 1000, 0, k.y * 1000), onGround: (p) => p, free: (p) => p, sceneOf: (p) => p }, km = (id) => (id === o.location ? { x: o.params.laps ? 0 : 0.4, y: 0.002 } : { x: 0.5, y: 0 });
  const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, vehicle: 'car', gap() {}, isProp: () => /^obj_/.test(ids[0]), entities: (id) => body.get(id) || [], ways: { course: (a, m) => m.map((x) => ({ km: x })), km: (p) => ({ x: p.x / 1000, y: p.z / 1000 }), walls: { clear: () => true } }, moveThing: (x, p) => x.pos.copy(p), upOn() {}, carHere() {} }); Object.defineProperty(s, 'ctx', { value: { resolveLocation: km, playerPosition: () => here, getFlag: (k) => flags.get(k), cleanup: [], matches: () => false } });
  Object.defineProperty(s, 'watching', { value: false, configurable: true }); s.startRace(o); const R = s.race; for (let t = 0; t < 1500 && R.rivals.some((r) => r.time > R.t && r.time < Infinity); t += 0.25) s.updateRace(0.25); const p0 = [...body.values()].map((x) => x[0].pos.clone()); for (let i = 0; i < 20; i++) s.updateRace(0.25);
  return { times: R.rivals.map((r) => (r.time === Infinity ? 'never' : Math.round(r.time))), len: Math.round(R.len), told: told.filter((t) => /breaks/.test(t)), stands: [...body.values()].map((x, i) => x[0].pos.distanceTo(p0[i]) < 0.01) }; }
{ const at = 'ch02_race_for_anga/race/run_race', a = race(at, null), b = race(at, 'ch02_race.sabotaged_ashu'); say(`${at}: Ashu's strap was cut: it breaks, he is told so, and Ashu does not come in; else all come in`, a.times.every((x) => x !== 'never') && !a.told.length && b.times[0] === 'never' && b.stands[0] && b.times.slice(1).every((x) => x !== 'never') && b.told.length === 1, { a, b }); }
{ const at = 'ch13_the_two_guests_at_dwaraka/race/race_gate', a = race(at, null), b = race(at, 'ch13.dw_cut_traces'); say(`${at}: the traces were cut: the other car is slower`, b.times[0] > a.times[0] * 1.08, { a: a.times, b: b.times }); }
console.log(bad ? `FAILED: ${bad} of ${n}` : `PASSED: ${n} checks of what the goals promise`); process.exit(bad ? 1 : 0);
