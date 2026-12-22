// The words of the mission's small games (systems.js drawMinigame): a short title for each, the round, the help line,
// in English and Hindi.  No build words ("preview minigame") and no raw ids ("recite message") on screen.
export const MG_WORDS = {
  en: {
    recite_message: 'Say it back', wheel_fitting: 'Fit the wheel', tracking: 'Read the tracks', wrestling: 'Wrestle', archery: 'Shoot',
    dice: 'Throw the dice', chariot_race: 'Drive', forge: 'Strike the iron', other: 'Get it right',
    round: 'Round {n} / {of}', wins: 'Hits {n} / {of}', help_kb: 'E or click: stop in the green', help_touch: 'Tap: stop in the green',
    race_go: 'Go! Follow the marks', race_go_laps: 'Go! {n} laps', race_lap: 'Lap {n} / {of}', near_place: 'Near: {p}',
  },
  hi: {
    recite_message: 'दोहराएँ', wheel_fitting: 'पहिया बिठाएँ', tracking: 'पदचिह्न पढ़ें', wrestling: 'कुश्ती', archery: 'निशाना लगाएँ',
    dice: 'पासा फेंकें', chariot_race: 'रथ हाँकें', forge: 'लोहा पीटें', other: 'ठीक से करें',
    round: 'दौर {n} / {of}', wins: 'सफल {n} / {of}', help_kb: 'E या क्लिक: हरे में रोकें', help_touch: 'छुएँ: हरे में रोकें',
    race_go: 'चलो! निशानों के पीछे', race_go_laps: 'चलो! {n} चक्कर', race_lap: 'चक्कर {n} / {of}', near_place: '{p} के पास',
  },
};
export function mgw(lang, k, o) {
  const L = MG_WORDS[lang === 'hi' ? 'hi' : 'en']; let s = L[k] ?? MG_WORDS.en[k] ?? L.other;
  if (o) for (const [a, b] of Object.entries(o)) s = s.replace('{' + a + '}', b);
  return s;
}

// "Say it back" in Hindi: the words of the messages one by one (the data keeps them in English, a|b|c; the answer is
// still checked on the English word, only what is shown changes).  A word not here is shown as it is.
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.
const RECITE_HI = {
  chamberlain: 'कंचुकी', asks: 'माँगते', head_boatman: 'मुख्य-नाविक', twenty: 'बीस', ten: 'दस', boats: 'नावें', at: 'पर', eastern_steps: 'पूर्वी-घाट',
  before: 'पहले', dawn: 'भोर', "king's_herds": 'राजा-के-झुंड', cross: 'पार', ready: 'तैयार', but: 'पर', river: 'नदी', high: 'चढ़ी', send: 'भेजो',
  herds: 'झुंड', second: 'दूसरा', watch: 'पहर', the: '', bhagadugha: 'भागदुघ', comes: 'आता', full: 'पूरा', moon: 'चाँद', to: 'को', count: 'गिनने',
  "king's": 'राजा का', share: 'भाग', drive: 'हाँको', yamuna: 'यमुना', ford: 'घाट', will: 'होंगे', be: 'रहें', wells: 'कुएँ', are: 'हैं', low: 'कम',
  salt: 'नमक', gandhara: 'गांधार', man: 'आदमी', pays: 'देता', dice: 'पासा', keeper: 'रखवाला', his: 'उसका', watcher: 'जासूस', went: 'गया',
  house: 'घर', of: 'का', shakuni: 'शकुनि', drupada: 'द्रुपद', sends: 'भेजते', greeting: 'नमस्कार', ganga: 'गंगा', fords: 'घाट', kampilya: 'काम्पिल्य',
  closed: 'बंद', by: 'से', flood: 'बाढ़', until: 'तक', new: 'नया', taken: 'पकड़ा', alive: 'जीवित', teachers_fee: 'गुरु-दक्षिणा', paid: 'चुकी',
  land: 'भूमि', north: 'उत्तर', is: 'है', drona_s: 'द्रोण की', princes: 'राजकुमार', home: 'घर', in: 'में', days: 'दिन', sons: 'पुत्र',
  dhritarashtra: 'धृतराष्ट्र', broke: 'तोड़ा', gate: 'द्वार', three: 'तीन', jailers: 'कारापाल', first: 'पहला', keys: 'चाबियाँ', with: 'साथ',
  old: 'बूढ़ा', one: 'एक', who: 'जो', sleeps: 'सोता', after: 'बाद', drums: 'नगाड़े', twelve: 'बारह', carts: 'गाड़ियाँ', barley: 'जौ', four: 'चार',
  ghee: 'घी', and: 'और', oil: 'तेल', two: 'दो', hides: 'खालें', arrows: 'बाण', every: 'हर', cart: 'गाड़ी', counted: 'गिनी', going: 'जाते',
  coming: 'आते', lac: 'लाख', resin: 'राल', hemp: 'सन',
};
export function reciteWord(lang, w) {
  const s = String(w);
  if (lang === 'hi') { const k = s.toLowerCase(); const t = RECITE_HI[k] ?? RECITE_HI[k.replace(/ /g, '_')]; if (t) return t; if (t === '') return '—'; }
  return s.replace(/_/g, ' ');
}
