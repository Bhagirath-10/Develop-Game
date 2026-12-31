// The places of two last missions (docs/design/28-endings.md, package E9), standing only while their mission runs and growing with it:
//   barley_wall   "The Barley Wall": the wall of sheaves west of the field village with its one gap; with the stakes in the gap and the
//                 wet mats on the ricks, if he had them made; torches at night
//   barley_store  the widows' grain store by the river, and the cord with the goat bells along the bank, if he had it tied
//   barley_field  the field at night: black ground, one green strip, the low wall he leans on in the morning
//   ferry_yard    "The Lord of the Ferry": the walled yard by the ferry with the great store; mats, plates and two seats for the feast
//   toll_seat     the seat at the landing where he takes the toll, and a heap of gold that grows
// What each shows is read from the mission's stage and its flags (stateOf below; preview/test_last_missions.mjs reads it too).
// Metres round the place: x east, z south.  Each is one painted mesh, at most one of flames and one of patches: 2 to 6 draws.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part, straw } from './prop_plain.js';
import { RQ } from '../render/quality.js';

const PI = Math.PI, on = (g, id) => !!(g.runner && g.runner.state !== 'idle' && g.def && g.def.id === id), rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const SHEAF = [0xb98d42, 0xc79c4e, 0xa67c38, 0xd0a95c], BAND = 0x6e4f26, MUD = 0x9a7650, WOOD = 0x6b4a2c, DARK = 0x3a281a, WET = [0x54452a, 0x5f4d2f], GOLD = 0xd8a136, LEAF = 0x4c7a34, RICE = 0xefe6cf, RED = 0x9c2f22, CLAY = 0x9a5b3a;
export const WALL_ID = 'ch18_end_the_barley_wall', TOLL_ID = 'ch18_end_the_toll';
const yes = (g, f) => { const v = g.flags ? g.flags.get(f) : undefined; return v === true || v === 'true' || v === 1; }, stageOf = (g) => (g.runner.ctx && (g.runner.ctx.stageId || (g.runner.ctx.stage && g.runner.ctx.stage.id))) || '';
export const NIGHT = /^(the_watch|first_wave\w*|the_saddles|the_river\w*|the_field|the_leader|the_word)$/, LATE = /^(the_field|the_leader|the_word|the_dawn|the_reaping)$/, FEAST = /^(the_feast|the_empty_seats|the_answer|over_the_wall|one_sack|the_count|the_mongoose|the_way_out)$/, SPILT = /^(one_sack|the_count|the_mongoose|the_way_out)$/;
// what each place shows now: '' and null = it is not there
export const stateOf = {
  wall(g) { if (!on(g, WALL_ID)) return null; const s = stageOf(g); if (/^(the_smoke|the_bangle|the_gift|the_slings)$/.test(s)) return null; return 'wall' + (yes(g, 'widows.stakes_up') ? ' stakes' : '') + (yes(g, 'widows.wet') ? ' wet' : '') + (NIGHT.test(s) ? ' night' : ''); },
  store(g) { if (!on(g, WALL_ID)) return null; return 'store' + (yes(g, 'widows.bells') ? ' bells' : '') + (NIGHT.test(stageOf(g)) ? ' night' : ''); },
  field(g) { return on(g, WALL_ID) && LATE.test(stageOf(g)) ? (NIGHT.test(stageOf(g)) ? 'burns' : 'morning') : null; },
  yard(g) { if (!on(g, TOLL_ID)) return null; const s = stageOf(g); return 'yard' + (FEAST.test(s) ? ' feast' : '') + (SPILT.test(s) ? ' spilt' : '') + (FEAST.test(s) || s === 'the_store' ? ' night' : ''); },
  toll(g) { if (!on(g, TOLL_ID)) return null; const n = Number(g.flags && g.flags.get('toll.heap')) || 0; return n > 0 ? 'seat ' + n : null; },
};

