// The places of two last missions (docs/design/28-endings.md, package E12), standing only while their mission runs and changing with it:
//   (dice_hall)  "The Price of a Name": the old dice hall is Kanaka's house of ears: a wooden screen with three windows across it, his chair, the
//                knotted cords on the wall, the girls' mats.  Its floor, pillars and roof stay those of scene_places.js, which asks ears() here
//   gs_feast     "The Better Song": the golden seat in the hall, cushions and plates, gold on the floor; after the feast the same, empty
//   gs_sleeper   the old driver's sleeping place in the drivers' quarter: an awning, a mat, a post where his lute hangs
//   gs_pitch     his place in the market: a stone to sit on, a mat with a few cowries
// What each shows is read from the mission's stage and its flags (stateOf; preview/test_last_missions_e12.mjs reads it too).
// Metres round the place: x east, z south.  Each is one painted mesh and at most one of flames.
import * as THREE from 'three';
import { part } from './prop_plain.js';

const PI = Math.PI, on = (g, id) => !!(g.runner && g.runner.state !== 'idle' && g.def && g.def.id === id), rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const SONG = 'ch18_end_the_better_song', NAME = 'ch18_end_the_price_of_a_name';
const WOOD = 0x6b4a2c, DARK = 0x3a281a, GOLD = 0xd8a136, RED = 0x9c2f22, BLUE = 0x2f4a6b, LINEN = 0xd9ccb0, OCHRE = 0xb8792c, STRAW = 0xb99a5c, CLAY = 0x9a5b3a, BRASS = 0xb08a3c, CORD = [0x8a7350, 0x9c2f22, 0x2f4a6b, 0xb8792c];
const flagOf = (g, f) => (g.flags ? g.flags.get(f) : undefined), stageOf = (g) => (g.runner.ctx && (g.runner.ctx.stageId || (g.runner.ctx.stage && g.runner.ctx.stage.id))) || '';
export const MORNING = /^(the_cart_\w+|the_road_\w+|the_letter|the_lane|the_turn|quick_eyes|the_cup)$/;
// what each place shows now: null = it is not there
export const stateOf = {
  ears: (g) => { if (!on(g, NAME)) return null; const s = stageOf(g); return 'ears' + (MORNING.test(s) ? ' morning' : ''); },
  feast: (g) => { if (!on(g, SONG)) return null; const s = stageOf(g); return /^(the_empty_hall|the_second_line|the_silence)$/.test(s) ? 'empty' : 'full'; },
  sleeper: (g) => { if (!on(g, SONG)) return null; return flagOf(g, 'gs.way') === 'lute' ? 'bare' : /^(take_the_lute|the_boy_wakes)$/.test(stageOf(g)) ? 'lute' : 'day'; },
  pitch: (g) => (on(g, SONG) ? 'on' : null),
};

