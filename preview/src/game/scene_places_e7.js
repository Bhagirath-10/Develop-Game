// The places of two last missions (docs/design/28-endings.md, package e7).  They stand while their mission runs, and the yard, the hill and the
// gate for good once he has gone to live there (the flag ending.sainik):
//   wc_yard      "The Water Comes": the yard of his mother: her round hut, the shed with the pots, the kiln; mud and driftwood in the morning
//   wc_hill      the hill of broken pots, the dry place in the flood (flood.js moundUp says how high; who walks there stands on it); fire and torches
//   wc_far       the heap of an old kiln, with the lamp of a boy
//   wc_perch     a raised floor of mud before a hut, where somebody waits for him
//   wc_store     the seed store
//   ll_gate      "The Last Lesson": the wall of the school and its gate: open, shut, broken; one place on the wall that may stay free
//   ll_school    fire and torches of the night, yard, armoury and kitchen
//   ll_kennels   the straw and the torches of the kennels
//   ll_store     the store room by the kitchen: whole, and burnt out from the fire on
// What each shows is read from the mission's stage and its flags (stateOf7 below; preview/test_last_lesson_water.mjs reads it too).
// Metres round the place: x east, z south.  Each is one painted mesh, at most one of flames and one of patches: 2 to 6 draws.
import * as THREE from 'three';
import { part, SHAPES } from './prop_plain.js';
import { RQ } from '../render/quality.js';
import { MOUNDS, moundUp } from './flood.js';

const PI = Math.PI, rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const WOOD = 0x6b4a2c, DARK = 0x3a281a, POT = [0x9a5b3a, 0xb0704a, 0x84492e, 0xa9643f, 0x6f4a38], BRICK = 0x9c5a3c, GOLD = 0xd8a136, JUTE = 0xb09468;
export const WATER_ID = 'ch18_end_the_water_comes', LESSON_ID = 'ch18_end_the_last_lesson';
const on = (g, id) => !!(g.runner && g.runner.state !== 'idle' && g.def && g.def.id === id), get = (g, f) => (g.flags ? g.flags.get(f) : undefined), yes = (g, f) => { const v = get(g, f); return v === true || v === 'true' || v === 1; };
const stageOf = (g) => (g.runner && g.runner.ctx && (g.runner.ctx.stageId || (g.runner.ctx.stage && g.runner.ctx.stage.id))) || '';
export const W_NIGHT = /^(the_well|the_drum|the_doors|the_children|the_blind_man|the_seed|the_ox|ox_rope|the_count|cut_boat|row_out|row_nila|row_back|the_two|shut_kiln|lead_cow|the_dark|her_wheel|first_mother|first_wheel|the_bank|last_wheel|last_mother|the_night_ends)$/, W_MORNING = /^(the_names|set_wheel|the_clay)$/;
export const L_NIGHT = /^(the_oil|the_silence|post_kennel|post_kitchen|post_gate|the_bows|the_kennels|kennel_trouble|the_kitchen|kitchen_trouble|the_fire|late_fire|the_gate|gate_trouble|the_call|chief_helped|the_chief|his_hand)$/, L_SHUT = /^(the_silence|post_kennel|post_kitchen|post_gate|the_bows|the_kennels|kennel_trouble|the_kitchen|kitchen_trouble|the_fire|late_fire)$/, L_BROKEN = /^(the_gate|gate_trouble|the_call|chief_helped|the_chief|his_hand)$/;
const L_BURNT = /^(the_gate|gate_trouble|the_call|chief_helped|the_chief|his_hand|the_names|the_string|the_bow_left|the_opening)$/;
const lives = (g, id) => (get(g, 'ending.sainik') || get(g, 'ending')) === id;
export const stateOf7 = {
  yard(g) { if (!on(g, WATER_ID)) return lives(g, 'soldier') ? 'home' : null; const s = stageOf(g); return 'yard' + (W_NIGHT.test(s) ? ' night' : W_MORNING.test(s) ? ' morning' : '') + (yes(g, 'water.kiln_burst') ? ' burst' : ''); },
  hill(g) { if (!on(g, WATER_ID)) return lives(g, 'soldier') ? 'hill' : null; return 'hill' + (W_NIGHT.test(stageOf(g)) ? ' night' : ''); },
  far(g) { return on(g, WATER_ID) ? 'far' + (W_NIGHT.test(stageOf(g)) ? ' night' : '') : null; },
  perch(g) { return on(g, WATER_ID) ? 'perch' : null; },
  store(g) { return on(g, WATER_ID) ? 'store' : null; },
  gate(g) { if (!on(g, LESSON_ID)) return lives(g, 'dharma') ? 'open' : null; const s = stageOf(g); return (L_SHUT.test(s) ? 'shut' : L_BROKEN.test(s) ? 'broken' : 'open') + (L_NIGHT.test(s) ? ' night' : '') + (yes(g, 'lesson.kshema_dead') ? ' free' : ''); },
  school(g) { return on(g, LESSON_ID) && L_NIGHT.test(stageOf(g)) ? 'night' : null; },
  storeroom(g) { return on(g, LESSON_ID) ? (L_BURNT.test(stageOf(g)) ? 'burnt' : 'whole') : null; },
  kennels(g) { return on(g, LESSON_ID) ? 'kennels' + (L_NIGHT.test(stageOf(g)) ? ' night' : '') : null; },
};

