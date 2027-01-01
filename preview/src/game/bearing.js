// A person who cannot walk is carried over the hero's shoulder (deliver with params.carry; asked by mission_twists.js).
// The widow in the smoke, Dhruva, the child in the river: each lies there as a person of the mission (a model with "lying"
// in its name: acting_rules.js), the hero bends down to him, lifts him over his right shoulder, holds him by the legs, and
// lays him down at the goal.  With a body on the shoulder:
//   - no blow, no block, no jump, no sneaking, no roll; he runs, but does not sprint;
//   - his weapons are put away, what hangs on his back (shield, bow, spear) is not drawn;
//   - Strike or "Put down" lays the other one down where he stands; he comes back to him and has him on the shoulder again.  A scene lays him down as well.
// A thing to be carried by hand (a sack, a pot, the dead one under his cloth) he bears before him on both arms, a banner
// upright beside him; the same rules hold.
import * as THREE from 'three';
import { applyPose, skipped } from './player/body.js';
import { WATER_Y } from './water_level.js';

export const REACH = 1.7, LIFT_S = 0.9;          // m: so near he takes him up; s: from the ground to the shoulder
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const _a = V(), _b = V(), _c = V();
// over the shoulder: he faces the hero's back, folded at the hips; the arms hang down behind, the legs before him
export const LIMP = { spine: [0, 1.75, 0], armR: [0.16, -1, 0.05, 0.05, -1, 0.1, 1], armL: [-0.16, -1, 0.05, -0.05, -1, 0.1, 1], legs: [0.03, -0.45, -0.9, 0.02, -1, -0.12, 1] };
// the hero: both arms before him; the right arm round the legs, his back a little to the other side; a pole in the right hand
export const ARMS = { armR: [0.22, -0.72, 0.62, -0.2, 0.05, 0.98, 1], armL: [-0.22, -0.72, 0.62, 0.2, 0.05, 0.98, 1], spine: [0, -0.06, 0] };
const POLE = /standard|banner|flag|dhvaja|pennant/i;
export const HOLDS = { armR: [0.25, -0.72, 0.65, -0.35, 0.12, 0.93, 1], spine: [0, 0.1, -0.1] };
const MOVE_POLE = { armR: [0.35, -0.75, 0.5, 0.1, 0.35, 0.9, 1] };
const smooth = (k) => k * k * (3 - 2 * k);

// who lies there and cannot walk (his model's name)
export const LYING = /(^|_)lying(_|$)/;
// in the river he lies on the water, not on its bed: face up, going up and down a little (game.js updateNpcs)
export function afloat(n) { if (WATER_Y - n.pos.y > 0.3) n.obj.position.y = WATER_Y - 0.06 + Math.sin(n.breath * 1.1) * 0.025; }

