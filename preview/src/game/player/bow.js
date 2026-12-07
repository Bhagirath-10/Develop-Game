// The bow outside the archery minigame (doc 08 C3.2, C7, C4): aim over the shoulder, hold to draw (strength 0..1 in
// 0.9 s), let go to shoot, on foot and from a horse (sway grows with the gait, doc 08 C10).  On a phone the aim locks
// onto the best target in a 25 degree cone up to 40 m (doc 08 C7.1 Full lock); on a desktop it is free aim.
// Dhyana (C4): slow time to 0.3, mark up to four targets (the reticle passing over them, or a tap on a phone), let go
// and the marked arrows fly one after another, 0.25 s apart; the bar drains 12 a second and 5 a mark.
// The archery minigame of the mission (game.js arch) keeps its own draw and shot; this file only plays the hero's
// bow clips for it.
import * as THREE from 'three';
import { aimDirection } from '../archery.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const DHYANA = { max: 100, drain: 12, mark: 5, slow: 0.3, regen: 1.5, maxMarks: 4, gap: 0.25 };
const DRAW_S = 0.9;

export class Bow {
  constructor(h) {
    this.h = h; this.aiming = false; this.drawing = false; this.draw = 0;
    this.dhyana = DHYANA.max; this.focus = false; this.marks = []; this.volley = null;
    this.target = null; this.shots = 0; this.hits = 0; this.log = [];
  }
  get game() { return this.h.game; }
  minigame() { return !!(this.game && this.game.arch); }

