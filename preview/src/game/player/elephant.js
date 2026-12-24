// Riding an elephant (doc 09 C10, doc 08 C11).  A working elephant stands with his keeper (mahavata) on open ground near a
// few places of the land; the keeper lends him, nobody owns or steals him.  He holds up a foreleg, the hero climbs to
// the neck behind the ears, and rides: walk, fast walk, and after a warning the charge, which tires him, throws men
// aside and drives horses and herds away.  He is heavy: he takes time to start, to stop and to turn.  He has a mind:
// fire, blows and pressing him too hard frighten him; he warns first, a calm hand helps, and if nothing is done he bolts
// for some seconds, or will not go at all.  Trampling peaceful people is adharma and brings the king's men (heat.js), and
// the keeper takes him back.  The numbers are in elephant_rules.js, the body in elephant_body.js, the words and voices in
// elephant_words.js.  Our own invention where the book is silent: the places, the keeper, the calling hand.
//
// All of it hangs on the hero's controls from outside: attachElephants(h) is the one call (hero.js), and what the buttons,
// the mount and the camera do while he sits up there is put in front of their own functions here, as rides.js does.
// While he rides, the elephant's record { pos, yaw, speed, stamina, state } is mount.horse (his own horse waits), so what
// asks "is he on a horse" goes on working.  In a room with other players (game.sabha) there is no elephant, only a line
// that says so.  ?elephant=0 turns it off; under a test driver he comes only when asked for (?elephant=1).
import * as THREE from 'three';
import { audio } from '../../audio/audio.js';
import { inPicture } from '../comings.js';
import { registerBlipKind } from '../../ui/radar_kinds.js';
import { ICON } from '../../ui/controls.js';
import { MOVES } from './body.js';
import { saddleOf, sitOn, layAhead } from './riding.js';
import { solidAt as tileSolid } from './mountcollide.js';
import { WATER_Y } from './moves.js';
import { BODY, SWEEP, TRUMPET, Elephant, impact, inBody, placeSteps } from './elephant_rules.js';
import { Beast } from './elephant_body.js';
import { ELE_WORDS, installSounds } from './elephant_words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
const _a = V(), _b = V(), _c = V(), _d = V();
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), ease = (k) => k * k * (3 - 2 * k);
const near = (a, b, k) => a + (b - a) * Math.min(1, k);
// a trunk, a prop or a solid thing at a place: of the built tile, or a tree of the land round the tiles (src/land)
const solidAt = (w, p, pad) => { if (!w.land) return tileSolid(w, p, pad); const k = w.toWorldKm(p); return w.tileAt(k.x, k.y) ? tileSolid(w, p, pad) : w.land.treeAt(p, pad); };
// where a keeper brings his elephant: the river steps, the roadside under the banyans, the elephant lines by the Yamuna, the catchers' camp
const PLACES = ['loc_hastina_ghat', 'loc_banyan_road_cutting', 'loc_elephant_lines', 'loc_kheda_camp'];
// (km) the bandit Vrika's camp is under the same banyan: the elephant stood in the middle of the fight.  65 m back toward the town
const BESIDE = { loc_banyan_road_cutting: [0.055, -0.035] };
const SEEN = 170, FAR = 230, SIGN = 600;               // m: he comes; he is taken away; his mark is on the map
const UP_S = 2.5, DOWN_S = 1.5, REACH = 1.7;
const ANGRY_S = 300;                                    // the keeper does not lend him again after people were trampled
const REVERED = /^(npc_)?(krishna|balarama|vyasa|narada|bhishma|drona|kripa|vidura|dhritarashtra|yudhishthira|kunti|gandhari|draupadi|subhadra)(\d+|_\w+)?$/;
const GAIT_WORD = { gait_trot: 'ele_g2', gait_canter: 'ele_g3' };
const FIRE = /fire|pyre|torch|flame|brazier/;

Object.assign(MOVES, {
  mahout: { legs: [0.5, -0.5, 0.75, 0.02, -1, -0.12, 1], armR: [0.25, -0.75, 0.6, -0.2, -0.35, 1, 1], armL: [-0.25, -0.75, 0.6, 0.2, -0.35, 1, 1], spine: [0, 0.14, 0] },
  mahout_climb: { legs: [0.15, -0.35, 0.95, 0.05, -1, 0.05, 0.9], armR: [0.25, 0.85, 0.5, 0, 0.8, 0.6, 1], armL: [-0.25, 0.75, 0.6, 0, 0.6, 0.8, 1], spine: [0, 0.2, 0] },
  mahout_down: { legs: [0.2, -0.95, 0.25, 0.05, -1, -0.1, 0.8], armR: [0.4, 0.5, 0.6, 0.1, 0.8, 0.5, 0.9], armL: [-0.4, 0.5, 0.6, -0.1, 0.8, 0.5, 0.9], spine: [0, 0.1, 0] },
  mahout_calm: { legs: [0.5, -0.5, 0.75, 0.02, -1, -0.12, 1], armR: [0.15, -0.45, 0.9, 0, -0.5, 0.9, 1], armL: [-0.25, -0.75, 0.6, 0.2, -0.35, 1, 1], spine: [0, 0.5, 0] },
});
ICON.elephant = '<path d="M3 19v-7a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5c0 3 0 6 3 6M3 19h3v-3h5v3h3v-5M13 8c-2 2-2 5 1 6"/><circle cx="16.4" cy="11" r=".6"/>';
ICON.ele_trumpet = '<path d="M3 15c5 0 7-2 8-6 1-3 4-4 6-2M11 9c1 3 0 6-3 9M17 11l4-2M17 14h4M16 17l4 2"/>';
ICON.ele_calm = '<path d="M7 20c-2-3-3-5-3-7l2-1 2 2V6a1.3 1.3 0 0 1 2.6 0v5V4.5a1.3 1.3 0 0 1 2.6 0V11 5.5a1.3 1.3 0 0 1 2.6 0V12 8a1.3 1.3 0 0 1 2.6 0v6c0 3-1 5-3 6z"/>';
ICON.ele_sweep = '<path d="M4 7c5-3 10-1 11 4 .6 3-1 6-4 7M11 18l4 .5M11 18l1-3.6M18 5c2 3 2.6 6 1.6 10"/>';
ICON.ele_charge = '<path d="M4 18l6-6-6-6M12 18l6-6-6-6"/>';

export class Elephants {
  constructor(h) {
    this.h = h; this.E = null; this.on = false; this.climb = null; this.stash = null; this.wantOff = false; this.cam = 0; this.hold = 0;
    this.t = 0; this.placeT = 2; this.finder = null; this.none = new Map(); this.crimeT = -99; this.angryAt = -1e9; this.said = {}; this.log = []; this.hits = []; this.tosses = []; this.fled = new Map(); this.busy = false; this.seq = 0;
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('elephant') : null;
    this.off = q === '0' || (typeof navigator !== 'undefined' && navigator.webdriver && q === null);
    registerBlipKind('elephant', { shape: 'disc', color: '#7d7f86', glyph: 'leaf', size: 11, label: { en: ELE_WORDS.en.ele_blip, hi: ELE_WORDS.hi.ele_blip } });
    installSounds(); this.hook();
  }
  get g() { return this.h.game; }
  get R() { return this.E && this.E.R; }
  inRoom() { const s = this.g && this.g.sabha; return !!(s && s.on); }
  play(name, gain, more = {}) { const x = this.E && this.E.x; if (!x) return; try { audio.play(name, { pos: _d.copy(x.pos).setY(x.pos.y + 1.6).clone(), gain, ref: 9, prio: 3, as: name, ...more }); } catch { /* no sound yet */ } }
  // a line, not the same one again within `gap` seconds
  tell(key, secs = 2.2, gap = 3) { if (this.t - (this.said[key] ?? -99) < gap) return; this.said[key] = this.t; this.h.say(key, secs); this.log.push(key); }

