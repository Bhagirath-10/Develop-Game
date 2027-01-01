// The far world: from the edge of the near picture to 6 km (plan 27, 5.3; package M4).  Hills, the walls and roofs of the towns, great trees, masts with flags, smoke, and by
// night a warm light at each gate and fire: what one sees from a town gate or from the road, and rides to.
// Two draws: one list of pieces (a multi-draw, as the land's trees), one of soft pictures in the air.  Nothing is downloaded; the shapes: land/far_shapes.js, what stands where:
// land/far_marks.js and the towns' own plans (towns.js layout).
// The haze (phone.js): what stands higher than the plain never goes into it wholly, near or far; so a hill rises out of the mist and is the same hill when one comes to it.
// A piece is there while what it stands for is not drawn near: the hill's square of ground (land/terrain.js), the town (land/towns.js), the built town's shells (landmarks.js).
//   make(o) (land/parts.js) -> { update(f), testApi() }
import * as THREE from 'three';
import { townShape, crownShape, crownRise, villageShape, markShape, markSolid, LOW } from '../land/far_shapes.js';
import { MARKS, CROWNS, realmOf, SEE, FINE, TOWN, VILLAGE, MARK, ROOM, TOWN_LITE, worth, spare, MOST } from '../land/far_marks.js';
import { layout } from '../land/towns.js';
import { hash2, smooth } from '../land/noise.js';
import { GROUND_U } from './terrain.js';
import { phoneUniforms, PH } from './phone.js';
import { WATER_Y } from '../land/spec.js';

const AIR = 72, _m = new THREE.Matrix4(), _v = new THREE.Vector3();
const shapeGeo = (s) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.nrm, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(s.col, 4, true)); g.setIndex(new THREE.BufferAttribute(s.idx, 1)); return g; };

