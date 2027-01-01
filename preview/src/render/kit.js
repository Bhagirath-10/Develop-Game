// Hand-made models for dressing a place, built in code from simple shapes: thatched sheds and round huts, a well,
// straw dummies, rope-and-post fences, a banyan, a peepal and wild date palms.  All of the period: wood, bamboo, straw,
// rope, clay, mud plaster and stone.
// Every model is added to a Bins (one list of pieces per material); bins.meshes() merges each list into one mesh, so a
// whole dressed place is a handful of draw calls.  Textures are the shared PBR sets of the tiles (tiles/textures/),
// with plain colours when those are missing.
import { PictureLoader } from './pictures.js';
import * as THREE from 'three';
import { cutout } from './quality.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sightCut } from './sightcut.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

export function rng(seed) {              // small fixed random numbers: the same place looks the same every time
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// ---------------------------------------------------------------- materials
let MATS = null;
export function kitMaterials(base, manifest) {
  if (MATS) return MATS;
  const tl = new PictureLoader();
  const have = new Set((manifest.pbr_textures && manifest.pbr_textures.files) || []);
  const dir = base + ((manifest.pbr_textures && manifest.pbr_textures.dir) || 'tiles/textures/');
  const tex = (f, colour) => {
    if (!have.has(f)) return null;
    const t = tl.load(dir + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t;
  };
  const pbr = (set, colour, opts = {}) => new THREE.MeshStandardMaterial({
    map: tex(set + '_basecolor.jpg', true), normalMap: tex(set + '_normal.jpg'), color: new THREE.Color(colour), roughness: 0.95, metalness: 0, ...opts,
  });
  const leafTex = (f) => { const t = tl.load(base + 'trees/' + f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const bark = tl.load(base + 'trees/bark_oak.jpg'); bark.colorSpace = THREE.SRGBColorSpace; bark.wrapS = bark.wrapT = THREE.RepeatWrapping;
  const leaf = (map, colour) => cutout(new THREE.MeshStandardMaterial({ map, color: colour, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.7, vertexColors: true }));
  MATS = {
    thatch: pbr('thatch', 0xb09a74, { side: THREE.DoubleSide, vertexColors: true }),
    straw: pbr('thatch', 0xe2c98e),
    mud: pbr('mud_plaster', 0xc4a486, { vertexColors: true }),
    plinth: pbr('ground_earth', 0x9a7a5c, { vertexColors: true }),
    timber: pbr('timber', 0x9a8068),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a1f16, roughness: 1 }),
    stone: pbr('stone', 0xb8a690),
    clay: pbr('terracotta', 0xc08a64, { roughness: 0.85 }),
    rope: new THREE.MeshStandardMaterial({ color: 0x9a8058, roughness: 1 }),
    cloth: new THREE.MeshStandardMaterial({ color: 0xb8a684, roughness: 1, side: THREE.DoubleSide }),
    water: new THREE.MeshStandardMaterial({ color: 0x1c2420, roughness: 0.08 }),
    bark: new THREE.MeshStandardMaterial({ map: bark, color: 0xa89a8c, roughness: 0.95 }),
    palmbark: new THREE.MeshStandardMaterial({ map: bark, color: 0x8a8278, roughness: 0.95 }),
    fig: leaf(leafTex('leaf_fig.png'), new THREE.Color(0.62, 0.8, 0.5)),
    frond: leaf(frondTexture(), new THREE.Color(1, 1, 1)),
    blob: new THREE.MeshStandardMaterial({ color: 0x33492a, roughness: 0.9, vertexColors: true }),
  };
  for (const [k, m] of Object.entries(MATS)) m.name = 'kit_' + k;
  for (const k of ['timber', 'straw', 'stone', 'clay', 'dark', 'rope', 'water']) { MATS[k].vertexColors = true; MATS[k].userData.white = true; }      // (their corners are white: the same shader as the coloured ones)
  for (const k of ['fig', 'frond', 'blob', 'bark', 'palmbark']) sightCut(MATS[k], /bark/.test(k) ? 'false' : 'true');     // the camera sees through the big trees' crowns (sightcut.js)
  return MATS;
}

// a wild date palm frond on a canvas: a curved midrib with narrow leaflets to both sides
function frondTexture() {
  const W = 128, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); const R = rng(5);
  g.strokeStyle = '#8a8a50'; g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 4); g.stroke();
  for (let y = H - 40; y > 8; y -= 7) {
    const k = y / H, len = W * 0.47 * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, k * 1.1)));
    for (const s of [-1, 1]) {
      const shade = 0.75 + R() * 0.35;
      g.strokeStyle = `rgb(${Math.round(95 * shade)},${Math.round(125 * shade)},${Math.round(55 * shade)})`; g.lineWidth = 3;
      g.beginPath(); g.moveTo(W / 2, y); g.quadraticCurveTo(W / 2 + s * len * 0.5, y - 10, W / 2 + s * len, y - 26 - R() * 10); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- bins: pieces per material, merged at the end
export class Bins {
  constructor() { this.lists = new Map(); this.m = new THREE.Matrix4(); }
  // geo: a geometry in model space; mat: matrix to place it; uv: 'box' projects the texture from the position
  // (rep metres per repeat), 'scale' multiplies the geometry's own uv by (su, sv)
  add(key, geo, mat, uv = { box: 1.5 }, colour = null) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (mat) g.applyMatrix4(mat);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (uv.box) boxUV(g, uv.box);
    else if (uv.scale) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * uv.scale[0], a.getY(i) * uv.scale[1]); }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(1);
    if (typeof colour === 'function') {        // a colour per corner from its place (tile space): weathering, grime, shade
      const p = g.attributes.position, out = new THREE.Color();
      for (let i = 0; i < n; i++) { colour(p.getX(i), p.getY(i), p.getZ(i), out); c[i * 3] = out.r; c[i * 3 + 1] = out.g; c[i * 3 + 2] = out.b; }
    } else if (colour) for (let i = 0; i < n; i++) { c[i * 3] = colour.r; c[i * 3 + 1] = colour.g; c[i * 3 + 2] = colour.b; }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    if (!this.lists.has(key)) this.lists.set(key, []);
    this.lists.get(key).push(g);
    return this;
  }
  meshes(mats, shadows) {
    const out = [];
    for (const [key, list] of this.lists) {
      const geo = mergeGeometries(list); list.length = 0;
      const mat = mats[key];
      if (mat.userData.white) geo.attributes.color.array.fill(1);
      else if (mat.vertexColors !== true && key !== 'fig' && key !== 'frond' && key !== 'blob') geo.deleteAttribute('color');
      const mesh = new THREE.Mesh(geo, mat); mesh.name = 'dress_' + key;
      mesh.castShadow = shadows; mesh.receiveShadow = true;
      out.push(mesh);
    }
    return out;
  }
}

