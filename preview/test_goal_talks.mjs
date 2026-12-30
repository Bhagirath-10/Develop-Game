// A talk of a stage's start whose speaker stands at the goal, far ahead of the hero, is said when he is there (mission.js
// waitsAtGoal, DialoguePlayer.atGoal): for EVERY stage of every mission that starts a talk, with the places of the map and
// without a browser.  He goes to the goal as the page takes him (its road is cut after 3 s), on foot and at a gallop.
// Every line of such a talk is said once: never twice, not after Retry or Skip either; it goes with its stage.
//      node preview/test_goal_talks.mjs            LOG=file.json: every line said, stage by stage (to compare two versions)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'goal_')), out = path.join(dir, 'o.mjs');
await build({ entryPoints: [process.env.RULES || path.join(HERE, 'src/game/mission.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' });
const { Bus, MissionRunner, textOf } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });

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
  W.settle = (st) => { for (const e of W.runner.ctx.cleanup) { const n = W.npcs.get(e.entityId), a = e.lastTaskAction, p = a && a.task === 'walk_to' && place(a.location); if (n && p) n.pos = { ...p }; } for (const o of st.objectives) if (!o.optional && o.location && place(o.location)) for (const id of [(o.params || {}).passenger].flat()) for (const n of W.npcs.values()) if (id && (n.localId === id || n.npcId === id)) n.pos = { ...place(o.location) }; for (const o of st.objectives) if (/^(escort|follow)$/.test(o.type) && !o.optional && o.location) for (const n of W.npcs.values()) if (n.localId === o.target || n.npcId === o.target) n.pos = { ...place(o.location) }; };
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
    R.tracker.stop(); D.stopAll(); R.queue.start(prev.on_exit, R.ctx); W.settle(prev); for (const o of [...prev.objectives].reverse()) { const as = (o.params || {}).switch_to, who = as && [...W.npcs.values()].find((n) => n.npcId === 'npc_' + as || n.npcId === 'npc_o_' + as.replace(/^p_/, '')), p = (who && who.pos) || (!o.optional && o.location && place(o.location)); if (p) { W.hero = { ...p }; break; } }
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
  const reach = first.radius_m || 8, people = first.type === 'talk_to' ? (first.count || 1) - 1 : 0;          // (several people to talk to: he goes to them, and needs 2.5 s for each after the first)
  for (let i = 0; i < 6000 && metres(W.hero, to) > Math.min(reach, 8) && R.ctx.stageId === st.id; i++) { go(DT); W.tick(DT); const o = R.tracker.active.find((x) => x.def.id === first.id); if (metres(W.hero, to) <= (people ? 8 : reach) && o && o.state === 'active') { if (people) W.tick(people * 2.5); o.state = 'done'; R.ctx.doneObjectives.add(first.id); } }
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
      for (const [c, from] of mine) { if (st.objectives.some((o) => (o.params || {}).eavesdrop_conversation === c)) continue; const said = W.said.filter((x) => x.split(':')[1] === c).length; if (said < C.get(c).lines.length) lost.push(`${v} m/s ${at}/${c}: ${said} of ${C.get(c).lines.length}`); }
      if (!mine.length || v > 3) continue;
      // Retry on the way and Retry at the goal: once more from the start, nothing twice
      for (const when of ['way', 'there']) { const T = enter(m, st), r = T.R; play(T, st, 3, when); if (r.ctx.stageId !== st.id) continue; T.W.fail(); T.W.said.length = 0; T.W.hero = { ...S.start || place(((m.trigger || {}).location)) || T.W.hero }; r.retry(); const n = (r.dialogue.kept || []).length + (r.dialogue.queue.length + (r.dialogue.cur ? 1 : 0)); if (n < 1) retried.push(`${at} ${when}: nothing`); T.W.tick(60); const s2 = new Set(T.W.said); if (s2.size !== T.W.said.length) retried.push(`${at} ${when}: twice`); }
      // Skip: it goes with its stage
      const T = enter(m, st); play(T, st, 3, 'way'); T.W.fail(); T.R.canSkip = true; T.W.said.length = 0; T.R.skip(); T.W.tick(30); if (T.R.ctx.stageId !== '__last' || T.W.said.length || (T.R.dialogue.kept || []).length) after.push(at);
    }
  }
}
// "Listen behind the sura house" (params.eavesdrop_conversation): each is said there and nowhere else, and the goal is over when it was said.  All three
// were heard in one row as he set out, 364 m from the first of them
{ let n = 0; for (const f of fs.readdirSync(D).sort()) if (f.endsWith('.json') && !ONLY.length) { const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
    for (const st of m.stages) { const ears = st.objectives.filter((o) => (o.params || {}).eavesdrop_conversation); if (!ears.length) continue; n++; const { W, R } = enter(m, st), out = []; W.tick(20); const early = W.said.length;
      for (const o of ears) { const to = place(o.location), c = o.params.eavesdrop_conversation, before = W.said.length; let near = 0; for (let i = 0; i < 9000 && R.ctx.stageId === st.id && !R.ctx.doneObjectives.has(o.id); i++) { const d = metres(W.hero, to), k = Math.min(1, 1.6 * DT / Math.max(d, 0.01)); if (d > 1) W.hero = { x: W.hero.x + (to.x - W.hero.x) * k, y: W.hero.y + (to.y - W.hero.y) * k }; else near += DT; const s = W.said.length; W.tick(DT); if (W.said.length > s && metres(W.hero, to) > 30) out.push(`${o.id}: said ${Math.round(metres(W.hero, to))} m off`); }
        const lines = m.dialogue.find((x) => x.id === c).lines.length, said = W.said.slice(before).filter((x) => x.split(':')[1] === c).length; if (said !== lines) out.push(`${o.id}: ${said} of ${lines}`); if (near > 25) out.push(`${o.id}: he stands there ${Math.round(near)} s`); }
      say(`${m.id}/${st.id}: what he goes to overhear is said there, once`, !early && !out.length, { as_he_sets_out: early, out }); } } if (!n && !ONLY.length) say('the places to listen at are looked at', false, 0); }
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
  // in every mission: whom a goal waits for (to talk, to hear, to answer, to bring something) stands within 80 m of where the goal
  // before ended (or walks from there, or is with the player), else the goal names the place he is at; and no goal lies where
  // the mission's own rule about the distance ends it
  const FAR = 80, lost = [], fails = []; let n = 0, k = 0, left = 0, come = 0;
  const seek = (m) => { for (const st of m.stages) {
    const goes = (o) => !o.optional && /^npc_/.test(o.target || '') && (/^(talk_to|recite)$/.test(o.type) || (/^(watch_cutscene|choose)$/.test(o.type) && (o.params || {}).at == null && !(o.params || {}).during) || (o.type === 'deliver' && !o.location && !(o.params || {}).deliver_to));
    const tie = [...(st.fail || []), ...(m.global_fail || [])].map((x) => x.when).filter((w) => w && w.type === 'distance_greater' && !w.entity && w.location && place(w.location)); const near = (o) => o.type === 'escort' || (o.type === 'follow' && !['catch', 'chase', 'catch_m'].some((k) => (o.params || {})[k])) ? Math.min(...['max_distance_m', 'leash_m', 'max_gap_m', 'keep_within_m', 'max_m', 'lose_distance_m'].map((k) => (o.params || {})[k] || Infinity)) : Infinity;
    if (!st.objectives.some((o) => goes(o) || (o.params || {}).cut_to_m || near(o) < Infinity) && !tie.length) continue; const S = enter(m, st); if (!S) continue;
    const C = S.R.ctx, of = (id) => C.cleanup.filter((e) => C.matches(id, e.entityId, e.npcId, null)), pos = (e) => (S.W.npcs.get(e.entityId) || {}).pos; let here = { ...S.W.hero }, cutAt = false;
    const isIn = (e, L) => L.flat().some((t) => t && C.matches(t, e.entityId, e.npcId, null)), along = (e) => (S.W.npcs.get(e.entityId) || {}).task === 'follow_player' || st.objectives.some((q) => { const P = q.params || {}; return isIn(e, [P.passenger, P.chain, q.type === 'escort' ? q.target : null]); });
    const walked = (e) => { const a = (st.on_enter || []).filter((x) => x.do === 'set_npc_task' && (x.id === e.localId || x.id === e.npcId)).pop(); return a && a.task === 'walk_to' && place(a.location); };
    for (const o of st.objectives) {
      if (o.optional) continue; let to = o.location && place(o.location); if (JSON.stringify(st.on_enter || '').includes('teleport') || st.objectives.some((q) => (q.params || {}).switch_to)) break;          // (he is put somewhere: not known here)
      if (goes(o)) { const E = of(o.target).filter(pos); if (E.length) { n++; if (!E.some(along)) { const ways = E.map((e) => { const w = walked(e); return { d: Math.min(metres(pos(e), here), w ? metres(w, here) : 1e9), at: w || pos(e) }; }), b = ways.reduce((x, y) => (y.d < x.d ? y : x)); if (b.d > FAR && !(to && metres(b.at, to) <= FAR)) lost.push(`${m.id}/${st.id}/${o.id} ${Math.round(b.d)} m`); to = b.at; } } }
      // (a road that is cut leaves what stands at its beginning behind: things to take and foes of a later goal without a place)
      // (not the foes whom a goal to hold at this place names as its attackers: foes_come.js sets them 60 to 90 m from it, and they run up; test_foes_come.mjs plays it)
      const brought = (o) => o.type === 'defeat' && st.objectives.some((q) => !q.optional && /^(defend|survive)$/.test(q.type) && (q.params || {}).attackers === o.target && q.location && metres(place(q.location), here) <= FAR);
      if (cutAt && !o.location && brought(o)) come++;
      else if (cutAt && !o.location && /^(collect|defeat)$/.test(o.type)) { const E = [...of(o.target).map((e) => ({ e, p: (S.W.npcs.get(e.entityId) || S.W.props.get(e.entityId) || {}).pos })).filter((x) => x.p && !along(x.e))]; if (E.length) { left++; const d = Math.min(...E.map((x) => metres(walked(x.e) || x.p, here))); if (d > 150) lost.push(`${m.id}/${st.id}/${o.id} ${Math.round(d)} m behind on a road that is cut`); } }
      if ((o.params || {}).cut_to_m) cutAt = true;
      // (nor is one he must stay by lost because he stands far off when it begins, 10 s; where a road is cut between them the clock waits for that: the case below)
      const at0 = place((o.params || {}).start_at) || here, m0 = (o.params || {}).cut_to_m;
      if (near(o) < Infinity && !(o.params || {}).settle_s && !(m0 && o.location && Math.max(...[at0, ...(o.type === 'follow' ? of(o.target).map(pos).filter(Boolean) : [])].map((q) => metres(place(o.location), q))) > m0 + Math.min(80, 2 * m0))) { const E = of(o.target).filter(pos); if (E.length && !E.some((e) => S.W.npcs.get(e.entityId).task === 'follow_player')) { k++; const d = Math.min(...E.map((e) => metres(pos(e), at0))); if (d > near(o)) fails.push(`${m.id}/${st.id}/${o.id} begins ${Math.round(d)} m from ${o.target} (${near(o)})`); } }
      // (one he must stay by is lost when a goal before that one takes him too far from him)
      for (const q of st.objectives.slice(st.objectives.indexOf(o) + 1)) if (to && !q.optional && !(q.params || {}).after && near(q) < Infinity) { const E = of(q.target).filter(pos); if (!E.length || E.some((e) => S.W.npcs.get(e.entityId).task === 'follow_player')) continue; k++; const d = Math.min(...E.map((e) => metres(pos(e), to))); if (d > near(q)) fails.push(`${m.id}/${st.id}/${o.id} ${Math.round(d)} m from ${q.target} (${near(q)})`); }
      if (!to) continue; for (const w of tie) { k++; const d = metres(place(w.location), to); if (d > w.meters) fails.push(`${m.id}/${st.id}/${o.id} ${Math.round(d)} m from ${w.location} (${w.meters})`); }
      here = { ...to };
    }
  } };
  for (const f of fs.readdirSync(D).sort()) if (f.endsWith('.json')) seek(JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')));
  say('who is to be talked to is near, or the goal names his place', !lost.length && n > 100, lost.length ? lost : { n, left, come });
  say('no goal lies so far off that going there fails the mission', !fails.length && k > 0, fails.length ? fails : { k });
  {
  // (and it sees one: a man who must be talked to 600 m from the one he may not leave, and who is to be led while he stands there, a place 5 km off with a rule of 300 m)
  const had = lost.length + fails.length, G = 'loc_hastinapura_west_gate', B = 'loc_kshetra_grama', A = 'loc_hastinapura_palace_gate', talk = { id: 't', type: 'talk_to', target: 'npc_o_kshema', hud: 'x' }, made = (stage, more) => ({ id: 'made', chapter: 1, trigger: { location: A }, start_stage: 'a', dialogue: [], stages: [{ id: 'a', next: 'pass', ...stage }], ...more });
  seek(made({ on_enter: [{ do: 'spawn_npc', id: 'k', npc: 'npc_o_kshema', location: G }, { do: 'spawn_npc', id: 'v', npc: 'npc_vidura', location: A }], objectives: [{ ...talk, location: G }, { id: 'e', type: 'escort', target: 'npc_vidura', location: A, hud: 'x', params: { max_gap_m: 30 } }] })); const one = fails.length + lost.length - had;
  seek(made({ objectives: [{ id: 'g', type: 'go_to', location: B, hud: 'x' }] }, { global_fail: [{ id: 'far', when: { type: 'distance_greater', location: A, meters: 300 } }] })); const two = fails.length + lost.length - had;
  // the riders at the ford: brought by the goal that holds it; without that goal, or where it holds another place, they are left behind
  { const herds = JSON.parse(fs.readFileSync(path.join(D, 'ch12_deed_herds_of_matsya.json'), 'utf8')), before = lost.length, with_ = (f) => { const m = JSON.parse(JSON.stringify(herds)), st = m.stages.find((s) => s.id === 'hold_ford'), h = st.objectives.find((o) => o.type === 'defend'); f(st, h); const c = come; seek(m); const r = [lost.length - before, come - c]; lost.length = before; return r; };
    const as = with_(() => {}), none = with_((st, h) => { st.objectives = st.objectives.filter((o) => o !== h); }), other = with_((st, h) => { h.location = 'loc_hastinapura_west_gate'; }), nobody = with_((st, h) => { delete h.params.attackers; });
    say('foes on the far bank come only to a goal that holds this place and names them', as.join() === '0,1' && [none, other, nobody].every((r) => r.join() === '1,0'), { as, none, other, nobody }); }
  seek(made({ on_enter: [{ do: 'spawn_npc', id: 'k', npc: 'npc_o_kshema', location: G }], objectives: [talk] })); say('and such goals are found', one === 2 && two === 3 && fails.length + lost.length - had === 4, [one, two, fails.length + lost.length - had]);
  }
}
// the priest at the river takes the offering, though his first self still stands at the pyres (ch17_water_for_karna: nobody took it)
{
  const at = 'loc_hastinapura_west_gate', far = 'loc_kshetra_grama', G = place(at), W = world({ id: 'made', chapter: 1, trigger: {}, start_stage: 'a', dialogue: [], stages: [{ id: 'a', on_enter: [far, at].map((l, i) => ({ do: 'spawn_npc', id: 'p' + i, npc: 'npc_dhaumya', location: l })), objectives: [{ id: 'offer', type: 'deliver', target: 'npc_dhaumya', hud: 'x' }], next: 'pass' }] });
  W.hero = { x: G.x + 0.009, y: G.y }; W.runner.start('made'); const done = () => !!W.runner.lastResult || (W.runner.ctx && W.runner.ctx.doneObjectives.has('offer')); [...W.npcs.values()].forEach((n, i) => { n.pos = { ...place(i ? at : far) }; }); W.tick(1); const away = done(); W.hero = { x: G.x + 0.003, y: G.y }; W.tick(1);
  say('he who stands at two places takes what is brought to the nearer one', !away && done(), { away: !!away, near: !!done() });
}
// one to follow who stands at the far end of a road that is still to be cut (a talk holds that back): he is not lost while
// people speak and 20 s besides; ten seconds after the cut he is, if he is let go; and a cut that never comes saves nobody
{
  const at = 'loc_hastinapura_west_gate', far = 'loc_kshetra_grama', L = { speaker: 'hero', text: { en: 'One two three four five six seven eight nine ten.', hi: 'एक दो तीन चार पाँच छह सात आठ नौ दस।' } }, run = (rule, spans, lines = 0) => {
    const W = world({ id: 'made', chapter: 1, trigger: {}, start_stage: 'a', dialogue: [{ id: 'c', kind: 'scripted', lines: Array(lines).fill(L) }], stages: [{ id: 'a', on_enter: [{ do: 'spawn_npc', id: 'k', npc: 'npc_o_kshema', location: far }, ...(lines ? [{ do: 'play_dialogue', conversation: 'c' }] : [])], objectives: [{ id: 'g', type: 'follow', target: 'npc_o_kshema', location: 'loc_hastinapura_palace_gate', hud: 'x', params: { max_distance_m: 10, cut_to_m: 150 } }], next: 'pass' }] });
    let cut = true, lost = 0; if (rule) W.runner.hub.world.roadToCut = (id) => cut && id === 'g'; W.runner.failMission = () => { lost++; }; W.hero = { ...place(at) }; W.runner.start('made');
    return spans.map(([c, secs]) => { cut = c; lost = 0; for (let t = 0; t < secs; t += DT) W.runner.tick(DT); return !!lost; }).join();
  };
  const is = { waits: run(true, [[true, 18], [false, 9], [false, 3]]), never: run(true, [[true, 28], [true, 4]]), talk: run(true, [[true, 40], [false, 9]], 10), old: run(false, [[true, 12]]) };
  say('whoever he follows is not lost while the road to him is still to be cut, but a cut that never comes saves nobody', is.waits === 'false,false,true' && is.never === 'false,true' && is.talk === 'false,false' && is.old === 'true', is);
}
// "Take the fuel at the carts", then "Bring it to the pyres": he stands at the pyres as the stage begins, and it is not brought yet
{
  const home = 'loc_hastinapura_west_gate', far = 'loc_kshetra_grama', run = (more, walk) => {
    const W = world({ id: 'made', chapter: 1, trigger: {}, start_stage: 'a', dialogue: [], stages: [{ id: 'a', on_enter: [], objectives: [{ id: 'take', type: 'collect', target: 'obj_fuel', count: 2, location: far, radius_m: 5, hud: 'x', ...more }, { id: 'bring', type: 'deliver', target: 'obj_fuel', location: home, radius_m: 5, hud: 'x' }], next: 'pass' }] });
    W.hero = { ...place(home) }; W.runner.start('made'); const done = (id) => !!W.runner.lastResult || !!(W.runner.ctx && W.runner.ctx.doneObjectives.has(id)); W.tick(1); const first = done('bring'); if (!walk) return `${first}`;
    W.hero = { ...place(far) }; W.runner.tracker.active[0].met(); W.tick(1); const there = done('bring'); W.hero = { ...place(home) }; W.tick(1); return `${first},${there},${done('bring')}`;
  };
  const is = { gathers_first: run({}, true), optional_first: run({ optional: true }, false) };
  say('what is to be gathered first is not brought because he stands at the place', is.gathers_first === 'false,false,true' && is.optional_first === 'true', is);
}
// one he must fetch first ("Go to the Chedi camp", then "Walk the prince"): he is not lost while the player is on his way to
// him; once he has been near him, or the goal before is done, ten seconds
{
  const at = 'loc_hastinapura_west_gate', far = 'loc_kshetra_grama', run = (steps) => {
    const W = world({ id: 'made', chapter: 1, trigger: {}, start_stage: 'a', dialogue: [], stages: [{ id: 'a', on_enter: [{ do: 'spawn_npc', id: 'k', npc: 'npc_o_kshema', location: far }], objectives: [{ id: 'fetch', type: 'go_to', location: far, radius_m: 5, hud: 'x' }, { id: 'g', type: 'escort', target: 'npc_o_kshema', location: 'loc_hastinapura_palace_gate', hud: 'x', params: { leash_m: 15 } }], next: 'pass' }] }); let lost = 0;
    W.runner.failMission = () => { lost++; }; W.hero = { ...place(at) }; W.runner.start('made'); return steps.map(([m, secs]) => { const F = place(far); W.hero = m === null ? { ...place(at) } : { x: F.x + m / 1000, y: F.y }; lost = 0; for (let t = 0; t < secs; t += DT) W.runner.tick(DT); return !!lost; }).join();
  };
  const is = { on_the_way: run([[null, 40]]), near_then_gone: run([[12, 2], [60, 9], [60, 3]]), fetched_then_gone: run([[3, 2], [60, 9], [60, 3]]) };
  say('whom he must fetch first is not lost while he is on his way to him, but once he was there', is.on_the_way === 'false' && is.near_then_gone === 'false,false,true' && is.fetched_then_gone === 'false,false,true', is);
}
// one whom he walks away from in the middle of a talk: the marker of the goal is at him until he is heard again
{
  const at = 'loc_hastinapura_west_gate', goal = 'loc_hastinapura_palace_gate', P = place(at), line = (speaker) => ({ speaker, text: { en: 'One two three four five six seven eight nine ten.', hi: 'एक दो तीन चार पाँच छह सात आठ नौ दस।' } });
  const run = (speaker, walk, { task = null, type = 'go_to', gone = false, more = {} } = {}) => {
    const W = world({ id: 'made', chapter: 1, trigger: {}, start_stage: 'a', dialogue: [{ id: 'c', kind: 'scripted', max_distance_m: 25, lines: [line(speaker), line(speaker), line(speaker)] }],
      stages: [{ id: 'a', on_enter: [...(gone ? [] : [{ do: 'spawn_npc', id: 'k', npc: 'npc_o_kshema', location: at, ...(task ? { task } : {}) }]), { do: 'play_dialogue', conversation: 'c' }], objectives: [{ id: 'g', type, location: goal, radius_m: 8, hud: 'x', ...more }], next: 'pass' }] });
    const blips = new Map(), hub = W.runner.hub; hub.hud = new Proxy({ blips, setBlip: (i, b) => blips.set(i, b), clearBlip: (i) => blips.delete(i) }, { get: (t, k) => t[k] || none }); W.hero = { x: P.x, y: P.y }; W.runner.start('made'); const seen = [];
    for (const [m, secs] of walk) { W.hero = { x: P.x, y: P.y + m / 1000 }; for (let t = 0; t < secs; t += DT) { const n = [...W.npcs.values()][0]; if (n && task) n.pos = { ...P }; W.runner.tick(DT); const b = blips.get('obj:g'), w = b ? (b.follow ? 'him' : b.location === goal ? 'goal' : '?') : 'none'; if (seen[seen.length - 1] !== w) seen.push(w); } }
    return seen.join(' ');
  };
  const K = 'npc_o_kshema', R = {
    'he walks off and comes back': [run(K, [[2, 1], [40, 4], [10, 3]]), 'goal him goal'], 'a step over the edge for a moment changes nothing': [run(K, [[2, 1], [26, 0.6], [20, 1]]), 'goal'],
    'to and fro over the edge: one change': [run(K, [[2, 1], [27, 2], [24, 0.3], [26, 0.3], [24, 0.3], [26, 0.3], [24, 0.3], [27, 1.5]]), 'goal him'], 'his own words and the storyteller': [run('hero', [[2, 1], [60, 4]]) + '/' + run('narrator', [[2, 1], [60, 4]]) + '/' + run('p_sainik', [[2, 1], [60, 4]]), 'goal/goal/goal'],
    'nobody there': [run(K, [[2, 1], [60, 4]], { gone: true }), 'goal'], 'one who comes after him': [run(K, [[2, 1], [60, 4]], { task: 'follow_player' }), 'goal'], 'a race, one to follow, a fight and a goal against the time keep their marks': [['race', 'follow', 'defeat'].map((type) => run(K, [[2, 1], [60, 4]], { type })).join() + run(K, [[2, 1], [60, 4]], { more: { time_limit_s: 90 } }), 'goal,goal,goalgoal'],
  }, bad = Object.entries(R).filter(([, [is, want]]) => is !== want);
  say('the marker is at whoever waits to be heard, then at the goal again', !bad.length, bad.length ? bad : Object.keys(R).length);
}
if (process.env.LOG) fs.writeFileSync(process.env.LOG, JSON.stringify({ log, kept }, null, 1));
say('talks kept for the goal', kept.length > 25, { talks, kept: kept.length, missions: new Set(kept.map((k) => k.split('/')[0])).size }); console.log('   ' + kept.join(' '));
say('every line of them is said, on foot and at a gallop', !lost.length, few(lost));
say('none of them asks him to choose, which would stop him in a chase or a fight', !choose.length, few(choose)); say('no line of any talk is said twice', !twice.length, few(twice));
say('after Retry they come again, once', !retried.length, few(retried));
say('after Skip they are gone', !after.length, few(after));
// the metres beside the goal are its own (hud.js metresOf), not the next goal's while this one is here
{ const src = fs.readFileSync(path.join(HERE, 'src/game/hud.js'), 'utf8').match(/\n  metresOf\(\) \{(.*)\}\n/)[1], of = new Function(src), blip = (kind) => ({ kind }), read = (objId, ...b) => { const m = new Map(b), r = of.call({ objId, blips: m }); return [...m].filter(([, x]) => x === r).map(([k]) => k)[0] || null; };
  const next = ['obj:back', blip('objective')], S = blip('giver');
  say('a goal that is done where he stands shows no metres of the next one', read('jeer', next) === null && read('back', next) === 'obj:back', '');
  say('a talk on the way shows the way, a job its own mark, no goal none', read(null, ['giver:x', S], next) === 'obj:back' && read('job', ['job:target', blip('objective')]) === 'job:target' && read(null, ['giver:x', S]) === null, ''); }
// a phone set to Hindi reads Hindi, also where a text has no key (201 texts stood there in English: alarms of the field, tips of the lost card)
{ const src = fs.readFileSync(path.join(HERE, 'src/game/game.js'), 'utf8').match(/\n      lookup: (\(key, t\) => \(.*\)),\n/)[1], in_ = (lang) => new Function('HI', `return ${src}`).call({ hud: { lang } }, {}); let n = 0, keyless = 0; const bad = [], dir = path.join(HERE, '../game/missions');
  const walk = (o, f) => { if (!o || typeof o !== 'object') return; if (typeof o.en === 'string' && o.hi) { n++; if (!o.key) keyless++; if (textOf(o, in_('hi')) !== o.hi || textOf(o, in_('en')) !== o.en) bad.push(`${f}: ${o.en.slice(0, 40)}`); } for (const v of Object.values(o)) walk(v, f); };
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) walk(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), f);
  say('every text of the missions comes in Hindi on a Hindi phone, with a key or without', n > 5000 && keyless > 0 && !bad.length, { n, keyless, bad: bad.length, first: bad.slice(0, 3) }); }
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
