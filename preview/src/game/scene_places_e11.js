// The places of two last missions of Bhanu (docs/design/28-endings.md, package E11), standing only while their mission runs:
//   tf_heap    "Two Old Fools": the heap of old wheels beside the arena road; the good one lies under Ashu till it is paid for
//   tf_camp    the camp of the two old drivers: their fire, straw, harness, and Bhanu's car on one wheel, then on two
//   tf_wall    the low mud wall at the line of the race, for the children to sit on
//   sr_halt    "The Song on the Road": the drivers' fire at the relay, logs to sit on
//   sr_lane    the sutas' lane at dusk: three lamps on posts, the steps of old Radha's door
//   sr_block   the tree across the road at night, torches
//   sr_steps   the river steps before dawn: the broken lute, a folded cloth on the place that stays free, small lamps
// What each shows is read from the mission's stage and its flags (stateOf; preview/test_last_missions_e11.mjs reads it too).
// Metres round the place: x east, z south.
import * as THREE from 'three';
import { part } from './prop_plain.js';

const PI = Math.PI, on = (g, id) => !!(g.runner && g.runner.state !== 'idle' && g.def && g.def.id === id), V = (x, y, z) => new THREE.Vector3(x, y, z);
export const FOOLS = 'ch18_end_two_old_fools', SONG = 'ch18_end_the_song_on_the_road';
const WOOD = 0x6b4a2c, DARK = 0x4a321e, PALE = 0x8a6a44, STONE = 0x8d8574, RED = 0x9c2f22, OCHRE = 0xb8862f, STRAW = 0xc2a45c, LINEN = 0xe6dcc4, CLAY = 0x9a5b3a, MUD = 0x9a7a54, GOLD = 0xc9973a;
const stageOf = (g) => (g.runner.ctx && (g.runner.ctx.stageId || (g.runner.ctx.stage && g.runner.ctx.stage.id))) || '', flagOf = (g, f) => (g.flags ? g.flags.get(f) : undefined);
// (he has not yet laid the broken lute on the free place)
const laying = (g) => stageOf(g) === 'the_steps' && ((g.runner.tracker && g.runner.tracker.active) || []).some((o) => o.def && o.def.id === 'lay' && o.state !== 'completed' && o.state !== 'done');
export const stateOf = {
  heap: (g) => (!on(g, FOOLS) ? null : stageOf(g) === 'the_bet' ? 'sat on' : /^(roll_home|calm_them)$/.test(stageOf(g)) ? 'taken' : null),
  camp: (g) => { if (!on(g, FOOLS)) return null; const s = stageOf(g); return s === 'the_bet' || s === 'roll_home' ? 'one wheel' : s === 'calm_them' || s === 'the_lies' || /^strap_/.test(s) ? 'two wheels' : null; },
  wall: (g) => (on(g, FOOLS) && !/^(the_bet|roll_home|calm_them|the_lies|strap_\w+)$/.test(stageOf(g)) ? 'wall' : null),
  halt: (g) => (on(g, SONG) && /^(the_free_place|the_halt|verse_driver|verse_left|verse_spoil|the_boast|mend_strap|the_duel|verse_race)$/.test(stageOf(g)) ? 'fire' : null),
  lane: (g) => (on(g, SONG) && /^(the_flame|the_door|the_offer)$/.test(stageOf(g)) ? 'lamps' : null),
  block: (g) => (on(g, SONG) && /^(the_hunt|the_block|the_lute|the_pieces|the_captain)$/.test(stageOf(g)) ? 'tree' : null),
  steps: (g) => (on(g, SONG) && /^(the_steps|the_hands|the_water|the_song)$/.test(stageOf(g)) ? (laying(g) ? 'empty' : 'laid') : null),
};
// a wheel lying flat
const flat = (T, x, z, r = 0.56, lift = 0.06) => { const y = T.y(x, z) + lift; part(T.P, new THREE.TorusGeometry(r, 0.05, 5, 22), DARK, x, y, z, PI / 2); part(T.P, new THREE.CylinderGeometry(0.1, 0.1, 0.22, 8), WOOD, x, y, z); for (let i = 0; i < 3; i++) part(T.P, new THREE.CylinderGeometry(0.02, 0.02, r * 2, 4), PALE, x, y, z, PI / 2, 0, i * PI / 3); };
// an old light car, its pole on the ground; wheels: 1 or 2
function oldCar(T, x, z, ry, wheels) {
  const m = new THREE.Matrix4(), P = [], tilt = wheels < 2 ? 0.2 : 0, y = T.y(x, z); part(P, new THREE.BoxGeometry(1.15, 0.07, 1.05), WOOD, 0, 0.62, 0); for (const s of [-1, 1]) { part(P, new THREE.BoxGeometry(0.05, 0.55, 1.0), OCHRE, s * 0.56, 0.92, 0); part(P, new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6).rotateX(PI / 2), DARK, s * 0.56, 1.22, 0); }
  part(P, new THREE.BoxGeometry(1.1, 0.62, 0.05), RED, 0, 0.95, 0.52); part(P, new THREE.CylinderGeometry(0.035, 0.045, 3.1, 7).rotateX(PI / 2 + 0.18), DARK, 0, 0.36, 2.0); part(P, new THREE.CylinderGeometry(0.045, 0.045, 1.75, 7).rotateZ(PI / 2), DARK, 0, 0.58, 0);
  for (const s of wheels < 2 ? [1] : [-1, 1]) { part(P, new THREE.TorusGeometry(0.56, 0.045, 5, 22).rotateY(PI / 2), DARK, s * 0.82, 0.58, 0); part(P, new THREE.CylinderGeometry(0.09, 0.09, 0.2, 8).rotateZ(PI / 2), WOOD, s * 0.82, 0.58, 0); for (let i = 0; i < 3; i++) part(P, new THREE.CylinderGeometry(0.018, 0.018, 1.1, 4).rotateX(i * PI / 3), PALE, s * 0.82, 0.58, 0); }
  m.compose(V(x, y - (wheels < 2 ? 0.14 : 0), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, tilt, 'YXZ')), V(1, 1, 1)); for (const g of P) T.P.push(g.applyMatrix4(m)); T.solids.push([x, z, 0.9]);
  if (wheels < 2) { part(T.P, new THREE.CylinderGeometry(0.2, 0.24, 0.5, 8), DARK, x - 0.78 * Math.cos(ry), y + 0.2, z + 0.78 * Math.sin(ry)); }
}
// a lute on the ground: a gourd, a neck.  broken: the neck lies beside it, the strings hang
function lute(T, x, z, ry, broken, lift = 0.1) {
  const m = new THREE.Matrix4(), P = [], y = T.y(x, z) + lift; part(P, new THREE.SphereGeometry(0.2, 10, 7).scale(1, 0.62, 1.15), 0xb9823f, 0, 0.06, 0); part(P, new THREE.CylinderGeometry(0.15, 0.15, 0.015, 12), 0xd9b87c, 0, 0.17, 0); if (broken) { part(P, new THREE.BoxGeometry(0.06, 0.05, 0.34), DARK, 0, 0.1, 0.32, 0.1); part(P, new THREE.BoxGeometry(0.06, 0.05, 0.5), DARK, 0.3, 0.02, 0.55, 0, 0.9); for (const k of [-1, 0, 1]) part(P, new THREE.CylinderGeometry(0.003, 0.003, 0.5, 3), GOLD, 0.06 * k, 0.13, 0.42, 1.2, 0.5 * k); } else { part(P, new THREE.BoxGeometry(0.06, 0.05, 0.86), DARK, 0, 0.12, 0.58); part(P, new THREE.BoxGeometry(0.1, 0.06, 0.16), WOOD, 0, 0.1, 1.05); }
  m.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(1, 1, 1)); for (const g of P) T.P.push(g.applyMatrix4(m));
}
const bowl = (T, x, z, lit = true, lift = 0) => { const y = T.y(x, z) + lift; part(T.P, new THREE.SphereGeometry(0.085, 8, 4, 0, 6.3, 1.5, 1.6), CLAY, x, y + 0.09, z); if (lit) T.flame(x, y + 0.1, z, 0.13, 'hand'); };
const log = (T, x, z, ry, l = 1.7) => { part(T.P, new THREE.CylinderGeometry(0.17, 0.19, l, 8).rotateZ(PI / 2), DARK, x, T.y(x, z) + 0.15, z, 0, ry, 0); };

