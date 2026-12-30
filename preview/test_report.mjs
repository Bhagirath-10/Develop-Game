// The problem report on the real page (src/ui/report.js): an error, a stand-still and a sudden end are written down and
// are still there after a new start; the player's words, the copy and the file.   node preview/test_report.mjs  (after: npm run build)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'report'); fs.mkdirSync(OUT, { recursive: true });
const server = await serve(0), port = server.address().port, browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0; const check = (what, ok, more) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${more === undefined ? '' : JSON.stringify(more).slice(0, 700)}`); };
const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true });
const open = async () => { const p = await ctx.newPage(); p.setDefaultTimeout(150000); await p.goto(`http://127.0.0.1:${port}/?q=low&free`, { waitUntil: 'load' }); await p.waitForFunction(() => window.__preview && window.__preview.game && window.__preview.ready); return p; };
const counts = (p) => p.evaluate(() => window.__preview.report.counts());
try {
  const a = await open(); await a.waitForTimeout(1500);
  const c0 = await counts(a); check('nothing noted that is not so: no error, no sudden stop', c0.fault === 0 && c0.crash === 0, c0);
  await a.evaluate(() => { setTimeout(() => { const t = window.__preview.report.tick; t(1); }, 0); Promise.reject(new Error('a promise broken on purpose')); window.__preview.errors.push('tile t_99_99: 404'); }); await a.waitForTimeout(800);
  const f = await a.evaluate(() => window.__preview.report.d.faults); check('three different faults, each once, with where he was', f.length === 3 && f.every((x) => x.n === 1 && x.at && x.at.km), f);
  await a.evaluate(() => new Promise((r) => requestAnimationFrame(() => { const t = performance.now(); while (performance.now() - t < 2500); requestAnimationFrame(() => requestAnimationFrame(r)); }))); check('a picture that stands still 2.5 s', (await counts(a)).freeze >= 1, await counts(a));
  const b = await open(); const c1 = await counts(b); check('a new start: all of it is still there, and the end nobody asked for', c1.fault === 3 && c1.crash === 1, c1); await a.close();
  await b.bringToFront(); await b.keyboard.press('Escape'); await b.waitForSelector('[data-ui="report"]'); await b.evaluate(() => document.querySelector('[data-ui="report"]').scrollIntoView({ block: 'center' })); await b.screenshot({ path: path.join(OUT, '1_pause.png') });
  await b.tap('[data-ui="report"]'); await b.waitForSelector('[data-ui="report_note"]');
  check('the page opens without the keyboard: it waits for a tap on the box', await b.evaluate(() => document.activeElement !== document.querySelector('[data-ui="report_note"]'))); await b.tap('[data-ui="report_note"]');
  await b.keyboard.type('The horse stood in a wall. Map: Make it bigger please'); await b.keyboard.press('Enter'); await b.keyboard.type('m p j');
  const v = await b.evaluate(() => ({ v: document.querySelector('[data-ui="report_note"]').value, mode: window.__preview.ui.mode(), at: window.__preview.report.d.notes[0] })); check('typing goes into the box, not into the game', v.v === 'The horse stood in a wall. Map: Make it bigger please\nm p j' && v.mode === 'pause' && v.at && v.at.text === v.v, v);
  await b.screenshot({ path: path.join(OUT, '2_report.png') });
  const box = await b.evaluate(() => [...document.querySelectorAll('.rp button, .rp textarea')].map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.ui, Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; })); check('box and buttons are on an 800 x 360 screen, 44 px or more high', box.every(([, l, t, r, bt]) => l >= 0 && t >= 0 && r <= 800 && bt <= 360 && bt - t >= 44), box);
  await b.tap('[data-ui="report_copy"]'); await b.waitForSelector('.ui-modal'); const said = await b.textContent('.ui-modal p'), clip = await b.evaluate(() => navigator.clipboard.readText());
  check('Copy: the report is in the clipboard', /Copied/.test(said) && /bigger please/.test(clip) && /STOPPED BY ITSELF/.test(clip) && /app\.js:\d+:\d+/.test(clip), { said, clip: clip.slice(0, 300) }); fs.writeFileSync(path.join(OUT, 'report.txt'), clip);
  check('no address in it', !/127\.0\.0\.1/.test(clip)); await b.tap('.ui-modal [data-ui="modal_yes"]');
  const [d] = await Promise.all([b.waitForEvent('download'), b.tap('[data-ui="report_file"]')]); const file = fs.readFileSync(await d.path(), 'utf8'); check('To a file: the same words', /bigger please/.test(file) && /^rathayuga-report-/.test(d.suggestedFilename()), d.suggestedFilename());
  // the app's own way: what it is given
  const app = await b.evaluate(() => { let got = null; window.RathayugaFiles = { save: (n, t) => { got = [n, t]; return 'asked'; } }; document.querySelector('[data-ui="report_file"]').click(); window.__rathayugaFile('saved'); const m = document.querySelector('.ui-modal p').textContent; return { n: got[0], lines: JSON.parse(got[1]).report.length, m }; }); check('in the app: a .json file, and its word', /^rathayuga-report-.*\.json$/.test(app.n) && app.lines > 8 && /in the file/.test(app.m), app); await b.tap('.ui-modal [data-ui="modal_yes"]');
  await b.tap('[data-ui="report_clear"]'); await b.waitForSelector('.ui-modal'); await b.tap('.ui-modal [data-ui="modal_yes"]'); const e = await counts(b); check('Clear: all gone', Object.values(e).every((x) => !x), e);
  await b.keyboard.press('Escape'); await b.waitForTimeout(400);
  const back = await b.evaluate(() => window.__preview.ui.mode()); check('back in the pause menu', back === 'pause', back);
  // a thumb that scrolls the settings over a slider leaves it as it was (the button size went from 100 to 130, the volume too); a drag along it still sets it
  if (await b.evaluate(() => !document.querySelector('[data-ui="settings"]'))) { await b.tap('[data-ui="back"]'); await b.waitForSelector('[data-ui="settings"]'); }      // (the first Esc left the text box)
  await b.evaluate(() => { const e = document.querySelector('[data-ui="settings"]'); e.scrollIntoView({ block: 'center' }); }); await b.tap('[data-ui="settings"]'); await b.waitForSelector('[data-ui="set_touch_button_scale"] input'); await b.waitForTimeout(400);
  const cdp = await b.context().newCDPSession(b), size = () => b.evaluate(() => window.__preview.ui.settings().touch_button_scale), top = () => b.evaluate(() => document.querySelector('.p-body.set').scrollTop);
  const at = () => b.evaluate(() => { const e = document.querySelector('[data-ui="set_touch_button_scale"] input'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width * 0.75, y: r.top + r.height / 2, w: r.width }; });
  const drag = async (p, dx, dy) => { const f = (k) => [{ x: p.x + dx * k, y: p.y + dy * k, id: 7 }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: f(0) }); for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: f(i / 8) }); await b.waitForTimeout(30); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await b.waitForTimeout(500); };
  let p = await at(); const s0 = await size(), t0 = await top(); await drag(p, 1, -90); const s1 = await size(), t1 = await top();
  check('scrolling the settings with the thumb on a slider: the list moves, the setting does not', s1 === s0 && t1 > t0 + 20, { s0, s1, t0, t1 });
  p = await at(); await drag(p, -p.w * 0.6, 2); const s2 = await size(); check('a drag along the slider sets it', s2 < s0, { s0, s2 });
} catch (e) { check('the test ran to its end', false, String(e).slice(0, 500)); }
await browser.close(); server.close(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
