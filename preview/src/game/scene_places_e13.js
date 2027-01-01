// The places of two last missions of Vasanti (docs/design/28-endings.md, package E13), standing only while their mission runs:
//   kh_court   "One Last Door": the women's court before three rooms that stand there anyway (the guest room, the maids' hall, the blind
//              queen's old room).  South of it a wall of lattice with five doors, each with a sign over it, and behind it the long corridor.
//              The leaves of the doors and the lamps beside them are last_missions_e13.js: they move and go out
//   nr_bank    "The Night of the River": the bank below the hermitage, mats, a fire, those who came with the king, sitting on the slope
//   nr_wall    the same: the front of Vidura's house, bare at first, at the end white with hundreds of names in red clay
// Metres round the place: x east, z south (nr_wall is turned: x north, z out of the house).
import * as THREE from 'three';
import { part } from './prop_plain.js';

const PI = Math.PI, rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const WOOD = 0x6b4a2c, DARK = 0x3f2a19, GOLD = 0xc9973a, CLAY = 0x9a5b3a, LIME = 0xd9ccb2, RED = 0x9c2f22, BLUE = 0x2f4a6e, LINEN = 0xe6dcc4, OCHRE = 0xb8862f, LEAF = 0x4c6a34, STONE = 0x8d8574, INK = 0x8a2f1c;
export const KEYS_ID = 'ch18_end_one_last_door', NAMES_ID = 'ch18_end_the_night_of_the_river';
const on = (g, id) => !!(g.runner && g.runner.state !== 'idle' && g.def && g.def.id === id), stageOf = (g) => (g.runner && g.runner.ctx && (g.runner.ctx.stageId || (g.runner.ctx.stage && g.runner.ctx.stage.id))) || '', flagOf = (g, f) => (g.flags ? g.flags.get(f) : undefined);
// the doors of the lattice wall, from west to east: where (x in the court), the sign over each
export const DOORS = [-21.5, -10.5, 0.5, 11.5, 21.5], SIGNS = ['lotus', 'fish', 'moon', 'sun', 'leaf'], WALL_Z = 6.4, BACK_Z = 10.2, LEAF_W = 1.5, WEST = -25.5, EAST = 26, NORTH = -10.9;
export const BANK = /^(the_bank|the_lamps)$/, DAWN = /^(the_calling|the_deep_water|the_last_light)$/, HOUSE = /^(the_empty_house|the_wall)$/;
export const stateOf = {
  court(g) { if (!on(g, KEYS_ID)) return null; return stageOf(g) === 'the_round' ? 'late' : 'on'; },
  bank(g) { if (!on(g, NAMES_ID)) return null; const s = stageOf(g); return HOUSE.test(s) ? null : DAWN.test(s) ? 'dawn' : BANK.test(s) ? 'dusk' : 'night'; },
  wall(g) { if (!on(g, NAMES_ID)) return null; const s = stageOf(g); return s === 'the_empty_house' ? 'bare' : s === 'the_wall' ? 'names' + (flagOf(g, 'river.hand') ? ' one hand' : flagOf(g, 'river.wrote') ? ' one' : '') : null; },
};

