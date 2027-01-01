// The rooms the story goes into: a great hall, a queen's room, a house, a kitchen.  A few shared rooms with their size, colours
// and goods as parameters (a place of game/world/locations.json names one: "set": "house_vidura"), put together and taken away like
// every set of scene_places.js.  Before, forty places the words call a hall or a chamber were an open field.
//
// Every room: a level floor on a low plinth (`level`: all who stand in it stand on that floor and not on the slope under it), walls
// that stop the hero and the camera, a wide door on +z (locations.json `set_turn`, degrees, turns the room so that the door looks to
// where he comes from), a timber ceiling under a thatched roof, lamps that burn at night.  The shade of the room is painted into the
// corners (paint below): light by the door and round the lamps, dark under the ceiling; no light and no material of its own.
// The middle stays free for those who speak; what furnishes a room stands along its walls.
// How the rooms look is ours: the critical edition names the hall, the queen's rooms, the kitchen where Bhima cooks, no more.
import * as THREE from 'three';
import { part } from './prop_plain.js';
import { C, hip, round, beside } from './scene_places.js';
import { IS, stuff } from '../render/room_look.js';
import { PLANS } from './scene_rooms_plan.js';

const PI = Math.PI;
export const K = { lac: 0x9a3f28, lime: 0xd9ccb2, soot: 0x6e5a48, earth: 0x8a6446, dye: 0x6a241b, brown: 0x6b4a38, plum: 0x6a3550, green: 0x4f6b3a, bronze: 0xa9793a, ceiling: 0x9c7a56 };
const line = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };

// a thin lining of a wall, 2 cm before it: middle at (x, z), looking along ry, from y up h
export const lining = (T, x, z, len, ry, y, h, c, out = 0.02) => { const n = Math.max(1, Math.round(len / 2.6)); part(T.P, stuff(new THREE.PlaneGeometry(len, h, n, 1), h < 0.4 ? IS.WOOD : IS.WALL, (a, b) => (h < 0.4 ? [a, b, 9] : [a + x + z, y + h / 2 + b])), c, x + Math.sin(ry) * out, y + h / 2, z + Math.cos(ry) * out, 0, ry, 0); };
// the shade of a room, painted on everything inside it: o.w, o.d, o.H; o.dim: the least, o.top: how dark under the ceiling; lit: [x, y, z] of each lamp and hearth
export function paint(T, o, lit) {
  const W = o.w / 2 - 0.02, D = o.d / 2 - 0.02, z0 = o.z0 || 0, door = o.door || { x: 0, w: 3.2 }, out = [0, 0, 0];          // (a hall has 60 000 corners: no list made for each)
  const k = (x, y, z1) => { const z = z1 - z0;
    if (Math.abs(x) > W || Math.abs(z) > D || y > o.H + 0.02) return null;
    const dx = Math.max(0, Math.abs(x - (door.x || 0)) - door.w / 2), day = 0.62 * Math.exp(-Math.sqrt(dx * dx + (D - z) * (D - z)) / (o.d * 0.4)), nook = Math.exp(-((W - Math.abs(x)) + (D - Math.abs(z))) / 1.6); let warm = 0; for (let i = 0; i < lit.length; i++) { const q = lit[i], u = x - q[0], v = z1 - q[2], far = u * u + v * v; if (far < 60) warm += 0.42 * Math.exp(-far / 4); }          // (nook: the corners of the room)
    const s = Math.min(1.08, (o.dim || 0.53) + day + Math.min(0.5, warm)) * (1 - (o.top ?? 0.4) * Math.max(0, y / o.H) ** 2) * (1 - 0.4 * nook); const w = Math.min(1, warm * 2); out[0] = s * (1 + 0.1 * w); out[1] = s; out[2] = s * (1 - 0.12 * w); return out;
  };
  const all = [...T.P, ...(T.flat || [])]; for (const l of T.bins.lists.values()) all.push(...l);
  for (const g of all) { const p = g.attributes.position, c = g.attributes.color; if (!p || !c) continue; for (let i = 0; i < p.count; i++) { const s = k(p.getX(i), p.getY(i), p.getZ(i)); if (s) c.setXYZ(i, c.getX(i) * s[0], c.getY(i) * s[1], c.getZ(i) * s[2]); } }
}

