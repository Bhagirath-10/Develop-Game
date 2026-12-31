// Characters from pipeline/out/chars: loading, colours, and their animations.
//
// A character .glb made by char_build.py with the animation set of pipeline/anim.py has a clean skeleton of the Rigify
// "DEF-" bones, every mesh skinned to it, and named clips (idle, walk, run, sprint, carry, crouch_walk, bow_draw,
// bow_hold, bow_release, talk, sit_cross).  The clips are in place; the scene extras ('rathayuga_clips') give each one's
// speed in m/s.  They are played with a three.js AnimationMixer: idle when standing, walk / run / sprint blended by the
// speed the character really moves at, all three kept on one shared step phase so the feet do not slide while blending.
//
// Older .glb files have no clips: then, as before, the rigid clothes and props are hung on the bones they sit on and a
// few bones are swung in code (the fallback walk cycle below).
import { lookAt } from './render/pictures.js';
import { memory, letGo } from './render/memory.js';
import { lapCloth } from './render/lap.js';
import { cleanSteps } from './render/clean_edges.js';
import { facePicture, SIZES } from './render/face_picture.js';
import { hairOver, hanging } from './render/far_hair.js';
import { markBody, wireUnder } from './render/under_cloth.js';       // (the legs stay under the dhoti and the sari)
import * as THREE from 'three';
import { rimLight } from './render/feel_look.js';
import { peopleLook, TUNE } from './render/people_look.js';          // (skin, cloth, hair and metal near the camera)
import { edgesAway, faceAway, markPeople } from './render/people_work.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { gltfLoader } from './gltf.js';
import { plain } from './render/plain.js';
import { joinParts, wireJoined } from './render/joined.js';
import { RQ, cutout } from './render/quality.js';
import { track, skip, crowd, holdBone, unpose } from './render/crowd.js';
import { timed, span, gaps } from './render/perf.js';
const hipsOf = (m) => m.skeleton.bones.find((b) => /hips|pelvis/i.test(b.name)) || m.skeleton.bones[0], toHips = new THREE.Matrix4(), turnOf = new THREE.Matrix4(), balls = new WeakMap();
function ballOf(m, o) {
  m.updateWorldMatrix(false, false); const hips = hipsOf(m); hips.updateWorldMatrix(true, false);
  if (!balls.has(o)) {
    THREE.SkinnedMesh.prototype.computeBoundingSphere.call(m); const b = m.boundingSphere.clone(); toHips.copy(hips.matrixWorld).invert().multiply(m.matrixWorld);
    b.center.applyMatrix4(toHips); b.radius *= 1.3; balls.set(o, b);          // (centre as the hips see it, radius as the mesh does)
  }
  const b = balls.get(o), s = new THREE.Sphere(b.center.clone(), b.radius); s.center.applyMatrix4(turnOf.copy(m.matrixWorld).invert().multiply(hips.matrixWorld)); return s;
}
const gltf = gltfLoader();

// bones a rigid piece may hang on, from top to bottom
const HANG_BONES = ['DEF-spine.006', 'DEF-spine.004', 'DEF-spine.003', 'DEF-spine.001', 'DEF-spine',
  'DEF-upper_arm.L', 'DEF-upper_arm.R', 'DEF-forearm.L', 'DEF-forearm.R', 'DEF-hand.L', 'DEF-hand.R'];

// What a character material is, from its Blender name ("Dhoti_glb", "Gold.001", "Human.body_glb" ...)
const CLOTH = /^(dhoti|sash|uttariya|choli|turban|yajnopavita|blouse|kamarband|cloth|shawl|dupatta|lungi|angavastra|veil|sari|skirt|wool|cotton|silk|braid_tie)/i;
const METAL = /(gold|silver|brass|bronze|copper|steel|iron|metal)/i;
const HAIR = /^(hair|haircap|beard|brow|lash)/i;
const SKIN = /^human\.body/i, EYE = /^human\.high-poly/i, SKIN_GAIN = 1.8;
// Everybody's skin had the same strong red-brown.  c: his own colour in the roster; -> what his picture is multiplied by: a third of
// the way to a plainer brown, and the dark ones a little darker, the fair ones fairer than the plain middle (0.168)
const BROWN = [1.3, 0.92, 0.62];
function skinTone(c) { const l = 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2], t = 1.08 * Math.min(1.18, Math.max(0.86, (l / 0.168) ** 0.45)); return c.slice(0, 3).map((x, i) => SKIN_GAIN * t * (0.7 + (0.3 * BROWN[i] * l) / Math.max(0.01, x))); }
const baseName = (m) => (m.name || '').replace(/_glb/g, '').replace(/\.\d+$/, '').replace(/_mat$/, '');
// (for render/people_look.js; the eyes, lashes and brows, and the simple far body, stay as they are)
const kindOf = (m) => { const n = baseName(m); return !m.isMeshStandardMaterial || m.transparent || EYE.test(n) || /far_body|lash|brow|cornea|eye/i.test(n) ? null : SKIN.test(n) ? 'skin' : METAL.test(n) ? 'metal' : CLOTH.test(n) ? 'cloth' : HAIR.test(n) ? 'hair' : /leather/i.test(n) ? 'leather' : /wood|shaft/i.test(n) ? 'wood' : 'other'; };

// Skin: light wraps a little round the terminator and the wrapped part turns red (light scattered under the skin),
// so faces and arms are soft instead of plastic.
const WRAP = /* glsl */ `
  float wrapNL = dot( geometryNormal, directLight.direction );
  vec3 wrapW = vec3( 0.34, 0.22, 0.18 );
  vec3 wrapI = clamp( ( vec3( wrapNL ) + wrapW ) / ( 1.0 + wrapW ), 0.0, 1.0 );
  reflectedLight.directDiffuse += wrapI * wrapI * directLight.color * BRDF_Lambert( material.diffuseColor ) * 1.05;`;
function skinShading(m) {
  const own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
  m.onBeforeCompile = (sh, r) => {
    if (own) own.call(m, sh, r);
    const chunk = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', WRAP);
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', chunk);
  };
  m.customProgramCacheKey = () => 'skin-wrap';
}

// cloth: a soft sheen at grazing angles (cotton and silk), rough; physical material keeps name and colour for recolouring.
// The phone tier (RQ.phone) keeps the plain standard material: the sheen is a second light model in every pixel.
function toCloth(m, sheen) {
  if (RQ.light || !sheen) {
    const c = new THREE.MeshStandardMaterial({
      name: m.name, color: m.color.clone(), map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, aoMap: m.aoMap,
      roughness: Math.max(0.78, m.roughness ?? 0.9), metalness: 0, side: THREE.DoubleSide,
      transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, envMapIntensity: m.envMapIntensity,
    });
    if (m.normalMap) c.normalScale.copy(m.normalScale);
    if (c.transparent) c.forceSinglePass = true;
    return c;
  }
  const c = new THREE.MeshPhysicalMaterial({
    name: m.name, color: m.color.clone(), map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, aoMap: m.aoMap,
    roughness: Math.max(0.78, m.roughness ?? 0.9), metalness: 0, side: THREE.DoubleSide,
    sheen, sheenRoughness: 0.55, sheenColor: m.color.clone().lerp(new THREE.Color(1, 1, 1), 0.35),
    transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, envMapIntensity: m.envMapIntensity,
  });
  if (m.normalMap) c.normalScale.copy(m.normalScale);
  return c;
}

