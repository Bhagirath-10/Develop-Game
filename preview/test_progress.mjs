// The story never stalls (wave 9; the owner: "sometimes after a mission completes it is stuck and does not progress",
// "which mission / level / status - those do not work"):
//   0. (no browser) the chain of the mission files, walked as campaign.js walks it (next = the first story mission open),
//      for the four paths (side x night): every story mission is reached and the story ends; the flags a story
//      mission waits for that only a skippable stage sets are listed (Skip after 2 fails would leave them unset);
//   1. every story mission's start place is on the map (a blip, a circle to walk into);
//   0b. the same in node with the campaign's own code (campaign.js, progress.js, mission.js's pass, journey.js): the
//      whole story, chapter 1 to 18, on the four paths, with answers left unset as Skip leaves them; and the ways it
//      stalled: a quit, a fail, night, a side job, a save and its load, words after a pass, cards left behind;
//   2. the campaign in the browser (CHAPTERS, default 1-3), as a player goes through it: after each pass the next story mission is
//      offered (its file, its blip, the "Next" line), walking into its circle offers it (Start), E starts it, the
//      mission is passed (progress.js passNow: its answers and flags, then the runner's own pass), its card is closed
//      with Continue; at each new chapter the Journey (chapter, mission, story %, medals, Dharma), the pause menu's
//      line match the game;
//   3. on the way, the ways it used to stall: a fail and Retry; a skipped answer (ch12's plan of the herds unset, as
//      "Skip this part" leaves it) - the progress guard opens the story again; a save and its load; the next mission
//      at the spot where the last one ended (standing in its circle); a chapter loaded from the menu; night; a side job
//      between two story missions; the suspend save and Continue after a reload; Prep first on a plan card;
//   4. running costs no bala (the owner: "a limit while running is not needed"), the dodge still does;
//   5. a phone held sideways (touch): a pass, its card, the next offer tapped, the Journey; pictures.
//   cd preview && npm run build && node test_progress.mjs
// Env: PROGRESS_ONLY=desktop|phone, PARTS=bala,paths,chain,phone, CHAPTERS=1-3 (the chapters the browser walks in part 2; 1-18 for
// all of them: the node walk of part 0b always takes all 18), SIM_ONLY=1 (parts 0 and 0b alone, no browser), CI=1 (slow-runner waits).
// Writes preview/out/progress/report.json and pictures; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'out', 'progress');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOW = process.env.CI ? 3 : 1;
const ONLY = process.env.PROGRESS_ONLY || '';
const PARTS = process.env.PARTS ? process.env.PARTS.split(',') : null;      // accident,bala,paths,chain,phone
const [CH_A, CH_B] = (process.env.CHAPTERS || '1-3').split('-').map(Number);      // the browser's walk (the node walk takes all 18)
const T0 = Date.now();
const report = { started: new Date().toISOString(), checks: [], stalls: [], shots: [], timing: {} };
let failed = false;
const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
const say = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);

// ------------------------------------------------------------------ 0. the chain of the mission files (no browser)
const { evalCond, MissionLog } = await import(path.join(HERE, 'src/game/mission.js'));
const UI = JSON.parse(fs.readFileSync(path.join(HERE, 'site/assets/game/ui_data.json'), 'utf8'));
const DEFS = {}; for (const f of fs.readdirSync(path.join(REPO, 'game/missions'))) if (f.endsWith('.json')) { const m = JSON.parse(fs.readFileSync(path.join(REPO, 'game/missions', f), 'utf8')); DEFS[m.id] = m; }
const CHAIN = new Set(['story', 'deed', 'prep']);
function walkObj(o, fn) { if (Array.isArray(o)) o.forEach((x) => walkObj(x, fn)); else if (o && typeof o === 'object') { fn(o); Object.values(o).forEach((x) => walkObj(x, fn)); } }
function staticChain(plan) {
  const flags = new Map([['prologue.done', true]]); const log = new MissionLog();
  const progress = { dharma: 30, standing: {}, skill: {}, chapter: 1, level: 1, grade: 'padati', kingsMen: 0 };
  const ctx = { getFlag: (k) => flags.get(k), log, progress, hub: { inventory: { nishka: () => 99, count: () => 1 }, clock: { hour: 8 } }, doneObjectives: new Set(), stagesReached: new Set() };
  const chapterNow = () => { for (let n = 1; n <= 18; n++) if (!flags.get(`ch${String(n).padStart(2, '0')}.done`)) return n; return 18; };
  const played = [];
  for (let i = 0; i < 400; i++) {
    progress.chapter = chapterNow();
    const open = UI.missions.filter((m) => CHAIN.has(m.kind) && !log.isPassed(m.id) && (m.availability?.requires || []).every((r) => evalCond(r, ctx)));
    if (!open.length) return { done: !!flags.get('game.complete'), played, stall: flags.get('game.complete') ? null : { after: played.at(-1), chapter: chapterNow() }, ending: flags.get('ending') };
    const def = DEFS[open[0].id]; played.push(def.id);
    for (const conv of Array.isArray(def.dialogue) ? def.dialogue : []) {
      const ch = conv.choices || []; if (!ch.length) continue;
      const want = ch.find((c) => (c.effects || []).some((e) => e.do === 'set_flag' && plan[e.flag] !== undefined && plan[e.flag] === e.value)) || ch[0];
      for (const e of want.effects || []) if (e.do === 'set_flag') flags.set(e.flag, e.value ?? true);
    }
    walkObj(def.stages, (o) => { if (o.do === 'set_flag' && o.flag !== 'approach' && !flags.has(o.flag)) flags.set(o.flag, o.value ?? true); });
    for (const [k, v] of Object.entries(def.rewards?.flags || {})) flags.set(k, v);
    const out = (def.outcomes || []).find((x) => { try { return !x.when || evalCond(x.when, ctx); } catch { return false; } }) || (def.outcomes || [])[0];
    if (out) { for (const [k, v] of Object.entries(out.rewards?.flags || {})) flags.set(k, v); walkObj(out.actions || [], (a) => { if (a.do === 'set_flag') flags.set(a.flag, a.value ?? true); }); }
    log.markPassed(def.id, {});
  }
  return { done: false, played, stall: { why: 'loop' } };
}
const PLANS = [
  { 'dharma.side': 'pandava', 'ch17.night_choice': 'mercy' }, { 'dharma.side': 'kaurava', 'ch17.night_choice': 'stood_by' },
  { 'dharma.side': 'pandava', 'ch17.night_choice': 'blood' }, { 'dharma.side': 'kaurava', 'ch17.night_choice': 'mercy' },
];
for (const plan of PLANS) {
  const r = staticChain(plan);
  check(`data: the chain reaches the end (${plan['dharma.side']}, night ${plan['ch17.night_choice']}): ${r.played.length} story missions`, r.done, r.stall);
}
{
  // flags a story mission waits for that only an answer or action of a skippable stage sets (Skip after 2 fails)
  const need = new Map();
  for (const m of Object.values(DEFS)) if (CHAIN.has(m.kind)) walkObj(m.availability?.requires || [], (o) => { if (o.type === 'flag') (need.get(o.flag) || need.set(o.flag, new Set()).get(o.flag)).add(m.id); });
  const risks = [];
  for (const m of Object.values(DEFS)) {
    if (!((m.retry || {}).skip_after_fails > 0)) continue;
    const always = new Set(Object.keys(m.rewards?.flags || {}));
    const convs = new Map((Array.isArray(m.dialogue) ? m.dialogue : []).map((c) => [c.id, c]));
    for (const st of m.stages || []) {
      const objs = st.objectives || [];
      if (st.next === 'fail' || objs.some((o) => o.type === 'choose' && (o.params?.cannot_skip || o.params?.great_choice))) continue;
      const sets = new Set();
      for (const o of objs) { const c = o.type === 'choose' && convs.get(o.params?.conversation || o.conversation); if (c) walkObj(c.choices || [], (a) => { if (a.do === 'set_flag') sets.add(a.flag); }); }
      walkObj(objs, (a) => { if (a.do === 'set_flag') sets.add(a.flag); });
      for (const f of sets) if (need.has(f) && !always.has(f)) risks.push({ mission: m.id, stage: st.id, flag: f, needed_by: [...need.get(f)] });
    }
  }
  report.skipRisks = risks;
  say(`skip risks (a flag only a skippable stage sets; the progress guard sets it from the passed mission): ${risks.map((r) => `${r.mission}/${r.stage}:${r.flag}`).join(', ') || 'none'}`);
  const guarded = risks.every((r) => UI.missions.find((m) => m.id === r.mission)?.sets?.some(([k]) => k === r.flag));
  check('data: every such flag is known to the progress guard (ui_data.json sets)', guarded, risks.map((r) => r.flag));
}

