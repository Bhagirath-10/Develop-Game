// Everyone of the Sabha drawn in the world (docs/design/19-multiplayer.md): the other players' Sainiks and the bandits of
// the co-op work, moving as the game's own people do.  sabha_play.js keeps the rules, the messages and the HUD: it makes
// one SabhaPeople, tells it the server's events (event) and calls update once a frame; the carts, the store, the bird,
// the race's course and the wrestlers' ring are in sabha_things.js.
//   - a body goes smoothly after the place the server says (120 ms in the past); the steps of its clip (people.js) follow
//     the way really gone, so the feet do not slide; sideways and backwards the hips turn and the steps run back;
//   - over the clips lie the hero's own moves (body.js MOVES) at the pace of the weapon: strikes, guard, roll, a flinch,
//     a fall and getting up, the kneeling of one who yields, the gestures of the quick words;
//   - a rider sits on a horse, a driver stands on a chariot with two horses (mount.js);
//   - a bandit's blow is drawn back before it falls (the server tells when); beaten he throws down his weapon and
//     kneels, bound he sits with a rope round him.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as R from '../../../server/sabha/rules.js';
import { pose, setClip, turnHead, releaseBody } from '../people.js';
import { MOVES, track, applyPose, blend, scalePose, skipped } from '../game/player/body.js';
import { ACTS, DROP } from '../game/acting_acts.js';
import { makeProp } from '../game/acting_props.js';
import { WEAPONS, makeWeaponMesh } from '../game/player/weapons.js';
import { WATER_Y } from '../game/player/moves.js';
import { loadHorse, makeChariot } from '../game/player/mount.js';
import { saddleOf, sitOn, sitHeight, wearRiding, swayRiding } from '../game/player/riding.js';
import { crowd } from '../render/crowd.js';
import { SabhaThings, beast, stepBeast, freeBeast, groundPatch, ease, wrapA, CHARIOT } from './sabha_things.js';

const BODY = 'chars/p_sainik/p_sainik.glb';
// the bandits: dark coarse cloth, a dull red band (as game/encounters.js dresses its dasyus); a chief in better cloth
const DASYU = { Uttariya: [0.08, 0.08, 0.08], Dhoti: [0.1, 0.08, 0.05], Sash: [0.3, 0.04, 0.02], Choli: [0.12, 0.07, 0.05] };
const CHIEF = { Uttariya: [0.32, 0.05, 0.03], Dhoti: [0.2, 0.12, 0.05], Sash: [0.7, 0.45, 0.08], Choli: [0.2, 0.05, 0.03] };
const UNDYED = [0.72, 0.66, 0.52], DHOTI = [0.75, 0.1, 0.45, 0.25];                        // how deep his waist-cloth is dyed in his kingdom's colour: two men of one kingdom are told apart
const COATS = [0, 0x6a4a34, 0xd8c8a8, 0x8a6a50, 0xb0a498];
const SNAP_M = 6;                        // further than this from where he is said to be: put there at once
const GESTURE = { namaste: ['namaste', 1.8], bow: ['bow_head', 1.8], well_fought: ['cheer', 2.4], follow: ['beckon', 2.4], wait: ['stop', 2.2], ready: ['vow', 1.8], help: ['wave', 3.2] };
const HERO_GESTURE = { namaste: 'namaste', well_fought: 'act_cheer', follow: 'act_beckon', wait: 'act_stop', ready: 'act_vow', help: 'act_wave' };
const A = (u, f, w = 1) => [...u, ...f, w], mir = (a) => [-a[0], a[1], a[2], -a[3], a[4], a[5], a[6]], both = (a) => ({ armR: a, armL: mir(a) });
// on his back (in the frame of one who stood: his feet are ahead of him), arms fallen open
const LIE = { armR: A([0.55, 0.03, 0.85], [0.5, -0.02, 0.8], 0.9), armL: A([-0.8, 0.03, 0.35], [-0.35, -0.02, 0.9], 0.9), legs: [0.13, 0.03, 1, 0.07, -0.03, 1, 0.8], spine: [0, 0.05, 0.05] };
const BUCKLE = { ...both(A([0.35, -0.75, 0.45], [0.1, 0.1, 1], 0.7)), legs: [0.1, -0.62, 0.78, 0, -0.72, -0.7, 1], spine: [0.1, 0.3, 0.08] };
const STUN = { ...both(A([0.35, -0.8, 0.3], [0.1, -0.5, 0.75], 0.7)), spine: [0.25, 0.42, 0.18], blade: [0.25, -0.6, 0.6, 0.8] };
const KNEEL = ACTS.kneel.pose.legs, YIELD = { ...MOVES.namaste, spine: [0, 0.42, 0], legs: KNEEL }, BOUND = ACTS.bound.pose;
const TORCH = { ...ACTS.hold_torch.pose, blade: [0, 1, 0.12, 1] }, TORCH_HIT = [[0, TORCH], [0.45, { armR: A([0.35, 0.85, 0.1], [0.1, 0.8, -0.3]), blade: [0.1, 0.7, -0.6, 1], spine: [-0.3, -0.12, 0] }], [0.68, { armR: A([0.1, -0.05, 1], [0, -0.2, 1]), blade: [0, 0.1, 1, 1], spine: [0.25, 0.3, 0] }], [1, TORCH]];
const BANDIT_ARMS = { sword: ['cut', 'chop'], spear: ['thrust', 'sweep'], mace: ['chop', 'smash'] };
// how far into each strike the weapon is drawn right back (the picture held before a bandit's blow), and where it lands
const BACK = { cut: 0.32, chop: 0.45, thrust: 0.35, sweep: 0.4, smash: 0.5, torch: 0.45, hook: 0.4, jabR: 0.12, jabL: 0.12, kick: 0.2 };
const LAND = { cut: 0.55, chop: 0.68, thrust: 0.6, sweep: 0.6, smash: 0.72, torch: 0.68, hook: 0.65, jabR: 0.35, jabL: 0.35, kick: 0.4 };
const THUMB = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)), ALONG = new THREE.Quaternion();
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
// A pose laid over the clip in part (w under 1): each limb is pointed between where the clip has it and where the pose
// wants it, so moves come in and go out softly.  (body.js applyPose takes a limb whole or, under 1, not at all.)
const _iq = new THREE.Quaternion(), LIMBS = [['armR', 'DEF-upper_arm.R', 'DEF-forearm.R', 'DEF-hand.R', 1], ['armL', 'DEF-upper_arm.L', 'DEF-forearm.L', 'DEF-hand.L', 1], ['legs', 'DEF-thigh.R', 'DEF-shin.R', 'DEF-foot.R', 1], ['legs', 'DEF-thigh.L', 'DEF-shin.L', 'DEF-foot.L', -1]];
const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3(), _d1 = new THREE.Vector3();
// the same man with one leg only: a pose names one leg and mirrors it to the other, but in part each goes its own way
function oneLeg(rig, m) {
  if (!rig.held) rig.held = new Map();
  if (!rig.leg) rig.leg = ['R', 'L'].map((s) => Object.create(rig, { bones: { value: Object.fromEntries(['thigh', 'shin', 'foot'].map((n) => [`DEF-${n}.${s}`, rig.bones[`DEF-${n}.${s}`]])) } }));
  return rig.leg[m > 0 ? 0 : 1];
}
function lay(rig, obj, p, blade) {
  if (p.spine && (p.spine[0] || p.spine[1] || p.spine[2])) applyPose(rig, obj, { spine: p.spine });
  const B = rig.bones; obj.getWorldQuaternion(_iq).invert();
  for (const [key, a, b, c, m] of LIMBS) {
    const v = p[key], w = v ? v[6] : 0; if (w < 0.004 || !B[a] || !B[b] || !B[c]) continue;
    const out = v.slice(); out[6] = 1;
    if (w < 0.999) {
      B[a].getWorldPosition(_p0); B[b].getWorldPosition(_p1); B[c].getWorldPosition(_p2);
      for (const [o, d] of [[0, _d1.subVectors(_p1, _p0)], [3, _p2.sub(_p1)]]) { d.applyQuaternion(_iq).normalize(); const l = Math.hypot(v[o], v[o + 1], v[o + 2]) || 1, x = [-d.x * m, d.y, d.z]; for (let i = 0; i < 3; i++) out[o + i] = x[i] * (1 - w) + (v[o + i] / l) * w; }
    }
    applyPose(key === 'legs' ? oneLeg(rig, m) : rig, obj, { [key]: out });
  }
  if (p.blade && blade) applyPose(rig, obj, { blade: p.blade }, { blade });
}
// what a name may not lie under: the touch buttons and stick, the Sabha's own boxes and buttons
const BOXES = '.hc-btn.on, .hc-stick, .sb-chip, .sb-bar.on, .sb-judge.on, .sb-riddle.on, .sb-ask.on, .sb-acts .sb-btn';
const UPV = new THREE.Vector3(0, 1, 0);
const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const follow = (dt, rate) => 1 - Math.exp(-dt * rate);
const el = (cls, parent) => { const e = document.createElement('div'); e.className = cls; parent.appendChild(e); return e; };

