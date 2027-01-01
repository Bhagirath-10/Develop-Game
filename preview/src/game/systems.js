// Generic world systems of the preview for every mission file (not only ch01): the parts the engine plays and the
// mission files leave to it.  game.js owns the 3D page and the ch01 set pieces; this file adds, data-driven:
//   - places the built tiles do not have: they stand where game/world/locations.json + regions.json put them, on a
//     flat stand-in ground (the far plain), and are RECORDED as content gaps ("place X not built");
//   - people with no built character: another built body (same sex), marked "stand-in" and recorded;
//   - NPC tasks of the mission files (follow_player, walk_to, fight_player, flee; the rest stand still);
//   - a simple health model: the player strikes (X), hostile people strike back; down / fled people (NpcDown);
//   - per objective type (ObjectiveStarted of mission.js): world people a talk_to needs, pickups for collect, the
//     escorted / followed person walking, the vehicle of drive_chariot, a race against timed rivals, the recite
//     minigame (choose the right next word), the small games for the other minigames (smallgames/), archery targets for
//     hit_targets away from the school range, approach and crew boards, hero switch and rest days for wait.
// Every stand-in is reported in `gaps` (shown by the automatic test of all missions, test_all_missions.mjs) so the
// report keeps content gaps apart from logic bugs.  Nothing here knows a mission id.
import { mercy, lostHere } from './mercy.js';
import { Aboard, notYet } from './aboard.js';
import { Teams } from './teams.js';
import { fleePace, roundTrunks } from './chase_way.js';
import { Rathin } from './rathin.js';
import { Beside } from './beside.js';
import { DayOfArms } from './day_of_arms.js';
import { CaptiveKings } from './captive_kings.js';
import { HouseOfLac } from './house_of_lac.js';          // under the house of lac: the tunnel, the fire in it, the beam, the last earth
import { KarnaDay } from './karna_day.js';
import { Ways } from './ways.js';
import { Headway } from './headway.js';      // never a stuck mission: no headway for some seconds, let through unseen
import * as THREE from 'three';
import { LaneChase, runSpeed } from './chase.js';
import { flatM, isChase, routeEnd, between, leashOf, isTruthy } from './mission.js';
import { worldModel } from './acting_rules.js';
import { strawTarget } from './archery.js';
import { bodyOn, dry, lane, noteCar, onLine, parkAt, roomFor } from './set_down.js';
import { mgw, mgTitle, reciteParts, reciteWord } from './minigame_words.js';
import { Small, smallCss } from './smallgames/index.js';
import { SKY } from './smallgames/art.js';
import { isNight } from './city_rules.js';
import { withPlace } from './hindi.js';            // "… के पास": the name in its oblique form
import { audio } from '../audio/audio.js';
import { gltfLoader } from '../gltf.js';
import { makeChariot, makeHorse, CHARIOT } from './player/mount.js';
import { isWhite, whiteCar } from './white_coat.js';
import { cover, rideRival, unrideRival, takeStanding } from './prop_looks.js';       // a race's rivals on chariots
import { PlanCard } from './approach.js';      // the plan card of a mission's approaches (doc 18 MS9)
import { drawCourse, forSport, removeCourse } from './race_course.js';      // flags along a race's course
import { Lanes, laneOf, cornersOf, stillAhead, comesIn, nearRival, sameRoad, NEAR } from './race_lane.js'; import { gpsRoute, gpsRouteOk } from '../ui/radar.js';      // the rivals' lanes, off the walls
import { Dangers } from './dangers.js';  // who comes and goes, burning wood that falls, a fire that comes after him
import { plainProp, piecesOf, MUGGER_DEEP } from './prop_plain.js';
import { CartThief } from './cart_thief.js';      // a thief on the moving cart, shaken off with the reins
import { Press } from './press.js';      // people who press forward, run across, walk behind him
import { Lookout } from './lookout.js';      // a place looked at from above (params.observe)
import { BoatRide } from './boat.js';      // a boat he rows himself
import { dryStart } from './shore.js';     // a scene's start on dry ground
import { FoesCome } from './foes_come.js';      // who attacks in a goal that only lasts is on his way when it begins
import { Fights } from './mission_fights.js';          // a fight in groups, guards who can be taken unseen, a stone that draws one off
import { Kampilya } from './kampilya.js';          // the big moments of The Fall of Kampilya: three carts, the gate, the turn, the men of the line
import { TwoWays } from './two_ways.js';          // two goals to choose from by doing: both on the screen
import { SlowShot } from './slow_shot.js';          // slow time with the bow, told once where archers stand off
import { Rings } from './rings.js';      // a horse to calm, sparks to beat out
import { SetPieces } from './set_pieces.js';
import { LastMissions } from './last_missions.js';
import { Flood } from './flood.js';
import { NightOfTheDice } from './night_of_the_dice.js';          // the doorway he cannot hold, the queen's tray, the slow drive
import { Tow } from './tow.js';          // a boat pulled along the bank (params.tow)
import { Works } from './works.js';      // work with the hands: the pose and the bar (params.activity)
import { Folk } from './folk_groups.js';      // a group of people put down as one thing
import { Apart, isApart } from './apart.js';      // things of one goal that stand apart (params.apart_m)
import { Companies } from './company.js';
import { InArms } from './in_arms.js';      // what he is to bring is seen on him (deliver)
import { Loads } from './loads.js';      // loading by hand: one jar at a time (params.carry_to)
import { fordDeep, KNEE } from './dry_ground.js';
import { WATER_Y } from './water_level.js';
import { stepDownForFight, holdsOnFoot } from './fight_on_foot.js';      // off the chariot for a fight on foot
import { darken } from './dark.js';
import { ComingGround } from './coming_ground.js';      // what will stand on a piece of the map that is not in yet
import { content } from '../ui/content.js';
import { besideFire } from './fire_round.js';      // nobody walks into a camp fire
import { partSkipped, keepFood } from './skipped.js';      // "Skip this part", also after his death
import { wallBetween } from './player/sight.js';      // no blow through a wall (doc 21 C3)

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v) => V(v.x, 0, v.z);
export const STAND_Y = 3.3;                  // the far plain (main.js farLand) is at 3.2 m
export const SPEED = { walk: 1.35, run: 3.6, chariot: 7.5 };
const HEAD_OUT = 1.25;      // how deep the feet of somebody hang who swims (player/moves.js)
const OX_SPEED = [0, 1.2, 2.2, 3.0, 3.6];    // a mission's bullock cart (params.cart), m/s by gait
const WORDS = {
  near_place: { en: 'Near: {p}', hi: '{p} के पास' },
  looks_back: { en: 'He looks back. Stand still!', hi: 'वह पीछे देख रहा है। रुक जाओ!' },
  got_him: { en: 'He holds on. Back to the steps!', hi: 'उसने पकड़ लिया। अब घाट पर!' },
  it_comes: { en: 'It comes with you now.', hi: 'अब यह तुम्हारे साथ चलता है।' },
};
export const slowly = (d) => d.type === 'reach_unseen' || P(d, 'walk_only') === true;
const READ_S = 6;          // he who is chased on foot walks off as if nothing were the matter till the player runs, so long at the most
const cutFrom = (m, slow = false) => m + Math.min(80, (slow ? 0.6 : 2) * m);       // a road longer than this is cut to its last m metres (slow: he creeps, or walks so that iron does not ring; 103 m of it were three minutes)
const say = (lang, k, a = {}) => withPlace(WORDS[k][lang] || WORDS[k].en, a.p, 'p').replace(/\{(\w+)\}/g, (_, x) => a[x]);
// a race whose data says that he rides
export const ridden = (d) => !!(P(d, 'mount') || P(d, 'mounted')) && !P(d, 'on_foot') && !P(d, 'by_chariot') && !P(d, 'vehicle');
const RIDE_TOP = 12.2;                      // nobody is led faster than the hero's horse gallops (player/mount.js)
// follow params with which the led one keeps his own speed: the player tails him, or must keep a distance from him
const OWN_PACE = ['watchers', 'patrols', 'detect_meter_s', 'stay_hidden', 'seen_flag', 'detect_flag', 'half_seen_flag', 'half_flag', 'glance_flag', 'fail_flag', 'min_distance_m', 'min_gap_m', 'min_m', 'keep_distance_m'];
// the clothes of a stand-in (linear rgb by material): a few plain dyes of the period (madder, indigo, turmeric, earth)
const DYES = [
  { Dhoti: [0.55, 0.5, 0.38], Uttariya: [0.35, 0.05, 0.03], Sash: [0.3, 0.2, 0.05] }, { Dhoti: [0.45, 0.4, 0.3], Uttariya: [0.05, 0.08, 0.25], Sash: [0.4, 0.3, 0.05] },
  { Dhoti: [0.6, 0.55, 0.42], Uttariya: [0.55, 0.35, 0.03], Sash: [0.2, 0.06, 0.03] }, { Dhoti: [0.35, 0.27, 0.18], Uttariya: [0.25, 0.2, 0.12], Sash: [0.5, 0.1, 0.04] },
  { Dhoti: [0.5, 0.45, 0.35], Uttariya: [0.08, 0.2, 0.1], Sash: [0.45, 0.3, 0.08] }, { Dhoti: [0.62, 0.58, 0.48], Uttariya: [0.4, 0.12, 0.2], Sash: [0.12, 0.1, 0.08] },
];
// the built bodies by their look (preview/site/assets/chars; six were built without clips: they cannot move)
const NO_CLIPS = new Set(['bhima', 'bhishma', 'karna', 'dhritarashtra', 'ghatotkacha']);
const WHITE_BEARD = new Set(['bhishma', 'drona', 'kripa', 'vyasa', 'dhritarashtra', 'o_armoury_master']);
const ROYAL_BODY = new Set(['duryodhana', 'yudhishthira', 'krishna', 'jarasandha', 'karna', 'dhritarashtra', 'gandhari', 'draupadi', 'kunti', 'chitrangada']);
const PLAIN_BODY = new Set(['o_bahu', 'o_gauri', 'o_shona', 'ekalavya', 'jayadratha', 'arjuna', 'o_armoury_master', 'vyasa']);
const ROYAL_PART = /king|queen|prince|princess|royal|raja|rani|noble|minister|lord|chief/;
const OLD_PART = /old|elder|ascetic|sage|priest|guru|acharya|grand|patriarch|hermit|rishi|brahmin/;
export { NO_CLIPS, ROYAL_PART };
const FEMALE = /queen|woman|women|wife|maid|mother|princess|girl|lady|ladies|dasi|female|daughter|sister|sairandhri|bride|nurse|widow|weaver_w/;
const VEHICLE = /chariot|cart|wagon|horse|boat|raft|mule|bullock|elephant|car\b/;
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const P = (def, k) => (def && def.params && def.params[k] !== undefined ? def.params[k] : undefined);

// How long it stays dark at the most, on the player's clock, whatever is still to come: when files of the place are still in the download; on a
// road that is cut; when a scene begins in the new place (his first words wait for the light).  SPOT_S before that nothing is waited for any
// more: he stands where nothing of it will stand; PLAN_S before it the plan of the ground is read for that (at once when files are missing)
const LATE_S = 3.5, ROAD_S = 5, SCENE_S = 8, SPOT_S = 0.4, PLAN_S = 2.2;
const CLEAR_WAIT_S = 3;          // (a cut road stays dark so long at most for the houses on the ground there to go)
// Where a place is, its name, kind and open ground: today's map data say it (regions.json), not the list that was written when
// the towns were built.  A place moved since then stood in two spots, the open ground on the new one and the mission on the old
// (the house of lac, 160 m: the hero, the baskets and the ditch between houses nobody had taken away).  Those new on a built
// tile come in, those gone go out; test_packed_places.mjs names each difference of a page
export function placesOfNow(manifest, regions) {
  if (!manifest || !manifest.pois || !regions) return; const was = new Map(manifest.pois.map((p) => [p.id, p])), built = new Set((manifest.tiles || []).map((t) => t.x + ',' + t.y));
  const all = (regions.regions || []).flatMap((r) => r.poi || []).filter((p) => p.pos_km && built.has(Math.floor(p.pos_km[0]) + ',' + Math.floor(p.pos_km[1])));
  manifest.pois.splice(0, manifest.pois.length, ...all.map((p) => Object.assign(was.get(p.id) || {}, { id: p.id, name: p.name, kind: p.kind, pos_km: [...p.pos_km], clear_m: p.clear_radius_m ?? (was.get(p.id) || {}).clear_m ?? 0 })));
}
const TRAIL_M = 12;          // the next piece of a trail farther off than this has the mark, a nearer one is found with the eyes (markOf)
const EYES_M = 5, EYES_S = 15;          // (a trail without a place of its own: the mark stays until he is as near as this, and comes back when he has not found the piece in so many seconds)
const HEAP_S = 1.2, HEAP_FAST_S = 0.5;          // one piece of a heap after the other (updatePickups); under eyes or against the clock his hands are quicker
export class MissionWorld {
  constructor(game) {
    this.g = game;
    this.gaps = { places: {}, characters: {}, props: {}, systems: {}, notes: [] };
    this.pickups = []; this.mg = null; this.small = null; this.mgWait = []; this.mgHidden = false; this.race = null; this.boards = []; this.cuts = []; this.dark = null;
    this.plan = new PlanCard(game); this.loads = new Loads(this); this.inArms = new InArms(this); this.companies = new Companies(this); this.apart = new Apart(this); this.folk = new Folk(this); this.works = new Works(this); this.dangers = new Dangers(this); this.foesCome = new FoesCome(this); this.fights = new Fights(this); this.twoWays = new TwoWays(this); this.slowShot = new SlowShot(this); this.tow = new Tow(this); this.crowdPress = new Press(this); this.rings = new Rings(this); this.boat = new BoatRide(this); this.view = new Lookout(this);
    this.heroHp = 100; this.day = 1; this.vehicle = null; this.standIns = new Map();
    this.rigs = 0; this.ways = new Ways(game);          // everybody's way round walls, houses and water (ways.js)
    this.teams = new Teams(this);            // the mission's carts on the road, their bullocks, a column one behind the other (teams.js)
    this.aboard = new Aboard(this);          // who rides on the player's chariot (aboard.js)
    this.cartThief = new CartThief(this);    // thieves who jump on his moving cart (cart_thief.js)
    this.kampilya = new Kampilya(this);
    this.rathin = new Rathin(this);          // and shoots from it, a battle from the chariot (rathin.js)
    this.dayOfArms = new DayOfArms(this);    // a drive against the sunset, people who cross the street, stones (day_of_arms.js)
    this.kings = new CaptiveKings(this); this.lac = new HouseOfLac(this);
    this.karna = new KarnaDay(this);         // the crowd that runs, the way between the armies, the wheel in the earth (karna_day.js)
    this.pieces = new SetPieces(this);       // the big moments of a big mission: the roof on a rope, the beast round the swimmer ... (set_pieces.js)
    this.lastMissions = new LastMissions(this);          // horses with fire behind them (last_missions.js)
    this.flood = new Flood(this);          // the river over the bank, the hill in it (flood.js)
    this.night = new NightOfTheDice(this);
    this.beside = new Beside(game);          // after Retry, Skip or a load his companions stand beside him (beside.js)
    const self = this;
    // the clock gets game days (wait params.game_days) and the hero can be switched (wait params.switch_to)
    Object.defineProperty(game.hub.clock, 'day', { get: () => self.day, configurable: true }); game.hub.clock.restDay = () => self.restDay();
  }
  async init() {
    const base = 'assets/game/';
    const get = (f) => fetch(base + f).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [regions, roster] = await Promise.all([get('world/regions.json'), get('characters/roster.json')]);
    this.pois = new Map(); this.settlements = new Map();
    for (const r of (regions && regions.regions) || []) {
      for (const p of r.poi || []) this.pois.set(p.id, p.pos_km);
      for (const s of r.settlements || []) this.settlements.set(s.id, s.pos_km);
    }
    placesOfNow(this.g.manifest, regions);
    this.roster = new Map();
    for (const k of ['characters', 'ambient', 'animals']) for (const c of (roster && roster[k]) || []) this.roster.set(c.id, c);
    const g = this.g, b = g.bus;
    b.on('ObjectiveStarted', (e) => this.onObjective(e));
    b.on('ObjectiveEnded', (e) => this.onObjectiveEnd(e));
    b.on('TargetHit', (e) => { const g = this.g, s = (g.straw || []).find((q) => q.light && q.id === e.entityId); if (s) { s.light(); g.straw = g.straw.filter((q) => q !== s); if (!g.straw.length) g.stopArchery(); else if (g.arch) g.arch.look = undefined; } });          // (setupPieces: a beacon lit; the view turns to the next: game.js turnToTargets; after the last the round is over: with arrows left Aim and Draw stood where he needed Strike)
    // a done objective takes its board, pickups, escort and race with it at once (not only when the stage ends)
    b.on('ObjectiveCompleted', (e) => { const o = this.ctx?.stage?.objectives?.find((x) => x.id === e.objectiveId); if (o) { this.caughtNow(o); this.getOn(o); } this.onObjectiveEnd({ objectiveId: e.objectiveId, type: o ? o.type : null }); });
    b.on('MinigameRequested', (e) => { if (e.minigame !== 'archery') this.startMinigame(e); });
    b.on('MissionEnded', () => this.reset());
    b.on('MissionRetry', () => { this.reset(true); this.heroHp = 100; });
    b.on('MissionSkipped', (e) => { this.reset(true); this.heroHp = 100; partSkipped(this, e.stageId); }); keepFood(this);
    b.on('StageStarted', () => { this.heroHp = Math.max(this.heroHp, 60); });
  }
  // the open board (approaches, crew, hero switch): one at a time, in the order the objectives started
  get board() { return this.boards[0] || null; }
  gap(kind, key, note) { if (!(key in this.gaps[kind])) { this.gaps[kind][key] = note; this.g.hub.log(`[gap] ${kind} ${key}: ${note}`); } }
  get ctx() { return this.g.runner.ctx; }