// texture coordinates from the position: the face's main axis picks the plane
function boxUV(g, rep) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    // one direction per triangle, so a face is not torn between two planes
    const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    for (let k = i; k < i + 3; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const [u, v] = ny > nx && ny > nz ? [x, z] : nx > nz ? [z, y] : [x, y];
      uv[k * 2] = u / rep; uv[k * 2 + 1] = v / rep;
    }
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

const M = (pos, rotY = 0, scale = null, quat = null) => {
  const q = quat || new THREE.Quaternion().setFromAxisAngle(UP, rotY);
  return new THREE.Matrix4().compose(pos, q, scale || V(1, 1, 1));
};
// a round stick from a to b (radius r0 at a, r1 at b)
function stick(bins, key, a, b, r0, r1 = r0, seg = 6, rep = [1, 1]) {
  const d = b.clone().sub(a), len = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  bins.add(key, g, M(a.clone().lerp(b, 0.5), 0, null, q), { scale: [rep[0], len * rep[1]] });
}

// ---------------------------------------------------------------- buildings
// A hipped thatch roof over w x d metres (eaves), rising h; thatch `th` thick at the eaves.  Texture strands run down
// the slope.  Model space: centred, eaves at y = 0.
function hipRoof(w, d, h, th = 0.28) {
  const W = w / 2, D = d / 2, r = Math.max(0, W - D);           // ridge along x
  const pos = [], uv = [];
  let flip = true;                   // the slopes and the underside are listed clockwise from outside
  const tri = (a, b, c, ua, ub, uc) => { if (flip) { pos.push(...a, ...c, ...b); uv.push(...ua, ...uc, ...ub); } else { pos.push(...a, ...b, ...c); uv.push(...ua, ...ub, ...uc); } };
  const quad = (a, b, c, e, ua, ub, uc, ue) => { tri(a, b, c, ua, ub, uc); tri(a, c, e, ua, uc, ue); };
  const sl = Math.hypot(D, h), se = Math.hypot(W - r, h), k = 1 / 1.6;   // slope lengths; 1.6 m per texture repeat
  // long sides (south -z, north +z), then the ends
  quad([-W, 0, -D], [W, 0, -D], [r, h, 0], [-r, h, 0], [-W * k, 0], [W * k, 0], [r * k, sl * k], [-r * k, sl * k]);
  quad([W, 0, D], [-W, 0, D], [-r, h, 0], [r, h, 0], [-W * k, 0], [W * k, 0], [r * k, sl * k], [-r * k, sl * k]);
  tri([W, 0, -D], [W, 0, D], [r, h, 0], [-D * k, 0], [D * k, 0], [0, se * k]);
  tri([-W, 0, D], [-W, 0, -D], [-r, h, 0], [-D * k, 0], [D * k, 0], [0, se * k]);
  // thick eaves: a band round the edge, and the underside
  const e = [[-W, -D], [W, -D], [W, D], [-W, D]];
  flip = false;
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = e[i], [x1, z1] = e[(i + 1) % 4], L = Math.hypot(x1 - x0, z1 - z0) * k;
    quad([x1, -th, z1], [x0, -th, z0], [x0, 0, z0], [x1, 0, z1], [L, 0], [0, 0], [0, th * k], [L, th * k]);
  }
  flip = true;
  quad([-W, -th, -D], [-W, -th, D], [W, -th, D], [W, -th, -D], [0, 0], [0, d * k], [w * k, d * k], [w * k, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// A rectangular hut or open shed. o: { x, y (ground height), z, rot, w, d, h (eaves), walls: true for a hut, seed }
// Returns the solid circles (for walking into) in model-to-tile terms: [{ x, z, r }].
export function shed(bins, o) {
  const R = rng(o.seed || 1), w = o.w, d = o.d, h = o.h || 2.3, grime = wallGrime(o.y, h + 0.2, R);
  const at = (x, y, z) => V(x, y, z).applyAxisAngle(UP, o.rot).add(V(o.x, o.y, o.z));
  const T = (x, y, z, sx, sy, sz) => M(at(x, y, z), o.rot, V(sx, sy, sz));
  // plinth of beaten earth
  bins.add('plinth', new THREE.BoxGeometry(1, 1, 1), T(0, 0.05, 0, w + 0.5, 0.3, d + 0.5), { box: 2 }, wallGrime(o.y - 0.3, 9, R));
  const solids = [];
  if (o.walls) {
    const t = 0.32, door = 1.0;
    bins.add('mud', new THREE.BoxGeometry(1, 1, 1), T(0, h / 2 + 0.2, d / 2 - t / 2, w, h, t), { box: 2.2 }, grime);           // back
    bins.add('mud', new THREE.BoxGeometry(1, 1, 1), T(-w / 2 + t / 2, h / 2 + 0.2, 0, t, h, d - 2 * t), { box: 2.2 }, grime);
    bins.add('mud', new THREE.BoxGeometry(1, 1, 1), T(w / 2 - t / 2, h / 2 + 0.2, 0, t, h, d - 2 * t), { box: 2.2 }, grime);
    const side = (w - door) / 2;
    bins.add('mud', new THREE.BoxGeometry(1, 1, 1), T(-w / 2 + side / 2, h / 2 + 0.2, -d / 2 + t / 2, side, h, t), { box: 2.2 }, grime);
    bins.add('mud', new THREE.BoxGeometry(1, 1, 1), T(w / 2 - side / 2, h / 2 + 0.2, -d / 2 + t / 2, side, h, t), { box: 2.2 }, grime);
    bins.add('mud', new THREE.BoxGeometry(1, 1, 1), T(0, h - 0.2 + 0.2, -d / 2 + t / 2, door, 0.4, t), { box: 2.2 }, grime);
    bins.add('dark', new THREE.BoxGeometry(1, 1, 1), T(0, (h - 0.4) / 2 + 0.2, -d / 2 + t * 0.7, door, h - 0.4, 0.05));      // the dark inside
    bins.add('timber', new THREE.BoxGeometry(1, 1, 1), T(0, h - 0.4 + 0.2, -d / 2 - 0.02, door + 0.3, 0.12, 0.14), { box: 1 });   // lintel
    for (let k = -2; k <= 2; k++) solids.push({ p: at((k / 2) * (w / 2 - 0.6), 0, 0), r: Math.min(w, d) / 2 + 0.2 });
  }
  // posts at the corners (and along the long side for a long shed), beams on top
  const n = Math.max(2, Math.round(w / 2.6) + 1);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const x = -w / 2 + 0.12 + (i / (n - 1)) * (w - 0.24), z = s * (d / 2 - 0.12);
    if (o.walls && i > 0 && i < n - 1) continue;
    const lean = (R() - 0.5) * 0.06;
    stick(bins, 'timber', at(x, 0, z), at(x + lean, h + 0.25, z + lean), 0.1, 0.085, 7, [1, 0.6]);
    if (!o.walls) solids.push({ p: at(x, 0, z), r: 0.18 });
  }
  for (const s of [-1, 1]) bins.add('timber', new THREE.BoxGeometry(1, 1, 1), T(0, h + 0.2, s * (d / 2 - 0.12), w + 0.2, 0.16, 0.16), { box: 1.2 });
  // roof
  const over = 0.75, rh = o.roofH || Math.min(w, d) * 0.55 + 0.5;
  bins.add('thatch', hipRoof(w + 2 * over, d + 2 * over, rh, 0.3), M(at(0, h + 0.32, 0), o.rot), { scale: [1, 1] }, thatchAge(o.y + h + 0.02, o.y + h + 0.32 + rh, R));
  return solids;
}

// Weathering as vertex colours (y0: the ground under the building, in tile space):
// a mud wall is darker in the splash zone near the ground and in the shade under the eaves; thatch is grey and dark
// where it is old and wet (the eaves, the lower slope), paler and straw-coloured higher up where it was patched
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function wallGrime(y0, eave, R) {
  const tint = 0.94 + R() * 0.1;
  return (x, y, z, c) => {
    const u = y - y0, k = tint * (0.7 + 0.3 * smooth(0.05, 0.6, u)) * (1 - 0.22 * smooth(eave - 0.7, eave, u));
    c.setRGB(k * 1.02, k, k * 0.96);
  };
}
function thatchAge(y0, y1, R) {
  const tint = 0.92 + R() * 0.14, grey = 0.25 + R() * 0.3;
  return (x, y, z, c) => {
    const t = smooth(y0, y1, y), k = tint * (0.76 + 0.3 * t);
    const g = grey * (1 - t);                      // old thatch greys toward the eaves
    c.setRGB(k * (1 - 0.22 * g), k * (1 - 0.12 * g), k * (1 + 0.05 * g));
  };
}
// a closed ring of n corners, its radius wavering a little (hand-built: no wall or roof is a true circle);
// shared by the top and bottom of a wall so they stay joined
function waver(R, n, amp) { const a = []; for (let i = 0; i <= n; i++) a.push(1 + (R() - 0.5) * 2 * amp); a[n] = a[0]; return a; }
function bend(g, w, ySpan) {      // radius of each corner times w of its column (a CylinderGeometry / ConeGeometry by angle)
  const p = g.attributes.position, n = w.length - 1;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); if (Math.hypot(x, z) < 1e-4) continue;
    let a = Math.atan2(x, z); if (a < 0) a += Math.PI * 2;
    const f = (a / (Math.PI * 2)) * n, j = Math.floor(f) % n, t = f - Math.floor(f), k = w[j] * (1 - t) + w[j + 1] * t;
    const y = ySpan ? (p.getY(i) - ySpan[0]) / (ySpan[1] - ySpan[0]) : 1;
    const kk = 1 + (k - 1) * y;
    p.setX(i, x * kk); p.setZ(i, z * kk);
  }
  g.computeVertexNormals();
  return g;
}

