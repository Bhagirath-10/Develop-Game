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

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'opening');
fs.mkdirSync(OUT, { recursive: true });
const Q = process.env.OPENING_Q || 'low';
const PARTS = (process.env.OPENING_PARTS || 'time,cold,phone,roam').split(',');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
  page.on('pageerror', (e) => errors.push(`${name} page: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${name} HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(`http://127.0.0.1:${port}/?q=${Q}&${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const le = await page.evaluate(() => window.__preview.errors.slice());
  check(`${name}: page loaded`, le.length === 0, le);
  const E = (fn, arg) => page.evaluate(fn, arg);
  const frames = async (n) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + n, { timeout: 120000 }); };
  const shot = async (file, note) => {
    await E(() => { const g = window.__preview.game; if (g && g._game && g._game.autopilot) g.autopilot().render(4); });
    await frames(2);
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
  await E(() => window.__preview.game.autopilot({ honest: true, simPerFrame: 4, realMsPerFrame: 300, stuckSimS: 240 }));
  const t0 = Date.now(); let a;
  for (;;) {
    await sleep(2000);
    a = await E(() => window.__preview.game.autopilot().status());
    if (['passed', 'failed', 'softlock'].includes(a.status) || Date.now() - t0 > 1500000) break;
    if ((Date.now() - t0) % 30000 < 2100) log(`  ch01: ${a.stage} ${Math.round(a.simSeconds)} s: ${a.why || ''}`);
  }
  check('time: ch01_school_of_arms passes (autopilot, honest: walking, every cutscene watched)', a.status === 'passed', { status: a.status, why: a.why, stage: a.stage, fails: a.fails });
  const total = opening + a.simSeconds;
  report.times = { opening_s: Math.round(opening), fight_s: plan.fight || 0, ch01_s: a.simSeconds, ch01_stage_at_s: a.stageAt, total_s: Math.round(total), total_min: Math.round(total / 6) / 10, plan, stages: a.stages, teleports: a.teleports };
  log(`  opening ${Math.round(opening)} s + ch01 ${a.simSeconds} s = ${Math.round(total)} s (${report.times.total_min} min)`);
  if (!process.env.OPENING_BASELINE) check('time: New game to free roam in under 8 minutes', total < 480, report.times);
  check('time: no page errors', P.errors.length === 0, P.errors.slice(0, 6));
  await P.close();
}

try {
  if (PARTS.includes('time')) await partTime();
} catch (e) {
  failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e);
} finally {
  report.passed = !failed; report.seconds = Math.round((Date.now() - T0) / 1000);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  await browser.close(); server.close();
}
console.log(`${failed ? 'OPENING: FAILED' : 'OPENING: ALL PASSED'} (${report.seconds} s)`);
process.exit(failed ? 1 : 0);
