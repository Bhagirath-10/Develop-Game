// Does every goal of every mission tell a new player WHAT to do, WHERE and HOW?  (The owner, 30 December: "I don't know what
// we need to do, how and where.")  No browser: the mission files and src/game/goal_say.js, in a second.
//   what   the goal's line begins one of its sentences with a plain verb, has at most 9 words, English and Hindi, no word a
//          newcomer cannot know (HARD), and names nobody who was not spoken of before (a word of what he is stands with him)
//   where  it has a place with a name, or a person or a thing the game knows, or foes, or it is done where he stands
//   how    goal_say.js has a line for it in both languages, and the button it names is one the game can light
//   far    each mission says "Step n of N" with a sensible N, and it never runs backwards on the way through
//   node test_goal_words.mjs [LIST=1: print all lines]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAY, say, howOf, isDeed, stepOf, slots, BUTTON } from './src/game/goal_say.js';
import { shortObjective } from './src/game/subpages.js';
import { HI } from './src/game/text.js';

const GAME = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game');
const VERBS = new Set(`shake smell go drive take keep bring get speak walk lead carry listen follow ride tell find hold stand catch ask report run wait give look guard fetch stop
 answer sit load pull cut say make clear set creep settle row help stay lift turn see slip switch meet pick put talk beat count break greet knock check wake push cross fit
 reach fill race calm gather climb learn do light let win buy hide sing hang shoot leave wrestle dress pour hand strike recite chase draw send call drag shield
 throw lay show move hit sweep mark cover sell fight open change wade close wash blow oil read tie sneak outrun brush weave join haul unlock plan build dust rub warn steal
 lean circle work hunt guide lever braid collect teach place bend travel trim bathe snuff pass comb feed pin tear whistle drop rally beg block fix tend escort advance secure
 bind dig post search rig defend tune pay march test spread loose share face untie step swim jump serve choose wrap mend free save clean plant hear water lose
 attack test pick remember watch touch lie bow wait secure lure decide borrow fetch unhorse rejoin fan stack tread name enter grab`.split(/\s+/));
