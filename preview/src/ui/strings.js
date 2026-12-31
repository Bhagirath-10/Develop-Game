// Words of the menus (title, main menu, pause, map, journal, settings, saves, credits), the opening narration and the
// loading tips, in English and Hindi.  Same shape as src/game/text.js (UI: one table per language; story lines are
// text objects { key, en, hi } like the mission files, read with textOf of src/game/mission.js).
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.

export const S = {
  en: {
    title: 'RATHAYUGA', subtitle: 'Rise of a Maharathi', press_any: 'Press any key', tap_begin: 'Tap to start', press_a: 'Press A',
    preview_note: 'Preview · 18 chapters · 4 endings',
    continue: 'Continue', new_game: 'New game', chapters: 'Chapters', load_game: 'Load', settings: 'Settings', credits: 'Credits',
    resume: 'Resume', map: 'Map', journal: 'Journal', journal_long: 'Journal', save: 'Save', load: 'Load', quit_title: 'Quit',
    back: 'Back', select: 'Select', confirm: 'Confirm', cancel: 'Cancel', yes: 'Yes', no: 'No', ok: 'OK', play: 'Play', tabs: 'Tabs',
    hold_skip: 'Tap: next · Hold: skip', loading: 'Loading', tip: 'Tip', from_epic: 'From the epic', from_earth: 'From history', ready: 'Ready',
    chapter: 'Chapter', story_missions: 'Story', other_work: 'Side work', playable: 'Playable',
    not_in_preview: 'Later', passed: 'Done', active: 'Now', available: 'Open',
    // the story campaign: chapters, the "Your path" page, the endings
    endings_found: 'Endings found', play_chapter: 'Play this chapter', chapter_locked: 'Reach it in the story first',
    chapter_reached: 'Reached', chapter_new: 'Start the story', path: 'Your path', path_long: 'Your path',
    p_dharma: 'Dharma', p_band_note_cruel: 'People hide from you.',
    p_band_note_crooked: 'Guards keep an eye on you.', p_band_note_ordinary: 'No one fears you. No one blesses you.',
    p_band_note_upright: 'Villagers share food and news.', p_band_note_righteous: 'Teachers teach you more.',
    p_chapter: 'Chapter', p_of: 'of', p_side: 'Your side', p_side_none: 'You choose in chapter 10.',
    p_side_pandava: 'You went with the sons of Pandu.', p_side_kaurava: 'You stayed with the Kuru court.',
    p_choices: 'Your choices', p_choices_none: 'No big choices yet.', p_outcomes: 'How it went', p_road: 'The road ahead',
    p_events: 'Chance meetings', p_helped: 'helped', p_ignored: 'walked past', p_great: 'big choice',
    omen_shadow: 'Something follows you.', omen_dharma: 'Your road turns back home.',
    omen_kuru: 'An old hall waits for you.', omen_soldier: 'A quiet road. Smoke from a kiln.',
    years_earlier: 'Years earlier…', ending: 'Ending', ending_of: 'of', keep_playing: 'Keep playing', to_title: 'Title screen', next_card: 'Next',
    your_story: 'Your story', ending_unknown: '???', the_end: 'The end', tap_next: 'Tap: next', enter_next: 'Enter: next',
    kind_prep: 'preparations', kind_deed: 'deeds', kind_job: 'jobs', kind_activity: 'pastimes', kind_wanderer: 'wanderers', kind_random_event: 'chance meetings',
    side_pandava: 'Pandava side', side_kaurava: 'Kaurava side', free_world: 'Side work', no_chapter: 'Any chapter',
    // pause header
    paused: 'Paused', free_roam: 'Free roam', mission: 'Mission', objective: 'Objective', time_of_day: 'Time', purse: 'Purse', nishka: 'nishka', krishnala: 'krishnala',
    morning: 'Morning', noon: 'Midday', afternoon: 'Afternoon', evening: 'Evening', night: 'Night', muhurta: 'muhurta',
    // map
    map_help: 'Drag: move · Wheel: zoom · Click: mark', map_help_touch: 'Drag: move · Pinch: zoom · Tap: mark',
    side_blip: 'Side work', event_blip: 'Chance meeting', you: 'You', giver: 'Story', objective_blip: 'Objective', person: 'Person', waypoint: 'Mark', go_sure: 'Tap again to go', tirtha: 'Bathing place',
    ferry: 'Ferry', landmark: 'Landmark', activity: 'Pastime', story_place: 'Story place', viewpoint: 'Viewpoint', home: 'Home',
    not_yet: 'Not yet', labels: 'Names', centre: 'Find me', zoom_in: 'Zoom in', zoom_out: 'Zoom out', legend: 'Legend', built_land: 'Built land',
    // journal
    j_now: 'Now', j_missions: 'Missions', j_log: 'Log', j_none: 'Nothing yet. Go to the story letter.',
    j_no_mission: 'No mission now. Go to the story letter.', j_heard: 'heard', j_done: 'done',
    j_started: 'Started', j_passed: 'Done', j_failed: 'Failed', j_checkpoint: 'Checkpoint', j_objective_now: 'Now',
    // settings
    s_language: 'Language', s_system: 'System', s_subtitles: 'Subtitles', s_on: 'On', s_off: 'Off', s_story: 'Story only', s_sub_size: 'Subtitle size',
    s_sub_bg: 'Subtitle shade', s_speaker: 'Speaker names', s_quality: 'Graphics', s_auto: 'Auto', s_phone: 'Phone', s_low: 'Low', s_medium: 'Medium', s_high: 'High', s_balanced: 'Balanced', s_battery: 'Save battery', s_clear: 'Clear picture', s_smooth: 'Smooth play', s_q_auto: 'Sharp first; less is drawn when the phone is slow or hot.', s_q_high: 'The sharpest picture. Shadows and far things go first.', s_q_balanced: 'Moves more smoothly, a little less sharp.', s_q_battery: 'A cooler phone and a longer battery; a softer picture.', s_warm: 'warm',
    s_hud: 'HUD size', s_shake: 'Camera shake', s_invert: 'Invert look', s_touch_op: 'Button opacity', s_touch_scale: 'Button size',
    s_master: 'Volume', s_music: 'Music volume', s_sfx: 'Effects volume', s_difficulty: 'Difficulty', d_katha: 'Easy', d_yoddha: 'Normal', d_maharathi: 'Hard',
    s_group_lang: 'Language', s_group_display: 'Display', s_group_controls: 'Controls', s_group_sound: 'Sound', s_group_game: 'Game',
    s_music_on: 'Music', s_ambience: 'Ambience volume',
    s_voices: 'Voices', s_voice_vol: 'Voice volume', s_voices_note: 'People speak their lines aloud. The voices of your language are downloaded once.', s_voices_got: '{a} of {b} MB are here.', s_voices_wait: 'The rest comes on Wi-Fi.', s_voices_mob: 'Voices on mobile data', s_voices_mob_note: 'Off: the voices are downloaded on Wi-Fi only (about 80 MB).',
    s_audio_note: 'Sound starts at your first touch.', s_diff_note: 'How foes fight: their turns, speed, numbers and blows.',
    s_reset: 'Reset all settings', s_reset_q: 'Set all settings back? Your saves stay.', s_quality_now: 'Now',
    s_perf: 'Show FPS', s_perf_note: 'FPS and load times in a corner',
    // saves
    slot_auto: 'Autosave', slot_manual: 'Save', empty: 'Empty', save_here: 'Save here', overwrite: 'Replace this save?', saved: 'Saved',
    load_q: 'Load? Unsaved play is lost.', quit_q: 'Quit? Unsaved play is lost.', quit_saved: 'Quit? Your game is saved.',
    new_q: 'New game? Unsaved play is lost.', damaged: 'This save is broken.', no_saves: 'No saves yet.',
    saving: 'Saving', in_mission_save: 'Saves at the last checkpoint.', at_checkpoint: 'checkpoint',
    play_time: 'Played', place: 'Place', saves_title: 'Saves', delete_q: 'Delete this save?', delete: 'Delete',
    // credits
    credits_title: 'Credits', privacy: 'Privacy', licences: 'Licences', controls: 'Controls',
  },
  hi: {
    title: 'RATHAYUGA', subtitle: 'एक महारथी का उदय', press_any: 'कोई भी कुंजी दबाएँ', tap_begin: 'शुरू करने को छुएँ', press_a: 'A दबाएँ',
    preview_note: 'प्रीव्यू · 18 अध्याय · 4 अंत',
    continue: 'जारी रखें', new_game: 'नया खेल', chapters: 'अध्याय', load_game: 'लोड', settings: 'सेटिंग्स', credits: 'आभार',
    resume: 'जारी रखें', map: 'मानचित्र', journal: 'वृत्तांत', journal_long: 'वृत्तांत', save: 'सहेजें', load: 'लोड', quit_title: 'बाहर जाएँ',
    back: 'वापस', select: 'चुनें', confirm: 'पक्का', cancel: 'रद्द', yes: 'हाँ', no: 'नहीं', ok: 'ठीक है', play: 'खेलें', tabs: 'टैब',
    hold_skip: 'छुएँ: आगे · दबाए रखें: छोड़ें', loading: 'लोड हो रहा है', tip: 'सुझाव', from_epic: 'महाकाव्य से', from_earth: 'इतिहास से', ready: 'तैयार',
    chapter: 'अध्याय', story_missions: 'कथा', other_work: 'अन्य काम', playable: 'खेल सकते हैं',
    not_in_preview: 'आगे', passed: 'पूरा', active: 'अभी', available: 'खुला',
    endings_found: 'देखे हुए अंत', play_chapter: 'यह अध्याय खेलें', chapter_locked: 'पहले कथा में यहाँ पहुँचें',
    chapter_reached: 'पहुँचे', chapter_new: 'कथा शुरू करें', path: 'आपका पथ', path_long: 'आपका पथ',
    p_dharma: 'धर्म', p_band_note_cruel: 'लोग आपसे छिपते हैं।',
    p_band_note_crooked: 'पहरेदार आप पर नज़र रखते हैं।', p_band_note_ordinary: 'न कोई डरता है, न आशीर्वाद देता है।',
    p_band_note_upright: 'गाँव वाले भोजन और समाचार बाँटते हैं।', p_band_note_righteous: 'गुरु आपको अधिक सिखाते हैं।',
    p_chapter: 'अध्याय', p_of: 'में से', p_side: 'आपका पक्ष', p_side_none: 'अध्याय 10 में आप चुनेंगे।',
    p_side_pandava: 'आप पांडुपुत्रों के साथ गए।', p_side_kaurava: 'आप कुरु सभा के साथ रहे।',
    p_choices: 'आपके चुनाव', p_choices_none: 'अभी कोई बड़ा चुनाव नहीं।', p_outcomes: 'क्या हुआ', p_road: 'आगे का रास्ता',
    p_events: 'अचानक भेंटें', p_helped: 'सहायता की', p_ignored: 'अनदेखा किया', p_great: 'बड़ा चुनाव',
    omen_shadow: 'कुछ आपके पीछे चलता है।', omen_dharma: 'आपका रास्ता घर लौटता है।',
    omen_kuru: 'एक पुरानी सभा आपकी राह देखती है।', omen_soldier: 'शांत रास्ता। आवे का धुआँ।',
    years_earlier: 'कई वर्ष पहले…', ending: 'अंत', ending_of: 'में से', keep_playing: 'खेलते रहें', to_title: 'मुख्य पृष्ठ', next_card: 'आगे',
    your_story: 'आपकी कथा', ending_unknown: '???', the_end: 'अंत', tap_next: 'छुएँ: आगे', enter_next: 'Enter: आगे',
    kind_prep: 'तैयारियाँ', kind_deed: 'पराक्रम', kind_job: 'काम', kind_activity: 'खेल', kind_wanderer: 'राही', kind_random_event: 'अचानक भेंटें',
    side_pandava: 'पांडव पक्ष', side_kaurava: 'कौरव पक्ष', free_world: 'अन्य काम', no_chapter: 'कोई भी अध्याय',
    paused: 'विराम', free_roam: 'खुला घूमना', mission: 'मिशन', objective: 'लक्ष्य', time_of_day: 'समय', purse: 'थैली', nishka: 'निष्क', krishnala: 'कृष्णल',
    morning: 'सुबह', noon: 'दोपहर', afternoon: 'तीसरा पहर', evening: 'संध्या', night: 'रात', muhurta: 'मुहूर्त',
    map_help: 'खींचें: सरकाएँ · पहिया: ज़ूम · क्लिक: चिह्न', map_help_touch: 'खींचें: सरकाएँ · चुटकी: ज़ूम · छुएँ: चिह्न',
    side_blip: 'अन्य काम', event_blip: 'अचानक भेंट', you: 'आप', giver: 'कथा', objective_blip: 'लक्ष्य', person: 'व्यक्ति', waypoint: 'चिह्न', go_sure: 'जाने को फिर दबाएँ', tirtha: 'स्नान-घाट',
    ferry: 'नाव-घाट', landmark: 'प्रमुख स्थान', activity: 'खेल', story_place: 'कथा-स्थान', viewpoint: 'दृश्य-स्थल', home: 'घर',
    not_yet: 'अभी नहीं', labels: 'नाम', centre: 'मुझे ढूँढें', zoom_in: 'पास', zoom_out: 'दूर', legend: 'संकेत', built_land: 'बनी भूमि',
    j_now: 'अभी', j_missions: 'मिशन', j_log: 'घटनाएँ', j_none: 'अभी कुछ नहीं। कथा वाले अक्षर तक जाइए।',
    j_no_mission: 'अभी कोई मिशन नहीं। कथा वाले अक्षर तक जाइए।', j_heard: 'सुना', j_done: 'पूरा',
    j_started: 'शुरू', j_passed: 'पूरा', j_failed: 'विफल', j_checkpoint: 'पड़ाव', j_objective_now: 'अभी',
    s_language: 'भाषा', s_system: 'सिस्टम', s_subtitles: 'उपशीर्षक', s_on: 'चालू', s_off: 'बंद', s_story: 'केवल कथा', s_sub_size: 'उपशीर्षक का आकार',
    s_sub_bg: 'उपशीर्षक की छाया', s_speaker: 'बोलने वाले का नाम', s_quality: 'ग्राफ़िक्स', s_auto: 'स्वतः', s_phone: 'फ़ोन', s_low: 'कम', s_medium: 'मध्यम', s_high: 'ऊँची', s_balanced: 'संतुलित', s_battery: 'बैटरी बचाएँ', s_clear: 'साफ़ तस्वीर', s_smooth: 'तेज़ खेल', s_q_auto: 'पहले साफ़ तस्वीर; फ़ोन धीमा या गरम हो तो कम चीज़ें दिखेंगी।', s_q_high: 'सबसे साफ़ तस्वीर। पहले परछाईं और दूर की चीज़ें घटेंगी।', s_q_balanced: 'खेल और सहज चलेगा, तस्वीर थोड़ी कम साफ़।', s_q_battery: 'फ़ोन ठंडा, बैटरी लंबी; तस्वीर हल्की।', s_warm: 'गरम',
    s_hud: 'पट्टियों का आकार', s_shake: 'कैमरा हिलना', s_invert: 'ऊपर-नीचे उलटें', s_touch_op: 'बटन कितने साफ़ दिखें', s_touch_scale: 'बटन का आकार',
    s_master: 'आवाज़', s_music: 'संगीत की आवाज़', s_sfx: 'प्रभावों की आवाज़', s_difficulty: 'कठिनाई', d_katha: 'आसान', d_yoddha: 'सामान्य', d_maharathi: 'कठिन',
    s_group_lang: 'भाषा', s_group_display: 'दृश्य', s_group_controls: 'नियंत्रण', s_group_sound: 'ध्वनि', s_group_game: 'खेल',
    s_music_on: 'संगीत', s_ambience: 'परिवेश की आवाज़',
    s_voices: 'बोले हुए संवाद', s_voice_vol: 'संवाद की आवाज़', s_voices_note: 'लोग अपनी बातें बोलकर सुनाते हैं। आपकी भाषा की आवाज़ें एक बार डाउनलोड होती हैं।', s_voices_got: '{b} में से {a} MB आ गए।', s_voices_wait: 'बाकी Wi-Fi पर आएगा।', s_voices_mob: 'मोबाइल डेटा पर आवाज़ें', s_voices_mob_note: 'बंद: आवाज़ें सिर्फ़ Wi-Fi पर डाउनलोड होती हैं (लगभग 80 MB)।',
    s_audio_note: 'ध्वनि पहले स्पर्श से शुरू होती है।', s_diff_note: 'शत्रु कैसे लड़ें: उनकी बारी, गति, संख्या और वार।',
    s_reset: 'सब सेटिंग पहले जैसी करें', s_reset_q: 'सब सेटिंग पहले जैसी करें? सहेजे खेल रहेंगे।', s_quality_now: 'अभी',
    s_perf: 'FPS दिखाएँ', s_perf_note: 'कोने में FPS और लोड का समय',
    slot_auto: 'स्वतः सहेजा', slot_manual: 'सहेजा खेल', empty: 'खाली', save_here: 'यहाँ सहेजें', overwrite: 'इसे बदलें?', saved: 'सहेज लिया',
    load_q: 'लोड करें? बिना सहेजा खेल खो जाएगा।', quit_q: 'बाहर जाएँ? बिना सहेजा खेल खो जाएगा।', quit_saved: 'बाहर जाएँ? खेल सहेजा जा चुका है।',
    new_q: 'नया खेल? बिना सहेजा खेल खो जाएगा।', damaged: 'यह सहेजा खेल ख़राब है।', no_saves: 'अभी कोई सहेजा खेल नहीं।',
    saving: 'सहेज रहे हैं', in_mission_save: 'पिछले पड़ाव पर सहेजता है।', at_checkpoint: 'पड़ाव',
    play_time: 'खेला', place: 'स्थान', saves_title: 'सहेजे खेल', delete_q: 'इसे मिटाएँ?', delete: 'मिटाएँ',
    credits_title: 'आभार', privacy: 'निजता', licences: 'लाइसेंस', controls: 'नियंत्रण',
  },
};

