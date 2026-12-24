// The bow outside the archery minigame (doc 08 C3.2, C7, C4): aim over the shoulder, hold to draw (strength 0..1 in
// 0.9 s), let go to shoot, on foot and from a horse (sway grows with the gait, doc 08 C10).  On a phone and a pad the
// aim assist (doc 18 MO8, Settings > Aim assist: Off / Low / High, src/ui/access.js AIM) turns the view gently toward
// a foe near the reticle (Low: 6 degrees, High: 10), never one beyond; High also bends the arrow onto a foe within
// 2.5 degrees of the reticle.  A foe locked in the fight (melee.js) is followed whatever the setting; on a desktop
// with the mouse it is free aim.
// Dhyana (C4): slow time to 0.3, mark up to four targets (the reticle passing over them, or a tap on a phone), let go
// and the marked arrows fly one after another, 0.25 s apart; the bar drains 12 a second and 5 a mark.
// The archery minigame of the mission (game.js arch) keeps its own draw and shot; this file only plays the hero's
// bow clips for it.
import * as THREE from 'three';
import { lineBlocked } from './sight.js';
import { aimDirection } from '../archery.js';
import { aimAssist } from '../../ui/access.js';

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
      if (sc < bs && !lineBlocked(this.game, this.h.state.pos.clone().add(V(0, 1.5, 0)), c)) { bs = sc; best = t; }      // not one behind a wall (doc 21 C2)
    }
    return best;
  }

  setAim(on) {
    const g = this.game; if (!g || this.minigame()) return;
    if (on === this.aiming) return;
    this.aiming = on; g.aiming = on;
    if (!on) { this.cancelDraw(); if (this.focus) this.endFocus(); g.aimOverride = null; this.target = null; g.hud.reticle.classList.remove('on'); }
    else { g.hud.reticle.classList.add('on'); this.h.state.yaw = this.h.state.camYaw; this.levelT = 0.35; }
  }
  startDraw() { if (this.h.weapons.arrows <= 0) { this.empty(); return; } if (!this.aiming) this.setAim(true); this.drawing = true; this.h.audioBow('draw'); }
  // no arrow left: a word, and the blade he has comes into his hand (he pressed Draw at a foe and nothing happened)
  empty() {
    const w = this.h.weapons, blade = w.main !== 'fists' ? w.main : w.back !== 'bow' && w.back ? w.back : 'fists';
    this.setAim(false); w.choose(blade); this.h.say('no_arrows', 2); this.log.push('empty ' + blade);
  }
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

  // ---- the aim assist (doc 18 MO8): the melee lock is followed; else on touch / a pad a foe near the reticle pulls
  assist(real) {
    const h = this.h, g = this.game, A = aimAssist();
    const lock = h.melee.lock;
    let t = null, full = false;
    if (lock) { t = { id: 'lock', centre: () => lock.head(V()).add(V(0, -0.35, 0)) }; full = true; }
    else if (A && h.input.device !== 'kb') t = this.best(A.cone, 40);
    this.target = t;
    const st = h.state, cam = h.camera;
    let gap = null;
    if (t) {
      const c = t.centre(); const dx = c.x - cam.position.x, dy = c.y - cam.position.y, dz = c.z - cam.position.z;
      const wantYaw = full ? Math.atan2(c.x - st.pos.x, c.z - st.pos.z) : Math.atan2(dx, dz), wantPitch = Math.atan2(dy, Math.hypot(dx, dz));
      let dYaw = wantYaw - st.camYaw; dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
      const dPitch = wantPitch - st.camPitch;
      gap = THREE.MathUtils.radToDeg(Math.hypot(dYaw, dPitch));
      // a lock follows fast; the assist eases, capped (the player's own drag always wins)
      const k = Math.min(1, real * (full ? 6 : A.rate));
      let sy = dYaw * k, sp = dPitch * k;
      if (!full) { const cap = THREE.MathUtils.degToRad(A.max) * real, m = Math.hypot(sy, sp); if (m > cap) { sy *= cap / m; sp *= cap / m; } }
      st.camYaw += sy; if (!full) st.camPitch = THREE.MathUtils.clamp(st.camPitch + sp, -1.2, 0.5);
    }
    // the arrow is bent onto the target only by a lock, or (High) when the reticle is already on it
    const bend = t && !this.focus && (full || (A && A.magnet > 0 && gap !== null && gap <= A.magnet));
    g.aimOverride = bend ? t.centre : null;
    this.gap = gap;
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
      // the bow comes up to the eye: a view looking down at the ground levels out in the first moment of the aim
      if (this.levelT > 0) { this.levelT -= real; if (h.state.camPitch < -0.1) h.state.camPitch += (-0.06 - h.state.camPitch) * Math.min(1, real * 10); }
      this.assist(real);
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
