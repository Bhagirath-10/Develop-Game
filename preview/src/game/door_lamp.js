// What says from the street that a door opens (town_doors.js): a brass lamp on an arm of wood beside it, burning by day too, a garland of marigolds over it, the board of its craft, the posts of the door
// painted yellow and red.  Laid into the town's own surfaces with the things of the districts (town_districts.js dressTown): no draw of its own, about 170 triangles a door.
import { DYE, SIGN } from './town_kit.js';
import { DOORS, PRINTS } from './town_doors_data.js'; import { WISH } from './town_doors_wish.js';

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), dye = (k, s = 1) => DYE[k].map((c) => lin(c) * s), TAU = Math.PI * 2;
export const OUT = 1.5;          // so far before the door he stands when he comes out (m)
const MORE = {
  leaf(K, p) { const g = dye('green', 1.6); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) K.quad('cloth', p(0, -0.3 + i * 0.22), p(s * 0.2, -0.24 + i * 0.22), p(s * 0.36, -0.02 + i * 0.2), p(s * 0.1, -0.12 + i * 0.22), g); K.quad('cloth', p(-0.03, -0.42), p(0.03, -0.42), p(0.02, 0.42), p(-0.02, 0.42), g); },
  coin(K, p) { for (const [x, y, r] of [[-0.24, -0.1, 0.24], [0.2, -0.16, 0.22], [0, 0.2, 0.24]]) { ring(K, p, x, y, r, dye('gold', 1.2)); ring(K, p, x, y, r * 0.35, dye('red')); } },
  moon(K, p) { for (let i = 0; i < 8; i++) { const a = (i / 8 - 0.5) * Math.PI * 1.3 + Math.PI, b = ((i + 1) / 8 - 0.5) * Math.PI * 1.3 + Math.PI, w = (k) => 0.36 - 0.2 * Math.sin(Math.PI * k / 8); K.quad('cloth', p(Math.cos(a) * 0.38, Math.sin(a) * 0.38), p(Math.cos(b) * 0.38, Math.sin(b) * 0.38), p(Math.cos(b) * w(i + 1) + 0.03, Math.sin(b) * w(i + 1)), p(Math.cos(a) * w(i) + 0.03, Math.sin(a) * w(i)), dye('white', 1.1)); } },
  leafs(K, p) { for (let i = 0; i < 4; i++) K.quad('cloth', p(-0.46, -0.32 + i * 0.18), p(0.46, -0.32 + i * 0.18), p(0.46, -0.2 + i * 0.18), p(-0.46, -0.2 + i * 0.18), dye(i % 2 ? 'raw' : 'turmeric', 1.1)); K.quad('cloth', p(-0.03, -0.4), p(0.03, -0.4), p(0.03, 0.42), p(-0.03, 0.42), dye('red')); },
  sun(K, p) { ring(K, p, 0, 0, 0.22, dye('saffron', 1.3)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; K.quad('cloth', p(Math.cos(a - 0.16) * 0.26, Math.sin(a - 0.16) * 0.26), p(Math.cos(a + 0.16) * 0.26, Math.sin(a + 0.16) * 0.26), p(Math.cos(a) * 0.44, Math.sin(a) * 0.44), null, dye('saffron', 1.3)); } },
};
const ring = (K, p, x, y, r, c, n = 8) => { for (let i = 0; i < n; i++) K.quad('cloth', p(x, y), p(x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r), p(x + Math.cos((i + 1) / n * TAU) * r, y + Math.sin((i + 1) / n * TAU) * r), null, c); };

