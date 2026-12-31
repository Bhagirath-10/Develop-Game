// Thieves on the moving cart (ch01_iron_for_the_smith): defeat with params.on_cart.  One after the other they run up from behind, hop on
// at the open back and pull at the load; the driver shakes each off with the reins: left, right, left.  Three swings and he lies in the
// road.  After 15 s smaller swings are enough, and after 35 s he slips off by himself: nobody stays stuck.  The road is not cut meanwhile.
// (Without this module the goal is a plain fight.)
import * as THREE from 'three';
import { CHARIOT } from './player/mount.js';
import { audio } from '../audio/audio.js';

const P = (d, k) => (d && d.params ? d.params[k] : undefined), flat = (v) => new THREE.Vector3(v.x, 0, v.z);
const SWINGS = 3, SWING = 0.3, EASY_S = 15, OFF_S = 35, RUN = 5.6, HOP_S = 0.45;
const WORDS = {
  en: { on: 'A thief on the cart! Steer left and right!', left: ['Steer left!', 'Steer right!'], off: 'He is off!', next: 'One more jumps on!' },
  hi: { on: 'गाड़ी पर चोर! बाएँ-दाएँ मोड़िए!', left: ['बाएँ मोड़िए!', 'दाएँ मोड़िए!'], off: 'वह गिर गया!', next: 'एक और चढ़ आया!' },
};
export class CartThief {
  constructor(sys) { this.s = sys; this.o = null; this.log = []; const b = sys.g.bus; b.on('ObjectiveStarted', (e) => { if (P(e.def, 'on_cart')) this.o = { d: e.def, n: null, k: 0, t: 0, felled: 0 }; }); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => { if (this.o && this.o.d.id === e.objectiveId) this.end(); }); for (const k of ['MissionEnded', 'MissionRetry']) b.on(k, () => this.end()); }
  end() { const O = this.o; this.o = null; if (O) for (const x of this.s.entities(O.d.target)) if (x.onCart) { x.onCart = null; x.ai = null; x.reins = false; } }
  // the roads are not cut while one of them is still to be shaken off (systems.js updateCut)
  get holds() { return !!this.o; }
  get car() { const h = this.s.g.c.heroControls, m = h && h.mount; return m && m.driving && m.chariot ? m.chariot : null; }
  word(k) { const w = WORDS[this.s.g.hud.lang === 'hi' ? 'hi' : 'en']; return w[k]; }
  say(t, s = 1.6) { this.s.g.hud.toast(t, s); }
  // a place on the cart (frame 0): x to its left, z forward
  side(f) { return this.s.aboard && this.s.aboard.sits ? (f ? 0.34 : 0.26) : f ? -0.2 : 0.2; }          // (Kshema sits on the left sack: they get on at the right)
  at(c, x, z, y = 0) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); return c.pos.clone().sub(this.s.g.root.position).add(new THREE.Vector3(k * x + s * z, y, -s * x + k * z)); }
  update(dt) {
    const O = this.o, g = this.s.g, c = this.car; if (!O || !(dt > 0) || g.cine || this.s.inDark) return;
    if (!O.n) {
      const x = this.s.entities(O.d.target).find((e) => !this.s.isProp(e) && !e.down && !e.dead && !e.gone); if (!x) return; if (!c) { O.foot = (O.foot || 0) + dt; if (O.foot > 12) { O.foot = 0; this.s.damage(x, 1000, true, false); } return; }          // (he left the cart: they give up, nobody waits for ever)
      if (x.loaded === false && (O.body = (O.body || 0) + dt) < 8) return;          // (his body is still read in: nobody jumps on unseen)
      O.wait = (O.wait || 0) + (c.speed > 0.8 ? dt : dt * 0.25); if (O.wait < (O.felled ? 1.5 : 3)) return;          // (the cart rolls first; one that stands is found too, later)
      x.path = null; this.s.moveThing(x, g.onGround(this.at(c, O.felled ? -1.2 : 1.2, -9))); O.n = x; O.phase = 'run'; O.t = 0; x.onCart = O.d.id; x.ai = () => true; g.acting && g.acting.stop && g.acting.stop(x.id);
      return;
    }
    const x = O.n; O.t += dt; if (x.down || x.gone) { O.n = null; O.wait = 0; return; } if (!c) { x.ai = null; x.onCart = null; x.reins = false; O.n = null; O.wait = 0; return; }
    if (O.phase === 'run') {
      const to = g.onGround(this.at(c, O.felled ? -0.3 : 0.3, -2.1)), w = flat(to).sub(flat(x.pos)), L = w.length(), v = Math.max(RUN, c.speed + 2.2), st = Math.min(L, v * dt); if (L > 1e-3) { x.pos.addScaledVector(w.normalize(), st); x.yaw = Math.atan2(w.x, w.z); }
      x.pos.y = g.onGround(x.pos.clone()).y; x.speed = v; this.place(x);
      if (L < 0.35 || O.t > 8) { O.phase = 'hop'; O.t = 0; O.from = x.pos.clone(); x.reins = true; }          // (reins: he stands on a car: solid.js does not put him down beside it)
      return;
    }
    const seat = this.at(c, this.side(O.felled), -0.5, CHARIOT.deck + 0.05); x.speed = 0; x.yaw = c.yaw;
    if (O.phase === 'hop') {
      const k = Math.min(1, O.t / HOP_S); x.pos.lerpVectors(O.from, seat, k); x.pos.y += Math.sin(Math.PI * k) * 0.35; this.place(x);
      if (k >= 1) { O.phase = 'on'; O.t = 0; O.k = 0; O.turned = 0; O.yaw = c.yaw; O.last = 0; g.acting && g.acting.perform(x.id, 'grip', { loop: true }); this.say(O.felled ? this.word('next') : this.word('on'), 2.6); audio.ui('back'); this.log.push('on the cart'); }
      return;
    }
    // on it: he sways with the swings.  A swing counts when it goes the other way than the last one
    let q = c.yaw - O.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); O.yaw = c.yaw; if (Math.sign(q) !== Math.sign(O.turned) && Math.abs(q) > 0.002) O.turned = 0; O.turned += q;
    O.lean = (O.lean || 0) + ((-Math.sign(q) * Math.min(1, Math.abs(q) / dt / 0.4)) * 0.45 - (O.lean || 0)) * Math.min(1, dt * 5);
    const side = Math.sign(O.turned), need = O.t > EASY_S ? SWING * 0.4 : SWING;
    if (Math.abs(O.turned) >= need && side !== O.last) { O.last = side; O.k++; audio.ui('tick'); if (O.k < SWINGS) this.say(this.word('left')[side > 0 ? 1 : 0], 1.4); }          // (yaw grows to the left)
    const p = this.at(c, this.side(O.felled) + O.lean * -0.5, -0.5 - O.k * 0.09, CHARIOT.deck + 0.05); x.pos.copy(p); this.place(x); if (x.obj) x.obj.rotation.z = O.lean; O.put = p.clone(); O.car = c.pos.clone();
    if (O.k >= SWINGS || O.t > OFF_S) this.off(x, c);
  }
  // at the end of the step: whatever moved him or the cart since, he stands on it (systems.js)
  hold() {
    const O = this.o, x = O && O.n, c = this.car; if (!x || !c || O.phase !== 'on' || !O.put) return; const by = c.pos.clone().sub(O.car);
    if (!this.moved) { const a = x.pos.distanceTo(O.put), b = by.length(); if (a > 0.1 || b > 0.1) this.moved = { him: +a.toFixed(2), cart: +b.toFixed(2) }; }
    O.put.add(by); O.car.copy(c.pos); x.pos.copy(O.put); this.place(x);
  }
  place(x) { if (!x.obj) return; x.obj.position.copy(x.pos); x.obj.rotation.y = x.yaw; }
  off(x, c) {
    const g = this.s.g, O = this.o; this.log.push(`off after ${O.t.toFixed(1)} s, ${O.k} swings`); if (g.acting) g.acting.stop(x.id); x.obj.rotation.z = 0; x.ai = null; x.onCart = null; x.reins = false; O.n = null; O.wait = 0; O.felled++;
    this.s.moveThing(x, g.onGround(g.free(this.at(c, -Math.sign(O.last || 1) * 1.3, -2.6), 3, 0.5))); this.say(this.word('off'), 1.6); audio.ui('objective'); this.s.damage(x, 1000, true, false);
  }
  // for the tests: where he is, against where he should be
  get facts() { const O = this.o, x = O && O.n, c = this.car; if (!x || !c) return null; const w = x.obj.getWorldPosition(new THREE.Vector3()); let shown = true; for (let o = x.obj; o; o = o.parent) shown = shown && o.visible; const d = (v) => +Math.hypot(v.x, v.z).toFixed(2); return { moved: this.moved || null, since: O.put ? { him: d(x.pos.clone().sub(O.put)), cart: d(c.pos.clone().sub(O.car)) } : null, id: x.localId || x.id, phase: O.phase, t: +O.t.toFixed(1), swings: O.k, from_cart: d(flat(x.pos).sub(flat(this.at(c, 0, 0)))), drawn_from_cart: d(w.sub(c.pos)), over_road: +(x.pos.y - this.s.g.onGround(x.pos.clone()).y).toFixed(2), loaded: !!x.loaded, shown, down: !!x.down, thieves: this.s.entities(O.d.target).map((e) => `${e.localId}${e.down ? ' down' : ''} ${d(flat(e.pos).sub(flat(this.at(c, 0, 0))))} m`), speed: +c.speed.toFixed(1) }; }
  // for the autopilot: where a driver steers to shake him off, or null
  swing(hero) { const O = this.o, c = this.car; if (!O || O.phase !== 'on' || !O.n || !c) return null; const a = O.course ?? (O.course = c.yaw), k = (O.last || -1) > 0 ? -1 : 1, yaw = a + k * 0.75; return hero.clone().add(new THREE.Vector3(Math.sin(yaw) * 9, 0, Math.cos(yaw) * 9)); }
}