// a torch on a post: a man's face is seen by it from 10 m
const torch = (T, x, z, h = 2.3, lit = true) => { const y = T.y(x, z); T.stick(WOOD, [x, y - 0.1, z], [x, y + h, z], 0.05, 0.04, 6); part(T.P, new THREE.CylinderGeometry(0.11, 0.07, 0.2, 7), DARK, x, y + h, z); if (lit) T.flame(x, y + h + 0.1, z, 0.42, 'fire'); T.solids.push([x, z, 0.16]); };
const patch = (T, x, z, r, c, seen = 0.9, step = 0.6, lift = 0.035) => {
  const n = Math.ceil(r / step), pos = [], ink = [], idx = [], W = n * 2 + 1, C = new THREE.Color(c), sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const a = x + i * step, b = z + j * step, q = Math.sin(a * 1.9 + b * 0.7) * Math.sin(b * 1.3 - a * 0.4) * 0.5, d = Math.hypot(i, j) * step + q * r * 0.16, l = 0.85 + 0.4 * rnd(i * 31 + j * 57); pos.push(a, T.y(a, b) + lift, b); ink.push(C.r * l, C.g * l, C.b * l, seen * (1 - sm(r * 0.5, r * 0.88, d))); }
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 4)); g.setIndex(idx); g.computeVertexNormals(); (T.P.soft = T.P.soft || []).push(g);
};
// a jar that leans or lies, in one of the potters' reds
const jar = (T, x, z, s = 1, tip = 0, ry = 0, y = T.y(x, z)) => { const Q = []; SHAPES.jar(Q, 0, 0, POT[Math.floor(rnd(x * 7 + z * 3) * 5)]); const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y + 0.2 * s * Math.abs(Math.sin(tip)), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, ry, 0, 'YXZ')), new THREE.Vector3(s, s, s)); for (const g of Q) T.P.push(g.applyMatrix4(m)); };
// a flat piece of a broken pot
const sherd = (T, x, z, i, big = 1) => part(T.P, new THREE.OctahedronGeometry(1, 0).scale((0.1 + 0.12 * rnd(i * 3)) * big, 0.022 * big, (0.08 + 0.1 * rnd(i * 5)) * big), POT[i % 5], x, T.y(x, z) + 0.03, z, (rnd(i * 7) - 0.5) * 0.9, rnd(i * 11) * 6.3, (rnd(i * 13) - 0.5) * 0.9);

