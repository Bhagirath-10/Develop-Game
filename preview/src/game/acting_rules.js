// Scene direction (doc 02 B14, the owner's "every character does what the scene says"): what a mission's person does,
// read from what the mission files already say about him.  Pure data and functions (no three.js), so the audit
// (report_acting.mjs) and the browser runtime (acting.js) read the scenes the same way.
//   roleOf(model, localId, npcId)  his part from the spawn: an animal in place of a body, a rider, a chariot warrior,
//                                  a mourner, an archer, a smith ... (an act when he stands, a prop in his hands)
//   taskAct(task, role)           the act of a set_npc_task (sit, sleep, pray_at_fire, work, stand_guard, fight ...)
//   lineAct(line)                 the speaker's gesture for a line: the line's own "anim", a stage direction in
//                                 brackets, a few plain words ("Look!", "Take it", "Come"), else his mood
// The acts themselves (the clip, the pose, the props) are acting_acts.js; a mission can also name one with the
// "perform" action (both runtimes) or a line's "anim".

// every act a mission may name (schema: game/schema/mission.schema.json $defs.act)
export const ACT_IDS = [
  'idle', 'talk', 'listen', 'nod', 'point', 'beckon', 'stop', 'give', 'receive', 'namaste', 'bow_head', 'touch_feet', 'bless',
  'vow', 'wave', 'cheer', 'laugh', 'weep', 'mourn', 'sad', 'afraid', 'cower', 'flee', 'angry', 'stern', 'proud', 'urgent', 'think',
  'embrace', 'kneel', 'sit', 'lie', 'sleep', 'dead', 'wounded', 'bound', 'pray', 'pray_fire', 'teach', 'stately', 'attend',
  'shoot_bow', 'aim_bow', 'hold_bow', 'fight', 'hold_weapon', 'spear_guard', 'hold_torch', 'drum', 'conch', 'dance', 'wrestle', 'carry',
  'carry_pot', 'hammer', 'sweep', 'draw_water', 'sell', 'herd', 'wash', 'row', 'cook', 'play', 'read_scroll', 'tend', 'proclaim',
  'ride', 'drive', 'held', 'grip', 'fist', 'palm',
];

