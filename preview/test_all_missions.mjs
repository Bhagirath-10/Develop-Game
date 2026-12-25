// Plays EVERY mission of game/missions/ (or one shard of them) from start to end in the browser preview, with the
// test autopilot (src/game/autopilot.js: a player bot that goes through the real mission rules), and reports honestly
// what works and what is missing:
//   passed      the runner reached MISSION PASSED
//   failed      the mission failed (more than the allowed retries); the stage, the fail id and the reason are kept
//   softlock    no progress for a long time (the autopilot says what it was waiting for)
//   timeout     the per-mission time ran out
//   page_error  the page did not load or threw (a script error, an HTTP error)
// For each mission: the stage and objective it stopped at, objective types the page does not know, the stand-ins it
// used (places not built, people not built, props, preview systems), the time, and 2-4 screenshots.
//
//   cd preview && npm run build && node test_all_missions.mjs                 (all missions; MISSIONS=a,b to choose)
//   SHARD=3/12 node test_all_missions.mjs                                        (the 3rd of 12 shards, as in CI)
// Env: MISSION_Q (quality tier, default low), MISSION_TIME_S (wall time per mission, default 420), OUT (default
// out/missions), CHOICE (answer index the autopilot picks, default 0), SIM (game seconds per frame, default 1.5),
// BUDGET_S (wall time for the whole shard: missions not started by then are listed as not_run, so CI keeps the results).
// Writes <OUT>/results-<shard>.json and <OUT>/shots/*.jpg; report_missions.mjs merges shards into a README.md.
// Exit code 1 for every mission that was not passed (a FAIL line each: a softlock was a green job before), for page errors
// and for a crash of the test itself; 0 only when all were played and passed.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, process.env.OUT || 'out/missions');
const SHOTS = path.join(OUT, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const Q = process.env.MISSION_Q || 'low';
const LIMIT_S = Number(process.env.MISSION_TIME_S || 420);
const CHOICE = Number(process.env.CHOICE || 0);
const SIM = Number(process.env.SIM || 1.5);
const BUDGET_S = Number(process.env.BUDGET_S || 0);
const [SI, SN] = (process.env.SHARD || '1/1').split('/').map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t00 = Date.now();

// the missions: all files the build copied (site/assets/game/missions), this shard's share (round robin by name)
const MDIR = path.join(HERE, 'site', 'assets', 'game', 'missions');
let ids = fs.readdirSync(MDIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
if (process.env.MISSIONS) { const want = process.env.MISSIONS.split(',').map((s) => s.trim()).filter(Boolean); const no = want.filter((i) => !ids.includes(i)); if (no.length) { console.log('FAIL no such mission:', no.join(', ')); process.exit(1); } ids = ids.filter((i) => want.includes(i)); }
ids = ids.filter((_, i) => i % SN === SI - 1);
const meta = (id) => { const m = JSON.parse(fs.readFileSync(path.join(MDIR, id + '.json'), 'utf8')); return { kind: m.kind, chapter: m.chapter ?? null, title: m.title && (m.title.en || m.title.key) || id, stages: (m.stages || []).length }; };

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const results = [];
let crashed = null;
const outFile = path.join(OUT, `results-${SI}of${SN}.json`);
const save = () => fs.writeFileSync(outFile, JSON.stringify({ shard: `${SI}/${SN}`, quality: Q, limit_s: LIMIT_S, started: new Date(t00).toISOString(), seconds: Math.round((Date.now() - t00) / 1000), crashed, results }, null, 1));
console.log(`shard ${SI}/${SN}: ${ids.length} missions, ${LIMIT_S} s each at most, quality ${Q}`);

async function playOne(id) {
  const t0 = Date.now();
  const res = { id, ...meta(id), status: 'error', errors: [], screenshots: [] };
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => res.errors.push('page: ' + String(e).slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error') res.errors.push('console: ' + m.text().slice(0, 400)); });
  page.on('response', (r) => { if (r.status() >= 400) res.errors.push(`HTTP ${r.status()}: ${r.url().replace(/^https?:\/\/[^/]+/, '')}`); });
  page.on('crash', () => res.errors.push('page crashed'));
  const frames = async (n, timeout = 90000) => { const f0 = await page.evaluate(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + n, { timeout }); };
  const status = () => page.evaluate(() => window.__preview.game.autopilot().status());
  const shot = async (tag, note) => {
    try {
      await page.evaluate(() => { const a = window.__preview.game.autopilot(); a.pause(true); a.render(3); });
      await frames(3, 120000);
      const f = path.join(SHOTS, `${id}_${tag}.jpg`);
      await page.screenshot({ path: f, type: 'jpeg', quality: 62, timeout: 120000 });
      res.screenshots.push({ file: path.relative(OUT, f), note });
    } catch (e) { res.errors.push('screenshot: ' + String(e).slice(0, 200)); }
    finally { await page.evaluate(() => window.__preview.game && window.__preview.game.autopilot().pause(false)).catch(() => {}); }
  };
  try {
    await page.goto(`http://127.0.0.1:${port}/?q=${Q}&mission=${id}&autopilot=1&apchoice=${CHOICE}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 240000 });
    const loadErr = await page.evaluate(() => window.__preview.errors.slice());
    res.load_s = Math.round((Date.now() - t0) / 1000);
    if (loadErr.length || !(await page.evaluate(() => !!(window.__preview.game && window.__preview.game.autopilot)))) {
      res.status = 'page_error'; res.errors.push(...loadErr.map((e) => 'load: ' + e)); return res;
    }
    // the autopilot stops by itself for a picture at the start, half way and at the first fail (opts.pictures)
    await page.evaluate((sim) => window.__preview.game.autopilot({ simPerFrame: sim, pictures: true }), SIM);
    let st = await status();
    const TAG = { start: '1_start', mid: '2_mid', fail: '3_fail' };
    const end = t0 + LIMIT_S * 1000;
    for (;;) {
      await sleep(700);
      st = await status();
      if (st.paused && st.shot) {
        const note = st.shot === 'start' ? `started (${st.startMode}), stage ${st.stage}` : st.shot === 'fail' ? `mission failed at stage ${st.stage}` : `stage ${st.stage}: ${st.why || ''}`;
        await shot(TAG[st.shot] || st.shot, note.slice(0, 220));
        continue;
      }
      if (['passed', 'failed', 'softlock'].includes(st.status)) break;
      if (res.errors.some((e) => e.startsWith('page:'))) break;
      if (Date.now() > end) { st.status = 'timeout'; break; }
    }
    await shot('4_end', `${st.status}: stage ${st.stage}${st.why ? ' - ' + st.why : ''}`.slice(0, 220));
    const final = await status().catch(() => st);
    Object.assign(res, {
      status: st.status === 'timeout' ? 'timeout' : final.status, stage: final.stage, stages_reached: final.stages, objectives: final.objectives,
      why: final.why, fails: final.fails, start: final.startMode, result: final.result, unknown: final.unknown, gaps: final.gaps,
      notes: final.notes, choices: final.choices, prereqs: final.prereqs, sim_s: final.simSeconds, teleports: final.teleports, skipped_km: final.skippedKm, log: final.log,
    });
  } catch (e) {
    res.status = res.status === 'error' ? 'error' : res.status; res.errors.push('test: ' + String(e && e.message || e).slice(0, 400));
  } finally {
    res.seconds = Math.round((Date.now() - t0) / 1000);
    await ctx.close().catch(() => {});
  }
  if (res.errors.some((e) => /^(page:|load:|HTTP|page crashed)/.test(e))) res.page_error = true;
  return res;
}

try {
  for (const id of ids) {
    if (BUDGET_S && Date.now() - t00 > BUDGET_S * 1000) {
      results.push({ id, ...meta(id), status: 'not_run', errors: [], screenshots: [], why: `the shard's time (BUDGET_S=${BUDGET_S}) ran out before this mission` });
      console.log(`${id}: NOT RUN (shard time ran out)`); save(); continue;
    }
    const r = await playOne(id);
    results.push(r);
    const g = r.gaps || {};
    console.log(`[${Math.round((Date.now() - t00) / 1000)} s] ${id}: ${r.status.toUpperCase()}${r.page_error ? ' (PAGE ERROR)' : ''} in ${r.seconds} s` +
      `${r.status !== 'passed' ? ` at ${r.stage} - ${(r.why || (r.fails && r.fails[0] && r.fails[0].reason) || '').slice(0, 140)}` : ''}` +
      ` | stand-ins: ${Object.keys(g.places || {}).length} places, ${Object.keys(g.characters || {}).length} people, ${Object.keys(g.systems || {}).length} systems`);
    if (r.notes && r.notes['talk-direct']) console.log(`   help by the robot: ${r.notes['talk-direct']}`);          // (in the quick play it talks to him all the same)
    if (r.errors.length) console.log('   errors:', r.errors.slice(0, 4).join(' | '));
    save();
  }
} catch (e) {
  crashed = String(e && e.stack || e);
  console.error('TEST CRASHED', crashed);
} finally {
  save();
  await browser.close();
  server.close();
  const by = {}; for (const r of results) by[r.status] = (by[r.status] || 0) + 1;
  const pageErr = results.filter((r) => r.page_error).map((r) => r.id);
  console.log(`shard ${SI}/${SN} done in ${Math.round((Date.now() - t00) / 1000)} s:`, JSON.stringify(by), pageErr.length ? 'PAGE ERRORS: ' + pageErr.join(', ') : 'no page errors', '->', outFile);
  const lost = results.filter((r) => r.status !== 'passed'), missing = ids.length - results.length;
  for (const r of lost) console.log(`FAIL ${r.id}: ${r.status} at ${r.stage || '?'}${r.why ? ' - ' + String(r.why).slice(0, 160) : ''}`);
  if (missing) console.log(`FAIL ${missing} of ${ids.length} missions were never played`);
  const ok = !crashed && !pageErr.length && !lost.length && !missing && results.length > 0;
  console.log(ok ? `PASS all ${results.length} missions played to the end and passed` : 'FAILED');
  process.exit(ok ? 0 : 1);
}
