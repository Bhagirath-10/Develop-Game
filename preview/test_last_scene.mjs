// The scene that ends a mission: the mission is passed when it is over (src/game/mission.js lastScene), not in its first
// moment, which took the scene's camera away.  For a scene of the last stage's on_exit and for one the last answer leads to:
// the pass comes at its end, at its skip, or a while after its length at the latest; meanwhile no clock runs, nothing fails,
// nobody hurts him; the pass comes once.  Plain talk does not hold the pass, a scene in the middle does not hold its stage.
//      node preview/test_last_scene.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'last_')), out = path.join(dir, 'o.mjs');
await build({ entryPoints: [process.env.RULES || path.join(HERE, 'src/game/mission.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' });
const { Bus, MissionRunner } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let bad = 0; const check = (n, ok, x) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '  ' + JSON.stringify(x))); if (!ok) bad++; }, none = () => {};

const line = (speaker) => ({ speaker, text: { key: 'k', en: 'one two three four' } }), DT = 0.1;
// how: the scene comes by 'on_exit' or by the last 'answer'
function mission(how, { kind = 'cutscene', next = 'pass', lines = 3 } = {}) {
  const end = { id: 'c_end', kind, lines: Array.from({ length: lines }, (_, i) => line(i % 2 ? 'p_sainik' : 'npc_b')) }, ask = { id: 'c_ask', kind: 'choice', lines: [line('npc_b')], choices: [{ id: 'yes', text: { en: 'Yes' }, ...(how === 'answer' ? { then: 'c_end' } : {}) }] };
  return { id: 'm', chapter: 1, title: { en: 'm' }, start_stage: 'a', rewards: { nishka: 5 }, medals: [{ id: 'fast', check: { type: 'not', of: [{ type: 'timer_expired', timer: 't' }] } }], global_fail: [{ id: 'died', when: { type: 'player_dead' }, reason: { en: 'You died.' } }], dialogue: [end, ask], stages: [
    { id: 'a', checkpoint: true, on_enter: [{ do: 'start_timer', timer: 't', seconds: 6 }], objectives: [{ id: 'ask', type: 'choose', hud: { en: 'Answer.' }, params: { conversation: 'c_ask' } }], fail: [{ id: 'late', when: { type: 'timer_expired', timer: 't' }, reason: { en: 'Too late.' } }], ...(how === 'on_exit' ? { on_exit: [{ do: 'play_cutscene', conversation: 'c_end' }] } : {}), next },
    { id: 'b', objectives: [{ id: 'rest', type: 'wait', hud: { en: 'Rest.' }, params: { seconds: 12 } }], next: 'pass' }] };
}
function play(def, { body = 0, until = 120, at = none } = {}) {
  let now = 0; const was = performance.now; performance.now = () => now * 1000; const bus = new Bus(), log = [], W = { log, coins: 0, times: {} };
  const hub = { bus, flags: new Map(), log: none, lookup: () => null, hud: new Proxy({}, { get: () => none }), progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 }, clock: { hour: 9, day: 1, setHour: none },
    inventory: { count: () => 9, give: none, take: none, nishka: () => 99, addNishka: (n) => { W.coins += n; } }, world: { heroId: 'p_sainik', playerPosition: () => ({ x: 0, y: 0 }), resolveLocation: () => ({ x: 0, y: 0 }), position: () => ({ x: 0, y: 0 }), spawnProp: () => 'p', despawn: none },
    npcs: { spawn: () => 'n', setTask: none, position: () => ({ x: 0, y: 0 }), isDead: () => false, isDown: () => false, wasHurtByPlayer: () => false, exists: () => true, despawn: none, bodyThere: (id) => id !== 'npc_b' || now >= body } };
  const R = W.R = new MissionRunner(hub, { m: def }); for (const n of ['MissionPassed', 'MissionFailed', 'MissionEnded', 'DialogueStarted', 'DialogueFinished', 'StageStarted']) bus.on(n, (e) => { const k = n.replace('Dialogue', '') + (e.conversation ? ':' + e.conversation : e.stageId && n === 'StageStarted' ? ':' + e.stageId : ''); log.push(k); W.times[k] = +now.toFixed(1); if (n === 'MissionPassed') W.result = e.result; });
  bus.on('ChoiceOffered', (e) => { W.answer = e; }); R.start('m');
  for (; now < until && R.state !== 'idle' && R.state !== 'failed'; now += DT) { R.tick(DT); if (W.answer) { const e = W.answer; W.answer = null; bus.emit('ChoiceMade2', {}); R.dialogue.onChoice({ conversation: e.conversation, choiceId: 'yes' }); } at(W, now, bus, R); }
  performance.now = was; W.now = now; W.state = R.state; return W;
}
const n = (W, k) => W.log.filter((x) => x === k).length, order = (W, a, b) => W.log.indexOf(a) >= 0 && W.log.indexOf(a) < W.log.indexOf(b), sum = (W) => ({ log: W.log, t: W.times, state: W.state, r: W.result });