export const SETS_E11 = {
  tf_heap: {
    see: 120, keep: 160, state: stateOf.heap,
    make(T, state) {
      // (the three to knock on stand against a rail; the others lie as they fell)
      for (const [x, z, ry] of [[-3.5, -5.6, 0.3], [-6.4, -1.3, 1.5], [-4.6, 4.5, 2.5]]) { const c = Math.cos(ry), s = Math.sin(ry), y = T.y(x, z); T.wheel(x, z, ry, 0.2, 0, 0.56); T.stick(WOOD, [x - c * 0.9 - s * 0.35, y, z + s * 0.9 - c * 0.35], [x - c * 0.9 - s * 0.35, y + 0.9, z + s * 0.9 - c * 0.35], 0.05); T.stick(WOOD, [x + c * 0.9 - s * 0.35, y, z - s * 0.9 - c * 0.35], [x + c * 0.9 - s * 0.35, y + 0.9, z - s * 0.9 - c * 0.35], 0.05); T.stick(WOOD, [x - c * 1.1 - s * 0.35, y + 0.82, z + s * 1.1 - c * 0.35], [x + c * 1.1 - s * 0.35, y + 0.82, z - s * 1.1 - c * 0.35], 0.045); T.solids.push([x - s * 0.3, z - c * 0.3, 0.7]); }
      for (const [x, z, r, l] of [[-8.4, 2.4, 0.56, 0.05], [-8.2, 2.9, 0.5, 0.17], [-7.9, 2.5, 0.54, 0.29], [-9.2, 0.6, 0.5, 0.05], [-8, -3.6, 0.52, 0.05]]) flat(T, x, z, r, l); T.solids.push([-8.3, 2.5, 0.8]); T.wheel(-9.6, -2.4, 0.9, 0.6, 0, 0.5, true); T.box(WOOD, 2.2, 0.12, 0.16, -7.4, T.y(-7.4, 5) + 0.02, 5, 0.5); T.box(DARK, 1.6, 0.1, 0.14, -6.8, T.y(-6.8, 5.5) + 0.02, 5.5, -0.3);
      if (state === 'sat on') { flat(T, 0, 0, 0.58, 0.16); part(T.P, new THREE.DodecahedronGeometry(0.16), STONE, 0.1, T.y(0, 0) + 0.03, 0); } T.thing('jar', 1.3, 0.8);
    },
  },
  tf_camp: {
    see: 140, keep: 180, state: stateOf.camp,
    make(T, state) {
      T.fire(0, 0, 0.55); log(T, 2, 0.9, 1.1); log(T, 0.4, -2.2, 0.1); T.thing('bundle', -3.4, 1.6, 0.4); T.thing('jar', 1.7, -1.7); T.thing('jar', 0.9, 0.7); T.lay(STRAW, 1.7, 1.5, -1.9, 0.8, 0.5); oldCar(T, 7, 0.1, 0.25, state === 'one wheel' ? 1 : 2);
      // the harness rail, and a post for each horse
      for (const [x, z] of [[-8.9, -4.2], [-9.3, 3.9]]) { const y = T.y(x, z); T.stick(WOOD, [x, y, z], [x, y + 1.3, z], 0.07, 0.06, 7); part(T.P, new THREE.TorusGeometry(0.09, 0.02, 4, 10), OCHRE, x, y + 1.1, z + 0.08); } T.box(STRAW, 0.9, 0.24, 0.6, -6.4, T.y(-6.4, 4.4), 4.4, 0.5); T.box(STRAW, 0.9, 0.24, 0.6, -6.6, T.y(-6.6, -3.2), -3.2, 0.2);
    },
  },
  tf_wall: {
    see: 220, keep: 260, state: stateOf.wall,
    make(T) { for (const [a, b] of [[-28, -14], [-14, 0], [0, 14], [14, 28]]) { const za = a, zb = b; T.wall(0, za, 0, zb, 1.3, 0.5); } for (const z of [-27, -9, 9, 27]) T.flag(-1.2, z, 5.2, z % 2 ? RED : OCHRE, 1.7); },
  },
};
export { lute, bowl, log, oldCar, LINEN, MUD, GOLD };
// ---- The Song on the Road
Object.assign(SETS_E11, {
  sr_halt: {
    see: 130, keep: 170, state: stateOf.halt,
    make(T) { T.fire(0, 0, 0.7); log(T, -3.6, -2.2, 0.9, 2.2); log(T, -2.4, 4.4, -0.5, 2.2); log(T, 2.9, 2.3, 2.1, 1.5); T.box(STRAW, 1.0, 0.3, 0.7, 5.6, T.y(5.6, -3), -3, 0.3); T.thing('jar', -1.3, -2.1); T.thing('jar', -1.7, -2.4); T.thing('jar', 0.8, -0.8); T.thing('bundle', 4.4, 3.6, 0.8); T.wheel(5.9, 1.2, 1.1, 0.25, 0, 0.56); T.solids.push([-3.6, -2.2, 0.8], [-2.4, 4.4, 0.8], [5.9, 1.2, 0.5]); },
  },
  sr_lane: {
    see: 130, keep: 170, state: stateOf.lane,
    make(T, state) {
      // the neighbour's stove, and the three lamps on the way to Radha's door (the places loc_sr_lamp_1 .. 3 from loc_sr_stove)
      const y = T.y(0, 0); part(T.P, new THREE.CylinderGeometry(0.42, 0.5, 0.42, 10), MUD, 0.5, y + 0.2, 0.5); part(T.P, new THREE.BoxGeometry(0.3, 0.24, 0.2), 0x1c120a, 0.5, y + 0.14, 0.05); T.flame(0.5, y + 0.42, 0.5, 0.3, 'hearth'); T.solids.push([0.5, 0.5, 0.5]); T.thing('jar', 1.5, 0.8); T.thing('jar', 1.7, -0.3);
      for (const [x, z] of [[-6.9, -19.4], [-7.3, -40.4], [-31.4, -60.6]]) { const g = T.y(x, z); part(T.P, new THREE.CylinderGeometry(0.16, 0.24, 0.95, 8), MUD, x, g + 0.45, z); part(T.P, new THREE.CylinderGeometry(0.26, 0.2, 0.1, 8), CLAY, x, g + 0.95, z); T.flame(x, g + 1.03, z, 0.2, 'hand'); T.solids.push([x, z, 0.3]); }
      void state;
    },
  },
  sr_block: {
    see: 120, keep: 160, state: stateOf.block,
    make(T) {
      const y = T.y(0, 0); part(T.P, new THREE.CylinderGeometry(0.3, 0.42, 13, 9).rotateZ(PI / 2), DARK, 0, y + 0.4, 0, 0, 0.12, 0); for (let i = 0; i < 11; i++) { const x = -5.6 + i * 0.95, a = i * 2.3; part(T.P, new THREE.CylinderGeometry(0.03, 0.08, 1.5 + (i % 3) * 0.5, 5), WOOD, x + 0.2 * Math.sin(a), y + 0.9, Math.cos(a) * 0.5, Math.cos(a) * 0.9, 0, Math.sin(a) * 0.6); }
      for (let i = 0; i < 9; i++) part(T.P, new THREE.IcosahedronGeometry(0.62 + 0.2 * (i % 3), 0).scale(1, 0.72, 1), i % 2 ? 0x3c4a24 : 0x2f3d1e, -7.2 + (i % 4) * 0.7, y + 0.6 + 0.35 * (i % 3), -1.4 + (i % 5) * 0.7, i, i * 2); for (let x = -7; x <= 6; x += 1) T.solids.push([x, -0.12 * x * 0, 0.55]);
      for (const x of [-4.6, 4.8]) { const g = T.y(x, 1.2); T.stick(WOOD, [x, g - 0.1, 1.2], [x, g + 1.9, 1.2], 0.05, 0.04, 6); T.flame(x, g + 1.95, 1.2, 0.4, 'fire'); }
    },
  },
  sr_steps: {
    see: 130, keep: 170, state: stateOf.steps,
    make(T, state) {
      // the stone he sits on, and beside it the place that stays free: a folded cloth, the broken lute on it
      const y = T.y(0, 0); part(T.P, new THREE.DodecahedronGeometry(0.55, 1).scale(1.3, 0.55, 0.9), STONE, 0.5, y + 0.12, 0.6, 0, 0.4); T.solids.push([0.5, 0.6, 0.5]); T.box(LINEN, 0.78, 0.07, 0.56, 0.3, T.y(0.3, -0.75) + 0.02, -0.75, 0.2); T.box(RED, 0.8, 0.02, 0.1, 0.3, T.y(0.3, -0.75) + 0.085, -0.55, 0.2); if (state === 'laid') lute(T, 0.1, -0.8, 1.2, true, 0.1);
      for (const [x, z] of [[1.6, -2.2], [1.9, 1.9], [1.2, 4.3], [1.4, -5.2]]) bowl(T, x, z); T.thing('jar', -0.8, 2.3); T.thing('basket', -0.4, 4.9);
    },
  },
});
