// throwaway: how long the bodies of the town's people take to come in, in pictures, in real time and in the game's time
import path from 'node:path'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'zzbodies'); fs.mkdirSync(OUT, { recursive: true });
const server = await serve(0), port = server.address().port, FAST = process.env.FAST === '1';
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })).newPage(); page.setDefaultTimeout(300000);
page.on('pageerror', (e) => console.log('ERR ' + String(e).slice(0, 200)));
await page.route('**/assets/manifest.json', async (r) => { const x = await r.fetch(); const j = await x.json(); delete j.content; await r.fulfill({ response: x, json: j }); });
await page.goto(`http://127.0.0.1:${port}/?q=phone&city=on&encounters=0`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
const E = (f, a) => page.evaluate(f, a);
await E((fast) => { const P = window.__preview, c = P.game._game.c, r = c.renderer; window.__R0 = [P.frames, Math.round(performance.now())]; if (fast) { const own = r.render; r.render = function (s, cam) { if (cam === c.camera) return; return own.call(r, s, cam); }; }
  window.__see = []; const C = P.game._game.city, f = C.frame.bind(C); C.frame = (dt) => { f(dt); const l = window.__see, q = [C.live.length, C.slots.length, C.filling ? 1 : 0].join(); if (!l.length || l.at(-1)[3] !== q) l.push([P.frames, Math.round(performance.now()), +C.t.toFixed(2), q]); }; }, FAST);
const end = Date.now() + (+process.env.SECS || 400) * 1000;
for (;;) { const s = await E(() => window.__preview.city.state()); if (s.slots >= s.most && !s.loading || Date.now() > end) { console.log('end', JSON.stringify(s).slice(0, 400)); break; } await new Promise((r) => setTimeout(r, 1000)); }
const R = await E(() => ({ r0: window.__R0, bod: window.__bod, see: window.__see, now: [window.__preview.frames, Math.round(performance.now())], mode: window.__preview.ui && window.__preview.ui.mode }));
console.log('ready at', JSON.stringify(R.r0), 'end', JSON.stringify(R.now), R.mode);
for (const b of R.bod) { const d = (x, y) => (b[x] && b[y] ? `${b[y][0] - b[x][0]} pictures ${b[y][1] - b[x][1]} ms` : '-'); console.log(`${b.i} ${b.body}: begun picture ${b.go[0]} at ${b.go[1]} ms, game ${b.go[2]}; read ${d('go', 'read')}; cut ${d('read', 'cut')}; made ${d('cut', 'made')}; shaders ${d('made', 'warm')}; ALL ${d('go', 'warm')}, game ${b.warm ? (b.warm[2] - b.go[2]).toFixed(2) : '-'} s`); }
console.log('live, slots, filling:', R.see.map((x) => `${x[0]}/${x[1]}/${x[2]}s ${x[3]}`).join(' | '));
if (!FAST) await page.screenshot({ path: path.join(OUT, 'end.jpg'), type: 'jpeg' });
console.log('PASSED: numbers only'); await browser.close(); server.close?.(); process.exit(0);
