// The hero's controls, end to end (doc 11 C12, doc 08, doc 09, doc 10, doc 12): the one place that turns keys, the
// mouse, a gamepad and the touch layout (src/ui/controls.js) into what the hero does, by context:
//   on foot      walk / jog / sprint (bala), sneak, jump, vault, climb, swim; talk menu; pick up, drop, throw
//   melee        light / heavy strike, block and parry, counter, dodge-roll, kick, lock-on and cycling (melee.js)
//   bow          aim, draw, shoot, Full lock on the phone, dhyana (bow.js)
//   weapons      draw / holster, the weapon wheel (time slows to 20%), the shield (weapons.js)
//   mounts       whistle, mount, ride in five gaits, dismount; the chariot: call, take the reins, drive (mount.js)
//   satchel      eat and drink to heal, four quick slots (satchel.js)
// main.js gives it the walker's tests (floor, walls, people, trees) and calls move() in place of its own walker,
// update() once a frame after the mission and the people, key() / keyUp() for the keys, shift() with the floating
// origin.  The mission (game.js, systems.js) is used through its own methods; three of them are wrapped here, in
// bridge(), so the mission's code stays as it is: interact (the talk menu comes after the mission's own talks),
// hurtHero (block, parry and dodge take the blow first), watcherSees (sneaking is seen from closer).
import { indoor } from '../indoor.js';
import * as THREE from 'three';
import { pose, setClip } from '../../people.js';
import { audio } from '../../audio/audio.js';
import { Input, HOLD_S } from './input.js';
import { Moves, WATER_Y } from './moves.js';
import { Melee } from './melee.js';
import { Tactics } from './tactics.js';
import { FairFight } from './fair_fight.js';
import { Weapons } from './weapons.js';
import { Bow } from './bow.js';
import { Mount } from './mount.js';
import { wearRiding, swayRiding, astride } from './riding.js';
import { Rides } from './rides.js';
import { attachElephants } from './elephant.js';
import { Satchel, Carry } from './satchel.js';
import { Bearing } from '../bearing.js';
import { Social } from './social.js';
import { Acts } from './acts.js';
import { View } from './view.js';
import { Actor, actorsNear } from './actors.js';
import { MOVES, track, applyPose, addPoses, scalePose } from './body.js';
import { heroFall } from '../../net/sabha_people.js';
import { W, ITEM } from './words.js';
import { Controls } from '../../ui/controls.js';
import { Patra } from '../../ui/patra.js';
import { PadNav } from '../../ui/padnav.js';
import { aimAssist } from '../../ui/access.js';
import { keysMode } from '../../ui/padmode.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3();
const GET_ON = new Set(['mount', 'board', 'take_horse', 'take_cart', 'ride_elephant']);      // the context actions that get on something
const CLIP_PRIO = ['once', 'act', 'bow', 'mount', 'swim', 'crouch'];
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);

// He pushes the stick with a talk menu open: he wants to go, and the menu shuts (a tap on Talk beside the jars he was to load held him to the
// spot, and only the small x let him go).  Not the push he came with: the stick must have been at rest once
export function walksOff(menu, push, dt) { if (push < 0.2) { menu.rest = true; menu.push = 0; return false; } return !!menu.rest && push > 0.5 && (menu.push = (menu.push || 0) + dt) > 0.25; }
export class HeroControl {
  // c: { state, hero, world, scene, camera, manifest, base, canvas, tune, keys, walkers(), game(), ui, floorAt, wallAhead,
  //      bumpInto, treeAt, freeSpot, solidsNear, ray }
  constructor(c) {
    Object.assign(this, { c, state: c.state, hero: c.hero, world: c.world, scene: c.scene, camera: c.camera, manifest: c.manifest, base: c.base });
    // off the built tiles a story mission plays on the flat stand-in ground (game.standInGround, as the plain walker in
    // main.js): a player sent there by "Go there" (the Hall of Maya, Kurukshetra) stood still on it and could not reach
    // the mission's start
    this.floorAt = (p, y) => { const f = c.floorAt(p, y); if (f !== null) return f; const g = this.game; return g && g.standInGround ? g.standInGround(p) : null; };
    this.wallAhead = c.wallAhead; this.bumpInto = c.bumpInto; this.solidStep = c.solidStep; this.treeAt = c.treeAt; this.freeSpot = c.freeSpot; this.solidsNear = c.solidsNear; this.ray = c.ray;
    this.input = new Input();
    this.moves = new Moves(this); this.melee = new Melee(this); this.tactics = new Tactics(this); this.weapons = new Weapons(this); this.bow = new Bow(this);
    this.mount = new Mount(this); this.satchel = new Satchel(this); this.carry = new Carry(this); this.bear = new Bearing(this); this.social = new Social(this);
    this.rides = new Rides(this);        // other people's horses and carts (rides.js)
    this.acts = new Acts(this); this.view = new View(this);      // sit, pray, drink, gestures, shove, takedown; first person
    this.counts = { jump: 0, vault: 0, climb: 0, dodge: 0, strike: 0, shot: 0 };      // done since the start (the test reads them)
    this.actors = new WeakMap(); this.clips = {}; this.clipNow = null; this.gesture = null; this.throwAnim = null;
    this.localHp = 100; this.wheelOpen = false; this.satchelOpen = false; this.timeScale = 1; this.lastPrompt = null;
    this.ui = new Controls(this);
    this.patra = new Patra(this);           // palm-leaf letters, the doota, tasks (src/ui/patra.js)
    this.padNav = new PadNav();             // the controller in the cards and choices of play (src/ui/padnav.js)
    this.weapons.init(); this.satchel.init(); this.carry.init(); this.mount.init();
    this.bridge();
    this.rides.init();
    attachElephants(this);               // an elephant and his keeper: ride him (elephant.js)
    if (this.game) this.game.c.heroControls = this;
    this.setupMouse();
    this.ready = true;
    this.debug = { MOVES, track };      // the pose sheet of the tests
  }
  get game() { return this.c.game(); }
  walkers() { return this.c.walkers(); }
  actorFor(kind, ref) { let a = this.actors.get(ref); if (!a) { a = new Actor(this, kind, ref); this.actors.set(ref, a); } return a; }
  actorsNear(p, r) { return actorsNear(this, p, r); }
  lang() { return (this.game && this.game.hud.lang) || this.c.ui?.lang || 'en'; }
  w(k) { const L = W[this.lang()] || W.en; return L[k] ?? W.en[k] ?? k; }
  itemName(id) { const n = ITEM[id]; return n ? n[this.lang()] || n.en : (this.game ? this.game.hud.item(id) : id); }
  say(key, secs = 1.5) { this.toast(this.w(key), secs); }
  toast(text, secs = 1.5) { if (!text) return; if (this.game) this.game.hud.toast(text, secs); else this.ui.toast(text, secs); this.lastToast = text; }
  // the mission's own numbers when there is a mission running (journaled for Retry), else the hero's numbers directly
  dharma() { return this.game ? this.game.progress.dharma : 0; }
  addDharma(n, why) {
    const g = this.game; if (!g || !n) return;
    const ctx = g.runner.ctx; if (ctx) ctx.addNumber('dharma', null, n); else g.progress.dharma = Math.max(-100, Math.min(100, g.progress.dharma + n));
    g.hub.log(`dharma ${n > 0 ? '+' : ''}${n}: ${why}`);
    // in the story campaign the Dharma feed shows the change with its reason (campaign.js watchNumbers); else a toast
    if (g.campaign) { const k = 'why_' + String(why).replace(/\W+/g, '_'); const t = this.w(k); g.campaign.lastReason = { kind: 'deed', text: t === k ? why : t }; }
    else this.toast(`${this.w('dharma')} ${n > 0 ? '+' : ''}${n}`, 1.4);
    g.bus.emit('DharmaChanged', { amount: n, reason: why });
  }
  addStanding(a, n) {
    const g = this.game; if (!g || !n) return;
    const key = a.rosterId || 'townsfolk'; const ctx = g.runner.ctx;
    if (ctx) ctx.addNumber('standing', key, n); else g.progress.standing[key] = (g.progress.standing[key] || 0) + n;
  }
  hp() { return this.game ? this.game.sys.heroHp : this.localHp; }
  heal(n) { if (this.game) this.game.sys.heroHp = Math.min(100, this.game.sys.heroHp + n); else this.localHp = Math.min(100, this.localHp + n); }
  hurt(n) {
    if (this.game && ((this.game.sys.view && this.game.sys.view.on) || (this.game.cues && this.game.cues.showing))) return;          // (he looks at a far place, or the mission shows him something: nothing touches him, game/lookout.js, mission_cues.js)
    if (this.game) this.origHurt(n); else this.localHp = Math.max(0, this.localHp - n);
    this.ui.flash();
    if (this.hp() <= 0 && !this.game) { this.say('hero_down', 2.5); this.melee.flinch = 1.2; setTimeout(() => this.heal(30), 1500); }      // (with the game: tactics.js getUp)
  }
  sound(kind, pos) {
    const p = pos || this.state.pos.clone().add(V(0, 1.2, 0));
    const map = { swish: ['arrow_whoosh', 0.35], punch: ['hit_body', 0.7], cut: ['hit_body', 0.8], thud: ['hit_wood', 0.9], block: ['hit_wood', 0.7], parry: ['hit_wood', 1], dodge: ['step_dirt', 0.8],
      pickup: ['ui_pickup', 0.5], throw: ['arrow_whoosh', 0.4], stone: ['hit_ground', 0.8], pot: ['hit_wood', 0.8], eat: ['ui_tick', 0.4], drink: ['step_water', 0.5], whistle: ['ui_objective', 0.6],
      mount: ['step_dirt', 0.7], dhyana: ['ui_pause', 0.5], mark: ['ui_tick', 0.6], splash: ['step_water', 0.9], land: ['step_dirt', 0.8] };
    const m = map[kind]; if (!m) return;
    try { audio.play(m[0], { pos: p, gain: m[1], ref: 4, prio: 2, as: 'hero_' + kind }); } catch { /* no sound yet */ }
  }
  audioDraw() { this.sound('swish'); }
  audioBow(kind, pos, draw) { try { if (kind === 'draw') audio.bowDraw(this.state.pos.clone().add(V(0, 1.4, 0))); else if (kind === 'cancel') audio.bowCancel(); else if (kind === 'release') audio.bowRelease(pos, draw, true); } catch { /* */ } }
  buzz(ms) { if (this.input.device === 'touch' && navigator.vibrate && this.c.ui?.settings?.haptics !== false) try { navigator.vibrate(ms); } catch { /* */ } }
  onJump() { this.sound('land'); this.counts.jump++; }
  onLand() { this.sound('land'); }
  onAction(kind) { this.sound('land'); this.counts[kind] = (this.counts[kind] || 0) + 1; }
  setRigClip(rig, name) { setClip(rig, name); }
  // (an act done on the ground has no held pose of its own: its arms and back alone, game/works.js; one that is not known at all is not begun: the page stood still for as long as it lasted)
  heroGesture(kind, secs) { const k = MOVES[kind] ? kind : String(kind).replace(/^act_/, 'work_'); if (MOVES[k]) this.gesture = { kind: k, t: 0, dur: secs }; }