  // targets the aim help and dhyana may pick: mission foes and the straw butts (never the protected, doc 08 C7.4)
  targets() {
    const g = this.game; if (!g) return [];
    const out = [];
    for (const x of g.sys.foes()) if (x.obj && !x.pickups) out.push({ id: 'npc:' + x.id, foe: x, centre: () => g.sceneOf(x.pos).add(V(0, 1.35, 0)) });
    for (const s of g.straw || []) out.push({ id: s.id, straw: s, centre: () => g.sceneOf(s.pos).add(V(0, 1.25, 0)) });
    return out;
  }
  best(maxDeg = 25, maxD = 40) {
    const cam = this.h.camera; const dir = this.game ? this.game.aimDir() : V(0, 0, 1);
    let best = null, bs = 1e9;
    for (const t of this.targets()) {
      const c = t.centre(); const to = c.clone().sub(cam.position); const d = to.length(); if (d > maxD) continue;
      const ang = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(to.normalize().dot(dir), -1, 1)));
      if (ang > maxDeg) continue;
      const sc = ang + d * 0.5 - (t.foe ? 15 : 0);
      if (sc < bs) { bs = sc; best = t; }
    }
    return best;
  }

  setAim(on) {
    const g = this.game; if (!g || this.minigame()) return;
    if (on === this.aiming) return;
    this.aiming = on; g.aiming = on;
    if (!on) { this.cancelDraw(); if (this.focus) this.endFocus(); g.aimOverride = null; this.target = null; g.hud.reticle.classList.remove('on'); }
    else { g.hud.reticle.classList.add('on'); this.h.state.yaw = this.h.state.camYaw; }
  }
  startDraw() { if (!this.aiming) this.setAim(true); if (this.h.weapons.arrows <= 0) return; this.drawing = true; this.h.audioBow('draw'); }
  cancelDraw() { this.drawing = false; this.draw = 0; }
  release() {
    const g = this.game; if (!g || !this.drawing) return;
    const draw = this.draw; this.drawing = false; this.draw = 0;
    if (this.focus && this.marks.length) { this.startVolley(); return; }
    if (draw < 0.25) { this.h.audioBow('cancel'); return; }
    this.fire(draw, null);
  }
  // one arrow: at the reticle (desktop), or at the locked target (phone Full lock), with the sway of the gait
  fire(draw, at) {
    const g = this.game, h = this.h; if (h.weapons.arrows <= 0) return;
    h.weapons.arrows--; this.shots++;
    const speed = 14 + 28 * draw;
    const from = g.launchPoint();
    let dir;
    if (at) dir = aimDirection(from, at, speed);
    else if (g.aimOverride) dir = aimDirection(from, g.aimOverride(), speed);
    else dir = g.aimPoint().sub(from).normalize();
    // sway (doc 08 C3.2, C10): a little wobble, more on a moving horse
    const sway = THREE.MathUtils.degToRad((at ? 0 : 0.8) * h.mount.swayFactor());
    if (sway > 0) { dir.applyAxisAngle(V(0, 1, 0), (Math.random() - 0.5) * 2 * sway); dir.y += (Math.random() - 0.5) * 2 * sway; dir.normalize(); }
    h.audioBow('release', from, draw);
    h.setClipOnce('bow_release', 0.7);
    g.flight.fire(from.clone().sub(g.root.position), dir.multiplyScalar(speed), 'player', { onLand: (arrow, target) => this.landed(arrow, target, draw) });
    this.log.push('shot');
  }
  landed(arrow, target, draw) {
    const g = this.game; if (!g || !target) return;
    if (target.kind === 'straw') { this.hits++; g.hud.toast(g.hud.t('hit'), 1); this.log.push('hit ' + target.id); }
    if (target.kind === 'npc') {
      const n = g.npcs.get(target.id); if (!n) return;
      if (g.sys.isFoe(n)) { g.sys.damage(n, 18 + 22 * draw, true, true); this.hits++; this.log.push('hit ' + n.id); if (n.down) this.dhyana = Math.min(DHYANA.max, this.dhyana + 5); }
    }
  }

  // ---- dhyana
  toggleFocus() {
    if (this.focus) { this.endFocus(); return; }
    if (!this.aiming || this.dhyana < 10 || this.h.moves.sprinting) { if (this.dhyana < 10) this.h.say('dhyana_empty', 1); return; }
    this.focus = true; this.marks = []; this.h.sound('dhyana');
    this.log.push('dhyana on');
  }
  endFocus() { this.focus = false; this.marks = []; this.log.push('dhyana off'); }
  mark(t) {
    if (!this.focus || !t || this.marks.some((m) => m.id === t.id) || this.marks.length >= DHYANA.maxMarks || this.marks.length >= this.h.weapons.arrows) return false;
    this.marks.push(t); this.dhyana = Math.max(0, this.dhyana - DHYANA.mark); this.h.sound('mark');
    this.log.push('mark ' + t.id);
    return true;
  }
  // a tap on the screen (phone): the target nearest the tap within 60 px
  markAtScreen(x, y) {
    const cam = this.h.camera; let best = null, bd = 60;
    for (const t of this.targets()) {
      const p = t.centre().project(cam); if (p.z > 1) continue;
      const sx = (p.x * 0.5 + 0.5) * innerWidth, sy = (-p.y * 0.5 + 0.5) * innerHeight; const d = Math.hypot(sx - x, sy - y);
      if (d < bd) { bd = d; best = t; }
    }
    return best ? this.mark(best) : false;
  }
  startVolley() { this.volley = { list: this.marks.slice(), t: 0, i: 0 }; this.marks = []; }

  // ---- every frame (dt: game time, slowed by dhyana; real: wall seconds)
  update(dt, real) {
    const h = this.h, g = this.game;
    if (!this.focus) this.dhyana = Math.min(DHYANA.max, this.dhyana + DHYANA.regen * real);
    if (!g) return;
    if (this.minigame()) {
      // the mission's archery: the hero's bow clips follow its draw
      const a = g.arch; const want = a && a.drawing ? (a.draw >= 1 ? 'bow_hold' : 'bow_draw') : g.aiming ? 'bow_hold' : null;
      h.wantClip('bow', want);
      return;
    }
    if (this.aiming) {
      h.state.yaw = h.state.camYaw;
      if (this.drawing) this.draw = Math.min(1, this.draw + real / DRAW_S);
      // aim help: Full lock on the phone (doc 08 C7.1, C7.3); the melee lock-on target counts too
      const lockOk = h.input.device !== 'kb' || h.melee.lock;
      const t = lockOk ? (h.melee.lock ? { id: 'lock', centre: () => h.melee.lock.head(V()).add(V(0, -0.35, 0)) } : this.best()) : null;
      this.target = t;
      g.aimOverride = t && !this.focus ? t.centre : null;
      if (t && lockOk) {
        // the camera turns toward the target a little each frame
        const c = t.centre(); const want = Math.atan2(c.x - h.state.pos.x, c.z - h.state.pos.z);
        let d = want - h.state.camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); h.state.camYaw += d * Math.min(1, real * 6);
      }
      if (this.focus) {
        this.dhyana = Math.max(0, this.dhyana - DHYANA.drain * real);
        // rank 2: the reticle passing over a target marks it (desktop); taps mark on a phone (markAtScreen)
        const near = this.best(4, 60); if (near && h.input.device !== 'touch') this.mark(near);
        // the locked foe is marked at once (the reticle is on him)
        if (h.melee.lock && h.input.device !== 'touch') { const L = h.melee.lock; this.mark({ id: 'lock:' + L.id, centre: () => L.head(V()).add(V(0, -0.35, 0)) }); }
        if (this.dhyana <= 0) { h.say('dhyana_empty', 1); if (this.marks.length) this.startVolley(); this.endFocus(); }
      }
      g.hud.reticle.style.setProperty('--draw', String(this.draw));
      g.hud.reticle.classList.toggle('on', true);
      h.wantClip('bow', this.drawing ? (this.draw >= 1 ? 'bow_hold' : 'bow_draw') : 'bow_hold');
    } else h.wantClip('bow', null);
    // a dhyana volley: the marked arrows, 0.25 s apart, each true to its mark
    const v = this.volley;
    if (v) {
      v.t -= real;
      if (v.t <= 0 && v.i < v.list.length) { const m = v.list[v.i++]; this.fire(1, m.centre()); v.t = DHYANA.gap; }
      if (v.i >= v.list.length && v.t <= 0) { this.volley = null; if (this.focus) this.endFocus(); }
    }
  }
}
