// The playable mission slice of the preview: joins the mission runner (mission.js) to the 3D walker.
// It gives the runner its services (world places, NPCs, props, inventory, HUD, clock, flags), plays the parts the
// mission file leaves to the engine (walk-and-talk, the princes' watch, the archery minigame, Drona's test, cutscene
// cameras), draws blips and the waypoint, and has hooks for the automatic test (window.__preview.game).
import { outOfHisWay } from './guard_look.js';
import { kirtiOf, srcOfGame } from './kirti.js';
import { Fright } from './fright.js';
import { keepOut } from './player/keepout.js';
import { firstShown, wholeSoon } from '../render/crowd.js';
import { dyeRig, dressOne } from './dye.js';
import { dropMarker, makeMarker, poseMarker } from './marker.js';
import * as THREE from 'three';
import { Bus, MissionRunner, TriggerManager, MissionLog, flatM, textOf } from './mission.js';
import { hideNames, inHiding, crownless, storyAt } from './disguise.js';
import { Hud } from './hud.js';
import { HI, NAMES, ORGS } from './text.js';
import { ArrowFlight, aimDirection, strawTarget, woodenBird, arrowMesh } from './archery.js';
import { Cues } from './mission_cues.js';
import { Army } from './army.js';            // whole armies on the field, few draw calls (army.js)
import { MissionWorld, STAND_Y, ROYAL_PART } from './systems.js';
import { verbOf, nameOver, countsTalk, soFar, toldWord, meant, nameless } from './talk_verbs.js';
import { cast, castFor } from './cast.js';
import { BodySwap } from './swap.js';
import { Preload } from './preload.js';
import { releaseBody } from '../people.js';
import { plainClothes, kingly, inBark, BARK_CLOTHES } from './townsfolk.js';
import { Autopilot } from './autopilot.js';
import { propLook, isCar, hideDriven } from './prop_looks.js';      // a mission's chariot or cart, not a box
import { isWhite } from './white_coat.js';
import { openView } from './openview.js';
import { realTrees, treesOf, trunkHit, guardTrunks } from './mission_trees.js';      // the neem and the bilva of a stage
import { plainProp } from './prop_plain.js';                // every other thing: jars, logs, a pyre, cows
import { Opening } from './opening.js';
import { EndCards } from './endcards.js';
import { Heat } from './player/heat.js';
import { Campaign, CampaignTriggers, CHAIN, bandOf, greatTalk } from './campaign.js';
import { accidental, clearLine } from './accident.js';             // an accident in a story fight is not an attack
import { onDry, tooDeep } from './dry_ground.js';       // nobody is set down in the river
import { lineActs, viewShot, tallness, layOn } from './big_scenes.js';       // the burning house, the camera on a thing, Baka's size
import { ProgressGuard } from './progress.js';
import { ActsChain } from './acts_chain.js';          // the story never stalls: a watchdog over the campaign
import { Activities } from './activities.js';
import { Echoes } from './echoes.js';
import { Memory } from './memory.js';
import { Encounters } from './encounters.js';
import { Tales } from './tales.js';
import { JobPost } from './jobpost.js';
import { besideOthers } from './second_ring.js';
import { thingsApart, besideWhatStands } from './things_apart.js';
import { say as goalSay } from './goal_say.js';
import { toHand } from './in_arms.js';
import { comesUp } from './comes_up.js';          // who has a question comes to him with it
import { laid as fireLaid, byFire } from './fire_round.js';          // nobody stands in a camp fire
import { placed } from './player/placed.js';
import { camClear } from './camclear.js';
import { Bins, kitMaterials, smallCrown } from '../render/kit.js';
import { audio } from '../audio/audio.js';
import { spoken } from '../audio/spoken.js';
import { drawShopBlip } from './economy.js';
import { failCard, wireMissionCard, missionCardTest, oneLine } from './mission_card.js';
import { toldShot, voiced } from './told_shot.js';
import { SeenSpeaker } from './seen_speaker.js';
import { setSight } from '../render/sightcut.js';
import { indoor, roomAt, floorY } from './indoor.js'; import { faceLight } from '../render/face_light.js'; import { shadeUnder } from '../render/ground_shade.js';
import { cartReady, sceneShot, cameraAt, freeBack, roomFill, sunBehind, tellerOf, pictured, stepApart, stepApartTwo, carBack, toldOf, aboutOf, findPerson, shotFault, shotCamera, lensOf, headPart, handShot, showsThing } from './scene_shot.js';
import { gather, giveBack } from './scene_cast.js';
import { inTopBand, inFeed } from '../ui/labelzone.js';
import { clueHidesMarker } from '../ui/guidance.js';
import { ScenePlaces } from './scene_places.js'; import { Specks } from './specks.js';
import { Acting } from './acting.js';
import { Leavers, OfferClock, onlyOnce, standTwice } from './comings.js';
import { standAt, besideCars, noteCar, whereNow } from './set_down.js';
import { Settled } from './settled.js'; import { EarlyGround } from './early_ground.js'; import { CampTurn } from './story_chapter.js';
import { WalledIn } from './walled_in.js';
import { BowLesson } from './bow_lesson.js';
import { OneText } from './one_text.js';
import { goalTip } from './fail_tips.js';
import { Tallies, gameSenses } from './tallies.js';
import { warnClosing } from './closing.js';
import { darken, StageFade } from './dark.js';
import { RQ } from '../render/quality.js';
import { LYING, afloat } from './bearing.js';          // who is carried over the shoulder
import { gpsMetres } from '../ui/radar.js'; import { ON_THE_ROAD } from '../ui/way_point.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const WATER_LINE = 0.65;          // the rivers' surface (player/moves.js WATER_Y)
const UP = V(0, 1, 0);
const flat = (v) => V(v.x, 0, v.z);
const TALK_GOALS = new Set(['talk_to', 'watch_cutscene', 'choose']);
const POLE = /standard|banner|flag|dhvaja|pennant|pole\b|totem/i;      // (spawnProp: tall things on a pole)
const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const GEM_M = 25;      // the turning gem over a place is for finding it from afar
const BREATH_HP = 60;
const SCAN_S = 6;      // a guard at his post looks a quarter turn aside every SCAN_S seconds (Game.postGuards)
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lerpAngle = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; };

// The people of the cold open and chapter 1 and the built characters (game/characters/roster.json ids) that play them:
// preview/pack_split.mjs puts these into the phone's first download.  Everybody else is found by cast.js: a named person
// in his own body, all others in an ordinary one (game/characters/bodies.json).  The fallback colours are for a page
// built without a character.
const PEOPLE = {
  npc_arjuna: { char: 'arjuna' },
  npc_bhima: { char: 'bhima' },
  // fallback colours are linear (three.js working space): small numbers are already strong colours
  npc_drona: { char: 'drona', fallback: { char: 'dhritarashtra', colours: { Dhoti: [0.62, 0.56, 0.44], Uttariya: [0.55, 0.17, 0.015], Sash: [0.55, 0.17, 0.015] } } },
  npc_kripa: { char: 'kripa', fallback: { char: 'dhritarashtra', colours: { Dhoti: [0.6, 0.57, 0.5], Uttariya: [0.22, 0.04, 0.02], Sash: [0.22, 0.04, 0.02] } } },
  npc_yudhishthira: { char: 'yudhishthira', fallback: { char: 'arjuna', colours: { Dhoti: [0.66, 0.6, 0.45], Uttariya: [0.7, 0.45, 0.03], Sash: [0.7, 0.45, 0.03] } } },
  npc_duryodhana: { char: 'duryodhana', fallback: { char: 'bhima', colours: { Dhoti: [0.42, 0.27, 0.02], Uttariya: [0.14, 0.01, 0.12], Sash: [0.14, 0.01, 0.12] } } },
  npc_o_armoury_master: { char: 'o_armoury_master', fallback: { char: 'bhima', colours: { Dhoti: [0.14, 0.09, 0.05], Uttariya: [0.07, 0.045, 0.025], Sash: [0.04, 0.03, 0.02] } } },
  // no roster entry of their own: ordinary bodies (cast.js picks a soldier, a watchman ...); the fallback is for a page without them
  npc_x_kaurava_retainer: { char: null, fallback: { char: 'o_bahu', colours: { Dhoti: [0.04, 0.04, 0.045], Uttariya: [0.22, 0.015, 0.015], Sash: [0.03, 0.03, 0.03] } } },
  npc_x_watchman: { char: null, fallback: { char: 'o_bahu', colours: { Dhoti: [0.5, 0.45, 0.36], Uttariya: [0.3, 0.025, 0.012], Sash: [0.55, 0.36, 0.03] } } },     // the town watch (player/heat.js)
  npc_x_camp_soldier: { char: null, fallback: { char: 'o_bahu', colours: { Dhoti: [0.1, 0.075, 0.05], Uttariya: [0.24, 0.035, 0.02], Sash: [0.07, 0.06, 0.05] } } },        // the cold open's fight (ui coldfight.js)
  npc_x_fleeing_soldier: { char: null, fallback: { char: 'o_bahu', colours: { Dhoti: [0.05, 0.045, 0.04], Uttariya: [0.03, 0.03, 0.035], Sash: [0.12, 0.02, 0.01] } } },   // a man running out of the burning camp (ui story.js)
};
export const MISSION_CHARS = [...new Set(Object.values(PEOPLE).map((p) => p.char).filter(Boolean))];
// how much room (m) a mission place needs around it when it is snapped to open ground
const NO_MARKS = new Set(['boot', 'loading', 'title', 'menu', 'who', 'intro', 'ending']);          // (ui.js modes with a picture of the land behind the words)
const AT_RANGE = new Set(['set_target', 'practice', 'the_test', 'report']);          // (the parts of the first mission after the walk with the bows)
const ROOM = { loc_school_range: 5, loc_school_tree_target: 4.5, loc_school_armoury: 1.5 };
const BODY_R = 0.3;              // a person's radius for walking into other people (m); the hero is blocked at 0.55 m
const QUEST_ITEMS = ['item_bow_bundle', 'item_wooden_bird'];

export async function startGame(ctx) {
  const g = new Game(ctx);
  await g.init();
  return g;
}

export class Game {
  constructor(c) {
    Object.assign(this, { c, world: c.world, scene: c.scene, camera: c.camera, state: c.state, manifest: c.manifest });
    this.params = c.params;
    this.missionId = this.params.get('mission') || 'ch01_school_of_arms';
    // the story campaign (campaign.js) unless one mission is asked for (?mission=..., the tests of one mission)
    this.campaignMode = !this.params.get('mission') && this.params.get('campaign') !== '0';
    this.bus = new Bus();
    this.flags = new Map([['prologue.done', true]]);
    this.items = new Map(); this.money = 0;
    this.progress = { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 };
    this.hour = 8;
    this.npcs = new Map(); this.props = new Map(); this.nextId = 1;
    this.slots = new Map(); this.trail = []; this.markers = new Map(); this.tags = new Map();
    this.log = []; this.timeScale = Number(this.params.get('timescale') || 1);
    this.root = new THREE.Group(); this.root.name = 'mission'; this.scene.add(this.root);
    this.origin0 = { ...this.world.origin };
  }

