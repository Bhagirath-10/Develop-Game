// The picture never opens on a house that is just being taken off a story place's ground (land/land.js clearTile), and it
// never stays dark: where the page starts, after a jump into a place (a Retry, a checkpoint: game.js placeHero), after a
// loaded save.  Once as the machine is, once with the clearing held back for ten minutes (?slowclear=600): then it opens
// after about 3 s all the same.  Real frames and real seconds, a phone's view; pictures in out/dark.
//   node test_dark.mjs      (after: npm run build)   DARK_HOLD=0,600   DARK_AT=9.262,9.122 (Karna's house)
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'dark'); fs.mkdirSync(OUT, { recursive: true }); const E = process.env, AT = (E.DARK_AT || '9.262,9.122').split(',').map(Number);
// the dark waits 3 s for the houses (systems.js CLEAR_WAIT_S), and in the dark 60 ms of the work are done a frame.  A slow phone draws
// 5 frames a second or more, so it does 15 portions in that time.  GitHub's machine draws about one a second: 3 portions, and the
// houses still stood, which no phone would show.  Where a frame takes longer than 0.2 s it is counted in portions, not in seconds
const PHONE_FRAMES = 15;
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(d)}`); };
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const hold of (E.DARK_HOLD || '0,600').split(',')) {
  const page = await (await b.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })).newPage(); page.setDefaultTimeout(400000); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&skipintro=1&encounters=0&dynres=0${hold === '0' ? '' : `&slowclear=${hold}`}`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 100 });
  const near = () => page.evaluate(() => { const g = window.__preview.game._game; return g.clearingNear(g.heroF0(), 25); }), pic = (n) => page.screenshot({ path: path.join(OUT, `${hold}_${n}.jpg`), type: 'jpeg', quality: 75 }), slow = hold !== '0';
  check(`hold ${hold}: the page opens on cleared ground`, slow || !(await near()), { still_clearing: await near() }); await pic('start');
  // a jump into the place, as a Retry makes it
  const j = await page.evaluate(async ([x, y]) => {
    const g = window.__preview.game._game, f = g.fadeEl, frame = () => new Promise((r) => requestAnimationFrame(r)); if (g.sys.dark) while (g.sys.dark) await frame(); const w0 = g.clearingNear(g.kmToF0({ x, y })); const t0 = performance.now(), q = g.onGround(g.free(g.kmToF0({ x, y }), 8, 0.6)); g.placeHero(q, 0);
    const dark = !!g.sys.dark, at0 = f && f.classList.contains('on'); let n = 0, long = 0; while (g.sys.dark && performance.now() - t0 < 60000) { const f0 = performance.now(); await frame(); long = Math.max(long, performance.now() - f0); n++; } const s = Math.round(performance.now() - t0) / 1000, still = g.clearingNear(g.heroF0()), L = g.world.land;
    // (how many frames of the dark the work needs in all: what is left is done on in the same portions)
    let all = n; while (still && !L.holdS && g.clearingNear(g.heroF0()) && all < 60) { L.hurry(); await frame(); all++; } return { needed: w0, dark, fade: at0, s, frames: n, longest_frame_s: Math.round(long) / 1000, still, frames_to_clear: all };
  }, AT);
  check(`hold ${hold}: after a jump it is dark while houses go, and never long`, j.dark === j.needed && j.s < Math.max(6, 3.6 + 3 * j.longest_frame_s) && (slow || !j.still || (j.longest_frame_s > 0.2 && j.frames_to_clear <= PHONE_FRAMES)), j); await page.waitForTimeout(400); await pic('jump');
  // a save made there, loaded on a new page
  await page.evaluate(() => window.__preview.ui.saveTo('manual_1')); await page.reload(); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 100 });
  const l = await page.evaluate(async () => { const P = window.__preview, t0 = performance.now(); await P.ui.loadSlot('manual_1'); const g = P.game._game, frame = () => new Promise((r) => requestAnimationFrame(r)); while (P.ui.mode() !== 'play' && performance.now() - t0 < 90000) await frame(); const k = g.f0ToKm(g.heroF0()); return { s: Math.round((performance.now() - t0) / 100) / 10, at: [+k.x.toFixed(3), +k.y.toFixed(3)], still: g.clearingNear(g.heroF0()), last: P.ui.lastLoad() && P.ui.lastLoad().ok }; });
  check(`hold ${hold}: a loaded save opens on cleared ground, or at the latest a few seconds later`, Math.hypot(l.at[0] - AT[0], l.at[1] - AT[1]) < 0.03 && (slow ? l.s < 60 : !l.still), l); await page.waitForTimeout(300); await pic('save');
  check(`hold ${hold}: no page errors`, !errs.length, errs); await page.close();
}
await b.close(); s.close(); console.log(bad ? `DARK: ${bad} FAILED` : 'DARK: ALL PASSED'); process.exit(bad ? 1 : 0);
