// Words of the short-session pieces (session_ui.js, resume.js, offline.js, game/mission_card.js): the title's Continue,
// "Last time", the mission start card and the fail card, in English and Hindi.  Short and plain: a button is one word,
// a line a few words.  PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.
// {n} is filled in by the code.
export const SW = {
  en: {
    continue: 'Continue', menu: 'Menu', last_time: 'Last time', free_roam: 'Free roam', chapter: 'Chapter',
    just_now: 'just now', min_ago: '{n} min ago', h_ago: '{n} h ago', d_ago: '{n} days ago', d1_ago: 'yesterday',
    about_min: 'About {n} min', story: 'Story', job: 'Job', tap_go: 'Tap to go',
    failed: 'Mission failed', tip: 'Tip',
    retry: 'Retry', from_cp: 'From checkpoint', from_start: 'From start', restart: 'Restart', skip: 'Skip', skip_part: 'Skip this part', quit: 'Quit',
    offline_ready: 'Ready to play offline',
    // tips when the mission has none for this fail
    t_died: 'Block first, then strike.', t_seen: 'Stay low. Move when they look away.', t_far: 'Stay close.', t_time: 'Hurry. Sprint there.',
    t_hurt: 'Keep your weapon away.', t_any: 'Try a new way.',
    // by what he had to do (fail_tips.js)
    g_follow: 'Keep them in sight. Not too close.', g_chase: 'Keep sprinting. Cut the corners.', g_guard: 'Stay by them. Stop the nearest foe first.', g_fight: 'Block first, then strike.', g_sneak: 'Stay low. Move when they look away.', g_ride: 'Slow down in the turns.', g_car: 'Do not stop. Keep turning.', g_bow: 'Draw fully. Aim a little higher.', g_wait: 'Stand still until it is over.', g_go: 'Follow the mark on the map.',
  },
  hi: {
    continue: 'जारी रखें', menu: 'मेनू', last_time: 'पिछली बार', free_roam: 'खुला घूमना', chapter: 'अध्याय',
    just_now: 'अभी', min_ago: '{n} मिनट पहले', h_ago: '{n} घंटे पहले', d_ago: '{n} दिन पहले', d1_ago: 'कल',
    about_min: 'लगभग {n} मिनट', story: 'कहानी', job: 'काम', tap_go: 'छूकर आगे',
    failed: 'मिशन विफल', tip: 'सुझाव',
    retry: 'फिर से', from_cp: 'पड़ाव से', from_start: 'शुरू से', restart: 'शुरू से', skip: 'छोड़ें', skip_part: 'यह भाग छोड़ें', quit: 'बाहर',
    offline_ready: 'बिना इंटरनेट खेलने को तैयार',
    t_died: 'पहले रोकें, फिर वार करें।', t_seen: 'झुककर चलें। वे मुड़ें, तब बढ़ें।', t_far: 'पास रहें।', t_time: 'जल्दी करें। दौड़ें।',
    t_hurt: 'हथियार दूर रखें।', t_any: 'दूसरा उपाय आज़माएँ।',
    g_follow: 'नज़र में रखें। बहुत पास न जाएँ।', g_chase: 'दौड़ते रहें। मोड़ काटकर जाएँ।', g_guard: 'साथ रहें। पास के शत्रु को पहले रोकें।', g_fight: 'पहले रोकें, फिर वार करें।', g_sneak: 'झुककर चलें। वे मुड़ें, तब बढ़ें।', g_ride: 'मोड़ पर धीमे चलें।', g_car: 'रुकें नहीं। मुड़ते रहें।', g_bow: 'पूरा खींचें। थोड़ा ऊपर साधें।', g_wait: 'पूरा होने तक स्थिर खड़े रहें।', g_go: 'नक्शे के चिह्न की ओर जाएँ।',
  },
};
export const sw = (lang, k, n) => {
  const s = (SW[lang] && SW[lang][k]) || SW.en[k] || k;
  return n == null ? s : s.replace('{n}', String(n));
};
