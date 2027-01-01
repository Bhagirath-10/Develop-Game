// What grows and lies on the land round the hero (src/land): the crops standing in the fields (barley, wheat,
// mustard: on the same plots the ground shader draws, landPlot() below is its twin), dry stubble on the fallow ones.
// Instanced, one draw, made again from the chunks' own numbers (their farm, road and town weights) when the hero has
// moved a few metres; nothing far off.  (The grass and low growth of the open land: the green life, src/life.)  The built tiles have their own grass (render/groundlife.js): none here on a loaded tile.
import * as THREE from 'three';
import { gridHeight } from './build.js';
import { hash2 } from './noise.js';
import { landPlot } from './plots.js';
export { landPlot };
import { CLEAR_KM } from './spec.js';
import { sitesNear, findsNear } from './sites.js';
// the plot a crop or its stubble stands on at absolute metres x, y, or null: the land there (L: farm, forest, road
// (0..1), h) a field, not under the forest, off the roads and the water, not by a bund, and not within 35 m of a
// place a mission uses (spec.js greenPlace says where it may).  test_places.mjs asks the same.
export function cropPlot(L, x, y, fn) {
  if (L.farm < 0.45 || L.forest > 0.35 || L.road > 0.3 || L.h < 1) return null;
  const pl = landPlot(x, y); if (pl.edge < 0.7) return null;
  if (fn && fn.clearDist(x / 1000, y / 1000) < CLEAR_KM) return null;
  return pl;
}

