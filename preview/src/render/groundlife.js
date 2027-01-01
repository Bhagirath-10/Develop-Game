// Life on the ground near the camera: tufts of dry and green grass, small weeds, pebbles and dry leaves on open ground
// (not on roads, yards, fields, water or under houses), swaying in the wind and growing out of the ground with
// distance, so there is no hard edge; and dust kicked up by running feet.
//
// Where things may grow comes from the tile's own meshes: the road, yard, field and water parts and the footprints of
// the solid parts of the static town mesh are drawn into a 1 m mask per tile; the ground height comes from the tile's
// terrain grid.  The tufts sit on a jittered grid in world coordinates, so they stay put as the walker moves and as
// the floating origin shifts.
import * as THREE from 'three';
import { phoneUniforms } from './phone.js';
import { GROUND_U, SOIL } from './terrain.js';
import { cutout } from './quality.js';
import { wear } from './wear.js';
import { averageColour } from '../people.js';

// the colour of the ground round him (linear): what grows there takes it at its foot
export const SOIL_AT = { value: new THREE.Color(0.17, 0.135, 0.085) };

const THIN = new Set(['sand', 'earthwork']);

function hash(ix, iz, k) {           // a fixed random number in [0, 1) for a grid cell
  let h = (ix * 374761393 + iz * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// smooth value noise in [0, 1) over absolute metres / scale: patches where grass grows thick or not at all
function noise(x, z, scale, k) {
  const fx = x / scale, fz = z / scale, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const s = (t) => t * t * (3 - 2 * t), su = s(u), sv = s(v);
  const a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k);
  return (a * (1 - su) + b * su) * (1 - sv) + (c * (1 - su) + d * su) * sv;
}

// ---------------------------------------------------------------- textures drawn on a canvas
// (thin blades, 3 to 5 mm of a tuft 60 cm wide, bent over at their tips.  The empty points take the blades' mean colour and the small steps of
// the picture are made here: black from between the blades ran into them, so far tufts were dark cut paper, and each step keeps
// as much of the tuft as the first one shows, else thin blades melt away)
function grassTexture() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true });
  let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 120; i++) {
    const t = i / 120, x0 = S * (0.5 + (R() - 0.5) * 0.52), lean = ((x0 / S - 0.5) * 0.9 + (R() - 0.5) * 0.5) * S, h = S * (0.28 + R() * R() * 0.68), w = 1.1 + R() * 1.3, tip = Math.min(S * 0.98, Math.max(S * 0.02, x0 + lean)), sag = R() < 0.3 ? h * 0.16 : 0;
    const s = 0.66 + 0.34 * (0.4 * t + 0.6 * R()), dry = R() < 0.3 ? 1 : 0.94;
    const grad = g.createLinearGradient(0, S, 0, S - h); grad.addColorStop(0, `rgb(${Math.round(206 * s)},${Math.round(194 * s)},${Math.round(152 * s)})`); grad.addColorStop(1, `rgb(${Math.round(255 * s)},${Math.round(250 * s * dry)},${Math.round(214 * s * dry)})`);
    g.fillStyle = grad; const mx = x0 + lean * 0.25, my = S - h * 0.72;
    g.beginPath(); g.moveTo(x0 - w, S); g.quadraticCurveTo(mx - w * 0.6, my, tip, S - h + sag); g.quadraticCurveTo(mx + w * 0.8, my, x0 + w, S); g.closePath(); g.fill();
  }
  return cutTexture(g, S, 0.42);
}
function cutTexture(g, S, cut) {
  const D = g.getImageData(0, 0, S, S).data, out = new Uint8Array(S * S * 4); let m = [0, 0, 0], n = 1e-6;
  for (let i = 0; i < D.length; i += 4) if (D[i + 3] > 128) { for (let c = 0; c < 3; c++) m[c] += D[i + c]; n++; } m = m.map((v) => v / n);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = ((S - 1 - y) * S + x) * 4, o = (y * S + x) * 4, a = D[i + 3]; for (let c = 0; c < 3; c++) out[o + c] = a < 24 ? m[c] : D[i + c]; out[o + 3] = a; }
  const share = n / (S * S), mips = [{ data: out, width: S, height: S }]; let a = out;
  for (let w = S / 2; w >= 1; w /= 2) {
    const q = new Uint8Array(w * w * 4), A = w * 8; for (let y = 0, o = 0; y < w; y++) for (let x = 0; x < w; x++, o += 4) { const i = y * 2 * A + x * 8; for (let c = 0; c < 4; c++) q[o + c] = (a[i + c] + a[i + c + 4] + a[i + c + A] + a[i + c + A + 4] + 2) >> 2; }
    const u = q.slice(); if (w >= 8) { const H = new Uint32Array(256); for (let i = 3; i < q.length; i += 4) H[q[i]]++; let left = share * w * w, t = 255; while (t > 1 && (left -= H[t]) > 0) t--; const k = Math.min(6, Math.max(1, (cut * 255 + 1) / t)); for (let i = 3; i < q.length; i += 4) u[i] = Math.min(255, q[i] * k); }
    mips.push({ data: u, width: w, height: w }); a = q;
  }
  const t = new THREE.DataTexture(out, S, S, THREE.RGBAFormat); t.mipmaps = mips; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// wild flowers: thin stems with small heads of yellow, white and mauve