// ---------------------------------------------------------------- who he is (the spawn's model / ids)
// An animal the mission spawned as a "person": the animal's own model in place of a body (animals/*.glb, played by
// acting_animals.js).  stand: a near animal stands in for one the preview has no model of (look: its size and shade).
const ANIMALS = [
  [/(^|_)chariot_two_horse/, { animal: 'chariot' }],
  // (the horses of a car, not a car with its horses: those that wait to be yoked were drawn as a second chariot in the first)
  [/(^|_)(horse_chariot|chariot_horse).*white/, { animal: 'horse', look: { white: true }, row: true }],
  [/(^|_)(horse_chariot|chariot_horse|horse_pair)/, { animal: 'horse', row: true }],
  [/(^|_)horse_white/, { animal: 'horse', look: { white: true } }],          // (the horse of the sacrifice: the model has a bay coat)
  [/(^|_)(horse|horses|pony|mare|stallion|pair_bay|pair_grey)(_|$)|spare_horse|horse_string|horse_white|horse_bay/, { animal: 'horse' }],
  [/(^|_)(bull|bullock|ox|oxen)(_|$)|bull_zebu|ox_cart/, { animal: 'bullock' }],
  [/(^|_)(cow|cows|cattle|calf)(_|$)|(^|_)herd(_x|_penned|_stolen|$)|hermitage_cow/, { animal: 'cow' }],
  [/(^|_)(goat|goats|sheep)(_|$)/, { animal: 'goat' }],
  [/(^|_)elephants?_young|young_elephant/, { animal: 'elephant_young' }],
  [/(^|_)war_elephants?|(^|_)elephants?_war|supratika/, { animal: 'elephant_war' }],
  [/(^|_)elephants?(_|$)/, { animal: 'elephant_work' }],
  [/(^|_)(chital|deer)(_|$)/, { animal: 'chital', mates: ['chital_doe'] }],
  [/(^|_)(donkeys?|ass)(_|$)/, { animal: 'donkey' }],
  [/(^|_)vultures?(_|$)/, { animal: 'vulture' }],
  [/(^|_)crows?(_|$)/, { animal: 'crow' }],
  [/(^|_)jackals?(_|$)/, { animal: 'jackal' }],
  [/(^|_)mongoose(_|$)/, { animal: 'mongoose' }],          // (half of it gold: The Lord of the Ferry; a drawing stands in while the build has no model of it)
  [/(^|_)(gharials?|mugger)(_|$)/, { animal: 'gharial' }],
  [/(^|_)(wild_boar|boar)(_|$)/, { animal: 'calf', stand: 'wild boar', look: { scale: 1.08, tint: [0.3, 0.25, 0.21] } }],
  [/(^|_)(dog|dogs|hunting_dog)(_|$)|dog_/, { animal: 'dog' }],
  [/(^|_)(wolf|wolves)(_|$)/, { animal: 'jackal', stand: 'wolf', look: { scale: 1.3, tint: [0.5, 0.5, 0.52] } }],
  [/(^|_)leopard(_|$)/, { animal: 'jackal', stand: 'leopard', look: { scale: 1.35, tint: [1.0, 0.78, 0.42] } }],
  [/(^|_)(sloth_bear|bear)(_|$)/, { animal: 'calf', stand: 'bear', look: { scale: 0.8, tint: [0.07, 0.06, 0.06] } }],
  [/(^|_)(chicken|hen|cock)(_|$)/, { animal: 'chicken' }],
  [/(^|_)(cobra|snake)(_|$)/, { animal: 'snake' }],
];
// a person whose model names his animal ("horse_master", "cowherd_elder", "arjuna_war_white_horses"): not an animal
const PERSON = /horseman|horsemen|rider|escort|master|trader|keeper|charmer|groom|herdsm|cowherd|herder|drover|mahout|charioteer|driver|captain|king|prince|arjuna|_war_|warrior/;
// no model at all yet: the audit lists them (not fixed); the body stays, plain
export const NO_MODEL = /(^|_)(gharials?|rhino|tiger|python)(_|$)/;
// how many the scene speaks of: "vultures_x10", "elephant_tribute_line_6", a herd, a pack, a flock
export function groupOf(model, localId) {
  const m = String(model || ''), x = /_x(\d+)|_line_(\d+)/.exec(m); const line = /_line(_|$)/.test(m);
  if (x) return { count: Number(x[1] || x[2]), line };
  if (/flock/.test(m)) return { count: 9, line };
  if (/(^|_)(herd|pack)(_|$)/.test(m) || /(^|_)herd$/.test(localId || '')) return { count: 6, line };
  if (/_group(_|$)/.test(m) || /(^|_)(wolves|donkeys|jackals|crows|vultures|deer|goats|cows|horses|gharials)$/.test(localId || '')) return { count: 3, line };
  return { count: 1, line };
}

