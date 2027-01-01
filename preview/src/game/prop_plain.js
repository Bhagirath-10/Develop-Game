// What a mission puts on the ground (spawn_prop) where the preview has no model of its own.  Every such thing was the
// same brown 40 cm box: 199 of the 236 models the missions name, in 143 of the 208 missions, so a pyre, a cow, a jar
// of ghee and Bhishma's bed of arrows all looked alike, and the hero stood on boxes.  Here each gets the plain shape
// of what it is, read from its name: logs with a flame, jars, sacks, posts, a covered body, a wheel, a boat; the
// animals are the built ones.  A name that is only a spot on the ground, or a group of people, shows nothing.
// One mesh and one material each (painted corners), made of a few hundred triangles; a guess at the look, not a model.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gltfLoader } from '../gltf.js';
import { makeHorse, makeChariot, CHARIOT } from './player/mount.js';
import { isWhite, whiten } from './white_coat.js';
import { bigProp, BIG } from './big_scenes.js';
import { burns } from '../render/burning.js';
import { makeFlame } from '../render/flame.js';
import { RQ } from '../render/quality.js';

const HAY = [0xab8240, 0xbf9850, 0x937040];          // (warmer than STRAW: the set's paint takes a quarter of a colour's strength, and thin tan went to pale green)
const WOOD = 0x6b4a2c, DARK = 0x4a321e, CLAY = 0x9a5b3a, JUTE = 0xb09468, STRAW = 0xc2a45c, LINEN = 0xe6dcc4, STONE = 0x8d8574, EARTH = 0x7d6242,
  IRON = 0x6a6a70, GOLD = 0xc9973a, LEAF = 0x55692f, RED = 0x9c2f22;
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, name: 'plain_prop' });

// a part: its geometry in a colour, moved to its place
function part(P, geo, colour, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const s = g.attributes.stuff ? 0.96 : 0.92 + 0.08 * ((Math.floor(i / 3) * 7) % 5) / 4; a[i * 3] = c.r * s; a[i * 3 + 1] = c.g * s; a[i * 3 + 2] = c.b * s; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); P.push(g);
}
// a bundle of straw standing at (x, y, z): rings [height, radius, light], its stalks as streaks up its side, c: [colour, a darker, a paler]
export function straw(P, x, y, z, rings, c, n = 9, rough = 0.06, seed = 1, lean = [0, 0]) {
  const H = (i) => { const s = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return s - Math.floor(s); }, C = c.map((k) => new THREE.Color(k)), pos = [], ink = [];
  const at = (r, i) => { const [h, q] = rings[r], a = (i % n) / n * Math.PI * 2 + 0.3 * seed, k = q * (1 + (H((i % n) * 7 + r * 31) - 0.5) * rough * 2); return [Math.cos(a) * k + lean[0] * h, h + (H((i % n) * 3 + r * 17) - 0.5) * rough * 0.6, Math.sin(a) * k + lean[1] * h]; };
  const col = (r, i) => { const q = H((i % n) * 11 + 5), b = q > 0.66 ? C[2] : q < 0.33 ? C[1] : C[0], l = rings[r][2] * (0.86 + 0.28 * H((i % n) * 13 + r * 5)); return [b.r * l, b.g * l, b.b * l]; };
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { pos.push(...at(r + u, i + v)); ink.push(...col(r + u, i)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.translate(x, y, z); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 3)); P.push(g);
}
const cyl = (r, h, n = 8, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
const ball = (r) => new THREE.SphereGeometry(r, 10, 7);
const lathe = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 12);

// One who lies under a cloth: a sheet of 156 triangles drawn over head, chest, knees and feet, its hem in soft folds on
// the ground.  Each a little longer or shorter, turned, and of another unbleached linen; several are still one mesh.
const SHROUD = [0xb5a585, 0xa39274, 0xc0b190, 0xab9d84];
//            z      half width, height, height of the middle line (the dip between the legs, the ridge of the face)
const LIE = [[-0.95, 0.15, 0.02, 1], [-0.89, 0.18, 0.2, 0.8], [-0.8, 0.18, 0.165, 0.74], [-0.62, 0.18, 0.12, 0.76], [-0.38, 0.21, 0.175, 0.78], [-0.15, 0.24, 0.165, 0.82], [0.08, 0.27, 0.19, 1],
  [0.28, 0.27, 0.205, 1.02], [0.47, 0.31, 0.235, 1], [0.6, 0.27, 0.19, 0.98], [0.68, 0.17, 0.15, 1.05], [0.76, 0.15, 0.2, 1.1], [0.86, 0.14, 0.19, 1.1], [0.95, 0.11, 0.02, 1]];
let laid = 0;
function shroud(P, x, y0, z, horse) {
  const k = ++laid, r = (a) => Math.sin(k * 12.99 + a * 4.7), long = 1 + 0.05 * r(1), turn = 0.16 * r(2), head = 0.05 * r(3), knee = 0.04 * r(4), col = new THREE.Color(SHROUD[k % SHROUD.length]);
  const U = [-1, -0.74, -0.4, 0, 0.4, 0.74, 1], UP = [0, 0.6, 0.97], pos = [], ink = [], idx = [], c = Math.cos(turn), s = Math.sin(turn);
  LIE.forEach(([lz, hw, h, mid], i) => U.forEach((u, j) => {
    const a = Math.abs(u), hem = a === 1, fold = Math.sin(i * 2.3 + j * 1.9 + k), wide = horse ? 1.75 : 1, up = horse ? 0.34 + 0.12 * Math.sin((i / 13) * 6) : h;
    const px = (u * hw * (hem ? 1.22 + 0.2 * fold : 1) + (i > 10 ? head : i > 2 && i < 6 ? knee : 0)) * wide, pz = lz * long * (horse ? 1.25 : 1) + (hem ? 0.03 * fold : 0);
    const py = hem || i === 0 || i === 13 ? 0.012 : up * (a === 0 ? (horse ? 1 : mid) : UP[a > 0.5 ? 1 : 2]) * (1 + 0.05 * fold);
    pos.push(x + px * c + pz * s, y0 + py, z - px * s + pz * c);
    const l = 0.7 + 0.3 * Math.min(1, py / 0.17) + 0.05 * fold; ink.push(col.r * l, col.g * l, col.b * l);
  }));
  for (let i = 0; i < 13; i++) for (let j = 0; j < 6; j++) { const a = i * 7 + j, b = a + 7; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 3)); g.setIndex(idx); g.computeVertexNormals();
  P.push(g.toNonIndexed()); g.dispose();
}

