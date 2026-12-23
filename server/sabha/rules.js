// The Sabha's rules, shared by the server (server/sabha) and the game page (preview/src/net): plain ES module, no Node
// or browser imports, so both run the very same numbers.  docs/design/19-multiplayer.md explains each rule and its
// source in the epic.
//
// Units: positions are world metres [E, N, H] (east = x_km * 1000, north = y_km * 1000, height); yaw is the game's
// (three.js) yaw, radians, atan2(dx, dz) in the scene, where the scene's z is south: a yaw of 0 faces south.

export const PROTO = 1;

export const LIMITS = {
  players: 8,                 // a room: 2-8 players (GTA-Online-like free roam, small on purpose for phones)
  rooms: 200,                 // rooms on one server
  msgBytes: 4096,             // one message from a page, at most
  msgPerSec: 40,              // messages a second from one page (token bucket), a burst of msgBurst
  msgBurst: 80,
  stateHz: 20,                // state updates a second that count (the page sends 10)
  emptyS: 15,                 // a place kept for a dropped line may go to a newcomer in a full room after this long
  sockPerIp: 100,             // sockets of any kind from one address (12 pages, and the page's own files)
  connPerIp: 12,              // pages from one address (a home or a hotspot shares one)
  joinPerMin: 20,             // tries to join or make a room from one address a minute (codes cannot be guessed)
  makePerMin: 6,
  idleS: 120,                 // a page that sends nothing for this long is let go
  quietS: 10,                 // a page in a room says something ten times a second: silent this long, it is asleep (a call, the
                              // screen off, no signal): out of the others' sight, its place kept; it is back with its next word
  lobbyS: 30,                 // a page that opened a line but entered no room
  conns: 2000,                // lines on one server (200 rooms of 8, and a few at the door)
  look: 100, sweep: 600,      // steps (20 a second) between two looks at silent lines, and at addresses to forget
  roomsPerIp: 12,             // rooms standing that one address made
  snapQueue: 16384,           // bytes a slow phone has not taken yet: over this it skips snapshots until it catches up
  aliveS: 5,                  // a token is not taken while its own page spoke this recently (a stolen token)
  mapE: [0, 20000], mapN: [0, 20000], mapH: [-200, 3000],     // the world's bounds (m)
};

// ---------------------------------------------------------------- who plays: a Sainik of a kingdom (not a story hero)
// The banner colours are game/world/kingdoms.json's (period dyes, RGB 0-1): the Sainik's upper cloth and sash.
export const KINGDOMS = [
  { id: 'kuru', en: 'Kuru', hi: 'कुरु', a: [0.62, 0.08, 0.12], b: [0.85, 0.65, 0.13] },
  { id: 'panchala', en: 'Panchala', hi: 'पांचाल', a: [0.93, 0.55, 0.13], b: [0.2, 0.45, 0.2] },
  { id: 'matsya', en: 'Matsya', hi: 'मत्स्य', a: [0.36, 0.58, 0.22], b: [0.93, 0.88, 0.74] },
  { id: 'vrishni', en: 'Yadava', hi: 'यादव', a: [0.92, 0.78, 0.15], b: [0.13, 0.16, 0.42] },
  { id: 'magadha', en: 'Magadha', hi: 'मगध', a: [0.13, 0.16, 0.42], b: [0.08, 0.08, 0.09] },
  { id: 'gandhara', en: 'Gandhara', hi: 'गांधार', a: [0.42, 0.28, 0.16], b: [0.75, 0.52, 0.2] },
  { id: 'madra', en: 'Madra', hi: 'मद्र', a: [0.94, 0.92, 0.86], b: [0.72, 0.73, 0.75] },
  { id: 'kashi', en: 'Kashi', hi: 'काशी', a: [0.45, 0.1, 0.12], b: [0.93, 0.88, 0.74] },
];
export const KINGDOM_IDS = KINGDOMS.map((k) => k.id);