// the heap itself: rings round the middle, as high as flood.js says; from here on the maker's ground is the heap's
const SHERDS = [0x8b5f43, 0x7d573e, 0x94694a, 0x86614a], CLAY = [0x9c7f5c, 0x937654, 0xa58863, 0x8d7150];
function heap(T, M, seed, tones = SHERDS) {
  const land = T.y, y = (x, z) => land(x, z) + moundUp(Math.hypot(x, z), M); T.y = y; const step = M.base > 10 ? 1.5 : M.base > 3 ? 0.7 : 0.35, R = Math.ceil(M.base / step), n = M.base > 10 ? 40 : 20, pos = [], ink = [], ix = [], C = new THREE.Color();
  const put = (r, a, k) => { const x = Math.sin(a) * r, z = Math.cos(a) * r, edge = r >= M.base - 0.01; pos.push(x, y(x, z) + (edge ? -0.12 : 0.015), z); C.set(tones[k % 4]); const l = 0.85 + 0.25 * rnd(k * 3 + seed); ink.push(C.r * l, C.g * l, C.b * l); };
  put(0, 0, seed); for (let r = 1; r <= R; r++) for (let i = 0; i < n; i++) put(Math.min(M.base, r * step), i / n * 2 * PI, r * 37 + i * 5 + seed);
  for (let i = 0; i < n; i++) ix.push(0, 1 + i, 1 + (i + 1) % n); for (let r = 1; r < R; r++) for (let i = 0; i < n; i++) { const a = 1 + (r - 1) * n + i, b = 1 + (r - 1) * n + (i + 1) % n, c = a + n, d = b + n; ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 3)); g.setIndex(ix); g.computeVertexNormals(); const q = g.toNonIndexed(); g.dispose(); T.P.push(q);
}
// the potter's kiln: a round house of brick with a dark mouth to the west, smoke-black at the top; burst: the front has fallen out
function kiln(T, x, z, burst, lit) {
  const y = T.y(x, z), wall = burst ? [[1.75, -0.3], [1.7, 0.35], [1.5, 0.7], [1.35, 0.62], [1.4, 0.1], [0, 0.08]] : [[1.75, -0.3], [1.72, 0.5], [1.5, 1.15], [1.05, 1.65], [0.5, 1.92], [0.42, 1.98], [0.32, 1.9], [0, 1.86]];
  part(T.P, new THREE.LatheGeometry(wall.map(([a, b]) => new THREE.Vector2(a, b)), 22), burst ? 0x7a4733 : BRICK, x, y, z); for (const [r, h] of burst ? [[1.72, 0.3]] : [[1.75, 0.4], [1.56, 1.06], [1.02, 1.68]]) part(T.P, new THREE.TorusGeometry(r, 0.055, 5, 26).rotateX(PI / 2), 0x7f4630, x, y + h, z);
  if (!burst) { part(T.P, new THREE.CylinderGeometry(0.34, 0.4, 0.05, 12), 0x18110d, x, y + 1.95, z); part(T.P, new THREE.BoxGeometry(0.5, 1.0, 1.05), BRICK, x - 1.62, y + 0.4, z); part(T.P, new THREE.BoxGeometry(0.06, 0.68, 0.66), 0x1a100b, x - 1.88, y + 0.42, z); if (lit) T.flame(x - 1.8, y + 0.2, z, 0.42, 'hearth'); }
  else for (let i = 0; i < 26; i++) { const a = PI + (rnd(i) - 0.5) * 2.2, r = 1.7 + rnd(i * 3) * 1.8, u = x + Math.cos(a) * r, v = z + Math.sin(a) * r; part(T.P, new THREE.BoxGeometry(0.3, 0.12, 0.17), i % 3 ? BRICK : 0x5a3626, u, T.y(u, v) + 0.06, v, rnd(i * 5) * 0.5, i, rnd(i * 7) * 0.5); }
  T.solids.push([x, z, 1.8], [x - 1.5, z, 0.75]);
}
// the potter's wheel, as a thing that can be carried: a heavy disc of wood with a ring of clay, on its stone (prop_plain.js knows it as potters_wheel)
SHAPES.potWheel = (P, x, z) => { part(P, new THREE.CylinderGeometry(0.47, 0.47, 0.1, 24), 0x7a5a3e, x, 0.3, z); part(P, new THREE.TorusGeometry(0.45, 0.05, 6, 24).rotateX(PI / 2), 0x54381f, x, 0.3, z); part(P, new THREE.CylinderGeometry(0.17, 0.2, 0.05, 14), 0x8d6046, x, 0.37, z); for (let i = 0; i < 6; i++) part(P, new THREE.BoxGeometry(0.05, 0.02, 0.3), DARK, x + Math.sin(i * 1.047) * 0.29, 0.358, z + Math.cos(i * 1.047) * 0.29, 0, i * 1.047); part(P, new THREE.CylinderGeometry(0.1, 0.19, 0.26, 9), 0x8d8574, x, 0.12, z); };
SHAPES.greatPot = (P, x, z) => { const r = [[0, 0], [0.24, 0.02], [0.52, 0.34], [0.55, 0.62], [0.4, 0.9], [0.27, 0.98], [0.34, 1.08], [0.27, 1.08], [0.2, 0.96]]; part(P, new THREE.LatheGeometry(r.map(([a, b]) => new THREE.Vector2(a, b)), 20), POT[1], x, 0, z); for (const h of [0.42, 0.62]) part(P, new THREE.TorusGeometry(0.545, 0.02, 5, 22).rotateX(PI / 2), POT[2], x, h, z); part(P, new THREE.TorusGeometry(0.34, 0.07, 6, 14).rotateX(PI / 2), JUTE, x, 0.05, z); };