// the shapes: each adds its parts round (x, z)
const S = {
  jar(P, x, z, c = CLAY) { part(P, lathe([[0, 0], [0.12, 0.01], [0.21, 0.17], [0.19, 0.31], [0.09, 0.4], [0.13, 0.45], [0.1, 0.45]]), c, x, 0, z); },
  goldJar(P, x, z) { S.jar(P, x, z, GOLD); part(P, cyl(0.215, 0.03, 12), RED, x, 0.17, z); },
  tied(P, x, z) { const c = [LINEN, 0x8a6a4a, RED, 0x35507a, STRAW][Math.abs(Math.round(x * 7 + z * 11)) % 5], b = ball(0.24); b.scale(1.15, 0.75, 1); part(P, b, c, x, 0.17, z); part(P, new THREE.ConeGeometry(0.09, 0.13, 6), c, x, 0.38, z, Math.PI); },     // a man's things in a cloth, knotted on top
  umbrella(P, x, z) { part(P, cyl(0.035, 2.9, 6), GOLD, x, 1.45, z); part(P, new THREE.ConeGeometry(1.05, 0.5, 12), 0xeadfc6, x, 2.85, z); part(P, cyl(1.06, 0.14, 12), RED, x, 2.56, z); part(P, ball(0.07), GOLD, x, 3.14, z); },
  brazier(P, x, z) { for (let i = 0; i < 3; i++) part(P, cyl(0.025, 0.6, 5), IRON, x + Math.cos(i * 2.1) * 0.18, 0.3, z + Math.sin(i * 2.1) * 0.18); part(P, lathe([[0, 0.5], [0.2, 0.54], [0.32, 0.7], [0.28, 0.7]]), IRON, x, 0, z); P.flames.push([x, 0.66, z, 0.45]); },
  ploughGold(P, x, z) { S.plough(P, x, z, GOLD); },
  plough(P, x, z, c = WOOD) { part(P, cyl(0.05, 2.3, 6), c, x, 0.42, z + 0.75, Math.PI / 2 - 0.16); part(P, new THREE.BoxGeometry(0.13, 0.12, 0.8), DARK, x, 0.1, z - 0.3, 0.14); part(P, new THREE.ConeGeometry(0.07, 0.3, 6), c === GOLD ? GOLD : IRON, x, 0.06, z + 0.2, Math.PI / 2 + 0.2); part(P, cyl(0.035, 1, 6), c, x, 0.55, z - 0.62, -0.3); },
  // a well of field stone with its beam, rope and pot
  well(P, x, z) { part(P, lathe([[1.0, 0], [1.02, 0.7], [0.72, 0.74], [0.7, 0.1], [0, 0.1]]), STONE, x, 0, z); part(P, cyl(0.7, 0.02, 14), 0x1d2a2c, x, 0.3, z);
    for (let i = 0; i < 11; i++) { const a = i * 0.571; part(P, new THREE.BoxGeometry(0.5, 0.2, 0.34), i % 2 ? STONE : 0x7a7264, x + Math.sin(a) * 0.9, 0.72, z + Math.cos(a) * 0.9, 0, a, 0.03 * (i % 3)); }
    for (const d of [-0.95, 0.95]) part(P, cyl(0.07, 2.1, 7), WOOD, x + d, 1.05, z); part(P, cyl(0.06, 2.3, 7), DARK, x, 2.05, z, 0, 0, Math.PI / 2); part(P, cyl(0.13, 0.4, 8), JUTE, x, 2.05, z, 0, 0, Math.PI / 2); part(P, cyl(0.015, 1.1, 4), JUTE, x + 0.1, 1.5, z); S.jar(P, x + 1.45, z + 0.5); S.jar(P, x + 1.2, z + 0.95); },
  // a dry water-cut in flat land: two banks of broken earth with stones in the bed between them, 11 m long
  gully(P, x, z) {
    for (const d of [-1, 1]) for (let i = 0; i < 8; i++) { const b = ball(1); b.scale(0.95 + 0.25 * Math.sin(i * 3 + d), 0.62 + 0.24 * Math.sin(i * 2.3 + d), 1.15); part(P, b, i % 3 ? EARTH : 0x6a5236, x + d * (3.6 + 0.3 * Math.sin(i * 1.7)) + 0.5 * Math.sin(i * 0.6), 0, z - 5.2 + i * 1.5, 0, i); }
    for (let i = 0; i < 12; i++) { const b = ball(0.13 + 0.05 * (i % 3)); b.scale(1.2, 0.6, 1); part(P, b, i % 2 ? STONE : 0x9a8d72, x + 0.5 * Math.sin(i * 0.6) + Math.sin(i * 5.1) * 0.8, 0.05, z - 5 + i * 0.9); } },
  // a craftsman's open shed: four posts, a thatched roof, a bench, a wheel against the post
  shed(P, x, z) { for (const a of [-2.2, 2.2]) for (const b of [-1.5, 1.5]) part(P, cyl(0.09, b < 0 ? 2.3 : 2.9, 7), WOOD, x + a, b < 0 ? 1.15 : 1.45, z + b); part(P, new THREE.BoxGeometry(5.4, 0.18, 4.2), STRAW, x, 2.72, z, -0.2); for (const b of [-1, 0, 1]) part(P, new THREE.BoxGeometry(5.5, 0.07, 0.09), DARK, x, 2.86 + b * 0.27, z + b * 1.3, -0.2);
    part(P, new THREE.BoxGeometry(2.4, 0.08, 0.6), WOOD, x - 0.4, 0.8, z - 1.1); for (const d of [-1.4, 0.6]) part(P, new THREE.BoxGeometry(0.1, 0.78, 0.5), DARK, x + d, 0.39, z - 1.1); for (const d of [-1, -0.5, 0.1]) part(P, cyl(0.03, 0.45, 5), IRON, x + d, 0.87, z - 1.1, 0, d, Math.PI / 2); S.wheel(P, x + 1.7, z - 1.2); S.wheel(P, x + 2.5, z + 0.9); },
  // a mat with bowls of rice on leaf plates
  meal(P, x, z) { part(P, new THREE.BoxGeometry(1.5, 0.03, 0.8), JUTE, x, 0.02, z); for (const d of [-0.62, 0.62]) part(P, new THREE.BoxGeometry(0.08, 0.034, 0.8), RED, x + d, 0.022, z); for (const d of [-0.32, 0.32]) { part(P, cyl(0.24, 0.015, 9), LEAF, x + d, 0.045, z); part(P, lathe([[0, 0.02], [0.1, 0.02], [0.17, 0.13], [0.155, 0.13], [0.09, 0.05]]), CLAY, x + d, 0.04, z); const b = ball(0.14); b.scale(1, 0.55, 1); part(P, b, 0xf3eee0, x + d, 0.155, z); } },
  // a wrestlers' ring: raked sand inside a low rope on posts
  sandRing(P, x, z) { part(P, cyl(4.6, 0.5, 28), 0xd8c08c, x, -0.2, z); for (let i = 1; i < 5; i++) part(P, new THREE.TorusGeometry(i * 0.95, 0.03, 4, 30), 0xc4aa74, x, 0.05, z, Math.PI / 2); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + 0.26; part(P, cyl(0.05, 0.6, 6), WOOD, x + Math.sin(a) * 4.6, 0.3, z + Math.cos(a) * 4.6); part(P, cyl(0.02, 2.38, 4), JUTE, x + Math.sin(a + 0.262) * 4.45, 0.48, z + Math.cos(a + 0.262) * 4.45, 0, a + 0.262, Math.PI / 2); } },
  // turned earth: seven furrows, 9 m long
  furrows(P, x, z) { for (let i = 0; i < 7; i++) { const b = new THREE.CylinderGeometry(0.24, 0.24, 9, 6); b.rotateX(Math.PI / 2); b.scale(1, 0.6, 1); part(P, b, i % 2 ? 0x5a4128 : 0x664b30, x + (i - 3) * 0.62, 0, z + Math.sin(i * 2) * 0.3); } },
  // a grain bin of clay as high as a man, its straw lid beside it
  bin(P, x, z) { part(P, lathe([[0.55, 0], [0.75, 0.5], [0.72, 1.1], [0.5, 1.45], [0.42, 1.5], [0.4, 1.4]]), 0xa9835a, x, 0, z); for (const y of [0.45, 0.95]) part(P, new THREE.TorusGeometry(0.76, 0.03, 5, 18), CLAY, x, y, z, Math.PI / 2); part(P, new THREE.ConeGeometry(0.5, 0.35, 10), STRAW, x + 1.1, 0.17, z + 0.3); },
  // a great rope in a coil as wide as a man is long
  coil(P, x, z) { for (let i = 0; i < 6; i++) part(P, new THREE.TorusGeometry(0.75 - 0.04 * (i % 2) - 0.015 * i, 0.075, 6, 22), i % 2 ? JUTE : 0xa08558, x, 0.08 + i * 0.12, z, Math.PI / 2); part(P, cyl(0.07, 1.2, 6), JUTE, x + 1.1, 0.07, z + 0.2, 0, 0.3, Math.PI / 2); },
  hut(P, x, z) { part(P, cyl(1.45, 1.6, 10), JUTE, x, 0.8, z); part(P, new THREE.ConeGeometry(2.1, 1.5, 10), STRAW, x, 2.25, z); part(P, new THREE.BoxGeometry(0.75, 1.3, 0.1), DARK, x, 0.65, z + 1.42); for (const d of [-0.45, 0.45]) S.post(P, x + d, z + 1.5, 1.45); },
  sack(P, x, z) { part(P, lathe([[0, 0], [0.24, 0.02], [0.27, 0.2], [0.2, 0.4], [0.07, 0.48], [0.12, 0.56], [0, 0.55]]), JUTE, x, 0, z, 0.06); },
  basket(P, x, z, fill = STRAW) { part(P, cyl(0.2, 0.26, 12, 0.29), 0xa07c48, x, 0.13, z); part(P, new THREE.SphereGeometry(0.27, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), fill, x, 0.22, z); },
  earthBasket(P, x, z) { S.basket(P, x, z, EARTH); },
  heap(P, x, z, c = EARTH) { part(P, new THREE.ConeGeometry(0.7, 0.5, 9), c, x, 0.24, z, 0, x); },
  // a heap of cut straw: a rough mound, its layers darker and paler, loose stalks down its sides and at its foot (a smooth pale cone read as a green plate from the rider's height)
  // a rick of straw as high as a man's reach (The Barley Wall): a round body, a leaning cap, a few loose ends; wet: dark under old mats
  rick(P, x, z, c = [0xb8924a, 0x9a7738, 0xcfae66]) {
    const n = RQ.phone ? 18 : 26, R = (i) => { const s = Math.sin(i * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); };
    straw(P, x, 0, z, [[0, 1.12, 0.55], [0.35, 1.24, 0.8], [0.82, 1.36, 0.95], [1.28, 1.52, 1.1], [1.42, 1.6, 0.6], [1.8, 1.26, 1.05], [2.2, 0.78, 1.0], [2.56, 0.3, 1.12], [2.7, 0.05, 1.1]], c, n, 0.09, 1);
    const cap = (h) => (h < 1.8 ? 1.6 - (h - 1.42) * 0.9 : h < 2.2 ? 1.26 - (h - 1.8) * 1.2 : 0.78 - (h - 2.2) * 1.33);
    for (let i = 0; i < (RQ.phone ? 150 : 280); i++) {          // stalks: down the cap, out of the eaves, on the body, round the foot
      const a = R(i) * Math.PI * 2, k = i % 6, l = 0.34 + R(i * 7) * 0.34, h = k < 3 ? 1.5 + R(i * 3) * 0.8 : k === 3 ? 1.34 : k === 4 ? 0.35 + R(i * 3) * 0.8 : 0.03, r = k < 3 ? cap(h) + 0.02 : k === 3 ? 1.55 : k === 4 ? 1.24 + (h - 0.35) * 0.27 + 0.05 : 1.25 + R(i * 5) * 0.6;
      part(P, new THREE.ConeGeometry(k === 5 ? 0.014 : 0.03, l, 3).rotateX(k < 3 ? Math.PI - 0.85 : k === 3 ? Math.PI - 0.4 : k === 4 ? Math.PI + 0.2 : 1.55).rotateY(a + (R(i * 9) - 0.5) * (k === 5 ? 3 : 0.5)), [c[1], c[2], c[0], c[2]][i % 4], x + Math.sin(a) * r, h, z + Math.cos(a) * r);
    }
    for (const h of [0.6, 1.1]) part(P, new THREE.TorusGeometry(h < 1 ? 1.36 : 1.5, 0.035, 4, n).rotateX(Math.PI / 2), 0x5f431f, x, h, z); part(P, cyl(0.045, 0.7, 6), WOOD, x, 2.85, z);
  },
  rickWet(P, x, z) { S.rick(P, x, z, [0x6a5532, 0x453922, 0x7a643c]); },
  hay(P, x, z) {
    const rough = (x + 9) * 1.7, g = new THREE.ConeGeometry(0.78, 0.72, 11, 3, true).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const h = p.getY(i) / 0.72 + 0.5, a = Math.atan2(p.getX(i), p.getZ(i)), k = (1 + 0.45 * Math.sin(Math.PI * h)) * (1 + 0.12 * Math.sin(a * 3 + rough) + 0.07 * Math.sin(a * 7 + h * 9)); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); }
    g.computeVertexNormals(); part(P, g, HAY[0], x, 0.32, z);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4 + rough, r = 0.22 + 0.031 * i, q = new THREE.ConeGeometry(0.022, 0.55 + 0.1 * (i % 3), 3, 1, true).toNonIndexed(); part(P, q, HAY[i % 3], x + Math.sin(a) * r, Math.max(0.03, 0.7 - 0.66 * r), z + Math.cos(a) * r, i > 20 ? 1.52 : 0.85, a + 0.6 * Math.sin(i * 5), 0);
      const n = q.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0);          // (lit from above like the heap: no black undersides)
    }
  },
  logs(P, x, z, c = WOOD, len = 1.3) { for (const [dx, y] of [[-0.24, 0.1], [0, 0.1], [0.24, 0.1], [-0.12, 0.28], [0.12, 0.28], [0, 0.46]]) part(P, cyl(0.1, len, 7), c, x + dx, y, z, Math.PI / 2); },
  bundle(P, x, z, c = STRAW) { part(P, cyl(0.17, 1.1, 9), c, x, 0.17, z, Math.PI / 2, 0, 0.3); for (const d of [-0.25, 0.25]) part(P, cyl(0.18, 0.05, 9), DARK, x - Math.sin(0.3) * d, 0.17, z + Math.cos(0.3) * d, Math.PI / 2, 0, 0.3); },
  // a pillar of a hall, thick enough to stand behind
  pillar(P, x, z) { part(P, cyl(0.45, 0.35, 12), STONE, x, 0.17, z); part(P, cyl(0.3, 3.9, 12), RED, x, 2.2, z); for (const y of [0.5, 1.1, 3.7]) part(P, cyl(0.33, 0.1, 12), GOLD, x, y, z); },
  post(P, x, z, h = 1.4) { part(P, cyl(0.055, h, 7), WOOD, x, h / 2, z); },
  marker(P, x, z) { part(P, cyl(0.035, 1.3, 6), WOOD, x, 0.65, z); part(P, new THREE.BoxGeometry(0.34, 0.2, 0.02), RED, x + 0.19, 1.16, z); },
  stone(P, x, z) { part(P, new THREE.DodecahedronGeometry(0.3), STONE, x, 0.18, z, x * 2, z * 3); },
  cairn(P, x, z) { for (const [r, y] of [[0.3, 0.14], [0.22, 0.42], [0.15, 0.64]]) part(P, new THREE.DodecahedronGeometry(r), STONE, x, y, z, y * 5, y * 9); },
  torch(P, x, z) { part(P, cyl(0.03, 1.5, 6), DARK, x, 0.75, z); P.flames.push([x, 1.46, z, 0.3]); },
  lamp(P, x, z) { part(P, lathe([[0, 0], [0.09, 0.02], [0.13, 0.06], [0.11, 0.06]]), CLAY, x, 0, z); P.flames.push([x, 0.1, z, 0.1]); },
  lampPost(P, x, z) { part(P, cyl(0.05, 1.9, 7), WOOD, x, 0.95, z); part(P, lathe([[0, 0], [0.09, 0.02], [0.14, 0.08], [0.12, 0.08]]), CLAY, x, 1.9, z); P.flames.push([x, 2.02, z, 0.16]); },
  fire(P, x, z) { for (let i = 0; i < 5; i++) { const a = i * 1.257; part(P, cyl(0.06, 0.9, 6), DARK, x + Math.cos(a) * 0.2, 0.17, z + Math.sin(a) * 0.2, Math.PI / 2 - 0.35, -a - Math.PI / 2); } P.flames.push([x, 0.3, z, 0.8]); },
  pyreLit(P, x, z) { for (const d of [-0.45, 0.45]) S.logs(P, x + d, z, WOOD, 2.1); for (const [d, h] of [[-0.35, 1.3], [0.45, 1.05]]) P.flames.push([x + d * 0.8, 0.45, z + d, h]); },
  bigFire(P, x, z) { for (let i = 0; i < 6; i++) { const a = i * 1.047; part(P, cyl(0.1, 1.5, 6), DARK, x + Math.cos(a) * 0.36, 0.26, z + Math.sin(a) * 0.36, Math.PI / 2 - 0.4, -a - Math.PI / 2); } P.flames.push([x, 0.35, z, 1.5], [x + 0.3, 0.3, z + 0.2, 0.9]); },          // (many sit round it, it is seen from the reeds)
  altar(P, x, z) { part(P, new THREE.BoxGeometry(1.2, 0.3, 1.2), CLAY, x, 0.15, z); part(P, new THREE.BoxGeometry(0.8, 0.12, 0.8), DARK, x, 0.31, z); P.flames.push([x, 0.36, z, 0.5]); },
  body(P, x, z) { shroud(P, x, 0, z); },
  horseBody(P, x, z) { shroud(P, x, 0, z, true); },
  bier(P, x, z) { for (const d of [-0.3, 0.3]) part(P, cyl(0.04, 2.5, 6), WOOD, x + d, 0.62, z, Math.PI / 2); for (const d of [-0.9, 0, 0.9]) part(P, new THREE.BoxGeometry(0.6, 0.03, 0.12), DARK, x, 0.64, z + d);
    for (const dx of [-0.3, 0.3]) for (const dz of [-0.9, 0.9]) part(P, cyl(0.04, 0.62, 6), WOOD, x + dx, 0.31, z + dz); shroud(P, x, 0.66, z); },
  maceLitter(P, x, z) { for (const d of [-0.3, 0.3]) part(P, cyl(0.04, 2.5, 6), WOOD, x + d, 0.62, z, Math.PI / 2); for (const d of [-0.9, 0, 0.9]) part(P, new THREE.BoxGeometry(0.6, 0.03, 0.12), DARK, x, 0.64, z + d);
    for (const dx of [-0.3, 0.3]) for (const dz of [-0.9, 0.9]) part(P, cyl(0.04, 0.62, 6), WOOD, x + dx, 0.31, z + dz); 
    part(P, cyl(0.055, 1.7, 8), IRON, x, 0.72, z + 0.25, Math.PI / 2); part(P, new THREE.SphereGeometry(0.27, 12, 9), GOLD, x, 0.9, z - 0.78); part(P, cyl(0.1, 0.12, 8), GOLD, x, 0.72, z - 0.45, Math.PI / 2); part(P, cyl(0.08, 0.1, 8), GOLD, x, 0.72, z + 1.08, Math.PI / 2); },          // (the great mace; it showed a dead man under a cloth)
  wheel(P, x, z) { part(P, new THREE.TorusGeometry(0.5, 0.05, 6, 20), WOOD, x, 0.5, z, -0.18); for (let i = 0; i < 6; i++) part(P, cyl(0.022, 0.96, 5), WOOD, x, 0.5, z, -0.18, 0, (i * Math.PI) / 6); part(P, cyl(0.09, 0.16, 8), DARK, x, 0.5, z, Math.PI / 2 - 0.18); },
  // (Karna's: sunk to near its hub, the earth heaped about it)
  wheelSunk(P, x, z) { const Q = []; S.wheel(Q, x, z); for (const q of Q) { q.translate(0, -0.34, 0); P.push(q); } part(P, new THREE.SphereGeometry(0.62, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, 0.24, 0.6), 0x8a6a48, x, -0.02, z); },
  planks(P, x, z) { for (let i = 0; i < 6; i++) part(P, new THREE.BoxGeometry(0.16, 0.05, 1.5), i % 2 ? WOOD : DARK, x + Math.sin(i * 5) * 0.4, 0.05 + i * 0.05, z + Math.cos(i * 3) * 0.3, 0.05, i * 1.1, 0.06); S.wheel(P, x + 0.9, z); },
  boat(P, x, z, w = 1, l = 3.4) { const h = new THREE.SphereGeometry(0.6, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); h.scale(w, 0.85, l); part(P, h, WOOD, x, 0.5, z);
    const inner = new THREE.SphereGeometry(0.55, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), ix = inner.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }      // its inside, a floor over the water, the rim
    inner.scale(w, 0.85, l); inner.computeVertexNormals(); part(P, inner, DARK, x, 0.5, z); part(P, new THREE.CircleGeometry(0.46, 14).rotateX(-Math.PI / 2).scale(w, 1, l), WOOD, x, 0.2, z); part(P, new THREE.RingGeometry(0.54, 0.62, 18).rotateX(-Math.PI / 2).scale(w, 1, l), WOOD, x, 0.505, z);
    for (const d of l > 5 ? [-2.7, -0.55, 1.15] : [-0.9, 0, 0.9]) part(P, new THREE.BoxGeometry(1.05 * w * Math.sqrt(1 - (d / (0.6 * l)) ** 2), 0.05, 0.22), DARK, x, 0.42, z + d); },
  longBoat(P, x, z) { S.boat(P, x, z, 2, 7); },          // (8.4 m long, 2.4 m wide: six people sit in it two by two, folk_groups.js SEATS)
  raft(P, x, z) { for (let i = -5; i <= 5; i++) part(P, cyl(0.13, 3.4, 7), i % 2 ? WOOD : DARK, x + i * 0.25, 0.12, z, Math.PI / 2); for (const d of [-1.1, 1.1]) part(P, cyl(0.05, 2.7, 6), JUTE, x, 0.28, z + d, 0, 0, Math.PI / 2); },
  poles(P, x, z) { for (const [dx, y] of [[-0.12, 0.07], [0.02, 0.07], [0.16, 0.07], [-0.04, 0.18], [0.09, 0.18]]) part(P, cyl(0.06, 2.8, 7, 0.045), WOOD, x + dx, y, z, Math.PI / 2); for (const d of [-0.8, 0.8]) part(P, new THREE.BoxGeometry(0.44, 0.3, 0.09), JUTE, x + 0.02, 0.13, z + d); },
  tent(P, x, z) { part(P, new THREE.ConeGeometry(2.1, 2.3, 8), LINEN, x, 1.75, z); part(P, cyl(1.95, 0.7, 8), LINEN, x, 0.35, z); part(P, new THREE.BoxGeometry(0.8, 1.2, 0.06), DARK, x, 0.6, z + 1.84); part(P, cyl(0.04, 0.6, 5), WOOD, x, 3.1, z); },
  gate(P, x, z) { for (const d of [-1.6, 1.6]) part(P, cyl(0.16, 3.2, 8), WOOD, x + d, 1.6, z); for (const y of [2.5, 3.0]) part(P, cyl(0.1, 4, 7), DARK, x, y, z, 0, 0, Math.PI / 2); },
  wall(P, x, z) { part(P, new THREE.BoxGeometry(3.2, 0.9, 0.35), 0xa88a62, x, 0.45, z); },
  pen(P, x, z) { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; S.post(P, x + Math.cos(a) * 1.8, z + Math.sin(a) * 1.8, 1); if (i) for (const y of [0.4, 0.8]) part(P, cyl(0.03, 1.13, 5), DARK, x + Math.cos(a + 0.314) * 1.71, y, z + Math.sin(a + 0.314) * 1.71, Math.PI / 2, -(a + 0.314)); } },
  chest(P, x, z) { part(P, new THREE.BoxGeometry(0.7, 0.36, 0.42), WOOD, x, 0.18, z); part(P, cyl(0.21, 0.7, 12), DARK, x, 0.36, z, 0, 0, Math.PI / 2); for (const d of [-0.22, 0.22]) part(P, cyl(0.218, 0.05, 12), GOLD, x + d, 0.36, z, 0, 0, Math.PI / 2); },
  rolls(P, x, z) { for (const [d, y, c] of [[-0.14, 0.12, RED], [0.14, 0.12, 0x35507a], [0, 0.33, GOLD]]) part(P, cyl(0.12, 0.9, 10), c, x + d, y, z, Math.PI / 2); },
  bench(P, x, z) { part(P, new THREE.BoxGeometry(1.2, 0.06, 0.34), WOOD, x, 0.42, z); for (const dx of [-0.5, 0.5]) part(P, new THREE.BoxGeometry(0.07, 0.4, 0.3), DARK, x + dx, 0.2, z); },
  board(P, x, z, c = WOOD) { part(P, new THREE.BoxGeometry(0.7, 0.05, 0.7), c, x, 0.06, z); for (const [a, b] of [[0.1, 0.08], [-0.12, 0.14], [0.05, -0.16]]) part(P, ball(0.035), DARK, x + a, 0.11, z + b); },
  banner(P, x, z) { part(P, cyl(0.04, 3.2, 6), WOOD, x, 1.6, z); part(P, new THREE.BoxGeometry(0.9, 0.55, 0.02), RED, x + 0.47, 2.8, z); },
  target(P, x, z) { part(P, cyl(0.45, 0.16, 18), STRAW, x, 1.05, z, Math.PI / 2 - 0.15); part(P, cyl(0.12, 0.17, 12), RED, x, 1.05, z + 0.005, Math.PI / 2 - 0.15); for (const d of [-0.28, 0.28]) part(P, cyl(0.03, 1.4, 5), WOOD, x + d, 0.68, z - 0.16, -0.2); part(P, cyl(0.03, 1.3, 5), WOOD, x, 0.6, z - 0.45, 0.4); },
  // a herb in the grass: a tuft of narrow leaves bent outwards, three stalks with pale flower heads, knee high (it was a bush of three round lumps, and five of them lay there like melons)
  herb(P, x, z) { for (let i = 0; i < 16; i++) { const a = i * 2.4 + x, l = 0.3 + 0.14 * ((i * 7) % 5) / 4, b = 0.35 + 0.5 * (i / 16), g = new THREE.ConeGeometry(0.032, l, 3); g.scale(1, 1, 0.35); g.translate(0, l / 2, 0); g.rotateX(b); g.rotateY(a); part(P, g, i % 3 ? LEAF : 0x7d9a4a, x + Math.sin(a) * 0.05, 0, z + Math.cos(a) * 0.05); }
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + z, d = 0.09 + i * 0.03; part(P, cyl(0.008, 0.52, 4), LEAF, x + Math.sin(a) * d, 0.26, z + Math.cos(a) * d); part(P, new THREE.IcosahedronGeometry(0.045, 0), 0xe9dfb4, x + Math.sin(a) * d, 0.53, z + Math.cos(a) * d); } },
// a thorn bush: thin stems that rise from one foot, bend outwards and carry small dry leaves (it was three smooth green balls, and Drona stood among them)
  bush(P, x, z) {
    const N = [0x5d6630, 0x6f7238, 0x4d5a2b, 0x857a42], up = new THREE.Vector3(0, 1, 0);
    const stick = (A, B, r, r2, c) => { const d = B.clone().sub(A), l = d.length(), g = new THREE.CylinderGeometry(r2, r, l, 3, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())); part(P, g, c, x + A.x, A.y, z + A.z); };
    for (let i = 0; i < 13; i++) {
      const w = i * 2.4 + x * 3 + z, k = ((i * 5) % 7) / 6, out = 0.18 + 0.5 * ((i * 3) % 5) / 4, h = 0.5 + 0.42 * k - out * 0.2, S = Math.sin(w), C = Math.cos(w);
      const foot = new THREE.Vector3(S * 0.06, 0, C * 0.06), mid = new THREE.Vector3(S * out * 0.55, h * 0.72, C * out * 0.55), tip = new THREE.Vector3(S * (out + 0.16), h, C * (out + 0.16));
      stick(foot, mid, 0.02, 0.013, i % 2 ? DARK : WOOD); stick(mid, tip, 0.013, 0.004, WOOD);
      for (let j = 0; j < 9; j++) {
        const t = 0.25 + j * 0.09, q = t < 0.55 ? foot.clone().lerp(mid, t / 0.55) : mid.clone().lerp(tip, (t - 0.55) / 0.42), v = w + j * 2.2, r = 0.05 + 0.05 * ((i + j) % 3) / 2;
        part(P, new THREE.ConeGeometry(0.055, 0.15, 3, 1, true).scale(1, 1, 0.45).rotateX(1.0 + 0.3 * (j % 3)).rotateY(v), N[(i * 2 + j) % 4], x + q.x + Math.sin(v) * r, q.y + 0.03, z + q.z + Math.cos(v) * r);
      }
    }
  },
  // (a cut branch of the neem, on the ground: side twigs with rows of narrow leaves to both sides, seen from above and below)
  branch(P, x, z) {
    const y = 0.1, a0 = 0.5 + x, dir = (a) => [Math.sin(a), Math.cos(a)], [ux, uz] = dir(a0); part(P, cyl(0.022, 1.5, 5, 0.008).rotateX(Math.PI / 2).rotateY(a0), DARK, x, y, z); const N = [0x3f5a26, 0x4c6a2c, 0x5a7834];
    for (let i = 0; i < 9; i++) { const t = -0.5 + i * 0.15, s = i % 2 ? 1 : -1, a = i === 8 ? a0 : a0 + s * (0.75 + (i % 3) * 0.12), [vx, vz] = dir(a), L = 0.5 - i * 0.02, bx = x + ux * t, bz = z + uz * t;
      for (let k = 0; k < 7; k++) for (const e of k === 6 ? [0] : [1, -1]) { const d = 0.08 + k * L / 7, b = a + e * 1.05, leaf = new THREE.PlaneGeometry(0.05, 0.2).translate(0, 0.1, 0).rotateX(Math.PI / 2 - 0.12 - (k % 3) * 0.13).rotateY(b), back = leaf.clone(); back.setIndex([...leaf.index.array].reverse()); back.attributes.normal.array.forEach((n, q, A) => { A[q] = -n; }); for (const g of [leaf, back]) part(P, g, N[(i + k) % 3], bx + vx * d, y + 0.02 + (i % 4) * 0.012, bz + vz * d); } }
  },
  tree(P, x, z) { part(P, cyl(0.16, 2.4, 7, 0.1), DARK, x, 1.2, z); for (const [a, y, b, r] of [[0, 3.1, 0, 1.1], [0.7, 2.7, 0.3, 0.75], [-0.6, 2.8, -0.4, 0.8]]) part(P, new THREE.IcosahedronGeometry(r, 1), LEAF, x + a, y, z + b, a, b); },
  statue(P, x, z, c = IRON) { part(P, new THREE.BoxGeometry(0.7, 0.3, 0.7), STONE, x, 0.15, z); part(P, cyl(0.2, 1.0, 9, 0.27), c, x, 0.8, z); part(P, ball(0.15), c, x, 1.48, z); for (const d of [-0.32, 0.32]) part(P, cyl(0.06, 0.8, 6), c, x + d, 0.95, z, 0, 0, d * 0.4); },
  lute(P, x, z) { const b = ball(0.17); b.scale(1, 0.55, 1.3); part(P, b, WOOD, x, 0.1, z); part(P, new THREE.BoxGeometry(0.05, 0.04, 0.75), DARK, x, 0.14, z + 0.5); },
  conch(P, x, z) { part(P, new THREE.ConeGeometry(0.09, 0.26, 10), LINEN, x, 0.09, z, Math.PI / 2.2); part(P, ball(0.09), LINEN, x, 0.09, z - 0.1); },
  weapons(P, x, z) { for (let i = 0; i < 6; i++) part(P, cyl(0.016, 1.7, 5), WOOD, x + (i - 2.5) * 0.05, 0.06 + (i % 2) * 0.05, z, Math.PI / 2, 0, (i - 2.5) * 0.03); for (const d of [-0.4, 0.4]) part(P, new THREE.BoxGeometry(0.36, 0.14, 0.07), JUTE, x, 0.08, z + d); },
  small(P, x, z) { part(P, new THREE.BoxGeometry(0.34, 0.03, 0.26), LINEN, x, 0.02, z, 0, 0.3); part(P, new THREE.TorusGeometry(0.07, 0.018, 6, 14), GOLD, x, 0.05, z, Math.PI / 2); },
  // a mugger, the crocodile of the river: a long low body with a ridged back, the open jaws, the tail (4 m, it looks to +z)
  mugger(P, x, z) { const C = 0x4c5233, D = 0x2f3420, b = new THREE.SphereGeometry(0.5, 10, 7), t = new THREE.ConeGeometry(0.3, 1.7, 7); b.scale(0.72, 0.52, 2.0); t.scale(1, 1, 0.7); part(P, b, C, x, 0.2, z); part(P, t, C, x, 0.17, z - 1.55, -Math.PI / 2);
    part(P, new THREE.BoxGeometry(0.4, 0.24, 0.5), C, x, 0.26, z + 1.05); part(P, new THREE.BoxGeometry(0.26, 0.09, 0.8), C, x, 0.36, z + 1.55, -0.22); part(P, new THREE.BoxGeometry(0.24, 0.07, 0.75), D, x, 0.17, z + 1.55);
    for (const d of [-1, 1]) { part(P, ball(0.065), D, x + d * 0.14, 0.42, z + 1.12); for (const q of [0.55, -0.6]) part(P, new THREE.BoxGeometry(0.4, 0.09, 0.15), C, x + d * 0.42, 0.08, z + q, 0, d * 0.5, -d * 0.3); }
    for (let i = 0; i < 11; i++) for (const d of [-1, 1]) part(P, new THREE.ConeGeometry(0.05, 0.13, 4), D, x + d * 0.11, i < 6 ? 0.46 : 0.42 - (i - 6) * 0.04, z + 0.7 - i * 0.24); },
  // feet in the ash, one before the other
  prints(P, x, z) { for (let i = 0; i < 9; i++) { const d = i % 2 ? 0.13 : -0.13, a = cyl(0.055, 0.012, 9), b = cyl(0.042, 0.012, 9); a.scale(1, 1, 1.5); part(P, a, 0x3b3733, x + d, 0.012, z + i * 0.55 + 0.09); part(P, b, 0x3b3733, x + d * 0.92, 0.012, z + i * 0.55 - 0.09); } },
  // cakes of lac that fell from a basket: round, flat and deep red (they had no look of their own and lay there as pale sacks: "Follow the trail of red wax")
  lac(P, x, z) { for (const [a, b, r, y] of [[0, 0, 0.17, 0.035], [0.27, 0.12, 0.14, 0.03], [-0.16, 0.24, 0.12, 0.03], [0.1, -0.24, 0.13, 0.03], [0.04, 0.05, 0.13, 0.1]]) part(P, cyl(r * 0.92, 0.07, 12, r), 0xa3201a, x + a, y, z + b, 0.05 + a * 0.3, a * 9, b * 0.3); },
  // a lump of clay pressed flat on a cord, a wheel stamped into it
  seal(P, x, z) { part(P, cyl(0.13, 0.045, 14, 0.12), CLAY, x, 0.03, z, 0.06); part(P, new THREE.TorusGeometry(0.075, 0.009, 5, 16), DARK, x, 0.055, z, Math.PI / 2 + 0.06); for (let i = 0; i < 4; i++) part(P, new THREE.BoxGeometry(0.14, 0.008, 0.012), DARK, x, 0.055, z, 0.06, i * Math.PI / 4); for (const d of [-1, 1]) part(P, cyl(0.009, 0.3, 5), JUTE, x + d * 0.24, 0.02, z + d * 0.05, 0, d * -0.3, Math.PI / 2); },
  bowl(P, x, z) { part(P, lathe([[0, 0.02], [0.09, 0.02], [0.2, 0.09], [0.25, 0.19], [0.235, 0.19], [0.17, 0.09], [0, 0.05]]), 0xa9773a, x, 0, z); },
  broom(P, x, z) { part(P, cyl(0.016, 1.1, 5), WOOD, x, 0.06, z, Math.PI / 2, 0, 0.3); for (let i = -3; i <= 3; i++) part(P, cyl(0.008, 0.5, 3), STRAW, x - Math.sin(0.3 + i * 0.06) * 0.78, 0.05, z + Math.cos(0.3 + i * 0.06) * 0.78, Math.PI / 2, 0, 0.3 + i * 0.06); },
  spear(P, x, z) { part(P, cyl(0.02, 2.1, 6), WOOD, x, 0.05, z, Math.PI / 2, 0, 0.3); part(P, new THREE.ConeGeometry(0.045, 0.24, 4), IRON, x - Math.sin(0.3) * 1.15, 0.05, z + Math.cos(0.3) * 1.15, Math.PI / 2, 0, 0.3); },
  rope(P, x, z) { for (let i = 0; i < 3; i++) part(P, new THREE.TorusGeometry(0.2 - i * 0.02, 0.028, 6, 16), JUTE, x, 0.03 + i * 0.05, z, Math.PI / 2); },
};