  // ================================================================ in front of the hero's own functions
  hook() {
    const h = this.h, m = h.mount, me = this;
    const wrap = (o, name, fn) => { const orig = o[name].bind(o); o[name] = (...a) => fn(orig, ...a); };
    wrap(h, 'contextAction', (orig) => {
      if (me.on) return me.climb ? null : 'dismount';
      const a = orig(); if (!me.near() || me.missionFirst()) return a;
      if (a === 'yield' || a === 'stand_up' || a === 'takedown' || a === 'takedown_kill' || a === 'close') return a;          // (a far journey to the next story, 'mission', gives way)
      const n = me.E.keeper; if (a === 'talk' && n && !n.gone && h.social.nearest() && h.social.nearest().ref === n && h.faceScore(me.g.sceneOf(n.pos)) < h.faceScore(me.step(_c)) - 0.4) return a;
      return 'ride_elephant';
    });
    wrap(h, 'doContext', (orig) => { if (me.on) return me.climb ? false : me.getOff(); return h.contextAction() === 'ride_elephant' ? me.getOn() : orig(); });
    wrap(h, 'w', (orig, k) => (me.on ? orig(me.word(k)) : orig(k)));
    wrap(h, 'shift', (orig, d) => { orig(d); me.shift(d); });
    wrap(h, 'update', (orig, dt, real) => { orig(dt, real); me.update(dt); });
    wrap(h, 'move', (orig, dt) => { const r = orig(dt); me.camera(dt); return r; });
    wrap(h.acts, 'layout', (orig, L, ctx, ui) => { orig(L, ctx, ui); me.layout(L, ctx); });
    for (const k of ['light', 'heavy']) wrap(h.melee, k, (orig, ...a) => (me.on ? me.sweep() : orig(...a)));      // no arm reaches the ground from up there: the elephant strikes
    wrap(m, 'drive', (orig, dt, s) => (me.on && m.riding ? me.drive(dt, s) : orig(dt, s)));
    // while he sits up there, mount.js looks after his own horse (it waits, or is still coming), not the elephant
    wrap(m, 'update', (orig, dt) => { if (!me.on) return orig(dt); const x = m.horse; m.horse = me.stash; m.riding = false; try { orig(dt); } finally { me.stash = m.horse; m.horse = x; m.riding = true; } });
    wrap(m, 'seat', (orig) => (me.on && m.riding ? me.seat() : orig()));
    wrap(m, 'shift', (orig, d) => { orig(d); if (me.on && me.stash) me.stash.pos.add(d); });
    wrap(m, 'swayFactor', (orig) => (me.on ? [1.1, 1.5, 2, 3][me.R.gait] : orig()));
    wrap(m, 'dismount', (orig, quiet) => { if (!me.on) return orig(quiet); if (quiet) { me.leave(); return true; } return me.getOff(); });
    const g = this.g; if (!g) return;
    wrap(g, 'interact', (orig, ...a) => (!me.on && h.contextAction() === 'ride_elephant' ? me.getOn() : orig(...a)));
    wrap(g, 'updatePrompt', (orig) => { orig(); if (!me.on && !g.inputLocked() && h.contextAction() === 'ride_elephant') g.hud.prompt('E', h.w('ride_elephant')); });
    // the bow from up there: the arrow and the aiming camera start where he sits, not on the ground under him
    for (const k of ['launchPoint', 'cameraUpdate']) wrap(g, k, (orig, ...a) => { if (!me.on || me.climb || !g.aiming) return orig(...a); const p = h.state.pos, x = p.x, y = p.y, z = p.z; p.copy(h.hero.obj.position); try { return orig(...a); } finally { p.set(x, y, z); } });
    // a blow meant for the rider: he sits high, the elephant feels most of it
    wrap(g.sys, 'hurtHero', (orig, n) => {
      if (!me.on || !(n > 0)) return orig(n);
      let from = null, bd = 9; for (const x of g.sys.foes()) if (x.task === 'fight_player') { const d = flat(g.sceneOf(x.pos), me.E.x.pos); if (d < bd) { bd = d; from = g.sceneOf(x.pos).clone().sub(me.E.x.pos); } }
      me.R.scare(n * 1.3, from); return orig(n * 0.35);
    });
    g.bus.on('MissionStarted', () => { if (me.on) { me.tell('ele_story', 2.6); me.leave(); } });
  }
  missionFirst() { const g = this.g; return !!(g && (g.triggers.offered || g.droppedNear() || this.h.social.missionWants())); }
  word(k) {
    const R = this.R; if (k === 'gait_stop' || k === 'gait_walk' || GAIT_WORD[k]) { if (R.mode === 'refuse') return 'ele_refuses'; if (R.mode === 'bolt') return 'ele_bolts'; if (R.mode === 'wind') return 'ele_wind'; if (R.uneasy) return 'ele_afraid'; }
    return GAIT_WORD[k] || k;
  }
  // the touch buttons up there: Faster (at a fast walk: Charge), Slower, Trumpet or Calm, the bow, Get off
  layout(L, ctx) {
    if (ctx === 'ride_elephant' && L.context) L.context[1] = 'elephant';
    if (!this.on || this.h.wheelOpen) return;
    const w = (k) => this.h.w(k), R = this.R; delete L.whistle;
    if (!L.attack || L.attack[0] !== 'draw') L.attack = ['attack', 'ele_sweep', w('ele_sweep')];
    if (this.climb) { for (const k of ['faster', 'slower', 'attack', 'third', 'context', 'second']) delete L[k]; return; }
    if (this.uneasy() && L.attack[0] === 'attack') delete L.attack;
    if (R.mode === 'bolt' || R.mode === 'refuse') { delete L.faster; delete L.slower; if (R.mode === 'bolt') delete L.context; }
    else if (L.faster && R.gait >= 2) { if (R.gait === 3 || R.mode === 'wind') delete L.faster; else L.faster = ['faster', 'ele_charge', w('ele_charge')]; }
    if (!this.h.bow.aiming) L.third = this.uneasy() ? ['ele_calm', 'ele_calm', w('ele_calm')] : ['ele_trumpet', 'ele_trumpet', w('ele_trumpet')];
  }
  uneasy() { const R = this.R; return R.uneasy || R.mode === 'bolt' || R.mode === 'refuse' || R.fear > 45; }

