// The land's towns, villages and camps (src/land): every place of the plan that has no built tile is made here from
// its kind and size, from a few simple pieces drawn many times (instanced): the capitals and towns with a wall of
// mud brick on an earth bank, towers, four gates at the four quarters (the moat is cut in the ground, height.js), the
// king's house north of the middle (Arthashastra), a market square in the middle, houses of mud and thatch along a
// grid of streets; villages of thatched houses and round huts round an open ground with a well; herders' camps of
// low huts and cattle pens; hermitages of leaf huts round a fire altar (no temples: the epic's time); camps of tents;
// the war camps of Kurukshetra once the war is near.  Boats wait at the ferries.  Made when the hero comes near a
// place and taken away when he leaves; the walls and houses are solid (wallAhead).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash2 } from './noise.js';
import { seenOnly, unseen } from '../render/in_view.js';
import { photoTexture } from '../materials.js';
import { WATER_Y } from './spec.js';
import { townSteps, terraced } from './town_plans.js';
import { TOWN_PIECES } from './town_pieces.js';
import { FAR_PIECES } from './town_pieces_far.js';

// ---------------------------------------------------------------- the pieces (1 m units, standing on 0, centred)
const S2L = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const C = (r, g, b) => [S2L(r), S2L(g), S2L(b)];
const MUD = C(176, 142, 104), MUD_D = C(140, 108, 78), LIME = C(226, 214, 190), THATCH = C(168, 136, 82), THATCH_D = C(120, 96, 58),
  BRICK = C(152, 108, 80), TILE = C(150, 70, 48), CLOTH = C(214, 198, 168), CLOTH_R = C(160, 60, 44), WOOD = C(96, 70, 46), OLD = C(128, 104, 78), LEAF = C(104, 112, 62),
  STONE = C(150, 140, 124), EARTH = C(130, 104, 74);
// the kind of surface of a colour (the town material draws its detail by it): 0 plaster or cloth, 1 brick, 2 thatch
// or leaves, 3 wood, 4 roof tiles, 5 stone, 6 earth
const SURF = new Map([[BRICK, 1], [THATCH, 2], [THATCH_D, 2], [LEAF, 2], [WOOD, 3], [OLD, 3], [TILE, 4], [STONE, 5], [EARTH, 6]]);
function paint(g, col) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3), sf = new Float32Array(n).fill(SURF.get(col) || 0);
  for (let i = 0; i < n; i++) { a[i * 3] = col[0]; a[i * 3 + 1] = col[1]; a[i * 3 + 2] = col[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('surf', new THREE.BufferAttribute(sf, 1)); if (g.attributes.uv) g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}
const box = (w, h, d, x, y, z, col) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), col);
// a hip roof: a box's top as a low pyramid frustum
function hip(w, d, h, y, col, top = 0.3) {
  const g = new THREE.CylinderGeometry(top * 0.7071, 0.7071, h, 4, 1).rotateY(Math.PI / 4).scale(w, 1, d).translate(0, y + h / 2, 0);
  return paint(g, col);
}
const merge = (list) => { const g = mergeGeometries(list); g.computeVertexNormals(); return g; };
// a ridge tent or a leaf hut: a prism, its ridge along z, 1 wide and 1 high, standing on 0
function prism(col, ridge = 1) {
  const A = [-0.5, 0], B = [0.5, 0], T = [0, ridge], z0 = -0.5, z1 = 0.5, p = [];
  const tri = (a, b, c) => p.push(...a, ...b, ...c);
  tri([A[0], A[1], z1], [B[0], B[1], z1], [T[0], T[1], z1]); tri([B[0], B[1], z0], [A[0], A[1], z0], [T[0], T[1], z0]);
  tri([B[0], B[1], z1], [B[0], B[1], z0], [T[0], T[1], z0]); tri([B[0], B[1], z1], [T[0], T[1], z0], [T[0], T[1], z1]);
  tri([A[0], A[1], z0], [A[0], A[1], z1], [T[0], T[1], z1]); tri([A[0], A[1], z0], [T[0], T[1], z1], [T[0], T[1], z0]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
  return paint(g, col);
}
// a bank along x, 1 long: half its depth at the top and at the foot, its height
const bank = (top, foot, h) => { const g = new THREE.BoxGeometry(1, h, 2 * foot).translate(0, h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > h / 2) p.setZ(i, Math.sign(p.getZ(i)) * top); g.computeVertexNormals(); return g; };
// half the ground a wall and a tower take, of their width and depth: the wall's sloping bank of earth and the tower's slope are
// as solid as they look (he walked a metre and a half into the bank, and the camera saw it from the inside)
const TAKES = { wall: [0.5, 0.78], tower: [0.72, 0.72] };
export const PIECES = {
  // a flat-roofed house of mud: walls, a roof of beams and earth with a low parapet, a dark door
  flat: () => merge([box(1, 1, 1, 0, 0, 0, MUD), box(1.06, 0.08, 1.06, 0, 1, 0, MUD_D), box(0.18, 0.55, 0.02, 0, 0, 0.51, WOOD)]),
  // a thatched house: mud walls, a deep thatch hip roof
  thatch: () => merge([box(1, 0.75, 1, 0, 0, 0, MUD), hip(1.35, 1.35, 0.6, 0.75, THATCH), box(0.18, 0.5, 0.02, 0, 0, 0.51, WOOD)]),
  // a house of two floors, lime-washed, a tiled roof (the capitals)
  tall: () => merge([box(1, 1, 1, 0, 0, 0, LIME), box(1.04, 0.05, 1.04, 0, 0.52, 0, BRICK), hip(1.25, 1.25, 0.35, 1, TILE, 0.15), box(0.16, 0.42, 0.02, 0, 0, 0.51, WOOD)]),
  // a round hut of mud and a conical thatch
  round: () => merge([paint(new THREE.CylinderGeometry(0.5, 0.52, 0.8, 9, 1).translate(0, 0.4, 0), MUD), paint(new THREE.ConeGeometry(0.72, 0.75, 9, 1).translate(0, 1.17, 0), THATCH)]),
  // a leaf hut of the hermitages (parnashala): a low A-frame of leaves and grass
  leaf: () => merge([prism(LEAF), box(0.3, 0.55, 0.02, 0, 0, 0.5, WOOD)]),
  // a tent: a ridge tent of cloth
  tent: () => merge([prism(CLOTH), ...[0.5, -0.5].map((z) => paint(new THREE.CylinderGeometry(0.026, 0.026, 1.08, 3, 1, true).translate(0, 0.54, z), WOOD))]),
  tentR: () => merge([paint(new THREE.ConeGeometry(0.6, 1, 8, 1).translate(0, 0.5, 0), CLOTH_R), paint(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 4).translate(0, 1.15, 0), WOOD)]),
  // a length of wall on its earth bank (the bank wider at the foot), a walk on top
  // (its bank of earth slopes to both sides and ends where the run ends: it was stretched with the run, and lay 3.6 m high across every gate)
  wall: () => merge([paint(bank(0.62, 0.78, 0.4), EARTH), box(1, 0.6, 0.55, 0, 0.4, 0, BRICK), box(1, 0.08, 0.6, 0, 1, 0, MUD_D)]),
  // a tower: wider at the foot, a parapet
  tower: () => merge([paint(new THREE.CylinderGeometry(0.62, 0.72, 1, 4, 1).rotateY(Math.PI / 4).scale(1.41, 1, 1.41).translate(0, 0.5, 0), BRICK), box(1.05, 0.12, 1.05, 0, 1, 0, MUD_D)]),
  // a stall of the market: posts and a cloth awning
  stall: () => merge([box(1, 0.06, 0.8, 0, 0.82, 0, CLOTH_R), box(0.05, 0.85, 0.05, 0.45, 0, 0.35, WOOD), box(0.05, 0.85, 0.05, -0.45, 0, 0.35, WOOD), box(0.05, 0.85, 0.05, 0.45, 0, -0.35, WOOD), box(0.05, 0.85, 0.05, -0.45, 0, -0.35, WOOD), box(0.9, 0.3, 0.5, 0, 0, 0, WOOD)]),
  // a river boat: a long hull, a little cabin of mats
  boat: () => { const R = [[-0.5, 0.52, 0.004, 0.4], [-0.36, 0.3, 0.075, 0.12], [-0.12, 0.22, 0.11, 0.01], [0.16, 0.22, 0.11, 0.01], [0.38, 0.33, 0.07, 0.13], [0.5, 0.62, 0.004, 0.46]], P = [], I = [], q = (L, a, b, c, d) => L.push(...a, ...b, ...c, ...a, ...c, ...d), tri = (L, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); g.computeVertexNormals(); return paint(g, c); };
    // (x: along it, the height of its edge, half its width there, the height of its keel: a hull of planks that is open, its two ends high)
    for (let i = 0; i < 5; i++) { const [x0, t0, w0, k0] = R[i], [x1, t1, w1, k1] = R[i + 1]; for (const e of [1, -1]) { const a = [x0, k0, 0], b = [x1, k1, 0], c = [x1, t1, w1 * e], d = [x0, t0, w0 * e], h = 0.05, a1 = [x0, k0 + h, 0], b1 = [x1, k1 + h, 0], c1 = [x1, t1, w1 * e * 0.86], d1 = [x0, t0, w0 * e * 0.86]; if (e > 0) { q(P, a, b, c, d); q(I, b1, a1, d1, c1); q(P, d, c, c1, d1); } else { q(P, b, a, d, c); q(I, a1, b1, c1, d1); q(P, c, d, d1, c1); } } }
    return merge([tri(P, WOOD), tri(I, OLD), ...[-0.22, 0.02, 0.27].map((x) => box(0.035, 0.03, 0.2, x, 0.17, 0, OLD)), paint(new THREE.CylinderGeometry(0.095, 0.095, 0.26, 7, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 2.1, 1).translate(-0.13, 0.19, 0), THATCH), box(0.5, 0.012, 0.012, 0.2, 0.235, 0.075, WOOD)]); },
  // a fence post of a cattle pen, a well, a fire altar of bricks, a banner on a pole, a pile of logs
  post: () => box(1, 1, 1, 0, 0, 0, WOOD),
  well: () => merge([paint(new THREE.CylinderGeometry(0.5, 0.5, 0.7, 10, 1, true).translate(0, 0.35, 0), BRICK), box(1.1, 0.06, 0.06, 0, 1.2, 0, WOOD), box(0.06, 1.25, 0.06, 0.5, 0, 0, WOOD), box(0.06, 1.25, 0.06, -0.5, 0, 0, WOOD)]),
  altar: () => merge([box(1, 0.2, 1, 0, 0, 0, BRICK), box(0.6, 0.2, 0.6, 0, 0.2, 0, BRICK)]),
  banner: () => merge([box(0.1, 1, 0.1, 0, 0, 0, WOOD), box(0.03, 0.32, 1.0, 0, 0.64, 0.52, CLOTH_R), box(0.07, 0.05, 1.02, 0, 0.6, 0.52, C(220, 180, 60))]),
  logs: () => merge([0, 1, 2].map((i) => paint(new THREE.CylinderGeometry(0.15, 0.15, 1, 6).rotateZ(Math.PI / 2).translate(0, 0.15 + i * 0.25, (i - 1) * 0.15), WOOD))),
  stone: () => box(1, 1, 1, 0, 0, 0, STONE),
  // by the road and in the camps: a parked bullock cart (bed with its boards, two solid wheels, axle, pole and yoke), stretched to 3.4 x 1.6 x 1.9 m: the
  // wheels are drawn narrower here, so that they are round there (1.1 m; they were 2.3 m long and 1.1 m high, near by a boat in the air).  The stone platform round a
  // sacred tree, a stone seat, a milestone with an ochre top
  cart: () => merge([box(1, 0.08, 0.5, 0, 0.42, 0, WOOD), box(1, 0.2, 0.025, 0, 0.5, 0.24, OLD), box(1, 0.2, 0.025, 0, 0.5, -0.24, OLD), box(0.012, 0.2, 0.46, 0.49, 0.5, 0, OLD),
    ...[-0.31, 0.31].flatMap((z) => [paint(new THREE.CylinderGeometry(0.34, 0.34, 0.045, 12).rotateX(Math.PI / 2).scale(1.6 / 3.4, 1, 1).translate(0.05, 0.34, z), OLD),
      ...[-0.055, 0.055].map((x) => box(0.016, 0.56, 0.06, 0.05 + x, 0.06, z, WOOD)), box(0.04, 0.085, 0.11, 0.05, 0.297, z, WOOD)]), box(0.03, 0.06, 0.62, 0.05, 0.31, 0, WOOD), box(0.9, 0.05, 0.045, 0.92, 0.38, 0, WOOD), box(0.025, 0.05, 0.9, 1.33, 0.4, 0, WOOD)]),
  shrine: () => merge([box(1, 0.35, 1, 0, 0, 0, STONE), box(0.72, 0.3, 0.72, 0, 0.35, 0, STONE), box(0.12, 0.28, 0.12, 0.42, 0.35, 0.42, C(180, 90, 50))]),
  seat: () => merge([box(1, 0.08, 0.4, 0, 0.38, 0, STONE), box(0.12, 0.38, 0.32, 0.38, 0, 0, STONE), box(0.12, 0.38, 0.32, -0.38, 0, 0, STONE)]),
  mile: () => merge([box(0.3, 0.9, 0.22, 0, 0, 0, STONE), box(0.31, 0.18, 0.23, 0, 0.9, 0, C(190, 100, 50))]),
  // a horse standing at the line (a round body, a neck that rises, a long head, four legs, mane and tail; 1 m units: scaled to 2.2 x 1.6 x 0.6)
  horse: () => { const B = C(110, 72, 44), D = C(62, 42, 28); return merge([paint(new THREE.SphereGeometry(0.5, 7, 4).scale(0.66, 0.36, 0.86).translate(-0.04, 0.62, 0), B), paint(new THREE.CylinderGeometry(0.055, 0.125, 0.36, 5, 1, true).scale(1, 1, 1.9).rotateZ(-0.62).translate(0.31, 0.82, 0), B), paint(new THREE.CylinderGeometry(0.035, 0.06, 0.26, 5, 1).scale(1, 1, 2.2).rotateZ(-2.15).translate(0.46, 0.92, 0), B), box(0.2, 0.05, 0.1, 0.26, 0.93, 0, D),
    ...[[-0.24, -0.26], [-0.24, 0.26], [0.2, -0.26], [0.2, 0.26]].map(([x, z]) => paint(new THREE.CylinderGeometry(0.036, 0.024, 0.52, 4, 1, true).scale(1, 1, 2.4).translate(x, 0.26, z), D)), paint(new THREE.ConeGeometry(0.05, 0.42, 4, 1, true).rotateX(Math.PI).scale(1, 1, 2).rotateZ(-0.25).translate(-0.4, 0.5, 0), D)]); },
  // a rack of spears and bows; a pavilion (four posts and a cloth roof); a rope on its posts; the guards' shelter
  rack: () => merge([box(0.06, 1, 0.06, -0.48, 0, 0, WOOD), box(0.06, 1, 0.06, 0.48, 0, 0, WOOD), box(1, 0.05, 0.08, 0, 0.75, 0, WOOD), ...[-0.35, -0.18, 0, 0.18, 0.35].map((x) => box(0.025, 1.25, 0.025, x, 0, 0.12, C(120, 96, 60)))]),
  canopy: () => merge([...[[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]].map(([x, z]) => box(0.04, 0.85, 0.04, x, 0, z, WOOD)), hip(1.05, 1.05, 0.2, 0.84, CLOTH_R, 0.1), box(1, 0.08, 1, 0, 0, 0, C(190, 160, 120))]),
  rope: () => merge([box(1, 0.045, 0.045, 0, 0.9, 0, C(200, 180, 140)), box(0.05, 1, 0.05, -0.49, 0, 0, WOOD), box(0.05, 1, 0.05, 0.49, 0, 0, WOOD)]),
  guard: () => merge([box(1, 0.15, 1, 0, 0, 0, STONE), ...[[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]].map(([x, z]) => box(0.07, 0.8, 0.07, x, 0.15, z, WOOD)), hip(1.15, 1.15, 0.25, 0.92, THATCH, 0.15), box(0.5, 0.3, 0.3, 0, 0.15, -0.3, WOOD)]),
  // a fence of sharpened stakes (a palisade run, 1 m long; a camp has over a thousand runs: four sides and no foot, or they alone are 60,000 triangles)
  stakes: () => merge([-0.4, -0.2, 0, 0.2, 0.4].map((x, i) => paint(new THREE.ConeGeometry(0.07, 1, 4, 1, true).translate(x, 0.5 + (i % 2) * 0.05, 0), WOOD))),
  // a landing on a river bank: stone steps going down into the water (1 m units: scaled to 6 x 1.4 x 5)
  ghat: () => merge([0, 1, 2, 3].map((k) => box(1, 0.25 + k * 0.25, 0.25, 0, -0.25, -0.375 + k * 0.25, STONE))),
  // a merlon of the battlements; the gatehouse (walls, small windows, a tiled roof); a gate's door leaf of planks
  merlon: () => box(1, 1, 1, 0, 0, 0, BRICK),
  gatehouse: () => merge([box(1, 1, 1, 0, 0, 0, BRICK), box(1.04, 0.08, 1.04, 0, 1, 0, MUD_D), ...[-0.3, -0.1, 0.1, 0.3].map((x) => box(0.06, 0.3, 1.02, x, 0.45, 0, C(40, 30, 22))), hip(1.15, 1.15, 0.55, 1.08, TILE, 0.2)]),
  door: () => merge([box(1, 1, 1, 0, 0, 0, WOOD), ...[0.2, 0.5, 0.8].map((y) => box(1.02, 0.05, 1.3, 0, y, 0, C(70, 52, 36)))]),
  // the footing of earth under a house on a slope
  footing: () => box(1, 1, 1, 0, 0, 0, EARTH), footingR: () => paint(new THREE.CylinderGeometry(0.54, 0.58, 1, 12, 1).translate(0, 0.5, 0), EARTH),
  // a camp's fire: a ring of stones, the ashes and a few sticks
  fire: () => merge([paint(new THREE.CylinderGeometry(0.5, 0.55, 0.25, 9, 1, true).translate(0, 0.12, 0), STONE), paint(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 9).translate(0, 0.04, 0), C(70, 52, 40)),
    box(0.8, 0.08, 0.08, 0, 0.1, 0, WOOD), box(0.08, 0.08, 0.8, 0, 0.14, 0, WOOD)]),
  // the stands of a contest field: three tiers of planks on posts, a cloth awning over the top one
  stand: () => merge([box(1, 0.35, 0.34, 0, 0, -0.33, MUD), box(1, 0.68, 0.33, 0, 0, 0, MUD_D), box(1, 1, 0.33, 0, 0, 0.33, MUD), box(1, 0.05, 0.4, 0, 1.55, 0.3, CLOTH_R), box(0.03, 0.6, 0.03, 0.48, 1, 0.48, WOOD), box(0.03, 0.6, 0.03, -0.48, 1, 0.48, WOOD)]),
};
// (the towns' own pieces, town_pieces.js: made with these tools and colours when a town that has them is near)
const RED = C(158, 92, 66), TILE_B = C(122, 84, 62), TILE_S = C(104, 106, 112), POT = C(168, 98, 66), GOLD = C(214, 164, 62), WHITE = C(236, 230, 216), MARBLE = C(224, 216, 198), BLUE = C(52, 84, 126), WATER = C(38, 78, 84), OCHRE = C(190, 146, 86), STONE_R = C(134, 104, 86);
SURF.set(RED, 1); SURF.set(TILE_B, 4); SURF.set(TILE_S, 4); SURF.set(MARBLE, 5); SURF.set(OCHRE, 1); SURF.set(STONE_R, 5); SURF.set(WATER, 7);
const KIT = { THREE, C, SURF, box, hip, paint, merge, bank, MUD, MUD_D, LIME, THATCH, THATCH_D, BRICK, TILE, CLOTH, CLOTH_R, WOOD, OLD, LEAF, STONE, EARTH, RED, TILE_B, TILE_S, POT, GOLD, WHITE, MARBLE, BLUE, WATER, OCHRE, STONE_R, };
for (const L of [TOWN_PIECES, FAR_PIECES]) for (const k in L) PIECES[k] = () => L[k](KIT);
// ---------------------------------------------------------------- the houses of the villages, seen from near
// (the plain boxes above stay for the hundreds of houses of a walled town, seen over its wall; a village's 8 to 34 houses
// are one merged mesh, so these cost no draw): a plinth of beaten earth to sit on, a door in its frame, small barred
// windows, a band of red earth round the foot of the wall, thatch with a thick dark eave and a tied ridge.
const DARK = C(34, 26, 20), GERU = C(150, 104, 76), STRAW = C(150, 124, 84), STRAW_D = C(98, 80, 52);
SURF.set(STRAW, 2); SURF.set(STRAW_D, 2); Object.assign(KIT, { DARK, STRAW, STRAW_D });
// a door (z: the wall's face; w, h of the opening): the dark of the room, two posts, the lintel, the leaf swung back to the wall (it stood out across the way, and hid one who stood beside it)
const door = (z, w, h, y0) => [box(w, h, 0.01, 0, y0, z, DARK), box(0.03, h + 0.03, 0.035, -w / 2 - 0.012, y0, z, WOOD), box(0.03, h + 0.03, 0.035, w / 2 + 0.012, y0, z, WOOD), box(w + 0.09, 0.035, 0.04, 0, y0 + h, z, WOOD),
  paint(new THREE.BoxGeometry(w * 0.92, h * 0.97, 0.012).translate(w * 0.46, 0, 0).rotateY(-0.06).translate(w / 2, y0 + h * 0.485, z + 0.02), WOOD)];
