// The story campaign from first launch to each of the four endings (src/game/campaign.js, src/ui/story.js), in the
// browser, with the test autopilot (src/game/autopilot.js) playing the missions through the real rules:
//   1. the cold open (the last night of the war) and "Years earlier…", then chapter 1 starts;
//   2. a mission passed: the next story mission's giver blip (gold) and its teaser, side work (blue) on the map;
//   3. a random event in free roam: it comes up near the player, starts when he walks up, and moves Dharma;
//   4. for each ending: the story is skipped to chapter checkpoints (everything before counted as done), and the three
//      missions that decide the ending are played: ch10_the_road_to_exile (the side), ch17_deed_night_raid (the
//      night's choice), ch18_the_caravan_from_dwaraka (the last); the Dharma band is set at the chapter 10 checkpoint.
//      Checked: the side and night flags, the ending outcome the runner picked, the ending sequence that plays (cards,
//      credits) and "Endings found" counting up to 4 / 4 (also on the main menu and the chapters screen);
//   5. a phone held sideways (915 x 412, touch): the cold open, a pass and its teaser, the map, a random event and the
//      HUD, a great choice, "Your path", an ending.
// Pictures: preview/out/campaign/*.png and a contact sheet (SHEET=path, default out/campaign/story_sheet.jpg).
//   cd preview && npm run build && node test_campaign.mjs
// Env: CAMPAIGN_Q (quality tier, default low), ONLY=desktop|phone, ENDINGS=dharma,kuru,... (default all four).
// Exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const sharp = require('sharp');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'campaign');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const SHEET = process.env.SHEET || path.join(OUT, 'story_sheet.jpg');
const Q = process.env.CAMPAIGN_Q || 'low';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
const report = { started: new Date().toISOString(), checks: [], shots: [] };
let failed = false;
const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };

