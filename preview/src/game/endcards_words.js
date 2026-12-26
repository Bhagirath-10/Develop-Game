// The words of the cards at the edges of the story (src/game/endcards.js, src/ui/eve.js; doc 18 OB2, OB6, CE5), in
// English and Hindi.  Short and soft (wave-2 text rules): a card line at most ~6 words, a spoken line at most ~12.
// The title card shows the name in both scripts whatever the language (OB2: "Name + subtitle in Devanagari and Latin").
export const EW = {
  en: {
    dawn: 'Hastinapura · Dawn',
    skip: 'Skip',
    deeds: 'Your deeds will decide how this story ends.',
    wheel: 'Your choice turns the wheel',
    eve: 'The eve of the last day',
    eve_sub: 'Try other choices',
    after: 'After the war',
    place: 'Hastinapura',
    found: 'Endings found',
    // the townsfolk after the war (Stri and Shanti Parva: the women on the field, the pyres, the river of ash)
    mourn: [
      'My son did not come back from the field.',
      'So many pyres. The river is grey with ash.',
      'Eighteen days, and the city is half empty.',
      'Who will sing for the ones who fell?',
      'The women still walk to the field at dawn.',
      'Peace, they say. It is very quiet.',
      'Light a lamp for them tonight.',
      'The king does not smile any more.',
    ],
  },
  hi: {
    dawn: 'हस्तिनापुर · भोर',
    skip: 'छोड़ें',
    deeds: 'तुम्हारे कर्म तय करेंगे कि इस कथा का अंत क्या हो।',
    wheel: 'तुम्हारा चुनाव चक्र घुमाता है',
    eve: 'अंतिम दिन से पहले की साँझ',
    eve_sub: 'दूसरे चुनाव आज़माओ',
    after: 'युद्ध के बाद',
    place: 'हस्तिनापुर',
    found: 'देखे हुए अंत',
    mourn: [
      'मेरा बेटा रणभूमि से नहीं लौटा।',
      'कितनी चिताएँ। नदी राख से धूसर है।',
      'अठारह दिन, और नगर आधा खाली।',
      'जो गिरे, उनके गीत कौन गाएगा?',
      'स्त्रियाँ अब भी भोर में रणभूमि जाती हैं।',
      'कहते हैं, अब शांति है। कितना सन्नाटा है।',
      'आज रात उनके लिए दीप जलाओ।',
      'राजा अब मुस्कुराते नहीं।',
    ],
  },
};
// both scripts of the name and the subtitle (the title card)
export const NAME = { latin: 'RATHAYUGA', dev: 'रथयुग', sub: 'Rise of a Maharathi', subDev: 'एक महारथी का उदय' };
export const ew = (lang, k) => (EW[lang] && EW[lang][k]) ?? EW.en[k] ?? k;
