// Under the house of lac (docs/design/26-big-missions.md, 5.5), asked for with plain params of a goal; the C# runtime needs none of
// them, a mission without them pays nothing.  The tunnel itself is a place (lac_tunnel.js); z are its metres, -78 under the hall to 78:
//   tunnel  (any goal)          who is where in it: { "at": -66, "face": 1, "party": [ids], "gap_m": 1.5, "from": -58, "fire": { "from": -77, "mps": 2.4 }, "clods_s": 4 }.
//           The party runs before him in a file, he is the last: the fire is behind him.  "runs": false: they stand and wait.
//           "stand": { id: [x, z, face] } waits at his place; "later": id is not there yet (he is missed, and found by `fallen`).
//   fallen  (talk_to)           one of them lies on the ground behind: { "who": id, "at": -36, "hurt_flag": f }.  The fire comes on while he lies there.
//   beam    (defend)            the great beam comes down on his back: { "at": 26, "lost_flag": f, "low_flag": f }: hold, let go, stay in the gold;
//           while he holds it they pass under it one by one.  Then it falls, and the earth shuts the passage before the fire.
//   dig     (hit_targets)       his blows open the earth before him: { "at": -72, "face": -1, "steps": true, "heard_flag": f, "lost_flag": f }.
//           "spade": a mission: when it was done he has a spade, and each blow opens twice as much.  steps: somebody walks over his head now and then: who strikes then is heard; after HEARD_MAX times the house wakes (lost_flag).
//   sleepers (any goal)         those who sleep in the burning hall, in a row: { "who": [ids], "at": loc, "house": loc, "hole": loc }; fires at its walls, more of them each half minute.
// Cost: the fire 1 draw, the burning hall 3, the clods 2, the beam 1 and the earth 1.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { audio } from '../audio/audio.js';
import { burns } from '../render/burning.js';
import { makeFire } from './big_scenes.js';
import { part, plainMat } from './prop_plain.js';
import { MOVES } from './player/body.js';
import { Strain, Grip, LO } from './set_pieces.js';
import { mid, half, roof, inside, along, END } from './lac_tunnel.js';

export const TUNNEL = 'loc_lac_tunnel';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), P = (d, k) => (d && d.params ? d.params[k] : undefined), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
MOVES.work_lac_beam = { armR: [0.45, 0.5, 0.35, 0.1, 1, -0.25, 1], armL: [-0.45, 0.5, 0.35, -0.1, 1, -0.25, 1], spine: [0, 0.55, 0] };          // (bent under the beam, both hands at it)
const SAY = {
  dig: { en: 'Strike the earth!', hi: 'मिट्टी पर वार करें!' }, steps: { en: 'Steps! Be still!', hi: 'क़दमों की आहट! रुक जाइए!' }, gone: { en: 'He is gone. Dig!', hi: 'वह गया। खोदिए!' }, heard: { en: 'He heard that!', hi: 'उसने सुन लिया!' },
  beam: { en: 'Hold to lift. Let go to breathe. Stay in the gold.', hi: 'दबाकर उठाएँ। छोड़कर साँस लें। सुनहरे में रहें।' }, sinks: { en: 'It sinks! Lift!', hi: 'शहतीर झुक रहा है! उठाइए!' }, slips: { en: 'Too hard! Your foot slips!', hi: 'बहुत ज़ोर! पैर फिसला!' }, lurch: { en: 'The earth slides! Hold!', hi: 'मिट्टी खिसकी! थामे रहिए!' }, through: { en: '{n} of {of} are through', hi: '{of} में से {n} पार' },
  fire: { en: 'The fire is in the tunnel! Run!', hi: 'आग सुरंग में है! भागिए!' }, close: { en: 'The fire is at your back!', hi: 'आग पीठ पर है!' }, down: { en: 'He is down!', hi: 'वह गिर पड़ा!' },
};

