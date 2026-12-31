// What stands in the last pictures of the fourteen endings (ending_scene.js; docs/design/28-endings.md part 4): the gate of the school, the rain,
// the wheel that turns, the black field and its green strip, the mongoose in the rice, the fire that goes out, the snow, the river of lamps ...
// Everything is made here from the plain shapes the game has (prop_plain.js); nothing is loaded.  Each set is one painted mesh, a few
// flames and at most two or three things that move.
//   SETS_END[id](B)      B: the bench (below) -> update(t, dt, k) or nothing.  k: how far the cards are, 0 at the first, 1 at the last
// The picture's own axes: x metres to the right, z metres toward the camera (so "on" is -z), y up from the ground in the middle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHAPES, part, plainMat } from './prop_plain.js';
import { burns } from '../render/burning.js';
import { makeFlame } from '../render/flame.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), WATER = 0.65;
const C = { wood: 0x6b4a2c, dark: 0x4a321e, clay: 0x9a5b3a, wet: 0x7a4630, lime: 0xe9e0cd, linen: 0xe6dcc4, gold: 0xd9a23a, red: 0x9c2f22, plum: 0x6a3550, iron: 0x6a6a70, straw: 0xc2a45c, stone: 0x8d8574, leaf: 0x4f6b3a, ash: 0x1d1917, rice: 0xf0e8d4, jute: 0xb09468, blue: 0x2f4a6e };
const cyl = (r, h, n = 8, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), ball = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, a, b);
const lathe = (pts, n = 14) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const rnd = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

let soft = null;
function softTexture() {
  if (soft) return soft; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.62)'); g.addColorStop(0.6, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); soft = new THREE.CanvasTexture(c); return soft;
}

export class Bench {
  // E: the scene (its g, o, A); all it makes hangs on `group`
  constructor(E, group) { this.E = E; this.group = group; this.P = []; this.flames = []; this.own = []; }
  at(x, z) { const E = this.E; return E.o.clone().addScaledVector(E.A.right, x).addScaledVector(E.A.on, -z); }
  y(x, z) { const h = this.E.g.ground(this.at(x, z)); return h === null ? 0 : h - this.E.o.y; }
  part(geo, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { part(this.P, geo, c, x, y, z, rx, ry, rz); }
  // a plain shape by its name; y: from the ground there (or `from`, a height over the middle)
  thing(name, x, z, ry = 0, { up = 0, from = null, scale = 1, c } = {}) {
    const Q = []; Q.flames = []; if (c === undefined) SHAPES[name](Q, 0, 0); else SHAPES[name](Q, 0, 0, c); const y = (from === null ? this.y(x, z) : from) + up, m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(scale, scale, scale));
    for (const q of Q) { if (q.attributes.stuff) q.deleteAttribute('stuff'); q.applyMatrix4(m); this.P.push(q); } for (const [a, b, d, h] of Q.flames) { const p = V(a, b, d).applyMatrix4(m); this.flame(p.x, p.y, p.z, h * scale); }
  }
  // a flame with its light on the ground; kind: burning.js
  flame(x, y, z, h, kind = h > 0.45 ? 'fire' : h > 0.2 ? 'torch' : 'hand') { const f = makeFlame(h), low = y - this.y(x, z) < 0.5; if (low) { const o = new THREE.Object3D(); o.position.y = (h > 0.45 ? 0.42 : 0.18) / (h * 1.25); f.add(o); burns(o, kind); } else burns(f, kind); f.position.set(x, y, z);          // (the glow of a low flame ended on the ground in a straight line: from a hand higher it fades away)
    this.group.add(f); this.flames.push(f); return f; }
  // all parts so far in one body
  body(cast = true) { if (!this.P.length) return null; const m = new THREE.Mesh(mergeGeometries(this.P, false), plainMat); for (const q of this.P) q.dispose(); this.P = []; m.castShadow = cast; m.receiveShadow = true; this.group.add(m); return m; }
  mat(m) { this.own.push(m); return m; }
  mesh(geo, m) { const o = new THREE.Mesh(geo, m); this.group.add(o); return o; }
  // a sheet over the ground that fades out at its edge: burnt earth, snow, mud.  colour(x, z, n) -> [r, g, b, a]
  sheet(r, step, colour, lift = 0.03) {
    const n = Math.ceil(r / step), pos = [], ink = [], idx = [], W = n * 2 + 1;
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const x = i * step, z = j * step, q = Math.sin(x * 1.9 + z * 0.7) * Math.sin(z * 1.3 - x * 0.4) * 0.5 + Math.sin(x * 5.1 + z * 3.3) * 0.25; pos.push(x, this.y(x, z) + lift, z); const c = colour(x, z, q), d = Math.hypot(x, z) + q * step * 2; ink.push(c[0], c[1], c[2], c[3] * (1 - smooth(r * 0.72, r * 0.98, d))); }
    for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 4)); g.setIndex(idx); g.computeVertexNormals();
    const m = this.mesh(g, this.mat(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }))); m.receiveShadow = true; m.renderOrder = 1; return m;
  }
  // puddles: [x, z, half width, half depth]
  puddles(list, c = 0x23262a, seen = 0.82, rough = 0.08) {
    const Q = []; for (const [x, z, w, d] of list) { const g = new THREE.CircleGeometry(1, 18).rotateX(-PI / 2), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const a = i * 1.7 + x * 3, k = 0.82 + 0.18 * Math.sin(a) * Math.cos(a * 0.6); p.setXYZ(i, p.getX(i) * k, 0, p.getZ(i) * k); } g.scale(w, 1, d); g.translate(x, this.y(x, z) + 0.035, z); g.computeVertexNormals(); Q.push(g); }
    const m = this.mesh(mergeGeometries(Q, false), this.mat(new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0.1, transparent: true, opacity: seen, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }))); m.renderOrder = 2; return m;
  }
  // soft round spots: smoke, dust, snow, lights.  place(i, t) -> [x, y, z]
  spots(n, size, c, opacity, place, { add = false } = {}) {
    const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const p = new THREE.Points(g, this.mat(new THREE.PointsMaterial({ map: softTexture(), color: c, size, sizeAttenuation: true, transparent: true, opacity, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }))); p.frustumCulled = false; this.group.add(p);
    const go = (t) => { for (let i = 0; i < n; i++) a.set(place(i, t), i * 3); g.attributes.position.needsUpdate = true; }; go(0); p.userData.go = go; return p;
  }
  // rain: thin lines that fall round the middle
  rain(n = 520, w = 13, h = 7, d = 14) {
    const R = rnd(11), L = Array.from({ length: n }, () => [(R() - 0.5) * w, R() * h, (R() - 0.35) * d, 7 + R() * 3]), a = new Float32Array(n * 6), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const o = new THREE.LineSegments(g, this.mat(new THREE.LineBasicMaterial({ color: 0xa9bccd, transparent: true, opacity: 0.34, depthWrite: false }))); o.frustumCulled = false; this.group.add(o);
    return (t) => { L.forEach(([x, y, z, v], i) => { const yy = ((y - t * v) % h + h) % h; a.set([x, yy, z, x - 0.02, yy + 0.24, z], i * 6); }); g.attributes.position.needsUpdate = true; };
  }
  free() { this.group.traverse((o) => { if (o.geometry && !o.isSprite) o.geometry.dispose(); }); for (const m of this.own) { if (m.userData.map) m.userData.map.dispose(); m.dispose(); } if (this.group.parent) this.group.parent.remove(this.group); }
}