  // ---- the mission's methods this file needs to step in front of
  bridge() {
    const g = this.game; if (!g) return;
    const origInteract = g.interact.bind(g);
    // E is the context button (as on a phone): by his horse or chariot it mounts before a talk with a mission person
    // who stands within 3 m (the armoury master walking with him in ch01, a market keeper, an owner);
    // what the mission wants (a start, a dropped thing, a talk it waits for) still comes first
    g.interact = () => (indoor.on || this.contextAction() === 'd_in' ? this.doContext() : this.seatAction() ? this.doContext() : this.social.interact(origInteract) || (/^(sit|pray|drink)$/.test(this.contextAction() || '') && this.doContext()));
    g.bus.on('MissionFailed', () => this.acts.letGo('mission failed')); g.bus.on('PlayerDied', () => this.acts.letGo('fell'));
    this.origHurt = g.sys.hurtHero.bind(g.sys);
    g.sys.hurtHero = (amount) => {
      // the foe that struck: the one tactics.js names (with the kind of blow), else the nearest one fighting within 2.5 m
      let att = g.sys.hitBy && g.sys.hitBy.obj ? this.actorFor('mission', g.sys.hitBy) : null, bd = 2.6;
      if (!att) for (const x of g.sys.foes()) if (x.task === 'fight_player' && x.obj) { const d = g.sceneOf(x.pos).distanceTo(this.state.pos); if (d < bd) { bd = d; att = this.actorFor('mission', x); } }
      const dmg = this.melee.incoming(amount, att, g.sys.hitKind || 'light');
      if (dmg > 0) this.acts.letGo('struck');          // a blow makes him let go of a man he holds (doc 21 C8)
      // beaten down outside a story mission (a brawl in the street, a robbery): he is knocked down and gets up with a
      // little prana, as a blow to 0 does through hurt(); the foes stand back meanwhile (tactics.js); in a mission the
      // mission's own fail (PlayerDied) decides
      if (dmg > 0) { this.origHurt(dmg); this.ui.flash(); }
      // (beaten to 0 outside a story mission: he gets up again, tactics.js getUp)
    };
    this.fair = new FairFight(this);         // fights without killing: softer, and one who goes down gets up (fair_fight.js)
    // the mission's talk prompt is not shown over a foe (the context there is the fight); none in a cutscene, a choice or
    // a pass / fail screen (the mission cleared it: the talk prompt and the mount prompt are not put back)
    const prompt = g.updatePrompt.bind(g);
    g.updatePrompt = () => { prompt(); if (g.inputLocked()) return; const n = !g.hud.lastPrompt || g.triggers.offered ? null : g.nearestTalkable(); if (n && g.sys.isFoe(n)) g.hud.prompt(null); const st = this.seatAction(); if (st) g.hud.prompt('E', this.w(st)); else this.social.prompt(); if (g.hud.lastPrompt && this.input.device === 'pad' && this.kicks()) g.hud.prompt('Y', this.w('kick')); };          // (Y is the kick now, and says so)
    const sees = g.watcherSees.bind(g);
    g.watcherSees = (w, p) => {
      const d = sees(w, p); if (d === null || p) return d;
      // sneaking (doc 08 C8.2): seen at 20 m instead of 40, and the meter fills slower; swimming low in the water too
      if (this.moves.crouch || this.moves.swim) { if (d > 20) return null; return Math.max(d, 15.5); }
      return d;
    };
  }
  // ---- mouse on the 3D view (main.js keeps its drag-to-look)
  setupMouse() {
    const cv = this.c.canvas;
    // mouse events, not pointer events: a second button pressed while one is held (draw while aiming) makes no
    // pointerdown, only a mousedown
    const fromTouch = (e) => !!(e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents);
    cv.addEventListener('mousedown', (e) => { if (fromTouch(e)) return; this.input.device = keysMode(); this.input.mouseDown(e); });
    addEventListener('mousemove', (e) => { if (!fromTouch(e)) this.input.mouseMove(e); });
    addEventListener('mouseup', (e) => { if (!fromTouch(e)) this.input.mouseUp(e); });
    cv.addEventListener('auxclick', (e) => e.preventDefault());
  }
  // keydown after the mission had its turn (main.js): true = this key is the hero's (not a walking key)
  key(e) {
    if (e.ctrlKey && e.code !== 'ControlLeft' && e.code !== 'ControlRight') return false;
    if (e.code === 'KeyV' && e.shiftKey) return false;            // Shift+V: main.js's review flight; V: the first-person view
    this.input.device = keysMode();
    this.input.key(e, true);
    if (this.social.menu || this.wheelOpen || this.satchelOpen || this.shopOpen) {
      if (/^(Arrow|Digit|Enter|Space|KeyG|KeyT|KeyF|KeyE|KeyW|KeyS|KeyA|KeyD|KeyH|Tab)/.test(e.code) && (this.shopOpen || !/^Key[ADH]/.test(e.code))) return true;
    }
    return !MOVE_KEYS.has(e.code) && /^(Space|KeyF|KeyE|KeyR|Tab|KeyC|Control|KeyQ|KeyH|KeyG|Digit[1-4]|Enter|KeyT|KeyZ|KeyB|KeyV)/.test(e.code);
  }
  keyUp(e) { this.input.key(e, false); }
  // Esc (ui.js): closes an open wheel or menu first
  back() {
    if (this.shopOpen) { this.game.economy.closeShop(); return true; }          // the market's panel (economy.js)
    if (this.patra.open) { this.patra.show(false); return true; }
    if (this.social.menu) { this.social.close(); return true; }
    if (this.wheelOpen) { this.closeWheel(null); return true; }
    if (this.acts.wheel.open) { this.acts.wheel.show(false); return true; }
    if (this.satchelOpen) { this.satchelOpen = false; this.ui.showSatchel(false); return true; }
    return false;
  }
  shift(d) {
    this.mount.shift(d); this.rides.shift(d); this.carry.shift(d); this.hero.obj.position.add(d);
    // a vault under way, a seat, a prayer, a hold keep scene points of their own: they come along (he was thrown a km)
    const a = this.moves.action; if (a) { a.from.add(d); a.to.add(d); }
    const b = this.acts.busy; if (b) for (const k of ['pos', 'from']) if (b[k] && b[k].isVector3) b[k].add(d);
  }
  ownsTouch() { return true; }