// what he rides (a horse under him, or a chariot); before the acts, so "archer_chariot" stands in his car with a bow
const MOUNTS = [
  [/on_elephant|(^|_)king_elephant/, 'elephant'],
  [/horseman|horsemen|(^|_)riders?(_|$)|cavalry|horse_escort|captain_horse|mounted|on_horse|gandhara_rider/, 'horse'],
  [/chariot|charioteer|(^|_)driver(_|$)|suta_driver|suta_with_chariot|_driver$|white_horses/, 'chariot'],
];
// his act when he stands (first match wins) and what is in his hands: R right hand, L left hand, head, front (on the
// ground before him)
const ROLES = [
  [/(^|_)dead(_|$)|corpse|_covered|king_dead/, { act: 'dead' }],
  [/((^|_)boy|(^|_)girl|(^|_)child).*_lying(_|$)/, { act: 'lie', child: true }],
  [/arrow_bed|bhishma_arrows|(^|_)lying(_|$)/, { act: 'lie' }],
  [/asleep|sleeping|sleepy|(^|_)sleep(_|$)/, { act: 'sleep' }],
  [/wounded|(^|_)hurt(_|$)|injured|burned/, { act: 'wounded' }],
  [/^freed_\w*_staff(_|$)/, { act: 'hold_weapon', R: 'staff' }], [/^freed_/, { act: 'idle' }],          // (freed: his name still says captive, his hands are not bound any more)
  [/(^|_)bound(_|$)|captive|prisoner|chained/, { act: 'bound' }],
  [/mourning|mourner|widow|funeral|grieving/, { act: 'mourn' }],
  [/infant|(^|_)child|children|(^|_)boy(_|$)|(^|_)girl(_|$)|boy_small|girl_small/, { act: 'play', child: true }],
  [/seated|at_rest|beggar|mendicant|snake_charmer|dice_keeper|gambler|king_blind|blind_king/, { act: 'sit' }],
  [/drummer|drum_keeper|drums/, { act: 'drum', front: 'drum' }],
  [/conch/, { act: 'conch', R: 'conch' }],
  [/dancer|dancing/, { act: 'dance' }],
  [/wrestler|(^|_)malla(_|$)/, { act: 'wrestle' }],
  [/crowd|festive|(^|_)fair_|citizens|spectator|watching_ring|villagers|pilgrims_following/, { act: 'idle', crowd: true }],          // (what they do there: crowdAct below)
  [/bathing/, { act: 'pray' }],
  [/(^|_)priest|purohit|(^|_)sage|ascetic|rishi|hermit|pilgrim|vyasa|sages/, { act: 'pray' }],
  [/guru|acharya|teacher/, { act: 'teach' }],
  [/(^|[^e])archer|bowman|levy_archer|hunter|nishada_tracker|forest_tracker/, { act: 'hold_bow', L: 'bow' }],
  [/torch/, { act: 'hold_torch', R: 'torch' }],
  [/watchman/, { act: 'idle' }],
  [/guard|spearman|sentry|(^|_)watch(_|$)|doorkeeper|gatekeeper|keykeeper|jailer|picket|pickets/, { act: 'spear_guard', R: 'spear' }],
  [/warrior_prince|prince_war|warrior_young|young_warrior|prince_young/, { act: 'stately' }],
  [/axes/, { act: 'hold_weapon', R: 'mace' }],
  [/shield_wall/, { act: 'hold_weapon', R: 'spear', L: 'shield' }],
  [/soldier|captain|warrior|footmen|padati|(^|_)host(_|$)|_foot_|raider|bandit|robber|mugger|deserter|swordsman|stragglers|retainer_x|kshatriya|band_x/, { act: 'hold_weapon', R: 'sword' }],
  [/arena_master/, { act: 'proclaim' }],
  [/brihannala/, { act: 'teach' }],
  [/(^|_)(kanka|sairandhri|suta|sutas)(_|$)/, { act: 'attend' }],
  [/(^|_)(queen|princess)(_|$)/, { act: 'attend' }],          // hands folded before her: 'stately' holds them behind the back (Kunti before Karna seemed to stand the wrong way round)
  [/(^|_)king|prince|queen|princess|noble|minister|chamberlain|royal|(^|_)(karna|krishna|balarama|bhishma|arjuna|bhima|ballava|granthika|tantipala)(_|$)|exile|gandharva|_chief|_lord(_|$)|(^|_)rakshasa/, { act: 'stately' }],
  [/smith|wheelwright|builder|carpenter|artisan|apprentice/, { act: 'hammer', R: 'hammer', front: 'anvil' }],
  [/potter/, { act: 'cook', front: 'pots' }],
  [/farmer|farm_family|ploughman/, { act: 'herd', R: 'staff' }],
  [/herdsman|cowherd|shepherd|herder|(^|_)gopa|abhira|drovers|(^|_)carter(_|$)|stable_master|horse_master/, { act: 'herd', R: 'staff' }],
  [/water_carrier|water_bearer/, { act: 'carry_pot', head: 'pot' }],
  [/washerwom/, { act: 'wash', R: 'cloth' }],
  [/boatman|ferryman|navika|fisherman|(^|_)fisher/, { act: 'row', R: 'pole' }],
  [/merchant|trader|seller|vendor|shopkeeper|store_keeper|garland|milk_seller|tally_clerk|(^|_)econ_/, { act: 'sell', front: 'basket' }],
  [/(^|_)cook(_|$)/, { act: 'cook', front: 'pots' }],
  [/physician|healer|midwife/, { act: 'tend' }],
  [/herald|(^|_)s_herald/, { act: 'proclaim' }],
  [/bard|singing_suta/, { act: 'talk' }],
  [/courier|messenger/, { act: 'read_scroll', R: 'scroll' }],
  [/porter|(^|_)carrier|stretcher|tribute_bearers/, { act: 'carry', R: 'bundle' }],
  [/attendant|servant|maid|retainer|steward|groom|stable_boy|camp_follower/, { act: 'attend' }],
  [/brahmin|scribe/, { act: 'attend' }],
];