// A round hut: mud wall, conical thatch, a doorway facing `rot` (+z of the model after the turn). o: { x, y, z, r, h, rot, seed }
export function roundHut(bins, o) {
  const r = o.r || 2.6, h = o.h || 2.0, R = rng((o.seed || 5) + 101);
  const at = (x, y, z) => V(x, y, z).applyAxisAngle(UP, o.rot || 0).add(V(o.x, o.y, o.z));
  bins.add('plinth', new THREE.CylinderGeometry(r + 0.35, r + 0.45, 0.3, 18), M(at(0, 0.05, 0)), { box: 2 }, wallGrime(o.y - 0.3, 9, R));
  // the wall leans in a little and wavers; the doorway's dark and its lintel
  const ww = waver(R, 22, 0.025), door = ((o.rot || 0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  for (let i = 0; i <= 22; i++) {            // true round at the doorway, so its frame sits flush with the wall
    let d = Math.abs((i / 22) * Math.PI * 2 - door); d = Math.min(d, Math.PI * 2 - d);
    ww[i] = 1 + (ww[i] - 1) * smooth(0.25, 0.7, d);
  }
  const wall = bend(new THREE.CylinderGeometry(r * 0.98, r * 1.02, h, 22, 4, true), ww);
  bins.add('mud', wall, M(at(0, h / 2 + 0.2, 0)), { scale: [2 * Math.PI * r / 2.2, h / 2.2] }, wallGrime(o.y, h + 0.2, R));
  bins.add('dark', new THREE.BoxGeometry(0.95, h - 0.35, 0.16), M(at(0, (h - 0.35) / 2 + 0.2, r), o.rot || 0));
  bins.add('timber', new THREE.BoxGeometry(1.25, 0.12, 0.16), M(at(0, h - 0.15, r + 0.04), o.rot || 0), { box: 1 });
  // cone of thatch, a little uneven, its slope sagging between the rafters, with a thick ragged eave and a knot on top
  const rr = r + 0.8, rh = r * 1.05 + 0.8, sl = Math.hypot(rr, rh), lean = (R() - 0.5) * 0.12;
  const wv = waver(R, 26, 0.045);
  // (a cylinder with a tiny top: three's ConeGeometry leaves every other triangle out when it has rows)
  const cone = bend(new THREE.CylinderGeometry(0.03, rr, rh, 26, 4, true), wv, [rh / 2, -rh / 2]);
  { const p = cone.attributes.position;     // the slope sags a little in the middle (a straight cone looks turned on a lathe)
    for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i) / rh; p.setY(i, p.getY(i) - Math.sin(Math.PI * t) * 0.12 * rh * 0.25); p.setX(i, p.getX(i) + lean * (1 - t)); }
    cone.computeVertexNormals(); }
  const yEave = o.y + h + 0.2 - 0.32, yTop = o.y + h + 0.2 + rh;
  bins.add('thatch', cone, M(at(0, h + 0.2 + rh / 2 - 0.05, 0)), { scale: [2 * Math.PI * rr / 1.6, sl / 1.6] }, thatchAge(yEave, yTop, R));
  const eave = bend(new THREE.CylinderGeometry(rr, rr * 1.01, 0.3, 26, 1, true), wv);
  { const p = eave.attributes.position;     // the cut ends of the straw hang unevenly
    const f0 = R() * 6, f1 = R() * 6;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const a = Math.atan2(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) - 0.06 * (1 + 0.6 * Math.sin(a * 9 + f0) + 0.4 * Math.sin(a * 23 + f1))); }
    eave.computeVertexNormals(); }
  bins.add('thatch', eave, M(at(0, h + 0.2 - 0.18, 0)), { scale: [2 * Math.PI * rr / 1.6, 0.2] }, thatchAge(yEave + 0.3, yTop, R));
  bins.add('thatch', bend(new THREE.CircleGeometry(rr, 26).rotateX(Math.PI / 2), wv), M(at(0, h + 0.2 - 0.32, 0)), { box: 1.6 }, (x, y, z, c) => c.setScalar(0.45));
  bins.add('straw', new THREE.ConeGeometry(0.22, 0.5, 8), M(at(0, h + 0.2 + rh + 0.05 - 0.06, 0).add(V(lean, 0, 0))), { scale: [1, 1] });
  return [{ p: at(0, 0, 0), r: r + 0.3 }];
}