function paint(root, colours) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const list = (Array.isArray(o.material) ? o.material : [o.material]).map(plain);
    const out = list.map((m) => {
      const key = (m.name || '').replace(/\.\d+$/, '');
      const name = baseName(m);
      const c = colours[key] || colours[name];
      // only paint the ones that came white and have no picture: the baked skin, eyes and woven cloth already have their
      // colour in the picture (painted once more, faces were near black and the eyes had no white)
      if (c && !m.map && m.color && m.color.r > 0.99 && m.color.g > 0.99 && m.color.b > 0.99) m.color.setRGB(c[0], c[1], c[2]);
      m.envMapIntensity = 1.0;
      // skin: rough enough that the sky's reflection is a soft sheen, not a plastic gloss; cloth dull (cotton reflects little sky)
      if (SKIN.test(name)) {
        // the skin picture is baked at half the roster's colour (lib_scene.real_skin_mpfb k: Blender's studio lights are
        // strong): brought back here, or everybody is twice as dark as he was made
        if (m.map && m.color) { if (c) m.color.setRGB(...skinTone(c)); else m.color.setScalar(SKIN_GAIN); }
        m.roughness = 0.6; m.metalness = 0; m.envMapIntensity = 0.6; skinShading(m); return m;
      }
      // the eyes: nothing here darkens the ball under the lids, so the white is taken down, or they stare
      if (EYE.test(name)) { if (m.map && m.color) m.color.setScalar(0.62); m.roughness = Math.max(0.2, m.roughness ?? 0.2); m.envMapIntensity = 0.6; return m; }
      if (METAL.test(name)) {                               // jewellery and weapons: real metal, shining with the sky
        m.metalness = 1; m.roughness = /gold|brass|bronze|copper/i.test(name) ? 0.26 : 0.34; m.envMapIntensity = 1.4;
        if (/gold/i.test(name) && m.color.r > 0.6) m.color.setRGB(1.0, 0.74, 0.34);
        return m;
      }
      if (CLOTH.test(name)) { m.envMapIntensity = 0.8; return toCloth(m, 0.7); }
      if (HAIR.test(name)) { m.roughness = Math.max(0.62, Math.min(0.78, m.roughness ?? 0.7)); const h = cutout(toCloth(m, 0)); if (RQ.a2c && !h.transparent) h.alphaToCoverage = true; h.envMapIntensity = 0.45; return h; }      // (no sheen and little sky: black hair looked grey and blue)
      if (/leather/i.test(name)) { m.roughness = 0.62; return m; }
      if (/wood/i.test(name)) { m.roughness = 0.7; return m; }
      return m;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
    o.castShadow = true; o.receiveShadow = true;
    o.frustumCulled = false;      // skinned meshes have stale bounds once the bones move
  });
}

// The skinned parts of a character that share a material (and the skeleton, bind pose and place) are drawn as one
// mesh: a character of 40 parts with 16 materials is 16 draws instead of 40 (each draw of a skinned mesh is dear,
// more so on a phone).  The picture does not change.  Parts with morph targets or a list of materials stay as they are.
const IN_QUIVER = /^quiver_(arrow|fl)/; const BORN_GOLD = /^earring/, BORN_ARMOUR = /kavacha/i;
export function mergeSkinned(root) {
  root.updateMatrixWorld(true); let born = false; root.traverse((o) => { if (o.isMesh && BORN_ARMOUR.test(o.name)) born = true; });
  const groups = new Map();
  root.traverse((o) => {
    if (!o.isSkinnedMesh || Array.isArray(o.material) || o.morphTargetInfluences || !o.geometry.index || !o.parent) return;
    const g = o.geometry; if (Object.keys(g.morphAttributes).length) return;
    const sig = Object.keys(g.attributes).sort().map((k) => { const a = g.attributes[k]; return `${k}:${a.itemSize}:${a.normalized ? 1 : 0}:${a.array.constructor.name}:${a.gpuType}`; }).join('|');
    // (the bow on its own: player/weapons.js hides it when the spear is on his back.  Merged with the arrows' shafts, the
    // same wood, it took them with it, and the feathers hung in the air over the quiver)
    // (and the arrows in the quiver on their own: he has shot the last one, and seven stood there still)
    // (and Karna's earrings, he was born with them: of one gold with his armlets, their rings went when those were taken off, and the red stones hung in the air)
    const key = [/^bow/.test(o.name), IN_QUIVER.test(o.name), born && BORN_GOLD.test(o.name), o.material.uuid, o.skeleton.uuid, sig, o.renderOrder, o.bindMatrix.elements.map((v) => v.toFixed(5)).join(','), o.matrixWorld.elements.map((v) => v.toFixed(5)).join(',')].join('#');
    let list = groups.get(key); if (!list) groups.set(key, (list = []));
    list.push(o);
  });
  let merged = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geo = mergeGeometries(list.map((m) => m.geometry), false);
    if (!geo) continue;
    const a = list[0];
    const m = new THREE.SkinnedMesh(geo, a.material);
    m.name = a.name; m.userData = { ...a.userData, mergedFrom: list.map((x) => x.name) };
    m.position.copy(a.position); m.quaternion.copy(a.quaternion); m.scale.copy(a.scale); m.renderOrder = a.renderOrder;
    m.bindMode = a.bindMode; m.bind(a.skeleton, a.bindMatrix);
    a.parent.add(m);
    for (const x of list) { x.parent.remove(x); x.geometry.dispose(); }
    merged += list.length - 1;
  }
  return merged;
}

