// Whom a goal wants the player to talk to, he CAN talk to: for every talk_to, watch_cutscene and choose of every mission whose
// person he has to tap, when it is its turn, the game's own nearestTalkable() (game.js: the Talk button and its prompt) offers
// that person to a hero who stands before him, also with somebody else standing a metre nearer; lying, asleep or beaten before.
// Not only the first of them: a goal may mean several ("sleepers" stands for sleepers_1 to sleepers_5), and at each of them the button is the goal's
// (it said "Talk" there, and the tap opened the menu of the street: nobody woke).
// A goal that asks for N of them has N people there, and each counts once (one drunkard tapped four times was the four at the ring rope).  So none of them
// may be lost on the way: who sneaks up behind one, with a blade or without, cannot take him down (acts.js takedownTarget), before he is talked to or after.
// And in a battle, where the rank and file have no names, each of them has one ("own_men" had none: only the whole id counted, not own_men_1).
// And where some of the same kind lie there beaten from the fight before (npc_a_bandit is the robber who begs and each of the five), nearer to the hero than
// he: the button, the mark, the robot and the picture of the talk are his (the robot asked one who lay there, and the play stood still).
// The one it waits for cannot have been killed on the way either (a fight that a goal asks for, without "non_lethal").
// Wounded men lay there without a button, a soldier who "fights" had none (ch09_the_first_honour stood still there), nor had
// the chief run down before he comes to talk; only the tests' robot got on, it sent the talk itself.  No browser.
// And on a phone the big button is that talk also when a carter's cart or a tied horse stands within his reach behind his back (it said "Take cart",
// and the tap stole it): the button's word and what a tap does, by the real hero.js, rides.js, social.js and controls.js layout().
// With nobody there whom a goal wants, he takes the cart as before.
// And the places they are set down at are no landmarks: the clues on the way say "north of the ford", never "north of the women at the market"
// (locations.json "people"; the real guide.js landmarks() and markWord()).
//   node preview/test_talk_button.mjs        ONLY=mission/stage,...   LIST=1: every goal looked at
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = process.env.SRC || path.join(HERE, 'src/game'), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'talkb_'));
const load = async (f) => { const out = path.join(dir, f.replace('.js', '.mjs')); await build({ entryPoints: [path.join(SRC, f)], outfile: out, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'error' }); return import(pathToFileURL(out)); };
const { Bus, MissionRunner } = await load('mission.js'), { Game } = await load('game.js'), { Guide } = await load('guide.js'); // ---- the hero's own part, for the big button of a phone (no page: what draws or listens is empty)
const empty = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : empty()), apply: () => empty(), set: () => true, construct: () => empty() }), nothing = () => {};
for (const [k, v] of Object.entries({ document: empty(), window: globalThis, matchMedia: () => ({ matches: true, addEventListener: nothing }), location: { search: '', href: 'http://x/' }, localStorage: { getItem: () => null, setItem: nothing }, addEventListener: nothing, innerWidth: 800, innerHeight: 360 })) if (globalThis[k] === undefined) globalThis[k] = v;
const hands = path.join(dir, 'hands.mjs'); await build({ stdin: { contents: "export { HeroControl } from './player/hero.js'; export { Rides } from './player/rides.js'; export { Social } from './player/social.js'; export { Controls } from '../ui/controls.js'; export { Acts } from './player/acts.js'; export { MissionWorld } from './systems.js';", resolveDir: SRC }, outfile: hands, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'error' });
const { HeroControl, Rides, Social, Controls, Acts, MissionWorld } = await import(pathToFileURL(hands));
const { Autopilot } = await load('autopilot.js'), { toldWord } = await load('talk_verbs.js');
// what the button says and what a tap does, with a mount that is not his at `side` metres from the hero (he looks along z)
function bigButton(game, kind, at) {
  const did = [], v0 = game.heroF0(), pos = (x, z) => ({ x: v0.x + x, y: 0, z: v0.z + z }), h = Object.create(HeroControl.prototype), has = (o, l) => { for (const [k, v] of Object.entries(l)) Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); return o; }, g = Object.create(game);
  const hud = { lang: 'en', lastPrompt: null, t: (k) => k, name: (n) => n, item: (n) => n, named: (a, b) => `${a}: ${b}`, prompt(k, t) { this.lastPrompt = k ? t : null; } };
  has(g, { hud, triggers: { offered: null }, heat: { canYield: () => false }, inputLocked: () => false, getOffHint: nothing, travelNow: () => null, interact: () => { did.push('talked'); return true; }, economy: null, curio: null, choice: null, c: { heroControls: null } });
  const cl = { add: nothing, remove: nothing, toggle: nothing, contains: () => false }, w = { current: 'fists', drawn: false, melee: true, bowReady: false };
  has(h, { game: g, weapons: w, mount: { riding: false, driving: false, horseNear: () => false, chariotNear: () => false }, bear: { on: false }, acts: { contextFirst: () => null, contextLast: () => null, doContext: () => false, wheel: { open: false }, layout: nothing }, state: { pos: pos(0, 0), yaw: 0, camYaw: 0 }, carry: { held: null, nearest: () => null }, moves: { swim: false, crouch: false }, bow: { aiming: false }, melee: { foes: () => [] }, satchel: { quick: [], count: () => 0 }, wheelOpen: false, ctxNow: 'foot', w: (k) => k });
  const social = has(Object.create(Social.prototype), { h, menu: null, nearest: () => null }), rides = has(Object.create(Rides.prototype), { h, off: false, list: kind ? [{ kind, x: { pos: pos(...at) } }] : [], take: () => { did.push('took it'); return true; } }); has(h, { social, rides }); rides.init();
  const act = h.contextNow(); g.updatePrompt(); const ui = has(Object.create(Controls.prototype), { h, set: null, touch: { classList: cl }, t: (k) => k, subZone: nothing, patraBtn: () => null, placeRound: nothing, placeButtons(L) { ui.word = L.context && L.context[2]; }, btn: { more: { classList: cl, setAttribute: nothing } }, lastKey: '' });
  ui.layout(act, null); h.doContext(); return `${ui.word}, a tap: ${did.join(' and ') || 'nothing'}`;
}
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
let groups = 0, held = 0, battle = 0, rounds = 0;
// A goal that asks for several, played to its end: they stand round their places as the game sets them down (2.2 m off, some of them on one spot).  Each
// time the mark is at one who has not been told, the button there is his, the tests' robot goes to the same one (it asked the first widow of Dwaraka for
// 15 minutes: she was the nearest), the line counts, and one who is tapped again counts nothing and says so.
function roundOfThem(W, g, o, no) {
  const R = W.runner, G = W.game, said = new Set(), them = [...W.npcs.values()].filter((n) => !n.dead && !n.down && R.ctx.matches(g.target, n.id, n.npcId, null)), base = { ...((g.location && place(g.location)) || (them[0] && them[0].at) || W.hero) };
  them.forEach((n, k) => { const at = Math.hypot(n.at.x - base.x, n.at.y - base.y) < 0.3 ? n.at : base, a = Math.floor(k / 2) * 1.1; n.at = { x: at.x + Math.sin(a) * 0.0022, y: at.y + Math.cos(a) * 0.0022 }; }); W.hero = { x: base.x + 0.008, y: base.y };
  const name = (x) => (x ? x.localId || x.npcId || x.id : 'nobody'), town = !R.ctx.cleanup.some((e) => W.npcs.has(e.entityId) && R.ctx.matches(g.target, e.entityId, e.npcId, null));          // (a group of the town, the gossips of a market: its mark stays at the place, they stand there together)
  for (let k = 1; k <= g.count; k++) {
    let robot = null; Autopilot.prototype.do_talk_to.call({ g: G, talkTo: (x) => { robot = x; x.apTalked = (x.apTalked || 0) + 1; } }, o);
    const n = town ? robot : W.npcs.get(o.whom()), mark = n && n.id; if (!n) return no(`talk ${k} of ${g.count}: the mark is at nobody`); if (said.has(mark)) return no(`talk ${k} of ${g.count}: the mark is at ${name(n)}, who has been told`);
    if (robot !== n) return no(`talk ${k} of ${g.count}: the mark is at ${name(n)}, and the robot goes to ${name(robot)}${robot && said.has(robot.id) ? ', who has been told' : ''}`);
    W.hero = { x: n.at.x, y: n.at.y - 0.0013 }; const b = G.nearestTalkable(); if (!b || b.id !== mark) return no(`talk ${k} of ${g.count}: he stands before ${name(n)}, and the button is for ${name(b)}`);
    R.ctx.hub.bus.emit('TalkedTo', { entityId: mark, npcId: n.npcId }); said.add(mark); const note = o.note; if (o.n !== k || !note || note.en !== `${k} / ${g.count}` || !note.hi || !note.way) return no(`talk ${k} of ${g.count}: the line says ${note ? note.en : 'nothing'}`);
    if (k < g.count) { R.ctx.hub.bus.emit('TalkedTo', { entityId: mark, npcId: n.npcId }); if (o.n !== k) return no(`${name(n)} counts twice`); for (const l of ['en', 'hi']) if (!toldWord(G.talkGoals(), R.ctx, n, l)) return no(`${name(n)} is tapped again, and nothing says that he has been told (${l})`); }
  }
  rounds++;
}
// the names over them in a battle, by the game's own updateTags: whom the goal is about has one, the rest of the rank and file none
function namesInBattle(W, crew) {
  const g = Object.create(W.game), vec = { add: () => vec, distanceTo: () => 5, project: () => vec, x: 0, y: 0, z: 0 }, tags = new Map([...W.npcs.keys(), ...crew.map((x) => x.id)].map((k) => [k, { style: {}, dataset: {}, innerHTML: '' }]));
  for (const [k, v] of Object.entries({ npcs: new Map([...W.npcs, ...crew.map((x) => [x.id, x])]), tags, camera: { position: vec }, c: {}, army: { on: true, state: 'fight' }, sys: { race: null }, cine: null, failInfo: null, headOf: () => vec, inSight: () => true, hud: { lang: 'en', name: (n) => n || 'nobody' } })) Object.defineProperty(g, k, { value: v, configurable: true, writable: true });
  g.updateTags(); return new Set([...tags].filter(([, e]) => e.style.display === 'block').map(([k]) => k));
}