  // ---- the context: what the buttons mean now
  context() {
    if (this.mount.riding) return 'horse';
    if (this.mount.driving) return 'chariot';
    if (this.moves.swim) return 'water';
    if (this.bear.on) return 'bear';          // somebody on his shoulder (bearing.js)
    if (this.carry.held) return 'carry';
    if (this.weapons.bowReady || this.bow.aiming || (this.game && this.game.arch)) return 'bow';
    if (this.weapons.melee && this.weapons.drawn) return 'melee';
    // (a fight: a foe within 6 m who has turned on him; a man who has not seen him leaves him sneaking: tactics.hostile)
    // (a partner in a bout is a foe too: without this the wrestler's bout had no Block and Roll, and a phone never faced him again)
    if (this.melee.foes().some((a) => a.pos(_a).distanceTo(this.state.pos) < 6 && (a.kind !== 'mission' || this.melee.spars.has(a.id) || this.tactics.hostile(a.ref)))) return 'melee';
    return 'foot';
  }
  // what the context button does here, for the prompt and the button's word
  // (otherAt: when the button last did something else than a journey or a gesture; game.js travelNow)
  contextAction() { const a = this.contextNow(); if (a && a !== 'gesture' && a !== 'mission') this.otherAt = performance.now(); return a; }
  contextNow() {
    const m = this.mount, g = this.game; if (this.bear && this.bear.on) return null;          // (both hands are at him)
    if (m.riding || m.driving) return (this.ui.isTouch || this.input.device === 'pad' ? this.saddleTalk() : null) || (m.riding ? 'dismount' : 'leave_chariot');
    if (indoor.on) return g.doors.context();          // (in one of the rooms of the town: town_doors.js)
    const first = this.acts.contextFirst(); if (first) return first;       // stand up, close the gestures, a takedown
    if (g && g.heat && g.heat.canYield()) return 'yield';            // a watchman at hand while wanted (heat.js)
    const hN = m.horseNear(3), cN = m.chariotNear();
    // a horse or cart that is not his (nearer than his own); but whom the mission wants comes first, as on the keys (rides.js missionFirst):
    // on a phone a carter's cart behind his back took the Talk button, and the tap stole it
    const tk = !this.rides.missionFirst() && this.rides.contextAction(); if (tk) return tk;
    // a thing to pick up that is nearer (or the one he faces) wins over his own horse or chariot standing by: a pot at his
    // feet is picked up, not the horse two steps away mounted
    if (hN || cN) {
      const thing = !this.carry.held ? this.carry.nearest() : null;
      if (thing) {
        const mp = hN && (!cN || m.horse.pos.distanceTo(this.state.pos) <= m.chariot.pos.distanceTo(this.state.pos)) ? m.horse.pos : m.chariot.pos;
        if (this.faceScore(thing.pos) < this.faceScore(mp)) return 'pick_up';
      }
    }
    // the mission he can start here, or the person it wants him to talk to, before the horse he has just got off: the
    // button said only Mount and Get off, and the mission could not be started.  Turned to the horse he mounts
    if ((hN || cN) && this.social.missionWants() && !this.faces((hN ? m.horse : m.chariot).pos)) return 'mission';
    if (hN && cN) return m.horse.pos.distanceTo(this.state.pos) <= m.chariot.pos.distanceTo(this.state.pos) ? 'mount' : 'board';
    if (hN) return 'mount';
    if (cN) return 'board';
    if (g && (g.triggers.offered || g.droppedNear())) return 'mission';
    if (this.social.missionWants()) return 'mission';
    const trade = g && g.economy ? g.economy.contextAction() : null; if (trade) return trade;      // at a market stall (economy.js)
    const cu = g && g.curio ? g.curio.contextAction() : null; if (cu) return cu;      // a star stone, a ladder, a find (curio.js)
    // a thing to pick up or a person to meet: the nearer one, the one he faces first (a stone at his side does not
    // take the button from the person he turned to)
    const thing = !this.carry.held ? this.carry.nearest() : null, person = this.social.nearest();
    { const dr = g && g.doors && g.doors.near(); if (dr) { const at = this.faceScore(dr); if ((!person || this.faceScore(person.pos(_a)) >= at) && (!thing || this.faceScore(thing.pos) >= at)) return 'd_in'; } }          // a door that opens (town_doors.js)
    if (thing && person) return this.faceScore(person.pos(_a)) < this.faceScore(thing.pos) + 0.8 ? 'talk' : 'pick_up';
    if (thing) return 'pick_up';
    if (person) return 'talk';
    // sit, pray, drink (a seat, a shrine, a well, the river) at his hand; far from the next story mission: Travel (game.js
    // interact); touch: the gestures.  The spot comes before Travel, which is offered everywhere: he could never drink.
    const spot = this.acts.contextLast();
    return g && (!spot || spot === 'gesture') && g.travelNow() ? 'mission' : spot;
  }
  // from the saddle or the car he talks to the person of his goal, and to a mounted man: the button says so and Get off moves
  // to its own (controls.js).  On the keys E talks and F gets off.  (On a phone there was only Get off: "Speak to Suvarna",
  // both on their horses, could not be done.)
  saddleTalk() {
    const g = this.game, m = this.mount, x = m.riding ? m.horse : m.chariot; if (!g || !x || (x.speed || 0) > 3 || this.bow.aiming || g.inputLocked()) return null;
    const n = g.nearestTalkable(); if (!n || g.sys.isFoe(n)) return null; return this.social.wantsHim(n) ? 'mission' : n.mountObj && this.social.nearest() ? 'talk' : null;
  }
  // F (Y on a pad) in a fight: a foe within 4 m and a weapon drawn, and it is the kick; but by a horse, a chariot or an
  // elephant it gets on, as the prompt says (the weapon comes out by itself when a watchman comes near: he kicked the
  // man beside his horse, was beaten down and never got away).  The prompt asks here too (src/ui/controls.js)
  getsOn() { return GET_ON.has(this.contextAction()); }
  kicks() {
    if (!this.weapons.drawn || this.context() !== 'melee') return false;
    const foes = this.melee.foes().filter((a) => a.pos(_a).distanceTo(this.state.pos) < 4); if (!foes.length) return false;
    const on = this.contextAction(); return !GET_ON.has(on) || this.turnedToFoe(foes, on);
  }
  // by a mount the kick is for a foe who stands nearer than it and whom he looks at, the mount well to the side: E gets
  // on then, and the prompt says E.  Not on a pad: it has one button for both, and there that button always gets on
  turnedToFoe(foes, on) {
    if (this.input.device === 'pad') return false;
    const m = this.mount, s = this.state, R = this.rides.nearest(), x = on === 'mount' ? m.horse : on === 'board' ? m.chariot : on === 'ride_elephant' ? this.elephants.E.x : R && R.x; if (!x) return false;
    const look = (p) => { const dx = p.x - s.pos.x, dz = p.z - s.pos.z, d = Math.hypot(dx, dz) || 1e-3; return { d, cos: (dx * Math.sin(s.camYaw) + dz * Math.cos(s.camYaw)) / d }; };
    const to = look(x.pos); return to.cos < 0.5 && foes.some((a) => { const f = look(a.pos(_a)); return f.d < to.d && f.cos > 0.82; });
  }
  faces(p) { const s = this.state, dx = p.x - s.pos.x, dz = p.z - s.pos.z, d = Math.hypot(dx, dz) || 1e-3; return (dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) / d > 0.75; }
  // how near a place is, counting the turn to it: its distance plus up to 1.6 m for one behind him
  faceScore(p) {
    const s = this.state, dx = p.x - s.pos.x, dz = p.z - s.pos.z, d = Math.hypot(dx, dz) || 1e-3;
    return d + (1 - (dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) / d) * 0.8;
  }
  // the context action when it is getting on his own horse or chariot and the mission wants nothing here (E's turn
  // before the mission's generic talk: bridge()).  In the saddle E stays the mission's (a talk from the saddle, the
  // travel offer, a side job); F and the touch button get off.
  seatAction() {
    const m = this.mount, g = this.game;
    if (m.riding || m.driving || this.bow.aiming || (!m.horseNear(3) && !m.chariotNear())) return null;      // (E while aiming is dhyana)
    if (g && (g.triggers.offered || g.droppedNear() || this.social.missionWants() || g.travelNow())) return null;
    if (g && g.economy && g.economy.near) return null;          // at a market stall E is the keeper's talk menu (Trade first)
    const act = this.contextAction();
    return act === 'mount' || act === 'board' ? act : null;
  }
  doContext() {
    const act = this.contextAction(); const g = this.game;
    switch (act) {
      case 'dismount': return this.mount.dismount();
      case 'leave_chariot': return this.mount.leaveChariot();
      case 'mount': return this.mount.mount();
      case 'board': return this.mount.board();
      case 'take_horse': case 'take_cart': return this.rides.take();
      case 'mission': return g ? g.interact() : false;
      case 'pick_up': return this.carry.pickUp();
      case 'talk': return this.social.interact(null);
      case 'yield': return g.heat.offerYield();
      case 'trade': return g.economy.contextPress();
      case 'take_stone': case 'climb_up': case 'climb_down': case 'open_cache': case 'read_stone': return g.curio.contextPress();
      default: if (/^d_/.test(act || '')) return g.doors.press(act); return this.acts.doContext(act);
    }
  }
  moveDir(f, r) {
    const s = this.state; const fwd = V(Math.sin(s.camYaw), 0, Math.cos(s.camYaw)); const right = V(-fwd.z, 0, fwd.x);
    const d = fwd.multiplyScalar(f).add(right.multiplyScalar(r)); return d.lengthSq() > 1e-6 ? d.normalize() : V(Math.sin(s.yaw), 0, Math.cos(s.yaw));
  }
  // ---- the wheels
  openWheel() { if (this.mount.driving) return; this.wheelOpen = true; this.wheelPick = null; this.ui.showWheel(true); }
  closeWheel(pick) { this.wheelOpen = false; this.ui.showWheel(false); if (pick) this.weapons.choose(pick); }
  toggleSatchel(on) { this.satchelOpen = on; this.ui.showSatchel(on); }