// The phone tier's far version of a character (src/render/crowd.js shows it past about 11 m, where a person is some
// 60 px tall or less): one skinned mesh, one draw, instead of the 10 to 20 draws of its parts.  Every part on the main
// skeleton goes in with about a quarter of its triangles (meshoptimizer's simplifier only drops vertices, never moves
// them, so the skin weights stay right) and the colour of its material and picture as a vertex colour; hair cards,
// lashes, brows, eyes and other bits under 16 cm are left out (a pixel or two at that size).
const _avg = new Map();
export function averageColour(m) {
  const c = (m.color ? m.color.clone() : new THREE.Color(1, 1, 1));
  const t = m.map, seen = lookAt(t); if (!seen) return c;
  let a = _avg.get(t.uuid);
  if (!a) {
    a = new THREE.Color(1, 1, 1);
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(seen, 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data;
      // the empty places between the pieces of the picture are black: left out, or a man far away looks nearly black
      // (a picture that is black all over keeps its black).  64 points a side: at 8 the black runs into the pieces
      let r = 0, gg = 0, b = 0, n = 0;
      for (const floor of [24, -1]) {
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128 || d[i] + d[i + 1] + d[i + 2] <= floor) continue; r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
        if (n > d.length / 80) break;      // (a twentieth of the picture)
        r = gg = b = n = 0;
      }
      if (n) a.setRGB(r / n / 255, gg / n / 255, b / n / 255, t.colorSpace === THREE.SRGBColorSpace ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace);
    } catch { /* a picture that cannot be read: the material's colour alone */ }
    _avg.set(t.uuid, a);
  }
  return c.multiply(a);
}
// The phone and the low tier: no part with more triangles than it needs there.  A moustache, beard or hair made of
// hundreds of loose strands (11 000 triangles, as many as a whole body) keeps about a fifth of them; and a computer's
// unpacked models (a skirt of 213 000, a person of 330 000) come down to about what the packed models of a phone have.
// The simplifier drops corners only, so the shape, the pictures and the skin weights stay.
const PART_MOST = { cloth: 7000, body: 12000, strands: 3500 };
async function lighterParts(root) {
  try { await MeshoptSimplifier.ready; } catch { return; }
  const gap = gaps(), list = []; root.traverse((o) => { if (o.isSkinnedMesh && !Array.isArray(o.material) && o.geometry.index && !Object.keys(o.geometry.morphAttributes).length) list.push(o); });
  for (const o of list) {
    const g = o.geometry, n = g.index.count / 3, strands = !o.material.map && /^(moustache|beard|hair)/i.test(o.name) && n > 3000;
    const most = strands ? Math.min(PART_MOST.strands, n * (/^moustache/i.test(o.name) ? 0.18 : 0.35)) : /human\.body/i.test(o.material.name || '') ? PART_MOST.body : PART_MOST.cloth;
    if (n <= most * 1.3) continue;
    const p = g.attributes.position, F = new Float32Array(p.count * 3), want = Math.floor(most) * 3;
    for (let i = 0; i < p.count; i++) { F[i * 3] = p.getX(i); F[i * 3 + 1] = p.getY(i); F[i * 3 + 2] = p.getZ(i); }
    try {
      const idx = new Uint32Array(g.index.array); let [x] = MeshoptSimplifier.simplify(idx, F, 3, want, strands ? 0.04 : 0.01, []);
      if (strands && x.length > want * 2) { const [b] = MeshoptSimplifier.simplifySloppy(idx, F, 3, null, want, 0.05); if (b && b.length >= 3 && b.length < x.length) x = b; }      // (many loose pieces: the careful way cannot join them)
      if (x && x.length >= 3 && x.length < idx.length) keepCorners(g, x);
    } catch { /* as it is */ }
    await gap();      // (a break for the frame)
  }
}
// a geometry with these triangles and only their corners
function keepCorners(g, idx) {
  const at = new Int32Array(g.attributes.position.count).fill(-1), from = []; const out = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (at[v] < 0) { at[v] = from.length; from.push(v); } out[i] = at[v]; }
  for (const [k, a] of Object.entries(g.attributes)) {
    if (a.isInterleavedBufferAttribute) { g.setAttribute(k, a.clone()); }
    const b = g.attributes[k], z = b.itemSize, d = new b.array.constructor(from.length * z);
    for (let i = 0; i < from.length; i++) for (let c = 0; c < z; c++) d[i * z + c] = b.array[from[i] * z + c];
    const q = new THREE.BufferAttribute(d, z, b.normalized); q.gpuType = b.gpuType; g.setAttribute(k, q);
  }
  g.setIndex(new THREE.BufferAttribute(from.length > 65535 ? out : new Uint16Array(out), 1));
}
const FAR_MOST = 7000;
export const HEAD_HAIR = /^hair_?cap/i;
// The patterns of the clothes (stripes, borders) on the far body: one small picture a body, 256 x 128, the skirt in its upper
// half and up to three other cloths under it.  It holds how far each place is from the garment's mean colour (a quarter
// stands for the mean itself, the material's colour is 4), so the corners' colours, and the dyes put on them, count as
// before, and a corner without a place in it (0, 0) is plain.  -> { map, cells: Map(material -> [u0, v0, wide, high, turns, from]) }
const SKIRTS = /^(dhoti|sari|antariya|lungi)/i, WRAPS = /^(uttariya|choli|kavacha|sash)/i;
const TO = new Float32Array(256).map((_, i) => { const x = i / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
const BACK = new Uint8ClampedArray(4097).map((_, i) => { const x = i / 4096; return 255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055); });
// Under them, when there is a head: the head's own picture (render/face_picture.js), as high again
function farPicture(parts, face) {
  const less = face && face.w < 256, W = less ? 192 : 256, H = face ? W : 128, cells = new Map(), rows = less ? [[0, 3, 192, 43, SKIRTS], [0, 49, 62, 46, WRAPS], [65, 49, 62, 46, WRAPS], [130, 49, 62, 46, WRAPS]] : [[0, 4, 256, 58, SKIRTS], [0, 66, 84, 60, WRAPS], [86, 66, 84, 60, WRAPS], [172, 66, 84, 60, WRAPS]];
  let px = null, g = null, cv = null;
  for (const o of parts) {
    const m = o.material, U = o.geometry.attributes.uv, t = m.map, seen = lookAt(t); if (!seen || !U || cells.has(m)) continue; const i = rows.findIndex((r) => r && r[4].test(m.name || '')); if (i < 0) continue;
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let k = 0; k < U.count; k++) { const u = U.getX(k), v = U.getY(k); if (u < a) a = u; if (u > b) b = u; if (v < c) c = v; if (v > d) d = v; }
    a = Math.floor(a + 0.02); c = Math.floor(c + 0.02); const nu = Math.max(1, Math.ceil(b - a - 0.02)), nv = Math.max(1, Math.ceil(d - c - 0.02)); if (nu > 10 || nv > 6) continue;
    const [x, y, w, h] = rows[i]; rows[i] = null;
    try {
      if (!g) { cv = document.createElement('canvas'); cv.width = W; cv.height = H; g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; }
      for (let q = 0; q < nu; q++) for (let r = 0; r < nv; r++) g.drawImage(seen, x + (q * w) / nu, y + (r * h) / nv, w / nu, h / nv);
      const e = g.getImageData(x, y, w, h), avg = averageColour({ map: t }), D = e.data; for (let k = 0; k < D.length; k += 4) { const f = [avg.r, avg.g, avg.b]; for (let z = 0; z < 3; z++) D[k + z] = BACK[Math.min(4096, Math.round((TO[D[k + z]] / Math.max(0.004, f[z])) * 1024))]; D[k + 3] = 255; }
      (px || (px = [])).push([e, x, y]); cells.set(m, [(x + 1) / W, (y + 1) / H, (w - 2) / W, (h - 2) / H, nu, a, nv, c]);
    } catch { /* a picture that cannot be read: its mean colour alone */ }
  }
  if (face) { if (!g) { cv = document.createElement('canvas'); cv.width = W; cv.height = H; g = cv.getContext('2d', { willReadFrequently: true }); } (px || (px = [])).push([new ImageData(face.data, face.w, face.h), 0, W / 2 + 1]); }
  if (!px) return null; const q = BACK[1024]; g.fillStyle = `rgb(${q},${q},${q})`; g.fillRect(0, 0, W, H); for (const [e, x, y] of px) g.putImageData(e, x, y);
  const map = new THREE.CanvasTexture(cv); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 2; if (face) { map.wrapS = THREE.RepeatWrapping; face.place = (u, v) => [u, (W / 2 + 1.5 + v * (face.h - 1)) / H]; } return { map, cells };
}
// The clothes are made with a thickness: an outside and a lining a few millimetres under it.  Thinned each by itself, the
// two came through each other (a blouse in patches of light and dark, a shawl in shreds).  The far body has the outside
// only: a triangle that looks toward the bone it hangs on is lining.
const LINED = /^(choli|kavacha|uttariya|dhoti|sari|sash|antariya|lungi)/i;
function noLining(o, idx) {
  const g = o.geometry, P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, B = o.skeleton.bones, inv = o.skeleton.boneInverses, m = new THREE.Matrix4();
  const at = inv.map((q) => new THREE.Vector3().setFromMatrixPosition(m.copy(q).invert())), nameOf = (b) => (b.userData && b.userData.name) || b.name;
  const pair = (n) => B.findIndex((b) => nameOf(b) === n), hips = pair('DEF-spine'), low = hips < 0 ? null : at[hips].clone().setY(at[hips].y - 1.2);
  const to = B.map((b, i) => { if (/^skirt|^DEF-(thigh|shin|pelvis)/.test(nameOf(b)) && low) return low; const c = b.children.map((x) => B.indexOf(x)).find((k) => k >= 0); return c === undefined ? at[i] : at[c]; });
  const from = B.map((b, i) => (to[i] === low && low ? at[hips] : at[i])), seg = new THREE.Line3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), mid = new THREE.Vector3(), q = new THREE.Vector3();
  const out = []; let bi = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const i = idx[t]; a.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix); b.fromBufferAttribute(P, idx[t + 1]).applyMatrix4(o.bindMatrix); c.fromBufferAttribute(P, idx[t + 2]).applyMatrix4(o.bindMatrix);
    mid.copy(a).add(b).add(c).divideScalar(3); n.copy(b).sub(a).cross(c.sub(a)).normalize(); let w = -1; for (let k = 0; k < 4; k++) if (W.getComponent(i, k) > w) { w = W.getComponent(i, k); bi = I.getComponent(i, k); }
    seg.set(from[bi], to[bi]).closestPointToPoint(mid, true, q); if (n.dot(mid.sub(q).normalize()) > -0.15) out.push(i, idx[t + 1], idx[t + 2]);
  }
  return out.length > idx.length * 0.35 && out.length < idx.length * 0.8 ? new Uint32Array(out) : idx;           // (a garment of one layer keeps all)
}
// The eyes on the far body: each corner has the colour its picture has there (white, iris, pupil), and they are thinned so that the edge of the iris stays
const EYES = /high-?poly/i, eyesOf = new WeakMap();
function eyeColours(o) {
  const U = o.geometry.attributes.uv, t = o.material.map, n = o.geometry.attributes.position.count, out = new Float32Array(n * 3).fill(0.3), seen = lookAt(t); if (!U || !seen) return out;
  try {
    let d = eyesOf.get(t); if (!d) { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(seen, 0, 0, 128, 128); d = g.getImageData(0, 0, 128, 128).data; eyesOf.set(t, d); }
    for (let i = 0; i < n; i++) { const w = (x) => Math.min(127, Math.floor((x - Math.floor(x)) * 128)), k = (w(t.flipY ? 1 - U.getY(i) : U.getY(i)) * 128 + w(U.getX(i))) * 4; for (let c = 0; c < 3; c++) out[i * 3 + c] = TO[d[k + c]] * 0.34; }          // (in the shade of the lids and the lashes, which this body has not: at 0.62, like the whole body's, he stared with two white balls)
  } catch { /* a picture that cannot be read: plain */ }
  return out;
}
function thinEyes(g, colours, most) {
  const p = g.attributes.position, F = new Float32Array(p.count * 3), idx = new Uint32Array(g.index.array); for (let i = 0; i < p.count; i++) { F[i * 3] = p.getX(i); F[i * 3 + 1] = p.getY(i); F[i * 3 + 2] = p.getZ(i); }
  try { const [x] = MeshoptSimplifier.simplifyWithAttributes(idx, F, 3, colours, 3, [3, 3, 3], null, most * 3, 0.2); if (x && x.length >= 3) return x; } catch { /* as they are */ } return idx;
}
// A thinned face keeps some corners from inside the lids and the mouth.  Their normals look into the head, and the low sun lit the cheek under the eye and the lips as white spots: a corner whose normal
// is more than 50 degrees off the faces round it takes theirs
function trueNormals(g, idx) {
  const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = (v) => ((Math.round(p.getX(v) * 5000) + 65536) * 131072 + Math.round(p.getY(v) * 5000) + 65536) * 131072 + Math.round(p.getZ(v) * 5000) + 65536, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), out = new Map();
  for (let i = 0; i < idx.length; i += 3) { a.fromBufferAttribute(p, idx[i]); b.fromBufferAttribute(p, idx[i + 1]).sub(a); c.fromBufferAttribute(p, idx[i + 2]).sub(a); b.cross(c); for (let k = 0; k < 3; k++) { const q = key(idx[i + k]); if (!sum.has(q)) sum.set(q, new THREE.Vector3()); sum.get(q).add(b); } }
  for (const v of idx) { if (out.has(v)) continue; const t = sum.get(key(v)), l = t.length(); if (l > 0 && a.fromBufferAttribute(n, v).normalize().dot(t) < 0.64 * l) out.set(v, t.clone().multiplyScalar(1 / l)); }
  return out;
}
// Gold and steel shine on the far body as on the whole one: which corners are metal is written in them (Karna's golden mail beside the speaker turned to pale plastic in the light body).  One shader for all of them, instead of the plain one
export function shining(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float shine;\nvarying float vShine;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShine = shine;');
    // (red, blue and green dyes are plant dyes in the sun, as on the whole body near by, render/people_look.js: beside it the simple one was a poster)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShine;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float l = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ), q = diffuseColor.g / max( diffuseColor.r, 0.001 ), keep = smoothstep( 0.1, 0.22, q ) * ( 1.0 - smoothstep( 1.05, 1.3, q ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( l ), mix( PLANT, 0.06, keep ) * ( 1.0 - vShine ) * ( 1.0 - 0.7 * smoothstep( 6.5, 9.5, length( vViewPosition ) ) ) ); }`.replace('PLANT', TUNE[0].w.toFixed(3)))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.28, vShine);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1.0, vShine);');
  };
  m.customProgramCacheKey = () => 'far_shine'; return m;
}
// The same head's picture with its dark hair, brows, moustache and beard in grey (an old one of the endings has the body of his young days, game/ending_scene.js): his own material
export function greyFace(mesh, grey = [0.36, 0.35, 0.34]) {
  const G = mesh.geometry.userData, m = mesh.material, r = (G.runs || []).find((x) => x.head && SKIN.test(x.mat)), cv = m.map && m.map.image; if (!G.face || !r || !cv || !cv.getContext) return null;
  const { eye, low, high } = G.face, c = document.createElement('canvas'), W = (c.width = cv.width), H = (c.height = cv.height), g = c.getContext('2d'), top = W / 2 + 1, h = H - top; g.drawImage(cv, 0, 0); const e = g.getImageData(0, top, W, h), D = e.data, one = TO[BACK[1024]], up = grey.map((x, q) => x / Math.max(0.004, r.head[q])), to = up.map((x) => one * x * Math.min(1, 3.9 / Math.max(...up)));          // (the picture holds four times his skin and no more: all three colours less, else a grey brow is green)
  for (let y = 0; y < h; y++) { const at = high - ((y - 0.5) / (h - 2)) * (high - low); for (let x = 0; x < W; x++) { if (Math.abs(at - eye) < 0.013 && Math.abs(x / W - 0.5) < 0.18) continue; const i = (y * W + x) * 4, l = (0.3 * TO[D[i]] + 0.6 * TO[D[i + 1]] + 0.1 * TO[D[i + 2]]) / one, k = Math.min(1, Math.max(0, (0.5 - l) / 0.2)); if (k > 0) for (let q = 0; q < 3; q++) { const v = TO[D[i + q]] * (1 - k) + k * to[q]; D[i + q] = BACK[Math.min(4096, Math.round(v * 4096))]; } } }
  g.putImageData(e, 0, top); const map = m.map.clone(); map.source = new THREE.Source(c); map.needsUpdate = true; const own = shining(m.clone()); own.map = map; own.addEventListener('dispose', () => map.dispose()); mesh.material = own; return own;
}
// fine: the same body for a figure that is looked at from a few metres (game/onlookers.js), on every quality step
export async function farBody(root, fine = false) {
  try { await MeshoptSimplifier.ready; } catch { return null; }
  const gap = gaps(); root.updateMatrixWorld(true);
  const skinned = []; root.traverse((o) => { if (o.isSkinnedMesh && o.name !== 'far_body' && !o.userData.joined && o.geometry.index && !Array.isArray(o.material)) skinned.push(o); });
  if (skinned.length < 2) return null;
  const keyOf = (o) => o.skeleton.uuid + '#' + o.bindMatrix.elements.map((v) => v.toFixed(4)).join(',') + '#' + o.matrixWorld.elements.map((v) => v.toFixed(4)).join(',');
  const tally = new Map(); for (const o of skinned) tally.set(keyOf(o), (tally.get(keyOf(o)) || 0) + 1);
  const main = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const size = new THREE.Vector3(), hide = skinned.filter((o) => keyOf(o) === main);
  const parts = skinned.filter((o) => {
    if (!hide.includes(o)) return false;
    const m = o.material, name = (m.name || '') + ' ' + o.name;
    if (m.transparent || /card|lash|brow|cornea|eye|^peacock/i.test(name)) return false;
    if (HEAD_HAIR.test(name)) return true;          // (a small head's hair is 15 cm: Champa and Radha were bald from a few metres away)
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); g.boundingBox.getSize(size);
    return Math.max(size.x, size.y, size.z) >= 0.16;
  });
  if (!parts.length) return null;
  // his own bow and spear come last: they can be put away while he holds something else (acting.js), and are left off then (render/crowd.js awayFar)
  const rank = (o) => (/^Spear(Wood|Steel)/.test(baseName(o.material)) ? 2 : /^bow$/.test(o.name) ? 1 : 0), loose = [];
  parts.sort((a, b) => rank(a) - rank(b));
  const eyes = skinned.find((o) => keyOf(o) === main && EYES.test(o.material.name || '')); if (eyes) parts.unshift(eyes);          // (the simple face had two holes: beside a speaker it is seen from two metres)
  const P = [], N = [], SI = [], SW = [], C = [], T = [], U = [], S = [], I = [], runs = [];
  // his face, his beard and the edge of his hair as a picture round the head; hair that is only strands has its size from them (render/far_hair.js)
  const own = (o) => hide.includes(o), nameIn = (o) => (o.material.name || '') + ' ' + o.name, skinPart = parts.find((o) => SKIN.test(o.material.name || '')), hairy = skinned.filter((o) => own(o) && (HAIR.test(o.material.name || '') || /lash|brow/i.test(nameIn(o)))), order = (o) => (/lash/i.test(nameIn(o)) ? 1 : /brow/i.test(nameIn(o)) ? 0 : /_cap/i.test(nameIn(o)) ? 3 : /cards/i.test(nameIn(o)) ? 4 : 2);
  let face = null; const strands = hairy.filter((o) => order(o) === 4);
  if (skinPart && window.__facepic !== 0) try { const m = skinPart.material; const ask = { size: RQ.low ? SIZES.low : SIZES.full, skin: skinPart, eyes, over: hairy.slice().sort((a, b) => order(a) - order(b)), mean: averageColour(m), look: lookAt, gain: (o) => [o.material.color.r, o.material.color.g, o.material.color.b].map((c) => (o === eyes ? c * 0.9 : c)) }; face = await faceAway(ask); if (face === undefined) face = await inSteps('char_face', facePicture(ask), gap); } catch (e) { console.warn('face picture', e); }
  // (his beard and the shells of his hair are in the picture now: what the street's people make theirs from is kept aside)
  const aside = new Set(face ? parts.filter((o) => /_shell/i.test(o.material.name || '')) : []), more = [], over = face ? hairOver(face, strands, skinPart.bindMatrix, parts.some((o) => /^(veil|turban)/i.test(o.material.name || '')) ? 0.012 : 0.002) : null;
  const pic = farPicture(parts, face), q0 = new THREE.Vector3();
  let base = 0; await gap();
  // about a quarter of the triangles (the phone tier's low step, RQ.low: an eighth), and never more than FAR_MOST in all:
  // the unpacked models of a computer have ten times those of a phone, and nine people far off were 249 000 triangles
  const all = parts.reduce((n, o) => n + o.geometry.index.count / 3, 0), rough = RQ.low && !fine, headed = (o) => face && (o === skinPart || o === eyes || HEAD_HAIR.test(o.material.name || '')), share = Math.min(rough ? 0.12 : 0.25, FAR_MOST / all);
  for (const o of parts) {
    await gap(); const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    if (!nor || !si || !sw) continue;
    const n = g.index.count, seeing = o === eyes ? eyeColours(o) : null, metal = (o.material.metalness || 0) > 0.5 ? 255 : 0;
    let idx = seeing ? thinEyes(g, seeing, rough ? 110 : 220) : new Uint32Array(g.index.array); if (LINED.test(o.material.name || '')) idx = noLining(o, idx);
    if (n / 3 > 400 && !seeing) {
      const F = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { F[i * 3] = pos.getX(i); F[i * 3 + 1] = pos.getY(i); F[i * 3 + 2] = pos.getZ(i); }
      // (corners split along the seams of the picture are one here, where no picture is laid on: each side of a seam was thinned for itself, and the background shone through as dark points)
      if (!(pic && pic.cells.get(o.material))) { const at = new Map(); const one = new Uint32Array(pos.count); for (let i = 0; i < pos.count; i++) { const k = ((Math.round(F[i * 3] * 2e4) + 65536) * 131072 + Math.round(F[i * 3 + 1] * 2e4) + 65536) * 131072 + Math.round(F[i * 3 + 2] * 2e4) + 65536; let j = at.get(k); if (j === undefined) at.set(k, (j = i)); one[i] = j; } const l = []; for (let t = 0; t < idx.length; t += 3) { const a = one[idx[t]], b = one[idx[t + 1]], c = one[idx[t + 2]]; if (a !== b && b !== c && c !== a) l.push(a, b, c); } idx = new Uint32Array(l); }
      const want = aside.has(o) ? 900 : Math.max(rough ? 150 : 300, Math.floor((n * share) / 3)) * 3;
      try {
        let lod; if (o === skinPart && face) {
          // (the nose, the lids and the lips keep their corners.  Last, how far round the head a corner is: across a wide triangle his picture is drawn straight and lies askew, on the lightest step his hair lay on his forehead in black wedges.
          // The head and the rest one after the other, the ring between them stays: in one piece this held the page 2.5 times as long as the plain way)
          const w = new Float32Array(pos.count * 5), top = [], rest = [], head = (i) => F[i * 3 + 1] > face.low; for (let i = 0; i < pos.count; i++) if (head(i)) { w[i * 5] = nor.getX(i); w[i * 5 + 1] = nor.getY(i); w[i * 5 + 2] = nor.getZ(i); q0.fromBufferAttribute(pos, i).applyMatrix4(o.bindMatrix); const p = face.at(q0.x, q0.y, q0.z); if (p) { w[i * 5 + 3] = Math.abs(p[0] - 0.5); w[i * 5 + 4] = p[1]; } }
          for (let t = 0; t < idx.length; t += 3) (head(idx[t]) && head(idx[t + 1]) && head(idx[t + 2]) ? top : rest).push(idx[t], idx[t + 1], idx[t + 2]);
          const e = rough ? 0.8 : 0.35, few = Math.min(top.length, (rough ? 780 : 870) * 3), less = Math.min(rest.length, Math.max(900, want + (rough ? 1200 : 0) - few)), ring = ['LockBorder', 'Sparse']; await gap();
          const [x] = few ? MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(top), F, 3, w, 5, [e, e, e, e, e], null, few, rough ? 0.12 : 0.05, ring) : [[]]; await gap(); const [y] = less ? MeshoptSimplifier.simplify(new Uint32Array(rest), F, 3, less, 0.04, ring) : [[]]; lod = new Uint32Array(x.length + y.length); lod.set(x); lod.set(y, x.length); }
        else [lod] = MeshoptSimplifier.simplify(idx, F, 3, want, rough ? 0.04 : 0.02, []);
        if (lod.length > want * 2) { const [b] = MeshoptSimplifier.simplifySloppy(idx, F, 3, null, want, 0.05); if (b && b.length >= 3 && b.length < lod.length) lod = b; }      // (many loose pieces: the careful way cannot join them)
        if (lod && lod.length >= 3) idx = lod;
      } catch { /* keep all */ }
    }
    await gap(); const turned = n / 3 > 400 && !seeing && SKIN.test(o.material.name || '') ? trueNormals(g, idx) : null;
    await gap(); const remap = new Map(); const col = averageColour(o.material);
    const v0 = base, sight = [], cell = (pic && pic.cells.get(o.material)) || null, uv = cell && g.attributes.uv;
    const head = headed(o), sc = face && averageColour(skinPart.material).multiplyScalar(face.k), q = new THREE.Vector3(), put = o === skinPart || seeing ? null : over;
    const spot = head ? (v) => { q.fromBufferAttribute(pos, v).applyMatrix4(o.bindMatrix); return face.at(q.x, q.y, q.z); } : null, to = aside.has(o) ? more : I;
    for (let t = 0; t < idx.length; t += 3) {
      // (a triangle of the head has its place on the head's picture, one across its seam at the back beside it)
      let on = null; if (head) { on = [spot(idx[t]), spot(idx[t + 1]), spot(idx[t + 2])]; if (!(on[0] && on[1] && on[2])) on = null; else { const w = on.map((x) => x[0]); if (Math.max(...w) - Math.min(...w) > 0.5) for (const x of on) if (x[0] < 0.5) x[0] += 1; } }
      for (let k3 = 0; k3 < 3; k3++) {
        const v = idx[t + k3], p = on && on[k3], key = v * 4 + (p ? (p[0] > 1 ? 2 : 1) : 0);
        if (!remap.has(key)) {
          remap.set(key, base + remap.size); q.fromBufferAttribute(pos, v); if (put && head) put(q);
          P.push(q.x, q.y, q.z); const z = turned && turned.get(v); if (z) N.push(z.x, z.y, z.z); else N.push(nor.getX(v), nor.getY(v), nor.getZ(v));
          SI.push(si.getX(v), si.getY(v), si.getZ(v), si.getW(v)); SW.push(sw.getX(v), sw.getY(v), sw.getZ(v), sw.getW(v));
          S.push(metal); U.push(g.attributes.under ? g.attributes.under.array[v] : 0); if (p) C.push(sc.r, sc.g, sc.b); else if (seeing) C.push(seeing[v * 3], seeing[v * 3 + 1], seeing[v * 3 + 2]); else C.push(col.r, col.g, col.b);
          if (p) T.push(...face.place(p[0], p[1])); else if (cell) T.push(cell[0] + cell[2] * Math.min(1, Math.max(0, (uv.getX(v) - cell[5]) / cell[4])), cell[1] + cell[3] * Math.min(1, Math.max(0, (uv.getY(v) - cell[7]) / cell[6]))); else T.push(0, 0);
          if (seeing) sight.push(seeing[v * 3], seeing[v * 3 + 1], seeing[v * 3 + 2]);
        }
        to.push(remap.get(key));
      }
    }
    base += remap.size;
    if (base > v0 && rank(o)) { o.userData.farLoose = loose.length; loose.push({ v0, v1: base }); }
    if (base > v0) runs.push({ v0, v1: base, mat: seeing ? 'far_eyes' : baseName(o.material), name: seeing ? 'far_eyes' : (o.userData && o.userData.name) || o.name || '', c: [col.r, col.g, col.b], cell, ...(head ? { head: [sc.r, sc.g, sc.b] } : {}), ...(seeing ? { sight } : {}) });          // (which corners are the skirt's, the skin's: dye.js)
  }
  if (!I.length) return null;
  // long beards, locks and braids: what hangs below the head's picture, as one sheet
  if (face) for (const o of strands) { await gap(); const h = hanging(face, o, rough); if (!h) continue; const c = averageColour(o.material), v0 = base; for (let i = 0; i < h.P.length; i += 3) { const k = h.shade[i / 3]; P.push(h.P[i], h.P[i + 1], h.P[i + 2]); N.push(h.N[i], h.N[i + 1], h.N[i + 2]); C.push(c.r * k, c.g * k, c.b * k); T.push(0, 0); S.push(0); U.push(0); } SI.push(...h.SI); SW.push(...h.SW); for (const v of h.I) I.push(v + v0); base += h.P.length / 3; runs.push({ v0, v1: base, mat: baseName(o.material), name: (o.userData && o.userData.name) || o.name || '', c: [c.r, c.g, c.b], cell: null, hangs: true }); }
  const geo = new THREE.BufferGeometry(); geo.userData.runs = runs; if (face) geo.userData.face = { eye: face.eye, low: face.low, high: face.high, big: face.big }; if (more.length) geo.userData.aside = more; geo.userData.bald = skinned.some((o) => HEAD_HAIR.test(o.material.name || '')) && !runs.some((r) => HEAD_HAIR.test(r.mat)); if (loose.length) geo.userData.loose = loose;          // (bald: for the check in test_sharp.mjs)
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); if (pic) geo.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); geo.setIndex(I);
  if (U.some((u) => u !== 0)) geo.setAttribute('under', new THREE.BufferAttribute(new Int8Array(U), 1, true));
  geo.setAttribute('shine', new THREE.BufferAttribute(new Uint8Array(S), 1, true));
  const a = parts[0];
  const mesh = new THREE.SkinnedMesh(geo, shining(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, name: 'far_body', ...(pic ? { map: pic.map, color: new THREE.Color(4, 4, 4) } : {}) })));
  mesh.name = 'far_body'; mesh.frustumCulled = false; mesh.visible = false; mesh.castShadow = false; mesh.receiveShadow = true;
  mesh.position.copy(a.position); mesh.quaternion.copy(a.quaternion); mesh.scale.copy(a.scale);
  mesh.bind(a.skeleton, a.bindMatrix);
  a.parent.add(mesh);
  return { mesh, hide };
}