// ---------------------------------------------------------------- school things
// A well: stone ring with a plastered rim, a wooden frame with a pulley, rope and a clay pot, a stone apron round it.
export function well(bins, o) {
  const at = (x, y, z) => V(x, y, z).applyAxisAngle(UP, o.rot || 0).add(V(o.x, o.y, o.z));
  bins.add('stone', new THREE.CylinderGeometry(2.3, 2.45, 0.16, 22), M(at(0, 0.02, 0)), { box: 1.3 });
  const prof = [[0.78, -0.6], [0.78, 0.72], [0.84, 0.82], [1.12, 0.82], [1.18, 0.74], [1.2, 0.0]].map(([x, y]) => new THREE.Vector2(x, y));
  bins.add('stone', new THREE.LatheGeometry(prof, 22), M(at(0, 0.08, 0)), { box: 0.9 });
  bins.add('water', new THREE.CircleGeometry(0.78, 18).rotateX(-Math.PI / 2), M(at(0, -0.35, 0)));
  for (const s of [-1, 1]) {
    stick(bins, 'timber', at(s * 1.32, 0, 0), at(s * 1.28, 2.45, 0), 0.11, 0.09, 7);
    stick(bins, 'timber', at(s * 1.28, 2.1, 0), at(s * 1.5, 2.6, 0), 0.06, 0.05, 6);    // the fork
  }
  stick(bins, 'timber', at(-1.55, 2.45, 0), at(1.55, 2.45, 0), 0.08, 0.08, 7);
  bins.add('timber', new THREE.CylinderGeometry(0.16, 0.16, 0.14, 10).rotateZ(Math.PI / 2), M(at(0.15, 2.3, 0)), { scale: [1, 1] });
  stick(bins, 'rope', at(0.15, 2.18, 0.12), at(0.12, 0.55, 0.15), 0.012, 0.012, 4);
  bins.add('clay', new THREE.SphereGeometry(0.2, 10, 8).scale(1, 0.9, 1), M(at(0.12, 0.38, 0.15)), { box: 0.5 });
  return [{ p: at(0, 0, 0), r: 1.3 }];
}