// a window in a side wall (sx: -1 / 1): dark, a sill and two bars
const sideWindow = (sx, z, x = 0.5) => [box(0.01, 0.13, 0.13, sx * (x + 0.003), 0.4, z, DARK), box(0.03, 0.02, 0.17, sx * (x + 0.008), 0.38, z, WOOD), box(0.016, 0.13, 0.012, sx * (x + 0.01), 0.4, z - 0.025, WOOD), box(0.016, 0.13, 0.012, sx * (x + 0.01), 0.4, z + 0.025, WOOD)];
const VILLAGE = {
  thatch: () => merge([box(1.14, 0.09, 1.2, 0, 0, 0.02, EARTH), box(1, 0.7, 1, 0, 0.06, 0, MUD), box(1.012, 0.1, 1.012, 0, 0.09, 0, GERU), ...door(0.505, 0.17, 0.46, 0.09), ...sideWindow(1, 0.1), ...sideWindow(-1, -0.12),
    // (the eave: a dark thick edge, hanging a little lower than the wall's top; the slope; the ridge, tied down)
    hip(1.4, 1.4, 0.07, 0.69, STRAW_D, 1.02), hip(1.42, 1.42, 0.62, 0.755, STRAW, 0.26), hip(0.42, 0.42, 0.1, 1.35, STRAW_D, 0.35), box(0.5, 0.035, 0.035, 0, 1.42, 0, WOOD)]),
  flat: () => merge([box(1.12, 0.09, 1.16, 0, 0, 0.02, EARTH), box(1, 0.94, 1, 0, 0.05, 0, MUD), box(1.012, 0.1, 1.012, 0, 0.09, 0, GERU), ...door(0.505, 0.17, 0.5, 0.09), ...sideWindow(1, -0.1), ...sideWindow(-1, 0.15),
    // (a roof of beams and beaten earth: their ends stand out of the wall, a low rim round it, some straw drying)
    ...[-0.36, -0.12, 0.12, 0.36].map((x) => box(0.035, 0.035, 1.16, x, 0.84, 0, WOOD)), box(1.05, 0.1, 0.06, 0, 0.98, 0.5, MUD_D), box(1.05, 0.1, 0.06, 0, 0.98, -0.5, MUD_D), box(0.06, 0.1, 1.05, 0.5, 0.98, 0, MUD_D), box(0.06, 0.1, 1.05, -0.5, 0.98, 0, MUD_D), hip(0.4, 0.4, 0.14, 0.99, STRAW, 0.2)]),
  round: () => merge([paint(new THREE.CylinderGeometry(0.58, 0.61, 0.09, 12, 1).translate(0, 0.045, 0), EARTH), paint(new THREE.CylinderGeometry(0.49, 0.51, 0.74, 12, 1, true).translate(0, 0.43, 0), MUD), paint(new THREE.CylinderGeometry(0.513, 0.518, 0.1, 12, 1, true).translate(0, 0.14, 0), GERU), ...door(0.5, 0.18, 0.5, 0.09),
    paint(new THREE.CylinderGeometry(0.72, 0.7, 0.07, 12, 1).translate(0, 0.735, 0), STRAW_D), paint(new THREE.ConeGeometry(0.72, 0.78, 12, 1, true).translate(0, 1.16, 0), STRAW), paint(new THREE.ConeGeometry(0.17, 0.2, 8, 1, true).translate(0, 1.49, 0), STRAW_D), box(0.03, 0.2, 0.03, 0, 1.5, 0, WOOD)]),
};
// The towns' material: the colours of the pieces with the detail of their surface drawn by their place in the world
// (the pieces are boxes scaled to tens of metres, a picture on them would stretch): mud-brick courses with mortar on the
// walls and towers, lime plaster with a grimy foot on the houses, thatch in streaks, roof tiles in rows, wood grain.
function townMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, side: THREE.DoubleSide }); m.defines.FAR_KEEP = 4;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTownPhoto = { value: photoTexture('plaster') };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float surf;\nvarying float vSurf;\nvarying vec3 vTW;\nvarying vec3 vTN;\nvarying float vLY;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      // no two houses of quite the same colour: sun, rain and age (walls of plaster and brick, straw, tiles)
      #if defined( USE_INSTANCING ) && defined( USE_COLOR )
      if (surf < 0.5 || abs(surf - 2.0) < 0.5 || abs(surf - 4.0) < 0.5) { float hq = fract(sin(dot(floor(instanceMatrix[3].xz * 2.0), vec2(12.9898, 78.233))) * 43758.5453), hw = fract(hq * 17.31); vColor.rgb *= (0.84 + 0.3 * hq) * vec3(1.0 + 0.06 * hw, 1.0, 1.0 - 0.1 * hw); }
      #endif
      { vec4 tw = vec4(transformed, 1.0); vec3 tn = objectNormal;
        #ifdef USE_INSTANCING
        tw = instanceMatrix * tw; tn = mat3(instanceMatrix) * tn;
        #endif
        vTW = (modelMatrix * tw).xyz; vTN = normalize(mat3(modelMatrix) * tn); vSurf = surf; vLY = position.y; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uTownPhoto; varying float vSurf; varying vec3 vTW; varying vec3 vTN; varying float vLY;
      float tH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 n = normalize(vTN); vec3 an = abs(n);
        // the face's own two directions: along the wall and up, or across a roof
        vec2 uv = an.y > 0.6 ? vTW.xz : (an.x > an.z ? vec2(vTW.z, vTW.y) : vec2(vTW.x, vTW.y));
        float s = floor(vSurf + 0.5), d = length(fwidth(uv));
        float ph = texture2D(uTownPhoto, uv / 2.4).r;
        float k = 1.0;
        if (s == 1.0 || s == 5.0) {
          // courses of mud brick 0.11 m high and 0.42 m long, each course set over the joints of the one below
          float h = s == 5.0 ? 0.45 : 0.24, l = s == 5.0 ? 0.8 : 0.6;
          float row = floor(uv.y / h); float x = uv.x / l + row * 0.5;
          vec2 f = vec2(fract(x), fract(uv.y / h));
          float mortar = (1.0 - smoothstep(0.0, 0.05 + 0.5 * d / l, min(f.x, 1.0 - f.x))) + (1.0 - smoothstep(0.0, 0.07 + 0.5 * d / h, min(f.y, 1.0 - f.y)));
          k = mix(0.8 + 0.32 * tH(vec2(floor(x), row)), 1.0, smoothstep(0.08, 0.3, d));
          k *= mix(1.0, 0.6, clamp(mortar, 0.0, 1.0) * (1.0 - smoothstep(0.06, 0.2, d)));
          k *= mix(1.0, ph * 1.3, 0.35);
          // weathering: rain streaks down the face, patches of old plaster, a darker damp foot
          float big = texture2D(uTownPhoto, uv / 11.0 + 0.4).r;
          float streak = smoothstep(0.55, 0.9, texture2D(uTownPhoto, vec2(uv.x / 3.0, uv.y / 40.0)).r);
          k *= mix(0.78, 1.12, big) * (1.0 - 0.18 * streak);
          if (an.y < 0.6) k *= mix(0.7, 1.0, smoothstep(0.0, 0.25, vLY));
        } else if (s == 2.0) {
          // thatch: long straw streaks down the slope, darker in their gaps
          float st = fract(uv.x * 7.0 + tH(vec2(floor(uv.x * 7.0), 1.0)) * 0.5 + uv.y * 0.15);
          k = mix(0.78 + 0.35 * smoothstep(0.0, 0.6, st) * (0.8 + 0.4 * ph), 1.0, smoothstep(0.03, 0.1, d));
        } else if (s == 4.0) {
          // roof tiles in rows a quarter metre apart, each row's lower edge in shade
          float r = fract((an.y > 0.6 ? uv.y : uv.y) * 4.0 + tH(vec2(floor(uv.x * 4.5), 3.0)) * 0.1);
          k = mix(0.75 + 0.35 * smoothstep(0.0, 0.5, r), 1.0, smoothstep(0.03, 0.12, d)) * (0.9 + 0.2 * tH(floor(uv * vec2(4.5, 4.0))));
        } else if (s == 3.0) {
          k = 0.85 + 0.3 * smoothstep(0.2, 0.8, fract(uv.y * 3.1 + sin(uv.x * 9.0) * 0.2)) * (0.8 + 0.2 * ph);
        } else {
          // plaster (and cloth): the photo, and a darker foot where rain splashes up the wall
          k = mix(1.0, ph * 1.4, s > 7.5 ? 0.2 : 0.7);
          if (an.y < 0.6 && s < 7.5) k *= mix(0.72, 1.0, smoothstep(0.0, 0.18, vLY));
        }
        diffuseColor.rgb *= k;
      }`);
  };
  m.customProgramCacheKey = () => 'land-town';
  m.name = 'land_town';
  return m;
}

// The phone's: the pictures of plaster and thatch the near town's walls and roofs have (tiles/textures, 25 and 50 KB, there already),
// two looks where the near town takes three, and the courses of brick and the rows of tiles by arithmetic.  It was the near town's material itself, whose photo goes by the piece's own metres: a piece is 1 m
// and drawn ten times as large, so the photo was pulled out over a whole wall and the houses stood there plain.
function phoneTownMaterial(dir) {
  // (until a picture is there, or if it never comes: its middle grey, not black)
  const pic = (f, mean) => { const u = { value: new THREE.DataTexture(new Uint8Array([mean, mean, mean, 255]), 1, 1) }; u.value.needsUpdate = true;
    new THREE.TextureLoader().load(dir + f, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; u.value.dispose(); u.value = t; }, undefined, () => {}); return u; };
  const wall = pic('mud_plaster_basecolor.jpg', 147), thatch = pic('thatch_basecolor.jpg', 127);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true, side: THREE.DoubleSide }); m.defines.FAR_KEEP = 4;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTownWall = wall; sh.uniforms.uTownThatch = thatch;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float surf;\nvarying vec4 vTS;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      // no two houses of quite the same colour: sun, rain and age (walls of plaster and brick, straw, tiles)
      #if defined( USE_INSTANCING ) && defined( USE_COLOR )
      if (surf < 0.5 || abs(surf - 2.0) < 0.5 || abs(surf - 4.0) < 0.5) { float hq = fract(sin(dot(floor(instanceMatrix[3].xz * 2.0), vec2(12.9898, 78.233))) * 43758.5453), hw = fract(hq * 17.31); vColor.rgb *= (0.84 + 0.3 * hq) * vec3(1.0 + 0.06 * hw, 1.0, 1.0 - 0.1 * hw); }
      #endif
      vTS = vec4(position, surf);
      #ifdef USE_INSTANCING
      vTS.xyz = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) + vec3(fract(instanceMatrix[3].x * 0.37) * 7.0, 0.0, fract(instanceMatrix[3].z * 0.37) * 7.0);
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTownWall, uTownThatch; varying vec4 vTS;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 an = abs(normalize(cross(dFdx(vTS.xyz), dFdy(vTS.xyz)))); float s = floor(vTS.w + 0.5), roof = step(1.5, s) * step(s, 2.5) + step(3.5, s) * step(s, 4.5);
        // a wall: along it and up; the flat: from above; a roof's slope: along the eave and up
        vec2 uv = an.y > mix(0.7, 0.97, roof) ? vTS.xz : (an.x > an.z ? vTS.zy : vTS.xy); float d = length(fwidth(uv));
        float w = texture2D(uTownWall, uv / 2.6).g / 0.575, st = texture2D(uTownThatch, (s == 3.0 ? uv.yx * vec2(1.0, 0.3) : uv) / 1.7).g / 0.498;
        float k = s == 2.0 || s == 3.0 ? st * st : w * w * w; k = s > 7.5 ? mix(1.0, st, 0.3) : mix(1.0, k, s == 6.0 ? 0.5 : 0.9);
        if (s == 1.0 || s == 5.0) {
          vec2 q = uv / (s == 5.0 ? vec2(0.8, 0.45) : vec2(0.6, 0.24)), f = abs(fract(vec2(q.x + 0.5 * floor(q.y), q.y)) - 0.5);
          k *= 1.0 - 0.38 * smoothstep(0.42, 0.48, max(f.x + 0.02, f.y)) * (1.0 - smoothstep(0.04, 0.16, d));
        } else if (roof > 0.5) {
          // straw in layers, tiles in rows: the lower edge of each lies in shade; tiles have their joints too
          float r = fract(uv.y * (s == 2.0 ? 2.2 : 4.5) + (s == 2.0 ? st * 0.2 : 0.0)), t = 1.0 - smoothstep(0.05, 0.2, d);
          k *= 1.0 - t * ((s == 2.0 ? 0.2 : 0.34) * (1.0 - smoothstep(0.0, 0.35, r)) + (s == 4.0 ? 0.16 * smoothstep(0.4, 0.48, abs(fract(uv.x * 4.0) - 0.5)) : 0.0));
        }
        diffuseColor.rgb *= k;
      }`);
  };
  m.customProgramCacheKey = () => 'land-town-phone'; m.name = 'land_town_phone';
  return m;
}

