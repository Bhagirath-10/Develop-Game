// The plants of the open land (src/land) round the camera: grass in tufts and patches, reeds and kasa by the water,
// bushes and thorn scrub, flowers, leaves under the trees, stones, lotus.  Where which one stands: green_place.js.
//
// Grass, flowers, leaves and stones are drawn by the town's own four meshes (groundlife.js): off the built tiles these
// stand empty.  Hers come first in them (near a town's edge there are both), ours after.  One mesh more is ours, with
// the shader of the town's grass, so no shader is made: reeds and bushes.  Its shape holds both, one above its floor
// and one below: put down upright it shows the reeds and hides the bush in the ground, turned round the bush.
//
// A plant is a matrix and a colour, made once with its cell.  What is in the picture is copied to the GPU when the
// camera turned or went on a little; each plant has its own distance at which it sinks into the ground, so the land
// thins out softly without a ring.  The few near him are written each frame: they lie down where he, his horse or his
// chariot goes through, and the tall ones sink where they would hide him or the marker of a mission.
import * as THREE from 'three';
import { cutout } from './quality.js';
import { swaying } from './groundlife.js';
import { greenTexture, UV } from './green_paint.js';
import { WATER_Y } from '../land/spec.js';
import { GreenPlace, F_IN } from './green_place.js';

// r: how far the small things go (m), n: tried on 8 x 8 m; big: how far bushes and clumps go, m: tried on 25 x 25 m;
// flat, stone: leaves and stones tried on 8 x 8 m; ms: the time a frame may spend on new ground
const LEVELS = {
  phone: { r: 62, n: 120, big: 150, m: 27, flat: 34, stone: 5, ms: 0.9 },
  low1: { r: 44, n: 100, big: 115, m: 21, flat: 18, stone: 4, ms: 0.7 },        // balanced, weak phones
  battery: { r: 38, n: 85, big: 95, m: 18, flat: 12, stone: 3, ms: 0.6 },
  lite: { r: 0, n: 0, big: 80, m: 14, flat: 0, stone: 0, ms: 0.5 },               // 3 GB phones: no grass (as in the towns)
  low: { r: 64, n: 150, big: 150, m: 27, flat: 30, stone: 6, ms: 1.5 },
  medium: { r: 96, n: 250, big: 230, m: 36, flat: 40, stone: 8, ms: 1.6 },
  high: { r: 120, n: 330, big: 300, m: 42, flat: 48, stone: 9, ms: 1.8 },
};
export function levelOf(T) {
  if (T.phone) return T.battery && !(T.grass && T.grass.off) ? 'battery' : T.step === 2 || (T.grass && T.grass.off) ? 'lite' : T.step === 1 ? 'low1' : 'phone';
  return T.battery ? 'low1' : LEVELS[T.name] ? T.name : 'low';
}
const HERS = ['grass', 'flower', 'leaf', 'stone'], NAMES = [...HERS, 'big'], BIG = 4, SWAY = [true, true, false, false, true];