  // ======================================================================= every frame, in place of main.js's walker
  move(dt) {
    const inp = this.input; inp.frame(); this.dtNow = dt;
    const s = this.state, g = this.game, keys = this.c.keys;
    const locked = !!(g && g.inputLocked()) || (this.c.ui && this.c.ui.mode !== 'play');
    const auto = !!(g && g.autopilot && g.autopilot.on);
    const K = (c) => keys.has(c);
    let f = locked ? 0 : (K('KeyW') || K('ArrowUp') ? 1 : 0) - (K('KeyS') || K('ArrowDown') ? 1 : 0) - inp.stick.y - this.c.tune.pad.y;
    let r = locked ? 0 : (K('KeyD') || K('ArrowRight') ? 1 : 0) - (K('KeyA') || K('ArrowLeft') ? 1 : 0) + inp.stick.x + this.c.tune.pad.x;
    if (this.social.menu && walksOff(this.social.menu, Math.hypot(inp.stick.x, inp.stick.y), dt)) this.social.close();
    if (this.social.menu || this.wheelOpen || this.satchelOpen || this.shopOpen || this.acts.wheel.open) { if (this.social.menu || this.satchelOpen || this.shopOpen || this.acts.wheel.open) { f = 0; r = 0; } }
    if (this.patra.open) { f = 0; r = 0; }
    const P = (n) => !locked && inp.pressed(n), D = (n) => !locked && inp.down(n), T = (n) => !locked && inp.tapped(n), Rl = (n) => !locked && inp.released(n);
    const ctx = this.context();
    // (a mission fight with bare fists: a robber stood 100 to 4 a blow, and a player on a phone died tapping Strike; the
    // main weapon now comes out by itself when a fight starts, on every device: tactics.js autoDraw; no "draw" hint)
    this.ctxNow = ctx;
    this.padNav.step(inp, this.lang(), !!this.c.ui && this.c.ui.mode === 'play');      // a card or choices up: the pad's d-pad, A and B are theirs
    this.padNav.talkLine(inp, g, locked);
    const shopWas = this.shopOpen; if (shopWas && !locked) g.economy.keys(P);      // the market's panel has the keys (economy.js)
    if (locked && this.acts.wheel.open) this.acts.wheel.show(false);
    if (locked) { this.melee.setBlock(false); if (this.bow.aiming) this.bow.setAim(false); if (this.social.menu) this.social.close(); if (this.wheelOpen) this.closeWheel(null); }

    // ---- menus open: they take the keys
    if (shopWas) { /* economy.keys above */ } else if (this.social.menu) {
      this.social.keys(P);             // the talk prompt's rows, a hostile one held (social.js)
    } else if (this.satchelOpen) {
      if (Rl('k:KeyC') || Rl('p:15') || P('k:Escape') || P('p:1')) this.toggleSatchel(false);
      // the gamepad: up / down choose, A eats
      const list = this.satchel.items();
      if (P('p:12') || P('p:13')) { this.satchelSel = ((this.satchelSel || 0) + (P('p:13') ? 1 : -1) + list.length) % Math.max(1, list.length); this.ui.showSatchel(true); }
      if (P('p:0') && list.length) { this.satchel.use(list[(this.satchelSel || 0) % list.length].id); this.toggleSatchel(false); }
      for (let i = 1; i <= 9; i++) if (P('k:Digit' + i)) { const it = this.satchel.items()[i - 1]; if (it) { this.satchel.use(it.id); this.toggleSatchel(false); } }
    } else if (this.patra.open) { if (!locked) this.patra.pad(P); }
    else if (!locked && !auto) this.actions(ctx, f, r, P, D, T, Rl);

    // ---- weapon wheel (held): the direction of the mouse / right stick / finger picks
    if (this.wheelOpen) {
      const ax = inp.pad.axes; if (Math.hypot(ax[2], ax[3]) > 0.5) this.wheelPick = this.ui.wheelAt(Math.atan2(ax[2], -ax[3]));
      const up = Rl('k:Tab') || Rl('p:14') || Rl('t:weapon');
      if (up) this.closeWheel(this.wheelPick);
    }
    this.timeScale = this.wheelOpen ? 0.2 : this.bow.focus ? 0.3 : this.patra.leaf.timeScale();      // a letter read on a phone: half speed
    this.timeScale *= this.tactics.slow();         // a hit-stop (tactics.js)

    // ---- the body moves
    this.mount.update(dt);
    const seatNow = this.mount.riding || this.mount.driving;
    if (seatNow && this.acts.busy) this.acts.stop();
    if (auto) {
      // the test autopilot moves the hero itself: a horse or the mission's chariot under him goes with him
      const x = this.mount.riding ? this.mount.horse : this.mount.driving ? this.mount.chariot : null;
      if (x) { x.pos.copy(s.pos); x.yaw = s.yaw; x.speed = s.speed || 0; }
    }
    else if (this.acts.holds() && !seatNow) this.acts.hold(dt);       // sitting, praying, drinking, a gesture, a takedown
    else if (this.mount.riding || this.mount.driving) {
      this.moves.regen(dt);            // the horse runs, not he: his breath comes back in the saddle and on the car
      const dir = Math.hypot(f, r) > 0.2 && (inp.stick.on || Math.abs(this.c.tune.pad.x) + Math.abs(this.c.tune.pad.y) > 0.2) ? this.moveDir(f, r) : null;
      const kbTurn = !dir ? (K('KeyD') || K('ArrowRight') ? 1 : 0) - (K('KeyA') || K('ArrowLeft') ? 1 : 0) : 0;
      this.mount.drive(dt, { faster: P('k:KeyW') || P('k:ArrowUp') || P('t:faster') || P('p:0') || P('k:ShiftLeft'), slower: P('k:KeyS') || P('k:ArrowDown') || P('t:slower') || P('p:1'),
        hold: (K('KeyW') || K('ArrowUp') || (dir && Math.hypot(f, r) > 0.6)), mag: Math.hypot(f, r), turn: kbTurn, dir });
    } else {
      const S = this.manifest.speeds_mps;
      const faces = this.melee.guardOn || this.melee.lock, lockYaw = faces && !this.bow.aiming;
      if (lockYaw) { const p = faces.pos(_a); s.yaw = this.melee.guardYaw(s.yaw, lerpAngle(s.yaw, Math.atan2(p.x - s.pos.x, p.z - s.pos.z), Math.min(1, dt * 10)), dt); }
      let cap = g && !s.fast ? g.speedCap(S) : Infinity;
      if (this.melee.attack || this.melee.blocking) cap = Math.min(cap, 1.0);
      if (this.weapons.shieldOn && this.melee.blocking) cap = Math.min(cap, S.walk * 0.6);
      if ((this.carry.held && this.carry.held.kind === 'pot') || this.bear.on) cap = Math.min(cap, this.bear.on && this.bear.k < 1 ? 0.01 : S.run);
      this.moves.update(dt, { f: this.melee.flinch > 0 ? 0 : f, r: this.melee.flinch > 0 ? 0 : r, run: D('k:ShiftLeft') || D('k:ShiftRight') || D('p:0') || (inp.stick.on && Math.hypot(inp.stick.x, inp.stick.y) > 0.92),
        sprintTap: P('k:ShiftLeft') || P('k:ShiftRight') || P('p:0'), sprintHeld: D('k:ShiftLeft') || D('k:ShiftRight') || D('p:0'), sprintEdge: inp.stick.edge, sprintAlways: false,
        jump: this.jumpNow, crouchToggle: this.crouchNow, speedCap: cap, keepYaw: lockYaw || this.bow.aiming || this.view.first });
    }
    this.jumpNow = false; this.crouchNow = false;
    if (this.moves.swim && this.weapons.drawn) { this.weapons.holster(); this.bow.setAim(false); }
    if (this.moves.swim && this.carry.held) this.carry.drop();

    // ---- the body: in the saddle, on the chariot, swimming, or on its feet
    const seat = this.mount.seat();
    const obj = this.hero.obj;
    obj.position.copy(seat ? seat.pos : s.pos); obj.rotation.y = seat ? seat.yaw : s.yaw;
    const rig = this.hero.rig;
    rig.root.rotation.x = 0; rig.root.position.z = 0;
    if (this.moves.swim && !seat) { obj.position.y = WATER_Y - 0.62; rig.root.rotation.x = 1.15; rig.root.position.z = -0.55; }
    // what hangs on the body (the shield, a spear on the back, the scabbard) is not drawn while he swims
    for (const k of ['back', 'shield', 'waist']) { const a = this.weapons.attached[k]; if (a) a.mesh.visible = !(this.moves.swim && !seat); }
    if (this.melee.dodge) { const k = this.melee.dodge.t / 0.38; rig.root.rotation.x = Math.sin(Math.min(1, k) * Math.PI) * 0.55; obj.position.y -= Math.sin(Math.min(1, k) * Math.PI) * 0.25; }
    const kneels = !seat && this.game && this.game.cues && this.game.cues.hands.pose(); this.kneels = kneels || null; if (kneels) obj.position.y -= 0.62 * (rig.height || 1.75) / 1.75;          // (on his heels at the dog's mouth: wait_view.js)
    this.wantClip('mount', seat ? 'idle' : null);
    this.wantClip('swim', this.moves.swim && !seat ? 'idle' : null);
    this.wantClip('crouch', this.moves.crouch && !seat ? 'crouch_walk' : null);
    this.wantClip('act', seat ? null : this.acts.clip());
    this.resolveClip();
    if (this.clipNow === 'crouch_walk' && rig.anim && rig.anim.act.crouch_walk) rig.anim.act.crouch_walk.timeScale = s.speed > 0.1 ? Math.min(1.6, s.speed / 0.9) : 0;
    const amount = seat ? 0 : s.speed / this.manifest.speeds_mps.walk;
    s.phase += dt * (s.speed > 0.05 ? (2.0 + s.speed * 1.2) : 0);
    pose(rig, s.phase, Math.min(1.6, amount * (amount > 1.5 ? 0.75 : 1)), performance.now() / 900);
    this.poseHero(dt, seat);
    // the camera: higher and further on a horse or a chariot, in the water lower
    s.camLift = seat ? (this.mount.riding ? 1.05 : 0.85) : this.moves.swim ? 0.35 : this.acts.camLift() ?? (this.moves.crouch ? -0.35 : 0);
    this.view.update(dt);
    s.camFar = seat ? (this.mount.riding ? 1.15 : 1.5) : 1;
    // the context after this frame's actions (a thing picked up, a mount got on): the buttons drawn this frame mean what
    // he can do now (a Drop tapped right after the pick-up was still Sneak until the next frame, seconds on a slow phone)
    this.ctxNow = this.context();
    return true;
  }