let GEO = null;
// what the camera looks through (open stalls and awnings, tents' open fronts, thin posts and poles)
// the small things of a camp: farther off than 230 times their height (a fire 230 m, a cart 370 m) they are two points high on a phone and not drawn there
const DRAPED = /^(pave|rug$)/, SOFT = /^pave(worn|straw|wet)$/;
const GROUND = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); GROUND.name = 'land_town_ground';
const SMALL = new Set(['fire', 'rack', 'cart', 'stakes']);
const SEE_THROUGH = new Set(['stall', 'post', 'banner', 'stand', 'well', 'logs', 'fire', 'rope', 'rack', 'stakes', 'canopy', 'horse', 'guard']);
// (the cloth or thatch over the open ones, as a part of their height: a scene's camera does not look through that)
const ROOF_AT = { stall: 0.85, canopy: 0.9, guard: 1 };
// the roofs that reach out over their walls, as the follow camera meets them (main.js, EAVE_M below): half their width as a part of the
// house's, the eave's underside and the top as parts of its height, half the width at the top; round: a cone.  (Both forms, near and far.)
const HIPS = { thatch: [0.71, 0.69, 1.37, 0.19], round: [0.72, 0.7, 1.55, 0.02, true], flat: [0.58, 0.84, 1.08, 0.53], tall: [0.625, 1, 1.35, 0.09], guard: [0.575, 0.92, 1.17, 0.09], canopy: [0.525, 0.84, 1.04, 0.05], stall: [0.5, 0.82, 0.88, 0.5] };
const EAVE_M = { side: 0.35, under: 0.28, over: 0.35 };          // the air the lens keeps to a roof: beside it, below the eave, above the slope
// cloth, sacks and goods are not of plaster: no cracks on them (surf 8: a weave)
const woven = (k, g) => { const f = /^(washing|shade|mast|banner|stall|bales|sackheap|rug|mat)/.test(k) && g.attributes.surf; if (f) for (let i = 0; i < f.count; i++) if (f.getX(i) < 0.5) f.setX(i, 8); return g; };
const geo = (k) => { if (!GEO) GEO = {}; return GEO[k] || (GEO[k] = woven(k, PIECES[k]())); };
const nearGeo = (k) => { if (!GEO) GEO = {}; return GEO['v_' + k] || (GEO['v_' + k] = VILLAGE[k]()); };
// one village house, put in its place: no two walls and roofs quite the same colour (sun, rain and age)
function villageHouse(it, m) {
  const g = nearGeo(it.k).clone().applyMatrix4(m), c = g.attributes.color, sf = g.attributes.surf; const r = hash2(Math.round(it.x * 7), Math.round(it.y * 7), 5), q = hash2(Math.round(it.y * 5), Math.round(it.x * 5), 9);
  const wall = 0.82 + 0.36 * r, roof = 0.72 + 0.5 * q, grey = 0.35 * (1 - q);
  for (let i = 0; i < c.count; i++) { const st = sf.getX(i) === 2, k = st ? roof : wall, R = c.getX(i) * k, G = c.getY(i) * k, B = c.getZ(i) * k, L = (R + G + B) / 3, t = st ? grey : 0; c.setXYZ(i, R + (L - R) * t, G + (L - G) * t, B + (L - B) * t); }
  return g;
}

