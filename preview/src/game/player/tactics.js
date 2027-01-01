// How the foes fight (the owner's wave-8 ask: "hard, fair and interesting on a phone").  Every mission foe with the
// fight_player task (systems.js npcTask) is driven here instead of the old "run up and tap every 1.8 s":
//   - kinds: bandit (quick, dodges, runs when it goes badly), soldier (shield: blocks, steady), champion (named men,
//     the mace: parries and counters, long combos, a heavy blow light strikes cannot stop), archer (keeps his distance,
//     moves off when the hero comes, aims with a sign and looses a real arrow), rider (on a horse: charges through,
//     turns wide, open while he turns; gets down when hurt), beast (lunges, no guard);
//   - a director: foes take turns (attack tokens), the rest circle the hero on slots that flank him; when he reels
//     they pile on; archers and riders have their own turns;
//   - telegraphs: a gold sign that fills for a light blow (block or parry it), a red one for a heavy blow (roll), a red
//     ring for an aimed arrow or a charge, a gold star when a foe is open (after a heavy blow, a broken guard, a
//     stagger: hit him now); off-screen threats show as arrows at the screen's edge;
//   - the band: a leader (a champion, a named chief, or the first of three or more, with a small flag on his back)
//     whose fall makes the rest waver or run; a foe who sees the hero first calls the others (cut him down before he
//     shouts); wounded men fall back for a while; a body that stands for more men steps back before the next comes;
//   - the hero's side: hit-stop, a gold flash on a parry, the foe's stagger and poise, and on touch and gamepad the
//     main weapon drawn by itself when a fight starts (sheathed again after it);
//   - Settings > Difficulty (Easy / Normal / Hard): turns, wind-up time, reaction time, numbers at once, damage,
//     guard and dodge, help radius, how far foes see, how archers lead the hero; health only a little.
// The cold open's fight (ui/coldfight.js) keeps its own simple model.  The mission robot (autopilot.js) strikes
// through systems.strike and takes a third of the damage.  ?diff=easy|normal|hard sets the difficulty for a test page.
import { inTopBand } from '../../ui/labelzone.js';
import * as THREE from 'three';
import { softer, lostHere } from '../mercy.js';
import { MOVES, track, applyPose, addPoses, scalePose, skipped } from './body.js';
import { makeWeaponMesh, WEAPONS } from './weapons.js';
import { holdMesh } from '../../render/held.js';
import { arrowMesh } from '../archery.js';
import { foeKind, isLeader } from './foe_kind.js';      // what a foe is, by the words of his name
import { loadHorse, makeHorse, animateHorse } from './mount.js';
import { onCar, driveCar, shadow, carLook, giveWay, heroBody, middle, passAt, peace } from './foe_car.js';
import { SHAPE } from '../solid_bodies.js';
import { roleOf } from '../acting_rules.js';
import { saddleOf, sitOn, sitHeight, wearRiding, swayRiding } from './riding.js';
import { hintFits } from './tactics_words.js';
import { wallBetween, lineBlocked } from './sight.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v) => V(v.x, 0, v.z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
// the fight's own clock: game seconds (a game slowed by the weapon wheel, dhyana or ?timescale keeps every window of
// the fight as long in play: an open foe, a call, a pause), advanced by tick()
let CLOCK = 0;
const now = () => CLOCK;
const rnd = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---- the kinds (health as doc 08 C14.1 on Normal: bandit 70, swordsman 90, archer 60, horseman 90; a champion 200, less
// than the doc's graded warrior of 300 for the preview's short fights): health, speed, damage of a light / heavy blow (prana; the hero has 100), the chance of a heavy blow,
// combo length, guard / dodge / parry, poise (what it takes to stagger him), the weapon he holds, how likely he runs
// when the leader falls, the share of health at which he falls back, reach (m)
export const KINDS = {
  bandit: { hp: 70, speed: 3.4, light: 6, heavy: 14, pHeavy: 0.2, combo: [1, 2], block: 0.1, dodge: 0.35, parry: 0, poise: 40, armor: false, weapon: 'sword', flee: 0.75, retreatAt: 0.35, reach: 1.8 },
  soldier: { hp: 90, speed: 3.0, light: 8, heavy: 18, pHeavy: 0.3, combo: [1, 2], block: 0.45, dodge: 0.1, parry: 0, poise: 70, armor: false, weapon: 'sword', shield: true, flee: 0.35, retreatAt: 0.3, reach: 1.9 },
  champion: { hp: 200, speed: 3.2, light: 10, heavy: 24, pHeavy: 0.4, combo: [2, 3], block: 0.35, dodge: 0.1, parry: 0.3, poise: 120, armor: true, weapon: 'mace', flee: 0, retreatAt: 0, reach: 2.1 },
  archer: { hp: 60, speed: 3.4, light: 5, heavy: 0, pHeavy: 0, combo: [1, 1], block: 0, dodge: 0.4, parry: 0, poise: 30, armor: false, weapon: 'bow', arrow: 9, flee: 0.8, retreatAt: 0.4, reach: 1.7, range: [9, 16] },
  rider: { hp: 90, speed: 3.0, light: 8, heavy: 16, charge: 14, pHeavy: 0.25, combo: [1, 2], block: 0.2, dodge: 0.1, parry: 0, poise: 80, armor: false, weapon: 'spear', flee: 0.5, retreatAt: 0, reach: 2.2 },
  beast: { hp: 80, speed: 4.2, light: 8, heavy: 15, pHeavy: 0.35, combo: [1, 1], block: 0, dodge: 0.3, parry: 0, poise: 50, armor: false, weapon: null, flee: 0, retreatAt: 0.25, reach: 1.7 },
};
// robbers and thugs by the story: chapters 1-3 as above; 4-9 hired men who mean it (two of them took 7 of 100 prana);
// 10-18 men who ran from an army, with its arms and its training
const BANDITS = [KINDS.bandit, { ...KINDS.bandit, hp: 80, light: 9, heavy: 19, pHeavy: 0.28, block: 0.18, poise: 48, flee: 0.55, retreatAt: 0.3 }, { ...KINDS.bandit, hp: 90, light: 9, heavy: 20, pHeavy: 0.3, block: 0.25, poise: 55, flee: 0.45, retreatAt: 0.25 }];
// the boar of the first hunt: his tusks are felt (he took 8 from a hero of 100, and nobody stepped aside for him)
const BOAR = { ...KINDS.beast, light: 11, heavy: 22, pHeavy: 0.45 };
// ---- the difficulty (Settings > Difficulty: katha / yoddha / maharathi)
export const DIFF = {
  easy: { attackers: 1, archers: 1, riders: 1, maxEngaged: 3, windup: 1.0, heavyWindup: 1.4, aim: 1.6, open: 1.4, gap: [2.2, 3.4], dmg: 0.6, hp: 0.85, react: 0.42, block: 0.5, dodge: 0.5,
    sight: 18, sneakSight: 6, stall: 6, extraHp: 0.35, extraDmg: 0.6, felledHeal: 12, help: 12, callT: 1.4, learn: 2, flank: 0, frontOnly: true, combo: 0, lead: 0, charge: 6.5, flee: 1.2, waver: 4, pile: false, retreatT: 4 },
  normal: { attackers: 2, archers: 2, riders: 1, maxEngaged: 5, windup: 0.72, heavyWindup: 1.05, aim: 1.15, open: 1.0, gap: [1.3, 2.4], dmg: 1.0, hp: 1.0, react: 0.24, block: 1.0, dodge: 1.0,
    sight: 28, sneakSight: 9, stall: 4, extraHp: 0.45, extraDmg: 0.75, felledHeal: 6, help: 22, callT: 1.0, learn: 1, flank: 0.5, frontOnly: false, combo: 1, lead: 0.4, charge: 8, flee: 1, waver: 3, pile: true, retreatT: 3 },
  hard: { attackers: 3, archers: 3, riders: 2, maxEngaged: 8, windup: 0.5, heavyWindup: 0.82, aim: 0.8, open: 0.7, gap: [0.7, 1.4], dmg: 1.45, hp: 1.15, react: 0.12, block: 1.4, dodge: 1.4,
    sight: 40, sneakSight: 12, stall: 2.5, extraHp: 0.6, extraDmg: 1.0, felledHeal: 2, help: 36, callT: 0.7, learn: 0, flank: 1, frontOnly: false, combo: 1, lead: 0.85, charge: 9.5, flee: 0.6, waver: 1.8, pile: true, retreatT: 2 },
};
const FROM_SETTING = { katha: 'easy', yoddha: 'normal', maharathi: 'hard', easy: 'easy', normal: 'normal', hard: 'hard' };
export function difficulty() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('diff') : null;
  if (q && FROM_SETTING[q]) return FROM_SETTING[q];
  const b = typeof document !== 'undefined' ? document.body.dataset.difficulty : null;
  return FROM_SETTING[b] || 'normal';
}
// threats seen at the edge of the screen: within these metres
const EDGE_M = { light: 7, heavy: 8, arrow: 30, charge: 24 };
const WARN_CSS = `
#foe-warn { position: fixed; inset: 0; pointer-events: none; z-index: 4; }
#foe-warn .fw { position: absolute; left: 0; top: 0; width: 30px; height: 30px; margin: -15px 0 0 -15px; border-radius: 50%; display: none; color: #fff;
  font: 800 17px/30px system-ui, sans-serif; text-align: center; text-shadow: 0 1px 2px #000; --k: 0; --c: #f0b429;
  background: conic-gradient(var(--c) calc(var(--k) * 1turn), rgba(10,6,3,0.45) 0); box-shadow: 0 0 0 2px var(--c), 0 0 12px var(--c); }
#foe-warn .fw.heavy { width: 38px; height: 38px; margin: -19px 0 0 -19px; line-height: 38px; border-radius: 8px; --c: #e8402a; font-size: 19px; }
#foe-warn .fw.arrow, #foe-warn .fw.charge { --c: #e8402a; }
#foe-warn .fw.open { --c: #ffe27a; background: rgba(60,40,0,0.55); animation: fwpulse 0.35s infinite alternate; }
#foe-warn .fw.call { --c: #c9b896; background: rgba(10,6,3,0.5); }
#foe-warn .fw.lead { width: 16px; height: 16px; margin: -8px 0 0 -8px; font-size: 11px; line-height: 16px; --c: #b5541c; background: #b5541c; box-shadow: 0 0 0 1px #f3d08a; }
#foe-warn .fwe { position: absolute; left: 0; top: 0; width: 0; height: 0; display: none; border-left: 13px solid transparent; border-right: 13px solid transparent;
  border-bottom: 24px solid #e8402a; filter: drop-shadow(0 0 6px rgba(232,64,42,0.9)); transform-origin: 50% 60%; }
#foe-warn .fwe.light { border-bottom-color: #f0b429; filter: drop-shadow(0 0 6px rgba(240,180,41,0.9)); }
#foe-warn .fws { position: absolute; left: 0; top: 0; display: none; transform: translate(-50%, -100%); background: rgba(12,9,6,0.82); color: #f3e6c8;
  border: 1px solid rgba(217,164,65,0.55); border-radius: 10px; padding: 2px 8px; font: 600 13px/1.3 system-ui, "Noto Sans Devanagari", sans-serif; white-space: nowrap; }
#foe-warn .fw-flash { position: fixed; inset: 0; opacity: 0; transition: opacity 0.3s; background: radial-gradient(ellipse at center, rgba(255,226,122,0) 42%, rgba(255,206,80,0.6)); }
#foe-warn .fw-flash.on { opacity: 1; transition: none; }
#foe-warn .fw-flash.block { background: radial-gradient(ellipse at center, rgba(255,255,255,0) 55%, rgba(230,230,230,0.35)); }
@keyframes fwpulse { from { transform: scale(0.9); } to { transform: scale(1.15); } }
body.calm #foe-warn .fw-flash { display: none; }
body.ui-on #foe-warn { visibility: hidden; }
`;
const ICON = { light: '!', heavy: '!!', arrow: '➶', charge: '»', open: '✦', call: '…', lead: '⚑' };

