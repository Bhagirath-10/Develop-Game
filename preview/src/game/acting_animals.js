// The animals of the missions (acting.js becomeAnimal, a rider on an elephant): the animal's own model in place of a
// body, alone or as a herd, a pack, a line or a flock, with the clip that fits its pace (each clip knows its speed), a
// trumpet, a howl, a peck now and then, birds that take off when the player comes near, and a beast that falls when it
// is killed.  The models come from the town's animals (life.js NearAnimals.need(id)); an older build without one of
// them gets a near stand-in (OLD), and when there is nothing at all the caller keeps the man.
// Phone first: a few of a herd, the light model for all but the first and nearest, no step out of sight.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { gltfLoader } from '../gltf.js';
import { animalView } from '../render/crowd.js';
import { RQ } from '../render/quality.js';
import { ROW_M } from './set_down.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), clamp = THREE.MathUtils.clamp;
const BIG = /^elephant/, BIRD = /^(vulture|crow)$/;
const OLD = { chital: 'calf', chital_doe: 'calf', donkey: 'calf', jackal: 'dog', vulture: 'chicken', crow: 'chicken', elephant_work: 'elephant', elephant_war: 'elephant' };
// how many of a group are drawn, and how far apart they stand (m, the step of the spiral; big: side by side)
const CAP = { big: [6, 3], bird: [10, 6], other: [9, 4] };                     // [computer, phone]
const GAP = { vulture: 1.15, crow: 0.7, jackal: 1.6, chicken: 0.6, dog: 1.4, goat: 1.3, calf: 1.7, chital: 2.0, chital_doe: 2.0 };
// what it does while it stands: [clip, share of the time]; the first is the usual one
const REST = { cow: ['graze', 'idle'], bullock: ['graze', 'idle'], calf: ['graze', 'idle'], goat: ['graze', 'idle'], horse: ['idle', 'graze'], donkey: ['idle', 'graze'],
  chital: ['graze', 'idle'], chital_doe: ['graze', 'idle'], jackal: ['sniff', 'idle'], dog: ['idle', 'sniff'], chicken: ['peck', 'idle'], vulture: ['peck', 'idle'], crow: ['peck', 'idle', 'hop'] };
const GAITS = ['walk', 'trot', 'run', 'charge'];
const ONCE = new Set(['trumpet', 'howl', 'takeoff']);
const SPEED = { walk: 1.2, trot: 2.8, run: 6.5, charge: 5.6, fly: 10, glide: 10, hop: 1.1 };       // for a file with no speed table

const loadGlb = (url) => new Promise((ok, fail) => gltfLoader().load(url, ok, undefined, fail));
const other = new Map();
async function source(g, id) {
  const A = g.world.animals;
  for (let k = id; k; k = OLD[k]) {
    const have = A && ((A.src && A.src.get(k)) || (A.need && await A.need(k)));
    if (have) return { id: k, g: have.g, clips: have.clips || {} };
    if (A && A.list && A.list.size) continue;                                   // the build has a list and this one is not on it
    if (!other.has(k)) other.set(k, loadGlb(`${g.c.base}animals/${k}.glb`).then((s) => ({ id: k, g: s, clips: {} })).catch(() => { other.delete(k); return null; }));
    const s = await other.get(k); if (s) return s;
  }
  return null;
}

