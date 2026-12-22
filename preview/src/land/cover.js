// What grows and lies on the land round the hero (src/land): the crops standing in the fields (barley, wheat,
// mustard: on the same plots the ground shader draws, landPlot() below is its twin), stubble and clods on ploughed
// land, grass tufts, wild flowers and stones on the open ground, ferns and low growth under the trees.  Instanced, made
// again from the chunks' own numbers (their farm, forest, road and town weights) when the hero has moved a few
// metres; nothing far off.  The built tiles have their own grass (render/groundlife.js): none here on a loaded tile.
import * as THREE from 'three';
import { gridHeight } from './build.js';
import { vnoise, hash2 } from './noise.js';

// ---------------------------------------------------------------- the plots (the same numbers as terrain.js landPlot)
function iH(px, py, s) {
  let x = (Math.imul(px | 0, 1597334677) ^ Math.imul(py | 0, 3812015801 | 0) ^ Math.imul(s | 0, 2798796415 | 0)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 2246822519 | 0) >>> 0;
  x = (x ^ (x >>> 13)) >>> 0;
  return (x & 16777215) / 16777216;
}
// P: absolute metres (east, north) -> { kind (0 barley, 1 wheat, 2 ploughed, 3 fallow, 4 mustard), edge (m to its bund), along (row direction angle) }
export function landPlot(Px, Py) {
  const bx = Math.floor(Px / 240), by = Math.floor(Py / 240);
  const a = (iH(bx, by, 1) - 0.5) * 0.9, c = Math.cos(a), sn = Math.sin(a);
  const dx = Px - bx * 240, dy = Py - by * 240;
  const qx = c * dx + sn * dy, qy = -sn * dx + c * dy;
  const sx = 46 + iH(bx, by, 2) * 44, sy = 30 + iH(bx, by, 3) * 30;
  const ix = Math.floor(qx / sx), iy = Math.floor(qy / sy);
  const hs = iH(ix + Math.imul(bx, 7919), iy + Math.imul(by, 104729), 4);
  const kind = hs < 0.3 ? 0 : hs < 0.52 ? (Px > 10000 && hs < 0.42 ? 4 : 1) : hs < 0.76 ? 2 : 3;
  const fx = qx / sx - ix, fy = qy / sy - iy;
  const edge = Math.min(fx * sx, (1 - fx) * sx, fy * sy, (1 - fy) * sy);
  return { kind, edge, angle: a, hs };
}

// ---------------------------------------------------------------- the shapes (1 m units)
function blades(n, h, w, lean, seed, tipCol, baseCol, head = 0) {
  const pos = [], col = [], nrm = []; let s = seed;
  const R = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, r = R() * 0.16, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const hh = h * (0.75 + R() * 0.4), ln = lean * (0.5 + R()), ta = R() * Math.PI * 2;
    const tx = x + Math.cos(ta) * ln, tz = z + Math.sin(ta) * ln;
    const px = -Math.sin(ta) * w, pz = Math.cos(ta) * w;
    pos.push(x - px, 0, z - pz, x + px, 0, z + pz, tx, hh, tz);
    col.push(...baseCol, ...baseCol, ...tipCol);
    for (let k = 0; k < 3; k++) nrm.push(Math.cos(ta) * 0.3, 0.9, Math.sin(ta) * 0.3);
    if (head) {               // an ear of grain at the tip
      const hy = hh - head, hx = x + (tx - x) * (hy / hh), hz = z + (tz - z) * (hy / hh);
      pos.push(hx - px * 1.15, hy, hz - pz * 1.15, hx + px * 1.15, hy, hz + pz * 1.15, tx, hh + 0.06, tz);
      col.push(...tipCol, ...tipCol, ...tipCol.map((c) => c * 1.15));
      for (let k = 0; k < 3; k++) nrm.push(0, 1, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
function pebble(seed) {
  const g = new THREE.IcosahedronGeometry(0.5, 0).scale(1, 0.55, 0.8); const p = g.attributes.position; let s = seed;
  for (let i = 0; i < p.count; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; const k = 0.8 + (s / 4294967296) * 0.4; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k + 0.18, p.getZ(i) * k); }
  g.computeVertexNormals(); const c = new Float32Array(p.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function flower() {
  const g = blades(3, 0.32, 0.012, 0.05, 9, [0.12, 0.2, 0.05], [0.08, 0.12, 0.03]);
  const head = new THREE.IcosahedronGeometry(0.035, 0).translate(0, 0.33, 0).toNonIndexed(); head.deleteAttribute('uv');
  head.setAttribute('color', new THREE.BufferAttribute(new Float32Array(head.attributes.position.count * 3).fill(1), 3));
  const out = new THREE.BufferGeometry(); const a = [g, head];
  for (const k of ['position', 'normal', 'color']) { const n = a.reduce((t, x) => t + x.attributes[k].array.length, 0), arr = new Float32Array(n); let o = 0; for (const x of a) { arr.set(x.attributes[k].array, o); o += x.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(arr, 3)); }
  return out;
}

const SWAY = { value: 0 };
function coverMaterial(sway) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.92 });
  if (sway) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uSway = SWAY;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSway;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        { vec3 ip = instanceMatrix[3].xyz; float k = position.y * position.y;
          transformed.x += sin(uSway * 1.9 + ip.x * 0.21 + ip.z * 0.13) * 0.09 * k;
          transformed.z += cos(uSway * 1.5 + ip.z * 0.17) * 0.06 * k; }
        #endif`);
    };
    m.customProgramCacheKey = () => 'land-cover-sway';
  }
  return m;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
