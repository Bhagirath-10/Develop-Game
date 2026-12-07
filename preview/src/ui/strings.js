// Words of the menus (title, main menu, pause, map, journal, settings, saves, credits), the opening narration and the
// loading tips, in English and Hindi.  Same shape as src/game/text.js (UI: one table per language; story lines are
// text objects { key, en, hi } like the mission files, read with textOf of src/game/mission.js).
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.

export const S = {
  en: {
    title: 'RATHAYUGA', subtitle: 'Rise of a Maharathi', press_any: 'Press any key', tap_begin: 'Tap to begin', press_a: 'Press A',
    preview_note: 'Browser preview · the playable slice of chapter 1',
    continue: 'Continue', new_game: 'New game', chapters: 'Chapters', load_game: 'Load game', settings: 'Settings', credits: 'Credits',
    resume: 'Resume', map: 'Map', journal: 'Smriti', journal_long: 'Smriti · what is remembered', save: 'Save', load: 'Load', quit_title: 'Quit to title',
    back: 'Back', select: 'Select', confirm: 'Confirm', cancel: 'Cancel', yes: 'Yes', no: 'No', play: 'Play', tabs: 'Tabs',
    hold_skip: 'Hold to skip', loading: 'Loading', tip: 'Tip', from_epic: 'From the epic', from_earth: 'From the earth', ready: 'Ready',
    chapter: 'Chapter', story_missions: 'Story missions', other_work: 'Other work in this chapter', playable: 'Playable in this preview',
    not_in_preview: 'Not in this preview yet', passed: 'Passed', active: 'Now', available: 'Open',
    kind_prep: 'preparations', kind_deed: 'deeds', kind_job: 'jobs', kind_activity: 'activities', kind_wanderer: 'wanderers', kind_random_event: 'chance meetings',
    side_pandava: 'Pandava side', side_kaurava: 'Kaurava side', free_world: 'Side work and the open world', no_chapter: 'Any chapter',
    // pause header
    paused: 'Paused', free_roam: 'Free roam', mission: 'Mission', objective: 'Objective', time_of_day: 'Time of day', purse: 'Purse', nishka: 'nishka', krishnala: 'krishnala',
    morning: 'Morning', noon: 'Midday', afternoon: 'Afternoon', evening: 'Evening', muhurta: 'muhurta',
    // map
    map_help: 'Drag to move · wheel or pinch to zoom · click to set a way mark', map_help_touch: 'Drag to move · pinch to zoom · tap to set a way mark',
    you: 'You', giver: 'Story giver', objective_blip: 'Objective', person: 'Person', waypoint: 'Way mark', tirtha: 'Tirtha (bathing place)',
    ferry: 'Ferry', landmark: 'Landmark', activity: 'Activity', story_place: 'Story place', viewpoint: 'Viewpoint', home: 'Home',
    not_yet: 'Not yet', labels: 'Names', centre: 'Centre on you', zoom_in: 'Zoom in', zoom_out: 'Zoom out', legend: 'Legend', built_land: 'Built land of this preview',
    // journal
    j_now: 'Now', j_missions: 'Missions', j_log: 'What is remembered', j_none: 'Nothing yet. Walk to the armoury master at the school of arms (the gold A on the map).',
    j_no_mission: 'No mission. The armoury master (gold A) has work at the school of arms.', j_heard: 'heard', j_done: 'done',
    j_started: 'Took up the work', j_passed: 'The work was done', j_failed: 'It went wrong', j_checkpoint: 'Checkpoint', j_objective_now: 'Now',
    // settings
    s_language: 'Language', s_system: 'System', s_subtitles: 'Subtitles', s_on: 'On', s_off: 'Off', s_story: 'Story only', s_sub_size: 'Subtitle size',
    s_sub_bg: 'Subtitle background', s_speaker: 'Speaker names', s_quality: 'Graphics quality', s_auto: 'Auto', s_phone: 'Phone (lightest)', s_low: 'Low', s_medium: 'Medium', s_high: 'High',
    s_hud: 'HUD scale', s_shake: 'Camera shake', s_invert: 'Invert look (up/down)', s_touch_op: 'Touch button opacity', s_touch_scale: 'Touch button size',
    s_master: 'Master volume', s_music: 'Music volume', s_sfx: 'Effects volume', s_difficulty: 'Difficulty', d_katha: 'Katha (story)', d_yoddha: 'Yoddha (normal)', d_maharathi: 'Maharathi (hard)',
    s_group_lang: 'Language and subtitles', s_group_display: 'Display', s_group_controls: 'Controls', s_group_sound: 'Sound', s_group_game: 'Game',
    s_music_on: 'Music', s_ambience: 'Ambience volume',
    s_audio_note: 'All sound is made in the game itself. It starts with your first key press or touch.', s_diff_note: 'Kept in your saves. The preview\'s one mission plays the same on all three.',
    s_reset: 'Default settings', s_quality_now: 'in use',
    s_perf: 'Show performance', s_perf_note: 'FPS, frame time, quality, draws, GPU and load times in a corner: take a screenshot and send it',
    // saves
    slot_auto: 'Autosave', slot_manual: 'Save', empty: 'Empty', save_here: 'Save here', overwrite: 'Replace this save?', saved: 'Saved',
    load_q: 'Load this save? What you did since your last save is lost.', quit_q: 'Quit to the title? What you did since your last save is lost.',
    new_q: 'Start a new game? What you did since your last save is lost.', damaged: 'This save is damaged.', no_saves: 'No saves yet.',
    saving: 'Saving', in_mission_save: 'Inside a mission the save keeps its last checkpoint.', at_checkpoint: 'from checkpoint',
    play_time: 'Played', place: 'Place', saves_title: 'Saves', delete_q: 'Delete this save?', delete: 'Delete',
    // credits
    credits_title: 'Credits',
  },
  hi: {
    title: 'RATHAYUGA', subtitle: 'Rise of a Maharathi', press_any: 'कोई भी कुंजी दबाएँ', tap_begin: 'शुरू करने के लिए छुएँ', press_a: 'A दबाएँ',
    preview_note: 'ब्राउज़र प्रीव्यू · अध्याय 1 का खेलने योग्य भाग',
    continue: 'जारी रखें', new_game: 'नया खेल', chapters: 'अध्याय', load_game: 'खेल लोड करें', settings: 'सेटिंग्स', credits: 'आभार',
    resume: 'जारी रखें', map: 'मानचित्र', journal: 'स्मृति', journal_long: 'स्मृति · जो याद है', save: 'सहेजें', load: 'लोड करें', quit_title: 'मुख्य पृष्ठ पर जाएँ',
    back: 'वापस', select: 'चुनें', confirm: 'पक्का करें', cancel: 'रद्द करें', yes: 'हाँ', no: 'नहीं', play: 'खेलें', tabs: 'टैब',
    hold_skip: 'छोड़ने के लिए दबाए रखें', loading: 'लोड हो रहा है', tip: 'सुझाव', from_epic: 'महाकाव्य से', from_earth: 'धरती से', ready: 'तैयार',
    chapter: 'अध्याय', story_missions: 'कथा-मिशन', other_work: 'इस अध्याय के अन्य काम', playable: 'इस प्रीव्यू में खेलने योग्य',
    not_in_preview: 'अभी इस प्रीव्यू में नहीं', passed: 'पूरा', active: 'अभी', available: 'खुला',
    kind_prep: 'तैयारियाँ', kind_deed: 'कारनामे', kind_job: 'काम', kind_activity: 'गतिविधियाँ', kind_wanderer: 'राही', kind_random_event: 'संयोग की भेंटें',
    side_pandava: 'पाण्डव पक्ष', side_kaurava: 'कौरव पक्ष', free_world: 'अन्य काम और खुली दुनिया', no_chapter: 'कोई भी अध्याय',
    paused: 'विराम', free_roam: 'खुला घूमना', mission: 'मिशन', objective: 'लक्ष्य', time_of_day: 'दिन का समय', purse: 'थैली', nishka: 'निष्क', krishnala: 'कृष्णल',
    morning: 'सुबह', noon: 'दोपहर', afternoon: 'तीसरा पहर', evening: 'संध्या', muhurta: 'मुहूर्त',
    map_help: 'खींचकर सरकाएँ · पहिए से ज़ूम · क्लिक करके रास्ते का चिह्न लगाएँ', map_help_touch: 'खींचकर सरकाएँ · दो उँगलियों से ज़ूम · छूकर रास्ते का चिह्न लगाएँ',
    you: 'आप', giver: 'कथा-मिशन देने वाला', objective_blip: 'लक्ष्य', person: 'व्यक्ति', waypoint: 'रास्ते का चिह्न', tirtha: 'तीर्थ (स्नान-घाट)',
    ferry: 'नाव-घाट', landmark: 'प्रमुख स्थान', activity: 'गतिविधि', story_place: 'कथा-स्थान', viewpoint: 'दृश्य-स्थल', home: 'घर',
    not_yet: 'अभी नहीं', labels: 'नाम', centre: 'अपने पास लौटें', zoom_in: 'पास', zoom_out: 'दूर', legend: 'संकेत', built_land: 'इस प्रीव्यू की बनी भूमि',
    j_now: 'अभी', j_missions: 'मिशन', j_log: 'जो याद है', j_none: 'अभी कुछ नहीं। शस्त्र-विद्यालय में शस्त्रागार-अध्यक्ष के पास जाइए (मानचित्र पर सुनहरा A)।',
    j_no_mission: 'कोई मिशन नहीं। शस्त्रागार-अध्यक्ष (सुनहरा A) के पास शस्त्र-विद्यालय में काम है।', j_heard: 'सुना', j_done: 'पूरा',
    j_started: 'काम हाथ में लिया', j_passed: 'काम पूरा हुआ', j_failed: 'काम बिगड़ गया', j_checkpoint: 'चेकपॉइंट', j_objective_now: 'अभी',
    s_language: 'भाषा', s_system: 'सिस्टम', s_subtitles: 'उपशीर्षक', s_on: 'चालू', s_off: 'बंद', s_story: 'केवल कथा', s_sub_size: 'उपशीर्षक का आकार',
    s_sub_bg: 'उपशीर्षक की पृष्ठभूमि', s_speaker: 'बोलने वाले का नाम', s_quality: 'ग्राफ़िक्स गुणवत्ता', s_auto: 'स्वतः', s_phone: 'फ़ोन (सबसे हल्की)', s_low: 'कम', s_medium: 'मध्यम', s_high: 'ऊँची',
    s_hud: 'HUD का आकार', s_shake: 'कैमरे का हिलना', s_invert: 'ऊपर-नीचे देखना उलटें', s_touch_op: 'टच बटनों की पारदर्शिता', s_touch_scale: 'टच बटनों का आकार',
    s_master: 'कुल आवाज़', s_music: 'संगीत की आवाज़', s_sfx: 'ध्वनि-प्रभावों की आवाज़', s_difficulty: 'कठिनाई', d_katha: 'कथा (आसान)', d_yoddha: 'योद्धा (सामान्य)', d_maharathi: 'महारथी (कठिन)',
    s_group_lang: 'भाषा और उपशीर्षक', s_group_display: 'दृश्य', s_group_controls: 'नियंत्रण', s_group_sound: 'ध्वनि', s_group_game: 'खेल',
    s_music_on: 'संगीत', s_ambience: 'परिवेश की आवाज़',
    s_audio_note: 'सारी ध्वनि खेल में ही बनती है। यह आपकी पहली कुंजी या स्पर्श से शुरू होती है।', s_diff_note: 'आपके सहेजे खेल में रहती है। प्रीव्यू का एक मिशन तीनों पर एक-सा चलता है।',
    s_reset: 'मूल सेटिंग्स', s_quality_now: 'अभी चालू',
    s_perf: 'प्रदर्शन दिखाएँ', s_perf_note: 'कोने में FPS, फ़्रेम का समय, गुणवत्ता, ड्रॉ, GPU और लोड का समय: स्क्रीनशॉट लेकर भेजें',
    slot_auto: 'स्वतः सहेजा', slot_manual: 'सहेजा खेल', empty: 'खाली', save_here: 'यहाँ सहेजें', overwrite: 'इस सहेजे खेल को बदलें?', saved: 'सहेज लिया',
    load_q: 'यह खेल लोड करें? पिछली बार सहेजने के बाद का सब खो जाएगा।', quit_q: 'मुख्य पृष्ठ पर जाएँ? पिछली बार सहेजने के बाद का सब खो जाएगा।',
    new_q: 'नया खेल शुरू करें? पिछली बार सहेजने के बाद का सब खो जाएगा।', damaged: 'यह सहेजा खेल खराब है।', no_saves: 'अभी कोई सहेजा खेल नहीं।',
    saving: 'सहेजा जा रहा है', in_mission_save: 'मिशन के बीच सहेजने पर पिछला चेकपॉइंट रखा जाता है।', at_checkpoint: 'चेकपॉइंट से',
    play_time: 'खेला', place: 'स्थान', saves_title: 'सहेजे खेल', delete_q: 'यह सहेजा खेल मिटाएँ?', delete: 'मिटाएँ',
    credits_title: 'आभार',
  },
};

