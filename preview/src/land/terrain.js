// The land's ground in the scene (src/land): square chunks of 1 km streamed round the hero, finer near him and
// coarser farther out (each with a skirt that hides the cracks between two kinds of detail), one low mesh of the
// whole drawn land beyond them (its squares under the chunks and the built tiles left out), and one sheet of water at
// the rivers' level that shows wherever the ground is lower (the rivers, the moats, the fords).  The built tiles keep
// their own ground: no chunk is drawn on a loaded tile's square, and the land next to it is blended into its edge.
// The meshes are made in the land worker (src/workers/land.worker.js) a few at a time; the walking height comes from
// the same numbers (heightAt), so the hero's feet are on the ground he sees.
import { housesOn, yardsGone } from './open_ground.js';
import { farShapes } from './far_shapes.js';
import * as THREE from 'three';
import WORKER_SRC from '../workers/land.worker.gen.txt';
import { DOMAIN, WATER_Y } from './spec.js';
import { buildChunk, buildTrees, chunkIndex, gridHeight, paintLand } from './build.js';
import { GROUND_U, addGroundDetail } from '../render/terrain.js';
import { photoTexture } from '../materials.js';
import { grain } from '../render/phone.js';
import { span } from '../render/perf.js';
import { onLook } from '../render/in_view.js';

const FAR_NEAR = 4, FAR_WIDE = 0.3, _v = new THREE.Vector3();      // squares; radians
export const FINE = 64;                       // squares a side of the chunk under the hero (15.6 m)

// ---------------------------------------------------------------- the worker (or the same work here)
export class LandWorker {
  constructor(fn, regions, locs) {
    this.fn = fn; this.jobs = new Map(); this.next = 1; this.w = null; this.side = null; this.sideJobs = 0;
    try {
      this.url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
      this.w = new Worker(this.url);
      this.w.onmessage = ({ data }) => this.answer(data);
      this.w.onerror = () => { this.fail(); };
      this.w.postMessage({ type: 'init', regions, locs });
    } catch { this.w = null; }
  }
  fail() { const w = this.w; this.w = null; if (w) try { w.terminate(); } catch { /* gone */ } for (const [id, j] of this.jobs) { this.jobs.delete(id); j({ error: 'worker' }); } }
  answer(data) { const j = this.jobs.get(data.id); if (j) { this.jobs.delete(data.id); j(data); } }
  // which houses give way (open_ground.js) does not wait behind the pieces of the land, seconds of work after a jump: a
  // worker of its own, there only while it is asked
  beside(msg) {
    return new Promise((ok) => {
      const w = this.side || (this.side = new Worker(this.url)), end = (d) => { this.jobs.delete(msg.id); if (--this.sideJobs <= 0 || d.error) { w.terminate(); if (this.side === w) { this.side = null; this.sideJobs = 0; } } ok(d.error ? this.here(msg) : d); };
      this.sideJobs++; this.jobs.set(msg.id, end); w.onmessage = ({ data }) => this.answer(data);
      w.onerror = () => { for (const id of [...(w.ids || [])]) this.answer({ id, error: 'worker' }); }; (w.ids || (w.ids = new Set())).add(msg.id); w.postMessage(msg);
    });
  }
  looks(state) { if (this.w) this.w.postMessage({ type: 'looks', state }); }          // (Khandava before and after the fire: region_look.js)
  tiles(list) { if (this.w) this.w.postMessage({ type: 'tiles', tiles: list }); }
  // a job: in the worker, or here (a frame's pause first, so the page keeps drawing)
  run(msg) {
    if (this.w) {
      const id = this.next++; if (msg.type === 'houses') return this.beside({ ...msg, id }).catch(() => { this.jobs.delete(id); return this.here(msg); });
      return new Promise((ok) => { this.jobs.set(id, (d) => (d.error ? ok(this.here(msg)) : ok(d))); this.w.postMessage({ ...msg, id }); });
    }
    return new Promise((ok) => setTimeout(() => ok(this.here(msg)), 0));
  }
  here(m) {
    const t0 = performance.now(); let out;
    if (m.type === 'trees') out = { trees: buildTrees(this.fn, m.x0, m.y0, m.trees.cell, m.trees.max) };
    else if (m.type === 'chunk') out = { chunk: buildChunk(this.fn, m.x0, m.y0, m.size, m.segs, m.skirt, m.seam), trees: m.trees ? buildTrees(this.fn, m.x0, m.y0, m.trees.cell, m.trees.max) : null };
    else if (m.type === 'houses') { const { gone, plans } = housesOn(m.part, m.circles); out = { gone, yards: yardsGone(plans, m.yards) }; }
    else if (m.type === 'far') out = { far: farShapes(this.fn, m).far };
    else if (m.type === 'paint') out = { px: paintLand(this.fn, m.box, m.w, m.h) };
    span('land_main', performance.now() - t0);
    return out;
  }
  busy() { return this.jobs.size; }
}

