// The few words of the armies on the field (army.js), English and Hindi: short, as the HUD rules ask.
const W = {
  en: { arrows: 'Arrows! See the red ring. Keep moving.', hit: 'Arrows hit you' },
  hi: { arrows: 'बाण! लाल घेरा देखो। चलते रहो।', hit: 'बाण लगे' },
};
export const AW = (lang, k) => (W[lang] && W[lang][k]) || W.en[k] || k;