// ---------------------------------------------------------------- the house of ears
export const BAYS = [-5.25, 0, 5.25], SCREEN_Z = -3.6, WIN = { w: 0.5, lo: 1.18, hi: 1.92 }, SCREEN_H = 2.75;
// where the slats stand: [x, from, to] (the three windows are left open); the test reads it too
export function slats() { const out = []; for (let x = -7.28; x <= 7.29; x += 0.17) { const b = BAYS.some((c) => Math.abs(c - x) < WIN.w); if (b) out.push([x, 0, WIN.lo], [x, WIN.hi, SCREEN_H]); else out.push([x, 0, SCREEN_H]); } return out; }
export function ears(T, state) {
  const z = SCREEN_Z, y = (x) => T.y(x, z), bar = (x0, x1, h, w = 0.05, c = WOOD, d = 0.06) => T.box(c, x1 - x0, w, d, (x0 + x1) / 2, y(0) + h, z);
  T.open(() => {          // (see-through between lens and hero)
    for (const [x, a, b] of slats()) T.box(x % 0.34 < 0.1 ? 0x7a5734 : WOOD, 0.045, b - a, 0.03, x, y(x) + a, z);
    for (const h of [0.04, 0.55, 0.86, 2.3, SCREEN_H]) bar(-7.35, 7.35, h, h === SCREEN_H ? 0.12 : 0.045, h === SCREEN_H ? DARK : WOOD); for (const h of [1.5]) { let x = -7.35; for (const c of [...BAYS, 99]) { const e = Math.min(7.35, c - WIN.w); if (e > x) bar(x, e, h, 0.045); x = c + WIN.w; } }
    for (const c of BAYS) { for (const h of [WIN.lo - 0.04, WIN.hi]) bar(c - WIN.w - 0.06, c + WIN.w + 0.06, h, 0.075, GOLD, 0.1); for (const k of [-1, 1]) T.box(GOLD, 0.07, WIN.hi - WIN.lo + 0.1, 0.1, c + k * (WIN.w + 0.02), y(c) + WIN.lo - 0.02, z); }
    // cloths between the three places of the guests: none sees the others
    for (const x of [-3.5, 3.5]) { T.hang(x < 0 ? BLUE : RED, 3.2, 2.2, x, 2.5, -1.6, PI / 2, 3); T.stick(WOOD, [x, 2.5, -3.3], [x, 2.5, 0.5], 0.03, 0.03, 5); }
  });
  for (let x = -7.2; x <= 7.21; x += 0.4) T.solids.push([x, z, 0.24]);
  for (const c of BAYS) { T.lay(c ? BLUE : OCHRE, 2.0, 1.5, c, -1.7, 0, 0.03); T.lay(RED, 1.3, 0.8, c, -4.75, 0, 0.03); }
  T.open(() => { for (const c of BAYS) { T.lamp(c + 1.25, -2.6, 1.25, 'hand'); } T.lamp(-1.5, -9.9, 1.0, 'hand'); T.lamp(6.5, -5.0, 1.15, 'hand'); });
  // his chair on a low step: flat gold arms, a worn red seat, and the wall of cords behind it: one cord for every person he knew something about
  T.box('timber', 2.6, 0.16, 1.9, 0, T.y(0, -9.9) - 0.02, -9.95); const s = T.y(0, -9.9) + 0.14; T.box(DARK, 1.0, 0.34, 0.8, 0, s, -10.15); T.box(RED, 0.9, 0.08, 0.7, 0, s + 0.34, -10.15); T.box(DARK, 1.04, 1.0, 0.09, 0, s + 0.34, -10.58); T.box(RED, 0.8, 0.7, 0.05, 0, s + 0.46, -10.52); for (const k of [-1, 1]) { T.box(DARK, 0.1, 0.3, 0.8, k * 0.52, s + 0.34, -10.15); T.box(GOLD, 0.12, 0.04, 0.84, k * 0.52, s + 0.63, -10.15); } T.solids.push([0, -10.3, 0.6]);
  T.stick(DARK, [-6.9, 2.5, -11.1], [1.4, 2.5, -11.1], 0.035, 0.035, 6); for (let i = 0; i < 46; i++) { const x = -6.8 + i * 0.178, l = 0.5 + rnd(i * 3) * 1.15, c = CORD[Math.floor(rnd(i * 5) * 4)]; T.stick(c, [x, 2.5, -11.1], [x + 0.02, 2.5 - l, -11.08], 0.011, 0.011, 3); for (let k = 1; k < 2 + rnd(i * 7) * 3; k++) part(T.P, new THREE.OctahedronGeometry(0.03), c, x + 0.01, 2.5 - l * k / 5 - 0.1, -11.08); }
  // the girls' corner: three mats, a bundle on each, a shelf; a basin and cups by the east wall
  for (const [i, x] of [-6.2, -4.6, -3.0].entries()) { T.lay(STRAW, 0.95, 1.95, x, -9.2, 0, 0.03); T.lay([BLUE, OCHRE, RED][i], 0.85, 0.5, x, -8.5, 0, 0.045); part(T.P, new THREE.SphereGeometry(0.17, 8, 6).scale(1.2, 0.75, 1), [OCHRE, LINEN, BLUE][i], x + 0.1, T.y(x, -10.3) + 0.11, -10.32); }
  part(T.P, new THREE.CylinderGeometry(0.34, 0.24, 0.16, 14), BRASS, 5.4, T.y(5.4, -9.4) + 0.46, -9.4); part(T.P, new THREE.CylinderGeometry(0.3, 0.3, 0.02, 14), 0x35506a, 5.4, T.y(5.4, -9.4) + 0.535, -9.4); T.box('timber', 0.9, 0.38, 0.7, 5.4, T.y(5.4, -9.4), -9.4); for (let i = 0; i < 4; i++) part(T.P, new THREE.CylinderGeometry(0.05, 0.035, 0.09, 8), i % 2 ? CLAY : BRASS, 4.7 + 0.14 * i, T.y(4.9, -10.2) + 0.05, -10.2 + 0.05 * i); T.solids.push([5.4, -9.4, 0.5]);
  T.thing('jar', 6.5, -9.9); T.thing('jar', 6.6, -9.1); T.thing('chest', 3.9, -7.0, 1.2); T.box('timber', 1.2, 0.05, 0.5, 1.95, T.y(1.95, -8.6) + 0.02, -8.6, 0.05);          // (the loose board: everybody in this house knows it)
  if (/morning/.test(state)) T.P.flames.length = 0;
}

