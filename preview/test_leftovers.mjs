// Whoever fights the player in a stage has gone when a later stage asks him to hold out ("defend", "survive"): foes_come.js sends
// every hostile man of the mission to the player as such a goal begins, however far off he stands, also one whom nobody has beaten
// (his goal was optional, or no goal named him).  So archers shot into the camp at night, and riders came to the bed of arrows.
// Every way through every mission is walked with the game's own rules of names (src/game/mission.js: spawn_npc, despawn,
// set_npc_task, who answers to an id), no man falls but by a goal that must be won.  A man of an earlier stage who is still
// hostile then, and whom no goal of this stage names, is a fault, but for the battles in STAYS.  (Seen in the browser before they were
// sent off: the mahout struck the unarmed player from 60 prana to 2 while the fire passed.)   node preview/test_leftovers.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import * as THREE from 'three';

const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = process.env.MISSIONS || path.join(HERE, '../game/missions');
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'left_')), out = path.join(dir, 'o.mjs');
await build({ entryPoints: [path.join(HERE, 'src/game/mission.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' });
const { MissionCtx, ACTIONS } = await import(pathToFileURL(out)), { Leavers } = await import('./src/game/comings.js'); fs.rmSync(dir, { recursive: true, force: true });

// the same fight goes on, or they are the ones who come after him
const STAYS = {
  'ch03_karnas_charge/the_roofs': [['citizens', 'panchala_archers'], 'the fight in the same streets goes on'],
  'ch03_the_second_assault/the_flank': [['satyajit_cars'], 'the same battle, he turns from the line to its flank'],
  'ch15_outside_the_wheel_k/mace': [['obj_outrider'], 'the same fight at the mouth of the wheel'],
  'ch15_the_elephant_screen_k/bhima': [['obj_axe_captain'], 'the same fight round the elephant'],
  'ch16_the_arrow_carrier_k/cart_fire': [['pandava_skirmish'], 'the same battle, at the carts'],
};
// whose death the mission has told: he does not stand there in this stage, nor later (Drona stood beside the player while the fire of
// his own son passed, Abhimanyu beside those who came for his body, Shishupala at the crowning)
const DEAD = {
  ch09_the_first_honour: { the_son: ['shishupala'] },
  ch14_the_eighth_day_p: { the_turn: ['iravan'] },
  ch14_the_first_morning_k: { sunset: ['shveta', 'uttara'] }, ch14_the_first_morning_p: { sunset: ['shveta', 'uttara'] },
  ch15_the_elephant_screen_p: { elephant: ['satyajit'] },
  ch15_outside_the_wheel_k: { dusk: ['abhimanyu'] }, ch15_outside_the_wheel_p: { pinned: ['abhimanyu', 'sumitra'] },
  ch15_ashvatthama_is_dead_k: { ride: ['drupada', 'virata'], narayana: ['drona'] }, ch15_ashvatthama_is_dead_p: { elephant: ['drupada', 'virata'], narayana: ['drona'] },
  ch16_the_search_at_the_lake_k: { the_rout: ['shalya'] }, ch16_the_search_at_the_lake_p: { shalya_duel: ['shalya'] },
};
// who has fallen and stays where he fell: from this stage on he lies there by his model (acting_rules.js), not only for the seconds of a line
const LIE = {
  ch15_the_elephant_screen_k: { arjuna: ['bhagadatta', 'supratika'] }, ch15_the_elephant_screen_p: { arjuna: ['bhagadatta', 'supratika'] },
  ch15_the_night_of_torches: { the_dart: ['ghatotkacha'] },
  ch16_the_sunken_wheel: { take_home: ['karna'] },
  ch16_the_search_at_the_lake_p: { after: ['duryodhana'] },
};
const LIES = /(^|_)(dead|lying)(_|$)|_covered/;
const HOLDS = new Set(['defend', 'survive']), ORDERS = new Set(['spawn_npc', 'despawn', 'set_npc_task']);
const P = (o, k) => (o.params || {})[k], list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

// one stage of one way: the men (cleanup) and what each has to do (task)
function ctxOf(def, S) {
  let n = S.n; const task = new Map(S.task), none = () => {};
  const hub = { log: none, lookup: () => null, flags: new Map(), world: { resolveLocation: () => ({ x: 0, y: 0 }), playerPosition: () => ({ x: 0, y: 0 }), despawn: none, spawnProp: () => null, position: () => null },
    npcs: { spawn: (a) => { const id = 'e' + n++; task.set(id, { task: a.task || null, since: null }); return id; }, despawn: (id) => task.delete(id), setTask: (id, t) => { if (task.has(id)) task.set(id, { task: t, since: null }); }, position: () => null, exists: (id) => task.has(id), isDead: () => false } };
  const c = new MissionCtx(def, hub, null, null); c.cleanup = S.men.map((e) => ({ ...e }));
  return { c, task, get n() { return n; } };
}
const manOf = (c, target) => { const s = new Set(c.entitiesFor(target)); for (const e of c.cleanup) if (e.npcId === target) s.add(e); return [...s]; };          // (systems.js entities)
const menOf = (c, o) => [...new Set([o.target, ...list(P(o, 'group')).filter((x) => typeof x === 'string')].filter(Boolean).flatMap((t) => manOf(c, t)))];          // (systems.js defeatEntities)
const named = (c, stage) => new Set((stage.objectives || []).flatMap((o) => [...(o.type === 'defeat' ? menOf(c, o) : []), ...['attackers', 'threat'].filter((k) => typeof P(o, k) === 'string').flatMap((k) => manOf(c, P(o, k)))]));

export function leftovers(def, each, scenes) {
  const stages = new Map((def.stages || []).map((s) => [s.id, s])), talks = new Map((def.dialogue || []).map((d) => [d.id, d])), found = new Map(), seen = new Set(); let ways = 0;
  const todo = [{ id: def.start_stage || def.stages[0].id, men: [], task: [], n: 0 }];
  while (todo.length) {
    const S = todo.pop(), stage = stages.get(S.id); if (!stage) continue;
    const key = S.id + '|' + S.men.map((e) => `${e.localId}:${JSON.stringify(S.task.find((t) => t[0] === e.entityId) || 0)}`).join(',') + JSON.stringify([S.approach, S.side]); if (seen.has(key)) continue; seen.add(key); if (++ways > 20000) throw new Error(def.id + ': too many ways');
    const W = ctxOf(def, S), { c, task } = W; c.stageId = S.id;
    const act = (a) => { if (!a || !ORDERS.has(a.do)) return; ACTIONS[a.do](a, c); for (const t of task.values()) if (!t.since) t.since = S.id; };
    for (const a of stage.on_enter || []) act(a);
    const goals = stage.objectives || [];
    if (each) each(S.id, c.cleanup.filter((e) => task.has(e.entityId)).map((e) => e.localId), c.cleanup);
    if (scenes) scenes(stage, new Set(c.cleanup.filter((e) => task.has(e.entityId)).flatMap((e) => [e.localId, e.npcId])), S.way || S.id);
    // a goal over more than one man gives them the order to fight, where none of them has it (mission_twists.js reinforce)
    for (const o of goals) if (o.type === 'defeat' && !P(o, 'champion') && !P(o, 'scare_only') && (o.count || 1) > 1) { const m = menOf(c, o).filter((e) => task.has(e.entityId)); if (m.length && !m.some((e) => task.get(e.entityId).task === 'fight_player')) for (const e of m) if (!task.get(e.entityId).task) task.set(e.entityId, { task: 'fight_player', since: S.id }); }
    if (goals.some((o) => HOLDS.has(o.type))) {
      const mine = named(c, stage);
      for (const e of c.cleanup) { const t = task.get(e.entityId); if (t && t.task === 'fight_player' && t.since !== S.id && !mine.has(e)) { const at = `${def.id}/${S.id}`; if (!found.has(at)) found.set(at, new Map()); found.get(at).set(e.localId, t.since); } }
    }
    // who had to be beaten lies there
    const must = goals.filter((o) => !o.optional), sure = stage.complete_when !== 'any' || must.length === 1;
    for (const o of must) if (sure && o.type === 'defeat') for (const e of menOf(c, o).filter((x) => task.has(x.entityId)).slice(0, o.count || 1)) { task.delete(e.entityId); c.cleanup.splice(c.cleanup.indexOf(e), 1); }
    // an answer of a talk may send somebody away: every answer is a way of its own
    const said = [...new Set([...goals.map((o) => P(o, 'conversation') || o.target), ...[...(stage.on_enter || []), ...(stage.on_exit || [])].map((a) => a.conversation)])].map((id) => talks.get(id)).filter(Boolean);
    const answers = said.flatMap((d) => d.choices || []).map((x) => (x.effects || []).filter((a) => ORDERS.has(a.do))).filter((x) => x.length);
    // (the plan he chose and the side he is on stay the same: who rode for the drums does not come by the road of the open battle)
    const next = [], once = { approach: S.approach, side: S.side }; let more = true;
    for (const x of [...goals.flatMap((o) => [o.goto, o.on_fail]), ...list(stage.next)]) { const id = (x && x.goto) || x, c0 = x && x.if, k = !c0 ? null : c0.type === 'approach_is' ? ['approach', c0.approach] : c0.type === 'flag' && c0.flag === 'dharma.side' ? ['side', c0.equals] : null; if (!stages.has(id)) continue;
      if (!k) { if (more) next.push({ id, ...once }); continue; } const has = once[k[0]] || { not: [] }; if (!more || (has.is ? has.is !== k[1] : has.not.includes(k[1]))) continue;
      next.push({ id, ...once, [k[0]]: { is: k[1] } }); if (has.is) more = false; else once[k[0]] = { not: [...has.not, k[1]] }; }
    const keep = () => ({ men: c.cleanup.map((e) => ({ ...e })), task: [...task].map(([k, v]) => [k, { ...v }]), n: W.n }), now = keep();
    for (const ans of [[], ...answers]) {
      const X = ctxOf(def, now); X.c.stageId = S.id; for (const a of [...ans, ...(stage.on_exit || []).filter((x) => ORDERS.has(x.do))]) { ACTIONS[a.do](a, X.c); for (const t of X.task.values()) if (!t.since) t.since = S.id; }
      for (const { id, approach, side } of next) todo.push({ id, approach, side, men: X.c.cleanup, task: [...X.task], n: X.n, way: `${S.way || S.id} > ${id}` });
    }
  }
  return found;
}

// Whoever speaks in a scene, or is shown in it, stands there on EVERY way to it: Kripa spoke at dawn and only Nila was in the picture, for he had been
// set down at the gate and the player came from the drain (ch17_deed_night_raid).  Not asked: who gives the mission, and who tells of far things
const TELLERS = new Set(['npc_sanjaya', 'npc_o_w_singing_suta']);
export function unseen(m, k = {}) {
  const D = new Map((m.dialogue || []).map((d) => [d.id, d])), out = new Map(), walk = (x, f) => { if (Array.isArray(x)) x.forEach((y) => walk(y, f)); else if (x && typeof x === 'object') { f(x); Object.values(x).forEach((y) => walk(y, f)); } };
  const called = (x) => { const o = new Set(); walk(x, (a) => { if (a.do === 'spawn_npc') { o.add(a.id); o.add(a.npc); } }); return o; }, known = called(m);
  const talksOf = (st) => { const o = new Set(), add = (v) => { if (!D.has(v) || o.has(v)) return; o.add(v); for (const c of D.get(v).choices || []) add(c.then); }; walk(st, (x) => { for (const v of Object.values(x)) if (typeof v === 'string') add(v); }); return [...o].map((v) => D.get(v)); };
  leftovers(m, null, (stage, men, way) => { const said = talksOf(stage), more = called([stage.on_exit || [], said]);
    for (const d of said) if (d.kind === 'cutscene') for (const who of new Set((d.lines || []).flatMap((l) => [l.speaker, l.view]))) {
      if (!who || TELLERS.has(who) || !(/^npc_/.test(who) || known.has(who)) || (m.giver && m.giver.npc === who)) continue; k.looked = (k.looked || 0) + 1;
      if (!men.has(who) && !more.has(who)) { const key = `${m.id}/${stage.id} ${d.id}: ${who}`; if (!out.has(key)) out.set(key, new Set()); out.get(key).add(way); } } });
  return out;
}

const laidAtEnd = new Map(); let n = 0, bad = 0, holds = 0; const used = new Set(), ok = (yes, text) => { n++; if (!yes) { bad++; console.log('FAIL ' + text); } };
// the check itself: a man nobody has to beat comes along; one sent off by his group's name, or one of this stage's own goal, does not
{
  const st = (id, next, on_enter, objectives) => ({ id, next, on_enter, objectives }), foe = { do: 'spawn_npc', id: 'riders_1', npc: 'npc_x', model: 'soldier', task: 'fight_player' }, hold = { id: 'h', type: 'survive' };
  const run = (on_enter, more = []) => leftovers({ id: 'm', stages: [st('a', 'b', [foe], [{ id: 'g', type: 'go_to' }]), st('b', null, on_enter, [hold, ...more])] }).size;
  ok(run([]) === 1, 'the check sees a hostile man of the stage before'); ok(run([{ do: 'despawn', id: 'riders' }]) === 0, 'sent off by the name of his group he is gone'); ok(run([{ do: 'set_npc_task', id: 'riders_1', task: 'flee' }]) === 0, 'one who runs is no foe');
  ok(run([], [{ id: 'd', type: 'defeat', target: 'riders', count: 1 }]) === 0, 'whom this stage names belongs to it'); ok(leftovers({ id: 'm', stages: [st('a', 'b', [foe], [{ id: 'g', type: 'defeat', target: 'riders' }]), st('b', null, [], [hold])] }).size === 0, 'who had to be beaten is beaten');
  ok(leftovers({ id: 'm', stages: [st('a', 'b', [foe], [{ id: 'g', type: 'defeat', target: 'riders', optional: true }, { id: 'w', type: 'wait' }]), st('b', null, [], [hold])] }).size === 1, 'the men of an optional goal may be left');
}
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); if (!m.stages) continue;
  holds += m.stages.filter((s) => (s.objectives || []).some((o) => HOLDS.has(o.type))).length;
  const T = DEAD[m.id] || {}, order = m.stages.map((x) => x.id), stand = new Set(), saw = new Set(), up = new Set(), here = new Set();
  const last = new Set(m.stages.filter((x) => !list(x.next).some((y) => order.includes((y && y.goto) || y))).map((x) => x.id));
  const left = leftovers(m, (id, men, all) => { if (last.has(id)) for (const e of all) if (e.kind === 'npc' && LIES.test(e.model || '')) (laidAtEnd.get(m.id) || laidAtEnd.set(m.id, new Set()).get(m.id)).add(e.model);
    for (const [from, who] of Object.entries(LIE[m.id] || {})) if (order.indexOf(id) >= order.indexOf(from)) for (const w of who) for (const e of all.filter((x) => x.localId === w)) { here.add(`${from}: ${w}`); if (!LIES.test(e.model || '')) up.add(`${id}: ${w}`); }
    for (const w of men) saw.add(w); for (const [from, who] of Object.entries(T)) if (order.indexOf(id) >= order.indexOf(from)) for (const w of who) if (men.includes(w)) stand.add(`${id}: ${w}`); });
  for (const [from, who] of Object.entries(T)) { ok(order.includes(from), `${m.id}: no stage ${from}`); for (const w of who) { ok(saw.has(w), `${m.id}: ${w} of the list DEAD is not in it any more`); const at = [...stand].filter((x) => x.endsWith(': ' + w)).map((x) => x.split(':')[0]); ok(!at.length, `${m.id}: ${w} is dead since before ${from} and stands there in ${at.join(', ')}`); } }
  for (const [from, who] of Object.entries(LIE[m.id] || {})) for (const w of who) { ok(here.has(`${from}: ${w}`), `${m.id}: ${w} of the list LIE is not there from ${from} on`); const at = [...up].filter((x) => x.endsWith(': ' + w)).map((x) => x.split(':')[0]); ok(!at.length, `${m.id}: ${w} has fallen before ${from} and stands in ${at.join(', ')}`); }
  for (const [at, men] of left) { const stay = (STAYS[at] || [[]])[0]; for (const w of stay) if (men.has(w)) used.add(at + ' ' + w); const who = [...men].filter(([w]) => !stay.includes(w)); ok(!who.length, `${at}: ${who.map(([w, s]) => `${w} (of ${s})`).join(', ')} may still be there and is sent at the player; "despawn", or "set_npc_task" "flee" where he is in sight`); }
}
// who lies there as the mission ends is not told to walk off (the people of a won mission are: comings.js Leavers): a minute long, while the player stands before him and
// looks, he lies where he lay; when the player looks away he is gone.  A man who stands does walk off.  He is asked as the last stage has him, in every mission that ends with one
{
  const minute = (model, looks = true) => { const n = { id: 'n', model, pos: new THREE.Vector3(0, 0, 4), loaded: true, obj: { visible: true }, task: null }, npcs = new Map([['n', n]]); let see = true, moved = 0, next = null;
    const g = { npcs, runner: { ctx: null, dialogue: { cur: null, queue: [] } }, state: { pos: new THREE.Vector3() }, sceneOf: (p) => p, heroF0: () => new THREE.Vector3(), f0ToKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }), despawnNpc: (id) => { npcs.delete(id); n.gone = true; }, bus: { on: (e, f) => { if (e === 'MissionStarted') next = f; } } }, L = new Leavers(g);
    L.seen = () => see; L.retire('n'); for (let t = 0; t < 60; t += 0.1) { if (!looks && t > 5) see = false; L.update(0.1); if (n.task === 'walk_to' && !n.gone) moved += 0.14; } const gone = !!n.gone; if (next) next(); return { gone, moved: Math.round(moved), next: !!n.gone }; };
  const stood = minute('guard'); ok(stood.gone && stood.moved > 20, `one who stands walks off and goes: ${JSON.stringify(stood)}`); let all = 0;
  for (const [id, models] of laidAtEnd) for (const model of models) { all++; const see = minute(model), away = minute(model, false); ok(see.next, `${id}: ${model} still lies there when the next mission begins`); ok(!see.gone && !see.moved, `${id}: ${model} lies there as it ends, and is ${see.gone ? 'taken away before his eyes' : 'moved'}${see.moved ? `, drawn ${see.moved} m over the ground` : ''}`); ok(away.gone && !away.moved, `${id}: ${model} is still there when the player has looked away`); }
  ok(laidAtEnd.size >= 12, `only ${laidAtEnd.size} missions end with one who lies there`); console.log(`${laidAtEnd.size} missions end with ${all} who lie there`);
}
for (const [at, [men]] of Object.entries(STAYS)) for (const w of men) ok(used.has(at + ' ' + w), `${at}: ${w} is in the list STAYS and is not there any more: take him out`);
{ const k = {}, all = []; for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) { const m = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); if (m.stages) for (const [what, ways] of unseen(m, k)) all.push(`${what}, on the way ${[...ways].sort((a, b) => a.length - b.length)[0]} (${ways.size})`); }
  { const m = JSON.parse(fs.readFileSync(path.join(DIR, 'ch17_deed_night_raid.json'), 'utf8')); for (const st of m.stages) if (/^k_ditch/.test(st.id)) delete st.on_exit; ok(unseen(m).size === 1, 'the check finds Kripa at dawn, set down on the way by the gate only'); }
  ok(k.looked > 1000, `too few speakers looked at (${k.looked})`); ok(!all.length, `${all.length} speak or are shown in a scene and stand nowhere:\n   ${all.join('\n   ')}`); }
console.log(bad ? `FAILED: ${bad} of ${n}` : `PASSED: ${n} checks, ${holds} stages that are to be held`); process.exit(bad ? 1 : 0);