// the name read word by word: the first line that fits (Bhishma's bed is laid under him: arrow_bed.js).  [pattern, the shape, how far apart several stand (m)]
const RULES = [
  [/^lac_cakes/, 'lac', 0.8], [/^straw$/, 'bundle', 0.6], [/^potters_wheel/, 'potWheel', 1], [/^great_pot/, 'greatPot', 1.2],          // (scene_places_e7.js)
  [/^broom$/, 'broom', 0.5], [/^straw_rick_wet/, 'rickWet', 4], [/^straw_rick/, 'rick', 4], [/^clay_figure_drona/, 'clayTeacher'], [/^mugger/, 'mugger', 3], [/footprints/, 'prints', 1.5], [/bronze_bowl/, 'bowl', 0.6], [/(^|_)spear(_|$)/, 'spear', 0.5], [/(^|_)seal(_|$)/, 'seal', 0.5],
  [/(^|_)(spot|look_point|lake_clear|path_fork|clue_marker|chakravyuha|well_silted|barley_fields)|^bed_of_arrows|group_(market|pandavas)|^(girls|pilgrim|gossip|escort|naga_family|listeners|suta_wounded|wounded_soldier_group|street_front|funeral_people|gift_crowd|torch_bearers|carter_bound)/, null],          // (places, and groups of people: folk_groups.js)
  [/(^|_)well(_|$)/, 'well', 4], [/gully/, 'gully', 12], [/shed(_|$)/, 'shed', 7], [/rice_bowls|meal_mat/, 'meal', 1.8], [/sand_ring/, 'sandRing', 10], [/furrows/, 'furrows', 5], [/grain_bin/, 'bin', 1.9], [/rope_coil/, 'coil', 1.9],
  [/dice/, 'board'], [/harness_marker/, 'marker', 2.2], [/rope_barrier/, 'post', 1.5], [/cobra/, 'rope'], [/horse_dead/, 'horseBody'], [/drum/, 'basket', 0.8], [/plough_gold/, 'ploughGold'], [/plough/, 'plough', 1.6],
  [/gold_jar/, 'goldJar', 0.5], [/umbrella/, 'umbrella', 2.2], [/brazier/, 'brazier', 1.5], [/cloth_bundle/, 'tied', 0.6], [/(^|_)hut(_|$)/, 'hut', 5],
  [/litter_with_great_mace/, 'maceLitter'], [/bier|litter/, 'bier'], [/body|dead_covered|fallen_towns|wounded/, 'body', 2.4],
  [/wheel_sunk/, 'wheelSunk', 1], [/spare_wheel|wheel_spare|chariot_wheel|_wheel_off|wheel_gold|wheel_sunk/, 'wheel', 0.9], [/broken_chariot|harness/, 'planks', 5], [/plank/, 'planks', 1.7], [/earth_basket|basket_earth/, 'earthBasket', 0.65],
  [/campfire_large/, 'bigFire', 4], [/camp_?fire|fire_front|forest_fire|oath_fire|tent_fire|beacon/, 'fire', 3], [/altar/, 'altar'], [/lamp_post/, 'lampPost', 4], [/torch/, 'torch', 1.6], [/lamp|fire_pot/, 'lamp', 0.6],
  [/funeral_pyre|pyre_burning/, 'pyreLit', 5], [/pyre/, 'logs'], [/tent_pole/, 'poles', 1.5], [/royal_tent/, 'kingsTent'], [/raft/, 'raft'], [/boat_sail/, 'longBoat', 3.5], [/boat|sail/, 'boat', 3.5], [/tent/, 'tent', 6], [/(^|_)pen(_|$)/, 'pen', 5], [/gate_marker|marker|sign|boundary|stake_line|garland_post/, 'marker', 2.2], [/gate(_|$)/, 'gate'],
  [/target/, 'target', 1.6], [/standard|banner/, 'banner', 2], [/statue|figure/, 'statue'], [/tree/, 'tree', 4], [/herb_bush/, 'herb', 1.1], [/neem_branch/, 'branch', 0.9], [/bush|thorn|roost/, 'bush', 1.6],
  [/jar|pot|kamandalu|gourd|oil|ghee|sura|honey/, 'jar', 0.5], [/flower|garland|fruit|food|basket|nut_heap|measure/, 'basket', 0.65], [/sack|grain|barley|rice|salt/, 'sack', 0.6], [/heap|earth|drain/, 'heap', 1.5],
  [/spade|weapon|war_kit|goad|sharpened|bow_|axle_pin|linchpin|iron/, 'weapons', 0.8], [/reed|kusha|fodder|thatch|herb|brush|bundle/, 'bundle', 0.6], [/wood|log|beam|bar_heavy/, 'logs', 1.8],
  [/rope|net|bonds|tack/, 'rope', 0.7], [/hall_pillar/, 'pillar', 1.5], [/post|pole|pillar/, 'post', 1.5], [/cairn/, 'cairn', 2], [/stone|block/, 'stone', 0.9], [/wall|cell_door|press_shop/, 'wall', 3.6],
  [/chest|gold(_|$)/, 'chest', 0.9], [/cloth|carpet|gift|linen/, 'rolls', 0.8], [/board/, 'board'], [/bench|seat|mats|shelf|stall/, 'bench', 1.5], [/lute/, 'lute'], [/conch/, 'conch'], [/jewel|key|scales|salve/, 'small'],
];
const ANIMALS = [[/goat/, 'goat'], [/calf|chital/, 'calf'], [/cow|cattle|herd|buffalo/, 'cow'], [/horse|mule/, 'horse'], [/dog/, 'dog']];