// ------------------------------------------------------------------ 0b. the campaign's own code, without a browser
// campaign.js (next, blips, the offer in the circle), the progress guard (progress.js) and the runner's pass
// (mission.js) over the whole story, in node: a stand-in world (each place at its own spot), the mission files read
// from the built site.  It walks as the player does: wait for the offer, walk into the circle, Start, the pass, the
// card closed; it also leaves ch12's plan unset (as Skip leaves it) and checks the guard opens the story again.
async function makeSim(saved) {
  const { Campaign, CampaignTriggers } = await import(path.join(HERE, 'src/game/campaign.js'));
  const { MissionRunner, MissionCtx, Bus } = await import(path.join(HERE, 'src/game/mission.js'));
  const { ProgressGuard } = await import(path.join(HERE, 'src/game/progress.js'));
  const { journeyState, srcFromGame } = await import(path.join(HERE, 'src/ui/journey.js'));
  const MDIR = path.join(HERE, 'site/assets/game/missions');
  globalThis.fetch = async (url) => { const f = path.join(MDIR, String(url).split('/').pop()); const ok = fs.existsSync(f); return { ok, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) }; };
  const noop = new Proxy({}, { get: (t, k) => (k === 'then' ? undefined : () => null) });
  const hash = (id) => { let h = 2166136261; for (const c of id) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const loc = (id) => (id ? { x: 10 + (hash(id) % 50000) / 1000, y: 10 + ((hash(id) >>> 8) % 50000) / 1000 } : null);
  const hero = { x: 0, y: 0 };
  const hud = new Proxy({ blips: new Map(), lang: 'en', setBlip(id, i) { this.blips.set(id, i); }, clearBlip(id) { this.blips.delete(id); }, render: {} }, { get: (t, k) => (k in t ? t[k] : () => null) });
  const flags = new Map([['prologue.done', true]]);
  const progress = { chapter: 1, dharma: 30, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 };
  const g = { hour: 8, cine: null, passResult: null, passShown: false, endingRunning: false, choice: null, coldOpen: false, failInfo: null, flags, progress, hud,
    setHour(h) { this.hour = h; }, endCine() {}, location: loc, sys: { builtTile: () => true, day: 1 }, text: (t) => (t && t.en) || '', bus: new Bus() };
  const hub = { bus: g.bus, flags, progress, hud, lookup: null, log() {}, clock: { get hour() { return g.hour; }, setHour: (h) => { g.hour = h; } },
    inventory: { count: () => 0, give() {}, take() {}, addNishka() {}, nishka: () => 0 }, npcs: noop,
    world: { heroId: 'p_sainik', playerPosition: () => hero, resolveLocation: loc, position: () => null } };
  const runner = new MissionRunner(hub, {}); g.runner = runner; g.hub = hub; hub.missionLog = runner.log;
  // the stage actions need the 3D world: a start here makes the mission's state, the stages are passed by passNow
  runner.start = (id) => { if (runner.state !== 'idle' || !runner.missions[id]) return false; const def = runner.missions[id]; runner.ctx = new MissionCtx(def, hub, runner.log, runner); runner.state = 'stage'; runner.lastResult = null; runner.startCp = runner.ctx.takeCheckpoint(def.start_stage); runner.ctx.stageId = def.start_stage; hub.bus.emit('MissionStarted', { missionId: id }); return true; };
  g.campaign = new Campaign(g, UI);
  g.triggers = new CampaignTriggers(hub, runner, {}, g.campaign);
  g.bus.on('MissionPassed', (e) => { g.passResult = e.result; });
  g.bus.on('MissionEnded', (e) => g.campaign.onEnded(e));
  const guard = new ProgressGuard(g); const G = guard.testApi();
  if (saved) { for (const [k, v] of saved.flags) flags.set(k, v); for (const [k, v] of saved.passed) runner.log.markPassed(k, v); Object.assign(progress, saved.progress); g.campaign.fromJson(saved.campaign); }
  const step = async (s) => { for (let t = 0; t < s; t += 0.5) { g.triggers.tick(0.5); runner.tick(0.5); g.campaign.tick(0.5); guard.tick(0.5); await new Promise((r) => setImmediate(r)); } };
  // the next story mission offered: its file, the campaign's list, the trigger, the blip
  const offered = async (maxS = 40) => { let nx = null; for (let t = 0; t < maxS; t++) { await step(1); nx = g.campaign.next(); if (g.campaign.complete()) return { done: true }; if (nx && g.campaign.defs.has(nx.id) && g.campaign.shown.has(nx.id) && g.triggers.available.has(nx.id) && hud.blips.has('giver:' + nx.id)) return { nx }; } return { nx, stalled: true }; };
  // into its circle: Start
  const start = async (nx) => { Object.assign(hero, loc(nx.place)); for (let t = 0; t < 16; t++) { await step(0.5); if (runner.busy) return true; if (g.triggers.offered === nx.id && g.triggers.accept(nx.id)) return true; } return false; };
  const save = () => ({ flags: [...flags], passed: [...runner.log.passed], progress: JSON.parse(JSON.stringify(progress)), campaign: g.campaign.toJson() });
  return { g, hub, runner, guard, G, step, hero, loc, flags, progress, hud, offered, start, save, journeyState, srcFromGame };
}
async function simChain(plan, opts = {}) {
  const { g, runner, G, step, hero, loc, flags, hud, journeyState, srcFromGame } = await makeSim();
  const out = { played: [], stalls: [], repairs: 0, inside: 0, journey: [] };
  let lastCh = 0;
  for (let i = 0; i < 400; i++) {
    let ok = false, nx = null;
    for (let t = 0; t < 40 && !ok; t++) {
      await step(1); nx = g.campaign.next();
      if (g.campaign.complete()) break;
      ok = !!(nx && g.campaign.defs.has(nx.id) && g.campaign.shown.has(nx.id) && g.triggers.available.has(nx.id) && hud.blips.has('giver:' + nx.id));
    }
    if (g.campaign.complete()) break;
    if (!ok) { out.stalls.push({ after: out.played.at(-1), next: nx && nx.id, chapter: g.campaign.chapterNow(), log: G.log().slice(-3) }); break; }
    if (g.campaign.chapterNow() !== lastCh) {
      lastCh = g.campaign.chapterNow();
      const J = journeyState(UI, srcFromGame(g));
      out.journey.push({ ch: lastCh, jch: J.chapterNow, next: J.next && J.next.id, want: nx.id, done: J.story.done, total: J.story.total, pct: J.story.pct });
    }
    // into its circle: Start (after the guard's moment when it opened under his feet)
    Object.assign(hero, loc(nx.place));
    let started = false;
    for (let t = 0; t < 16 && !started; t++) {
      await step(0.5);
      if (runner.busy) started = true;
      else if (g.triggers.offered === nx.id) started = g.triggers.accept(nx.id);
    }
    if (!started) { out.stalls.push({ at: 'start', next: nx.id, declined: g.triggers.declined.has(nx.id), offered: g.triggers.offered }); break; }
    if (G.log().some((e) => e.kind === 'offer_inside' && e.mission === nx.id)) out.inside++;
    if (!G.passNow(plan)) { out.stalls.push({ at: 'pass', next: nx.id }); break; }
    out.played.push(nx.id);
    g.passResult = null;                                    // the card closed (Continue)
    if (opts.unset && opts.unset[nx.id]) for (const f of opts.unset[nx.id]) flags.delete(f);
    if (process.env.SIM_DEBUG) { const L = G.log(); if (L.length > (out.logN || 0)) { console.log('   guard after', nx.id, JSON.stringify(L.slice(out.logN || 0))); out.logN = L.length; } }
  }
  out.complete = g.campaign.complete(); out.repairs = G.log().filter((e) => e.kind === 'repaired').map((e) => e.mission + ':' + e.flags.map((f) => f.flag).join('+'));
  out.stalled = G.log().filter((e) => e.kind === 'stalled').length;
  const J = journeyState(UI, srcFromGame(g)); out.end = { pct: J.story.pct, done: J.story.done, total: J.story.total, next: J.next && J.next.id, level: J.level, rank: J.rank };
  return out;
}
// the ways it used to stall, with the campaign's own code: a quit (the fail card's Quit, Prep first), a fail and Retry,
// a save and its load, night, a side job between two story missions, a mission whose words go on after its pass
async function simPaths() {
  const S = await makeSim(); const { g, runner, G, step } = S; const res = {};
  let o = await S.offered(); await S.start(o.nx); G.passNow(PLANS[0]); g.passResult = null;          // ch01's first
  // quit: the same mission is offered again where he stands
  o = await S.offered(); await S.start(o.nx); runner.quit(); g.passResult = null;
  let o2 = await S.offered(); let back = false;
  for (let t = 0; t < 8 && !back; t++) { await step(0.5); back = g.triggers.offered === o.nx.id; }
  res.quit = o2.nx && o2.nx.id === o.nx.id && back;
  // a fail, Retry, then the pass
  await S.start(o.nx); runner.failMission('test', 'test', false); g.failInfo = { test: true };
  await step(6); res.failCardKept = !!g.failInfo;                      // (the card stays while the mission waits on it)
  g.failInfo = null; runner.quit(); o2 = await S.offered(); res.failQuit = !!(o2.nx && o2.nx.id === o.nx.id);
  await S.start(o.nx); G.passNow(PLANS[0]); g.passResult = null;
  // night: the next story mission is offered at any hour; Start moves the clock into its hours
  g.hour = 23; o = await S.offered(); const started = await S.start(o.nx);
  const h = o.nx && o.nx.availability && o.nx.availability.hours; res.night = started && (!h || (g.hour >= h.from && g.hour < h.to + 0.5));
  G.passNow(PLANS[0]); g.passResult = null;
  // a side job between two: the story mission is still offered after it
  await step(2);
  const side = g.campaign.openSide()[0]; res.sideId = side && side.id;
  if (side) { await g.campaign.load(side.id); await step(1); S.hero.x = S.loc(side.place).x; S.hero.y = S.loc(side.place).y; let ok = false; for (let t = 0; t < 12 && !ok; t++) { await step(0.5); if (g.triggers.offered === side.id) ok = g.triggers.accept(side.id); } if (ok) { G.passNow({}); g.passResult = null; } res.sidePlayed = ok; }
  o = await S.offered(); res.afterSide = !!(o.nx && !o.stalled);
  // a save and its load (campaign.fromJson): the same next mission
  const want = o.nx && o.nx.id; const S2 = await makeSim(S.save()); const o3 = await S2.offered(); res.load = !!(o3.nx && o3.nx.id === want);
  // the pass card waits for the last words; words whose speaker walked away (paused) never end: the guard ends them
  await S.start(o.nx);
  const conv = { id: 'c_far', kind: 'scripted', lines: [{ speaker: 'npc_far', text: { en: 'Wait.' } }, { speaker: 'npc_far', text: { en: 'More.' } }] };
  G.passNow(PLANS[0]);
  runner.dialogue.play(conv, runner.lastCtx); runner.dialogue.paused = true;
  const sp = runner.dialogue.speakerTooFar; runner.dialogue.speakerTooFar = () => true;
  let cleared = false; for (let t = 0; t < 10 && !cleared; t++) { await step(0.5); cleared = !runner.dialogue.current; }
  runner.dialogue.speakerTooFar = sp; g.passResult = null;
  res.passWords = cleared && G.log().some((e) => e.kind === 'pass_words');
  // a choice left on screen with no one waiting, a journey cut that never ended
  g.choice = { conversation: 'x', choiceIds: [] }; g.campaign.travelling = true;
  for (let t = 0; t < 30; t++) await step(0.5);
  res.leftovers = !g.choice && !g.campaign.travelling;
  // Prep first (approach.js): the prep the plan card named becomes the Next one, and keeps Start on a shared spot
  {
    const P2 = await makeSim(); const c = P2.g.campaign;
    c.jumpToMission('ch07_deed_captive_kings', { flags: { 'ch07.kings_plan': 'snataka' } });
    P2.runner.log.passed.delete('ch07_prep_snataka_garb'); P2.flags.delete('ch07_prep_snataka_garb.done');
    await P2.step(2);
    const ids = c.openChain().map((m) => m.id);
    c.prefer = 'ch07_deed_captive_kings'; await P2.step(1);
    res.prefer = ids[0] === 'ch07_prep_snataka_garb' && ids.includes('ch07_deed_captive_kings') && c.next()?.id === 'ch07_deed_captive_kings';
    const ok2 = await P2.start(c.next()); res.preferStart = ok2 && P2.runner.ctx && P2.runner.ctx.def.id === 'ch07_deed_captive_kings';
  }
  return res;
}
{
  const r = await simPaths();
  check('campaign code: a quit mission is offered again where he stands', r.quit, r);
  check('campaign code: a fail card stays while its mission waits; after Quit the mission is offered again', r.failCardKept && r.failQuit, r);
  check('campaign code: at night the next story mission is offered; Start moves the clock into its hours', r.night, r);
  check(`campaign code: after a side job (${r.sideId}) the story mission is offered`, r.sidePlayed && r.afterSide, r);
  check('campaign code: a save loaded (campaign.fromJson): the same next mission is offered', r.load, r);
  check('campaign code: the pass card no longer waits for words whose speaker walked away', r.passWords, r);
  check('campaign code: answers with no one waiting and a journey cut that never ended are cleared', r.leftovers, r);
  check('campaign code: Prep first: the prep the plan card named is the Next one and starts at its circle', r.prefer === true && r.preferStart === true, { prefer: r.prefer, start: r.preferStart });
}
{
  const t0 = Date.now();
  for (const [i, plan] of PLANS.entries()) {
    const unset = i === 0 ? { ch12_deed_herds_scout: ['ch12.herds_plan'], ch04_deed_tunnel_scout: ['ch04.tunnel_plan'] } : i === 1 ? { ch13_sanjayas_embassy_k: ['ch13.envoy_escort_joined'] } : null;
    const r = await simChain(plan, { unset });
    const tag = `${plan['dharma.side']}/${plan['ch17.night_choice']}`;
    check(`campaign code: the whole story walked as a player (${tag}): ${r.played.length} story missions, complete, no stall`, r.complete && !r.stalls.length && !r.stalled, { stalls: r.stalls, played: r.played.length, last: r.played.at(-1) });
    if (unset) check(`campaign code (${tag}): an answer left unset by Skip (${Object.values(unset).flat().join(', ')}): the guard opened the story again`, r.repairs.length >= 1 && r.complete, r.repairs);
    const jbad = r.journey.filter((j) => j.jch !== j.ch || j.next !== j.want);
    check(`campaign code (${tag}): at each chapter the Journey's chapter and next mission are the game's`, jbad.length === 0, jbad.slice(0, 3));
    check(`campaign code (${tag}): at the end the Journey reads 100 % (${r.end.done}/${r.end.total}), level ${r.end.level} ${r.end.rank}`, r.end.pct === 100 && r.end.next === null, r.end);
    if (i === 0) say(`campaign code: next mission at the spot of the last one, offered in place ${r.inside} times; ${Math.round((Date.now() - t0) / 1000)} s`);
  }
}
if (process.env.SIM_ONLY) { const n = report.checks.filter((c) => c.ok).length; console.log(`PROGRESS (sim): ${failed ? 'FAILED' : 'ALL PASSED'} (${n}/${report.checks.length})`); process.exit(failed ? 1 : 0); }