// A soft dark patch under the feet: the contact shadow that keeps a person on the ground (also where the sun's
// shadow is off or far from them).
let blobTex = null;
function contactShadow(rig) {
  if (!blobTex) {
    const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d'); const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    r.addColorStop(0, 'rgba(0,0,0,0.85)'); r.addColorStop(0.35, 'rgba(0,0,0,0.55)'); r.addColorStop(0.7, 'rgba(0,0,0,0.15)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, S, S); blobTex = new THREE.CanvasTexture(cv);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: blobTex, transparent: true, depthWrite: false, opacity: RQ.light ? 0.85 : 0.62, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  }));
  m.scale.set(0.75, 1, 0.62); m.position.y = rig.footY + 0.02; m.name = 'contact_shadow'; m.renderOrder = -3;
  rig.root.add(m); rig.contact = m;
}

// Hang every rigid mesh on the nearest suitable bone so it follows the walk.
// Big pieces (dhoti, sash, shawl, bow) go on the spine; small ones (armlets, bracers, rings) on the nearest bone.
function hangRigidParts(root, bones) {
  root.updateMatrixWorld(true);
  const hang = HANG_BONES.map((n) => bones[n]).filter(Boolean);
  if (!hang.length) return;
  const rigid = [];
  root.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) rigid.push(o); });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), seg = new THREE.Line3(), q = new THREE.Vector3(), size = new THREE.Vector3();
  for (const o of rigid) {
    const box = new THREE.Box3().setFromObject(o); box.getCenter(c); box.getSize(size);
    const big = Math.max(size.x, size.y, size.z) > 0.33;
    let best = null, bd = 1e9;
    for (const bn of hang) {
      if (big && !(bn.userData.name || bn.name).startsWith('DEF-spine')) continue;
      bn.getWorldPosition(a);
      const child = bn.children.find((k) => k.isBone);
      if (child) child.getWorldPosition(b); else b.copy(a).add(new THREE.Vector3(0, 0.1, 0));
      seg.set(a, b); seg.closestPointToPoint(c, true, q);
      const d = q.distanceTo(c);
      if (d < bd) { bd = d; best = bn; }
    }
    if (best && bd < 0.4) best.attach(o);
  }
}

