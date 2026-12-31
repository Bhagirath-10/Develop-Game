// What a mission's medals count (missions[].medals and outcomes test flags and counters): a jolt of the chariot, a blow
// at somebody who is no foe, a spilled jar, a noise the horses hear ...  Each param below, given by an objective in a
// mission file, names the counter (or, with "flag" in the param's name, the flag) that is told when that thing really
// happens while the objective runs.  It is told with ObjectiveIncident, so the counters are the mission's own: a retry
// from a checkpoint puts them back with the rest (mission.js takeCheckpoint).  The player is told at once in a word.
//
// This module knows no three.js and no page: it is given the bus, the runner, sense() (what the hero does just now) and
// say(text).  A count that a fail rule limits (counter_at_least in the stage's fail or in global_fail) is told in time, whoever
// counts it: at the last but one the player reads "One more and it is over!".  gameSenses(g) at the end reads them from the running game.  tests/test_medals_true.py reads the table:
// every flag and counter a medal tests must be named by a param of it, by one mission.js reads, or by an action.

// One line for each param (the check reads them line by line).  on: the family (FAMILIES below), or several;
// by: another family for some types of objective; only: the types the param counts in; say: the word for the player (WORDS), when not the family's own;
// the other keys are the family's settings.  A param may be an object: { "counter": "x", "meters": 5 } sets them too.
export const TALLIES = {
  // the chariot, the cart or what it carries takes a knock; led by hand or on horseback: hurried
  jolt_counter: { on: 'jolt' },
  count_jolts_in: { on: 'jolt' },
  bump_counter: { on: 'jolt' },
  cargo_counter: { on: 'jolt', say: 'cargo' },
  fragile_counter: { on: 'jolt', say: 'cargo' },
  damage_counter: { on: ['jolt', 'blows'] },
  damage_flag: { on: 'jolt' },
  ditch_flag: { on: 'jolt' },
  wheel_damage_counter: { on: 'jolt' },
  count_breaks_in: { on: 'jolt', only: ['drive_chariot', 'deliver', 'escort'], say: 'cargo' },
  count_bolts_in: { on: 'jolt', say: 'shied' },
  loose_counter: { on: 'jolt', say: 'shied' },
  tangle_counter: { on: 'jolt', gallop: true, say: 'tangle' },
  lost_counter: { on: 'jolt', by: { defend: 'away' }, only: ['escort', 'drive_chariot', 'defend'], say: 'strayed' },
  count_losses_in: { on: 'jolt', only: ['escort', 'drive_chariot'], say: 'strayed' },
  // stones thrown at his car (day_of_arms.js)
  touched_counter: { on: 'touched', only: ['drive_chariot'] },
  loss_counter: { on: 'jolt', only: ['collect', 'escort'], say: 'strayed' },
  stray_counter: { on: 'jolt', only: ['escort'], say: 'behind' },
  // on foot with a jar, or an old queen on his arm: he runs or jumps
  spill_counter: { on: 'careful', say: 'spill' },
  spill_flag: { on: 'careful', say: 'spill' },
  stumble_counter: { on: 'careful', say: 'stumble' },
  count_spills_in: { on: 'careful', say: 'spill' },
  misstep_counter: { on: 'careful', say: 'stumble' },
  // somebody who is no foe is struck, shoved to the ground or run into
  hurt_counter: { on: 'hurt' },
  count_hurt_in: { on: 'hurt' },
  struck_counter: { on: 'hurt' },
  strike_flag: { on: 'hurt' },
  hurt_flag: { on: 'hurt' },
  hurt_herder_flag: { on: 'hurt' },
  brush_flag: { on: ['hurt', 'trample'] },
  push_counter: { on: 'hurt', shove: true },
  trample_counter: { on: 'trample' },
  // the rules of war: no blow at one who does not fight, who flees, who is down, or from behind
  rule_counter: { on: 'rules', say: 'rule' },
  struck_fleeing_flag: { on: 'fleeing', say: 'rule' },
  fleeing_killed_flag: { on: 'fleeing', killed: true, say: 'rule' },
  spared_counter: { on: 'spared' },
  // the hero wounds one he should only drive off
  count_wounds_in: { on: 'wounds' },
  count_beast_wounds_in: { on: 'wounds' },
  // blows that land on the hero (nobody else can be hit)
  hit_counter: { on: 'blows' },
  hit_flag: { on: 'blows' },
  // noise near the place: running, a gallop, a shout, a blow
  noise_counter: { on: 'noise' },
  count_noise_in: { on: 'noise' },
  spook_counter: { on: 'noise', say: 'spook' },
  spook_flag: { on: 'noise', say: 'spook' },
  count_slips_in: { on: ['noise', 'left'], left_m: 10, say: 'spook' },
  // things picked up at a run, not looked at (a lame horse among the sound ones)
  wrong_pick_flag: { on: 'hasty', only: ['collect'], say: 'lame' },
  // the objective took longer than late_after_s from its turn on
  late_flag: { on: 'late', say: 'late' },
  // a wrong press in a minigame, a wrong word
  spoiled_counter: { on: 'miss', only: ['minigame'] },
  slip_counter: { on: 'miss', only: ['minigame'] },
  pinned_counter: { on: 'miss', only: ['minigame'] },
  deep_counter: { on: 'miss', by: { escort: 'line' }, only: ['minigame', 'escort'] },
  count_wrong_turns_in: { on: 'miss', only: ['minigame'] },
  count_misses_in: { on: 'miss', only: ['minigame'] },
  mistakes_counter: { on: 'miss', only: ['minigame'] },
  bolted_flag: { on: 'miss', only: ['minigame'], say: 'spook' },
  // the team: the whip (a gallop asked for), horses driven on when they are out of breath
  whip_counter: { on: 'whip' },
  strain_counter: { on: 'strain', say: 'tired' },
  spent_flag: { on: 'strain', say: 'tired' },
  // off the straight way between where he started and the place (stakes of a ford, a landing): line_m, else 20 m
  off_line_counter: { on: 'line', say: 'line' },
  count_off_line_in: { on: 'line', say: 'line' },
  count_drift_in: { on: 'line', say: 'line' },
  drift_counter: { on: 'line', say: 'line' },
  // by the way the file names (shortcut: a place), within 120 m of it
  shortcut_flag: { on: 'via', say: 'via' },
  // he goes away from what he holds: farther than left_m (else 25 m) from the place, the target or where he stood
  left_flag: { on: 'left', say: 'left' },
  left_counter: { on: 'left', say: 'left' },
  // away from what he guards, one is taken every four seconds
  cut_counter: { on: 'away' },
  // his place in a procession: he stops, or gallops ahead
  slot_counter: { on: ['halt', 'whip'], say: 'slot' },
  // he stands still on the way; the crowd holds him up
  stop_counter: { on: 'halt' },
  block_counter: { on: ['jam', 'halt'], say: 'jam' },
  // a race: the turning post touched, the rival's chariot rammed
  post_touch_counter: { on: 'post', only: ['race'], say: 'post' },
  ram_flag: { on: 'ram', only: ['race'], say: 'ram' },
  // arrows: the first one hits; one at full draw hits; men brought down with the bow
  clean_kill_flag: { on: 'first_arrow' },
  eye_flag: { on: 'full_draw' },
  bow_down_counter: { on: 'bow_down' },
  // he answers a taunt; he draws a blade; he comes too near (meters, else 4)
  taunt_counter: { on: 'taunt', say: 'taunt' },
  weapon_drawn_flag: { on: 'blade', say: 'blade' },
  near_counter: { on: 'near', say: 'near' },
  // the men he hired: anyone but those in "best" ({ "flag": "x", "best": ["npc_a", "npc_b"], "roles": ["miner"] })
  hired_flag: { on: 'crew', only: ['choose'] },
  // the big moments (set_pieces.js): the roof on his rope came down to their heads; the beast in the river had his arm
  low_flag: { on: 'piece', what: 'low', only: ['defend'] },
  bite_flag: { on: 'piece', what: 'bite', only: ['escort'] },
};