// ---------------------------------------------------------------- shapes (1 m wide and high; y < 0: the thing below)
// q: four corners [x, y, z, nx, ny, nz, u 0..1, v 0..1] with their picture's place on the sheet
function build(quads) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const [q, B] of quads) { const b = pos.length / 3; for (const v of q) { pos.push(v[0], v[1], v[2]); nor.push(v[3], v[4], v[5]); uv.push(B[0] + (B[2] - B[0]) * v[6], B[1] + (B[3] - B[1]) * v[7]); } idx.push(b, b + 1, b + 2); if (q.length === 4) idx.push(b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
// upright pictures that cross off the middle (no star seen from above), lit as the ground they grow from
function crossed(boxes, up = 1, wide = 1) {
  return boxes.map((B, k) => { const a = (k / boxes.length) * Math.PI + 0.2, c = Math.cos(a) * 0.5 * wide, s = Math.sin(a) * 0.5 * wide, ox = -s * 0.24, oz = c * 0.24;
    return [[[-c + ox, 0, -s + oz, 0, up, 0, 0, 0], [c + ox, 0, s + oz, 0, up, 0, 1, 0], [c + ox, up, s + oz, 0, up, 0, 1, 1], [-c + ox, up, -s + oz, 0, up, 0, 0, 1]], B]; });
}
// a bush: leafy pictures leaning out from its middle at many slants, lit softly from above (below the floor: its y and
// its normals are turned round, so it stands stiff in the wind)
function bushQuads() {
  const Q = [], P = [UV.BER, UV.VASA, UV.BER, UV.KARIRA, UV.BER];
  for (let k = 0; k < 5; k++) {
    const a = k * 2.4 + 0.4, top = k > 3, up = top ? 0.2 : 0, out = top ? 0 : 0.15, w = k === 3 ? 0.46 : 0.42, h = k === 3 ? 1.05 : 0.8, lean = top ? 0.1 : 0.28;
    const cx = Math.cos(a) * out, cz = Math.sin(a) * out, t = a + Math.PI / 2 + (k % 2 ? 0.5 : -0.4), c = Math.cos(t) * w, s = Math.sin(t) * w, lx = Math.cos(a) * lean, lz = Math.sin(a) * lean;
    const V = (sx, y) => { const x = cx + sx * c + lx * y, z = cz + sx * s + lz * y, py = up + y * h, l = Math.hypot(x * 0.9, py + 0.75, z * 0.9); return [x, -py, z, (x * 0.9) / l, -(py + 0.75) / l, (z * 0.9) / l, sx < 0 ? 0 : 1, y]; };
    Q.push([[V(-1, 0), V(1, 0), V(1, 1), V(-1, 1)], P[k]]);
  }
  return Q;
}
const _f = new THREE.Vector3(), _q = new THREE.Vector3(), _m4 = new THREE.Matrix4();
const ss = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
const p0 = (p) => ({ x: p.x, y: p.y, z: p.z }), pause = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)));
const NEAR = 4;          // m: cells whose edge is this near him or the camera are written each frame

