// Words of the hero's deeds on foot (acts.js) and the camera views (view.js), in English and Hindi, and their rows of
// the Controls page.  They are merged into the shared tables of words.js when this file is first imported (hero.js),
// so the touch buttons, the prompt and the Controls page find them like every other word.
// PREVIEW TRANSLATION: made for the review page, not yet checked by a translator.
import { W, CONTROLS, BIND_HI } from './words.js';

const EN = {
  // context button and prompt
  sit: 'Sit', stand_up: 'Stand', pray: 'Pray', drink: 'Drink', gesture: 'Gesture', close_gestures: 'Close',
  takedown: 'Choke', takedown_kill: 'Choke · Strike: kill', silent_kill: 'Silent kill', shove: 'Shove',
  view: 'View', first_person: 'First person', third_person: 'Third person', look: 'Look',
  // the gesture wheel
  gestures_title: 'Gestures', gestures_help: 'Let go on one', gestures_help_touch: 'Tap one', gestures_close: 'Close',
  g_namaste: 'Namaskara', g_salute: 'Salute', g_taunt: 'Taunt', g_wave: 'Wave', g_sit: 'Sit', g_meditate: 'Meditate', g_yield: 'Yield',
  // what happens
  prayed: 'Focus restored', drank_water: 'Health and stamina up',
  knocked_out: 'knocked out', killed_silently: 'killed silently', cannot_takedown: 'Not now',
  why_prayed_at_a_shrine: 'you prayed', why_killed_a_person: 'you killed a person',
  r_shove: ['Hey! Watch it!', 'Mind your step!', 'Ow! Why?'],
  r_taunt: ['Ha! Save it for the arena.', 'Is that a challenge?', 'Go away.'],
  r_wave: ['Svasti!', 'Hello there!'],
  // Controls page
  c_moves: 'On foot: more',
};
const HI = {
  sit: 'बैठें', stand_up: 'उठें', pray: 'प्रार्थना', drink: 'पिएँ', gesture: 'मुद्रा', close_gestures: 'बंद',
  takedown: 'गला दबाएँ', takedown_kill: 'गला दबाएँ · वार: वध', silent_kill: 'चुपचाप वध', shove: 'धक्का',
  view: 'दृश्य', first_person: 'अपनी आँखों से', third_person: 'पीछे से', look: 'देखें',
  gestures_title: 'मुद्राएँ', gestures_help: 'एक पर छोड़ें', gestures_help_touch: 'एक छुएँ', gestures_close: 'बंद करें',
  g_namaste: 'नमस्कार', g_salute: 'अभिवादन', g_taunt: 'ताल ठोकें', g_wave: 'हाथ हिलाएँ', g_sit: 'बैठें', g_meditate: 'ध्यान', g_yield: 'हार मानें',
  prayed: 'ध्यान फिर भरा', drank_water: 'प्राण और बल बढ़े',
  knocked_out: 'बेहोश', killed_silently: 'चुपचाप मारा', cannot_takedown: 'अभी नहीं',
  why_prayed_at_a_shrine: 'प्रार्थना की', why_killed_a_person: 'किसी की हत्या की',
  r_shove: ['अरे! देखकर!', 'सँभलकर!', 'आह! क्यों?'],
  r_taunt: ['हा! अखाड़े में दिखाना।', 'चुनौती है क्या?', 'जाओ यहाँ से।'],
  r_wave: ['स्वस्ति!', 'नमस्ते!'],
  c_moves: 'पैदल: और',
};
Object.assign(W.en, EN);
Object.assign(W.hi, HI);

// the rows of the Controls page: [action word, keyboard + mouse, gamepad, touch]
const ROWS = {
  c_global: [
    ['view', 'V (Shift+V: the review flight)', 'View', 'View button (top bar)'],
  ],
  c_moves: [
    ['gesture', 'Tap B: namaskara · hold B: the gesture wheel', 'D-pad down · hold', 'Context button while standing still'],
    ['shove', 'G · or walk into someone', 'B · or walk into someone', 'Walk into someone'],
    ['takedown', 'Sneak up behind a man: F', 'Sneak behind: Y', 'Sneak behind: Context button'],
    ['silent_kill', 'Sneak behind, a blade drawn: left mouse', 'Sneak behind, a blade drawn: RB', 'Sneak behind, a blade drawn: Silent kill'],
    ['sit', 'F by a cot, a stool or a tree platform; move to stand', 'Y', 'Context button'],
    ['pray', 'F at a shrine (dhyana)', 'Y', 'Context button'],
    ['drink', 'F at a well or the river (prana, bala)', 'Y', 'Context button'],
  ],
  c_horse: [
    ['look', 'Drag the mouse (the camera swings back behind by itself)', 'Right stick', 'Drag on the right side'],
  ],
};
for (const [ctx, rows] of Object.entries(ROWS)) {
  let sec = CONTROLS.find((c) => c[0] === ctx);
  if (!sec) { sec = [ctx, []]; const i = CONTROLS.findIndex((c) => c[0] === 'c_foot'); CONTROLS.splice(i + 1, 0, sec); }
  for (const r of rows) if (!sec[1].some((x) => x[0] === r[0])) sec[1].push(r);
}
Object.assign(BIND_HI, {
  'V (Shift+V: the review flight)': 'V (Shift+V: ऊपर से समीक्षा-उड़ान)', 'View': 'View बटन', 'View button (top bar)': 'दृश्य बटन (ऊपर की पंक्ति)',
  'Tap B: namaskara · hold B: the gesture wheel': 'B दबाएँ: नमस्कार · B दबाए रखें: मुद्रा-चक्र', 'D-pad down · hold': 'D-pad नीचे · दबाए रखें',
  'Context button while standing still': 'खड़े रहते समय संदर्भ बटन',
  'G · or walk into someone': 'G · या किसी से टकराकर चलें', 'B · or walk into someone': 'B · या किसी से टकराकर चलें', 'Walk into someone': 'किसी से टकराकर चलें',
  'Sneak up behind a man: F': 'दबे पाँव किसी के पीछे: F', 'Sneak behind: Y': 'दबे पाँव पीछे: Y', 'Sneak behind: Context button': 'दबे पाँव पीछे: संदर्भ बटन',
  'Sneak behind, a blade drawn: left mouse': 'दबे पाँव पीछे, हाथ में धार: बायाँ माउस', 'Sneak behind, a blade drawn: RB': 'दबे पाँव पीछे, हाथ में धार: RB',
  'Sneak behind, a blade drawn: Silent kill': 'दबे पाँव पीछे, हाथ में धार: चुपचाप वध बटन',
  'F by a cot, a stool or a tree platform; move to stand': 'खाट, पीढ़े या चबूतरे के पास F; चलकर उठें', 'Y': 'Y',
  'F at a shrine (dhyana)': 'देवस्थान पर F (ध्यान)', 'F at a well or the river (prana, bala)': 'कुएँ या नदी पर F (प्राण, बल)',
  'Drag the mouse (the camera swings back behind by itself)': 'माउस खींचें (कैमरा अपने-आप पीछे लौटता है)', 'Right stick': 'दायाँ स्टिक', 'Drag on the right side': 'दाईं ओर खींचें',
});
