// The words of the mission's small games (systems.js drawMinigame): a short title for each, the round, the help line,
// in English and Hindi.  No build words ("preview minigame") and no raw ids ("recite message") on screen.
export const MG_WORDS = {
  en: {
    recite_message: 'Say it back', wheel_fitting: 'Fit the wheel', tracking: 'Read the tracks', wrestling: 'Wrestle', archery: 'Shoot',
    dice: 'Throw the dice', chariot_race: 'Drive', forge: 'Strike the iron', other: 'Get it right',
    round: 'Round {n} / {of}', wins: 'Hits {n} / {of}', help_kb: 'E or click: stop in the green', help_touch: 'Tap: stop in the green',
  },
  hi: {
    recite_message: 'दोहराएँ', wheel_fitting: 'पहिया बिठाएँ', tracking: 'पदचिह्न पढ़ें', wrestling: 'कुश्ती', archery: 'निशाना लगाएँ',
    dice: 'पासा फेंकें', chariot_race: 'रथ हाँकें', forge: 'लोहा पीटें', other: 'ठीक से करें',
    round: 'दौर {n} / {of}', wins: 'सफल {n} / {of}', help_kb: 'E या क्लिक: हरे में रोकें', help_touch: 'छुएँ: हरे में रोकें',
  },
};
export function mgw(lang, k, o) {
  const L = MG_WORDS[lang === 'hi' ? 'hi' : 'en']; let s = L[k] ?? MG_WORDS.en[k] ?? L.other;
  if (o) for (const [a, b] of Object.entries(o)) s = s.replace('{' + a + '}', b);
  return s;
}
