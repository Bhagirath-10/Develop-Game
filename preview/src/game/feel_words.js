// Words of the mission and work moments (feel.js), English and Hindi: short, a glance each.
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.
export const FW = {
  en: {
    passed: 'Mission passed', job_won: 'Won', job_lost: 'Lost', job_done: 'Done', failed: 'Mission failed',
    fainted: 'Fainted', fainted_sub: 'You fall. You wake up sore.', seized: 'Seized by the watch', seized_fine: 'Fine paid: {n} nishka', seized_free: 'Let go with a warning',
    nishka: 'nishka', dharma: 'Dharma', kirti: 'Kirti', xp: 'Skill',
    call: 'Message', call_ride: 'A doota rides beside you', call_from: 'From {who}',
    morning: 'Morning', noon: 'Midday', afternoon: 'Afternoon', evening: 'Evening',
    j_courier: 'Courier run', j_malla: 'Wrestling bout', j_archery: 'Archery contest', j_race: 'Horse race', j_bounty: 'Bandit bounty',
    jl_courier: 'Run the letter. Beat the time.', jl_malla: 'Fists only. Throw him.', jl_archery: 'Beat the range archer.', jl_race: 'Ride round the post. Be back first.', jl_bounty: 'Catch Vrika. Alive pays more.',
    wager: 'Bet {n} nishka', record: 'Best', cheer: 'The crowd cheers', nod: 'The watch nods',
  },
  hi: {
    passed: 'मिशन पूरा', job_won: 'जीत', job_lost: 'हार', job_done: 'पूरा', failed: 'मिशन विफल',
    fainted: 'मूर्छित', fainted_sub: 'तुम गिर पड़े। दर्द के साथ जागे।', seized: 'पहरे ने पकड़ा', seized_fine: 'दंड दिया: {n} निष्क', seized_free: 'चेतावनी देकर छोड़ा',
    nishka: 'निष्क', dharma: 'धर्म', kirti: 'कीर्ति', xp: 'कौशल',
    call: 'संदेश', call_ride: 'दूत साथ-साथ दौड़ता है', call_from: '{who} से',
    morning: 'सुबह', noon: 'दोपहर', afternoon: 'तीसरा पहर', evening: 'संध्या',
    j_courier: 'दूत की दौड़', j_malla: 'कुश्ती', j_archery: 'धनुष प्रतियोगिता', j_race: 'घुड़दौड़', j_bounty: 'दस्यु पर इनाम',
    jl_courier: 'पत्र पहुँचाओ। समय से पहले।', jl_malla: 'सिर्फ़ मुक्के। उसे गिराओ।', jl_archery: 'धनुर्धर से आगे निकलो।', jl_race: 'खंभा घूमकर पहले लौटो।', jl_bounty: 'वृक को पकड़ो। ज़िंदा पर ज़्यादा।',
    wager: '{n} निष्क दाँव', record: 'सर्वश्रेष्ठ', cheer: 'भीड़ जयकार करती है', nod: 'पहरा सिर हिलाता है',
  },
};
// the big towns, for the place line of a mission's start (a place near one of them)
export const TOWNS = {
  hastinapura: ['Hastinapura', 'हस्तिनापुर'], indraprastha: ['Indraprastha', 'इंद्रप्रस्थ'], kampilya: ['Kampilya', 'काम्पिल्य'],
  varanavata: ['Varanavata', 'वारणावत'], ekachakra: ['Ekachakra', 'एकचक्रा'], dwaraka: ['Dwaraka', 'द्वारका'], viratanagara: ['Viratanagara', 'विराटनगर'],
  upaplavya: ['Upaplavya', 'उपप्लव्य'], girivraja: ['Girivraja', 'गिरिव्रज'], ahichchhatra: ['Ahichchhatra', 'अहिच्छत्र'], prasthala: ['Prasthala', 'प्रस्थल'],
  kaurava_camp: ['Kurukshetra', 'कुरुक्षेत्र'], pandava_camp: ['Kurukshetra', 'कुरुक्षेत्र'], kshetra_grama: ['Kurukshetra', 'कुरुक्षेत्र'],
  hastina_ghat: ['Hastinapura', 'हस्तिनापुर'], kuru_goshtha: ['Kuru pastures', 'कुरु गोष्ठ'],
};
// the places of the old maps (regions.json POIs) and the town they belong to
export const POI_TOWN = {
  raja_nivesana: 'hastinapura', sabha_hall: 'hastinapura', school_of_arms: 'hastinapura', arena: 'hastinapura', arena_road: 'hastinapura', hastina_steps: 'hastinapura',
  hastina_ferry: 'hastinapura', hastina_shmashana: 'hastinapura', indra_pole_ground: 'hastinapura', great_banyan_kuru: 'hastinapura',
  lac_house: 'varanavata', tunnel_mouth: 'varanavata', pashupati_festival: 'varanavata',
};
export function fw(lang, k, vars) {
  let s = (FW[lang] && FW[lang][k]) ?? FW.en[k] ?? k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace('{' + a + '}', b);
  return s;
}
