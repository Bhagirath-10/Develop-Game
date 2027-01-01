// The special look (doc 18, Dec 22: "do something special, it does not look good yet"), on top of look.js:
//   rim       a light rim on people (the sun's colour on their edges, strongest against a low sun), so heroes read
//             against the dusty ground (people.js marks their materials: RIM_LIGHT)
//   water     the river's surface moves: small waves bend its normal, so the low sun breaks into glints on it
//             (materials.js: the water material)
//   sky life  smoke from the kitchen fires of the camps and houses, Kuru banners
//             (crimson and turmeric gold) on the gates and palaces, moving in the wind
//   shafts    rays of light through the trees and past the houses toward a low sun (the computer's image chain, medium
//             and high tiers only: look.js)
// The phone pays little: the rim and the water are a few sums in shaders already drawn; the smoke and the banners
// are one draw each, moved in their shaders (no work per bird or puff on the CPU), and only at the phone's full step
// (not on the low and lite steps, not in Battery mode).  Shafts are not on the phone.
import * as THREE from 'three';
import { Effect, EffectAttribute, BlendFunction } from 'postprocessing';
import { PH } from './phone.js';          // (first: its shader chunks are the ones changed below)
import { dull } from './burning.js';      // (the smoke's flat colour follows the light of the hour: no glow at night)