  // the buttons by context (doc 11 C12)
  actions(ctx, f, r, P, D, T, Rl) {
    const inp = this.input, g = this.game, mel = this.melee, wpn = this.weapons, bow = this.bow, m = this.mount;
    if (this.bear.on) {          // nothing else with a body on the shoulder: Strike and Put down lay him down
      mel.setBlock(false); if (P('t:drop') || P('t:attack') || P('k:KeyG') || P('k:KeyR') || P('p:1') || P('p:5') || (Rl('m:0') && inp.mouse.drag < 8)) this.bear.drop(); return;
    }
    const arch = !!(g && g.arch);
    // ---- the deeds on foot and the views (acts.js, view.js): a wheel open or a deed under way takes the buttons
    if (this.acts.actions(ctx, f, r, P, D, T, Rl)) return;
    // ---- anywhere: weapon (tap R / the weapon button = draw-holster, hold Tab / the button / d-pad left = wheel)
    if (P('k:Tab') || inp.holdStart('t:weapon') || inp.holdStart('p:14')) this.openWheel();
    if (!D('t:weapon')) inp.holdDone('t:weapon'); if (!D('p:14')) inp.holdDone('p:14');
    if (P('k:KeyR') || T('t:weapon') || T('p:14')) { if (!this.wheelOpen) { wpn.toggleDraw(); if (!wpn.bowReady) bow.setAim(false); } }
    // satchel: hold C / d-pad right / the satchel button; tap = the first quick slot (C tap is sneak on keys; the button: BAG_OPENS_AT_TAP)
    if (inp.holdStart('k:KeyC') || inp.holdStart('p:15') || inp.holdStart('t:satchel')) this.toggleSatchel(true);
    for (const n of ['k:KeyC', 'p:15', 't:satchel']) if (!D(n)) inp.holdDone(n);
    if (T('t:satchel') || T('p:15')) this.satchel.quickUse(0);
    for (let i = 1; i <= 4; i++) if (P('k:Digit' + i) && !(g && g.choice)) this.satchel.quickUse(i - 1);
    if (P('t:quick')) this.satchel.quickUse(0);
    // whistle: tap = the horse, hold = the chariot (doc 09 C4)
    if (T('k:KeyH') || T('t:whistle') || T('p:12')) m.whistle();
    if (inp.holdStart('k:KeyH') || inp.holdStart('t:whistle') || inp.holdStart('p:12')) m.callChariot();
    for (const n of ['k:KeyH', 't:whistle', 'p:12']) if (!D(n)) inp.holdDone(n);
    // sneak: Ctrl, a tap of C, L3, the touch button (a toggle)
    if (P('k:ControlLeft') || P('k:ControlRight') || T('k:KeyC') || P('p:10') || P('t:crouch')) if (ctx !== 'horse' && ctx !== 'chariot') this.crouchNow = true;
    // drop / throw what is in the hand
    if (ctx === 'carry') {
      if (P('k:KeyG') || P('p:1') || P('t:drop')) this.carry.drop();
      if ((Rl('m:0') && inp.mouse.drag < 8) || P('p:7') || P('p:5') || P('t:attack')) { this.throwAnim = { t: 0 }; this.carry.throw(); }
    }
    // ---- the context button: F / E / Y / the touch button (melee: F is the kick, doc 11 C12)
    // F / Y kick only in a fight (kicks()); else they are the context button
    const kickMode = (P('k:KeyF') || P('p:3')) && this.kicks();
    const useKey = kickMode ? false : P('k:KeyF');
    if (P('t:getoff') || (useKey && (this.mount.riding || this.mount.driving))) { if (this.mount.riding) this.mount.dismount(); else this.mount.leaveChariot(); }
    else if (useKey || P('k:KeyE') || P('t:context') || (P('p:3') && !kickMode)) { if (!(ctx === 'bow' && bow.aiming && P('k:KeyE'))) this.doContext(); }
    // ---- jump / vault / climb (Space, X); with a melee weapon Space is the dodge
    if ((P('k:Space') && ctx !== 'melee') || P('p:2') || P('t:jump')) this.jumpNow = true;
    // ---- melee (fists when nothing is drawn: a click near a foe or a drawn weapon)
    const fight = ctx === 'melee' || (ctx === 'foot' && !arch);
    if (fight || ctx === 'horse') {
      // light: a short click (not a drag), RB, a tap of Strike; heavy: hold (LMB, the button), RT
      const lmbUp = Rl('m:0'), lmbClick = lmbUp > 0 && inp.mouse.drag < 8;
      const holdLmb = D('m:0') && inp.mouse.drag < 8 && inp.heldFor('m:0') > HOLD_S;
      const holdTouch = D('t:attack') && inp.heldFor('t:attack') > HOLD_S;
      if ((holdLmb || holdTouch) && !mel.attack && (ctx === 'melee' || ctx === 'foot')) mel.charge += this.dtNow || 1 / 30;
      const chargeDone = mel.charge > 0 && (!D('m:0') && !D('t:attack'));
      if (chargeDone || mel.charge > 0.75) { mel.charge = 0; mel.heavy(); inp.mouse.drag = 99; }
      else if ((lmbClick && lmbUp < HOLD_S) || P('p:5') || T('t:attack')) { if (ctx !== 'foot' || wpn.drawn || this.melee.foes().length || inp.device !== 'kb' || lmbClick) mel.light(); }
      if (P('p:7') && ctx === 'melee') mel.heavy();
      if (P('t:heavy')) { mel.log.push('heavy_tap'); mel.queued = false; if (mel.canAct()) mel.heavy(); else mel.queuedHeavy = true; }      // Tap, not hold: a double tap of Strike (controls.js)
      if (ctx === 'melee') {
        mel.setBlock(D('m:2') || D('p:4') || D('t:block')); mel.guardTurn(inp.device === 'touch' && !!mel.lock && !!aimAssist());
        if (P('k:Space') || P('p:1') || P('t:dodge') || this.ui.swipe) { const dir = Math.hypot(f, r) > 0.2 ? this.moveDir(f, r) : (this.ui.swipe ? this.ui.swipeDir() : V(-Math.sin(this.state.yaw), 0, -Math.cos(this.state.yaw))); mel.startDodge(dir); }
        if ((P('k:KeyF') && kickMode) || (P('p:3') && kickMode) || P('t:kick')) mel.kick();
      } else mel.setBlock(false);
      this.ui.swipe = null;
    }
    // ---- lock-on: Q / middle mouse / R3 / the target button; hold Q to let go; the phone locks by itself in a fight
    if (!bow.aiming) {
      if (P('k:KeyQ') || P('m:1') || P('p:11') || P('t:target')) mel.lockOn(true);
      if (inp.heldFor('k:KeyQ') > 0.6) mel.unlock();
      if (inp.device === 'touch' && ctx === 'melee' && !mel.lock && aimAssist()) { const best = mel.ranked(aimAssist().lock)[0]; if (best) mel.lock = best.a; }   // Aim assist Off: a tap on a foe or Target (src/ui/access.js)
    }
    // ---- the bow (outside the archery minigame): aim with RMB / LT / the draw button; draw with LMB / RT; dhyana E / R3
    if (!arch && (wpn.bowReady || bow.aiming) && (ctx === 'bow' || ctx === 'horse')) {
      const aimHeld = D('m:2') || D('p:6') || D('t:draw') || D('t:aim');
      if (aimHeld && !bow.aiming) bow.setAim(true);
      if (!aimHeld && bow.aiming && !bow.drawing && !bow.volley) bow.setAim(false);
      if (P('m:0') || P('p:7') || P('t:draw')) bow.startDraw();
      if (Rl('m:0') || Rl('p:7') || Rl('t:draw')) bow.release();
      if ((P('k:KeyE') || P('p:11') || P('t:dhyana')) && bow.aiming) bow.toggleFocus();
    }
  }

