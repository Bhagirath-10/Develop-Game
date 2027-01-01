// The places the story is played in, built where the world's plan has only a point on the map: the old dice hall by the palace,
// the arena of the display of arms with its stands, a chariot-maker's yard.  A place of game/world/locations.json names its set
// ("set": "dice_hall"); it is put together when the hero comes near and taken away when he has gone, so the hall stands there
// for the whole game and not only while a mission runs.  A set that belongs to a time (the arena is raised in chapter 1) says so.
//
// What the sets are made of: the kit of the school (render/kit.js: timber, thatch, mud, cloth, each one mesh), and one painted
// mesh of the plain shapes (prop_plain.js) for everything small.  Flames are one mesh too; the light of the night is told where
// they are (render/burning.js).  Those who only watch are one mesh (onlookers.js).  Posts and walls stop the hero (dressSolids).
// Metres round the place: x east, z south (as in the scene), y up from the ground there.
import { wetAt, IN_WATER } from './wet_place.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Bins, kitMaterials, shed, roundHut, peepal, bush, rng } from '../render/kit.js';
import { burns } from '../render/burning.js';
import { makeChariot } from './player/mount.js';
import { onlookers, beasts } from './onlookers.js';
import { SHAPES, part, plainMat } from './prop_plain.js';
import { IS, stuff, stuffAll, stuffMat } from '../render/room_look.js';
import { sightCut } from '../render/sightcut.js';
import { flameTexture } from '../render/flame.js';
import { setFloors } from '../render/groundlife.js';
import { RQ } from '../render/quality.js';
import { darken } from './dark.js';
import { TalkRoom } from './talk_room.js';
import { storyChapter } from './story_chapter.js';
import { thingsRound, cellSteps } from './things_apart.js';
import { SETS_OWL } from './owl_tree.js';          // the night under the banyan (ch17)
import { SETS_MID, cover } from './scene_places_mid.js';          // chapters 4 to 6
import { tunnelSet } from './lac_tunnel.js';          // the miner's tunnel (ch04)
import { SETS_LATE } from './scene_places_late.js';          // chapters 7 and later
import { SETS_LAKES } from './scene_places_lakes.js';          // the banks of the story's lakes
import { SETS_LAST } from './scene_places_last.js';          // the last missions of the endings (E9)
import { SETS_E7 } from './scene_places_e7.js';          // two more last missions (e7)
import { rooms } from './scene_rooms.js';
import { wallsOfRoom } from './scene_rooms_plan.js';                  // the rooms: halls, chambers, houses, a kitchen

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const STEP_RUN = 1.1;          // so far (m) before a room's door the way rises to its floor
export const C = { wood: 0x6b4a2c, dark: 0x4a321e, pale: 0x8a6a44, red: 0x9c2f22, ochre: 0xb8862f, gold: 0xc9973a, linen: 0xe6dcc4, blue: 0x2f4a6e, straw: 0xc2a45c, clay: 0x9a5b3a, sand: 0xc4a878, nut: 0x5a3a22, mat: 0xb89a5e, stone: 0x8d8574, leaf: 0x55692f };

// what is made of wood or painted wood among the colours, and the grain along its longest side (y0: how high its foot is)
const WOODS = new Set([C.wood, C.dark, C.pale, 0x9c7a56, 0x74502f, 0x9c7450]), grown = (c, w, h, d) => WOODS.has(c) || [w, h, d].sort((a, b) => a - b)[1] < 0.45;          // (a slim piece in a dye is painted wood, a broad one a cushion)
const grain = (g, w, h, d, y0) => stuff(g, IS.WOOD, (x, y, z) => { const up = y0 + y + h / 2; return h >= w && h >= d ? [y, x + z, up] : [w >= d ? x : z, (w >= d ? z : x) + y, h > 0.5 ? up : 9]; });

// dark patches (Maker.dark): round or long under a thing at (x, z), and beside an edge from a to b, out by (dx, dz)
export const round = (x, z, rx, rz, n = 12) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; return [[x, z, 1], [x + Math.cos(b) * rx, z + Math.sin(b) * rz, 0], [x + Math.cos(a) * rx, z + Math.sin(a) * rz, 0]]; }).flat();
export const beside = (ax, az, bx, bz, dx, dz) => { const q = [[ax, az, 1], [bx, bz, 1], [bx + dx, bz + dz, 0], [ax + dx, az + dz, 0]], up = (bx - ax) * dz - (bz - az) * dx < 0; return (up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => q[i]); };

// ---------------------------------------------------------------- the maker of one set
export class Maker {
  // y(x, z): the ground there, measured from the ground of the set's middle
  constructor(y) { this.y = y; this.bins = new Bins(); this.P = []; this.P.flames = []; this.flat = []; this.seats = []; this.beasts = []; this.solids = []; this.shades = [];         // shades: tents, for the camera alone: [x, z, width, height, depth, turn]
    this.R = rng(7); }
  // is the river here (wet_place.js)?  What stands on the ground is left out there
  wet(x, z, r = 0, deep = 0.05) { return wetAt(this.y, this.sea, x, z, r, deep); }
  // a box of a kit material, or painted (a colour); y: of its foot over the ground of the middle
  box(key, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0, rep = 1.4) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (typeof key === 'number') { if (grown(key, w, h, d)) grain(g, w, h, d, y); part(this.P, g, key, x, y + h / 2, z, rx, ry, rz); return; }
    this.bins.add(key, g, new THREE.Matrix4().compose(V(x, y + h / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)), { box: rep });
  }
  // a round stick between two points
  stick(key, a, b, r0, r1 = r0, seg = 6) {
    const p = V(...a), q = V(...b), d = q.clone().sub(p), len = d.length(), g = new THREE.CylinderGeometry(r1, r0, len, seg, 1), t = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), e = new THREE.Euler().setFromQuaternion(t), m = p.lerp(q, 0.5);
    if (typeof key === 'number') { if (len > 0.5) stuff(g, IS.WOOD, (gx, gy, gz) => [gy + a[0], Math.atan2(gx, gz) * r0 + a[2], Math.min(a[1], b[1]) + (Math.abs(b[1] - a[1]) > len * 0.6 ? gy + len / 2 : 9)]); part(this.P, g, key, m.x, m.y, m.z, e.x, e.y, e.z); }
    else this.bins.add(key, g, new THREE.Matrix4().compose(m, t, V(1, 1, 1)), { scale: [1, len * 0.6] });
  }
  // a small thing of prop_plain.js at (x, z), turned, on the ground or at height y
  thing(name, x, z, ry = 0, y = null, ...more) {
    if (y === null && !/post|rope/.test(name) && this.wet(x, z)) return;
    const Q = []; Q.flames = []; SHAPES[name](Q, 0, 0, ...more); const m = new THREE.Matrix4().compose(V(x, y === null ? this.y(x, z) : y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), V(1, 1, 1));
    for (const g of Q) { g.applyMatrix4(m); this.P.push(g); }
    for (const f of Q.flames) { const v = V(f[0], f[1], f[2]).applyMatrix4(m); this.P.flames.push([v.x, v.y, v.z, f[3]]); }
  }
  // a cloth or a mat that lies on the ground and follows it
  lay(colour, w, d, x, z, ry = 0, lift = 0.02, cell = 1.5, under = []) {          // (a woven rug, or when it is narrow the border of one)
    const g = new THREE.PlaneGeometry(w, d, Math.max(1, Math.ceil(w / cell)), Math.max(1, Math.ceil(d / cell))).rotateX(-Math.PI / 2), p = g.attributes.position, slim = Math.min(w, d), long = d >= w;
    stuff(g, slim < 0.3 ? IS.BAND : IS.RUG, (a, b, c) => (long ? [a, c, w / 2] : [c, a, d / 2])); g.rotateY(ry).translate(x, 0, z);
    for (let i = 0; i < p.count; i++) p.setY(i, this.y(p.getX(i), p.getZ(i)) + lift); g.computeVertexNormals(); const list = this.town ? this.flat : this.P; part(list, g, colour); this.dark(list, colour, IS.RUG, lift + 0.004, under, (a, c) => (long ? [a - x, c - z, w / 2] : [c - z, a - x, d / 2]));
  }
  // where something stands on a floor or a rug it takes the light: a piece of the same floor just over it, dark there and going out into it.
  // T: triangles of corners [x, z, dark], fn: what the floor is at (x, z), so that the patch cannot be told from it
  dark(list, colour, is, lift, T, fn) {
    if (!T.length) return; const g = new THREE.BufferGeometry(), P = new Float32Array(T.length * 3); T.forEach(([x, z], i) => { P[i * 3] = x; P[i * 3 + 1] = this.y(x, z) + lift; P[i * 3 + 2] = z; });
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); stuff(g, is, (x, y, z, i) => { const s = fn(x, z); return [s[0], s[1], s[2], T[i][2]]; }); g.computeVertexNormals(); part(list, g, colour);
  }
  // the same on the floor of a room (base: scene_rooms.js shell)
  under(x, z, rx, rz = rx) { if (this.base) this.dark(this.P, this.base.colour, IS.FLOOR, this.base.lift + 0.004, round(x, z, rx, rz), this.base.fn); }
  // a beaten floor from (x0, z0) to (x1, z1), dark along the walls it meets (dark: [west, east, north, south]), lighter where people walk
  // (worn(x, z), 0 to 1); feet: the round feet of pillars on it [x, z, radius], a soft dark ring round each in the same floor
  floor(colour, x0, x1, z0, z1, lift, { dark = [1, 1, 1, 1], worn = () => 0, feet = [], more = [], list = this.town ? this.flat : this.P } = {}) {
    const E = 0.5, cuts = (a, b, p, q) => { const o = [a], i = a + (p ? E : 0), j = b - (q ? E : 0), n = Math.max(1, Math.round((j - i) / 1.8)); if (p) o.push(i); for (let k = 1; k <= n; k++) o.push(i + (j - i) * k / n); if (q) o.push(b); return o; };
    const X = cuts(x0, x1, dark[0], dark[1]), Z = cuts(z0, z1, dark[2], dark[3]), g = new THREE.PlaneGeometry(1, 1, X.length - 1, Z.length - 1).rotateX(-Math.PI / 2), p = g.attributes.position;
    const edge = (x, z) => (dark[0] && x === x0) || (dark[1] && x === x1) || (dark[2] && z === z0) || (dark[3] && z === z1);
    stuff(g, IS.FLOOR, (a, b, c, i) => { const x = X[i % X.length], z = Z[Math.floor(i / X.length)]; p.setXYZ(i, x, this.y(x, z) + lift, z); return [x, z, edge(x, z) ? -1 : worn(x, z)]; }); g.computeVertexNormals(); part(list, g, colour);
    const fn = (x, z) => [x, z, worn(x, z)], on = feet.filter(([fx, fz]) => fx > x0 && fx < x1 && fz > z0 && fz < z1); this.dark(list, colour, IS.FLOOR, lift + 0.005, [...on.flatMap(([fx, fz, r]) => round(fx, fz, r + 0.5, r + 0.5)), ...more], fn);
  }
  disc(colour, r, x, z, lift = 0.02) {
    const g = new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2).translate(x, 0, z), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, this.y(p.getX(i), p.getZ(i)) + lift); part(this.P, g, colour);
  }
  // a hanging cloth: folds down its length, seen from both sides
  hang(colour, w, h, x, y, z, ry = 0, folds = 5) {
    for (const back of [0, 1]) {
      const g = new THREE.PlaneGeometry(w, h, folds * 2, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (i % (folds * 2 + 1) % 2 ? 0.05 : -0.05)); stuff(g, h < 0.5 ? IS.TRIM : IS.HANG, (a, b) => [a + w / 2, h / 2 - b, w / folds]); if (back) g.rotateY(Math.PI);
      g.computeVertexNormals(); part(this.P, g, colour, x, y - h / 2, z, 0, ry, 0);
    }
  }
  flame(x, y, z, h, kind = null) { this.P.flames.push([x, y, z, h, kind]); }
  // a lamp on a turned stand, as high as a man's belt or higher: the flame in a clay bowl
  lamp(x, z, h = 1.15, kind = 'torch', ground = this.y(x, z)) {
    part(this.P, new THREE.CylinderGeometry(0.14, 0.19, 0.09, 9), C.dark, x, ground + 0.045, z); part(this.P, new THREE.CylinderGeometry(0.028, 0.04, h, 6), C.wood, x, ground + h / 2, z);
    for (const k of [0.35, 0.7]) part(this.P, new THREE.SphereGeometry(0.055, 7, 5), C.gold, x, ground + h * k, z);
    part(this.P, new THREE.CylinderGeometry(0.13, 0.05, 0.07, 9), C.clay, x, ground + h, z); this.flame(x, ground + h + 0.03, z, 0.17, kind); this.solids.push([x, z, 0.16]);
  }
  // a wooden pillar: a stone foot, a shaft that thins, painted rings, a bracket under the beam
  pillar(x, z, top, r = 0.15, ry = 0) {
    const g = this.y(x, z); this.box('stone', r * 3.2, 0.3, r * 3.2, x, g - 0.12, z); this.stick('timber', [x, g + 0.1, z], [x, top, z], r, r * 0.82, 8);
    for (const [h, c, k] of [[0.42, C.gold, 1.12], [0.52, C.red, 1.16], [0.62, C.gold, 1.12]]) part(this.P, new THREE.CylinderGeometry(r * k, r * k, 0.08, 8), c, x, g + h, z);
    part(this.P, new THREE.CylinderGeometry(r * 1.5, r * 0.95, 0.2, 8), C.red, x, top - 0.36, z);
    this.box('timber', 1.0, 0.16, 0.24, x, top - 0.24, z, ry); this.solids.push([x, z, r + 0.12]);
  }
  // what f() makes stands free in a room (a pillar, the leaves over a door, a couch, clothes on a line): the camera sees through
  // it when it comes between the lens and him, as through a crown or an awning (render/sightcut.js); the floor, the walls and the
  // ceiling never, and not what lies on the floor
  open(f) {
    const n = this.P.length, at = (this.bins.lists.get('timber') || []).length; f();
    for (const [l, i0] of [[this.P, n], [this.bins.lists.get('timber') || [], at]]) for (let i = i0; i < l.length; i++) { l[i].computeBoundingBox(); if (l[i].boundingBox.max.y > 0.35) l[i].userData.open = true; }
  }
  seat(x, z, yaw, act = 'sit', y = null, s = 1, woman) { if (y === null) { if (this.wet(x, z, 0, 0.45) && !IN_WATER.test(act)) return; y = this.y(x, z); } this.seats.push({ x, y, z, yaw, act, s, woman }); }
  // one who looks at (tx, tz)
  watch(x, z, tx, tz, act = 'sit', y = null) { this.seat(x, z, Math.atan2(tx - x, tz - z), act, y); }
  beast(kind, x, z, yaw, t = 0) { if (this.wet(x, z, 0.9, 0.15)) return; this.beasts.push({ kind, x, y: this.y(x, z), z, yaw, t }); this.solids.push([x, z, 0.7]); }
  // an open or walled shed of the school's kit, its open long side to +z when it is not turned
  shed(x, z, w, d, rot = 0, o = {}) { const y = Math.min(this.y(x, z), this.y(x - w / 2, z), this.y(x + w / 2, z)); for (const s of shed(this.bins, { x, y, z, rot, w, d, h: 2.5, seed: Math.abs(Math.round(x * 7 + z * 3)) + 1, ...o })) this.solids.push([s.p.x, s.p.z, s.r]); return y + 0.2; }
  hut(x, z, r = 1.8, rot = 0) { roundHut(this.bins, { x, y: this.y(x, z), z, r, h: 1.9, rot, seed: Math.abs(Math.round(x * 5 + z)) + 2 }); this.solids.push([x, z, r + 0.25]); }
  // a standing chariot or farm cart, its pole on a prop
  chariot(x, z, ry = 0, cart = false) {
    if (this.wet(x, z, 1.3, 0.1)) return;
    const c = makeChariot(cart).g, m = new THREE.Matrix4().compose(V(x, this.y(x, z), z), new THREE.Quaternion().setFromAxisAngle(UP, ry), V(1, 1, 1)); c.updateMatrixWorld(true);
    c.traverse((o) => { if (o.isMesh) { o.geometry.deleteAttribute('uv'); this.P.push(o.geometry.applyMatrix4(o.matrixWorld).applyMatrix4(m)); o.material.dispose(); } }); this.solids.push([x, z, 0.95]);
  }
  // a wheel that leans or lies: spokes, rim, hub
  wheel(x, z, ry = 0, lean = 0.18, lift = 0, r = 0.55, bare = false) {
    const Q = [], y = this.y(x, z) + lift; part(Q, new THREE.TorusGeometry(r, 0.045, 5, 22), C.dark, 0, 0, 0); if (!bare) { part(Q, new THREE.CylinderGeometry(0.09, 0.09, 0.2, 8), C.wood, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 6; i++) part(Q, new THREE.CylinderGeometry(0.018, 0.018, r * 2, 4), C.pale, 0, 0, 0, 0, 0, i * Math.PI / 6); }
    const m = new THREE.Matrix4().compose(V(x, y + r * Math.cos(lean) + 0.03, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-lean, ry, 0, 'YXZ')), V(1, 1, 1)); for (const g of Q) this.P.push(g.applyMatrix4(m));
  }
  // a pole with a long flag in the wind, h metres high
  flag(x, z, h, colour, len = 1.6, ry = 0.5) {
    const y = this.y(x, z); part(this.P, new THREE.CylinderGeometry(0.035, 0.06, h, 6), C.wood, x, y + h / 2, z); part(this.P, new THREE.SphereGeometry(0.075, 6, 5), C.gold, x, y + h + 0.04, z);
    for (const back of [0, 1]) { const g = new THREE.PlaneGeometry(len, 0.62, 6, 1).translate(len / 2, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getX(i) / len; p.setZ(i, Math.sin(t * 6) * 0.14 * t); p.setY(i, p.getY(i) * (1 - t * 0.75) - t * 0.18); } if (back) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a; } } g.computeVertexNormals(); part(this.P, g, colour, x, y + h - 0.4, z, 0, ry, 0); }
    this.solids.push([x, z, 0.14]);
  }
  // a sun cloth on four poles, a little slack in the middle
  awning(x, z, w, d, h, colour, edge = C.red) {
    const y = this.y(x, z); for (const b of [0, 1]) part(this.caps || (this.caps = []), new THREE.PlaneGeometry(w + 0.5, d + 0.5).rotateX(b ? Math.PI / 2 : -Math.PI / 2), colour, x, y + h - 0.12, z);   // (never drawn: the follow camera stays under the cloth, also at its edge)
    for (const [a, b, l] of [[0, 1, w], [0, -1, w], [1, 0, d], [-1, 0, d]]) for (const k of [0, 1]) part(this.caps, new THREE.PlaneGeometry(l + 0.5, 1.5).rotateY((a ? Math.PI / 2 : 0) + k * Math.PI), colour, x + a * (w / 2 + 0.25), y + h - 0.1, z + b * (d / 2 + 0.25));
    for (const a of [-1, 1]) for (const b of [-1, 1]) { this.stick('timber', [x + a * w / 2, this.y(x + a * w / 2, z + b * d / 2) - 0.1, z + b * d / 2], [x + a * w / 2, y + h, z + b * d / 2], 0.075, 0.06, 7); this.solids.push([x + a * w / 2, z + b * d / 2, 0.2]); }
    for (const back of [0, 1]) { const g = new THREE.PlaneGeometry(w + 0.5, d + 0.5, 8, 4).rotateX(back ? Math.PI / 2 : -Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (w + 0.5) * 2, v = p.getZ(i) / (d + 0.5) * 2; p.setY(i, -0.32 * (1 - u * u) * (1 - v * v)); } g.computeVertexNormals(); part(this.P, g, colour, x, y + h + (back ? -0.01 : 0.01), z); }
    for (const [a, b, l, r] of [[0, 1, w, 0], [0, -1, w, 0], [1, 0, d, 1], [-1, 0, d, 1]]) this.hang(edge, l + 0.5, 0.34, x + a * (w / 2 + 0.25), y + h, z + b * (d / 2 + 0.25), r * Math.PI / 2, Math.round(l * 1.2));
  }
  // benches in steps: from the front edge (0) back and up, along x; middle (x, z), the front looks to +z when ry = 0
  tiers(x, z, w, ry, rows = 3, first = 0.5, fill = null) {
    const c = Math.cos(ry), s = Math.sin(ry), P = (a, b) => [x + a * c + b * s, z - a * s + b * c], y = this.y(x, z), n = Math.max(2, Math.round(w / 3));
    for (let r = 0; r < rows; r++) {
      const [bx, bz] = P(0, -r * 1.5 - 0.7), h = first + r * 0.62; this.box('timber', w, 0.1, 1.5, bx, y + h - 0.1, bz, ry, 0, 0, 1.2); const [fx, fz] = P(0, -r * 1.5 + 0.03); this.box(r % 2 ? C.pale : C.wood, w, 0.56, 0.05, fx, y + h - 0.6, fz, ry);
      for (let i = 0; i <= n; i++) { const [px, pz] = P(-w / 2 + (i / n) * w, -r * 1.5 - 1.3); this.stick(C.dark, [px, y - 0.6, pz], [px, y + h, pz], 0.06, 0.05, 5); }
      if (fill) for (let i = 0, k = Math.floor(w / 0.92); i < k; i++) { const q = Math.abs(Math.sin(i * 12.7 + r * 5.1 + x)); if (q > fill) continue; const [qx, qz] = P(-w / 2 + 0.5 + i * 0.92 + (q - 0.4) * 0.3, -r * 1.5 - 0.85); this.seat(qx, qz, ry + (q - 0.4) * 0.5, r === rows - 1 || q < 0.1 ? 'cheer' : 'sit', y + h); if (r === 0) this.seats[this.seats.length - 1].near = true; }
    }
    for (let d = -w / 2; d <= w / 2; d += 0.7) { const [px, pz] = P(d, -0.35); this.solids.push([px, pz, 0.4]); }
  }
  // posts with a rope of red cloth between them
  rope(pts, h = 0.95) {
    pts.forEach(([x, z], i) => { const y = this.y(x, z); this.stick(C.wood, [x, y - 0.1, z], [x, y + h + 0.12, z], 0.05, 0.045, 6); part(this.P, new THREE.SphereGeometry(0.06, 6, 4), C.gold, x, y + h + 0.14, z); if (!i) return; const [a, b] = pts[i - 1], ya = this.y(a, b), mx = (a + x) / 2, mz = (b + z) / 2, my = (ya + y) / 2 + h - 0.22; this.stick(C.red, [a, ya + h, b], [mx, my, mz], 0.028, 0.028, 5); this.stick(C.red, [mx, my, mz], [x, y + h, z], 0.028, 0.028, 5); });
  }
  // cooking or watch fire: stones round it, sticks, the flame
  fire(x, z, h = 0.6, kind = 'hearth') { const y = this.y(x, z); for (let i = 0; i < 7; i++) part(this.P, new THREE.DodecahedronGeometry(0.13), C.stone, x + Math.cos(i * 0.9) * 0.46, y + 0.05, z + Math.sin(i * 0.9) * 0.46, i, i * 2); for (let i = 0; i < 5; i++) { const a = i * 1.257; part(this.P, new THREE.CylinderGeometry(0.035, 0.05, 0.8, 5), C.dark, x + Math.cos(a) * 0.16, y + 0.16, z + Math.sin(a) * 0.16, Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); } this.flame(x, y + 0.12, z, h, kind); this.solids.push([x, z, 0.5]); }
  // spears and shields on a rail
  arms(x, z, ry = 0, n = 8) { const c = Math.cos(ry), s = Math.sin(ry), P = (a, b) => [x + a * c + b * s, z - a * s + b * c], y = this.y(x, z), w = n * 0.24; for (const k of [-1, 1]) { const [a, b] = P(k * w / 2, 0); this.stick(C.wood, [a, y, b], [a, y + 1.25, b], 0.045); } const [a0, b0] = P(-w / 2, 0), [a1, b1] = P(w / 2, 0); this.stick(C.wood, [a0, y + 1.1, b0], [a1, y + 1.1, b1], 0.035); for (let i = 0; i < n; i++) { const [p, q] = P(-w / 2 + 0.15 + i * 0.24, 0.3), [u, v] = P(-w / 2 + 0.2 + i * 0.24, -0.16); this.stick(C.pale, [p, y, q], [u, y + 2.1, v], 0.015, 0.013, 4); part(this.P, new THREE.ConeGeometry(0.035, 0.2, 4), 0x9a8f7a, u, y + 2.18, v); } for (let i = 0; i < 2; i++) { const [p, q] = P(-w / 4 + i * w / 2, 0.42); part(this.P, new THREE.CylinderGeometry(0.36, 0.36, 0.05, 14), i ? C.red : C.ochre, p, y + 0.38, q, Math.PI / 2 - 0.25, 0, 0); } this.solids.push([x, z, 0.5]); }
  // a mud wall from a to b with a rounded cap of thatch; solid
  wall(ax, az, bx, bz, h = 1.9, th = 0.34) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 4)), ry = -Math.atan2(bz - az, bx - ax);
    for (let i = 0; i < n; i++) {
      const x = ax + (bx - ax) * (i + 0.5) / n, z = az + (bz - az) * (i + 0.5) / n, y = this.y(x, z);
      this.box('mud', L / n + 0.02, h + 0.5, th, x, y - 0.5, z, ry, 0, 0, 2.2); this.box('straw', L / n + 0.05, 0.14, th + 0.24, x, y + h - 0.03, z, ry);
    }
    for (let d = 0.2; d < L; d += 0.55) this.solids.push([ax + (bx - ax) * d / L, az + (bz - az) * d / L, 0.32]);
  }
}