const JOLT_MS = 2.5;               // a knock slower than this breaks nothing (a team that sets off, a gate post brushed)
const RUN = new Set(['run', 'sprint', 'fast']), SPRINT = new Set(['sprint', 'fast']);
const THINGS = new Set(['wall', 'tree', 'solid', 'prop', 'fence', 'water']);     // what blocks a chariot and is nobody
// hurried: on foot he sprints (strict: runs), on horseback or on the car he gallops (strict: also the canter)
const hurried = (s, strict) => (s.driving || s.riding ? s.gait >= (strict ? 3 : 4) : (strict ? RUN : SPRINT).has(s.mode) || (s.mode === 'swim' && s.speed > 1.5));

// t: one param of one running objective: t.st (its state), t.rule, t.o (the objective), t.time (seconds of play),
// t.tell(key, gap) counts once; the same key again only gap seconds later
const FAMILIES = {
  touched: { say: 'touched', StoneHit(t, e) { if (e.objectiveId === t.o.def.id) t.tell('stone', 0.3); } },
  jolt: {
    say: 'jolt',
    MountBump(t, e) { if (e.speed >= JOLT_MS) t.tell('bump', 2); },
    tick(t, s, dt) {
      // on his own car only a knock counts (gallop: also a long gallop); led by hand or from the saddle: haste
      const st = t.st, car = /^(drive_chariot|race)$/.test(t.o.def.type) || s.driving;
      st.haste = (car ? t.rule.gallop && s.driving && s.gait >= 4 : hurried(s, false)) ? (st.haste || 0) + dt : Math.min(0, st.haste || 0);
      if (st.haste > 1.2) { st.haste = -4; t.tell('haste', 4); }
    },
  },
  careful: {
    say: 'spill',
    tick(t, s, dt) {
      const st = t.st; const air = s.mode === 'air';
      if (air && !st.air && !s.riding && !s.driving) t.tell('jump', 1.5);
      st.air = air; st.haste = hurried(s, true) ? (st.haste || 0) + dt : Math.min(0, st.haste || 0);
      if (st.haste > 0.8) { st.haste = -3; t.tell('haste', 3); }
    },
  },
  hurt: {
    say: 'hurt',
    Crime(t, e) { if (/^(strike|down|kill)_/.test(e.kind || '')) t.tell('v:' + who(e.victimId), 0.6); },
    NpcHurt(t, e, s) { const n = e.byPlayer && s.npc(e.entityId); if (n && !n.foe && !n.down) t.tell('v:' + e.entityId, 0.6); },
    HeroGesture(t, e, s) { if (!t.rule.shove || e.kind !== 'shove') return; const n = s.npc(who(e.victimId)); if (!n || !n.foe) t.tell('v:' + who(e.victimId), 0.6); },
    MountBump(t, e) { if (e.speed >= JOLT_MS && !THINGS.has(e.what)) t.tell('run', 2); },
  },
  trample: {
    say: 'hurt',
    MountBump(t, e) { if (e.speed >= 1.5 && !THINGS.has(e.what)) t.tell('run', 2); },
  },
  rules: {
    Crime(t, e) { if (/^(strike|down|kill)_/.test(e.kind || '')) t.tell('v:' + who(e.victimId), 0.6); },
    NpcHurt(t, e, s) {
      const n = e.byPlayer && s.npc(e.entityId); if (!n) return;
      if ((!n.foe && !n.down) || t.own.fallen(e.entityId, n) || n.fleeing || n.behind) t.tell('v:' + e.entityId, 0.6);
    },
  },
  fleeing: {
    NpcHurt(t, e, s) { if (t.rule.killed) return; const n = e.byPlayer && s.npc(e.entityId); if (n && (n.fleeing || t.own.fallen(e.entityId, n))) t.tell('v:' + e.entityId, 0.6); },
    NpcDown(t, e) { if (t.rule.killed && e.killed) t.tell('v:' + e.entityId, 0); },
  },
  spared: { NpcDown(t, e) { if (!e.killed && t.mine(e)) t.tell('v:' + e.entityId + t.time, 0); } },
  blows: {
    say: 'blow',
    tick(t, s) { const st = t.st; if (st.hp !== undefined && s.hp < st.hp - 0.5) t.tell('blow', 0.3); st.hp = s.hp; },
  },
  noise: {
    say: 'noise',
    tick(t, s, dt) {
      const st = t.st; const loud = s.noise >= 12 && t.near(t.rule.within || 45);
      st.meter = Math.max(0, (st.meter || 0) + (loud ? dt / (s.noise >= 20 ? 1.2 : 2) : -dt * 0.4));
      if (st.meter > 0.5 && !st.warned) { st.warned = true; t.say('quiet'); }
      if (st.meter < 0.1) st.warned = false;
      if (st.meter >= 1) { st.meter = 0; t.tell('noise', 3); }
    },
    Commotion(t) { if (t.near(t.rule.within || 45)) t.tell('noise', 3); },
    Crime(t, e) { if (/^(strike|down|kill)_/.test(e.kind || '') && t.near(t.rule.within || 45)) t.tell('noise', 3); },
    MountBump(t, e) { if (e.speed >= JOLT_MS) t.tell('noise', 3); },
  },
  // (all goals of a stage begin together: the seconds run from the moment this one has its turn, and not while a scene is told.  "Too late for the
  // medal" came 3 s after the widows' goal, half of its 90 s had gone into the scene before it.  late_whole: the clock is meant for the whole stage)
  late: { tick(t, b, dt) { const s = Number(t.param('late_after_s')), st = t.st; if (!(s > 0) || b.scene || !(st.on ||= t.param('late_whole') || t.o.myTurn())) return; st.s = (st.s || 0) + dt; if (st.s > s) t.tell('late', 1e9); } },
  miss: {
    MinigameMiss(t, e) { if (e.objectiveId === t.o.def.id) t.tell('miss' + t.time, 0); },
    ReciteMistake(t, e) { if (e.objectiveId === t.o.def.id) t.tell('miss' + t.time, 0); },
  },
  whip: { tick(t, s) { const g = (s.driving || s.riding) && s.gait >= 4; if (g && !t.st.on) t.tell('whip', 0.5); t.st.on = g; } },
  strain: {
    // the breath of the ridden horse, or of the team (as a horse's: a gallop takes it, a walk gives it back)
    tick(t, s, dt) {
      const st = t.st; if (st.breath === undefined) st.breath = 100;
      if (s.driving) st.breath = Math.max(0, Math.min(100, st.breath + dt * (s.gait >= 4 ? -5 : s.gait === 3 ? 1.5 : 5)));
      const left = s.riding ? s.stamina : s.driving ? st.breath : 100;
      if (left > 45) st.warned = false; else if (left < 35 && !st.warned) { st.warned = true; t.say('breath'); }
      st.hard = left < 25 && s.gait >= 4 ? (st.hard || 0) + dt : 0;
      if (st.hard > 3) { st.hard = 0; t.tell('strain', 0); }
    },
  },
  line: {
    tick(t, s) {
      const st = t.st, c = t.o.ctx; const p = c.playerPosition(); if (!p) return;
      if (st.p && Math.hypot(p.x - st.p.x, p.y - st.p.y) > 0.03) { st.from = null; st.out = false; }      // the road was cut (systems.js cutRoad)
      st.p = { x: p.x, y: p.y };
      if (!st.from) { st.from = { x: p.x, y: p.y }; const id = t.o.placeId; st.to = id ? c.resolveLocation(id) : null; }
      if (!st.to) return;
      const vx = st.to.x - st.from.x, vy = st.to.y - st.from.y, len = Math.hypot(vx, vy); if (len < 0.01) return;
      const along = ((p.x - st.from.x) * vx + (p.y - st.from.y) * vy) / len; if (along < 0 || along > len) return;
      const off = Math.abs((p.x - st.from.x) * vy - (p.y - st.from.y) * vx) / len * 1000, max = Number(t.param('line_m')) || 20;
      if (off > max * 0.7 && !st.warned) { st.warned = true; t.say('line_near'); }
      if (off < max * 0.5) { st.warned = false; st.out = false; }
      if (off > max && !st.out) { st.out = true; t.tell('line', 1); }
    },
  },
  left: {
    tick(t) {
      const st = t.st, off = t.off(), max = Number(t.param('left_m')) || t.rule.left_m || 25;
      if (off <= max * 0.7) { st.in = true; st.warned = false; }
      if (st.in && off > max * 0.85 && !st.warned) { st.warned = true; t.say('left_near'); }
      if (st.in && off > max) { st.in = false; t.tell('left', 1); }
    },
  },
  away: {
    say: 'away',
    tick(t, s, dt) {
      const st = t.st, max = Number(t.param('left_m')) || 45; const out = t.off() > max;
      if (!out) { st.in = true; st.t = 0; return; } if (!st.in) return;
      if (!st.t) t.say('left_near'); st.t += dt; if (st.t >= 4) { st.t = 0.01; t.tell('away', 0); }
    },
  },
  via: { tick(t) { const id = t.param('shortcut'); const d = typeof id === 'string' ? t.o.ctx.playerDistanceTo(id) : null; if (d !== null && d < 120) t.tell('via', 1e9); } },
  hasty: { ItemPicked(t, e, s) { if (t.mine(e) && (RUN.has(s.mode) || s.gait >= 3)) t.tell('hasty', 1); } },
  wounds: { say: 'wound', NpcHurt(t, e, s) { const n = e.byPlayer && s.npc(e.entityId); if (n && !n.down) t.tell('v:' + e.entityId, 0.6); } },
  halt: {
    say: 'halt',
    tick(t, s, dt) {
      const st = t.st; st.still = s.speed < 0.15 && !s.talking && st.moved ? (st.still || 0) + dt : 0; if (s.speed > 0.5) st.moved = true;
      if (st.still > (t.rule.seconds || 6)) { st.still = 0; st.moved = false; t.tell('halt', 2); }
    },
  },
  jam: { tick(t, s, dt) { const st = t.st; st.held = s.person ? (st.held || 0) + dt : 0; if (st.held > 0.5) { st.held = -2; t.tell('jam', 3); } } },
  post: {
    tick(t, s) {
      const id = t.param('turning_post'); const d = typeof id === 'string' ? t.o.ctx.playerDistanceTo(id) : null; if (d === null) return;
      if (d > 4) t.st.at = false; else if (d < (t.rule.meters || 2.5) && !t.st.at && s.speed > 1) { t.st.at = true; t.tell('post', 1); }
    },
  },
  ram: {
    tick(t, s) {
      if (t.o.elapsed < 4 || s.speed < 1) return;
      for (const id of [].concat(t.param('rivals') || [], t.param('rival') || [])) { const d = t.o.ctx.playerDistanceTo(id); if (d !== null && d < (t.rule.meters || 2.2)) t.tell('ram', 3); }
    },
  },
  first_arrow: { TargetHit(t, e, s) { if (s.shots <= 1) t.tell('hit', 0); } },
  full_draw: { TargetHit(t, e, s) { if (s.draw >= 0.95) t.tell('hit', 0); } },
  bow_down: { NpcDown(t, e, s) { if (s.bow) t.tell('v:' + e.entityId + t.time, 0); } },
  taunt: {
    Commotion(t, e) { if (e.kind === 'taunt' || e.kind === 'shove') t.tell('taunt', 1.5); },
    Crime(t, e) { if (/^(strike|down|kill)_/.test(e.kind || '')) t.tell('taunt', 1.5); },
  },
  blade: { tick(t, s) { if (s.blade) t.tell('blade', 1e9); } },
  near: {
    tick(t) {
      const id = t.param('near_of') || t.o.def.target; const d = id ? t.o.ctx.playerDistanceTo(id) : null; if (d === null) return;
      const m = Number(t.rule.meters) || 4; if (!t.st.far) { t.st.far = d > m * 1.3; return; }      // he may start beside it
      if (d < m * 1.4 && !t.st.warned) { t.st.warned = true; t.say('near_now'); }
      if (d > m * 1.8) { t.st.warned = false; t.st.in = false; }
      if (d < m && !t.st.in) { t.st.in = true; t.tell('near', 1); }
    },
  },
  crew: {
    CrewChosen(t, e) { const r = t.rule; if ((!r.roles || r.roles.includes(e.role)) && Array.isArray(r.best) && !r.best.includes(e.npcId)) t.tell('crew', 0); },
  },
  piece: { SetPiece(t, e) { if (e.what === t.rule.what && e.objectiveId === t.o.def.id) t.tell(e.what, 2); } },
};
const EVENTS = [...new Set(Object.values(FAMILIES).flatMap((f) => Object.keys(f).filter((k) => /^[A-Z]/.test(k))))];
const who = (id) => String(id || '').replace(/^mission:/, '');