// The glb keeps the body in its rest pose (arms out, an "A pose"), but the armlets, bracers and bangles were placed
// on the posed body in Blender (arms down, forearms a little forward).  So the arms are turned to where those pieces
// are: the upper arm toward the armlet, the forearm toward the bracer or bangle.  Without such pieces the arms hang
// down at the sides.  Some helper bones of the rig hang on the rig root (elbow, knee); they are hung on the limb
// first, and the shoulder helper turns half way, so the skin does not tear.
function centreOf(root, re) {
  let found = null;
  root.traverse((o) => { if (!found && o.isMesh && !o.isSkinnedMesh && re.test(o.userData.name || o.name)) found = o; });
  return found ? new THREE.Box3().setFromObject(found).getCenter(new THREE.Vector3()) : null;
}
function aimBone(root, bone, childBone, target, halfHelper) {
  const a = bone.getWorldPosition(new THREE.Vector3()), b = childBone.getWorldPosition(new THREE.Vector3());
  const turnW = new THREE.Quaternion().setFromUnitVectors(b.sub(a).normalize(), target.clone().normalize());
  const wq = bone.getWorldQuaternion(new THREE.Quaternion()), pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pq.invert().multiply(turnW.clone().multiply(wq)));
  root.updateMatrixWorld(true);
  if (halfHelper && halfHelper.parent) {        // half the turn, about the joint
    const parent = halfHelper.parent, pivot = new THREE.Object3D();
    root.add(pivot); pivot.position.copy(root.worldToLocal(a.clone())); pivot.updateMatrixWorld(true);
    pivot.attach(halfHelper);
    pivot.quaternion.copy(new THREE.Quaternion().slerp(turnW, 0.5)); pivot.updateMatrixWorld(true);
    parent.attach(halfHelper); root.remove(pivot); root.updateMatrixWorld(true);
  }
}
function poseArms(root, bones) {
  root.updateMatrixWorld(true);
  for (const side of ['L', 'R']) {
    for (const [h, limb] of [['DEF-elbow-helper.', 'DEF-upper_arm.%.001'], ['DEF-knee-helper.', 'DEF-thigh.%.001']]) {
      const hb = bones[h + side], lb = bones[limb.replace('%', side)];
      if (hb && lb) lb.attach(hb);
    }
  }
  root.updateMatrixWorld(true);
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    const up = bones['DEF-upper_arm.' + side], fore = bones['DEF-forearm.' + side], hand = bones['DEF-hand.' + side];
    if (!up || !fore || !up.parent) continue;
    const armlet = centreOf(root, new RegExp('^armlet_' + side + '$'));
    const wrist = centreOf(root, new RegExp('^(bracer|bangle)s?_' + side + '$'));
    const shoulder = up.getWorldPosition(new THREE.Vector3());
    let dir = armlet ? armlet.clone().sub(shoulder) : null;
    if (!dir || dir.y > -0.02) dir = new THREE.Vector3(sx * Math.sin(0.2), -Math.cos(0.2), 0.04);
    aimBone(root, up, fore, dir, bones['DEF-shoulder-helper.' + side]);
    if (hand) {
      const elbow = fore.getWorldPosition(new THREE.Vector3());
      let fdir = wrist ? wrist.clone().sub(elbow) : null;
      if (!fdir || fdir.y > -0.02) fdir = new THREE.Vector3(sx * 0.05, -0.95, 0.25);
      aimBone(root, fore, hand, fdir);
    }
  }
}