// The opening (doc 02 B1: an ordinary person who is not in the epic sees the famous events from the side).  Every line
// keeps to what the Mahabharata (Adi Parva) tells of the Kurus; the only invented person is the player.
export const INTRO = [
  { key: 'intro.1', en: 'Long before the great war, the Kurus ruled from Hastinapura.',
    hi: 'महायुद्ध से बहुत पहले, कुरु हस्तिनापुर से राज करते थे।' },
  { key: 'intro.2', en: 'Blind king Dhritarashtra\'s hundred sons and Pandu\'s five grew up together.',
    hi: 'नेत्रहीन राजा धृतराष्ट्र के सौ पुत्र और पांडु के पाँच साथ बड़े हुए।' },
  { key: 'intro.3', en: 'The great teacher Drona trains them. Someone carries their bows.',
    hi: 'महान गुरु द्रोण उन्हें सिखाते हैं। उनके धनुष कोई और ढोता है।' },
  { key: 'intro.4', en: 'That is you, nameless. But in this age, you can rise.',
    hi: 'वह तुम हो। न नाम, न कुल। पर इस युग में तुम ऊपर उठ सकते हो।' },
];

// The cold open (GTA style, in medias res): the last night of the war, the night raid of the Sauptika Parva.  Ashvatthama
// goes into the sleeping camp; Kripa and Kritavarma wait at its gate (EPIC).  The hero stands at a gate with a spear: the
// choice of chapter 17 (ch17_deed_night_raid) is shown before it is made, as a question.  Which gate, which side, is not
// said: the player decides that in chapter 10.  `shot` names the camera of story.js ColdOpen.  The place card
// ("Kurukshetra · The eighteenth night") is drawn by ui.js, so the first line does not say it again.
export const COLD_OPEN = [
  { key: 'cold.1', shot: 'wide', place: true, en: 'The war is over. The winners sleep in their camp.',
    hi: 'युद्ध समाप्त है। विजेता अपने शिविर में सो रहे हैं।' },
  { key: 'cold.2', shot: 'gate', then: 'fight', en: 'Three beaten men want revenge. One goes in. Two guard the gate.',
    hi: 'हारे हुए तीन योद्धा बदला चाहते हैं। एक भीतर जाएगा। दो फाटक पर खड़े हैं।' },
  { key: 'cold.3', shot: 'runner', speaker: 'npc_x_fleeing_soldier', en: 'I have no bow. Look! Please, let me go.',
    hi: 'मेरे पास धनुष नहीं। देखो! दया करो, जाने दो।' },
  { key: 'cold.4', shot: 'face', en: 'Once he only carried bows. How did he come to this gate?',
    hi: 'कभी वह केवल धनुष ढोता था। वह इस फाटक तक कैसे पहुँचा?' },
];

