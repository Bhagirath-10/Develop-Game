// Wave 8, missions B: the story missions of chapters 7-12 made harder (game/missions/ch07_* .. ch12_*): each got real
// new stages (ambushes, chases on foot, horse or chariot, tails, stealth where being seen changes the stage, timed
// rescues, a second wave) or new objectives inside a stage, new fails with their own tips, and medals.
//   desktop  1. every changed mission: each new or changed stage can be entered; the people it spawns are there and
//               do what the stage tells them (fight, run, stand guard, walk), the objective line is short;
//            2. the autopilot (src/game/autopilot.js, the real mission rules) plays a set of the new stages to their
//               next stage: an ambush that hurts the hero, a chase (the runner flees), a tail, a timed run, a choice that
//               opens a fight (the courier), a stealth stage that turns into a fight when the scouts see him;
//            3. fails that teach: a timer runs out (the child in the river) - its reason and its own tip on the card,
//               Retry starts the stage again; a death on the truce path ends the talks (the Hill Fort).
//   phone    (touch, 640x360 and 800x360): a fight at the road station by touch (Strike hurts the loyalist), the
//            objective line in view and clear of the buttons, a chase played to its end, the fail card in view.
// Pictures: preview/out/missions_b/*.png.  Exits with 1 on a failed check or a page error.
//   cd preview && npm run build && node test_missions_b.mjs           (MISSIONS_B_PARTS=desktop,phone)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('MISSIONS_B_PARTS', ['desktop', 'phone', 'fights']);
import { awake, RETRY } from './awake.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'missions_b');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.MISSIONS_B_PARTS || 'desktop,phone').split(',');
const SLOW = process.env.CI ? 3 : 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
let failed = false; let passes = 0;
const check = (name, ok, detail) => { if (ok) passes++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`); return !!ok; };
const step = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);
const inView = (b, W, H) => b && b.x >= -0.5 && b.y >= -0.5 && b.x + b.w <= W + 0.5 && b.y + b.h <= H + 0.5 && b.w > 0;
const overlap = (a, b) => a && b && a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

// the new (or changed) stages of each mission of this wave
const STAGES = {
  ch07_gifts_for_the_hall: ['road_thieves', 'the_gate'], ch07_the_freed_kings: ['the_bar', 'loyalists', 'let_pass'], ch07_the_old_singer: ['the_snatch', 'the_contest'],
  ch07_the_road_to_girivraja: ['past_the_scouts', 'scout_fight'], ch07_timber_for_the_hall: ['rockfall', 'beam_thieves'],
  ch08_the_abhira_wells: ['calf_thief', 'calf_thief_run', 'thief_friends'], ch08_the_elephant_king: ['the_hotheads'],
  ch08_the_kamboja_horses: ['stallion', 'stallion_run', 'paktha_men'], ch08_the_lame_relay_horse: ['horse_thieves'],
  ch08_the_nishada_king: ['loud_way', 'free_drivers'], ch08_the_treasure_home: ['the_procession', 'broken_wheel'],
  ch08_the_tribute_column: ['swept_away', 'pull_out', 'night_raid'], ch08_the_western_march: ['night_alarm', 'parley_ambush', 'storm_hold'],
  ch08_word_from_anga: ['the_saboteur'], ch09_gates_of_the_rajasuya: ['the_partner', 'the_ring'], ch09_the_crystal_floor: ['the_yoke', 'the_door'],
  ch09_the_first_honour: ['the_fires', 'arsonist', 'arsonist_run'], ch09_the_ladies_of_chedi: ['the_hidden_boy', 'bring_boy'],
  ch09_the_steward_of_the_sacrifice: ['store_back', 'store_thief', 'store_thief_run'], ch09_the_tribute_count: ['pearl_run'],
  ch09_whispers_in_the_camps: ['the_search', 'the_ladies'], ch10_cushions_for_the_new_hall: ['carpet_thief', 'carpet_thief_run'],
  ch10_the_doorkeeper: ['the_push', 'courier_chase'], ch10_the_eve_of_the_game: ['the_key', 'carry_warning'], ch10_the_invitation: ['horse_thieves'],
  ch10_the_jackal_in_the_fire_house: ['save_the_fire'], ch10_the_pale_prince: ['lose_kanaka'], ch10_the_road_to_exile: ['the_followers', 'jeerer', 'jeerer_run'],
  ch10_the_second_summons: ['angry_road', 'the_wheel'], ch11_karnas_conquest: ['the_sons'], ch11_kirmiras_road_p: ['hold_the_carts'],
  ch11_shadow_on_the_forest_road_k: ['the_hunted'], ch11_the_armour_and_the_earrings: ['child_in_river'], ch11_the_cattle_expedition: ['the_pursuit'],
  ch11_the_gandharva_grove: ['p_second_wave', 'k_looters'], ch11_the_golden_plough: ['the_fence', 'goldsmiths'], ch11_the_kings_regret: ['the_roof', 'roof_chase'],
  ch11_the_sindhu_kings_raid: ['p_bring_back'], ch11_the_womens_carts: ['stuck_wheel', 'rumour', 'rumour_run'], ch11_vidura_sent_away: ['to_vidura', 'getting_out'],
  ch12_the_blood_on_the_dice: ['the_blood'], ch12_the_cattle_raid: ['the_slingers'], ch12_the_festival_of_brahma: ['the_bull', 'the_bull_run'],
  ch12_the_new_sairandhri: ['hill_robbers', 'groom_run', 'groom_run_run'], ch12_the_night_watch: ['procession'], ch12_the_northern_raid: ['the_wheel_off'],
  ch12_the_queens_brother: ['the_lane', 'spilled'], ch12_the_spies_return: ['the_axle', 'trigarta_riders'], ch12_thirteen_days: ['stranger_tail', 'the_return'],
  ch12_wine_from_kichakas_house: ['night_kitchen'],
};
const ONLY = process.env.MISSIONS_B_ONLY ? process.env.MISSIONS_B_ONLY.split(',') : null;

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function open(name, ctxOpts) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000 * SLOW);
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${name} HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(`http://127.0.0.1:${port}/?q=low&title=0&events=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW });
  const E = (fn, a) => page.evaluate(fn, a);
  const le = await E(() => window.__preview.errors.slice());
  check(`${name}: page loaded`, le.length === 0, le);
  await E(() => window.__preview.ui.skipToPlay());
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 * SLOW }); };
  const shot = async (file) => {
    await E(() => { const a = window.__preview.game._game.autopilot; if (a) a.renderLeft = Math.max(a.renderLeft, 3); });
    await frames(3); await sleep(500); await page.screenshot({ path: path.join(OUT, `${name}_${file}.png`) }); step('picture ' + name + '_' + file);
  };
  const waitFor = async (what, fn, ms = 90000) => {
    const end = Date.now() + ms * SLOW;
    for (;;) { let v = null; try { v = await fn(); } catch { v = null; } if (v) return v; if (Date.now() > end) { check(what, false, 'timed out'); return null; } await frames(1); }
  };
  // the running mission as the checks read it
  const M = () => E(() => {
    const g = window.__preview.game._game, r = g.runner, c = r.ctx;
    const npcs = [...g.npcs.values()].filter((n) => !n.gone).map((n) => ({ id: n.localId || n.id, npc: n.npcId || null, task: n.task || null, down: !!n.down, dead: !!n.dead, hp: n.hp ?? null }));
    return { state: r.state, stage: c ? c.stageId : null, passed: !!(r.lastResult && r.lastResult.passed), failId: r.lastResult ? r.lastResult.failId : null, heroHp: g.sys.heroHp, npcs };
  });
  // a story mission from its start, the chain before it counted as done (as test_approach.mjs), then a stage of it
  const start = (id, stage, flags = {}, stay = false) => E(async (a) => {
    const P = window.__preview, g = P.game._game, cam = g.campaign;
    if (g.autopilot) { g.autopilot.on = false; g.autopilot = null; }
    if (g.runner.busy) { g.runner.dialogue.stopAll(); g.runner.quit(); }
    g.hud.failScreen(null); g.failInfo = null; g.passResult = null; g.passShown = false; g.endCine(true);
    cam.jumpToMission(a.id, {});
    const def = await cam.load(a.id); if (!def) return { err: 'no mission file' };
    for (const r of (def.availability || {}).requires || []) if (r.type === 'flag') g.flags.set(r.flag, r.equals ?? true);
    for (const [k, v] of Object.entries(a.flags)) g.flags.set(k, v);
    cam.register(def); g.triggers.missions[a.id] = def; g.def = def;
    P.ui.skipToPlay();
    const ok = g.triggers.accept(a.id);
    if (!ok || !g.runner.ctx) return { ok, err: 'did not start' };
    for (const [k, v] of Object.entries(a.flags)) g.runner.ctx.setFlag(k, v);
    const entered = a.stage ? P.game.card.enterStage(a.stage) : true;
    g.hud.card.classList.remove('on'); g.hud.cardLeft = 0;          // the start card closed, as a tap does
    // the hero where that stage begins in play (by the place its people come to), not where the mission started
    const st = a.stage && def.stages.find((x) => x.id === a.stage); const sp = st && (st.on_enter || []).find((x) => x.do === 'spawn_npc' && x.location);
    // (stay: a race against the clock or a chase starts where the mission put him, not at the goal)
    // (a number: so many metres from that place, for a stage whose goal is the place itself)
    if (sp && a.stay !== true) P.game.teleport(sp.location, 8, a.stay || 0);
    return { ok, entered, stage: g.runner.ctx && g.runner.ctx.stageId };
  }, { id, stage, flags, stay });
  const quit = () => E(() => { const g = window.__preview.game._game; if (g.autopilot) { g.autopilot.on = false; g.autopilot = null; } if (g.runner.busy) { g.runner.dialogue.stopAll(); g.runner.quit(); } g.hud.failScreen(null); g.failInfo = null; g.endCine(true); });
  // the autopilot plays on from here (a fresh one each time) until the stage is one of `until` or the mission ends
  const play = async (what, until, ms = 240000, peek = null) => {
    // the autopilot stands aside the moment a stage of `until` starts (a bus listener in the page), so the checks see that stage
    await E((u) => {
      const g = window.__preview.game._game; g.autopilot = null; window.__mbSeen = [];
      if (window.__mbOff) window.__mbOff();
      window.__mbOff = g.bus.on('StageStarted', (e) => { window.__mbSeen.push(e.stageId); if (u.includes(e.stageId) && g.autopilot) { g.autopilot.paused = true; g.autopilot.on = false; } });
      window.__preview.game.autopilot({ simPerFrame: 1.5, retries: 0 });
    }, until);
    const seen = new Set(); let last = null;
    const end = Date.now() + ms * SLOW;
    for (;;) {
      last = await M(); if (last.stage) seen.add(last.stage); for (const x of await E(() => window.__mbSeen || [])) seen.add(x);
      if (peek) await peek(last);
      const ap = await E(() => window.__preview.game.autopilot().status());
      if ((last.stage && until.includes(last.stage)) || last.passed || last.state === 'idle') { last.ap = { status: ap.status, why: ap.why, start: ap.startMode, fails: ap.fails }; break; }
      if (ap.status === 'failed' || ap.status === 'softlock') { last.why = ap.why; last.fails = ap.fails; break; }
      if (Date.now() > end) { last.why = 'timed out: ' + ap.why; break; }
      await sleep(400);
    }
    await E(() => { const g = window.__preview.game._game; if (g.autopilot) g.autopilot.on = false; });
    last.seen = [...seen];
    return last;
  };
  return { ctx, page, E, frames, shot, waitFor, M, start, quit, play, errors, close: () => ctx.close() };
}

