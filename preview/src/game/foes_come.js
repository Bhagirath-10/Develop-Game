// Who attacks in a goal that only lasts (defend, survive: "the scouts come", "3 charges") is on his way when it begins.  The
// mission files put these men where they live in the story, 100 m to 1.2 km off, and a foe who does not see the player stands:
// the line was held for 105 s against elephants who never came.  (The men of a defeat goal were always brought near: systems.js.)
//   far        stands farther than he can come in about 15 s: he is set down 60 to 90 m from what is guarded, on the way from
//              where he stood, on dry open ground with a way to it, out of the player's sight if there is such a place;
//              elephants 90 m off, where they are seen and heard; from there he comes by himself, on foot or on his mount
//   on a road  (another goal leads the player to a place) they come from ahead: nobody on foot overtakes a chariot
//   params.attackers  he names them and the file gave them nothing to do (the wolves at the herd stood at the edge of the grass for
//              45 s): they attack; a beast is driven off by a few blows, comes again, and runs when the time is over
//   params.waves  (elephants) so many charges, one after the other: she comes, strikes or is turned, goes back, and comes again
// Who belongs to a defeat goal of the stage that must be won, who waits (holdBack) or has another task now, is left alone.
import * as THREE from 'three';
import { foeKind } from './player/foe_kind.js';
import { onCar } from './player/foe_car.js';
import { audio } from '../audio/audio.js';

const flat = (v) => new THREE.Vector3(v.x, 0, v.z), P = (d, k) => (d && d.params ? d.params[k] : undefined);
export const FAR_M = 50, HAND_M = 20;          // nearer than FAR_M he is left where he is; from HAND_M on he fights (tactics.js)
const BEAST = /wolf|dog|jackal|leopard|boar|tiger|bear/, TIMED = /^(defend|survive)$/, WAYS = /^(go_to|follow|escort|drive_chariot|deliver)$/;
// how far off and how fast he comes: on foot 60 m at a run, a beast, an elephant, on horseback
export function comes(x) {
  const m = String(x.model || ''), big = /elephant/.test(m) && !/(foot|guard|driver|mahout)/.test(m);
  if (big) return { m: 90, v: 5.2, big }; const k = foeKind(x.npcId, x.localId, x.group, x.model, x.id);
  return k === 'rider' ? { m: 85, v: 6.5 } : k === 'beast' ? { m: 65, v: 5 } : { m: 60, v: 4 };
}

