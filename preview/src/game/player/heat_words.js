// Words of the king's justice (Raja-danda, the wanted level, heat.js) in English and Hindi.
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.
import { W } from './words.js';
import { NAMES } from '../text.js';

export const HW = {
  en: {
    title: "King's justice",
    level: ['', 'Noticed', 'Chased', 'Hunted', 'Hunted hard', "King's order"],
    shout_halt: "Halt! In the king's name!",
    shout_there: 'There he is!',
    shout_seize: 'Seize him!',
    shout_search: 'Where did he go? Search!',
    lost: 'You lost the guards',
    yield: 'Give up',
    yield_q: 'Guard: "Pay the fine."',
    pay_fine: 'Pay {n} nishka',
    pay_cells: 'A night in jail',
    bribe: 'Bribe ({n} nishka)',
    run: 'Run',
    fine_paid: 'Fine paid: {n} nishka',
    bribe_taken: 'He takes {n} nishka. Go.',
    cells: 'No money: a night in jail.',
    released: 'Free at dawn, things returned.',
    busted: 'Caught by the guards',
    busted_fine: 'Caught: fined {n} nishka',
    busted_free: 'Caught: beaten and warned',
    // what the watch seeks (heat_eyes.js): the chip, the guards' lines, known again
    seen: 'Seen', d_man: 'a man', d_woman: 'a woman', d_tall_man: 'a tall man', d_tall_woman: 'a tall woman',
    d_w_sword: 'a copper sword', d_w_mace: 'a mace', d_w_spear: 'a spear', d_w_bow: 'a bow', d_horse: 'a horse', d_chariot: 'a chariot', d_cart: 'an ox cart',
    say_look: 'Look for {who}.', say_with: 'Look for {who} with {w}.', say_horse: 'Riding a horse.', say_chariot: 'On a chariot.', say_cart: 'On an ox cart.',
    say_hot: 'Watch here till dawn.', shout_known: "That's the one!",
  },
  hi: {
    title: 'राज-दंड',
    level: ['', 'नज़र में', 'पीछा', 'खोज', 'कड़ी खोज', 'राजाज्ञा'],
    shout_halt: 'रुको! राजा की आज्ञा है!',
    shout_there: 'वह रहा!',
    shout_seize: 'पकड़ो उसे!',
    shout_search: 'कहाँ गया? ढूँढो!',
    lost: 'प्रहरी पीछे छूट गए',
    yield: 'समर्पण',
    yield_q: 'प्रहरी: "दंड भरो।"',
    pay_fine: '{n} निष्क दें',
    pay_cells: 'कारागार में एक रात',
    bribe: 'घूस ({n} निष्क)',
    run: 'भागें',
    fine_paid: 'दंड भरा: {n} निष्क',
    bribe_taken: 'वह {n} निष्क लेता है। जाओ।',
    cells: 'धन नहीं। कारागार में एक रात।',
    released: 'भोर में छूटे। वस्तुएँ लौटीं।',
    busted: 'प्रहरियों ने पकड़ा',
    busted_fine: 'पकड़े गए: {n} निष्क दंड',
    busted_free: 'पकड़े गए: मार और चेतावनी',
    seen: 'देखा', d_man: 'एक आदमी', d_woman: 'एक स्त्री', d_tall_man: 'एक लंबा आदमी', d_tall_woman: 'एक लंबी स्त्री',
    d_w_sword: 'ताँबे की तलवार', d_w_mace: 'गदा', d_w_spear: 'भाला', d_w_bow: 'धनुष', d_horse: 'घोड़ा', d_chariot: 'रथ', d_cart: 'बैलगाड़ी',
    say_look: 'ढूँढो: {who}।', say_with: 'ढूँढो: {who}, हाथ में {w}।', say_horse: 'घोड़े पर है।', say_chariot: 'रथ पर है।', say_cart: 'बैलगाड़ी पर है।',
    say_hot: 'भोर तक यहाँ नज़र रखो।', shout_known: 'यही है वह!',
  },
};
export const hw = (lang, k, n) => {
  const L = HW[lang] || HW.en; const s = L[k] ?? HW.en[k] ?? k;
  return n === undefined || typeof s !== 'string' ? s : s.replace('{n}', fmtN(n));
};
export const fmtN = (n) => String(Math.round(n * 100) / 100);

// the shared word tables get the few words they show for us (the context button, the Dharma feed, the name tag)
const add = (o, k, v) => { if (o && !(k in o)) o[k] = v; };
add(W.en, 'yield', 'Give up'); add(W.hi, 'yield', 'समर्पण');
add(W.en, 'why_yielded_to_the_law', 'you gave up to the law'); add(W.hi, 'why_yielded_to_the_law', 'राजा के न्याय के आगे झुके');
add(W.en, 'why_bribed_the_watch', 'you bribed the watch'); add(W.hi, 'why_bribed_the_watch', 'प्रहरी को घूस दी');
add(NAMES, 'npc_x_watchman', { en: 'Guard', hi: 'प्रहरी' });
