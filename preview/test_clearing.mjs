// A slow phone: the houses on a story place's open ground are not taken off for a long time (land/land.js clearTile,
// ?slowclear=600: so many seconds of the game after the piece of the town came in).  The missions that begin on such ground
// are won all the same by the honest player: what they need is never left in a house or a stall (game/settled.js).  Found
// with it: the jars at the storehouse, a car at the stables and the princes' carts stood in walls, and nobody could get to them.
// Ten minutes is longer than a mission: they are won with the houses drawn to the end.  Their walls go 20 s after the piece came
// in, whatever the phone does (land.js LATE_S); till then what is put there waits for its last look (settled.js).
//   node test_clearing.mjs        CLEARING_S=600  how long, for all       CLEARING_ONLY=ch04_horses_for,...
import { spawnSync } from 'node:child_process';
const E = process.env, HELD = { ch04_horses_for_varanavata: 600, ch04_escort_to_varanavata: 600, ch04_purochanas_mule_car: 120 };
const all = Object.keys(HELD).filter((id) => !E.CLEARING_ONLY || E.CLEARING_ONLY.split(',').some((p) => id.startsWith(p))), by = new Map();
if (!all.length) { console.log('FAIL no such mission here:', E.CLEARING_ONLY); process.exit(1); }
for (const id of all) { const s = E.CLEARING_S || String(HELD[id]); by.set(s, [...(by.get(s) || []), id]); }
let bad = 0;
// the rule itself: 20 s of the game after a piece of the town came in the walls on the open ground are gone, though the drawn
// houses are held for ten minutes (land.js LATE_S).  So nobody and nothing is ever stood in a yard between them for good: the
// court of the royal stables has one gap, a man wide, and Kunti's chariot stood in it
{
  const { createRequire } = await import('node:module'), { serve } = await import('./serve.mjs'), require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
  const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 640, height: 300 } }); page.setDefaultTimeout(300000);
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&slowclear=600&mission=ch04_horses_for_varanavata`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && window.__preview.game._game && window.__preview.ready);
    const r = await page.waitForFunction(() => { const w = window.__preview.game._game.world, L = w.land, T = [...w.tiles.entries()].filter(([, e]) => e.clearSteps || !e.cleared); if (!T.length || T.some(([, e]) => !e.cleared) && Math.min(...T.filter(([, e]) => !e.cleared).map(([, e]) => e.inAt)) + 45 > L.gt) return null; return T.map(([id, e]) => [id, e.cleared ? +(((e.clearSteps || {}).openS ?? -1)).toFixed(1) : 'still there']); }).then((h) => h.jsonValue());
    const ok = r.every(([, s]) => typeof s === 'number' && s < 35) && r.some(([, s]) => s >= 20); console.log(`${ok ? 'PASS' : 'FAIL'} the walls on the open ground are gone in time while the houses are held: ${JSON.stringify(r)} s after the piece came in`); if (!ok) bad++;
  } catch (e) { bad++; console.log('FAIL the walls on the open ground: ' + String(e).slice(0, 300)); }
  await browser.close(); server.close();
}
for (const [s, ids] of by) {
  console.log(`the houses stay for ${s} s: ${ids.join(', ')}`);
  const r = spawnSync(process.execPath, ['test_review1.mjs'], { cwd: import.meta.dirname, stdio: 'inherit', env: { ...E, REVIEW_PARTS: 'clock', REVIEW_CH: E.REVIEW_CH || '4', REVIEW_ONLY: ids.join(','), REVIEW_SLOWCLEAR: s, REVIEW_MIN: E.REVIEW_MIN || '20' } });
  if (r.status !== 0) bad++;
}
console.log(bad ? `FAILED ${bad} of ${by.size + 1} rounds` : 'PASSED'); process.exit(bad ? 1 : 0);