// a small bow (archers) and a leader's flag on the back, made once and shared
let BOW_G = null, FLAG = null;
function bowMesh() {
  if (!BOW_G) { BOW_G = new THREE.TorusGeometry(0.55, 0.014, 4, 14, Math.PI * 0.75); BOW_G.rotateZ(Math.PI / 2 - Math.PI * 0.375); }
  const m = new THREE.Mesh(BOW_G, new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.7 })); m.name = 'foe_bow'; return m;
}
function flagMesh() {
  if (!FLAG) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 5), new THREE.MeshStandardMaterial({ color: 0x3e2a18 })); pole.position.y = 0.55; g.add(pole);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.1, 0, 0, 0.78, 0, 0, 0.94, -0.42], 3)); tri.computeVertexNormals();
    const cloth = new THREE.Mesh(tri, new THREE.MeshStandardMaterial({ color: 0xb5541c, side: THREE.DoubleSide, roughness: 0.9 })); g.add(cloth);
    FLAG = g;
  }
  const f = FLAG.clone(); f.name = 'foe_flag'; return f;
}
const WCACHE = {};
function weaponFor(id) { if (!id) return null; if (id === 'bow') return bowMesh(); if (!WCACHE[id]) WCACHE[id] = makeWeaponMesh(id); return WCACHE[id] ? holdMesh(WCACHE[id].clone()) : null; }
// a bow drawn: the left arm out toward the hero, the right hand back at the chin
const AIM = { armL: [-0.05, 0.12, 1, -0.02, 0.1, 1, 1], armR: [0.85, 0.12, 0.35, -0.85, 0.15, 0.3, 1], spine: [-0.45, 0, 0] };
const HOLD_BOW = { armL: [-0.25, -0.8, 0.4, -0.1, -0.2, 1, 0.8] };
const SHIELD_UP = { armL: [-0.15, -0.3, 0.95, 0.75, 0.45, 0.45, 1] };
const LANCE = { armR: [0.25, -0.6, 0.6, 0, 0, 1, 1], blade: [0, -0.08, 1, 1] };

const MANY = { hp: [1, 1.25, 1.6], dmg: [1, 1.15, 1.2] };      // the rank and file of a group (extraHp, extraDmg) in chapters 1-3, 4-9, 10-18: ch17's four bandits took 6 of 100 prana
// a battle from the chariot (fromCar): m they shoot from, part of his way over the flight they aim ahead, m their arrows stray at 10 m, s more
// between two arrows (or two blows) of a man, s at its beginning with no blow (he has to get the horses going), part of an arrow the rail of the car lets through,
// m/s from which a man on foot cannot strike him any more
const CAR_BOW = [16, 60], CAR_LEAD = 0.9, CAR_STRAY = 0.32, CAR_PAUSE = 8, CAR_START = 5, CAR_RAIL = 0.5, CAR_PAST = 3;
const WAVE_PAUSE = 5, WAVE_OFF = 16;      // s from the last of a wave to the next one, m at which it waits (waveOver)
const RIDERS_PAUSE = 6;      // s between two charges of three riders or more (chargePause)
const PAUSE = [1, 0.7, 0.5];      // a foe's pause between his blows: chapters 1-3, 4-9, 10-18 (tier() below); on Hard, whose pause is short already, it stays whole
const HARD_DMG = [1, 0.9, 0.78];      // Hard's blows (1.45) with the late chapters' heavier foes: dead in 7 to 30 s in chapter 14, 0 of 5 won
export class Tactics {
  constructor(h) {
    this.h = h;
    this.arrows = []; this.horses = []; this.bands = new Map();
    this.stopUntil = 0; this.log = []; this.counts = { arrows: 0, arrowHits: 0, charges: 0, calls: 0, fled: 0, wavered: 0, parried: 0, blocked: 0, dodged: 0, opens: 0, retreats: 0 };
    this.autoDrawn = null; this.calmT = 0; this.el = null; this.uiT = 0; this.maxTokens = 0;
    this.diff = difficulty();
  }
  get g() { return this.h.game; }
  // a fault here never stops the game's loop: it is written once to the console (the tests read it) and the foe falls
  // back to the old simple fight for that step
  safe(where, fn) {
    try { return fn(); } catch (e) {
      const k = where + ':' + (e && e.message); this.faults = this.faults || new Set();
      if (!this.faults.has(k)) { this.faults.add(k); console.error('tactics ' + where + ': ' + (e && e.stack || e)); }
      return false;
    }
  }
  get D() { return DIFF[this.diff] || DIFF.normal; }
  say(n, key, secs = 1.6) { const v = this.h.w(key); const t = Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v; n.tac.say = { text: t, until: now() + secs }; }
  // a first-time hint (once a save), one at a time: one that would cover another waits for a later fight
  hint(key, secs = 4.5) {
    const g = this.g; if (!g || !g.hud || (g.inputLocked && g.inputLocked()) || now() < (this.hintUntil || 0)) return;
    if (!hintFits(key, this.h.ctxNow)) return;          // no button for it now: not said, and not used up
    if (g.hud.hintOnce && !g.hud.hintOnce('hint.' + key)) return;
    g.hud.showHint(this.h.w(key), secs); this.hintUntil = now() + secs + 0.5; this.log.push('hint ' + key);
  }
  clock() { return CLOCK; }
  stop(secs) { this.counts.stops = (this.counts.stops || 0) + 1; this.stopUntil = Math.max(this.stopUntil, performance.now() + secs * 1000); }
  // the hero's time scale this frame: a hit-stop holds the world for a few hundredths of a second
  slow() { return performance.now() < this.stopUntil ? 0.06 : 1; }

  // ---------------------------------------------------------------- who is who
  kindOf(n) {
    // (what his ids and his model say: foe_kind.js; else who he is)
    const says = foeKind(n.npcId, n.localId, n.group, n.model, n.id); if (says && says !== 'soldier') return says;
    const sys = this.g && this.g.sys; const id = (n.npcId || '').replace(/^npc_/, '');
    if (sys && sys.roster && id && sys.roster.has(id) && !/^(a|s|o|x|w)_/.test(id)) return 'champion';     // a named man of the epic
    if (says) return says;
    return 'bandit';
  }
  init(n) {
    const bare = !!(this.h.fair && this.h.fair.empty && this.h.fair.empty(n)); let kind = this.kindOf(n); if (bare && kind === 'archer') kind = 'bandit';          // (fists only, fair_fight.js: a hunter without his bow is a man with two fists)
    let K = kind === 'bandit' ? BANDITS[this.tier()] : kind === 'beast' && /boar/.test(n.npcId || n.model || '') ? BOAR : KINDS[kind]; if (bare && K.weapon) { n.unarmed = true; K = { ...K, weapon: 'fists', shield: false }; } const D = this.D;
    const own = this.h.fair && this.h.fair.numbers ? this.h.fair.numbers(n) : {}; if (own.men_hp || own.men_poise) K = { ...K, hp: own.men_hp || K.hp, poise: own.men_poise || K.poise };
    // health: the kind's (a 100 nobody set is the old default); a number a system set (an encounter's 60) is kept
    const base = n.hp == null || (n.hp === 100 && !n.hurt) ? K.hp : n.hp;
    // a body that stands for several men of a group (a battle: "stop the spearmen (4)" with one body): the rank and
    // file of a battle, felled in two or three blows each (Easy 0.35, Normal 0.45, Hard 0.6 of a man's health); their
    // blows weaker too; never a named champion
    const extra = kind !== 'champion' && (!!n.extraFor || this.standsForMany(n));      // (extraFor: the men mission_twists.js sends beside such a body)
    n.maxHp = Math.round(base * D.hp * (extra ? Math.min(0.75, D.extraHp * MANY.hp[this.tier()]) : 1)); if (n.hp == null || n.hp === 100 || !n.hurt) n.hp = n.maxHp;
    const T = n.tac = { kind, K, state: 'idle', t: 0, cd: rnd(0.3, 1.2), token: false, engaged: false, alerted: false, poise: K.poise, hits: 0, slotA: null,
      band: n.group || n.localId || n.hostileFor || 'all', openUntil: 0, warn: null, warnK: 0, say: null, mounted: false, retreated: false, waitT: 0, combo: 0, heavy: false, extra };
    this.dress(n);
    this.log.push(`init ${n.id} ${kind} hp ${n.hp}`);
    return T;
  }
  // one body of a defeat objective that counts more men than it has bodies (systems.damage gets him up as the next)
  standsForMany(n) {
    if (n.standsFor > 1) return true; if (n.oneMan) return false; const sys = this.g && this.g.sys; if (!sys || !sys.activeDefeat) return false;
    const o = sys.activeDefeat().find((x) => sys.defeatEntities(x.def).includes(n));
    return !!(o && (o.def.count || 1) > sys.defeatEntities(o.def).length);
  }
  // the hero's side fights round him (the armies of army.js in a clash, or his own men near him): they take some of
  // the foes' turns
  // the story's pressure: the later the chapter, the harder its fights (by how they fight, not by health or blows):
  // chapters 1-3 as set, 4-9 shorter pauses, 10-18 shorter pauses still, and beside allies no striker less; a felled man's breath
  // half from chapter 4 on.  Free roam, side stories and a brawl nobody dies in (fair_fight.js): as chapters 1-3.
  // Hard has its three strikers in every chapter: five at once left no answer (ch14: 0 of 5 won, down after 9 to 23 s)
  tier() {
    const g = this.g, id = g && g.runner && g.runner.ctx && g.runner.ctx.def.id; if (this.h.fair && this.h.fair.on()) return 0; const m = id && /^ch(\d+)/.exec(id);
    const n = m ? Number(m[1]) : 0; return n >= 10 ? 2 : n >= 4 ? 1 : 0;
  }
  battle() {
    const g = this.g, a = g && g.army;
    if (a && a.on && ['clash', 'push', 'hold', 'fall_back'].includes(a.state)) return true;
    const hero = g.heroF0();
    let n = 0; for (const m of g.npcs.values()) if (!m.down && !m.gone && (m.task === 'follow_player' || m.escort || m.ally) && flat(m.pos).distanceTo(flat(hero)) < 15) n++;
    return n >= 2;
  }
  dress(n) {
    const T = n.tac; if (!n.rig || T.dressed) return; T.dressed = true; T.dressedRig = n.rig; if (T.K.weapon === 'sword' && !T.K.shield && roleOf(n.model, n.localId, n.npcId).mount === 'chariot') T.K = { ...T.K, weapon: 'spear' };          // (from a car a sword reaches nobody)
    const B = n.rig.bones; const hand = B.socket_hand_R || B['DEF-hand.R'], handL = B.socket_hand_L || B['DEF-hand.L'];
    const put = (bone, mesh, rot) => { if (!bone || !mesh) return null; bone.add(mesh); mesh.rotation.set(...rot); bone.updateWorldMatrix(true, false); const s = bone.getWorldScale(V()); mesh.scale.setScalar(1 / Math.max(1e-3, s.x)); return mesh; };
    if (T.K.weapon === 'bow') T.bow = put(handL, weaponFor('bow'), [0, 0, 0]);
    else if (T.K.weapon && T.K.weapon !== 'fists') T.blade = put(hand, weaponFor(T.K.weapon), [0, 0, -Math.PI / 2]);
    if (T.K.shield) T.shield = put(handL, weaponFor('shield'), [0, 0, 0]);
    if (T.kind === 'rider' && !T.horseAsked) this.mountUp(n);
  }
  async mountUp(n) {
    const T = n.tac; T.horseAsked = true;
    try {
      const H = makeHorse(await loadHorse(this.h.base, this.h.world));
      if (n.gone || n.down || !n.rig) return;
      n.obj.add(H.o); T.horse = H; T.mounted = true; T.sd = saddleOf(H.o); H.o.position.z = -T.sd.S.z; T.lift = T.sd.S.top - sitHeight(n.rig); this.release(n); T.state = 'ride';
      this.horses.push({ H, n });
    } catch (e) { this.log.push('no horse ' + (e && e.message)); }
  }
  dismount(n) {
    const T = n.tac, g = this.g; if (!T.mounted || !T.horse) return;
    T.mounted = false; const H = T.horse; T.horse = null;
    // the horse is left standing where he got down (in the mission's frame)
    n.obj.remove(H.o); H.o.position.copy(n.pos).add(V(0.9, 0, 0)); H.o.rotation.y = n.yaw; g.root.add(H.o);
    const r = this.horses.find((x) => x.H === H); if (r) r.loose = true;
    if (n.rig) { n.rig.root.position.set(0, -n.rig.footY, 0); wearRiding(n.rig, null); }
    T.state = 'stagger'; T.t = 0.8; this.log.push('dismount ' + n.id);
  }
  // the band of a foe and its leader: a champion, a named chief, else the first of three or more
  bandOf(n) {
    let b = this.bands.get(n.tac.band);
    if (!b) { b = { key: n.tac.band, leader: null, fell: false, calledAt: -99, hinted: false }; this.bands.set(n.tac.band, b); }
    return b;
  }
  // the fight is against one man: he leads nobody (the captain of the valley carried a flag on his back, "The man with the flag leads them")
  alone() { const o = (this.g.sys.activeDefeat && this.g.sys.activeDefeat()) || []; return o.length > 0 && o.every((x) => x.def && x.def.count === 1); }
  pickLeader(b, members) {
    if (b.leader || b.fell || members.length < 2 && this.alone()) return;
    const named = members.find((m) => m.tac.kind === 'champion') || members.find((m) => isLeader(m.npcId, m.localId, m.id));
    const L = named || (members.length >= 3 ? members.find((m) => m.tac.kind === 'soldier') || members.find((m) => m.tac.kind === 'bandit') : null);
    if (!L || (!named && this.h.fair && this.h.fair.rule && this.h.fair.rule())) return;          // (nobody carries a flag into a brawl with fists)
    b.leader = L; L.tac.leader = true;
    if (L.obj) { const f = flagMesh(); f.position.set(-0.12, 1.15, -0.2); L.obj.add(f); L.tac.flag = f; }
    if (L.tac.kind !== 'champion') { L.maxHp = Math.round(L.maxHp * 1.25); L.hp = Math.max(L.hp, L.maxHp); }
    this.log.push(`leader ${b.key} ${L.id} ${L.tac.kind}`);
  }
  // must he go down (a kill the objective counts): he never runs
  mustStay(n) {
    const sys = this.g.sys;
    return n.tac.kind === 'champion' || n.tac.kind === 'beast' || sys.mustCatch(n) || sys.activeDefeat().some((o) => /npc_dead|entity_destroyed/.test(JSON.stringify(o.def.done_when || '')) && sys.defeatEntities(o.def).includes(n));
  }