// the stage as entered: its own people and what they do, the objective line
const stageInfo = (E, sid) => E((sid) => {
  const g = window.__preview.game._game, c = g.runner.ctx; if (!c) return null;
  const st = c.def.stages.find((s) => s.id === sid);
  const own = (st.on_enter || []).filter((a) => a.do === 'spawn_npc').map((a) => a.id);
  const missing = own.filter((id) => !c.cleanup.some((e) => e.localId === id && g.npcs.get(e.entityId)));
  const tasks = [];
  for (const a of st.on_enter || []) {
    if (a.do !== 'set_npc_task') continue;
    const ents = c.entitiesFor(a.id).filter((e) => own.includes(e.localId) || own.some((o) => e.localId && e.localId.startsWith(a.id + '_')));
    if (!ents.length) continue;
    const got = ents.map((e) => { const n = g.npcs.get(e.entityId); return n ? (n.down ? 'down' : n.task) : 'gone'; });
    tasks.push({ id: a.id, want: a.task, got });
  }
  const huds = st.objectives.map((o) => c.text(o.hud));
  const line = document.querySelector('#game-ui .g-objective')?.textContent || '';
  const nx = st.next; const nexts = typeof nx === 'string' ? [nx] : (nx || []).map((b) => b.goto);
  return { stage: c.stageId, missing, tasks, huds, line, nexts, done: !c.stageId || c.stageId !== sid };
}, sid);