// A straw dummy for sword and mace practice: a post, a cross bar for arms, a bound straw body and head.
export function dummy(bins, o) {
  const R = rng(o.seed || 3), lean = V((R() - 0.5) * 0.12, 1, (R() - 0.5) * 0.12).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, lean).multiply(new THREE.Quaternion().setFromAxisAngle(UP, o.rot || 0));
  const at = (x, y, z) => V(x, y, z).applyQuaternion(q).add(V(o.x, o.y, o.z));
  stick(bins, 'timber', at(0, -0.3, 0), at(0, 1.95, 0), 0.06, 0.05, 6);
  stick(bins, 'timber', at(-0.6, 1.38, 0), at(0.62, 1.4, 0), 0.035, 0.035, 5);
  const body = new THREE.CylinderGeometry(0.2, 0.26, 0.9, 10, 3); const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + (R() - 0.5) * 0.12; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  body.computeVertexNormals();
  bins.add('straw', body, M(at(0, 1.0, 0), 0, null, q), { scale: [2, 1.2] });
  bins.add('straw', new THREE.SphereGeometry(0.15, 10, 8).scale(1, 1.15, 1), M(at(0, 1.68, 0), 0, null, q), { scale: [2, 1] });
  for (const [x0, x1] of [[-0.58, -0.2], [0.2, 0.6]]) stick(bins, 'straw', at(x0, 1.39, 0), at(x1, 1.39, 0), 0.07, 0.08, 7, [2, 1]);
  for (const y of [0.7, 1.05, 1.38, 1.53]) bins.add('rope', new THREE.CylinderGeometry(0.235, 0.235, 0.035, 10, 1, true), M(at(0, y, 0), 0, V(y > 1.5 ? 0.62 : 1, 1, y > 1.5 ? 0.62 : 1), q));
  return [{ p: V(o.x, 0, o.z), r: 0.3 }];
}