function relaxForearms(root, bones) {
  root.updateMatrixWorld(true);
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    const fore = bones['DEF-forearm.' + side], hand = bones['DEF-hand.' + side];
    if (fore && hand && fore.parent) aimBone(root, fore, hand, new THREE.Vector3(sx * 0.06, -0.96, 0.22));
  }
}

// The height of the person (name tag, head, seat on a horse): the top of the bounding box, but no more than 0.3 m over
// the base of the head bone, so a spear or a bow held up (the armoury master's spear: 2.54 m) does not count
// (turbans and crowns stay inside the 0.3 m).
function bodyHeight(root, bones, box) {
  const h = box.max.y - box.min.y, head = bones['DEF-spine.006'];
  if (!head) return h;
  root.updateMatrixWorld(true);
  const y = head.getWorldPosition(new THREE.Vector3()).y - box.min.y;
  return y > 0.8 ? Math.min(h, y + 0.3) : h;
}

// A built character is read, merged and painted once and kept; every person who wears it is a copy that shares its
// meshes, pictures and clips (a crowd of eight guards was eight times the same 10 MB of pictures on the graphics card,
// and none was ever let go).  Each copy has its own bones and its own materials, so one can be dyed, hurt or undressed
// without the others.  The bodies nobody has worn for a while are let go (KEEP), so a long game does not fill the memory.
const store = new Map();               // url -> { ready, url, copies: Set<WeakRef>, used }
const KEEP = () => (RQ.phone ? Math.min(RQ.low ? 8 : 14, memory.row.bodies) : 40);
export const bodies = { loads: 0, copies: 0, dropped: 0, get kept() { return store.size; }, get list() { return [...store.values()].map((e) => ({ url: e.url, worn: worn(e) })); } };
const inWorld = (o) => { let p = o; while (p.parent) p = p.parent; return p.isScene === true; };
function worn(e) { let n = 0; for (const w of e.copies) { const r = w.deref(); if (!r) e.copies.delete(w); else if (inWorld(r.root)) n++; } return n; }
function tidy(most = KEEP()) {
  if (store.size <= most) return;
  const now = performance.now();
  for (const e of [...store.values()].sort((a, b) => a.used - b.used)) {
    if (store.size <= most) break;
    if (!e.body || now - e.used < 20000 || worn(e)) continue;
    store.delete(e.url); bodies.dropped++;
    // (a copy still kept somewhere, a guard sent home, comes back: its meshes and pictures are sent to the card again)
    const tex = new Set();
    e.body.root.traverse((o) => {
      if (!o.isMesh) return; o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) for (const v of Object.values(m)) if (v && v.isTexture) tex.add(v);
    });
    for (const t of tex) t.dispose();
  }
}
letGo('people', () => { const n = store.size; tidy(3); return n - store.size; });
// (a long job in pieces of some milliseconds, a frame between them)
async function inSteps(name, it, gap) { for (;;) { const t = performance.now(); let r; do r = it.next(); while (!r.done && performance.now() - t < 4); span(name, performance.now() - t); if (r.done) return r.value; await gap(); } }
async function readBody(url, colours, copies) {
  const g = await new Promise((ok, fail) => gltf.load(url, ok, undefined, fail));
  const root = g.scene, gap = gaps(1); await gap();
  if (window.__clean !== 0 && !(await edgesAway(root))) await inSteps('char_edges', cleanSteps(root), gap);          // (hairlines and sleeves without steps)
  timed('char_merge', () => { mergeSkinned(root); paint(root, colours || {}); rimLight(root); });     // (the rim: render/feel_look.js; the copies keep it)
  await gap(); if (RQ.light) await lighterParts(root);
  await gap(); timed('char_under', () => markBody(root));          // (which skin lies under his dhoti: render/under_cloth.js)
  await gap(); const tf = performance.now();
  const far = RQ.light ? await farBody(root) : null;
  span('char_far_body', performance.now() - tf);
  if (far) { far.mesh.userData.far = true; for (const o of far.hide) o.userData.farHide = true; }
  await gap(); const bringMarks = markPeople(root, kindOf); await gap();
  if (RQ.light) joinParts(root); await gap();
  bringMarks(copies);
  root.updateMatrixWorld(true);
  const clips = (g.animations || []).filter((c) => c.tracks.length); lapCloth(root, clips);          // (seated on the ground: the cloth falls over the knees)
  return { root, clips, far: !!far };
}
// a copy: its own nodes, bones (one skeleton for the parts that shared one) and materials; the same meshes and pictures
function copyBody(src) {
  const pair = new Map();
  const twin = (o) => { const c = o.clone(false); pair.set(o, c); for (const k of o.children) c.add(twin(k)); return c; };
  const root = twin(src.root); const skel = new Map(), mats = new Map();
  const mat = (m) => {
    let c = mats.get(m); if (c) return c;
    c = m.clone(); if (Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile')) c.onBeforeCompile = m.onBeforeCompile;
    if (Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey')) c.customProgramCacheKey = m.customProgramCacheKey;
    if (m.forceSinglePass) c.forceSinglePass = true;
    mats.set(m, c); return c;
  };
  let far = null; const hide = [], join = [];
  for (const [o, c] of pair) {
    if (o.isMesh && !o.userData.joined) c.material = Array.isArray(o.material) ? o.material.map(mat) : mat(o.material);
    if (o.isSkinnedMesh) {
      let s = skel.get(o.skeleton);
      if (!s) { s = new THREE.Skeleton(o.skeleton.bones.map((b) => pair.get(b) || b), o.skeleton.boneInverses); skel.set(o.skeleton, s); }
      c.bind(s, o.bindMatrix);
      // (the ball round it, for what is in the picture: every corner through its bones, asked once for a body.  It goes with the hips: one who lies or sits has it where he lies)
      c.computeBoundingSphere = function () { this.boundingSphere = ballOf(this, o); };
    }
    if (o.userData.joined) join.push([o, c]);
    if (o.userData.far) far = c; if (o.userData.farHide) hide.push(c);
  }
  for (const [o, c] of join) wireJoined(c, o.parts.map((p) => pair.get(p)));
  wireUnder(root);
  return { root, far: far ? { mesh: far, hide } : null };
}

// a person taken out of the world: his bones' picture on the graphics card goes (made again if he comes back)
export function releaseBody(rig) { if (rig && rig.root) rig.root.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); }); }