// how many (x6, _4), at most a dozen, and where each stands: rows with a little disorder, the same every time
const countOf = (m) => { if (/fire_front|forest_fire/.test(m)) return 6; const k = m.match(/_x(\d+)/) || m.match(/_(\d+)(?:_|$)/); return k ? Math.max(1, Math.min(12, Number(k[1]))) : 1; };
export function places(n, gap) {
  const out = [], cols = Math.ceil(Math.sqrt(n));
  for (let i = 0; i < n; i++) { const r = Math.floor(i / cols), c = i % cols; out.push([(c - (cols - 1) / 2 + (n > 1 ? Math.sin(i * 7.3) * 0.18 : 0)) * gap, (r - (Math.ceil(n / cols) - 1) / 2 + (n > 1 ? Math.cos(i * 4.1) * 0.18 : 0)) * gap]); }
  return out;
}

// a buffalo is the cow with a dark hide ("Tie the two buffaloes", and two white cows stood there)
const dark = new Map();
function darken(o) { o.traverse((m) => { if (!m.isMesh || Array.isArray(m.material)) return; let d = dark.get(m.material); if (!d) { d = m.material.clone(); d.color.multiplyScalar(0.24); dark.set(m.material, d); } m.material = d; }); }
const src = new Map();
export function animal(kind, hc) {
  const have = hc.world && hc.world.animals && hc.world.animals.src && hc.world.animals.src.get(kind);
  if (have) return Promise.resolve(have.g);
  if (!src.has(kind)) { const p = new Promise((ok, fail) => gltfLoader().load(`${hc.base}animals/${kind}.glb`, ok, undefined, fail)); src.set(kind, p); p.catch(() => src.delete(kind)); }          // (one that did not come is not kept: the next asks again)
  return src.get(kind);
}

