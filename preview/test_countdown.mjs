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

function run(def) {
  const hub = {
    bus: new Bus(), flags: new Map(), hud: new Proxy({}, { get: () => none }), log: none, lookup: () => null, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 },
    clock: { hour: 9, day: 1, setHour: none }, inventory: { count: () => 0, give: none, take: none, nishka: () => 0, addNishka: none },
    world: { heroId: 'p_sainik', playerPosition: () => ({ x: 0, y: 0 }), resolveLocation: () => null, position: () => null, spawnProp: none, despawn: none },
    npcs: { spawn: none, setTask: none, position: () => null, isDead: () => false, wasHurtByPlayer: () => false, exists: () => false, despawn: none },
  };
  const R = new MissionRunner(hub, { [def.id]: def });
  const tick = (s) => { for (let t = 0; t < s - 1e-9; t += 0.1) R.tick(0.1); };
  R.start(def.id); tick(0.2);
  return { R, tick, left: (t) => R.ctx.timers.get(t).left };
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
console.log(`${bad ? 'FAILED' : 'PASSED'}: ${n - bad} of ${n} checks`); process.exit(bad ? 1 : 0);
