// Writes site/assets/game/ui_data.json, the data the menus read (src/ui): the 18 chapters with their story missions
// (from game/missions/*.json: id, kind, chapter, title, summary), the heartland plan for the pause map (regions, rivers,
// roads, the biome of every 1 km tile, from game/world/regions.json) and the parts of game/ui/ui.json the menus use
// (settings defaults, save slots, languages, blips).  Run by `npm run build` after copy_data.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PEOPLE } from './kirti_words.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const OUT = path.resolve(HERE, '../../site/assets/game/ui_data.json');
const read = (f) => JSON.parse(fs.readFileSync(path.join(REPO, f), 'utf8'));
// the people of the story a mission brings the hero to (Kirti's "People met", kirti_words.js PEOPLE): any of them named
// in the mission file as an id (`drona` or `npc_drona`: a giver, a speaker, a spawn)
const CAST = new Map(PEOPLE.flatMap(([id]) => [[id, id], ['npc_' + id, id]]));
const castOf = (m) => { const out = new Set(); JSON.stringify(m).replace(/"([a-z0-9_]+)"/g, (x, k) => { if (CAST.has(k)) out.add(CAST.get(k)); return x; }); return [...out]; };

// Chapter names, parvas and what happens in the epic: design/gen_boards.py (CH) and doc 02 B2.  The Hindi is a
// PREVIEW TRANSLATION made for the review page, not yet checked by a translator.
const CHAPTERS = [
  ['The School of Arms', 'शस्त्र-विद्यालय', 'Adi Parva', 'आदि पर्व', 'The Kuru princes train under Drona. Ekalavya, a Nishada prince, gives his thumb as the teacher\'s fee.', 'कुरु राजकुमार द्रोण से शिक्षा पाते हैं। निषाद राजकुमार एकलव्य गुरु-दक्षिणा में अपना अँगूठा दे देता है।'],
  ['The Display of Arms', 'शस्त्र-प्रदर्शन', 'Adi Parva', 'आदि पर्व', 'The princes show their skill before the city. Karna challenges Arjuna and Duryodhana makes him king of Anga.', 'राजकुमार नगर के सामने अपना कौशल दिखाते हैं। कर्ण अर्जुन को ललकारता है और दुर्योधन उसे अंग का राजा बना देता है।'],
  ['The Teacher\'s Fee', 'गुरु-दक्षिणा', 'Adi Parva', 'आदि पर्व', 'The pupils of Drona raid Panchala and capture King Drupada. Panchala is cut in two.', 'द्रोण के शिष्य पांचाल पर चढ़ाई करते हैं और राजा द्रुपद को बंदी बना लेते हैं। पांचाल दो भागों में बँट जाता है।'],
  ['The House of Lac', 'लाक्षागृह', 'Adi Parva', 'आदि पर्व', 'Purochana builds a house of lac for Duryodhana. Vidura sends a miner who digs a tunnel, and the Pandavas escape the fire.', 'पुरोचन दुर्योधन के लिए लाख का घर बनाता है। विदुर एक खनिक भेजते हैं जो सुरंग खोदता है, और पाण्डव आग से बच निकलते हैं।'],
  ['The Bride of Panchala', 'पांचाल की वधू', 'Adi Parva', 'आदि पर्व', 'Arjuna, dressed as a brahmin, wins Draupadi at the bow contest. The kings brawl.', 'ब्राह्मण के वेश में अर्जुन धनुष-प्रतियोगिता में द्रौपदी को जीतते हैं। राजा आपस में भिड़ जाते हैं।'],
  ['Khandavaprastha', 'खाण्डवप्रस्थ', 'Adi Parva', 'आदि पर्व', 'The kingdom is divided. Indraprastha is built. Khandava forest is burned and the Nagas lose their home.', 'राज्य बँट जाता है। इन्द्रप्रस्थ बसता है। खाण्डव वन जलता है और नागों का घर छिन जाता है।'],
  ['The Hall of Maya', 'मय सभा', 'Sabha Parva', 'सभा पर्व', 'Maya builds the great hall in fourteen months. Bhima kills Jarasandha of Magadha in a wrestling duel.', 'मय चौदह महीनों में महान सभा बनाता है। भीम मल्लयुद्ध में मगध के जरासंध को मार डालते हैं।'],
  ['The Four Quarters', 'चारों दिशाएँ', 'Sabha Parva', 'सभा पर्व', 'Arjuna marches north, Bhima east, Sahadeva south, Nakula west, and the kings pay tribute.', 'अर्जुन उत्तर, भीम पूर्व, सहदेव दक्षिण और नकुल पश्चिम की ओर जाते हैं, और राजा कर देते हैं।'],
  ['The Rajasuya', 'राजसूय', 'Sabha Parva', 'सभा पर्व', 'Kings bring tribute to the royal consecration. Krishna kills Shishupala of Chedi.', 'राजा राजसूय यज्ञ में भेंट लाते हैं। श्रीकृष्ण चेदि के शिशुपाल का वध करते हैं।'],
  ['The Dice', 'द्यूत', 'Sabha Parva', 'सभा पर्व', 'Shakuni plays for Duryodhana. Draupadi is dragged into the hall. The exile is set: twelve forest years and a thirteenth unrecognised.', 'शकुनि दुर्योधन की ओर से खेलता है। द्रौपदी को घसीटकर सभा में लाया जाता है। वनवास तय होता है: बारह वर्ष वन में और तेरहवाँ अज्ञात।'],
  ['The Forest Years', 'वनवास के वर्ष', 'Vana Parva', 'वन पर्व', 'Gandharvas capture Duryodhana on the cattle expedition. Jayadratha abducts Draupadi and is caught.', 'घोष-यात्रा में गन्धर्व दुर्योधन को बंदी बना लेते हैं। जयद्रथ द्रौपदी का हरण करता है और पकड़ा जाता है।'],
  ['The Hidden Year', 'अज्ञातवास', 'Virata Parva', 'विराट पर्व', 'The Pandavas serve King Virata in disguise. Bhima kills Kichaka. The Trigartas and the Kurus raid the cattle.', 'पाण्डव वेश बदलकर राजा विराट की सेवा करते हैं। भीम कीचक को मारते हैं। त्रिगर्त और कुरु गायें लूटने आते हैं।'],
  ['The Embassies', 'दूत-यात्राएँ', 'Udyoga Parva', 'उद्योग पर्व', 'Sanjaya and Krishna fail to make peace. Seven armies gather against eleven. The rules of fair war are agreed.', 'संजय और श्रीकृष्ण शांति नहीं करा पाते। सात अक्षौहिणी सेनाएँ ग्यारह के विरुद्ध जुटती हैं। धर्मयुद्ध के नियम तय होते हैं।'],
  ['The Ten Days of Bhishma', 'भीष्म के दस दिन', 'Bhishma Parva', 'भीष्म पर्व', 'Days 1 to 10. Bhishma commands the Kauravas and falls to Arjuna on the tenth day.', 'पहले से दसवें दिन तक। भीष्म कौरवों के सेनापति हैं और दसवें दिन अर्जुन के बाणों से गिरते हैं।'],
  ['The Wheel', 'चक्रव्यूह', 'Drona Parva', 'द्रोण पर्व', 'Days 11 to 15. Abhimanyu dies inside the wheel formation on day 13, Jayadratha on day 14, Drona on day 15.', 'ग्यारहवें से पंद्रहवें दिन तक। तेरहवें दिन अभिमन्यु चक्रव्यूह में मारा जाता है, चौदहवें दिन जयद्रथ, पंद्रहवें दिन द्रोण।'],
  ['Karna and Shalya', 'कर्ण और शल्य', 'Karna and Shalya Parvas', 'कर्ण और शल्य पर्व', 'Days 16 to 18. Karna falls on day 17. Shalya and Duryodhana fall on day 18.', 'सोलहवें से अठारहवें दिन तक। सत्रहवें दिन कर्ण गिरता है। अठारहवें दिन शल्य और दुर्योधन गिरते हैं।'],
  ['The Night Raid', 'रात का आक्रमण', 'Sauptika and Stri Parvas', 'सौप्तिक और स्त्री पर्व', 'Ashvatthama kills the sleeping camp. The women mourn on the field.', 'अश्वत्थामा सोते हुए शिविर का संहार करता है। स्त्रियाँ रणभूमि पर विलाप करती हैं।'],
  ['The Horse and the Sea', 'अश्व और सागर', 'Ashvamedhika and Mausala Parvas', 'आश्वमेधिक और मौसल पर्व', 'Arjuna follows the sacrificial horse for a year. The Yadavas destroy themselves and the sea takes Dwaraka.', 'अर्जुन एक वर्ष तक यज्ञ के अश्व के पीछे चलते हैं। यादव आपस में नष्ट हो जाते हैं और सागर द्वारका को निगल लेता है।'],
];
// short names of the heartland regions and rivers for the pause map (the game's own text, not writing on the land)
const REGION_HI = {
  hastinapura: ['Hastinapura', 'हस्तिनापुर'], kuru_hunting_forest: ['Kuru hunting forest', 'कुरु मृगया-वन'], nishada_forest: ['Nishada forest', 'निषाद वन'],
  hidimba_forest: ['Hidimba\'s forest', 'हिडिम्ब वन'], varanavata: ['Varanavata', 'वारणावत'], khandava: ['Khandava', 'खाण्डव'], indraprastha: ['Indraprastha', 'इन्द्रप्रस्थ'],
  kurujangala: ['Kurujangala', 'कुरुजांगल'], himavat_foothills: ['Foothills of Himavat', 'हिमवत की तलहटी'], gangadvara: ['Gangadvara', 'गंगाद्वार'],
  panchala_terai: ['Terai of Panchala', 'पांचाल तराई'], north_panchala: ['North Panchala', 'उत्तर पांचाल'], panchala_south: ['South Panchala', 'दक्षिण पांचाल'],
  charmanvati_ravines: ['Charmanvati ravines', 'चर्मण्वती के बीहड़'], doab_villages: ['Doab villages', 'दोआब के गाँव'], surasena: ['Surasena', 'शूरसेन'],
  matsya: ['Matsya', 'मत्स्य'], matsya_hills: ['Hills of Matsya', 'मत्स्य की पहाड़ियाँ'], kamyaka: ['Kamyaka', 'काम्यक वन'], dvaita: ['Dvaita', 'द्वैत वन'],
  sarasvati_banks: ['Sarasvati banks', 'सरस्वती तट'], kurukshetra: ['Kurukshetra', 'कुरुक्षेत्र'], trigarta_hills: ['Trigarta hills', 'त्रिगर्त पहाड़ियाँ'],
  magadha: ['Magadha', 'मगध'], anarta: ['Anarta', 'आनर्त'], gandhara: ['Gandhara', 'गान्धार'],
};
const RIVER_HI = { ganga: 'गंगा', yamuna: 'यमुना', sarasvati: 'सरस्वती', drishadvati: 'दृषद्वती', hiranvati: 'हिरण्वती', hindon: 'हिंडन', krishni: 'कृष्णी', ramganga: 'रामगंगा', banganga: 'बाणगंगा', charmanvati: 'चर्मण्वती' };