// what a model's name is drawn as: { shape, n, gap } or { animal, n }, { cart, n }, { none } (tests read it)
export const MUGGER_DEEP = 0.2;      // so far its feet are under the water's face when he swims: his back and jaws are out of it (deeper, nobody saw what to shoot)
export function plainKind(model) {
  if (BIG.test(model)) return { big: true, n: 1 };
  if (/chariot.*_sunk_left/.test(model)) return { sunkCar: true, n: 1 };
  const n = countOf(model);
  if (/^(ox_cart|caravan_carts|settler_cart|mule_car|chariot_war)/.test(model) && !/wheel/.test(model)) return { cart: true, n: Math.min(n, 4) };
  if (!/cart|dead|marker|spare/.test(model) || /horse_dead/.test(model)) for (const [re, kind] of ANIMALS) if (re.test(model) && !/horse_dead|(^|_)pen(_|$)|drum/.test(model)) return { animal: kind, n: Math.min(n, 6) };
  for (const [re, shape, gap] of RULES) if (re.test(model)) return shape ? { shape, n, gap: gap || 1.2 } : { none: true, n: 0 };
  return { shape: 'sack', n: 1, gap: 1, unknown: true };
}

// Karna's chariot on its last day: nobody in it, its left wheel in the earth to near the hub (that wheel stands at the prop's place),
// the car leans over it, the team before it, towards where Arjuna's chariot stands (south-east)
function sunkCar(model, hc) {
  const g = new THREE.Group(), all = new THREE.Group(), C = makeChariot(), lean = Math.asin(0.34 / CHARIOT.track), P = []; g.name = 'plain:' + model;
  C.g.rotation.z = -lean; C.g.position.set(-CHARIOT.track / 2, -CHARIOT.track / 2 * Math.sin(lean), 0); all.add(C.g); all.rotation.y = Math.PI / 4; g.add(all);
  part(P, new THREE.SphereGeometry(0.62, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.6, 0.24, 1.1), 0x8a6a48, 0, -0.02, 0); const earth = new THREE.Mesh(mergeGeometries(P, false), mat); earth.receiveShadow = true; all.add(earth); P[0].dispose();
  if (hc && hc.base) animal('horse', hc).then((a) => { for (const s of [-1, 1]) { const h = makeHorse(a); if (isWhite(model)) whiten(h.o); h.mixer.update(0.5 + s * 0.4); h.o.position.set(s * CHARIOT.horseX - CHARIOT.track / 2, 0, CHARIOT.horseZ - h.minZ); all.add(h.o); } }).catch(() => {});
  return g;
}
// the single pieces of a thing an arrow may be asked to hit, each at its middle (systems.js setupPieces); null: nothing of the kind
export function piecesOf(model) {
  const k = plainKind(model), up = { target: 1.05, fire: 0.45 }[k.shape]; return up ? places(k.n, k.gap).map(([x, z]) => [x, up, z]) : null;
}
export function plainProp(model, hc) {
  if (/chariot.*_sunk_left/.test(model)) return sunkCar(model, hc);
  const k = plainKind(model), g = new THREE.Group(); g.name = 'plain:' + model;
  if (k.none) return g;
  if (k.big) return bigProp(model);
  if (k.cart) { places(k.n, 4.5).forEach(([x, z]) => { const C = makeChariot(true); C.g.userData.car = { wheels: C.wheels, horses: [] }; C.g.position.set(x, 0, z); g.add(C.g);          // (teams.js turns them)
    }); return g; }
  if (k.animal) {
    if (hc && hc.base) animal(k.animal, hc).then((a) => places(k.n, 2.6).forEach(([x, z], i) => { const h = makeHorse(a); if (k.animal === 'horse' ? isWhite(model) : /white/.test(model)) whiten(h.o); if (/buffalo/.test(model)) darken(h.o); h.mixer.update(0.3 + i * 0.7); h.o.position.set(x, 0, z); h.o.rotation.y = Math.sin(i * 5) * 0.9; g.add(h.o); (g.userData.herd = g.userData.herd || []).push({ o: h.o, kind: k.animal }); })).catch(() => {});       // (userData.herd: a scene's lens keeps out of them, scene_shot.js)
    return g;
  }
  const P = []; P.flames = []; const wide = (h) => (h > 1.2 ? 0.7 : h > 0.45 ? 0.5 : 0);          // (what lies round the flame)
  for (const [x, z] of places(k.n, k.gap)) S[k.shape](P, x, z);
  // (parts made by the houses' maker may carry the mark of their stuff, cloth or lime, which this plain cloth of colours does not know: some with and some
  // without it do not become one body, and the king's tent of ch05 stopped the game)
  for (const q of P) if (q.attributes.stuff) q.deleteAttribute('stuff');
  const m = new THREE.Mesh(mergeGeometries(P, false), mat); m.castShadow = m.receiveShadow = true; g.add(m); for (const q of P) q.dispose();
  if (/^beacon/.test(model)) g.userData.unlit = [];          // (dark until an arrow lights it: systems.js setupPieces)
  for (const [x, y, z, h] of P.flames) { const f = makeFlame(h); f.position.set(x, y, z); if (g.userData.unlit) { g.userData.unlit.push(burns(f, 'fire', wide(h))); continue; } g.add(burns(f, h > 0.45 ? 'fire' : h > 0.2 ? 'torch' : 'hand', wide(h))); }
  return g;
}

