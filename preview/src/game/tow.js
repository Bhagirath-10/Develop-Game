// A boat on a rope (params.tow: the id of a spawned boat, any objective): the hero walks along the bank and pulls it
// up the river, as boats go against the stream.  It keeps to the water beside him; where there is none for 40 m it slides
// behind him over the wet bank.  He goes no faster than a brisk walk.  One draw call more: the rope.
import * as THREE from 'three';
import { WATER_Y } from './player/moves.js';
import { Plough } from './plough.js';          // what else is pulled: a plough over a field (params.plough)
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z);
const FAR_M = 46;          // (the river may lie 40 m from the path: the boat keeps to the water, it does not slide over the grass with five people in it)
export class Tow {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.on = null; this.plough = new Plough(sys); const end = (e) => { if (this.on && (!e || e.objectiveId === undefined || this.on.id === e.objectiveId)) this.end(); };
    this.g.bus.on('ObjectiveStarted', (e) => { const t = e.def && e.def.params && e.def.params.tow; if (typeof t === 'string') { this.end(); this.on = { id: e.def.id, what: t, t: 0, goal: null, yaw: 0 }; } });
    for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) this.g.bus.on(k, end); for (const k of ['MissionEnded', 'MissionRetry']) this.g.bus.on(k, () => this.end());
  }
  end() { this.on = null; if (this.rope) this.rope.visible = false; }
  cap(S) { return this.on ? S.walk * 1.45 : Infinity; }
  water(hero, from) {            // the nearest open water beside or behind the hero, not far from where the boat is
    const g = this.g, y = g.state.yaw, fwd = V(Math.sin(y), 0, Math.cos(y)); let best = null;
    for (let i = 0; i < 16; i++) { const d = V(Math.sin(i * Math.PI / 8), 0, Math.cos(i * Math.PI / 8)); for (const m of this.long ? [9, 12, 16, 20, 26, 32, 38] : [6, 9, 12, 16, 20, 26, 32]) { const p = hero.clone().addScaledVector(d, m), h = g.ground(p); if (h === null || h === undefined || h > WATER_Y - 0.25) continue; const c = m + flat(p).distanceTo(flat(from)) * 0.35 + d.dot(fwd) * 4; if (!best || c < best.c) best = { c, p }; } }
    if (best) { best.p.y = WATER_Y - 0.12; return best.p; } const p = hero.clone().addScaledVector(fwd, -5); return g.onGround(p);
  }
  update(dt) {
    this.plough.update(dt); const T = this.on; if (!T) return; const g = this.g, x = this.sys.entities(T.what)[0], hero = g.heroF0(); if (!x) return;
    // drawn where it is: put down on the hero it was drawn some metres before him (game.js), and its first step was lost
    if (T.drawn !== x) { T.drawn = x; this.long = /boat_sail/.test(x.model || ''); if (x.look) T.yaw = x.look.rotation.y; if (!x.base) x.base = x.pos.clone(); if (x.look && x.look.parent === x.obj) x.look.position.copy(x.base); }
    const far = flat(x.pos).distanceTo(flat(hero)); T.t -= dt; if (T.t <= 0 || !T.goal) { T.t = 0.35; T.goal = this.water(hero, far > FAR_M ? hero : x.pos); }
    const to = T.goal.clone().sub(x.pos), len = flat(to).length(); if (far > FAR_M) x.pos.copy(T.goal); else if (len > 0.05) x.pos.addScaledVector(to, Math.min(1, Math.max(1.2, Math.min(4, len)) * dt / len)); this.sys.moveThing(x, x.pos.clone());
    if (len > 0.6 && far <= FAR_M) T.want = Math.atan2(to.x, to.z); if (T.want !== undefined && x.look) { let d = T.want - T.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); T.yaw += d * Math.min(1, dt * 1.5); x.look.rotation.y = T.yaw; }
    if (this.sys.folk) this.sys.folk.carried(x);
    if (!this.rope) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 3), 3)); this.rope = new THREE.Line(G, new THREE.LineBasicMaterial({ color: 0xb79a63 })); this.rope.frustumCulled = false; g.root.add(this.rope); }
    const l = /boat_sail/.test(x.model || '') ? 4 : 2.2, bow = x.pos.clone().add(V(Math.sin(T.yaw) * l, 0.75, Math.cos(T.yaw) * l)), hand = hero.clone().add(V(0, 1.25, 0)), A = this.rope.geometry.attributes.position; this.rope.visible = true;
    for (let i = 0; i < 9; i++) { const k = i / 8, p = hand.clone().lerp(bow, k); p.y -= Math.sin(k * Math.PI) * 0.45; A.setXYZ(i, p.x, p.y, p.z); } A.needsUpdate = true;
  }
}
