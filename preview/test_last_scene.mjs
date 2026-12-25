// The scene that ends a mission: the mission is passed when it is over (src/game/mission.js lastScene), not in its first
// moment, which took the scene's camera away.  For a scene of the last stage's on_exit and for one the last answer leads to:
// the pass comes at its end, at its skip, or a while after its length at the latest; meanwhile no clock runs, nothing fails,
// nobody hurts him; the pass comes once.  Plain talk does not hold the pass, a scene in the middle does not hold its stage.
// And a save from before such a scene became a stage goes on.      node preview/test_last_scene.mjs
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
  for (; now < until && R.state !== 'idle' && R.state !== 'failed'; now += DT) { R.tick(DT); if (W.answer) { const e = W.answer; W.answer = null; bus.emit('ChoiceMade2', {}); R.dialogue.onChoice({ conversation: e.conversation, choiceId: def.dialogue.find((d) => d.id === e.conversation).choices[0].id }); } at(W, now, bus, R); }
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
// the scene of the outcome (the last words of the whole game): before the pass, once, and the outcome's other deeds after it
{ const def = mission('none'); def.outcomes = [{ id: 'never', when: { type: 'player_dead' }, actions: [{ do: 'play_cutscene', conversation: 'c_ask' }] }, { id: 'home', actions: [{ do: 'play_cutscene', conversation: 'c_end' }, { do: 'set_flag', flag: 'm.home', value: true }] }];
  let early = false; const W = play(def, { at: (w, now, bus, R) => { if (R.ending && R.ctx.eval({ type: 'flag', flag: 'm.home', equals: true })) early = true; } });
  check('outcome: its scene is over before the pass, and is played once', order(W, 'Started:c_end', 'Finished:c_end') && order(W, 'Finished:c_end', 'MissionPassed') && n(W, 'Started:c_end') === 1 && n(W, 'MissionPassed') === 1 && W.result.outcome === 'home' && !early, sum(W)); }
// the ending he saw is the one he gets: what on_exit sets counts, what changes while it plays does not
{ const def = mission('none'), home = { type: 'flag', flag: 'm.way', equals: 'home' }; def.stages[0].on_exit = [{ do: 'set_flag', flag: 'm.way', value: 'home' }];
  def.dialogue.push({ id: 'c_other', kind: 'cutscene', lines: [line('p_sainik')] }); def.outcomes = [{ id: 'home', when: home, actions: [{ do: 'play_cutscene', conversation: 'c_end' }] }, { id: 'other', actions: [{ do: 'play_cutscene', conversation: 'c_other' }] }];
  const W = play(def, { at: (w, now, bus, R) => { if (R.ending) R.hub.flags.set('m.way', 'road'); } });
  check('outcome: the one whose scene he saw, also when a flag changes meanwhile', n(W, 'Started:c_end') === 1 && !n(W, 'Started:c_other') && W.result.outcome === 'home', sum(W)); }
// the page closed in the middle of it: he comes back to the checkpoint, sees the scene again, and has everything once (the
// Dharma of his answer was in the save, and the answer given again gave it again); so too when he fails and tries again after it
{ const { cpToJson: toJ, cpFromJson: fromJ } = await saves(), def = mission('none'); def.dialogue.find((d) => d.id === 'c_ask').choices[0].effects = [{ do: 'add_dharma', amount: 5 }, { do: 'add_standing', org: 'kuru', amount: 2 }, { do: 'add_skill_xp', skill: 'archery', amount: 20 }, { do: 'add_xp', amount: 40 }, { do: 'set_flag', flag: 'm.said', value: true }];
  def.stages.unshift({ id: 'z', checkpoint: true, on_enter: [{ do: 'add_dharma', amount: 3 }], objectives: [{ id: 'w', type: 'wait', hud: { en: 'Wait.' }, params: { seconds: 1 } }], next: 'a' }); def.start_stage = 'z';
  def.outcomes = [{ id: 'home', rewards: { dharma: 10 }, actions: [{ do: 'play_cutscene', conversation: 'c_end' }] }];
  let kept = null; const A = play(def, { until: 40, at: (w, now, bus, R) => { if (R.ending && !kept) { kept = R.atCheckpoint(() => JSON.stringify({ d: R.hub.progress.dharma, p: R.hub.progress, f: [...R.hub.flags], cp: toJ(R.cp) })); w.live = R.hub.progress.dharma; } } });
  const K = JSON.parse(kept); check('closed in the last scene: the save has the numbers of its checkpoint, the game goes on with its own', K.d === 3 && !K.f.some(([f]) => f === 'm.said') && A.live === 8 && A.R.hub.progress.dharma === 18 && !n(A, 'MissionFailed'), { K, live: A.live, end: A.R.hub.progress.dharma });
  for (const fails of [false, true]) { let failed = false; const B = play(def, { at: (w, now, bus, R) => { if (!w.in) { w.in = true; R.dialogue.stopAll(); const p = R.hub.progress; p.dharma += K.d; p.xp += K.p.xp; for (const k of ['standing', 'skill']) for (const [id, v] of Object.entries(K.p[k])) p[k][id] = (p[k][id] || 0) + v; const cp = fromJ(JSON.parse(kept).cp); R.restoreTo(cp); R.enterStage(cp.stageId); }
      if (fails && !failed && R.phase === 'running' && R.hub.progress.dharma === 8) { failed = true; R.failMission('x', 'x', false); R.retry(); } } });
    check(`closed in the last scene${fails ? ', failed once after it' : ''}: he sees it again, passes once, and nothing is given twice`, n(B, 'Started:c_end') === 1 && order(B, 'Finished:c_end', 'MissionPassed') && n(B, 'MissionPassed') === 1 && B.coins === 5 && B.R.hub.progress.dharma === 18 && (!fails || failed), { ...sum(B), d: B.R.hub.progress.dharma, failed });
    for (const [what, get, once] of [['standing', (p) => p.standing.kuru, 2], ['skill', (p) => p.skill.archery, 20], ['XP', (p) => p.xp, 40]]) check(`closed in the last scene${fails ? ', failed once after it' : ''}: ${what} once`, get(B.R.hub.progress) === once && get(A.R.hub.progress) === once, get(B.R.hub.progress)); } }