// ---- chapters 1 to 3
// the teacher of clay: a seated man of dark river clay with a beard and a knot of hair, a bow of wood laid over his knees
S.clayTeacher = (Q, x, z) => {
  part(Q, new THREE.BoxGeometry(2.6, 0.34, 2.2), CLAY, x, 0.13, z); part(Q, new THREE.BoxGeometry(1.7, 0.26, 1.4), 0xa8684a, x, 0.43, z); const y = 0.56;
  const K = 0x8a5a3c, D = 0x7a4e34, P = (g, c, a, b, d, rx = 0, ry = 0, rz = 0) => part(Q, g, c, x + a, y + b, z + d, rx, ry, rz);
  P(new THREE.SphereGeometry(0.42, 14, 8).scale(1.15, 0.42, 0.9), D, 0, 0.16, 0.08); for (const s of [-1, 1]) { P(new THREE.CapsuleGeometry(0.12, 0.5, 4, 9), D, s * 0.3, 0.16, 0.26, 0, s * 0.5, Math.PI / 2); P(new THREE.SphereGeometry(0.14, 9, 7), K, s * 0.56, 0.17, 0.12); }
  P(new THREE.CylinderGeometry(0.26, 0.21, 0.62, 14).scale(1, 1, 0.8), K, 0, 0.55, -0.02); P(new THREE.SphereGeometry(0.3, 14, 9).scale(1.15, 0.5, 0.72), K, 0, 0.84, -0.02);
  for (const s of [-1, 1]) { P(new THREE.SphereGeometry(0.105, 10, 7), K, s * 0.3, 0.85, -0.02); P(new THREE.CapsuleGeometry(0.075, 0.34, 3, 8), K, s * 0.345, 0.66, 0.03, 0.2, 0, s * 0.14); P(new THREE.CapsuleGeometry(0.058, 0.32, 3, 8), K, s * 0.3, 0.42, 0.24, 1.15, 0, -s * 0.35); }
  P(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 9), K, 0, 1.0, 0); P(new THREE.SphereGeometry(0.155, 14, 10).scale(0.92, 1.15, 1), K, 0, 1.17, 0.02); P(new THREE.SphereGeometry(0.07, 8, 6), D, 0, 1.38, -0.05);
  P(new THREE.ConeGeometry(0.1, 0.3, 9).rotateX(Math.PI), D, 0, 0.98, 0.12, -0.2); P(new THREE.ConeGeometry(0.028, 0.08, 5), K, 0, 1.17, 0.18, -0.35); for (const s of [-1, 1]) { P(new THREE.SphereGeometry(0.03, 8, 6).scale(1.2, 0.55, 0.5), 0x9a6848, s * 0.056, 1.185, 0.15); P(new THREE.BoxGeometry(0.066, 0.008, 0.012), 0x4a2e1e, s * 0.056, 1.183, 0.166); P(new THREE.BoxGeometry(0.07, 0.014, 0.02), D, s * 0.055, 1.235, 0.155, 0, 0, -s * 0.15); }
  for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283; P(new THREE.IcosahedronGeometry(0.04, 0), i % 3 ? 0xb8862f : LINEN, Math.sin(a) * 0.2, 0.86 - 0.12 * Math.cos(a) - 0.05, 0.2 - 0.04 * Math.cos(a)); }
  P(new THREE.TorusGeometry(0.75, 0.018, 5, 18, 1.9), WOOD, 0, -0.3, 0.36, -0.15, 0, 0.62);
};
// the same shapes for the bigger places of the story (scene_places.js)
export { S as SHAPES, part, mat as plainMat };