const missions = [];
for (const f of fs.readdirSync(path.join(REPO, 'game/missions')).sort()) {
  if (!f.endsWith('.json')) continue;
  const m = read(`game/missions/${f}`);
  const t = (x) => (x ? { key: x.key, en: x.en, ...(x.hi ? { hi: x.hi } : {}) } : null);
  // the campaign (src/game/campaign.js) decides what to show from these facts alone, before a mission file is fetched:
  // when it is open (availability), where it starts (trigger place, radius), how a random event comes (colour, chance)
  const tr = m.trigger || {}; const av = m.availability || {};
  missions.push({ id: m.id, kind: m.kind, chapter: m.chapter ?? null, title: t(m.title), summary: t(m.summary), hero: m.player?.start_as ?? null,
    letter: m.giver?.blip?.letter ?? null, side: (m.tags || []).find((x) => x === 'pandava_side' || x === 'kaurava_side') || (/_p$/.test(m.id) ? 'pandava_side' : /_k$/.test(m.id) ? 'kaurava_side' : null),
    place: tr.location ?? m.giver?.location ?? null, trigger: tr.type || null, radius: tr.radius_m ?? null, chance: tr.spawn_chance ?? null, ask: tr.ask_to_start !== false,
    colour: m.giver?.blip?.color ?? null, giver: m.giver?.npc ?? null, availability: { requires: av.requires || [], hours: av.hours || null, repeatable: !!av.repeatable, max_kings_men: av.max_kings_men ?? null },
    replay: !!(m.replay && m.replay.allowed), medals: (m.medals || []).length, great: (m.tags || []).some((x) => x === 'dharma_choice' || x === 'great_dharma_choice'), ...(castOf(m).length ? { cast: castOf(m) } : {}) });
}
// in story order: a mission comes after the missions its availability waits for (their `<id>.done` flag or pass)
{
  const deps = new Map();
  for (const f of fs.readdirSync(path.join(REPO, 'game/missions'))) {
    if (!f.endsWith('.json')) continue;
    const m = read(`game/missions/${f}`); const out = new Set();
    const walk = (r) => { if (!r || typeof r !== 'object') return; if (Array.isArray(r)) { r.forEach(walk); return; }
      if (r.type === 'flag' && /\.done$/.test(r.flag || '')) out.add(r.flag.slice(0, -5)); if (r.type === 'mission_passed') out.add(r.mission); walk(r.of); };
    walk(m.availability?.requires); deps.set(m.id, [...out]);
  }
  const depth = new Map(); const d = (id, seen = new Set()) => { if (depth.has(id)) return depth.get(id); if (seen.has(id)) return 0; seen.add(id);
    const v = Math.max(0, ...(deps.get(id) || []).filter((x) => deps.has(x)).map((x) => d(x, seen) + 1)); depth.set(id, v); return v; };
  missions.sort((a, b) => (a.chapter ?? 99) - (b.chapter ?? 99) || d(a.id) - d(b.id) || a.id.localeCompare(b.id));
}
// the flags each mission can set that a story mission waits for (rewards, outcomes, stage actions, answers), with the
// values: the campaign's progress guard (src/game/progress.js) sets a missing one from a mission the player passed
{
  const CH = new Set(['story', 'deed', 'prep']); const files = new Map();
  for (const f of fs.readdirSync(path.join(REPO, 'game/missions'))) if (f.endsWith('.json')) { const m = read(`game/missions/${f}`); files.set(m.id, m); }
  const need = new Set();
  const walkReq = (r) => { if (!r || typeof r !== 'object') return; if (Array.isArray(r)) { r.forEach(walkReq); return; } if (r.type === 'flag' && r.flag) need.add(r.flag); walkReq(r.of); };
  for (const m of files.values()) if (CH.has(m.kind)) walkReq(m.availability?.requires);
  for (const meta of missions) {
    const m = files.get(meta.id); if (!m) continue; const out = []; const seen = new Set();
    const add = (k, v) => { const key = k + '=' + JSON.stringify(v); if (need.has(k) && !seen.has(key)) { seen.add(key); out.push([k, v]); } };
    for (const [k, v] of Object.entries(m.rewards?.flags || {})) add(k, v);
    const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.do === 'set_flag' && o.flag) add(o.flag, o.value ?? true); if (o.flags && typeof o.flags === 'object' && !Array.isArray(o.flags)) for (const [k, v] of Object.entries(o.flags)) add(k, v); Object.values(o).forEach(walk); } };
    walk(m.outcomes); walk(m.stages); walk(m.dialogue);
    if (out.length) meta.sets = out;
  }
}
const regions = read('game/world/regions.json');
const ui = read('game/ui/ui.json');
const data = {
  about: 'Made by preview/src/ui/make_data.mjs from game/missions, game/world/regions.json and game/ui/ui.json. Hindi chapter and place names: preview translation.',
  chapters: CHAPTERS.map((c, i) => ({ n: i + 1, title: { en: c[0], hi: c[1] }, parva: { en: c[2], hi: c[3] }, event: { en: c[4], hi: c[5] } })),
  missions,
  // the four endings of chapter 18 (doc 02 B7): the outcomes of the last story mission, in the order the runner tries them
  endings: (() => { const last = read('game/missions/ch18_the_caravan_from_dwaraka.json');
    return (last.outcomes || []).filter((o) => /^ending_/.test(o.id)).map((o) => ({ id: o.id.slice(7), outcome: o.id, when: o.when || null })); })(),
  map: {
    size_km: regions.map.size_km,
    regions: regions.regions.map((r) => ({ id: r.id, map: r.map, bbox: r.bbox_km, biome: r.biome, chapter: r.unlock_chapter, name: { en: (REGION_HI[r.id] || [r.name])[0], hi: (REGION_HI[r.id] || [])[1] || null } })),
    rivers: regions.features.rivers.map((r) => ({ id: r.id, name: { en: r.name, hi: RIVER_HI[r.id] || null }, width: r.width_m, points: r.points })),
    roads: regions.features.roads.map((r) => ({ id: r.id, cls: r.cls, points: r.points })),
    tiles: regions.tiles.filter((t) => t.map === 'heartland').map((t) => [t.x, t.y, t.biome]),
  },
  ui: { settings_defaults: ui.settings_defaults, save: ui.save, languages: ui.languages.filter((l) => l.phase === 1), heroes: ui.heroes, subtitle_sizes_px: ui.subtitle_sizes_px },
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(data));
console.log(`menu data: ${missions.length} missions, ${data.chapters.length} chapters -> ${path.relative(process.cwd(), OUT)} (${Math.round(fs.statSync(OUT).size / 1024)} KB)`);