// The four endings of chapter 18 (doc 02 B7; ch18_the_caravan_from_dwaraka outcomes ending_*): the cards after the last
// mission.  The first card of each is the hero's own; the others are the people he met.  [EPIC]: Yudhishthira rules
// thirty-six years, then Parikshit rules (Mahaprasthanika Parva); Kripa becomes Parikshit's teacher; Krishna curses
// Ashvatthama to wander with a wound that does not heal (Sauptika Parva); water is poured for the dead at the river
// (Stri Parva).  Everyone else on the cards is [OURS] (game/characters/roster.json).  `when` on a card: a flag condition
// that picks between two versions of it (Kshema may not come home from the war).  Each card: two short lines.
const PANDAVAS = { who: { en: 'The sons of Pandu', hi: 'पांडुपुत्र' },
  en: 'Yudhishthira ruled for thirty-six years. Then Parikshit ruled in Hastinapura.',
  hi: 'युधिष्ठिर ने छत्तीस वर्ष राज किया। फिर परीक्षित हस्तिनापुर में राजा बने।' };
const KSHEMA = { who: { en: 'Kshema', hi: 'क्षेम' }, alive: ['npc.o_kshema.alive_after_war', 'npc.o_kshema.fate'],
  en: 'Kshema came home too. They argued about the war for the rest of their lives.',
  hi: 'क्षेम भी घर लौटा। दोनों जीवन भर युद्ध पर बहस करते रहे।',
  en_lost: 'Kshema did not come home. Every year, the Sainik poured water for him at the river.',
  hi_lost: 'क्षेम घर नहीं लौटा। हर वर्ष सैनिक घाट पर उसके लिए जल अर्पित करता।' };