// The old dice hall in "The Spear in the Dice Hall" (ch02): its back door stands open when the bolt is drawn; the ring of lamps
// falls, and from then on it is dark in there and nobody watches.  Else the door is shut and all lamps burn
const HALL_OPEN = /^(the_cook|lift_spear|high_table|the_truth|the_clap)$/, HALL_DARK = /^(the_dark|the_broom|the_leg|cheat_runs|caught|second_runner|the_lane|outside|tall_man|what_spear|the_carts|the_ox|return_spear|the_watchman|news)$/;
export function diceHall(g) {
  const R = g.runner, st = R && R.state !== 'idle' && g.def && g.def.id === 'ch02_the_dice_hall' && R.ctx && R.ctx.stage ? R.ctx.stage.id : '';
  return HALL_DARK.test(st) ? 'dark' : HALL_OPEN.test(st) ? 'open' : 'shut';
}
// a plank door in a mud wall, its bolt on the outside (-z); open it is swung out against the wall
function backDoor(T, x, z, w, shut) {
  const y = T.y(x, z), W = w - 0.16; T.box('mud', w + 0.1, 1.2, 0.34, x, y + 2.12, z, 0, 0, 0, 2.2); for (const k of [-1, 1]) T.box('timber', 0.13, 2.2, 0.42, x + k * w / 2, y - 0.05, z); T.box('timber', w + 0.4, 0.16, 0.44, x, y + 2.08, z);
  if (shut) { T.box('timber', W, 2.02, 0.07, x, y + 0.03, z - 0.05); T.box(C.dark, W * 0.8, 0.1, 0.09, x, y + 1.05, z - 0.14); for (const k of [-0.55, 0, 0.55]) T.solids.push([x + k, z, 0.32]); } else { T.box('timber', 0.07, 2.02, W, x - w / 2 - 0.02, y + 0.03, z - W / 2 - 0.16); T.box(C.dark, 0.09, 0.1, W * 0.8, x - w / 2 - 0.1, y + 1.05, z - W / 2 - 0.16); }
}
// six lamps on a wooden ring over the board, on one rope that is tied to the south-west pillar.  down: it lies on the mat
function lampRing(T, H, down) {
  const x = 0, z = -4.2, r = 1.05, y = down ? T.y(x, z) + 0.2 : 2.62, P = [-7, 0.6], py = T.y(...P);
  T.open(() => {
    part(T.P, new THREE.TorusGeometry(r, 0.045, 6, 28), C.wood, x, y, z, Math.PI / 2, 0, 0); T.stick(C.dark, [x - r, y, z], [x + r, y, z], 0.03, 0.03, 5); T.stick(C.dark, [x, y, z - r], [x, y, z + r], 0.03, 0.03, 5);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.4, lx = x + Math.cos(a) * r, lz = z + Math.sin(a) * r; part(T.P, new THREE.CylinderGeometry(0.1, 0.045, 0.07, 8), C.clay, lx, y + 0.06, lz); T.flame(lx, y + 0.09, lz, 0.15, i % 3 ? 'hand' : 'torch'); }
    if (!down) { for (let i = 0; i < 3; i++) { const a = i * 2.094; T.stick(C.rope || C.linen, [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x, H - 0.25, z], 0.014, 0.014, 4); } T.stick(C.linen, [x, H - 0.25, z], [P[0], H - 0.3, P[1] + 0.3], 0.018, 0.018, 4); }
    T.stick(C.linen, [P[0], down ? py + 2.2 : H - 0.3, P[1] + 0.3], [P[0] - 0.05, py + 1.25, P[1] + 0.3], 0.02, 0.02, 4);
    part(T.P, new THREE.TorusGeometry(0.16, 0.035, 5, 14), C.linen, P[0] - 0.02, py + 1.2, P[1] + 0.3, 0.1, 0, 0); part(T.P, new THREE.ConeGeometry(0.06, 0.24, 6), C.red, P[0] - 0.02, py + 0.94, P[1] + 0.32);
  });
}
// a line between two poles behind the hall, the washing of the palace on it, a basket below
function washingLine(T, x0, x1, z) {
  const h = 1.95, n = 5, w = (x1 - x0) / n, D = [C.linen, C.ochre, C.linen, C.blue, C.linen];
  T.open(() => { for (const x of [x0, x1]) T.stick(C.wood, [x, T.y(x, z) - 0.2, z], [x, T.y(x, z) + h + 0.1, z], 0.05, 0.04, 6); T.stick(C.linen, [x0, T.y(x0, z) + h, z], [x1, T.y(x1, z) + h, z], 0.014, 0.014, 4);
    for (let i = 0; i < n; i++) { const x = x0 + w * (i + 0.5); T.hang(D[i], w * 0.8, i % 2 ? 1.05 : 1.35, x, T.y(x, z) + h, z, 0, 3); } });
  for (const x of [x0, x1]) T.solids.push([x, z, 0.12]); T.thing('basket', x1 + 0.9, z + 0.3);
}
// ---------------------------------------------------------------- the sets
export const SETS = {
  // The old dice hall by the palace (ch02, ch09): a pillared hall under thatch, open to the lane on the south, a mat in the
  // middle with the dice ground, lamps on stands, a raised seat for guests at the back, cloths on the wall, the keeper's chest.
  // The critical edition's dice are vibhitaka nuts, thrown and counted by fours; the look of the hall is our invention.
  dice_hall: {
    see: 150, keep: 210, solids: true, state: diceHall, bare: [0, -5.2, 15.4, 13],          // (bare: its floor of clay, x, z, wide, deep: no grass grows through it)
    make(T, state) {
      const H = 3.5, X = [-7, -3.5, 3.5, 7], Z = [-11, -7.2, -3.4, 0.6];
      T.lay(C.clay, 15.4, 13, 0, -5.2, 0, 0.015, 1.6);                       // the floor: beaten earth with cow dung and red clay
      T.open(() => { for (const z of Z) for (const x of X) if (!(z === -11)) T.pillar(x, z, H); });          // (see-through between lens and hero)
      for (const z of Z) T.box('timber', 15.2, 0.24, 0.24, 0, H - 0.08, z);
      for (const x of X) T.box('timber', 0.2, 0.2, 12.4, x, H + 0.14, -5.2);
      T.bins.add('thatch', hip(17.2, 14.6, 3.1), new THREE.Matrix4().makeTranslation(0, H + 0.6, -5.2), { scale: [1, 1] }, (x, y, z, c) => { const t = Math.min(1, Math.max(0, (y - H) / 3.4)), k = 0.78 + 0.3 * t; c.setRGB(k, k * 0.99, k * 0.97); });
      // the walls: the back one whole, the sides to the breast and open above
      T.wall(-7.3, -11.4, 1.8, -11.4, 3.3); T.wall(3.6, -11.4, 7.3, -11.4, 3.3); backDoor(T, 2.7, -11.4, 1.8, state === 'shut'); T.wall(-7.4, -11.2, -7.4, -4, 1.05); T.wall(7.4, -11.2, 7.4, -4, 1.05);
      for (const [x, c] of [[-5.2, C.red], [0, C.ochre], [5.2, C.red]]) { T.hang(c, 2.3, 2.1, x, 3.0, -11.12); T.hang(C.linen, 2.3, 0.22, x, 0.98, -11.1); }
      // the dice ground: a reed mat with a red border, the low board, the nuts, what is staked
      T.lay(C.red, 5.6, 5, 0, -4.2, 0, 0.03); T.lay(C.mat, 5.2, 4.6, 0, -4.2, 0, 0.042);
      T.box(C.dark, 1.5, 0.07, 1.1, 0, T.y(0, -4.2) + 0.05, -4.2); T.box(C.pale, 1.36, 0.02, 0.96, 0, T.y(0, -4.2) + 0.12, -4.2);
      nuts(T, -0.2, -4.25, 26, T.y(0, -4.2) + 0.14);
      // the guests' seat: a blue rug with a gold hem, a bolster, two low lamps (a living guest sits on it, so it is flat)
      T.lay(C.blue, 4.4, 2.3, 0, -9.3, 0, 0.03); T.lay(C.gold, 4.4, 0.16, 0, -8.2, 0, 0.04); T.lay(C.gold, 4.4, 0.16, 0, -10.4, 0, 0.04);
      part(T.P, new THREE.CapsuleGeometry(0.19, 1.3, 3, 8), C.red, 0, T.y(0, -10.3) + 0.2, -10.2, 0, 0, Math.PI / 2);
      T.open(() => { T.lamp(-1.8, -10.2, 0.8, 'hand'); T.lamp(1.5, -10.4, 0.8, 'hand');
        for (const [x, z] of [[-2.9, -6.6], [2.9, -6.6], [-3.1, -1.7], [3.1, -1.7], [-5.6, -9.9], [5.6, -9.9]]) T.lamp(x, z, 1.15, 'hand');
        T.lamp(-3.4, 1.9, 1.9); T.lamp(3.4, 1.9, 1.9, 'hand'); });
      lampRing(T, H, state === 'dark'); washingLine(T, -9, -1.8, -15.5);
      // the keeper's corner: his chest, jars of sura, the pledges that were lost here
      T.thing('chest', -5.4, -7.6, 1.2); T.thing('chest', -5.9, -6.4, 1.6); T.thing('jar', 5.7, -7.3); T.thing('jar', 6.2, -6.8); T.thing('jar', 5.6, -6.5, 0, null, C.dark); T.thing('rolls', 5.6, -8.6, 0.6);
      T.thing('rolls', -5.7, -8.9, 0.2); T.thing('basket', -5.0, -5.4);
      for (let i = 0; i < 4; i++) T.stick('timber', [6.95, T.y(6.9, -9.6), -10 + i * 0.22], [7.2, 2.2, -10.1 + i * 0.24], 0.018, 0.016, 5);
      // before the hall: two water jars, a bench, the shoes' step
      T.thing('jar', -4.6, 1.7); T.thing('bench', 5.6, 2.1, 0); T.thing('bench', -6.1, 2.2, 0.1);
      T.box('stone', 3.4, 0.14, 0.7, 0, T.y(0, 1.3) - 0.06, 1.35);
      if (state === 'dark') T.P.flames.length = 0;          // (somebody has pulled the rope)
    },
    // in the evening it is full: men who watch the game, for whoever looks in
    people(T) {
      for (const [x, z, a] of [[6.5, -7.2, -1.2], [-4.7, -3.2, 1.75], [4.6, -5.0, -1.6], [6.6, -3.9, -1.75], [6.4, -0.9, -2.0], [-4.3, -10.2, 0.5], [6.3, -5.5, -1.5], [-6.4, -4.7, 1.5]]) T.seat(x, z, a, 'sit');
      for (const [x, z, a] of [[-5.6, -1.6, 2.0], [6.6, -2.4, -1.9], [-5.4, -2.6, 1.8], [5.0, -7.9, -0.9], [-6.2, -3.4, 1.7]]) T.seat(x, z, a, x < 0 ? 'attend' : 'idle');
    },
    open: (h, state) => state !== 'dark' && (h >= 17.5 || h < 5),
  },

  // The field of the display of arms (ch01 raises it, ch02 plays on it).  The critical edition: level ground measured by Drona, an
  // offering, a tall viewing hall with nets of pearls and gold, high platforms built by the townspeople.  Their shape is ours.
  arena: {
    see: 260, keep: 330, seen: 130, crowd: { hop: true, sides: 6, plain: true },
    state(g) {
      const id = g.runner && g.runner.state !== 'idle' && g.def ? g.def.id : '', st = g.runner && g.runner.ctx && g.runner.ctx.stage ? g.runner.ctx.stage.id : '', ch = (id && g.def.chapter) || g.progress.chapter;
      if (id === 'ch01_raising_the_arena') return /^(intro|clear_ground|measure|the_rite)$/.test(st) ? 'ground' : /^(haul_timber|raise_pavilion|the_cut_rope|kshema_has_him|the_confession)$/.test(st) ? 'frame' : 'built';
      if (/^ch02_(crowd_guard|karnas_challenge)$/.test(id)) return 'show';
      if (ch <= 1 && !g.flags.get('ch01_raising_the_arena.done')) return null;
      return ch <= 3 ? 'built' : 'old';
    },
    make(T, state) {
      const show = state === 'show', cloth = state === 'show' || state === 'built', COL = [C.red, C.ochre, C.linen, C.blue];
      const timber = (x, z, ry) => { T.thing('logs', x, z, ry); T.thing('planks', x + 1.6 * Math.cos(ry), z - 1.6 * Math.sin(ry), ry); };
      if (state === 'ground') { timber(-24, -48, 0.3); timber(-20, -52, 0.5); timber(14, -58, 1.2); T.thing('rope', -22, -45); T.thing('basket', 3, -20); T.thing('heap', 21, -29); T.thing('heap', -17, 24); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; T.thing('post', Math.cos(a) * 50, Math.sin(a) * 50, 0, null, 0.7); } return; }
      const frame = state === 'frame';
      // the stands of the townspeople on the north, two wings beside them, the drivers' benches
      for (const [x, z, w, ry] of [[0, -65.5, 26, 0], [50, -43, 15, -0.86], [-65, -2, 20, 1.571], [-59, 26, 16, 2.0], [30, 60, 20, 2.68], [2, 67, 24, 3.14], [-27, 61, 20, -2.72]]) {
        if (frame) { for (let i = 0; i <= 4; i++) { const d = -w / 2 + i * w / 4, c = Math.cos(ry), sn = Math.sin(ry); for (const [b, h] of [[0, 0.6], [-2.2, 1.4], [-4.4, 2.2]]) { const px = x + d * c + b * sn, pz = z - d * sn + b * c; T.stick(C.pale, [px, T.y(px, pz) - 0.2, pz], [px, T.y(px, pz) + h, pz], 0.075, 0.065, 6); } } T.box('timber', w, 0.12, 0.2, x, T.y(x, z) + 0.6, z, ry); }
        else { T.tiers(x, z, w, ry, state === 'old' ? 3 : 4, 0.8, show ? 0.55 : null); if (cloth) for (const k of [-1, 1]) { const c = Math.cos(ry), sn = Math.sin(ry), a = x + k * (w / 2 + 0.7) * c - 6.6 * sn, b = z - k * (w / 2 + 0.7) * sn - 6.6 * c; T.flag(a, b, 8.6, k < 0 ? C.red : C.ochre, 2.6, 0.4); } }
      }
      if (frame) { for (const [x, z, r] of [[-22, -52, 0.5], [6, -58, 1.3], [-52, 6, 0.2], [24, 52, 2]]) timber(x, z, r); for (const [x, z] of [[-26, -44], [-34, -39], [8, -56]]) T.thing('rope', x, z); T.thing('basket', -25, -47); T.arms(-20, -44, 0.2, 5); }
      // the viewing hall of the king: painted pillars, a gold net along the eaves, white cloth over it, seats, the umbrella
      const px = -30, pz = -51, py = T.y(px, pz);
      T.box('stone', 15, 0.5, 8, px, py - 0.2, pz); T.box('stone', 5, 0.24, 1.0, px, py - 0.12, pz + 4.4);
      for (const x of [-6.6, -2.2, 2.2, 6.6]) for (const z of [-3.3, 3.3]) { if (frame && (x > 3 || z < 0)) continue; T.pillar(px + x, pz + z, py + 4.6, 0.17); }
      for (let a = -7; a <= 7; a += 0.7) for (const b of [-3.6, 3.6]) T.solids.push([px + a, pz + b, 0.4]);
      for (let b = -3.2; b <= 3.2; b += 0.7) T.solids.push([px - 7.2, pz + b, 0.4], [px + 7.2, pz + b, 0.4]);
      if (!frame) {
        T.box('timber', 15, 0.22, 0.24, px, py + 4.5, pz - 3.3); T.box('timber', 15, 0.22, 0.24, px, py + 4.5, pz + 3.3);
        T.bins.add('thatch', hip(16.6, 9.6, 2.6), new THREE.Matrix4().makeTranslation(px, py + 5.05, pz), { scale: [1, 1] });
        if (cloth) {
          for (let i = 0; i < 24; i++) { const x = px - 7.2 + i * 0.626; T.hang(i % 2 ? C.gold : C.linen, 0.62, 0.42 + 0.16 * (i % 2), x, py + 4.5, pz + 3.5, 0, 1); }
          for (const x of [-4.4, 0, 4.4]) T.hang(x ? C.red : C.ochre, 3.6, 3.2, px + x, py + 4.2, pz - 3.2, 0, 8);
          T.box(C.blue, 13, 0.02, 6.4, px, py + 0.3, pz); for (const x of [-4, -1.4, 1.4, 4]) { T.box(C.wood, 1.5, 0.42, 0.9, px + x, py + 0.31, pz - 1.6); T.box(x === -1.4 ? C.gold : C.red, 1.4, 0.07, 0.8, px + x, py + 0.73, pz - 1.6); T.box(C.wood, 1.5, 0.7, 0.1, px + x, py + 0.7, pz - 2.1); }
          const Q = T.P.length; T.thing('umbrella', px - 1.4, pz - 2.4, 0, py + 0.3); void Q;
          for (const x of [-6.6, 6.6]) T.flag(px + x * 1.25, pz + 4.6, 6.4, x < 0 ? C.red : C.ochre, 2.2);
        }
        // the stand of the queens: a cloth roof, screens behind, rugs and cushions
        const qx = 32, qz = -47.5; if (cloth) { T.awning(qx, qz, 9, 5.6, 3.5, C.linen, C.red); for (const x of [-3, 0, 3]) T.hang(x ? C.ochre : C.red, 2.9, 2.6, qx + x, T.y(qx, qz) + 3.1, qz - 2.7, 0, 6); T.lay(C.red, 8, 4.6, qx, qz, 0, 0.03); T.lay(C.gold, 8, 0.2, qx, qz + 2.2, 0, 0.045); for (const x of [-2.6, 0, 2.6]) { T.box(C.wood, 1.6, 0.36, 0.8, qx + x, T.y(qx + x, qz - 1.7), qz - 1.7); T.box(x ? C.blue : C.gold, 1.5, 0.08, 0.75, qx + x, T.y(qx + x, qz - 1.7) + 0.36, qz - 1.7); } }
        // the drivers' own low benches at the side
        for (const [x, z] of [[-1.6, 0], [1.6, 0], [0, 1.6]]) T.thing('bench', 43 + x, 54.5 + z, 0.7);
      }
      // the gate towards the city, tall flags round the field, the rope before the stands
      const gx = -57, gz = -57, ry = 0.785, c = Math.cos(ry), sn = Math.sin(ry);
      for (const k of [-1, 1]) { const x = gx + k * 3.4 * c, z = gz - k * 3.4 * sn; T.pillar(x, z, T.y(x, z) + 4.8, 0.2, ry); if (cloth) T.flag(x + k * 0.9 * c, z - k * 0.9 * sn, 6.8, k < 0 ? C.red : C.ochre, 1.9); }
      if (!frame) { T.box('timber', 8.2, 0.28, 0.32, gx, T.y(gx, gz) + 4.75, gz, ry); if (cloth) for (let i = 0; i < 15; i++) { const d = -3.2 + i * 0.457; part(T.P, new THREE.ConeGeometry(0.13, 0.42, 4).rotateX(Math.PI), i % 2 ? C.leaf : C.ochre, gx + d * c, T.y(gx, gz) + 4.5, gz - d * sn); } }
      if (cloth) {
        for (let i = 0; i < 22; i++) { const a = (i + 0.5) / 22 * 6.283, x = Math.cos(a) * 58, z = Math.sin(a) * 58; if (x > 48 && Math.abs(z) < 26) continue; if (Math.hypot(x + 30, z + 47) < 10 || Math.hypot(x - 32, z + 47) < 8 || Math.hypot(x + 55, z + 55) < 9) continue; T.flag(x, z, 6.8 + (i % 3) * 0.7, COL[i % 4], 2.4, 0.4); }
        T.rope([[-12, -59], [-8, -59.4], [-4, -59.6]]); T.rope([[4, -59.6], [8, -59.4], [12, -59]]); T.rope([[-59.5, 9], [-59.8, 5], [-59.8, 1], [-59.5, -3], [-59, -7]]); T.rope([[-12, 60.5], [-4, 61.5], [4, 61.5], [12, 60.5]]);
        // the ring of white lime where they fight, low pennons round it with strings of marigolds between
        { const g = new THREE.RingGeometry(17.6, 18, 72).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, T.y(p.getX(i), p.getZ(i)) + 0.035); part(T.P, g, 0xf2ead6); }
        for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * 6.283, x = Math.cos(a) * 24, z = Math.sin(a) * 24; T.flag(x, z, 3.1, COL[i % 4], 1.1, 0.4); if (i % 4 === 3) continue; const b = (i + 1.5) / 16 * 6.283, u = Math.cos(b) * 24, v = Math.sin(b) * 24; for (let k = 1; k < 12; k++) { const t = k / 12, X = x + (u - x) * t, Z = z + (v - z) * t; part(T.P, new THREE.IcosahedronGeometry(0.075, 0), k % 3 ? C.ochre : C.leaf, X, T.y(X, Z) + 2.3 - 0.8 * 4 * t * (1 - t) * 0.6, Z); } }
        T.arms(-42, -46, 0.5, 9); T.arms(-18, -48, -0.2, 8);
        // the drums and the water
        for (const [x, z] of [[-19.5, -52], [-17.8, -52.6]]) { part(T.P, new THREE.CylinderGeometry(0.55, 0.3, 0.8, 12), C.wood, x, T.y(x, z) + 0.45, z); part(T.P, new THREE.CylinderGeometry(0.56, 0.56, 0.06, 12), C.linen, x, T.y(x, z) + 0.88, z); T.solids.push([x, z, 0.6]); }
        for (const [x, z] of [[-46, -44], [-45.4, -43.6], [20, -52], [20.6, -52.5]]) T.thing('jar', x, z);
      }
    },
    open: (h, state) => state === 'show',
    people(T) { SETS.arena.make(Object.assign(T, { P: Object.assign([], { flames: [] }), flat: [], bins: new Bins() }), 'show'); for (const q of [...T.P, ...T.flat]) q.dispose(); T.P = null; T.flat = null; T.bins = null; const py = T.y(-30, -51) + 0.31; for (const [x, z, a] of [[-31.4, -52.6, 'sit'], [-34, -51, 'idle'], [-26, -51.5, 'idle'], [-28.6, -50, 'attend'], [-35.6, -50.4, 'idle'], [-24.4, -50.2, 'attend']]) T.seat(x, z, 0, a, py); },
  },
  // The stand beside the start of the arena road (ch02, the race): two rows of benches under a cloth; people along the rope at the start.
  race_stand: {
    see: 170, keep: 230, crowd: { hop: true, plain: true }, turn: Math.PI / 2,          // (the front looks east, to the road)
    state: (g) => (g.progress.chapter <= 1 && !(g.def && g.def.chapter > 1) ? null : g.runner && g.runner.state !== 'idle' && g.def && g.def.id === 'ch02_race_for_anga' ? 'race' : 'on'),
    make(T, state) { const y = T.y(0, -3); T.tiers(0, -1.6, 14, 0, 3, 0.45, state === 'race' ? 0.6 : null); T.awning(0, -9.2, 9, 3.2, 3.6, C.ochre, C.red); void y; for (const x of [-8.4, 8.4]) T.flag(x, 0.6, 6, x < 0 ? C.red : C.blue, 2); T.thing('jar', -8, -3); T.thing('jar', -8.5, -3.4); T.thing('bench', 9.2, -2.4, 1.2);
      if (state === 'race') { T.rope([[-9, 26], [-5, 26.4], [-1, 26.6], [3, 26.6], [7, 26.4]]); for (let i = 0; i < 15; i++) T.watch(-9 + i * 1.15, 24.6 - (i % 3) * 0.8, 2, 45, i % 2 ? 'cheer' : 'idle'); } },
    open: (h, state) => state === 'race',
    people(T) { SETS.race_stand.make(Object.assign(T, { P: Object.assign([], { flames: [] }), flat: [], bins: new Bins() }), 'race'); for (const q of [...T.P, ...T.flat]) q.dispose(); T.P = null; T.flat = null; T.bins = null; },
  },
  // The king's stables east of the palace (ch02): a long open stall with the Sindhu horses, the harness rail, hay, a car being greased.
  royal_stables: { see: 95, keep: 125, make(T) { stable(T, C.red, 4); T.chariot(8.6, 0.5, -1.9); T.flag(-9, 1.5, 5.2, C.red, 1.7); } },
  // The stables of Shakuni's horsemen (ch02, the stolen pin): the same work, darker cloths, lamps for the two grooms on watch.
  gandhara_stable: { see: 95, keep: 125, turn: Math.PI, make(T) { stable(T, C.blue, 3); T.chariot(-8.4, 0.8, 1.3); T.flag(8.6, 1.4, 5.2, C.blue, 1.7); cover(T, 'hay', 6.2, 5.6); cover(T, 'hay', -5.4, 7.2); } },          // (two ricks to hide behind: ch02, ch06)
  // A smith's yard (ch01): the hearth with its goatskin bellows, the block, water, charcoal, bars and what is ready.  Iron is new and dear.
  smithy: {
    see: 95, keep: 125, turn: -Math.PI / 2,
    make(T) {
      T.shed(0, -4.4, 6.4, 4, 0, { h: 2.7 }); const y = T.y(-1.5, -4.6) + 0.2;
      T.box('mud', 1.7, 0.75, 1.3, -1.6, y, -5.0); part(T.P, new THREE.CylinderGeometry(0.42, 0.42, 0.1, 12), C.dark, -1.6, y + 0.76, -5.0); for (let i = 0; i < 9; i++) part(T.P, new THREE.DodecahedronGeometry(0.11), i % 3 ? 0x1c1714 : 0xff6a1e, -1.6 + Math.cos(i * 2.4) * 0.24, y + 0.84, -5.0 + Math.sin(i * 2.4) * 0.24, i, i); T.flame(-1.6, y + 0.8, -5.0, 0.5, 'hearth');
      T.box('mud', 1.9, 1.5, 0.3, -1.6, y, -5.85); for (const x of [-0.45, 0.05]) { part(T.P, new THREE.SphereGeometry(0.34, 9, 6).scale(1, 0.7, 1.5), 0x6e4a34, x, y + 0.26, -4.9); part(T.P, new THREE.CylinderGeometry(0.02, 0.02, 1.0, 5), C.wood, x, y + 0.8, -4.6, 0.3); }
      part(T.P, new THREE.CylinderGeometry(0.34, 0.4, 0.55, 10), C.wood, 1.2, y + 0.27, -4.0); T.box(0x55555c, 0.42, 0.2, 0.28, 1.2, y + 0.55, -4.0); T.thing('jar', 2.3, -3.6); T.thing('jar', 2.6, -4.2);
      T.box(C.dark, 1.3, 0.4, 0.5, 2.2, y, -5.6); for (let i = 0; i < 6; i++) T.box(0x5d5d64, 0.95, 0.045, 0.05, 2.2, y + 0.4 + (i % 2) * 0.05, -5.78 + i * 0.07, 0.04 * i);
      for (let i = 0; i < 5; i++) part(T.P, new THREE.ConeGeometry(0.5 - i * 0.05, 0.36, 8), 0x1f1a17, 4.1 + (i % 3) * 0.35, T.y(4.2, -4.6) + 0.15 + (i > 2 ? 0.2 : 0), -4.9 + (i % 2) * 0.4); T.thing('basket', 4.3, -3.6, 0, null, 0x241d19);
      T.arms(-4.3, -4.4, 1.3, 7); T.wheel(3.4, -2.3, 0.4, 0.25, 0, 0.55, true); T.wheel(3.7, -2.2, 0.55, 0.3, 0, 0.55, true); T.thing('bench', -3.4, -1.6, 0.4); T.thing('logs', 5.4, -2.6, 0.8); T.lamp(2.9, -2.2, 1.4);
    },
  },
  // The chariot-maker's yard in the drivers' quarter (ch01, ch02, ch03): wheels in every state, a bare car on blocks, seasoned timber.
  wheel_yard: {
    see: 95, keep: 125,
    make(T) {
      T.shed(0, -5.2, 8.4, 4.2, 0, { h: 2.7 }); const y = T.y(0, -5) + 0.2;
      for (let i = 0; i < 4; i++) T.wheel(-3.4 + i * 0.32, -6.6, 0.05, 0.2 + i * 0.02, 0.2, 0.62); for (let i = 0; i < 3; i++) T.wheel(3.3, -6.2 + i * 0.35, 1.4, 0.22, 0.2, 0.6, i > 0);
      T.box(C.wood, 2.4, 0.09, 0.8, 0.2, y + 0.66, -4.9); for (const [a, b] of [[-0.9, -0.3], [1.3, -0.3], [-0.9, 0.3], [1.3, 0.3]]) T.box(C.dark, 0.1, 0.66, 0.1, a, y, -4.9 + b); { const Q = T.y(0.2, -4.9); T.wheel(0.2, -4.9, 0, Math.PI / 2 - 0.02, y + 0.76 - Q, 0.55); }
      for (let i = 0; i < 14; i++) part(T.P, new THREE.TorusGeometry(0.06, 0.014, 3, 7, 4.5), C.straw, -0.9 + (i * 0.37) % 2.4, y + 0.02, -4.2 + (i * 0.23) % 1.1, Math.PI / 2, 0, i);
      T.thing('planks', -5.9, -4.4, 0.1); T.thing('planks', -6.6, -4.2, 0.2); T.thing('logs', 6.3, -4.6, 0.2); T.thing('logs', 6.6, -3.1, 0.5); T.chariot(5.2, 1.2, 2.5); T.thing('bench', -3.8, -1.4, 0.3); T.wheel(-5.4, -1.6, 0.7, 0.3); T.thing('jar', 4.9, -5.6); T.lamp(-2.2, -2.6, 1.4); T.lamp(2.6, -2.6, 1.4);
    },
  },
  // The store yard by the palace kitchens (ch02): a roofed store, jars in rows, grain, chests under seal; the yard is open to a car.
  palace_store: { see: 95, keep: 125, make(T) { T.shed(0, -5.4, 9.4, 4.4, 0, { h: 2.8 }); const y = T.y(0, -5.4) + 0.2; for (let i = 0; i < 7; i++) for (let k = 0; k < 2; k++) if (i !== 3) T.thing('jar', -3.9 + i * 0.62, -6.9 + k * 0.55, 0, y, i % 3 ? C.clay : C.dark); for (let i = 0; i < 6; i++) T.thing('sack', 1.6 + (i % 3) * 0.62, -6.8 + Math.floor(i / 3) * 0.6, i, y + (i > 4 ? 0.1 : 0)); T.thing('chest', 3.9, -6.6, 1.5, y); T.thing('chest', 3.9, -5.4, 1.6, y); T.thing('rolls', 3.7, -4.5, 0.4, y); T.box('timber', 3.4, 0.08, 0.6, -2.4, y + 0.7, -4.4); for (const x of [-3.9, -0.9]) T.box('timber', 0.1, 0.7, 0.5, x, y, -4.4); T.thing('goldJar', -3.4, -4.4, 0, y + 0.78); T.thing('basket', -2.5, -4.4, 0, y + 0.78); T.thing('basket', -1.6, -4.4, 0, y + 0.78, C.ochre); for (const x of [-5.6, 5.6]) T.lamp(x, -2.8, 1.5); T.thing('sack', 6.2, -4.8); T.thing('sack', 6.8, -4.6); T.thing('basket', -6.4, -4.7); T.thing('jar', -6.2, -5.6); } },
  // The market lane (ch01, ch02, ch03): a small square off the lane where the smiths' and drivers' wares, grain, cloth and garlands are sold.
  market_lane: {
    see: 95, keep: 125, turn: Math.PI / 2, crowd: { bodies: 4 },             // (open to the lane on the east)
    make(T) {
      const stall = (x, z, cloth, goods) => { T.awning(x, z, 3, 2.1, 2.35, cloth, C.linen); const y = T.y(x, z + 0.3); T.box('timber', 2.6, 0.08, 0.8, x, y + 0.62, z + 0.45); for (const k of [-1.2, 1.2]) T.box('timber', 0.09, 0.62, 0.7, x + k, y, z + 0.45); T.solids.push([x - 0.8, z + 0.4, 0.5], [x, z + 0.4, 0.5], [x + 0.8, z + 0.4, 0.5]); goods(x, z, y + 0.7); };
      stall(-6.3, -7.4, C.ochre, (x, z, y) => { for (let i = 0; i < 4; i++) T.thing('basket', x - 0.95 + i * 0.62, z + 0.45, i, y, [C.straw, 0xc9b27a, 0x7d5a30, 0x9aa04a][i]); T.thing('sack', x - 1.1, z - 0.6); T.thing('sack', x - 0.4, z - 0.7); T.thing('sack', x + 0.9, z + 1.4); });
      stall(-2.1, -8.0, C.red, (x, z, y) => { T.thing('rolls', x - 0.7, z + 0.45, 0.2, y); T.thing('rolls', x + 0.6, z + 0.45, 0.4, y); for (const [k, c] of [[-1, C.blue], [0, C.linen], [1, C.ochre]]) T.hang(c, 0.85, 1.15, x + k * 0.9, T.y(x, z) + 2.2, z - 0.9, 0, 3); });
      stall(2.1, -8.0, C.linen, (x, z, y) => { for (let i = 0; i < 5; i++) T.thing('jar', x - 1 + i * 0.5, z + 0.45, i, y, i % 2 ? C.clay : C.dark); for (let i = 0; i < 4; i++) T.thing('jar', x + 1.9 + (i % 2) * 0.5, z + 0.6 + Math.floor(i / 2) * 0.5, i); });
      stall(6.3, -7.4, C.blue, (x, z, y) => { for (let i = 0; i < 10; i++) part(T.P, new THREE.TorusGeometry(0.13, 0.035, 4, 8), i % 3 ? C.ochre : C.linen, x - 1 + i * 0.22, y + 0.03, z + 0.45 + 0.1 * (i % 2), Math.PI / 2 - 0.1); T.thing('basket', x - 0.6, z + 1.35, 0, null, C.ochre); T.thing('basket', x + 0.2, z + 1.4, 0, null, C.linen); });
      T.wheel(8.6, -4.6, 1.2, 0.25); T.wheel(8.75, -4.2, 1.2, 0.28); T.thing('chest', 8.4, -2.8, 1.5); T.thing('planks', -9, -4.4, 1.5);
      // the south side and the north side of the yard, that lay bare: a cloth seller under her awning, bales and jars along the north, two flag poles at the mouth and a string of little flags between them
      { const x = -9.4, z = 0.3, y = T.y(x, z); T.awning(x, z, 2.1, 3.2, 2.35, C.ochre, C.blue); T.box('timber', 0.8, 0.08, 2.7, x + 0.35, y + 0.62, z); for (const k of [-1.2, 1.2]) T.box('timber', 0.7, 0.62, 0.09, x + 0.35, y, z + k); T.solids.push([x + 0.35, z - 0.8, 0.5], [x + 0.35, z, 0.5], [x + 0.35, z + 0.8, 0.5]);
        for (const [k, c] of [[-0.8, C.red], [0.1, C.blue], [0.9, C.linen]]) T.box(c, 0.5, 0.2, 0.62, x + 0.35, y + 0.7, z + k, 0.1 * k); T.thing('basket', x + 0.2, z + 2.3); T.thing('sack', x - 0.3, z - 2.1); T.lay(C.straw, 3, 4.6, x + 1.3, z, 0.1); }
      for (const [k, c] of [[-1.1, C.red], [-0.4, C.ochre], [0.3, C.linen]]) T.box(c, 0.75, 0.55, 0.6, 9.9, T.y(9.9, k) - 0.04, k, 0.1 * k); T.box(C.blue, 0.7, 0.5, 0.6, 9.95, T.y(9.9, -0.4) + 0.5, -0.7, 0.2); T.solids.push([9.9, -1, 0.5], [9.9, 0, 0.5]); T.thing('jar', 9.8, 1.2); T.thing('jar', 10.1, 1.8);
      { const A = [-9.1, 4.9], B = [9.9, 3], h = 5.4, a = T.y(...A) + h, b = T.y(...B) + h, n = 18, C3 = [C.red, C.ochre, C.linen, C.blue]; T.flag(...A, 6, C.red, 1.3); T.flag(...B, 6, C.ochre, 1.3); const at = (i) => { const k = i / n; return [A[0] + (B[0] - A[0]) * k, a + (b - a) * k - 0.9 * 4 * k * (1 - k), A[1] + (B[1] - A[1]) * k]; };
        for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1), m = at(i + 0.5), g = new THREE.BufferGeometry(), L = [[...p.slice(0, 1), p[1] + 0.02, p[2]], [p[0], p[1] - 0.02, p[2]], [q[0], q[1], q[2]], [p[0] + 0.25, p[1], p[2]], [m[0], m[1] - 0.5, m[2]], [q[0] - 0.25, q[1], q[2]]]; g.setAttribute('position', new THREE.Float32BufferAttribute([...L.flat(), ...L.slice().reverse().flat()], 3)); g.computeVertexNormals(); part(T.P, g, C3[i % 4]); } }
    },
    people(T) { for (const [x, z] of [[-6.3, -7.9], [-2.1, -8.6], [2.1, -8.6], [6.3, -7.9]]) T.watch(x, z, x, 0, 'idle'); for (const [x, z, tx, tz, a] of [[-5.6, -5.4, -6.3, -8, 'attend'], [-1.4, -5.8, -2.1, -8, 'idle'], [3.0, -5.7, 2.1, -8, 'attend']]) T.watch(x, z, tx, tz, a); },
    open: (h) => h >= 6 && h < 19,
  },
  // Ekalavya's ground (ch01).  The critical edition: he made a Drona of clay in the forest and honoured him as his teacher.  The leaf roof,
  // the marks on the trees and his hut are ours.  The clay figure itself is a thing of the mission (prop_plain.js clayTeacher).
  clay_teacher: {
    see: 130, keep: 190, state: (g) => (g.runner && g.runner.state !== 'idle' && g.def && g.def.id === 'ch01_ekalavya' ? 'on' : null),
    make(T) {
      const y = T.y(0, -5.2);
      for (const [x, z] of [[-1.5, -6.3], [1.5, -6.3], [-1.5, -4], [1.5, -4]]) { T.stick(C.wood, [x, T.y(x, z) - 0.1, z], [x * 0.96, y + 2.9, z], 0.06, 0.045, 6); T.solids.push([x, z, 0.16]); } T.solids.push([0, -5.2, 1.25]);
      for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 0.25 + (i % 9) * 0.2; part(T.P, new THREE.PlaneGeometry(0.75, 0.42).rotateX(-Math.PI / 2 + 0.22), i % 3 ? C.leaf : 0x6f7f3c, Math.cos(a) * r, y + 3.12 - r * 0.13, -5.2 + Math.sin(a) * r * 0.8, 0, a, 0); part(T.P, new THREE.PlaneGeometry(0.75, 0.42).rotateX(Math.PI / 2 - 0.22), 0x46552a, Math.cos(a) * r, y + 3.1 - r * 0.13, -5.2 + Math.sin(a) * r * 0.8, 0, a, 0); }
      for (let i = 0; i < 16; i++) part(T.P, new THREE.IcosahedronGeometry(0.05, 0), i % 3 ? C.ochre : C.linen, -0.8 + i * 0.107, y + 0.4, -4.15 + 0.05 * (i % 2)); T.lamp(-0.95, -3.9, 0.4); T.lamp(0.95, -3.9, 0.4);
      T.hut(-7.4, -6.6, 1.7, 0.7); T.thing('logs', -5.2, -7.8, 0.4); T.thing('jar', -5.7, -4.8); T.thing('bundle', -5.4, -5.8, 0.3); T.fire(-4.6, -2.8, 0.34);
      for (const [x, z, r] of [[8.4, -10.5, -0.5], [11, -8.2, -0.7]]) T.thing('target', x, z, r); for (let i = 0; i < 9; i++) T.stick(C.pale, [2.3 + (i % 3) * 0.06, T.y(2.4, -4.2) + 0.03, -4.4 + i * 0.05], [3.1, T.y(3, -4.2) + 0.05, -4.3 + i * 0.05], 0.008, 0.008, 4);
    },
  },
  // The heart of the levy camp (ch03): the princes' open tent with its standard, cooking fires, arms on rails, cars and horses.  Ours.
  levy_camp: {
    see: 170, keep: 240, crowd: { bodies: 4, tris: 700 },
    make(T) {
      T.awning(0, -9, 9, 5.4, 3.6, C.red, C.ochre); T.lay(C.blue, 8, 4.6, 0, -9, 0, 0.03); for (const x of [-2.4, 0, 2.4]) { T.box(C.wood, 1.5, 0.4, 0.8, x, T.y(x, -10.6), -10.6); T.box(x ? C.ochre : C.gold, 1.4, 0.07, 0.75, x, T.y(x, -10.6) + 0.4, -10.6); } for (const x of [-3, 0, 3]) T.hang(C.ochre, 2.9, 2.7, x, T.y(x, -11.7) + 3.3, -11.7, 0, 6);
      T.flag(-6, -6.4, 7.6, C.gold, 2.6); T.flag(6, -6.4, 6.6, C.red, 2.1); T.arms(-8.4, -7.4, 0.5, 9); T.arms(8.4, -7.6, -0.5, 9);
      for (const [x, z] of [[-11, 3], [12, 5], [4, 14]]) { T.fire(x, z, 0.5); for (const k of [-0.35, 0.35]) T.stick(C.dark, [x + k * 1.6, T.y(x, z), z], [x, T.y(x, z) + 1.05, z], 0.025, 0.02, 5); T.thing('jar', x + 1.2, z - 0.8, 0, null, C.dark); T.thing('sack', x - 1.6, z - 1); }
      T.chariot(-15, -5, 0.7); T.chariot(-18.5, -2.5, 0.9); T.chariot(15.5, -6, -0.6); for (const [x, z, a, t] of [[17, 0, -1.4, 0], [18.6, 1.6, -1.5, 1], [17.4, 3.4, -1.3, 1], [-17, 5, 1.4, 0], [-18, 6.8, 1.5, 1]]) T.beast('horse', x, z, a, t);
      T.stick(C.wood, [15.6, T.y(15.6, -1) + 0.9, -1], [15.6, T.y(15.6, 5) + 0.9, 5], 0.04); for (const z of [-1, 2, 5]) T.stick(C.wood, [15.6, T.y(15.6, z), z], [15.6, T.y(15.6, z) + 1, z], 0.05); T.thing('bundle', 14.8, 1.5, 0.5); T.thing('chest', 3.6, -9.4, 1.4); T.lamp(-3.6, -7, 1.3); T.lamp(3.6, -7, 1.3);
    },
    people(T) { for (const [x, z] of [[-11, 3], [12, 5], [4, 14]]) for (let i = 0; i < 4; i++) { const a = i * 1.35 + x; T.watch(x + Math.cos(a) * 1.7, z + Math.sin(a) * 1.7, x, z, i === 3 ? 'idle' : 'sit'); } for (const [x, z, a] of [[-7, -5, 0.4], [7, -5, -0.4], [-13.4, -6.4, 0.8], [14, -4, -0.8]]) T.seat(x, z, a, 'idle'); },
  },
  // The council tent of each war camp (chapters 13 to 17): the king's open pavilion, its back and half its sides closed with
  // cloth, seats on a carpet, lamps, two standards.  The council stands in it, before the seats; open to the street (+z).  Ours.
  council_tent_k: { see: 230, keep: 300, state: atWar, make(T) { councilTent(T, C.red, C.gold, C.blue); } },
  council_tent_p: { see: 230, keep: 300, state: atWar, make(T) { councilTent(T, C.linen, C.red, C.ochre); } },
  // The royal stable of Girivraja (ch07): the stalls to the north, before them the lane from the gate into the town, with ricks and a loaded cart to hide behind.
  girivraja_stable: { see: 150, keep: 190, make(T) { stable(T, C.red, 4); T.flag(9.6, -2.4, 5.4, C.red, 1.7); cover(T, 'hay', -21, -0.6); cover(T, 'cart', -10.4, 5.2); cover(T, 'hay', 10.6, 5.4); cover(T, 'hay', 21, -0.8); cover(T, 'woodpile', 30, 5); } },
  // A halt on the road (ch03, the waystation of the Doab): a roofed resting place, a trough, the night's fires, carters who sleep by their load.
  waystation: { see: 150, keep: 210, make(T) { T.shed(0, -8.4, 11, 4.6, 0, { h: 2.6 }); const y = T.y(0, -8.4) + 0.2; for (const x of [-3.8, -1.2, 1.6]) T.box(C.mat, 1.0, 0.03, 2.0, x, y, -8.6, 0.05 * x); for (let i = 0; i < 6; i++) T.thing('sack', 3.4 + (i % 3) * 0.6, -9.6 + Math.floor(i / 3) * 0.7, i, y); T.thing('jar', -4.9, -7, 0, y); T.thing('jar', -4.4, -6.8, 0, y); T.lamp(-5.9, -5.4, 1.6); T.lamp(5.9, -5.4, 1.6); T.fire(-8, -2.2, 0.55, 'fire'); T.fire(8.6, 3.2, 0.5, 'hearth'); T.box('timber', 3, 0.5, 0.7, 11, T.y(11, -4), -4, 0.2); T.box(0x3b4a4c, 2.8, 0.02, 0.5, 11, T.y(11, -4) + 0.46, -4, 0.2); T.thing('bundle', -10.6, -5.6, 0.4); T.thing('logs', -10, -0.4, 1.2); T.chariot(-12.6, -7, 1.2, true); T.beast('bullock', 13, -5.4, -0.5, 1); T.beast('bullock', 13.2, -2.6, -2.2, 0); T.flag(6.8, -5.2, 5.4, C.ochre, 1.7); },
    people(T) { for (const [x, z, tx, tz] of [[-9.4, -3, -8, -2.2], [-8.4, -3.9, -8, -2.2], [-6.5, -1.6, -8, -2.2]]) T.watch(x, z, tx, tz, 'sit'); }, crowd: { bodies: 3 } },
  // A relay of the king's road (ch03): fresh horses in an open stall, water, a groom's hut.
  relay: { see: 150, keep: 210, make(T) { stable(T, C.ochre, 3); T.hut(-10.4, -4.6, 1.8, 0.9); T.flag(7.8, 1.2, 5.6, C.ochre, 1.8); T.chariot(9.6, -3.2, -2.2, true); } },
  // The nets of the hunt on their posts, brush, the carried game poles (ch01).
  hunt_camp: { see: 120, keep: 180, make(T) { for (let i = 0; i < 7; i++) { const x = -9 + i * 3; T.stick(C.wood, [x, T.y(x, -4) - 0.1, -4 + 0.3 * (i % 2)], [x + 0.08, T.y(x, -4) + 1.7, -4 + 0.3 * (i % 2)], 0.045, 0.035, 6); T.solids.push([x, -4 + 0.3 * (i % 2), 0.16]); } T.thing('bundle', -5, -6.2, 0.4); T.thing('basket', -3.6, -6.4); T.thing('jar', -3, -6.1); T.thing('bush', 5, -6); T.thing('bush', 8.4, -5.4); } },
  // The timber and iron landing on the river (ch01): a stage of planks, mooring posts, bales and sacks from the boats.
  landing: { see: 130, keep: 190, make(T) { T.shed(-6.5, -5, 4.6, 3.4, 0.1, { h: 2.5 }); for (let i = 0; i < 7; i++) T.thing(i % 3 ? 'sack' : 'basket', -7.8 + (i % 4) * 0.7, -5.4 + Math.floor(i / 4) * 0.8, i); T.thing('logs', 4.6, -5.4, 0.2); T.thing('logs', 5.6, -4.2, 0.3); T.thing('planks', 7.6, -5.2, 0.1); T.thing('rope', 2.4, -3.4); T.thing('rope', -3, -2.9); for (const [x, z] of [[1.6, -2.4], [-1.6, -2.4]]) T.thing('post', x, z, 0, null, 1.1); T.thing('jar', -4, -4.6); T.thing('bench', 3.2, -6.4, 0.2); } },
  // The ferry of Kampilya (ch03): the shed of the ferrymen, and at the water's edge a stage of planks, the great raft for carts and two boats.
  ferry: { see: 150, keep: 210, turn: Math.PI, make(T) {
    SETS.landing.make(T); let d = 4; while (d < 60 && T.y(0, d) > (T.sea ?? -1) - 0.35) d += 0.5; const y = (T.sea ?? T.y(0, d)) + 0.12;
    for (let i = 0; i < 10; i++) T.stick(i % 3 ? C.wood : C.dark, [-2.7 + i * 0.6, y, d + 0.6 + 0.2 * (i % 2)], [-2.7 + i * 0.6, y, d + 9 - 0.25 * (i % 3)], 0.3, 0.27, 7);
    for (const z of [1.6, 4.8, 8]) T.stick(C.dark, [-3, y + 0.3, d + z], [3, y + 0.3, d + z], 0.09, 0.09, 6); T.box(C.wood, 4.6, 0.07, 6.6, 0, y + 0.36, d + 4.8);
    for (const x of [-2.9, 2.9]) { for (const z of [1.4, 4.8, 8.2]) T.stick(C.wood, [x, y, d + z], [x, y + 1.25, d + z], 0.055, 0.05, 6); T.stick(C.linen, [x, y + 1.1, d + 1.4], [x, y + 1.1, d + 8.2], 0.025, 0.025, 5); }
    T.box(C.wood, 2.6, 0.08, 5, 0, Math.max(y + 0.36, T.y(0, d - 2)) + 0.02, d - 0.6); for (const x of [-1.9, 1.9]) { T.stick(C.dark, [x, T.y(x, d - 3) - 0.3, d - 3], [x, T.y(x, d - 3) + 1.2, d - 3], 0.1, 0.09, 7); T.stick(C.linen, [x, T.y(x, d - 3) + 0.8, d - 3], [x * 1.4, y + 0.4, d + 1.2], 0.03, 0.03, 5); }
    for (const [x, a] of [[-7.5, 0.25], [8, -0.2]]) {          // two boats: a round hull, the dark inside, thwarts
      part(T.P, new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.72, 0.55, 3), C.wood, x, y + 0.36, d + 2.6, 0, a, 0); part(T.P, new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2).scale(0.66, 1, 2.9), C.dark, x, y + 0.3, d + 2.6, 0, a, 0);
      part(T.P, new THREE.TorusGeometry(1, 0.05, 4, 20).rotateX(Math.PI / 2).scale(0.7, 1, 2.96), C.wood, x, y + 0.36, d + 2.6, 0, a, 0); for (const k of [-1.1, 0.9]) T.box(C.wood, 1.2, 0.05, 0.26, x + k * Math.sin(a), y + 0.36, d + 2.6 + k * Math.cos(a), a);
    }
    T.stick(C.wood, [2.4, y + 0.5, d + 2], [3.2, y + 0.8, d + 8.6], 0.04, 0.035, 6); T.lamp(-3.4, -1.6, 1.5);
  } },
  // Ahichchhatra hears its new lord (ch03): a cloth on the ground, the first grain and the cattle of the king's share, the people of the town.  Only in that mission.
  assembly: { see: 150, keep: 210, crowd: { plain: true, near: true }, state: (g) => (g.def && g.def.id === 'ch03_the_new_border' ? 'on' : null),
    make(T) {
      T.lay(C.red, 5.4, 3, 0, -1.6); T.lay(C.linen, 4.6, 2.2, 0, -1.6, 0, 0.035); for (let i = 0; i < 6; i++) T.thing(i % 2 ? 'basket' : 'sack', -4.4 - (i % 3) * 0.7, -2.6 + Math.floor(i / 3) * 0.8, i); for (const x of [3.4, 4.1]) T.thing('jar', x, -2.8, x);
      for (const [x, z, a, t] of [[-9, -4.6, 1.2, 0], [-10.6, -2.6, 1.0, 1]]) T.beast('bullock', x, z, a, t);
    },
    people(T) { for (let r = 0; r < 3; r++) for (let i = 0; i < 9 + r; i++) { const a = -1.15 + (i + (r % 2) * 0.5) * (2.3 / (8 + r)), R = 7.4 + r * 1.5; T.watch(Math.sin(a) * R, -1.4 + Math.cos(a) * R, 0, -1.6, r === 0 && i % 3 === 1 ? 'sit' : i % 4 === 0 ? 'attend' : 'idle'); } },
  },
  // The street of Kampilya behind the broken gate (ch03): what the town threw across the way.  The middle stays free for cars and men.
  street_war: { see: 150, keep: 210, state: (g) => (g.def && /^ch03_(karnas_charge|the_second_assault)$/.test(g.def.id) ? 'on' : null),
    make(T) {
      for (const [k, z] of [[-1, -9], [1, -3], [-1, 6], [1, 12]]) {
        const x = k * 8.4; T.thing('logs', x, z, k * 0.4); T.thing('planks', x + k * 1.6, z + 1.4, 1.2 * k); T.thing('bundle', x + k * 0.6, z - 1.5, 0.6); T.wheel(x - k * 1.3, z + 0.7, k * 0.7, 0.3); T.thing('sack', x + k * 1.8, z - 0.4, z); T.thing('jar', x - k * 0.4, z + 2.1, 0);
        for (let i = 0; i < 5; i++) T.stick(C.wood, [x + k * (0.4 + i * 0.5), T.y(x, z) - 0.1, z - 2.4], [x + k * (0.1 + i * 0.5), T.y(x, z) + 1.5, z - 3.1], 0.05, 0.012, 5); T.solids.push([x, z, 1.2]);
      }
      T.awning(-13, -2, 4.4, 2.6, 2.5, C.ochre); T.awning(13, 5, 4.4, 2.6, 2.5, C.blue); T.arms(11.8, -9, -0.6, 5); T.fire(12.4, 15, 0.7); T.fire(-12.6, 13, 0.5);
      for (let i = 0; i < 16; i++) { const x = ((i * 37) % 23) - 11, z = ((i * 53) % 29) - 13, a = i * 1.7; T.stick(C.wood, [x, T.y(x, z) + 0.02, z], [x + Math.cos(a) * 0.35, T.y(x, z) + 0.62, z + Math.sin(a) * 0.35], 0.012, 0.012, 4); }
    } },
  // The shami tree of the hidden weapons (ch12): a great tree standing alone near the burning ground, as the critical edition has it;
  // the bundle was in its branches.  "Climb, prince", and there was only grass.  Beside the place, so that a car has room at it
  shami_tree: {
    see: 760, keep: 860,          // (seen from the pastures, when the conch sounds there)
    make(T) { const x = 5.5, z = 1, y = T.y(x, z); for (const s of peepal(T.bins, { x, y, z, r: 6, h: 13, seed: 12 })) T.solids.push([s.p.x, s.p.z, s.r]); for (const [bx, bz, s] of [[11, -10, 1.3], [12.5, -4, 1.1], [4, -13, 1.2]]) bush(T.bins, { x: bx, y: T.y(bx, bz), z: bz, s, seed: 60 + bx }); },
    open: () => true,
  },
};
Object.assign(SETS, SETS_MID, SETS_OWL, SETS_LAKES, SETS_LATE, SETS_LAST, SETS_E7, rooms(), { lac_tunnel: tunnelSet });
// a low hip roof with a thick edge, its eaves at y = 0
export function hip(w, d, h, th = 0.34) {
  const W = w / 2, D = d / 2, r = Math.max(0.3, W - D), p = [], uv = [], k = 1 / 1.6, sl = Math.hypot(D, h);
  const tri = (a, b, c, ua, ub, uc) => { p.push(...a, ...b, ...c); uv.push(...ua, ...ub, ...uc); }, quad = (a, b, c, e, ua, ub, uc, ue) => { tri(a, b, c, ua, ub, uc); tri(a, c, e, ua, uc, ue); };
  quad([-W, 0, D], [W, 0, D], [r, h, 0], [-r, h, 0], [-W * k, 0], [W * k, 0], [r * k, sl * k], [-r * k, sl * k]);
  quad([W, 0, -D], [-W, 0, -D], [-r, h, 0], [r, h, 0], [-W * k, 0], [W * k, 0], [r * k, sl * k], [-r * k, sl * k]);
  tri([W, 0, D], [W, 0, -D], [r, h, 0], [-D * k, 0], [D * k, 0], [0, sl * k]); tri([-W, 0, -D], [-W, 0, D], [-r, h, 0], [-D * k, 0], [D * k, 0], [0, sl * k]);
  const e = [[-W, D], [W, D], [W, -D], [-W, -D]];
  for (let i = 0; i < 4; i++) { const [x0, z0] = e[i], [x1, z1] = e[(i + 1) % 4], L = Math.hypot(x1 - x0, z1 - z0) * k; quad([x0, -th, z0], [x1, -th, z1], [x1, 0, z1], [x0, 0, z0], [0, 0], [L, 0], [L, th * k], [0, th * k]); }
  // the underside goes up with the roof (the hall is high inside)
  quad([W, -th, D], [-W, -th, D], [-r, h - th, 0], [r, h - th, 0], [0, 0], [w * k, 0], [w * k, sl * k], [0, sl * k]); quad([-W, -th, -D], [W, -th, -D], [r, h - th, 0], [-r, h - th, 0], [0, 0], [w * k, 0], [w * k, sl * k], [0, sl * k]);
  tri([W, -th, -D], [W, -th, D], [r, h - th, 0], [0, 0], [d * k, 0], [0, sl * k]); tri([-W, -th, D], [-W, -th, -D], [-r, h - th, 0], [0, 0], [d * k, 0], [0, sl * k]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
// in the war (a mission of an earlier chapter played again: its own time)
function atWar(g) { return storyChapter(g) >= 13 ? 'on' : null; }
function councilTent(T, cloth, edge, rug) {
  const W = 13, D = 9, Z = -2.5, H = 4.1, y = T.y(0, Z), back = Z - D / 2, front = Z + D / 2;
  T.awning(0, Z, W, D, H, cloth, edge);
  // the high roof over it, on a pole at each end of the ridge
  part(T.P, hip(W + 0.7, D + 0.7, 2.3, 0.05), cloth, 0, y + H + 0.08, Z); for (const x of [-1, 1]) { const r = (W - D) / 2; part(T.P, new THREE.SphereGeometry(0.16, 8, 6), C.gold, x * r, y + H + 2.45, Z); }
  // cloth as high as a man behind and half along the sides, tied to light poles; nobody walks through it
  for (let i = 0; i < 4; i++) T.hang(i % 2 ? cloth : edge, W / 4 + 0.06, 2, (i - 1.5) * W / 4, y + 2, back, 0, 5);
  for (const k of [-1, 1]) { T.hang(cloth, D * 0.55, 2, k * W / 2, y + 2, back + D * 0.275, Math.PI / 2, 6); T.stick(C.wood, [k * W / 2, y - 0.1, back + D * 0.55], [k * W / 2, y + H, back + D * 0.55], 0.06, 0.05, 6); for (let z = back + 0.5; z < back + D * 0.55; z += 0.8) T.solids.push([k * W / 2, z, 0.42]); }
  for (let x = -W / 2 + 0.5; x < W / 2; x += 0.8) T.solids.push([x, back, 0.42]);
  // the carpet, the king's seat in the middle and three on each side of it
  T.lay(rug, W - 2, D - 2, 0, Z, 0, 0.03); T.lay(C.gold, W - 2, 0.22, 0, front - 1.1, 0, 0.045); T.lay(C.gold, W - 2, 0.22, 0, back + 1.1, 0, 0.045);
  for (const x of [-4.4, -2.7, 0, 2.7, 4.4]) { const z = back + (x ? 1.5 : 1.3), w = x ? 1.2 : 1.7, h = x ? 0.38 : 0.55; T.box(C.wood, w, h, 0.8, x, T.y(x, z), z); T.box(x ? edge : C.gold, w - 0.1, 0.08, 0.72, x, T.y(x, z) + h, z); T.solids.push([x, z, x ? 0.65 : 0.85]); }
  T.box(C.wood, 1.7, 1.1, 0.12, 0, y + 0.5, back + 0.88); T.box(edge, 1.3, 0.75, 0.05, 0, y + 0.72, back + 0.96);
  for (const x of [-5.6, 5.6]) { T.lamp(x, back + 1, 1.5); T.lamp(x, front - 0.6, 1.5); }
  T.thing('chest', -5.6, back + 2.6, 1.6); T.thing('jar', 5.7, back + 2.5);
  // before it: the standards, the spears of the guard, a watch fire on each side
  T.flag(-W / 2 - 1.6, front + 0.8, 9, edge, 2.8); T.flag(W / 2 + 1.6, front + 0.8, 9, edge, 2.8); T.arms(-W / 2 - 3.2, front - 2.5, 0.5, 8); T.arms(W / 2 + 3.2, front - 2.5, -0.5, 8); T.fire(-W / 2 - 2.6, front + 4.5, 0.5); T.fire(W / 2 + 2.6, front + 4.5, 0.5);
}
// an open stall: horses at the rail under thatch, hay, harness on pegs, water, a lamp at each end
function stable(T, colour, n) {
  const w = n * 2.6 + 0.8, z0 = -5.6; T.shed(0, z0, w, 4.4, 0, { h: 2.8 }); const y = T.y(0, z0) + 0.2;
  for (let i = 0; i <= n; i++) { const x = -w / 2 + 0.4 + i * 2.6; T.box('timber', 0.1, 1.15, 2.7, x, y, z0 - 0.5); T.solids.push([x, z0 - 1.4, 0.3], [x, z0, 0.3]); }
  T.box('timber', w - 0.6, 0.45, 0.6, 0, y + 0.25, z0 - 1.75); T.box(0xa87a38, w - 0.9, 0.2, 0.45, 0, y + 0.62, z0 - 1.75);
  for (let i = 0; i < n; i++) { const x = -w / 2 + 1.7 + i * 2.6; T.beast('horse', x, z0 - 0.35, Math.PI + 0.08 * (i % 3 - 1), i); T.box(colour, 1.5, 0.5, 0.04, x, y + 2.0, z0 + 2.02); T.box(0x7d5a2c, 1.9, 0.05, 2.6, x, y, z0 - 0.2); }
  T.solids.push(...Array.from({ length: Math.floor(w) }, (_, i) => [-w / 2 + 0.5 + i, z0 - 1.7, 0.45]));
  for (const x of [-w / 2 - 0.5, w / 2 + 0.5]) T.lamp(x, z0 + 2.6, 1.6);
  // the harness rail and what lies about
  const hx = w / 2 + 1.6; for (const k of [-0.9, 0.9]) T.stick(C.wood, [hx + k, T.y(hx, -4.6), -4.6], [hx + k, T.y(hx, -4.6) + 1.3, -4.6], 0.05); T.stick(C.wood, [hx - 1.1, T.y(hx, -4.6) + 1.25, -4.6], [hx + 1.1, T.y(hx, -4.6) + 1.25, -4.6], 0.045);
  for (let i = 0; i < 3; i++) { part(T.P, new THREE.TorusGeometry(0.2, 0.03, 5, 14), i % 2 ? C.dark : colour, hx - 0.6 + i * 0.6, T.y(hx, -4.6) + 1.02, -4.52); } T.hang(colour, 0.7, 0.55, hx + 0.5, T.y(hx, -4.6) + 1.27, -4.55);
  const lx = -w / 2 - 1.8; T.thing('hay', lx, -5.6); T.thing('hay', lx - 0.8, -4.7, 1); T.thing('jar', lx + 0.4, -3.7); T.thing('jar', lx + 0.9, -3.4); T.thing('bundle', lx - 0.2, -3.6, 0.4); T.wheel(hx + 0.2, -6.2, 0.2, 0.24);
}
// a throw of vibhitaka nuts: small, brown, five-sided
export function nuts(T, x, z, n, y) { for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.03 + 0.045 * Math.sqrt(i); part(T.P, new THREE.OctahedronGeometry(0.03, 0).scale(1, 0.8, 1), i % 3 ? C.nut : C.wood, x + Math.cos(a) * r * 1.6, y + 0.02 + (i < 8 ? 0.035 : 0), z + Math.sin(a) * r, a, a * 2, 0); } }

// ---------------------------------------------------------------- near the hero they stand, far away they go
const DOOR_M = 3;
const RUSH_MS = 5, HELD_MS = 4000, DARK_MS = 1500, BLACK_M = 35;          // (soon: work a picture; a place set up before he comes stays so long; never dark longer; dark for what comes up this near: the rest is behind walls)
export class ScenePlaces {
  constructor(g) { this.g = g; this.talk = new TalkRoom(g); this.t = 0; this.live = new Map(); this.list = null; this.log = []; this.blockers = []; this.rush = []; g.bus.on('StageStarted', (e) => this.toDoor(e.stageId)); }
  tick(dt) {
    // twice a second, also while the story stands still; at once when he was set down somewhere else (a checkpoint, a ride)
    const g = this.g, p = g.state.pos, now = performance.now(), far = !this.at || Math.hypot(p.x - this.at.x, p.z - this.at.z) > 20 || !!g.cine !== this.cine; this.t -= dt; if (this.rush.length) { this.hurry(); if (!far) return; }
    if (this.job) { if (this.job.next().done) this.job = null; if (!far) return; if (this.job) { this.rush.push(this.job.as); this.job = null; } }          // (set down elsewhere: what was begun is ended too)
    if (this.t > 0 && now - this.real < 500 && !far) return;
    this.t = 0.5; this.real = now; this.at = p.clone(); this.cine = !!g.cine;
    { let n = 0; for (const p of g.props.values()) if (p.look && p.look.userData.walls) n += p.look.id; if (n !== this.houses) { this.houses = n; this.walls(); } }         // (a house a mission builds: big_scenes.js)
    if (!this.list) this.list = [...g.locs.values()].filter((l) => l.set && SETS[l.set]);
    this.plans(); const km = g.hub.world.playerPosition(), hour = g.hub.clock.hour, A = g.world.animals; if (A && !A.keepOut) A.keepOut = (x, z) => this.grazing(x, z) || this.talk.has(x, z); if (A) this.talk.tick(A);
    const make = [];
    for (const l of this.list) {
      const S = SETS[l.set], at = g.rawLocation(l.id, 0) ?? g.sys.rawPlace(l.id); if (!at) continue;
      const d = Math.hypot(at.x - km.x, at.y - km.y) * 1000, L = this.live.get(l.id), state = S.state ? S.state(g) : 'on';
      if (L && ((d > S.keep && !(L.until > now)) || L.state !== state || L.tile !== g.world.tileAt(at.x, at.y) || (L.tile && L.near !== this.tilesRound(at).length) || (!L.fine && this.fine(at)))) { this.drop(l.id); continue; }
      if (!L && d < S.see && state) { make.push([d, l, S, at, state]); continue; }
      if (L && S.plan) { const o = L.group.position, h = g.heroF0(), F = L.floor, x = (h.x - o.x) * F.c - (h.z - o.z) * F.s, z = (h.z - o.z) * F.c + (h.x - o.x) * F.s, deep = Math.abs(x) < S.plan.w / 2 && Math.abs(z) < S.plan.d / 2 && z < S.plan.d / 2 - 3; if (deep !== !!L.deep) { L.deep = deep; this.walls(); } }          // (is he well inside: the camera stays in)
      if (L) { L.group.visible = !(RQ.phone && (L.tile || S.town)) || d < 60 + L.r || !!g.camOverride; this.life(L, S, d, hour); }          // (in a town nobody sees further than the next street)
    }
    // (the nearest first; on a phone one at a time and in pieces, `steps`: a market of stalls in one go held a small phone's picture for a quarter of a second and more)
    make.sort((a, b) => a[0] - b[0]);
    if (RQ.phone && far && make.some((m) => m[0] < 60)) { this.soon(km, 60, true); return; }          // (set down among them: behind the dark, in pieces too)
    if (RQ.phone && make.length > 1) { make.length = 1; this.t = 0; }
    for (const [, ...m] of make) if (RQ.phone) { this.job = this.steps(...m); this.job.as = { it: this.job, id: m[0].id, state: m[3] }; } else this.build(...m);
  }
  // what lacks within `m` of a point (km) and can be set up now: [metres, place, its set, where, state], the nearest first
  lacking(km, m) {
    const g = this.g, out = []; if (!this.list) this.list = [...g.locs.values()].filter((l) => l.set && SETS[l.set]);
    for (const l of this.list) {
      const S = SETS[l.set], at = g.rawLocation(l.id, 0) ?? g.sys.rawPlace(l.id), d = at ? Math.hypot(at.x - km.x, at.y - km.y) * 1000 : Infinity; if (d > m) continue;
      const L = this.live.get(l.id); if (L && L.tile === g.world.tileAt(at.x, at.y)) continue;
      const state = S.state ? S.state(g) : 'on'; if (state && !(g.sys.builtTile(at) && !g.world.tileAt(at.x, at.y))) out.push([d, l, S, at, state]);
    }
    return out.sort((a, b) => a[0] - b[0]);
  }
  // The places within `m` of a point are wanted in a moment (a stage stands a chariot between them, he was set down there, a road is cut to
  // them).  A phone sets them up in pieces, some RUSH_MS of work a picture: five halls stand round Vidura's house, and in one go they held the
  // picture of a small phone for a second.  Until those close by stand it is dark for who is set down among them (dark: hub.dark waits too, no goal and no word
  // before).  -> { done }; a computer does it at once
  soon(km, m, dark = false) {
    const h = { done: false, blocking: true }, need = this.lacking(km, m); if (!RQ.phone) { for (const [, ...q] of need) { if (this.live.has(q[0].id)) this.drop(q[0].id); this.build(...q); } h.done = true; return h; }
    for (const [d, l, S, at, state] of need) { let r = this.rush.find((r) => r.id === l.id && r.state === state); if (!r) { if (this.live.has(l.id)) this.drop(l.id); this.rush.push(r = { it: this.steps(l, S, at, state), id: l.id, state }); } if (dark && d < BLACK_M) r.dark = true; }
    if (!this.rush.length) { h.done = true; return h; }
    if (!this.dark && this.rush.some((r) => r.dark)) { this.dark = performance.now(); darken(this.g, 'place', true, true); } this.rush[this.rush.length - 1].ends = [...(this.rush[this.rush.length - 1].ends || []), h]; return h;
  }
  hurry() {
    const t0 = performance.now(); do { const r = this.rush[0]; let end = true; try { end = r.it.next().done; } catch (e) { console.error('place', r.id, e); } if (end) { this.rush.shift(); const L = r.id && this.live.get(r.id); if (L) L.until = t0 + HELD_MS; for (const h of r.ends || []) h.done = true; } } while (this.rush.length && performance.now() - t0 < RUSH_MS);
    if (!this.rush.length) this.carComes = false;
    if (this.dark && (!this.rush.some((r) => r.dark) || t0 - this.dark > DARK_MS)) { this.dark = null; darken(this.g, 'place', false); this.t = 0; }
  }
  // the places within `m` of a point are set up now, before a way there is made and he is put on it (a cut road: he
  // stood behind the wall of a yard that was not there yet)
  ensure(km, m = 60) {
    const g = this.g; if (!this.list) this.list = [...g.locs.values()].filter((l) => l.set && SETS[l.set]);
    for (const l of this.list) {
      const S = SETS[l.set], at = g.rawLocation(l.id, 0) ?? g.sys.rawPlace(l.id); if (!at || Math.hypot(at.x - km.x, at.y - km.y) * 1000 > m) continue;
      const L = this.live.get(l.id); if (L) { if (L.tile === g.world.tileAt(at.x, at.y)) continue; this.drop(l.id); }
      const state = S.state ? S.state(g) : 'on'; if (state && !(g.sys.builtTile(at) && !g.world.tileAt(at.x, at.y))) this.build(l, S, at, state);
    }
  }
  // is the land's square under a place drawn in its fine form (its heights differ from the coarse one by up to a metre: the place is built again)
  // the walls of the rooms, for the ways of the people and the gold line of the radar: always, also while a room is
  // not put together yet (a way is planned 2 km ahead); again when a room comes or goes with the story
  plans() {
    const g = this.g, w = g.world, on = this.list.filter((l) => { const S = SETS[l.set]; if (!S.plan) return false; const st = S.state ? S.state(g) : 'on'; return st && st !== 'raw'; }), stand = [...this.live].filter(([, L]) => !L.tile && L.wall), clay = this.list.filter((l) => { const S = SETS[l.set]; return S.bare && (S.bareIn ? S.bareIn(g) : !S.state || S.state(g)); }), key = on.concat(clay).map((l) => l.id).join() + '|' + stand.map(([id, L]) => id + L.group.id).join(); if (key === this.planned) return;
    const out = [], yards = []; let all = true; for (const l of on) {
      const at = g.rawLocation(l.id, 0) ?? g.sys.rawPlace(l.id); if (!at) { all = false; continue; }
      const S = SETS[l.set], P = wallsOfRoom(S.plan), a = l.set_turn ? l.set_turn * Math.PI / 180 : S.turn || 0, c = Math.cos(a), s = Math.sin(a); yards.push({ at, c, s, w: S.plan.w / 2 + 0.5, d: S.plan.d / 2 + 0.5, x: P.door[0], step: S.plan.porch ? 2.8 : 0, out: S.plan.d / 2 + (S.plan.porch ? 7.4 : 4.6) });
      const box = ([x, z, hw, hd], door) => ({ x: x * c + z * s, y: x * s - z * c, hw, hd, rot: a, ...(door ? { door } : {}) });
      out.push({ id: 'room_' + l.id, x: at.x, y: at.y, size: 0, walled: false, L: { solids: [...P.walls.map((b) => box(b)), box(P.door, true)], R: P.R }, tile: !!g.sys.builtTile(at), hw: S.plan.w / 2 + 0.36, hd: S.plan.d / 2 + 0.36, rot: a });
    }
    // (and what stands in the other places out on the open land, a market, a well, a camp: the ways led through it.  On a built tile the walk grid has it)
    for (const [, L] of stand) out.push(L.wall);
    this.yards = yards; const floors = [...yards]; for (const l of clay) {
      const at = g.rawLocation(l.id, 0) ?? g.sys.rawPlace(l.id); if (!at) { all = false; continue; } const S = SETS[l.set], [x, z, W, D] = S.bare, t = l.set_turn ? l.set_turn * Math.PI / 180 : S.turn || 0, c = Math.cos(t), n = Math.sin(t);
      floors.push({ at: { x: at.x + (x * c + z * n) / 1000, y: at.y + (x * n - z * c) / 1000 }, c, s: n, w: W / 2, d: D / 2 });
    }
    if (all) this.planned = key; setFloors(w, floors); w.rooms = out; w.roomsAt = (w.roomsAt || 0) + 1;
  }
  // a cart, a chariot, a horse that a mission puts at a place with a room of ours stands before its door, not between the beds
  yard(p, model) { const q = /cart|chariot|wagon|horse|bullock|elephant|_ox/.test(model || '') ? this.outside(p) : null; return q ? q.pos : p; }
  // a stage that begins in a room and goes on somewhere else, with nobody speaking first: he looks to the door, not into a corner
  toDoor(id) {
    const g = this.g, c = g.runner.ctx, st = c && c.def.stages.find((s) => s.id === id), o = st && c.goalsOf(st).find((x) => !x.optional); if (!o || !o.location || (st.on_enter || []).some((x) => /play_/.test(x.do))) return;
    const h = g.heroF0(), at = c.resolveLocation(o.location), to = at && g.kmToF0(at); if (!to || Math.hypot(to.x - h.x, to.z - h.z) < 8) return;
    for (const Y of this.yards || []) { const q = g.kmToF0(Y.at), a = h.x - q.x, b = h.z - q.z, x = a * Y.c - b * Y.s, z = b * Y.c + a * Y.s; if (Math.abs(x) > Y.w || Math.abs(z) > Y.d) continue; const X = Y.x - x, Z = Math.max(1, Y.d - z); g.state.yaw = g.state.camYaw = Math.atan2(X * Y.c + Z * Y.s, Z * Y.c - X * Y.s); return; }
  }
  // is this place (km) under the roof of a room of ours
  under(km) { if (!this.list) this.tick(1); return (this.yards || []).some((Y) => { const a = (km.x - Y.at.x) * 1000, b = (Y.at.y - km.y) * 1000; return Math.abs(a * Y.c - b * Y.s) < Y.w && Math.abs(b * Y.c + a * Y.s) < Y.d; }); }
  // p (frame 0) in a room of ours or on the steps and the porch before its door: no hoof, no wheel goes there (mount.js atDoor)
  indoors(p) { for (const Y of this.yards || []) { const o = this.g.kmToF0(Y.at), a = p.x - o.x, b = p.z - o.z, z = b * Y.c + a * Y.s; if (Math.abs(a * Y.c - b * Y.s) < Y.w && z > -Y.d && z < Y.d + Y.step) return true; } return false; }
  // How far a goal at this place (km) reaches at least for one who sits on a horse or drives, when the place is in a room: his
  // team stops before the steps (indoors), and he is there with DOOR_M to spare; on foot, or in the open: r as it is
  ring(at, r) {
    const m = this.g.c.heroControls && this.g.c.heroControls.mount, seat = m && (m.driving ? 4.2 : m.riding ? 1.7 : 0); if (!seat || !at) return r;
    for (const Y of this.yards || []) { const a = (at.x - Y.at.x) * 1000, b = (Y.at.y - at.y) * 1000, z = b * Y.c + a * Y.s; if (Math.abs(a * Y.c - b * Y.s) < Y.w && Math.abs(z) < Y.d) return Math.max(r, Y.d - z + Y.step + seat + DOOR_M); }
    return r;
  }
  // p (frame 0) is in a room of ours: the free ground before its door where a whole team stands, and the way it faces there
  // (off from the door, or along the front of the house where the lane is narrow); else null
  outside(p, where) {
    if (!this.list) this.tick(1); const g = this.g;
    for (const Y of this.yards || []) { const o = g.kmToF0(Y.at), a = p.x - o.x, b = p.z - o.z, x = a * Y.c - b * Y.s, z = b * Y.c + a * Y.s; if (Math.abs(x) > Y.w || Math.abs(z) > Y.d) continue; const X = Y.x + Math.max(-3, Math.min(3, x)) + 3.4, Z = Y.out; const pos = g.onGround(V(o.x + X * Y.c + Z * Y.s, 0, o.z + Z * Y.c - X * Y.s)), s = g.sceneOf(pos).add(V(0, 0.9, 0)), a0 = Math.atan2(Y.s, Y.c); if (where) return { pos, yaw: a0 };
      const free = (r) => { const d = V(Math.sin(r), 0, Math.cos(r)); let m = 0; while (m < 14 && !g.c.wallAhead(s, d, m + 1)) m++; return m; }, yaw = [a0, a0 + Math.PI / 2, a0 - Math.PI / 2].map((r, i) => [r, free(r) - i * 0.1]).sort((x, y) => (Math.min(12, y[1]) - Math.min(12, x[1])))[0][0]; return { pos, yaw }; }
    return null;
  }
  fine(at) { const T = this.g.world.land && this.g.world.land.terrain, c = T && !this.g.world.tileAt(at.x, at.y) && T.chunks.get(Math.floor(at.x) + ',' + Math.floor(at.y)); return !!(c && c.data && c.segs === 64); }
  build(l, S, at, state) { const s = this.steps(l, S, at, state); while (!s.next().done); }
  // a place in three pieces of work, one a step while he comes nearer (tick); at once when he is set down in it (ensure)
  * steps(l, S, at, state) {
    const g = this.g, o = g.kmToF0(at), gy = g.ground(o); if (gy === null) return; const e = g.world.tileAt(at.x, at.y); if (!e && g.sys.builtTile(at)) { this.t = 0.05; return; }       // (its ground is still coming)
    o.y = gy; const turn = l.set_turn ? l.set_turn * Math.PI / 180 : S.turn || 0, tc = Math.cos(turn), ts = Math.sin(turn), at2 = (x, z) => [x * tc + z * ts, z * tc - x * ts];
    const T = new Maker((x, z) => { const [a, b] = at2(x, z), y = g.world.heightAt(g.sceneOf(V(o.x + a, 0, o.z + b)), false); return y === null ? 0 : y - gy; }); T.sea = 0.65 - gy; T.town = !!e;          // (the river's level, land/height.js)
    if (S.level) { const F = S.floor; let hi = 0, lo = 0; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const h = T.y(F.x + (i / 12 - 0.5) * F.w, F.z + (j / 12 - 0.5) * F.d); hi = Math.max(hi, h); lo = Math.min(lo, h); } hi = Math.min(1.2, hi) + 0.08; o.y += hi; T.low = lo - hi; const land = T.y; T.land = (x, z) => land(x, z) - hi; T.y = () => 0; }          // (a room: its floor level, over the highest ground under it)
    if (S.pieces) yield* S.pieces(T, state, g); else S.make(T, state, g); yield; const group = new THREE.Group(); group.name = 'set:' + l.set; group.position.copy(o); group.rotation.y = turn;
    for (const [x, z, w, h, d, ry] of T.shades) part(T.caps || (T.caps = []), new THREE.BoxGeometry(w, h, d), C.linen, x, T.y(x, z) + h / 2, z, 0, ry, 0);         // (tents)
    group.add(...setMeshes(T, g, !!e || S.town, !!S.people)); for (const [P, name] of [[T.caps, 'set_cap'], [T.veils, 'set_veil'], [T.fronts, 'set_front']]) if (P) { for (const q of P) q.deleteAttribute('stuff'); const m = new THREE.Mesh(mergeGeometries(P, false), plainMat); m.name = name; m.visible = false; group.add(m); } g.root.add(group);
    yield; const twice = () => { if (!this.live.has(l.id)) return false; group.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); g.root.remove(group); return true; }; if (twice()) return;          // (set up at once meanwhile)
    // (where it has something, for the things that stand by it: things_apart.js; a piece of work of its own, or the first thing a stage lays down here does it all at once)
    let cells = null; if (RQ.phone) { cells = new Set(); yield* cellSteps(group, group.position, g.root.position, cells); yield; if (twice()) return; }
    const L = { group, state, tile: e, cells, fine: this.fine(at), solids: [], T, who: null, r: l.set === 'arena' ? 80 : l.clear_radius_m || 9, floor: S.floor ? { ...S.floor, level: S.level, c: tc, s: ts, skirt: T.skirt || 0, steps: T.steps || [] } : null }; this.live.set(l.id, L);
    if (T.beasts.length) beasts(g, group, T.beasts).catch(() => {});
    // what is in the way: on a built tile told to its list (main.js treeAt), on the open land asked by game.js bump
    // (a room on the line between two tiles is told to both: the king's house stands on x = 9 km)
    const near = e ? this.tilesRound(at) : [], km = g.f0ToKm(o); L.near = near.length;
    for (const [x, z, r] of T.solids) {
      const [a, b] = at2(x, z); if (!e) { L.solids.push({ x: o.x + a, z: o.z + b, r, room: !!S.plan }); continue; }          // (room: its walls are told by its plan, nav.js bars)
      for (const q of near) { const s = { x: (km.x - q.tile.x) * 1000 + a, y: (km.y - q.tile.y) * 1000 - b, r, room: !!S.plan }; if (s.x < -2 || s.y < -2 || s.x > 1002 || s.y > 1002) continue; (q.place.dressSolids || (q.place.dressSolids = [])).push(s); L.solids.push(s); }
    }
    if (!e && !S.plan && L.solids.length) L.wall = { id: 'set_' + l.id, x: km.x, y: km.y, size: 0, walled: false, tile: false, rot: 0, L: { solids: L.solids.map((q) => ({ x: q.x - o.x, y: o.z - q.z, hw: q.r * 0.9, hd: q.r * 0.9, rot: 0 })), R: Math.max(...L.solids.map((q) => Math.hypot(q.x - o.x, q.z - o.z) + q.r)) } };
    this.walls(); this.log.push(`${l.id}: ${l.set} ${state}`); if (g.props && g.props.size) thingsRound(g, o, 45); T.bins = null; T.P = null; T.flat = null; T.caps = T.veils = T.fronts = null;
  }
  tilesRound(at) { const out = []; for (const e of this.g.world.tiles.values()) if (e.place && at.x > e.tile.x - 0.06 && at.x < e.tile.x + 1.06 && at.y > e.tile.y - 0.06 && at.y < e.tile.y + 1.06) out.push(e); return out; }
  // those who watch: only while the place is open and he is near
  life(L, S, d, hour) {
    if (!S.people) return; const on = d < (S.seen || 90) && (!S.open || S.open(hour, L.state, this.g)) && !(S.town && this.g.sys && this.g.sys.kampilya && this.g.sys.kampilya.empty);          // (a battle in this town: they are in their houses)
    if (on === !!L.who) return;
    if (!on) { L.group.remove(L.who); L.who.userData.gone = true; L.who.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); L.who = null; return; }
    L.who = new THREE.Group(); L.group.add(L.who); L.T.seats = []; S.people(L.T, L.state, this.g); onlookers(this.g, L.who, L.T.seats, plainMat, { ...S.crowd, ...(S.crowdIn && S.crowdIn[L.state]) }).catch(() => {});
  }
  // for solid_bodies.js: those who watch, as people who stand or sit there (they were in no list: the hero and the mission's men went through them)
  bodies(range, hero, out) {
    const o = this.g.root.position; for (const [id, L] of this.live) {
      if (!L.who || !L.T.seats || !L.T.seats.length) continue; const G = L.group.position; if (Math.hypot(G.x + o.x - hero.x, G.z + o.z - hero.z) > range + 80) continue; const c = Math.cos(L.group.rotation.y), s = Math.sin(L.group.rotation.y);
      L.T.seats.forEach((q, i) => { const x = G.x + o.x + q.x * c + q.z * s, z = G.z + o.z + q.z * c - q.x * s; if (Math.abs(x - hero.x) > range || Math.abs(z - hero.z) > range) return; const b = q.body || (q.body = { id: `watch:${id}:${i}`, kind: 'still', name: 'one who watches', pos: V(), yaw: 0, h: 1.65 * (q.s || 1), r: 0.24, state: /sit|sleep|lie|pray|eat|kneel/.test(q.act) ? 'sit' : 'stand', obj: null, rig: null, ref: q, fixed: true, atStall: true }); b.pos.set(x, G.y + o.y + (q.y || 0), z); b.yaw = q.yaw + L.group.rotation.y; out.push(b); });
    }
  }
  // a carpet over a floor (S.floor: a rectangle of the place, and how far over the floor it lies): who stands at v (the
  // mission's frame) on the floor at y stands that much higher
  lift(v, y) {
    for (const L of this.live.values()) { const F = L.floor; if (!F) continue; const o = L.group.position; if (Math.abs(y - o.y) > (F.level ? 1.5 : 0.4)) continue; const a = v.x - o.x, b = v.z - o.z, x = a * F.c - b * F.s, z = b * F.c + a * F.s; const over = z - F.z - F.d / 2; if (F.ramp && over >= 0 && over < F.ramp && Math.abs(x - F.x) < F.w / 2) return Math.max(0, (o.y + 0.012 - y) * (1 - over / F.ramp));          // (the steps before a hall)
      if (Math.abs(x - F.x) < F.w / 2 && Math.abs(z - F.z) < F.d / 2) return F.level ? o.y + 0.012 - y : F.lift;
      // the step before a room's door ([x, +1 front or -1 back, how wide]) and the earth heaped round a floor without walls: up and down a slope, not a jump of half a man
      const side = Math.abs(x - F.x) - F.w / 2, far = Math.abs(z - F.z) - F.d / 2, up = (d, len) => Math.max(0, (o.y + 0.012 - y) * (1 - d / len));
      if (F.skirt && Math.max(side, far) < F.skirt) return up(Math.max(side, far, 0), F.skirt);
      if (F.steps) for (const [sx, k, w] of F.steps) if (far >= 0 && far < STEP_RUN && (z - F.z) * k > 0 && Math.abs(x - sx) < w / 2) return up(far, STEP_RUN); }
    return 0;
  }
  // off the built tiles: does a point of the mission's frame stand in something
  bump(v, pad = 0) { for (const L of this.live.values()) if (!L.tile) for (const s of L.solids) if ((s.x - v.x) ** 2 + (s.z - v.z) ** 2 < (s.r + pad) ** 2) return 'solid'; return null; }
  drop(id) {
    const L = this.live.get(id); if (!L) return; this.live.delete(id); this.walls(); this.g.root.remove(L.group); if (L.who) L.who.userData.gone = true;
    L.group.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); if (L.tile) { const mine = new Set(L.solids); for (const q of this.g.world.tiles.values()) if (q.place && q.place.dressSolids) q.place.dressSolids = q.place.dressSolids.filter((s) => !mine.has(s)); if (L.tile.place.dressSolids) L.tile.place.dressSolids = L.tile.place.dressSolids.filter((s) => !mine.has(s)); }
  }
  // the town's cattle and dogs stay out of a set (x, z in the scene)
  grazing(x, z) { for (const L of this.live.values()) if (L.state !== 'old') { const c = this.g.sceneOf(L.group.position); if ((c.x - x) ** 2 + (c.z - z) ** 2 < L.r * L.r) return true; } return false; }
  // walls and roofs the follow camera keeps on the hero's side of (main.js)
  walls() { this.blockers = []; for (const L of this.live.values()) for (const m of L.group.children) if (/^(dress_(mud|thatch)|set_cap|set_veil)$/.test(m.name) || (L.deep && m.name === 'set_front')) this.blockers.push(m); for (const p of this.g.props.values()) if (p.look && p.look.userData.walls) this.blockers.push(...p.look.userData.walls); }
  testApi() { return { live: () => [...this.live].map(([id, L]) => ({ id, state: L.state, meshes: L.group.children.length, solids: L.solids.length, people: L.who ? L.who.children.length : 0 })), list: () => (this.list || []).map((l) => [l.id, l.set]) }; }
}
let flameMat = null;
// the meshes of a set: one a material, one for the painted things, one for the flames
// On a phone a set may cost 5 draws in a town (7 in the open): the painted things, the flames, the people and each kind of animal are one draw each (a horse and his mane two);
// what is left goes to leaves, then to the textures with the largest faces.  The other kit pieces are painted in the mean colour of
// their texture and join the painted things; the dark heart of a crown takes one full leaf of the leaf picture.
const PAINT = { thatch: 0x614a25, straw: 0x7f632f, mud: 0xa27c55, plinth: 0x6e4c2c, timber: 0x694a2e, stone: 0x7a6249, clay: 0x7e3f1d, bark: 0x3d3221, palmbark: 0x31291b, dark: 0x2a1f16, rope: 0x9a8058, cloth: 0xb8a684, water: 0x1c2420, blob: 0x33492a };
export function fewDraws(T, town, crowd) {
  const L = T.bins.lists, blob = L.get('blob'), fig = L.get('fig');
  if (blob && fig) { for (const q of blob) { const c = q.attributes.color, uv = q.attributes.uv; for (let i = 0; i < c.count; i++) { c.setXYZ(i, c.getX(i) * 0.72, c.getY(i) * 0.555, c.getZ(i) * 2.6); uv.setXY(i, 0.5156, 0.5); } fig.push(q); } L.delete('blob'); }
  const area = (l) => l.reduce((a, q) => { const p = q.attributes.position.array; for (let i = 0; i < p.length; i += 9) { const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2]; a += Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2; } return a; }, 0);
  const room = Math.max(0, (town ? 5 : 7) - 1 - (T.P.some((q) => q.userData.open) ? 1 : 0) - (T.P.flames.length ? 1 : 0) - (crowd ? 1 : 0) - new Set(T.beasts.flatMap((b) => (b.kind === 'horse' ? ['horse', 'mane'] : [b.kind]))).size);
  const keep = [...L.keys()].map((k) => [k, PAINT[k] === undefined ? Infinity : area(L.get(k))]).sort((a, b) => b[1] - a[1]).slice(0, room).map((q) => q[0]);
  for (const [k, l] of [...L]) {
    if (keep.includes(k) || PAINT[k] === undefined) continue; L.delete(k); const c = new THREE.Color(PAINT[k]);
    for (const q of l) { const uv = q.attributes.uv, at = q.attributes.position; if (k === 'timber') stuff(q, IS.WOOD, (a, b, z, i) => [uv.getY(i) * 1.4, uv.getX(i) * 1.4, at.getY(i)]); else if (k === 'mud') stuff(q, IS.WALL, (a, b, z, i) => [a + z, b]); q.deleteAttribute('uv'); const a = q.attributes.color; for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * c.r, a.getY(i) * c.g, a.getZ(i) * c.b); T.P.push(q); if (k === 'mud' || k === 'thatch') (T.caps || (T.caps = [])).push(q.clone()); }          // (walls and roofs still stop the camera)
  }
}
let softMat = null, setMat = null, flatMat = null, openMat = null, timberCut = null;          // (openMat, timberCut: what stands free in a room, Maker.open)
export function setMeshes(T, g, town = false, crowd = false) {
  if (RQ.phone) fewDraws(T, town, crowd);
  const mats = T.bins.lists.size ? kitMaterials(g.c.base, g.manifest) : {}, through = (T.bins.lists.get('timber') || []).some((q) => q.userData.open);
  if (through && !timberCut) timberCut = sightCut(mats.timber.clone());
  const out = T.bins.meshes(through ? { ...mats, timber: timberCut } : mats, !RQ.phone);
  const open = T.P.filter((q) => q.userData.open); if (open.length && !openMat) openMat = sightCut(stuffMat(plainMat.clone())); if (!setMat) setMat = stuffMat(plainMat.clone());
  for (const [P, name, mat] of [[open.length ? T.P.filter((q) => !q.userData.open) : T.P, 'set_painted', setMat], [open, 'set_open', openMat]]) if (P.length) { const m = new THREE.Mesh(mergeGeometries(stuffAll(P), false), mat); m.name = name; m.castShadow = !RQ.phone; m.receiveShadow = true; out.push(m); for (const q of P) q.dispose(); }
  // cloths and mats on built ground: its layers (a yard's earth, a street) are drawn nearer than they lie (materials.js), so these too, a step more
  if (T.flat && T.flat.length) { flatMat = flatMat || Object.assign(stuffMat(plainMat.clone()), { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); const m = new THREE.Mesh(mergeGeometries(stuffAll(T.flat), false), flatMat); m.name = 'set_flat'; m.receiveShadow = true; out.push(m); for (const q of T.flat) q.dispose(); }
  // patches that go out into the ground: burnt earth (scene_places_last.js)
  if (T.P.soft && T.P.soft.length) { softMat = softMat || new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, name: 'set_soft' }); const m = new THREE.Mesh(mergeGeometries(T.P.soft, false), softMat); m.name = 'set_soft'; m.receiveShadow = true; m.renderOrder = 1; out.push(m); for (const q of T.P.soft) q.dispose(); T.P.soft = null; }
  if (T.P.flames.length) {
    // (the one picture of a flame, render/flame.js, on two crossed cards seen from both sides: all flames of a set are one draw)
    flameMat = flameMat || new THREE.MeshBasicMaterial({ map: flameTexture(), transparent: true, depthWrite: false, name: 'set_flame' });
    const m = new THREE.Mesh(mergeGeometries(T.P.flames.flatMap(([x, y, z, h], i) => [0, 1, 2, 3].map((k) => new THREE.PlaneGeometry(h * 0.78, h * 1.25).rotateY(i + k * Math.PI / 2).translate(x, y + h * 0.59, z)))), flameMat);
    m.name = 'set_flames'; m.onBeforeRender = () => { const t = performance.now() / 1000; flameMat.color.setScalar(0.9 + 0.07 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 17.7)); }; out.push(m);
    for (const [x, y, z, h, kind] of T.P.flames) { const o = new THREE.Object3D(); o.position.set(x, y + h / 2, z); out.push(burns(o, kind || (h > 0.45 ? 'fire' : h > 0.2 ? 'torch' : 'hand'), h > 0.3 ? 0.5 : 0)); }
  }
  return out;
}