// the four endings of doc 02 B7 (ch18_the_caravan_from_dwaraka outcomes): the side in ch10, the answers in the night raid
// (each approach has its own conversation; the plan names the answer in each), the Dharma set at the ch10 checkpoint
const MERCY = { c_p_prisoner: 'protect', c_k_gate: 'refuse', c_k_ditch: 'let_go', c_k_staked: 'pull' };
const STOOD = { c_p_prisoner: 'stand_by', c_k_gate: 'stand_by', c_k_ditch: 'turn_back', c_k_staked: 'stand' };
const BLOOD = { c_p_prisoner: 'strike', c_k_gate: 'strike', c_k_ditch: 'strike', c_k_staked: 'stand' };
const RUNS = [
  { ending: 'dharma', side: 'pandava', dharma: 45, plan: { c_choice: 'pandava', ...MERCY } },
  { ending: 'kuru', side: 'kaurava', dharma: 12, plan: { c_choice: 'kaurava', ...STOOD } },
  { ending: 'soldier', side: 'pandava', dharma: 8, plan: { c_choice: 'pandava', ...STOOD } },
  { ending: 'shadow', side: 'pandava', dharma: 0, plan: { c_choice: 'pandava', ...BLOOD } },
].filter((r) => !process.env.ENDINGS || process.env.ENDINGS.split(',').includes(r.ending));
// the ending the runner must pick for a state (the order of the outcomes: shadow, dharma, kuru, soldier)
const expected = (st) => (st.night === 'blood' || st.dharma <= -21 ? 'shadow' : st.dharma >= 21 && st.night === 'mercy' ? 'dharma' : st.side === 'kaurava' ? 'kuru' : 'soldier');

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function session(name, ctxOpts) {
  const ctx = await browser.newContext(ctxOpts);
  const errors = [];
  const touch = !!ctxOpts.hasTouch;
  const pages = [];
  const open = async (query) => {
    const page = await ctx.newPage(); pages.push(page);
    page.setDefaultTimeout(240000);
    page.on('pageerror', (e) => errors.push(`${name} page: ${e}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`${name} HTTP ${r.status()}: ${r.url()}`); });
    await page.goto(`http://127.0.0.1:${port}/?q=${Q}&draw=demand&autosave=1&${query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
    const le = await page.evaluate(() => window.__preview.errors.slice());
    check(`${name}: page loaded (${query})`, le.length === 0, le);
    const E = (fn, arg) => page.evaluate(fn, arg);
    const api = {
      page, E,
      draw: async (k = 2) => { await E((n) => window.__preview.draw(n), k); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { timeout: 240000 }); },
      shot: async (file, note) => {
        await E(() => { const g = window.__preview.game; if (g && g._game && g._game.autopilot) g.autopilot().render(6); });
        await api.draw(2);
        await E(() => Promise.race([new Promise((ok) => setTimeout(ok, 2500)), Promise.all(document.getAnimations()
          .filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))]));
        const f = path.join(OUT, `${name}_${file}.png`);
        await page.screenshot({ path: f, timeout: 300000 });
        report.shots.push({ file: path.relative(HERE, f), note, name, key: file }); console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${path.basename(f)}`);
        return f;
      },
      cam: () => E(() => window.__preview.game.campaign().state()),
      ap: () => E(() => window.__preview.game.autopilot().status()),
      mode: () => E(() => window.__preview.ui.mode()),
      // the autopilot plays story missions one after the other (opts: count, plan, pauseAt); returns its last status
      play: async (opts, label, onPause) => {
        await E((o) => { const a = window.__preview.game.autopilot({ campaign: true, simPerFrame: 2 }); a.configure({ ...o, on: true }); const g = window.__preview.game._game;
          g.autopilot.status = 'between'; g.autopilot.played = []; g.autopilot.shotsTaken = new Set(); }, opts);
        const t0 = Date.now();
        for (;;) {
          await sleep(800);
          const a = await api.ap();
          if (a.paused && a.shot === 'choice') { if (onPause) await onPause(); await E(() => window.__preview.game.autopilot().pause(false)); continue; }
          if (['failed', 'softlock', 'ending', 'done', 'reached'].includes(a.status) || Date.now() - t0 > 600000) {
            console.log(`  ${label}: ${a.status} (${a.played.join(', ')}) ${a.why || ''} choices: ${a.choices.slice(-5).join(' | ')}`);
            await E(() => window.__preview.game.autopilot().configure({ on: false }));
            return a;
          }
        }
      },
      tap: async (sel) => { await page.waitForSelector(sel, { state: 'visible' }); if (touch) await page.tap(sel); else await page.click(sel); await sleep(250); },
    };
    return api;
  };
  return { ctx, open, errors, touch, close: () => ctx.close() };
}

// ------------------------------------------------------------------ the first launch: title, New game, the cold open
async function firstLaunch(S, name) {
  const P = await S.open('title=1');
  const { E, page } = P;
  check(`${name}: title first`, (await P.mode()) === 'title');
  if (S.touch) await page.tap('.ui-title'); else await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'menu');
  const nf0 = await E(() => document.querySelector('[data-ui="endings_found"]')?.textContent || '');
  check(`${name}: main menu says "Endings found: 0 / 4"`, /0\s*\/\s*4/.test(nf0), nf0);
  await P.tap('[data-ui="new_game"]');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'intro');
  await page.waitForFunction(() => window.__preview.ui.introLine() !== null);
  await E(() => window.__preview.ui.holdIntro(true));
  const co = await E(() => ({ cold: window.__preview.ui.coldOpen(), sub: document.querySelector('.in-sub span')?.textContent, place: document.querySelector('.in-place')?.textContent }));
  check(`${name}: the cold open plays first (Kurukshetra, the eighteenth night)`, !!co.cold && /Kurukshetra/.test(co.place || '') && /eighteenth night/i.test(co.place || '') && !!co.sub, co);
  await sleep(1200); await P.shot('01_cold_open', 'cold open: the last night of the war, the gate, the burning camp');
  // the fight at the gate (coldfight.js, played with real input in test_opening.mjs): a picture, then Skip
  await E(() => window.__preview.ui.holdIntro(false));
  await page.waitForFunction(() => window.__preview.ui.fight().on || window.__preview.ui.introLine() >= 2, null, { timeout: 180000 });
  const fight = await E(() => window.__preview.ui.fight());
  check(`${name}: the cold open turns playable: the fight at the gate`, fight.on && fight.wave >= 0, fight);
  if (fight.on) { await sleep(1500); await P.shot('01b_cold_fight', 'cold open: the hero holds the gate with a spear'); await E(() => window.__preview.ui.skipFight()); }
  // on to the runner and the face (the question)
  await page.waitForFunction(() => window.__preview.ui.introLine() >= 2, null, { timeout: 120000 });
  await E(() => window.__preview.ui.holdIntro(true)); await sleep(2500);
  await P.shot('02_cold_open_runner', 'cold open: a man runs out of the fire, unarmed, and asks for his life');
  await E(() => window.__preview.ui.holdIntro(false));
  await page.waitForFunction(() => window.__preview.ui.introLine() >= 3, null, { timeout: 120000 });
  await E(() => window.__preview.ui.holdIntro(true)); await sleep(2500);
  const q = await E(() => document.querySelector('.in-sub span')?.textContent || '');
  check(`${name}: the cold open ends on a question`, /\?$/.test(q.trim()), q);
  await P.shot('03_cold_open_question', 'cold open: close on the hero, the question');
  await E(() => window.__preview.ui.holdIntro(false));
  await page.waitForFunction(() => !!document.querySelector('.in-years'), null, { timeout: 120000 });
  const yrs = await E(() => document.querySelector('.in-years').textContent);
  check(`${name}: "Years earlier…" leads into chapter 1`, /Years earlier/.test(yrs), yrs);
  await P.shot('04_years_earlier', '"Years earlier…"');
  // skip the rest of the opening
  await E(() => { window.__preview.ui.holdIntro(false); });
  await page.keyboard.down('Space'); await sleep(1600); await page.keyboard.up('Space');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 180000 });
  await page.waitForFunction(() => window.__preview.game.state().mission === 'stage', null, { timeout: 60000 });
  const g0 = await E(() => ({ def: window.__preview.game._game.runner.ctx.def.id, cold: window.__preview.ui.coldOpen(), npcs: window.__preview.game.state().npcs.map((n) => n.id) }));
  check(`${name}: after the opening, chapter 1 begins (ch01_school_of_arms), the cold open's people are gone`, g0.def === 'ch01_school_of_arms' && !g0.cold && !g0.npcs.some((n) => /^cold_/.test(n)), g0);
  return P;
}

// ------------------------------------------------------------------ a pass, then the next story mission on the map
// seen on the screen within a bounded time (one_text.js: one text at a time, so a line may come a little later):
// the feed's lines, the last feed line, the teaser card; waits up to `gameS` seconds of play; the queue when it is not seen
async function seen(P, test, gameS = 20) {
  const look = () => P.E(() => { const g = window.__preview.game._game; const q = (g.oneText && g.oneText.q) || [];
    return { simT: g.simT, feed: [...document.querySelectorAll('.g-feedline')].map((x) => x.textContent), last: g.hud.lastConsequence || '', teaser: g.hud.lastTeaser || null,
      waiting: q.map((x) => (x.k === 'teaser' ? 'teaser:' + ((x.info && x.info.title) || '') : String(x.html || '').replace(/<[^>]+>/g, ''))), one: g.oneText ? g.oneText.state() : null }; });
  let s = await look(); const t0 = s.simT, end = Date.now() + 300000 * (process.env.CI ? 3 : 1);
  // (the texts stand for real seconds; after the autopilot the game's clock runs faster than they do: both must have passed)
  const w0 = Date.now(), wall = () => (Date.now() - w0) / 1000;
  while (!test(s) && (s.simT - t0 < gameS || wall() < gameS) && Date.now() < end) { await P.E(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await new Promise((r) => setTimeout(r, 150)); s = await look(); }
  return { ok: !!test(s), waited_s: Math.round((s.simT - t0) * 10) / 10, wall_s: Math.round(wall() * 10) / 10, feed: s.feed, last: s.last, teaser: s.teaser, waiting: s.waiting, one: s.one };
}
async function teaserAndMap(P, name) {
  const { E, page } = P;
  const a = await P.play({ count: 1 }, 'chapter 1, first mission');
  check(`${name}: the autopilot passes ch01_school_of_arms in the campaign`, a.played[0] === 'ch01_school_of_arms' && a.status === 'reached', { status: a.status, played: a.played, why: a.why });
  await page.waitForFunction(() => { const s = window.__preview.game.campaign().state(); return s.next === 'ch01_ekalavya' && s.blips.some((b) => b.kind === 'giver' && b.mission === 'ch01_ekalavya'); }, null, { timeout: 60000 })
    .then(() => check(`${name}: the next story mission's giver blip appears (ch01_ekalavya, gold)`, true))
    .catch(async () => check(`${name}: the next story mission's giver blip appears (ch01_ekalavya, gold)`, false, await P.cam()));
  const title = await E(() => window.__preview.game._game.text(window.__preview.game._game.campaign.defs.get('ch01_ekalavya').title));
  await page.waitForFunction((t) => window.__preview.game.campaign().state().teaser === t, title, { timeout: 30000 }).catch(() => {});
  const st = await P.cam();
  // (the teaser waits for 20 s of freedom after the town opens: then it must be seen)
  const tz = st.teaser === title ? { ok: true } : await seen(P, (x) => x.teaser === title, 45);
  check(`${name}: a teaser card names it ("${title}")`, tz.ok, tz);
  check(`${name}: the "Next" line points at it`, /Next/.test(st.next_line || ''), st.next_line);
  const side = st.blips.filter((b) => b.kind === 'side');
  check(`${name}: side work shows as blue blips of its own`, side.length >= 1, st.blips);
  const forced = await E(() => { const t = document.querySelector('.g-teaser'); if (!t || t.classList.contains('on')) return false; t.classList.add('on'); return true; });
  await P.shot('05_teaser', 'a mission passed: the teaser of the next story mission, the gold A and the "Next" line');
  if (forced) await E(() => document.querySelector('.g-teaser').classList.remove('on'));      // (shown for the picture only: a standing card holds all other texts back)
  await page.keyboard.press('KeyM');
  await page.waitForFunction(() => window.__preview.ui.screen() === 'map');
  await sleep(800); await P.page.evaluate(() => document.querySelector('[data-ui="legend_giver"]')?.click()); await sleep(600);
  await P.shot('06_map_teaser_marker', 'pause map: the next story giver (gold), side work (blue)');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play');
}

// ------------------------------------------------------------------ a random event in free roam
async function randomEvent(P, name) {
  const { E, page } = P;
  await E(() => { const c = window.__preview.game.campaign(); c.events(true); c.setHour(10); c.freeRoam(300); });
  // the player walks into the market quarter; the event comes up near him by itself (cooldown and chance passed)
  await E(() => window.__preview.game.teleport('loc_milk_sellers_yard', 2));
  const d0 = (await P.cam()).dharma;
  let live = null;
  for (let k = 0; k < 40 && !live; k++) { await E(() => window.__preview.game.campaign().tick(4)); live = (await P.cam()).live; if (!live) await sleep(300); }
  const natural = !!live;
  check(`${name}: a random event comes up by itself near the player in free roam (cooldown passed, by its chance)`, natural, { live, cands: await E(() => window.__preview.game.campaign().eventCandidates()) });
  if (!live) { await E(() => window.__preview.game.campaign().forceEvent()); await sleep(1500); live = (await P.cam()).live; }
  if (!live) return;
  // the cue and the marker come in the same tick or a frame apart: give the marker a moment on a slow runner
  // (the cue is one of the feed's lines: a level or Dharma line can come after it, so all lines are read)
  const feedAll = () => E(() => [...document.querySelectorAll('.g-feedline')].map((x) => x.textContent).join(' | '));
  let st0 = await P.cam(); const cueSeen = await seen(P, (x) => [...x.feed, x.last].some((t) => /nearby/.test(t)), 85); const cue = cueSeen.ok ? 'nearby' : JSON.stringify(cueSeen);
  for (let i = 0; i < 40 && !st0.blips.some((b) => b.kind === 'event' && b.mission === live.id); i++) { await sleep(500); st0 = await P.cam(); }
  check(`${name}: it shows as a ${live.colour} marker with a cue`, st0.blips.some((b) => b.kind === 'event' && b.mission === live.id) && /nearby/.test(cue), { blips: st0.blips.filter((b) => b.mission), feed: cue });
  await P.shot('07_event_cue', `a random event (${live.id}) comes up: the cue and its ${live.colour} marker`);
  const place = await E((id) => window.__preview.game._game.campaign.meta(id).place, live.id);
  await E((p) => window.__preview.game.teleport(p, 4), place);
  await page.waitForFunction(() => window.__preview.game.state().mission === 'stage', null, { timeout: 60000 })
    .then(() => check(`${name}: walking up to it starts it`, true)).catch(() => check(`${name}: walking up to it starts it`, false));
  await E(() => { const a = window.__preview.game.autopilot({ campaign: false, simPerFrame: 2 }); a.configure({ campaign: false, count: null, on: true, choice: 0 }); const g = window.__preview.game._game; g.autopilot.status = 'starting'; g.autopilot.started = true; g.autopilot.oldResult = g.runner.lastResult; });
  const t0 = Date.now(); let a;
  for (;;) { await sleep(1000); a = await P.ap(); if (['passed', 'failed', 'softlock'].includes(a.status) || Date.now() - t0 > 400000) break; }
  await E(() => window.__preview.game.autopilot({ on: false }).configure({ on: false }));
  // the pass screen: Continue, as a player would
  await page.waitForSelector('.g-screen.pass [data-action="continue"]', { timeout: 60000 }).then(() => P.tap('.g-screen.pass [data-action="continue"]')).catch(() => {});
  await sleep(1500);
  const st = await P.cam();
  const dl = await seen(P, (x) => [...x.feed, x.last].some((t) => /^\+\d+ Dharma/.test(t)), 20); const feed = dl.ok ? [...dl.feed, dl.last] : [];
  check(`${name}: the event is played to its end (${live.id})`, a.status === 'passed', { status: a.status, why: a.why, fails: a.fails });
  check(`${name}: helping moved Dharma, and the HUD said so`, st.dharma > d0 && st.helped >= 1 && feed.some((x) => /^\+\d+ Dharma/.test(x)), { before: d0, after: st.dharma, seen: dl, helped: st.helped });
  // the feed fades after a few seconds: for the picture, the line it showed is shown again (the same call the campaign made)
  await E((t) => { if (!document.querySelector('.g-feedline')) window.__preview.game._game.hud.consequence(`<b>${t}</b>`, 'good', 30); }, `+${st.dharma - d0} Dharma`);
  await P.shot('08_dharma_wheel_toast', 'the Dharma wheel and the consequence feed after helping');
  // and walked past (doc 21 E4): a blue event left behind costs a little Dharma only when he came within 40 m and heard
  // the call; one that came up far off and was never near costs nothing
  await E(() => { const c = window.__preview.game.campaign(); c.setHour(19); });
  const EV = 'side_re_atithi_guest';
  const evPlace = await E((id) => window.__preview.game._game.campaign.meta(id).place, EV);
  const walkPast = async (near) => {
    const before = await P.cam();
    await E(() => window.__preview.game.teleport('loc_great_banyan_kuru', 2));
    const sp = await E((id) => window.__preview.game.campaign().forceEvent(id), EV);
    if (!sp) return null;
    // near: within 40 m of the one calling, outside the circle that starts it; then away. far: straight away
    if (near) { await E((p) => window.__preview.game.teleport(p, 0, 28), evPlace); await E(() => window.__preview.game.campaign().tick(1)); await E(() => window.__preview.game.teleport('loc_great_banyan_kuru', 2)); }
    for (let k = 0; k < 60; k++) { await E(() => window.__preview.game.campaign().tick(4)); if (!(await P.cam()).live) break; }      // (gone when far enough, or after 180 s)
    const after = await P.cam();
    return { before: before.dharma, after: after.dharma, ignored: after.ignored - before.ignored, feed: after.feed };
  };
  const far = await walkPast(false);
  if (far) check(`${name}: a blue event that came up far off and was never near costs nothing when it goes`, far.ignored === 1 && far.after === far.before, far);
  const nearR = await walkPast(true);
  if (nearR) check(`${name}: a blue event walked past within 40 m costs 1 Dharma and is noted`, nearR.ignored === 1 && nearR.after === nearR.before - 1, nearR);
}

// ------------------------------------------------------------------ one ending: ch10, ch17 and ch18 played, the sequence
async function oneEnding(S, name, run, first, opts = {}) {
  const P = await S.open('title=0&events=0');
  const { E, page } = P;
  const found0 = await E(() => window.__preview.ui.endingsFound().length);
  await E((r) => window.__preview.game.campaign().jumpToMission('ch10_the_road_to_exile', { dharma: r.dharma }), run);
  const cp = await P.cam();
  check(`${name}/${run.ending}: checkpoint chapter 10 (Dharma ${run.dharma})`, cp.chapter === 10 && cp.next === 'ch10_the_road_to_exile', { chapter: cp.chapter, next: cp.next });
  const onPause = first ? async () => {
    await sleep(1500);
    const big = await E(() => ({ big: document.querySelector('#game-ui .g-choices')?.classList.contains('big'), title: document.querySelector('.g-bigtitle')?.textContent, n: document.querySelectorAll('.g-choices .g-choice').length }));
    check(`${name}: the great choice of chapter 10 is staged (letterbox, close camera, "remembered")`, big.big && /remembered|याद/.test(big.title || '') && big.n === 2, big);
    await P.shot('09_big_choice', 'the great choice of chapter 10: follow the Pandavas, or serve the Kuru court');
  } : null;
  const a10 = await P.play({ count: 1, plan: run.plan, pauseAt: first ? 'c_choice' : null }, `${run.ending}: ch10`, onPause);
  let st = await P.cam();
  check(`${name}/${run.ending}: ch10_the_road_to_exile passed, side ${run.side}`, a10.status === 'reached' && st.side === run.side, { status: a10.status, why: a10.why, side: st.side });
  check(`${name}/${run.ending}: the side choice is kept for "Your path"`, st.choices.some((c) => c.mission === 'ch10_the_road_to_exile' && c.big), st.choices);
  if (first) {
    await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__preview.ui.mode() === 'pause');
    await P.tap('[data-ui="path"]');
    await page.waitForFunction(() => window.__preview.ui.screen() === 'path');
    const pth = await E(() => ({ side: document.querySelectorAll('.pth-row b')[1]?.textContent, items: document.querySelectorAll('.pth-list li').length, road: document.querySelector('.pth-road p')?.textContent, band: document.querySelector('.pth-band b')?.textContent }));
    check(`${name}: "Your path" lists the choices, the side served, the band and the road ahead`, pth.items >= 1 && /sons of Pandu|Kuru court/.test(pth.side || '') && !!pth.road && !!pth.band, pth);
    await P.shot('10_your_path', '"Your path": the Dharma band, the side served, the choices made, the road ahead');
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__preview.ui.mode() === 'play');
  }
  await E((r) => window.__preview.game.campaign().jumpToMission('ch17_deed_night_raid', { side: r.side }), run);
  const a17 = await P.play({ count: 1, plan: run.plan }, `${run.ending}: ch17`);
  st = await P.cam();
  check(`${name}/${run.ending}: ch17_deed_night_raid passed, the night's choice made`, a17.status === 'reached' && !!st.night, { status: a17.status, why: a17.why, night: st.night, dharma: st.dharma, choices: a17.choices.slice(-4) });
  await E((r) => window.__preview.game.campaign().jumpToMission('ch18_the_caravan_from_dwaraka', { side: r.side }), run);
  const before = await P.cam();
  const a18 = await P.play({ count: 3, plan: run.plan }, `${run.ending}: ch18`);
  st = await P.cam();
  const want = expected(before);
  check(`${name}/${run.ending}: the last mission picks the ending its rules give (side ${before.side}, night ${before.night}, Dharma ${before.dharma})`, st.ending === want, { got: st.ending, want, status: a18.status });
  check(`${name}/${run.ending}: the planned choices lead to the ${run.ending} ending`, st.ending === run.ending, { got: st.ending });
  await page.waitForFunction(() => !!window.__preview.ui.ending(), null, { timeout: 120000 }).catch(() => {});
  await E(() => window.__preview.ui.holdEnding(true));
  await page.waitForFunction(() => window.__preview.ui.mode() === 'ending', null, { timeout: 60000 }).catch(() => {});
  const en = await E(() => ({ e: window.__preview.ui.ending(), card: document.querySelector('.en-card')?.dataset.ending, title: document.querySelector('.en-card h1')?.textContent }));
  check(`${name}/${run.ending}: its ending sequence plays (first card of "${en.title}")`, en.e && en.e.id === st.ending && en.card === st.ending && en.e.step === 0, en);
  await sleep(1200); await P.shot(`11_ending_${st.ending}`, `ending "${en.title}": the first card`);
  for (let k = 0; k < 8; k++) { const e = await E(() => window.__preview.ui.ending()); if (!e || e.credits) break; await E(() => window.__preview.ui.endingNext()); await sleep(300); }
  const cr = await E(() => ({ e: window.__preview.ui.ending(), found: document.querySelector('.en-found')?.dataset.found }));
  check(`${name}/${run.ending}: credits with "Endings found" counting up (${found0} -> ${found0 + 1})`, cr.e && cr.e.credits && Number(cr.found) === found0 + 1 && cr.e.found.includes(run.ending), cr);
  if (opts.creditsShot) await P.shot('12_credits', 'the credits: endings found, the story the player made');
  await E(() => window.__preview.ui.endingDone(true));
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 60000 });
  check(`${name}/${run.ending}: "Keep playing" goes back to free roam`, (await P.mode()) === 'play');
  await page.close();
  return st.ending;
}