// a white coat out of a dark one: the same hair and shade, light (each picture once)
const coats = new Map();
function whiteCoat(tex) {
  if (coats.has(tex)) return coats.get(tex); let out = tex;
  try {
    const I = tex.image, c = document.createElement('canvas'); c.width = I.width; c.height = I.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(I, 0, 0);
    const D = x.getImageData(0, 0, c.width, c.height), d = D.data; let sum = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && d[i] + d[i + 1] + d[i + 2] > 12) { sum += d[i] + d[i + 1] + d[i + 2]; n++; }
    const mid = sum / Math.max(1, n); for (let i = 0; i < d.length; i += 4) { const v = Math.min(224, 206 * Math.max(0.35, (d[i] + d[i + 1] + d[i + 2]) / (mid + 1)) ** 0.5); d[i] = v; d[i + 1] = v * 0.965; d[i + 2] = v * 0.89; }
    x.putImageData(D, 0, 0); out = tex.clone(); out.source = new THREE.Source(c); out.needsUpdate = true;
  } catch { /* the picture cannot be read: the dark coat */ }
  coats.set(tex, out); return out;
}
// What stays dark on a white horse is laid on by its place on the body (metres, as the model stands): the eyes, the nostrils, a
// grey-pink muzzle, the inside of the ears, grey hooves; its lower legs and all that looks down are a little darker, so the sun
// does not take its form.  (In the picture of the brown one these places are hardly darker than the coat.)
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, shaded = new Map();
function whiteShades(geo) {
  if (shaded.has(geo)) return shaded.get(geo); const g = geo.clone(), P = g.attributes.position, N = g.attributes.normal, C = new Float32Array(P.count * 3), mix = (c, to, k) => { for (let j = 0; j < 3; j++) c[j] += (to[j] - c[j]) * k; };
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), form = (0.5 + 0.5 * step(-0.9, 0.7, N.getY(i))) * (0.72 + 0.28 * step(0.15, 0.75, y)), c = [form, form * 0.98, form * 0.95];
    mix(c, [0.3, 0.23, 0.22], 0.9 * step(0.17, 0.05, Math.hypot(y - 1.36, z - 1.28))); if (y > 1.93 && N.getZ(i) > 0.3) mix(c, [0.34, 0.26, 0.24], 0.8);
    mix(c, [0.13, 0.12, 0.11], step(0.12, 0.085, y)); if (Math.hypot(y - 1.378, z - 1.27) < 0.016) mix(c, [0.05, 0.04, 0.04], 1); if (Math.hypot(y - 1.766, z - 1.0775) < 0.024 && Math.abs(x) > 0.03) mix(c, [0.02, 0.014, 0.01], 1);
    C.set(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); shaded.set(geo, g); return g;
}

export function whiten(c) { const skin = !/hair/.test([].concat(c.material)[0].name), w = (x) => { const m = x.clone(); if (x.map) m.map = whiteCoat(x.map); if (skin) m.vertexColors = true; return m; }; if (skin) c.geometry = whiteShades(c.geometry); c.material = Array.isArray(c.material) ? c.material.map(w) : w(c.material); }

const live = new Set();                                                          // herds in the world (their skeletons are given back when they leave)
export function animalCount(id, want) { const c = CAP[BIG.test(id) ? 'big' : BIRD.test(id) ? 'bird' : 'other']; return Math.max(1, Math.min(want || 1, c[RQ.phone ? 1 : 0])); }

