// A talk of a stage's start whose speaker stands at the goal, far ahead of the hero, is said when he is there (mission.js
// waitsAtGoal, DialoguePlayer.atGoal): for EVERY stage of every mission that starts a talk, with the places of the map and
// without a browser.  He goes to the goal as the page takes him (its road is cut after 3 s), on foot and at a gallop.
// Every line of such a talk is said once: never twice, not after Retry or Skip either; it goes with its stage.
//      node preview/test_goal_talks.mjs            LOG=file.json: every line said, stage by stage (to compare two versions)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'goal_')), out = path.join(dir, 'o.mjs');
await build({ entryPoints: [process.env.RULES || path.join(HERE, 'src/game/mission.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' });
const { Bus, MissionRunner } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });

const json = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/world', f), 'utf8')), LOC = new Map(json('locations.json').locations.map((l) => [l.id, l])), POI = new Map(), none = () => {};
for (const r of json('regions.json').regions) for (const p of [...(r.poi || []), ...(r.settlements || [])]) POI.set(p.id, { x: p.pos_km[0], y: p.pos_km[1] });
const place = (id, n = 0) => { const l = LOC.get(id); if (!l || n > 6) return POI.get(id) || null; const a = l.at || {}, own = l.pos_km ? { x: l.pos_km[0], y: l.pos_km[1] } : place(a.location ?? a.poi ?? a.settlement, n + 1), o = l.offset_m || [0, 0]; return own && { x: own.x + o[0] / 1000, y: own.y + o[1] / 1000 }; };
const metres = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000, DT = 0.1;

function world(def) {
  const W = { bus: new Bus(), hero: { x: 0, y: 0 }, npcs: new Map(), props: new Map(), said: [], ends: [] }; let id = 0;
  const make = (list, r, at) => { const e = 'e' + (++id); list.set(e, { id: e, localId: r.localId, npcId: r.npcId, pos: { ...at }, task: r.task || null }); return e; };
  const find = (l) => W.npcs.get(l) || W.props.get(l);
  const hub = { bus: W.bus, flags: new Map(), hud: new Proxy({}, { get: () => none }), log: none, lookup: () => null, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 },
    clock: { hour: 9, day: 1, setHour: none }, inventory: { count: () => 9, give: none, take: none, nishka: () => 99, addNishka: none },
    world: { heroId: def.player?.start_as || 'p_sainik', playerPosition: () => W.hero, resolveLocation: (l) => place(l), position: (l) => (find(l) || {}).pos || place(l), spawnProp: (model, at, r) => make(W.props, r, at), despawn: (e) => W.props.delete(e) },
    npcs: { spawn: (r) => { for (const [k, n] of W.npcs) if (r.localId && n.localId === r.localId) { W.npcs.delete(k); const C = W.runner.ctx.cleanup, i = C.findIndex((e) => e.entityId === k); if (i >= 0) C.splice(i, 1); } return make(W.npcs, r, r.position); },
      setTask: (e, task, a) => { const n = W.npcs.get(e); if (n) { n.task = task; } }, position: (e) => { const n = W.npcs.get(e); return n ? n.pos : null; }, isDead: (e) => !!(W.npcs.get(e) || {}).dead, isDown: (e) => !!(W.npcs.get(e) || {}).down, wasHurtByPlayer: () => false, exists: (e) => W.npcs.has(e), despawn: (e) => W.npcs.delete(e) } };
  W.runner = new MissionRunner(hub, { [def.id]: def });
  W.bus.on('DialogueLine', (e) => W.said.push(`${W.runner.ctx ? W.runner.ctx.stageId : '-'}:${e.conversation}:${e.index}`)); W.bus.on('DialogueStarted', () => W.starts = (W.starts || 0) + 1);
  const fail = W.runner.failMission.bind(W.runner); W.runner.failMission = () => {}; W.fail = () => fail('t', 't', false);          // (who has to be led stands still here: no goal fails by that)
  // who follows him or rides with him is with him; the page's rule for a talk left far behind (systems.js dropFarTalk)
  // by the end of a stage whoever walks somewhere is there, and whoever was led or followed stands at the end of that way
  W.settle = (st) => { for (const e of W.runner.ctx.cleanup) { const n = W.npcs.get(e.entityId), a = e.lastTaskAction, p = a && a.task === 'walk_to' && place(a.location); if (n && p) n.pos = { ...p }; } for (const o of st.objectives) if (/^(escort|follow)$/.test(o.type) && !o.optional && o.location) for (const n of W.npcs.values()) if (n.localId === o.target || n.npcId === o.target) n.pos = { ...place(o.location) }; };
  W.led = new Set();
  W.tick = (s) => { for (let t = 0; t < s - 1e-9; t += DT) { const rides = new Set(); for (const o of W.runner.tracker.active) if (o.state === 'active') for (const p of [(o.def.params || {}).passenger].flat()) rides.add(p); for (const n of W.npcs.values()) if (n.task === 'follow_player' || rides.has(n.localId) || rides.has(n.npcId) || W.led.has(n.id)) n.pos = { x: W.hero.x + 0.002, y: W.hero.y }; const D = W.runner.dialogue, c = D.cur; W.runner.tick(DT); let far = false; if (c && D.cur === c && D.paused && c.conv.kind === 'scripted') { const l = c.conv.lines[Math.min(D.line, c.conv.lines.length - 1)], d = l && c.ctx.playerDistanceTo(l.speaker); far = d != null && d > 150; } W.farT = far ? (W.farT || 0) + DT : 0; if (W.farT > 6) { W.farT = 0; W.bus.emit('SkipConversation', {}); } } };
  return W;
}
const nexts = (s) => (typeof s.next === 'string' ? [s.next] : (Array.isArray(s.next) ? s.next : s.branches || []).map((b) => b.goto)).filter((x) => x && x !== 'pass' && x !== 'fail');
function wayTo(def, id) { const from = new Map([[def.start_stage, null]]), q = [def.start_stage]; while (q.length) { const s = q.shift(); for (const n of nexts(def.stages.find((x) => x.id === s) || {})) if (!from.has(n)) { from.set(n, s); q.push(n); } } if (!from.has(id)) return null; const w = []; for (let k = id; k; k = from.get(k)) w.unshift(k); return w; }
const isTalk = (o, c) => (o.type === 'watch_cutscene' || o.type === 'choose') && ((o.params || {}).conversation ?? o.target) === c;

