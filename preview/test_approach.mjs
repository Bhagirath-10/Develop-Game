// The plan card before big missions (doc 18 MS9; src/game/approach.js), in headless Chromium:
//   desktop  1. The Hill Fort (ch08_the_western_march): its prep (Salt for the Hill Lord) is on the map, the story
//               mission stays "Next"; the card waits for Nakula's council, then shows three ways, each with one line,
//               its Dharma lean and its prep; "Talk them down" is locked until the prep is done ("Do first"), a key on it
//               does nothing, "Prep first" leaves the mission;
//            2. the prep passed: the way is open ("Prep done"); arrows + Enter take it: the elder waits at the foot of
//               the hill (parley_ride), +4 Dharma, its own fail ("You struck a hill man") and Retry keeps the choice;
//            3. "Storm the gate" (a click): dawn, Nakula's riders at the front gate, −3 Dharma; at the gate the hill men
//               fight and leaving the charge warns ("Back to the gate!"); "By night" (key 1): the night climb, +2;
//            4. The Gandharva Grove (Pandava side): three open ways, no prep; "Call Chitrasena" goes alone (p_word);
//            5. Warn the Naga Village: two ways, the river locked by its prep (Dugouts); the forest paths as before.
//   phone    (touch, 640x360 and 800x360): the card in view, the ways side by side, nothing overlaps or is cut, no key
//            letters, the touch buttons hidden under it; a tap on a locked way does nothing, a tap on Prep first leaves;
//            a tap takes a way; in Hindi the card reads "अपना रास्ता चुनो".
// Pictures: preview/out/approach/*.png.  Exits with 1 on a failed check or a page error.
//   cd preview && npm run build && node test_approach.mjs          (APPROACH_PARTS=desktop,phone)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('APPROACH_PARTS', ['desktop', 'phone']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'approach');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.APPROACH_PARTS || 'desktop,phone').split(',');
const SLOW = process.env.CI ? 3 : 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
let failed = false; let passes = 0;
const check = (name, ok, detail) => { if (ok) passes++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`); return !!ok; };
const step = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);
const HILL = 'ch08_the_western_march', SALT = 'ch08_prep_salt_for_the_hill_lord';
const GROVE = 'ch11_the_gandharva_grove', NAGA = 'ch06_warn_the_naga_village', DUGOUTS = 'ch06_prep_dugouts_for_the_nagas';
const inView = (b, W, H) => b && b.x >= -0.5 && b.y >= -0.5 && b.x + b.w <= W + 0.5 && b.y + b.h <= H + 0.5 && b.w > 0;
const overlap = (a, b) => a && b && a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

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
  check(`${name}: page loaded, the plan card is there`, le.length === 0 && !!(await E(() => window.__preview.game.plan())), le);
  await E(() => window.__preview.ui.skipToPlay());
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 * SLOW }); };
  const shot = async (file) => { await frames(2); await sleep(500); await page.screenshot({ path: path.join(OUT, `${name}_${file}.png`) }); step('picture ' + name + '_' + file); };
  const waitFor = async (what, fn, ms = 90000) => {
    const end = Date.now() + ms * SLOW;
    for (;;) { let v = null; try { v = await fn(); } catch { v = null; } if (v) return v; if (Date.now() > end) { check(what, false, 'timed out'); return null; } await frames(1); }
  };
  const plan = (f, ...a) => E(([fn, args]) => window.__preview.game.plan()[fn](...args), [f, a]);
  // the mission state the checks read
  const M = () => E(() => {
    const g = window.__preview.game._game, r = g.runner, c = r.ctx;
    const npcs = [...g.npcs.values()].filter((n) => !n.gone).map((n) => ({ id: n.localId || n.id, npc: n.npcId || null, task: n.task || null }));
    return { state: r.state, stage: c ? c.stageId : null, approach: g.flags.get('approach') ?? null, dharma: g.progress.dharma, hour: Math.round(g.hour * 10) / 10,
      talk: r.dialogue.current, card: g.sys.plan.open, board: g.sys.board ? g.sys.board.kind : null, warn: document.querySelector('.g-warning')?.textContent || '',
      failId: r.lastResult ? r.lastResult.failId : null, npcs };
  });
  // a story mission from its start, its chain before counted as done (as test_endcards.mjs)
  const start = (id, opts = {}) => E(async (a) => {
    const P = window.__preview, g = P.game._game, cam = g.campaign;
    if (g.runner.busy) g.runner.quit();
    g.hud.failScreen(null); g.failInfo = null; g.passResult = null; g.passShown = false;
    cam.jumpToMission(a.id, a.opts);
    const def = await cam.load(a.id); if (!def) return { err: 'no mission file' };
    // its preps: passed only when the step says so (a jump to a later chapter counts every earlier one as done)
    for (const ap of def.approaches || []) for (const p of ap.prep_missions || []) { g.runner.log.passed.delete(p); g.flags.delete(p + '.done'); }
    g.runner.log.passed.delete(a.id); g.flags.delete(a.id + '.done');          // (nor is this one passed: chapter 8 before had passed the Naga village of chapter 6, and its prep was off the map)
    for (const p of a.passed || []) { g.runner.log.markPassed(p, { test: true }); g.flags.set(p + '.done', true); }
    cam.register(def); g.triggers.missions[a.id] = def; g.def = def;
    P.ui.skipToPlay();
    const ok = g.triggers.accept(a.id);
    return { ok, stage: g.runner.ctx && g.runner.ctx.stageId, talk: g.runner.dialogue.current };
  }, { id, opts, passed: opts.passed || [] });
  // skip the briefing (talks and cutscenes) until the card is up
  // the card is measured once its 0.4 s entrance (a scale from 0.98) has ended: a slow runner measured it mid-way (39.2 px)
  const toCard = async (what) => {
    const r = await waitFor(what, () => E(() => { const g = window.__preview.game._game; if (g.runner.dialogue.current && !g.choice) g.bus.emit('SkipConversation', {}); return g.sys.plan.open; }), 120000);
    await waitFor(`${what}: settled`, () => E(() => { const c = document.querySelector('.pc'); return !!c && c.getAnimations({ subtree: true }).every((a) => a.playState !== 'running'); }), 30000);
    return r;
  };
  const quit = () => E(() => { const g = window.__preview.game._game; if (g.runner.busy) { g.runner.dialogue.stopAll(); g.runner.quit(); } g.hud.failScreen(null); g.failInfo = null; g.endCine(true); });
  // the card's layout: in view, the ways apart, nothing cut, key letters only off touch
  const layout = (tag, d, W, H, touch) => {
    const rects = d.ways.map((w) => w.rect);
    const apart = rects.every((a, i) => rects.every((b, j) => i === j || !overlap(a, b)));
    check(`${tag}: the card and every way in view, the ways side by side and apart, no text cut`, inView(d.box, W, H) && rects.every((r) => inView(r, W, H)) && apart &&
      d.ways.every((w) => !w.clipped) && rects.every((r) => Math.abs(r.y - rects[0].y) < 4), { box: d.box, rects, clipped: d.ways.map((w) => w.clipped) });
    check(`${tag}: ${touch ? 'no key letters on touch' : 'the keys 1-3 shown'}`, d.ways.every((w) => w.kbd === !touch));
  };
  return { ctx, page, E, frames, shot, waitFor, plan, M, start, toCard, quit, layout, errors, close: () => ctx.close() };
}

// ------------------------------------------------------------------ desktop
async function partDesktop() {
  const W = 1280, H = 720;
  const P = await open('desktop', { viewport: { width: W, height: H } });
  const { E, page, M, plan, waitFor } = P;

  step('1. the Hill Fort: the prep on the map, the card after the council');
  await E((id) => window.__preview.game.campaign().jumpToMission(id), HILL);
  const cs = await waitFor('the prep giver comes on the map', async () => { const s = await E(() => window.__preview.game.campaign().state()); return s.shown.includes(SALT) && s.blips.some((b) => b.mission === SALT) ? s : null; }, 60000);
  check('the prep is on the map (a P in his hero\'s colour), the Hill Fort stays Next', cs && cs.next === HILL && cs.shown.includes(HILL) && cs.blips.some((b) => b.mission === SALT && b.kind === 'giver' && /^#/.test(b.color || '')), cs && { next: cs.next, salt: cs.blips.filter((b) => b.mission === SALT) });
  let s0 = await P.start(HILL), early = false;          // (the stage opens in the dark: the scene begins a moment later, and no card before it)
  let m = (await waitFor('the council begins', async () => { const x = await M(); if (x.card) early = true; return x.talk === 'c_ways' ? x : null; }, 30000)) || (await M());
  check('the mission starts with Nakula\'s council; no card over it', s0.ok && m.stage === 'the_plan' && m.talk === 'c_ways' && !m.card && !early && m.board === 'approaches', { s0, m: { ...m, npcs: undefined } });
  await P.toCard('the card after the council');
  let d = await plan('dom');
  check('three ways: By night, Storm the gate, Talk them down', d && d.ways.map((w) => w.title).join('|') === 'By night|Storm the gate|Talk them down' && d.title === 'The Hill Fort' && /Choose your way/i.test(d.head), d && d.ways.map((w) => w.title));
  check('each way: one short line of what it changes (at most 10 words)', d.ways.every((w) => w.change.length > 0 && w.change.split(/\s+/).length <= 10), d.ways.map((w) => w.change));
  check('each way: its Dharma lean (+2, −3, +4)', d.ways.map((w) => w.dharma).join('|') === 'Dharma +2|Dharma −3|Dharma +4', d.ways.map((w) => w.dharma));
  check('Talk them down is locked by its prep: "Do first: Salt for the Hill Lord"', !d.ways[2].ok && d.ways[2].prep === 'Locked' && d.ways[0].ok && d.ways[1].ok && d.prepBtn && /Do first:\s*Salt for the Hill Lord/.test(d.foot || ''), { prep: d.ways[2].prep, foot: d.foot });
  P.layout('desktop', d, W, H, false);
  await P.shot('01_hillfort_card_locked');
  await page.keyboard.press('Digit3'); await P.frames(2);
  m = await M();
  check('key 3 on the locked way: nothing taken, the card stays', m.card && m.approach === null && m.stage === 'the_plan', { card: m.card, approach: m.approach });
  await page.click('[data-ui="plan_prep"]'); await P.frames(2);
  m = await M();
  check('Prep first leaves the mission (free roam again)', m.state === 'idle' && !m.card && m.failId === 'quit', { state: m.state, failId: m.failId });

  step('2. the prep passed: Talk them down');
  s0 = await P.start(HILL, { passed: [SALT] });
  await P.toCard('the card again');
  d = await plan('dom');
  check('the prep done: the way is open ("Prep done"), no Do first line', d.ways[2].ok && /Prep done/.test(d.ways[2].prep) && !d.prepBtn, { prep: d.ways[2].prep, foot: d.foot });
  await P.shot('02_hillfort_card_open');
  let before = (await M()).dharma;
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  check('arrows move the focus', (await plan('focus')) === 2);
  await page.keyboard.press('Enter');
  await waitFor('the talk way begins', async () => (await M()).stage === 'parley_ride', 30000);
  await waitFor('the elder is at the foot of the hill (it gets dark first)', async () => (await M()).npcs.some((n) => n.id === 'elder_hill'), 30000).catch(() => {});
  m = await M();
  check('Talk them down: its own stage (ride to the elder), the choice kept, +4 Dharma', m.stage === 'parley_ride' && m.approach === 'talk_terms' && m.dharma - before === 4 && !m.card, { stage: m.stage, approach: m.approach, d: m.dharma - before });
  check('the elder waits at the foot of the hill; the gate watch stands, no fight', m.npcs.some((n) => n.id === 'elder_hill') && m.npcs.some((n) => n.id === 'gate_watch') && !m.npcs.some((n) => n.task === 'fight_player'), m.npcs.map((n) => n.id + ':' + n.task));
  const failId = await E(() => window.__preview.game.card.failNow());
  await page.waitForSelector('.g-screen.on.sf [data-action="retry"]');
  const F = await E(() => window.__preview.game.card.fail());
  check('its own fail rule: striking a hill man ends the talks', failId === 'broke_truce' && /struck a hill man/.test(F.why) && /weapon down/.test(F.tip), { failId, why: F.why, tip: F.tip });
  await P.shot('03_hillfort_talk_fail');
  await page.click('.g-screen.on.sf [data-action="retry"]');
  await waitFor('retry', async () => { const x = await M(); return x.state === 'stage' && x.stage === 'parley_ride'; }, 30000);
  m = await M();
  check('Retry keeps the way and its Dharma', m.approach === 'talk_terms' && m.dharma - before === 4, { approach: m.approach, d: m.dharma - before });

  step('3. Storm the gate, By night');
  await P.quit();
  await P.start(HILL, { passed: [SALT] });
  await P.toCard('the card (storm)');
  before = (await M()).dharma;
  await page.click('.pc-way[data-way="storm_gate"]');
  await waitFor('the storm begins', async () => (await M()).stage === 'storm_ride', 30000);
  // (the stage has its name a moment before its own actions are done: the hour and the riders come with them)
  await waitFor('dawn, and the riders are there', async () => { const x = await M(); return x.hour < 6 && x.npcs.some((n) => n.id === 'nakula_riders'); }, 30000);
  m = await M();
  check('Storm the gate: dawn, Nakula\'s riders, −3 Dharma; no warning on the ride there', m.approach === 'storm_gate' && m.hour >= 4.9 && m.hour < 6 && m.npcs.some((n) => n.id === 'nakula_riders') && m.dharma - before === -3 && !/Back to the gate/.test(m.warn),
    { hour: m.hour, d: m.dharma - before, warn: m.warn, ids: m.npcs.map((n) => n.id) });
  await E(() => window.__preview.game.card.enterStage('storm_gate'));
  await waitFor('at the gate the hill men fight', async () => { const x = await M(); return x.stage === 'storm_gate' && x.npcs.some((n) => n.id === 'gate_men' && n.task === 'fight_player'); }, 30000);
  const warned = await waitFor('far from the gate the charge warns', async () => /Back to the gate/.test((await M()).warn), 30000);
  check('Storm the gate: a fight at the gate, and its own fail (leaving the charge warns)', !!warned);
  await P.shot('04_hillfort_storm');
  await P.quit();
  await P.start(HILL);
  await P.toCard('the card (night)');
  before = (await M()).dharma;
  await page.keyboard.press('Digit1');
  await waitFor('the night climb begins', async () => { const x = await M(); return x.stage === 'the_hill_fort' && x.hour > 20; }, 30000);          // (the screen darkens first, then the hour is set)
  m = await M();
  check('By night: the night climb as before (22:00), +2 Dharma', m.approach === 'night_climb' && m.hour >= 21.9 && m.hour < 23 && m.dharma - before === 2, { hour: m.hour, d: m.dharma - before });
  await P.quit();

  step('4. the Gandharva Grove: three open ways');
  await P.start(GROVE, { side: 'pandava' });
  await P.toCard('the grove card');
  d = await plan('dom');
  check('the Grove: three ways, all open, no prep; leans even, +2, +3', d.ways.length === 3 && d.ways.every((w) => w.ok && !w.prep) && d.ways.map((w) => w.dharma).join('|') === 'Dharma even|Dharma +2|Dharma +3' && !d.prepBtn,
    d.ways.map((w) => [w.title, w.dharma, w.prep]));
  P.layout('desktop grove', d, W, H, false);
  await P.shot('05_grove_card');
  await page.keyboard.press('Digit3');
  await waitFor('the word way begins', async () => (await M()).stage === 'p_word', 30000);
  m = await M();
  check('Call Chitrasena: alone to the grove, the hill men stand (no fight), the captain to ask', m.approach === 'his_teacher' && m.npcs.some((n) => n.id === 'captain') && !m.npcs.some((n) => n.task === 'fight_player'), m.npcs.map((n) => n.id + ':' + n.task));
  await P.quit();

  step('5. the Naga village: the river locked by its prep');
  await P.start(NAGA);
  await P.toCard('the Naga card');
  d = await plan('dom');
  check('the Naga village: two ways, the river locked ("Do first: Dugouts")', d.ways.length === 2 && d.ways[0].ok && !d.ways[1].ok && d.ways[1].prep === 'Locked' && /Do first:\s*Dugouts/.test(d.foot || ''), { ways: d.ways.map((w) => [w.title, w.ok, w.prep]), foot: d.foot });
  await page.keyboard.press('Digit1');
  await waitFor('the forest paths', async () => (await M()).stage === 'overlook', 30000);
  check('The forest paths: as before (the overlook)', (await M()).approach === 'forest_paths');
  await P.quit();
  await P.start(NAGA, { passed: [DUGOUTS] });
  await P.toCard('the Naga card, the dugouts ready');
  await page.keyboard.press('Digit2');
  await waitFor('the river way', async () => (await M()).stage === 'river_put_in', 30000);
  m = await M();
  check('Down the river: its own stages (the dugouts at the reed ford), +1 Dharma lean', m.approach === 'down_river' && m.stage === 'river_put_in');
  await P.quit();
  check('desktop: no page errors', P.errors.length === 0, P.errors.slice(0, 6));
  await P.close();
}

// ------------------------------------------------------------------ phone
async function partPhone() {
  const P = await open('phone', { viewport: { width: 640, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
  const { E, page, M, plan, waitFor } = P;
  for (const [W, H] of [[640, 360], [800, 360]]) {
    const tag = `phone ${W}x${H}`;
    await page.setViewportSize({ width: W, height: H }); await P.frames(3);
    step(`${tag}: the Hill Fort card`);
    await P.start(HILL);
    await P.toCard(`${tag}: the card`);
    let d = await plan('dom');
    P.layout(tag, d, W, H, true);
    const hc = await E(() => [...document.querySelectorAll('#hero-ui [data-hc]')].filter((x) => x.offsetParent && getComputedStyle(x).visibility !== 'hidden').length);
    check(`${tag}: the touch buttons are hidden under the card; Prep first is a big enough button`, hc === 0 && d.prepBtn, { hc });
    const pb = await E(() => document.querySelector('[data-ui="plan_prep"]').getBoundingClientRect().toJSON());
    check(`${tag}: Prep first in view, at least 40 px tall, clear of the ways`, inView({ x: pb.x, y: pb.y, w: pb.width, h: pb.height }, W, H) && pb.height >= 39.5 && d.ways.every((w) => !overlap(w.rect, { x: pb.x, y: pb.y, w: pb.width, h: pb.height })), pb);
    await P.shot(`01_card_${W}x${H}`);
    await page.tap('.pc-way[data-way="talk_terms"]'); await P.frames(2);
    let m = await M();
    check(`${tag}: a tap on the locked way takes nothing`, m.card && m.approach === null);
    if (W === 640) {
      await page.tap('[data-ui="plan_prep"]'); await P.frames(2);
      m = await M();
      check(`${tag}: a tap on Prep first leaves the mission`, m.state === 'idle' && !m.card);
    } else {
      await page.tap('.pc-way[data-way="storm_gate"]');
      await waitFor(`${tag}: the storm`, async () => (await M()).stage === 'storm_ride', 30000);
      check(`${tag}: a tap takes a way`, (await M()).approach === 'storm_gate');
      await P.quit();
    }
  }
  step('phone: Hindi');
  await page.setViewportSize({ width: 640, height: 360 }); await P.frames(3);
  await E(() => window.__preview.ui.profiles.setSetting('language', 'hi'));
  await waitFor('Hindi on', () => E(() => window.__preview.game._game.hud.lang === 'hi'), 30000);
  await P.start(NAGA);
  await P.toCard('phone: the Naga card in Hindi');
  const d = await plan('dom');
  check('phone Hindi: "अपना रास्ता चुनो", the ways and the lean in Hindi', d.head === 'अपना रास्ता चुनो' && d.ways[0].title === 'वन की पगडंडियाँ' && /^धर्म/.test(d.ways[0].dharma) && d.ways[1].prep === 'बंद' && /पहले करो/.test(d.foot || ''), d.ways.map((w) => [w.title, w.dharma, w.prep]));
  P.layout('phone Hindi 640x360', d, 640, 360, true);
  await P.shot('02_card_hindi_640x360');
  await page.tap('.pc-way[data-way="forest_paths"]');
  await waitFor('phone Hindi: the forest paths', async () => (await M()).stage === 'overlook', 30000);
  await P.quit();
  check('phone: no page errors', P.errors.length === 0, P.errors.slice(0, 6));
  await P.close();
}

try {
  if (PARTS.includes('desktop')) await partDesktop();
  if (PARTS.includes('phone')) await partPhone();
} catch (e) {
  failed = true; console.error('TEST CRASHED', e);
} finally {
  await browser.close(); server.close();
  console.log(failed ? `test_approach: FAILED (${passes} passed)` : `test_approach: all ${passes} checks passed`);
  process.exit(failed ? 1 : 0);
}
