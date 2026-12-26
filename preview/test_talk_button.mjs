// Whom a goal wants the player to talk to, he CAN talk to: for every talk_to, watch_cutscene and choose of every mission whose
// person he has to tap, when it is its turn, the game's own nearestTalkable() (game.js: the Talk button and its prompt) offers
// that person to a hero who stands before him, also with somebody else standing a metre nearer; lying, asleep or beaten before.
// The one it waits for cannot have been killed on the way either (a fight that a goal asks for, without "non_lethal").
// Wounded men lay there without a button, a soldier who "fights" had none (ch09_the_first_honour stood still there), nor had
// the chief run down before he comes to talk; only the tests' robot got on, it sent the talk itself.  No browser.
//   node preview/test_talk_button.mjs        ONLY=mission/stage,...   LIST=1: every goal looked at
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = process.env.SRC || path.join(HERE, 'src/game'), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'talkb_'));
const load = async (f) => { const out = path.join(dir, f.replace('.js', '.mjs')); await build({ entryPoints: [path.join(SRC, f)], outfile: out, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'error' }); return import(pathToFileURL(out)); };
const { Bus, MissionRunner } = await load('mission.js'), { Game } = await load('game.js'); fs.rmSync(dir, { recursive: true, force: true });
const json = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/world', f), 'utf8')), LOC = new Map(json('locations.json').locations.map((l) => [l.id, l])), POI = new Map(), none = () => {};
for (const r of json('regions.json').regions) for (const p of [...(r.poi || []), ...(r.settlements || [])]) POI.set(p.id, { x: p.pos_km[0], y: p.pos_km[1] });
const place = (id, n = 0) => { const l = LOC.get(id); if (!l || n > 6) return POI.get(id) || null; const a = l.at || {}, own = l.pos_km ? { x: l.pos_km[0], y: l.pos_km[1] } : place(a.location ?? a.poi ?? a.settlement, n + 1), o = l.offset_m || [0, 0]; return own && { x: own.x + o[0] / 1000, y: own.y + o[1] / 1000 }; };
const TALK = new Set(['talk_to', 'watch_cutscene', 'choose']), P = (o, k) => (o.params || {})[k], mild = (o) => !!(P(o, 'nonlethal') || P(o, 'non_lethal') || P(o, 'scare_only') || P(o, 'tackle') || P(o, 'use_calm'));
const f0 = (p) => ({ x: p.x * 1000, y: 0, z: p.y * 1000 });