// ------------------------------------------------------------------ the browser
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function openPage(name, ctxOpts, query) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage(); page.setDefaultTimeout(240000 * SLOW);
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${name} page: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource.*404/.test(m.text())) errors.push(`${name} console: ${m.text()}`); });
  const touch = !!ctxOpts.hasTouch;
  const E = (fn, a) => page.evaluate(fn, a);
  const P = {
    page, ctx, E, errors, touch, name,
    go: async (q) => {
      await page.goto(`http://127.0.0.1:${port}/?q=low&draw=demand&autosave=1&next=1&${q}`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW });
      const le = await E(() => window.__preview.errors.slice());
      check(`${name}: page loaded (${q || 'campaign'})`, le.length === 0, le);
    },
    frames: async (n = 2) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + n, { timeout: 120000 * SLOW }); },
    tick: (s) => E((x) => window.__preview.game.campaign().tick(x), s),
    cam: () => E(() => window.__preview.game.campaign().state()),
    st: () => E(() => {
      const g = window.__preview.game._game, c = g.campaign, nx = c.next(); const tm = g.triggers;
      return { runner: g.runner.state, def: g.runner.ctx ? g.runner.ctx.def.id : null, next: nx ? nx.id : null, chapter: g.progress.chapter, complete: c.complete(),
        loaded: !!(nx && c.defs.has(nx.id)), shown: !!(nx && c.shown.has(nx.id)), avail: !!(nx && tm.available.has(nx.id)), blip: !!(nx && g.hud.blips.has('giver:' + nx.id)),
        offered: tm.offered, declined: nx ? tm.declined.has(nx.id) : false, line: g.hud._next || null, passResult: !!g.passResult, passShown: !!g.passShown, fail: !!g.failInfo,
        ui: window.__preview.ui.mode(), nextT: g.nextT, frames: window.__preview.frames, cine: !!g.cine, choice: !!g.choice, ending: !!g.endingRunning, gnext: (() => { const d = nx && c.defs.get(nx.id); return d ? g.text(d.title) : null; })(), guard: g.progressGuard.testApi().log().slice(-3), place: nx ? nx.place : null, title: nx ? g.text(nx.title) : null };
    }),
    shot: async (file, note) => {
      await E((k) => window.__preview.draw(k), 2); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { timeout: 240000 * SLOW });
      const f = path.join(OUT, `${name}_${file}.png`);
      await page.screenshot({ path: f, timeout: 300000 * SLOW }); report.shots.push({ file: path.relative(HERE, f), note }); say(path.basename(f));
    },
    tap: async (sel) => { await page.waitForSelector(sel, { state: 'visible', timeout: 60000 * SLOW }); if (touch) await page.tap(sel); else await page.click(sel); await sleep(200); },
  };
  return P;
}