const HARD = /\b(patti|svayamvara|mahout|chital|linchpins?|dasyus?|sairandhri|moat|halter|grandsire|quivers?|vanguard|embassy|chamberlain|levy|sura|bier|poultice|fodder|tamarisk|cairns?|pickets?|skirmishers?|usher|ruts|kusha|stockade|terai|malla|attendants|prong|firebreak|yoke)\b/i;
const HERE = new Set(['wait', 'recite', 'choose', 'minigame', 'watch_cutscene', 'survive', 'defend', 'drive_chariot', 'race', 'hit_targets', 'collect']);
const ACTS = new Set(['context', 'gprompt', 'crouch', 'attack', 'block', 'dodge', 'draw', 'faster', 'whistle']);
const words = (t) => t.replace(/^Optional:\s*/, '').replace(/\([^)]*\)/g, '').split(/\s+/).filter(Boolean).length;
const hasVerb = (t) => t.replace(/^Optional:\s*/, '').split(/(?<=[.!?:,])\s+/).some((s) => { const w = s.split(/\s+/).map((x) => x.toLowerCase().replace(/[^a-z'-]/g, '')); return VERBS.has(w[0]) || (/^(quickly|gently|now|then|or|slowly|at|do)$/.test(w[0]) && w.slice(1, 4).some((x) => VERBS.has(x))); });
const caps = (t) => String(t || '').match(/[A-Z][a-z]+/g) || [];
// names inside a sentence (its first word has a capital anyway)
const names = (t) => t.split(/(?<=[.!?:])\s+/).flatMap((s) => s.split(/\s+/).slice(1)).map((w) => w.replace(/['’]s?[^A-Za-z]*$/, '').replace(/[^A-Za-z]/g, '')).filter((w) => /^[A-Z][a-z]+$/.test(w));
// great names of the land and the houses: the opening and the map say them
const KNOWN = new Set(['Pandava', 'Pandavas', 'Kaurava', 'Kauravas', 'Kuru', 'Kurus', 'Ganga', 'Yamuna', 'Hastinapura', 'Karna', 'Krishna', 'Switch', 'Tap']);

const locs = new Map(JSON.parse(fs.readFileSync(path.join(GAME, 'world', 'locations.json'))).locations.map((l) => [l.id, l]));
const files = fs.readdirSync(path.join(GAME, 'missions')).filter((f) => f.endsWith('.json')).sort();
const all = files.map((f) => JSON.parse(fs.readFileSync(path.join(GAME, 'missions', f)))).filter((m) => m.stages);
const spoken = new Set(KNOWN);       // names heard so far, chapter by chapter
const bad = { what: [], where: [], how: [], far: [] }; let n = 0, deeds = 0;
for (const m of all) {
  const conv = new Map((m.dialogue || []).map((c) => [c.id, c])), mine = new Set([...caps(m.title.en), ...caps(m.summary && m.summary.en)]);
  const hear = (id) => { const c = conv.get(id); if (c) for (const l of c.lines) { for (const x of caps(l.text.en)) mine.add(x); for (const x of caps(String(l.speaker || '').replace(/^(npc|p)_/, '').split('_').map((y) => y[0]?.toUpperCase() + y.slice(1)).join(' '))) mine.add(x); } };
  for (const s of m.stages) {
    for (const a of s.on_enter || []) { hear(a.conversation); if (a.text) caps(a.text.en).forEach((x) => mine.add(x)); }
    for (const o of s.objectives || []) {
      n++; const at = `${m.id}/${o.id} [${o.type}]`; hear(o.params && o.params.conversation);
      if (!o.hud) { if (isDeed(o) && !o.optional && !(o.params && o.params.hidden)) bad.what.push(`${at}: no line at all`); continue; }
      const en = o.hud.en, hi = o.hud.hi || HI[o.hud.key] || '';
      if (!isDeed(o)) { if (words(shortObjective(en)) > 10) bad.what.push(`${at}: ${words(shortObjective(en))} words: ${en}`); continue; }
      deeds++;
      if (words(en) > 9) bad.what.push(`${at}: ${words(en)} words: ${en}`);
      if (!hasVerb(en)) bad.what.push(`${at}: no verb: ${en}`);
      if (HARD.test(en)) bad.what.push(`${at}: hard word "${en.match(HARD)[0]}": ${en}`);
      if (!/[\u0900-\u097f]/.test(hi)) bad.what.push(`${at}: no Hindi: ${hi}`); else if (words(hi) > 14) bad.what.push(`${at}: Hindi of ${words(hi)} words: ${hi}`);
      const count = (t) => ((t.match(/\((\d+)/) || [])[1] || '') + ''; if (count(en) !== count(hi)) bad.what.push(`${at}: the counts differ: ${en} | ${hi}`);
      for (const x of names(en)) if (!mine.has(x) && !spoken.has(x)) bad.what.push(`${at}: "${x}" was not spoken of before: ${en}`);
      caps(en).forEach((x) => mine.add(x));
      // where
      const L = o.location || (/^loc_/.test(o.target || '') ? o.target : null), l = L && locs.get(L);
      if (L && (!l || !l.name || !l.name.en || !l.name.hi)) bad.where.push(`${at}: the place ${L} has no name in both languages`);
      if (!L && !o.target && !HERE.has(o.type) && !(o.params && (o.params.at || o.params.points || o.params.targets || o.params.deliver_to || o.params.to || o.params.group || o.params.enemies))) bad.where.push(`${at}: no place and nobody: ${en}`);
      // how
      for (const st of [{}, { m: 500, horse: true }, { m: 5 }, { driving: true, m: 300 }, { bow: true, fight: true }, { open: true }]) {
        const k = howOf(o, st); if (!k) { bad.how.push(`${at}: no way of doing it`); break; }
        if (!SAY.en[k] || !SAY.hi[k]) { bad.how.push(`${at}: no words for "${k}"`); break; }
        if (slots(say('en', k)).join() !== slots(say('hi', k)).join()) { bad.how.push(`${at}: "${k}" names other buttons in Hindi`); break; }
        if (slots(say('en', k))[0] && slots(say('en', k))[0] !== 'who' && !ACTS.has(BUTTON[k])) { bad.how.push(`${at}: no button can be lit for "${k}"`); break; }
      }
      if (process.env.LIST) console.log(`${at}\t${en}\t${hi}\t${say('en', howOf(o, {}))}`);
    }
  }
  for (const c of m.dialogue || []) for (const l of c.lines) caps(l.text.en).forEach((x) => spoken.add(x));
  // far: along the longest way, the step only goes up and ends at N of N
  const st = new Map(m.stages.map((s) => [s.id, s])), next = (s) => (typeof s.next === 'string' ? [s.next] : (s.next || []).map((b) => b.goto)).filter((x) => st.has(x));
  let id = m.start_stage, keep = null, last = 0, seen = new Set(); const reached = [];
  while (id && !seen.has(id)) { seen.add(id); reached.push(id); const k = stepOf(m, reached, id, keep); if (keep && k.act !== keep.act) { last = 0; keep = null; } if (k.n < last || k.n > k.of || (keep && k.of > keep.of + 3)) bad.far.push(`${m.id}/${id}: step ${k.n} of ${k.of} after ${last}`); last = k.n; keep = k; id = next(st.get(id)).filter((x) => !seen.has(x))[0]; }
  // every way through, a way back to an earlier stage too (the straw targets after the bird): the count of steps never grows before his eyes ("3 of 5", "4 of 6", "5 of 7")
  const tried = new Set(), walk = (id, reached, keep) => { if (tried.size > 4000) return; const again = reached.includes(id), R = again ? reached : [...reached, id], k = stepOf(m, R, id, keep), key = [R.join(), id, k.of].join('|'); if (tried.has(key)) return; tried.add(key);
    if (keep && k.act === keep.act && k.of > keep.of) { const t = `${m.id}/${id}: "${keep.n} of ${keep.of}" becomes "${k.n} of ${k.of}"`; if (!bad.far.includes(t)) bad.far.push(t); } for (const x of next(st.get(id))) walk(x, R, k); };
  walk(m.start_stage, [], null);
  if (keep && keep.of > 14) bad.far.push(`${m.id}: ${keep.of} steps`);
}
for (const l of ['en', 'hi']) for (const [k, v] of Object.entries(SAY.en)) if (!SAY[l][k] || (/^(walk|talk|fight)/.test(k) && v.split(/\s+/).length > 12)) bad.how.push(`${l}: "${k}" has no words or too many`);
// a wait with something for the hands says how it is played, not that it ends by itself (doc 26 N8, wait_hands.js)
{ const k = howOf({ type: 'wait', hud: { en: 'Switch to Bhanu' }, params: { switch_to: 'p_bhanu' } }); if (k !== 'switch' || !/Play/.test(SAY.en[k]) || !SAY.hi[k]) bad.how.push('the change of the hero wants his tap on Play, and the help says "' + SAY.en[k] + '"'); }
{ const k = howOf({ type: 'go_to', location: 'loc_x', hud: { en: 'Walk to the guard. Do not run' }, params: { walk_only: true } }); if (k !== 'walk') bad.how.push(`"Do not run" says "${SAY.en[k]}"`); }
{ const k = howOf({ type: 'wait', hud: { en: 'Switch to Vasanti.' }, params: { switch_to: 'p_vasanti' } }); if (k !== 'switch' || BUTTON[k] !== 'context' || !/Play/.test(say('en', k))) { bad.how.push(`"Switch to Vasanti" says "${say('en', k)}": it is the round button that does it`); } }          // (it said "It happens by itself", and a player stood there for ever)
{ const a = howOf({ type: 'follow', hud: { en: 'Follow the prince. Stand still when he looks back!' }, params: { unseen: true, detect_flag: 'x', looks_back_s: 8 } }); if (a !== 'follow_hid') bad.how.push(`a prince to be followed unseen says "${say('en', a)}"`);
  const b = howOf({ type: 'reach_unseen', location: 'loc_x', hud: { en: 'Kanaka walks behind you. Run and lose him!' }, params: { shadow: { who: 'kanaka' } } }); if (b !== 'run') bad.how.push(`"Run and lose him" says "${say('en', b)}"`); }
for (const [params, want] of [[{ horses_spook: ['x'] }, 'calm'], [{ calm_animals: ['x'] }, 'calm'], [{ falling_branches: {} }, 'branches']]) { const k = howOf({ type: 'wait', hud: { en: 'Hold the bank.' }, params }); if (k !== want) bad.how.push(`a wait with ${Object.keys(params)[0]} says "${say('en', k)}"`); }
for (const h of ['hush', 'steady', 'beat']) { const k = howOf({ type: 'wait', location: 'loc_x', params: { hands: h } }); if (k !== 'hands_' + h || !SAY.en[k] || !SAY.hi[k]) bad.how.push(`a wait with the hands "${h}" says "${k}"`); }
let fails = 0;
for (const [k, list] of Object.entries(bad)) { console.log(`${list.length ? 'FAIL' : 'ok  '} ${k}: ${list.length ? list.length + ' goals' : 'every goal'}`); for (const x of list.slice(0, 200)) console.log('       ' + x); fails += list.length; }
console.log(`${all.length} missions, ${n} goals, ${deeds} of them deeds`); console.log(fails ? `FAILED: ${fails}` : 'PASSED: every goal says what, where and how');
process.exit(fails ? 1 : 0);