// ---------------------------------------------------------------- shared pieces
let ropeGeo = null, ropeMat = null, sheathGeo = null, sheathMat = null;
function scabbards() { if (!sheathGeo) { const m = ['scabbard', 'scabbard_empty'].map(makeWeaponMesh); sheathMat = m[0].material; sheathGeo = m.map((x) => x.geometry); } return sheathGeo; }
function ropeMesh() {               // three turns of rope round the arms and the chest
  if (!ropeGeo) { ropeGeo = mergeGeometries([0, 0.075, 0.15].map((y, i) => new THREE.TorusGeometry(0.21, 0.013, 5, 22).rotateX(Math.PI / 2 + (i - 1) * 0.05).scale(1.05, 1, 0.78).translate(0, y, 0))); ropeMat = new THREE.MeshStandardMaterial({ color: 0xa88a58, roughness: 1, name: 'sabha_rope' }); }
  return new THREE.Mesh(ropeGeo, ropeMat);
}
// the hero's chariot (mount.js), its banner in the kingdom's colour: one body shape for each kingdom, one pair of wheels
const cars = new Map(); let carSrc = null;
function chariotFor(kingdom, rgb) {
  if (!carSrc) { const c = makeChariot(); carSrc = { body: c.g.children.find((x) => x.name === 'chariot_body'), wheels: c.wheels }; }
  if (!cars.has(kingdom)) {
    const g = carSrc.body.geometry.clone(), c = g.attributes.color, flag = new THREE.Color(0xb5541c);
    for (let i = 0; i < c.count; i++) if (Math.abs(c.getX(i) - flag.r) + Math.abs(c.getY(i) - flag.g) + Math.abs(c.getZ(i) - flag.b) < 0.02) c.setXYZ(i, rgb[0], rgb[1], rgb[2]);
    cars.set(kingdom, g);
  }
  const o = new THREE.Group(), body = carSrc.body.clone(), wheels = carSrc.wheels.clone(); body.geometry = cars.get(kingdom); o.add(body, wheels, groundPatch(2.3, 2.6)); o.name = 'sabha_chariot';
  return { o, wheels };
}
function dye(rig, cloth) {
  const near = [];
  rig.root.traverse((o) => {
    if (!o.isMesh || o.name === 'far_body') return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const name = (m.name || '').replace(/_(glb|game)$/, '').replace(/\.\d+$/, ''), c = cloth[name]; if (!c || !m.color) continue;
      m.color.setRGB(c[0], c[1], c[2]); if (m.map) { m.map = null; m.needsUpdate = true; }
      if (name === 'Uttariya' || name === 'Sash' || name === 'Dhoti') { near.push(o); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }
    }
  });
  // on a phone a man some steps away is one simple mesh in the first man's colours: his kingdom's cloth stays drawn over it
  if (rig.far) rig.far.hide = rig.far.hide.filter((o) => !near.includes(o));
}

// k 0 (on his feet) .. 1 (lying): the knees give, he goes over backwards and lies; getting up is the same way back, slower
function fall(rig, k) {
  const scale = rig.height / 1.75, give = ease(k / 0.42) * (1 - ease((k - 0.42) / 0.5)), over = ease((k - 0.3) / 0.7), want = blend(BUCKLE, LIE, ease((k - 0.35) / 0.4));
  return { rx: -(Math.PI / 2) * over, y: -give * 0.42 * scale + over * (0.13 * scale + rig.footY), z: over * 0.45, want: k < 0.2 ? scalePose(want, k / 0.2) : want };
}
const fallStep = (k, down, dt) => Math.max(0, Math.min(1, k + (down ? dt / 0.85 : -dt / 1.15)));

// the hero of this phone, beaten: he falls and lies (o keeps ownK, how far down he is).  In a room with friends (ownFall)
// and alone (hero.js update)
export function heroFall(o, h, beaten, dt) {
  const hero = h && h.hero, rig = hero && hero.rig; if (!rig) return; const was = o.ownK || 0, down = beaten && !(h.mount && (h.mount.riding || h.mount.driving)) && !h.moves.swim;
  const k = (o.ownK = fallStep(was, down, dt)); if (!k) { if (was) { rig.root.position.y = o.ownY; rig.root.position.z = 0; rig.root.rotation.x = 0; } return; }
  if (!was) o.ownY = rig.root.position.y;
  const f = fall(rig, k); rig.root.rotation.x = f.rx; rig.root.position.y = o.ownY + f.y; rig.root.position.z = f.z; lay(rig, hero.obj, f.want, null);
  // the camera looks down at him (at his standing height he lay half below the edge of a phone's screen); hero.js sets it anew each frame
  if (!h.view.first) { h.state.camLift = (h.state.camLift || 0) - 1.05 * ease(k); h.state.camFar = (h.state.camFar || 1) * (1 + 0.2 * ease(k)); }
  // what hangs on him and is not a part of his body would stand in the air (hero.js shows it again when he is up)
  for (const key of ['back', 'shield', 'waist', 'hand']) { const a = h.weapons.attached[key]; if (a) a.mesh.visible = k < 0.12; }
}