// one tied sheaf, its ears up: made six times, each bundle of the wall is a copy of one of them, turned and a little higher or lower
const BUNDLES = new Map();
function bundle(v, wet) {
  const id = v + (wet ? 'w' : ''); if (BUNDLES.has(id)) return BUNDLES.get(id);
  const P = [], s = v * 7 + 1, h = 1.45, w = 1, rn = RQ.phone ? 7 : 10, c = wet ? [WET[v % 2], WET[1 - v % 2], 0x7a643c] : [SHEAF[v % 4], 0x9a7434, 0xdcbb72];
  straw(P, 0, -0.04, 0, [[0, 0.33 * w, 0.5], [h * 0.48, 0.2 * w, 0.7], [h * 0.54, 0.2 * w, 0.85], [h * 0.8, 0.3 * w, 1.0], [h * 0.97, 0.39 * w, 1.14], [h * 0.93, 0.02, 0.8]], c, rn, 0.12, s, [0.1, (rnd(s * 9) - 0.5) * 0.12]);
  part(P, new THREE.CylinderGeometry(0.215 * w, 0.215 * w, 0.07, rn, 1, true), BAND, 0.07, h * 0.5, 0);
  for (let e = 0; e < 5; e++) { const t = e * 1.257 + s, r = 0.3 * w; part(P, new THREE.ConeGeometry(0.03, 0.34, 3).rotateX(0.5 + rnd(s + e) * 0.4).rotateY(t), e % 2 ? 0xe2c47c : c[0], 0.13 + Math.sin(t) * r, h * 1.02, Math.cos(t) * r); }
  const g = mergeGeometries(P, false); for (const q of P) q.dispose(); BUNDLES.set(id, g); return g;
}
const one = new THREE.Matrix4(), turn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
// one run of the wall from z0 to z1 at x: two rows of tied sheaves standing close, a rail lashed along each side, earth at the foot
function* sheaves(T, x, z0, z1, wet) {
  const n = Math.round((z1 - z0) / 0.56); for (let i = 0; i < n; i++) {
    const z = z0 + (i + 0.5) * (z1 - z0) / n; if (i % 10 === 9) yield;
    for (const k of [-1, 1]) {          // (each leans in to the other row)
      const s = i * 2 + (k > 0) + (z0 > 0 ? 500 : 0), a = x + k * 0.33 + (rnd(s) - 0.5) * 0.12, b = z + k * 0.13, h = 0.95 + rnd(s * 3) * 0.17, w = 0.95 + rnd(s * 7) * 0.2, g = bundle(Math.floor(rnd(s * 5 + 2) * 6), wet).clone();
      g.applyMatrix4(one.compose(new THREE.Vector3(a, T.y(a, b), b), turn.setFromAxisAngle(UP, (k > 0 ? PI : 0) + (rnd(s * 11) - 0.5) * 0.9), new THREE.Vector3(w, h, w))); const c = g.attributes.color.array, l = 0.86 + 0.26 * rnd(s * 13); for (let q = 0; q < c.length; q++) c[q] *= l; T.P.push(g);
    }
    if (i % 2 === 0) { part(T.P, new THREE.SphereGeometry(0.5, 7, 4).scale(1.75, 0.34, 1.25), i % 4 ? MUD : 0x8b6b48, x, T.y(x, z), z); T.solids.push([x, z + 0.3, 0.72]); }
  }
  for (const k of [-1, 1]) for (let z = z0; z < z1 - 0.5; z += 6.2) { const e = Math.min(z1, z + 6.4), a = x + k * 0.6; T.stick(WOOD, [a, T.y(a, z) + 0.86, z], [a, T.y(a, e) + 0.86, e], 0.045, 0.04, 6); }
}
// burnt earth or spilled flour: a patch that goes out into the ground at a torn edge (a draw of its own with the others of the set)
const patch = (T, x, z, r, c, seen = 0.9, step = 0.5, lift = 0.035) => {
  const n = Math.ceil(r / step), pos = [], ink = [], idx = [], W = n * 2 + 1, C = new THREE.Color(c), sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const a = x + i * step, b = z + j * step, q = Math.sin(a * 1.9 + b * 0.7) * Math.sin(b * 1.3 - a * 0.4) * 0.5 + Math.sin(a * 5.1 + b * 3.3) * 0.25, d = Math.hypot(i, j) * step + q * r * 0.16, l = 0.85 + 0.5 * rnd(i * 31 + j * 57); pos.push(a, T.y(a, b) + lift, b); ink.push(C.r * l, C.g * l, C.b * l, seen * (0.8 + 0.2 * q) * (1 - sm(r * 0.45, r * 0.86, d))); }
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 4)); g.setIndex(idx); g.computeVertexNormals(); (T.P.soft = T.P.soft || []).push(g);
};
// a torch on a post: a man's face is seen by it from 10 m
const torch = (T, x, z, h = 2.3, lit = true) => { const y = T.y(x, z); T.stick(WOOD, [x, y - 0.1, z], [x, y + h, z], 0.05, 0.04, 6); part(T.P, new THREE.CylinderGeometry(0.11, 0.07, 0.2, 7), DARK, x, y + h, z); if (lit) T.flame(x, y + h + 0.1, z, 0.42, 'fire'); T.solids.push([x, z, 0.16]); };
// sharpened stakes, leaning out to the west
const stakes = (T, x, z0, z1, skip) => { for (let z = z0, i = 0; z <= z1; z += 0.52, i++) { if (skip && z > skip[0] && z < skip[1]) continue; const a = x + (i % 2) * 0.6, y = T.y(a, z); T.stick(i % 3 ? WOOD : 0x84603a, [a + 0.35, y - 0.15, z], [a - 0.75, y + 1.25, z + 0.06 * (i % 3 - 1)], 0.075, 0.018, 6); if (i % 2) T.solids.push([a, z, 0.34]); } };
const plate = (T, x, z, food = true) => { const y = T.y(x, z); part(T.P, new THREE.SphereGeometry(0.3, 12, 4).scale(1.1, 0.1, 0.8), LEAF, x, y + 0.05, z); if (!food) return; part(T.P, new THREE.SphereGeometry(0.14, 9, 6).scale(1, 0.65, 1), RICE, x, y + 0.08, z); part(T.P, new THREE.SphereGeometry(0.055, 7, 5), 0xc8792a, x + 0.16, y + 0.1, z + 0.05); part(T.P, new THREE.SphereGeometry(0.05, 7, 5), 0xa33a2c, x - 0.14, y + 0.1, z - 0.04); };
const cushion = (T, x, z, c, r = 0.4, y = T.y(x, z)) => { part(T.P, new THREE.SphereGeometry(r, 14, 6).scale(1, 0.26, 1), c, x, y + 0.1, z); part(T.P, new THREE.TorusGeometry(r * 0.9, 0.024, 5, 20).rotateX(PI / 2), GOLD, x, y + 0.11, z); };
const garland = (T, x, y, z, r) => { for (let i = 0; i < 18; i++) { const a = i / 18 * 2 * PI; part(T.P, new THREE.IcosahedronGeometry(0.045, 0), i % 3 ? 0xe08a24 : 0xf2ead8, x + Math.cos(a) * r, y, z + Math.sin(a) * r * 0.85); } };
// blades of barley, thin wedges, both sides
function blades(T, spots, colour, h) { const Q = []; for (const [x, z, i] of spots) { const y = T.y(x, z) - 0.04, t = rnd(i * 7) * PI, c = Math.cos(t) * 0.03, d = Math.sin(t) * 0.03, k = h * (0.8 + 0.4 * rnd(i * 3)), lx = (rnd(i * 13) - 0.5) * 0.3, lz = (rnd(i * 17) - 0.5) * 0.3; const A = [x - c, y, z - d], B = [x + c, y, z + d], E = [x + lx, y + k, z + lz]; Q.push(...A, ...B, ...E, ...B, ...A, ...E); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); part(T.P, g, colour, 0, 0, 0); }

