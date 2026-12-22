// Coming and going in plain sight, and the calls (doc 21, package P5): nobody pops in or out where the player looks,
// and the world does not want him all at once.
//   inPicture(camera, p, r, far)   is a scene point (with a body of radius r) in the camera's picture, nearer than far?
//   OfferClock                     one clock for every offer of the world (a chance meeting, a call for help, a tale,
//                                  a job, a letter): no two within 60 s, none in the first 60 s after a mission (E3)
//   Leavers                        the people of a mission that has ended stay while the player can see them and
//                                  walk off; they go when out of the picture or far (G3)
import * as THREE from 'three';

const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere();
let frameT = -1;
export function inPicture(camera, p, r = 1, far = 80) {
  if (!camera || !p) return false;
  if (camera.position.distanceTo(p) > far) return false;
  const now = performance.now();
  if (now !== frameT) { frameT = now; camera.updateMatrixWorld(); _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _f.setFromProjectionMatrix(_m); }
  _s.center.copy(p); _s.center.y += 0.9; _s.radius = r;
  return _f.intersectsSphere(_s);
}

// ---------------------------------------------------------------- one clock for the world's offers (E3)
export const OFFER_GAP_S = 60;
export class OfferClock {
  constructor() { this.t = 0; this.last = -1e9; this.lastKind = null; this.missionEnd = -1e9; this.log = []; this.busy = () => false; }
  tick(dt) { this.t += dt; }
  // may something new want the player now?  (gap: a shorter wait for one that follows the player's own asking)
  may(kind, gap = OFFER_GAP_S) {
    if (this.busy()) return false;
    return this.t - this.last >= gap && this.t - this.missionEnd >= OFFER_GAP_S;
  }
  took(kind) { this.last = this.t; this.lastKind = kind; this.log.push({ kind, t: Math.round(this.t) }); if (this.log.length > 30) this.log.shift(); }
  ended() { this.missionEnd = this.t; }
  state() { return { t: Math.round(this.t), last: Math.round(this.last), sinceLast: Math.round(this.t - this.last), sinceMission: Math.round(this.t - this.missionEnd), log: this.log.slice(-10) }; }
}

// ---------------------------------------------------------------- the people of an ended mission walk off (G3)
const LEAVE_MAX_S = 45;
export class Leavers {
  constructor(g) { this.g = g; this.list = new Map(); this.counts = { kept: 0, gone: 0, atOnce: 0 }; }
  seen(n) { const g = this.g; return n.obj && inPicture(g.c.camera, g.sceneOf(n.pos), 1, 80); }
  // instead of taking him away now: he stays while seen within 40 m and walks off, away from the player
  retire(id) {
    const g = this.g; const n = g.npcs.get(id); if (!n || n.gone) return false;
    const near = n.loaded && n.obj.visible && g.sceneOf(n.pos).distanceTo(g.state.pos) < 40 && this.seen(n);
    if (!near) { this.counts.atOnce++; g.despawnNpc(id); return true; }
    n.retired = true; n.localId = null; n.group = null; n.escort = null; n.lead = null; n.faceTarget = null; n.lookUntil = 0;
    const away = n.pos.clone().sub(g.heroF0()).setY(0); if (away.lengthSq() < 0.01) away.set(1, 0, 0); away.normalize();
    n.task = 'walk_to'; const to = n.pos.clone().addScaledVector(away, 60); const km = g.f0ToKm(to); n.taskArgs = { x_km: km.x, y_km: km.y };
    this.list.set(id, { t: 0 }); this.counts.kept++;
    return true;
  }
  update(dt) {
    const g = this.g;
    for (const [id, L] of this.list) {
      const n = g.npcs.get(id); if (!n || n.gone) { this.list.delete(id); continue; }
      L.t += dt;
      const far = g.sceneOf(n.pos).distanceTo(g.state.pos) > 60;
      if ((L.t > 1 && !this.seen(n)) || far || L.t > LEAVE_MAX_S) { this.list.delete(id); this.counts.gone++; g.despawnNpc(id); }
    }
  }
  clear() { for (const id of this.list.keys()) this.g.despawnNpc(id); this.list.clear(); }
}
