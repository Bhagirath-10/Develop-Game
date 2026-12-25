// The places of chapters 7 and later that the story calls full and that were bare ground: a festival ring, a cattle fair, a
// wrestling pit, a wedding.  In the same way as scene_places.js; made of what the game has (scene_places_mid.js: stalls, trees, houses).
// Middle of each: at least 6 m free, and the ways the missions take out of it stay open.  What is told: the festival of Brahma
// in Virata's town where Ballava wrestled Jimuta before the king, Jarasandha the wrestler, the wedding of Abhimanyu and Uttaraa at
// Upaplavya.  How they look is ours.
import * as THREE from 'three';
import { part } from './prop_plain.js';
import { Maker, C } from './scene_places.js';
import { stall, GOODS, tree, palm, pennants, house, stack, only, day, K } from './scene_places_mid.js';

const PI = Math.PI;
const mission = (...ids) => (g) => (only(...ids)(g) ? 'show' : 'on');          // (its things stand always, its people and garlands only for the mission)
// a string of marigolds from a to b ([x, height over the ground, z]), sagging
function garland(T, a, b, sag = 0.45, col = 0xe08a1e) {
  const ya = T.y(a[0], a[2]) + a[1], yb = T.y(b[0], b[2]) + b[1], n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.24));
  for (let i = 0; i <= n; i++) { const t = i / n; part(T.P, new THREE.OctahedronGeometry(0.075), i % 6 === 5 ? K.white : i % 3 ? col : 0xd2601a, a[0] + (b[0] - a[0]) * t, ya + (yb - ya) * t - Math.sin(t * PI) * sag, a[2] + (b[2] - a[2]) * t, i, i * 2); }
}
// posts in a row with garlands between them
const garlands = (T, pts, h = 2.5) => { pts.forEach(([x, z], i) => { const y = T.y(x, z); T.stick(C.wood, [x, y - 0.1, z], [x, y + h + 0.1, z], 0.06, 0.05, 6); part(T.P, new THREE.SphereGeometry(0.1, 7, 5), C.gold, x, y + h + 0.16, z); T.solids.push([x, z, 0.14]); if (i) garland(T, [pts[i - 1][0], h, pts[i - 1][1]], [x, h, z]); }); };
// a round of sand or loose earth that follows the ground, darker rings raked into it
function sand(T, r, colour, rake) {
  const R = new THREE.RingGeometry(0.4, r, 36, 5).rotateX(-PI / 2);
  for (const q of [R, new THREE.CircleGeometry(0.42, 12).rotateX(-PI / 2)]) { const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, T.y(p.getX(i), p.getZ(i)) + 0.03); q.computeVertexNormals(); part(T.P, q, colour); }
  for (let k = 1; k < 5; k++) { const q = new THREE.RingGeometry(r * k / 5 - 0.05, r * k / 5 + 0.05, 36).rotateX(-PI / 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, T.y(p.getX(i), p.getZ(i)) + 0.045); q.computeVertexNormals(); part(T.P, q, rake); }
}
// a low rail fence through the points, two bars high; solid
const rail = (T, pts) => pts.forEach(([x, z], i) => {
  const y = T.y(x, z); T.stick(C.dark, [x, y - 0.2, z], [x, y + 1.2, z], 0.07, 0.06, 6); if (!i) return; const [a, b] = pts[i - 1], ya = T.y(a, b), L = Math.hypot(x - a, z - b);
  for (const h of [0.5, 0.98]) T.stick(C.wood, [a, ya + h, b], [x, y + h, z], 0.045, 0.045, 5); for (let d = 0; d <= L; d += 0.6) T.solids.push([a + (x - a) * d / L, b + (z - b) * d / L, 0.3]);
});
// a rail that horses stand tied to, along x, `n` of them, their heads to it from the side `s`
function horseLine(T, x0, x1, z, n, s = 1) {
  const y = (x) => T.y(x, z); T.stick(C.wood, [x0, y(x0) + 0.98, z], [x1, y(x1) + 0.98, z], 0.045); for (let i = 0; i <= 3; i++) { const x = x0 + (x1 - x0) * i / 3; T.stick(C.wood, [x, y(x) - 0.15, z], [x, y(x) + 1.08, z], 0.06); T.solids.push([x, z, 0.2]); }
  for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * (x1 - x0) / n; T.beast('horse', x, z + s * 1.45, s > 0 ? PI + 0.07 * (i % 3 - 1) : 0.07 * (i % 3 - 1), i % 3); T.thing('bundle', x, z - s * 0.55, 0.4 * i); }
}
// a king's bench on a low stage under a cloth, its front to +z
function kingsSeat(T, x, z, w, a, b) {
  const y = T.y(x, z); T.box('timber', w, 0.4, 3.4, x, y - 0.05, z); T.lay(a, w - 0.6, 3.0, x, z, 0, 0.37); T.awning(x, z, w + 0.4, 3.8, 3.3, b, a); for (let d = -w / 2; d <= w / 2; d += 0.7) T.solids.push([x + d, z + 1.5, 0.45], [x + d, z - 1.5, 0.45]);
  T.box(C.dark, 1.5, 0.42, 0.8, x, y + 0.36, z - 0.5); T.box(a, 1.4, 0.12, 0.72, x, y + 0.78, z - 0.5); T.box(C.dark, 1.5, 1.0, 0.1, x, y + 0.5, z - 0.95); T.box(C.gold, 1.56, 0.08, 0.13, x, y + 1.5, z - 0.95);
  for (const k of [-1, 1]) { T.thing('goldJar', x + k * (w / 2 - 0.4), z + 1.3, 0, y + 0.36); T.box(C.wood, 0.9, 0.34, 0.5, x + k * 1.9, y + 0.36, z - 0.4); }
}

