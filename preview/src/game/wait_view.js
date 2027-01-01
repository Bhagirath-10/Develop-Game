// What he sees while his hands are busy (wait_hands.js).  A wait that is about somebody shows him:
//   params.kneel_by   "obj_dog"  he kneels at the animal's head, his hands at its mouth, and the camera is low on the other side of it
//   params.watch  "karna"    the camera stands where nothing is between it and him who is watched (params.watch_m: how near)
// The picture is lent, not taken: the first step he makes gives him his own camera back, and when he stands still again there it returns.
import * as THREE from 'three';
import { meetsBody } from './mission_cues.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), dir = (a) => V(Math.sin(a), 0, Math.cos(a));
const STEP_M = 0.35, STILL_S = 0.7, REACH = 0.62;          // (a step gives the camera back; so long he stands before it is lent again; from his knees to the mouth)
const HANDS = { armR: [0.12, -0.5, 0.85, -0.22, -0.12, 0.96, 1], armL: [-0.12, -0.5, 0.85, 0.22, -0.12, 0.96, 1], spine: [0, 0.22, 0], legs: [0, -0.35, 0.94, 0, -0.25, -1, 1] };          // (on his heels, both hands before him)

export class WaitView {
  constructor(g) { this.g = g; this.o = null; this.on = false; this.t = 0; }
  begin(o) { const p = o.def.params || {}; this.o = p.kneel_by || p.watch ? { id: p.kneel_by || p.watch, tend: !!p.kneel_by, m: Number(p.watch_m) || 9 } : null; this.still = this.o && !this.on ? STILL_S : 0; this.was = null; this.t = 0; }          // (at once: it begins in the dark after a scene, or as he comes there)
  thing() { return this.o ? this.g.npcByMission(this.o.id) : null; }
  tick(dt) {
    const g = this.g, o = this.o; if (!o) return; const h = g.heroF0(), n = this.thing(); this.t += dt;
    if (!n || n.gone || !n.loaded && !n.animalObj) return this.end();
    if (this.on) { if (h.distanceTo(this.at) > STEP_M || g.camOverride !== this.cam) { this.end(); return; } if (o.tend) this.keep(n); return; }
    this.still = this.was && this.was.distanceTo(h) < 0.02 ? this.still + dt : this.was ? 0 : this.still; this.was = h.clone();
    const M = g.c.heroControls && g.c.heroControls.mount; if (this.still < STILL_S || g.camOverride || (o.tend && (h.distanceTo(n.pos) > 9 || (M && (M.riding || M.driving))))) return;
    this.start(n, h);
  }
  start(n, h) {
    const g = this.g, o = this.o, cues = g.cues; let eye, look;
    if (o.tend) {
      // the animal stands across before him, its mouth at his hands; the camera looks over its neck at both
      const y0 = Math.atan2(n.pos.x - h.x, n.pos.z - h.z); let best = null;
      for (const turn of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) for (const s of [1, -1]) { if (best) break; const y = y0 + turn, f = dir(y), dy = y + s * Math.PI / 2, mouth = h.clone().addScaledVector(f, REACH), at = mouth.clone().addScaledVector(dir(dy), -0.62);
        const m = g.sceneOf(g.onGround(mouth.clone())).add(V(0, 0.62, 0)); for (const [far, side, up] of [[1.75, 0.95, 0.5], [2.1, 0.5, 0.75], [1.6, 1.4, 0.6]]) { const c = m.clone().addScaledVector(f, far).addScaledVector(dir(dy), side).add(V(0, up, 0)), d = m.clone().add(V(0, 0.22, 0)); if (this.free(c, d, n)) { best = { y, dy, at, c, d }; break; } } }
      if (!best) { this.still = -2; return; } this.at = h.clone(); this.pose = best; g.state.yaw = best.y; n.pos.copy(g.onGround(best.at)); this.keep(n); eye = best.c; look = best.d;
    } else {
      // (from beyond him: his face, and behind him the bank where the hero waits with the horses)
      const T = cues.thing(o.id); if (!T) return; const at = T.at(), e = g.sceneOf(h), y = Math.atan2(at.x - e.x, at.z - e.z) + 0.5, c = cues.view({ ...T, yaw: undefined }, at, o.m, at.clone().add(dir(y))); if (!c) { this.still = -2; return; } this.at = h.clone(); this.pose = null; eye = c; look = at;
    }
    this.on = true; this.eye = eye; this.look = look; this.k = 0; const cam = g.camera, from = cam.position.clone(), ahead = from.clone().add(V(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(4)); this.near = from.distanceTo(eye) < 7 && this.t > 0.6;
    g.camOverride = this.cam = (dt = 0.016) => { if (!this.on) return null; this.k = Math.min(1, this.k + dt * 1.6); const e = this.near ? this.k * this.k * (3 - 2 * this.k) : 1; return { pos: from.clone().lerp(this.eye, e), look: ahead.clone().lerp(this.look, e) }; };
  }
  free(c, at, n) { const q = this.g.cues; return q.stands(c) && this.g.lineOfSight(c, at) && this.g.lineOfSight(at, c) && !q.bodies(n).some((b) => meetsBody(c, at, b.p, b.h, b.r + 0.1)); }
  keep(n) { const p = this.pose, g = this.g; n.pos.x = p.at.x; n.pos.z = p.at.z; n.yaw = p.dy; n.speed = 0; n.faceTarget = null; if (n.obj) n.obj.rotation.y = p.dy; g.state.yaw = p.y; }
  // his arms, for hero.js poseHero: both hands at the animal's mouth, one draws a shaft out with each good breath
  hands(out = 0) { if (!this.on || !this.pose) return null; const k = Math.min(1, Math.max(0, out)); return { ...HANDS, armR: [0.12 + 0.45 * k, -0.5 + 0.25 * k, 0.85 - 0.3 * k, -0.22 + 0.4 * k, -0.12 + 0.3 * k, 0.96 - 0.3 * k, 1] }; }
  end() { if (!this.on) return; const g = this.g; this.on = false; if (g.camOverride === this.cam) g.camOverride = null; this.still = 0; this.was = null; if (!this.pose) { const p = this.look, h = g.state.pos; g.state.camYaw = Math.atan2(p.x - h.x, p.z - h.z); } }
  off() { this.end(); this.o = null; }
}
