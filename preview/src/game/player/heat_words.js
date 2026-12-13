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
    yield_q: 'The guard says: "Pay the fine."',
    pay_fine: 'Pay {n} nishka',
    pay_cells: 'Pay {n} nishka (too little)',
    bribe: 'Bribe ({n} nishka)',
    run: 'Run',
    fine_paid: 'Fine paid: {n} nishka',
    bribe_taken: 'He takes {n} nishka. Go.',
    cells: 'No money. A night in the cells.',
    released: 'Free at dawn. Your things are back.',
    busted: 'Caught by the guards',
    busted_fine: 'Caught: fined {n} nishka',
    busted_free: 'Caught: beaten and warned',
  },
  hi: {
    title: 'राज-दण्ड',
    level: ['', 'नज़र में', 'पीछा', 'खोज', 'कड़ी खोज', 'राजाज्ञा'],
    shout_halt: 'रुको! राजा के नाम पर!',
    shout_there: 'वह रहा!',
    shout_seize: 'पकड़ो उसे!',
    shout_search: 'कहाँ गया? ढूँढो!',
    lost: 'प्रहरी पीछे छूट गए',
    yield: 'समर्पण',
    yield_q: 'प्रहरी कहता है: "दण्ड भरो।"',
    pay_fine: '{n} निष्क दें',
    pay_cells: '{n} निष्क दें (कम है)',
    bribe: 'घूस ({n} निष्क)',
    run: 'भागें',
    fine_paid: 'दण्ड भरा: {n} निष्क',
    bribe_taken: 'वह {n} निष्क लेता है। जाओ।',
    cells: 'धन नहीं। कारागार में एक रात।',
    released: 'भोर में छूटे। वस्तुएँ लौटीं।',
    busted: 'प्रहरियों ने पकड़ा',
    busted_fine: 'पकड़े गए: {n} निष्क दण्ड',
    busted_free: 'पकड़े गए: मार और चेतावनी',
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
add(W.en, 'why_yielded_to_the_law', 'you gave up to the law'); add(W.hi, 'why_yielded_to_the_law', 'तुमने विधि के आगे सिर झुकाया');
add(W.en, 'why_bribed_the_watch', 'you bribed the watch'); add(W.hi, 'why_bribed_the_watch', 'तुमने रक्षक को घूस दी');
add(NAMES, 'npc_x_watchman', { en: 'Guard', hi: 'प्रहरी' });