// ---------------------------------------------------------------- arms (the game's own, preview/src/game/player/weapons.js)
// dmg [light, heavy], reach m, speed s (a light strike takes speed x 1.35 s; the next can come at 70 % of it)
export const WEAPONS = {
  fists: { dmg: [4, 10], reach: 0.95, speed: 0.45 },
  sword: { dmg: [20, 34], reach: 1.25, speed: 0.55 },
  mace: { dmg: [30, 55], reach: 1.4, speed: 0.9 },
  spear: { dmg: [26, 38], reach: 2.4, speed: 0.7 },
  kick: { dmg: [6, 6], reach: 1.1, speed: 0.4 },
};
export const HIT = {
  slack: 0.45 + 0.75,         // the game's own reach margin (0.45) + what lag may add between two updates
  face: Math.cos((75 * Math.PI) / 180),        // the striker must face the one he strikes (within 75 degrees)
  gapK: 0.7 * 1.35 * 0.85,    // the least time between two strikes: 70 % of a light strike, less 15 % for jitter
  blockCut: 0.2,              // a blow on a guard that faces it: a fifth
  hp: 100,                    // prana in a bout
};

// ---------------------------------------------------------------- moving (the game's speeds, preview/src/game/player)
// foot: sprint 6.6 m/s and the dodge-roll's dash 6.8; horse: gallop 12.2; chariot: 11.1.  The server lets a page move
// as far as a budget that fills at 125 % of that speed (+0.5 m/s) and holds 1.5 s of it, so a late, bunched update is
// fine and a speed hack is not.
export const SPEED = { foot: 7.0, horse: 12.2, chariot: 11.1 };
// up: climbing, stairs and jumps (m/s, and the most held); down is a fall, never held back
export const MOVE = { startH: 25, k: 1.25, plus: 0.5, holdS: 1.5, holdFarS: 3, travelGapS: 10, up: 6, upHold: 9, down: 60 };
export const yawOf = (y) => (Number.isFinite(y) ? Math.atan2(Math.sin(y), Math.cos(y)) : 0);         // any angle as -pi..pi
export const MOUNTS = ['foot', 'horse', 'chariot'];

// ---------------------------------------------------------------- the day: fights only from sunrise to sunset
// (Bhishma Parva 1: the rules agreed before Kurukshetra; Adi Parva: the tournament ends when the sun sets.)
// One game day: the 12 hours of daylight in 24 minutes, the night in 6.
export const DAY = { rise: 6, set: 18, dayHoursPerMin: 0.5, nightHoursPerMin: 2, start: 8 };
export const isDay = (h) => h >= DAY.rise && h < DAY.set;