  // ---------------------------------------------------------------- one foe, one logic step (systems.npcTask)
  drive(n, hero, dt) {
    const g = this.g; if (!g || g.coldFight || !this.h.ready) return false;
    const T = n.tac || this.init(n); const D = this.D, K = T.K;
    if (n.rig && T.dressedRig !== n.rig) { T.dressed = false; this.dress(n); }      // (a new body, game/swap.js: the weapons again)
    T.t -= dt; T.cd -= dt; if (this.fromCar() && T.car !== this.g.sys.rathin.o) { T.car = this.g.sys.rathin.o; T.cd = Math.max(T.cd, CAR_START + Math.random() * 2); }
    const to = flat(hero).sub(flat(n.pos)); const d = to.length(); const dir = d > 1e-3 ? to.clone().divideScalar(d) : V(1, 0, 0);
    T.d = d; T.warn = null;
    if (T.state === 'gone') { n.speed = 0; return true; }
    if (n.waits && !n.hurt) return this.lurk(n, hero, dt);      // (he joins the fight later: mission_twists.js holdBack)
    const heroDown = g.sys.heroHp <= 0;
    // ---- engaging: he sees the hero (less far when the hero sneaks), was struck, or was called
    if (!T.engaged) {
      const crouch = this.h.moves.crouch;
      // (seen: within his sight and not behind a wall, doc 21 C4; heard: a fight or a sprint close by; struck; called)
      const heard = d < 8 && (!!this.h.melee.attack || this.h.moves.mode === 'sprint');
      // (sneaking, he is seen only in front of a man (his eyes: 120 degrees) or right behind him, under 2 m)
      const inView = !crouch || d < 2 || this.facesHero(n, hero) > 0.5;
      const sees = (d < (crouch ? D.sneakSight : D.sight) && inView && this.seesHero(n)) || heard || n.hurt || T.alerted;
      if (!sees && !heroDown && onCar(n) && shadow(this, n, hero, dt, d)) return true;
      if (!sees || heroDown) { n.speed = 0; n.faceTarget = d < D.sight * 1.5 && !crouch ? hero.clone() : null; return true; }
      T.engaged = true; T.engagedAt = now(); this.log.push(`sees ${n.id} ${heard ? 'heard' : n.hurt ? 'hurt' : T.alerted ? 'called' : 'seen'} ${d.toFixed(1)} m${crouch ? ' sneaking' : ''}`);
      const b = this.bandOf(n);
      // the first who sees him calls the others (unless he was struck first, or he is alone)
      if (!n.hurt && now() - b.calledAt > 8 && this.others(n).some((m) => !(m.tac && m.tac.engaged))) { b.calledAt = now(); T.state = 'call'; T.t = D.callT; this.say(n, 't_help', D.callT + 0.6); }
      else this.toCircle(n);
    }
    if (d > 160) { T.engaged = false; T.alerted = false;      // (systems.js brings a fight's far men to 150 m)
      this.release(n); T.state = 'idle'; n.speed = 0; return true; }
    if (onCar(n) && T.state !== 'relieve') return driveCar(this, n, hero, dt, d, dir, now(), heroDown);          // (foe_car.js)
    n.faceTarget = hero.clone();
    if (heroDown) { this.release(n); if (d < 4) g.sys.step(n, flat(n.pos).addScaledVector(dir, -2), dt, 1.4, 0); return true; }
    if (T.mounted) return this.rider(n, hero, dt, d, dir);
    if (this.cutOff(n, d)) { this.release(n); T.state = 'circle'; g.sys.step(n, hero, dt, K.speed, 1.3); return true; }
    switch (T.state) {
      case 'idle': this.toCircle(n); break;
      case 'call':
        T.warn = 'call'; T.warnK = 1 - T.t / D.callT;
        if (T.t <= 0) {
          this.counts.calls++; this.log.push('call ' + n.id);
          for (const m of g.sys.foes()) if (m !== n && m.task === 'fight_player' && flat(m.pos).distanceTo(flat(n.pos)) < D.help) { const MT = m.tac || this.init(m); MT.alerted = true; }
          this.toCircle(n);
        }
        break;
      case 'circle': case 'reserve': this.circle(n, hero, dt, d, dir); break;
      case 'approach': {
        // to his own spot at blow range round the hero (tick spreads the strikers' angles): they stop there, side by
        // side round him, never on top of him or of each other
        const reach = K.reach - 0.25;
        // (his spot behind a wall: the side he was on when his turn came; then from where he stands now, or he went out by the gate again)
        if (T.atkA != null && now() > (T.spotAt || 0)) { T.spotAt = now() + 0.3; if (wallBetween(this.h.wallAhead, this.h.state.pos, g.sceneOf(V(hero.x + Math.sin(T.atkA) * (reach + 0.4), n.pos.y, hero.z + Math.cos(T.atkA) * (reach + 0.4))))) T.atkA = Math.atan2(n.pos.x - hero.x, n.pos.z - hero.z); }
        const a = T.atkA ?? Math.atan2(n.pos.x - hero.x, n.pos.z - hero.z);
        const spot = flat(hero).add(V(Math.sin(a), 0, Math.cos(a)).multiplyScalar(reach - 0.1));
        const off = flat(n.pos).distanceTo(spot);
        if (off > 0.15 && d > 1.2) g.sys.step(n, this.roundTo(n, hero, a, d, reach - 0.1), dt, K.speed * (d > 5 ? 1 : 0.8), 0);
        if (d <= reach + 0.3 && off < 1.2) this.windup(n);
        if (T.t <= -6) { this.release(n); this.toCircle(n); }        // cannot reach him (a wall, a fence): give the turn back
        break;
      }
      case 'windup': {
        const total = T.heavy ? D.heavyWindup : D.windup * (T.combo > 0 ? 0.7 : 1);
        T.warn = T.heavy ? 'heavy' : 'light'; T.warnK = Math.min(1, 1 - T.t / total);
        if (d > K.reach + 0.2) g.sys.step(n, hero, dt, K.speed * 0.6, K.reach - 0.2);       // he steps in as he winds up (to blow range, no closer)
        if (T.t <= 0) this.strike(n, d);
        break;
      }
      case 'strike':
        if (T.t <= 0) {
          if (T.combo > 1) { T.combo--; T.state = 'windup'; T.heavy = false; T.t = D.windup * 0.7; break; }
          T.state = 'recover'; T.t = T.heavy ? D.open : 0.45;
          if (T.heavy) { T.openUntil = now() + D.open; this.counts.opens++; this.hint('t_hint_open', 2.5); }
        }
        break;
      case 'recover': if (T.openUntil > now()) T.warn = 'open'; if (T.t <= 0) { this.release(n); T.cd = rnd(...D.gap) * (this.inBattle && this.tierNow < 2 ? 1.4 : 1) * Math.max(PAUSE[this.tierNow || 0], this.diff === 'hard' ? 1 : 0) + (this.fromCar() ? CAR_PAUSE : 0); this.toCircle(n); } break;
      case 'guard': if (d > 2.6) g.sys.step(n, hero, dt, 1.2, 2.2); if (T.t <= 0) this.toCircle(n); break;
      case 'parry': if (T.t <= 0) this.toCircle(n); break;
      case 'dodge': {
        const k = Math.min(1, dt / Math.max(0.05, T.t + dt));
        const goal = n.pos.clone().addScaledVector(T.dodgeDir, T.dodgeLeft * k); T.dodgeLeft *= 1 - k;
        this.landAt(n, goal); n.speed = 3;
        if (T.t <= 0) this.toCircle(n);
        break;
      }
      case 'stagger':
        if (T.openUntil > now()) T.warn = 'open';
        if (T.t <= 0) {
          if (T.fallBack) { T.fallBack = false; T.retreated = true; T.state = 'retreat'; T.t = D.retreatT; this.counts.retreats++; this.say(n, 't_back', 1.4); }
          else this.toCircle(n);
        }
        break;
      case 'relieve': {
        // a body that stands for more men (systems.damage): he lies a moment, then "the next man" comes in from the side,
        // at least 6 m off (doc 21 C6), at full strength
        n.speed = 0; n.faceTarget = null;
        if (T.t <= 0) {
          if (T.hold) { this.stepAside(n, hero); break; }          // (the next of his wave: wavePause)
          this.landAt(n, this.nextAt(n, hero));
          if (n.obj) n.obj.rotation.z = 0; T.poise = T.K.poise; T.openUntil = 0; this.log.push('next_man ' + n.id); this.toCircle(n);
        }
        break;
      }
      case 'retreat': {
        const away = flat(n.pos).addScaledVector(dir, -4);
        if (d < 9) g.sys.step(n, away, dt, K.speed * 0.75, 0);
        if (T.kind === 'archer' && d > 7 && T.cd <= 0 && this.turnFree('archers', n)) { this.aim(n); break; }
        if (T.t <= 0) this.toCircle(n);
        break;
      }
      case 'waver': {
        if (d < 6) g.sys.step(n, flat(n.pos).addScaledVector(dir, -3), dt, 1.3, 0);
        if (T.t <= 0) this.toCircle(n);
        break;
      }
      case 'flee': {
        n.faceTarget = null;
        g.sys.step(n, flat(n.pos).addScaledVector(dir, -6), dt, K.speed * 1.1, 0);
        if (d > 40 || T.t <= 0) this.fled(n);
        break;
      }
      case 'aim': {
        T.warn = 'arrow'; T.warnK = Math.min(1, 1 - T.t / D.aim);
        if (d < 3.5) { this.release(n); T.state = 'retreat'; T.t = 1.5; break; }          // he came too close: off the draw, away
        if (T.t <= 0) this.loose(n, hero);
        break;
      }
      case 'loosed': if (T.t <= 0) { this.release(n); T.cd = rnd(...D.gap) + (this.fromCar() ? 0.8 + CAR_PAUSE : 0.8); this.toCircle(n); } break;
      default: this.toCircle(n);
    }
    return true;
  }
  others(n) { return this.g.sys.foes().filter((m) => m !== n && m.task === 'fight_player' && (m.tac ? m.tac.band : (m.group || m.localId || m.hostileFor || 'all')) === n.tac.band); }
  toCircle(n) { const T = n.tac; T.state = 'circle'; T.t = 0; }
  // A wall stands between him and the hero (the last jailer of the Captive Kings stood 6 m off behind the yard's wall, beside its open
  // gate, for 17 minutes: near enough by the measure, and his place round the hero was out there): after a second of it he comes to the
  // hero himself, by the gate, and goes back to his place round him only when he stands on the hero's side and near.  Not the archers:
  // they look for a clear shot, some of them from a wall
  cutOff(n, d) {
    const T = n.tac; if (T.kind === 'archer' || d > 40 || !['circle', 'reserve', 'approach'].includes(T.state)) { T.cutAt = null; return T.comes = false; }
    if (now() > (T.cutAsk || 0)) { T.cutAsk = now() + 0.3; if (this.wallTo(n)) { T.cutAt = T.cutAt ?? now(); T.clear = 0; } else { T.cutAt = null; T.clear = (T.clear || 0) + 1; if (d < 3.4 && T.clear > 2) T.comes = false; } }          // (close to the wall one look may miss it: three clear ones)
    if (!T.comes && T.cutAt != null && now() - T.cutAt > 1) { T.comes = true; this.log.push('comes_round ' + n.id); }
    return !!T.comes;
  }
  // a clear line from his eyes to the hero's chest (walls and the ground), asked four times a second
  seesHero(n) {
    const T = n.tac, g = this.g, t = now();
    if (T.losAt && t - T.losAt < 0.25) return T.los;
    T.losAt = t; T.los = !lineBlocked(g, g.sceneOf(n.pos).add(V(0, 1.55, 0)), this.h.state.pos.clone().add(V(0, 1.25, 0)));
    return T.los;
  }
  // how much he faces the hero: his forward . (him -> hero), 1 = straight at him
  facesHero(n, hero) { const to = flat(hero).sub(flat(n.pos)); const L = to.length(); if (L < 1e-3) return 1; return (Math.sin(n.yaw) * to.x + Math.cos(n.yaw) * to.z) / L; }
  // a foe who has really turned on the hero: he saw him and comes, winds up, strikes or calls; a watchman who chases him
  hostile(n) {
    if (n.tac) return n.tac.engaged && (!this.h.moves.crouch || ['approach', 'windup', 'strike', 'recover', 'call', 'charge', 'aim'].includes(n.tac.state) || this.h.melee.flinch > 0);
    if (n.watch) return n.mode === 'chase' && !!n.sees;
    // (a man just set down, his body still loading, not driven once: he has not seen a sneaking hero yet.  A slow phone
    // drew the sword at each such man, and it stayed out behind the calm guard)
    return n.task === 'fight_player' && !this.h.moves.crouch;
  }
  wallTo(n) { const g = this.g; return wallBetween(this.h.wallAhead, g.sceneOf(n.pos), this.h.state.pos); }
  // the way to a spot at angle a, r m from the hero: round him (along a ring at his distance) while the spot is on the
  // far side, never straight through him
  roundTo(n, hero, a, d, r) {
    const b = Math.atan2(n.pos.x - hero.x, n.pos.z - hero.z); const da = angDiff(a, b);
    if (Math.abs(da) < 0.4) return flat(hero).add(V(Math.sin(a), 0, Math.cos(a)).multiplyScalar(r));
    const step = b + Math.sign(da) * 0.6; const rr = Math.max(r + 1.2, Math.min(d, 3.4));      // (outside the strikers at blow range)
    return flat(hero).add(V(Math.sin(step), 0, Math.cos(step)).multiplyScalar(rr));
  }
  // where "the next man" comes in: at the side, 6 m off or more.  By a wall the free place found for him could be much nearer
  // to the hero (he stood there out of nothing): the other side is tried then, the farthest of six counts
  nextAt(n, hero) {
    let to = null, far = 0; const side = Math.random() < 0.5 ? 1 : -1;
    for (let k = 0; k < 6 && far < 6; k++) {
      const b = Math.atan2(n.pos.x - hero.x, n.pos.z - hero.z) + (k % 2 ? -side : side) * rnd(0.9, 1.6 + k * 0.3), q = flat(hero).add(V(Math.sin(b), 0, Math.cos(b)).multiplyScalar(rnd(6.5, 8)));
      const f = (this.g.free && this.g.free(q.clone(), 5, 0.5)) || q, d = flat(f).distanceTo(flat(hero)); if (d > far) { far = d; to = f; }
    }
    return to;
  }
  // where a body lands after a knock-back (melee.knock) or a dodge (p in the mission's frame): the one function for it,
  // so the body-separation work (ui10/solid) can put a safe-placement rule here
  // one place for a body to land (a knock-back, a dodge, "the next man" coming in): solid.js's free place when it is on;
  // else (doc 21 A7) never into a wall, a trunk or another body: the push is shortened (all, two thirds, a third)
  landAt(n, p) {
    const g = this.g, h = this.h;
    if (g.solid && g.solid.on) {
      const d = flat(p).sub(flat(n.pos)), L = d.length();
      if (L > 1e-3 && L < 1.5) { if (!g.stepClear(n, d.divideScalar(L), L)) return; } else if (L >= 1.5 && g.world.heightAt(g.sceneOf(p), false) !== null) p = g.free(p, 5, 0.5);
      g.sys.moveThing(n, g.onGround(p.clone())); return;
    }
    const from = n.pos.clone(); const d = flat(p).sub(flat(from)); const L = d.length(); if (L < 1e-3) return;
    if (L >= 1.5) { g.sys.moveThing(n, g.onGround(g.free ? g.free(p.clone(), 5, 0.6) : p.clone())); return; }      // (a man coming in from afar)
    const dir = d.clone().divideScalar(L); const sFrom = g.sceneOf(from);
    for (const k of [1, 0.66, 0.33]) {
      const q = from.clone().addScaledVector(dir, L * k); const sq = g.sceneOf(q);
      if (h.wallAhead && h.wallAhead(sFrom, dir, L * k + 0.3)) continue;
      if (h.treeAt && h.treeAt(sq, 0.35)) continue;
      if (flat(sq).distanceTo(flat(h.state.pos)) < 0.6) continue;
      let busy = false; for (const m of g.npcs.values()) if (m !== n && !m.gone && m.obj && flat(m.pos).distanceTo(flat(q)) < 0.6) { busy = true; break; }
      if (busy) continue;
      g.sys.moveThing(n, g.onGround(q)); return;
    }
  }
  release(n) { const T = n.tac; if (T && T.token) { T.token = false; T.tokenKind = null; } }
  // the time from one charge to the next, on Normal (Easy half as long again, Hard three quarters): what the fight's goal says
  // (params.charge_every_s), else 6 s where three riders or more fight him, in a mission, free roam or a side fight.  Taking turns
  // they came every 2 s, and nobody got a blow in between two of them (chapters 12 and 13).  One or two riders: no pause of their own
  chargePause(n) {
    const sys = this.g.sys, d = ((sys.activeDefeat && sys.activeDefeat().find((x) => x.def.id === n.hostileFor)) || {}).def, own = ((d && d.params) || {}).charge_every_s ?? ((this.holds ? this.holds() : []).map((o) => o.def.params || {}).find((q) => q.charge_every_s != null) || {}).charge_every_s;
    const many = own == null && Math.max((d && d.count) || 0, sys.foes().filter((m) => m.tac && m.tac.kind === 'rider').length) >= 3;
    return (own != null ? Number(own) || 0 : many ? RIDERS_PAUSE : 0) * (this.diff === 'easy' ? 1.5 : this.diff === 'hard' ? 0.75 : 1);
  }
  // a fight that is too hard says itself how many may strike at once, on Normal (params.strikes_at_once of its goal; one more on
  // Hard, or strikes_on_hard; on Easy never more than Easy allows): the others stay round him.  From chapter 10 on two is the rule: with three
  // the axemen of the elephant screen won 3 of 3; the six fights on foot that had to be made easier all came right with two
  // a goal that is held out for a time says it the same way (the three sons at the ford, chapter 11: 0, 0 and 33 prana with two at a time)
  // a drive through a battle says it with its own goal (the cattle battle of chapter 11: one blow and one arrow at a time, or it was lost by where the car stood)
  driveCap() { const r = this.g.runner, o = r && r.ctx && r.tracker && r.tracker.active.find((x) => x.state === 'active' && x.def.type === 'drive_chariot' && x.def.params && x.def.params.strikes_at_once > 0); return o ? Number(o.def.params.strikes_at_once) + (this.diff === 'hard' ? 1 : 0) : 99; }
  holds() { const r = this.g.runner; return ((r && r.tracker && r.tracker.active) || []).filter((o) => o.state === 'active' && (o.def.type === 'survive' || o.def.type === 'defend')); }
  strikesCap() {
    const drive = this.driveCap ? this.driveCap() : 99; if (drive < 99) return drive; const sys = this.g.sys, own = [...((sys.activeDefeat && sys.activeDefeat()) || []), ...(this.holds ? this.holds() : [])].map((o) => o.def.params || {}).filter((p) => p.strikes_at_once > 0).map((p) => (this.diff === 'hard' ? Number(p.strikes_on_hard) || Number(p.strikes_at_once) + 1 : Number(p.strikes_at_once)));          // (strikes_on_hard: twelve men with three at a time felled him in 15 s, 0 of 3)
    return own.length ? Math.min(...own) : this.diff !== 'hard' && this.tier() >= 2 ? 2 : 99;
  }
  turnFree(kind, n) {
    const D = this.D; const cap = kind === 'archers' ? Math.min(D.archers, this.driveCap()) : kind === 'riders' ? D.riders : this.fromCar() && this.diff !== 'hard' ? 1 : D.attackers;      // (at the wheels of his car one strikes at a time)
    const have = this.g.sys.foes().filter((m) => m !== n && m.tac && m.tac.token && m.tac.tokenKind === kind).length;
    if (have >= cap) return false;
    n.tac.token = true; n.tac.tokenKind = kind; return true;
  }
  // between his turns: round the hero on his slot (the flanks and the back on Normal and Hard), at 3 to 4.5 m; an
  // archer at his range; one past the number that fight at once waits further out
  // a battle from the chariot (rathin.js): their archers shoot from afar and aim at where he will be if he drives straight on
  fromCar() { const r = this.g.sys.rathin; return !!(r && r.o); }
  circle(n, hero, dt, d, dir) {
    const g = this.g, T = n.tac, K = T.K;
    if (T.kind === 'archer') {
      const [lo, hi] = this.fromCar() ? CAR_BOW : K.range;
      if (d < 2.2 && T.cd <= 0 && this.turnFree('melee', n)) { this.windup(n, false); return; }      // cornered: a cut with the knife
      if (d < lo - 2) { this.reposition(n, hero, dt, d, dir, lo + 2); return; }
      if (d > hi) { g.sys.step(n, hero, dt, K.speed * 0.8, hi - 1); return; }
      if (T.cd <= 0 && this.seesHero(n) && this.turnFree('archers', n)) { this.aim(n); return; }
      if (!this.seesHero(n)) { this.reposition(n, hero, dt, d, dir, d + 1); return; }          // no clear shot: he moves round
      // a slow sidestep along his ring
      const side = V(-dir.z, 0, dir.x).multiplyScalar(T.side || (T.side = Math.random() < 0.5 ? 1 : -1));
      g.sys.step(n, flat(n.pos).addScaledVector(side, 2), dt, 0.9, 0);
      return;
    }
    const slot = T.slotA; const R = T.state === 'reserve' ? 7.5 : (T.slotR || 3.6);
    if (slot == null) { if (d > R + 0.5) g.sys.step(n, hero, dt, K.speed, R); return; }
    const want = flat(hero).add(V(Math.sin(slot), 0, Math.cos(slot)).multiplyScalar(R));
    const gap = flat(n.pos).distanceTo(want);
    // (his place is on the other side of a wall: he stays on the hero's side of it)
    if (now() > (T.slotAt || 0)) { T.slotAt = now() + 0.5; T.slotShut = wallBetween(this.h.wallAhead, this.h.state.pos, g.sceneOf(want.clone().setY(n.pos.y))); }
    if (T.slotShut && d >= 2.4) { if (d > 3.6) g.sys.step(n, hero, dt, K.speed, 3.2); else n.speed = 0; return; }
    // the hero came up to him: he stands his ground (his turn comes as before) rather
    // than walking off to his slot; a hero who walked up to strike found the man gone out of reach every time
    // (and walks round him at that distance, guard up, rather than standing in one bunch with the others)
    if (d < 2.4) {
      if (d < 1.0) { g.sys.step(n, flat(n.pos).addScaledVector(dir, -1), dt, 1.2, 0); return; }
      T.side = T.side || (Math.random() < 0.5 ? 1 : -1);
      const b = Math.atan2(n.pos.x - hero.x, n.pos.z - hero.z) + T.side * 0.5, r = Math.max(1.9, d);
      g.sys.step(n, flat(hero).add(V(Math.sin(b), 0, Math.cos(b)).multiplyScalar(r)), dt, 0.9, 0);
      if ((n.blocked || 0) > 0.5) T.side = -T.side;
      return;
    }
    if (gap > 0.4) g.sys.step(n, this.roundTo(n, hero, slot, d, R), dt, gap > 4 ? K.speed : 1.8, 0);
  }
  reposition(n, hero, dt, d, dir, to) {
    // away from the hero, a little to the side (round him, not into a wall)
    const T = n.tac; const side = V(-dir.z, 0, dir.x).multiplyScalar(T.side || 1);
    const goal = flat(n.pos).addScaledVector(dir, -(to - d)).addScaledVector(side, 2.5);
    this.g.sys.step(n, goal, dt, T.K.speed, 0);
    if (n.blocked > 0.6) T.side = -(T.side || 1);
  }
  windup(n, maybeHeavy = true) {
    const T = n.tac, K = T.K, D = this.D; this.lastBlowT = now();
    this.firstWindup = this.firstWindup || {}; if (!this.firstWindup[n.id]) this.firstWindup[n.id] = this.g.simT;      // (test_combat: the tempo)
    T.state = 'windup'; T.heavy = maybeHeavy && K.heavy > 0 && Math.random() < K.pHeavy;
    T.combo = T.heavy ? 1 : Math.round(rnd(K.combo[0], K.combo[1] + (D.combo ? 0.49 : -0.49)));
    T.combo = Math.max(1, T.combo);
    T.t = T.heavy ? D.heavyWindup : D.windup;
    if (T.heavy) this.hint('t_hint_heavy'); else this.hint('t_hint_light');
  }
  strike(n, d) {
    const T = n.tac, K = T.K;
    T.state = 'strike'; T.t = 0.28;
    if (this.fromCar() && Math.abs((this.h.mount.chariot || {}).speed || 0) > CAR_PAST) this.log.push('past ' + n.id);      // the car is past him before the blade comes down
    else if (d <= K.reach + (T.heavy ? 0.35 : 0.1) && !this.wallTo(n)) this.hitHero(n, T.heavy ? K.heavy : K.light, T.heavy ? 'heavy' : 'light');
    else this.log.push('miss ' + n.id);          // out of reach, or a wall between (doc 21 C3)
  }
  aim(n) { const T = n.tac; T.state = 'aim'; T.t = this.D.aim; this.hint('t_hint_arrow'); }
  loose(n, hero) {
    const g = this.g, T = n.tac, D = this.D;
    const from = n.pos.clone().add(V(0, 1.45, 0)).addScaledVector(V(Math.sin(n.yaw), 0, Math.cos(n.yaw)), 0.5);
    const speed = 26; const chest = hero.clone().add(V(0, 1.25, 0));
    // Normal and Hard lead the hero by where he is going (a part of his speed, over the flight time)
    const vel = this.h.moves.vel ? flat(this.h.moves.vel) : V(Math.sin(this.h.state.yaw), 0, Math.cos(this.h.state.yaw)).multiplyScalar(this.h.state.speed || 0);
    const far = from.distanceTo(chest); chest.addScaledVector(vel, (this.fromCar() ? CAR_LEAD : D.lead) * far / speed);
    if (this.fromCar()) { const e = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2 * CAR_STRAY * far / 10; chest.x += e(); chest.z += e(); chest.y += e() * 0.3; }
    const v = chest.clone().sub(from).normalize().multiplyScalar(speed);
    const mesh = arrowMesh(0.7); mesh.position.copy(from); mesh.lookAt(from.clone().add(v)); g.root.add(mesh);
    this.arrows.push({ mesh, pos: from, vel: v, age: 0, from: n, hit: false });
    this.counts.arrows++; this.log.push('loose ' + n.id);
    T.state = 'loosed'; T.t = 0.4;
  }
  fled(n) {
    const g = this.g, sys = g.sys, T = n.tac;
    T.state = 'gone'; this.release(n);
    // he stands for as many men as he would have gone down for: they all run (systems.damage's count)
    const times = sys.standsFor(n);
    n.down = true; n.fled = true; n.task = 'flee'; n.flight = n.flight || { near: true, unseen: 0, ran: 0 }; n.tac.warn = null; this.counts.fled++;          // (he runs on till nobody sees him: systems.npcTask)
    for (let i = 0; i < times; i++) g.bus.emit('NpcDown', { entityId: n.id, npcId: n.npcId ?? null, tag: n.localId ?? null, fled: true, killed: false });
    this.log.push(`fled ${n.id} x${times}`);
  }