// A rope-and-post fence along the points pts ([x, y, z] in tile space); posts every ~3 m, two sagging ropes.
export function ropeFence(bins, pts, seed = 7) {
  const R = rng(seed); const posts = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], len = a.distanceTo(b), n = Math.max(1, Math.round(len / 3));
    for (let k = 0; k < n; k++) posts.push(a.clone().lerp(b, k / n));
  }
  posts.push(pts[pts.length - 1].clone());
  const tops = posts.map((p) => {
    const lean = V((R() - 0.5) * 0.08, 0, (R() - 0.5) * 0.08), top = p.clone().add(V(0, 1.05 + R() * 0.1, 0)).add(lean);
    stick(bins, 'timber', p.clone().add(V(0, -0.2, 0)), top, 0.065, 0.055, 6, [1, 0.8]);
    return top;
  });
  for (let i = 0; i < tops.length - 1; i++) for (const drop of [0.08, 0.5]) {
    const a = tops[i].clone().add(V(0, -drop, 0)), b = tops[i + 1].clone().add(V(0, -drop, 0));
    const mid = a.clone().lerp(b, 0.5).add(V(0, -0.12 - a.distanceTo(b) * 0.02, 0));
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    bins.add('rope', new THREE.TubeGeometry(curve, 5, 0.013, 4, false), null, { scale: [1, 1] });
  }
}

// ---------------------------------------------------------------- big trees
// leaf cards: twig photos (leaf_fig.png) on quads round a point, each turned at random; colour per card
function leafCards(bins, centre, rad, count, size, R, tint, flatten = 0.6) {
  const g = new THREE.PlaneGeometry(1, 1);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const dir = V(R() - 0.5, (R() - 0.5) * flatten, R() - 0.5).normalize();
    const p = centre.clone().addScaledVector(dir, rad * Math.cbrt(R()));
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 2.2, R() * Math.PI * 2, (R() - 0.5) * 1.2));
    const s = size * (0.7 + R() * 0.6);
    const k = 0.78 + R() * 0.4; c.setRGB(tint[0] * k, tint[1] * k, tint[2] * k);
    bins.add('fig', g, M(p, 0, V(s, s, s), q), { scale: [1, 1] }, c);
  }
}
// dark leafy masses inside a crown, so it is not see-through between the cards
function crownBlob(bins, centre, r, R, sy = 0.7) {
  const g = new THREE.IcosahedronGeometry(r, 1); const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (1 + (R() - 0.5) * 0.3), p.getY(k) * sy * (1 + (R() - 0.5) * 0.3), p.getZ(k) * (1 + (R() - 0.5) * 0.3));
  const c = new THREE.Color(0.75 + R() * 0.3, 0.8 + R() * 0.3, 0.7 + R() * 0.3);
  bins.add('blob', g, M(centre), { box: 2 }, c);
}

