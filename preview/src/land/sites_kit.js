// What the roadside scenes look like (sites.js says where they stand, sites_live.js puts them there).  No model of their own: the plain shapes of the
// missions' things (game/prop_plain.js), the pieces of the land's villages (land/towns.js) and the people and animals of the game (sites_folk.js), laid
// together so that each tells what goes on there without a word.  One mesh a scene, and one of fire and smoke where something burns.
//
// Metres round the scene's middle: x along the road, z TOWARDS the road, y up from the ground under each thing.  Every scene has two hands (left and
// right are changed with its number) and some small differences by the same number, so that the second potter one meets is another potter.
import * as THREE from 'three';
import { SHAPES } from '../game/prop_plain.js';
import { PIECES } from './towns.js';
import { IS, stuff } from '../render/room_look.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), PI = Math.PI;
const WOOD = 0x6b4a2c, DARK = 0x4a321e, PALE = 0x9a7a52, CLAY = 0x9a5b3a, JUTE = 0xb09468, STRAW = 0xb8954e, LINEN = 0xe6dcc4, STONE = 0x8d8574, GREY = 0x6f695f, EARTH = 0x7d6242, IRON = 0x5c5a58, GOLD = 0xc9973a, LEAF = 0x55692f, RED = 0x9c2f22, OCHRE = 0xb8862f, BLUE = 0x2f4a6e, SOOT = 0x2b2622, BONE = 0xcfc4a6, SAND = 0xc7aa78, MARIGOLD = 0xe2891c, ROSE = 0xb5305a, INDIGO = 0x2c3f78;