// ---------------------------------------------------------------- a place's layout (metres east, north of its middle)
// items: { k: piece, x, y, rot, w, h, d } ; solids: { x, y, hw, hd, rot } (boxes the hero bumps into)
// spots: [x, y] km of the places missions use (locations.json): no house, hut or stall stands on one (9 m round it)
// ground: (x, y km) -> the land's height; with it nothing of an open place (a camp, a village) stands in a river: a piece
// whose foot would lie lower than DRY_H is left out, a hut or a pen looks for a dry spot round the middle first
const FOOT = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
// how much the ground falls under a piece (H: metres east, north of the place's middle -> height), and what is too much for a hut
const corners = (H, o, f) => FOOT.map(([u, v]) => { const a = u * o.w * f, b = v * o.d * f, c = Math.cos(o.rot), s = Math.sin(o.rot); return H(o.x + a * c - b * s, o.y + a * s + b * c); });
const FOOT_MS = 2.5;
const slopeOf = (H, o) => { const h = corners(H, o, 0.5); return Math.max(...h) - Math.min(...h); }, STEEP = 1.1;
const ON_FOOT = new Set(['thatch', 'flat', 'round', 'tall', 'leaf', 'tent', 'tentR', 'well', 'altar']);
// a piece's roof from above (a turned box; what has none: its own room), and whether two of them lie over each other
const roofOf = (o) => { const f = (HIPS[o.k] || [0.5])[0]; return { x: o.x, y: o.y, c: Math.cos(o.rot), s: Math.sin(o.rot), hw: o.w * f, hd: o.d * f }; };
const roofsMeet = (a, b) => { for (const [u, v] of [[a.c, a.s], [-a.s, a.c], [b.c, b.s], [-b.s, b.c]]) { const r = (o) => o.hw * Math.abs(u * o.c + v * o.s) + o.hd * Math.abs(v * o.c - u * o.s); if (Math.abs((a.x - b.x) * u + (a.y - b.y) * v) >= r(a) + r(b)) return false; } return true; };
export const DRY_H = WATER_Y + 0.5;
// roads: (x, y km) -> 0..1, the road there; with it nothing of an open place stands on a road, and the well or the fire of the middle, where
// the roads meet, stands beside them (30 Dec: 114 villages had their well in the middle of the road, and 120 huts, tents and stakes stood on one)
export function layout(...a) { const g = laying(...a); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
// (the same in steps, for who keeps an eye on the clock)
export function* laying(s, chapter = 1, spots = [], ground = null, roads = null) {
  const R = (i) => hash2(Math.round(s.x * 997) + i * 13, Math.round(s.y * 991) - i * 7, 77);
  const items = [], solids = [], streets = [];
  const near = spots.filter((p) => Math.abs(p[0] - s.x) < s.size + 0.2 && Math.abs(p[1] - s.y) < s.size + 0.2).map((p) => [(p[0] - s.x) * 1000, (p[1] - s.y) * 1000, p[2], Math.max(9, s.kind === 'war_camp' ? p[4] || 0 : 0, p[8] || 0), p[3]]);          // (a war camp's council tent needs more room than 9 m: clear_radius_m; so does what the story has built there: Ekachakra's yard and the ferry hamlet stood in the village's own houses)
  const KEEP = new Set(['wall', 'tower', 'post', 'well', 'altar', 'banner']);
  // is the ground dry under a piece (its middle and corners)?  The heights are asked every 40 m first: most pieces of a
  // camp lie well above the water, and only those near it are looked at one by one
  const cells = new Map(), H = (x, y) => ground(s.x + x / 1000, s.y + y / 1000);
  const cell = (i, j) => { const k = i * 4096 + j; let h = cells.get(k); if (h === undefined) cells.set(k, (h = H(i * 40, j * 40))); return h; };
  const dry = (x, y, rot, w, d) => {
    if (!ground || s.walled) return true;
    const i = Math.floor(x / 40), j = Math.floor(y / 40); if (Math.min(cell(i, j), cell(i + 1, j), cell(i, j + 1), cell(i + 1, j + 1)) > DRY_H + 1) return true;
    const m = H(x, y); if (m < DRY_H) return false; if (m > DRY_H + 0.2 + 0.4 * Math.hypot(w, d)) return true;
    const c = Math.cos(rot), q = Math.sin(rot);
    for (const [u, v] of FOOT) { const a = (u * w) / 2, b = (v * d) / 2; if (H(x + a * c - b * q, y + a * q + b * c) < DRY_H) return false; }
    return true;
  };
  const onRoad = (x, y, rot, w, d) => {
    if (!roads || s.walled) return false; const at = (a, b) => roads(s.x + a / 1000, s.y + b / 1000) > 0.4; if (at(x, y)) return true;
    const c = Math.cos(rot) * 0.45, q = Math.sin(rot) * 0.45; return FOOT.some(([u, v]) => at(x + u * w * c - v * d * q, y + u * w * q + v * d * c));
  };
  // the nearest dry spot to (x, y) for a thing w x d (null: none within `far` metres)
  const dryNear = (x, y, w, d, far = 160) => {
    if (dry(x, y, 0, w, d)) return [x, y];
    for (let r = 4; r <= far; r += 4) for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (dry(X, Y, 0, w, d)) return [X, Y]; }
    return null;
  };
  const add = (k, x, y, rot, w, h, d, solid = true) => {
    if (!dry(x, y, rot, w, d) || onRoad(x, y, rot, w, d)) return;
    if (!KEEP.has(k) && near.some(([px, py, , r]) => Math.hypot(px - x, py - y) < Math.max(w, d) / 2 + r)) return;
    // (the door stands out by 0.02 of the depth: at the king's house a block of nearly a metre)
    items.push({ k, x, y, rot, w, h, d }); if (!solid) return; const [a, b] = TAKES[k] || [0.5, 0.5];
    solids.push({ k, x, y, hw: a * w + (TAKES[k] ? 0 : 0.15), hd: b * d + (TAKES[k] ? 0 : Math.max(0.15, d * 0.021)), rot, h, w, d, see: SEE_THROUGH.has(k) || Math.min(w, d) < 0.8, roof: ROOF_AT[k] * h || 0 });
  };
  // the middle's well, altar or fire: about 6 m aside where a mission's place lies within 3 m of it (nobody set
  // there stands in the well), on the side away from the places
  const aside = (x, y, w = 2.4) => {
    { const p = dryNear(x, y, w, w); if (p) [x, y] = p; }
    // (on a road: the nearest place beside it, away from the places of the missions and of what stands there)
    if (onRoad(x, y, 0, w, w)) for (let r = 3; r <= 24; r += 1) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (!onRoad(X, Y, 0, w + 0.8, w + 0.8) && dry(X, Y, 0, w, w) && !near.some(([px, py]) => Math.hypot(px - X, py - Y) < 3 + w / 2) && !items.some((o) => Math.hypot(o.x - X, o.y - Y) < (Math.max(o.w, o.d) + w) / 2)) return [X, Y]; }
    if (!near.some(([px, py]) => Math.hypot(px - x, py - y) < 3 + 1.4)) return [x, y];
    let best = [x + 6, y], bd = -1;
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, cx = x + Math.cos(a) * 6.5, cy = y + Math.sin(a) * 6.5, d = !dry(cx, cy, 0, w, w) ? -1 : Math.min(...near.map(([px, py]) => Math.hypot(px - cx, py - cy))); if (d > bd) { bd = d; best = [cx, cy]; } }
    return best;
  };
  const Rm = s.size * 500;
  const own = s.walled && (yield* townSteps(s, { chapter, near, Rm, R, add, aside, dryNear, items, solids, streets })); if (own) return own;          // (a capital with a plan of its own)
  if (s.walled) {
    const S = s.wallS * 1000, gate = 7, cap = s.kind === 'capital' || s.kind === 'city';
    const H = cap ? 9 : 7;
    // walls (in runs between the towers), towers every ~70 m, the gate towers
    for (let side = 0; side < 4; side++) {
      const ang = side * Math.PI / 2;           // 0 south side (runs west-east at y = -S), 1 east, 2 north, 3 west
      const P = (u, v) => { const c = Math.cos(ang), sn = Math.sin(ang); return [u * c - v * sn, u * sn + v * c]; };
      const n = Math.max(2, Math.round((2 * S) / 70));
      for (let i = 0; i < n; i++) {
        const u0 = -S + (2 * S * i) / n, u1 = -S + (2 * S * (i + 1)) / n;
        // the gate in the middle of the side
        // (the gate's gap, wherever the runs fall; no tower in it)
        const segs = u1 <= -gate || u0 >= gate ? [[u0, u1]] : [[u0, Math.min(u1, -gate)], [Math.max(u0, gate), u1]];
        for (const [a, b] of segs) {
          if (b - a < 1) continue; const [x, y] = P((a + b) / 2, -S); add('wall', x, y, ang, b - a, H, 6);
          // battlements along its outer edge (the wall's walk is at 1.08 of its height)
          for (let u = a + 1.2; u < b - 0.6; u += 2.4) { const [mx, my] = P(u, -S - 1.45); add('merlon', mx, my, ang, 1.3, 1.3, 0.6, false); items[items.length - 1].lift = H * 1.08; }
        }
        if (Math.abs(u1) > gate + 12) { const [tx, ty] = P(u1, -S); add('tower', tx, ty, ang, 11, H + 3, 11); }
      }
      const [g1x, g1y] = P(-gate - 5, -S), [g2x, g2y] = P(gate + 5, -S);
      add('tower', g1x, g1y, ang, 10, H + 5, 12); add('tower', g2x, g2y, ang, 10, H + 5, 12);
      // the lintel over the gate (high: walked under)
      const [lx, ly] = P(0, -S); add('post', lx, ly, ang, gate * 2 + 2, 1.6, 7, false); items[items.length - 1].lift = H + 1.5;
      // the gatehouse over it: a roofed room with its windows, banners on the gate towers, the doors standing open
      add('gatehouse', lx, ly, ang, gate * 2 + 8, 4.2, 9, false); items[items.length - 1].lift = H + 3.1;
      for (const sg of [-1, 1]) {
        const [bx, by] = P(sg * (gate + 5), -S - 2); add('banner', bx, by, ang, 1, 7, 1, false); items[items.length - 1].lift = H + 5;
        // the door leaves hinged at the opening's sides on the outer face, swung in 70 degrees (seen from the road)
        { const Ld = gate - 0.4, a = (70 * Math.PI) / 180, du = -sg * Math.cos(a), dv = Math.sin(a);
          const [dx, dy] = P(sg * gate + du * Ld / 2, -S - 2.5 + dv * Ld / 2); add('door', dx, dy, ang + Math.atan2(dv, du), Ld, H - 1.5, 0.35, false); }
        // the guards' places: a roofed post on each side, inside the gate
        const [gx, gy] = P(sg * (gate + 4), -S + 9); add('guard', gx, gy, ang, 2.4, 2.8, 2.4);
        // banners down the road outside
        for (const k of [16, 30]) { const [bx, by] = P(sg * (gate + 2), -S - k); add('banner', bx, by, ang, 1, 6, 1, false); }
      }
      streets.push([P(0, -S - 30), P(0, 0)]);
    }
    // the king's house north of the middle, in its own walled yard; the market square in the middle
    const pw = cap ? Math.min(150, S * 0.42) : Math.min(80, S * 0.4), pd = pw * 0.75, py = S * 0.42;
    if (s.kind !== 'hill_fort' && s.kind !== 'fort') {
      add('wall', 0, py + pd / 2, 0, pw, 4, 2); add('wall', -pw / 4 - 4, py - pd / 2, 0, pw / 2 - 8, 4, 2); add('wall', pw / 4 + 4, py - pd / 2, 0, pw / 2 - 8, 4, 2);
      add('wall', -pw / 2, py, Math.PI / 2, pd, 4, 2); add('wall', pw / 2, py, Math.PI / 2, pd, 4, 2);
      add('flat', 0, py + pd * 0.08, 0, pw * 0.5, cap ? 7 : 5, pd * 0.45);
      add('tall', 0, py + pd * 0.08, 0, pw * 0.34, cap ? 13 : 9, pd * 0.3, false);
      add('tall', -pw * 0.33, py + pd * 0.25, 0, pw * 0.14, cap ? 9 : 7, pd * 0.2); add('tall', pw * 0.33, py + pd * 0.25, 0, pw * 0.14, cap ? 9 : 7, pd * 0.2);
      // the market's stalls
      const mk = cap ? 34 : 22;
      for (let i = 0; i < (cap ? 18 : 8); i++) { const a = (i / (cap ? 18 : 8)) * Math.PI * 2; add('stall', Math.cos(a) * mk, -20 + Math.sin(a) * mk * 0.7, -a + Math.PI / 2, 4, 2.6, 3); }
      { const [wx, wy] = aside(0, -20); add('well', wx, wy, 0, 2.4, 1.1, 2.4); }
    }
    // houses along the streets: blocks of 60-80 m between streets of 7 m (the two main ones 16 m)
    const blk = cap ? 66 : 54, half = Math.floor(S / blk);
    let k = 1;
    for (let bj = -half; bj < half; bj++) for (let bi = -half; bi < half; bi++) {
      const x0 = bi * blk, y0 = bj * blk, x1 = x0 + blk, y1 = y0 + blk;
      const inPal = s.kind !== 'hill_fort' && s.kind !== 'fort' && Math.abs((x0 + x1) / 2) < pw / 2 + blk / 2 && Math.abs((y0 + y1) / 2 - py) < pd / 2 + blk / 2;
      const inMkt = Math.abs((x0 + x1) / 2) < blk && Math.abs((y0 + y1) / 2 + 20) < blk * 0.9;
      if (inPal || inMkt) continue;
      // a block a mission uses is an open ground (a field, a yard; an arena or contest field gets stands round it)
      const used = near.filter(([px, py]) => px > x0 - 25 && px < x1 + 25 && py > y0 - 25 && py < y1 + 25);
      if (used.length) {
        if (false) for (const [sx, sy, rot] of [[(x0 + x1) / 2, y0 + 4, 0], [(x0 + x1) / 2, y1 - 4, Math.PI], [x0 + 4, (y0 + y1) / 2, -Math.PI / 2], [x1 - 4, (y0 + y1) / 2, Math.PI / 2]]) {
          const along = Math.abs(Math.sin(rot)) > 0.5 ? y1 - y0 : x1 - x0;
          if (near.some(([px, py]) => Math.hypot(px - sx, py - sy) < 12)) continue;
          items.push({ k: 'stand', x: sx, y: sy, rot, w: along - 16, h: 2.6, d: 5 }); solids.push({ x: sx, y: sy, hw: (along - 16) / 2, hd: 2.6, rot });
        }
        continue;
      }
      // the main streets keep wider
      const m = (v0, v1) => [v0 === 0 ? 8 : 3.5, v1 === 0 ? -8 : -3.5];
      const [ax, bx] = m(x0, x1), [ay, by] = m(y0, y1);
      const X0 = x0 + ax, X1 = x1 + bx, Y0 = y0 + ay, Y1 = y1 + by;
      // round the block's edge, facing out; row: what stands there (the middle and half the room, metres)
      const row = [];
      // (each edge with its outward side: the doors face the street)
      for (const [sx, sy, ex, ey, ox, oy] of [[X0, Y0, X1, Y0, 0, -1], [X1, Y0, X1, Y1, 1, 0], [X1, Y1, X0, Y1, 0, 1], [X0, Y1, X0, Y0, -1, 0]]) {
        const rot = Math.atan2(ox, -oy);
        const L = Math.hypot(ex - sx, ey - sy); let u = 0;
        // the room of a house is its roof's, wall to wall and eave to eave (HIPS): the walls stand in under it.  And past the corner a side begins
        // where the last house of the other side ends.  (30 Dec: every corner of every town had two houses in each other, up to 12 m, and
        // the thatch of each house stood in its neighbour's wall.)
        const spot = (w, d) => { const t = (u + w / 2) / L, cx = sx + (ex - sx) * t, cy = sy + (ey - sy) * t; return [cx - ox * (d / 2), cy - oy * (d / 2), (ox ? d : w) / 2, (ox ? w : d) / 2]; };
        while (u < L - 6) {
          const r1 = R(k++), w = 7 + r1 * 6, d = 9 + R(k++) * 5; if (u + w > L) break;
          if (R(k++) < 0.08) { u += w + 3; continue; }          // a gap: a lane into the yard
          let q = spot(w, d); while (u + w <= L && row.some((o) => Math.abs(o[0] - q[0]) < o[2] + q[2] && Math.abs(o[1] - q[1]) < o[3] + q[3])) { u += 0.5; q = spot(w, d); } if (u + w > L) break;
          const [px, py2] = q; row.push(q);
          const r2 = R(k++), kind = cap ? (r2 < 0.3 ? 'tall' : r2 < 0.75 ? 'flat' : 'thatch') : (r2 < 0.1 ? 'tall' : r2 < 0.55 ? 'flat' : 'thatch');
          const hgt = kind === 'tall' ? 6.5 + R(k++) * 2 : kind === 'flat' ? 3.4 + R(k++) * 1.4 : 3.2 + R(k++), eave = 2 * HIPS[kind][0];
          add(kind, px, py2, rot, (w - 0.1) / eave, hgt, d / eave);
          u += w + 0.3;
        }
      }
    }
    return { items, solids, streets, R: S + 40 };
  }
  // ---------------------------------------------------------------- open places
  const kind = s.kind;
  if (kind === 'grandstand') {
    // a long stand beside the race road, facing the track
    const [ax, ay] = s.along || [0, 1], rot = Math.atan2(ay, ax);
    const f = s.face || [1, 0], side = Math.sign(-ay * f[0] + ax * f[1]) || 1;
    add('stand', -ay * 8 * side * 0, 0, rot + (side > 0 ? 0 : Math.PI), 40, 2.6, 5);
    for (const k of [-24, 24]) add('banner', ax * k, ay * k, 0, 1, 8, 1, false);
    return { items, solids, streets, R: 40 };
  }
  if (kind === 'contest') {
    // stands on four sides of the field, banners at the corners (the field itself kept open)
    for (const [sx, sy, rot] of [[0, -50, 0], [0, 50, Math.PI], [-50, 0, -Math.PI / 2], [50, 0, Math.PI / 2]]) add('stand', sx, sy, rot, 46, 2.6, 5);
    for (const [bx, by] of [[-42, -42], [42, -42], [-42, 42], [42, 42]]) add('banner', bx, by, 0, 1, 8, 1, false);
    // flags along the stands, a rope round the field (gaps at the middles of the sides), the king's pavilion on the north
    for (const t of [-18, 0, 18]) for (const [fx, fy] of [[t, -56], [t, 56], [-56, t], [56, t]]) add('banner', fx, fy, 0, 1, 6, 1, false);
    for (let k = 0; k < 4; k++) for (let u = -36; u <= 36; u += 6) { if (Math.abs(u) < 7) continue; const a = (k * Math.PI) / 2, c = Math.cos(a), sn = Math.sin(a); add('rope', u * c + 38 * sn, u * sn - 38 * c, a, 6, 1, 1, false); }
    add('canopy', 0, 62, Math.PI, 12, 4.5, 8);
    return { items, solids, streets, R: 75 };
  }
  if ((kind === 'camp' && /levy|army|host|march|siege|muster/.test(s.id)) || (kind === 'war_camp' && chapter >= 13)) return armyCamp(s, Rm, R, add, items, solids, streets, aside, near.find((p) => /_council_tent$/.test(p[4] || '')));
  if (kind === 'war_camp') {
    if (chapter < 13) return { items, solids, streets, R: Rm };
    const nx = Math.round(Rm / 18), ny = Math.round(Rm / 14);
    for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) {
      if (Math.hypot(i / nx, j / ny) > 1 || R(i * 31 + j) < 0.25) continue;
      const x = i * 18 + (R(i + j * 7) - 0.5) * 4, y = j * 14 + (R(i * 3 + j) - 0.5) * 4;
      if ((i + j) % 5 === 0) add('banner', x, y, 0, 1, 7, 1, false); else add(R(i - j) < 0.3 ? 'tentR' : 'tent', x, y, R(i + 9 * j) * 0.4, 5, 3, 7);
    }
    return { items, solids, streets, R: Rm };
  }
  const huts = kind === 'ashrama' ? 3 + Math.round(R(1) * 3) : kind === 'camp' ? 6 + Math.round(R(1) * 6) : kind === 'herders_camp' ? 6 + Math.round(R(1) * 6) : Math.max(8, Math.min(34, Math.round((Rm * Rm) / 520)));
  const piece = kind === 'ashrama' ? 'leaf' : kind === 'camp' ? 'tent' : kind === 'herders_camp' ? 'round' : kind === 'forest_village' ? 'round' : null;
  // the open ground in the middle: a well (a fire altar at a hermitage)
  const [ox, oy] = dryNear(0, 0, 8, 8) || [0, 0], [mx, my] = aside(ox, oy);
  if (kind === 'ashrama') add('altar', mx, my, 0, 2.2, 1, 2.2);
  else if (kind === 'camp' || kind === 'herders_camp') { add('fire', mx, my, 0, 2, 1, 2, false); const [lx, ly] = aside(mx + 4, my + 2); add('logs', lx, ly, 0.6, 3, 1, 1.2); }
  else add('well', mx, my, 0, 2.4, 1.1, 2.4);
  const ring0 = kind === 'ashrama' ? 14 : 16;
  for (let i = 0; i < huts; i++) {
    const a = (i / huts) * Math.PI * 2 + R(i + 40) * 0.5, r = ring0 + R(i + 60) * Math.max(10, Rm * 0.55);
    const k = piece || (R(i + 80) < 0.4 ? 'round' : R(i + 81) < 0.7 ? 'thatch' : 'flat');
    const w = k === 'round' ? 5 + R(i) * 2 : k === 'leaf' ? 3.2 : k === 'tent' ? 3.5 : 6 + R(i) * 3;
    const d = k === 'round' ? w : k === 'leaf' ? 4.5 : k === 'tent' ? 5 : 6 + R(i + 1) * 3;
    const h = k === 'round' ? 3.2 : k === 'leaf' ? 2.6 : k === 'tent' ? 2.4 : 3.3;
    const taken = (x, y) => { const rot = Math.atan2(ox - x, y - oy), me = roofOf({ k, x, y, rot, w, d }); return items.some((o) => Math.hypot(o.x - x, o.y - y) < (o.w + w) * 0.6 || roofsMeet(me, roofOf(o))) || onRoad(x, y, rot, w, d) || (!!ground && slopeOf(H, { x, y, rot, w, d }) > STEEP); };
    // (round the middle; where that is water, the first dry spot further round it or further out)
    let x = ox + Math.cos(a) * r, y = oy + Math.sin(a) * r;
    if (!dry(x, y, Math.atan2(ox - x, y - oy), w, d)) for (let t = 1; t < 60; t++) {
      const b = a + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 0.35, q = r + Math.floor(t / 18) * 9, X = ox + Math.cos(b) * q, Y = oy + Math.sin(b) * q;
      if (dry(X, Y, Math.atan2(ox - X, Y - oy), w, d) && !taken(X, Y)) { x = X; y = Y; break; }
    }
    // (no place for its roof beside the others': a little further out, else a little further round)
    if (taken(x, y)) { for (let t = 1; t < 40; t++) { const b = a + (t % 2 ? 1 : -1) * Math.ceil((t % 8) / 2) * 0.12, q = r + Math.floor(t / 8) * 3 + 1.5, X = ox + Math.cos(b) * q, Y = oy + Math.sin(b) * q; if (dry(X, Y, Math.atan2(ox - X, Y - oy), w, d) && !taken(X, Y)) { x = X; y = Y; break; } } }
    if (taken(x, y)) continue;
    add(k, x, y, Math.atan2(ox - x, y - oy), w, h, d);                              // the door to the middle
  }
  // cattle pens of posts (herders, villages): a ring with a gap
  if (kind === 'herders_camp' || kind === 'village' || kind === 'hamlet') {
    const pens = kind === 'herders_camp' ? 2 + Math.round(R(5)) : 1;
    for (let p = 0; p < pens; p++) {
      const a0 = R(90 + p) * Math.PI * 2, d = ring0 + Math.max(10, Rm * 0.55) + 22, pr = 10 + R(91 + p) * 6;
      // (all of it on dry ground, else further round; none where no side is dry)
      let cx, cy, ok = false;
      for (let t = 0; t < 18 && !ok; t++) { const a = a0 + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 0.35; cx = ox + Math.cos(a) * d; cy = oy + Math.sin(a) * d; ok = true; for (let q = 0; ok && q < 22; q++) ok = dry(cx + Math.cos((q / 22) * Math.PI * 2) * pr, cy + Math.sin((q / 22) * Math.PI * 2) * pr, 0, 1, 1); if (ok && t && solids.some((o) => o.ring && Math.hypot(o.x - cx, o.y - cy) < o.ring + pr + 2)) ok = false; }
      if (!ok) continue;
      for (let q = 0; q < 22; q++) { if (q === 0) continue; const b = (q / 22) * Math.PI * 2; add('post', cx + Math.cos(b) * pr, cy + Math.sin(b) * pr, b, 0.18, 1.3, 0.18, false); }
      solids.push({ x: cx, y: cy, ring: pr });
    }
  }
  if (kind === 'camp' && /timber|raft|charcoal|angara/.test(s.id)) for (let i = 0; i < 6; i++) { const x = ox + 22 + i * 5.2, y = oy - 10 + R(i + 200) * 8, a = R(i) * 0.4; if (!items.some((o) => roofsMeet(roofOf({ k: 'logs', x, y, rot: a, w: 4, d: 1.4 }), roofOf(o)))) add('logs', x, y, a, 4, 1, 1.4); };
  if (kind === 'camp' && /quarry/.test(s.id)) for (let i = 0; i < 9; i++) add('stone', ox + 18 + (i % 3) * 3, oy - 6 + Math.floor(i / 3) * 3, R(i) * 0.6, 1.6, 1 + R(i + 3), 1.4);
  return { items, solids, streets, R: Rm + 40 + Math.hypot(ox, oy) };
}

