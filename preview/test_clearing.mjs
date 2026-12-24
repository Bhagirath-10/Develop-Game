// A slow phone: the houses on a story place's open ground are not taken off for a long time (land/land.js clearTile,
// ?slowclear=600: so many seconds of the game after the piece of the town came in).  The missions that begin on such ground
// are won all the same by the honest player: what they need is never left in a house or a stall (game/settled.js).  Found
// with it: the jars at the storehouse, a car at the stables and the princes' carts stood in walls, and nobody could get to them.
// Ten minutes is longer than a mission: these two are won with the houses standing to the end.  The mule car is held for two
// minutes: the storehouse stands among houses, and only the clearing opens the way in, so with ten minutes the test asked for a
// way that is not there.  He comes there about 50 s after the mission's start, on the same piece of the town, meets the houses, and
// has to go on by himself when they are gone.  (He did not: he stood against a wall and the way out was not found, ways_tile.js exit.)
//   node test_clearing.mjs        CLEARING_S=600  how long, for all       CLEARING_ONLY=ch04_horses_for,...
import { spawnSync } from 'node:child_process';
const E = process.env, HELD = { ch04_horses_for_varanavata: 600, ch04_escort_to_varanavata: 600, ch04_purochanas_mule_car: 120 };
const all = Object.keys(HELD).filter((id) => !E.CLEARING_ONLY || E.CLEARING_ONLY.split(',').some((p) => id.startsWith(p))), by = new Map();
if (!all.length) { console.log('FAIL no such mission here:', E.CLEARING_ONLY); process.exit(1); }
for (const id of all) { const s = E.CLEARING_S || String(HELD[id]); by.set(s, [...(by.get(s) || []), id]); }
let bad = 0;
for (const [s, ids] of by) {
  console.log(`the houses stay for ${s} s: ${ids.join(', ')}`);
  const r = spawnSync(process.execPath, ['test_review1.mjs'], { cwd: import.meta.dirname, stdio: 'inherit', env: { ...E, REVIEW_PARTS: 'clock', REVIEW_CH: E.REVIEW_CH || '4', REVIEW_ONLY: ids.join(','), REVIEW_SLOWCLEAR: s, REVIEW_MIN: E.REVIEW_MIN || '20' } });
  if (r.status !== 0) bad++;
}
console.log(bad ? `FAILED ${bad} of ${by.size} rounds` : 'PASSED'); process.exit(bad ? 1 : 0);
