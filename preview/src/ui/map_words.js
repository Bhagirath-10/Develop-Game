// The words of the map page (map.js, map_page.js), short, for a child of twelve; English and Hindi.
const MW = {
  en: { more: 'More', me: 'Me', show: 'Show', close: 'Close', story: 'Story', work: 'Work', shops: 'Shops', finds: 'Finds', travel: 'Travel', names: 'Names', signs: 'What the signs mean',
    go: 'Go there', mark: 'Mark', unmark: 'Take mark away', your_mark: 'Your mark', goal: 'Goal', next: 'Next story', gate: 'Gate', relay: 'Relay house', near: 'here', here: 'You are here',
    from_gate: 'You can ride from a gate or a relay house', to_gate: 'Way to the gate', to_relay: 'Way to the relay house', places: '{n} places here', closer: 'Look closer', opens: 'Opens in chapter {n}', unseen: 'Not seen yet', house: 'House', shop: 'Shop', place: 'Place', all_off: 'All signs are off', relay_kj: 'Relay of Kurujangala', relay_doab: 'Relay of the Doab' },
  hi: { more: 'और', me: 'मैं', show: 'दिखाओ', close: 'बंद करो', story: 'कहानी', work: 'काम', shops: 'दुकानें', finds: 'खोज', travel: 'सफ़र', names: 'नाम', signs: 'चिह्नों का मतलब',
    go: 'वहाँ जाओ', mark: 'निशान लगाओ', unmark: 'निशान हटाओ', your_mark: 'तुम्हारा निशान', goal: 'लक्ष्य', next: 'अगली कहानी', gate: 'द्वार', relay: 'दूत-पड़ाव', near: 'यहीं', here: 'तुम यहाँ हो',
    from_gate: 'सवारी किसी द्वार या दूत-पड़ाव से मिलती है', to_gate: 'द्वार का रास्ता', to_relay: 'पड़ाव का रास्ता', places: 'यहाँ {n} जगहें', closer: 'पास से देखो', opens: 'अध्याय {n} में खुलेगा', unseen: 'अभी नहीं देखा', house: 'घर', shop: 'दुकान', place: 'जगह', all_off: 'सब चिह्न बंद हैं', relay_kj: 'कुरुजांगल का दूत-पड़ाव', relay_doab: 'दोआब का दूत-पड़ाव' },
};
export function mw(lang, k, v) { let s = (MW[lang] || MW.en)[k] ?? MW.en[k] ?? k; if (v) for (const [a, b] of Object.entries(v)) s = s.replace('{' + a + '}', b); return s; }
// how far, as a child says it: "340 m", "1.2 km"
export function farText(m, lang) { const hi = lang === 'hi'; return m < 15 ? mw(lang, 'near') : m >= 950 ? `${(m / 1000).toFixed(m < 9500 ? 1 : 0)} ${hi ? 'किमी' : 'km'}` : `${m < 100 ? Math.round(m / 5) * 5 : Math.round(m / 10) * 10} ${hi ? 'मी' : 'm'}`; }