  // ---- clips of the hero: one override at a time, by priority
  wantClip(ch, name) { this.clips[ch] = name; }
  setClipOnce(name, secs) { this.clips.once = name; this.onceUntil = performance.now() + secs * 1000; }
  resolveClip() {
    if (this.clips.once && performance.now() > this.onceUntil) this.clips.once = null;
    let want = null; for (const ch of CLIP_PRIO) if (this.clips[ch]) { want = this.clips[ch]; break; }
    if (want !== this.clipNow) { this.clipNow = want; setClip(this.hero.rig, want); }
  }
  // the procedural layer over the clip (body.js)
  poseHero(dt, seat) {
    const rig = this.hero.rig, obj = this.hero.obj, ps = [];
    if (seat) ps.push(seat.astride < 1 ? astride(seat.astride) : MOVES[seat.pose]);
    if (this.moves.swim && !seat) { const k = (Math.sin(performance.now() / 420) + 1) / 2; ps.push(addPoses(scalePose(MOVES.swimA, k), scalePose(MOVES.swimB, 1 - k))); }
    if (this.moves.air) ps.push(MOVES.tuck);
    if (this.moves.action) ps.push(this.moves.action.kind === 'vault' ? MOVES.vault : MOVES.climb);
    const mp = this.melee.heroPose(); if (mp && !this.bow.aiming) ps.push(mp);
    const ap = this.acts.pose(); if (ap) ps.push(ap);
    // the wrist: the blade out along the arm at the moment of a strike, and the spear held level
    const at = this.melee.attack; const base = this.weapons.current === 'spear' ? 0.85 : 0.5;
    this.weapons.setTilt(this.debugTilt ?? (at ? Math.max(base, Math.sin(Math.min(1, at.t / at.dur) * Math.PI)) : base));
    const e = this.satchel.pose(); if (e) ps.push(track(MOVES.eat, e.t));
    const bp = this.bear.pose(); if (bp) ps.push(bp);
    const ia = !bp && !seat && this.game && this.game.sys && this.game.sys.inArms, ip = ia && ia.pose(); if (ip) ps.push(ip);          // (what he is to bring somewhere: in_arms.js)
    if (this.kneels) ps.push(this.kneels);
    if (this.carry.held && !this.throwAnim) ps.push(MOVES.carryR);
    if (this.throwAnim) { this.throwAnim.t += dt; ps.push(track(MOVES.throwR, Math.min(1, this.throwAnim.t / 0.45))); if (this.throwAnim.t > 0.45) this.throwAnim = null; }
    if (this.gesture) { this.gesture.t += dt; const k = this.gesture.t / this.gesture.dur; ps.push(scalePose(MOVES[this.gesture.kind], Math.min(1, Math.sin(Math.min(1, k) * Math.PI) * 5))); if (k >= 1) this.gesture = null; }
    const lp = this.patra.leaf.pose(dt); if (lp) ps.push(lp);          // the palm leaf in his hands (src/ui/patra_leaf.js)
    if (this.debugPose) { ps.length = 0; ps.push(this.debugPose); }
    wearRiding(rig, seat && seat.saddle, seat && MOVES[seat.pose].legs);          // his long clothes over the saddle, or as they were
    if (ps.length) applyPose(rig, obj, addPoses(...ps), { blade: this.weapons.handMesh() });
    if (seat && seat.saddle) swayRiding(rig, this.state.speed, performance.now() / 1000);
    this.weapons.orientShield(obj, this.melee.blocking); this.weapons.follow();
  }

