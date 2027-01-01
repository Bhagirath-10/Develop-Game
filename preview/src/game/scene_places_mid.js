// The places of chapters 4 to 6, in the same way as scene_places.js: a place of game/world/locations.json names its set, the
// set stands there for the whole game (or, with `state`, only in its own mission).  The land's towns keep a whole block free
// round every place a mission uses, so the market of Kampilya, the camp of the kings or the yard of the king's store were bare
// ground with a town on the horizon.  Middle of each: at least 6 m free, for those who speak, the goods and the carts.
// What is told by the critical edition: the town and its camp of kings before the svayamvara, the potter's house, Ekachakra
// and its brahmin's house, the festival of Pashupati at Varanavata, the boat Vidura sent, the city measured with cords at an
// auspicious hour.  How they look is ours.
import * as THREE from 'three';
import { well, peepal, datePalm } from '../render/kit.js';
import { part, SHAPES } from './prop_plain.js';
import { Maker, C } from './scene_places.js';
import { court, paint } from './scene_rooms.js';
import { IS, stuff } from '../render/room_look.js';

const PI = Math.PI, UP = new THREE.Vector3(0, 1, 0), V = (x, y, z) => new THREE.Vector3(x, y, z);
const K = { white: 0xeae2d0, red: 0x9c2f22, ochre: 0xb8862f, blue: 0x2f4a6e, green: 0x4f6b3a, plum: 0x6a3550, brick: 0xa0603e };

// a part of a set made round its own middle, turned and put at (x, z): its things, posts, people and animals go with it
function sub(T, x, z, ry, fn) {
  const c = Math.cos(ry), s = Math.sin(ry), m = new THREE.Matrix4().compose(V(x, 0, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), V(1, 1, 1)), at = (a, b) => [x + a * c + b * s, z + b * c - a * s];
  const Q = new Maker((a, b) => T.y(...at(a, b))); Q.sea = T.sea; const bins = T.bins;
  Q.bins = { add: (key, geo, mat, ...more) => bins && bins.add(key, geo, mat ? m.clone().multiply(mat) : m, ...more) };
  fn(Q);
  if (T.P) { for (const g of Q.P) T.P.push(g.applyMatrix4(m)); for (const f of Q.P.flames) { const v = V(f[0], f[1], f[2]).applyMatrix4(m); T.P.flames.push([v.x, v.y, v.z, f[3], f[4]]); } } else for (const g of Q.P) g.dispose();
  for (const q of Q.shades) { const [a, b] = at(q[0], q[1]); T.shades.push([a, b, q[2], q[3], q[4], q[5] + ry]); }
  for (const q of Q.solids) T.solids.push([...at(q[0], q[1]), q[2]]);
  for (const q of Q.seats) { const [a, b] = at(q.x, q.z); T.seats.push({ ...q, x: a, z: b, yaw: q.yaw + ry }); }
  for (const q of Q.beasts) { const [a, b] = at(q.x, q.z); T.beasts.push({ ...q, x: a, z: b, yaw: q.yaw + ry }); }
}