// the word for the player: short, on the screen for two seconds
const WORDS = {
  touched: ['A stone hit you! Faster!', 'पत्थर लगा! और तेज़!'],
  jolt: ['A jolt!', 'झटका लगा!'], cargo: ['Something cracked!', 'कुछ चटक गया!'], shied: ['An animal shied! Slower.', 'पशु बिदक गया! धीरे।'], strayed: ['One strayed! Go slower.', 'एक भटक गया! धीरे चलो।'], behind: ['Too fast! They lose you.', 'बहुत तेज़! वे पीछे छूटे।'],
  tangle: ['The ropes tangle! Slower.', 'रस्सियाँ उलझीं! धीरे।'], spill: ['It spilled! Walk.', 'छलक गया! धीरे चलो।'], stumble: ['A stumble! Walk.', 'ठोकर लगी! धीरे चलो।'],
  hurt: ['You hurt someone!', 'किसी को चोट लगी!'], rule: ['Against the rules of war!', 'युद्ध के नियम के विरुद्ध!'], blow: ['You are hit!', 'वार लगा!'],
  noise: ['Too loud!', 'बहुत शोर!'], quiet: ['Quieter!', 'शोर कम!'], spook: ['The noise scared them!', 'शोर से पशु डर गए!'], late: ['Too late for the medal.', 'पदक के लिए देर हो गई।'],
  tired: ['The horses are spent!', 'घोड़े थक गए!'], breath: ['The horses tire. Slow down.', 'घोड़े हाँफ रहे हैं। धीरे।'], line: ['Off the line!', 'रास्ते से हटे!'], line_near: ['Back to the line!', 'रास्ते पर लौटो!'],
  away: ['Too far! One is lost.', 'बहुत दूर! एक खो गया।'], via: ['The short way!', 'छोटा रास्ता!'], lame: ['Too quick: this one is lame!', 'जल्दबाज़ी: यह लंगड़ा है!'],
  slot: ['Keep your place!', 'अपनी जगह रखो!'], wound: ['It is wounded!', 'उसे घाव लगा!'],
  left: ['You left your post!', 'जगह छोड़ दी!'], left_near: ['Stay at your post!', 'अपनी जगह रहो!'],
  halt: ['Do not stop!', 'रुको मत!'], jam: ['The crowd blocks you!', 'भीड़ ने रोका!'], post: ['You touched the post!', 'खंभा छू गया!'], ram: ['The chariots touched!', 'रथ टकराए!'],
  taunt: ['You answered the taunt.', 'ताने का जवाब दे दिया।'], blade: ['A blade is drawn.', 'शस्त्र निकल आया।'], near: ['Too near!', 'बहुत पास!'], near_now: ['Not so near!', 'इतने पास नहीं!'],
  last: ['One more and it is over!', 'एक और, तो सब ख़त्म!'],
};
export const tallyWord = (lang, k) => (WORDS[k] ? WORDS[k][lang === 'hi' ? 1 : 0] : '');