// the stage as he comes to it: the people of the stages before stand where those put them, he is where the last goal was
function enter(m, st) {
  const way = wayTo(m, st.id); if (!way) return null; const quiet = (s) => ({ ...s, checkpoint: s.id === st.id, fail: [], on_exit: (s.on_exit || []).filter((a) => /spawn|npc_task/.test(a.do)), on_enter: (s.on_enter || []).filter((a) => /spawn|npc_task/.test(a.do)) });
  const def = { ...m, global_fail: [], approaches: undefined, retry: { skip_after_fails: 1 }, stages: m.stages.map((s) => (s === st ? { ...quiet(s), next: '__last', branches: undefined, on_enter: (s.on_enter || []).filter((a) => /spawn|npc_task|play_dialogue/.test(a.do)) } : quiet(s))).concat({ id: '__last', objectives: [{ id: 'zz', type: 'wait', hud: 'x', params: { until_timer: 'never' } }] }) };
  const W = world(def), R = W.runner; W.hero = { ...(place((m.trigger || {}).location) || place((m.giver || {}).location) || { x: 0, y: 0 }) }; R.start(m.id); if (way.length === 1) return { W, R };
  let prev = def.stages.find((s) => s.id === m.start_stage); const D = R.dialogue;
  for (const id of way.slice(1)) {
    R.tracker.stop(); D.stopAll(); R.queue.start(prev.on_exit, R.ctx); W.settle(prev); for (const o of [...prev.objectives].reverse()) { const p = !o.optional && o.location && place(o.location); if (p) { W.hero = { ...p }; break; } }
    prev = def.stages.find((s) => s.id === id); for (const n of W.npcs.values()) if (n.task === 'follow_player') n.pos = { ...W.hero }; W.said.length = 0; W.starts = 0; R.enterStage(id);
  }
  return { W, R };
}
// he goes to the first goal: 3 s, the road is cut (as the page does), then at v m/s; there he does that goal and the others
function play(S, st, v, stop = null) {
  const { W, R } = S, goals = st.objectives.filter((o) => !o.optional), first = goals[0], P = (first && first.params) || {}, to = first && ((first.location && place(first.location)) || (first.target && R.ctx.positionOf(first.target))); if (!to) { W.tick(40); return; }
  const go = (s) => { const d = metres(W.hero, to), m = Math.min(d, v * s); if (d > 0.01) W.hero = { x: W.hero.x + (to.x - W.hero.x) * m / d, y: W.hero.y + (to.y - W.hero.y) * m / d }; };
  for (let t = 0; t < 3; t += DT) { go(DT); W.tick(DT); }
  if (stop === 'way') return;
  const cut = Number(P.cut_to_m || 0), d = metres(W.hero, to); if (cut && d > cut * 1.6 && d > cut + 120) { W.hero = { x: to.x + (W.hero.x - to.x) * cut / d, y: to.y + (W.hero.y - to.y) * cut / d }; for (const n of W.npcs.values()) if (n.task === 'follow_player') n.pos = { ...W.hero }; const D = R.dialogue; if (D.cur && D.cur.conv.kind === 'scripted' && D.speakerTooFar() && !(D.restForGoal && D.restForGoal())) W.bus.emit('SkipConversation', {}); }
  else if (d > 600) W.hero = { x: to.x + (W.hero.x - to.x) * 600 / d, y: to.y + (W.hero.y - to.y) * 600 / d };
  // somebody to be led or followed: to him first, then he goes along
  if (/^(escort|follow)$/.test(first.type)) { const n = [...W.npcs.values()].find((x) => x.localId === first.target || x.npcId === first.target); for (let i = 0; n && i < 3000 && metres(W.hero, n.pos) > 3; i++) { const e = metres(W.hero, n.pos), k = Math.min(1, v * DT / e); W.hero = { x: W.hero.x + (n.pos.x - W.hero.x) * k, y: W.hero.y + (n.pos.y - W.hero.y) * k }; W.tick(DT); } if (n) W.led.add(n.id); }
  const reach = first.radius_m || 8; for (let i = 0; i < 6000 && metres(W.hero, to) > Math.min(reach, 8) && R.ctx.stageId === st.id; i++) { go(DT); W.tick(DT); const o = R.tracker.active.find((x) => x.def.id === first.id); if (metres(W.hero, to) <= reach && o && o.state === 'active') { o.state = 'done'; R.ctx.doneObjectives.add(first.id); } }
  if (stop === 'there') return;
  for (const g of goals) { const o = R.tracker.active.find((x) => x.def.id === g.id); if (o && o.state !== 'done' && !isTalk(g, (g.params || {}).conversation ?? g.target)) { W.tick(2.5); if (R.ctx.stageId !== st.id) break; o.state = 'done'; R.ctx.doneObjectives.add(g.id); } } W.tick(45);
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); }, few = (l) => ({ n: l.length, first: l.slice(0, Number(process.env.SHOW) || 5) });
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), D = path.join(HERE, '../game/missions'), log = {}, kept = [], lost = [], twice = [], retried = [], after = [], over = [], long = [], choose = []; let talks = 0;
for (const f of fs.readdirSync(D).sort()) if (f.endsWith('.json')) {
  const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), C = new Map((m.dialogue || []).map((c) => [c.id, c]));
  for (const st of m.stages) {
    if (ONLY.length && !ONLY.includes(`${m.id}/${st.id}`)) continue; const own = (st.on_enter || []).filter((a) => a.do === 'play_dialogue').map((a) => C.get(a.conversation)).filter(Boolean); if (!own.length) continue; talks += own.length; const at = `${m.id}/${st.id}`;
    for (const v of [3, 12]) {
      const S = enter(m, st); if (!S) break; const { W, R } = S, D = R.dialogue, mine = [...(D.kept || []).map((k) => [k.conv.id, k.from]), ...[D.cur, ...D.queue].filter((e) => e && e.rest).map((e) => [e.conv.id, e.rest])]; if (v === 3) for (const [c, i] of mine) kept.push(`${at}/${c}${i ? ':' + i : ''}`);
      for (const [c] of mine) if ((C.get(c).choices || []).length) choose.push(`${at}/${c}`);
      play(S, st, v); log[`${at} ${v}`] = [...W.said]; const seen = new Set(); for (const x of W.said) { if (seen.has(x)) twice.push(`${v} m/s ${x}`); seen.add(x); }
      for (const [c, from] of mine) { const said = W.said.filter((x) => x.split(':')[1] === c).length; if (said < C.get(c).lines.length) lost.push(`${v} m/s ${at}/${c}: ${said} of ${C.get(c).lines.length}`); }
      if (!mine.length || v > 3) continue;
      // Retry on the way and Retry at the goal: once more from the start, nothing twice
      for (const when of ['way', 'there']) { const T = enter(m, st), r = T.R; play(T, st, 3, when); if (r.ctx.stageId !== st.id) continue; T.W.fail(); T.W.said.length = 0; T.W.hero = { ...S.start || place(((m.trigger || {}).location)) || T.W.hero }; r.retry(); const n = (r.dialogue.kept || []).length + (r.dialogue.queue.length + (r.dialogue.cur ? 1 : 0)); if (n < 1) retried.push(`${at} ${when}: nothing`); T.W.tick(60); const s2 = new Set(T.W.said); if (s2.size !== T.W.said.length) retried.push(`${at} ${when}: twice`); }
      // Skip: it goes with its stage
      const T = enter(m, st); play(T, st, 3, 'way'); T.W.fail(); T.R.canSkip = true; T.W.said.length = 0; T.R.skip(); T.W.tick(30); if (T.R.ctx.stageId !== '__last' || T.W.said.length || (T.R.dialogue.kept || []).length) after.push(at);
    }
  }
}
// he is put to the place at once: the stage does not go on until it was said, and the scene he came for comes after it
{
  const line = (speaker, en) => ({ speaker, text: { en, hi: en } }), at = 'loc_hastinapura_west_gate', def = (scene) => ({ id: 'made', chapter: 1, trigger: {}, start_stage: 'a', dialogue: [{ id: 'c', kind: 'scripted', max_distance_m: 30, lines: [line('npc_s_doorkeeper', 'The gate is shut!'), line('npc_s_doorkeeper', 'Bring me someone who knows you.')] }, { id: 's', kind: 'cutscene', lines: [line('narrator', 'He waits.')] }],
    stages: [{ id: 'a', on_enter: [{ do: 'play_dialogue', conversation: 'c' }, { do: 'spawn_npc', id: 'd', npc: 'npc_s_doorkeeper', location: at }], objectives: [{ id: 'g', type: 'go_to', location: at, radius_m: 20, hud: 'x' }, ...(scene ? [{ id: 'w', type: 'watch_cutscene', hud: 'x', params: { conversation: 's' } }] : [])], next: 'b' }, { id: 'b', objectives: [{ id: 'zz', type: 'wait', hud: 'x', params: { until_timer: 'never' } }] }] });
  const run = (scene) => { const W = world(def(scene)); W.hero = { x: place(at).x + 1, y: place(at).y }; W.bus.on('StageStarted', (e) => W.said.push('stage ' + e.stageId)); W.runner.start('made'); W.tick(8); const early = W.said.length; W.hero = { x: place(at).x + 0.015, y: place(at).y }; W.tick(30); return [early, ...W.said]; };
  const p1 = run(false), p2 = run(true), order = (l, w) => JSON.stringify(l.slice(1)) === JSON.stringify(w);
  say('the stage goes on when it was said', p1[0] === 1 && order(p1, ['stage a', 'a:c:0', 'a:c:1', 'stage b']), p1); say('the scene of the place comes after it', order(p2, ['stage a', 'a:c:0', 'a:c:1', 'a:s:0', 'stage b']), p2);
}
// a foe who waits at the goal: he speaks while he is fought (nothing is held up by it), and is silent once he is felled, dead or gone
{
  const line = (en) => ({ speaker: 'npc_x_hothead', text: { en, hi: en } }), at = 'loc_hastinapura_west_gate', def = { id: 'made', chapter: 1, trigger: {}, start_stage: 'a', dialogue: [{ id: 'c', kind: 'scripted', max_distance_m: 30, lines: [line('Who sent you, soldier?'), line('Come nearer and find out.')] }],
    stages: [{ id: 'a', on_enter: [{ do: 'spawn_npc', id: 'foe', npc: 'npc_x_hothead', location: at }, { do: 'set_npc_task', id: 'foe', task: 'fight_player' }, { do: 'play_dialogue', conversation: 'c' }], objectives: [{ id: 'g', type: 'defeat', target: 'npc_x_hothead', count: 1, hud: 'x' }], next: 'b' }, { id: 'b', objectives: [{ id: 'zz', type: 'wait', hud: 'x', params: { until_timer: 'never' } }] }] };
  const run = (what, when) => {
    const W = world(def); W.hero = { x: place(at).x + 1, y: place(at).y }; W.bus.on('StageStarted', (e) => W.said.push('stage ' + e.stageId)); W.runner.start('made'); W.tick(8); const kept = W.runner.dialogue.kept.length, foe = [...W.npcs.values()][0];
    const fell = () => { if (what === 'gone') W.npcs.delete(foe.id); else foe[what] = true; W.bus.emit('NpcDown', { entityId: foe.id, npcId: foe.npcId, tag: foe.localId, fled: false, killed: what === 'dead' }); };
    if (when === 'before') { fell(); W.tick(0.5); } W.hero = { x: place(at).x + 0.015, y: place(at).y }; W.tick(1); if (when === 'while') fell(); let s = 0; while (W.runner.ctx.stageId === 'a' && s < 30) { W.tick(0.5); s += 0.5; } W.tick(20); return { kept, s, said: W.said.filter((x) => x.startsWith('a:')).length, left: W.runner.dialogue.kept.length };
  };
  for (const what of ['down', 'dead', 'gone']) for (const when of ['before', 'while']) { if (what === 'gone' && when === 'while') continue; const r = run(what, when); say(`a foe who is ${what} ${when} his words says no more and nobody waits for him`, r.kept === 1 && r.said === (when === 'before' ? 0 : 1) && r.s <= 1.5 && !r.left, r); }
}
// somebody to talk to, in a goal without a place: the marker (and the metres, read from the first of them) is at the nearest he
// has not talked to, while that goal is the one shown
{
  const at = 'loc_hastinapura_west_gate', G = place(at), W = world({ id: 'made', chapter: 1, trigger: {}, start_stage: 'a', dialogue: [], stages: [{ id: 'a', on_enter: ['one', 'two'].map((id) => ({ do: 'spawn_npc', id, npc: 'npc_a_townsman', location: at })),
    objectives: [{ id: 'go', type: 'go_to', location: at, radius_m: 8, hud: 'x' }, { id: 'ask', type: 'talk_to', target: 'npc_a_townsman', count: 2, hud: 'x' }, { id: 'on', type: 'go_to', location: 'loc_hastinapura_palace_gate', radius_m: 8, hud: 'x' }], next: 'pass' }] });
  const B = new Map(), hub = W.runner.hub, seen = []; hub.hud = new Proxy({ blips: B, setBlip: (i, b) => B.set(i, b), clearBlip: (i) => B.delete(i) }, { get: (t, k) => t[k] || none });
  W.hero = { x: G.x, y: G.y + 0.3 }; W.runner.start('made'); const [one, two] = [...W.npcs.values()]; one.pos = { x: G.x + 0.02, y: G.y }; two.pos = { x: G.x + 0.05, y: G.y };
  const look = () => { W.tick(0.3); const [k, b] = [...B][0] || []; seen.push(`${k}${b && b.follow ? '@' + (b.follow === one.id ? 'one' : b.follow === two.id ? 'two' : b.follow) : ''}/${B.size}`); };
  look(); W.hero = { ...G }; look(); W.bus.emit('TalkedTo', { entityId: one.id, npcId: one.npcId }); look(); W.bus.emit('TalkedTo', { entityId: two.id, npcId: two.npcId }); look();
  const want = 'obj:go/2 obj:ask@one/2 obj:ask@two/2 obj:on/1'; say('the marker goes to the one to talk to, then to the next', seen.join(' ') === want, seen.join(' '));
  // whoever is met at the end of a way stands there: the cut of the road does not jump over him
  const past = []; let n = 0;
  for (const f of fs.readdirSync(D).sort()) if (f.endsWith('.json')) { const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')); for (const st of m.stages) st.objectives.forEach((o, i) => {
    if (o.type !== 'talk_to' || o.optional || o.location || !st.objectives.some((x) => x.location && (x.params || {}).cut_to_m)) return; const before = st.objectives.slice(0, i).reverse().find((x) => x.location && !x.optional); if (!before || !(before.params || {}).cut_to_m) return;
    const S = enter(m, st); if (!S) return; const E = S.R.ctx.cleanup.filter((e) => S.R.ctx.matches(o.target, e.entityId, e.npcId, null)).map((e) => S.W.npcs.get(e.entityId)).filter(Boolean), P = place(before.location), rides = JSON.stringify((before.params || {}).passenger || '');
    if (!E.length || E.some((e) => e.task === 'follow_player' || before.target === e.npcId || rides.includes(`"${e.localId}"`))) return; n++; const d = Math.min(...E.map((e) => metres(e.pos, P))); if (d > 120) past.push(`${m.id}/${st.id}/${o.id} ${Math.round(d)} m`);
  }); }
  say('nobody he has to talk to at the end of a cut road was left behind on it', !past.length && n > 0, past.length ? past : { n });
}
if (process.env.LOG) fs.writeFileSync(process.env.LOG, JSON.stringify({ log, kept }, null, 1));
say('talks kept for the goal', kept.length > 25, { talks, kept: kept.length, missions: new Set(kept.map((k) => k.split('/')[0])).size }); console.log('   ' + kept.join(' '));
say('every line of them is said, on foot and at a gallop', !lost.length, few(lost));
say('none of them asks him to choose, which would stop him in a chase or a fight', !choose.length, few(choose)); say('no line of any talk is said twice', !twice.length, few(twice));
say('after Retry they come again, once', !retried.length, few(retried));
say('after Skip they are gone', !after.length, few(after));
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