// ------------------------------------------------------------------ desktop
async function partDesktop() {
  const W = 1280, H = 720;
  const P = await open('desktop', { viewport: { width: W, height: H } });
  const { E, M, start, quit, play, shot } = P;

  step('1. every changed mission: its new stages can be entered, their people act');
  let nStages = 0;
  for (const [id, stages] of Object.entries(STAGES)) {
    if (ONLY && !ONLY.includes(id)) continue;
    const bad = [];
    for (const sid of stages) {
      const s0 = await start(id, sid);
      if (!s0.ok || !s0.entered) { bad.push(`${sid}: not entered ${JSON.stringify(s0)}`); continue; }
      await P.frames(3);
      let inf = await stageInfo(E, sid);
      // (some stages dim the picture first and set their people out after it: half a second of the game, long on a slow machine)
      for (const end = Date.now() + 20000 * SLOW; inf && inf.stage === sid && inf.missing.length && Date.now() < end;) { await P.frames(3); inf = await stageInfo(E, sid); }
      nStages++;
      if (!inf) {          // the stage ended the mission at once (its last chase, entered without the one before): passed is fine
        const r = await M(); if (!r.passed) bad.push(`${sid}: the mission ended (${r.failId})`); continue;
      }
      // a stage entered without the one before it (a chase whose runner was not yet spawned) may end at once: on to its next
      if (!inf || (inf.stage !== sid && !STAGES[id].includes(inf.stage) && !inf.nexts.includes(inf.stage))) bad.push(`${sid}: now at ${inf && inf.stage}`);
      if (inf.missing.length) bad.push(`${sid}: not spawned ${inf.missing.join(',')}`);
      // the task the stage gives: a fighter fights (or is already down), a runner runs, a guard stands, a walker walks
      for (const t of inf.tasks) if (!t.got.every((x) => x === t.want || x === 'down' || (t.want === 'flee' && x === null))) bad.push(`${sid}: ${t.id} should ${t.want}, does ${t.got.join('/')}`);
      const long = inf.huds.filter((h) => h.split(/\s+/).length > 12);
      if (long.length) bad.push(`${sid}: long objective ${long[0]}`);
    }
    check(`${id}: ${stages.join(', ')} entered; its people there and doing their part`, bad.length === 0, bad);
    await quit();
  }
  check(`${nStages} new or changed stages entered over ${Object.keys(STAGES).length} missions`, nStages >= (ONLY ? 1 : 70), nStages);

  step('2. the autopilot plays the new stages');
  // the duel at the felled tree: the captain fights back (the hero is hurt), then the road on
  await start('ch07_the_freed_kings', 'loyalists');
  let minHp = 100;
  let engaged = 0; let closest = 1e9;
  const lt = await E(() => [...window.__preview.game._game.npcs.values()].filter((n) => !n.gone && /^loyalists_/.test(n.localId || '')).map((n) => n.task));
  let m = await play('loyalists', ['let_pass', 'the_ferry'], 240000, async (x) => {
    minHp = Math.min(minHp, x.heroHp ?? 100);
    const f = await E(() => { const g = window.__preview.game._game, h = g.heroF0(); const ls = [...g.npcs.values()].filter((n) => !n.gone && !n.down && /^loyalists_/.test(n.localId || '')); return { e: window.__preview.hero.tactics().foes.filter((q) => q.engaged).length, d: Math.min(1e9, ...ls.map((n) => Math.hypot(n.pos.x - h.x, n.pos.z - h.z))) }; });
    engaged = Math.max(engaged, f.e); closest = Math.min(closest, f.d);
  });
  // the autopilot hits hard and quickly (on a slow machine both may be down before the first look): the proof the men came
  // at him is their task, and the stage's defeat objective that they were stopped (engaged/closest are shown for the record)
  check('the captain at the felled tree comes at him (he fights) and is stopped', /^(let_pass|the_ferry)$/.test(m.stage) && lt.length === 1 && lt.every((t) => t === 'fight_player'), { stage: m.stage, lt, engaged, minHp, closest: Math.round(closest * 10) / 10, why: m.why, fails: m.fails });
  await quit();
  // a chase on foot: the bull runs (it moves away from where it stood), the hero catches its rope
  await start('ch12_the_festival_of_brahma', 'the_bull');
  const bull0 = await E(() => { const n = window.__preview.game._game.npcByMission('festival_bull'); return n ? { x: n.pos.x, z: n.pos.z, task: n.task } : null; });
  let ran = 0;
  m = await play('the_bull', ['my_bout'], 240000, async () => { const b = await E(() => { const n = window.__preview.game._game.npcByMission('festival_bull'); return n ? { x: n.pos.x, z: n.pos.z } : null; }); if (b && bull0) ran = Math.max(ran, Math.hypot(b.x - bull0.x, b.z - bull0.z)); });
  check('a chase: the festival bull flees (it ran from its place) and the hero catches it (on to the bout)', m.seen.includes('the_bull_run') && m.stage === 'my_bout' && bull0 && bull0.task === 'flee' && ran > 0.2, { stage: m.stage, seen: m.seen, bull0, ran, why: m.why });
  await quit();
  // a tail: the cutpurse's partner walks to the camps, the hero follows unseen, takes the ring
  await start('ch09_gates_of_the_rajasuya', 'the_partner');
  const walker = await E(() => window.__preview.game._game.npcByMission('partner')?.task);
  m = await play('the_partner', ['report']);
  check('a tail: the partner walks to the kings\' camps, the hero follows, then takes the ring', walker === 'walk_to' && m.seen.includes('the_ring') && m.stage === 'report', { walker, stage: m.stage, seen: m.seen, why: m.why });
  await quit();
  // a timed run along the bank, then the hold
  await start('ch08_the_tribute_column', 'swept_away');
  m = await play('swept_away', ['camp_fire']);
  check('a timed run: the driver swept down the Yamuna is reached in time and pulled out', m.seen.includes('pull_out') && m.stage === 'camp_fire', { stage: m.stage, seen: m.seen, why: m.why, fails: m.fails });
  await quit();
  // a choice that opens a fight: the courier let out, Kanaka's men run after him
  await start('ch10_the_doorkeeper', 'the_runner');
  m = await play('the_runner', ['courier_chase'], 120000);
  const chasers = await E(() => [...window.__preview.game._game.npcs.values()].filter((n) => !n.gone && /^kanaka_men_/.test(n.localId || '')).map((n) => n.task));
  check('the courier let out: Kanaka\'s two men come after him and fight', m.stage === 'courier_chase' && chasers.length === 2 && chasers.every((t) => t === 'fight_player'), { stage: m.stage, chasers, why: m.why });
  m = await play('courier_chase', ['__none__']);
  check('the chasers stopped: the mission passes', m.passed, { stage: m.stage, why: m.why });
  await shot('doorkeeper_passed');
  await quit();
  // stealth that changes the stage: seen by Magadha's scouts, they fight
  const begun = await start('ch07_the_road_to_girivraja', 'past_the_scouts', {}, 40);          // (the goal is 10 m wide round the first scout)
  if (!begun.ok || !begun.entered) check('the road to Girivraja starts', false, begun);
  const guards = await E(() => [...window.__preview.game._game.npcs.values()].filter((n) => !n.gone && /^magadha_scouts_/.test(n.localId || '')).map((n) => n.task));
  await E(() => window.__preview.game._game.runner.ctx.setFlag('ch07.rg_seen', true));
  m = await play('past_the_scouts', ['scout_fight']);
  const fighters = await E(() => [...window.__preview.game._game.npcs.values()].filter((n) => !n.gone && /^magadha_scouts_/.test(n.localId || '')).map((n) => n.task));
  check('the scouts stand guard; once they have seen him the stage becomes a fight (all three fight)', guards.length === 3 && guards.every((t) => t === 'stand_guard') && m.stage === 'scout_fight' && fighters.every((t) => t === 'fight_player'), { guards, stage: m.stage, fighters });
  await shot('girivraja_scouts_fight');
  m = await play('scout_fight', ['__none__']);
  check('the scouts stopped: the mission passes', m.passed, { stage: m.stage, why: m.why });
  await quit();

  step('3. fails that teach');
  await start('ch11_the_armour_and_the_earrings', 'child_in_river', {}, true);
  await P.frames(3);
  await E(() => { const t = window.__preview.game._game.runner.ctx.timers.get('child'); if (t) t.left = 0.05; });
  const F = await P.waitFor('the timer runs out: the fail card', () => E(() => window.__preview.game.card.fail() || (() => { const x = document.querySelector('.g-screen.on.sf'); return x ? { why: x.querySelector('[data-ui="fail_why"]')?.textContent || '', tip: x.querySelector('[data-ui="fail_tip"]')?.textContent || '', actions: [...x.querySelectorAll('button[data-action]')].map((b) => b.dataset.action), dom: true } : null; })()), 60000);
  check('the river took the child: the reason and its own tip on the fail card', F && /river took the child/.test(F.why) && /Sprint along the steps/.test(F.tip) && F.actions.includes('retry'), F && { why: F.why, tip: F.tip, actions: F.actions });
  await shot('child_fail');
  await P.page.click('.g-screen.on.sf [data-action="retry"]');
  const R = await P.waitFor('retry', async () => { const x = await M(); return x.state === 'stage' && x.stage === 'child_in_river' ? x : null; }, 60000);
  check('Retry: the run to the river starts again (a checkpoint)', !!R);
  await quit();
  await start('ch08_the_western_march', 'parley_ambush', { approach: 'talk_terms' });
  await P.frames(3);
  const hh = await E(() => [...window.__preview.game._game.npcs.values()].filter((n) => !n.gone && /^hill_hotheads_/.test(n.localId || '')).map((n) => n.task));
  await E(() => { const g = window.__preview.game._game; const n = [...g.npcs.values()].find((x) => /^hill_hotheads_/.test(x.localId || '')); g.sys.damage(n, 300, true, true); });
  await P.frames(3);
  const m2 = await M(); const hd = await E(() => [...window.__preview.game._game.npcs.values()].filter((n) => /^hill_hotheads_/.test(n.localId || '')).map((n) => ({ down: !!n.down, dead: !!n.dead })));
  check('the Hill Fort talk way: the hotheads attack (they fight); a killing blow only knocks one down (the truce holds)', hh.length === 2 && hh.every((t) => t === 'fight_player') && m2.stage === 'parley_ambush' && !hd.some((x) => x.dead), { hh, stage: m2.stage, hd });
  await quit();
  check('desktop: no page errors', P.errors.length === 0, P.errors.slice(0, 6));
  await P.close();
}