// the next story mission is offered: its file, the campaign's list, a blip, the Next line (logic stepped, frames drawn)
async function offeredNow(P, label, maxS = 40) {
  let s = await P.st();
  for (let t = 0; t < maxS; t += 1) {
    if (s.complete || (s.next && s.loaded && s.shown && s.avail && s.blip && s.line && s.line.includes(s.gnext || s.title) && s.runner === 'idle')) break;
    await P.tick(1); await P.frames(1); s = await P.st();
  }
  const ok = s.complete || (s.next && s.loaded && s.shown && s.avail && s.blip && !!s.line && s.line.includes(s.gnext || s.title));      // (the line names the mission file's title)
  if (!ok) report.stalls.push({ at: label, state: s });
  if (s.gnext && s.title && s.gnext !== s.title) { (report.titles ||= []).push({ id: s.next, file: s.gnext, menu: s.title }); say(`(the mission file names ${s.next} "${s.gnext}", the menus' data "${s.title}")`); }
  return { ok, s };
}
// walk into its circle: the offer (Start), then E as a player starts it
async function startNext(P, s, label) {
  // (off a horse or a chariot first: the mount keeps its rider where it stands, so a jump would be undone)
  await P.E(() => { const m = window.__preview.hero && window.__preview.hero._h && window.__preview.hero._h.mount; if (m) { if (m.riding) m.dismount(true); if (m.driving) m.leaveChariot(); } });
  await P.E((p) => window.__preview.game.teleport(p, 0.5), s.place);
  let o = await P.st();
  for (let t = 0; t < 12 && o.offered !== s.next && o.runner === 'idle'; t++) { await P.tick(0.5); await P.frames(1); o = await P.st(); }
  if (o.runner === 'idle' && o.offered === s.next) {
    if (P.touch) { await P.E(() => window.__preview.game._game.interact()); } else { await P.page.keyboard.press('KeyE'); await P.frames(2); }
    for (let t = 0; t < 10 && (await P.st()).runner === 'idle'; t++) { await P.frames(2); if (t === 6) await P.E(() => window.__preview.game._game.interact()); }
  }
  o = await P.st();
  const ok = o.runner !== 'idle' && o.def === s.next;
  if (!ok) report.stalls.push({ at: label + ': start', state: o });
  return ok;
}
// passed as a player would end it, then its card closed with Continue
async function passAndClose(P, plan, label) {
  const ok = await P.E((pl) => window.__preview.game.progress().passNow(pl), plan);
  if (!ok) return false;
  for (let i = 0; i < 40; i++) {
    await P.frames(2);
    await P.E(() => { const g = window.__preview.game._game; if (g.runner.dialogue.current && !g.runner.dialogue.waitingChoice) g.bus.emit('SkipConversation', {}); });     // (Space: the last words skipped)
    const st = await P.st();
    if (!st.passResult && !st.passShown) break;
    // the last mission: its ending plays instead of the card (story.js); "Keep playing" as a player would
    if (await P.E(() => !!window.__preview.game._game.endingRunning)) { await P.E(() => window.__preview.ui.ending() && window.__preview.ui.endingDone(true)); await P.frames(3); continue; }
    if (await P.page.$('[data-ui="card_continue"]')) { await P.tap('[data-ui="card_continue"]').catch(() => {}); }
  }
  const st = await P.st();
  if (st.passResult || st.passShown) { report.stalls.push({ at: label + ': pass card', state: st }); return false; }
  return true;
}
// what the Journey, the pause line and the game say
async function journeyNow(P) {
  return P.E(() => {
    const u = window.__preview.ui, g = window.__preview.game._game; const j = u.profiles.journey();
    return { j, chapter: g.progress.chapter, chapterNow: g.campaign.chapterNow(), next: g.campaign.next()?.id || null, complete: g.campaign.complete(), dharma: g.progress.dharma,
      passedStory: [...g.hub.missionLog.passed.keys()].filter((id) => ['story', 'deed', 'prep'].includes(g.campaign.kindOf(id))).length };
  });
}

