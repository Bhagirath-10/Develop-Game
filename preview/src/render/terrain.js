// Detail on the ground of every tile, so a wide field is not one flat colour:
//   - the photo texture of a PBR ground layer is sampled twice (at another scale and turn) and the two are blended by
//     a slow noise, so its few-metre repeat does not show as a pattern
//   - slow noise over tens of metres makes lighter dusty and darker or redder patches, and some damp darker spots
//   - a painted map of one place (the school of arms, src/school.js) adds footpaths, worn and damp patches and the
//     packed clay of the wrestling ring; on the grass layer it also takes the grass away there
//   - what is worn everywhere else (wear.js): footpaths, cart ruts, bare earth round houses, leaves at the foot of trees and walls
//   - near the camera its small unevenness catches a low sun (made from the grain, no picture of its own)
// Positions are absolute metres (east, north), so the pattern stays put when the floating origin moves.
import * as THREE from 'three';
import { WEAR_U } from './wear.js';

// shared by every ground material: the floating origin and the painted map
export const GROUND_U = {
  uOrigin: { value: new THREE.Vector2() },           // floating origin in metres (east, north)
  uPaint: { value: null },                            // painted map (r worn path, g damp, b packed clay)
  uPaintBox: { value: new THREE.Vector4(0, 0, 0, 0) },   // east, north of its south-west corner, size east, size north (m)
};
export function setGroundOrigin(xKm, yKm) { GROUND_U.uOrigin.value.set(xKm * 1000, yKm * 1000); }

// one small black texture so the sampler is always bound
const BLACK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); BLACK.needsUpdate = true;
GROUND_U.uPaint.value = BLACK;

// The painted map: a canvas over a box of the world. box = [east0, north0, sizeEast, sizeNorth] in metres.
export function setGroundPaint(canvas, box) {
  const old = GROUND_U.uPaint.value; if (old && old !== BLACK) old.dispose();      // (a tile loaded again: the old picture let go)
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4;
  GROUND_U.uPaint.value = t; GROUND_U.uPaintBox.value.set(box[0], box[1], box[2], box[3]);
}