// the stone floor before a great hall, and its steps to the ground (`ramp` of the floor)
function forecourt(T, w, D, low, t = 0.36) {
  T.box('stone', w + 1, -low + 0.1, 3, 0, low - 0.1, D + t + 1.5);
  for (let i = 1, k = Math.max(1, Math.ceil(-low / 0.22)); i < k; i++) T.box('stone', w + 1 + i * 0.3, -low + 0.1 + i * low / k, 1.5 / k + 0.02, 0, low - 0.1, D + t + 3 + (i - 0.5) * 1.5 / k);
}
// the body of a room: plinth and floor, walls with the door, ceiling, roof.  o: w, d (between the walls), H (floor to ceiling), door { x, w, h },
// wall (its colour inside), foot (the painted band), floor (its colour), back (a small door in the back wall, at x), open (no front wall: posts)
function shell(T, o) {
  const { w, d, H } = o, t = 0.36, W = w / 2, D = d / 2, door = { x: 0, w: 3.2, h: Math.min(2.7, H - 0.35), ...(o.door || {}) }, low = T.low ?? -0.3; o.door = door;
  T.box('plinth', w + t * 2 + 0.5, -low + 0.3, d + t * 2 + 0.5, 0, low - 0.32, 0, 0, 0, 0, 2);
  const worn = (x, z) => Math.min(1, 0.9 * Math.exp(-Math.hypot(x - door.x, D - z) / 2.6) + 0.55 * Math.exp(-(((x - door.x * 0.5) / (w * 0.2)) ** 2) - ((z / (d * 0.3)) ** 2)));          // (the way in and the middle)
  T.floor(o.floor || K.earth, -W, W, -D, D, 0.004, { worn, list: T.P }); T.base = { colour: o.floor || K.earth, lift: 0.004, fn: (x, z) => [x, z, worn(x, z)] };
  T.steps = [...(o.porch ? [] : [[door.x, 1, door.w + 0.6]]), ...(o.back === undefined ? [] : [[o.back, -1, 1.9]])];
  if (!o.porch) T.box('stone', door.w + 0.6, 0.16, 0.7, door.x, Math.min(-0.16, low * 0.6), D + t + 0.55);
  const wall = (ax, az, bx, bz, y0 = low - 0.3, y1 = H + 0.1) => {
    const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) return; const n = Math.max(1, Math.round(L / 3.4)), ry = -Math.atan2(bz - az, bx - ax);
    for (let i = 0; i < n; i++) T.box('mud', L / n + 0.01, y1 - y0, t, ax + (bx - ax) * (i + 0.5) / n, y0, az + (bz - az) * (i + 0.5) / n, ry, 0, 0, 2.2);
    if (y0 < 0.5) for (let s = 0.1; s < L; s += 0.5) T.solids.push([ax + (bx - ax) * s / L, az + (bz - az) * s / L, 0.34]);
  };
  const holes = [[door.x - door.w / 2, door.x + door.w / 2]], B = -D - t / 2, F = D + t / 2, S = W + t / 2;
  wall(-S, -D - t, -S, D + t); wall(S, -D - t, S, D + t);
  if (o.back === undefined) wall(-W, B, W, B); else { wall(-W, B, o.back - 0.8, B); wall(o.back + 0.8, B, W, B); wall(o.back - 0.8, B, o.back + 0.8, B, 2.2); for (const k of [-1, 1]) T.box('timber', 0.16, 2.3, t + 0.12, o.back + k * 0.82, 0, B); }
  if (o.open) { for (const x of line(-W + 0.2, W - 0.2, 3.6)) if (Math.abs(x - door.x) > door.w / 2 - 0.2) { T.stick('timber', [x, low, F], [x, H, F], 0.15, 0.13, 7); T.solids.push([x, F, 0.3]); }
    for (const [a, b] of [[-W, holes[0][0]], [holes[0][1], W]]) wall(a, F, b, F, low - 0.3, 0.95); }
  else { wall(-W, F, holes[0][0], F); wall(holes[0][1], F, W, F); wall(holes[0][0], F, holes[0][1], F, door.h); }
  // the door: posts, a lintel, a string of leaves over it, on both sides a panel of the painted wood
  T.open(() => {
  for (const k of [-1, 1]) { T.box('timber', 0.2, door.h, t + 0.16, door.x + k * (door.w / 2 + 0.04), low * 0.5, F); T.solids.push([door.x + k * (door.w / 2 + 0.1), F, 0.3]); }
  T.box('timber', door.w + 0.7, 0.2, t + 0.2, door.x, door.h - 0.06, F); T.box(0x6f7f3c, door.w, 0.05, 0.05, door.x, door.h - 0.09, F + t / 2 + 0.13);
  // (mango leaves: broad in the middle, one over the other, no two hang alike)
  for (let i = 0, n = Math.round(door.w / 0.17); i <= n; i++) part(T.P, new THREE.OctahedronGeometry(1).scale(0.1, 0.17 + 0.05 * (i * 7 % 3), 0.02), i % 3 ? 0x6f7f3c : K.green, door.x + (i / n - 0.5) * (door.w - 0.1), door.h - 0.24 - 0.04 * (i * 7 % 3), F + t / 2 + (i % 2 ? 0.12 : 0.16), 0, 0, (i * 5 % 4 - 1.5) * 0.12);
  });
  // inside: a painted foot, the lime over it, a band under the ceiling (thin linings, 1 cm before the mud)
  const line1 = (...q) => lining(T, ...q);
  const sides = [[-W, 0, d, PI / 2], [W, 0, d, -PI / 2]]; if (o.back === undefined) sides.push([0, -D, w, 0]); else sides.push([(-W + o.back - 0.9) / 2, -D, o.back - 0.9 + W, 0], [(W + o.back + 0.9) / 2, -D, W - o.back - 0.9, 0]);
  if (!o.open) for (const [a, b] of [[-W, holes[0][0] - 0.12], [holes[0][1] + 0.12, W]]) sides.push([(a + b) / 2, D, b - a, PI]);
  { const m = holes[0], over = (x, z, w1, ry, y) => line1(x, z, w1, ry, y, H - y, o.wall || K.lime); over((m[0] + m[1]) / 2, D, m[1] - m[0] + 0.3, PI, door.h + 0.14); if (o.back !== undefined) over(o.back, -D, 1.9, 0, 2.2); }
  for (const [x, z, len, ry] of sides) { if (len < 0.2) continue; line1(x, z, len, ry, 0.62, H - 0.62, o.wall || K.lime); line1(x, z, len, ry, 0, 0.62, o.foot || C.red); line1(x, z, len, ry, 0.62, 0.07, C.gold, 0.03); line1(x, z, len, ry, H - 0.5, 0.24, o.foot || C.red, 0.03); }
  // windows in the side walls (o.win: [side, z]): the light of the day behind a lattice of wood, a frame round it
  for (const [k, z] of o.win || []) for (const out of [0, 1]) { const x = k * (W + (out ? t + 0.015 : -0.035)), ry = (out ? k : -k) * PI / 2; part(T.P, new THREE.PlaneGeometry(1.2, 0.95), out ? C.dark : 0xe9efe6, x, 1.7, z, 0, ry, 0);
    for (let i = -2; i <= 2; i++) T.box(C.wood, 0.05, 0.95, 0.045, x, 1.225, z + i * 0.24); for (const y of [1.44, 1.7, 1.96]) T.box(C.wood, 0.05, 0.045, 1.2, x, y - 0.02, z); for (const y of [1.17, 2.17]) T.box(C.wood, 0.1, 0.09, 1.42, x, y, z); for (const a of [-0.65, 0.65]) T.box(C.wood, 0.1, 1.05, 0.09, x, 1.2, z + a); }
  // the front as a whole, never drawn: the camera of one who is well inside stays in with him (scene_places.js tick), not out between the posts of the door
  part(T.fronts || (T.fronts = []), new THREE.BoxGeometry(w, H, 0.06), C.linen, 0, H / 2, D - 0.03);
  // the ceiling: boards and beams; a plane under the beams, never drawn, keeps the camera below them (one beam before the lens filled a third of the picture)
  for (const [P, y] of [[T.P, H], [T.caps || (T.caps = []), H - 0.32]]) part(P, stuff(new THREE.PlaneGeometry(w + 0.1, d + 0.1, Math.ceil(w / 3), Math.ceil(d / 3)), IS.WOOD, (a, b) => [a, b, 9]).rotateX(PI / 2), K.ceiling, 0, y, 0);
  for (const x of line(-W + 1, W - 1, 2.6)) T.box(K.ceiling, 0.2, 0.2, d, x, H - 0.2, 0);
  // before a great hall (o.porch): a row of pillars under a roof of its own, a painted band along the wall, long cloths beside the door
  if (o.porch) {
    const z1 = D + t + 2.5, n = Math.max(2, Math.round(w / 6)), base = 0; forecourt(T, w, D, low);
    T.open(() => { for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * (w - 0.6); if (Math.abs(x - door.x) < door.w / 2) continue; T.stick(o.lac || K.lac, [x, base, z1], [x, H - 0.75, z1], 0.2, 0.17, 8); part(T.P, new THREE.CylinderGeometry(0.32, 0.2, 0.26, 8), C.gold, x, H - 0.9, z1); T.box(C.gold, 0.5, 0.16, 0.5, x, base, z1); T.solids.push([x, z1, 0.32]); } });
    for (const [a, b] of [[-W - t, door.x - door.w / 2 - 0.2], [door.x + door.w / 2 + 0.2, W + t]]) T.box(o.wall || K.lime, b - a, H - 1.5 - base, 0.03, (a + b) / 2, base, F + t / 2 + 0.005); T.box(o.wall || K.lime, door.w + 0.5, H - 1.5 - door.h - 0.12, 0.03, door.x, door.h + 0.12, F + t / 2 + 0.005);
    T.box('timber', w + 0.6, 0.26, 0.3, 0, H - 0.8, z1); T.box(o.foot || C.red, w, 0.7, 0.04, 0, H - 1.5, F + t / 2 + 0.01); T.box(C.gold, w, 0.08, 0.05, 0, H - 1.6, F + t / 2 + 0.01);
    T.bins.add('thatch', new THREE.BoxGeometry(w + 1.6, 0.16, 3.7), new THREE.Matrix4().makeRotationX(0.2).setPosition(0, H - 0.28, D + t + 1.6), { box: 1.6 }, (x, y, z, c) => c.setScalar(0.86));
    for (const k of [-1, 1]) for (const [j, c] of [[1.3, o.a || C.red], [2.9, o.b || C.blue]]) { T.hang(c, 1.1, 2.6, door.x + k * (door.w / 2 + j), H - 1.7, F + t / 2 + 0.1, 0, 3); T.hang(C.gold, 1.1, 0.16, door.x + k * (door.w / 2 + j), H - 4.2, F + t / 2 + 0.12, 0, 3); }
  }
  const rw = w + 2.6, rd = d + 2.6, rh = o.roofH || Math.min(rw, rd) * 0.3, along = rw >= rd;
  T.bins.add('thatch', hip(Math.max(rw, rd), Math.min(rw, rd), rh), new THREE.Matrix4().makeRotationY(along ? 0 : PI / 2).setPosition(0, H + 0.36, 0), { scale: [1, 1] }, (x, y, z, c) => { const s = 0.72 + 0.3 * Math.min(1, Math.max(0, (y - H) / rh)); c.setRGB(s, s * 0.99, s * 0.96); });
  if (o.finial) for (const k of [-1, 0, 1]) part(T.P, new THREE.ConeGeometry(0.16, 0.7, 7), C.gold, along ? k * (Math.max(rw, rd) - Math.min(rw, rd)) / 2.2 : 0, H + 0.36 + rh + 0.25, along ? 0 : k * (Math.max(rw, rd) - Math.min(rw, rd)) / 2.2);
}

