// No frame a player sees is empty.  The canvas loses its picture when its size is set; when the page did that after the
// frame was drawn (the drawing size going down on a slow phone), that frame showed the bare page: a pale flash, once a
// whole picture of the opening.  Here the phone tier runs on a slow machine, the drawing size and the phone's step are
// changed, and after every frame the canvas must not have been emptied since it was drawn.
//   cd preview && npm run build && node test_blank.mjs       (SITE_DIR=<folder> for another built page)
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
let bad = 0; const check = (ok, what) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`); if (!ok) bad++; };
const server = await serve(0);
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true })).newPage();
page.setDefaultTimeout(600000);
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&dynres=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length));
await page.evaluate(() => {
  const P = window.__preview, L = P.three.look, cv = P.three.renderer.domElement, B = window.__blank = { frames: 0, empty: 0, sizes: 0, drawn: false };
  P.ui.skipToPlay && P.ui.skipToPlay();
  for (const k of ['width', 'height']) {
    const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, k);
    Object.defineProperty(cv, k, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); B.sizes++; if (B.drawn) B.late = true; } });
  }
  // the drawing size steps down every 12th frame, as on a phone that cannot keep up (this machine's own pace varies)
  const R = P.three.dynres; let k = 0; R.update = () => { if (++k % 12) return false; R.scale = R.scale > 0.8 ? 0.72 : 0.9; return true; };
  const draw = L.render.bind(L); L.render = (...a) => { draw(...a); B.drawn = true; B.late = false; };
  // (this one runs after the page's own frame callback, in the same frame, before the picture goes to the screen)
  const tick = () => { requestAnimationFrame(tick); if (B.drawn) { B.frames++; if (B.late) B.empty++; } B.drawn = B.late = false; };
  requestAnimationFrame(tick);
});
const n = Number(process.env.FRAMES || 60);
await page.waitForFunction((k) => window.__blank.frames >= k, n);
const a = await page.evaluate(() => ({ ...window.__blank, scale: window.__preview.quality().dynScale }));
check(a.sizes > 0, `the drawing size changed while it ran (${a.sizes} settings of the canvas, now ${a.scale})`);
check(a.empty === 0, `no empty frame in ${a.frames} (${a.empty} empty)`);
// a turned phone: a new window size
await page.setViewportSize({ width: 740, height: 360 });
await page.waitForFunction((k) => window.__blank.frames >= k, a.frames + 6);
const c = await page.evaluate(() => ({ ...window.__blank, w: window.__preview.three.renderer.domElement.clientWidth }));
check(c.empty === a.empty && c.w === 740, `none after a new window size (${c.empty - a.empty})`);
check(!errors.length, `no page error ${errors.slice(0, 3).join(' | ')}`);
await browser.close(); server.close(); process.exit(bad ? 1 : 0);
