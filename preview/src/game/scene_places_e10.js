// The places of two last missions (docs/design/28-endings.md, package E10), standing only while their mission runs and changing with it:
//   dr_gate    "Seven Tracks": his spear and his shield, leaning at the gate's post from the moment he laid them down
//   dr_shrine  a small stone under a peepal, a lamp bowl before it; the ring lies there, is gone, or lies under the stone
//   dr_grass   a field of tall grass, a lane pressed into it, and the great mace: lying, or set upright as a post
//   dr_spring  a spring under the cliff, its pool, an old tree with a hollow
//   dr_snow    the white valley: snow on the ground that goes out at its edges, stones with caps, the wide stone Yudhishthira sits on
//   dr_well    the last well and its hut
//   ld_yard    "One Last Deed": the king's old store-yard: mud walls with three ways in, the long store, the steward's porch, the scribes' fire
//   ld_drum    the drum of the watch on its earth step
//   ld_vets    the fire of the old soldiers
//   ld_gate    the bar and the torches of the river gate at night
//   ld_steps   the river steps with baskets, leaves and lamps
// What each shows is read from the mission's stage and its flags (stateOf; preview/test_last_missions_e10.mjs reads it too).
// Metres round the place: x east, z south.  Each is one painted mesh, at most one of flames and one of patches.
import * as THREE from 'three';
import { part } from './prop_plain.js';
import { RQ } from '../render/quality.js';

const PI = Math.PI, on = (g, id) => !!(g.runner && g.runner.state !== 'idle' && g.def && g.def.id === id), rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const SEVEN = 'ch18_end_seven_tracks', DEED = 'ch18_end_one_last_deed';
const WOOD = 0x6b4a2c, DARK = 0x3a281a, STONE = 0x8d8574, PALE = 0xa39a86, CLAY = 0x9a5b3a, GOLD = 0xd8a136, IRON = 0x4a4d52, RED = 0x9c2f22, LEAFY = 0xd9c48e, WHITE = 0xe9eff7, HIDE = 0x7a5a3a, GRASS = [0x8f9a48, 0xa8a457, 0x74823a];
const flagOf = (g, f) => (g.flags ? g.flags.get(f) : undefined), yes = (g, f) => { const v = flagOf(g, f); return v === true || v === 'true' || v === 1; }, stageOf = (g) => (g.runner.ctx && (g.runner.ctx.stageId || (g.runner.ctx.stage && g.runner.ctx.stage.id))) || '';
export const SNOWY = /^(the_white|the_silence|the_stone|the_hand|the_word|the_last_steps|the_well)$/, NIGHTLY = /^(three_friends|the_lamps|the_key|the_way_out|the_noise|the_walk|the_old_men|the_store|the_drive|the_wheel|the_pin|the_drive_on|the_gate|the_moon_road|the_river|the_own_names|the_last_leaf)$/;
// what each place shows now: null = it is not there
export const stateOf = {
  gate: (g) => (on(g, SEVEN) && /^(the_choice|the_dust|the_herd)$/.test(stageOf(g)) ? 'down' : null),
  shrine: (g) => { if (!on(g, SEVEN) || !/^(the_shrine|the_ring)$/.test(stageOf(g))) return null; const r = flagOf(g, 'dr.ring'); return 'shrine' + (!r ? ' ring' : r === 'place' ? ' under' : ''); },
  grass: (g) => { if (!on(g, SEVEN) || !/^(the_grass|the_mace|the_weight)$/.test(stageOf(g))) return null; const m = flagOf(g, 'dr.mace'); return m === 'place' ? 'standing' : m === 'keep' ? 'gone' : 'lying'; },
  spring: (g) => { if (!on(g, SEVEN) || !/^(the_spring|the_comb|the_tree)$/.test(stageOf(g))) return null; const c = flagOf(g, 'dr.comb'); return 'spring' + (!c ? ' comb' : c === 'place' ? ' hollow' : ''); },
  snow: (g) => (on(g, SEVEN) && SNOWY.test(stageOf(g)) ? 'snow' : null),
  well: (g) => (on(g, SEVEN) && SNOWY.test(stageOf(g)) ? 'well' : null),
  yard: (g) => { if (!on(g, DEED)) return null; const s = stageOf(g); return s === 'burnt_leaves' ? 'day' : /^(the_lamps|the_key|the_way_out|the_noise|the_walk|the_old_men|the_store)$/.test(s) ? 'night' + (s === 'the_store' ? ' open' : '') : null; },
  drum: (g) => (on(g, DEED) && /^(burnt_leaves|the_lamps|the_key|the_way_out|the_noise|the_walk|the_old_men|the_store)$/.test(stageOf(g)) ? 'drum' : null),
  vets: (g) => (on(g, DEED) && /^(the_noise|the_walk|the_old_men|the_store)$/.test(stageOf(g)) ? 'fire' : null),
  gateway: (g) => (on(g, DEED) && /^(the_drive_on|the_gate)$/.test(stageOf(g)) ? 'shut' : on(g, DEED) && stageOf(g) === 'the_moon_road' ? 'open' : null),
  steps: (g) => (on(g, DEED) && /^(the_moon_road|the_river|the_own_names|the_last_leaf)$/.test(stageOf(g)) ? 'steps' : null),
};