// ---------------------------------------------------------------- the plots (the same numbers as terrain.js landPlot)
// ---------------------------------------------------------------- the shapes (1 m units)
function blades(n, h, w, lean, seed, tipCol, baseCol, head = 0, wide = 0.16) {
  const pos = [], col = [], nrm = []; let s = seed;
  const R = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * wide, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const hh = h * (0.75 + R() * 0.4), ln = lean * (0.5 + R()), ta = R() * Math.PI * 2;
    const tx = x + Math.cos(ta) * ln, tz = z + Math.sin(ta) * ln;
    const px = -Math.sin(ta) * w, pz = Math.cos(ta) * w;
    pos.push(x - px, 0, z - pz, x + px, 0, z + pz, tx, hh, tz);
    col.push(...baseCol, ...baseCol, ...tipCol);
    for (let k = 0; k < 3; k++) nrm.push(Math.cos(ta) * 0.3, 0.9, Math.sin(ta) * 0.3);
    if (head && i % 3 === 0) {               // an ear of grain at the tip
      const hy = hh - head, hx = x + (tx - x) * (hy / hh), hz = z + (tz - z) * (hy / hh);
      pos.push(hx - px * 1.6, hy, hz - pz * 1.6, hx + px * 1.6, hy, hz + pz * 1.6, tx, hh + 0.06, tz);
      col.push(...tipCol, ...tipCol, ...tipCol.map((c) => c * 1.15));
      for (let k = 0; k < 3; k++) nrm.push(0, 1, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
// one plain material (vertex and instance colours)
let MAT = null;
const coverMaterial = () => { if (MAT) return MAT; MAT = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.92 });
  // (both sides of a stalk lit alike: turned away from him it was black, a field of dark stakes)
  MAT.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  if (!gl_FrontFacing) normal = -normal;'); }; MAT.customProgramCacheKey = () => 'land-cover'; return MAT; };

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
    // (thin stalks spread over the clump's own ground: ten of 3 cm in one bundle stood there like dark stakes)
    // (the grass, flowers and low growth of the open ground are the green life's: src/life; here the sown fields)
    const max = this.phone ? { crop: 1400 } : { crop: 9000 };
    const make = (name, geo, n) => { const im = new THREE.InstancedMesh(geo, coverMaterial(), n); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.name = 'land_cover_' + name; this.group.add(im); return im; };
    this.m = { crop: make('crop', blades(15, 0.8, 0.0125, 0.17, 3, [0.29, 0.29, 0.115], [0.11, 0.135, 0.045], 0.13, 0.4), max.crop) };
    this.max = max; this.at = null; this.counts = {};
  }
  // the chunk numbers at a km point: { h, farm, forest, road, town } (0..1), or null where no finest chunk is
  look(x, y) {
    const c = this.terrain.chunks.get(Math.floor(x) + ',' + Math.floor(y)); if (!c || !c.data || !c.data.aux) return null;
    const d = c.data, N = d.segs + 1, step = d.size / d.segs;
    const i = Math.min(d.segs, Math.round((x - d.x0) / step)), j = Math.min(d.segs, Math.round((y - d.y0) / step)), k = (j * N + i) * 4, a = d.aux;
    return { h: gridHeight(d, x, y), farm: a[k] / 255, forest: a[k + 1] / 255, road: a[k + 2] / 255, town: a[k + 3] / 255, fine: d.segs >= 64 };
  }
  update(p) {
    const O = this.world.origin;
    const built = this.terrain.stats.built;        // (chunks made since: their ground may be under him now)
    if (this.at && this.at.distanceToSquared(p) < (this.phone ? 16 : 36) && this.O === O.x + ',' + O.y && this.built === built) return;
    this.at = p.clone(); this.O = O.x + ',' + O.y; this.built = built;
    const km = this.world.toWorldKm(p), PX = km.x * 1000, PY = km.y * 1000;
    const n = { crop: 0 };
    const put = (kind, x, y, h, rot, sc, r, g, b, sy = sc) => {
      const im = this.m[kind]; if (n[kind] >= this.max[kind]) return;
      _p.set(x - O.x * 1000, h - 0.02, -(y - O.y * 1000)); _q.setFromAxisAngle(_up, rot); _s.set(sc, sy, sc);
      im.setMatrixAt(n[kind], _m.compose(_p, _q, _s)); im.setColorAt(n[kind], _c.setRGB(r, g, b)); n[kind]++;
    };
    const onTile = (x, y) => !!this.world.tileAt(x / 1000, y / 1000);
    // (nothing is sown on ground a story place needs open: locations.json clear_radius_m)
    const open = ((this.fn.s && this.fn.s.spots) || []).filter((q) => q[4] > 0 && Math.hypot(q[0] * 1000 - PX, q[1] * 1000 - PY) < q[4] + this.Rc + 2).map((q) => [q[0] * 1000, q[1] * 1000, q[4] * q[4]]);
    for (const s of sitesNear(this.fn, PX / 1000, PY / 1000, this.Rc / 1000 + 0.012)) open.push([s.at[0] * 1000, s.at[1] * 1000, (s.R + 1) ** 2]);          // (nor in a roadside scene: sites.js)
    for (const s of findsNear(PX / 1000, PY / 1000, this.Rc / 1000 + 0.012)) open.push([s.at[0] * 1000, s.at[1] * 1000, (s.R + 3) ** 2]);          // (nor round a find: what lies there must be seen)
    // the crops: a clump every half metre on the sown plots
    const Rc = this.Rc, cc = this.cc;
    for (let gy = Math.floor((PY - Rc) / cc); gy <= Math.ceil((PY + Rc) / cc); gy++) for (let gx = Math.floor((PX - Rc) / cc); gx <= Math.ceil((PX + Rc) / cc); gx++) {
      const x = (gx + 0.2 + hash2(gx, gy, 31) * 0.6) * cc, y = (gy + 0.2 + hash2(gx, gy, 32) * 0.6) * cc;
      if ((x - PX) ** 2 + (y - PY) ** 2 > Rc * Rc) continue;
      if (open.some((q) => (x - q[0]) ** 2 + (y - q[1]) ** 2 < q[2])) continue;
      const L = this.look(x / 1000, y / 1000); if (!L || onTile(x, y)) continue;
      const pl = cropPlot(L, x, y, this.fn); if (!pl) continue;
      const t = CROP[pl.kind];
      if (!t) {          // fallow: short dry stubble in tufts; ploughed: bare
        // (in the rows of the reaped crop, 0.6 m apart across the plot; thicker near him, low, a little varied)
        if (pl.kind === 3) {
          const d = Math.sqrt((x - PX) ** 2 + (y - PY) ** 2); if (hash2(gx, gy, 33) > (d < 12 ? 0.85 : 0.4)) continue;
          const c = Math.cos(pl.angle), sn = Math.sin(pl.angle), across = -sn * x + c * y, snap = Math.round(across / 0.6) * 0.6 - across;
          const sx = x - sn * snap, sy = y + c * snap, v = 0.8 + hash2(gx, gy, 36) * 0.4, L2 = this.look(sx / 1000, sy / 1000) || L;
          put('crop', sx, sy, L2.h - 0.04, hash2(gx, gy, 34) * 6.3, 0.45 + hash2(gx, gy, 35) * 0.35, 1.45 * v, 1.2 * v, 0.72 * v, 0.12 + hash2(gx, gy, 37) * 0.08);
        }
        continue;
      }
      const v = 0.85 + hash2(gx, gy, 38) * 0.3, tall = 0.8 + hash2(gx, gy, 39) * 0.35;
      put('crop', x, y, L.h, pl.angle + hash2(gx, gy, 40) * 0.8, 1, t[0] * v, t[1] * v, t[2] * v, tall);
    }
    for (const [k, im] of Object.entries(this.m)) { im.count = n[k]; im.visible = n[k] > 0; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    this.counts = n;
  }
}
