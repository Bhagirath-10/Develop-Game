// Who hides keeps his name until the moment that tells it (src/game/disguise.js).   node preview/test_disguise.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { disguised, HIDDEN } from './src/game/disguise.js';
const M = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'missions'); let bad = 0, n = 0;
const is = (what, got, want) => { n++; if (got !== want) { bad++; console.log(`FAIL ${what}: ${got}, wanted ${want}`); } };
const load = (id) => JSON.parse(fs.readFileSync(path.join(M, id + '.json')));
const convs = (d) => { const x = d.dialogue.conversations || d.dialogue; return Array.isArray(x) ? x : Object.entries(x).map(([id, c]) => ({ id, ...c })); };
// every place, person and talk of the table is in its mission
for (const [id, H] of Object.entries(HIDDEN)) {
  const d = load(id), text = JSON.stringify(d);
  for (const w of Object.keys(H.until || {})) if (w !== '*') is(`${id}: ${w} is in it`, text.includes(`"${w}"`), true);
  for (const [s, c, l] of Object.values(H.until || {})) { is(`${id}: stage ${s}`, d.stages.some((x) => x.id === s), true); if (c) is(`${id}: talk ${c} has the line`, convs(d).find((x) => x.id === c)?.lines.length > l, true); }
}
const at = (mission, stage, talk = null, line = 0) => ({ mission, stage, stages: load(mission).stages.map((s) => s.id), talk, line });
const name = (id, c) => disguised(id, c)?.en || null;
is('no mission', name('npc_arjuna', null), null);
is('chapter 14', name('npc_arjuna', at('ch14_the_first_morning_p', load('ch14_the_first_morning_p').stages[0].id)), null);
is('the cook', name('npc_bhima', at('ch12_the_queens_brother', 'herbs')), 'Ballava'); is('the maid', name('npc_draupadi', at('ch12_thirteen_days', 'kitchen')), 'Malini');
is('the king', name('npc_virata', at('ch12_the_blood_on_the_dice', 'the_dice')), null); is('the northern raid', name('npc_arjuna', at('ch12_the_northern_raid', 'karna_fight')), null);
const S = (l) => at('ch12_the_cattle_raid', 'the_shami', 'c_shami', l);
is('the shami tree, first line', name('npc_arjuna', S(0)), 'Brihannala'); is('he says who he is', name('npc_arjuna', S(2)), null); is('after the talk', name('npc_arjuna', at('ch12_the_cattle_raid', 'the_shami')), null);
is('retry from before', name('npc_arjuna', at('ch12_the_cattle_raid', 'the_prince')), 'Brihannala'); is('and the tree again', name('npc_arjuna', S(0)), 'Brihannala');
const B = 'ch12_the_blood_on_the_dice';
is('dice', name('npc_yudhishthira', at(B, 'the_dice')), 'Kanka'); is('third day', name('npc_draupadi', at(B, 'third_day')), null); is('on the thrones, before', name('npc_bhima', at(B, 'thrones', 'c_reveal', 0)), 'Ballava'); is('told', name('npc_bhima', at(B, 'thrones', 'c_reveal', 1)), null); is('told, another', name('npc_nakula', at(B, 'thrones')), null);
is('the bow', name('npc_arjuna', at('ch05_the_bow_contest', 'the_contest')), 'Young brahmin'); is('the alms', name('npc_bhima', at('ch05_the_potters_guests', 'watch_alms')), null); is('the market', name('npc_bhima', at('ch05_the_potters_guests', 'follow_bhima')), 'Big brahmin');
console.log(bad ? `DISGUISE: ${bad} of ${n} FAILED` : `PASSED: ${n} names`); process.exit(bad ? 1 : 0);