// ---------------------------------------------------------------- the rim on people
export const RIM = { dir: { x: 0, y: 1, z: 0, w: 0 }, col: { x: 0, y: 0, z: 0, w: 1 } };
// the light on the face of who speaks by night (face_light.js): where his face is and how strong, from where, its colour
export const FACE = { at: { x: 0, y: 0, z: 0, w: 0 }, dir: { x: 0, y: 1, z: 0, w: 0 }, col: { x: 1, y: 1, z: 1, w: 2.5 } };          // (dir.w: how bright a skin may get by it, 0: no end; col.w: how far down his body it reaches, m)
for (const k of ['standard', 'physical']) {
  const u = THREE.ShaderLib[k].uniforms; u.phRimDir = { value: RIM.dir }; u.phRimCol = { value: RIM.col };
  u.phFaceAt = { value: FACE.at }; u.phFaceDir = { value: FACE.dir }; u.phFaceCol = { value: FACE.col };
}
// The shade under an open sky is never a hole.  A low sun left the ground, the walls and the horses in a shadow at 3 to 5 of 255, only faces and
// cloth were seen: the sky picture is dark overhead at that hour.  So whatever has less light than `w` gets the cool light of the whole sky, the less
// it has the more, nothing where the sun reaches (from half as much again): it fills up and does not add, the bright side stays as golden as it was and noon as it was.
// xyz: its colour, w: how much light there is at least (a time's `fill`, look.js, night.js; none by night and in a room)
export const SHADE = { x: 0.74, y: 0.97, z: 1.3, w: 0 };
for (const k of ['standard', 'physical', 'lambert']) THREE.ShaderLib[k].uniforms.phShade = { value: SHADE };
{
  const C = THREE.ShaderChunk, LIT = '#if defined( STANDARD ) || defined( LAMBERT )\n';
  C.lights_pars_begin = LIT + 'uniform vec4 phShade;\n#endif\n' + C.lights_pars_begin;
  C.opaque_fragment = LIT + `if ( phShade.w > 0.0 ) {
  const vec3 shL = vec3( 0.2126, 0.7152, 0.0722 ); vec3 shA = diffuseColor.rgb * 0.97 + 0.005; float shB = dot( shA, shL );
  float shK = max( 0.0, 1.0 - dot( outgoingLight, shL ) / ( shB * phShade.w * 1.5 ) ); shA *= pow( max( 1.0, 0.16 / shB ), 0.4 );          // (dark brick, thatch and brown hides more: the film's curve swallows them)
  outgoingLight += shA * phShade.rgb * ( phShade.w * shK * sqrt( shK ) * ( 0.8 + 0.2 * dot( normal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );
}
#endif
` + C.opaque_fragment;
  C.lights_pars_begin = '#if defined( RIM_LIGHT ) || defined( LEAF_LIGHT )\nuniform vec4 phRimDir;\nuniform vec4 phRimCol;\n#endif\n#ifdef RIM_LIGHT\nuniform vec4 phFaceAt;\nuniform vec4 phFaceDir;\nuniform vec4 phFaceCol;\n#endif\n' + C.lights_pars_begin;
  // after the lights, before the haze
  C.opaque_fragment = `#ifdef RIM_LIGHT
{
  vec3 rimV = normalize( vViewPosition );
  vec3 rimS = normalize( ( viewMatrix * vec4( phRimDir.xyz, 0.0 ) ).xyz );
  // by day none at all: a line of light round people drew them like stickers.  Only with a really low sun behind him, on the side the sun is on
  if ( phRimCol.w > 0.0 ) {
    float rimF = 1.0 - clamp( dot( normal, rimV ), 0.0, 1.0 );
    outgoingLight += phRimCol.rgb * ( rimF * rimF * rimF * smoothstep( 0.1, 0.9, - dot( rimV, rimS ) ) * clamp( dot( normal, rimS ), 0.0, 1.0 ) * phRimCol.w ) * ( 0.15 + 0.85 * diffuseColor.rgb );
  }
  // what a person gets from all round (faces with the sun behind them were nearly black: doc 20 #28): the blue of the sky from above, the
  // warm light the bright ground throws back from below, less where the sun itself falls on him
  float allUp = dot( normal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) * 0.5 + 0.5;
  outgoingLight += diffuseColor.rgb * mix( vec3( 1.12, 0.9, 0.68 ), vec3( 0.78, 0.92, 1.16 ), allUp ) * dot( phRimCol.rgb, vec3( 0.3333 ) ) * phRimDir.w * ( 1.0 - 0.6 * clamp( dot( normal, rimS ), 0.0, 1.0 ) );
  if ( phFaceAt.w > 0.0 ) {
    float faceD = 1.0 - smoothstep( phFaceCol.w * 0.24, phFaceCol.w, length( ( viewMatrix * vec4( phFaceAt.xyz, 1.0 ) ).xyz + vViewPosition ) );
    float faceN = clamp( dot( normal, normalize( ( viewMatrix * vec4( phFaceDir.xyz, 0.0 ) ).xyz ) ) * 0.8 + 0.2, 0.0, 1.0 );
    vec3 faceL = diffuseColor.rgb * phFaceCol.rgb * ( faceD * faceN * phFaceAt.w );
    if ( phFaceDir.w > 0.0 ) {          // only what is missing: a light skin or a white cloth that can be seen already gets little or none of it
      faceL = mix( vec3( dot( faceL, vec3( 0.2126, 0.7152, 0.0722 ) ) ) * phFaceCol.rgb / max( dot( phFaceCol.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-3 ), faceL, 0.55 );          // (its own colour, the moon's or the fire's, before the skin's: a brown skin turned orange under the moon)
      float faceA = dot( faceL, vec3( 0.2126, 0.7152, 0.0722 ) ), faceO = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ), faceR = max( 0.0, phFaceDir.w * ( 0.25 + 0.75 * faceN ) * clamp( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) * 12.0, 0.25, 0.96 ) - faceO ) * ( 1.0 - smoothstep( 0.045, 0.075, faceO ) );          // (less on the side away from it and on a black beard: with one brightness for all of him he was a man of clay)
      faceL *= faceR / ( faceA + faceR + 1e-5 );
    } else if ( phFaceDir.w < 0.0 ) faceL *= 1.0 - smoothstep( -0.15 * phFaceDir.w, -phFaceDir.w, dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ) );          // by day in a hall too: what is bright gets none of it (fair skin and white cloth were burnt out, a dark man needs it)
    outgoingLight += faceL;
  }
}
#endif
#ifdef LEAF_LIGHT
{
  // the sun through the leaves, and the sky's light among them: a crown against the light is green, not black
  vec3 leafV = normalize( vViewPosition ), leafS = normalize( ( viewMatrix * vec4( phRimDir.xyz, 0.0 ) ).xyz );
  float leafT = 0.35 * clamp( - dot( normal, leafS ), 0.0, 1.0 ) + 0.65 * pow( clamp( - dot( leafV, leafS ), 0.0, 1.0 ), 3.0 );
  float leafG = step( diffuseColor.r, diffuseColor.g * 1.02 );
  outgoingLight += leafG * diffuseColor.rgb * ( vec3( 1.15, 1.3, 0.55 ) * phRimCol.rgb * ( leafT * 0.8 ) + vec3( 0.5, 0.6, 0.7 ) * phRimDir.w );
}
#endif
` + C.opaque_fragment;
}
// a person's materials get the rim (lit ones only)
export function rimLight(root) {
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) || (m.defines && 'RIM_LIGHT' in m.defines)) continue;
      m.defines = { ...(m.defines || {}), RIM_LIGHT: '' }; m.needsUpdate = true;
    }
  });
}
// leaves let the light through (render/crowns.js, world.js)
export function leafLight(m) { m.defines = { ...(m.defines || {}), LEAF_LIGHT: '' }; m.needsUpdate = true; return m; }
// Far crowns: from 60 m on the darkest and the brightest greens draw together, fully at 250 m, and go into the haze of the hour a
// little before the ground does.  Beside bright green trees nearly black ones stood on the horizon, like cut paper.  By night all is as it is.
export const FAR_DAY = { value: 1 };          // 1 by day, 0 by night (setRim)
const FAR_GREEN = 'vec3( 0.043, 0.064, 0.02 )', FAR_L = 'vec3( 0.2126, 0.7152, 0.0722 )';
// (FAR_LEAF: the leaves of the region he is in, as a factor: land/region_look.js)
export const FAR_LEAF = { value: new THREE.Vector3(1, 1, 1) };
export function farCalm(sh, { leaf = 'true', normal }) {
  sh.uniforms.uFarDay = FAR_DAY; sh.uniforms.uFarLeaf = FAR_LEAF;
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFarDay;\nuniform vec3 uFarLeaf;\nfloat farK = 0.0;')
    .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      farK = smoothstep( 60.0, 250.0, length( vViewPosition ) ) * uFarDay;
      if ( farK > 0.0 && ${leaf} ) diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb * ( dot( ${FAR_GREEN} * uFarLeaf, ${FAR_L} ) / ( dot( diffuseColor.rgb, ${FAR_L} ) + 0.002 ) ), ${FAR_GREEN} * uFarLeaf, 0.5 ), 0.65 * farK );`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`)
    .replace('#include <opaque_fragment>', `#ifdef USE_FOG\noutgoingLight = mix( outgoingLight, phScatter( normalize( vFogDir ) ), 0.08 * farK );\n#endif\n#include <opaque_fragment>`);
}
// the rim's colour and the sun's direction for the time of day (look.js setTime)
export function setRim(sunDir, sunColor, el, night = 0) {
  FAR_DAY.value = 1 - Math.min(1, night);
  Object.assign(RIM.dir, { x: sunDir.x, y: sunDir.y, z: sunDir.z, w: (0.2 + 0.1 * (1 - Math.min(1, Math.max(0, el) / 60))) * (1 - 0.65 * night) });      // (people looked painted orange at dusk with more)
  const low = 1 - Math.min(1, Math.max(0, el) / 60);           // a low sun draws a stronger rim
  const k = (0.6 + 1.3 * low) * (1 - 0.6 * night);      // (by the moon: a faint cool edge)
  Object.assign(RIM.col, { x: sunColor.r * k, y: sunColor.g * k, z: sunColor.b * k, w: 0.1 * Math.max(0, 1 - Math.max(0, el) / 14) * (1 - night) });          // (w: the rim alone; the colour is the fill's and the leaves' too)
}

