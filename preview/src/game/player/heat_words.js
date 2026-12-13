// Words of the king's justice (Raja-danda, the wanted level, heat.js) in English and Hindi.
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.
import { W } from './words.js';
import { NAMES } from '../text.js';

export const HW = {
  en: {
    title: "The king's justice",
    level: ['', 'Noticed', 'Pursued', 'Hunted', 'Hunted hard', "The king's decree"],
    shout_halt: "Halt! In the king's name!",
    shout_there: 'There he is!',
    shout_seize: 'Seize him!',
    shout_search: 'Where did he go? Search the lanes!',
    lost: 'The watch has lost you',
    yield: 'Yield',
    yield_q: 'The watchman lowers his staff: "Pay the king\'s fine."',
    pay_fine: 'Pay the fine ({n} nishka)',
    pay_cells: 'Pay the fine ({n} nishka): you have too little',
    bribe: 'Slip him a bribe ({n} nishka)',
    run: 'Run',
    fine_paid: 'Fine paid: {n} nishka. The watch lets you go.',
    bribe_taken: 'He tucks {n} nishka into his sash and looks away.',
    cells: 'No money for the fine: a night in the cells.',
    released: 'Released at dawn. Your things were kept for you.',
    busted: 'Seized by the watch',
    busted_fine: 'Seized by the watch: fined {n} nishka',
    busted_free: 'Seized by the watch: a beating and a warning',
  },
  hi: {
    title: 'राज-दण्ड',
    level: ['', 'नज़र में', 'पीछा', 'खोज', 'कड़ी खोज', 'राजाज्ञा'],
    shout_halt: 'रुको! राजा के नाम पर!',
    shout_there: 'वह रहा!',
    shout_seize: 'पकड़ो उसे!',
    shout_search: 'कहाँ गया? गलियाँ छानो!',
    lost: 'नगर-रक्षकों ने तुम्हें खो दिया',
    yield: 'समर्पण',
    yield_q: 'रक्षक अपना दण्ड झुकाता है: "राजा का दण्ड भरो।"',
    pay_fine: 'दण्ड भरें ({n} निष्क)',
    pay_cells: 'दण्ड भरें ({n} निष्क): धन कम है',
    bribe: 'चुपके से घूस दें ({n} निष्क)',
    run: 'भागें',
    fine_paid: 'दण्ड भरा: {n} निष्क। रक्षक तुम्हें जाने देते हैं।',
    bribe_taken: 'वह {n} निष्क कमरबंद में खोंसकर मुँह फेर लेता है।',
    cells: 'दण्ड के लिए धन नहीं: कारागार में एक रात।',
    released: 'भोर में छोड़ दिए गए। तुम्हारी वस्तुएँ तुम्हें लौटा दी गईं।',
    busted: 'नगर-रक्षकों ने पकड़ लिया',
    busted_fine: 'नगर-रक्षकों ने पकड़ लिया: {n} निष्क दण्ड',
    busted_free: 'नगर-रक्षकों ने पकड़ लिया: मार और चेतावनी',
  },
};
export const hw = (lang, k, n) => {
  const L = HW[lang] || HW.en; const s = L[k] ?? HW.en[k] ?? k;
  return n === undefined || typeof s !== 'string' ? s : s.replace('{n}', fmtN(n));
};
export const fmtN = (n) => String(Math.round(n * 100) / 100);

// the shared word tables get the few words they show for us (the context button, the Dharma feed, the name tag)
const add = (o, k, v) => { if (o && !(k in o)) o[k] = v; };
add(W.en, 'yield', 'Yield'); add(W.hi, 'yield', 'समर्पण');
add(W.en, 'why_yielded_to_the_law', 'you yielded to the law'); add(W.hi, 'why_yielded_to_the_law', 'तुमने विधि के आगे सिर झुकाया');
add(W.en, 'why_bribed_the_watch', 'you bribed the watch'); add(W.hi, 'why_bribed_the_watch', 'तुमने रक्षक को घूस दी');
add(NAMES, 'npc_x_watchman', { en: 'Watchman', hi: 'नगर-रक्षक' });