class Tally {
  constructor(own, o, param, rule, family) {
    this.own = own; this.o = o; this.name = param; this.family = family; this.st = {}; this.told = new Map();
    const raw = this.param(param); this.rule = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...rule, ...raw } : rule;
    this.what = raw && typeof raw === 'object' ? raw.flag ?? raw.counter : raw;
  }
  get time() { return this.own.time; }
  param(k) { const p = this.o.def.params; return p ? p[k] : undefined; }
  mine(e) { const c = this.o.ctx, d = this.o.def, g = this.param('group'); return c.matches(d.target, e.entityId, e.npcId, e.tag) || (Array.isArray(g) && g.some((x) => c.matches(x, e.entityId, e.npcId, e.tag))); }
  // near the objective's place or target (with neither: everywhere)
  near(m) {
    const c = this.o.ctx, d = this.o.def; const a = [d.location, d.target].filter(Boolean).map((id) => c.playerDistanceTo(id)).filter((x) => x !== null);
    return !a.length || Math.min(...a) <= m;
  }
  // metres from what the objective holds: its place (one who is led: himself), else where the hero stood
  off() {
    const c = this.o.ctx, d = this.o.def, p = c.playerPosition(); if (!p) return 0;
    if (!this.st.from) this.st.from = { x: p.x, y: p.y };
    const ids = d.type === 'follow' || d.type === 'escort' ? [d.target] : [d.location, d.target];
    for (const id of ids) { const m = id ? c.playerDistanceTo(id) : null; if (m !== null) return m; }
    return Math.hypot(p.x - this.st.from.x, p.y - this.st.from.y) * 1000;
  }
  say(k) { this.own.word(k); }
  tell(key, gap) {
    const was = this.told.get(key); if (was !== undefined && this.time - was < gap) return;
    this.told.set(key, this.time);
    this.own.tell(this);
  }
}