// the sign of a door, made of small flat pieces: the middle at (x, y, z), it looks to the court (-z)
function sign(T, k, x, y, z) {
  const P = T.P, put = (g, c, dx = 0, dy = 0, rz = 0) => part(P, g, c, x + dx, y + dy, z, 0, 0, rz); part(P, new THREE.CylinderGeometry(0.36, 0.36, 0.06, 20).rotateX(PI / 2), DARK, x, y, z + 0.05); part(P, new THREE.TorusGeometry(0.36, 0.03, 5, 22), GOLD, x, y, z + 0.01);
  if (k === 'lotus') { for (let i = -2; i <= 2; i++) put(new THREE.SphereGeometry(0.085, 7, 5).scale(0.62, 1.9, 0.4).translate(0, 0.13, 0), i % 2 ? 0xd98a94 : 0xf0bcc0, 0, -0.1, -i * 0.5); put(new THREE.SphereGeometry(0.06, 7, 5).scale(1.6, 0.7, 0.5), LEAF, 0, -0.14); }
  if (k === 'fish') { put(new THREE.SphereGeometry(0.15, 10, 6).scale(1.35, 0.72, 0.3), 0x9fb8c4, 0.03); put(new THREE.ConeGeometry(0.12, 0.17, 3).scale(1, 1, 0.3), 0x9fb8c4, -0.2, 0, -PI / 2); put(new THREE.SphereGeometry(0.022, 6, 4), DARK, 0.14, 0.03); }
  if (k === 'moon') { const s = new THREE.Shape(); s.absarc(0, 0, 0.24, 0.6, PI * 2 - 0.6, false); s.absarc(0.12, 0, 0.165, PI * 2 - 0.95, 0.95, true); put(new THREE.ShapeGeometry(s, 10).rotateY(PI), 0xf2ead2, 0.02); }
  if (k === 'sun') { put(new THREE.SphereGeometry(0.12, 10, 6).scale(1, 1, 0.35), 0xf0b43a); for (let i = 0; i < 8; i++) put(new THREE.ConeGeometry(0.035, 0.11, 4).scale(1, 1, 0.4).translate(0, 0.2, 0), 0xf0b43a, 0, 0, i * PI / 4); }
  if (k === 'leaf') { put(new THREE.SphereGeometry(0.15, 9, 6).scale(0.8, 1.15, 0.3), 0x7f9c4a, 0, 0.02); put(new THREE.ConeGeometry(0.06, 0.16, 4).scale(1, 1, 0.4), 0x7f9c4a, 0, -0.2, PI); put(new THREE.BoxGeometry(0.018, 0.34, 0.1), DARK, 0, 0.0); }
}
// the screen between a and b: a low wall, upright and level slats, a rail
function screen(T, a, b) {
  const L = b - a, y = T.y((a + b) / 2, WALL_Z), H = 2.35; T.box('mud', L, 0.9, 0.3, (a + b) / 2, y - 0.3, WALL_Z); for (let x = a + 0.3; x < b; x += 0.5) T.solids.push([x, WALL_Z, 0.3]);
  for (let i = 1, n = Math.round(L / 0.3); i < n; i++) T.box(WOOD, 0.05, H - 0.7, 0.05, a + L * i / n, y + 0.6, WALL_Z); for (const h of [0.6, 0.95, 1.3, 1.65, 2.0]) T.box(h === 0.6 ? GOLD : 0x7a5836, L, 0.05, 0.065, (a + b) / 2, y + h, WALL_Z); T.box('timber', L, 0.16, 0.22, (a + b) / 2, y + H - 0.08, WALL_Z);
}
// clothes on a line, from (x0, z) to (x1, z): who walks behind them is not seen
function washing(T, x0, x1, z, C) { const y = T.y((x0 + x1) / 2, z), L = x1 - x0, n = C.length; for (const x of [x0, x1]) { T.stick(WOOD, [x, y - 0.1, z], [x, y + 2.05, z], 0.05, 0.04, 6); T.solids.push([x, z, 0.16]); } T.open(() => { T.stick(0xb99a62, [x0, y + 1.98, z], [x1, y + 1.98, z], 0.014, 0.014, 4); C.forEach((c, i) => T.hang(c, L / n - 0.12, 1.62, x0 + L * (i + 0.5) / n, y + 1.97, z, 0, 4)); }); for (let x = x0 + 0.5; x < x1; x += 0.6) T.solids.push([x, z, 0.14]); }