  // beaten to 0 when he plays alone: out of the saddle or off the car (mount.js fallOff), and he lies on the ground till he
  // gets up (tactics.js getUp) or the mission's fail card is answered; put somewhere else meanwhile (Retry), he stands there
  beaten(dt) {
    const g = this.game; if (!g || (g.sabha && g.sabha.on)) return;
    const F = this.fell || (this.fell = { ownK: 0, at: this.state.pos.clone() }), at = this.state.pos;
    const down = g.sys.heroHp <= 0 && !g.coldFight && !(this.fair && (this.fair.down || this.fair.on()));
    if (down && (this.mount.riding || this.mount.driving)) this.mount.fallOff();
    if (!down && F.ownK && F.at.distanceTo(at) > 3) F.ownK = 1e-6;
    F.at.copy(at); if (!down && !F.ownK) return;
    heroFall(F, this, down, dt); if (F.ownK > 0.12) this.melee.flinch = Math.max(this.melee.flinch, 0.1);
  }

  // ======================================================================= after the mission and the people (main.js)
  update(dt, real = dt) {
    if (!this.ready) return;
    const g = this.game;
    this.melee.update(dt, this.input);
    this.bow.update(dt, real);
    this.satchel.update(dt); this.carry.update(dt); this.social.update(dt); this.rides.update(dt);
    if (g && g.economy) g.economy.update(dt);
    if (g && g.curio) g.curio.update(dt);
    if (g && g.mystery) g.mystery.update(dt);       // strange things (mystery.js)
    if (g && g.guide) g.guide.update(dt);           // the wind, the birds, the smoke, the clues (guide.js)
    if (g && g.sabha) g.sabha.update(dt);           // playing together: the others, the server's word (net/sabha_play.js)
    this.acts.update(dt);
    this.tactics.safe('frame', () => { this.tactics.frame(dt); this.tactics.pose(); });       // the fight's signs, auto-draw, the foes' bodies (tactics.js)
    this.melee.posePeople(); this.social.poseDt = real; this.social.pose(); this.acts.posePeople();
    if (this.fair) this.fair.update(dt);
    this.beaten(dt); if (this.bear.on && g && g.sys.heroHp <= 0) this.bear.lay(); this.bear.follow(dt);
    // the noise of the hero's feet (doc 08 C8.2): a watcher who hears a sprint or a run turns to look
    if (g && this.moves.noise >= 12) for (const w of g.stealthWatchers().keys()) { const d = g.sceneOf(w.pos).distanceTo(this.state.pos); if (d < this.moves.noise && !w.faceTarget) { w.faceTarget = g.heroF0(); w.lookAtNoise = performance.now() + 2500; } }
    if (g) for (const w of g.stealthWatchers().keys()) if (w.lookAtNoise && performance.now() > w.lookAtNoise) { w.faceTarget = null; w.lookAtNoise = 0; }
    this.ui.update(dt, real);
    this.patra.update(dt);
  }

