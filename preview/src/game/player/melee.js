// Melee (doc 08 C5.1): light strike, heavy strike (hold), block, parry (block just before the blow), counter (strike
// in the window after a parry), dodge-roll, kick, lock-on with target cycling, for fists, sword, mace and spear, with
// the shield.  Damage goes through the mission's own health model (systems.js damage / hurtHero: defeat objectives,
// NpcDown, PlayerDied); practice bouts (asked for in the talk menu) are fought with the same rules, non-lethal.
import { accidental } from '../accident.js';
import * as THREE from 'three';
import { MOVES, track, applyPose, addPoses, scalePose, skipped } from './body.js';
import { HOLD_S } from './input.js';
import { wallBetween, lineBlocked } from './sight.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v) => V(v.x, 0, v.z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
export const DODGE = { dur: 0.38, iframes: 0.22, dist: 2.6, bala: 15 };
const GUARD = { reach: 3, arm: ['windup', 'strike'], turn: 14 };          // whom a held Block turns to on the phone (guardTurn): m he can strike from, and how fast (radians a second)
export const BLOCK = { cut: 0.2, shieldCut: 0.15, parry: 0.25, stagger: 1.0, counter: 0.8, counterX: 1.5 };
const HEAVY_WIND = 0.6;

export class Melee {
  constructor(h) {
    this.h = h;
    this.attack = null;           // { kind: light|heavy|kick, move, t, dur, hitAt, done, weapon }
    this.combo = 0; this.comboT = 0;
    this.blocking = false; this.guardMan = null; this.guardOn = null; this.guardT = -9; this.blockT0 = -9; this.counterUntil = 0;
    this.dodge = null;            // { t, dir }
    this.charge = 0;              // heavy wind-up (s)
    this.lock = null;             // an Actor
    this.flinch = 0; this.hitFlash = 0;
    this.spars = new Map();       // actor id -> spar state
    this.reacts = new Map();      // actor id -> { t, kind } hit reactions shown on the people
    this.civT = 0;
    this.log = [];
  }
  now() { return performance.now() / 1000; }

