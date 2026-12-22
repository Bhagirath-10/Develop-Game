// Plays side missions with the test autopilot and takes a picture in every stage, so a person can look at each scene
// (test_all_missions.mjs takes only the start, the middle and the end).
//   PLAYS="side_a;side_b:1;side_c:0:job.water.turn=voice,dharma.side=pandava" node test_side_late.mjs
// Each play: the mission, the answer the robot picks (default 0), flags set before it starts (a repeatable job shows
// another evening).  Env: PICS=0 (no pictures), LANG2=hi (Hindi words), SIZE=800x360, PLAY_TIME_S (default 240).
// Pictures: out/side_late/<mission>_<n>_<stage>.jpg.  Exit code 1 when a play does not end in MISSION PASSED.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/side_late');
fs.mkdirSync(OUT, { recursive: true });
const [VW, VH] = (process.env.SIZE || '800x360').split('x').map(Number), LIMIT = Number(process.env.PLAY_TIME_S || 240) * 1000, PICS = process.env.PICS !== '0';
const plays = (process.env.PLAYS || '').split(';').map((s) => s.trim()).filter(Boolean).map((s) => { const [id, choice, flags] = s.split(':'); return { id, choice: Number(choice || 0), flags: (flags || '').split(',').filter(Boolean).map((f) => f.split('=')) }; });
if (!plays.length) { console.log('PASSED: no PLAYS given, nothing to do'); process.exit(0); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = await serve(0), port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const [n, p] of plays.entries()) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, hasTouch: true }), page = await ctx.newPage(), errors = [], t0 = Date.now();
  page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const status = () => page.evaluate(() => window.__preview.game.autopilot().status());
  let st = {}, k = 0, last = null; const seen = [];
  const shot = async (tag) => {
    if (!PICS) return;
    try {
      await page.evaluate(() => { const a = window.__preview.game.autopilot(); a.pause(true); a.render(3); });
      const f0 = await page.evaluate(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + 3, { timeout: 60000 });
      await page.screenshot({ path: path.join(OUT, `${p.id}_${n}_${String(k++).padStart(2, '0')}_${tag}.jpg`), type: 'jpeg', quality: 70 });
    } catch (e) { errors.push('picture: ' + String(e).slice(0, 160)); } finally { await page.evaluate(() => window.__preview.game.autopilot().pause(false)).catch(() => {}); }
  };
  try {
    await page.goto(`http://127.0.0.1:${port}/?q=low&mission=${p.id}&autopilot=1&apchoice=${p.choice}${process.env.LANG2 === 'hi' ? '&lang=hi' : ''}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 240000 });
    await page.evaluate((fl) => { const g = window.__preview.game; for (const [f, v] of fl) g.flags.set(f, v === 'true' ? true : v === 'false' ? false : v); g.autopilot({ simPerFrame: 0.35 }); }, p.flags);
    for (;;) {
      st = await status();
      if (st.stage && st.stage !== last) { last = st.stage; seen.push(last); await page.evaluate(() => window.__preview.game.autopilot({ simPerFrame: 0.35 })); await sleep(1500); await shot(last); await page.evaluate(() => window.__preview.game.autopilot({ simPerFrame: 1.2 })); }
      if (['passed', 'failed', 'softlock'].includes(st.status) || errors.some((e) => !e.startsWith('picture')) || Date.now() - t0 > LIMIT) break;
      await sleep(350);
    }
    await shot('end_' + st.status);
  } catch (e) { errors.push(String(e && e.message || e).slice(0, 300)); }
  const ok = st.status === 'passed' && !errors.length; if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'FAIL '} ${p.id} (answer ${p.choice}${p.flags.length ? ', ' + p.flags.map((f) => f.join('=')).join(' ') : ''}): ${st.status} in ${Math.round((Date.now() - t0) / 1000)} s; stages ${seen.join(' > ')}${ok ? '' : ` | at ${st.stage}: ${st.why || ''} | fails ${JSON.stringify(st.fails || []).slice(0, 300)} | ${errors.join(' | ')}`}`);
  if (st.gaps) console.log(`      result ${JSON.stringify(st.result || {}).slice(0, 400)}`);
  await ctx.close().catch(() => {});
}
await browser.close(); server.close?.();
console.log(bad ? `FAILED: ${bad} of ${plays.length} plays` : `PASSED: ${plays.length} plays`); process.exit(bad ? 1 : 0);