  // ------------------------------------------------------------ places
  // The designed spot (km) of a place, from game/world/regions.json (any region, not only the built tiles).
  rawPlace(id, depth = 0) {
    const l = this.g.locs.get(id); if (!l || depth > 6) return null;
    const at = typeof l.at === 'string' ? { poi: l.at } : l.at || {};
    let base = null;
    if (at.poi && this.pois.has(at.poi)) { const p = this.pois.get(at.poi); base = { x: p[0], y: p[1] }; }
    if (!base && at.settlement && this.settlements.has(at.settlement)) { const p = this.settlements.get(at.settlement); base = { x: p[0], y: p[1] }; }
    if (!base && at.location) base = this.rawPlace(at.location, depth + 1);
    if (!base) return null;
    const o = Array.isArray(l.offset_m) ? l.offset_m : l.offset_m ? [l.offset_m.east ?? l.offset_m.x ?? 0, l.offset_m.north ?? l.offset_m.y ?? 0] : [0, 0];
    return { x: base.x + (o[0] || 0) / 1000, y: base.y + (o[1] || 0) / 1000 };
  }
  builtTile(km) { return (this.g.manifest.tiles || []).find((t) => km.x >= t.x && km.x < t.x + 1 && km.y >= t.y && km.y < t.y + 1) || null; }
  // a built piece of the map that comes into the place 80 m round km but is not there yet: its houses will stand here in a moment
  // (the palace of Hastinapura stands on two pieces: before the second was in he drove through where its walls are)
  lateTile(km) {
    const W = this.g.world; for (const x of [-0.08, 0.08]) for (const y of [-0.08, 0.08]) { const q = { x: km.x + x, y: km.y + y }, t = this.builtTile(q); if (t && !W.tileAt(q.x, q.y) && content.tileReady(t, W.base)) return t; }
    return null;
  }
  // a built piece whose files are still in the download (ui/content.js): the far land is drawn there, nothing comes in a moment
  toCome(km) { const t = this.builtTile(km); return !!t && !content.tileReady(t, this.g.world.base); }
  tileName(km) { return `t_${String(Math.floor(km.x)).padStart(2, '0')}_${String(Math.floor(km.y)).padStart(2, '0')}`; }
  // A place whose spot is not on a built tile: it stands at its designed spot on the stand-in ground (recorded).
  // A place with no known spot at all: 60 m from the mission's start, in a direction from its name (recorded).
  standInPlace(id, raw) {
    if (!raw) {
      const s = this.g.manifest.start; const a = (hash(id) % 360) * Math.PI / 180;
      raw = { x: s.x_km + Math.cos(a) * 0.06, y: s.y_km + Math.sin(a) * 0.06 };
      this.gap('places', id, 'no designed spot (locations.json / regions.json): put 60 m from the start');
    } else this.gap('places', id, `not built (tile ${this.tileName(raw)}): flat stand-in ground`);
    this.patch(id, raw);
    return raw;
  }
  patch(id, km) {
    if (this.standIns.has(id) || this.g.world.land) return;        // (with the land of src/land the ground is there: no disc)
    const m = new THREE.Mesh(new THREE.CircleGeometry(14, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8c7a55, roughness: 1 }));
    m.position.copy(this.g.kmToF0(km)).setY(STAND_Y + 0.02); m.receiveShadow = true; m.name = 'standin_' + id;
    this.g.root.add(m); this.standIns.set(id, m);
  }

  // ------------------------------------------------------------ people: who plays whom
  // A mission person's character: the roster id of npc_<id> when it was built, else a built body of the same sex.
  specFor(req) {
    const built = this.g.manifest.characters; const heroId = this.g.c.hero.c.id;
    const want = req.npcId ? req.npcId.replace(/^npc_/, '') : null;
    if (want && built.some((c) => c.id === want)) return { char: want };
    const r = want && this.roster.get(want);
    const female = r ? r.sex === 'female' : FEMALE.test(`${req.model || ''} ${req.localId || ''} ${want || ''}`);
    const pool = built.filter((c) => c.id !== heroId && !/^p_/.test(c.id) && (c.sex ? (c.sex === 'female') === female : !female));
    // (doc 20 #12: a groom, a wrestler, a boy wore a king's body, crown and white beard): the plain bodies first, a
    // royal body only for a royal part, a white beard only for an old one, never a body that has no clips (it stands
    // stiff); the crowns, the gold and the weapons of the epic's people are put away on a stand-in (game.loadBody)
    const s = `${req.model || ''} ${req.localId || ''} ${want || ''}`.toLowerCase();
    const royal = ROYAL_PART.test(s), old = OLD_PART.test(s);
    const fit = (c) => !NO_CLIPS.has(c.id) && (old || !WHITE_BEARD.has(c.id)) && (royal || !ROYAL_BODY.has(c.id));
    const plainFirst = (l) => [...l.filter((c) => fit(c) && PLAIN_BODY.has(c.id)), ...l.filter((c) => fit(c) && !PLAIN_BODY.has(c.id))];
    const ok = plainFirst(pool);
    const list = ok.length ? ok : pool.length ? pool : built.filter((c) => c.id !== heroId);
    let pick = list[hash(want || req.model || req.localId) % Math.max(1, list.length)];
    // never the same body twice within 15 m (doc 21 G5): the next one of the list not standing near by; and a stand-in
    // wears his own dyes (two of one body still differ in their clothes)
    const near = new Set(); if (req.at) for (const n of this.g.npcs.values()) if (!n.gone && n.pos.distanceTo(req.at) < 15) near.add(n.charId || (n.spec && ((n.spec.fallback && n.spec.fallback.char) || n.spec.char)));
    for (let i = 0, k = list.indexOf(pick); i < list.length && pick && near.has(pick.id); i++) pick = list[(k + i + 1) % list.length];
    const dye = DYES[hash((want || '') + (req.model || '') + (req.localId || '') + (req.entityId || '')) % DYES.length];
    const key = want || `model ${req.model || '?'}`;
    this.gap('characters', key, `${r ? 'not built' : want ? 'not in the roster' : 'no roster id'}: stand-in body ${pick ? pick.id : 'none'}`);
    return { char: want, fallback: { char: pick ? pick.id : null, colours: dye } };
  }
  // a person or thing the objective needs that the mission did not spawn (a world NPC): placed by the preview
  ensureEntity(target, near, why, def = null) {
    const c = this.ctx; if (!c || !target || target.startsWith('loc_') || target.startsWith('item_') || c.conversation(target)) return null;
    const ents = c.entitiesFor(target);
    // a talk_to whose target the mission spawned as a thing (a "gossip group" prop): the people come from the world
    const thing = why === 'talk_to' && ents.length && ents.every((e) => e.kind === 'prop');
    if (ents.length && !thing) return null;
    const g = this.g; const have = [...g.npcs.values()].find((n) => !n.gone && (n.npcId === target || n.id === target || n.localId === target || n.group === target));
    if (have || (g.props.has(target) && !thing)) return null;
    if (!target.startsWith('npc_') && (why === 'defeat' || why === 'talk_to') && def) return this.worldGroup(target, def, near);
    if (!target.startsWith('npc_')) { this.gap('systems', 'missing:' + target, `${why}: '${target}' was never spawned by the mission`); return null; }
    const loc = near && near.startsWith('loc_') && c.resolveLocation(near) ? near : null;
    const id = g.spawnNpc({ npcId: target, model: worldModel(target), location: loc, entityId: target });
    this.gap('systems', 'world:' + target, `world person ${target} (${why}) placed by the preview${loc ? ' at ' + loc : ' near the player'}`);
    return id;
  }
  // a group the world provides (the C# world tags its people with the group name, e.g. "obj_panchala_scouts"; see
  // MissionEvents.cs): the preview places up to 6 stand-in people near the place or the player. defeat: fighters,
  // each standing for count / bodies people (systems.damage); talk_to: people to talk to, their TalkedTo carries the
  // group as the roster id (C#'s TalkedTo has no tag)
  worldGroup(target, def, near) {
    const fight = def.type === 'defeat';
    const g = this.g; const c = this.ctx;
    const loc = near && near.startsWith('loc_') && c.resolveLocation(near) ? near : null;
    const n = Math.max(1, Math.min(6, def.count || 1));
    const model = target.replace(/^obj_/, '').replace(/s$/, '');
    for (let i = 0; i < n; i++) {
      const id = g.spawnNpc({ npcId: null, model, localId: target, location: loc, entityId: `${target}_${i + 1}` });
      const x = g.npcs.get(id); if (!x) continue;
      x.group = target; if (fight) x.task = 'fight_player'; else x.npcId = target;
    }
    this.gap('systems', 'group:' + target, `${def.type} ${def.id}: group '${target}' is the world's (not spawned by the mission): ${n} stand-in ${fight ? 'fighter(s)' : 'people'} for ${def.count || 1}`);
    return target;
  }
  entityPos(id) { const c = this.ctx; const p = c && c.positionOf(id); return p ? this.g.onGround(this.g.kmToF0(p)) : null; }
  entities(target) {
    const c = this.ctx; if (!c || !target) return [];
    // every spawn that answers to the id (a roster id can be several spawns: each counts for the objective, C# Matches)
    const es = new Set(c.entitiesFor(target)); for (const e of c.cleanup) if (e.npcId === target && !e.past) es.add(e);
    const out = [...es].map((e) => this.g.npcs.get(e.entityId) || this.g.props.get(e.entityId)).filter((x) => x && !x.gone);
    if (!out.length) { const n = [...this.g.npcs.values()].find((x) => !x.gone && (x.npcId === target || x.id === target)); if (n) out.push(n); }
    if (!out.length) for (const x of this.g.npcs.values()) if (!x.gone && x.group === target) out.push(x);
    return out;
  }
  isProp(x) { return x && x.obj && x.pickups !== undefined; }
  moveThing(x, to) {
    if (this.isProp(x)) { if (!x.base) x.base = x.pos.clone(); x.pos.copy(to); x.obj.position.copy(to).sub(x.base); }
    else { x.pos.copy(to); x.obj.position.copy(to); }
  }

  // ------------------------------------------------------------ objectives: what the world sets up for each type
  onObjective(e) {
    const d = e.def; const c = this.ctx; if (!c) return;
    const t = d.type;
    if (P(d, 'start_car')) this.startCar(P(d, 'start_car'), P(d, 'start_face'));
    if (P(d, 'start_at')) this.startAt(P(d, 'start_at'), Number(P(d, 'start_near_m')) || 40, P(d, 'start_face'));
    if (Number(P(d, 'cut_to_m')) > 0) this.planCut(d);
    if (t === 'talk_to' || t === 'recite') this.ensureEntity(d.target, d.location, t, d);
    if ((t === 'watch_cutscene' || t === 'choose') && d.target && d.target.startsWith('npc_')) this.ensureEntity(d.target, d.location ?? P(d, 'at'), t);
    const own = !!this.fights && this.fights.mine(d); if (own) this.fights.begin(d); else if (this.fights) this.fights.lureGoal(d);          // (params.groups, quiet, lure: mission_fights.js brings its men itself)
    if ((t === 'defeat' && !own) || t === 'defend' || t === 'survive' || t === 'escort' || t === 'follow' || t === 'hit_targets') this.ensureEntity(d.target, d.location, t, d);
    // params.on_foot: hands or feet are needed here (a rope to hold, a man to run to), he steps down from the cart he came on
    if ((t === 'collect' || t === 'go_to') && P(d, 'on_foot')) { const m = this.g.c.heroControls && this.g.c.heroControls.mount; if (m && m.driving) m.leaveChariot(); else if (m && m.riding) m.dismount(true); }
    if (t === 'defend' && P(d, 'threat')) for (const x of this.entities(P(d, 'threat'))) if (!this.isProp(x)) x.den = x.pos.clone();
    if (t === 'collect') this.setupCollect(d);
    if (t === 'deliver') this.setupDeliver(d);
    if (t === 'escort') for (const x of this.entities(d.target)) { x.escort = d.id; if (Number(P(d, 'fetch_m')) > 0) this.putOut(x, d); }
    // who waits with his horses (params.by_chariot, params.vehicle) has them there, also after a start at this checkpoint: he stood alone in the field
    if (t === 'wait' && P(d, 'by_chariot') && typeof P(d, 'vehicle') === 'string') { const m = this.g.c.heroControls && this.g.c.heroControls.mount; if (!(m && (m.driving || (m.chariot && m.chariot.pos.distanceTo(this.g.state.pos) < (Number(P(d, 'stay_in_radius_m')) || 15))))) this.mount({ ...d, target: null }); }
    // (a man to be caught by a defeat goal runs like one who is chased: "Catch the thief!" was over after 3 s, he stood beside the player as it began)
    if (t === 'defeat' && P(d, 'must_catch') === true) for (const x of this.entities(d.target)) if (x.task === 'flee' && !this.isProp(x)) { x.chasedFor = { id: d.id, t: 0 }; this.firstStart(x, d); }
    if (t === 'follow') {
      // params.on_foot (a chase): he jumps down first.  In the lanes no team catches a colt that knows them, and on wheels
      // the runner has the longer start (headStart)
      const seat = isChase(d) && P(d, 'on_foot') && this.g.c.heroControls && this.g.c.heroControls.mount; if (seat && seat.driving) seat.leaveChariot(); else if (seat && seat.riding) seat.dismount(true);
      // by_chariot with a vehicle of the mission: he is put on it as the chase begins (else he drives already)
      // (and as he is told to drive behind somebody: "Drive the reserve chariot behind Shalya and Karna", and he stood on his feet)
      const hm = this.g.c.heroControls && this.g.c.heroControls.mount, putOn = !isChase(d) && !(hm && hm.driving) && P(d, 'by_chariot') && typeof P(d, 'vehicle') === 'string'; if ((isChase(d) || !(hm && hm.driving)) && P(d, 'by_chariot') && typeof P(d, 'vehicle') === 'string') this.mount({ ...d, target: null });
      // where its route ends (mission.js routeEnd: the location, else the place of its walk_to task); a chase with no
      // place runs from the player (its flee task); with a place, a target nothing walks is led there by the preview
      const where = isChase(d) && !d.location ? null : routeEnd(d, c);
      const goal = where && c.resolveLocation(where);
      const fast = P(d, 'by_chariot') || P(d, 'on_horse') || P(d, 'mount') || P(d, 'drive') || P(d, 'vehicle');
      let speed = fast ? SPEED.chariot * 0.8 : SPEED.walk;
      // a stage timer that fails the stage: the led one goes fast enough to arrive with a quarter of it left
      const tp = c.positionOf(d.target); const timer = this.stageFailTimer();
      if (goal && tp && timer && timer.left > 0) {
        const way = flatM(tp, goal), cut = Number(P(d, 'cut_to_m')) || 0;      // a road that is cut is not run
        const need = ((cut && way > cutFrom(cut) ? cut + 150 : way) / timer.left) * 1.33;
        if (need > speed) { speed = Math.min(SPEED.chariot, need); this.gap('systems', 'lead:' + d.id, `follow ${d.id}: ${d.target} has no pace in the data; the preview leads it at ${speed.toFixed(1)} m/s to beat the stage timer`); }
      }
      const same = (x) => x.task === 'walk_to' && x.taskArgs && x.taskArgs.location === where;
      const led = this.entities(d.target); if (isChase(d) && !goal) for (const x of led) if (x.task === 'flee') x.chasedFor = { id: d.id, t: 0 };
      for (const x of led) { if (goal && !same(x)) { x.lead = { objectiveId: d.id, goal, location: where, speed, back: Number(P(d, 'looks_back_s')) || 0 }; if (Number(P(d, 'lead_m')) > 0) this.putAhead(x, goal, Number(P(d, 'lead_m'))); } }
      if (goal && isChase(d) && Number(P(d, 'head_start_m')) > 0) { for (const x of led) if (x.lead) { if (Array.isArray(P(d, 'route')) && !this.isProp(x)) { if (this.chase) this.chase.clear(); this.chase = new LaneChase(this, x, d); } else this.headStart(x, d); } }
      else if (isChase(d)) for (const x of led) { if (goal && !x.lead) x.lead = { objectiveId: d.id, goal, location: where, speed, back: 0 }; this.firstStart(x, d); }
      // he keeps the player's pace, and so do the others who walk to the same place (paceOf)
      // (whose chariot has a driver in the data goes on it, also where the player keeps his distance and the led one his own pace: Karna behind Shalya, Uttara)
      if (P(d, 'driver')) for (const x of led) if (!this.isProp(x)) {
        x.carFor = d.id; this.paceCar(x, true); takeStanding(this.entities(`obj_${x.localId}_chariot`).filter((p) => this.isProp(p)));      // (the mission's own copy of it goes: he drove out of it)
        // (two teams do not stand in one another, he was 2 m off; and who has to keep a distance begins with it)
        const least = Number(P(d, 'min_gap_m') ?? P(d, 'min_m') ?? between(d, 0)) || 0; if (goal && flat(x.pos).distanceTo(flat(this.g.heroF0())) < Math.max(9, least)) this.putAhead(x, goal, Math.max(12, least + 5));
      }
      if (goal && !isChase(d) && !(between(d, 0) > 0) && !OWN_PACE.some((k) => P(d, k) != null)) {
        for (const x of [...led, ...[...this.g.npcs.values()].filter((n) => !n.gone && same(n))]) x.pace = { objectiveId: d.id, goal: this.g.kmToF0(goal) };
      }
      // (his team looks at the one he is to follow: Bhanu's stood across the road, and Karna was lost before it had come round)
      const front = putOn || (!isChase(d) && P(d, 'start_at') && P(d, 'by_chariot') && typeof P(d, 'vehicle') === 'string' && !(hm && hm.chariot && Math.abs(hm.chariot.speed || 0) > 0.5));
      if (front && goal && led[0] && !this.isProp(led[0])) this.faceHim(led[0]);
      if (goal && fast && !isChase(d) && !timer && leashOf(d) > 0) for (const x of led) x.starts = { m: leashOf(d) * 0.7, left: 30 };          // (paceOf)
    }
    if (t === 'drive_chariot') this.mount(d);
    // params.follow: whom he drives behind (the torch-bearers before Adhiratha's chariot): they go before him to the place, at his pace
    if (t === 'drive_chariot' && P(d, 'follow')) { const goal = c.resolveLocation(d.location); if (goal) for (const x of this.entities(P(d, 'follow'))) { x.lead = { objectiveId: d.id, goal, location: d.location, speed: SPEED.walk * 1.5, back: 0 }; x.pace = { objectiveId: d.id, goal: this.g.kmToF0(goal) }; this.putAhead(x, goal, 13); } }
    if (t === 'race') this.startRace(d);
    if (t === 'hit_targets' || (t === 'minigame' && d.minigame === 'archery')) this.setupTargets(d);
    if (t === 'choose' && (P(d, 'from') ?? (d.target === 'approaches' || d.target === 'crew' ? d.target : null))) this.showBoard(d);
    if (t === 'wait' && P(d, 'switch_to')) this.boards.push({ kind: 'switch', objectiveId: d.id, hero: P(d, 'switch_to') });
    if (t === 'defeat' || holdsOnFoot(d, c.stage)) stepDownForFight(this.g, d, c.stage);
    if (t === 'defeat') for (const x of this.defeatEntities(d)) {
      if (x.hp == null) x.hp = 100; x.hostileFor = d.id;
      // PREVIEW: foes spawned at a far place of the stand-in field (ch14: "the foot soldiers in front of your prong" stood
      // 1.2 km off, the marker at the hero) come to 20 m in front of him, so a player can find the fight
      if (!this.isProp(x) && !x.down && !x.gone && !x.oneMan) {
        const h = this.g.heroF0(); const to = flat(x.pos).sub(flat(h)); const dist = to.length();
        // (each on his own place of an arc before him, 3 m apart: they were all brought to one spot and stood in each other)
        if (dist > 150 && !this.cutsNow.length) { to.normalize(); const k = (this.broughtN = (this.broughtFor === d.id ? this.broughtN + 1 : 0)); this.broughtFor = d.id; const a = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.15; to.applyAxisAngle(V(0, 1, 0), a);
          const at = h.clone().addScaledVector(to, 20 + (Math.ceil(k / 2) % 3) * 1.5); this.moveThing(x, this.g.onGround(this.g.world.heightAt(this.g.sceneOf(at), false) !== null ? this.g.free(at, 6, 0.8) : at)); this.gap('places', 'foe:' + d.id, `defeat ${d.id}: its foes stood ${Math.round(dist)} m away; brought to 20 m from the player`); }
      }
    }
  }
  // params.head_start_m (a chase to a place): the runner is that far ahead of the player when it begins, at most a third
  // of the way.  He runs fast, then loses his breath: a sprint catches him in a few seconds, a jog in about twenty.
  headStart(x, d, start = Number(P(d, 'head_start_m'))) {
    const g = this.g, hero = g.heroF0(), goal = g.kmToF0(x.lead.goal); const way = flat(goal).sub(flat(hero)); const L = way.length();
    const rides = this.onWheels() ? 1.7 : 1;      // after somebody on wheels: a longer start, a faster runner
    const m = Math.min(start * rides * rides, L * 0.35, (Number(P(d, 'lose_distance_m')) || Infinity) * 0.5);          // (never so far that he is nearly lost at once: 92 m of the 110, and gone when the driver stepped down)
    if (!this.isProp(x)) x.path = null;
    this.moveThing(x, g.onGround(g.free(this.ways.before(hero, goal, m) || hero.clone().addScaledVector(way.normalize(), m), 4, 0.6)));          // (m metres on along the way he will run)
    x.lead.run = { t: 0, rides, f: Math.max(0.55, Math.min(1, (L - m - (d.radius_m || 8)) / (rides > 1 ? 290 : 80))) };          // (a short way: slower, that he is not there before a team is under way)
    if (rides > 1) { if (P(d, 'by_chariot') && typeof P(d, 'vehicle') === 'string') this.faceHim(x); this.makeRoom(x, g.heroF0()); }
  }
  // who of the story stands between the team and the one it is to run after steps out of its way as the chase begins (the
  // team was reined in before Karna, who called "Bring it back!", and it cost 8 seconds)
  makeRoom(x, hero) {
    const to = flat(x.pos).sub(flat(hero)), L = to.length(); if (L < 5) return; to.divideScalar(L);
    for (const n of this.g.npcs.values()) { if (n === x || n.gone || n.escort || n.lead || this.passengerOf(n)) continue; const p = flat(n.pos).sub(flat(hero)), t = p.dot(to), s = p.x * to.z - p.z * to.x; if (t < -2 || t > L || Math.abs(s) > 3) continue;
      this.moveThing(n, this.g.onGround(this.g.free(hero.clone().addScaledVector(to, t).add(V(to.z, 0, -to.x).multiplyScalar(s < 0 ? -4.5 : 4.5)), 3, 0.6))); if (n.path) n.path = null; }
  }
  // the team he was just put on looks at the one it is to run after (between the two carts at the store it was parked where a lane was free:
  // away from the thief, and a third of the clock was gone before it had come round)
  faceHim(x) {
    const g = this.g, h = g.c.heroControls, m = h && h.mount, c = m && m.driving && m.chariot, at = c ? null : this.carAt, p = c ? flat(c.pos).sub(flat(g.root.position)) : at ? flat(at.pos).sub(flat(g.root.position)) : null; if (!p) return;
    g.onGround(p); const yaw = Math.atan2(x.pos.x - p.x, x.pos.z - p.z), free = (q) => roomFor(g, q, yaw, 'team') && lane(g, q, yaw, 'team'); let q = free(p) ? p : null;
    for (let r = 2; !q && r <= 14; r += 2) for (let k = 0; k < 10 && !q; k++) { const o = g.onGround(V(p.x + Math.sin(yaw + k * 0.628) * r, 0, p.z + Math.cos(yaw + k * 0.628) * r)); if (free(o)) q = o; }
    if (!q) return; const s = g.sceneOf(q.clone()); if (!c) { at.pos = s; at.yaw = yaw; return; }
    c.pos.copy(s); c.yaw = yaw; c.speed = 0; g.state.pos.copy(s); g.state.yaw = g.state.camYaw = yaw;
  }
  // he drives round the trunks of the open land (chase_way.js), his way made once and after every 200 m
  fleeOnWheels(n, r, goal, dt) {
    const F = this.g.world.land && this.g.world.land.flora, v = r.f * fleePace(r.t); if (!r.way || flat(n.pos).distanceTo(r.from) > 200) { r.from = flat(n.pos); const o = this.g.root.position, a = this.g.sceneOf(n.pos), b = this.g.sceneOf(goal); r.way = F ? roundTrunks(n.pos, goal, F.trunksAlong(a, b, 30).map(([x, z, q]) => [x - o.x, z - o.z, q])) : [goal]; }
    while (r.way.length > 1 && Math.hypot(r.way[0].x - n.pos.x, r.way[0].z - n.pos.z) < 2.5) r.way.shift();
    if (r.way.length < 2) return this.walkTo(n, goal, dt, v, n.lead.location); n.arrived = false; this.step(n, this.g.onGround(V(r.way[0].x, 0, r.way[0].z)), dt, v, 0); return true;
  }
  // A chase whose file gives no head start, and the runner stands within reach: it was over in the moment it began.  One who
  // comes with this stage starts START_M before the player, on ground he can run on, where the player looks; one the player
  // has seen beside him runs from there (no jump), and mission.js does not count him as caught in his first metres.
  firstStart(x, d) {
    const START_M = 25, g = this.g, hero = g.heroF0(), reach = Number(P(d, 'catch_m')) || 3, wheels = this.onWheels(); if (x.down || x.gone || flat(x.pos).distanceTo(flat(hero)) > reach + 8) return;
    const come = ((this.ctx.stage && this.ctx.stage.on_enter) || []).some((a) => /^spawn_/.test(a.do) && a.id === x.localId), m = START_M * (wheels ? 1.7 : 1);
    if (x.lead) { const L = flat(g.kmToF0(x.lead.goal)).distanceTo(flat(hero)); if (come) this.headStart(x, d, START_M); else x.lead.run = { t: 0, rides: wheels ? 1.7 : 1, f: Math.max(0.55, Math.min(1, L / 80)) }; }
    else if (come) {
      const a0 = Number.isFinite(g.state.camYaw) ? g.state.camYaw : g.state.yaw; let to = null;
      for (const r of [m, m * 0.7, m * 0.45]) { for (const a of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5, 2, -2, 2.6, -2.6, Math.PI]) { const dir = V(Math.sin(a0 + a), 0, Math.cos(a0 + a)), q = g.onGround(hero.clone().addScaledVector(dir, r)), on = g.onGround(hero.clone().addScaledVector(dir, r + 8)); if (this.ways.clear(hero, q, 0.5) && this.ways.clear(q, on, 0.5)) { to = q; break; } } if (to) break; }
      if (!to) return; if (!this.isProp(x)) x.path = null; x.fleeDir = null; this.moveThing(x, to);
    }
    const way = flat(x.pos).sub(flat(hero)); if (come && !wheels && way.length() > 1) g.state.yaw = g.state.camYaw = Math.atan2(way.x, way.z);          // (he sees him run)
    if (x.yaw !== undefined && way.length() > 1) { x.yaw = Math.atan2(way.x, way.z); if (x.obj) x.obj.rotation.y = x.yaw; }
    g.hub.log(`chase ${d.id}: ${x.localId || x.id} ${come ? `starts ${Math.round(way.length())} m before the player` : 'runs from where he stands'}`);
  }
  // he drives or rides now
  onWheels() { const m = this.g.c.heroControls && this.g.c.heroControls.mount; return !!(this.vehicle || (m && (m.riding || m.driving))); }
  // params.lead_m (a follow): he is already that far ahead of the player, on his way (at most half of it), his back to him
  putAhead(x, goalKm, m) {
    const g = this.g, hero = g.heroF0(), way = flat(g.kmToF0(goalKm)).sub(flat(hero)); const at = hero.clone().addScaledVector(way.clone().normalize(), Math.min(m, way.length() / 2));
    // (on the way itself, not straight ahead: out of a house whose door looks the other way he came back past the player, and saw him)
    let q = g.f0ToKm(hero), left = Math.min(m, way.length() / 2) / 1000; for (const p of this.ways.whole(q, goalKm, false) || []) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d >= left) { at.copy(g.kmToF0({ x: q.x + (p.x - q.x) * left / d, y: q.y + (p.y - q.y) * left / d })); break; } left -= d; q = p; }
    if (!this.isProp(x)) x.path = null; this.moveThing(x, g.onGround(g.free(at, 3, 0.6))); if (x.yaw !== undefined) { x.yaw = Math.atan2(way.x, way.z); if (x.obj) x.obj.rotation.y = x.yaw; } x.walkDir = way;
  }
  // params.fetch_m (an escort): the person is fetch_m from the end of the way, on the side where the mission put him (a
  // man in the river), and stays there until the player has come to him; then he holds on and is led to the place
  putOut(x, d) {
    const g = this.g, km = d.location && this.ctx.resolveLocation(d.location); if (!km) return;
    const at = g.kmToF0(km), out = flat(x.pos).sub(flat(at)); if (out.lengthSq() < 1) return;
    this.moveThing(x, this.afloat(g.onGround(at.addScaledVector(out.normalize(), Number(P(d, 'fetch_m')))))); x.fetch = d.id; x.task = null;
  }
  afloat(p) { if (p.y < WATER_Y - HEAD_OUT) p.y = WATER_Y - HEAD_OUT; return p; }
  // ------------------------------------------------------------ long roads (params.cut_to_m)
  // No player walks a kilometre behind somebody: he goes the first steps and hears the talk, then the picture goes dark
  // and the road goes on cut_to_m metres before the place, with everyone who goes along (the led or escorted one, the
  // others on the same way, the hero's horse or chariot).  A race starts there.  A road that is short anyway is not cut.
  // When the led one is further from the place than the player (he starts elsewhere), it is his road that is cut.
  planCut(d) {
    const g = this.g, id = d.location ?? (/^loc_/.test(d.target || '') ? d.target : null); const km = id && this.ctx.resolveLocation(id); if (!km) return;
    const k = { d, id, goal: g.kmToF0(km), m: Number(P(d, 'cut_to_m')), from: g.heroF0(), t: 0, fade: null };
    // (a way back is as short as nothing while he still stands at home: it waits (back) and is looked at when its turn comes,
    // updateCut.  The envoy was brought in over 2.3 km on foot, ch13)
    if (!this.far(k)) { if (d.type === 'race' || this.cutTurn(d)) return; k.back = true; }
    if (d.type === 'race') { this.cutRoad(k); this.raceCut = d.id; return; }
    this.cuts.push(k);
  }
  farthest(k) {
    const g = this.g, all = [g.heroF0(), ...(k.d.type === 'follow' ? this.entities(k.d.target).map((x) => x.pos) : [])];
    return all.sort((a, b) => flat(b).distanceTo(flat(k.goal)) - flat(a).distanceTo(flat(k.goal)))[0];
  }
  // (who is led or followed walks round a wall: his way counts, not the line over it.  Home from the race it was 210 m as the crow
  // flies and 700 m round the wall at an old man's pace, or nothing at all, by where the fight had ended)
  roadLeft(k) {
    const at = flat(this.farthest(k)), left = at.distanceTo(flat(k.goal)); if (left > cutFrom(k.m) || left < 15 || !/^(escort|follow)$/.test(k.d.type) || P(k.d, 'boat_ride') || !this.ways) return left;
    return Math.max(left, this.walkOf(k, at));
  }
  // is it still so far that the road is cut?  By the straight line; on foot also by the walk: a goal 100 m off behind a wall or a moat
  // is 350 m of lanes away
  far(k) {
    const left = this.roadLeft(k); if (left > cutFrom(k.m, slowly(k.d))) return true;
    if (left < 40 || !this.ways || !this.ways.on || bodyOn(this.g, k.d) !== 'foot') return false; return this.walkOf(k, flat(this.farthest(k))) > cutFrom(k.m, slowly(k.d));
  }
  // the walk from there to the goal; looked at again every 2 s (a piece of the map may have come) and every 25 m
  walkOf(k, at) { const now = performance.now(); if (!k.walk || now - k.walk.t > 2000 || k.walk.at.distanceTo(at) > 25) k.walk = { at, t: now, m: this.wayLong(at, k.goal) }; return k.walk.m; }
  wayLong(a, b) { const W = this.ways, c = W.whole(W.km(a), W.km(b), true); let q = W.km(a), m = 0; for (const r of c || []) { m += Math.hypot(r.x - q.x, r.y - q.y) * 1000; q = r; } return m; }
  // the roads that are to be cut, for all who hold still until then (dangers.js, settled.js, a talk far off): a way back
  // counts only when its turn has come and it is long
  get cutsNow() { return this.cuts.filter((k) => !k.back); }
  // the picture is dark (a road being cut, a stage that begins in the dark: dark.js): nothing falls on the hero and nobody hurts him, he cannot see it come
  get inDark() { return !!(this.dark || (this.g.stageFade && this.g.stageFade.on) || (this.cuts && this.cuts[0] && this.cuts[0].fade != null)); }
  updateCut(dt) {
    if (this.dark) {          // until the ground at the new place is there, and D.most seconds at the most: what is not in the world by then comes in while he walks
      this.dark.t += dt; const { t, km } = this.dark; this.dark.all = (this.dark.all || 0) + dt;
      const now = performance.now(), D = this.dark, T = this.g.world, land = T.land, past = (sec) => now - D.at > sec * 1000, most = D.most || SCENE_S, last = past(most - SPOT_S); if (land && land.hurry) land.hurry(); if (D.scene) this.holdWords(D);
      const also = D.also, there = km && T.tileAt(km.x, km.y) && (!also || T.tileAt(also.x, also.y));          // (also: the goal lies on the next tile, whose houses and ground come later)
      // what is not in by then is not waited for (and files still in the download not at all): he stands where nothing of it will stand
      if (D.spot && !D.blind && (D.late || past(most - PLAN_S))) { if (!this.coming) this.coming = new ComingGround(this.g, this); const read = this.coming.ready(D.spot);
        if (last ? t > 0.1 && (!there || D.snap || this.missing(D.spot).length) : D.late && read && t > 0.3 && !D.wait && !D.snap && (!km || there)) { if (D.snap && T.tileAt(km.x, km.y)) this.layAgain(D); this.standFree(D); } }
      // (the houses are still being taken off the ground there: that is waited for, at most CLEAR_WAIT_S on the wall's clock or the game's)
      if (there && !D.in) { D.in = now; D.inT = t; } const wait = there && (this.g.clearingNear(this.g.kmToF0(km)) || (D.goal && this.g.clearingNear(D.goal))) && now - D.in < CLEAR_WAIT_S * 1000 && t - D.inT < CLEAR_WAIT_S && !last;
      if (wait) { /* dark a moment longer */ } else if (there && D.snap && !D.blind) { D.t = past(most - SPOT_S - 0.3) ? 0.2 : 0; this.layAgain(D); }
      else if (t > 0.4 && (past(most) || (!D.wait && (!D.late || D.blind) && (!km || there)))) { (this.darkFor || (this.darkFor = [])).push({ s: Math.round((now - D.at) / 100) / 10, game: Math.round(D.all * 10) / 10, blind: !!D.blind, late: !!D.late, cleared: !there || !this.g.clearingNear(this.g.kmToF0(km)) }); this.darkFor.splice(0, this.darkFor.length - 20); if (D.blind && this.g.walledIn) this.g.walledIn.watch(); this.light(); }
    }
    if (!this.cuts.length || !this.ctx || (this.cartThief && this.cartThief.holds)) return;
    // only the road of the goal he is at: "Bring the carts home" stands in the stage with "Find the attendants", and three
    // seconds after the scene he was at the palace gate, five kilometres from them
    const due = this.cuts.findIndex((c) => c.fade != null || this.cutTurn(c.d) || (!c.back && this.setOut(c))); if (due < 0) return; if (due > 0) this.cuts.unshift(this.cuts.splice(due, 1)[0]);
    const k = this.cuts[0]; if (!k.due) { k.due = true; k.t = 0; k.from = this.g.heroF0(); }
    if (k.fade != null) { k.fade += dt; if (k.fade >= 0.3) { this.cuts.shift(); this.cutRoad(k); } return; }
    if (this.toLift(k.d)) { k.back = true; k.t = 0; k.from = this.g.heroF0(); return; }
    const hero = flat(this.g.heroF0()); k.t += dt;
    if (!this.far(k)) { this.cuts.shift(); return; }
    if (k.back && (!k.d.optional || this.setOut(k))) k.back = false;
    const talk = this.ctx.runner.dialogue; // (a talk in which the led one herself speaks belongs to her way, also while its first speaker still waits beside her: the
    // queen's walk was cut in its fourth second, and nobody heard what she says on it)
    const hers = k.d.type === 'escort' && talk.cur && talk.cur.conv.lines.some((l) => l.speaker === k.d.target);
    const talking = !!(this.g.cine || (talk.current && (!talk.paused || hers)) || talk.queue.length);
    const gone = hero.distanceTo(flat(k.from));
    if (gone < 150 && (k.t < 3 || talking || (k.d.type === 'reach_unseen' && gone < 60 && this.watched(k.d, hero)))) return;      // unseen: first away from the watchers (are they at the far end of the road he crept 60 m over empty ground, two minutes and a half)
    if (k.d.optional && !this.setOut(k)) return;          // one he need not do: only when he sets out for it himself
    k.fade = 0; darken(this.g, 'road', true); if (this.g.places && this.g.places.soon && k.goal) this.g.places.soon(this.g.f0ToKm(k.goal), 60);          // (what stands there, in pieces while the picture goes dark: putOnRoad finds it)
  }
  // does one of those who must not see him stand near?  (who is not known counts as near)
  watched(d, hero) { const W = P(d, 'watchers'); if (!Array.isArray(W) || !W.length) return true; return W.some((id) => { const l = this.entities(id); return !l.length || l.some((e) => !e.gone && !e.down && flat(e.pos).distanceTo(hero) < 80); }); }
  // who is to be carried lies there still: the road begins when he is on his shoulder.  Whoever did not lift him in three seconds was
  // set down before the camp without him, and walked 1.2 km back and the whole way with him (ch14_the_first_morning_k: 12 minutes)
  toLift(d) { const t = this.ctx.runner && this.ctx.runner.tracker, o = t && t.active.find((x) => x.def.id === d.id), b = o && o.body && o.body(); return !!b && !b.on; }
  // he has somebody on his shoulder and the long road is not cut yet: the metres wait ("Carry the driver to the healers. 1140 m" stood
  // there for three seconds, and 150 m were to be walked)
  waitsForCut(id) { return !!id && this.cuts.some((k) => k.d.id === id && P(k.d, 'carry')) && !this.toLift({ id }); }
  // is what stands before this goal in its stage done?  (all goals of a stage are open at once, the file has them in their order)
  cutTurn(d) {
    const t = this.ctx.runner && this.ctx.runner.tracker; if (!t || !t.stage || t.stage.complete_when === 'any') return true;
    for (const o of t.active) { if (o.def.id === d.id) return true; if (!o.def.optional && (o.state === 'active' || o.state === 'waiting')) return false; }
    return true;
  }
  // he goes there of his own will, before its turn or though he need not: 100 m nearer to it, and no nearer to the goal that is due
  setOut(k) {
    const hero = flat(this.g.heroF0()), left = this.roadLeft(k), t = this.ctx.runner && this.ctx.runner.tracker;
    const first = t && t.active.find((o) => !o.def.optional && o.def.id !== k.d.id && (o.state === 'active' || o.state === 'waiting')), d = first && first.def, id = d && (d.location ?? d.target);
    if (!k.out || k.out.id !== (d ? d.id : null)) k.out = { id: d ? d.id : null, left, from: hero, near: null };
    const km = id && /^loc_/.test(id) ? this.ctx.resolveLocation(id) : null, at = km ? this.g.kmToF0(km) : id ? this.entityPos(id) : null, near = at ? flat(at).distanceTo(hero) : null; if (k.out.near == null) k.out.near = near;
    return left < k.out.left - 100 && hero.distanceTo(k.out.from) >= 100 && (!d || (near != null && near > k.out.near - 10));
  }
  cutRoad(k) {
    const g = this.g, was = g.heroF0(), from = this.farthest(k).clone(), { at, km, mates } = this.putOnRoad(k, from);
    const l = g.locs.get(k.id); if (l && l.name) g.hud.toast(say(g.hud.lang, 'near_place', { p: g.hud.lang === 'hi' ? l.name.hi || l.name.en : l.name.en }), 3);
    const talk = this.ctx.runner.dialogue; if (talk.cur && talk.cur.conv.kind === 'scripted' && talk.speakerTooFar() && !talk.restForGoal()) g.bus.emit('SkipConversation', {});      // its speaker stayed behind
    this.dim(km, 45, mates); { const q = g.f0ToKm(k.goal); if (km && flat(at).distanceTo(flat(k.goal)) < 330 && this.builtTile(q) && !this.toCome(q) && !g.world.tileAt(q.x, q.y)) { this.dark.also = q; this.dark.snap = true; } }          // (he drove into the palace's ground before it was there, and stood a metre under it.  Further off than a small phone loads it comes on his way there)
    const D = this.dark, houses = km && !D.snap && g.clearingNear(k.goal); if (houses) { D.snap = true; D.goal = k.goal; }          // (the houses on the goal's own ground still stood when the way was made)
    // (and the place itself: named before its town was in, it was the designed spot, inside a house; now it is the open ground beside it, where the mark is)
    if (D.snap) D.road = () => { const now = this.ctx && this.ctx.resolveLocation(k.id); if (now) k.goal = g.kmToF0(now); this.putOnRoad(k, from); };          // (the walls there are not known yet: once they are, the way is looked for again; he stood in a yard, 150 m of lanes from a place 80 m off)
    g.hub.log(`road of ${k.d.id} cut: ${Math.round(flat(was).distanceTo(flat(at)))} m, on to ${k.id} from ${k.m} m`);
  }
  // he, and who is on this road with him, are put k.m metres before its end on the way that comes from `from`
  putOnRoad(k, from) {
    const g = this.g; if (g.places && g.places.ensure) g.places.ensure(g.f0ToKm(k.goal)); const back = flat(from).sub(flat(k.goal)).normalize(), side = V(-back.z, 0, back.x);
    const onWay = !P(k.d, 'boat_ride') && this.ways.before(k.goal, from, k.m);          // on the way there, not straight behind it: never in a house or behind a wall
    let at = g.onGround(onWay || k.goal.clone().addScaledVector(back, k.m)); const km = g.f0ToKm(at), built = !!this.builtTile(km);
    if (built && g.world.tileAt(km.x, km.y)) at = g.onGround(g.free(at, 30, 1));
    let yaw = Math.atan2(-back.x, -back.z);
    // on the way and along it, with room for his team or his horse, and dry (set_down.js)
    const body = bodyOn(g, k.d), look = (swim, out = from) => { const r = this.ways.wayBack(k.goal, out, k.m * 1.35, swim); return r && (swim || (r.ok && !r.loose)) && r.path.length > 1 && onLine(g, r.path.map((q) => this.ways.f0(q)), k.m, body, swim); };
    // (a river with no ford lies on the way he comes: a team stood on its far bank and could not get to the palace, ch08.  Then he is
    // set down on the goal's own bank, on the road there that is nearest to where he comes from)
    const bank = () => { for (const t of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) { const r = look(false, g.onGround(k.goal.clone().add(back.clone().applyAxisAngle(V(0, 1, 0), t).multiplyScalar(k.m * 2 + 300)))); if (r) return r; } return null; };
    // (the way from there can be longer than the one that was looked at from the goal's side: then he stands k.m before the end of that one)
    if (body === 'foot' && !P(k.d, 'boat_ride') && this.wayLong(at, k.goal) > k.m * 1.3) { const W = this.ways, c = [W.km(at), ...W.whole(W.km(at), W.km(k.goal), true)].reverse(); let left = k.m / 1000; for (let i = 0; i + 1 < c.length; i++) { const p = c[i], q = c[i + 1], l = Math.hypot(q.x - p.x, q.y - p.y); if (left > l) { left -= l; continue; } const s = W.stand({ x: p.x + (q.x - p.x) * left / l, y: p.y + (q.y - p.y) * left / l }); if (s && dry(g, s)) { at = g.onGround(s); yaw = Math.atan2(p.x - q.x, q.y - p.y); } break; } }
    // (and on wheels or a horse the way from there is dry or a ford to the knee, if any side of the goal has one: the old king's car
    // went through the river to the ferry, up to the axles, ch07: asked with the way he will be led, dry_ground.js)
    const deep = (r) => { const A = this.ways.km(r.at), B = this.ways.km(k.goal); return fordDeep(g, [A, ...(this.ways.ford(A, B) || this.ways.whole(A, B, false) || [])]); };
    const ford = () => { const f = look(false) || bank(); if (!f || deep(f) <= KNEE) return f; const s = this.ways.shallow(() => look(false) || bank()); return s && deep(s) < deep(f) ? s : f; };
    const fit = body !== 'boat' && ((body !== 'foot' && ford()) || look(true));          // (one who drives or rides: a way without a swim first, a lake lay on the straight one)
    if (fit) { yaw = fit.yaw; if (body !== 'foot' || !dry(g, at)) at = fit.at; } else if (body !== 'foot' && body !== 'boat') g.hub.log(`road of ${k.d.id} cut: no room for a ${body} on the way there`);
    // (two ways are as long: he shall face the one he is led along from here, the gold line's)
    if (fit && body !== 'foot' && body !== 'boat') { const c = this.ways.whole(this.ways.km(at), this.ways.km(k.goal), false), q = c && c.map((r) => this.ways.f0(r)).find((r) => Math.hypot(r.x - at.x, r.z - at.z) > 4), w = q ? Math.atan2(q.x - at.x, q.z - at.z) : yaw; if (Math.cos(w - yaw) < 0.4) for (const t of [0, 0.4, -0.4, 0.8, -0.8]) if (roomFor(g, at, w + t, body)) { yaw = w + t; break; } }
    // who is on this road with him (one who follows him or is escorted comes by himself: keepNear)
    const led = [...new Set([...(k.d.type === 'follow' ? this.entities(k.d.target) : []), ...[...g.npcs.values()].filter((n) => !n.gone && n.lead && n.lead.location === k.id)])];
    const along = [...g.npcs.values()].filter((n) => !n.gone && !led.includes(n) && n.task === 'walk_to' && n.taskArgs && n.taskArgs.location === k.id);
    // nobody creeps in on a horse or a chariot: they wait outside
    const mt = k.d.type === 'reach_unseen' && g.c.heroControls && g.c.heroControls.mount;
    if (mt && mt.driving) mt.leaveChariot(); else if (mt && mt.riding) mt.dismount(true);
    if (mt) mt.transit = null;
    this.putHero(at, yaw, side);
    // params.lead_m: he is so far ahead on the same way (beside() alone set him at the player's feet when a corner lay between, and he saw him)
    const m = Number(P(k.d, 'lead_m')) || 0, ahead = m > 6 && k.m > m && this.ways.before(k.goal, at, k.m - m);
    // (before the horses they only stop them: who walks the same way as a driver is set down behind his chariot, to both sides)
    const hm = g.c.heroControls && g.c.heroControls.mount, car = !!(hm && hm.driving);
    [...led, ...along].forEach((n, i) => { if (ahead && !i) { this.moveThing(n, g.onGround(ahead.clone())); return; }
      if (car && !led.includes(n)) { const j = i - led.length; this.moveThing(n, this.ways.beside(at, at.clone().addScaledVector(back, 3 + 1.6 * Math.floor(j / 2)).addScaledVector(side, (j % 2 ? 1 : -1) * 2.6))); return; }
      const to = at.clone().addScaledVector(back, -Math.max(6, m) + 1.6 * Math.ceil(i / 2)).addScaledVector(side, (i % 2 ? 1 : -1) * 1.5 * Math.ceil(i / 2)), spot = this.ways.beside(at, to.clone());
      this.moveThing(n, !i && m > 6 && flat(spot).distanceTo(flat(at)) < m * 0.6 ? g.onGround(g.free(to, 6, 0.6)) : spot); });
    this.meetOnRoad(k, at, side); return { at, km: built ? km : null, mates: [...led, ...along] };
  }
  // whom he meets on this road (a talk with params.during and a person: the potter with his stone, Bhima who watches the
  // carts) stands by the rest of it, with those who speak there: they stayed 550 m behind on the part that was cut
  meetOnRoad(k, at, side) {
    for (const o of this.ctx.runner.tracker.active) {
      if (o.state !== 'active' || !P(o.def, 'during') || o.started || !/^npc_/.test(o.def.target || '')) continue;
      const conv = this.ctx.conversation(P(o.def, 'conversation')); if (!conv || k.m < 60) continue;
      const spot = this.ways.before(k.goal, at, k.m - 35) || at.clone().lerp(k.goal, 35 / k.m);
      [...new Set([o.def.target, ...conv.lines.map((l) => l.speaker)])].filter((x) => /^npc_/.test(x)).forEach((id, i) => { for (const x of this.entities(id)) if (!x.lead && !x.escort && x.task !== 'walk_to') this.moveThing(x, this.g.onGround(this.ways.beside(spot, spot.clone().addScaledVector(side, i ? -4.5 : 3)))); });
    }
  }
  // a talk that waits for a speaker far away (over 150 m) is dropped after a while: he will not hear the end, and every
  // later talk would wait behind it
  dropFarTalk(dt) {
    const talk = this.g.runner.dialogue, c = talk.cur; let far = false;
    if (c && talk.paused && c.conv.kind === 'scripted') { const line = c.conv.lines[Math.min(talk.line, c.conv.lines.length - 1)]; const d = line && c.ctx.playerDistanceTo(line.speaker); far = d != null && d > 150; }
    this.farT = far ? (this.farT || 0) + dt : 0; if (this.farT > 6) { this.farT = 0; this.g.bus.emit('SkipConversation', {}); }
  }
  // the hero is put at another place, with the horse or the chariot he has
  putHero(at, yaw = this.g.state.yaw, side = V(1, 0, 0)) {          // (no direction given: his own; a chariot without one drove to nowhere, "NaN m")
    const g = this.g, was = g.heroF0();
    g.placeHero(at.clone(), yaw);
    // the horse or the chariot under him, or the horse he left close by
    const mt = g.c.heroControls && g.c.heroControls.mount;
    if (mt) {
      const x = mt.riding ? mt.horse : mt.driving ? mt.chariot : null; const h = mt.horse;
      if (x) { x.pos.copy(g.state.pos); x.yaw = yaw; } else if (h && h.state !== 'ridden' && flat(h.pos).distanceTo(flat(g.sceneOf(was))) < 60) { h.pos.copy(g.sceneOf(g.onGround(at.clone().addScaledVector(side, 2.6)))); h.yaw = yaw; h.state = 'waiting'; }
    }
  }
  // params.start_at (a place): the scene is there, the player is brought to it in the dark (nobody walks back 3 km to
  // hear a talk); the mission puts the other people there itself
  // params.start_car (a chariot of the mission): he gets off, and the one he came on stands where the mission stands it, its nose to params.start_face.  (He
  // talked to the captain from the car, a second one stood behind him, and the duel began between the horses)
  // (from the first moment on: he sat on his car while the captain was shown, and the copy stood in it, 4.7 m deep)
  ownCar(x) { const g = this.g, m = g.c.heroControls && g.c.heroControls.mount, c = m && m.chariot; return c && (m.driving || flat(c.pos).distanceTo(flat(g.sceneOf(x.pos.clone()))) < 60) ? c : null; }
  ownCarComes(p) { const st = this.ctx && this.ctx.stage; if (p.localId && st && (st.objectives || []).some((o) => P(o, 'start_car') === p.localId) && this.ownCar(p)) takeStanding([p]); }
  startCar(id, face) {
    const g = this.g, m = g.c.heroControls && g.c.heroControls.mount, x = this.entities(id).find((e) => this.isProp(e) && e.look && e.car); if (!m || !x) return;
    const c = this.ownCar(x); if (m.driving) m.leaveChariot();
    const km = face && this.ctx.resolveLocation(face), to = km && g.kmToF0(km), yaw = to ? Math.atan2(to.x - x.pos.x, to.z - x.pos.z) : null; if (yaw !== null && roomFor(g, x.pos, yaw, 'team')) x.look.rotation.y = yaw;
    if (c) { c.pos.copy(g.sceneOf(x.pos.clone())); c.yaw = x.look.rotation.y; c.speed = 0; takeStanding([x]); } else { x.driven = false; x.obj.visible = true; }
  }
  startAt(id, near = 40, face = null) {          // (params.start_near_m: how near he must be to stay where he is; params.start_face: a place he looks to, else north)
    const g = this.g, km = this.ctx.resolveLocation(id); if (!km) return;
    const to = g.kmToF0(km); if (flat(to).distanceTo(flat(g.heroF0())) < near) return;
    const loaded = !!g.world.tileAt(km.x, km.y); const at = to.clone().add(V(0, 0, 3.2)); const fk = face && this.ctx.resolveLocation(face), look = fk && g.kmToF0(fk);
    this.putHero(g.onGround(loaded || g.world.land ? dryStart((p) => g.ground(p), (p) => g.free(p, 3, 0.6), to, g.free(at, 8, 0.6)) : at), look ? Math.atan2(look.x - to.x, look.z - to.z) : Math.PI, V(1, 0, 0));
    this.dim(this.builtTile(km) ? km : null); this.dark.scene = true; g.hub.log(`the player is brought to ${id}`);
  }
  // the walls there are known now: the road, or the spot, once more
  layAgain(D) { D.snap = false; if (D.road) D.road(); else this.putHero(this.g.onGround(this.g.free(this.g.heroF0(), 30, 1)), this.g.state.yaw, V(1, 0, 0)); }
  // the built pieces round km (90 m: the palace stands on two) that are not in the world
  missing(km) { const l = new Set(); for (const x of [-0.09, 0, 0.09]) for (const y of [-0.09, 0, 0.09]) { const q = { x: km.x + x, y: km.y + y }, t = this.builtTile(q); if (t && !this.g.world.tileAt(q.x, q.y)) l.add(t); } return [...l]; }
  // the piece of the map he is on, or the next one, is not in yet and the picture will not stay dark for it: he stands where nothing of it will stand
  // (coming_ground.js), with those who go this road with him; D.near: how far he may be put aside for that
  standFree(D) {
    D.blind = true; D.t = Math.min(D.t, 0.2); const g = this.g, C = this.coming, yaw = g.state.yaw, h = g.heroF0(), k = g.f0ToKm(h), m = g.c.heroControls && g.c.heroControls.mount, body = m && m.driving ? 'team' : m && m.riding ? 'horse' : 'foot';
    const dryAt = (q, w) => { const p = g.kmToF0(q); return dry(g, p) && (!g.world.tileAt(q.x, q.y) || roomFor(g, g.onGround(p), w, w === undefined ? 'foot' : body)); }, q = C.free(k, yaw, body, D.near, dryAt) || (D.near > 20 && C.free(k, yaw, body, 130, dryAt)), side = V(Math.cos(yaw), 0, -Math.sin(yaw)); if (q && (Math.hypot(q.x - k.x, q.y - k.y) > 1e-6 || q.yaw !== yaw)) this.putHero(g.onGround(g.kmToF0(q)), q.yaw, side);
    const at = g.heroF0(); for (const n of D.mates || []) { const p = g.f0ToKm(n.pos.clone().add(flat(at).sub(flat(h)))), s = C.free(p, 0, 'foot', 12, (x) => dryAt(x)); if (s && !n.gone) this.moveThing(n, g.onGround(g.kmToF0(s))); }
    g.hub.log(`the ground at ${k.x.toFixed(4)},${k.y.toFixed(4)} is not in yet: he stands ${q ? Math.round(Math.hypot(q.x - k.x, q.y - k.y) * 1000) + ' m from there, where nothing will stand' : 'there'}`);
  }
  // near: how far he may be put aside when the piece of the map there is late (a scene has him at its own place); mates: who goes with him
  dim(km, near = 6, mates = []) { const gone = km ? this.missing(km) : [], spot = gone.length ? km : null, late = gone.some((t) => !content.tileReady(t, this.g.world.base)); if (km && this.toCome(km)) km = null; darken(this.g, 'road', true); const D = this.dark = { t: 0, at: performance.now(), km, snap: !!km && !this.g.world.tileAt(km.x, km.y), spot, late, near, mates, most: late ? LATE_S : near < 20 ? SCENE_S : ROAD_S }, land = this.g.world.land;
    if (!km && land) { D.wait = true; land.ready(this.g.f0ToKm(this.g.heroF0()), 3500).catch(() => {}).then(() => { D.wait = false; }); }      // off the built tiles: until the land round him is drawn (a bank was under water for a moment)
  }
  // he was set down far from where he was (a Retry, a checkpoint, the start of a scene): dark until the houses on the open
  // ground there are gone (a room stood in the walls of the house it replaces), at most CLEAR_WAIT_S
  setDown(p) { if (!this.dark && this.g.clearingNear(p)) this.dim(this.g.f0ToKm(p)); }
  light() { const D = this.dark; this.dark = this.coming = null; darken(this.g, 'road', false); if (D && D.words) this.sayAgain(D.words); }
  // a scene begins in the dark: nobody speaks, no goal and no clock runs before the light (hub.dark, game.js), and the first words, which
  // stood on the black already, are said when he sees who says them
  holdWords(D) { const talk = this.ctx && this.ctx.runner && this.ctx.runner.dialogue, c = talk && talk.cur; if (D.words || !c || !c.conv || talk.line !== (c.from || 0) || talk.waitingChoice) return; D.words = c; this.g.hud.showSubtitle(null); }
  sayAgain(c) { const talk = this.ctx && this.ctx.runner && this.ctx.runner.dialogue; if (talk && talk.cur === c && talk.line === (c.from || 0) && !talk.waitingChoice) { talk.lineLeft = 0; talk.showPage(); } }
  stageFailTimer() {
    const c = this.ctx; const f = (c.stage.fail || []).find((x) => x.when && x.when.type === 'timer_expired');
    const t = f && c.timers.get(f.when.timer); return t && t.running ? t : null;
  }
  // a chase is done (never before: who is only passed close by runs on).  Whom it was after stands still, or he ran on from his own
  // judgment and the talk waited till the player had him again (the cattle thief, 100 to 1600 s); who got away (lost_flag) is far off, and runs
  caughtNow(d) {
    if (!isChase(d)) return; const hero = flat(this.g.heroF0()), whom = typeof P(d, 'chase') === 'string' ? P(d, 'chase') : d.target;
    for (const x of this.entities(whom)) if (x.task === 'flee' && flat(x.pos).distanceTo(hero) < Math.max(8, (Number(P(d, 'catch_m')) || 0) + 4)) { x.task = null; x.flight = null; }
  }
  onObjectiveEnd(e) {
    if (this.ox && e.type === 'drive_chariot') this.logs(false);
    if (e.type === 'drive_chariot') for (const o of this.activeDefeat()) if (o.def.id !== e.objectiveId) stepDownForFight(this.g, o.def, this.ctx.stage, true);
    const over = e.type === 'drive_chariot' && this.ox && this.ctx.stage.objectives.find((o) => o.id === e.objectiveId); if (over && P(over, 'leave_cart')) { this.standCart(); this.vehicle = null; }
    this.loads.end(e.objectiveId);
    this.pickups = this.pickups.filter((p) => { if (p.objectiveId !== e.objectiveId) return true; this.g.root.remove(p.mesh); return false; });
    for (const x of [...this.g.npcs.values(), ...this.g.props.values()]) {
      if (x.escort === e.objectiveId) x.escort = null;
      if (x.fetch === e.objectiveId) x.fetch = null;
      if (x.chasedFor && x.chasedFor.id === e.objectiveId) x.chasedFor = null;
      if (x.lead && x.lead.objectiveId === e.objectiveId) { x.ledTo = x.lead.location; x.lead = null; if (x.glance) { x.glance = false; x.faceTarget = null; } }
      if ((x.pace && x.pace.objectiveId === e.objectiveId) || x.carFor === e.objectiveId) { x.pace = null; x.carFor = null; this.paceCar(x, false); }
    }
    if (this.cuts.some((k) => k.d.id === e.objectiveId)) { this.cuts = this.cuts.filter((k) => k.d.id !== e.objectiveId); if (!this.dark) this.light(); }
    if (this.race && this.race.objectiveId === e.objectiveId) this.endRace();
    if (this.mgWait.length) this.mgWait = this.mgWait.filter((w) => w.objectiveId !== e.objectiveId || this.unmark(w));
    if (this.mg && this.mg.objectiveId === e.objectiveId) this.closeMinigame();
    const nb = this.boards.length; this.boards = this.boards.filter((b) => b.objectiveId !== e.objectiveId);
    if (nb !== this.boards.length) { if (!this.g.choice) this.g.hud.choices(null); if (this.plan.open && !this.boards.some((b) => b.objectiveId === this.plan.objectiveId)) this.plan.close(); this.drawBoard(); }
    if (e.objectiveId === this.targetsFor) this.clearTargets();
  }
  reset(keepVehicle) {
    for (const p of this.pickups) this.g.root.remove(p.mesh);
    if (this.dark || this.cuts.some((k) => k.fade != null)) this.light(); this.cuts = [];
    this.pickups = []; this.getsOn = null; this.loads.reset(); this.inArms && this.inArms.reset(); this.companies && this.companies.reset(); this.apart.reset(); this.endRace(); this.mgWait.forEach((w) => this.unmark(w)); this.mgWait = []; this.closeMinigame(); this.boards = []; this.plan.close(); this.clearTargets();
    for (const x of [...this.g.npcs.values()]) if (x.group) this.g.despawnNpc(x.id);   // world groups come again with their objective
    if (!keepVehicle && this.vehicle) { this.vehicle = null; this.g.bus.emit('PlayerVehicleChanged', { vehicle: null }); }
    this.g.c.heroControls?.tactics?.reset();          // arrows in flight, loose horses (player/tactics.js)
  }

  // ---- collect: glints to pick up (the target's own spawned things, else at the objective's place)
  setupCollect(d) {
    const g = this.g; const c = this.ctx; const n = d.count > 0 ? d.count : 1;
    const ents = this.entities(d.target).filter((x) => !(x.pickups && x.pickups.length));   // ch01's spent arrows pick themselves up
    if (this.entities(d.target).some((x) => x.pickups && x.pickups.length)) return;
    const spots = [], end = P(d, 'trail_to') && this.entityPos(P(d, 'trail_to')), from = end && this.entityPos(P(d, 'trail_from')) || g.heroF0(), apart = this.apart.lay(d, ents);
    if (apart) spots.push(...apart);
    else if (end) {      // params.trail_to: a trail of dropped things from the hero (or trail_from) to a place, the last one shortly before it
      let q0 = from; for (const q of this.trailSpots(d, from, end)) { spots.push({ pos: q, itemId: d.target.startsWith('item_') ? d.target : null, entityId: ents[0] && ents[0].id, tag: d.target, trail: P(d, 'trail_look') || 'heap', glint: !d.location && !P(d, 'spot_by') && flat(q).distanceTo(flat(q0)) > TRAIL_M }); q0 = q; }          // (glint: the pieces lie far apart, and each is small)
    } else if (ents.length) {
      const on = P(d, 'on') && ents.length === 1 && this.entities(P(d, 'on')).find((x) => this.isProp(x) && x.look), per = Math.ceil(n / ents.length);
      // params.on (a chariot): the marks are at its two wheels and at the end of its axle pole, not strewn over it
      if (on) { const y = on.look.rotation.y, W = [[1.25, 0], [-1.25, 0], [0.5, -1.35], [-0.5, -1.35], [1.25, 0.8], [-1.25, 0.8]]; for (let i = 0; i < n; i++) { const [a, b] = W[i % W.length]; spots.push({ pos: on.pos.clone().add(V(Math.cos(y) * a + Math.sin(y) * b, 0, -Math.sin(y) * a + Math.cos(y) * b)), entityId: ents[0].id, on: on.id, tag: ents[0].localId }); } }
      else for (const x of ents) for (let i = 0; i < per && spots.length < n; i++) { const r = Number(P(d, 'spread_m')) || (i > 0 ? 0.8 : 0); spots.push({ pos: x.pos.clone().add(V(Math.sin(i * 2.4) * r, 0, Math.cos(i * 2.4) * r)), entityId: x.id, tag: x.localId, heap: per > 1 && r <= 0.8 ? (P(d, 'watchers') || P(d, 'late_after_s') ? HEAP_FAST_S : HEAP_S) : 0 }); }          // (params.spread_m: each that far from the middle, not in one heap)
    } else {
      const placeId = d.location ?? P(d, 'from') ?? P(d, 'search') ?? P(d, 'herd_from') ?? null;
      let base = typeof placeId === 'string' ? this.entityPos(placeId) : null;
      if (!base) {
        const hero = g.heroF0(); const fwd = V(Math.sin(g.state.yaw), 0, Math.cos(g.state.yaw));
        base = hero.addScaledVector(fwd, 6);
        this.gap('systems', 'collect:' + d.id, `collect ${d.id}: '${d.target}' is not a spawned thing and has no place: pickups put next to the player`);
      } else if (!ents.length && !(d.target || '').startsWith('item_')) this.gap('systems', 'collect:' + d.id, `collect ${d.id}: '${d.target}' was never spawned: pickups at ${placeId}`);
      for (let i = 0; i < n; i++) { const a = i * 2.39996; const r = 1.5 + 1.1 * Math.sqrt(i); spots.push({ pos: base.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)), itemId: (d.target || '').startsWith('item_') ? d.target : null, tag: d.target }); }
    }
    const drift = P(d, 'drift');      // { from: a place, out_m, toward: a place, mps, prop }: the thing floats down the river to the objective's place
    if (drift && spots.length) this.setDrift(spots[0], drift);
    const see = P(d, 'spot_by') ? Number(P(d, 'see_m')) || 16 : 0;      // seen from a chariot, not picked up by hand
    const views = P(d, 'observe'), behind = P(d, 'observe_to') || [], far = P(d, 'observe_m') || []; spots.forEach((s, i) => this.addPickup({ ...s, objectiveId: d.id, see, view: Array.isArray(views) ? views[i] : null, viewS: P(d, 'hold_focus_s'), behind: behind[i], viewM: far[i] }));
    this.loads.begin(d); if (!see && !drift) g.settled.aside(); if (!see && !drift) for (const p of this.pickups) if (p.objectiveId === d.id) g.settled.piece(p);          // (each piece where a man can come to it)
    void c;
  }
  // where a goal without a place of its own is (mission.js toThing): the nearest thing still to be taken, kept until he has it; with full
  // arms the place it goes to; the one who is chased, led or brought something.  Of a trail the next piece in its order while it is far
  // off (the cakes of lac lay 90 m apart round four corners: nobody could find even the first), none when it lies before him; not what is
  // counted as he drives past.  A goal with a place too, once he has come there: the mark stayed at the first of eight pegs, 139 m behind him
  markOf(d, placed) {
    const g = this.g, hero = flat(g.heroF0()), L = this.loads, m = (e) => flat(e.pos).distanceTo(hero); if (P(d, 'spot_by') && !isApart(d)) return null;
    if (P(d, 'carts')) return this.kampilya.markOf(d);          // (the cart that burns, the man with the torch)
    if (P(d, 'fetch_m')) { const x = this.entities(d.target).find((e) => e.fetch === d.id && !e.gone); return x ? { key: x.id, pos: g.f0ToKm(x.pos), follow: x.id } : null; }          // (first to the one who waits, then to the place)
    if (L.def && L.def.id === d.id && L.on) { const to = L.goal(); return to && { key: 'to', pos: g.f0ToKm(to) }; }
    if (d.type === 'collect' ? !placed || !isApart(d) || this.apart.near(d, m) || this.pickups.some((p) => p.objectiveId === d.id && p.taken) : d.type === 'deliver') {
      const mine = this.pickups.filter((p) => p.objectiveId === d.id && !p.taken);
      if (mine.length) {
        const trail = P(d, 'trail_to'), by = placed && d.type === 'collect' && !isApart(d); if (mine[0].drift) { const q = mine[0].pos; return { key: `drift ${Math.round(q.x / 2)} ${Math.round(q.z / 2)}`, pos: g.f0ToKm(q) }; } if (by && !this.come(d, mine, m)) return null;          // (what floats down the river takes the mark along, two metres at a time: it was at the ferry, a hundred metres on, where the pot never came in the time there is)
        if (trail) this.marked = mine[0]; else if (!mine.includes(this.marked)) this.marked = mine.sort((a, b) => m(a) - m(b))[0]; const p = this.marked;
        const lone = trail && !by; if (!(lone || by) || m(p) > (lone ? EYES_M : TRAIL_M)) this.eyesOn = null; else if (!this.eyesOn || this.eyesOn.p !== p) this.eyesOn = { p, t: g.simT };
        if ((trail || by) && P(d, 'marked') !== true && m(p) <= (lone ? EYES_M : TRAIL_M) && !(this.eyesOn && g.simT - this.eyesOn.t > EYES_S) && !(by && flat(p.pos).distanceTo(flat(this.entityPos(d.location) || p.pos)) > TRAIL_M)) return null; return { key: 'p' + this.pickups.indexOf(p), pos: g.f0ToKm(p.pos) };          // (by: with the place far behind him, the mark stays on the piece until he has it; beside it, too, after EYES_S: at the stable of Gandhara the place's mark was out, for he stood in it, and the pin two steps on had none.  params.marked: always, a dark shed and a clock)
      }
    }
    const whom = placed ? null : { follow: P(d, 'chase'), drive_chariot: P(d, 'chase'), escort: d.target, deliver: P(d, 'deliver_to') || d.target, defeat: P(d, 'must_catch') === true && d.target }[d.type], id = typeof whom === 'string' ? whom : d.type === 'follow' ? d.target : null;
    const x = id && !placed && !id.startsWith('item_') ? this.entities(id).filter((e) => !e.gone && e.pos && (d.type !== 'defeat' || (e.task === 'flee' && !e.down))).sort((a, b) => m(a) - m(b))[0] : null;          // (one who is to be caught: while he runs)
    return x ? { key: x.id, pos: g.f0ToKm(x.pos), follow: x.id } : null;
  }
  // has he come to the place of the goal (or taken one of its things)
  come(d, mine, m) {
    if (mine.some((p) => p.come) || this.pickups.some((p) => p.objectiveId === d.id && p.taken)) return true; const at = this.entityPos(d.location);
    return mine[0].come = !at || m({ pos: at }) < Math.max(TRAIL_M, Math.min(d.radius_m || 0, 30));
  }
  // where the pieces of a trail lie: on the line from -> end, or through the corners of params.trail_way (km points: a
  // cart keeps to the streets; laid straight through the houses, a piece lay in a walled yard)
  trailSpots(d, from, end) {
    const n = d.count > 0 ? d.count : 1, way = P(d, 'trail_way'), pts = [flat(from), ...(Array.isArray(way) ? way.map(([x, y]) => flat(this.g.kmToF0({ x, y }))) : []), flat(end)], out = [];
    let total = 0; for (let i = 1; i < pts.length; i++) total += pts[i].distanceTo(pts[i - 1]);
    const L = Math.max(4, total - (Number(P(d, 'short_m')) || 9)), wide = Math.min(way ? 1.2 : 4, L * 0.05);
    for (let k = 1; k <= n; k++) {
      let m = (L * k) / n, i = 1; for (; i < pts.length - 1 && m > pts[i].distanceTo(pts[i - 1]); i++) m -= pts[i].distanceTo(pts[i - 1]);
      const u = pts[i].clone().sub(pts[i - 1]), l = u.length(); u.normalize();
      out.push(this.g.spot(pts[i - 1].clone().addScaledVector(u, Math.min(m, l)).addScaledVector(V(u.z, 0, -u.x), k < n ? Math.sin(k * 2.7) * wide : 0), 6, 0.6));
    }
    return out;
  }
  setDrift(s, r) {
    const g = this.g, a = this.entityPos(r.from), t = this.entityPos(r.toward); if (!a || !t) return;
    const out = flat(t).sub(flat(a)).normalize().multiplyScalar(Number(r.out_m) || 30);
    const end = s.pos.clone().add(out); s.pos = a.clone().add(out);
    s.drift = { v: flat(end).sub(flat(s.pos)).normalize().multiplyScalar(Number(r.mps) || 0.8), end, prop: r.prop || null }; g.onGround(s.pos); s.pos.y = Math.max(s.pos.y, WATER_Y);
  }
  setupDeliver(d) {
    const c = this.ctx; const item = (d.target || '').startsWith('item_') ? d.target : P(d, 'item');
    if (!item || typeof item !== 'string' || c.hub.inventory.count(item) >= (d.count > 0 ? d.count : 1)) return;
    const from = ['pick_up_at', 'pickup_at', 'fill_at', 'collect_from', 'reload_at'].map((k) => P(d, k)).find((x) => typeof x === 'string');
    const at = from && this.entityPos(from);
    if (!at) return;            // something else gives it (an earlier objective of the stage, a choice); else the test reports it
    const n = d.count > 0 ? d.count : 1;
    for (let i = 0; i < n; i++) this.addPickup({ pos: at.clone().add(V(Math.cos(i) * 1.2, 0, Math.sin(i) * 1.2)), itemId: item, objectiveId: d.id, give: true });
    this.gap('systems', 'deliver:' + d.id, `deliver ${d.id}: ${item} is picked up at ${from} (preview pickup)`);
  }
  addPickup(p) {
    const bar = /iron|bloom|ingot/.test(`${p.itemId || ''} ${p.tag || ''}`);       // iron looks like iron: a dark bar, not a glint
    const mesh = bar ? new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.14), new THREE.MeshStandardMaterial({ color: 0x55504c, roughness: 0.6, metalness: 0.5 })) : new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
    this.g.onGround(p.pos); if (!p.drift && this.g.earlyGround && this.g.earlyGround.early(p.pos)) p.earlyY = p.pos.y; mesh.position.copy(p.pos).add(V(0, 0.35, 0)); this.g.root.add(mesh);
    const own = p.trail ? plainProp(p.trail, null) : p.apart ? this.apart.mesh(p.apart) : null;
    if (own) { const m = own; m.position.copy(p.pos); this.g.root.remove(mesh); if (p.glint) { mesh.position.set(0, 0.75, 0); m.add(mesh); } this.g.root.add(m); p.still = true; this.pickups.push(this.g.settled.put({ ...p, mesh: m, taken: false }, 'pickup')); return; }
    const q = { ...p, mesh, taken: false }; this.pickups.push(q); if (!p.entityId && !p.drift) this.g.settled.put(q, 'pickup');
  }
  // A piece laid while he was far away has the height of the land's formula; the ground drawn where he walks is a grid, in a
  // ravine metres beside it (two baskets of fruit hung in the air, one lay under the earth).  As he comes near it is set on that
  // ground.  Only one that still has the formula's height, or the one it was laid with before a town's tile was in (inside
  // a tile the formula changes when it comes): what lies on a floor, a cart or a table stays there
  toGround(p, hero) {
    const W = this.g.world, L = W.land; if (!L || !L.fn || flat(p.pos).distanceTo(flat(hero)) > 80) return; const k = this.g.f0ToKm(p.pos);
    if (p.pos.y !== p.earlyY && Math.abs(p.pos.y - L.fn.height(k.x, k.y)) > 0.02) return; const y = W.heightAt(this.g.sceneOf(p.pos), false); if (y === null || Math.abs(y - p.pos.y) < 0.03) return;
    p.mesh.position.y += y - p.pos.y; p.pos.y = y;
  }
  updatePickups(t) {
    const hero = this.g.heroF0();
    for (const p of this.pickups) {
      if (p.taken) continue;
      if (!p.drift && !(t < p.lookT && t > p.lookT - 5)) { p.lookT = t + 0.5; this.toGround(p, hero); }
      if (!p.still) p.mesh.rotation.y = t * 2;
      if (p.drift && flat(p.pos).distanceTo(flat(p.drift.end)) > 1) {
        p.pos.addScaledVector(p.drift.v, Math.min(0.1, Math.max(0, t - (p.drift.t ?? t)))); p.mesh.position.set(p.pos.x, p.pos.y + 0.6, p.pos.z);
        for (const x of p.drift.prop ? this.entities(p.drift.prop) : []) this.moveThing(x, p.pos.clone());
      }
      if (p.drift) p.drift.t = t;
      if (flat(p.pos).distanceTo(flat(hero)) > (p.see || 1.3)) continue;
      if (this.loads.carries(p)) { this.loads.take(p); continue; }
      // what lies in one heap is taken piece by piece, by hand: eight baskets of earth, six ropes to cut were "done" in the
      // step in which he came to them, and the goal was gone before he had read it
      if (p.heap && !p.view) { if (t < (this.heapAt || 0) && t > (this.heapAt || 0) - 5) continue; this.heapAt = t + p.heap; const C = this.g.c && this.g.c.heroControls; if (C && C.heroGesture && !this.vehicle && (this.g.state.speed || 0) < 0.6) C.heroGesture('work_tend', p.heap); }
      p.taken = true; this.g.root.remove(p.mesh); if (p.done) this.apart.leave(p);
      if (p.itemId) this.g.hub.inventory.give(p.itemId, 1);
      const mine = this.pickups.filter((x) => x.objectiveId === p.objectiveId), n = `${mine.filter((x) => x.taken).length} / ${mine.length}`;       // (counted before: with the last one the goal ends and clears its things, and it said 0 / 0)
      const took = () => { this.g.bus.emit('ItemPicked', { entityId: p.entityId ?? null, itemId: p.itemId ?? null, tag: p.tag ?? null, count: 1 }); this.g.hud.toast(n, 1.2); };
      if (p.view) { this.view.show(p.view, p.viewS, took, p.behind, p.viewM); break; }
      took();
    }
  }

  // ---- vehicles: drive_chariot puts the player on the target vehicle (the preview has no driving: he moves on foot speed x 5)
  mount(d) {
    const c = this.ctx;
    let v = d.target && !d.target.startsWith('loc_') ? d.target : null;
    if (!v) v = typeof P(d, 'vehicle') === 'string' ? P(d, 'vehicle') : null;
    if (!v && this.vehicle && !this.ox && c.cleanup.some((x) => x.kind === 'prop' && x.localId === this.vehicle)) v = this.vehicle;          // (he keeps the car he is on: from the reserve chariot he was put on Karna's, whose horses are white)
    if (!v) { const e = c.cleanup.find((x) => x.kind === 'prop' && VEHICLE.test(x.model || '')); if (e) v = e.localId; }
    if (!v) v = 'chariot';
    if (this.vehicle !== v) {
      // (from the bullock cart onto a chariot in the same mission: the cart goes, and his team is his again.  He would have hunted the king's horses with oxen)
      const M = this.g.c.heroControls && this.g.c.heroControls.mount; if (this.ox && P(d, 'cart') !== true && M) { if (M.driving) M.leaveChariot(); this.leaveCart(); }
      this.vehicle = v; if (P(d, 'cart') === true) this.takeCart(v);
      if (this.ox && P(d, 'load')) this.logs(true, P(d, 'load'));
      this.carHere(d); if (this.ox) this.ownAside();
      this.g.bus.emit('PlayerVehicleChanged', { vehicle: v });
    } else takeStanding(this.entities(v).filter((x) => this.isProp(x)));
    this.gap('systems', 'vehicle', 'no driving or riding: drive_chariot puts the player on the vehicle, which moves with him');
  }
  // the chariot or cart the mission itself stood there: the one he drives when an objective names none (he drove a
  // second one of his own on the same spot, solid.js)
  missionCar(not = []) { const e = this.ctx && this.ctx.cleanup.filter((x) => x.kind === 'prop' && /chariot/.test(x.model || '') && !/broken|wheel|sunk|stuck|rival/.test((x.model || '') + (x.localId || '')) && !not.includes(x.localId)); return e && e.length === 1 ? e[0].localId : null; }          // (only when there is just the one)
  // his chariot is brought to him: getting on puts him where it stands (player/mount.js), and he left it on another road
  carHere(d) {
    const g = this.g, m = g.c.heroControls && g.c.heroControls.mount; if (!m || m.driving) return;
    this.carAt = this.carSpot(d); if (!m.chariot) return; const at = this.carAt;
    m.chariot.pos.copy(at ? at.pos : g.state.pos); m.chariot.yaw = at ? at.yaw : g.state.yaw; if (!at) m.beforeDoor(m.chariot);
  }
  // where the team stands that he gets on to (scene): where the mission stood that chariot, when it is near; else close to
  // him, facing along his way, with room for the horses.  It was put on the very spot where he stood, turned as he was: he had
  // brushed a horse by the stables, and Kunti's chariot stood with its noses against a porch
  carSpot(d) {
    const g = this.g, hero = g.heroF0(), at = (p, yaw) => ({ pos: g.sceneOf(p.clone()), yaw });
    const x = this.entities(this.vehicle).find((e) => this.isProp(e) && e.look && flat(e.pos).distanceTo(flat(hero)) < 60); if (g.places) g.places.ensure(g.f0ToKm(x ? x.pos : hero), 90); if (x) noteCar(g, 'he takes the reins', x.pos, x.look.rotation.y);
    if (x && roomFor(g, x.pos, x.look.rotation.y, 'team') && lane(g, x.pos, x.look.rotation.y, 'team')) return at(x.pos, x.look.rotation.y);
    let yaw = g.state.yaw; const to = d && d.location && this.ctx && this.ctx.resolveLocation(d.location), r = to && this.ways.planNow(g.f0ToKm(hero), to, true, 0.3), q = r && (r.path || []).find((p) => flatM(p, g.f0ToKm(hero)) > 5); if (q) { const f = this.ways.f0(q); yaw = Math.atan2(f.x - hero.x, f.z - hero.z); }
    const s = parkAt(g, x ? x.pos : hero, yaw, 'team', 14, true) || parkAt(g, x ? x.pos : hero, yaw, 'team') || (x && parkAt(g, hero, yaw, 'team')); return s && !(g.places && g.places.outside(s.at)) ? at(s.at, s.yaw) : null;          // (never in a room: mount.js beforeDoor)
  }
  // params.cart: he drives the village's slow bullock cart, not a chariot (player/rides.js puts a taken cart under him the
  // same way).  His own chariot waits; it is his again when the mission is over and he has stepped down
  takeCart(v) {
    const g = this.g, m = g.c.heroControls && g.c.heroControls.mount; if (!m) return;
    if (m.riding) m.dismount(true);
    if (this.ox) return;
    const C = makeChariot(true), horses = []; this.ox = { C, own: m.chariot }; m.driving = false; if (m.chariot) m.chariot.state = 'waiting';
    m.chariot = { C, horses, pos: g.state.pos.clone(), yaw: g.state.yaw, speed: 0, state: 'waiting', vehicleId: v, wheelA: 0, speeds: OX_SPEED };
    if (this.entities(v).some((x) => /covered/.test(x.model || ''))) cover(C.g);
    C.g.position.copy(m.chariot.pos); C.g.rotation.y = m.chariot.yaw; m.scene.add(C.g);
    // the two bullocks are harnessed as soon as their model is there
    const have = g.world.animals && g.world.animals.src && g.world.animals.src.get('bullock');
    (have ? Promise.resolve(have.g) : new Promise((ok, fail) => gltfLoader().load(g.c.base + 'animals/bullock.glb', ok, undefined, fail))).then((src) => {
      for (const x of [-0.56, 0.56]) { const b = makeHorse(src); b.o.position.set(x, 0, CHARIOT.horseZ + 0.1 - b.minZ); C.g.add(b.o); horses.push(b); }
    }).catch(() => this.g.hub.log('no bullock model'));
  }
  // his own chariot waits beside the cart, not in it (both were stood on the one spot of the mission)
  ownAside() {
    const g = this.g, o = this.ox.own, c = g.c.heroControls.mount.chariot; if (!o || !o.C || !c || flat(o.pos).distanceTo(flat(c.pos)) > 6.5) return;
    const p = flat(c.pos).sub(flat(g.root.position)), f = V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), r = V(f.z, 0, -f.x);
    for (const [a, b] of [[4, 0], [-4, 0], [5, -4], [-5, -4], [0, -8], [7, 0], [-7, 0]]) { const q = g.onGround(p.clone().addScaledVector(r, a).addScaledVector(f, b)); if (!dry(g, q) || !roomFor(g, q, c.yaw, 'team')) continue; o.pos.copy(g.sceneOf(q)); o.yaw = c.yaw; o.C.g.position.copy(o.pos); o.C.g.rotation.y = o.yaw; return; }
  }
  // params.load: what lies on the cart until it is there.  'timber': logs to both sides of him; 'iron': the iron man, on his
  // back behind him, his feet over the open end
  logs(on, load) {
    const X = this.ox; if (!X || (!on && !X.logs)) return;
    if (!X.logs) {
      const g = X.logs = new THREE.Group(), y = CHARIOT.deck, put = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, y + py, pz); m.castShadow = true; g.add(m); };
      if (load === 'iron') {
        const mat = new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.45, metalness: 0.6 }), rod = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 8).rotateX(Math.PI / 2);
        put(rod(0.24, 0.5), mat, 0, 0.42, -0.55); put(new THREE.SphereGeometry(0.15, 10, 8), mat, 0, 0.45, 0.02);
        for (const x of [-1, 1]) { put(rod(0.075, 0.55), mat, 0.33 * x, 0.42, -0.55); put(rod(0.1, 0.75), mat, 0.13 * x, 0.4, -1.3); }
      } else if (load === 'stone') {          // six dressed blocks, two by two
        const mat = new THREE.MeshStandardMaterial({ color: 0xa89f8c, roughness: 0.95 }), box = new THREE.BoxGeometry(0.42, 0.34, 0.5);
        for (const [i, z] of [0.02, -0.55, -1.12].entries()) for (const x of [-1, 1]) put(box, mat, 0.23 * x + 0.02 * i, 0.22, z + 0.03 * x);
      } else if (load === 'gifts') {          // bales of wool, and jars with the pearls
        for (const [m, x, z] of [['sack', -0.26, -0.35], ['sack', 0.27, -0.5], ['jar_sealed', -0.24, -1.05], ['jar_sealed', 0.26, -1.15]]) { const q = plainProp(m, null); q.position.set(x, y, z); q.scale.setScalar(0.85); g.add(q); }
      } else {
        const mat = new THREE.MeshStandardMaterial({ color: 0x7a5430, roughness: 0.9 }), log = new THREE.CylinderGeometry(0.12, 0.13, 2.3, 9).rotateX(Math.PI / 2);
        for (const [x, h] of [[-0.44, 0.17], [0.44, 0.17], [-0.45, 0.41], [0.45, 0.41], [-0.21, 0.17], [0.21, 0.17]]) put(log, mat, x, h, -0.62);
      }
      X.C.g.add(g);
    }
    X.logs.visible = on;
  }
  // params.leave_cart: it was to be brought there: he steps down and it stays where it is, bullocks and all, as the thing of the mission
  standCart() {
    const g = this.g, X = this.ox, m = g.c.heroControls && g.c.heroControls.mount, c = m && m.chariot, p = X && c && c.C === X.C && this.entities(c.vehicleId).find((x) => this.isProp(x) && x.look); if (!p) return;
    if (m.driving) m.leaveChariot(); const at = g.onGround(flat(c.pos).sub(flat(g.root.position)));
    this.leaveCart(); if (this.ox) return; this.moveThing(p, at); p.obj.remove(p.look); X.C.g.position.copy(p.base); X.C.g.rotation.set(0, c.yaw, 0); p.obj.add(X.C.g); p.look = X.C.g; p.driven = false; p.obj.visible = true;
  }
  leaveCart() {
    const m = this.g.c.heroControls.mount; if (m.driving) return;
    m.scene.remove(this.ox.C.g); if (m.chariot && m.chariot.C === this.ox.C) m.chariot = this.ox.own || null; this.ox = null;
  }
  passengers() {
    const c = this.ctx; if (!c) return [];
    const out = new Set();
    for (const o of c.runner.tracker.active) {
      if (o.state !== 'active') continue;
      const p = P(o.def, 'passenger'); for (const t of Array.isArray(p) ? p : p ? [p] : []) for (const x of this.entities(t)) out.add(x);          // one, or a list (three warriors on one chariot)
    }
    if (this.vehicle) for (const x of this.entities(this.vehicle)) out.add(x);
    return [...out];
  }

  // ---- race: the player against timed rivals over the route (turning post and back for each lap, or via the relays)
  startRace(d) {
    const c = this.ctx; const g = this.g;
    const finish = (d.location && c.resolveLocation(d.location)) || null;
    const start = c.playerPosition();
    const route = [];
    const laps = Math.max(1, Number(P(d, 'laps')) || 1);
    const post = P(d, 'turning_post'); const postKm = typeof post === 'string' ? c.resolveLocation(post) : null;
    const via = [P(d, 'checkpoints'), P(d, 'relays'), P(d, 'route_via')].find(Array.isArray) || [];
    const end = finish || { x: start.x + 0.4, y: start.y };
    if (!finish) this.gap('systems', 'race:' + d.id, `race ${d.id}: no finish place, finish 400 m east`);
    const marks = via.map((v) => ({ km: typeof v === 'string' ? c.resolveLocation(v) : null, id: v })).filter((x) => x.km), rest = this.raceCut === d.id ? stillAhead(start, marks, end) : marks; this.raceCut = null;          // (his road was cut: the relay stations of the part he skipped lie behind him; he was sent eight kilometres back to them)
    for (let l = 0; l < laps; l++) {
      route.push(...rest);
      if (postKm) route.push({ km: postKm, id: post });
      route.push({ km: end, id: d.location || 'finish' });
    }
    const path = this.ways.course(start, route.map((r) => r.km));          // the rivals' road: round what stands between the marks
    let len = 0, prev = start; for (const r of path) { len += flatM(prev, r.km); prev = r.km; }
    const rivalIds = [].concat(P(d, 'rivals') || [], typeof P(d, 'rival') === 'string' ? [P(d, 'rival')] : []);
    // a race against one person, named as its target: it is he who races
    if (!rivalIds.length && d.target !== P(d, 'vehicle') && this.entities(d.target).some((x) => !this.isProp(x))) rivalIds.push(d.target);
    const nRivals = Math.max(rivalIds.length, Number(P(d, 'rival_count')) || 0, d.target && !(P(d, 'vehicle')) && d.target !== this.vehicle ? 1 : 0, 1);
    // params.rival_speed_if_flag { flag: speed }: what was done to them before the race (their traces were cut in the night)
    const slow = Object.entries(P(d, 'rival_speed_if_flag') || {}).find(([f]) => isTruthy(c.getFlag(f)));
    const factor = Number(slow && slow[1]) || Number(P(d, 'rival_speed')) || 0.9;
    // each rival needs about this many seconds (a little spread); the player's place is 1 + rivals home before him
    const rivals = []; for (let i = 0; i < nRivals; i++) rivals.push({ id: rivalIds[i] || `rival_${i + 1}`, time: (len / (SPEED.chariot * factor)) * (1 + 0.04 * i) + 2 });
    // params.rival_breaks { rival, lap, if_flag }: his strap was cut half through; it breaks in that lap, he stands by the road and does not come in
    const B = P(d, 'rival_breaks'), br = B && (!B.if_flag || isTruthy(c.getFlag(B.if_flag))) && rivals.find((x) => x.id === B.rival); if (br) br.breaksAt = len * ((Number(B.lap) || 1) - 0.7) / laps;
    // "Ride ..." (params.mount / mounted): in the saddle, his horse brought to him; every other race on wheels or on foot
    const horses = ridden(d), hm = g.c.heroControls && g.c.heroControls.mount;
    if (horses) { if (hm) hm.missionHorse(); }
    else if (!this.vehicle && (P(d, 'vehicle') || P(d, 'by_chariot') || /chariot/.test(d.target || '') || !P(d, 'on_foot'))) {
      const v = typeof P(d, 'vehicle') === 'string' ? P(d, 'vehicle') : d.target && /^obj_/.test(d.target) && !rivalIds.includes(d.target) ? d.target : this.missionCar(rivalIds) || 'chariot';
      this.vehicle = v; this.carHere(); this.g.bus.emit('PlayerVehicleChanged', { vehicle: v });
    }
    if (!horses && this.vehicle && typeof P(d, 'vehicle') === 'string') takeStanding(this.entities(P(d, 'vehicle')).filter((x) => this.isProp(x)));
    if (P(d, 'on_foot') && hm) { if (hm.driving) hm.leaveChariot(); else if (hm.riding) hm.dismount(true); }          // (a race on his own feet: he does not sit in the car for it)
    this.race = { objectiveId: d.id, route, path, next: 0, t: 0, len, rivals, start, onFoot: !!P(d, 'on_foot'), horses, horse: horses && typeof P(d, 'mount') === 'string' ? P(d, 'mount') : null, laps, perLap: Math.max(1, Math.round(route.length / laps)), near: P(d, 'rival_near') === true };
    this.gap('systems', 'race', 'race: the rivals are timed (route length / their speed), the player wins by reaching each mark of the route first');
    // params.stay_with: they ride to the same place at the player's pace (they walked, and he galloped away from them)
    if (horses && finish && P(d, 'stay_with')) for (const n of g.npcs.values()) if (!n.gone && n.task === 'walk_to' && n.taskArgs && n.taskArgs.location === d.location) n.pace = { objectiveId: d.id, goal: g.kmToF0(finish) };
    this.race.sport = forSport(d); if (this.race.sport) this.race.course = drawCourse(g, this.race);
    this.raceMark(this.race);
  }
  // the race's next mark is the objective's marker (radar, map, the ring and the distance); "Lap 2 / 3" as one ends
  raceMark(r) {
    const g = this.g; const nx = r.route[r.next];
    if (nx) g.hud.setBlip('obj:' + r.objectiveId, { pos: nx.km, kind: 'objective', radius: g.places && g.places.ring ? g.places.ring(nx.km, 12) : 12, location: /^loc_/.test(nx.id || '') ? nx.id : null });
    if (r.laps > 1 && r.next > 0 && r.next < r.route.length && r.next % r.perLap === 0) { g.hud.toast(mgw(g.hud.lang, 'race_lap', { n: r.next / r.perLap + 1, of: r.laps }), 2.5); audio.ui('objective'); }
  }
  updateRace(dt) {
    const r = this.race; if (!r || r.done) return;
    // both stand while he watches the scene before the race: Kichaka was at the court door before the cry was over
    if (this.watching) return;
    if (!r.on) { r.on = true; this.raceMark(r);          // (the mission's own marker, at the finish, was set after it: the metres grew as he drove to the post)
      this.g.hud.toast(mgw(this.g.hud.lang, r.laps > 1 ? 'race_go_laps' : r.sport ? 'race_go' : 'race_hurry', { n: r.laps }), 3); }
    r.t += dt;
    if (r.horses && !r.taken) this.takeHorse(r);
    const me = this.ctx.playerPosition();
    const mark = r.route[r.next];
    if (mark && flatM(me, mark.km) <= (this.g.places && this.g.places.ring ? this.g.places.ring(mark.km, 12) : 12)) { r.next++; this.raceMark(r); }
    if (r.near && !r.asLine && gpsRouteOk()) sameRoad(r, gpsRoute());
    // the rivals' bodies move along the route at their pace
    // (in lanes of their own, off the walls, round the player's chariot and each other: race_lane.js)
    const L = r.lanes || (r.lanes = new Lanes(this.g, (m) => this.g.kmToF0(this.along(r, m)), r.len, cornersOf(r.start, r.path), r.onFoot, r.horses)), mt = this.g.c.heroControls && this.g.c.heroControls.mount, car = !r.onFoot && mt && mt.driving && mt.chariot, h = car ? car.pos.clone().sub(this.g.root.position) : this.g.heroF0();
    L.t = r.t; const hero = { x: h.x, z: h.z, yaw: car ? car.yaw : this.g.state.yaw };
    if (r.near) for (const rv of r.rivals) nearRival(rv, r, me, dt);
    for (const [ri, rv] of r.rivals.entries()) {
      const ents = this.entities(rv.id); if (!ents.length) continue;
      if (rv.breaksAt && (rv.aside || r.t / rv.time * r.len >= rv.breaksAt)) { this.standsAside(rv, ents, L, laneOf(ri), dt); continue; }
      const q = L.drive(rv, Math.min(1, r.t / rv.time) * r.len, r.near ? NEAR.lane : laneOf(ri), hero, dt), to = this.g.onGround(q.pos);
      for (const x of ents) { if (!this.isProp(x) && r.horses) this.rivalRides(x, this.g.onGround(q.ahead), L.cars.get(rv).v, q.yaw); else if (!this.isProp(x) && !r.onFoot) { this.upOn(x, this.g.onGround(q.ahead)); x.yaw = q.yaw; } this.moveThing(x, to.clone()); }
    }
    if (r.next >= r.route.length) {
      r.done = true;
      const place = 1 + r.rivals.filter((x) => x.time < r.t).length;
      this.g.hub.log(`race over in ${r.t.toFixed(1)} s: place ${place}`);
      // how far behind the nearest rival still on the road is (metres of route left to him)
      const behind = r.rivals.filter((x) => x.time >= r.t).map((x) => r.len * (1 - r.t / x.time));
      this.g.bus.emit('RaceFinished', { place, objectiveId: r.objectiveId, leadM: place === 1 && behind.length ? Math.min(...behind) : 0 });
    }
  }
  // his strap is broken: he rolls out to the side of the road in two seconds and stands there; the others drive on
  standsAside(rv, ents, L, lane, dt) {
    const g = this.g; if (!rv.aside) {
      const F = L.at(Math.min(L.len, rv.breaksAt + 7)), s = lane < 0 ? -1 : 1, from = ents[0].pos.clone(), to = g.free(V(F.p.x + F.sx * s * 6, from.y, F.p.z + F.sz * s * 6), 4, 1); rv.aside = { t: 0, from, to }; rv.time = Infinity; L.cars.delete(rv);
      g.hud.toast(mgw(g.hud.lang, 'race_breaks', { who: g.hud.name(ents[0].npcId) }), 3.5); audio.play('hit_wood', { pos: g.sceneOf(from), gain: 1 });
    }
    const A = rv.aside; if (A.t >= 2) return; A.t = Math.min(2, A.t + dt); const k = A.t / 2, p = g.onGround(A.from.clone().lerp(A.to, k * (2 - k)));
    for (const x of ents) this.moveThing(x, p.clone());
  }
  along(r, m) {
    let prev = r.start;
    for (const k of r.path || r.route) { const d = flatM(prev, k.km); if (m <= d) { const f = d > 0 ? m / d : 1; return { x: prev.x + (k.km.x - prev.x) * f, y: prev.y + (k.km.y - prev.y) * f }; } m -= d; prev = k.km; }
    return prev;
  }
  endRace() {
    if (this.race) removeCourse(this.g, this.race.course); if (this.race) for (const rv of this.race.rivals) for (const x of this.entities(rv.id)) { unrideRival(x); if (x.racePace != null) x.racePace = null; }
    if (this.race && this.race.horses) { const m = this.g.c.heroControls && this.g.c.heroControls.mount; if (m) m.missionHorse(false); }
    const R = this.race; this.race = null; if (!R || !R.done) return;
    const at = this.g.heroF0(); for (const [rv, x, z] of comesIn(R.rivals, R.t, at, this.g.state.yaw, R.horses)) for (const n of this.entities(rv.id)) if (!this.isProp(n) && flat(n.pos).distanceTo(flat(at)) > 20) this.moveThing(n, this.g.onGround(this.ways.beside(at, at.clone().set(x, at.y, z))));
  }
  // "Mount: Horse" (talk_to with verb mount): he is in the saddle then, and the horse that stood there is the one he sits on
  getOn(o) {
    const m = this.g.c.heroControls && this.g.c.heroControls.mount, x = o.type === 'talk_to' && P(o, 'verb') === 'mount' && m && !m.riding && this.entities(o.target).find((n) => !this.isProp(n) && !n.gone); if (!x) return;
    m.missionHorse(); this.getsOn = x;
  }
  // a race in the saddle: the horse the mission stood there is the one he is on now, so it does not stand beside him too
  takeHorse(r) {
    const m = this.g.c.heroControls && this.g.c.heroControls.mount; if (!m || !m.riding) return; r.taken = true;
    const own = r.horse ? this.entities(r.horse) : []; if (!own.length) for (const e of this.ctx.cleanup) if (/^horse_riding/.test(e.model || '')) { const x = this.g.npcs.get(e.entityId) || this.g.props.get(e.entityId); if (x && !x.gone) own.push(x); }
    if (own.length) { const x = own[0]; x.driven = true; if (x.obj) x.obj.visible = false; }
  }
  // its rivals stay on their horses (they stood on chariots); one whom the phone's limit left on foot gets his now
  rivalRides(x, ahead, pace, yaw) {
    x.racePace = pace; x.faceTarget = ahead; x.yaw = yaw;
    if (x.act && x.role && x.role.mount === 'horse' && !x.mountObj && !x.unseated) this.g.acting.mountHorse(x);
  }

  // ---- archery for hit_targets: the school range when close by, else three straw butts in front of the player
  // the shots of the warrior on his chariot, not his own ("give your warrior 10 good shots": he is the driver and strikes no one, rathin.js)
  warriorsShots(d) { const k = P(d, 'counter'); return !!k && ((this.ctx.stage && this.ctx.stage.objectives) || []).some((o) => P(o, 'warrior_hits_counter') === k); }
  setupTargets(d) {
    const g = this.g; if (this.warriorsShots(d) || P(d, 'dig')) return;
    if (P(d, 'shot_at')) { this.setupShotAt(d); if (!d.minigame) this.armTargets(d); return; }
    const device = this.entities(d.target).find((x) => this.isProp(x) && x.look && x.look.userData.mark); if (device) { this.setupDevice(d, device); if (!d.minigame) this.armTargets(d); return; }
    const thing = this.entities(d.target).find((x) => this.isProp(x) && x.look && !x.car && piecesOf(x.model)); if (thing) { this.setupPieces(d, thing); if (!d.minigame) this.armTargets(d); return; }
    const far = !g.rangeAt || flat(g.rangeAt).distanceTo(flat(g.heroF0())) > 60;
    if (far) {
      this.clearTargets();                   // one set at a time
      const hero = g.heroF0(), dist = Number(P(d, 'distance_m')) || 15, fwd = this.aimWay(hero, dist, 3.8), right = V(-fwd.z, 0, fwd.x);
      this.saveStraw = g.straw; g.straw = []; g.state.yaw = g.state.camYaw = Math.atan2(fwd.x, fwd.z);
      for (let i = 0; i < 3; i++) {
        const p = g.onGround(hero.clone().addScaledVector(fwd, dist).addScaledVector(right, (i - 1) * 2.6));
        const m = strawTarget();
        m.position.copy(p); m.rotation.y = Math.atan2(-fwd.x, -fwd.z); g.root.add(m);
        g.straw.push({ id: 'straw_t' + (i + 1), mesh: m, pos: p, temp: true });
      }
      this.targetSpot = hero.clone();        // where the player stood: the shooting line for these butts
      this.targetsFor = d.id;
      this.gap('systems', 'targets:' + d.id, `hit_targets ${d.id}: '${d.target}' is shot as straw butts ${dist} m in front of the player`);
    }
    if (!d.minigame) this.armTargets(d);
  }
  // which way he shoots: ahead of him, or the next way round where no wall and nobody is between him and the marks nor 10 m behind
  // them (half: how wide the row is, to each side).  With people on every side the way with the fewest.  (The riders' trial of ch13:
  // the butts stood behind the riders, the arrow struck one, "You struck a man", and each retry looked the same way again)
  aimWay(hero, m, half) {
    const g = this.g, W = this.ways, H = flat(hero); let best = null, few = Infinity;
    for (let i = 0; i < 16; i++) {
      const a = g.state.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8, w = V(Math.sin(a), 0, Math.cos(a)); let n = !W || !W.on || W.clear(hero, hero.clone().addScaledVector(w, m + 3), 2) ? 0 : 100;
      for (const x of g.npcs.values()) { if (x.gone || !x.pos) continue; const v = flat(x.pos).sub(H), on = v.x * w.x + v.z * w.z, off = Math.abs(v.x * w.z - v.z * w.x); if (on > 0.5 && on < m + 10 && off < half + (x.riding || x.mounted || x.horse ? 1.6 : 0.8)) n++; }
      if (n < few) { few = n; best = w; } if (!n) break;
    }
    return best;
  }
  // a turning device to shoot at (big_scenes.js deviceCopy: its look says how high its mark is): it stands distance_m before him on
  // open ground, its face to him.  (Three straw butts stood there while the words spoke of a turning wheel.)
  setupDevice(d, x) {
    const g = this.g, hero = g.heroF0(), m = Number(P(d, 'distance_m')) || 20; this.clearTargets(); const dir = this.aimWay(hero, m, 2);
    const at = g.onGround(hero.clone().addScaledVector(dir, m)), mark = new THREE.Object3D(); x.pos = at; x.look.position.copy(at); x.look.rotation.y = Math.atan2(-dir.x, -dir.z);
    const pos = at.clone().add(V(0, (x.look.userData.mark || 1.25) - 1.25, 0)); mark.position.copy(pos); g.root.add(mark);          // (arrowTargets: 1.25 m up)
    this.saveStraw = g.straw; g.straw = [{ id: 'device_mark', mesh: mark, pos, temp: true }]; this.targetSpot = hero.clone(); this.targetsFor = d.id;
  }
  // a drawn thing the goal names ("hit the gourds", "light the three beacons"): its own pieces are the marks, and no straw men are set up (only those
  // counted, and who followed the words shot in vain).  It is brought before him like the device, 15 m at most: up to there a thumb hits what it aims at.
  // A beacon is dark until it is hit, then it burns and is no mark any more
  // the riders "who come up after the drummers" (their goal waits for this one: params.after) had their place where he stands: 1 to 2 m
  // beside him all the while, and the first blow fell 1.7 s after the last fire, the bow still in his hand.  They wait 20 m off on open
  // ground, beside the picture of the marks and on the lower side, and come from there
  standOff(d, marks) {
    const g = this.g, t = g.runner && g.runner.tracker, hero = flat(g.heroF0()), to = flat(marks).sub(hero).normalize(), W = this.ways;
    for (const o of (t && t.active) || []) if (o.state === 'waiting' && o.def.type === 'defeat' && P(o.def, 'after') === d.id) {
      const at = [1, -1].map((s) => hero.clone().addScaledVector(to.clone().applyAxisAngle(V(0, 1, 0), s * 1.2), 20)).map((p) => ({ p: g.onGround(g.free(p, 6, 1)), clear: !W || !W.on || W.clear(hero, p, 1) })).sort((a, b) => b.clear - a.clear || a.p.y - b.p.y)[0].p, away = flat(at).sub(hero).normalize();
      [...this.defeatEntities(o.def)].filter((x) => !this.isProp(x) && !x.gone && !x.down && flat(x.pos).distanceTo(hero) < 15).forEach((x, i) => {
        const p = g.onGround(g.free(flat(at).addScaledVector(away, i * 1.5).addScaledVector(V(away.z, 0, -away.x), (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2.5), 3, 0.8)); x.path = null; x.speed = 0; this.moveThing(x, p); if (x.home) x.home.copy(p); x.yaw = Math.atan2(hero.x - p.x, hero.z - p.z); });
    }
  }
  setupPieces(d, x) {
    const dark = !!x.look.userData.unlit; this.setupDevice({ ...d, params: { ...(d.params || {}), distance_m: Math.min(dark ? 12 : 15, Number(P(d, 'distance_m')) || 15) } }, x); if (dark) x.look.scale.setScalar(2); x.look.updateMatrixWorld(true);          // (a camp fire's few sticks, dark in the dry grass, were not seen 15 m off)
    const g = this.g; for (const s of g.straw) g.root.remove(s.mesh);
    g.straw = piecesOf(x.model).map(([px, up, pz], i) => {
      const m = new THREE.Object3D(); m.position.copy(g.root.worldToLocal(x.look.localToWorld(new THREE.Vector3(px, up, pz)))); m.position.y -= 1.25; g.root.add(m);          // (arrowTargets: 1.25 m up)
      const flame = (x.look.userData.unlit || [])[i]; return { id: 'piece_' + (i + 1), mesh: m, pos: m.position.clone(), temp: true, light: flame && (() => x.look.add(flame)) };
    });
    this.standOff(d, x.pos);
  }
  // params.shot_at (a spawned id): the arrows are for him, not for straw butts.  He and params.beside (ids) are put
  // distance_m from the player toward params.toward (a place: out in the river), and the player looks at them.
  setupShotAt(d) {
    const g = this.g, hero = g.heroF0(); this.clearTargets();
    const x = this.entities(P(d, 'shot_at'))[0]; if (!x) return;
    const to = P(d, 'toward') && this.entityPos(P(d, 'toward')); const dir = to ? flat(to).sub(flat(hero)).normalize() : V(Math.sin(g.state.yaw), 0, Math.cos(g.state.yaw));
    const put = (n, m, s) => { const p = g.onGround(hero.clone().addScaledVector(dir, m).add(V(-dir.z * s, 0, dir.x * s))); n.task = null; this.moveThing(n, p); return p; };
    const dist = Number(P(d, 'distance_m')) || 14; const at = put(x, dist, 0); at.y = Math.max(at.y, WATER_Y - 0.35); this.moveThing(x, at);
    [].concat(P(d, 'beside') || []).forEach((id, i) => { for (const n of this.entities(id)) put(n, dist + 0.6, (i % 2 ? -1 : 1) * 1.5); });
    const croc = this.isProp(x) && /mugger|crocodile/.test(x.model); if (croc) {
      const c = plainProp('mugger'); c.position.copy(x.pos).setY(Math.max(at.y, WATER_Y - MUGGER_DEEP)).sub(x.obj.position); c.rotation.y = Math.atan2(-dir.x, -dir.z) + 0.9; x.obj.clear(); x.obj.add(c);
    }
    // the whole back of the beast is the target: three round marks along it (arrowTargets: 1.25 m up)
    this.saveStraw = g.straw; g.straw = [0, 1, -1].map((i) => {
      const m = new THREE.Object3D(); m.position.copy(at).add(V(-dir.z * 0.75 * i, -1.0, dir.x * 0.75 * i)); g.root.add(m); return { id: 'shot_at_' + i, mesh: m, pos: m.position.clone(), temp: true, straight: croc ? 28 : undefined };
    });
    this.targetSpot = hero.clone(); this.targetsFor = d.id; g.state.yaw = g.state.camYaw = Math.atan2(dir.x, dir.z);
  }
  armTargets(d) {
    const arrows = Number(P(d, 'arrows')) || Number(P(d, 'max_shots')) || Number(P(d, 'targets')) || (d.count > 0 ? d.count : 1) + 2;
    this.g.startArchery({ objectiveId: d.id, minigame: d.minigame ?? null, params: { ...(d.params || {}), arrows } });
  }
  clearTargets() {
    const g = this.g; if (!this.saveStraw) return;
    for (const s of g.straw) if (s.temp) g.root.remove(s.mesh);
    g.straw = this.saveStraw; this.saveStraw = null; this.targetSpot = null; this.targetsFor = null;
  }

  // ---- boards: approaches and crew of a deed (choose with from "approaches" / "crew")
  showBoard(d) {
    const c = this.ctx; const mode = P(d, 'from') ?? d.target;
    if (mode === 'approaches') {
      const list = (c.def.approaches || []).map((a) => ({ id: a.id, label: c.text(a.title) + ((a.requires || []).every((r) => c.eval(r)) ? '' : ' (prep not done)'), ok: (a.requires || []).every((r) => c.eval(r)) }));
      this.boards.push({ kind: 'approaches', objectiveId: d.id, list });
      if (!list.length) this.gap('systems', 'approaches', `choose ${d.id}: the mission has no approaches`);
    } else {
      const roles = (c.def.crew || []).filter((r) => !c.crew.has(r.role));
      this.boards.push({ kind: 'crew', objectiveId: d.id, roles });
    }
    this.drawBoard();
  }
  drawBoard() {
    const b = this.board; if (!b || this.g.choice) return;
    const c = this.ctx;
    if (b.kind === 'approaches') this.plan.show(b);
    else if (b.kind === 'crew') {
      const r = b.roles.find((x) => !c.crew.has(x.role)); if (!r) { this.g.hud.choices(null); return; }
      this.g.hud.choices((r.candidates || []).map((x) => ({ id: x.npc, label: `${r.role}: ${this.g.hud.name(x.npc)} (skill ${x.skill ?? '?'})` })), (id) => this.pickCrew(r.role, id));
    }
  }
  pickApproach(id) { if (!this.board || this.board.kind !== 'approaches') return; this.plan.close(); this.g.hud.choices(null); this.g.bus.emit('ApproachChosen', { approachId: id }); }
  pickCrew(role, npc) { this.g.hud.choices(null); this.g.bus.emit('CrewChosen', { role, npcId: npc }); this.drawBoard(); }
  switchHero(id) {
    const w = this.g.hub.world; if (w.heroId === id) { this.boards = this.boards.filter((b) => !(b.kind === 'switch' && b.hero === id)); return; }
    this.boards = this.boards.filter((b) => !(b.kind === 'switch' && b.hero === id));
    if (this.g.heroes && this.g.heroes.missionSwitch(id)) return;       // his body, his things, his place (heroes.js)
    w.heroId = id; this.gap('systems', 'switch', 'hero switch: only the hero id changes (the body stays the same)');
    this.g.hud.toast(`→ ${this.g.hud.name(id)}`, 2);
  }
  restDay() { this.day++; }

  // ------------------------------------------------------------ minigames
  // recite (choose the right next word of the message) and the small games of smallgames/ for the others (wheel_fitting,
  // tracking, wrestling, dice, forge, chariot_race ...): the same MinigameResult as the engine's.
  //
  // mission.js asks for one when it is its turn in the stage (myTurn).  Here it waits for a scene or a talk of the mission to
  // end, for the one before it (the dice hall has two), and until he stands at the wheel, the horse or the man it is about;
  // a marker shows him where.  A talk that begins while it is open hides it and its clock stands.  (A line of a passer-by is
  // no talk of the mission.)  A race is driven, not played here.
  startMinigame(e) {
    const c = this.ctx; if (!c) return;
    const st = c.stage, d = ((st && st.objectives) || []).find((o) => o.id === e.objectiveId), p = e.params || {};
    if (d && d.type === 'race') return;
    if (p.only_if_flag && !c.getFlag(p.only_if_flag)) this.g.hub.log(`minigame ${e.objectiveId}: waits for ${p.only_if_flag}`);        // (a cart that never went into the ditch is not lifted out)
    this.mgWait.push({ ...e, optional: !!(d && d.optional), at: d && d.target && d.show_blip !== false && !/tracking|archery/.test(e.minigame) ? d.target : null });
    this.nextMinigame(!st);
  }
  // a scene, an answer to give, or a talk of the mission that is being heard now (not one left behind: its speaker is too far)
  get talking() { const D = this.g.runner.dialogue; return !!(this.g.cine || this.g.choice || (D && !D.paused && (D.current || D.queue.length))); }
  // near enough to put a hand to it (6 m); while he is not, a marker stands there
  atHand(w) {
    if (w.at) this.whereHisStands(w.at); const d = w.at ? this.ctx.playerDistanceTo(w.at) : null; if (d === null || d <= 6) return true;
    if (!w.blip) { w.blip = 'small:' + w.objectiveId; this.g.hud.setBlip(w.blip, { pos: this.ctx.positionOf(w.at), follow: w.at, kind: 'objective', radius: 0 }); }
    return false;
  }
  // the car to be mended is the one he drives, or has just got off: only his own is seen, the mission's hidden copy came 6 m behind it (keepNear), and
  // the wheel waited there for a man who stood on it, till the clock ran out.  The copy goes to where his own stands
  whereHisStands(id) {
    const g = this.g, m = g.c.heroControls && g.c.heroControls.mount, c = m && m.chariot; if (!c || c.vehicleId !== id) return; const p = this.entities(id).find((x) => this.isProp(x) && x.driven); if (!p) return;
    const at = flat(c.pos).sub(flat(g.root.position)); if (at.distanceTo(flat(g.heroF0())) < 25 && at.distanceTo(flat(p.pos)) > 0.5) this.moveThing(p, g.onGround(at));
  }
  unmark(w) { if (w.blip) { this.g.hud.clearBlip(w.blip); w.blip = null; } }
  nextMinigame(now) {
    if (this.mg || (!now && this.talking)) return;
    const c = this.ctx, k = this.mgWait.findIndex((w) => { const f = (w.params || {}).only_if_flag; return (!f || c.getFlag(f)) && this.atHand(w); }); if (k < 0) return;
    const [w] = this.mgWait.splice(k, 1); this.unmark(w); smallCss(); this.hideMinigame(false);
    // his hands are needed here: the horse stands, the stick is let go
    const h = this.g.c.heroControls; if (h) { if (h.mount.riding || h.mount.driving) h.mount.gait = 0; h.input.stick.x = h.input.stick.y = 0; }
    if (/recite/.test(w.minigame) && (w.params || {}).mode !== 'conch_breath') this.openRecite(w); else this.openSmall(w);      // (the conch: breath, not words)
  }
  // the phone's buttons are away while a small game is up (controls.js), back while it is hidden or gone
  hideMinigame(on) {
    this.mgHidden = on; document.body.classList.toggle('sg-on', !on);
    for (const x of [this.mgEl, this.mgShield, this.small && this.small.el]) if (x) x.style.visibility = on ? 'hidden' : '';
    if (on && this.small) this.small.letGo();
  }
  openSmall(e) {
    const p = e.params || {}, place = `${this.g.def && this.g.def.id}/${e.objectiveId}`, lang = this.g.hud.lang;
    const mg = { kind: 'small', minigame: e.minigame, objectiveId: e.objectiveId, params: p, round: 0, wins: 0, mistakes: 0, t: 0 };
    mg.rounds = Number(p.rounds) || Number(p.falls_to_win) * 2 - 1 || Number(p.throws) || Number(p.need_wins) * 2 - 1 || 3; if (!(mg.rounds > 0)) mg.rounds = 3;
    mg.need = Number(p.need_wins) || Number(p.falls_to_win) || Number(p.win_needed) || Math.ceil(mg.rounds / 2);
    SKY.night = isNight(this.g.hour ?? 12);
    this.mg = mg; this.small = new Small(this, mg, { title: mgTitle(lang, mg.minigame, this.g.def && this.g.def.id, mg.objectiveId), lang, place, optional: e.optional, seed: this.smallSeed });
  }
  // an optional one he does not want: the window goes, the objective stays open and undone
  leaveMinigame() { this.closeMinigame(); }
  openRecite(e) {
    const c = this.ctx; if (!c) return;
    const p = e.params || {};
    const mg = { minigame: e.minigame, objectiveId: e.objectiveId, params: p, round: 0, wins: 0, mistakes: 0, t: 0 };
    let R = reciteParts(p, this.g.hud.lang, p.message_text ? c.text(p.message_text) : '', p.message_flag ? c.getFlag(p.message_flag) : null, (i) => hash(e.objectiveId + ':' + i), `${this.g.def && this.g.def.id}/${e.objectiveId}`);
    if (!R) {
      R = { words: ['word', 'for', 'word', 'as', 'it', 'was', 'given'] };
      this.gap('systems', 'recite:' + e.objectiveId, `recite ${e.objectiveId}: no words in the file (params.words / verses / message_text / message_flag): placeholder words`);
    }
    Object.assign(mg, { kind: 'recite', words: R.words, asks: R.asks || null, opts: R.opts || null, learn: !!R.learn, rounds: R.words.length, allowed: Number(p.max_mistakes) || 2 });
    this.mg = mg; this.nextRound();
  }
  nextRound() {
    const mg = this.mg; if (!mg || mg.kind !== 'recite') return;
    if (mg.opts) { mg.options = mg.opts[mg.round]; this.drawMinigame(); return; }
    const right = mg.words[mg.round];
    const others = [...new Set(mg.words.filter((w) => w !== right))];
    const opts = [right];
    for (let i = 0; opts.length < 3 && i < others.length; i++) opts.push(others[(mg.round * 7 + i * (others.length % 3 ? 3 : 1)) % others.length]);      // (step 3, but 1 where 3 would come back to the same word)
    while (opts.length < 3) opts.push(['silver', 'ninety', 'eastern', 'river'][opts.length]);
    const k = hash(mg.objectiveId + mg.round) % opts.length; [opts[0], opts[k]] = [opts[k], opts[0]];
    mg.options = [...new Set(opts)];
    this.drawMinigame();
  }
  // the player's answer (recite); the autopilot calls the same
  answer(word) {
    const mg = this.mg; if (!mg || mg.kind !== 'recite') return;
    if (mg.learn) { mg.learn = false; this.drawMinigame(); return; }        // he has heard it: now he says it back
    if (word !== mg.words[mg.round]) { mg.mistakes++; this.g.bus.emit('ReciteMistake', { objectiveId: mg.objectiveId }); this.g.hud.toast('✗', 1); if (mg.mistakes > mg.allowed + mg.words.length) this.finishMinigame(false); return; }
    mg.round++;
    if (mg.round >= mg.rounds) this.finishMinigame(mg.mistakes <= mg.allowed); else this.nextRound();
  }
  finishMinigame(success) {
    const mg = this.mg; if (!mg) return; this.lostGame = success ? null : { id: mg.objectiveId, game: mg.lostAt || (mg.kind === 'recite' ? 'recite' : '') };        // (fail_tips.js)
    // the counters and flags of the result (wins, lost bout) are the runner's (mission.js Minigame): only the result here
    this.g.hub.log(`minigame ${mg.minigame}: ${success ? 'won' : 'lost'} (${mg.wins} wins, ${mg.mistakes} mistakes)`);
    this.closeMinigame();
    this.g.bus.emit('MinigameResult', { minigame: mg.minigame, objectiveId: mg.objectiveId, success, score: mg.wins });
  }
  updateMinigame(dt) {
    if (!this.mg) { if (this.mgWait.length) this.nextMinigame(); return; }
    if (this.talking !== this.mgHidden) this.hideMinigame(!this.mgHidden);
    if (this.small && !this.mgHidden) this.small.tick(dt);
  }
  drawMinigame() {
    const mg = this.mg; if (!mg || mg.kind !== 'recite') return;
    let el = this.mgEl;
    if (!el) {
      el = this.mgEl = document.createElement('div'); el.className = 'g-minigame';
      // (on a phone higher up: "Say it back" lay over the very words he has to say back)
      el.style.cssText = 'position:fixed;left:50%;top:min(58%, calc(100% - 205px));transform:translateX(-50%);min-width:320px;padding:10px 14px;background:rgba(12,9,6,0.88);border:1px solid rgba(217,164,65,0.6);border-radius:6px;color:#fff;font:15px system-ui;pointer-events:auto;text-align:center';
      const ui = document.getElementById('game-ui') || document.body;
      if (document.body.classList.contains('hero-touch')) { this.mgShield = document.createElement('div'); this.mgShield.style.cssText = 'position:fixed;inset:0;pointer-events:auto;touch-action:none'; ui.appendChild(this.mgShield); }      // the stick and the view wait too
      ui.appendChild(el);
    }
    // a short title and the round in the player's language; no key numbers on a phone (src/game/minigame_words.js)
    const lang = this.g.hud.lang, touch = document.body.classList.contains('hero-touch') || matchMedia('(pointer: coarse)').matches;
    const title = `${mgTitle(lang, mg.minigame, this.g.def && this.g.def.id, mg.objectiveId)} <small style="color:#c9b896">${mgw(lang, 'round', { n: Math.min(mg.round + 1, mg.rounds), of: mg.rounds })}</small>`;
    const cap = (t) => t.replace(/^./, (x) => x.toUpperCase()), say = (w) => cap(reciteWord(lang, w));
    const long = mg.words.some((w) => reciteWord(lang, w).length > 16);       // whole sentences: one under the other
    const head = mg.learn ? mg.words.map((w, i) => (mg.asks ? mg.asks[i] + ' ' : '') + say(w)).join(long || mg.asks ? '<br>' : ' · ') : mg.asks ? mg.asks[mg.round] : mg.words.slice(0, mg.round).slice(long ? -1 : 0).map((w) => reciteWord(lang, w)).join(' ') + ' …';
    // (for a thumb: 44 px high and 8 px apart, short words side by side; a slip counts as a wrong word, and the third can cost the mission)
    const under = long && !mg.learn, size = touch ? `min-width:72px;min-height:44px;padding:4px 14px;${under ? 'text-align:left' : 'flex:1 1 0'}` : `margin:3px;padding:5px 12px${under ? ';display:block;width:calc(100% - 6px);text-align:left' : ''}`;
    const btn = (t, k) => `<button type="button" data-w="${k}" style="${size};font:15px/1.25 system-ui;background:#2a1e12;color:#fff;border:1px solid #d9a441;border-radius:4px">${t}</button>`;
    if (touch) { el.style.width = 'max-content'; el.style.maxWidth = 'min(100vw - 134px, 560px)'; el.style.boxSizing = 'border-box'; }          // (the pause button's corner stays free; at left:50% it was never wider than half the screen)
    const row = (h) => (touch ? `<div style="display:flex;gap:8px;flex-direction:${under ? 'column' : 'row'}">${h}</div>` : h);
    el.innerHTML = `<div>${mg.learn ? mgw(lang, 'learn') : title}</div><div style="margin:6px 0;color:${mg.learn || mg.asks ? '#fff' : '#c9b896'};white-space:${mg.opts ? 'pre-wrap' : 'normal'}">${head}</div>` +
      row(mg.learn ? btn((touch ? '' : '1. ') + mgw(lang, 'learned'), 0) : mg.options.map((w, k) => btn((touch ? '' : `${k + 1}. `) + say(w), k)).join(''));
    el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => this.answer(mg.options[Number(b.dataset.w)])));
    el.style.marginTop = '0'; const over = el.getBoundingClientRect().bottom - innerHeight + 8; if (over > 0) el.style.marginTop = `${-over}px`;       // a long one on a small phone goes up
  }
  closeMinigame() {
    if (this.mg) document.body.classList.remove('sg-on');
    this.mg = null; this.mgHidden = false; if (this.small) { this.small.close(); this.small = null; }
    for (const k of ['mgEl', 'mgShield']) if (this[k]) { this[k].remove(); this[k] = null; }
  }

  // ------------------------------------------------------------ fights: a simple health model
  defeatEntities(d) {
    const out = new Set(this.entities(d.target)), made = this.fights && this.fights.men(d); if (made) for (const x of made) out.add(x);
    const grp = P(d, 'group'); if (Array.isArray(grp)) for (const t of grp) for (const x of this.entities(t)) out.add(x);
    return [...out];
  }
  // params.must_catch of a defeat goal: he is to be caught.  He gets away, he is not done; the stage's clock ends it
  mustCatch(n) { const l = this.activeDefeat().filter((o) => this.defeatEntities(o.def).includes(n)); return l.length > 0 && l.every((o) => P(o.def, 'must_catch') === true); }          // (not one whom another goal wants driven off)
  activeDefeat() { const c = this.ctx; return c ? c.runner.tracker.active.filter((o) => o.state === 'active' && o.def.type === 'defeat') : []; }
  // does anything still to come name him, as whatever (id, target, speaker, watchers ...): a stage not reached, this one's own goals and
  // fail rules, the mission's rules, a talk or its answers?  One too many who stays does no harm.  By the kind of person he is (npcId):
  // the stages and the talks still to come, not who is only brought in there.  (Shabara of the ferry runs from the brawl and comes back)
  wantedLater(n) {
    const c = this.g.runner && this.g.runner.ctx; if (!c) return false; if (n.wantedAt === c.stageId) return n.wanted;
    const D = c.def, now = D.stages.find((s) => s.id === c.stageId), named = (o, id) => !!id && JSON.stringify(o, (k, v) => (v && v.do === 'spawn_npc' ? { ...v, npc: undefined } : v)).includes(`"${id}"`);
    const come = D.stages.filter((s) => !c.stagesReached.has(s.id)), rest = [come, { ...now, on_enter: null }], talks = (D.dialogue || []).filter((d) => named([come, now], d.id));
    n.wantedAt = c.stageId; n.wanted = [n.localId, n.group].some((id) => named([rest, { ...D, stages: null, cleanup: null }], id)) || named([rest, talks], n.npcId); return n.wanted;
  }
  // can the player strike this one?  defeat targets and people who fight him
  isFoe(x) {
    if (!x || x.gone || x.dead || x.down || x.onCart) return false;          // (a thief on the moving cart is shaken off, not struck: cart_thief.js)
    if (x.task === 'fight_player') return true;
    return this.activeDefeat().some((o) => this.defeatEntities(o.def).includes(x));
  }
  foes() { return [...this.g.npcs.values(), ...this.g.props.values()].filter((x) => this.isFoe(x)); }
  // the player strikes: the nearest foe within 2.5 m in front (X: fists, staff or the flat of the blade, he goes
  // down; Shift+X: to kill); returns the one struck
  strike(target, lethal = false) {
    const hero = this.g.heroF0();
    let x = target && this.isFoe(target) ? target : null;
    if (!x) { let best = 2.5; for (const f of this.foes()) { const d = flat(f.pos).distanceTo(flat(hero)); if (d < best) { best = d; x = f; } } }
    if (!x || flat(x.pos).distanceTo(flat(hero)) > 2.6) return null;
    this.damage(x, 34, true, lethal);
    return x;
  }
  damage(x, amount, byPlayer, lethal = false) {
    if (x.fled && x.down && !x.dead) { this.fellRunner(x); return; }
    if (x.hp == null) x.hp = 100;
    x.hp -= amount;
    if (byPlayer) { x.hurt = true; this.g.bus.emit('NpcHurt', { entityId: x.id, byPlayer: true }); }
    // a beast that is only to be kept off (params.threat of a defend goal: the crocodile at the ford): at 40 % it has enough, and goes back to where it
    // came from for a while; it lay there dead or senseless after three blows, with half the time to go.  Who strikes to kill kills it
    if (x.den && (x.hp > 0 ? x.hp <= 0.4 * (x.maxHp || 100) : !lethal) && this.threat(x)) { x.hp = x.maxHp || 100; x.hurt = false; x.task = null; x.offT = 4; const T = this.g.c.heroControls && this.g.c.heroControls.tactics; if (x.tac) { if (T) T.release(x); x.tac.state = 'idle'; x.tac.engaged = false; } return; }
    if (x.charges && this.foesCome.enough(x, lethal)) return;
    if (x.hp > 0) return;
    const obj = this.activeDefeat().find((o) => this.defeatEntities(o.def).includes(x)); const def = obj?.def;
    // (the men mission_twists.js sends beside a group's body are of the same goal: the sword killed them in a fight without killing, and the riot of chapter 10 was lost by it)
    // (and who comes at him while he guards a door or leads somebody past, "no blades here", is no man of a defeat goal at all)
    const rule = def || (x.extraFor && (this.activeDefeat().find((o) => o.def.id === x.extraFor) || {}).def) || (this.ctx && (this.ctx.runner.tracker.active.find((o) => o.state === 'active' && o.def.type !== 'defeat' && (P(o.def, 'nonlethal') || P(o.def, 'non_lethal'))) || {}).def);
    const nonlethal = !lethal || !!(rule && (P(rule, 'nonlethal') || P(rule, 'non_lethal') || P(rule, 'scare_only') || P(rule, 'tackle') || P(rule, 'use_calm')));
    // a group shown by fewer bodies than the count: each body still standing goes down as often as it stands for
    // people (the ones the objective still needs, shared by the bodies still up)
    if (x.downFor !== (def ? def.id : null)) {
      const left = def ? Math.max(1, (def.count || 1) - (obj.n || 0)) : x.standsFor || 1;          // (standsFor: the men of a goal that lasts, foes_come.js)
      const up = def ? this.defeatEntities(def).filter((e) => !e.down && !e.dead).length : 1;
      x.downFor = def ? def.id : null; x.downsLeft = x.oneMan ? 1 : Math.ceil(left / Math.max(1, up));
    }
    x.downsLeft--;
    const killed = !nonlethal && byPlayer;
    this.g.bus.emit('NpcDown', { entityId: x.id, npcId: x.npcId ?? null, tag: x.localId ?? null, fled: false, killed });
    if (x.downsLeft > 0) { x.hp = x.maxHp || 100; this.g.c.heroControls?.tactics?.restand(x); return; }      // he falls; the next man comes (tactics.js)
    x.down = true; if (killed) x.dead = true;
    if (x.task === 'fight_player') x.task = null;
    if (x.obj && !x.animal) { x.obj.rotation.z = Math.PI / 2; }        // (a herd falls or runs by itself: acting_animals.js)
  }
  // who ran away and was caught up with: one blow and he lies there.  He was counted when he got away, so nobody counts him again
  fellRunner(x) { x.fled = false; x.flight = null; x.task = null; x.speed = 0; x.hp = 0; }
  threat(x) { const c = this.ctx; return !!c && c.runner.tracker.active.some((o) => o.state === 'active' && o.def.type === 'defend' && (x.hired === o.def.id || P(o.def, 'threat') && this.entities(P(o.def, 'threat')).includes(x))); }
  // he watches or answers a scene the stage asks for: he cannot fight then, so nobody hurts him, nor does a blow already on
  // its way (the slingers of the stage before killed him while he heard the elders).  A talk while he walks, drives or flees
  // is no scene: there he is in danger as before.
  get watching() { const r = this.g.runner, c = r && r.inScene && (r.dialogue.cur || r.dialogue.queue[0]); return !!(this.g.cine || (c && c.conv.kind !== 'scripted')); }
  hurtHero(amount) {
    if (this.heroHp <= 0 || this.inDark || this.watching) return;
    this.heroHp -= amount * mercy(lostHere(this.g.runner, this.ctx), typeof document !== 'undefined' && document.body.dataset.difficulty === 'katha' ? 'easy' : 'normal');      // (mercy.js)
    if (this.hpFloor && this.heroHp < this.hpFloor) this.heroHp = this.hpFloor;      // the cold open's fight: he cannot fall there (ui/coldfight.js)
    if (this.heroHp <= 0) { this.heroHp = 0; this.g.bus.emit('PlayerDied', { heroId: this.g.hub.world.heroId }); }
  }

  // ------------------------------------------------------------ NPC tasks (called by game.updateNpcs; true = moved here)
  // "Drive him off" (a defeat goal, its man has the task flee): he stays at what he does till the hero is near (15 m) or strikes him,
  // then he runs, and he is driven off when he is 30 m away, when nobody has seen him for 5 s, or when he has run 60 m with the hero
  // behind him (as fast as he is: the looters of chapter 14 were run after for nine minutes); he runs on till he is out of sight.  Not
  // where he is to be caught (params.must_catch): he runs to 45 m, walks on, and never counts
  flee(n, hero, dt, d) {
    const foe = !n.fled && this.isFoe(n), o = foe && this.activeDefeat().find((x) => this.defeatEntities(x.def).includes(n)), off = o && !this.mustCatch(n), F = n.flight || (n.flight = { near: false, unseen: 0, ran: 0 });
    if (off && !F.near && !n.hurt && d > 15) { n.speed = 0; return; } F.near = true;
    if (off ? d < 60 : d < 45) { const was = flat(n.pos); this.step(n, this.ways.fleeTo(n, hero), dt, SPEED.run, 0); F.ran += flat(n.pos).distanceTo(was); }
    F.unseen = this.g.leavers && this.g.leavers.seen(n) ? 0 : F.unseen + dt;
    if (!foe || !(off ? d > 30 || F.ran > 60 || (F.unseen > 5 && d > 8) : d >= 45)) return;
    if (this.mustCatch(n)) { if (d < 120) this.step(n, this.ways.fleeTo(n, hero), dt, SPEED.walk, 0); return; }          // (out of breath he walks on, and can be caught again; the clock ends it)
    const times = this.standsFor(n); n.fled = n.down = true;
    for (let i = 0; i < times; i++) this.g.bus.emit('NpcDown', { entityId: n.id, npcId: n.npcId ?? null, tag: n.localId ?? null, fled: true, killed: false });
  }
  // how many of the men a goal counts he stands for: as many as he would have gone down for (damage)
  standsFor(n) {
    const o = this.activeDefeat().find((x) => this.defeatEntities(x.def).includes(n)), def = o && o.def; if (!def || n.oneMan) return 1;
    if (n.downFor === def.id) return Math.max(1, n.downsLeft || 1);
    return Math.ceil(Math.max(1, (def.count || 1) - (o.n || 0)) / Math.max(1, this.defeatEntities(def).filter((e) => !e.down && !e.dead).length));
  }
  // params.fetch_m: he (or a calf, a thing of the mission) waits where he is until the player has come to him
  waits(x, hero) {
    if (!x.fetch) return false; if (flat(x.pos).distanceTo(flat(hero)) > 2.6) { x.speed = 0; x.faceTarget = hero.clone(); return true; }
    x.fetch = null; this.g.hud.toast(say(this.g.hud.lang, x.pos.y < WATER_Y ? 'got_him' : 'it_comes'), 2.5); return false;
  }
  npcTask(n, hero, dt) {
    if (n.flight && n.fled && !n.dead && n.task === 'flee') {
      // (nobody sees him, or he is 60 m off, or he has run 20 s and is far: he is gone, looked at or not, so that no list grows)
      const F = n.flight; F.off = (F.off || 0) + dt;
      const d = flat(n.pos).distanceTo(flat(hero)); if (d > 60 || (d > 25 && (F.off > 20 || !this.g.leavers.seen(n)))) { if (!this.wantedLater(n)) this.g.despawnNpc(n.id); else n.speed = 0; } else this.step(n, this.ways.fleeTo(n, hero), dt, SPEED.run, 0);
      return true;
    }
    if (n.down || n.dead || n.borne) { n.speed = 0; return true; }
    if (n.folk) return this.folk.task(n, hero, dt);
    if (n.racePace != null) { n.speed = n.racePace; return true; }      // (updateRace moves him: his horse's legs go at that pace)
    if (n.fright) return this.g.fright.task(n, hero, dt);            // struck, or a fight beside him (fright.js)
    if (n.ai && n.ai(n, hero, dt)) return true;            // a person with a mind of his own (the town watch, player/heat.js)
    if (n.round && this.dangers.round(n, dt)) return true;
    if (n.offT > 0) { if (!this.threat(n)) n.offT = 0; else { if (flat(n.pos).distanceTo(flat(n.den)) > 1.5) this.step(n, n.den, dt, SPEED.run, 1); else { n.speed = 0; n.offT -= dt; } if (n.offT <= 0) { n.task = 'fight_player'; if (n.tac) n.tac.alerted = true; } return true; } }
    if (this.waits(n, hero)) return true;
    if (n.escort || n.task === 'follow_player' || this.passengerOf(n)) return this.keepNear(n, hero, dt, n.escort || this.passengerOf(n) ? 2.2 : 2.6);
    if (n.lead && this.chase && this.chase.n === n) return this.chase.run(n, dt, hero);
    if (n.lead && n.lead.run) {
      const r = n.lead.run, goal = this.g.onGround(this.g.kmToF0(n.lead.goal));
      if (!r.off && r.rides === 1) { if (!r.at) { r.at = flat(hero); r.read = READ_S; } r.read -= dt; r.off = r.read <= 0 || flat(hero).distanceTo(r.at) > 1.5 || flat(hero).distanceTo(flat(n.pos)) < 8; if (!r.off) return this.walkTo(n, goal, dt, 1.2, n.lead.location); }          // (the words are read first: the boy with the purse was 63 m off before anybody had seen that he ran)
      r.t += dt;
      if (r.rides > 1 && this.onWheels()) return this.fleeOnWheels(n, r, goal, dt);          // (who steps down to run after him has a man on foot before him)
      return this.walkTo(n, goal, dt, r.f * (4.4 - 2.2 * Math.min(1, r.t / 15)) * (flat(hero).distanceTo(flat(n.pos)) > 50 ? 0.5 : 1), n.lead.location);          // (who hangs behind a stall for a moment has not lost him)
    }
    if (n.lead && n.lead.back && this.lookBack(n, hero, dt)) return true;
    if (n.lead && n.lead.goal) return this.walkTo(n, this.g.onGround(this.g.kmToF0(n.lead.goal)), dt, this.paceOf(n, n.lead.speed, hero, dt), n.lead.location);
    const a = n.taskArgs || {};
    if (n.task === 'walk_to' && a.x_km != null && !(a.location && this.g.runner && notYet(this.g.runner.tracker, a.location))) return this.walkTo(n, besideFire(this.g, n, this.g.onGround(this.g.kmToF0({ x: a.x_km, y: a.y_km }))), dt, this.paceOf(n, a.run ? SPEED.run : SPEED.walk, hero), a.location);
    if (n.task === 'fight_player' && !n.loaded) return true;             // nobody strikes before he can be seen
    if (n.task === 'fight_player') {
      if ((n.comes || n.charges) && this.foesCome.walk(n, hero, dt)) return true;
      const tac = this.g.c.heroControls?.tactics;
      if (!n.watch && tac && tac.safe('drive', () => tac.drive(n, hero, dt))) return true;    // how foes fight (player/tactics.js)
      const d = flat(n.pos).distanceTo(flat(hero));
      if (d > 1.6 && d < (n.hostileFor ? 160 : 60)) this.step(n, hero, dt, SPEED.run * 0.8, 1.6);        // (a foe of a defeat objective 60 to 150 m off stood for ever: he comes)
      n.hitT = (n.hitT ?? 1.5) - dt;
      if (d <= 1.9 && n.hitT <= 0 && !wallBetween(this.g.c.wallAhead, this.g.sceneOf(n.pos), this.g.sceneOf(hero))) { n.hitT = 1.8; this.hurtHero(3); }     // (not through a wall: doc 21 C3)
      n.faceTarget = hero.clone();
      return true;
    }
    if (n.task === 'flee') {
      const away = flat(n.pos).sub(flat(hero)); if (away.lengthSq() < 1e-4) away.set(1, 0, 0);
      const d = away.length();
      // (who fought him and is wanted no more, the talk goes on without him: he runs on till nobody sees him, and is gone)
      if (n.tac && !this.isFoe(n) && !this.wantedLater(n)) { if (d > 90 || (d > 25 && !this.g.leavers.seen(n))) this.g.despawnNpc(n.id); else this.step(n, this.ways.fleeTo(n, hero), dt, SPEED.run, 0); return true; }
      // (chased by the goal: away fast, then out of breath, so that a plain run has him after some 40 s and a sprint in 10 to 20)
      if (n.chasedFor) { const v = runSpeed(n.chasedFor, d, dt); if (d < 60) this.step(n, this.ways.fleeTo(n, hero), dt, v, 0); else n.speed = 0; return true; }
      this.flee(n, hero, dt, d); return true;
    }
    return false;
  }
  // params.looks_back_s (a follow unseen): every so many seconds he slows down and looks over his shoulder.  Whoever
  // stands still then, more than 6 m behind him, is one of the people in the street (game.watcherSees).
  lookBack(n, hero, dt) {
    const L = n.lead, was = L.t || 0; L.t = was + dt; const c = L.t % L.back, every = L.back, warn = every - 2.7, look = every - 1.9;
    if (c < warn || flat(n.pos).distanceTo(flat(this.g.kmToF0(L.goal))) < 12) { if (n.glance) { n.glance = false; n.faceTarget = null; } return false; }
    if (was % every < warn) { this.g.hud.toast(say(this.g.hud.lang, 'looks_back'), 2.2); audio.ui('objective'); }
    if (c >= look) { n.glance = true; n.faceTarget = hero.clone(); }
    n.speed = 0; return true;
  }
  // The speed of somebody the player follows: the player's own, never less than base.  He runs when the player runs,
  // goes on a chariot when the player rides (paceCar), and hurries when the player is in front of him.
  // Before a drive he lets the player find the reins first: far enough ahead he stands till the player's team has gone three metres (not where the game sets it), 30 s at most
  // (Karna's charge: he was 84 m off, of the 60 allowed, before a new player had read the goal).
  paceOf(n, base, hero, dt = 0) {
    const p = n.pace, w = n.starts; if (w && w.left > 0) { const m = w.was ? flat(hero).distanceTo(w.was) : 9; w.was = flat(hero); if (m < 1.5) w.gone = (w.gone || 0) + m; if (w.gone > 3) w.left = 0; else if (flat(hero).distanceTo(flat(n.pos)) >= w.m) { w.left -= dt; return 0; } }
    if (w && flat(hero).distanceTo(flat(n.pos)) > w.m) base *= 0.5;          // (and he reins in for one who falls behind: at a trot nobody came up with him, and nothing said why)
    if (!p) return base;
    const s = Math.min(RIDE_TOP, this.g.state.speed || 0);
    const ahead = flat(hero).distanceTo(flat(p.goal)) - flat(n.pos).distanceTo(flat(p.goal));
    return Math.max(base, ahead < 1 ? Math.max(SPEED.run, s * 1.25) : ahead < 7 ? s * 1.02 : ahead < 14 ? s * 0.9 : 0);
  }
  paceCar(n, on) {
    if (on && n.role && n.role.mount === 'horse') { if (n.act && !n.mountObj && !n.unseated) this.g.acting.mountHorse(n); if (n.mountObj) return; }      // (a horseman keeps pace on his horse: horse and man stood on a chariot)
    if (this.isProp(n) || !!n.paceCar === on || (on && !n.rig)) return;
    n.paceCar = on; if (on) this.upOn(n, null); else unrideRival(n);
  }
  // up on the floor of his own chariot.  What he did before ends first (acting.js release sets his body back to the ground: it did so a
  // step after he was lifted, and he stood with his legs through the floor)
  // (Karna's own car stands there: that is the one he goes off on, with its horses)
  upOn(n, ahead) {
    if (!n.raceLift && this.g.acting && this.g.acting.release) this.g.acting.release(n); const id = `obj_${String(n.npcId).replace(/^npc_/, '')}_chariot`, own = [...this.g.props.values()].find((p) => p.localId === id && p.look);
    if (own && !own.driven) takeStanding([own]); rideRival(n, ahead, this.g.c.heroControls, whiteCar(n) || (!!own && isWhite(own.model, id)));
  }
  passengerOf(n) { return this.vehicle && (this.passengers().includes(n) || !!(this.aboard && this.aboard.on.has(n))); }          // (named by the goal, or up beside him: aboard.js)
  keepNear(n, hero, dt, gap) {
    if (this.aboard && this.aboard.take(n)) return true;          // on the floor of the player's chariot (aboard.js)
    if (this.g.cine && this.g.cine.stay === n) { n.speed = 0; return true; }       // (the car stepped back from him for this scene: he does not walk up to the horses' noses again, scene_shot.js carBack)
    // (a cart or chariot that comes with him keeps its own length off: it drove in his chariot's body, solid.js)
    if (this.g.solid && this.g.solid.on && n.look && /chariot|cart/.test(n.model || '')) gap = this.teams.gap(n, Math.max(gap, this.vehicle ? 6 : 3.6));
    const d = flat(n.pos).distanceTo(flat(hero));
    if (d > 14 && this.ways.on) return this.ways.follow(n, hero, dt, gap, Math.max(this.vehicle ? SPEED.chariot : SPEED.run * 1.25, Math.min(RIDE_TOP, this.g.state.speed || 0) * 1.15));      // he runs; out of sight he has caught up
    n.farT = 0;
    let hurry = 1;
    if (d > 14) {
      // left behind (doc 21 A9): he is set down behind the hero only while nobody looks: 8 m behind him, behind the
      // lens, on a free spot (solid.js), and never while he or that spot is in the picture; in the picture he runs,
      // faster than the hero.  Further off than anyone sees (45 m) he is set down in any case: he is never lost
      const back = d > 45 ? gap : Math.max(gap, 8);
      const at = hero.clone().add(V(Math.sin(this.g.state.yaw + Math.PI) * back, 0, Math.cos(this.g.state.yaw + Math.PI) * back));
      const built = this.g.solid && this.g.solid.on && !this.isProp(n) && this.g.world.heightAt(this.g.sceneOf(at), false) !== null;
      const spot = this.g.onGround(built ? this.g.free(at, 3, 0.4) : at); const hw = this.headway;
      if (d > 45 || !hw || !(this.g.solid && this.g.solid.on) || (!hw.seen(n.pos) && !hw.seen(spot))) { this.moveThing(n, spot); return true; }
      hurry = 1.6;
    } else if (d > 8) hurry = 1.35;
    const s = Math.min(RIDE_TOP, this.g.state.speed || 0) * 1.1;          // a hero who sprints or rides is kept up with
    if (d > gap) this.step(n, this.followSpot(n, hero), dt, (this.vehicle ? Math.max(SPEED.chariot, s) : Math.max(SPEED.walk, Math.min(Math.max(SPEED.run, s), (d - gap + 1) * (s > SPEED.run * 1.2 ? 2 : 1)))) * hurry, gap);
    else if (d < 1.2 && !this.vehicle && !(this.g.solid && this.g.solid.on)) {      // (solid.js keeps them apart, never into a wall)
      // one who walks with him never stands inside him (after a cutscene both stand on one spot): a step aside
      const away = flat(n.pos).sub(flat(hero)); if (away.lengthSq() < 1e-4) away.set(-Math.sin(this.g.state.yaw), 0, -Math.cos(this.g.state.yaw));
      const at = this.g.onGround(n.pos.clone().addScaledVector(away.normalize(), Math.min(1.2 - d, 1.5 * dt)));
      if (!this.ways.on || this.ways.clear(n.pos, at, 0.25)) this.moveThing(n, at);
    }
    return true;
  }
  // several who keep near him do not all run for the one spot behind him (two hired men ran 11 s in each other,
  // ch13): each has his own place in the row, 1.2 m apart across his way; one alone aims at the hero himself
  followSpot(n, hero) {
    if (!(this.g.solid && this.g.solid.on) || n.rig === undefined) return hero;
    const now = this.headway && this.headway.tick; let F = this._row;      // (the game's first step moves the people before update() makes the headway guard)
    if (!F || F.tick !== now) { F = this._row = { tick: now, list: [] }; for (const x of this.g.npcs.values()) if (x.rig !== undefined && !x.gone && !x.down && !x.dead && (x.escort || x.task === 'follow_player')) F.list.push(x); }
    const i = F.list.indexOf(n); if (i < 0 || F.list.length < 2) return hero;
    const off = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.2 + (F.list.length % 2 ? 0 : 0.6), yaw = this.g.state.yaw;
    return hero.clone().add(V(Math.cos(yaw) * off, 0, -Math.sin(yaw) * off));
  }
  walkTo(n, goal, dt, speed, locationId) {
    const d = flat(n.pos).distanceTo(flat(goal));
    if (d < (n.task === 'walk_to' && n.taskArgs && n.taskArgs.near || 1.0) || this.ways.atEnd(n, goal)) {          // (or as near as a man can stand: the place is a well, a door)
      if (!n.arrived || n.arrivedAt !== locationId) { n.arrived = true; n.arrivedAt = locationId; this.g.bus.emit('NpcArrived', { entityId: n.id, locationId: locationId ?? null }); }
      if (n.task === 'walk_to') n.task = null;
      return true;
    }
    n.arrived = false;
    if (n.rideOn) return true;          // (he sits on somebody's elephant: she carries him there, acting.js onElephant)
    this.step(n, goal, dt, speed, 0);
    return true;
  }
  // a step toward the goal: ways.js; what is below it is for things on the water (a boat) and with ways.on = false
  step(n, goal, dt, speed, stopAt) {
    if (this.headway && flat(goal).distanceTo(flat(n.pos)) > stopAt + 1e-3 && this.headway.watch(n, goal, dt, stopAt)) return;
    if (this.ways.walk(n, goal, dt, speed, stopAt)) return;          // through the gates and streets, never through a wall (ways.js)
    const to = flat(goal).sub(flat(n.pos)); const len = to.length() - stopAt;
    if (len <= 1e-3) return;
    const s = Math.min(len, speed * dt);
    if (n.rig !== undefined && this.g.world.heightAt(this.g.sceneOf(n.pos), false) !== null && s < 1.5) {
      const tgt = n.pos.clone().addScaledVector(to.normalize(), s);
      if (this.g.moveToward(n, tgt, dt, speed)) return;
      if ((n.blocked || 0) < 2) return;
    }
    const next = n.pos.clone().addScaledVector(to.normalize(), s);
    const at = this.g.onGround(next); this.moveThing(n, n.escort && !this.isProp(n) ? this.afloat(at) : at); n.speed = speed; n.walkDir = to;
  }

  // ------------------------------------------------------------ every logic step
  update(dt, t) {
    const g = this.g; const hero = g.heroF0();
    (this.headway || (this.headway = new Headway(g))).frame(t);
    this.ways.tick(dt);
    this.updateCut(dt); this.dropFarTalk(dt); this.loads.update(dt); this.inArms && this.inArms.update(dt); this.companies && this.companies.update(dt); this.works.update(dt); this.dangers.update(dt); this.foesCome.update(dt); this.fights && this.fights.update(dt); this.twoWays && this.twoWays.update(dt); this.slowShot && this.slowShot.update(dt); this.tow.update(dt); this.rings.update(dt); this.crowdPress.update(); this.boat.update(dt);
    if (this.ox && !g.runner.ctx) this.leaveCart();
    const seat = g.c.heroControls && (g.c.heroControls.mount.riding || g.c.heroControls.mount.driving);
    for (const n of g.npcs.values()) if (n.pace || n.carFor) this.paceCar(n, !!seat || !!n.carFor);
    this.aboard.update(dt); this.rathin.update(dt); this.kampilya.update(dt); this.cartThief && this.cartThief.update(dt);
    this.updatePickups(t); this.folk.tick();
    if (this.chase) { if (this.chase.ctx !== g.runner.ctx) { this.chase.clear(); this.chase = null; } else this.chase.update(dt); }      // a chase through the lanes (chase.js)
    this.updateRace(dt);
    this.dayOfArms.update(dt);
    this.pieces.update(dt); this.lastMissions.update(dt); this.flood.update(dt); this.lac.update(dt); this.kings.update(dt); this.night.update(dt); this.karna.update(dt);
    if (this.getsOn && g.c.heroControls.mount.riding) { g.despawnNpc(this.getsOn.id); this.getsOn = null; }
    this.updateMinigame(dt);
    // props that walk: escorted things, the vehicle and its load follow the player; led things go to their place
    for (const p of g.props.values()) {
      if (this.waits(p, hero)) continue;          // (the calf came by itself, and for the test's player it was never fetched)
      if ((p.escort || p.lead) && this.teams.holds(p, hero, dt)) continue;
      if (p.escort || (this.vehicle && this.passengers().includes(p))) this.keepNear(p, this.teams.aim(p, hero), dt, 2.2);
      else if (p.lead && p.lead.goal) this.walkTo(p, g.onGround(g.kmToF0(p.lead.goal)), dt, this.paceOf(p, p.lead.speed, hero, dt), p.lead.location);
    }
    this.teams.update(dt); if (this.aboard.held && !this.aboard.held.lead) this.aboard.crew();          // (who stands on a chariot that has just rolled on)
    const tac = g.c.heroControls?.tactics; if (tac) tac.safe('tick', () => tac.tick(dt));      // turns, slots, reactions, arrows (player/tactics.js)
    if (this.heroHp > 0 && this.heroHp < 100 && !this.rathin.o && !this.foes().some((f) => f.task === 'fight_player' && flat(f.pos).distanceTo(flat(hero)) < 6)) this.heroHp = Math.min(100, this.heroHp + dt * 4);
    if (this.board && !g.choice && !g.hud.choiceBox?.classList?.contains('on') && !this.plan.open) this.drawBoard();
    this.cartThief && this.cartThief.hold();
  }
  key(e) {
    if (this.view.key(e)) return true;
    if (e.code === 'KeyX' && this.foes().length) { this.strike(null, e.shiftKey); return true; }
    if (this.small && !this.mgHidden && this.small.key(e)) return true;
    if (this.mg && !this.mgHidden && this.mg.kind === 'recite' && /^Digit[1-9]$/.test(e.code)) { const w = this.mg.options[Number(e.code.slice(5)) - 1]; if (w) this.answer(w); return true; }
    if (this.board && this.board.kind === 'approaches' && this.plan.key(e.code)) return true;
    if (this.board && this.board.kind !== 'switch' && /^Digit[1-9]$/.test(e.code)) { const b = this.g.hud.choiceBox.querySelectorAll('button')[Number(e.code.slice(5)) - 1]; if (b) b.click(); return true; }
    if (this.board && this.board.kind === 'switch' && e.code === 'KeyK') { this.switchHero(this.board.hero); return true; }
    return false;
  }
  state() {
    return { heroHp: Math.round(this.heroHp), vehicle: this.vehicle, day: this.day,
      race: this.race ? { next: this.race.next, marks: this.race.route.length, t: Math.round(this.race.t), len: Math.round(this.race.len) } : null,
      minigame: this.mg ? { kind: this.mg.kind, game: this.mg.minigame, play: this.mg.play, hidden: this.mgHidden, round: this.mg.round, rounds: this.mg.rounds } : null,
      board: this.board ? this.board.kind : null, pickups: this.pickups.filter((p) => !p.taken).length };
  }
}
