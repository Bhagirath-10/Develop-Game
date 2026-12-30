// Everybody's hair is on the simple body for far away too: Champa's and Radha's is 15 cm, and "nothing under 16 cm" left them bald on a phone.
//   node test_hair_far.mjs          picture: out/hair_far/women.png
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url), playwright = require('playwright'), OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out/hair_far'); fs.mkdirSync(OUT, { recursive: true });
const server = await serve(0), browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
const page = await ctx.newPage(), errs = []; page.setDefaultTimeout(420000); page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=2&aa=1&hd=1&title=0&events=0&townlife=0&auto=0`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { polling: 500 });
await page.waitForFunction(() => !window.__preview.streaming && window.__preview.game && window.__preview.game._game, null, { polling: 500 });
const E = (f, a) => page.evaluate(f, a), drawn = async (k) => { const d = await E(() => window.__preview.drawn); await page.waitForFunction((x) => window.__preview.drawn >= x, d + k); };
await E(() => { const P = window.__preview; P.ui && P.ui.skipToPlay(); P.setTime(1); P.setView('follow'); }); await drawn(6);
// every person of the page, loaded as the game does it; the two whose heads are the smallest first
const all = await E(() => { const first = ['town_vendor_champa', 'radha', 'draupadi']; const l = window.__preview.game._game.c.manifest.characters.filter((c) => c.glb).map((c) => c.id); return [...first.filter((x) => l.includes(x)), ...l.filter((x) => !first.includes(x))]; });
const a = []; for (const id of all) a.push(await E(async (m) => { const C = window.__preview.game._game.c, c = C.manifest.characters.find((x) => x.id === m); let r; try { r = await C.loadCharacter(C.base + c.glb, c.colours); } catch (e) { return [m, 'not loaded: ' + e.message]; } const g = r.far && r.far.mesh.geometry.userData; return [m, !g ? 'no far body' : g.bald ? 'BALD' : g.runs.some((q) => /^hair_?cap/i.test(q.mat)) ? 'hair' : 'no cap']; }, id));
await page.screenshot({ path: path.join(OUT, 'women.png') });
let bad = 0; const check = (what, ok, x) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(x)}`); };
check('nobody is bald from far away who has hair from near', a.filter((x) => x[1] === 'hair').length >= 3 && a[0][1] === 'hair' && !a.some((x) => x[1] === 'BALD'), { people: a.length, with_a_cap: a.filter((x) => x[1] === 'hair').length, bald: a.filter((x) => x[1] === 'BALD').map((x) => x[0]), others: a.filter((x) => /^no/.test(x[1])).length, first: a.slice(0, 3) }); check('no page error', !errs.length, errs.slice(0, 3));
await browser.close(); server.close(); console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
