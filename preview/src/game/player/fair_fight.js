// A fight that is not to the death (a defeat objective with non_lethal: students push each other, a groom blocks the
// lane) is fought softly: blows cost half, and one who goes down gets up again.  "You died" never follows from it.
// With "fists": true as well (ch01 the_shove, the first fight of the story; mission file, params) it is also a lesson in
// "Block, then strike" (hero.js bridge() makes one of these, melee.js and acting.js ask it):
//   - no weapons in anybody's hands
//   - one comes at a time, the other waits three steps away with his guard up
//   - he lifts his arm for a good while before the blow; the Block button glows until it has stopped one
//   - a blow that is blocked or dodged leaves him open: now the fists count double.  Against his guard they do little,
//     so only tapping Strike takes long and puts the hero on the ground once or twice
//   - the ones who went down stand up when it is over (and walk off, comings.js)
// "Fists only" in a later fight (the words say so, test_fists.mjs holds words and rule together) is no lesson: they fight as ever
// (tactics.js), but without weapons.  "fists": "all", nobody has one; "mine", only the hero puts his away (the other has a knife or
// a staff by the story).  "weapons_allowed": what he may hold all the same (the goad of a driver).  "unarmed": true, the men have
// none, and his own does not come out by itself: if he draws it, that is his deed (params.weapon_drawn_flag).
// Three numbers of such a fight, where the usual ones do not fit it: "men_hp" and "men_poise" (tactics.js KINDS: what a man stands,
// and what it takes to make him reel), "blow" (what is left of his blow in a fight nobody dies in, 0.5 without it; "blow_hard" the same on Hard).
import * as THREE from 'three';
import { W } from './words.js';
import { onHard } from '../mission.js';
import { glow } from '../../ui/glow.js';