export const ENDINGS = {
  dharma: { title: { en: 'The Master of Arms', hi: 'शस्त्र-आचार्य' }, time: 'morning', at: [8.7, 9.3], cards: [
    { who: { en: 'The Sainik', hi: 'सैनिक' }, en: 'He became master of arms at the old school. He taught the boys to keep the rules, even unseen.',
      hi: 'वह पुराने विद्यालय में शस्त्र-आचार्य बना। उसने बालकों को सिखाया: नियम तब भी निभाओ जब कोई न देखे।' },
    { who: { en: 'Shanku', hi: 'शंकु' }, en: 'Old Shanku never said he was proud. But he oiled the new master\'s bow every morning.',
      hi: 'बूढ़े शंकु ने कभी गर्व नहीं जताया। पर वह हर सुबह नए आचार्य का धनुष तेल से चमकाता।' },
    KSHEMA, PANDAVAS] },
  kuru: { title: { en: 'The Last Kuru Spear', hi: 'अंतिम कुरु भाला' }, time: 'noon', at: [9.0, 9.5], cards: [
    { who: { en: 'The Sainik', hi: 'सैनिक' }, en: 'He guarded the boy king. Asked which side was right, he said: ask which was kind.',
      hi: 'वह बालक राजा का पहरेदार रहा। कोई पूछता कि सही कौन था, तो कहता: पूछो, दयालु कौन था।' },
    { who: { en: 'Kripa', hi: 'कृप' }, en: 'Kripa became the young king\'s teacher. Neither man spoke of that night.',
      hi: 'कृप युवा राजा के गुरु बने। उस रात की बात किसी ने नहीं की।' },
    { who: { en: 'Bhanu', hi: 'भानु' }, en: 'Every winter, Bhanu sang a new song of Karna. The Sainik always listened.',
      hi: 'हर जाड़े भानु कर्ण पर नया गीत गाता। सैनिक हमेशा सुनता।' },
    PANDAVAS] },
  soldier: { title: { en: 'The Potter\'s Wheel', hi: 'कुम्हार का चाक' }, time: 'afternoon', at: [8.74, 9.24], cards: [
    { who: { en: 'The Sainik', hi: 'सैनिक' }, en: 'He went home to his mother\'s wheel. His pots were crooked. Children came to hear of the war.',
      hi: 'वह माँ के चाक पर लौटा। उसके घड़े टेढ़े बनते। बच्चे युद्ध की कथा सुनने आते।' },
    { who: { en: 'Gauri, his mother', hi: 'गौरी, उसकी माँ' }, en: 'Gauri kept the wheel turning all through the war. Now her son\'s hands learned too, a little.',
      hi: 'युद्ध भर गौरी ने चाक रुकने नहीं दिया। अब बेटे के हाथ भी थोड़ा सीख गए।' },
    KSHEMA, PANDAVAS] },
  shadow: { title: { en: 'The Man at the Gate', hi: 'फाटक वाला मनुष्य' }, time: 'evening', at: [9.6, 8.8], cards: [
    { who: { en: 'The Sainik', hi: 'सैनिक' }, en: 'He did not stay in the city. No one would talk with him for long.',
      hi: 'वह नगर में नहीं रुका। कोई उससे देर तक बात नहीं करता था।' },
    { who: { en: 'Ashvatthama', hi: 'अश्वत्थामा' }, en: 'Krishna cursed Ashvatthama with a wound that never heals. Another man of that night had one too.',
      hi: 'श्रीकृष्ण के शाप से अश्वत्थामा न भरने वाला घाव लिए भटकता है। उस रात का एक और मनुष्य भी वैसा ही घाव लिए फिरा।' },
    { who: { en: 'Gauri, his mother', hi: 'गौरी, उसकी माँ' }, en: 'Gauri left rice out for him each evening. Some mornings the bowl was empty.',
      hi: 'गौरी हर संध्या उसके लिए चावल रखती। कुछ सुबह कटोरा खाली मिलता।' },
    { who: { en: 'Ruru', hi: 'रुरु' }, en: 'Ruru the singer made songs of many men of that war. Of him, none.',
      hi: 'गायक रुरु ने उस युद्ध के बहुत लोगों पर गीत बनाए। उस पर एक भी नहीं।' }] },
  // ---- the ten that came later (docs/design/28-endings.md part 4).  Their cards are few: what he did, his friends, what it cost, and
  // the last words (game/world/endings.json `words`) over the ending's own last picture (src/game/endings.js variantCards)
  widows: { title: { en: "The Barley Wall", hi: "जौ की दीवार" }, time: 'morning', at: [7.3, 14.0], cards: [
    { who: { en: "The Sainik", hi: "सैनिक" }, en: "The riders came at night, for the barley. In the morning the women were still there, and so was he.",
      hi: "घुड़सवार रात में जौ लूटने आए। सुबह स्त्रियाँ वहीं थीं, और वह भी।" },
    { who: { en: 'Kshema', hi: 'क्षेम' }, alive: KSHEMA.alive, en: "Kshema held the gap in the wall. He complained about it for twenty years.", hi: "क्षेम ने टूटी दीवार की जगह सँभाली। बीस बरस वह इसी की शिकायत करता रहा।",
      en_lost: "Kshema's mother cut the first barley. She kept a handful for her son.", hi_lost: "पहली बालियाँ क्षेम की माँ ने काटीं। एक मुट्ठी उसने बेटे के लिए रख ली।" }] },
  ferry: { title: { en: "The Lord of the Ferry", hi: "घाट का मालिक" }, time: 'night', at: [8.77, 9.42], cards: [
    { who: { en: "The Sainik", hi: "सैनिक" }, en: "The boats were his, and the grain store, and eleven men with sticks. He laid a great feast.",
      hi: "नावें उसकी थीं, अन्न का भंडार उसका, और लाठी वाले ग्यारह आदमी भी। उसने बड़ा भोज दिया।" },
    { who: { en: "Gauri, his mother", hi: "गौरी, उसकी माँ" }, en: "Her seat was laid at every feast. Nobody ever sat on it.",
      hi: "हर भोज में उसका आसन बिछता। उस पर कभी कोई नहीं बैठा।" },
    { who: { en: "The mongoose", hi: "नेवला" }, en: "Long ago a mongoose rolled in a poor man's flour, and half of it turned to gold. Here it rolled all night, and stayed brown.",
      hi: "कभी एक नेवला ग़रीब के सत्तू में लोटा था, और आधा सोने का हो गया। यहाँ वह रात भर लोटा, और भूरा ही रहा।" }] },
  dogroad: { title: { en: "The Dog's Road", hi: "कुत्ते की राह" }, time: 'noon', at: [9.0, 9.5], cards: [
    { who: { en: "The Sainik", hi: "सैनिक" }, en: "The king told him to go back. He went back as far as the last well, and built a hut there.",
      hi: "राजा ने उसे लौट जाने को कहा। वह अंतिम कुएँ तक लौटा, और वहीं कुटिया बना ली।" },
    { who: { en: "The pilgrims", hi: "यात्री" }, en: "People came down the hill, thirsty. He gave them water and asked them nothing.",
      hi: "लोग पहाड़ से प्यासे उतरते। वह उन्हें पानी देता और कुछ न पूछता।" },
    { who: { en: "The dog", hi: "कुत्ता" }, en: "Some evenings he still put down two bowls.",
      hi: "कई बार साँझ को वह अब भी दो कटोरे रखता।" }] },
  lamps: { title: { en: "Three Lamps", hi: "तीन दीये" }, time: 'night', at: [9.3, 9.5], cards: [
    { who: { en: "Three old friends", hi: "तीन पुराने मित्र" }, en: "Three old friends sat down on the river steps, with a basket of lamps.",
      hi: "तीन पुराने मित्र दीयों की टोकरी लेकर घाट की सीढ़ियों पर बैठे।" },
    { who: { en: "The names", hi: "नाम" }, en: "They read every name they knew. For each one they set a lamp on the water.",
      hi: "जितने नाम याद थे, सब पढ़े। हर नाम पर एक दीया पानी में छोड़ा।" },
    { who: { en: "Nila", hi: "नीला" }, en: "Nila had brought the boats. When the river was full of lights, she stopped counting.",
      hi: "नावें नीला लाई थी। जब नदी दीयों से भर गई, उसने गिनना छोड़ दिया।" }] },
  song: { title: { en: "The Song of Karna", hi: "कर्ण का गीत" }, time: 'morning', at: [9.3, 9.6], cards: [
    { who: { en: "Bhanu", hi: "भानु" }, en: "He drove from halt to halt and sang it as it was. Some men threw stones. More came back to listen.",
      hi: "वह पड़ाव-पड़ाव गया और गीत वैसा ही गाया, जैसा सच था। कुछ ने पत्थर मारे। ज़्यादा लोग सुनने लौट आए।" },
    { who: { en: "Karna's son", hi: "कर्ण का पुत्र" }, en: "Karna's last son heard it at the river. He stood in the water and did not wipe his face.",
      hi: "कर्ण के अंतिम पुत्र ने उसे नदी पर सुना। वह पानी में खड़ा रहा, और आँसू नहीं पोंछे।" }] },
  golden: { title: { en: "The Golden Seat", hi: "सोने का आसन" }, time: 'night', at: [9.0, 9.4], cards: [
    { who: { en: "Bhanu", hi: "भानु" }, en: "The lords gave him a golden seat. He had left out of the song what they did not like.",
      hi: "सामंतों ने उसे सोने का आसन दिया। जो उन्हें न भाया, वह उसने गीत से निकाल दिया था।" },
    { who: { en: "Ashu", hi: "आशु" }, en: "Ashu stood at the door and listened to the end. Then he shook his head and went.",
      hi: "आशु द्वार पर खड़ा अंत तक सुनता रहा। फिर सिर हिलाया और चला गया।" },
    { who: { en: "Vasanti", hi: "वसंती" }, en: "Vasanti got up in the middle of the song. Nobody else noticed.",
      hi: "वसंती गीत के बीच में उठ गई। और किसी ने ध्यान नहीं दिया।" }] },
  race: { title: { en: "The Last Race", hi: "आख़िरी दौड़" }, time: 'evening', at: [8.7, 9.0], cards: [
    { who: { en: "Bhanu", hi: "भानु" }, en: "Two old men, one chariot, and much too slow. Each said the other was holding the reins wrong.",
      hi: "दो बूढ़े, एक रथ, और चाल बहुत धीमी। दोनों कहते, लगाम तू ग़लत पकड़ता है।" },
    { who: { en: "Ashu", hi: "आशु" }, en: "Ashu said he had let him win. He said so every winter, louder each time.",
      hi: "आशु कहता, मैंने उसे जीतने दिया। हर जाड़े यही कहता, हर बार और ज़ोर से।" }] },
  keys: { title: { en: "The Keeper of the Keys", hi: "चाबियों की रखवाली" }, time: 'night', at: [9.0, 9.5], cards: [
    { who: { en: "Vasanti", hi: "वसंती" }, en: "Every night she walked through the great house and closed it, door by door.",
      hi: "हर रात वह बड़े महल में घूमती, और एक-एक द्वार बंद करती।" },
    { who: { en: "The girl", hi: "लड़की" }, en: "A small girl walked beside her. She learned the sound of every key.",
      hi: "एक छोटी लड़की साथ चलती। वह हर चाबी की आवाज़ पहचानना सीख रही थी।" },
    { who: { en: "Uttaraa", hi: "उत्तरा" }, en: "The young king slept without a guard at his bed. Uttaraa slept too, at last.",
      hi: "युवा राजा बिना पहरे के सोता। अब उत्तरा को भी नींद आने लगी।" }] },
  names: { title: { en: "The House of Names", hi: "नामों का घर" }, time: 'noon', at: [8.9, 9.7], cards: [
    { who: { en: "Vasanti", hi: "वसंती" }, en: "On the white wall of Vidura's old house she wrote the names, in red clay. A guard's. A cook's. A groom's.",
      hi: "विदुर के पुराने घर की सफ़ेद दीवार पर उसने लाल मिट्टी से नाम लिखे। एक पहरेदार का। एक रसोइए का। एक साईस का।" },
    { who: { en: "The women", hi: "स्त्रियाँ" }, en: "At dawn the women went home from the river. They had seen them once more, and that was enough.",
      hi: "भोर में स्त्रियाँ नदी से घर लौटीं। उन्होंने अपनों को एक बार और देख लिया था। इतना ही बहुत था।" },
    { who: { en: "The girl", hi: "लड़की" }, en: "A girl who could not write yet put her hand beside the names. Nobody washed it off.",
      hi: "जो लड़की अभी लिख नहीं सकती थी, उसने नामों के पास अपनी हथेली छापी। उसे किसी ने नहीं मिटाया।" }] },
  seller: { title: { en: "The Seller of Secrets", hi: "रहस्यों की सौदागर" }, time: 'afternoon', at: [9.0, 9.4], cards: [
    { who: { en: "Vasanti", hi: "वसंती" }, en: "She sat behind the screen, where Kanaka had sat. Every secret in the city came to her, and each had its price.",
      hi: "जहाँ कनक बैठता था, उस जाली के पीछे अब वह बैठी। नगर का हर रहस्य उसके पास आता, और हर एक का दाम था।" },
    { who: { en: "The girl", hi: "लड़की" }, en: "A girl washed a cup and listened, and did not look up. Vasanti had done that for thirty years.",
      hi: "एक लड़की कटोरा धोती, सुनती, और आँख न उठाती। वसंती ने तीस बरस यही किया था।" },
    { who: { en: "Bhanu", hi: "भानु" }, en: "Bhanu did not drive through that lane any more. One letter came back unopened.",
      hi: "भानु ने उस गली से रथ ले जाना छोड़ दिया। एक पत्र बिना खुला लौट आया।" }] },
};