// ---------------------------------------------------------------- bouts, contests, contracts
export const DUELS = {
  sword: { arms: ['sword'], en: 'Sword', hi: 'खड्ग' },
  mace: { arms: ['mace'], en: 'Mace', hi: 'गदा', noLow: true },            // no blow below the navel (Shalya Parva)
  spear: { arms: ['spear'], en: 'Spear', hi: 'भाला' },
  wrestle: { arms: ['fists'], en: 'Wrestling', hi: 'मल्लयुद्ध', bare: true },  // bahu-yuddha: bare hands (Sabha Parva)
};
// A bout is fought on foot, weapon in hand.  One who mounts or puts his weapon away lays down his arms: unfitS of it in
// all (it fades slowly) and he has yielded, so no one can hide behind the rule against striking the unarmed
// (counted only with the foe within unfitM metres).  A bout not settled in maxS goes to the one with more prana left.  A blow
// already on its way when he puts it away (sheathS) is refused but not held against the striker.
// Best of three: the fallen rises after restS and the next round begins; who falls twice has lost.
export const ROUNDS = { win: 2, restS: 6, lateS: 1 };
// wrestling is held in a ring of earth (akhara): out of it for a while, and the round is lost; a hard blow drives the other back
export const RING = { r: 5, outS: 1.2, startS: 12, push: [0.35, 1.5], dmgK: 2.2 };
export const DUEL = { askS: 20, near: 30, leaveM: 60, leaveH: 3.5, leaveS: 10, warnS: 3, unfitS: 8, unfitM: 8, maxS: 240, sheathS: 0.6, foulsToLose: 1, adharmaToLose: 3, jaya: 1, ahead: 30 };
// the same contest pays the same player again only after this long (s): no nishka made by one friend yielding to another
export const PAYGAP = { bout: 120, archery: 120, race: 60, riddle: 120 };
// in a race the speed is held to the mount's own (k 1.02): a page that keeps going faster is refused, each refusal
// costs a second and the sixth puts him out (the stewards saw it)
export const RACE = { laps: 1, postR: 20, lineHalf: 22, lobbyR: 40, countS: 5, maxS: 300, lobbyS: 20, k: 1.02, plus: 0.3, penS: 1, outAfter: 6 };
export const ARCHERY = { arrows: 9, still: 3, gapS: 1.2, maxV: 43, lineM: 25, maxS: 180, lobbyS: 20, birdH: 4.5, rings: [[0.12, 10], [0.3, 7], [0.6, 4], [1.0, 1]] };
// The work: waves of [who, how many for one player, how many more for each further player]; restS a breath between two;
// hp of the carts or the store; about four to six minutes each.
export const CONTRACTS = {
  raid: { en: 'Bandit raid', hi: 'दस्यु-आक्रमण', pay: 8, restS: 14, maxS: 900, waves: [[['man', 3, 2]], [['man', 3, 2.5]], [['chief', 1, 0], ['man', 1, 2.3]], [['man', 4, 3.2]], [['chief', 1, 0.25], ['man', 3, 2.5]]] },
  escort: { en: 'Escort the carts', hi: 'काफ़िले की रक्षा', pay: 9, restS: 0, maxS: 900, hp: 160, waves: [[['man', 3, 2.2]], [['man', 2, 1.8], ['torch', 1, 0.8]], [['chief', 1, 0.25], ['man', 2, 2], ['torch', 1, 0.7]]] },
  defend: { en: 'Guard the village', hi: 'गाँव की रक्षा', pay: 9, restS: 14, lateS: 90, maxS: 900, hp: 240, waves: [[['man', 3, 2]], [['man', 2, 2], ['torch', 1, 0.4]], [['man', 2, 2], ['torch', 2, 0.35]], [['man', 3, 2.1], ['torch', 2, 0.4]], [['chief', 1, 0.25], ['man', 2, 2.1], ['torch', 1, 0.5]]] },
};
// the pay is for those who came: near the work (m) for this long (s), or half of it when it was shorter
export const CAME = { m: 60, s: 20 };
// The bandits (dasyus).  windS: how long a blow is drawn back before it lands (time to dodge, turn it or step away);
// gapS between two blows; yieldAt: the prana at which he throws down his weapon; a chief guards himself between blows.
export const BANDITS = {
  man: { hp: 75, yieldAt: 25, walk: 2.6, run: 4.2, reach: 1.7, windS: 0.65, gapS: 1.8, dmg: 9 },
  torch: { hp: 44, yieldAt: 16, walk: 2.6, run: 4.4, reach: 1.7, windS: 0.6, gapS: 1.8, dmg: 7, burns: true, burn: 6 },
  chief: { hp: 260, yieldAt: 55, walk: 2.4, run: 4.0, reach: 2.1, windS: 0.9, gapS: 1.7, dmg: 18, guard: true },
};
for (const b of Object.values(BANDITS)) b.burn ??= 6;
// atOnce: so many press one player, the rest go round him ringM off; most: on their feet at once (the rest of a wave comes as they fall);
// tougher, harder: so much more prana and force for each further player (alone: their force against one man); the unbound slip away, at the end after endS; captureBonus: for each bound, shared by the team
export const BANDIT = { sight: 45, bindM: 2.4, captureBonus: 1, captureMost: 6, atOnce: 2, ringM: 4, most: 12, tougher: 0.1, harder: 0.09, alone: 0.85, slipS: 25, endS: 15, lieS: 12, restHp: 40 };
export const DOWN = { reviveM: 2.5, reviveS: 2, alone: 20, crawlM: 0.6 };      // a fallen ally is raised by a friend (or rises alone)
// The hands (doc 19 "The middle of the work"): something goes wrong that no sword mends, and one who mends it cannot fight, so the
// others cover him.  one / two: seconds for one man, and for two or more together; m: how near.  A blow he does not turn aside
// breaks it off, and spills the water he carries.
//   wheel: a wheel is off the cart, it stands till the wheel is lifted on;   free: a herdsman the bandits hold, tied;
//   well: a pot of water drawn;   fire: the water poured on the fire (burn: what each fire takes from the store in a second)
export const HANDS = { wheel: { one: 15, two: 5, m: 3.4 }, free: { one: 7, two: 3.5, m: 2.6 }, well: { one: 1.4, m: 3.2 }, fire: { one: 0.9, m: 3 } };
export const FIRE = { most: 3, throwM: 9, chance: 0.25, burn: 0.8, edge: 2.9, mend: 5 };
export const CAPTIVE = { wave: 2, manyAt: 4, m: 15, tillS: 80, guards: 2, seeM: 10 };        // manyAt players: a second one
export const JAM = { wave: 1, at: 0.5, ambushS: 5 };          // the wheel breaks between the first ambush and the second; they come from behind
// The chief's call: in the last wave he calls the best of them out by name, one against one in a ring drawn in the dust.  All stand
// still till he has answered (askS; tries: so many are asked).  Beaten in fair fight, his men throw down their arms, for he gave
// his word; if the called one falls or runs out of the ring (outS) the fight goes on for all.  To begin he has at least `least` prana.
export const CALL = { near: 14, lateS: 14, askS: 12, tries: 2, r: 6, outS: 3, startS: 12, clear: 7, least: 70, backM: 6, hp: 320, twice: 0.45 };
// The honours of the work, one nishka each: the word (the chief beaten one against one), mercy (most of those who knelt were
// bound, no blow at a kneeling man), and the herdsmen freed / the carts or the grain nearly whole.  againS: once more at once
export const HONOURS = { raid: ['word', 'mercy', 'freed'], escort: ['word', 'mercy', 'whole'], defend: ['word', 'mercy', 'whole'] };
export const AGAIN = { s: 60, m: 90 };
// a dropped line (doc 21 Q6): his place, purse, wins and team are kept this long; he comes back with his secret token
export const HOLD = { s: 120 };
// a guard raised in the last parryS before a blow turns it aside, and the striker staggers (stagS); a roll begun in the last
// rollS lets it pass.  Neither can be held or repeated without end (freshS down first, breath for each; rollGapS).
// the guard (doc 21 Q2): holding it costs breath (30 a second, back at 20); out of breath the guard breaks until 40;
// a blow lowers the guard for 0.6 s (no striking from behind a raised guard)
export const GUARD = { drain: 30, refill: 20, back: 40, lowerS: 0.6, parryS: 0.35, freshS: 0.5, parryCost: 12, stagS: 1.0, rollS: 0.5, rollGapS: 0.9, rollCost: 25 };
// asking again (doc 21 Q4): 30 s between two challenges to the same player; "do not disturb" refuses them all
export const ASK = { againS: 30 };
// walls (doc 21 Q8): each page says which players within this many metres it sees through a wall
export const WALL = { near: 4 };