// crop tints (multiplied on the clump's own greens): barley, wheat, -, -, mustard
const CROP = [[0.9, 1.05, 0.75], [1.45, 1.2, 0.65], null, null, [1.15, 1.15, 0.55]];

export class LandCover {
  // o: { world, group, terrain, fn, phone }
  constructor(o) {
    Object.assign(this, { world: o.world, terrain: o.terrain, fn: o.fn, phone: !!o.phone });
    this.group = new THREE.Group(); this.group.name = 'land_cover'; o.group.add(this.group);
    this.Rc = this.phone ? 15 : 30; this.Rg = this.phone ? 18 : 38;
    this.cc = this.phone ? 0.75 : 0.55; this.cg = this.phone ? 1.4 : 0.95;
    const max = this.phone ? { crop: 1400, grass: 800, flower: 0, stone: 0, fern: 0 } : { crop: 9000, grass: 4500, flower: 700, stone: 400, fern: 1400 };
    const mats = { sway: coverMaterial(true), still: coverMaterial(false) };
    const make = (name, geo, mat, n) => { const im = new THREE.InstancedMesh(geo, mat, n); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.name = 'land_cover_' + name; this.group.add(im); return im; };
    this.m = {
      crop: make('crop', blades(10, 0.8, 0.016, 0.1, 3, [0.3, 0.33, 0.14], [0.1, 0.13, 0.05], 0.16), mats.sway, max.crop),
      grass: make('grass', blades(12, 0.3, 0.028, 0.18, 5, [0.38, 0.35, 0.17], [0.17, 0.16, 0.08]), mats.sway, max.grass),
      fern: make('fern', blades(9, 0.55, 0.05, 0.32, 7, [0.1, 0.15, 0.05], [0.035, 0.055, 0.02]), mats.sway, max.fern),
      flower: make('flower', flower(), mats.sway, max.flower),
      stone: make('stone', pebble(11), mats.still, max.stone),
    };
    this.max = max; this.at = null; this.counts = {};
  }
  // the chunk numbers at a km point: { h, farm, forest, road, town } (0..1), or null where no finest chunk is
  look(x, y) {
    const c = this.terrain.chunks.get(Math.floor(x) + ',' + Math.floor(y)); if (!c || !c.data || !c.data.aux) return null;
    const d = c.data, N = d.segs + 1, step = d.size / d.segs;
    const i = Math.min(d.segs, Math.round((x - d.x0) / step)), j = Math.min(d.segs, Math.round((y - d.y0) / step)), k = (j * N + i) * 4, a = d.aux;
    return { h: gridHeight(d, x, y), farm: a[k] / 255, forest: a[k + 1] / 255, road: a[k + 2] / 255, town: a[k + 3] / 255, fine: d.segs >= 64 };
  }
  update(p, dt) {
    SWAY.value += dt || 0;
    const O = this.world.origin;
    const built = this.terrain.stats.built;        // (chunks made since: their ground may be under him now)
    if (this.at && this.at.distanceToSquared(p) < (this.phone ? 16 : 36) && this.O === O.x + ',' + O.y && this.built === built) return;
    this.at = p.clone(); this.O = O.x + ',' + O.y; this.built = built;
    const km = this.world.toWorldKm(p), PX = km.x * 1000, PY = km.y * 1000;
    const n = { crop: 0, grass: 0, fern: 0, flower: 0, stone: 0 };
    const put = (kind, x, y, h, rot, sc, r, g, b, sy = sc) => {
      const im = this.m[kind]; if (n[kind] >= this.max[kind]) return;
      _p.set(x - O.x * 1000, h - 0.02, -(y - O.y * 1000)); _q.setFromAxisAngle(_up, rot); _s.set(sc, sy, sc);
      im.setMatrixAt(n[kind], _m.compose(_p, _q, _s)); im.setColorAt(n[kind], _c.setRGB(r, g, b)); n[kind]++;
    };
    const onTile = (x, y) => !!this.world.tileAt(x / 1000, y / 1000);
    // the crops: a clump every half metre on the sown plots
    const Rc = this.Rc, cc = this.cc;
    for (let gy = Math.floor((PY - Rc) / cc); gy <= Math.ceil((PY + Rc) / cc); gy++) for (let gx = Math.floor((PX - Rc) / cc); gx <= Math.ceil((PX + Rc) / cc); gx++) {
      const x = (gx + 0.2 + hash2(gx, gy, 31) * 0.6) * cc, y = (gy + 0.2 + hash2(gx, gy, 32) * 0.6) * cc;
      if ((x - PX) ** 2 + (y - PY) ** 2 > Rc * Rc) continue;
      const L = this.look(x / 1000, y / 1000); if (!L || L.farm < 0.45 || L.road > 0.3 || L.h < 1 || onTile(x, y)) continue;
      const pl = landPlot(x, y); if (pl.edge < 0.7) continue;
      const t = CROP[pl.kind];
      if (!t) {          // ploughed: a clod now and then; fallow: grass
        if (pl.kind === 3 && hash2(gx, gy, 33) < 0.35) put('grass', x, y, L.h, hash2(gx, gy, 34) * 6.3, 0.8 + hash2(gx, gy, 35) * 0.5, 1.1, 1.05, 0.8);
        else if (pl.kind === 2 && hash2(gx, gy, 36) < 0.04) put('stone', x, y, L.h, hash2(gx, gy, 37) * 6.3, 0.14, 0.42, 0.34, 0.26);
        continue;
      }
      const v = 0.85 + hash2(gx, gy, 38) * 0.3, tall = 0.8 + hash2(gx, gy, 39) * 0.35;
      put('crop', x, y, L.h, pl.angle + hash2(gx, gy, 40) * 0.8, 1, t[0] * v, t[1] * v, t[2] * v, tall);
    }
    // the open ground: grass in patches, flowers, stones; ferns and low growth under the trees
    const Rg = this.Rg, cg = this.cg;
    for (let gy = Math.floor((PY - Rg) / cg); gy <= Math.ceil((PY + Rg) / cg); gy++) for (let gx = Math.floor((PX - Rg) / cg); gx <= Math.ceil((PX + Rg) / cg); gx++) {
      const x = (gx + 0.1 + hash2(gx, gy, 41) * 0.8) * cg, y = (gy + 0.1 + hash2(gx, gy, 42) * 0.8) * cg;
      if ((x - PX) ** 2 + (y - PY) ** 2 > Rg * Rg) continue;
      const L = this.look(x / 1000, y / 1000); if (!L || L.farm > 0.45 || L.road > 0.25 || L.h < 0.9 || onTile(x, y)) continue;
      const patch = vnoise(x / 9, y / 9, 51), r = hash2(gx, gy, 43);
      const townK = 1 - L.town * 0.8;
      if (this.phone && L.forest > 0.3 && r < L.forest * 0.45 * townK) { put('grass', x, y, L.h, r * 40, 1.3, 0.45, 0.6, 0.35); continue; }      // (the phone: one draw for all the low growth)
      if (L.forest > 0.3 && r < L.forest * 0.45 * townK) { const v = 0.6 + hash2(gx, gy, 48) * 0.5; put('fern', x, y, L.h, r * 40, 0.6 + hash2(gx, gy, 44) * 0.7, v * 1.05, v, v * 0.8); continue; }
      if (r < (0.15 + patch * 0.6) * townK) put('grass', x, y, L.h, r * 50, 0.7 + hash2(gx, gy, 45) * 0.8, 1 + patch * 0.3, 1.0, 0.75 + patch * 0.3);
      else if (r < (0.2 + patch * 0.62) * townK && patch > 0.55) { const f = hash2(gx, gy, 46); put('flower', x, y, L.h, r * 30, 0.8 + f * 0.5, ...(f < 0.4 ? [1.0, 0.82, 0.15] : f < 0.7 ? [0.95, 0.95, 0.9] : f < 0.85 ? [0.85, 0.2, 0.12] : [0.6, 0.35, 0.75])); }
      else if (r > 0.985) put('stone', x, y, L.h, r * 20, 0.15 + hash2(gx, gy, 47) * 0.4, 0.45, 0.42, 0.38);
    }
    for (const [k, im] of Object.entries(this.m)) { im.count = n[k]; im.visible = n[k] > 0; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    this.counts = n;
  }
}
