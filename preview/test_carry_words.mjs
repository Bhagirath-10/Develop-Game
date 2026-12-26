// "Carry the driver to the healers": and somebody is on his shoulder.  The driver of the elephants was to be carried by params.carry_on_back, which no
// code reads: the hero walked to the healers alone, the goal was done and the medal given.  So, over all missions, without a browser:
//   1. a word of a carry goal (every param of a deliver goal; carry…, lift…, …on_back of any goal) is read by the page's code;
//   2. a deliver goal whose target is a person of the mission says carry: true, or he is one who walks along;
//   3. who is to be carried lies there (bearing.js), or is hurt, before the goal begins.
//   node preview/test_carry_words.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { LYING } from './src/game/bearing.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'), files = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name.endsWith('.js')) files.push(p); } })(path.join(HERE, 'src'));
const CODE = files.map((f) => fs.readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '')).join('\n'), COUNTS = fs.readFileSync(path.join(HERE, 'src/game/tallies.js'), 'utf8'), known = new Map();
const read = (k) => { if (!known.has(k)) known.set(k, new RegExp(`['"]${k}['"]|\\.${k}\\b|[{,]\\s*${k}\\s*[,}=]`).test(CODE) || new RegExp(`^\\s*${k}: \\{`, 'm').test(COUNTS)); return known.get(k); };
const CARRY = /^(carry|carried|lift|bear)(_|$)|_on_back$|_shoulder$/, LEFT = {
  'ch04_prep_digging_tools/carry/carry_out/noise_meter': 'he walks past nobody who listens; the words ask him to walk, nothing is lost by a run',
  'ch07_timber_for_the_hall/the_mace/carry_mace/rhythm': 'the step is counted by misstep_counter',
  'ch10_the_jackal_in_the_fire_house/fresh_wrap/give_wrap/deadline_flag': 'nothing sets the flag, so he can never be too late',
  'ch12_prep_chariot_wheels/supplies/pins/collect_item': 'the goal stands at the smith\'s own place',
  'ch12_prep_chariot_wheels/supplies/oil/collect_item': 'the goal stands at the shop\'s own place',
  'ch12_prep_chariot_wheels/supplies/oil/pay_krishnala': 'the oil costs him nothing',
  'ch14_the_eighth_day_p/the_turn/body/carry_with': 'the litter comes behind him, and the goal is done when it arrives',
  'ch14_the_first_morning_p/the_turn/prince/carry_with': 'the litter comes behind him with its bearers, and the goal is done when it arrives',
  'ch15_karna_takes_the_field/driver_down/carry_driver/carried_on_chariot': 'the driver goes along with him, and the goal is done when he arrives',
  'ch16_the_arrow_carrier_k/carry/runs/moving_target': 'the chariot stands',
  'ch16_the_arrow_carrier_p/carry/runs/shield_up_bonus': 'nothing is promised by the words',
  'ch17_prep_the_sleeping_watch/p_find_men/post/escort_count': 'the four walk with him by the goal before',
};
const used = new Set(); let bad = 0, goals = 0, words = 0, borne = 0; const fail = (t) => { bad++; console.log('FAIL ' + t); };
if (!read('carry') || read('carry_on_back')) fail('the look at the code sees nothing (carry is read, carry_on_back is not)');
for (const f of fs.readdirSync(DIR).sort()) if (f.endsWith('.json')) {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), who = [];
  for (const s of m.stages || []) {
    for (const a of s.on_enter || []) if (a.do === 'spawn_npc') who.push(a);
    for (const o of s.objectives || []) {
      const at = `${m.id}/${s.id}/${o.id}`, P = o.params || {}, en = (o.hud || {}).en, mine = Object.keys(P).filter((k) => o.type === 'deliver' || CARRY.test(k)); if (!mine.length && o.type !== 'deliver') continue; goals++;
      for (const k of mine) { words++; if (read(k)) continue; const n = `${at}/${k}`; if (LEFT[n]) used.add(n); else fail(`${n}: no code reads this word (${en})`); }
      if (o.type !== 'deliver') continue; const x = who.filter((a) => [a.id, a.npc].includes(o.target)), one = x[x.length - 1]; if (P.carry && !String(o.target).startsWith('npc_') && !one) continue;          // (a thing, or somebody the page puts there)
      if (!one || P.item || P.items || P.deliver_to || P.collect_item) continue;          // (to a person: a thing is brought to him)
      if (!P.carry) { if (!/follow|escort/.test(one.task || '') && !(m.stages || []).some((q) => (q.on_enter || []).some((a) => a.do === 'set_npc_task' && [one.id, one.npc].includes(a.id) && /follow/.test(a.task)))) fail(`${at}: ${o.target} is a person, and nobody carries or leads him (${en})`); continue; }
      borne++; if (!x.some((a) => LYING.test(a.model || '') || /wounded|hurt/.test(a.model || ''))) { const n = `${at}/lies`; if (LEFT[n]) used.add(n); else fail(`${at}: ${o.target} (${one.model}) is to be carried and stands there`); }
    }
  }
}
for (const n of Object.keys(LEFT)) if (!used.has(n)) fail(`${n} is on the list of what is left, and it is no fault any more`);
if (goals < 60 || borne < 10) fail(`only ${goals} goals and ${borne} who are carried were looked at`);
console.log(bad ? `FAILED: ${bad}` : `PASSED: ${words} words of ${goals} goals are read by the code, ${borne} people who are carried lie there, ${used.size} left by name`); process.exit(bad ? 1 : 0);