// the game's own rule who can be taken down: he sneaks 1 m behind him, who looks the same way
function takenFromBehind(n, foe, blade) {
  const v = (x, z) => ({ x, y: 0, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; }, sub(o) { return Object.assign(v(this.x - o.x, this.z - o.z)); }, setY() { return this; }, length() { return Math.hypot(this.x, this.z); }, divideScalar(k) { this.x /= k; this.z /= k; return this; }, dot(o) { return this.x * o.x + this.z * o.z; } });
  const a = { id: n.id, kind: 'mission', ref: n, loaded: true, yaw: 0, down: false, pos: () => v(0, 1) }, h = { input: { frameNo: 1 }, moves: { crouch: true }, mount: {}, carry: {}, melee: { spars: new Map(), isFoe: () => foe }, weapons: { drawn: blade, current: 'sword' }, actorsNear: () => [a] };
  return Acts.prototype.takedownTarget.call({ h, state: { yaw: 0, pos: v(0, 0) }, game: { sys: { isFoe: () => foe } } }) === a;
}
if (!takenFromBehind({ id: 'x', npcId: 'npc_x_foe' }, true, false) || !takenFromBehind({ id: 'x', npcId: null }, false, true)) { console.log('FAIL the control: a foe, and a man of no name, can be taken down from behind'); process.exit(1); }
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), D = path.join(HERE, '../game/missions'), bad = new Map(); let looked = 0, own = 0, buttons = 0, others = 0; const fallen = [], saidBy = new Set();
for (const f of fs.readdirSync(D).sort()) if (f.endsWith('.json')) {
  const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
  for (const st of m.stages) for (const g of st.objectives || []) if (TALK.has(g.type) && (!ONLY.length || ONLY.includes(`${m.id}/${st.id}`))) for (const way of ways(m, st.id)) {
    const at = `${m.id} ${st.id}/${g.id} (${g.type} ${g.target})`, W = enter(m, st, way), R = W.runner, no = (why) => bad.set(at, why);
    // what stands before it in the stage is done (its fights too), and its turn comes
    for (const o of st.objectives) { if (o === g) break; const t = R.tracker.active.find((x) => x.def.id === o.id); if (!t || o.optional || (g.optional && P(g, 'after') !== o.id)) continue; if (o.type === 'defeat' && st.complete_when !== 'any') for (const n of W.foes(o)) { n.down = true; if (n.task === 'fight_player') n.task = null; if (!mild(o)) { n.dead = true; W.fought.set(n.id, `${st.id}/${o.id}`); } } if (st.complete_when !== 'any') { t.state = 'done'; R.ctx.doneObjectives.add(o.id); } }
    if (g.type === 'talk_to' && Number(g.count) > 1) {
      // (a group that is no person of the mission's list, the gossips of a market: the game sets them down itself, systems.js)
      if (!/^npc_/.test(g.target) && ![...W.npcs.values()].some((n) => R.ctx.matches(g.target, n.id, n.npcId, null))) MissionWorld.prototype.worldGroup.call({ g: { spawnNpc: (r) => { W.npcs.set(r.entityId, { ...r, id: r.entityId, loaded: true, hp: 100, at: { x: W.hero.x + 1, y: W.hero.y }, get pos() { return f0(this.at); } }); return r.entityId; }, npcs: W.npcs }, ctx: { resolveLocation: () => W.hero }, gap: nothing }, g.target, g, g.location);
      const them = [...W.npcs.values()].filter((n) => !n.dead && R.ctx.matches(g.target, n.id, n.npcId, null)); groups++;
      if (them.length < g.count) no(`it asks for ${g.count} and ${them.length} stand there`); else if (P(g, 'each_once') !== true) no(`it asks for ${g.count}, and one man tapped ${g.count} times is enough (params.each_once)`);
      for (const n of them) for (const blade of [false, true]) { held++; if (takenFromBehind(n, false, blade)) no(`${n.localId || n.npcId} can be taken down from behind${blade ? ' with a blade' : ''}, and then the goal is never done`); }
    }
    if (g.type === 'talk_to' && Number(g.count) > 1) {
      const row = [1, 2].map((k) => ({ id: 'row' + k, npcId: 'npc_s_in_the_row', localId: 'in_the_row_' + k, model: 'soldier', loaded: true, hp: 100, pos: f0(W.hero) })), named = namesInBattle(W, row), them = [...W.npcs.values()].filter((n) => !n.dead && !n.down && R.ctx.matches(g.target, n.id, n.npcId, null)); battle += them.length;
      for (const n of them) if (!named.has(n.id)) no(`${n.localId || n.npcId}, whom it is about, has no name over him in a battle`);
      for (const n of row) if (named.has(n.id)) no('a man of the rank and file has a name over him in a battle');
    }
    // a scene whose speaker is of a kind of whom others lie there beaten, nearer to the hero: he who is up says it (ch08's robber at the rear, the wounded man of the second assault)
    { const conv = (m.dialogue || []).find((d) => d.id === (P(g, 'conversation') || g.target)); for (const sp of new Set((conv ? conv.lines : []).flatMap((l) => [l.speaker, l.view]).filter(Boolean))) { const L = [...W.npcs.values()].filter((n) => n.npcId === sp), U = L.filter((n) => !n.down && !n.dead); if (!U.length || L.length === U.length) continue;
      const was = L.map((n) => n.at); for (const n of L) n.at = { x: W.hero.x, y: W.hero.y + (U.includes(n) ? 0.0025 : 0.0008) }; const x = W.game.npcByMission(sp); saidBy.add(`${m.id}/${st.id}`); if (!U.includes(x)) no(`${sp} speaks, and the picture is of ${x ? x.localId : 'nobody'}, who lies there beaten`); L.forEach((n, i) => { n.at = was[i]; }); } }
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
    // a cart or a horse of the land behind him or at his side: the big button of a phone is still this talk
    const alone = bigButton(W.game, null); if (!/, a tap: talked$/.test(alone)) no(`the big button: ${alone}`);
    for (const [kind, at2] of [['cart', [0, -3]], ['cart', [2.2, 2]], ['pack', [0, -2]], ['war', [-1.5, 1]]]) { const b = bigButton(W.game, kind, at2); buttons++; if (b !== alone) no(`with a ${kind} in reach the big button is "${b}", without it "${alone}"`); }
    // and each of the others who are meant as well ("sleepers" are sleepers_1, sleepers_2 ...; one role may stand at two places): the same button
    // at him, and it is he who is talked to
    for (const x of up) if (x !== n && !(x.down && !n.down)) {
      n.at = { x: W.hero.x + 1, y: W.hero.y }; x.at = { x: W.hero.x, y: W.hero.y + 0.0018 }; others++; const who = x.localId || x.npcId, b = offers() === x.id ? bigButton(W.game, null) : 'none';
      if (b === 'none') { if (x.task !== 'fight_player') no(`no Talk button at ${who}, who is meant as well`); } else if (!/, a tap: talked$/.test(b)) no(`the big button at ${who}, who is meant as well: ${b}`);
      x.at = { x: W.hero.x + 1, y: W.hero.y }; n.at = { x: W.hero.x, y: W.hero.y + 0.0018 };
    }
    // and when others of the same kind lie there beaten from the fight before, one of them nearer to the hero than he: the button, the mark, the robot and
    // the picture of the talk are still at him who is up
    const fell = n.down ? [] : all.filter((x) => x !== n && (x.down || x.dead)); if (fell.length) {
      fallen.push(at); fell.forEach((x, k) => { x.at = { x: W.hero.x + 0.0004 * k, y: W.hero.y + 0.0008 }; }); const name = (x) => (x ? `${x.localId || x.npcId}${x.down ? ', who lies there beaten' : ''}` : 'nobody'), up1 = (x) => all.includes(x) && !x.down && !x.dead;
      let robot = null; const rob = { g: W.game, talkTo: (x) => { robot = x; }, near: () => {} }; if (g.type === 'talk_to') Autopilot.prototype.do_talk_to.call(rob, o); else Autopilot.prototype.conversationTarget.call(rob, o);
      const conv = (m.dialogue || []).find((d) => d.id === (P(g, 'conversation') || g.target)), says = conv && conv.lines.map((l) => l.speaker).find((x) => x === n.npcId);
      for (const [what, x] of [['the button is for', W.game.nearestTalkable()], ['the mark is at', W.npcs.get(o.whom())], ['the robot goes to', robot], ...(says ? [['who speaks is', W.game.npcByMission(says)]] : [])]) if (!up1(x)) no(`${fell.length} of the same kind lie before him: ${what} ${name(x)}`);
      for (const x of fell) x.at = { x: W.hero.x + 1, y: W.hero.y };
    }
    W.npcs.set('other', { id: 'other', npcId: 'npc_x_somebody', model: 'villager', loaded: true, hp: 100, at: { x: W.hero.x, y: W.hero.y + 0.0008 }, get pos() { return f0(this.at); } });
    if (offers() !== n.id) no('somebody who stands a metre nearer takes the button');
    W.npcs.delete('other'); if (g.type === 'talk_to' && Number(g.count) > 1) roundOfThem(W, g, o, no);
  }
}
// nobody there whom a goal wants: he takes it as before
{ const W = world({ id: 'nobody', stages: [] }); for (const [kind, at, says] of [['cart', [0, -3], 'take_cart'], ['cart', [0, 2], 'take_cart'], ['pack', [0, -2], 'take_horse'], ['war', [1, 1], 'take_horse']]) { const b = bigButton(W.game, kind, at); if (b !== `${says}, a tap: took it`) bad.set(`a ${kind} and nobody to talk to`, `the big button is "${b}"`); }
  const far = bigButton(W.game, 'cart', [0, -5]); if (/took it/.test(far)) bad.set('a cart 5 m off', `the big button is "${far}"`); }