// (his id may have a child in it: the mother who looks for hers was small as a child and played, and so were a warrior and a deserter)
const GROWN = /woman|padati|warrior|soldier/;
const cache = new Map();
export function roleOf(model, localId, npcId) {
  const key = `${model || ''}|${localId || ''}|${npcId || ''}`;
  let r = cache.get(key); if (r) return r;
  const m = String(model || '').toLowerCase(), s = `${m}_${localId || ''}_${String(npcId || '').replace(/^npc_/, '')}`.toLowerCase();
  r = { act: 'idle', mount: null, animal: null, stand: null, child: false, noModel: false, props: {} };
  // an animal: the spawn's model says it (its ids may name a person who keeps it: "karna_spare_horse")
  if (!PERSON.test(m)) for (const [re, a] of ANIMALS) if (re.test(m)) { r.animal = a.animal; r.stand = a.stand || null; r.look = a.look || null; r.mates = a.mates || null; Object.assign(r, groupOf(m, String(localId || '').toLowerCase())); if (a.row) { r.row = true; if (/(^|_)pair(_|$)/.test(m)) r.count = 2; } r.act = 'idle'; break; }
  if (!r.animal && NO_MODEL.test(m) && !/mahout|old_king|king_old|rider|on_elephant/.test(m)) r.noModel = true;
  if (!r.animal) {
    for (const [re, mt] of MOUNTS) if (re.test(m)) { r.mount = mt; break; }
    for (const [re, a] of ROLES) if (re.test(s) && !(a.child && GROWN.test(m))) {
      r.act = a.act; r.child = !!a.child; r.crowd = !!a.crowd; if (/^infant/.test(m)) r.infant = true;
      for (const k of ['R', 'L', 'head', 'front']) if (a[k]) r.props[k] = a[k];
      break;
    }
    // a chariot warrior holds his bow in the car (the archers of the epic fight from chariots)
    if (r.mount === 'chariot' && !/driver|charioteer|suta/.test(m)) { r.act = 'hold_bow'; r.props = { L: 'bow' }; }
    if (r.mount === 'chariot' && /driver|charioteer|suta/.test(m)) { r.act = 'drive'; r.props = {}; }
    if (r.mount === 'chariot' && /_aboard$/.test(m)) r.aboard = true;          // on another's car, behind its driver (acting.js onCar)
    if (r.mount === 'horse' && r.act === 'idle') { r.act = 'hold_weapon'; r.props = { R: 'spear' }; }
    // an armoured king or prince carries his sword
    if (r.act === 'stately' && /armour|armor|_war(_|$)/.test(s)) { r.act = 'hold_weapon'; r.props = { R: 'sword' }; }
  }
  cache.set(key, r);
  return r;
}

// Whom the page puts there itself, because a goal names him and the mission has not (systems.js ensureEntity): an ordinary person, and
// a beast where the name is a beast's ("npc_cow": a man in a turban stood at the ford and was called Cow)
export function worldModel(target) { const m = String(target).replace(/^npc_/, ''), own = /^[osxap]_/.test(m) ? m.split('_').pop() : m, a = roleOf(own).animal; return a && a !== 'chariot' ? own : 'world'; }          // (npc_x_old_cow: her last word; npc_x_calf_thief: a thief)