const torch = (T, x, z, h = 2.3, lit = true) => { const y = T.y(x, z); T.stick(WOOD, [x, y - 0.1, z], [x, y + h, z], 0.05, 0.04, 6); part(T.P, new THREE.CylinderGeometry(0.11, 0.07, 0.2, 7), DARK, x, y + h, z); if (lit) T.flame(x, y + h + 0.1, z, 0.42, 'fire'); T.solids.push([x, z, 0.16]); };
const rock = (T, x, z, r, c = STONE, cap = false) => { const y = T.y(x, z); part(T.P, new THREE.IcosahedronGeometry(r, 1).scale(1.2, 0.72, 1), c, x, y + r * 0.2, z, 0, x * 3, 0); if (cap) part(T.P, new THREE.SphereGeometry(r, 10, 5).scale(1.13, 0.44, 0.96), WHITE, x, y + r * 0.56, z, 0, x * 3, 0); T.solids.push([x, z, r * 1.05]); };
// a patch of the ground that goes out at a torn edge: snow, a pool's dark rim
const patch = (T, x, z, rx, rz, c, seen, step, lift, tone = null) => {
  const nx = Math.ceil(rx / step), nz = Math.ceil(rz / step), pos = [], ink = [], idx = [], W = nx * 2 + 1, C = new THREE.Color(c), sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = -nz; j <= nz; j++) for (let i = -nx; i <= nx; i++) { const a = x + i * step, b = z + j * step, q = Math.sin(a * 0.19 + b * 0.07) * Math.sin(b * 0.13 - a * 0.04) * 0.5 + Math.sin(a * 0.51 + b * 0.33) * 0.25, d = Math.hypot(i / nx, j / nz) + q * 0.1, l = (0.95 + 0.07 * rnd(i * 31 + j * 57)) * (tone ? tone(a, b) : 1); pos.push(a, T.y(a, b) + lift, b); ink.push(C.r * l, C.g * l, C.b * l, seen * (1 - sm(0.68, 0.98, d))); }
  for (let j = 0; j < nz * 2; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 4)); g.setIndex(idx); g.computeVertexNormals(); (T.P.soft = T.P.soft || []).push(g);
};
// the great mace: a ribbed head as large as a pot, a handle as long as a boy.  up: set upright in the earth, its head on top
function mace(T, x, z, up) {
  const m = new THREE.Matrix4(), y = T.y(x, z), P = []; part(P, new THREE.SphereGeometry(0.3, 14, 10), IRON, 0, 1.35, 0); for (let i = 0; i < 8; i++) part(P, new THREE.TorusGeometry(0.3, 0.028, 4, 16), GOLD, 0, 1.35, 0, 0, i * PI / 8, 0); part(P, new THREE.CylinderGeometry(0.075, 0.06, 1.25, 8), IRON, 0, 0.55, 0); part(P, new THREE.ConeGeometry(0.12, 0.26, 8), GOLD, 0, 1.75, 0); for (const h of [0.1, 0.45, 0.8]) part(P, new THREE.CylinderGeometry(0.095, 0.095, 0.06, 8), GOLD, 0, h, 0);
  m.compose(new THREE.Vector3(x, y + (up ? -0.12 : 0.25), z), new THREE.Quaternion().setFromEuler(up ? new THREE.Euler(0.04, 0, 0.05) : new THREE.Euler(0, 0.7, PI / 2 - 0.05, 'YXZ')), new THREE.Vector3(1, 1, 1)); for (const g of P) T.P.push(g.applyMatrix4(m)); T.solids.push([up ? x : x - 0.5, z, up ? 0.3 : 0.5]);
}
// a comb of ivory, a hand long
const comb = (T, x, y, z, ry = 0.4) => { part(T.P, new THREE.BoxGeometry(0.2, 0.018, 0.07), 0xf2e8d2, x, y, z, 0, ry, 0); for (let i = 0; i < 9; i++) part(T.P, new THREE.BoxGeometry(0.008, 0.014, 0.075), 0xf7f0de, x + Math.cos(ry) * (i - 4) * 0.021 + Math.sin(ry) * 0.07, y, z - Math.sin(ry) * (i - 4) * 0.021 + Math.cos(ry) * 0.07, 0, ry, 0); };
const ring = (T, x, y, z) => { part(T.P, new THREE.TorusGeometry(0.055, 0.019, 7, 16).rotateX(PI / 2 - 0.3), 0xf0c04a, x, y, z); };
// tall grass as wedges seen from both sides, thinner where people walked
function grass(T, n, r, lane) {
  const L = GRASS.map(() => []); for (let i = 0; i < n; i++) { const a = rnd(i * 3 + 1) * 2 * PI, d = r * Math.sqrt(rnd(i * 7 + 2)), x = Math.cos(a) * d, z = Math.sin(a) * d, o = lane(x, z); if (o < 0.75) continue; const h = (0.75 + 0.65 * rnd(i * 11)) * Math.min(1, 0.45 + o * 0.25) * (d > r * 0.85 ? 0.6 : 1), y = T.y(x, z) - 0.05, t = rnd(i * 5) * PI, c = Math.cos(t) * 0.05, s = Math.sin(t) * 0.05, lx = (rnd(i * 13) - 0.35) * 0.45, lz = (rnd(i * 17) - 0.5) * 0.35, A = [x - c, y, z - s], B = [x + c, y, z + s], E = [x + lx, y + h, z + lz]; L[i % 3].push(...A, ...B, ...E, ...B, ...A, ...E); }
  L.forEach((Q, k) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); g.computeVertexNormals(); const m = g.attributes.normal; for (let i = 0; i < m.count; i++) m.setXYZ(i, 0, 1, 0); part(T.P, g, GRASS[k], 0, 0, 0); });
}
// a basket of palm leaves with a sign on a board over it: what lies in it
export const SIGNS = { wheel: 0, comb: 0, spear: 0, crown: 1, umbrella: 1 };
function sign(T, kind, x, y, z) {
  part(T.P, new THREE.BoxGeometry(0.62, 0.5, 0.04), 0xe4d6b0, x, y, z); const F = z + 0.035, L = (a, b, c, d, w = 0.022, k = DARK) => T.stick(k, [x + a, y + b, F], [x + c, y + d, F], w, w, 5);
  if (kind === 'wheel') { part(T.P, new THREE.TorusGeometry(0.16, 0.022, 5, 20), DARK, x, y, F); for (let i = 0; i < 4; i++) { const a = i * PI / 4; L(-Math.cos(a) * 0.16, -Math.sin(a) * 0.16, Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0.013); } }
  if (kind === 'comb') { L(-0.2, 0.1, 0.2, 0.1, 0.03); for (let i = 0; i < 7; i++) L(-0.18 + i * 0.06, 0.1, -0.18 + i * 0.06, -0.14, 0.012); }
  if (kind === 'spear') { L(-0.2, -0.18, 0.12, 0.1); part(T.P, new THREE.ConeGeometry(0.055, 0.16, 5).rotateZ(-0.85), IRON, x + 0.17, y + 0.14, F); }
  if (kind === 'crown') { L(-0.17, -0.12, 0.17, -0.12, 0.035, GOLD); for (let i = 0; i < 3; i++) part(T.P, new THREE.ConeGeometry(0.06, 0.24, 5), GOLD, x - 0.12 + i * 0.12, y + 0.02, F); }
  if (kind === 'umbrella') { L(0, -0.18, 0, 0.12, 0.016, GOLD); part(T.P, new THREE.SphereGeometry(0.19, 12, 5, 0, 2 * PI, 0, PI / 2).scale(1, 0.7, 0.2), GOLD, x, y + 0.03, F); }
}
function leafBasket(T, x, z, kind, full = true) {
  const y = T.y(x, z); part(T.P, new THREE.CylinderGeometry(0.46, 0.36, 0.5, 12), 0xa07c48, x, y + 0.25, z); if (full) for (let i = 0; i < 16; i++) part(T.P, new THREE.BoxGeometry(0.6, 0.014, 0.07), i % 3 ? LEAFY : 0xc4ab72, x + (rnd(i) - 0.5) * 0.3, y + 0.5 + 0.03 * (i % 5), z + (rnd(i * 3) - 0.5) * 0.4, 0, rnd(i * 7) * PI, 0.1 * (rnd(i * 11) - 0.5));
  if (kind) { T.stick(WOOD, [x, y, z - 0.5], [x, y + 1.5, z - 0.5], 0.035, 0.03, 5); sign(T, kind, x, y + 1.55, z - 0.45); } T.solids.push([x, z, 0.5]);
}
const lampBowl = (T, x, y, z, h = 0.14) => { part(T.P, new THREE.SphereGeometry(0.1, 10, 5, 0, 2 * PI, PI / 2, PI / 2), CLAY, x, y + 0.08, z); T.flame(x, y + 0.07, z, h, 'torch'); };
// where the walls of the store-yard have their ways in, and where things stand in it (the node test and the places read it)
export const YARD = { w: 28, n: 24, s: 20, west: [-1.6, 1.6], gate: [4, 11], cart: [9.4, 15.6], store: [0, 18.6], porch: [21, -6], baskets: [[-9, 'crown'], [-5.4, 'wheel'], [-1.8, 'umbrella'], [1.8, 'comb'], [5.4, 'crown'], [9, 'spear']] };

