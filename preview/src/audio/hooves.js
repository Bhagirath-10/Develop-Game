// The horse's hooves and the chariot's wheels (doc 13 C4: hooves by gait and ground; wheels rumble on earth).
// Unshod hooves (no iron shoes in this age): a soft thud on grass and sand, a dull clop on earth, a harder hollow clop
// on stone and brick; the shallows splash.  Each gait has its own footfall (doc 09 C3):
//   walk     four even beats           trot  two beats (diagonal pairs, the two feet nearly together)
//   canter   three beats, then a lift  gallop four quick beats rolling, then a lift
// at the stride rate of the speed, kept in time with the ground covered (any frame rate).  The ridden horse, the
// called horse trotting up and the chariot's team (two horses, the second a little out of step when voices allow);
// the chariot adds a looping rumble of its wheels whose loudness and pitch follow its speed.
import * as THREE from 'three';
import { groundKind } from '../render/groundlife.js';

const STRIDE = [0, 1.8, 2.6, 4.0, 5.5];                 // metres a stride, by gait
const BEATS = [
  null,
  [[0, 1], [0.25, 0.8], [0.5, 0.95], [0.75, 0.8]],
  [[0, 1], [0.025, 0.6], [0.5, 1], [0.525, 0.6]],
  [[0, 0.85], [0.17, 1], [0.31, 0.8]],
  [[0, 0.85], [0.08, 0.8], [0.19, 1], [0.27, 0.85]],
];
const LOUD = [0, 0.32, 0.42, 0.52, 0.62];
const gaitOf = (v) => (v < 0.3 ? 0 : v < 2.6 ? 1 : v < 5.4 ? 2 : v < 9.5 ? 3 : 4);
const HOOF = { grass: 'hoof_soft', sand: 'hoof_soft', dirt: 'hoof_dirt', packed: 'hoof_dirt', stone: 'hoof_hard', wood: 'hoof_hard', water: 'step_water' };

export class Hooves {
  constructor(s) {
    this.s = s; this.ph = new WeakMap(); this.wheel = null; this.wheelG = 0; this.n = 0; this.ground = 'dirt';
    this._p = new THREE.Vector3(); this._f = new THREE.Vector3(); this.posT = 0;
  }
  update(dt) {
    const s = this.s, c = s.c, ctl = c.ctl && c.ctl(), m = ctl && ctl.mount;
    if (!m || !dt) { this.stopWheel(); return; }
    const x = m.horse;
    if (x && x.H) this.horse(x, x.pos, x.speed, dt, m.riding ? 2 : 1, 1, x.state === 'ridden' ? 0 : 0.4);
    const ch = m.chariot;
    if (ch && ch.C) {
      // the team ahead of the car (about 2.6 m along the pole)
      const f = this._f.set(Math.sin(ch.yaw), 0, Math.cos(ch.yaw)), p = this._p.copy(ch.pos).addScaledVector(f, 2.6);
      this.horse(ch, p, ch.speed, dt, m.driving ? 2 : 1, 1.15, 0);
      if (s.voices.length < 12) this.horse(ch.C, p, ch.speed, dt, 1, 0.8, 0.37);
      this.wheels(ch, dt);
    } else this.stopWheel();
    // a rider who charges is heard coming, from his side and louder as he nears (behind the camera there was only a mark at the edge)
    if (ctl.game) for (const n of ctl.game.npcs.values()) if (n.tac && n.tac.state === 'charge' && !n.down) this.horse(n.tac, ctl.game.sceneOf(n.pos), n.speed, dt, 2, 1.3, 0);
  }
  // one horse's footfalls: key (its phase), pos (scene), speed m/s
  horse(key, pos, speed, dt, prio, loud, off) {
    const gait = gaitOf(speed);
    let st = this.ph.get(key); if (!st) { st = { ph: off || 0 }; this.ph.set(key, st); }
    if (!gait) return;
    const hz = speed / STRIDE[gait], a = st.ph, b = a + hz * dt; st.ph = b;
    const beats = BEATS[gait];
    for (let k = Math.floor(a); k <= Math.floor(b); k++) {
      for (const [o, g] of beats) {
        const t = k + o; if (t <= a || t > b) continue;
        this.hoof(pos, gait, g * loud, (t - a) / hz, prio);
      }
    }
  }
  hoof(pos, gait, g, delay, prio) {
    const s = this.s, world = s.c.world();
    const kind = world ? groundKind(world, pos, pos.y) : 'dirt'; this.ground = kind;
    const name = HOOF[kind] || 'hoof_dirt';
    s.play(name, { pos: { x: pos.x, y: pos.y + 0.1, z: pos.z }, gain: LOUD[gait] * g * (kind === 'water' ? 1.3 : 1), rate: 0.92 + Math.random() * 0.14, ref: 4.5, prio, delay: Math.min(0.1, delay), as: 'hoof' });
    this.n++;
  }
  // the wheels: a looping rumble, louder and higher with speed
  wheels(ch, dt) {
    const s = this.s, t = s.ctx.currentTime, v = ch.speed;
    if (v < 0.3) { this.stopWheel(); return; }
    if (!this.wheel || !s.voices.includes(this.wheel)) {
      this.wheel = s.play('wheel_roll', { pos: ch.pos, gain: 0.0001, loop: true, ref: 5, prio: 2, as: 'wheels' }); this.wheelG = 0;
      if (!this.wheel) return;
    }
    const hard = this.ground === 'stone' || this.ground === 'packed';
    const g = Math.min(1, v / 9) * 0.55 * (hard ? 1.2 : 1);
    if (Math.abs(g - this.wheelG) > 0.01) { this.wheel.ch.g.gain.setTargetAtTime(g, t, 0.25); this.wheelG = g; }
    this.wheel.src.playbackRate.setTargetAtTime(0.65 + Math.min(1, v / 11) * 0.7, t, 0.3);
    if ((this.posT -= dt) <= 0) { this.posT = 0.1; s.move(this.wheel, ch.pos); }
  }
  stopWheel() { if (this.wheel) { this.s.stop(this.wheel, 0.3); this.wheel = null; this.wheelG = 0; } }
  state() { return { hooves: this.n, ground: this.ground, wheels: !!this.wheel, wheelGain: Math.round(this.wheelG * 100) / 100 }; }
}