// a fence of bamboo from (ax, az) to (bx, bz)
function fence(B, ax, az, bx, bz) {
  const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.3)), ry = -Math.atan2(bz - az, bx - ax);
  for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; B.part(cyl(0.045, 1.25, 6), C.wood, x, B.y(x, z) + 0.6, z); }
  for (let i = 0; i < n; i++) { const x = ax + (bx - ax) * (i + 0.5) / n, z = az + (bz - az) * (i + 0.5) / n; for (const y of [0.5, 1.0]) B.part(cyl(0.028, L / n + 0.12, 5), C.jute, x, B.y(x, z) + y, z, 0, ry, PI / 2); }
}
// a low wall of mud between two points
function mud(B, ax, az, bx, bz, h, c = 0xa88460) {
  const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.2)), ry = -Math.atan2(bz - az, bx - ax);
  for (let i = 0; i < n; i++) { const x = ax + (bx - ax) * (i + 0.5) / n, z = az + (bz - az) * (i + 0.5) / n, k = h - 0.12 * ((i * 7) % 3), y = B.y(x, z); B.part(box(L / n + 0.02, k + 0.5, 0.36), c, x, y + k / 2 - 0.25, z, 0, ry); B.part(cyl(0.19, L / n + 0.02, 9).scale(1, 1, 0.55).rotateZ(PI / 2), 0xb5916a, x, y + k, z, 0, ry); }
}
// what it does in the last picture of the feast (t: seconds, k: 0..1 of the scene; the camera stands on the side of +z): it rolls from side to side in the
// rice, stands with its golden side to us, its nose to the man, and looks round; then it turns and goes out by the way it came
export function mongooseAt(t, k) {
  const roll = 1 - smooth(0.42, 0.5, k), look = smooth(0.42, 0.5, k) * (1 - smooth(0.62, 0.7, k)), go = smooth(0.62, 1, k), a = Math.sin(t * 1.5) * 1.2 * roll;
  return { yaw: 1.35 + 0.35 * Math.sin(t * 0.7) * look - 2.18 * smooth(0.62, 0.7, k), roll: a, x: 0.05 + Math.sin(t * 1.5) * 0.16 * roll - go * 2.1, y: 0.02 + 0.16 * Math.abs(Math.sin(a / 2)) + (go > 0 && go < 1 ? 0.025 * Math.abs(Math.sin(t * 9)) : 0), z: go * 1.9 };
}
// the mongoose of the last book: on one side gold, brown on the other
export function mongoose() {
  const P = [], f = (g, x, y, z, rx = 0, ry = 0, rz = 0) => part(P, g, 0xffffff, x, y, z, rx, ry, rz), N = 12;
  // one long body from the nose to the end of the tail: [z, height of its middle, half its width, half its height]
  const S = [[0.4, 0.124, 0.004, 0.004], [0.388, 0.126, 0.012, 0.011], [0.35, 0.135, 0.021, 0.019], [0.312, 0.15, 0.034, 0.031], [0.275, 0.163, 0.043, 0.04], [0.235, 0.165, 0.045, 0.043], [0.19, 0.156, 0.041, 0.042], [0.13, 0.142, 0.05, 0.054], [0.05, 0.142, 0.054, 0.062], [-0.04, 0.15, 0.058, 0.068], [-0.12, 0.146, 0.062, 0.067], [-0.185, 0.13, 0.052, 0.056], [-0.24, 0.111, 0.034, 0.036], [-0.33, 0.09, 0.027, 0.027], [-0.43, 0.074, 0.02, 0.02], [-0.54, 0.066, 0.012, 0.012], [-0.62, 0.07, 0.001, 0.001]], pos = [];
  const at = ([z, y, w, h], i) => { const t = i / N * 2 * PI; return [Math.sin(t) * w, y + Math.cos(t) * h, z]; };
  for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < N; i++) for (const [u, v] of [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]]) pos.push(...at(S[k + u], i + v));
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.computeBoundingBox(); const q = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < q.count; i++) { const e = S.reduce((a, c) => (Math.abs(c[0] - q.getZ(i)) < Math.abs(a[0] - q.getZ(i)) ? c : a)), x = q.getX(i), y = q.getY(i) - e[1], l = Math.hypot(x, y) || 1; m.setXYZ(i, x / l, y / l, 0); } f(g, 0, 0, 0); }
  for (const s of [-1, 1]) {
    f(ball(0.017, 7, 5).scale(0.9, 1, 0.45), s * 0.034, 0.203, 0.222); f(ball(0.036, 8, 6).scale(0.7, 1.15, 1.1), s * 0.04, 0.115, -0.13); f(ball(0.026, 7, 5).scale(0.7, 1.2, 1), s * 0.036, 0.105, 0.115);
    f(cyl(0.012, 0.09, 6), s * 0.045, 0.05, 0.12); f(cyl(0.013, 0.075, 6), s * 0.047, 0.045, -0.145, 0.25); for (const z of [0.132, -0.142]) f(ball(0.016, 7, 4).scale(0.9, 0.5, 1.6), s * 0.046, 0.009, z);
  }
  const g = mergeGeometries(P, false), p = g.attributes.position, c = g.attributes.color, a = new THREE.Color(0xd9920f), b = new THREE.Color(0x5c4530), R = rnd(17), wide = (z) => { const k = Math.max(1, S.findIndex((r) => r[0] <= z)), a = S[k - 1], b = S[k]; return b[2] + (a[2] - b[2]) * (z - b[0]) / (a[0] - b[0]); };          // (the brown goes over the back: from any side one sees both)
  for (let i = 0; i < p.count; i += 3) { const gold = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 < -0.42 * wide((p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3), q = gold ? a : b, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, s = (y < 0.03 ? 0.55 : y < 0.07 && z > -0.2 ? 0.75 : 1) * (gold ? 1.12 : 1); for (let k = 0; k < 3; k++) { const l = s * (0.82 + 0.36 * R()); c.setXYZ(i + k, q.r * l, q.g * l, q.b * l); } }
  const E = [g]; for (const s of [-1, 1]) part(E, ball(0.0075, 6, 5), 0x0c0806, s * 0.034, 0.174, 0.291); part(E, ball(0.009, 6, 5), 0x1c1210, 0, 0.127, 0.396); return new THREE.Mesh(mergeGeometries(E, false), plainMat);
}
// a round hut with a roof of thatch: two layers, a ragged edge, a dark door toward the turn `ry`; snow: a white cap
function hut(B, x, z, ry, k = 1, snow = false) {
  const y = B.y(x, z), R = rnd(41), tone = [0x7d6538, 0x8c7242, 0x6a5530, 0x9a8050]; B.part(cyl(1.55 * k, 1.7 * k, 14, 1.45 * k), 0x9c7f5c, x, y + 0.8 * k, z); B.part(cyl(1.62 * k, 0.28 * k, 14, 1.56 * k), 0x77593c, x, y + 0.1 * k, z);
  B.part(new THREE.ConeGeometry(2.15 * k, 1.25 * k, 16), tone[0], x, y + 2.1 * k, z); B.part(new THREE.ConeGeometry(1.35 * k, 1.1 * k, 16), tone[1], x, y + 2.62 * k, z); B.part(ball(0.13 * k), tone[2], x, y + 3.2 * k, z);
  for (const [n, r0, h0, tilt] of [[46, 1.98, 1.5, 0.98], [30, 1.22, 2.2, 0.9]]) for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + R() * 0.06, r = r0 * k; B.part(box(0.2 * k, 0.6 * k + R() * 0.14, 0.03).rotateX(-tilt).rotateY(a), tone[i % 4], x + Math.sin(a) * r, y + (h0 + 0.09) * k, z + Math.cos(a) * r); }
  const s = Math.sin(ry), c = Math.cos(ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c]; { const [u, v] = at(0, 1.56 * k); B.part(box(0.78 * k, 1.35 * k, 0.16), 0x1d140d, u, y + 0.7 * k, v, 0, ry); } for (const q of [-0.46, 0.46]) { const [u, v] = at(q * k, 1.63 * k); B.part(cyl(0.055 * k, 1.5 * k, 7), C.wood, u, y + 0.75 * k, v); } { const [u, v] = at(0, 1.63 * k); B.part(cyl(0.05 * k, 1.15 * k, 7), C.wood, u, y + 1.42 * k, v, PI / 2, 0, ry + PI / 2); }
  if (snow) { B.part(new THREE.ConeGeometry(1.98 * k, 1.16 * k, 16, 1, true), 0xeef3fa, x, y + 2.27 * k, z); B.part(new THREE.ConeGeometry(1.32 * k, 1.12 * k, 16, 1, true), 0xf4f8fd, x, y + 2.72 * k, z); }
}
const leafPlate = (B, x, z, food = true) => { B.part(ball(0.24, 12, 4).scale(1.15, 0.12, 0.8), 0x4c7a34, x, 0.06, z); if (food) { B.part(ball(0.12, 9, 6).scale(1, 0.6, 1), C.rice, x, 0.09, z); B.part(ball(0.05, 7, 5), 0xc8792a, x + 0.13, 0.1, z + 0.05); B.part(ball(0.045, 7, 5), 0xa33a2c, x - 0.12, 0.1, z - 0.04); } };
const cushion = (B, x, z, c) => { B.part(ball(0.4, 14, 6).scale(1, 0.24, 1), c, x, 0.09, z); B.part(new THREE.TorusGeometry(0.36, 0.022, 5, 20).rotateX(PI / 2), C.gold, x, 0.1, z); };