// The opening (doc 02 B1: an ordinary person who is not in the epic sees the famous events from the side).  Every line
// keeps to what the Mahabharata (Adi Parva) tells of the Kurus; the only invented person is the player.
export const INTRO = [
  { key: 'intro.1', en: 'Long before the great war, the Kurus ruled the land between the Yamuna and the Ganga from their city on the river: Hastinapura.',
    hi: 'महायुद्ध से बहुत पहले, कुरु वंश यमुना और गंगा के बीच की भूमि पर गंगा-तट के अपने नगर से राज करता था: हस्तिनापुर।' },
  { key: 'intro.2', en: 'King Pandu was dead. His elder brother Dhritarashtra, blind from birth, sat on the throne, and the grandsire Bhishma kept the kingdom.',
    hi: 'राजा पाण्डु का देहांत हो चुका था। उनके बड़े भाई, जन्म से नेत्रहीन धृतराष्ट्र सिंहासन पर थे, और पितामह भीष्म राज्य सँभालते थे।' },
  { key: 'intro.3', en: 'The hundred sons of Dhritarashtra and the five sons of Pandu grew up together in the palace. There was no love between them.',
    hi: 'धृतराष्ट्र के सौ पुत्र और पाण्डु के पाँच पुत्र एक ही महल में साथ बड़े हुए। उनके बीच प्रेम नहीं था।' },
  { key: 'intro.4', en: 'Bhishma gave the princes teachers of arms: first Kripa, then Drona, a brahmin who had learned every weapon.',
    hi: 'भीष्म ने राजकुमारों को शस्त्र-गुरु दिए: पहले कृप, फिर द्रोण, एक ब्राह्मण जिन्होंने हर अस्त्र सीखा था।' },
  { key: 'intro.5', en: 'At Drona\'s school the princes learn the bow, the mace and the chariot. Someone has to carry their bows.',
    hi: 'द्रोण के विद्यालय में राजकुमार धनुष, गदा और रथ सीखते हैं। उनके धनुष किसी को तो ढोने होंगे।' },
  { key: 'intro.6', en: 'You are the son of no one known. You carry the bows. But this is the age of chariots, and a man can rise.',
    hi: 'तुम किसी जाने-माने के पुत्र नहीं हो। तुम धनुष ढोते हो। पर यह रथों का युग है, और मनुष्य ऊपर उठ सकता है।' },
];

