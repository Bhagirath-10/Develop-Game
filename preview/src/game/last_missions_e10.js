// What the last missions "Seven Tracks" and "One Last Deed" need and nothing else has (docs/design/28-endings.md, package E10), asked for with
// plain params of a goal; the C# runtime needs none of it, a mission without them pays nothing:
//   tracks   (any goal)  the feet of six people and a dog on the ground along a way: { "way": [locs], "ground": "dust|grass|mud|dew|snow", "gap": [[m, m]],
//                        "side": [{ "way": [locs], "kind": "hoof|wheel" }], "fills_mps": 1.3, "far": 60, "lost_flag": "x", "helped_flag": "y" }.
//                        The goal has no mark (show_blip false).  Who stands about hears the dog bark from where the way goes on, then sees
//                        birds fly up there, then reads a line, and last the mark comes.  far: seven walk that far ahead, grey in the mist.
//   goes     (any goal)  people or animals of the stage who go somewhere: [{ "who": id, "to": [locs], "mps": 1.2, "wait_s": 3 }]
//   snows    (any goal)  snow falls round him
//   hunted   (drive)     cars of the watch behind him on his own tracks ("face": the team looks there as it begins): { "who": [ids], "lost_flag": "x", "friendly": false, "stops": { id: [metres, conversation] } }
//   rolls    (follow)    the one he runs after is a chariot wheel
//   leaves   (any goal)  burning leaves fly from a place: { "from": loc }
//   lamps    (any goal)  small lamps go down the river from a place, more with every goal: { "from": loc, "to": 60 }
//   noise    (wait)      what he makes a noise with: { "kind": "drum|conch|song", "every_s": 3 }
//   slow     (go_to)     he shall not run while people of the watch go by: { "flag": "x", "who": [ids] }
// Cost: feet 1 draw, paws 1, side tracks 1; the seven 2; birds, snow, leaves, lamps 1 each; the wheel 1.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RQ } from '../render/quality.js';
import { audio } from '../audio/audio.js';
import { part, plainMat } from './prop_plain.js';
import { SEVEN, DEED, SNOWY } from './scene_places_e10.js';
import { carLook } from './player/foe_car.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), len2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (i) => { const s = Math.sin(i * 91.7 + 4.3) * 43758.5453; return s - Math.floor(s); }, P = (d, k) => (d && d.params ? d.params[k] : undefined);
const UP = V(0, 1, 0), turnBy = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const WORDS = {
  look: { en: 'Look at the ground. The paws go on.', hi: 'ज़मीन देखिए। पंजों के निशान आगे जाते हैं।' },
  bark: { en: 'Listen. The dog barks ahead of you.', hi: 'सुनिए। आगे कुत्ता भौंक रहा है।' },
  mark: { en: 'The light shows you the way now.', hi: 'अब रोशनी आपको रास्ता दिखाती है।' },
  off: { en: 'You have left the tracks. Turn back.', hi: 'आप निशानों से हट गए। लौटिए।' },
  slowly: { en: 'Slowly! Old men do not run.', hi: 'धीरे! बूढ़े दौड़ते नहीं।' },
  near: { en: 'They are close! Do not stop!', hi: 'वे पास हैं! रुकिए मत!' },
};