export class Green {
  // o: { scene, camera, state, tier() (looks.T), renderer, game(), ctl() }
  constructor(o) {
    Object.assign(this, { camera: o.camera, state: o.state, tier: o.tier, renderer: o.renderer, game: o.game, ctl: o.ctl });
    this.group = new THREE.Group(); this.group.name = 'green'; o.scene.add(this.group);
    // reeds and bushes: the town grass's shader with their own sheet
    const m = (this.mat = swaying(cutout(new THREE.MeshStandardMaterial({ map: greenTexture(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.92, metalness: 0 })), 'grass', { sway: 0.07 })); m.name = 'green'; m.userData.uniforms.uRadius.value = 1e6;
    const all = [0, 0, 1, 1]; this.tuft = build(crossed([all, all, all])); this.big = build([...crossed([UV.KASA, UV.REED, UV.KASA]), ...bushQuads()]);
    this.meshes = [null, null, null, null, null]; this.tris = [6, 6, 2, 20, this.big.index.count / 3]; this.first = [0, 0, 0, 0, 0]; this.hers = null; this.herAt = null; this.mine = false;
    this.place = null; this.level = ''; this.t = 0; this.young = false;
    this.shown = [0, 0, 0, 0, 0]; this.near = [0, 0, 0, 0, 0]; this.caps = [0, 0, 0, 0, 0]; this.want = null; this.nM = []; this.nF = []; this.stats = { n: 0, ms: 0, max: 0, fill: 0, fillMax: 0, cells: 0, uploads: 0, up: 0, touch: 0 }; this.on = true;
    this.trail = new Float32Array(3 * 3); this.trailT = 0; this.keepT = 0; this.push = new Float32Array(4 * 4); this.keep = new Float32Array(4); this.keepNew = false; this.eye = 0;
    this.last = { x: NaN, z: NaN, fx: 0, fy: 0, fz: 0, ox: NaN, oy: NaN }; this.seen = { x: NaN, z: NaN, y: NaN, hx: 0, hz: 0, still: 0 }; this.fr = new THREE.Frustum(); this.sph = new THREE.Sphere();
  }
  // room for so many of each: a mesh of the same shape and material, longer
  room(k, geo, mat, n, parent) {
    const m = new THREE.InstancedMesh(geo, mat, n); m.name = k === BIG ? 'green_big' : 'ground_life_' + HERS[k]; m.setColorAt(0, new THREE.Color());
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.count = 0; m.visible = k !== BIG; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.raycast = () => {}; parent.add(m); this.meshes[k] = m; return m;
  }
  setLevel(name) {
    this.level = name; const L = (this.L = LEVELS[name]); if (!this.place) return;
    this.place.setLevel(L); this.hers = null;
    const see = 0.5, a = Math.PI * L.r * L.r / 64, b = Math.PI * L.big * L.big / 625;
    this.want = L.r ? [a * L.n * 0.5 * see + b * L.m * 0.2 * see + 300, a * L.n * 0.03 * see + 100, a * L.flat * 0.4 * see + 200, (a * L.stone * 0.5 + b * L.m * 0.2) * see + 100, 0].map((n) => Math.ceil(n)) : null;
    this.caps = [0, 0, 0, 0, Math.ceil(a * L.n * 0.2 * see + b * L.m * 0.8 * see) + 300];
    if (this.meshes[BIG]) { this.group.remove(this.meshes[BIG]); this.meshes[BIG].dispose(); } this.room(BIG, this.big, this.mat, this.caps[BIG], this.group);
    for (let k = 0; k < 5; k++) this.nearRoom(k, 0);
    this.dirty = true;
  }
  // the near ones as they stand when nothing touches them (hers first), and how far each is seen
  nearRoom(k, hers) { const n = Math.min(this.caps[k], hers + 1200); this.nM[k] = new Float32Array(n * 16); this.nF[k] = new Float32Array(n); }
  // the town's four meshes made long enough for ours too (again when its settings changed and it made them new)
  adopt(ground) {
    if (!this.want || (this.hers === ground && HERS.every((k, i) => ground.meshes[k] === this.meshes[i]))) return;
    for (let k = 0; k < 4; k++) { const n = HERS[k], old = ground.meshes[n]; this.caps[k] = this.want[k] + ground.max[n]; this.nearRoom(k, ground.max[n]); ground.group.remove(old); old.dispose(); ground.meshes[n] = this.room(k, k < 2 ? this.tuft : ground.geos[n], ground.mats[n], this.caps[k], ground.group); }
    this.hers = ground; ground.at = null; ground.counts = { grass: 0, stone: 0, leaf: 0, flower: 0 }; this.herAt = null; this.dirty = true;
  }
  // how many of hers there are in mesh k
  herN(k) { const g = this.hers; return k < 4 && g && g.counts ? g.counts[HERS[k]] : 0; }
  herSum() { return this.herN(0) + this.herN(1) + this.herN(2) + this.herN(3); }
  // hers alone (nothing of ours in the picture): the town's meshes just as the town made them
  release() {
    const g = this.hers; this.mine = false; this.meshes[BIG].count = 0; this.meshes[BIG].visible = false; this.shown.fill(0); this.near.fill(0); if (!g) return;
    for (let k = 0; k < 4; k++) { const m = this.meshes[k], n = this.herN(k), a = m.instanceMatrix; g.mats[HERS[k]].userData.uniforms.uRadius.value = g.s.radius; m.count = n; if (n) { a.array.set(this.nM[k].subarray(0, n * 16)); a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; } }
  }
  // (a built tile that is let go: neither it nor the map of its ground is remembered)
  placeIn(world) { const p = (this.place = new GreenPlace(world)); if (world.leaving) world.leaving.push((e) => { if (this.asked === e) this.asked = null; if (this.gl === p.lastG) this.gl = null; p.lastKey = p.lastG = null; }); }
  show(on) { this.on = on; if (!on && this.meshes[BIG]) this.release(); else this.dirty = true; }

  // under the loading screen: the ground round him filled
  prepare(world, pos) {
    if (!world.land || !this.on) return; this.setLevel(levelOf(this.tier())); this.placeIn(world); this.setLevel(this.level);
    this.place.fill(pos.x + world.origin.x * 1000, pos.z - world.origin.y * 1000, 0, 400); for (const Y of this.place.layers) for (const c of Y.cells) c.born = -1;
  }

  // once a frame, after the land's and the town grass's own turn
  update(dt, world, ground) {
    const land = world.land; if (!land || !this.on) return;
    const t0 = performance.now(), want = levelOf(this.tier()), S = this.stats;
    if (!this.place) { this.placeIn(world); this.level = ''; }
    if (want !== this.level) this.setLevel(want);
    const cam = this.camera.position, O = world.origin; this.t += dt;
    if (ground && ground.meshes) {
      this.adopt(ground); const g = ground.mats.grass.userData.uniforms, u = this.mat.userData.uniforms; u.uTime.value = g.uTime.value; u.uGust.value.copy(g.uGust.value); u.uGustO.value.copy(g.uGustO.value);
      // the tile he stands on came in after hers were placed: its map is asked for (once), and she looks again when it
      // is there (else only once he has gone on a little)
      const e = world.tileAt((this.state.pos.x + O.x * 1000) / 1000, O.y - this.state.pos.z / 1000) || null, gl = (e && e.groundLife) || null;
      if (e && !gl && this.asked !== e && !this.asking) { this.asked = e; this.place.askTile = true; }
      if (gl !== this.gl) { this.gl = gl; if (gl && !this.herSum()) { ground.at = null; S.again = (S.again || 0) + 1; } }
      // hers were placed again: kept as they are, and only their part of the long lists goes to the GPU
      if (this.hers && ground.at !== this.herAt) {
        this.herAt = ground.at;
        for (let k = 0; k < 4; k++) {
          const n = this.herN(k), m = this.meshes[k], a = m.instanceMatrix, b = m.instanceColor; if (n) this.nM[k].set(a.array.subarray(0, n * 16));
          a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n) * 16); b.clearUpdateRanges(); b.addUpdateRange(0, Math.max(1, n) * 3);
          if (this.mine) { if (n || this.first[k]) this.dirty = true; else m.count = this.shown[k]; }
        }
      }
    } else this.mat.userData.uniforms.uTime.value = this.t;
    this.hero(dt);
    // fill the ground round the camera (not from high up)
    const cx = cam.x + O.x * 1000, cz = cam.z - O.y * 1000, high = cam.y - this.state.pos.y > 60;
    const f0 = performance.now(); let made = 0; if (!high) {
      // (more after a long frame, and after a jump, while the ground right round him is still empty)
      made = this.place.fill(cx, cz, this.t, this.place.bare < 35 ? 3.2 : Math.min(3, this.L.ms * Math.max(1, dt * 30)));
    }
    const f1 = performance.now();
    // a built tile near by without the map of its own ground: made now in small pieces (else only once he stands on it)
    if (this.place.askTile) { this.place.askTile = false; if (!this.asking && ground && ground.prepareAsync && !ground.lazy) { this.asking = true; ground.prepareAsync(world, p0(this.state.pos), pause).catch(() => null).then(() => { this.asking = false; }); } }
    if (made) { this.dirty = true; S.cells += made; }
    S.fill += f1 - f0; S.fillMax = Math.max(S.fillMax, f1 - f0);
    // hand over what is in the picture when he turned 6 degrees or moved 2 m, when cells came in and while they grow
    this.camera.getWorldDirection(_f); const l = this.last, moved = Math.hypot(cx - l.x, cz - l.z), p = this.state.pos;
    if (this.dirty || this.young || this.keepNew || O.x !== l.ox || O.y !== l.oy || !(moved < 2) || Math.hypot(p.x - l.hx, p.z - l.hz) > 2 || _f.x * l.fx + _f.y * l.fy + _f.z * l.fz < 0.9945) {
      l.x = cx; l.z = cz; l.hx = p.x; l.hz = p.z; l.fx = _f.x; l.fy = _f.y; l.fz = _f.z; l.ox = O.x; l.oy = O.y; this.dirty = this.keepNew = false; const a = performance.now(); this.collect(cx, cz, O); S.up += performance.now() - a; S.uploads++; this.seen.x = NaN;
    }
    // the near ones, unless nothing moved
    const n = this.seen, go = Math.abs(cam.x - n.x) + Math.abs(cam.z - n.z) + Math.abs(cam.y - n.y) + Math.abs(p.x - n.hx) + Math.abs(p.z - n.hz) < 0.02;
    n.still = go ? n.still + dt : 0;
    if (this.mine && !(n.still > 1.2)) { const a = performance.now(); n.x = cam.x; n.z = cam.z; n.y = cam.y; n.hx = p.x; n.hz = p.z; this.touch(); S.touch += performance.now() - a; }
    const ms = performance.now() - t0; S.n++; S.ms += ms; if (ms > S.max) S.max = ms;
  }
  // what bends the grass: he (or his horse, his chariot) and three places he left a moment ago
  hero(dt) {
    const p = this.state.pos, P = this.push, T = this.trail, m = this.ctl && this.ctl() && this.ctl().mount, g = this.game && this.game();
    const r = m && m.driving ? 2.3 : m && m.riding ? 1.5 : 0.85, v = this.state.speed || 0, step = Math.max(0.12, Math.min(0.4, (r * 0.8) / Math.max(v, 0.5)));
    P[0] = p.x; P[1] = p.z; P[2] = r; P[3] = 1;
    if ((this.trailT -= dt) <= 0) { this.trailT = step; T.copyWithin(3, 0, 6); T[0] = p.x; T[1] = p.z; T[2] = r; }
    for (let i = 0; i < 3; i++) { const o = i * 4 + 4; P[o] = T[i * 3]; P[o + 1] = T[i * 3 + 1]; P[o + 2] = T[i * 3 + 2] || 1; P[o + 3] = T[i * 3 + 2] ? Math.max(0, 1 - 0.27 * (i + (step - this.trailT) / step)) : 0; }
    this.eye = g && g.cine ? 0 : 1;
    if ((this.keepT -= dt) > 0) return; this.keepT = 0.4;
    // the nearest marker of a mission: tall plants sink round it
    const K = this.keep, kx = K[0], kz = K[1], kw = K[3]; let best = 1e9; K[3] = 0;
    if (g && g.markers) for (const k of g.markers.values()) { const x = k.position.x + g.root.position.x, z = k.position.z + g.root.position.z, d = (x - p.x) ** 2 + (z - p.z) ** 2; if (d < best && d < 200 * 200) { best = d; const a = k.userData.area; K[0] = x; K[1] = z; K[2] = Math.max(3, a ? a.children[0].scale.x : 3); K[3] = 1; } }
    if (kw !== K[3] || (K[3] && Math.abs(kx - K[0]) + Math.abs(kz - K[1]) > 1)) this.keepNew = true;
  }
  // the floating origin moved: the trail with it
  shift(d) { for (let i = 0; i < 3; i++) { this.trail[i * 3] += d.x; this.trail[i * 3 + 1] += d.z; } }

  // the plants of the cells in the picture and a little round it, one after the other, the near cells first
  collect(cx, cz, O) {
    const cam = this.camera; cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(_m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
const N = this.shown; this.young = false; this.full = false; for (let k = 0; k < 5; k++) N[k] = this.first[k] = k < 4 && !this.hers ? 1e9 : this.herN(k);
    const ox = O.x * 1000, oz = -O.y * 1000, hx = this.state.pos.x + ox, hz = this.state.pos.z + oz;
    for (let pass = 0; pass < 2; pass++) {
      for (const Y of this.place.layers) {
        if (!Y.R) continue; const half = Y.size / 2, edge = half * 1.42, near2 = (edge + NEAR) ** 2;
        for (const c of Y.cells) {
          if (!c.ok || !c.total) continue;
          const x = c.i * Y.size + half, z = c.j * Y.size + half, d2 = (x - cx) ** 2 + (z - cz) ** 2, by = d2 < near2 || (x - hx) ** 2 + (z - hz) ** 2 < near2; if (by !== (pass === 0)) continue;
          const d = Math.sqrt(d2); if (d - edge > Y.R) continue;
          if (!by) { _q.set(x - ox, c.y, z - oz); this.sph.center.copy(_q); this.sph.radius = edge + c.up + 2.2 + d * 0.12; if (!this.fr.intersectsSphere(this.sph)) continue; }
          let g = 1; if (c.born >= 0) { const a = (this.t - c.born) / 0.7; if (a < 1) { g = a * a * (3 - 2 * a); this.young = true; } else c.born = -1; }
          if (c.ox !== ox || c.oz !== oz) { const dx = c.ox - ox, dz = c.oz - oz, B = c.M; for (let k = 0; k < 5; k++) for (let i = 0, q = c.off[k] * 16 + 12; i < c.n[k]; i++, q += 16) { B[q] += dx; B[q + 2] += dz; } c.ox = ox; c.oz = oz; }
          this.copy(c, by, by ? 0 : Math.max(0, d - edge), d + edge, g, cx - ox, cz - oz);
        }
      }
      if (pass === 0) for (let k = 0; k < 5; k++) this.near[k] = N[k];
    }
    let any = false; for (let k = 0; k < 5; k++) if (N[k] !== this.first[k]) any = true;
    if (!any) { if (this.mine) this.release(); return; } this.mine = true;
    for (let k = 0; k < 5; k++) {
      const m = this.meshes[k], n = N[k]; if (!m || n >= 1e9) { this.near[k] = 0; continue; } m.count = n; if (k === BIG) m.visible = n > 0; else this.hers.mats[HERS[k]].userData.uniforms.uRadius.value = 1e6;
      if (n) { const a = m.instanceMatrix, b = m.instanceColor; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; b.clearUpdateRanges(); b.addUpdateRange(0, n * 3); b.needsUpdate = true; }
    }
  }
  copy(c, by, dn, df, g, cx, cz) {
    const N = this.shown, K = this.keep;
    for (let k = 0; k < 5; k++) {
      const n = c.n[k]; if (!n || N[k] >= 1e9) continue; const M = this.meshes[k], out = M.instanceMatrix.array, col = M.instanceColor.array, cap = by ? this.nF[k].length : this.caps[k], B = c.M, F = c.F, C = c.C, o0 = c.off[k], sink = K[3] && (k === 0 || k === BIG); let m = N[k];
      for (let i = 0; i < n; i++) {
        const f = F[o0 + i]; if (f <= dn) break;            // (sunk into the ground this far off; the rest of the list still sooner)
        if (m >= cap) { this.full = true; break; }
        const q = (o0 + i) * 16, o = m * 16, a = m * 3, b = (o0 + i) * 3; col[a] = C[b]; col[a + 1] = C[b + 1]; col[a + 2] = C[b + 2];
        for (let e = 0; e < 16; e++) out[o + e] = B[q + e];
        if (by) { const A = this.nM[k]; for (let e = 0; e < 16; e++) A[o + e] = g < 1 && e < 12 ? B[q + e] * g : B[q + e]; this.nF[k][m] = f; } else {
          let s = g; if (f * F_IN < df) s *= 1 - ss(f * F_IN, f, Math.hypot(B[q + 12] - cx, B[q + 14] - cz));
          if (s < 0.02) continue;
          if (s < 1) for (let e = 0; e < 12; e++) out[o + e] *= s;
          if (sink && Math.abs(B[q + 5]) > 0.55) { const h = 1 - 0.75 * (1 - ss(K[2], K[2] + 5, Math.hypot(B[q + 12] - K[0], B[q + 14] - K[1]))); if (h < 1) { out[o + 4] *= h; out[o + 5] *= h; out[o + 6] *= h; } }
        }
        m++;
      }
      N[k] = m;
    }
  }
  // the near ones: sunk by distance, small in front of the lens, bent away from his feet, low where they would hide him
  touch() {
    const cam = this.camera.position, p = this.state.pos, K = this.keep, P = this.push, chx = p.x - cam.x, chz = p.z - cam.z, ch2 = Math.max(0.01, chx * chx + chz * chz);
    for (let k = 0; k < 5; k++) {
      const n = this.near[k], M = this.meshes[k]; if (!n || !M) continue; const A = this.nM[k], F = this.nF[k], out = M.instanceMatrix.array, first = this.first[k], R = k < 4 ? this.hers.s.radius : 0;
      for (let i = 0, q = 0; i < n; i++, q += 16) {
        const x = A[q + 12], z = A[q + 14], H = A[q + 5], dx = x - cam.x, dz = z - cam.z, d = Math.sqrt(dx * dx + dz * dz);
        // the town's own: they grow out of the ground at its short distance, as its shader has it
        if (i < first) { const s = 1 - ss(R * 0.62, R, d); for (let e = 0; e < 12; e++) out[q + e] = A[q + e] * s; continue; }
        const up = Math.abs(H), tall = up > 0.55 && (k === 0 || k === BIG) ? ss(0.55, 1, up) : 0, soft = H > 0 ? 1 : 0.3;
        let s = 1 - ss(F[i] * F_IN, F[i], d); if (d < 3.2) s *= ss(0.35, 1.1, d) * (1 - tall) + ss(1, 3.2, d) * tall;
        let h = 1, bx = 0, bz = 0;
        if (tall > 0) {
          if (this.eye) {
            const t0 = (dx * chx + dz * chz) / ch2, t = Math.max(0, Math.min(1, t0)), u = Math.hypot(dx - chx * t, dz - chz * t);
            // (a bush is only made smaller, whole, where it is before him: pressed low like the reeds it lay on the ground like a mat, also beside and behind him)
            if (H > 0) { if (u < 2.4) h *= 1 - tall * 0.72 * (1 - ss(0.9, 2.4, u)); } else { const w = 0.5 * Math.hypot(A[q], A[q + 2]); if (u < w + 0.9 && t0 < 1.15) s *= 1 - tall * 0.65 * (1 - ss(w + 0.2, w + 0.9, u)) * (1 - ss(0.95, 1.15, t0)); }
          }
          if (K[3]) h *= 1 - tall * 0.75 * (1 - ss(K[2], K[2] + 5, Math.hypot(x - K[0], z - K[1])));
        }
        if (SWAY[k]) {
          for (let j = 0; j < 16; j += 4) { const w = P[j + 3], r = P[j + 2]; if (w <= 0) continue; const vx = x - P[j], vz = z - P[j + 1], l2 = vx * vx + vz * vz; if (l2 >= r * r) continue; const l = Math.sqrt(l2), a = (w * (1 - ss(r * 0.35, r, l))) / Math.max(l, 0.08); bx += vx * a; bz += vz * a; }
          const l = Math.hypot(bx, bz); if (l > 0) { const c = l > 1 ? 1 / l : 1; bx *= c * 0.75 * soft; bz *= c * 0.75 * soft; h *= 1 - 0.6 * Math.min(1, l) * (0.35 + 0.65 * soft); }
        }
        out[q] = A[q] * s; out[q + 1] = A[q + 1] * s; out[q + 2] = A[q + 2] * s; out[q + 8] = A[q + 8] * s; out[q + 9] = A[q + 9] * s; out[q + 10] = A[q + 10] * s;
        out[q + 4] = (A[q + 4] * h + bx * up) * s; out[q + 5] = H * h * s; out[q + 6] = (A[q + 6] * h + bz * up) * s;
      }
      const a = M.instanceMatrix; a.addUpdateRange(0, n * 16); a.needsUpdate = true;
    }
  }

  testApi() {
    return {
      green: this,
      state: () => { const S = this.stats; let tris = 0, draws = 0; this.shown.forEach((n, k) => { if (n >= 1e9) return; tris += n * this.tris[k]; if (n) draws++; });
        return { level: this.level, shown: Object.fromEntries(NAMES.map((n, k) => [n, this.shown[k]])), ours: this.mine, near: this.near.join(' '), byKind: Object.fromEntries(NAMES.map((n, k) => [n, [this.shown[k] - this.first[k] ? 1 : 0, (this.shown[k] - this.first[k]) * this.tris[k]]])), draws, tris, caps: this.caps, full: !!this.full, frames: S.n, ms: +(S.ms / Math.max(1, S.n)).toFixed(3), max: +S.max.toFixed(2), fill: +(S.fill / Math.max(1, S.n)).toFixed(3), fillMax: +S.fillMax.toFixed(2), collect: +(S.up / Math.max(1, S.uploads)).toFixed(3), touch: +(S.touch / Math.max(1, S.n)).toFixed(3), uploads: S.uploads, cells: S.cells, cellMs: +(S.fill / Math.max(1, S.cells)).toFixed(3), left: this.place ? this.place.left() : -1, holes: this.place && this.place.layers[0].R ? this.place.holes(48) : 0 }; },
      reset: () => { Object.assign(this.stats, { n: 0, ms: 0, max: 0, fill: 0, fillMax: 0, cells: 0, uploads: 0, up: 0, touch: 0 }); },
      show: (on) => this.show(on),
      // every plant within r m of a point (absolute metres): [what, x, z, y, width, height]
      list: (x, z, r) => this.place.list(x, z, r).map((q) => { q[0] = q[0] === BIG ? (q[5] < 0 ? 'bush' : 'tall') : (q[0] === 1 || q[0] === 2) && Math.abs(q[3] - WATER_Y) < 0.12 ? 'lotus' : NAMES[q[0]]; q[5] = Math.abs(q[5]); return q; }),
    };
  }
}
