// A fight that is held out by a clock may end with men still on their feet.  What do they do in the stage after it?  Nobody may go on striking the
// player where the goal is no fight and no escape (he sits on his car, walks to a hall, says his words): they are sent away (task flee), given
// another task or taken out when the hold ends or the next stage begins.   node test_hold_left.mjs        (reads the mission files only)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'missions'), P = (o, k) => (o.params || {})[k];
const HOLD = /^(survive|defend|protect)$/, FIGHT = /^(defeat|survive|defend|protect)$/;
// where the men stay: mission/stage of the hold -> who, and why.  The rule: they are sent away where he cannot defend himself in the next stage (he
// drives without a weapon, carries, sits, has to stand still) and they stand within 60 m of where it takes him.  Another man than these fails.
const MEANT = {
  'ch03_karnas_charge/the_roofs': [['citizens', 'panchala_archers'], 'the way out of a city in arms: he has to get away before the gate shuts'],
  'ch07_prep_hill_paths/leopard': [['obj_leopard'], 'on foot, his hands free; it is its hill, and whether it was spared is counted by its wounds'],
  'ch14_the_grandsires_secret_k/day9': [['obj_left_raiders'], 'the way is cut to the tent, 500 m from them'],
  'ch15_ashvatthama_is_dead_k/dawn': [['obj_driver_hunters'], 'on foot in a battle; the way is cut to the horses, 570 m from them'],
  'ch15_ashvatthama_is_dead_p/elephant': [['obj_malava_mahout'], 'on foot in a battle; the way is cut, 130 m from him'],
  'ch15_outside_the_wheel_k/mace': [['obj_outrider'], 'on foot in a battle, his hands free'],
  'ch15_outside_the_wheel_p/outside': [['sindhu_archers'], 'a dash to a man they hold down: the arrows are the danger of it'],
  'ch15_the_elephant_screen_k/bhima': [['obj_axe_captain', 'pandava_archers'], 'a dash through the battle, on foot'],
  'ch16_the_arrow_carrier_k/cart_fire': [['pandava_skirmish'], 'a battle; the way is cut, 660 m from where they stand'],
};
// is he one of those a target names?  (the runner's own rule, mission.js matches and inGroup: his id, his person, his model, "stone_men" for stone_men_1, _2, _3)
const bare = (id) => (id.startsWith('obj_') && id.length > 4 ? id.slice(4) : null), named = (e, who) => typeof who === 'string' && [who, bare(who)].some((g) => g && (e.id === g || e.npc === g || e.model === g || (e.model && e.model + 's' === g) || e.id.startsWith(g + '_')));
const clock = (o) => HOLD.test(o.type) && (o.time_limit_s > 0 || Number(P(o, 'seconds')) > 0 || !!P(o, 'until_timer')), needed = (s) => s.objectives.filter((o) => !o.optional);
const nexts = (s) => [typeof s.next === 'string' ? s.next : null, ...[...(Array.isArray(s.next) ? s.next : []), ...(s.branches || [])].map((b) => b.goto)].filter(Boolean);
// what the actions of a stage make of the people: id -> { id, npc, model, fights: he fights the player }
function act(men, list) { const m = new Map([...men].map(([k, e]) => [k, { ...e }])); for (const a of (list || []).flat()) { if (a.do === 'spawn_npc') m.set(a.id, { id: a.id, npc: a.npc, model: a.model, fights: a.task === 'fight_player' }); else if (a.do === 'set_npc_task') { for (const e of m.values()) if (named(e, a.id)) e.fights = a.task === 'fight_player'; } else if (a.do === 'despawn') for (const e of [...m.values()]) if (named(e, a.id)) m.delete(e.id); } return m; }
const found = []; let holds = 0, ends = 0, files = 0;
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), S = new Map((d.stages || []).map((s) => [s.id, s])); if (!S.size) continue; files++;
  const seen = new Set(), walk = (id, men, held) => {          // held: the men left over from a hold, and which
    const s = S.get(id); if (!s) return; const key = id + JSON.stringify([[...men.values()].filter((x) => x.fights).map((x) => x.id).sort(), held]); if (seen.has(key)) return; seen.add(key);
    let m = act(men, s.on_enter); const goals = needed(s), fight = goals.some((o) => FIGHT.test(o.type)) || goals.some((o) => P(o, 'escape') || P(o, 'chase') || P(o, 'chased_by'));
    if (held) { const still = held.who.filter((w) => m.get(w) && m.get(w).fights); if (still.length && !fight) { found.push({ m: d.id, hold: held.stage, who: still, next: id, goals: goals.map((o) => o.type + (o.location ? ' ' + o.location : '')).join(', '), says: goals[0] && goals[0].hud ? goals[0].hud.en : '' }); return; } held = still.length ? { ...held, who: still } : null; }
    const byClock = goals.some(clock); if (byClock) holds++;
    // who must be down before the stage is over is no man left over; all of them down in a stage without a clock (its fight is won)
    for (const e of [...m.values()]) if (goals.some((o) => o.type === 'defeat' && [o.target, P(o, 'group')].flat().some((t) => named(e, t)))) m.delete(e.id);
    m = act(m, s.on_exit); const left = byClock ? [...m.values()].filter((x) => x.fights).map((x) => x.id) : []; if (left.length) ends++;
    for (const n of nexts(s)) walk(n, m, left.length ? { stage: id, who: left } : held); };
  walk(d.start_stage || d.stages[0].id, new Map(), null);
}
const list = [...new Map(found.map((x) => [`${x.m}/${x.hold}>${x.next}`, x])).values()], meant = (x) => { const q = MEANT[`${x.m}/${x.hold}`]; if (q) q.used = true; return !!q && x.who.every((w) => q[0].includes(w)); }, bad = list.filter((x) => !meant(x)), old = Object.keys(MEANT).filter((k) => !MEANT[k].used);
for (const x of list) console.log(`${meant(x) ? 'meant' : 'FAIL '} ${x.m}: ${x.hold} is over by its clock, ${x.who.join(', ')} still strike him in ${x.next} (${x.goals}) "${x.says}"${meant(x) ? '  (' + MEANT[`${x.m}/${x.hold}`][1] + ')' : ''}`);
for (const k of old) console.log(`FAIL  ${k} is named as meant, but nobody is left there any more: take it out`);
console.log(`${files} missions, ${holds} times a stage with a hold's clock, ${ends} of them may end with men on their feet`); bad.push(...old); console.log(bad.length ? `HOLD LEFT: FAILED (${bad.length})` : 'HOLD LEFT: PASSED'); process.exit(bad.length ? 1 : 0);