// the mission's runner with people who have what the game's rule asks for (model, task, down, dead), and the game's own rule over them
function world(def) {
  const W = { bus: new Bus(), hero: { x: 0, y: 0 }, npcs: new Map(), props: new Map() }; let id = 0;
  const make = (list, r, at, model) => { const e = 'e' + (++id); list.set(e, { id: e, localId: r.localId, npcId: r.npcId, model: r.model || model || '', at: { ...at }, get pos() { return f0(this.at); }, task: r.task || null, loaded: true, hp: 100 }); return e; };
  const find = (l) => W.npcs.get(l) || W.props.get(l), N = (e) => W.npcs.get(e) || {};
  const hub = { bus: W.bus, flags: new Map(), hud: new Proxy({}, { get: () => none }), log: none, lookup: () => null, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 },
    clock: { hour: 9, day: 1, setHour: none }, inventory: { count: () => 9, give: none, take: none, nishka: () => 99, addNishka: none },
    world: { heroId: def.player?.start_as || 'p_sainik', playerPosition: () => W.hero, resolveLocation: (l) => place(l), position: (l) => (find(l) || {}).at || place(l), spawnProp: (model, at, r) => make(W.props, r, at, model), despawn: (e) => W.props.delete(e) },
    npcs: { spawn: (r) => { for (const [k, n] of W.npcs) if (r.localId && n.localId === r.localId) { W.npcs.delete(k); const C = W.runner.ctx.cleanup, i = C.findIndex((e) => e.entityId === k); if (i >= 0) C.splice(i, 1); } return make(W.npcs, r, r.position); },
      setTask: (e, task) => { const n = W.npcs.get(e); if (n) { if (W.game.getsUp) W.game.getsUp(n); n.task = task; } }, position: (e) => N(e).at || null, isDead: (e) => !!N(e).dead, isDown: (e) => !!N(e).down, wasHurtByPlayer: () => false, exists: (e) => W.npcs.has(e), despawn: (e) => W.npcs.delete(e) } };
  W.runner = new MissionRunner(hub, { [def.id]: def }); W.runner.failMission = none;
  const T = W.runner.tracker, defeats = () => T.active.filter((o) => o.state === 'active' && o.def.type === 'defeat');
  W.game = Object.assign(Object.create(Game.prototype), { runner: W.runner, npcs: W.npcs, props: W.props, state: { yaw: 0 }, heroF0: () => f0(W.hero), seated: () => false });
  W.game.sys = { activeDefeat: defeats, defeatEntities: (d) => W.foes(d), isFoe: (n) => !n.dead && !n.down && (n.task === 'fight_player' || defeats().some((o) => W.foes(o.def).includes(n))) };
  W.foes = (d) => { const g = P(d, 'group'), ids = [d.target, ...(Array.isArray(g) ? g : g ? [g] : [])]; return [...W.npcs.values()].filter((n) => ids.some((t) => t && W.runner.ctx.matches(t, n.id, n.npcId, null))); };
  return W;
}
const nexts = (s) => (typeof s.next === 'string' ? [s.next] : (Array.isArray(s.next) ? s.next : s.branches || []).map((b) => b.goto)).filter((x) => x && x !== 'pass' && x !== 'fail');
// the ways to a stage: the shortest one through each stage that leads to it
function ways(def, id) {
  const from = new Map([[def.start_stage, null]]), q = [def.start_stage]; while (q.length) { const s = q.shift(); for (const n of nexts(def.stages.find((x) => x.id === s) || {})) if (!from.has(n)) { from.set(n, s); q.push(n); } }
  const to = (k) => { const w = []; for (; k; k = from.get(k)) w.unshift(k); return w; }; if (id === def.start_stage) return [[id]];
  return def.stages.filter((s) => from.has(s.id) && s.id !== id && nexts(s).includes(id)).map((s) => to(s.id)).filter((w) => !w.includes(id)).map((w) => [...w, id]);
}
// he comes to the stage: every fight before it is won, by a player who strikes to kill where the goal lets him
function enter(m, st, way) {
  const keep = (l) => (l || []).filter((a) => /spawn|npc_task/.test(a.do)), quiet = (s) => ({ ...s, checkpoint: s.id === st.id, fail: [], on_exit: keep(s.on_exit), on_enter: keep(s.on_enter) });
  const def = { ...m, global_fail: [], approaches: undefined, retry: { skip_after_fails: 1 }, stages: m.stages.map((s) => (s === st ? { ...quiet(s), next: '__last', branches: undefined } : quiet(s))).concat({ id: '__last', objectives: [{ id: 'zz', type: 'wait', hud: 'x', params: { until_timer: 'never' } }] }) };
  const W = world(def), R = W.runner; W.fought = new Map(); W.hero = { ...(place((m.trigger || {}).location) || place((m.giver || {}).location) || { x: 0, y: 0 }) }; R.start(m.id);
  for (let i = 1; i < way.length; i++) {
    const prev = def.stages.find((s) => s.id === way[i - 1]);
    for (const o of prev.objectives) if (o.type === 'defeat') for (const n of W.foes(o)) { n.down = true; if (n.task === 'fight_player') n.task = null; if (!mild(o)) { n.dead = true; W.fought.set(n.id, `${prev.id}/${o.id}`); } }
    // (who attacks him without being a goal can be struck dead as well: systems.js damage)
    if (!prev.objectives.some((o) => o.type !== 'defeat' && (P(o, 'nonlethal') || P(o, 'non_lethal')))) for (const n of W.npcs.values()) if (n.task === 'fight_player' && !n.down) { n.down = n.dead = true; n.task = null; W.fought.set(n.id, `${prev.id}, where he attacks`); }
    R.tracker.stop(); R.dialogue.stopAll(); R.queue.start(prev.on_exit, R.ctx);
    for (const o of [...prev.objectives].reverse()) { const p = !o.optional && o.location && place(o.location); if (p) { W.hero = { ...p }; break; } }
    R.enterStage(way[i]);
  }
  return W;
}
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), D = path.join(HERE, '../game/missions'), bad = new Map(); let looked = 0, own = 0;
for (const f of fs.readdirSync(D).sort()) if (f.endsWith('.json')) {
  const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
  for (const st of m.stages) for (const g of st.objectives || []) if (TALK.has(g.type) && (!ONLY.length || ONLY.includes(`${m.id}/${st.id}`))) for (const way of ways(m, st.id)) {
    const at = `${m.id} ${st.id}/${g.id} (${g.type} ${g.target})`, W = enter(m, st, way), R = W.runner, no = (why) => bad.set(at, why);
    // what stands before it in the stage is done (its fights too), and its turn comes
    for (const o of st.objectives) { if (o === g) break; const t = R.tracker.active.find((x) => x.def.id === o.id); if (!t || o.optional || (g.optional && P(g, 'after') !== o.id)) continue; if (o.type === 'defeat' && st.complete_when !== 'any') for (const n of W.foes(o)) { n.down = true; if (n.task === 'fight_player') n.task = null; if (!mild(o)) { n.dead = true; W.fought.set(n.id, `${st.id}/${o.id}`); } } if (st.complete_when !== 'any') { t.state = 'done'; R.ctx.doneObjectives.add(o.id); } }
    const o = R.tracker.active.find((x) => x.def.id === g.id); if (!o) continue; if (o.state === 'waiting') R.tracker.tick(0.01);
    for (let t = 0; t < 1; t += 0.1) { if (g.type !== 'talk_to' && !o.waits) break; R.tick(0.1); }
    if (g.type !== 'talk_to' && !(o.person && !o.started && P(g, 'at') == null)) { own++; continue; }          // (it begins by itself)
    const all = [...W.npcs.values()].filter((n) => R.ctx.matches(g.target, n.id, n.npcId, null)); if (!all.length) { own++; continue; }          // (somebody of the town: systems.js ensureEntity)
    looked++; const up = all.filter((n) => !n.dead); if (!up.length) { no(`he may be dead by then: killed in ${W.fought.get(all[0].id)}, a fight without "non_lethal"`); continue; }
    const n = up.find((x) => !x.down) || up[0], how = [n.down && 'lies there beaten', /lying/.test(n.model) && 'lies there', n.task && `task ${n.task}`].filter(Boolean).join(', ') || 'stands there';
    for (const x of W.npcs.values()) if (x !== n) x.at = { x: W.hero.x + 1, y: W.hero.y }; n.at = { x: W.hero.x, y: W.hero.y + 0.0018 };          // (the others away; he 1.8 m before the hero, who looks at him)
    if (n.task === 'fight_player' && g.type !== 'talk_to') { no('he fights the player who is to talk to him, and may be struck dead'); continue; }
    const offers = () => { const b = W.game.nearestTalkable(); return b && b.id; };
    if (process.env.LIST) console.log(`     ${at}: ${how}`);
    if (offers() !== n.id) { no(`no Talk button: he ${how}`); continue; }
    W.npcs.set('other', { id: 'other', npcId: 'npc_x_somebody', model: 'villager', loaded: true, hp: 100, at: { x: W.hero.x, y: W.hero.y + 0.0008 }, get pos() { return f0(this.at); } });
    if (offers() !== n.id) no('somebody who stands a metre nearer takes the button');
  }
}
for (const [k, v] of bad) console.log(`FAIL ${k}: ${v}`);
const few = !ONLY.length && looked < 300; if (few) console.log(`FAIL only ${looked} looked at`);
const rob = fs.readFileSync(path.join(SRC, 'autopilot.js'), 'utf8').replace(/^\s*\/\/.*$/gm, ''), hand = !/!this\.opts\.honest[^\n]*\n?[^\n]*emit\('TalkedTo'/.test(rob); if (hand) console.log('FAIL the robot sends the talk itself in an honest play');
const n = bad.size + (few ? 1 : 0) + (hand ? 1 : 0); console.log(n ? `FAILED: ${n} (${looked} looked at)` : `PASSED: ${looked} looked at, ${own} begin by themselves or are with people of the town`); process.exit(n ? 1 : 0);