// ---------------------------------------------------------------- what stands in the rooms
export const block = (T, x, z, w, d) => { for (const a of line(-w / 2 + 0.3, w / 2 - 0.3, 0.6)) for (const b of line(-d / 2 + 0.3, d / 2 - 0.3, 0.6)) T.solids.push([x + a, z + b, 0.42]); };
export const pot = (T, x, z, k = 1, c = C.clay, y = 0) => { part(T.P, new THREE.LatheGeometry([[0, 0], [0.22, 0.02], [0.4, 0.34], [0.36, 0.6], [0.18, 0.76], [0.25, 0.86]].map(([r, h]) => new THREE.Vector2(r * k, h * k)), 10), c, x, y, z); };
const pad = (r, len, n) => stuff(new THREE.CapsuleGeometry(r, len, 3, n), IS.HANG, (a, b, c) => [Math.abs(b) + 9, Math.atan2(a, c) * r + 1, 0.42]);          // (a stuffed cloth, gathered toward its ends)
export const bolster = (T, x, z, len, c, ry = 0, y = 0.02) => part(T.P, pad(0.17, len, 7), c, x, y + 0.17, z, PI / 2, 0, PI / 2 + ry);
// what the camera stays outside of (never drawn): the canopies, between whose posts it would hang
const veil = (T, x, z, w, h, d) => part(T.veils || (T.veils = []), new THREE.BoxGeometry(w, h, d), C.linen, x, h / 2, z);
// a low bed or couch: turned gold feet, a frame, a mattress, a bolster at its head; canopy: four posts and a cloth
export function couch(T, x, z, { w = 2.2, d = 1.25, c = C.red, trim = C.gold, h = 0.34, canopy = null } = {}) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) part(T.P, new THREE.CylinderGeometry(0.06, 0.1, h, 6), trim, x + a * (w / 2 - 0.12), h / 2, z + b * (d / 2 - 0.12));
  T.box(C.wood, w, 0.12, d, x, h - 0.04, z); T.box(c, w - 0.08, 0.16, d - 0.08, x, h + 0.08, z); T.box(trim, w - 0.06, 0.05, d - 0.06, x, h + 0.1, z); bolster(T, x - w / 2 + 0.3, z, d - 0.6, trim, PI / 2, h + 0.22);
  if (canopy) { for (const a of [-1, 1]) for (const b of [-1, 1]) T.stick(trim, [x + a * w / 2, 0, z + b * d / 2], [x + a * w / 2, 2.5, z + b * d / 2], 0.045, 0.035, 6); T.box(canopy, w + 0.2, 0.09, d + 0.2, x, 2.5, z); for (const b of [-1, 1]) T.hang(canopy, w + 0.2, 0.34, x, 2.52, z + b * (d / 2 + 0.1), 0, 6); T.hang(canopy, 0.55, 2.3, x - w / 2 + 0.3, 2.5, z + d / 2 + 0.05, 0, 3); veil(T, x, z, w + 0.4, 2.6, d + 0.4); }
  T.under(x, z, w / 2 + 0.45, d / 2 + 0.45); block(T, x, z, w, d);
}
// the high seat: three steps, a wide seat with a back, a canopy on four posts (s: 1 the Kurus', less for a smaller court)
export function throne(T, z, { s = 1, H = 4.1, red = C.red, gold = C.gold, base = 'stone' } = {}) {
  for (const [w, d, h] of [[7, 5.4, 0], [5.6, 4.2, 0.22], [4.2, 3, 0.44]]) { if (h) part(T.P, stuff(new THREE.BoxGeometry(w * s, 0.24, d * s), IS.RUG, (a, b, c) => [a, b + c, w * s / 2]), red, 0, h + 0.12, z); else T.box(base, w * s, 0.24, d * s, 0, h, z); }
  // (the seat's gold is rubbed bright in the middle of a board and dark at its edges, the cushions are woven)
  const gilt = (w, h, d, y, z1) => part(T.P, stuff(new THREE.BoxGeometry(w, h, d, 4, h > 1 ? 4 : 1, 1), IS.REST, (a, b, c) => [a, b, c, Math.abs(a) > w * 0.49 || (h > 1 && Math.abs(b) > h * 0.49) ? 0.75 : 0.12]), gold, 0, y + h / 2, z1);
  const woven = (w, h, d, y, z1) => part(T.P, stuff(new THREE.BoxGeometry(w, h, d), IS.RUG, (a, b, c) => [a, b + c, w / 2]), red, 0, y + h / 2, z1);
  gilt(2.4, 0.14, 1.3, 1.12, z - 0.2); woven(2.2, 0.16, 1.1, 1.25, z - 0.2); gilt(2.4, 1.5, 0.14, 1.25, z - 0.85); woven(2, 1.2, 0.05, 1.38, z - 0.76);
  for (const a of [-1, 1]) for (const b of [0, 1]) part(T.P, new THREE.CylinderGeometry(0.1, 0.15, 0.5, 7), gold, a * 1.05, 0.9, z + 0.35 - b * 1.1);
  for (const a of [-1, 1]) { part(T.P, new THREE.SphereGeometry(0.16, 8, 6), gold, a * 1.2, 2.85, z - 0.85); for (const b of [-1, 1]) T.stick(gold, [a * 1.95 * s, 0.6, z + b * 1.35 * s], [a * 1.95 * s, H, z + b * 1.35 * s], 0.055, 0.05, 7); }
  T.box(red, 4.4 * s, 0.12, 3.2 * s, 0, H, z); for (const b of [-1, 1]) T.hang(gold, 4.4 * s, 0.42, 0, H + 0.02, z + b * 1.6 * s, 0, 8);
  veil(T, 0, z, 4.6 * s, H + 0.12, 3.4 * s);
  for (let r = -3.2 * s; r <= 3.2 * s + 0.01; r += 1.1 * s) T.solids.push([r, z + 1.6 * s, 0.8 * s], [r, z - 1.4 * s, 0.8 * s]); T.solids.push([-3 * s, z, 0.8 * s], [3 * s, z, 0.8 * s]);
}
// what makes a hall a court: rows of painted pillars, the high seat, cloths on the walls, carpets, the mats and bolsters of the elders on
// both hands, lamps.  W: half its width; N, S: its back and front wall (z); X, Z: the columns and rows of pillars; aisle: half the carpet of the middle
// (in pieces, for a phone: scene_places.js steps)
export function* court(T, o) {
  const { W, N, S, H, X, Z, aisle = 1.72, lift = 0.045, lac = K.lac, a = C.red, b = C.blue, rug = K.brown, dye = K.dye, seats = 8.5 } = o, top = Math.min(4.5, H - 0.6), drop = Math.min(3.3, top - 1.05), mid = (N + S) / 2, len = S - N;
  const cloth = (c, x, z, ry) => T.open(() => { T.hang(c, 2.7, drop, x, top, z, ry, 3); T.hang(C.gold, 2.7, 0.24, x - Math.sin(ry) * Math.sign(x) * 0.02, top - drop + 0.1, z - Math.cos(ry) * Math.sign(z) * 0.02, ry, 3); });
  // (the carpets lie side by side, one height for all: `floor` tells everybody to stand on them; dark dyes, the lamps make a wide floor glare)
  const feet = Z.flatMap((z) => X.map((x) => [x, z, (o.r || 0.24) * 1.5]));
  // walls that are the town's own get the lime of a king's hall (o.lime: how high), but for the doors in the south and in the east with their posts of stone
  if (o.lime) {
    const hole = 1.88, over = 3.44, side = o.side, runs = [[-W, mid, len, PI / 2], [0, N, W * 2, 0], [-(W + hole) / 2, S, W - hole, PI], [(W + hole) / 2, S, W - hole, PI], [W, (N + side - hole) / 2, side - hole - N, -PI / 2], [W, (S + side + hole) / 2, S - side - hole, -PI / 2]];
    const wall = K.lime, foot = o.foot || C.red;
    for (const [x, z, l, ry] of runs) { lining(T, x, z, l, ry, 0.62, o.lime - 0.62, wall); lining(T, x, z, l, ry, 0, 0.62, foot); lining(T, x, z, l, ry, 0.62, 0.07, C.gold, 0.03); }
    lining(T, 0, S, hole * 2, PI, over, o.lime - over, wall); lining(T, W, side, hole * 2, -PI / 2, over, o.lime - over, wall);
  }
  yield; const front = N + (o.throneAt ?? 1.3) + 2.4 * (o.s ?? 1), run = S - 0.1 - front; const s1 = o.s ?? 1, zd = N + (o.throneAt ?? 1.3) + 2.7 * s1, xd = 3.5 * s1; T.lay(dye, aisle * 2, run, 0, front + run / 2, 0, lift, 2, o.bare ? [] : beside(-aisle, zd, aisle, zd, 0, 0.7));
  for (const k of [-1, 1]) { T.lay(C.gold, 0.12, run, k * (aisle + 0.06), front + run / 2, 0, lift, 2); { const a0 = k * (aisle + 0.12), b0 = k * (W - 0.2); T.floor(rug, Math.min(a0, b0), Math.max(a0, b0), N + 0.2, S - 0.2, lift, { dark: [k < 0, k > 0, 1, 1], feet, more: [...o.lamps.flatMap(([x, z]) => round(k * x, z, 0.5, 0.5, 9)), ...(o.bare || xd < aisle + 0.3 ? [] : [...beside(k * (aisle + 0.12), zd, k * xd, zd, 0, 0.7), ...beside(k * xd, N + 0.3, k * xd, zd, k * 0.7, 0)])], worn: (x, z) => Math.min(1, 0.75 * Math.exp(-(((Math.abs(x) - aisle) / 1.5) ** 2)) + 0.6 * Math.exp(-Math.hypot(x, S - z) / 4)) }); } }
  yield; T.open(() => { for (const z of Z) for (const x of X) { T.pillar(x, z, H, o.r || 0.24); const r = (o.r || 0.24) / 0.24; part(T.P, stuff(new THREE.CylinderGeometry(0.225 * r, 0.262 * r, H - 1.45, 10, 1, true), IS.WOOD, (a, b, c) => [b + x * 3 + z, Math.atan2(a, c) * 0.25 * r, b + H / 2]), lac, x, H / 2, z); } });
  yield; for (let i = 0, n = Math.round((W * 2 - 5.4) / 3.8); i <= n; i++) { const x = (i - n / 2) * 3.8, c = i % 2 ? b : a; if (Math.abs(x) > 3 && !(Math.abs(x - o.back) < 2.2)) cloth(c, x, N + 0.1, 0); if (!o.open && (!o.door || Math.abs(x) > 1.6 + o.door.w / 2)) cloth(c, x, S - 0.1, 0); }
  for (const k of [-1, 1]) for (let i = 0, n = Math.round((len - 6.2) / 3.8); i <= n; i++) { const z = mid + (i - n / 2) * 3.8; if (k < 0 || !(Math.abs(z - o.side) < 1.6)) cloth(i % 2 ? C.ochre : a, k * (W - 0.1), z, PI / 2); }          // (`side`: a door in the east wall)
  yield; if (!o.bare) T.open(() => throne(T, N + (o.throneAt ?? 1.3), { s: o.s ?? 1, H: Math.min(4.1, H - 0.9), red: o.high || a }));
  const sl = o.seatLen ?? 13, sm = o.seatMid ?? -1.6; if (sl > 1) for (const k of [-1, 1]) {
    const n = Math.round(sl / 2.6), at = Array.from({ length: n }, (_, i) => sm - sl / 2 + 1.3 + i * 2.6); T.lay(b, 2.4, sl, k * seats, sm, 0, lift + 0.009, 2, at.flatMap((z) => round(k * (seats + 0.9), z, 0.55, 1.0))); T.lay(C.gold, 0.11, sl, k * (seats - 1.2), sm, 0, lift + 0.014, 2);
    for (let i = 0; i < n; i++) part(T.P, pad(0.19, 0.9, 8), i % 2 ? C.ochre : a, k * (seats + 0.9), 0.2, at[i], PI / 2, 0, 0);
  }
  for (const [x, z, h, kind] of o.lamps) T.open(() => { for (const k of [-1, 1]) T.lamp(k * x, z, h, kind); });
}
// a hall of its own: the body of the room and the court in it
function hall(o) {
  const { w, d, H = 4.6 } = o, W = w / 2, D = d / 2;
  return {
    see: 170, keep: 230, solids: true, level: true, plan: { ...o, w, d }, crowd: { bodies: 4, tris: 420 }, floor: o.porch ? { x: 0, z: 1.5, w: w + 0.9, d: d + 3.8, ramp: 1.5 } : { x: 0, z: 0, w: w + 0.8, d: d + 0.8 }, open: (h) => h >= 6.5 && h < 21,
    make(T, state, g) { const s = this.pieces(T, state, g); while (!s.next().done); },
    // (in four pieces of work, one a picture, while he comes nearer: scene_places.js steps)
    * pieces(T, state, g) {
      if (o.raw && o.raw(T, state)) return; const R = { ...o, w, d, H }; shell(T, R); yield; const lamps = o.lamps || [[W * 0.42, -D + 2.6, 1.7, 'room'], [W * 0.42, D * 0.35, 1.5, 'room']];
      yield* court(T, { W, N: -D, S: D, H, X: [-W * 0.62, W * 0.62], Z: line(-D + 2.4, D - 2.4, o.gap || 4.6), lift: 0.012, aisle: 1.5, s: 0.74, throneAt: 2.3, seats: W * 0.62 - 1.7, seatLen: d - 9, seatMid: 0.6, r: 0.2, ...o, door: R.door, lamps });
      yield; if (o.more) { T.open(() => o.more(T, state, g)); yield; } paint(T, R, T.P.flames);
    },
    ...(o.people ? { people: o.people } : {}),
  };
}
// a room to live in: o.goods(T, W, D) furnishes it
function room(o) {
  return { see: 120, keep: 170, solids: true, level: true, plan: o, floor: { x: 0, z: 0, w: o.w + 0.8, d: o.d + 0.8 }, ...(o.people ? { people: o.people, crowd: { bodies: 3, tris: 420 }, open: o.when } : {}),
    make(T, state, g) { const s = this.pieces(T, state, g); while (!s.next().done); },
    * pieces(T, state, g) { const R = { H: 3.1, ...o }; shell(T, R); yield; T.open(() => o.goods(T, o.w / 2, o.d / 2, state, g)); yield; paint(T, R, T.P.flames); } };
}
// the queen's room: a canopied couch, cushions, a mirror of bronze on its stand, garlands, a chest, a vina, cloths on the walls
const queens = (T, W, D, c = C.red, c2 = K.plum) => {
  T.lay(c2, 5.6, 4.2, 0, -0.4, 0, 0.012, 3); T.lay(C.gold, 5.6, 0.12, 0, 1.76, 0, 0.018, 3); T.lay(C.gold, 5.6, 0.12, 0, -2.56, 0, 0.018, 3);
  couch(T, -W + 1.6, -D + 1.15, { w: 2.5, d: 1.5, c, canopy: c2 }); for (const [x, z, k] of [[W - 1.1, -D + 1, c], [W - 0.9, -D + 2.1, C.ochre], [0.9, -D + 0.75, C.ochre]]) { part(T.P, new THREE.SphereGeometry(0.34, 9, 5).scale(1, 0.42, 1), k, x, 0.16, z); T.solids.push([x, z, 0.4]); }
  for (const [x, k] of [[-0.3, c], [W - 1.15, c]]) { T.hang(k, 1.7, 1.75, x, 2.6, -D + 0.07, 0, 4); T.hang(C.gold, 1.7, 0.16, x, 0.9, -D + 0.09, 0, 4); } for (const k of [-1, 1]) T.hang(k > 0 ? c2 : c, 1.7, 1.7, k * (W - 0.07), 2.6, 0.6, PI / 2, 4);
  { const x = W - 0.7, z = 0.7; T.stick(C.wood, [x, 0, z], [x, 1.1, z], 0.05, 0.035, 6); part(T.P, new THREE.CylinderGeometry(0.33, 0.33, 0.04, 16), K.bronze, x, 1.42, z, 0, 0, PI / 2 - 0.12); part(T.P, new THREE.TorusGeometry(0.34, 0.035, 5, 16), C.gold, x, 1.42, z, 0, PI / 2, 0.0); T.solids.push([x, z, 0.35]); }
  T.thing('chest', W - 0.75, 2.2, PI / 2); T.thing('small', W - 0.75, 2.2, 0.4, 0.56); T.solids.push([W - 0.75, 2.2, 0.5]); T.thing('lute', -0.4, -D + 0.9, 0.9); for (const z of [1.9, 2.5]) T.thing('basket', -W + 0.6, z, 0, null, z > 2 ? C.ochre : 0xd8cbb0);
  for (let i = 0; i < 9; i++) part(T.P, new THREE.TorusGeometry(0.12, 0.035, 4, 9), i % 2 ? C.ochre : C.linen, -W + 0.3 + (i % 3) * 0.05, 1.9 - Math.floor(i / 3) * 0.22, -0.9 + (i % 3) * 0.42, 0, PI / 2, 0); T.lamp(W - 1.7, -D + 0.8, 1.3, 'room'); T.lamp(-W + 0.8, 0.6, 1.2, 'room');
};
// a house: a cot, a chest, pots on their stand, a mat and two seats in the middle's back, a mill stone, clothes on a line
const home = (T, W, D, { c = C.ochre, rug = C.mat, rich = 0, more = null } = {}) => {
  T.lay(rug, 3.4, 2.4, 0, -D + 2.1, 0, 0.012, 2); if (rich) { T.lay(C.gold, 3.4, 0.1, 0, -D + 3.24, 0, 0.018, 2); T.lay(C.gold, 3.4, 0.1, 0, -D + 0.96, 0, 0.018, 2); }
  couch(T, -W + 1.3, -D + 0.85, { w: 2, d: 1, c: rich ? c : C.linen, trim: rich ? C.gold : C.pale }); bolster(T, -0.5, -D + 0.55, 0.7, c, 0); if (rich) bolster(T, 0.9, -D + 0.55, 0.7, C.red, 0);
  T.hang(c, 1.5, 1.6, 0.2, 2.45, -D + 0.07, 0, 4); T.hang(rich ? C.gold : C.linen, 1.5, 0.16, 0.2, 0.92, -D + 0.09, 0, 4); T.thing('chest', W - 1.3, -D + 0.5); T.solids.push([W - 1.3, -D + 0.5, 0.5]);
  for (const [i, z] of [0.2, 0.95, 1.7].entries()) { pot(T, W - 0.5, z, 0.62, i === 1 ? C.dark : C.clay, 0.24); T.solids.push([W - 0.5, z, 0.42]); } T.box(C.wood, 0.7, 0.24, 2.4, W - 0.5, 0, 0.95);
  T.stick(C.straw, [-W + 0.35, 2.05, 0.2], [-W + 0.35, 2.05, 2.6], 0.018, 0.018, 4); for (const [z, k] of [[0.7, C.linen], [1.7, c]]) T.hang(k, 0.8, 0.9, -W + 0.36, 2.06, z, PI / 2, 3);
  T.thing('basket', -W + 0.6, 1.2); T.thing('sack', -W + 0.55, 1.9); T.lamp(W - 1.1, -D + 1.4, 1.15, 'room'); if (more) more(T, W, D);
};
// the king's kitchen: a row of hearths with great pots under the back wall, jars, baskets, a wall of wood, ladles, a low table to cut on
const kitchen = (T, W, D) => {
  for (const [i, x] of [-W + 2, -W + 4.6, -W + 7.2].entries()) {
    for (const k of [-1, 0, 1]) T.box(K.earth, 0.26, 0.42, 0.9, x + k * 0.55, 0, -D + 0.9); T.box(K.earth, 1.4, 0.42, 0.24, x, 0, -D + 0.42); for (let j = 0; j < 4; j++) T.stick(C.dark, [x - 0.3 + j * 0.2, 0.08, -D + 1.2], [x - 0.22 + j * 0.15, 0.14, -D + 0.6], 0.05, 0.05, 5);
    T.flame(x, 0.1, -D + 0.85, 0.42, i === 1 ? 'hearth' : 'torch'); pot(T, x, -D + 0.85, i === 1 ? 1.35 : 1.05, i === 1 ? K.bronze : 0x3a2e26, 0.42); block(T, x, -D + 0.8, 1.7, 1.0);
  }
  for (let i = 0; i < 5; i++) { T.stick(C.wood, [W - 2.7 + i * 0.28, 1.55, -D + 0.1], [W - 2.7 + i * 0.28, 2.3, -D + 0.1], 0.02, 0.018, 4); part(T.P, new THREE.SphereGeometry(0.1, 7, 4).scale(1, 0.6, 1), i % 2 ? K.bronze : C.dark, W - 2.7 + i * 0.28, 1.5, -D + 0.14); } T.stick(C.wood, [W - 2.95, 2.3, -D + 0.1], [W - 1.3, 2.3, -D + 0.1], 0.03, 0.03, 5);
  T.thing('logs', W - 0.8, -D + 1.1); T.thing('logs', W - 0.85, -D + 2.4, 0.1); T.thing('bundle', W - 0.8, -D + 3.4, 1.2); block(T, W - 0.8, -D + 1.8, 0.9, 3);
  T.box(C.pale, 2.4, 0.1, 1, W - 2, 0.42, D - 1.3); for (const a of [-1, 1]) T.box(C.wood, 0.14, 0.42, 0.8, W - 2 + a, 0, D - 1.3); block(T, W - 2, D - 1.3, 2.4, 1); for (let i = 0; i < 8; i++) part(T.P, new THREE.SphereGeometry(0.085, 6, 4), [0x7f9a3c, 0xc8792a, 0x6a3550][i % 3], W - 2.8 + i * 0.2, 0.58, D - 1.45 + 0.24 * (i % 2)); T.thing('small', W - 1.3, D - 1.2, 0.4, 0.52);
  for (const [z, c] of [[-0.6, C.straw], [0.1, 0xc9b27a], [0.8, 0x7f9a3c], [1.5, 0xa33a2c]]) T.thing('basket', -W + 0.5, z, z, null, c); for (const z of [2.2, 2.75]) T.thing('sack', -W + 0.5, z, z); block(T, -W + 0.5, 1, 0.9, 4); for (const [x, k] of [[W - 0.55, 0.9], [W - 0.6, 0.8]]) pot(T, x, k > 0.85 ? 0.1 : 1.0, k, C.clay); T.solids.push([W - 0.55, 0.5, 0.75]);
  T.lamp(-W + 0.8, D - 0.7, 1.35, 'room');
};
// courtiers on their mats on both hands, two attendants by the seat
const courtiers = (x, z0, n, D) => (T) => { for (const k of [-1, 1]) for (let i = 0; i < n; i++) T.watch(k * x, z0 + i * 2.1, 0, z0 + i * 1.2 + 1.5, 'sit'); for (const k of [-1, 1]) T.watch(k * 3.1, -D + 1.2, k * 2.2, 4, 'attend'); };