  // He who got away is no foe any more (no lock, no sign, nobody in the way).  But a blow that meets him as he runs fells him.  Asked once for
  // each blow, when it lands; a foe close by has it, not he (melee.js resolve, the same reach)
  strikeRunner() {
    const h = this.h, g = this.g, at = h.melee.attack; if (!g || !at || !at.done || at.ranSeen) return null; at.ranSeen = true;
    const w = h.weapons.def || {}, reach = (at.weapon === 'kick' ? 1.1 : w.reach || 1.2) + 0.45, me = flat(h.state.pos), fx = Math.sin(h.state.yaw), fz = Math.cos(h.state.yaw);
    if (g.sys.foes().some((x) => flat(g.sceneOf(x.pos)).distanceTo(me) < reach + 2.5)) return null;
    let best = null, bd = reach;
    for (const n of g.npcs.values()) {
      if (!n.fled || !n.down || n.dead || n.gone || n.animal) continue;
      const p = g.sceneOf(n.pos), x = p.x - me.x, z = p.z - me.z, d = Math.hypot(x, z); if (d > bd || (d > 0.05 && (x * fx + z * fz) / d < 0.55)) continue;
      if (wallBetween(h.wallAhead, h.state.pos, p)) continue;
      best = n; bd = d;
    }
    if (!best) return null;
    g.sys.damage(best, at.kind === 'heavy' ? 40 : 25, true); h.sound(at.weapon === 'fists' || at.weapon === 'kick' ? 'punch' : 'cut'); h.buzz(20); this.log.push('felled runner ' + best.id);
    return best;
  }

