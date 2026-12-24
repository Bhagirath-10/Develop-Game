// Words of the strange things (mystery.js, doc 18 CU6) in English and Hindi: the one line shown when one is found, its
// name and lore line for Kirti, the count line and the Chronicle's row.  Never an explanation.  Short simple words
// (wave-2 text rules: a line of at most 12 words).
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.

export const MW = {
  en: {
    count: 'Strange things: {n} of {m}', row: 'Strange things', group: 'Strange things', group_line: 'Things seen, never explained.',
    line: {
      lamp: 'A lamp floats on the river. No one is near.',
      prints: 'The footprints end at the wall.',
      well: 'A voice recites in the well. No one is there.',
      deer: 'A white deer in the mist. Then only mist.',
      wheel: 'An old wheel hums in the wind.',
      figure: 'The one on the wall is gone.',
      drum: 'The drum stops. The field is empty.',
      ruts: 'The wheel marks end here, in the open field.',
    },
    name: {
      lamp: 'Lamp on the river', prints: 'Footprints at the wall', well: 'Voice in the well', deer: 'White deer',
      wheel: 'Humming wheel', figure: 'Watcher on the wall', drum: 'Drum in the field', ruts: 'Track in the field',
    },
    lore: {
      lamp: 'It burned on the dark water, far from any hand.',
      prints: 'Bare feet walked to the wall, and no farther.',
      well: 'At dawn the old well spoke old verses.',
      deer: 'It stood in the dawn mist, and was gone.',
      wheel: 'A war wheel, half in the earth. It still sings.',
      figure: 'Someone watched from the wall at dusk.',
      drum: 'A war drum, and no war yet.',
      ruts: 'A chariot came this far. Then nothing.',
    },
  },
  hi: {
    count: 'अजीब बातें: {m} में से {n}', row: 'अजीब बातें', group: 'अजीब बातें', group_line: 'जो देखा, पर कभी समझ न आया।',
    line: {
      lamp: 'नदी पर एक दीया तैरता है। पास कोई नहीं।',
      prints: 'पैरों के निशान दीवार पर समाप्त होते हैं।',
      well: 'कुएँ में कोई पाठ करता है। वहाँ कोई नहीं।',
      deer: 'धुंध में एक सफ़ेद हिरण। फिर बस धुंध।',
      wheel: 'एक पुराना पहिया हवा में गुनगुनाता है।',
      figure: 'दीवार पर जो था, वह चला गया।',
      drum: 'ढोल रुक गया। खेत खाली है।',
      ruts: 'पहियों के निशान यहीं, खुले खेत में समाप्त।',
    },
    name: {
      lamp: 'नदी पर दीया', prints: 'दीवार पर पदचिह्न', well: 'कुएँ में आवाज़', deer: 'सफ़ेद हिरण',
      wheel: 'गुनगुनाता पहिया', figure: 'दीवार पर कोई', drum: 'खेत में ढोल', ruts: 'खेत में लीक',
    },
    lore: {
      lamp: 'अँधेरे जल पर जला, किसी हाथ से दूर।',
      prints: 'नंगे पैर दीवार तक आए, आगे नहीं।',
      well: 'भोर में पुराना कुआँ पुराने मंत्र बोला।',
      deer: 'भोर की धुंध में खड़ा था, फिर नहीं।',
      wheel: 'युद्ध का पहिया, आधा धरती में। अब भी गाता है।',
      figure: 'साँझ को दीवार से कोई देख रहा था।',
      drum: 'युद्ध का ढोल, और युद्ध अभी नहीं।',
      ruts: 'एक रथ यहाँ तक आया। फिर कुछ नहीं।',
    },
  },
};

// a word in the language (English if missing); o fills {keys}
export function mw(lang, k, o) {
  const L = MW[lang] || MW.en; let s = L[k] ?? MW.en[k] ?? k;
  if (o && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (m, x) => (o[x] != null ? o[x] : m));
  return s;
}
// one of the per-thing words: line, name, lore
export function mwOf(lang, k, id) { const L = MW[lang] || MW.en; return (L[k] && L[k][id]) || MW.en[k][id] || id; }
