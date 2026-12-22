// Detail on the ground of every tile, so a wide field is not one flat colour:
//   - the photo texture of a PBR ground layer is sampled twice (at another scale and turn) and the two are blended by
//     a slow noise, so its few-metre repeat does not show as a pattern
//   - slow noise over tens of metres makes lighter dusty and darker or redder patches, and some damp darker spots
//   - a painted map of one place (the school of arms, src/school.js) adds footpaths, worn and damp patches and the
//     packed clay of the wrestling ring; on the grass layer it also takes the grass away there
// Positions are absolute metres (east, north), so the pattern stays put when the floating origin moves.
import * as THREE from 'three';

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
GROUND_U.uNoise = { value: fbmTexture(256, [4, 16, 24, 8], 4, 77) };

// the full detail (photo layers read twice for colour and relief, two noise scales) above the low tier; low (and phone) reads
// each photo once and the noise once, on the base layer only (the layers blended over it get the painted place only);
// min (the phone tier's low step, quality.js PHONE_STEPS): no relief (normal and roughness maps), and the layers blended over the
// base get nothing (the grass layer still gives way to the painted paths)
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

const NOISE = /* glsl */ `
uniform vec2 uOrigin;
uniform sampler2D uPaint;
uniform vec4 uPaintBox;
uniform sampler2D uNoise;
varying vec2 vGAbs;
vec3 gPaint() {
  if (uPaintBox.z <= 0.0) return vec3(0.0);
  vec2 q = (vGAbs - uPaintBox.xy) / uPaintBox.zw;
  if (q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0) return vec3(0.0);
  return texture2D(uPaint, q).rgb;
}`;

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
      .replace('#include <common>', '#include <common>\nuniform vec2 uOrigin;\nvarying vec2 vGAbs;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ vec4 gw = modelMatrix * vec4(transformed, 1.0); vGAbs = vec2(gw.x, -gw.z) + uOrigin; }');
    let fs = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE);
    // the painted place: damp darker, worn paths paler with less colour, the packed clay of the ring red-brown and
    // smooth; the grass layer gives way to the paths and the ring
    const paint = `diffuseColor.rgb *= 1.0 - 0.34 * pt.g;
        float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(1.16, 1.0, 0.84) * 1.16, pt.r * 0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 0.86, 0.7) * 0.85, pt.b);
        ${layer === 'grass' ? 'diffuseColor.a *= 1.0 - max(pt.r, pt.b);' : ''}`;
    if (GROUND_Q.min && layer === 'over') { sh.fragmentShader = fs.replace('#include <roughnessmap_fragment>', matte); return; }
    if (!full && layer !== 'base') {          // low: the layers blended over the base get the slow patches and the painted place only
      sh.fragmentShader = fs.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 pt = gPaint(); vec4 nA = texture2D(uNoise, vGAbs / 240.0);
        diffuseColor.rgb *= mix(0.8, 1.12, nA.r * 0.6 + nA.a * 0.4) * mix(vec3(0.97, 1.0, 1.04), vec3(1.05, 0.98, 0.92), smoothstep(0.3, 0.75, nA.a));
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
        float n1 = nA.a, n2 = nA.r, n3 = nB.r;
        // lighter dust and darker earth over tens of metres, a little speckle at a few metres
        diffuseColor.rgb *= mix(0.74, 1.16, n2 * 0.6 + n1 * 0.4) * mix(0.9, 1.06, n3);
        // redder earth in some places, greyer in others
        diffuseColor.rgb *= mix(vec3(0.96, 1.0, 1.05), vec3(1.07, 0.98, 0.9), smoothstep(0.3, 0.75, n1));
        // dry grass cover in patches: olive and straw tints over the bare earth (not on the painted paths)
        float gp = nA.g * 0.65 + nB.g * 0.35;
        float grassy = smoothstep(0.45, 0.7, gp) * (1.0 - max(pt.r, pt.b));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(0.86, 0.98, 0.5), vec3(1.12, 1.04, 0.62), n3), grassy * 0.7);
        // damp darker spots
        diffuseColor.rgb *= 1.0 - 0.2 * smoothstep(0.7, 0.88, nA.b);
        // the fine grain of dry earth (a few decimetres: clods, crumbs, small pale stones), which the soft ground
        // photos lack; it fades into their average with distance through the mipmaps
        vec4 nC = texture2D(uNoise, vGAbs / 6.3 + vec2(0.71, 0.13));
        diffuseColor.rgb *= mix(0.8, 1.12, nC.b * 0.55 + nC.g * 0.45) * mix(0.86, 1.1, nC.r * 0.6 + nC.a * 0.4);
        float pebble = smoothstep(0.86, 0.9, nC.b) * (1.0 - grassy) * (1.0 - pt.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))) * vec3(1.1, 1.05, 1.0) * 1.15, pebble * 0.45);
        // sun-baked dust is a little greyer than the photos
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), diffuseColor.rgb, 0.94);
        ${paint}
      }`);
    fs = fs.replace('#include <roughnessmap_fragment>', matte);
    sh.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => (ownKey ? ownKey() : '') + `|ground-${layer}-${retile ? 1 : 0}-${GROUND_Q.full ? 1 : 0}${GROUND_Q.min ? 'm' : ''}`;
  mat.needsUpdate = true;
  relief(mat);
  MATS.add(mat); mat.addEventListener('dispose', () => MATS.delete(mat));
  return mat;
}