export const SETS_LAST = {
  barley_wall: {
    see: 170, keep: 220, state: stateOf.wall, make(T, state) { for (const q of this.pieces(T, state)) void q; },
    // (a phone sets it up in pieces, some of them a picture: scene_places.js steps)
    * pieces(T, state) {
      const wet = /wet/.test(state), night = /night/.test(state); yield* sheaves(T, 0, -40, -3.6, wet); yield; yield* sheaves(T, 0, 3.6, 40, wet); yield;
      for (const k of [-1, 1]) { const z = k * 3.3, y = T.y(0, z); T.stick(WOOD, [0, y - 0.2, z], [0, y + 2.6, z], 0.12, 0.1, 8); T.solids.push([0, z, 0.25]); torch(T, 1.6, k * 5.4, 2.5, night); torch(T, 3.5, k * 17, 2.4, night); }
      if (/stakes/.test(state)) stakes(T, -4.2, -7.5, 7.5, [-2.1, 2.1]);
      if (night) T.fire(10.5, -5.5, 0.75, 'hearth');
    },
  },
  barley_store: {
    see: 130, keep: 170, state: stateOf.store,
    make(T, state) {
      T.shed(0, -2.2, 7.2, 3.6, 0, { h: 2.6 }); const y = T.y(0, -2.2) + 0.2; for (let i = 0; i < 4; i++) { T.thing('bin', -2.55 + i * 1.7, -2.7, i, y); T.solids.push([-2.55 + i * 1.7, -2.7, 0.75]); } for (let i = 0; i < 6; i++) T.thing('sack', 4.6 + (i % 3) * 0.6, -1.2 + Math.floor(i / 3) * 0.62, i); T.solids.push([5.2, -0.9, 0.9]);
      if (/bells/.test(state)) { const P = [[9.5, 11.5], [10.5, 6], [10.5, 0], [10, -6], [9, -11]]; P.forEach(([x, z], i) => { const b = T.y(x, z); T.stick(WOOD, [x, b - 0.2, z], [x, b + 0.95, z], 0.045, 0.04, 6); T.solids.push([x, z, 0.14]); if (!i) return; const [u, v] = P[i - 1], a = T.y(u, v); T.stick(0xb99a62, [u, a + 0.8, v], [x, b + 0.8, z], 0.014, 0.014, 4); for (const k of [0.3, 0.6]) part(T.P, new THREE.CylinderGeometry(0.03, 0.065, 0.12, 7), GOLD, u + (x - u) * k, a + (b - a) * k + 0.7, v + (z - v) * k); }); }
      torch(T, -4.6, 1.4, 2.4, /night/.test(state)); torch(T, 7.2, 3.4, 2.4, /night/.test(state)); if (/night/.test(state)) T.fire(-7.5, 4.2, 0.7, 'hearth');
    },
  },
  barley_field: {
    see: 150, keep: 200, state: stateOf.field,
    make(T, state) {
      const at = (x, z) => Math.abs(x + 0.9 + z * 0.12), strip = [], ash = []; for (let i = 0; i < 900; i++) { const z = 1.1 - rnd(i * 2 + 1) * 13, x = -0.9 - z * 0.12 + (rnd(i * 5 + 2) - 0.5) * 2.5; strip.push([x, z, i]); } for (let i = 0; i < 260; i++) { const x = (rnd(i * 3 + 9) - 0.5) * 34, z = -6 + (rnd(i * 11 + 4) - 0.5) * 30; if (at(x, z) > 1.6 || z > 1.4) ash.push([x, z, i]); }
      for (const [x, z, r, i] of [[8.5, -5, 11, 0], [-10, -8, 11, 1], [2, 8.5, 8, 2], [-9, 6, 9, 3], [12, 8, 8, 4], [-2, -23, 10, 5], [13, -22, 10, 6]]) patch(T, x, z, r, i % 2 ? 0x2a211a : 0x211a15, 0.88, RQ.phone ? 0.9 : 0.6, 0.03 + i * 0.004);
      blades(T, strip.filter((q, i) => i % 3), 0x6f8f34, 0.78); blades(T, strip.filter((q, i) => i % 3 === 0), 0xc0a552, 0.92); blades(T, ash, 0x1b1613, 0.26);
      T.wall(1.0, -1.35, 5.2, -2.1, 1.05, 0.4); if (/burns/.test(state)) { torch(T, 3.2, 2.4, 2.2); torch(T, 9.6, -26.5, 2.3); torch(T, 16.4, -20.2, 2.3); for (const [x, z] of [[-12, -9], [12, -12], [11, 4]]) T.flame(x, T.y(x, z), z, 0.9, 'fire'); }
    },
  },
  // the lord's yard: a mud wall as high as a man's chest with a gate to the river (east) and two low places in it (north, south), the
  // great store under thatch along the west side, a kitchen fire, lamps; for the feast mats, plates and the two seats
  ferry_yard: {
    see: 130, keep: 170, state: stateOf.yard,
    make(T, state) {
      const night = /night/.test(state), feast = /feast/.test(state), spilt = /spilt/.test(state), W = (a, b, c, d) => T.wall(a, b, c, d, 1.35, 0.4); W(-13, -12, 0, -12); W(3, -12, 13, -12); W(-13, 12, -6.4, 12); W(-3.4, 12, 13, 12); W(-13, -12, -13, 12); W(13, -12, 13, -2); W(13, 2, 13, 12);
      for (const k of [-1, 1]) { const y = T.y(13, k * 2); T.stick(WOOD, [13, y - 0.2, k * 2], [13, y + 2.9, k * 2], 0.13, 0.11, 8); T.solids.push([13, k * 2, 0.26]); torch(T, 11.4, k * 3.4, 2.3, night); } { const y = T.y(13, 0); T.stick(WOOD, [13, y + 2.85, -2.4], [13, y + 2.85, 2.4], 0.1, 0.1, 7); for (let i = 0; i < 11; i++) part(T.P, new THREE.OctahedronGeometry(1).scale(0.02, 0.17, 0.08), feast ? (i % 3 ? 0x6f7f3c : 0xd08a30) : WOOD, 13, y + 2.62, -1.9 + i * 0.38); }
      // the store: a long roof, sacks up to the beams, three great bins
      T.shed(-10.2, 0, 13, 3.8, PI / 2, { h: 2.9 }); const y = T.y(-10.2, 0) + 0.2; for (let k = 0; k < 3; k++) for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - (r > 2 ? 1 : 0); i++) T.thing('sack', -11.4 + (i % 2) * 0.62 + (r % 2) * 0.08, -4.9 + k * 3.9 + Math.floor(i / 2) * 0.62, i + r + k, y + r * 0.42);
      for (let k = 0; k < 3; k++) T.solids.push([-11.1, -4.3 + k * 3.9, 1.05]); for (const z of [-2.35, 1.55]) { T.thing('bin', -11, z, z, y); T.solids.push([-11, z, 0.7]); }
      T.fire(6.5, -9.6, night ? 0.7 : 0.45, 'hearth'); for (const [x, z] of [[8.2, -10], [8.9, -9.4], [4.6, -10.3]]) T.thing('jar', x, z, x); T.solids.push([8.6, -9.7, 0.6]);
      for (const [x, z] of [[-1.5, -8.6], [-1.5, 8.6], [9.6, 9.2]]) torch(T, x, z, 2.3, night);
      if (feast) {
        T.lay(RED, 11, 1.3, 5.2, -5.4); T.lay(RED, 11, 1.3, 5.2, 5.4); for (let i = 0; i < 7; i++) for (const k of [-1, 1]) { const x = 0.6 + i * 1.52; if (spilt && (i * 5 + k) % 4 === 0) { plate(T, x + 0.3, k * 3.9, false); continue; } plate(T, x, k * 4.45); cushion(T, x, k * 5.45, i % 2 ? 0x7a3b52 : 0x2f4a6e, 0.33); }
        T.lay(0x7a3b52, 2.6, 5.6, -4.2, 0); T.box(WOOD, 1.7, 0.26, 1.7, -4.4, T.y(-4.4, 1.2), 1.2); cushion(T, -4.4, 1.2, 0x7a3b52, 0.6, T.y(-4.4, 1.2) + 0.24); T.solids.push([-4.4, 1.2, 0.95]);
        // his mother's seat, beside his own: laid, with flowers, never sat on
        cushion(T, -4.2, -1.5, 0xb5482c, 0.5); garland(T, -4.2, T.y(-4.2, -1.5) + 0.25, -1.5, 0.28); plate(T, -3.2, -1.5, true); { const y = T.y(-5.6, 5.2); part(T.P, new THREE.CylinderGeometry(0.5, 0.5, 0.95, 16).rotateZ(PI / 2), 0x7a3a22, -5.6, y + 0.62, 5.2); for (const k of [-1, 1]) { part(T.P, new THREE.CylinderGeometry(0.46, 0.46, 0.03, 16).rotateZ(PI / 2), 0xe4d3ae, -5.6 + k * 0.49, y + 0.62, 5.2); part(T.P, new THREE.TorusGeometry(0.49, 0.03, 5, 18).rotateY(PI / 2), 0xb99a62, -5.6 + k * 0.46, y + 0.62, 5.2); } T.box(WOOD, 0.8, 0.16, 0.9, -5.6, y, 5.2); T.solids.push([-5.6, 5.2, 0.6]); }
      }
      if (spilt) {
        // the rice of the great pot, thrown over in the fight: a low heap of grains, more of them all round it
        const rn = [1, 0.8, 0.58, 0.34, 0], n = RQ.phone ? 20 : 30, pos = [], C = new THREE.Color(0xe6d8b4), ink = [], at = (k, i) => { const a = (i % n) / n * PI * 2, r = rn[k] * (0.5 + 0.05 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 7) + 0.07 * rnd((i % n) + k * 40)), x = -1.2 + Math.cos(a) * r * 1.25, z = 2.6 + Math.sin(a) * r * 0.9; return [x, T.y(x, z) + 0.015 + 0.17 * (1 - rn[k] ** 1.6) + (k ? 0.018 * (rnd((i % n) * 3 + k * 7) - 0.5) : 0), z]; };
        for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { pos.push(...at(k + u, i + v)); const l = 0.84 + 0.2 * rnd(((i + v) % n) * 5 + (k + u) * 11); ink.push(C.r * l, C.g * l, C.b * l * 0.97); }
        const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.computeVertexNormals(); { const m = h.attributes.normal; for (let i = 0; i < m.count; i++) if (m.getY(i) < 0) m.setXYZ(i, -m.getX(i), -m.getY(i), -m.getZ(i)); } h.setAttribute('color', new THREE.Float32BufferAttribute(ink, 3)); T.P.push(h);
        for (let i = 0; i < (RQ.phone ? 260 : 420); i++) { const a = i * 2.4, near = i % 5 < 3, r = near ? 0.6 * Math.sqrt(rnd(i)) : 0.5 + rnd(i) ** 2 * 1.3, x = -1.2 + Math.cos(a) * r * 1.25, z = 2.6 + Math.sin(a) * r * 0.9; part(T.P, new THREE.OctahedronGeometry(1).scale(0.03, 0.011, 0.012), i % 4 ? 0xfcf6e4 : 0xd9c698, x, T.y(x, z) + (r < 0.5 ? 0.17 * (1 - (r / 0.5) ** 1.6) + 0.024 : 0.014), z, 0, a * 3, near ? 0.3 * Math.sin(i) : 0); }
        T.thing('sack', -2.7, 3.4, 1.2); }
    },
  },
  // the seat at the landing: a cloth on poles, a bench with a cushion, the box, and the heap: a handful, a basket, a hill of gold
  toll_seat: {
    see: 120, keep: 160, state: stateOf.toll,
    make(T, state) {
      const n = Number(state.split(' ')[1]) || 1; T.awning(0, 0, 4.6, 3.4, 2.7, n > 2 ? RED : 0xb8862f, n > 2 ? GOLD : RED); T.lay(n > 1 ? RED : 0xb89a5e, 3.6, 2.6, 0, 0); T.box(WOOD, 1.7, 0.42, 0.8, 0, T.y(0, -0.7), -0.7); cushion(T, 0, -0.7, 0x7a3b52, 0.42, T.y(0, -0.7) + 0.4); T.solids.push([0, -0.7, 0.9]);
      T.thing('chest', -1.5, 0.2, 1.2); T.solids.push([-1.5, 0.2, 0.4]); const m = [0, 14, 60, 150, 260][Math.min(4, n)], R = [0, 0.25, 0.5, 0.8, 1.05][Math.min(4, n)], y = T.y(1.5, 0.3); if (n > 1) part(T.P, new THREE.ConeGeometry(R, R * 0.75, 14), 0xb9812a, 1.5, y + R * 0.36, 0.3);
      for (let i = 0; i < m; i++) { const a = i * 2.4, r = R * Math.sqrt((i + 0.5) / m) * 1.12, h = Math.max(0.02, (R - r) * 0.75 + 0.02); part(T.P, new THREE.CylinderGeometry(0.05, 0.05, 0.016, 7), i % 4 ? GOLD : 0xf0c45a, 1.5 + Math.cos(a) * r, y + h, 0.3 + Math.sin(a) * r, rnd(i) * 1.2 - 0.6, a, 0); } T.solids.push([1.5, 0.3, Math.max(0.35, R)]);
      if (n > 1) T.flag(-2.7, 1.9, 4.6, RED, 1.5);
    },
  },
};
