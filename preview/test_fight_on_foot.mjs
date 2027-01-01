// On a chariot nobody can strike, draw or roll (player/hero.js: its buttons are the reins; on a horse he strikes and shoots, in a
// boat he stands on his feet).  So wherever men attack the player while he may sit on a chariot, he steps down (fight_on_foot.js), or
// the stage is a drive: he goes on, a warrior shoots for him, or he may step down himself.  Every stage of every mission is walked
// through with the game's own rule; prints the table of these stages.  Node only:   node preview/test_fight_on_foot.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { stepDownForFight, holdsOnFoot } from './src/game/fight_on_foot.js';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game/missions'), P = (o) => o.params || {};
const WHEELS = (o) => o.type === 'drive_chariot' || (o.type === 'race' && !P(o).on_foot && !P(o).mount && !P(o).mounted) || !!P(o).by_chariot || (typeof P(o).vehicle === 'string' && o.type !== 'go_to');
// a drive with foes, and why he stays up there: looked at one by one; a new one has to be looked at too
const DRIVES = {
  'ch03_karnas_charge/the_streets': 'he hands Karna arrows from the car', 'ch03_karnas_charge/chase': 'he drives away from them',
  'ch07_the_freed_kings/valley_road': 'he drives the three kings away from two chariots; the arrows are rings on the road, he steers round them',
  'ch11_karnas_conquest/the_ford': 'he drives Karna to the water; at the water the fight begins and he steps down',
  'ch11_the_cattle_expedition/battle': 'Karna shoots from the car', 'ch12_the_cattle_raid/the_slingers': 'he keeps moving with Karna behind him',
  'ch16_shalya_takes_the_reins/best_hour': "Karna's son shoots from the car",
  'ch15_karna_takes_the_field/resupply': 'he drives arrows past the archers',
  'ch18_the_son_at_manipura/the_battle': 'the warrior shoots from the car', 'side_w_horse_trader/the_road': 'the wolves come on his way; he may step down (Get off)',
  'side_w_singing_suta/the_road': 'robbers on his way, a goal he may leave: he drives on or steps down', };
let bad = 0, steps = 0; const used = new Set(), fail = (t) => { bad++; console.log('FAIL ' + t); };
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), S = new Map(m.stages.map((s) => [s.id, s])), car = new Map();
  const foesOf = (s) => (s.on_enter || []).some((a) => a.task === 'fight_player') || s.objectives.some((o) => P(o).attackers || (o.type === 'defeat' && !o.optional && !P(o).on_cart));          // (on_cart: he shakes them off with the reins, cart_thief.js)
  const walk = (id, on) => {          // (is he perhaps on the car when the stage begins)
    const s = S.get(id); if (!s || (car.has(id) && (car.get(id) || !on))) return; car.set(id, on);
    let up = on || s.objectives.some(WHEELS), down = false; const g = { c: { heroControls: { mount: { get driving() { return up; }, leaveChariot() { up = false; down = true; return true; } } } } };
    const drives = s.objectives.some((o) => o.type === 'drive_chariot' || o.type === 'race');
    for (const o of s.objectives) if (o.type === 'defeat' || holdsOnFoot(o, s)) { stepDownForFight(g, o, s); if (drives) stepDownForFight(g, o, s, true); }
    if ((on || s.objectives.some(WHEELS)) && foesOf(s)) {
      const k = `${m.id}/${id}`; if (down && !(drives && s.objectives.every((o) => o.type !== 'defeat' || o.optional))) { steps++; console.log(`  steps down  ${k}`); } else if (DRIVES[k]) { used.add(k); console.log(`  drives on   ${k}: ${DRIVES[k]}`); }
      else fail(`${k}: he is attacked on his chariot, where he cannot strike, and nothing makes him step down`);
    }
    if (s.objectives.some((o) => P(o).on_foot || P(o).boat_ride)) up = false;
    for (const n of [s.next].flat()) walk(typeof n === 'string' ? n : n && n.goto, up);
  };
  walk(m.stages[0].id, false); for (const s of m.stages) if (!car.has(s.id)) walk(s.id, true);
  for (const s of m.stages) if (s.objectives.some((o) => P(o).boat_ride) && foesOf(s)) fail(`${m.id}/${s.id}: a fight in the stage in which he rows: to be looked at`);
}
for (const k of Object.keys(DRIVES)) if (!used.has(k)) fail(`${k} is written down here and is no such stage any more`);
if (steps < 20) fail(`only ${steps} fights in which he steps down`);
console.log(bad ? `FAILED ${bad}` : `PASSED: he steps down in ${steps}, drives on in ${used.size}`); process.exit(bad ? 1 : 0);
