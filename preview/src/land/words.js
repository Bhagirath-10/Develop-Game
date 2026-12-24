// The land's words (src/land, the pause map): short, English and Hindi.  PREVIEW TRANSLATION (not yet checked by a
// translator), like the other Hindi tables of the preview.
export const LW = {
  en: {
    travel: 'Ride there', travel_to: 'Ride to {p}', travel_mins: '{m} min ride', travel_far: 'Find it first', travel_busy: 'Not now',
    travel_wanted: 'The watch is after you', travel_from: 'Ride from a town or camp', riding: 'Riding to {p}…', arrived: '{p}', ferry: 'Ferry', ferry_cross: 'Crossing the {r}…', ford: 'Ford',
    capital: 'Capital', town: 'Town', city: 'City', village: 'Village', hamlet: 'Hamlet', camp: 'Camp', herders_camp: 'Herders', ashrama: 'Hermitage',
    war_camp: 'War camp', fort: 'Fort', hill_fort: 'Hill fort', ghat_village: 'Ferry village', forest_village: 'Forest village',
    unexplored: 'Not seen yet', found: 'Found: {p}', bharata: 'Bharata', heartland: 'Kuru land', to_gate: 'To {p}',
    places: 'Places', fast: 'Ride', road: 'Road', river: 'River', forest: 'Forest', hills: 'Hills',
  },
  hi: {
    travel: 'वहाँ चलें', travel_to: '{p} चलें', travel_mins: '{m} मिनट की सवारी', travel_far: 'पहले वहाँ जाएँ', travel_busy: 'अभी नहीं',
    travel_wanted: 'पहरेदार पीछे हैं', travel_from: 'किसी नगर या डेरे से चलें', riding: '{p} की ओर…', arrived: '{p}', ferry: 'नाव घाट', ferry_cross: '{r} पार…', ford: 'उथला घाट',
    capital: 'राजधानी', town: 'नगर', city: 'नगर', village: 'गाँव', hamlet: 'पुरवा', camp: 'डेरा', herders_camp: 'गोप डेरा', ashrama: 'आश्रम',
    war_camp: 'युद्ध शिविर', fort: 'दुर्ग', hill_fort: 'पहाड़ी दुर्ग', ghat_village: 'घाट गाँव', forest_village: 'वन गाँव',
    unexplored: 'अभी नहीं देखा', found: 'मिला: {p}', bharata: 'भारत', heartland: 'कुरु देश', to_gate: '{p} की ओर',
    places: 'स्थान', fast: 'सवारी', road: 'मार्ग', river: 'नदी', forest: 'वन', hills: 'पहाड़ियाँ',
  },
};
export function lw(lang, k, vars) {
  let s = (LW[lang] && LW[lang][k]) || LW.en[k] || k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace('{' + a + '}', b);
  return s;
}
// the places of the plan in Hindi (regions.json settlements)
export const PLACE_HI = {
  hastinapura: 'हस्तिनापुर', kuru_goshtha: 'कुरुओं के गोठ', hastina_ghat: 'घाट का पुरवा', kumbha_grama: 'कुम्हारों का गाँव', vyadha_camp: 'व्याधों का डेरा',
  angara_hamlet: 'कोयले वालों का पुरवा', nishada_village: 'निषाद गाँव', madhu_camp: 'मधु वालों का डेरा', vana_hamlet: 'वन के किनारे का पुरवा',
  varanavata: 'वारणावत', hindon_grama: 'हिंडन घाट गाँव', naga_village: 'नाग गाँव', indraprastha: 'इंद्रप्रस्थ', settlers_grama: 'बसने वालों का गाँव',
  ridge_quarry_camp: 'पत्थर खदान डेरा', ghosha_1: 'यमुना का गोप डेरा', ghosha_2: 'कुओं का गोप डेरा', jangala_grama: 'कुएँ वाला गाँव',
  hill_grama: 'पहाड़ी गाँव', timber_camp: 'लकड़ी का डेरा', foothill_ashrama: 'तराई का आश्रम', gangadvara_ashrama: 'गंगाद्वार आश्रम',
  raft_camp: 'बेड़ों का डेरा', kheda_camp: 'हाथी पकड़ने वालों का डेरा', terai_grama: 'तराई गाँव', ahichchhatra: 'अहिच्छत्र',
  ramganga_grama: 'रामगंगा घाट गाँव', rice_grama: 'धान का गाँव', north_ghosha: 'उत्तर गोप डेरा', kampilya: 'काम्पिल्य', levy_camp: 'कर डेरा',
  kiln_grama: 'भट्ठों का गाँव', ganga_grama_s: 'गंगा घाट गाँव', east_grama: 'पूर्व मार्ग गाँव', ravine_hamlet: 'बीहड़ का पुरवा', ekachakra: 'एकचक्रा',
  doab_grama_1: 'जौ का गाँव', doab_grama_2: 'तालाब वाला गाँव', doab_grama_3: 'लोहारों का गाँव', doab_grama_4: 'जुलाहों का गाँव',
  doab_waystation: 'मार्ग चौकी', mathura: 'मथुरा', vraja_1: 'ग्वालों का गाँव', vraja_2: 'पहाड़ी के ग्वाले', yamuna_grama_s: 'निचली यमुना गाँव',
  viratanagara: 'विराटनगर', upaplavya: 'उपप्लव्य', matsya_ghosha_1: 'राजकीय गोशाला', matsya_ghosha_2: 'दक्षिण गोशाला', hill_hamlet_m1: 'पहाड़ी गोपों का पुरवा',
  hill_fort_m: 'सीमा दुर्ग', exile_ashrama: 'पांडवों का वनवास आश्रम', kaurava_cattle_camp: 'कौरव गोशाला डेरा', pilgrim_camp: 'तीर्थयात्री डेरा',
  pandava_camp: 'पांडव शिविर', kaurava_camp: 'कौरव शिविर', kshetra_grama: 'क्षेत्र गाँव', prasthala: 'प्रस्थल',
  girivraja: 'गिरिव्रज', magadha_grama: 'घाटी का गाँव', manipura: 'मणिपुर', dwaraka: 'द्वारका', fisher_grama: 'मछुआरों का गाँव', takshashila: 'तक्षशिला', shakala: 'शाकल (मद्र)', kamboja_camp: 'घोड़ा-व्यापारियों का डेरा',
};
// the far lands of the Bharata view (real places, by their old names) and where the four roads go
export const FAR_PLACES = [
  { id: 'dwaraka', en: 'Dwaraka', hi: 'द्वारका', lon: 68.97, lat: 22.24, kind: 'capital' },
  { id: 'girivraja', en: 'Girivraja', hi: 'गिरिव्रज', lon: 85.42, lat: 25.03, kind: 'capital' },
  { id: 'takshashila', en: 'Takshashila', hi: 'तक्षशिला', lon: 72.84, lat: 33.75, kind: 'capital' },
  { id: 'kashi', en: 'Kashi', hi: 'काशी', lon: 83.0, lat: 25.32, kind: 'city' },
  { id: 'prayaga', en: 'Prayaga', hi: 'प्रयाग', lon: 81.85, lat: 25.43, kind: 'tirtha' },
  { id: 'shakala', en: 'Shakala', hi: 'शाकल', lon: 74.52, lat: 32.49, kind: 'town' },
  { id: 'avanti', en: 'Avanti', hi: 'अवंती', lon: 75.77, lat: 23.18, kind: 'city' },
  { id: 'chedi', en: 'Chedi', hi: 'चेदि', lon: 79.9, lat: 24.2, kind: 'kingdom' },
  { id: 'vidarbha', en: 'Vidarbha', hi: 'विदर्भ', lon: 78.0, lat: 20.7, kind: 'kingdom' },
  { id: 'kalinga', en: 'Kalinga', hi: 'कलिंग', lon: 85.8, lat: 20.3, kind: 'kingdom' },
  { id: 'pragjyotisha', en: 'Pragjyotisha', hi: 'प्राग्ज्योतिष', lon: 91.7, lat: 26.15, kind: 'kingdom' },
  { id: 'sindhu', en: 'Sindhu', hi: 'सिंधु', lon: 68.5, lat: 26.5, kind: 'kingdom' },
  { id: 'kosala', en: 'Kosala', hi: 'कोसल', lon: 82.2, lat: 26.8, kind: 'kingdom' },
  { id: 'anga', en: 'Anga', hi: 'अंग', lon: 87.0, lat: 25.25, kind: 'kingdom' },
  { id: 'vanga', en: 'Vanga', hi: 'वंग', lon: 89.5, lat: 23.5, kind: 'kingdom' },
  { id: 'dakshina', en: 'Dakshinapatha', hi: 'दक्षिणापथ', lon: 77.5, lat: 15.5, kind: 'kingdom' },
  { id: 'kamboja', en: 'Kamboja', hi: 'कम्बोज', lon: 70.5, lat: 35.2, kind: 'kingdom' },
  { id: 'kashmira', en: 'Kashmira', hi: 'कश्मीर', lon: 74.8, lat: 34.1, kind: 'kingdom' },
];
// the big land names of the Bharata view (painted across the land)
export const LAND_NAMES = [
  { en: 'HIMAVAT', hi: 'हिमवान', lon: 80.5, lat: 31.3, size: 1.4, rot: -0.28 },
  { en: 'MARU (the desert)', hi: 'मरुभूमि', lon: 71.5, lat: 27.0, size: 1.1, rot: 0 },
  { en: 'VINDHYA', hi: 'विंध्य', lon: 79.0, lat: 23.0, size: 1.1, rot: -0.12 },
  { en: 'SAGARA (the sea)', hi: 'सागर', lon: 64.5, lat: 17.0, size: 1.2, rot: 0 },
  { en: 'GANGA', hi: 'गंगा', lon: 86.0, lat: 24.3, size: 0.8, rot: 0.15, river: true },
];