// a tree of the kit
const tree = (T, x, z, r = 4.6, h = 8.5, seed = 3) => { for (const s of peepal(T.bins, { x, y: T.y(x, z), z, r, h, seed })) T.solids.push([s.p.x, s.p.z, s.r]); };
const palm = (T, x, z, h = 7, seed = 5) => { for (const s of datePalm(T.bins, { x, y: T.y(x, z), z, h, seed })) T.solids.push([s.p.x, s.p.z, s.r]); };
const wellAt = (T, x, z, rot = 0.4) => { for (const s of well(T.bins, { x, y: T.y(x, z), z, rot })) T.solids.push([s.p.x, s.p.z, s.r]); };
// a mud house, its door to +z: a painted foot, a bench of earth before it, a jar
function house(T, x, z, w = 7, d = 5, ry = 0, foot = C.red, h = 2.7) {
  sub(T, x, z, ry, (Q) => {
    Q.shed(0, 0, w, d, PI, { walls: true, h }); const y = Math.min(Q.y(0, 0), Q.y(-w / 2, 0), Q.y(w / 2, 0));
    const side = (w - 1.5) / 2; for (const k of [-1, 1]) { Q.box(foot, side, 0.5, 0.05, k * (0.75 + side / 2), y + 0.2, d / 2 + 0.01); Q.box('mud', side - 0.4, 0.38, 0.55, k * (0.95 + side / 2), y + 0.05, d / 2 + 0.36); }
    Q.box(C.dark, 0.7, 0.55, 0.06, w * 0.32, y + 1.45, d / 2 + 0.01); Q.thing('jar', -w * 0.36, d / 2 + 0.95);
    for (let a = -w / 2; a <= w / 2; a += 0.9) for (const b of [-d / 2, d / 2]) Q.solids.push([a, b, 0.4]);
  });
}
// a stall under a cloth, its counter to +z; goods(Q, y): what lies on it
function stall(T, x, z, ry, cloth, goods, w = 3) {
  sub(T, x, z, ry, (Q) => {
    Q.awning(0, 0, w, 2.1, 2.35, cloth, C.linen); const y = Q.y(0, 0.4); Q.box('timber', w - 0.4, 0.08, 0.85, 0, y + 0.6, 0.55); for (const k of [-1, 1]) Q.box('timber', 0.09, 0.62, 0.75, k * (w / 2 - 0.35), y, 0.55);
    Q.box(cloth === C.linen ? C.red : C.linen, w - 0.3, 0.34, 0.03, 0, y + 0.32, 1.0); for (let a = -w / 2 + 0.3; a < w / 2; a += 0.6) Q.solids.push([a, 0.55, 0.45]); if (goods) goods(Q, y + 0.68);
  });
}
const GOODS = {
  grain: (Q, y) => { for (let i = 0; i < 4; i++) Q.thing('basket', -0.95 + i * 0.62, 0.55, i, y, [C.straw, 0xc9b27a, 0x7d5a30, 0x9aa04a][i]); Q.thing('sack', -1.1, -0.5); Q.thing('sack', -0.4, -0.6); Q.thing('sack', 1.9, 0.5); Q.thing('sack', 2.3, 0.1); },
  cloth: (Q, y) => { Q.thing('rolls', -0.75, 0.55, 0.2, y); Q.thing('rolls', 0.55, 0.55, 0.4, y); for (const [k, c] of [[-1, C.blue], [0, C.linen], [1, C.ochre]]) Q.hang(c, 0.85, 1.15, k * 0.95, Q.y(0, 0) + 2.25, -0.95, 0, 3); },
  pots: (Q, y) => { for (let i = 0; i < 5; i++) Q.thing('jar', -1.05 + i * 0.5, 0.55, i, y, i % 2 ? C.clay : C.dark); for (let i = 0; i < 6; i++) Q.thing('jar', 1.9 + (i % 3) * 0.48, 0.6 + Math.floor(i / 3) * 0.5, i); },
  flowers: (Q, y) => { for (let i = 0; i < 10; i++) part(Q.P, new THREE.TorusGeometry(0.13, 0.035, 5, 12), i % 3 ? C.ochre : C.linen, -1 + i * 0.22, y + 0.03, 0.55 + 0.1 * (i % 2), PI / 2 - 0.1); Q.thing('basket', -1.9, 0.6, 0, null, C.ochre); Q.thing('basket', -1.9, 1.2, 0, null, 0xb0392b); },
  fruit: (Q, y) => { for (let i = 0; i < 4; i++) Q.thing('basket', -0.95 + i * 0.62, 0.55, i, y, [0xc8792a, 0x7f9a3c, 0xa33a2c, 0xd2a63a][i]); Q.thing('basket', 1.9, 0.7, 0, null, 0x7f9a3c); Q.thing('basket', 2.4, 0.3, 0, null, 0xc8792a); },
  fodder: (Q, y) => { for (let i = 0; i < 3; i++) Q.thing('bundle', -0.8 + i * 0.7, 0.55, 1.4, y); for (let i = 0; i < 5; i++) Q.thing('bundle', 2 + (i % 2) * 0.6, 0.3 - i * 0.35, 0.3 * i); },
  copper: (Q, y) => { for (let i = 0; i < 6; i++) Q.thing('jar', -1.1 + i * 0.42, 0.45 + 0.2 * (i % 2), i, y, i % 3 ? 0xb06a3a : C.gold); Q.arms(0, -0.9, 0, 5); },
};
// a ridge tent, its open front to +z: cloth over a ridge pole, a coloured band, ropes to pegs, the dark inside, a pennon
export function ridge(T, x, z, ry, cloth = K.white, band = K.red, w = 3.6, l = 5, h = 2.7) {
  sub(T, x, z, ry, (Q) => {
    const y = Math.min(Q.y(0, 0), Q.y(-w / 2, l / 2), Q.y(w / 2, -l / 2)) - 0.03, p = [], quad = (a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c), H = y + h, e = w / 2, f = l / 2, lo = y + 0.12;
    for (const s of [-1, 1]) quad([0, H, f], [s * e, lo, f + 0.12], [s * e, lo, -f], [0, H, -f]);           // (both sides of every cloth)
    quad([-e, lo, -f], [e, lo, -f], [0, H, -f], [0, H, -f]);
    const cl = new THREE.BufferGeometry(); cl.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); cl.computeVertexNormals(); part(Q.P, cl, cloth);
    const q = []; for (const s of [-1, 1]) for (const [a, b] of [[0.0, 0.16], [0.86, 1]]) { const at = (t, zz, o) => [s * e * t + s * o, H + (lo - H) * t + o, zz]; const A = at(a, f + 0.02 + 0.12 * a, 0.02), B = at(b, f + 0.02 + 0.12 * b, 0.02), D = at(b, -f, 0.02), E = at(a, -f, 0.02); q.push(...A, ...B, ...D, ...A, ...D, ...E, ...A, ...D, ...B, ...A, ...E, ...D); }
    const b2 = new THREE.BufferGeometry(); b2.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); b2.computeVertexNormals(); part(Q.P, b2, band);
    for (const s of [-1, 1]) { const flap = new THREE.BufferGeometry(); flap.setAttribute('position', new THREE.Float32BufferAttribute([0, H, f, s * e, lo, f + 0.1, s * e * 0.45, lo, f + 0.45, 0, H, f, s * e * 0.45, lo, f + 0.45, s * e, lo, f + 0.1], 3)); flap.computeVertexNormals(); part(Q.P, flap, cloth);
      for (const k of [-0.8, 0.8]) Q.stick(C.straw, [s * e * 0.5, H - (H - lo) * 0.5, f * k], [s * (e + 1.1), Q.y(s * (e + 1.1), f * k), f * k], 0.014, 0.014, 3); }
    Q.box(0x3a2a1c, w * 0.8, 0.02, l * 0.92, 0, y + 0.04, 0); Q.stick(C.wood, [0, y - 0.1, f - 0.1], [0, H + 0.7, f - 0.1], 0.05, 0.04, 5); Q.stick(C.wood, [0, y - 0.1, -f + 0.1], [0, H + 0.1, -f + 0.1], 0.05, 0.04, 5);
    const fl = new THREE.BufferGeometry(); fl.setAttribute('position', new THREE.Float32BufferAttribute([0, H + 0.68, f - 0.1, 0, H + 0.34, f - 0.1, 0.75, H + 0.5, f - 0.05, 0, H + 0.68, f - 0.1, 0.75, H + 0.5, f - 0.05, 0, H + 0.34, f - 0.1], 3)); fl.computeVertexNormals(); part(Q.P, fl, band);
    Q.shades.push([0, 0, w * 0.55, h, l, 0]); for (let k = -f; k <= f; k += 1) Q.solids.push([-e * 0.6, k, 0.75], [e * 0.6, k, 0.75]); Q.solids.push([0, -f, 0.7]);
  });
}
// a king's round pavilion: a wall of cloth in two colours, a high roof with a hem, a gold ball, a long flag; the door to +z
function pavilion(T, x, z, ry, cloth = K.white, band = K.red, r = 3.4) {
  sub(T, x, z, ry, (Q) => {
    const y = Q.y(0, 0), n = 16, wh = 2.2; Q.shades.push([0, 0, r * 1.7, wh + 1, r * 1.7, 0]);
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI, mid = (a + b) / 2, door = Math.abs(Math.atan2(Math.sin(mid), Math.cos(mid))) < 0.25; if (door) continue; const L = 2 * r * Math.sin(PI / n); Q.box(i % 2 ? band : cloth, L + 0.02, wh + 0.4, 0.05, Math.sin(mid) * r * 0.985, y - 0.3, Math.cos(mid) * r * 0.985, mid); Q.solids.push([Math.sin(mid) * r, Math.cos(mid) * r, 0.75]); }
    part(Q.P, new THREE.ConeGeometry(r + 0.45, 2.1, n, 1, true), cloth, 0, y + wh + 1.05, 0); part(Q.P, new THREE.CylinderGeometry(r + 0.46, r + 0.5, 0.42, n, 1, true), band, 0, y + wh - 0.08, 0); part(Q.P, new THREE.ConeGeometry(r * 0.42, 0.95, n, 1, true), band, 0, y + wh + 1.66, 0);
    Q.box(0x33241a, 1.2, 2.0, 0.05, 0, y, r * 0.93); Q.lay(band, 1.4, 2.2, 0, r + 1.0, 0, 0.03); Q.stick(C.wood, [0, y + wh + 1.9, 0], [0, y + wh + 3.7, 0], 0.05, 0.04, 6); part(Q.P, new THREE.SphereGeometry(0.13, 8, 6), C.gold, 0, y + wh + 3.75, 0);
    for (const back of [0, 1]) { const g = new THREE.PlaneGeometry(1.9, 0.6, 5, 1).translate(0.95, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getX(i) / 1.9; p.setZ(i, Math.sin(t * 6) * 0.16 * t); p.setY(i, p.getY(i) * (1 - 0.75 * t)); } if (back) g.index.array.reverse(); g.computeVertexNormals(); part(Q.P, g, band, 0, y + wh + 3.3, 0, 0, 0.5, 0); }
  });
}
// a camp: king's tents on the north, rows of tents on both sides, the horse line, fires, arms, water, carts.  pal: its colours
// (what would stand in the river is left out, and who would sit there: at Kampilya a third of the camp stood in the water)
const dry = (T, x, z, r) => T.sea === undefined || [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]].every(([a, b]) => T.y(x + a, z + b) > T.sea + 0.05);
const FIRES = [[-10.5, 1.5], [10.5, -4], [-5.5, 13]];
function camp(T, pal, cars = 2) {
  const [a, b, c] = pal; for (const [x, z, ry, k, l, r] of [[0, -19, 0, K.white, a, 4], [-11.5, -16.5, 0.35, K.white, b, 3.1], [11.5, -16.5, -0.35, c, K.white, 3.1]]) if (dry(T, x, z, r)) pavilion(T, x, z, ry, k, l, r);
  for (const [x, z, ry, k] of [[-17, -6.5, 1.57, a], [-17.4, 1, 1.57, b], [-17, 8.5, 1.57, a], [17, -6.5, -1.57, b], [17.4, 1, -1.57, c], [-24.5, -11, 1.4, b], [-25, 4.5, 1.57, c], [24.6, -9.5, -1.4, a], [-9, 18, PI - 0.3, a], [-2.4, 20, PI, c], [-23, 15, 2.2, a]]) if (dry(T, x, z, 3)) ridge(T, x, z, ry, K.white, k);
  for (const [x, z, h, k, l] of [[-6.4, -13.4, 7.2, a, 2.4], [6.4, -13.4, 7.2, b, 2.4], [-13.4, 5, 5.2, b, 1.7], [13.4, 5, 5.2, c, 1.7]]) if (dry(T, x, z, 0.3)) T.flag(x, z, h, k, l);
  for (const [x, z] of FIRES) { if (!dry(T, x, z, 1.9)) continue; T.fire(x, z, 0.5); for (const k of [-0.35, 0.35]) T.stick(C.dark, [x + k * 1.6, T.y(x, z), z], [x, T.y(x, z) + 1.05, z], 0.025, 0.02, 5); T.thing('jar', x, z, 0, T.y(x, z) + 0.45, C.dark); T.thing('logs', x + 1.9, z + 0.6, 0.4); }
  for (const [x, ry] of [[-7.2, 0.2], [7.4, -0.2]]) if (dry(T, x, -11.2, 1.2)) T.arms(x, -11.2, ry, 9);
  // the horse line on the south-east
  if ([11.5, 16.5, 21.5].every((x) => dry(T, x, 14.4, 1.8))) {
    T.stick(C.wood, [11.5, T.y(11.5, 14) + 0.95, 14], [21.5, T.y(21.5, 14) + 0.95, 14], 0.04); for (const x of [11.5, 15, 18.4, 21.5]) T.stick(C.wood, [x, T.y(x, 14) - 0.1, 14], [x, T.y(x, 14) + 1.05, 14], 0.055);
    for (let i = 0; i < 4; i++) T.beast('horse', 12.7 + i * 2.5, 15.4, PI + 0.08 * (i % 3 - 1), i % 2);
    for (let i = 0; i < 5; i++) T.thing('bundle', 12.4 + i * 1.7, 12.9, 0.3 * i);
  }
  if (dry(T, 24, 8.5, 1.2)) T.beast('bullock', 24, 8.5, -1.2, 1); if (dry(T, 24, 13, 1.2)) { T.thing('hay', 23.6, 12.6); T.thing('hay', 24.3, 13.5, 1); }
  if (dry(T, -13, -2.1, 1)) for (let i = 0; i < 6; i++) T.thing('jar', -13.6 + (i % 3) * 0.55, -2.4 + Math.floor(i / 3) * 0.55, i, null, i % 2 ? C.clay : C.dark); if (dry(T, 13.5, 3.3, 0.8)) for (let i = 0; i < 4; i++) T.thing('sack', 13.2 + (i % 2) * 0.6, 3 + Math.floor(i / 2) * 0.6, i); if (dry(T, -4.4, -15.2, 0.5)) T.thing('chest', -4.4, -15.2, 0.3); if (dry(T, 4.2, -15.4, 0.5)) T.thing('rolls', 4.2, -15.4, 0.2);
  if (cars && dry(T, 21, 6.5, 1.8)) T.chariot(21, 6.5, -1.9); if (cars > 1 && dry(T, -20.5, 21, 1.8)) T.chariot(-20.5, 21, 0.7, true);
}
const campPeople = (T) => {
  for (const [x, z] of FIRES) if (dry(T, x, z, 1.9)) for (let i = 0; i < 4; i++) { const a = i * 1.35 + x; T.watch(x + Math.cos(a) * 1.8, z + Math.sin(a) * 1.8, x, z, ['sit', 'cook', 'sit', 'talk'][i]); }
  for (const [x, z, a, k] of [[-3.2, -13.2, 0, 'spear_guard'], [3.2, -13.2, 0, 'spear_guard'], [14.6, 12.2, 0.2, 'tend'], [19, 12.1, 0.1, 'carry'], [-12.6, 9.5, 1.2, 'talk'], [-11.4, 10, -1.9, 'listen'], [-13.4, -1, 0.9, 'carry_pot']]) if (dry(T, x, z, 0.5)) T.seat(x, z, a, k);
};
// a hay stack: a round body, a pointed cap, a pole
const stack = (T, x, z, k = 1) => {          // a rick of straw: a bulging round body, combed layers, a cap tied down with ropes, straw on the ground
  const y = T.y(x, z), P = [[0, -0.1], [1.2, -0.1], [1.42, 0.5], [1.5, 1.05], [1.36, 1.45], [1.0, 1.95], [0.55, 2.4], [0.14, 2.72], [0, 2.76]].map(([r, h]) => new THREE.Vector2(r * k, h * k));
  part(T.P, new THREE.LatheGeometry(P, 14), 0xa88a4a, x, y, z); for (const [h, r] of [[0.42, 1.42], [0.95, 1.52], [1.5, 1.35]]) part(T.P, new THREE.TorusGeometry(r * k, 0.05 * k, 4, 16), 0x86693a, x, y + h * k, z, PI / 2);
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + x, r = (1.35 + 0.3 * (i % 3)) * k; part(T.P, new THREE.ConeGeometry(0.16 * k, 0.75 * k, 4), i % 2 ? 0xbf9f5a : 0x94763e, x + Math.sin(a) * r, y + 0.12, z + Math.cos(a) * r, 1.3, a, 0); } T.stick(C.wood, [x, y + 2.5 * k, z], [x, y + 3.2 * k, z], 0.045, 0.035, 5); T.solids.push([x, z, 1.5 * k]);
};
// a sheaf of barley on end, tied in the middle, its ears on top
const sheaf = (T, x, z, k = 1) => { const y = T.y(x, z); part(T.P, new THREE.CylinderGeometry(0.12 * k, 0.34 * k, 0.6 * k, 8), 0xa88a4a, x, y + 0.3 * k, z); part(T.P, new THREE.CylinderGeometry(0.36 * k, 0.12 * k, 0.5 * k, 8), 0xc2a45c, x, y + 0.84 * k, z); part(T.P, new THREE.ConeGeometry(0.36 * k, 0.22 * k, 8), 0xd0b468, x, y + 1.2 * k, z); part(T.P, new THREE.CylinderGeometry(0.15 * k, 0.15 * k, 0.07 * k, 8), 0x6b4a2c, x, y + 0.6 * k, z); };
// Something to hide behind, 1.5 m high (a guard at 15 m does not see a man who stands within 5 m behind it): its broad side
// to the middle of the set, where the guard stands.  The shade stops his eye (scene_places.js set_cap) and the camera.
// rock: boulders leaning together; wall: a piece of an old river wall of brick; reeds: a clump, too thick to look through; boat: drawn
// up on the bank and tipped on its side; hay: a rick by the stable
// (a stone has edges: a round one looked like an egg)
const stone = (n) => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 0.94 + 0.13 * Math.sin(a * 5.1 + n * 1.7) * Math.cos(b * 4.3 - n) + 0.09 * Math.sin(c * 6.7 + n * 2.3); p.setXYZ(i, a * k, Math.max(-0.75, Math.min(0.82, b * k)), c * k); } g.computeVertexNormals(); return g; };
// A weathered block of the hills: rounded where the rain runs, split where the frost worked, earth-dark at its foot and pale on its back.  fine: 2 for the big ones
const crag = (T, x, z, r, h, n, fine = 1) => {
  const g = new THREE.IcosahedronGeometry(1, fine), p = g.attributes.position, low = Math.min(T.y(x, z), T.y(x - r, z), T.y(x + r, z), T.y(x, z - r), T.y(x, z + r)) - 0.15, top = T.y(x, z) + h - low, was = T.P.length, N = new Float32Array(p.count * 3), v = V(0, 0, 0), f = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 0.9 + 0.15 * Math.sin(a * 3.1 + n * 1.7) * Math.cos(c * 2.7 - n) + 0.07 * Math.sin(b * 9 + a * 5 + n) + 0.05 * Math.sin(c * 11 - n * 2 + b * 4), step = Math.round(b * 4 + Math.sin(a * 2 + c * 3 + n)) / 4; p.setXYZ(i, a * k, b * k * 0.6 + step * 0.36, c * k); }
  g.computeVertexNormals(); const q = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) * 0.8, p.getZ(i)).normalize(); f.fromBufferAttribute(q, i).multiplyScalar(0.8).add(v).normalize(); N.set([f.x, f.y, f.z], i * 3); } q.array.set(N);
  g.scale(r, top * 0.62, r * (0.72 + 0.2 * Math.sin(n * 2.3))); part(T.P, g, 0x857a68, x, low + top * 0.4, z, 0, n * 1.9, 0);
  const o = T.P[was], C1 = o.attributes.color, at = o.attributes.position, up = o.attributes.normal; for (let i = 0; i < C1.count; i++) { const t = Math.max(0, Math.min(1, (at.getY(i) - low) / top)), m = 0.62 + 0.4 * t + 0.16 * Math.max(0, up.getY(i)) + 0.08 * Math.sin(at.getX(i) * 2.1 + at.getY(i) * 5.3 + at.getZ(i) * 1.7), w = t < 0.35 && Math.sin(at.getX(i) * 1.3 + at.getZ(i)) > 0 ? 0.88 : 1; C1.setXYZ(i, C1.getX(i) * m * w, C1.getY(i) * m, C1.getZ(i) * m * w * 0.97); }
};
// a low thorn bush of the dry hills: a tangle of bent twigs from one root, small grey-green leaves along them, dead grass round it
const thornBush = (T, x, z, n, k = 1) => {
  const y = T.y(x, z); for (let i = 0; i < 13; i++) { const a = i * 2.4 + n, l = (0.55 + 0.12 * ((i * 5 + n) % 4)) * k, up = 0.35 + 0.17 * ((i * 3) % 5), e = [x + Math.cos(a) * l * 1.05, y + l * up * 1.35, z + Math.sin(a) * l * 1.05], m = [x + Math.cos(a + 0.3) * l * 0.5, y + l * up * 0.95, z + Math.sin(a + 0.3) * l * 0.5]; T.stick(0x5a4a34, [x, y - 0.05, z], m, 0.026 * k, 0.017, 3); T.stick(0x6b5a40, m, e, 0.017, 0.005, 3);
    for (const [q, t, r] of [[m, 0.3, 0.13], [e, 0, 0.12], [m, 0.75, 0.15]]) part(T.P, new THREE.OctahedronGeometry(r * k * (0.9 + 0.1 * (i % 3)), 0).scale(1.2, 0.6, 1), [0x5a6236, 0x666a3c, 0x77734a, 0x4e5630][(i + n + Math.round(t * 4)) % 4], q[0] + (e[0] - q[0]) * t, q[1] + (e[1] - q[1]) * t + 0.03, q[2] + (e[2] - q[2]) * t, i, a, i * 0.7); }
  for (let i = 0; i < 9; i++) part(T.P, new THREE.ConeGeometry(0.035, 0.42 + 0.05 * (i % 3), 3), i % 2 ? 0xa3935a : 0x8a7f4c, x + Math.cos(i * 0.9 + n) * (0.6 + 0.08 * (i % 4)) * k, T.y(x, z) + 0.17, z + Math.sin(i * 0.9 + n) * (0.6 + 0.08 * (i % 4)) * k, 0.16 * ((i % 4) - 1.5), i, 0.12 * ((i % 3) - 1));
};
// a foot path trodden through the grass along the points: bare earth, uneven at both sides, small stones pushed to its edge
const trodden = (T, pts, w, n = 0) => {
  const L = []; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i], m = Math.ceil(Math.hypot(c - a, d - b) / 1.3); for (let k = 0; k < m; k++) L.push([a + (c - a) * k / m, b + (d - b) * k / m]); } L.push(pts[pts.length - 1]);
  const P = L.map(([x, z], i) => { const [a, b] = L[Math.max(0, i - 1)], [c, d] = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(c - a, d - b) || 1, u = (d - b) / l, v = -(c - a) / l, bend = 0.5 * Math.sin(i * 0.23 + n) + 0.3 * Math.sin(i * 0.61), half = [-1, 1].map((s) => w * (0.5 + 0.13 * Math.sin(i * 1.7 + s * 2 + n) + 0.09 * Math.sin(i * 3.1 - s))); return { at: [-half[0], -half[0] * 0.5, half[1] * 0.5, half[1]].map((k) => [x + u * (k + bend), z + v * (k + bend)]), u, v, x, z }; });
  const p = [], c = [], put = ([x, z], e) => { p.push(x, T.y(x, z) + (e ? 0.012 : 0.035), z); c.push(e); }; for (let i = 1; i < P.length; i++) for (let k = 0; k < 3; k++) { const A = P[i - 1].at, B = P[i].at, e = (j) => (j === 0 || j === 3 ? 1 : 0); put(A[k], e(k)); put(B[k], e(k)); put(A[k + 1], e(k + 1)); put(A[k + 1], e(k + 1)); put(B[k], e(k)); put(B[k + 1], e(k + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < p.length; i += 9) for (let j = 0; j < 3; j++) { const t = p[i + 3 + j]; p[i + 3 + j] = p[i + 6 + j]; p[i + 6 + j] = t; } for (let i = 0; i < c.length; i += 3) { const t = c[i + 1]; c[i + 1] = c[i + 2]; c[i + 2] = t; } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); }
  const was = T.P.length, N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, N.getX(i) * 0.25, 1, N.getZ(i) * 0.25); part(T.P, g, 0x8f7a56, 0, 0, 0); const q = T.P[was].attributes.color; for (let i = 0; i < c.length; i++) { const m = 0.94 + 0.1 * Math.sin(p[i * 3] * 1.9 + p[i * 3 + 2] * 2.3); if (c[i]) q.setXYZ(i, 0.17 * m, 0.14 * m, 0.055 * m); else q.setXYZ(i, q.getX(i) * m, q.getY(i) * m, q.getZ(i) * m); }          // (its edges have the colour of the dry grass)
  for (let i = 2; i < P.length; i += 2) { const s = i % 4 ? 1 : -1, d = w * 0.62 + 0.3 * Math.abs(Math.sin(i * 2.3 + n)), r = 0.09 + 0.13 * Math.abs(Math.sin(i * 1.9)), x = P[i].at[s > 0 ? 3 : 0][0] + P[i].u * s * (d - w * 0.5), z = P[i].at[s > 0 ? 3 : 0][1] + P[i].v * s * (d - w * 0.5); part(T.P, new THREE.DodecahedronGeometry(r, 0).scale(1.2, 0.7, 1), [0x8d8373, 0x776d5e, 0x9b907b][i % 3], x, T.y(x, z) + r * 0.3, z, i, i * 2, 0); }
};
function cover(T, kind, x, z) {
  sub(T, x, z, Math.atan2(x, z), (Q) => {
    const y = Q.y(0, 0) - 0.12, w = { hedge: 6, cart: 3, reeds: 5, boat: 5.2, wall: 4.4, hay: 2.8 }[kind] || 3.4;
    if (kind === 'crag') for (const [a, b, r, h, f] of [[-0.95, 0.1, 1.15, 1.7, 2], [0.55, -0.1, 1.3, 2.0, 2], [1.7, 0.35, 0.8, 1.2, 1], [-1.9, 0.4, 0.65, 0.8, 1], [0.1, 0.9, 0.6, 0.7, 1]]) crag(Q, a, b, r, h, a * 3 + x, f);
    if (kind === 'rock') for (const [a, b, r, h] of [[-0.95, 0.1, 1.05, 1.7], [0.55, -0.1, 1.2, 2.0], [1.55, 0.35, 0.75, 1.2], [-1.7, 0.4, 0.6, 0.9], [0.1, 0.75, 0.6, 0.8]]) { const q = Math.min(Q.y(a, b), Q.y(a, b - r), Q.y(a, b + r)); part(Q.P, stone(a * 3).scale(r * 1.06, (h + Q.y(a, b) - q) * 0.74, r * 0.86), [0x7d7466, 0x6d6558, 0x877d6c][Math.round(r * 10) % 3], a, q + (h + Q.y(a, b) - q) * 0.4, b, 0.2 * a, a * 1.3, 0); }
    if (kind === 'wall') { for (let i = 0; i < 5; i++) { const h = [1.35, 1.7, 1.8, 1.65, 1.1][i]; Q.box(i % 2 ? 0xa35f3f : K.brick, 0.9, h + 0.3, 0.5, -1.76 + i * 0.88, y - 0.2, 0); } for (const [a, b] of [[-2.7, 0.3], [2.5, -0.3], [1.7, 0.6]]) Q.box(K.brick, 0.42, 0.2, 0.26, a, Q.y(a, b) - 0.02, b, a); }
    if (kind === 'reeds') { const R = []; for (let i = 0; i < 11; i++) for (const b of [-0.5, 0, 0.5]) R.push([-2.5 + i * 0.5 + b * 0.3, b]); reeds(Q, R); for (let i = 0; i < 26; i++) { const a = -2.5 + i * 0.2, b = ((i * 7) % 5 - 2) * 0.14; part(Q.P, new THREE.ConeGeometry(0.2, 1.9 + 0.1 * (i % 4), 4), i % 3 ? 0x6f7d3c : 0x8f8a4a, a, Q.y(a, b) + 0.85, b, 0.08 * ((i % 3) - 1), i, 0); } }
    if (kind === 'boat') { const g = new THREE.SphereGeometry(1, 16, 7, 0, PI * 2, PI / 2, PI / 2).scale(0.85, 0.7, 2.7); part(Q.P, g, C.wood, 0, y + 0.86, 0.12, 0, PI / 2, 0); part(Q.P, new THREE.TorusGeometry(1, 0.05, 4, 22).rotateX(PI / 2).scale(0.83, 1, 2.66), C.pale, 0, y + 0.88, 0.12, 0, PI / 2, 0); for (const k of [-1.5, 0, 1.5]) Q.stick(C.dark, [k, y - 0.1, 0.75], [k, y + 0.95, 0.2], 0.05, 0.04, 5); for (const k of [-1, 1]) Q.box(C.wood, 0.3, 1.5, 0.9, k * 1.2, y - 0.1, 0.1); Q.hang(C.straw, 4.6, 0.9, 0, y + 1.75, 0.1, 0, 4); }
    if (kind === 'hay') stack(Q, 0, 0, 0.85);
    if (kind === 'woodpile') { for (let r = 0; r < 5; r++) for (let i = 0; i < 4 - (r > 3 ? 1 : 0); i++) { const d = (i - 1.5 + (r % 2) * 0.24) * 0.36; Q.stick([C.wood, C.bark ?? C.dark, 0x7a5a38][(r + i) % 3], [-1.6 + 0.09 * ((r * 3 + i) % 3), y + 0.18 + r * 0.31, d], [1.55 + 0.08 * ((r + i * 2) % 3), y + 0.18 + r * 0.31, d], 0.18, 0.17, 7); } for (const k of [-1, 1]) for (const e of [-0.86, 0.86]) Q.stick(C.dark, [k * 1.15, y - 0.2, e], [k * 1.15, y + 1.75, e], 0.05, 0.045, 5); }
    if (kind === 'cart') { Q.chariot(0, 0, PI / 2, true); part(Q.P, new THREE.SphereGeometry(1, 12, 7).scale(1.35, 0.62, 0.8), 0xa88a4a, 0, y + 1.15, 0); part(Q.P, new THREE.SphereGeometry(1, 10, 6).scale(0.8, 0.45, 0.62), 0xbf9f5a, 0.25, y + 1.55, 0.05); for (let i = 0; i < 7; i++) part(Q.P, new THREE.ConeGeometry(0.13, 0.7, 4), i % 2 ? 0xbf9f5a : 0x94763e, -1.1 + i * 0.36, y + 0.8, 0.78 * (i % 2 ? 1 : -1), i % 2 ? 2.6 : -2.6, 0, 0.3); }
    if (kind === 'hedge') {          // a field's thorn fence: posts, withies woven between them, cut thorn branches laid over it
      for (let i = 0; i < 8; i++) { const a = -2.8 + i * 0.8; Q.stick(C.dark, [a, y - 0.2, 0], [a + 0.05 * (i % 3 - 1), y + 1.5 + 0.12 * (i % 2), 0], 0.05, 0.04, 5); }
      for (let r = 0; r < 9; r++) for (let i = 0; i < 7; i++) { const a = -2.8 + i * 0.8, k = (i + r) % 2 ? 0.07 : -0.07, h = y + 0.2 + r * 0.14; Q.stick([0x6b5232, 0x5a4428, 0x77603c][(r + i) % 3], [a, h, k], [a + 0.82, h + 0.03 * (i % 2), -k], 0.068, 0.06, 4); }
      for (let i = 0; i < 30; i++) { const a = -2.9 + i * 0.2, t = (i * 7) % 5 / 5 - 0.4, u = (i % 2 ? 1 : -1) * (0.1 + 0.08 * (i % 3)), h = y + 0.75 + 0.12 * (i % 4), e = [a + t, h + 0.75 + 0.1 * (i % 3), u * 1.7]; Q.stick(0x4d3d28, [a, h, u * 0.4], e, 0.022, 0.008, 3); for (const m of [0.55, 0.95]) part(Q.P, new THREE.TetrahedronGeometry(0.15 + 0.04 * (i % 3), 1).scale(1.3, 0.6, 1), [0x3f4a24, 0x4a5229, 0x565a31][(i + (m > 0.6 ? 1 : 0)) % 3], a + t * m, h + (0.75 + 0.1 * (i % 3)) * m, u * (0.4 + 1.3 * m), i, i * 1.7, 0); }
    }
    Q.shades.push([0, 0, w, kind === 'reeds' ? 2.1 : 1.6, 0.7, 0]); for (let a = -w / 2 + 0.4; a <= w / 2 - 0.3; a += 0.8) Q.solids.push([a, 0, 0.6]);
  });
}
// a big store jar, tied over with cloth
const bigJar = (T, x, z, seal = C.linen, k = 1, y = T.y(x, z)) => { part(T.P, new THREE.LatheGeometry([[0, 0], [0.22, 0.02], [0.42, 0.38], [0.4, 0.68], [0.2, 0.92], [0.24, 1]].map(([r, h]) => new THREE.Vector2(r * k, h * k)), 12), C.clay, x, y, z); part(T.P, new THREE.SphereGeometry(0.25 * k, 9, 4, 0, 2 * PI, 0, PI / 2).scale(1, 0.5, 1), seal, x, y + 0.98 * k, z); };
// a string of little flags between two poles
// (the feast: where the brahmins sit along their mats; the Nishada woman and her five sons: x, z, how tall)
const SEATED = [1.8, 3.1, 4.4, 5.7, 7.0, 8.3], FAMILY = [[-10.9, 6.5, 0.97], [-10.1, 5.4, 0.86], [-8.8, 5.2, 0.74], [-7.3, 6.4, 0.9], [-8.4, 8, 0.66], [-9.8, 8, 0.6]];
const pennants = (T, x0, z0, x1, z1, h = 3.6, cols = [C.red, C.ochre, C.linen, C.blue]) => {
  const y0 = T.y(x0, z0), y1 = T.y(x1, z1), L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.55), ry = -Math.atan2(z1 - z0, x1 - x0), at = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + h - 0.7 * Math.sin(t * PI), z0 + (z1 - z0) * t];
  for (const [x, z, y] of [[x0, z0, y0], [x1, z1, y1]]) { T.stick(C.wood, [x, y - 0.2, z], [x, y + h + 0.1, z], 0.06, 0.045, 6); T.solids.push([x, z, 0.14]); }
  for (let i = 0; i < 6; i++) T.stick(C.straw, at(i / 6), at((i + 1) / 6), 0.012, 0.012, 3);
  for (let i = 1; i < n; i++) { const [x, y, z] = at(i / n), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.17, 0, 0, 0.17, 0, 0, 0, -0.42, 0.04, -0.17, 0, 0, 0, -0.42, 0.04, 0.17, 0, 0], 3)); g.computeVertexNormals(); part(T.P, g, cols[i % cols.length], x, y, z, 0, ry, 0); }
};
// a shelter of dry palm leaves over a ridge pole: four rows of narrow leaves a side, laid over each other from below like tiles, no two edges alike
const LEAF = [0x6b5f36, 0x57532e, 0x7a6a3e, 0x6b5f36, 0x4c5a2c, 0x57532e, 0x7a6a3e];
function leafShelter(Q) {
  const y = Q.y(0, 0), rnd = (i) => { const v = Math.sin(i * 91.7 + 3.1) * 4375.85; return v - Math.floor(v); }, by = new Map(); let n = 0;
  for (const k of [-1, 1]) {
    // (s: metres down the slope from the ridge, lift: off the slope)
    const at = (x, s, lift) => [x, y + 1.84 - s * 0.783 + lift * 0.622, k * (s * 0.622 + lift * 0.783)];
    for (let r = 3; r >= 0; r--) for (let i = 0; i < 6; i++) {
      n++; const w = 0.3 + 0.06 * rnd(n), x = -1.15 + i * 0.46 + (r % 2) * 0.1 + 0.1 * (rnd(n + 7) - 0.5), top = r * 0.56 - (r ? 0.12 : 0), end = top + 0.76 + 0.2 * rnd(n + 31), lean = 0.14 * (rnd(n + 3) - 0.5), up = 0.03 + (3 - r) * 0.012, c = LEAF[Math.floor(rnd(n + 17) * LEAF.length)];
      const A = at(x - w, top, up), M = at(x, top, up + 0.05), B = at(x + w, top, up), a = at(x - w * 0.8 + lean, end - 0.07 * rnd(n + 5), up + 0.03), m = at(x + lean, end + 0.06, up + 0.08), b = at(x + w * 0.8 + lean, end - 0.09 * rnd(n + 9), up + 0.03);
      if (!by.has(c)) by.set(c, []); by.get(c).push(...(k > 0 ? [A, a, M, M, a, m, M, m, B, B, m, b] : [A, M, a, M, m, a, M, B, m, B, b, m]).flat());
    }
    { const c = 0x3a3220, A = at(-1.3, 0, 0), B = at(1.3, 0, 0), D = at(1.3, 2.3, 0), E = at(-1.3, 2.3, 0); if (!by.has(c)) by.set(c, []); by.get(c).push(...(k > 0 ? [A, B, D, A, D, E] : [A, D, B, A, E, D]).flat()); }          // (its underside, in the shade)
    Q.stick(C.wood, at(-1.35, 1.1, 0.16), at(1.4, 1.02, 0.16), 0.03, 0.022, 4); if (k > 0) Q.stick(C.wood, at(-1.3, 2, 0.14), at(1.35, 1.92, 0.14), 0.028, 0.02, 4);
  }
  for (const [c, P] of by) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); part(Q.P, g, c, 0, 0, 0); }
  Q.stick(C.wood, [-1.5, y + 1.86, 0], [1.5, y + 1.86, 0], 0.06, 0.05, 5); Q.solids.push([0, 0, 1.3]);
}
// reeds along the water: a line of tufts
const reeds = (T, pts) => { for (const [i, [x, z]] of pts.entries()) for (let k = 0; k < 9; k++) { const a = k * 2.4 + i, r = 0.12 + 0.09 * k, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, y = Math.max(T.y(px, pz), (T.sea ?? -9) - 0.5), h = 1.3 + 0.7 * Math.abs(Math.sin(k * 5 + i)); T.stick(k % 3 ? 0x7c8a45 : 0xa89a55, [px, y - 0.1, pz], [px + 0.16 * Math.cos(a), y + h, pz + 0.16 * Math.sin(a)], 0.025, 0.006, 3); } };
// a river boat on the water at (x, z), its length along ry
const boat = (T, x, z, ry, k = 1) => { sub(T, x, z, ry, (Q) => { const y = Math.max(Q.y(0, 0) + 0.05, (T.sea ?? -9) - 0.02) + 0.3; part(Q.P, new THREE.SphereGeometry(1, 14, 6, 0, PI * 2, PI / 2, PI / 2).scale(0.74 * k, 0.55, 3 * k), C.wood, 0, y + 0.1, 0); part(Q.P, new THREE.CircleGeometry(1, 16).rotateX(-PI / 2).scale(0.66 * k, 1, 2.85 * k), C.dark, 0, y - 0.05, 0); part(Q.P, new THREE.TorusGeometry(1, 0.05, 4, 20).rotateX(PI / 2).scale(0.72 * k, 1, 2.96 * k), C.pale, 0, y + 0.1, 0); for (const d of [-1.2, 0, 1.2]) Q.box(C.wood, 1.25 * k, 0.05, 0.26, 0, y + 0.06, d * k); }); };
// the tent the player raises for the king of Kosala (a thing of the mission): beside the place, not over those who stand there
SHAPES.kingsTent = (P, x, z) => { const Q = new Maker(() => 0); pavilion(Q, x - 8.8, z - 5.8, 0.9, K.white, K.green, 3.1); P.push(...Q.P); };
// where the water begins near the place: [how far, the unit vector to it]; null when no water is in reach
function shore(T, far = 60) {
  let best = null; if (T.sea === undefined) return null;
  for (let i = 0; i < 32; i++) { const a = (i / 32) * 2 * PI, dx = Math.sin(a), dz = Math.cos(a); for (let d = 2; d < (best ? best[0] : far); d += 1) if (T.y(dx * d, dz * d) < T.sea + 0.08) { best = [d, dx, dz]; break; } }
  return best;
}
// the bank before a place: Q's +z is the way to the water, Q's (0, 0) its edge; fn(Q) builds there
const bank = (T, fn, far) => { const e = shore(T, far); if (e) sub(T, e[1] * e[0], e[2] * e[0], Math.atan2(e[1], e[2]), fn); return e; };
// a short stage of planks on posts out over the water, reeds left and right of it
function jetty(Q, len = 6, w = 1.8) {
  const y = Math.max((Q.sea ?? 0) + 0.45, Q.y(0, -1.4) + 0.06); for (let i = 0; i * 0.42 < len; i++) Q.box(i % 3 ? C.wood : C.dark, w, 0.07, 0.38, 0, y, -1.6 + i * 0.42, i % 2 ? 0.02 : -0.02);
  for (let z = -1.2; z < len - 1.4; z += 2.2) for (const k of [-1, 1]) Q.stick(C.dark, [k * w / 2, y - 1.8, z], [k * w / 2, y + (z > len - 4 ? 0.95 : 0.2), z], 0.1, 0.085, 7);
  Q.thing('rope', w / 2 - 0.4, len - 2.6, 0, y + 0.07);
}
const reedBelt = (Q, from, to, step = 1.8) => { const R = []; for (const k of [-1, 1]) for (let a = from; a < to; a += step) for (let z = -5; z < 9; z += 0.8) if (Q.y(k * a, z) < (Q.sea ?? -1) + 0.1) { R.push([k * a, z - 0.4], [k * (a + 0.8), z + 0.9], [k * (a + 0.3), z + 2]); break; } reeds(Q, R); };
// a rack of poles with a net hung to dry
const netRack = (T, x, z, ry = 0, w = 4) => sub(T, x, z, ry, (Q) => { const y = Q.y(0, 0); for (const k of [-w / 2, 0, w / 2]) { Q.stick(C.wood, [k, y - 0.2, 0], [k, y + 1.9, 0], 0.05, 0.04, 6); Q.solids.push([k, 0, 0.2]); } Q.stick(C.wood, [-w / 2 - 0.2, y + 1.85, 0], [w / 2 + 0.2, y + 1.85, 0], 0.035, 0.035, 5);
  for (let i = 0; i <= w * 3; i++) { const a = -w / 2 + i / 3; Q.stick(C.straw, [a, y + 1.85, 0.03], [a + 0.12, y + 0.45 + 0.15 * Math.sin(i * 0.9), 0.1], 0.011, 0.011, 3); } for (let k = 0; k < 5; k++) Q.stick(C.straw, [-w / 2, y + 0.55 + k * 0.28, 0.07], [w / 2, y + 0.55 + k * 0.28, 0.07], 0.011, 0.011, 3); });

