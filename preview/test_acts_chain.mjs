// Big missions (src/game/acts_chain.js, docs/design/26-big-missions.md N1): two short mission files in a row, played as
// the three acts of ONE mission.  The files are made here (they are not shipped): act 1 and act 2 are parts of the first
// file, act 3 is the second one, and another hero plays it.
//   1. (no browser) the page's own code - campaign.js, mission.js, acts_chain.js, progress.js, session.js, saves.js - over a
//      stand-in world: the way through; a fail, Retry, From start, Skip and Quit in each act; a save and its load in each
//      act, under the title and between two acts; "Later" and back from the map; a next act that is not open, that cannot
//      be read or that breaks as it begins; the hero, the hour, the horse and the chariot; the medals, the time and the
//      earnings of the whole.  Every way is walked again with its repair cut out, and must then fail.
//   2. (no browser) saves from before: at every story mission of the game, at its start and at each checkpoint, and at a
//      checkpoint that is no longer in the file: each loads, and the story goes on.
//   3. a phone held sideways (800x360, touch): the same two files in the real page, with a reload between two acts, "Later"
//      by a tap, the start from the map, Retry, the pass card of the whole, the Journey and Replay; and the real pair.
//   cd preview && npm run build && node test_acts_chain.mjs      (PART=night: the three heroes of The Night of the Dice)
// Env: SIM_ONLY=1 (1 and 2 alone, no browser), CI=1 (slow-runner waits).  Writes preview/out/acts_chain/report.json and pictures;
// exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '..'), OUT = path.join(HERE, 'out', 'acts_chain');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const report = { started: new Date().toISOString(), checks: [], shots: [] }; let failed = false;
const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined && (!ok || process.env.VERBOSE) ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`); };
const finish = () => { fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1)); const n = report.checks.filter((c) => c.ok).length; console.log(`ACTS_CHAIN: ${failed ? 'FAILED' : 'ALL PASSED'} (${n}/${report.checks.length})`); process.exit(failed ? 1 : 0); };

// ------------------------------------------------------------------ the two short files
const T = (en, hi) => ({ en, hi: hi || en });
const live = (id, s, more = {}) => ({ id, hud: T('Wait here', 'यहाँ रुकें'), checkpoint: true, objectives: [{ id: id + '_o', type: 'survive', hud: T('Wait here', 'यहाँ रुकें'), params: { seconds: s } }], ...more });
const flag = (f) => ({ do: 'set_flag', flag: f, value: true });
const base = (id, title, loc, npc, hero, needs, hours, money) => ({ schema_version: '1.0', id, kind: 'story', chapter: 1, title, summary: title, giver: { npc, location: loc, blip: { icon: 'story', letter: 'A', color: 'gold' } },
  trigger: { type: 'enter_blip', location: loc, radius_m: 3, ask_to_start: true }, availability: { requires: needs.map((f) => ({ type: 'flag', flag: f, equals: true })), hours, repeatable: false }, player: { start_as: hero, loadout: [], keep_loadout_after: true },
  retry: { from: 'checkpoint', skip_after_fails: 2, on_death: 'fail_mission' }, replay: { allowed: true }, global_fail: [], dialogue: [], outcomes: [], cleanup: { despawn_mission_entities: true }, rewards: { nishka: money, xp: 10 * money, flags: { [id + '.done']: true } } });
const medal = (id, f) => ({ id, text: T('Medal ' + id), check: { type: 'flag', flag: f, equals: true } });
const BIG = { id: 'big_test', of: 3, title: T('The Long Road', 'लंबी राह') };
const act12 = (s = 3) => ({ ...base('t_road_a', T('The First Steps', 'पहले कदम'), 'loc_school_armoury', 'npc_o_armoury_master', 'p_sainik', [], { from: 6, to: 12 }, 5),
  big: { ...BIG, act: 1, next: 't_road_b', hook: T('Two short walks, then a third.', 'दो छोटे सफ़र, फिर तीसरा।'), acts: [{ stage: 'gate', title: T('At the Gate', 'द्वार पर') }] }, start_stage: 'yard', medals: [medal('a1', 't.a1'), medal('a2', 't.a2')],
  stages: [live('yard', s, { next: 'well' }), live('well', s, { next: 'gate', on_exit: [{ do: 'give_item', item: 'item_test_key', count: 1 }] }), live('gate', s, { next: 'gate2', on_exit: [flag('t.gate_done')] }), live('gate2', s, { next: 'pass' })] });
const act3 = (s = 3) => ({ ...base('t_road_b', T('The Last Mile', 'आख़िरी कोस'), 'loc_arena_gate', 'npc_vidura', 'p_bhanu', ['t_road_a.done'], { from: 17, to: 19 }, 7), big: { ...BIG, act: 3 }, start_stage: 'road', medals: [medal('b1', 't.b1')],
  stages: [live('road', s, { next: 'end' }), live('end', s, { next: 'pass' })] });
const line = (m) => ({ id: m.id, kind: m.kind, chapter: 1, title: m.title, summary: m.summary, place: m.giver.location, hero: m.player.start_as, availability: m.availability, medals: m.medals.map((x) => ({ id: x.id, text: x.text })), big: m.big, replay: true, sets: [] });

// ------------------------------------------------------------------ the stand-in world (the page's code round it is real)
let clock = 1000; performance.now = () => clock;          // (the title stands for its seconds: a clock of our own)
const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const src = (f) => import(path.join(HERE, 'src', f));
const { Campaign, CampaignTriggers } = await src('game/campaign.js'), { MissionRunner, MissionLog, Bus } = await src('game/mission.js'), { ProgressGuard } = await src('game/progress.js'), { Session } = await src('ui/session.js');
const { ActsChain, bigRows, bigCard, filesOf, nextIds } = await src('game/acts_chain.js'), HR = await src('game/heroes_rules.js'), { isDark } = await src('game/dark.js'), { journeyState, srcFromGame } = await src('ui/journey.js');
const UI = JSON.parse(fs.readFileSync(path.join(HERE, 'site/assets/game/ui_data.json'), 'utf8')), MDIR = path.join(HERE, 'site/assets/game/missions');
const noop = new Proxy(() => null, { get: (t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : () => null) });
const fast = globalThis.setTimeout; globalThis.setTimeout = (fn, ms, ...a) => fast(fn, Math.min(ms, 5) + (ms > 5000 ? 4000 : 0), ...a);          // (waits of the page: at once; its time limits stay limits)

function makeSim(files, opts = {}) {
  const bus = new Bus(), flags = new Map([['prologue.done', true]]), items = new Map(), served = new Map(files.map((m) => [m.id, m]));
  let reads = 0; globalThis.fetch = async (url) => { const id = path.basename(String(url), '.json'); reads++; if (opts.unread && opts.unread(id, reads)) return { ok: false }; const m = served.get(id) || (opts.real && fs.existsSync(path.join(MDIR, id + '.json')) ? JSON.parse(fs.readFileSync(path.join(MDIR, id + '.json'), 'utf8')) : null); return { ok: !!m, json: async () => JSON.parse(JSON.stringify(m)) }; };
  const hash = (id) => { let h = 2166136261; for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const loc = (id) => (id ? { x: 10 + (hash(id) % 500) / 100, y: 10 + ((hash(id) >>> 9) % 500) / 100 } : null), V = (k) => new THREE.Vector3(k.x * 1000, 2, -k.y * 1000);
  const state = { pos: V({ x: 1, y: 1 }), yaw: 0 }, km = () => ({ x: state.pos.x / 1000, y: -state.pos.z / 1000 });
  const hudT = { blips: new Map(), timers: new Map(), lang: 'en', said: [], cardLeft: 0, card: { classList: { remove() {}, add() {} }, style: {}, dataset: {} }, setBlip(id, i) { this.blips.set(id, i); }, clearBlip(id) { this.blips.delete(id); }, toast(t) { this.said.push(t); }, render: {} };
  const hud = new Proxy(hudT, { get: (t, k) => (k in t ? t[k] : () => null) }), dark = { get size() { return isDark(g) ? 1 : 0; } };
  const progress = { chapter: 1, dharma: 30, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 };
  const g = { hour: 8, money: 0, items, cine: null, passResult: null, passShown: false, endingRunning: false, choice: null, coldOpen: false, failInfo: null, flags, progress, hud, bus, state, params: new URLSearchParams(''), cards: [], placed: [],
    setHour(h) { this.hour = h; }, endCine() {}, location: loc, sys: { builtTile: () => true, day: 1, boards: [] }, text: (t) => (t && t.en) || '', world: { tileAt: () => ({ tile: { region: 'kuru' } }) }, onItems() {}, stopArchery() {}, clearDropped() {}, setMoon() {}, ensureGiver() {},
    heroF0: () => state.pos.clone(), f0ToKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }), kmToF0: V, sceneOf: (p) => p.clone(), onGround: (p) => p.setY(2), free: (p) => p, inputLocked: () => false, placeHero(p, yaw) { state.pos.copy(p); state.yaw = yaw; this.placed.push(km()); } };
  const inventory = { count: (i) => items.get(i) || 0, give: (i, n = 1) => { items.set(i, (items.get(i) || 0) + n); }, take: (i, n = 1) => { items.set(i, Math.max(0, (items.get(i) || 0) - n)); }, addNishka: (n) => { g.money += n; }, nishka: () => g.money, set: (i, n) => items.set(i, n), setNishka: (n) => { g.money = n; } };
  const npcs = new Proxy({}, { get: (t, k) => (k === 'spawn' ? () => 'n' + Math.random() : () => null) });
  const hub = { bus, flags, progress, hud, inventory, lookup: null, log() {}, npcs, missionLog: new MissionLog(), clock: { get hour() { return g.hour; }, setHour: (h) => { g.hour = h; }, setMoon() {}, setAir() {} }, world: { heroId: 'p_sainik', playerPosition: () => { const k = km(); return { x: k.x, y: k.y, z: 0 }; }, resolveLocation: loc, position: () => null } };
  hub.world = new Proxy(hub.world, { get: (t, k) => (k in t ? t[k] : () => null) });
  for (const k of ['addXp', 'addDharma', 'addStanding', 'addSkill']) hub[k] = () => {};
  g.hub = hub; const runner = new MissionRunner(hub, {}); g.runner = runner;
  // the hero played, the two others with their own purse and place (heroes.js needs bodies and a world to stand in)
  const H = g.heroes = { active: 'p_sainik', recs: {}, switches: 0, changes: [], take() { return { ...HR.startRecord(this.active), money: g.money, dharma: progress.dharma, xp: progress.xp, items: Object.fromEntries(items), place: null }; },
    async change(id, o = {}) { this.recs[this.active] = { ...this.take(), at: km() }; this.active = id; this.switches++; hub.world.heroId = id; this.changes.push(id); const r = this.recs[id] || HR.startRecord(id); delete this.recs[id]; this.put(r); if (o.place) g.placeHero(o.place.pos, o.place.yaw); return true; },
    put(r) { g.money = r.money || 0; progress.xp = r.xp || 0; items.clear(); for (const [i, n] of Object.entries(r.items || {})) items.set(i, n); }, prepare() {}, async ground() {}, async settle() {}, reset() { this.active = 'p_sainik'; this.recs = {}; hub.world.heroId = 'p_sainik'; },
    toSave(place) { const cp = runner.busy ? runner.cp || runner.startCp : null; return { active: this.active, heroes: { ...Object.fromEntries(Object.entries(this.recs).map(([k, r]) => [k, HR.toEntry(k, r, 1)])), [this.active]: HR.toEntry(this.active, { ...this.take(), place }, 1) }, cp }; },
    fromSave(s) { const { active, recs } = HR.readHeroes(s); this.active = active; hub.world.heroId = active; this.recs = recs; const e = recs[active]; delete recs[active]; this.put(e); } };
  bus.on('MissionStarted', (e) => { const h = HR.missionHero(runner.missions[e.missionId], H.active); if (h !== H.active) { H.change(h); } g.started = (g.started || 0) + 1; g.medalsAtStart = { id: e.missionId, medals: [...((hub.missionLog.passed.get(e.missionId) || {}).medals || [])] }; });
  bus.on('MissionPassed', (e) => { g.passResult = e.result; });
  bus.on('MissionFailed', (e) => { g.failInfo = e; }); bus.on('MissionRetry', () => { g.failInfo = null; }); bus.on('MissionEnded', () => { g.failInfo = null; });
  const mount = opts.mount || { riding: false, driving: false, chariot: null, dismount() { this.riding = false; }, leaveChariot() { this.driving = false; } };
  const ui = { mode: 'play', restoring: false, saves: [], c: { loadAroundKm: async () => true }, medals: { rp: null, want() {}, finish() { this.rp = null; }, hideNext() {} }, autosave() { this.saves.push(1); } };
  g.c = { heroControls: { mount, c: { ui } } };
  const data = { ...UI, missions: [...files.map(line), ...(opts.real ? UI.missions : [])] };
  g.campaign = new Campaign(g, data); g.campaign.eventsOn = false; g.triggers = new CampaignTriggers(hub, runner, {}, g.campaign);
  if (!opts.noActs) g.acts = new ActsChain(g); const guard = g.progressGuard = new ProgressGuard(g);
  bus.on('MissionEnded', (e) => g.campaign.onEnded(e));   const session = new Session({ game: () => g, gameApi: () => ({ teleport: () => { const k = loc(g.def.giver.location); state.pos.copy(V(k)); return true; }, face() {} }), state, world: { toWorldKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }), tileAt: () => ({ tile: { region: 'kuru' } }) }, manifest: () => ({ start: { x_km: 1, y_km: 1 } }), placeKm: (x, y) => { state.pos.copy(V({ x, y })); }, loadAroundKm: async () => true, timeName: () => 'day', setTimeName() {} });
  g.session = session; if (opts.cut) opts.cut(g);
  // a frame as game.js has it: the runner, the map, the safety net, then what comes after a pass
  const frame = async (dt = 0.1) => {
    clock += dt * 1000; if (g.lost) return; if (!g.passShown) runner.tick(dt); g.triggers.tick(dt); g.campaign.tick(dt); guard.tick(dt);
    if (!(g.acts && g.acts.tick()) && g.passResult && !g.passShown) { g.passShown = true; g.cards.push({ id: runner.lastResult.missionId, whole: g.acts ? g.acts.whole(runner.missions[runner.lastResult.missionId]) : null }); }
    await new Promise((r) => (g.acts && g.acts.flow && g.acts.flow.step === 'set' ? fast(r, 1) : setImmediate(r)));          // (what the page waits for takes real time)
  };
  const until = async (fn, s = 60) => { for (let t = 0; t < s * 10; t++) { if (fn()) return true; await frame(); } return !!fn(); };
  const S = { g, runner, H, ui, session, guard, frame, until, hud, loc, km, state, flags, items, bus, served, mount, dark,
    at: () => (runner.ctx ? `${runner.ctx.def.id}/${runner.ctx.stageId}` : null), stage: (id, s) => until(() => runner.ctx && runner.state === 'stage' && runner.ctx.stageId === id && !(g.acts && g.acts.flow), s),
    begin: async (id) => { await g.campaign.load(id); g.def = runner.missions[id]; state.pos.copy(V(loc(g.def.giver.location))); return g.triggers.accept(id); },
    walkTo: async (id) => { state.pos.copy(V(loc(files.find((m) => m.id === id).giver.location))); return until(() => { if (runner.busy) return true; if (g.triggers.offered === id) g.triggers.accept(id); return runner.busy || !!(g.acts && g.acts.flow); }, 60); },
    save: () => JSON.parse(JSON.stringify(session.snapshot())), load: async (s) => { ui.restoring = true; try { return await session.restore(JSON.parse(JSON.stringify(s))); } finally { ui.restoring = false; } }, fail: () => runner.failMission('test', 'test', false) };
  return S;
}

// ------------------------------------------------------------------ 1. the ways through (each returns what is wrong, or null)
const PAIR = () => [act12(), act3()];
const ok = (c, why) => { if (!c) throw new Error(why); };
const near = (a, b, m) => Math.hypot(a.x - b.x, a.y - b.y) * 1000 <= m;
const W = {
  // from the first step to the last: no card between, one at the end, everything added up
  async whole(cut, o = {}) {
    const S = makeSim(PAIR(), { cut, ...o }), { g } = S; g.money = 100; S.items.set('item_own', 2); await S.begin('t_road_a'); ok(S.at() === 't_road_a/yard', 'act 1 did not begin'); S.flags.set('t.a1', true); S.flags.set('t.b1', true);
    ok(await S.stage('gate'), 'act 2 did not come'); const titles = () => g.acts.log.filter((l) => l.k === 'title').map((l) => l.act); ok(titles().join() === '2', 'no title before act 2');
    ok(await S.until(() => g.acts.flow && g.acts.flow.n === 3), 'no title before act 3'); ok(!g.cards.length && !g.passResult, 'a pass card between two acts'); ok(S.dark.size, 'it is not dark under the title');
    ok(await S.stage('road'), 'act 3 did not begin'); ok(!S.dark.size, 'it stays dark'); ok(S.H.active === 'p_bhanu', 'the wrong hero'); ok(near(S.km(), S.loc('loc_arena_gate'), 3), 'he is not at its place'); ok(g.hour >= 17 && g.hour <= 19, 'not its hour: ' + g.hour);
    ok(near(S.H.recs.p_sainik.at, S.loc('loc_school_armoury'), 3), 'the first hero was carried away'); ok(S.H.recs.p_sainik.money === 105 && S.H.recs.p_sainik.items.item_own === 2, 'the first hero lost what is his');
    ok(await S.until(() => g.cards.length), 'no card at the end'); const c = g.cards[0], w = c.whole; ok(g.cards.length === 1 && w, 'not one card for the whole'); ok(w.ids.join() === 't_road_a,t_road_b', 'not both files on the card');
    ok(w.files[0].rec.medals.join() === 'a1' && w.files[1].rec.medals.join() === 'b1', 'the medals of the acts'); ok(w.d.money === 12 && w.d.xp === 120, 'the earnings: ' + JSON.stringify(w.d));
    const p = g.hub.missionLog.passed, sum = p.get('t_road_a').seconds + p.get('t_road_b').seconds; ok(Math.abs(w.s - sum) <= 1 && w.s >= 17 && w.s <= 21, `the time: ${w.s} of ${sum}`); ok(p.get('t_road_a').medals.join() === 'a1' && p.get('t_road_b').medals.join() === 'b1', 'the records');
    ok(g.started === 2, 'started ' + g.started);
  },
  // a fail and Retry in each act: back at the act's checkpoint, no second title; From start: the act, not the file
  async retry(cut) {
    const S = makeSim(PAIR(), { cut }), { g, runner } = S; await S.begin('t_road_a'); await S.stage('well'); S.fail(); runner.retry(); ok(S.at() === 't_road_a/well', 'retry in act 1: ' + S.at());
    await S.stage('gate2'); S.fail(); runner.retry(); ok(S.at() === 't_road_a/gate2', 'retry in act 2'); S.fail(); runner.restart(); ok(S.at() === 't_road_a/gate', 'From start in act 2 goes to ' + S.at()); ok(S.items.get('item_test_key') === 1, 'the key of act 1 is lost');
    await S.frame(); ok(!g.acts.flow, 'a second title for the same act'); ok(await S.stage('end'), 'act 3 not reached'); S.fail(); runner.retry(); ok(S.at() === 't_road_b/end', 'retry in act 3'); S.fail(); runner.restart(); ok(S.at() === 't_road_b/road', 'From start in act 3');
    ok(await S.until(() => g.cards.length), 'no card'); ok(g.cards[0].whole.ids.length === 2 && g.cards[0].whole.d.money === 12, 'the card after the retries');
  },
  // skipped parts lead on, over the title of an act and into the next file
  async skip(cut) {
    const S = makeSim(PAIR(), { cut }), { g, runner } = S; await S.begin('t_road_a'); await S.stage('well');
    const skip = () => { S.fail(); runner.retry(); S.fail(); ok(runner.canSkip, 'no Skip'); runner.skip(); }; skip(); ok(await S.stage('gate'), 'act 2 after a skip'); await S.stage('gate2'); skip(); ok(await S.stage('road'), 'act 3 after a skip');
    await S.stage('end'); skip(); ok(await S.until(() => g.cards.length), 'no card'); ok(g.cards[0].whole.ids.length === 2, 'the card');
  },
  // Quit on the fail card: of act 2 he starts at act 2 again, from the map; act 3 as well
  async quit(cut) {
    const S = makeSim(PAIR(), { cut }), { g, runner } = S; await S.begin('t_road_a'); await S.stage('gate2'); g.money += 3; S.fail(); runner.quit(); await S.frame(1); ok(!runner.busy && !g.acts.flow, 'he is not free'); const nx = g.campaign.next(); ok(nx && nx.id === 't_road_a', 'the map shows ' + (nx && nx.id));
    g.money = 50; ok(await S.walkTo('t_road_a'), 'not offered'); ok(await S.stage('gate'), 'not at act 2: ' + S.at()); ok(S.items.get('item_test_key') === 1, 'without the key of act 1'); ok(g.money === 50, 'his money changed: ' + g.money); ok(near(S.km(), S.loc('loc_school_armoury'), 3), 'not where it began');
    ok(await S.stage('end'), 'act 3'); S.fail(); runner.quit(); await S.frame(1); ok(g.campaign.next().id === 't_road_b', 'act 3 is not next'); ok(await S.walkTo('t_road_b'), 'act 3 not offered'); ok(await S.stage('road'), 'act 3 from the map'); ok(await S.until(() => g.cards.length), 'no card');
    const w = g.cards[0].whole; ok(w.ids.length === 2, 'the card'); ok(w.s >= 17 && w.s <= 24, 'the time: ' + w.s);
  },
  // a call or an empty battery at any moment: the page is gone, another one loads the last save
  async reload(cut) {
    const S = makeSim(PAIR(), { cut }), { g } = S; const saves = []; await S.begin('t_road_a'); let last = ''; g.bus.on('MissionEnded', (e) => { if (e.passed && g.acts.st.phase === 'between') saves.push(['between', null, S.save()]); });
    while (!g.cards.length && saves.length < 40) { const f = g.acts.flow, w = f ? `${f.kind}:${f.step}` : g.acts.st && g.acts.st.phase === 'between' ? 'between' : S.at(); if (w !== last) { last = w; saves.push([w, S.at(), S.save()]); } await S.frame(); }
    ok(saves.some((x) => x[0] === 'between') && saves.some((x) => x[0] === 'next:title') && saves.some((x) => x[0] === 'stage:title'), 'not every moment was seen: ' + saves.map((x) => x[0]));
    for (const [w, at, s] of saves) {
      const N = makeSim(PAIR(), { cut }); await N.load(s); const act3 = /^next|between/.test(w) || (at || '').startsWith('t_road_b');
      if (at && !act3) ok(N.at() === at, `${w}: back at ${N.at()}, not ${at}`); else ok(await N.stage(at ? at.split('/')[1] : 'road', 12), `${w}: act 3 did not come (${N.at()}, ${JSON.stringify(N.g.acts.st)})`);
      ok(await N.until(() => N.g.cards.length, 80), `${w}: no end`); const c = N.g.cards[0]; ok(N.g.cards.length === 1 && c.whole && c.whole.ids.length === 2, `${w}: the card is not for the whole`); ok(c.whole.d.money === 12, `${w}: earned ${c.whole.d.money}`); ok(c.whole.s >= 14 && c.whole.s <= 24, `${w}: ${c.whole.s} s`);
    }
  },
  // Later on the title of act 3 and of act 2: free where he stands; a save and a load; back from the map
  async later(cut) {
    const S = makeSim(PAIR(), { cut }), { g, runner } = S; await S.begin('t_road_a'); ok(await S.until(() => g.acts.flow && g.acts.flow.n === 2), 'no title'); g.acts.later(); await S.frame(1); ok(!runner.busy && !g.acts.flow && !S.dark.size, 'he is not free'); ok(S.hud.said.some((t) => /Act 2/.test(t)), 'nothing said');
    ok(near(S.km(), S.loc('loc_school_armoury'), 3) && !g.cards.length, 'he was moved, or a card came'); for (let k = 0; k < 60; k++) await S.frame(0.5); ok(!runner.busy && !g.acts.flow, 'it began by itself'); ok(S.hud.blips.has('giver:t_road_a'), 'no mark on the map'); g.setHour(23);
    const N = makeSim(PAIR(), { cut }); await N.load(S.save()); await N.frame(1); ok(!N.runner.busy, 'busy after the load'); ok(await N.walkTo('t_road_a'), 'act 2 is not offered'); ok(await N.stage('gate'), 'act 2 is not where it goes on: ' + N.at()); ok(N.items.get('item_test_key') === 1, 'the key'); ok(N.g.hour < 13, 'the hour of the act: ' + N.g.hour);
    ok(await N.until(() => N.g.acts.flow && N.g.acts.flow.n === 3), 'no title of act 3'); const was = N.km(), hour = N.g.hour; N.g.acts.later(); await N.frame(1); ok(!N.runner.busy && N.H.active === 'p_sainik' && near(N.km(), was, 1) && Math.abs(N.g.hour - hour) < 0.1, 'something was changed before Later: ' + JSON.stringify([N.at(), N.H.active, N.km(), was, N.g.hour, hour])); ok(!N.g.passResult && !N.g.cards.length, 'a card came after Later');
    const M = makeSim(PAIR(), { cut }); await M.load(N.save()); for (let k = 0; k < 30; k++) await M.frame(0.5); ok(!M.runner.busy, 'it began by itself after the load'); ok(M.g.campaign.next().id === 't_road_b', 'next'); ok(await M.walkTo('t_road_b'), 'act 3 not offered'); ok(await M.stage('road'), 'act 3'); ok(await M.until(() => M.g.cards.length), 'no card'); ok(M.g.cards[0].whole.ids.length === 2 && M.g.cards[0].whole.d.money === 12, 'the card of the whole');
  },
  // the hero changed by his own hand after Later: act 2 is still its hero's, and the other's things stay his
  async hero(cut) {
    const S = makeSim(PAIR(), { cut }), { g } = S; await S.begin('t_road_a'); await S.until(() => g.acts.flow && g.acts.flow.n === 2); g.acts.later(); await S.frame(1); await S.H.change('p_vasanti'); g.money = 33; S.items.set('item_hers', 1);
    ok(await S.walkTo('t_road_a'), 'not offered'); ok(await S.stage('gate'), 'not at act 2'); ok(S.H.active === 'p_sainik', 'played by ' + S.H.active); ok(S.items.get('item_test_key') === 1 && !S.items.get('item_hers'), 'the things of the wrong hero'); ok(S.H.recs.p_vasanti.money === 33 && S.H.recs.p_vasanti.items.item_hers === 1, 'she lost what is hers');
    S.fail(); S.runner.restart(); ok(S.at() === 't_road_a/gate' && S.H.active === 'p_sainik', 'From start');
  },
  // act 3 waits for something else first: he is told what, and gets it from the map when that is done
  async gate(cut) {
    const F = [act12(), { ...base('t_prep', T('The Prep', 'तैयारी'), 'loc_arena', 'npc_drona', 'p_sainik', ['t_road_a.done'], undefined, 1), kind: 'prep', medals: [], start_stage: 'p', stages: [live('p', 1, { next: 'pass' })] }, act3()]; F[2].availability.requires.push({ type: 'flag', flag: 't_prep.done', equals: true });
    const S = makeSim(F, { cut }), { g } = S; await S.begin('t_road_a'); ok(await S.until(() => g.acts.st && g.acts.st.phase === 'later'), 'no Later'); ok(!g.acts.flow && !S.runner.busy, 'a title for an act that is not open'); ok(S.hud.said.some((t) => /The Prep/.test(t)), 'not told what comes first: ' + S.hud.said); ok(g.campaign.next().id === 't_prep', 'next is not the prep');
    ok(await S.walkTo('t_prep'), 'the prep'); ok(await S.until(() => g.passShown), 'no card of the prep'); g.passShown = false; g.passResult = null; ok(await S.walkTo('t_road_b'), 'act 3 not offered'); ok(await S.until(() => g.cards.length === 2), 'no card'); ok(g.cards[1].whole && g.cards[1].whole.ids.length === 2, 'the card of the whole');
  },
  // the file of act 3 cannot be read (no net), or it breaks as it begins: free play, light, its mark on the map
  async broken(cut) {
    let bad = true; const S = makeSim(PAIR(), { cut, unread: (id) => bad && id === 't_road_b' }), { g } = S; await S.begin('t_road_a'); ok(await S.until(() => g.acts.log.some((l) => l.k === 'later'), 80), 'it hangs'); ok(!S.dark.size && !S.runner.busy && !g.acts.flow, 'dark or stuck'); bad = false; ok(await S.walkTo('t_road_b'), 'not offered once it can be read'); ok(await S.stage('road'), 'act 3');
    const N = makeSim(PAIR(), { cut }); await N.begin('t_road_a'); const acc = N.g.triggers.accept.bind(N.g.triggers); N.g.triggers.accept = () => { throw new Error('test'); }; ok(await N.until(() => N.g.acts.log.some((l) => l.k === 'later'), 80), 'it hangs (2)'); ok(!N.dark.size && !N.runner.busy, 'dark or stuck (2)'); N.g.triggers.accept = acc; ok(await N.walkTo('t_road_b'), 'not offered (2)');
    const M = makeSim(PAIR(), { cut }); await M.begin('t_road_a'); M.H.change = () => new Promise(() => {}); ok(await M.until(() => M.g.acts.log.some((l) => l.k === 'later'), 120), 'it hangs (3)'); ok(!M.dark.size && !M.runner.busy, 'dark or stuck (3)');
  },
  // the safety net: between two acts, and nothing comes
  async net(cut) { const S = makeSim(PAIR(), { cut }), { g } = S; await S.begin('t_road_a'); g.acts.go = () => {}; await S.until(() => g.acts.st && g.acts.st.phase === 'between'); ok(await S.until(() => g.acts.st.phase === 'later', 40), 'between for ever'); ok(await S.until(() => S.hud.blips.has('giver:t_road_b'), 20), 'no mark on the map'); },
  // the file changed since the save: its stage, or the whole act, is gone
  async gone(cut) {
    const S = makeSim(PAIR(), { cut }); await S.begin('t_road_a'); await S.stage('gate2'); const s = S.save(); S.g.money = 9; const F = PAIR(); F[0].stages = F[0].stages.filter((x) => !x.id.startsWith('gate')); F[0].stages[1].next = 'pass'; delete F[0].big.acts;
    const N = makeSim(F, { cut }); const r = await N.load(s); ok(N.at() === 't_road_a/yard' && N.runner.state === 'stage', `${N.at()} ${N.runner.state}`); ok(r.mission && r.mission.gone === 'gate2', 'not told'); ok(!N.items.get('item_test_key'), 'he has the key twice'); ok(near(N.km(), N.loc('loc_school_armoury'), 3), 'not at its start'); ok(await N.stage('road'), 'act 3 after it'); ok(await N.until(() => N.g.cards.length), 'no card');
    const L = makeSim(PAIR(), { cut }); await L.begin('t_road_a'); await L.until(() => L.g.acts.flow); L.g.acts.later(); const F2 = PAIR(); F2[0].stages = F[0].stages; const M = makeSim(F2, { cut });          // (the act is still named, its stage is gone)
    await M.load(L.save()); ok(await M.walkTo('t_road_a'), 'not offered'); ok(await M.until(() => M.at() === 't_road_a/yard'), 'the file from its start: ' + M.at()); await M.frame(0.5); ok(M.at() === 't_road_a/yard' && M.runner.state === 'stage', 'the file from its start, then ' + M.runner.state);
    const G = [act12()]; delete G[0].big.next; const B = makeSim(PAIR(), { cut }); await B.begin('t_road_a'); await B.until(() => B.g.acts.st.phase === 'between'); const O = makeSim(G, { cut }); await O.load(B.save()); for (let k = 0; k < 30; k++) await O.frame(0.5); ok(!O.g.acts.flow && !O.runner.busy && !O.dark.size, 'an act that is no longer there holds him');
  },
  // what he rode: he is off it before he is moved, and it stands by him; nothing under his feet goes with the other hero
  async ride(cut) {
    const F = [act12(), { ...act3(), player: { start_as: 'p_sainik', loadout: [] } }], C = { C: { g: new THREE.Group() }, pos: new THREE.Vector3(), yaw: 0, state: 'driven' };
    const S = makeSim(F, { cut, mount: { riding: false, driving: true, chariot: C, dismount() { this.riding = false; }, leaveChariot() { this.driving = false; C.state = 'waiting'; } } }); await S.begin('t_road_a'); C.pos.copy(S.state.pos); ok(await S.until(() => S.g.acts.flow && S.g.acts.flow.n === 3), 'no title'); ok(S.mount.driving, 'he is taken off before it is sure'); ok(await S.stage('road'), 'act 3'); ok(!S.mount.driving, 'he still holds the reins'); ok(C.pos.distanceTo(S.state.pos) < 26, 'the chariot stayed ' + Math.round(C.pos.distanceTo(S.state.pos)) + ' m away');
  },
};
const no = (o, k, v) => { o[k] = v; };
// each repair, and the way that must fail without it
const CUTS = [
  ['acts are not chained (as before)', 'whole', (g) => no(g.acts, 'nextOf', () => null)], ['the pass card is not held back', 'whole', (g) => { const t = g.acts.tick.bind(g.acts); g.acts.tick = () => (g.passResult ? false : t()); }],
  ['the start of an act is not kept', 'retry', (g) => { const s = g.acts.stage.bind(g.acts); g.acts.stage = (id) => { const c = g.runner.startCp; s(id); g.runner.startCp = c; }; }],
  ['the state is not in the save', 'reload', (g) => no(g.acts, 'toJson', () => null)], ['the time is not in the save', 'reload', (g) => { const f = g.session.snapshot.bind(g.session); g.session.snapshot = (e) => { const s = f(e); if (s.active) delete s.active.elapsed; return s; }; }], ['the earnings are not added up', 'reload', (g) => { const f = g.acts.sum.bind(g.acts); g.acts.sum = () => ({ ...f(), money: 0 }); }],
  ['an act inside a file is not taken up again', 'later', (g) => no(g.acts, 'take', () => false)], ['an act inside a file is not taken up again', 'quit', (g) => no(g.acts, 'take', () => false)],
  ['his things are not made the hero\'s own', 'quit', (g) => no(g.acts, 'own', (cp) => cp)], ['the key of act 1 comes twice', 'gone', (g) => no(g.session, 'takeBack', () => {})], ['a stage that is gone does not start the mission', 'gone', (g) => no(g.session, 'startMission', async () => {})], ['the map does not know what waits', 'gate', (g) => no(g.acts, 'say', () => {})],
  ['no Later when it cannot begin', 'broken', (g) => no(g.acts, 'later', () => {})], ['no safety net', 'net', (g) => no(g.acts, 'guard', () => {})], ['a stage that is gone is not noticed', 'gone', (g) => no(g.acts, 'has', () => true)], ['the chariot is left behind', 'ride', (g) => no(g.acts, 'carHere', () => {})],
];
const go = async (k, cut) => { try { await W[k](cut); return null; } catch (e) { return e.message + (process.env.STACK ? e.stack : ''); } };
const NAMES = { whole: 'the way through: titles, no card between, one card with the time, the medals and the earnings of all', retry: 'a fail, Retry and From start in each act', skip: 'a skipped part leads on, into the next act', quit: 'Quit in act 2 and 3: the map leads back to that act', reload: 'the page gone at any moment: the save comes back there',
  later: 'Later on both titles, a save, and back from the map', hero: 'the hero changed after Later', gate: 'an act that waits for a prep', broken: 'an act that cannot be read or breaks: free play', net: 'the safety net finds the next act', gone: 'stages and acts that are gone from the files', ride: 'the chariot he came with' };
const ONE = process.env.ONLY ? process.env.ONLY.split(',') : null;
for (const k of Object.keys(W)) if (!ONE || ONE.includes(k)) { const r = await go(k); check(NAMES[k], r === null, r); }
for (const [n, k, cut] of CUTS) if (!ONE || ONE.includes(k)) { const r = await go(k, cut); check(`without it that fails: ${n}`, r !== null, r); if (r) console.log('       ' + r.slice(0, 150)); }
{ // what the menus say
  const F = [...PAIR(), base('t_x', T('Alone'), 'loc_arena', 'npc_drona', 'p_sainik', [], undefined, 1)].map((m) => ({ id: m.id, m, state: 'open', got: 1, max: 2, jump: false })); F[0].state = 'done'; const r = bigRows(F);
  check('the Journey: one row for the whole, its files under it', r.length === 2 && r[0].parts.length === 2 && r[0].state === 'open' && !r[0].whole && r[0].got === 2 && r[1].id === 't_x', r.map((x) => [x.id, x.state]));
  const S = makeSim(PAIR()); await S.begin('t_road_a'); await S.g.campaign.load('t_road_b'); const c1 = bigCard(S.runner.missions.t_road_a, S.g.text, 'en'), c3 = bigCard(S.runner.missions.t_road_b, S.g.text, 'hi'); check('the start card: the big name, its acts, its hook, all of its minutes; a later act says which', c1.title === 'The Long Road' && c1.acts === '3 acts' && /Two short/.test(c1.line) && c1.min >= 2 && /^अंक 3 \/ 3/.test(c3.line) && c3.min < c1.min, [c1, c3]);
  check('of two files for one act the better one counts; next takes one or a list', filesOf('q', [{ id: 'a', big: { id: 'q', act: 1 } }, { id: 'b', big: { id: 'q', act: 1 } }], (m) => (m.id === 'b' ? 1 : 0))[0].id === 'b' && nextIds({ next: 'x' }).length === 1 && nextIds({ next: ['x', 'y'] }).length === 2);
}

// ------------------------------------------------------------------ 2. saves from before, at every story mission
if (!ONE || ONE.includes('old')) {
  const chain = UI.missions.filter((m) => ['story', 'deed', 'prep'].includes(m.kind)), DEF = (id) => JSON.parse(fs.readFileSync(path.join(MDIR, id + '.json'), 'utf8')), bad = []; let n = 0, m0 = 0;
  for (let i = 0; i < chain.length; i++) {
    const m = chain[i], def = DEF(m.id), flags = { 'prologue.done': true }; for (const p of chain.slice(0, i)) for (const [k, v] of Object.entries((DEF(p.id).rewards || {}).flags || {})) flags[k] = v;
    const old = (cp) => ({ body: { world: { day: 1, minute: 600, time: 'day', chapter: m.chapter, flags }, heroes: { p_sainik: { unlocked: true, position: { x_km: 12, y_km: 12, z_m: 0, heading_deg: 0 }, purse: { nishka: 5, krishnala: 0 }, inventory: [], xp: 10, level: 1, grade: 'padati', dharma: 3, standing: {}, skills: {} } },
      missions: { passed: chain.slice(0, i).map((p) => ({ id: p.id, seconds: 60, medals: [] })), fails: {}, unlocks: [], active: cp ? { id: m.id, checkpoint_stage: cp, stage_now: cp, checkpoint: { stageId: cp, flags: [], counters: [], timers: [], items: [], nishka: 5, entities: [], spawned: [], done: [], reached: [cp] } } : null }, campaign: { choices: [], outcomes: [], chapter: m.chapter, events: {}, ignored: 0, helped: 0 } } });
    const S = makeSim([], { real: true }); S.runner.queue.start = () => {}; S.runner.queue.list = null;          // (what a stage does to the world is not looked at here)
    for (const cp of [null, def.start_stage, ...def.stages.filter((s) => s.checkpoint && s.id !== def.start_stage).map((s) => s.id), 'a_stage_that_was']) {
      n++; try {
        const r = await S.load(old(cp)); await S.frame(0.5); const at = S.runner.ctx && S.runner.ctx.stageId, want = cp === 'a_stage_that_was' ? def.start_stage : cp;
        if (cp ? !(S.runner.ctx && S.runner.ctx.def.id === m.id && (at === want || S.runner.ctx.stagesReached.has(want)) && (S.runner.state === 'stage' || !/bad_stage/.test((S.runner.lastResult || {}).failId))) : S.runner.busy) bad.push([m.id, cp, at, S.runner.state]); if (S.g.acts.flow) bad.push([m.id, cp, 'a title']);
        if (cp && S.runner.ctx) { const st = S.g.acts.st; if (def.big && (!st || st.id !== def.big.id)) bad.push([m.id, cp, 'its acts are not known']); S.runner.quit(); await S.frame(0.5); if (S.runner.busy) bad.push([m.id, cp, 'Quit']); }
      } catch (e) { bad.push([m.id, cp, e.message]); }
    }
    m0++;
  }
  check(`old saves: ${m0} story missions, ${n} saves, each loads where it was (a stage that is gone: the mission's start)`, !bad.length, bad.slice(0, 8));
}
if (process.env.SIM_ONLY || ONE) finish();

