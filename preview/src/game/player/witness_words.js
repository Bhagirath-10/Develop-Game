// Words of the witness (doc 18 CE4, heat_witness.js) in English and Hindi: short, simple, one line each.
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.
import { W } from './words.js';
import { fmtN } from './heat_words.js';

export const WIT_WORDS = {
  en: {
    runs: 'A witness runs to the guards!',
    hint: 'Catch him before he gets there',
    shout: ['Guards! Guards!', 'Help! I saw it!', 'To the watch!'],
    caught: 'You caught him.',
    pay: 'Pay him {n} nishka',
    scare: 'Scare him off',
    let_go: 'Let him go',
    paid: 'He takes it. He saw nothing.',
    scared: 'He runs home. He will not tell.',
    stopped: 'He will not tell now.',
    told: 'He told the guards!',
    told_gone: 'He told the guards. They search there.',
    conch: 'A guard blows the conch!',
    unseen: 'No one saw',
    blip: 'Witness', post: 'Watch post',
    plead: ['Please, let me go!', 'I saw nothing!'],
  },
  hi: {
    runs: 'एक गवाह प्रहरियों के पास भागा!',
    hint: 'पहुँचने से पहले उसे पकड़ो',
    shout: ['प्रहरी! प्रहरी!', 'बचाओ! मैंने देखा!', 'चौकी चलो!'],
    caught: 'तुमने उसे पकड़ लिया।',
    pay: 'उसे {n} निष्क दो',
    scare: 'डराकर भगाओ',
    let_go: 'जाने दो',
    paid: 'उसने ले लिया। उसने कुछ नहीं देखा।',
    scared: 'वह घर भागा। वह नहीं बताएगा।',
    stopped: 'अब वह नहीं बताएगा।',
    told: 'उसने प्रहरियों को बता दिया!',
    told_gone: 'उसने बता दिया। प्रहरी वहाँ ढूँढते हैं।',
    conch: 'प्रहरी ने शंख फूँका!',
    unseen: 'किसी ने नहीं देखा',
    blip: 'गवाह', post: 'चौकी',
    plead: ['छोड़ दो मुझे!', 'मैंने कुछ नहीं देखा!'],
  },
};
export const ww = (lang, k, n) => {
  const L = WIT_WORDS[lang] || WIT_WORDS.en; let s = L[k] ?? WIT_WORDS.en[k] ?? k;
  if (Array.isArray(s)) s = s[Math.floor(Math.random() * s.length)];
  return n === undefined ? s : s.replace('{n}', fmtN(n));
};

// the Dharma feed's reasons (hero.addDharma(n, why) looks up why_<why>)
const add = (o, k, v) => { if (o && !(k in o)) o[k] = v; };
add(W.en, 'why_paid_a_witness', 'you paid a witness'); add(W.hi, 'why_paid_a_witness', 'तुमने गवाह को पैसे दिए');
add(W.en, 'why_scared_a_witness', 'you scared a witness'); add(W.hi, 'why_scared_a_witness', 'तुमने गवाह को डराया');