const only = (...ids) => (g) => (g.runner && g.runner.state !== 'idle' && g.def && ids.includes(g.def.id) ? 'on' : null);
const day = (h) => h >= 6 && h < 19;

// a post carved as a serpent with a hood, on a low round of earth, flowers before it (ch06; how the forest people lived is ours)
function nagaPost(T, x, z) {
  const y = T.y(x, z); part(T.P, new THREE.CylinderGeometry(1.3, 1.5, 0.35, 12), 0x8d7a5c, x, y + 0.12, z); T.stick(C.dark, [x, y, z], [x, y + 3.4, z], 0.24, 0.2, 8); for (let i = 0; i < 26; i++) { const a = i * 0.62; part(T.P, new THREE.SphereGeometry(0.12, 6, 5), i % 2 ? 0x4f6b3a : C.ochre, x + Math.cos(a) * 0.3, y + 0.4 + i * 0.105, z + Math.sin(a) * 0.3); } part(T.P, new THREE.SphereGeometry(0.62, 12, 8).scale(1, 1.05, 0.24), 0x4f6b3a, x, y + 3.75, z + 0.1); part(T.P, new THREE.SphereGeometry(0.2, 8, 6).scale(0.8, 0.7, 1.5), C.ochre, x, y + 3.75, z + 0.42); for (const k of [-1, 1]) part(T.P, new THREE.SphereGeometry(0.05, 5, 4), 0x1a1412, x + k * 0.1, y + 3.83, z + 0.62); T.solids.push([x, z, 1.4]); for (let i = 0; i < 6; i++) part(T.P, new THREE.TorusGeometry(0.1, 0.03, 4, 9), i % 2 ? C.ochre : C.linen, x + Math.cos(i) * 1.1, y + 0.33, z + Math.sin(i) * 1.1, PI / 2); }