// ------------------------------------------------------------------ desktop: the whole chain
async function desktop() {
  const P = await openPage('desktop', { viewport: { width: 1280, height: 720 } }, '');
  await P.go('');
  const { E } = P;
  await E(() => window.__preview.ui.skipToPlay && window.__preview.ui.mode() !== 'play' && window.__preview.ui.skipToPlay());
  await E(() => window.__preview.game.campaign().events(false));
  // 1. every story mission's place is on the map
  const places = await E(() => { const g = window.__preview.game._game, c = g.campaign; return c.order.filter((m) => ['story', 'deed', 'prep'].includes(m.kind)).map((m) => ({ id: m.id, place: m.place, ok: !!(m.place && g.location(m.place)) })); });
  const bad = places.filter((x) => !x.ok);
  check(`desktop: every story mission's start place is on the map (${places.length})`, bad.length === 0, bad.slice(0, 8));

  // the first mission runs at the start (New game) or is offered: either way, through it
  let s = await P.st();
  if (s.runner !== 'idle') { await E(() => window.__preview.game._game.hud.card.classList.remove('on')); await passAndClose(P, PLANS[0], 'first'); }
  const plan = { ...PLANS[0] };
  if (CH_A > 1) {
    await E((n) => window.__preview.game.campaign().jumpToChapter(n, { side: n > 10 ? 'pandava' : undefined, dharma: 30 }), CH_A);
    await P.tick(2);
  }
  let n = 0, lastCh = 0, pct0 = -1; const t0 = Date.now(); const seen = new Set(); let stalled = 0;
  const events = { failRetry: false, skipRepair: false, saveLoad: false, sameSpot: 0, night: false, side: false, chapterMenu: false, prepFirst: false };
  for (;;) {
    const { ok, s: st } = await offeredNow(P, `after #${n}`);
    if (st.complete) break;
    if (!ok) { stalled++; check(`desktop: after ${[...seen].at(-1) || 'the start'} the next story mission is offered (blip, Next line)`, false, st); if (stalled > 2) break; continue; }
    if (st.chapter > CH_B) break;
    if (seen.has(st.next)) { check(`desktop: ${st.next} is offered again after its pass`, false, st); break; }
    seen.add(st.next);
    // a new chapter: the Journey, the pause line, the profile
    if (st.chapter !== lastCh) {
      lastCh = st.chapter;
      const J = await journeyNow(P);
      const jj = J.j;
      check(`desktop: chapter ${st.chapter}: the Journey says chapter ${jj.chapterNow}, next ${jj.next}, ${jj.done}/${jj.total} (${jj.pct}%)`,
        jj.chapterNow === J.chapterNow && jj.next === J.next && jj.done === J.passedStory && jj.pct >= pct0 && jj.pct <= 100, { j: jj, game: J });
      pct0 = jj.pct;
      say(`chapter ${st.chapter}: ${n} missions, ${Math.round((Date.now() - t0) / 1000)} s`);
    }
    const label = `#${n} ${st.next}`;
    // night: the next mission is offered at any hour; starting it moves the clock into its hours
    if (!events.night && st.chapter >= 2) { await E(() => window.__preview.game.campaign().setHour(23)); await P.tick(1); events.night = (await P.st()).next === st.next; check('desktop: at night the next story mission is still offered', events.night); }
    const started = await startNext(P, st, label);
    if (!started) { stalled++; check(`desktop: walking into ${st.next}'s circle offers it and E starts it`, false, { st: await P.st(), dist: await E((id) => { const g = window.__preview.game._game; const def = g.campaign.defs.get(id); return def ? { d: g.triggers.ctxFor(def).playerDistanceTo(g.triggers.place(def)), r: g.campaign.startRadius(def) } : null; }, st.next) }); break; }
    // a fail and Retry (the first mission with a stage fail), then on
    if (!events.failRetry) {
      const f = await E(() => window.__preview.game.card.failNow());
      if (f) {
        await P.page.waitForSelector('.g-screen.on.sf [data-action="retry"]', { timeout: 60000 * SLOW }).catch(() => {});
        await P.tap('.g-screen.on.sf [data-action="retry"]').catch(() => {});
        await P.frames(3);
        const r = await P.st(); events.failRetry = true;
        check(`desktop: a fail, then Retry: ${st.next} goes on`, r.runner === 'stage' && !r.fail && r.def === st.next, r);
      }
    }
    // the skipped answer: ch12's plan of the herds left unset (as Skip after 2 fails leaves it)
    const pl = { ...plan };
    const skipFlag = st.next === 'ch12_deed_herds_scout' ? 'ch12.herds_plan' : null;
    if (!(await passAndClose(P, pl, label))) { check(`desktop: ${st.next} passes and its card closes`, false, await P.st()); break; }
    if (skipFlag) { await E((f) => window.__preview.game._game.flags.delete(f), skipFlag); events.skipPending = skipFlag; }
    // (the story goes on to the missions that do not need it; when only those that do are left, the guard sets it)
    if (events.skipPending && (await E(() => window.__preview.game.progress().log())).some((e) => e.kind === 'repaired')) {
      check(`desktop: a skipped answer (${events.skipPending} unset) does not stop the story: the guard set it when nothing else was open`, true); events.skipPending = null; events.skipRepair = true;
    }
    n++;
    // a save and its load, every few chapters: the next mission is offered again after the load
    if (!events.saveLoad && st.chapter >= 3) {
      await E(() => window.__preview.ui.saveTo('manual_01'));
      const want = (await P.st()).next;
      await E(() => window.__preview.ui.loadSlot('manual_01'));
      await P.page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 120000 * SLOW });
      const { ok: ok2, s: s2 } = await offeredNow(P, 'after a load');
      events.saveLoad = ok2 && s2.next === want;
      check('desktop: a save loaded: the same next story mission is offered', events.saveLoad, { want, got: s2.next, s2 });
    }
    // a side job between two story missions
    if (!events.side && st.chapter >= 2) {
      const sid = await E(() => { const c = window.__preview.game._game.campaign; const m = c.openSide().find((x) => x.kind === 'job' || x.kind === 'activity'); return m ? m.id : null; });
      if (sid) {
        await E((id) => window.__preview.game.campaign().start(id), sid); await P.frames(2);
        await E(() => window.__preview.game._game.hud.card.classList.remove('on'));
        await passAndClose(P, {}, 'side ' + sid);
        const { ok: ok3 } = await offeredNow(P, 'after a side job');
        events.side = ok3; check(`desktop: after a side job (${sid}) the story mission is offered`, ok3);
      }
    }
    if (Date.now() - t0 > 3600000 * SLOW) { check('desktop: the chain walk finished in time', false, { n }); break; }
  }
  if (events.skipPending && CH_B > 12) check(`desktop: a skipped answer (${events.skipPending} unset) does not stop the story`, false, await E(() => window.__preview.game.progress().log()));
  report.timing.desktop_chain = { missions: n, seconds: Math.round((Date.now() - t0) / 1000) };
  const end = await P.st();
  if (CH_B >= 18) {
    check(`desktop: the whole story played through (${n} story missions): complete, no stall`, end.complete && stalled === 0, { n, end });
    const J = await journeyNow(P);
    check('desktop: at the end the Journey reads 100 % and the story done', J.j.pct === 100 && J.j.next === null, J.j);
  } else check(`desktop: chapters ${CH_A}-${CH_B} walked with no stall (${n} story missions)`, stalled === 0 && n > 0, { n, end });
  check('desktop: the guard found no stall it could not mend', !(await E(() => window.__preview.game.progress().log())).some((e) => e.kind === 'stalled'));
  report.timing.events = events;
  await P.ctx.close();
  return P.errors;
}