export class Bearing {
  constructor(h) { this.h = h; this.on = null; this.log = []; }
  // may he take somebody up now; what keeps him from it ('' nothing)
  why() { const h = this.h; return this.on ? 'he bears already' : h.mount.riding || h.mount.driving ? 'mounted' : h.moves.swim ? 'swims' : h.moves.air ? 'in the air' : h.moves.action ? 'climbs' : h.carry.held ? 'holds a thing' : h.melee.attack ? 'strikes' : h.acts && h.acts.busy ? 'busy: ' + h.acts.busy.kind : h.game && h.game.cine ? 'a scene' : ''; }
  can() { return !this.why(); }
  lift(n, thing = false) {
    if (!n || !n.obj || n.gone || !this.can()) return false;
    const h = this.h; h.weapons.holster(); if (h.bow.aiming) h.bow.setAim(false); h.weapons.shieldOn = false; h.weapons.refresh(); h.moves.crouch = false;
    this.on = { n, thing, t: 0, from: (thing ? n.pos : n.obj.position).clone() }; if (!thing) { n.borne = true; n.task = null; n.path = null; } h.sound('pickup'); this.log.push('lifted ' + (n.localId || n.id)); return true;
  }
  // down on open ground beside him; there he lies on (acting.js takes him over again)
  lay() {
    const b = this.on; if (!b) return null; this.on = null; const n = b.n, h = this.h, g = h.game; this.gear(true); n.borne = false; n.laid = true; this.log.push('laid down');
    if (n.gone || !g) return n;
    const hero = g.heroF0(), y = h.state.yaw, at = g.onGround(g.free(hero.clone().add(V(Math.sin(y) * 0.9, 0, Math.cos(y) * 0.9)), 3, 0.5)); g.sys.moveThing(n, at); if (b.thing) return n; n.yaw = y + Math.PI / 2; n.obj.rotation.y = n.yaw;
    if (n.rig) { n.rig.root.rotation.x = 0; n.rig.root.rotation.y = 0; } return n;
  }
  gear(show) { const w = this.h.weapons; if (show) w.refresh(); for (const k of ['back', 'shield']) { const a = w.attached[k]; if (a) a.mesh.visible = show; } if (!show) for (const m of w.bowMeshes || []) m.visible = false; }
  get k() { return this.on ? Math.min(1, this.on.t / LIFT_S) : 0; }
  // the hero's own part of the pose (hero.js poseHero)
  pose() { if (!this.on) return null; const k = this.k, down = Math.sin(Math.PI * Math.min(1, k * 1.25)); if (this.on.thing) return k >= 1 ? (POLE.test(this.on.n.model || '') ? MOVE_POLE : ARMS) : { ...ARMS, spine: [0, 0.9 * down, 0] }; return k >= 1 ? HOLDS : { armR: [0.3, -0.8 + 0.38 * k, 0.55 + 0.3 * k, -0.2, -0.5 + 0.6 * k, 0.8, 1], armL: [-0.25, -0.8, 0.5, 0.1, -0.7, 0.6, down], spine: [0, 0.1 + 0.95 * down, -0.1 * k] }; }
  // every picture, after the hero stands in his pose (hero.js update): the body on his shoulder
  follow(dt) {
    const b = this.on; if (!b) return; const n = b.n, h = this.h, g = h.game;
    if (n.gone || !g) { this.on = null; this.gear(true); return; }
    if (g.cine) { this.lay(); return; }          // (he lies at his feet, and is on his shoulder again after it)
    b.t += dt; this.gear(false); const hero = g.heroF0(); if (b.thing) { this.before(b, hero); return; } n.pos.copy(hero); n.yaw = h.state.yaw + Math.PI; n.speed = 0; n.obj.visible = true;
    const rig = n.rig, B = h.hero.rig.bones, s = B['DEF-upper_arm.R'], neck = B['DEF-spine.004'] || B['DEF-spine.003']; if (!rig || !s) { n.obj.position.copy(hero); return; }
    const k = smooth(Math.max(0, (this.k - 0.35) / 0.65)); if (k <= 0) return;          // (he bends down to him first)
    rig.root.matrixWorldAutoUpdate = true;          // (crowd.js leaves it off while he is out of the picture: after the skipped road he was reckoned from where his hips had been, a kilometre off, and the hero ran on with nobody on his shoulder)
    h.hero.obj.updateMatrixWorld(true); s.getWorldPosition(_a); if (neck) _a.lerp(neck.getWorldPosition(_b), 0.18); const tall = (n.height || 1.75) / 1.75; _a.y += 0.05 + 0.13 * tall; _a.x += Math.sin(h.state.yaw) * 0.06; _a.z += Math.cos(h.state.yaw) * 0.06;          // (his hips on top of the shoulder, not behind it)
    n.obj.rotation.y = n.yaw; rig.root.rotation.x = Math.PI / 2; if (!skipped(rig)) applyPose(rig, n.obj, LIMP);
    n.obj.updateMatrixWorld(true); const hip = rig.bones['DEF-spine'] || rig.root; hip.getWorldPosition(_b); g.root.getWorldPosition(_c);
    const to = n.obj.position.clone().add(_a).sub(_b); n.obj.position.lerpVectors(b.from, to, k); if (k >= 1) b.from.copy(to); n.obj.updateMatrixWorld(true);
  }
  // a thing on both arms before him; a pole upright at his right hand
  before(b, hero) {
    const n = b.n, y = this.h.state.yaw, pole = POLE.test(n.model || ''), k = smooth(Math.max(0, (this.k - 0.35) / 0.65)), f = pole ? 0.3 : 0.5, r = pole ? 0.42 : 0;          // (his right hand is at -x of his own way)
    const to = hero.clone().add(V(Math.sin(y) * f - Math.cos(y) * r, pole ? 0.25 : 0.92, Math.cos(y) * f + Math.sin(y) * r));
    this.h.game.sys.moveThing(n, _a.lerpVectors(b.from, to, k).clone()); if (k >= 1) b.from.copy(to); if (n.look && !pole) n.look.rotation.y = y;
  }
  // his buttons: Strike, "Put down"
  drop() { const n = this.lay(); if (n) { n.laidAt = n.pos.clone(); n.left = false; } return n; }
  // asked by the one who wants him carried: is he in reach (one just put down only after the hero has gone from him)
  // (a thing may stand 3.5 m beside its place, game.js spawnProp, and he is at the place)
  near(n, thing = false) { const d = flat(n.pos, this.h.game.heroF0()); if (n.laidAt && !n.left) { if (d > 2.6) n.left = true; return false; } return d < (thing ? 4.2 : REACH); }
}