// ---------------------------------------------------------------- the ground's look
// the built tiles' ground (materials.js groundMaterial: a sand photo, the slow patches and grain of render/terrain.js)
// with the land's own: fields of other crops in plots (ploughed furrows, bunds between them), darker under the trees
// far: the low mesh of the whole land.  On the phone (its haze closes at the view distance, render/phone.js) only its
// high ground is drawn, through a thinner haze by height: the Himavat stands over the haze as from the plain.
const SNOW = { value: 1 };          // (how much of the snow mountains is seen from where he is: LandTerrain.snow)
function landMaterial(far = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 }); if (far) m.defines.FAR_LAND = ''; else m.defines.FAR_KEEP = 2;          // (a hill does not go into the haze: phone.js)
  const sand = photoTexture('sand');
  m.onBeforeCompile = (sh) => {
    sh.uniforms.landPhoto = { value: sand }; sh.uniforms.uSnowSeen = SNOW;
    sh.uniforms.uLandOrigin = GROUND_U.uOrigin;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aux;\nattribute vec4 grass;\nvarying vec4 vGrass;\n#ifdef GRAIN_OWN\nvarying vec2 vGrit;\n#endif\nvarying vec4 vAux;\nvarying vec2 vLandAbs;\nvarying float vLandH;\nvarying vec3 vLandN;\nuniform vec2 uLandOrigin;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ vec4 lw = modelMatrix * vec4(transformed, 1.0); vLandAbs = vec2(lw.x, -lw.z) + uLandOrigin; vAux = aux; vGrass = grass; vLandH = lw.y; vLandN = normal;\n#ifdef GRAIN_OWN\nvGrit = position.xz / 1.1;\n#endif\n}');
    if (far) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', THREE.ShaderChunk.opaque_fragment).replace('outgoingLight = phHazeApply( outgoingLight, vFogDir );',
      `if ( vLandH < 230.0 ) discard;
      outgoingLight = mix( outgoingLight, phScatter( normalize( vFogDir ) ), mix( 1.0, clamp( 0.9 - 0.5 * smoothstep( 250.0, 3000.0, vLandH ), 0.0, 1.0 ), uSnowSeen ) );`).replace('#include <common>', '#include <common>\nuniform float uSnowSeen;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D landPhoto;
        varying vec4 vAux;
        varying vec2 vLandAbs;
        varying float vLandH;
        varying vec3 vLandN;
        float lHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float iH(ivec2 p, int s) { uint x = uint(p.x) * 1597334677u ^ uint(p.y) * 3812015801u ^ uint(s) * 2798796415u; x = (x ^ (x >> 16u)) * 2246822519u; x ^= x >> 13u; return float(x & 16777215u) / 16777216.0; }
        vec2 landPlotSize(vec2 P) { ivec2 b = ivec2(floor(P / 240.0)); return vec2(46.0 + iH(b, 2) * 44.0, 30.0 + iH(b, 3) * 30.0); }
        // the plot under P: its own coordinates (x, y m), its random (z), its crop (w: 0 barley, 1 wheat, 2 ploughed, 3 fallow, 4 mustard)
        vec4 landPlot(vec2 P) {
          vec2 bf = floor(P / 240.0); ivec2 b = ivec2(bf);
          float a = (iH(b, 1) - 0.5) * 0.9, c = cos(a), sn = sin(a);
          vec2 d = P - bf * 240.0; vec2 q = vec2(c * d.x + sn * d.y, -sn * d.x + c * d.y);
          vec2 sz = landPlotSize(P); ivec2 id = ivec2(floor(q / sz));
          float hs = iH(id + b * ivec2(7919, 104729), 4);
          float k = hs < 0.3 ? 0.0 : hs < 0.52 ? (P.x > 10000.0 && hs < 0.42 ? 4.0 : 1.0) : hs < 0.76 ? 2.0 : 3.0;
          return vec4(q, hs, k);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        // the sand photo, read by the absolute position (no seam between chunks)
        float ph = texture2D(landPhoto, vLandAbs / 7.0).r;
        diffuseColor.rgb *= mix(1.0, ph * 1.4, 0.85);
        // a steep face: the photo seen from the side (from above it was drawn out into streaks), beds of stone along it, dark cracks and washed streaks down it
        float cliff = 1.0 - smoothstep(0.68, 0.86, normalize(vLandN).y);
        if (cliff > 0.01) {
          float wave = texture2D(uNoise, vLandAbs / 170.0).r, run = (abs(vLandN.x) > abs(vLandN.z) ? vLandAbs.y : vLandAbs.x) + wave * 60.0;
          float bed = texture2D(uNoise, vec2(run / 420.0, (vLandH + wave * 26.0) / 34.0)).g, crack = texture2D(uNoise, vec2(run / 61.0, vLandH / 210.0 + 0.3)).b, stone = texture2D(landPhoto, vec2(run, vLandH) / 5.0).r;
          vec3 rock = diffuseColor.rgb / max(0.2, mix(1.0, ph * 1.4, 0.85)) * mix(1.0, stone * 1.4, 0.85);
          rock *= mix(0.7, 1.24, smoothstep(0.3, 0.7, bed)) * mix(0.66, 1.06, smoothstep(0.28, 0.55, crack)); rock = mix(rock, dot(rock, vec3(0.3, 0.55, 0.15)) * vec3(1.18, 1.0, 0.8), 0.45);
          diffuseColor.rgb = mix(diffuseColor.rgb, rock, cliff);
        }
        // fields: blocks of 240 m each at its own slant, cut into plots of 40-90 m; each plot its own crop
        float farm = vAux.x;
        // close by, a finer grain of the same photo (the 7 m one alone looks smeared at the hero's feet)
        float vd = length(vViewPosition);
        float ph2 = texture2D(landPhoto, vLandAbs / 1.9 + 0.31).r;
        diffuseColor.rgb *= mix(1.0, ph2 * 1.35, 0.4 * (1.0 - smoothstep(6.0, 40.0, vd)));
        if (farm > 0.02) {
          // the plots (land/cover.js reads the same plots for the crops standing on them: keep the two alike)
          vec4 pl = landPlot(vLandAbs);
          float hs = pl.z; vec2 q = pl.xy;
          int kind = int(pl.w);
          vec3 crop = kind == 0 ? vec3(0.13, 0.155, 0.06) : kind == 1 ? vec3(0.28, 0.23, 0.11) : kind == 4 ? vec3(0.27, 0.25, 0.07) : kind == 2 ? vec3(0.2, 0.15, 0.1) : vec3(0.2, 0.19, 0.11);
          crop = mix(crop, diffuseColor.rgb, 0.3);
          float dd = length(fwidth(vLandAbs));
          // fine rows (0.55 m) on sown plots, low ridges (0.6 m) on ploughed ones, both gone into their mean a little way off
          float rows = kind == 2 ? 0.9 + 0.1 * sin(q.y * 10.5) : kind == 3 ? 1.0 : 0.93 + 0.07 * sin(q.y * 11.4);
          rows = mix(rows, kind == 2 ? 0.92 : 0.96, smoothstep(0.03, 0.12, dd));
          vec2 sz = landPlotSize(vLandAbs);
          vec2 f = fract(q / sz); vec2 e = min(f, 1.0 - f) * sz;
          float bund = 1.0 - smoothstep(0.5, 1.2 + dd * 3.0, min(e.x, e.y));
          vec3 fieldC = crop * rows * (1.0 + 0.12 * (hs - 0.5)) * mix(0.9, 1.08, texture2D(landPhoto, vLandAbs / 13.0).r);
          // (no field stands evenly: thicker here, thin and dry there)
          vec4 nf = texture2D(uNoise, G_TURN * vLandAbs / 83.0); float thin = smoothstep(0.42, 0.7, nf.r * 0.55 + nf.g * 0.45);
          fieldC *= mix(0.8, 1.12, nf.b * 0.6 + nf.a * 0.4); fieldC = mix(fieldC, dot(fieldC, vec3(0.3, 0.55, 0.15)) * vec3(1.45, 1.16, 0.62), thin * 0.6);
          fieldC = mix(fieldC, vec3(0.27, 0.23, 0.15), bund * 0.65);
          diffuseColor.rgb = mix(diffuseColor.rgb, fieldC * 1.12, smoothstep(0.05, 0.45, farm) * 0.85);
        }
      }`)
      // the ground inside a town's walls (build.js: aux z a street, w a town): trodden bare.  The patches of grass, the damp and the dry of the open land (render/terrain.js)
      // stay in it as light and dark only, and the feet, wheels and swept thresholds of a town in paler spots
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      { float tw = smoothstep(0.5, 0.95, vAux.z) * smoothstep(0.55, 0.95, vAux.w);
        if (tw > 0.01) { float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)) / max(0.02, dot(vColor.rgb, vec3(0.3, 0.55, 0.15))), sw = texture2D(uNoise, vLandAbs / 23.0).g;
          diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * mix(0.72, clamp(l, 0.45, 1.5), 0.6) * mix(0.9, 1.22, smoothstep(0.35, 0.7, sw)), tw * 0.92); } }`);
  };
  m.customProgramCacheKey = () => (far ? 'land-ground-far' : 'land-ground');
  addGroundDetail(m, { layer: 'base', grass: true });          // (grass: each region's own colour of it, region_look.js)
  if (!far) grain(m, { own: true });          // (sand, crumbs and small stones, as in the built tiles)
  m.name = 'land_ground';
  return m;
}