export class Scene {
  // v: its number among those of its kind; fine: 2 a computer, 1 a good phone, 0 a weak one
  constructor(v, fine) { this.v = v; this.m = v % 2 ? -1 : 1; this.fine = fine; this.P = []; this.folk = []; this.herd = []; this.fires = []; this.solids = []; this.roofs = []; this.use = null; this.seed = v * 7919 + 13; }
  get rich() { return this.fine > 0; }
  r() { this.seed = (this.seed * 16807 + 11) % 2147483647; return this.seed / 2147483647; }
  pick(...l) { return l[(this.v >> 1) % l.length]; }
  // one body of corners: colour, turned (y first), at (x, y, z); it stands on the ground under (ax, az), or lies on it corner for corner (drape)
  b(geo, colour, x, y, z, rx = 0, ry = 0, rz = 0, o = {}) {
    const m = this.m, g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); if (!g.attributes.stuff) this.grain(g, o.is ?? (colour === WOOD || colour === DARK || colour === PALE ? IS.WOOD : IS.REST));
    g.applyMatrix4(new THREE.Matrix4().compose(V(x * m, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry * m, rz * m, 'YXZ')), V(1, 1, 1)));
    if (!g.attributes.color) { const c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3), k = o.dim ?? 1; for (let i = 0; i < n; i++) { const s = (0.9 + 0.1 * ((Math.floor(i / 3) * 7) % 5) / 4) * k; a[i * 3] = c.r * s; a[i * 3 + 1] = c.g * s; a[i * 3 + 2] = c.b * s; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    this.P.push({ g, ax: (o.ax ?? x) * m, az: o.az ?? z, drape: !!o.drape, wind: o.wind || null, s: o.s || 3.4, ph: o.ph ?? this.r() }); return g;
  }
  grain(g, is) { g.computeBoundingBox(); const s = g.boundingBox.getSize(V()), long = s.y >= s.x && s.y >= s.z ? 1 : s.x >= s.z ? 0 : 2; stuff(g, is, is === IS.WOOD ? (x, y, z) => (long === 1 ? [y, x + z, 9] : long === 0 ? [x, z + y, 9] : [z, x + y, 9]) : (x, y, z) => [x, y, z]); }
  // a shape of the missions' things; a piece of the villages, stretched
  t(name, x, z, ry = 0, y = 0, ...more) { const Q = []; Q.flames = []; SHAPES[name](Q, 0, 0, ...more); for (const g of Q) this.b(g, 0, x, y, z, 0, ry, 0, { ax: x, az: z }); for (const f of Q.flames) { const c = Math.cos(ry), s = Math.sin(ry); this.fires.push([(x + f[0] * c + f[2] * s) * this.m, y + f[1], z - f[0] * s + f[2] * c, f[3], x * this.m, z]); } }
  p(name, x, z, w, h, d, ry = 0, y = 0, tint = 1) { const g = PIECES[name](); g.deleteAttribute('surf'); g.scale(w, h, d); if (tint !== 1) { const c = g.attributes.color; for (let i = 0; i < c.array.length; i++) c.array[i] *= tint; } this.b(g, 0, x, y, z, 0, ry, 0); }
  box(c, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0, o) { this.b(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, rx, ry, rz, o); }
  cyl(c, r0, r1, h, x, y, z, seg = 7, o) { this.b(new THREE.CylinderGeometry(r1, r0, h, seg, 1), c, x, y + h / 2, z, 0, 0, 0, o); }
  ball(c, r, x, y, z, sx = 1, sy = 1, sz = 1, w = 7, h = 5, o) { this.b(new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz), c, x, y, z, 0, 0, 0, o); }
  // a stick from a to b ([x, y, z]); it stands on the ground under its first end (or under o.ax, o.az)
  stick(c, a, b, r0, r1 = r0, seg = 5, o = {}) { const p = V(...a), d = V(...b).sub(p), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, seg, 1).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); if (this.m < 0) { const q = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < q.count; i++) { q.setX(i, -q.getX(i)); n.setX(i, -n.getX(i)); } const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } this.b(g, c, p.x, p.y, p.z, 0, 0, 0, { ax: p.x, az: p.z, ...o }); }
  // what lies on the ground and follows it: a cloth, a trodden floor
  lay(c, w, d, x, z, ry = 0, lift = 0.03, is = IS.RUG) { const g = new THREE.PlaneGeometry(w, d, Math.max(1, Math.ceil(w / 1.4)), Math.max(1, Math.ceil(d / 1.4))).rotateX(-PI / 2); stuff(g, is, (a, y, b) => (d >= w ? [a, b, w / 2] : [b, a, d / 2])); this.b(g, c, x, lift, z, 0, ry, 0, { drape: true }); }
  // a mark on the ground without an edge: ashes, trodden earth, a cut field
  mark(c, rx, rz, x, z, ry = 0, lift = 0.02, is = IS.REST) { const n = this.rich ? 20 : 12, g = new THREE.RingGeometry(0, 1, n, 2).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const row = Math.floor(i / (n + 1)), a = (i % (n + 1)) % n / n * 6.283, k = row === 0 ? 0 : row === 1 ? 0.72 : 1 + 0.12 * Math.sin(a * 3 + x) + 0.08 * Math.sin(a * 5 + z * 2); p.setXYZ(i, Math.sin(a) * rx * k, 0, Math.cos(a) * rz * k); } const q = this.soft(g, n); stuff(q, is, (a, y, b) => [a, b, 0]); this.b(q, c, x, lift, z, 0, ry, 0, { drape: true }); }
  soft(g, n) { const f = new Float32Array(g.attributes.position.count); for (let i = 0; i < f.length; i++) f[i] = i < (n + 1) * 2 ? 1 : 0; g.setAttribute('soft', new THREE.BufferAttribute(f, 1)); return g; }
  floor(c, r, x, z, lift = 0.035, n = 18, hard = false) { if (!hard) return this.mark(c, r * 1.12, r * 1.12, x, z, 0, lift, IS.FLOOR); const g = new THREE.RingGeometry(0, r, n, 2).rotateX(-PI / 2); stuff(g, IS.FLOOR, (a, y, b) => [a, b, Math.hypot(a, b) > r * 0.9 ? -0.5 : 0.3]); this.b(g, c, x, lift, z, 0, 0, 0, { drape: true }); }
  // a cloth that hangs from (x0, z0) to (x1, z1), its upper edge at y, h long; the wind has it
  cloth(c, x0, z0, x1, z1, y, h, o = {}) {
    const w = Math.hypot(x1 - x0, z1 - z0), n = this.rich ? 6 : 3; for (const back of [0, 1]) { const g = new THREE.PlaneGeometry(w, h, n, 2).translate(0, -h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 5 + 1) * 0.05 * (0.4 - p.getY(i) / h)); stuff(g, IS.HANG, (a, b) => [a + w / 2, -b, w / n]); if (back) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } g.computeVertexNormals(); this.b(g, c, (x0 + x1) / 2, y, (z0 + z1) / 2, 0, -Math.atan2(z1 - z0, x1 - x0), 0, { ax: x0, az: z0, s: 2.6 + this.r(), ...o, wind: [y, h, o.wind ?? 0.22] }); }
  }
  man(who, act, x, z, yaw, o = {}) { this.folk.push({ who, act, x: x * this.m, z, yaw: yaw * this.m, y: o.y || 0, held: o.held || '', day: !!o.day, s: o.s || 1, swing: o.swing || null, ax: (o.ax ?? x) * this.m, az: o.az ?? z }); if (!o.y && !o.soft) this.solids.push([x * this.m, z, 0.34, 'man']); }
  beast(kind, x, z, yaw, o = {}) { this.herd.push({ kind, x: x * this.m, z, yaw: yaw * this.m, tris: o.tris || 480, clips: o.clips || null, s: o.s || 1, y: 0 }); if (!o.soft) { const l = o.long ?? 0.75; for (const k of [-l, 0, l]) this.solids.push([(x + Math.sin(yaw) * k) * this.m, z + Math.cos(yaw) * k, o.r ?? 0.42, 'beast']); } }
  fire(x, y, z, h) { this.fires.push([x * this.m, y, z, h, x * this.m, z]); }
  smoke(x, y, z, r, n = 8, rise = 9) { (this.smokes = this.smokes || []).push([x * this.m, y, z, r, n, rise, x * this.m, z]); }
  solid(x, z, r) { this.solids.push([x * this.m, z, r]); }
  // a roof or a wall the camera may not go into: a box
  roof(x, z, w, h, d, y, ry = 0) { this.roofs.push([x * this.m, z, w, h, d, y, ry * this.m]); }
  // what one can do there: where one stands for it
  do(x, z, r = 2.6) { this.use = [x * this.m, z, r]; }

  // ---- small things that many scenes have
  flowers(x, y, z, n, rad, ...c) { for (let i = 0; i < n; i++) { const a = this.r() * 6.3, q = rad * Math.sqrt(this.r()); this.b(new THREE.OctahedronGeometry(0.045 + this.r() * 0.03), c[i % c.length], x + Math.cos(a) * q, y + 0.03 + this.r() * 0.03, z + Math.sin(a) * q * 0.8, this.r(), this.r() * 6, 0, { ax: x, az: z }); } }
  // a string of flowers hanging in a bow from a to b
  garland(a, b, sag, c = MARIGOLD, c2 = LINEN, o = {}) { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + sag, n = Math.round(l / (this.rich ? 0.12 : 0.2)); for (let i = 0; i <= n; i++) { const t = i / n; this.b(new THREE.OctahedronGeometry(this.rich ? 0.062 : 0.09), i % 4 === 3 ? c2 : c, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t, i, i * 2, 0, { ax: a[0], az: a[2], ...o }); } }
  wheel(x, z, o = {}) {          // a spoked wheel of 1.2 m: standing (turn, lean) or lying (flat)
    const r = o.r || 0.6, y = o.flat ? 0.08 : r * Math.cos(o.lean || 0) - (o.sunk || 0), rx = o.flat ? PI / 2 - (o.tilt || 0) : -(o.lean || 0), ry = o.turn || 0, at = { ax: o.ax ?? x, az: o.az ?? z }, w = []; w.push(new THREE.TorusGeometry(r, 0.05, 4, this.rich ? 16 : 11).toNonIndexed()); for (let i = 0; i < 6; i++) if (!(o.broken && i % 3 === 1)) w.push(new THREE.BoxGeometry(0.045, r, 0.04).translate(0, r / 2, 0).rotateZ(i * PI / 3).toNonIndexed()); w.push(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 6).rotateX(PI / 2).toNonIndexed());
    w.forEach((g, i) => this.b(g, i === 0 ? DARK : i === w.length - 1 ? IRON : PALE, x, (o.y || 0) + y, z, rx, ry, 0, at));
  }
  hearth(x, z, h = 0.55, pot = true) { for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; this.b(new THREE.DodecahedronGeometry(0.17), GREY, x + Math.cos(a) * 0.42, 0.08, z + Math.sin(a) * 0.42, i, i * 2, 0, { ax: x, az: z }); } for (let i = 0; i < 3; i++) this.b(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 5), SOOT, x, 0.12, z, PI / 2 - 0.2, i * 2.1, 0); this.mark(SOOT, 0.95, 0.9, x, z); this.fire(x, 0.16, z, h);
    if (pot) { for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5; this.stick(DARK, [x + Math.cos(a) * 0.62, 0, z + Math.sin(a) * 0.62], [x, 1.5, z], 0.03, 0.025, 4, { ax: x, az: z }); } this.t('jar', x, z, 0, 0.62, 0x4d3a30); this.stick(JUTE, [x, 1.05, z], [x, 1.5, z], 0.012, 0.012, 3); } this.solid(x, z, 0.62); }
  jars(x, z, n, gap = 0.5) { for (let i = 0; i < n; i++) this.t('jar', x + (i % 4) * gap + this.r() * 0.1, z + Math.floor(i / 4) * gap + this.r() * 0.1, i * 2, 0, [CLAY, 0x8a4f33, 0xa9683f, 0x7c4a34][i % 4]); this.solid(x + Math.min(3, n - 1) * gap / 2, z + Math.floor((n - 1) / 4) * gap / 2, Math.min(4, n) * gap * 0.5); }
  heap(c, r, h, x, z, seg = 9, bumpy = 0.12) { const g = new THREE.SphereGeometry(1, seg, 4, 0, PI * 2, 0, PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + bumpy * Math.sin(a * 3 + x * 5) + bumpy * 0.6 * Math.sin(a * 5 + z); p.setXYZ(i, p.getX(i) * r * k, p.getY(i) * h, p.getZ(i) * r * k); } g.computeVertexNormals(); this.b(g, c, x, -0.05, z); }
  spears(x, z, n = 3) { for (let i = 0; i < n; i++) { const a = i * 2 * PI / n + 0.3, f = [x + Math.cos(a) * 0.55, 0, z + Math.sin(a) * 0.55], t = [x - Math.cos(a) * 0.12, 1.95, z - Math.sin(a) * 0.12]; this.stick(PALE, f, t, 0.02, 0.018, 4, { ax: x, az: z }); this.stick(IRON, t, [t[0] - Math.cos(a) * 0.08, 2.2, t[2] - Math.sin(a) * 0.08], 0.036, 0.002, 4, { ax: x, az: z }); } this.solid(x, z, 0.5); }
  shield(x, z, ry, c = RED, lean = 0.35) { this.b(new THREE.SphereGeometry(0.46, this.rich ? 12 : 8, 3, 0, PI * 2, 0, 0.9).scale(1.05, 0.45, 1.05).rotateX(PI / 2), c, x, 0.36, z, -lean, ry, 0); this.b(new THREE.SphereGeometry(0.09, 6, 4), GOLD, x + Math.sin(ry) * 0.16, 0.44, z + Math.cos(ry) * 0.16, 0, 0, 0, { ax: x, az: z }); }
  seat(x, z, ry = 0) { this.p('seat', x, z, 1.7, 0.95, 1.4, ry); this.solid(x, z, 0.6); }
  flag(x, z, h, c, c2, ry = 0.4) { this.stick(WOOD, [x, 0, z], [x, h, z], 0.055, 0.035, 6); this.ball(GOLD, 0.08, x, h + 0.05, z, 1, 1.2, 1, 6, 4); for (const back of [0, 1]) { const g = new THREE.PlaneGeometry(1.5, 0.75, this.rich ? 5 : 3, 1).translate(0.77, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getX(i) / 1.52; p.setY(i, p.getY(i) * (1 - t * 0.7) - t * 0.12); p.setZ(i, Math.sin(t * 5) * 0.1 * t); } stuff(g, IS.HANG, (a, b) => [a, b + 0.4, 0.4]); if (back) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } g.computeVertexNormals(); this.b(g, back ? c2 : c, x, h - 0.45, z, 0, ry, 0, { ax: x, az: z, wind: 'flag', s: 1.5 }); } this.solid(x, z, 0.16); }
  bone(x, z, ry, l = 0.42, y = 0.04) { this.b(new THREE.CylinderGeometry(0.018, 0.022, l, 4).rotateZ(PI / 2), BONE, x, y, z, 0, ry, 0.05); for (const s of [-1, 1]) this.b(new THREE.OctahedronGeometry(0.04), BONE, x + Math.cos(ry) * s * l / 2, y, z - Math.sin(ry) * s * l / 2, 0, 0, 0, { ax: x, az: z }); }
  skull(x, z, ry, s = 1, horns = false) { this.b(new THREE.SphereGeometry(0.12 * s, 7, 5).scale(0.85, 0.9, 1.15), BONE, x, 0.1 * s, z, 0.2, ry, 0.15); this.b(new THREE.BoxGeometry(0.12 * s, 0.07 * s, 0.16 * s), BONE, x + Math.sin(ry) * 0.12 * s, 0.05 * s, z + Math.cos(ry) * 0.12 * s, 0.2, ry, 0.15, { ax: x, az: z }); for (const e of [-1, 1]) { this.b(new THREE.OctahedronGeometry(0.03 * s), SOOT, x + Math.sin(ry) * 0.115 * s + Math.cos(ry) * 0.045 * s * e, 0.11 * s, z + Math.cos(ry) * 0.115 * s - Math.sin(ry) * 0.045 * s * e, 0, 0, 0, { ax: x, az: z }); if (horns) this.stick(GREY, [x + Math.cos(ry) * 0.09 * s * e, 0.16 * s, z - Math.sin(ry) * 0.09 * s * e], [x + Math.cos(ry) * 0.4 * s * e, 0.42 * s, z - Math.sin(ry) * 0.4 * s * e], 0.035 * s, 0.006, 4, { ax: x, az: z }); } }
  ribs(x, z, ry, n = 5, r = 0.32) { for (let i = 0; i < n; i++) { const q = (i - n / 2) * 0.2, k = r * (1 - 0.08 * Math.abs(i - n / 2)); this.b(new THREE.TorusGeometry(k, 0.022, 3, 7, PI * 0.92), BONE, x + Math.sin(ry) * q, 0.0, z + Math.cos(ry) * q, 0.12 * Math.sin(i * 3), ry, 0.1 * Math.sin(i * 5), { ax: x, az: z }); } this.b(new THREE.CylinderGeometry(0.035, 0.03, n * 0.24, 5).rotateX(PI / 2), BONE, x, r * 0.95, z, 0, ry, 0); }
  rug(c, w, d, x, z, ry = 0) { this.lay(c, w, d, x, z, ry); }
  deck(w, d, h, x, z, roof, o = {}) {          // four posts, a floor of planks at height h, a thatch over it
    for (const a of [-1, 1]) for (const b of [-1, 1]) { this.stick(WOOD, [x + a * w / 2, -0.25, z + b * d / 2], [x + a * w / 2 * 0.94, roof ? h + 1.75 : h + 0.06, z + b * d / 2 * 0.94], 0.075, 0.06, 5, { ax: x, az: z }); this.solid(x + a * w / 2, z + b * d / 2, 0.16); }
    this.box(PALE, w + 0.25, 0.09, d + 0.25, x, h, z, 0, 0, 0); for (const b of [-1, 1]) { this.box(WOOD, w + 0.3, 0.07, 0.07, x, h + 0.62, z + b * d / 2 * 0.95, 0, 0, 0, { ax: x, az: z }); if (this.rich) this.stick(WOOD, [x - w / 2, 0.3, z + b * d / 2], [x + w / 2, h - 0.2, z + b * d / 2], 0.035, 0.035, 4, { ax: x, az: z }); }
    if (roof) this.thatch(w + 1, d + 1, 0.75, x, h + 1.7, z); const lx = x + (o.side || 1) * (w / 2 + 0.55); for (const b of [-0.24, 0.24]) this.stick(WOOD, [lx, 0, z + b], [x + (o.side || 1) * w / 2, h + 0.3, z + b], 0.035, 0.03, 4, { ax: x, az: z }); for (let i = 1; i < 6; i++) { const t = i / 6; this.box(PALE, 0.05, 0.05, 0.52, lx - (o.side || 1) * 0.55 * t, (h + 0.3) * t, z, 0, 0, 0, { ax: x, az: z }); }
  }
  thatch(w, d, h, x, y, z, ry = 0, o = {}) { for (const [k, c, a, b, t] of [[0.09, 0x7a5f38, 1, 1, 0.98], [h, STRAW, 1.02, 1.02, 0.24]]) { const g = new THREE.CylinderGeometry(0.7071 * t, 0.7071, k, 4, 1).rotateY(PI / 4).scale(w * a, 1, d * b); g.computeVertexNormals(); this.b(g.toNonIndexed(), c, x, y + (k === h ? 0.08 + h / 2 : 0.045), z, 0, ry, 0, { ax: x, az: z, is: IS.WOOD, ...o }); } this.box(DARK, w * 0.3, 0.07, 0.09, x, y + h + 0.06, z, ry, 0, 0, { ax: x, az: z }); this.roof(x, z, w, h + 0.2, d, y, ry); }
}
const at = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// where the people go home in the evening, and the animals with them; the others stay by their fire, their post or their dead
export const HOME = new Set(['well', 'landing', 'harvest', 'swing', 'threshing', 'mango', 'fish', 'dyers', 'mound', 'snake', 'salt', 'wrestlers', 'elephant', 'herd', 'cutters', 'teller', 'carver', 'goats']), HOME_TOO = new Set(['threshing', 'salt', 'herd', 'goats', 'fish']);
// ---------------------------------------------------------------- the scenes
export const SCENES = {
  // a well in the shade of a banyan: one draws, one goes home with the pot on her head
  well(S) {
    if (S.rich) S.t('well', 1.3, -0.6, 0.2); else { S.p('well', 1.3, -0.6, 2.1, 1.75, 2.1, 0.2); S.jars(2.8, -0.2, 2); } S.solid(1.3, -0.6, 1.25); S.floor(0x6d5a40, 2.7, 1.3, -0.5, 0.025);
    S.man('woman', 'draw_water', 1.3, 0.95, PI); if (S.v % 3 !== 2) S.man('woman2', 'carry_pot', 3.9, 2.6, 0.9, { head: 'pot', held: 'headpot' }); else S.man('girl', 'carry_pot', 3.7, 2.4, 0.5, { held: 'headpot' });
    S.seat(-3.4, -1.9, 0.25); if (S.fine > 1) S.man('old', 'sit', -1.7, 1.6, 0.3); S.mark(0x6f5a3c, 1.1, 0.8, -0.5, 1.4); S.jars(-0.9, 1.2, S.pick(3, 2, 4)); S.garland([-3.9, 1.2, -4.3], [-2.9, 1.4, -4.4], 0.12); S.do(1.3, 1.6, 3);
  },
  // the axle is gone: the driver mends it, his lord waits, the horse has found grass
  chariot(S) {
    const c = S.pick(RED, BLUE, OCHRE); S.b(new THREE.BoxGeometry(1.25, 0.1, 1.15), WOOD, 0, 0.5, -0.6, 0.05, 0.5, -0.42, { ax: 0, az: -0.6 }); S.b(new THREE.CylinderGeometry(0.66, 0.62, 0.72, S.rich ? 10 : 6, 1, true, -PI / 2, PI), c, 0.12, 0.92, -0.6, 0.05, 0.5, -0.42, { ax: 0, az: -0.6 }); S.b(new THREE.CylinderGeometry(0.62, 0.58, 0.7, S.rich ? 10 : 6, 1, true, -PI / 2, PI).scale(-1, 1, 1), DARK, 0.12, 0.92, -0.6, 0.05, 0.5, -0.42, { ax: 0, az: -0.6 }); S.b(new THREE.TorusGeometry(0.67, 0.04, 4, S.rich ? 10 : 6, PI).rotateX(-PI / 2), GOLD, 0.27, 1.27, -0.63, 0.05, 0.5, -0.42, { ax: 0, az: -0.6 });
    S.wheel(-0.85, -0.2, { turn: 0.5 + PI / 2, lean: 0.12, ax: 0, az: -0.6 }); S.wheel(1.5, 0.9, { flat: true, tilt: 0.12, turn: 0.4, broken: true }); S.stick(WOOD, [0.5, 0.3, 0.2], [2.5, 0.16, 2.6], 0.055, 0.045, 5); S.stick(DARK, [2.0, 0.2, 2.9], [3.0, 0.2, 2.2], 0.04, 0.04, 4); S.stick(PALE, [-0.7, 0.6, -1.4], [-1.7, 3.2, -1.7], 0.03, 0.02, 4, { ax: 0, az: -0.6 });
    S.cloth(c, -1.62, -1.68, -0.75, -1.62, 3.1, 0.5, { ax: 0, az: -0.6 }); S.solid(0, -0.6, 1.1); S.solid(1.5, 0.9, 0.55); S.lay(JUTE, 1, 0.7, 0.2, 1.45, 0.3); for (let i = 0; i < 3; i++) S.stick(IRON, [0 + i * 0.16, 0.06, 1.3], [0.08 + i * 0.16, 0.06, 1.6], 0.02, 0.02, 4);
    S.man('driver', 'tend', 0.75, 1.0, at(0.75, 1.0, 1.5, 0.6), { held: 'hammer' }); S.man(S.pick('soldier', 'merchant', 'young'), 'proud', -2.6, 1.7, 0.7); S.beast('horse', 4.1, -2.6, 1.9, { tris: 700, clips: 'graze,idle' }); S.stick(WOOD, [4.9, -0.1, -1.3], [4.9, 1.0, -1.3], 0.05, 0.05, 5); S.do(0.8, 1.9, 3);
  },
  // an old stone at the foot of a sacred fig, painted red, flowers of this morning, small lamps
  shrine(S) {
    S.p('shrine', 0.4, -1.9, 2.6, 0.9, 2.1, 0); S.box(STONE, 3.4, 0.16, 1, 0.4, 0, -0.5); S.b(new THREE.SphereGeometry(0.5, S.rich ? 10 : 7, 6).scale(0.62, 1.35, 0.42), 0xa8361f, 0.4, 1.05, -2.0, 0, 0, 0, { ax: 0.4, az: -1.9 }); for (const e of [-1, 1]) S.b(new THREE.OctahedronGeometry(0.07).scale(1.3, 0.7, 0.5), LINEN, 0.4 + e * 0.12, 1.28, -1.8, 0, 0, 0, { ax: 0.4, az: -1.9 }); S.garland([0.12, 1.42, -1.8], [0.68, 1.42, -1.8], 0.42, MARIGOLD, LINEN, { ax: 0.4, az: -1.9 }); S.solid(0.4, -1.9, 1.35);
    S.flowers(0.4, 0.58, -1.3, S.rich ? 16 : 8, 0.55, MARIGOLD, ROSE, LINEN, 0xd8c13a); for (const x of [-0.75, 1.55]) S.t('lamp', x, -1.15, 0, 0.32); S.flowers(-0.6, 0.16, -0.4, 6, 0.3, ROSE, MARIGOLD); S.t('basket', 1.5, 0.5, 0, 0, MARIGOLD); S.t('jar', 2.0, -0.4, 0, 0, GOLD); S.cloth(RED, -1.1, -4.0, -0.3, -4.05, 2.2, 1.0);
    S.man(S.pick('woman', 'old', 'woman2', 'old_woman'), 'pray', 0.4, 1.0, PI); if (S.v % 3 === 1) S.man('girl', 'namaste', -0.9, 1.2, PI - 0.3); S.do(-0.2, 1.7, 2.8);
  },
  // two carts drawn up, the bullocks eat, the pot is on the fire
  caravan(S) {
    S.p('cart', -3.9, -2.6, 3.4, 1.6, 1.9, 0.35); S.solid(-4.6, -2.3, 0.9); S.solid(-3.3, -2.8, 0.9); S.p('cart', 0.6, -4.7, 3.4, 1.6, 1.9, -0.25); S.solid(0, -4.8, 0.9); S.solid(1.3, -4.5, 0.9);
    for (const [x, z] of [[-4.2, -2.5], [-3.6, -2.7], [0.4, -4.7]]) S.t('sack', x, z, x, 0.78); S.t('tied', 1.0, -4.55, 0, 0.8); if (S.rich) { S.t('sack', -2.2, -0.9, 1); S.t('sack', -1.7, -1.2, 2); S.t('tied', -2.4, -1.5); } S.thatch(2.3, 1.7, 0.6, -3.9, 1.35, -2.6, 0.35);
    S.hearth(0.6, 0.4); S.man('man', 'cook', 0.5, 1.7, PI); S.man(S.pick('driver', 'merchant'), 'eat', -1.1, 0.3, 1.6); S.lay(S.pick(RED, BLUE, OCHRE), 1.7, 1.1, -1.3, 0.3, 0.2); S.beast('bullock', 4.0, -1.2, -0.7, { clips: 'graze,idle' }); S.beast('bullock', 5.2, 1.5, -2.2, { clips: 'idle,graze' }); S.t('hay', 3.0, 0.6); S.stick(WOOD, [4.9, -0.1, 0.1], [4.9, 0.8, 0.1], 0.05, 0.05, 5); S.do(0.6, 2.6, 3.4);
  },
  // the kiln smokes, the wheel turns, last week's pots stand in rows
  kiln(S) {
    S.b(new THREE.LatheGeometry([[1.75, -0.2], [1.72, 0.5], [1.35, 1.25], [0.75, 1.7], [0.32, 1.85], [0.28, 1.6]].map(([x, y]) => new THREE.Vector2(x, y)), S.rich ? 14 : 9), 0x9c6b46, -2.9, 0, -2.9); S.b(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 8, 1, false, 0, PI).rotateX(PI / 2).rotateZ(PI / 2), SOOT, -2.35, 0.1, -1.35, 0, 0.35, 0, { ax: -2.9, az: -2.9 }); S.fire(-2.32, 0.12, -1.25, 0.45); S.smoke(-2.9, 1.8, -2.9, 0.5, 9, 11); S.solid(-2.9, -2.9, 1.85); S.roof(-2.9, -2.9, 3, 1.8, 3, 0);
    S.t('logs', -0.6, -3.8, 1.2); S.solid(-0.6, -3.8, 0.7); S.jars(1.4, -3.4, S.rich ? 8 : 4, 0.55); if (S.rich) S.jars(3.9, -1.7, 3, 0.55); S.heap(0x8b6446, 0.8, 0.5, 4.3, 1.0); S.b(new THREE.CylinderGeometry(0.62, 0.66, 0.14, S.rich ? 14 : 9), 0x7b6a55, 1.0, 0.16, 0.6); S.b(new THREE.LatheGeometry([[0.05, 0], [0.17, 0.05], [0.2, 0.18], [0.12, 0.3], [0.15, 0.34]].map(([x, y]) => new THREE.Vector2(x, y)), 9), 0x8a5a40, 1.0, 0.24, 0.6, 0, 0, 0); S.solid(1.0, 0.6, 0.7);
    S.man(S.pick('old', 'man2'), 'turn_clay', 1.0, -0.45, 0); S.man(S.pick('woman', 'boy', 'young'), S.v % 2 ? 'carry' : 'carry_pot', 3.0, 1.5, 0.8, { day: 1, held: S.v % 2 ? '' : 'headpot' }); S.lay(JUTE, 1.3, 0.9, 2.4, -0.4, 0.2); S.do(1.0, 1.8, 3);
  },
  // the ferry is on the other side: they wait with their bundles, the old boat lies on the bank
  landing(S) {
    S.t('boat', -3.2, -2.4, 0.7); S.solid(-3.2, -2.4, 0.9); S.solid(-4.1, -3.5, 0.6); S.solid(-2.3, -1.3, 0.6); S.stick(WOOD, [-1.3, -0.2, -3.6], [-1.3, 1.2, -3.6], 0.08, 0.07, 6); S.stick(JUTE, [-1.3, 0.8, -3.6], [-2.2, 0.35, -2.9], 0.025, 0.025, 4, { ax: -1.3, az: -3.6 }); if (S.rich) S.t('poles', 0.6, -4.1, 1.3); for (let i = 0; i < 3; i++) S.t(i ? 'tied' : 'sack', 2.0 + i * 0.6, -1.1 + (i % 2) * 0.4, i);
    S.lay(S.pick(OCHRE, BLUE, RED), 2.4, 1.3, 2.4, 0.4, 0.1); S.man('boatman', 'spear_guard', -0.9, 0.5, 0.4, { held: 'pole' }); S.man(S.pick('merchant', 'old_woman', 'priest'), 'sit', 2.0, 0.4, 0.2); S.man(S.pick('boy', 'woman', 'girl'), S.pick('play', 'sit', 'listen'), 3.6, 0.9, -0.5); S.flag(-4.9, 1.6, 4.2, LINEN, 0xd9cdb0); S.do(-0.7, 1.7, 3);
  },
  // a hut of leaves, a small fire, a man who has left the world; the deer are not afraid of him
  hermit(S) {
    S.p('leaf', -2.7, -2.2, 2.9, 2.3, 3.2, 0.5, 0, 1.5); S.solid(-2.7, -2.2, 1.5); S.roof(-2.7, -2.2, 2.4, 1.9, 2.8, 0, 0.5); S.p('fire', 1.5, 0.5, 0.9, 0.9, 0.9); S.fire(1.5, 0.12, 0.5, 0.42); S.solid(1.5, 0.5, 0.5); S.floor(0x8a6d4a, 2.6, 0.6, 0.1, 0.025); S.box(CLAY, 0.7, 0.5, 0.7, 3.0, 0, -1.7); S.flowers(3.0, 0.55, -1.7, 9, 0.3, LEAF, 0x6f8a3a, ROSE); S.t('bush', 3.0, -1.7, 0, 0.42);
    S.lay(0xa3763f, 1.1, 1.5, 0.3, -0.8, 0.1); S.man('ascetic', S.pick('sit', 'pray_fire'), 0.3, -0.7, 0.9); S.t('jar', -0.6, -0.4, 0, 0, 0x5a3a26); S.stick(WOOD, [-1.0, 0, -0.9], [-1.5, 1.6, -1.3], 0.025, 0.02, 4); S.cloth(0xc9742c, -4.6, 1.0, -3.4, 0.5, 1.5, 0.9); S.stick(WOOD, [-4.7, -0.1, 1.05], [-4.7, 1.55, 1.05], 0.035, 0.03, 4); S.stick(WOOD, [-3.3, -0.1, 0.45], [-3.3, 1.55, 0.45], 0.035, 0.03, 4); if (S.rich) S.t('bundle', 3.6, 0.6, 0.6);
    S.beast(S.pick('chital', 'cow', 'calf'), 4.4, 2.6, -1.2, { tris: 420, clips: 'graze,idle', r: 0.34 }); S.do(1.2, -1.6 + 3.0, 3);
  },
  // the last rites by the water
  pyre(S) {
    for (const d of [-0.5, 0.5]) S.t('logs', -0.6 + d, -1.6, 0, 0, DARK, 2.3); S.t('logs', -0.6, -1.6, 0, 0.42, SOOT, 2.1); S.mark(SOOT, 2.7, 2.3, -0.6, -1.6); for (const [z, h] of [[-2.3, 1.1], [-1.6, 1.5], [-0.9, 1.0]]) S.fire(-0.6, 0.45, z, h); S.smoke(-0.6, 1.4, -1.6, 0.8, 12, 16); S.solid(-0.6, -1.6, 1.5);
    S.man(S.pick('young', 'man', 'old'), 'mourn', 1.7, 0.4, at(1.7, 0.4, -0.6, -1.6)); S.man(S.pick('old_woman', 'priest', 'woman'), S.v % 3 === 1 ? 'pray' : 'sad', 3.0, -0.5, at(3, -0.5, -0.6, -1.6)); for (const d of [-0.3, 0.3]) S.stick(PALE, [-3.6 + d, 0.1, -0.4], [-3.9 + d, 0.1, 1.9], 0.04, 0.04, 5); for (let i = 0; i < 4; i++) S.box(DARK, 0.75, 0.04, 0.1, -3.67 - i * 0.07, 0.14, 0.1 + i * 0.45, 0.13); S.t('jar', 0.9, -3.4); S.b(new THREE.LatheGeometry([[0.1, 0.05], [0.2, 0.15], [0.17, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 7), CLAY, 1.5, 0, -3.1); S.flowers(-2.6, 0, -2.8, 8, 0.5, MARIGOLD, LINEN); S.heap(0x77706a, 1.0, 0.22, 3.4, -3.4); S.heap(0x6e6861, 0.8, 0.18, -4.6, -3.5); S.do(1.6, 1.5, 3);
  },
  // a post of the king's guard
  watch(S) {
    const c = S.pick(RED, OCHRE, BLUE); S.deck(2.3, 2.0, 2.7, -1.6, -1.8, true, { side: 1 }); S.man('soldier', 'attend', -1.7, -1.5, 0.2, { y: 2.79, ax: -1.6, az: -1.8 }); S.man(S.pick('soldier2', 'old_soldier'), 'spear_guard', 1.3, 2.4, 0.1, { held: 'spear' }); S.flag(3.4, -1.5, 5.4, c, c); S.p('rack', 2.6, -3.0, 2.2, 1.35, 1.4, 0.2); S.solid(2.6, -3, 0.9);
    for (let i = 0; i < 3; i++) S.stick(IRON, [3.4 + Math.cos(i * 2.1) * 0.24, 0, 0.6 + Math.sin(i * 2.1) * 0.24], [3.4 + Math.cos(i * 2.1) * 0.12, 0.85, 0.6 + Math.sin(i * 2.1) * 0.12], 0.025, 0.02, 4, { ax: 3.4, az: 0.6 }); S.b(new THREE.CylinderGeometry(0.34, 0.2, 0.22, 8), IRON, 3.4, 0.92, 0.6); S.fire(3.4, 1.0, 0.6, 0.5); S.solid(3.4, 0.6, 0.4); S.b(new THREE.CylinderGeometry(0.42, 0.36, 0.7, S.rich ? 12 : 8), c, -3.9, 0.42, 0.7); S.b(new THREE.CylinderGeometry(0.43, 0.43, 0.05, S.rich ? 12 : 8), LINEN, -3.9, 0.79, 0.7); S.solid(-3.9, 0.7, 0.5); S.shield(0.4, -0.9, 0.3, c, 0.6); S.do(1.3, 3.4, 3.2);
  },
  // half the field is cut
  harvest(S) {
    // the corn that still stands: rows of ears
    const rows = S.rich ? 8 : 5; for (let i = 0; i < rows; i++) for (const back of [0, 1]) { const n = S.rich ? 7 : 5, g = new THREE.PlaneGeometry(8.5, 1, n * 2, 2), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k), up = y > -0.2, x = p.getX(k), c = Math.round((x / 8.5 + 0.5) * n * 2); p.setY(k, y > 0.2 ? 1.02 + 0.12 * Math.sin(c * 5.3 + i) : up ? 0.6 : 0); p.setZ(k, (c % 2 ? 0.13 : -0.13) + (up ? 0.12 * Math.sin(x * 2 + i) : 0)); } g.setAttribute('soft', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, k) => (p.getY(k) > 0.8 ? 0.12 : 1)), 1)); if (back) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = t; } } g.computeVertexNormals(); const q = g.toNonIndexed(), a = q.attributes.position, c = new Float32Array(a.count * 3), lo = new THREE.Color(0x8a7434), hi = new THREE.Color(0xdcb85a); for (let k = 0; k < a.count; k++) { const w = a.getY(k) > 0.3 ? hi : lo; c[k * 3] = w.r; c[k * 3 + 1] = w.g; c[k * 3 + 2] = w.b; } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); this_(S, q, -2.4, -6.6 + i * (S.rich ? 0.5 : 0.8)); }
    S.mark(0x8f7a45, 7.4, 4.6, 0, -0.2); for (const [x, z] of [[3.4, -3.6], [4.6, -1.9], [5.6, -4.4], [2.2, -1.6]].slice(0, S.rich ? 4 : 3)) { for (let i = 0; i < 4; i++) S.stick(i % 2 ? STRAW : 0xc9a75a, [x + Math.cos(i * 1.57) * 0.3, 0, z + Math.sin(i * 1.57) * 0.3], [x - Math.cos(i * 1.57) * 0.12, 1.15, z - Math.sin(i * 1.57) * 0.12], 0.19, 0.13, 6, { ax: x, az: z }); S.b(new THREE.ConeGeometry(0.42, 0.4, 7), 0xcaa552, x, 1.25, z, 0, 0, 0); S.solid(x, z, 0.55); }
    S.man('farmer', 'reap', -1.9, -1.9, PI, { held: 'sickle' }); S.man('woman', 'reap', -3.8, -1.7, PI + 0.3, { held: 'sickle' }); if (S.fine > 1 || S.v % 3 === 0) S.man('woman2', 'carry', 2.6, 1.6, 1.1); S.t('bundle', -0.3, -0.4, 0.4); S.t('bundle', -3.0, 0.1, 1.1); S.t('jar', 0.9, 0.7); if (S.rich) S.t('jar', 1.3, 0.5); S.do(-1.9, -0.4, 3);
  },
  // where men died long ago: wheels, spears, a helmet, bones in the grass
  bones(S) {
    S.wheel(-2.4, -1.6, { turn: 0.6, lean: 0.35, sunk: 0.35, broken: true }); S.wheel(2.9, 0.6, { flat: true, tilt: 0.2, broken: true }); S.stick(DARK, [1.0, 0.05, -2.9], [3.3, 0.6, -2.2], 0.07, 0.06, 5); S.box(DARK, 1.2, 0.09, 0.9, 1.0, 0.14, -2.9, 0.4, 0.2, 0.25); for (const [x, z, a, h] of [[-0.7, -2.4, 0.18, 1.5], [0.4, 0.9, -0.3, 1.2], [-3.6, 1.0, 0.35, 1.7], [3.8, -1.6, -0.15, 1.4]]) { S.stick(0x7a6a55, [x, -0.1, z], [x + a * h, h, z + a * 0.4], 0.02, 0.018, 4); S.stick(0x6b4a38, [x + a * h, h, z + a * 0.4], [x + a * h * 1.17, h + 0.24, z + a * 0.5], 0.04, 0.003, 4, { ax: x, az: z }); }
    S.ribs(-0.4, -0.7, 0.8, 6, 0.42); S.skull(0.6, -1.4, 0.7, 1.5); S.skull(-2.0, 0.9, 0.3); S.skull(1.9, 1.7, -0.5); for (let i = 0; i < (S.rich ? 9 : 5); i++) S.bone(-3 + S.r() * 6, -2 + S.r() * 4.4, S.r() * 6, 0.3 + S.r() * 0.2); S.shield(-1.3, 1.4, 0.4, 0x5c3a2a, 1.1); S.b(new THREE.SphereGeometry(0.17, 7, 4, 0, PI * 2, 0, PI / 2), 0x6d5a3e, 1.3, 0.02, 0.2, 0.5, 0, 0.4); S.solid(-2.4, -1.6, 0.6); S.solid(1.4, -2.7, 0.9);
    S.heap(0x7f7046, 1.4, 0.25, 0, -3.6); S.beast('vulture', 0.2, 1.1 - 0.9, 2.2, { tris: 420, clips: 'peck,idle', r: 0.2, long: 0.2 }); if (S.v % 3 === 1) S.man('old_soldier', 'sad', 0.6, 2.9, PI, { held: 'staff' }); else S.beast('vulture', -3.2, -2.9, 0.6, { tris: 420, clips: 'idle,peck', r: 0.2, long: 0.2 }); S.do(0.4, 2.2, 3);
  },
  // the mound smokes day and night: wood that must not burn
  charcoal(S) {
    S.heap(0x4c4034, 2.2, 1.5, -1.2, -2.2, S.rich ? 13 : 9, 0.05); S.heap(0x5a4a38, 2.5, 0.5, -1.2, -2.2, 11, 0.04); S.smoke(-1.2, 1.4, -2.2, 0.7, 11, 12); S.smoke(-2.5, 0.7, -1.4, 0.2, 3, 6); S.solid(-1.2, -2.2, 2.25); S.roof(-1.2, -2.2, 3.6, 1.4, 3.6, 0); S.t('logs', 2.9, -3.0, 0.3); if (S.rich) S.t('logs', 4.0, -2.4, 0.2); S.solid(3.3, -2.8, 0.9); for (let i = 0; i < 3; i++) S.t('basket', 2.4 + i * 0.7, 0.2 + (i % 2) * 0.3, 0, 0, SOOT); S.heap(SOOT, 0.7, 0.35, 4.4, 1.3);
    S.man(S.pick('smith', 'man2'), 'fork', 0.6, 0.5, at(0.6, 0.5, -1.2, -2.2), { held: 'fork' }); S.man(S.pick('boy', 'forester'), S.pick('carry', 'sit'), 3.2, 1.6, -0.6); S.t('jar', -3.5, 1.2); S.do(0.9, 1.7, 3);
  },
  // wild honey: one smokes the bees out, one holds the basket
  honey(S) {
    for (const [a, y, s] of [[0.2, 3.3, 1], [-0.9, 3.9, 0.8], [1.2, 4.3, 0.7]]) S.b(new THREE.SphereGeometry(0.42 * s, 8, 6).scale(0.8, 1.15, 0.42), 0x9a6a24, Math.sin(a) * 0.62, y, -2.8 + Math.cos(a) * 0.62, 0, a, 0, { ax: 0, az: -2.8 }); for (let i = 0; i < 8; i++) S.b(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 4).rotateX(PI / 2), PALE, 0.35, 0.55 + i * 0.42, -2.3, 0, 0.3, 0, { ax: 0, az: -2.8 }); S.stick(JUTE, [0.15, 0, -2.15], [0.2, 3.9, -2.25], 0.02, 0.02, 3, { ax: 0, az: -2.8 });
    S.man('forester', 'hold_torch', -0.9, -0.6, at(-0.9, -0.6, 0, -2.8), { held: 'torch' }); S.smoke(-0.7, 1.9, -0.9, 0.2, 7, 5); S.man(S.pick('young', 'boy', 'porter'), 'give', 1.1, -0.4, at(1.1, -0.4, 0, -2.8), { held: 'basket' }); S.t('basket', 2.4, 0.7, 0, 0, 0xc98a1e); S.t('jar', 2.9, 0.2); if (S.rich) S.t('rope', -2.3, 0.7); S.t('basket', -2.9, 0.2, 0, 0, 0xc98a1e); S.do(0.2, 1.0, 3);
  },
  // the boy who keeps the birds from the corn
  machan(S) {
    S.deck(1.7, 1.6, 2.3, -0.6, -1.6, true, { side: -1 }); S.man('boy', 'drive_off', -0.6, -1.3, 0.3, { y: 2.39, ax: -0.6, az: -1.6 }); S.stick(WOOD, [3.2, -0.1, -0.9], [3.2, 1.9, -0.9], 0.045, 0.04, 5); S.stick(WOOD, [2.5, 1.45, -0.9], [3.9, 1.5, -0.9], 0.035, 0.03, 4, { ax: 3.2, az: -0.9 }); S.cloth(S.pick(OCHRE, RED, LINEN), 2.55, -0.9, 3.85, -0.9, 1.5, 0.95, { ax: 3.2, az: -0.9 }); S.t('jar', 3.2, -0.9, 0, 1.75, 0x5c4335); S.solid(3.2, -0.9, 0.3);
    S.t('jar', 0.9, 0.3); S.t('basket', 1.5, 0.0); if (S.v % 3 === 0) S.beast('goat', -3.5, 1.2, 1.2, { tris: 380, clips: 'graze,idle', r: 0.28, long: 0.4 }); else S.man('farmer', 'talk', 1.6, 1.6, -2.5); S.heap(EARTH, 0.6, 0.3, -3.9, -1.5); S.do(0.9, 1.8, 3);
  },
  // a swing hung with flowers
  swing(S) {
    for (const x of [-1.7, 1.7]) for (const z of [-0.8, 0.8]) S.stick(WOOD, [x + (x > 0 ? 0.15 : -0.15), -0.2, -1.6 + z], [x, 3.5, -1.6], 0.085, 0.07, 6, { ax: 0, az: -1.6 }); S.stick(WOOD, [-2.1, 3.42, -1.6], [2.1, 3.42, -1.6], 0.085, 0.085, 6, { ax: 0, az: -1.6 }); for (const x of [-1.85, 1.85]) S.solid(x, -1.6, 0.7); S.garland([-1.7, 3.35, -1.52], [0, 3.35, -1.52], 0.35, MARIGOLD, LINEN, { ax: 0, az: -1.6 }); S.garland([0, 3.35, -1.52], [1.7, 3.35, -1.52], 0.35, ROSE, LINEN, { ax: 0, az: -1.6 });
    const w = { y: 3.42, z: -1.6, a: 0.42 }; for (const x of [-0.34, 0.34]) S.stick(JUTE, [x, 0.62, -1.6], [x, 3.4, -1.6], 0.018, 0.018, 3, { ax: 0, az: -1.6, wind: w, s: 2.6, ph: 0 }); S.box(PALE, 0.86, 0.06, 0.34, 0, 0.58, -1.6, 0, 0, 0, { ax: 0, az: -1.6, wind: w, s: 2.6, ph: 0 }); S.man(S.v % 3 === 2 ? 'boy' : 'girl', 'swing', 0, -1.52, 0, { y: 0.12, soft: true, swing: w, ax: 0, az: -1.6 }); S.solid(0, -1.6, 0.5);
    S.man(S.pick('woman', 'girl', 'woman2'), 'play', 1.5, 1.3, at(1.5, 1.3, 0, -1.6)); S.lay(S.pick(ROSE, OCHRE, BLUE), 1.6, 1.0, -2.8, 0.9, 0.3); S.t('basket', -2.5, 0.9, 0, 0, MARIGOLD); S.t('basket', -3.1, 1.0, 0, 0, 0xc9a227); S.do(0.6, 1.9, 3);
  },
  // the bullocks have trodden the corn, now the wind takes the chaff
  threshing(S) {
    S.floor(0xa58455, 4.3, -0.4, -1.2); S.stick(WOOD, [-0.4, -0.2, -1.2], [-0.4, 1.8, -1.2], 0.09, 0.07, 6); S.solid(-0.4, -1.2, 0.2); S.heap(0xc6a24d, 1.5, 0.5, -0.9, -2.9, 9, 0.16); S.heap(0xd2b15e, 0.9, 0.55, 2.6, 0.6, 9, 0.1); S.solid(2.6, 0.6, 0.8); for (let i = 0; i < (S.rich ? 14 : 6); i++) S.b(new THREE.ConeGeometry(0.02, 0.6, 3), 0xc9a75a, -3 + S.r() * 5, 0.05, -3.5 + S.r() * 4.4, PI / 2, S.r() * 6, 0);
    S.beast('bullock', -1.9, -0.9, 0.5, { clips: 'graze,idle' }); S.beast('bullock', -3.0, -1.3, 0.55, { clips: 'idle,graze' }); S.stick(JUTE, [-0.4, 1.0, -1.2], [-1.6, 1.15, -0.2], 0.02, 0.02, 3, { ax: -0.4, az: -1.2 }); S.man('farmer', 'fork', 1.4, -1.6, at(1.4, -1.6, 2.6, 0.6), { held: 'fork' }); S.man('woman', 'give', 3.9, 1.4, at(3.9, 1.4, 2.6, 0.6), { held: 'tray' }); if (S.rich) { S.t('sack', 5.0, -0.6); S.t('sack', 5.4, -0.1); } S.do(2.2, 2.4, 3);
  },
  // ripe fruit in the shade
  mango(S) {
    const f = S.pick(0xd9a21e, 0x9c5a86, 0xc7421f); S.lay(JUTE, 3.0, 1.5, 0.8, 0.6, 0.05); for (let i = 0; i < 3; i++) { const x = -0.1 + i * 0.85; S.b(new THREE.CylinderGeometry(0.34, 0.24, 0.24, 9, 1, true), 0xa07c48, x, 0.15, 0.6, 0, 0, 0); for (let k = 0; k < (S.rich ? 9 : 5); k++) S.b(new THREE.OctahedronGeometry(0.1, S.fine > 1 ? 1 : 0).scale(0.9, 0.9, 1.15), k % 3 ? f : 0x8fa03a, x + (k ? Math.cos(k * 0.8) * 0.19 : 0), 0.27 + (k ? 0 : 0.1), 0.6 + (k ? Math.sin(k * 0.8) * 0.19 : 0), 0, k, 0, { ax: x, az: 0.6 }); } S.solid(0.8, 0.6, 0.9);
    S.man(S.pick('woman', 'old_woman', 'man2'), 'sit', 0.8, -0.6, 0); S.man(S.pick('merchant', 'young', 'girl'), 'give', 2.0, 2.0, at(2.0, 2.0, 0.8, -0.6)); S.jars(-1.7, 0.4, 2); S.t('basket', -2.4, -1.2, 0, 0, f); S.cloth(S.pick(OCHRE, RED, LINEN), -0.9, -1.9, 2.4, -1.9, 1.9, 1.1); for (const x of [-1, 2.5]) S.stick(WOOD, [x, -0.1, -1.9], [x, 2.0, -1.9], 0.05, 0.04, 5); S.do(0.9, 1.9, 3);
  },
  // the catch dries in the wind
  fish(S) {
    for (const [z, n] of S.rich ? [[-3.4, 9], [-1.9, 9]] : [[-2.4, 8]]) { for (const x of [-3.4, 0.4]) { S.stick(WOOD, [x - 0.3, -0.1, z], [x + 0.06, 1.85, z], 0.04, 0.035, 4); S.stick(WOOD, [x + 0.3, -0.1, z], [x - 0.06, 1.85, z], 0.04, 0.035, 4); S.solid(x, z, 0.35); } S.stick(PALE, [-3.8, 1.72, z], [0.8, 1.72, z], 0.03, 0.03, 4, { ax: -1.5, az: z }); for (let i = 0; i < n; i++) S.b(new THREE.OctahedronGeometry(0.2).scale(0.38, 1.25, 0.2), i % 2 ? 0xa9a08c : 0x8b8f8c, -3.2 + i * 0.42, 1.42, z, 0, i, 0, { ax: -1.5, az: z, wind: [1.7, 0.6, 0.06] }); }
    S.t('basket', 2.3, -0.7, 0, 0, 0x9aa09c); S.t('basket', 2.9, -1.1, 0, 0, 0x8b8f8c); S.man('boatman', 'kindle', 1.6, 0.4, 0.2); S.mark(0x6b5a3e, 1.5, 1.0, 1.7, 1.5, 0.3, 0.05); if (S.rich) S.t('rope', 3.3, 0.6); S.man(S.pick('woman', 'boy'), S.pick('carry', 'attend'), -2.2, 0.6, 0.3); S.beast('crow', 3.6, -0.2, -1.2, { tris: 200, clips: 'peck,idle', soft: true }); S.p('boat', -4.0, 2.3, 4.2, 3.0, 5.4, 0.3, -0.22); S.solid(-4, 2.3, 0.9); S.do(1.5, 2.6, 3.2);
  },
  // cloth of all colours
  dyers(S) {
    const L = [INDIGO, OCHRE, RED, 0x4d7a4a, ROSE, LINEN], z1 = -3.4, z2 = -1.4; for (const z of S.rich ? [z1, z2] : [z1]) { for (const x of [-4.4, 0, 4.2]) { S.stick(WOOD, [x, -0.15, z], [x, 2.45, z], 0.055, 0.045, 5); S.solid(x, z, 0.18); } S.stick(JUTE, [-4.4, 2.35, z], [4.2, 2.35, z], 0.014, 0.014, 3, { ax: 0, az: z }); } for (let i = 0; i < 4; i++) S.cloth(L[(i + S.v) % 6], -4.1 + i * 2.05 + (i > 1 ? 0.3 : 0), z1, -2.5 + i * 2.05 + (i > 1 ? 0.3 : 0), z1, 2.34, 1.75, { ax: 0, az: z1, wind: 0.34 }); if (S.rich) for (let i = 0; i < 2; i++) S.cloth(L[(i + 4 + S.v) % 6], -3.9 + i * 5.0, z2, -2.2 + i * 5.0, z2, 2.34, 1.6, { ax: 0, az: z2, wind: 0.3 });
    for (let i = 0; i < 3; i++) { const x = -1.7 + i * 1.35, z = 0.9; S.b(new THREE.CylinderGeometry(0.5, 0.42, 0.62, S.rich ? 11 : 8, 1, true), CLAY, x, 0.29, z); S.b(new THREE.CircleGeometry(0.47, S.rich ? 11 : 8).rotateX(-PI / 2), L[(i + S.v) % 6], x, 0.53, z); S.solid(x, z, 0.55); } S.man(S.pick('man2', 'woman2', 'porter'), 'wring', -1.0, -0.2, 0.2, { held: 'wet' }); S.man(S.pick('woman', 'merchant'), S.pick('attend', 'point'), 2.6, 1.6, -0.8); S.t('rolls', 3.6, 0.2, 0.5); S.do(-0.4, 2.1, 3);
  },
  // butter, grain, words: the fire eats and carries it up
  yajna(S) {
    S.p('altar', 0, -0.8, 1.7, 1.1, 1.7, 0); S.fire(0, 0.42, -0.8, 0.85); S.smoke(0, 1.2, -0.8, 0.25, 7, 9); S.solid(0, -0.8, 1.0); S.floor(0xa88a62, 3.4, 0, -0.8, 0.03); for (const [x, z] of [[-2.2, -3], [2.2, -3], [-2.2, 1.3], [2.2, 1.3]]) { S.stick(0x7f9a4a, [x, -0.1, z], [x, 2.5, z], 0.07, 0.05, 6); for (let i = 0; i < 4; i++) S.b(new THREE.ConeGeometry(0.2, 1.2, 3, 1).scale(1, 1, 0.2).translate(0, 0.6, 0).rotateX(1.0), 0x6d8c3a, x, 2.45, z, 0, i * 1.57, 0, { ax: x, az: z }); S.solid(x, z, 0.14); } S.garland([-2.2, 2.2, 1.3], [2.2, 2.2, 1.3], 0.35); if (S.rich) S.garland([-2.2, 2.2, -3], [2.2, 2.2, -3], 0.35, ROSE);
    S.man('priest', 'pray_fire', -1.75, -0.8, PI / 2); S.man(S.pick('ascetic', 'young', 'old'), 'pray_fire', 1.75, -0.8, -PI / 2); for (const x of [-1.5, 1.5]) S.t('jar', x, 0.4, 0, 0, GOLD); S.t('bundle', -1.3, -2.5, 1.5, 0, 0x8a9a4a); S.t('logs', 1.6, -2.4, 1.2, 0, WOOD, 0.8); S.flowers(0, 0.02, 0.7, 10, 0.5, MARIGOLD, ROSE, LINEN); S.do(0, 1.8, 3);
  },
  // somebody great lies here
  mound(S) {
    S.heap(0x64703a, 2.9, 1.5, 0, -2.2, S.rich ? 15 : 10, 0.03); S.solid(0, -2.2, 2.7); S.roof(0, -2.2, 3.6, 1.2, 3.6, 0); for (let i = 0; i < (S.rich ? 13 : 8); i++) { const a = i / (S.rich ? 13 : 8) * 6.283; S.b(new THREE.DodecahedronGeometry(0.24 + 0.08 * S.r()), i % 3 ? STONE : GREY, Math.cos(a) * 3.0, 0.1, -2.2 + Math.sin(a) * 3.0, i, i * 2, 0); } S.b(new THREE.CylinderGeometry(0.22, 0.3, 1.5, 6), 0x7f7768, 0, 2.05, -2.2, 0.05, 0.3, 0.04, { ax: 0, az: -2.2 }); S.garland([-0.24, 2.6, -1.95], [0.24, 2.6, -1.95], 0.3, MARIGOLD, LINEN, { ax: 0, az: -2.2 }); S.cloth(S.pick(RED, 0xc9742c), -0.2, -2.0, 0.2, -2.0, 2.35, 0.6, { ax: 0, az: -2.2 });
    S.box(STONE, 1.2, 0.22, 0.7, 0, 0, 1.15); S.t('lamp', -0.35, 1.1, 0, 0.22); S.t('lamp', 0.35, 1.15, 0, 0.22); S.flowers(0, 0.24, 1.15, 9, 0.4, MARIGOLD, LINEN, ROSE); S.solid(0, 1.15, 0.6); S.man(S.pick('old_woman', 'old_soldier', 'woman', 'young'), S.pick('namaste', 'bow_head', 'pray'), 0.1, 2.5, PI); S.spears(3.4, 1.0, 3); S.do(-0.9, 2.6, 3);
  },
  // the old snake of the ant hill gets its milk
  snake(S) {
    const c = 0x9a5f3c; for (const [x, z, r, h] of [[0, -1.6, 0.75, 1.9], [0.6, -1.2, 0.5, 1.2], [-0.6, -1.3, 0.45, 1.35], [0.2, -2.3, 0.6, 1.4]]) { const g = new THREE.ConeGeometry(r, h, S.rich ? 10 : 7, S.rich ? 3 : 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + 0.13 * Math.sin(a * 2 + p.getY(i) * 1.6 + x * 3) + 0.06 * Math.sin(p.getY(i) * 9); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); S.b(g, c, x, h / 2 - 0.1, z); } S.solid(0, -1.6, 1.05);
    const P = [[0.35, 0.06, -0.55], [0.75, 0.05, -0.2], [0.4, 0.05, 0.15], [0.0, 0.05, -0.05], [-0.05, 0.12, 0.3], [0, 0.42, 0.42], [0, 0.62, 0.44]].map((q) => V(...q)); S.b(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), S.rich ? 26 : 14, 0.042, 5), 0x3b352b, 0, 0, 0, 0, 0, 0, { wind: [0.05, -0.6, 0.12], s: 2.2 }); S.b(new THREE.SphereGeometry(0.13, 8, 5).scale(1, 1.2, 0.35), 0x4a4232, 0, 0.63, 0.44, 0.1, 0, 0, { ax: 0, az: 0, wind: [0.05, -0.6, 0.12], s: 2.2, ph: 0 }); S.P[S.P.length - 2].ph = 0;
    S.b(new THREE.LatheGeometry([[0, 0.02], [0.14, 0.03], [0.22, 0.12], [0.2, 0.12], [0.12, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 9), 0xa9773a, 0.05, 0, 1.0); S.b(new THREE.CircleGeometry(0.17, 9).rotateX(-PI / 2), 0xf3eee0, 0.05, 0.1, 1.0); S.flowers(-0.7, 0, 0.5, 9, 0.4, MARIGOLD, LINEN, RED); S.man(S.pick('woman', 'old_woman', 'woman2'), 'namaste', 0.2, 2.9, PI); if (S.v % 3 === 1) S.man('boy', 'afraid', -1.3, 3.1, PI - 0.4); S.cloth(RED, 3.0, -3.7, 3.7, -3.9, 2.0, 0.9); S.solid(0.3, 0.1, 0.5); S.do(1.0, 3.0, 3);
  },
  // salt from the far shore
  salt(S) {
    S.lay(S.pick(OCHRE, RED, JUTE), 3.2, 1.7, -0.6, 0.5, 0.06); for (const [x, z, r] of [[-1.5, 0.5, 0.42], [-0.6, 0.6, 0.5], [0.3, 0.45, 0.38]]) S.b(new THREE.ConeGeometry(r, r * 0.95, S.rich ? 10 : 7), 0xe9e6dc, x, r * 0.47, z); S.solid(-0.6, 0.5, 0.9); S.man(S.pick('merchant', 'man', 'herdsman'), 'sell', -0.6, -0.8, 0); S.man(S.pick('woman', 'porter', 'old'), 'listen', 0.6, 2.1, at(0.6, 2.1, -0.6, -0.8)); S.beast('donkey', 3.2, -1.2, 0.7, { tris: 560, clips: 'idle,graze' });
    for (const s of [-1, 1]) S.b(new THREE.SphereGeometry(0.34, 8, 5).scale(0.62, 1, 1.15), JUTE, 3.2 + Math.cos(0.7) * 0.4 * s, 0.86, -1.2 - Math.sin(0.7) * 0.4 * s, 0, 0.7, 0, { ax: 3.2, az: -1.2 }); S.b(new THREE.BoxGeometry(0.9, 0.06, 0.55), RED, 3.2, 1.14, -1.2, 0, 0.7, 0); for (let i = 0; i < 3; i++) S.t('sack', -3.2 + i * 0.55, -1.9 + (i % 2) * 0.4, i); S.solid(-2.7, -1.7, 0.7); for (const x of [-2.2, 1.2]) S.stick(WOOD, [x, -0.1, -2.0], [x, 2.1, -2.0], 0.045, 0.04, 5); S.cloth(LINEN, -2.1, -2.0, 1.1, -2.0, 2.1, 0.9); S.do(-0.3, 1.9, 3);
  },
  // the pit of the wrestlers
  wrestlers(S) {
    S.floor(0xb98a56, 3.3, -0.4, -1.1, 0.05, S.rich ? 22 : 14, true); for (let i = 0; i < (S.rich ? 16 : 9); i++) { const a = i / (S.rich ? 16 : 9) * 6.283, w = S.rich ? 1.35 : 2.4; S.b(new THREE.CylinderGeometry(0.13, 0.16, w, 5).rotateZ(PI / 2), 0x8f6a42, -0.4 + Math.sin(a) * 3.35, 0.07, -1.1 + Math.cos(a) * 3.35, 0, a, 0); }
    S.man('wrestler', 'wrestle', -0.95, -1.1, PI / 2); S.man('wrestler', 'wrestle', 0.15, -1.1, -PI / 2); if (S.rich) S.man('old', 'sit', -4.6, 0.6, 1.9); S.stick(WOOD, [4.1, 0, -0.6], [4.4, 1.0, -0.8], 0.05, 0.04, 5); S.ball(STONE, 0.24, 4.45, 1.1, -0.83, 1, 1, 1, 8, 6, { ax: 4.1, az: -0.6 }); S.b(new THREE.TorusGeometry(0.36, 0.11, 5, 11).rotateX(PI / 2), STONE, 4.2, 0.12, 0.7); S.solid(4.3, 0, 0.7); S.flag(-3.6, -3.6, 3.6, RED, RED); S.t('jar', -4.4, -0.8); S.do(-0.4, 2.9, 3.4);
  },
  // the king's elephant has his breakfast
  elephant(S) {
    S.beast('elephant_work', 0.8, -1.7, 0.5, { tris: S.rich ? 1100 : 700, clips: 'idle,graze', r: 1.05, long: 1.35 }); S.stick(WOOD, [-1.9, -0.3, -3.0], [-1.9, 0.9, -3.0], 0.13, 0.12, 7); S.solid(-1.9, -3, 0.2); S.stick(IRON, [-1.9, 0.3, -3.0], [-0.4, 0.08, -2.9], 0.035, 0.035, 4); S.man('driver', S.pick('attend', 'wash'), -1.7, 0.6, at(-1.7, 0.6, 0.8, -1.5)); S.lay(S.pick(RED, INDIGO), 1.8, 1.4, 4.6, 0.8, 0.4);
    for (let i = 0; i < (S.rich ? 9 : 5); i++) { const a = i * 0.7; S.stick(LEAF, [1.6 + Math.cos(a) * 0.3, 0.08 + (i % 3) * 0.08, 1.5 + Math.sin(a) * 0.3], [1.6 + Math.cos(a) * 1.0, 0.16 + (i % 2) * 0.12, 1.5 + Math.sin(a) * 0.7], 0.05, 0.02, 4); S.b(new THREE.ConeGeometry(0.24, 0.7, 4).scale(1, 1, 0.4).rotateX(PI / 2), i % 2 ? 0x5f7a34 : LEAF, 1.6 + Math.cos(a) * 1.0, 0.2, 1.5 + Math.sin(a) * 0.7, 0, -a + PI / 2, 0); } S.solid(1.6, 1.5, 0.7); S.jars(-3.8, -0.9, 2, 0.6); S.do(-1.4, 1.8, 3.2);
  },
  // a roof for whoever comes
  rest(S) {
    S.box(0xa07a55, 6.2, 0.42, 4.0, -1.2, -0.1, -2.6); for (const x of [-4, -1.2, 1.6]) for (const z of [-4.3, -0.9]) { S.stick(WOOD, [x, 0.25, z], [x, 2.75, z], 0.1, 0.085, 6, { ax: -1.2, az: -2.6 }); S.solid(x, z, 0.2); } S.thatch(7.2, 5.0, 1.45, -1.2, 2.7, -2.6); S.box(0xa07a55, 6.0, 1.3, 0.2, -1.2, 0.3, -4.45, 0, 0, 0, { ax: -1.2, az: -2.6 }); for (let x = -4; x < 1.8; x += 1) S.solid(x, -4.45, 0.45); S.solid(-1.2, -4.45, 0.45);
    S.man(S.pick('merchant', 'old', 'priest'), 'sit', -2.4, -1.9, 0.2, { y: 0.32, ax: -1.2, az: -2.6 }); S.man(S.pick('porter', 'man2'), 'sleep', 0.3, -2.0, PI / 2, { y: 0.36, ax: -1.2, az: -2.6 }); S.lay(S.pick(BLUE, OCHRE), 2.1, 0.9, 0.3, -2.9, 0, 0.34); S.P[S.P.length - 1].drape = false; S.P[S.P.length - 1].ax = -1.2 * S.m; S.P[S.P.length - 1].az = -2.6; S.t('tied', -3.4, -2.2, 0, 0.32); S.jars(3.2, -1.4, 2, 0.6); S.box(CLAY, 1.6, 0.35, 0.7, 3.5, 0, -1.4); S.fire(1.6, 1.85, -0.72, 0.16); S.box(WOOD, 0.24, 0.05, 0.3, 1.6, 1.74, -0.76, 0, 0, 0, { ax: -1.2, az: -2.6 }); S.beast('bullock', 5.2, 1.2, -1.8, { clips: 'graze,idle' }); S.do(-1.2, 0.6, 3.6);
  },
  // the cows graze, he plays
  herd(S) {
    const a = S.pick('cow', 'bullock'); S.man(S.pick('herdsman', 'boy'), 'flute', -2.2, -1.4, 0.5, { held: 'flute' }); S.b(new THREE.DodecahedronGeometry(0.6).scale(1.3, 0.55, 1), STONE, -3.4, 0.15, -1.3, 0, 0.5, 0); S.solid(-3.4, -1.3, 0.7); S.beast('cow', 1.8, -2.6, 1.2, { clips: 'graze,idle' }); S.beast(a, 3.9, 0.3, -0.9, { clips: 'graze,idle' }); S.beast('calf', 0.9, 0.7, 2.5, { tris: 380, clips: 'idle,graze', r: 0.32, long: 0.5 }); if (S.fine > 1) S.beast('cow', -4.8, 2.2, 1.9, { clips: 'idle,graze' });
    S.stick(WOOD, [-1.8, 0, -2.0], [-1.6, 1.7, -2.2], 0.025, 0.02, 4); S.t('tied', -2.9, -0.4); S.t('jar', -1.3, -2.2); S.do(-1.9, -0.2, 3);
  },
  // timber for the king
  cutters(S) {
    S.b(new THREE.CylinderGeometry(0.34, 0.42, 6.2, S.rich ? 10 : 7).rotateZ(PI / 2), 0x5d4630, -0.6, 0.36, -2.2, 0, 0.12, 0); for (const e of [-1, 1]) S.b(new THREE.CircleGeometry(0.34, 9).rotateY(e * PI / 2), 0xb48a55, -0.6 + e * 3.11 * Math.cos(0.12), 0.36, -2.2 - e * 3.11 * Math.sin(0.12), 0, 0.12, 0); for (const x of [-3.2, -1.8, -0.4, 1.0, 2.2]) S.solid(x, -2.2, 0.55); S.cyl(0x5d4630, 0.42, 0.38, 0.45, 3.9, 0, -2.6, 9); S.b(new THREE.CircleGeometry(0.38, 9).rotateX(-PI / 2), 0xb48a55, 3.9, 0.46, -2.6); S.solid(3.9, -2.6, 0.45);
    S.man(S.pick('forester', 'smith', 'porter'), 'hammer', 0.4, -1.1, PI, { held: 'axe' }); S.man(S.pick('man2', 'young'), 'carry', 3.0, 1.0, 0.9, { held: 'log' }); S.t('logs', -3.4, 0.6, 0.3); S.solid(-3.4, 0.6, 0.7); if (S.rich) S.t('logs', -4.3, 0.4, 0.3); for (let i = 0; i < (S.rich ? 12 : 5); i++) S.box(i % 2 ? 0xb48a55 : 0xc49a62, 0.16, 0.03, 0.08, -0.6 + S.r() * 2.2, 0.01, -1.6 + S.r() * 1.5, S.r() * 6); S.t('jar', 1.9, 0.4); S.do(0.6, 0.7, 3);
  },
  // four fours! and his friend's face
  soldiers(S) {
    const c = S.pick(LINEN, 0xb9a07a, 0xd9cdb0); S.p('tent', -3.1, -2.7, 2.6, 2.1, 3.2, 0.6); S.solid(-3.1, -2.7, 1.45); S.roof(-3.1, -2.7, 2.2, 1.7, 2.8, 0, 0.6); S.lay(S.pick(RED, INDIGO, OCHRE), 1.5, 1.5, 0.4, 0.2, 0.2); for (let i = 0; i < 5; i++) S.b(new THREE.OctahedronGeometry(0.055), DARK, 0.3 + Math.cos(i * 2) * 0.2, 0.06, 0.2 + Math.sin(i * 2) * 0.2); S.man('soldier', 'throw_dice', -0.7, 0.1, 1.5); S.man('old_soldier', S.pick('sit', 'throw_dice'), 1.7, 0.4, -1.65); S.solid(0.4, 0.2, 0.5);
    S.spears(2.2, -2.3, 4); S.shield(1.3, -2.4, 0.3, RED); S.shield(3.1, -2.2, -0.4, BLUE); S.beast('horse', 4.9, -0.2, -2.4, { tris: 700, clips: 'idle,graze' }); S.stick(WOOD, [5.3, -0.1, 1.2], [5.3, 1.1, 1.2], 0.05, 0.05, 5); S.t('hay', 4.1, 1.6); S.hearth(0.2, -2.6, 0.4, false); void c; S.do(0.5, 1.7, 3);
  },
  // a tale with pictures
  teller(S) {
    for (const x of [-1.5, 1.5]) { S.stick(WOOD, [x, -0.1, -2.4], [x, 2.5, -2.4], 0.05, 0.04, 5); S.solid(x, -2.4, 0.2); } S.stick(WOOD, [-1.6, 2.42, -2.4], [1.6, 2.42, -2.4], 0.035, 0.035, 4, { ax: 0, az: -2.4 }); S.cloth(0xd8c69c, -1.35, -2.36, 1.35, -2.36, 2.4, 1.75, { ax: 0, az: -2.4, wind: 0.05 }); const K = [[-0.9, RED, BLUE], [0, OCHRE, LEAF], [0.9, INDIGO, RED]]; for (const [x, a, b] of K) for (const y of [1.95, 1.15]) { S.box(y > 1.5 ? a : b, 0.66, 0.6, 0.012, x, y - 0.3, -2.3, 0, 0, 0, { ax: 0, az: -2.4 }); S.box(0xe0a060, 0.13, 0.34, 0.012, x - 0.1, y - 0.22, -2.285, 0, 0, 0, { ax: 0, az: -2.4 }); S.b(new THREE.CircleGeometry(0.08, 7), 0x8a5a3a, x - 0.1, y + 0.18, -2.275, 0, 0, 0, { ax: 0, az: -2.4 }); S.box(b === RED ? OCHRE : LINEN, 0.2, 0.05, 0.012, x + 0.14, y - 0.02, -2.285, 0, 0, 0.5, { ax: 0, az: -2.4 }); }
    S.man(S.pick('old', 'priest'), 'proclaim', 2.2, -1.4, -0.4, { held: 'stick' }); for (const [w, x, z] of [['boy', -1.0, 0.7], ['girl', 0.1, 1.0], ['woman', 1.2, 0.8]].slice(0, S.rich ? 3 : 2)) S.man(w, 'sit', x, z, PI + x * 0.15); S.t('lute', 2.9, -0.6, 0.7); S.b(new THREE.LatheGeometry([[0, 0.02], [0.14, 0.03], [0.22, 0.12], [0.2, 0.12], [0.12, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 8), 0xa9773a, 1.6, 0, 0); S.do(-0.4, 2.4, 3.2);
  },
  // out of the rock
  carver(S) {
    S.box(STONE, 1.5, 1.0, 1.1, -2.6, -0.1, -2.6, 0.3); S.box(GREY, 1.1, 0.7, 0.9, -1.0, -0.1, -3.5, -0.2); S.solid(-2.6, -2.6, 1.0); S.solid(-1, -3.5, 0.75); const g = new THREE.CylinderGeometry(0.42, 0.46, 3.4, 8).rotateZ(PI / 2); S.b(g, 0x9a917f, 1.2, 0.5, -1.4, 0, 0.1, 0); for (const x of [-0.1, 2.5]) S.b(new THREE.CylinderGeometry(0.52, 0.52, 0.3, 8).rotateZ(PI / 2), 0xa69d8a, x, 0.52, -1.4 - (x - 1.2) * 0.1, 0, 0.1, 0, { ax: 1.2, az: -1.4 }); for (const x of [0, 1.2, 2.4]) S.solid(x, -1.4, 0.65);
    S.man('smith', 'hammer', 1.0, -0.35, PI, { held: 'hammer' }); S.man(S.pick('young', 'boy', 'man2'), S.pick('tend', 'attend'), 3.7, 0.0, -1.3); for (let i = 0; i < (S.rich ? 12 : 5); i++) S.b(new THREE.TetrahedronGeometry(0.07 + S.r() * 0.07), i % 2 ? STONE : 0xa69d8a, -0.6 + S.r() * 3.4, 0.03, -0.8 + S.r() * 1.7, i, i, i); for (const [x, z] of [[-3.7, 0.4], [-3.1, 1.3]]) { S.b(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 10), STONE, x, 0.09, z); S.b(new THREE.CircleGeometry(0.09, 6).rotateX(-PI / 2), SOOT, x, 0.185, z); } S.solid(-3.4, 0.8, 0.8); S.do(1.2, 1.4, 3);
  },
  // everything that is green is theirs
  goats(S) {
    for (const [x, z, a, k, c] of [[-1.4, -2.0, 0.6, 1, 'graze,idle'], [0.7, -2.7, -0.7, 0.95, 'idle,graze'], [2.4, -0.9, 2.2, 1.05, 'graze,idle'], [-2.9, 0.5, 1.7, 0.7, 'idle,graze'], [1.4, 1.2, 0.4, 0.68, 'graze,idle']].slice(0, S.rich ? 5 : 3)) S.beast('goat', x, z, a, { tris: 330, clips: c, s: k, r: 0.26, long: 0.35 * k }); S.man(S.pick('boy', 'herdsman', 'girl'), 'herd', 3.9, 1.5, -1.0, { held: 'staff' }); S.t('bush', 0.2, -1.5); if (S.fine > 1) S.t('bush', -0.9, -3.6); for (const [x, z, r] of [[4.4, -2.4, 0.5], [3.7, -3.0, 0.35], [-4.5, -1.6, 0.45]]) { S.b(new THREE.DodecahedronGeometry(r).scale(1.2, 0.8, 1), STONE, x, r * 0.3, z, x, z, 0); S.solid(x, z, r); } S.do(3.2, 2.3, 3);
  },
  // the way of all oxen
  jackals(S) {
    S.ribs(0, -1.3, 1.2, 7, 0.46); S.skull(1.35, -0.8, 1.1, 1.9, true); S.mark(0x54402c, 1.9, 1.2, 0, -1.3); for (let i = 0; i < 6; i++) S.bone(-1.6 + S.r() * 3.2, -2.4 + S.r() * 2.6, S.r() * 6, 0.45); S.solid(0, -1.3, 0.8); S.beast('vulture', -0.7, -0.2, 2.6, { tris: 460, clips: 'peck,idle', r: 0.2, long: 0.2 }); S.beast('vulture', 0.7, -2.5, -0.3, { tris: 460, clips: 'idle,peck', r: 0.2, long: 0.2 }); S.beast('jackal', -2.9, 1.0, 2.2, { tris: 520, clips: 'sniff,idle', r: 0.25, long: 0.35 }); if (S.rich) { S.beast('crow', 1.7, 0.9, -1.8, { tris: 200, clips: 'peck,idle', soft: true }); S.beast('vulture', 3.4, -2.6, -1.1, { tris: 460, clips: 'idle,idle', r: 0.2, long: 0.2 }); }
    S.b(new THREE.DodecahedronGeometry(0.7).scale(1.4, 0.8, 1), GREY, 3.5, 0.2, -3.4); S.solid(3.5, -3.4, 0.8); S.do(-0.4, 1.4, 3);
  },
  // two stones at the road's sides: here one land ends.  (off: how far from the road's middle they stand)
  border(S, s) {
    for (const e of [-1, 1]) { const z = e * s.off; S.b(new THREE.BoxGeometry(0.95, 0.3, 0.8), GREY, 0, 0.08, z); const g = new THREE.CylinderGeometry(0.2, 0.36, 2.3, 4, 3).rotateY(PI / 4).scale(1.25, 1, 0.9); g.computeVertexNormals(); S.b(g, STONE, 0, 1.35, z, 0, 0, 0); S.b(new THREE.ConeGeometry(0.3, 0.36, 4).rotateY(PI / 4).scale(1.15, 1, 0.85), 0xa69d8a, 0, 2.66, z, 0, 0, 0); S.b(new THREE.CylinderGeometry(0.285, 0.305, 0.3, 4).rotateY(PI / 4).scale(1.27, 1, 0.92), S.pick(RED, OCHRE, 0xa8361f), 0, 1.7, z); S.b(new THREE.CircleGeometry(0.13, 9), GOLD, 0, 1.2, z - e * 0.265, -e * 0.06, e > 0 ? PI : 0, 0); S.solid(0, z, 0.5);
      S.garland([-0.2, 2.3, z - e * 0.22], [0.2, 2.3, z - e * 0.22], 0.3, MARIGOLD, LINEN, { ax: 0, az: z }); S.flowers(0, 0.24, z - e * 0.35, 6, 0.25, MARIGOLD, ROSE, LINEN); if (s.flags) S.flag(1.0, z + e * 0.5, 4.6, s.flags[e > 0 ? 0 : 1], s.flags[e > 0 ? 0 : 1], e * 0.3); } S.do(0, -s.off + 1.4, 2.6); if (S.use) S.useB = [0, s.off - 1.4, 2.6];
  },
};
const this_ = (S, g, x, z) => S.b(g, 0, x, 0, z, 0, 0, 0, { drape: true, wind: [0, -0.9, 0.07], s: 3, ph: (z * 0.21) % 1 });