const sheet = [];
try {
  const only = process.env.ONLY;
  if (!only || only === 'desktop') {
    const S = await session('desktop', { viewport: { width: 1280, height: 720 } });
    const P = await firstLaunch(S, 'desktop');
    await teaserAndMap(P, 'desktop');
    await randomEvent(P, 'desktop');
    await P.page.close();
    const got = [];
    for (let i = 0; i < RUNS.length; i++) got.push(await oneEnding(S, 'desktop', RUNS[i], i === 0, { creditsShot: i === RUNS.length - 1 }));
    if (RUNS.length === 4) check('desktop: all four endings reached', new Set(got).size === 4, got);
    // the title and the chapters say how many were found
    const P2 = await S.open('title=1');
    await P2.page.keyboard.press('Space'); await P2.page.waitForFunction(() => window.__preview.ui.mode() === 'menu');
    const nf = await P2.E(() => document.querySelector('[data-ui="endings_found"]')?.textContent || '');
    check(`desktop: the main menu says "Endings found: ${RUNS.length} / 4"`, new RegExp(`${RUNS.length}\\s*/\\s*4`).test(nf), nf);
    await P2.tap('[data-ui="chapters"]');
    const nc = await P2.E(() => ({ found: document.querySelector('[data-ui="chapters_endings"]')?.textContent || '', play18: !!document.querySelector('[data-ui="chapter_18"]') }));
    check('desktop: the chapters screen says it too', new RegExp(`${RUNS.length}\\s*/\\s*4`).test(nc.found), nc);
    await P2.shot('13_chapters_endings', 'chapters: endings found, chapters reached');
    check('desktop: no page errors', S.errors.length === 0, S.errors.slice(0, 6));
    await S.close();
  }
  if (!only || only === 'phone') {
    const S = await session('phone', { viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
    const P = await firstLaunch(S, 'phone');
    await teaserAndMap(P, 'phone');
    await randomEvent(P, 'phone');
    await P.page.close();
    await oneEnding(S, 'phone', RUNS.find((r) => r.ending === 'dharma') || RUNS[0], true);
    check('phone: no page errors', S.errors.length === 0, S.errors.slice(0, 6));
    await S.close();
  }
} catch (e) {
  failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e);
} finally {
  report.passed = !failed; report.seconds = Math.round((Date.now() - T0) / 1000);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  // the contact sheet: every picture with its note, desktop and phone
  try {
    const W = 640, cols = 3; const cells = [];
    for (const s of report.shots) {
      const img = sharp(path.join(HERE, s.file)); const m = await img.metadata();
      const h = Math.round((W * m.height) / m.width);
      const pic = await img.resize(W, h).toBuffer();
      const label = Buffer.from(`<svg width="${W}" height="34"><rect width="100%" height="100%" fill="#16100a"/><text x="10" y="22" font-family="sans-serif" font-size="15" fill="#f3d08a">${(s.name + ' · ' + s.note).replace(/[&<>]/g, '').slice(0, 92)}</text></svg>`);
      cells.push({ pic, h, label });
    }
    const rows = []; for (let i = 0; i < cells.length; i += cols) rows.push(cells.slice(i, i + cols));
    const rowH = rows.map((r) => Math.max(...r.map((c) => c.h)) + 34 + 8);
    const H = rowH.reduce((a, b) => a + b, 0) + 8;
    const comp = []; let y = 8;
    rows.forEach((r, ri) => { r.forEach((c, ci) => { const x = 8 + ci * (W + 8); comp.push({ input: c.label, left: x, top: y }, { input: c.pic, left: x, top: y + 34 }); }); y += rowH[ri]; });
    if (cells.length) {
      await sharp({ create: { width: 8 + cols * (W + 8), height: H, channels: 3, background: '#0b0805' } }).composite(comp).jpeg({ quality: 78 }).toFile(SHEET);
      console.log('sheet:', SHEET);
    }
  } catch (e) { console.error('sheet', e); }
  await browser.close(); server.close();
}
console.log(`${failed ? 'CAMPAIGN: FAILED' : 'CAMPAIGN: ALL PASSED'} (${report.seconds} s)`);
process.exit(failed ? 1 : 0);