  // a rider: rides wide, charges through, turns slowly (open), gets down when hurt
  // who waits his turn at the side: up and down a few steps, a look at the hero at each end, and he says why he waits
  lurk(n, hero, dt) {
    const g = this.g, T = n.tac, w = n.waits; w.t = (w.t ?? 1 + Math.random()) - dt; w.says = (w.says ?? 1.5) - dt; n.speed = 0;
    if (w.first && w.says <= 0) { w.says = 14; this.say(n, 't_wait', 3); }
    if (w.t > 0) { n.faceTarget = hero.clone(); if (T.mounted) T.hSpeed = 0; return true; }
    const goal = flat(w.at).addScaledVector(w.along, w.end || 3); n.faceTarget = null;
    if (flat(n.pos).distanceTo(goal) < 0.7 || w.t < -6) { w.end = -(w.end || 3); w.t = 2.5 + Math.random() * 1.5; return true; }
    g.sys.step(n, goal, dt, T.mounted ? 1.6 : 1.2, 0.3); if (T.mounted) T.hSpeed = n.speed; return true;
  }
  rider(n, hero, dt, d, dir) {
    const g = this.g, T = n.tac, D = this.D;
    // a horse never runs into a wall or a trunk (doc 21 B3): looked for a horse's length ahead; blocked, he turns
    const go = (goal, speed) => {
      const to = flat(goal).sub(flat(n.pos)); const L = to.length(); if (L < 1e-3) return true;
      const s = Math.min(L, speed * dt); to.normalize(); const next = n.pos.clone().addScaledVector(to, s);
      const sp = g.sceneOf(n.pos), sn = g.sceneOf(next);
      if ((this.h.wallAhead && this.h.wallAhead(sp, to, s + 1.6)) || (this.h.treeAt && this.h.treeAt(sn.clone().addScaledVector(to, 1.2), 0.45))) { T.side = -(T.side || 1); n.speed = 0; this.log.push('rider_blocked ' + n.id); return false; }
      g.sys.moveThing(n, g.onGround(next)); n.speed = speed; n.walkDir = to; T.hSpeed = speed;
      return true;
    };
    n.faceTarget = null;
    const B = heroBody(this.h, g), wide = B.shape ? passAt(B, SHAPE.horse) : 1.3; if (B.shape) { hero = middle(B); dir = flat(hero).sub(flat(n.pos)); d = dir.length(); if (d > 1e-3) dir.divideScalar(d); }          // m to the side he passes at: a lance's reach
    switch (T.state) {
      case 'charge': {
        // he steers at the hero's side as he comes (Hard follows him more), past him, then on
        T.warn = 'charge'; T.warnK = Math.max(0, 1 - d / 16); T.held = 0;
        const aimAt = flat(hero).addScaledVector(V(-dir.z, 0, dir.x), T.side * wide * 1.35);
        if (!T.passed) T.goal.lerp(aimAt.clone().addScaledVector(dir, 4.5), Math.min(1, dt * (this.diff === 'hard' ? 2.5 : 1.2)));
        const before = d;
        if (!go(T.goal, D.charge)) { T.state = 'turn'; T.t = 1.2; T.openUntil = now() + 1.2; this.release(n); break; }
        if (!T.passed && d < wide + 0.7) { T.passed = true; this.hitHero(n, T.K.charge, 'charge'); }
        if (!T.passed && before < 3 && flat(n.pos).sub(flat(hero)).dot(dir) > 0) T.passed = true;
        if (flat(n.pos).distanceTo(T.goal) < 1.2 || T.t <= -6) { T.state = 'turn'; T.t = 2.2 * D.open; T.openUntil = now() + T.t; this.release(n); }
        break;
      }
      case 'turn': {
        T.warn = 'open';
        const side = V(-dir.z, 0, dir.x).multiplyScalar(T.side);
        // (he reins in a few steps past the hero and wheels the horse round, slowly: the moment to cut him down)
        go(flat(n.pos).addScaledVector(side, 3).addScaledVector(dir, B.shape ? -1 : 1), 0.8);
        if (T.t <= 0) { T.state = 'ride'; T.cd = rnd(...D.gap) + 1.5; }
        break;
      }
      case 'stagger': if (T.t <= 0) T.state = 'ride'; break;
      default: {
        // round him at 12 to 16 m, at a canter
        T.side = T.side || (Math.random() < 0.5 ? 1 : -1);
        if (T.cd <= 0 && d > 7 && d < 30 && now() - (this.chargeAt ?? -99) >= this.chargePause(n) && this.turnFree('riders', n)) {
          this.chargeAt = now(); T.state = 'charge'; T.passed = false; T.t = 0; T.goal = flat(hero).addScaledVector(dir, 4.5).addScaledVector(V(-dir.z, 0, dir.x), T.side * wide * 1.35); this.counts.charges++; this.log.push('charge ' + n.id); this.hint('t_hint_charge');
          break;
        }
        const ring = flat(hero).add(V(Math.sin(Math.atan2(-dir.x, -dir.z) + T.side * 0.5), 0, Math.cos(Math.atan2(-dir.x, -dir.z) + T.side * 0.5)).multiplyScalar(14));
        // (walls on both sides, or the hero always at his stirrup: he rode on the spot for ever, 2 m from the hero, and the
        // fight never ended; after 5 s of it he gets down and fights on foot)
        const free = go(ring, d > 20 ? 7 : 4); T.held = !free || d < 7 ? (T.held || 0) + dt : 0;
        if (T.held > 5) { T.held = 0; this.log.push('rider_held ' + n.id); this.dismount(n); }
      }
    }
    if (n.walkDir) n.yaw = Math.atan2(n.walkDir.x, n.walkDir.z);
    giveWay(this, n, SHAPE.horse, dt);          // (he moves off, never the hero: foe_car.js)
    return true;
  }

  // ---------------------------------------------------------------- the blow lands on the hero (melee.incoming decides)
  hitHero(n, base, kind) {
    const g = this.g; let dmg = base * this.D.dmg * (this.diff === 'hard' ? HARD_DMG[this.tier()] : 1) * (n.tac && n.tac.extra ? Math.min(1, this.D.extraDmg * MANY.dmg[this.tier()]) : 1);
    if (g.autopilot && g.autopilot.on && !(g.autopilot.opts && g.autopilot.opts.full)) dmg *= 0.33;         // the mission robot does not block or roll
    if (kind === 'arrow' && this.fromCar()) dmg *= CAR_RAIL;
    const sys = g.sys; sys.hitBy = n; sys.hitKind = kind;
    const before = sys.heroHp;
    try { sys.hurtHero(Math.round(dmg * 10) / 10); } finally { sys.hitBy = null; sys.hitKind = null; }
    const took = before - sys.heroHp;
    this.log.push(`blow ${n.id} ${kind} ${Math.round(took)}`); if (took > 0 && this.fromCar()) sys.rathin.hurt();
    if (took > 0 && (kind === 'heavy' || kind === 'charge')) {
      // knocked back a step
      const away = flat(this.h.state.pos).sub(flat(g.sceneOf(n.pos))); if (away.lengthSq() > 1e-4) this.h.moves.dash(away.normalize(), kind === 'charge' ? 1.6 : 0.9, 0.2);
    }
    return took;
  }