// the fires in the hall, by its middle front door place: [east, south, half width, height]; the first burn at once, each next row 14 s later
export const HALL_FIRES = [[[-4.6, -6.6, 0.9, 2.4], [1.5, -16.3, 1.5, 2.6]], [[10.6, -6.4, 1.6, 2.6], [-5.1, -15.6, 0.6, 2.8]], [[3.4, -8.2, 1.2, 2.4], [12.9, -10, 0.5, 2.6]]];
// ---------------------------------------------------------------- the rules, without a picture (preview/test_house_of_lac.mjs)
export const HEARD_MAX = 3, GRACE_S = 0.7, REACH_M = 2.3, HOT_M = 2.2, FILE_MPS = 4.1;
// Somebody walks over the digger's head: `quiet` seconds of peace, `steps` seconds of steps, again and again.  blow(): 'dig' or 'heard'
export class Overhead {
  constructor(quiet = [4, 3, 5, 2.5, 4], steps = 3) { this.q = quiet; this.s = steps; this.t = 0; this.k = 0; this.on = false; this.heard = 0; this.calm = 0; }
  step(dt) { this.t += dt; if (!this.on && this.t >= this.q[this.k % this.q.length]) { this.on = true; this.t = 0; return 'steps'; } if (this.on && this.t >= this.s) { this.on = false; this.t = 0; this.k++; return 'gone'; } return null; }
  blow() { if (this.on && this.t > GRACE_S) { this.heard++; this.t = Math.max(GRACE_S + 0.01, this.t - 1.5); return 'heard'; } return 'dig'; }          // (a blow that was under way when the steps came is forgiven; who is heard waits longer)
}
// how fast the fire comes: hard on their heels when they run, never far behind, and slow while one lies on the ground
export function fireSpeed(gap, mps, lies) { return lies ? (gap > 5 ? mps * 0.45 : 0.3) : gap > 16 ? mps * 2.4 : gap > 9 ? mps * 1.4 : gap > 4 ? mps : mps * 0.7; }
// where the k-th of the file wants to be when the hero is at z: before him, a step and a half apart, up to `end`, and never closer than a step to him
// who goes before (`ahead`: his place; at the last wall all six stood in one spot, two and two inside each other)
export const FILE_NEAR = 0.95, fileAt = (k, hero, end, gap = 1.5, ahead = Infinity) => Math.min(end, ahead - FILE_NEAR, hero + 2.6 + k * gap);
// on which side of the passage: left and right by turns; before the last wall close to the walls, so that he can go between them to the earth
export const fileSide = (k, z) => (k % 2 ? 1 : -1) * (0.34 + 0.6 * Math.min(1, Math.max(0, (z - 58) / 4)));