  // ================================================================ getting on
  // the ground beside his shoulder, on the hero's side of him
  step(out, side = this.sideOf(), a = 0.75, b = 1.45) { const x = this.E.x, s = Math.sin(x.yaw), c = Math.cos(x.yaw); return out.set(x.pos.x + s * a + c * b * side, x.pos.y, x.pos.z + c * a - s * b * side); }
  sideOf() { const x = this.E.x, p = this.h.state.pos; return (p.x - x.pos.x) * Math.cos(x.yaw) - (p.z - x.pos.z) * Math.sin(x.yaw) >= 0 ? 1 : -1; }
  near() {
    const h = this.h, E = this.E; if (!E || E.leaving || this.on || h.mount.riding || h.mount.driving || h.moves.swim || h.moves.air || h.carry.held) return false;
    const b = inBody(h.state.pos.x - E.x.pos.x, h.state.pos.z - E.x.pos.z, E.x.yaw, REACH); return b.in && b.along > -0.6 && Math.abs(h.state.pos.y - E.x.pos.y) < 1.4;
  }
  getOn() {
    const h = this.h, m = h.mount, E = this.E; if (!this.near()) return false;
    if (this.inRoom()) { this.tell('ele_room', 3, 1); return true; }
    if (performance.now() / 1000 - this.angryAt < ANGRY_S) { this.speak('s_ele_angry', 1); return true; }
    const s = this.sideOf(); if (h.acts.busy) h.acts.stop(); h.weapons.refresh(); h.melee.unlock(); if (h.moves.crouch) h.moves.crouch = false;
    this.stash = m.horse; m.horse = E.x; m.riding = true; m.gait = 0; E.x.state = 'ridden'; this.on = true; this.wantOff = false; this.hold = 0;
    E.left = false; E.R.yaw = E.x.yaw; E.R.gait = 0; E.R.speed = 0; E.R.mode = 'free';
    this.climb = { t: 0, dur: UP_S, up: true, s, from: h.state.pos.clone(), yaw: h.state.yaw };
    h.state.speed = 0; if (E.keeper) this.speak('s_ele_lend', 4); this.play('ele_rumble', 0.5); this.log.push('gets on');
    return true;
  }
  mounted() { const h = this.h, first = !this.toldOnce; this.toldOnce = true; if (first) { this.tell('ele_hello', 3.2); setTimeout(() => { if (this.on) this.tell('ele_hint', 3.4); }, 4200); } h.sound('mount'); this.log.push('sits'); }
  // free ground beside him for the way down: { p, s } or null
  landing() {
    const h = this.h, x = this.E.x, w = h.world; const L = this.E.lastSide || 1;
    for (const [s, a, b] of [[L, 0.7, 1.75], [-L, 0.7, 1.75], [L, -0.6, 1.85], [-L, -0.6, 1.85], [L, 0.9, 2.5], [-L, 0.9, 2.5]]) {
      const p = this.step(V(), s, a, b), y = w.heightAt(p, false); if (y === null || Math.abs(y - x.pos.y) > 1.1 || h.moves.waterDepth(p) > 0.9) continue; p.y = y;
      const top = w.heightAt(p, true); if (top !== null && top - y > 0.3) continue;
      const out = _a.set(Math.cos(x.yaw) * s, 0, -Math.sin(x.yaw) * s); if (h.wallAhead(x.pos, out, b + 0.3) || h.treeAt(p, 0.35) || solidAt(w, p, 0.35)) continue;
      return { p, s };
    }
    return null;
  }
  getOff() {
    const R = this.R; if (this.climb) return false;
    if (R.mode === 'bolt') { this.tell('ele_bolt', 2, 2); return false; }
    if (this.E.x.speed > 0.35) { this.wantOff = true; R.stop(); this.tell('ele_stay', 1.8); return true; }
    const L = this.landing(); this.wantOff = false; if (!L) { this.tell('ele_noroom', 2.2, 1); return false; }
    R.stop(); this.climb = { t: 0, dur: DOWN_S, up: false, s: L.s, to: L.p }; this.h.bow.setAim(false); this.log.push('gets off'); return true;
  }
  // he is on the ground: his own horse is his again, the keeper comes for the elephant
  leave(at = null) {
    const h = this.h, m = h.mount, E = this.E; if (!this.on) return;
    const L = at ? { p: at } : this.landing(), p = L ? L.p : h.freeSpot(this.step(V(), 1, 0.5, 2.2), 8, 0.5);
    this.on = false; this.climb = null; this.sw = null; this.lastPos = null; this.wantOff = false; m.riding = false; m.gait = 0; m.horse = this.stash; this.stash = null; E.x.state = 'left'; E.x.speed = 0; E.left = true; E.leftT = 0; E.R.stop();
    h.state.pos.copy(p); h.state.speed = 0; h.sound('land'); this.log.push('down');
  }

  // ================================================================ riding: once a frame in place of mount.drive
  drive(dt, steer) {
    const h = this.h, s = h.state, m = h.mount, E = this.E, R = E.R, x = E.x; this.driven = true;
    const inp = h.input;
    // somebody else moved the hero (a journey, a scene, a saved game): he is there, the elephant is not
    if (this.lastPos && !this.climb && flat(s.pos, this.lastPos) > 6) { this.log.push('taken away'); this.leave(s.pos.clone()); return; }
    if (this.climb) this.climbing(dt);
    else {
      if (inp.pressed('t:ele_trumpet') || inp.pressed('t:ele_calm') || inp.pressed('k:Space') || inp.pressed('p:2') || inp.pressed('k:KeyT')) { if (this.uneasy()) this.calm(); else this.trumpet(); }
      if (steer.faster) R.faster();
      if (steer.slower) R.slower();
    }
    if (!this.on) return;
    const free = !this.climb;
    let want = null; if (free && steer.dir) want = Math.atan2(steer.dir.x, steer.dir.z);
    if (this.wantOff && x.speed < 0.3) this.getOff();
    if (this.fireT === undefined || (this.fireT -= dt) <= 0) { this.fireT = 0.4; this.fire = this.fireNear(x.pos); }
    const fx = Math.sin(x.yaw), fz = Math.cos(x.yaw), H = (d) => h.world.heightAt(_a.set(x.pos.x + fx * d, x.pos.y, x.pos.z + fz * d), false);
    const hf = H(2.2), hb = H(-0.2), grade = hf !== null && hb !== null ? (hf - hb) / 2.4 : 0;
    const was = R.yaw; R.step(dt, { want, turn: free && !this.back ? steer.turn : 0, hold: free && !this.wantOff && steer.hold && (steer.mag > 0.5), fire: this.fire, grade, depth: h.moves.waterDepth(x.pos) });
    if (this.back > 0) { this.back -= dt; R.speed = Math.max(0, R.speed - dt * 3); }
    this.moveBody(dt, R, x, was, free && (steer.dir || steer.turn || steer.hold));
    m.gait = R.gait; x.stamina = R.stamina; x.speed = Math.max(0, x.v);
    s.yaw = x.yaw; s.speed = x.speed; s.pos.copy(x.pos);
    if (this.climb) this.climbPos(s.pos, true); (this.lastPos = this.lastPos || V()).copy(s.pos);
    this.swing(dt); this.pushPeople(dt); this.heard(R.events()); this.show(dt);
  }
  // he goes where his feet can: walls, trunks, deep water and banks stop him; stuck, he steps back
  moveBody(dt, R, x, was, pushed) {
    const h = this.h, yaw = R.yaw;
    if (yaw !== was && this.turnHits(x, was, yaw)) { R.yaw = was; R.yawRate = 0; this.stuck = (this.stuck || 0) + dt; }
    x.yaw = R.yaw; const fwd = _b.set(Math.sin(x.yaw), 0, Math.cos(x.yaw)); let v = this.back > 0 && R.speed < 0.2 ? -0.7 : R.speed;
    if (Math.abs(v) > 1e-3) {
      const why = this.blocked(x, fwd, Math.sign(v), Math.abs(v) * dt);
      if (!why) { x.pos.addScaledVector(fwd, v * dt); if (v > 0.4) this.stuck = 0; }
      else if (v < 0) { this.back = 0; v = 0; }
      else { R.hit(why === 'wall' || why === 'tree' || why === 'solid' || why === 'prop'); v = 0; h.state.blocked = why; this.stuck = (this.stuck || 0) + dt; if (why === 'deep') this.tell('ele_deep', 2, 5); else if (why === 'steep') this.tell('ele_steep', 2, 5); }
    }
    if (this.stuck > 0.3 && pushed && !(this.back > 0)) { this.back = 1.5; this.stuck = 0; }
    const gy = h.floorAt(x.pos, x.pos.y + 0.6); if (gy !== null) x.pos.y = Math.abs(gy - x.pos.y) > 1.5 ? gy : near(x.pos.y, gy, dt * 12);
    x.v = v;
  }
  blocked(x, fwd, sgn, step) {
    const h = this.h, w = h.world, reach = sgn > 0 ? BODY.front : -BODY.back, dir = _c.copy(fwd).multiplyScalar(sgn);
    const at = (d, side = 0) => _a.set(x.pos.x + dir.x * d + fwd.z * side, x.pos.y, x.pos.z + dir.z * d - fwd.x * side);
    const y1 = w.heightAt(at(reach + step), false), y0 = w.heightAt(at(reach - 0.8), false); if (y1 === null) return 'edge';
    if (h.moves.waterDepth(at(reach + step)) > BODY.ford) return 'deep';
    if (y0 !== null) { if (y1 - y0 > BODY.climb) return 'steep'; if (y0 - y1 > BODY.drop) return 'edge'; }
    for (const s of [-0.55, 0.55]) if (h.wallAhead(at(0, s).clone(), dir, reach + step - 0.15)) return 'wall';
    for (const d of [reach - 0.4, reach * 0.5]) { const hit = solidAt(w, at(d + step + 0.04), 0.62); if (hit && !solidAt(w, at(d), 0.62)) return hit; }
    if (sgn > 0 && h.moves.fenceAhead(x.pos, dir, reach + step, x.pos.y)) return 'fence';
    return null;
  }
  // turning on the spot swings his head and his tail: into a trunk or a wall that they did not touch before?
  turnHits(x, y0, y1) {
    const h = this.h, w = h.world;
    for (const d of [BODY.front - 0.35, BODY.back + 0.35]) {
      const p = _a.set(x.pos.x + Math.sin(y1) * d, x.pos.y, x.pos.z + Math.cos(y1) * d), q = _d.set(x.pos.x + Math.sin(y0) * d, x.pos.y, x.pos.z + Math.cos(y0) * d);
      if (solidAt(w, p, 0.58) && !solidAt(w, q, 0.58)) return true;
      const s = Math.sign(d); if (h.wallAhead(x.pos, _c.set(Math.sin(y1) * s, 0, Math.cos(y1) * s), Math.abs(d)) && !h.wallAhead(x.pos, _c.set(Math.sin(y0) * s, 0, Math.cos(y0) * s), Math.abs(d))) return true;
    }
    return false;
  }
  climbing(dt) {
    const C = this.climb; C.t += dt; this.E.lastSide = C.s; if (C.up) layAhead(this.h.hero.rig, this.saddle(), MOVES.mahout.legs);       // his clothes for the neck, a little on each frame
    if (C.t < C.dur) return; const up = C.up; this.climb = null; if (up) this.mounted(); else this.leave(C.to);
  }
  // the hero's feet on the way up: beside the shoulder, on the raised foreleg, hanging at the ear, astride.  ground: only
  // where he is on the ground plan (for the camera and state.pos)
  climbPos(out, ground = false) {
    const C = this.climb, x = this.E.x, k = clamp(C.t / C.dur, 0, 1), S = sitOn(V(), this.saddle(), this.h.hero.rig);
    const seq = C.up ? [[0, C.from], [0.3, this.step(V(), C.s, 0.95, 1.05)], [0.5, this.step(V(), C.s, 1.05, 0.72).add(V(0, 0.62, 0))], [0.8, this.step(V(), C.s, 0.95, 0.5).add(V(0, S.y - x.pos.y - 0.28, 0))], [1, S]]
      : [[0, S], [0.3, this.step(V(), C.s, 0.9, 0.62).add(V(0, S.y - x.pos.y - 0.25, 0))], [0.8, this.step(V(), C.s, 0.8, 1.15).add(V(0, 0.12, 0))], [1, C.to]];
    let i = 0; while (i < seq.length - 2 && k > seq[i + 1][0]) i++;
    const [a, p] = seq[i], [b, q] = seq[i + 1]; out.lerpVectors(p, q, ease(clamp((k - a) / (b - a), 0, 1)));
    if (ground) { const g = this.h.world.heightAt(out, false); out.y = g ?? x.pos.y; }
    return out;
  }
  // astride the neck, just behind the ears (riding.js: his own hips on the skin, his long clothes over it)
  saddle() { return saddleOf(this.E.B.o, { bone: 'seat_mahout' }); }
  // where the hero's body goes (mount.seat)
  seat() {
    const x = this.E.x, C = this.climb, saddle = this.saddle();
    if (C) {
      const k = C.t / C.dur, inward = x.yaw - C.s * Math.PI / 2, blend = C.up ? clamp((k - 0.78) / 0.2, 0, 1) : clamp(1 - k / 0.25, 0, 1);
      let y = C.up && k < 0.15 ? C.yaw + Math.atan2(Math.sin(inward - C.yaw), Math.cos(inward - C.yaw)) * (k / 0.15) : inward; y += Math.atan2(Math.sin(x.yaw - y), Math.cos(x.yaw - y)) * ease(blend);
      return { pos: this.climbPos(V()), yaw: y, saddle: blend > 0.6 ? saddle : null, pose: blend > 0.6 ? 'mahout' : C.up ? (k < 0.18 ? 'mahout_walk' : 'mahout_climb') : k > 0.92 ? 'mahout_walk' : 'mahout_down' };
    }
    return { pos: sitOn(V(), saddle, this.h.hero.rig, x.speed || 0), saddle, yaw: x.yaw + this.E.B.lead * 0.35, pose: this.calmT > 0 ? 'mahout_calm' : 'mahout' };
  }
  camera(dt) {
    const s = this.h.state; const c = this.climb, want = this.on ? (c ? (c.up ? ease(c.t / c.dur) : 1 - ease(c.t / c.dur)) : 1) : 0;
    this.cam = c ? want : near(this.cam, want, dt * 3); if (this.cam < 0.004) { this.cam = 0; return; }
    const R = this.R, run = R && this.on ? clamp((R.speed - 3) / 2.6, 0, 1) : 0, still = (this.h.c.tune && this.h.c.tune.motion) === 0;
    // down beside him: the camera comes round to the hero's side, else the elephant stands before it
    if (c && !c.up) { const y = this.E.x.yaw - c.s * (Math.PI / 2 - 0.55), d = Math.atan2(Math.sin(y - s.camYaw), Math.cos(y - s.camYaw)); if (Math.abs(d) > 0.7) s.camYaw += Math.sign(d) * Math.min(Math.abs(d) - 0.7, dt * 3); }
    this.kick = Math.max(0, (this.kick || 0) - dt * 5);
    s.camLift = near(s.camLift === 1.05 ? 0 : s.camLift, 2.0, this.cam) - (still ? 0 : 0.05 * this.kick * run); s.camFar = near(s.camFar === 1.15 ? 1 : s.camFar, 1.85 + 0.2 * run, this.cam);
  }