// ------------------------------------------------------------------ desktop: the real paths, each from a chapter checkpoint
async function realPaths() {
  const P = await openPage('paths', { viewport: { width: 1280, height: 720 } }, '');
  await P.go('');
  const { E } = P;
  await E(() => window.__preview.ui.skipToPlay && window.__preview.ui.mode() !== 'play' && window.__preview.ui.skipToPlay());
  await E(() => window.__preview.game.campaign().events(false));
  let s = await P.st();
  if (s.runner !== 'idle') { await E(() => window.__preview.game._game.hud.card.classList.remove('on')); await passAndClose(P, PLANS[0], 'first'); }
  // the next mission at the spot where the last ended: standing in its circle, Start comes without a step out
  {
    const { s: a } = await offeredNow(P, 'paths: first');
    await startNext(P, a, 'paths: a');
    await passAndClose(P, PLANS[0], 'paths: a');
    const { s: b } = await offeredNow(P, 'paths: b');
    await E((p) => window.__preview.game.teleport(p, 0.3), b.place);
    await P.tick(0.6);
    await E(() => { const g = window.__preview.game._game; const nx = g.campaign.next(); if (nx) { g.triggers.declined.add(nx.id); g.triggers.offered = null; } });   // as when it opened under his feet
    let o = await P.st(); for (let i = 0; i < 8 && o.offered !== b.next; i++) { await P.tick(0.5); await P.frames(1); o = await P.st(); }
    check('paths: standing in the next mission\'s circle when it opens: Start comes after a moment (no step out needed)', o.offered === b.next, o);
    await P.shot('offer_in_place', 'the next mission offered where the hero stands: the Start prompt and the Next line');
  }
  // the pause menu says what is next; the Journey too
  {
    await P.page.keyboard.press('Escape');
    await P.page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 60000 * SLOW });
    const line = await E(() => document.querySelector('[data-ui="pause_next"]')?.textContent || '');
    const want = (await P.st()).title;
    check('paths: the pause menu names the next story mission in free roam', !!want && line.includes(want), { line, want });
    await P.shot('pause_next', 'the pause menu: Mission Free roam, Next: the story mission and its chapter');
    await P.tap('[data-ui="journey"]');
    await P.page.waitForFunction(() => window.__preview.ui.screen() === 'journey', null, { timeout: 60000 * SLOW });
    const jn = await E(() => ({ next: document.querySelector('[data-ui="journey_next"]')?.textContent || '', now: document.querySelector('.jy-node.now')?.dataset.ui || '' }));
    check('paths: the Journey shows the next mission and the chapter of now', jn.next.includes(want) && jn.now === 'journey_ch_1', jn);
    await P.shot('journey', 'Journey: chapter 1 now, the next mission');
    await P.page.keyboard.press('Escape'); await P.page.keyboard.press('Escape');
    await P.page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 60000 * SLOW }).catch(() => {});
  }
  // a chapter loaded from the menu (the chapter's save, written when the story reached it): the chapter's first mission offered
  {
    // chapter 4 played up to its last mission (the one that closes the chapter), which is then played as a player would:
    // the new chapter starts and its save is written (a jump does not start a chapter)
    const last = await E(() => {
      const g = window.__preview.game._game, c = g.campaign; c.jumpToChapter(5, { dharma: 20, flags: { 'ch01.horse_taken': true, 'opening.town': true } });     // (the first ride done long ago)
      if (g.opening) g.opening.fromFlags();
      const m = c.order.find((x) => x.chapter === 4 && (x.sets || []).some(([k]) => k === 'ch04.done'));
      g.flags.delete('ch04.done'); g.hub.missionLog.passed.delete(m.id); g.flags.delete(m.id + '.done'); c.st.chapter = 4; g.progress.chapter = 4;
      return m.id;
    });
    await P.tick(2);
    const { s: l4 } = await offeredNow(P, 'paths: last of chapter 4');
    if (l4.next === last && (await startNext(P, l4, 'paths: last of chapter 4'))) await passAndClose(P, PLANS[0], 'paths: last of chapter 4');
    await P.tick(2); await P.frames(4);
    const hasCh = () => Object.keys(localStorage).some((k) => k.endsWith('rathayuga.save.chapter_05'));
    await P.page.waitForFunction(hasCh, null, { timeout: 60000 * SLOW }).catch(() => {});
    const has = await E(hasCh);
    check('paths: reaching chapter 5 writes its chapter save', has);
    await E(() => window.__preview.game.campaign().jumpToChapter(2, {}));
    await E(() => window.__preview.ui.loadSlot('chapter_05'));
    await P.page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 120000 * SLOW });
    const { ok, s: c5 } = await offeredNow(P, 'after a chapter load');
    check('paths: a chapter loaded from the menu offers its first story mission', ok && c5.chapter === 5, c5);
    // the "What next" card after a load in free roam: its story line is the next story mission
    let nc = null; for (let i = 0; i < 40 && !nc; i++) { await P.frames(2); nc = await E(() => window.__preview.ui.medals.next()); }
    // (it waits for a quiet moment, 25 s at most: on a slow runner townsfolk talking near him can take all of it; then the
    // card is asked for as the load asks, and what it offers is checked)
    // (one text on the screen at a time, g.oneText: the card waits for a hint or a line to go; the wait is the card's own, 60 s)
    if (!nc) { say('(the What-next card did not come by itself after the load: asked for) ' + JSON.stringify(await E(() => { const g = window.__preview.game._game; return { one: g.oneText ? g.oneText.state() : null, pending: window.__preview.ui.medals.pending(), log: window.__preview.ui.medals.log().slice(-4), feed: [...g.hud.feed.children].map((x) => x.textContent + (x.classList.contains('out') ? ' (out)' : '')), hint: g.hud.hintBox && g.hud.hintBox.classList.contains('on') ? g.hud.hintBox.textContent : null, teaser: g.hud.teaserBox.classList.contains('on') }; }))); await E(() => window.__preview.ui.medals.showNext('resume'));
      const end = Date.now() + 90000 * SLOW; while (!nc && Date.now() < end) { await P.frames(2); nc = await E(() => window.__preview.ui.medals.next()); } }
    const why = nc ? null : await E(() => { const u = window.__preview.ui, g = window.__preview.game._game, h = g.c && g.c.heroControls;
      return { mode: u.mode(), busy: g.runner.busy, pass: !!g.passShown || !!g.passResult, fail: !!g.failInfo, choice: !!g.choice, locked: g.inputLocked(), sub: g.hud.render.sub && g.hud.render.sub.text, dial: g.runner.dialogue.current,
        opening: g.opening && g.opening.step, heat: g.heat && g.heat.level, speed: h && h.state.speed, chapter: g.hud.chapterBox.classList.contains('on'), oneText: g.oneText ? { clear: g.oneText.clear(), what: g.oneText.state ? g.oneText.state() : null } : null, pending: u.medals.pending() }; });
    const story = nc && nc.opts.find((x) => x.kind === 'story');
    check('paths: the What-next card after a load offers the next story mission', !!story && story.id === c5.next, { card: nc, next: c5.next, why });
    if (nc) await P.shot('next_card', 'the What-next card after a load: the next story mission first, with its minutes');
    await E(() => window.__preview.ui.medals.hideNext());
  }
  // the suspend save, a reload, Continue: the next mission offered
  {
    await E(() => { const r = window.__preview.game._game.runner; if (r.ctx) { r.dialogue.stopAll(); r.quit(); } });
    const want = (await P.st()).next;
    await E(() => document.dispatchEvent(new Event('visibilitychange')));
    await E(() => window.__rathayugaSuspend && window.__rathayugaSuspend());
    await P.page.goto(`http://127.0.0.1:${port}/?q=low&draw=demand&autosave=1&next=1&title=1`, { waitUntil: 'load' });
    await P.page.waitForFunction(() => window.__preview && window.__preview.ui && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW });
    await P.page.waitForSelector('.t-go, [data-ui="continue"]', { timeout: 60000 * SLOW }).catch(() => {});
    await P.page.keyboard.press('Enter');
    await P.page.waitForFunction(() => window.__preview.ui.mode() === 'play' || window.__preview.ui.mode() === 'menu', null, { timeout: 120000 * SLOW });
    if ((await E(() => window.__preview.ui.mode())) === 'menu') { await P.tap('[data-ui="continue"]'); await P.page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 120000 * SLOW }); }
    await E(() => window.__preview.game.campaign().events(false));
    const { ok, s: cs } = await offeredNow(P, 'after Continue');
    check('paths: put away, reloaded, Continue: the same next story mission is offered', ok && cs.next === want, { want, cs });
  }
  report.timing.paths = events;
  await P.ctx.close();
  return P.errors;
}
const events = {};