// the clues' landmarks: none of the places for people, and none whose word begins like a spot beside something ("north of Beside the pyre")
let marks = 0;
{ const L = JSON.parse(fs.readFileSync(path.join(HERE, '../game/world/locations.json'), 'utf8')).locations, P = new Set(L.filter((l) => l.people).map((l) => l.id)), G = Object.assign(Object.create(Guide.prototype), { t: 0, marks: null, g: { locs: new Map(L.map((l) => [l.id, l])), rawLocation: () => ({ x: 0, y: 0 }) } });
  for (const m of G.landmarks()) { marks++; if (P.has(m.id)) bad.set(m.id, 'a place for people, and the clues name it as a landmark'); const w = G.markWord(m, 'en') || '', h = G.markWord(m, 'hi') || ''; if (/^(beside|before|behind|under|by|where|more|your)\b/i.test(w) || /(के पास|के सामने|के आगे|के पीछे|के नीचे)$|^(जहाँ|जिधर) /.test(h)) bad.set(m.id, `the clues would say "north of ${w}" / "${h}": give it "people"`); }
  if (marks < 300 || P.size < 40) bad.set('the clues', `${marks} landmarks, ${P.size} places for people`); }
fs.rmSync(dir, { recursive: true, force: true });
if (process.env.LIST) console.log('beaten ones of the same kind lie about at:\n     ' + [...new Set(fallen)].join('\n     '));
for (const [k, v] of bad) console.log(`FAIL ${k}: ${v}`);
const few = !ONLY.length && (looked < 300 || rounds < groups); if (few) console.log(`FAIL only ${looked} looked at, ${rounds} of ${groups} played to the last one`);
const rob = fs.readFileSync(path.join(SRC, 'autopilot.js'), 'utf8').replace(/^\s*\/\/.*$/gm, ''), hand = !/!this\.opts\.honest[^\n]*\n?[^\n]*emit\('TalkedTo'/.test(rob); if (hand) console.log('FAIL the robot sends the talk itself in an honest play');
const n = bad.size + (few ? 1 : 0) + (hand ? 1 : 0); console.log(n ? `FAILED: ${n} (${looked} looked at)` : `PASSED: ${looked} looked at, ${others} more who are meant as well, ${new Set(fallen).size} where beaten ones of the same kind lie about, ${saidBy.size} scenes where one of them could have spoken, ${groups} goals that ask for several have them, ${rounds} of them played to the last one with the mark, the button, the robot and the count, ${held} times nobody is taken down from behind, ${battle} of them have a name in a battle, ${own} begin by themselves or are with people of the town; the big button ${buttons} times with a cart or a horse beside him; ${marks} landmarks for the clues, none of them a place for people`); process.exit(n ? 1 : 0);