// m from the camera: where the sheet of water has its corners
// (every 5 m close by: there each corner knows how deep the water is, and the shore is soft; laid in steps of 10 m, so it reads the same points again)
const WATER_LINES = [5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 80, 110, 250, 700, 2000, 6000, 20000, 70000], DEEP = 9; WATER_LINES.unshift(...WATER_LINES.map((v) => -v).reverse(), 0);
// The shore.  The ground's squares are 15.6 m, so the line where the flat sheet cut them ran in straight pieces with corners, water against dry earth.  Near him the
// water now thins out in its last 40 cm of depth and ends on an uneven line a little inside the cut (what lies between is wet ground), with a pale edge that breathes.
const SHORE_T = { value: 0 }, UNEVEN = `float shoreUneven(vec2 p) { p += 1.7 * sin(p.yx * 0.31 + vec2(0.4, 2.1)); return 0.5 + 0.22 * sin(dot(p, vec2(0.61, 0.33))) + 0.16 * sin(dot(p, vec2(-0.52, 1.13)) + 1.3) + 0.12 * sin(dot(p, vec2(2.3, 1.1)) + 0.7); }`;
// The sea (sea.js: `sea` says how much of it a corner is): a swell that comes in toward the land, blue-green over the deep, and lines of foam that roll up the beach.  Still water has none of it.
const SEA_WAVES = [[0.9, 0.42, 0.45, 0.052], [0.98, -0.2, 1.05, 0.04], [0.55, 0.83, 2.7, 0.03], [0.8, -0.6, 5.7, 0.03]].map(([x, y, k, a], i) => `g += vec2(${x.toFixed(2)}, ${y.toFixed(2)}) * ${a.toFixed(3)} * cos(${k.toFixed(2)} * dot(p, vec2(${x.toFixed(2)}, ${y.toFixed(2)})) - ${Math.sqrt(9.8 * k).toFixed(2)} * uShoreT + 1.4 * sin(dot(p, vec2(${(0.021 * (i + 1)).toFixed(3)}, ${(0.034 * (i + 1)).toFixed(3)})))) * ${i < 2 ? '1.0' : `(1.0 - smoothstep(${i === 2 ? '50.0, 160.0' : '15.0, 60.0'}, far))`};`).join('\n');
function softShore(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uShoreT = SHORE_T; sh.uniforms.uLandOrigin = GROUND_U.uOrigin;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float depth;\nattribute float sea;\nvarying float vSea;\nvarying float vDepth;\nvarying vec2 vShoreP;\nuniform vec2 uLandOrigin;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 lw = modelMatrix * vec4(transformed, 1.0); vShoreP = vec2(lw.x, -lw.z) + uLandOrigin; vDepth = depth; vSea = sea; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uShoreT;\nvarying float vSea;\nvarying float vDepth;\nvarying vec2 vShoreP;\n${UNEVEN}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vDepth < 0.75) {
        float on = vDepth - 0.24 * shoreUneven(vShoreP) + 0.015 * sin(uShoreT * 0.9 + vShoreP.x * 0.35), steep = length(vec2(dFdx(vDepth), dFdy(vDepth))) / max(0.0001, length(vec2(length(dFdx(vShoreP)), length(dFdy(vShoreP))))),
          foam = smoothstep(0.0, 0.03, on) * (1.0 - smoothstep(0.04, 0.09, on)) * smoothstep(0.015, 0.06, steep);          // (on a flat bank the pale edge was metres wide, in loops)
        diffuseColor.a *= smoothstep(0.0, 0.02, on) * mix(0.22, 1.0, smoothstep(0.0, 0.34, on)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.6, 0.52), foam * 0.7); diffuseColor.a = max(diffuseColor.a, foam * 0.3);
      }
      if (vSea > 0.01) {
        float un = shoreUneven(vShoreP * 0.4), roll = smoothstep(0.62, 0.97, sin(vDepth * 6.0 + uShoreT * 0.85 + 5.0 * un)) * smoothstep(0.04, 0.14, vDepth) * (1.0 - smoothstep(0.45, 1.25, vDepth)) * (0.35 + 0.65 * smoothstep(0.35, 0.65, shoreUneven(vShoreP * 1.7 + uShoreT * 0.2))) * (1.0 - smoothstep(48.0, 66.0, length(vViewPosition)));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.075, 0.25, 0.235), vec3(0.014, 0.085, 0.125), smoothstep(0.4, 3.2, vDepth)), 0.85 * vSea); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.76, 0.72), roll * vSea * 0.85); diffuseColor.a = max(diffuseColor.a, roll * vSea * 0.8);
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.2, vSea);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (vSea > 0.01) {
        vec2 p = vShoreP, g = vec2(0.0); float far = length(vViewPosition);
        ${SEA_WAVES}
        g *= vSea * (1.0 - 0.75 * smoothstep(120.0, 900.0, far)); normal = normalize((viewMatrix * vec4(-g.x, 1.0, g.y, 0.0)).xyz);
      }`);
  };
  m.customProgramCacheKey = () => 'land-water-sea';
  return m;
}

const HILLY = 24;          // m: ground as high as this is a hill's (the plain lies at 4 to 12)
const SKIRT = (segs) => 4 + (1000 / segs) * 0.35;

export class LandTerrain {
  // o: { world, scene, fn, worker, phone, rings, onTrees(chunk, trees) }
  constructor(o) {
    Object.assign(this, { world: o.world, fn: o.fn, worker: o.worker, phone: !!o.phone });
    this.group = new THREE.Group(); this.group.name = 'land'; o.scene.add(this.group);
    this.mat = landMaterial(); this.farMat = landMaterial(true);
    this.chunks = new Map();             // "x,y" -> { x, y, segs, mesh, data, want, busy }
    this.R = this.phone ? 1 : 3;         // rings of chunks round the hero
    this.onTrees = o.onTrees || null;
    this.stats = { built: 0, ms: 0, far: 0 };
    this.origin = { x: NaN, y: NaN };
    this.tileKeys = '';
    // the sheet of water
    // (its squares are small round the camera and large far off, layWater.  In 8 x 8 squares of 8 km the depth close by came from corners kilometres away: looking east
    // it lay up to 18 cm too high and covered the dry bank where Karna prays, looking north it did not)
    const N = WATER_LINES.length, wg = new THREE.PlaneGeometry(1, 1, N - 1, N - 1).rotateX(-Math.PI / 2);
    this.waterMat = new THREE.MeshStandardMaterial({ color: 0x2e4a44, roughness: 0.07, metalness: 0, envMapIntensity: 1.1, transparent: true, opacity: 0.9,
      depthWrite: false });          // (the built tiles have water of their own at the same height, drawn after it: so it always lies over this sheet.  An offset by the slope
    // did that before and sank the sheet 2 m for every 250 m away, under the bed of a shallow river: the Hindon ended 100 m before him)
    this.waterMat.name = 'land_water'; softShore(this.waterMat); for (const [k, v] of [['depth', DEEP], ['sea', 0]]) wg.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * N).fill(v), 1));
    this.water = new THREE.Mesh(wg, this.waterMat); this.water.name = 'land_water'; this.water.renderOrder = -1; this.water.receiveShadow = true;
    // (the order of what is see-through: a tile's upper layers of earth and grass (-19 and on), the roads (-5, their edges -4), the soft shadows at the feet (-3), this sheet (-1), the
    // tiles' own water (0), then all that is in the air.  What is on the ground and comes after the water is painted over it: dry mud lay in the river)
    this.group.add(this.water);
    this.water.frustumCulled = false;          // (it is all round him)
    this.waterAt = new THREE.Vector3(NaN, 0, NaN);
    this.far = null; if (this.phone) onLook((c, off) => this.lookFar(c, off));
  }
  // the sheet of water round the camera (scene metres), again when it is 15 m from where that was done; it ends where the land ends
  layWater(cam) {
    SHORE_T.value = performance.now() / 1000 % 6283; const w = this.waterAt; if (Math.abs(cam.x - w.x) < 15 && Math.abs(cam.z - w.z) < 15) return;
    const O = this.world.origin, D = DOMAIN, N = WATER_LINES.length, p = this.water.geometry.attributes.position, mid = (v, a, b) => Math.min(b, Math.max(a, v)); w.set(Math.round(cam.x / 10) * 10, 0, Math.round(cam.z / 10) * 10);          // (in whole steps of 10 m)
    const x0 = (D.x0 - O.x) * 1000 - w.x, x1 = (D.x1 - O.x) * 1000 - w.x, z0 = -(D.y1 - O.y) * 1000 - w.z, z1 = -(D.y0 - O.y) * 1000 - w.z;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) p.setXYZ(j * N + i, mid(WATER_LINES[i], x0, x1), 0, mid(WATER_LINES[j], z0, z1));
    // how deep it is at each corner within 110 m, on the ground as it is drawn; further off, and on the built tiles (their own water), as deep as ever
    const d = this.water.geometry.attributes.depth, sea = this.water.geometry.attributes.sea, open = this.fn.sea && this.fn.sea.open, near = (v) => Math.abs(v) < 100;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = WATER_LINES[i], b = WATER_LINES[j]; let deep = DEEP;
      if (near(a) && near(b)) { const x = O.x + (w.x + a) / 1000, y = O.y - (w.z + b) / 1000; if (!this.world.tileAt(x, y)) deep = Math.min(DEEP, Math.max(Math.max(Math.abs(a), Math.abs(b)) > 70 ? 0.75 : -1.5, WATER_Y - this.drawnHeightKm(x, y))); }          // (from the last of them outward the sheet is whole again)
      d.setX(j * N + i, deep); if (open) sea.setX(j * N + i, open(O.x + p.getX(j * N + i) / 1000 + w.x / 1000, O.y - (p.getZ(j * N + i) + w.z) / 1000));
    }
    d.needsUpdate = true; sea.needsUpdate = true;
    p.needsUpdate = true; this.water.position.set(w.x, WATER_Y, w.z);
  }
  // the low mesh of the whole land (made once, again after the first tiles came in)
  async buildFar() {
    const D = DOMAIN, size = D.x1 - D.x0, segs = this.phone ? 128 : 256;
    const t0 = performance.now();
    const r = await this.worker.run({ type: 'chunk', x0: D.x0, y0: D.y0, size, segs, skirt: 0 });
    const g = this.geometry(r.chunk, false);
    if (this.far) { this.group.remove(this.far); this.far.geometry.dispose(); }
    this.far = new THREE.Mesh(g, this.farMat); this.far.name = 'land_far'; this.far.renderOrder = 1; this.far.receiveShadow = false; this.far.frustumCulled = false;
    this.far.userData = { x0: D.x0, y0: D.y0, segs, cell: size / segs, fullIndex: g.index.array };
    this.group.add(this.far);
    this.stats.far = Math.round(performance.now() - t0);
    this.place(); this.farDirty = true;
  }
  geometry(c, skirt) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(c.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(c.nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(c.col, 3));
    g.setAttribute('aux', new THREE.BufferAttribute(c.aux, 4, true)); g.setAttribute('grass', new THREE.BufferAttribute(c.grass, 4, true));
    const idx = chunkIndex(c.segs, skirt);
    g.setIndex(new THREE.BufferAttribute(skirt ? idx : idx.slice(), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
  // how much of the snow mountains one sees from here (render/farworld.js: not from Magadha, Anarta and the ravines); on the phone, where the low mesh is only that
  snow(k) { SNOW.value = k; if (this.phone && this.far) this.far.visible = k > 0.01; }
  // the chunks in place for the floating origin
  place() {
    const O = this.world.origin;
    this.origin = { x: O.x, y: O.y };
    for (const c of this.chunks.values()) if (c.mesh) c.mesh.position.set((c.x - O.x) * 1000, 0, -(c.y - O.y) * 1000);
    if (this.far) this.far.position.set((this.far.userData.x0 - O.x) * 1000, 0, -(this.far.userData.y0 - O.y) * 1000);
    this.waterAt.x = NaN;          // (laid anew at the next step)
  }
  segsFor(d) { return this.phone ? (d === 0 ? FINE : 32) : d <= 1 ? FINE : d === 2 ? 32 : 16; }
  hasTile(x, y) { return !!this.world.tileAt(x + 0.5, y + 0.5); }

  // every frame: which chunks are wanted round `km` (the hero), their builds started (two at a time), the far mesh's
  // squares under the chunks left out (when that changed)
  update(km, cam, viewDist) {
    if (this.origin.x !== this.world.origin.x || this.origin.y !== this.world.origin.y) this.place();
    this.layWater(cam || { x: (km.x - this.world.origin.x) * 1000, z: -(km.y - this.world.origin.y) * 1000 });
    const cx = Math.floor(km.x), cy = Math.floor(km.y), R = this.R;
    const want = new Set();
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < DOMAIN.x0 || y < DOMAIN.y0 || x >= DOMAIN.x1 || y >= DOMAIN.y1) continue;
      const key = x + ',' + y; want.add(key);
      let c = this.chunks.get(key);
      if (!c) { c = { x, y, segs: 0, mesh: null, want: 0, busy: false, stale: false }; this.chunks.set(key, c); }
      c.want = this.segsFor(Math.max(Math.abs(dx), Math.abs(dy)));
      c.d = Math.hypot(x + 0.5 - km.x, y + 0.5 - km.y);
      c.trees = Math.max(Math.abs(dx), Math.abs(dy)) <= (this.phone ? 1 : 2);
    }
    // gone out of range: dropped
    for (const [key, c] of this.chunks) if (!want.has(key) && !c.busy) { this.drop(c); c.gone = true; this.chunks.delete(key); this.farDirty = true; }
    // a chunk on a loaded tile is hidden; on the phone also one past the view distance.  (Asked once: shown by the first rule and hidden by the second, a far chunk
    // had the whole far mesh cut anew in every picture, a third of all the page's work)
    const past = viewDist && viewDist < 1e6 && cam ? (viewDist + 150) ** 2 : 0;
    for (const c of this.chunks.values()) if (c.mesh) {
      let v = !this.hasTile(c.x, c.y);
      if (v && past) { const lx = cam.x - c.mesh.position.x, lz = cam.z - c.mesh.position.z, ddx = Math.max(0 - lx, 0, lx - 1000), ddz = Math.max(-1000 - lz, 0, lz - 0); v = ddx * ddx + ddz * ddz < past || c.top > HILLY; }          // (a hill is drawn from farther: its trees and rocks stand on its own ground, not on the few squares of render/farworld.js)
      if (v !== c.mesh.visible) { c.mesh.visible = v; this.farDirty = true; }
    }
    // builds: the nearest first; a chunk built for older tile edges is made again
    const todo = [...this.chunks.values()].filter((c) => !c.busy && (c.segs !== c.want || c.stale || (c.trees && !c.treeList)) && !this.hasTile(c.x, c.y)).sort((a, b) => a.d - b.d);
    for (const c of todo) { if (this.worker.busy() >= 2) break; this.build(c); }
    // the built tiles drawn now (the world hides those past the view distance): the far mesh is cut under those only
    let sig = ''; for (const e of this.world.tiles.values()) if (e.group.visible) sig += e.tile.id;
    if (sig !== this.tileSig) { this.tileSig = sig; this.farDirty = true; }
    if (this.far) { const a = this.farAt; if (this.farDirty || !a || Math.hypot(km.x - a.x, km.y - a.y) > 0.1) this.cutFar(km); }
  }
  async build(c) {
    // only its trees missing: a trees job
    if (c.mesh && c.segs === c.want && !c.stale && c.trees && !c.treeList) {
      c.busy = true;
      const r = await this.worker.run({ type: 'trees', x0: c.x, y0: c.y, trees: { cell: this.phone ? 0.014 : 0.011, max: this.phone ? 2200 : 6500 } });
      c.busy = false; if (!this.chunks.has(c.x + ',' + c.y) || !r.trees) return;
      c.treeList = this.stand(c, r.trees); if (this.onTrees) this.onTrees(c); this.stats.built++;
      return;
    }
    c.busy = true; c.stale = false; const segs = c.want, t0 = performance.now();
    // (a square with no ground yet gets its ground first, its trees in a second job: the land under him comes quickly)
    const trees = c.trees && c.mesh ? { cell: this.phone ? 0.014 : 0.011, max: this.phone ? 2200 : 6500 } : null;
    const r = await this.worker.run({ type: 'chunk', x0: c.x, y0: c.y, size: 1, segs, skirt: SKIRT(segs), seam: segs === 64, trees });
    c.busy = false;
    if (!this.chunks.has(c.x + ',' + c.y)) return;            // gone meanwhile
    const g = this.geometry(r.chunk, true);
    if (c.mesh) { this.group.remove(c.mesh); c.mesh.geometry.dispose(); }
    const m = new THREE.Mesh(g, this.mat); m.name = 'land_chunk'; m.receiveShadow = true; m.castShadow = false;
    m.userData.land = c;
    c.mesh = m; c.segs = segs; c.data = r.chunk; c.top = 0; for (const h of r.chunk.h) if (h > c.top) c.top = h; this.waterAt.x = NaN;
    if (r.trees) { c.treeList = this.stand(c, r.trees); if (this.onTrees) this.onTrees(c); }
    this.group.add(m); this.place(); m.visible = !this.hasTile(c.x, c.y);
    this.stats.built++; this.stats.ms += performance.now() - t0; this.farDirty = true;
  }
  // the trees of a hill stand on its ground as it is drawn: in the coarser squares a crest lies up to 6 m lower than it is, and the bushes on it hung in the air
  stand(c, T) {
    if (c.top > HILLY) for (let i = 0; i < T.length; i += 6) { const x = c.x + T[i] / 1000, y = c.y - T[i + 2] / 1000; if (x >= c.x && y >= c.y && x < c.x + 1 && y < c.y + 1) T[i + 1] = gridHeight(c.data, x, y) - 0.05; }
    return T;
  }
  drop(c) { if (c.mesh) { this.group.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh = null; } if (c.treeList && this.onTrees) { c.treeList = null; this.onTrees(c); } }
  // the far mesh without its squares under drawn chunks and loaded tiles
  // (and on a phone in the order of the directions round him, the list twice over, the squares near by before it: so the part before the camera is one
  // piece of the list, lookFar, and the hills behind his back, two thirds of 33,000 triangles in every picture, are not given to the graphics card)
  cutFar(km) {
    this.farDirty = false; this.farAt = { x: km.x, y: km.y };
    const f = this.far, U = f.userData, n = U.segs, per = Math.round(1 / U.cell), full = U.fullIndex;
    const covered = new Set();
    for (const c of this.chunks.values()) if (c.mesh && c.mesh.visible) covered.add(c.x + ',' + c.y);
    for (const e of this.world.tiles.values()) if (e.group.visible) covered.add(e.tile.x + ',' + e.tile.y);
    this.stats.cuts = (this.stats.cuts || 0) + 1; const hid = new Uint8Array((n / per) * (n / per) || 1), wide = Math.round(n / per); for (let y = 0; y < wide; y++) for (let x = 0; x < wide; x++) if (covered.has((U.x0 + x) + ',' + (U.y0 + y))) hid[y * wide + x] = 1;
    if (this.phone) {
      // (numbers in one plain list, sorted as numbers: the angle in millionths before the square's own number)
      const near = [], keys = new Float64Array(n * n), R2 = (FAR_NEAR * U.cell) ** 2; let m = 0;
      for (let j = 0; j < n; j++) { const row = Math.floor(j / per) * wide, dy = U.y0 + (j + 0.5) * U.cell - km.y; for (let i = 0; i < n; i++) {
        if (hid[row + Math.floor(i / per)]) continue; const dx = U.x0 + (i + 0.5) * U.cell - km.x, q = j * n + i;
        if (dx * dx + dy * dy < R2) near.push(q); else keys[m++] = Math.round((Math.atan2(dx, dy) + Math.PI) * 1e6) * 131072 + q;
      } }
      const ring = keys.subarray(0, m).sort(), L = this.farList(f.geometry, full.constructor, (n * n * 2 + 1) * 6), out = L.array, angles = new Float32Array(m); let k = 0;
      const put = (r) => { const q = r * 6; for (let t = 0; t < 6; t++) out[k++] = full[q + t]; };
      near.forEach(put); for (let r = 0; r < m; r++) { const a = Math.floor(ring[r] / 131072); put(ring[r] - a * 131072); angles[r] = a / 1e6 - Math.PI; } out.copyWithin(k, near.length * 6, k); k += m * 6;
      L.count = k; L.clearUpdateRanges(); L.addUpdateRange(0, k); L.needsUpdate = true; this.farRing = { near: near.length * 6, angles }; this.farLook = null;
      if (!Array.isArray(f.material)) f.material = [this.farMat];      // (two pieces of one list: the near squares, the part before the camera)
      return;
    }
    const L = this.farList(f.geometry, full.constructor, full.length), out = L.array; let k = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if (hid[Math.floor(j / per) * wide + Math.floor(i / per)]) continue;
      const q = (j * n + i) * 6; for (let t = 0; t < 6; t++) out[k++] = full[q + t];
    }
    L.count = k; L.clearUpdateRanges(); L.addUpdateRange(0, k); L.needsUpdate = true;
  }
  // the far mesh's list of triangles: one for good, written anew (a new one for each cut lay on the graphics card until the next big clean-up)
  farList(g, Kind, most) {
    if (g.userData.list) return g.userData.list; const full = g.index, a = (g.userData.list = new THREE.BufferAttribute(new Kind(most), 1)); a.setUsage(THREE.DynamicDrawUsage); full.array = full.array.slice(0, 3); full.count = 3; g.setIndex(a); return a;
  }
  // which part of the far squares the camera looks at: as wide as the picture's corners, and FAR_WIDE on each side (half a square four squares away, and the
  // steps in which this is done).  Looking down or up so far that the corners say nothing: all of them
  lookFar(c, all) {
    const R = this.farRing; if (!R || !this.farAt) return; const at = this.world.toWorldKm(_v.setFromMatrixPosition(c.matrixWorld)); all = all || !c.isPerspectiveCamera || Math.hypot(at.x - this.farAt.x, at.y - this.farAt.y) > 0.3;
    c.getWorldDirection(_v); const yaw = Math.atan2(_v.x, -_v.z), key = `${all} ${Math.round(yaw * 40)} ${Math.round(_v.y * 40)} ${c.fov} ${c.aspect.toFixed(2)}`; if (key === this.farLook) return; this.farLook = key;
    const th = Math.tan(c.fov * Math.PI / 360) / (c.zoom || 1), ch = Math.sqrt(1 - _v.y * _v.y); let w = 0;
    for (const s of [-1, 1]) { const fw = ch - s * th * _v.y; w = Math.max(w, fw > 0.15 ? Math.atan(th * c.aspect / fw) : Math.PI); }
    if (all) w = Math.PI; w += FAR_WIDE; const A = R.angles, n = A.length, g = this.far.geometry; g.clearGroups(); if (R.near) g.addGroup(0, R.near, 0);
    if (w >= Math.PI || !n) { if (n) g.addGroup(R.near, n * 6, 0); return; }
    const first = (a) => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (A[m] < a) lo = m + 1; else hi = m; } return lo; }, T = Math.PI * 2; let a = yaw - w; while (a < -Math.PI) a += T; while (a >= Math.PI) a -= T;
    const i = first(a), b = a + 2 * w, j = b >= Math.PI ? n + first(b - T) : first(b); if (j > i) g.addGroup(R.near + i * 6, (j - i) * 6, 0);
  }
  // the ground height at a km point off the built tiles: the chunk's own grid when its finest mesh is in, else the land
  heightKm(x, y) {
    const c = this.chunks.get(Math.floor(x) + ',' + Math.floor(y));
    // the drawn ground of the finest squares (where he walks); elsewhere the land's own formula.  (The drawn grid of a
    // coarser square is not used here: where a fine square meets a coarse one the two grids differ by up to a metre,
    // a step the walk would stop at, w9g at Indraprastha's east gate on the phone.  Things set on a coarse square for
    // the eye use drawnHeightKm.)
    if (c && c.data && c.segs === FINE) {
      // (toward the square's edges the drawn grid gives way to the formula the next square is walked on: no step where
      // the two differ, as at a moat by a gate, w9h Upaplavya's south gate on the phone)
      const e = Math.min(x - c.x, c.x + 1 - x, y - c.y, c.y + 1 - y), k = Math.min(1, e / 0.02);
      const g = gridHeight(c.data, x, y);
      return k >= 1 ? g : this.fn.height(x, y) * (1 - k) + g * k;
    }
    return this.fn.height(x, y);
  }
  // the ground as it is drawn now, whatever the square's detail (for what only has to stand on it to the eye)
  // is the finest square, the ground he walks on, drawn there?
  fineAt(x, y) { const c = this.chunks.get(Math.floor(x) + ',' + Math.floor(y)); return !!(c && c.data && c.segs === FINE); }
  drawnHeightKm(x, y) {
    // (asked thousands of times in a row for one square, land/roads.js: the last square is kept)
    const i = Math.floor(x), j = Math.floor(y); let c = this.lastC;
    if (!c || c.x !== i || c.y !== j || c.gone) { const key = i + ',' + j; c = this.chunks.get(key); if (c) c.key = key; this.lastC = c; }
    return c && c.data && c.mesh && c.mesh.visible ? gridHeight(c.data, x, y) : this.fn.height(x, y);
  }
  // a built tile came in or went: the land along its edges is made again to meet it
  dirtyNear(tx, ty) { for (const c of this.chunks.values()) if (Math.abs(c.x - tx) <= 1 && Math.abs(c.y - ty) <= 1) c.stale = true; this.farDirty = true; }
  testApi() {
    let tris = 0, shown = 0; const bySegs = {};
    for (const c of this.chunks.values()) if (c.mesh && c.mesh.visible) { shown++; tris += c.mesh.geometry.index.count / 3; bySegs[c.segs] = (bySegs[c.segs] || 0) + 1; }
    return { chunks: this.chunks.size, shown, bySegs, tris: Math.round(tris), farTris: this.far ? this.far.geometry.index.count / 3 : 0, built: this.stats.built, avgMs: this.stats.built ? Math.round(this.stats.ms / this.stats.built) : 0, farMs: this.stats.far, worker: !!this.worker.w, busy: this.worker.busy() };
  }
}
