// A countdown that runs on over a checkpoint (src/game/mission.js keptTimer): Retry gives back what was left when the stage began,
// but never less than half of its full time, or a player who came late could never win.  No browser.   node preview/test_countdown.mjs
// The same cases: engine-tests/Missions/CountdownRetryTests.cs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'countdown_')), out = path.join(dir, 'o.mjs');
await build({ entryPoints: [path.join(HERE, 'src/game/mission.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' });
const { Bus, MissionRunner } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let n = 0, bad = 0;
const ok = (yes, text) => { n++; if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${text}`); };
const none = () => {}, near = (a, b) => Math.abs(a - b) < 0.35;

function run(def, own = null) {          // own.out: the people of the mission exist, and these are down after fall()
  const down = new Set(); let made = 0;
  const hub = {
    bus: new Bus(), flags: new Map(), hud: new Proxy({}, { get: () => none }), log: none, lookup: () => null, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 },
    clock: { hour: 9, day: 1, setHour: none }, inventory: { count: () => 0, give: none, take: none, nishka: () => 0, addNishka: none },
    world: { heroId: 'p_sainik', playerPosition: () => ({ x: 0, y: 0 }), resolveLocation: () => null, position: () => null, spawnProp: none, despawn: none },
    npcs: { spawn: own ? () => `b${++made}` : none, setTask: none, position: () => null, isDead: () => false, isDown: (id) => down.has(id), wasHurtByPlayer: () => false, exists: () => !!own, despawn: none },
  };
  const R = new MissionRunner(hub, { [def.id]: def });
  const tick = (s) => { for (let t = 0; t < s - 1e-9; t += 0.1) R.tick(0.1); };
  R.start(def.id); tick(0.2);
  return { R, tick, fall: () => own.out.forEach((x) => down.add(x)), left: (t) => R.ctx.timers.get(t).left };
}
// first stage: starts the countdown and lasts `spent` seconds; second: a checkpoint, and the countdown fails it
const mission = (full, spent, second = {}) => ({ id: 'm', title: { en: 'm' }, start_stage: 'one', retry: { from: 'checkpoint', skip_after_fails: 0 }, stages: [
  { id: 'one', checkpoint: true, on_enter: [{ do: 'start_timer', timer: 't', seconds: full }], objectives: [{ id: 'a', type: 'wait', hud: { en: 'a' }, params: { seconds: spent } }], next: 'two' },
  { id: 'two', checkpoint: true, on_enter: [], objectives: [{ id: 'b', type: 'wait', hud: { en: 'b' }, params: { seconds: 999 } }], fail: [{ id: 'late', when: { type: 'timer_expired', timer: 't' }, reason: { en: 'late' } }], next: 'pass', ...second }] });

{ const W = run(mission(60, 55)); W.tick(55.5);
  ok(W.R.ctx.stageId === 'two' && W.left('t') < 6, `he comes to the checkpoint with ${W.left('t').toFixed(1)} s: the running countdown itself is not changed`);
  W.tick(8); ok(W.R.state === 'failed' && W.R.lastResult.failId === 'late', 'the countdown runs out: failed');
  W.R.retry(); W.tick(0.1); ok(near(W.left('t'), 30), `Retry gives half of the full time (${W.left('t').toFixed(1)} of 60 s)`);
  W.tick(32); ok(W.R.state === 'failed', 'and it still runs out'); W.R.retry(); W.tick(0.1); ok(near(W.left('t'), 30), 'the second Retry gives the same again'); }
{ const W = run(mission(60, 10)); while (W.R.ctx.stageId === 'one') W.tick(0.1); const at = W.left('t'); W.tick(52); W.R.retry(); W.tick(0.1);
  ok(at > 48 && W.left('t') >= at - 0.11 && near(W.left('t'), at), `who came with ${at.toFixed(1)} s gets as much back (${W.left('t').toFixed(1)})`); }
{ const W = run(mission(60, 40, { on_enter: [{ do: 'start_timer', timer: 't', seconds: 20 }] })); W.tick(62); W.R.retry(); W.tick(0.1);
  ok(near(W.left('t'), 20), `a countdown started in the stage itself starts again at its full time (${W.left('t').toFixed(1)} of 20 s)`); }
{ const d = mission(60, 50); d.stages[0].on_exit = [{ do: 'stop_timer', timer: 't' }]; d.stages[1].fail = []; const W = run(d); W.tick(51); const cp = W.R.cp.timers.get('t');
  ok(!cp.running && cp.left < 11, 'a countdown that was stopped is kept as it is'); }
// somebody to follow, far away, while the scene before it plays: the ten seconds to close up begin after the scene
{ const lines = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => ({ speaker: 'npc_v', text: { en: 'x' }, duration_s: 6 })); let far = 200;
  const d = { id: 'm', title: { en: 'm' }, start_stage: 'one', retry: { from: 'checkpoint', skip_after_fails: 0 }, dialogue: [{ id: 'c', kind: 'cutscene', lines }], stages: [{ id: 'one', checkpoint: true, on_enter: [{ do: 'play_dialogue', conversation: 'c' }],
    objectives: [{ id: 'hear', type: 'watch_cutscene', hud: { en: 'a' }, params: { conversation: 'c' } }, { id: 'tail', type: 'follow', hud: { en: 'b' }, target: 'npc_k', location: 'loc_k', params: { max_gap_m: 60 } }], next: 'pass' }] };
  const W = run(d); W.R.ctx.playerDistanceTo = () => far; W.tick(12); ok(W.R.state === 'stage' && !!W.R.inScene, 'who hears a scene does not lose the man he is to follow afterwards');
  for (let i = 0; i < 600 && W.R.inScene; i++) W.tick(0.1); W.tick(12); ok(W.R.state === 'failed', 'after the scene he has ten seconds as before'); }
// a hold that ends with the last foe (defend, params.until_objective): what was said as the stage began is heard to its end first, 20 s at most
for (const [what, s, still, then] of [['a talk of 7 s: he hears its end', 1, 3, 6], ['a talk of a minute: 20 s after the fight it is over', 9, 19, 3], ['nobody speaks: it is over with the fight', 0, 0, 1.5]]) {
  const d = { id: 'm', title: { en: 'm' }, start_stage: 'one', retry: { from: 'checkpoint', skip_after_fails: 0 }, dialogue: [{ id: 'c', kind: 'scripted', lines: Array(s).fill({ speaker: 'narrator', text: { en: 'x '.repeat(18) } }) }], stages: [{ id: 'one', checkpoint: true, on_enter: s ? [{ do: 'play_dialogue', conversation: 'c' }] : [],
    objectives: [{ id: 'fight', type: 'wait', hud: { en: 'a' }, params: { seconds: 2 } }, { id: 'hold', type: 'defend', hud: { en: 'b' }, params: { seconds: 90, until_objective: 'fight' } }], next: 'two' }, { id: 'two', checkpoint: true, objectives: [{ id: 'w', type: 'wait', hud: { en: 'w' }, params: { seconds: 99 } }], next: 'pass' }] };
  const W = run(d); for (let i = 0; i < 100 && !W.R.ctx.doneObjectives.has('fight'); i++) W.tick(0.1); W.tick(still); const a = W.R.ctx.stageId, early = still > 0 && a !== 'one'; W.tick(then); ok(!early && W.R.ctx.stageId === 'two', `the hold after the last foe, ${what}`); }
// survive and defend with params.until_down: over when the last of them is down or gone; without the word, or while one stands, by the clock
for (const type of ['survive', 'defend']) for (const [what, out, word, left] of [['the leopard is down after 5 s', ['b1'], 'cat', false], ['one of two still stands', ['b1'], 'pack', true], ['both are out', ['b1', 'b2'], 'pack', false], ['no such word: 45 s by the clock', ['b1', 'b2'], null, true]]) {
  const d = { id: 'm', title: { en: 'm' }, start_stage: 'one', retry: { from: 'checkpoint', skip_after_fails: 0 }, dialogue: [], stages: [{ id: 'one', checkpoint: true, on_enter: [{ do: 'spawn_npc', id: word === 'cat' ? 'cat' : 'pack_1', npc: 'npc_a' }, ...(word === 'cat' ? [] : [{ do: 'spawn_npc', id: 'pack_2', npc: 'npc_b' }])],
    objectives: [{ id: 'hold', type, hud: { en: 'b' }, params: { seconds: 45, ...(word ? { until_down: word } : {}) } }], next: 'two' }, { id: 'two', checkpoint: true, objectives: [{ id: 'w', type: 'wait', hud: { en: 'w' }, params: { seconds: 99 } }], next: 'pass' }] };
  const W = run(d, { out }); W.tick(5); const a = W.R.ctx.stageId; W.fall(); W.tick(3); const b = W.R.ctx.stageId; W.tick(40); ok(a === 'one' && (b === 'one') === left && W.R.ctx.stageId === 'two', `${type} until nobody is left: ${what}`); }
// under the black bars of a scene that is no goal's own the clock stands; when they go it runs on
{ const W = run(mission(60, 55)); W.tick(2); const a = W.left('t'); let bars = true; W.R.barsOn = () => bars; W.tick(5); ok(near(W.left('t'), a), 'under the black bars of a scene the count-down stands'); bars = false; W.tick(5); ok(near(W.left('t'), a - 5), 'when they go it runs on'); }
// the clock of a medal ("catch the boy in half the time") ends with what it measures: one that nobody stopped ran on after the
// catch and expired later in the mission, so the medal could not be won.  Here: the ones that run to the end on purpose
{ const TO_THE_END = { 'ch04_deed_the_tunnel/dawn': 'its stage is the last', 'ch06_warn_the_naga_village/ring_fast': 'everybody out of the forest', 'ch17_prep_the_ditch_gap/moonrise': 'finished before the moon', 'side_job_suta_driver/court_early': 'at the palace, some stages later' };
  const D = path.join(HERE, '../game/missions'), all = fs.readdirSync(D).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')));
  const open = (m) => { const acts = m.stages.flatMap((s) => [...(s.on_enter || []), ...(s.on_exit || [])]), has = (what, t) => acts.some((a) => a.do === what && a.timer === t);
    return [...new Set(acts.filter((a) => a.do === 'start_timer').map((a) => a.timer))].filter((t) => !has('stop_timer', t) && (m.medals || []).some((x) => JSON.stringify(x.check || 0).includes(`"${t}"`))).map((t) => `${m.id}/${t}`); };
  const found = all.flatMap(open), wrong = found.filter((x) => !TO_THE_END[x]), old = Object.keys(TO_THE_END).filter((x) => !found.includes(x));
  ok(!wrong.length && !old.length && all.length > 150, `the clock of a quick medal stops when the deed is done (${all.length} missions)${wrong.length ? ': never stopped: ' + wrong.join(', ') : ''}${old.length ? '; on the list for nothing: ' + old.join(', ') : ''}`);
  const made = { id: 'm', medals: [{ id: 'q', check: { type: 'not', of: [{ type: 'timer_expired', timer: 't' }] } }], stages: [{ id: 'a', on_enter: [{ do: 'start_timer', timer: 't', seconds: 9 }] }] };
  ok(open(made).length === 1 && !open({ ...made, stages: [{ ...made.stages[0], on_exit: [{ do: 'stop_timer', timer: 't' }] }] }).length, 'and the check finds one'); }
console.log(`${bad ? 'FAILED' : 'PASSED'}: ${n - bad} of ${n} checks`); process.exit(bad ? 1 : 0);