  // ------------------------------------------------------------ frames: frame0 = the scene frame of the start origin
  sceneOf(v) { return v.clone().add(this.root.position); }
  heroF0() { return this.state.pos.clone().sub(this.root.position); }
  kmToF0(p) { return V((p.x - this.origin0.x) * 1000, 0, -(p.y - this.origin0.y) * 1000); }
  f0ToKm(v) { return { x: this.origin0.x + v.x / 1000, y: this.origin0.y - v.z / 1000 }; }
  // How near he must be to a goal at p (km, a place) that lies on dry land while he still wades or swims before it: he comes out
  // of the water first.  (The king's fire on the landing in the Hiranvati counted twenty metres off, and the last talk of the
  // mission was held up to the hips in the stream.)  Not for one who sits on a horse, a car or in a boat; r when all is dry
  wadeRing(p, r) {
    const hc = this.c.heroControls, m = hc && hc.moves; if (!p || r <= 4 || !m || !m.depthUnder || this.seated() || !(m.depthUnder() > 0.5)) return r;
    if (this.sys && this.sys.boat && this.sys.boat.on) return r;
    const h = this.world.heightAt(this.sceneOf(this.kmToF0(p)), false); return h === null || h === undefined || h < WATER_LINE ? r : 4;
  }
  // the ground a person stands on: the terrain, or a floor built on it up to 2 m higher (a hall's plinth, a raised
  // court: a person put there by the terrain alone stood in the floor to the waist); off the built tiles the stand-in
  // ground (systems.js).  Cached on a 25 cm grid (people walk every frame); the cache is dropped when the origin moves.
  ground(v) {
    const s = this.sceneOf(v); { const R = roomAt(s); if (R) return floorY(R) - this.root.position.y; }          // (a room of the town: town_doors.js)
    const t = this.world.heightAt(s, false);
    if (t === null) return this.sys ? STAND_Y : null;
    const o = this.world.origin; if (!this.floors || this.floorsAt !== o.x + ',' + o.y || this.floors.size > 6000) { this.floors = new Map(); this.floorsAt = o.x + ',' + o.y; }
    // (a cell with no floor is looked at again after 15 s: a tile's floors may come in after its ground)
    const cx = Math.round(s.x * 4), cz = Math.round(s.z * 4), k = cx + ',' + cz, now = performance.now(), c = this.floors.get(k); let up = c && (c.up > 0 || c.edge || now - c.t < 15000) ? c.up : undefined;
    if (up === undefined || c.edge) {
      // the colliders of the tiles within 60 m: a building near a tile's edge belongs to the tile next door
      const km = this.world.toWorldKm(s); const cols = [];
      for (const dx of [-0.06, 0, 0.06]) for (const dy of [-0.06, 0, 0.06]) { const e = this.world.tileAt(km.x + dx, km.y + dy); if (e && e.collider && !cols.includes(e.collider)) cols.push(e.collider); }
      const rc = this.floorRay || (this.floorRay = new THREE.Raycaster());
      const at = (x, z) => { rc.set(V(x, t + 2, z), V(0, -1, 0)); rc.far = 2.05; for (const h of cols.length ? rc.intersectObjects(cols, false) : []) { const r = h.point.y - t; if (r > 0.9 && h.face.normal.y < 0.9) continue; return r > 0.04 ? r : 0; } return 0; };          // (a slope that high is a low eave over him)
      up = at(s.x, s.z);
      // a cell with the edge of a floor in it is asked anew at every spot: beside a plinth or a low wall he was lifted
      // onto its height for a step (doc 21 A5)
      if (!c || !c.edge) { const edge = cols.length > 0 && [[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([a, b]) => Math.abs(at(cx / 4 + a * 0.125, cz / 4 + b * 0.125) - up) > 0.06);
        this.floors.set(k, { up, edge, t: this.world.tileAt(km.x, km.y) ? now : now - 14000 }); }          // (no building loaded here yet: look again in a second)
    }
    return t + up + (this.places ? this.places.lift(v, t + up) : 0);          // (a hall's carpet over the floor: scene_places.js)
  }
  // a place where no floor was found is looked at anew (ground() keeps its answer for 15 s)
  floorNew(v) { const s = this.sceneOf(v), k = Math.round(s.x * 4) + ',' + Math.round(s.z * 4), c = this.floors && this.floors.get(k); if (c && !c.up) this.floors.delete(k); }
  free(v, r = 3, room = 0.8) { return this.c.freeSpot(this.sceneOf(v), r, room).sub(this.root.position); }
  // a designed spot for a person or a thing of a story place: open ground near it; while its houses are being taken off, the spot itself (settled.js looks again)
  spot(v, r, room) { return this.beingCleared(v) ? this.onGround(v.clone()) : this.free(v, r, room); }
  // open ground of a story place whose houses are still being taken off (land/land.js): open, whatever stands there now
  beingCleared(v) { const L = this.world.land; return !!(L && L.beingCleared && L.beingCleared(this.f0ToKm(v))); }
  // are houses near it still being taken off?  (a cut road, a Retry: the picture stays dark so long, systems.js updateCut)
  clearingNear(v, r = 25) { const L = this.world.land; return !!(L && L.beingCleared && L.beingCleared(this.f0ToKm(v), r)); }
  onGround(v) { const h = this.ground(v); if (h !== null) v.y = h; return v; }

  async init() {
    const base = 'assets/game/';
    const [mission, locs] = await Promise.all([
      fetch(`${base}missions/${this.missionId}.json`).then((r) => { if (!r.ok) throw new Error('no mission file ' + this.missionId + ' (run npm run build)'); return r.json(); }),
      fetch(`${base}world/locations.json`).then((r) => r.json()),
    ]);
    this.def = mission;
    this.locs = new Map(locs.locations.map((l) => [l.id, l]));
    this.locCache = new Map(); this.moved = new Map();
    this.hud = new Hud(document.getElementById('game-ui'), { lang: this.params.get('lang') === 'hi' ? 'hi' : 'en' }); hideNames(this, kingly);
    // a hint is shown once per save: its key is kept in the flags (saved with the world; not journaled by a retry)
    this.hud.hintOnce = (k) => { const f = k.startsWith('hint.') ? k : 'hint.' + k; if (this.flags.get(f)) return false; this.flags.set(f, true); return true; };
    this.hud.onLang = () => this.relabel();
    // phones: tap the prompt for E, tap the subtitle for the next line
    this.hud.promptBox.addEventListener('click', () => this.interact());
    this.hud.subBox.addEventListener('click', () => { const d = this.runner && this.runner.dialogue; if (d && d.current) d.nextLine(); });
    document.body.classList.add('game');
    this.fadeEl = document.getElementById('g-fade'); this.stageFade = new StageFade(this);
    const hub = this.hub = {
      bus: this.bus, flags: this.flags, progress: this.progress, hud: this.hud, missionLog: new MissionLog(),
      fade: (dark, seconds) => this.stageFade.fade(dark, seconds), dark: (dt = 0) => { if (dt) this.stageFade.tick(dt); return this.stageFade.on || !!(this.sys && this.sys.dark && this.sys.dark.scene) || !!(this.places && this.places.dark); }, first: (a, c) => this.standsFirst(a, c), pace: RQ.phone ? 6 : 0, far: (a, c) => { const at = a.location && c.resolveLocation(a.location); return !!at && flat(this.kmToF0(at)).distanceTo(flat(this.heroF0())) > 120; },          // (dark.js; systems.js dim: a scene in a place he was just brought to)
      voice: spoken,          // (the lines said aloud: audio/spoken.js)
      lookup: (key, t) => (this.hud.lang === 'hi' ? HI[key] ?? t.hi ?? null : null),
      log: (m) => { this.log.push(m); if (this.log.length > 200) this.log.shift(); },
      clock: { get hour() { return game.hour; }, setHour: (h) => this.setHour(h), setMoon: (on) => this.setMoon(on), setAir: (n, now) => this.c.looks && this.c.looks.setAir && this.c.looks.setAir(n, now) },
      inventory: {
        count: (i) => this.items.get(i) || 0,
        give: (i, n = 1) => { this.items.set(i, (this.items.get(i) || 0) + n); this.onItems(); },
        take: (i, n = 1) => { this.items.set(i, Math.max(0, (this.items.get(i) || 0) - n)); this.onItems(); },
        nishka: () => this.money, addNishka: (n) => { this.money += n; },
      },
      world: {
        heroId: 'p_sainik',
        playerPosition: () => this.f0ToKm(this.heroF0()), ring: (p, r) => this.wadeRing(p, this.places && this.places.ring ? this.places.ring(p, r) : r),
        resolveLocation: (id) => this.location(id),
        // the road of this goal is still to be cut, or being cut (systems.js planCut): whom he follows stands at its other end
        roadToCut: (goal) => !!this.sys && (!!this.sys.dark || this.sys.cutsNow.some((k) => k.d.id === goal)),
        markOf: (goal, placed) => (this.sys ? this.sys.markOf(goal, placed) : null),
        position: (id) => { const p = this.props.get(id); return p ? this.f0ToKm(p.pos) : null; },
        bears: (id) => (this.army ? this.army.twists.bears(id) : null),
        spawnProp: (model, pos, meta) => this.spawnProp(model, pos, meta),
        despawn: (id) => this.despawnProp(id),
        rests: (id) => this.leavers.rests(id),          // (a covered dead man of an ended mission goes when nobody looks: comings.js)
      },
      npcs: {
        spawn: (req) => this.spawnNpc(req),
        setTask: (id, task, args) => { const n = this.npcs.get(id); if (n) { this.getsUp(n); n.task = task; n.taskArgs = args; } else { const p = this.props.get(id); if (p) p.lead = task === 'walk_to' && args.x_km != null ? { objectiveId: null, goal: { x: args.x_km, y: args.y_km }, location: args.location, speed: 1.6 } : null; } },          // (a cart drives on to its place)
        position: (id) => { const n = this.npcs.get(id); return n && !n.gone ? this.f0ToKm(n.pos) : null; },
        isDead: (id) => !!(this.npcs.get(id) || {}).dead, isDown: (id) => !!(this.npcs.get(id) || {}).down,
        wasHurtByPlayer: (id) => !!(this.npcs.get(id) || {}).hurt,
        exists: (id) => { const n = this.npcs.get(id); return !!n && !n.gone; },
        despawn: (id) => this.despawnNpc(id),
        bodyThere: (id, since) => { const n = this.npcByMission(id); return !n || n.gone || !!n.loaded && firstShown(n, this.npcs.values()) && (!since || wholeSoon(n, since)); },      // (a scene waits for the bodies of its speakers, half a second at the most for their first picture, and half a second or ten pictures, whichever is later, for the whole body of who speaks first)
        perform: (id, act, args) => this.acting.perform(id, act, args),     // the "perform" action (acting.js)
        comesUp: (id) => comesUp(this, this.npcByMission(id)),          // (who asks walks up to him first: comes_up.js)
        retire: (id) => this.leavers.retire(id),          // an ended mission's people walk off out of sight (comings.js)
      },
    };
    const game = this;
    // the generic world systems for every mission file (systems.js): stand-in places and people, tasks, fights, races ...
    this.sys = new MissionWorld(this); this.simT = 0; hideDriven(this); this.swap = new BodySwap(this);
    await this.sys.init();
    this.heat = new Heat(this);          // the wanted level and the town watch (player/heat.js)
    this.army = new Army(this);          // a mission's armies on the field (army.js)
    openView(this);                      // put somewhere with a wall at his back: the camera turns to where it has room (openview.js)
    this.places = new ScenePlaces(this); // the halls, stands and yards of the story, where the hero is near (scene_places.js)
    this.acting = new Acting(this);      // every person does what the scene says (acting.js)
    this.settled = new Settled(this); this.earlyGround = new EarlyGround(this); this.walledIn = new WalledIn(this); this.campTurn = new CampTurn(this); this.leavers = new Leavers(this); this.offers = new OfferClock(); this.fright = new Fright(this);     // coming and going, one clock for offers (comings.js)
    this.offers.busy = () => this.runner.busy; this.bus.on('MissionEnded', () => this.offers.ended());
    this.runner = new MissionRunner(hub, { [mission.id]: mission }); this.runner.clockHeld = () => !!(this.sys && this.sys.mg && !this.sys.mgHidden); this.runner.barsOn = () => !!this.cine || this.cues.showing; this.cues = hub.cues = new Cues(this);          // (the music, the camera and his hands at a mission's word: mission_cues.js)
   
    this.tallies = new Tallies({ bus: this.bus, runner: this.runner, sense: gameSenses(this), say: (t, sec) => this.hud.toast(t, sec), lang: () => this.hud.lang });     // what the medals count (tallies.js)
    // the page follows the mission that is started (its people, places and screens); this.def is that mission's file
    this.preload = new Preload(this);    // the people of the next stages, read in ahead (preload.js)
    const start0 = this.runner.start.bind(this.runner);
    this.runner.start = (id) => { if (this.runner.state === 'idle' && this.runner.missions[id]) this.def = this.runner.missions[id]; return start0(id); };
    greatTalk(mission);          // (a great choice is a scene: campaign.js; also for one mission alone)
    if (this.campaignMode) {
      const data = await fetch(`${base}ui_data.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (data) {
        this.campaign = new Campaign(this, data); this.campaign.doors.groups = () => kirtiOf(data, srcOfGame(this)).groups;          // (fame, for the doors of the endings)
        this.campaign.register(mission);
        this.triggers = new CampaignTriggers(hub, this.runner, {}, this.campaign);
        this.campaign.eventsOn = !navigator.webdriver || this.params.get('events') === '1';
        this.campaign.prefetch();
      }
    }
    if (!this.triggers) this.triggers = new TriggerManager(hub, this.runner, { [mission.id]: mission });
    if (!this.campaign) fetch(`${base}ui_data.json`).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && Array.isArray(d.chapters)) this.chapterList = d.chapters; }).catch(() => {});
    // the arrows fly in the mission's frame (this.root); targets and walls are in the scene: off the start origin
    // (the floating origin moved, far missions) they are put into the same frame
    this.flight = new ArrowFlight(this.root, { targets: () => this.arrowTargets().map((t) => ({ ...t, centre: t.centre.clone().sub(this.root.position) })),
      solids: (p) => this.solidsAt(p), origin: () => this.root.position, wind: V(), onSound: (kind, p) => audio.arrowHit(kind, p) });
    this.buildRange();
    this.jobs = this.campaignMode ? new Activities(this) : null;      // side activities of free roam (activities.js)
    // the giver stands at his place (a world NPC: his roster id is his entity id)
    this.giver = this.spawnNpc({ npcId: mission.giver.npc, model: 'master', location: mission.giver.location, entityId: mission.giver.npc });
    this.worldGivers = new Map([[mission.giver.npc, { id: this.giver, mission: mission.id }]]);
    this.listen();
    wireMissionCard(this);              // Restart from the start, the start card closes at a tap (mission_card.js)
    if (this.campaign) this.wireCampaign();
    if (this.campaign) this.echoes = new Echoes(this);       // the world answers the hero's deeds (echoes.js)
    if (this.campaign) this.memory = new Memory(this);       // remembered by name, the reason where it bites (memory.js)
    if (this.campaign) this.encounters = new Encounters(this);   // chance meetings found by sound (encounters.js)
    if (this.campaign) { this.tales = new Tales(this); this.jobpost = new JobPost(this); }   // the wandering suta's tales, the job post (tales.js, jobpost.js)
    if (this.campaign) this.opening = new Opening(this);         // the first freedom: the master's horse, the town opens (opening.js)
    if (this.campaign) this.endcards = new EndCards(this);       // the title at the gate, the wheel at the first choice, after the war (endcards.js)
    if (this.campaign) this.acts = new ActsChain(this);          // several files as the acts of one big mission (acts_chain.js)
    if (this.campaign) this.progressGuard = new ProgressGuard(this);   // nothing open, no blip, a card left behind: put right (progress.js)
    this.oneText = new OneText(this);       // one text at a time in free roam (one_text.js)
    this.setupInput();
    this.setHelp();
    this.onItems();
    // test only: ?autopilot=1 plays the mission by itself through the real rules (autopilot.js)
    if (this.params.get('autopilot')) this.autopilot = new Autopilot(this, { choice: Number(this.params.get('apchoice') || 0) });
  }

  // ------------------------------------------------------------ places (LocationDb): POI + offset east/north, as designed
  // A place stands exactly where game/world/locations.json puts it (the POI of game/world/regions.json + offset_m),
  // the same mapping the engine's LocationDb uses.  The world layout keeps the ground round the school of arms free of
  // houses (tile_build.CLEAR_M, the POI's clear_m in the manifest), so the school's places sit on open ground.  Only a
  // place whose designed spot is under a house (the layout did not keep it clear) is moved to the nearest open ground;
  // such places are listed in this.moved (and the mission log; test_mission.mjs reports them) so the layout can be fixed.
  location(id) {
    if (this.locCache.has(id)) return this.locCache.get(id);
    const raw = this.rawLocation(id, 0) ?? this.sys.rawPlace(id);
    // not on a built tile (or no spot known): the place stands on the stand-in ground and is recorded (systems.js)
    if (!raw || !this.sys.builtTile(raw)) { const km = this.sys.standInPlace(id, raw); this.locCache.set(id, km); return km; }
    if (!this.world.tileAt(raw.x, raw.y)) return raw;       // built but not loaded yet: the designed spot, snapped once it is
    const want = this.onGround(this.kmToF0(raw)); if (this.beingCleared(want)) return raw;          // (asked again when its houses are gone)
    const p = this.free(want, 45, ROOM[id] ?? 1.2);
    const off = flat(p).distanceTo(flat(want));
    if (off > 0.01) {
      const poi = this.poiOf(id);
      this.moved.set(id, { metres: Math.round(off * 10) / 10, poi: poi && poi.id, from_poi_m: poi ? Math.round(Math.hypot(raw.x - poi.pos_km[0], raw.y - poi.pos_km[1]) * 1000) : null, clear_m: poi ? poi.clear_m || 0 : null });
      this.hub.log(`place ${id}: designed spot under a house, moved ${off.toFixed(1)} m to open ground`);
    }
    const km = this.f0ToKm(p); this.locCache.set(id, km);
    return km;
  }
  // the POI a place hangs on (through other places), from the manifest
  poiOf(id, depth = 0) {
    const l = this.locs.get(id); if (!l || depth > 6) return null;
    const at = typeof l.at === 'string' ? { poi: l.at } : l.at || {};
    if (at.poi) return (this.manifest.pois || []).find((x) => x.id === at.poi) || null;
    return at.location ? this.poiOf(at.location, depth + 1) : null;
  }
  rawLocation(id, depth) {
    const l = this.locs.get(id); if (!l || depth > 6) return null;
    const at = typeof l.at === 'string' ? { poi: l.at } : l.at || {};
    let base = null;
    if (at.poi) { const p = (this.manifest.pois || []).find((x) => x.id === at.poi); if (p) base = { x: p.pos_km[0], y: p.pos_km[1] }; }
    if (!base && at.location) base = this.rawLocation(at.location, depth + 1);
    if (!base && at.settlement) {
      for (const e of this.world.tiles.values()) for (const s of e.place.settlements || []) if (s.id === at.settlement) base = { x: e.tile.x + s.pos[0] / 1000, y: e.tile.y + s.pos[1] / 1000 };
      // a town whose tile is not loaded (the big land's towns): the land's plan, else the regions' list - a mission, the
      // map and the travel lost the place (null) and the mission could not be started
      if (!base) { const t = this.world.land && this.world.land.spec && (this.world.land.spec.settlements || []).find((x) => x.id === at.settlement); if (t) base = { x: t.x, y: t.y }; }
      if (!base && this.sys && this.sys.settlements && this.sys.settlements.has(at.settlement)) { const q = this.sys.settlements.get(at.settlement); base = { x: q[0], y: q[1] }; }
    }
    if (!base) return null;
    const o = Array.isArray(l.offset_m) ? l.offset_m : l.offset_m ? [l.offset_m.east ?? l.offset_m.x ?? 0, l.offset_m.north ?? l.offset_m.y ?? 0] : [0, 0];
    return { x: base.x + (o[0] || 0) / 1000, y: base.y + (o[1] || 0) / 1000 };
  }
  locF0(id) { const k = this.location(id); return k ? this.onGround(this.kmToF0(k)) : null; }

  // ------------------------------------------------------------ the range: straw butts, the target tree (school furniture, not mission entities)
  buildRange() {
    const R = this.locF0('loc_school_range'), T = this.locF0('loc_school_tree_target');
    this.rangeAt = R;
    // shooting direction: the clear line of 18 m closest to the tree (the range points at the tree)
    const want = T ? Math.atan2(T.x - R.x, T.z - R.z) : -Math.PI / 2;
    let best = null;
    for (let i = 0; i < 24; i++) {
      const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12);
      const d = V(Math.sin(a), 0, Math.cos(a));
      if (!this.clearLine(R, d, 18)) continue;
      best = d; break;
    }
    this.rangeDir = best || V(Math.sin(want), 0, Math.cos(want));
    this.rangePerp = V(-this.rangeDir.z, 0, this.rangeDir.x);
    this.straw = [-2.6, 0, 2.6].map((s, i) => {
      const p = this.onGround(R.clone().addScaledVector(this.rangeDir, 15).addScaledVector(this.rangePerp, s));
      const m = strawTarget(); m.position.copy(p); m.rotation.y = Math.atan2(-this.rangeDir.x, -this.rangeDir.z);
      this.root.add(m);
      return { id: 'straw_' + (i + 1), mesh: m, pos: p };
    });
    // shooting line mark (a strip of lime on the ground)
    const line = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc8bfa4, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    line.position.copy(R).addScaledVector(this.rangePerp, 2.5).add(V(0, 0.04, 0)); line.rotation.y = Math.atan2(this.rangePerp.x, this.rangePerp.z) + Math.PI / 2;
    this.root.add(line);
    // the tree at the end of the range, with a high branch for the bird
    this.tree = T ? this.makeTree(T) : null;
  }
  clearLine(from, dir, len) {
    const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
    for (const h of [0.6, 1.5]) {
      const o = this.sceneOf(from).add(V(0, h, 0)); ray.set(o, dir); ray.far = len;
      if (ray.intersectObjects(this.solidsAt(o), false).length) return false;
    }
    for (let s = 2; s <= len; s += 2) { const g = this.ground(from.clone().addScaledVector(dir, s)); if (g === null || Math.abs(g - from.y) > 0.8) return false; }
    return true;
  }
  perchBird(p, b) {
    const at = this.onGround(this.rangeAt.clone().addScaledVector(this.rangeDir, 7).addScaledVector(this.rangePerp, 2.9)), bark = kitMaterials(this.c.base, this.manifest).bark, g = new THREE.Group();
    const limb = (r0, r1, from, to) => { const d = to.clone().sub(from), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 7), bark); m.position.copy(from).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); m.castShadow = true; g.add(m); };
    limb(0.08, 0.06, V(0, -0.2, 0), V(0.05, 1.25, 0)); limb(0.06, 0.05, V(0.05, 1.2, 0), V(-0.12, 1.85, 0)); limb(0.035, 0.015, V(0.05, 1.2, 0), V(0.75, 1.6, 0)); limb(0.05, 0.04, V(-0.7, 1.85, 0), V(0.45, 1.85, 0));
    g.position.copy(at); g.rotation.y = Math.atan2(-this.rangeDir.x, -this.rangeDir.z); b.scale.setScalar(2.4); b.position.set(-0.12, 1.88, 0); b.rotation.y = -Math.PI / 2; g.add(b); p.obj.add(g); p.pos = at.clone();
  }
  makeTree(p) {
    const g = new THREE.Group(); g.position.copy(p);
    const bark = kitMaterials(this.c.base, this.manifest).bark;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.32, 7.2, 9), bark); trunk.position.y = 3.6; g.add(trunk);
    const dirOut = this.rangeDir.clone().negate();                // the branch points back at the range
    const a = Math.atan2(dirOut.x, dirOut.z);
    const bdir = V(Math.sin(a), 0.3, Math.cos(a)).normalize();
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 2.6, 7), bark);
    branch.position.set(0, 4.3, 0).addScaledVector(bdir, 1.3); branch.quaternion.setFromUnitVectors(UP, bdir); g.add(branch);
    // the crown: sprays of leaves (src/render/kit.js), all above the bird's branch so the bird stays in sight
    const bins = new Bins();
    smallCrown(bins, V(0, 7.9, 0), 2.8, 29, 6.4);
    for (const m of bins.meshes(kitMaterials(this.c.base, this.manifest), true)) g.add(m);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.root.add(g);
    const perch = V(0, 4.3, 0).addScaledVector(bdir, 2.45).add(V(0, 0.06, 0));
    return { group: g, pos: p, perch, perchWorld: p.clone().add(perch), facing: a };
  }

  // ------------------------------------------------------------ NPCs (INpcService)
  spawnNpc(req) {
    const id = req.entityId || `npc${this.nextId++}`;
    const pos = onlyOnce(this, req, req.location ? this.locF0(req.location) : this.heroF0()) || this.laidHere(req) || this.slotFor(req);       // (nobody exists twice: comings.js)
    const spec = req.char ? { char: req.char } : castFor(this, req, PEOPLE[req.npcId] || this.sys.specFor({ ...req, at: pos }), pos);      // who plays him (cast.js)
    const n = { id, npcId: req.npcId, localId: req.localId, at: req.location, model: req.model, slot: req.slot, spec, pos, yaw: this.rangeDir ? Math.atan2(this.rangeDir.x, this.rangeDir.z) : 0, home: pos.clone(),
      obj: new THREE.Group(), rig: null, standIn: false, task: req.task || null, faces: req.faces || null, hurt: false, dead: false, gone: false, phase: 0, breath: Math.random() * 6, speed: 0, path: null, meter: 0, headTurn: 0, nextTurn: 4 + Math.random() * 6, shootT: 2 + Math.random() * 5 };
    if (req.model === 'prince') n.yaw = Math.atan2(this.rangeDir.x, this.rangeDir.z);
    else if (req.location === 'loc_school_range') n.yaw = Math.atan2(this.rangeDir.x, this.rangeDir.z);
    else n.yaw = yawTo(pos, this.heroF0());
    if (pos.walkOn) {          // (the player followed him here and sees him: he goes to his spot on foot)
      n.yaw = pos.yaw; const to = this.slotFor(req), k = this.f0ToKm(to); n.home = to; if (Math.hypot(to.x - pos.x, to.z - pos.z) > 2) { n.task = 'walk_to'; n.taskArgs = { x_km: k.x, y_km: k.y }; }
    }
    n.obj.position.copy(pos); n.obj.rotation.y = n.yaw; this.root.add(n.obj);
    this.npcs.set(id, n); this.settled.put(n, 'npc');
    this.loadBody(n);
    return id;
  }
  slotFor(req) {
    const loc = req.location; const base = loc ? this.locF0(loc) : onDry(this, this.heroF0());          // (the hero swims: on the bank, dry_ground.js)
    if (!base) return onDry(this, this.heroF0());
    const k = this.slots.get(loc) || { prince: 0, other: 0 }; this.slots.set(loc, k);
    let p;
    if (loc === 'loc_school_range' && this.rangeDir) {
      // princes along the shooting line, teachers a few steps behind them
      // (the first place nobody has: counted on through a whole evening, the people of the next contest stood 26 m off, too far to be heard)
      const row = req.model === 'prince' ? 'prince' : 'other'; let i = 0; while ([...this.npcs.values()].some((n) => !n.gone && n.slot === row + i)) i++; req.slot = row + i;
      if (row === 'prince') p = base.clone().addScaledVector(this.rangePerp, 1.2 + 1.8 * i);
      else p = base.clone().addScaledVector(this.rangeDir, -3.2).addScaledVector(this.rangePerp, 2 + 2.4 * i);
    } else {
      const one = this.locs.get(loc); if (one && one.spot && (!k.other || ![...this.npcs.values()].some((n) => !n.gone && Math.hypot(n.pos.x - base.x, n.pos.z - base.z) < 0.7))) { k.other++; return this.onGround(this.spot(base, 1.5, 0.25)); }       // (a place for one man stands exactly there: a seat at the dice; also when he is put there again in the next stage: Shakuni sat in the back door)
      const a = (k.other++) * 2.1 + 0.7; p = base.clone().add(V(Math.sin(a) * 2.2, 0, Math.cos(a) * 2.2));
    }
    const set = (v) => { let q = this.onGround(this.spot(v, 4, 0.5)); if (!tooDeep(this, base)) q = onDry(this, q); return this.places ? this.places.yard(q, req.model) : q; };
    p = set(p); return loc === 'loc_school_range' && this.rangeDir ? p : besideWhatStands(this, besideOthers(this, base, p, set));          // (the 4th stood on the 1st)
  }
  async loadBody(n) {
    // his own built character (cast.js); a stand-in (another built body, other clothes) only when it was not built
    const c = this.manifest.characters; const own = n.spec.char && c.find((x) => x.id === n.spec.char);
    const fb = n.spec.fallback || {};
    const ch = own || c.find((x) => x.id === fb.char) || c.find((x) => (cast.on ? cast.isBody(x.id) : x.sex === 'male' && x.id !== this.c.hero.c.id));
    n.standIn = !own; n.charId = ch ? ch.id : null; n.dye = own ? n.spec.dye || null : fb.colours || null;
    n.plain = !own && !(ch && cast.isBody(ch.id)) && !ROYAL_PART.test(`${n.model || ''} ${n.localId || ''} ${n.npcId || ''}`.toLowerCase());     // a borrowed body in plain clothes (townsfolk.js)
    if (inBark(n)) { n.plain = true; n.dye = BARK_CLOTHES; }          // (he has left the world: bark clothes, no crown, no gold, no bow)
    n.hides = inHiding(n, this.runner && this.runner.ctx && this.runner.ctx.def.id); if (n.hides) n.plain = true;          // (he hides: nobody would take a man with a crown for a poor brahmin)
    if (!own) this.hub.log(`${n.npcId}: character ${n.spec.char || '?'} not built, stand-in on ${n.charId || 'a plain body'}`);
    let rig = null;
    if (ch) {
      try { rig = await this.bodyFor(n, ch.id); } catch (e) { this.hub.log('character ' + ch.id + ': ' + e.message); }
    }
    if (n.gone) return;
    if (!rig) {
      // its body did not load (doc 21 I3: never a grey dummy in play): once more, then other built bodies of the same sex
      const others = c.filter((x) => x !== ch && x.id !== this.c.hero.c.id && (!ch || x.sex === ch.sex)).slice(0, 3);
      for (const alt of ch ? [ch, ...others] : others) {
        try { rig = await this.bodyFor(n, alt.id); } catch (e) { this.hub.log('character ' + alt.id + ': ' + e.message); }
        if (n.gone) return;
        if (rig) { n.standIn = alt !== own; n.charId = alt.id; break; }
      }
    }
    if (rig) this.wear(n, rig);
    else {
      // no built body at all: a plain mannequin
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.2, 4, 10), new THREE.MeshStandardMaterial({ color: 0x8a6a4a })); m.position.y = 0.85; m.castShadow = true;
      n.obj.add(m); n.height = 1.75; n.noBody = true;
    }
    n.loaded = true; n.loadedAt = performance.now();
  }
  // a new copy of a built character, in this person's dyes
  async bodyFor(n, id) {
    const ch = this.manifest.characters.find((x) => x.id === id);
    const rig = await this.c.loadCharacter(this.c.base + ch.glb, ch.colours);
    // his mission's or his part's dyes; an ordinary body worn by several people in town: another set for each (dye.js)
    const b = !n.dye && cast.isBody(rig.bodyId) && cast.body(rig.bodyId);
    if (b) dressOne(n, rig, b, n.id || n.npcId || id, [...this.npcs.values(), ...((this.c.walkers && this.c.walkers()) || [])].filter((x) => !x.pos || !n.pos || x.pos.distanceTo(n.pos) < 60));
    else dyeRig(rig, n.dye);
    return rig;
  }
  // (his gold and crown go here, not where he is first loaded: they came back with his own body, when its download was in)
  wear(n, rig) { if (n.plain) n.plainAway = plainClothes(rig, n.hides || inBark(n)); if (crownless(n.npcId, storyAt(this))) kingly(rig, false); const big = tallness(n.npcId); rig.root.scale.multiplyScalar(big); rig.root.position.y = -rig.footY * big; n.obj.add(rig.root); n.rig = rig; n.height = rig.height * big; }
  // one just laid down at the goal (bearing.js), whom the next stage sets there anew: he lies where he was laid
  laidHere(req) { const L = this.wasLaid; if (!L || L.npc !== req.npcId || performance.now() - L.t > 1500 || !req.location) return null; const at = this.locF0(req.location); this.wasLaid = null; return at && Math.hypot(at.x - L.pos.x, at.z - L.pos.z) < 25 ? L.pos : null; }
  despawnNpc(id) { const n = this.npcs.get(id); if (!n) return; if (n.laid) this.wasLaid = { npc: n.npcId, pos: n.pos.clone(), t: performance.now() }; n.gone = true; this.root.remove(n.obj); releaseBody(n.rig); releaseBody(n.rig2); this.npcs.delete(id); const t = this.tags.get(id); if (t) { t.remove(); this.tags.delete(id); } }
  npcByMission(id) {
    const ctx = this.runner.ctx || this.runner.lastCtx;
    // one role spawned at two places: the one near the hero is meant (mission.js speakerTooFar)
    // (one who lies there beaten counts as 30 m farther: the robber who kneels and begs is meant, not the one of the five who fell nearer)
    if (ctx && id && id.startsWith('npc_') && ctx.cleanup.filter((e) => e.npcId === id).length > 1) {
      const h = this.heroF0(); let best = null, m = Infinity; for (const n of this.npcs.values()) if (n.npcId === id && !n.retired && !n.gone) { const d = flat(n.pos).distanceTo(flat(h)) + (n.down || n.dead ? 30 : 0); if (d < m) { m = d; best = n; } } if (best) return best;
    }
    const ent = ctx ? ctx.entityIdOf(id) : id; return this.npcs.get(ent) || [...this.npcs.values()].find((n) => !n.retired && (n.npcId === id || n.localId === id)) || null;
  }
  headOf(n) { return this.sceneOf(n.pos).add(V(0, (n.height || 1.75) * 0.93, 0)); }
  heroHead() { return this.state.pos.clone().add(V(0, (this.c.hero.rig.height || 1.75) * 0.93, 0)); }

  // ------------------------------------------------------------ props (IWorld.SpawnProp)
  // a stage stands a chariot or a cart somewhere: the stables, yards and halls round it come first (spawnProp), in pieces on a phone.  -> what to wait for, or null
  standsFirst(a, c) {
    if (!RQ.phone || !this.places || a.do !== 'spawn_prop' || !a.location || !isCar(a.model || '')) return null;
    const at = c.resolveLocation(a.location); if (!at) return null; const w = this.places.soon(at, 90), g = this; this.places.carComes = !w.done; let t = 0;
    // (then where it can stand, a look round in a picture of its own: spawnProp finds it done in the next one)
    return { blocking: true, get done() { const now = performance.now(); if (!w.done) return false; if (!t) { t = -now; return false; } if (t < 0) { if (now + t < 3) return false; t = now; try { const p = g.onGround(g.kmToF0(at)); g.stood = g.standCar(g.places.yard(p, a.model), a.model); } catch (e) { g.stood = null; } t = performance.now(); } return performance.now() - t > 3; } };
  }
  // open ground for a chariot or a cart near its place, and how it stands there; found a moment ago (standsFirst) it is taken from there
  standCar(from, model) {
    const K = this.stood; this.stood = null; if (K && K.model === model && performance.now() - K.t < 1000 && K.from.distanceToSquared(from) < 1e-4) return K; let pos = from, yaw = Math.random() * Math.PI * 2; const s = this.solid && this.solid.on;
    if (s && this.world.heightAt(this.sceneOf(pos), false) !== null) pos = this.onGround(this.spot(pos, 8, 1.6)); const c = s && !this.beingCleared(pos) && standAt(this, pos, yaw); return { model, from: from.clone(), t: performance.now(), pos: c ? c.at : pos, yaw: c ? c.yaw : yaw };
  }
  spawnProp(model, pos, meta = {}) {
    const id = `prop${this.nextId++}`;
    const p = { id, model, localId: meta.localId, pos: this.onGround(this.kmToF0(pos)), obj: new THREE.Group(), pickups: [] }; if (this.places) p.pos = this.places.yard(p.pos, model);          // (a cart does not stand in a room: scene_places.js)
    // a standard, banner or pole stands beside its place, 3.5 m to the side of the way he comes: the place is where the
    // hero goes to stand (a slot in the array), and a pole on it went up through his head, in the camera's view
    if (POLE.test(model)) {
      const h = this.heroF0(); const d = flat(p.pos).sub(flat(h)); if (d.lengthSq() < 1) d.set(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw));
      d.normalize(); p.pos = this.onGround(p.pos.clone().add(V(d.z, 0, -d.x).multiplyScalar(3.5)));
    }
    if (model === 'wooden_bird' && this.tree) {
      const b = woodenBird(), own = this.def.stages.some((x) => (x.objectives || []).some((o) => o.type === 'hit_targets' && o.target === meta.localId)); p.obj.add(b); p.bird = b; this.bird = p;
      // (the mark of a round, the archery contest: a bigger one, side on, its head on, on a cut branch 7.6 m before him, to the right of the straw targets: clear of him and of them, before the grey wall (to the left are green trees).  In the tree 80 m
      // away it was ten points on the screen, brown before the brown trunk, behind the lines of the goal.  The bird of Drona's test stays as it was shot)
      if (own) { this.headOff = false; this.perchBird(p, b); } else { b.position.copy(this.tree.perchWorld); b.rotation.y = this.tree.facing; p.pos = this.tree.pos.clone(); }
      if (this.headOff) this.knockHead(true);
    } else if (/^arrow_group_(\d+)/.test(model)) {
      const count = Number(model.match(/(\d+)/)[1]);
      for (let i = 0; i < count; i++) {
        // spent arrows lie between the shooting line and the butts, a few beyond them
        const along = 4 + ((i * 37) % 13) + (i % 4 === 3 ? 4 : 0), side = (((i * 53) % 11) - 5) * 0.9;
        let q = this.rangeAt.clone().addScaledVector(this.rangeDir, along).addScaledVector(this.rangePerp, side);
        q = this.onGround(this.free(q, 3, 0.4));
        const m = arrowMesh(); m.scale.setScalar(1.1);
        m.position.copy(q).add(V(0, 0.05, 0)); m.rotation.set(-Math.PI / 2 + 0.25, 0, 0); m.rotateY((i * 2.4) % (Math.PI * 2)); m.rotation.y = i * 1.7;
        const glint = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
        glint.position.copy(q).add(V(0, 0.12, 0));
        p.obj.add(m, glint); p.pickups.push({ pos: q, mesh: m, glint, taken: false, i });
      }
      this.spent = p;
    } else if (model.startsWith('dropped:')) {
      const m = this.carryMesh(model.slice(8)); m.position.copy(p.pos).add(V(0, 0.12, 0)); m.rotation.z = Math.PI / 2; p.obj.add(m); p.item = model.slice(8);
    } else if ((p.look = propLook(model, this.c.heroControls, isWhite(model, p.localId)))) {
      if (this.places) this.places.ensure(this.f0ToKm(p.pos), 90);          // (the stables and yards round it first: it was stood on open ground, and their posts and troughs came up round it)
      // (a chariot or a cart is stood on open ground: its place point was in a wall or a jar now and then; solid.js)
      const K = this.standCar(p.pos, model); p.pos = K.pos; p.car = true; p.look.position.copy(p.pos); p.look.rotation.y = K.yaw; p.obj.add(p.look); noteCar(this, 'stood here', p.pos, p.look.rotation.y); if (this.sys) this.sys.ownCarComes(p);       // a chariot or a cart (prop_looks.js)
    } else {
      // the plain shape of what it is, not a brown box (prop_plain.js); put down before the hero, not under his feet
      p.look = plainProp(model, this.c.heroControls); p.look.position.copy(p.pos); p.obj.add(p.look); layOn(p.look, model, (x, z) => { const y = this.ground(p.pos.clone().add(V(x, 0, z))); return y == null ? 0 : y - p.pos.y; });
      if (!p.look.userData.big && flat(p.pos).distanceTo(flat(this.heroF0())) < 1.4) p.look.position.copy(this.onGround(this.free(this.heroF0().addScaledVector(V(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw)), 1.9), 3, 0.4)));
      if (!p.look.userData.big) this.sys.gap('props', model, 'no model in the preview: a plain shape');
    }
    this.props.set(id, p); if (!p.item && !p.bird && !p.pickups.length && !POLE.test(model)) thingsApart(this, p);          // (none lies in another)
    this.root.add(p.obj); fireLaid(this, p); if (p.look && !p.look.userData.big) shadeUnder(p.look); if (treesOf(model)) { guardTrunks(this); realTrees(this, p); } cartReady(p); if (this.sys.folk) this.sys.folk.add(p); if (!p.item && !p.bird && !p.pickups.length) this.settled.put(p, 'prop', p.car ? 1.6 : 0.3);
    return id;
  }
  whereNow() { return whereNow(this); }          // (for the tests' log: set_down.js)
  clearDropped() { for (const p of [...this.props.values()]) if (p.item) this.despawnProp(p.id); }
  despawnProp(id) { const p = this.props.get(id); if (!p) return false; this.root.remove(p.obj); this.props.delete(id); if (this.spent === p) this.spent = null; if (this.bird === p) this.bird = null; return true; }

  // ------------------------------------------------------------ carried things
  carryMesh(item) {
    const g = new THREE.Group();
    if (item === 'item_bow_bundle') {
      const wood = new THREE.MeshStandardMaterial({ color: 0x7a5530, roughness: 0.8 });
      for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.7, 5), wood); b.position.set((i % 3 - 1) * 0.045, 0, (Math.floor(i / 3) - 0.5) * 0.045); b.rotation.z = (i - 2.5) * 0.02; g.add(b); }
      const cord = new THREE.MeshStandardMaterial({ color: 0xd8c9a3 });
      for (const y of [-0.45, 0.45]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 5, 12).rotateX(Math.PI / 2), cord); r.position.y = y; g.add(r); }
    } else if (item === 'item_kuru_standard') {          // over his shoulder, the cloth behind him
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 2.9, 7), new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.8 })), cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.95, 4, 1), new THREE.MeshStandardMaterial({ color: 0xa8281c, roughness: 0.9, side: THREE.DoubleSide }));
      cloth.rotation.y = Math.PI / 2; cloth.position.set(0, 0.9, -0.32); g.add(pole, cloth);
    } else if (item === 'item_wooden_bird') { const b = woodenBird(); b.scale.setScalar(0.72); b.position.y = -0.03; g.add(b); }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  onItems() {
    const hold = QUEST_ITEMS.filter((i) => (this.items.get(i) || 0) > 0);
    this.hud.carry(hold);
    if (!hold.length && (this.items.get('item_kuru_standard') || 0) > 0) hold.push('item_kuru_standard');          // (seen on him; he does not put it down on the way)
    const key = hold.join(',');
    if (key === this.heldKey) return; this.heldKey = key;
    if (this.held) this.c.hero.obj.remove(this.held);
    this.held = null;
    if (!hold.length) return;
    const m = this.carryMesh(hold[0]);
    if (hold[0] === 'item_bow_bundle') { m.position.set(0.2, 1.45, -0.05); m.rotation.set(0.15, 0, -1.1); } else if (hold[0] === 'item_kuru_standard') { m.position.set(0.2, 1.72, -0.3); m.rotation.set(-0.95, 0, 0); } else { m.position.set(0.28, 0.95, 0.32); m.userData.inHand = true; }          // (then where his hand is: in_arms.js toHand)
    this.c.hero.obj.add(m); this.held = m; toHand(this);
  }

  // ------------------------------------------------------------ events of the runner
  listen() {
    const b = this.bus, hud = this.hud;
    b.on('MissionOffered', () => {});
    b.on('MissionStarted', () => { this.giversForMission(); hud.startCard(this.def, (t) => this.text(t), this.chapterName(this.def.chapter)); this.passedShown = false; this.toast = null; audio.ui('start'); });
    b.on('StageStarted', (e) => {
      if (e.checkpoint) { this.cpHero = { stage: e.stageId, pos: this.heroF0(), yaw: this.state.yaw }; if (this.runner.ctx.stagesReached.size > 1) { hud.toast(hud.t('checkpoint_saved')); if (this.sys.heroHp > 0) this.sys.heroHp = Math.max(this.sys.heroHp, BREATH_HP); } }          // (he gets his breath: with a third of his strength left from one fight he died in the next one in twenty seconds, and Retry then gave him all of it)
      if (e.stageId === 'carry_bows') { const m = this.npcs.get(this.def.giver.npc); if (m) { m.task = 'walk_with_player'; this.trail = [m.pos.clone(), this.heroF0()]; m.trailAt = 0; } }
      // the master walked the bows over with him: he stays at the range now (the hero reports to him there, ch01 report)
      // (also when a saved game goes on at the shooting: he stood at the armoury again, 123 m there to report and 115 m back to the servant)
      if (AT_RANGE.has(e.stageId) && this.def.id === 'ch01_school_of_arms') {
        const m = this.npcs.get(this.def.giver.npc), R = this.locF0('loc_school_range') || this.heroF0();
        if (m) {
          // (left behind on the way: he comes up to the range, a few steps from the hero)
          const hero = e.stageId === 'set_target' ? this.heroF0() : R; if (flat(m.pos).distanceTo(flat(hero)) > 15) this.placeNpc(m, this.onGround(this.free(hero.clone().add(V(2.5, 0, 2.5)), 4, 0.5)));
          m.task = null; if (!m.home0) m.home0 = m.home.clone(); m.home = m.pos.clone(); m.faceTarget = null;
        }
      }
    });
    b.on('DialogueStarted', (e) => { if (e.kind === 'cutscene') this.startCine(e.conversation); });
    b.on('DialogueLine', (e) => this.onLine(e));
    b.on('DialogueFinished', (e) => { if (this.cine && this.cine.conv === e.conversation) this.endCine(); });
    b.on('ChoiceOffered', (e) => {
      this.choice = e; this.choiceBefore = { dharma: this.progress.dharma, standing: { ...this.progress.standing } };
      this.bigChoice = this.isBigChoice(e) ? { t: 0, conv: e.conversation, ang: this.bigChoiceAngle() } : null;
      if (this.bigChoice) { audio.ui('start'); this.hud.letterboxOn(true); }
      this.showChoices();
    });
    b.on('ChoiceMade', (e) => {
      const ctx = this.runner.ctx || this.runner.lastCtx; const big = !!this.bigChoice;
      if (this.bigChoice) { this.bigChoice = null; if (!this.cine) this.hud.letterboxOn(false); }
      this.choice = null; hud.choices(null);
      const conv = ctx && ctx.conversation(e.conversation); const ch = conv && (conv.choices || []).find((x) => x.id === e.choiceId);
      if (this.campaign && ctx && ch && this.choiceBefore) this.campaign.choiceMade({ def: ctx.def, conv, choice: ch, before: this.choiceBefore, big });
      this.choiceBefore = null;
    });
    b.on('MinigameRequested', (e) => { if (e.minigame === 'archery') this.startArchery(e); });
    for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => { if (this.arch && !this.arch.done && this.arch.objectiveId === e.objectiveId) this.stopArchery(); });      // a shot that was only offered goes with its stage, a round without a small game with its last hit: with arrows left Aim and Draw stood where the next fight needs Strike and the next goal Sneak
    b.on('StealthStarted', (e) => { const s = { ...e, watchers: (e.watchers || []).map((id) => this.npcs.get(id)).filter(Boolean) }; this.stealth = s; for (const w of s.watchers) if (e.sight) w.sight = e.sight; else delete w.sight; this.postGuards(s); });
    // a session ends with its objective (objectives end with their stage; a done one no longer watches)
    const endStealth = (e) => {
      const s = this.stealths && this.stealths.get(e.objectiveId); if (!s) return;
      this.stealths.delete(e.objectiveId);
      const still = this.stealthWatchers(); for (const w of s.watchers) if (!still.has(w)) { w.meter = 0; w.scan = null; }
    };
    b.on('StealthEnded', endStealth);
    b.on('ObjectiveCompleted', endStealth);
    b.on('TalkedTo', (e) => this.settled.touched(e.entityId));
    b.on('ObjectiveCompleted', (e) => { if (e.objectiveId === 'pick_arrows' || e.objectiveId === 'deliver_bows' || e.objectiveId === 'place_bird') hud.toast('✓'); audio.ui('objective'); });
    b.on('MissionFailed', (e) => {
      audio.ui('failed');
      this.endCine(true); this.stopArchery(); this.stealth = null; this.choice = null; hud.choices(null);
      const { info, acts } = failCard(this, e);          // why, one tip, Retry / Restart / Skip / Quit (mission_card.js)
      goalTip(this, info);                               // (no tip for this reason: one by the goal, fail_tips.js)
      this.failInfo = info;
      hud.failScreen(this.failInfo, acts);
    });
    b.on('MissionRetry', (e) => {
      this.headOff = false; this.clearDropped();       // the checkpoint gives the things back: the dropped ones go
      const m = this.npcs.get(this.def.giver.npc);
      if (m) { m.task = null; m.path = null; if (e.stageId === 'intro' || e.stageId === this.def.start_stage) this.placeNpc(m, m.home); }
      if (this.cpHero && this.cpHero.stage === e.stageId) this.placeHero(this.cpHero.pos, this.cpHero.yaw);
    });
    b.on('MissionPassed', (e) => { this.passResult = e.result; });
    b.on('MissionEnded', (e) => {
      if (this.campaign) this.campaign.onEnded(e);
      this.stopArchery(); this.stealth = null; this.clearDropped(); this.endCine(true);   // a mission quit in a cutscene leaves no camera lock behind
      // a mission given up: its giver goes back where it is given (ch01's master had moved his home to the range: the
      // mission taken again there found the bows at the range at once and skipped their walk)
      const m = this.npcs.get(this.def.giver.npc); if (m && !e.passed) { m.task = null; if (m.home0) { m.home = m.home0; m.home0 = null; } this.placeNpc(m, m.home); }
      if (m && e.passed) this.sendHome(m);
    });
  }
  retry() { this.hud.failScreen(null); this.failInfo = null; this.runner.retry(); }
  // ------------------------------------------------------------ the story HUD: what the campaign says, shown
  wireCampaign() {
    const cam = this.campaign, hud = this.hud;
    const T = (o) => (o ? (hud.lang === 'hi' ? o.hi || o.en : o.en) : '');
    hud.showDharma(true);
    // the feed is short: "+2 Dharma", "Respect −2: Armoury master".  The same kind of change within a few seconds
    // adds up on one line instead of stacking new ones (sum: the running total of that line).
    const sums = new Map();
    const sum = (key, d) => { const now = performance.now(), s = sums.get(key); const v = s && (s.until > now || (hud.waits && hud.waits(key))) ? s.v + d : d; sums.set(key, { v, until: now + 5000 }); if (!v && hud.forget) hud.forget(key); return v; };
    const sgn = (n) => `${n > 0 ? '+' : '−'}${Math.abs(n)}`;
    cam.on('Dharma', (e) => {
      const was = bandOf(e.from), now = bandOf(e.to); const v = sum('dharma', e.delta);
      if (v) hud.consequence(`<b>${sgn(v)} ${hud.t('dharma')}</b>`, v > 0 ? 'good' : 'bad', 5, 'dharma');
      if (was.id !== now.id) hud.consequence(`${hud.t('band_into')} <b>${hud.t('band_' + now.id)}</b>`, e.delta > 0 ? 'good band' : 'bad band', 6);
      audio.ui(e.delta > 0 ? 'objective' : 'back');
    });
    cam.on('Standing', (e) => {
      // an organisation (ORGS) or a person (roster id: the NAMES table), never the id itself
      const who = ORGS[e.org] ? T(ORGS[e.org]) : hud.name(e.org); const v = sum('st:' + e.org, e.delta);
      if (v) hud.consequence(`<b>${hud.t('respect')} ${sgn(v)}:</b> ${esc(who)}`, v > 0 ? 'info up' : 'info down', 5, 'st:' + e.org);
    });
    cam.on('Remembered', (e) => { if (!(e.choice && e.choice.remember)) hud.toast(hud.t('remembered'), 3.5); });     // (a named one: memory.js)
    cam.on('Teaser', (e) => {
      const m = e.mission; const def = cam.defs.get(m.id);
      // one short line: the summary or its first sentence when short, else what to do first (mission_card.js)
      const line = oneLine(def, (t) => this.text(t), this.text(m.summary || def?.summary || ''));
      const loc = def && (def.trigger?.location ?? def.giver?.location); const l = loc && this.locs.get(loc);
      const place = l && l.name ? T(l.name) : '';
      hud.teaser({ head: `${hud.t('next_story')}${m.chapter ? ` · ${hud.t('chapter')} ${m.chapter}` : ''}`, title: this.text(m.title), line, letter: m.letter || def?.giver?.blip?.letter,
        where: `${hud.t('next_go')} ${[m.letter, place].filter(Boolean).join(' · ')}` });       // (no letter: "Go to Field village", not "Go to  · Field village")
      audio.ui('objective');
    });
    cam.on('EventSpawned', (e) => {
      const c = e.colour; hud.consequence(`<i class="dot ${c}"></i>${hud.t(c === 'red' ? 'event_red' : c === 'white' ? 'event_white' : 'event_blue')} <span>— ${hud.t(c === 'red' ? 'event_where_red' : 'event_where')}</span>`, 'event_' + c, 8);
      audio.ui('start');
    });
    cam.on('TimePassed', () => hud.toast(hud.t('time_passes'), 2));
    cam.on('ChapterStarted', (e) => {
      setTimeout(() => warnClosing(this, e.chapter), 8000);          // the open tales that end with this chapter, said once (closing.js)
      const ch = cam.data.chapters[e.chapter - 1]; if (!ch) return;
      // after the pass card, never over it: "The Forest Years" was written across "Mission complete" on a phone
      const show = () => {
        clearTimeout(this.chapT);
        if (this.passResult || this.passShown || this.failInfo || (this.acts && this.acts.flow)) { this.chapT = setTimeout(show, 300); return; }
        hud.chapterCard({ n: e.chapter, title: T(ch.title), parva: T(ch.parva), event: T(ch.event) });
      };
      show();
    });
  }
  // per frame (cheap: the HUD writes only on a change): the wheel and the "Next" line
  updateStoryHud() {
    const cam = this.campaign; if (!cam) return;
    const d = this.progress.dharma; const b = bandOf(d);
    this.hud.dharma(d, b.id, this.hud.t('band_' + b.id));
    this.nextT = (this.nextT || 0) + 1; if (this.nextT % 6) return;
    const nx = !this.runner.busy && !this.endingRunning ? cam.next() : null;
    const def = nx && cam.defs.get(nx.id);
    const mk = this.ownMark();          // (what he marked himself goes before the story: the line went on counting the metres to the next mission)
    if (mk) { this.hud.setNext(mk.title || goalSay(this.hud.lang === 'hi' ? 'hi' : 'en', 'own_mark'), '\u25bc'); this.hud.nextDistance(flatM(this.hub.world.playerPosition(), mk)); return; }
    if (!def) { this.hud.setNext(null); return; }
    this.hud.setNext(`${this.hud.t('next')}: ${this.text(def.title)}`, def.giver?.blip?.letter || nx.letter);
    const p = this.location(def.trigger?.location ?? def.giver?.location);
    this.hud.nextDistance(p ? flatM(this.hub.world.playerPosition(), p) : null);
  }
  // the place the player marked (map, job board, letter) while no mission runs: { x, y, title, id } or null.  title: what stands there
  // (named: who set the mark for him says what it is), null for a spot tapped on the map.  The next mission's own place is no mark of its own
  ownMark() {
    const ui = this.c.heroControls && this.c.heroControls.c && this.c.heroControls.c.ui, w = ui && ui.waypoint; if (!w || !this.campaign || (this.jobs && this.jobs.run) || this.runner.busy || this.endingRunning) return null;
    const nx = this.campaign.next(), def = nx && this.campaign.defs.get(nx.id), p = def && this.location(def.trigger?.location ?? def.giver?.location); if (p && flatM(p, w) < 12) return null;
    const N = this.markNamed, own = N && flatM(N, w) < 3 ? N : null; return { x: w.x, y: w.y, title: own ? own.title : null, id: own ? own.id : null };
  }
  text(t) { return textOf(t, this.hub.lookup); }
  relabel() {
    this.runner.tracker.hudText = '\u0000';               // the objective line is written again in the new language
    if (this.runner.ctx && this.runner.tracker.updateHud) this.runner.tracker.updateHud();      // now (the pause menu shows it before the next step)
    if (this.jobs) this.jobs.relabel();
    const s = this.hud.render.sub; const ctx = this.runner.ctx;
    if (s && s.info && s.info.textObj && ctx) this.hud.showSubtitle(s.speaker, ctx.text(s.info.textObj), 0, s.info);
    if (this.choice) this.showChoices();
    this.setHelp();
    for (const [id, el] of this.tags) { el.remove(); this.tags.delete(id); }
  }
  showChoices() {
    const ctx = this.runner.ctx; if (!this.choice || !ctx) return;
    this.hud.choices(this.choice.choices.map((c) => ({ id: c.id, label: ctx.text(c.text) })), (id) => this.choose(id), this.bigChoice ? { big: true } : { ask: true });
  }
  // A great choice (doc 02 B7: the side in ch10, the night in ch17, the chapter's lasting Dharma choice, or an answer
  // worth 8 Dharma or more either way) is staged: letterbox, the camera close on the hero, the world slowed, the
  // answers large, "this will be remembered".
  isBigChoice(e) {
    const ctx = this.runner.ctx; if (!ctx) return false;
    const obj = (ctx.stage?.objectives || []).find((o) => o.type === 'choose' && (o.params?.conversation === e.conversation || o.conversation === e.conversation));
    if (obj && (obj.params?.great_choice || obj.params?.cannot_skip)) return true;
    const conv = ctx.conversation(e.conversation);
    return (conv?.choices || []).some((c) => (c.effects || []).some((a) => (a.do === 'add_dharma' && Math.abs(a.amount || 0) >= 8) || (a.do === 'set_flag' && (a.flag === 'dharma.side' || a.flag === 'ch17.night_choice'))));
  }
  // the side of the hero's face the camera of a great choice takes: the first with no one between it and his face
  bigChoiceAngle() {
    const head = this.face('hero').sub(this.root.position);
    for (const a of [0.45, -0.45, 0.9, -0.9, 0, 1.3, -1.3]) {
      const y = this.state.yaw + a; const cam = head.clone().addScaledVector(V(Math.sin(y), 0, Math.cos(y)), 1.75);
      const seg = cam.clone().sub(head); const len = seg.length(); seg.normalize();
      let clear = true;
      for (const n of this.npcs.values()) {
        if (n.gone) continue;
        const q = n.pos.clone().add(V(0, (n.height || 1.75) * 0.8, 0)).sub(head); const t = Math.max(0, Math.min(len, q.dot(seg)));
        if (q.clone().addScaledVector(seg, -t).length() < 0.65 && t > 0.2) { clear = false; break; }
      }
      if (!clear) continue;
      const top = this.world.heightAt(this.sceneOf(cam), true);
      // (and no wall between: a hero by a stable wall had the camera outside it, the answers over bare plaster)
      if ((top === null || top < cam.y - 0.3) && this.lineOfSight(this.heroHead(), this.sceneOf(cam))) return a;
    }
    return null;          // no clear side: the usual camera stays
  }
  chapterName(n) {
    const list = this.campaign ? this.campaign.data.chapters : this.chapterList;      // (a mission played alone: the names read on the side)
    const ch = list && n ? list[n - 1] : null;
    return ch ? (ch.title[this.hud.lang] || ch.title.en) : null;
  }
  // ------------------------------------------------------------ the campaign's givers: a person stands at each story blip near the player
  updateGivers() {
    const cam = this.campaign; if (!cam || this.runner.busy || this.coldOpen) return;
    const want = new Map();
    const hero = this.hub.world.playerPosition();
    for (const id of cam.shown) {
      const def = cam.defs.get(id); if (!def || !def.giver?.npc || !CHAIN.has(def.kind)) continue;
      const loc = def.trigger?.location ?? def.giver.location; const p = this.location(loc); if (!p || !this.sys.builtTile(p)) continue;
      if (flatM(hero, p) > 220 || want.has(def.giver.npc)) continue;
      want.set(def.giver.npc, { mission: id, location: def.giver.location || loc });
    }
    for (const [npc, w] of this.worldGivers) if (!want.has(npc)) { this.despawnNpc(w.id); this.worldGivers.delete(npc); }
    for (const [npc, w] of want) {
      if (this.worldGivers.has(npc)) { this.worldGivers.get(npc).mission = w.mission; continue; }
      if (this.npcs.has(npc)) continue;
      const id = this.spawnNpc({ npcId: npc, model: 'master', location: w.location, entityId: npc });
      this.worldGivers.set(npc, { id, mission: w.mission });
    }
  }
  // the giver of a mission stands at his place (New game, a chapter replay: the player is put in front of him)
  ensureGiver(def) {
    const npc = def && def.giver?.npc; if (!npc || this.npcs.has(npc) || !this.worldGivers) return;
    const id = this.spawnNpc({ npcId: npc, model: 'master', location: def.giver.location, entityId: npc });
    this.worldGivers.set(npc, { id, mission: def.id });
  }
  // a mission starts: its giver stays when the mission does not bring him itself; the other world givers go
  giversForMission() {
    if (!this.worldGivers) return;
    const own = this.def.giver?.npc; const spawns = JSON.stringify(this.def.stages || []);
    for (const [npc, w] of [...this.worldGivers]) {
      if (npc === own && !spawns.includes(`"npc":"${npc}"`) && !spawns.includes(`"npc": "${npc}"`)) continue;
      if (npc === own && this.def.id === 'ch01_school_of_arms') continue;
      this.despawnNpc(w.id); this.worldGivers.delete(npc);
    }
  }
  // off the built tiles the campaign's missions play on the flat stand-in ground (systems.js): the walker may stand there
  standInGround(p) {
    if (!this.campaign) return null;
    const km = this.world.toWorldKm(p);
    return this.sys.builtTile(km) ? null : STAND_Y;
  }
  // "skip the journey" to the next story mission (doc 02 B11): a cut to a few steps before its blip
  travel(offer) {
    if (!offer) return false;
    const to = this.onGround(this.kmToF0(offer.pos));
    const from = this.heroF0(); const dir = flat(from).sub(flat(to)); if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1); dir.normalize();
    let q = to.clone().addScaledVector(dir, 7.5);
    if (offer.built) q = this.free(q, 6, 0.4);
    this.campaign.travelling = true;
    this.fadeThen(() => {
      this.placeHero(this.onGround(q), yawTo(q, to));
      this.campaign.travelling = false;
      this.hud.toast(`${this.hud.t('travelled')}: ${this.text(offer.mission.title)} · ${offer.km.toFixed(1)}\u00a0km`, 3);
    });
    return true;
  }
  choose(id) { if (this.choice) this.bus.emit('PlayerChoseOption', { conversation: this.choice.conversation, choiceId: id }); }
  setMoon(on) { if (this.c.setMoon) this.c.setMoon(on); }        // tonight's moon, or none (the missions' weather clear_no_moon)
  setHour(h) {
    this.hour = h;
    this.c.setHour(h);          // the light of the hour (main.js, src/render/night.js)
  }

  // ------------------------------------------------------------ NPC behaviour
  placeNpc(n, p) { n.pos.copy(p); n.obj.position.copy(p); n.path = null; }
  sendHome(m) {
    // walk back the way he came with the player (the player's track never goes through walls)
    const back = this.trail.slice(0, (m.trailAt ?? 0) + 1).reverse();
    m.task = 'go_home'; m.path = back.length ? back : [m.home.clone()]; m.path.push(m.home.clone());
  }
  // the track keeps its last `keep` steps (doc 21 O2: it grew for the whole play); those walking it keep their place
  trimTrail(keep) {
    const k = this.trail.length - keep; if (k <= 0) return;
    this.trail.splice(0, k);
    for (const n of this.npcs.values()) if (n.trailAt != null) n.trailAt = Math.max(0, n.trailAt - k);
  }
  updateNpcs(dt) {
    const hero = this.heroF0();
    // the player's track for walk-and-talk
    const last = this.trail[this.trail.length - 1];
    if (last && flat(hero).distanceTo(flat(last)) > 0.7) { this.trail.push(hero.clone()); if (this.trail.length > 360) this.trimTrail(300); }
    // (the butts of the archery range: 24 pictures of a few points each, seen as far as 180 m)
    for (const s of this.straw || []) s.mesh.visible = this.sceneOf(s.pos).distanceTo(this.camera.position) < 180;
    const wanted = this.talkTargets();
    for (const n of this.npcs.values()) {
      n.breath += dt; n.speed = 0;
      if (n.lent) giveBack(this, n, hero);
      const dHero = flat(n.pos).distanceTo(flat(hero));
      // someone the player has to talk to stops walking when the player comes up to him
      const waits = dHero < 5 && (wanted.has(n.npcId) || wanted.has(n.localId));
      if (this.sys.npcTask(n, hero, dt)) { /* generic tasks of the mission files (systems.js) */ }
      else if (n.task === 'walk_with_player') this.followTrail(n, hero, dt);
      else if (n.path && n.path.length) { if (!waits) this.walkPath(n, dt); }
      else if (n.task === 'go_home' && !n.path?.length) n.task = null;
      // nobody stands inside the hero (a cutscene can leave the two on one spot: the armoury master after ch01's first
      // talk): out of a cutscene, one closer than 0.75 m takes a slow step aside
      const seated = !!(this.sys.vehicle || this.c.heroControls?.mount.riding || this.c.heroControls?.mount.driving);
      if (!(this.solid && this.solid.on) && !this.cine && !seated && !n.down && !n.gone && !n.ai && !n.vehicle && dHero < 0.75 && !this.sys.isProp(n)) {      // (solid.js eases them apart, never into a wall)
        const away = flat(n.pos).sub(flat(hero)); if (away.lengthSq() < 1e-4) away.set(Math.sin(n.yaw + Math.PI), 0, Math.cos(n.yaw + Math.PI));
        away.normalize(); const q = this.onGround(n.pos.clone().addScaledVector(away, Math.min(0.75 - dHero, 1.4 * dt))); if (this.sys.ways.clear(n.pos, q, 0.25)) n.pos.copy(q); n.speed = Math.max(n.speed, 0.8); n.walkDir = away;
      }
      // put here while the building was not loaded yet (its floor came later): up out of the floor, when the hero is near enough to see
      if (dHero < 60 && !n.vehicle && !n.down && !n.gone && (n.floorT = (n.floorT || 0) - dt) <= 0) { n.floorT = 2; if ((n.floorN = (n.floorN || 0) + 1) < 5) this.floorNew(n.pos); const y = this.ground(n.pos); if (y !== null && y - n.pos.y > (this.places.lift(n.pos, y) ? 0.03 : 0.3) && y - n.pos.y < 2.1) this.sys.moveThing(n, V(n.pos.x, y, n.pos.z)); }
      // where he looks
      let face = null;
      const foe = n.faces && !(n.speed > 0.05) && this.npcByMission(n.faces);          // (spawn_npc "faces": two who fight from their chariots look at each other, not at who comes near)
      if (n.faceTarget) face = yawTo(n.pos, n.faceTarget);
      else if (foe && !foe.gone) face = yawTo(n.pos, foe.pos);
      else if (n.speed > 0.05 && n.walkDir) face = Math.atan2(n.walkDir.x, n.walkDir.z);
      else if (n.model === 'prince' && n.task === 'train_archery' && !this.cine) {
        face = Math.atan2(this.rangeDir.x, this.rangeDir.z);
        // now and then a prince turns his head to look around (the "unseen" medal)
        n.nextTurn -= dt;
        if (n.nextTurn <= 0) { n.headTurn = n.headTurn ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.6); n.nextTurn = n.headTurn ? 2.2 : 5 + Math.random() * 6; }
        face += n.headTurn;
      } else if (dHero < 7 && !this.c.heroControls?.moves.crouch && !LYING.test(n.model || '')) face = yawTo(n.pos, hero);     // a sneaking hero is not turned to
      else if (n.scan && !(n.speed > 0.05)) {
        n.scan.left -= dt; if (n.scan.left <= 0) { n.scan.k++; n.scan.left = n.scan.every; }
        face = this.scanYaw(n);
      } else if (n.byFire && !(n.speed > 0.05) && byFire(this, n)) face = yawTo(n.pos, n.byFire.pos);
      if (face !== null) n.yaw = lerpAngle(n.yaw, face, Math.min(1, dt * 4));
      n.obj.position.copy(n.pos); n.obj.rotation.y = n.yaw; if (!n.borne && (n.laid || LYING.test(n.model || ''))) afloat(n);
      if (n.rig) { n.phase += dt * (n.speed > 0.05 ? 2 + n.speed * 1.2 : 0); this.c.animate(n.rig, n.phase, n.speed / 1.4, n.breath); }
      if (n.model === 'prince' && n.task === 'train_archery') this.princeShoots(n, dt);
    }
  }
  // whom the goals of now want him to talk to: the one of a talk_to, and the one a scene or a question waits for (whom he has
  // to tap; only when it is its turn).  A goal of the second kind gave no button for a man who lies there, sleeps or fights
  talkGoals() { return (this.runner.tracker.active || []).filter((o) => o.state === 'active' && (o.def.type === 'talk_to' || o.awaits)); }
  talkTargets() { return new Set(this.talkGoals().map((o) => o.def.target)); }
  // is he one of them?  By the same rule by which the goal takes the talk (roster id, name in the mission, group); never in
  // the middle of a fight that is a goal itself; one who lies there beaten only when no other one of them is up
  wantsTalk(n, goals = this.talkGoals()) {
    const c = this.runner.ctx; if (!c || !goals.length || n.dead || n.gone) return false;
    const is = (o, x) => c.matches(o.def.target, x.id, x.npcId, null) && !(o.had && o.had(x.id)), foe = () => !n.down && this.sys.activeDefeat().some((o) => this.sys.defeatEntities(o.def).includes(n));
    return goals.some((o) => is(o, n) && !(n.down && [...this.npcs.values()].some((x) => x !== n && !x.down && !x.dead && !x.gone && !x.retired && is(o, x))) && (o.def.type === 'talk_to' || !foe()));
  }
  // the story goes on with somebody who was beaten down (the chief at the ford comes with his hands joined): he is up again
  getsUp(n) {
    const c = this.runner.ctx, st = c && c.stage; if (!n.down || n.dead || !st) return;
    if (!(st.objectives || []).some((o) => TALK_GOALS.has(o.type) && o.target && c.matches(o.target, n.id, n.npcId, null))) return;
    n.down = n.fled = n.hurt = false; n.hp = n.maxHp || 100; n.downT = 0; n.downFor = n.downsLeft = undefined; if (n.obj) n.obj.rotation.z = 0;
  }
  moveToward(n, target, dt, speed = 1.35) {
    const d = flat(target).sub(flat(n.pos)); const len = d.length();
    if (len < 1e-3) return true;
    if (len > 8 && this.sys.ways.on) { this.sys.ways.walk(n, target, dt, speed, 0); return false; }      // the next point of his path is far: by the way there (ways.js)
    if (len > 8) { n.pos.copy(target); this.onGround(n.pos); return true; }      // the track jumps (teleport): he catches up out of sight
    const step = Math.min(len, speed * dt); d.divideScalar(len);
    // the way on: straight, else along the wall, else a step to either side round a person, a trunk or a corner
    const dir = this.freeDir(n, d, step);
    if (!dir) { n.blocked = (n.blocked || 0) + dt; return false; }
    n.blocked = 0;
    n.pos.addScaledVector(dir, step); this.onGround(n.pos); n.speed = speed; n.walkDir = dir;
    return dir === d && step >= len - 1e-4;
  }
  // ------------------------------------------------------------ collision of the mission's people
  // Houses, walls and the town's solid parts (the tile collider the hero walks against), tree trunks, the target tree,
  // the other people and the hero.  Returns the direction to step in (d itself when the way is clear) or null.
  freeDir(n, d, step) {
    if (this.stepClear(n, d, step)) return d;
    const wall = this.c.wallAhead ? this.c.wallAhead(this.sceneOf(n.pos), d, step + BODY_R) : null;
    if (wall) {                                   // slide along the wall, as the hero does
      wall.y = 0; wall.normalize();
      const along = d.clone().addScaledVector(wall, -d.dot(wall)); along.y = 0;
      if (along.lengthSq() > 0.04 && this.stepClear(n, along.normalize(), step)) return along;
    }
    for (const a of [0.7, -0.7, 1.3, -1.3]) {    // step round the obstacle (left first, then right)
      const t = d.clone().applyAxisAngle(UP, a);
      if (this.stepClear(n, t, step)) return t;
    }
    return null;
  }
  stepClear(n, dir, step) {
    const next = n.pos.clone().addScaledVector(dir, step);
    if (this.c.wallAhead) {                       // from the middle and both shoulders: no squeezing through gaps between posts
      const at = this.sceneOf(n.pos), side = V(-dir.z, 0, dir.x).multiplyScalar(BODY_R * 0.8);
      for (const k of [0, 1, -1]) if (this.c.wallAhead(at.clone().addScaledVector(side, k), dir, step + BODY_R)) return false;
    }
    if (this.c.treeAt && this.c.treeAt(this.sceneOf(next), BODY_R)) return false;
    // not into the river: water over 0.5 m deep stops him, unless he stands in it already (then any way out is free)
    if (this.solid && this.solid.on) { const gy = this.world.heightAt(this.sceneOf(next), false); if (gy !== null && gy < 0.65 - 0.5) { const g0 = this.world.heightAt(this.sceneOf(n.pos), false); if (g0 === null || gy < g0) return false; } }
    if (this.tree && flat(next).distanceTo(flat(this.tree.pos)) < 0.35 + BODY_R) return false;
    // people: never closer than two bodies, and never walk further into someone already that close
    const hero = this.heroF0();
    const others = [hero, ...[...this.npcs.values()].filter((m) => m !== n && !m.gone && m.rideOn !== n && n.rideOn !== m).map((m) => m.pos)];      // (who sits on her back is not in her way)
    for (const o of others) {
      const dn = flat(next).distanceTo(flat(o));
      if (dn < 2 * BODY_R + 0.05 && dn < flat(n.pos).distanceTo(flat(o))) return false;
    }
    return true;
  }
  followTrail(n, hero, dt) {
    const d = flat(n.pos).distanceTo(flat(hero));
    if (d > 15 && this.sys.ways.on) { this.sys.ways.follow(n, hero, dt, 2.4, Math.max(4.5, (this.state.speed || 0) * 1.15)); n.trailAt = this.trail.length - 1; return; }
    if (d > 15) {
      // the player jumped ahead (test teleport, fast travel): he catches up out of sight, a few steps behind
      const back = V(-Math.sin(this.state.yaw), 0, -Math.cos(this.state.yaw));
      this.placeNpc(n, this.onGround(this.free(hero.clone().addScaledVector(back, 2.6), 4, 0.4))); n.trailAt = this.trail.length - 1; return;
    }
    // while the player walks he keeps at the player's side (1.3 m to the left or right, half a step back), not on the
    // track behind him, where the camera is (his head and spear filled the view); where that way is blocked, the track
    const sp = this.state.speed || 0;
    if (sp > 0.4 && d < 6) {
      const fwd = V(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw)), right = V(fwd.z, 0, -fwd.x);
      const side = flat(n.pos).sub(flat(hero)).dot(right) >= 0 ? 1 : -1;
      const slot = this.onGround(hero.clone().addScaledVector(right, 1.3 * side).addScaledVector(fwd, -0.4));
      const gap = flat(slot).distanceTo(flat(n.pos));
      if (gap > 0.05) this.moveToward(n, slot, dt, gap > 0.6 ? sp + Math.min(1.9, 0.5 + gap * 0.5) : sp * 1.05);
      if (!n.blocked) { n.trailAt = Math.max(n.trailAt ?? 0, this.trail.length - 2); return; }
    }
    if (d < 2.4) return;
    while ((n.trailAt ?? 0) < this.trail.length - 1) {
      const next = this.trail[n.trailAt + 1];
      if (flat(next).distanceTo(flat(hero)) < 2.0) break;
      // (who is left behind hurries: at his own walk he never came up with a hero who walks with the bows, and told his story from 9 m behind)
      if (this.moveToward(n, next, dt, Math.max(sp > 1.6 ? 2.2 : 1.45, d > 3 ? sp + Math.min(2.2, (d - 2) * 0.6) : 0))) n.trailAt++; else break;
    }
  }
  walkPath(n, dt) { if (this.moveToward(n, n.path[0], dt)) n.path.shift(); }
  princeShoots(n, dt) {
    // the princes shoot at the butts while nothing lies on the range and the player is not shooting there
    if (this.arch || this.spent || this.cine || !n.loaded || (n.act && n.act.id !== 'shoot_bow')) return;
    if (flat(n.pos).distanceTo(flat(this.heroF0())) > 120) return;
    n.shootT -= dt; if (n.shootT > 0) return;
    n.shootT = 4 + Math.random() * 5;
    const t = this.straw[Math.floor(Math.random() * this.straw.length)];
    const from = this.sceneOf(n.pos).add(V(0, 1.45, 0)).addScaledVector(V(Math.sin(n.yaw), 0, Math.cos(n.yaw)), 0.4);
    const aim = this.sceneOf(t.pos).add(V((Math.random() - 0.5) * 0.6, 1.25 + (Math.random() - 0.5) * 0.5, 0));
    audio.bowRelease(from, 0.9, false);
    this.flight.fire(from.sub(this.root.position), aimDirection(from, aim, 38).multiplyScalar(38), 'npc:' + n.id);
  }

  // ------------------------------------------------------------ stealth: the princes must not see the bird go up
  // Several stealth objectives can run at once (a follow whose target must not see the player and a reach_unseen in the
  // same stage): one session each (StealthStarted / StealthEnded by objective id). A watcher looks while any of its
  // sessions is on (a session with a place: only when the player is within 30 m of it); its meter fills at the
  // fastest of their detect times.
  get stealth() { return this.stealths && this.stealths.size ? this.stealths.values().next().value : null; }
  set stealth(v) {
    if (!this.stealths) this.stealths = new Map();
    if (v == null) { for (const s of this.stealths.values()) for (const w of s.watchers) { w.meter = 0; w.scan = null; } this.stealths.clear(); } else this.stealths.set(v.objectiveId, v);
  }
  // PREVIEW: a spawned NPC faces the player (so that people one talks to greet him), and the preview has no walls
  // inside its buildings. A guard who keeps a place (a watcher of a session with a place, standing within 9 m of it,
  // idle, at his work or on stand_guard, more than 12 m from the player) would so stare at a player he cannot know is there, through
  // walls the engine has. Instead he keeps watch from his post: he looks out from it (away from the centre of the POI
  // the place is set off, a door looks out of its building; a place at the POI's centre: away from where the player
  // is), and every SCAN_S seconds he looks a quarter turn to one side, back, then to the other side (NPC scan). The
  // player must time his way past that view, and keep out of the guard's turn ring (game.updateNpcs: 7 m).
  postGuards(s) {
    if (!s || !s.place) return;
    const at = this.locF0(s.place); if (!at) return;
    const poi = this.poiOf(s.place);
    const centre = poi ? this.onGround(this.kmToF0({ x: poi.pos_km[0], y: poi.pos_km[1] })) : null;
    const hero = this.heroF0();
    for (const w of s.watchers) {
      if (w.round || (w.task && !/^(stand_guard|work)$/.test(w.task)) || (w.path && w.path.length) || w.faceTarget || w.scan) continue;
      if (flat(w.pos).distanceTo(flat(at)) > 9 || flat(w.pos).distanceTo(flat(hero)) <= 12) continue;
      const base = outOfHisWay(centre && flat(at).distanceTo(flat(centre)) >= 3 ? yawTo(centre, at) : yawTo(hero, w.pos), yawTo(w.pos, hero));
      w.yaw = base; w.obj.rotation.y = base;
      w.scan = { base, k: 0, left: SCAN_S, every: SCAN_S };
    }
  }
  // where a scanning guard looks now, and after his next turn (the autopilot plans with both)
  scanYaw(w, k = w.scan.k) { return w.scan.base + [0, Math.PI / 2, 0, -Math.PI / 2][k % 4]; }
  stealthWatchers() {
    const out = new Map();
    for (const s of (this.stealths || new Map()).values()) for (const w of s.watchers) { if (!out.has(w)) out.set(w, []); out.get(w).push(s); }
    return out;
  }
  // would watcher w see the hero standing at p (frame 0)?  60 degrees each side of where he looks, 45 m, line of sight
  watcherSees(w, p = this.heroF0()) {
    if (!w || w.gone || w.dead || w.down || (this.sys.night && this.sys.night.passes())) return null;          // (with the queen's tray in her arms: night_of_the_dice.js)
    if (w.glance && this.state.speed < 0.35 && flat(w.pos).distanceTo(flat(this.heroF0())) > 6) return null;       // he looks back, and sees people who stand about (systems.js lookBack)
    const chest = this.sceneOf(p).add(V(0, 1.2, 0));
    const eye = this.headOf(w); const to = chest.clone().sub(eye); const dist = to.length();
    const fwd = V(Math.sin(w.yaw), 0, Math.cos(w.yaw));
    const ang = Math.acos(THREE.MathUtils.clamp(flat(to).normalize().dot(fwd), -1, 1));
    return dist < (w.sight || 45) && ang < THREE.MathUtils.degToRad(60) && this.lineOfSight(eye, chest) ? dist : null;
  }
  updateStealth(dt) {
    const all = this.stealthWatchers(); if (!all.size) return;
    for (const [w, list] of all) {
      const on = list.filter((s) => !s.place || (this.runner.ctx?.playerDistanceTo(s.place) ?? 1e9) < 30);
      const dist = on.length ? this.watcherSees(w) : null;
      if (dist !== null) {
        const detectS = Math.min(...on.map((s) => s.detectS || 1.5));
        w.meter = Math.min(1, w.meter + (dt / detectS) * (dist < 15 ? 1 : 0.5));
      } else w.meter = Math.max(0, w.meter - dt * 0.35);
      if (w.meter > 0) this.bus.emit('WatcherAlert', { watcherEntityId: w.id, meter: w.meter });
    }
  }
  lineOfSight(a, b) {
    const ray = new THREE.Raycaster(); ray.firstHitOnly = true; const d = b.clone().sub(a); const len = d.length();
    ray.set(a, d.normalize()); ray.far = len - 0.3;
    const T = this.world.land && this.world.land.towns; if (T && len > 0.3 && T.rayDist(a, d, len - 0.3, true) < Infinity) return false;          // a wall or a house of the big land between them
    if (ray.intersectObjects(this.solidsAt(a).concat((this.places && this.places.blockers) || []).filter((o) => o.name !== 'set_veil' && o.name !== 'set_front'), false).length) return false;      // (and the walls of the story's halls: scene_places.js)
    return !this.hillBetween(a, b, len);
  }
  // the hills of the big land between two points: they are in no list of walls, and a guard on the ridge saw through it.  Asked last, every 4 m
  hillBetween(a, b, len) {
    const W = this.world, T = W.land && W.land.heightKm && W.land; if (!T || len < 5) return false; const p = W.toWorldKm(a), q = W.toWorldKm(b); if (W.tileAt(p.x, p.y) && W.tileAt(q.x, q.y)) return false;
    const n = Math.ceil(len / 4); for (let i = 1; i < n; i++) { const k = i / n, x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k; if (!W.tileAt(x, y) && T.heightKm(x, y) > a.y + (b.y - a.y) * k) return true; }
    return false;
  }
  solidsAt(p) {
    const out = [];
    for (const e of this.world.tiles.values()) { out.push(e.ground); if (e.collider) out.push(e.collider); }
    return out;
  }

  // ------------------------------------------------------------ archery minigame (hit_targets with minigame "archery")
  startArchery(e) {
    this.arch = { objectiveId: e.objectiveId, target: this.runner.ctx?.stage?.objectives.find((o) => o.id === e.objectiveId)?.target, minigame: e.minigame, total: e.params.arrows || e.params.max_shots || 5, left: e.params.arrows || e.params.max_shots || 5, hits: 0, need: this.runner.ctx?.stage?.objectives.find((o) => o.id === e.objectiveId)?.count || 1, inFlight: 0, done: false, draw: 0, drawing: false };
    this.flight.wind.copy(this.rangePerp).multiplyScalar((e.params.wind || 0) * 4);
    this.touchButtons(true); this.bowLesson.begin();
  }
  // the view turns to the targets as the shooting begins (they were behind the player: he looked at Arjuna's face); his own
  // hand on the view, or a drawn bow, ends it
  turnToTargets(a, dt) {
    if (a.look === null) return;
    const S = this.state, h = this.sceneOf(this.heroF0());
    if (a.look === undefined) {
      const all = this.arrowTargets(), own = all.filter((t) => (/bird/.test(a.target || '') ? t.kind === 'bird' : t.kind === 'straw')), dark = this.straw.some((x) => x.light), turn = (t) => { const q = Math.atan2(t.centre.x - h.x, t.centre.z - h.z) - S.camYaw; return Math.abs(Math.atan2(Math.sin(q), Math.cos(q))); };
      const T = !own.length ? all : dark ? [own.reduce((p, t) => (turn(t) < turn(p) ? t : p))] : own;          // (beacons, each to be hit once: the next dark one)
      if (!T.length) { a.look = null; return; }
      const c = T.reduce((v, t) => v.add(flat(t.centre).sub(flat(h))), V()).divideScalar(T.length); const yaw = Math.atan2(c.x, c.z);
      const off = Math.abs(Math.atan2(Math.sin(yaw - S.camYaw), Math.cos(yaw - S.camYaw)));
      const up = Math.atan2(T.reduce((v, t) => v + t.centre.y, 0) / T.length - h.y - 2.2, c.length() + 4); a.up = up > 0.12 ? Math.min(0.4, up) : -0.08;          // (a mark high over him)
      const far = dark || /bird/.test(a.target || '') ? 0.05 : 0.35;          // (the one bird, a dark beacon: always to the middle; from Draw at the edge of the screen a thumb has no room to turn right)
      a.look = (off > far || S.camPitch < a.up - 0.1) && a.up > 0 && c.length() > 3 ? { yaw, left: 1.4, last: S.camYaw } : off > far && c.length() > 3 ? { yaw, left: 0.9, last: S.camYaw } : S.camPitch < -0.12 ? { yaw: S.camYaw, left: 0.9, last: S.camYaw } : null; if (!a.look) return;
    }
    const L = a.look; L.left -= dt;
    if ((a.drawing && !/bird/.test(a.target || '')) || L.left <= 0 || Math.abs(S.camYaw - L.last) > 0.004) { a.look = null; return; }
    S.camYaw = lerpAngle(S.camYaw, L.yaw, 1 - Math.exp(-dt * 7)); L.last = S.camYaw; if (S.speed < 0.1) S.yaw = S.camYaw;
    if (S.camPitch < a.up) S.camPitch += (a.up - S.camPitch) * (1 - Math.exp(-dt * 7));       // and up a little: the targets stand in the middle, not under the counter of arrows
  }
  stopArchery() { if (this.arch && this.arch.drawing) audio.bowCancel(); this.arch = null; this.aiming = false; this.hud.archery(null); this.flight.wind.set(0, 0, 0); this.touchButtons(false); if (this.nocked) { this.c.hero.obj.remove(this.nocked); this.nocked = null; } this.arc && (this.arc.visible = false); }
  aimDir() { const y = this.state.camYaw, p = this.state.camPitch; return V(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)); }
  launchPoint() {
    const y = this.state.yaw; const fwd = V(Math.sin(y), 0, Math.cos(y)); const right = V(-fwd.z, 0, fwd.x);
    return this.state.pos.clone().add(V(0, 1.45, 0)).addScaledVector(fwd, 0.35).addScaledVector(right, -0.12);
  }
  aimPoint() {
    const cam = this.camera.position, dir = this.aimDir();
    let best = 200; this.aimedAt = null;
    for (const t of this.arrowTargets()) { const s = t.centre.clone().sub(cam).dot(dir); if (s > 0 && cam.clone().addScaledVector(dir, s).distanceTo(t.centre) < t.radius && s < best) { best = s; this.aimedAt = t; } }
    const ray = new THREE.Raycaster(cam, dir, 0, best); ray.firstHitOnly = true;
    const hit = ray.intersectObjects(this.solidsAt(cam), false)[0]; if (hit && this.aimedAt && hit.distance < best - this.aimedAt.radius) this.aimedAt = null;          // (something stands before it)
    return cam.clone().addScaledVector(dir, hit ? hit.distance : best);
  }
  shotVelocity(draw) {
    const speed = 14 + 28 * draw; const from = this.launchPoint();
    const at = this.aimOverride ? this.aimOverride() : this.aimPoint();
    // the straw targets of a bow lesson or a contest, up to 20 m: the arrow comes to the point he aims at (it fell 0.6 m on 15 m, and who
    // aimed at the middle missed).  Reckoned for a full draw, so a weak one still falls short.  Never a foe, a beast or the bird of the test;
    // but the crocodile that holds Drona, 22 m out: one arrow, "Aim at the crocodile", and the point on it always missed (straight: systems.js)
    const near = !this.aimOverride && this.arch && this.aimedAt && (this.aimedAt.kind === 'straw' || (this.aimedAt.kind === 'bird' && /bird/.test(this.arch.target || ''))) && from.distanceTo(at) <= (this.aimedAt.straight ?? (/^shot_at_/.test(this.aimedAt.id) ? 0 : 20));
    const dir = this.aimOverride || near ? aimDirection(from, at, near ? 42 : speed) : at.sub(from).normalize();
    return { from, vel: dir.multiplyScalar(speed) };
  }
  shoot() {
    const a = this.arch; if (!a || a.left <= 0 || a.done) return;
    const draw = a.draw; a.draw = 0; a.drawing = false; this.bowLesson.shot(draw);
    if (draw < 0.25) { audio.bowCancel(); return; }
    a.left--; a.inFlight++; const no = a.shots = (a.shots || 0) + 1;
    const { from, vel } = this.shotVelocity(draw);
    audio.bowRelease(from, draw, true);
    this.flight.fire(from.sub(this.root.position), vel, 'player', { onLand: (arrow, target) => this.arrowLanded(arrow, target, no) });
    this.lastShot = { draw, at: performance.now() };
  }
  arrowLanded(arrow, target, no = Infinity) {
    const a = this.arch;
    if (arrow.owner === 'player') this.hub.log(`arrow: ${target ? target.kind + ' ' + target.id : 'missed'}`);
    if (a) a.inFlight--;
    // the mark of the round: the straw targets, or the wooden bird when the goal names it (a hit on it read "Wrong target", and straw won the round)
    const mark = a && /bird/.test(a.target || '') ? 'bird' : 'straw';
    if (target && target.kind === mark) {
      this.hud.toast(this.hud.t('hit'), 1.5);
      if (a) { a.hits++; if (no < Infinity) a.hitNo = Math.max(a.hitNo || 0, no); }
      this.bus.emit('TargetHit', { target: (a && a.target) || 'straw_targets', entityId: target.id });
    } else if (target && (target.kind === 'bird' || target.kind === 'straw')) this.hud.toast(this.hud.t('wrong_target'), 2);
    else if (!target && !(a && no < a.hitNo)) this.hud.toast(this.hud.t('miss'), 1.2);          // (an arrow that flew past lands up to two seconds later: no "Miss" over the hit of the one after it)
    this.endRoundIfDone();
  }
  endRoundIfDone() {
    const a = this.arch; if (!a || a.done || a.left > 0 || a.inFlight > 0) return;
    a.done = true;
    // the round is over: report it first (so a won round counts as done), then the last reed arrow is gone
    this.bus.emit('MinigameResult', { minigame: a.minigame === undefined ? 'archery' : a.minigame, objectiveId: a.objectiveId, success: a.hits >= a.need, score: a.hits });
    this.hub.inventory.take('item_reed_arrows_5', 1);
    setTimeout(() => { if (this.arch === a) this.stopArchery(); }, 600);
  }
  arrowTargets() {
    const out = [];
    for (const s of this.straw) out.push({ id: s.id, kind: 'straw', centre: this.sceneOf(s.pos).add(V(0, 1.25, 0)), radius: 0.62, attach: s.mesh, straight: s.straight });
    if (this.bird && this.bird.bird) {
      const b = this.bird.bird; this.root.updateMatrixWorld(true);
      const head = b.userData.head;
      const k = b.scale.x; if (!this.headOff) out.push({ id: 'bird_head', kind: 'bird', centre: head.getWorldPosition(V()), radius: 0.12 * k, onHit: (arrow) => { this.knockHead(false, arrow.vel); return arrow.owner === 'player' ? true : 'pass'; } });
      out.push({ id: 'bird', kind: 'bird', centre: b.localToWorld(V(0, 0.16, 0)), radius: 0.18 * k, attach: b });
    }
    for (const n of this.npcs.values()) {
      if (n.gone || !n.loaded) continue;
      const base = this.sceneOf(n.pos);
      for (const h of [0.95, 1.45]) out.push({ id: n.id, kind: 'npc', owner: 'npc:' + n.id, centre: base.clone().add(V(0, h, 0)), radius: 0.28, attach: n.obj,
        onHit: (arrow) => { if (arrow.owner === 'player' && !accidental(this, n.id, this.sys.isFoe(n), { x: arrow.vel ? arrow.vel.x : 0, z: arrow.vel ? arrow.vel.z : 0 })) { n.hurt = true; this.bus.emit('NpcHurt', { entityId: n.id, byPlayer: true }); } return true; } });     // (an arrow that strays in a story fight: accident.js)
    }
    return out;
  }
  knockHead(instant, vel) {
    this.headOff = true;
    const b = this.bird && this.bird.bird; if (!b) return;
    const head = b.userData.head; this.root.updateMatrixWorld(true);
    const wp = head.getWorldPosition(V()); this.root.worldToLocal(wp);
    this.root.attach(head);
    const g = this.ground(wp) ?? wp.y - 4.5;
    if (instant) { head.position.set(wp.x + 0.6, g + 0.08, wp.z); return; }
    this.falling = { obj: head, v: (vel ? vel.clone().setLength(2.5) : V()).setY(1.2), ground: g + 0.08, spin: V(4, 2, 1) };
  }
  updateFalling(dt) {
    const f = this.falling; if (!f) return;
    f.v.y -= 9.81 * dt; f.obj.position.addScaledVector(f.v, dt); f.obj.rotation.x += f.spin.x * dt; f.obj.rotation.z += f.spin.z * dt;
    if (f.obj.position.y <= f.ground) { f.obj.position.y = f.ground; this.falling = null; }
  }

  // ------------------------------------------------------------ cutscenes: camera shots, staging Drona's test
  startCine(conv) {
    if (this.seen) this.seen.stop();
    this.sys.aboard.leave();          // who rides with him steps down: the camera needs people who stand apart
    this.cine = { conv, shot: null };
    this.hud.letterboxOn(true);
    if (conv === 'c_the_test') { this.flash(); this.stageTest(); }
    this.settled.aside(true);
    // a scene that says where the player stands (hero_at): there, facing the first who speaks, behind a short dark
    const def = (this.def.dialogue || []).find((d) => d.id === conv), at0 = def && def.hero_at && this.locF0(def.hero_at), at = at0 && besideCars(this, at0);
    if (at) { const mt = this.c.heroControls && this.c.heroControls.mount; if (mt && mt.driving) mt.leaveChariot(); else if (mt && mt.riding) mt.dismount(true); this.flash(); const n = def.lines.map((l) => this.npcByMission(l.speaker)).find(Boolean); this.placeHero(at, n ? yawTo(at, n.pos) : undefined);
      // (his car or horse waits behind him, not between those who speak; car_away: turned round already, where he drives off after it)
      const x = mt && [mt.chariot, mt.horse].find((q) => q && q.pos && q.pos.distanceTo(this.sceneOf(at)) < 14); if (x && n) { const b = at.clone().sub(n.pos).setY(0).normalize(); x.pos.copy(this.sceneOf(this.onGround(at.clone().addScaledVector(b, 9).add(V(b.z * 5, 0, -b.x * 5))))); const f = def.car_away ? 1 : -1; x.yaw = Math.atan2(f * b.x, f * b.z); mt.beforeDoor(x); } }
  }
  endCine(silent) {
    if (this.cine && this.cine.lent) { this.seen.stop(); return; }
    if (!this.cine) return;
    const conv = this.cine.conv; this.cine = null; this.hud.letterboxOn(false);
    const hero = this.c.heroControls; if (hero && hero.gesture) hero.gesture.t = Math.max(hero.gesture.t, hero.gesture.dur * 0.96);       // what he did with his arms in the scene ends with it
    for (const n of this.npcs.values()) n.faceTarget = null;
    if (conv === 'c_the_test' && !silent) {
      if (!this.headOff) this.knockHead(true);
      this.flash(); this.unstageTest();
    }
    if (silent && this.staged) this.unstageTest();
    this.state.camYaw = this.state.yaw;
  }
  // Drona and the princes go to the tree for the test; the boy watches from behind them.
  stageTest() {
    const T = this.tree; if (!T) return;
    const bird = T.perchWorld.clone();
    let spot = null;
    for (const r of [18, 22, 15, 26, 12]) {
      for (let i = 0; i < 16 && !spot; i++) {
        const a = T.facing + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
        let p = T.pos.clone().add(V(Math.sin(a) * r, 0, Math.cos(a) * r));
        const g = this.ground(p); if (g === null) continue; p.y = g;
        const top = this.world.heightAt(this.sceneOf(p), true); if (top === null || top - g > 0.25) continue;
        if (this.lineOfSight(this.sceneOf(p).add(V(0, 1.5, 0)), this.sceneOf(bird))) spot = p;
      }
      if (spot) break;
    }
    spot = spot || T.pos.clone().addScaledVector(V(Math.sin(T.facing), 0, Math.cos(T.facing)), 14);
    const toTree = flat(T.pos).sub(flat(spot)).normalize(); const side = V(-toTree.z, 0, toTree.x);
    const who = (id) => this.npcByMission(id);
    const place = (n, p) => { if (!n) return; n.saved = n.saved || n.pos.clone(); this.placeNpc(n, this.onGround(this.free(p, 2, 0.35))); n.yaw = Math.atan2(toTree.x, toTree.z); };
    ['arjuna', 'yudhishthira', 'bhima', 'duryodhana'].forEach((id, i) => place(who(id), spot.clone().addScaledVector(side, (i - 1.5) * 1.5)));
    place(who('drona'), spot.clone().addScaledVector(side, -3.6).addScaledVector(toTree, -1.2));
    // close shots of the bird and of the grass under it: a place with a clear view, not inside a house
    const birdS = bird.clone(), under = T.pos.clone().addScaledVector(flat(bird).sub(flat(T.pos)), 1).setY(T.pos.y + 0.3);
    const birdCam = this.findCam(birdS, toTree.clone().negate(), [3.4, 4.5, 6], [-1.3, -0.6, 0.4], birdS.clone().add(V(0, -0.9, 0)));
    this.staged = { spot, toTree, side, bird, birdCam, under };
    this.placeHero(this.onGround(this.free(spot.clone().addScaledVector(toTree, -5).addScaledVector(side, 2.5), 3, 0.4)), Math.atan2(toTree.x, toTree.z));
  }
  // a camera place (frame0) about `dists` from `at`, preferring the side `pref`, that sees `look` and is not under a roof
  findCam(at, pref, dists, heights, look) {
    const lookS = this.sceneOf(look);
    for (const d of dists) for (const h of heights) for (let i = 0; i < 16; i++) {
      const a = Math.atan2(pref.x, pref.z) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
      const p = at.clone().add(V(Math.sin(a) * d, h, Math.cos(a) * d));
      const g = this.ground(p); if (g === null || p.y < g + 1.2) continue;
      const top = this.world.heightAt(this.sceneOf(p), true); if (top !== null && top > p.y - 0.4) continue;
      if (this.lineOfSight(this.sceneOf(p), lookS)) return { pos: p, look };
    }
    return null;
  }
  unstageTest() {
    for (const n of this.npcs.values()) if (n.saved) { this.placeNpc(n, n.saved); n.saved = null; }
    this.staged = null;
  }
  placeHero(p, yaw) {
    const s = this.sceneOf(p), far = this.state.pos.distanceTo(s) > 20; this.state.pos.copy(s); this.state.vy = 0; this.state.speed = 0;
    if (yaw !== undefined) { this.state.yaw = yaw; this.state.camYaw = yaw; }
    placed(this.c.heroControls, s, yaw);          // his horse or chariot, his seat, a vault under way (player/placed.js)
    this.trail.push(p.clone()); if (far && this.sys && this.sys.setDown) this.sys.setDown(p);
  }
  flash() { if (!this.fadeEl) return; const me = {}; darken(this, me, true); setTimeout(() => darken(this, me, false), 350); }
  fadeThen(fn) {
    if (!this.fadeEl) { fn(); return; }
    const me = {}; darken(this, me, true); setTimeout(() => { try { fn(); } finally { darken(this, me, false); } }, 260);
  }
  // a talk whose speaker stands where the player cannot see him, and that says so ("show_speaker"): seen_speaker.js
  speakerSeen(e) {
    const c = this.def && (this.def.dialogue || []).find((d) => d.id === e.conversation); if (c && c.show_speaker && !this.seen) this.seen = new SeenSpeaker(this);
    if (this.seen) this.seen.begin(e);
  }
  onLine(e) {
    if (!this.cine || this.cine.lent || this.cine.conv !== e.conversation) {
      // scripted talk: the speaker looks at the player
      const n = e.speaker && e.speaker !== 'hero' && e.speaker !== 'narrator' ? this.npcByMission(e.speaker) : null;
      if (n) n.lookUntil = performance.now() + 4000;
      this.speakerSeen(e); return;
    }
    this.cine.line = e;
    const conv = this.def.dialogue.find((d) => d.id === e.conversation);
    const lines = conv.lines; if (!e.index && this.earlyGround) this.earlyGround.update(0, true); if (!conv.from_afar) gather(this, lines);
    // the hero speaks as 'hero' or under his own name (p_sainik): one of the three who is not here as another person is the player
    const ent = (sp) => (sp === 'hero' || sp === this.hub.world.heroId ? 'hero' : sp === 'narrator' ? null : this.npcByMission(sp) || (/^p_/.test(sp) ? 'hero' : null));
    const speaker = ent(e.speaker) || findPerson(this, e.speaker, this.heroF0());        // (the mission's lookup found nobody: the person standing there)
    // who listens: the next other speaker of the conversation, else the one before, else the player
    let listener = lines[e.index] && lines[e.index].to ? ent(lines[e.index].to) : null;       // (the line may say it itself: "to")
    for (let i = e.index + 1; i < lines.length && !listener; i++) if (lines[i].speaker !== e.speaker && lines[i].speaker !== 'narrator') listener = ent(lines[i].speaker);
    for (let i = e.index - 1; i >= 0 && !listener; i--) if (lines[i].speaker !== e.speaker && lines[i].speaker !== 'narrator') listener = ent(lines[i].speaker);
    if (!listener && speaker !== 'hero') listener = 'hero';
    if (!listener) listener = findPerson(this, (lines.find((l) => l.speaker !== e.speaker && l.speaker !== 'narrator') || {}).speaker, this.heroF0());
    if (e.key === 'd.ch01.test.9') this.arjunaShoots();
    const pair = speaker === 'hero' ? listener : listener === 'hero' ? speaker : null;
    if (pair) stepApart(this, pair); else stepApartTwo(this, speaker, listener);
    carBack(this, speaker === 'hero' ? listener : speaker);
    if (speaker && speaker !== 'hero') speaker.faceTarget = listener === 'hero' ? this.heroF0() : listener ? listener.pos.clone() : null;
    if (listener && listener !== 'hero' && speaker) listener.faceTarget = speaker === 'hero' ? this.heroF0() : speaker.pos.clone();
    const other = speaker === 'hero' ? listener : listener === 'hero' ? speaker : null;
    // (on his chariot he looks where his team looks: turned to the speaker, the car went round with him, its horses into the stables)
    const M = this.c.heroControls && this.c.heroControls.mount; if (other && other !== 'hero' && !(M && M.driving)) this.state.yaw = yawTo(this.heroF0(), other.pos);
    // the picture cuts to him: he looks at the listener already, and is not seen to turn
    for (const x of [speaker, listener]) if (x && x !== 'hero' && x.faceTarget && x.pos && !(x.speed > 0.05)) x.yaw = yawTo(x.pos, x.faceTarget);
    const about = aboutOf(this, lines[e.index]); this.cine.who = { speaker, listener, e, about, tale: !speaker && tellerOf(e.speaker), told: speaker ? null : about || toldOf(this, lines, e.index, ent) }; lineActs(this, lines[e.index]);
  }
  // for the play tests: what is wrong with the picture of the one who speaks now (null: his face is well seen)
  sceneFault(planned, nice = false) { const w = this.cine && this.cine.who; return w && w.speaker && !showsThing(this, w) ? shotFault(this, planned ? shotCamera(this) : this.camera, w.speaker, w.listener, nice) : null; }
  // how much of the picture's height the head of the one who speaks takes (preview/face_check.mjs)
  sceneHead() { const w = this.cine && this.cine.who; return w && w.speaker && !showsThing(this, w) ? headPart(this, shotCamera(this), w.speaker) : null; }
  // where the face of one in a scene really is: by the head bone, so one who sits, kneels, lies or stands on a chariot is
  // looked at, not the air above him; it glides after him, so the camera does not nod with every gesture
  face(x) {
    const at = x === 'hero' ? this.heroHead() : this.headOf(x), rig = x === 'hero' ? this.c.hero.rig : x.animalObj ? null : x.rig, b = rig && rig.bones && rig.bones['DEF-spine.006'], o = x === 'hero' ? this : x;
    if (!b) return at;
    // (out of the picture his bones keep the place where he was drawn last, crowd.js: from there to where his body is now)
    const p = b.getWorldPosition(V()), R = rig.root; if (R && R.parent && !R.matrixWorldAutoUpdate) { R.parent.updateWorldMatrix(true, false); R.updateMatrix(); p.applyMatrix4(R.matrixWorld.clone().invert()).applyMatrix4(R.matrix).applyMatrix4(R.parent.matrixWorld); }
    p.y += 0.09;
    if (p.distanceTo(at) > 2.2) return at;
    if (flat(p).distanceTo(flat(at)) < 0.35) { p.x = at.x; p.z = at.z; }
    // (it goes with the body and glides beside it: one who is set down elsewhere has his head there at once.  It came after him, and
    // the picture was chosen for a head that was still inside another's.  A step of the ground is no such jump)
    const was = o.faceAt, now = performance.now(); if (was) { const d = at.clone().sub(was.at); if (Math.abs(d.y) < 0.3 && Math.hypot(d.x, d.z) < 0.4) d.y = 0; was.p.add(d); }
    const k = was && now - was.t < 500 && was.p.distanceTo(p) < 2.5 ? Math.min(1, (now - was.t) / 350) : 1;
    const q = k < 1 ? was.p.clone().lerp(p, k) : p; o.faceAt = { p: q, t: now, at: at.clone() }; return q.clone();
  }
  // the camera of a cutscene line (scene_shot.js); wide and bird shots in Drona's test
  shot() {
    const w = this.cine && this.cine.who; if (!w) return null;
    const seen = viewShot(this, w) || handShot(this, w); if (seen) return seen;       // the line shows a thing (big_scenes.js) or a hand
    if (voiced(this, w)) { const far = toldShot(this, w); if (far) return far; }       // a voice that is not there in body: wide and calm, not whoever stands near (told_shot.js)
    const { speaker, e } = w;
    if (e.conversation === 'c_the_test' && this.staged && (e.key === 'd.ch01.test.9' || e.key === 'd.ch01.test.10' || e.speaker === 'narrator')) {
      const st = this.staged; const bird = this.sceneOf(st.bird);
      if (e.speaker === 'narrator' && e.key !== 'd.ch01.test.10') return { pos: this.sceneOf(st.spot).addScaledVector(st.toTree, -7).add(V(0, 2.6, 0)).addScaledVector(st.side, -1.5), look: bird.clone().add(V(0, -2.2, 0)) };
      if (e.key === 'd.ch01.test.10') {
        // the wide shot again, lower, on the grass under the bird where the head lies, the teacher and his pupil in front
        const under = this.sceneOf(st.under);
        return { pos: this.sceneOf(st.spot).addScaledVector(st.toTree, -4).add(V(0, 2.0, 0)).addScaledVector(st.side, -2.5), look: under.add(V(0, 1.2, 0)) };
      }
      if (st.birdCam) return { pos: this.sceneOf(st.birdCam.pos), look: this.sceneOf(st.birdCam.look) };
      // no clear place near the tree: the wide shot from behind the princes
      return { pos: this.sceneOf(st.spot).addScaledVector(st.toTree, -7).add(V(0, 2.6, 0)).addScaledVector(st.side, 2), look: bird.clone().add(V(0, -1.2, 0)) };
    }
    const at = pictured(this, w); if (at.speaker || at.told) return sceneShot(this, at); if (!this.cine.back) { this.cine.back = true; freeBack(this); } return null;       // the face of the one who speaks, seen (scene_shot.js)
  }
  arjunaShoots() {
    const n = this.npcByMission('arjuna'); if (!n || !this.bird || this.headOff) return;
    this.root.updateMatrixWorld(true);
    const head = this.bird.bird.userData.head.getWorldPosition(V());
    const from = this.headOf(n).add(V(0, -0.2, 0)).addScaledVector(flat(head.clone().sub(this.headOf(n))).normalize(), 0.5);
    audio.bowRelease(from, 1, false);
    this.flight.fire(from.clone().sub(this.root.position), aimDirection(from, head, 45).multiplyScalar(45), 'npc:' + n.id);
  }

  // ------------------------------------------------------------ hooks called by main.js
  inputLocked() { return !!(this.cine || this.stageFade.on || this.failInfo || this.passShown || this.choice || (this.coldOpen && !this.coldFight) || this.endingRunning || (this.sys && this.sys.view && this.sys.view.on) || (this.cues && this.cues.showing) || (this.finds() || {}).busyNow); }
  speedCap(S) {
    if ((this.items.get('item_bow_bundle') || 0) > 0) return S.walk;      // "You cannot run while you carry a heavy load"
    if (this.aiming) return S.walk * 0.5;
    return this.sys ? Math.min(this.sys.loads.cap(S), this.sys.tow.cap(S)) : Infinity;       // his arms are full (loads.js)
  }
  // from (the hero's own step, main.js bumpInto): only a step nearer to the one he touches is refused, and a man on the ground is not in the way
  // the posts and walls of the story's sets off the built tiles; who is in one already may walk out
  bumpSet(p, from) { if (!this.places) return null; const o = this.root.position, at = (v) => { const q = { x: v.x - o.x, z: v.z - o.z }; return this.places.bump(q, 0.2) || trunkHit(this, q); }; return from && at(from) ? null : at(p); }
  bump(p, from) {
    const q = p.clone().sub(this.root.position); const f = from ? from.clone().sub(this.root.position) : null;
    for (const n of this.npcs.values()) {
      if (n.gone || (f && (n.down || n.dead))) continue; const d2 = (n.pos.x - q.x) ** 2 + (n.pos.z - q.z) ** 2;
      if (d2 < 0.55 ** 2 && !(f && d2 >= (n.pos.x - f.x) ** 2 + (n.pos.z - f.z) ** 2)) return this.hud.name(n.npcId);
    }
    if (this.tree && (this.tree.pos.x - q.x) ** 2 + (this.tree.pos.z - q.z) ** 2 < 0.6 ** 2 && !(f && (this.tree.pos.x - q.x) ** 2 + (this.tree.pos.z - q.z) ** 2 >= (this.tree.pos.x - f.x) ** 2 + (this.tree.pos.z - f.z) ** 2)) return 'tree';
    return this.bumpSet(p, from) || (this.sys.chase && this.sys.chase.bump(q, f));
  }
  update(dt) {
    // the floating origin moved: keep the mission's things where they are in the world
    const o = this.world.origin;
    this.root.position.set((this.origin0.x - o.x) * 1000, 0, -(this.origin0.y - o.y) * 1000);
    // the autopilot (test only) runs several logic steps a frame; else one step of the frame's time
    if (this.bigChoice) this.bigChoice.t += dt;
    if (this.autopilot && this.autopilot.on) this.autopilot.frame(dt); else this.step(dt * this.timeScale * (this.bigChoice ? 0.25 : 1));
    if (RQ.phone) (this.specks || (this.specks = new Specks())).tick(this.props.values(), this.camera.position, dt);
    this.updatePrompt();
    this.updateMarkers(performance.now() / 1000);
    this.updateTags();
    this.updatePlaceLabel();
    this.updateStoryHud();
    const objBlip = this.sys && this.sys.waitsForCut(this.hud.objId) ? null : this.hud.metresOf();
    const at = objBlip && (this.blipPos(objBlip) || objBlip.pos), meKm = at && this.hub.world.playerPosition();
    this.hud.objectiveDistance(at ? this.roadTo(meKm, at) ?? flatM(meKm, at) : null);
    if (this.acts && this.acts.tick()) return;          // (the next act of a big mission comes instead of the pass screen)
    // after a pass: the screen comes when the last words are spoken
    if (this.passResult && !this.passShown && !this.runner.dialogue.current && !this.runner.dialogue.queue.length) {
      // the last mission of the story: its ending plays instead of the pass screen (ui story.js)
      const end = this.campaign && this.campaign.takeEnding();
      if (end && this.onEnding) { this.passShown = true; this.endingRunning = true; this.onEnding(end); return; }
      this.passShown = true; const r = this.passResult;
      setTimeout(() => { if (!this.passShown || this.passResult !== r) return; audio.ui('passed'); this.hud.passedScreen(r, this.def, (t) => this.text(t), () => { this.hud.failScreen(null); this.passShown = false; this.passResult = null; }); }, 300);
    }
  }
  // on a road to be driven the metres are the road's (null: the crow's are right)
  roadTo(me, at, d = ((this.runner.tracker && this.runner.tracker.active) || []).map((o) => o.def).find((x) => x.id === this.hud.objId)) { return d && ON_THE_ROAD.test(d.type) && flatM(me, at) > 30 ? gpsMetres(me, at) : null; }
  // one step of the mission logic and the world's people (no drawing)
  step(gdt) {
    if (this.sys && this.sys.view && this.sys.view.on) { this.hud.tickCard(gdt); this.sys.view.update(gdt); return; }      // a place looked at from above: the story stands still (lookout.js)
    this.hud.tickCard(gdt); this.cues.tick(gdt);
    this.triggers.tick(gdt);
    this.runner.tick(gdt);
    if (this.world.land && this.world.land.gameTime) this.world.land.gameTime(gdt); this.settled.update(gdt); this.earlyGround.update(gdt); this.walledIn.update(); this.campTurn.update();
    this.updateNpcs(gdt); this.swap.update(gdt); { const hc = this.c.heroControls, m = hc && hc.mount; if (m && (m.horse || m.chariot)) keepOut(hc, m); }
    this.places.tick(gdt); this.acting.update(gdt); this.leavers.update(gdt); this.offers.tick(gdt);
    this.updateStealth(gdt);
    this.flight.update(gdt);
    this.updateFalling(gdt);
    this.updatePickups();
    this.updateArchery(gdt);
    this.sys.update(gdt, (this.simT += gdt));
    this.tallies.update(gdt);
    this.army.tick(gdt);
    if (this.jobs) this.jobs.tick(gdt);
    this.heat.update(gdt);
    if (this.echoes) this.echoes.tick(gdt);
    if (this.memory) this.memory.tick(gdt);
    if (this.encounters) this.encounters.tick(gdt);
    if (this.tales) { this.tales.tick(gdt); this.jobpost.tick(gdt); }
    if (this.opening) this.opening.tick(gdt);
    this.oneText.tick(gdt);
    if (this.endcards) this.endcards.tick(gdt);
    if (this.campaign) { this.campaign.tick(gdt); this.giverT = (this.giverT || 0) + gdt; if (this.giverT > 1) { this.giverT = 0; this.updateGivers(); } }
    if (this.progressGuard) this.progressGuard.tick(gdt);
    clearLine(this, gdt);                 // the scene's people step out of the line of fire (accident.js)
    if (this.solid && this.autopilot && this.autopilot.on) this.solid.step(gdt);      // the autopilot's steps between frames: bodies kept apart there too (solid.js)
    if (this.afterStep) this.afterStep(gdt);          // the tests' overlap detector (solid_probe.js)
  }
  updatePickups() {
    const p = this.spent; if (!p || !this.runner.ctx) return;
    const hero = this.heroF0();
    for (const k of p.pickups) {
      if (k.taken) { continue; }
      k.glint.scale.setScalar(0.8 + 0.4 * Math.sin(performance.now() / 180 + k.i));
      if (flat(k.pos).distanceTo(flat(hero)) < 1.3) {
        k.taken = true; p.obj.remove(k.mesh, k.glint); audio.ui('pickup');
        this.bus.emit('ItemPicked', { entityId: p.id, count: 1 });
        this.hud.toast(`${p.pickups.filter((x) => x.taken).length} / ${p.pickups.length}`, 1.2);
      }
    }
  }
  updateArchery(dt) {
    const a = this.arch;
    if (!a) return;
    if (a.drawing && a.left > 0) a.draw = Math.min(1, a.draw + dt / 0.7);
    this.turnToTargets(a, dt);
    if (this.aiming) this.state.yaw = this.state.camYaw;
    // an arrow on the string while drawing; a dotted arc at full draw (Kripa's lesson)
    if (a.drawing && !this.nocked) { this.nocked = arrowMesh(); this.nocked.position.set(-0.1, 1.45, 0.3); this.c.hero.obj.add(this.nocked); audio.bowDraw(this.launchPoint()); }
    if (!a.drawing && this.nocked) { this.c.hero.obj.remove(this.nocked); this.nocked = null; }
    if (this.nocked) this.nocked.position.z = 0.45 - 0.35 * a.draw;
    if (!this.arc) {
      this.arc = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3)), new THREE.PointsMaterial({ color: 0xfff0c0, size: 0.07, transparent: true, opacity: 0.8 }));
      this.arc.frustumCulled = false; this.scene.add(this.arc);
    }
    this.arc.visible = a.drawing && a.draw > 0.55;
    if (this.arc.visible) {
      const { from, vel } = this.shotVelocity(a.draw); const arr = this.arc.geometry.attributes.position.array;
      for (let i = 0; i < 40; i++) { const t = i * 0.025; arr[i * 3] = from.x + vel.x * t; arr[i * 3 + 1] = from.y + vel.y * t - 4.905 * t * t; arr[i * 3 + 2] = from.z + vel.z * t; }
      this.arc.geometry.attributes.position.needsUpdate = true;
    }
    this.hud.archery({ total: a.total, left: a.left, hits: a.hits, need: a.need, aiming: this.aiming, draw: a.draw });
    this.bowLesson.update();
  }
  // the person to greet: close by, in front of the hero, and someone the objective asks for first
  // how far off he talks to somebody: from the saddle or the car four metres (two horses beside each other are that long)
  seated() { const m = this.c.heroControls && this.c.heroControls.mount; return !!(m && (m.riding || m.driving)); }
  talkReach() { return this.seated() ? 4 : 3; }
  // near him, but not to be reached from the saddle; or in a room, whose door no horse goes through
  onFootTo(n, h = this.heroF0()) { const d = flat(n.pos).distanceTo(flat(h)); return d < 8 || (d < 26 && !!(this.places && this.places.indoors && this.places.indoors(n.pos))); }
  // he stands still in the saddle near the person of his goal, and that one is out of reach from up there (on a step, behind a rail)
  getOffHint(wanted) {
    const h = this.heroF0(), n = this.seated() && this.state.speed < 0.5 && [...this.npcs.values()].find((x) => !x.gone && x.loaded && !x.down && (wanted.has(x.npcId) || wanted.has(x.localId)) && this.onFootTo(x, h)), t = performance.now();
    if (!n) { this.upT = null; return; } if (!this.upT || this.upT.n !== n) { this.upT = { n, t }; return; }
    if (t - this.upT.t > 4000 && this.upSaid !== n) { this.upSaid = n; this.hud.toast(this.c.heroControls.w('get_off_talk'), 3); }
  }
  // does one who fights him stand within m metres?
  fightNear(m = 14) { const hero = flat(this.heroF0()); for (const n of this.npcs.values()) if (n.task === 'fight_player' && this.sys.isFoe(n) && flat(n.pos).distanceTo(hero) < m) return true; return false; }
  nearestTalkable(max = this.talkReach()) {
    const hero = this.heroF0(); const fwd = V(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw));
    const wanted = this.talkGoals();
    let best = null, bs = 1e9;
    // (while one who fights him is near, the button offers no talk with those who stand by: beside Strike it was tapped by mistake, in the middle of the blows)
    const fight = this.fightNear();
    for (const n of this.npcs.values()) {
      if (n.gone || !n.loaded || n.retired || n.borne) continue; const to = flat(n.pos).sub(flat(hero)); const d = to.length(); if (d > max) continue;
      // nobody talks to a man on the ground, or to one who fights him or runs from him (unless the objective is to talk to him)
      const want = this.wantsTalk(n, wanted);
      if (fight && !want) continue;
      if (n.dead || (!want && n.down) || (!want && (LYING.test(n.model || '') || n.task === 'sleep' || n.task === 'fight_player' || n.task === 'flee' || this.sys.isFoe(n)))) continue;
      const score = d + (1 - fwd.dot(to.normalize())) * 0.8 - (want ? max + 2 : 0);          // (whom the goal names comes first wherever he stands in reach: with 1.5 m one had to turn round to a man who follows behind)
      if (score < bs) { bs = score; best = n; }
    }
    return best;
  }
  droppedNear() {
    const hero = this.heroF0();
    for (const p of this.props.values()) if (p.item && flat(p.pos).distanceTo(flat(hero)) < 1.8) return p;
    return null;
  }
  updatePrompt() {
    const hud = this.hud; const t = this.triggers;
    if (hud.lastPrompt && this.c.heroControls && !hud.lastPrompt.startsWith(hud.t('travel'))) this.c.heroControls.otherAt = performance.now();
    if (this.inputLocked() || indoor.on) { hud.prompt(null); return; }
    if (t.offered) { const od = t.missions[t.offered] || this.runner.missions[t.offered] || this.def; hud.prompt('E', `${hud.t('start')}: ${this.text(od.title)}`); return; }
    const jp = this.jobs && this.jobs.promptText(); if (typeof jp === 'string') { hud.prompt('E', jp || null); return; }
    const ep = this.encounters && this.encounters.promptText(); if (typeof ep === 'string') { hud.prompt('E', ep || null); return; }
    const tp = this.tales && (this.tales.promptText() ?? this.jobpost.promptText()); if (typeof tp === 'string') { hud.prompt('E', tp || null); return; }
    const drop = this.droppedNear(); if (drop) { hud.prompt('E', `${hud.t('pick')}: ${hud.item(drop.item)}`); return; }
    const n = this.nearestTalkable(); if (n) { hud.prompt('E', hud.named(verbOf(this.runner.tracker.active, n, hud.lang) || hud.t('talk'), hud.name(n.npcId))); return; }
    const rs = this.roadScene(), fs = this.finds(), rp = (rs && rs.promptText()) || (fs && fs.promptText()); if (rp) { hud.prompt('E', rp); return; }
    this.getOffHint(this.talkTargets());
    const tv = this.travelNow(); if (tv) { hud.prompt('E', `${hud.t('travel')}: ${this.text(tv.mission.title)} · ${tv.km.toFixed(1)}\u00a0km`); return; }
    hud.prompt(null);
  }
  roadScene() { const w = this.c.world, l = w && w.land; return (l && l.parts && l.parts.on.sites) || null; }          // (the roadside scenes: land/sites_live.js)
  finds() { const w = this.c.world, l = w && w.land; return (l && l.parts && l.parts.on.finds) || null; }          // (high places, secrets, small finds: game/finds.js)
  travelNow() {
    if (!this.campaign || this.runner.busy || this.campaign.travelling || this.endingRunning || (this.jobs && this.jobs.run)) return null;      // (not in the middle of a job: "Go there" stood under a running clock)
    if ((this.heat && this.heat.level > 0) || (this.c.heroControls && this.c.heroControls.melee.foes().length)) return null;      // (nor out of a fight or a chase: one tap took him away from the guards)
    // (the button that said Talk a moment ago: the man had walked on, and the tap meant for him took the player across the town)
    if (this.c.heroControls && performance.now() - (this.c.heroControls.otherAt || 0) < 2500) return null;
    // what is right in front of him (a seat, a shrine, a well, the river), or what he is doing there, before a journey
    const ac = this.c.heroControls && this.c.heroControls.acts; if (ac && (ac.busy || !['gesture', null].includes(ac.contextLast()))) return null;
    this.tvT = (this.tvT || 0) + 1; if (this.tvT % 10 && this.tvCache !== undefined) return this.tvCache;     // a few times a second is enough
    this.tvCache = this.campaign.travelOffer(); return this.tvCache;
  }
  interact() {
    if (this.triggers.offered) { this.triggers.accept(this.triggers.offered); return true; }
    if (this.jobs && this.jobs.interact()) return true;
    if (this.encounters && this.encounters.interact()) return true;
    if (this.tales && (this.tales.interact() || this.jobpost.interact())) return true;
    const drop = this.droppedNear();
    if (drop) { this.hub.inventory.give(drop.item, 1); this.despawnProp(drop.id); return true; }
    const n = this.nearestTalkable();
    if (n) { const verb = verbOf(this.runner.tracker.active, n, this.hud.lang), many = countsTalk(this.talkGoals(), this.runner.ctx, n), told = many ? '' : toldWord(this.talkGoals(), this.runner.ctx, n, this.hud.lang); this.hub.log(`talked to ${n.id}`); this.bus.emit('TalkedTo', { entityId: n.id, npcId: n.npcId }); n.lookUntil = performance.now() + 3000; this.hud.toast(this.hud.named(verb || this.hud.t('talk'), this.hud.name(n.npcId)) + (soFar(many) || told), 1.5); return true; }
    const rs = this.roadScene(), fs = this.finds(); if ((rs && rs.interact()) || (fs && fs.interact())) return true;
    // (a tap meant for something else took him across the town: the first asks, the second goes)
    const tv = this.travelNow(); if (tv) { const now = performance.now(); if (!(now < (this.goSure || 0))) { this.goSure = now + 5000; this.hud.toast(this.hud.t('travel_sure'), 4); return true; } this.goSure = 0; this.tvCache = undefined; return this.travel(tv); }
    return false;
  }
  drop() {
    const item = QUEST_ITEMS.find((i) => (this.items.get(i) || 0) > 0); if (!item) return false;
    this.hub.inventory.take(item, 1);
    const at = this.heroF0().addScaledVector(V(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw)), 0.8);
    this.spawnProp('dropped:' + item, this.f0ToKm(at));
    this.hud.toast(`${this.hud.t('lost_items')}: ${this.hud.item(item)}`, 2);
    return true;
  }

  // ------------------------------------------------------------ camera (true = the game placed it)
  cameraUpdate(dt) {
    if (this.seen) this.seen.tick(dt);
    if (this.lens && (!this.cine || this.camOverride)) this.setLens(null); if (this.c.looks && this.c.looks.fillFaces) this.c.looks.fillFaces(this.cine ? roomFill(this) : 1, !!this.cine, this.cine ? sunBehind(this) : 0); faceLight(this, this.cine ? roomFill(this) : 1);
    if (this.camOverride) { const o = this.camOverride(dt); if (o) { this.camera.position.copy(o.pos); this.camera.lookAt(o.look); return true; } }
    if (this.bigChoice && this.bigChoice.ang != null && !(this.cine && this.friends && this.friends.cine === this.cine)) {          // (the last words: the three friends stay in the picture, walk_away.js)
      // close on the hero's face, slowly in: the moment is his (the face in the upper half, over the answers)
      const k = Math.min(1, this.bigChoice.t / 7); const e = k * k * (3 - 2 * k);
      const head = this.face('hero'); const a = this.state.yaw + this.bigChoice.ang; const dir = V(Math.sin(a), 0, Math.cos(a));
      const pos = head.clone().addScaledVector(dir, 1.75 - 0.6 * e).add(V(0, 0.02, 0)); this.setLens(null);
      const top = this.world.heightAt(pos, true);
      if (top === null || top < pos.y - 0.3) { this.camera.position.copy(pos); this.camera.lookAt(head.clone().add(V(0, -0.32 + 0.08 * e, 0))); return true; }
    }
    const sh = this.cine && this.shot(); this.setLens(sh);
    // (what is left out between the lens and a head, render/sightcut.js: here him whom the picture shows.  It was still the player's own,
    // as the camera behind him had it: a dotted hole in the tree or the hedge right behind the speaker's head)
    if (sh) { const w = pictured(this, this.cine.who), x = !showsThing(this, this.cine.who) && (w.speaker || w.told); this.camera.position.copy(cameraAt(this, sh, w)); this.camera.lookAt(sh.look); setSight(this.camera, x ? this.face(x) : sh.look); return true; }
    if (this.cine) return false;
    if (this.aiming) {
      const dir = this.aimDir(); const right = V(-Math.cos(this.state.camYaw), 0, Math.sin(this.state.camYaw)).negate();
      const head = this.state.pos.clone().add(V(0, 1.6, 0)); const pivot = camClear(this, head, head.clone().addScaledVector(right, 0.55), 0);
      this.camera.position.copy(camClear(this, pivot, pivot.clone().addScaledVector(dir, -1.9)));      // not in the wall or the bank behind him
      this.camera.lookAt(pivot.clone().addScaledVector(dir, 10)); setSight(this.camera, head);          // (it was still where the camera behind him had it)
      return true;
    }
    return false;
  }

  // the lens of a scene's picture (scene_shot.js); everything else has the game's own
  setLens(sh) {
    const f = sh ? lensOf(this, sh) : 0; if (f === (this.lens || 0)) return;
    if (!this.lens) this.lensBase = this.camera.fov; this.lens = f; this.camera.fov = f || this.lensBase; this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------ input
  setupInput() {
    const cv = this.c.canvas;
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  key(e) {
    if (e.repeat) return ['KeyE', 'Space', 'Enter', 'KeyG', 'KeyQ'].includes(e.code);
    const r = this.runner;
    if (this.failInfo) { if (e.code === 'Enter' || e.code === 'KeyR') { this.retry(); return true; } return e.code !== 'Escape'; }
    if (this.passShown) { if (e.code === 'Enter' || e.code === 'Space') { this.hud.failScreen(null); this.passShown = false; this.passResult = null; return true; } return true; }
    if (this.choice && /^Digit[1-9]$/.test(e.code)) { const c = this.choice.choices[Number(e.code.slice(5)) - 1]; if (c) this.choose(c.id); return true; }
    if (this.jobs && this.jobs.key(e)) return true;
    if (this.encounters && this.encounters.key(e)) return true;
    if (this.jobpost && this.jobpost.key(e)) return true;
    if (this.sys.key(e) || this.cues.key(e)) return true;
    switch (e.code) {
      case 'KeyI': document.body.classList.toggle('debug'); return true;
      // H: the language in a scene or a talk; in play H is the hero's whistle (doc 09 C13, src/game/player)
      case 'KeyH': if (this.inputLocked() || r.dialogue.current || !this.c.heroControls) { this.hud.setLang(this.hud.lang === 'en' ? 'hi' : 'en'); return true; } return false;
      case 'KeyE': return this.interact();
      case 'Enter': if (r.dialogue.current) { r.dialogue.nextLine(); return true; } return false;
      case 'Space': if (r.dialogue.current) { this.bus.emit('SkipConversation', {}); return true; } return false;
      case 'KeyG': return this.drop();
      case 'KeyQ': if (this.arch) { this.aiming = !this.aiming; if (!this.aiming && this.arch) this.arch.drawing = false; return true; } return false;
      default: return false;
    }
  }
  pointerDown(e) {
    if (!this.arch || this.inputLocked()) return false;
    if (e.button === 2) { this.aiming = true; this.rmbAim = true; return true; }
    if (e.button === 0 && this.aiming && this.arch.left > 0) { this.arch.drawing = true; return false; }
    return false;
  }
  pointerUp(e) {
    if (!this.arch) return;
    if (e.button === 2 && this.rmbAim) { this.rmbAim = false; this.aiming = false; this.arch.drawing = false; this.arch.draw = 0; return; }
    if (e.button === 0 && this.arch.drawing) this.shoot();
  }
  touchButtons(on) { (this.bowLesson = this.bowLesson || new BowLesson(this)).buttons(on); }      // (bow_lesson.js)
  setHelp() {
    const h = document.getElementById('help'); if (!h) return;
    const hi = this.hud.lang === 'hi';
    h.innerHTML = hi
      ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> चलें · <kbd>Shift</kbd> दौड़ें (दो बार: तेज़) · <kbd>Space</kbd> कूदें · <kbd>Ctrl</kbd> दबे पाँव · <kbd>F</kbd>/<kbd>E</kbd> बात / सवार / उठाएँ<br><kbd>R</kbd> शस्त्र · <kbd>Tab</kbd> शस्त्र-चक्र · <kbd>C</kbd> झोला · <kbd>H</kbd> घोड़ा (दबाए रखें: रथ) · बायाँ माउस वार · दायाँ माउस रोकें / साधें · <kbd>Q</kbd> निशाना<br><kbd>Enter</kbd> अगली पंक्ति · <kbd>Space</kbd> दृश्य छोड़ें · <kbd>P</kbd> विराम → नियंत्रण · <kbd>I</kbd> मिशन जानकारी'
      : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk · <kbd>Shift</kbd> jog (tap twice and hold: sprint) · <kbd>Space</kbd> jump / vault · <kbd>Ctrl</kbd> sneak · <kbd>F</kbd>/<kbd>E</kbd> talk / mount / pick up<br><kbd>R</kbd> draw / put away · <kbd>Tab</kbd> weapon wheel · <kbd>C</kbd> satchel · <kbd>1</kbd>-<kbd>4</kbd> quick use · <kbd>H</kbd> horse (hold: chariot) · left mouse strike · right mouse block / aim · <kbd>Q</kbd> lock on<br><kbd>Enter</kbd> next line · <kbd>Space</kbd> skip scene · <kbd>H</kbd> in a scene: हिन्दी · <kbd>P</kbd> pause → Controls · <kbd>O</kbd> overview · <kbd>T</kbd> time · <kbd>`</kbd> fast travel';
  }

  // ------------------------------------------------------------ blips: minimap and the 3D waypoint
  blipPos(b) {
    if (b.follow) { const p = this.runner.ctx ? this.runner.ctx.positionOf(b.follow) : null; if (p) return p; }
    return b.pos;
  }
  drawMinimap(ctx, W, km, k) {
    const half = W / 2, edge = half - 14;
    this.heat.drawMinimap(ctx, W, km, k);
    // watchers and their view during the stealth part
    for (const w of this.stealthWatchers().keys()) {
      const p = this.f0ToKm(w.pos); const x = (p.x - km.x) * 1000 * k + half, y = half - (p.y - km.y) * 1000 * k;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI - w.yaw);
      ctx.fillStyle = w.meter > 0 ? 'rgba(230,60,40,0.35)' : 'rgba(240,220,160,0.18)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 45 * k, -Math.PI / 2 - 1.05, -Math.PI / 2 + 1.05); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e04a2f'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    for (const [id, b] of this.hud.blips) {
      const p = this.blipPos(b); if (!p) continue;
      let x = (p.x - km.x) * 1000 * k, y = -(p.y - km.y) * 1000 * k; const d = Math.hypot(x, y);
      const out = d > edge; if (out) { x *= edge / d; y *= edge / d; }
      x += half; y += half;
      if (b.kind === 'objective' && !out && b.radius > 0) { ctx.fillStyle = 'rgba(255,214,64,0.25)'; ctx.beginPath(); ctx.arc(x, y, Math.max(6, b.radius * k), 0, Math.PI * 2); ctx.fill(); }
      ctx.lineWidth = 4; ctx.strokeStyle = '#1b140d';
      if (b.kind === 'shop') { if (!out) drawShopBlip(ctx, x, y); continue; }      // a market (economy.js): only when on the minimap
      if (b.kind === 'giver' || b.kind === 'side') {
        // story givers gold, side work blue (doc 02 B4); the next story mission a little larger
        const next = b.kind === 'giver' && this.campaign && this.campaign.next()?.id === b.missionId;
        const h = next ? 17 : b.kind === 'side' ? 12 : 15;
        ctx.fillStyle = b.kind === 'side' ? '#4f8fe0' : '#e3a72f'; ctx.fillRect(x - h, y - h, 2 * h, 2 * h); ctx.strokeRect(x - h, y - h, 2 * h, 2 * h);
        ctx.fillStyle = b.kind === 'side' ? '#fff' : '#1b140d'; ctx.font = `bold ${next ? 24 : b.kind === 'side' ? 17 : 22}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.letter || (b.kind === 'side' ? '?' : '!'), x, y + 1);
        ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
      } else if (b.kind === 'event') {
        // a random event: red = someone to stop, blue = someone who needs help (doc 02 B4.2), pulsing
        const pulse = 1 + 0.25 * Math.sin(performance.now() / 160);
        ctx.fillStyle = b.color === 'red' ? '#e04a2f' : '#4fa3ff';
        ctx.beginPath(); ctx.arc(x, y, 12 * pulse, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x, y + 1); ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
      } else {
        ctx.fillStyle = b.kind === 'npc' ? '#4fa3ff' : '#ffd640';
        ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
        if (out) { ctx.fillStyle = '#1b140d'; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill(); }
      }
    }
  }
  updateMarkers(t) {
    const ui = this.c.heroControls && this.c.heroControls.c && this.c.heroControls.c.ui;
    if (this.cine || (ui && NO_MARKS.has(ui.mode))) { for (const m of this.markers.values()) m.visible = false; return; }          // a scene has no beam and no gem in its picture, and the title and the opening's pictures have none
    const want = new Set();
    const me = this.campaign ? this.hub.world.playerPosition() : null;
    for (const [id, b] of this.hud.blips) {
      if (b.kind !== 'objective' && b.kind !== 'giver' && b.kind !== 'npc' && b.kind !== 'side' && b.kind !== 'event') continue;
      if (this.coldOpen || this.endingRunning) continue;            // no markers over the cold open or an ending
      // the campaign's markers in the world only near the player (side work within 150 m): a few draw calls each
      if (me && (b.kind === 'side' || b.kind === 'giver') && flatM(me, b.pos) > (b.kind === 'side' ? 150 : 900)) continue;
      if (clueHidesMarker(b.kind, flatM(this.hub.world.playerPosition(), this.blipPos(b) || b.pos))) continue;      // Clues mode: no beam till close (guidance.js)
      want.add(id);
      const mk = b.kind === 'event' ? (b.color === 'red' ? 'event_red' : 'event') : b.kind;
      let m = this.markers.get(id);
      if (m && m.userData.kind !== mk) { this.root.remove(m); dropMarker(m); this.markers.delete(id); this.markGround?.delete(id); m = null; }
      if (!m) { m = this.makeMarker(mk); this.markers.set(id, m); this.root.add(m); }
      const p = this.blipPos(b); if (!p) continue;
      const v = this.onGround(this.kmToF0(p));
      const n = b.kind === 'npc' ? this.npcByMission(b.follow) : null; if (b.kind === 'npc') { if (n) v.copy(n.pos); v.y += (n?.height || 1.8) + 0.6; }
      m.position.copy(v); m.visible = true;
      const dist = flat(v).distanceTo(flat(this.heroF0()));
      m.userData.icon.position.y = (b.kind === 'npc' ? 0 : 3.4) + 0.15 * Math.sin(t * 2.2);
      m.userData.icon.rotation.y = t * 1.4;
      // (a beam near the camera is a wall of light over half the picture: it fades out from 16 m to 9 m)
      if (m.userData.beam) { const c = this.c.camera ? this.c.camera.position : this.state.pos, w = this.sceneOf(v), k = Math.min(1, (Math.hypot(w.x - c.x, w.z - c.z) - 9) / 7); m.userData.beam.visible = dist > 6 && k > 0; m.userData.beam.material.opacity = Math.max(0, k); m.userData.beam.position.y = b.follow && b.kind !== 'npc' ? 2.3 : 0; }      // (one who runs: over his head, not on him)
      poseMarker(m, b.radius, t, dist < 200 + (b.radius || 0) ? (this.markGround ||= new Map()).get(id) || this.lieOf(id, m) : null);
      m.userData.icon.visible = b.kind === 'npc' ? dist > 8 && !(n && n.task === 'follow_player') : dist > (b.follow ? 4.5 : GEM_M);          // (one who walks with him: Bhadra went nine stages under a blue stone as big as his head) (near a place its ring is enough: the gem stood man-high beside the people there)
      if (this.goalCard && this.goalCard.marks(b)) m.userData.icon.visible = false;          // (the shown goal's own mark, with its name and metres, is on the glass: goal_card.js)
      const s = b.kind === 'npc' ? 1 : THREE.MathUtils.clamp(dist / 25, 1, 6); m.userData.icon.scale.setScalar(s);
    }
    for (const [id, m] of this.markers) if (!want.has(id)) { this.root.remove(m); dropMarker(m); this.markers.delete(id); this.markGround?.delete(id); }
  }
  makeMarker(kind) { return makeMarker(kind); }       // src/game/marker.js
  // how high the ground (or the water over it) lies x, z metres from a marker, over the marker's own height; null at its middle when it stands on a floor of its own
  lieOf(id, m) {
    const v = V(), f = (x, z) => { v.set(m.position.x + x, m.position.y, m.position.z + z); const h = this.world.heightAt(this.sceneOf(v), false); return h === null || !x && !z && Math.abs(h - m.position.y) > 0.06 ? null : Math.max(h, WATER_LINE) - m.position.y; };
    this.markGround.set(id, f); return f;
  }
  // The one place label shown in the mission: the name of the objective's place (game/world/locations.json) over its
  // waypoint, or of the start blip's place before the mission starts.  The walker's own labels are hidden (main.js).
  updatePlaceLabel() {
    const blips = [...this.hud.blips.values()];
    const nextId = this.campaign && this.runner.state === 'idle' ? this.campaign.next()?.id : null;
    const b = blips.find((x) => x.kind === 'objective' && x.location) || (this.runner.state === 'idle' ? (blips.find((x) => x.kind === 'giver' && x.missionId === nextId) || blips.find((x) => x.kind === 'giver')) : null);
    const locId = b ? b.location || (b.kind === 'giver' ? (this.runner.missions[b.missionId] || this.def).giver.location : null) : null;
    const l = locId && this.locs.get(locId);
    let el = this.placeLabel;
    if (!el) { el = this.placeLabel = document.createElement('div'); el.className = 'label poi g-place'; document.getElementById('labels').appendChild(el); }
    const p = l && this.blipPos(b);
    const name = p ? (l.name ? (this.hud.lang === 'hi' ? l.name.hi || l.name.en : l.name.en) : locId) : null;
    let show = !!p && !(this.goalCard && this.goalCard.names(b)) && this.c.labels?.visible !== false && !this.cine && !this.failInfo && !this.passShown && !clueHidesMarker(b.kind, flatM(this.hub.world.playerPosition(), p));
    if (show) {
      const v = this.sceneOf(this.onGround(this.kmToF0(p))).add(V(0, 4.6, 0));
      const dist = flat(v).distanceTo(flat(this.state.pos)); v.project(this.camera);
      show = dist > 4.5 && dist < 600 && v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && !inTopBand((-v.y * 0.5 + 0.5) * innerHeight);
      if (show) {
        if (el.textContent !== name) el.textContent = name;
        el.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`; el.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
      }
    }
    el.style.display = show ? 'block' : 'none';
    this.placeLabelName = name; this.placeLabelShown = show;
  }
  // is his body on the screen: loaded, shown, and no wall between (looked at now and then; no name floats over an empty
  // place while the body loads, or on the wall he stands behind)
  inSight(n) {
    const now = performance.now(); if (n.sightT && now < n.sightT) return n.sight;
    n.sightT = now + 350 + Math.random() * 150;
    const solid = n.animalObj || (n.rig ? n.rig.root : n.obj); let up = solid; while (up && up !== n.obj.parent) { if (!up.visible) return (n.sight = false); up = up.parent; }
    const cam = this.camera.position; const h = this.headOf(n);
    return (n.sight = this.lineOfSight(cam, h) || this.lineOfSight(cam, h.add(V(0, -0.8, 0))));
  }
  // names over the mission's people close by, the stealth eye, and (in the debug view, I) the stand-in note: a player
  // never sees a word of the build
  updateTags() {
    const box = document.getElementById('labels'); const cam = this.camera; const w = innerWidth, h = innerHeight;
    const bub = this.c.heroControls && this.c.heroControls.social ? this.c.heroControls.social.bubbles : null;     // a person speaking in a bubble: the bubble, not his name under it
    // in a battle (the armies on the field) the rank and file have no names over them, only the people who matter: the
    // epic's own, the hero's friends, and whom the goal is about (plates on each other: ui/label_declutter.js)
    const battle = this.army && this.army.on && this.army.state !== 'none', road = document.body.classList.contains('view-road') && this.sys.vehicle ? this.sys.passengers() : null;
    const goal = new Set(); if (battle) for (const o of (this.runner.ctx && this.runner.ctx.stage && this.runner.ctx.stage.objectives) || []) if (o.target && o.type !== 'defeat') goal.add(o.target);
    // while he rides or drives a race only his rivals have names (nine names hung over the horses at the start and hid the course)
    const race = this.sys.race && !this.sys.race.done && this.sys.race.on && this.seated() ? new Set(this.sys.race.rivals.flatMap((r) => this.sys.entities(r.id))) : null;
    // two people with one name near each other (two grooms, both "Ashvapala") are told apart: "Ashvapala 1", "Ashvapala 2" (not three jackals)
    const same = new Map(), wanted = this.talkTargets();
    for (const n of this.npcs.values()) { n.nameNo = 0; if (n.down || n.dead || n.gone || n.animal) continue; const k = nameOver(n, this.hud, wanted); if (!k) continue; let a = same.get(k); if (!a) same.set(k, (a = [])); a.push(n); }
    for (const a of same.values()) { const many = a.length > 1 && a.some((n) => a.some((m) => m !== n && flat(m.pos).distanceTo(flat(n.pos)) < 25)); a.forEach((n, i) => { n.nameNo = many ? i + 1 : 0; }); }
    for (const n of this.npcs.values()) {
      let el = this.tags.get(n.id);
      if (!el) { el = document.createElement('div'); el.className = 'label g-tag'; box.appendChild(el); this.tags.set(n.id, el); el.dataset.npc = n.npcId; }
      const p = this.headOf(n).add(V(0, 0.35, 0)); const dist = p.distanceTo(cam.position); p.project(cam);
      const file = (battle && nameless(n, goal)) || (road && road.includes(n));          // (who rides in his own car has no name over the road)
      { const d = battle && [...goal].some((t) => meant(t, n)) ? '1' : ''; if (el.dataset.goal !== d) el.dataset.goal = d; }
      // (a man on the ground has no name over him: he is out of it, and his name read as one more man to deal with)
      // (nor has one whose blow is just coming: the sign of the blow stands at the same spot, and "Foot soldier" lay under it)
      const show = !(n.tac && n.tac.warn) && !file && !(race && !race.has(n)) && n.loaded && !(n.obj && !n.obj.visible) && !n.retired && !this.cine && !this.failInfo && !n.down && !n.dead && !(bub && bub.has('mission:' + n.id)) && dist < 22 && p.z < 1 && p.z > -1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 && !inTopBand((-p.y * 0.5 + 0.5) * h) && !inFeed((p.x * 0.5 + 0.5) * w, (-p.y * 0.5 + 0.5) * h) && this.inSight(n);
      { const d = show || (n.meter > 0 && !n.down && !n.dead) ? 'block' : 'none'; if (el.style.display !== d) el.style.display = d; }
      if (!show && !(n.meter > 0 && !n.down && !n.dead)) continue;
      const html = `${nameOver(n, this.hud, wanted)}${n.nameNo ? ' ' + n.nameNo : ''}${n.standIn && document.body.classList.contains('debug') ? ' <small>· stand-in</small>' : ''}` + (n.meter > 0 ? `<i class="eye" style="--m:${n.meter.toFixed(2)}"></i>` : '');
      if (el._html !== html) { el.innerHTML = html; el._html = html; }          // (read back from the page it was written out anew for every name in every step)
      if (!html) { el.style.display = 'none'; continue; }          // nobody's name: no empty plate
      el.style.left = `${(p.x * 0.5 + 0.5) * w}px`; el.style.top = `${(-p.y * 0.5 + 0.5) * h - (n.tac && n.tac.leader ? 26 : 0)}px`; el._dist = dist;          // (over the flag of a leader)
    }
  }

  // ------------------------------------------------------------ hooks for the automatic test (test_mission.mjs)
  testApi() {
    const g = this;
    return {
      heat: g.heat.testApi(),
      army: () => g.army.testApi(),       // the armies on the field (army.js)
      acting: g.acting.testApi(),
      comings: { leavers: () => ({ ...g.leavers.counts, now: g.leavers.list.size }), offers: () => g.offers.state(), twice: () => standTwice(g), retire: (id) => g.leavers.retire(id) },
      card: missionCardTest(g),           // the start and fail cards (mission_card.js)
      state: () => {
        const r = g.runner, ctx = r.ctx;
        return {
          mission: r.state, stage: ctx ? ctx.stageId : null, objective: g.hud.render.objective, offered: g.triggers.offered,
          subtitle: g.hud.render.sub ? { speaker: g.hud.render.sub.speaker, text: g.hud.render.sub.text } : null,
          conversation: r.dialogue.current, line: r.dialogue.line, choice: g.choice ? g.choice.choiceIds : null, cine: !!g.cine,
          prompt: g.hud.lastPrompt, hint: g.hud.lastHint, warning: g.hud.lastWarning,
          timers: ctx ? Object.fromEntries([...ctx.timers].map(([k, t]) => [k, Math.round(t.left * 10) / 10])) : {},
          counters: ctx ? Object.fromEntries(ctx.counters) : {}, flags: Object.fromEntries(g.flags),
          items: Object.fromEntries([...g.items].filter(([, n]) => n > 0)), money: g.money, progress: JSON.parse(JSON.stringify(g.progress)),
          lastResult: r.lastResult, fail: g.failInfo, passShown: !!g.passShown,
          arch: g.arch ? { left: g.arch.left, hits: g.arch.hits, draw: g.arch.draw, inFlight: g.arch.inFlight, done: g.arch.done } : null, aiming: !!g.aiming,
          arrowsLeft: g.spent ? g.spent.pickups.filter((p) => !p.taken).length : null, headOff: !!g.headOff, birdPlaced: !!g.bird,
          meters: [...g.npcs.values()].map((n) => n.meter).filter((m) => m > 0),
          npcs: [...g.npcs.values()].map((n) => ({ id: n.id, npc: n.npcId, local: n.localId, want: n.spec.char, char: n.charId, standIn: !!n.standIn, loaded: !!n.loaded, task: n.task, dist: Math.round(flat(n.pos).distanceTo(flat(g.heroF0())) * 10) / 10 })),
          lang: g.hud.lang, log: g.log.slice(-12), sys: g.sys.state(), hero: g.hub.world.heroId,
          placeLabel: g.placeLabelName, placeLabelShown: !!g.placeLabelShown, moved: Object.fromEntries(g.moved),
          labels: [...document.querySelectorAll('#labels .label')].filter((e) => e.style.display !== 'none' && e.textContent.trim()).map((e) => e.textContent.trim()),
        };
      },
      // put the hero next to a place, a mission person ("drona", "npc_o_armoury_master"), a spent arrow ("arrow:3") or the tree
      teleport: (id, dist = 1.2, away = 0) => {
        let p = null;
        if (id.startsWith('arrow:')) { const k = g.spent && g.spent.pickups.filter((x) => !x.taken)[Number(id.slice(6))]; if (k) p = k.pos.clone(); dist = 0; }
        else if (id === 'tree') p = g.tree.pos.clone().addScaledVector(V(Math.sin(g.tree.facing), 0, Math.cos(g.tree.facing)), 1.2);
        else if (id === 'shooting_line') p = g.rangeAt.clone().addScaledVector(g.rangePerp, -1.2);
        else if (id.startsWith('loc_')) p = g.locF0(id);
        else {
          const n = g.npcByMission(id);
          if (n) {
            // a free spot 1.4 m from him, in front first
            for (let k = 0; k < 12 && !p; k++) {
              const a = n.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6);
              const q = g.free(n.pos.clone().add(V(Math.sin(a) * 1.4, 0, Math.cos(a) * 1.4)), 0.6, 0.3);
              if (flat(q).distanceTo(flat(n.pos)) < 2.0 && flat(q).distanceTo(flat(n.pos)) > 0.8) p = q;
            }
            if (!p) p = n.pos.clone().add(V(1, 0, 0));
            dist = 0;
          }
        }
        if (!p) return false;
        if (away > 0) { const d = flat(g.heroF0()).sub(flat(p)); if (d.lengthSq() < 1e-6) d.set(1, 0, 0); p.addScaledVector(d.normalize(), away); }
        if (dist > 0 || away > 0) p = g.free(p, dist + 2, 0.3);
        g.onGround(p); g.placeHero(p);
        return true;
      },
      face: (id) => {
        const n = id === 'range' ? { pos: g.rangeAt.clone().addScaledVector(g.rangeDir, 15) } : id === 'tree' ? g.tree : id.startsWith('loc_') ? { pos: g.locF0(id) } : g.npcByMission(id);
        if (n) { g.state.yaw = g.state.camYaw = yawTo(g.heroF0(), n.pos); }
      },
      // aim the bow at a straw butt (1-3) or "bird": the next shot flies to it (the test cannot move a mouse precisely at 1 frame a second)
      aimAt: (which) => {
        const t = which === 'bird' ? () => g.arrowTargets().find((x) => x.id === 'bird').centre : () => g.sceneOf(g.straw[Number(which) - 1].pos).add(V(0, 1.25, 0));
        g.aimOverride = t; g.aiming = true;
        const c = t(); g.state.camYaw = g.state.yaw = yawTo(g.state.pos, c); g.state.camPitch = -0.05;
      },
      clearAim: () => { g.aimOverride = null; },
      tick: (seconds, step = 0.5) => { for (let s = 0; s < seconds; s += step) { g.runner.tick(step); g.triggers.tick(step); } },
      skip: () => g.bus.emit('SkipConversation', {}),
      next: () => g.runner.dialogue.nextLine(),
      choose: (id) => g.choose(id),
      lang: (l) => g.hud.setLang(l),
      location: (id) => g.location(id),
      // slow motion for screenshots of short moments (1 = normal)
      slow: (scale = 1) => { g.timeScale = scale; },
      // every place the mission names: designed spot (POI + offset_m) and the one used, metres east / north of the POI
      places: () => {
        const ids = [...new Set((JSON.stringify(g.def).match(/"loc_[a-z0-9_]+"/g) || []).map((x) => x.slice(1, -1)))];
        return ids.map((id) => {
          const raw = g.rawLocation(id, 0), used = g.location(id), poi = g.poiOf(id);
          if (!raw || !used) return { id, known: false };
          const rel = (k) => poi ? [Math.round((k.x - poi.pos_km[0]) * 10000) / 10, Math.round((k.y - poi.pos_km[1]) * 10000) / 10] : null;
          return { id, poi: poi && poi.id, clear_m: poi ? poi.clear_m ?? null : null, designed: rel(raw), used: rel(used),
            from_poi_m: poi ? Math.round(Math.hypot(raw.x - poi.pos_km[0], raw.y - poi.pos_km[1]) * 1000) : null,
            moved_m: Math.round(Math.hypot(raw.x - used.x, raw.y - used.y) * 10000) / 10 };
        });
      },
      // collision check: walk mission person `id` for `seconds` (0.1 s steps) toward a house ('house') or another person,
      // then put him back.  Reports the closest he came to the other person, whether he ever stood inside a house or
      // stepped through a wall, and how far he got.
      walkTest: (id, toward, seconds = 40) => {
        const n = g.npcByMission(id); if (!n) return null;
        const start = n.pos.clone(), save = { path: n.path, task: n.task, yaw: n.yaw };
        n.task = null; n.path = null;
        const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
        const collider = (p) => { const s = g.sceneOf(p); const km = g.world.toWorldKm(s); const e = g.world.tileAt(km.x, km.y); return e && e.collider; };
        let goal = null, other = null;
        if (toward === 'house') {
          // the nearest house wall in 48 directions within 90 m: the point 3 m behind it is under a roof (inside the house)
          let best = null;
          for (let k = 0; k < 48; k++) {
            const a = (k / 48) * Math.PI * 2, d = V(Math.sin(a), 0, Math.cos(a)); const c = collider(n.pos); if (!c) break;
            ray.set(g.sceneOf(n.pos).add(V(0, 1.0, 0)), d); ray.far = 90;
            const h = ray.intersectObject(c, false)[0]; if (!h || (best && h.distance > best.dist)) continue;
            const q = g.sceneOf(n.pos.clone().addScaledVector(d, h.distance + 3)); const top = g.world.heightAt(q, true), gr = g.world.heightAt(q, false);
            if (top !== null && gr !== null && top - gr > 2.5) best = { dist: h.distance, d };
          }
          if (!best) { n.task = save.task; n.path = save.path; return { none: 'no house within 90 m' }; }
          goal = n.pos.clone().addScaledVector(best.d, best.dist + 3);
        } else {
          other = toward === 'hero' ? { pos: g.heroF0() } : g.npcByMission(toward); if (!other) return null;
          goal = other.pos.clone();
        }
        let minDist = 1e9, inside = false, through = false, walked = 0;
        for (let t = 0; t < seconds; t += 0.1) {
          const d = flat(goal).sub(flat(n.pos)); const len = d.length(); if (len < 0.05) break;
          const prev = n.pos.clone();
          g.moveToward(n, n.pos.clone().addScaledVector(d.normalize(), Math.min(len, 6)), 0.1);
          walked += flat(n.pos).distanceTo(flat(prev));
          if (other) minDist = Math.min(minDist, flat(n.pos).distanceTo(flat(other.pos)));
          const s = g.sceneOf(n.pos); const top = g.world.heightAt(s, true), gr = g.world.heightAt(s, false);
          if (top !== null && gr !== null && top - gr > 0.6) inside = true;
          const c = collider(n.pos), step = flat(n.pos).sub(flat(prev)); const sl = step.length();
          if (c && sl > 1e-4) { ray.set(g.sceneOf(prev).add(V(0, 1.0, 0)), step.normalize()); ray.far = sl; if (ray.intersectObject(c, false).length) through = true; }
        }
        const end = flat(goal).distanceTo(flat(n.pos));
        g.placeNpc(n, start); n.task = save.task; n.path = save.path; n.yaw = save.yaw;
        return { toward, minDist: other ? Math.round(minDist * 100) / 100 : null, underRoof: inside, through, walked: Math.round(walked * 10) / 10, endFromGoal: Math.round(end * 10) / 10 };
      },
      _game: g,
      echoes: () => (g.echoes ? g.echoes.testApi() : null),
      memory: () => (g.memory ? g.memory.testApi() : null),
      // the story campaign (campaign.js): its state, chapter checkpoints, random events, travel (test_campaign.mjs)
      campaign: () => {
        const c = g.campaign; if (!c) return null;
        return {
          state: () => ({ chapter: g.progress.chapter, next: c.next()?.id ?? null, shown: [...c.shown], blips: [...g.hud.blips.values()].map((b) => ({ kind: b.kind, mission: b.missionId || null, color: b.color || null })),
            live: c.live ? { id: c.live.id, colour: c.eventColour(c.live.m), started: !!c.live.started } : null, choices: c.st.choices.map((x) => ({ mission: x.mission, choice: x.choice, dharma: x.dharma, big: x.big })),
            outcomes: c.st.outcomes.slice(), dharma: g.progress.dharma, band: bandOf(g.progress.dharma).id, side: g.flags.get('dharma.side') ?? null, night: g.flags.get('ch17.night_choice') ?? null,
            ending: g.flags.get('ending') ?? null, complete: !!g.flags.get('game.complete'), endingRunning: !!g.endingRunning, omen: c.omen(), hour: Math.round(g.hour * 10) / 10,
            events: c.eventsOn, ignored: c.st.ignored, helped: c.st.helped, freeT: Math.round(c.freeT), teaser: g.hud.lastTeaser || null, feed: g.hud.lastConsequence || null,
            next_line: g.hud._next || null, travel: (() => { const t = c.travelOffer(); return t ? { mission: t.mission.id, km: Math.round(t.km * 100) / 100 } : null; })() }),
          jumpToChapter: (n, opts) => c.jumpToChapter(n, opts || {}),
          jumpToMission: (id, opts) => c.jumpToMission(id, opts || {}),
          load: async (id) => !!(await c.load(id)),
          start: async (id) => { const def = await c.load(id); if (!def) return false; return g.triggers.accept(id); },
          events: (on) => { c.eventsOn = !!on; return c.eventsOn; },
          // a random event now (cooldown and chance aside): the nearest open one, or the one named
          forceEvent: async (id) => { if (c.live) return c.live.id; return c.tickEvents(0, id ? { id } : { any: true }); },
          eventCandidates: () => c.eventCandidates(true).map((x) => ({ id: x.m.id, d: Math.round(x.d) })),
          freeRoam: (seconds) => { c.freeT += seconds; },
          setHour: (h) => { g.setHour(h); c.clockBucket = null; },
          setDharma: (v) => { g.progress.dharma = v; },
          travel: () => g.travel(c.travelOffer()),
          tick: (seconds) => { for (let t = 0; t < seconds; t += 0.25) g.step(0.25); },
        };
      },
      // the content gaps the page met (stand-in places, people, props, systems) and the autopilot (test only)
      gaps: () => JSON.parse(JSON.stringify(g.sys.gaps)),
      jobs: () => (g.jobs ? g.jobs.testApi() : null),
      encounters: () => (g.encounters ? g.encounters.testApi() : null),
      tales: () => (g.tales ? g.tales.testApi() : null),
      jobpost: () => (g.jobpost ? g.jobpost.testApi() : null),
      plan: () => g.sys.plan.testApi(),           // the plan card of a mission's approaches (approach.js)
      opening: () => (g.opening ? g.opening.testApi() : null),
      endcards: () => (g.endcards ? g.endcards.testApi() : null),
      acts: () => (g.acts ? g.acts.testApi() : null),
      progress: () => (g.progressGuard ? g.progressGuard.testApi() : null),
      autopilot: (opts) => { if (!g.autopilot) g.autopilot = new Autopilot(g, opts || {}); else if (opts) g.autopilot.configure(opts); return g.autopilot.api(); },
      debug: () => {
        const r = (v) => v && [Math.round(v.x * 10) / 10, Math.round(v.y * 10) / 10, Math.round(v.z * 10) / 10];
        g.root.updateMatrixWorld(true);
        return { hero: r(g.heroF0()), cam: r(g.camera.position), range: r(g.rangeAt), dir: r(g.rangeDir), tree: g.tree && r(g.tree.pos), perch: g.tree && r(g.tree.perchWorld),
          bird: g.bird && g.bird.bird && r(g.bird.bird.getWorldPosition(V())), staged: g.staged && r(g.staged.spot), birdCam: g.staged && g.staged.birdCam && r(g.staged.birdCam.pos), shot: g.cine && g.shot() && { pos: r(g.shot().pos), look: r(g.shot().look) },
          npcs: [...g.npcs.values()].map((n) => [n.localId || n.npcId, r(n.pos)]), straw: g.straw.map((t) => r(t.pos)) };
      },
    };
  }
}