// Tileable value noise, a few octaves, made once on the CPU: four channels of different sizes (base cells across the
// picture per channel), each stretched to the full 0..1.  Reading it is much cheaper than noise in the shader.
export function fbmTexture(N = 256, cells = [4, 4, 4, 4], octaves = 5, seed = 1234) {
  const px = new Uint8Array(N * N * 4);
  for (let ch = 0; ch < 4; ch++) {
    const out = new Float32Array(N * N); let amp = 1;
    for (let o = 0; o < octaves; o++) {
      const G = cells[ch] << o, g = new Float32Array(G * G);
      let s = seed + ch * 1009 + o * 77; for (let i = 0; i < G * G; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = (x / N) * G, fy = (y / N) * G, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
        const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
        const a = g[j * G + i], b = g[j * G + (i + 1) % G], c = g[((j + 1) % G) * G + i], d = g[((j + 1) % G) * G + (i + 1) % G];
        out[y * N + x] += amp * ((a * (1 - su) + b * su) * (1 - sv) + (c * (1 - su) + d * su) * sv);
      }
      amp *= 0.5;
    }
    let lo = Infinity, hi = -Infinity; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < N * N; i++) px[i * 4 + ch] = Math.round(((out[i] - lo) / (hi - lo || 1)) * 255);
  }
  const t = new THREE.DataTexture(px, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
// over 240 m: r ~60 m patches, g ~15 m, b ~10 m, a ~30 m (read again over 31 m for the small speckle)
Object.assign(GROUND_U, WEAR_U);
GROUND_U.uNoise = { value: fbmTexture(256, [4, 16, 24, 8], 4, 77) };

// the full detail (photo layers read twice for colour and relief, two noise scales) above the low tier; low (and phone) reads
// each photo once and the noise once, on the base layer only (the layers blended over it get the painted place only);
// min (the phone tier's low step, quality.js PHONE_STEPS): no relief (normal and roughness maps), and the layers blended over the
// base get the slow patches and a river's sand only (the grass layer still gives way to the painted paths, a town's earth is worn)
const GROUND_Q = { full: true, min: false }, MATS = new Set();
export function setGroundTier(name, min = false) {
  const full = name !== 'low' && name !== 'phone';
  min = !!min && !full;
  if (full === GROUND_Q.full && min === GROUND_Q.min) return;
  GROUND_Q.full = full; GROUND_Q.min = min;
  for (const m of MATS) { relief(m); m.needsUpdate = true; }      // made again for the new tier
}
// (and no roughness picture: the ground is kept matte, roughness 0.97 or more, whatever the picture says)
function relief(m) {
  for (const k of ['normalMap', 'roughnessMap']) {
    const kept = k + '0';
    if (GROUND_Q.min) { if (m[k]) { m.userData[kept] = m[k]; m[k] = null; } }
    else if (m.userData[kept]) { m[k] = m.userData[kept]; delete m.userData[kept]; }
  }
}

// The colour of the earth in large soft patches (dry and pale, sandy, damp, reddish), as a factor on what the ground is there; the plants'
// feet take the same (groundlife.js).  a: the noise over 240 m, b: over 67 m, turned: the two never come together the same way twice
export const SOIL = /* glsl */ `
vec3 gSoil(vec4 a, vec4 b) {
  float dry = smoothstep(0.42, 0.66, a.r * 0.55 + b.g * 0.45), damp = smoothstep(0.52, 0.78, a.b * 0.5 + b.r * 0.5) * (1.0 - 0.7 * dry), red = smoothstep(0.48, 0.72, a.a * 0.6 + b.a * 0.4);
  vec3 c = mix(vec3(0.82, 0.83, 0.82), vec3(1.36, 1.28, 1.1), dry);
  c *= mix(vec3(1.0), vec3(0.66, 0.65, 0.63), damp) * mix(0.88, 1.12, b.g * 0.5 + b.b * 0.5);
  return c * mix(vec3(0.97, 1.0, 1.04), vec3(1.14, 0.95, 0.8), red);
}
const float WATER_LINE = 0.65;          // (the rivers' surface: land/spec.js WATER_Y)
// the bank of a river: pale sand down to the water.  x: how much sand, y: soaked dark at the water's edge; both lines uneven
vec2 gBank(float h, vec4 nS) { float up = h - WATER_LINE + (nS.r - 0.5) * 1.1 + (nS.g - 0.5) * 0.5; return vec2(1.0 - smoothstep(0.7, 2.2, up), 1.0 - smoothstep(0.1, 0.55, up)); }
vec3 gSand(vec3 c, float bank) { return mix(c, dot(c, vec3(0.3, 0.55, 0.15)) * vec3(1.62, 1.4, 1.02), bank * 0.75); }
const mat2 G_TURN = mat2(0.788, -0.616, 0.616, 0.788);`;

const NOISE = /* glsl */ `
uniform vec2 uOrigin;
uniform sampler2D uPaint;
uniform vec4 uPaintBox;
uniform sampler2D uNoise;
uniform sampler2D uWear;
uniform vec3 uWearBox;
uniform float uWearK;
varying vec2 vGAbs;
varying float vGH;
float gBump = 0.0, gBumpK = 0.0;
vec3 gPaint() {
  if (uPaintBox.z <= 0.0) return vec3(0.0);
  vec2 q = (vGAbs - uPaintBox.xy) / uPaintBox.zw;
  if (q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0) return vec3(0.0);
  return texture2D(uPaint, q).rgb;
}
// worn hard, trodden, litter (wear.js); gone 74 m from the camera, before the picture ends
// (gWearHere: how much of the picture is seen here; a town's street is bare earth where there is none, or not yet)
float gWearHere = 0.0;
vec4 gWear(float far) {
  gWearHere = 0.0; if (uWearBox.z <= 0.0 || far > 74.0) return vec4(0.0);
  vec2 q = (vGAbs - uWearBox.xy) / uWearBox.z;
  if (q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0) return vec4(0.0);
  vec2 e = min(q, 1.0 - q) * uWearBox.z; gWearHere = uWearK * (1.0 - smoothstep(50.0, 74.0, far)) * smoothstep(0.0, 10.0, min(e.x, e.y));
  return texture2D(uWear, q) * gWearHere;
}
${SOIL}`;

export function addGroundDetail(mat, opts = {}) {
  if (new URLSearchParams(location.search).get('gdetail') === '0') return mat;   // ?gdetail=0: the photos alone
  const own = Object.prototype.hasOwnProperty.call(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null;
  const ownKey = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey : null;
  const layer = opts.layer || 'base', retile = !!opts.retile;
  mat.onBeforeCompile = (sh, r) => {
    if (own) own(sh, r);
    const full = GROUND_Q.full;
    // dry dust is matte: the smoother spots of the photos shone as pale blotches against a low sun
    const matte = '#include <roughnessmap_fragment>\n      roughnessFactor = max(roughnessFactor, 0.97);';
    Object.assign(sh.uniforms, GROUND_U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uOrigin;\nvarying vec2 vGAbs;\nvarying float vGH;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ vec4 gw = modelMatrix * vec4(transformed, 1.0); vGAbs = vec2(gw.x, -gw.z) + uOrigin; vGH = gw.y; }');
    let fs = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + (opts.grass ? 'varying vec4 vGrass;\n' : '') + NOISE);
    // the painted place: damp darker, worn paths paler with less colour, the packed clay of the ring red-brown and
    // smooth; the grass layer gives way to the paths and the ring
    const paint = `diffuseColor.rgb *= 1.0 - 0.34 * pt.g;
        float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(1.16, 1.0, 0.84) * 1.16, pt.r * 0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 0.86, 0.7) * 0.85, pt.b);
        ${layer === 'grass' ? 'diffuseColor.a *= (1.0 - max(max(pt.r, pt.b), max(wr.r, 0.94 * smoothstep(0.15, 0.8, wr.g)))) * smoothstep(1.0, 2.4, vGH - WATER_LINE);' : ''}`;
    // the photos laid over the base (a town's earth, silt, mud, leaves): on the light steps they know the wheel tracks, the trodden places, the damp
    // round a well and the dirt at the foot of a wall too, and have the base's grain (one read of the wear, one of the grain): else a tile's border shows
    const town = layer === 'town', worn = full || layer === 'grass' ? '' : `{ float far = length(vViewPosition); vec4 wr = gWear(far), nC = mix(texture2D(uNoise, vGAbs / 6.3 + vec2(0.71, 0.13)), vec4(0.5), smoothstep(18.0, 80.0, far) * 0.75);${town ? ' wr.g = max(wr.g, 1.0 - gWearHere);' : ''}
        nC = mix(nC, vec4(0.5), bk.x * (0.5 + 0.5 * smoothstep(5.0, 17.0, far)));
        wr.r = smoothstep(0.12, 0.7, wr.r + (nC.g - 0.5) * 0.35 * step(0.02, wr.r)); wr.g = smoothstep(0.1, 0.85, wr.g + (nS.g - 0.5) * 0.5 * step(0.02, wr.g));
        ${town ? '' : 'diffuseColor.rgb *= mix(0.93, 1.05, nA.g); diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.82, 0.96, 0.5), vec3(1.1, 1.03, 0.62), nA.g), smoothstep(0.43, 0.62, (nA.g + nA.b) * 0.5) * (1.0 - max(wr.r, wr.g)) * (1.0 - bk.x) * 0.75);'}
        float gl = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(mix(${town ? '0.86, 1.1' : '0.78, 1.14'}, nC.b * 0.55 + nC.g * 0.45)${town ? '' : ' * mix(0.85, 1.11, nC.r * 0.6 + nC.a * 0.4)'}), 1.0 - 0.6 * max(max(wr.r, wr.g * 0.5), bk.x));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(gl) * ${town ? 'mix(vec3(1.36, 1.1, 0.8), vec3(1.78, 1.46, 1.06), wr.r), max(wr.g * 0.25, wr.r * 0.85)' : 'vec3(1.32, 1.03, 0.7) * mix(1.12, 1.34, wr.r), max(wr.g * 0.6, wr.r * 0.88)'});
        diffuseColor.rgb *= (1.0 - 0.3 * wr.b * (1.0 - wr.r * 0.6)) * (1.0 - 0.42 * smoothstep(0.62, 0.92, wr.b)) * (1.0 - 0.36 * smoothstep(0.15, 0.7, wr.a + (nC.a - 0.5) * 0.4 * step(0.02, wr.a)));
        diffuseColor.rgb = mix(diffuseColor.rgb, gl * mix(vec3(1.25, 0.86, 0.5), vec3(1.7, 1.2, 0.66), nC.r), wr.b * smoothstep(0.4, 0.7, nC.a + 0.15 * wr.b) * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.98, 0.52), smoothstep(0.35, 0.7, wr.b) * smoothstep(0.55, 0.66, nC.r) * 0.7); }`;
    if (GROUND_Q.min && (layer === 'over' || layer === 'town')) { fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
      { vec4 nA = texture2D(uNoise, vGAbs / 240.0), nS = nA.brag; vec2 bk = gBank(vGH, nS); diffuseColor.rgb = gSand(diffuseColor.rgb * gSoil(nA, nS), bk.x) * (1.0 - 0.42 * bk.y);          // (the same patches and the same sand as the base has: else a tile's border shows)
        ${worn} }`); sh.fragmentShader = fs.replace('#include <roughnessmap_fragment>', matte); return; }
    if (!full && layer !== 'base') {          // low: the layers blended over the base get the slow patches and the painted place only
      sh.fragmentShader = fs.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 pt = gPaint(); vec4 nA = texture2D(uNoise, vGAbs / 240.0), nS = texture2D(uNoise, G_TURN * vGAbs / 67.0); vec4 wr = gWear(length(vViewPosition)); wr.r = smoothstep(0.12, 0.7, wr.r);
        diffuseColor.rgb *= gSoil(nA, nS); vec2 bk = gBank(vGH, nS); diffuseColor.rgb = gSand(diffuseColor.rgb, bk.x) * (1.0 - 0.42 * bk.y);
        ${worn}
        ${paint} }`).replace('#include <roughnessmap_fragment>', matte);
      return;
    }
    // the noise is read once at the start of the fragment: nA over 240 m, nB over 31 m (low: nA again, one read less)
    fs = fs.replace('#include <map_fragment>', `vec4 nA = texture2D(uNoise, vGAbs / 240.0), nB = ${full ? 'texture2D(uNoise, vGAbs / 31.0 + 0.37)' : 'nA.gbar'};
      float gMix = smoothstep(0.3, 0.7, nA.g) * 0.75;
      ${retile && full ? `#ifdef USE_MAP
        // the photo sampled a second time, larger and turned, blended in by a slow noise (no visible repeat)
        diffuseColor *= mix(texture2D(map, vMapUv), texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.47 + vec2(0.31, 0.67)), gMix);
        #endif` : '#include <map_fragment>'}`);
    if (retile && full) {
      fs = fs.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
        `vec3 mapN = mix(texture2D( normalMap, vNormalMapUv ).xyz, texture2D( normalMap, mat2(0.8, -0.6, 0.6, 0.8) * vNormalMapUv * 0.47 + vec2(0.31, 0.67) ).xyz, gMix) * 2.0 - 1.0;`);
    }
    fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 pt = gPaint();
        float n1 = nA.a, n3 = nB.r, far = length(vViewPosition);
        vec4 nS = ${GROUND_Q.min ? 'nA.brag' : 'texture2D(uNoise, G_TURN * vGAbs / 67.0)'};
        // the fine grain of dry earth (a few decimetres: clods, crumbs, small pale stones), which the soft ground photos lack; read at two
        // sizes and turns, now this one now that one (one alone showed the same specks every 6 m), and gone into its mean with distance
        vec4 nC = texture2D(uNoise, vGAbs / 6.3 + vec2(0.71, 0.13));
        ${GROUND_Q.min ? '' : 'nC = mix(nC, texture2D(uNoise, G_TURN * vGAbs / 9.1 + vec2(0.17, 0.59)), smoothstep(0.35, 0.65, nS.b));'}
        nC = mix(nC, vec4(0.5), smoothstep(18.0, 80.0, far) * 0.75);
        // where it is worn; its edge is uneven, as the grain is
        vec4 wr = gWear(far); ${layer === 'town' ? 'wr.g = max(wr.g, 1.0 - gWearHere); ' : ''}wr.r = smoothstep(0.12, 0.7, wr.r + (nC.g - 0.5) * 0.35 * step(0.02, wr.r)); wr.g = smoothstep(0.1, 0.85, wr.g + (nS.g - 0.5) * 0.5 * step(0.02, wr.g));
        float bare = max(max(pt.r, pt.b), max(wr.r, wr.g));
        diffuseColor.rgb *= gSoil(nA, nS) * mix(0.93, 1.05, n3);
        // dry grass cover in patches: olive and straw tints over the bare earth (not where it is worn)
        float gp = nA.g * 0.5 + nS.r * 0.25 + nB.g * 0.25;
        // the bank of a river: pale sand down to the water, with a few small stones; it ends in a dark wet edge, uneven
        vec2 bk = gBank(vGH, nS); float bank = bk.x, soaked = bk.y; diffuseColor.rgb = gSand(diffuseColor.rgb, bank);
        // (sand is even: half the grain of the earth, and none from 17 m on, where it ran into streaks)
        nC = mix(nC, vec4(0.5), bank * (0.5 + 0.5 * smoothstep(5.0, 17.0, far)));
        // (at the foot of walls and in corners, where nobody treads, some weeds come up)
        float weed = smoothstep(0.35, 0.7, wr.b) * smoothstep(0.5, 0.62, nS.a * 0.5 + nC.r * 0.5);
        float grassy = max(smoothstep(0.43, 0.62, gp${opts.grass ? ' + (vGrass.a - 0.5) * 0.42' : ''}) * (1.0 - bare) * (1.0 - bank), weed * 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${opts.grass ? 'vGrass.rgb * 2.0 * mix(vec3(0.86, 0.96, 0.9), vec3(1.14, 1.04, 1.1), n3)' : 'mix(vec3(0.82, 0.96, 0.5), vec3(1.1, 1.03, 0.62), n3)'}, grassy * ${opts.grass ? '0.85' : '0.75'});
        float clods = nC.b * 0.55 + nC.g * 0.45, crumb = nC.r * 0.6 + nC.a * 0.4;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(mix(0.78, 1.14, clods) * mix(0.85, 1.11, crumb)), 1.0 - 0.6 * max(max(wr.r, wr.g * 0.5), bank));
        float pebble = smoothstep(mix(0.84, 0.66, bank), mix(0.9, 0.7, bank), nC.b) * (1.0 - grassy) * (1.0 - pt.b) * (1.0 - wr.r);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))) * vec3(1.1, 1.05, 1.0) * 1.2, pebble * 0.5);
        // trodden earth: paler, greyer, its grain pressed flat; a path more so.  Under trees and at the foot of walls: dark mould and dead leaves
        float gl = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(gl) * vec3(1.32, 1.03, 0.7) * mix(1.12, 1.34, wr.r), max(wr.g * 0.6, wr.r * 0.88));
        float leafy = wr.b * smoothstep(0.35, 0.65, nC.a * 0.6 + nS.g * 0.4 + 0.18 * wr.b);
        diffuseColor.rgb *= (1.0 - 0.3 * wr.b * (1.0 - wr.r * 0.6)) * (1.0 - 0.42 * smoothstep(0.62, 0.92, wr.b));          // (a soft dark line where a house meets the ground)
        diffuseColor.rgb *= (1.0 - 0.36 * smoothstep(0.15, 0.7, wr.a + (nC.a - 0.5) * 0.4 * step(0.02, wr.a))) * (1.0 - 0.42 * soaked);
        diffuseColor.rgb = mix(diffuseColor.rgb, gl * mix(vec3(1.25, 0.86, 0.5), vec3(1.7, 1.2, 0.66), crumb), leafy * 0.5);
        // sun-baked dust is a little greyer than the photos
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), diffuseColor.rgb, 0.94);
        // its height, for the light (below): clods and crumbs, a rut and a path a little lower
        gBump = (clods * 0.11 + crumb * 0.045 + nS.g * 0.12) * (1.0 - 0.6 * max(wr.r, wr.g * 0.5)) - 0.05 * wr.r; gBumpK = (1.0 - smoothstep(5.0, mix(26.0, 15.0, bank), far)) * (1.0 - 0.55 * bank);
        ${paint}
      }`);
    fs = fs.replace('#include <roughnessmap_fragment>', matte).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (gBumpK > 0.01) {          // (as three.js does a bump map: the surface tilted by the slope of gBump, a height in metres)
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), rx = cross(sy, normal), ry = cross(normal, sx); float det = dot(sx, rx);
        vec3 g = sign(det) * (clamp(dFdx(gBump), -0.05, 0.05) * rx + clamp(dFdy(gBump), -0.05, 0.05) * ry) * gBumpK;
        normal = normalize(abs(det) * normal - g * ${GROUND_Q.min ? '0.8' : '1.0'});
      }`);
    sh.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => (ownKey ? ownKey() : '') + `|ground-${layer}-${retile ? 1 : 0}-${GROUND_Q.full ? 1 : 0}${GROUND_Q.min ? 'm' : ''}`;
  mat.needsUpdate = true;
  relief(mat);
  MATS.add(mat); mat.addEventListener('dispose', () => MATS.delete(mat));
  return mat;
}