export const FAIR = {
  soft: 0.5,                 // a blow in any fight without killing
  downS: 2.6, upHp: 60,      // on the ground; then up with this much
  hp: 40, blow: 9, windS: 0.8, reach: 1.9, stand: 1.35, wait: 3.1,
  openS: 1.7, slipS: 0.55,   // how long he is open after a blow that was stopped, and after one that landed
  guard: 0.3, open: 2,      // what the hero's blow is worth against the guard, and against an open man
  near: 8,                   // m: who is further off has no turn while another is near
  restS: 0.7, firstS: 1.5, talkS: 9,   // the first blow comes after a breath, and after their words (at the most this long)
};
const WEAPON = /^(spear|mace|sword|shield|club)/i;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class FairFight {
  constructor(h) {
    this.h = h; this.g = h.game; this.men = []; this.turn = null; this.rest = 0; this.down = null; this.stopped = 0; this.downs = 0; this.talked = 0;
    const g = this.g, sys = g.sys;
    const hurt = sys.hurtHero.bind(sys);
    sys.hurtHero = (n) => { if (!this.on()) return hurt(n); if (this.down) return undefined; const R = this.rule() || this.objective(); const q = (R && R.params) || {}; return hurt(this.mine ? n : n * ((q.blow_hard && onHard() ? q.blow_hard : q.blow) || FAIR.soft)); };
    const task = sys.npcTask.bind(sys);
    sys.npcTask = (n, hero, dt) => (n.task === 'fight_player' && n.loaded && !n.ai && !n.down && !n.dead && this.isMan(n) ? this.move(n, hero, dt) : task(n, hero, dt));
    g.bus.on('MissionRetry', () => this.clear());
  }
  // the objective of a fight without killing, now (null: none)
  objective() {
    const sys = this.g.sys; if (this.g.coldFight || !sys.ctx) return null;
    const o = sys.activeDefeat().find((x) => { const p = x.def.params || {}; return p.non_lethal || p.nonlethal; });
    return o ? o.def : null;
  }
  on() { return !!this.objective(); }
  // "can_lose": true, nobody dies in it, but he can be beaten all the same (a chief of robbers, not a friend): no floor under him, and the card says so
  floored() { const d = this.objective(); return !!d && d.params.can_lose !== true; }
  fists() { const d = this.objective(); return d && d.params.fists === true ? d : null; }          // (the lesson)
  // the goal of a fight with fists, a lesson or not, to the death or not
  rule() { const sys = this.g.sys; if (this.g.coldFight || !sys.ctx) return null; const o = sys.activeDefeat().find((x) => { const p = x.def.params || {}; return p.fists || p.unarmed === true; }); return o ? o.def : null; }
  // the numbers of his fight, if the mission gives any
  numbers(n) { const d = this.rule() || this.objective(); return d && this.g.sys.defeatEntities(d).includes(n) ? d.params : {}; }
  // does this man fight with empty hands?  (tactics.js asks before he takes his weapon)
  empty(n) { const d = this.rule(); return !!d && (d.params.fists === 'all' || d.params.unarmed === true) && this.g.sys.defeatEntities(d).includes(n); }
  // may the hero hold what he has drawn?
  mayHold(w) { const d = this.rule(); return !d || !d.params.fists || (d.params.weapons_allowed || []).includes(w); }
  isMan(n) { const d = this.fists(); if (!d) return false; if (!this.men.includes(n)) { if (!this.g.sys.defeatEntities(d).includes(n)) return false; this.join(n); } return true; }
  join(n) { if (!this.men.length) { this.rest = FAIR.firstS; this.talked = 0; } this.men.push(n); n.unarmed = true; n.hp = Math.min(n.hp ?? 100, FAIR.hp); n.fair = { phase: 'wait', t: 0, side: this.men.length % 2 ? 1 : -1 }; n.hitT = 2; if (n.act) n.act.id = null; this.disarm(n); }     // (his act begins again: the spear leaves his hand)
  // some bodies carry their weapon in the model itself (a guard's spear): out of sight for the fight
  disarm(n) {
    n.fairHid = n.fairHid || []; if (!n.rig) return;
    n.rig.root.traverse((o) => { if (o.isMesh && o.visible && (WEAPON.test(o.name) || WEAPON.test((o.material && o.material.name) || ''))) { o.visible = false; n.fairHid.push(o); } });
  }
  arm(n) { for (const o of n.fairHid || []) o.visible = true; n.fairHid = null; n.unarmed = false; }
  // what a blow of the hero is worth on this one: 1, less against a guard, more when he is open (melee.js hitMission)
  worth(n, breaks) {
    if (!n.fair || !this.men.includes(n)) return 1;
    if (n.fair.phase === 'open') return FAIR.open;
    if (breaks) { this.open(n, 1); return 1; }                 // a hard blow or a kick opens the guard
    return FAIR.guard;
  }
  open(n, s) { n.fair.phase = 'open'; n.fair.t = s; if (n.hitT < 0.6) n.hitT = 0.95; }

  // ---------------------------------------------------------------- one of them, each step (in place of systems.js npcTask)
  move(n, hero, dt) {
    const f = n.fair, sys = this.g.sys, d = flat(n.pos, hero);
    n.faceTarget = hero.clone(); f.t -= dt;
    const lying = !!this.down;
    if (f.phase === 'wind' && lying) f.phase = 'wait';
    if (f.phase === 'open') { if (f.t <= 0) { f.phase = 'wait'; n.hitT = 2; if (this.turn === n) this.pass(); } return true; }
    if (f.phase === 'wind') {
      n.hitT = Math.max(0, f.t);                               // (melee.js lifts his arm in the last half second, acting.js strikes when it jumps up again)
      if (d > FAIR.stand + 0.2) sys.step(n, hero, dt, 1.6, FAIR.stand);
      if (f.t <= 0) this.strike(n, d);
      return true;
    }
    // his turn: come in and lift the arm; not his turn (or the hero lies): three steps away, walking round him
    // (they say what they want first; whoever strikes a man meanwhile has his answer at once)
    const talk = !!this.g.runner.dialogue.current && this.talked < FAIR.talkS && !this.men.some((m) => m.hp < FAIR.hp);
    if (!lying && !talk && !this.turn && this.rest <= 0) { let up = this.men.filter((m) => !m.down && !m.gone); const near = up.filter((m) => flat(m.pos, hero) < FAIR.near); if (near.length) up = near;      // (one who is still on his way comes later: all stood and waited for him)
      this.turn = up.sort((a, b) => (a.fairN || 0) - (b.fairN || 0) || flat(a.pos, hero) - flat(b.pos, hero))[0] || null; }
    if (this.turn === n && !lying) {
      if (d > FAIR.stand + 0.25) { sys.step(n, hero, dt, 2.6, FAIR.stand); return true; }
      f.phase = 'wind'; f.t = FAIR.windS; n.fairN = (n.fairN || 0) + 1;
      const h = this.h; h.melee.react(h.actorFor('mission', n), 'windup', FAIR.windS);
      const l = h.melee.lock; if (l && l.ref !== n) h.melee.lock = h.actorFor('mission', n);      // the hero faces the one who comes: a block stops only what is in front
      return true;
    }
    if (d < FAIR.wait - 0.3) this.back(n, hero, dt);
    else if (d > FAIR.wait + 0.5) sys.step(n, hero, dt, 2.4, FAIR.wait);
    else { const a = Math.atan2(n.pos.x - hero.x, n.pos.z - hero.z) + f.side * 0.25; const p = V(hero.x + Math.sin(a) * FAIR.wait, n.pos.y, hero.z + Math.cos(a) * FAIR.wait); sys.step(n, p, dt, 0.7, 0); if ((n.blocked || 0) > 0.3) f.side = -f.side; }
    return true;
  }
  back(n, hero, dt) { const away = V(n.pos.x - hero.x, 0, n.pos.z - hero.z); if (away.lengthSq() < 1e-4) away.set(1, 0, 0); this.g.sys.step(n, n.pos.clone().addScaledVector(away.normalize(), 1), dt, 1.6, 0); }
  strike(n, d) {
    const m = this.h.melee, k = m.log.length; n.hitT = 2;      // (jumps up: his fist flies)
    let landed = false;
    if (d <= FAIR.reach) {
      const hp = this.g.sys.heroHp; this.mine = true; try { this.g.sys.hurtHero(FAIR.blow); } finally { this.mine = false; }
      const did = m.log.slice(k); landed = this.g.sys.heroHp < hp;
      if (did.includes('blocked') || did.includes('parry')) { this.stopped++; landed = false; m.react(this.h.actorFor('mission', n), 'flinch', 0.7); }
    }
    this.open(n, landed ? FAIR.slipS : FAIR.openS);
  }
  pass() { this.turn = null; this.rest = FAIR.restS; }

  // ---------------------------------------------------------------- every frame (hero.js update, after the bodies were posed)
  update(dt) {
    const g = this.g, h = this.h, sys = g.sys, on = this.floored();
    // he cannot fall in it: the floor of the cold open's fight (systems.js hpFloor)
    if (on && !sys.hpFloor) { sys.hpFloor = 1; this.floor = true; } else if (!on && this.floor) { if (!g.coldFight) sys.hpFloor = 0; this.floor = false; }
    if (this.men.length) this.talked += dt;
    if (this.rest > 0) this.rest -= dt;
    if (this.turn && (this.turn.down || this.turn.gone)) this.pass();
    if (on && !this.down && sys.heroHp <= 1) {
      this.down = { t: 0 }; this.downs++; h.melee.setBlock(false); h.melee.attack = null; h.melee.queued = false; h.melee.queuedHeavy = false;
      g.hud.showHint(this.w('fair_down'), FAIR.downS + 0.6);
    }
    if (this.down) this.lie(dt);
    // no lesson, but fists only: his weapon goes back as soon as he draws it, theirs are not there
    const R = this.rule(), drawn = h.weapons.drawn && h.weapons.current;
    if (R && R.params.fists !== true) {
      if (drawn && !this.mayHold(drawn)) { h.weapons.holster(); h.say('fair_fists', 2); }
      for (const n of g.npcs.values()) if (n.rig && !n.gone && n.fairRig !== n.rig && this.empty(n)) { n.unarmed = true; n.fairRig = n.rig; if (n.act) n.act.id = null; this.disarm(n);
        const T = n.tac; if (T && T.K.weapon && T.K.weapon !== 'fists') { T.K = { ...T.K, weapon: 'fists', shield: false }; for (const x of [T.blade, T.shield, T.bow]) if (x) x.visible = false; } }          // (he had it from a fight before this one)
    }
    if (this.fists() && !this.down) {
      if (h.weapons.drawn) { h.weapons.holster(); h.say('fair_fists', 2); }
      if (!this.stopped) glow(h.ui, h.melee.blocking ? null : 'block'); else if (this.stopped > 0 && !this.told) { this.told = true; glow(h.ui, null); }
    } else if (!this.fists() && this.men.length && !this.down) this.over();
  }
  // on his back, then up on his feet; meanwhile nobody strikes and no button does anything
  lie(dt) {
    const h = this.h, d = this.down, t = d.t += dt, S = FAIR.downS;
    h.melee.flinch = Math.max(h.melee.flinch, 0.2); h.melee.queued = false;
    const k = t < 0.35 ? t / 0.35 : t > S - 0.7 ? Math.max(0, (S - t) / 0.7) : 1;
    const e = k * k * (3 - 2 * k), root = h.hero.rig.root; root.rotation.x = -1.5 * e; h.hero.obj.position.y = h.state.pos.y + 0.14 * e;
    if (t < S) return;
    this.down = null; h.melee.flinch = 0; root.rotation.x = 0;
    this.g.sys.heroHp = Math.max(this.g.sys.heroHp, FAIR.upHp); this.rest = 0.8;
    if (this.fists() && !this.stopped) this.g.hud.showHint(this.w('fair_block'), 6);
  }
  // it is over: those on the ground stand up; what they do next is the mission's (its people walk off, comings.js)
  over() {
    const men = this.men; this.men = []; this.clear();
    for (const n of men) { n.fair = null; setTimeout(() => { this.arm(n); if (n.gone || !n.down) return; n.down = false; if (n.obj) n.obj.rotation.z = 0; }, 1600 / (this.g.hud.timeScale || 1)); }
  }
  clear() {
    for (const n of this.men) { n.fair = null; this.arm(n); }
    this.men = []; this.turn = null; this.rest = 0; this.stopped = 0; this.told = false; glow(this.h.ui, null);
    if (this.down) { this.down = null; this.h.melee.flinch = 0; this.h.hero.rig.root.rotation.x = 0; }
  }
  inHand(n) { let w = null; if (n.rig) n.rig.root.traverse((o) => { if (o.isMesh && o.visible && /^spear/i.test((o.material && o.material.name) || o.name)) w = 'model'; }); return w; }
  w(k) { return (W[this.h.lang()] || W.en)[k]; }
  state() { return { on: this.on(), fists: !!this.fists(), downs: this.downs, stopped: this.stopped, down: !!this.down, turn: this.turn && this.turn.id, men: this.men.map((n) => ({ id: n.id, hp: Math.round(n.hp), phase: n.fair && n.fair.phase, down: !!n.down, weapon: n.act && n.act.props.R ? n.act.props.R.id : this.inHand(n), dist: Math.round(flat(n.pos, this.g.heroF0()) * 10) / 10 })) }; }
}