  // ======================================================================= hooks for the automatic test (test_controls.mjs)
  testApi() {
    const h = this;
    const r1 = (v) => Math.round(v * 10) / 10;
    const api = {
      patra: h.patra.testApi(), padNav: () => h.padNav.state(), leaf: () => h.patra.leaf.state(),
      state: () => ({ ctx: h.ctxNow, mode: h.moves.mode, speed: r1(h.state.speed), bala: r1(h.moves.bala), crouch: h.moves.crouch, swim: h.moves.swim, wade: h.moves.wade, air: h.moves.air, action: h.moves.action && h.moves.action.kind,
        y: r1(h.state.pos.y * 10) / 10, hp: r1(h.hp()), dhyana: r1(h.bow.dhyana), focus: h.bow.focus, marks: h.bow.marks.length, aiming: h.bow.aiming, draw: r1(h.bow.draw), arrows: h.weapons.arrows, shots: h.bow.shots,
        weapon: h.weapons.current, selected: h.weapons.selected, drawn: h.weapons.drawn, shield: h.weapons.shieldOn, shieldOff: h.weapons.shieldOff(), back: h.weapons.back, horseCarries: h.weapons.horseCarries.slice(),
        lock: h.melee.lock ? h.melee.lock.name() || h.melee.lock.id : null, attack: h.melee.attack && h.melee.attack.move, blocking: h.melee.blocking, dodge: !!h.melee.dodge, melee: h.melee.log.slice(-12),
        wheel: h.wheelOpen, satchel: h.satchelOpen, timeScale: h.timeScale, menu: h.social.menu ? h.social.menu.list.slice() : null, talkLog: h.social.log.slice(-8), line: h.social.lastLine || null,
        mount: h.mount.state(), held: h.carry.held ? h.carry.held.kind : null, things: h.carry.things.length, carryLog: h.carry.log.slice(-6), items: Object.fromEntries(h.satchel.items().map((x) => [x.id, x.n])),
        context: h.contextAction(), counts: { ...h.counts }, dharma: h.dharma(), toast: h.lastToast || null, clip: h.clipNow, device: h.input.device, spars: [...h.melee.spars.values()].map((s) => ({ name: s.actor.name(), hp: Math.round(s.hp), phase: s.phase, over: s.over })) }),
      // places to try things: the nearest rope fence of the school (stand 1.5 m before it, facing it), deep water, a person
      fenceSpot: () => {
        const p = h.state.pos; let best = null, bd = 1e9;
        for (const e of h.world.tiles.values()) for (const run of e.place.dressFences || []) for (let i = 0; i < run.length - 1; i++) {
          const ox = e.group.position.x, oz = e.group.position.z; const a = V(ox + run[i][0], 0, oz - run[i][1]), b = V(ox + run[i + 1][0], 0, oz - run[i + 1][1]);
          const mid = a.clone().lerp(b, 0.5); const d = mid.distanceTo(V(p.x, 0, p.z)); if (d < bd) { bd = d; best = { a, b, mid }; }
        }
        if (!best) return null;
        const along = best.b.clone().sub(best.a).normalize(); const n = V(-along.z, 0, along.x);
        const from = best.mid.clone().addScaledVector(n, 1.0); const gy = h.world.heightAt(from, false); from.y = gy ?? 0;
        const km = h.world.toWorldKm(from); const deg = (Math.atan2(-n.x, n.z) * 180 / Math.PI);
        return { x_km: km.x, y_km: km.y, faceYaw: Math.atan2(-n.x, -n.z), side: n.dot(V(p.x, 0, p.z).sub(best.mid)) > 0 ? 1 : -1, deg };
      },
      sideOfFence: () => {
        const p = h.state.pos; let best = null, bd = 1e9;
        for (const e of h.world.tiles.values()) for (const run of e.place.dressFences || []) for (let i = 0; i < run.length - 1; i++) {
          const ox = e.group.position.x, oz = e.group.position.z; const a = V(ox + run[i][0], 0, oz - run[i][1]), b = V(ox + run[i + 1][0], 0, oz - run[i + 1][1]);
          const mid = a.clone().lerp(b, 0.5); const d = mid.distanceTo(V(p.x, 0, p.z)); if (d < bd) { bd = d; best = { a, b, mid }; }
        }
        if (!best) return 0; const along = best.b.clone().sub(best.a).normalize(); const n = V(-along.z, 0, along.x); return Math.sign(n.dot(V(p.x, 0, p.z).sub(best.mid)));
      },
      faceYaw: (yaw) => { h.state.yaw = h.state.camYaw = yaw; },
      waterSpot: (x0, y0, r = 0.25) => {
        let best = null;
        for (let dx = -r; dx <= r; dx += 0.004) for (let dy = -r; dy <= r; dy += 0.004) { const hh = h.c.heightAtKm(x0 + dx, y0 + dy); if (hh !== null && hh < WATER_Y - 1.6) { const d = Math.hypot(dx, dy); if (!best || d < best.d) best = { x_km: x0 + dx, y_km: y0 + dy, d, h: hh }; } }
        return best;
      },
      // (a soldier of tactics.js: 90 prana, five cuts of the sword; a light, a heavy and a kick leave him standing)
      spawnFoe: (dist = 4, model = 'soldier') => {
        const g = h.game; if (!g) return null;
        const at = h.state.pos.clone().addScaledVector(V(Math.sin(h.state.yaw), 0, Math.cos(h.state.yaw)), dist);
        const id = g.spawnNpc({ npcId: null, model, localId: 'test_bandit', entityId: 'test_bandit_' + (g.nextId), location: null });
        const n = g.npcs.get(id); n.pos.copy(at.sub(g.root.position)); n.obj.position.copy(n.pos); n.task = 'fight_player'; n.hp = 100;
        return id;
      },
      foeHp: () => { const g = h.game; return g ? [...g.npcs.values()].filter((n) => n.task === 'fight_player' || n.down).map((n) => ({ id: n.id, hp: Math.round(n.hp ?? 100), down: !!n.down, dist: Math.round(g.sceneOf(n.pos).distanceTo(h.state.pos) * 10) / 10 })) : []; },
      walkers: () => h.walkers().map((n) => { const a = h.actorFor('walker', n); const p = a.pos(V()); return { name: a.name(), dist: r1(p.distanceTo(h.state.pos)), sitting: !!n.sitting }; }),
      goToWalker: (i = 0, dist = 1.5) => {
        const list = h.walkers().filter((n) => !n.sitting); const n = list[i % list.length]; if (!n) return null;
        const a = h.actorFor('walker', n); const p = a.pos(V()); const away = h.state.pos.clone().sub(p).setY(0); if (away.lengthSq() < 1e-4) away.set(1, 0, 0);
        // the side of him where he is the nearest one (his group stands close round him: the talk, a blow, goes to him)
        const base = Math.atan2(away.x, away.z); let q = null, best = -1e9;
        for (let k = 0; k < 8; k++) {
          const ang = base + k * Math.PI / 4; const c = h.freeSpot(p.clone().add(V(Math.sin(ang) * dist, 0, Math.cos(ang) * dist)), 1, 0.3);
          let other = 9; for (const b of h.actorsNear(c, 4)) if (b.id !== a.id && !b.down) other = Math.min(other, b.pos(V()).distanceTo(c));
          const margin = other - c.distanceTo(p); if (margin > best + 0.05) { best = margin; q = c; }
          if (margin > 1.2) break;
        }
        h.state.pos.copy(q); h.state.yaw = h.state.camYaw = Math.atan2(p.x - q.x, p.z - q.z);
        return a.name();
      },
      stones: () => h.carry.things.map((t) => ({ kind: t.kind, dist: r1(t.pos.distanceTo(h.state.pos)) })),
      nextTo: (what, d = 1.6) => {
        const x = what === 'horse' ? h.mount.horse : h.mount.chariot; if (!x) return false;
        const side = new THREE.Vector3(Math.cos(x.yaw), 0, -Math.sin(x.yaw));
        h.state.pos.copy(h.freeSpot(x.pos.clone().addScaledVector(side, d), 1.5, 0.3)); return true;
      },
      emitVehicle: (id) => { const g = h.game; if (g) g.bus.emit('PlayerVehicleChanged', { vehicle: id }); return !!g; },
      goToThing: (kind = 'stone') => { const t = h.carry.things.find((x) => x.kind === kind); if (!t) return false; const q = t.pos.clone().add(V(0.6, 0, 0)); const p = h.state.pos.copy(h.freeSpot(q, 1, 0.2)); h.state.yaw = Math.atan2(t.pos.x - p.x, t.pos.z - p.z); return true; },
      hurt: (n) => h.hurt(n), heal: (n) => h.heal(n), setBala: (n) => { h.moves.bala = n; }, setDhyana: (n) => { h.bow.dhyana = n; },
      give: (id, n = 1) => h.satchel.give(id, n),
      screenOf: (what) => {
        let p = null;
        if (what === 'lock' && h.melee.lock) p = h.melee.lock.head(V());
        else if (what === 'lockChest' && h.melee.lock && h.game) { const n = h.melee.lock.ref; p = h.game.sceneOf(n.pos).add(V(0, 1.35, 0)); }
        else if (what === 'straw' && h.game) p = h.game.sceneOf(h.game.straw[0].pos).add(V(0, 1.25, 0));
        else if (what && what.startsWith('straw') && h.game) p = h.game.sceneOf(h.game.straw[Number(what.slice(5))].pos).add(V(0, 1.25, 0));
        if (!p) return null; p.project(h.camera); return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight };
      },
      rides: h.rides.testApi(), elephant: h.elephants.testApi(),
      tactics: () => h.tactics.info(),
      talk: h.social.testApi(), fair: () => (h.fair ? h.fair.state() : null),
      _h: h,
    };
    // the deeds' state and places to try them (acts.js)
    const st = api.state; api.state = () => ({ ...st(), ...h.acts.info(), wheel: h.wheelOpen || h.acts.wheel.open });   // wheel: the weapon wheel or the gesture wheel (acts' own would hide the weapon wheel)
    return Object.assign(api, h.acts.testApi());
  }
}
function lerpAngle(a, b, k) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; }