// the doors of one tile, if the list was made for this build of it
export const doorsOfTile = (tile, print) => (PRINTS[tile.id] === print ? DOORS.filter((d) => Math.floor(d.x / 1000) === tile.x && Math.floor(d.y / 1000) === tile.y) : []);
// x, y: the door on the wall, metres of the tile; n: the way out
export function lampAt(K, d, x, y) {
  const n = [d.nx, d.ny], s = [-n[1], n[0]], z = K.high(x + n[0] * 0.8, y + n[1] * 0.8), at = (a, o, h) => [x + s[0] * a + n[0] * o, y + s[1] * a + n[1] * o, z + h], W = d.w / 2, w = W + 0.42, iron = [0.3, 0.24, 0.18], gold = dye('gold', 1.15), hot = dye('turmeric', 1.9), sign = WISH.find((q) => q.id === d.id).sign;
  // the arm, its strut, the chain and the lamp: a bowl of eight sides, a flame of two leaves
  K.beam('timber', at(w, -0.05, 2.62), at(w, 0.62, 2.62), 0.08, iron); K.beam('timber', at(w, 0, 2.28), at(w, 0.42, 2.6), 0.055, iron); K.rope(at(w, 0.55, 2.6), at(w, 0.55, 2.24), 0, 0.03, gold);
  const c = at(w, 0.55, 0), q = (i, r, h) => [c[0] + Math.cos(i / 8 * TAU) * r, c[1] + Math.sin(i / 8 * TAU) * r, z + h]; for (let i = 0; i < 8; i++) { K.quad('cloth', q(i, 0.07, 2.0), q(i + 1, 0.07, 2.0), q(i + 1, 0.17, 2.13), q(i, 0.17, 2.13), gold.map((v) => v * (0.75 + 0.25 * Math.sin(i)))); if (i % 2 === 0) K.rope(q(i, 0.16, 2.13), at(w, 0.55, 2.42), 0, 0.02, gold); }
  for (const [a, b] of [[1, 0], [0, 1]]) K.quad('cloth', [c[0] - a * 0.055, c[1] - b * 0.055, z + 2.12], [c[0] + a * 0.055, c[1] + b * 0.055, z + 2.12], [c[0] + a * 0.02, c[1] + b * 0.02, z + 2.34], [c[0] - a * 0.02, c[1] - b * 0.02, z + 2.34], [hot, hot, dye('ember', 1.6), dye('ember', 1.6)]);
  K.fires.push([c[0], c[1], 2.45, 'torch', 1]);
  // the posts of the door painted, a garland from one to the other
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) K.quad('cloth', at(k * (W + 0.05), 0.05, i * 0.34), at(k * (W + 0.17), 0.05, i * 0.34), at(k * (W + 0.17), 0.05, i * 0.34 + 0.34), at(k * (W + 0.05), 0.05, i * 0.34 + 0.34), dye(i % 2 ? 'turmeric' : 'red'));
  const N = 9; for (let i = 0; i < N; i++) { const u = (k) => [-W - 0.12 + (d.w + 0.24) * k / N, 2.16 - 0.22 * 4 * (k / N) * (1 - k / N) * 0.6], [a, h] = u(i), [b, g] = u(i + 1); K.quad('cloth', at(a, 0.09, h + 0.05), at(b, 0.09, g + 0.05), at(b, 0.09, g - 0.09), at(a, 0.09, h - 0.09), dye(i % 3 === 2 ? 'leaf' : i % 3 ? 'saffron' : 'turmeric', 1.15)); if (i) K.quad('cloth', at(a - 0.035, 0.1, h), at(a + 0.035, 0.1, h), at(a + 0.02, 0.1, h - 0.2), at(a - 0.02, 0.1, h - 0.2), dye(i % 2 ? 'leaf' : 'saffron')); }
  // the board of the craft on the other side, across the way of him who walks along the wall
  const b = -(W + 0.42), k = 0.42, m = at(b, 0.5, 2.36), p = (e) => (u, v) => [m[0] + n[0] * u * k * 0.82 + s[0] * e, m[1] + n[1] * u * k * 0.82 + s[1] * e, m[2] + v * k * 0.9]; K.beam('timber', at(b, -0.05, 2.74), at(b, 0.86, 2.74), 0.07, iron);
  for (const e of [-0.02, 0.02]) K.quad('timber', p(e)(-0.75, -0.6), p(e)(0.75, -0.6), p(e)(0.75, 0.6), p(e)(-0.75, 0.6), [0.62, 0.46, 0.3]); for (const e of [-0.035, 0.035]) (SIGN[sign] || MORE[sign])(K, p(e), dye('red'), dye('turmeric')); for (const u of [-0.5, 0.5]) K.rope(p(0)(u, 0.6), [p(0)(u, 0)[0], p(0)(u, 0)[1], z + 2.74], 0, 0.02);
}
export const lampsOf = (K, tile, print, place) => { place.openDoors = doorsOfTile(tile, print); for (const d of place.openDoors) lampAt(K, d, d.x - tile.x * 1000, d.y - tile.y * 1000); };
