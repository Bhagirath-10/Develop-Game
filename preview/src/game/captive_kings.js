// "The Captive Kings" (docs/design/26-big-missions.md, 5.8), asked for with plain params of a goal; the C# runtime needs none of them, a
// mission without them pays nothing:
//   drums   (wait)       the three great drums of Chaityaka: { "at": loc, "by": "bhima", "with": [0.95, -2.9] }.  They lean as the time goes and fall
//                        ("stand": true: they only stand there) one after another, the middle one last: Bhima throws them down, the player pushes beside him.
//   rope    (wait)       down a steep slope on a rope: { "from": loc, "to": loc }.  How far he is down is how much of the wait is done.
//   vigil   (wait)       the days of a long wait go over the sky, one each two seconds, and the crowd roars: true.
//   cells   (any goal)   the doors of the prison (scene_places_mid.js prison, state "night"): { "at": loc, "locks": { prop: [cell, king] }, "open": [cells], "sit": [who] }.
//                        A lock that is taken off opens its door, and the king behind it comes out and stands up.
//   lift    (wait)       a door that does not open: { "at": loc, "cell": 2, "who": id, "lost_flag": f, "low_flag": f }: hold, let go, stay in the gold; the
//                        door goes up in its frame, and he who lies behind it crawls out under it.
//   volley  (any goal)   arrows out of the dark: { "every_s": 3.2, "n": 3, "from": loc }: a ring on the ground first, a good second later the arrow.
//           "ahead": 1.9 (at the reins): that many seconds before him on his way, and so long the ring lies there: he steers round it.
// Cost: a drum 1 draw, the rope 1, the doors 1 each (4), the arrows and their rings 2.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { audio } from '../audio/audio.js';
import { part, plainMat } from './prop_plain.js';
import { MOVES } from './player/body.js';
import { Strain, Grip, LO } from './set_pieces.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), len2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), ease = (k) => k * k * (3 - 2 * k);
MOVES.work_push = { armR: [0.18, 0.05, 1, 0, 0.12, 1, 1], armL: [-0.18, 0.05, 1, 0, 0.12, 1, 1], spine: [0, 0.42, 0], legs: [0.12, -0.75, 0.55, 0.1, -0.8, -0.5, 0.8] };          // (both hands at the frame, leaning on it)
MOVES.work_rope = { armR: [0.3, 0.75, 0.5, -0.15, 0.95, 0.1, 1], armL: [-0.15, 0.1, 0.95, 0.1, 0.6, 0.6, 1], spine: [0.1, -0.4, 0], legs: [0.12, -0.55, 0.8, 0.1, -0.7, 0.6, 1] };          // (feet before him, one hand high on the rope)
MOVES.work_lift = { armR: [0.3, -0.35, 0.9, -0.1, 0.45, 0.85, 1], armL: [-0.3, -0.35, 0.9, 0.1, 0.45, 0.85, 1], spine: [0, 0.35, 0], legs: [0.2, -0.75, 0.6, 0.12, -0.9, -0.35, 0.8] };          // (knees bent, both hands under the bar)