function flowerTexture() {
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  let seed = 11; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const heads = ['#e8c838', '#f2eee0', '#b98ac8', '#e8a030', '#f4e070'];
  for (let i = 0; i < 9; i++) {
    const x0 = S * (0.2 + R() * 0.6), h = S * (0.45 + R() * 0.5), lean = (R() - 0.5) * S * 0.25;
    g.strokeStyle = '#6f8a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, S); g.quadraticCurveTo(x0 + lean * 0.3, S - h * 0.5, x0 + lean, S - h); g.stroke();
    g.fillStyle = '#7a9a40'; g.beginPath(); g.ellipse(x0 + lean * 0.15, S - h * 0.3, 7, 2.5, -0.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = heads[Math.floor(R() * heads.length)];
    const r = 3 + R() * 4; for (let k = 0; k < 5; k++) { const a = k * 1.256; g.beginPath(); g.arc(x0 + lean + Math.cos(a) * r * 0.6, S - h + Math.sin(a) * r * 0.6, r * 0.55, 0, Math.PI * 2); g.fill(); }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true;
  return t;
}
function leafTexture() {
  const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(S / 2, S / 2, S * 0.2, S * 0.44, 0.3, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(120,100,80,1)'; g.lineWidth = 2; g.beginPath(); g.moveTo(S * 0.38, S * 0.9); g.lineTo(S * 0.62, S * 0.1); g.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function puffTexture() {
  const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'); const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(0.5, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(cv);
}

// ---------------------------------------------------------------- geometry
// a tuft: three crossed quads, normals straight up (lit like the ground they grow from), uv.y = height along the blade
function tuftGeometry() {
  const parts = [];
  for (let k = 0; k < 3; k++) {
    const p = new THREE.PlaneGeometry(1, 1, 1, 2); p.translate(0, 0.5, 0); p.rotateY((k / 3) * Math.PI + 0.3);
    parts.push(p);
  }
  const g = mergeSimple(parts);
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}
function mergeSimple(geos) {
  const pos = [], nor = [], uv = [], idx = []; let off = 0;
  for (const g of geos) {
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
    for (const i of g.index.array) idx.push(i + off);
    off += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); out.setIndex(idx);
  return out;
}

// wind sway and growing out of the ground with distance, for an instanced material
export function swaying(mat, key, { sway = 0.08, flat = false } = {}) {
  // (uGust, uGustO: the wind's gust of Settings > Guide > Wind, src/game/guide.js: a band of bent grass that runs out
  // from uGustO along the direction uGust.xy; uGust.z its strength, 0 at rest; uGust.w how far the band has run, m)
  mat.userData.uniforms = { uTime: { value: 0 }, uRadius: { value: 40 }, uGust: { value: new THREE.Vector4(1, 0, 0, 0) }, uGustO: { value: new THREE.Vector2() }, uSway: { value: sway }, uSoil: SOIL_AT, uOrigin: GROUND_U.uOrigin, uNoise: GROUND_U.uNoise };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, mat.userData.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uRadius;\nuniform float uSway;\nuniform vec4 uGust;\nuniform vec2 uGustO;' + (flat ? '' : '\nuniform vec3 uSoil;\nuniform vec2 uOrigin;\nuniform sampler2D uNoise;\nvarying vec3 vSoil;\nvarying float vUp;' + SOIL))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          float dc = distance(ip.xz, cameraPosition.xz);
          float grow = 1.0 - smoothstep(uRadius * 0.62, uRadius, dc);
          ${flat ? '' : `vUp = abs(position.y); vec2 ga = vec2(ip.x, -ip.z) + uOrigin; vSoil = uSoil * gSoil(textureLod(uNoise, ga / 240.0, 0.0), textureLod(uNoise, G_TURN * ga / 67.0, 0.0));
          float hgt = pow(max(position.y, 0.0), 1.5);
          float gust = 0.6 + 0.4 * sin(uTime * 0.35 + ip.x * 0.02);
          float w = sin(uTime * 1.9 + ip.x * 0.31 + ip.z * 0.23) + 0.45 * sin(uTime * 3.7 + ip.x * 0.83 - ip.z * 0.61);
          transformed.x += w * uSway * gust * hgt;
          transformed.z += 0.5 * w * uSway * gust * hgt;`}
          transformed *= grow;
        }`);
    if (!flat) sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', `
        if (uGust.z > 0.0) {
          vec2 rel = mvPosition.xz - uGustO; float al = dot(rel, uGust.xy); float lat = abs(rel.x * uGust.y - rel.y * uGust.x);
          float wv = exp(-pow((al - uGust.w) / 7.0, 2.0)) * (1.0 - smoothstep(10.0, 26.0, lat)) * step(-6.0, al);
          float hh = max(mvPosition.y - instanceMatrix[3][1], 0.0);
          mvPosition.xz += uGust.xy * (uGust.z * wv * hh * 1.7); mvPosition.y -= uGust.z * wv * hh * 0.3;
        }
        mvPosition = modelViewMatrix * mvPosition;`));
  };
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    // both sides of a blade lit like the ground it grows from (no dark back faces)
    // at its foot it has the colour of the ground there, further up some of it: no hard dark line where it comes out
    if (!flat) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSoil;\nvarying float vUp;').replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix(vSoil, mix(vSoil, diffuseColor.rgb * 0.7, 0.82), 0.12 + 0.88 * smoothstep(0.0, 0.42, vUp));').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize( vNormal );');
  };
  mat.customProgramCacheKey = () => 'groundlife-' + (flat ? 'flat' : 'sway');       // (one shader for the grass and the flowers)
  return mat;
}

// ---------------------------------------------------------------- per tile: where things may grow, and how high the ground is
// tileMap(e) makes it at once; tileMapAsync(e, pause) in pieces with a break between them (streaming after the title)
function tileMap(e) {
  if (e.groundLife) return e.groundLife;
  const steps = tileMapSteps(e); while (!steps.next().done);
  return e.groundLife;
}
async function tileMapAsync(e, pause) {
  if (e.groundLife) return e.groundLife;
  const steps = tileMapSteps(e); while (!steps.next().done) await pause();
  return e.groundLife;
}
function* tileMapSteps(e) {
  const N = 1000, mask = new Uint8Array(N * N);         // 0 open, 1 thin (sand), 2 nothing grows, 3 trodden town ground
  const g = e.group; g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), M = new THREE.Matrix4();
  const stat = g.getObjectByName('static');
  // cells covered by the triangle (x east, y north in metres from the tile's south-west corner)
  const mark = (ax, ay, bx, by, cx, cy, val) => {
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(N - 1, Math.floor(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(N - 1, Math.floor(Math.max(ay, by, cy)));
    if (x1 < x0 || y1 < y0) return;
    const small = (x1 - x0 + 1) * (y1 - y0 + 1) <= 6;
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    const flat = small || Math.abs(d) < 1e-6;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let inside = flat;
      if (!inside) {
        const px = x + 0.5, py = y + 0.5;
        const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d;
        const l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d;
        inside = l1 >= -0.08 && l2 >= -0.08 && 1 - l1 - l2 >= -0.08;
      }
      if (inside) { const o = y * N + x; if (mask[o] < val || mask[o] === 3) mask[o] = val; }
    }
  };
  const meshes = [];
  if (stat) stat.traverse((o) => { if (o.isMesh && !o.userData.chunk) meshes.push(o); });   // the phone's pieces of the same meshes (world.js) are not read twice
  for (const o of meshes) {
    const name = ((o.material && o.material.name) || o.name || '').replace(/^static_/, '').replace(/\.\d+$/, '').toLowerCase();
    const val = THIN.has(name) ? 1 : 2;
    M.multiplyMatrices(inv, o.matrixWorld);
    const p = o.geometry.attributes.position, ix = o.geometry.index, ia = ix ? ix.array : null;
    // every corner once in the tile's metres (x east, y north)
    const m = M.elements, nv = p.count, X = new Float64Array(nv), Y = new Float64Array(nv);
    for (let i = 0; i < nv; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15]);
      X[i] = (m[0] * x + m[4] * y + m[8] * z + m[12]) * w; Y[i] = -(m[2] * x + m[6] * y + m[10] * z + m[14]) * w;
    }
    yield;
    const n = ix ? ix.count : p.count;
    for (let t = 0; t < n; t += 3) {
      const i0 = ia ? ia[t] : t, i1 = ia ? ia[t + 1] : t + 1, i2 = ia ? ia[t + 2] : t + 2;
      mark(X[i0], Y[i0], X[i1], Y[i1], X[i2], Y[i2], val);
      if (t % 30000 === 29997) yield;
    }
    yield;
  }
  // streets between house blocks and the ground round huts is trodden earth: only a few weeds there
  // (3 = trodden; houses and roads stay 2). Open commons inside a town keep their grass.
  const trod = (x0, y0, x1, y1) => {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(N - 1, Math.ceil(y1)); y++)
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(N - 1, Math.ceil(x1)); x++) { const o = y * N + x; if (mask[o] !== 2) mask[o] = 3; }
  };
  for (const bd of e.place.buildings || []) {
    if (bd.box) trod(Math.min(bd.box[0], bd.box[2]) - 10, Math.min(bd.box[1], bd.box[3]) - 10, Math.max(bd.box[0], bd.box[2]) + 10, Math.max(bd.box[1], bd.box[3]) + 10);
    else if (bd.pos && bd.kind !== 'gate' && bd.kind !== 'palace') trod(bd.pos[0] - 8, bd.pos[1] - 8, bd.pos[0] + 8, bd.pos[1] + 8);
  }
  for (const q of e.place.life || []) if (!q.dress) trod(q.pos[0] - 6, q.pos[1] - 6, q.pos[0] + 6, q.pos[1] + 6);   // round stalls, carts, pots and cattle
  // (a dressed place paints its own worn ground: src/school.js)
  // ground heights on the terrain grid
  const n = e.tile.grid_n, step = e.tile.grid_m, H = new Float32Array(n * n).fill(NaN);
  const gp = e.ground.geometry.attributes.position;
  for (let k = 0; k < gp.count; k++) {
    const i = Math.round(gp.getX(k) / step), j = Math.round(-gp.getZ(k) / step);
    if (i >= 0 && j >= 0 && i < n && j < n) H[j * n + i] = gp.getY(k);
  }
  // trees: leaves lie under the crowns
  const trees = (e.place.trees || []).map((t) => ({ x: t.pos[0], y: t.pos[1], r: 2.2 + 3.0 * (t.size || 1) }))
    .concat(e.place.dressTrees || []);
  e.groundLife = { mask, N, H, n, step, trees }; coverFloors(e);
}
// The floors laid on the ground of the town after its tile was built (the rooms of the story, src/game/scene_places.js):
// nothing grows through them.  list: { at: km, c, s: its turn, w, d: half its size in metres }
let floors = [], floorsAt = 0;
export function setFloors(world, list) { floors = list; floorsAt++; for (const e of world.tiles.values()) if (e.groundLife) coverFloors(e); }
function coverFloors(e) {
  const { mask, N } = e.groundLife;
  for (const f of floors) {
    const cx = (f.at.x - e.tile.x) * 1000, cy = (f.at.y - e.tile.y) * 1000, r = Math.hypot(f.w, f.d) + 1; if (cx < -r || cy < -r || cx > N + r || cy > N + r) continue;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(N - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(N - 1, cx + r); x++) {
      const a = x + 0.5 - cx, b = cy - y - 0.5; if (Math.abs(a * f.c - b * f.s) < f.w + 0.5 && Math.abs(b * f.c + a * f.s) < f.d + 0.5) mask[y * N + x] = 2;
    }
  }
}
function heightIn(m, x, y) {          // tile-local metres east / north
  const fx = Math.min(m.n - 1.001, Math.max(0, x / m.step)), fy = Math.min(m.n - 1.001, Math.max(0, y / m.step));
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
  const h = (a, b) => m.H[b * m.n + a];
  const h00 = h(i, j), h10 = h(i + 1, j), h01 = h(i, j + 1), h11 = h(i + 1, j + 1);
  if ([h00, h10, h01, h11].some(Number.isNaN)) return null;
  return (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v;
}

// The ground at a scene point, from the same 1 m map (for the sound, src/audio): { h: ground height, k: mask value }
// or null where the map is not made yet (it is made with the grass round the walker).
export function groundAt(world, x, z) {
  const km = world.toWorldKm({ x, z }); const e = world.tileAt(km.x, km.y);
  const m = e && e.groundLife; if (!m) return null;
  const lx = x - e.group.position.x, ly = -(z - e.group.position.z);
  const mx = Math.min(m.N - 1, Math.max(0, Math.floor(lx))), my = Math.min(m.N - 1, Math.max(0, Math.floor(ly)));
  return { h: heightIn(m, lx, ly), k: m.mask[my * m.N + mx] };
}
// What a bare foot lands on at p (feet at feetY): 'water' in the shallows, 'stone' on a raised floor (platforms, steps,
// walls), 'grass' on open ground, 'sand', 'dirt' (trodden town ground), 'packed' (roads, yards); 'dirt' when unknown.
export function groundKind(world, p, feetY) {
  const g = groundAt(world, p.x, p.z);
  if (!g || g.h === null) return 'dirt';
  if (g.h < 0.72) return 'water';
  if (feetY - g.h > 0.3) return 'stone';
  return g.k === 0 ? 'grass' : g.k === 1 ? 'sand' : g.k === 3 ? 'dirt' : 'packed';
}

// ---------------------------------------------------------------- the ground life round the walker
export class GroundLife {
  constructor(scene, settings) {
    this.group = new THREE.Group(); this.group.name = 'ground_life';
    scene.add(this.group);
    this.at = null; this.t = 0;
    const gt = grassTexture(), lt = leafTexture();
    this.mats = {
      grass: swaying(cutout(new THREE.MeshStandardMaterial({ map: gt, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.92, metalness: 0 })), 'grass', { sway: 0.07 }),
      stone: swaying(new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0, flatShading: true }), 'stone', { flat: true }),
      leaf: swaying(cutout(new THREE.MeshStandardMaterial({ map: lt, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 })), 'leaf', { flat: true }),
      flower: swaying(cutout(new THREE.MeshStandardMaterial({ map: flowerTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 })), 'flower', { sway: 0.09 }),
    };
    this.geos = {
      grass: tuftGeometry(),
      stone: new THREE.IcosahedronGeometry(0.5, 0).scale(1, 0.55, 0.8).translate(0, 0.12, 0),
      leaf: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.012, 0),
      flower: tuftGeometry(),
    };
    this.meshes = {}; this.max = {};
    this.setSettings(settings);
    // dust kicked up by feet
    this.puffs = []; const P = 90;
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P * 3), 3));
    pg.setAttribute('life', new THREE.BufferAttribute(new Float32Array(P * 2), 2));
    this.puffMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { tex: { value: puffTexture() }, col: { value: new THREE.Color(0.75, 0.62, 0.46) }, px: { value: 1 }, ...phoneUniforms() },
      vertexShader: /* glsl */ `attribute vec2 life; varying float vA; uniform float px;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          float age = life.x; vA = life.y > 0.0 ? (1.0 - age) * (1.0 - age) * smoothstep(0.0, 0.08, age) : 0.0;
          gl_PointSize = px * (60.0 + 210.0 * age) * life.y / max(-mv.z, 0.3); }`,
      fragmentShader: /* glsl */ `uniform sampler2D tex; uniform vec3 col; varying float vA;
        void main() { float a = texture2D(tex, gl_PointCoord).a * vA * 0.42; if (a < 0.004) discard; gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.puffPts = new THREE.Points(pg, this.puffMat); this.puffPts.frustumCulled = false; this.puffPts.name = 'foot_dust';
    this.puffPts.renderOrder = 5;
    scene.add(this.puffPts);
    for (let i = 0; i < P; i++) this.puffs.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 1, size: 0 });
    this.next = 0; this.stepT = 0;
  }

  // s.off (the phone's lite step): no tufts, stones or leaves at all (the dust of the feet stays)
  setSettings(s) {
    if (this.s && this.meshes.grass && this.s.radius === s.radius && this.s.cell === s.cell && !!this.s.off === !!s.off) return;
    this.s = s;
    this.group.visible = !s.off;
    if (s.off) this.counts = { grass: 0, stone: 0, leaf: 0, flower: 0 };
    const area = Math.PI * s.radius * s.radius / (s.cell * s.cell);
    const want = { grass: Math.ceil(area * 0.5) + 50, stone: Math.ceil(area * 0.2) + 20, leaf: Math.ceil(area * 0.25) + 20, flower: Math.ceil(area * 0.05) + 10 };
    for (const k of Object.keys(want)) {
      if (this.meshes[k]) { this.group.remove(this.meshes[k]); this.meshes[k].dispose(); }
      const im = new THREE.InstancedMesh(this.geos[k], this.mats[k], want[k]);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false;
      im.receiveShadow = true; im.castShadow = false; im.name = 'ground_life_' + k;
      im.setColorAt(0, new THREE.Color());
      this.group.add(im); this.meshes[k] = im; this.max[k] = want[k];
      this.mats[k].userData.uniforms.uRadius.value = s.radius;
    }
    this.at = null;
  }

  // The masks of the tiles near centre, made now (during the loading screen) and not in the first frames of play.
  prepare(world, centre) {
    const km = world.toWorldKm(centre), r = (this.s.radius + 60) / 1000;
    for (const e of world.tiles.values()) {
      if (km.x > e.tile.x - r && km.x < e.tile.x + 1 + r && km.y > e.tile.y - r && km.y < e.tile.y + 1 + r) tileMap(e);
    }
  }

  // the worn ground where he stands, in one go behind a loading screen (wear.js whole): the paths are there at the first look
  whole(world, centre, most) { return wear.whole(world, centre, most); }

  // the same in pieces with a break between them (pause: async), for streaming after the title
  async prepareAsync(world, centre, pause) {
    const km = world.toWorldKm(centre), r = (this.s.radius + 60) / 1000;
    for (const e of [...world.tiles.values()]) {
      if (km.x > e.tile.x - r && km.x < e.tile.x + 1 + r && km.y > e.tile.y - r && km.y < e.tile.y + 1 + r) await tileMapAsync(e, pause);
    }
  }

  // world: the World; centre: walker position (three.js, relative to the floating origin)
  update(dt, world, centre, camera) {
    this.t += dt;
    for (const m of Object.values(this.mats)) m.userData.uniforms.uTime.value = this.t;
    this.puffMat.uniforms.px.value = (camera && camera.userData.pxScale) || 1;
    this.updatePuffs(dt); wear.update(world, centre, dt, this.busy, this.dark); world.wear = wear; this.soil(world, centre);
    if (this.s.off) return;
    if (this.at && this.at.distanceTo(centre) < this.s.radius * 0.12 && this.floorsSeen === floorsAt && this.originSeen === `${world.origin.x},${world.origin.y}` && this.wearSeen === wear.stats.made) return;
    this.at = centre.clone(); this.wearSeen = wear.stats.made; this.floorsSeen = floorsAt; this.originSeen = `${world.origin.x},${world.origin.y}`;
    this.place(world, centre);
  }

  // the ground's colour under him, twice a second
  soil(world, centre) {
    if (this.t < (this.soilT || 0)) return; this.soilT = this.t + 0.5; const km = world.toWorldKm(centre), e = world.tileAt(km.x, km.y), C = SOIL_AT.value;
    if (e) { if (!e.soil && e.ground) { e.soil = averageColour([].concat(e.ground.material)[0]); if (![].concat(e.ground.material)[0].map) e.soil.setRGB(0.17, 0.14, 0.085); } if (e.soil) C.copy(e.soil).multiplyScalar(0.85); return; }
    const c = world.land && world.land.terrain.chunks.get(Math.floor(km.x) + ',' + Math.floor(km.y)), D = c && c.data; if (!D || !D.col) return;
    // (the mean of the ground 30 m round him where grass can stand, not the road he walks on: the feet of every tuft in the wood were as pale as the road)
    const n = D.segs, r = Math.max(1, Math.round(0.03 * n)), i0 = Math.round((km.x - c.x) * n), j0 = Math.round((km.y - c.y) * n); let w = 0, a = 0, b = 0, d = 0;
    for (let j = Math.max(0, j0 - r); j <= Math.min(n, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(n, i0 + r); i++) { const k = j * (n + 1) + i, q = Math.max(0, 1 - D.aux[k * 4 + 2] / 90); w += q; const T = D.grass, t = k * 4, v = T ? T[t + 3] / 300 : 0, m = (o) => D.col[k * 3 + o] * (T ? 1 - v + v * T[t + o] / 127.5 : 1) * q; a += m(0); b += m(1); d += m(2); }          // (with the region's grass on it: on red earth every tuft had an orange foot)
    if (w > 0.5) C.setRGB(a / w * 0.85, b / w * 0.85, d / w * 0.85);
  }
  place(world, centre) {
    const s = this.s, R = s.radius, C = s.cell;
    const ox = world.origin.x * 1000, oz = -world.origin.y * 1000;        // scene -> absolute metres (x east, z = -north)
    const cx = centre.x + ox, cz = centre.z + oz;
    const counts = { grass: 0, stone: 0, leaf: 0, flower: 0 };
    const paintAt = world.dress && world.dress.paintAt;        // worn paths and the clay ring of a dressed place
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color(), tilt = new THREE.Quaternion(), ax = new THREE.Vector3();
    const i0 = Math.floor((cx - R) / C), i1 = Math.floor((cx + R) / C), j0 = Math.floor((cz - R) / C), j1 = Math.floor((cz + R) / C);
    let tile = null, tm = null;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const h0 = hash(i, j, 1), h1 = hash(i, j, 2), h2 = hash(i, j, 3), h3 = hash(i, j, 4);
      const ax_ = (i + h0) * C, az_ = (j + h1) * C;                       // absolute metres
      const dx = ax_ - cx, dz = az_ - cz; if (dx * dx + dz * dz > R * R) continue;
      const xKm = ax_ / 1000, yKm = -az_ / 1000;
      if (!tile || xKm < tile.tile.x || xKm >= tile.tile.x + 1 || yKm < tile.tile.y || yKm >= tile.tile.y + 1) {
        tile = world.tileAt(xKm, yKm); tm = tile ? (tile.groundLife || (this.lazy ? null : tileMap(tile))) : null;   // lazy: not made here while streaming (prepareAsync makes them)
      }
      if (!tm) continue;
      const lx = ax_ - tile.tile.x * 1000, ly = -az_ - tile.tile.y * 1000;       // tile-local metres east / north
      const mx = Math.floor(lx), my = Math.floor(ly);
      const mk = tm.mask[Math.min(tm.N - 1, Math.max(0, my)) * tm.N + Math.min(tm.N - 1, Math.max(0, mx))];
      if (mk === 2) continue;
      const gy = heightIn(tm, lx, ly); if (gy === null) continue;
      if (gy < 0.75) continue;                                           // river bed and water
      p.set(ax_ - ox, gy - 0.03, az_ - oz);
      // under a tree crown: leaves; elsewhere mostly grass, some stones
      let underTree = false;
      for (const t of tm.trees) { if ((t.x - lx) ** 2 + (t.y - ly) ** 2 < t.r * t.r) { underTree = true; break; } }
      let thin = mk === 1 ? 0.35 : mk === 3 ? 0.07 : 1;
      thin *= Math.max(0, 1 - 1.3 * wear.wornAt(ax_, -az_));
      const pt = paintAt ? paintAt(ax_, -az_) : null;
      if (pt) thin *= Math.max(0, 1 - 1.5 * Math.max(pt[0], pt[2]));
      const r = h2;
      // grass grows in patches: thick in some places, bare in others, a few lone tufts everywhere
      const patch = noise(ax_, az_, 7, 9) * 0.75 + noise(ax_, az_, 2.3, 11) * 0.25;
      const dens = (0.06 + 0.7 * Math.max(0, (patch - 0.42) / 0.58)) * thin;
      if (r < dens && !underTree && patch > 0.55 && h3 > 0.9 && thin > 0.5) {
        // a few wild flowers in the thick patches
        if (counts.flower >= this.max.flower) continue;
        q.setFromAxisAngle(up, h1 * 6.283);
        const k = 0.22 + 0.16 * h0; sc.set(k * 1.2, k, k * 1.2);
        this.meshes.flower.setMatrixAt(counts.flower, m4.compose(p, q, sc));
        col.setRGB(0.9 + 0.1 * h1, 0.9 + 0.1 * h2, 0.9 + 0.1 * h0);
        this.meshes.flower.setColorAt(counts.flower++, col);
      } else if (r < dens && !underTree || r < 0.12 && underTree) {
        if (counts.grass >= this.max.grass) continue;
        const kind = h3 * 0.7 + (1 - patch) * 0.3;                        // dry / olive green / small weed
        const big = (kind < 0.62 ? 0.3 + 0.28 * h0 : kind < 0.9 ? 0.24 + 0.2 * h1 : 0.14 + 0.12 * h0) * (0.7 + 0.6 * patch);
        q.setFromAxisAngle(up, h1 * 6.283);
        ax.set(h0 - 0.5, 0, h3 - 0.5).normalize(); tilt.setFromAxisAngle(ax, (h2 - 0.3) * 0.25); q.premultiply(tilt);
        sc.set(big * (1.1 + 0.6 * h3), big * (0.85 + 0.5 * h1), big * (1.1 + 0.6 * h3));
        this.meshes.grass.setMatrixAt(counts.grass, m4.compose(p, q, sc));
        if (kind < 0.62) col.setRGB(0.80 + 0.1 * h0, 0.68 + 0.08 * h1, 0.44 + 0.08 * h2);       // dry straw
        else if (kind < 0.9) col.setRGB(0.52 + 0.1 * h0, 0.56 + 0.08 * h1, 0.30 + 0.05 * h2);  // olive
        else col.setRGB(0.42 + 0.12 * h1, 0.5 + 0.1 * h0, 0.24);                               // weed
        col.multiplyScalar(0.78);
        this.meshes.grass.setColorAt(counts.grass++, col);
      } else if (underTree && r < 0.75 || !underTree && r > 0.965) {
        if (counts.leaf >= this.max.leaf) continue;
        q.setFromAxisAngle(up, h0 * 6.283); ax.set(h1 - 0.5, 0, h0 - 0.5).normalize(); tilt.setFromAxisAngle(ax, (h3 - 0.5) * 0.5); q.premultiply(tilt);
        const k = 0.07 + 0.06 * h3; sc.set(k, k, k * 1.5);
        p.y += 0.01;
        this.meshes.leaf.setMatrixAt(counts.leaf, m4.compose(p, q, sc));
        col.setRGB(0.45 + 0.25 * h1, 0.32 + 0.12 * h3, 0.14 + 0.06 * h0).multiplyScalar(0.7);
        if (h2 > 0.9) col.setRGB(0.3, 0.32, 0.12);
        this.meshes.leaf.setColorAt(counts.leaf++, col);
      } else if (r > 0.86 && r < 0.965) {
        if (counts.stone >= this.max.stone) continue;
        q.setFromAxisAngle(up, h3 * 6.283); ax.set(h0 - 0.5, 0.2, h1 - 0.5).normalize(); tilt.setFromAxisAngle(ax, h2 * 0.6); q.premultiply(tilt);
        const k = h0 < 0.85 ? 0.035 + 0.06 * h1 : 0.12 + 0.12 * h3; sc.set(k, k, k);
        this.meshes.stone.setMatrixAt(counts.stone, m4.compose(p, q, sc));
        const g = 0.2 + 0.12 * h3; col.setRGB(g * 1.05, g * 0.95, g * 0.82);
        this.meshes.stone.setColorAt(counts.stone++, col);
      }
    }
    for (const k of Object.keys(counts)) {
      const im = this.meshes[k]; im.count = counts[k];
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    this.counts = counts;
  }

  // ------------------------------------------------------------ dust kicked up by feet
  // pos: feet (scene), speed: m/s
  feet(dt, pos, speed) {
    if (speed < 2.6) return;
    this.stepT -= dt * (1.4 + speed * 0.35);
    if (this.stepT > 0) return;
    this.stepT = 1;
    const n = speed > 5 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const pf = this.puffs[this.next]; this.next = (this.next + 1) % this.puffs.length;
      pf.p.set(pos.x + (Math.random() - 0.5) * 0.35, pos.y + 0.08, pos.z + (Math.random() - 0.5) * 0.35);
      pf.v.set((Math.random() - 0.5) * 0.5, 0.25 + Math.random() * 0.3, (Math.random() - 0.5) * 0.5);
      pf.age = 0; pf.size = (0.6 + Math.random() * 0.6) * Math.min(1.5, speed / 4); pf.life = 1.3 + Math.random() * 0.8;
    }
  }
  updatePuffs(dt) {
    // nothing in the air (most of the time): no work and no upload
    if (!this.puffs.some((pf) => pf.age < 1)) { if (this.puffsIdle) { this.puffPts.visible = false; return; } this.puffsIdle = true; } else { this.puffsIdle = false; this.puffPts.visible = true; }
    const pa = this.puffPts.geometry.attributes.position, la = this.puffPts.geometry.attributes.life;
    this.puffs.forEach((pf, i) => {
      if (pf.age < 1) { pf.age = Math.min(1, pf.age + dt / pf.life); pf.p.addScaledVector(pf.v, dt); pf.v.multiplyScalar(1 - dt * 1.2); }
      pa.setXYZ(i, pf.p.x, pf.p.y, pf.p.z); la.setXY(i, pf.age, pf.age < 1 ? pf.size : 0);
    });
    pa.needsUpdate = la.needsUpdate = true;
  }
  // the wind's gust (src/game/guide.js): o, dir scene x/z (dir a unit vector), front m, strength 0..1 (0: at rest)
  gust(ox, oz, dx, dz, front, k) {
    for (const key of ['grass', 'flower']) { const u = this.mats[key].userData.uniforms; u.uGust.value.set(dx, dz, k, front); u.uGustO.value.set(ox, oz); }
  }
  // a puff of dust blown by the gust: pos and velocity in scene metres
  blow(pos, vel, size = 1, life = 1.6) {
    const pf = this.puffs[this.next]; this.next = (this.next + 1) % this.puffs.length;
    pf.p.copy(pos); pf.v.copy(vel); pf.age = 0; pf.size = size; pf.life = life;
  }
  setDustColour(c) { this.puffMat.uniforms.col.value.copy(c); }
  shift(d) { for (const pf of this.puffs) pf.p.add(d); this.at = null; }
}