  // ---- who can be fought: the mission's foes and practice partners; never the protected (doc 08 C7.4)
  foes() {
    const h = this.h, out = [];
    const g = h.game;
    if (g) for (const x of g.sys.foes()) if (x.obj && !x.pickups) out.push(h.actorFor('mission', x));
    for (const s of this.spars.values()) if (!s.over) out.push(s.actor);
    return out;
  }
  isFoe(a) { return !!a && (this.spars.has(a.id) && !this.spars.get(a.id).over || a.isMissionFoe()); }
  // the lock's choice (doc 08 C7.2, doc 18 MO8): score = angle (deg) + 0.5 x distance - 15 if he attacks the hero
  // - up to 20 for one who faces the hero (squared toward him: the one coming at him, not the one turning away)
  ranked(maxD = 15) {
    const h = this.h, s = h.state; const cf = V(Math.sin(s.camYaw), 0, Math.cos(s.camYaw));
    return this.foes().map((a) => {
      const to = flat(a.pos(_a)).sub(flat(s.pos)); const d = to.length();
      const ang = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(to.normalize().dot(cf), -1, 1)));
      const attacking = (this.spars.get(a.id)?.phase === 'windup') || (a.kind === 'mission' && (a.ref.tac ? ['windup', 'aim', 'charge'].includes(a.ref.tac.state) : (a.ref.hitT ?? 9) < 0.6));
      const yaw = a.yaw || 0; const facing = Math.max(0, -(Math.sin(yaw) * to.x + Math.cos(yaw) * to.z));     // his forward . (him -> hero)
      return { a, d, facing, score: ang + d * 0.5 - (attacking ? 15 : 0) - 20 * facing * facing };
    }).filter((x) => x.d < maxD && !x.a.down).sort((x, y) => x.score - y.score)
      // the first few: not one behind a wall (doc 21 C2)
      .filter((x, i) => i > 5 || !this.behindWall(x.a));
  }
  behindWall(a) {
    const h = this.h, g = h.game; if (!g) return false;
    const eye = h.state.pos.clone().add(V(0, 1.5, 0)), chest = a.pos(V()).add(V(0, 1.3, 0));
    return wallBetween(h.wallAhead, h.state.pos, a.pos(_b)) || lineBlocked(g, eye, chest);
  }
  // a tap on a foe on the screen (touch, doc 18 MO8): lock onto the one nearest the tap within 80 px
  lockAtScreen(x, y) {
    const cam = this.h.camera; let best = null, bd = 80;
    for (const a of this.foes()) {
      if (a.down || a.gone) continue;
      const p = a.head(_b).project(cam); if (p.z > 1) continue;
      const sx = (p.x * 0.5 + 0.5) * innerWidth, sy = (-p.y * 0.5 + 0.5) * innerHeight;
      // the head and the body below it both count
      const d = Math.min(Math.hypot(sx - x, sy - y), Math.hypot(sx - x, sy + 60 - y));
      if (d < bd) { bd = d; best = a; }
    }
    if (best) { this.lock = best; this.h.say('locked', 0.8); this.log.push('tap_lock ' + best.id); }
    return best;
  }
  lockOn(cycle = true) {
    const list = this.ranked();
    if (!list.length) { this.lock = null; return null; }
    if (this.lock && cycle) { const i = list.findIndex((x) => x.a.id === this.lock.id); this.lock = list[(i + 1) % list.length].a; }
    else this.lock = list[0].a;
    this.h.say('locked', 0.8);
    return this.lock;
  }
  unlock() { this.lock = null; }

  // ---- the hero's moves
  canAct() { return !this.attack && !this.dodge && this.flinch <= 0; }
  light() {
    const h = this.h, w = h.weapons.def;
    // pressed while reeling, rolling or in the middle of a strike: it comes as soon as he can
    if (this.dodge || this.flinch > 0 || (this.attack && this.attack.t < this.attack.dur * 0.7)) { this.queued = true; return; }
    if (!h.moves.spend(w.bala[0])) { h.say('out_of_breath', 1); return; }
    if (this.now() - this.comboT > 1.0) this.combo = 0;
    const move = w.moves[this.combo % w.moves.length]; this.combo++; this.comboT = this.now();
    const dur = w.speed * 1.35;
    this.attack = { kind: 'light', move, t: 0, dur, hitAt: dur * 0.5, done: false, weapon: w.id, counter: this.now() < this.counterUntil };
    if (this.attack.counter) { h.say('counter', 0.8); this.counterUntil = 0; }
    this.lunge(w.id === 'spear' ? 0.25 : 0.4);
  }
  heavy() {
    const h = this.h, w = h.weapons.def;
    if (this.dodge || this.flinch > 0) { this.queuedHeavy = true; return; }      // a wind-up let go while reeling: it comes when he can
    if (!this.canAct()) return;
    if (!h.moves.spend(w.bala[1])) { h.say('out_of_breath', 1); return; }
    const dur = Math.max(0.7, w.speed * 1.6);
    this.attack = { kind: 'heavy', move: w.heavy, t: 0, dur, hitAt: dur * 0.6, done: false, weapon: w.id, counter: this.now() < this.counterUntil };
    this.log.push('heavy');
    this.combo = 0; this.lunge(0.6, 1.7);
  }
  kick() {
    if (!this.canAct()) return;
    if (!this.h.moves.spend(6)) return;
    this.attack = { kind: 'kick', move: 'kick', t: 0, dur: 0.55, hitAt: 0.28, done: false, weapon: 'kick' };
    this.lunge(0.3);
  }
  startDodge(dir) {
    const h = this.h;
    if (this.dodge || h.moves.air || (h.fair && h.fair.down)) return;
    if (!h.moves.spend(DODGE.bala)) { h.say('out_of_breath', 1); return; }
    this.attack = null; this.charge = 0;
    this.dodge = { t: 0, dir: dir.clone().setY(0).normalize() };
    h.moves.dash(this.dodge.dir, DODGE.dist, DODGE.dur); h.counts.dodge++;
    h.sound('dodge');
  }
  // the half step into the blow: at the locked foe, else at the nearest one before him.  (Without a lock, mouse and keys, there
  // was none: a foe who circles at 1.8 m stood a hand's breadth out of the sword's reach, nine blows of ten cut the air)
  // far: how far he may come after a man who stands out of his reach (the heavy blow: a foe circles at 2 to 3 m, and with a step of
  // 0.6 m two heavy blows of three cut the air); he stops a sword's length before him, and a wall or a man stops him as ever
  lunge(m, far = 0) {
    const a = this.lock || this.ahead(3); if (!a) return; const dir = flat(a.pos(_a)).sub(flat(this.h.state.pos)), d = dir.length(), gap = far ? Math.min(far, d - (this.h.weapons.def.reach || 1.5) + 0.15) : 0;
    if (d > 0.9 + m) { const go = Math.max(m, gap); this.h.moves.dash(dir.normalize(), go, go > 1 ? 0.28 : 0.18); }
  }
  ahead(max) {
    const s = this.h.state, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw); let best = null, bd = max;
    for (const a of this.foes()) { if (a.down) continue; a.pos(_b); const x = _b.x - s.pos.x, z = _b.z - s.pos.z, d = Math.hypot(x, z); if (d < bd && x * fx + z * fz > 0.5 * d) { bd = d; best = a; } }
    return best;
  }
  setBlock(on) {
    if (on && !this.blocking) this.blockT0 = this.now();
    this.blocking = on && !this.dodge; if (!this.blocking) this.guardMan = this.guardOn = null;
  }
  // the phone, Block held: he turns to the nearest man within reach who lifts his arm at him, also to one at his side or behind him, and stays on
  // that one until the blow has fallen.  The ring, which the game itself sets on one man, stays where it is, and he turns back to it when nobody
  // lifts his arm (the men who walked round him struck past every block: 15 of 35).  The ringed man himself: all as before, so a duel stays a duel.
  // Asked in every picture; on: false when there is no ring or no touch, then he is let go
  guardTurn(on) {
    if (!on || !this.blocking) { this.guardMan = this.guardOn = null; return; }
    const at = flat(this.h.state.pos), far = (a) => flat(a.pos(_a)).distanceTo(at), men = this.foes().filter((a) => !a.down && !a.gone && a.kind === 'mission' && a.ref.tac && GUARD.arm.includes(a.ref.tac.state) && far(a) < GUARD.reach);
    if (this.guardOn) this.guardT = this.now();
    this.guardMan = (this.guardMan && men.find((a) => a.id === this.guardMan.id)) || men.sort((a, b) => far(a) - far(b))[0] || null; this.guardOn = this.guardMan && this.guardMan.id !== this.lock.id ? this.guardMan : null;
  }
  // that turn and the one back are quick but to be seen: half round in a quarter of a second, not in one picture of a slow phone
  guardYaw(from, to, dt) { if (!this.guardOn && this.now() - this.guardT > 0.6) return to; const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)), most = GUARD.turn * dt; return Math.abs(d) > most ? from + Math.sign(d) * most : to; }
  iframes() { return this.dodge && this.dodge.t < DODGE.iframes; }

  // ---- a blow aimed at the hero (by a practice partner, or a mission foe through systems.hurtHero): returns the damage.
  // kind (tactics.js): light, heavy (a block takes only part of it and costs much breath: roll), arrow (no parry; the
  // shield stops it), charge (a rider: no parry, a block halves it)
  incoming(amount, attacker, kind = 'light') {
    const h = this.h;
    if (this.iframes()) { this.log.push('dodged'); return 0; }
    if (h.mount.riding) return amount;
    const facing = !attacker || (() => { const to = flat(attacker.pos(_a)).sub(flat(h.state.pos)).normalize(); return to.dot(V(Math.sin(h.state.yaw), 0, Math.cos(h.state.yaw))) > Math.cos(THREE.MathUtils.degToRad(h.weapons.shieldOn ? 60 : 55)); })();
    if (this.blocking && facing) {
      if (kind === 'arrow') { if (h.weapons.shieldOn) { h.sound('block'); this.log.push('blocked'); return 0; } this.log.push('blocked'); return Math.round(amount * 0.4 * 10) / 10; }
      if (kind === 'charge') { h.moves.spend(0.8 * amount); this.flinch = 0.4; h.sound('block'); this.log.push('blocked'); return Math.round(amount * 0.5 * 10) / 10; }
      if (this.now() - this.blockT0 <= BLOCK.parry) {
        // parry: the attacker reels, a window to counter (doc 08 C5.1)
        this.counterUntil = this.now() + BLOCK.counter;
        if (attacker) this.stagger(attacker, BLOCK.stagger);
        h.say('parry', 0.8); h.sound('parry'); h.buzz(30); this.log.push('parry');
        return 0;
      }
      const cut = kind === 'heavy' ? (h.weapons.shieldOn ? 0.25 : 0.35) : h.weapons.shieldOn ? BLOCK.shieldCut : BLOCK.cut;
      const cost = (kind === 'heavy' ? 1.2 : 0.5) * amount;
      if (kind === 'heavy') { this.flinch = Math.max(this.flinch, 0.3); this.log.push('guard_shaken'); }
      if (h.moves.bala <= cost) { h.moves.bala = 0; this.blocking = false; this.flinch = 0.6; h.say('guard_broken', 1); this.log.push('guard_broken'); return amount; }
      h.moves.spend(cost);
      h.sound('block'); this.log.push('blocked'); if (h.tactics) h.tactics.flash('block');
      return Math.round(amount * cut * 10) / 10;
    }
    this.flinch = kind === 'heavy' || kind === 'charge' ? 0.6 : 0.35; this.hitFlash = 0.35; h.buzz(kind === 'heavy' || kind === 'charge' ? 70 : 40); this.log.push('hurt');
    return amount;
  }
  stagger(a, s) {
    const sp = this.spars.get(a.id);
    if (sp) { sp.phase = 'stagger'; sp.t = s; }
    else if (a.kind === 'mission' && a.ref.tac && this.h.tactics) this.h.tactics.parried(a.ref, s);       // tactics.js: he reels, open
    else if (a.kind === 'mission') a.ref.hitT = Math.max(a.ref.hitT ?? 0, s + 0.6);
    this.react(a, 'flinch', s);
  }
  react(a, kind, s = 0.45) { this.reacts.set(a.id, { a, kind, t: s, dur: s }); }

  // ---- the hero's blow lands: everyone in reach in front (the locked one first)
  resolve(at) {
    const h = this.h, w = at.weapon === 'kick' ? { dmg: [10, 10], reach: 1.1, lethal: false } : (h.weapons.def);
    const reach = (at.weapon === 'kick' ? 1.1 : w.reach) + 0.45;
    const fwd = V(Math.sin(h.state.yaw), 0, Math.cos(h.state.yaw));
    const wide = at.move === 'sweep' || at.move === 'cut';
    const hits = []; let spare = null;
    for (const a of h.actorsNear(h.state.pos, reach + 0.4)) {
      if (a.down) continue;
      const to = flat(a.pos(_a)).sub(flat(h.state.pos)); const d = to.length(); if (d > reach) continue;
      const cos = d > 0.05 ? to.normalize().dot(fwd) : 1;
      if (cos < (wide ? 0.2 : 0.55) && a !== this.lock) continue;
      if (wallBetween(h.wallAhead, h.state.pos, a.pos(_b))) continue;          // no blow through a wall (doc 21 C3)
      if (a.revered) { spare = a; continue; }
      hits.push({ a, d, foe: this.isFoe(a) });
    }
    if (spare && !hits.some((x) => x.foe)) this.spared(spare);          // (in a fight beside him no word about it)
    // the locked one, then foes, then the nearest; a bystander is struck only when no foe is in reach (doc 21 C1)
    hits.sort((x, y) => (x.a === this.lock ? -1 : 0) - (y.a === this.lock ? -1 : 0) || (y.foe ? 1 : 0) - (x.foe ? 1 : 0) || x.d - y.d);
    const many = at.kind === 'heavy' && (at.move === 'sweep' || at.move === 'smash');
    // a foe close by (stepping back, rolling away): the swing is for him; it never lands on a bystander beside him then
    const foeNear = hits.some((x) => x.foe) || this.foes().some((f) => !f.down && f.pos(_a).distanceTo(h.state.pos) < reach + 2.5);
    const pick = foeNear ? hits.filter((x) => x.foe) : hits;
    let landed = 0;
    for (const { a } of pick.slice(0, many ? 4 : 1)) {
      if (!this.isFoe(a)) { this.strikeInnocent(a); landed++; continue; }
      let dmg = at.kind === 'heavy' ? w.dmg[1] : w.dmg[0];
      if (at.counter) dmg *= BLOCK.counterX;
      if (h.mount.riding && h.mount.gait >= 3) dmg *= 1.3;          // doc 08 C10: +30% at a gallop
      const sp = this.spars.get(a.id);
      // a practice partner who guards: the heavy strike and the kick break it (C5.1), the mace breaks it anyway
      if (sp && sp.phase === 'guard' && !(at.kind === 'heavy' || at.weapon === 'kick' || w.breaksBlock)) { this.react(a, 'block', 0.3); h.sound('block'); this.log.push('foe_blocked'); landed++; continue; }
      if (sp) this.hitSpar(sp, dmg, at);
      else this.hitMission(a, dmg, at, w);
      landed++;
    }
    if (landed) { h.sound(at.weapon === 'fists' || at.weapon === 'kick' ? 'punch' : at.weapon === 'mace' ? 'thud' : 'cut'); h.buzz(20); }
    else h.sound('swish');
    return landed;
  }
  hitMission(a, dmg, at, w) {
    const h = this.h, g = h.game, n = a.ref;
    if (h.tactics && h.tactics.heroHits(a, dmg, at, w)) return;          // a foe of tactics.js: guard, dodge, poise, stagger
    const lethal = !!w.lethal && !this.practiceOnly;
    // a lesson fight (fair_fight.js): little against a raised guard, double when he is open
    // (the lesson is timed for the doc's bare fists, 4 / 10: 20 to 40 s; the fists' 12 / 24 elsewhere made it 6 s)
    if (h.fair && h.fair.men && h.fair.men.includes(n) && at.weapon === 'fists') dmg = at.kind === 'heavy' ? 10 : 4;
    const worth = h.fair ? h.fair.worth(n, at.kind === 'heavy' || at.weapon === 'kick') : 1; dmg *= worth;
    g.sys.damage(n, dmg, true, lethal);
    this.log.push(`hit ${n.id} ${Math.round(dmg)} hp ${Math.round(n.hp)}`);
    if (worth < 1 && !n.down) { this.react(a, 'block', 0.3); h.sound('block'); return; }
    this.knock(a, at.kind === 'heavy' ? 0.7 : 0.3);
    if (!n.down) this.stagger(a, at.kind === 'heavy' || at.weapon === 'kick' ? 0.8 : 0.4);
    if (n.down && this.lock === a) this.lock = null;
  }
  hitSpar(sp, dmg, at) {
    const h = this.h, a = sp.actor;
    // a practice bout: fists only count (C6.3: fists to 0 = knocked out, not killed); blades are held back
    sp.hp -= dmg; this.log.push(`spar ${a.name()} ${Math.round(sp.hp)}`);
    this.knock(a, at.kind === 'heavy' ? 0.7 : 0.3);
    sp.phase = 'stagger'; sp.t = at.kind === 'heavy' || at.weapon === 'kick' ? 0.8 : 0.45;
    this.react(a, 'flinch', sp.t);
    if (sp.hp <= 0) this.endSpar(sp, true);
  }
  knock(a, m) {
    const h = this.h; const to = flat(a.pos(_a)).sub(flat(h.state.pos)); if (to.lengthSq() < 1e-4) return;
    const p = a.pos(_b).addScaledVector(to.normalize(), m);
    if (h.wallAhead(a.pos(_a), to, m)) return;
    if (a.kind === 'mission' && h.tactics && h.game) { h.tactics.landAt(a.ref, p.sub(h.game.root.position)); return; }   // one place for a body to land (tactics.js landAt)
    const gy = h.world.heightAt(p, false); if (gy !== null) p.y = gy;
    const sol = h.game && h.game.solid; if (sol && sol.on && !sol.clearAt(p, { people: false })) return;          // not against a wall's face, not into a trunk (solid.js)
    a.setPos(p);
  }
  // Krishna, an elder, a queen (actors.js REVERED): the hand stops, nothing happens to them, a line says so now and then
  spared(a) {
    if (this.now() - (this.sparedT ?? -99) > 4) { this.sparedT = this.now(); this.h.toast(this.h.w('spared_revered').replace('{name}', a.name()), 1.8); }
    this.log.push('spared ' + a.name());
  }
  strikeInnocent(a) {
    // townsfolk and the mission's people who do not fight are not foes (doc 08 C7.4): they flinch and step back;
    // striking them costs Dharma (doc 02 B6, a brawl), once in a while
    const h = this.h;
    this.react(a, 'flinch', 0.5); this.knock(a, 0.35);
    if (h.game && accidental(h.game, a.id, false, { x: Math.sin(h.state.yaw), z: Math.cos(h.state.yaw) })) { this.log.push('accident ' + a.name()); return; }      // a blow that strays in a story fight (accident.js)
    if (this.now() - this.civT > 8) { this.civT = this.now(); h.addDharma(-2, 'struck a person'); }
    h.social && h.social.reply(a, 'r_intimidate');
    if (h.game) h.game.bus.emit('Crime', { kind: 'strike_person', pos: a.pos(V()), victimId: a.id });   // the watch (heat.js) if someone saw it
    this.log.push('innocent ' + a.name());
  }

  // ---- practice bouts: the partner's own simple fighter (approach, circle, wind up, strike, guard, reel, yield)
  startSpar(a) {
    if (this.spars.has(a.id) && !this.spars.get(a.id).over) return;
    const sp = { actor: a, hp: 100, phase: 'approach', t: 1.0, over: false, guardT: 0, hits: 0, side: Math.random() < 0.5 ? 1 : -1 };
    this.spars.set(a.id, sp);
    if (a.kind === 'walker') a.ref.busy = true;
    this.h.weapons.drawn = false; this.h.weapons.refresh();          // fists only
    this.practiceOnly = true;
    this.lock = a;
    this.h.say('spar_start', 2.5);
  }
  endSpar(sp, won) {
    const h = this.h; sp.over = true; sp.phase = 'over';
    if (sp.actor.kind === 'walker') { sp.actor.ref.busy = false; sp.actor.ref.busyUntil = performance.now() + 3000; }
    if (this.lock === sp.actor) this.lock = null;
    this.practiceOnly = [...this.spars.values()].some((x) => !x.over);
    h.say(won ? 'spar_won' : 'you_yield', 2.5);
    h.toast(`${sp.actor.name()} ${won ? h.w('yields') : ''}`.trim(), 2);
    if (won) h.addStanding(sp.actor, 2);
    this.log.push(won ? 'spar_won' : 'spar_lost');
  }
  updateSpar(sp, dt) {
    const h = this.h, a = sp.actor; if (sp.over) return;
    const p = a.pos(_a), hp = h.state.pos; const to = flat(hp).sub(flat(p)); const d = to.length(); const dir = d > 1e-3 ? to.clone().divideScalar(d) : V(1, 0, 0);
    a.yaw = Math.atan2(dir.x, dir.z) ;
    sp.t -= dt;
    const step = (dirv, speed) => {
      const q = p.clone().addScaledVector(dirv, speed * dt);
      if (h.wallAhead(p, dirv, speed * dt + 0.3)) return;
      const gy = h.world.heightAt(q, false); if (gy !== null) q.y = gy;
      a.setPos(q);
    };
    if (d > 30) { this.endSpar(sp, false); return; }
    switch (sp.phase) {
      case 'approach':
        if (d > 1.45) step(dir, 2.4); else { sp.phase = 'circle'; sp.t = 0.6 + Math.random() * 0.8; }
        break;
      case 'circle': {
        const side = V(-dir.z, 0, dir.x).multiplyScalar(sp.side);
        if (d > 1.8) step(dir, 2.2); else if (d < 1.1) step(dir.clone().negate(), 1.2); else step(side, 0.9);
        // he guards now and then (the more he was hit, the more)
        if (h.melee.attack && h.melee.attack.t < 0.15 && Math.random() < 0.25 + 0.1 * sp.hits) { sp.phase = 'guard'; sp.t = 0.7; break; }
        if (sp.t <= 0) { sp.phase = 'windup'; sp.t = 0.55; this.react(a, 'windup', 0.55); }
        break;
      }
      case 'windup':
        if (d > 1.5) step(dir, 1.5);
        if (sp.t <= 0) {
          sp.phase = 'strike'; sp.t = 0.25;
          this.react(a, 'strike', 0.25);
          if (d < 1.9) { const dmg = this.incoming(6, a); if (dmg > 0) h.hurt(dmg); sp.hits++; }
        }
        break;
      case 'strike': if (sp.t <= 0) { sp.phase = 'circle'; sp.t = 0.9 + Math.random() * 1.1; sp.side = -sp.side; } break;
      case 'guard': if (sp.t <= 0) { sp.phase = 'circle'; sp.t = 0.4; } break;
      case 'stagger': if (sp.t <= 0) { sp.phase = 'circle'; sp.t = 0.5; } break;
    }
    // the hero yields when his prana runs low (a bout is never to the death)
    if (h.hp() < 25) { this.endSpar(sp, false); h.heal(10); }
  }

  // ---- every frame (after the people were posed)
  update(dt, inp) {
    const h = this.h;
    this.flinch = Math.max(0, this.flinch - dt); this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.lock && (this.lock.down || this.lock.gone || !this.isFoe(this.lock) || this.lock.pos(_a).distanceTo(h.state.pos) > 22)) this.lock = null;
    // the ring lets go of a man who went behind a wall (the thumb ran into the wall after him while others stood in the yard)
    if (!this.lock || this.lock.kind !== 'mission') this.hidT = 0;
    else if (this.now() > (this.hidAsk || 0)) { this.hidAsk = this.now() + 0.3; this.hidT = this.behindWall(this.lock) ? (this.hidT || 0) + 0.3 : 0; if (this.hidT > 1) { this.lock = null; this.hidT = 0; } }
    if (this.dodge) { this.dodge.t += dt; if (this.dodge.t >= DODGE.dur) this.dodge = null; }
    if (this.attack) {
      const at = this.attack; at.t += dt;
      if (!at.done && at.t >= at.hitAt) { at.done = true; this.struck = at; this.resolve(at); }          // (struck: the last blow that fell, for the wall of earth, house_of_lac.js)
      if (at.t >= at.dur) this.attack = null;
    }
    if (this.queued && !this.attack && !this.dodge && this.flinch <= 0) { this.queued = false; this.light(); }
    if (this.queuedHeavy && !this.attack && !this.dodge && this.flinch <= 0) { this.queuedHeavy = false; this.heavy(); }
    for (const sp of this.spars.values()) this.updateSpar(sp, dt);
    for (const [id, r] of this.reacts) { r.t -= dt; if (r.t <= 0) { this.reacts.delete(id); if (r.a.rig) r.a.rig.root.rotation.x = 0; } }
    // a mission foe about to strike raises his arm (the systems' blow comes every 1.8 s within 1.9 m)
    const g = h.game;
    if (g) for (const x of g.sys.foes()) if (x.task === 'fight_player' && x.rig && !x.tac && (x.hitT ?? 9) < 0.45 && flat(g.sceneOf(x.pos)).distanceTo(flat(h.state.pos)) < 2.3 && !this.reacts.has('mission:' + x.id)) this.react(h.actorFor('mission', x), 'windup', 0.45);
    void inp; void HOLD_S;
  }
  // the hero's body for the moves above (added to the clip's pose)
  heroPose() {
    const h = this.h, w = h.weapons;
    const out = [];
    if (this.attack) { const at = this.attack; const keys = MOVES[at.move]; if (keys) out.push(track(keys, Math.min(1, at.t / at.dur))); if (at.kind === 'heavy' && at.weapon === 'fists') out.push({ spine: [0, 0.1, 0] }); }
    else if (this.charge > 0) out.push(MOVES.windup);
    else if (this.blocking) { out.push(MOVES[w.def.guard] || MOVES.guardFists); }
    else if (w.melee && (w.drawn || this.lock) && !h.mount.riding) out.push(MOVES[w.def.ready] || {});
    if (w.shieldOn && w.drawn && !h.mount.riding) out.push(this.blocking ? MOVES.shieldUp : MOVES.shieldCarry);
    if (this.dodge) out.push(MOVES.roll);
    if (this.flinch > 0) out.push(MOVES.flinch);
    return out.length ? addPoses(...out) : null;
  }
  // the people's bodies: flinch, wind-up, strike, guard
  posePeople() {
    for (const r of this.reacts.values()) {
      const a = r.a; const rig = a.rig; if (!rig || skipped(rig)) continue;
      const k = Math.max(0, r.t / r.dur);
      if (r.kind === 'flinch') { applyPose(rig, a.obj, scalePose(MOVES.flinch, Math.sin(k * Math.PI))); rig.root.rotation.x = -0.18 * Math.sin(k * Math.PI); }
      else if (r.kind === 'windup') applyPose(rig, a.obj, MOVES.windup);
      else if (r.kind === 'strike') applyPose(rig, a.obj, MOVES.strike);
      else if (r.kind === 'block') applyPose(rig, a.obj, MOVES.guardFists);
    }
    for (const sp of this.spars.values()) if (!sp.over && sp.phase === 'guard' && sp.actor.rig && !skipped(sp.actor.rig)) applyPose(sp.actor.rig, sp.actor.obj, MOVES.guardFists);
    else if (!sp.over && sp.phase === 'circle' && sp.actor.rig && !skipped(sp.actor.rig)) applyPose(sp.actor.rig, sp.actor.obj, MOVES.readyFists);
  }
}