// ---------------------------------------------------------------- one body: a player or a bandit
class Actor {
  constructor(P, id, cls) {
    this.P = P; this.id = id; this.obj = new THREE.Group(); this.obj.name = 'sabha_' + id; this.body = new THREE.Group(); this.obj.add(this.body); P.group.add(this.obj);
    this.tag = el(cls, P.layer); this.tag.style.visibility = 'hidden'; this.tagText = null;
    this.pos = null; this.yaw = 0; this.v = [0, 0]; this.speed = 0; this.y = null; this.rig = null; this.clip = null; this.legs = 0; this.back = false;
    this.pose = {}; this.strike = null; this.flinch = 0; this.flinchDur = 0.45; this.roll = 0; this.gesture = null; this.downK = 0; this.kneelK = 0; this.look = 0; this.t = Math.random() * 9;
    this.held = {}; this.wid = ''; this.slide = { gone: 0, steps: 0 };
  }
  load(url, colours, cloth, scale = 1) {
    const P = this.P;
    P.loadChar(P.base + url, colours).then((rig) => {
      if (this.gone || !rig) { if (rig) P.freeRig(rig); return; }
      dye(rig, cloth); this.rig = rig; this.body.scale.setScalar(scale); this.size = scale; rig.root.position.y = -rig.footY; this.body.add(rig.root); this.obj.updateMatrixWorld(true);
      this.hand = rig.bones.socket_hand_R || rig.bones['DEF-hand.R']; this.bow = []; rig.root.traverse((o) => { if (o.isMesh && /^(bow|arrow)$/.test(o.name)) this.bow.push(o); });
      if (rig.anim) rig.anim.phase = Math.random(); this.ready && this.ready();
      // (the rest of the content may still be on its way to a phone: a body that is there, or once more in a while)
    }).catch(() => { if (this.gone) return; if (url !== BODY) this.load(BODY, colours, cloth, scale); else if ((this.tries = (this.tries || 0) + 1) < 8) setTimeout(() => { if (!this.gone) this.load(url, colours, cloth, scale); }, 4000); });
  }
  // where he is: after the server's word, softly; the ground under his feet asked when he has moved
  move(s, dt, useH) {
    const P = this.P, p = s.p;
    if (!this.pos || Math.hypot(p[0] - this.pos[0], p[1] - this.pos[1]) > SNAP_M) { this.pos = [p[0], p[1], p[2] || 0]; this.v = [0, 0]; this.speed = 0; this.y = null; this.yaw = s.yaw; if (this.rig && this.rig.anim) this.rig.anim.lastPos = null; }
    const k = follow(dt, 14), dE = (p[0] - this.pos[0]) * k, dN = (p[1] - this.pos[1]) * k; this.pos[0] += dE; this.pos[1] += dN; this.pos[2] += ((p[2] || 0) - this.pos[2]) * k;
    if (dt > 0) { const q = follow(dt, 10); this.v[0] += (dE / dt - this.v[0]) * q; this.v[1] += (dN / dt - this.v[1]) * q; }
    this.speed = Math.hypot(this.v[0], this.v[1]); if (this.speed < 0.06) this.speed = 0;
    const turn = wrapA(s.yaw - this.yaw), was = this.yaw; this.yaw = wrapA(this.yaw + turn * follow(dt, 12)); this.turning = dt > 0 ? wrapA(this.yaw - was) / dt : 0;
    P.S.toScene([this.pos[0], this.pos[1], 0], _v);
    if (!this.gAt || Math.hypot(this.gAt[0] - this.pos[0], this.gAt[1] - this.pos[1]) > 0.12 || (this.gT -= dt) < 0) { this.gAt = [this.pos[0], this.pos[1]]; this.gT = 0.7; const g = P.ground(_v); if (g !== null) this.g = g; }
    // his own height where it makes sense (a jump, a roof, a bridge), else the ground here
    const H = this.pos[2]; let y = this.g ?? (useH ? H : P.S.state.pos.y); if (useH && H && H > y + 0.3) y = H;
    this.swim = useH && this.g !== undefined && this.g < WATER_Y - 1.15 && H < WATER_Y + 0.4 && s.mv === 'foot'; if (this.swim) y = WATER_Y - 0.62;
    this.y = this.y === null ? y : this.y + (y - this.y) * follow(dt, 18);
    this.obj.position.set(_v.x, this.y, _v.z); this.obj.rotation.y = this.yaw;
  }
  setClip(name) { if (name === this.clip) return; if (this.rig.anim && name && !this.rig.anim.by[name]) name = null; if (name === this.clip) return; this.clip = name; setClip(this.rig, name); }
  // a thing in the hand (its size kept, whatever the bones' scale)
  hold(id) {
    if (id === this.wid || !this.hand) return; const old = this.held.mesh; if (old) old.removeFromParent();
    this.wid = id; const m = id ? makeProp(id) : null; this.held.mesh = m; if (!m) return;
    this.hand.add(m); m.quaternion.copy(THUMB); this.hand.updateWorldMatrix(true, false); this.hand.getWorldScale(_w); m.scale.setScalar((this.size || 1) / Math.max(1e-3, _w.x));
  }
  // a strike begins (name of body.js MOVES), or goes on
  hit(move, dur) { this.strike = { move, dur, t: 0 }; this.count = (this.count || 0) + 1; }
  // the body this frame: clip, steps, lean, and the moves laid over (want: a pose, fast: a strike follows closely)
  draw(dt, o) {
    const rig = this.rig, root = rig.root, P = this.P; this.t += dt;
    const scale = rig.height / 1.75;
    // the hips go the way he moves, the chest stays where he looks; backwards the steps run back
    let legs = 0, back = false;
    if (this.speed > 0.35 && !o.seat && !this.downK && !this.kneelK) { const rel = wrapA(Math.atan2(this.v[0], -this.v[1]) - this.yaw); back = Math.abs(rel) > (this.back ? 1.6 : 1.95); legs = back ? wrapA(rel - Math.PI) : rel; legs = Math.max(-1.15, Math.min(1.15, legs)); }
    this.back = back; this.legs += (legs - this.legs) * follow(dt, 9); if (Math.abs(this.legs) < 0.004) this.legs = 0;
    this.setClip(o.clip || null);
    const an = rig.anim, before = an ? an.phase : 0;
    if (an) {
      if (o.clip === 'crouch_walk' && an.act.crouch_walk) an.act.crouch_walk.timeScale = this.speed > 0.1 ? Math.min(1.7, this.speed / 0.9) * (back ? -1 : 1) : 0;
      if (an.lastPos) {
        root.getWorldPosition(_w); const now = performance.now() / 1000, gap = an.lastT === null ? 0 : now - an.lastT;
        if (o.seat || this.swim) an.lastPos.copy(_w);
        // a slow page (over 0.25 s between two pictures): the animator counts 0.25 s, so only that much of the way
        else if (gap > 0.25) an.lastPos.set(_w.x - this.v[0] * 0.25, _w.y, _w.z + this.v[1] * 0.25);
        // turning on the spot: small steps, not a spin on planted feet
        else if (this.speed < 0.2 && Math.abs(this.turning) > 1.2 && !this.downK && !this.kneelK) an.lastPos.set(_w.x - 0.5 * gap, _w.y, _w.z);
      }
    }
    const amount = o.seat ? 0 : this.speed / 1.4; this.walkT = (this.walkT || 0) + dt * (this.speed > 0.05 && !o.seat ? 2 + this.speed * 1.2 : 0);
    pose(rig, this.walkT, Math.min(1.6, amount), this.t);
    const step = an ? (an.phase - before + 1) % 1 : 0; if (an && back && step < 0.5) an.phase = (before - step + 1) % 1;
    if (an && this.speed > 0.35 && !o.seat) { this.slide.gone += this.speed * dt; let wl = 0, st = 0; for (const c of an.loco) { wl += an.w[c.n]; st += an.w[c.n] * c.stride; } if (wl > 0.01) this.slide.steps += (step < 0.5 ? step : 0) * (st / wl); }

    // ---- where the body is held: the saddle or the car, the ground when he falls, kneels, rolls
    let y = o.seatY || 0, rx = 0, z = o.seat === 'horse' ? -0.12 : o.seat === 'chariot' ? 0.05 : 0;
    // in the saddle: his own hips on the horse's back in every gait, his long clothes over it once he is up (game/player/riding.js)
    if (o.sd && !skipped(rig)) { const q = this.obj.worldToLocal(sitOn(_w, o.sd, rig, this.speed)); y = q.y; z = q.z; }
    if (o.seat) y *= o.seatK;
    wearRiding(rig, o.sd && o.seatK > 0.6 ? o.sd : null, MOVES.ride.legs);
    if (this.roll > 0) { const k = 1 - this.roll / 0.4, s = Math.sin(k * Math.PI); rx = s * 0.55; y -= s * 0.25; }
    if (this.flinch > 0 && !this.downK) rx -= 0.16 * Math.sin((this.flinch / this.flinchDur) * Math.PI) * this.flinchK;
    if (o.lunge) z += o.lunge;              // he leans back from the blow, then steps into it
    if (this.kneelK) y -= ease(this.kneelK) * DROP.kneel * scale;
    if (this.downK) { const f = fall(rig, this.downK); rx = f.rx; y += f.y; z = f.z; }
    if (this.swim) { rx = this.speed > 0.3 ? 1.15 : 0.25; z = this.speed > 0.3 ? -0.55 : 0; }
    this.body.position.set(0, y, 0); root.position.set(0, -rig.footY, z); root.rotation.set(rx, this.legs, 0);
    if (rig.contact) { if (o.seat || this.swim || this.downK > 0.5) rig.contact.visible = false; else if (!crowd.on) rig.contact.visible = true; }       // (crowd.js shows it by distance on a phone)

    // ---- the pose laid over the clip
    const spine = o.want && o.want.spine ? o.want.spine : [0, 0, 0], want = { ...(o.want || {}), spine: [spine[0] - Math.max(-0.95, Math.min(0.95, this.legs)), spine[1], spine[2]] };
    this.pose = blend(this.pose, want, follow(dt, o.fast ? 34 : 11));
    if (!rig.anim || skipped(rig)) return;
    const m = this.held.mesh; if (m) m.quaternion.slerpQuaternions(THUMB, ALONG, this.wid === 'spear' ? 0.85 : 0.5);
    lay(rig, this.body, this.pose, m && this.wid ? m : null); if (o.sd) swayRiding(rig, this.speed, this.t);
    if (m && m.userData.flame) m.userData.flame.scale.set(1, 0.85 + 0.3 * Math.abs(Math.sin(this.t * 9)), 1);
    if (Math.abs(this.look) > 0.02 && !this.downK) turnHead(rig, this.look, 0);
  }
  // the strike's picture now, or null when it is over
  swing(dt) {
    const s = this.strike; if (!s) return null;
    const keys = s.move === 'torch' ? TORCH_HIT : MOVES[s.move]; if (!Array.isArray(keys)) { this.strike = null; return null; }
    if (this.P.freeze !== null) return track(keys, this.P.freeze);
    s.t += dt; const k = s.t / s.dur;
    if (k >= 1) { this.strike = null; return null; }
    return track(keys, k);
  }
  flinchNow(k = 1) { this.flinch = this.flinchDur; this.flinchK = k; }
  chest(out) { return out.copy(this.obj.position).add(_w.set(Math.sin(this.yaw) * 0.45, 1.25, Math.cos(this.yaw) * 0.45)); }
  text(name, say) { const s = name + '\n' + (say || ''); if (s === this.tagText) return; this.tagText = s; this.tag.textContent = ''; if (say) { const q = el('sb-say', this.tag); q.textContent = say; } if (name) { const n = el('sb-name', this.tag); n.textContent = name; } }
  free() {
    this.gone = true; this.P.group.remove(this.obj); this.tag.remove(); if (this.held.mesh) this.held.mesh.removeFromParent();
    if (this.rig) this.P.freeRig(this.rig); if (this.mount) this.mount.free(); this.rig = null;
  }
}