export const SETS_END = {
  // the gate of the school, open; a fence; the bows of the day on their stand
  dharma(B) {
    const z = -3.5, gx = -0.9, y = B.y(gx, z); for (const s of [-1, 1]) { B.part(cyl(0.12, 2.9, 9, 0.1), C.wood, gx + s * 1.35, y + 1.4, z); B.part(ball(0.13), C.gold, gx + s * 1.35, y + 2.92, z);
      const hx = gx + s * 1.3, a = s * 1.18; for (let i = 0; i < 5; i++) B.part(box(0.19, 1.9, 0.05), i % 2 ? C.wood : 0x7a5632, hx + s * Math.cos(a) * (0.12 + i * 0.21) * 1, y + 1.03, z - Math.abs(Math.sin(a)) * (0.12 + i * 0.21), 0, s > 0 ? a : a, 0); }
    B.part(box(3.3, 0.18, 0.2), C.dark, gx, y + 2.55, z); B.part(box(3.6, 0.1, 0.5), C.straw, gx, y + 2.72, z); for (let i = 0; i < 13; i++) B.part(new THREE.OctahedronGeometry(1).scale(0.07, 0.15, 0.02), i % 3 ? 0x6f7f3c : 0xd08a30, gx - 1.2 + i * 0.2, y + 2.33 - 0.05 * (i % 2), z + 0.12);
    fence(B, gx - 1.5, z, -6.2, z + 0.5); fence(B, gx + 1.5, z, 5.6, z - 0.4);
    const bx = 2.35, bz = -2.1, by = B.y(bx, bz); for (const s of [-0.6, 0.6]) B.part(cyl(0.04, 1.2, 6), C.wood, bx + s, by + 0.6, bz); B.part(cyl(0.035, 1.4, 6), C.wood, bx, by + 1.1, bz, 0, 0, PI / 2); for (let i = 0; i < 3; i++) B.part(new THREE.TorusGeometry(0.62, 0.02, 5, 16, 2.1), C.dark, bx - 0.4 + i * 0.4, by + 0.62, bz + 0.5, 0, PI / 2 + 0.1, -1.05);
    B.body();
  },
  // night and rain: one lamp under a little roof, water on the stones, a folded cloak in the young guard's hands
  kuru(B) {
    const x = -1.75, z = -0.7, y = B.y(x, z); B.part(cyl(0.07, 2.1, 8), C.wood, x, y + 1.05, z); B.part(new THREE.ConeGeometry(0.5, 0.3, 4), C.straw, x, y + 2.45, z, 0, PI / 4); for (const [a, b] of [[-0.2, -0.2], [0.2, 0.2]]) B.part(cyl(0.02, 0.36, 5), C.wood, x + a, y + 2.26, z + b); B.part(lathe([[0, 0], [0.12, 0.02], [0.17, 0.09], [0.14, 0.09]]), C.clay, x, y + 2.1, z); B.flame(x, y + 2.16, z, 0.3, 'fire');
    B.part(box(0.36, 0.09, 0.26), 0x7a3b2c, 0.02, B.y(0, -1.45) + 1.13, -1.42, 0, 0.1); B.part(box(0.34, 0.05, 0.24), 0x8a4a36, 0.02, B.y(0, -1.45) + 1.19, -1.42, 0, 0.16);
    B.body(); B.puddles([[-0.9, 0.3, 0.8, 0.3], [1.5, -0.1, 0.55, 0.22], [0.1, -0.75, 0.6, 0.2], [-2.7, -1.0, 0.6, 0.25], [2.8, -1.4, 0.7, 0.25]], 0x0c0f14, 0.55, 0.3);
    const fall = B.rain(); return (t) => fall(t);
  },
  // the morning after the water: mud, what the river left, and the wheel that turns again under a crooked pot
  soldier(B) {
    B.sheet(7.5, 0.5, (x, z, q) => [0.2 + q * 0.03, 0.135 + q * 0.02, 0.085, 0.72]); B.puddles([[-1.9, 0.9, 0.8, 0.4], [2.3, 0.6, 0.7, 0.35], [-2.8, -1.6, 0.9, 0.5], [1.9, -2.6, 1.0, 0.45]], 0x5a4632);
    B.thing('logs', 3.1, -2.4, 0.7); B.thing('branch', -3.2, -0.4, 0.4); B.thing('basket', 2.7, -0.7, 1); for (const [x, z, s] of [[-2.6, -2.7, 0.9], [-2.0, -3.0, 1.1], [-3.2, -3.1, 1]]) B.part(lathe([[0, 0], [0.16, 0.02], [0.25, 0.2], [0.2, 0.36], [0.12, 0.42], [0.17, 0.48]], 12).scale(s, s, s), C.clay, x, B.y(x, z), z, 0.05, 0, 0.09 * (x > -2.4 ? 1 : -1));
    B.part(cyl(0.12, 0.3, 9, 0.2), C.stone, 0, 0.14, 0); B.body();
    // the wheel and the pot on it, a little to one side
    const P = []; part(P, cyl(0.46, 0.1, 22), 0x6b5038, 0, 0.32, 0); for (let i = 0; i < 6; i++) part(P, box(0.05, 0.02, 0.34), C.dark, Math.sin(i * 1.047) * 0.26, 0.378, Math.cos(i * 1.047) * 0.26, 0, i * 1.047); const pot = lathe([[0, 0], [0.13, 0], [0.2, 0.1], [0.215, 0.2], [0.17, 0.29], [0.13, 0.33], [0.165, 0.38], [0.145, 0.38], [0.11, 0.33]], 18), p = pot.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + y * y * 0.42 + 0.02 * Math.sin(y * 16)); } pot.computeVertexNormals(); part(P, pot, C.wet, 0, 0.37, 0); const w = new THREE.Mesh(mergeGeometries(P, false), plainMat); w.castShadow = true; B.group.add(w); return (t) => { w.rotation.y = t * 2.6; };
  },
  // the morning after the fire: a black field, one green strip of barley, the low wall, a cart wheel, sickles made of spears
  widows(B) {
    B.sheet(19, 0.8, (x, z, q) => { const g = Math.abs(x + 0.9 + z * 0.12) < 1.25 && z < 1.4 ? 0.0 : 1; return g ? [0.018 + q * 0.012, 0.016 + q * 0.01, 0.015 + q * 0.008, 0.94] : [0.11, 0.1, 0.04, 0.8]; });
    const R = rnd(5), pos = [], ink = [], cs = [new THREE.Color(0x5f7f2c), new THREE.Color(0x86953a), new THREE.Color(0xb79a48)];
    for (let i = 0; i < 1500; i++) { const z = 1.1 - R() * 13, x = -0.9 - z * 0.12 + (R() - 0.5) * 2.3; if (z > -2.2 && x > -1.5 + R() * 0.25) continue; const y = B.y(x, z), h = 0.62 + R() * 0.28, a = R() * 6.3, l = 0.1 + R() * 0.12, dx = Math.cos(a), dz = Math.sin(a), c = cs[i % 2], e = cs[1 + (i % 2)], w = 0.018;          // (the near corner is cut already)
      pos.push(x - dz * w, y, z + dx * w, x + dz * w, y, z - dx * w, x + dx * l, y + h, z + dz * l); for (let j = 0; j < 3; j++) ink.push(c.r * (j === 2 ? 1 : 0.45), c.g * (j === 2 ? 1 : 0.45), c.b * (j === 2 ? 1 : 0.45)); const u = 0.03, X = x + dx * l, Y = y + h, Z = z + dz * l; pos.push(X - dz * u, Y - 0.02, Z + dx * u, X + dz * u, Y - 0.02, Z - dx * u, X + dx * 0.07, Y + 0.17, Z + dz * 0.07); for (let j = 0; j < 3; j++) ink.push(e.r, e.g, e.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 3)); const up = new Float32Array(pos.length); for (let i = 1; i < up.length; i += 3) up[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(up, 3)); B.mesh(g, B.mat(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 })));
    mud(B, 1.0, -1.35, 5.2, -2.1, 1.1); mud(B, 6.4, -2.3, 9.5, -2.9, 0.9); B.thing('wheel', 4.4, -0.9, 0.5); B.thing('hay', 3.4, -1.0, 0.4, { scale: 0.7 }); for (const [x, z, r] of [[-0.3, 0.2, 0.3], [0.1, -0.5, 1.6], [-0.2, -1.4, 2.4]]) { const y = B.y(x, z); for (let i = 0; i < 9; i++) B.part(cyl(0.012, 0.8, 4), i % 2 ? 0xb79a48 : 0x86953a, x + (i % 3 - 1) * 0.04, y + 0.06 + 0.03 * Math.floor(i / 3), z, PI / 2, 0, r + (i % 4 - 1.5) * 0.05); B.part(new THREE.TorusGeometry(0.09, 0.015, 4, 10), C.straw, x, y + 0.09, z, 0, r); }
    for (let i = 0; i < 26; i++) { const x = (R() - 0.5) * 16, z = -R() * 14; if (Math.abs(x + 0.9 + z * 0.12) < 1.6) continue; B.part(cyl(0.012, 0.14 + R() * 0.12, 4), C.ash, x, B.y(x, z) + 0.06, z, R() * 0.6, 0, R() * 0.6); }
    // the spear he leans on, the sling beside him
    B.part(cyl(0.022, 2.1, 6), C.wood, 1.35, B.y(1.35, -1.1) + 1.0, -1.08, -0.16, 0, 0.1); B.body(); const smoke = B.spots(60, 3.4, 0x6a625a, 0.075, (i, t) => { const q = (t * 0.035 + i / 60) % 1, a = i % 3; return [[4.5, 7.5, -6.5][a] + q * q * 4 + 0.35 * Math.sin(i * 2.3), B.E.smokeY + q * 6.5, [-8, -11, -12][a] + 0.3 * Math.cos(i * 1.7)]; }); return (t) => smoke.userData.go(t);
  },
  // the great feast is over: full plates, an empty seat with a garland on it, sacks up to the beams, rice on the floor, the mongoose
  ferry(B) {
    B.part(box(1.5, 0.05, 0.62), C.wood, 1.3, 0.3, -0.35, 0, -0.5); for (const [a, b] of [[-0.62, 0.2], [0.62, -0.2], [-0.62, -0.2], [0.62, 0.2]]) { const c = Math.cos(-0.5), s = Math.sin(-0.5); B.part(cyl(0.04, 0.3, 6), C.dark, 1.3 + a * c + b * s, 0.15, -0.35 - a * s + b * c); }
    const heap = (x, y, z, c, r = 0.13) => B.part(ball(r, 9, 6).scale(1, 0.7, 1), c, x, y, z); heap(1.1, 0.36, -0.45, C.rice, 0.16); heap(1.55, 0.36, -0.22, 0xc8792a, 0.12); B.part(cyl(0.05, 0.1, 9, 0.07), C.gold, 1.75, 0.38, -0.05); B.part(cyl(0.05, 0.1, 9, 0.07), C.gold, 0.85, 0.38, -0.65);
    B.part(lathe([[0, 0], [0.09, 0.02], [0.13, 0.07], [0.1, 0.07]]), C.gold, 1.28, 0.33, -0.3); B.flame(1.28, 0.4, -0.3, 0.2, 'torch');
    // his mother's seat: laid, with flowers, never sat on
    cushion(B, -1.25, -0.75, 0xb5482c); for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; B.part(new THREE.IcosahedronGeometry(0.035, 0), i % 3 ? 0xe08a24 : C.linen, -1.25 + Math.cos(a) * 0.2, 0.2, -0.75 + Math.sin(a) * 0.17); } leafPlate(B, -0.72, -0.45); B.part(cyl(0.05, 0.1, 9, 0.07), C.gold, -0.6, 0.07, -0.85);
    for (const [x, z] of [[-2.35, -1.5], [-2.45, -0.2]]) { cushion(B, x, z, C.plum); leafPlate(B, x + 0.62, z, false); }
    for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - (r > 2 ? 1 : 0); i++) { B.thing('sack', 2.35 + (i % 5) * 0.5 - (r % 2) * 0.1, -2.75 + (r % 2) * 0.12, i + r, { from: 0, up: r * 0.42, scale: 1.05 }); if (i < 4) B.thing('sack', -4.5 + (i % 5) * 0.5, -2.75, i, { from: 0, up: r * 0.42, scale: 1.05 }); }
    // spilled rice
    const R = rnd(3), Z = -0.12; { const g = new THREE.CircleGeometry(0.5, 44).rotateX(-PI / 2), q = g.attributes.position; for (let i = 1; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), f = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 7) + 0.05 * Math.sin(a * 15 + 2); q.setX(i, q.getX(i) * f * 1.35); q.setZ(i, q.getZ(i) * f * 0.8); } B.part(g, C.rice, 0.05, 0.022, Z); }
    for (let i = 0; i < 260; i++) { const a = R() * 6.3, d = 0.42 + R() * R() * 1.0; B.part(box(0.022, 0.006, 0.01), C.rice, 0.05 + Math.cos(a) * d * 1.3, 0.02, Z + Math.sin(a) * d * 0.8, 0, a * 3); } B.body();
    const M = mongoose(); M.scale.setScalar(1.3); M.castShadow = true; B.group.add(M);
    return (t, dt, k) => {
      const m = mongooseAt(t, k); M.rotation.set(0, m.yaw, 0); M.rotateZ(m.roll); M.position.set(m.x, m.y, Z + m.z);
    };
  },
  // the field of the camp at night from high above, a hut, what the war left, and one small fire.  With the last words it goes out
  shadow(B) {
    hut(B, -2.6, -2.4, 0.8); B.thing('logs', 1.5, -1.3, 0.5, { scale: 0.6 }); B.thing('bowl', 0.55, 0.65); for (let i = 0; i < 9; i++) { const a = i * 0.698; B.part(new THREE.IcosahedronGeometry(0.13, 0), C.stone, Math.cos(a) * 0.52, B.y(0, 0) + 0.05, Math.sin(a) * 0.52); } for (let i = 0; i < 5; i++) { const a = i * 1.257; B.part(cyl(0.05, 0.7, 6), 0x2a1c12, Math.cos(a) * 0.17, 0.15, Math.sin(a) * 0.17, PI / 2 - 0.35, -a - PI / 2); }
    const R = rnd(9); for (let i = 0; i < 30; i++) { const a = R() * 6.3, d = 4.5 + R() * 13, x = Math.cos(a) * d, z = Math.sin(a) * d, y = B.y(x, z); if (i % 5 === 0) B.thing('wheel', x, z, a); else { B.part(cyl(0.022, 1.7, 5), C.wood, x, y + 0.75, z, (R() - 0.5) * 0.9, 0, (R() - 0.5) * 0.9); } }
    B.body(); const f = B.flame(0, 0.14, 0, 0.85, 'fire'), smoke = B.spots(9, 0.9, 0x59606a, 0, (i, t) => { const q = (t * 0.09 + i / 9) % 1; return [q * 0.7 + 0.05 * Math.sin(i), 0.3 + q * 3.2, 0]; }); let left = 1;
    return (t, dt, k) => { if (k > 0.9) left = Math.max(0, left - dt / 4.5); f.center.y = 0.03 / Math.max(0.05, left); f.visible = left > 0.02; f.position.y = 0.14 - 0.25 * (1 - left); if (left < 0.35 && f.parent) { B.group.remove(f); } smoke.material.opacity = 0.05 + 0.2 * (1 - left); smoke.userData.go(t); };
  },
  // the last well under the snow hills: white ground, a hut with smoke, falling snow
  dogroad(B) {
    B.sheet(26, 0.9, (x, z, q) => { const path = Math.exp(-(((x + 1.0 - z * 0.05) / 0.6) ** 2)) * (z < 0.5 ? 1 : 0.4); return [0.83 - path * 0.34, 0.87 - path * 0.4, 0.94 - path * 0.5, 0.95 - path * 0.35 + q * 0.04]; }, 0.05);
    B.thing('well', 1.75, -1.15); const hx = 3.0, hz = -5.2, hy = B.y(hx, hz); hut(B, hx, hz, -0.5, 1.25, true); B.part(new THREE.TorusGeometry(1.0, 0.075, 5, 18).rotateX(PI / 2), 0xeef3fa, 1.75, B.y(1.75, -1.15) + 0.83, -1.15); B.part(cyl(0.09, 2.3, 7).scale(1, 1, 0.6), 0xeef3fa, 1.75, B.y(1.75, -1.15) + 2.12, -1.15, 0, 0, PI / 2);
    B.thing('logs', 0.9, -4.3, 0.3); B.thing('bowl', 1.2, 0.15); B.thing('bowl', 1.75, 0.3);
    for (const [x, z, r] of [[-3.2, -2.4, 0.5], [-4.4, -5.5, 0.9], [5.6, -3.4, 0.7], [-2.6, 0.4, 0.3], [4.2, 0.2, 0.35]]) { B.part(new THREE.IcosahedronGeometry(r, 1).scale(1.2, 0.7, 1), C.stone, x, B.y(x, z) + r * 0.2, z); B.part(ball(r, 10, 5).scale(1.12, 0.42, 0.95), 0xeef3fa, x, B.y(x, z) + r * 0.55, z); }
    // the bowl he holds out
    B.thing('bowl', -0.1, -0.85, 0, { up: 1.02, scale: 0.62 }); B.body();
    const R = rnd(21), F = Array.from({ length: 260 }, () => [(R() - 0.5) * 14, R() * 6, (R() - 0.65) * 16, 0.35 + R() * 0.3]), snow = B.spots(260, 0.075, 0xffffff, 0.95, (i, t) => { const [x, y, z, v] = F[i]; return [x + 0.3 * Math.sin(t * 0.6 + i), ((y - t * v) % 6 + 6) % 6, z]; }), smoke = B.spots(14, 1.1, 0xb9bcc4, 0.3, (i, t) => { const q = (t * 0.06 + i / 14) % 1; return [hx - q * 1.6, hy + 3.7 + q * 3.4, hz]; });
    return (t) => { snow.userData.go(t); smoke.userData.go(t); };
  },
  // the river of lamps: more with every name, until the water is a road of lights
  lamps(B) {
    // broad steps of stone down into the water; on the top one they sit, the basket and three lamps in the middle
    const F = 0.14, lamp = (x, y, z) => B.part(lathe([[0, 0], [0.07, 0.01], [0.1, 0.045], [0.085, 0.045]]), C.clay, x, y, z), light = (x, y, z, h) => { B.part(lathe([[0, 0], [0.09, 0.02], [0.13, 0.06], [0.1, 0.06]]), C.clay, x, y, z); B.flame(x, y + 0.06, z, h, 'torch'); }; { const R = rnd(27), tone = [0x8d8574, 0x9b9282, 0x80786a, 0x938a78];
      for (const [z, d, y] of [[1.9, 2.0, F], [0.45, 0.95, F], [-0.75, 1.5, F], [-1.75, 0.5, F - 0.17], [-2.25, 0.5, F - 0.34], [-2.75, 0.5, F - 0.51]]) for (let x = -9; x < 9;) { const w = 1.2 + R() * 1.1; B.part(box(w - 0.02, 0.7, d + 0.004), tone[Math.floor(R() * 4)], x + w / 2, y - 0.35 + (z + 0.75) * 0.003, z); x += w; } }          // (a row nearer the eye lies a hair higher: no dark edge between the rows)
    B.part(box(18, 0.4, 4.4), 0x6f685c, 0, F - 0.24, 0.7);
    for (const [x, z] of [[0.18, 0.42], [0.42, 0.6], [0.5, 0.36]]) lamp(x, F, z); B.part(cyl(0.3, 0.2, 14, 0.36), 0xa07c48, 0.12, F + 0.1, 0.75); for (let i = 0; i < 7; i++) lamp(0.12 + Math.cos(i) * 0.17, F + 0.21, 0.75 + Math.sin(i) * 0.17);
    for (const [x, z, a] of [[-0.75, 0.62, 0.3], [-0.68, 0.7, 0.75], [-0.95, 0.72, -0.2]]) B.part(box(0.36, 0.012, 0.065), 0xd9c48e, x, F + 0.012, z, 0, a);          // (palm leaves with the names)
    light(-2.5, F, 0.1, 0.2); light(2.75, F, 0.3, 0.2); light(0.3, F, 0.05, 0.2); B.body();
    // near ones first: the river fills away from the steps
    const N = 230, R = rnd(17), wy = WATER - B.E.o.y, L = Array.from({ length: N }, () => { const d = 3.4 + (R() ** 1.35) * 34; return [(R() - 0.5) * (5 + d * 1.15), -d]; }).filter(([x, z]) => B.E.deep(x, -z) > 0.12).sort((a, b) => b[1] - a[1]), n = L.length, S = new THREE.Group(); B.group.add(S);
    const lights = B.spots(n, 0.62, 0xff8a2a, 0.8, (i, t) => [L[i][0], wy + 0.1 + 0.012 * Math.sin(t * 1.3 + i), L[i][1]], { add: true }), hearts = B.spots(n, 0.14, 0xffc46a, 0.9, (i, t) => [L[i][0], wy + 0.1 + 0.012 * Math.sin(t * 1.3 + i), L[i][1]], { add: true }); S.add(lights, hearts);
    const pos = [], uv = [], idx = []; L.forEach(([x, z], i) => { const w = 0.13, a = 0.05, b = 0.9 + Math.min(2.4, -z * 0.08), o = i * 4; pos.push(x - w, wy + 0.02, z - a, x + w, wy + 0.02, z - a, x + w, wy + 0.02, z + b, x - w, wy + 0.02, z + b); uv.push(0, 0.55, 1, 0.55, 1, 0, 0, 0); idx.push(o, o + 2, o + 1, o, o + 3, o + 2); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, B.mat(new THREE.MeshBasicMaterial({ map: softTexture(), color: 0xff7a1c, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))); m.frustumCulled = false; m.renderOrder = 3; lights.renderOrder = hearts.renderOrder = 4; S.add(m); B.E.lampsMost = n;
    return (t, dt, k) => { lights.userData.go(t); hearts.userData.go(t); S.position.x = Math.min(1.6, t * 0.02); const c = Math.round(Math.min(n, 9 + (n - 9) * k ** 1.3)); lights.geometry.setDrawRange(0, c); hearts.geometry.setDrawRange(0, c); g.setDrawRange(0, c * 6); B.E.lampsNow = c; };
  },
  // dawn on the river: a stone to sit on, the lute laid aside, flowers on the water
  song(B) {
    const y = B.y(1.25, 0.5); B.part(box(1.0, 0.76, 0.6), C.stone, 1.25, y - 0.1, 0.5, 0, 0.25); B.part(box(0.9, 0.1, 0.54), 0xa59c88, 1.25, y + 0.3, 0.5, 0, 0.25); B.thing('lute', 0.35, 1.2, -0.7, { scale: 1.1 }); B.thing('basket', -0.75, 1.0, 0.4, { c: 0xe08a24 });
    B.body(); const R = rnd(8), wy = WATER - B.E.o.y; for (let i = 0; i < 46; i++) { const z = -1.6 - R() * 9, x = (R() - 0.5) * 9; B.part(ball(0.05, 6, 4).scale(1, 0.4, 1), i % 3 ? 0xe08a24 : 0xd8405a, x, wy + 0.02, z); } const f = B.body(false); return (t) => { if (f) { f.position.x = t * 0.03; f.position.y = 0.006 * Math.sin(t * 1.4); } };
  },
  // the hall after the feast: the golden seat, cups on the floor, garlands that fell, one lamp by him
  golden(B) {
    const x = 0.35, z = -0.55; B.part(box(1.3, 0.12, 1.0), C.gold, x, 0.4, z); B.part(box(1.16, 0.1, 0.86), C.red, x, 0.5, z); for (const [a, b] of [[-0.55, -0.4], [0.55, -0.4], [-0.55, 0.4], [0.55, 0.4]]) { B.part(cyl(0.05, 0.36, 8, 0.075), C.gold, x + a, 0.18, z + b); B.part(ball(0.075), C.gold, x + a, 0.04, z + b); }
    B.part(box(1.3, 0.95, 0.09), C.gold, x, 1.0, z - 0.5, -0.1); B.part(box(1.06, 0.7, 0.05), C.red, x, 1.0, z - 0.43, -0.1); for (const s of [-1, 1]) { B.part(ball(0.1), C.gold, x + s * 0.62, 1.52, z - 0.56); B.part(box(0.1, 0.1, 0.8), C.gold, x + s * 0.62, 0.78, z - 0.1); } B.part(new THREE.TorusGeometry(0.17, 0.035, 6, 18), C.gold, x, 1.58, z - 0.56);
    // the lute in his arms
    B.part(ball(0.16).scale(1, 1.15, 0.62), 0x7a4a26, x - 0.17, 0.83, z + 0.27, 0, 0, 0.5); B.part(cyl(0.022, 0.78, 6), C.dark, x + 0.2, 1.06, z + 0.27, 0, 0, -1.02); B.part(ball(0.05), C.gold, x + 0.54, 1.27, z + 0.27);
    const R = rnd(14); for (let i = 0; i < 9; i++) { const a = (R() - 0.5) * 7, b = -2.5 + R() * 4.4; if (Math.abs(a - x) < 1 && b < 0.4) continue; B.part(cyl(0.05, 0.11, 9, 0.075), i % 2 ? C.gold : C.clay, a, 0.07, b, 0, R() * 3, PI / 2 - 0.12); } for (let j = 0; j < 4; j++) { const cx = [-1.5, 1.9, -2.5, 2.8][j], cz = [0.3, -0.2, -1.3, -1.8][j]; for (let i = 0; i < 15; i++) { const a = i / 15 * 4.6 + j; B.part(new THREE.IcosahedronGeometry(0.042, 0), i % 4 ? 0xe08a24 : C.linen, cx + Math.cos(a) * 0.34, 0.045, cz + Math.sin(a) * 0.22); } } for (let i = 0; i < 90; i++) B.part(box(0.045, 0.006, 0.03), i % 2 ? 0xd8405a : 0xe08a24, (R() - 0.5) * 7, 0.02, 1.4 - R() * 5, 0, R() * 6);
    for (const [a, b] of [[-1.9, -1.0], [2.6, -1.2]]) cushion(B, a, b, C.blue);
    B.part(cyl(0.035, 0.85, 7), C.gold, x - 1.05, 0.42, z + 0.25); B.part(cyl(0.16, 0.04, 12), C.gold, x - 1.05, 0.02, z + 0.25); B.part(lathe([[0, 0], [0.09, 0.02], [0.13, 0.07], [0.1, 0.07]]), C.gold, x - 1.05, 0.84, z + 0.25); B.flame(x - 1.05, 0.91, z + 0.25, 0.22, 'torch'); B.body();
  },
  // the arena road in the evening: dust behind the wheels, and a flag that nobody waits at any more.  The set moves with the chariot (ending_scene.js)
  race(B) { const dust = B.spots(54, 1.25, 0xc79a62, 0.2, (i, t) => { const q = (t * 0.22 + i / 54) % 1, s = i % 2 ? 1 : -1; return [s * (0.75 + q * 1.1) + 0.3 * Math.sin(i * 7), 0.12 + q * 1.15 * (0.6 + 0.4 * Math.sin(i)), -1 - q * 7.5]; }); return (t) => dust.userData.go(t); },
  // a long passage of the women's house: doors on both sides, a lamp by each; they go out behind her, one after the other
  keys(B) {
    const W = 1.75, H = 3.05, N = 15, S = 6, wall = 0xc9b999, mid = (S - N) / 2, L = S + N; B.part(new THREE.PlaneGeometry(W * 2, L).rotateX(-PI / 2), 0x6e4a34, 0, 0.012, mid); B.part(new THREE.PlaneGeometry(1.1, L).rotateX(-PI / 2), C.red, 0, 0.018, mid); for (const s of [-1, 1]) B.part(new THREE.PlaneGeometry(0.07, L).rotateX(-PI / 2), C.gold, s * 0.56, 0.022, mid);
    B.part(new THREE.PlaneGeometry(W * 2 + 0.6, L).rotateX(PI / 2), 0x5d4128, 0, H, mid); for (let z = -N + 0.6; z < S; z += 1.5) B.part(box(W * 2, 0.16, 0.16), C.dark, 0, H - 0.08, z);
    const D = [2.4, -1.7, -5.8, -9.9], lamps = []; for (const s of [-1, 1]) {
      let z0 = S; for (const d of [...D, null]) { const z1 = d === null ? -N : d + 0.62; B.part(box(0.2, H, z0 - z1), wall, s * (W + 0.1), H / 2, (z0 + z1) / 2); B.part(box(0.03, 0.7, z0 - z1), C.plum, s * (W - 0.01), 0.35, (z0 + z1) / 2); B.part(box(0.035, 0.05, z0 - z1), C.gold, s * (W - 0.012), 0.72, (z0 + z1) / 2); B.part(box(0.03, 0.2, z0 - z1), C.plum, s * (W - 0.01), H - 0.35, (z0 + z1) / 2); z0 = d === null ? z0 : d - 0.62; }
      for (const d of D) { B.part(box(0.2, H - 2.2, 1.24), wall, s * (W + 0.1), (H + 2.2) / 2, d); for (const e of [-1, 1]) { B.part(box(0.3, 2.25, 0.14), C.dark, s * (W + 0.02), 1.12, d + e * 0.65); B.part(box(0.07, 2.12, 0.6), 0x7a5230, s * (W + 0.1), 1.07, d + e * 0.3); } B.part(box(0.32, 0.18, 1.6), C.dark, s * (W + 0.02), 2.3, d); for (const y of [0.45, 1.1, 1.75]) B.part(box(0.03, 0.09, 1.1), C.gold, s * (W + 0.055), y, d); B.part(new THREE.TorusGeometry(0.075, 0.016, 5, 14), C.gold, s * (W + 0.03), 1.18, d + 0.09, 0, PI / 2); B.part(box(0.07, 0.13, 0.1), C.iron, s * (W + 0.04), 1.02, d - 0.05); }
    }
    B.part(box(W * 2 + 0.4, H, 0.2), wall, 0, H / 2, -N - 0.1); B.part(box(1.5, 2.3, 0.12), 0x7a5230, 0, 1.15, -N + 0.02); for (const e of [-1, 1]) B.part(box(0.16, 2.4, 0.2), C.dark, e * 0.82, 1.2, -N + 0.04); B.part(box(1.9, 0.2, 0.22), C.dark, 0, 2.42, -N + 0.04);
    for (const [i, z] of [-12.2, -7.9, -3.75, 0.35].entries()) for (const s of [-1, 1]) { const x = s * (W - 0.2); B.part(box(0.26, 0.05, 0.22), C.dark, x + s * 0.05, 1.62, z); B.part(lathe([[0, 0], [0.08, 0.02], [0.12, 0.06], [0.09, 0.06]]), C.gold, x, 1.65, z); lamps.push([i, B.flame(x, 1.71, z, 0.24, 'torch')]); }
    // the ring of keys at her waist, the girl's small lamp
    B.part(new THREE.TorusGeometry(0.095, 0.012, 6, 20), C.gold, 0.47, 0.98, -0.52); for (let i = 0; i < 6; i++) { const a = -PI / 2 + (i - 2.5) * 0.32, x = 0.47 + Math.cos(a) * 0.095, y = 0.98 + Math.sin(a) * 0.095; B.part(box(0.014, 0.15, 0.012), i % 2 ? C.gold : C.iron, x, y - 0.075, -0.52, 0, 0, (i - 2.5) * 0.16); B.part(box(0.04, 0.03, 0.012), i % 2 ? C.gold : C.iron, x + 0.015 + (i - 2.5) * 0.02, y - 0.14, -0.52); }
    B.part(lathe([[0, 0], [0.06, 0.01], [0.09, 0.045], [0.07, 0.045]]), C.clay, -0.36, 0.83, -0.12); B.flame(-0.36, 0.87, -0.12, 0.16, 'torch'); const m = B.body(false); m.material = B.mat(plainMat.clone()); m.material.side = THREE.DoubleSide;
    return (t, dt, k) => { for (const [i, f] of lamps) if (f.parent && k > 0.12 + i * 0.235) { B.group.remove(f); f.userData.out = true; } B.E.lampsNow = lamps.filter(([, f]) => f.parent).length; };
  },
  // the white wall of Vidura's old house, full of names in red clay; the last of them is a hand
  names(B) {
    const w = 3.3, h = 2.35, x = -0.35, z = -1.02, tex = nameWall(B.E.names || []); const m = B.mat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); m.userData.map = tex; const wall = B.mesh(new THREE.PlaneGeometry(w, h), m); wall.position.set(x, h / 2 + 0.08, z); wall.receiveShadow = true;
    B.part(box(w + 0.16, 0.12, 0.14), C.red, x, 0.06, z + 0.01); B.part(box(w + 0.3, 0.1, 0.34), C.dark, x, h + 0.14, z + 0.06); B.part(box(w + 0.5, 0.07, 0.6), C.straw, x, h + 0.23, z + 0.14, 0.18);
    // the bowl of red clay on a stool, a brush, flowers at the foot of the wall
    B.part(cyl(0.2, 0.34, 10), C.wood, 1.75, B.y(1.75, -0.35) + 0.17, -0.35); B.thing('bowl', 1.75, -0.35, 0, { up: 0.34, scale: 0.8 }); B.part(cyl(0.13, 0.02, 12), 0xa8321e, 1.75, B.y(1.75, -0.35) + 0.45, -0.35); B.part(cyl(0.01, 0.34, 5), C.jute, 1.86, B.y(1.75, -0.35) + 0.55, -0.35, 0, 0, -0.7);
    for (let i = 0; i < 40; i++) { const a = x - w / 2 + 0.1 + i / 40 * (w - 0.2); B.part(new THREE.IcosahedronGeometry(0.045, 0), [0xe08a24, C.linen, 0xd8405a][i % 3], a, B.y(a, z + 0.24) + 0.04, z + 0.24 + 0.05 * Math.sin(i * 2)); } B.body();
  },
  // behind the screen: its holes, the dark on this side, the light on the other; a basin, cups, and a drop that falls
  seller(B) {
    const z = 1.75, w = 3.4, h = 2.3, dark = 0x2c1d12; for (const s of [-1, 1]) B.part(box(0.12, h, 0.1), dark, s * w / 2, h / 2, z); for (const y of [0.06, h]) B.part(box(w + 0.12, 0.12, 0.1), dark, 0, y, z); B.part(box(w, 0.42, 0.05), dark, 0, 0.3, z);
    const step = 0.24; for (let i = 1; i < w / step; i++) B.part(box(0.028, h - 0.5, 0.03), dark, -w / 2 + i * step, h / 2 + 0.24, z); for (let y = 0.6; y < h - 0.05; y += step) B.part(box(w, 0.028, 0.03), dark, 0, y, z); for (let i = 0; i < w / step - 1; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) B.part(new THREE.TorusGeometry(0.075, 0.013, 4, 8), dark, -w / 2 + (i + 0.5) * step, 0.72 + (j + 0) * step, z);
    // on the other side: the basin and the cups; on this side the small table with her scales and a letter
    B.part(lathe([[0, 0.02], [0.22, 0.02], [0.33, 0.13], [0.36, 0.2], [0.33, 0.2], [0.28, 0.12]], 18), 0xa9793a, -0.12, 0, 0.62); B.part(cyl(0.3, 0.02, 18), 0x6f8c94, -0.12, 0.15, 0.62);
    B.part(box(0.72, 0.1, 0.62), C.wood, -0.95, 0.33, 2.35, 0, 0.3); for (const [a, b] of [[-0.28, -0.22], [0.28, -0.22], [-0.28, 0.22], [0.28, 0.22]]) B.part(cyl(0.035, 0.3, 6), C.dark, -0.95 + a, 0.15, 2.35 + b); B.part(ball(0.34, 14, 6).scale(1, 0.16, 0.86), C.plum, -0.95, 0.39, 2.35); for (let i = 0; i < 6; i++) B.part(cyl(0.05, 0.12, 9, 0.075), i % 2 ? 0xc9973a : C.clay, 0.35 + (i % 3) * 0.2, 0.06, 0.45 - Math.floor(i / 3) * 0.2);
    B.part(box(0.6, 0.05, 0.4), C.wood, 1.18, 0.34, 2.12, 0, 0.1); for (const [a, b] of [[-0.25, -0.15], [0.25, 0.15], [-0.25, 0.15], [0.25, -0.15]]) B.part(cyl(0.025, 0.32, 5), C.dark, 1.18 + a, 0.17, 2.12 + b); B.part(cyl(0.012, 0.34, 5), C.gold, 1.25, 0.53, 2.1); B.part(cyl(0.01, 0.34, 5), C.gold, 1.25, 0.69, 2.1, 0, 0, PI / 2); for (const s of [-1, 1]) B.part(cyl(0.065, 0.015, 10), C.gold, 1.25 + s * 0.16, 0.53, 2.1); B.part(box(0.17, 0.02, 0.1), C.linen, 1.02, 0.375, 2.2, 0, 0.4); B.part(ball(0.022), C.red, 1.02, 0.39, 2.2);
    B.part(cyl(0.05, 0.9, 8), C.wood, -0.72, 0.45, -0.75); B.part(lathe([[0, 0], [0.12, 0.02], [0.19, 0.16], [0.13, 0.3], [0.15, 0.36]], 14), C.clay, -0.72, 0.9, -0.75); B.body(); const drop = B.mesh(ball(0.02, 7, 6).scale(1, 1.5, 1), B.mat(new THREE.MeshStandardMaterial({ color: 0xbfe0ea, roughness: 0.1 })));
    return (t) => { const q = (t % 2.4) / 2.4, f = Math.min(1, Math.max(0, (q - 0.7) / 0.16)); drop.position.set(-0.52, 0.92 - 0.73 * f * f, -0.6); drop.visible = q > 0.35 && f < 1; };
  },
};