// the flags a mission's medals and endings test and the mission itself sets
export function runFlags(def) {
  const asked = new Set(), set = new Set();
  const walk = (x, on) => { if (x && typeof x === 'object') { on(x); for (const v of Object.values(x)) walk(v, on); } };
  walk([(def.medals || []).map((m) => m.check), (def.outcomes || []).map((o) => o.when)], (x) => { if (x.type === 'flag' && x.flag) asked.add(x.flag); });
  walk([def.stages, def.outcomes], (x) => {
    if (x.do === 'set_flag') set.add(x.flag);
    if (x.params) for (const [k, v] of Object.entries(x.params)) if (/_flag$/.test(k) && !/(^requires|_if|_unless)_flag$/.test(k)) set.add(v && v.flag ? v.flag : v);
  });
  return [...asked].filter((f) => !f.startsWith('npc.') && (set.has(f) || /\.half_seen$/.test(f)));
}

// the counts at which the mission fails now: counter -> count (a fail with other conditions besides is not certain: left out)
function limits(def, stage) {
  const out = new Map();
  const walk = (w) => {
    if (!w) return; if (w.type === 'any') (w.of || []).forEach(walk);
    else if (w.type === 'counter_at_least') out.set(w.counter, Math.min(w.value, out.get(w.counter) ?? Infinity));
  };
  for (const f of [...((stage && stage.fail) || []), ...(def.global_fail || [])]) walk(f.when);
  return out;
}