// Loading tips: how to play, and short notes on the epic and on what archaeology finds (doc 11 Part B, doc 02).
export const TIPS = [
  { kind: 'tip', en: 'Press Esc (or the pause button on a phone) for the map, Smriti, the settings and your saves.', hi: 'मानचित्र, स्मृति, सेटिंग्स और सहेजे खेल के लिए Esc दबाएँ (फ़ोन पर विराम बटन)।' },
  { kind: 'tip', en: 'The game saves itself at every checkpoint of a mission.', hi: 'मिशन के हर चेकपॉइंट पर खेल अपने आप सहेजा जाता है।' },
  { kind: 'tip', en: 'You cannot run while you carry a heavy load. Walk.', hi: 'भारी बोझ उठाकर आप दौड़ नहीं सकते। चलिए।' },
  { kind: 'tip', en: 'Keep out of the princes\' sight: the bar under a name fills when someone is noticing you.', hi: 'राजकुमारों की नज़र से बचिए: किसी नाम के नीचे की पट्टी भरती है जब वह आपको देख रहा हो।' },
  { kind: 'tip', en: 'Draw the bow to the ear, not the chest. Breathe out, then let go.', hi: 'डोरी कान तक खींचिए, छाती तक नहीं। साँस छोड़िए, फिर छोड़ दीजिए।' },
  { kind: 'epic', en: 'Drona asked his pupils what they saw. Only Arjuna said: the bird, and then only its head.', hi: 'द्रोण ने शिष्यों से पूछा कि उन्हें क्या दिखता है। केवल अर्जुन ने कहा: पक्षी, और फिर केवल उसका सिर।' },
  { kind: 'epic', en: 'A suta is a charioteer and a bard: he drives the warrior, and he sings of him.', hi: 'सूत सारथी भी है और गायक भी: वह योद्धा का रथ चलाता है, और उसका गान भी करता है।' },
  { kind: 'epic', en: 'Messages went by mouth. Envoys like Sanjaya learned them by heart and spoke them in the hall.', hi: 'संदेश मुँह से जाते थे। संजय जैसे दूत उन्हें याद करके सभा में बोलते थे।' },
  { kind: 'epic', en: 'Tirthas are bathing places on the rivers, where pilgrims bathe and give gifts.', hi: 'तीर्थ नदियों के स्नान-घाट हैं, जहाँ यात्री स्नान करते और दान देते हैं।' },
  { kind: 'epic', en: 'The day was counted in thirty muhurtas, each of forty-eight minutes.', hi: 'दिन तीस मुहूर्तों में गिना जाता था, हर मुहूर्त अड़तालीस मिनट का।' },
  { kind: 'earth', en: 'No coins yet: wealth was gold by weight, like the nishka neck-piece, and cattle and grain.', hi: 'अभी सिक्के नहीं थे: धन तौल का सोना था, जैसे निष्क का कंठहार, और गायें और अनाज।' },
  { kind: 'earth', en: 'No writing is found from this age. The first script that can be read in India is Brahmi, from the time of Ashoka.', hi: 'इस युग का कोई लेख नहीं मिलता। भारत की पहली पढ़ी जा सकने वाली लिपि ब्राह्मी है, अशोक के समय की।' },
  { kind: 'earth', en: 'Grey bowls painted with black lines are what the diggers find in the towns of this land: Painted Grey Ware.', hi: 'इस भूमि की बस्तियों में खुदाई से काली रेखाओं वाले धूसर कटोरे मिलते हैं: चित्रित धूसर मृद्भांड।' },
  { kind: 'earth', en: 'Houses of this age were of mud, wattle and timber. The epic\'s halls of jewels are the poets\' gold.', hi: 'इस युग के घर मिट्टी, टहनियों और लकड़ी के थे। महाकाव्य के रत्न-जड़े भवन कवियों का सोना हैं।' },
];