// The strips of the land's roads (land/roads.js: a colour and how much shows at each corner) as packed earth: the grain and the patches
// of the ground beside them, their edges eaten by it, ruts and dust instead of one flat beige band
export function roadLook(mat) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, GROUND_U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uOrigin;\nvarying vec2 vGAbs;\nvarying float vGH;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ vec4 gw = modelMatrix * vec4(transformed, 1.0); vGAbs = vec2(gw.x, -gw.z) + uOrigin; vGH = gw.y; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec4 nA = texture2D(uNoise, vGAbs / 240.0), nS = texture2D(uNoise, G_TURN * vGAbs / 67.0), nC = mix(texture2D(uNoise, vGAbs / 6.3 + vec2(0.71, 0.13)), vec4(0.5), smoothstep(18.0, 80.0, length(vViewPosition)) * 0.75);
        float a = diffuseColor.a, eat = nC.g * 0.6 + nS.g * 0.4 - 0.5;
        diffuseColor.a = a * smoothstep(0.0, 0.55, a + eat * 1.1 * (1.0 - a * a));
        diffuseColor.rgb *= mix(vec3(1.0), gSoil(nA, nS), 0.6) * mix(0.82, 1.14, nC.b * 0.5 + nC.a * 0.5) * mix(0.9, 1.08, nS.a);
      }`);
  };
  mat.customProgramCacheKey = () => 'land-road'; return mat;
}
