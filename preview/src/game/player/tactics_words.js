// Words of the fight (tactics.js): the foes' shouts, the first-time hints of the signs, the toasts, in English and
// Hindi.  Merged into the hero's words (words.js W) when tactics.js loads, so the shared word file stays as it is.
// Short and soft (twelve words a line at most).  PREVIEW TRANSLATION: not yet checked by a translator.
import { W } from './words.js';

const TW = {
  en: {
    t_help: ['To me!', 'Here! Help!', 'Over here!'], t_back: ['Fall back!', 'Back, back!'], t_run: ['Run!', 'Flee!', 'It is lost!'],
    t_wait: ['Let them tire him first.', 'Not yet. He is for us later.'], t_now: ['Now it is my turn!', 'Now! At him!'],
    t_leader_down: 'Their leader fell. They lose heart.',
    t_fell: 'You fell.',
    t_hint_light: 'Gold sign: he strikes. Block as it fills.',
    t_hint_heavy: 'Red sign: a heavy blow. Roll away, then strike.',
    t_hint_arrow: 'An archer aims. Keep moving, or raise the shield.',
    t_hint_charge: 'A rider charges. Roll aside as he comes.',
    t_hint_open: 'He is open. Strike now!',
    t_hint_leader: 'The man with the flag leads them.',
    foe_blocked: 'He blocked', foe_parried: 'He turned your blow', foe_dodged: 'He slipped away', guard_break: 'His guard breaks',
    d_easy: 'Easy', d_normal: 'Normal', d_hard: 'Hard',
  },
  hi: {
    t_help: ['इधर आओ!', 'मदद! यहाँ!', 'यहाँ, इस तरफ़!'], t_back: ['पीछे हटो!', 'हटो, हटो!'], t_run: ['भागो!', 'भाग चलो!', 'सब गया!'],
    t_wait: ['पहले वे इसे थका दें।', 'अभी नहीं। इसकी बारी आएगी।'], t_now: ['अब मेरी बारी!', 'अब! टूट पड़ो!'],
    t_leader_down: 'उनका नायक गिरा। उनका साहस टूटा।',
    t_fell: 'आप गिर पड़े।',
    t_hint_light: 'सुनहरा निशान: वार आता है। भरते ही रोको।',
    t_hint_heavy: 'लाल निशान: भारी वार। लुढ़को, फिर मारो।',
    t_hint_arrow: 'धनुर्धर निशाना साधे है। चलते रहो या ढाल उठाओ।',
    t_hint_charge: 'घुड़सवार दौड़ा आता है। पास आते ही बगल में लुढ़को।',
    t_hint_open: 'वह खुला है। अभी मारो!',
    t_hint_leader: 'झंडे वाला उनका नायक है।',
    foe_blocked: 'उसने रोका', foe_parried: 'उसने वार काटा', foe_dodged: 'वह बच निकला', guard_break: 'उसकी रक्षा टूटी',
    d_easy: 'आसान', d_normal: 'सामान्य', d_hard: 'कठिन',
  },
};
for (const l of Object.keys(TW)) Object.assign(W[l] || (W[l] = {}), TW[l]);
// what he must be doing for a hint to be of use (hero.js context()): "Block" was said to a driver who has no such button.
// Block and Roll are buttons of the fight alone, Strike also of a man on foot or in the saddle; a hint not said here comes later.
const FIGHT = ['melee'], HINT_IN = { t_hint_light: FIGHT, t_hint_heavy: FIGHT, t_hint_charge: FIGHT, t_hint_arrow: ['melee', 'bow', 'foot'], t_hint_open: ['melee', 'foot', 'horse'] };
export const hintFits = (key, ctx) => !HINT_IN[key] || HINT_IN[key].includes(ctx);
export { TW };