const cushion = (T, x, z, c, r = 0.42) => part(T.P, new THREE.SphereGeometry(r, 14, 6).scale(1, 0.24, 1), c, x, T.y(x, z) + 0.08, z);
// a name on the wall: a line over it and a few strokes under it (signs of our own, not letters somebody could read wrong)
function name(T, x, y, w, h, c, s) { const q = (a, b, u, v, r = 0) => part(T.P, new THREE.PlaneGeometry(u, v), c, a, b, 0.012, 0, 0, r); q(x, y, w, h * 0.13); const n = Math.max(2, Math.round(w / (h * 0.62))); for (let i = 0; i < n; i++) { const a = x - w / 2 + (i + 0.5) * w / n, k = rnd(s * 7 + i); q(a, y - h * 0.42, h * 0.12, h * 0.8); if (k > 0.25) q(a + h * 0.16, y - h * (k > 0.6 ? 0.3 : 0.55), h * 0.3, h * 0.11, k * 1.4 - 0.7); if (k < 0.4) q(a - h * 0.13, y - h * 0.68, h * 0.24, h * 0.11, 0.6); } }

export const SETS_E13 = {
  kh_court: {
    see: 130, keep: 170, state: stateOf.court,
    make(T, state) {
      const y = (x, z) => T.y(x, z), W = (a, b, c, d, h = 2.9) => T.wall(a, b, c, d, h, 0.36);
      T.floor(0x94826a, WEST + 0.2, EAST - 0.2, NORTH + 0.3, WALL_Z, 0.03, { dark: [1, 1, 1, 1], worn: (x, z) => Math.min(1, 0.8 * Math.exp(-(((z - 3.4) / 1.5) ** 2)) + 0.6 * Math.exp(-(((z + 7.6) / 1.4) ** 2))) }); T.floor(0x7d6a54, WEST + 0.2, EAST - 0.2, WALL_Z + 0.16, BACK_Z - 0.16, 0.03, { worn: (x, z) => 0.8 * Math.exp(-(((z - 8.2) / 0.7) ** 2)) });
      // the walls between the three rooms, round the court and behind the corridor; in the west the garden door
      W(WEST, NORTH, -23.3, NORTH); W(-11.5, NORTH, -5.5, NORTH); W(6.5, NORTH, 11.6, NORTH); W(23.3, NORTH + 0.6, EAST, NORTH + 0.6); W(WEST, NORTH, WEST, 7.2); W(WEST, 9.2, WEST, BACK_Z); W(EAST, NORTH + 0.6, EAST, BACK_Z); W(WEST, BACK_Z, EAST, BACK_Z, 2.9);
      for (const z of [7.25, 9.15]) T.box('timber', 0.5, 2.5, 0.16, WEST, y(WEST, z) - 0.1, z); T.box('timber', 0.5, 0.2, 2.2, WEST, y(WEST, 8.2) + 2.3, 8.2); T.box('mud', 0.36, 0.45, 2.1, WEST, y(WEST, 8.2) + 2.5, 8.2); for (const z of [7.6, 8.2, 8.8]) T.solids.push([WEST, z, 0.34]);
      // the doors in the backs of the rooms are shut and barred
      for (const [x, z] of [[-14.9, -20.7], [-2.5, -20.2], [20.1, -19.7]]) { const h = y(x, z); T.box(DARK, 1.62, 2.3, 0.1, x, h, z); for (const k of [0.6, 1.6]) T.box(WOOD, 1.7, 0.16, 0.2, x, h + k, z); for (const k of [-0.6, 0, 0.6]) T.solids.push([x + k, z, 0.34]); }
      // the lattice wall, its doors with their posts and signs
      const cut = [WEST, ...DOORS.flatMap((x) => [x - LEAF_W / 2 - 0.1, x + LEAF_W / 2 + 0.1]), EAST]; for (let i = 0; i < cut.length; i += 2) screen(T, cut[i], cut[i + 1]);
      DOORS.forEach((x, i) => { const h = y(x, WALL_Z); for (const k of [-1, 1]) T.box('timber', 0.18, 2.55, 0.3, x + k * (LEAF_W / 2 + 0.1), h - 0.1, WALL_Z); T.box('timber', LEAF_W + 0.6, 0.18, 0.32, x, h + 2.2, WALL_Z); T.box(RED, LEAF_W + 0.3, 0.86, 0.1, x, h + 2.36, WALL_Z); sign(T, SIGNS[i], x, h + 2.8, WALL_Z - 0.1); for (const q of [0.3, 0.72]) T.box(0x8a6440, LEAF_W, 0.06, 0.06, x, h + q, WALL_Z + 0.04); for (const k of [-0.5, 0, 0.5]) { T.box(0x8a6440, 0.045, 0.72, 0.045, x + k, h, WALL_Z + 0.04); T.solids.push([x + k, WALL_Z, 0.32]); }          // (low bars in each door: the child of the house must not run out)
        // the stand of the lamp beside it (its flame: last_missions_e13.js)
        const a = x + 1.35, b = WALL_Z - 0.55, q = y(a, b); part(T.P, new THREE.CylinderGeometry(0.14, 0.19, 0.09, 9), DARK, a, q + 0.045, b); part(T.P, new THREE.CylinderGeometry(0.028, 0.04, 1.5, 6), WOOD, a, q + 0.75, b); part(T.P, new THREE.CylinderGeometry(0.14, 0.05, 0.08, 9), CLAY, a, q + 1.5, b); T.solids.push([a, b, 0.16]); });
      for (let x = WEST + 3.2; x < EAST; x += 5.5) T.box('timber', 0.16, 0.16, BACK_Z - WALL_Z + 0.3, x, y(x, 8.3) + 2.5, 8.3);
      // the court: the tulsi on its altar, the well, a cold hearth, two lines of washing, jars, a bench, a basket of flowers
      { const x = 9.5, z = -0.6, h = y(x, z); T.box('stone', 1.5, 0.35, 1.5, x, h, z); T.box(LIME, 0.9, 0.75, 0.9, x, h + 0.35, z); T.box(RED, 0.94, 0.12, 0.94, x, h + 0.9, z); for (let i = 0; i < 14; i++) part(T.P, new THREE.IcosahedronGeometry(0.16 + 0.07 * rnd(i), 0), i % 3 ? LEAF : 0x6a8a48, x + (rnd(i * 3) - 0.5) * 0.5, h + 1.25 + rnd(i * 5) * 0.6, z + (rnd(i * 7) - 0.5) * 0.5); T.solids.push([x, z, 0.95]); }
      T.thing('well', -10.9, -4.6); T.solids.push([-10.9, -4.6, 1.15]);
      { const x = 7.1, z = -9.5, h = y(x, z); for (const k of [-1, 0, 1]) T.box(CLAY, 0.24, 0.4, 0.8, x + k * 0.6, h, z); T.box(CLAY, 1.44, 0.4, 0.2, x, h, z - 0.35); part(T.P, new THREE.SphereGeometry(0.34, 10, 6).scale(1, 0.25, 1), 0x6f6a64, x - 0.3, h + 0.04, z + 0.15); part(T.P, new THREE.SphereGeometry(0.34, 10, 6).scale(1, 0.25, 1), 0x6f6a64, x + 0.3, h + 0.04, z + 0.15); part(T.P, new THREE.LatheGeometry([[0, 0], [0.22, 0.02], [0.38, 0.3], [0.33, 0.5], [0.2, 0.6], [0.26, 0.68]].map(([r, q]) => new THREE.Vector2(r, q)), 11), DARK, x + 0.3, h + 0.4, z); T.solids.push([x - 0.4, z, 0.5], [x + 0.4, z, 0.5]); T.thing('logs', x + 1.7, z - 0.2, 0.2); T.solids.push([x + 1.7, z - 0.2, 0.5]); }
      washing(T, 3.6, 10.2, -4.6, [LINEN, RED, LINEN, OCHRE]); washing(T, -19.4, -13.6, -4.6, [OCHRE, LINEN, BLUE, LINEN]);
      for (const [x, z] of [[-24.4, -8.6], [-24.5, -7.6], [-24.3, -6.5], [24.9, -7.4], [25, -6.4]]) { T.thing('jar', x, z, x); T.solids.push([x, z, 0.45]); } T.box(WOOD, 2.6, 0.1, 0.5, -8.5, y(-8.5, -10.2) + 0.42, -10.2); for (const k of [-1, 1]) T.box(WOOD, 0.1, 0.42, 0.44, -8.5 + k * 1.1, y(-8.5, -10.2), -10.2); T.solids.push([-9.3, -10.2, 0.4], [-8.5, -10.2, 0.4], [-7.7, -10.2, 0.4]);
      { const x = -23.2, z = 3.5, h = y(x, z); part(T.P, new THREE.CylinderGeometry(0.44, 0.32, 0.34, 14), 0xb0894c, x, h + 0.17, z); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.36 * Math.sqrt(i / 26); part(T.P, new THREE.IcosahedronGeometry(0.06, 0), i % 3 ? 0xf6f0e0 : 0xe59a30, x + Math.cos(a) * r, h + 0.36 + 0.05 * rnd(i), z + Math.sin(a) * r); } T.solids.push([x, z, 0.5]); }
      if (state !== 'late') { T.lamp(-15, -9.4, 1.5, 'torch'); T.lamp(3, -9.4, 1.5, 'torch'); T.lamp(19.8, -8.9, 1.5, 'torch'); }
    },
  },
  nr_bank: {
    see: 170, keep: 220, state: stateOf.bank,
    make(T, state) {
      // mats for those who sit, two low seats for the old king and his queen, the sage's place by the water
      for (const [x, z, w, d, c, r] of [[5.6, -5.4, 2.6, 2.2, 0xb89a5e, 0.3], [4.6, -8.8, 1.6, 1.4, 0xa88a50, 0.1], [0.6, 11, 3.6, 2, 0xb89a5e, 0.5], [7.4, 9.6, 2, 1.5, 0xa88a50, -0.2], [-3.4, 1.4, 1.5, 1.2, 0xb0a04e, 0]]) T.lay(c, w, d, x, z, r, 0.03, 0.6); cushion(T, 6.2, -5.7, LINEN); cushion(T, 7.4, -7.3, LINEN); T.fire(10.5, 1.5, state === 'dawn' ? 0.3 : 0.6, 'hearth');
      for (const [n, x, z] of [['jar', 12, 2.6], ['jar', 12.6, 1.9], ['basket', 9.2, 3.4], ['bundle', 11.8, -0.2], ['logs', 8.8, -0.6]]) { T.thing(n, x, z, x); T.solids.push([x, z, 0.4]); }
      // a flat stone for each lamp at the edge of the water (the flames: last_missions_e13.js)
      for (const [x, z] of LAMPS) { const h = T.y(x, z); part(T.P, new THREE.CylinderGeometry(0.3, 0.36, 0.3, 9), STONE, x, h + 0.02, z); part(T.P, new THREE.CylinderGeometry(0.13, 0.05, 0.07, 9), CLAY, x, h + 0.2, z); }
    },
    // those who came with the blind king: they sit on the slope and look at the water, all of them one draw
    people(T, state) { const dawn = state === 'dawn'; for (let i = 0; i < 20; i++) { const x = 13 + (i % 4) * 1.9 + rnd(i) * 0.8, z = -15 + Math.floor(i / 4) * 5.4 + (i % 4) * 0.9 + rnd(i * 3) * 1.6; if (Math.hypot(x - 10.5, z - 1.5) < 2.4) continue; T.watch(x, z, x - 9, z + (rnd(i * 5) - 0.5) * 5, dawn || i % 5 === 4 ? 'idle' : 'sit'); } },
    crowd: { bodies: 5, tris: 420, turns: true }, seen: 110,
  },
  nr_wall: {
    see: 90, keep: 120, state: stateOf.wall,
    make(T, state) {
      const full = /names/.test(state), top = 2.5; for (const k of [-1, 1]) { const g = new THREE.BoxGeometry(3.3, top - 0.1, 0.05); part(T.P, g, full ? 0xf1ebdb : 0xcdbf9f, k * 3.45, top / 2 + 0.2, -0.03); T.box(full ? RED : 0x8a6a44, 3.34, 0.09, 0.07, k * 3.45, top + 0.18, 0); }
      // mats before the door, jars, a line of clothes: somebody lives here again
      T.lay(0xb89a5e, 2.4, 1.3, 0, 1.3, 0, 0.03, 0.8); if (!full) { T.thing('hay', 4.1, 1.2, 0.4); T.solids.push([4.1, 1.2, 0.8]); return; }
      for (const [x, z, c] of [[5.6, 0.7, RED], [-5.6, 0.7, OCHRE]]) { part(T.P, new THREE.CylinderGeometry(0.3, 0.22, 0.42, 11), CLAY, x, T.y(x, z) + 0.21, z); for (let i = 0; i < 16; i++) part(T.P, new THREE.IcosahedronGeometry(0.09 + 0.05 * rnd(i), 0), i % 3 ? LEAF : c, x + (rnd(i * 3) - 0.5) * 0.55, T.y(x, z) + 0.5 + rnd(i * 5) * 0.5, z + (rnd(i * 7) - 0.5) * 0.55); T.solids.push([x, z, 0.4]); }
      washing(T, 3.6, 8.2, 6.4, [LINEN, OCHRE, LINEN]); T.lay(RED, 2.4, 1.6, 5.2, 3.4, 0.2, 0.03, 0.8);
      { const x = -2.1, z = 0.6; part(T.P, new THREE.CylinderGeometry(0.2, 0.14, 0.16, 11), CLAY, x, T.y(x, z) + 0.08, z); part(T.P, new THREE.CylinderGeometry(0.17, 0.17, 0.02, 11), INK, x, T.y(x, z) + 0.165, z); }
      // the names, row under row; the place at the height of her hand is left free for the one that is written now
      let n = 0; for (const k of [-1, 1]) for (let r = 0; r < 11; r++) { const y = 2.42 - r * 0.185; let x = k * 3.45 - 1.5; while (x < k * 3.45 + 1.4) { const w = 0.24 + 0.24 * rnd(n * 3 + 1); n++; if (x + w > k * 3.45 + 1.52) break; const mid = x + w / 2; x += w + 0.1; if (k < 0 && Math.abs(mid + 3.1) < 0.62 && y < 1.78 && y > 1.02) continue; name(T, mid, y, w, 0.12, n % 7 ? INK : 0xa5452c, n); } }
      if (/one/.test(state)) name(T, -3.1, 1.58, 0.9, 0.24, INK, 777);
      // a small hand in red clay beside them
      if (/hand/.test(state)) { const x = -2.84, y = 1.16, q = (a, b, g, r = 0) => part(T.P, g, 0xa83a22, x + a, y + b, 0.014, 0, 0, r); q(0, 0, new THREE.CircleGeometry(0.05, 12)); for (let i = 0; i < 4; i++) q(-0.036 + i * 0.024, 0.084 - Math.abs(i - 1.6) * 0.008, new THREE.CircleGeometry(0.0125, 7).scale(1, 3.4, 1), 0.16 - i * 0.1); q(0.062, 0.016, new THREE.CircleGeometry(0.0135, 7).scale(1, 2.8, 1), -0.8); }
    },
  },
};
// the lamps at the edge of the water (places nr_lamp_1 to 4, half a metre on toward the river)
export const LAMPS = [[-8.5, 14.2], [-8.1, 6.6], [-8.3, -2.4], [-9.1, -11.2]];