// ---------------------------------------------------------------- a horse or a chariot of a player
class Ride {
  constructor(P, kind, a) {
    this.P = P; this.kind = kind; this.o = new THREE.Group(); this.o.name = 'sabha_' + kind; this.team = []; this.at = null; this.yaw = a.yaw; this.speed = 0; this.turn = 0; this.leftT = 0; P.group.add(this.o);
    const h = hash(a.id), K = R.KINGDOMS.find((k) => k.id === a.kingdom) || R.KINGDOMS[0];
    if (kind === 'chariot') { const c = chariotFor(K.id, K.a); this.car = c; this.o.add(c.o); }
    loadHorse(P.base, P.world).then((g) => {
      if (this.gone) return;
      for (const x of kind === 'horse' ? [0] : [-1, 1]) {
        const H = beast(g, { tint: COATS[(h >> (x > 0 ? 3 : 0)) % COATS.length], shadow: !P.phone }); if (kind === 'chariot') H.o.position.set(x * CHARIOT.horseX, 0, CHARIOT.horseZ - H.minZ);
        const p = groundPatch(0.9, 2.3); p.position.x = H.o.position.x; p.position.z = H.o.position.z; this.o.add(H.o, p); this.team.push(H);
      }
    }).catch(() => {});
  }
  get saddle() { return this.kind === 'horse' && this.team[0] ? saddleOf(this.team[0].o) : null; }
  seatY(rig) { const sd = this.saddle; return sd ? sd.S.top - sitHeight(rig) : 0; }
  // under its rider, or left standing where he got down
  update(a, dt, ridden) {
    const P = this.P;
    if (ridden || !this.at) { this.at = [a.pos[0], a.pos[1]]; this.yaw = a.yaw; this.speed = a.speed; this.y = a.y; this.leftT = 0; } else {
      // left standing; his rider beaten down beside it: it shies a few steps away from him
      const away = a.last && a.last.st === 'down' && Math.hypot(this.at[0] - a.pos[0], this.at[1] - a.pos[1]) < 4.5, sx = Math.sin(this.yaw), sz = Math.cos(this.yaw), h = P.S.h;
      const open = away && !(h && h.wallAhead && h.wallAhead(this.o.position, _w.set(sx, 0, sz), 2.2));
      this.speed += ((open ? 3.4 : 0) - this.speed) * follow(dt, 5); this.leftT += dt;
      if (open) { this.at[0] += sx * this.speed * dt; this.at[1] -= sz * this.speed * dt; P.S.toScene([this.at[0], this.at[1], 0], _w); const g = P.ground(_w); if (g !== null) this.y = g; }
    }
    P.S.toScene([this.at[0], this.at[1], 0], this.o.position); this.o.position.y = this.y;
    if (!(this.look-- > 0)) { this.look = 5; const f = this.kind === 'chariot' ? 2.2 : 0.7, sx = Math.sin(this.yaw) * f, sz = Math.cos(this.yaw) * f, a1 = P.ground(_v.set(this.o.position.x + sx, 0, this.o.position.z + sz)), b1 = P.ground(_v.set(this.o.position.x - sx * 0.5, 0, this.o.position.z - sz * 0.5)); this.dip = a1 === null || b1 === null ? 0 : Math.max(-0.35, Math.min(0.35, Math.atan2(a1 - b1, f * 1.5))); }
    this.pitch = (this.pitch || 0) + ((this.dip || 0) - (this.pitch || 0)) * follow(dt, 5);
    this.gallop = this.speed > 6 && this.team[0] && this.team[0].acts.trot ? Math.sin((this.team[0].acts.trot.time / Math.max(0.1, this.team[0].acts.trot.getClip().duration)) * Math.PI * 2) : 0;
    this.o.rotation.set(-this.pitch + this.gallop * 0.03, this.yaw, this.lean || 0, 'YXZ'); this.lean = (this.lean || 0) + ((ridden && this.speed > 3 ? Math.max(-0.12, Math.min(0.12, -a.turning * 0.07)) : 0) - (this.lean || 0)) * follow(dt, 5);
    for (const H of this.team) stepBeast(H, this.o.position, this.speed, dt, P.phone, !ridden && this.leftT > 6);
    if (this.car) { this.turn += (this.speed * dt) / CHARIOT.wheelR; this.car.wheels.rotation.x = this.turn; }
  }
  free() { this.gone = true; this.P.group.remove(this.o); for (const H of this.team) freeBeast(H); }
}