// ---------------------------------------------------------------- the water
export const WATER_T = { value: 0 };
export function waterLook(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWaterT = WATER_T;
    sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = 'uniform float uWaterT;\nvarying vec3 vWPos;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec2 wp = vWPos.xz; float wt = uWaterT; vec2 wg = vec2( 0.0 );
  wg += vec2( 0.9, 0.44 ) * cos( dot( wp, vec2( 0.9, 0.44 ) ) * 1.3 + wt * 1.5 ) * 0.5;
  wg += vec2( -0.42, 0.91 ) * cos( dot( wp, vec2( -0.42, 0.91 ) ) * 2.3 + wt * 2.2 ) * 0.45;
  wg += vec2( 0.7, -0.71 ) * cos( dot( wp, vec2( 0.7, -0.71 ) ) * 4.1 + wt * 3.1 ) * 0.35;
  wg += vec2( 0.2, 0.98 ) * cos( dot( wp, vec2( 0.2, 0.98 ) ) * 7.7 + wt * 4.3 ) * 0.25;
  wg += vec2( -0.95, -0.3 ) * cos( dot( wp, vec2( -0.95, -0.3 ) ) * 11.3 + wt * 5.1 ) * 0.18;
  float wf = ( 1.0 - smoothstep( 15.0, 140.0, length( vWPos - cameraPosition ) ) ) * 0.05;
  normal = normalize( ( viewMatrix * vec4( normalize( vec3( - wg.x * wf, 1.0, - wg.y * wf ) ), 0.0 ) ).xyz );
}`);
  };
  m.customProgramCacheKey = () => 'water-glints';
  return m;
}

// ---------------------------------------------------------------- shafts of light toward a low sun (image chain)
const SHAFTS = /* glsl */ `
uniform vec3 sunUv;
uniform vec3 shaftCol;
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec3 col = inputColor.rgb;
  if (sunUv.z > 0.001) {
    vec2 d = sunUv.xy - uv;
    float fall = exp(-length(d * vec2(aspect, 1.0)) * 2.4);
    if (fall > 0.015) {
      vec2 st = d / 14.0;
      vec2 p = uv + st * fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453);
      float lit = 0.0;
      for (int i = 0; i < 14; i++) { lit += step(0.999999, readDepth(clamp(p, vec2(0.001), vec2(0.999)))); p += st; }
      col += shaftCol * (lit / 14.0) * fall * sunUv.z * (depth > 0.999999 ? 0.3 : 1.0);
    }
  }
  outputColor = vec4(col, inputColor.a);
}`;
const _sv = new THREE.Vector3(), _sf = new THREE.Vector3();
export class ShaftsEffect extends Effect {
  constructor(camera, look) {
    super('ShaftsEffect', SHAFTS, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH,
      uniforms: new Map([['sunUv', new THREE.Uniform(new THREE.Vector3())], ['shaftCol', new THREE.Uniform(new THREE.Color())]]) });
    this.camera = camera; this.look = look;
  }
  update() {
    const L = this.look, c = this.camera, t = L.time; if (!t) return;
    const u = this.uniforms.get('sunUv').value;
    c.getWorldDirection(_sf);
    const facing = _sf.dot(L.sunDir);
    _sv.copy(c.position).addScaledVector(L.sunDir, 1000).project(c);
    // strong toward a low sun (morning, evening), faint at noon; none with the sun behind the camera or under the land
    const strength = THREE.MathUtils.smoothstep(facing, 0.05, 0.45) * THREE.MathUtils.smoothstep(L.sunDir.y, -0.02, 0.06) * (L.overview ? 0.3 : 1);
    u.set((_sv.x + 1) / 2, (_sv.y + 1) / 2, strength);
    const k = 0.1 + 0.16 * Math.min(1.8, t.glow || 0);
    this.uniforms.get('shaftCol').value.copy(L.sunColor || new THREE.Color(1, 0.8, 0.6)).multiplyScalar(k * (t.exposure || 1) * (t.sunI || 4) * 0.25);
  }
}

// ---------------------------------------------------------------- birds, smoke, banners
const PUFFS = 16, MAX_SMOKE = 8, MAX_BANNERS = 14;
const SMOKE_KINDS = new Set(['camp', 'house']);
const BANNER_KINDS = new Set(['gate', 'palace']);          // (the arena has flags of its own: these stood there on roofs that are cleared away, poles in the sky over Karna)
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

let _puffTex = null;
function puffTexture() {
  if (_puffTex) return _puffTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  _puffTex = new THREE.CanvasTexture(c); _puffTex.colorSpace = THREE.SRGBColorSpace;
  return _puffTex;
}
function smokeMaterial(T) {
  const m = new THREE.PointsMaterial({ color: 0xb9b2a8, size: 5, map: puffTexture(), transparent: true, depthWrite: false, opacity: 0.32, sizeAttenuation: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = T;
    sh.vertexShader = 'uniform float uT;\nattribute vec3 aPuff;\nvarying float vPuff, vDark;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `
        vDark = step( 1.5, aPuff.y ); float ph = aPuff.y - 2.0 * vDark;          // (2 and more: a kiln's or a forge's, dark and dense; the thin grey of a hearth is lost before a pale sky)
        float pf = fract( uT * 0.045 * ( vDark > 0.5 ? 1.0 : 0.8 + ph * 0.4 ) + aPuff.x );          // (all of a kiln's at one speed: at their own they gathered to black balls with gaps between)
        vec3 transformed = vec3( position );
        transformed.y += pf * aPuff.z;
        transformed.x += pf * pf * 9.0 + sin( uT * 0.4 + aPuff.x * 20.0 ) * pf * 1.5;
        transformed.z += pf * pf * 3.5 + cos( uT * 0.3 + ph * 20.0 ) * pf * 1.2;
        vPuff = smoothstep( 0.0, vDark > 0.5 ? 0.02 : 0.08, pf ) * ( 1.0 - pf );`)
      .replace('gl_PointSize = size;', 'gl_PointSize = size * ( 0.6 + pf * 3.2 );');
    sh.fragmentShader = 'varying float vPuff, vDark;\n' + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * ( 1.0 - 0.55 * vDark ), opacity * vPuff * ( 1.0 + 0.35 * vDark ) );');
  };
  m.customProgramCacheKey = () => 'feel-smoke';
  return m;
}
function bannerMaterial(T) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = T;
    sh.vertexShader = 'uniform float uT;\nattribute vec2 aWave;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = vec3( position );
      float wv = aWave.x;                                      // 0 at the pole, 1 at the tail (the pole itself: 0)
      transformed.z += sin( wv * 5.5 - uT * 5.2 + aWave.y ) * wv * 0.32 + sin( wv * 11.0 - uT * 8.0 + aWave.y ) * wv * 0.06;
      transformed.y -= wv * wv * 0.25 * ( 0.6 + 0.4 * sin( uT * 0.8 + aWave.y ) );`);
  };
  m.customProgramCacheKey = () => 'feel-banner';
  return m;
}
const CRIMSON = new THREE.Color().setRGB(0.62, 0.08, 0.12), GOLD = new THREE.Color().setRGB(0.85, 0.65, 0.13), WOOD = new THREE.Color().setRGB(0.28, 0.18, 0.1);