// what he is told as a charge is turned
const TURNED = { more: { en: 'She turns! # more charges.', hi: 'वह लौट रही है! # हमले और।' }, one: { en: 'She turns! One more charge.', hi: 'वह लौट रही है! एक हमला और।' }, last: { en: 'She turns. The line holds!', hi: 'वह लौट गई। पंक्ति अडिग है!' } };
export class FoesCome {
  constructor(sys) {
    this.s = sys; this.log = []; const on = (k, f) => sys.g.bus.on(k, f), anew = () => { this.first = null; }; on('MissionRetry', anew); on('MissionEnded', anew);          // (after a Retry they come to where he stands then)
    for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) on(k, (e) => { anew(); this.over(e.objectiveId); });
  }
  get tac() { const h = this.g.c && this.g.c.heroControls; return (h && h.tactics) || null; }
  // the attackers his file only named: they attack while the goal lasts, and run when it is over
  hire(d) {
    const s = this.s, who = P(d, 'attackers'); if (typeof who !== 'string') return;
    for (const x of s.entities(who)) if (!s.isProp(x) && !x.task && !x.hired && !x.gone && !x.down) { x.hired = d.id; x.task = 'fight_player'; if (BEAST.test(`${x.npcId} ${x.model}`)) x.den = x.pos.clone(); }
  }
  over(id) { for (const x of this.g.npcs.values()) if (id && x.hired === id && !x.gone) { x.hired = x.den = x.comes = null; x.offT = 0; if (x.down) continue; if (x.tac && this.tac) this.tac.release(x); x.task = 'flee'; } }
  get g() { return this.s.g; }
  // the goals that last, now
  goals() { const c = this.s.ctx; return c ? c.runner.tracker.active.filter((o) => o.state === 'active' && TIMED.test(o.def.type)).map((o) => o.def) : []; }
  // whose is he?  not the man of a defeat goal that must be won (it brings its own), unless this goal names him
  owns(d, x) {
    const s = this.s; if (x.gone || x.down || x.dead || x.task !== 'fight_player' || x.waits || x.watch || x.ai || x.extraFor || s.isProp(x)) return false;
    if ([P(d, 'attackers'), P(d, 'threat')].some((t) => typeof t === 'string' && s.entities(t).includes(x))) return true;
    return !s.activeDefeat().some((o) => !o.def.optional && s.defeatEntities(o.def).includes(x));
  }
  // the place they come to: whom or what he guards, while it is near the player; else the player.  null: he is not there yet
  guarded(d) {
    const s = this.s, hero = s.g.heroF0(), at = d.location ? s.ctx.resolveLocation(d.location) : null, t = d.target && s.entities(d.target)[0];
    const p = t && t.pos, q = at && s.g.kmToF0(at), near = (v) => v && flat(v).distanceTo(flat(hero)) < 40; if (near(p)) return p; if (near(q)) return q;          // (the herd is not there yet, he stands at the ford already: they come to him)
    return at ? null : hero;
  }
  // the way he is on with another goal, if it is long: they come from there
  ahead(hero) {
    const c = this.s.ctx; for (const o of c.runner.tracker.active) { if (o.state !== 'active' || o.def.optional || !WAYS.test(o.def.type) || !o.def.location) continue;
      const km = c.resolveLocation(o.def.location), p = km && this.g.kmToF0(km); if (p && flat(p).distanceTo(flat(hero)) > 100) return p; }
    return null;
  }
  // a place about m metres of way from `to`, on the side of `from`: dry, open, with a way that is no detour
  spot(to, from, m, seen = false) {
    const g = this.g, W = this.s.ways, hero = g.heroF0(), dir = flat(from).sub(flat(to)), a0 = dir.lengthSq() > 1 ? Math.atan2(dir.x, dir.z) : 0; let second = null, n = 0;
    const good = (q) => { const k = W.km(q); if (W.inWater(q) || W.walls.wet(k.x, k.y)) return false; const L = flat(q).distanceTo(flat(to)); if (L < m * 0.6 || L > m * 1.3) return false; const c = W.whole(k, W.km(to), false); if (!c) return false; let long = 0, a = k; for (const p of c) { long += Math.hypot(p.x - a.x, p.y - a.y) * 1000; a = p; } return long < m * 1.35; };
    const hidden = (q) => !W.seen(q) || !W.clear(hero, q, 0.1, true);
    const list = [() => W.before(to, from, m), ...[0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI].flatMap((a) => [1, 0.8].map((f) => () => flat(to).add(new THREE.Vector3(Math.sin(a0 + a) * m * f, 0, Math.cos(a0 + a) * m * f))))];
    for (const make of list) {
      let q = make(); if (!q) continue; q = g.onGround(g.free(g.onGround(q), 8, 1)); if (!good(q)) { if (++n > 24) break; continue; }
      if (seen || hidden(q)) return q; second = second || q;
    }
    return second;
  }
  send(d, x, to, i) {
    const g = this.g, how = comes(x), hero = g.heroF0(), ahead = this.ahead(hero), was = flat(x.pos).distanceTo(flat(to)); let at = null;
    if (ahead) to = hero;
    // (the second and the third stand beside the first, and set out with him)
    const F = this.first && this.first.id === d.id && this.first.m === how.m ? this.first.at : null; if (F) { const w = flat(F).sub(flat(to)).normalize(), b = Math.ceil(i / 2) * (i % 2 ? 1 : -1), q = g.onGround(g.free(F.clone().add(new THREE.Vector3(w.z, 0, -w.x).multiplyScalar(b * 2.6)).addScaledVector(w, i * 1.5), 5, 0.9)); if (!this.s.ways.inWater(q) && this.s.ways.clear(F, q, 0.4)) at = q; }
    at = at || this.spot(to, ahead || x.pos, how.m, !!(how.big || ahead)); if (!at) { this.s.gap('places', 'comes:' + d.id, `${d.type} ${d.id}: no open place for ${x.localId || x.id} to come from`); return false; }
    if (!F) this.first = { id: d.id, m: how.m, at: at.clone() };
    if (x.path) x.path = null; this.s.moveThing(x, at); x.way = null; const w = flat(to).sub(flat(at)); if (x.yaw !== undefined) { x.yaw = Math.atan2(w.x, w.z); if (x.obj) x.obj.rotation.y = x.yaw; }
    this.go(d, x, how); this.log.push(`${d.id}: ${x.localId || x.id} was ${Math.round(was)} m off, comes from ${Math.round(w.length())} m`); return true;
  }
  // men in waves (params.waves, enemy_waves): as one falls the next of the band comes (systems.damage, tactics.restand), three at the most
  go(d, x, how) { const W = Number(P(d, 'waves') || P(d, 'enemy_waves')) || 1; if (!how.big && W > 1 && !x.standsFor && !x.tac) x.standsFor = Math.min(3, W);
    x.comes = { id: d.id, d, v: how.v, big: !!how.big, t: 0 }; if (how.big && !x.charges && Number(P(d, 'waves')) > 1) x.charges = { goal: d.id, left: Number(P(d, 'waves')) - 1, from: x.pos.clone(), t: 0, v: how.v }; }
  update(dt) {
    const s = this.s, g = this.g; if (!s.ctx || !g.runner || g.runner.state !== 'stage' || g.cine || s.dark || s.cutsNow.length) return;
    this.t = (this.t || 0) - dt; if (this.t > 0) return; this.t = 0.5;
    for (const d of this.goals()) {
      const to = this.guarded(d); if (!to) continue; let i = 0; this.hire(d); for (const x of g.npcs.values()) if (x.down && x.charges && x.charges.goal === d.id) this.last(d.id);
      for (const x of [...g.npcs.values()]) {
        if (x.cameFor === s.ctx.stageId || !this.owns(d, x)) continue; const D = Math.min(flat(x.pos).distanceTo(flat(to)), flat(x.pos).distanceTo(flat(g.heroF0()))); x.cameFor = s.ctx.stageId;          // (once a stage: two goals that last side by side had sent the same men again and again)
       
        if (D > FAR_M) this.send(d, x, to, i++); else if (D > 30 && !this.sneaks()) this.go(d, x, comes(x));
      }
    }
  }
  // the last charge is turned (or she lies there): the line is held, he need not wait for the clock
  last(id) { const c = this.s.ctx, o = c && c.runner.tracker.active.find((x) => x.def.id === id && x.state === 'active'); if (o && o.met && !o.ruleMet) { this.log.push(`${id}: the last charge is turned, held after ${Math.round(o.elapsed || 0)} s`); o.met(); } }
  sneaks() { const h = this.g.c && this.g.c.heroControls; return !!(h && h.moves && h.moves.crouch); }
  // one step of one who comes (systems.npcTask).  false: he fights now, by tactics.js
  walk(x, hero, dt) {
    const C = x.comes, s = this.s; if (!C) return x.charges ? this.charge(x, hero, dt) : false;
    C.t += dt; const d = flat(x.pos).distanceTo(flat(hero)), to = !C.back && this.guarded(C.d); const end = () => { x.comes = null; if (x.charges) x.charges.t = 0; const T = this.tac; if (T) (x.tac || T.init(x)).alerted = true; };
    if (C.back) { const L = flat(x.pos).distanceTo(flat(C.back)); if (L > 3 && C.t < 25) { s.step(x, C.back, dt, C.v, 1.5); return true; } x.speed = 0; if (!x.charges) return true; if (x.charges.left <= 0) { this.last(C.id); return true; } if (C.t < C.rest) return true; x.charges.left--; x.hp = x.maxHp || 100; x.comes = { id: C.id, d: C.d, v: C.v, big: C.big, t: 0 }; return true; }
    if (onCar(x) || x.hurt || C.t > 60 || d < (C.big ? 12 : HAND_M) || !(this.goals().some((o) => o.id === C.id) || (s.fights && s.fights.on.has(C.id)))) { end(); return false; }
    x.faceTarget = null; s.step(x, to && flat(to).distanceTo(flat(x.pos)) > 6 ? to : hero, dt, C.v, 0); return true;
  }
  // a charge has struck, or lasted 9 s: back to where she came from, a few seconds there, and the next one
  charge(x, hero, dt) {
    const c = x.charges, T = x.tac; c.t += dt; const hit = T && (T.state === 'recover' || (T.state === 'strike' && T.t <= 0)); if (hit) c.hit = (c.hit || 0) + dt;
    if (c.t < 9 && !(c.hit > 0.3)) return false; this.turn(x); return true;
  }
  turn(x) {
    { const h = this.g.hud, n = x.charges.left, w = n > 1 ? TURNED.more : n ? TURNED.one : TURNED.last; if (h && h.toast) h.toast((w[h.lang] || w.en).replace('#', n), 3); audio.ui('objective'); }
    const c = x.charges, T = this.tac; c.hit = 0; c.t = 0; x.hurt = false; if (x.tac) { if (T) T.release(x); x.tac.state = 'idle'; x.tac.engaged = x.tac.alerted = false; }
    const d = this.goals()[0], at = c.from, w = flat(at).sub(flat(x.pos)), L = w.length(), to = L > 62 ? flat(x.pos).addScaledVector(w, 62 / L) : flat(at); x.faceTarget = null;
    x.comes = { id: d ? d.id : '', d: d || {}, v: c.v, big: true, t: 0, back: this.g.onGround(to), rest: 14 }; this.log.push(`${x.localId || x.id}: turned, ${c.left} more`);
  }
  // struck so often that she has enough (systems.damage): she turns, and is fresh again when the next charge begins (her bar stood full in the moment she turned).  Who strikes to kill kills her
  enough(x, lethal) { if (!x.charges || x.comes || !(x.hp > 0 ? x.hp <= 0.4 * (x.maxHp || 100) : !lethal)) return false; if (!(x.hp > 0)) x.hp = 1; this.turn(x); return true; }
}
