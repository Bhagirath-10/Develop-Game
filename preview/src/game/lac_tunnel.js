// The miner's tunnel under the house of lac (ch04, docs/design/26-big-missions.md, 5.5): a crooked passage of earth, propped with
// timber, 156 m from the hole under the hall (-z) to the last wall of earth (+z).  It stands on the open land between the house and
// the thicket and is there only while somebody of the story is in it: from inside nobody sees that no hill lies over it.
//   half(z), mid(z), roof(z)   how wide, how crooked and how high it is there: the walls, the people and the fire all go by them
// Cost: the passage 1 draw and about 9,000 triangles, its lamps 1; the camera's own walls are never drawn.
import * as THREE from 'three';
import { part } from './prop_plain.js';

const PI = Math.PI, bump = (z, at, w) => Math.exp(-(((z - at) / w) ** 2)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const END = 78, HOLE = -72, FALL = -18, BEAM = 26, WALL = 74;          // where the ladder stands, somebody falls, the beam comes down, the last earth is
export const mid = (z) => 1.9 * Math.sin((z + 78) / 156 * PI * 7) * clamp((78 - Math.abs(z)) / 12, 0, 1);
export const half = (z) => 1.42 + 1.25 * bump(z, HOLE, 5) + 0.9 * bump(z, BEAM, 4.5) + 0.8 * bump(z, WALL - 2, 5);
export const roof = (z) => 2.25 + 0.75 * bump(z, HOLE, 5) + 0.35 * bump(z, BEAM, 4.5) + 0.2 * bump(z, WALL - 2, 5);
// the place across the passage nearest to x (r: room a man takes)
export const inside = (x, z, r = 0.35) => { const m = mid(clamp(z, -END, END)), h = half(z) - r; return clamp(x, m - h, m + h); };
// the way of the passage at z: a unit vector [x, z]
export const along = (z) => { const d = mid(z + 0.5) - mid(z - 0.5), l = Math.hypot(d, 1); return [d / l, 1 / l]; };
// the lamps in their small holes: many on the way to the beam, two behind it (it is dark there)
export const LAMPS = [-73.5, -60, -47, -34, -21, -8, 5, 17.5, 30.5, 71].map((z, i) => [z, i % 2 ? 1 : -1]);

const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
// the skin of the passage: a round at every step along it, from the floor over the vault to the floor
function skin(step, n, shrink, rough) {
  const R = rnd(11), pos = [], ix = [], rings = Math.round(2 * END / step), w = n + 1;
  for (let i = 0; i <= rings; i++) {
    const z = -END + i * step, m = mid(z), h = half(z) - shrink, H = roof(z) - shrink;
    for (let k = 0; k <= n; k++) { const a = PI * k / n, c = Math.cos(a), s = Math.sin(a), q = rough * (R() - 0.5), sq = (v, p) => Math.sign(v) * Math.abs(v) ** p; pos.push(m - (h + q) * sq(c, 0.55), Math.max(-0.05, (H + q) * sq(s, 0.75)) - (k === 0 || k === n ? 0.12 : 0), z + (k % 2 ? 0.3 : 0) * rough); }
  }
  for (let i = 0; i < rings; i++) for (let k = 0; k < n; k++) { const a = i * w + k, b = a + 1, c = a + w, d = c + 1; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// both ends are shut: a plug of earth
function plug(z, way) { const g = new THREE.PlaneGeometry(half(z) * 2 + 1.4, roof(z) + 1, 7, 5), p = g.attributes.position, R = rnd(5); for (let i = 0; i < p.count; i++) p.setZ(i, (R() - 0.5) * 0.5); if (way < 0) g.rotateY(PI); g.translate(mid(z), roof(z) / 2, z); g.computeVertexNormals(); return g; }

const EARTH = 0x7d6044, FLOOR = 0x5f4a36, WOOD = 0x6b4a2c, OLD = 0x57391f;
export const tunnelSet = {
  see: 190, keep: 260, level: true, floor: { x: 0, z: 0, w: 14, d: 164 }, bare: [0, 0, 15, 166],
  state: (g) => (tunnelOn(g) ? (g.runner.ctx.stage.id === 'under_floor' ? 'dig' : 'on') : null),
  make(T, state) {
    const n0 = T.P.length; part(T.P, skin(1.3, 12, 0, 0.26), EARTH, 0, 0, 0); part(T.P, plug(-END + 1, 1), EARTH, 0, 0, 0); part(T.P, plug(END - 0.6, -1), EARTH, 0, 0, 0);
    // the floor, trodden by the baskets of a year
    for (let i = 0; i < 104; i++) { const z0 = -END + i * 1.5, z1 = z0 + 1.5, a = mid(z0), b = mid(z1), h0 = half(z0) + 0.35, h1 = half(z1) + 0.35, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([a - h0, 0, z0, a, 0, z0, a + h0, 0, z0, b - h1, 0, z1, b, 0, z1, b + h1, 0, z1], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2)); g.setIndex([0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5]); part(T.P, g, FLOOR, 0, 0.005, 0); }
    // stones and roots in the earth
    const R = rnd(23); for (let i = 0; i < 46; i++) { const z = -76 + i * 3.3 + R(), k = R() < 0.5 ? -1 : 1, h = 0.2 + R() * 1.1; part(T.P, new THREE.DodecahedronGeometry(0.1 + R() * 0.16, 0), 0x776a58, mid(z) + k * (half(z) + 0.02), h, z, R() * 3, R() * 3); }
    for (let i = 0; i < 30; i++) { const z = -70 + i * 4.7 + R() * 2, x = mid(z) + (R() - 0.5) * half(z), l = 0.25 + R() * 0.45; part(T.P, new THREE.CylinderGeometry(0.012, 0.004, l, 4), 0x4b3620, x, roof(z) - l / 2 + 0.05, z, (R() - 0.5) * 0.7, 0, (R() - 0.5) * 0.7); }
    const c = (g, q) => { const p = g.attributes.position, a = g.attributes.color; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); let w = 0; for (const [lz, k] of LAMPS) { const dz = z - lz, dx = p.getX(i) - mid(lz) - k * half(lz), dy = y - 1.5; w += 0.95 * Math.exp(-(dz * dz + dx * dx + dy * dy) / 7); } const s = (q ? 0.42 + 0.2 * R() : 0.55) * (1 - 0.3 * clamp(y / 2.6, 0, 1)) + Math.min(0.75, w); a.setXYZ(i, a.getX(i) * s * (1 + 0.16 * Math.min(1, w)), a.getY(i) * s, a.getZ(i) * s * (1 - 0.2 * Math.min(1, w))); } };
    // the props: two posts and a beam every few steps, none quite straight; the camera sees through them
    T.open(() => { for (let z = -68; z < 73; z += 5.2) { if (Math.abs(z - BEAM) < 3) continue; const m = mid(z), h = half(z) - 0.13, H = roof(z) - 0.22, l = (R() - 0.5) * 0.16; for (const k of [-1, 1]) T.stick(R() < 0.5 ? WOOD : OLD, [m + k * h, -0.1, z], [m + k * (h - 0.16), H, z + l], 0.085, 0.075, 6); T.stick(WOOD, [m - h - 0.1, H + 0.03, z + l], [m + h + 0.1, H - 0.02, z + l], 0.1, 0.09, 6); } });
    // the ladder up into the hall, and the red light of the hall in the hole over it
    if (state !== 'dig') { const z = -75.6, x = mid(z); for (const k of [-0.28, 0.28]) T.stick(WOOD, [x + k, 0, z + 0.5], [x + k, 3.1, z - 0.25], 0.045, 0.04, 6); for (let i = 1; i < 8; i++) T.stick(WOOD, [x - 0.3, i * 0.38, z + 0.5 - i * 0.092], [x + 0.3, i * 0.38, z + 0.5 - i * 0.092], 0.028, 0.028, 5); }
    for (const [z, k] of LAMPS) { const x = mid(z) + k * (half(z) - 0.12), y = 1.42; part(T.P, new THREE.CylinderGeometry(0.1, 0.045, 0.07, 8), 0x9a5b3a, x, y, z); T.stick(WOOD, [x + k * 0.25, y - 0.06, z], [x - k * 0.06, y - 0.04, z], 0.025, 0.025, 5); T.flame(x, y + 0.04, z, 0.15, 'torch'); }
    for (const [z, k] of [[-70.5, 1], [-69.4, 1], [-67.6, -1]]) T.thing('basket', mid(z) + k * (half(z) - 0.42), z, 0, null, 0x775c40);
    for (let i = n0; i < T.P.length; i++) if (T.P[i].attributes.color) c(T.P[i], T.P[i].attributes.position.count > 200);
    // nobody walks through the earth, and the camera stays in the passage
    for (let z = -END; z <= END; z += 1.25) for (const k of [-1, 1]) T.solids.push([mid(z) + k * (half(z) + 1.12), z, 1.05]);
    for (const [z, k] of [[-END, -1], [END - 0.6, 1]]) for (const x of [-1.8, 0, 1.8]) T.solids.push([mid(z) + x, z + k * 0.9, 1.05]);
    const veil = skin(3, 8, 0.12, 0); part(T.veils || (T.veils = []), veil.toNonIndexed(), EARTH, 0, 0, 0);
  },
};
// the parts of the mission that are played under the earth
export const UNDER = /^(under_floor|the_run|the_beam)$/;
export function tunnelOn(g) { const R = g.runner, c = R && R.state !== 'idle' && g.def && g.def.id === 'ch04_deed_the_tunnel' && R.ctx; return !!(c && c.stage && UNDER.test(c.stage.id)); }