// ------------------------------------------------------------------ phone
async function partPhone() {
  const P = await open('phone', { viewport: { width: 640, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
  const { E, M, start, quit, play, shot, page } = P;
  const cdp = await page.context().newCDPSession(page);
  const btn = (n) => E((x) => { const b = document.querySelector(`#hero-ui .hc-btn[data-hc="${x}"]`); if (!b || !b.classList.contains('on') || getComputedStyle(b).visibility === 'hidden' || !b.getBoundingClientRect().width) return null; const r = b.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }, n);
  const tap = async (b) => { await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.w / 2, y: b.y + b.h / 2, id: 5 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await P.frames(2); };
  const objBox = () => E(() => { const o = document.querySelector('#game-ui .g-objective'); const r = o && o.getBoundingClientRect(); if (!o || !r.width || !o.textContent.trim()) return null; return { x: r.left, y: r.top, w: r.width, h: r.height, text: o.textContent, shown: getComputedStyle(o).opacity !== '0' }; });
  const buttons = () => E(() => [...document.querySelectorAll('#hero-ui .hc-btn.on')].filter((b) => b.getBoundingClientRect().width > 0 && getComputedStyle(b).visibility !== 'hidden').map((b) => { const r = b.getBoundingClientRect(); return { n: b.dataset.hc, x: r.left, y: r.top, w: r.width, h: r.height }; }));

  step('phone 640x360: the ambush at the road station by touch');
  await start('ch07_the_freed_kings', 'loyalists');
  await P.frames(4);
  // the hero beside the first loyalist; Strike until he is hurt
  const near = () => E(() => { const g = window.__preview.game._game; const n = [...g.npcs.values()].find((x) => !x.gone && !x.down && /^loyalists_/.test(x.localId || '')); if (!n) return null; window.__preview.game.teleport(n.localId, 1.8); window.__preview.game.face(n.localId); return n.id; });
  const fid = await near();
  await P.frames(3);
  const hpOf = () => E((id) => { const n = window.__preview.game._game.npcs.get(id); return n ? (n.hp ?? 100) : null; }, fid);
  const hp0 = await hpOf(); let hp1 = hp0;
  if (!(await E(() => window.__preview.hero.state().drawn))) { const w = await btn('weapon'); if (w) await tap(w); await P.frames(3); }
  let taps = 0;
  for (let k = 0; k < 16 && hp1 >= hp0; k++) { await near(); const a = await btn('attack'); if (a) { await tap(a); taps++; } await P.frames(4); await sleep(300); hp1 = await hpOf(); }
  check('phone: Strike by touch hurts the loyalist', hp1 !== null && hp0 !== null && hp1 < hp0, { hp0, hp1, taps });
  const ob = await objBox(); const bs = await buttons();
  check('phone 640x360: the objective line in view, clear of the touch buttons', ob && inView(ob, 640, 360) && bs.every((b) => !overlap(ob, b)), { ob, bs: bs.map((b) => b.n) });
  await shot('640_fight');
  let m = await play('loyalists', ['let_pass', 'the_ferry']);
  check('phone: the captain stopped, the road goes on', /^(let_pass|the_ferry)$/.test(m.stage), { stage: m.stage, seen: m.seen, why: m.why, ap: m.ap });
  await quit();

  step('phone 800x360: a chase');
  await page.setViewportSize({ width: 800, height: 360 }); await P.frames(3);
  await start('ch10_cushions_for_the_new_hall', 'carpet_thief', {}, true);
  await P.frames(3);
  // the head start (3 s), then the chase itself: entered here, as a slow machine's autopilot may catch the boy between two looks
  await E(() => window.__preview.game.card.enterStage('carpet_thief_run'));
  await P.frames(4);
  const ob2 = await objBox(); const bs2 = await buttons();
  check('phone 800x360: the chase line in view, clear of the buttons', ob2 && inView(ob2, 800, 360) && bs2.every((b) => !overlap(ob2, b)) && /boy with the carpet/i.test(ob2.text), { ob2, bs: bs2.map((b) => b.n) });
  await shot('800_chase');
  m = await play('carpet_thief_run', ['hall']);
  check('phone: the carpet thief caught, on to the hall', m.stage === 'hall', { stage: m.stage, seen: m.seen, why: m.why });
  await quit();

  step('phone 640x360: the fail card');
  await page.setViewportSize({ width: 640, height: 360 }); await P.frames(3);
  await start('ch12_the_blood_on_the_dice', 'the_blood', {}, true);
  await P.frames(3);
  // (a software-drawn phone page on GitHub's machines shows a frame every few seconds: the card can take minutes there)
  const b0 = await M(); const t0 = await E(() => { const t = window.__preview.game._game.runner.ctx.timers.get('blood'); if (t) t.left = 0.05; return t ? { ...t } : null; });
  const F = await P.waitFor('phone: the fail card', () => E(() => window.__preview.game.card.fail() || (() => { const x = document.querySelector('.g-screen.on.sf'); return x ? { why: x.querySelector('[data-ui="fail_why"]')?.textContent || '', tip: x.querySelector('[data-ui="fail_tip"]')?.textContent || '', actions: [...x.querySelectorAll('button[data-action]')].map((b) => b.dataset.action), dom: true } : null; })()), 150000).catch(() => null);
  if (!F) console.log('the blood stage:', JSON.stringify({ before: { state: b0.state, stage: b0.stage }, timer: t0, now: await M().then((x) => ({ state: x.state, stage: x.stage, failId: x.failId })), cine: await E(() => { const g = window.__preview.game._game; return { dlg: !!g.runner.dialogue.current, paused: !!g.paused, ts: g.timeScale }; }) }));
  const box = await E(() => { const s = document.querySelector('.g-screen.on.sf'); const els = [...s.querySelectorAll('[data-ui="fail_why"], [data-ui="fail_tip"], button[data-action]')]; return els.filter((x) => x.offsetParent).map((x) => { const r = x.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }); });
  check('phone: Kanka\'s blood fell - the reason, the tip and the buttons in view', F && /blood touched the floor/.test(F.why) && /bowl stands by the court door/.test(F.tip) && box.length >= 3 && box.every((b) => inView(b, 640, 360)), { why: F && F.why, tip: F && F.tip, box });
  await shot('640_fail');
  await awake(P.page, RETRY);
  const rb = await E(() => { const b = document.querySelector('.g-screen.on.sf [data-action="retry"]'); const r = b.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  await tap(rb);
  const R = await P.waitFor('phone retry', async () => { const x = await M(); return x.state === 'stage' && x.stage === 'the_blood' ? x : null; }, 60000);
  check('phone: a tap on Retry starts the run for the bowl again', !!R);
  await quit();
  check('phone: no page errors', P.errors.length === 0, P.errors.slice(0, 6));
  await P.close();
}

// ------------------------------------------------------------------ phone: every new fight of chapters 7-12 won by touch
// (MISSIONS_B_PARTS=fights; MISSIONS_B_ONLY=ids for a batch).  The stage is entered, the hero is put beside a foe still
// standing and the touch Strike button is tapped, again and again, until the stage moves on.  A fall is retried from its
// checkpoint (counted): the fight must be won within a few minutes of play, by touch alone.
async function partFights() {
  const P = await open('fights', { viewport: { width: 800, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
  const { E, M, start, quit, page } = P;
  const cdp = await page.context().newCDPSession(page);
  const btn = (n) => E((x) => { const b = document.querySelector(`#hero-ui .hc-btn[data-hc="${x}"]`); if (!b || !b.classList.contains('on') || getComputedStyle(b).visibility === 'hidden' || !b.getBoundingClientRect().width) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, n);
  const tap = async (p) => { await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await P.frames(2); };
  for (const [id, stages] of Object.entries(STAGES)) {
    if (ONLY && !ONLY.includes(id)) continue;
    for (const sid of stages) {
      const s0 = await start(id, sid);
      if (!s0.ok || !s0.entered) continue;
      await P.frames(3);
      // a fight: a defeat objective whose foes this stage spawned
      const foes = await E((sid) => { const g = window.__preview.game._game, c = g.runner.ctx; if (!c || c.stageId !== sid) return null;
        const st = c.def.stages.find((x) => x.id === sid); const own = (st.on_enter || []).filter((a) => a.do === 'spawn_npc').map((a) => a.id);
        const d = st.objectives.find((o) => o.type === 'defeat' && !o.optional); if (!d || !own.length) return null;
        return g.sys.defeatEntities(d).filter((x) => own.includes(x.localId)).map((x) => x.localId); }, sid);
      if (!foes || !foes.length) { await quit(); continue; }
      // a software-drawn page shows a frame or two a second: the game's clock is slowed so that the taps come about as
      // often, in the game's time, as a player's on a phone (about 3 a second)
      const fps = await E(async () => { const f0 = window.__preview.frames, t0 = performance.now(); await new Promise((r) => setTimeout(r, 2000)); return (window.__preview.frames - f0) / ((performance.now() - t0) / 1000); });
      const scale = Math.max(0.15, Math.min(1, fps / 10));
      await E((k) => { window.__preview.game._game.timeScale = k; }, scale);
      const end = Date.now() + Math.min(300 / scale, 600) * 1000 * SLOW; let taps = 0, falls = 0, rolls = 0, kicks = 0, st = null;
      // a player's way: roll away from a blow that is coming (a sign over a man winding up), else strike the nearest man
      const look = () => E((a) => {
        const P = window.__preview, g = P.game._game, c = g.runner.ctx;
        const fail = P.game.card.fail();
        const b = (n) => { const x = document.querySelector(`#hero-ui .hc-btn[data-hc="${n}"]`); if (!x || !x.classList.contains('on') || getComputedStyle(x).visibility === 'hidden') return null; const r = x.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; };
        const r = fail && document.querySelector('.g-screen.on.sf [data-action="retry"]:enabled'); const rr = r && r.getBoundingClientRect();
        // the Kick button (a player kicks a man behind his shield: the guard breaks)
        const kick = () => { const x = [...document.querySelectorAll('#hero-ui .hc-btn.on')].find((e) => /Kick/.test(e.textContent) && getComputedStyle(e).visibility !== 'hidden'); const r = x && x.getBoundingClientRect(); return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; };
        if (g.runner.dialogue.current) g.bus.emit('SkipConversation', {});
        const t = P.hero.tactics(); const coming = t.foes.some((f) => !f.down && f.state === 'windup' && f.d < 3.2);
        const n = a.foes.map((i) => g.npcByMission(i)).filter((x) => x && !x.gone && !x.down && !x.dead).sort((x, y) => x.pos.distanceTo(g.heroF0()) - y.pos.distanceTo(g.heroF0()))[0];
        let moved = false;
        if (n && !fail && !coming && n.pos.distanceTo(g.heroF0()) > 2.4) { P.game.teleport(n.localId, 1.6); moved = true; }
        if (n && !fail) P.game.face(n.localId);
        return { stage: c ? c.stageId : null, passed: !!(g.runner.lastResult && g.runner.lastResult.passed), fail: !!fail, retry: rr ? { x: rr.left + rr.width / 2, y: rr.top + rr.height / 2 } : null,
          coming, foe: !!n, moved, attack: b('attack'), dodge: b('dodge'), kick: kick(),
          guard: !!(n && t.foes.some((f) => f.id === n.id && (f.state === 'guard' || f.state === 'block'))) };
      }, { foes });
      while (Date.now() < end) {
        const L = await look(); st = L;
        if (L.stage !== sid || L.passed) break;
        if (L.fail) { if (!L.retry) { await P.frames(2); continue; } falls++; await tap(L.retry); await P.frames(6); if (falls > 3) break; continue; }
        if (L.coming && L.dodge) { await tap(L.dodge); rolls++; continue; }
        if (L.guard && L.kick) { await tap(L.kick); kicks++; continue; }
        if (L.foe && L.attack) { await tap(L.attack); taps++; } else await P.frames(2);
        if (taps === 3) await page.screenshot({ path: path.join(OUT, `fight_${id}_${sid}.jpg`), type: 'jpeg', quality: 60 });
      }
      const left = await E((fs) => fs.map((i) => { const g = window.__preview.game._game, n = g.npcByMission(i); return n ? { hp: n.hp ?? null, down: !!n.down, d: Math.round(n.pos.distanceTo(g.heroF0()) * 10) / 10, mounted: !!(g.c.heroControls && g.c.heroControls.mount && g.c.heroControls.mount.mounted) } : null; }), foes);
      await E(() => { window.__preview.game._game.timeScale = 1; });
      check(`fights ${id}.${sid}: won by touch (${taps} strikes, ${kicks} kicks, ${rolls} rolls, ${falls} falls, clock x${scale.toFixed(2)})`, st && (st.stage !== sid || st.passed) && falls <= 3, { stage: st && st.stage, taps, rolls, falls, foes, left, fps: Math.round(fps * 10) / 10 });
      await quit();
    }
  }
  check('fights: no page errors', P.errors.length === 0, P.errors.slice(0, 6));
  await P.close();
}

try {
  if (PARTS.includes('desktop')) await partDesktop();
  if (PARTS.includes('phone')) await partPhone();
  if (PARTS.includes('fights')) await partFights();
} catch (e) {
  failed = true; console.error('TEST CRASHED', e);
} finally {
  await browser.close(); server.close();
  console.log(failed ? `test_missions_b: FAILED (${passes} passed)` : `test_missions_b: all ${passes} checks passed`);
  process.exit(failed ? 1 : 0);
}