// A small round crown of leaf sprays round centre (radius r), nothing lower than minY (keeps a branch below clear).
export function smallCrown(bins, centre, r, seed, minY = -Infinity) {
  const R = rng(seed); const n = Math.round(r * r * 2.2);
  for (let i = 0; i < n; i++) {
    const dir = V(R() - 0.5, (R() - 0.3) * 0.9, R() - 0.5).normalize();
    const c = centre.clone().add(V(dir.x * r, dir.y * r * 0.7, dir.z * r).multiplyScalar(0.35 + R() * 0.65));
    if (c.y - 0.9 < minY) continue;
    if (i % 4 === 0) crownBlob(bins, c, 0.55 + R() * 0.25, R, 0.8);
    leafCards(bins, c, 1.1, 7, 1.2, R, [0.66, 0.82, 0.5]);
  }
}

// A bush: a few low stems and a rounded mass of leaf sprays (a few hundred triangles, so many can stand about).
// o: { x, y, z, s (size), seed }.  Returns the solid circle.
export function bush(bins, o) {
  const R = rng(o.seed || 17), s = o.s || 1, base = V(o.x, o.y, o.z);
  const n = 5 + Math.floor(R() * 3);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = R() * 0.8 * s;
    const c = base.clone().add(V(Math.cos(a) * d, (0.5 + R() * 0.55) * s, Math.sin(a) * d));
    if (i < 3) stick(bins, 'bark', base.clone().add(V((R() - 0.5) * 0.3, -0.1, (R() - 0.5) * 0.3)), c, 0.05 * s, 0.02, 4, [1, 0.5]);
    leafCards(bins, c, 0.7 * s, 8, 0.85 * s, R, [0.62, 0.56, 0.36]);          // (times the leaves' own colour: the dusty olive of the tree library's crowns, world.js)
  }
  crownBlob(bins, base.clone().add(V(0, 0.5 * s, 0)), 0.55 * s, R, 0.7);
  return [{ p: base.clone(), r: 0.6 * s }];
}

// The banyan: a thick fluted trunk of several stems, long level limbs with hanging aerial roots, some grown into new
// trunks, and a wide low dome of leaves.  o: { x, y, z, r (crown radius), seed }.  Returns the solid circles.
export function banyan(bins, o) {
  const R = rng(o.seed || 11), base = V(o.x, o.y, o.z), cr = o.r || 13;
  const solids = [{ p: base.clone(), r: 1.5 }];
  for (let i = 0; i < 6; i++) {                       // the stems of the trunk
    const a = (i / 6) * Math.PI * 2 + R(), d = 0.45 + R() * 0.35;
    const foot = base.clone().add(V(Math.cos(a) * d * 1.6, -0.3, Math.sin(a) * d * 1.6));
    const top = base.clone().add(V(Math.cos(a) * d * 0.7, 4.2 + R() * 0.8, Math.sin(a) * d * 0.7));
    stick(bins, 'bark', foot, top, 0.55 + R() * 0.2, 0.38, 9, [2, 0.35]);
  }
  for (let i = 0; i < 11; i++) {                      // limbs
    const a = (i / 11) * Math.PI * 2 + (R() - 0.5) * 0.4, len = cr * (0.55 + R() * 0.35), y0 = 3.6 + R() * 1.2;
    const from = base.clone().add(V(0, y0, 0)), dir = V(Math.cos(a), 0.18 + R() * 0.2, Math.sin(a));
    const mid = from.clone().addScaledVector(dir, len * 0.5), end = mid.clone().add(V(Math.cos(a) * len * 0.5, 0.6 + R() * 1.2, Math.sin(a) * len * 0.5));
    stick(bins, 'bark', from, mid, 0.34, 0.24, 7, [2, 0.35]); stick(bins, 'bark', mid, end, 0.24, 0.1, 6, [1, 0.35]);
    // aerial roots hang from the limb; near the trunk some reach the ground as pillar roots
    for (let k = 0; k < 4; k++) {
      const t = 0.3 + R() * 0.6, p = from.clone().lerp(end, t);
      const pillar = k === 0 && t < 0.55 && R() < 0.6, dx = Math.hypot(p.x - base.x, p.z - base.z);
      if (pillar && dx < 7.5) {
        stick(bins, 'bark', V(p.x, o.y - 0.2, p.z), p, 0.16 + R() * 0.08, 0.1, 6, [1, 0.4]);
        solids.push({ p: V(p.x, 0, p.z), r: 0.3 });
      } else stick(bins, 'bark', p, p.clone().add(V((R() - 0.5) * 0.2, -(1.5 + R() * 2.2), (R() - 0.5) * 0.2)), 0.035, 0.012, 4, [1, 0.5]);
    }
  }
  // crown: a low wide dome of leaf masses
  const n = Math.round(cr * cr * 0.42);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = cr * Math.sqrt(R()), y = 6.2 + (1 - (d / cr) ** 2) * 4.2 + (R() - 0.5) * 1.4;
    const c = base.clone().add(V(Math.cos(a) * d, y, Math.sin(a) * d));
    if (i % 3 === 0 && d < cr * 0.8) crownBlob(bins, c, 1.1 + R() * 0.4, R, 0.55);
    leafCards(bins, c, 2.4, 11, 1.7, R, [0.62, 0.78, 0.48]);
  }
  return solids;
}

