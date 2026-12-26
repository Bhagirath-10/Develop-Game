// Nobody stands about in silence.  For every goal "wait" of every mission: how many seconds are spoken in it and how long he
// stands without a word.  More than 8 s of silence at a stretch fails, unless his hands have work there (params.activity at a
// place, works.js) or something comes at him (dangers.js, rings.js); the watches that are meant to be quiet stand in QUIET by
// name with their reason, and none of them is longer than 20 s.  Reads the mission files and the page's own rules for a talk:
// how long a line stays (subpages.js, DialoguePlayer.lineSeconds), and that all goals of a stage begin together unless "after"
// says otherwise.  The worst case is taken: what comes before the wait took no time, the talk of the stage's start is over.
//   node preview/test_waits.mjs            LIST=1: every wait with its seconds
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { subtitlePages } from './src/game/subpages.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'), SRC = (f) => fs.readFileSync(path.join(HERE, 'src/game', f), 'utf8');
const MOST = 8, WATCH = 20, STAND_S = 4;
const watch = 'he keeps a watch or his post, and that is the scene', hides = 'he hides and may not stir', prays = 'a prayer or an offering, in silence', pause = 'a pause before what comes';
const QUIET = {
  'ch17_the_owl_and_the_crows/the_watch/watch': watch,
  'ch18_the_forest_fire/hermitage/fire': 'she keeps the sacred fire through the night, and that is the scene',
  'ch01_raising_the_arena/the_rite/stand_silent': prays, 'ch01_teacher_in_the_river/wait_bath/hold_cloth': prays, 'ch02_sons_of_the_reins/karna_prayer/wait_prayer': prays, 'side_act_prayaschitta/stand_in_water/stand': prays,
  'ch03_the_new_border/crossing/cross': 'the raft crosses the river',
  'ch04_prep_digging_tools/wait_sleep/hide_wait': hides, 'ch12_prep_the_stable_gate/lift_key/wait_sleep': hides,
  'ch07_deed_captive_kings_scout/market/count_watch': 'he counts the guards at the gate', 'ch10_the_doorkeeper/the_usher/let_usher': 'the usher walks out to the women, and he keeps the door',
  'ch13_the_camp_ditches_k/ditch_wait/wait': watch, 'ch14_the_grandsires_secret_k/night/watch': watch, 'ch14_the_grandsires_secret_k/the_visit/stand': watch, 'ch14_the_grandsires_secret_k/night_watch/vigil': watch, 'ch14_the_grandsires_secret_p/night_watch/vigil': watch,
  'ch17_deed_night_raid/p_gate_watch/midnight': watch, 'ch18_the_turning_of_the_sun/the_solstice/dawn': watch, 'ch17_deed_night_raid/p_lines_sleep/sleep': 'he sleeps, and a scream wakes him',
  'ch17_deed_night_raid/k_ditch_hold/the_glow': pause, 'ch17_deed_night_raid/k_ditch_staked/the_glow_k_ditch_staked': pause, 'ch17_prep_the_sleeping_watch/p_test/test': 'he walks away and comes back',
  'side_job_gopa/graze/watch': 'it runs while he turns back the two cows', 'side_job_suta_driver/bath/wait': 'he waters and rubs the horses in it, if he likes', 'side_w_ascetic/lead/snake': 'a cobra lies on the path', 'side_w_singing_suta/the_song/listen': 'Ruru sings, he has just chosen the end of the song',
};
// not a wait at all: the time he has for what he does in it
const LIMIT = { 'ch01_teacher_in_the_river/one_arrow/too_late': 'his one arrow at the crocodile' };
// still to be repaired, by whom
const OPEN = {};
// what happens to him while he waits, and who does it; a name nobody reads any more does not count
const COMES = { comes_and_goes: 'dangers.js', falling_branches: 'dangers.js', fire_front: 'dangers.js', horses_spook: 'rings.js', calm_animals: 'rings.js', sparks: 'rings.js', press: 'press.js', stampede: 'press.js' };
// ---- the timed goals "defend" and "survive": he holds something, and there has to be something to hold it against.  Longer than 22 s
// after the talk of the stage's start, it needs one of these: people who press or run past (COMES), foes (one the goal names in
// params.attackers, one of the stage who attacks, a fight of the stage: foes_come.js brings them to him), or work of the same time
// (somebody to lead, something to carry, a small game).  test_idle_goals.mjs found 45 of 137 with 20 s and more of nothing.
const TIMED = /^(defend|survive)$/, EMPTY = 22, BESIDE = /^(escort|follow|collect|deliver|drive_chariot|ride|reach_unseen|recite|defeat|chase|race|scout|protect)/;
const ALONE = {
  'ch14_the_grandsires_secret_p/day9/hold': 'the grandsire\'s arrows strike him all the time (measured: never 10 s without a blow or a word)',
};
// ---- a hold ends with its fight.  A "defend" or "survive" of more than 20 s beside a fight of the same stage that ends (a defeat goal with its number
// of men) went on by the clock when the last man was down: he stood there 45 to 245 s with nobody left to fight.  Such a goal is over with the fight:
// params.until_objective names a goal of its stage (the last who comes, an optional one too: his medal must still be to be had); only "defend" reads
// it.  Its seconds stay, as the longest it can last.  FIRST_PLAY: these are played again with test_side_late.mjs, which measures the empty time; what is red there is
// cured (a note tells when one has it now), CLOCK: the clock is meant.
const ENDS = 20, CLOCK = {
  'ch12_deed_herds_of_matsya/stampede/drums_now': 'the herd runs back through the riders for so long',
  'ch13_the_mother_at_the_river/the_bank/petitioners': 'Karna prays, and the men who ask of him come all the while',
  'ch15_the_elephant_screen_p/elephant/survive_charge': 'the elephant is no foe of the fight, he rages on',
};
const FIRST_PLAY = new Set(['ch02_crowd_guard/mace_bout/hold_field', 'ch02_crowd_guard/both_sides/hold_again', 'ch03_karnas_charge/the_roofs/hold_car', 'ch03_march_of_the_levy/night_raid/save_carts', 'ch03_march_of_the_levy/second_wave/carts_again',
  'ch03_the_second_assault/the_flank/keep_line', 'ch04_purochanas_mule_car/closed_mouths/keep_car', 'ch05_karna_at_the_bow/the_wheel_men/keep_horses', 'ch06_race_of_the_new_city/ashus_grooms/keep_chariot', 'ch07_deed_captive_kings/hold_the_door/hold',
  'ch11_kirmiras_road_p/hold_the_carts/defend_carts', 'ch13_deed_envoys_road/ferry_bank/ropes', 'ch13_sanjayas_embassy_k/night_road/chariot_safe', 'ch13_sanjayas_embassy_p/the_crowd/protect', 'ch13_sanjayas_embassy_p/dawn_road/chariot_safe',
  'ch13_the_camp_ditches_p/bank_slip/bank_slip_hold', 'ch13_the_envoys_road_k/river_toughs/river_toughs_hold', 'ch14_linen_for_the_field/the_door/the_door_hold', 'ch14_the_eighth_day_k/gap/gap_hold', 'ch14_the_first_morning_k/the_line/the_line_hold',
  'ch14_the_first_morning_p/breach/breach_hold', 'ch14_the_healers_for_the_grandsire/the_rush/the_rush_hold', 'ch15_ashvatthama_is_dead_p/elephant/path', 'ch15_outside_the_wheel_k/mace/mace_hold', 'ch15_the_elephant_screen_p/hold_gap/hold',
  'ch16_the_arrow_carrier_k/cart_fire/cart_fire_hold', 'ch16_the_road_of_the_women/raid/raid_hold', 'ch16_the_search_at_the_lake_k/last_stand/last_stand_hold', 'ch16_water_for_the_womens_tents/jars/jars_hold',
  'ch17_the_blind_kings_road_k/road_bandits/road_bandits_hold', 'ch17_the_last_chariot/strippers/strippers_hold', 'ch17_water_for_karna/wood_thieves/wood_thieves_hold', 'ch18_the_old_kings_gifts/grabbers/grabbers_hold', 'side_w_nishada_boy/brawl/keep_boy_back']);