// (a function: the colours of scene_places.js are there only once that file has run, and it loads this one first)
export function rooms() {
const VIRATA = { a: C.ochre, b: K.green, dye: 0x7a4a22, foot: C.ochre }, INDRA = { a: C.blue, b: C.gold, dye: 0x1f3550, lac: 0x35507a, foot: C.blue, wall: 0xdcd8cc };
return {
  // Virata's court (ch12): the king of the Matsyas and his men; fields and cattle, so ochre and green
  virata_court: hall({ ...PLANS.virata_court, H: 4.5, ...VIRATA, finial: true, high: C.red, people: courtiers(7.4, -2.6, 3, 8.5) }),
  // the king's house at Hastinapura, where he and his sons receive (ch06 to ch18)
  kings_house: hall({ ...PLANS.kings_house, H: 4.2, a: C.red, b: C.blue, finial: true, seatLen: 5.2, seatMid: 1, lamps: [[4, -4.6, 1.6, 'room'], [4, 3.4, 1.4, 'room']], gap: 4.1 }),
  // the hall where the girls of Virata's house learn to dance, empty at night (ch12): a bare polished floor, drums, a vina, mirrors of bronze
  dance_hall: hall({ ...PLANS.dance_hall, H: 4.3, ...VIRATA, a: K.plum, foot: K.plum, bare: true, seatLen: 0, aisle: 4.4, dye: 0x7d4a2a, more(T) {
    for (const [x, r, c] of [[-3, 0.3, C.red], [-2.2, 0.22, C.ochre], [-3.6, 0.2, C.wood]]) { part(T.P, new THREE.CylinderGeometry(r * 0.8, r, r * 1.9, 11), C.wood, x, r * 0.95, -6); part(T.P, new THREE.CylinderGeometry(r * 0.81, r * 0.81, 0.03, 11), C.linen, x, r * 1.92, -6); part(T.P, new THREE.TorusGeometry(r * 0.92, 0.03, 4, 11), c, x, r * 1.3, -6, PI / 2); T.solids.push([x, -6, r + 0.15]); }
    couch(T, 1.6, -6.1, { w: 2.4, d: 1.1, c: K.plum }); T.thing('lute', -1.2, -6.1, 1.2); for (const x of [-7.6, 7.6]) T.thing('basket', x, 5.6, 0, null, C.ochre);
  } }),
  // Maya's hall at Indraprastha (ch07 to ch10): the floor of crystal like still water, the pool that looks like a floor, the painted door.
  // While it is built (ch07) the same walls stand with scaffolds and stone about.
  maya_hall: { ...hall({ ...PLANS.maya_hall, H: 6.2, ...INDRA, finial: true, roofH: 6.5, gap: 7, throneAt: 3.4, s: 0.9, seatLen: 0, aisle: 3.2, r: 0.26, lamps: [[8.6, -13, 2, 'room'], [8.6, -2, 1.8, 'room'], [8.6, 10, 1.8, 'room']], more: (T) => wonders(T), raw: (T, state) => state === 'raw' && (building(T, 17, 20, 6.2), true) }), see: 210, keep: 280,
    state: (g) => (g.def && g.def.id === 'ch07_timber_for_the_hall' ? 'raw' : g.progress.chapter >= 7 || (g.def && g.def.chapter >= 7) ? 'on' : null) },
  // the enclosure of the assembly at the Rajasuya (ch09) and the hall where the levy swears (ch10)
  sadas: hall({ ...PLANS.sadas, H: 4.2, a: C.red, b: C.ochre, foot: C.ochre, open: true, people: courtiers(7.4, -2.4, 3, 8) }),
  levy_hall: hall({ ...PLANS.levy_hall, H: 3.9, a: C.red, b: C.blue, bare: true, seatLen: 0, open: true, more(T) { T.arms(-6, -6, 0, 9); T.arms(6, -6, 0, 9); T.box(C.wood, 2.6, 0.5, 1, 0, 0, -5.4); T.box(C.red, 2.4, 0.08, 0.9, 0, 0.5, -5.4); block(T, 0, -5.4, 2.6, 1); T.thing('weapons', -7.9, 3); T.thing('bundle', 7.9, 3); } }),
  // rooms of women
  queens_room: room({ ...PLANS.queens_room, H: 3.2, foot: K.plum, floor: 0x7a4a32, win: [[1, -1.7]], goods: (T, W, D) => queens(T, W, D) }),
  sudeshna_room: room({ ...PLANS.sudeshna_room, H: 3.3, foot: C.ochre, floor: 0x7a4a32, win: [[1, -1.8]], goods: (T, W, D) => queens(T, W, D, K.green, C.ochre) }),
  women_hall: room({ ...PLANS.women_hall, H: 3, foot: C.ochre, goods(T, W, D) { for (let i = 0; i < 4; i++) { T.box(C.mat, 0.95, 0.05, 1.9, -W + 1 + i * 1.35, 0, -D + 1.1); bolster(T, -W + 1 + i * 1.35, -D + 0.4, 0.5, i % 2 ? C.red : C.ochre); } T.thing('chest', W - 0.8, -D + 0.6); T.thing('chest', W - 0.75, -D + 1.5, PI / 2); T.solids.push([W - 0.8, -D + 1, 0.8]);
    for (const [z, c] of [[0, C.linen], [1.1, C.red], [2.2, C.blue]]) T.hang(c, 0.9, 1.1, -W + 0.3, 2.3, z, PI / 2, 3); T.stick(C.straw, [-W + 0.3, 2.3, -0.6], [-W + 0.3, 2.3, 2.8], 0.02, 0.02, 4); pot(T, W - 0.6, 1.2, 0.8); pot(T, W - 0.6, 2, 0.7); T.solids.push([W - 0.6, 1.6, 0.8]); T.lamp(W - 1.7, -D + 0.6, 1.2, 'room'); } }),
  kings_room: room({ ...PLANS.kings_room, H: 3.4, foot: C.red, floor: 0x6b4030, win: [[-1, -2.2], [1, -1]], goods(T, W, D) { T.lay(K.dye, 5, 4.4, 0, -0.6, 0, 0.012, 3); T.lay(C.gold, 5, 0.12, 0, 1.66, 0, 0.018, 3); couch(T, 0, -D + 1.2, { w: 2.7, d: 1.7, c: C.red, canopy: C.red }); for (const x of [-3.6, 4.5]) { T.hang(C.blue, 1.7, 1.9, x, 2.8, -D + 0.07, 0, 4); T.hang(C.gold, 1.7, 0.18, x, 0.95, -D + 0.09, 0, 4); }
    T.box(C.wood, 0.9, 0.42, 0.9, -W + 0.9, 0, -0.4); T.box(C.ochre, 0.84, 0.1, 0.84, -W + 0.9, 0.42, -0.4); T.solids.push([-W + 0.9, -0.4, 0.62]); T.thing('chest', W - 0.75, 0.4, PI / 2); T.solids.push([W - 0.75, 0.4, 0.5]); pot(T, W - 0.55, 1.6, 0.6, C.gold); T.solids.push([W - 0.55, 1.6, 0.4]); T.lamp(-2.2, -D + 1.3, 1.4, 'room'); T.lamp(W - 1.2, -D + 2.2, 1.25, 'room'); } }),
  // houses
  house_vidura: room({ ...PLANS.house_vidura, foot: C.ochre, wall: 0xb8a688, win: [[-1, -1.3], [1, -1.4]], goods: (T, W, D) => home(T, W, D, { c: C.linen }) }),
  house_lodging: room({ ...PLANS.house_lodging, foot: C.blue, win: [[-1, -1.3], [1, -1.4]], goods: (T, W, D) => home(T, W, D, { c: C.blue, rug: K.brown }) }),
  house_karna: room({ ...PLANS.house_karna, foot: C.gold, win: [[-1, -1.3], [1, -1.4]], goods: (T, W, D) => home(T, W, D, { c: C.gold, rug: K.dye, rich: 1, more(Q) { Q.arms(-W + 0.5, 3, PI / 2, 5); } }) }),
  house_shakuni: room({ ...PLANS.house_shakuni, foot: K.plum, win: [[-1, -1.3], [1, -1.4]], goods: (T, W, D) => home(T, W, D, { c: K.green, rug: K.plum, rich: 1, more(Q) { Q.box(C.wood, 0.8, 0.26, 0.8, 1.9, 0, -D + 2); Q.thing('board', 1.9, -D + 2, 0.2, 0.24, C.pale); Q.solids.push([1.9, -D + 2, 0.6]); } }) }),
  // Kichaka's own house, by the palace of Virata (ch12): wine, soft seats, more gold than the king's
  house_kichaka: room({ ...PLANS.house_kichaka, H: 3.2, foot: C.red, win: [[-1, -1.3], [1, -1.4]], goods: (T, W, D) => home(T, W, D, { c: C.red, rug: K.dye, rich: 1, more(Q) { for (const [x, k] of [[0.2, C.gold], [0.65, C.clay], [1.05, C.clay]]) Q.thing('jar', x, -D + 2.9, 0, null, k); couch(Q, -W + 1.1, D - 1.4, { w: 1.8, d: 1, c: K.plum }); } }) }),
  royal_kitchen: room({ ...PLANS.royal_kitchen, H: 3.5, wall: 0xa08a70, foot: K.soot, floor: 0x6f5038, open: true, win: [[1, 0.9]], dim: 0.52, goods: (T, W, D) => kitchen(T, W, D) }),
};
}
// Maya's hall while it is built (ch07): the plinth and its floor, the first pillars, scaffolds on the east side, the back wall to the
// breast, stone and timber in heaps along the sides; the middle and the front stay open for the carts
function building(T, W, D, H) {
  const low = T.low ?? -0.3; T.box('plinth', W * 2 + 1.2, -low + 0.3, D * 2 + 1.2, 0, low - 0.32, 0, 0, 0, 0, 2); part(T.P, new THREE.PlaneGeometry(W * 2, D * 2, 12, 14).rotateX(-PI / 2).translate(0, 0.004, 0), 0x9a8468); forecourt(T, W * 2, D, low);
  // earth heaped against its sides, for the feet and the wheels (our own; the front has its steps)
  T.skirt = 1.5; const X = W + 0.5, B = -D - 0.4, F = D + 3.4, q = 1.6, n = 10;
  // [from, to along the edge of the floor, the way out, how much further the foot of the slope goes at either end]
  if (T.land) for (const [ax, az, bx, bz, nx, nz, ea, eb] of [[-X, B, -X, F, -1, 0, q, 0], [X, B, -X, B, 0, -1, q, q], [X, F, X, B, 1, 0, 0, q]]) {
    const g = new THREE.PlaneGeometry(1, 1, n, 1), p = g.attributes.position, len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
    for (let i = 0; i <= n; i++) { const k = i / n, a = len * k, b = a - ea * (1 - k) + eb * k, x = ax + dx * b + nx * q, z = az + dz * b + nz * q; p.setXYZ(i, ax + dx * a, 0.002, az + dz * a); p.setXYZ(n + 1 + i, x, T.land(x, z) - 0.04, z); }
    for (let i = 0; i < p.count; i++) g.attributes.normal.setXYZ(i, nx * 0.1, 0.995, nz * 0.1);          // (lit like the ground beside it: a low sun left the far side black)
    part(T.P, g, 0x8f7a5e, 0, 0, 0);
  }
  for (const [i, z] of [-17, -10, -3, 4].entries()) for (const k of [-1, 1]) { const h = i < 2 ? H - 0.6 : k > 0 ? 3.1 : 0; if (h) { T.stick('timber', [k * 10.5, 0, z], [k * 10.5, h, z], 0.27, 0.24, 8); T.box('stone', 0.9, 0.3, 0.9, k * 10.5, 0, z); T.solids.push([k * 10.5, z, 0.5]); } else T.box('stone', 0.9, 0.3, 0.9, k * 10.5, 0, z); }
  for (const z of [-17, -10]) T.box('timber', 22.4, 0.36, 0.36, 0, H - 0.6, z); for (const k of [-1, 1]) T.box('timber', 0.3, 0.3, 8, k * 10.5, H - 0.25, -13.5);
  for (const [x0, x1, h] of [[-17, -11.2, 1.7], [-8.8, 4, 1.15], [4, 17, 0.7]]) { T.box('stone', x1 - x0, h, 0.7, (x0 + x1) / 2, 0, -20); for (let x = x0 + 0.3; x < x1; x += 0.55) T.solids.push([x, -20, 0.5]); }
  // the scaffold: poles, two floors of planks, ropes, a ladder (never where the beam thieves run)
  for (const z of [-15, -11, -7, -3]) for (const x of [15, 16.6]) { T.stick(C.wood, [x, 0, z], [x, 5.2, z], 0.07, 0.055, 6); T.solids.push([x, z, 0.2]); } for (const y of [2.1, 4.1]) { T.box(C.pale, 1.5, 0.07, 12.8, 15.8, y, -9); for (const x of [15, 16.6]) T.stick(C.wood, [x, y - 0.08, -15.4], [x, y - 0.08, -2.6], 0.045, 0.045, 5); }
  for (const x of [14.5, 14.95]) T.stick(C.wood, [x - 0.5, 0, -1.6], [x + 0.2, 4.3, -2.7], 0.04, 0.035, 5); for (let i = 1; i < 10; i++) T.stick(C.wood, [14 + i * 0.07, i * 0.43, -1.6 - i * 0.11], [14.45 + i * 0.07, i * 0.43, -1.6 - i * 0.11], 0.025, 0.025, 4);
  // blocks of stone, squared timber, sand, water, a stone cutter's place
  for (let i = 0; i < 9; i++) { const x = -14.6 + (i % 3) * 1.25, z = -2 + Math.floor(i / 3) * 0.95; T.box(i % 2 ? 'stone' : K.lime, 1.1, 0.55, 0.8, x, i === 4 ? 0.55 : 0, z, 0.04 * (i % 4)); } block(T, -13.4, -1, 3.8, 3);
  for (let i = 0; i < 6; i++) T.box(C.pale, 0.34, 0.34, 6.4, -15.4 + (i % 4) * 0.42 + (i > 3 ? 0.2 : 0), i > 3 ? 0.35 : 0, 7 + 0.1 * i); block(T, -14.7, 7.2, 1.9, 6.4);
  T.thing('heap', -14, 13.2, 0, null, C.sand); T.thing('heap', -13.1, 13.7, 1, null, C.sand); T.thing('planks', 14.8, 9, 0.2); T.thing('coil', 14.6, 12); T.thing('jar', 13.4, 6.6); T.thing('jar', 13.9, 6.3); T.thing('logs', 14.8, 4.4, 0.3); for (const [x, z] of [[14.8, 9], [14.6, 12], [14.8, 4.4]]) T.solids.push([x, z, 0.9]);
  // the pit of the pool, still dry, and the pegs and cords of the crystal floor
  T.box('stone', 7, 0.14, 6, 12, 0, 1.2); part(T.P, new THREE.PlaneGeometry(6.2, 5.2).rotateX(-PI / 2), 0x5a4a38, 12, 0.15, 1.2); for (const [a, b, c, d] of [[-4.7, -9.7, 4.7, -9.7], [4.7, -9.7, 4.7, -2.3], [4.7, -2.3, -4.7, -2.3], [-4.7, -2.3, -4.7, -9.7]]) { T.stick(C.wood, [a, 0, b], [a, 0.35, b], 0.03, 0.02, 4); T.stick(C.linen, [a, 0.25, b], [c, 0.25, d], 0.012, 0.012, 3); }
}
// the wonders of Maya's hall, round the marks of the missions: the crystal floor (0, -6), the pool (12, 4), the painted door (-16, -10)
function wonders(T) {
  const tile = (c, w, d, x, z, y = 0.03) => part(T.P, new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), c, x, y, z);
  tile(C.gold, 9.4, 7.4, 0, -6, 0.02); for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) tile([0x5f8f9c, 0x74a3ad, 0x4f7f90][(i + j * 2) % 3], 1.44, 1.32, -3.75 + i * 1.5, -8.76 + j * 1.38, 0.028);
  T.box('stone', 7, 0.14, 6, 12, 0, 4); T.bins.add('water', new THREE.PlaneGeometry(6.2, 5.2).rotateX(-PI / 2), new THREE.Matrix4().makeTranslation(12, 0.16, 4)); for (const [x, z, r] of [[10.4, 2.6, 0.34], [13.2, 5.4, 0.4], [12.4, 2.9, 0.26], [11, 5.6, 0.3], [14, 3.2, 0.24]]) { part(T.P, new THREE.CircleGeometry(r, 9).rotateX(-PI / 2), K.green, x, 0.175, z); part(T.P, new THREE.ConeGeometry(0.13, 0.2, 7), r > 0.3 ? 0xd79aa8 : C.linen, x + 0.05, 0.27, z, PI); }
  T.box(C.wood, 0.1, 3, 1.9, -16.9, 0, -10); T.box(0x7a4a2a, 0.04, 2.7, 0.8, -16.83, 0.1, -10.42); T.box(0x7a4a2a, 0.04, 2.7, 0.8, -16.83, 0.1, -9.58); for (const z of [-10.12, -9.88]) part(T.P, new THREE.TorusGeometry(0.09, 0.02, 4, 10), C.gold, -16.78, 1.3, z, 0, PI / 2, 0);
}