export const SAY = {
  lift: { en: 'Hold to lift. Let go to breathe. Stay in the gold.', hi: 'दबाकर उठाएँ। छोड़कर साँस लें। सुनहरे में रहें।' }, sinks: { en: 'It sinks! Lift!', hi: 'द्वार नीचे आ रहा है! उठाइए!' }, slips: { en: 'Too hard! Your hands slip!', hi: 'बहुत ज़ोर! हाथ फिसले!' }, lurch: { en: 'It jams! Hold on!', hi: 'द्वार अटका! थामे रहिए!' },
  arrows_drive: { en: 'Arrows! Steer round the rings.', hi: 'बाण! घेरों से बचकर हाँकिए।' }, arrows: { en: 'Arrows! Step out of the rings.', hi: 'बाण! घेरों से बाहर हटिए।' }, one: { en: 'One is down!', hi: 'एक गिरा!' }, two: { en: 'Two! Now the great one!', hi: 'दो! अब सबसे बड़ा!' }, free: { en: '{n} of 3 are free', hi: '3 में से {n} मुक्त' },
};
// ---------------------------------------------------------------- the rules, without a picture (preview/test_captive_kings.mjs)
export const CELL_Z = [-10, -6, -2, 6, 10], DOOR = { x: 9, w: 1.4, off: -0.7, h: 2.35 };          // the middle of each door, metres south of the middle of the yard; the third stands in the wide cell
export const DRUM_X = [-4.4, 4.4, 0], DRUM_Z = [-4, -4, -5];
// how far drum i leans after the share k of the work (0..1), and 1 when it falls: the left one first, then the right, the great one last
export function drumLean(i, k) { const a = i / 3, b = (i + 1) / 3; return k >= b ? 1 : clamp((k - a) / (b - a)) * 0.32; }
// the hour over the vigil: one whole day every `s` seconds, from the noon it began
export const vigilHour = (t, s = 2, from = 12) => (from + (t / s) * 24) % 24;
// the king still calls and he looks for the round thing: the door waits for his first touch, LISTENS_S at most
export const LISTENS_S = 7, begun = (L, held, dt) => { if (held) L.begun = true; L.idle = (L.idle || 0) + dt; return !!L.begun || L.idle > LISTENS_S; };
// how high the door is lifted (m): it follows the strain that is not lost, and stays up when the work is done
export const doorUp = (sag, done) => (done ? 1.3 : 1.25 * (1 - sag));
// where the arrows of a volley fall: one at him, the others round him; k-th volley, i-th arrow (metres from him, east and south)
export function fallsAt(k, i) { const a = k * 2.4 + i * 2.1, r = i ? 2.2 + ((k * 7 + i * 5) % 4) * 0.55 : 0; return { x: Math.sin(a) * r, z: Math.cos(a) * r }; }
export const WARN_S = 1.15, HIT_M = 0.95;