export class Tallies {
  // bus, runner: the mission's; sense(): what the hero does now (gameSenses); say(text): a short word on the screen
  constructor({ bus, runner, sense, say = () => {}, lang = () => 'en' }) {
    this.bus = bus; this.runner = runner; this.sense = sense; this.show = say; this.lang = lang;
    this.time = 0; this.of = new WeakMap(); this.last = new Map(); this.log = []; this.downAt = new Map(); this.edge = new Map();
    bus.on('MissionStarted', (e) => { this.edge.clear(); this.fresh(e.missionId); });
    bus.on('MissionRetry', () => this.edge.clear());
    bus.on('MissionEnded', (e) => { if (!e.passed && this.old) for (const [f, v] of this.old) this.runner.hub.flags.set(f, v); this.old = null; });
    for (const type of EVENTS) bus.on(type, (e) => this.event(type, e || {}));
  }
  // the tallies of an objective (made when it is first seen: a retry makes new objectives, so their state is new too)
  list(o) {
    let l = this.of.get(o); if (l) return l;
    l = [];
    for (const param of Object.keys(o.def.params || {})) {
      const rule = TALLIES[param]; if (!rule || (rule.only && !rule.only.includes(o.def.type))) continue;
      for (const f of [].concat((rule.by && rule.by[o.def.type]) || rule.on)) l.push(new Tally(this, o, param, rule, f));
    }
    this.of.set(o, l);
    return l;
  }
  running() {
    const r = this.runner; if (!r || r.state !== 'stage' || !r.tracker) return [];
    return r.tracker.active.filter((o) => o.state === 'active' && o.def.params).flatMap((o) => this.list(o));
  }
  update(dt) {
    this.time += dt; this.warn();
    const l = this.running(); if (!l.length) return;
    const s = this.sense();
    for (const t of l) { const f = FAMILIES[t.family]; if (f.tick && t.o.state === 'active') f.tick(t, s, dt); }
  }
  // one more and the mission fails: true once for each time a count comes there (of: only this counter)
  atEdge(of) {
    const r = this.runner, c = r && r.state === 'stage' && r.ctx; if (!c || !c.stage) return false;
    if (this.limitOf !== c.stage) { this.limitOf = c.stage; this.limit = limits(c.def, c.stage); }
    let yes = false;
    for (const [name, n] of this.limit) {
      if (of !== undefined && of !== name) continue;
      const v = c.getCounter(name); if (v > 0 && v === n - 1 && this.edge.get(name) !== v) yes = true;
      this.edge.set(name, v);
    }
    return yes;
  }
  warn() { if (this.atEdge()) this.word('last'); }
  // he lies there: not the arrow that was in the air as he fell
  fallen(id, n) { return !!n && n.down && this.time - (this.downAt.get(who(id)) ?? -9) > 1.5; }
  // a mission played again: what its medals and endings ask about starts blank (the flags of the last time are still
  // in the story's save); a mission given up puts them back.  npc.*: the world's own memory, not a run's
  fresh(id) {
    const c = this.runner.ctx; if (!c || c.def.id !== id) return;
    this.old = new Map(runFlags(c.def).filter((f) => c.getFlag(f)).map((f) => [f, c.getFlag(f)]));
    for (const f of this.old.keys()) c.setFlag(f, false);
  }
  event(type, e) {
    if (type === 'NpcDown') this.downAt.set(who(e.entityId), this.time);
    const l = this.running().filter((t) => FAMILIES[t.family][type]); if (!l.length) return;
    const s = this.sense();
    for (const t of l) if (t.o.state === 'active') FAMILIES[t.family][type](t, e, s);
  }
  // counted once: two objectives of a stage (or two families of a param) that name the same counter tell it once
  tell(t) {
    const w = this.last.get(t.what); if (w && w.time === this.time && (w.t.o !== t.o || w.t.family !== t.family)) return;
    this.last.set(t.what, { time: this.time, t });
    const flag = t.name.includes('flag'), c = t.o.ctx; const had = flag && c.getFlag(t.what) === true;
    this.bus.emit('ObjectiveIncident', { objectiveId: t.o.def.id, param: t.name, amount: 1 });
    this.log.push(`${t.o.def.id}:${t.name}`); if (this.log.length > 60) this.log.shift();
    const last = !flag && this.atEdge(t.what);
    // (left alone, the herd is not driven too fast: "One strayed! Go slower." was said to him while he stood 100 m off)
    if (!had) this.word((t.family === 'away' && FAMILIES.away.say) || t.rule.say || FAMILIES[t.family].say, last && 'last');
  }
  word(...ks) { const w = ks.map((k) => k && tallyWord(this.lang(), k)).filter(Boolean).join(' '); if (w) this.show(w, 2); }
}