export class HouseOfLac {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.T = this.D = this.B = this.F = this.L = null; this.old = []; this.grip = null; this.clods = null; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => this.end(e.objectiveId)); for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped']) b.on(k, () => this.clear()); b.on('StageStarted', () => this.stage());
  }
  say(k, s = 2, v = {}) { const w = SAY[k], t = w[this.g.hud.lang] || w.en; this.g.hud.toast(Object.entries(v).reduce((x, [a, b]) => x.replace(`{${a}}`, b), t), s); }
  words(k) { return SAY[k][this.g.hud.lang] || SAY[k].en; }
  shake(k = 0.12) { const f = this.g.feel; if (f && f.shake) f.shake(k); }
  flag(f) { if (f && this.sys.ctx) this.sys.ctx.setFlag(f, true); }
  live(id) { const T = this.g.runner && this.g.runner.tracker; return T ? T.active.find((o) => o.def.id === id && o.state === 'active') : null; }
  lost() { const r = this.g.runner, c = this.sys.ctx; return r && r.log && c ? Math.min(2, r.log.failsAt(c.def.id, c.checkpointStage ?? c.def.start_stage)) : 0; }
  // the frame of the tunnel: at(x, z) in the mission's metres, and back
  frame() { const o = this.g.locF0(TUNNEL), l = this.g.locs.get(TUNNEL); if (!o || !l) return null; const a = (l.set_turn || 0) * Math.PI / 180, L = this.g.places && this.g.places.live.get(TUNNEL); return { o: L ? L.group.position : o, a, c: Math.cos(a), s: Math.sin(a), built: !!L }; }
  at(x, z, y = 0) { const F = this.f; return V(F.o.x + x * F.c + z * F.s, F.o.y + y, F.o.z + z * F.c - x * F.s); }
  local(p) { const F = this.f, a = p.x - F.o.x, b = p.z - F.o.z; return { x: a * F.c - b * F.s, z: b * F.c + a * F.s }; }
  yaw(face, z = 0) { const [dx, dz] = along(z); return this.f.a + Math.atan2(dx * face, dz * face); }
  // is he in the passage now
  get here() { if (!this.f || !this.on) return false; const q = this.local(this.g.heroF0()); return Math.abs(q.z) < END + 2 && Math.abs(q.x) < 6; }

  // ---------------------------------------------------------------- goals begin and end
  begin(d) {
    if (!d || !d.params) return; const p = d.params; if (!p.tunnel && !p.beam && !p.dig && !p.fallen && !p.sleepers) return;
    if (p.tunnel) { const c = p.tunnel, was = this.T; this.T = { id: d.id, c, fresh: c.at !== undefined, men: was && !c.party ? was.men : [], ids: c.party || (was && was.ids) || [], z: was && !c.party ? was.z : new Map(), end: c.end ?? END - 5, runs: c.runs !== false, wait: 0.2, t: 0 }; if (c.fire) this.kindle(c.fire); }
    if (p.fallen) this.F = { id: d.id, c: p.fallen, t: 0, down: false }; if (p.dig) this.D = { id: d.id, c: p.dig, fresh: true, n: 0, need: d.count || 5, O: p.dig.steps ? new Overhead() : null, last: undefined, dust: 0 };
    if (p.beam) this.B = { id: d.id, c: p.beam, S: new Strain(this.lost()), gone: 0, fall: 0, fresh: true, over: false, sayT: 0 }; if (p.sleepers) { if (this.L) { this.L.id = d.id; this.L.c = { ...this.L.c, ...p.sleepers }; } else this.L = { id: d.id, c: p.sleepers, t: 0, fires: [], hotT: 0 }; }          // (the next goal in the same hall: its fires burn on)
    this.on = true;
  }
  end(id) {
    if (this.F && this.F.id === id) { const n = this.F.n; if (n) { n.lies = false; if (this.g.acting) this.g.acting.perform(n.id, 'idle', { seconds: 0.2 }); } this.F = null; }
    if (this.D && this.D.id === id) { this.D.over = true; if (this.D.face) this.old.push(this.D.face); this.D = null; } if (this.B && this.B.id === id && !this.B.over) this.letGo(); 
  }
  // a new part of the story: what the last one left goes, and nobody is held here any more
  stage() { this.free(); this.quench(); this.dropBeam(); this.dropClods(); this.dropHall(); for (const o of this.old) this.gone(o); this.old = []; if (this.D && this.D.face) this.gone(this.D.face); this.T = this.D = this.F = this.L = null; this.on = false; }
  clear() { this.stage(); }
  free() { if (this.T) for (const n of this.T.men) if (n.lac) { if (n.obj) n.obj.visible = true; n.ai = null; n.lac = false; n.lies = false; n.speed = 0; } }
  gone(o) { this.g.root.remove(o); o.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); }

  update(dt) {
    if (!(dt > 0) || !this.on) return; this.f = this.frame(); if (!this.f) return; const g = this.g, playing = !g.cine && g.runner && g.runner.state === 'stage' && !(this.sys.dark && this.sys.dark.scene);
    if (this.L) this.hall(dt, playing); if (this.T) this.party(dt, playing); if (this.D) this.digging(dt, playing); if (this.B) this.bearing(dt, playing); if (this.F) this.fallen(dt, playing); if (this.fire) this.burnOn(dt, playing); if (this.T && this.T.c.clods_s) this.clodsOn(dt, playing);
  }
  hero(z, face, x = 0) { const p = this.g.onGround(this.at(mid(z) + x, z)), y = this.yaw(face, z); this.sys.putHero(p, y, V(1, 0, 0)); this.g.state.camYaw = y; this.g.state.camPitch = -0.1; }

  // ---------------------------------------------------------------- the file before him
  party(dt, playing) {
    const T = this.T, g = this.g; if (!this.f.built) return;
    if (T.fresh) { T.fresh = false; this.hero(T.c.at, T.c.face || 1, T.c.x || 0); }
    if (T.men.length < T.ids.length) for (const id of T.ids) { const n = this.sys.entities(id)[0]; if (!n || T.men.includes(n) || !n.pos) continue; const k = T.ids.indexOf(id), z = T.c.from !== undefined ? T.c.from + (T.ids.length - 1 - k) * (T.c.gap_m || 1.5) : fileAt(k, T.c.at || 0, T.end, T.c.gap_m); T.men.push(n); T.z.set(n.id, clamp(z, -END + 4, T.end)); n.path = null; n.task = null; n.lac = true; n.ai = (m, hero, s) => this.walk(m, s); }
    for (const [id, [x, z, face]] of Object.entries(T.c.stand || {})) { const n = this.sys.entities(id)[0]; if (!n || !n.pos || n.lac) continue; n.lac = true; n.path = null; n.task = null; T.men.push(n); const p = g.onGround(this.at(mid(z) + x, z)), look = this.at(mid(z + 4 * face), z + 4 * face); this.sys.moveThing(n, p); n.ai = () => { n.speed = 0; n.faceTarget = look; return true; }; }
    if (T.c.later) { const n = this.sys.entities(T.c.later)[0]; if (n && n.obj && !T.ids.includes(T.c.later)) { n.ai = () => { n.speed = 0; return true; }; n.lac = true; n.task = null; if (!T.men.includes(n)) { T.men.push(n); this.sys.moveThing(n, g.onGround(this.at(9, -36))); } n.obj.visible = false; } }
    if (playing) T.t += dt;
  }
  walk(n, dt) {
    const T = this.T; if (!T || !this.f || !n.lac) return false; const g = this.g, z0 = T.z.get(n.id); let k = T.ids.indexOf(n.localId); if (k < 0) k = T.men.indexOf(n);
    const still = !T.runs || g.cine || n.lies || T.wait > 0; if (T.wait > 0 && k === 0) T.wait -= dt; const h = this.local(g.heroF0()), want = still ? z0 : (T.beamed ? T.to.get(n.id) ?? z0 : fileAt(T.ids.length - 1 - k, h.z, this.block(z0), T.c.gap_m, this.ahead(k, z0)));
    const dz = clamp(want - z0, 0, (want - z0 > 4 ? FILE_MPS * 1.2 : FILE_MPS) * dt), z = z0 + dz; T.z.set(n.id, z); const side = fileSide(k, z), x = inside(mid(z) + side + (T.beamed && z < T.beamed + 2.5 && z > T.beamed - 2.5 ? -side : 0), z), p = g.onGround(this.at(x, z));
    this.sys.moveThing(n, p); n.speed = dt > 0 ? dz / dt : 0; const run = n.speed > 0.2; n.walkDir = run ? this.at(mid(z + 0.5), z + 0.5).sub(this.at(mid(z), z)).setY(0).normalize() : n.walkDir; n.faceTarget = run ? this.at(mid(z + 3), z + 3) : T.face || g.heroF0(); return true;
  }
  // the place of him who goes next before the k-th
  ahead(k, z0) { const T = this.T, m = k > 0 && T.men.find((o) => o.localId === T.ids[k - 1] && !o.lies), z = m ? T.z.get(m.id) : undefined; return z !== undefined && z >= z0 ? z : Infinity; }
  // nobody runs past one who lies there, nor past the beam
  block(z) { const F = this.F; return F && F.down && z < F.z ? F.z - 1.1 : this.T.end; }

  // one of them stumbles
  fallen(dt, playing) {
    const F = this.F, T = this.T; if (!T || !playing) return; const n = F.n || (F.n = this.sys.entities(F.c.who)[0]); if (!n) return; F.t += dt;
    if (!F.down) { F.down = true; F.z = F.c.at ?? T.z.get(n.id); T.z.set(n.id, F.z); if (!T.ids.includes(F.c.who)) T.ids.push(F.c.who); if (!T.men.includes(n)) T.men.push(n); n.lac = true; n.path = null; n.task = null; if (n.obj) n.obj.visible = true; n.ai = (m, hero, s) => this.walk(m, s); n.lies = true; n.speed = 0; this.say('down', 2); this.shake(); audio.play('hit_wood', { gain: 0.7, rate: 0.7 }); }
    F.pose = (F.pose || 0) - dt; if (F.pose <= 0 && this.g.acting) { F.pose = 6; this.g.acting.perform(n.id, 'kneel', { seconds: 7 }); }
    if (this.fire && this.fire.z > F.z - 1.4 && !F.hurt) { F.hurt = true; this.flag(F.c.hurt_flag); this.say('close', 2); }
  }

  // ---------------------------------------------------------------- the fire behind them
  kindle(c) { if (this.fire) { this.fire.mps = c.mps || this.fire.mps; this.fire.stop = c.stop ?? this.fire.stop; return; }
    const f = makeFire([[0, 0.05, 0, 1.25, 1.1, 1.7, 3], [0, 0.5, -1.5, 1.1, 1.2, 1.9, 2], [0, 1.6, 0.6, 1.1, 1.4, 0.7, 1.2]], { flames: 58, smoke: 12, sparks: 26, rise: 2.4, seed: 9, glow: [[0, 1.5, 6]], power: 0.9 }); burns(f, 'fire', 1.2); this.g.root.add(f);
    this.fire = { o: f, z: c.from ?? -77, mps: c.mps || 2.4, stop: c.stop ?? 999, hurtT: 0, out: 0 }; this.say('fire', 2.6); }
  burnOn(dt, playing) {
    const X = this.fire, g = this.g, h = this.local(g.heroF0()), T = this.T; if (X.out) { X.out += dt; X.o.material.uniforms.power.value = Math.max(0, 0.9 - X.out * 0.9); if (X.out > 1.2) this.quench(); return; }
    const lies = !!(this.F && this.F.down); if (playing && T && T.wait <= 0 && T.t > 0.6) X.z = Math.min(lies ? this.F.z - 1.6 + (this.F.hurt ? 0 : 0.4) : X.stop, X.z + fireSpeed(h.z - X.z, X.mps, lies) * dt); X.o.position.copy(this.at(mid(X.z), X.z, 0.02)); X.o.rotation.y = this.yaw(1, X.z);
    const near = h.z - X.z; X.hurtT -= dt; if (playing && near < HOT_M && near > -6 && Math.abs(h.x - mid(h.z)) < 3.5) { this.sys.hurtHero(15 * dt); if (X.hurtT <= 0) { X.hurtT = 2.5; this.say('close', 1.4); this.shake(0.06); } }
  }
  quench() { const X = this.fire; if (X) { this.fire = null; this.gone(X.o); } }

  // ---------------------------------------------------------------- earth from the roof: a trickle first, a second later the clod
  clodsOn(dt, playing) {
    const T = this.T, g = this.g; if (!this.clods) { const Q = [], R = Math.random; for (let i = 0; i < 7; i++) part(Q, new THREE.DodecahedronGeometry(0.13 + R() * 0.13, 0), i % 2 ? 0x7d6044 : 0x604832, (R() - 0.5) * 0.8, 0.12 + R() * 0.3, (R() - 0.5) * 0.8, R() * 3, R() * 3); const lump = new THREE.Mesh(mergeGeometries(Q, false), plainMat), ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.86, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb14a, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); lump.visible = ring.visible = false; g.root.add(lump, ring); this.clods = { lump, ring, wait: 2.5, t: -1 }; }
    const C = this.clods; if (!playing || !this.live(T.id)) { C.ring.visible = false; return; } const h = this.local(g.heroF0());
    if (C.t < 0) { C.wait -= dt; if (C.wait <= 0 && (g.state.speed || 0) > 1.5) { C.wait = T.c.clods_s * (0.8 + Math.random() * 0.4); const z = h.z + Math.min(5.5, (g.state.speed || 3) * 1.25), s = h.x - mid(h.z); C.z = z; C.x = inside(mid(z) + clamp(s, -0.7, 0.7), z, 0.6); C.t = 0; C.hit = false; const p = g.onGround(this.at(C.x, z)); C.ring.position.copy(p).add(V(0, 0.05, 0)); C.lump.position.copy(p); C.ring.visible = true; audio.play('winnow', { gain: 0.5, rate: 0.6 }); } return; }
    C.t += dt; C.ring.material.opacity = 0.5 + 0.4 * Math.sin(C.t * 16); const fall = (C.t - 1.05) / 0.28; if (fall > 0) { C.lump.visible = true; C.lump.position.y = C.ring.position.y + (roof(C.z) - 0.2) * Math.max(0, 1 - fall * fall); if (fall >= 1 && !C.hit) { C.hit = true; C.ring.visible = false; audio.play('hit_wood', { gain: 0.8, rate: 0.55 }); this.shake(0.06); if (Math.hypot(h.x - C.x, h.z - C.z) < 0.95) { this.sys.hurtHero(9); const M = g.c.heroControls && g.c.heroControls.melee; if (M) M.flinch = Math.max(M.flinch || 0, 0.45); } } }
    if (C.t > 2.6) { C.t = -1; C.lump.visible = false; }
  }
  dropClods() { if (this.clods) { this.gone(this.clods.lump); this.gone(this.clods.ring); this.clods = null; } }

  // ---------------------------------------------------------------- the beam on his back
  bearing(dt, playing) {
    const B = this.B, g = this.g, T = this.T, S = B.S, z = B.c.at; if (!this.f.built) return;
    if (B.fresh) {
      B.fresh = false; const Q = []; part(Q, new THREE.CylinderGeometry(0.17, 0.19, half(z) * 2 - 0.1, 9).rotateZ(Math.PI / 2), 0x5a3c22, 0, 0, 0); for (const k of [-1, 0, 1]) part(Q, new THREE.BoxGeometry(half(z) * 2 - 0.4, 0.09, 0.34), 0x6b4a2c, 0, 0.23 + 0.02 * (k + 1), k * 0.42, 0.06 * k); for (let i = 0; i < 26; i++) { const a = Math.sin(i * 12.9) * 43758.5, b = Math.sin(i * 78.2) * 12543.1, u = a - Math.floor(a), v = b - Math.floor(b); part(Q, new THREE.DodecahedronGeometry(0.2 + 0.22 * u, 0), i % 3 ? 0x7d6044 : 0x5f4a36, (u - 0.5) * (half(z) * 2 - 0.5), 0.45 + v * 0.75, (v - 0.5) * 1.3, i, i * 2); }
      const o = new THREE.Mesh(mergeGeometries(Q, false), plainMat); o.name = 'fallen_beam'; o.castShadow = true; o.rotation.y = this.yaw(1, z); g.root.add(o); B.o = o; this.hero(z, -1); g.state.camPitch = 0.02; audio.play('hit_wood', { gain: 1, rate: 0.5 }); this.shake(0.2); if (!this.grip) this.grip = new Grip(g); this.grip.show(S, this.words('beam')); if (T) { T.beamed = z; T.to = new Map(); T.runs = true; T.end = END; } }
    const o = this.live(B.id), at = g.state;
    if (playing && o && !B.over) {
      const p = this.at(mid(z), z), h = g.heroF0(), k = Math.min(1, dt * 6); at.pos.x += (p.x - h.x) * k; at.pos.z += (p.z - h.z) * k; at.speed = 0; at.yaw = this.yaw(-1, z); let y = at.yaw + 0.42 - at.camYaw; y = Math.atan2(Math.sin(y), Math.cos(y)); at.camYaw += y * Math.min(1, dt * 3); at.camPitch += (0.02 - at.camPitch) * Math.min(1, dt * 3);
      S.held = this.grip.held(); const said = S.step(dt); B.sayT -= dt; if (said) { this.say(said, 1.5); audio.play(said === 'lurch' ? 'hit_wood' : 'winnow', { gain: 0.8, rate: 0.6 }); this.shake(0.1); } else if (S.sag > 0.45 && S.v < LO && B.sayT <= 0) { B.sayT = 3.5; this.say('sinks', 1.4); audio.play('hit_wood', { gain: 0.5, rate: 0.6 }); }
      if (S.sag > 0.8 && !B.low) { B.low = true; this.flag(B.c.low_flag); }
      const n = T ? T.ids.length : 0, need = o.durationS || 28; while (T && B.gone < n && (o.held || 0) > need * (B.gone + 0.35) / (n + 0.2)) { const m = this.sys.entities(T.ids[B.gone])[0]; if (m) T.to.set(m.id, z + 9 + (n - B.gone) * 1.4); B.gone++; this.say('through', 1.5, { n: B.gone, of: n }); }          // (the one nearest to the beam first)
      B.pose = (B.pose || 0) - dt; if (B.pose <= 0 && g.c.heroControls.heroGesture) { B.pose = 0.9; g.c.heroControls.heroGesture('work_lac_beam', 1.4); }
      if (S.sag >= 1 && !B.fall) { B.fall = 0.01; this.grip.hide(); audio.play('hit_wood', { gain: 1, rate: 0.4 }); this.shake(0.25); this.sys.hurtHero(20); }
      this.grip.draw();
    }
    if (B.fall) { B.fall += dt; if (B.fall > 0.9 && !B.told) { B.told = true; this.flag(B.c.lost_flag); } if (this.B !== B) return; }
    const sag = B.fall ? Math.min(1.7, 1 + B.fall * 2) : B.over ? Math.min(2.2, 0.2 + (B.over += dt * 3)) : S.sag; B.shown = B.shown === undefined ? 0 : B.shown + (sag - B.shown) * Math.min(1, dt * (B.fall || B.over ? 9 : 4)); const jig = playing && !B.over ? Math.sin(performance.now() / 45) * 0.006 * (1 + S.v) : 0;
    B.o.position.copy(this.at(mid(z), z, Math.max(0.2, 1.62 - B.shown * 0.62) + jig));
  }
  letGo() {
    const B = this.B, T = this.T; if (!B) return; B.over = 0.01; if (this.grip) this.grip.hide(); if (this.fire) this.fire.out = 0.01; audio.play('hit_wood', { gain: 1, rate: 0.45 }); this.shake(0.3); if (!this.f) return;
    this.hero(B.c.at + 2.4, 1); if (T) for (const [i, n] of T.men.entries()) if (!T.to.has(n.id)) T.to.set(n.id, B.c.at + 6 + i * 1.3);
  }
  dropBeam() { const B = this.B; if (!B) return; this.B = null; if (this.grip) this.grip.hide(); if (B.o) this.gone(B.o); }

  // ---------------------------------------------------------------- the wall of earth
  digging(dt, playing) {
    const D = this.D, g = this.g, z = D.c.at, face = D.c.face || 1; if (!this.f.built) return;
    if (!D.face) { const Q = [], w = half(z + face * 2.2), H = roof(z + face * 2.2); for (let i = 0; i < 34; i++) { const a = Math.sin(i * 12.9 + 2) * 43758.5, b = Math.sin(i * 78.2 + 1) * 12543.1, u = a - Math.floor(a), v = b - Math.floor(b); part(Q, new THREE.DodecahedronGeometry(0.3 + 0.3 * u, 0), i % 3 ? 0x7d6044 : 0x6a5138, (u - 0.5) * w * 1.9, v * H, (Math.sin(i * 5) * 0.35), i, i * 2); }
      const o = new THREE.Mesh(mergeGeometries(Q, false), plainMat); o.name = 'last_earth'; const q = z + face * 2.2; o.position.copy(this.at(mid(q), q)); o.rotation.y = this.yaw(1, q); g.root.add(o); D.face = o; if (!D.c.steps) this.say('dig', 2); }
    const o = this.live(D.id); if (!o) return; o.note = this.noteOf(D);
    const s = Math.max(0.35, 1 - 0.6 * D.n / D.need); D.sh = (D.sh || 1) + (s - (D.sh || 1)) * Math.min(1, dt * 6); D.face.scale.set(1, D.sh, 1); D.face.position.y = this.f.o.y - (1 - D.sh) * 0.4;
    if (!playing) return;
    if (D.O) { const e = D.O.step(dt); if (e) { this.say(e, e === 'steps' ? 2.2 : 1.6); D.tap = 0; } if (D.O.on) { D.tap -= dt; if (D.tap <= 0) { D.tap = 0.55; audio.play('hit_wood', { gain: 0.35, rate: 0.75 }); } } }
    const M = g.c.heroControls && g.c.heroControls.melee, at = (M && M.struck) || null; if (D.last === undefined) D.last = at; if (at === D.last) return; D.last = at; if (!D.auto) this.blow(D);
  }
  // (the robot of the tests runs two seconds a picture, and a blow falls once a picture: his blow falls as he gives it)
  hit() { const D = this.D; if (!D) return; D.auto = true; this.blow(D); }
  noteOf(D) { const still = D.O && D.O.on; return still ? { en: 'Be still!', hi: 'रुकिए!', way: true } : { en: `${Math.min(D.n, D.need)} / ${D.need}`, hi: `${Math.min(D.n, D.need)} / ${D.need}`, way: true }; }
  blow(D) {
    const g = this.g, h = this.local(g.heroF0()), z = D.c.at + (D.c.face || 1) * 2.2, y = g.state.yaw - this.yaw(D.c.face || 1, z), turned = Math.cos(y); if (Math.abs(z - h.z) > REACH_M + 0.6 || turned < 0.35) return false;
    if (D.O && D.O.blow() === 'heard') { this.say('heard', 1.8); this.shake(0.05); this.flag(D.c.heard_flag); audio.play('hit_wood', { gain: 1, rate: 0.6 }); if (D.O.heard >= HEARD_MAX) this.flag(D.c.lost_flag); return true; }
    const k = D.c.spade && this.sys.ctx && this.sys.ctx.eval({ type: 'mission_passed', mission: D.c.spade }) ? 2 : 1; D.n += k; audio.play('hit_wood', { gain: 0.9, rate: 0.5 + 0.05 * (D.n % 3) }); this.shake(0.08); for (let i = 0; i < k; i++) this.g.bus.emit('TargetHit', { target: 'obj_last_earth', entityId: 'obj_last_earth' }); return true;
  }

  // ---------------------------------------------------------------- the burning hall, and those who sleep in it
  hall(dt, playing) {
    const L = this.L, g = this.g, at = g.locF0(L.c.at), o = g.locF0(L.c.house); if (!at || !o) return; L.men = L.men || [];
    for (const [i, id] of (L.c.who || []).entries()) { const n = this.sys.entities(id)[0]; if (!n || !n.pos || L.men.includes(n)) continue; L.men.push(n); n.path = null; n.task = 'sleep'; n.lac = n.lies = true; const p = g.onGround(at.clone().add(V(i ? 0.5 + i * 0.86 : 0, 0, i ? 0.25 * (i % 2) : 0))), look = p.clone().add(V(0.4, 0, 6)); this.sys.moveThing(n, p); n.ai = () => { n.speed = 0; n.faceTarget = look; return true; }; if (g.acting) g.acting.perform(n.id, 'sleep', { seconds: 600 }); }
    if (!L.built) {
      L.built = true; for (const [k, S] of HALL_FIRES.entries()) { const f = makeFire(S.map(([x, z, w, h]) => [x, 0.1, z, w, 0.5, h, w]), { flames: 34, smoke: 9, sparks: 16, rise: 3.4, seed: 21 + k, glow: S.map(([x, z]) => [x, z, 5]), power: 0.02 }); f.position.copy(g.onGround(o.clone())); g.root.add(f); for (const [x, z] of S) { const b = new THREE.Object3D(); b.position.set(x, 0.6, z); f.add(b); if (k < 2) burns(b, 'fire'); } L.fires.push({ f, S, from: k * 14, k: 0.02 }); }
      const h = g.locF0(L.c.hole); if (h) { const Q = []; part(Q, new THREE.CircleGeometry(0.75, 18).rotateX(-Math.PI / 2), 0x050302, 0, 0.09, 0); for (let i = 0; i < 9; i++) { const a = i * 0.7; part(Q, new THREE.DodecahedronGeometry(0.13, 0), 0x6a5138, Math.sin(a) * 0.86, 0.1, Math.cos(a) * 0.86, a, a * 2); } for (const k of [-0.24, 0.24]) part(Q, new THREE.CylinderGeometry(0.04, 0.045, 1.3, 6), 0x6b4a2c, k, 0.45, -0.52, -0.2); for (const y of [0.35, 0.75]) part(Q, new THREE.CylinderGeometry(0.028, 0.028, 0.5, 5).rotateZ(Math.PI / 2), 0x6b4a2c, 0, y, -0.55); part(Q, new THREE.BoxGeometry(1.5, 0.05, 0.9), 0x8a6a44, 1.5, 0.1, 0.4, 0, 0.5); L.hole = new THREE.Mesh(mergeGeometries(Q, false), plainMat); L.hole.position.copy(g.onGround(h)); g.root.add(L.hole);
        if (L.c.pit) { L.pit = makeFire([[0, 0.1, 0, 0.9, 0.7, 1.7, 1]], { flames: 16, smoke: 6, sparks: 8, rise: 3, seed: 77, glow: [[0, 0, 4]], power: 0.6 }); L.pit.position.copy(L.hole.position); L.pitK = 0.6; g.root.add(L.pit); } }
    }
    if (playing) L.t += dt; const h = g.heroF0(); let hot = false; for (const F of L.fires) { const on = L.t >= F.from || F.from === 0; F.k += clamp((on ? 0.95 : 0.02) - F.k, -dt, dt * 0.3); F.f.material.uniforms.power.value = F.k; if (F.k > 0.5) for (const [x, z, w] of F.S) if (Math.abs(h.x - o.x - x) < w + 0.7 && Math.abs(h.z - o.z - z) < 1.3) hot = true; }
    if (L.pit) { const d = this.live(L.c.pit.goal), left = d ? 1 - (d.n || 0) / L.c.pit.need : L.pitted ? 0 : 0.6; if (d) L.pitted = true; L.pitK += clamp(left - L.pitK, -dt * 1.6, dt * 0.5); L.pit.material.uniforms.power.value = Math.max(0, L.pitK); L.pit.visible = L.pitK > 0.02; if (L.pitK > 0.4 && Math.hypot(h.x - L.pit.position.x, h.z - L.pit.position.z) < 1.1) hot = true; }
    L.hotT -= dt; if (hot && playing) { this.sys.hurtHero(12 * dt); if (L.hotT <= 0) { L.hotT = 2.5; this.shake(0.05); } }
  }
  dropHall() { const L = this.L; if (!L) return; this.L = null; for (const F of L.fires) this.gone(F.f); if (L.pit) this.gone(L.pit); if (L.hole) this.gone(L.hole); for (const n of L.men || []) { n.ai = null; n.lac = n.lies = false; } }

  // ---------------------------------------------------------------- the robot of the tests: straight on in the passage, beside a clod, and his blows (autopilot.js)
  // the next point of his way there, or null when he is not in the passage
  way(p) {
    if (!this.here) return null; const h = this.local(this.g.heroF0()), q = this.local(p); if (Math.abs(q.z) > END + 1 || Math.abs(q.x) > 6) return null; const dz = q.z - h.z, z = h.z + clamp(dz, -1.2, 1.2), C = this.clods; let x = Math.abs(dz) < 1.4 ? q.x : mid(z) + 0.2;
    if (C && C.t >= 0.35 && C.t < 1.5 && C.z > h.z - 0.6 && C.z < h.z + 4) x = C.x > mid(C.z) ? C.x - 1.15 : C.x + 1.15; return this.at(inside(x, z), z);
  }
  robot(o) {
    const D = this.D; if (!D || D.id !== o.def.id || !this.f) return null; const z = D.c.at + (D.c.face || 1) * 0.7, p = this.at(mid(z), z); return { to: p, yaw: this.yaw(D.c.face || 1, z), strike: !(D.O && (D.O.on || D.O.t > D.O.q[D.O.k % D.O.q.length] - 0.5)) };
  }
  get mark() { return null; }
}