export const SETS_E10 = {
  dr_gate: {
    see: 120, keep: 160, state: stateOf.gate,
    make(T) { const y = T.y(0, 0); T.stick(WOOD, [0, y - 0.1, 0], [0, y + 1.9, 0], 0.14, 0.12, 8); T.stick(0x8a6a44, [0.35, y, 0.5], [0.08, y + 2.5, 0.1], 0.024, 0.02, 6); part(T.P, new THREE.ConeGeometry(0.055, 0.32, 5), IRON, 0.06, y + 2.64, 0.08); part(T.P, new THREE.CylinderGeometry(0.44, 0.44, 0.05, 18).rotateX(PI / 2 - 0.28), HIDE, -0.42, y + 0.45, 0.3); part(T.P, new THREE.SphereGeometry(0.11, 8, 5), GOLD, -0.42, y + 0.47, 0.35); T.solids.push([0, 0.1, 0.5]); },
  },
  dr_shrine: {
    see: 150, keep: 190, state: stateOf.shrine,
    make(T, state) {
      const y = T.y(0, 0); T.box('stone', 2.6, 0.34, 2.2, 0, y - 0.1, -0.7); T.box(STONE, 1.3, 1.25, 0.9, 0, y + 0.24, -1.0); T.box(PALE, 1.6, 0.18, 1.15, 0, y + 1.49, -1.0); part(T.P, new THREE.ConeGeometry(0.72, 0.7, 4).rotateY(PI / 4), STONE, 0, y + 2.0, -1.0); part(T.P, new THREE.SphereGeometry(0.17, 8, 6).scale(1, 1.2, 0.8), 0xb5482c, 0, y + 0.75, -0.58); T.solids.push([0, -0.9, 1.15]);
      lampBowl(T, 0.62, y + 0.24, -0.1, 0.16); for (const [x, z, r] of [[-2.0, -1.4, 0.35], [2.2, -1.8, 0.5], [2.7, 0.6, 0.25]]) rock(T, x, z, r); T.stick(0xb5482c, [-0.62, y + 0.2, -0.3], [-0.62, y + 1.9, -0.3], 0.02, 0.016, 5);
      if (/ ring/.test(state)) ring(T, 0.2, y + 0.28, 0.12); if (/under/.test(state)) { part(T.P, new THREE.DodecahedronGeometry(0.14), PALE, 0.2, y + 0.33, 0.12); for (let i = 0; i < 6; i++) part(T.P, new THREE.IcosahedronGeometry(0.035, 0), i % 2 ? 0xe08a24 : 0xf2ead8, 0.2 + Math.cos(i) * 0.2, y + 0.27, 0.12 + Math.sin(i) * 0.16); }
      // dry leaves he sweeps away: they lie there till the lamp burns by the ring
      const H = T.y(-3, -3); T.stick(0x5a4430, [-3.1, H - 0.2, -3.2], [-2.7, H + 5.2, -3.4], 0.42, 0.2, 9); for (const [x, h, z, r] of [[-2.7, 6.1, -3.4, 2.4], [-4.5, 5.3, -3.0, 1.6], [-1.1, 5.4, -3.9, 1.7], [-2.9, 5.6, -5.0, 1.6]]) part(T.P, new THREE.IcosahedronGeometry(r, 1).scale(1, 0.72, 1), r > 2 ? 0x55692f : 0x647a38, x, H + h, z); T.solids.push([-3.0, -3.3, 0.55]);
    },
  },
  dr_grass: {
    see: 150, keep: 200, state: stateOf.grass,
    make(T, state) {
      const lane = (x, z) => Math.min(Math.abs(x + 1.5 * Math.sin(z * 0.16)), Math.hypot((x - 9) / 1.7, (z + 3) / 1.7) + (state === 'lying' ? 0 : 0), Math.abs(z + 3 - (x - 1) * 0.02) + (x < 0 || x > 9 ? 9 : 0)); grass(T, RQ.phone ? 2600 : 4600, 27, lane);
      if (state !== 'gone') mace(T, 9, -3, state === 'standing'); else part(T.P, new THREE.CylinderGeometry(0.5, 0.42, 0.03, 12).scale(1.3, 1, 0.8), 0x4a3420, 9, T.y(9, -3) + 0.03, -3); if (state === 'standing') for (let i = 0; i < 9; i++) { const a = i * 0.7; part(T.P, new THREE.DodecahedronGeometry(0.17), STONE, 9 + Math.cos(a) * 0.45, T.y(9, -3) + 0.08, -3 + Math.sin(a) * 0.45, a, a); }
    },
  },
  dr_spring: {
    see: 150, keep: 190, state: stateOf.spring,
    make(T, state) {
      patch(T, 0, 0, 4.4, 3.6, 0x2a241c, 0.75, 0.55, 0.03); const y = Math.max(T.y(0, 0), T.y(1.3, 0), T.y(-1.3, 0), T.y(0, 1)) + 0.1; part(T.P, new THREE.CylinderGeometry(1.7, 1.5, 0.05, 20).scale(1.15, 1, 0.85), 0x3f6672, 0, y, 0);
      for (let i = 0; i < 13; i++) { const a = i / 13 * 2 * PI; if (i === 10 || i === 9) continue; rock(T, Math.cos(a) * 2.2, Math.sin(a) * 1.7, 0.3 + 0.16 * rnd(i), i % 2 ? STONE : 0x6f7263); } for (const [x, z, r] of [[-1.6, -3.2, 1.2], [0.6, -3.6, 1.6], [2.8, -3.0, 1.1]]) rock(T, x, z, r, 0x75776a); part(T.P, new THREE.CylinderGeometry(0.1, 0.16, 1.5, 7).rotateX(0.35), 0xa9c4cc, 0.2, y + 0.65, -1.9);
      // the old tree with the hollow
      const h = T.y(4.6, 0.4); T.stick(0x54402c, [4.6, h - 0.3, 0.4], [4.2, h + 3.4, 0.2], 0.62, 0.34, 9); T.stick(0x54402c, [4.3, h + 2.8, 0.2], [2.7, h + 5.0, -0.6], 0.24, 0.1, 6); T.stick(0x54402c, [4.3, h + 3.0, 0.2], [6.0, h + 5.2, 0.8], 0.24, 0.1, 6); for (const [x, q, z, r] of [[2.7, 5.4, -0.6, 1.3], [6.1, 5.7, 0.8, 1.5], [4.4, 6.1, 0.2, 1.6]]) part(T.P, new THREE.IcosahedronGeometry(r, 1).scale(1, 0.7, 1), 0x5d7034, x, h + q, z); part(T.P, new THREE.SphereGeometry(0.2, 9, 7).scale(0.8, 1.25, 0.5), 0x17100a, 4.08, h + 1.2, 0.66, 0, -0.75, 0); T.solids.push([4.55, 0.35, 0.75]);
      if (/ comb/.test(state)) comb(T, -0.55, y + 0.05, 1.05); if (/hollow/.test(state)) comb(T, 3.98, h + 1.12, 0.78, 0.9);
    },
  },
  dr_snow: {
    see: 230, keep: 280, state: stateOf.snow,
    make(T) {
      patch(T, 0, 0, 92, 176, 0xdfe8f4, 0.97, RQ.phone ? 5.6 : 4.4, 0.16, (x, z) => 0.97 + 0.05 * Math.sin(x * 0.21 + z * 0.13)); for (const [x, z, r] of [[-50, 128, 1.1], [-22, 112, 0.9], [-36, 78, 0.7], [-6, 66, 1.3], [-26, 30, 0.9], [7, 34, 1.2], [-15, -6, 1.1], [13, -34, 0.9], [-7, -50, 1.3], [24, -62, 1.6], [3, -84, 1.1], [30, -20, 1.9], [-44, 36, 1.8], [34, -104, 1.7], [6, -118, 1.4]]) rock(T, x, z, r, 0x7e8288, true);
      // the wide stone, swept free of snow where one sits
      const y = T.y(4.4, -18.5); part(T.P, new THREE.CylinderGeometry(1, 1.12, 0.8, 9).scale(1.5, 1, 0.84), 0x858a90, 4.4, y + 0.1, -18.5, 0, 0.14, 0); part(T.P, new THREE.CylinderGeometry(0.93, 1.0, 0.05, 9).scale(1.5, 1, 0.84), 0x959aa0, 4.4, y + 0.5, -18.5, 0, 0.14, 0); part(T.P, new THREE.SphereGeometry(0.5, 9, 4).scale(1.0, 0.26, 1.2), WHITE, 5.45, y + 0.5, -18.65); T.solids.push([3.7, -18.4, 0.66], [4.6, -18.5, 0.66], [5.3, -18.6, 0.6]);
    },
  },
  dr_well: {
    see: 150, keep: 200, state: stateOf.well,
    make(T) {
      T.thing('well', 0, 0); const y = T.y(0, 0); part(T.P, new THREE.TorusGeometry(0.98, 0.07, 5, 18).rotateX(PI / 2), WHITE, 0, y + 0.8, 0); T.solids.push([0, 0, 1.15]); T.hut(-5.2, -4.2, 1.9, 0.6); part(T.P, new THREE.ConeGeometry(2.5, 1.5, 12, 1, true), WHITE, -5.2, T.y(-5.2, -4.2) + 2.85, -4.2); T.thing('logs', -2.6, -3.4, 0.4); T.thing('bowl', 1.5, 0.5); T.thing('jar', 1.7, -0.3);
    },
  },
  // walls: west side a small door, south the gate, east the gap for carts
  ld_yard: {
    see: 120, keep: 165, state: stateOf.yard,
    make(T, state) {
      const day = state === 'day', Y = YARD, H = 2.05, W = (a, b, c, d) => T.wall(a, b, c, d, H, 0.42);          // (z = -north)
      W(-Y.w, -Y.n, Y.w, -Y.n); W(-Y.w, -Y.n, -Y.w, -Y.west[1]); W(-Y.w, -Y.west[0], -Y.w, Y.s); W(-Y.w, Y.s, Y.gate[0], Y.s); W(Y.gate[1], Y.s, Y.w, Y.s); W(Y.w, Y.s, Y.w, -Y.cart[0]); W(Y.w, -Y.cart[1], Y.w, -Y.n);
      for (const [x, z] of [[-Y.w, -Y.west[0] + 0.1], [-Y.w, -Y.west[1] - 0.1], [Y.gate[0], Y.s], [Y.gate[1], Y.s], [Y.w, -Y.cart[0]], [Y.w, -Y.cart[1]]]) { const y = T.y(x, z); T.stick(WOOD, [x, y - 0.2, z], [x, y + 2.7, z], 0.14, 0.12, 8); T.solids.push([x, z, 0.26]); }
      // the long store, its open side to the yard, the baskets in a row before it
      T.shed(0, -Y.store[1], 23, 4.4, 0, { h: 2.9 }); const y = T.y(0, -Y.store[1]) + 0.2; for (let i = 0; i < 9; i++) { T.thing(i % 3 ? 'sack' : 'jar', -10.4 + i * 2.6, -Y.store[1] - 1.5, i, y); } for (let i = 0; i < 11; i++) T.solids.push([-10 + i * 2, -Y.store[1] - 1.2, 0.9]); if (!day) for (const [x, k] of Y.baskets) leafBasket(T, x, -Y.store[1] + 3.6, k);
      if (!/open/.test(state) && !day) { for (let i = 0; i < 12; i++) { const x = -11 + i * 2; T.box(i % 2 ? 0x74502f : WOOD, 1.96, 1.05, 0.07, x, T.y(x, -13.2), -13.2); T.solids.push([x, -13.2, 0.4], [x + 1, -13.2, 0.4]); } T.box(DARK, 0.5, 0.4, 0.14, 0, T.y(0, -13.2) + 0.5, -13.1); }          // (a low rail with a lock before the baskets: shut till the key comes)
      // the steward's porch: a roof on four poles, a cot, a lamp, a chest
      T.awning(Y.porch[0], -Y.porch[1], 5.2, 4.2, 2.6, 0xb8862f, RED); const px = Y.porch[0] + 1, pz = -Y.porch[1] - 0.3, py = T.y(px, pz); T.lay(0xb89a5e, 1.3, 2.3, px, pz); T.box(RED, 0.5, 0.12, 0.3, px, py + 0.05, pz - 0.85); T.thing('chest', px + 1.2, pz - 1.2, 1.5); T.solids.push([px + 1.2, pz - 1.2, 0.45]); lampBowl(T, px + 1.2, py + 0.58, pz - 1.2, 0.15);
      // things to hide behind
      for (const [x, z] of [[-12, 9], [-11.4, 9.5], [-12.6, 9.6], [3, -2], [3.6, -1.4], [12.4, 3.4]]) { T.thing('sack', x, z, x); T.solids.push([x, z, 0.35]); } { const y = T.y(-3, 4); for (let i = 0; i < 3; i++) { T.thing('jar', -3 + i * 0.6, 4, i); } T.solids.push([-2.4, 4, 0.8]); void y; }
      for (const [x, z] of [[-16, 10], [-3, -7], [11, 8]]) { T.stick(WOOD, [x, T.y(x, z) - 0.1, z], [x, T.y(x, z) + 1.9, z], 0.055, 0.045, 7); part(T.P, new THREE.CylinderGeometry(0.16, 0.08, 0.1, 9), CLAY, x, T.y(x, z) + 1.93, z); T.solids.push([x, z, 0.16]); }
      torch(T, 2.6, 18.6, 2.4, !day); torch(T, 12.4, 18.6, 2.4, !day); torch(T, 26.4, -8, 2.3, !day); if (!day) T.fire(15.5, 14.5, 0.6, 'hearth');
      if (day) { T.fire(-4, -3, 1.0, 'fire'); for (const [x, z] of [[-6.6, -4], [-7.6, -2.6], [-6.4, -1.2]]) leafBasket(T, x, z, null); T.box(WOOD, 1.7, 0.1, 0.8, 1.5, T.y(1.5, -3) + 0.55, -3); for (const a of [-0.7, 0.7]) T.stick(DARK, [1.5 + a, T.y(1.5, -3), -3], [1.5 + a, T.y(1.5, -3) + 0.56, -3], 0.05, 0.05, 5); T.thing('rolls', 1.5, -3, 0.3, T.y(1.5, -3) + 0.65); T.solids.push([1.5, -3, 0.9]); }
    },
  },
  ld_drum: {
    see: 120, keep: 160, state: stateOf.drum,
    make(T) { const y = T.y(0, 0); T.box('mud', 3.4, 0.5, 3.0, 0, y - 0.2, 0); for (const k of [-1, 1]) T.stick(WOOD, [k * 1.05, y + 0.2, 0], [k * 0.85, y + 2.5, 0], 0.09, 0.07, 7); T.stick(WOOD, [-1.0, y + 2.4, 0], [1.0, y + 2.4, 0], 0.07, 0.07, 7); part(T.P, new THREE.CylinderGeometry(0.72, 0.72, 0.8, 20).rotateX(PI / 2), 0x7a3a22, 0, y + 1.45, 0); for (const k of [-1, 1]) { part(T.P, new THREE.CylinderGeometry(0.68, 0.68, 0.04, 20).rotateX(PI / 2), 0xe4d3ae, 0, y + 1.45, k * 0.41); part(T.P, new THREE.TorusGeometry(0.71, 0.04, 5, 22), 0xb99a62, 0, y + 1.45, k * 0.38); } T.solids.push([0, 0, 1.1]); torch(T, 2.4, -1.4, 2.3); },
  },
  ld_vets: {
    see: 120, keep: 160, state: stateOf.vets,
    make(T) { T.fire(0, 0, 0.8, 'hearth'); for (let i = 0; i < 4; i++) { const a = [0.4, 1.9, 3.5, 5.0][i], x = Math.cos(a) * 2.5, z = Math.sin(a) * 2.5; T.thing('logs', x, z, -a, null, 0x5a4028); } T.thing('jar', 1.9, -2.6); T.thing('bowl', 1.3, -2.4); torch(T, -4.6, -3.4, 2.3); },
  },
  ld_gate: {
    see: 130, keep: 170, state: stateOf.gateway,
    make(T, state) { for (const k of [-1, 1]) { torch(T, -1.4, k * 5.5, 2.5); T.fire(2, k * 8.2, 0.7, 'hearth'); } if (state === 'shut') { const y = T.y(0, 0); for (const k of [-1, 1]) T.stick(WOOD, [0, y - 0.1, k * 4.4], [0, y + 1.6, k * 4.4], 0.15, 0.13, 8); T.stick(0x84603a, [0, y + 1.1, -4.8], [0, y + 1.1, 4.8], 0.13, 0.12, 8); for (let z = -4.2; z <= 4.2; z += 0.6) T.solids.push([0, z, 0.4]); } },
  },
  ld_steps: {
    see: 130, keep: 170, state: stateOf.steps,
    make(T) {
      const y = T.y(0, 0); T.lay(0x7a3b52, 4.6, 2.4, -2.4, 0, PI / 2); for (const [x, z] of [[-3.4, -3.2], [-2.2, -3.4], [-3.2, 3.3]]) leafBasket(T, x, z, null); part(T.P, new THREE.CylinderGeometry(0.42, 0.32, 0.4, 12), 0xa07c48, 0.6, y + 0.2, 1.6); for (let i = 0; i < 9; i++) part(T.P, new THREE.SphereGeometry(0.08, 8, 4, 0, 2 * PI, PI / 2, PI / 2), CLAY, 0.6 + Math.cos(i * 0.8) * 0.24, y + 0.48, 1.6 + Math.sin(i * 0.8) * 0.24); T.solids.push([0.6, 1.6, 0.5]);
      torch(T, -5.6, -4.2, 2.3); torch(T, -5.6, 4.4, 2.3); for (const [x, z] of [[-1.2, -1.6], [-1.2, 1.9]]) lampBowl(T, x, T.y(x, z), z, 0.16);
    },
  },
};
