// Who loses twice at the same checkpoint is hurt a little less (src/game/mercy.js), but never on Hard, and only until the next
// checkpoint.  And in a stage whose first goal is no fight, a troop of a later "defeat" goal does not strike before that goal's turn
// (ch15_the_elephant_screen_p: twelve guards killed him while he was told to rally the men).      node test_mercy.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const { mercy, lostHere } = await import('./src/game/mercy.js'); let bad = 0; const check = (w, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${w} ${more}`); };
check('no loss and one loss: the full blow', mercy(0) === 1 && mercy(1) === 1 && mercy(undefined) === 1); check('two losses 0.75, three and more 0.6', mercy(2) === 0.75 && mercy(3) === 0.6 && mercy(9) === 0.6); check('Hard: always the full blow', [0, 2, 3, 9].every((n) => mercy(n, true) === 1));
const log = { failsAt: (id, st) => (id === 'm' && st === 'b' ? 3 : 0) }; check('counted from the checkpoint', lostHere({ log }, { def: { id: 'm', start_stage: 'a' }, checkpointStage: 'b' }) === 3 && lostHere({ log }, { def: { id: 'm', start_stage: 'a' } }) === 0 && lostHere(null, null) === 0);
check('systems.js: every hurt of the hero goes through it', /this\.heroHp -= amount \* mercy\(lostHere\(/.test(fs.readFileSync('src/game/systems.js', 'utf8')));
// the troops: eight or more men set on him on entering, while the first goal is a talk, a gathering or a delivery on the spot
const QUIET = /^(talk_to|collect|use_item|interact|craft)$/, dir = '../game/missions'; let n = 0; const list = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) for (const s of JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')).stages || []) {
  const o = (s.objectives || []).filter((x) => !x.optional), later = o.findIndex((x) => x.type === 'defeat'); if (later < 1 || !QUIET.test(o[0].type)) continue; n++;
  for (const e of s.on_enter || []) if (e.do === 'spawn_npc' && e.task === 'fight_player' && /_x([89]|\d\d)$/.test(e.model || '')) list.push(`${f} ${s.id} ${e.id}`); }
check(`${n} stages with a quiet goal before a fight: no troop strikes before its turn`, n > 0 && !list.length, list.join(', '));
console.log(bad ? `MERCY: FAILED (${bad})` : 'MERCY: OK'); process.exit(bad ? 1 : 0);