  // ================================================================ what he feels and does
  trumpet() {
    if (!this.R.trumpet()) return; const x = this.E.x, h = this.h; this.E.B.trumpet(0.25); this.play('ele_trumpet', 1, { ref: 16, delay: 0.55 }); h.buzz(60);
    this.noise(TRUMPET.radius, 'trumpet'); this.scareBeasts(TRUMPET.radius + 6);
    for (const a of h.actorsNear(x.pos, TRUMPET.foeM)) if (!a.down && h.melee.isFoe(a)) { const p = a.pos(_a), b = inBody(p.x - x.pos.x, p.z - x.pos.z, x.yaw); if (b.along > 0) { h.melee.stagger(a, 0.9); this.log.push('foe stops'); } }
  }
  calm() { if (!this.R.calm()) return; this.calmT = 0.9; this.play('ele_rumble', 0.7); this.h.buzz(20); }
  noise(radius, kind) { if (this.g) this.g.bus.emit('Commotion', { pos: this.E.x.pos.clone(), radius, kind: 'elephant', why: kind }); }
  heard(ev) {
    for (const e of ev) {
      this.log.push(e.kind + (e.why ? ' ' + e.why : ''));
      if (e.kind === 'wind') { this.E.B.trumpet(0.35, 2.1); this.play('ele_snort', 0.9); this.play('ele_trumpet', 0.85, { ref: 14, delay: 0.35, rate: 1.12 }); this.noise(15, 'warning'); this.scareBeasts(16); }
      else if (e.kind === 'charge') { this.h.buzz(50); this.noiseT = 0; }
      else if (e.kind === 'charge_end' && e.why === 'tired') this.tell('ele_tired', 2);
      else if (e.kind === 'no') this.tell(e.why === 'tired' ? 'ele_tired' : 'ele_no', 2, 1.5);
      else if (e.kind === 'refuse') { this.tell('ele_refuse', 2.6); this.play('ele_snort', 0.8); }
      else if (e.kind === 'warn') { this.tell('ele_warn', 2.6, 1); this.play('ele_snort', 1); this.h.buzz(80); }
      else if (e.kind === 'bolt') { this.tell('ele_bolt', 3, 1); this.E.B.trumpet(0.35, 2.4); this.play('ele_trumpet', 1, { ref: 16, delay: 0.2 }); this.h.buzz(150); this.noise(18, 'bolt'); this.scareBeasts(20); }
      else if (e.kind === 'balk') { this.tell('ele_fire', 2.2); this.play('ele_snort', 0.8); }
      else if (e.kind === 'spent') this.tell('ele_spent', 2.4);
      else if (e.kind === 'settled') this.tell('ele_settled', 1.8);
      else if (e.kind === 'crash') { this.play('hit_wood', 0.9); this.h.buzz(90); this.kick = 1; }
    }
  }
  sweep() {
    if (this.climb || !this.R.sweep()) return false; const x = this.E.x; this.sw = { t: 0, s: (this.swS = -(this.swS || 1)), done: false };
    this.play('ele_snort', 0.8, { rate: 1.15 }); try { audio.play('arrow_whoosh', { pos: _d.copy(x.pos).setY(x.pos.y + 1.5).clone(), gain: 0.7, ref: 6, prio: 2, rate: 0.55, delay: 0.28, as: 'ele_swing' }); } catch { /* */ } return true;
  }
  swing(dt) {
    const S = this.sw; if (!S) return; S.t += dt; if (S.t >= SWEEP.dur) { this.sw = null; return; } if (S.done || S.t < SWEEP.hit) return; S.done = true;
    const h = this.h, x = this.E.x, c = Math.cos(x.yaw), s = Math.sin(x.yaw); let n = 0;
    for (const a of h.actorsNear(_b.set(x.pos.x + s * 2.6, x.pos.y, x.pos.z + c * 2.6).clone(), 3.4)) {
      if (a.down || a.gone || this.tosses.some((T) => T.a === a)) continue; const p = a.pos(_a), b = inBody(p.x - x.pos.x, p.z - x.pos.z, x.yaw); if (b.along < 0.9 || b.along > BODY.front + SWEEP.reach || Math.abs(b.side) > 2.3 || Math.abs(p.y - x.pos.y) > 2) continue;
      this.strike(a, 'sweep', { ...b, side: S.s }); if (++n >= 4) break;
    }
  }
  // the nearest fire: a burning thing of the mission, a man with a torch, a hearth of a yard (that he fears only close by)
  fireNear(p) {
    const g = this.g; let best = null; const see = (q, k) => { const d = Math.hypot(q.x - p.x, q.z - p.z) * k; if (d < 7 && (!best || d < best.d)) best = { d, x: q.x - p.x, z: q.z - p.z }; };
    if (g) {
      for (const [id, o] of g.props) if (o && o.pos && !o.gone && FIRE.test(`${id} ${o.model || ''}`)) see(g.sceneOf(o.pos), 1);
      for (const n of g.npcs.values()) if (!n.gone && !n.down && !n.dead && FIRE.test(`${n.npcId || ''} ${n.localId || ''} ${n.model || ''}`)) see(g.sceneOf(n.pos), 1.2);
    }
    for (const e of this.h.world.tiles.values()) {
      const ox = e.group.position.x, oz = e.group.position.z; if (Math.abs(ox - p.x) > 1500 || Math.abs(oz - p.z) > 1500) continue;
      if (!e._hearths) e._hearths = (e.place.life || []).filter((t) => t.id === 'hearth'); for (const t of e._hearths) see({ x: ox + t.pos[0], z: oz - t.pos[1] }, 2.2);
    }
    for (const q of this.testFires || []) see(q, 1);
    return best;
  }
  how() { const R = this.R, v = R.speed; return R.mode === 'bolt' && v > 2.4 ? 'bolt' : R.mode === 'charge' && v > 4.3 ? 'charge' : v > 2.6 ? 'fast' : 'walk'; }
  // people in his way: at a walk they are moved aside, in a charge thrown
  pushPeople(dt) {
    const h = this.h, x = this.E.x, how = this.on ? this.how() : 'walk', now = this.t;
    for (const a of h.actorsNear(x.pos, 3.2)) {
      if (a.down || a.gone || this.tosses.some((T) => T.a === a)) continue;
      const p = a.pos(_a), b = inBody(p.x - x.pos.x, p.z - x.pos.z, x.yaw, 0.32); if (!b.in || Math.abs(p.y - x.pos.y) > 2) continue;
      const fresh = now - (a.eleT ?? -99) > 1.6;
      if (how !== 'walk' && b.along > 0.2 && fresh) { a.eleT = now; this.strike(a, how, b); continue; }
      const side = b.side >= 0 ? 1 : -1, c = Math.cos(x.yaw), s = Math.sin(x.yaw), r = BODY.half + 0.34, q = V(x.pos.x + s * b.along + c * r * side, p.y, x.pos.z + c * b.along - s * r * side);
      const y = h.world.heightAt(q, false); if (y === null || Math.abs(y - p.y) > 0.8) continue; q.y = y; a.setPos(q);
    }
    void dt;
  }
  strike(a, how, b) {
    const h = this.h, g = this.g, x = this.E.x, foe = h.melee.isFoe(a), own = a.kind === 'mission' && (a.ref.model === 'rides' || a.ref === this.E.keeper);
    const r = impact({ foe, revered: a.revered ?? (REVERED.test(a.rosterId || '') && !foe), story: a.kind === 'mission' && !foe && !own }, how);
    if (h.social.menu && h.social.menu.a === a) h.social.close();
    const side = b.side >= 0 ? 1 : -1, dir = V(Math.cos(x.yaw) * side * 0.85 + Math.sin(x.yaw) * 0.6, 0, -Math.sin(x.yaw) * side * 0.85 + Math.cos(x.yaw) * 0.6).normalize();
    let m = r.toss; const from = a.pos(V()); if (h.wallAhead(from, dir, m)) m = 0.4; const to = from.clone().addScaledVector(dir, m), y = h.world.heightAt(to, false); if (y === null || Math.abs(y - from.y) > 1.5) to.copy(from); else to.y = y;
    const free = a.kind === 'walker' && !a.ref.busy; if (free) a.ref.busy = true;
    this.tosses.push({ a, t: 0, dur: r.aside ? 0.4 : 0.55, from, to, high: r.aside ? 0 : m * 0.2, down: r.down && a.kind === 'walker', busy: free });
    if (!r.aside) { try { audio.play('hit_body', { pos: from.clone().add(V(0, 1, 0)), gain: 1, ref: 6, prio: 2, as: 'ele_hit' }); } catch { /* */ } h.buzz(60); this.kick = 1; }
    this.hits.push({ who: a.name(), how, foe, aside: !!r.aside, down: !!r.down }); this.log.push(`${how} hits ${a.name()}${r.aside ? ' (steps aside)' : ''}`);
    h.melee.stagger(a, foe ? 1.4 : 0.6);
    if (!g) return;
    if (r.dmg) g.sys.damage(a.ref, r.dmg, true, false);
    if (r.crime) g.bus.emit('Crime', { kind: r.crime, pos: from.clone(), victimId: a.id, witnessed: undefined, vehicle: 'elephant' });
    if (r.dharma && this.t - this.crimeT > (how === 'fast' || how === 'sweep' ? 6 : 0.4)) { this.crimeT = this.t; h.addDharma(r.dharma, how === 'fast' || how === 'sweep' ? 'knocked a person down' : how === 'bolt' ? 'a frightened elephant hurt a person' : 'trampled a person'); }
    if (r.down && how === 'charge') this.angryAt = performance.now() / 1000;
    if (r.crime) this.noise(20, 'hit');
  }
  tumble(dt) {
    for (let i = this.tosses.length - 1; i >= 0; i--) {
      const T = this.tosses[i], a = T.a; T.t += dt; const k = Math.min(1, T.t / T.dur);
      if (a.gone) { this.tosses.splice(i, 1); continue; }
      _a.lerpVectors(T.from, T.to, 1 - (1 - k) * (1 - k)); _a.y += Math.sin(k * Math.PI) * T.high; a.setPos(_a);
      if (T.down && !a.ref.dead) a.obj.rotation.z = Math.PI / 2 * ease(k);
      if (k < 1) continue; this.tosses.splice(i, 1);
      if (T.down) { a.ref.down = true; this.h.acts.downs.push({ a, until: performance.now() + 14000 }); } else if (T.busy) a.ref.busy = false;
    }
  }
  // horses, cattle and goats near him run a little way and stop to look
  scareBeasts(r) {
    const h = this.h, x = this.E.x, A = h.world.animals;
    if (A && A.live) for (const [key, a] of A.live) { if (this.fled.size > 7) break; if (this.fled.has(key) || flat(a.o.position, x.pos) > r) continue; const away = Math.atan2(a.o.position.x - x.pos.x, a.o.position.z - x.pos.z) + (Math.random() - 0.5) * 0.8; this.fled.set(key, { a, yaw: away, t: 0, dur: 2.6 + Math.random() * 1.6, pace: a.pace }); }
    for (const o of [this.stash, !this.on && h.mount.horse]) if (o && o.H && o.state === 'waiting' && flat(o.pos, x.pos) < r) { o.state = 'shy'; o.shyT = 2.4; o.yaw = Math.atan2(o.pos.x - x.pos.x, o.pos.z - x.pos.z); this.shy = o; }
    for (const R of h.rides.list) if (!R.taken && R.route && flat(R.x.pos, x.pos) < r) { const g = R.route.toB ? R.route.b : R.route.a; if (flat(g, x.pos) < flat(R.x.pos, x.pos)) R.route.toB = !R.route.toB; }
  }
  runBeasts(dt) {
    const h = this.h, w = h.world, A = w.animals;
    for (const [key, f] of this.fled) {
      const a = f.a; if (!A.live.has(key) || A.live.get(key) !== a) { this.fled.delete(key); continue; }
      if (!f.t) { a.pace = null; const s = A.src.get(a.id), c = s && (THREE.AnimationClip.findByName(s.g.animations, 'trot') || THREE.AnimationClip.findByName(s.g.animations, 'walk')); f.v = c && c.name === 'trot' ? 3.4 : 2.2; if (c) { a.mixer.stopAllAction(); const act = a.mixer.clipAction(c); act.reset(); act.timeScale = c.name === 'trot' ? 1.2 : 1.8; act.play(); } }
      f.t += dt; const p = a.o.position, sp = f.v * Math.min(1, f.t * 3); _a.set(p.x + Math.sin(f.yaw) * sp * dt, p.y, p.z + Math.cos(f.yaw) * sp * dt); const y = w.heightAt(_a, false);
      const ok = y !== null && Math.abs(y - p.y) < 0.5 && !solidAt(w, _a, 0.5) && h.moves.waterDepth(_a) < 0.4 && !((f.n = (f.n || 0) + 1) % 5 === 0 && h.wallAhead(p, _c.set(Math.sin(f.yaw), 0, Math.cos(f.yaw)), 1.2));
      if (ok) { p.set(_a.x, y, _a.z); a.base.x = p.x; a.base.y = y; a.base.z = p.z; } else f.yaw += 1.1;
      a.base.rot = f.yaw; a.o.rotation.y = f.yaw;
      if (f.t > f.dur) { this.fled.delete(key); a.pace = f.pace && { ...f.pace, s: 0 }; const s = A.src.get(a.id), c = s && THREE.AnimationClip.findByName(s.g.animations, f.pace ? 'walk' : 'idle'); if (c) { a.mixer.stopAllAction(); a.mixer.clipAction(c).reset().play(); } }
    }
    const o = this.shy; if (o) { o.shyT -= dt; if (o.state !== 'shy') this.shy = null; else if (o.shyT <= 0) { o.state = 'waiting'; o.speed = 0; this.shy = null; } else { o.speed = 3.6; _a.set(o.pos.x + Math.sin(o.yaw) * 3.6 * dt, o.pos.y, o.pos.z + Math.cos(o.yaw) * 3.6 * dt); const y = w.heightAt(_a, false); if (y !== null && !h.wallAhead(o.pos, _c.set(Math.sin(o.yaw), 0, Math.cos(o.yaw)), 1.6) && h.moves.waterDepth(_a) < 0.5) o.pos.set(_a.x, y, _a.z); else o.shyT = 0; } }
  }