export class SabhaPeople {
  constructor(play) {
    this.S = play; this.g = play.g; this.net = play.net; this.world = play.world; this.phone = play.phone;
    this.loadChar = play.loadChar; this.base = play.base; this.manifest = play.manifest; this.layer = play.hudLayer;
    this.avatars = new Map(); this.dasyus = new Map(); this.leaving = []; this.group = new THREE.Group(); this.group.name = 'sabha'; play.scene.add(this.group);
    this.freeze = null;            // (the test) every strike held at this part of its way
    this.things = new SabhaThings(this); this.css();
  }
  css() {
    if (document.getElementById('sabha-people-css')) return; const s = document.createElement('style'); s.id = 'sabha-people-css';
    s.textContent = `.sb-tags .sb-tag { padding: 0; border: 0; background: none; border-radius: 0; text-align: center; line-height: 1.25; font-size: 12px; font-weight: 600; color: #fdf6e6; text-shadow: 0 1px 2px rgba(0,0,0,.95), 0 0 5px rgba(0,0,0,.65); transform-origin: 50% 100%; pointer-events: none; }
.sb-tag .sb-name { display: inline-block; padding: 0 2px 1px; border-bottom: 2px solid var(--k, transparent); } .sb-tag .sb-say { font-weight: 500; font-style: italic; color: #ffe9b0; }
.sb-tag.foe .sb-name { color: #ffd9c9; border-bottom-color: #e2503c; } .sb-tag.foe .sb-name::before { content: ''; display: inline-block; width: 6px; height: 6px; margin: 0 5px 2px 0; background: #e2503c; transform: rotate(45deg); box-shadow: 0 0 3px #000; }
.sb-tag.down .sb-name { color: #ffb39d; } .sb-tag.dasyu .sb-name { font-size: 11.5px; border-bottom-color: #e2a72a; color: #ffeec2; }`;
    document.head.appendChild(s);
  }
  ground(v) { return this.world.heightAt(v, false); }
  update(dtIn) {
    // the page's own time between two pictures (the game's step is cut short when pictures are slow)
    const now = performance.now() / 1000, dt = Math.min(1, Math.max(0, this.lastT ? now - this.lastT : dtIn || 0)); this.lastT = now;
    const seen = new Set();
    for (const [id, buf] of this.net.buf) if (id !== this.net.id) { seen.add(id); this.drawOther(id, buf, dt); }
    for (const id of [...this.avatars.keys()]) if (!seen.has(id)) this.drop(id);
    this.drawDasyus(dt); this.things.update(dt); this.drawTags(dt); this.ownFall(dt);
  }
  // this player's own hero, beaten: he falls and lies as the others see him (hero.js has posed him already in this frame)
  ownFall(dt) {
    const S = this.S; heroFall(this, S.h, S.on && S.me && S.me.st === 'down', dt);
  }
  dropAll() { for (const id of [...this.avatars.keys()]) this.drop(id); }
  clear() {
    this.dropAll(); for (const [id, d] of this.dasyus) { this.g.hud.clearBlip('sabha:b:' + id); d.free(); } this.dasyus.clear(); for (const d of this.leaving) d.free(); this.leaving.length = 0; this.things.clear();
  }
  // a body that leaves: its bones, its own dyed materials and its foot shadow go; meshes and pictures are shared, they stay (people.js)
  freeRig(rig) {
    releaseBody(rig); if (rig.anim) { rig.anim.mixer.stopAllAction(); rig.anim.mixer.uncacheRoot(rig.root); }
    const mats = new Set(); rig.root.traverse((o) => { if (o.isMesh && o.name !== 'far_body' && !/^prop_|^weapon_|flame/.test(o.name)) for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m); }); for (const m of mats) m.dispose();
    if (rig.far && rig.far.mesh.material.dispose) rig.far.mesh.material.dispose(); if (rig.contact) rig.contact.geometry.dispose();
  }
  // ---- for the automatic tests (sabha_play.js testApi, preview/test_multi_look.mjs)
  others() { return [...this.avatars.values()].map((a) => ({ id: a.id, rig: !!a.rig, at: a.last ? a.last.p : null, st: a.last ? a.last.st : null })); }
  drawn(id) { const a = this.avatars.get(id); if (!a || !a.pos) return null; return { x: a.pos[0], y: a.pos[1], rig: !!a.rig, visible: !!a.rig && a.obj.visible }; }
  look(id) {
    const a = this.avatars.get(id) || this.dasyus.get(id); if (!a) return null; const an = a.rig && a.rig.anim, w = an ? Object.entries(an.w).sort((x, y) => y[1] - x[1])[0] : null, m = a.mount;
    // where his joints are, from the ground he stands on and from his place
    const joint = (n) => { const b = a.rig && a.rig.bones[n]; if (!b) return null; b.getWorldPosition(_v).sub(a.obj.position); return [_v.x, _v.y, _v.z].map((x) => Math.round(x * 1000) / 1000); };
    return { id, rig: !!a.rig, speed: a.speed, clip: a.clip || (w && w[0]), animSpeed: an ? an.speed : null, back: a.back, legs: a.legs, slide: { ...a.slide }, strike: a.strike ? { ...a.strike } : null, strikes: a.count || 0, down: a.downK, kneel: a.kneelK, weapon: a.wid, act: a.act || '', kind: a.kind || '',
      head: joint('DEF-spine.006'), hips: joint('DEF-spine'), feet: [joint('DEF-foot.L'), joint('DEF-foot.R')], hand: joint('DEF-hand.R'), yaw: a.yaw, at: a.pos && a.pos.slice(), y: a.y, ground: a.g,
      mount: m ? { kind: m.kind, beasts: m.team.length, turn: m.turn, seat: a.body.position.y, gap: a.pos ? Math.hypot(m.at[0] - a.pos[0], m.at[1] - a.pos[1]) : null, ridden: m === a.on } : null, tag: { text: a.tag.textContent, shown: a.tag.style.visibility !== 'hidden' } };
  }
  info() { return { people: this.avatars.size, dasyus: this.dasyus.size, leaving: this.leaving.length, nodes: (() => { let n = 0; this.group.traverse(() => n++); return n; })(), ...this.things.info() }; }

  // ---------------------------------------------------------------- the other players' Sainiks
  avatarFor(id) {
    let a = this.avatars.get(id); if (a) return a;
    const info = this.net.players.get(id) || { name: '?', kingdom: 'kuru' }, K = R.KINGDOMS.find((k) => k.id === info.kingdom) || R.KINGDOMS[0];
    a = new Actor(this, id, 'sb-tag'); a.kingdom = K.id; a.name = info.name; a.seatK = 0;
    a.tag.style.setProperty('--k', `rgb(${K.a.map((x) => Math.round(Math.min(1, x * 1.15 + 0.08) * 255)).join(',')})`); this.avatars.set(id, a);
    const c = this.manifest.characters.find((x) => x.glb === BODY) || { colours: {} }, dk = DHOTI[hash(id) % DHOTI.length], dh = UNDYED.map((x, i) => x + (K.a[i] - x) * dk);
    a.ready = () => {
      // the sword at his hip as the hero wears it: hilt in the scabbard, or the empty scabbard
      const root = a.rig.root, k = 1 / Math.max(1e-3, root.scale.x); a.sheath = scabbards().map((g) => { const m = new THREE.Mesh(g, sheathMat); m.name = 'weapon_scabbard'; m.castShadow = !this.phone; m.position.set(0.17 * k, (0.98 + a.rig.footY) * k, 0.02 * k); m.rotation.set(0.25, 0, -0.35); m.scale.setScalar(k); root.add(m); return m; });
    };
    a.load(BODY, c.colours, { Uttariya: K.a, Sash: K.b, Dhoti: dh });
    this.g.hud.setBlip('sabha:p:' + id, { pos: { x: 0, y: 0 }, kind: 'ally' });
    return a;
  }
  drop(id) { const a = this.avatars.get(id); if (!a) return; this.avatars.delete(id); this.g.hud.clearBlip('sabha:p:' + id); a.free(); }
  drawOther(id, buf, dt) {
    const s = this.net.sample(buf); if (!s) return;
    const a = this.avatarFor(id), last = buf[buf.length - 1], S = this.S; a.last = s; a.move(s, dt, s.mv === 'foot');
    const bl = this.g.hud.blips.get('sabha:p:' + id); if (bl) bl.pos = S.km(a.pos);
    // ---- on a horse or a chariot: it comes with him, and is left standing when he gets down
    const mv = s.st !== 'down' && (s.mv === 'horse' || s.mv === 'chariot') ? s.mv : null;           // (beaten in the saddle he falls off it)
    if (mv && (!a.mount || a.mount.kind !== mv)) { if (a.mount) a.mount.free(); a.mount = new Ride(this, mv, a); a.seatK = 0; }
    a.on = mv ? a.mount : null; if (a.mount) { a.mount.update(a, dt, !!mv); if (!mv && (Math.hypot(a.mount.at[0] - a.pos[0], a.mount.at[1] - a.pos[1]) > 45 || a.mount.leftT > 90)) { a.mount.free(); a.mount = null; } }
    a.seatK = mv ? Math.min(1, a.seatK + dt / 0.45) : 0;
    if (!a.rig) return;
    const down = s.st === 'down'; a.downK = fallStep(a.downK, down, dt); if (this.freeze !== null && down) a.downK = 1;
    const kneel = a.yieldT > 0 && !down && !mv; a.yieldT = Math.max(0, (a.yieldT || 0) - dt); a.kneelK = Math.max(0, Math.min(1, a.kneelK + (kneel ? dt / 0.45 : -dt / 0.6)));

    // ---- what is in his hand
    const w = last.dr && !down && !mv && WEAPONS[last.w] && last.w !== 'fists' ? last.w : mv === 'horse' && last.dr && last.w !== 'fists' ? last.w : '', arms = w && w !== 'bow' ? w : '';
    a.hold(a.kneelK > 0.3 ? '' : arms); if (a.sheath) { a.sheath[0].visible = arms !== 'sword' && !a.swim; a.sheath[1].visible = arms === 'sword' && !a.swim; if (mv === 'horse') for (const m of a.sheath) m.visible = false; } for (const m of a.bow) m.visible = !(arms === 'spear' || arms === 'mace') && !a.swim;

    // ---- his strike as he says it (the hero's own names and times)
    const at = last.at || '', W = WEAPONS[last.w] && last.dr ? WEAPONS[last.w] : WEAPONS.fists;
    if (at !== a.at) {
      a.at = at;
      if (at === 'roll') a.roll = 0.4; else if (at === 'bow' || at === 'namaste') { if (at === 'namaste') this.gesture(a, 'namaste'); } else if (at && Array.isArray(MOVES[at])) this.begin(a, at, W);
    } else if (at && a.strike && a.strike.t > a.strike.dur * 1.2 && Array.isArray(MOVES[at])) this.begin(a, at, W);           // the same blow again
    else if (at && !a.strike && Array.isArray(MOVES[at]) && (a.again = (a.again || 0) + dt) > 0.2) { a.again = 0; this.begin(a, at, W); }
    a.roll = Math.max(0, a.roll - dt); a.flinch = Math.max(0, a.flinch - dt);
    // the bow: drawn, held, loosed
    let clip = mv ? 'idle' : a.swim ? 'idle' : s.lo ? 'crouch_walk' : null;
    if (a.looseT > 0) { a.looseT -= dt; clip = 'bow_release'; } else if (at === 'bow') { a.drawT = (a.drawT || 0) + dt; clip = a.drawT > 1.05 ? 'bow_hold' : 'bow_draw'; } else a.drawT = 0;

    // ---- the pose over the clip, the strongest thing first
    let want = null, fast = false; const swing = a.strike && !down ? a.swing(dt) : null;
    if (a.downK > 0) want = fall(a.rig, a.downK).want;
    else if (a.kneelK > 0.05) want = YIELD;
    else if (swing) { want = swing; fast = true; }
    else if (a.flinch > 0) { want = last.bk ? { ...MOVES[W.guard], spine: [0, -0.15, 0] } : scalePose(MOVES.flinch, Math.min(1, a.flinchK + 0.2)); fast = true; }
    else if (a.roll > 0) { want = MOVES.roll; fast = true; }
    else if (last.bk) want = MOVES[W.guard] || MOVES.guardFists;
    else if (a.gesture) want = this.gestureNow(a, dt);
    else if (a.swim) want = blend(MOVES.swimA, MOVES.swimB, a.speed > 0.3 ? 0.5 - 0.5 * Math.cos(a.t * 3.6) : 0.4);
    else if (clip === 'bow_draw' || clip === 'bow_hold' || clip === 'bow_release') want = null;
    else if (last.dr && arms && a.speed < 4.5) want = MOVES[W.ready];
    else if (S.bout && S.bout.foe === id && last.w === 'fists' && a.speed < 3) want = MOVES.readyFists;
    let seatY = 0; const sd = mv === 'horse' ? a.mount.saddle : null;
    if (mv === 'horse') { seatY = a.mount.seatY(a.rig); want = { ...(want || MOVES.ride), legs: MOVES.ride.legs }; }
    else if (mv === 'chariot') { seatY = CHARIOT.deck + 0.04; want = want || { ...MOVES.drive, legs: [0.16, -0.94, 0.3, 0.1, -0.98, -0.18, 0.7] }; }
    if (mv) { a.obj.rotation.set(-a.mount.pitch * 0.6, a.yaw, 0, 'YXZ'); } else a.obj.rotation.set(0, a.yaw, 0, 'YXZ');
    // standing near me he looks at me; in a bout at his foe
    const me = S.myMetres(), d = R.dist2(me, a.pos), near = d < 7 && d > 0.5 && a.speed < 1; let look = 0; if (near) { look = wrapA(Math.atan2(me[0] - a.pos[0], -(me[1] - a.pos[1])) - a.yaw); look = Math.abs(look) > 1.7 ? 0 : Math.max(-1, Math.min(1, look)); } a.look += (look - a.look) * follow(dt, 4);
    a.draw(dt, { clip, want, fast, seat: mv, seatY, sd, seatK: ease(a.seatK) });
  }
  begin(a, move, W) { const heavy = move === W.heavy && move !== 'hook'; a.gesture = null; a.again = 0; a.hit(move, move === 'kick' ? 0.55 : heavy ? Math.max(0.7, W.speed * 1.6) : W.speed * 1.35); }
  gesture(a, word) { const G = GESTURE[word]; if (G) a.gesture = { act: ACTS[G[0]], t: 0, dur: G[1] }; }
  gestureNow(a, dt) {
    const q = a.gesture; q.t += dt; if (q.t > q.dur || a.speed > 2.2) { a.gesture = null; return null; }
    const p = q.act.pose, x = p.keys ? track(p.keys, (q.t / p.period) % 1) : p, k = Math.min(1, q.t / 0.25, (q.dur - q.t) / 0.3); return scalePose(x, Math.max(0, k));
  }

  // what the server said happened, for the bodies to show (sabha_play.js event())
  event(m) {
    const me = this.net.id, who = (id) => this.avatars.get(id) || this.dasyus.get(id);
    switch (m.e) {
      case 'left': case 'away': this.drop(m.id); break;
      case 'hit': case 'hurt': case 'hurt_thing': {
        const by = who(m.by), to = who(m.to); if (by) this.land(by, m);
        if (to && m.st !== 'down' && m.st !== 'yielded') to.flinchNow(m.blk ? 0.35 : m.kind === 'heavy' ? 1.3 : 0.9);
        if (m.blk) this.sparks(to || by); if (m.e === 'hurt_thing' && this.things.thing) this.things.thing.hurtT = 0.4;
        break;
      }
      case 'miss': case 'dodged': { const by = who(m.by); if (by) this.land(by, m); break; }
      case 'parry': { const by = who(m.by), to = who(m.to); this.sparks(to || by, 26); if (by) { by.strike = null; by.flinchNow(1.2); by.stunT = 0.7; } if (to && to.kingdom) to.hit('cut', 0.45); break; }
      case 'said': { const a = who(m.id), W = R.WORDS[m.w]; if (a && W) { a.say = W[this.S.lang()] || W.en; a.sayT = 3.2; this.gesture(a, m.w); } else if (m.id === me) this.ownGesture(m.w); break; }
      case 'round': { const a = m.lose && who(m.lose); if (a && /yield/.test(m.why || '')) a.yieldT = 2; break; }
      case 'duel_end': {
        // the one who yields kneels; the winner joins his hands to him
        const a = m.lose && who(m.lose), w = m.win && who(m.win); if (a && /yield/.test(m.why || '')) a.yieldT = 2.4; if (w) this.gesture(w, 'namaste'); break;
      }
      case 'arrow': if (m.by !== me) { const a = this.avatars.get(m.by); if (a && this.net.venues) { a.looseT = 0.7; this.things.arrowAt(a.chest(_v), m.miss ?? 1); } } break;
      default: break;
    }
  }
  // the blow is felt now: the arm that gives it is at its end
  land(a, m) {
    if (!a.kingdom) return;              // a bandit's blow runs by the server's clock (drawDasyu)
    let s = a.strike; if (!s) { const W = WEAPONS[m.w] || WEAPONS[a.last && a.last.w] || WEAPONS.sword; this.begin(a, m.kind === 'kick' ? 'kick' : m.kind === 'heavy' ? W.heavy || 'chop' : (W.moves || ['cut'])[0], W); s = a.strike; }
    if (!s) return; s.t = Math.max(s.t, s.dur * (LAND[s.move] || 0.6) - 0.05);
  }
  sparks(a, n) { if (a) this.things.bits.burst(a.chest(_v), n || 16); }
  ownGesture(w) { const h = this.S.h; if (!h || !HERO_GESTURE[w] || !MOVES[HERO_GESTURE[w]] || this.S.bout || (h.mount && (h.mount.riding || h.mount.driving)) || h.melee.attack || h.melee.blocking) return; h.gesture = { kind: HERO_GESTURE[w], t: 0, dur: GESTURE[w][1] }; }

  // ---------------------------------------------------------------- the bandits of the co-op work
  dasyuFor(b) {
    let d = this.dasyus.get(b.id); if (d) return d;
    d = new Actor(this, b.id, 'sb-tag dasyu'); const h = hash(b.id), C = this.manifest.characters, find = (id) => C.find((x) => x.id === id); d.kind = b.kind || 'man'; d.arms = d.kind === 'torch' ? 'torch' : d.kind === 'chief' ? 'mace' : ['sword', 'spear', 'sword'][h % 3];
    // the game's own bandit; elsewhere than on a phone every third man has another body, so they are not all brothers
    const own = find('b_bandit'), alt = (d.kind === 'chief' || (!this.phone && h % 3 === 1)) && find('b_fighter_forest'), ch = alt || own || C.find((x) => x.glb === BODY) || { glb: BODY, colours: {} };
    d.load(ch.glb, ch.colours, d.kind === 'chief' ? CHIEF : ch === own ? {} : DASYU, d.kind === 'chief' ? 1.1 : 0.97 + (h % 5) * 0.012); this.dasyus.set(b.id, d); return d;
  }
  blow(d) { if (d.arms === 'torch') return 'torch'; const L = BANDIT_ARMS[d.arms] || BANDIT_ARMS.sword; return d.kind === 'chief' ? L[1] : L[(d.count || 0) % 3 === 2 ? 1 : 0]; }
  drawDasyus(dt) {
    const now = this.net.serverNow();
    for (const [id, d] of this.dasyus) if (!this.net.bandits.has(id)) { this.dasyus.delete(id); this.g.hud.clearBlip('sabha:b:' + id); d.tag.style.visibility = 'hidden'; this.leaving.push(d); d.leaveT = 0; }
    for (const b of this.net.bandits.values()) {
      const s = this.net.sample(b.buf); if (!s) continue; const d = this.dasyuFor(b); d.move(s, dt, false); d.st = b.st; d.act = b.act || ''; d.gone0 = 0;
      this.g.hud.setBlip('sabha:b:' + b.id, { pos: this.S.km(d.pos), kind: b.st === 'fight' && d.act !== 'flee' ? 'enemy' : 'npc' });
      if (d.rig) this.drawDasyu(d, b, dt, now);
    }
    // the work is over: those who lie, kneel or are bound stay till nobody looks; the others run off
    for (let i = this.leaving.length - 1; i >= 0; i--) {
      const d = this.leaving[i]; d.leaveT += dt; const me = this.S.myMetres(), far = d.pos ? R.dist2(me, d.pos) : 1e9, still = d.st !== 'fight';
      if (!d.rig || !d.pos || d.leaveT > (still ? 40 : 7) || far > 70 || (still && d.leaveT > 6 && far > 14 && !this.inView(d))) { d.free(); this.leaving.splice(i, 1); continue; }
      if (!still) { const u = [(d.pos[0] - me[0]) / Math.max(0.1, far), (d.pos[1] - me[1]) / Math.max(0.1, far)]; d.run = d.run || [...d.pos]; const v = Math.min(5.2, 2 + d.leaveT * 2); d.run[0] += u[0] * v * dt; d.run[1] += u[1] * v * dt; d.move({ p: d.run, yaw: Math.atan2(u[0], -u[1]) }, dt, false); d.act = 'flee'; }
      else d.move({ p: d.pos, yaw: d.yaw }, dt, false);
      this.drawDasyu(d, { st: d.st, hitT: 0, act: d.act }, dt, now);
    }
  }
  inView(a) { _v.copy(a.obj.position); _v.y += 0.5; _v.project(this.S.camera); return _v.z < 1 && Math.abs(_v.x) < 1.15 && Math.abs(_v.y) < 1.2; }
  drawDasyu(d, b, dt, now) {
    const st = b.st, act = b.act || '', down = st === 'down', kneel = st === 'yielded' || st === 'bound';
    d.downK = fallStep(d.downK, down, dt); d.kneelK = Math.max(0, Math.min(1, d.kneelK + (kneel ? dt / 0.6 : -dt / 0.6))); if (this.freeze !== null) { if (down) d.downK = 1; if (kneel) d.kneelK = 1; }
    // ---- his weapon: in his hand while he fights; thrown down before him when he yields or falls
    const armed = st === 'fight'; d.hold(armed ? d.arms : '');
    if (!armed && !d.lay) { const m = (d.lay = makeProp(d.arms)); if (m) { m.userData.flame && (m.userData.flame.visible = false); m.position.set(0.55, 0.045, 0.55); m.rotation.set(Math.PI / 2, 0, 0.9); d.obj.add(m); } }
    if (armed && d.lay) { d.lay.removeFromParent(); d.lay = null; }
    if ((st === 'bound') !== !!d.rope) { if (d.rope) { d.rope.removeFromParent(); d.rope = null; } else { d.rope = ropeMesh(); d.body.add(d.rope); } }
    // (round the breast, wherever he leans)
    if (d.rope) { const B = d.rig.bones, lo = B['DEF-spine.002'] || B['DEF-spine.003'], hi = B['DEF-spine.004'] || B['DEF-spine.005']; if (lo && hi) { lo.getWorldPosition(_p0); hi.getWorldPosition(_p1); d.body.worldToLocal(_p0); d.body.worldToLocal(_p1); _p2.subVectors(_p1, _p0).normalize(); d.rope.position.copy(_p0).lerp(_p1, 0.45).addScaledVector(_p2, -0.075); d.rope.position.z += 0.02; d.rope.quaternion.setFromUnitVectors(UPV, _p2); } }
    // ---- his blow by the server's clock, not 120 ms behind: drawn back from actT, held, and down at the moment it lands,
    // so that what the player sees is what his dodge or guard is judged by
    d.flinch = Math.max(0, d.flinch - dt); d.stunT = Math.max(0, (d.stunT || 0) - dt);
    const windS = ((R.BANDITS && R.BANDITS[d.kind]) || {}).windS || 0.6;
    if (armed && act === 'wind' && b.actT && d.windT !== b.actT) { d.windT = b.actT; d.blowOf = { move: this.blow(d), from: b.actT, windS }; d.count = (d.count || 0) + 1; }
    if (!armed || act === 'stun' || act === 'flee') d.blowOf = null;
    let swing = null; if (d.blowOf) { const q = d.blowOf, e = (now - q.from) / 1000, at = BACK[q.move] || 0.4, hit = LAND[q.move] || 0.65, go = q.windS - 0.17, u = e < go ? at * ease(e / (go * 0.72)) : e < q.windS ? at + (hit - at) * ((e - go) / 0.17) : hit + (1 - hit) * ((e - q.windS) / 0.42); if (u >= 1) d.blowOf = null; else swing = track(q.move === 'torch' ? TORCH_HIT : MOVES[q.move], this.freeze ?? Math.max(0, u)); d.lunge = e < go ? -0.1 * ease(e / go) : e < q.windS ? 0.3 * ((e - go) / 0.17) : 0.3 * Math.max(0, 1 - (e - q.windS) / 0.42); } else d.lunge = 0;
    let want = null, fast = false;
    if (d.downK > 0) want = fall(d.rig, d.downK).want;
    else if (st === 'bound') want = BOUND; else if (d.kneelK > 0.05) want = YIELD;
    else if (act === 'stun' || d.stunT > 0) { const q = Math.sin(d.t * 5) * 0.1; want = { ...STUN, spine: [STUN.spine[0] + q, STUN.spine[1], STUN.spine[2] - q] }; }
    else if (swing) { want = swing; fast = true; } else if (d.flinch > 0) { want = scalePose(MOVES.flinch, Math.min(1, d.flinchK)); fast = true; }
    else if (act === 'flee') want = null; else if (d.arms === 'torch') want = TORCH;
    else if (d.kind === 'chief' && d.speed < 1.2) want = MOVES.guardStaff;      // a chief guards himself between his blows
    else want = d.speed < 4 ? MOVES[(WEAPONS[d.arms] || WEAPONS.sword).ready] : null;
    d.draw(dt, { clip: null, want, fast, lunge: d.lunge });
  }

  // ---------------------------------------------------------------- names over heads: quiet, never one on another
  drawTags(dt) {
    const S = this.S, cam = S.camera, W = innerWidth, H = innerHeight, list = [], hi = S.lang() === 'hi', foe = S.bout && S.bout.foe; cam.getWorldPosition(_w); const cx = _w.x, cy = _w.y, cz = _w.z;
    const add = (a, y, far, first) => {
      _v.copy(a.obj.position); _v.y += y; const d = Math.hypot(_v.x - cx, _v.y - cy, _v.z - cz); _v.project(cam);
      if (!(_v.z < 1 && _v.z > -1 && Math.abs(_v.x) < 1 && _v.y < 1.02 && _v.y > -1 && d < far)) { this.hide(a); return; }
      list.push({ a, d, k: first ? 0 : 1, x: (_v.x * 0.5 + 0.5) * W, y: (-_v.y * 0.5 + 0.5) * H, op: (first ? 1 : 0.92) * (1 - ease((d - far * 0.65) / (far * 0.35))), sc: Math.max(0.78, Math.min(1, 1.08 - d / 90)) });
    };
    // a hand over his head, wherever it is (in the saddle, on his knees, on the ground), without the bob of his steps
    const over = (a) => { const b = a.rig && a.rig.bones['DEF-spine.006'], y = b ? Math.max(0.3, b.getWorldPosition(_p0).y - a.obj.position.y) + 0.36 : a.body.position.y + 1.9; a.tagY = a.tagY === undefined || Math.abs(a.tagY - y) > 1.2 ? y : a.tagY + (y - a.tagY) * follow(dt, 7); return a.tagY; };
    for (const a of this.avatars.values()) {
      if (a.sayT > 0) a.sayT -= dt; const down = a.last && a.last.st === 'down' && S.work, isFoe = foe === a.id; a.text(a.name, a.sayT > 0 ? a.say : down ? (hi ? 'उठाओ' : 'Raise him') : ''); a.tag.classList.toggle('foe', isFoe); a.tag.classList.toggle('down', !!down);
      add(a, over(a), isFoe ? 90 : 60, isFoe);
    }
    for (const d of this.dasyus.values()) if (d.st === 'yielded') { d.text(hi ? 'बाँधो' : 'Bind', ''); add(d, over(d), 16, false); } else this.hide(d);
    // the nearest keeps its place, the others move up out of its way
    list.sort((p, q) => p.k - q.k || p.d - q.d); const put = [];
    // the buttons and boxes of the screen, looked at three times a second: a name that would lie under one is left out
    if ((this.boxT = (this.boxT || 0) - dt) <= 0) { this.boxT = 0.33; this.boxes = list.length ? [...document.querySelectorAll(BOXES)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 4 && r.height > 4) : []; }
    for (const t of list) {
      const e = t.a.tag; if (t.a.boxFor !== t.a.tagText) { t.a.boxFor = t.a.tagText; t.a.tagW = e.offsetWidth || 60; t.a.tagH = e.offsetHeight || 16; } const w = t.a.tagW * t.sc, h = t.a.tagH * t.sc; let y = t.y, hit = true;
      for (let n = 0; n < 8 && hit; n++) { hit = false; for (const q of put) if (Math.abs(q.x - t.x) < (q.w + w) / 2 + 4 && y > q.y - q.h - 2 && y - h < q.y + 2) { y = q.y - q.h - 3; hit = true; } }
      if (t.y - y > 70 || y - h < 0 || this.boxes.some((r) => t.x + w / 2 > r.left && t.x - w / 2 < r.right && y > r.top && y - h < r.bottom)) { this.hide(t.a); continue; }          // a whole crowd in one place: the furthest names wait
      t.a.lift = t.a.lift === undefined ? 0 : t.a.lift; t.a.lift += (y - t.y - t.a.lift) * follow(dt, 14); put.push({ x: t.x, y, w, h });
      e.style.visibility = ''; e.style.opacity = t.op.toFixed(2); e.style.transform = `translate(${t.x.toFixed(1)}px, ${(t.y + t.a.lift).toFixed(1)}px) translate(-50%, -100%) scale(${t.sc.toFixed(2)})`;
    }
  }
  hide(a) { if (a.tag.style.visibility !== 'hidden') a.tag.style.visibility = 'hidden'; a.lift = 0; }
}