export class SkyLife {
  // c: { scene, world, game() }
  constructor(c) {
    this.c = c; this.T = { value: 0 }; this.on = false; this.anchor = null; this.origin = null; this.scanT = 0;
    this.group = new THREE.Group(); this.group.name = 'sky_life'; c.scene.add(this.group);
    // (the birds of the sky were dropped on Dec 23: the land's own birds and vultures are wild.js's, one draw for all)
    this.smoke = null; this.banners = null; this.places = { smoke: [], banners: [] }; this.seen = new Set();
  }
  setTier(T) {
    const on = T.phone ? (T.step || 0) === 0 && !T.battery : !T.battery;
    this.on = on; this.group.visible = on;
  }
  // every frame: the time in the shaders; the places looked for now and then; kept in place over the floating origin
  update(dt, heroPos) {
    this.T.value += dt; WATER_T.value = this.T.value;
    if (!this.on) return;
    const w = this.c.world; if (!w) return;
    const km = w.toWorldKm(heroPos);
    if (this.originMoved(w, true)) this.place();
    this.scanT -= dt; if (this.scanT <= 0) { this.scanT = 4; this.scan(km); }
  }
  originMoved(w, take) { const o = w.origin; const moved = !this.origin || this.origin.x !== o.x || this.origin.y !== o.y; if (take && moved) this.origin = { ...o }; return moved; }
  // the camps, houses, gates and palaces on loaded tiles near him: smoke and banners there
  scan(km) {
    const g = this.c.game && this.c.game(); const w = this.c.world; if (!g || !g.locs || !w) return;
    let added = false;
    // (the kilns and the forges of the land's towns: land/town_life.js; they go with their town)
    if (w.land && w.land.towns && w.land.towns.places) {
      const L = this.places.smoke, has = new Set(); for (const pl of w.land.towns.places.values()) for (const [i, q] of (pl.lay.smokes || []).entries()) { const id = `${pl.s.id}:${i}`; has.add(id); if (L.some((o) => o.land === id)) continue; const x = pl.s.x + q.x / 1000, y = pl.s.y + q.y / 1000; if (Math.hypot(x - km.x, y - km.y) > 1.2 || !this.spareSmoke(km)) continue; const gy = w.heightAt(w.toLocal(x, y), false); if (gy == null) continue; L.push({ x, y, h: gy + q.h - 2.5, k: q.k, land: id }); added = true; }
      for (let i = L.length - 1; i >= 0; i--) if (L[i].land && !has.has(L[i].land)) { L.splice(i, 1); added = true; }
    }
    for (const l of g.locs.values()) {
      if (this.seen.has(l.id)) continue;
      const sm = SMOKE_KINDS.has(l.kind) || /kitchen/.test(l.id), bn = BANNER_KINDS.has(l.kind);
      if (!sm && !bn) { this.seen.add(l.id); continue; }
      let p = null; try { p = g.rawLocation ? g.rawLocation(l.id, 0) : null; } catch { p = null; }
      if (!p || Math.hypot(p.x - km.x, p.y - km.y) > 1.2 || !w.tileAt(p.x, p.y)) continue;
      const local = w.toLocal(p.x, p.y); const gy = w.heightAt(local, false); if (gy == null) continue;
      if (bn && w.land && w.land.beingCleared && w.land.beingCleared(p, 12)) continue;          // (the old houses there go in a moment: a pole on such a roof hung in the sky)
      this.seen.add(l.id);
      if (sm && this.spareSmoke(km)) { this.places.smoke.push({ x: p.x + 0.004, y: p.y + 0.003, h: gy, loc: l.id }); added = true; }
      if (bn && this.places.banners.length < MAX_BANNERS) {
        // a banner each side of the place; on a roof or a wall top when there is one
        for (const s of [-1, 1]) {
          const q = { x: p.x + s * 0.007, y: p.y + 0.002 }; const lq = w.toLocal(q.x, q.y);
          // only on a wall, a gate or a roof (a pole alone in a field looked lost)
          const g0 = w.heightAt(lq, false), top = w.heightAt(lq, true); if (g0 == null || top == null || top - g0 < 1.5 || top - g0 > 30) continue;
          this.places.banners.push({ ...q, h: top, s: this.places.banners.length });
        }
        added = true;
      }
    }
    // (the forges, kilns and altars of a town's districts, game/town_districts.js: the six nearest)
    const near = []; for (const e of w.tiles.values()) for (const s of (e.place && e.place.townSmoke) || []) { const d = Math.hypot(s.x / 1000 - km.x, s.y / 1000 - km.y); if (d < 0.4) near.push([d, s]); }
    near.sort((a, b) => a[0] - b[0]); const six = near.slice(0, 6).map((q) => q[1]), key = six.map((s) => `${s.x | 0},${s.y | 0}`).sort().join(' '); if (key !== (this.townKey || '')) { this.townKey = key; this.places.town = six.map((s) => ({ x: s.x / 1000, y: s.y / 1000, h: s.z - 2.5 })); added = true; }
    if (added) this.build();
  }
  // a place for one more smoke: the farthest gives its own, if he is well away from it (all eight stayed with the town the game began in, and no other ever had one)
  spareSmoke(km) {
    const L = this.places.smoke; if (L.length < MAX_SMOKE) return true; let k = -1, far = 1.6; L.forEach((q, i) => { const d = Math.hypot(q.x - km.x, q.y - km.y); if (d > far) { far = d; k = i; } });
    if (k < 0) return false; this.seen.delete(L[k].loc); L.splice(k, 1); return true;
  }
  build() {
    if (!this.anchor) { const a = this.places.smoke[0] || this.places.banners[0] || (this.places.town || [])[0]; this.anchor = { x: Math.floor(a?.x ?? 0), y: Math.floor(a?.y ?? 0) }; }
    const A = this.anchor, off = (q) => [(q.x - A.x) * 1000, -(q.y - A.y) * 1000];
    // smoke: a column of puffs over each place
    if (this.smoke) { this.group.remove(this.smoke); this.smoke.geometry.dispose(); }
    const fumes = this.places.smoke.concat(this.places.town || []); this.smoke = null;
    if (fumes.length) {
      const n = fumes.length * PUFFS, P = new Float32Array(n * 3), Q = new Float32Array(n * 3);
      fumes.forEach((s, j) => { const [x, z] = off(s); for (let i = 0; i < PUFFS; i++) { const k = j * PUFFS + i; P.set([x, s.h + 2.5, z], k * 3); Q.set([i / PUFFS + hash(k) * 0.03, hash(k + 7) + (s.land ? 2 : 0), (16 + hash(j) * 10) * (s.k || 1)], k * 3); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aPuff', new THREE.BufferAttribute(Q, 3));
      this.smoke = new THREE.Points(g, this.smokeMat || (this.smokeMat = dull(smokeMaterial(this.T)))); this.smoke.frustumCulled = false; this.smoke.name = 'smoke'; this.smoke.renderOrder = 9;
      this.group.add(this.smoke);
    }
    // banners: a pole and a swallow-tailed pennant, crimson with a gold edge, merged in one mesh
    if (this.banners) { this.group.remove(this.banners); this.banners.geometry.dispose(); }
    if (this.places.banners.length) {
      const pos = [], col = [], wave = [], idx = [];
      const quad = (a, b, c, d, ca, cb, wa, wb, wc, wd, ph) => {
        const i0 = pos.length / 3; pos.push(...a, ...b, ...c, ...d); col.push(...ca, ...ca, ...cb, ...cb);
        wave.push(wa, ph, wb, ph, wc, ph, wd, ph); idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
      };
      for (const b of this.places.banners) {
        const [x, z] = off(b), y0 = b.h, H = 7.5, ph = b.s * 1.7;
        const cw = [WOOD.r, WOOD.g, WOOD.b], cr = [CRIMSON.r, CRIMSON.g, CRIMSON.b], cg = [GOLD.r, GOLD.g, GOLD.b];
        // the pole: two crossed thin quads
        quad([x - 0.06, y0, z], [x + 0.06, y0, z], [x + 0.06, y0 + H, z], [x - 0.06, y0 + H, z], cw, cw, 0, 0, 0, 0, ph);
        quad([x, y0, z - 0.06], [x, y0, z + 0.06], [x, y0 + H, z + 0.06], [x, y0 + H, z - 0.06], cw, cw, 0, 0, 0, 0, ph);
        // the pennant along +x from the top of the pole: three strips, the last forked; a gold band at the pole
        const top = y0 + H - 0.1, tall = 1.0, L = 2.8;
        const seg = [[0, 0.16, cg, cg], [0.16, 0.6, cr, cr], [0.6, 1, cr, cr]];
        for (const [u0, u1, c0, c1] of seg) {
          const h0 = tall * (1 - u0 * 0.35), h1 = tall * (1 - u1 * 0.35), fork = u1 === 1 ? 0.35 : 0;
          quad([x + u0 * L, top, z], [x + u1 * L, top, z], [x + u1 * L - fork * 0.6, top - h1 * 0.5, z], [x + u0 * L, top - h0 * 0.5, z], c0, c1, u0, u1, u1, u0, ph);
          quad([x + u0 * L, top - h0 * 0.5, z], [x + u1 * L - fork * 0.6, top - h1 * 0.5, z], [x + u1 * L, top - h1, z], [x + u0 * L, top - h0, z], c0, c1, u0, u1, u1, u0, ph);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('aWave', new THREE.Float32BufferAttribute(wave, 2)); g.setIndex(idx); g.computeVertexNormals();
      this.banners = new THREE.Mesh(g, this.bannerMat || (this.bannerMat = bannerMaterial(this.T))); this.banners.frustumCulled = false; this.banners.name = 'banners';
      this.group.add(this.banners);
    }
    this.place();
  }
  place() {
    const w = this.c.world; if (!w || !this.anchor) return;
    const p = w.toLocal(this.anchor.x, this.anchor.y);
    if (this.smoke) this.smoke.position.set(p.x, 0, p.z);
    if (this.banners) this.banners.position.set(p.x, 0, p.z);
  }
  state() { return { on: this.on, smoke: this.places.smoke.length, banners: this.places.banners.length, t: Math.round(this.T.value) }; }
}