  // ================================================================ the body as it is drawn
  show(dt) {
    const E = this.E, x = E.x, R = E.R, B = E.B, w = this.h.world; this.calmT = Math.max(0, (this.calmT || 0) - dt);
    const fx = Math.sin(x.yaw), fz = Math.cos(x.yaw), H = (a, b) => w.heightAt(_a.set(x.pos.x + fx * a + fz * b, x.pos.y, x.pos.z + fz * a - fx * b), false) ?? x.pos.y;
    // he stands on the ground as it lies: the feet before and behind, and a little to the sides
    const f = H(0.8, 0), b = H(-0.95, 0), l = H(0, 0.55), r = H(0, -0.55), k = E.fresh ? dt * 6 : 1; E.fresh = true;
    E.pitch = near(E.pitch || 0, clamp(-Math.atan2(f - b, 1.75), -0.4, 0.4), k); E.roll = near(E.roll || 0, clamp(Math.atan2(l - r, 1.1), -0.12, 0.12), k); E.y = near(E.y ?? x.pos.y, (f + b) / 2, E.y === undefined ? 1 : dt * 14);
    B.o.position.set(x.pos.x, E.y, x.pos.z); B.o.rotation.set(E.pitch, x.yaw, E.roll);
    const uneasy = R.uneasy || R.mode === 'bolt' || R.mode === 'wind', c = this.climb && this.on ? this.climb : null, v = x.v || 0;
    B.animate(dt, { v, w: R.yawRate, graze: !this.on && !E.left && E.grazeT > 0, alarm: R.mode === 'charge' ? 0.8 : uneasy ? 1 : 0, sweep: this.sw ? { k: this.sw.t / SWEEP.dur, s: this.sw.s } : null, lift: c && c.up && c.t / c.dur < 0.72 ? (c.s > 0 ? 'L' : 'R') : null, shake: R.mode === 'refuse' ? 1 : R.uneasy && Math.abs(v) < 0.5 ? 0.5 : 0 });
    // the weight of a foot coming down: the sound, the dust, at a charge the ground
    if (B.stepped.length) for (const q of B.stepped) {
      const fast = clamp((v - 1.6) / 4, 0, 1), p = V(x.pos.x + fx * (q.z + 0.3), x.pos.y, x.pos.z + fz * (q.z + 0.3));
      try { audio.play('ele_step', { pos: p, gain: 0.35 + 0.6 * fast, ref: 7, prio: 1, rate: 0.92 + Math.random() * 0.16, as: 'ele_step' }); } catch { /* */ }
      if (this.h.moves.waterDepth(p) > 0.1) { if (fast > 0.1) this.h.sound('splash', p); } else if (fast > 0.25) { const G = this.g && this.g.guide && this.g.guide.ground; if (G && G.blow) { p.y = (w.heightAt(p, false) ?? p.y) + 0.15; G.blow(p, V(-fx * v * 0.12, 0.45 + 0.3 * fast, -fz * v * 0.12), 1.2 + 1.3 * fast, 1.3); } }
      if (fast > 0.6 && this.on) this.kick = 1;
    }
  }