// what the hero does just now, read from the running game (game.js); every part may be missing (a test page)
export function gameSenses(g) {
  const h = () => g.c.heroControls || {};
  return () => {
    const c = h(), m = c.mount || {}, mv = c.moves || {}, w = c.weapons || {}, st = g.state;
    const riding = !!m.riding, driving = !!m.driving, gait = riding || driving ? m.gait || 0 : 0;
    const held = st.blocked && !riding && !driving && !THINGS.has(st.blocked) && st.blocked !== true;
    const def = w.drawn ? w.def : null;
    return {
      riding, driving, gait, speed: st.speed || 0, mode: riding || driving ? 'ride' : mv.mode || 'stand',
      stamina: m.horse && m.horse.stamina !== undefined ? m.horse.stamina : 100,
      noise: riding || driving ? [0, 4, 8, 12, 20][gait] || 0 : mv.noise || 0,
      hp: g.sys.heroHp, person: held ? st.blocked : null, talking: !!(g.runner.dialogue && g.runner.dialogue.current), scene: !!g.cine,
      blade: !!(def && def.lethal), bow: !!(def && def.kind === 'bow') || !!g.arch,
      shots: g.arch ? (g.arch.total || 0) - (g.arch.left || 0) : 0, draw: g.lastShot ? g.lastShot.draw : 0,
      // a person of the mission: a foe, down, running away; behind: brought down from behind (acts.js: one blow of 9999)
      npc: (id) => { const x = g.npcs.get(who(id)) || g.props.get(who(id)); if (!x) return null; return { foe: g.sys.isFoe(x), down: !!(x.down || x.dead), fleeing: x.task === 'flee' || !!x.fled, behind: x.hp < -5000 }; },
    };
  };
}