class FarWorld {
  constructor(o) {
    Object.assign(this, { world: o.world, land: o.land, fn: o.fn, spec: o.spec, worker: o.worker, group: o.group, phone: !!o.phone, chapter: o.chapter || (() => 1) });
    this.at0 = { x: 10, y: 8 };          // (the pieces' own zero point, km: the numbers stay small)
    let n = 0, v = 0, ix = 0; for (const [k, a, b] of Object.values(ROOM)) { n += k; v += k * a; ix += k * b; }
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); mat.name = 'far_world'; mat.defines = { ...mat.defines, FAR_KEEP: 3 }; mat.customProgramCacheKey = () => 'far-world';
    // (what is 1 to 4 km away is drawn up to half as high again: on a phone a hill of 35 m at 3 km is as high as a thumbnail is thick.  By the distance, so nothing jumps, and near by it is as it is)
    mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#ifdef USE_BATCHING
      { vec4 fw = modelMatrix * batchingMatrix * vec4(transformed, 1.0); float foot = float(${LOW}); transformed.y += max(0.0, fw.y - foot) * 0.5 * smoothstep(900.0, 3600.0, distance(fw.xz, cameraPosition.xz)); }
      #endif
      #include <project_vertex>`); };
    const B = (this.mesh = new THREE.BatchedMesh(n, v, ix, mat)); B.name = 'far_world'; B.sortObjects = false; B.frustumCulled = false; B.castShadow = B.receiveShadow = false; B.raycast = () => {}; B.renderOrder = 0;
    const none = shapeGeo({ pos: new Float32Array(9), nrm: new Int8Array(12), col: new Uint8Array(12), idx: new Uint16Array([0, 1, 2]) }); this.slots = {};
    for (const [kind, [k, a, b]] of Object.entries(ROOM)) this.slots[kind] = Array.from({ length: k }, () => { const g = B.addGeometry(none, a, b), id = B.addInstance(g); B.setVisibleAt(id, false); return { g, id, key: null, kind }; });
    this.group.add(B); this.air = this.makeAir(); this.group.add(this.air); this.pieces = new Map(); this.flat = new Set(); this.over = new Set(); this.wait = new Set(); this.asked = false; this.t = 0; this.count = { pieces: 0, tris: 0, air: 0, ms: 0 }; this.lay = new Map();
  }
  // ---- the pieces: key -> { slot, x, y (km), kind, what, near() }
  take(kind, d) { const L = this.slots[kind], f = L.find((s) => !s.key); if (f) return f; let worst = null; for (const s of L) { const p = this.pieces.get(s.key); if (!p || !worst || p.d > worst.d) worst = p || { d: Infinity, slot: s }; } if (worst.d <= d) return null; this.drop(worst.slot.key); return worst.slot; }
  drop(key) { const p = this.pieces.get(key); if (!p) return; this.mesh.setVisibleAt(p.slot.id, false); p.slot.key = null; this.pieces.delete(key); }
  put(key, kind, shape, x, y, d, more = {}) {
    const R = ROOM[kind], s = shape && shape.pos.length / 3 <= R[1] && shape.idx.length <= R[2] ? this.take(kind, d) : null; if (!s) return null; this.drop(key); const g = shapeGeo(shape); this.mesh.setGeometryAt(s.g, g); g.dispose(); s.key = key;
    this.mesh.setMatrixAt(s.id, _m.makeTranslation((x - this.at0.x) * 1000, 0, -(y - this.at0.y) * 1000)); this.mesh.setVisibleAt(s.id, false); const p = { slot: s, x, y, d, tris: shape.idx.length / 3, shown: false, ...more }; this.pieces.set(key, p); return p;
  }
  // which pieces belong to the place he is at; what is not made yet: a few at a time
  choose(km) {
    const realm = realmOf(km.x, km.y), far = (x, y) => Math.hypot(x - km.x, y - km.y); this.realm = realm;
    // (no room for a far square: not asked for again before he has gone on half a km)
    if (!this.overAt || far(this.overAt.x, this.overAt.y) > 0.5) { this.overAt = { x: km.x, y: km.y }; this.over.clear(); }
    for (const [key, p] of this.pieces) { p.d = p.reach ? far(p.x, p.y) : far(p.x + 0.5, p.y + 0.5); if (p.d > (p.reach || SEE) + 0.4 || p.realm !== realm || (p.when && !p.when())) this.drop(key); }
    // the hills
    if (this.phone && !this.asked) {
      const need = []; for (let Y = Math.floor(km.y - SEE); Y <= km.y + SEE; Y++) for (let X = Math.floor(km.x - SEE); X <= km.x + SEE; X++) { const d = far(X + 0.5, Y + 0.5), key = X + ',' + Y; if (d > SEE || this.flat.has(key) || this.over.has(key) || realmOf(X + 0.5, Y + 0.5) !== realm) continue; const p = this.pieces.get(key), segs = this.lite ? 8 : p && p.segs === 16 ? (d < FINE + 0.3 ? 16 : 8) : d < FINE ? 16 : 8; const curtain = d < 1.9; if (!p || p.segs !== segs || (curtain && !p.curtain)) need.push([X, Y, segs, curtain || segs > 8, d]); }
      need.sort((a, b) => a[4] - b[4]); need.length = Math.min(need.length, 10); if (need.length) { this.asked = true; this.worker.run({ type: 'far', what: 'hills', at: need.map((q) => q.slice(0, 4)) }).then((r) => (r.far || []).forEach((s, i) => { const [X, Y, segs, curtain, d] = need[i], key = X + ',' + Y; if (!s) this.flat.add(key); else if (!this.put(key, segs === 16 ? 'fine' : 'hill', s, X, Y, d, { segs, curtain, realm, hill: true, top: s.top, low: s.low })) this.over.add(key); })).finally(() => { this.asked = false; this.at = null; }); }
      this.need = need.length;
    } else if (!this.phone) this.need = 0;
    // one town, village or mark each time: from the same plan as the near one
    const O = {}, H = (x, y) => this.fn.height(x, y); let made = 0; this.airNow = []; const ch = this.chapter();
    for (const s of this.spec.settlements) {
      const d = far(s.x, s.y), reach = s.walled ? TOWN : VILLAGE; if (d > reach || realmOf(s.x, s.y) !== realm) continue; const war = s.kind === 'war_camp', key = 't:' + s.id + (war ? this.land.towns.time(s) : ''); if (war && !this.land.towns.time(s)) continue; let L = this.lay.get(key);
      if (!L && !made) {
        made++; const plan = layout(s, ch, this.spec.spots, H, (x, y) => this.fn.sample(x, y, O).road), base = s.h ?? H(s.x, s.y), g = (x, y) => H(s.x + x / 1000, s.y + y / 1000); L = { lights: [] };
        if (s.walled) { const T = townShape(plan.items, base, this.lite ? 12 : 18); L.shape = T.shape; for (const [x, y, r] of T.gates) L.lights.push([s.x + x / 1000, s.y + y / 1000, base + 7, 2.4, r]); for (const [x, y, r, h] of T.homes) L.lights.push([s.x + x / 1000, s.y + y / 1000, base + h, 1.1, r]); if (CROWNS[s.id] && T.house) { const C = crownShape(...CROWNS[s.id], T.house, Math.max(base, g(T.house.x, T.house.y))); L.crown = C.shape; L.top = C.top; L.sink = [s.x + T.house.x / 1000, s.y + T.house.y / 1000, C.foot]; if (C.fire) L.lights.push([s.x + C.fire[0] / 1000, s.y - C.fire[2] / 1000, C.fire[1], 4]); } }
        else { L.shape = villageShape(plan.items, g, 12); for (const f of plan.items.filter((t) => /^(fire|altar|well)$/.test(t.k)).slice(0, war ? 7 : 1)) L.lights.push([s.x + f.x / 1000, s.y + f.y / 1000, g(f.x, f.y) + 1.5, 1.6]); if (/ashrama|camp|village|hamlet/.test(s.kind) && hash2(Math.round(s.x * 100), Math.round(s.y * 100), 316) < 0.5) L.smoke = [s.x, s.y, base + 3, 1]; }
        this.lay.set(key, L);
      }
      if (!L) { this.need++; continue; } if (L.shape && !this.pieces.has(key)) this.put(key, s.walled ? 'town' : 'small', L.shape, s.x, s.y, d, { reach, realm, town: s, size: s.size * 0.5 }); if (L.crown && !this.pieces.has('c:' + key)) this.put('c:' + key, 'crown', L.crown, s.x, s.y, d, { reach, realm, crown: true, sink: L.sink, up: 1 });
      for (const l of L.lights) this.airNow.push({ k: 1, x: l[0], y: l[1], h: l[2], w: l[3], out: l[4] || 5, d, key }); if (L.smoke && d > 0.12) this.airNow.push({ k: 0, x: L.smoke[0], y: L.smoke[1], h: L.smoke[2], w: L.smoke[3], d });
    }
    for (const [i, m] of MARKS.entries()) {
      const d = far(m.x, m.y), reach = m.what === 'none' ? TOWN : MARK; if (d > (m.smoke ? TOWN : reach) || realmOf(m.x, m.y) !== realm || (m.ch && (ch < m.ch[0] || ch > m.ch[1]))) continue; const h = m.h ?? (m.h = H(m.x, m.y)), when = m.ch ? () => this.chapter() >= m.ch[0] && this.chapter() <= m.ch[1] : null;
      for (const tree of [true, false]) { const key = `m:${i}${tree ? 't' : ''}`; if (d > reach || this.pieces.has(key) || (tree && !/banyan|palms/.test(m.what)) || (!tree && m.what === 'palms')) continue; const s = markShape(m, h, tree); if (s) this.put(key, 'small', s, m.x, m.y, d, { reach, realm, when, tree, mark: m }); }
      if (m.smoke) this.airNow.push({ k: 0, x: m.x, y: m.y, h: h + 2, w: m.smoke, d, black: m.black }); if (m.birds) for (let b = 0; b < m.birds; b++) this.airNow.push({ k: 2, x: m.x, y: m.y, h: h + 34 + b * 9, w: b, d }); if (m.fire) this.airNow.push({ k: 1, x: m.x, y: m.y, h: h + 1.5, w: 2, d });
    }
    { const F = this.land.parts && this.land.parts.on && this.land.parts.on.finds; if (F) F.air(km, this.airNow, H, (x, y) => realmOf(x, y) === realm); }          // (over the finds and the roadside scenes: game/finds.js)
    if (this.lay.size > 60) for (const k of this.lay.keys()) { if (!this.pieces.has(k)) this.lay.delete(k); if (this.lay.size <= 40) break; }
    this.fillAir();
  }
  // what is drawn near is not drawn far
  hide(km) {
    const T = this.land.terrain, W = this.land.towns, tiles = this.world.tiles, B = this.mesh, seen = []; let tris = 0, n = 0;
    for (const [key, p] of this.pieces) {
      let on = true, w = 0; if (p.hill) { const c = T.chunks.get(key); w = worth(p.top, p.low, this.eye, Math.hypot(p.x + 0.5 - km.x, p.y + 0.5 - km.y), this.lite); on = !(c && c.mesh && c.mesh.visible) && w > 1; if (on) for (const e of tiles.values()) if (e.tile.x === p.x && e.tile.y === p.y && e.group.visible) { on = false; break; } }
      else if (p.town) { const s = p.town; on = !(this.lite && Math.hypot(p.x - km.x, p.y - km.y) > TOWN_LITE) && !W.places.has(s.id) && !(W.builtSquare(s.x, s.y) && Math.hypot(s.x - km.x, s.y - km.y) < 1.5 && this.shells(s)); }
      else if (p.sink) { const k = crownRise(Math.hypot(p.sink[0] - km.x, p.sink[1] - km.y)); on = k > 0.01; if (on && k !== p.up) B.setMatrixAt(p.slot.id, _m.makeScale(1, k, 1).setPosition((p.x - this.at0.x) * 1000, p.sink[2] * (1 - k), -(p.y - this.at0.y) * 1000)); p.up = k; }          // (into the palace's roof)
      else if (p.tree) on = Math.hypot(p.x - km.x, p.y - km.y) > 0.42;
      p.on = on; if (on) { const m = p.hill ? 0.5 : 0, dx = p.x + m - km.x, dy = p.y + m - km.y; seen.push({ p, az: Math.atan2(dx, dy), half: Math.atan2(p.hill ? 0.7 : p.size || 0.05, Math.hypot(dx, dy)), tris: p.tris, w: p.hill ? w : p.town ? (p.town.walled ? 200 : 100) - Math.hypot(dx, dy) : 0 }); }          // (after the hills the farthest villages, and last the farthest walls; the roof with the flag stays)
    }
    for (const q of spare(seen, this.lite ? MOST.lite : MOST.full)) q.p.on = false;          // (between many hills the least of them stay away)
    for (const p of this.pieces.values()) { if (p.on !== p.shown) { p.shown = p.on; B.setVisibleAt(p.slot.id, p.on); } if (p.on) { n++; tris += p.tris; } }
    B.visible = n > 0 && !this.off; this.air.visible = this.count.air > 0 && !this.off; this.count.pieces = n; this.count.tris = tris;
  }
  // which way the water lies beyond the near picture (phone.js phBeyond gives it the river's colour): from 350 m to 1.4 km, 24 ways.  Two rivers on two sides: neither
  wet(km) {
    let x = 0, z = 0, all = 0; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, u = Math.sin(a), v = Math.cos(a); let w = 0; for (const d of [0.35, 0.5, 0.7, 1, 1.4]) if (this.fn.height(km.x + u * d, km.y + v * d) < WATER_Y) w += 0.25; w = Math.min(1, w); x += u * w; z -= v * w; all += w; }
    const half = all / 24 * Math.PI, l = Math.hypot(x, z), one = all > 0 ? l / all / Math.max(0.05, Math.sin(half) / Math.max(half, 0.01)) : 0;
    return all < 0.8 ? { ...this.wetTo, w: 0 } : half > 2.8 ? { x: 0, y: 1, z: -2, w: 1 } : { x: x / l, y: z / l, z: Math.cos(half), w: smooth(0.55, 0.85, one) };
  }
  // the built town's own shells are there (landmarks.js: from when its tile first came in)
  shells(s) { const L = this.world.far; if (!L || !L.tiles) return true; for (const t of L.tiles.values()) if (Math.abs(t.x + 0.5 - s.x) < 1 && Math.abs(t.y + 0.5 - s.y) < 1) return true; return false; }
  update(f) {
    const t0 = performance.now(), O = this.world.origin, km = f.hero || f.km; this.mesh.position.set((this.at0.x - O.x) * 1000, 0, -(this.at0.y - O.y) * 1000); this.air.position.copy(this.mesh.position); this.time = (this.time || 0) + (f.dt || 0); this.U.uTime.value = this.time % 3600; this.U.uDark.value = PH.hazeSharp.y;
    if (this.wetTo) { const W = PH.hazeWet, T = this.wetTo, k = this.wetNow ? 1 : Math.min(1, (f.dt || 0) * 1.5); this.wetNow = false; for (const c of ['x', 'y', 'z']) W[c] += (T[c] - W[c]) * k; PH.hazeSea.w += (T.w - PH.hazeSea.w) * k; }
    this.t -= f.dt || 0.016; if (this.t > 0) return; this.t = 0.2; if (!this.land.terrain.stats.built) return;
    // the snow of the Himavat: from the plains of the north and from Gandhara, not from Magadha, Anarta and the ravines in the south
    const realm = realmOf(km.x, km.y), lite = f.viewDist > 0 && f.viewDist <= 260; if (lite !== this.lite) { this.lite = lite; this.at = null; }
    this.land.terrain.snow(realm === 'heart' ? smooth(0.9, 2.4, km.y) : realm === 'gandhara' ? 1 : 0);
    if (!this.at || this.need || Math.hypot(this.at.x - km.x, this.at.y - km.y) > 0.06 || this.realm !== realm || this.ch !== this.chapter()) { this.at = { x: km.x, y: km.y }; this.ch = this.chapter(); this.eye = this.fn.height(km.x, km.y) + 3; if (!this.wetAt || Math.hypot(this.wetAt.x - km.x, this.wetAt.y - km.y) > 0.05) { this.wetNow = !this.wetAt || Math.hypot(this.wetAt.x - km.x, this.wetAt.y - km.y) > 0.3; this.wetAt = { x: km.x, y: km.y }; this.wetTo = this.wet(km); } this.choose(km); } this.hide(km); this.count.ms = Math.max(this.count.ms * 0.98, performance.now() - t0);
  }

  // ---- what is in the air: smoke that leans with the wind, a light at a gate or a fire, birds: each a flat picture made in the shader
  makeAir() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.airAt = new THREE.InstancedBufferAttribute(new Float32Array(AIR * 3), 3); this.airOf = new THREE.InstancedBufferAttribute(new Float32Array(AIR * 4), 4); g.setAttribute('aAt', this.airAt); g.setAttribute('aOf', this.airOf); g.instanceCount = 0;
    const U = (this.U = { ...phoneUniforms(), uTime: { value: 0 }, uDark: { value: 0 }, uNoise: GROUND_U.uNoise, uSmoke: { value: new THREE.Color(0.5, 0.48, 0.46) } });
    const m = new THREE.ShaderMaterial({ uniforms: U, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec3 aAt; attribute vec4 aOf; uniform float uTime, uDark; varying vec2 vQ; varying vec4 vOf;
#include <common>
#include <fog_pars_vertex>
void main() {
  vQ = vec2(position.x * 2.0, position.y); vOf = aOf; vec4 c = modelMatrix * vec4(aAt, 1.0); vec3 to = c.xyz - cameraPosition; float dist = max(length(to), 1.0); vec2 side = normalize(vec2(-to.z, to.x)); vec3 p = c.xyz;
  if (aOf.x < 0.5) { float tall = 32.0 + 22.0 * aOf.y * aOf.y, w = (2.6 + 2.6 * aOf.y * aOf.y) * (0.35 + 1.5 * position.y); p.xz += side * position.x * 2.0 * w; p.y += position.y * tall; p.x += position.y * position.y * tall * 0.42; p.z -= position.y * position.y * tall * 0.16; }
  else if (aOf.x < 1.5) { float w = max(aOf.y * 1.6, dist * (0.006 + 0.0034 * min(aOf.y, 2.4))); p.xz += side * position.x * 2.0 * w; p.y += (position.y - 0.5) * 2.0 * w; p -= normalize(to) * min(aOf.z, dist * 0.2); if (uDark < 0.02) p = c.xyz; }
  else { float a = uTime * 0.22 + aOf.w * 6.28, R = 26.0 + 11.0 * aOf.y; p += vec3(cos(a) * R, 4.0 * sin(uTime * 0.13 + aOf.w * 9.0), sin(a) * R); float w = max(1.1, dist * 0.0022); p.xz += side * position.x * 2.0 * w; p.y += (position.y - 0.5) * 2.0 * w; }
  vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
      fragmentShader: `uniform float uTime, uDark; uniform sampler2D uNoise; uniform vec3 uSmoke; varying vec2 vQ; varying vec4 vOf;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec3 c = vec3(0.0); float a = 0.0;
  #ifdef USE_FOG
  float dist = length(vFogDir), thin = phFar(dist); vec3 air = phScatter(vFogDir / max(dist, 1.0)); float lit = dot(air, vec3(0.33));
  #else
  float dist = 100.0, thin = 0.3; vec3 air = vec3(0.6); float lit = 0.6;
  #endif
  if (vOf.x < 0.5) {
    float n = texture2D(uNoise, vec2(vQ.x * 0.16 + vOf.w, vQ.y * 0.5 - uTime * 0.013)).r * 0.6 + texture2D(uNoise, vec2(vQ.x * 0.36 - vOf.w, vQ.y * 1.3 - uTime * 0.03)).g * 0.4, e = 1.0 - smoothstep(0.25, 1.0, abs(vQ.x + (n - 0.5) * 0.9));
    a = e * smoothstep(0.0, 0.05, vQ.y) * pow(1.0 - vQ.y, 1.15) * smoothstep(0.22, 0.62, n + 0.12) * (0.5 + 0.17 * vOf.y) * (1.0 - 0.2 * thin) * smoothstep(40.0, 130.0, dist); c = mix(uSmoke * lit * (vOf.z > 0.5 ? 0.3 : 0.8), air * vec3(0.7, 0.8, 0.93), thin * 0.6); c += vec3(0.5, 0.16, 0.03) * uDark * exp(-vQ.y * 11.0) * 0.6;
  } else if (vOf.x < 1.5) {
    float r = length(vec2(vQ.x, vQ.y * 2.0 - 1.0)); a = (exp(-r * r * 12.0) * 1.7 + 0.3 * exp(-r * r * 4.0)) * (1.0 - smoothstep(0.8, 1.0, r)); a *= uDark * (0.86 + 0.14 * sin(uTime * 7.0 + vOf.w * 40.0)) * (1.0 - 0.35 * thin) * smoothstep(60.0, 260.0, dist); a = min(a, 1.0); c = vec3(1.0, 0.36, 0.06) * 2.0;
  } else {
    float f = 0.32 * sin(uTime * (3.0 + vOf.w * 2.0) + vOf.w * 20.0) * step(0.55, fract(uTime * 0.11 + vOf.w)), y = vQ.y * 2.0 - 1.0 - (0.18 + f) * abs(vQ.x) + 0.1; a = (1.0 - smoothstep(0.05, 0.16, abs(y) + 0.05 * abs(vQ.x))) * (1.0 - smoothstep(0.85, 1.0, abs(vQ.x))) * (1.0 - uDark) * (1.0 - 0.5 * thin); c = mix(vec3(0.03), air, thin * 0.5);
  }
  if (a < 0.004) discard; gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef TONE_MAPPING
  // (a light takes the place of the blue behind it and keeps its own colour: added to a night sky, and through the night's exposure, it was white)
  if (vOf.x > 0.5 && vOf.x < 1.5) gl_FragColor.rgb = mix(vec3(1.0, 0.55, 0.2), vec3(1.0, 0.82, 0.5), smoothstep(0.75, 1.0, a));
  #endif
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}` });
    m.name = 'far_air'; const q = new THREE.Mesh(g, m); q.name = 'far_air'; q.frustumCulled = false; q.renderOrder = 2; q.raycast = () => {}; q.castShadow = false; return q;
  }
  fillAir() {
    const L = this.airNow.sort((a, b) => a.d - b.d).slice(0, AIR); L.forEach((q, i) => { this.airAt.setXYZ(i, (q.x - this.at0.x) * 1000, q.h, -(q.y - this.at0.y) * 1000); this.airOf.setXYZW(i, q.k, q.w, q.k === 1 ? q.out : q.black ? 1 : 0, hash2(Math.round(q.x * 1000), Math.round(q.y * 1000) + i * (q.k === 2), 317)); });
    this.airAt.needsUpdate = this.airOf.needsUpdate = true; this.air.geometry.instanceCount = L.length; this.air.visible = L.length > 0; this.count.air = L.length;
  }
  // a mast, a post, the pole of a flag: solid.  p: a scene point
  bump(p, pad = 0) {
    const O = this.world.origin, x = O.x + p.x / 1000, y = O.y - p.z / 1000; for (const m of MARKS) { if (m.what === 'none' || Math.abs(m.x - x) > 0.02 || Math.abs(m.y - y) > 0.02) continue; const dx = (x - m.x) * 1000, dz = -(y - m.y) * 1000; if (m.h !== undefined && p.y > m.h + 30) continue; for (const [a, b, r] of markSolid(m)) if ((dx - a) ** 2 + (dz - b) ** 2 < (r + pad) ** 2) return 'solid'; }
    return null;
  }
  testApi() { return { ...this.count, need: this.need, realm: this.realm, made: [...this.pieces].map(([k, p]) => ({ k, x: p.x, y: p.y, d: +p.d.toFixed(2), shown: p.shown, tris: p.tris, up: p.up })) }; }
}
export function make(o) { return new FarWorld(o); }