  // ================================================================ every frame, after the people
  update(dt) {
    this.t += dt; const h = this.h, g = this.g, E = this.E; if (dt <= 0) return;
    this.tumble(dt); this.runBeasts(dt);
    if (this.on && this.inRoom()) { this.leave(); this.tell('ele_room', 3); }
    if (this.on && !h.mount.riding) this.on = false;
    if (E) {
      const x = E.x;
      if (!this.on || !this.driven) {
        // left to himself (or the test's autopilot moves the hero): he stands, eats, or walks home with his keeper
        // (on the ground, asked twice a second: he was set down before the place had come to a slow phone, and stood 3 m under
        // the real ground for good: nothing to see, and no Climb beside him)
        if (!this.on && (E.groundT = (E.groundT || 0) - dt) <= 0) { E.groundT = 0.5; const gy = h.c.floorAt(x.pos, x.pos.y + 0.6); if (gy !== null && Math.abs(gy - x.pos.y) > 0.6) { x.pos.y = gy; E.y = undefined; } }
        if (!this.on) { E.R.rest(dt); x.v = 0; this.walkHome(E, dt); E.grazeT = (E.grazeT ?? 4) - dt; if (E.grazeT < -9) E.grazeT = 14; this.pushPeople(dt); this.keepHeroOut(); } else x.v = x.speed || 0;
        const seen = inPicture(h.camera, x.pos, 4, 200); E.skip = (E.skip || 0) + dt; if (this.on || seen || E.skip > 0.5) { this.show(Math.min(E.skip, 0.2)); E.skip = 0; } E.B.o.visible = true;
      } else if (this.R.mode === 'charge' || this.R.mode === 'bolt') { this.noiseT = (this.noiseT || 0) - dt; if (this.noiseT <= 0) { this.noiseT = 1.4; this.noise(13, 'coming'); this.scareBeasts(13); } }
      this.keeperDo(E, dt);
    }
    this.driven = false;
    if ((this.placeT -= dt) <= 0) { this.placeT = 1; this.places(); }
    if (this.finder && !this.busy) this.find();
    void g;
  }
  // the hero on foot does not walk through him
  keepHeroOut() {
    const h = this.h, x = this.E.x, s = h.state; if (h.mount.riding || h.mount.driving || Math.abs(s.pos.y - x.pos.y) > 2) return;
    const b = inBody(s.pos.x - x.pos.x, s.pos.z - x.pos.z, x.yaw, 0.3); if (!b.in) return;
    const ax = x.pos.x + Math.sin(x.yaw) * b.a, az = x.pos.z + Math.cos(x.yaw) * b.a; let dx = s.pos.x - ax, dz = s.pos.z - az; const d = Math.hypot(dx, dz) || 1; if (d < 0.02) { dx = Math.cos(x.yaw); dz = -Math.sin(x.yaw); }
    const q = _a.set(ax + dx / d * (BODY.half + 0.3), s.pos.y, az + dz / d * (BODY.half + 0.3)), y = h.world.heightAt(q, false); if (y === null || y - s.pos.y > 0.7) return; if (Math.abs(y - s.pos.y) < 0.7) q.y = y;
    s.pos.copy(q); if (!h.mount.riding) h.hero.obj.position.set(q.x, h.hero.obj.position.y, q.z);
  }