export { cover };
export const SETS_MID = {
  // ------------------------------------------------------------------ chapter 4
  // The yard of the king's store north-east of the palace (ch04): a long walled store, the great jars under seal in rows, bales,
  // a clerk's mat with his seals, a mud wall round the yard; the south side is open to carts.
  royal_storehouse: {
    see: 110, keep: 150, crowd: { bodies: 4, tris: 420 },
    make(T) {
      house(T, -5.2, -11, 9, 5, 0, C.red, 3.2); house(T, 5.2, -11, 9, 5, 0, C.red, 3.2); T.wall(-13, -13, -13, 6, 2); T.wall(13, -13, 13, 6, 2);
      for (let i = 0; i < 9; i++) for (let k = 0; k < 2; k++) if (i !== 4) { bigJar(T, -8 + i * 1.02 - (i > 4 ? 0 : 0.3), -6.9 + k * 0.98, (i + k) % 3 ? C.linen : C.red); T.solids.push([-8 + i * 1.02, -6.9 + k * 0.98, 0.42]); }
      for (let i = 0; i < 8; i++) T.thing('sack', 9.4 + (i % 4) * 0.62, -7 + Math.floor(i / 4) * 0.66, i); for (let i = 0; i < 3; i++) T.thing('sack', 9.7 + i * 0.62, -6.7, i, T.y(9.7, -6.7) + 0.45); for (const [x, z, r] of [[9.8, -3.6, 0.2], [10.9, -3.4, 0.5], [10.2, -2.2, 0.1]]) T.thing('rolls', x, z, r);
      T.thing('chest', -10.8, -6.6, 1.5); T.thing('chest', -11, -5.4, 1.6); T.lay(C.red, 2.4, 1.8, -10.4, -2.6); T.box(C.dark, 0.9, 0.28, 0.45, -10.4, T.y(-10.4, -2.9) + 0.02, -2.9); T.thing('small', -10.2, -2.5);
      // the balance on its post
      T.stick('timber', [-7.4, T.y(-7.4, -3), -3], [-7.4, T.y(-7.4, -3) + 2.1, -3], 0.07, 0.06); T.stick(C.wood, [-8.4, T.y(-7.4, -3) + 1.95, -3], [-6.4, T.y(-7.4, -3) + 2.05, -3], 0.035); for (const x of [-8.35, -6.45]) { for (const a of [-0.22, 0.22]) T.stick(C.straw, [x, T.y(-7.4, -3) + 1.98, -3], [x + a, T.y(-7.4, -3) + 0.95, -3], 0.01, 0.01, 3); part(T.P, new THREE.CylinderGeometry(0.3, 0.2, 0.08, 10), 0xb06a3a, x, T.y(-7.4, -3) + 0.94, -3); }
      T.chariot(-9.8, 2.6, 2.2, true); T.thing('logs', 10.6, 1.6, 0.2); T.wheel(12.2, 0.2, 1.4, 0.24); T.flag(-12.6, 6.6, 5.6, C.red, 1.8); T.flag(12.6, 6.6, 5.6, C.red, 1.8); T.lamp(-3.2, -8.1, 1.5); T.lamp(7.3, -8.1, 1.5);
      T.beast('bullock', 8.2, 4.2, -0.6, 1); T.beast('bullock', 10.4, 5, -0.9, 0);
    },
    people(T) { for (const [x, z, a, k] of [[-10.4, -2.1, PI, 'read_scroll'], [-6.9, -4.2, 0.3, 'carry_pot'], [9.4, -5, 2.6, 'carry'], [11.3, 0.6, -1.6, 'hammer'], [-12, 7, 0, 'spear_guard'], [12, 7, 0, 'spear_guard'], [-11.4, -1.3, 1.9, 'listen']]) T.seat(x, z, a, k); }, open: day,
  },
  // The well-place of Ekachakra (ch04): the house of the brahmin who took the brothers in, his household fire, the pots of rice for
  // Baka on three hearths, a granary, a neighbour's hut, a shady tree; the people of the place stand and are afraid.
  ekachakra_yard: {
    see: 150, keep: 200, crowd: { bodies: 5, tris: 420 },
    make(T) {
      house(T, -2.2, -11.5, 8.4, 5, 0.05, C.red); T.hut(-11.8, -5.4, 1.9, 1.2); T.hut(8, -14, 1.7, -0.4); T.wall(-7.2, -8.4, -10.4, -8, 1.1, 0.28); T.wall(2.4, -8.6, 5.4, -8.8, 1.1, 0.28); tree(T, -8.8, 7.6, 4.2, 8, 9);
      { const y = T.y(-8.8, 7.6); part(T.P, new THREE.CylinderGeometry(1.9, 2.05, 0.5, 14), 0xa8825c, -8.8, y + 0.2, 7.6); T.solids.push([-8.8, 7.6, 2]); }      // the seat of earth round it
      for (const [i, [x, z]] of [[5.4, -5], [7.2, -5.6], [9, -5]].entries()) { T.fire(x, z, 0.42); for (let k = 0; k < 3; k++) part(T.P, new THREE.DodecahedronGeometry(0.2), C.stone, x + Math.cos(k * 2.1 + i) * 0.34, T.y(x, z) + 0.14, z + Math.sin(k * 2.1 + i) * 0.34); T.thing('jar', x, z, 0, T.y(x, z) + 0.42, C.dark); }
      for (let i = 0; i < 5; i++) T.thing(i % 2 ? 'sack' : 'basket', 10.6 + (i % 2) * 0.6, -3.6 + i * 0.5, i, null, ...(i % 2 ? [] : [0xe9e2cc])); T.thing('logs', 10.4, 1.4, 0.4); T.thing('altar', -7.6, -5.8); T.thing('bundle', -9, -3.4, 0.6); T.thing('jar', -4.8, -8.2); stack(T, 13.4, 5.4, 0.9); T.thing('logs', -12.6, 1.6, 1.2); T.chariot(-13, 5, 0.9, true);
      T.beast('cow', 14.4, -0.6, -2, 1); T.beast('calf', 13, 1, -1.4, 0); T.beast('goat', -4, 9.4, 0.6, 1);
    },
    people(T) { for (const [x, z, tx, tz, k] of [[-3.4, -7.6, 0, 0, 'weep'], [-2.2, -7.9, -3.4, -7.6, 'embrace'], [-6.2, -3.6, 0, 0, 'afraid'], [-7.2, -2.4, 0, 0, 'sad'], [6.2, -4.1, 5.4, -5, 'cook'], [8.2, -4.4, 9, -5, 'tend'], [9.2, 3.8, 0, 0, 'afraid'], [10.2, 4.8, 0, 0, 'talk'], [8.9, 5.6, 0, 0, 'sad'], [-7.2, 5.8, 0, 0, 'sit'], [-9.2, 5.5, 0, 0, 'sit'], [-5.6, 8.2, 0, 0, 'mourn']]) T.watch(x, z, tx, tz, k); },
    open: (h) => h >= 6 && h < 20,
  },
  // The open place in the middle of Varanavata (ch04): a tree with a seat round it, lamps for the festival, strings of little flags,
  // a seller of sweets, a cart; the wide free ground between the stalls was the first thing one saw of the town.
  varanavata_square: {
    town: true, see: 130, keep: 180, crowd: { bodies: 5, tris: 420 },
    make(T) {
      tree(T, -10.5, -6, 4.4, 8.4, 5); { const y = T.y(-10.5, -6); part(T.P, new THREE.CylinderGeometry(2, 2.15, 0.52, 14), 0xa8825c, -10.5, y + 0.2, -6); T.solids.push([-10.5, -6, 2.1]); }
      pennants(T, -13, -13, 8.5, -13); pennants(T, 8.5, -13, 14.5, -1); pennants(T, -14, 2.5, -13, -13);
      house(T, -8.6, -19, 7.6, 5, 0.08, K.blue); house(T, -17.6, -15.4, 7, 5, 0.5, C.red); house(T, 11.4, -18.6, 7.4, 5, -0.1, C.ochre);
      stall(T, 5.4, -10, 0, C.ochre, GOODS.fruit); stall(T, -2.4, -10.6, 0, C.red, GOODS.flowers); for (const [x, z] of [[-6.6, -9.6], [8.4, -9], [-7.6, 3.4], [7.4, 6.2]]) T.lamp(x, z, 1.7);
      T.chariot(12.6, 4.6, -2.4, true); T.beast('bullock', 13.4, 8.6, -2.2, 1); T.thing('jar', -8.1, -4); T.thing('jar', -7.7, -3.5); T.thing('bench', -7.6, -7.6, 1.3); T.thing('rolls', 11, -9.4, 0.4); T.thing('chest', 11.9, -9.1, 0.2);
    },
    people(T) { for (const [x, z, tx, tz, k] of [[5.4, -10.6, 5.4, 0, 'sell'], [-2.4, -11.2, -2.4, 0, 'sell'], [4.7, -8.1, 5.4, -11, 'listen'], [-1.6, -8.5, -2.4, -11, 'point'], [-3.3, -8.4, -2.4, -11, 'talk'], [-8.6, -4.7, -4, 0, 'sit'], [-8.4, -6.4, -3, -5, 'sit'], [-9.4, -3.9, -5, 0, 'sit'], [9.4, -6.4, 10.4, -5.4, 'talk'], [10.6, -5.3, 9.4, -6.4, 'laugh'], [12, -7.2, 6, -8, 'carry_pot']]) T.watch(x, z, tx, tz, k); },
    open: (h) => h >= 6 && h < 22,
  },
  // The feast in the house of lac's yard (ch04, the last night): two rows of brahmins on long mats before their leaf plates, a lane
  // between them up to the porch, those who serve, the great pots on the hearth, lamps and strings of cloth over them; and apart from
  // them all, at the far end, the Nishada woman and her five sons round one mat.  Only in that stage: the house burns after it.
  lac_feast: {
    bare: [0, -11.3, 21, 16], bareIn: (g) => !!(g.def && /^ch04_(deed|ashes|prep)/.test(g.def.id)),          // (the clay floor of the house beside it, also when it is ash: no grass grows through it)
    see: 150, keep: 210, crowd: { bodies: 6, tris: 900 }, state: (g) => { const id = g.def && g.def.id === 'ch04_deed_the_tunnel' && g.runner && g.runner.ctx && g.runner.ctx.stageId; return /^(feast|captain|lock_in)$/.test(id || '') ? 'on' : id === 'under_floor' ? 'night' : null; },
    make(T) {
      const plate = (x, z) => { const y = T.y(x, z) + 0.035; part(T.P, new THREE.CylinderGeometry(0.25, 0.22, 0.02, 9), C.leaf, x, y, z); part(T.P, new THREE.SphereGeometry(0.11, 7, 4, 0, PI * 2, 0, PI / 2), C.linen, x, y + 0.01, z); part(T.P, new THREE.CylinderGeometry(0.05, 0.035, 0.05, 7), C.ochre, x + 0.13, y + 0.03, z + 0.08); part(T.P, new THREE.CylinderGeometry(0.055, 0.035, 0.09, 7), C.clay, x - 0.2, y + 0.04, z + 0.2); };
      for (const s of [-1, 1]) {
        T.lay(C.mat, 0.8, 8, s * 2.0, 5); T.lay(C.red, 0.07, 8, s * 1.62, 5, 0, 0.026); T.lay(C.ochre, 1, 8, s * 2.95, 5); for (const z of SEATED) plate(s * 2.05, z);
        pennants(T, s * 4.3, 0.4, s * 4.3, 9.6, 3.3, [C.ochre, C.gold, C.red]); for (const z of [0.6, 5, 9.4]) T.lamp(s * 3.95, z, 1.5);
      }
      for (const z of [2.6, 5.4, 8.2]) T.thing('lamp', 0.95, z); for (const z of [3.9, 6.8]) T.thing('lamp', -0.95, z);
      for (const [i, [x, z]] of [[7.4, 2.6], [8.9, 3.4]].entries()) { T.fire(x, z, 0.45); for (let k = 0; k < 3; k++) part(T.P, new THREE.DodecahedronGeometry(0.2), C.stone, x + Math.cos(k * 2.1 + i) * 0.34, T.y(x, z) + 0.14, z + Math.sin(k * 2.1 + i) * 0.34); T.thing('jar', x, z, 0, T.y(x, z) + 0.42, C.dark); }
      for (let i = 0; i < 4; i++) T.thing(i % 2 ? 'jar' : 'basket', 10.2 + (i % 2) * 0.6, 2.6 + i * 0.55, i, null, ...(i % 2 ? [] : [C.linen])); T.thing('logs', 9.8, 5.6, 0.5);
      // the captain's store: a round hut, its door to the feast; one can go in
      T.hut(18, 7, 1.9, -PI / 2); T.solids.pop(); for (let i = 1; i < 12; i++) { const a = -PI / 2 + i * PI / 6; T.solids.push([18 + Math.sin(a) * 1.95, 7 + Math.cos(a) * 1.95, 0.55]); } T.thing('jar', 17.4, 9.6); T.thing('jar', 16.7, 9.3); T.lamp(15.6, 4.9, 1.5);
      T.lay(C.mat, 2.6, 1.5, -9, 6.6, 0.2); T.lamp(-7.1, 5.1, 1.2); for (const [x, z] of FAMILY) plate(-9 + (x + 9) * 0.5, 6.6 + (z - 6.6) * 0.45);
    },
    people(T, state) {
      if (state === 'night') { T.seat(-2.95, 4.2, 0.3, 'sleep'); T.seat(2.9, 7.4, -2.8, 'sleep'); return; }          // (the town has gone home)
      SEATED.forEach((z, i) => { for (const s of [-1, 1]) T.seat(s * 2.95, z, s > 0 ? -PI / 2 : PI / 2, 'eat', undefined, 1, /priest|brahmin|townsman_old/); });
      T.seat(1.25, 6.2, 0.9, 'give', undefined, 1, true); T.seat(-1.2, 2.9, -1.2, 'give', undefined, 1, true); T.seat(6.6, 3.6, 2.2, 'cook', undefined, 1, true); T.seat(5.4, 7.4, -1.8, 'carry_pot', undefined, 1, true);
      FAMILY.forEach(([x, z, s], i) => T.seat(x, z, Math.atan2(-9 - x, 6.6 - z), 'eat', undefined, s, i === 0 ? true : /smith|townsman|porter/));
    },
  },
  // The hut of the miner outside the wall (ch04): baskets of earth, a spade, his small forge, a rush mat where he pretends to sleep.
  miner_hut: {
    see: 120, keep: 170,
    make(T) {
      T.hut(2.4, -6.4, 2.2, -0.35); T.shed(-4.4, -7, 3.6, 2.8, 0.1, { h: 2.1 }); T.wall(5.4, -4.6, 7.6, -1.6, 1.0, 0.28);
      for (const [x, z] of [[-3.4, -4.2], [-2.7, -4.6], [-4.1, -4.7], [4.6, -3.2]]) T.thing('basket', x, z, x, null, 0x7d6242); T.thing('heap', -7.4, -4.4); T.thing('heap', -8.2, -5.2, 1); T.thing('logs', 6.6, -6.6, 1.1); T.thing('jar', 0.4, -4.3); T.thing('jar', 0.9, -4); T.thing('weapons', -5.2, -5.6, 0.7); T.thing('rope', -2, -5.6); T.wheel(-6.2, -5.6, 0.8, 0.3);
      T.fire(-0.6, -2.9, 0.34); T.lamp(1.1, -4.5, 1.2, 'hand'); palm(T, 8.6, -7.4, 6.4, 7); T.lay(C.mat, 1, 2, -4.4, -7);
      // on the side of the moat: his barrow of earth, straw, a fence with washing, a lamp in a tree's shade
      T.chariot(-6.4, 8.2, 0.7, true); stack(T, 7.4, 9.4, 0.85); tree(T, 12, 5.4, 4.2, 8.2, 65); T.lamp(4.4, 7.6, 1.4); T.thing('planks', 1.6, 9.6, 0.2); for (let i = 0; i < 4; i++) { const x = -3 + i * 1.7; T.stick(C.wood, [x, T.y(x, 11) - 0.2, 11], [x, T.y(x, 11) + 1.5, 11], 0.05, 0.04, 5); T.solids.push([x, 11, 0.4]); } T.stick(C.straw, [-3, T.y(-3, 11) + 1.4, 11], [2.1, T.y(2.1, 11) + 1.4, 11], 0.015, 0.015, 3); T.hang(C.linen, 1.3, 0.9, -1.9, T.y(-1.9, 11) + 1.4, 11, 0, 3); T.hang(K.red, 1.2, 0.8, 0.8, T.y(0.8, 11) + 1.4, 11, 0, 3);
    },
  },
  // The festival ground of Varanavata (ch04).  The critical edition: the festival of Pashupati draws the city out.  Lamps, drums, the
  // bull's banner, a fire altar, people who sit and dance: ours.  No temple stands here, the time of the story has none.
  pashupati_festival: {
    see: 170, keep: 240, crowd: { bodies: 6, tris: 420, hop: true },
    make(T) {
      { const y = T.y(0, -12); part(T.P, new THREE.CylinderGeometry(3.2, 3.5, 0.45, 20), K.brick, 0, y + 0.12, -12); part(T.P, new THREE.CylinderGeometry(2.2, 2.4, 0.35, 20), 0xb87850, 0, y + 0.5, -12); part(T.P, new THREE.BoxGeometry(1.5, 0.5, 1.5), C.clay, 0, y + 0.9, -12); T.flame(0, y + 1.12, -12, 1.5, 'fire'); T.solids.push([0, -12, 3.5]); }
      for (let i = 0; i < 14; i++) { const a = -2.75 + i * 0.423, x = Math.sin(a) * 15.5, z = -4 - Math.cos(a) * 14.5; if (z > 5) continue; T.lamp(x, z, i % 2 ? 1.5 : 2.1); }
      for (const [a, b, c, d] of [[-9, -19, 9, -19], [-15, -8, -9, -19], [9, -19, 15, -8]]) pennants(T, a, b, c, d, 4.4); for (const [x, z, c] of [[-5.2, -15, C.red], [5.2, -15, C.ochre], [-14, 2, K.white], [14, 2, K.white]]) T.flag(x, z, 7.4, c, 2.5);
      stall(T, -12.4, -3.5, 0.9, C.ochre, GOODS.fruit); stall(T, -9.6, -8.8, 0.6, C.red, GOODS.flowers); stall(T, 12.6, -3.5, -0.9, C.blue, GOODS.pots); stall(T, 9.8, -8.8, -0.6, C.linen, GOODS.cloth);
      for (const [x, z] of [[-3.7, -9.4], [-4.5, -8.6]]) { part(T.P, new THREE.CylinderGeometry(0.5, 0.28, 0.75, 12), C.wood, x, T.y(x, z) + 0.42, z); part(T.P, new THREE.CylinderGeometry(0.51, 0.51, 0.06, 12), C.linen, x, T.y(x, z) + 0.82, z); T.solids.push([x, z, 0.5]); }
      T.beast('bullock', 5.6, -11.6, -1.3, 0); tree(T, -19, -13, 5, 10, 21); tree(T, 19, -15, 4.6, 9, 22);
    },
    people(T) {
      for (let i = 0; i < 15; i++) { const a = -1.5 + i * 0.215, r = 7.6 + (i % 2) * 1.1; if (Math.abs(a) < 0.2) continue; T.watch(Math.sin(a) * r, -12 + Math.cos(a) * r, 0, -12, i % 3 ? 'sit' : 'pray_fire'); }
      for (const [x, z, k] of [[-4.6, -9.9, 'drum'], [-5.3, -9, 'drum'], [3.4, -8.6, 'dance'], [4.8, -8.1, 'dance'], [2.4, -7.6, 'dance'], [-12.9, -4, 'sell'], [12.9, -4, 'sell'], [-10.6, -1.8, 'talk'], [10.4, -2, 'laugh']]) T.watch(x, z, k === 'sell' ? 0 : k === 'drum' ? 3 : 0, k === 'sell' ? 2 : -9, k);
    },
  },
  // The stacks of the old pasture (ch04, fodder for the team): cut grass on poles, a herder's lean-to, cows.
  hay_field: {
    see: 150, keep: 210, crowd: { bodies: 3, tris: 420 },
    make(T) { for (const [x, z, k] of [[-8, -7, 1.1], [-4.2, -10, 1], [6.8, -8.4, 1.15], [11, -4.6, 0.9], [-12, -1.4, 0.95]]) stack(T, x, z, k); T.shed(1.2, -11.4, 4.4, 3, 0.05, { h: 2.1 }); T.chariot(8.6, 3.4, -2.2, true); for (let i = 0; i < 7; i++) T.thing('bundle', -6 + (i % 4) * 0.8, -4.8 + Math.floor(i / 4) * 0.7, i); T.thing('jar', -1.6, -9.6); tree(T, 15.5, -12, 4.6, 9, 31);
      for (const [x, z, a, t] of [[-14, 5, 1.1, 1], [-16, 8.4, 0.4, 1], [13.6, 8, -1.8, 1]]) T.beast('cow', x, z, a, t); T.beast('calf', -13, 7.6, 1.6, 0); T.stick(C.wood, [-9.4, T.y(-9.4, -5), -5], [-8.6, T.y(-9, -5.4) + 1.9, -5.8], 0.03, 0.025, 5); },
    people(T) { for (const [x, z, tx, tz, k] of [[-9.4, -4.8, -8, -7, 'sweep'], [2, -9.2, 0, 0, 'sit'], [-11.8, 6.4, -14, 5, 'herd']]) T.watch(x, z, tx, tz, k); }, open: day,
  },

  // ------------------------------------------------------------------ chapter 5
  // The market of Kampilya in the days before the svayamvara: two rows of stalls, houses behind them, flags across the lane, people from
  // everywhere.  The lane runs east and west; the west end opens on the square with the town's own stalls.
  kampilya_market: {
    town: true, see: 150, keep: 210, crowd: { bodies: 6, tris: 420 },
    make(T) {
      // (between the copper and the flowers a gap of 5 m, before the one between the houses: from the street behind it was 107 m round to the middle of the market)
      for (const [x, c, g] of [[-14.2, C.ochre, 'grain'], [-7.2, C.red, 'cloth'], [-1, C.linen, 'copper'], [7.8, C.blue, 'flowers'], [14.2, C.ochre, 'fruit']]) stall(T, x, -8.4, 0.02 * x, c, GOODS[g]);
      for (const [x, c, g] of [[-11, C.blue, 'pots'], [9, C.red, 'fodder'], [15.6, C.linen, 'grain']]) stall(T, x, 9.4, PI, c, GOODS[g]);
      for (const [x, w, c] of [[-14.5, 7.6, C.red], [-6, 8, K.blue], [13, 8, C.red]]) house(T, x, -15.6 - (w - 7) * 0.6, w, 5.4, 0, c, 2.9); for (const [x, w, c] of [[-14, 7.8, C.ochre], [-5.4, 7.4, C.red], [14, 8, C.red]]) house(T, x, 16.4, w, 5.2, PI, c, 2.8);
      pennants(T, -9.8, -6.6, -8.6, 7.4, 4.3); pennants(T, 6, -6.6, 5, 7.4, 4.3); T.flag(-17.6, -5.6, 6.2, C.red, 2); T.flag(18, 5.6, 6.2, C.ochre, 2);
      T.chariot(20.4, -2.6, -1.7, true); T.beast('bullock', 19, 1.6, -1.2, 1); T.beast('cow', -16.4, 5.2, 0.9, 0); for (let i = 0; i < 5; i++) T.thing('jar', -3.4 + (i % 3) * 0.5, 11 + Math.floor(i / 3) * 0.5, i); T.thing('bench', -1.2, 12.4, PI); T.wheel(16.8, -7.2, 1.1, 0.26); for (const [x, z] of [[-10, -5.6], [1, -5.9], [11, -5.7], [-7.6, 7.2], [5.6, 7.2]]) T.lamp(x, z, 1.7);
    },
    people(T) {
      for (const x of [-14.2, -7.2, -1, 7.8, 14.2]) T.watch(x, -9.1, x, 0, 'sell'); for (const x of [-11, 9, 15.6]) T.watch(x, 10.1, x, 0, 'sell');
      for (const [x, z, tx, tz, k] of [[-13.4, -6.3, -14.2, -9, 'listen'], [-7.9, -6.2, -7.2, -9, 'point'], [-6.4, -6.1, -7.2, -9, 'talk'], [-0.6, -6.2, -1, -9, 'think'], [7.2, -6.2, 7.8, -9, 'listen'], [13.4, -6.2, 14.2, -9, 'talk'], [15.1, -6.1, 14.2, -9, 'listen'], [-10.2, 7.2, -11, 10, 'point'], [9.8, 7.3, 9, 10, 'talk'], [-14.6, 1.6, -13.4, 2.4, 'talk'], [-13.4, 2.5, -14.6, 1.6, 'laugh'], [12, 2.2, 13, 3, 'carry_pot'], [16.6, -1, 10, 0, 'carry'], [-1.7, 11.6, -1, 5, 'sit'], [-0.7, 11.7, -1, 5, 'sit']]) T.watch(x, z, tx, tz, k);
    },
    open: (h) => h >= 6 && h < 20,
  },
  // The well in the lane (ch05): the kit's well with its fork and rope, a trough, five houses round it, women with jars.
  // The lane goes on to the north between two of the houses, wide enough for a team (ch03: out to the gate from here).
  street_well: {
    town: true, see: 120, keep: 170, crowd: { bodies: 4, tris: 420 },
    make(T) {
      wellAt(T, -2.6, -5); T.box('stone', 2.2, 0.55, 0.8, -6.8, T.y(-6.8, -5) - 0.1, -5, 0.2); T.box(0x35505c, 1.9, 0.02, 0.5, -6.8, T.y(-6.8, -5) + 0.4, -5, 0.2); T.solids.push([-7.4, -5, 0.6], [-6.2, -5, 0.6]);
      house(T, -12.2, -10.6, 7.6, 5, 0.12, C.red); house(T, -4.4, -12.4, 7.4, 5, 0, C.ochre); house(T, 10.6, -10.4, 7.6, 5, -0.14, K.blue); house(T, -13.6, 0.6, 7.2, 5, PI / 2, C.ochre); house(T, 13.8, 1.4, 7.2, 5, -PI / 2, C.red); tree(T, 8.6, -5.4, 3.8, 7.6, 12);
      for (const [x, z] of [[-4.6, -4.2], [-5.1, -4.7], [-4.8, -5.4], [-0.9, -3.6]]) T.thing('jar', x, z); T.thing('bench', -10, -6.6, 0.2); T.lamp(-4.8, -8.6, 1.6); T.lamp(6.4, -7.4, 1.6); T.beast('goat', 8.8, -2.6, -1.6, 0);
    },
    people(T) { for (const [x, z, tx, tz, k] of [[-2.3, -3.2, -2.6, -5, 'draw_water'], [-5.4, -3.6, -2.6, -5, 'carry_pot'], [-6.3, -2.6, -5.4, -3.6, 'talk'], [-9.8, -6.9, 0, 0, 'sit'], [6.4, -3.8, 5, 0, 'sit'], [10.6, 3.6, 9.8, 4.4, 'talk'], [9.7, 4.4, 10.6, 3.6, 'listen']]) T.watch(x, z, tx, tz, k); }, open: (h) => h >= 5.5 && h < 21,
  },
  // The yard of the potter (ch05): the house where the brothers sleep, his wheel, the kiln with its smoke hole, rows of pots that dry.
  potter_yard: {
    town: true, see: 120, keep: 170,
    make(T) {
      house(T, 0, -9.4, 9.6, 5.4, 0, C.ochre, 2.7); T.hut(-8.4, -6.6, 1.8, 0.8); T.shed(8.2, -7.2, 4, 3.4, -0.2, { h: 2.2 });
      { const x = 8, z = -0.4, y = T.y(x, z); part(T.P, new THREE.CylinderGeometry(1.1, 1.35, 1.1, 14), K.brick, x, y + 0.5, z); part(T.P, new THREE.SphereGeometry(1.1, 14, 6, 0, 2 * PI, 0, PI / 2).scale(1, 0.75, 1), 0x9a5a3a, x, y + 1.05, z); T.box(0x1c1410, 0.6, 0.5, 0.2, x - 1.2, y + 0.05, z, PI / 2); T.flame(x - 1.15, y + 0.1, z, 0.34, 'torch'); T.solids.push([x, z, 1.4]); }
      { const x = -5.6, z = -4.2, y = T.y(x, z); part(T.P, new THREE.CylinderGeometry(0.62, 0.62, 0.12, 18), C.dark, x, y + 0.36, z); part(T.P, new THREE.CylinderGeometry(0.1, 0.16, 0.34, 8), C.stone, x, y + 0.15, z); T.thing('jar', x, z, 0, y + 0.42, 0x8d6248); T.solids.push([x, z, 0.65]); }
      for (let i = 0; i < 15; i++) T.thing('jar', 5 + (i % 5) * 0.52, -4.4 + Math.floor(i / 5) * 0.56, i, null, i % 4 ? C.clay : 0x8d6248); for (let i = 0; i < 3; i++) { T.box('timber', 3, 0.06, 0.45, 8.2, T.y(8.2, -7.6) + 0.5 + i * 0.5, -8.1, -0.2); for (let k = 0; k < 5; k++) T.thing('jar', 7 + k * 0.58, -7.9 - k * -0.12, k, T.y(8.2, -7.6) + 0.55 + i * 0.5, k % 2 ? C.clay : C.dark); }
      T.thing('heap', -7.6, -2.6, 0, null, 0x7a5240); T.thing('heap', -8.4, -1.8, 1, null, 0x7a5240); T.thing('logs', 9.4, -3.6, 0.3); T.thing('jar', -3.6, -6); T.lamp(-2.2, -5.9, 1.3, 'hand'); T.wall(-10.6, -3.8, -10.6, 4, 1.2, 0.28); tree(T, -8.6, 6.4, 3.8, 7.4, 17);
    },
  },
  // The Ganga steps of Kampilya: broad steps of stone down the bank, lamp posts, the flower women's umbrellas, two boats below.
  river_steps: {
    see: 140, keep: 200, crowd: { bodies: 5, tris: 420 },
    make(T) {
      const e = shore(T, 90), best = e ? Math.atan2(e[1], e[2]) : 0; T.down = best;
      // the bathing place at the water's edge: a low platform of stone, two steps up from the land, five down into the river
      bank(T, (Q) => { const h = (Q.sea ?? 0) + 0.56, W = 15, st = (d, y, z, k) => { Q.box(k % 2 ? 0x9a8c74 : 0x8a7d67, W, 0.9, d, 0, y - 0.9, z); Q.box(0xb3a58c, W + 0.06, 0.05, 0.12, 0, y - 0.03, z + (k < 0 ? -d / 2 : d / 2)); };
        st(5, h, -3.4, 0); st(0.6, h - 0.2, -6.2, -1); st(0.6, h - 0.4, -6.8, -2); for (let i = 1; i <= 6; i++) st(0.62, h - i * 0.22, -0.9 + (i - 0.5) * 0.62, i);
        for (const k of [-1, 1]) { Q.box(0x8a7d67, 1, 1.5, 1, k * 7.9, h - 0.8, -5.4); Q.box(0x8a7d67, 1, 1.5, 1, k * 7.9, h - 0.8, -1.4); Q.lamp(k * 7.9, -1.4, 1, 'torch', h + 0.7); Q.flag(k * 9.4, -5.6, 6.8, k < 0 ? C.red : C.ochre, 2.2); }
        boat(Q, -11.4, 2.6, 0.3); boat(Q, 11.6, 3, -0.2, 0.9); reedBelt(Q, 15, 34, 2.4);
      }, 90);
      sub(T, 0, 0, best, (Q) => {
        for (const x of [-9.2, 9.2]) { Q.lamp(x, 3, 1.7); Q.flag(x * 1.12, 1.4, 6.4, x < 0 ? C.red : C.ochre, 2); }
        for (const [x, z, c] of [[-6.6, -3.4, C.ochre], [6.8, -3.2, C.linen], [-9.4, -7.4, C.red]]) { Q.stick(C.wood, [x, Q.y(x, z), z], [x, Q.y(x, z) + 2.3, z], 0.045, 0.04, 6); part(Q.P, new THREE.ConeGeometry(1.35, 0.55, 12, 1, true), c, x, Q.y(x, z) + 2.35, z); part(Q.P, new THREE.ConeGeometry(1.33, 0.54, 12, 1, true).scale(-1, 1, 1), C.straw, x, Q.y(x, z) + 2.33, z); Q.solids.push([x, z, 0.2]); for (const [a, b, col] of [[-0.5, 0.7, C.ochre], [0.1, 0.8, 0xb0392b], [0.7, 0.6, C.linen]]) Q.thing('basket', x + a, z + b, a, null, col); }
        Q.hut(9.6, -8.4, 1.9, 0.6); Q.thing('jar', 3.6, -4.4); Q.thing('jar', 4.1, -4.2); Q.thing('rolls', -3.2, -5.6, 0.5); Q.thing('bench', 0, -7.6, 0);
      });
      tree(T, ...(() => { const c = Math.cos(best), s = Math.sin(best); return [-7 * c - 11 * s, -11 * c + 7 * s]; })(), 4.6, 9, 41);
    },
    people(T) { sub(T, 0, 0, T.down, (Q) => { for (const [x, z, a, k] of [[-6.6, -4.2, 0, 'sell'], [6.8, -4, 0, 'sell'], [-9.4, -8.2, 0, 'sit'], [-5.9, -1.6, PI, 'talk'], [-0.5, -7.5, 0, 'sit'], [0.6, -7.5, 0, 'sit'], [7.6, -1.4, PI, 'carry_pot']]) Q.seat(x, z, a, k); }); bank(T, (Q) => { const h = (Q.sea ?? 0) + 0.75; for (const [x, z, a, k] of [[-3.6, -1.8, 0, 'pray'], [3.4, -2.2, 0.2, 'wash'], [5.2, -1.6, -0.3, 'draw_water'], [-6, -3, 0.3, 'pray']]) Q.seat(x, z, a, k, h); }, 90); },
    open: (h) => h >= 5.5 && h < 20,
  },
  // The camp of the kings who came for the svayamvara, and the camp of the Kurus beside it.  Rows of tents, fires, horses.
  kings_camp: { see: 190, keep: 260, crowd: { bodies: 5, tris: 380 }, make: (T) => camp(T, [C.red, C.ochre, K.green]), people: campPeople },
  kuru_camp: { see: 190, keep: 260, crowd: { bodies: 5, tris: 380 }, make: (T) => camp(T, [K.blue, C.gold, C.red], 1), people: campPeople },
  // The well of the camp: one well for a dozen kings, a trough, their grooms with their jars.
  camp_well: {
    see: 130, keep: 180, crowd: { bodies: 4, tris: 420 },
    make(T) { wellAt(T, 0, -5.2, 0.2); T.box('stone', 3, 0.6, 0.9, 4.4, T.y(4.4, -5.4) - 0.1, -5.4, 0.1); T.box(0x35505c, 2.7, 0.02, 0.6, 4.4, T.y(4.4, -5.4) + 0.45, -5.4, 0.1); T.solids.push([3.4, -5.4, 0.7], [5.2, -5.4, 0.7]); T.beast('horse', 5, -7.6, -0.1, 1); T.beast('horse', 7.8, -6.6, -1.2, 0);
      for (const [x, z, ry, k] of [[-11, -9, 0.7, C.red], [-4, -14, 0.1, C.ochre], [12.6, -11, -0.7, K.blue], [-14.6, 0, 1.5, K.green]]) ridge(T, x, z, ry, K.white, k); for (const [x, z] of [[-2, -4.4], [-2.6, -4.9], [-2.1, -5.6], [-2.8, -3.9], [1.9, -4]]) T.thing('jar', x, z); T.fire(-7.6, -3.4, 0.5); T.thing('bundle', 7.4, -4.4, 0.6); T.thing('bundle', 8, -4, 0.9); T.flag(9.6, -3, 5.4, C.ochre, 1.7); tree(T, 15, -4, 4.4, 8.6, 14); },
    people(T) { for (const [x, z, tx, tz, k] of [[-3.7, -4.6, 0, -5, 'carry_pot'], [-7.4, -5, -7.6, -3.4, 'sit'], [-8.9, -2.9, -7.6, -3.4, 'cook'], [6.4, -6, 5, -7.6, 'tend'], [9.4, -7, 7.8, -6.6, 'talk']]) T.watch(x, z, tx, tz, k); },
  },
  // The bank of the ferry village (ch05): the ferrymen's shed, those who wait with their bundles, mooring posts, reeds, boats on the water.
  ganga_landing: {
    see: 170, keep: 230, crowd: { bodies: 5, tris: 420 },
    make(T) {
      T.shed(9, -7.5, 5, 3.4, 0.3, { h: 2.4 }); T.hut(15.5, -1.5, 1.9, -1.1); T.thing('bench', 8.4, -6.8, 0.3); for (let i = 0; i < 6; i++) T.thing(i % 2 ? 'sack' : 'basket', 5.4 + (i % 3) * 0.7, -5.6 + Math.floor(i / 3) * 0.7, i); T.thing('chest', 4, -6.4, 0.4); T.thing('rolls', 3, -5.8, 0.2);
      T.chariot(12.6, 6, -2, true); T.beast('bullock', 15.6, 7.8, -1.8, 1); T.flag(5.6, -2.2, 6.4, C.ochre, 2.1); T.flag(-6.6, -9.4, 6.4, C.red, 2.1); tree(T, 3, -14, 4.8, 9.4, 51);
      // on the way down to the raft: two flags, nets that dry, what waits for the next crossing
      for (const k of [-5.5, 5.5]) T.flag(-0.86 * 17 + 0.5 * k, 0.5 * 17 + 0.86 * k, 5.6, k < 0 ? C.linen : C.blue, 1.9); netRack(T, -21.5, -0.5, 1.05); for (const [d, k, w] of [[13, 7.5, 'jar'], [13.6, 8.1, 'jar'], [14.4, 7.4, 'sack'], [15.4, 8.2, 'basket']]) T.thing(w, -0.86 * d + 0.5 * k, 0.5 * d + 0.86 * k, d);
      // the water lies south-west: posts at its edge, reeds left and right of the way down, two boats
      const R = []; let e = null; for (let d = 8; d < 80; d += 1) { const x = -0.86 * d, z = 0.5 * d; if (T.y(x, z) < T.sea + 0.1) { e = [x, z]; break; } } if (!e) return;
      for (let k = -34; k <= 34; k += 2.1) { if (Math.abs(k) < 11) continue; for (let d = -14; d < 16; d += 1) { const x = e[0] - 0.86 * d + 0.5 * k, z = e[1] + 0.5 * d + 0.86 * k; if (T.y(x, z) < T.sea + 0.12) { R.push([x, z], [x + 1.1, z - 0.9], [x + 0.2, z + 1]); break; } } } reeds(T, R);
      for (const k of [-6.5, 6.5]) { const x = e[0] + 0.5 * k + 1.5, z = e[1] + 0.86 * k - 1; T.stick(C.dark, [x, T.y(x, z) - 0.4, z], [x, T.y(x, z) + 1.3, z], 0.11, 0.09, 7); T.solids.push([x, z, 0.2]); }
      boat(T, e[0] - 3 + 5, e[1] + 2 + 9.5, 0.6); boat(T, e[0] - 3 - 5.4, e[1] + 2 - 10, 0.2, 0.9);
    },
    people(T) { for (const [x, z, tx, tz, k] of [[7.8, -6.3, 0, 0, 'sit'], [9.2, -6.6, 0, 0, 'sit'], [4.4, -4.2, -8, 6, 'talk'], [3.2, -3.9, 4.4, -4.2, 'listen'], [-3.6, -6.4, -10, 5, 'point'], [-4.8, -7, -10, 5, 'idle'], [-2.6, -7.6, -10, 5, 'sit'], [10.8, 3, 12, 6, 'tend'], [6.6, 3.8, -8, 6, 'carry'], [-19.6, 1.4, -21.5, -0.5, 'tend'], [-8.4, 14.6, -14, 10, 'sit']]) T.watch(x, z, tx, tz, k); }, open: (h) => h >= 5.5 && h < 20,
  },
  // The gate in the fence of the field on the east (ch05): tall posts with garlands, flags, the rope that holds the crowd.
  field_gate: {
    see: 130, keep: 180, crowd: { bodies: 5, tris: 400 },
    make(T) {
      sub(T, 0, 0, PI / 2, (Q) => { for (const k of [-1, 1]) { Q.pillar(k * 3.6, 0, Q.y(k * 3.6, 0) + 5, 0.2); Q.flag(k * 4.7, 0, 7.4, k < 0 ? C.red : C.ochre, 2.2); Q.rope([[k * 5.6, 0], [k * 9, 0.4], [k * 12.4, 0], [k * 15.8, 0.3]]); } Q.box('timber', 8.6, 0.28, 0.32, 0, Q.y(0, 0) + 4.95, 0); for (let i = 0; i < 17; i++) part(Q.P, new THREE.ConeGeometry(0.13, 0.42, 4).rotateX(PI), i % 2 ? C.leaf : C.ochre, -3.3 + i * 0.41, Q.y(0, 0) + 4.72 - 0.1 * Math.sin(i * 0.4), 0.1); });
      stall(T, 9.4, -11, 0.4, C.ochre, GOODS.fruit); stall(T, 10, 11.4, PI - 0.4, C.blue, GOODS.flowers); for (const z of [-6.4, 6.4]) T.lamp(3, z, 1.8);
    },
    people(T) { for (const [x, z, tx, tz, k] of [[3.4, -8.6, -6, 0, 'point'], [2.6, -10, -6, 0, 'cheer'], [3.6, -12.4, -6, 0, 'idle'], [2.4, 8.4, -6, 0, 'cheer'], [3.2, 10.2, -6, 0, 'talk'], [2.6, 12.6, -6, 0, 'idle'], [9.2, -11.7, 9, 0, 'sell'], [10.2, 12.1, 9, 0, 'sell']]) T.watch(x, z, tx, tz, k); }, open: day,
  },

  // ------------------------------------------------------------------ chapter 6
  // The ground of the new city on the day it is measured (ch06, only in that mission): cords on red pegs, the brick altar of the rite with
  // its fire, the master's umbrella, heaps of bricks, masons at work.  (The critical edition: measured at an auspicious hour with rites.)
  measured_ground: {
    see: 170, keep: 230, crowd: { bodies: 5, tris: 420 }, state: only('ch06_measuring_the_city'),
    make(T) {
      const cord = (x0, z0, x1, z1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 7)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, y = T.y(x, z); T.stick(C.red, [x, y - 0.2, z], [x, y + 0.85, z], 0.06, 0.045, 6); part(T.P, new THREE.SphereGeometry(0.075, 6, 5), C.linen, x, y + 0.88, z); if (i) { const a = x0 + (x1 - x0) * (i - 1) / n, b = z0 + (z1 - z0) * (i - 1) / n; T.stick(C.linen, [a, T.y(a, b) + 0.72, b], [x, y + 0.72, z], 0.017, 0.017, 4); } } };
      cord(-16, -9, 16, -9); cord(-16, 9, 16, 9); cord(-16, -9, -16, 9); cord(16, -9, 16, 9); cord(-16, -16, 16, -16);
      for (const [x, w] of [[-9, 1], [9, 1]]) T.lay(0xf2ead6, 0.22, 18, x, 0, 0, 0.03); T.lay(0xf2ead6, 32, 0.22, 0, -4.6, 0, 0.03);
      { const x = 0, z = -12.4, y = T.y(x, z); for (const [w, h] of [[3.6, 0], [2.8, 0.28], [2, 0.56]]) part(T.P, new THREE.BoxGeometry(w, 0.28, w), h ? 0xb87850 : K.brick, x, y + h + 0.1, z); T.flame(x, y + 0.82, z, 1.0, 'fire'); T.solids.push([x, z, 2.1]); T.thing('jar', 2.6, -11.4); T.thing('jar', 3.1, -11.8, 0, null, C.gold); T.thing('basket', -2.5, -11.3, 0, null, C.ochre); T.thing('bundle', -3.1, -12.4, 0.4); }
      T.thing('umbrella', 6.4, -11.6); T.lay(C.red, 2.6, 2, 6.4, -11.2); T.thing('board', 6.6, -11);
      for (const [x, z, n] of [[-12.4, -12.6, 3], [12.6, -12.2, 3], [12.8, 5, 2]]) for (let r = 0; r < n; r++) for (let i = 0; i < 4 - r; i++) for (const k of [0, 1]) T.box(r % 2 ? K.brick : 0xb06a46, 0.62, 0.26, 0.42, x + (i - (3 - r) / 2) * 0.68, T.y(x, z) + r * 0.27, z + k * 0.48);
      { const x = -12.4, z = 4.4, y = T.y(x, z); T.box(K.brick, 4.2, 0.9, 0.7, x, y - 0.1, z); T.box(0xb06a46, 2.6, 0.45, 0.7, x - 0.8, y + 0.8, z); T.box(0xb06a46, 1.3, 0.4, 0.7, x - 1.4, y + 1.25, z); T.solids.push([x - 1.4, z, 0.8], [x, z, 0.8], [x + 1.4, z, 0.8]); T.thing('heap', x + 3.2, z + 0.6); T.thing('jar', x + 2.5, z - 1.4); }
      T.shed(12.6, -18.6, 6, 3.4, 0, { h: 2.4 }); T.chariot(-13.8, -18, 0.8, true); T.thing('logs', 16.6, -5, 1.5); T.thing('rope', 10.4, -10.8); T.flag(-16.6, -9.4, 6.4, C.red, 2.1); T.flag(16.6, -9.4, 6.4, C.ochre, 2.1); T.flag(0, -16.6, 7.4, C.gold, 2.4);
    },
    people(T) { for (const [x, z, tx, tz, k] of [[-1.7, -10.2, 0, -12.4, 'pray_fire'], [1.6, -10.2, 0, -12.4, 'pray_fire'], [0, -9.9, 0, -12.4, 'bless'], [6.4, -11.4, 6, 0, 'teach'], [-12.8, 3.4, -12.4, 4.4, 'hammer'], [-10.6, 3.5, -12.4, 4.4, 'carry'], [12.4, 3.8, 12.8, 5, 'carry'], [-11.6, -11, -12.4, -12.6, 'hammer'], [10.8, -10.2, 12.6, -12.2, 'point'], [-8, -7.6, -9, 0, 'tend'], [9, -7.4, 9, 0, 'stop'], [14.4, 6.2, 12.8, 5, 'hammer']]) T.watch(x, z, tx, tz, k); }, open: (h) => h >= 5 && h < 20,
  },
  // The settlers' picket before the burning forest (ch06, only then): straw stacks and tents that could burn, sheaves of barley, carts packed
  // to flee, jars of water, wet hides on poles.
  fire_picket: {
    see: 170, keep: 230, crowd: { bodies: 5, tris: 420 }, state: only('ch06_picket_at_the_fire', 'ch06_measuring_the_city'),
    make(T) {
      for (const [x, z, k] of [[-10, 6.6, 1.1], [-13.6, 9, 0.95], [9.6, 7.6, 1.15], [13.4, 5.2, 0.9], [2.4, 14.6, 1.1]]) stack(T, x, z, k); ridge(T, -15.2, 15.4, PI - 0.3, 0xcbb894, C.ochre); ridge(T, 8.6, 15.8, PI + 0.2, 0xcbb894, C.red); T.hut(-16.4, 3.4, 1.8, 1.4); T.hut(17, 12, 1.8, -1.2);
      for (let i = 0; i < 12; i++) { const x = -12 + (i % 6) * 4.6, z = 10.8 + Math.floor(i / 6) * 1.7; if ((Math.abs(x) < 3 && z > 12) || Math.abs(x + z * 0.46) < 3.2) continue; sheaf(T, x, z, 1.1);      // (the brush he cuts leads off south-west: that way is open)
        sheaf(T, x + 0.7, z + 0.3); }
      T.chariot(15.6, 0.4, -2.2, true); T.beast('bullock', 18, 2, -2, 0); for (let i = 0; i < 6; i++) T.thing('jar', -11.4 + (i % 3) * 0.52, 2.4 + Math.floor(i / 3) * 0.52, i); for (const x of [-8.6, 8.2]) { const z = -5.4, y = T.y(x, z); T.stick(C.wood, [x - 1, y, z], [x - 1, y + 1.7, z], 0.05); T.stick(C.wood, [x + 1, y, z], [x + 1, y + 1.7, z], 0.05); T.stick(C.wood, [x - 1.2, y + 1.65, z], [x + 1.2, y + 1.65, z], 0.035); T.hang(0x5a4030, 1.7, 1.2, x, y + 1.62, z, 0, 4); }
      T.lay(0x6e5236, 44, 3.4, 0, -9, 0, 0.03); T.thing('weapons', 11.4, 2.2, 0.4); T.thing('bundle', -9.4, 4.2, 0.4);
    },
    people(T) { for (const [x, z, tx, tz, k] of [[-7, -3.4, 0, -40, 'afraid'], [-9.6, -3.2, -9, -40, 'point'], [7.4, -3.2, 5, -40, 'point'], [9, -2.6, 9, -40, 'sweep'], [-10.4, 1.2, 0, -10, 'carry_pot'], [12.6, 2.6, 15, 0, 'carry'], [-12.4, 13, 0, -40, 'embrace'], [7.4, 13.2, 0, -40, 'cower']]) T.watch(x, z, tx, tz, k); },
  },

  // ------------------------------------------------------------------ Hastinapura
  // The assembly hall of the Kurus (ch04, ch05, ch06 and later).  The town's own model (assets, tile of the palace) has the raised floor, the
  // walls and the ceiling, all bare; this puts in what makes it a court: rows of painted pillars, the blind king's seat on its steps under a
  // canopy, cloths on the wall, mats and cushions of the elders on both hands, lamps, attendants.  Told: the hall, the seat, the elders; the look is ours.
  court_hall: {
    see: 170, keep: 230, solids: true, crowd: { bodies: 5, tris: 420 }, floor: { x: 0, z: -1, w: 43, d: 21, lift: 0.045 },
    make(T) { const s = this.pieces(T); while (!s.next().done); },
    * pieces(T) {
      T.y = () => 0;                       // the floor of the hall is level (the ground under it is not)
      // (inside it is 43 m by 21 m: x -21.7 to 21.7, z -11.7 to 9.7; red lacquered pillars, painted cloths on all four walls
      // but before the two doorways, render/doorways.js: the south one at x 0, the east one at z -5.4)
      // (the carpets lie just over the trodden earth, which lies 3 cm over the stone; `floor` tells everybody to stand on them: stacked at 9 to
      // 12 cm over the stone, all feet were in the carpet)
      yield* court(T, { W: 21.7, N: -11.7, S: 9.7, H: 5.45, lime: 4.2, door: { w: 2.8 }, side: -5.4, X: [-17.4, -12, -6.6, 6.6, 12, 17.4], Z: [-8.6, -2.9, 2.8, 8.4], lamps: [[5.6, -5.6, 1.5, 'hand'], [5.6, 2.6, 1.5, 'hand'], [5.6, 7.6, 1.5, 'hand'], [4.4, -8.4, 1.8]] });
      yield;
      // the ceiling: boards, joists, and a painted beam over every row of pillars, 3 cm under the town's own bare one (4.2 m), whose wood with its knots looked like a cow's hide; part of the
      // painted mesh, no draw of its own.  A plane under the beams, never drawn, keeps the camera below them
      for (const [P, y] of [[T.P, 4.17], [T.caps || (T.caps = []), 3.88]]) part(P, stuff(new THREE.PlaneGeometry(43.6, 21.6, 14, 7), IS.WOOD, (a, b) => [a, b, 9]).rotateX(Math.PI / 2), 0x9c7450, 0, y, -1);
      for (let x = -20.7; x < 21; x += 0.9) T.box(0x74502f, 0.13, 0.11, 21.5, x, 4.06, -1);
      for (const z of [-8.6, -2.9, 2.8, 8.4]) { T.box(0x8a3a26, 43.4, 0.24, 0.3, 0, 3.93, z); T.box(C.gold, 43.4, 0.05, 0.31, 0, 3.98, z); }
      T.thing('chest', -9.6, 7.4, 1.4); T.thing('jar', 9.4, 7.2); T.thing('jar', 9.9, 7.6, 0, null, C.gold); yield; paint(T, { w: 43.8, d: 21.8, z0: -1, H: 5.45, dim: 0.64, top: 0.1, door: { x: 0, w: 2.8 } }, T.P.flames);
    },
    people(T) {
      T.y = () => 0.05; for (const k of [-1, 1]) for (let i = 0; i < 5; i++) if (!(k > 0 && i === 4)) T.watch((k > 0 && !i ? 13.6 : k * 10.8), -6.6 + i * 2.6, 0, -2 + i * 0.4, 'sit');
      for (const [x, z] of [[-3.4, -12.4], [3.4, -12.4], [-9.2, 9], [9.2, 9]]) T.watch(x, z, x < 0 ? x + 1 : x - 1, z + 6, 'attend');
      for (const [x, z, tx, tz, k] of [[-14.4, 1.6, -15.6, 0.4, 'talk'], [-15.8, 0.2, -14.6, 1.4, 'talk'], [14.8, -4.6, 15.8, -3.2, 'talk'], [16, -3, 15, -4.4, 'attend'], [-19.4, -3.4, 0, -4, 'attend'], [14.8, 7, 0, 0, 'attend']]) T.watch(x, z, tx, tz, k);
    }, open: (h, st, g) => (h >= 6.5 && h < 21) || !!(g && g.def && g.def.big && g.def.big.id === 'night_of_the_dice'),          // (the night of the dice: nobody goes home)
  },

  // ------------------------------------------------------------------ the banks, the yards and the posts of chapter 4
  // The great banyan of the Kurus (ch04, ch06): where the carts of a long road gather.  A wide crown on many legs, a bench of earth, cloth strips, carts.
  // The far end of the miner's tunnel (ch04): a hole in a bank of earth, its boards pushed aside, in a small wood;
  // the way to the Ganga goes out between the trees (east by north).
  tunnel_wood: {
    see: 170, keep: 230,
    make(T) {
      sub(T, -6.4, -5.4, 0.75, (Q) => { const y = Q.y(0, 0);
        part(Q.P, new THREE.SphereGeometry(1, 14, 7, 0, 2 * PI, 0, PI / 2).scale(4.2, 1.75, 3), 0x6a5138, 0, y - 0.1, -2.7); part(Q.P, new THREE.SphereGeometry(1, 10, 5, 0, 2 * PI, 0, PI / 2).scale(1.7, 0.8, 1.4), 0x775c40, 4.3, y - 0.05, 0.4);
        Q.box(0x0c0907, 1.7, 1.35, 0.1, 0, y - 0.05, 0.05); for (const k of [-1, 1]) Q.stick(C.wood, [k * 0.98, y - 0.3, 0.16], [k * 0.9, y + 1.45, 0.16], 0.12, 0.1, 6); Q.stick(C.wood, [-1.3, y + 1.42, 0.16], [1.3, y + 1.46, 0.16], 0.12, 0.11, 6);
        for (let i = 0; i < 4; i++) Q.box(C.pale, 0.34, 0.06, 1.7, 1.9 + i * 0.4, y + 0.06 + 0.05 * (i % 2), 0.9 + 0.15 * i, 0.3 + 0.2 * i); Q.lamp(-1.7, 0.7, 0.55, 'hand'); Q.thing('basket', -2.5, 0.5, 0, null, 0x775c40); Q.thing('rope', -2.2, 1.4);
        for (const x of [-3, -1.5, 0, 1.5, 3]) Q.solids.push([x, -2.4, 1.5]); });
      const at = (a, b) => [0.905 * a + 0.425 * b, -0.425 * a + 0.905 * b]; for (const [a, b, r, h, k] of [[9, -8, 4.2, 8.4, 201], [14, 7.6, 4.6, 9.4, 202], [25, -7.4, 4.4, 8.8, 203], [31, 8.4, 4.2, 9, 204], [-9, 6.5, 4.8, 9.8, 205], [-13, -10, 4.4, 9, 206]]) tree(T, ...at(a, b), r, h, k);
      for (const [a, b, k] of [[7, 5.4, 0.4], [19, -5.6, 2.1]]) T.thing('logs', ...at(a, b), k);
    }, open: () => true,
  },
  great_banyan: {
    see: 190, keep: 250, crowd: { bodies: 4, tris: 420 },
    make(T) {
      tree(T, -3, -13, 8.4, 11.5, 91); tree(T, 5.4, -16, 6.6, 10.4, 92); for (let i = 0; i < 9; i++) { const a = i * 0.7, x = -1.4 + Math.cos(a) * 5.4, z = -13.4 + Math.sin(a) * 4, y = T.y(x, z); T.stick(0x4a3c2c, [x, y - 0.2, z], [x + 0.3 * Math.sin(i), y + 5.6, z + 0.2 * Math.cos(i)], 0.13 + 0.03 * (i % 3), 0.07, 6); T.solids.push([x, z, 0.25]); }
      part(T.P, new THREE.CylinderGeometry(2.7, 2.95, 0.5, 16), 0xa8835e, -3, T.y(-3, -13) + 0.18, -13); for (let i = 0; i < 5; i++) T.hang([C.red, C.ochre, C.linen][i % 3], 0.24, 1.1, -5.4 + i * 1.7, T.y(-3, -10) + 3.1 + 0.2 * (i % 2), -10.6, 0.3 * i, 1);
      T.chariot(10.4, -5, 1.2, true); T.chariot(-11.6, -3.4, 2.2, true); T.beast('bullock', 13.4, -3, 1.9, 0); T.beast('bullock', 12.6, -7.8, 1.4, 1); T.fire(8.6, 3, 0.4); T.thing('jar', 7, -9.4); T.thing('jar', 7.5, -9); T.thing('sack', -9.4, -5.6); T.thing('sack', -9, -6.2); T.thing('chest', -10.4, -7, 0.6); T.shed(13.4, 8, 5.4, 3.4, -1.9, { h: 2.4 }); T.flag(-8, 7, 6.2, C.red, 2); T.thing('bundle', 9.8, 5, 0.6);
    },
    people(T) { for (const [x, z, tx, tz, k] of [[-4.6, -10.8, 0, 0, 'sit'], [-2.2, -10.4, 0, 0, 'sit'], [0.6, -11.2, 0, 0, 'sit'], [9.4, 3.8, 8.6, 3, 'sit'], [11.4, -4.2, 13.4, -3, 'tend'], [-10.6, -4.6, -11.6, -3.4, 'carry'], [7.6, 2.4, 8.6, 3, 'sit']]) T.watch(x, z, tx, tz, k); }, open: (h) => h >= 5 && h < 21,
  },
  // Before the west gate, where the roads leave: sellers under cloths, a shade tree with a bench round it, loaded carts, a gateway of garlands
  // over the road, flags.  The wall of the town stands behind it in the east.
  gate_ground: {
    see: 150, keep: 210, crowd: { bodies: 5, tris: 420 },
    crowdIn: { farewell: { bodies: 6, tris: 1400 } },
    // the sons of Pandu leave for good (ch18): no market, no bunting; the people of the city stand still on the side of the walls, the way to the road is free
    state: (g) => (g.def && g.def.id === 'ch18_the_caravan_from_dwaraka' && g.runner && g.runner.state !== 'idle' ? 'farewell' : 'on'),
    make(T, state) {
      const bye = state === 'farewell';
      if (!bye) { stall(T, -11.6, 4.6, 2.1, C.linen, GOODS.fruit); stall(T, -12.4, -1.6, 1.5, C.ochre, GOODS.grain); stall(T, -10.4, -7.6, 1.0, C.blue, GOODS.pots); stall(T, 9.4, -11.4, -0.5, C.red, GOODS.flowers); }
      tree(T, 3.4, -15, 5.2, 9.8, 81); part(T.P, new THREE.CylinderGeometry(2.1, 2.3, 0.45, 14), 0xb09070, 3.4, T.y(3.4, -15) + 0.18, -15); T.thing('bench', -1.8, -12.8, 0.1);
      if (!bye) { T.thing('jar', 6, -13); T.thing('jar', 6.5, -13.4, 0, null, C.dark);
      T.chariot(12.6, 3.4, 2.4, true); T.beast('bullock', 14.8, 6, 2.2, 0); for (const [x, z, n] of [[12.4, -2.6, 0], [13.1, -2.2, 1], [12.7, -3.3, 2]]) T.thing('sack', x, z, n); T.thing('chest', 11.4, -3.6, 0.5); T.thing('rolls', 12, -4.4, 0.2); T.box('timber', 2.2, 0.45, 0.7, 14.2, T.y(14.2, 9), 9, 0.4); }
      sub(T, -1, 14.6, 0.35, (Q) => { for (const k of [-1, 1]) { Q.pillar(k * 3.4, 0, Q.y(k * 3.4, 0) + 5, 0.2); if (!bye) Q.flag(k * 4.8, 0, 7.4, k < 0 ? C.red : C.ochre, 2.2); } Q.box('timber', 8.2, 0.28, 0.32, 0, Q.y(0, 0) + 4.95, 0); if (!bye) for (let i = 0; i < 17; i++) part(Q.P, new THREE.ConeGeometry(0.13, 0.42, 4).rotateX(PI), i % 2 ? C.leaf : C.ochre, -3.2 + i * 0.4, Q.y(0, 0) + 4.72 - 0.1 * Math.sin(i * 0.4), 0.1); });
      if (!bye) pennants(T, -14.6, 7.6, -7.6, -13.6, 4.4); T.lamp(-7.6, 7.8, 1.8); T.lamp(7.4, -9, 1.8);
    },
    people(T, state) {
      if (state === 'farewell') { for (let q = 0; q < 6; q++) for (let i = 0; i < 3; i++) { const a = -0.42 + q * 0.31 + i * 0.068 + (q % 2) * 0.03, R = 14.4 + (q * 5 % 3) * 0.7 + (i === 1 ? 0.9 : 0); T.watch(Math.cos(a) * R, Math.sin(a) * R, 0, 0, (i + q) % 4 === 2 ? 'attend' : 'idle'); } return; }
      for (const [x, z, tx, tz, k] of [[-12.3, 5, 0, 2, 'sell'], [-13.2, -1.6, 0, -1, 'sell'], [-11, -8, 0, -4, 'sell'], [9.8, -12.2, 4, 0, 'sell'], [-9.6, 3.4, -11.6, 4.6, 'talk'], [-9.8, -2.4, -12, -1.6, 'point'], [2, -12.6, 0, 0, 'sit'], [4.4, -12.5, 0, 0, 'sit'], [11.4, 1.8, 12.6, 3.4, 'carry'], [13.4, 7, 14.8, 6, 'tend']]) T.watch(x, z, tx, tz, k); }, open: (h, state) => state === 'farewell' || day(h),
  },
  // The resting place at the ford of the Hindon (ch04, ch06): a shed for travellers, a tree, a cart, stakes that show the way through the water.
  ford_rest: {
    see: 150, keep: 210, crowd: { bodies: 3, tris: 420 },
    make(T) {
      const e = bank(T, (Q) => { for (const k of [-3.4, 3.4]) for (const z of [-2.4, 1.4, 5.2, 9]) { const y = Math.max(Q.y(k, z), (Q.sea ?? -9) - 0.6); Q.stick(C.dark, [k, y - 0.4, z], [k, y + 1.9, z], 0.09, 0.07, 6); Q.box(C.linen, 0.3, 0.18, 0.04, k, y + 1.6, z + 0.08); } reedBelt(Q, 8, 26, 2.2); }, 90); const a = e ? Math.atan2(e[1], e[2]) : 0;
      sub(T, 0, 0, a, (Q) => { Q.shed(-11, -4, 6, 3.6, 1.1, { h: 2.5 }); Q.fire(-8, 0.6, 0.45); Q.thing('bench', -9.4, 1.8, 1.4); Q.thing('jar', -9.6, -1.6); Q.thing('jar', -9.2, -2.1); tree(Q, 16, -19, 4.8, 9.2, 82); Q.chariot(12.6, 2.6, 0.5, true); Q.beast('bullock', 9.8, 4.6, 0.8, 1); Q.thing('sack', 10.4, 1.4); Q.thing('sack', 10.9, 0.8); Q.flag(-6.2, 6.4, 6.2, C.ochre, 2); });
    },
    people(T) { const e = shore(T, 90); sub(T, 0, 0, e ? Math.atan2(e[1], e[2]) : 0, (Q) => { for (const [x, z, tx, tz, k] of [[-9.3, 1.7, -8, 0.6, 'sit'], [-7, 1.8, -8, 0.6, 'sit'], [11.4, 3.8, 12.6, 2.6, 'tend']]) Q.watch(x, z, tx, tz, k); }); }, open: (h) => h >= 5.5 && h < 21,
  },
  // Where Vidura's boatman waits (ch04): a hidden landing: a short stage, reeds, one boat, his hut and a covered lamp.
  boat_landing: {
    see: 130, keep: 190,
    make(T) {
      const e = bank(T, (Q) => { jetty(Q, 6.5); reedBelt(Q, 4, 26); boat(Q, 2.7, 3.2, 0.1, 0.9); Q.lamp(-1.6, -2.6, 1.3); Q.thing('rope', 1.8, -2.4); Q.thing('basket', -2.4, -3.6); }); const a = e ? Math.atan2(e[1], e[2]) : 0;
      sub(T, 0, 0, a, (Q) => { Q.hut(-8.4, -4.6, 1.9, 1.2); netRack(Q, 8.6, -3.4, 0.5); Q.thing('logs', 7.8, 1, 0.4); Q.thing('jar', -6, -3.4); Q.thing('jar', -6.5, -2.8); Q.thing('bench', -5.6, -5.4, 0.8); tree(Q, -11, 2.4, 4.4, 8.6, 61); tree(Q, 12.4, -8, 4.8, 9.2, 62); });
    },
  },
  // A town's ferry (Kampilya ch05, the new city ch06): a broad stage, two boats, the ferrymen's shed, goods that wait, a flag to be seen from the water.
  town_ferry: {
    see: 160, keep: 220, crowd: { bodies: 4, tris: 420 },
    make(T) {
      const e = bank(T, (Q) => { jetty(Q, 9, 3); reedBelt(Q, 9, 30, 2.2); boat(Q, 3.6, 3.4, 0.08); boat(Q, -4.2, 2.6, -0.2, 0.85); for (const k of [-1, 1]) { Q.stick(C.dark, [k * 2.6, Q.y(k * 2.6, -3) - 0.4, -3], [k * 2.6, Q.y(k * 2.6, -3) + 1.3, -3], 0.12, 0.1, 7); Q.solids.push([k * 2.6, -3, 0.25]); } Q.lamp(3.4, -3.6, 1.7); }); const a = e ? Math.atan2(e[1], e[2]) : 0;
      sub(T, 0, 0, a, (Q) => { Q.shed(-9.6, -5.6, 6, 3.6, 0.5, { h: 2.5 }); Q.thing('bench', -9.8, -4.8, 0.5); for (let i = 0; i < 7; i++) Q.thing(i % 3 ? 'sack' : 'basket', -6 + (i % 4) * 0.72, -7.6 + Math.floor(i / 4) * 0.8, i); Q.thing('chest', 7.2, -5.4, 0.4); Q.thing('rolls', 8.4, -5, 0.2); Q.thing('logs', 10.4, -2, 1.3); Q.chariot(11.8, -8.2, 2.4, true); Q.beast('bullock', 9.6, -10.6, 2.2, 1); Q.flag(-5.8, -2.4, 6.8, C.ochre, 2.2); Q.flag(6, -2.4, 6.8, C.red, 2.2); netRack(Q, -14.6, -1, 0.9); tree(Q, 3.6, -14, 4.8, 9.2, 64); });
    },
    people(T) { const e = shore(T), n = e ? e[0] : 8; sub(T, 0, 0, e ? Math.atan2(e[1], e[2]) : 0, (Q) => { for (const [x, z, tx, tz, k] of [[-9.6, -4.2, 0, n, 'sit'], [-11, -4.4, 0, n, 'sit'], [6.6, -4, 0, n, 'talk'], [7.8, -3.6, 6.6, -4, 'listen'], [-4.4, -6, 0, n, 'carry'], [10.2, -9.2, 11.8, -8.2, 'tend']]) Q.watch(x, z, tx, tz, k); }); }, open: (h) => h >= 5.5 && h < 20,
  },
  // The fishers' bank by the reed bed of the Hindon (ch04).
  fisher_bank: {
    see: 130, keep: 190, crowd: { bodies: 3, tris: 420 },
    make(T) {
      const e = bank(T, (Q) => { reedBelt(Q, 3, 30, 1.5); boat(Q, -2.2, 2.4, 0.5, 0.8); for (const k of [-3.6, 3.2]) Q.stick(C.dark, [k, Q.y(k, -0.6) - 0.4, -0.6], [k, Q.y(k, -0.6) + 1.1, -0.6], 0.09, 0.08, 7); }); const a = e ? Math.atan2(e[1], e[2]) : 0;
      sub(T, 0, 0, a, (Q) => { Q.hut(-9, -5, 1.9, 1.1); Q.hut(-12.6, -1.2, 1.6, 1.5); netRack(Q, 7.6, -4, 0.35, 5); netRack(Q, 11.6, 0.6, 1.2); Q.thing('basket', -6.4, -3.6, 0, null, 0x9aa8ae); Q.thing('basket', -5.8, -4.2); Q.thing('jar', -7, -2.6); Q.fire(-6.2, -0.6, 0.4); Q.thing('rope', 5.4, -2.6); tree(Q, -4, -12, 4.6, 9, 63); });
    },
    people(T) { const e = shore(T); sub(T, 0, 0, e ? Math.atan2(e[1], e[2]) : 0, (Q) => { for (const [x, z, tx, tz, k] of [[-7.4, -0.4, -6.2, -0.6, 'sit'], [7.4, -3.2, 7.6, -4, 'tend'], [10.8, 0.8, 11.6, 0.6, 'tend']]) Q.watch(x, z, tx, tz, k); }); }, open: day,
  },
  // The builders' yard behind the house of lac (ch04): bricks, beams, jars of lac, the masons' shed, tools.
  builders_yard: {
    see: 120, keep: 170,
    make(T) {
      T.shed(0, -9.6, 7, 3.6, 0, { h: 2.5 }); T.shed(-11.4, 1.6, 5, 3.2, PI / 2, { h: 2.4 }); for (const [x, z, n] of [[8.6, -6.6, 4], [10.8, 0.4, 3], [-8.6, -7.4, 3]]) { for (let r = 0; r < n; r++) for (let i = 0; i < 5 - r; i++) for (const k of [0, 1]) T.box(r % 2 ? K.brick : 0xb06a46, 0.62, 0.26, 0.42, x + (i - (4 - r) / 2) * 0.68, T.y(x, z) + r * 0.27, z + k * 0.48); T.solids.push([x - 1, z, 0.8], [x + 1, z, 0.8]); }
      T.thing('logs', 7.4, 5.6, 0.2); T.thing('logs', 8.6, 7.2, 0.35); T.thing('planks', -7.4, 6.2, 0.3); T.thing('planks', -2.6, -7.8, 0.05); for (let i = 0; i < 5; i++) bigJar(T, -10.6 + 0.3 * (i % 2), -0.4 + i * 1.0, C.red, 0.9); T.thing('heap', 4.6, -7.6); T.thing('basket', 3, -7.2); T.thing('basket', 2.2, -7.6); T.chariot(12.4, 5, 0.7, true); T.lamp(-3.4, -7.4, 1.5);
      for (const k of [-1, 1]) T.stick('timber', [k * 1.4 + 4, T.y(4, 9) - 0.2, 9], [4 + k * 0.1, T.y(4, 9) + 3.6, 9], 0.08, 0.07, 7); T.stick(C.straw, [4, T.y(4, 9) + 3.5, 9], [4, T.y(4, 9) + 1.1, 9], 0.02, 0.02, 4); T.box('timber', 0.9, 0.5, 0.4, 4, T.y(4, 9) + 0.6, 9); T.solids.push([4, 9, 1.2]);
    },
  },
  // The post of Purochana's guards (ch04): a hut, a rack of spears, benches at the fire, a heap of wood, a flag.
  // On the side from which the scout creeps up (west) a hedge, a cart of straw and a pile of wood, the way between them free.
  guard_post: {
    see: 120, keep: 170,
    make(T) {
      T.shed(0, -8.6, 5.6, 3.4, 0, { h: 2.4, walls: true }); T.thing('weapons', -4.8, -6.8, 0.3); T.arms(5.4, -7.6, 0, 5); T.thing('bench', -3.4, 2.6, 0.7); T.thing('bench', 3.6, 2.2, -0.8); T.thing('logs', 6.6, -4.6, 1.2); T.thing('jar', -3.6, -6.2); T.thing('jar', -4.2, -5.8); T.flag(7.4, -9.4, 6, C.red, 1.9); T.lamp(3.4, -6.4, 1.6); ridge(T, -9.4, -5.2, 0.7, 0xcbb894, C.red); T.beast('horse', 10.2, -5.4, -0.6, 1); T.box('timber', 1.6, 0.4, 0.6, 9.2, T.y(9.2, -3.4) + 0.02, -3.4, 0.5);
      cover(T, 'hedge', -20.5, 7); cover(T, 'woodpile', -14.5, -4.6); cover(T, 'cart', -11.6, 8.4);
    },
  },

  // The lookout on Vaihara's ridge (ch07): boulders and thorn on both sides of the watch, close enough to go from one to the next.
  hill_lookout: { see: 130, keep: 180, state: only('ch07_deed_captive_kings_scout'), make(T) { for (const [x, z] of [[5, -8.7], [-5, 8.7], [10.5, -16], [-10, 16.4], [16.4, -25], [-15.6, 25.6], [-12.4, -5.6], [11.4, 6.4]]) cover(T, 'rock', x, z); cover(T, 'hedge', -21, -9); cover(T, 'hedge', 20, 11); } },

  // Where Karna prays at the river, before dawn (ch13): an old wall of the ghat, broken; boats drawn up; reeds along the water.
  prayer_bank: { see: 130, keep: 180, state: only('ch13_kuntis_message'), make(T) { for (const [x, z] of [[-10.4, 3], [-19, -5.4], [-17, 13], [-30, 3.4]]) cover(T, 'wall', x, z); for (const [x, z] of [[9.5, -13], [11, 14.6]]) cover(T, 'boat', x, z); for (const [x, z] of [[-3, -18], [4, 23], [22, -21], [21, 27], [-12, 27], [-11, -28]]) cover(T, 'reeds', x, z); } },

  // The reed ford by night (ch13), the watchers' post in the middle: the stakes from bank to bank, clumps of reeds in the shallows
  // to stop behind while the men look, and their fire up the bank
  khandava_ford: { see: 200, keep: 250, state: only('ch13_deed_envoys_road'), make(T) {
    for (const [x, z] of [[-26, -9], [-18, -8], [-37, -10], [-49, -11], [-24, -25], [-41, -27], [-13, 8], [-20, 14]]) cover(T, 'reeds', x, z);
    for (let i = 0; i < 16; i++) { const x = -135 + i * 8, z = -35 + i * 1.12, y = T.y(x, z), top = Math.max(y, T.sea ?? y) + 1.35 + 0.15 * (i % 3); T.stick(C.wood, [x, y - 0.3, z], [x + 0.08 * (i % 3 - 1), top, z], 0.085, 0.07, 6); T.box(C.linen, 0.2, 0.34, 0.2, x + 0.07 * (i % 3 - 1), top - 0.3, z); }          // (pale rags on them: they are to be found at night)
    T.fire(5.5, 23, 0.7); for (const [x, z, a] of [[7.6, 23.6, 1.2], [4.6, 25, 0.2]]) T.thing('logs', x, z, a);          // (the watchers' fire, where they go back to: seen from the far bank)
  } },
  // The reeds before the Pramana banyan (ch11, the Kaurava's way): from where he leaves the road to where he hears the fire.
  // Kumbhaka's stacks of pyre wood by the ferry hamlet, on the side the player comes from (test_cover.mjs)
  kumbhaka_wood: { see: 130, keep: 180, state: only('side_w_snake_catcher'), make(T) { for (const [r, k] of [[8.2, 0], [13.5, 2.4], [14, -3], [19.5, 0.4], [25, 3.6], [25.5, -3]]) cover(T, 'woodpile', -0.78 * r + 0.63 * k, 0.63 * r + 0.78 * k); } },
  banyan_reeds: { see: 160, keep: 210, state: only('ch11_shadow_on_the_forest_road_k'), make(T) { for (const [r, k] of [[25, -3], [27, 5], [33, 0.5], [40, -5], [42, 4], [49, 0], [56, -5.5], [58, 4.5]]) cover(T, 'reeds', -0.8 * r + 0.6 * k, 0.6 * r + 0.8 * k); } },

  // The great drums on Chaityaka (ch07), before Bhima breaks them.  The critical edition: a holy place on the peak and three
  // drums with the hide of the bull-shaped man-eater.  Their frames and the awning are ours.
  great_drums: {
    see: 160, keep: 210, state: (g) => only('ch07_deed_captive_kings_scout', 'ch07_prep_hill_paths', 'ch07_prep_snataka_garb', 'ch07_prep_gate_servant', 'ch07_the_road_to_girivraja')(g) || (only('ch07_deed_captive_kings')(g) ? 'bare' : null),          // (bare: the night they fall, captive_kings.js puts them up and throws them down)
    make(T, state) {
      if (state === 'bare') { for (const [x, z] of [[-6.6, -1], [6.6, -1], [-4.6, 4.2], [0, 7]]) T.lamp(x, z, 1.7); } else for (const [x, z, a] of [[-4.4, -4, 0.35], [0, -5, 0], [4.4, -4, -0.35]]) {
        const y = T.y(x, z), c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
        part(T.P, new THREE.CylinderGeometry(1.25, 1.25, 1.7, 18, 1, true), C.red, x, y + 2, z, PI / 2, a, 0); for (const k of [-0.87, 0.87]) { const [p, q] = at(0, k); part(T.P, new THREE.CylinderGeometry(1.2, 1.2, 0.05, 18), C.linen, p, y + 2, q, PI / 2, a, 0); part(T.P, new THREE.TorusGeometry(1.24, 0.09, 6, 20), C.dark, p, y + 2, q, 0, a, 0); }
        for (const u of [-1.5, 1.5]) for (const v of [-0.7, 0.7]) { const [p, q] = at(u, v), [p2, q2] = at(u * 0.92, 0); T.stick('timber', [p, T.y(p, q) - 0.2, q], [p2, y + 3.7, q2], 0.1, 0.08, 6); } { const [p, q] = at(-1.7, 0), [p2, q2] = at(1.7, 0); T.stick('timber', [p, y + 3.55, q], [p2, y + 3.55, q2], 0.1, 0.1, 6); } T.solids.push([x, z, 1.5]);
      }
      T.flag(-7.6, -5, 7, C.red, 2.2); T.flag(7.6, -5, 7, C.ochre, 2.2); T.fire(3.4, 3.6, 0.7); if (state !== 'bare') { T.lamp(-3, -1.2, 1.6); T.lamp(3, -1.2, 1.6); } T.thing('jar', 6.4, 1.2); T.thing('basket', -6.2, 1.4); T.thing('bench', -5.2, 3.4, 0.6);
    },
  },

  // The foot of Chaityaka by night (ch07, over the hill): the cairns of Nila with a lamp in each, and rocks to stop behind while the
  // torches climb by.  The way comes from the north-west down to the middle.
  goat_path: { see: 200, keep: 250, state: only('ch07_deed_captive_kings'), make(T) {
    for (const [x, z] of [[-31, -128], [-20, -88], [-11, -47], [-3, -9]]) { const y = T.y(x, z); for (const [r, h, a] of [[0.62, 0.42, 0.2], [0.48, 0.36, 1.1], [0.36, 0.3, 2]]) { part(T.P, new THREE.DodecahedronGeometry(r, 0).scale(1, 0.62, 1), h > 0.4 ? 0x8d8373 : h > 0.33 ? 0xa0957f : 0xb3a78e, x, y + (h > 0.4 ? 0.3 : h > 0.33 ? 0.82 : 1.24), z, a, a * 2); } T.lamp(x + 0.75, z + 0.4, 0.5); T.solids.push([x, z, 0.6]); }
    for (const [x, z] of [[-26, -112], [-34, -103], [-15, -70], [-25, -62], [-7, -34], [-16, -26], [2, -20]]) cover(T, 'crag', x, z);
    trodden(T, [[-41, -148], [-33, -129], [-30, -112], [-22, -89], [-19, -72], [-12.6, -48], [-9, -31], [-4.8, -10], [0, 1.5]], 1.7);
    for (const [x, z, r, h] of [[-47, -129, 4.4, 5.2], [-15, -121, 3.4, 3.9], [-43, -85, 5, 6.2], [-5, -93, 3.8, 4.4], [-35, -43, 4.6, 5.4], [9, -57, 4.4, 5], [-25, -7, 4.2, 5.2], [15, -8, 3.6, 4.2]]) { for (const [a, b, k, q, f] of [[0, 0, 1, 1, 2], [r * 0.9, r * 0.35, 0.55, 0.5, 2], [-r * 0.75, r * 0.6, 0.5, 0.42, 1], [r * 0.2, -r * 0.9, 0.36, 0.3, 1]]) { crag(T, x + a, z + b, r * k, h * q, x + a, f); T.solids.push([x + a, z + b, r * k * 0.95]); } T.shades.push([x, z, r * 1.5, h * 0.8, r * 1.2, 0]); }
    let i = 0; for (const [x, z] of [[-37, -139], [-28, -134], [-34, -121], [-24, -122], [-37, -112], [-20, -108], [-31, -97], [-15, -99], [-27, -80], [-12, -82], [-29, -71], [-10, -73], [-20, -54], [1, -52], [-17, -40], [3, -45], [-13, -18], [3, -30], [-9, -4], [6, -12]]) thornBush(T, x, z, i++, 0.85 + 0.35 * (i % 3));
  } },

  // The tree the captain has felled across the valley road (ch07): root and crown at the road's two sides, stakes under the trunk.
  valley_bar: { see: 260, keep: 320, state: only('ch07_the_freed_kings'), make(T) {
    const ux = 0.745, uz = 0.667, at = (k, s = 0) => [ux * k - uz * s, uz * k + ux * s], P3 = (k, h, s = 0) => { const [x, z] = at(k, s); return [x, T.y(x, z) + h, z]; }; T.stick(0x5a4330, P3(-6.4, 0.62), P3(-1, 0.52), 0.52, 0.44, 9); T.stick(0x5a4330, P3(-1, 0.52), P3(5, 0.46), 0.44, 0.28, 9);
    for (let i = 0; i < 9; i++) { const a = i * 0.7; T.stick(0x4a3626, P3(-6.3, 0.62), P3(-7.3 - (i % 3) * 0.25, 0.62 + Math.sin(a) * 1.15, Math.cos(a) * 1.15), 0.12, 0.03, 5); }
    for (const [k, h, s, r] of [[4.4, 1.7, 1.3, 1.15], [5.4, 1.1, -1.5, 1.2], [6.6, 1.5, 0.3, 1.35], [7.6, 0.9, 1.6, 1], [7.8, 0.8, -0.9, 0.95]]) { T.stick(0x5a4330, P3(3.2, 0.5), P3(k, h * 0.8, s), 0.13, 0.05, 5); const [x, y, z] = P3(k, h, s); part(T.P, new THREE.IcosahedronGeometry(r, 1).scale(1.1, 0.72, 1), k * 10 % 2 > 1 ? 0x46632c : 0x54743a, x, y, z, k, s); }
    for (const k of [-3.4, 1.6]) for (const s of [-0.62, 0.62]) T.stick(C.wood, P3(k, -0.2, s * 1.5), P3(k, 1.25, s * 0.55), 0.06, 0.05, 5); for (let k = -6.4; k <= 7.6; k += 1) { const [x, z] = at(k); T.solids.push([x, z, k > 4 ? 1.1 : 0.55]); }
  } },

  // The prison of Girivraja (ch07): a walled yard with its gate to the south, five cells with bars along its east wall.  The wide one in
  // the middle has a grate through that wall, high enough for a face: who creeps along outside speaks with the kings there.
  prison: {
    town: true, see: 130, keep: 180, state: (g) => (only('ch07_deed_captive_kings')(g) ? 'night' : 'on'),          // (night: the doors of the cells hang loose, captive_kings.js; torches on the walls, a small door in the west wall)
    make(T, state) {
      const X = 13, F = 9, Z = 12, H = 2.9, night = state === 'night', y = T.y(X, 0), bars = (x, z0, z1, lo, hi, step = 0.24) => { for (let z = z0 + step / 2; z < z1; z += step) T.stick(C.dark, [x, lo, z], [x, hi, z], 0.026, 0.026, 5); };
      T.wall(-X, -Z, X, -Z, H, 0.5); if (night) { T.wall(-X, Z, -X, 1.3, H, 0.5); T.wall(-X, -1.3, -X, -Z, H, 0.5); for (const z of [-1.4, 1.4]) T.box('timber', 0.6, H + 0.2, 0.26, -X, T.y(-X, z) - 0.2, z); T.box('timber', 0.6, 0.26, 3.1, -X, T.y(-X, 0) + 2.5, 0); T.box('mud', 0.5, 0.5, 2.8, -X, T.y(-X, 0) + 2.7, 0); T.lamp(-11.9, 2.2, 2); T.lamp(-11.9, -10.4, 2); T.lamp(0, -11, 2); T.lamp(6.4, -11, 2); T.lamp(7, 0, 2); T.lamp(-6, 11, 2); T.lamp(6.4, 11, 2); for (const [x, z] of [[-5.5, 17], [5.5, 17], [-4, 24], [4.5, 24], [-16.5, 3.2], [-16.5, -3.2]]) T.lamp(x, z, 2); } else T.wall(-X, Z, -X, -Z, H, 0.5);
      T.wall(-X, Z, -2, Z, H, 0.5); T.wall(2, Z, X, Z, H, 0.5);
      T.wall(X, -Z, X, -1.1, H, 0.5); T.wall(X, 1.1, X, Z, H, 0.5);          // the east wall, and the grate in it
      T.box('mud', 0.5, 1.5, 2.3, X, y - 0.5, 0); T.box('mud', 0.5, H - 2.05, 2.3, X, y + 2.05, 0); T.box('timber', 0.56, 0.12, 2.3, X, y + 0.98, 0); T.box('timber', 0.56, 0.14, 2.3, X, y + 1.98, 0); bars(X, -1.1, 1.1, y + 1, y + 2.05, 0.3); for (const z of [-0.8, 0, 0.8]) T.solids.push([X, z, 0.42]);
      for (let i = 0; i <= 6; i++) { const z = -Z + i * 4; if (i && i < 6 && i !== 3) T.box('mud', X - F, H, 0.3, (X + F) / 2, y - 0.3, z); T.box('timber', 0.24, H - 0.1, 0.24, F, y - 0.2, z); if (i === 6) break;
        const loose = night && i !== 3; if (loose) { bars(F, z + 0.2, z + 1.24, y - 0.1, y + 2.5); bars(F, z + 2.76, z + 3.8, y - 0.1, y + 2.5); for (const h of [0.5, 1.5, 2.45]) for (const k of [0.7, 3.3]) T.box('timber', 0.09, 0.09, 1.1, F, y + h, z + k); } else { bars(F, z + 0.2, z + 3.8, y - 0.1, y + 2.5); for (const h of [0.5, 1.5, 2.45]) T.box('timber', 0.09, 0.09, 3.8, F, y + h, z + 2); }
        for (const k of [1.3, 2.7]) T.box('timber', 0.14, 2.5, 0.14, F - 0.04, y - 0.1, z + k); if (!loose) T.box(C.gold, 0.1, 0.16, 0.2, F - 0.12, y + 1.05, z + 1.44);          // the door of the cell, its lock
        T.lay(C.straw, 1.7, 2.6, X - 1.5, z + 2, 0, 0.04); T.thing('jar', F + 0.7, z + 0.7); for (let k = 0.2; k < 4; k += 0.6) T.solids.push([F, z + k, 0.34]); if (i && i !== 3) for (let x = F + 0.5; x < X; x += 0.6) T.solids.push([x, z, 0.32]); }
      T.box('timber', X - F + 1.2, 0.16, 2 * Z + 0.2, (X + F) / 2 - 0.2, y + 2.55, 0); T.box('straw', X - F + 1.5, 0.18, 2 * Z + 0.4, (X + F) / 2 - 0.2, y + 2.7, 0); T.shades.push([(X + F) / 2, 0, X - F + 1.2, H, 2 * Z, 0]);
      for (const b of [-1, 1]) part(T.caps || (T.caps = []), new THREE.PlaneGeometry(X - F + 2.7, 2 * Z + 0.6).rotateX((b * Math.PI) / 2), C.linen, (X + F) / 2 - 0.75, y + 2.5, 0);          // (never drawn: the lens stays under the roof of the cells when he stands under its edge, or looks from beside it)
      for (const x of [-2.1, 2.1]) { T.box('timber', 0.36, 3.7, 0.36, x, T.y(x, Z) - 0.2, Z); T.solids.push([x, Z, 0.4]); } T.box('timber', 5, 0.3, 0.42, 0, T.y(0, Z) + 3.3, Z);          // the gate
      for (const k of [-1, 1]) { T.box('timber', 0.1, 2.7, 1.8, k * 1.85, T.y(0, Z), Z - 1.05); T.lamp(k * 3, Z + 1, 1.7); }
      T.shed(-9.4, -8.6, 5, 3.6, 0, { h: 2.4 }); T.thing('bench', -9.4, -5.6, 0); T.arms(-11.8, -2, PI / 2, 5); T.fire(-5.4, 4.4, 0.6); T.thing('bench', -7.2, 5.4, 0.9); T.thing('jar', -11.6, 6.4); T.thing('jar', -11.2, 7); T.lamp(5.6, -6, 1.6); T.lamp(5.6, 6, 1.6);
      cover(T, 'woodpile', 20, -5.6); cover(T, 'woodpile', 20, 6);          // where the crew hides, by the grate
    },
  },

  // The council tent of Chedi at night (ch09): the middle of the place is outside, at its back wall, where one listens.  The tent
  // stands west of it, open to the west; no light and no eye goes through its cloth.  A cart and a pile of wood on the way there.
  council_tent: {
    town: true, see: 130, keep: 180, state: only('ch09_whispers_in_the_camps'),
    make(T) {
      const X = -1.7, L = 6.4, W = 4.2, wh = 2.3, y = T.y(-4.8, 0), m = X - L / 2, up = 1.7, a = Math.atan2(up, W + 0.4), h = Math.hypot(up, W + 0.4), col = (i) => (i % 2 ? C.red : K.white);
      for (let i = 0; i < 8; i++) T.box(col(i), 0.06, wh + 0.4, 1.06, X, y - 0.3, -W + 0.525 + i * 1.05);          // the back wall, the two sides
      for (const k of [-1, 1]) for (let i = 0; i < 6; i++) T.box(col(i), 1.07, wh + 0.4, 0.06, X - 0.53 - i * 1.066, y - 0.3, k * W);
      for (const k of [-1, 1]) { part(T.P, new THREE.BoxGeometry(L + 0.7, 0.06, h), K.white, m, y + wh + up / 2, k * (W + 0.4) / 2, k * a, 0, 0); part(T.P, new THREE.BoxGeometry(L + 0.74, 0.07, 0.55), C.red, m, y + wh + 0.07, k * (W + 0.16), k * a, 0, 0); T.box(C.ochre, L + 0.72, 0.28, 0.05, m, y + wh - 0.28, k * (W + 0.42)); }
      for (const x of [X, X - L]) { const g = new THREE.BufferGeometry(), A = [x, y + wh - 0.05, -W - 0.35], B = [x, y + wh - 0.05, W + 0.35], H = [x, y + wh + up, 0]; g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...H, ...A, ...H, ...B], 3)); g.computeVertexNormals(); part(T.P, g, x === X ? K.white : C.red); }
      T.stick(C.wood, [X - L - 0.4, y + wh + up + 0.05, 0], [X + 0.4, y + wh + up + 0.05, 0], 0.07); for (const k of [-1, 1]) T.stick(C.wood, [X - L, y - 0.1, k * 1.7], [X - L, y + wh + up * 0.62, k * 1.7], 0.07, 0.06, 7);
      for (const k of [-1, 1]) for (const x of [X - 0.2, m, X - L + 0.2]) T.stick(C.straw, [x, y + wh, k * (W + 0.4)], [x, T.y(x, k * (W + 2.1)), k * (W + 2.1)], 0.018, 0.018, 3);
      T.lay(K.blue, L - 0.6, 2 * W - 0.6, m, 0, 0, 0.03); T.lay(C.gold, L - 2, 2 * W - 2.6, m, 0, 0, 0.045); T.lamp(X - 0.9, -3.3, 1.5); T.lamp(X - 0.9, 3.3, 1.5); T.thing('chest', X - 0.8, 1.6, PI / 2); T.thing('rolls', X - 0.9, -1.7, 0.3); T.thing('jar', X - 1.6, -3.5); T.arms(X - L - 0.8, -W - 1.6, 0.2, 5);
      T.flag(X - L - 1.2, W + 1.4, 6.6, C.red, 2.1); T.fire(X - L - 5, 2.4, 0.5);
      T.shades.push([X, 0, 0.3, wh + 0.6, 2 * W, 0]); for (const k of [-1, 1]) T.shades.push([m, k * W, L, wh + 0.6, 0.3, 0]);
      for (let z = -W; z <= W + 0.1; z += 0.7) T.solids.push([X, z, 0.42]); for (const k of [-1, 1]) for (let x = X - 0.7; x > X - L; x -= 0.7) T.solids.push([x, k * W, 0.42]);
      cover(T, 'cart', 16.4, 3.2); cover(T, 'woodpile', 10.4, 6);
      ridge(T, 29.6, 10.4, -PI / 2, K.white, C.red);          // the ladies' tent
    },
  },

  // ------------------------------------------------------------------ chapter 5, 6: villages, the range, the moat
  // The open middle of a village (Ganga ghat village ch05, the settlers' village ch06): a house with a pen of cattle, straw, a woman at
  // the quern, carts, a great tree with a bench round it.  The land's own well stands 7 m east.
  hamlet: {
    see: 130, keep: 180, crowd: { bodies: 5, tris: 420 },
    make(T) {
      house(T, -11.6, -5.4, 6.6, 4.6, PI / 2 - 0.3, C.ochre); tree(T, -5.6, 9.6, 4.8, 9, 71); T.disc(0x8a6a48, 1.9, -5.6, 9.6, 0.03); stack(T, 10.6, -7.4, 1); stack(T, 13.2, -5.6, 0.8);
      for (let i = 0; i < 6; i++) { const x = -1.6 + i * 1.7; T.stick(C.wood, [x, T.y(x, -9.6) - 0.2, -9.6], [x, T.y(x, -9.6) + 1.15, -9.6], 0.06, 0.05, 5); T.solids.push([x, -9.6, 0.5], [x + 0.85, -9.6, 0.5]); } for (const h of [0.5, 0.95]) T.stick(C.wood, [-1.8, T.y(-1.6, -9.6) + h, -9.6], [7.1, T.y(6.9, -9.6) + h, -9.6], 0.04, 0.04, 5); T.beast('cow', 1, -12, 0.6, 0); T.beast('calf', 4, -11.6, -0.4, 1); T.beast('goat', -8.6, 3.4, 0.8, 0); T.beast('goat', -9.6, 4.6, 2.2, 1);
      T.chariot(9.8, 8.4, 0.9, true); T.thing('jar', -7.6, -6.6); T.thing('jar', -8.1, -7.2); T.thing('basket', -7.4, -3.2); T.thing('sack', 7.6, 8.6); T.thing('sack', 7.2, 9.3); T.thing('logs', -13, 2.6, 0.4); T.lamp(-7.2, -8, 1.4);
    },
    people(T) { for (const [x, z, tx, tz, k] of [[-7.2, -4.4, 0, 0, 'tend'], [6, -1.6, 7, 0, 'draw_water'], [-4.4, 7.6, 0, 0, 'sit'], [-6.2, 7.4, 0, 0, 'sit'], [-2.8, -8.4, 1, -12, 'tend'], [8.2, 7.4, 9.8, 8.4, 'carry'], [7.4, 3.2, 0, 0, 'carry_pot'], [-9, 2.4, -9, 4, 'idle']]) T.watch(x, z, tx, tz, k); }, open: (h) => h >= 5 && h < 20.5,
  },
  // The archery range of Kampilya (ch05): the butts stand west; ropes along both sides with those who wager, a bank of earth, bow racks, tents.
  archery_yard: {
    see: 150, keep: 210, crowd: { bodies: 5, tris: 400 },
    make(T) {
      for (const k of [-1, 1]) { T.rope([[4, k * 7.6], [-3, k * 7.6], [-10, k * 7.8], [-17, k * 7.8]]); T.flag(5.4, k * 7.6, 6.2, k < 0 ? C.red : C.ochre, 2); T.flag(-19, k * 8.4, 6.2, k < 0 ? C.blue : C.gold, 2); } { const x = -33, y = T.y(x, 0); part(T.P, new THREE.CylinderGeometry(1.1, 3.2, 2.4, 14).scale(0.8, 1, 5), 0x8a6f4a, x, y + 0.9, 0); for (let i = 0; i < 7; i++) T.thing('bundle', x + 2.8, -9 + i * 3, 0.3 * i); }
      T.arms(-1.6, -9.8, 0, 6); T.thing('weapons', 1.4, -9.6, 0); T.thing('board', 3.6, 9.4, PI); T.thing('bench', -5, 9.8, PI); T.thing('bench', -9, 9.8, PI); ridge(T, 6.6, -12.4, -0.5, K.white, C.blue); ridge(T, -8, -14, 0.2, K.white, C.red); pavilion(T, 9.4, 12.2, -2.3, K.white, C.ochre, 2.7); stall(T, -14.6, 12.4, PI, C.green ?? K.green, GOODS.fruit); tree(T, -4, 16, 5, 9.6, 72); pennants(T, 5.4, -7.6, -19, -8.4, 4.6);
    },
    people(T) { let i = 0; for (const [x, z] of [[-3, -8.8], [-4.4, -9.3], [-6, -8.7], [-8.2, -9], [-11, -8.8], [-13.4, -9.4], [-15.6, -8.9], [-2, 8.8], [-3.8, 8.6], [-7, 8.9], [-10.8, 8.7], [-12.6, 9.2], [-15.4, 8.8], [-17, 9.4]]) T.watch(x, z, x < -9 ? -22 : -6, 0, ['cheer', 'idle', 'talk', 'point', 'idle', 'cheer', 'listen'][i++ % 7]); T.watch(-14.4, 11.6, -14, 0, 'sell'); }, open: day,
  },
  // The start of the track on the arena road (ch02, the side races): in the north-west corner, 30 m and more off the line, the camp of the grooms: tents, a
  // trough, straw, spears.  Everything else is free: one comes from the town in the west with a car, and the track goes south (test_set_ways_land.mjs, race_starts.mjs).
  road_start: {
    see: 160, keep: 220, crowd: { bodies: 3, tris: 420 },
    make(T) {
      ridge(T, -31, -20, 2.2, K.white, C.blue); ridge(T, -24.6, -28, 2.5, K.white, C.red); T.box('timber', 2.6, 0.45, 0.8, -26, T.y(-26, -18.6), -18.6, 0.7); T.box(0x24404a, 2.3, 0.04, 0.55, -26, T.y(-26, -18.6) + 0.42, -18.6, 0.7); T.solids.push([-26, -18.6, 1.2]); stack(T, -33, -27, 0.85); T.thing('bundle', -30, -26, 0.4); T.thing('bundle', -30.8, -25.2, 1.1); T.arms(-19.4, -25.6, 0.9, 4); T.wheel(-27.6, -22.6, 1.2, 0.2); T.thing('jar', -24.4, -20.4);
      for (const [x, z] of [[-9.4, -15], [-9.4, 15], [9.4, -15], [9.4, 0], [9.4, 15]]) T.flag(x, z, 5.6, x < 0 ? C.red : C.ochre, 1.7); T.rope([[10, -14], [10, -7], [10, 0], [10, 7], [10, 14]]); T.shed(15.4, 0, 6, 3.4, -PI / 2, { h: 2.4 }); T.thing('bench', 14.6, -1.6, PI / 2); T.thing('bench', 14.6, 1.6, PI / 2); tree(T, 15.6, 12, 4.6, 8.8, 93); T.beast('horse', -28.6, -15.8, 1.2, 1);
    },
    people(T) { for (const [x, z, tx, tz, k] of [[-25, -19.8, -26, -18.6, 'carry_pot'], [-29.6, -17, -28.6, -15.8, 'tend'], [11.2, -5, 0, -4, 'point'], [11.4, -3.8, 0, -4, 'talk'], [11.2, 6, 0, 3, 'idle'], [14.8, -1.2, 0, 0, 'sit'], [14.8, 1.8, 0, 0, 'sit']]) T.watch(x, z, tx, tz, k); }, open: day,
  },
  // The line of the race round the new city (ch06, only in that mission): the king's stand and the town behind a rope on the west side, flags; the moat lies east.
  race_line: {
    see: 220, keep: 280, crowd: { bodies: 5, tris: 380 }, state: only('ch06_race_of_the_new_city'),
    make(T) {
      T.rope([[-13, -30], [-13, -20], [-13, -10], [-13, 0], [-13, 10], [-13, 20], [-13, 30]]); for (const z of [-30, -18, 18, 30]) T.flag(-13.8, z, 6.6, z < 0 ? C.red : C.ochre, 2.2);
      { const x = -18.5, z = -1, y = T.y(x, z); T.box('timber', 5.4, 0.9, 10, x, y - 0.1, z); T.box(C.red, 4.8, 0.05, 9.2, x, y + 0.8, z); for (const a of [-1, 1]) for (const b of [-1, 0, 1]) T.stick('timber', [x + a * 2.5, y, z + b * 4.8], [x + a * 2.5, y + 4.4, z + b * 4.8], 0.1, 0.08, 7); T.box(K.white, 6, 0.1, 10.8, x, y + 4.4, z); for (const b of [-1, 1]) T.hang(C.ochre, 6, 0.5, x, y + 4.42, z + b * 5.4, 0, 8); T.hang(C.ochre, 10.8, 0.5, x + 3, y + 4.42, z, PI / 2, 12); T.box(C.gold, 0.9, 0.5, 1.4, x - 0.6, y + 0.85, z); T.box(C.red, 0.16, 1.3, 1.4, x - 1.1, y + 0.85, z); for (let b = -5; b <= 5; b += 1.4) T.solids.push([x, z + b, 2.6]); }
      stall(T, -18, -15, PI / 2, C.blue, GOODS.fruit); stall(T, -18, 14, PI / 2, C.ochre, GOODS.flowers); pennants(T, -13.8, 18, -13.8, 30, 4.8); pennants(T, -13.8, -30, -13.8, -18, 4.8); tree(T, -26, 8, 5, 9.4, 94);
    },
    people(T) { let i = 0; for (let z = -28; z <= 28; z += 3.1) if (Math.abs(z + 1) > 5) T.watch(-14.2 - (i % 3) * 0.7, z + 0.6 * (i % 2), 0, z * 0.6, ['cheer', 'idle', 'point', 'talk', 'cheer', 'cheer'][i++ % 6]); const y = T.y(-18.5, -1) + 0.84; for (const [x, z, k] of [[-19, -1, 'sit'], [-17.6, -4, 'idle'], [-17.6, 2, 'idle'], [-17, 4, 'attend'], [-17, -5.4, 'attend']]) T.watch(x, z, 0, 0, k, y); }, open: day,
  },
  // The edge of the Khandava where the forest folk bury their dead (ch06): an old cairn with flowers, bent trees, their shelters, felled trunks of the new city.
  old_grave: {
    see: 150, keep: 210,
    make(T) {
      for (const [x, z, k] of [[-7.6, -6.4, 1], [-10.4, -4.2, 0.6], [-10, -8.4, 0.7]]) { const y = T.y(x, z); for (let i = 0; i < 11; i++) { const a = i * 2.4, q = (1.25 - i * 0.1) * k; part(T.P, new THREE.DodecahedronGeometry(0.42 * k), i % 2 ? 0x8d8574 : 0x746c5e, x + Math.cos(a) * q, y + (0.12 + i * 0.11) * k, z + Math.sin(a) * q, a, i, 0); } T.stick(C.wood, [x, y, z], [x + 0.1, y + 2.5 * k, z], 0.06, 0.045, 6); T.hang(C.red, 0.34 * k, 0.9 * k, x + 0.2, y + 2.4 * k, z, 0.4, 2); T.solids.push([x, z, 1.5 * k]); for (let i = 0; i < 7; i++) part(T.P, new THREE.TorusGeometry(0.1, 0.03, 4, 9), i % 2 ? C.ochre : C.linen, x + Math.cos(i) * 1.7 * k, y + 0.06, z + Math.sin(i) * 1.7 * k, PI / 2); }
      tree(T, -13, -9, 5, 9.4, 95); tree(T, -4.4, -13.4, 4.6, 8.8, 96); tree(T, 12.4, -11, 4.8, 9, 97); T.hut(-15.6, 3, 1.7, 1.3); T.thing('logs', 9.6, 4.4, 0.6); T.thing('logs', 11.6, 6.4, 0.9); for (const [x, z] of [[7.4, 8.6], [11.4, 1], [14.6, 4]]) { const y = T.y(x, z); part(T.P, new THREE.CylinderGeometry(0.34, 0.46, 0.7, 9), 0x5a4632, x, y + 0.25, z); part(T.P, new THREE.CylinderGeometry(0.33, 0.33, 0.03, 9), 0xc9a878, x, y + 0.61, z); T.solids.push([x, z, 0.5]); } T.chariot(14, 9.4, 0.8, true); T.fire(-12.4, 1.4, 0.35); T.thing('basket', -13.4, 0.2);
      for (let i = 0; i < 5; i++) { const x = 4.6 + i * 1.5, z = -4.4 - i * 0.3, y = T.y(x, z); T.stick(C.red, [x, y - 0.2, z], [x + 0.08 * (i % 3), y + 0.8, z], 0.06, 0.045, 6); }
    },
  },
  // The middle of the forest people's village (ch06): a post carved as a serpent with a hood, hides on frames, a hearth, leaf shelters, baskets, a goat pen.  How they lived is ours.
  naga_hamlet: {
    see: 140, keep: 200, crowd: { bodies: 3, tris: 420 },
    make(T) {
      nagaPost(T, -5.4, -6.8);
      T.fire(-1.4, 7.6, 0.5); T.thing('jar', -2.6, 8.2); T.thing('basket', 0.2, 8.6); T.thing('basket', 0.8, 8.1, 0, null, 0x7f6a3a); for (const [x, z, a] of [[7.6, -7.2, -0.6], [-9.6, 1.2, 1.4]]) sub(T, x, z, a, (Q) => { const y = Q.y(0, 0); for (const k of [-1, 1]) { Q.stick(C.wood, [k * 0.9, y - 0.2, 0], [k * 0.9, y + 2.1, 0], 0.05, 0.045, 5); Q.solids.push([k * 0.9, 0, 0.25]); } for (const h of [0.35, 2]) Q.stick(C.wood, [-1, y + h, 0], [1, y + h, 0], 0.04, 0.04, 5); Q.box(0x8a5f3c, 1.4, 1.4, 0.03, 0, y + 0.48, 0); });
      for (const [x, z, a] of [[10.6, 5.4, -1.2], [-9.4, 9.6, 2]]) sub(T, x, z, a, (Q) => { leafShelter(Q); }); tree(T, 3, -13.6, 5.2, 9.6, 98); tree(T, -14.6, -5, 4.6, 9, 99); T.beast('goat', 8.8, 9.6, 1, 0); T.beast('goat', 10, 10.6, -0.6, 1);
    },
    people(T) { for (const [x, z, tx, tz, k] of [[-2.8, 6.8, -1.4, 7.6, 'sit'], [-0.2, 6.6, -1.4, 7.6, 'sit'], [6.8, -6.2, 7.6, -7.2, 'tend'], [8, 8.4, 8.8, 9.6, 'tend']]) T.watch(x, z, tx, tz, k); }, open: (h) => h >= 5 && h < 21,
  },
  // The pool of the Nagas (ch06): a quiet water under trees, a stage for dugouts, the bundles the families carried here, leaf shelters, the serpent post.
  naga_pool: {
    see: 150, keep: 210,
    make(T) {
      bank(T, (Q) => { sub(Q, -7.5, 0, 0, (J) => jetty(J, 5, 1.6)); boat(Q, -10, 3, 0.15, 0.85); reedBelt(Q, 12, 30, 2.2); for (const [x, z, w] of [[-4.6, -3, 'basket'], [-4, -2.4, 'bundle'], [5.6, -2.8, 'basket'], [6.2, -2.2, 'jar'], [6.4, -3.2, 'bundle']]) Q.thing(w, x, z, x); });
      nagaPost(T, -11, 3.4); for (const [x, z, a] of [[-10.6, -5.6, 1.9], [-17, 1.6, 1.4]]) sub(T, x, z, a, (Q) => { leafShelter(Q); });
      tree(T, -16.4, -7.6, 5, 9.4, 211); tree(T, -15.6, 9.6, 4.6, 9, 212); tree(T, -2.4, -15.4, 4.8, 9.2, 213); T.thing('basket', -8.6, -3); T.thing('jar', -8, -3.6); T.fire(-12.6, -1.6, 0.3); T.thing('logs', -13.4, 7, 0.9);
    }, open: () => true,
  },
  // The digging of the moat (ch06, only on the day of the measuring): heaps of earth, baskets, planks down into the cut, diggers in a row.
  moat_works: {
    see: 150, keep: 210, crowd: { bodies: 5, tris: 420 }, state: only('ch06_measuring_the_city'),
    make(T) {
      for (const [x, z, k] of [[-9, -11, 1.5], [-12, -7.4, 1.1], [-9.6, 11, 1.4], [-13, 8, 1], [8.6, 12, 1.2]]) { part(T.P, new THREE.ConeGeometry(2.2 * k, 1.5 * k, 11), 0x7a5a3a, x, T.y(x, z) + 0.55 * k, z, 0, k, 0); T.solids.push([x, z, 1.7 * k]); }
      for (let i = 0; i < 9; i++) T.thing('basket', -6.6 + (i % 3) * 0.7, -8.6 + Math.floor(i / 3) * 0.7, i, null, 0x6e4c30); T.thing('planks', 6.6, -7.6, 0.3); T.thing('logs', 8.8, -9, 0.2); T.shed(-16, 0.6, 5, 3.2, PI / 2, { h: 2.4 }); T.thing('jar', -13, -2.4); T.thing('jar', -13, -1.8); T.flag(-6.4, 7.6, 6.2, C.red, 2); T.flag(-6.4, -6, 6.2, C.ochre, 2); T.chariot(-14.8, 13.4, 0.8, true);
      for (const x of [-5.6, 5.6]) for (let z = -9; z <= 9; z += 4.5) if (Math.abs(z) > 4) { const y = T.y(x, z); T.stick(C.red, [x, y - 0.2, z], [x, y + 0.85, z], 0.06, 0.045, 6); }
    },
    people(T) { for (const [x, z, tx, tz, k] of [[-7.4, -7.4, -9, -11, 'hammer'], [-8.6, -6.6, -9, -11, 'carry'], [-7.2, 9, -9.6, 11, 'hammer'], [-6.2, 10.6, -9.6, 11, 'hammer'], [7.4, 9.6, 8.6, 12, 'hammer'], [-14, 1.4, 0, 0, 'sit'], [-10.6, 5.4, 0, 0, 'carry'], [6.4, -6, 0, 0, 'point']]) T.watch(x, z, tx, tz, k); }, open: day,
  },
};
export { stall, GOODS, tree, palm, pennants, house, stack, only, day, K };          // (scene_places_late.js)
export { bank, reeds };
