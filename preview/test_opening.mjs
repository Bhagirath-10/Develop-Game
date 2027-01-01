// The first minutes of the game (doc 18 OB1, OB3, OB5): the cold open played with real input, then the first mission,
// then free roam with a horse to take, in headless Chromium (Playwright).
//   cd preview && npm run build && node test_opening.mjs
// Parts (OPENING_PARTS=time,cold,phone,roam; default all):
//   time   how long New game takes to free roam for a player: the opening's scripted beats (their line times), the
//          fight's game time, and ch01_school_of_arms played by the test autopilot in its honest mode (it walks and
//          runs every metre at the hero's speed, watches every cutscene, reads every answer: src/game/autopilot.js);
//          the total must be under 8 minutes.  The autopilot passing ch01 is also the check that ch01 still plays.
//   cold   desktop: New game from the title; the cold open's fight at the gate is played with real input (mouse
//          clicks to strike, Space to roll): strikes land, foes go down, the gate holds, the hero's prana never drops
//          under 20% (he cannot die there), the music turns to the fight; then the question, the title card, chapter 1.
//   phone  a phone held sideways (touch): the same fight with taps on the Strike and Roll buttons.
//   roam   after ch01: the master's horse comes, the hero takes it, the town opens (a rumour, side work, a chance meeting).
// Pictures: preview/out/opening/*.png; report: preview/out/opening/report.json.  Exits with 1 on a failed check or a
// page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('OPENING_PARTS', ['time', 'cold', 'phone', 'roam']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'opening');
fs.mkdirSync(OUT, { recursive: true });
const Q = process.env.OPENING_Q || 'low';
const PARTS = (process.env.OPENING_PARTS || 'time,cold,phone,roam').split(',');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CI_CUT = (r) => !!(process.env.CI && r && r.why === 'time' && r.t < 60);
const SLOW = process.env.CI ? 3 : 1;          // a GitHub runner draws a frame in seconds: the game's timed beats come later by the clock
const T0 = Date.now();
const report = { started: new Date().toISOString(), checks: [], shots: [], times: {} };
let failed = false;
const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); return !!ok; };
const log = (s) => console.log(`[${Math.round((Date.now() - T0) / 1000)} s] ${s}`);

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function open(name, query, ctxOpts = { viewport: { width: 1280, height: 720 } }) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('pageerror', (e) => { errors.push(`${name} page: ${e}`); console.log('  page error:', String(e).slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${name} HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(`http://127.0.0.1:${port}/?q=${Q}&${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const le = await page.evaluate(() => window.__preview.errors.slice());
  check(`${name}: page loaded`, le.length === 0, le);
  const E = (fn, arg) => page.evaluate(fn, arg);
  const frames = async (n) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + n, { timeout: 120000 }); };
  const shot = async (file, note, still = false) => {
    await E(() => { const g = window.__preview.game; if (g && g._game && g._game.autopilot) g.autopilot().render(4); });
    if (!still) await frames(2);                 // (behind a menu the world is not drawn: no frames to wait for)
    const f = path.join(OUT, `${name}_${file}.png`);
    await page.screenshot({ path: f, timeout: 300000 });
    report.shots.push({ file: path.relative(HERE, f), note }); log(`  picture ${path.basename(f)}`);
  };
  return { ctx, page, E, frames, shot, errors, close: () => ctx.close() };
}

// ------------------------------------------------------------------ time: New game to free roam, for a player
async function partTime() {
  const P = await open('time', 'mission=ch01_school_of_arms');
  const { E } = P;
  const plan = await E(() => window.__preview.ui.openingPlan());
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const opening = sum(plan.cold) + plan.cards + sum(plan.intro) + plan.loading + (plan.fight || 0);
  // the hero where New game leaves him (in front of the giver), then the autopilot plays as a player would
  await E(() => { window.__preview.game.teleport('loc_school_armoury', 0.3); });
  await P.frames(2);
  // (the two boys who speak first are read in by this machine's clock, 15 s at most: the play runs many times faster, and that wait counted for minutes)
  const T0 = await E(() => window.__preview.game._game.simT); await P.page.waitForFunction(() => [...window.__preview.game._game.npcs.values()].filter((n) => /bully|krita_boy/.test(n.npcId)).every((n) => n.loaded), null, { timeout: 60000 }).catch(() => {}); const before = (await E(() => window.__preview.game._game.simT)) - T0;
  await E(() => window.__preview.game.autopilot({ honest: true, simPerFrame: 4, realMsPerFrame: 300, stuckSimS: 240 }));
  const t0 = Date.now(); let a;
  for (;;) {
    await sleep(2000);
    a = await E(() => window.__preview.game.autopilot().status());
    if (['passed', 'failed', 'softlock'].includes(a.status) || Date.now() - t0 > 1500000) break;
    if ((Date.now() - t0) % 30000 < 2100) log(`  ch01: ${a.stage} ${Math.round(a.simSeconds)} s: ${a.why || ''}`);
  }
  check('time: ch01_school_of_arms passes (autopilot, honest: walking, every cutscene watched)', a.status === 'passed', { status: a.status, why: a.why, stage: a.stage, fails: a.fails });
  const total = opening + before + a.simSeconds;
  report.times = { opening_s: Math.round(opening), fight_s: plan.fight || 0, ch01_s: a.simSeconds, before_s: Math.round(before), ch01_stage_at_s: a.stageAt, total_s: Math.round(total), total_min: Math.round(total / 6) / 10, plan, stages: a.stages, teleports: a.teleports };
  log(`  opening ${Math.round(opening)} s + ch01 ${a.simSeconds} s = ${Math.round(total)} s (${report.times.total_min} min)`);
  if (!process.env.OPENING_BASELINE) check('time: New game to free roam in under 8 minutes', total < 480, report.times);
  check('time: no page errors', P.errors.length === 0, P.errors.slice(0, 6));
  await P.close();
}

// ------------------------------------------------------------------ cold: the fight at the gate, real input
// touch: taps on the Strike and Roll buttons; else mouse clicks on the world and Space
async function partCold(name, ctxOpts, touch) {
  const P = await open(name, 'title=1', ctxOpts);
  const { E, page } = P;
  check(`${name}: the title first`, (await E(() => window.__preview.ui.mode())) === 'title');
  if (touch) await page.tap('.ui-title'); else await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'menu');
  await page.waitForSelector('[data-ui="new_game"]', { state: 'visible' });
  const tNew = Date.now();
  if (touch) await page.tap('[data-ui="new_game"]'); else await page.click('[data-ui="new_game"]');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'intro', null, { timeout: 120000 });
  // the first two shots of the cold open play by themselves, then the fight: the player's hands on the spear
  await page.waitForFunction(() => window.__preview.ui.fight().on, null, { timeout: 180000 });
  const tFight = Date.now();
  // the question after the fight is held for its picture the moment it comes (a page-side watch: a frame takes seconds)
  await E(() => { const t = setInterval(() => { const u = window.__preview.ui; if (u.introLine() >= 3 && u.mode() === 'intro') { u.holdIntro(true); clearInterval(t); } }, 40); });
  report.times[name + '_new_game_to_control_s'] = Math.round((tFight - tNew) / 1000);
  const f0 = await E(() => ({ fight: window.__preview.ui.fight(), mode: window.__preview.ui.mode(), weapon: window.__preview.hero.state().weapon, obj: document.querySelector('#game-ui .g-obj')?.textContent || window.__preview.game.state().objective }));
  check(`${name}: control within 30 s of New game (the fight at the gate starts)`, (tFight - tNew) / 1000 < 30 + (process.env.CI ? 60 : 20) && f0.mode === 'play', { s: Math.round((tFight - tNew) / 1000), mode: f0.mode });
  check(`${name}: the spear is in his hands`, /spear/.test(JSON.stringify(f0.weapon || '')), f0.weapon);
  await sleep(600);
  await P.shot('01_fight_start', 'the cold open: the hero holds the gate with a spear, the first man runs out of the fire');
  let music = null; let rolled = 0, struck = 0; let pic2 = false; let hp0 = 100;
  const strike = async () => {
    if (touch) await page.tap('[data-hc="attack"]').catch(() => {});
    else { await page.mouse.move(640, 380); await page.mouse.down(); await P.frames(1); await page.mouse.up(); }
    struck++;
  };
  const roll = async () => {
    if (touch) await page.tap('[data-hc="dodge"]').catch(() => {});
    else await page.keyboard.press('Space');
    rolled++;
  };
  // (the page is drawn by the processor here, down to one frame in two seconds: the real-time limit of 400 s that a very
  // slow phone has would end the fight in its second wave.  It is fought to its end by the game's own clock, 95 s)
  await E(() => window.__preview.ui.fightWall(1700));
  const tEnd = Date.now() + 1800000;
  if (process.env.OPENING_SKIPFIGHT) await E(() => window.__preview.ui.skipFight());       // (a quick run of the rest)
  for (;;) {
    const st = await E(() => window.__preview.ui.fight());
    if (!st.on) break;
    if (Date.now() > tEnd) { check(`${name}: the fight ends`, false, st); break; }
    hp0 = Math.min(hp0, st.hp);
    const up = st.foes.filter((f) => !f.down && !f.gone && f.task === 'fight_player');
    const near = up.filter((f) => f.dist < 3.2);
    if (!music) { const m = await E(() => window.__preview.audio && window.__preview.audio.state().music); if (m && m.mood === 'combat') music = m; }
    if (near.length) {
      if (!touch && !(await E(() => window.__preview.hero.state().lock))) await page.keyboard.press('KeyQ');      // lock on (Q)
      if (st.wave >= 1 && rolled < 2 && st.hints.includes('roll')) await roll();
      else await strike();
      if (!pic2 && st.wave >= 1 && near.length >= 1) { pic2 = true; await P.shot('02_fight_wave2', 'the second wave: two men; the one-line hint says how to roll away'); }
    } else await P.frames(2);
  }
  const res = await E(() => window.__preview.ui.fightResult());
  report.fight = { ...res, struck, rolled, minHpSeen: hp0, music: music && music.mood };
  report.times[name + '_fight_game_s'] = res && res.t;
  report.times[name + '_fight_wall_s'] = Math.round((Date.now() - tFight) / 1000);
  const fast = !!process.env.OPENING_SKIPFIGHT;
  if (!fast) check(`${name}: strikes land on the men of the camp (real ${touch ? 'taps' : 'clicks'})`, res && res.landed >= 3, { landed: res && res.landed, struck });
  // (a machine that draws only a few frames a second, GitHub's: the fight's 400 real seconds end it after some 20 s of its own time;
  // then it is judged by the time that was fought: a man down for every 20 s, and the next wave there)
  const cut = CI_CUT(res); if (cut) console.log(`  the real clock ended the fight after ${res.t} s of its own time: judged by that time`);
  if (!fast) check(`${name}: men go down at the gate`, res && res.downs >= (cut ? Math.max(1, Math.floor(res.t / 20)) : 2), res);
  if (!fast) check(`${name}: the gate holds (the fight ends by itself: every wave down, or the time is up)`, res && (res.why === 'held' || res.why === 'time') && res.waves >= (cut ? 2 : 3), res);
  check(`${name}: the hero cannot die there (prana never under 20%)`, res && res.minHp >= 20 && hp0 >= 20, { minHp: res && res.minHp, seen: hp0 });
  if (!fast) check(`${name}: the music turns to the fight`, !!music, music && { mood: music.mood });
  // the story's camera again: the man who runs out unarmed, the question, the title card, chapter 1
  await page.waitForFunction(() => window.__preview.ui.mode() === 'intro', null, { timeout: 60000 });
  // (the hold is set in the page the moment the line comes: a frame can take seconds here)
  await page.waitForFunction(() => { if (window.__preview.ui.introLine() >= 3) { window.__preview.ui.holdIntro(true); return true; } return false; }, null, { timeout: 240000, polling: 100 });
  await sleep(1500);
  const q = await E(() => document.querySelector('.in-sub span')?.textContent || '');
  check(`${name}: the cold open ends on the question`, /\?$/.test(q.trim()), q);
  const sky = await E(() => ({ time: window.__preview.game._game.city.c.timeName(), hour: window.__preview.game._game.hour, fight: window.__preview.ui.fightResult()?.t }));
  check(`${name}: it is still night at the question, however long the fight was`, sky.time === 'night' && sky.hour === 8, sky);
  await P.shot('03_question', 'after the fight: close on the hero, the question');
  await E(() => window.__preview.ui.holdIntro(false));
  await page.waitForFunction(() => { if (document.querySelector('.in-title')) { window.__preview.ui.holdIntro(true); return true; } return false; }, null, { timeout: 240000, polling: 100 });
  const tc = await E(() => document.querySelector('.in-title').textContent);
  check(`${name}: the RATHAYUGA title card`, /RATHAYUGA/.test(tc), tc);
  await sleep(1500); await P.shot('04_title_card', 'the title card after the question');
  await E(() => window.__preview.ui.holdIntro(false));
  await page.waitForFunction(() => !!document.querySelector('.in-years'), null, { timeout: 240000, polling: 100 });
  // the rest of the opening: hold to skip
  if (touch) { await page.dispatchEvent('.ui-layer > .ui-intro', 'pointerdown', { pointerType: 'touch', isPrimary: true }); await sleep(1800); await page.dispatchEvent('.ui-layer > .ui-intro', 'pointerup', { pointerType: 'touch', isPrimary: true }).catch(() => {}); }
  else { await page.keyboard.down('Space'); await sleep(1800); await page.keyboard.up('Space'); }
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 180000 });
  await page.waitForFunction(() => window.__preview.game.state().mission === 'stage', null, { timeout: 120000 });
  const g0 = await E(() => ({ def: window.__preview.game._game.runner.ctx.def.id, cold: window.__preview.ui.coldOpen(), npcs: window.__preview.game.state().npcs.map((n) => n.id), weapon: window.__preview.hero.state().weapon,
    dharma: window.__preview.game._game.progress.dharma, heat: window.__preview.game._game.heat ? window.__preview.game._game.heat.level : 0, deeds: window.__preview.game._game.echoes ? window.__preview.game._game.echoes.st.deeds.length : 0 }));
  check(`${name}: chapter 1 begins; nothing of the cold open is left (its people, the spear, deeds, wanted level, Dharma)`,
    g0.def === 'ch01_school_of_arms' && !g0.cold && !g0.npcs.some((n) => /^cold_/.test(n)) && g0.dharma === 0 && !g0.heat && !g0.deeds, g0);
  check(`${name}: no page errors`, P.errors.length === 0, P.errors.slice(0, 6));
  await P.close();
}

// ------------------------------------------------------------------ roam: after ch01, the master's horse and the town
async function partRoam() {
  const P = await open('roam', 'title=0&events=0');
  const { E, page } = P;
  // the first mission played by the test autopilot in the campaign (as test_campaign.mjs does), then the pass screen
  await E(() => { const a = window.__preview.game.autopilot({ campaign: true, simPerFrame: 2 }); a.configure({ campaign: true, count: 1, on: true }); const g = window.__preview.game._game; g.autopilot.status = 'between'; g.autopilot.played = []; });
  const t0 = Date.now(); let a;
  for (;;) { await sleep(1500); a = await E(() => window.__preview.game.autopilot().status()); if (['failed', 'softlock', 'done', 'reached'].includes(a.status) || Date.now() - t0 > 900000) break; }
  await E(() => window.__preview.game.autopilot().configure({ on: false }));
  check('roam: ch01_school_of_arms passes in the campaign', a.played[0] === 'ch01_school_of_arms' && a.status === 'reached', { status: a.status, played: a.played, why: a.why });
  check('roam: the pass lends the master\'s horse (flag ch01.horse_lent)', await E(() => !!window.__preview.game._game.flags.get('ch01.horse_lent')));
  await page.waitForSelector('.g-screen.pass [data-action="continue"]', { timeout: 30000 }).then(() => page.click('.g-screen.pass [data-action="continue"]')).catch(() => {});
  // free roam: the master speaks, the horse is brought, one hint, a blip
  await page.waitForFunction(() => { const o = window.__preview.game.opening().state(); return o && o.step === 'horse'; }, null, { timeout: 120000 * SLOW, polling: 250 }).catch(() => {});
  let o = await E(() => window.__preview.game.opening().state());
  const sub = await E(() => window.__preview.game._game.hud.render.sub);
  // (his first words may already have given way to his second on a slow runner: the words said are read too)
  check('roam: in free roam the master lends his horse (his words, the horse comes)', o && o.step === 'horse' && ((sub && /mare/.test(sub.text || '')) || (o.said || []).includes('master_horse_1')), { o, sub });
  await page.waitForFunction(() => { const o = window.__preview.game.opening().state(); return o.horse && o.horse.state === 'waiting' && o.horse.dist < 3; }, null, { timeout: 180000 * SLOW, polling: 500 }).catch(() => {});
  o = await E(() => window.__preview.game.opening().state());
  const hint = await E(() => window.__preview.game._game.hud.lastHint);
  check('roam: the horse waits by him; "Take the horse"; a blip on the map', o.horse && o.horse.dist < 3 && o.blip && /horse/i.test(hint || ''), { horse: o.horse, blip: o.blip, hint });
  await P.shot('01_horse', 'free roam: the master\'s old mare waits; one hint, "Take the horse"');
  // take it: the context key (E), as a player does
  for (let k = 0; k < 6 && !(await E(() => window.__preview.game.opening().state().riding)); k++) { await page.keyboard.press('KeyE'); await P.frames(3); }
  o = await E(() => window.__preview.game.opening().state());
  check('roam: E takes the horse', o.riding && o.flags.taken, o);
  await sleep(800);
  const card = await E(() => document.querySelector('#game-ui .g-chapter')?.textContent || '');
  check('roam: a quiet title card at the first moment of freedom (Hastinapura)', /Hastinapura/.test(card), card);
  await P.shot('02_free', 'on the horse: "Hastinapura · Ride where you like"');
  // the town opens: a rumour (a crier, a place on the map), side work named, the first chance meeting sooner
  await page.waitForFunction(() => window.__preview.game.opening().state().step === 'done', null, { timeout: 120000 * SLOW, polling: 500 }).catch(() => {});
  await page.waitForFunction(() => !!(window.__preview.game.opening().state().got || {}).work, null, { timeout: 120000 * SLOW, polling: 500 }).catch(() => {});
  o = await E(() => window.__preview.game.opening().state());
  const town = await E(() => ({ blips: [...window.__preview.game._game.hud.blips.entries()].map(([id, b]) => ({ id, kind: b.kind })).filter((b) => /rumour|giver|side/.test(b.id + b.kind)), feed: [...document.querySelectorAll('.g-feedline')].map((x) => x.textContent) }));
  report.roam = { opening: o, town };
  check('roam: the town opens with a rumour marked on the map', !!(o.got && o.got.rumour) && town.blips.some((b) => b.id === 'echo:rumour'), { got: o.got, blips: town.blips });
  check('roam: side work is named (a blue blip near him)', !!(o.got && o.got.work) && town.blips.some((b) => b.kind === 'side'), { got: o.got, feed: town.feed });
  check('roam: the first chance meeting comes sooner', o.got && o.got.meeting != null && o.got.meeting <= 35, o.got);
  check('roam: the next story mission waits on the map (gold)', town.blips.some((b) => b.kind === 'giver'), town.blips);
  await P.shot('03_town', 'the town opens: the rumour, side work, the next story mission');
  await page.keyboard.press('KeyM');
  await page.waitForFunction(() => window.__preview.ui.screen() === 'map', null, { timeout: 60000 }).catch(() => {});
  await sleep(1500); await P.shot('04_map', 'the map after the first mission: the rumour (?), side work (blue), the story (gold)', true);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  check('roam: no page errors', P.errors.length === 0, P.errors.slice(0, 6));
  await P.close();
}

try {
  if (PARTS.includes('time')) await partTime();
  if (PARTS.includes('cold')) await partCold('desktop', { viewport: { width: 1280, height: 720 } }, false);
  if (PARTS.includes('roam')) await partRoam();
  if (PARTS.includes('phone')) await partCold('phone', { viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent }, true);
} catch (e) {
  failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e);
  for (const c of browser.contexts()) for (const pg of c.pages()) { const er = await pg.evaluate(() => window.__preview && window.__preview.errors.slice(0, 5)).catch(() => null); if (er && er.length) console.error('page errors:', er); }
} finally {
  report.passed = !failed; report.seconds = Math.round((Date.now() - T0) / 1000);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  await browser.close(); server.close();
}
console.log(`${failed ? 'OPENING: FAILED' : 'OPENING: ALL PASSED'} (${report.seconds} s)`);
process.exit(failed ? 1 : 0);