  // ================================================================ the keeper
  speak(key, gap = 6) {
    const E = this.E, n = E && E.keeper; if (this.t - (this.said[key] ?? -99) < gap) return; this.said[key] = this.t;
    const L = this.h.w(key), line = Array.isArray(L) ? L[(E.lines = (E.lines || 0) + 1) % L.length] : L; this.log.push(key);
    if (n && !n.gone && flat(this.g.sceneOf(n.pos), this.h.state.pos) < 25) this.h.social.say(this.h.actorFor('mission', n), line); else this.h.toast(line, 2.4);
  }
  keeperDo(E, dt) {
    const g = this.g, n = E.keeper, h = this.h, x = E.x; if (!g || !n) return; if (n.gone) { E.keeper = null; return; }
    if (n.loaded && !E.dressed) { E.dressed = true; h.rides.cloth(n, { Dhoti: [0.6, 0.55, 0.42], Uttariya: [0.42, 0.2, 0.05], Sash: [0.42, 0.2, 0.05] }); }
    if (n.down || n.dead || this.on) return;
    const p = g.sceneOf(n.pos), stand = _b.set(x.pos.x + Math.sin(x.yaw) * 1.9 - Math.cos(x.yaw) * 1.25, 0, x.pos.z + Math.cos(x.yaw) * 1.9 + Math.sin(x.yaw) * 1.25);
    if (E.left) {
      E.leftT += dt;
      if (flat(p, x.pos) < 3.2) { E.left = false; n.task = null; n.taskArgs = null; this.speak(performance.now() / 1000 - this.angryAt < 60 ? 's_ele_angry' : 's_ele_back', 3); E.homeT = 6; return; }
      // far behind and out of sight: he has walked after them meanwhile
      if (E.leftT > 5 && flat(p, x.pos) > 45 && !inPicture(h.camera, p, 2, 90)) { const s = h.state, q = h.freeSpot(_a.set(s.pos.x - Math.sin(s.camYaw) * 26, s.pos.y, s.pos.z - Math.cos(s.camYaw) * 26).clone(), 10, 0.5); if (h.world.heightAt(q, false) !== null) g.placeNpc(n, q.sub(g.root.position)); }
      if ((E.walkT = (E.walkT || 0) - dt) <= 0) { E.walkT = 3; h.rides.walkTo(n, stand, flat(p, x.pos) > 12); }
      return;
    }
    if (E.home && E.homeT !== undefined) return;             // (walkHome leads them)
    if (!n.task) { const d = Math.atan2(h.state.pos.x - p.x, h.state.pos.z - p.z), y = flat(h.state.pos, p) < 9 ? d : x.yaw + Math.PI * 0.75; n.yaw += Math.atan2(Math.sin(y - n.yaw), Math.cos(y - n.yaw)) * Math.min(1, dt * 3); n.obj.rotation.y = n.yaw; }
  }
  // given back away from his place: the keeper walks him home if it is not too far, else they stay where they are
  walkHome(E, dt) {
    if (E.homeT === undefined) return; if ((E.homeT -= dt) > 0) return;
    const x = E.x, d = flat(x.pos, E.home.pos), n = E.keeper, h = this.h;
    if (!n || n.gone || d < 2.5 || d > 140 || E.R.uneasy || (E.homeS = (E.homeS || 0) + dt) > 120) { E.homeT = undefined; E.homeS = 0; if (n && !n.gone) { n.task = null; n.taskArgs = null; } if (d >= 2.5) E.home = { pos: x.pos.clone(), yaw: x.yaw }; return; }
    if (flat(h.state.pos, x.pos) < 2.8 && !this.on) { x.v = 0; return; }                         // somebody wants to climb on
    const y0 = x.yaw, want = Math.atan2(E.home.pos.x - x.pos.x, E.home.pos.z - x.pos.z), dy = Math.atan2(Math.sin(want - x.yaw), Math.cos(want - x.yaw)), w = clamp(dy, -0.35, 0.35), fwd = _b;
    E.R.speed = near(E.v2 || 0, Math.abs(dy) > 0.9 ? 0.8 : 1.4, dt); E.v2 = E.R.speed; x.yaw += w * dt; if (this.turnHits(x, y0, x.yaw)) x.yaw = y0; fwd.set(Math.sin(x.yaw), 0, Math.cos(x.yaw));
    if (this.blocked(x, fwd, 1, E.v2 * dt)) { E.homeT = undefined; E.home = { pos: x.pos.clone(), yaw: x.yaw }; E.v2 = 0; n.task = null; return; }
    x.pos.addScaledVector(fwd, E.v2 * dt); const gy = h.floorAt(x.pos, x.pos.y + 0.6); if (gy !== null) x.pos.y = gy; x.v = E.v2; E.R.yaw = x.yaw; E.R.yawRate = w; E.grazeT = 0;
    if ((E.walkT = (E.walkT || 0) - dt) <= 0) { E.walkT = 2; h.rides.walkTo(n, _a.set(x.pos.x + fwd.x * 6 - fwd.z * 1.4, 0, x.pos.z + fwd.z * 6 + fwd.x * 1.4), false); }
  }