  // ---------------------------------------------------------------- the hero's blow lands on a foe (melee.hitMission)
  heroHits(a, dmg, at, w) {
    const n = a.ref, T = n.tac, g = this.g, h = this.h; if (!T || !g) return false;
    const mel = h.melee, D = this.D;
    T.engaged = true;
    const hp = flat(h.state.pos), fp = flat(g.sceneOf(n.pos)); const toHero = hp.clone().sub(fp).normalize();
    const facing = Math.sin(n.yaw) * toHero.x + Math.cos(n.yaw) * toHero.z;      // his forward . (him -> hero)
    const breaks = at.kind === 'heavy' || at.weapon === 'kick' || !!w.breaksBlock;
    if (T.state === 'relieve') return true;                     // a fallen man (the next is coming): no blow on him
    if (T.state === 'dodge' && T.t > 0.08) { mel.log.push('foe_dodged'); this.counts.dodged++; h.toast(h.w('foe_dodged'), 0.8); return true; }
    if (T.state === 'parry' && facing > 0.2 && !breaks) {
      // a champion turns the blow: the hero reels, the counter comes at once
      mel.log.push('foe_parried'); this.counts.parried++; h.toast(h.w('foe_parried'), 1);
      mel.flinch = Math.max(mel.flinch, 0.55); h.sound('parry'); this.flash('block'); this.stop(0.08);
      T.state = 'windup'; T.heavy = false; T.combo = 1; T.t = 0.32; T.token = true; T.tokenKind = 'melee';
      return true;
    }
    if (T.state === 'guard' && facing > 0.2) {
      if (!breaks) {
        mel.log.push('foe_blocked'); this.counts.blocked++; mel.react(a, 'block', 0.3); h.sound('block'); this.stop(0.04);
        T.poise -= 12; if (T.poise <= 0) this.breakPoise(n, a);
        return true;
      }
      // a heavy blow, a kick, the mace: the guard breaks and he is open
      mel.log.push('guard_break'); h.toast(h.w('guard_break'), 1);
      dmg *= 0.6; T.poise = 0;
    }
    if (T.openUntil > now()) dmg *= 1.3;
    if (T.state === 'waver') dmg *= 1.25;
    if (facing < -0.3) dmg *= 1.2;                       // from behind
    if (T.mounted) dmg *= 0.85;
    const before = n.hp; const lethal = !!w.lethal && !mel.practiceOnly;
    g.sys.damage(n, dmg, true, lethal);
    T.hits++;
    mel.log.push(`hit ${n.id} ${Math.round(dmg)} hp ${Math.round(n.hp)}`);
    mel.knock(a, at.kind === 'heavy' ? 0.7 : 0.3);
    if (n.down) {
      if (mel.lock === a) mel.lock = null;
      this.release(n); T.state = 'gone'; this.stop(0.11); this.felled(n);
      if (T.mounted) this.dismount(n);
      if (T.leader) this.leaderFell(n);
      return true;
    }
    this.stop(at.kind === 'heavy' || at.counter ? 0.085 : 0.045);
    // a body that stands for more men: the next steps in (he backs off a moment, at full strength)
    if (n.hp > before || T.state === 'relieve') return true;        // he fell; the next man comes (restand)
    // poise: what it takes to make him reel
    T.poise -= at.kind === 'heavy' ? 55 : at.weapon === 'kick' ? 45 : 25 * (at.counter ? 1.5 : 1);
    if (T.poise <= 0) {
      this.breakPoise(n, a);
      // wounded as well: he reels first (open to the hero), then falls back
      if (!T.retreated && T.K.retreatAt && n.hp / (n.maxHp || 100) < T.K.retreatAt && !T.mounted) T.fallBack = true;
      return true;
    }
    const committed = T.state === 'windup' || T.state === 'strike';
    const stops = T.kind === 'bandit' || T.kind === 'archer' || T.kind === 'beast' || ((T.kind === 'soldier' || T.kind === 'rider') && (breaks || at.counter)) || (T.kind === 'champion' && !T.heavy && breaks);
    if (!committed || stops) {
      if (committed) { this.release(n); this.log.push('interrupt ' + n.id); }
      if (T.mounted) { T.state = 'stagger'; T.t = 0.4; } else { T.state = 'stagger'; T.t = at.kind === 'heavy' ? 0.7 : 0.4; }
      mel.react(a, 'flinch', T.t);
    } else mel.react(a, 'flinch', 0.2);          // he takes it and goes on (armour, a soldier's steady strike)
    // wounded: he falls back a while (the leader only on Normal and Hard, behind his men); a rider gets down
    const frac = n.hp / (n.maxHp || 100);
    if (T.mounted && frac < 0.5) this.dismount(n);
    else if (!T.retreated && T.K.retreatAt && frac < T.K.retreatAt && T.state !== 'flee') { T.retreated = true; this.release(n); T.state = 'retreat'; T.t = D.retreatT; this.counts.retreats++; this.say(n, 't_back', 1.4); }
    return true;
  }
  breakPoise(n, a) {
    const T = n.tac; this.release(n);
    T.state = 'stagger'; T.t = 1.3; T.poise = T.K.poise; T.openUntil = now() + 1.3; this.counts.opens++;
    this.h.melee.react(a, 'flinch', 1.3); this.h.melee.log.push('foe_open'); this.hint('t_hint_open', 2.5);
    if (T.mounted) this.dismount(n);
  }
  // one body that stands for several men went down and gets up as the next (systems.damage): show the fall first
  restand(n) {
    const T = n.tac; if (!T) return;
    if (T.mounted) this.dismount(n);
    this.release(n); T.state = 'relieve'; T.t = 1.4; T.warn = null; T.hold = this.waveOver(n);
    this.felled(n);
    if (n.obj) n.obj.rotation.z = Math.PI / 2;
    const mel = this.h.melee; if (mel.lock && mel.lock.ref === n) mel.lock = null;
    this.log.push('fell ' + n.id);
  }
  // a goal that says in how large waves its men come (params.wave_of): is nobody left to come for this one, who fell waits 16 m off
  // at the side, in sight; is the whole wave down, the hero gets his breath, and the next comes together (wavePause)
  waveOver(n) {
    const sys = this.g.sys, o = ((sys.activeDefeat && sys.activeDefeat()) || []).find((x) => sys.defeatEntities(x.def).includes(n)), w = o ? Number(o.def.params && o.def.params.wave_of) || 0 : 0; if (!w) return false;
    const up = sys.defeatEntities(o.def).filter((x) => x !== n && !x.down && !x.dead && !(x.tac && x.tac.hold)).length; return o.n + up >= Math.ceil(o.n / w) * w;
  }
  stepAside(n, hero) {
    const T = n.tac, side = this.waveSide = this.waveSide || (Math.random() < 0.5 ? 1 : -1), b = this.h.state.camYaw + side * 1.05, i = this.held().length, along = V(-Math.cos(b), 0, Math.sin(b));
    this.landAt(n, flat(hero).addScaledVector(V(Math.sin(b), 0, Math.cos(b)), WAVE_OFF).addScaledVector(along, i * 2.4)); if (n.obj) n.obj.rotation.z = 0;
    n.waits = { at: n.pos.clone(), along, first: !i }; n.hurt = false; T.state = 'idle'; T.engaged = false; T.poise = T.K.poise; T.openUntil = 0; this.log.push('waits ' + n.id);
  }
  held() { return this.g.sys.foes().filter((n) => n.tac && n.tac.hold && n.waits && !n.down); }
  // the wave is down: some seconds, then all who wait come at once; struck out there (an arrow), they do not wait
  wavePause(dt, foes) {
    const on = foes.filter((n) => n.tac.hold); if (!on.length) { this.breath = 0; return; }
    if (foes.some((n) => !n.tac.hold)) this.breath = 0; else this.breath = (this.breath || 0) + dt;
    if (this.breath < WAVE_PAUSE * (this.diff === 'easy' ? 1.5 : this.diff === 'hard' ? 0.5 : 1) && !on.some((n) => n.waits && n.hurt)) return;
    this.breath = 0; this.waveSide = 0; this.log.push('wave');
    on.forEach((n, i) => { const T = n.tac; T.hold = false; if (!n.waits) return; n.waits = null; T.engaged = true; this.toCircle(n); if (!i) this.say(n, 't_now', 2); });
  }
  // a man of the foe felled: the hero gets his breath (Easy 12, Normal 6, Hard 2 prana), as between the waves of a fight
  felled(n) { const g = this.g; if (g.sys.heroHp > 0) this.h.heal(this.D.felledHeal * (this.tier() >= 1 ? 0.5 : 1)); void n; }
  // the hero parried him (melee.stagger)
  parried(n, s) { const T = n.tac; if (!T) return; this.release(n); T.state = 'stagger'; T.t = s + 0.4; T.openUntil = now() + s + 0.4; this.counts.opens++; this.flash('parry'); this.stop(0.12); }
  leaderFell(L) {
    const b = this.bands.get(L.tac.band); if (!b || b.fell) return; b.fell = true;
    const D = this.D; let n = 0;
    for (const m of this.others(L)) {
      const T = m.tac; if (!T || m.down) continue; this.release(m);
      const chance = Math.min(0.95, T.K.flee * D.flee);
      if (!this.mustStay(m) && Math.random() < chance) { T.state = 'flee'; T.t = 14; this.say(m, 't_run', 1.6); }
      else if (T.kind !== 'champion' && T.kind !== 'beast') { T.state = 'waver'; T.t = D.waver; this.counts.wavered++; }
      n++;
    }
    if (n) this.h.toast(this.h.w('t_leader_down'), 2.5);
    this.log.push(`leader fell ${b.key}: ${n} lose heart`);
  }

