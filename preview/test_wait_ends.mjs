// Every goal "wait" of every mission ends for a PLAYER: by time, at its place, or by an act he has a button for (the change of
// hero).  Each is run alone in the game's own runner (mission.js) with nobody to help: no robot, only the time goes by.
// ch07_deed_captive_kings waited for thirteen game days, no clock runs in a mission, and only the tests' robot turned the days:
// its "honest" wins were won with a hand no player has.  So also: the robot (autopilot.js) never turns the clock.  No browser.
//   node preview/test_wait_ends.mjs        LIST=1: every wait and how it ends        The days in C#: engine-tests/Missions/WaitDaysTests.cs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions');
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'waits_')), out = path.join(dir, 'o.mjs');
await build({ entryPoints: [path.join(HERE, 'src/game/mission.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' });
const { Bus, MissionRunner } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let n = 0, bad = 0; const ok = (yes, text) => { n++; if (!yes) bad++; if (!yes || process.env.LIST || text.startsWith('*')) console.log(`${yes ? 'ok  ' : 'FAIL'} ${text}`); };
const none = () => {}, LONGEST = 1200;

// the world as the runner sees it: he stands where `at` says; the clock has the game's own restDay and nobody else calls it
function world(at) {
  const notes = [], clock = { hour: 9, day: 1, setHour: none, setMoon: none, setAir: none, restDay() { clock.day++; } }, W = { at, notes, clock, hero: 'p_sainik' };
  const hud = new Proxy({ setObjectiveNote: (t) => notes.push(t) }, { get: (t, k) => t[k] || none });
  W.hub = {
    bus: new Bus(), flags: new Map(), hud, log: none, lookup: () => null, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 },
    clock, inventory: { count: () => 0, give: none, take: none, nishka: () => 0, addNishka: none },
    world: { get heroId() { return W.hero; }, playerPosition: () => W.at, resolveLocation: (id) => (id === 'loc_far' ? { x: 9, y: 9 } : { x: 1, y: 1 }), position: () => null, spawnProp: none, despawn: none },
    npcs: { spawn: none, setTask: none, position: () => null, isDead: () => false, wasHurtByPlayer: () => false, exists: () => false, despawn: none },
  };
  return W;
}
function start(W, stages) {
  const R = new MissionRunner(W.hub, { m: { id: 'm', title: { en: 'm' }, start_stage: stages[0].id, retry: { from: 'checkpoint', skip_after_fails: 0 }, stages } });
  let ended = false; W.hub.bus.on('ObjectiveCompleted', (e) => { if (e.objectiveId === W.want) ended = true; }); R.start('m');
  return { R, tick: (s) => { for (let t = 0; t < s - 1e-9 && !ended; t += 0.1) { R.tick(0.1); W.t = (W.t || 0) + 0.1; } return ended; }, get ended() { return ended; } };
}

// ---- 1. the thirteen days themselves, with the stage as the file has it (its people and talk left out)
{
  const m = JSON.parse(fs.readFileSync(path.join(DIR, 'ch07_deed_captive_kings.json'), 'utf8')), st = m.stages.find((s) => s.id === 'the_long_duel');
  const W = world({ x: 5, y: 5 }); W.want = 'thirteen_days'; const G = start(W, [{ ...st, on_enter: [], on_exit: [], next: 'pass', fail: [{ id: 'f', when: { type: 'flag', flag: 'x', equals: true }, reason: { en: 'f' } }] }]);
  G.tick(60); ok(W.clock.day === 1 && !G.ended, `* far from the hiding place no day passes (day ${W.clock.day} after 60 s)`);
  W.at = { x: 1, y: 1 }; G.tick(9); ok(W.clock.day >= 4 && W.clock.day <= 6 && !G.ended, `* at the hiding place the days pass by themselves (day ${W.clock.day} after 9 s)`);
  const seen = [...new Set(W.notes.filter(Boolean))]; ok(seen[0] === 'Day 1 of 13' && seen.includes('Day 3 of 13'), `* the goal's line counts them: ${seen.slice(0, 3).join(', ')}`);
  W.hub.flags.set('x', true); G.tick(1); ok(G.R.state === 'failed', '* the stage fails'); W.hub.flags.set('x', false); G.R.retry(); const d = W.clock.day, t = W.t;
  ok(G.tick(LONGEST) && W.clock.day - d === 13, `* after Retry it is met after thirteen days (${W.clock.day - d} days, ${(W.t - t).toFixed(0)} s)`);
}

// ---- 2. every wait of every mission, alone
const all = (o, f) => { if (Array.isArray(o)) o.forEach((x) => all(x, f)); else if (o && typeof o === 'object') { f(o); Object.values(o).forEach((x) => all(x, f)); } };
for (const file of fs.readdirSync(DIR).sort()) if (file.endsWith('.json')) {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8')), timers = new Map(), sets = new Set();
  all(m, (o) => { if (o.do === 'start_timer') timers.set(o.timer, Math.max(timers.get(o.timer) || 0, Number(o.seconds) || 0)); if (o.do === 'set_flag') sets.add(o.flag); for (const [k, v] of Object.entries(o.params || {})) if (/flag/.test(k) && typeof v === 'string') sets.add(v); });
  for (const st of m.stages || []) for (const o of st.objectives || []) if (o.type === 'wait') {
    const at = `${m.id}/${st.id}/${o.id}`, P = o.params || {}, need = new Set(P.until_timer ? [P.until_timer] : []); all(o.done_when, (c) => { if (c.type === 'timer_expired') need.add(c.timer); }); const t = [...need].find((x) => !timers.has(x)), W = world({ x: 1, y: 1 }); W.want = o.id;
    if (t) { ok(false, `${at}: waits for the timer ${t}, and nothing in the mission starts it`); continue; }
    if (P.until_objective) { const x = (st.objectives || []).find((q) => q.id === P.until_objective && q !== o && !q.optional); ok(!!x, `${at}: ${x ? `ends with ${x.id} (test_promises.mjs plays it)` : `waits for the goal ${P.until_objective}, which is not in its part`}`); continue; }      // (alone it has no end: it lasts as long as that goal)
    if (P.switch_to && !/^p_(sainik|bhanu|vasanti)$/.test(P.switch_to)) { ok(false, `${at}: nobody can become ${P.switch_to}`); continue; }
    const params = { ...P }; delete params.after; if (P.switch_to === W.hero) W.hero = 'p_bhanu';
    const G = start(W, [{ id: st.id, checkpoint: true, on_enter: [...need].map((x) => ({ do: 'start_timer', timer: x, seconds: timers.get(x) })), objectives: [{ ...o, if: undefined, optional: false, params }], next: 'pass' }]), how = [];
    let end = G.tick(P.switch_to ? 5 : LONGEST); if (!end && P.switch_to) { W.hero = P.switch_to; how.push('he becomes ' + P.switch_to); end = G.tick(LONGEST); }
    if (!end && o.done_when) { const flags = []; all(o.done_when, (c) => { if (c.flag) flags.push([c.flag, c.equals ?? true]); }); const lost = flags.filter(([f]) => !sets.has(f)); if (lost.length) { ok(false, `${at}: waits for the flag ${lost[0][0]}, and nothing in the mission sets it`); continue; } for (const [f, v] of flags) W.hub.flags.set(f, v); how.push('flag ' + flags.map((x) => x[0]).join(', ')); end = G.tick(LONGEST); }
    ok(end, `${at}: ${end ? `ends after ${(W.t || 0).toFixed(0)} s${how.length ? ', ' + how.join(', ') : ''}` : `never ends for a player (${JSON.stringify(P)})`}`);
  }
}
if (n < 65) { bad++; console.log(`FAIL only ${n} looked at`); }

// ---- 3. the robot has no hand on the clock
{ const src = fs.readdirSync(path.join(HERE, 'src/game')).filter((f) => /^autopilot.*\.js$/.test(f)).map((f) => fs.readFileSync(path.join(HERE, 'src/game', f), 'utf8')).join('\n').replace(/^\s*\/\/.*$/gm, '');
  ok(!/restDay|setHour|\.day\s*(\+\+|\+?=[^=])/.test(src), '* the robot never turns the clock itself'); }
console.log(bad ? `FAILED: ${bad} of ${n}` : `PASSED: ${n}`); process.exit(bad ? 1 : 0);