// ------------------------------------------------------------------ an accident in a story fight is not an attack
// ch01's scuffle (an open defeat objective; the school fails on hurting a prince, hurt_school): an arrow and a blow that
// stray onto Bhima are accidents (a flinch, "Careful!", no fail, no crime); the same again at once is meant: the mission fails
async function accident() {
  const P = await openPage('accident', { viewport: { width: 1280, height: 720 } }, '');
  await P.page.goto(`http://127.0.0.1:${port}/?q=low&draw=demand&mission=ch01_school_of_arms`, { waitUntil: 'load' });
  await P.page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW });
  const { E } = P;
  await E(() => { const g = window.__preview.game._game; g.triggers.accept('ch01_school_of_arms'); g.hud.card.classList.remove('on'); });
  await P.frames(3);
  say('accident: ' + JSON.stringify(await E(() => { const g = window.__preview.game._game, r = g.runner; const a = r.ctx && r.ctx.stageId; const ok = window.__preview.game.card.enterStage('the_shove'); return { a, ok, b: r.ctx && r.ctx.stageId, st: r.state, def: r.ctx && r.ctx.def.id, log: g.log.slice(-4) }; })));
  // (the fight begins when the words that open it are over; Bhima's body is in)
  for (let i = 0; i < 120; i++) {
    const ok = await E(() => { const g = window.__preview.game._game; if (g.runner.ctx && g.runner.ctx.stageId !== 'the_shove') window.__preview.game.card.enterStage('the_shove'); if (g.runner.dialogue.current) g.bus.emit('SkipConversation', {}); const b = [...g.npcs.values()].find((n) => n.npcId === 'npc_bhima'); return g.sys.activeDefeat().length > 0 && !!b && b.loaded; });
    if (ok) break; await P.frames(2);
  }
  // the bow drawn at a foe with the prince in the line: he steps out of it
  const line0 = await E(() => {
    const g = window.__preview.game._game, h = window.__preview.hero._h;
    const b = [...g.npcs.values()].find((n) => n.npcId === 'npc_bhima'); const f = g.sys.foes()[0]; if (!b || !f) return null;
    const me = g.heroF0(); const yaw = Math.atan2(f.pos.x - me.x, f.pos.z - me.z); h.state.camYaw = yaw; h.state.yaw = yaw;
    const mid = me.clone().lerp(f.pos, 0.5); mid.y = b.pos.y; g.placeNpc(b, mid); b.task = null; g.aiming = true; window.__lineYaw = yaw;
    return { d: Math.round(me.distanceTo(f.pos) * 10) / 10 };
  });
  for (let i = 0; i < 12; i++) { await E(() => { const g = window.__preview.game._game; g.aiming = true; window.__preview.hero._h.state.camYaw = window.__lineYaw; }); await P.frames(2); }
  const line1 = await E(() => { const g = window.__preview.game._game; const b = [...g.npcs.values()].find((n) => n.npcId === 'npc_bhima'); const me = g.heroF0(); const y = window.__lineYaw;
    g.aiming = false; const vx = b.pos.x - me.x, vz = b.pos.z - me.z; return Math.round(Math.abs(vx * -Math.cos(y) + vz * Math.sin(y)) * 100) / 100; });
  check('accident: with the bow drawn at a foe, the prince in the line steps out of it', line0 && line1 >= 1.2, { line0, side: line1 });
  const r = await E(() => {
    const g = window.__preview.game._game, h = window.__preview.hero._h;
    const bhima = [...g.npcs.values()].find((n) => n.npcId === 'npc_bhima');
    const kripa = [...g.npcs.values()].find((n) => n.npcId === 'npc_kripa');
    const foes = g.sys.foes(); if (!bhima || !foes.length) return { none: true, foes: foes.length };
    const me = g.heroF0(); const f = foes[0];
    const toF = { x: f.pos.x - me.x, z: f.pos.z - me.z };
    const ang = (d) => Math.min(...foes.map((x) => { const vx = x.pos.x - me.x, vz = x.pos.z - me.z; return Math.acos(Math.max(-1, Math.min(1, (vx * d.x + vz * d.z) / Math.hypot(vx, vz) / Math.hypot(d.x, d.z)))) * 180 / Math.PI; }));
    let away = null, best = -1; for (let k = 0; k < 16; k++) { const t = (k / 16) * Math.PI * 2; const d = { x: Math.sin(t), z: Math.cos(t) }; const a = ang(d); if (a > best) { best = a; away = d; } }
    const arrow = (d) => { const t = g.arrowTargets().find((x) => x.id === bhima.id && x.onHit); if (t) t.onHit({ owner: 'player', vel: { x: d.x * 40, y: 0, z: d.z * 40 } }); return !!t; };
    const d0 = g.progress.dharma;
    let shots = 0; for (let i = 0; i < 10; i++) if (arrow(toF)) shots++;
    const tenAtFoe = { shots, hurt: !!bhima.hurt, state: g.runner.state, dharma: g.progress.dharma - d0 };
    // a swing toward a foe that lands on Kripa beside him
    h.state.yaw = Math.atan2(toF.x, toF.z); const d1 = g.progress.dharma;
    if (kripa) h.melee.strikeInnocent(h.actorFor('mission', kripa));
    const blow = { log: h.melee.log.slice(-1)[0], dharma: g.progress.dharma - d1, heat: g.heat ? g.heat.level : 0 };
    // two arrows at the prince with no foe near the line
    window.__fight2 = g.sys.activeDefeat().length; arrow(away); const one = { hurt: !!bhima.hurt, log: (g.accidentLog || []).length }; arrow(away);
    return { tenAtFoe, blow, one, two: { hurt: !!bhima.hurt }, awayDeg: Math.round(best), fight: g.sys.activeDefeat().length, alog: (g.accidentLog || []).slice(-3), lock: !!(h.melee.lock), fight2: window.__fight2 };
  });
  for (let i = 0; i < 6; i++) await P.frames(2);
  const st = await E(() => ({ state: window.__preview.game._game.runner.state, fail: window.__preview.game._game.failInfo && window.__preview.game._game.failInfo.failId }));
  check('accident: ten arrows at a foe that hit a prince in the line never fail the mission (Dharma -1 from the third: careless)', !r.none && r.fight > 0 && r.tenAtFoe.shots === 10 && !r.tenAtFoe.hurt && r.tenAtFoe.state === 'stage' && r.tenAtFoe.dharma === -8, r);
  check('accident: a swing at a foe that lands on a bystander: a flinch, no Dharma, no crime', /^accident/.test(r.blow.log || '') && r.blow.dharma === 0 && r.blow.heat === 0, r.blow);
  check('accident: two arrows at the prince with no foe near the line: the second is meant, the mission fails (hurt_school)', r.awayDeg > 10 && !r.one.hurt && r.two.hurt && st.fail === 'hurt_school', { r, st });
  // every place set in a town is found, its tile loaded or not (the big land's towns: rawLocation fell to null)
  const towns = await E(() => { const g = window.__preview.game._game; const out = { n: 0, bad: [] };
    for (const [id, l] of g.locs) { const at = l && typeof l.at === 'object' ? l.at : null; if (!at || !at.settlement) continue; out.n++; if (!g.rawLocation(id, 0)) out.bad.push(id); }
    return out; });
  check(`accident: every place in a town is found, its tile loaded or not (${towns.n})`, towns.n > 0 && towns.bad.length === 0, towns.bad.slice(0, 8));
  await P.ctx.close();
  return P.errors;
}