export const SETS_E7 = {
  wc_yard: {
    see: 150, keep: 200, state: stateOf7.yard,
    make(T, state) {
      const night = /night/.test(state), morning = /morning/.test(state); heap(T, MOUNDS[2], 5, CLAY); T.hut(-7, 4, 2.0, 0.6);
      // the shed where the pots dry, open to the yard
      const y = T.shed(1, 7.6, 6.4, 3, PI, { h: 2.5 }); for (let i = 0; i < 8; i++) for (let r = 0; r < (i % 3 ? 2 : 1); r++) if (!morning || (i + r) % 3) jar(T, -1.5 + i * 0.72, 8.1 - r * 0.62, 1, 0, i, y); T.solids.push([-0.4, 8, 0.6], [1, 8, 0.7], [2.6, 8, 0.6]);
      kiln(T, 9, -3, /burst/.test(state), night || state === 'home');
      for (const [x, z] of [[-3.4, -5.6], [4.6, 3.4]]) torch(T, x, z, 2.3, night); if (night) for (const [x, z] of [[6, -20], [18, -28]]) torch(T, x, z, 2.6);          // (on his way through the flood: from the hill to her wheel, and to the cow)
      T.thing('logs', 11.6, 0.4, 0.5); T.solids.push([11.6, 0.4, 0.8]);
      for (let i = 0; i < 16; i++) { const a = rnd(i) * 6.3, r = 5 + rnd(i * 3) * 3; if (Math.abs(Math.cos(a) * r) < 7 && Math.sin(a) * r > -7) sherd(T, Math.cos(a) * r, Math.sin(a) * r, i); }
      if (state === 'home') { const Q = []; SHAPES.potWheel(Q, 0, 0); const h = T.y(0, 0) + 0.02; for (const g of Q) T.P.push(g.translate(0, h, 0)); T.solids.push([0, 0, 0.5]); }
      if (morning) {
        for (const [x, z, r] of [[0, 0, 7], [-7, -7, 6], [8, 3, 5.5], [2, -10, 6], [-6, 9, 5]]) patch(T, x, z, r, 0x4a3524, 0.86, RQ.phone ? 0.9 : 0.6); T.thing('logs', -8.4, -3.4, 0.9); T.solids.push([-8.4, -3.4, 0.9]); T.thing('branch', 6.4, -8.2, 0.5);
        for (const [x, z, t] of [[-4.6, 6.2, 1.3], [5.6, 6.6, 1.2], [-9.2, 0.4, 1.4]]) jar(T, x, z, 1.1, t, x);
      }
    },
  },
  wc_hill: {
    see: 230, keep: 280, state: stateOf7.hill,
    make(T, state) {
      const night = /night/.test(state), M = MOUNDS[0], n = RQ.phone ? 170 : 300; heap(T, M, 3);
      for (let i = 0; i < n; i++) { const a = i * 2.4, r = M.base * 0.97 * Math.sqrt(rnd(i * 3 + 1)); sherd(T, Math.sin(a) * r, Math.cos(a) * r, i, r > 9 ? 1.5 : 1); }
      for (const [x, z, s, t] of [[-10.5, 1.5, 1.2, 1.3], [-8.8, -8.6, 1, 1.5], [11.4, -3, 1.3, 1.2], [6.4, -10.8, 1.1, 1.4], [-3.4, -11.8, 1, 1.4], [12, 4.8, 1, 1.3], [-12.6, -4, 1.1, 1.5]]) jar(T, x, z, s, t, x * 3);
      if (night) T.fire(3.5, -3.5, 0.85, 'hearth'); for (const [x, z] of [[-9.4, -5.6], [9.6, -1.2], [1.8, 10], [-8.6, 5]]) torch(T, x, z, 2.4, night);
    },
  },
  wc_far: { see: 170, keep: 220, state: stateOf7.far, make(T, state) { const M = MOUNDS[1]; heap(T, M, 11); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = M.base * 0.95 * Math.sqrt(rnd(i * 3 + 5)); sherd(T, Math.sin(a) * r, Math.cos(a) * r, i, 1.3); } torch(T, 0.4, -1.9, 2.2, /night/.test(state)); } },
  wc_perch: { see: 90, keep: 130, state: stateOf7.perch, make(T) { heap(T, MOUNDS[3], 2, CLAY); } },
  wc_store: { see: 120, keep: 160, state: stateOf7.store, make(T) { const y = T.shed(0, 0, 4.6, 3.2, 0, { h: 2.4 }); for (let i = 0; i < 3; i++) { T.thing('bin', -1.4 + i * 1.4, -0.7, i, y); T.solids.push([-1.4 + i * 1.4, -0.7, 0.65]); } } },
  ll_gate: {
    see: 150, keep: 200, state: stateOf7.gate,
    make(T, state) {
      const night = /night/.test(state), shut = /shut/.test(state), broken = /broken/.test(state); T.wall(-16, 0, -2.2, 0, 1.6, 0.4); T.wall(2.2, 0, 31, 0, 1.6, 0.4);
      for (const s of [-1, 1]) { const x = s * 2.05, y = T.y(x, 0); T.stick(WOOD, [x, y - 0.2, 0], [x, y + 3.1, 0], 0.14, 0.12, 9); part(T.P, new THREE.SphereGeometry(0.17, 9, 7), GOLD, x, y + 3.16, 0); T.solids.push([x, 0, 0.3]); torch(T, s * 3.8, 1.5, 2.3, night); }
      if (night) torch(T, 1.6, -9.3, 2.1);          // (the chief kneels behind it, seen from the gate: his face is lit from the front)
      { const y = T.y(0, 0); T.box(WOOD, 4.6, 0.2, 0.22, 0, y + 2.75, 0); T.box(0xc2a45c, 5, 0.1, 0.7, 0, y + 2.95, 0); if (!broken) for (let i = 0; i < 15; i++) part(T.P, new THREE.OctahedronGeometry(1).scale(0.07, 0.15, 0.02), i % 3 ? 0x6f7f3c : 0xd08a30, -1.75 + i * 0.25, y + 2.62 - 0.05 * (i % 2), 0.14); }
      const leaf = (s, a, lie = 0) => { for (let i = 0; i < 6; i++) { const d = 0.17 + i * 0.32, x = s * (1.92 - Math.cos(a) * d), z = -Math.sin(a) * d, y = T.y(s * 1.9, 0); if (lie) T.box(i % 2 ? WOOD : 0x7a5632, 0.3, 0.06, 2.0, s * 1.5 + (i - 3) * 0.33, T.y(s * 1.5, 1.8) + 0.05 + 0.02 * (i % 2), 1.9 + 0.1 * (i % 3), 0.25); else T.box(i % 2 ? WOOD : 0x7a5632, 0.3, 2.05, 0.06, x, y + 0.12, z, s * a); } if (!lie) for (const h of [0.5, 1.6]) T.box(DARK, 1.85, 0.12, 0.1, s * (1.92 - Math.cos(a) * 0.95), T.y(s * 1.9, 0) + h, -Math.sin(a) * 0.95 + 0.07, s * a); };
      if (shut) { leaf(-1, 0); leaf(1, 0); T.box(DARK, 4.2, 0.16, 0.14, 0, T.y(0, 0) + 1.05, 0.14); for (let x = -1.6; x <= 1.7; x += 0.55) T.solids.push([x, 0, 0.34]); } else if (broken) { leaf(-1, 0, 1); leaf(1, 0, 1); }          // (both lie there: one that stood hid the fight in the gate)
      else { leaf(-1, 1.45); leaf(1, 1.45); T.solids.push([-1.85, -0.9, 0.3], [1.85, -0.9, 0.3], [-1.85, -1.6, 0.3], [1.85, -1.6, 0.3]); }
      // the step on the wall where Kshema likes to stand; free: a spear leans there, and flowers
      { const y = T.y(-6.4, 0.9); T.box('mud', 2.4, 0.42, 0.9, -6.4, y, 0.85); T.solids.push([-7, 0.85, 0.5], [-5.8, 0.85, 0.5]); if (/free/.test(state)) { T.stick(WOOD, [-6.1, y + 0.42, 0.9], [-6.25, y + 2.3, 0.2], 0.02, 0.018, 6); part(T.P, new THREE.ConeGeometry(0.045, 0.24, 4), 0x8d8f92, -6.27, y + 2.42, 0.16); for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; part(T.P, new THREE.IcosahedronGeometry(0.045, 0), i % 3 ? 0xe08a24 : 0xf2ead8, -6.6 + Math.cos(a) * 0.2, y + 0.46, 0.9 + Math.sin(a) * 0.16); } } }
    },
  },
  ll_school: { see: 150, keep: 200, state: stateOf7.school, make(T) { T.fire(-8.4, 4.8, 0.75, 'hearth'); for (const [x, z] of [[-6.6, -7], [11.6, -1.6], [26, -5.4], [35.4, -7.6], [-17.6, -24.4], [-29.6, -26]]) torch(T, x, z, 2.4); } },
  ll_store: { see: 150, keep: 200, state: stateOf7.storeroom, make(T, state) {
    if (state === 'whole') { T.shed(0, 0, 10, 4.4, 0, { h: 2.3, walls: true }); T.thing('jar', 3.4, 3.2); T.thing('jar', 4.2, 3.1); return; }
    // burnt out: the walls stand, black posts, a beam that fell in
    T.wall(-5, -2.1, 5, -2.1, 2.1, 0.32); T.wall(-5, -2.1, -5, 2.1, 1.9, 0.32); T.wall(5, -2.1, 5, 2.1, 1.5, 0.32); T.wall(-5, 2.1, -0.6, 2.1, 1.7, 0.32); T.wall(0.6, 2.1, 5, 2.1, 1.2, 0.32);
    for (const [x, z, h, a] of [[-3.2, -1.2, 2.7, 0.1], [0.4, -1.4, 3.1, -0.12], [3.1, -1, 2.2, 0.2], [-1.6, 1.2, 1.6, -0.3]]) { const y = T.y(x, z); T.stick(0x17110d, [x, y - 0.1, z], [x + a, y + h, z], 0.12, 0.07, 6); }
    { const y = T.y(0, 0); T.stick(0x1c1410, [-3.6, y + 0.25, 0.9], [2.8, y + 1.5, -1.1], 0.13, 0.1, 6); T.box(0x15100d, 8.6, 0.12, 3.2, 0, y + 0.03, 0); } } },
  ll_kennels: { see: 120, keep: 160, state: stateOf7.kennels, make(T, state) { const night = /night/.test(state); torch(T, -10, -4, 2.3, night); torch(T, -4, 5.6, 2.3, night); torch(T, 2.6, -4.4, 2.3, night); T.thing('hay', -5.4, -9.4, 0.5); T.solids.push([-5.4, -9.4, 1.1]); } },
};