// a save from the middle of a mission whose last scene has become a stage of its own since: it goes on in the stage it was made
// in, and the mission ends (what he does himself in a stage is taken as done)
const { cpToJson, cpFromJson } = await saves();
async function saves() { const o = path.join(os.tmpdir(), `saves_${process.pid}.mjs`); await build({ entryPoints: [path.join(HERE, 'src/ui/saves.js')], outfile: o, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' }); const m = await import(pathToFileURL(o)); fs.rmSync(o); return m; }
for (const [id, made, own] of [['ch05_word_of_the_bride', 'the_hall', 'the_king'], ['ch12_the_spies_return', 'council', 'the_council'], ['ch18_the_turning_of_the_sun', 'cutpurse', 'the_crowning']]) {
  const def = { ...JSON.parse(fs.readFileSync(path.join(DIR, id + '.json'), 'utf8')), global_fail: [] }; for (const s of def.stages) s.fail = [];
  const old = { ...def, stages: def.stages.filter((s) => s.id !== own).map((s) => (s.id === made ? { ...s, next: def.stages.find((x) => x.id === own).next } : s)) };
  let kept = null; play({ ...old, id: 'm' }, { until: 3, at: (w, now, bus, R) => { if (!kept && now > 1) { R.enterStage(made); kept = JSON.stringify(cpToJson(R.cp)); } } });
  const N = play({ ...def, id: 'm' }, { until: 400, at: (w, now, bus, R) => { if (!w.in) { w.in = true; R.dialogue.stopAll(); const cp = cpFromJson(JSON.parse(kept)); R.restoreTo(cp); R.enterStage(cp.stageId); } else if (R.phase === 'running' && R.ctx.stageId !== own) R.beginExit(); } });
  check(`${id}: a save made in ${made} goes on there, through ${own}, to the end`, JSON.parse(kept).stageId === made || kept.includes(made), kept); check(`${id}: ... and is passed once`, order(N, `StageStarted:${made}`, `StageStarted:${own}`) && order(N, `StageStarted:${own}`, 'MissionPassed') && n(N, 'MissionPassed') === 1, sum(N));
}
// the missions that end so
const ends = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))).filter((m) => m.stages).filter((m) => m.stages.some((s) => { const D = new Map((m.dialogue || []).map((d) => [d.id, d])); if (!JSON.stringify([s.next, s.branches]).includes('"pass"')) return false;
  const last = s.objectives.filter((o) => !o.optional).pop(), c = last && last.type === 'choose' && D.get((last.params || {}).conversation); return (s.on_exit || []).some((a) => /^play_/.test(a.do) && D.get(a.conversation)?.kind === 'cutscene' && !s.objectives.some((o) => (o.params || {}).conversation === a.conversation)) || (c && (c.choices || []).some((x) => D.get(x.then)?.kind === 'cutscene')); }));
console.log('missions that end with a scene:', ends.map((m) => m.id).join(' '));
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
