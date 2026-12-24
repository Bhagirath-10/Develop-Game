// The opening scene of every mission: is the face of the one who speaks in the picture, not covered, not turned away?
// The robot plays each mission to its first scene with its own camera; every line of that scene is looked at (face_check.mjs),
// and the picture as it is drawn.  A mission whose first scene does not come in SCENE_TIME_S is listed, not passed over.
//   node test_faces.mjs                       MISSIONS=a,b or MISSIONS=side_* to choose; SHARD=3/12 the 3rd of 12 shards
// Env: SCENE_TIME_S (default 100, on GitHub 200), PICS=0 (no pictures), SIZE=800x360, NOWAIT=1 (the control: see face_check.mjs).
// Pictures: out/faces/<mission>.jpg.  Exit code 1 when a face is not seen or a scene did not come.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { watchFaces, drawnFault } from './face_check.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/faces'); fs.mkdirSync(OUT, { recursive: true });
const [SI, SN] = (process.env.SHARD || '1/1').split('/').map(Number), [VW, VH] = (process.env.SIZE || '800x360').split('x').map(Number);
const LIMIT = Number(process.env.SCENE_TIME_S || (process.env.CI ? 200 : 100)) * 1000, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MDIR = path.join(HERE, '../game/missions'), want = (process.env.MISSIONS || '*').split(',').map((s) => new RegExp('^' + s.trim().replace(/\*/g, '.*') + '$'));
const ids = fs.readdirSync(MDIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort().filter((id) => want.some((r) => r.test(id)))
  .filter((id) => (JSON.parse(fs.readFileSync(path.join(MDIR, id + '.json'), 'utf8')).dialogue || []).some((d) => d.kind === 'cutscene' && d.lines.some((l) => l.speaker && l.speaker !== 'narrator'))).filter((_, i) => i % SN === SI - 1);
const server = await serve(0), port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0, none = 0, lines = 0;
console.log(`${ids.length} missions with a scene`);
for (const id of ids) {
  const t0 = Date.now(), ctx = await browser.newContext({ viewport: { width: VW, height: VH }, hasTouch: true, isMobile: true }), page = await ctx.newPage(); page.setDefaultTimeout(120000);
  let out = 'no scene came', ok = false;
  try {
    await page.goto(`http://127.0.0.1:${port}/?q=low&mission=${id}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 240000 });
    await page.evaluate(() => { window.__preview.game.autopilot({ simPerFrame: 0.8 }); });
    await page.evaluate(watchFaces, { nowait: !!process.env.NOWAIT });
    let r = null, st = null;
    while (Date.now() - t0 < LIMIT) {
      [r, st] = await page.evaluate(() => [window.__faces, window.__preview.game.autopilot().status()]);
      if (r.ready || ['passed', 'failed', 'softlock'].includes(st.status)) break; await sleep(150);
    }
    if (r && r.ready) {
      await sleep(1000); const f0 = await page.evaluate(() => { window.__preview.game.autopilot().render(5); return window.__preview.frames; }); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + 4);
      const x = await drawnFault(page), all = [...r.bad, ...(x ? ['as drawn: ' + x] : [])]; lines += r.lines; ok = !all.length;
      out = `${r.ready}, ${r.lines} lines${ok ? '' : ': ' + all.join(' | ')}`;
      if (r.other.length) out += ` (note: ${[...new Set(r.other)].join('; ')})`;
      if (process.env.PICS !== '0') await page.screenshot({ path: path.join(OUT, id + '.jpg'), type: 'jpeg', quality: 70 });
    } else { none++; out = `no scene came (${st && st.status}, at ${st && st.stage}: ${st && st.why})`; }
  } catch (e) { out = String(e && e.message || e).slice(0, 300); }
  if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'FAIL '} ${id}: ${out} (${Math.round((Date.now() - t0) / 1000)} s)`);
  await ctx.close().catch(() => {});
}
await browser.close(); server.close?.();
console.log(bad ? `FAILED: ${bad} of ${ids.length} opening scenes (${none} did not come)` : `PASSED: ${ids.length} opening scenes, ${lines} lines, every face seen`); process.exit(bad ? 1 : 0);