const BENCHES = [[13.4, -7.4, 9, -1.07, 3, 0.5], [-12.8, 8.2, 9, 2.14, 3, 0.5]];          // (the festival's: middle, width, turn, rows, height of the first)
export const SETS_LATE = {
  // The festival of Brahma in Virata's town (ch12): the wrestlers' ring behind a rope of red cloth, the king's seat on the north, benches, stalls,
  // drums, garlands.  Open to the north-west (the bull runs to the west gate) and by three gaps in the rope.
  brahma_festival: {
    see: 170, keep: 240, crowd: { bodies: 6, tris: 420, hop: true }, state: mission('ch12_the_festival_of_brahma'),
    make(T, state) {
      sand(T, 8.2, C.sand, 0xa98c5e); const arc = (a, b) => { const P = []; for (let i = 0; i <= 5; i++) { const t = a + (b - a) * i / 5; P.push([Math.sin(t) * 8.7, Math.cos(t) * 8.7]); } T.rope(P, 0.9); };
      arc(0.24, 1.35); arc(1.8, 2.85); arc(3.35, 3.95); arc(4.75, 6.04);
      kingsSeat(T, 0, -14.6, 6.4, C.red, C.ochre); for (const b of BENCHES) T.tiers(...b);
      stall(T, 15.4, 4.4, -1.35, C.ochre, GOODS.fruit); stall(T, 9.6, 13.4, PI + 0.6, C.red, GOODS.flowers); stall(T, 3.2, 16, PI, C.linen, GOODS.pots);
      for (const [x, z, c] of [[-5, -17.4, C.red], [5, -17.4, C.red], [18.6, -1.2, C.ochre], [-18, 3.4, K.white]]) T.flag(x, z, 7, c, 2.4); pennants(T, -5, -11.6, -11.4, -14.8, 3.8); pennants(T, 5, -11.6, 9.6, -14, 3.8);
      if (state === 'show') { garlands(T, [[-3.7, -12], [-1.3, -12]], 2.7); garlands(T, [[1.3, -12], [3.7, -12]], 2.7); garlands(T, [[0.9, 12.6], [5.4, 13.2]], 2.6); }
      // the small altar of the feast, a fire on it, jars and flowers before it
      T.thing('altar', 7.4, -15.4); T.solids.push([7.4, -15.4, 0.9]); for (const [x, z] of [[6.5, -14.4], [8.3, -14.4]]) T.thing('goldJar', x, z); T.thing('basket', 7.4, -14, 0, null, C.ochre);
      for (const [x, z] of [[-7.6, -13.4], [11.6, 1.2], [-9.8, 13.4], [6.4, 11.4]]) T.lamp(x, z, 1.9);
      for (const [x, z] of [[-4.2, 11.4], [-5.3, 11]]) { const y = T.y(x, z); part(T.P, new THREE.CylinderGeometry(0.5, 0.3, 0.75, 12), C.wood, x, y + 0.4, z); part(T.P, new THREE.CylinderGeometry(0.51, 0.51, 0.06, 12), C.linen, x, y + 0.8, z); T.solids.push([x, z, 0.5]); }
      tree(T, 20, -15, 5, 10, 21); tree(T, -21, 14, 4.6, 9, 24);
    },
    people(T, state) {
      if (state !== 'show') return; { const Q = new Maker(T.y); for (const b of BENCHES) Q.tiers(...b, 0.7); T.seats.push(...Q.seats); for (const q of Q.P) q.dispose(); }
      for (let i = 0; i < 34; i++) { const a = 0.3 + i * 0.176, r = 10 + (i % 2) * 0.95, x = Math.sin(a) * r, z = Math.cos(a) * r; if ((a > 1.36 && a < 1.79) || (a > 2.6 && a < 3.7) || (a > 3.95 && a < 4.78) || (z < -4 && x > 6) || (x < -5 && z > 4) || a > 6) continue; T.watch(x, z, 0, 0, ['cheer', 'talk', 'point', 'cheer', 'laugh', 'wave'][i % 6]); }
      for (const [x, z, tx, tz, k] of [[-4.2, 12.2, 0, 0, 'drum'], [-5.6, 11.8, 0, 0, 'drum'], [16.1, 4.6, 0, 3, 'sell'], [10.1, 14.2, 4, 0, 'sell'], [3.2, 16.8, 3, 0, 'sell'], [2.2, 14.3, 3, 17, 'point'], [4.3, 14.2, 3, 17, 'talk'], [13.4, 3.6, 16, 4, 'listen'], [-4.4, -11.9, 0, 0, 'spear_guard'], [4.4, -11.9, 0, 0, 'spear_guard'], [8.6, -14.4, 7.4, -15.4, 'pray_fire'], [-14, -4, -12.8, -3.4, 'talk'], [-12.8, -3.2, -14, -4, 'laugh']]) T.watch(x, z, tx, tz, k);
    },
  },

  // The cattle fair south-west of Hastinapura (ch08 and the horse trader): horse lines, a pen of bullocks, fodder, traders under cloths, their carts.
  // Open to the north and north-east, where the strings of horses are led home.
  cattle_fair: {
    see: 170, keep: 240, crowd: { bodies: 6, tris: 420 },
    make(T) {
      horseLine(T, -19, -8.5, -9.6, 4, 1); horseLine(T, -9, 0.5, 17.6, 3, -1);
      rail(T, [[-13, -3.4], [-13, 6.4], [-22.4, 6.4], [-22.4, -3.4], [-15.6, -3.4]]); for (const [x, z, a, t] of [[-16, 0.6, 0.7, 0], [-19.4, 3.4, 1.9, 1], [-16.4, 4, -0.6, 2], [-20, -0.8, 2.6, 0]]) T.beast('bullock', x, z, a, t);
      { const y = T.y(-18, 5.4); T.box(C.dark, 3.2, 0.5, 0.8, -18, y, 5.5); T.box(0x3d5a62, 2.9, 0.03, 0.56, -18, y + 0.47, 5.5); }
      stall(T, 6.4, 13.6, PI, C.ochre, GOODS.fodder); stall(T, 12.4, 12.4, PI + 0.35, C.red, GOODS.cloth); stall(T, 17.6, 1.4, -1.5, C.linen, GOODS.grain);
      stack(T, -21, 13.4, 1); stack(T, -17.4, 16, 0.85); T.chariot(19.6, 8.6, -2.2, true); T.chariot(-23.4, -8.6, 0.6, true); T.wheel(17.4, 5.2, 1.3, 0.24);
      T.awning(-4.6, 11.4, 3.4, 2.4, 2.3, C.blue, C.linen); T.lay(C.mat, 3, 2, -4.6, 11.4); T.thing('chest', -5.6, 11.8, 0.3); T.thing('jar', -3.4, 12);
      for (const [x, z, c] of [[-13, -12.4, C.red], [4, 16.6, C.ochre], [16, 10.6, K.white]]) T.flag(x, z, 6.4, c, 2.2); tree(T, -26, 1, 5.2, 9.5, 31); tree(T, 23, 14, 4.8, 9, 33); for (let i = 0; i < 4; i++) T.thing('bundle', -14.6 + i * 0.7, -4.8, i);
    },
    people(T) {
      for (const [x, z, tx, tz, k] of [[6.4, 14.4, 6, 0, 'sell'], [12.7, 13.2, 10, 0, 'sell'], [18.4, 1.4, 0, 0, 'sell'], [5.4, 11.8, 6, 14, 'point'], [7.4, 11.7, 6, 14, 'talk'], [12.2, 10.6, 12, 13, 'listen'], [15.8, 0.6, 18, 1, 'think'], [15.7, 2.2, 18, 1, 'talk'], [-5.2, 11.2, 0, 4, 'sit'], [-4, 11, 0, 4, 'sit'], [-11.8, 0.6, -16, 1, 'point'], [-11.7, 2, -16, 3, 'talk'], [-11.8, 3.4, -16, 3, 'think'], [-14, -4.6, -17, 0, 'herd'], [-17.8, -6.4, -17.6, -8, 'tend'], [-10.2, -6.6, -12, -8, 'point'], [-9.2, -6.3, -12, -8, 'nod'], [-13.6, -11, -13.6, -9, 'carry'], [-6, 14.6, -6, 16, 'tend'], [-0.6, 14.4, -2, 16, 'think'], [18.2, 7, 19, 9, 'carry'], [9.6, 9.6, 8, 8, 'laugh'], [8.4, 8.8, 10, 10, 'talk']]) T.watch(x, z, tx, tz, k);
    },
    open: day,
  },

  // The wrestling pit of Girivraja (ch07): loose red earth inside a bank, logs to sit on, clubs and lifting stones, a peepal, the king's seat.
  wrestling_pit: {
    town: true, see: 150, keep: 210, crowd: { bodies: 6, tris: 420 },
    make(T) {
      sand(T, 6.6, 0x8d4f30, 0x6f3a22);
      for (let i = 0; i < 26; i++) { const a = i * PI / 13; if (Math.abs(Math.sin(a * 2)) < 0.2 && i % 13 !== 6) continue; const x = Math.sin(a) * 6.9, z = Math.cos(a) * 6.9; const b = new THREE.SphereGeometry(1, 7, 5); b.scale(1.05, 0.26, 0.5); part(T.P, b, i % 2 ? 0x8a5a3a : 0x7a4c30, x, T.y(x, z) + 0.03, z, 0, a, 0); }
      for (const [x, z, r] of [[5.5, 5.5, PI * 0.75], [-5.5, 5.5, PI / 4], [5.6, -5.4, PI / 4]]) { const y = T.y(x, z), c = Math.cos(r) * 1.9, s = Math.sin(r) * 1.9; T.stick(C.wood, [x - c, y + 0.22, z - s], [x + c, y + 0.24, z + s], 0.23, 0.21, 8); for (const k of [-0.7, 0, 0.7]) T.solids.push([x + c * k, z + s * k, 0.3]); }
      kingsSeat(T, 0, -12.6, 5, C.red, C.ochre); for (const x of [-4.4, 4.4]) T.flag(x, -11.4, 6.4, C.red, 2.2);
      // clubs on a rack, lifting stones with a hole for the hand, jars of oil
      T.arms(-9.8, -4.4, PI / 2, 6); for (let i = 0; i < 4; i++) { const x = -9.6 + (i % 2) * 0.8, z = -1.2 + i * 0.62, y = T.y(x, z); part(T.P, new THREE.TorusGeometry(0.3, 0.13, 7, 12), C.stone, x, y + 0.13, z, PI / 2); } for (let i = 0; i < 3; i++) { const x = -10.6, z = 1.8 + i * 0.45, y = T.y(x, z); T.stick(C.wood, [x, y, z], [x + 0.25, y + 0.95, z], 0.06, 0.13, 7); }
      for (let i = 0; i < 4; i++) T.thing('jar', 9.6 + (i % 2) * 0.5, -3.4 + Math.floor(i / 2) * 0.5, i, null, i % 2 ? C.clay : C.dark); T.thing('bench', 10.2, 1.4, PI / 2); T.solids.push([10.2, 1.4, 0.6]);
      tree(T, -13, 8, 5.2, 9.5, 17); tree(T, 14, -9, 4.4, 8.5, 19);
    },
    people(T, state, g) {
      const n = only('ch07_deed_captive_kings')(g) ? 2 : 1;          // (fewer look on while the king receives his three guests)
      for (let i = 0; i < 24; i += n) { const a = 0.35 + i * 0.235, r = 8.7 + (i % 2) * 0.9; if (Math.abs(Math.sin(a)) < 0.3 || Math.abs(Math.cos(a)) < 0.22) continue; T.watch(Math.sin(a) * r, Math.cos(a) * r, 0, 0, ['cheer', 'talk', 'sit', 'point', 'sit', 'laugh'][i % 6]); }
      for (const [x, z, k] of [[-2.8, -10.4, 'spear_guard'], [2.8, -10.4, 'spear_guard']]) T.seat(x, z, 0, k);
    },
    open: (h) => h >= 6 && h < 21,
  },

  // The guest house of Upaplavya (ch13): a house with its porch; for the wedding a canopy, garlands, carpets, jars at the door, women who sing.
  upaplavya_guests: {
    town: true, see: 150, keep: 210, crowd: { bodies: 6, tris: 420 }, state: mission('ch13_the_wedding_at_upaplavya'),
    make(T, state) {
      house(T, 0, -15.4, 10, 6, 0, C.red, 3); house(T, -13.6, -9.8, 6.4, 4.8, 0.9, C.ochre, 2.7); tree(T, 14.6, -12, 4.8, 9, 27); T.thing('bench', 6.4, -11.4); T.solids.push([6.4, -11.4, 0.6]);
      for (const x of [-2.4, 2.4]) T.lamp(x, -10.6, 1.7); if (state !== 'show') return;
      T.awning(0, -8.6, 5.6, 3.2, 3.1, C.red, C.ochre); T.lay(C.red, 4.6, 2.8, 0, -8.6); T.lay(C.ochre, 1.7, 6.4, 0, -3.4);
      for (const k of [-1, 1]) { garland(T, [k * 2.8, 2.9, -7], [0, 2.9, -7], 0.4); garland(T, [k * 2.8, 2.9, -7], [k * 2.8, 2.9, -10.2], 0.35); for (let i = 0; i < 3; i++) T.thing('goldJar', k * 1.5, -6.6 + i * 1.5); garlands(T, [[k * 9.6, -7], [k * 9.4, -2], [k * 9.6, 3], [k * 8.4, 7.6]], 2.6); T.flag(k * 6.6, -12.4, 6, k < 0 ? C.red : C.ochre, 2); palm(T, k * 5.4, -11.4, 3.4, 5 + k); }
      stall(T, 12.6, 4.6, -1.6, C.linen, GOODS.flowers); for (let i = 0; i < 4; i++) T.thing('basket', -7.6 + i * 0.55, -8.4, i, null, i % 2 ? C.ochre : 0xb0392b); T.lay(C.mat, 3.4, 2.4, -7.4, -5.4); T.thing('chest', 4.6, -9.4, 0.2); T.thing('rolls', 5.4, -9.2, 0.3);
    },
    people(T, state) {
      if (state !== 'show') { T.watch(5.2, -10.2, 0, 0, 'talk'); return; }
      for (const [x, z, tx, tz, k] of [[-8.2, -5.8, 0, -4, 'sit'], [-7.2, -5.9, 0, -4, 'sit'], [-6.4, -5.2, 0, -4, 'drum'], [-8.3, -4.8, 0, -4, 'sit'], [12.9, 4.6, 0, 4, 'sell'], [10.8, 3.8, 13, 4.6, 'point'], [10.7, 5.4, 13, 4.6, 'talk'], [8.2, -5, 0, -4, 'talk'], [7.4, -4.2, 8, -5, 'laugh'], [7.8, 1.2, 0, 0, 'carry_pot'], [-7.9, 1.6, -6.9, 2.4, 'talk'], [-6.9, 2.6, -7.9, 1.6, 'laugh'], [-2.2, -11.4, 0, 0, 'spear_guard'], [2.2, -11.4, 0, 0, 'spear_guard'], [6.2, -10.2, 0, 0, 'wave'], [-5.2, 8.8, 0, 0, 'carry'], [5.4, 9, 0, 0, 'talk'], [6.4, 9.5, 5.4, 9, 'listen']]) T.watch(x, z, tx, tz, k);
    },
  },
};