// ---------------------------------------------------------------- the feast
const cushion = (T, x, z, c, ry = 0) => { const y = T.y(x, z); part(T.P, new THREE.BoxGeometry(0.72, 0.13, 0.62), c, x, y + 0.08, z, 0, ry, 0); part(T.P, new THREE.CapsuleGeometry(0.09, 0.5, 3, 7).rotateZ(PI / 2), GOLD, x, y + 0.17, z + 0.28, 0, ry, 0); };
const plate = (T, x, z, full) => { const y = T.y(x, z); part(T.P, new THREE.CylinderGeometry(0.2, 0.16, 0.035, 12), BRASS, x, y + 0.03, z); part(T.P, new THREE.CylinderGeometry(0.045, 0.035, 0.1, 7), GOLD, x + 0.27, y + 0.05, z, full ? 0 : 1.5, 0, 0); if (full) part(T.P, new THREE.SphereGeometry(0.11, 7, 5).scale(1, 0.5, 1), 0xefe6cf, x, y + 0.05, z); };
export const SEAT = [0.35, -3.15], LORDS = [[-3.4, -0.6], [-3.4, 1.0], [-3.4, 2.6], [3.9, -0.6], [3.9, 1.0], [3.9, 2.6]];
function goldSeat(T) {
  const [x, z] = SEAT, y = T.y(x, z); T.box(GOLD, 1.3, 0.1, 1.0, x, y + 0.34, z); T.box(RED, 1.16, 0.1, 0.86, x, y + 0.44, z); for (const [a, b] of [[-0.55, -0.4], [0.55, -0.4], [-0.55, 0.4], [0.55, 0.4]]) part(T.P, new THREE.CylinderGeometry(0.075, 0.05, 0.36, 8), GOLD, x + a, y + 0.18, z + b);
  part(T.P, new THREE.BoxGeometry(1.3, 0.95, 0.09), GOLD, x, y + 1.0, z - 0.5, -0.1); part(T.P, new THREE.BoxGeometry(1.06, 0.7, 0.05), RED, x, y + 1.0, z - 0.43, -0.1); for (const s of [-1, 1]) { part(T.P, new THREE.SphereGeometry(0.1, 9, 7), GOLD, x + s * 0.62, y + 1.52, z - 0.56); part(T.P, new THREE.BoxGeometry(0.1, 0.1, 0.8), GOLD, x + s * 0.62, y + 0.78, z - 0.1); } part(T.P, new THREE.TorusGeometry(0.17, 0.035, 6, 18), GOLD, x, y + 1.58, z - 0.56); T.solids.push([x, z, 0.75]);
}