// The peepal: one tall pale trunk, upswept limbs and a tall rounded crown of fluttering heart leaves.
export function peepal(bins, o) {
  const R = rng(o.seed || 13), base = V(o.x, o.y, o.z), cr = o.r || 7.5, H = o.h || 15;
  stick(bins, 'bark', base.clone().add(V(0, -0.3, 0)), base.clone().add(V(0.2, H * 0.4, 0.1)), 0.75, 0.5, 9, [2, 0.3]);
  const top = base.clone().add(V(0.2, H * 0.4, 0.1));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + R(), dir = V(Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6).normalize();
    const end = top.clone().addScaledVector(dir, H * (0.35 + R() * 0.2));
    stick(bins, 'bark', top, end, 0.3, 0.1, 6, [1, 0.3]);
  }
  const n = Math.round(cr * cr * 1.1);
  for (let i = 0; i < n; i++) {
    const dir = V(R() - 0.5, (R() - 0.5) * 1.2, R() - 0.5).normalize();
    const c = base.clone().add(V(0, H * 0.68, 0)).add(V(dir.x * cr, dir.y * cr * 0.75, dir.z * cr).multiplyScalar(0.45 + R() * 0.55));
    if (i % 4 === 0) crownBlob(bins, c, 0.7 + R() * 0.3, R, 0.8);
    leafCards(bins, c, 1.9, 9, 1.4, R, [0.7, 0.85, 0.5]);
  }
  return [{ p: base.clone(), r: 0.9 }];
}

// A wild date palm (khajur): a slim rough trunk with a slight bend, a crown of arching fronds and a few dry ones.
export function datePalm(bins, o) {
  const R = rng(o.seed || 17), base = V(o.x, o.y, o.z), H = o.h || 9;
  const bend = V((R() - 0.5) * 1.6, 0, (R() - 0.5) * 1.6);
  let prev = base.clone().add(V(0, -0.3, 0));
  for (let i = 1; i <= 5; i++) {
    const t = i / 5, p = base.clone().add(V(bend.x * t * t, H * t, bend.z * t * t));
    stick(bins, 'palmbark', prev, p, 0.24 - 0.05 * (t - 0.2), 0.24 - 0.05 * t, 8, [1.5, 0.6]); prev = p;
  }
  const top = prev;
  bins.add('palmbark', new THREE.SphereGeometry(0.42, 8, 6).scale(1, 1.3, 1), M(top), { box: 0.6 });
  const n = 22;
  for (let i = 0; i < n; i++) {
    const dry = i < 5, a = (i / n) * Math.PI * 2 * 3.1 + R() * 0.3;
    const up = dry ? -0.9 - R() * 0.4 : 0.6 - (i / n) * 1.2 + (R() - 0.5) * 0.3, L = 2.6 + R() * 0.9;
    frond(bins, top, a, up, L, dry, R);
  }
  return [{ p: base.clone(), r: 0.35 }];
}
// one frond: a bent strip of 4 quads from the crown out and down, the frond picture on it
function frond(bins, top, yaw, pitch, L, dry, R) {
  const pos = [], uv = [], w = 0.55;
  const dir = (t) => { const p = pitch - t * 1.1; return V(Math.cos(yaw) * Math.cos(p), Math.sin(p), Math.sin(yaw) * Math.cos(p)); };
  const side = V(-Math.sin(yaw), 0, Math.cos(yaw));
  let p0 = top.clone(); const pts = [p0];
  for (let k = 1; k <= 4; k++) { p0 = p0.clone().addScaledVector(dir(k / 4), L / 4); pts.push(p0); }
  for (let k = 0; k < 4; k++) {
    const a = pts[k], b = pts[k + 1], wa = w * (k === 0 ? 0.4 : 1), wb = w * (k === 3 ? 0.35 : 1);
    const v0 = k / 4, v1 = (k + 1) / 4;
    const A = a.clone().addScaledVector(side, -wa), B = a.clone().addScaledVector(side, wa), C = b.clone().addScaledVector(side, wb), D = b.clone().addScaledVector(side, -wb);
    pos.push(...A.toArray(), ...B.toArray(), ...C.toArray(), ...A.toArray(), ...C.toArray(), ...D.toArray());
    uv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const k = 0.8 + R() * 0.3;
  bins.add('frond', g, null, { scale: [1, 1] }, dry ? new THREE.Color(1.5 * k, 1.05 * k, 0.55 * k) : new THREE.Color(k, k, k));
}
