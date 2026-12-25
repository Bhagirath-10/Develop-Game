// A fault in one part of a step must not leave the player with a dead picture (src/game/go_on.js, main.js frame()).
// On the real page of a mission: game.update is made to throw in every step.  Then the picture must still be drawn, the
// hero must still walk with the stick, the pause menu must open and close, and the fault must still be told, once.
// Found before it: with somebody at the hero's side in the game's first step, everything stood still for good, with no word.
//   node preview/test_go_on.mjs        (after: npm run build)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'go_on'); fs.mkdirSync(OUT, { recursive: true });
const server = await serve(0), port = server.address().port, browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0; const check = (what, ok, more) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${more === undefined ? '' : JSON.stringify(more).slice(0, 600)}`); };
const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true }), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(120000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
try {
  await page.goto(`http://127.0.0.1:${port}/?q=low&free`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && window.__preview.ready); await page.waitForTimeout(3000);
  const at = () => page.evaluate(() => { const p = window.__preview, s = p.game._game.state; return { frames: p.frames, drawn: p.drawn, x: s.pos.x, z: s.pos.z, mode: p.ui.mode() }; });
  const own = errors.length; await page.evaluate(() => { const g = window.__preview.game._game; window.__was = 0; g.update = () => { window.__was++; throw new Error('go_on: a fault on purpose'); }; });
  const a = await at(); await page.keyboard.down('KeyW'); await page.waitForTimeout(6000); await page.keyboard.up('KeyW'); const b = await at(); await page.screenshot({ path: path.join(OUT, 'walks_on.jpg'), type: 'jpeg', quality: 80 });
  const threw = await page.evaluate(() => window.__was);
  check('the game was made to throw in every step', threw > 5, { threw });
  check('the picture is still drawn', b.frames > a.frames + 5 && b.drawn > a.drawn + 5, { a, b });
  check('the hero still walks', Math.hypot(b.x - a.x, b.z - a.z) > 1, { m: +Math.hypot(b.x - a.x, b.z - a.z).toFixed(1) });
  await page.keyboard.press('Escape'); await page.waitForTimeout(2500); const c = await at(); await page.screenshot({ path: path.join(OUT, 'pause.jpg'), type: 'jpeg', quality: 80 }); check('the pause menu opens', c.mode !== 'play', c.mode);
  await page.keyboard.press('Escape'); await page.waitForTimeout(2500); check('and closes', (await at()).mode === 'play', (await at()).mode);
  const told = errors.slice(own).filter((e) => /on purpose/.test(e)); check('the fault is told, once', told.length === 1, errors.slice(own));
} catch (e) { check('the test ran to its end', false, String(e).slice(0, 300)); }
await browser.close(); server.close(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