// read a character in without anybody wearing it yet (src/game/preload.js)
export async function prepareCharacter(url, colours) { const e = entryOf(url, colours); await e.ready; e.used = performance.now(); }
export const bodiesKept = () => KEEP();
function entryOf(url, colours) {
  let e = store.get(url);
  if (!e) {
    e = { url, copies: new Set(), used: performance.now(), body: null, ready: null }; store.set(url, e); bodies.loads++;
    e.ready = readBody(url, colours, e.copies).then((b) => { e.body = b; return b; });
    e.ready.catch(() => store.delete(url));
  }
  return e;
}
export async function loadCharacter(url, colours) {
  const e = entryOf(url, colours);
  const src = await e.ready; e.used = performance.now(); bodies.copies++;
  const { root, far } = copyBody(src); const clips = src.clips;
  peopleLook(root, kindOf); rimLight(root);                 // (a material's copy loses its defines: the rim again, render/feel_look.js)
  const rig = dressRig(root, far, clips, e); softSkin(root, rig.height); e.copies.add(new WeakRef(rig)); tidy();
  return rig;
}
// a woman's and a child's skin is smoother (render/people_look.js knows it by this roughness: no uniform and no shader more)
function softSkin(root, height) {
  let soft = height < 1.5; const skins = []; root.traverse((o) => { if (!o.isMesh) return; for (const m of [o.material].flat()) { if (/^(choli|blouse|sari)/i.test(m.name || '')) soft = true; if (SKIN.test(baseName(m))) skins.push(m); } });
  if (soft) for (const m of skins) m.roughness = 0.64;
}
function dressRig(root, far, clips, e = {}) {
  const bones = {};
  root.traverse((o) => { if (o.isBone) bones[o.userData.name || o.name] = o; });   // GLTFLoader drops the dots from names; userData keeps them
  if (clips.length) {
    hangRigidParts(root, bones);   // any piece that is not skinned still follows its bone
    // (how tall: every corner of every garment through its bones, a tenth of a second on a small phone; asked once for a body, his copies stand the same)
    const tall = e.tall || (e.tall = (() => { const box = new THREE.Box3().setFromObject(root); return { height: bodyHeight(root, bones, box), footY: box.min.y }; })());
    const rig = { root, bones, height: tall.height, footY: tall.footY, rest: {} };
    rig.anim = makeAnimator(root, clips, root.userData.rathayuga_clips || {});
    contactShadow(rig);
    rig.far = far; track(rig);
    return rig;
  }
  poseArms(root, bones);         // 1. the arms where Blender posed them, so the armlets and bracers fit
  hangRigidParts(root, bones);   // 2. hang the rigid pieces on the bones
  relaxForearms(root, bones);    // 3. then let the forearms hang naturally; the bracers go with them
  const box = new THREE.Box3().setFromObject(root);
  const rig = { root, bones, height: bodyHeight(root, bones, box), footY: box.min.y, rest: {} };
  for (const n of ['DEF-thigh.L', 'DEF-thigh.R', 'DEF-shin.L', 'DEF-shin.R', 'DEF-upper_arm.L', 'DEF-upper_arm.R', 'DEF-forearm.L', 'DEF-forearm.R', 'DEF-spine.003', 'DEF-foot.L', 'DEF-foot.R']) {
    if (bones[n]) rig.rest[n] = bones[n].quaternion.clone();
  }
  contactShadow(rig);
  rig.far = far; track(rig);
  return rig;
}

// ---------------------------------------------------------------- clips (AnimationMixer)
// Speeds used when a .glb has clips but no speed table (m/s, as pipeline/anim.py makes them for men).
const DEFAULT_SPEED = { walk: 1.4, run: 4.5, sprint: 7.5, carry: 1.1, crouch_walk: 0.9 };
const LOCO = ['walk', 'run', 'sprint'];

function makeAnimator(root, clips, meta) {
  const mixer = new THREE.AnimationMixer(root);
  const by = {}; for (const c of clips) by[c.name] = c;
  const A = { mixer, by, meta, act: {}, w: {}, phase: Math.random(), lastT: null, lastPos: null, speed: 0, override: null, loco: [] };
  const add = (n) => {
    if (!by[n] || A.act[n]) return;
    const a = mixer.clipAction(by[n]);
    const loop = meta[n] ? meta[n].loop !== false : !/^bow_draw|^bow_release/.test(n);
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop;
    a.play(); a.setEffectiveWeight(0); A.act[n] = a; A.w[n] = 0;
  };
  add('idle');
  for (const n of LOCO) if (by[n]) {
    add(n);
    const d = by[n].duration, v = (meta[n] && meta[n].speed) || DEFAULT_SPEED[n];
    A.act[n].timeScale = 0;                         // their time is set from the shared phase
    A.loco.push({ n, v, d, stride: v * d });
  }
  A.loco.sort((a, b) => a.v - b.v);
  if (A.act.idle) { A.act.idle.time = Math.random() * by.idle.duration; A.w.idle = 1; A.act.idle.setEffectiveWeight(1); }
  else if (A.loco.length) A.w[A.loco[0].n] = 1;
  return A;
}

