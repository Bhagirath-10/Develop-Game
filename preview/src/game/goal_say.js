// What a goal asks of the player, in few plain words: how it is done (the deed, with the button that is on the screen), and
// which step of the mission it is.  One table for all goals of all missions, by the goal's type; the goal card, the line
// under the goal and the pause menu (src/ui/goal_card.js) read it here.  No drawing and no page here: test_goal_words.mjs goes
// through every goal of every mission with it.
export const SAY = {
  en: {
    e13_locks: 'Go to a door. Look at its sign. Tap the key with the same sign.', e13_ear: 'Go to a door. Tap the key that rings like it.', e13_hunt: 'Run to the red door. Tap its key before he is there.', e13_walk: 'Go near each man. See how he walks. Then tap Call.', e13_song: 'Stand still beside each man. Hear his tune. Then tap Call.', e13_scar: 'Stand close to each man with your lamp. Then tap Call.',
    walk: 'Walk to the gold light.', row: 'Row to the gold light.', run: 'Run to the gold light. Push the stick past its ring.', ride_to: 'Ride to the gold light. {faster} makes it quick.', ride: 'Far away. Tap {whistle} for your horse.', drive_to: 'Drive to the gold light. {faster} makes it quick.',
    talk_far: 'Walk to the gold light. Then tap {talk}.', talk_ride: 'Go to the gold light. Get off. Tap {talk}.', talk: 'Come close. Tap {talk}.',
    take: 'Walk to the gold light. You pick it up there.', take_swim: 'Swim to the gold light. It floats on.', take_more: 'Walk to each gold light, one by one.', take_off: 'Get off. Walk to each gold light.', look: 'Go to the gold light and look.',
    bring: 'Go into the gold ring with your load.', bring_who: 'Go to him. Tap {talk}.',
    hide: 'Tap {crouch}. Stay behind their backs.',
    choke: 'Tap {crouch}. Come close behind him. Tap “Choke”.',
    fight: 'Go close. Tap {attack}. Hold {block} to be safe.', fight_bow: 'Hold {draw}, aim, let go.', catch: 'Run after him. Hit him with {attack}.',
    block: 'Stand in their way. Do not hit.', haul: 'Hold the round button. Let go to breathe.', calm: 'Stand in the gold ring beside it, till it is calm.', heave: 'Keep your thumb down on the round button.', guard: 'Stay close. Hit whoever attacks.', guard_place: 'Stay in the gold ring. Hit whoever attacks.', live: 'Stay alive till the time is over. {dodge} saves you.', live_plain: 'Stay alive till the time is over.',
    follow: 'Go behind {who}. Stay near.', follow_drive: 'Tap {faster}. Stay behind {who}, not too close.', follow_hid: 'Stay far behind {who}. Do not be seen.', chase: 'Run after {who}. Get close.',
    lead: 'Stay beside {who} all the way.', fetch: 'Go to {who} first. Then come back together.', drive: 'Tap {faster} to go. Turn with the stick.', race: 'Tap {faster}. Go through the gold rings.', race_foot: 'Run through the gold rings.', race_to: 'Tap {faster}. Be there first.', race_to_foot: 'Run! Be there first.',
    dig: 'Tap {attack}. Be still when he walks.', dig_on: 'Go close. Tap {attack}.', near: 'Stay beside him.',
    shoot: 'Hold {draw}. Slide to aim. Let go.', game: 'Do what the small window says.', game_off: 'Get off. Walk to the gold light.', say: 'Pick the right words.', answer: 'Tap your answer.',
    stay: 'Stay in the gold ring.', shake_off: 'Keep driving. Pull the stick left, then right.', work: 'Stand still in the gold ring.', wait: 'Wait here. It ends by itself.', ready: 'Get ready to run.', hands_hush: 'Hold the eye while it is shut. Let go when it opens.', hands_steady: 'Hold the round button, then let go. Stay in the gold.', hands_beat: 'Tap the drum when the ring meets it.', auto: 'It happens by itself.', switch: 'Tap “Play”. You go on as him or her.', hide_drive: 'Go there slowly, far from their eyes.', live_drive: 'Keep moving. Do not stop.', sparks: 'Run to each fire. Stand in its ring.', branches: 'Stay here. Keep out of the red rings.', flee: 'Get far away from them. {dodge} saves you.', watch: 'Watch. Tap for the next words.',
    start: 'Stand in the gold ring. Tap {start}.', travel: 'Tap {travel}. It takes you there.',
    do: 'Do', where: 'Where', how: 'How', what_do: 'What do I do?', what_now: 'What now?', step: 'Step {n} of {of}', of: 'of', mission: 'Mission', next: 'Next mission', marked: 'You marked', own_mark: 'Your mark', go_mark: 'Go to the place you marked', done: 'Done',
    here: 'here, near you', seek: 'look around you', ahead: 'in front of you', right: 'to your right', left: 'to your left', behind: 'behind you', need: 'Lost? Tap ?', go_start: 'Go there and start it', job: 'Work', him: 'him', them: 'them', now: 'Now', side: 'Side mission', chapter: 'Chapter {n} of 18', show: 'Show me the way',
  },
  hi: {
    e13_locks: 'दरवाज़े तक जाएँ। निशान देखें। उसी निशान की चाबी दबाएँ।', e13_ear: 'दरवाज़े तक जाएँ। वही चाबी दबाएँ जो वैसी बजती है।', e13_hunt: 'लाल दरवाज़े तक दौड़ें। उससे पहले चाबी दबाएँ।', e13_walk: 'हर आदमी के पास जाएँ। चाल देखें। फिर पुकारें।', e13_song: 'हर आदमी के पास रुकें। धुन सुनें। फिर पुकारें।', e13_scar: 'दीया लेकर हर आदमी के पास रुकें। फिर पुकारें।',
    walk: 'सुनहरी रोशनी तक चलें।', row: 'सुनहरी रोशनी तक नाव चलाएँ।', run: 'सुनहरी रोशनी तक दौड़ें। छड़ी को घेरे से बाहर तक धकेलें।', ride_to: 'सुनहरी रोशनी तक जाएँ। {faster} से तेज़।', ride: 'दूर है। घोड़े के लिए {whistle} दबाएँ।', drive_to: 'सुनहरी रोशनी तक हाँकें। {faster} से तेज़।',
    talk_far: 'सुनहरी रोशनी तक चलें। फिर {talk} दबाएँ।', talk_ride: 'सुनहरी रोशनी तक जाएँ। उतरें। {talk} दबाएँ।', talk: 'पास जाएँ। {talk} दबाएँ।',
    take: 'सुनहरी रोशनी तक चलें। वहाँ वह उठ जाएगा।', take_swim: 'तैरकर सुनहरी रोशनी तक जाएँ। वह बहती जा रही है।', take_more: 'हर सुनहरी रोशनी तक जाएँ, एक-एक करके।', take_off: 'उतरें। हर सुनहरी रोशनी तक जाएँ।', look: 'सुनहरी रोशनी तक जाकर देखें।',
    bring: 'भार लेकर सुनहरे घेरे में जाएँ।', bring_who: 'उनके पास जाएँ। {talk} दबाएँ।',
    hide: '{crouch} दबाएँ। उनकी पीठ के पीछे रहें।',
    choke: '{crouch} दबाएँ। पीछे से पास जाएँ। “गला दबाएँ” छुएँ।',
    fight: 'पास जाएँ। {attack} दबाएँ। बचने को {block} दबाए रखें।', fight_bow: '{draw} दबाए रखें, साधें, छोड़ दें।', catch: 'उसके पीछे दौड़ें। {attack} से मारें।',
    block: 'उनके रास्ते में खड़े रहें। मारें नहीं।', haul: 'गोल बटन दबाए रखें। साँस लेने को छोड़ें।', calm: 'उसके पास सुनहरे घेरे में खड़े रहें, जब तक वह शांत न हो।', heave: 'अंगूठा गोल बटन पर दबाए रखें।', guard: 'पास रहें। जो हमला करे, उसे मारें।', guard_place: 'सुनहरे घेरे में रहें। हमलावर को मारें।', live: 'समय पूरा होने तक बचे रहें। {dodge} से बचें।', live_plain: 'समय पूरा होने तक बचे रहें।',
    follow: '{who} के पीछे चलें। पास रहें।', follow_drive: '{faster} दबाएँ। {who} के पीछे रहें, बहुत पास नहीं।', follow_hid: '{who} से दूर, पीछे रहें। दिखें नहीं।', chase: '{who} के पीछे दौड़ें। पास पहुँचें।',
    lead: 'पूरे रास्ते {who} के साथ रहें।', fetch: 'पहले {who} तक पहुँचें। फिर साथ लौटें।', drive: 'चलने को {faster} दबाएँ। छड़ी से मोड़ें।', race: '{faster} दबाएँ। सुनहरे घेरों से निकलें।', race_foot: 'सुनहरे घेरों से दौड़कर निकलें।', race_to: '{faster} दबाएँ। सबसे पहले पहुँचें।', race_to_foot: 'दौड़ें! सबसे पहले पहुँचें।',
    dig: '{attack} दबाएँ। आहट पर रुक जाएँ।', dig_on: 'पास जाएँ। {attack} दबाएँ।', near: 'उसके पास रहें।',
    shoot: '{draw} दबाए रखें। सरकाकर साधें। छोड़ दें।', game: 'छोटी खिड़की जो कहे, वही करें।', game_off: 'उतरें। सुनहरी रोशनी तक चलें।', say: 'सही शब्द चुनें।', answer: 'अपना उत्तर दबाएँ।',
    stay: 'सुनहरे घेरे में रहें।', shake_off: 'गाड़ी चलाते रहें। स्टिक बाएँ, फिर दाएँ खींचें।', work: 'सुनहरे घेरे में स्थिर खड़े रहें।', wait: 'यहीं रुकें। यह अपने-आप पूरा होगा।', ready: 'दौड़ने को तैयार रहें।', hands_hush: 'आँख बंद हो, तब उसे दबाए रखें। खुले, तो छोड़ दें।', hands_steady: 'गोल बटन दबाएँ, फिर छोड़ें। सुनहरे में रखें।', hands_beat: 'घेरा ढोल को छुए, तब ढोल दबाएँ।', auto: 'यह अपने-आप होगा।', switch: '“खेलें” दबाएँ। आगे आप वही हैं।', hide_drive: 'धीरे जाएँ, उनकी नज़र से दूर।', live_drive: 'चलते रहें। रुकें नहीं।', sparks: 'हर आग तक दौड़ें। उसके घेरे में खड़े रहें।', branches: 'यहीं रहें। लाल घेरों से बचें।', flee: 'उनसे दूर भागें। {dodge} से बचें।', watch: 'देखें। आगे के लिए छुएँ।',
    start: 'सुनहरे घेरे में खड़े हों। {start} दबाएँ।', travel: '{travel} दबाएँ। वह आपको वहाँ ले जाएगा।',
    do: 'काम', where: 'कहाँ', how: 'कैसे', what_do: 'मुझे क्या करना है?', what_now: 'अब क्या करूँ?', step: 'चरण {n} / {of}', of: '/', mission: 'मिशन', next: 'अगला मिशन', marked: 'आपका चिह्न', own_mark: 'आपका चिह्न', go_mark: 'अपने चिह्न वाली जगह जाएँ', done: 'पूरा',
    here: 'यहीं, आपके पास', seek: 'आसपास देखें', ahead: 'आपके सामने', right: 'आपके दाएँ', left: 'आपके बाएँ', behind: 'आपके पीछे', need: 'समझ न आए? ? दबाएँ', go_start: 'वहाँ जाकर इसे शुरू करें', job: 'काम', him: 'उस', them: 'उन', now: 'अभी', side: 'अन्य मिशन', chapter: 'अध्याय {n} / 18', show: 'रास्ता दिखाएँ',
  },
};
export const say = (lang, k, o) => { let s = (SAY[lang === 'hi' ? 'hi' : 'en'] || SAY.en)[k] ?? SAY.en[k] ?? k; if (o) for (const [a, b] of Object.entries(o)) s = s.replace('{' + a + '}', b); return s.replace(/(^| )उस (के|की|को|का|से)(?= )/g, '$1उस$2'); };

