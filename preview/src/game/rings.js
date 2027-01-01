// Quick work round one spot, asked for with a param (the C# runtime needs none of it):
//   horses_spook | calm_animals   a beast shies: a gold ring lights up beside it; stand in it a moment, and it is calm.
//                                 Too late: it pulls loose for a moment (spook_flag); three times: bolt_flag.  shy_every_s: so many seconds from one ring to the next (7.5; on a long road with carts 14)
//   sparks   { "limit": 5, "lost_flag": "x", "around_m": 13 }: sparks land and burn; stand in the ring to beat them out.
//            One that burns too long is lost ground; `limit` of them set the flag.
// It gets easier after each lost try of the stage, at most two steps: a quarter more time between two rings, and one more may be missed.
// Cost: up to three rings and, for sparks, a small flame each (6 draw calls at most, 400 triangles).
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { makeFire } from './big_scenes.js';
import { MOVES } from './player/body.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z), P = (d, k) => (d && d.params ? d.params[k] : undefined);
const WORDS = {
  shy: { en: 'He shies! Stand in the ring, calm him.', hi: 'वह बिदका! घेरे में खड़े होकर शांत करो।' }, calm: { en: 'Good. He is calm.', hi: 'शाबाश। वह शांत है।' }, loose: { en: 'He pulls loose! Be quicker.', hi: 'वह छूट रहा है! जल्दी करो।' },
  spark: { en: 'Sparks! Beat out each fire: stand in its ring.', hi: 'चिनगारियाँ! घेरे में खड़े होकर आग बुझाओ।' }, burnt: { en: 'That patch is burnt!', hi: 'वह टुकड़ा जल गया!' },
};
export const beside = (a, b, m) => Math.hypot(a.x - b.x, a.z - b.z) < m;
export class Rings {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.on = null; this.pool = []; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => { if (this.on && this.on.d.id === e.objectiveId) this.end(); }); for (const k of ['MissionEnded', 'MissionRetry']) b.on(k, () => this.end());
  }
  say(k, s = 2) { const w = WORDS[k]; this.g.hud.toast(w[this.g.hud.lang] || w.en, s); }
  begin(d) {
    if (!d) return; const c = P(d, 'horses_spook') || P(d, 'calm_animals'), s = P(d, 'sparks'); if (!c && !s) return; this.end(); const g = this.g;
    const mt = g.c.heroControls && g.c.heroControls.mount; if (mt && mt.driving) mt.leaveChariot(); else if (mt && mt.riding) mt.dismount(true);      // he works on foot
    const near = (ids) => { for (const i of [].concat(ids)) if (typeof i === 'string') { const x = this.sys.entities(i)[0]; if (x) return x.pos; } return null; };
    const at = near(Array.isArray(c) ? c : []) || near([d.target || '', this.sys.vehicle || '']) || (d.location && this.sys.ctx.resolveLocation(d.location) && g.kmToF0(this.sys.ctx.resolveLocation(d.location))) || g.heroF0();
    const who = Array.isArray(c) && typeof c[0] === 'string' ? c[0] : null;
    // (a goal begins before he is set down at its place: for sparks it is measured when the first one falls)
    this.on = { d, who, kind: s ? 'spark' : 'shy', c: s || {}, at: flat(at).distanceTo(flat(g.heroF0())) < 60 ? at.clone() : g.heroF0(), place: s ? at.clone() : null, t: s ? 1.5 : 4, list: [], bad: 0, n: 0, lost: this.lost() }; this.say(s ? 'spark' : 'shy', 3);
  }
  // how often he lost this stage already (the mission log counts it from the checkpoint; the fail card's "Skip" uses the same number)
  lost() { const r = this.g.runner, c = this.sys.ctx; return r && r.log && c ? Math.min(2, r.log.failsAt(c.def.id, c.checkpointStage ?? c.def.start_stage)) : 0; }
  end() { if (this.on) for (const r of this.on.list) this.free(r); this.on = null; }
  free(r) { r.o.visible = false; this.pool.push(r.o); }
  make(kind) {
    let o = this.pool.find((x) => x.userData.kind === kind); if (o) this.pool.splice(this.pool.indexOf(o), 1); else {
      o = new THREE.Group(); o.userData.kind = kind; const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.42, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc648, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); ring.position.y = 0.1; o.add(ring); o.userData.ring = ring;
      if (kind === 'spark') o.add(makeFire([[0, 0, 0, 0.7, 0.6, 1.3, 1]], { flames: 16, smoke: 6, sparks: 10, rise: 7, glow: [[0, 0, 3.4]] })); this.g.root.add(o);
    } o.visible = true; return o;
  }
  update(dt) {
    const O = this.on; if (!O) return; const g = this.g, hero = g.heroF0(), spark = O.kind === 'spark', ease = 1.25 ** O.lost, time = spark ? 13 : 5.5 * ease; O.t -= dt;
    if (O.who && O.t <= 0) { const x = this.sys.entities(O.who)[0]; if (x && flat(x.pos).distanceTo(flat(hero)) < 60) O.at = x.pos.clone(); }      // the beast may be on its way
    if (O.place && !O.n && O.t <= 0) O.at = beside(O.place, hero, 60) ? O.place : hero;
    if (O.t <= 0 && O.list.length < (spark ? 3 : 1)) {
      O.n++; const a = O.n * 2.39996, m = spark ? 3 + ((O.n * 37) % 100) / 100 * (O.c.around_m || 13) : 3.1, p = g.onGround(g.free(O.at.clone().add(V(Math.sin(a) * m, 0, Math.cos(a) * m)), 4, 0.6)); const o = this.make(O.kind); o.position.copy(p);
      O.list.push({ o, p, n: `r${O.n}`, left: time, max: time, in: 0 }); O.t = (spark ? Math.max(4.4, 5.6 - O.n * 0.2) : Number(P(O.d, 'shy_every_s')) || 7.5) * ease; if (!spark) { this.say('shy'); audio.ui('objective'); }
    }
    for (const r of [...O.list]) {
      const inside = flat(r.p).distanceTo(flat(hero)) < 1.5; r.left -= dt; r.in = inside ? r.in + dt : Math.max(0, r.in - dt); const k = r.left / r.max; r.o.userData.ring.material.opacity = 0.5 + 0.35 * Math.sin(r.left * (k < 0.35 ? 16 : 7)); r.o.userData.ring.material.color.setHex(inside ? 0x8fe07a : k < 0.35 ? 0xff5a26 : 0xffc648);
      if (inside && MOVES.work_sweep && r.in < 0.1 && g.c.heroControls.heroGesture) g.c.heroControls.heroGesture(spark ? 'work_sweep' : 'act_stop', 1);
      if (r.in >= (spark ? 0.8 : 1)) { O.list.splice(O.list.indexOf(r), 1); this.free(r); audio.ui('pickup'); if (!spark && O.n % 2) this.say('calm', 1.2); continue; }
      if (r.left <= 0) {
        O.list.splice(O.list.indexOf(r), 1); this.free(r); O.bad++; this.say(spark ? 'burnt' : 'loose', 1.6); audio.ui('back'); const C = this.sys.ctx; if (!C) return;
        const f = spark ? (O.bad >= (O.c.limit || 5) + O.lost ? O.c.lost_flag : null) : O.bad >= 3 + O.lost ? P(O.d, 'bolt_flag') : P(O.d, 'spook_flag'); if (f) C.setFlag(f, true); if (this.on !== O) return;          // (the flag ended the work: its rings are put away already)
      }
    }
  }
  goal() { const O = this.on; if (!O || !O.list.length) return null; const r = O.list.slice().sort((a, b) => a.left - b.left)[0], p = r.p.clone(); p.key = r.n; return p; }
}