// target weights for a speed: idle below a slow walk, then walk -> run -> sprint by speed
function locoWeights(A, s) {
  const w = {}; for (const n in A.w) w[n] = 0;
  const L = A.loco;
  if (!L.length) { if ('idle' in w) w.idle = 1; return w; }
  const k = Math.min(1, Math.max(0, (s - 0.08) / (0.45 * L[0].v)));       // 0 standing .. 1 walking
  if ('idle' in w) w.idle = 1 - k;
  const moving = 'idle' in w ? k : 1;
  if (s <= L[0].v) { w[L[0].n] = moving; return w; }
  for (let i = 0; i < L.length - 1; i++) {
    if (s <= L[i + 1].v) { const f = (s - L[i].v) / (L[i + 1].v - L[i].v); w[L[i].n] = moving * (1 - f); w[L[i + 1].n] = moving * f; return w; }
  }
  w[L[L.length - 1].n] = moving; return w;
}

function updateAnimator(rig, hintSpeed) {
  const A = rig.anim;
  const now = performance.now() / 1000;
  const dt = A.lastT === null ? 0 : Math.min(0.25, Math.max(0, now - A.lastT)); A.lastT = now;
  const p = rig.root.getWorldPosition(new THREE.Vector3());
  let s = A.speed;
  if (A.lastPos && dt > 1e-4) {
    const d = Math.hypot(p.x - A.lastPos.x, p.z - A.lastPos.z) / dt;
    if (d < 25) s = d;                              // a jump (floating origin shift, teleport) is not a speed
  } else if (hintSpeed !== null) s = hintSpeed;
  A.lastPos = p;
  A.speed += (s - A.speed) * Math.min(1, dt * 10);
  if (A.override) {                                 // a one-off clip (bow, talk, sit ...) chosen by the page
    for (const n in A.w) A.w[n] += ((n === A.override ? 1 : 0) - A.w[n]) * Math.min(1, dt * 8);
  } else {
    const tw = locoWeights(A, A.speed);
    for (const n in A.w) A.w[n] += ((tw[n] || 0) - A.w[n]) * Math.min(1, dt * 6);
  }
  // one shared phase for the gait clips: it advances by the distance walked over the blended stride
  let wl = 0, stride = 0;
  for (const c of A.loco) { wl += A.w[c.n]; stride += A.w[c.n] * c.stride; }
  stride = wl > 1e-3 ? stride / wl : (A.loco[0] ? A.loco[0].stride : 1);
  const sp = Math.max(A.speed, A.loco.length && A.speed > 0.08 ? 0.5 * A.loco[0].v : 0);   // a slow shuffle still steps
  A.phase = (A.phase + (dt * sp) / stride) % 1;
  for (const c of A.loco) A.act[c.n].time = A.phase * c.d;
  let sum = 0; for (const n in A.w) sum += A.w[n];
  for (const n in A.w) A.act[n].setEffectiveWeight(sum > 1e-6 ? A.w[n] / sum : 0);
  A.mixer.update(dt);
}

// Play a clip by name on its own (e.g. 'bow_draw', 'talk', 'sit_cross'), or null to go back to idle / walking.
export function setClip(rig, name) {
  const A = rig && rig.anim; if (!A) return false;
  if (name && !A.by[name]) return false;
  if (name && !A.act[name]) {
    const a = A.mixer.clipAction(A.by[name]);
    const loop = A.meta[name] ? A.meta[name].loop !== false : true;
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop;
    a.play(); a.setEffectiveWeight(0); A.act[name] = a; A.w[name] = 0;
  }
  if (name) A.act[name].reset().play();
  A.override = name || null;
  return true;
}
export function clipNames(rig) { return rig && rig.anim ? Object.keys(rig.anim.by) : []; }
// Where the feet are in the stride, for footsteps (src/audio): 0..2, a whole number at each heel strike.  With clips the
// left heel strikes at phase 0 and the right at 0.5 (pipeline/anim.py); the fallback cycle below at sin(phase) = +-1.
export function stepPhase(rig, phase) {
  if (rig && rig.anim && rig.anim.loco.length) return rig.anim.phase * 2;
  const v = phase / Math.PI - 0.5; return v - Math.floor(v / 2) * 2;
}

// Fallback walk cycle: phase in radians, amount 0 (standing) .. 1 (walking) .. 1.6 (running).
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const tmp = new THREE.Quaternion();
function turn(rig, name, axis, angle) {
  const b = rig.bones[name]; if (!b || !rig.rest[name]) return;
  b.quaternion.copy(rig.rest[name]).multiply(tmp.setFromAxisAngle(axis, angle));
}
// pose(): called every frame for every character.  With clips it drives the mixer (the speed is measured from how far
// the character moved; `amount`, the page's speed / walking speed, is only a first guess); without clips it is the
// fallback walk cycle made in code.
export function pose(rig, phase, amount, breath = 0) {
  if (skip(rig)) return;                 // the phone tier: out of view or far, not this frame (src/render/crowd.js)
  unpose(rig);
  if (rig.anim) { updateAnimator(rig, amount > 0 ? amount * (rig.anim.loco[0] ? rig.anim.loco[0].v : 1.4) : 0); return; }
  const s = Math.sin(phase), k = Math.min(1.6, amount);
  const legSwing = 0.38 * k, kneeBend = 0.55 * k, armSwing = 0.32 * k;
  turn(rig, 'DEF-thigh.L', X, legSwing * s);
  turn(rig, 'DEF-thigh.R', X, -legSwing * s);
  turn(rig, 'DEF-shin.L', X, -kneeBend * Math.max(0, -Math.cos(phase)) - 0.05 * k);
  turn(rig, 'DEF-shin.R', X, -kneeBend * Math.max(0, Math.cos(phase)) - 0.05 * k);
  turn(rig, 'DEF-upper_arm.L', X, -armSwing * s);
  turn(rig, 'DEF-upper_arm.R', X, armSwing * s);
  turn(rig, 'DEF-forearm.L', X, 0.15 * k + 0.05);
  turn(rig, 'DEF-forearm.R', X, 0.15 * k + 0.05);
  turn(rig, 'DEF-spine.003', Z, 0.03 * k * s + 0.01 * Math.sin(breath));
}

// Name tag in the page (DOM), kept over the head each frame.
export class Labels {
  // filter(item): false hides a label (the mission hides the walker's names and places and shows its own objective label)
  constructor(el) { this.el = el; this.items = []; this.visible = true; this.filter = null; }
  add(text, getPos, cls = '') {
    const d = document.createElement('div'); d.className = 'label ' + cls; d.textContent = text; this.el.appendChild(d);
    this.items.push({ d, getPos, cls }); return d;
  }
  update(camera, w, h) {
    const v = new THREE.Vector3();
    for (const it of this.items) {
      it.getPos(v);
      const dist = v.distanceTo(camera.position);
      v.project(camera);
      const far = it.cls.includes('poi') ? (this.poiFar || 600) : 60;
      const show = this.visible && (!this.filter || this.filter(it)) && (this.poi !== false || !it.cls.includes('poi')) && v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && dist < far;
      it.d.style.display = show ? 'block' : 'none';
      if (show) it.d.style.left = `${(v.x * 0.5 + 0.5) * w}px`, it.d.style.top = `${(-v.y * 0.5 + 0.5) * h}px`, it.d._dist = dist;
    }
  }
}

// Turn the head (and a little the neck) by yaw radians about the up direction, after the clip has posed the body:
// people look around, at whoever talks, or at the player.  Only for bones a clip drives (else it would add up).
const _hq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
export function turnHead(rig, yaw, pitch = 0) {
  if (!rig || !rig.anim) return;
  if (crowd.on && rig.lod && rig.lod.frame === crowd.frame && rig.lod.skipped) return;    // not posed this frame: the turn is already in
  if (!rig.headBones) {
    const driven = new Set(); for (const c of Object.values(rig.anim.by)) for (const t of c.tracks) driven.add(t.name.split('.')[0]);
    rig.headBones = [['DEF-spine.004', 0.25], ['DEF-spine.005', 0.3], ['DEF-spine.006', 0.45]]
      .map(([n, k]) => [rig.bones[n], k]).filter(([b]) => b && b.parent && driven.has(b.name));
  }
  for (const [b, k] of rig.headBones) {
    holdBone(rig, b);
    b.parent.getWorldQuaternion(_pq);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(rig.root.getWorldQuaternion(_hq));
    _wq.setFromAxisAngle(_up, yaw * k).multiply(_hq.setFromAxisAngle(right, pitch * k));
    // world-space turn expressed in the parent's space: q' = P^-1 * W * P * q
    b.quaternion.premultiply(_pq.clone().invert().multiply(_wq).multiply(_pq));
  }
}
