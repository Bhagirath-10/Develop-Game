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
const OPEN = { 'ch17_the_owl_and_the_crows/the_watch/watch': 'the helper of the owl mission makes it shorter' };
// what happens to him while he waits, and who does it; a name nobody reads any more does not count
const COMES = { comes_and_goes: 'dangers.js', falling_branches: 'dangers.js', fire_front: 'dangers.js', horses_spook: 'rings.js', calm_animals: 'rings.js', sparks: 'rings.js', press: 'press.js' };
let bad = 0; const fail = (t) => { bad++; console.log('FAIL ' + t); };
for (const [k, f] of Object.entries(COMES)) if (!SRC(f).includes(`'${k}'`)) fail(`${f} does not read ${k} any more`);
const rule = SRC('mission.js').match(/lineSeconds\(text\) \{ (.*) \}\n/), line = rule ? new Function('text', rule[1]) : fail('mission.js has another rule for the seconds of a line'), still = SRC('mission.js').match(/STAND_S = (\d+)/); if (!still || Number(still[1]) !== STAND_S) fail('a talk "during" begins at another second');
const spoken = (c, g) => (c ? c.lines.reduce((s, l) => s + subtitlePages((l.text || {})[g] || '').reduce((q, t) => q + line(t), 0), 0) : 0), rows = [], quiet = new Set(); let n = 0;
for (const f of fs.readdirSync(DIR).sort()) if (f.endsWith('.json')) {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), C = new Map((m.dialogue || []).map((c) => [c.id, c])), P = (o, k) => (o.params || {})[k], T = new Map(); for (const st of m.stages || []) for (const a of [...(st.on_enter || []), ...(st.on_exit || [])]) if (a.do === 'start_timer') T.set(a.timer, a.seconds);          // (a wait "until_timer": found at once, he stood by the garland seller for 59 s)
  for (const st of m.stages || []) for (const o of st.objectives || []) {
    const s = Number(P(o, 'seconds') || o.time_limit_s || T.get(P(o, 'until_timer')) || 0); if (o.type !== 'wait' || o.optional || !s) continue; n++;
    const at = `${m.id}/${st.id}/${o.id}`, one = (g) => {
      const id = (x) => P(x, 'conversation') ?? x.target, during = (st.objectives || []).filter((x) => /^(watch_cutscene|choose)$/.test(x.type) && P(x, 'during')), first = [...new Set((st.on_enter || []).filter((a) => a.do === 'play_dialogue').map((a) => a.conversation))].filter((c) => !during.some((x) => id(x) === c));
      let t = first.reduce((x, c) => x + spoken(C.get(c), g), 0); const talks = P(o, 'after') || !t ? [] : [[0, t]]; if (P(o, 'after')) t = 0;
      for (const x of during) { const a = t + (typeof P(x, 'during') === 'number' ? P(x, 'during') : STAND_S), l = spoken(C.get(id(x)), g); talks.push([a, a + l]); t = a + l; }
      let was = 0, longest = 0, words = 0; for (const [a, b] of talks) { if (a >= s) break; longest = Math.max(longest, a - was); words += Math.min(b, s) - a; was = b; }
      return { words, silence: Math.max(longest, s - was), cut: talks.length ? was - s : 0 };
    }, r = ['en', 'hi'].map(one), silence = Math.max(...r.map((x) => x.silence)), why = P(o, 'activity') && o.location ? 'work: ' + P(o, 'activity') : Object.keys(COMES).find((k) => P(o, k)) || '';
    rows.push({ at, s, words: r.map((x) => Math.round(x.words)).join('/'), silence: Math.round(silence), why, talk_after: Math.max(0, Math.round(Math.max(...r.map((x) => x.cut)))) }); if (why || silence <= MOST) continue; if (LIMIT[at]) { quiet.add(at); continue; }
    if (OPEN[at]) { quiet.add(at); console.log(`open: ${at} ${s} s, ${OPEN[at]}`); } else if (!QUIET[at]) fail(`${at}: ${s} s, of them ${Math.round(silence)} s in a row without a word (${(o.hud || {}).en})`); else { quiet.add(at); if (s > WATCH) fail(`${at}: a quiet watch of ${s} s, more than ${WATCH}`); }
  }
}
for (const k of [...Object.keys(QUIET), ...Object.keys(OPEN), ...Object.keys(LIMIT)]) if (!quiet.has(k)) fail(`${k} is no longer a quiet wait: take it off the list`);
if (n < 60) fail(`only ${n} waits looked at`);
if (process.env.LIST) for (const x of rows) console.log(`${x.at} | ${x.s} s | spoken ${x.words} | silent at a stretch ${x.silence} | ${QUIET[x.at] ? 'quiet: ' + QUIET[x.at] : x.why}${x.talk_after ? ` | the talk is ${x.talk_after} s longer than the wait` : ''}`);
console.log(bad ? `FAILED: ${bad}` : `PASSED: ${n} waits, ${Object.keys(QUIET).length} quiet ones by name, ${Object.keys(OPEN).length} open`); process.exit(bad ? 1 : 0);