// the names on the wall: those of this player's game who died, then the others of the war, as a hand writes them with a brush of clay
const MORE = 'सोमदत्त बलराम_साईस भीमा केशव रोहित माधव शंकर हरि दामोदर विजय कर्णिक देव नंद गोपाल सुधीर धर्मा वीरू चंदन रत्न मोहन जय किशन श्याम कालू मंगल सोमा रघु बीरा गंगू तारा'.split(' ').map((x) => x.replace('_', ' '));
function nameWall(names) {
  const W = 1024, H = 730, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), R = rnd(33), all = [...new Set([...names, ...MORE])]; x.fillStyle = '#ece4d3'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${150 + R() * 60},${130 + R() * 50},${100 + R() * 40},${0.03 + R() * 0.05})`; x.beginPath(); x.ellipse(R() * W, R() * H, 20 + R() * 90, 14 + R() * 60, R() * 3, 0, 7); x.fill(); }
  const font = (n) => `600 ${n}px "Tiro Devanagari Hindi", "Noto Serif Devanagari", "Noto Sans Devanagari", "Kohinoor Devanagari", serif`; let i = 0;
  for (let y = 58; y < H - 26; y += 52) for (let px = 26 + R() * 24; px < W - 60;) {
    // (the empty place where the girl lays her hand)
    if (px > W * 0.52 && px < W * 0.72 && y > H * 0.44 && y < H * 0.66) { px = W * 0.72; continue; }
    const s = 30 + R() * 11; x.font = font(s); const n = all[i++ % all.length], w = x.measureText(n).width; if (px + w > W - 16) break; x.save(); x.translate(px, y + (R() - 0.5) * 9); x.rotate((R() - 0.5) * 0.05); x.fillStyle = `rgba(${142 + R() * 34},${38 + R() * 20},${22 + R() * 12},${0.82 + R() * 0.18})`; x.fillText(n, 0, 0); x.restore(); px += w + 24 + R() * 20;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