  // ---------------------------------------------------------------- once a logic step (systems.update): turns, slots, reactions, arrows
  tick(dt) {
    const g = this.g; if (!g || g.coldFight) return;
    CLOCK += dt;
    const D = this.D; const h = this.h;
    this.diff = softer(difficulty(), lostHere(g.runner, g.sys.ctx));      // (he lost here twice: as on Easy, mercy.js)
    const foes = g.sys.foes().filter((n) => n.tac && n.task === 'fight_player' && !n.down);
    const hero = g.heroF0(); this.wavePause(dt, foes);
    // ---- bands and leaders
    const byBand = new Map(); for (const n of foes) { const k = n.tac.band; if (!byBand.has(k)) byBand.set(k, []); byBand.get(k).push(n); }
    for (const [k, list] of byBand) {
      const b = this.bandOf(list[0]); this.pickLeader(b, list);
      if (b.leader && b.leader.down && !b.fell) this.leaderFell(b.leader);
      if (b.leader && !b.hinted && list.some((m) => m.tac.engaged)) { b.hinted = true; this.hint('t_hint_leader', 3); }
      void k;
    }
    // ---- melee turns: who strikes next (the nearest who waited longest; on Hard the ones behind him first; on Easy
    // only one the hero can see), and how many fight at once (the rest wait further out)
    const camF = V(Math.sin(h.state.camYaw), 0, Math.cos(h.state.camYaw));
    const melee = foes.filter((n) => n.tac.engaged && !n.tac.mounted && n.tac.kind !== 'archer' && ['circle', 'reserve', 'approach', 'windup', 'strike', 'recover', 'guard', 'parry', 'dodge', 'stagger'].includes(n.tac.state));
    melee.sort((a, b) => a.tac.d - b.tac.d);
    melee.forEach((n, i) => { const T = n.tac; if (T.state === 'circle' || T.state === 'reserve') T.state = i < D.maxEngaged ? 'circle' : 'reserve'; });
    const holders = foes.filter((n) => n.tac.token && n.tac.tokenKind === 'melee').length;
    const reeling = h.melee.flinch > 0.15 || h.moves.bala < 5;
    const allies = this.battle(); this.inBattle = allies; const tier = this.tier(); this.tierNow = tier;
    // (his own side takes a striker's turn, except in the last chapters' battles; the last chapters bring one more)
    const want = Math.min(this.strikesCap(), Math.max(1, D.attackers - (allies && tier < 2 ? 1 : 0) + (tier >= 2 && D.attackers < 3 ? 1 : 0)) + (D.pile && reeling && D.attackers < 3 && (!allies || tier >= 2) ? 1 : 0));
    this.maxTokens = Math.max(this.maxTokens, holders);
    if (holders < want) {
      const free = melee.filter((n) => n.tac.state === 'circle' && n.tac.cd <= 0 && !n.tac.token);
      for (const n of free) n.tac.waitT += dt;
      const score = (n) => {
        const to = flat(g.sceneOf(n.pos)).sub(flat(h.state.pos)).normalize(); const front = to.dot(camF);
        if (D.frontOnly && front < 0.1) return -1e9;
        return -n.tac.d + n.tac.waitT * 0.8 + (front < -0.2 ? D.flank * 3 : 0);
      };
      free.sort((a, b) => score(b) - score(a));
      for (const n of free.slice(0, want - holders)) {
        if (score(n) < -1e8) continue;
        n.tac.token = true; n.tac.tokenKind = 'melee'; n.tac.waitT = 0; n.tac.state = 'approach'; n.tac.t = 0;
      }
    }
    // ---- (doc 21 B5) a mission's fight with nobody coming: after 10 s with no foe of it engaged and the hero not
    // sneaking, the nearest one is told of him and comes (from any distance: systems.js brought the far ones to 150 m)
    const missionFoes = g.runner && g.runner.ctx ? g.sys.foes().filter((n) => n.tac && !n.down && n.task === 'fight_player' && !n.watch) : [];
    if (missionFoes.length && !missionFoes.some((n) => n.tac.engaged) && !h.moves.crouch && !peace(g)) {
      this.farT = (this.farT || 0) + dt;
      if (this.farT > 10) { this.farT = 0; const n = missionFoes.sort((a, b) => (a.tac.d || 1e9) - (b.tac.d || 1e9))[0]; n.tac.alerted = true; this.log.push('come_on ' + n.id); }
    } else this.farT = 0;
    // ---- a fight never stands still: no blow for a while (the hero holding his guard, the men falling back or
    // circling), the nearest man who can fight takes the next turn at once (Easy 6 s, Normal 4 s, Hard 2.5 s)
    if (!this.lastBlowT) this.lastBlowT = now();
    const close = melee.concat(foes.filter((n) => n.tac.state === 'retreat' && n.tac.kind !== 'archer')).filter((n) => n.tac.engaged && n.tac.d < 10);
    if (close.length && now() - this.lastBlowT > D.stall * (this.inBattle ? 1.5 : 1) && !foes.some((n) => n.tac.token && n.tac.tokenKind === 'melee')) {
      const n = close.sort((a, b) => a.tac.d - b.tac.d)[0];
      n.tac.cd = 0; n.tac.waitT = 99; if (n.tac.state === 'retreat' || n.tac.state === 'reserve' || n.tac.state === 'guard') n.tac.state = 'circle';
      this.lastBlowT = now(); this.log.push('no_stall ' + n.id);
    }
    // ---- the strikers' own spots at blow range: spread round him at least 70 degrees apart (never stacked on one side)
    const strikers = foes.filter((n) => n.tac.token && n.tac.tokenKind === 'melee' && !n.tac.mounted && ['approach', 'windup', 'strike', 'recover'].includes(n.tac.state));
    if (strikers.length) {
      const bear = (n) => Math.atan2(n.pos.x - hero.x, n.pos.z - hero.z);
      strikers.sort((a, b) => bear(a) - bear(b));
      const gap = Math.min(Math.PI * 2 / strikers.length, THREE.MathUtils.degToRad(70));
      // keep each near his own bearing; push the next one round when two are too close
      let prev = null;
      for (const n of strikers) { let a = n.tac.atkA ?? bear(n); if (prev !== null && angDiff(a, prev) < gap) a = prev + gap; n.tac.atkA = Math.atan2(Math.sin(a), Math.cos(a)); prev = n.tac.atkA; }
    }
    for (const n of foes) if (!n.tac.token) n.tac.atkA = null;
    // ---- slots round the hero for those who wait: spread over the front (Easy) or the flanks and the back
    const waiting = melee.filter((n) => n.tac.state === 'circle');
    if (waiting.length) {
      const base = Math.atan2(camF.x, camF.z);
      const spread = D.frontOnly ? Math.PI * 0.6 : D.flank >= 1 ? Math.PI * 2 : Math.PI * 1.35;
      const angOf = (n) => { const p = flat(n.pos).sub(flat(hero)); return angDiff(Math.atan2(p.x, p.z), base); };
      waiting.sort((a, b) => angOf(a) - angOf(b));
      const m = waiting.length;
      waiting.forEach((n, i) => {
        const k = m === 1 ? 0 : (i / (m - (spread >= Math.PI * 2 ? 0 : 1)) - 0.5);
        n.tac.slotA = base + k * spread + (m === 1 && D.flank ? 0.6 * (n.tac.side || 1) : 0);
        n.tac.slotR = 3.3 + (i % 2) * 0.9;
      });
    }
    // ---- the hero swings: a foe who has learned his ways may guard, parry or slip it (if he sees it in time)
    const at = h.melee.attack;
    if (at && !at.tacSeen && at.t >= D.react && !at.done) {
      at.tacSeen = true;
      const fwd = V(Math.sin(h.state.yaw), 0, Math.cos(h.state.yaw)); let best = null, bd = 9;
      for (const n of foes) {
        const p = flat(g.sceneOf(n.pos)).sub(flat(h.state.pos)); const dd = p.length(); if (dd > (h.weapons.def.reach || 1) + 1.2) continue;
        const isLock = h.melee.lock && h.melee.lock.ref === n; if (!isLock && dd > 0.05 && p.normalize().dot(fwd) < 0.4) continue;
        const sc = dd - (isLock ? 5 : 0); if (sc < bd) { bd = sc; best = n; }
      }
      if (best) this.react(best, at);
    }
    // ---- arrows in flight (straight and fast; the hero's chest is the mark)
    const chest = hero.clone().add(V(0, 1.25, 0));
    for (const A of [...this.arrows]) {
      const p0 = A.pos.clone(); A.pos.addScaledVector(A.vel, dt); A.age += dt; A.mesh.position.copy(A.pos);
      const wall = lineBlocked(g, g.sceneOf(p0), g.sceneOf(A.pos));          // an arrow stops at a wall (doc 21 C3)
      if (!A.hit) {
        const seg = A.pos.clone().sub(p0); const L = seg.length(); seg.divideScalar(L || 1);
        const s = THREE.MathUtils.clamp(chest.clone().sub(p0).dot(seg), 0, L); const close = p0.clone().addScaledVector(seg, s);
        if (close.distanceTo(chest) < (this.fromCar() ? 0.9 : 0.55) && !(wall && lineBlocked(g, g.sceneOf(p0), g.sceneOf(close)))) {
          A.hit = true; const took = this.hitHero(A.from, A.from.tac ? A.from.tac.K.arrow || 8 : 8, 'arrow');
          if (took > 0) this.counts.arrowHits++;
          g.root.remove(A.mesh); this.arrows.splice(this.arrows.indexOf(A), 1); continue;
        }
      }
      if (wall) { this.counts.arrowWalls = (this.counts.arrowWalls || 0) + 1; g.root.remove(A.mesh); this.arrows.splice(this.arrows.indexOf(A), 1); continue; }
      const gy = g.ground(A.pos);
      if (A.age > (this.fromCar() ? 3.5 : 2.5) || (gy !== null && A.pos.y < gy)) { g.root.remove(A.mesh); this.arrows.splice(this.arrows.indexOf(A), 1); }
    }
    // ---- loose horses and the dead riders' horses
    this.horses = this.horses.filter((r) => { if (r.n.gone && !r.loose) return false; return true; });
  }
  react(n, at) {
    const T = n.tac, K = T.K, D = this.D;
    if (T.mounted || T.hits < D.learn || !['circle', 'approach', 'recover', 'reserve'].includes(T.state)) return;
    if (T.state === 'recover' && T.openUntil > now()) return;          // open after his heavy blow: he cannot
    const heavy = at.kind === 'heavy' || at.weapon === 'kick';
    const r = Math.random();
    const ex = T.extra ? 0.5 : 1;        // the rank and file of a battle guard and slip half as often
    const pParry = heavy ? 0 : K.parry * D.block * ex, pBlock = heavy ? 0 : K.block * D.block * ex, pDodge = (K.dodge + (heavy ? 0.15 : 0)) * D.dodge * ex;
    if (r < pParry) { T.state = 'parry'; T.t = 0.45; this.release(n); this.log.push('parry ' + n.id); }
    else if (r < pParry + pBlock) { T.state = 'guard'; T.t = rnd(0.6, 1.0); this.release(n); }
    else if (r < pParry + pBlock + pDodge) {
      const g = this.g; const away = flat(n.pos).sub(flat(g.heroF0())); if (away.lengthSq() < 1e-4) away.set(1, 0, 0); away.normalize();
      const side = V(-away.z, 0, away.x).multiplyScalar(Math.random() < 0.5 ? 1 : -1);
      T.dodgeDir = away.multiplyScalar(0.7).add(side).normalize(); T.dodgeLeft = 1.7; T.state = 'dodge'; T.t = 0.32; this.release(n);
    }
  }