const P = (d, k) => (d && d.params ? d.params[k] : undefined), num = (d, k) => Number(P(d, k)) || 0;
// goals that are only watched or answered: no step of their own, nothing to find
const PASSIVE = new Set(['watch_cutscene', 'choose']);
export const isDeed = (o) => !!o && !PASSIVE.has(o.type);
export const isChasing = (d) => num(d, 'catch_m') > 0 || P(d, 'chase') === true || P(d, 'catch') === true || typeof P(d, 'chase') === 'string';
const hidden = (d) => P(d, 'watchers') || P(d, 'patrols') || P(d, 'detect_meter_s') || P(d, 'stay_hidden') === true || P(d, 'seen_flag') || P(d, 'half_flag');
const byCar = (d) => ['vehicle', 'by_chariot', 'on_horse', 'mount', 'drive'].some((k) => P(d, k));
const words = (d) => (d.hud && d.hud.en) || '';
const FAR_M = 220;                 // farther than this he whistles for his horse

// The way it is done: a key of SAY.  s: what the page knows of the moment (all may be missing: the plain case):
//   m metres to go, riding, driving, seat (he sits on a horse or a car at this moment), bow (the bow is in his hand), horse (he has one he can call), open (a small game's window is up)
export function howOf(d, s = {}) {
  const far = s.m > FAR_M && s.horse && !s.riding && !s.driving, near = s.m != null && s.m < 12;
  const go = (k) => (far ? 'ride' : k);
  if (s.open) return 'game'; const e13 = P(d, 'e13'); if (e13) return 'e13_' + (e13.kind === 'seek' ? e13.look : e13.by === 'ear' ? 'ear' : e13.kind);          // (last_missions_e13.js)
  if (P(d, 'heave')) return 'heave';          // (the wheel in the earth: karna_day.js)
  if (P(d, 'on_cart')) return 'shake_off';          // (a thief on his moving cart: cart_thief.js)
  if (d && ((d.type === 'defend' && (P(d, 'haul') || P(d, 'beam'))) || P(d, 'lift'))) return 'haul'; if (d && (d.type === 'wait' && (P(d, 'calm_animals') || P(d, 'horses_spook')) || d.type === 'survive' && P(d, 'calm_animals'))) return 'calm';
  switch (d && d.type) {
    case 'go_to': if (P(d, 'by_boat')) return 'row'; return s.driving || byCar(d) ? 'drive_to' : s.riding ? 'ride_to' : go(/\b(run|quick|hurry)\b/i.test(words(d)) && !P(d, 'walk_only') ? 'run' : 'walk');
    case 'talk_to': return s.driving || s.riding ? 'talk_ride' : near ? 'talk' : go('talk_far');
    case 'collect': return P(d, 'drift') ? 'take_swim' : P(d, 'observe') || P(d, 'spot_by') ? 'look' : s.seat && s.m > 40 ? (s.driving ? 'drive_to' : 'ride_to') : s.seat ? 'take_off' : go(d.count > 1 ? 'take_more' : 'take');          // (he sat on the cart with the bars at the boat, and nothing told him to get down)
    case 'deliver': return String(P(d, 'deliver_to') || '').startsWith('npc_') && !d.location ? 'bring_who' : s.driving || byCar(d) ? 'drive_to' : 'bring';
    case 'reach_unseen': return s.driving || s.riding ? 'hide_drive' : 'hide';
    case 'defeat': return P(d, 'quiet') === true && !s.alarm ? 'choke' : P(d, 'must_catch') === true ? 'catch' : s.bow ? 'fight_bow' : 'fight';
    case 'defend': return P(d, 'door') ? 'haul' : P(d, 'calm') ? 'near' : P(d, 'press') ? 'block' : P(d, 'sparks') ? 'sparks' : P(d, 'falling_branches') && !P(d, 'attackers') && !P(d, 'until_objective') ? 'branches' : d.location && (P(d, 'stay_in_radius_m') || P(d, 'stay_in_radius')) ? (s.fight === false ? 'stay' : 'guard_place') : 'guard';          // (nobody to fight there: "Hit whoever attacks" made him look for a foe at Karna's last duel)
    case 'survive': return s.driving || s.riding ? 'live_drive' : /(\bRun!|Ride away|Do not fight|hunts? you)/.test(words(d)) ? 'flee' :  s.fight === false ? 'live_plain' : 'live';
    case 'follow': return isChasing(d) ? 'chase' : hidden(d) ? 'follow_hid' : P(d, 'by_chariot') && s.driving ? 'follow_drive' : 'follow';
    case 'escort': return isChasing(d) ? 'chase' : num(d, 'fetch_m') > 0 ? 'fetch' : 'lead';
    case 'drive_chariot': return isChasing(d) ? 'chase' : 'drive';
    case 'race': { const one = !(P(d, 'laps') > 1) && !P(d, 'turning_post') && ![P(d, 'checkpoints'), P(d, 'relays'), P(d, 'route_via')].some((x) => Array.isArray(x) && x.length); return (one ? 'race_to' : 'race') + (P(d, 'on_foot') ? '_foot' : ''); }          // (one mark at the end: there are no rings to go through)
    case 'hit_targets': return P(d, 'dig') ? (P(d, 'dig').steps ? 'dig' : 'dig_on') : 'shoot';
    case 'minigame': return s.m > 6 ? (s.driving || s.riding ? 'game_off' : go('walk')) : 'game';          // (no window yet: it opens beside the one it is about, systems.js atHand)
    case 'recite': return 'say';
    case 'choose': return 'answer';
    case 'wait': return P(d, 'switch_to') ? 'switch' : /^(hush|steady|beat)$/.test(P(d, 'hands')) ? 'hands_' + P(d, 'hands') : P(d, 'activity') && d.location ? 'work' : d.location || /\bring\b/.test(words(d)) ? 'stay' : /\b(run|quick)\b/i.test(words(d)) ? 'ready' : /^Switch/.test(words(d)) ? 'auto' : 'wait';
    case 'watch_cutscene': return 'watch';
    default: return null;
  }
}
// the button (its meaning, controls.js) that the way of doing it names, for the light on it
export const BUTTON = { live: 'dodge', flee: 'dodge', talk: 'context', talk_far: 'context', talk_ride: 'context', bring_who: 'context', hide: 'crouch', choke: 'crouch', fight: 'attack', dig: 'attack', dig_on: 'attack', catch: 'attack', fight_bow: 'draw', shoot: 'draw', drive: 'faster', race: 'faster', race_to: 'faster', follow_drive: 'faster', drive_to: 'faster', ride_to: 'faster', ride: 'whistle', start: 'context', travel: 'context', guard: 'attack', guard_place: 'attack' };
// every word in braces of a line of SAY
export const slots = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]);

