// Words of the menus (title, main menu, pause, map, journal, settings, saves, credits), the opening narration and the
// loading tips, in English and Hindi.  Same shape as src/game/text.js (UI: one table per language; story lines are
// text objects { key, en, hi } like the mission files, read with textOf of src/game/mission.js).
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.

export const S = {
  en: {
    title: 'RATHAYUGA', subtitle: 'Rise of a Maharathi', press_any: 'Press any key', tap_begin: 'Tap to begin', press_a: 'Press A',
    preview_note: 'Browser preview · the whole story, eighteen chapters, four endings',
    continue: 'Continue', new_game: 'New game', chapters: 'Chapters', load_game: 'Load game', settings: 'Settings', credits: 'Credits',
    resume: 'Resume', map: 'Map', journal: 'Smriti', journal_long: 'Smriti · what is remembered', save: 'Save', load: 'Load', quit_title: 'Quit to title',
    back: 'Back', select: 'Select', confirm: 'Confirm', cancel: 'Cancel', yes: 'Yes', no: 'No', play: 'Play', tabs: 'Tabs',
    hold_skip: 'Hold to skip', loading: 'Loading', tip: 'Tip', from_epic: 'From the epic', from_earth: 'From the earth', ready: 'Ready',
    chapter: 'Chapter', story_missions: 'Story missions', other_work: 'Other work in this chapter', playable: 'Playable in this preview',
    not_in_preview: 'Ahead in the story', passed: 'Passed', active: 'Now', available: 'Open',
    // the story campaign: chapters, the "Your path" page, the endings
    endings_found: 'Endings found', play_chapter: 'Play from the start of this chapter', chapter_locked: 'Reach this chapter in the story to play it',
    chapter_reached: 'Reached', chapter_new: 'Begin the story', path: 'Your path', path_long: 'Your path · the choices that shaped the story',
    p_dharma: 'Dharma', p_band_note_cruel: 'People hide when you come. Teachers refuse you. Bandit chiefs offer work.',
    p_band_note_crooked: 'Guards watch you. The dice hall and the raid leaders like you.', p_band_note_ordinary: 'An ordinary man: neither feared nor blessed.',
    p_band_note_upright: 'Villagers share food and news with you. Healers do more for you.', p_band_note_righteous: 'Teachers offer more. Some quarrels end in peace for you.',
    p_chapter: 'Chapter', p_of: 'of', p_side: 'The side you serve', p_side_none: 'Not chosen yet. In chapter 10, at the dice, you will choose.',
    p_side_pandava: 'You followed the sons of Pandu into the forest.', p_side_kaurava: 'You stayed in the service of the Kuru court.',
    p_choices: 'Choices you made', p_choices_none: 'No choice that weighs yet. They will come.', p_outcomes: 'How the story went', p_road: 'The road ahead',
    p_events: 'Chance meetings', p_helped: 'helped', p_ignored: 'walked past', p_great: 'great choice',
    omen_shadow: 'Something follows you on the road, and it does not let go.', omen_dharma: 'Your road bends back toward the place where it began.',
    omen_kuru: 'An old hall keeps a place by its door, and waits.', omen_soldier: 'A quiet road. Smoke from a kiln. Children at dusk.',
    years_earlier: 'Years earlier…', ending: 'Ending', ending_of: 'of', keep_playing: 'Keep playing', to_title: 'Return to the title', next_card: 'Next',
    your_story: 'Your story', ending_unknown: '???', the_end: 'The end of the story', tap_next: 'Tap: next', enter_next: 'Enter: next',
    kind_prep: 'preparations', kind_deed: 'deeds', kind_job: 'jobs', kind_activity: 'activities', kind_wanderer: 'wanderers', kind_random_event: 'chance meetings',
    side_pandava: 'Pandava side', side_kaurava: 'Kaurava side', free_world: 'Side work and the open world', no_chapter: 'Any chapter',
    // pause header
    paused: 'Paused', free_roam: 'Free roam', mission: 'Mission', objective: 'Objective', time_of_day: 'Time of day', purse: 'Purse', nishka: 'nishka', krishnala: 'krishnala',
    morning: 'Morning', noon: 'Midday', afternoon: 'Afternoon', evening: 'Evening', muhurta: 'muhurta',
    // map
    map_help: 'Drag to move · wheel or pinch to zoom · click to set a way mark', map_help_touch: 'Drag to move · pinch to zoom · tap to set a way mark',
    side_blip: 'Side work', event_blip: 'Chance meeting', you: 'You', giver: 'Story giver', objective_blip: 'Objective', person: 'Person', waypoint: 'Way mark', tirtha: 'Tirtha (bathing place)',
    ferry: 'Ferry', landmark: 'Landmark', activity: 'Activity', story_place: 'Story place', viewpoint: 'Viewpoint', home: 'Home',
    not_yet: 'Not yet', labels: 'Names', centre: 'Centre on you', zoom_in: 'Zoom in', zoom_out: 'Zoom out', legend: 'Legend', built_land: 'Built land of this preview',
    // journal
    j_now: 'Now', j_missions: 'Missions', j_log: 'What is remembered', j_none: 'Nothing yet. Walk to the next gold letter on the map.',
    j_no_mission: 'No mission now. The next story mission is the gold letter on the map; blue letters are side work.', j_heard: 'heard', j_done: 'done',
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
    credits_title: 'Credits', controls: 'Controls',
  },
  hi: {
    title: 'RATHAYUGA', subtitle: 'Rise of a Maharathi', press_any: 'कोई भी कुंजी दबाएँ', tap_begin: 'शुरू करने के लिए छुएँ', press_a: 'A दबाएँ',
    preview_note: 'ब्राउज़र प्रीव्यू · पूरी कथा, अठारह अध्याय, चार अंत',
    continue: 'जारी रखें', new_game: 'नया खेल', chapters: 'अध्याय', load_game: 'खेल लोड करें', settings: 'सेटिंग्स', credits: 'आभार',
    resume: 'जारी रखें', map: 'मानचित्र', journal: 'स्मृति', journal_long: 'स्मृति · जो याद है', save: 'सहेजें', load: 'लोड करें', quit_title: 'मुख्य पृष्ठ पर जाएँ',
    back: 'वापस', select: 'चुनें', confirm: 'पक्का करें', cancel: 'रद्द करें', yes: 'हाँ', no: 'नहीं', play: 'खेलें', tabs: 'टैब',
    hold_skip: 'छोड़ने के लिए दबाए रखें', loading: 'लोड हो रहा है', tip: 'सुझाव', from_epic: 'महाकाव्य से', from_earth: 'धरती से', ready: 'तैयार',
    chapter: 'अध्याय', story_missions: 'कथा-मिशन', other_work: 'इस अध्याय के अन्य काम', playable: 'इस प्रीव्यू में खेलने योग्य',
    not_in_preview: 'कथा में आगे', passed: 'पूरा', active: 'अभी', available: 'खुला',
    endings_found: 'मिले हुए अंत', play_chapter: 'इस अध्याय के आरंभ से खेलें', chapter_locked: 'इसे खेलने के लिए कथा में यहाँ तक पहुँचें',
    chapter_reached: 'पहुँचे', chapter_new: 'कथा आरंभ करें', path: 'आपका पथ', path_long: 'आपका पथ · वे चुनाव जिन्होंने कथा को गढ़ा',
    p_dharma: 'धर्म', p_band_note_cruel: 'लोग आपको देखकर छिप जाते हैं। गुरु मना कर देते हैं। डाकुओं के सरदार काम देते हैं।',
    p_band_note_crooked: 'पहरेदार आप पर नज़र रखते हैं। द्यूतशाला और लूट के सरदार आपको पसंद करते हैं।', p_band_note_ordinary: 'एक साधारण मनुष्य: न डर, न आशीर्वाद।',
    p_band_note_upright: 'गाँव वाले आपके साथ भोजन और समाचार बाँटते हैं। वैद्य आपके लिए अधिक करते हैं।', p_band_note_righteous: 'गुरु अधिक सिखाते हैं। कुछ झगड़े आपके लिए शांति से सुलझते हैं।',
    p_chapter: 'अध्याय', p_of: 'में से', p_side: 'आप किस पक्ष की सेवा करते हैं', p_side_none: 'अभी नहीं चुना। अध्याय 10 में, द्यूत के समय, आप चुनेंगे।',
    p_side_pandava: 'आप पाण्डुपुत्रों के साथ वन गए।', p_side_kaurava: 'आप कुरु सभा की सेवा में रहे।',
    p_choices: 'आपके किए चुनाव', p_choices_none: 'अभी कोई भारी चुनाव नहीं। वे आएँगे।', p_outcomes: 'कथा कैसे चली', p_road: 'आगे का रास्ता',
    p_events: 'संयोग की भेंटें', p_helped: 'सहायता की', p_ignored: 'अनदेखा किया', p_great: 'महान चुनाव',
    omen_shadow: 'रास्ते पर कुछ आपके पीछे चलता है, और छोड़ता नहीं।', omen_dharma: 'आपका रास्ता वहीं लौटता है जहाँ से शुरू हुआ था।',
    omen_kuru: 'एक पुरानी सभा अपने द्वार पर एक जगह रखे प्रतीक्षा करती है।', omen_soldier: 'एक शांत रास्ता। आवे का धुआँ। संध्या में बच्चे।',
    years_earlier: 'कई वर्ष पहले…', ending: 'अंत', ending_of: 'में से', keep_playing: 'खेलते रहें', to_title: 'मुख्य पृष्ठ पर लौटें', next_card: 'आगे',
    your_story: 'आपकी कथा', ending_unknown: '???', the_end: 'कथा का अंत', tap_next: 'छुएँ: आगे', enter_next: 'Enter: आगे',
    kind_prep: 'तैयारियाँ', kind_deed: 'कारनामे', kind_job: 'काम', kind_activity: 'गतिविधियाँ', kind_wanderer: 'राही', kind_random_event: 'संयोग की भेंटें',
    side_pandava: 'पाण्डव पक्ष', side_kaurava: 'कौरव पक्ष', free_world: 'अन्य काम और खुली दुनिया', no_chapter: 'कोई भी अध्याय',
    paused: 'विराम', free_roam: 'खुला घूमना', mission: 'मिशन', objective: 'लक्ष्य', time_of_day: 'दिन का समय', purse: 'थैली', nishka: 'निष्क', krishnala: 'कृष्णल',
    morning: 'सुबह', noon: 'दोपहर', afternoon: 'तीसरा पहर', evening: 'संध्या', muhurta: 'मुहूर्त',
    map_help: 'खींचकर सरकाएँ · पहिए से ज़ूम · क्लिक करके रास्ते का चिह्न लगाएँ', map_help_touch: 'खींचकर सरकाएँ · दो उँगलियों से ज़ूम · छूकर रास्ते का चिह्न लगाएँ',
    side_blip: 'अन्य काम', event_blip: 'संयोग की भेंट', you: 'आप', giver: 'कथा-मिशन देने वाला', objective_blip: 'लक्ष्य', person: 'व्यक्ति', waypoint: 'रास्ते का चिह्न', tirtha: 'तीर्थ (स्नान-घाट)',
    ferry: 'नाव-घाट', landmark: 'प्रमुख स्थान', activity: 'गतिविधि', story_place: 'कथा-स्थान', viewpoint: 'दृश्य-स्थल', home: 'घर',
    not_yet: 'अभी नहीं', labels: 'नाम', centre: 'अपने पास लौटें', zoom_in: 'पास', zoom_out: 'दूर', legend: 'संकेत', built_land: 'इस प्रीव्यू की बनी भूमि',
    j_now: 'अभी', j_missions: 'मिशन', j_log: 'जो याद है', j_none: 'अभी कुछ नहीं। मानचित्र पर अगले सुनहरे अक्षर तक जाइए।',
    j_no_mission: 'अभी कोई मिशन नहीं। अगला कथा-मिशन मानचित्र पर सुनहरा अक्षर है; नीले अक्षर अन्य काम हैं।', j_heard: 'सुना', j_done: 'पूरा',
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
    credits_title: 'आभार', controls: 'नियंत्रण',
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

// The cold open (GTA style, in medias res): the last night of the war, the night raid of the Sauptika Parva.  Ashvatthama
// goes into the sleeping camp; Kripa and Kritavarma wait at its gate (EPIC).  The hero stands at a gate with a spear: the
// choice of chapter 17 (ch17_deed_night_raid) is shown before it is made, as a question.  Which gate, which side, is not
// said: the player decides that in chapter 10.  `shot` names the camera of story.js ColdOpen.
export const COLD_OPEN = [
  { key: 'cold.1', shot: 'wide', place: true, en: 'Kurukshetra. The eighteenth night. The war is over, and the camp of the victors sleeps.',
    hi: 'कुरुक्षेत्र। अठारहवीं रात। युद्ध समाप्त हो चुका है, और विजेताओं का शिविर सो रहा है।' },
  { key: 'cold.2', shot: 'gate', en: 'Three men of the beaten army have sworn otherwise. One goes in with a sword. Two wait at the gate for whoever runs from the fire.',
    hi: 'हारी हुई सेना के तीन पुरुषों ने कुछ और ही ठान लिया है। एक तलवार लेकर भीतर जाता है। दो फाटक पर उसकी राह देखते हैं जो आग से भागे।' },
  { key: 'cold.3', shot: 'runner', speaker: 'npc_x_fleeing_soldier', en: 'I have no bow. Look, no bow. I am asking you. Let me go.',
    hi: 'मेरे पास धनुष नहीं है। देखो, धनुष नहीं। मैं तुमसे माँगता हूँ। मुझे जाने दो।' },
  { key: 'cold.4', shot: 'face', en: 'Once he only carried the bows of princes. How did he come to stand at this gate, with a spear in his hand?',
    hi: 'कभी वह केवल राजकुमारों के धनुष ढोता था। वह इस फाटक तक, हाथ में भाला लिए, कैसे पहुँचा?' },
];

// The four endings of chapter 18 (doc 02 B7; ch18_the_caravan_from_dwaraka outcomes ending_*): the cards after the last
// mission.  The first card of each is the hero's own (the outcome's c_end_* line, said again at more length); the
// others are the people he met.  [EPIC]: Yudhishthira rules thirty-six years, then the five brothers and Draupadi walk
// north and Parikshit rules (Mahaprasthanika Parva); Kripa becomes Parikshit's teacher; Krishna curses Ashvatthama to
// wander with a wound that does not heal, and no one keeps his company (Sauptika Parva); water is poured for the dead at
// the river (Stri Parva).  Everyone else on the cards is [OURS] (game/characters/roster.json).  `when` on a card:
// a flag condition that picks between two versions of it (Kshema may not come home from the war).
const PANDAVAS = { who: { en: 'The sons of Pandu', hi: 'पाण्डुपुत्र' },
  en: 'Yudhishthira ruled for thirty-six years. Then the five brothers and Draupadi walked north toward the mountains, and Parikshit, Arjuna\'s grandson, ruled in Hastinapura.',
  hi: 'युधिष्ठिर ने छत्तीस वर्ष राज किया। फिर पाँचों भाई और द्रौपदी उत्तर में पर्वतों की ओर चल पड़े, और अर्जुन के पौत्र परीक्षित हस्तिनापुर में राज करने लगे।' };
const KSHEMA = { who: { en: 'Kshema', hi: 'क्षेम' }, alive: ['npc.o_kshema.alive_after_war', 'npc.o_kshema.fate'],
  en: 'Kshema, who had marched beside him since the levy, came home too. They argued about the war for the rest of their lives, mostly over the same jar of sura.',
  hi: 'क्षेम, जो लश्कर के दिनों से उसके साथ चला था, वह भी घर लौटा। दोनों जीवन भर युद्ध पर बहस करते रहे, अधिकतर सुरा के एक ही घड़े पर।',
  en_lost: 'Kshema, who had marched beside him since the levy, did not come home. Every year, in the month of the war, he poured water for him at the river steps.',
  hi_lost: 'क्षेम, जो लश्कर के दिनों से उसके साथ चला था, घर नहीं लौटा। हर वर्ष, युद्ध के महीने में, वह घाट पर उसके लिए जल अर्पित करता था।' };
export const ENDINGS = {
  dharma: { title: { en: 'The Master of Arms', hi: 'शस्त्र-आचार्य' }, time: 'morning', at: [8.7, 9.3], cards: [
    { who: { en: 'The Sainik', hi: 'सैनिक' }, en: 'He became master of arms at the school where he had once carried the princes\' bows, and Parikshit made him a maharathi. He taught the boys that the rules of war are kept hardest when no one is watching. He had learned that at a gate, on a night without a moon.',
      hi: 'वह उसी विद्यालय में शस्त्र-आचार्य बना जहाँ वह कभी राजकुमारों के धनुष ढोता था, और परीक्षित ने उसे महारथी बनाया। उसने बालकों को सिखाया कि युद्ध के नियम सबसे कठिनाई से तब निभते हैं जब कोई देख न रहा हो। यह उसने एक फाटक पर, बिना चाँद की रात में सीखा था।' },
    { who: { en: 'Shanku, the armoury master', hi: 'शंकु, शस्त्रागार-अध्यक्ष' }, en: 'Old Shanku lived to see it. He never said he was proud. He oiled the new master\'s bow every morning anyway, as he had once oiled the bows of princes.',
      hi: 'बूढ़ा शंकु यह देखने तक जीवित रहा। उसने कभी नहीं कहा कि उसे गर्व है। फिर भी वह हर सुबह नए आचार्य का धनुष तेल से चमकाता, जैसे कभी राजकुमारों के धनुष चमकाता था।' },
    KSHEMA, PANDAVAS] },
  kuru: { title: { en: 'The Last Kuru Spear', hi: 'अंतिम कुरु भाला' }, time: 'noon', at: [9.0, 9.5], cards: [
    { who: { en: 'The Sainik', hi: 'सैनिक' }, en: 'The last Kuru spear stood at the door of the old hall for the boy king, the last of both lines. When young men asked him which side had been right, he said: ask me which side was kind, and when. That is a shorter answer.',
      hi: 'अंतिम कुरु भाला बालक राजा के लिए, दोनों वंशों के अंतिम के लिए, पुरानी सभा के द्वार पर खड़ा रहा। जब युवक उससे पूछते कि कौन-सा पक्ष सही था, वह कहता: मुझसे पूछो कि कौन-सा पक्ष दयालु था, और कब। वह उत्तर छोटा है।' },
    { who: { en: 'Kripa', hi: 'कृप' }, en: 'Kripa, who had stood at another gate on the last night, became the young king\'s teacher. The Sainik never asked him about that night. Neither of them needed to.',
      hi: 'कृप, जो अंतिम रात एक दूसरे फाटक पर खड़े थे, युवा राजा के गुरु बने। सैनिक ने उनसे उस रात के बारे में कभी नहीं पूछा। दोनों को इसकी आवश्यकता नहीं थी।' },
    { who: { en: 'Bhanu, the suta of Anga', hi: 'भानु, अंग का सूत' }, en: 'Bhanu, who drove for the house of Karna to the end, came to the hall every winter with a new song about Karna. The court did not always want to hear it. The Sainik always did.',
      hi: 'भानु, जिसने अंत तक कर्ण के घर का रथ चलाया, हर जाड़े में कर्ण पर एक नया गीत लेकर सभा में आता। सभा हमेशा उसे सुनना नहीं चाहती थी। सैनिक हमेशा सुनता था।' },
    PANDAVAS] },
  soldier: { title: { en: 'The Potter\'s Wheel', hi: 'कुम्हार का चाक' }, time: 'afternoon', at: [8.74, 9.24], cards: [
    { who: { en: 'The Sainik', hi: 'सैनिक' }, en: 'The old soldier went home to the potters\' lane and sat at his mother\'s wheel. His pots were crooked, and the children came every evening to hear about the war. He never told it the same way twice, but he never told it wrong.',
      hi: 'बूढ़ा सैनिक कुम्हारों की गली में घर गया और अपनी माँ के चाक पर बैठा। उसके घड़े टेढ़े बनते थे, और बच्चे हर संध्या युद्ध के बारे में सुनने आते। उसने इसे कभी दो बार एक जैसा नहीं सुनाया, पर कभी ग़लत नहीं सुनाया।' },
    { who: { en: 'Gauri, his mother', hi: 'गौरी, उसकी माँ' }, en: 'Gauri had kept the wheel turning through every year of the war. She said his hands were a soldier\'s hands and would learn. They learned a little.',
      hi: 'गौरी ने युद्ध के हर वर्ष चाक को घुमाए रखा था। उसने कहा कि उसके हाथ सैनिक के हाथ हैं और सीख जाएँगे। वे थोड़ा-सा सीखे।' },
    KSHEMA, PANDAVAS] },
  shadow: { title: { en: 'The Man at the Gate', hi: 'फाटक का मनुष्य' }, time: 'evening', at: [9.6, 8.8], cards: [
    { who: { en: 'The Sainik', hi: 'सैनिक' }, en: 'He did not stay in the city. Some said he went north after the sons of Pandu; some said he walked the field of Kurukshetra at night, looking for a gate. He found no one who would speak with him for long.',
      hi: 'वह नगर में नहीं रुका। कुछ ने कहा वह पाण्डुपुत्रों के पीछे उत्तर गया; कुछ ने कहा वह रात में कुरुक्षेत्र के मैदान पर एक फाटक खोजता घूमता था। उसे कोई ऐसा न मिला जो उससे देर तक बात करे।' },
    { who: { en: 'Ashvatthama', hi: 'अश्वत्थामा' }, en: 'Krishna cursed Ashvatthama, son of Drona, to wander the earth with a wound that would not close, and no one to keep him company. Another man of that night carried the same kind of wound, without the curse.',
      hi: 'श्रीकृष्ण ने द्रोणपुत्र अश्वत्थामा को शाप दिया कि वह न भरने वाले घाव के साथ पृथ्वी पर भटके, और कोई उसका साथ न दे। उस रात का एक और मनुष्य वैसा ही घाव लिए फिरा, बिना शाप के।' },
    { who: { en: 'Gauri, his mother', hi: 'गौरी, उसकी माँ' }, en: 'Gauri set out a bowl of rice for him every evening. Some mornings it was empty. She never knew if it was her son or a jackal.',
      hi: 'गौरी हर संध्या उसके लिए चावल का एक कटोरा रख देती। कुछ सुबह वह खाली मिलता। उसे कभी पता न चला कि वह उसका बेटा था या कोई सियार।' },
    { who: { en: 'Ruru, the singing suta', hi: 'रुरु, गाने वाला सूत' }, en: 'Ruru the singing suta made songs of many men of that war. Of this one he made none.',
      hi: 'गाने वाले सूत रुरु ने उस युद्ध के बहुत से मनुष्यों पर गीत बनाए। इस पर उसने एक भी नहीं बनाया।' }] },
};

// Loading tips: how to play, and short notes on the epic and on what archaeology finds (doc 11 Part B, doc 02).
export const TIPS = [
  { kind: 'tip', en: 'Press Esc (or the pause button on a phone) for the map, Smriti, the settings and your saves.', hi: 'मानचित्र, स्मृति, सेटिंग्स और सहेजे खेल के लिए Esc दबाएँ (फ़ोन पर विराम बटन)।' },
  { kind: 'tip', en: 'The game saves itself at every checkpoint of a mission.', hi: 'मिशन के हर चेकपॉइंट पर खेल अपने आप सहेजा जाता है।' },
  { kind: 'tip', en: 'The gold letters on the map are the story. Blue ones are side work. A red or blue mark that appears near you is a chance meeting.', hi: 'मानचित्र पर सुनहरे अक्षर कथा हैं। नीले अन्य काम हैं। आपके पास अचानक दिखा लाल या नीला चिह्न संयोग की भेंट है।' },
  { kind: 'tip', en: 'The wheel under the map is your Dharma. What you do, and what you walk past, turns it. It decides how the story ends.', hi: 'मानचित्र के नीचे का चक्र आपका धर्म है। आप जो करते हैं, और जिसे अनदेखा करते हैं, वह उसे घुमाता है। कथा का अंत उसी से तय होता है।' },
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
  ['RATHAYUGA — Rise of a Maharathi', 'A game of the Mahabharata, in the making. This page is its browser preview: the whole story in eighteen chapters, played in the first built part of Hastinapura and on stand-in ground beyond it.'],
  ['The story', 'After the Mahabharata of Vyasa. The hero and the people around him are our own; the famous events are told as the epic tells them.'],
  ['World and people', 'Built by the project\'s own pipeline in Blender: the world tiles, the houses, trees and village life, and the characters with their clothes and moves.'],
  ['Made with', 'three.js (MIT) · postprocessing (zlib) · N8AO (ISC) · three-mesh-bvh (MIT) · esbuild (MIT) · Blender · MPFB2 and MakeHuman data · ez-tree (MIT)'],
  ['Pictures and textures', 'ambientCG and Poly Haven (CC0) and others listed in ASSETS.md'],
  ['Thanks', 'To everyone who keeps the old stories alive: the bards, the scholars and the translators.'],
];
export const CREDITS_HI = [
  ['RATHAYUGA — महारथी का उदय', 'महाभारत पर एक खेल, जो अभी बन रहा है। यह पृष्ठ उसका ब्राउज़र प्रीव्यू है: अठारह अध्यायों की पूरी कथा, हस्तिनापुर के पहले बने भाग में और उसके आगे की अस्थायी भूमि पर।'],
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