  // ---------------------------------------------------------------- every frame (hero.update): auto-draw, signs, poses
  frame(dt) {
    const h = this.h, g = this.g; if (!g) return;
    const foes = g.sys.foes().filter((n) => n.tac && n.tac.engaged && !n.down && n.task === 'fight_player');
    // a fight: a man fighting him (tactics), or a mission's foe to defeat, within 12 m
    this.getUp(dt); this.strikeRunner();
    // (no weapon by itself while he sneaks past men who have not turned on him, nor for a calm watchman: tactics.hostile)
    const near = g.sys.foes().some((n) => n.obj && n.pickups === undefined && this.hostile(n) && g.sceneOf(n.pos).distanceTo(h.state.pos) < 12);
    this.autoDraw(near, foes.length > 0, dt);
    const later = [...g.npcs.values()].filter((n) => n.waits && n.tac && !n.down); this.drawSigns(later.length ? foes.concat(later) : foes);      // (what those at the side say, who come later)
    for (const r of this.horses) { const sp = r.loose ? 0 : (r.n.tac && r.n.tac.hSpeed) || 0; animateHorse(r.H, sp, dt); if (r.n.tac) { r.n.tac.hSpeed = 0; r.n.tac.pace = sp; } }
    for (const n of g.npcs.values()) if (n.tac && n.obj && !n.down && onCar(n)) carLook(n, dt);
  }
  // down to 0 prana outside a story mission, whatever brought him there (a foe, a beast, the watch, anything later): he
  // is knocked down and gets up after 1.5 s with 30 (a free-roam fall was a dead end: at 0 nothing healed him, the foes
  // stood back for good); in a story mission its own fail (PlayerDied) decides
  getUp(dt) {
    const g = this.g, h = this.h;
    if (g.runner.ctx) g.runner.ctx.lying = !(g.sys.heroHp > 0 || g.coldFight || (h.fair && (h.fair.down || (h.fair.on && h.fair.on()))));      // (a goal that only lasts is not won lying down: mission.js)
    if (g.sys.heroHp > 0 || g.coldFight) { this.downFor = 0; this.downInMission = 0; return; }
    // in a story mission: its fail (player_dead) shows the fail screen with Retry; a mission with no such rule (35 of
    // them) left him lying at 0 for good: after 2 s of game time the mission fails ("You fell"), Retry restores him
    if (g.runner.ctx) {
      this.downFor = 0;
      if (h.fair && (h.fair.down || (h.fair.on && h.fair.on()))) { this.downInMission = 0; return; }      // a fight without killing gets him up itself (fair_fight.js)
      if (g.runner.state === 'stage' && !g.failInfo) {
        this.downInMission = (this.downInMission || 0) + dt;
        if (this.downInMission >= 2) { this.downInMission = 0; this.log.push('fell_in_mission ' + g.runner.ctx.def.id); g.runner.failMission('player_down', h.w('t_fell'), false); }
      }
      return;
    }
    if (!this.downFor) { this.downFor = 1e-6; h.say('hero_down', 2.5); h.melee.flinch = 1.2; this.log.push('hero_down'); }
    this.downFor += dt;
    if (this.downFor >= 1.5) { this.downFor = 0; h.heal(30); this.log.push('hero_up'); }
  }
  // decision (a) of the owner: on touch and with a gamepad (and, after a play-tester stood with bare fists before an
  // armed groom, on the keyboard too) the main weapon comes out when a fight starts (a foe within 12 m), and goes back
  // once it is over (4 s with nobody near); a weapon he chose himself is left in his hand, and one he put away himself
  // in the fight stays away until it is over
  // a fight in which a dead man fails the mission ("Use fists. Do not kill."), and which has no rule that turns the blade
  // flat (non_lethal): the sword stays where it is unless he draws it himself (it came out by itself and killed the thief)
  noKill() {
    const sys = this.g.sys, st = sys.ctx && sys.ctx.stage; if (!st || !st.fail || !st.fail.length) return false;
    if (this.nkFor !== st) { this.nkFor = st; const dead = []; const walk = (w) => { if (!w) return; if (w.type === 'npc_dead') dead.push(w.npc); for (const x of w.of || []) walk(x); }; for (const f of st.fail) if (f.when && f.when.type !== 'not') walk(f.when); this.nkDead = dead; }
    return this.nkDead.length > 0 && sys.activeDefeat().some((o) => { const q = o.def.params || {}; return this.nkDead.includes(o.def.target) && !(q.nonlethal || q.non_lethal || q.scare_only || q.tackle || q.use_calm); });
  }
  autoDraw(near, any, dt) {
    const h = this.h, w = h.weapons;
    if (this.declined) { if (!near) { this.calmT += dt; if (this.calmT > 4) { this.declined = false; this.calmT = 0; } } else this.calmT = 0; return; }
    const busy = h.mount.riding || h.mount.driving || h.moves.swim || h.carry.held || h.melee.practiceOnly || h.wheelOpen || h.bow.aiming || (this.g.inputLocked && this.g.inputLocked())
      || !!(h.fair && h.fair.rule && h.fair.rule())          // a fight with fists (fair_fight.js): no weapon comes out
      || this.noKill();
    // (it came out for the fight before this one: away with it)
    if (this.autoDrawn && w.drawn && w.current === this.autoDrawn && w.def && w.def.lethal && this.noKill()) { w.holster(); this.autoDrawn = null; this.log.push('auto_sheathe no_kill'); return; }
    if (near && !w.drawn && !busy) {
      const main = w.selected && w.selected !== 'bow' && w.selected !== 'fists' && w.carried(w.selected) ? w.selected : w.waist === 'sword' ? 'sword' : w.back !== 'bow' ? w.back : null;
      if (main && w.choose(main)) { this.autoDrawn = main; this.calmT = 0; h.say(main, 1); this.log.push('auto_draw ' + main); }
      return;
    }
    if (this.autoDrawn) {
      if (!w.drawn && near) { this.autoDrawn = null; this.declined = true; this.calmT = 0; this.log.push('auto_declined'); return; }
      if (!w.drawn || w.current !== this.autoDrawn) { this.autoDrawn = null; return; }
      this.calmT = near ? 0 : this.calmT + dt;          // (what draws it keeps it out: the watch's men, near but not "engaged", had it put away and drawn again every four seconds)
      if (this.calmT > 4 && !busy) { w.holster(); h.say('holstered', 1); this.log.push('auto_sheathe'); this.autoDrawn = null; }
    }
  }
  ensureUi() {
    if (this.el) return this.el;
    if (!document.getElementById('foe-warn-css')) { const s = document.createElement('style'); s.id = 'foe-warn-css'; s.textContent = WARN_CSS; document.head.appendChild(s); }
    const el = this.el = document.createElement('div'); el.id = 'foe-warn';
    (this.h.ui && this.h.ui.root ? this.h.ui.root : document.body).appendChild(el);
    this.flashEl = document.createElement('div'); this.flashEl.className = 'fw-flash'; el.appendChild(this.flashEl);
    this.pool = { fw: [], fwe: [], fws: [] };
    return el;
  }
  flash(kind) {
    this.ensureUi(); const f = this.flashEl; f.classList.toggle('block', kind === 'block'); f.classList.add('on');
    clearTimeout(this.flashT); this.flashT = setTimeout(() => f.classList.remove('on'), kind === 'parry' ? 140 : 90);
    if (kind === 'parry') this.log.push('parry_flash');
  }
  take(cls, i) {
    const list = this.pool[cls]; while (list.length <= i) { const e = document.createElement('i'); e.className = cls; this.el.appendChild(e); list.push(e); }
    return list[i];
  }
  drawSigns(foes) {
    const h = this.h, g = this.g; const nowMs = performance.now();
    if (nowMs - this.uiT < 33) return; this.uiT = nowMs;
    this.ensureUi();
    let iw = 0, ie = 0, is = 0; const W = innerWidth, H = innerHeight; const cam = h.camera;
    const locked = g.inputLocked && g.inputLocked();
    this.shown = [];
    for (const n of locked ? [] : foes) {
      const T = n.tac;
      const head = g.sceneOf(n.pos).add(V(0, (n.height || 1.75) + (T.mounted ? (T.lift || 0) + 0.4 : 0) + 0.35, 0));
      const p = head.clone().project(cam); const on = p.z < 1 && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95;
      const sx = (p.x * 0.5 + 0.5) * W; let sy = (-p.y * 0.5 + 0.5) * H; if (on) for (let k = 0; k < 20 && inTopBand(sy); k++) sy += 6;      // (never on the goal line: ui/labelzone.js)
      const kind = T.warn || (T.leader && on ? 'lead' : null);
      if (kind && on) {
        const e = this.take('fw', iw++); e.className = 'fw ' + kind; e.style.display = 'block';
        e.style.left = sx + 'px'; e.style.top = sy + 'px'; e.style.setProperty('--k', String(kind === 'open' || kind === 'lead' ? 1 : (T.warnK || 0).toFixed(2)));
        if (e.textContent !== ICON[kind]) e.textContent = ICON[kind];
        this.shown.push(kind);
      } else if (kind && kind !== 'lead' && kind !== 'open' && kind !== 'call' && T.d < (EDGE_M[kind] || 8)) {
        // behind him or off the screen: an arrow at the edge, pointing to where it comes from
        // (the camera's right is the yaw less a quarter turn: a foe at rel -90 deg stands to the right)
        const fp = g.sceneOf(n.pos).sub(h.state.pos); const rel = angDiff(Math.atan2(fp.x, fp.z), h.state.camYaw);
        const dx = -Math.sin(rel), dy = -Math.cos(rel); const k = Math.min((W / 2 - 34) / Math.max(1e-3, Math.abs(dx)), (H / 2 - 34) / Math.max(1e-3, Math.abs(dy)));
        const e = this.take('fwe', ie++); e.className = 'fwe ' + kind; e.style.display = 'block';
        e.style.left = (W / 2 + dx * k - 13) + 'px'; e.style.top = (H / 2 + dy * k - 12) + 'px'; e.style.transform = `rotate(${(Math.atan2(dx, -dy) * 180 / Math.PI).toFixed(1)}deg)`;
        this.shown.push('edge_' + kind);
      }
      if (T.say && T.say.until > now() && on) {
        let ty = sy - 20; for (let k = 0; k < 20 && inTopBand(ty - 24); k++) ty += 6;      // (24: the bubble's own height, so that it does not lie on the goal line either)
        const e = this.take('fws', is++); e.style.display = 'block'; e.style.left = sx + 'px'; e.style.top = ty + 'px'; if (e.textContent !== T.say.text) e.textContent = T.say.text;
        this.shown.push('say');
      }
    }
    for (const [cls, i0] of [['fw', iw], ['fwe', ie], ['fws', is]]) for (let i = i0; i < this.pool[cls].length; i++) this.pool[cls][i].style.display = 'none';
  }
  // the foes' bodies (after the clips, before melee.posePeople's flinches): ready, wind-up, strike, guard, aim, ride
  pose() {
    const g = this.g; if (!g) return;
    for (const n of g.npcs.values()) {
      const T = n.tac; if (!T || !n.rig || n.down || n.gone || skipped(n.rig) && !(T.mounted && !n.rig.mounted)) continue;          // (who has just been given his horse sits up at once, also in a frame in which he is left out)
      // in the saddle, with the horse's back in every gait, his long clothes over it (riding.js)
      if (T.mounted) { const q = n.obj.worldToLocal(sitOn(V(), T.sd, n.rig, T.pace || 0)); n.rig.root.position.set(q.x, q.y - n.rig.footY, q.z); wearRiding(n.rig, T.sd, MOVES.ride.legs); }
      if (n.task !== 'fight_player' && !T.mounted) continue;      // (told to stop or to run: his guard goes down, he stood and ran with the sword raised)
      const p = this.poseOf(n, T); if (!p) continue;
      applyPose(n.rig, n.obj, p, { blade: T.blade || undefined });
      if (T.mounted) swayRiding(n.rig, T.pace || 0, now());
      if (T.shield) this.orientShield(n, T);
    }
  }
  poseOf(n, T) {
    const K = T.K; const w = K.weapon;
    const ready = w === 'mace' || w === 'spear' ? MOVES.readyStaff : w === 'sword' ? MOVES.readyBlade : w === 'bow' ? HOLD_BOW : MOVES.readyFists;
    const heavyMove = w === 'mace' ? MOVES.smash : w === 'spear' ? MOVES.sweep : w === 'fists' ? MOVES.hook : MOVES.chop;
    const lightMove = w === 'spear' ? MOVES.thrust : w === 'sword' || w === 'mace' ? MOVES.cut : MOVES.jabR;
    const ps = [];
    if (T.mounted) { ps.push(MOVES.ride); if (T.state === 'charge') ps.push(LANCE); return addPoses(...ps); }
    if (T.state === 'charge') return addPoses(ready, LANCE);          // (from the car)
    switch (T.state) {
      case 'windup': {
        const total = T.heavy ? this.D.heavyWindup : this.D.windup; const k = Math.min(1, 1 - T.t / total);
        if (w === 'bow') { ps.push(MOVES.windup); break; }
        ps.push(T.heavy ? track(heavyMove, 0.45 * k) : (lightMove === MOVES.jabR ? scalePose(MOVES.windup, k) : track(lightMove, 0.3 * k)));
        break;
      }
      case 'strike': { const k = 1 - Math.max(0, T.t) / 0.28; ps.push(T.heavy ? track(heavyMove, 0.45 + 0.55 * k) : track(lightMove, 0.3 + 0.7 * k)); break; }
      case 'guard': case 'parry': ps.push(w === 'mace' || w === 'spear' ? MOVES.guardStaff : w === 'sword' ? MOVES.guardBlade : MOVES.guardFists); if (T.shield) ps.push(SHIELD_UP); break;
      case 'aim': case 'loosed': ps.push(AIM); break;
      case 'call': ps.push(MOVES.wave); break;
      case 'retreat': case 'waver': ps.push(MOVES.stepBack); break;
      case 'flee': case 'gone': return null;
      default: ps.push(ready); if (T.shield) ps.push(MOVES.shieldCarry);
    }
    return addPoses(...ps);
  }
  orientShield(n, T) {
    const a = T.shield; const up = T.state === 'guard' || T.state === 'parry';
    const q = n.obj.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(up ? -0.1 : 0.15, up ? -0.35 : 0.5, 0)));
    const pq = a.parent.getWorldQuaternion(new THREE.Quaternion()); a.quaternion.copy(pq.invert().multiply(q));
  }
  // a mission ended: arrows and loose horses go
  reset() {
    const g = this.g;
    for (const A of this.arrows) A.mesh.parent && A.mesh.parent.remove(A.mesh);
    for (const r of this.horses) if (r.loose) r.H.o.parent && r.H.o.parent.remove(r.H.o);
    this.arrows = []; this.horses = []; this.bands.clear(); void g;
  }

  // ---------------------------------------------------------------- for the test (test_combat.mjs)
  // a foe of a model (the kind comes from it) dist m from the hero at ang (rad, 0 = where he faces), in a band
  testSpawn(model, dist = 6, ang = 0, band = 'test_band') {
    const g = this.g, h = this.h; if (!g) return null;
    const yaw = h.state.yaw + ang; const at = h.state.pos.clone().add(V(Math.sin(yaw) * dist, 0, Math.cos(yaw) * dist));
    const id = g.spawnNpc({ npcId: null, model, localId: band, entityId: `${band}_${model}_${(this.seq = (this.seq || 0) + 1)}`, location: null });
    const n = g.npcs.get(id); const p = h.freeSpot ? h.freeSpot(at, 3, 0.5) : at; n.pos.copy(p.sub(g.root.position)); g.onGround(n.pos); n.obj.position.copy(n.pos);
    n.task = 'fight_player'; n.hp = 100;
    const hp = g.heroF0(); n.yaw = Math.atan2(hp.x - n.pos.x, hp.z - n.pos.z); n.obj.rotation.y = n.yaw;      // (he faces the hero, as a man spawned near him did)
    return id;
  }
  // how many blows of a weapon put a fresh foe of a kind down on a difficulty (no guard, no open or back bonus)
  testHits(model, weapon = 'sword', heavy = false, diff = null) {
    const g = this.g, h = this.h; const keep = this.diff; if (diff) this.diff = diff;
    // (a body-less stand-in, not a spawned person: sixty character loads at once held a slow test machine for minutes)
    const id = 'test_hits_' + model + '_' + (this.seq = (this.seq || 0) + 1);
    const n = { id, model, localId: 'test_hits_' + model, pos: g.heroF0().add(V(0, 0, 70)), yaw: 0, task: 'fight_player', hp: 100, obj: new THREE.Group() };
    const T = this.init(n);
    const a = h.actorFor('mission', n); const w = WEAPONS[weapon];
    const at = { kind: heavy ? 'heavy' : 'light', weapon, move: heavy ? w.heavy : w.moves[0], counter: false };
    let hits = 0;
    // (nothing of it reaches the world: no NpcDown, no Crime, no toast; a sword's 70 "killings" made the town's watch
    // and witnesses hunt the hero for the rest of the test)
    const emit = g.bus.emit, toast = h.toast, hint = this.hint;
    g.bus.emit = () => {}; h.toast = () => {}; this.hint = () => {};
    try {
    while (!n.down && hits < 80) {
      if (['guard', 'parry', 'dodge'].includes(T.state)) T.state = 'circle';
      T.openUntil = 0; n.yaw = Math.atan2(h.state.pos.x - g.sceneOf(n.pos).x, h.state.pos.z - g.sceneOf(n.pos).z);
      h.melee.hitMission(a, heavy ? w.dmg[1] : w.dmg[0], at, w); hits++;
    }
    } finally { g.bus.emit = emit; h.toast = toast; delete this.hint; void hint; h.melee.reacts.delete(a.id); }
    const out = { kind: T.kind, hp: n.maxHp, hits };
    this.diff = keep; this.stopUntil = 0;
    return out;
  }
  info() {
    const g = this.g; const foes = g ? [...g.npcs.values()].filter((n) => n.tac) : [];
    return { diff: this.diff, D: this.D, counts: { ...this.counts }, maxTokens: this.maxTokens, autoDrawn: this.autoDrawn, shown: (this.shown || []).slice(), arrows: this.arrows.length, log: this.log.slice(-30),
      foes: foes.map((n) => ({ id: n.id, kind: n.tac.kind, state: n.tac.state, hp: Math.round(n.hp), maxHp: n.maxHp, down: !!n.down, fled: !!n.fled, engaged: n.tac.engaged, alerted: n.tac.alerted, token: n.tac.token,
        leader: !!n.tac.leader, mounted: n.tac.mounted, d: Math.round((n.tac.d || 0) * 10) / 10, warn: n.tac.warn, poise: Math.round(n.tac.poise),
        ang: g ? Math.round(Math.atan2(n.pos.x - g.heroF0().x, n.pos.z - g.heroF0().z) * 57.3) : 0 })) };
  }
}