// Which step of the mission this is: the stages with something to do are counted, those he has reached and the most that can
// still come (a story forks: the count only goes up, never down before his eyes; keep: what was said last).  A mission in acts
// (big.acts) counts each act for itself: "step 1 of 16" looks like a road without an end
export function stepOf(def, reached, stageId, keep = null) {
  const st = new Map((def.stages || []).map((s) => [s.id, s])), deed = (s) => (s.objectives || []).some((o) => !o.optional && isDeed(o));
  const starts = new Set(((def.big && def.big.acts) || []).map((a) => a.stage)), all = [...(reached || []), stageId].filter(Boolean); let from = 0; if (starts.size) all.forEach((id, i) => { if (starts.has(id)) from = i; }); const act = starts.has(all[from]) ? all[from] : '';
  const memo = new Map(), got = new Set(all.slice(from));          // (a stage he has been in is counted once: a way back to it, to the straw targets, made "4 of 6" out of "3 of 5")
  const most = (id, seen) => {
    if (memo.has(id)) return memo.get(id); const s = st.get(id); if (!s || seen.has(id) || (id !== stageId && id !== act && starts.has(id))) return 0; seen.add(id);
    const n = typeof s.next === 'string' ? [s.next] : (s.next || []).map((b) => b.goto); let best = 0; for (const x of n) best = Math.max(best, most(x, seen));
    seen.delete(id); const v = best + (deed(s) && !got.has(id) ? 1 : 0); if (!seen.size) memo.set(id, v); return v;
  };
  let n = 0; for (const id of got) if (st.get(id) && deed(st.get(id))) n++;
  const rest = st.get(stageId) ? most(stageId, new Set()) : 0;
  let of = n + rest; if (keep && keep.id === def.id && keep.act === act && keep.of > of && n < keep.of) of = keep.of;
  return { id: def.id, act, n: Math.max(1, n), of: Math.max(1, n, of) };
}
// left, right, in front or behind: rel is the turn from where he looks to the goal, radians, right is plus
export function sideOf(rel) { const a = Math.abs(rel); return a < 0.7 ? 'ahead' : a > 2.3 ? 'behind' : rel > 0 ? 'right' : 'left'; }