// the riddles of the assembly: seven questions, askS to answer, showS to read the answer; right 10, and up to 5 for speed
export const RIDDLE = { n: 7, askS: 14, showS: 5, lobbyS: 20, right: 10, quick: 5 };
// all in the Sabha at night: they rest, and the night goes by restK times as fast
export const REST = { k: 5 };

// quick words (no free text: nothing to moderate) and the gestures they go with
export const WORDS = {
  namaste: { en: 'Namaste', hi: 'नमस्ते' },
  well_fought: { en: 'Well fought', hi: 'ख़ूब लड़े' },
  follow: { en: 'Follow me', hi: 'मेरे पीछे आओ' },
  wait: { en: 'Wait', hi: 'रुको' },
  ready: { en: 'Ready', hi: 'तैयार' },
  help: { en: 'Help me', hi: 'मदद करो' },
};

// ---------------------------------------------------------------- room codes and ids
export const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';      // no 0/O, 1/I/L: read aloud and typed on a phone
export const CODE_LEN = 5;
export const cleanCode = (s) => (typeof s === 'string' ? s.slice(0, 64) : '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
export const validCode = (s) => typeof s === 'string' && s.length === CODE_LEN && [...s].every((c) => CODE_ABC.includes(c));

// ---------------------------------------------------------------- names: short, clean, not a story hero's
// The story's named people stay unique: a player may not take their names (doc 19).  The filter is simple and errs
// on the side of letting a name through; the owner decides on more (docs/design/19-multiplayer.md, moderation).
export const STORY_NAMES = ['arjuna', 'arjun', 'bhima', 'bheem', 'bhim', 'yudhishthira', 'yudhishthir', 'nakula', 'nakul', 'sahadeva', 'sahdev',
  'draupadi', 'krishna', 'krishn', 'karna', 'karn', 'duryodhana', 'duryodhan', 'dushasana', 'dushasan', 'bhishma', 'bhishm', 'drona', 'dronacharya',
  'kunti', 'gandhari', 'dhritarashtra', 'vidura', 'vidur', 'shakuni', 'kripa', 'ashwatthama', 'abhimanyu', 'ghatotkacha', 'ekalavya', 'ekalavy',
  'balarama', 'balram', 'jarasandha', 'shishupala', 'jayadratha', 'shalya', 'vyasa', 'sanjaya', 'uttara', 'virata', 'drupada', 'dhrishtadyumna',
  'shikhandi', 'subhadra', 'satyaki', 'kritavarma', 'hidimba', 'chitrangada', 'ulupi', 'parikshit', 'pandu', 'madri',
  'अर्जुन', 'भीम', 'युधिष्ठिर', 'नकुल', 'सहदेव', 'द्रौपदी', 'कृष्ण', 'कर्ण', 'दुर्योधन', 'दुःशासन', 'भीष्म', 'द्रोण', 'कुंती', 'गांधारी', 'विदुर', 'शकुनि', 'अभिमन्यु'];
const RESERVED = ['admin', 'server', 'moderator', 'mod', 'sabha', 'system', 'host', 'owner', 'rathayuga'];
// words refused anywhere in a name (after leet letters and repeats are folded), and words refused as a whole word
const BAD = ['fuck', 'fuk', 'bullshit', 'shithead', 'bitch', 'dick', 'cock', 'pussy', 'whore', 'slut', 'bastard', 'nigger', 'nigga', 'faggot', 'rapist',
  'retard', 'asshole', 'porn', 'nazi', 'hitler', 'penis', 'vagina', 'boob', 'wank', 'twat', 'motherf',
  'chutiya', 'chutia', 'chootiya', 'madarchod', 'maderchod', 'behenchod', 'bhenchod', 'bahenchod', 'bhosdi', 'bhosri', 'gandu', 'randi', 'lauda', 'lavda',
  'lund', 'harami', 'kamina', 'chod', 'bsdk', 'mc bc',
  'चूतिया', 'चुतिया', 'मादरचोद', 'बहनचोद', 'भेनचोद', 'भोसड़ी', 'भोसडी', 'गांडू', 'गाण्डू', 'रंडी', 'लौड़ा', 'लौडा', 'लंड', 'हरामी', 'कमीना', 'चोद'];
const BAD_WORDS = ['shit', 'rape', 'cunt', 'cunts', 'ass', 'sex', 'cum', 'fag', 'tit', 'tits', 'nig', 'mc', 'bc', 'kys'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i' };
export function foldName(s) {
  return String(s).toLowerCase().replace(/[0-9@$!|]/g, (c) => LEET[c] || c).replace(/(.)\1+/g, '$1');
}
// -> { ok, name } or { ok: false, why: 'short' | 'long' | 'chars' | 'rude' | 'story' | 'reserved' }
export function cleanName(raw) {
  if (typeof raw !== 'string' || raw.length > 200) return { ok: false, why: raw ? 'long' : 'short' };
  let s = raw.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  if ([...s].length < 2) return { ok: false, why: 'short' };
  if ([...s].length > 16) return { ok: false, why: 'long' };
  if (!/^[A-Za-z0-9\u0900-\u097F .'-]+$/.test(s) || !/[A-Za-z\u0904-\u0939\u0958-\u0961\u0972-\u097F]/.test(s)) return { ok: false, why: 'chars' };
  // Hindi signs only on a letter and at most three together (no towers of marks over the others' names)
  if (/(^|[^\u0904-\u0939\u0958-\u0961\u0972-\u097F\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962\u0963])[\u0900-\u0903\u093A-\u093C\u093E-\u094F\u0951-\u0957\u0962\u0963]|[\u0900-\u0903\u093A-\u093C\u093E-\u094F\u0951-\u0957\u0962\u0963]{4,}/.test(s)) return { ok: false, why: 'chars' };
  if ((s.match(/[0-9\u0966-\u096F]/g) || []).length > 3) return { ok: false, why: 'chars' };
  const f = foldName(s), flat = f.replace(/[^a-z\u0900-\u097F]/g, ''), bare = foldName(s.replace(/[0-9\u0966-\u096F]/g, '')).replace(/[^a-z\u0900-\u097F]/g, '');
  if (BAD.some((w) => flat.includes(foldName(w).replace(/[^a-z\u0900-\u097F]/g, '')))) return { ok: false, why: 'rude' };
  const words = f.split(/[^a-z\u0900-\u097F]+/).filter(Boolean);
  const badW = BAD_WORDS.map(foldName);
  if (words.some((w) => badW.includes(w))) return { ok: false, why: 'rude' };
  const story = STORY_NAMES.map(foldName);
  if (words.some((w) => story.includes(w)) || story.includes(flat) || story.includes(bare)) return { ok: false, why: 'story' };
  if (RESERVED.includes(flat) || RESERVED.includes(bare)) return { ok: false, why: 'reserved' };
  return { ok: true, name: s };
}

// ---------------------------------------------------------------- small maths (both sides)
export const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// the yaw's forward in world metres: scene forward (sin yaw, 0, cos yaw); the scene's z is -north
export const fwdOf = (yaw) => [Math.sin(yaw), -Math.cos(yaw)];
export const finite = (...xs) => xs.every((x) => typeof x === 'number' && Number.isFinite(x));
export function inMap(p) {
  return Array.isArray(p) && p.length === 3 && finite(p[0], p[1], p[2]) && p[0] >= LIMITS.mapE[0] && p[0] <= LIMITS.mapE[1] && p[1] >= LIMITS.mapN[0] && p[1] <= LIMITS.mapN[1] && p[2] >= LIMITS.mapH[0] && p[2] <= LIMITS.mapH[1];
}
// did the segment a->b cross the line through c along dir (unit [x, y]) within half metres of c?  -> fraction or -1
export function crossed(a, b, c, dir, half) {
  const nx = -dir[1], ny = dir[0];                       // the line's normal
  const da = (a[0] - c[0]) * nx + (a[1] - c[1]) * ny, db = (b[0] - c[0]) * nx + (b[1] - c[1]) * ny;
  if ((da > 0) === (db > 0) || da === db) return -1;
  const t = da / (da - db);
  const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
  const along = (x - c[0]) * dir[0] + (y - c[1]) * dir[1];
  return Math.abs(along) <= half ? t : -1;
}
// an arrow's flight (gravity, no drag) from o with velocity v: its least distance to the point q (m), or Infinity
export function arrowMiss(o, v, at, g = 9.8) {          // at: the point, or where it is t seconds after the shot
  let best = Infinity, q = at; const moves = typeof at === 'function';
  for (let t = 0; t <= 4; t += 0.004) {
    if (moves) q = at(t);
    const x = o[0] + v[0] * t, y = o[1] + v[1] * t, z = o[2] + v[2] * t - 0.5 * g * t * t;
    const d = Math.hypot(x - q[0], y - q[1], z - q[2]);
    if (d < best) best = d; else if (d > best + 2) break;
    if (z < q[2] - 30) break;
  }
  return best;
}
// The wooden bird on its pole: still for an archer's first arrows, then it swings, then it swings wide and quick (each
// archer has his own; both sides ask this, so what he sees is what is scored).  -> [E, N, height above the archer's ground]
export function birdAt(bird, shots, t) {
  const g = Math.floor(shots / ARCHERY.still); if (g <= 0) return [bird[0], bird[1], ARCHERY.birdH];
  const a = g === 1 ? 1.1 : 2.0, w = (Math.PI * 2 * ((t / 1000) % 3600)) / (g === 1 ? 6 : 4);
  return [bird[0] + Math.sin(w) * a, bird[1], ARCHERY.birdH + (g === 1 ? 0 : Math.sin(w * 2) * 0.35)];
}
export function ringScore(miss) { for (const [r, s] of ARCHERY.rings) if (miss <= r) return s; return 0; }
