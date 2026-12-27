// A phone keeps the phone graphics however fast it is.  It was lifted to "low" (a tier of computers) once it kept 57 frames a second without
// the cap, and there one scene is 2.1 million triangles in 235 draws, without a cap and without the steps down by heat.  A computer that is too
// slow still goes down, one tier at a time.  No browser.   node preview/test_phone_stays.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { FpsGovernor, TIERS } from './src/render/quality.js';
let bad = 0; const check = (t, ok, x) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${t}${ok || x === undefined ? '' : ' ' + JSON.stringify(x)}`); if (!ok) bad++; };
// seconds of play at so many frames a second; the tier moves as main.js moves it
const play = (tier, fps, seconds) => { const log = []; let now = tier; const g = new FpsGovernor((t) => { log.push(t); now = t; }); for (let i = 0; i < fps * seconds; i++) g.update(1 / fps, now); return { now, log }; };
for (const fps of [30, 58, 60, 90, 120]) { const r = play('phone', fps, 300); check(`a phone that draws ${fps} frames a second for five minutes stays at the phone graphics`, r.now === 'phone' && !r.log.length, r); }
{ const r = play('phone', 15, 300); check('a phone that is too slow stays there too (its own steps go down: StepWatch)', r.now === 'phone' && !r.log.length, r); }
{ const r = play('high', 15, 300); check('a computer that is too slow goes down one tier at a time', r.log.slice(0, 2).join() === 'medium,low', r); }
{ const r = play('medium', 40, 300); check('one that is fast enough stays where it is', r.now === 'medium' && !r.log.length, r); }
check('the phone graphics have a frame cap of 30, the others have none', TIERS.phone.fpsCap === 30 && !TIERS.low.fpsCap, [TIERS.phone.fpsCap, TIERS.low.fpsCap]);
{ const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'src/main.js'), 'utf8'), asks = src.match(/setQuality\([^)]*\)/g) || []; check('on a phone the page itself asks for no other tier than phone', /if \(RQ\.phone\) \{\s*if \(looks\.tier !== 'phone'\) setQuality\('phone'\);/.test(src) && asks.length > 0, asks); }
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