// Loading tips: how to play, and short notes on the epic and on what archaeology finds (doc 11 Part B, doc 02).
export const TIPS = [
  { kind: 'tip', en: 'Pause for the map, the journal and your saves.', hi: 'मानचित्र, वृत्तांत और सहेजे खेल के लिए विराम दबाएँ।' },
  { kind: 'tip', en: 'The game saves at every checkpoint.', hi: 'हर पड़ाव पर खेल अपने आप सहेजा जाता है।' },
  { kind: 'tip', en: 'Gold and white letters are the story. Blue: side work.', hi: 'सुनहरे और सफ़ेद अक्षर कथा हैं। नीले अन्य काम हैं।' },
  { kind: 'tip', en: 'The wheel is your Dharma. It shapes the ending.', hi: 'चक्र आपका धर्म है। उसी से अंत बनता है।' },
  { kind: 'tip', en: 'Walk while you carry a heavy load.', hi: 'भारी बोझ हो तो धीरे चलें।' },
  { kind: 'tip', en: 'A filling bar means someone sees you.', hi: 'भरती पट्टी: कोई आपको देख रहा है।' },
  { kind: 'tip', en: 'Draw the bow to the ear. Breathe out. Let go.', hi: 'डोरी कान तक खींचें। साँस छोड़ें। बाण छोड़ें।' },
  { kind: 'epic', en: 'Drona asked what they saw. Arjuna saw only the bird\'s head.', hi: 'द्रोण ने पूछा, क्या दिखता है। अर्जुन को केवल पक्षी का सिर दिखा।' },
  { kind: 'epic', en: 'A suta drives the chariot and sings of the warrior.', hi: 'सूत रथ चलाता है और योद्धा का गान करता है।' },
  { kind: 'epic', en: 'Messages went by mouth. Envoys learned them by heart.', hi: 'संदेश मुँह से जाते थे। दूत उन्हें याद रखते थे।' },
  { kind: 'epic', en: 'A tirtha is a bathing place on a river.', hi: 'तीर्थ नदी का स्नान-घाट है।' },
  { kind: 'epic', en: 'A day had thirty muhurtas of 48 minutes each.', hi: 'दिन में तीस मुहूर्त थे, हर एक 48 मिनट का।' },
  { kind: 'earth', en: 'No coins yet. Wealth was gold by weight, and cattle.', hi: 'अभी सिक्के नहीं थे। धन तौल का सोना था, और गायें।' },
  { kind: 'earth', en: 'No writing survives from this age.', hi: 'इस युग का कोई लेख नहीं मिलता।' },
  { kind: 'earth', en: 'Diggers here find grey bowls with black lines.', hi: 'यहाँ खुदाई में काली रेखाओं वाले धूसर कटोरे मिलते हैं।' },
  { kind: 'earth', en: 'Houses were made of mud, reeds and timber.', hi: 'घर मिट्टी, सरकंडे और लकड़ी के बनते थे।' },
];