// An army's camp: streets of tents in rows (doors to the street), the chief's big tent in the middle with his banner,
// fires between the rows, horse lines along one side, carts and weapon racks by the tents, a palisade of stakes round
// it with a gap at each side.  (The mission places keep 9 m clear: add() leaves them out.)  Where the camp has a council
// tent of its own (game/scene_places.js council_tent_k and _p) that is the chief's tent, and none is made here.
function armyCamp(s, Rm, R, add, items, solids, streets, aside, council) {
  const half = Math.max(45, Rm * 0.9), row = 14, col = 9;
  const [cx, cy] = council || aside(0, 0, 11);
  if (!council) { add('tentR', cx, cy, 0, 11, 7, 11); add('banner', cx + 7, cy + 7, 0, 1, 9, 1, false); add('banner', cx - 7, cy + 7, 0, 1, 9, 1, false); }
  for (let j = -Math.floor(half / row); j <= Math.floor(half / row); j++) {
    if (j === 0) continue;                                              // the main street east-west through the middle
    for (let i = -Math.floor(half / col); i <= Math.floor(half / col); i++) {
      if (Math.abs(i) <= 1) continue;                                   // and north-south
      const x = i * col + (R(i * 7 + j) - 0.5) * 1.5, y = j * row + (R(i + j * 5) - 0.5) * 1.5;
      if (Math.hypot(x - cx, y - cy) < 16) continue;
      const q = R(i * 13 + j * 3);
      if (q < 0.08) { add('fire', x, y + row * 0.5, 0, 1.6, 1, 1.6, false); continue; }
      if (q < 0.14) { add('rack', x, y, j > 0 ? Math.PI : 0, 2.2, 2, 0.8); continue; }
      if (q < 0.19) { add('cart', x, y, R(i + j) * 6, 3.4, 1.6, 1.9); continue; }
      add(q < 0.32 ? 'tentR' : 'tent', x, y, (j > 0 ? Math.PI : 0) + Math.PI / 2, 4, 2.6, 5.5);
      if (q > 0.93) add('banner', x + 3, y, 0, 1, 6, 1, false);
    }
  }
  // the horse lines: a rail on posts and the horses tethered along it, east of the tents
  const hx = half + 14;
  for (const ry of [-24, 0, 24]) {
    add('rope', hx, ry, Math.PI / 2, 30, 1.2, 1, false);
    for (let k = -11; k <= 9; k += 2.4) add('horse', hx + 1.6, ry + k, Math.PI / 2 + (R(k + ry) - 0.5) * 0.3, 2.2, 1.6, 0.6);
  }
  // the palisade, a gap on each side
  const F = half + 26;
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, c = Math.cos(a), sn = Math.sin(a); for (let u = -F; u < F; u += 2) { if (Math.abs(u + 1) < 8) continue; add('stakes', (u + 1) * c + F * sn, (u + 1) * sn - F * c, a, 2, 1.8, 0.3); } }
  streets.push([[-F - 20, 0], [F + 20, 0]], [[0, -F - 20], [0, F + 20]]);
  return { items, solids, streets, R: F + 30 };
}