  // ================================================================ where he is to be found
  quiet() { const g = this.g; return !!g && !g.runner.busy && !g.cine && !(g.autopilot && g.autopilot.on) && !g.inputLocked() && !this.inRoom(); }
  // a place whose town or spot is on the land round the tiles (rawLocation knows the towns of the loaded tiles only)
  onLand(id) {
    const L = this.h.world.land, l = this.g.locs.get(id), at = l && l.at; if (!L || !at) return null; const S = L.spec, b = S.settlements.find((q) => q.id === at.settlement) || S.pois.find((q) => q.id === at.poi); if (!b) return null;
    const o = Array.isArray(l.offset_m) ? l.offset_m : [0, 0]; return { x: b.x + o[0] / 1000, y: b.y + o[1] / 1000 };
  }
  km(id) { const g = this.g, d = this.none.get(id); if (d !== undefined && d !== 'tried') return d; let p = null; try { p = g.rawLocation(id, 0) || this.onLand(id); } catch { /* not in this data */ } if (p && BESIDE[id]) p = { ...p, x: p.x + BESIDE[id][0], y: p.y + BESIDE[id][1] }; if (p && Number.isFinite(p.x) && (this.h.world.tileAt(p.x, p.y) || (this.h.world.land && this.h.world.land.inside(p.x, p.y)))) { p = { x: p.x, y: p.y, id }; this.none.set(id, p); } return p; }
  places() {
    const h = this.h, g = this.g; if (!g || this.off) return; const s = h.state, E = this.E;
    if (E) {
      const far = flat(E.x.pos, s.pos);
      if (!this.on && (far > FAR || (g.runner.busy && far > 25) || E.leaving) && !inPicture(h.camera, E.x.pos, 4, 260)) this.remove();
      else if (!this.on) g.hud.setBlip('elephant', { pos: this.kmOf(E.x.pos), kind: 'elephant' }); else g.hud.clearBlip('elephant');
      this.sign = !this.on; return;
    }
    if (!this.quiet() || this.finder || this.busy) { if (!this.quiet() && this.sign) { this.sign = false; g.hud.clearBlip('elephant'); } return; }
    let best = null, bd = SIGN; for (const id of PLACES) { const p = this.km(id); if (!p || this.no && this.no.has(id)) continue; const q = h.world.toLocal(p.x, p.y), d = flat(q, s.pos); if (d < bd) { bd = d; best = { p, q }; } }
    if (!best) { if (this.sign) { this.sign = false; g.hud.clearBlip('elephant'); } return; }
    this.sign = true; g.hud.setBlip('elephant', { pos: { x: best.p.x, y: best.p.y }, kind: 'elephant' });
    if (bd < SEEN) this.seek(best.p);
  }
  kmOf(p) { const k = this.h.world.toWorldKm(p); return { x: k.x, y: k.y }; }
  // open ground round a place (km), a few tries a frame
  seek(p, r = 75, room = 7.5) {
    const h = this.h, w = h.world, k = { x: p.x, y: p.y }, o = () => w.toLocal(k.x, k.y);
    const at = (x, z) => { const c = o(); return _a.set(c.x + x, 0, c.z + z); };
    const ground = (x, z) => { const y = w.heightAt(at(x, z), false); if (y !== null) return y; return null; };
    const solid = (x, z, R) => { const q = at(x, z), y = w.heightAt(q, false), top = w.heightAt(q, true); return (y !== null && top !== null && top - y > 0.3) || !!h.treeAt(q, R) || !!solidAt(w, q, Math.min(R, 4)); };
    const wall = (x, z, b, d) => { const q = at(x, z).clone(); q.y = w.heightAt(q, false) ?? 0; return !!h.wallAhead(q, V(Math.sin(b), 0, Math.cos(b)), d); };
    this.finder = { it: placeSteps(ground, solid, { r, room, dry: WATER_Y + 0.3, wall }), k, id: p.id, room };
  }
  find() {
    const F = this.finder, end = performance.now() + 2; let r; do { r = F.it.next(); } while (!r.done && performance.now() < end); if (!r.done) return;
    this.finder = null; if (!r.value && F.room > 5) { this.seek({ ...F.k, id: F.id }, 75, 4.5); return; } if (!r.value) { (this.no = this.no || new Set()).add(F.id); this.log.push('no room at ' + F.id); return; }
    const c = this.h.world.toLocal(F.k.x, F.k.y); this.spawn(V(c.x + r.value.x, r.value.y, c.z + r.value.z), r.value.yaw, F.id);
  }
  async spawn(pos, yaw, id = 'here', force = false) {
    const h = this.h, w = h.world, g = this.g; if (this.busy || this.E) return null; this.busy = true;
    try {
      const k = this.kmOf(pos), src = w.animals && await w.animals.need('elephant_work'); if (!src || !src.g) { this.off = true; this.log.push('no model'); return null; }
      const p = w.toLocal(k.x, k.y); p.y = w.heightAt(p, false) ?? pos.y;                              // (the origin may have moved while the model came)
      if (!force && inPicture(h.camera, p, 3, 110)) { this.placeT = 2; return null; }                  // not before his eyes
      const B = new Beast(src, w.animals.shadows), x = { pos: p, yaw, speed: 0, v: 0, stamina: 100, state: 'world', elephant: true };
      const E = this.E = { id: 'elephant' + (++this.seq), place: id, x, B, R: new Elephant(), keeper: null, home: { pos: p.clone(), yaw }, grazeT: 6 }; E.R.yaw = yaw;
      h.scene.add(B.o); this.show(0);
      if (g) {
        const nid = g.spawnNpc({ npcId: 'npc_x_ride_groom', model: 'rides', localId: 'elephant_keeper', entityId: E.id + '_keeper', location: null }), n = g.npcs.get(nid); n.npcId = 'npc_o_mahavata'; E.keeper = n;
        const q = V(p.x + Math.sin(yaw) * 1.9 - Math.cos(yaw) * 1.25, p.y, p.z + Math.cos(yaw) * 1.9 + Math.sin(yaw) * 1.25); q.y = w.heightAt(q, false) ?? p.y; g.placeNpc(n, q.sub(g.root.position)); n.yaw = yaw + Math.PI * 0.75; n.obj.rotation.y = n.yaw;
      }
      this.log.push(`stands at ${id} ${Math.round(flat(p, h.state.pos))} m`); return E;
    } catch (e) { this.log.push('spawn failed: ' + (e && e.message)); this.off = true; return null; } finally { this.busy = false; }
  }
  remove() {
    const E = this.E, g = this.g; if (!E) return; if (this.on) this.leave(); this.h.scene.remove(E.B.o); E.B.mixer.stopAllAction(); E.B.o.traverse((c) => { if (c.isSkinnedMesh) c.skeleton.dispose(); });
    if (g && E.keeper && !E.keeper.gone) g.despawnNpc(E.keeper.id); if (g) g.hud.clearBlip('elephant'); this.E = null; this.log.push('gone');
  }
  shift(d) {
    const E = this.E; if (E) { E.x.pos.add(d); E.home.pos.add(d); E.B.o.position.add(d); if (E.y !== undefined) E.y += d.y; }
    if (this.lastPos) this.lastPos.add(d);
    if (this.climb) { if (this.climb.from) this.climb.from.add(d); if (this.climb.to) this.climb.to.add(d); }
    for (const T of this.tosses) { T.from.add(d); T.to.add(d); } for (const q of this.testFires || []) q.add(d);
  }

  // ================================================================ the automatic test (test_elephant.mjs)
  testApi() {
    const me = this, h = this.h, r2 = (v) => Math.round(v * 100) / 100;
    return {
      _e: me,
      state: () => { const E = me.E, R = E && E.R; return { off: me.off, there: !!E, place: E && E.place, on: me.on, climb: me.climb ? r2(me.climb.t / me.climb.dur) : null, near: me.near(), dist: E ? r2(flat(E.x.pos, h.state.pos)) : null, mode: R && R.mode, gait: R && R.gait, speed: R && r2(E.x.v), yaw: R && r2(E.x.yaw), stamina: R && r2(R.stamina), fear: R && r2(R.fear), uneasy: R && R.uneasy,
        keeper: E && E.keeper && !E.keeper.gone ? { loaded: !!E.keeper.loaded, d: r2(flat(me.g.sceneOf(E.keeper.pos), E.x.pos)), task: E.keeper.task || null } : null, left: E && !!E.left, hits: me.hits.slice(-8), log: me.log.slice(-14), fled: me.fled.size, sign: !!me.sign, no: me.no ? [...me.no] : [], km: E && me.kmOf(E.x.pos) }; },
      // an elephant on open ground near the hero (a clear way of 40 m before him, no crown over him), the hero beside him
      put: async (r = 70) => {
        me.remove(); me.seek({ ...me.kmOf(h.state.pos), id: 'test' }, r, 8); const it = me.finder.it, k = me.finder.k; me.finder = null; let q; do { q = it.next(); } while (!q.done); if (!q.value) return false;
        const c = h.world.toLocal(k.x, k.y), E = await me.spawn(V(c.x + q.value.x, q.value.y, c.z + q.value.z), q.value.yaw, 'test', true); if (!E) return false; const p = me.step(V(), 1, 0.7, 1.9); p.y = h.world.heightAt(p, false) ?? E.x.pos.y; h.state.pos.copy(p); return q.value.run;
      },
      remove: () => me.remove(),
      beside: (side = 1) => { const p = me.step(V(), side, 0.7, 1.9), x = me.E.x; p.y = h.world.heightAt(p, false) ?? x.pos.y; h.state.pos.copy(p); h.state.yaw = Math.atan2(x.pos.x - p.x, x.pos.z - p.z); return true; },
      // the feet of the model and where they are on the ground plan: a foot low down must not move
      feet: () => { const o = {}; for (const n of ['front_footL', 'front_footR', 'hind_footL', 'hind_footR']) { const p = me.E.B.bones[n].getWorldPosition(V()); o[n] = [p.x, p.y - (h.world.heightAt(p, false) ?? 0), p.z]; } return o; },
    };
  }
}
MOVES.mahout_walk = {};

// the one call (hero.js constructor, after the rides)
export function attachElephants(h) { h.elephants = new Elephants(h); return h.elephants; }