// ---------------------------------------------------------------- the rules, without a picture (preview/test_last_missions_e10.mjs)
export class Way {
  constructor(pts) { this.pts = pts; this.at = [0]; for (let i = 1; i < pts.length; i++) this.at.push(this.at[i - 1] + len2(pts[i], pts[i - 1])); this.L = this.at[this.at.length - 1]; }
  point(s) { let i = 1; while (i < this.pts.length - 1 && this.at[i] < s) i++; const a = this.pts[i - 1], b = this.pts[i], k = Math.max(0, Math.min(1, (s - this.at[i - 1]) / (this.at[i] - this.at[i - 1] || 1))); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; }
  // the nearest place on the way: [metres along it, metres beside it]
  near(p) { let best = [0, 1e9]; for (let i = 1; i < this.pts.length; i++) { const a = this.pts[i - 1], b = this.pts[i], l = this.at[i] - this.at[i - 1] || 1, k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (l * l))), m = Math.hypot(a.x + (b.x - a.x) * k - p.x, a.z + (b.z - a.z) * k - p.z); if (m < best[1]) best = [this.at[i - 1] + k * l, m]; } return best; }
}
// the six and the dog: how long each steps, how far beside the middle, how heavy, how he walks in the row
export const WALKERS = [{ step: 0.74, side: 0.1, size: 1.0 }, { step: 0.9, side: -0.75, size: 1.34 }, { step: 0.78, side: 0.62, size: 1.06 }, { step: 0.76, side: -0.3, size: 0.98 }, { step: 0.75, side: 0.95, size: 0.98 }, { step: 0.62, side: 0.32, size: 0.8 }];
// every foot on the way from s0 to s1, in the order of the way: { s, k (0 to 5, 6: the dog), x, z, yaw, left, size }
export function feet(way, gap = []) {
  const out = []; const put = (k, s, side, left, size, turn = 0) => { if (s < 0 || s > way.L || gap.some(([a, b]) => s > a && s < b)) return; const p = way.point(s), wob = 0.22 * Math.sin(s * 0.11 + k * 2.1) + 0.1 * Math.sin(s * 0.31 + k), o = side + wob, x = p.x - Math.cos(p.yaw) * o, z = p.z + Math.sin(p.yaw) * o; out.push({ s, k, x, z, yaw: p.yaw + turn, left, size }); };
  WALKERS.forEach((w, k) => { let i = 0; for (let s = 0.4 + k * 0.17; s < way.L; s += w.step) { i++; put(k, s, w.side + (i % 2 ? 0.1 : -0.1), i % 2 === 1, w.size, i % 2 ? 0.1 : -0.1); } });
  let i = 0; for (let s = 0.2; s < way.L; s += 0.34) { i++; put(6, s, 1.35 + 0.55 * Math.sin(s * 0.09) + (i % 2 ? 0.09 : -0.09), i % 2 === 1, 1); } return out.sort((a, b) => a.s - b.s);
}
// what helps him who does not get on: idle = seconds since he last came nearer to the end.  'bark', 'birds', 'line', 'mark' or null
export const HELP = { bark: 12, birds: 26, line: 40, mark: 75 };
export function helpAt(idle, easy = 1) { return idle > HELP.mark * easy ? 'mark' : idle > HELP.line * easy ? 'line' : idle > HELP.birds * easy ? 'birds' : idle > HELP.bark * easy ? 'bark' : null; }
export const OFF_M = 34, LOST_M = 70, LOST_S = 15;
// the cars of the watch behind his own: how many metres on (his own tracks, s metres long so far) the first one drives.  They take a corner as slowly as
// he does, and while he turns out into the street (his first 50 m) they do not come nearer.  Who stops is reached
export const GAP = { far: 34, start: 26, near: 7, caught: 4.5, caught_s: 3.2, grace: 50 };
// (how much faster than he they are: a team that trots round corners is hardly gained on, a gallop leaves them behind, who stands has 8 s)
export const gains = (speed, hard = 1) => (speed < 1.2 ? 0.06 + (1.2 - speed) * 1.5 : speed < 4.5 ? 0.06 : (4.5 - speed) * 0.35) * (speed < 4.5 ? hard : 1);
export function hunt(H, speed, dt, hard = 1) {
  const want = speed + gains(speed, hard), v = H.gap > GAP.far ? speed + 1.2 : H.s < (H.s0 || 0) + GAP.grace && (H.all || 0) < 14 ? Math.min(speed, want) : want; H.all = (H.all || 0) + dt; H.gap = Math.max(3, Math.min(GAP.far + 14, H.gap + (speed - v) * dt)); H.v = Math.max(0, H.gap <= 3.01 ? Math.min(speed, v) : v); H.t = H.gap < GAP.caught ? (H.t || 0) + dt : Math.max(0, (H.t || 0) - dt * 2); return H.t > GAP.caught_s;
}

// ---------------------------------------------------------------- shapes
const flat = (g) => g.rotateX(-Math.PI / 2);
let footG = null, pawG = null, hoofG = null, manG = null, dogG = null, wheelG = null;
function shapes() {
  if (footG) return; const c = (r, sx, sz, x, z, n = 9) => flat(new THREE.CircleGeometry(r, n)).scale(sx, 1, sz).translate(x, 0, z);
  footG = mergeGeometries([c(0.05, 0.9, 1.05, 0, -0.085), c(0.058, 1, 1.3, 0.006, 0.05), flat(new THREE.PlaneGeometry(0.062, 0.12)).translate(0.012, 0, -0.02), c(0.019, 1, 1.2, -0.03, 0.142, 6), c(0.014, 1, 1.2, 0.004, 0.145, 5), c(0.012, 1, 1.2, 0.03, 0.132, 5)]); pawG = mergeGeometries([c(0.03, 1.15, 0.9, 0, -0.012, 7), c(0.013, 1, 1.4, -0.034, 0.028, 5), c(0.013, 1, 1.4, -0.012, 0.044, 5), c(0.013, 1, 1.4, 0.012, 0.044, 5), c(0.013, 1, 1.4, 0.034, 0.028, 5)]);
  hoofG = mergeGeometries([c(0.055, 0.62, 1.2, -0.04, 0, 7), c(0.055, 0.62, 1.2, 0.04, 0, 7)]);
}
// one who walks far off in a wrap, and the dog: grey shapes, never seen from near
function walkers() { if (manG) return; const Q = []; part(Q, new THREE.CylinderGeometry(0.17, 0.3, 1.15, 7), 0x767c84, 0, 0.6, 0); part(Q, new THREE.SphereGeometry(0.26, 8, 5).scale(1, 1.25, 0.8), 0x7f858d, 0, 1.22, 0); part(Q, new THREE.SphereGeometry(0.125, 8, 6), 0x5f656d, 0, 1.6, 0.02); manG = mergeGeometries(Q); const D = []; part(D, new THREE.SphereGeometry(0.16, 8, 5).scale(0.8, 0.9, 2.1), 0x5f646b, 0, 0.42, 0); part(D, new THREE.SphereGeometry(0.1, 7, 5).scale(0.9, 1, 1.5), 0x5f646b, 0, 0.6, 0.38); for (const [x, z] of [[-0.09, 0.22], [0.09, 0.22], [-0.09, -0.24], [0.09, -0.24]]) part(D, new THREE.CylinderGeometry(0.025, 0.025, 0.36, 4), 0x5f646b, x, 0.18, z); part(D, new THREE.CylinderGeometry(0.015, 0.03, 0.3, 4).rotateX(-0.8), 0x5f646b, 0, 0.55, -0.42); dogG = mergeGeometries(D); }
export function wheelMesh() { if (!wheelG) { const Q = []; part(Q, new THREE.TorusGeometry(0.55, 0.05, 6, 26), 0x4a321e, 0, 0, 0); part(Q, new THREE.TorusGeometry(0.585, 0.018, 4, 26), 0x5d6168, 0, 0, 0); part(Q, new THREE.CylinderGeometry(0.1, 0.1, 0.26, 9).rotateX(Math.PI / 2), 0x6b4a2c, 0, 0, 0); for (let i = 0; i < 6; i++) part(Q, new THREE.CylinderGeometry(0.021, 0.021, 1.08, 5), 0x8a6a44, 0, 0, 0, 0, 0, i * Math.PI / 6); wheelG = mergeGeometries(Q).rotateY(Math.PI / 2); } return new THREE.Mesh(wheelG, plainMat); }
const INK = { dust: [0x3b2614, 0.62], grass: [0x2c3312, 0.6], mud: [0x24180e, 0.74], dew: [0xc7d6ea, 0.5], snow: [0x6d86ad, 0.8] };
let dot = null; function dotTex() { if (dot) return dot; const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return (dot = new THREE.CanvasTexture(c)); }
const points = (n, size, color, opacity, add) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: dotTex(), size, color, transparent: true, opacity, depthWrite: false, sizeAttenuation: true, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); m.frustumCulled = false; return m; };