// the solids of a place near a point (r: metres round it), out of squares of 24 m: a capital has 2,000 of them, and every walker asks at every step
const SQ = 24, NEAR = [];
function solidsNear(lay, x, y, r) {
  if (lay.solids.length < 60) return lay.solids; let g = lay.grid;
  if (!g || g.n !== lay.solids.length) { g = lay.grid = new Map(); g.n = lay.solids.length; g.stamp = 0; for (const b of lay.solids) { const q = b.ring || b.hw + b.hd; b.seen = 0; for (let i = Math.floor((b.x - q) / SQ); i <= (b.x + q) / SQ; i++) for (let j = Math.floor((b.y - q) / SQ); j <= (b.y + q) / SQ; j++) { const k = i * 4096 + j, l = g.get(k); if (l) l.push(b); else g.set(k, [b]); } } }
  const n = ++g.stamp; NEAR.length = 0; for (let i = Math.floor((x - r) / SQ); i <= (x + r) / SQ; i++) for (let j = Math.floor((y - r) / SQ); j <= (y + r) / SQ; j++) { const l = g.get(i * 4096 + j); if (l) for (const b of l) if (b.seen !== n) { b.seen = n; NEAR.push(b); } }
  return NEAR;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

const CHANGE_KM = 0.8;          // (km from its edge: nearer he would see a camp come or go)
const STEP_MS = 4;          // (of a town in one picture)
// what mergeGeometries does, in steps: the same corners one after the other
function* mergeSlow(list) {
  const first = list[0]; if (list.length < 40 || list.some((g) => !g.index !== !first.index)) return mergeGeometries(list); const out = new THREE.BufferGeometry(), names = Object.keys(first.attributes); let n = 0, m = 0; for (const g of list) { n += g.attributes.position.count; m += g.index ? g.index.count : 0; }
  // (directions in 8 bits and colours in 16: 26 bytes a corner in place of 40, the picture is the same)
  const small = { normal: [Int8Array, 4, 127], color: [Uint16Array, 3, 65535] };
  for (const k of names) { const a = first.attributes[k], w = small[k]; if (list.some((g) => !g.attributes[k] || !g.attributes[k].array || g.attributes[k].array.constructor !== a.array.constructor)) return mergeGeometries(list); out.setAttribute(k, w && a.array instanceof Float32Array && a.itemSize === 3 ? new THREE.BufferAttribute(new w[0](n * w[1]), w[1], true) : new THREE.BufferAttribute(new a.array.constructor(n * a.itemSize), a.itemSize, a.normalized)); }
  const I = m ? new (n > 65535 ? Uint32Array : Uint16Array)(m) : null; let v = 0, q = 0, c = 0; for (const g of list) {
    for (const k of names) { const o = out.attributes[k], a = g.attributes[k].array, w = o.array.constructor !== a.constructor && small[k]; if (!w) { o.array.set(a, v * o.itemSize); continue; } for (let i = 0, j = v * w[1]; i < a.length; i += 3, j += w[1]) for (let e = 0; e < 3; e++) o.array[j + e] = Math.round(Math.min(1, Math.max(-1, a[i + e])) * w[2]); }
    if (I) { const x = g.index.array; for (let i = 0; i < x.length; i++) I[q + i] = x[i] + v; q += x.length; } v += g.attributes.position.count; if (++c % 40 === 0) yield; }
  if (I) out.setIndex(new THREE.BufferAttribute(I, 1)); return out;
}
export class LandTowns {
  // o: { world, group (the land's), fn, spec, phone, chapter() }
  constructor(o) {
    Object.assign(this, { world: o.world, fn: o.fn, spec: o.spec, phone: !!o.phone, chapter: o.chapter || (() => 1) });
    this.group = new THREE.Group(); this.group.name = 'land_towns'; o.group.add(this.group);
    // (the phone: a cheaper one, with the pictures of the near town)
    this.mat = this.phone ? phoneTownMaterial((this.world.base || 'assets/') + (((this.world.m || {}).pbr_textures || {}).dir || 'tiles/textures/')) : townMaterial();
    this.places = new Map();          // id -> { s, group, lay }
    this.cache = new Map();           // id -> layout (the map reads them too)
    this.plans = new Map(); this.job = null; this.mostMs = 0;          // (plans and a town in the making; the longest step of them)
    this.t = 0;
    this.boats = null;
  }
  // the look of a place that hangs on the story: a war camp has its tents from chapter 13 on, before it is an empty field
  time(s) { return s.kind === 'war_camp' && this.chapter() >= 13 ? 1 : 0; }
  lay(s) { this.laid(s, Infinity); return this.cache.get(s.id + ':' + this.time(s)); }
  // is the plan of the place done?  `ms` of work on it in this picture (whoever needs it at once has it at once: lay)
  laid(s, ms = STEP_MS) {
    const k = s.id + ':' + this.time(s); if (this.cache.has(k)) return true; const J = this.plans, t0 = performance.now(); let g = (J.get(k) || {}).g; if (!g) J.set(k, { s, g: (g = laying(s, this.chapter(), this.spec.spots, (x, y) => this.fn.height(x, y), (x, y) => this.fn.roadAt(x, y))) });
    for (;;) { const r = g.next(); if (r.done) { this.cache.set(k, r.value); J.delete(k); return true; } if (performance.now() - t0 > ms) { this.mostMs = Math.max(this.mostMs, performance.now() - t0); return false; } }
  }
  // between two updates (land.js, each picture): the next few ms of a plan or of a town that is being made
  work(km) { if (this.job) this.go(km); else for (const p of this.plans.values()) { this.laid(p.s); break; } }
  // every few frames: places within reach made (one a frame), those far off taken away
  update(km) {
    const O = this.world.origin;
    if (this.O !== O.x + ',' + O.y) { this.O = O.x + ',' + O.y; for (const p of this.places.values()) this.place(p); }
    let made = 0;
    for (const s of this.spec.settlements) {
      const reach = (s.walled ? (this.phone ? 1.4 : 3.4) : (this.phone ? 0.9 : 1.9)) + s.size * 0.5;
      const d = Math.hypot(s.x - km.x, s.y - km.y);
      const have = this.places.get(s.id);
      const built = this.world.tileAt(s.x, s.y) || this.builtSquare(s.x, s.y);          // a built tile has the place itself (also one still to come in)
      // (a camp of another time than the story's is made again: at once when he is too far to see it change, else game/story_chapter.js does it in a short dark)
      if (have && (d > reach + 0.5 || built || (have.time !== this.time(s) && d > CHANGE_KM + s.size * 0.5))) { if (this.job && this.job.s === s) this.stop(); this.remove(have); this.places.delete(s.id); continue; }
      if (!have && d < reach && !built && made < 1) { if (!this.phone || d < s.size * 0.5 + 0.3) this.make(s, km); else if ((this.job && this.job.s === s) || this.footed(s)) this.go(km, s); made++; }          // (far off: the ground under its houses first, a little in each picture)
      // the phone: a walled town's houses only round the hero (its walls, towers and gates all), made again as he goes
      else if (have && this.phone && s.walled && made < 1 && Math.hypot(have.at.x - km.x, have.at.y - km.y) > 0.09) { if (Math.hypot(have.at.x - km.x, have.at.y - km.y) > 0.22) this.make(s, km); else this.go(km, s); made++; }
    }
    this.updateBoats(km);
    this.updateRoadside(km);
  }
  // the place in his sight that stands there as it was in another time of the story; and that place made anew
  outdated(km) { for (const p of this.places.values()) if (p.time !== this.time(p.s) && Math.hypot(p.s.x - km.x, p.s.y - km.y) <= CHANGE_KM + p.s.size * 0.5) return p; return null; }
  renew(p, km) { this.remove(p); this.places.delete(p.s.id); this.make(p.s, km); }
  // all the towns whose near form belongs to km stand, their houses too (a camera that goes somewhere else waits for them)
  there(km) {
    return this.spec.settlements.every((s) => {
      const d = Math.hypot(s.x - km.x, s.y - km.y); if (d >= (s.walled ? (this.phone ? 1.4 : 3.4) : (this.phone ? 0.9 : 1.9)) + s.size * 0.5 || this.world.tileAt(s.x, s.y) || this.builtSquare(s.x, s.y)) return true;
      const p = this.places.get(s.id); return !!p && (!this.phone || !s.walled || Math.hypot(p.at.x - km.x, p.at.y - km.y) <= 0.17);          // (made round the camera, up to 80 m from the place it looks at, and again after 90 m)
    });
  }
  builtSquare(x, y) { const T = this.world.m && this.world.m.tiles; return !!(T && T.some((t) => x >= t.x && x < t.x + 1 && y >= t.y && y < t.y + 1)); }
  // paving lies on the ground as it swells (town_pieces.js pave..): each corner's height asked once and kept with the piece
  drape(s, it, g0) {
    const g = g0.clone(), p = g.attributes.position, c = Math.cos(it.rot), n = Math.sin(it.rot), Y = it.ys || (it.ys = new Map());
    for (let i = 0; i < p.count; i++) { const a = p.getX(i) * it.w, z = p.getZ(i) * it.d, up = p.getY(i) > 0.5, x = it.x + a * c + z * n, y = it.y + a * n - z * c, k = Math.round(a * 50) * 100003 + Math.round(z * 50); let h = Y.get(k); if (h === undefined) Y.set(k, (h = this.fn.height(s.x + x / 1000, s.y + y / 1000))); p.setXYZ(i, x, h + (up ? it.h * p.getY(i) : -0.1), -y); }
    g.computeVertexNormals(); return g;
  }
  // a place is made: at one go, or (go) a few ms of it in each picture, the old one standing till the new one is there
  make(s, km) { this.stop(); const g = this.making(s, km); while (!g.next().done); }
  go(km, s) {
    if (!this.job) this.job = { s, km: { x: km.x, y: km.y }, time: this.time(s) }, this.job.g = this.making(s, this.job.km); const J = this.job, t0 = performance.now(); if (J.time !== this.time(J.s)) { this.stop(); return; }
    do if (J.g.next().done) { this.job = null; break; } while (performance.now() - t0 < STEP_MS); this.mostMs = Math.max(this.mostMs, performance.now() - t0);
  }
  stop() { if (this.job) { this.job.g.return(); this.job = null; } }
  *making(s, km) {
    const few = [], soft = [], g = new THREE.Group(); let done = false; try { yield* this.pieces(s, km, g, few, soft); done = true; } finally { if (!done) { for (const q of few.concat(soft)) q.dispose(); const all = []; g.traverse((o) => all.push(o)); for (const o of all) { unseen(o); if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) o.geometry.dispose(); } } }          // (unseen takes o out of the group: a list first, or who left a town in the making stopped the game)
    const have = this.places.get(s.id); if (have) this.remove(have); const p = { s, group: g, lay: this.lay(s), time: this.time(s), at: km ? { x: km.x, y: km.y } : { x: s.x, y: s.y } };
    this.place(p); this.group.add(g); this.places.set(s.id, p);
  }
  *pieces(s, km, g, few, soft) {
    const L = this.lay(s); let c = 0; g.name = 'town_' + s.id;
    const by = new Map(), HOUSE = /^(flat|thatch|tall|round|stall)$/;
    const hx = km ? (km.x - s.x) * 1000 : 0, hy = km ? (km.y - s.y) * 1000 : 0, near2 = 260 * 260;
    for (const it of L.items) {
      if (this.phone && s.walled && km && HOUSE.test(it.k) && (it.x - hx) ** 2 + (it.y - hy) ** 2 > near2) continue;
      let a = by.get(it.k); if (!a) by.set(it.k, (a = [])); a.push(it);
    }
    // (a plan's own small things, town_plans.js extra: yard walls as far as the houses, washing and jars nearer)
    if (L.extra) { const n2 = (this.phone ? 170 : 420) ** 2; for (const it of L.extra) { const d2 = (it.x - hx) ** 2 + (it.y - hy) ** 2; if (km && d2 > (it.k === 'yard' ? (this.phone ? near2 : Infinity) : SOFT.test(it.k) && this.phone && it.w < 20 ? 110 * 110 : n2)) continue; let a = by.get(it.k); if (!a) by.set(it.k, (a = [])); a.push(it); } }
    const look = L.look || {}, G = (k) => geo(look[k] || k);
    const base = s.h ?? this.fn.height(s.x, s.y);
    const at = (it) => {
      // each piece on the ground under it (the place is levelled; its edge may not be)
      const y = it.lift ? 0 : this.foot(s, it);
      _p.set(it.x, (it.lift ? base + it.lift : y), -it.y); _q.setFromAxisAngle(_up, it.rot); _s.set(it.w, it.h, it.d);
      return _m.compose(_p, _q, _s);
    };
    // (the kinds with few pieces, banners, gates, racks, the pavilion..., one merged mesh: a draw for them all; the
    // many houses, tents and wall runs instanced)
    yield; for (const [k, list] of by) {
      if (DRAPED.test(k)) { const to = SOFT.test(k) ? soft : few; for (const it of list) { to.push(this.drape(s, it, G(k))); if (++c % 3 === 0) yield; } continue; }
      if (list.length <= (this.phone ? 120 : 40) && list.length * G(k).attributes.position.count < 16000) { for (const it of list) { few.push(!s.walled && VILLAGE[k] ? villageHouse(it, at(it)) : G(k).clone().applyMatrix4(at(it))); if (++c % 12 === 0) yield; } continue; }
      const m = new THREE.InstancedMesh(G(k), this.mat, list.length);
      for (let i = 0; i < list.length; i++) { m.setMatrixAt(i, at(list[i])); if (++c % 200 === 0) yield; }
      m.castShadow = !this.phone; m.receiveShadow = true; m.name = 'town_' + k;
      m.computeBoundingSphere(); g.add(m);
      // (a war camp's 4,000 tents, stakes and fires were 124,000 triangles in every picture, wherever the camera looked)
      if (this.phone) { const G = m.geometry; if (!G.boundingSphere) G.computeBoundingSphere(); const b = G.boundingSphere, big = list.reduce((a, it) => Math.max(a, it.w, it.h, it.d), 1); seenOnly(m, big * (b.radius + b.center.length()), { step: 6, far: SMALL.has(k) ? 230 * Math.max(...list.map((it) => it.h)) : 0 }); }
    }
    for (const list of by.values()) for (const it of list) if (it.low !== undefined && it.y0 - it.low > 0.12) { const h = it.y0 - it.low + 0.2; few.push(geo(it.k === 'round' ? 'footingR' : 'footing').clone().applyMatrix4(_m.compose(_p.set(it.x, it.low - 0.19, -it.y), _q.setFromAxisAngle(_up, it.rot), _s.set(it.w * 1.13, h, it.d * 1.17)))); }
    yield; if (soft.length) { const fg = yield* mergeSlow(soft); for (const q of soft) q.dispose(); soft.length = 0; const m = new THREE.Mesh(fg, GROUND); m.receiveShadow = true; m.renderOrder = -4; m.name = 'town_ground'; g.add(m); }
    yield; if (few.length) { const fg = yield* mergeSlow(few); for (const q of few) q.dispose(); few.length = 0; const m = new THREE.Mesh(fg, this.mat); m.castShadow = !this.phone; m.receiveShadow = true; m.name = 'town_few'; g.add(m); }
  }
  place(p) { const O = this.world.origin; p.group.position.set((p.s.x - O.x) * 1000, 0, -(p.s.y - O.y) * 1000); }
  remove(p) { this.group.remove(p.group); const all = []; p.group.traverse((o) => all.push(o)); for (const o of all) unseen(o); p.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) o.geometry.dispose(); }); }
  // the things by the roads near him (spec.roadside): one instanced mesh a kind, made again after 150 m
  updateRoadside(km) {
    if (this.rsAt && Math.hypot(this.rsAt.x - km.x, this.rsAt.y - km.y) < 0.15 && this.rsO === this.O) return;
    this.rsAt = { x: km.x, y: km.y }; this.rsO = this.O;
    const O = this.world.origin, R = this.phone ? 0.45 : 1.6, SZ = { well: [2.4, 1.1, 2.4], cart: [3.4, 1.6, 1.9], shrine: [3.6, 1.2, 3.6], seat: [1.8, 1, 1.6], mile: [1, 1, 1], stall: [4, 2.6, 3] };
    // (one merged mesh for all of them: one draw)
    const parts = []; this.rsSolid = [];
    for (const it of this.spec.roadside) {
      if (!SZ[it.kind] || Math.abs(it.x - km.x) > R || Math.abs(it.y - km.y) > R || parts.length >= (this.phone ? 60 : 260)) continue;
      if (this.world.tileAt(it.x, it.y)) continue;
      const o = this.fn.sample(it.x, it.y, {}); if (o.h < 1.2 || o.town > 0.45 || o.street > 0.3 || o.road > 0.6) continue;          // (road: where another one crosses there)
      const [w, h, d] = SZ[it.kind];
      // (on a slope at the height of its lower side; none where it would be half in the hill: a tree's platform stood 7 m in the air)
      let low = o.h; for (let k = 0; k < 8; k++) low = Math.min(low, this.fn.height(it.x + Math.cos(k * Math.PI / 4) * w / 2000, it.y + Math.sin(k * Math.PI / 4) * w / 2000)); if (o.h - low > 0.7) continue;
      _p.set((it.x - O.x) * 1000, low - 0.02, -(it.y - O.y) * 1000); _q.setFromAxisAngle(_up, it.rot); _s.set(w, h, d);
      parts.push(geo(it.kind).clone().applyMatrix4(_m.compose(_p, _q, _s)));
      this.rsSolid.push({ x: _p.x, z: _p.z, r: Math.max(w, d) * 0.45 });
    }
    // the fords: a row of stakes on each side of the way across, stepping stones down each bank
    for (const f of this.spec.fords) {
      if (Math.abs(f.x - km.x) > R || Math.abs(f.y - km.y) > R || this.world.tileAt(f.x, f.y)) continue;
      const dir = this.fordDir(f); if (!dir) continue;
      const [ux, uy] = dir, nx = -uy, ny = ux, half = f.r, hw = 0.004;
      for (let t = -half; t <= half; t += 0.005) for (const sd of [-1, 1]) {
        const x = f.x + ux * t + nx * hw * sd, y = f.y + uy * t + ny * hw * sd, g = this.fn.height(x, y);
        if (g > WATER_Y + 0.6) continue;                                      // (only where the water is)
        _p.set((x - O.x) * 1000, g - 0.1, -(y - O.y) * 1000); _q.setFromAxisAngle(_up, hash2(Math.round(x * 1e4), Math.round(y * 1e4), 5) * 6); _s.set(0.16, Math.max(1.2, WATER_Y + 0.9 - g), 0.16);
        parts.push(geo('post').clone().applyMatrix4(_m.compose(_p, _q, _s)));
      }
      for (let t = -half - 0.012; t <= half + 0.012; t += 0.0035) {
        const x = f.x + ux * t, y = f.y + uy * t, g = this.fn.height(x, y); if (g < WATER_Y - 0.5 || g > WATER_Y + 0.9) continue;
        _p.set((x - O.x) * 1000 + (hash2(Math.round(t * 1e4), 1, 6) - 0.5) * 2, g - 0.1, -(y - O.y) * 1000); _q.setFromAxisAngle(_up, t * 900); _s.set(0.7, 0.35, 0.55);
        parts.push(geo('stone').clone().applyMatrix4(_m.compose(_p, _q, _s)));
      }
    }
    for (const b of this.banksNear(km, R)) {
      // (the steps face the water: their low end, local -z, turned to (nx, -ny) in the scene)
      _p.set((b.x - O.x) * 1000, b.h - 0.3, -(b.y - O.y) * 1000); _q.setFromAxisAngle(_up, Math.atan2(-b.nx, b.ny)); _s.set(6, 1.4, 5);
      parts.push(geo('ghat').clone().applyMatrix4(_m.compose(_p, _q, _s)));
    }
    if (this.rs) { this.group.remove(this.rs); this.rs.geometry.dispose(); this.rs = null; }
    if (parts.length) {
      const g = mergeGeometries(parts); for (const q of parts) q.dispose();
      this.rs = new THREE.Mesh(g, this.mat); this.rs.name = 'land_roadside'; this.rs.castShadow = !this.phone; this.rs.receiveShadow = true; this.group.add(this.rs);
    }
  }
  // the landings along the rivers, about every 1.3 km on alternate banks: { x, y (km, on the bank), nx, ny (to the water) }
  // or null where no bank is found; found the first time the hero comes near
  banksNear(km, R) {
    if (!this.bankCand) {
      this.bankCand = [];
      for (const r of this.spec.rivers) {
        if (r.outer) continue; let walked = 0, next = 0.6, side = 1;
        for (let i = 0; i < r.pts.length - 1; i++) {
          const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue;
          for (let t = 0; t < L; t += 0.05) { walked += 0.05; if (walked < next) continue; next = walked + 1.3; side = -side;
            this.bankCand.push({ x: a[0] + (b[0] - a[0]) * (t / L), y: a[1] + (b[1] - a[1]) * (t / L), tx: (b[0] - a[0]) / L, ty: (b[1] - a[1]) / L, side, bank: undefined }); }
        }
      }
    }
    const out = [];
    for (const c of this.bankCand) {
      if (Math.abs(c.x - km.x) > R || Math.abs(c.y - km.y) > R) continue;
      if (c.bank === undefined) {
        c.bank = null;
        const nx = -c.ty * c.side, ny = c.tx * c.side;
        if (this.fn.height(c.x, c.y) < WATER_Y - 0.6) for (let d = 0.004; d < 0.5; d += 0.004) {
          const x = c.x + nx * d, y = c.y + ny * d, h = this.fn.height(x, y);
          if (h > WATER_Y + 0.15) { if (h < WATER_Y + 2.5) c.bank = { x, y, nx: -nx, ny: -ny, h }; break; }
        }
      }
      if (c.bank && !this.world.tileAt(c.bank.x, c.bank.y)) out.push(c.bank);
    }
    return out;
  }
  // the way across at a ford: along its road where it crosses (the road's nearest leg), else across the river
  fordDir(f) {
    if (f.dir !== undefined) return f.dir;
    let best = null, bd = 0.05;
    for (const r of this.spec.roads) {
      if (f.road && r.id !== f.road) continue;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const a = r.pts[i], b = r.pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (!L2) continue;
        const t = Math.max(0, Math.min(1, ((f.x - a[0]) * dx + (f.y - a[1]) * dy) / L2)), d = Math.hypot(a[0] + dx * t - f.x, a[1] + dy * t - f.y);
        if (d < bd) { bd = d; const L = Math.sqrt(L2); best = [dx / L, dy / L]; }
      }
    }
    return (f.dir = best);
  }
  // a thing by the road at a scene point (widened by pad m), or null
  bump(p, pad = 0) { for (const b of this.rsSolid || []) if ((b.x - p.x) ** 2 + (b.z - p.z) ** 2 < (b.r + pad) ** 2) return 'solid'; return null; }
  // where a boat lies at a bank (x, y km; nx, ny to the water), from `d` metres off it: so far out that there is water under its keel, or, where the river is shallow for long, on the mud. { x, y, h: its keel's height }
  afloat(x, y, nx, ny, d) { const at = (q) => { const X = x + nx * q / 1000, Y = y + ny * q / 1000, low = Math.max(this.fn.height(X, Y), this.fn.height(X - ny * 0.003, Y + nx * 0.003), this.fn.height(X + ny * 0.003, Y - nx * 0.003)); return { x: X, y: Y, h: Math.max(WATER_Y - 0.34, low) }; }; for (let q = d; q <= d + 12; q += 2) { const p = at(q); if (p.h < WATER_Y - 0.3) return p; } return at(d); }
  // boats at the ferries near the hero (one instanced mesh)
  updateBoats(km) {
    if (!this.boats) {
      this.boats = new THREE.InstancedMesh(geo('boat'), this.mat, 64); this.boats.count = 0; this.boats.frustumCulled = false; this.boats.name = 'land_boats'; this.group.add(this.boats);
    }
    if (this.boatAt && Math.hypot(this.boatAt.x - km.x, this.boatAt.y - km.y) < 0.1 && this.boatO === this.O) return;
    this.boatAt = { x: km.x, y: km.y }; this.boatO = this.O;
    const O = this.world.origin; let n = 0;
    for (const f of this.spec.ferries) {
      if (Math.hypot(f.x - km.x, f.y - km.y) > (this.phone ? 1.2 : 2.5)) continue;
      for (const l of f.landings || []) {
        if (n >= 64) break;
        const side = this.world.land ? this.world.land.bank(l) : l; if (side === l && this.world.tileAt(l.x, l.y)) continue;       // (on a built tile only where its own shore is known)
        const ang = Math.atan2(side.ny, side.nx);
        const f = this.afloat(side.x, side.y, side.nx, side.ny, 9); _p.set((f.x - O.x) * 1000, f.h, -(f.y - O.y) * 1000); _q.setFromAxisAngle(_up, ang + 1.2); _s.set(10, 2, 9);
        this.boats.setMatrixAt(n++, _m.compose(_p, _q, _s));
      }
    }
    for (const b of this.banksNear(km, this.phone ? 1.2 : 2.5)) {
      if (n >= 64) break; const ang = Math.atan2(b.ny, b.nx);
      const f = this.afloat(b.x, b.y, b.nx, b.ny, 7); _p.set((f.x - O.x) * 1000, f.h, -(f.y - O.y) * 1000); _q.setFromAxisAngle(_up, ang + 1.3); _s.set(8, 1.8, 8);
      this.boats.setMatrixAt(n++, _m.compose(_p, _q, _s));
    }
    this.boats.count = n; this.boats.instanceMatrix.needsUpdate = true;
  }
  // a wall or house in the way of the step p -> p + dir * dist (scene positions): its face's normal (scene), or null
  wallAhead(p, dir, dist) {
    const O = this.world.origin;
    for (const pl of this.places.values()) {
      const sx = (pl.s.x - O.x) * 1000, sz = -(pl.s.y - O.y) * 1000;
      const lx = p.x - sx, ly = -(p.z - sz);                 // metres east, north of the place's middle
      if (Math.abs(lx) > pl.lay.R + 20 || Math.abs(ly) > pl.lay.R + 20) continue;
      const dx = dir.x, dy = -dir.z;
      let best = null, bt = dist + 0.3;
      for (const b of solidsNear(pl.lay, lx, ly, dist + 2)) {
        if (b.ring) continue;
        if (Math.abs(b.x - lx) > b.hw + b.hd + dist + 2 || Math.abs(b.y - ly) > b.hw + b.hd + dist + 2) continue;
        // into the box's frame (its rotation is about up: x east, y north)
        const c = Math.cos(b.rot), s = Math.sin(b.rot);
        const rx = (lx - b.x) * c + (ly - b.y) * s, ry = -(lx - b.x) * s + (ly - b.y) * c;
        const ux = dx * c + dy * s, uy = -dx * s + dy * c;
        // he stands nearer than his own width already, or in it (a push of the crowd, a cut road, a house that came in round him): out he
        // may, by the nearest side, and along it; only further in he may not.  (Every way was shut, also the one straight off the wall)
        const ox = b.hw + 0.3 - Math.abs(rx), oy = b.hd + 0.3 - Math.abs(ry);
        if (ox > 0 && oy > 0) {
          const nxL = ox < oy ? Math.sign(rx) || 1 : 0, nyL = nxL ? 0 : Math.sign(ry) || 1; if (ux * nxL + uy * nyL >= -1e-4) continue;
          bt = 0; best = new THREE.Vector3(nxL * c - nyL * s, 0, -(nxL * s + nyL * c)); continue;
        }
        const t = slab(rx, ry, ux, uy, b.hw + 0.3, b.hd + 0.3);
        if (t !== null && t < bt) {
          bt = t;
          // the face hit: the larger of the two (normalised) coordinates at the hit point
          const hx = rx + ux * t, hy = ry + uy * t;
          const nxL = Math.abs(hx) / (b.hw + 0.3) > Math.abs(hy) / (b.hd + 0.3) ? Math.sign(hx) : 0, nyL = nxL ? 0 : Math.sign(hy);
          const nx = nxL * c - nyL * s, ny = nxL * s + nyL * c;
          best = new THREE.Vector3(nx, 0, -ny);
        }
      }
      if (best) return best;
    }
    return null;
  }
  // does (x, z) of the scene lie in a wall or a house of a place (pad: metres round it)?
  within(x, z, pad = 0) {
    const O = this.world.origin;
    for (const pl of this.places.values()) {
      const lx = x - (pl.s.x - O.x) * 1000, ly = -(z + (pl.s.y - O.y) * 1000); if (Math.abs(lx) > pl.lay.R + 5 || Math.abs(ly) > pl.lay.R + 5) continue;
      for (const b of solidsNear(pl.lay, lx, ly, pad)) { if (b.ring) continue; const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = lx - b.x, dy = ly - b.y; if (Math.abs(dx * c + dy * s) < b.hw + pad && Math.abs(-dx * s + dy * c) < b.hd + pad) return true; }
    }
    return false;
  }
  // how far a ray from p along dir (scene, its height change by dy a metre along) runs before a wall or house of a
  // place: the follow camera pulls in before it (main.js), or Infinity
  // It also comes down through a roof (a camera above the thatch looked at one who stood under it).  cloth: also the cloth or
  // thatch of the open pieces, which the follow camera looks through
  rayDist(p, dir, dist, cloth = false) {
    const O = this.world.origin; let best = Infinity;
    const hl = Math.max(1e-4, Math.hypot(dir.x, dir.z)), dx = dir.x / hl, dy = -dir.z / hl, rise = dir.y / hl, flat = dist * hl;
    for (const pl of this.places.values()) {
      const sx = (pl.s.x - O.x) * 1000, sz = -(pl.s.y - O.y) * 1000, lx = p.x - sx, ly = -(p.z - sz);
      if (Math.abs(lx) > pl.lay.R + dist || Math.abs(ly) > pl.lay.R + dist) continue;
      for (const b of dist < 60 ? solidsNear(pl.lay, lx, ly, dist) : pl.lay.solids) {
        if (b.ring || (b.see && !(cloth && b.roof)) || Math.abs(b.x - lx) > b.hw + b.hd + dist || Math.abs(b.y - ly) > b.hw + b.hd + dist) continue;
        const c = Math.cos(b.rot), s = Math.sin(b.rot);
        let t = slab((lx - b.x) * c + (ly - b.y) * s, -(lx - b.x) * s + (ly - b.y) * c, dx * c + dy * s, -dx * s + dy * c, b.hw, b.hd);
        if (t === null || t > flat || t >= best) continue;
        const base = b.y0 ?? (b.y0 = this.foot(pl.s, b));          // (each house on its own ground: on a slope the walls asked here lay metres above or under the drawn ones)
        const top = base + (b.see ? b.roof : (b.h || 4) + 0.3);
        if (b.see || p.y + rise * t > top) {          // over its roof: only what comes down (or up) through it within its four sides
          if (!b.see && rise >= 0) continue; const tr = (top - p.y) / rise; if (!(tr >= t) || tr > flat || tr >= best || Math.abs(rise) < 1e-6) continue;
          const x = lx - b.x + dx * tr, y = ly - b.y + dy * tr; if (Math.abs(x * c + y * s) > b.hw || Math.abs(-x * s + y * c) > b.hd) continue; t = tr;
        }
        best = t;
      }
    }
    return best;
  }
  // the ground under all pieces of a place, FOOT_MS of it at a time; is it done?  (A camp of the war in the hills: 100 ms in one picture as he rode up)
  footed(s) {
    if (!this.laid(s)) return false; const L = this.lay(s), I = L.items, t0 = performance.now(); let i = L.footAt || 0;
    for (; i < I.length; i++) { if (!I[i].lift) this.foot(s, I[i]); if (performance.now() - t0 > FOOT_MS) { i++; break; } }
    L.footAt = i; return i >= I.length;
  }
  // the ground a piece of the place s stands on (inside the walls it is level, but in the towns on terraces).  On a slope a house stands so high that its upper side is not
  // deep in the ground, and make() lays a footing of earth under the side that hangs over it (30 Dec: in the hills one stood 3 m in the air)
  foot(s, it) {
    if (it.y0 !== undefined && it.at0 === s) return it.y0; let y;
    if (s.walled && !terraced(s.id) && Math.abs(it.x) < s.wallS * 1000 - 12 && Math.abs(it.y) < s.wallS * 1000 - 12) y = s.h ?? this.fn.height(s.x, s.y);
    else { const H = (x, z) => this.fn.height(s.x + x / 1000, s.y + z / 1000); y = H(it.x, it.y); if (ON_FOOT.has(it.k) && it.w) { const h = corners(H, it, it.k === 'round' ? 0.4 : 0.55); y = Math.max(y, Math.max(...h) - 0.3); it.low = Math.min(...h); } }
    it.at0 = s; return (it.y0 = y - 0.05);
  }
  // the roofs near p: f(roof, x, y): p in the house's own directions; w, d half its roof, lo and hi the heights of the eave's underside and the top (scene)
  roofsNear(p, dist, f) {
    const O = this.world.origin; for (const pl of this.places.values()) {
      const lx = p.x - (pl.s.x - O.x) * 1000, ly = -(p.z + (pl.s.y - O.y) * 1000); if (Math.abs(lx) > pl.lay.R + dist || Math.abs(ly) > pl.lay.R + dist) continue;
      for (const b of solidsNear(pl.lay, lx, ly, dist + 12)) {
        const H = b.k && HIPS[b.k]; if (!H) continue; const x = lx - b.x, y = ly - b.y, far = (b.hw + b.hd) * 1.5 + dist; if (Math.abs(x) > far || Math.abs(y) > far) continue; const c = Math.cos(b.rot), s = Math.sin(b.rot), base = b.y0 ?? (b.y0 = this.foot(pl.s, b));
        f({ w: b.w * H[0], d: b.d * H[0], lo: base + b.h * H[1], hi: base + b.h * H[2], k: H[3] / H[0], round: !!H[4], c, s }, x * c + y * s, -x * s + y * c);
      }
    }
  }
  // The lens under the eaves (25 Dec: beside a hut the camera hung in its thatch, which filled the picture).  p: his head; dir: from there to the
  // lens, dist m off.  -> { rise: the steepest way (dy a metre along) that goes in under every roof on it, or Infinity; hit: how far it is along
  // dir to the first roof it cannot get under (he sits as high as the eave), or Infinity }
  eaves(p, dir, dist) {
    const hl = Math.max(1e-4, Math.hypot(dir.x, dir.z)), dx = dir.x / hl, dy = -dir.z / hl, up = dir.y / hl, flat = dist * hl, out = { rise: Infinity, hit: Infinity };
    this.roofsNear(p, dist, (R, x, y) => {
      const u = dx * R.c + dy * R.s, v = -dx * R.s + dy * R.c, t = hipRay(R, x, y, p.y, u, v, up, EAVE_M); if (!t || t[0] > flat) return;
      const rise = (R.lo - EAVE_M.under - p.y) / Math.max(0.3, Math.min(flat, t[2])); if (rise >= 0) out.rise = Math.min(out.rise, rise); else if (t[0] > 0) out.hit = Math.min(out.hit, t[0] / hl);
    });
    return out;
  }
  // how far it is from p up to the underside of an eave over it (less than 0: p is in the roof), or Infinity
  eaveOver(p) {
    let best = Infinity; this.roofsNear(p, 1, (R, x, y) => { if (Math.abs(x) > R.w + 0.2 || Math.abs(y) > R.d + 0.2 || (R.round && Math.hypot(x, y) > R.w + 0.2)) return; const f = R.round ? Math.hypot(x, y) / R.w : Math.max(Math.abs(x) / R.w, Math.abs(y) / R.d), top = R.hi - (R.hi - R.lo) * Math.max(0, (f - R.k) / (1 - R.k)); if (p.y < top + EAVE_M.over) best = Math.min(best, R.lo - p.y); });
    return best;
  }
  // the places made now (the test)
  testApi() { let inst = 0, draws = 0; for (const p of this.places.values()) p.group.traverse((o) => { if (o.isInstancedMesh) { if (!o.name.endsWith('_seen')) { inst += o.count; draws++; } } else if (o.isMesh) { inst += o.geometry.attributes.position.count / 36 | 0; draws++; } }); return { places: [...this.places.keys()], pieces: inst, draws, boats: this.boats ? this.boats.count : 0 }; }
}
// a ray from (x, y) along (u, v) against the box |x| < hw, |y| < hd: the distance to its face, or null (0 when inside)
function slab(x, y, u, v, hw, hd) {
  if (Math.abs(x) < hw && Math.abs(y) < hd) return 0;
  let t0 = -Infinity, t1 = Infinity;
  for (const [p, d, h] of [[x, u, hw], [y, v, hd]]) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(p) > h) return null; continue; }
    let a = (-h - p) / d, b = (h - p) / d; if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
  }
  return t1 >= t0 && t0 >= 0 ? t0 : null;
}
// a ray from (x, y, z) along (u, v), rising by `up` a metre, through a hip or cone roof with the air E round it: [where it goes in (0: he is in
// it), where it comes out, where it leaves the roof's four sides], in metres along the ground, or null
function hipRay(R, x, y, z, u, v, up, E) {
  const lo = R.lo - E.under, h = R.hi - R.lo, n = [], w = R.w + E.side, d = R.d + E.side; let a = 0, b = Infinity, side = Infinity;
  const cut = (at, by, flat) => { if (Math.abs(by) < 1e-9) { if (at > 0) b = -1; return; } const t = -at / by; if (by > 0) { b = Math.min(b, t); if (flat) side = Math.min(side, t); } else a = Math.max(a, t); };
  cut(lo - z, -up); cut(z - R.hi - E.over, up);
  // the slopes: |x| / w + (1 - k) (z - z0) / h < 1 and so on; and the sides themselves
  const q = (1 - R.k) / h, z0 = R.lo + E.over; if (R.round) { for (let i = 0; i < 8; i++) { const e = i * Math.PI / 4, c = Math.cos(e), s = Math.sin(e); n.push([c, s, w]); } } else n.push([1, 0, w], [-1, 0, w], [0, 1, d], [0, -1, d]);
  for (const [i, j, m] of n) { const o = i * x + j * y, k = i * u + j * v; cut(o - m, k, true); cut(o / m + q * (z - z0) - 1, k / m + q * up); }
  return b > a ? [a, b, side] : null;
}