const byClock = new Set(); let ended = 0; function endsWithFight(m, st, o, s) {
  if (!TIMED.test(o.type) || o.optional) return; const P = (x, k) => (x.params || {})[k], at = `${m.id}/${st.id}/${o.id}`, u = P(o, 'until_objective'), all = st.objectives || [];
  if (u && o.type !== 'defend') fail(`${at}: ${o.type} does not read until_objective, only defend does`); if (u && !all.some((x) => x !== o && x.id === u)) fail(`${at}: until_objective "${u}" is no goal of its stage`);
  const fights = all.filter((x) => x.type === 'defeat' && !x.optional && P(x, 'after') === P(o, 'after')); if (!(s > ENDS) || !fights.length) return; if (u && o.type === 'defend') { ended++; return; }
  byClock.add(at); if (!CLOCK[at] && !FIRST_PLAY.has(at)) fail(`${at}: ${s} s by the clock beside the fight "${fights[0].id}": when the last man is down nobody is left (params.until_objective, or a name with its reason)`);
}
const held = []; function timed(m, st, o, s, C) {
  if (!TIMED.test(o.type) || o.optional || !s) return; const P = (x, k) => (x.params || {})[k], at = `${m.id}/${st.id}/${o.id}`, talk = Math.max(...['en', 'hi'].map((g) => [...new Set((st.on_enter || []).filter((a) => a.do === 'play_dialogue').map((a) => a.conversation))].reduce((x, c) => x + spoken(C.get(c), g), 0) + (st.objectives || []).filter((x) => x !== o && x.type === 'watch_cutscene' && (P(x, 'during') || !P(x, 'after'))).reduce((q, x) => q + spoken(C.get(P(x, 'conversation')), g), 0)));
  const tasks = new Map(); for (const a of [...(m.stages || []).slice(0, m.stages.indexOf(st)).flatMap((x) => x.on_enter || []), ...(st.on_enter || [])]) { if (a.do === 'spawn_npc') tasks.set(a.id, a.task || null); if (a.do === 'set_npc_task') tasks.set(a.id, a.task); if (a.do === 'despawn') tasks.delete(a.id); }
  const watch = (st.on_enter || []).some((a) => a.do === 'set_kings_men' && a.amount > 0), foe = watch ? ['the king\'s men'] : [...tasks].find(([, k]) => k === 'fight_player'), named = typeof P(o, 'attackers') === 'string' && P(o, 'attackers'), beside = (st.objectives || []).find((x) => x !== o && !x.optional && (!P(x, 'after') || P(x, 'after') === P(o, 'after')) && BESIDE.test(x.type));
  const why = Object.keys(COMES).find((k) => P(o, k)) || (named ? 'attackers: ' + named : foe ? 'foe: ' + foe[0] : beside ? `beside: ${beside.type} ${beside.id}` : s <= talk + EMPTY ? 'short' : ''); held.push(`${at} | ${o.type} ${s} s | talk ${Math.round(talk)} s | ${why || ALONE[at] || 'NOTHING'}`);
  if (!why && !ALONE[at]) fail(`${at}: ${s} s to hold and nobody comes, the talk is over after ${Math.round(talk)} s (${(o.hud || {}).en})`); if (ALONE[at]) alone.add(at);
}
// the talks that stand in the stage's start behind the scene this goal waits for ("after": the goal that watches it): they come one after
// the other, so they are spoken from the goal's first second on (the chamberlain at the door, when Sanjaya's news is told)
function queued(st, after) {
  const w = (st.objectives || []).find((x) => x.id === after && x.type === 'watch_cutscene'), E = (st.on_enter || []).filter((a) => /^play_(cutscene|dialogue)$/.test(a.do)), i = w ? E.findIndex((a) => a.do === 'play_cutscene' && a.conversation === (w.params || {}).conversation) : -1;
  return i < 0 ? null : [...new Set(E.slice(i + 1).filter((a) => a.do === 'play_dialogue').map((a) => a.conversation))];
}
const alone = new Set(); let bad = 0; const fail = (t) => { bad++; console.log('FAIL ' + t); };
for (const [k, f] of Object.entries(COMES)) if (!SRC(f).includes(`'${k}'`)) fail(`${f} does not read ${k} any more`);
const rule = SRC('mission.js').match(/lineSeconds\(text\) \{ (.*) \}\n/), line = rule ? new Function('text', rule[1]) : fail('mission.js has another rule for the seconds of a line'), still = SRC('mission.js').match(/STAND_S = (\d+)/); if (!still || Number(still[1]) !== STAND_S) fail('a talk "during" begins at another second');
const spoken = (c, g) => (c ? c.lines.reduce((s, l) => s + subtitlePages((l.text || {})[g] || '').reduce((q, t) => q + line(t), 0), 0) : 0), rows = [], quiet = new Set(); let n = 0;
for (const f of fs.readdirSync(DIR).sort()) if (f.endsWith('.json')) {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), C = new Map((m.dialogue || []).map((c) => [c.id, c])), P = (o, k) => (o.params || {})[k], T = new Map(); for (const st of m.stages || []) for (const a of [...(st.on_enter || []), ...(st.on_exit || [])]) if (a.do === 'start_timer') T.set(a.timer, a.seconds);          // (a wait "until_timer": found at once, he stood by the garland seller for 59 s)
  for (const st of m.stages || []) for (const o of st.objectives || []) {
    const s = Number(P(o, 'seconds') || o.time_limit_s || T.get(P(o, 'until_timer')) || 0); if (o.type !== 'wait') { timed(m, st, o, s, C); endsWithFight(m, st, o, s || Number(T.get(P(o, 'until'))) || 0); } if (o.type !== 'wait' || o.optional || !s) continue; n++;
    const at = `${m.id}/${st.id}/${o.id}`, one = (g) => {
      const id = (x) => P(x, 'conversation') ?? x.target, during = (st.objectives || []).filter((x) => /^(watch_cutscene|choose)$/.test(x.type) && P(x, 'during')), first = [...new Set((st.on_enter || []).filter((a) => a.do === 'play_dialogue').map((a) => a.conversation))].filter((c) => !during.some((x) => id(x) === c));
      let t = first.reduce((x, c) => x + spoken(C.get(c), g), 0); const behind = P(o, 'after') && queued(st, P(o, 'after')); if (behind) t = behind.reduce((x, c) => x + spoken(C.get(c), g), 0); const talks = (P(o, 'after') && !behind) || !t ? [] : [[0, t]]; if (P(o, 'after') && !behind) t = 0;
      for (const x of during) { const a = t + (typeof P(x, 'during') === 'number' ? P(x, 'during') : STAND_S), l = spoken(C.get(id(x)), g); talks.push([a, a + l]); t = a + l; }
      let was = 0, longest = 0, words = 0; for (const [a, b] of talks) { if (a >= s) break; longest = Math.max(longest, a - was); words += Math.min(b, s) - a; was = b; }
      return { words, silence: Math.max(longest, s - was), cut: talks.length ? was - s : 0 };
    }, r = ['en', 'hi'].map(one), silence = Math.max(...r.map((x) => x.silence)), why = P(o, 'activity') && o.location ? 'work: ' + P(o, 'activity') : Object.keys(COMES).find((k) => P(o, k)) || '';
    rows.push({ at, s, words: r.map((x) => Math.round(x.words)).join('/'), silence: Math.round(silence), why, talk_after: Math.max(0, Math.round(Math.max(...r.map((x) => x.cut)))) }); if (why || silence <= MOST) continue; if (LIMIT[at]) { quiet.add(at); continue; }
    if (OPEN[at]) { quiet.add(at); console.log(`open: ${at} ${s} s, ${OPEN[at]}`); } else if (!QUIET[at]) fail(`${at}: ${s} s, of them ${Math.round(silence)} s in a row without a word (${(o.hud || {}).en})`); else { quiet.add(at); if (s > WATCH) fail(`${at}: a quiet watch of ${s} s, more than ${WATCH}`); }
  }
}
for (const k of [...Object.keys(QUIET), ...Object.keys(OPEN), ...Object.keys(LIMIT)]) if (!quiet.has(k)) fail(`${k} is no longer a quiet wait: take it off the list`);
for (const k of [...Object.keys(CLOCK), ...FIRST_PLAY]) if (!byClock.has(k)) console.log(`note: ${k} no longer lasts by the clock beside a fight: take it off the list`); if (ended + byClock.size < 40) fail(`only ${ended + byClock.size} holds beside a fight looked at`);
for (const k of Object.keys(ALONE)) if (!alone.has(k)) fail(`${k} has something in it now: take it off the list`); if (held.length < 100) fail(`only ${held.length} goals of defend and survive looked at`);
if (n < 60) fail(`only ${n} waits looked at`);
if (process.env.LIST) for (const x of held) console.log(x); if (process.env.LIST) for (const x of rows) console.log(`${x.at} | ${x.s} s | spoken ${x.words} | silent at a stretch ${x.silence} | ${QUIET[x.at] ? 'quiet: ' + QUIET[x.at] : x.why}${x.talk_after ? ` | the talk is ${x.talk_after} s longer than the wait` : ''}`);
console.log(bad ? `FAILED: ${bad}` : `PASSED: ${n} waits, ${held.length} goals to hold, ${ended} of them over with their fight and ${byClock.size} by the clock (${FIRST_PLAY.size} to be played again), ${Object.keys(QUIET).length} quiet ones by name, ${Object.keys(OPEN).length} open`); process.exit(bad ? 1 : 0);