for (const how of ['on_exit', 'answer']) {
  const W = play(mission(how)), len = W.times['MissionPassed'] - W.times['Started:c_end'];
  check(`${how}: passed when the scene is over, once, paid once`, order(W, 'Started:c_end', 'Finished:c_end') && order(W, 'Finished:c_end', 'MissionPassed') && n(W, 'MissionPassed') === 1 && n(W, 'MissionEnded') === 1 && W.coins === 5 && len > 7 && len < 9, sum(W));
  check(`${how}: the scene's time is not the mission's (medals), its medal is given`, W.result.seconds <= Math.ceil(W.times['Started:c_end']) && W.result.medals[0] === 'fast', sum(W));
  let clock = null; const T = play(mission(how, { lines: 8 }), { at: (w, now, bus, R) => { if (R.ending && clock === null) clock = R.ctx.timers.get('t') && JSON.stringify([...R.ctx.timers]); if (R.ending) w.after = JSON.stringify([...R.ctx.timers]); } });
  check(`${how}: a count-down that would run out in the scene stands still`, n(T, 'MissionPassed') === 1 && !n(T, 'MissionFailed') && clock && clock === T.after, { ...sum(T), clock, after: T.after });
  let safe = 0, hits = 0; const D = play(mission(how), { at: (w, now, bus, R) => { if (!R.ending) return; hits++; if (R.inScene) safe++; bus.emit('PlayerDied', {}); R.failMission('player_down', 'You fell', true); } });
  check(`${how}: nothing fails in it, and it counts as a scene (systems.js watching: no blow lands)`, hits > 10 && safe === hits && n(D, 'MissionPassed') === 1 && !n(D, 'MissionFailed'), { hits, safe, ...sum(D) });
  const S = play(mission(how, { lines: 9 }), { at: (w, now, bus, R) => { if (R.dialogue.cur && R.dialogue.cur.conv.id === 'c_end' && now > w.times['Started:c_end'] + 1) R.dialogue.onSkip({ conversation: 'c_end' }); } });
  check(`${how}: skipped: passed at once`, n(S, 'MissionPassed') === 1 && S.times['MissionPassed'] - S.times['Started:c_end'] < 1.5, sum(S));
  const B = play(mission(how, { lines: 9 }), { body: 1e9 }), t0 = B.times['Finished:c_ask'];
  check(`${how}: a speaker without a body: passed at its length and 15 s at the latest, no words after it`, n(B, 'MissionPassed') === 1 && B.times['MissionPassed'] - t0 < 9 * 2.7 + 15.5 && !B.R.dialogue.cur && !B.R.dialogue.queue.length, { t0, ...sum(B) });
  const P = play(mission(how), { at: (w, now, bus, R) => { if (R.ending && !w.stuck) { w.stuck = true; R.dialogue.tick = none; } } });
  check(`${how}: a scene that stands still for ever: passed all the same`, n(P, 'MissionPassed') === 1 && P.now < 40, sum(P));
  const K = play(mission(how, { kind: 'scripted' })); check(`${how}: plain talk does not hold the pass`, n(K, 'MissionPassed') === 1 && !order(K, 'Finished:c_end', 'MissionPassed'), sum(K));
  const M = play(mission(how, { next: 'b' })); check(`${how}: a scene in the middle does not hold its stage`, order(M, 'StageStarted:b', 'Finished:c_end') && n(M, 'MissionPassed') === 1, sum(M));
  const Q = play(mission(how), { at: (w, now, bus, R) => { if (R.ending) R.quit(); } }); check(`${how}: he leaves the mission in it: not passed, nothing paid`, !n(Q, 'MissionPassed') && n(Q, 'MissionEnded') === 1 && !Q.coins && !Q.R.ending, sum(Q));
}
// the missions that end so
const ends = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))).filter((m) => m.stages).filter((m) => m.stages.some((s) => { const D = new Map((m.dialogue || []).map((d) => [d.id, d])); if (!JSON.stringify([s.next, s.branches]).includes('"pass"')) return false;
  const last = s.objectives.filter((o) => !o.optional).pop(), c = last && last.type === 'choose' && D.get((last.params || {}).conversation); return (s.on_exit || []).some((a) => /^play_/.test(a.do) && D.get(a.conversation)?.kind === 'cutscene' && !s.objectives.some((o) => (o.params || {}).conversation === a.conversation)) || (c && (c.choices || []).some((x) => D.get(x.then)?.kind === 'cutscene')); }));
console.log('missions that end with a scene:', ends.map((m) => m.id).join(' '));
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
