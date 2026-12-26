// What does a crowd do?  Every group of onlookers of every mission has the act that belongs to what happens there: it cheers at a
// feast, a race, a contest, a wedding, a welcome, a victory, and nowhere else.  They all threw their arms up, as the soldier beside
// Bhishma's bed of arrows did the whole night.  A crowd that is new here must be written down with the act it is meant to have.
//      node preview/test_crowds.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { roleOf, crowdAct, stageWords } from './src/game/acting_rules.js';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game/missions'), LOOK = 'idle';
const WANT = {
  // a feast, a race, a contest, a wedding, a welcome, a victory
  'ch02_crowd_guard/crowd': 'cheer', 'ch02_race_for_anga/crowd': 'cheer', 'ch04_escort_to_varanavata/welcomers': 'cheer', 'ch04_escort_to_varanavata/welcomers_w': 'cheer', 'ch06_a_bride_comes_to_hastinapura/crowd': 'cheer',
  'ch07_prep_gate_servant/pit_crowd': 'cheer', 'ch08_the_treasure_home/crowd_men': 'cheer', 'ch08_the_treasure_home/crowd_women': 'cheer', 'ch09_gates_of_the_rajasuya/gate_crowd': 'cheer', 'ch12_the_blood_on_the_dice/crowd': 'cheer',
  'ch12_the_festival_of_brahma/crowd': 'cheer', 'ch18_the_turning_of_the_sun/crowd': 'cheer', 'side_act_chariot_race/crowd': 'cheer', 'side_act_raivataka_road_race/fan_a': 'cheer', 'side_act_raivataka_road_race/fan_c': 'cheer', 'side_act_wrestling_bout/crowd': 'cheer',
  // grief, a duel to the death, bad news, a song
  'ch14_the_grandsires_secret_k/crowd': 'sad', 'ch14_the_grandsires_secret_p/crowd': 'sad', 'ch10_the_road_to_exile/followers': 'sad', 'ch14_the_news_at_night/crowd': 'listen', 'ch16_the_search_at_the_lake_p/crowd': 'listen', 'ch16_the_sunken_wheel/watching_armies': 'listen', 'side_w_singing_suta/crowd': 'listen',
  // a danger; pushing at a door
  'ch08_the_elephant_king/villagers': 'afraid', 'ch17_the_jewel_p/villagers': 'afraid', 'ch09_the_first_honour/obj_chedi_crowd': 'urgent', 'ch10_the_doorkeeper/obj_city_crowd': 'urgent',
  // they look on and talk a little
  'ch03_karnas_charge/citizens': LOOK, 'ch04_the_cart_for_baka/villagers': LOOK, 'ch06_warn_the_naga_village/villagers': LOOK, 'ch07_deed_captive_kings_scout/market_crowd': LOOK, 'ch11_karnas_conquest/villagers': LOOK, 'ch13_deed_envoys_road/crowd': LOOK,
  'ch13_the_envoys_road_k/ferry_crowd': LOOK, 'ch18_the_white_horse/villagers': LOOK, 'side_w_dead_mans_bundle/talker': LOOK, 'side_w_midwife/neighbours': LOOK,
};
let bad = 0, n = 0; const fail = (t) => { bad++; console.log('FAIL ' + t); }, seen = new Set();
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) { const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  for (const s of d.stages || []) { const go = (o) => { if (Array.isArray(o)) return o.forEach(go); if (!o || typeof o !== 'object') return; Object.values(o).forEach(go);
    if (o.do !== 'spawn_npc') return; const r = roleOf(o.model, o.id, o.npc), act = r.crowd ? crowdAct(`${o.model} ${o.id} ${o.location}`, stageWords(d, s.id)) : r.act, key = `${d.id}/${o.id}`; if (!r.crowd && act !== 'cheer' && !WANT[key]) return;
    n++; seen.add(key); if (process.env.LIST) console.log([key, s.id, o.location, act].join(' | ')); if (!WANT[key]) fail(`${key} (${s.id}, ${o.location}): a crowd that nobody wrote down here; the rule says ${act}`); else if (act !== WANT[key]) fail(`${key} (${s.id}, ${o.location}): ${act}, wanted: ${WANT[key]}`); }; go(s); } }
for (const k of Object.keys(WANT)) if (!seen.has(k)) fail(`${k} is no crowd of the missions any more: take it off the list`);
if (n < 30) fail(`only ${n} crowds asked`);
console.log(bad ? `FAILED: ${bad} of ${n} crowds` : `PASSED: ${n} crowds`); process.exit(bad ? 1 : 0);