export class CaptiveKings {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.D = this.R = this.W = this.C = this.L = this.A = null; this.old = []; this.grip = null; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => this.end(e.objectiveId, k === 'ObjectiveCompleted'));
    b.on('StageStarted', () => this.stage()); for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped']) b.on(k, () => this.clear());
  }
  get lang() { return this.g.hud && this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  words(k, v = {}) { return Object.entries(v).reduce((s, [a, b]) => s.replace(`{${a}}`, b), SAY[k][this.lang]); }
  say(k, s = 2, v) { if (this.g.hud && this.g.hud.toast) this.g.hud.toast(this.words(k, v), s); }
  sound(id, o) { try { audio.play(id, o); } catch { /* no sound */ } }
  shake(k) { const f = this.g.feel; if (f && f.shake) f.shake(k); }
  flag(f) { if (f && this.sys.ctx) this.sys.ctx.setFlag(f, true); }
  live(id) { const T = this.g.runner && this.g.runner.tracker; return T ? T.active.find((o) => o.def.id === id && o.state === 'active') : null; }
  lost() { const r = this.g.runner, c = this.sys.ctx; return r && r.log && c ? Math.min(2, r.log.failsAt(c.def.id, c.checkpointStage ?? c.def.start_stage)) : 0; }
  gone(o) { this.g.root.remove(o); o.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); }
  // how much of a wait is done
  share(id) { const o = this.live(id); return o && o.durationS > 0 ? clamp((o.counted || 0) / o.durationS) : null; }

  begin(d) {
    const p = d && d.params; if (!p) return;
    if (p['drums']) this.D = { id: p.drums.stand ? null : d.id, c: p.drums, k: 0, drums: this.D ? this.D.drums : null, o: this.D ? this.D.o : null, fell: 0, pose: 0 };
    if (p['rope']) this.R = { id: d.id, c: p.rope, k: 0, o: null, pose: 0 };
    if (p['vigil']) this.W = { id: d.id, t: 0, wait: 0, roar: 0.4, from: this.g.hour };
    if (p['cells']) this.cells(p.cells);
    if (p['lift']) { if (!this.C) this.cells({ at: p.lift.at, open: p.lift.open || [] }); this.L = { id: d.id, c: p.lift, S: Object.assign(new Strain(this.lost()), { word: { en: 'LIFT', hi: 'उठाओ' } }), sayT: 0, pose: 0, fresh: true, crawl: 0 }; }
    if (p['volley']) this.A = { id: d.id, c: p.volley, t: 0, wait: 2.6, k: 0, list: this.A ? this.A.list : [], mesh: this.A ? this.A.mesh : null };
  }
  end(id, done) {
    if (this.D && this.D.id === id) { if (done) this.fall(3); this.D.id = null; } if (this.R && this.R.id === id) { this.dropRope(done); }
    if (this.W && this.W.id === id) { this.g.setHour(this.W.from); this.W = null; } if (this.L && this.L.id === id) { if (this.grip) this.grip.hide(); this.L.over = done; this.L.id = null; } if (this.A && this.A.id === id) this.A.id = null;
  }
  stage() {
    const s = this.sys.ctx && this.sys.ctx.stage, has = (k) => ((s && s.objectives) || []).some((o) => o.params && o.params[k]);
    if (this.D && !has('drums')) { if (!this.D.keep) this.D.keep = 1; else this.dropDrums(); } if (this.C && !has('cells') && !has('lift')) this.dropCells(); if (this.L) { if (this.grip) this.grip.hide(); this.L = null; } this.dropRope(); this.dropArrows(); this.W = null;
    const d = ((s && s.objectives) || []).find((o) => o.params && o.params.drums); if (d && !this.D) { this.D = { id: null, c: d.params.drums, k: 0, drums: null, fell: 0, pose: 0 }; this.build(); }          // (they stand there from the first picture of the stage on)
  }
  clear() { this.dropDrums(); this.dropRope(); this.dropCells(); this.dropArrows(); if (this.grip) this.grip.hide(); this.L = this.W = null; }

  update(dt) {
    if (!(dt > 0) || (!this.D && !this.R && !this.W && !this.C && !this.L && !this.A)) return; const g = this.g, playing = !g.cine && g.runner && g.runner.state === 'stage' && !this.sys.dark;
    if (this.D) this.drumming(dt, playing); if (this.R) this.climbing(dt, playing); if (this.W && playing) this.days(dt); if (this.C) this.doors(dt); if (this.L) this.lifting(dt, playing); if (this.A) this.arrows(dt, playing);
  }

  // ---------------------------------------------------------------- the great drums
  build() {
    const D = this.D, o = this.g.locF0(D.c.at); if (!o || D.drums) return; D.o = o; D.drums = DRUM_X.map((x, i) => {
      const Q = [], big = i === 2 ? 1.16 : 1, red = 0x9a2a1c, hide = 0xe2d3b0, dark = 0x3a2618, wood = 0x6b4a2c, r = 1.25 * big, y = 2 * big; part(Q, new THREE.CylinderGeometry(r, r, 1.7, 20, 1, true).rotateX(Math.PI / 2), red, 0, y, 0);
      for (const k of [-0.87, 0.87]) { part(Q, new THREE.CylinderGeometry(r - 0.05, r - 0.05, 0.05, 20).rotateX(Math.PI / 2), hide, 0, y, k); part(Q, new THREE.TorusGeometry(r, 0.09, 6, 22), dark, 0, y, k); part(Q, new THREE.CylinderGeometry(r * 0.4, r * 0.4, 0.06, 14).rotateX(Math.PI / 2), dark, 0, y, k * 1.01); }
      for (const u of [-1.5, 1.5]) for (const v of [-0.7, 0.7]) part(Q, new THREE.CylinderGeometry(0.09, 0.11, 3.9 * big, 6), wood, u * big, 1.9 * big, v); for (const v of [-0.7, 0.7]) { part(Q, new THREE.CylinderGeometry(0.09, 0.09, 3.5 * big, 6).rotateZ(Math.PI / 2), wood, 0, 3.6 * big, v); part(Q, new THREE.CylinderGeometry(0.09, 0.09, 3.4 * big, 6).rotateZ(Math.PI / 2), wood, 0, 0.95 * big, v); }
      const m = new THREE.Mesh(mergeGeometries(Q, false), plainMat); m.name = 'great_drum'; m.castShadow = true; const at = this.g.onGround(V(o.x + x, 0, o.z + DRUM_Z[i])), hold = new THREE.Group(); hold.position.copy(at).add(V(0, 0, -0.7)); m.position.set(0, 0, 0.7); hold.add(m); this.g.root.add(hold); return { o: hold, i, lean: 0, fell: 0 };
    });
  }
  fall(n) {
    const D = this.D; while (D.fell < n) { const d = D.drums && D.drums[D.fell]; D.fell++; if (!d) continue; d.fell = 0.01; if (D.id && D.fell < 3) this.say(D.fell === 1 ? 'one' : 'two', 1.8); this.sound('hit_wood', { gain: 1.3, rate: 0.5 }); }
  }
  drumming(dt, playing) {
    const D = this.D, g = this.g; if (!D.drums) this.build(); if (!D.drums) return; const k = D.id ? this.share(D.id) : null; if (k !== null) D.k = Math.max(D.k, k);
    for (const d of D.drums) { const want = d.fell ? 1 : drumLean(d.i, D.k); if (want >= 1 && !d.fell) this.fall(d.i + 1);
      if (d.fell && d.fell < 9) { const was = d.fell; d.fell += dt; const q = clamp((d.fell - 0.1) / 0.75); d.lean = 0.32 + 1.25 * q * q; if (was < 0.85 && d.fell >= 0.85) { this.sound('dundubhi', { gain: 1.7, rate: d.i === 2 ? 0.5 : 0.62 }); this.sound('hit_ground', { gain: 1.4, rate: 0.5 }); this.shake(d.i === 2 ? 0.4 : 0.25); if (g.acting && d.i === 2 && D.c.by) { const b = this.sys.entities(D.c.by)[0]; if (b) g.acting.perform(b.id, 'proud', { seconds: 4 }); } } }
      else if (!d.fell) d.lean += (want + (want > 0.02 ? 0.02 * Math.sin(performance.now() / 90) : 0) - d.lean) * Math.min(1, dt * 5); d.o.rotation.x = -d.lean; }
    if (!playing || k === null) return; D.pose -= dt; const next = Math.min(2, D.fell), x = DRUM_X[next], b = D.c.by && this.sys.entities(D.c.by)[0];
    // Bhima goes from drum to drum; the player stands where he likes near them, and leans on the nearest frame when he is at one
    if (b && !b.down) { const post = g.onGround(V(D.o.x + x + (next === 2 ? 0.8 : 0), 0, D.o.z + DRUM_Z[next] + 1.75)); if (len2(b.pos, post) > 0.4) { if (!b.ai) b.ai = (n, h, s) => { if (!this.D || !this.D.id) { n.ai = null; return false; } const t = this.D.post; if (!t) return false; if (len2(n.pos, t) > 0.4) { this.sys.step(n, t, s, 3.4, 0.2); return true; } n.speed = 0; n.faceTarget = V(t.x, t.y, t.z - 4); return true; }; } D.post = post; if (D.pose <= 0 && g.acting && len2(b.pos, post) < 0.9) g.acting.perform(b.id, 'wrestle', { seconds: 1.4 }); }
    if (D.pose <= 0) { D.pose = 1.1; const h = g.heroF0(), H = g.c.heroControls; if (H && H.heroGesture && (g.state.speed || 0) < 0.4 && D.drums.some((d) => !d.fell && Math.abs(h.x - D.o.x - DRUM_X[d.i]) < 1.8 && h.z - D.o.z - DRUM_Z[d.i] < 3.2 && h.z > D.o.z + DRUM_Z[d.i])) { g.state.yaw = Math.PI; H.heroGesture('work_push', 1.3); } this.sound('hit_wood', { gain: 0.5, rate: 0.6 }); }
  }
  dropDrums() { if (!this.D) return; for (const d of this.D.drums || []) this.gone(d.o); if (this.D.c.by) { const b = this.sys.entities && this.sys.ctx ? this.sys.entities(this.D.c.by)[0] : null; if (b) b.ai = null; } this.D = null; }

  // ---------------------------------------------------------------- down the rope
  climbing(dt, playing) {
    const R = this.R, g = this.g, a = R.a || (R.a = g.locF0(R.c.from)), b = R.b || (R.b = g.locF0(R.c.to)); if (!a || !b || !R.id) return; const k = this.share(R.id); if (k === null) return; R.k += (k - R.k) * Math.min(1, dt * 6);
    const at = (q) => g.onGround(V(a.x + (b.x - a.x) * q, 0, a.z + (b.z - a.z) * q)), yaw = Math.atan2(b.x - a.x, b.z - a.z);
    if (!R.o) {          // (from a stake at the edge down the face to its foot: one long thin line on the ground)
      const Q = [], n = 26; let p = at(-0.03); part(Q, new THREE.CylinderGeometry(0.09, 0.12, 1.5, 7), 0x5a3c22, p.x - a.x, p.y - a.y + 0.55, p.z - a.z); p = V(p.x, p.y + 0.9, p.z); for (let i = 0; i <= n; i++) { const q = at(i / n); q.y += i === n ? 0.06 : 0.16; const d = q.clone().sub(p), m = new THREE.CylinderGeometry(0.035, 0.035, d.length(), 5); m.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const c = p.clone().add(q).multiplyScalar(0.5).sub(a); part(Q, m, 0xc9a86a, c.x + 0.3, c.y, c.z); p = q; }
      const o = new THREE.Mesh(mergeGeometries(Q, false), plainMat); o.name = 'hill_rope'; o.position.copy(a); g.root.add(o); R.o = o; g.state.camYaw = yaw; g.state.camPitch = -0.16;
    }
    if (!playing) return; const p = at(ease(clamp(R.k)) * 0.5 + clamp(R.k) * 0.5), s = g.sceneOf(p), st = g.state; st.pos.set(s.x, s.y, s.z); st.speed = 0; st.yaw = yaw; let y = yaw - st.camYaw; y = Math.atan2(Math.sin(y), Math.cos(y)); if (Math.abs(y) > 1.2) st.camYaw += (y - Math.sign(y) * 1.2) * Math.min(1, dt * 4);          // (he looks out over the town, and may look about)
    R.pose -= dt; if (R.pose <= 0) { R.pose = 0.8; const H = g.c.heroControls; if (H && H.heroGesture) H.heroGesture('work_rope', 1.2); if (R.k > 0.03 && R.k < 0.97) this.sound('step_dirt', { gain: 0.8, rate: 0.7 }); }
  }
  dropRope(done) { const R = this.R; if (!R) return; this.R = null; if (done && R.b) { const y = R.a ? Math.atan2(R.b.x - R.a.x, R.b.z - R.a.z) : this.g.state.yaw; this.sys.putHero(R.b.clone(), y, V(1, 0, 0)); this.g.state.camYaw = y; } if (R.o) { if (done) this.old.push([R.o, 1]); else this.gone(R.o); } }

  // ---------------------------------------------------------------- thirteen days and nights
  days(dt) {
    const W = this.W, r = this.g.runner; if (r.dialogue && r.dialogue.current) return; const o = this.live(W.id); if (!o || !o.dayT) return; W.t += dt; W.wait -= dt; W.roar -= dt;
    if (W.wait <= 0) { W.wait = 0.12; this.g.setHour(vigilHour(W.t, 2, W.from)); } if (W.roar <= 0) { W.roar = 3.6 + (Math.floor(W.t) % 3); this.sound('crowd_cheer', { gain: 0.5, rate: 0.85 }); }
  }

  // ---------------------------------------------------------------- the doors of the cells
  cells(c) {
    for (const id of c.sit || []) { const n = this.sys.entities(id)[0]; if (n && this.g.acting) this.g.acting.perform(n.id, 'sit', { seconds: 900 }); }
    if (this.C && this.C.at === c.at) { Object.assign(this.C.locks, c.locks || {}); return; } this.dropCells(); const o = this.g.locF0(c.at); if (!o) return; this.C = { at: c.at, o, locks: { ...(c.locks || {}) }, doors: [], out: [], n: 0 };
    const L = this.g.places && this.g.places.live.get(c.at), base = L ? L.group.position : o, y = this.g.onGround(V(base.x + 13, 0, base.z)).y;
    for (const [i, z] of CELL_Z.entries()) {
      const Q = [], W = DOOR.w; for (let q = 0.12; q < W; q += 0.24) part(Q, new THREE.CylinderGeometry(0.028, 0.028, DOOR.h, 5), 0x3b3a3c, 0, DOOR.h / 2, q); for (const h of [0.08, 0.9, 1.7, DOOR.h - 0.05]) part(Q, new THREE.BoxGeometry(0.09, 0.1, W), 0x6b4a2c, 0, h, W / 2); part(Q, new THREE.BoxGeometry(0.12, 0.2, 0.22), 0xd9a441, -0.08, 1.05, 0.16);
      const m = new THREE.Mesh(mergeGeometries(Q, false), plainMat); m.name = 'cell_door'; m.castShadow = true; m.position.set(base.x + DOOR.x, y - 0.1, base.z + z + DOOR.off + W); m.rotation.y = Math.PI; this.g.root.add(m); this.C.doors.push({ o: m, y: y - 0.1, open: (c.open || []).includes(i) ? 1 : 0, want: (c.open || []).includes(i) ? 1 : 0, up: 0 });
    }
  }
  doors(dt) {
    const C = this.C, g = this.g;
    for (const [prop, [i, who]] of Object.entries(C.locks)) { if (C.done && C.done.has(prop)) continue; const p = this.sys.entities(prop)[0]; if (p) { (C.seen || (C.seen = new Set())).add(prop); if (!p.gone && !(p.obj && p.obj.visible === false) && !p.taken) continue; } else if (!C.seen || !C.seen.has(prop)) continue; (C.done || (C.done = new Set())).add(prop); this.unlock(i, who); }
    for (const d of C.doors) { if (Math.abs(d.want - d.open) > 0.001) d.open += (d.want - d.open) * Math.min(1, dt * 2.6); d.o.rotation.y = Math.PI + d.open * 1.75; d.o.position.y = d.y + d.up; }
    for (const w of C.out) { if (w.done || !w.n || w.n.gone) continue; w.t += dt; if (w.t < 0.9) continue; const n = w.n; if (!w.up) { w.up = true; if (g.acting) g.acting.stop(n.id); } const p = w.way[0], q = V(p.x - n.pos.x, 0, p.z - n.pos.z), l = q.length(); if (l < 0.12) { w.way.shift(); if (!w.way.length) { w.done = true; n.speed = 0; n.ai = () => { n.speed = 0; n.faceTarget = g.heroF0(); return true; }; } continue; } q.multiplyScalar(1 / l); const s = Math.min(l, 1.5 * dt); this.sys.moveThing(n, g.onGround(V(n.pos.x + q.x * s, 0, n.pos.z + q.z * s))); n.speed = 1.5; n.walkDir = q; n.faceTarget = V(p.x + q.x, n.pos.y, p.z + q.z); }
  }
  unlock(i, who) {
    const C = this.C, d = C.doors[i], n = who && this.sys.entities(who)[0]; if (d) d.want = 1; C.n++; this.sound('hit_wood', { gain: 0.8, rate: 0.8 }); this.say('free', 2, { n: C.n });
    if (n && !this.sys.isProp(n)) { const z = C.o.z + CELL_Z[i]; n.ai = () => true; n.task = null; C.out.push({ n, t: 0, way: [V(C.o.x + 9.6, 0, z), V(C.o.x + 6.4, 0, z), V(C.o.x + 4.4, 0, z * 0.72 + C.o.z * 0.28 + 0.8)] }); }
  }
  dropCells() { const C = this.C; if (!C) return; this.C = null; for (const d of C.doors) this.gone(d.o); for (const w of C.out) if (w.n && !w.n.gone) w.n.ai = null; }

  // ---------------------------------------------------------------- the broken door
  lifting(dt, playing) {
    const L = this.L, g = this.g, C = this.C; if (!C) return; const S = L.S, d = C.doors[L.c.cell], z = C.o.z + CELL_Z[L.c.cell], n = this.sys.entities(L.c.who)[0], o = L.id ? this.live(L.id) : null; if (!d) return;
    if (L.fresh) { L.fresh = false; this.sys.putHero(g.onGround(V(C.o.x + DOOR.x - 0.72, 0, z)), Math.PI / 2, V(0, 0, 1)); g.state.camYaw = Math.PI / 2 + 0.5; g.state.camPitch = -0.12; if (!this.grip) this.grip = new Grip(g); this.grip.show(S, this.words('lift')); this.sound('hit_wood', { gain: 0.8, rate: 0.6 }); if (n) { n.task = null; n.ai = () => { n.speed = 0; return true; }; this.sys.moveThing(n, g.onGround(V(C.o.x + 11, 0, z + 0.5))); if (g.acting) g.acting.perform(n.id, 'kneel', { seconds: 600 }); } }
    if (playing && o) {
      const p = V(C.o.x + DOOR.x - 0.72, 0, z), h = g.heroF0(), k = Math.min(1, dt * 6), s = g.state; s.pos.x += (p.x - h.x) * k; s.pos.z += (p.z - h.z) * k; s.speed = 0; s.yaw = Math.PI / 2; let y = Math.PI / 2 + 0.62 - s.camYaw; y = Math.atan2(Math.sin(y), Math.cos(y)); s.camYaw += y * Math.min(1, dt * 2.5);
      S.held = this.grip.held(); const said = begun(L, S.held, dt) ? S.step(dt) : null; L.sayT -= dt; if (said) { this.say(said, 1.5); this.sound('hit_wood', { gain: 0.7, rate: 0.6 }); this.shake(0.08); } else if (S.sag > 0.45 && S.v < LO && L.sayT <= 0) { L.sayT = 3.5; this.say('sinks', 1.4); }
      if (S.sag > 0.8 && !L.low) { L.low = true; this.flag(L.c.low_flag); } if (S.sag >= 1 && !L.fell) { L.fell = true; this.grip.hide(); this.sound('hit_wood', { gain: 1.2, rate: 0.4 }); this.shake(0.25); this.flag(L.c.lost_flag); }
      L.pose -= dt; if (L.pose <= 0) { L.pose = 0.9; const H = g.c.heroControls; if (H && H.heroGesture) H.heroGesture('work_lift', 1.4); } this.grip.draw();
      const share = this.share(L.id) || 0; if (n && !L.fell) { const q = clamp((share - 0.35) / 0.6), x = C.o.x + 11 - 5.6 * q; this.sys.moveThing(n, g.onGround(V(x, 0, z + 0.5 + 0.9 * Math.min(1, q * 1.8)))); n.speed = 0; n.faceTarget = V(x - 3, n.pos.y, z + 1.2); }
    }
    const want = L.fell ? 0 : doorUp(S.sag, L.over || !!(!o && L.over !== false && L.id === null)); d.up += (want - d.up) * Math.min(1, dt * (L.fell ? 12 : 4)) + (playing && o ? Math.sin(performance.now() / 50) * 0.002 : 0);
  }

  // ---------------------------------------------------------------- arrows out of the dark
  arrows(dt, playing) {
    const A = this.A, g = this.g; if (!A.mesh) { const Q = [], tail = [0xefe6d2, 0x9a2a1c]; part(Q, new THREE.CylinderGeometry(0.018, 0.018, 0.95, 5), 0x8a6a42, 0, 0.48, 0); part(Q, new THREE.ConeGeometry(0.03, 0.1, 5).rotateX(Math.PI), 0x3b3a3c, 0, 0, 0); for (let i = 0; i < 3; i++) part(Q, new THREE.BoxGeometry(0.012, 0.2, 0.12).translate(0, 0, 0.06).rotateY((i * Math.PI * 2) / 3), tail[i % 2], 0, 0.86, 0); const geo = mergeGeometries(Q, false), M = 18; A.mesh = new THREE.InstancedMesh(geo, plainMat, M); A.ring = new THREE.InstancedMesh(new THREE.RingGeometry(0.72, 0.95, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff4030, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 6); for (const m of [A.mesh, A.ring]) { m.frustumCulled = false; m.count = 0; g.root.add(m); } A.o = g.locF0(A.c.from) || g.heroF0(); A.next = 0; A.stuck = []; }
    if (playing && A.id && this.live(A.id)) { A.t += dt; A.wait -= dt; A.warn = Number(A.c.ahead) || WARN_S; { const h = g.heroF0(); if (A.last && dt > 0) { const v = V((h.x - A.last.x) / dt, 0, (h.z - A.last.z) / dt); if (v.length() < 25) A.v = A.v ? A.v.lerp(v, Math.min(1, dt * 4)) : v; } A.last = h.clone(); } if (!A.told) { A.told = true; this.say(A.warn > WARN_S ? 'arrows_drive' : 'arrows', 2.6); } if (A.wait <= 0) { A.wait = (Number(A.c.every_s) || 3.2) * (1 + 0.2 * this.lost()); const h = g.heroF0(), n = A.c.n || 3, v = A.v || V(0, 0, 0); if (A.warn > WARN_S) h.addScaledVector(v, A.warn); for (let i = 0; i < n; i++) { const f = fallsAt(A.k, i); A.list.push({ p: g.onGround(V(h.x + f.x, 0, h.z + f.z)), t: -i * 0.14, hit: false }); } A.k++; this.sound('arrow_whoosh', { gain: 0.6, rate: 0.8 }); } }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = V(0, 1, 0); let rings = 0;
    for (const a of A.list) { a.t += dt; if (a.t >= 0 && a.t < A.warn && rings < 6) { const k = 1.25 - (0.3 * a.t * WARN_S) / A.warn; M.makeScale(k, 1, k).setPosition(a.p.x, a.p.y + 0.05, a.p.z); A.ring.setMatrixAt(rings++, M); }
      if (a.t >= A.warn && !a.hit) { a.hit = true; const h = g.heroF0(); this.sound('hit_ground', { gain: 0.5, rate: 1.4 }); if (playing && len2(h, a.p) < HIT_M) { this.sys.hurtHero(9); const m = g.c.heroControls && g.c.heroControls.melee; if (m) m.flinch = Math.max(m.flinch || 0, 0.4); this.shake(0.08); } A.stuck.push(a.p); if (A.stuck.length > 12) A.stuck.shift(); } }
    A.list = A.list.filter((a) => !a.hit); A.ring.count = rings; A.ring.instanceMatrix.needsUpdate = true; let n = 0; const from = V(A.o.x, 0, A.o.z), put = (p, back) => { const w = from.clone().sub(V(p.x, 0, p.z)).normalize().multiplyScalar(0.75).add(V(0, 1, 0)).normalize(); Q.setFromUnitVectors(up, w); M.compose(p.clone().addScaledVector(w, back), Q, V(1, 1, 1)); A.mesh.setMatrixAt(n++, M); };
    for (const p of A.stuck) put(p, -0.12); for (const a of A.list) if (a.t > A.warn - 0.45 && n < 18) put(a.p, (A.warn - a.t) * 34); A.mesh.count = n; A.mesh.instanceMatrix.needsUpdate = true;
  }
  dropArrows() { const A = this.A; if (!A) return; this.A = null; for (const m of [A.mesh, A.ring]) if (m) { this.g.root.remove(m); m.geometry.dispose(); if (m === A.ring) m.material.dispose(); m.dispose(); } }
  testApi() { return { drums: this.D ? this.D.fell : null, rope: this.R ? +this.R.k.toFixed(2) : null, doors: this.C ? this.C.doors.map((d) => +(d.open + d.up).toFixed(2)) : null, sag: this.L ? +this.L.S.sag.toFixed(2) : null, volleys: this.A ? this.A.k : null }; }
}