// Credits: the project and the free tools it is made with (licences as in preview/package.json and ASSETS.md).
export const CREDITS = [
  ['RATHAYUGA — Rise of a Maharathi', 'A game of the Mahabharata, still in the making. This is its preview.'],
  ['The story', 'After the Mahabharata of Vyasa. The hero and his friends are our own.'],
  ['World and people', 'Built in Blender by the project\'s own tools.'],
  ['Made with', 'three.js (MIT) · postprocessing (zlib) · N8AO (ISC) · three-mesh-bvh (MIT) · esbuild (MIT) · Blender · MPFB2 and MakeHuman data · ez-tree (MIT)'],
  ['Voices', 'Made with the open voice model Kokoro-82M (Apache-2.0). No real person is imitated.'],
  ['Pictures and textures', 'ambientCG and Poly Haven (CC0) and others listed in ASSETS.md'],
  ['Thanks', 'To everyone who keeps the old stories alive.'],
];
export const CREDITS_HI = [
  ['RATHAYUGA — महारथी का उदय', 'महाभारत पर एक खेल, जो अभी बन रहा है। यह उसका प्रीव्यू है।'],
  ['कथा', 'व्यास के महाभारत के अनुसार। नायक और उसके साथी हमारे अपने हैं।'],
  ['संसार और लोग', 'परियोजना के अपने साधनों से Blender में बने।'],
  ['इनसे बना', 'three.js (MIT) · postprocessing (zlib) · N8AO (ISC) · three-mesh-bvh (MIT) · esbuild (MIT) · Blender · MPFB2 और MakeHuman डेटा · ez-tree (MIT)'],
  ['आवाज़ें', 'खुले आवाज़-मॉडल Kokoro-82M (Apache-2.0) से बनीं। किसी असली व्यक्ति की नकल नहीं।'],
  ['चित्र और बनावटें', 'ambientCG और Poly Haven (CC0) और अन्य, ASSETS.md में सूचीबद्ध'],
  ['धन्यवाद', 'उन सबको जो पुरानी कथाओं को जीवित रखते हैं।'],
];

// Places of the built tiles (manifest pois) in Hindi, for the map
export const POI_HI = {
  raja_nivesana: 'राजमहल', sabha_hall: 'सभा-भवन', school_of_arms: 'द्रोण का शस्त्र-विद्यालय', arena: 'शस्त्र-प्रदर्शन की रंगभूमि', arena_road: 'रंगभूमि मार्ग (रथ-दौड़)',
  hastina_steps: 'गंगा के घाट', hastina_ferry: 'गंगा का नाव-घाट', hastina_shmashana: 'श्मशान', indra_pole_ground: 'इंद्रध्वज उत्सव का मैदान', great_banyan_kuru: 'चौराहे का बड़ा बरगद',
  lac_house: 'लाक्षागृह', tunnel_mouth: 'खनिक की सुरंग का मुहाना', pashupati_festival: 'उत्सव का मैदान', hindon_ford: 'हिंडन का घाट', govardhana: 'गोवर्धन पर्वत',
};
