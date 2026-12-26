// The cards at the edges of the story (doc 18 OB2, OB6, CE5; src/game/endcards.js, src/ui/eve.js), in headless Chromium:
//   desktop  1. OB2: before the first mission no card; after it (flag ch01.horse_lent) riding out of Hastinapura's west
//               gate brings the title card once: RATHAYUGA and रथयुग, the subtitle in both scripts, a cut to dawn, the
//               music's swell; Enter skips it; riding out again brings no second card;
//            2. OB6: the first choice with Dharma at stake (ch01_ekalavya, stay or go) shows the Dharma wheel with "Your
//               deeds will decide how this story ends."; its needle moves with the answer; the wheel then goes and
//               does not come at the next choice;
//            3. CE5: an ending played (the last mission's flags), its credits: "Endings found n / 4" and "The eve of the
//               last day" (a copy of the chapter 17 save); Keep playing: the post-war world (a duller grade, half the
//               townsfolk indoors, "After the war" with the endings found, a mourning line near him); the Load list
//               shows the eve first; loading it brings back the world before the end (no post-war mood).
//   phone    (touch, 640x360 and 800x360): the title card with its Skip button in view and tapped; the wheel above the
//            answers without overlap; the credits' buttons in view; no key letters on touch.
// Pictures: preview/out/endcards/*.png.  Exits with 1 on a failed check or a page error.
//   cd preview && npm run build && node test_endcards.mjs          (ENDCARDS_PARTS=desktop,phone)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('ENDCARDS_PARTS', ['desktop', 'phone']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'endcards');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.ENDCARDS_PARTS || 'desktop,phone').split(',');
const SLOW = process.env.CI ? 3 : 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
let failed = false; let passes = 0;
const check = (name, ok, detail) => { if (ok) passes++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`); return !!ok; };
const step = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);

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
  check(`${name}: page loaded, the edge cards are there`, le.length === 0 && !!(await E(() => window.__preview.game.endcards())), le);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 * SLOW }); };
  const shot = async (file, still = false) => { if (!still) await frames(2); await page.screenshot({ path: path.join(OUT, `${name}_${file}.png`) }); step('picture ' + name + '_' + file); };
  const waitFor = async (what, fn, ms = 90000) => {
    const end = Date.now() + ms * SLOW;
    for (;;) { let v = null; try { v = await fn(); } catch { v = null; } if (v) return v; if (Date.now() > end) { check(what, false, 'timed out'); return null; } await frames(1); }
  };
  const S = () => E(() => window.__preview.game.endcards().state());
  await E(() => { window.__preview.ui.skipToPlay(); const x = window.__preview.game.echoes(); if (x) x.autoCry(false); });
  const cardS = await E(() => window.__preview.game.endcards().holdCards(true));       // (a frame can take a second here)
  check(`${name}: the title card is short (at most 7 s)`, cardS > 3 && cardS <= 7, cardS);
  // on a horse inside the west gate of Hastinapura, facing out (west)
  const mountAt = (km) => E(async (k) => {
    const P = window.__preview, h = P.hero._h, m = h.mount;
    if (m.riding) m.dismount(true);
    P.teleportKm(k.x, k.y);
    if (!m.horse) await m.spawnHorse();
    m.horse.pos.copy(h.state.pos); m.horse.yaw = -Math.PI / 2; m.horse.state = 'waiting'; m.horse.speed = 0;
    m.mount(); h.state.yaw = h.state.camYaw = -Math.PI / 2;
    return m.riding;
  }, km);
  // ride out west in steps of a few metres (a frame or two each: the watch looks every 0.2 s of game time)
  const stepOut = async (metres, by = 5) => {
    for (let d = 0; d < metres; d += by) {
      await E((b) => { const h = window.__preview.hero._h, x = h.mount.horse; x.pos.x -= b; h.state.pos.copy(x.pos); }, by);
      await frames(2);
      if ((await S()).gate.card) return true;
    }
    return (await S()).gate.card;
  };
  // the stage of a mission (as test_endings.mjs): its chain before counted as done
  const startAt = (id, stage, opts = {}) => E(async (a) => {
    const P = window.__preview, g = P.game._game, cam = g.campaign;
    if (g.runner.busy) g.runner.quit();
    g.hud.failScreen(null); g.passResult = null; g.passShown = false;
    cam.jumpToMission(a.id, a.opts);
    const def = await cam.load(a.id); if (!def) return { err: 'no mission file' };
    cam.register(def); g.triggers.missions[a.id] = def; g.def = def;
    P.ui.skipToPlay();
    const ok = g.triggers.accept(a.id);
    g.endCine(true); g.runner.dialogue.stopAll(); g.runner.enterStage(a.stage);
    return { ok, stage: g.runner.ctx && g.runner.ctx.stageId };
  }, { id, stage, opts });
  const toChoice = (what) => waitFor(what, () => E(() => { const g = window.__preview.game._game; if (g.runner.dialogue.current && !g.choice) g.runner.dialogue.nextLine(); return !!g.choice; }), 90000);
  // an ending played: the last mission's flags, the ending taken (Endings found), the sequence held for pictures
  const playEnding = (id) => E(async (eid) => {
    const P = window.__preview, g = P.game._game;
    if (g.runner.busy) g.runner.quit();
    g.flags.set('ending', eid); g.flags.set('game.complete', true);
    const end = g.campaign.takeEnding(); if (!end) return null;
    P.ui.holdEnding(true); g.passShown = true; g.endingRunning = true;
    await P.ui.playEnding(eid);
    return end;
  }, id);
  const toCredits = async () => { for (let k = 0; k < 14; k++) { const e = await E(() => window.__preview.ui.ending()); if (!e || e.credits) return e; await E(() => window.__preview.ui.endingNext()); await sleep(120); } return E(() => window.__preview.ui.ending()); };
  return { ctx, page, E, frames, shot, waitFor, S, mountAt, stepOut, startAt, toChoice, playEnding, toCredits, errors, close: () => ctx.close() };
}

const INSIDE = { x: 8.556, y: 9.3672 };          // 43 m inside the west gate's arch (8.5112, 9.3672), on its street

// ------------------------------------------------------------------ desktop
async function partDesktop() {
  const P = await open('desktop', { viewport: { width: 1280, height: 720 } });
  const { E, page, S, frames, shot, waitFor } = P;
  // ---- 1. OB2: the title card at the gate
  step('OB2: before the first mission');
  await P.mountAt(INSIDE);
  const city = await E(() => window.__preview.game.endcards().city());
  await P.stepOut(80, 8);
  let s = await S();
  check('OB2: before the first mission no card at the gate', !s.gate.card && !s.flags.title2 && s.gate.shown === 0, s.gate);
  step('OB2: after the first mission (the mare lent), riding out of the west gate');
  await E(() => { const g = window.__preview.game._game; g.flags.set('ch01.horse_lent', true); g.setHour(15); });
  check('OB2: the hero is on a horse inside the walls', await P.mountAt(INSIDE) && (await S()).gate.d_km < city.in, { d: (await S()).gate.d_km, city });
  // a real ride first: canter west through the gate (W held); then steps if the street stops him
  await E(() => { const m = window.__preview.hero._h.mount; m.gait = 3; });
  await page.keyboard.down('KeyW');
  const t0 = Date.now(); let rode = false;
  while (Date.now() - t0 < 45000 * SLOW) { s = await S(); if (s.gate.card || s.gate.d_km > city.out + 0.02) { rode = s.gate.card; break; } await frames(1); }
  await page.keyboard.up('KeyW');
  const how = rode ? 'ridden with W' : 'in steps';
  if (!rode) { await P.mountAt(INSIDE); await frames(3); rode = await P.stepOut(90, 5); }
  s = await S();
  const card = await E(() => { const el = document.getElementById('title2'); return el ? { text: el.textContent, h1: el.querySelector('h1')?.textContent, dev: el.querySelector('b')?.textContent, subs: [...el.querySelectorAll('em')].map((x) => x.textContent), skip: el.querySelector('button')?.textContent } : null; });
  check(`OB2: riding out of the gate brings the title card (${how})`, s.gate.card && s.gate.shown === 1 && s.flags.title2 && !!card, { gate: s.gate, log: s.log });
  check('OB2: the name and subtitle in Latin and Devanagari', card && card.h1 === 'RATHAYUGA' && card.dev === 'रथयुग' && card.subs.includes('Rise of a Maharathi') && card.subs.includes('एक महारथी का उदय'), card);
  await sleep(500);
  s = await S();
  check('OB2: sunrise (the clock cut to dawn)', s.hour >= 5.9 && s.hour < 8.5, { hour: s.hour });
  const mus = await E(() => (window.__preview.audio ? window.__preview.audio.state().music : null));
  check('OB2: the music swells (or the sound has not started in this browser)', !!(s.music && s.music.swell >= 1) || !mus || !mus.stings, { stings: s.music, music: mus && mus.stings });
  await sleep(700); await shot('01_title_card');
  await page.keyboard.press('Enter'); await frames(2);
  s = await S();
  check('OB2: Enter skips the card (and opens no menu)', !s.gate.card && s.gate.skipped === 1 && (await E(() => window.__preview.ui.mode())) === 'play', { gate: s.gate, mode: await E(() => window.__preview.ui.mode()) });
  await P.mountAt(INSIDE); await frames(3); await P.stepOut(80, 8);
  s = await S();
  check('OB2: once a save: riding out again brings no second card', s.gate.shown === 1 && !s.gate.card, s.gate);
  await E(() => { const m = window.__preview.hero._h.mount; if (m.riding) m.dismount(true); });

  // ---- 2. OB6: the Dharma wheel at the first real choice
  step('OB6: the first choice with Dharma at stake');
  const st = await P.startAt('ch01_ekalavya', 'after_choice');
  check('OB6: ch01_ekalavya at its choice (stay or go)', st.ok && st.stage === 'after_choice', st);
  await P.toChoice('OB6: the choice is offered');
  s = await S();
  const wb = await E(() => { const w = document.getElementById('ob6'); return w ? { text: w.textContent, svg: !!w.querySelector('svg.wh'), box: w.getBoundingClientRect().toJSON() } : null; });
  check('OB6: the Dharma wheel over the answers, "Your deeds will decide how this story ends."', s.wheel.on && wb && wb.svg && /Your deeds will decide how this story ends\./.test(wb.text), { wheel: s.wheel, wb });
  await sleep(600); await shot('02_wheel');
  const a0 = s.wheel.a;
  await E(() => { const g = window.__preview.game._game; g.choose(g.choice.choiceIds.includes('stay') ? 'stay' : g.choice.choiceIds[0]); });
  await frames(3);
  s = await S();
  check('OB6: the needle moves with the answer (+5 Dharma)', s.wheel.lastA && s.wheel.lastA !== a0, { a0, a: s.wheel.lastA, on: s.wheel.on });
  await waitFor('OB6: the wheel goes after a moment', async () => !(await S()).wheel.on, 30000);
  check('OB6: once a save (flag ob6.wheel)', (await S()).flags.wheel);
  await E(() => { const g = window.__preview.game._game; if (g.runner.busy) g.runner.quit(); g.hud.failScreen(null); g.passResult = null; g.passShown = false; });

  // ---- 3. CE5: after the end
  step('CE5: the chapter 17 save, then an ending');
  await E(async () => { const P = window.__preview, g = P.game._game; if (g.runner.busy) g.runner.quit(); g.campaign.jumpToChapter(17, { side: 'pandava', dharma: 30 }); P.ui.skipToPlay(); await P.ui.saveTo('chapter_17'); });
  const end = await P.playEnding('dharma');
  check('CE5: the ending is taken and counted', !!end && end.found.includes('dharma'), end);
  await waitFor('CE5: the ending plays', () => E(() => window.__preview.ui.mode() === 'ending'), 60000);
  // what the ending names is there to be seen, over the words (game/ending_scene.js)
  const seen = await waitFor('CE5: the people of the ending are drawn', () => E(() => { const l = [...window.__preview.game._game.npcs.values()].filter((n) => n.id.startsWith('end_')); return l.length === 5 && l.every((n) => n.rig && n.rig.root.visible) ? l.map((n) => n.id) : null; }), 30000);
  const words = await E(() => document.querySelector('.en-card h1').getBoundingClientRect().top / innerHeight);
  check('CE5: the master and his boys are drawn, the words are in the lowest third or so', !!seen && words > 0.55, { seen, words: +words.toFixed(2) });
  const cr = await P.toCredits();
  const credits = await E(() => ({ found: document.querySelector('.en-found > b')?.textContent, eve: document.querySelector('[data-ui="ending_eve"]')?.textContent || null, keep: !!document.querySelector('[data-ui="ending_keep"]'),
    slot: window.__preview.ui.saves().length >= 0 && !!localStorage.length }));
  const eveSlot = await E(() => Object.keys(localStorage).some((k) => k.endsWith('save.eve')));
  check('CE5: the credits: "Endings found n / 4"', cr && cr.credits && /^\d \/ 4$/.test(credits.found || '') && Number(credits.found[0]) >= 1, credits);
  check('CE5: the credits offer "The eve of the last day" (a copy of the chapter 17 save)', /The eve of the last day/.test(credits.eve || '') && eveSlot, { credits, eveSlot });
  await E(() => { const c = document.querySelector('.en-credits'); if (c) c.scrollTop = 1e6; }); await sleep(500); await shot('03_credits', true);
  const cb = await E(() => [...document.querySelectorAll('.en-btns button')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }));
  check('CE5: scrolled down, the credits\' buttons clear the letterbox bars', cb.length === 3 && cb.every(([t, b]) => t >= 72 && b <= 648), cb);
  step('CE5: keep playing, after the war');
  await page.click('[data-ui="ending_keep"]');
  await waitFor('CE5: back in play', () => E(() => window.__preview.ui.mode() === 'play'), 90000);
  check('CE5: the people of the ending are gone', await E(() => ![...window.__preview.game._game.npcs.keys()].some((i) => String(i).startsWith('end_'))));
  await frames(4);
  s = await S();
  const after = await E(() => document.querySelector('.g-chapter')?.textContent || '');
  check('CE5: the post-war mood: a duller, darker grade', s.after.on && s.after.mood && s.after.mood.sat < 1 && s.after.mood.exposure < 1, s.after);
  check('CE5: "After the war" and the endings found', /After the war/.test(after) && /Endings found 1 \/ 4/.test(after), after);
  check('CE5: fewer people out (half stay in)', s.after.quiet === 0.5, s.after);
  await shot('04_after_war');
  await E(() => window.__preview.hero.goToWalker(0)); await frames(3);
  const said = await E(() => window.__preview.game.endcards().mourn());
  s = await S();
  check('CE5: someone near him speaks of the dead', said && s.after.said >= 1 && !!s.after.last, s.after);
  // (a man with the hero beside him does not go in: the hero steps away from the group)
  await E(() => { const P = window.__preview, st = P.state(); P.teleportKm(st.x_km + 0.04, st.y_km); }); await frames(2);
  await waitFor('CE5: some townsfolk go in', async () => { const x = await S(); return x.after.goingIn > 0 ? x : null; }, 150000);
  await frames(2); await shot('05_mourning');
  // the systems still work: a pause, the Load list with the eve first
  await E(() => window.__preview.ui.skipToPlay());
  await page.keyboard.press('Escape');
  await waitFor('CE5: the pause menu', () => E(() => window.__preview.ui.mode() === 'pause'), 30000);
  await E(() => document.querySelector('.ui-layer [data-ui="load"]')?.click()); await sleep(600);
  const load = await E(() => { const c = document.querySelector('.sv-grid .sv-card'); return c ? { first: c.dataset.ui, text: c.textContent } : null; });
  check('CE5: the Load list shows "The eve of the last day" first', load && load.first === 'slot_eve' && /The eve of the last day/.test(load.text), load);
  await shot('06_load_eve', true);
  step('CE5: the eve of the last day loaded');
  await E(() => document.querySelector('[data-ui="slot_eve"]').click()); await sleep(300);
  await E(() => document.querySelector('[data-ui="modal_yes"]')?.click());
  await waitFor('CE5: the eve loads', () => E(() => window.__preview.ui.mode() === 'play' && !window.__preview.game._game.flags.get('game.complete')), 120000);
  await frames(4);
  s = await S();
  const ch = await E(() => window.__preview.game._game.progress.chapter);
  check('CE5: before the end again: chapter 17, no post-war mood, the townsfolk out again', !s.after.on && !s.after.mood && s.after.quiet === 0 && !s.flags.complete && ch === 17, { after: s.after, ch });
  check('CE5: the endings found stay (1 / 4)', (await E(() => window.__preview.ui.endingsFound())).length === 1);
  check('desktop: no page errors', P.errors.length === 0, P.errors.slice(0, 6));
  await P.close();
}

// ------------------------------------------------------------------ phone (touch)
async function partPhone() {
  const P = await open('phone', { viewport: { width: 640, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
  const { E, page, S, frames, shot, waitFor } = P;
  const inView = (b, W, H) => b && b.x >= 0 && b.y >= 0 && b.x + b.width <= W + 0.5 && b.y + b.height <= H + 0.5 && b.width > 0;
  const overlap = (a, b) => a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  for (const [W, H] of [[640, 360], [800, 360]]) {
    await page.setViewportSize({ width: W, height: H }); await frames(3);
    const tag = `${W}x${H}`;
    step(`phone ${tag}: the title card`);
    await E(() => { const g = window.__preview.game._game; g.flags.delete('title2.shown'); g.flags.set('ch01.horse_lent', true); });
    await P.mountAt(INSIDE); await frames(3);
    const shown = await P.stepOut(90, 5);
    const b = await E(() => { const el = document.getElementById('title2'); if (!el) return null; const r = (q) => el.querySelector(q)?.getBoundingClientRect().toJSON(); return { h1: r('h1'), dev: r('b'), skip: r('button'), skipText: el.querySelector('button')?.textContent, kbd: !!el.querySelector('kbd'),
      btns: [...document.querySelectorAll('#hero-ui [data-hc]')].filter((x) => x.offsetParent && getComputedStyle(x).visibility !== 'hidden').map((x) => ({ hc: x.dataset.hc, ...x.getBoundingClientRect().toJSON() })).filter((q) => q.width > 0) }; });
    check(`phone ${tag}: the title card at the gate, its name and Skip in view, no key letters`, shown && b && inView(b.h1, W, H) && inView(b.dev, W, H) && inView(b.skip, W, H) && b.skip.height >= 28 && !overlap(b.skip, b.h1) && b.skipText === 'Skip' && !b.kbd, b);
    const hit = b ? b.btns.filter((q) => overlap(q, b.skip)).map((q) => q.hc) : ['no card'];
    check(`phone ${tag}: Skip is clear of the touch buttons`, hit.length === 0, hit);
    await sleep(900); await shot(`01_title_card_${tag}`);
    await page.tap('[data-ui="title2_skip"]').catch(() => {}); await frames(2);
    check(`phone ${tag}: a tap on Skip closes it`, !(await S()).gate.card && (await S()).gate.skipped >= 1, (await S()).gate);
    await E(() => { const m = window.__preview.hero._h.mount; if (m.riding) m.dismount(true); });
    step(`phone ${tag}: the wheel at the choice`);
    await E(() => window.__preview.game._game.flags.delete('ob6.wheel'));
    await P.startAt('ch01_ekalavya', 'after_choice');
    await P.toChoice(`phone ${tag}: the choice`);
    await sleep(500);
    const w = await E(() => { const r = (el) => (el ? el.getBoundingClientRect().toJSON() : null); return { wheel: r(document.getElementById('ob6')), line: r(document.querySelector('#ob6 span')), choices: [...document.querySelectorAll('.g-choice')].map(r), kbd: !!document.querySelector('.g-choices kbd, #ob6 kbd') }; });
    check(`phone ${tag}: the wheel in view, above the answers, nothing overlaps, no key letters`, inView(w.wheel, W, H) && inView(w.line, W, H) && w.choices.length >= 2 && w.choices.every((c) => !overlap(c, w.wheel)) && !w.kbd, w);
    // the hero (head, chest, hips) is seen beside the answers, and the stick and the buttons wait
    const f = await E(() => { const h = window.__preview.hero._h, cam = h.camera, at = (y) => { const p = h.state.pos.clone(); p.y += y; p.project(cam); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; };
      const on = [...document.querySelectorAll('.g-choice, .g-sub.on, #ob6, #minimap')].map((x) => x.getBoundingClientRect()), body = [1.6, 1.25, 0.95].map(at); return { body: body.map((b) => b.map(Math.round)), hidden: body.filter(([x, y]) => on.some((r) => x > r.left && x < r.right && y > r.top && y < r.bottom)).length, stick: [...document.querySelectorAll('#hero-ui .hc-stick, #hero-ui .hc-btn')].filter((b) => b.checkVisibility({ visibilityProperty: true })).length }; });
    check(`phone ${tag}: the hero is seen beside the answers, no stick and no button over them`, f.hidden === 0 && f.stick === 0, f);
    await shot(`02_wheel_${tag}`);
    // a long objective (ch10's potter: two lines on a small phone): the wheel is not on it
    await E(() => window.__preview.game._game.hud.setObjective('A potter has a stone in his hand and his eyes on the balcony.')); await sleep(1500); await frames(2);
    await page.waitForFunction(() => { const o = document.querySelector('.g-objective'), q = document.getElementById('ob6'); if (!o || !q) return false; const a = o.getBoundingClientRect(), b = q.getBoundingClientRect(); return a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top; }, null, { timeout: 20000 }).catch(() => {});      // (it moves aside in its next step: slow here)
    const w2 = await E(() => { const o = document.querySelector('.g-objective'), q = document.getElementById('ob6'); const r = (el) => el.getBoundingClientRect().toJSON(); return { wheel: r(q), obj: getComputedStyle(o).visibility === 'hidden' ? null : r(o), row: q.classList.contains('row') }; });
    check(`phone ${tag}: the wheel stands clear of a long objective`, inView(w2.wheel, W, H) && (!w2.obj || !overlap(w2.obj, w2.wheel)), w2);
    await shot(`02b_wheel_long_${tag}`);
    await E(() => { const g = window.__preview.game._game; g.choose(g.choice.choiceIds[0]); });
    await waitFor(`phone ${tag}: the wheel goes`, async () => !(await S()).wheel.on, 30000);
    await E(() => { const g = window.__preview.game._game; if (g.runner.busy) g.runner.quit(); g.hud.failScreen(null); g.passResult = null; g.passShown = false; });
    step(`phone ${tag}: the credits`);
    await E(async () => { const P = window.__preview; await P.ui.saveTo('chapter_17'); });
    await E(() => { const g = window.__preview.game._game; g.campaign.endingTaken = null; });
    await P.playEnding('soldier');
    await waitFor(`phone ${tag}: the ending plays`, () => E(() => window.__preview.ui.mode() === 'ending'), 60000);
    await P.toCredits();
    await E(() => { const c = document.querySelector('.en-credits'); if (c) c.scrollTop = 1e6; }); await sleep(500);
    const c = await E(() => { const r = (q) => document.querySelector(q)?.getBoundingClientRect().toJSON() || null; return { keep: r('[data-ui="ending_keep"]'), eve: r('[data-ui="ending_eve"]'), title: r('[data-ui="ending_title"]'), found: document.querySelector('.en-found > b')?.textContent }; });
    const clear = (q) => q && q.y >= H * 0.1 - 0.5 && q.y + q.height <= H * 0.9 + 0.5;      // not under a letterbox bar
    check(`phone ${tag}: the credits' buttons in view, none over another; the endings found`, [c.keep, c.eve, c.title].every(clear) && !overlap(c.keep, c.eve) && !overlap(c.eve, c.title) && !overlap(c.keep, c.title) && /\/ 4/.test(c.found || ''), c);
    await shot(`03_credits_${tag}`, true);
    await page.tap('[data-ui="ending_keep"]');
    await waitFor(`phone ${tag}: back in play`, () => E(() => window.__preview.ui.mode() === 'play'), 90000);
    await frames(3);
    const ac = await E(() => { const el = document.querySelector('.g-chapter'); return el ? { text: el.textContent, box: el.getBoundingClientRect().toJSON() } : null; });
    check(`phone ${tag}: "After the war" in view`, ac && /After the war/.test(ac.text) && ac.box.width <= W && ac.box.x >= 0, ac);
    await shot(`04_after_war_${tag}`);
    // back before the end for the next size
    await E(() => { const g = window.__preview.game._game; g.flags.delete('game.complete'); g.flags.delete('ending'); });
    await frames(3);
  }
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
  console.log(failed ? `test_endcards: FAILED (${passes} passed)` : `test_endcards: all ${passes} checks passed`);
  process.exit(failed ? 1 : 0);
}