// Credits: the project and the free tools it is made with (licences as in preview/package.json and ASSETS.md).
export const CREDITS = [
  ['RATHAYUGA — Rise of a Maharathi', 'A game of the Mahabharata, in the making. This page is its browser preview: one chapter-1 mission in the first built part of Hastinapura.'],
  ['The story', 'After the Mahabharata of Vyasa. The hero and the people around him are our own; the famous events are told as the epic tells them.'],
  ['World and people', 'Built by the project\'s own pipeline in Blender: the world tiles, the houses, trees and village life, and the characters with their clothes and moves.'],
  ['Made with', 'three.js (MIT) · postprocessing (zlib) · N8AO (ISC) · three-mesh-bvh (MIT) · esbuild (MIT) · Blender · MPFB2 and MakeHuman data · ez-tree (MIT)'],
  ['Pictures and textures', 'ambientCG and Poly Haven (CC0) and others listed in ASSETS.md'],
  ['Thanks', 'To everyone who keeps the old stories alive: the bards, the scholars and the translators.'],
];
export const CREDITS_HI = [
  ['RATHAYUGA — महारथी का उदय', 'महाभारत पर एक खेल, जो अभी बन रहा है। यह पृष्ठ उसका ब्राउज़र प्रीव्यू है: हस्तिनापुर के पहले बने भाग में अध्याय 1 का एक मिशन।'],
  ['कथा', 'व्यास के महाभारत के अनुसार। नायक और उसके आसपास के लोग हमारे अपने हैं; प्रसिद्ध घटनाएँ वैसी ही हैं जैसी महाकाव्य कहता है।'],
  ['दुनिया और लोग', 'परियोजना की अपनी पाइपलाइन से Blender में बने: दुनिया के खंड, घर, पेड़ और गाँव का जीवन, और पात्र अपने वस्त्रों और चालों के साथ।'],
  ['इनसे बना', 'three.js (MIT) · postprocessing (zlib) · N8AO (ISC) · three-mesh-bvh (MIT) · esbuild (MIT) · Blender · MPFB2 और MakeHuman डेटा · ez-tree (MIT)'],
  ['चित्र और बनावटें', 'ambientCG और Poly Haven (CC0) और अन्य, ASSETS.md में सूचीबद्ध'],
  ['धन्यवाद', 'उन सबको जो पुरानी कथाओं को जीवित रखते हैं: सूत, विद्वान और अनुवादक।'],
];

// Places of the built tiles (manifest pois) in Hindi, for the map
export const POI_HI = {
  raja_nivesana: 'राजमहल', sabha_hall: 'सभा-भवन', school_of_arms: 'द्रोण का शस्त्र-विद्यालय', arena: 'शस्त्र-प्रदर्शन का रंगमंच', arena_road: 'रंगमंच मार्ग (रथ-दौड़)',
  hastina_steps: 'गंगा के घाट', hastina_ferry: 'गंगा का नाव-घाट', hastina_shmashana: 'श्मशान', indra_pole_ground: 'इन्द्रध्वज उत्सव का मैदान', great_banyan_kuru: 'चौराहे का बड़ा बरगद',
  lac_house: 'लाक्षागृह', tunnel_mouth: 'खनिक की सुरंग का मुहाना', pashupati_festival: 'उत्सव का मैदान', hindon_ford: 'हिंडन का घाट', govardhana: 'गोवर्धन पर्वत',
};
