// Words of the plan card (src/game/approach.js, docs/design/18-gta-research.md MS9): short, English and Hindi.
const W = {
  en: {
    head: 'Choose your way',
    dharma: 'Dharma',
    even: 'even',
    do_first: 'Do first:',
    prep_done: 'Prep done',
    locked: 'Locked',
    prep_do: 'Do the prep first.',
    not_yours: 'This way is not open to you.',
    find: 'Find the P on the map.',
    prep_first: 'Prep first',
    later: 'Later',
    tap: 'Tap a way',
    keys: 'Press 1–3',
  },
  hi: {
    head: 'अपना रास्ता चुनो',
    dharma: 'धर्म',
    even: 'सम',
    do_first: 'पहले करो:',
    prep_done: 'तैयारी पूरी',
    locked: 'बंद',
    prep_do: 'पहले तैयारी करो।',
    not_yours: 'यह रास्ता तुम्हारे लिए नहीं है।',
    find: 'नक्शे पर P ढूँढो।',
    prep_first: 'पहले तैयारी',
    later: 'बाद में',
    tap: 'कोई रास्ता छुओ',
    keys: '1–3 दबाओ',
  },
};
export function aw(lang, k) { return (W[lang] && W[lang][k]) || W.en[k] || k; }