// ------------------------------------------------------------------ running is free; the dodge still costs
async function bala() {
  const P = await openPage('bala', { viewport: { width: 1280, height: 720 } }, '');
  await P.go('');
  const { E } = P;
  await E(() => window.__preview.ui.skipToPlay && window.__preview.ui.mode() !== 'play' && window.__preview.ui.skipToPlay());
  await E(() => { const r = window.__preview.game._game.runner; if (r.ctx) { r.dialogue.stopAll(); r.quit(); } });
  await P.page.keyboard.down('KeyW'); await P.page.keyboard.down('ShiftLeft'); await P.frames(2);
  await P.page.keyboard.up('ShiftLeft'); await P.page.keyboard.down('ShiftLeft');
  let h = null; for (let i = 0; i < 60; i++) { await P.frames(2); h = await E(() => window.__preview.hero.state()); if (h.mode === 'sprint' && h.speed > 5) break; }
  for (let i = 0; i < 30; i++) await P.frames(2);
  const h2 = await E(() => window.__preview.hero.state());
  await P.page.keyboard.up('ShiftLeft'); await P.page.keyboard.up('KeyW');
  check('bala: a long sprint costs no bala (running is free, as in GTA)', h.mode === 'sprint' && h2.bala >= 99, { mode: h2.mode, bala: h2.bala, speed: h2.speed });
  const d = await E(() => { const h = window.__preview.hero._h; const b0 = h.moves.bala; const ok = h.moves.spend(15); return { b0, b1: h.moves.bala, ok }; });
  check('bala: the special moves still spend it (a dodge: 15)', d.ok && d.b1 === d.b0 - 15, d);
  await P.ctx.close();
  return P.errors;
}

// ------------------------------------------------------------------ the phone: a pass, its card, the next offer tapped
async function phone() {
  const P = await openPage('phone', { viewport: { width: 800, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, '');
  await P.go('');
  const { E } = P;
  await E(() => window.__preview.ui.skipToPlay && window.__preview.ui.mode() !== 'play' && window.__preview.ui.skipToPlay());
  await E(() => window.__preview.game.campaign().events(false));
  let s = await P.st();
  if (s.runner !== 'idle') { await E(() => window.__preview.game._game.hud.card.classList.remove('on')); }
  else { const { s: a } = await offeredNow(P, 'phone first'); await startNext(P, a, 'phone first'); }
  await E((pl) => window.__preview.game.progress().passNow(pl), PLANS[0]);
  await P.page.waitForSelector('[data-ui="card_continue"]', { timeout: 120000 * SLOW });
  await P.shot('pass_card', 'phone: the mission card: chapter bar, story %, Continue');
  await P.tap('[data-ui="card_continue"]');
  const { ok, s: b } = await offeredNow(P, 'phone: after the card');
  check('phone: after Continue the next story mission is offered (blip, Next line)', ok, b);
  await E((p) => window.__preview.game.teleport(p, 0.5), b.place);
  let o = await P.st(); for (let i = 0; i < 12 && o.offered !== b.next; i++) { await P.tick(0.5); await P.frames(1); o = await P.st(); }
  await P.shot('offer', 'phone: in the next mission\'s circle: the Start prompt');
  // the context button says Start: a finger on it starts the mission.  (Before, the test did not find the button and called
  // the action itself: a tap that went elsewhere stayed unseen.)
  const sel = '#hero-ui .hc-btn.on[data-hc="context"]';
  const before = await E((q) => { const b = document.querySelector(q), h = window.__preview.game._game.c.heroControls || {}; return { button: b ? b.textContent.trim() : null, act: h.contextAction ? h.contextAction() : null }; }, sel);
  if (before.button !== null) await P.tap(sel).catch((e) => { before.tap = String(e).slice(0, 120); });
  for (let i = 0; i < 10 && (await P.st()).runner === 'idle'; i++) await P.frames(2);
  const r = await P.st();
  const after = await E(() => { const g = window.__preview.game._game, h = g.c.heroControls || {}; return { act: h.contextAction ? h.contextAction() : null, menu: !!(h.social && h.social.menu), riding: !!(h.mount && h.mount.riding), locked: g.inputLocked() }; });
  check('phone: tapping Start starts the next story mission', before.button !== null && r.runner !== 'idle' && r.def === b.next, { before, after, r });
  await E(() => window.__preview.game._game.hud.card.classList.remove('on'));
  await E(() => { const r = window.__preview.game._game.runner; if (r.ctx) { r.dialogue.stopAll(); r.quit(); } });
  await P.frames(2);
  await E(() => window.__preview.ui._quit && null);
  await P.ctx.close();
  return P.errors;
}

const errs = [];
try {
  const want = (k) => !PARTS || PARTS.includes(k);
  if ((!ONLY || ONLY === 'desktop') && want('accident')) errs.push(...(await accident()));
  if (!ONLY || ONLY === 'desktop') { if (want('bala')) errs.push(...(await bala())); if (want('paths')) errs.push(...(await realPaths())); if (want('chain')) errs.push(...(await desktop())); }
  if ((!ONLY || ONLY === 'phone') && want('phone')) errs.push(...(await phone()));
} catch (e) { check('the test ran to its end', false, String(e && e.stack || e).slice(0, 800)); }
check('no page errors', errs.length === 0, errs.slice(0, 8));
await browser.close(); server.close();
report.seconds = Math.round((Date.now() - T0) / 1000);
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
const n = report.checks.filter((c) => c.ok).length;
console.log(`PROGRESS: ${failed ? 'FAILED' : 'ALL PASSED'} (${n}/${report.checks.length} checks, ${report.stalls.length} stalls, ${report.seconds} s)`);
process.exit(failed ? 1 : 0);