const CAP = 640, BACK = 9, AHEAD = 32, A_FRAME = 70;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(), _v = V();
export class LastMissionsE10 {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.noGreen = this.bare = false; this.F = this.T = this.G = this.S = this.H = this.R = this.L = this.B = null; this.flocks = 0; this.barks = 0; this.helped = 0; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => this.end(e.objectiveId)); b.on('StageStarted', (e) => { const r = this.g.runner, st = r && r.ctx && r.ctx.def && (r.ctx.def.stages || []).find((x) => x.id === (e && e.stageId)), has = (k) => !!st && st.objectives.some((o) => P(o, k)); for (const [k, q] of [['S', 'snows'], ['L', 'leaves'], ['B', 'lamps']]) if (!has(q)) this.drop(k); }); for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped']) b.on(k, () => this.end(null));
  }
  say(k, s = 2.8) { const w = WORDS[k]; this.g.hud.toast(w[this.g.hud.lang] || w.en, s); }
  loc(id) { return this.g.locF0(id); }
  flag(f, v = true) { if (f && this.g.flags) this.g.flags.set(f, v); }
  easy() { return this.hard() === 0 ? 0.7 : 1; }
  begin(d) {
    if (!d || !d.params) return; const p = d.params, id = d.id;
    if (p.faces) this.F = { to: p.faces, t: 0 }; if (p.tracks) this.lay(d, p.tracks); if (p.goes) this.G = { id, list: p.goes.map((x) => ({ ...x, t: 0, i: 0 })) }; if (p.snows) this.S = { mesh: null, ...this.S, id }; if (p.leaves) { this.drop('L'); this.L = { id, c: p.leaves, mesh: null, t: 0 }; } if (p.lamps) this.B = { mesh: null, t: 0, n: 0, ...this.B, id, c: p.lamps }; this.N = p.noise ? { id, c: p.noise, t: 0.6 } : null; this.W = p.slow ? { id, c: p.slow, t: 0 } : null;
    if (p.hunted) { const B = this.before(p.hunted); this.H = { id, c: p.hunted, gap: B.s ? Math.max(16, Math.min(GAP.far + 8, B.s)) : GAP.start, t: 0, ...B, s0: B.s, out: new Set(), told: 0 }; } if (p.rolls) this.R = { id, who: d.target, yaw: 0, spin: 0, mesh: null, s: 0 };
  }
  // the way the cars came, before he drove a metre: [places, the last at his cart]
  before(c) { const t = []; let s = 0; for (const l of [].concat(c.from || [])) { const p = this.loc(l); if (!p) continue; const a = t[t.length - 1], q = { x: p.x, z: p.z }; if (a) { const d = len2(a, q), n = Math.ceil(d / 3); for (let i = 1; i <= n; i++) t.push({ x: a.x + (q.x - a.x) * i / n, z: a.z + (q.z - a.z) * i / n, s: s + d * i / n }); s += d; } else t.push({ ...q, s: 0 }); } return { trail: t, s }; }
  end(id) {
    if (this.T && (id === null || this.T.id === id)) this.wipe(); if (this.G && (id === null || this.G.id === id)) { for (const x of this.G.list) { const n = x.n; if (n) { n.ai = null; n.speed = 0; } } this.G = null; }
    if (this.H && (id === null || this.H.id === id)) { if (this.H.hay) { this.g.root.remove(this.H.hay); this.H.hay.geometry.dispose(); } for (const w of [].concat(this.H.c.who || [])) { const n = this.one(w); if (n) { n.ai = null; n.speed = 0; if (n.tac) n.tac.carV = 0; } } this.H = null; } if (this.R && (id === null || this.R.id === id)) this.R = null; for (const k of ['N', 'W']) if (this[k] && (id === null || this[k].id === id)) this[k] = null;
    for (const k of ['S', 'L', 'B']) if (this[k] && (id === null || this[k].id === id)) { if (id === null) this.drop(k); }          // (snow and lamps stay till a stage without them: they do not stop in the air)
  }
  drop(k) { const x = this[k]; if (!x) return; if (x.mesh) { this.g.root.remove(x.mesh); x.mesh.geometry.dispose(); x.mesh.material.dispose(); } this[k] = null; }
  one(id) { const n = this.sys.entities(id)[0]; return n && !n.gone ? n : null; }

  // ================================================================ the tracks
  lay(d, c) {
    this.wipe(); shapes(); const pts = (w) => w.map((l) => this.loc(l)).filter(Boolean), W = pts(c.way || []); if (W.length < 2) return; const way = new Way(W), [ink, seen] = INK[c.ground] || INK.dust;
    const mat = (o) => new THREE.MeshBasicMaterial({ color: ink, transparent: true, opacity: seen * o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }), mk = (geo, n, o, name) => { const m = new THREE.InstancedMesh(geo, mat(o), n); m.name = name; m.frustumCulled = false; m.count = n; m.renderOrder = 2; for (let i = 0; i < n; i++) m.setMatrixAt(i, ZERO); this.g.root.add(m); return m; };
    const all = c.feet === false ? [] : feet(way, c.gap || []), T = this.T = { id: d.id, d, c, way, men: all.filter((f) => f.k < 6), dog: all.filter((f) => f.k === 6), a: null, idle: 0, best: -1e9, off: 0, t: 0, front: -14, told: null, own: d.show_blip, bark: 0, list: null }; T.lift = c.ground === 'snow' ? 0.2 : 0.035;
    T.feet = mk(footG, CAP, 1, 'e10_feet'); T.paws = mk(pawG, CAP / 2, 1.1, 'e10_paws'); T.at = [0, 0]; T.todo = [];
    if (c.side) this.beside(T, c.side, mk);
    if (c.far) { walkers(); const n = c.far_n || 6, m = (geo, k, name) => { const x = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 }), k); x.name = name; x.frustumCulled = false; this.g.root.add(x); return x; }; T.far = { s: null, men: m(manG, n, 'e10_far'), dog: c.far_dog === false ? null : m(dogG, 1, 'e10_far_dog'), n, k: 1 }; }
  }
  beside(T, L, mk) {
    const out = []; for (const x of L) { const p = x.way.map((l) => this.loc(l)).filter(Boolean); if (p.length < 2) continue; const w = new Way(p), wheel = x.kind === 'wheel'; for (let s = 0; s < w.L; s += wheel ? 0.5 : 0.62) for (const o of wheel ? [-0.62, 0.62] : [-0.55, 0.1, 0.7]) { const q = w.point(s + (wheel ? 0 : 0.2 * Math.abs(o))), j = wheel ? 0.03 * Math.sin(s) : 0.3 * (rnd(s * 7 + o * 3) - 0.5); out.push([q.x - Math.cos(q.yaw) * (o + j), q.z + Math.sin(q.yaw) * (o + j), q.yaw, wheel]); } }
    const m = mk(hoofG, out.length, 0.8, 'e10_side'); out.forEach(([x, z, yaw, wheel], i) => { _v.set(x, 0, z); this.g.onGround(_v); _v.y += T.lift; _q.setFromAxisAngle(UP, yaw); m.setMatrixAt(i, _m.compose(_v, _q, wheel ? _s.set(0.5, 1, 4.6) : _s.set(1.5, 1, 1.5))); }); m.instanceMatrix.needsUpdate = true; T.side = m;
  }
  wipe() {
    const T = this.T; if (!T) return; this.T = null; if (T.lit) { if (T.own === undefined) delete T.d.show_blip; else T.d.show_blip = T.own; }
    for (const m of [T.feet, T.paws, T.side, T.far && T.far.men, T.far && T.far.dog, T.birds]) if (m) { this.g.root.remove(m); m.material.dispose(); if (m.dispose) m.dispose(); }
  }
  tracks(dt, hero) {
    const T = this.T, W = T.way, [s, off] = W.near(hero); T.t += dt; T.s = s; T.off = off;
    // the snow fills them from behind: what the front has passed is gone
    if (T.c.fills_mps) T.front = Math.min(W.L - 12, T.front + Number(T.c.fills_mps) * dt);
    // the feet round him: a window of the way, set down some at a time
    const lo = Math.max(s - BACK, T.front), hi = s + AHEAD;
    [[T.men, T.feet, CAP], [T.dog, T.paws, CAP / 2]].forEach(([L, m, cap], w) => { let i = T.at[w]; while (i > 0 && L[i - 1].s >= lo) i--; let n = 0, moved = false; if (T.at[w] !== i) T.at[w] = i; while (i < L.length && L[i].s < lo) { if (L[i].on) { m.setMatrixAt(L[i].slot, ZERO); L[i].on = false; moved = true; } i++; } T.at[w] = i; for (let k = i; k < L.length && L[k].s < hi && n < A_FRAME; k++) { const f = L[k]; if (f.on) continue; f.slot = k % cap; const o = m.userData.own || (m.userData.own = new Array(cap)); if (o[f.slot] && o[f.slot] !== f) o[f.slot].on = false; o[f.slot] = f; f.on = true; n++; if (f.y === undefined) { _v.set(f.x, 0, f.z); this.g.onGround(_v); f.y = _v.y; } _v.set(f.x, f.y + T.lift, f.z); _q.setFromAxisAngle(UP, f.yaw); const z = (w ? 1.55 : 1.34) * f.size; m.setMatrixAt(f.slot, _m.compose(_v, _q, _s.set((f.left ? 1 : -1) * z, 1, z))); moved = true; } if (moved) m.instanceMatrix.needsUpdate = true; });
    if (T.far) this.farOnes(T, dt, s); if (T.birds) this.fly(T, dt);
    if (this.quiet()) return; const E = this.easy(), next = W.point(Math.min(W.L, s + 22));
    if (s > T.best + 2.5 && off < 12) { T.best = s; T.idle = 0; T.told = null; } else T.idle += dt;
    if (off > OFF_M) { T.offT = (T.offT || 0) + dt; if (T.offT > 2 && !T.warned) { T.warned = true; this.say('off', 3.4); this.bark(W.point(s)); } if (off > LOST_M && T.offT > LOST_S && T.c.lost_flag) this.flag(T.c.lost_flag); } else { T.offT = 0; T.warned = false; }
    T.bark -= dt; const h = helpAt(T.idle, E); if (h && T.bark <= 0) { T.bark = h === 'bark' ? 9 : 7; this.bark(next); } if (h !== T.told && h) { T.told = h; if (h === 'bark') this.say('bark'); if (h === 'birds') this.flock(T, next); if (h === 'line') this.say('look', 4); if (h === 'mark' && !T.lit) { T.lit = true; T.d.show_blip = true; this.helped++; this.flag(T.c.helped_flag); this.say('mark', 3.4); } }
    if (T.c.bark_every_s && (T.call = (T.call ?? 2) - dt) <= 0) { T.call = T.c.bark_every_s; this.bark(next); }
    if (!T.first && T.t > 1.2) { T.first = true; if (T.c.bark !== false) this.bark(W.point(Math.min(W.L, s + 40)), 0.7); }
  }
  bark(p, gain = 1) { const q = V(p.x, 0, p.z); this.g.onGround(q); q.y += 0.5; this.barks++; try { audio.play('bark', { pos: this.g.sceneOf(q), gain, ref: 14, prio: 2, rate: 0.92 }); audio.play('bark', { pos: this.g.sceneOf(q), gain: gain * 0.8, ref: 14, prio: 2, rate: 0.97, delay: 0.34 }); } catch { /* no sound */ } }
  // nobody helps while a scene runs, somebody asks him, or it is dark
  quiet() { const g = this.g; return !!(g.cine || this.sys.dark || (g.runner && g.runner.state !== 'stage') || (g.inputLocked && g.inputLocked())); }
  // five birds up from the place, round once and away
  flock(T, p) { if (T.birds) { this.g.root.remove(T.birds); T.birds.material.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, -0.42, 0.12, -0.06, 0, 0, -0.1, 0, 0, 0.16, 0, 0, -0.1, 0.42, 0.12, -0.06], 3)); const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x1f1a16, side: THREE.DoubleSide }), 6); m.frustumCulled = false; m.name = 'e10_birds'; T.birds = m; T.birdT = 0; T.birdAt = this.g.onGround(V(p.x, 0, p.z)); this.g.root.add(m); this.flocks++; try { audio.play('sparrow', { pos: this.g.sceneOf(T.birdAt), gain: 0.8, ref: 12 }); } catch { /* */ } }
  fly(T, dt) { T.birdT += dt; const t = T.birdT, m = T.birds; if (t > 9) { this.g.root.remove(m); m.material.dispose(); T.birds = null; return; } for (let i = 0; i < 6; i++) { const u = Math.max(0, t - i * 0.16), a = u * 1.15 + i, r = 1.2 + u * 0.75; _v.set(T.birdAt.x + Math.cos(a) * r, T.birdAt.y + 0.3 + Math.min(11, u * 2.4), T.birdAt.z + Math.sin(a) * r); _q.setFromAxisAngle(UP, -a); m.setMatrixAt(i, _m.compose(_v, _q, _s.set(1, Math.sin(t * 15 + i) * 1.8, 1))); } m.instanceMatrix.needsUpdate = true; }
  // the seven, far ahead: they never let him come nearer, and where the way ends they go out in the white
  farOnes(T, dt, s) {
    const F = T.far, W = T.way, lead = Number(T.c.far) || 60, want = Math.min(W.L + 8, s + lead); if (F.s === null) F.s = Math.min(W.L, s + lead * 0.8); const v = want > F.s ? Math.min(4.6, 1.1 + (want - F.s) * 0.3) : T.c.far_walks ? 1.05 : 0; F.s += v * dt; if (T.c.far_walks && F.s > W.L - 6) F.k = Math.max(0, F.k - dt / 7); if (T.c.far_out_s) F.k = Math.max(0, Math.min(1, 1.2 - T.t / T.c.far_out_s));          // (they go out in the white, all at once: nobody is seen to stop)
    for (const m of [F.men, F.dog]) if (m) { m.material.opacity = 0.85 * F.k; m.visible = F.k > 0.01; }
    for (let i = 0; i < F.n; i++) { const a = Math.min(W.L + 30, F.s - i * 1.9), p = W.point(a), over = Math.max(0, a - W.L), o = WALKERS[i % 6].side * 0.7; _v.set(p.x - Math.cos(p.yaw) * o + Math.sin(p.yaw) * over, 0, p.z + Math.sin(p.yaw) * o + Math.cos(p.yaw) * over); this.g.onGround(_v); _v.y += 0.05 * Math.abs(Math.sin(F.s * 3.6 + i)); _q.setFromAxisAngle(UP, p.yaw + 0.05 * Math.sin(F.s * 3.6 + i)); const z = [1, 1.18, 1.03, 1.02, 0.98, 0.92][i % 6]; F.men.setMatrixAt(i, _m.compose(_v, _q, _s.set(z, z, z))); } F.men.instanceMatrix.needsUpdate = true;
    if (F.dog) { const a = F.s - F.n * 1.9 - 1.5, p = W.point(a); _v.set(p.x + Math.cos(p.yaw) * 0.6, 0, p.z - Math.sin(p.yaw) * 0.6); this.g.onGround(_v); _q.setFromAxisAngle(UP, p.yaw); F.dog.setMatrixAt(0, _m.compose(_v, _q, _s.set(1.1, 1.1, 1.1))); F.dog.instanceMatrix.needsUpdate = true; }
  }

  // ================================================================ people who go somewhere
  going(dt) {
    for (const x of this.G.list) {
      x.t += dt; if (x.t < (x.wait_s || 0)) continue; const n = x.n && !x.n.gone ? x.n : (x.n = this.one(x.who)); if (!n || x.done) continue; if (!x.pts) { x.pts = [].concat(x.to).map((l) => this.loc(l)).filter(Boolean); n.path = null; n.ai = (y, hero, s) => { this.goOn(x, n, s); return true; }; }
    }
  }
  goOn(x, n, dt) { const to = x.pts[x.i]; if (!to) { n.speed = 0; return; } if (len2(n.pos, to) < 0.9) { x.i++; if (!x.pts[x.i]) { x.done = true; n.speed = 0; if (x.act && this.g.acting) this.g.acting.perform(n.id, x.act, { loop: true }); } return; } this.sys.step(n, this.g.onGround(to.clone()), dt, x.mps || 1.2, 0); }

  // ================================================================ the cars of the watch
  car() { const m = this.g.c.heroControls && this.g.c.heroControls.mount, c = m && m.driving && m.chariot; return c ? { yaw: c.yaw, speed: Math.abs(c.speed || 0) } : null; }
  hunting(dt, hero) {
    const H = this.H, car = this.car(); if (!car) return; if (H.c.face && !H.faced) { H.faced = true; const p = this.g.locF0 ? this.g.locF0(H.c.face) : null; if (p && Math.abs(car.speed || 0) < 1 && Math.abs(turnBy(Math.atan2(p.x - hero.x, p.z - hero.z), car.yaw)) > 0.5) this.sys.faceHim({ pos: p }); return; }          // (the team looks down the street it has to take)
    if (this.quiet()) return; const p = { x: hero.x, z: hero.z }, last = H.trail[H.trail.length - 1]; if (!last || len2(p, last) > 1.2) { H.s += last ? len2(p, last) : 0; H.trail.push({ ...p, s: H.s }); if (H.trail.length > 260) H.trail.shift(); }
    const who = [].concat(H.c.who || []).map((w) => [w, this.one(w)]).filter(([w, n]) => n && !H.out.has(w)); if (!who.length) return; const hard = { 0: 0.75, 1: 1, 2: 1.25 }[this.hard()] ?? 1;
    if (H.c.friendly) { H.gap += (15 - H.gap) * Math.min(1, dt); H.v = car.speed; } else if (hunt(H, car.speed, dt, hard) && H.c.lost_flag) this.flag(H.c.lost_flag); if (!H.c.friendly && H.gap < 11 && this.t - H.told > 9) { H.told = this.t; this.say('near', 2.2); }
    who.forEach(([w, n], k) => {
      const back = H.s - H.gap - k * 11, stop = H.c.stops && H.c.stops[w]; if (stop && back > stop[0]) { H.out.add(w); if (n.tac) n.tac.carV = 0; n.speed = 0; n.ai = () => { n.speed = 0; return true; }; if (stop[1]) this.talk(stop[1]); this.heap(H, n); try { audio.play('hit_wood', { pos: this.g.sceneOf(n.pos), gain: 1, rate: 0.7 }); audio.play('hit_ground', { pos: this.g.sceneOf(n.pos), gain: 1, delay: 0.12 }); } catch { /* */ } if (this.g.acting) this.g.acting.perform(n.id, 'afraid', { seconds: 3 }); return; }
      const on = (at) => { for (let i = H.trail.length - 1; i >= 0; i--) if (H.trail[i].s <= at) { const a = H.trail[i], b = H.trail[i + 1] || a, u = Math.min(1, (at - a.s) / ((b.s - a.s) || 1)); return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u }; } return null; };
      const q = on(back), o = q && (on(back - 2.5) || q), v = q && on(back + 1.5); if (q) q.yaw = len2(o, v) > 0.5 ? Math.atan2(v.x - o.x, v.z - o.z) : n.yaw;
      n.ai = () => true; if (!q) { n.speed = 0; return; } const jump = len2(n.pos, q); n.tac = n.tac || {}; const at = jump > 45 ? V(q.x, 0, q.z) : n.pos.clone().lerp(V(q.x, n.pos.y, q.z), Math.min(1, dt * 12, Math.max(14, (H.v || 0) * 1.5) * dt / (jump || 1))); this.sys.moveThing(n, this.g.onGround(at)); n.yaw += turnBy(q.yaw, n.yaw) * Math.min(1, dt * 4); n.tac.carV = H.v || 0; n.speed = Math.max(0.06, H.v || 0); n.walkDir = V(Math.sin(n.yaw), 0, Math.cos(n.yaw)); carLook(n, dt);
    });
  }
  // the soft thing one of them drove into: a heap of hay before his horses
  heap(H, n) { if (H.hay) return; const Q = []; for (const [x, y, z, r] of [[0, 0.3, 0, 1.25], [-0.9, 0.15, 0.3, 0.85], [0.95, 0.15, -0.1, 0.9], [0.1, 0.1, 1.0, 0.95]]) part(Q, new THREE.IcosahedronGeometry(r, 1).scale(1.1, 0.72, 1), y > 0.2 ? 0xd2ac58 : 0xbd9747, x, y, z); const m = H.hay = new THREE.Mesh(mergeGeometries(Q), plainMat), f = V(Math.sin(n.yaw), 0, Math.cos(n.yaw)); m.name = 'e10_hay'; m.position.copy(this.g.onGround(n.pos.clone().addScaledVector(f, 3.4))); m.rotation.y = n.yaw; this.g.root.add(m); }
  hard() { const s = typeof document !== 'undefined' && document.body ? document.body.dataset.difficulty || '' : ''; return /easy|katha/i.test(s) ? 0 : /hard|maha/i.test(s) ? 2 : 1; }
  talk(id) { const R = this.g.runner, x = R && R.ctx, v = x && x.conversation && x.conversation(id); if (v && R.dialogue) try { R.dialogue.play(v, x); } catch { /* the story goes on without the line */ } }

  // ================================================================ the wheel
  rolling(dt) {
    const R = this.R, n = this.one(R.who); if (!n || !n.obj) return; if (R.n !== n) { R.n = n; R.mesh = wheelMesh(); R.hold = new THREE.Group(); R.hold.add(R.mesh); n.obj.add(R.hold); R.was = n.pos.clone(); } for (const c of n.obj.children) if (c !== R.hold) c.visible = false;
    const v = len2(n.pos, R.was) / Math.max(dt, 1e-3); R.was.copy(n.pos); R.v = (R.v || 0) + (Math.min(12, v) - (R.v || 0)) * Math.min(1, dt * 6); R.spin += R.v * dt / 0.58; R.t = (R.t || 0) + dt; R.hop = Math.max(0, (R.hop || 0) - dt * 2.4); if (R.v > 2.5 && Math.floor(R.t / 1.3) !== R.k) { R.k = Math.floor(R.t / 1.3); R.hop = 1; try { audio.play('hit_wood', { pos: this.g.sceneOf(n.pos), gain: 0.8, rate: 0.75 + 0.2 * rnd(R.k), ref: 8 }); } catch { /* */ } }
    const slow = Math.max(0, Math.min(1, 1 - R.v / 3)); R.mesh.rotation.x = R.spin; R.hold.rotation.z = 0.1 * Math.sin(R.t * 4.4) * (1 + 2.6 * slow); R.hold.position.y = 0.6 + 0.34 * Math.sin(R.hop * Math.PI) * R.hop; n.rig && n.rig.root && (n.rig.root.visible = false);
  }

  // ================================================================ snow, leaves, lamps
  weather(dt, hero) {
    const S = this.S; if (S) { const n = RQ.phone ? 170 : 340; if (!S.mesh) { S.mesh = points(n, 0.09, 0xffffff, 0.92); S.f = Array.from({ length: n }, (_, i) => [rnd(i) * 26 - 13, rnd(i + 900) * 9, rnd(i + 1800) * 26 - 13, 0.7 + rnd(i + 2700) * 0.8]); S.t = 0; S.mesh.name = 'e10_snow'; this.g.root.add(S.mesh); } S.t += dt; const a = S.mesh.geometry.attributes.position; S.f.forEach(([x, y, z, v], i) => { const w = (q, c) => ((q - c + 13) % 26 + 26) % 26 - 13 + c; a.setXYZ(i, w(x + S.t * 0.9 + 0.4 * Math.sin(S.t + i), hero.x), hero.y - 0.5 + (((y - S.t * v) % 9) + 9) % 9, w(z - S.t * 0.5, hero.z)); }); a.needsUpdate = true; }
    const L = this.L; if (L) { const n = 26; if (!L.mesh) { const at = this.loc(L.c.from); if (!at) { this.L = null; } else { L.at = at; L.mesh = points(n, 0.16, 0xffa24a, 0.95); L.mesh.name = 'e10_leaves'; this.g.root.add(L.mesh); } } if (this.L) { L.t += dt; const a = L.mesh.geometry.attributes.position; for (let i = 0; i < n; i++) { const u = (L.t * (0.12 + 0.06 * rnd(i)) + rnd(i + 50)) % 1, r = u * (5 + 9 * rnd(i + 9)); a.setXYZ(i, L.at.x + r * Math.cos(rnd(i + 3) * 1.6 - 0.3) + 0.4 * Math.sin(L.t * 3 + i), L.at.y + 0.6 + 4.4 * Math.sin(u * Math.PI) * (0.4 + 0.6 * rnd(i + 21)), L.at.z + r * Math.sin(rnd(i + 3) * 1.6 - 0.3) + 0.4 * Math.cos(L.t * 2.3 + i)); } a.needsUpdate = true; } }
    const B = this.B; if (B) {
      const n = 90; if (!B.mesh) { const at = this.loc(B.c.from); if (!at) { this.B = null; return; } B.at = at; B.mesh = points(n, 0.62, 0xff9a3c, 0.9, true); B.mesh.name = 'e10_lamps'; this.g.root.add(B.mesh); } B.t += dt; B.n = Math.min(Math.max(B.n, Math.min(n, B.c.to || 60)), B.n + dt * 1.6);
      const a = B.mesh.geometry.attributes.position; for (let i = 0; i < n; i++) { const d = 2.5 + (rnd(i + 5) ** 1.2) * 34, s = (rnd(i) - 0.5) * (8 + d * 1.3) - B.t * 0.16; a.setXYZ(i, B.at.x + d, 0.76 + 0.02 * Math.sin(B.t * 1.6 + i), B.at.z + s); } a.needsUpdate = true; B.mesh.geometry.setDrawRange(0, Math.round(B.n)); }
  }
  // the drum, the old conch, or his singing: nobody would call it that
  noise(dt) { const N = this.N; N.t -= dt; if (N.t > 0) return; N.t = N.c.every_s || 3; const at = this.g.sceneOf(this.g.heroF0()), p = (n, o) => { try { audio.play(n, { pos: at, ref: 18, prio: 2, ...o }); } catch { /* no sound */ } }; if (N.c.kind === 'conch') { try { audio.ui('start'); } catch { /* no sound */ } } else if (N.c.kind === 'drum') for (const k of [0, 0.26, 0.5]) p('dhol_dagga', { gain: 1.5, rate: 0.62, delay: k }); else for (const [k, r] of [[0, 0.7], [0.4, 0.9], [0.9, 0.62]]) p('crow', { gain: 0.9, rate: r, delay: k }); }
  // he looks to where somebody will come from: once, when the dark is gone
  face(dt, hero) { const F = this.F; F.t += dt; if (F.t > 6) { this.F = null; return; } if (this.quiet() || this.g.camOverride) return; const p = this.loc(F.to); this.F = null; if (p) this.g.state.camYaw = Math.atan2(p.x - hero.x, p.z - hero.z); }
  // his spear and shield lean at the post from the second step on: nothing hangs on his back or at his belt till the mission is over
  bareBack() {
    const g = this.g, h = g.c.heroControls, w = h && h.weapons, r = g.runner, x = r && r.ctx, on = !!(w && w.frames && r.state !== 'idle' && g.def && g.def.id === SEVEN && x && x.stage && x.stage.id !== 'the_gate'); if (!on && !this.bare) return;
    for (const k of ['back', 'waist']) if (w.frames && w.frames[k]) w.frames[k].visible = !on; for (const m of [...(w.bowMeshes || []), ...(w.arrowMeshes || [])]) if (on) m.visible = false; if (!on) w.refresh(); this.bare = on;
  }
  // the snow lies over grass and bushes: neither is drawn while it lies (they come back in the dark between two stages)
  green(on) { if (this.noGreen === !on) return; const top = this.g.root.parent || this.g.root, L = ['green', 'ground_life'].map((n) => top.getObjectByName && top.getObjectByName(n)).filter(Boolean); for (const o of L) o.visible = on; this.noGreen = !on; }
  snowy() { const g = this.g, r = g.runner, s = r && r.state !== 'idle' && g.def && g.def.id === SEVEN && r.ctx && r.ctx.stage; return !!(s && SNOWY.test(s.id)); }
  // the king sits on the wide stone, not before it
  seat() { const s = this.g.runner && this.g.runner.ctx && this.g.runner.ctx.stage, n = s && /^(the_stone|the_hand)$/.test(s.id) && this.one('yudh'), p = n && this.loc('loc_dr_seat'); if (p) { n.pos.set(p.x, p.y + 0.5, p.z); n.path = null; } }
  slow(dt) { const W = this.W; if ((this.g.state.speed || 0) > 3.4) W.t += dt; else W.t = 0; if (W.t > 1.1 && !W.told) { W.told = true; this.say('slowly', 3); this.flag(W.c.flag); } }
  update(dt) {
    this.bareBack(); this.green(!this.snowy()); if (!(dt > 0) || !(this.F || this.N || this.W || this.T || this.G || this.S || this.H || this.R || this.L || this.B)) return; this.t = (this.t || 0) + dt; const hero = this.g.heroF0();
    if (this.F) this.face(dt, hero); if (this.S) this.seat(); if (this.T) this.tracks(dt, hero); if (this.G) this.going(dt); if (this.H) this.hunting(dt, hero); if (this.R) this.rolling(dt); if (this.N) this.noise(dt); if (this.W && !this.quiet()) this.slow(dt); this.weather(dt, hero);
  }
  // where the thumb of a test goes next: on along the feet he sees
  testApi() { const T = this.T, me = this; return { tracks: T ? { id: T.id, s: +(T.s || 0).toFixed(1), L: +T.way.L.toFixed(1), off: +(T.off || 0).toFixed(1), idle: +T.idle.toFixed(1), told: T.told, lit: !!T.lit, front: +T.front.toFixed(1), feet: T.men.filter((f) => f.on).length, paws: T.dog.filter((f) => f.on).length, far: T.far && T.far.s !== null ? +T.far.s.toFixed(1) : null } : null, next: T ? (() => { const p = T.way.point(Math.min(T.way.L, (T.s || 0) + 7)); return { x: p.x, z: p.z }; })() : null, barks: this.barks, flocks: this.flocks, helped: this.helped, hunt: this.H ? { gap: +this.H.gap.toFixed(1), t: +(this.H.t || 0).toFixed(1), out: [...this.H.out] } : null, wheel: this.R ? { v: +(this.R.v || 0).toFixed(1) } : null, lamps: this.B ? Math.round(this.B.n || 0) : 0 }; }
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