// ------------------------------------------------------------------ 3. the real page, a phone held sideways
performance.now = Object.getPrototypeOf(performance).now.bind(performance); globalThis.setTimeout = fast;
const { serve } = await import('./serve.mjs');
const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), SLOW = process.env.CI ? 3 : 1, errs = [], T0 = Date.now();
const server = await serve(0), port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function open(lang) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), page = await ctx.newPage(); page.setDefaultTimeout(120000 * SLOW);
  page.on('pageerror', (e) => errs.push(String(e))); const A = act12(5), B = act3(5);
  await page.route('**/assets/game/ui_data.json*', async (r) => { const x = await r.fetch(), j = await x.json(); j.missions = [line(A), line(B), ...j.missions]; await r.fulfill({ response: x, json: j }); });
  for (const m of [A, B]) await page.route(`**/assets/game/missions/${m.id}.json*`, (r) => r.fulfill({ json: m }));
  const E = (f, a) => page.evaluate(f, a), P = { ctx, page, E };
  P.until = async (what, f, a, s = 90) => { const ok = await page.waitForFunction(f, a, { timeout: s * 1000 * SLOW, polling: 100 }).then(() => true, () => false); if (!ok) check(`waited for: ${what}`, false, await P.st().catch((e) => String(e))); return ok; };
  P.st = () => E(() => { const g = window.__preview.game._game, r = g.runner, a = window.__preview.game.acts(), k = g.f0ToKm(g.heroF0()); return { at: r.ctx ? r.ctx.def.id + '/' + r.ctx.stageId : null, state: r.state, flow: a.flow(), st: a.state(), log: a.log().slice(-6), hero: g.heroes.active, km: k, hour: g.hour, money: g.money, dark: g.fadeEl.classList.contains('on'), mode: window.__preview.ui.mode(), card: !!document.querySelector('.g-screen.on.pf-done'), next: g.campaign.next() && g.campaign.next().id }; });
  P.tap = async (sel) => { await page.waitForSelector(sel, { state: 'visible' }); await page.tap(sel); await sleep(250); };
  P.shot = async (file) => { await E(() => window.__preview.draw(2)); await page.waitForFunction(() => window.__preview.drawLeft === 0, null).catch(() => {}); const f = path.join(OUT, file + '.png'); await page.screenshot({ path: f, timeout: 240000 }); report.shots.push(path.basename(f)); console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${file}`); };
  P.load = async () => { await page.goto(`http://127.0.0.1:${port}/?title=1&q=phone&draw=demand&acts=1&autosave=1&next=1`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.ui && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 }); await page.waitForFunction(() => window.__preview.ui.mode() === 'title'); if (lang) await E((l) => window.__preview.ui.profiles.setSetting('language', l), lang); };
  P.play = async (id) => { await P.tap('.ui-title .t-press'); await page.waitForFunction(() => window.__preview.ui.mode() === 'menu'); for (let k = 0; k < 4 && (await E(() => window.__preview.ui.screen())) !== 'chapters'; k++) { await P.tap('[data-ui="chapters"]'); await sleep(600); } await P.tap('[data-ui="play_ch01_school_of_arms"]'); await page.waitForFunction(() => window.__preview.ui.mode() === 'play');
    await E(async (x) => { const g = window.__preview.game._game, u = g.acts.ui; if (g.runner.ctx) { g.runner.dialogue.stopAll(); g.runner.quit(); } await g.campaign.load(x); await u.session.startMission(x); }, id); };          // (the menu begins with the first mission: from there to ours)
  P.cont = async () => { await P.load(); await P.tap('.t-go'); await page.waitForFunction(() => window.__preview.ui.mode() === 'play'); };
  P.title = (n) => P.until(`the title of act ${n}`, (x) => { const e = document.querySelector('.ac:not(.out)'); return !!e && +e.dataset.act === x; }, n); P.stage = (id) => P.until('the stage ' + id, (x) => { const g = window.__preview.game._game, r = g.runner; return r.state === 'stage' && r.ctx.stageId === x && !g.acts.flow; }, id);
  P.words = (sel = '.ac:not(.out)') => E((q) => { const e = document.querySelector(q); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
  return P;
}
const m = (a, b) => Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 1000);
async function two() {
  const P = await open(), { E, page } = P; await P.load(); await P.play('t_road_a');
  await P.until('the start card', () => { const c = document.querySelector('#game-ui .g-card.on, .g-card.on'); return !!c && c.innerText.length > 5; }); const card = await E(() => { const c = document.querySelector('.g-card.on'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
  check('phone: the start card: The Long Road, its hook, 3 acts, minutes', /The Long Road/i.test(card) && /Two short walks/.test(card) && /3 acts · About \d+ min/i.test(card), card); await P.shot('1_start_card');
  await P.title(2); const w2 = await P.words(); check('phone: the title of act 2 (an act inside the file)', /The Long Road/i.test(w2) && /Act 2 of 3/.test(w2) && /At the Gate/.test(w2) && /Later/.test(w2), w2); await page.screenshot({ path: path.join(OUT, '2_act_title.png') });
  await P.stage('gate'); await E(() => { const r = window.__preview.game._game.runner; r.failMission('test', 'The test fails.', false); }); await P.tap('[data-ui="fail_retry"]'); await sleep(700); let s = await P.st(); check('phone: Retry by a tap: at the start of act 2, no second title', /t_road_a\/gate/.test(s.at) && !s.flow, s);
  // the page is gone while the title of act 3 stands
  await P.title(3); const w3 = await P.words(); check('phone: the title of act 3 (the next file), no card before it', /Act 3 of 3/.test(w3) && /The Last Mile/.test(w3) && !(await P.st()).card, w3); await sleep(300); await P.cont();
  await P.title(3); s = await P.st(); check('phone: the page gone between two acts: after Continue the title of act 3 comes', s.at === null && s.mode === 'play' && s.st.recs.t_road_a, s); const here = s.km;
  // Later, by a finger; its button is big enough
  const box = await E(() => { const b = document.querySelector('[data-ui="act_later"]').getBoundingClientRect(); return { w: b.width, h: b.height, r: innerWidth - b.right, b: innerHeight - b.bottom }; }); check('phone: the Later button is 44 px or more and inside the screen', box.w >= 44 && box.h >= 44 && box.r >= 0 && box.b >= 0, box);
  await sleep(450); await page.tap('[data-ui="act_later"]'); await sleep(900); s = await P.st(); check('phone: Later by a tap: free where he stood, light, no card, act 3 on the map', !s.flow && s.at === null && !s.dark && !s.card && s.st.phase === 'later' && m(s.km, here) < 3 && s.hero === 'p_sainik' && s.next === 't_road_b', s); await P.shot('3_later');
  await sleep(600); await P.cont(); await sleep(2500); s = await P.st(); check('phone: loaded again after Later: still free, act 3 waits', !s.flow && s.at === null && s.st.phase === 'later' && s.next === 't_road_b', s);
  // to its place, and Start by a tap
  await P.until('act 3 on the map', () => window.__preview.game._game.triggers.available.has('t_road_b')); await E(() => window.__preview.game.teleport('loc_arena_gate', 0.5)); await P.until('the offer', () => window.__preview.game._game.triggers.offered === 't_road_b'); await P.tap('#hero-ui .hc-btn.on[data-hc="context"]');
  await P.stage('road'); s = await P.st(); check('phone: act 3 from the map: its hero, its hour', s.hero === 'p_bhanu' && s.hour > 16.9 && s.hour < 19.1, s); const c3 = await P.words('.g-card.on'); check('phone: its start card says Act 3 of 3', c3 === null || (/The Long Road/i.test(c3) && /Act 3 of 3/.test(c3)), c3);
  await page.waitForSelector('.g-screen.on.pf-done [data-ui="card_continue"]'); await sleep(2600); const c = await E(() => { const e = document.querySelector('.pfc'), r = e.getBoundingClientRect(); return { text: e.innerText.replace(/\s+/g, ' '), top: r.top, bottom: innerHeight - r.bottom, scroll: e.scrollHeight - e.clientHeight, last: window.__preview.ui.profiles.card() }; });
  check('phone: one pass card for the whole: its name, 3 acts, the time, all medals, both earnings', /The Long Road/.test(c.text) && /3 acts · /.test(c.text) && c.last.ids.length === 2 && c.last.max === 3 && /Medal a1/.test(c.text) && /Medal b1/.test(c.text) && /12/.test(c.text), c); check('phone: the card fits the screen', c.top >= 0 && c.bottom >= 0 && c.scroll <= 2, c); await P.shot('4_pass_card');
  await P.tap('[data-ui="card_continue"]'); await sleep(1500); s = await P.st(); check('phone: after Continue he is free', !s.card && s.at === null && !s.dark, s);
  // the Journey, and the whole again
  await E(() => { const n = document.querySelector('.nx [data-ui="next_close"], .nx .close'); if (n) n.click(); }); await P.tap('.ui-pausebtn'); await P.until('the pause menu', () => window.__preview.ui.mode() === 'pause'); await P.tap('[data-ui="journey"]'); await sleep(800);
  const rows = await E(() => [...document.querySelectorAll('.jy-ms li')].slice(0, 4).map((l) => ({ ui: l.dataset.ui, act: l.classList.contains('act'), replay: !!l.querySelector('button'), t: l.innerText.replace(/\s+/g, ' ') }))); check('phone: the Journey: The Long Road as one, two files under it, one Replay', rows[0] && /The Long Road/.test(rows[0].t) && rows[0].replay && rows[1].act && rows[2].act && !rows[1].replay && !rows[2].replay, rows);
  await E(() => document.querySelector('[data-ui="replay_big_big_test"]').scrollIntoView({ block: 'center' })); await P.shot('5_journey'); const was = await E(() => { const g = window.__preview.game._game; return { money: g.acts.sum().money, passed: [...g.hub.missionLog.passed.keys()].join(), big: g.acts.testApi().state().phase }; });
  await P.tap('[data-ui="replay_big_big_test"]'); await P.stage('yard'); await P.title(2); await P.title(3); await P.stage('road'); await page.waitForSelector('.g-screen.on.pf-done [data-ui="card_continue"]'); await sleep(800); const c2 = await E(() => window.__preview.ui.profiles.card()); check('phone: Replay plays all acts and ends with one card', c2.ids.length === 2 && c2.max === 3, c2);
  await P.tap('[data-ui="card_continue"]'); await P.until('the story again', () => { const u = window.__preview.ui; return u.mode() === 'play' && !window.__preview.game._game.runner.busy; }); await sleep(1200); const now = await E(() => { const g = window.__preview.game._game; return { money: g.acts.sum().money, passed: [...g.hub.missionLog.passed.keys()].join(), big: g.acts.testApi().state().phase }; }); check('phone: the story is as it was before the Replay', now.money === was.money && now.passed === was.passed && now.big === was.big, { was, now });
  await P.ctx.close();
}
// the real pair, in Hindi, with a horse under him far from the next act's place
async function pair() {
  const P = await open('hi'), { E, page } = P; await P.load(); await P.play('ch01_teacher_in_the_river'); await P.until('the mission', () => window.__preview.game._game.runner.state === 'stage'); await P.shot('6_cut_rope_start');
  await E(() => { const g = window.__preview.game._game; g.endCine(true); g.runner.dialogue.stopAll(); window.__preview.game.teleport('loc_arena', 1); }); await sleep(1500);
  const up = await E(async () => { const g = window.__preview.game._game, k = g.c.heroControls.mount; if (!k.horse) await k.spawnHorse(); k.horse.pos.copy(g.state.pos); k.horse.yaw = g.state.yaw; k.mount(); return k.riding; }); check('the pair: he sits on a horse', up); await sleep(500);
  await E(() => window.__preview.ui.profiles.finishMission()); await P.title(2); const w = await P.words(), over = await E(() => { const e = document.querySelector('#hs-ui'); return !!e && getComputedStyle(e).visibility !== 'hidden'; }); check('the pair: nothing stands over the title', !over); check('the pair: "The Cut Rope", act 2, in Hindi', /कटी रस्सी/.test(w) && /अंक 2 \/ 3/.test(w) && /बाद में/.test(w), w); await page.screenshot({ path: path.join(OUT, '7_cut_rope_act2.png') });
  await P.until('act 2 begins', () => { const g = window.__preview.game._game; return g.runner.ctx && g.runner.ctx.def.id === 'ch01_raising_the_arena' && !g.acts.flow; });
  const s = await E(() => { const g = window.__preview.game._game, k = g.c.heroControls.mount, a = g.f0ToKm(g.heroF0()), l = g.location('loc_school_armoury'); return { riding: k.riding, far: Math.round(Math.hypot(a.x - l.x, a.y - l.y) * 1000), horse: k.horse ? Math.round(k.horse.pos.distanceTo(g.state.pos)) : null, hour: g.hour, dark: g.fadeEl.classList.contains('on') }; });
  check('the pair: he stands on his feet at the armoury, his horse near him, in the morning', !s.riding && s.far <= 12 && s.horse !== null && s.horse <= 30 && s.hour >= 6 && s.hour <= 12 && !s.dark, s); await sleep(1500); await P.shot('8_cut_rope_begins');
  await E(() => { window.__preview.game._game.runner.dialogue.stopAll(); return window.__preview.ui.profiles.finishMission(); }); await page.waitForSelector('.g-screen.on.pf-done [data-ui="card_continue"]'); await sleep(2600); const c = await E(() => ({ ...window.__preview.ui.profiles.card(), text: document.querySelector('.pfc').innerText.replace(/\s+/g, ' '), scroll: document.querySelector('.pfc').scrollHeight - document.querySelector('.pfc').clientHeight, below: innerHeight - document.querySelector('[data-ui="card_continue"]').getBoundingClientRect().bottom }));
  check('the pair: one card, "The Cut Rope", with the medals of both files', /कटी रस्सी/.test(c.text) && c.ids.length === 2 && c.max >= 4, c); check('the pair: its six medals and the buttons fit on the screen', c.scroll <= 2 && c.below >= 0, { scroll: c.scroll, below: c.below }); await P.shot('9_cut_rope_card');
  const nine = await E(() => { const u = document.querySelector('.pfc-stars'), l = [...u.children]; for (let i = 0; u.children.length < 9; i++) u.appendChild(l[i % l.length].cloneNode(true)); const e = document.querySelector('.pfc'); return { n: u.children.length, scroll: e.scrollHeight - e.clientHeight, below: innerHeight - document.querySelector('[data-ui="card_continue"]').getBoundingClientRect().bottom }; }); check('the pair: nine medals (three acts) would fit as well', nine.scroll <= 2 && nine.below >= 0, nine); await P.shot('10_nine_medals'); await P.ctx.close();
}
// three heroes in one night (PART=night alone): each title says who he is now, where and when, and the next act begins as him, in his place and at his hour
async function night() {
  const P = await open(process.env.LANG2 === 'hi' ? 'hi' : ''), { E } = P, hi = process.env.LANG2 === 'hi'; await P.load(); await P.play('ch10_the_doorkeeper'); await P.until('the door', () => window.__preview.game._game.runner.state === 'stage'); await sleep(4000); await P.shot('11_night_act1');
  for (const [n, id, hero, who, from, to] of [[2, 'ch10_the_jackal_in_the_fire_house', 'p_vasanti', hi ? /वसंती/ : /Vasanti/, 2.5, 3.6], [3, 'ch10_the_second_summons', 'p_bhanu', hi ? /भानु/ : /Bhanu/, 7.5, 8.6]]) {
    await E(() => { const g = window.__preview.game._game; g.endCine(true); g.runner.dialogue.stopAll(); return window.__preview.ui.profiles.finishMission(); }); await P.title(n); await sleep(1200); const w = await P.words(); check(`the night: the title of act ${n} says who he is now`, who.test(w || ''), w); await P.shot(`1${n}_night_title${n}`);
    await P.until(`act ${n} begins`, (x) => { const g = window.__preview.game._game; return g.runner.ctx && g.runner.ctx.def.id === x && !g.acts.flow; }, id); await sleep(3000); const t = await P.st(); check(`the night: act ${n} is played as ${hero}, at its hour`, String(t.hero).replace(/^p_/, '') === hero.slice(2) && t.hour >= from && t.hour <= to && !t.dark, t); await P.shot(`1${n}_night_act${n}`);
  }
  await E(() => { const g = window.__preview.game._game; g.endCine(true); g.runner.dialogue.stopAll(); return window.__preview.ui.profiles.finishMission(); }); await P.page.waitForSelector('.g-screen.on.pf-done [data-ui="card_continue"]'); await sleep(2600); const c = await E(() => window.__preview.ui.profiles.card()); check('the night: one card for the three acts', c && c.ids.length === 3, c && c.ids); await P.shot('14_night_card'); await P.ctx.close();
}
for (const [n, f] of [['two', two], ['pair', pair], ['night', night]]) if (process.env.PART ? process.env.PART === n : n !== 'night') try { await f(); } catch (e) { check(`${n}: the test ran to its end`, false, String((e && e.stack) || e).slice(0, 700)); }
check('no page errors', !errs.length, errs.slice(0, 6)); await browser.close(); server.close(); finish();