export const SETS_E12 = {
  gs_feast: {
    see: 60, keep: 80, solids: true, state: stateOf.feast,
    make(T, state) {
      goldSeat(T); T.lay(RED, 3.2, 6.4, 0.35, 0.8, 0, 0.03); T.lay(GOLD, 3.2, 0.14, 0.35, -2.3, 0, 0.042); T.lay(GOLD, 3.2, 0.14, 0.35, 3.9, 0, 0.042);
      LORDS.forEach(([x, z], i) => { cushion(T, x, z, [BLUE, OCHRE, RED][i % 3], PI / 2); plate(T, x + (x < 0 ? 0.85 : -0.85), z, state === 'full'); });
      T.open(() => { for (const [x, z] of [[-1.7, -3.4], [2.4, -3.4], [-1.7, 3.9], [2.4, 3.9]]) T.lamp(x, z, 1.35, state === 'full' || (x < 0 && z < 0) ? 'hand' : 'hand'); });
      for (let i = 0; i < (state === 'full' ? 40 : 90); i++) part(T.P, new THREE.BoxGeometry(0.05, 0.006, 0.035), i % 2 ? 0xd8405a : 0xe08a24, 0.35 + (rnd(i) - 0.5) * 5, T.y(0, 0) + 0.05, -2 + rnd(i + 50) * 6, 0, rnd(i * 3) * 6);
      if (state === 'empty') { T.P.flames.length = 1; for (let i = 0; i < 7; i++) part(T.P, new THREE.CylinderGeometry(0.075, 0.05, 0.11, 9), i % 2 ? GOLD : CLAY, 0.35 + (rnd(i + 90) - 0.5) * 6, T.y(0, 0) + 0.08, -1 + rnd(i + 70) * 5, 0, rnd(i) * 3, PI / 2 - 0.12); }
    },
  },
  gs_sleeper: {
    see: 70, keep: 95, solids: true, state: stateOf.sleeper,
    make(T, state) {
      T.awning(0, 0, 3.4, 2.6, 2.3, OCHRE, LINEN); T.lay(STRAW, 1.0, 2.0, -0.7, 0, 0, 0.03); T.lay(STRAW, 0.8, 1.4, 0.75, 0.1, 0, 0.03); T.thing('jar', 1.55, -0.9); T.thing('basket', -1.5, -1.0);
      const x = -0.1, z = -1.75, y = T.y(x, z); T.stick(WOOD, [x, y - 0.1, z], [x, y + 1.7, z], 0.05, 0.04, 6); T.stick(WOOD, [x - 0.18, y + 1.5, z], [x + 0.18, y + 1.56, z], 0.02, 0.02, 5); T.solids.push([x, z, 0.14]); if (state === 'bare') T.stick(LINEN, [x + 0.15, y + 1.54, z], [x + 0.17, y + 1.0, z], 0.008, 0.008, 3);
      T.wheel(2.1, -1.5, 0.9, 0.25); if (state === 'lute') T.lamp(1.9, 1.1, 0.5, 'hand');
    },
  },
  gs_pitch: { see: 60, keep: 80, solids: true, state: stateOf.pitch, make(T) { T.box('stone', 0.8, 0.42, 0.55, 0, T.y(0, -0.5) - 0.02, -0.5, 0.1); T.solids.push([0, -0.5, 0.42]); T.lay(OCHRE, 0.9, 0.6, 0, 0.55, 0.1, 0.03); for (let i = 0; i < 9; i++) part(T.P, new THREE.SphereGeometry(0.018, 5, 4), 0xefe6cf, -0.3 + rnd(i) * 0.6, T.y(0, 0.5) + 0.045, 0.35 + rnd(i + 9) * 0.35); } },
};