export class Herd {
  // o: { id, count, line, mates: [ids], scale, tint, seat (true: carries a rider, so it stands still under him) }
  constructor(g, n, group, o) {
    this.g = g; this.n = n; this.group = group; this.o = o; this.m = []; this.t = Math.random() * 5; this.height = 1; this.groundAt = null; this.calm = 0; this.cry = 2 + Math.random() * 6;
    this.big = BIG.test(o.id); this.bird = BIRD.test(o.id);
  }
  // true when the models are in; false: there is none
  async load() {
    const { g, o } = this; const ids = [o.id, ...(o.mates || [])];
    const src = (await Promise.all(ids.map((id) => source(g, id)))).filter(Boolean);
    if (!src.length || !src[0]) return false;
    if (this.n.gone) return true;
    const count = animalCount(o.id, o.count);
    for (let i = 0; i < count; i++) this.m.push(this.member(src[i % 4 === 0 ? 0 : i % src.length], i));
    this.height = this.m[0].h; live.add(this);
    return true;
  }
  member(s, i) {
    const o = cloneSkinned(s.g.scene); const lod = [[], []]; const { line, scale = 1, tint, white } = this.o;
    o.traverse((c) => {
      if (!c.isMesh) return;
      c.frustumCulled = false; c.castShadow = !RQ.phone; c.receiveShadow = true; lod[/_LOD1(_\d+)?$/.test(c.name) ? 1 : 0].push(c);
      if (white) whiten(c);
      if (tint) { c.material = Array.isArray(c.material) ? c.material.map((x) => x.clone()) : c.material.clone(); for (const x of [].concat(c.material)) if (x.color) x.color.multiply(new THREE.Color(...tint)); }
    });
    o.updateMatrixWorld(true); for (const c of lod[1]) c.visible = false; for (const c of lod[0]) c.visible = true;
    const box = new THREE.Box3(); for (const c of lod[0]) { if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); box.union(c.geometry.boundingBox.clone().applyMatrix4(c.matrixWorld)); }
    const size = box.getSize(V()); const r = Math.sin(i * 12.9898 + this.n.pos.x) * 43758.5453, rnd = r - Math.floor(r);
    const k = scale * (i ? 0.92 + 0.14 * rnd : 1); o.scale.setScalar(k);
    const mixer = new THREE.AnimationMixer(o); const acts = {};
    for (const c of s.g.animations) {
      const a = mixer.clipAction(c); acts[c.name] = a; a.play(); a.setEffectiveWeight(0);
      if (ONCE.has(c.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.time = rnd * c.duration;
    }
    // where it stands in the group (his frame: x to his left, z ahead).  A big beast's head, not its middle, is where
    // the mission has him, or the player would stand in its belly to speak or to strike
    const L = size.z * k; const at = V(0, 0, this.big ? -(L * 0.5 - 0.7) : 0);
    if (this.o.seat) at.set(0, 0, 0);
    if (i && line) at.z -= i * (L + 1.6);
    else if (i && this.o.row) { at.x = (this.n.rowSide || 1) * i * ROW_M; at.z = (rnd - 0.5) * 0.3; }          // (side by side with a man's width between, away from the car they stand by: settled.js beside)
    else if (i && this.big) { const side = Math.ceil(i / 2) * (i % 2 ? 1 : -1); at.x = side * (size.x * k + 2.2); at.z -= Math.abs(side) * 1.6; }
    else if (i) { const gap = GAP[s.id] || 2.3, a = i * 2.39996 + rnd; at.set(Math.cos(a) * gap * Math.sqrt(i) * 1.15, 0, Math.sin(a) * gap * Math.sqrt(i) * 1.15); }
    o.position.copy(at); this.group.add(o);
    const m = { o, i, mixer, acts, src: s, lod, at, y: 0, h: size.y * k, w: size.x * k, k, clip: null, turn: i && !line && !this.o.row && !this.big ? (rnd - 0.5) * 2.4 : 0, rnd, rest: rnd * 6, off: V(), air: 0, tip: 0, acc: 0, wait: i % 4 };
    return m;
  }
  speedOf(m, clip) { const c = m.src.clips[clip]; return ((c && c.speed) || SPEED[clip] || 1) * m.k; }
  play(m, name, dt, rate = 1) {
    if (!m.acts[name]) name = m.acts.idle ? 'idle' : Object.keys(m.acts)[0];
    if (m.clip !== name) { m.clip = name; if (ONCE.has(name)) m.acts[name].reset().play(); }
    m.acts[name].timeScale = rate;
    for (const [k, a] of Object.entries(m.acts)) { const w = a.getEffectiveWeight(), to = k === name ? 1 : 0; if (w !== to) a.setEffectiveWeight(Math.abs(to - w) < 0.02 ? to : w + (to - w) * Math.min(1, dt * 7)); }
  }
  // the gait nearest to this pace that it has
  gait(m, v) { let best = 'walk', bd = Infinity; for (const k of GAITS) { if (!m.acts[k]) continue; const d = Math.abs(Math.log(v / this.speedOf(m, k))); if (d < bd) { bd = d; best = k; } } return best; }

  update(dt) {
    const { g, n } = this; if (!this.m.length) return;
    this.t += dt;
    const down = !!(n.dead || (n.down && !n.fled)); const v = down ? 0 : n.speed || 0; const fight = !down && (n.task === 'fight_player' || !!n.ai);
    // the ground under each of them (looked at again when he has gone a step, turned, or the land has come in)
    const at = this.groundAt; const now = this.t;
    if (this.m.length > 1 || this.big) if (!at || now > at.t + 3 || Math.hypot(at.x - n.pos.x, at.z - n.pos.z) > 0.8 || Math.abs(at.yaw - n.yaw) > 0.2) {
      this.groundAt = { x: n.pos.x, z: n.pos.z, yaw: n.yaw, t: now }; const s = Math.sin(n.yaw), c = Math.cos(n.yaw);
      for (const m of this.m) { _a.set(n.pos.x + m.at.x * c + m.at.z * s, n.pos.y, n.pos.z - m.at.x * s + m.at.z * c); g.onGround(_a); m.y = clamp(_a.y - n.pos.y, -2.5, 2.5); }
    }
    // a cry now and then: an elephant that charges or is frightened trumpets, one of a pack howls
    const upset = fight || /panick|fright/.test(n.model || '');
    this.cry -= dt; let cry = null;
    if (this.cry <= 0 && !down) { cry = this.big && upset ? 'trumpet' : this.o.id === 'jackal' && !v ? 'howl' : null; this.cry = (upset ? 7 : 14) + Math.random() * 9; }
    const hero = g.heroF0(); const near = this.bird && !down && !n.task ? Math.hypot(hero.x - n.pos.x, hero.z - n.pos.z) : 99;
    if (this.bird) this.calm = near < 4.5 + Math.sqrt(this.m.length) ? 0 : this.calm + dt;
    for (const m of this.m) {
      m.acc += dt; m.o.getWorldPosition(_b); const see = animalView(_b, this.big ? 4 : 2);
      m.o.visible = see.seen && !m.left; if (m.left || (m.wait = (m.wait + 1) % see.k) !== 0) continue;
      const step = Math.min(m.acc, 0.3); m.acc = 0;
      const d = _b.distanceTo(g.camera.position), low = m.lod[1].length > 0 && (d > (RQ.phone ? 11 : 18) * (this.big ? 1.8 : 1) || (RQ.phone && m.i > 1));
      if (low !== m.low) { m.low = low; for (const c of m.lod[0]) c.visible = !low; for (const c of m.lod[1]) c.visible = low; }
      if (cry && m.i === Math.floor(this.t) % this.m.length && m.acts[cry]) { m.cry = m.acts[cry].getClip().duration; m.cryClip = cry; }
      this.one(m, step, v, down, near);
      m.mixer.update(step);
    }
  }
  one(m, dt, v, down, near) {
    // killed: it goes down on its side; the others of the group turn and run.  A pack that is only driven off runs, all of it
    if (down) {
      if (m.i === 0 && (this.n.dead || this.m.length === 1)) { m.tip = Math.min(1, m.tip + dt / (this.big ? 1.6 : 0.8)); const e = m.tip * m.tip * (3 - 2 * m.tip); this.play(m, 'idle', dt, 1 - e); m.o.rotation.z = e * Math.PI / 2 * 0.96; m.o.position.set(m.at.x + e * m.h * 0.3, m.y + e * m.w * 0.42, m.at.z); return; }
      const pace = this.bird ? 9 : this.speedOf(m, this.gait(m, 4)); m.gone = (m.gone || 0) + dt; m.off.z -= pace * dt; if (this.bird) m.air = Math.min(12, m.air + 4 * dt);
      this.play(m, this.bird ? 'fly' : this.gait(m, 4), dt); m.o.rotation.y = Math.PI; m.o.position.set(m.at.x, m.y + m.air, m.at.z + m.off.z); if (m.gone > 9) m.left = true; return;
    }
    if (m.tip) { m.tip = 0; m.o.rotation.z = 0; }
    // birds: up and round when the player comes among them, down again when he has gone
    if (this.bird && (this.calm < 5 + m.rnd * 3 || m.air > 0.02)) {
      const up = this.calm < 5 + m.rnd * 3 && !this.o.seat;
      if (up || m.air > 0.02) {
        const top = (this.o.id === 'crow' ? 5 : 8) + m.rnd * 4; m.air = up ? Math.min(top, m.air + (1.4 + m.rnd) * 1.9 * dt) : Math.max(0, m.air - 1.8 * dt);
        m.orb = (m.orb ?? m.rnd * 6) + dt * (0.55 + 0.25 * m.rnd); const R = Math.min(1, m.air / 3) * (6 + 5 * m.rnd);
        this.play(m, m.air < 1.2 && up && m.acts.takeoff ? 'takeoff' : m.air > top - 0.5 && m.rnd > 0.4 && m.acts.glide ? 'glide' : 'fly', dt);
        m.o.position.set(m.at.x + Math.cos(m.orb) * R, m.y + m.air, m.at.z + Math.sin(m.orb) * R); m.o.rotation.y = -m.orb; return;
      }
    }
    m.o.position.set(m.at.x, m.y, m.at.z);
    if (v > 0.12) {
      const fly = this.bird && v > 2 && m.acts.fly; const k = fly ? 'fly' : this.gait(m, v);
      this.play(m, k, dt, clamp(v / this.speedOf(m, k), fly ? 0.8 : 0.45, 1.8)); if (fly) m.o.position.y += 2.4 + m.rnd;
      m.o.rotation.y += (0 - m.o.rotation.y) * Math.min(1, dt * 3); return;
    }
    m.o.rotation.y += (m.turn - m.o.rotation.y) * Math.min(1, dt * 1.5);
    if (m.cry > 0) { m.cry -= dt; this.play(m, m.cryClip, dt); return; }
    const R = REST[m.src.id]; if (!R || this.n.task) { this.play(m, 'idle', dt); return; }
    m.rest -= dt; if (m.rest <= 0) { m.rest = 4 + Math.random() * 8; m.pick = Math.random() < 0.62 ? R[0] : R[1 + Math.floor(Math.random() * (R.length - 1))]; }
    this.play(m, m.pick || R[0], dt);
  }
  // the seat of a rider in this group's first beast, in the frame of the one who stands there (n.obj): y up, z ahead
  seat(out, name = 'seat_rider') {
    const m = this.m[0]; if (!m) return null;
    const b = m.seat !== undefined ? m.seat : (m.seat = m.o.getObjectByName(name) || null);
    if (!b) return out.set(0, m.h * 0.86, m.at.z);
    b.getWorldPosition(out); return this.n.obj.worldToLocal(out);
  }
  dispose() { live.delete(this); for (const m of this.m) { m.mixer.stopAllAction(); m.o.traverse((c) => { if (c.isSkinnedMesh) c.skeleton.dispose(); }); } }
  info() { const m = this.m[0]; return { count: this.m.length, model: m ? m.src.id : null, clip: m ? m.clip : null, height: +this.height.toFixed(2), up: this.m.filter((x) => x.air > 0.5).length, tip: m ? +m.tip.toFixed(2) : 0, low: this.m.filter((x) => x.low).length }; }
}
// herds whose mission person has left
export function sweep() { for (const h of live) if (h.n.gone) h.dispose(); }

// a gharial (no built model): made here, one mesh of some 1300 triangles with its colours in the corners.  A long low
// body, dark bands over olive, a pale belly; rows of plates down the back that join into the high comb of the tail; the
// eyes on the top of a flat head, and the thin snout with the knob of the grown male
let gharial = null;
function gharialGeo() {
  // z along the body, half width, half height, height of the middle
  const R = [[-2.45, 0.008, 0.03, 0.06], [-2.1, 0.022, 0.085, 0.10], [-1.7, 0.045, 0.105, 0.12], [-1.3, 0.075, 0.12, 0.135], [-0.95, 0.12, 0.135, 0.15], [-0.7, 0.17, 0.15, 0.165], [-0.4, 0.225, 0.17, 0.175], [0, 0.255, 0.185, 0.185], [0.4, 0.235, 0.17, 0.18],
    [0.65, 0.18, 0.145, 0.175], [0.85, 0.145, 0.125, 0.17], [1.0, 0.15, 0.115, 0.17], [1.14, 0.16, 0.10, 0.17], [1.27, 0.13, 0.08, 0.16], [1.36, 0.075, 0.055, 0.15], [1.5, 0.045, 0.036, 0.142], [1.8, 0.036, 0.03, 0.137], [2.1, 0.034, 0.028, 0.135], [2.18, 0.052, 0.036, 0.138], [2.25, 0.045, 0.034, 0.138], [2.29, 0.012, 0.012, 0.135]];
  const N = 16, pos = [], col = [], idx = [];
  const back = [0.115, 0.105, 0.055], band = [0.035, 0.033, 0.02], under = [0.42, 0.39, 0.25];
  const put = (x, y, z, c) => { pos.push(x, y, z); col.push(c[0], c[1], c[2]); return pos.length / 3 - 1; };
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  for (const [z, w, h, m] of R) for (let k = 0; k < N; k++) {
    const a = k / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); const flat = Math.sign(c) * Math.abs(c) ** 0.8;      // (a little square: the back is broad)
    const spots = 0.5 + 0.5 * Math.sin(z * 13 + Math.sin(k * 5.3) * 0.5); put(flat * w, m + Math.max(-0.75, s) * h, z, mix(mix(back, band, sm(spots * 1.6 - 0.5) * (z < 1 ? 0.85 : 0.25)), under, sm((-s - 0.1) * 2.2)));
  }
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < N; k++) { const a = i * N + k, b = i * N + (k + 1) % N; idx.push(a, a + N, b, b, a + N, b + N); }
  const at = (z) => { let i = 1; while (i < R.length - 1 && R[i][0] < z) i++; const k = Math.min(1, Math.max(0, (z - R[i - 1][0]) / (R[i][0] - R[i - 1][0]))); return R[i - 1].map((v, j) => v + (R[i][j] - v) * k); };
  // the plates: two rows on the back, one comb on the tail
  const plate = (x, z, h, l) => { const [, w, hh, m] = at(z); const y = m + hh * Math.sqrt(Math.max(0, 1 - (x / Math.max(w, 0.01)) ** 2)) - 0.012; const c = mix(back, band, 0.55);
    const a = put(x - 0.014, y, z + l * 0.5, c), b = put(x + 0.014, y, z + l * 0.5, c), t = put(x, y + h, z - l * 0.45, mix(c, under, 0.12)), d = put(x, y, z - l * 0.55, c); idx.push(a, b, t, b, d, t, d, a, t); };
  for (let z = 0.6; z > -1.15; z -= 0.085) for (const m of [-1, 1]) for (const f of [0.22, 0.62]) plate(m * at(z)[1] * f * (z < -0.8 ? 0.6 : 1), z, 0.026, 0.075);
  for (let z = -1.15; z > -2.4; z -= 0.075) plate(0, z, 0.075, 0.085);
  // the eyes on their bumps
  const ball = (x, y, z, r, sx, sy, sz, c) => { const o = pos.length / 3, A = 7, B = 5; for (let i = 0; i <= B; i++) for (let k = 0; k < A; k++) { const p = i / B * Math.PI, q = k / A * Math.PI * 2; put(x + Math.sin(p) * Math.cos(q) * r * sx, y + Math.cos(p) * r * sy, z + Math.sin(p) * Math.sin(q) * r * sz, c); }
    for (let i = 0; i < B; i++) for (let k = 0; k < A; k++) { const a = o + i * A + k, b = o + i * A + (k + 1) % A; idx.push(a, b, a + A, b, b + A, a + A); } };
  for (const m of [-1, 1]) { ball(m * 0.085, 0.262, 1.17, 0.034, 1, 1, 1.4, back); ball(m * 0.104, 0.27, 1.185, 0.018, 1, 1, 1, [0.2, 0.17, 0.03]); }
  // the legs, out to the side: thigh, shin, a spread foot
  const rod = (p, q, r0, r1, c) => { const o = pos.length / 3, A = 7, d = new THREE.Vector3(...q).sub(new THREE.Vector3(...p)).normalize(), u = new THREE.Vector3(0, 1, 0).cross(d).normalize(), v = d.clone().cross(u);
    for (const [e, r] of [[p, r0], [q, r1]]) for (let k = 0; k < A; k++) { const t = k / A * Math.PI * 2; put(e[0] + (u.x * Math.cos(t) + v.x * Math.sin(t)) * r, e[1] + (u.y * Math.cos(t) + v.y * Math.sin(t)) * r, e[2] + (u.z * Math.cos(t) + v.z * Math.sin(t)) * r, c); }
    for (let k = 0; k < A; k++) { const a = o + k, b = o + (k + 1) % A; idx.push(a, b, a + A, b, b + A, a + A); } };
  for (const [m, z, big] of [[1, 0.52, 0.85], [-1, 0.5, 0.85], [1, -0.52, 1.1], [-1, -0.56, 1.1]]) {
    const f = z > 0 ? 1 : -1, hip = [m * 0.17, 0.15, z], knee = [m * 0.36 * big, 0.15, z - f * 0.05 - 0.02], foot = [m * 0.42 * big, 0.025, z + 0.11];
    rod(hip, knee, 0.075 * big, 0.05 * big, back); rod(knee, foot, 0.05 * big, 0.03, back);
    for (const t of [-0.5, -0.17, 0.17, 0.5]) rod(foot, [foot[0] + Math.sin(t) * 0.11 + m * 0.02, 0.012, foot[2] + Math.cos(t) * 0.11], 0.022, 0.008, band);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// how far over the ground at y it is drawn: on land on its feet, in the river 14 cm in the water, its back and eyes out of it
export const swimsAt = (y) => Math.max(0, 0.65 - 0.14 - y);
export function makeGharial() {
  if (!gharial) gharial = { geo: gharialGeo(), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }) };
  const g = new THREE.Group(), o = new THREE.Mesh(gharial.geo, gharial.mat); o.name = 'gharial'; o.castShadow = !RQ.phone; o.receiveShadow = true; g.add(o); return g;
}