// ---------------------------------------------------------------- what a crowd does, from what happens there
// (They all threw their arms up: a soldier beside the grandsire's bed of arrows, the whole evening, night and dawn.)
//   feast, race, contest, wedding, welcome, victory: cheer      song: listen      deathbed, exile: sad      duel, bad news: quiet
//   a danger: afraid      pushing at a door: urgent      all else: look on and talk a little (idle, acting.js crowd)
// what: the crowd's model, id and place; texts: what the stage's goals say (English) and the mission's title
const CROWD = [
  [/ruru sings/, 'listen'],
  [/bed_of_arrows|to exile|(^|_)pyre|funeral/, 'sad'],
  [/last duel|to the field's edge|news at night/, 'listen'],
  [/elephant ran away|frightened/, 'afraid'],
  [/from pushing|hold the door against the chedi/, 'urgent'],
  [/festiv|(^|_|\s)(fair|race|arena|wrestling|coronation|wedding)(_|\s|$)|garlands.*hang |hang .*garlands|carts through the town to the house|to the contest field|columns at the moat/, 'cheer'],
];
export function crowdAct(what, texts) { const s = `${what} ${texts}`.toLowerCase(); for (const [re, act] of CROWD) if (re.test(s)) return act; return 'idle'; }
// the words of a stage of a mission, for crowdAct
export const stageWords = (def, stageId) => { const s = def && (def.stages || []).find((x) => x.id === stageId); return [def && def.title && def.title.en, ...((s && s.objectives) || []).map((o) => o.hud && o.hud.en)].filter(Boolean).join(' '); };

// ---------------------------------------------------------------- what a set_npc_task makes him do
const WORK = new Set(['hammer', 'sweep', 'draw_water', 'sell', 'herd', 'wash', 'row', 'cook', 'carry', 'carry_pot', 'tend', 'drum']);
export function taskAct(task, role) {
  switch (task) {
    case 'sit': return 'sit';
    case 'sleep': return 'sleep';
    case 'pray_at_fire': return 'pray_fire';
    case 'train_archery': return 'shoot_bow';
    case 'stand_guard': return role && (role.act === 'hold_bow' || role.act === 'hold_torch') ? role.act : 'spear_guard';
    case 'work': return role && WORK.has(role.act) ? role.act : 'sweep';
    case 'fight_player': return 'fight';
    case 'flee': return 'flee';
    default: return null;       // idle, walk_to, follow_player: his role's act
  }
}

// Is he on a way with somebody: led, escorted, one who follows or goes along?  Then he does not sit down, kneel or cook at
// each halt as his part has it (the blind king sat on the road at every step the player stood still).  Who is hurt or lies
// may; so may one who still waits to be fetched, and one in a car.  A task or a perform that says so sets anybody down.
const RESTS = new Set(['wounded', 'lie', 'dead']);
export const underWay = (n, act, aboard = false) => !RESTS.has(act) && !aboard && !n.fetch && !!(n.escort || n.lead || n.pace || n.task === 'follow_player' || n.task === 'walk_with_player');

// ---------------------------------------------------------------- the speaker's gesture for a line
const MOOD = { calm: 'talk', neutral: 'talk', stern: 'stern', angry: 'angry', sad: 'sad', afraid: 'afraid', proud: 'proud', amused: 'laugh', urgent: 'urgent' };
// a stage direction in brackets: "(The king kneels in the dust ...)", "(crying, without knowing it)"
const DIRECTION = [
  [/kneel|on his knees|on her knees/, 'kneel'], [/weep|crying|cries|tears|sob/, 'weep'], [/laugh/, 'laugh'], [/bows?\b(?! (and|string))|touches .*feet/, 'bow_head'],
  [/sits?\b|seated/, 'sit'], [/points?\b/, 'point'], [/embrace|holds? (him|her) close/, 'embrace'], [/folds? (his|her) hands|namaskara/, 'namaste'],
  [/raises? (his|her) hand|blesses/, 'bless'], [/whisper/, 'think'], [/shout|roar/, 'angry'],
];
// a few plain words at the start of a line (lower case, no quotes)
const WORDS = [
  [/^(take my blessing|bless you|may you|be blessed|blessings on)/, 'bless'],
  [/^(bless me|give (me|us) your (leave|blessing))|your blessing[.!]?$/, 'bow_head'],
  [/^(welcome|greetings|namaskara|pranam|hail)\b/, 'namaste'],
  [/^(forgive|pardon|i beg|have mercy)\b/, 'bow_head'],
  [/^(look|see)\b[!,. ]|look there|over there|^there[!,]|^that one/, 'point'],
  [/^(come|come here|follow me|this way|with me|quick, this way|up!)\b/, 'beckon'],
  [/^(stop|hold|wait|enough|halt|no!|not one step)\b/, 'stop'],
  [/^(take (it|this|these)|here[,:!.]|for you|your share|accept this)/, 'give'],
  [/^(shoot|draw|loose|strike|charge|attack|now!|kill)\b/, 'point'],
  [/\b(i swear|i vow|i promise|hear my vow)\b/, 'vow'],
  [/^(ha!|ha,|ha ha)/, 'laugh'],
];
// line: { speaker, mood, text: { en }, anim }; returns an act id (the line's own "anim" first)
export function lineAct(line) {
  if (!line) return 'talk';
  if (line.anim && ACT_IDS.includes(line.anim)) return line.anim;
  const t = String((line.text && (line.text.en || '')) || '').trim().toLowerCase();
  const br = t.match(/^\(([^)]*)\)/);
  if (br) for (const [re, a] of DIRECTION) if (re.test(br[1])) return a;
  for (const [re, a] of WORDS) if (re.test(t)) return a;
  return MOOD[line.mood] || 'talk';
}
// the listener's answer while he hears a line
export function listenAct(line) {
  const m = line && line.mood;
  if (m === 'angry' || m === 'stern') return 'listen';
  if (m === 'sad') return 'sad';
  if (m === 'amused') return 'nod';
  return 'listen';
}
// a beast no higher than a man's knee (the mongoose): the camera comes down to it (from a man's height it was a twig on the rice)
export const smallBeast = (n) => !!n.animalObj && (n.height || 1) <= 0.6;
