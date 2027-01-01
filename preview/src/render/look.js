// The look of the preview: sky, sun and sky light, cascaded sun shadows, environment reflections, haze, dust in the air,
// and the image chain (ambient occlusion, bloom, filmic tone mapping, colour grade, anti-aliasing, depth of field).
//
// Light levels are relative but physically sensible: a clear-sky sun gives about six times the light of the whole sky
// dome (sun 4.5-5 at noon, the sky through the environment map about 0.8), the camera exposure is fixed per time of day.
// Everything lit gets the sky as an environment map (PMREM of the same Sky shader), so metal and wet or smooth
// surfaces reflect the sky and the fill light has the sky's colour from above and the warm ground's from below.
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect, SMAAPreset,
  DepthOfFieldEffect, Effect, EffectAttribute, BlendFunction,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { TIERS, WIDTHS, drawSize, phoneTier, withMods } from './quality.js';
import { PH, PH_SHADER, phoneUniforms, GRADE_CORE } from './phone.js';
import { makeClouds } from './clouds.js';
import { setGroundTier } from './terrain.js';
import { span } from './perf.js';
import { ShaftsEffect, setRim, SHADE, FAR_LEAF } from './feel_look.js';     // rays toward a low sun, the rim on people (the special look)
import { NIGHT, NIGHT_SKY, nightSkyUniforms, setNightSky, whole, EnvMix } from './night.js';
import { makeStars } from './stars.js';
import { Air, airOver } from './weather.js';
import { regionAir } from '../land/region_look.js';
import { stepInView } from './in_view.js';
import { castSimple, drawFeet } from './crowd.js';
import { drawHeld } from './held.js';
import { drawShade } from './ground_shade.js';

// ---------------------------------------------------------------- time of day: the mood of each
// el / az: sun elevation and the compass direction it shines from (225 = south-west, like the tile renders).
// sun: colour and strength; sky: Sky shader values; fog: haze colour, density (1/m at the ground), glow toward the sun;
// motes: dust in the air; grade: colour grade after tone mapping (sat: saturation, vib: vibrance, more for dull colours;
// contrast: the strength of the S-curve; warm / cool: added to the highlights / shadows; gain per channel).
export const TIMES = [
  {
    name: 'afternoon', el: 38, az: 225, exposure: 0.74,
    sun: [1.0, 0.93, 0.82], sunI: 4.8, env: 1.15, fill: 0.2, turbidity: 2.6, rayleigh: 2.0, mie: 0.004, mieG: 0.8,
    fog: [0.62, 0.70, 0.80], fogD: 0.0006, glow: 0.3, skyHaze: 0.42, motes: 0.3,
    grade: { sat: 1.12, vib: 0.12, contrast: 1.26, warm: [0.015, 0.006, -0.009], cool: [-0.006, 0.0, 0.012], gain: [1.0, 1.0, 1.0] },
  },
  {
    name: 'morning', el: 11, az: 100, exposure: 1.01,
    sun: [1.0, 0.74, 0.46], sunI: 4.6, env: 1.05, fill: 0.36, turbidity: 4.2, rayleigh: 2.3, mie: 0.0065, mieG: 0.84,
    fog: [0.75, 0.70, 0.68], fogD: 0.00055, glow: 1.7, skyHaze: 0.5, motes: 0.7,
    grade: { sat: 1.14, vib: 0.12, contrast: 1.24, warm: [0.038, 0.014, -0.024], cool: [-0.008, 0.0, 0.014], gain: [1.02, 1.0, 0.96] },
  },
  {
    name: 'noon', el: 72, az: 180, exposure: 0.60,
    sun: [1.0, 0.98, 0.94], sunI: 5.0, env: 1.1, fill: 0.2, turbidity: 3.0, rayleigh: 1.5, mie: 0.004, mieG: 0.8,
    fog: [0.64, 0.72, 0.82], fogD: 0.00045, glow: 0.15, skyHaze: 0.45, motes: 0.1,
    grade: { sat: 1.1, vib: 0.12, contrast: 1.28, warm: [0.008, 0.004, -0.006], cool: [-0.006, 0.0, 0.012], gain: [1.0, 1.0, 1.0] },
  },
  {
    name: 'evening', el: 7, az: 268, exposure: 1.27,
    sun: [1.0, 0.58, 0.30], sunI: 3.8, env: 0.95, fill: 0.28, turbidity: 5.5, rayleigh: 2.6, mie: 0.009, mieG: 0.87,
    fog: [0.74, 0.62, 0.58], fogD: 0.0006, glow: 2.0, skyHaze: 0.6, motes: 0.9,
    grade: { sat: 1.15, vib: 0.16, contrast: 1.21, warm: [0.058, 0.019, -0.034], cool: [-0.012, 0.0, 0.022], gain: [1.03, 0.99, 0.95] },
  },
  NIGHT,          // night.js: the moon's light, and the hours between the evening and the night, the night and the morning
];
// (Dec 25, the owner: "it still looks like a cartoon": the light of a photograph of the north Indian plain in the dry season.  The grade
// hardly paints any more; the sun is a warm white, the shade takes the blue light of the sky, the haze is the air's own
// blue-grey.  The film's curve is the old one, ACES: a softer one made cloth pale and black wood grey)

const SKY_DIM = 0.4;
// a time's grade under a mood (factors): duller, flatter, cooler for a sad world
function moodGrade(g, m) {
  const k = (v, f) => v * (f ?? 1);
  return { sat: k(g.sat, m.sat), vib: k(g.vib || 0, m.sat), contrast: k(g.contrast, m.contrast), warm: g.warm.map((v) => k(v, m.warm)), cool: g.cool.slice(),
    gain: g.gain.map((v, i) => k(v, m.gain && m.gain[i])) };
}

// the Sky shader's output scaled (the land keeps its exposure) and capped: its sun disc is tens of thousands bright,
// more than a half-float buffer holds (it would turn to infinity and black out the bloom).  The sky of the
// environment map is capped low: the sun's light comes from the sun light, not again from its reflection.  With the
// phone tier's fog on, the sky gets the haze over the horizon here (the image chain does it otherwise).
function dimSky(m, k, cap) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('varying vec3 vWorldPosition;', 'varying vec3 vWorldPosition;\n' + PH_SHADER + NIGHT_SKY)
      .replace('gl_FragColor = vec4( retColor, 1.0 );', `gl_FragColor = vec4( min( retColor * ${k.toFixed(3)}, vec3( ${cap.toFixed(1)} ) ), 1.0 );
      gl_FragColor.rgb = nightSky( gl_FragColor.rgb, normalize( vWorldPosition - cameraPosition ), vSunDirection );
      #ifdef USE_FOG
      gl_FragColor.rgb = phSkyHaze( gl_FragColor.rgb, normalize( vWorldPosition - cameraPosition ) );
      #endif`);
  };
  m.customProgramCacheKey = () => `sky-${k}-${cap}`;
  Object.assign(m.uniforms, phoneUniforms(), nightSkyUniforms());
}

// ---------------------------------------------------------------- image effects
// Haze before tone mapping: exponential height fog (denser near the ground, thinner up high), coloured like the sky at
// the horizon and brighter toward the sun (dust and water in the air scatter the sunlight forward), and the same haze
// over the sky near the horizon so far land melts into it.  Then the exposure.
const ATMOS = /* glsl */ `
uniform mat4 projInv;
uniform mat4 viewInv;
uniform vec3 camPos;
uniform vec3 fogCol;
uniform vec3 sunCol;
uniform vec3 sunDir;
uniform float fogDensity;
uniform float fogFalloff;
uniform float fogBase;
uniform float sunGlow;
uniform float skyHaze;
uniform float exposure;
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec4 vp = projInv * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vp.xyz /= vp.w;
  vec3 rd = normalize(mat3(viewInv) * vp.xyz);
  float mu = max(dot(rd, sunDir), 0.0);
  vec3 scatter = fogCol + sunCol * sunGlow * (0.75 * pow(mu, 10.0) + 0.18 * mu * mu);
  float amount;
  if (depth > 0.999999) {
    // over the sky the haze thins upward; below the horizon (past the end of the land) there is only haze
    amount = rd.y < 0.0 ? 1.0 : skyHaze * exp(-rd.y * 7.0);
  } else {
    float dist = length(vp.xyz);
    float k = rd.y * fogFalloff * dist;
    float h = max(camPos.y - fogBase, 0.0);
    float integ = fogDensity * exp(-fogFalloff * h) * (abs(k) > 1e-4 ? (1.0 - exp(-k)) / (rd.y * fogFalloff) : dist);
    amount = 1.0 - exp(-integ);
  }
  vec3 base = inputColor.rgb;
  if (any(isnan(base)) || any(isinf(base))) base = fogCol;
  outputColor = vec4(mix(min(base, vec3(200.0)), scatter, clamp(amount, 0.0, 1.0)) * exposure, inputColor.a);
}`;

class AtmosphereEffect extends Effect {
  constructor(camera) {
    super('AtmosphereEffect', ATMOS, {
      blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH,
      uniforms: new Map([
        ['projInv', new THREE.Uniform(new THREE.Matrix4())], ['viewInv', new THREE.Uniform(new THREE.Matrix4())],
        ['camPos', new THREE.Uniform(new THREE.Vector3())], ['fogCol', new THREE.Uniform(new THREE.Color())],
        ['sunCol', new THREE.Uniform(new THREE.Color())], ['sunDir', new THREE.Uniform(new THREE.Vector3(0, 1, 0))],
        ['fogDensity', new THREE.Uniform(0.0005)], ['fogFalloff', new THREE.Uniform(1 / 70)], ['fogBase', new THREE.Uniform(0)],
        ['sunGlow', new THREE.Uniform(0.5)], ['skyHaze', new THREE.Uniform(0.5)], ['exposure', new THREE.Uniform(1)],
      ]),
    });
    this.camera = camera;
  }
  update() {
    const u = this.uniforms, c = this.camera;
    u.get('projInv').value.copy(c.projectionMatrixInverse);
    u.get('viewInv').value.copy(c.matrixWorld);
    c.getWorldPosition(u.get('camPos').value);
  }
}

// Colour grade after tone mapping (in display space): saturation, warm highlights and slightly cool shadows (the
// look of a hot plain under a hazy sky), contrast, gain, a soft vignette and a little grain against banding.
const GRADE = /* glsl */ `
uniform float saturation;
uniform float contrast;
uniform vec3 warm;
uniform vec3 cool;
uniform vec3 gain;
uniform float vignette;
uniform float grain;
uniform float gtime;
float gHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + gtime) * 43758.5453); }
uniform float vibrance;
${GRADE_CORE}
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = pow(clamp(inputColor.rgb, 0.0, 1.0), vec3(1.0 / 2.2));
  c = gradeCore(c, saturation, vibrance, contrast, warm, cool, gain);
  vec2 d = uv - 0.5;
  c *= 1.0 - vignette * smoothstep(0.1, 0.75, dot(d, d) * 2.2);
  c += (gHash(uv * 1000.0) - 0.5) * grain;
  outputColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(2.2)), inputColor.a);
}`;

class GradeEffect extends Effect {
  constructor() {
    super('GradeEffect', GRADE, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([
        ['saturation', new THREE.Uniform(1)], ['vibrance', new THREE.Uniform(0)], ['contrast', new THREE.Uniform(1)], ['warm', new THREE.Uniform(new THREE.Vector3())],
        ['cool', new THREE.Uniform(new THREE.Vector3())], ['gain', new THREE.Uniform(new THREE.Vector3(1, 1, 1))],
        ['vignette', new THREE.Uniform(0.28)], ['grain', new THREE.Uniform(0.012)], ['gtime', new THREE.Uniform(0)],
      ]),
    });
  }
  update(r, i, dt) { this.uniforms.get('gtime').value = (this.uniforms.get('gtime').value + (dt || 0.016)) % 100; }
}

// ---------------------------------------------------------------- dust in the air
// Fine dust floating round the camera, seen when it catches the sun (strong toward a low sun, in the morning and the
// evening).  The motes live in a box that wraps round the camera, so there are always some near it.
function makeMotes(count) {
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(count * 3), s = new Float32Array(count);
  for (let i = 0; i < count; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); s[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { box: { value: 16 }, cam: { value: new THREE.Vector3() }, time: { value: 0 }, sunDir: { value: new THREE.Vector3() },
      sunCol: { value: new THREE.Color() }, amount: { value: 0 }, px: { value: 1 }, ...phoneUniforms() },
    vertexShader: /* glsl */ `
      uniform float box; uniform vec3 cam; uniform float time; uniform float px;
      attribute float seed; varying float vSeed; varying vec3 vDir; varying float vFade;
      void main() {
        vec3 drift = vec3(sin(time * 0.11 + seed * 31.0) * 0.6 + time * 0.25, sin(time * 0.07 + seed * 17.0) * 0.4 + time * 0.03, cos(time * 0.09 + seed * 23.0) * 0.6);
        vec3 w = cam + (fract(position + (drift - cam) / box) - 0.5) * box;
        vec4 mv = viewMatrix * vec4(w, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = length(mv.xyz);
        vFade = smoothstep(0.4, 1.5, d) * (1.0 - smoothstep(box * 0.3, box * 0.5, d));
        gl_PointSize = px * (1.0 + 1.6 * seed) * 22.0 / max(d, 0.5);
        vSeed = seed; vDir = normalize(w - cam);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 sunDir; uniform vec3 sunCol; uniform float amount; uniform float time;
      varying float vSeed; varying vec3 vDir; varying float vFade;
      void main() {
        vec2 q = gl_PointCoord - 0.5; float r = dot(q, q);
        if (r > 0.25) discard;
        float mu = max(dot(vDir, sunDir), 0.0);
        float lit = 0.12 + 1.6 * pow(mu, 6.0) + 0.3 * mu;
        float tw = 0.65 + 0.35 * sin(time * (1.0 + vSeed * 2.0) + vSeed * 40.0);
        gl_FragColor = vec4(sunCol * lit * tw * amount * vFade * (1.0 - r * 4.0) * 0.55, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.name = 'dust_motes'; pts.renderOrder = 10;
  return pts;
}

// ---------------------------------------------------------------- the look
export class Look {
  constructor({ renderer, scene, camera, tier, noShadows = false, phoneStep = 0 }) {
    Object.assign(this, { renderer, scene, camera, noShadows, phoneStep });
    renderer.toneMapping = THREE.NoToneMapping;           // tone mapping is an effect of the image chain
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.watchView();
    this.sky = new Sky(); this.sky.scale.setScalar(8000); dimSky(this.sky.material, SKY_DIM, 40);
    this.sky.name = 'sky';
    scene.onBeforeRender = (r, s, cam) => { drawFeet(s); drawShade(s, cam); drawHeld(s); stepInView(cam); };          // (only what this camera looks at)
    // (the renderer counts its pictures between the picture's own list and the shadow map: whoever was drawn into the map counted as posed for the NEXT picture
    // too, and stood in it as he was one picture before: a rider's body 0.2 m behind his horse at the gallop, 1.8 m on a slow phone.  Counted on once more here)
    scene.onAfterRender = (r) => { castSimple(false); r.info.render.frame++; };
    scene.add(this.sky);
    this.SU = this.sky.material.uniforms;
    this.clouds = makeClouds();
    scene.add(this.clouds);
    this.stars = makeStars();         // (in the scene from the first night on)
    if (new URLSearchParams(location.search).get('clouds') === '0') this.clouds.visible = false;   // ?clouds=0: plain sky

    // the sun without cascades (low tier) and the warm light bounced off the ground (a little, the environment map
    // already brings most of the fill)
    this.sun = new THREE.DirectionalLight(0xffffff, 4);
    this.sun.name = 'sun';
    scene.add(this.sun, this.sun.target);
    this.bounce = new THREE.HemisphereLight(0x000000, 0x8a6a48, 0.25);
    scene.add(this.bounce);

    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.lightDir = new THREE.Vector3(0, 1, 0); this.sunLow = SUN_LOW; this.roomNight = ROOM_NIGHT; this.openNight = OPEN_NIGHT;      // (the phone: where its light comes from, below)
    this.time = TIMES[0];
    this.mood = null;          // a mood over the time of day (setMood: after the war, src/game/endcards.js)
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = this.makeEnvScene();
    this.envs = new Map(); this.envMix = new EnvMix(renderer);      // the sky light of a time; two of them mixed in the evening and before sunrise
    this.moonDir = this.dirOf(NIGHT.el, NIGHT.az, new THREE.Vector3());

    this.focus = null;               // a point to focus on (cutscenes), or null
    this.overview = false;           // the high overview: thinner haze
    this.csm = null;
    this.motes = null;
    this.t = 0;
    this.setTier(tier);
  }

  // ------------------------------------------------------------ environment: the sky (and warm ground) as seen from the land
  makeEnvScene() {
    const sc = new THREE.Scene();
    const s2 = new Sky(); s2.scale.setScalar(1000); dimSky(s2.material, SKY_DIM, 3);
    sc.add(s2);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(480, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5e4a36 }));
    ground.position.y = -6; sc.add(ground);
    this.envSky = s2; this.envGround = ground;
    return sc;
  }

  // ------------------------------------------------------------ quality tier: shadows and the image chain
  setTier(name) {
    // ?ao=0, ?bloom=0, ?smaa=0, ?dof=0 turn single effects off (to compare looks and costs)
    const U = new URLSearchParams(location.search), off = (k) => U.get(k) === '0';
    const T0 = withMods(name === 'phone' ? phoneTier(this.phoneStep) : TIERS[name] || TIERS.high, this.mods);
    const T = { ...T0, ao: T0.ao && !off('ao'), bloom: T0.bloom && !off('bloom'), smaa: T0.smaa && !off('smaa'), dof: T0.dof && !off('dof') };
    this.T = T; this.tier = T.name; this.shadowCleared = false;
    setGroundTier(T.name, T.groundDetail === 'min');
    const r = this.renderer;
    r.setPixelRatio(this.ratio());
    // cascaded sun shadows (not on the phone: there the plain sun light has one small map round the hero)
    if (this.csm) { this.unsetupAll(); this.csm.remove(); this.csm.lights.forEach((l) => l.dispose()); this.csm = null; }
    this.shadowsOn = (T.phone ? !!T.sunShadow : T.cascades > 0) && !this.noShadows;
    r.shadowMap.enabled = this.shadowsOn;
    r.shadowMap.type = T.phone ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = true;
    this.sun.castShadow = false;
    if (this.shadowsOn && T.phone) {
      const S = T.sunShadow, sh = this.sun.shadow;
      this.sun.castShadow = true;
      if (!sh.simple) { sh.simple = true; const upd = sh.updateMatrices; sh.updateMatrices = function (...a) { castSimple(true); return upd.apply(this, a); }; }      // (called when the map begins to be drawn, after the picture's own list was made)
      if (sh.map) { sh.map.dispose(); sh.map = null; }
      sh.mapSize.set(S.map, S.map); sh.normalBias = 0.03; sh.radius = 1;
      Object.assign(sh.camera, { left: -S.box, right: S.box, top: S.box, bottom: -S.box, near: 1, far: 600 }); sh.camera.updateProjectionMatrix(); fitBias(sh);
    } else if (this.shadowsOn) {
      this.csm = new CSM({
        camera: this.camera, parent: this.scene, cascades: T.cascades, maxFar: T.shadowFar, mode: 'practical',
        shadowMapSize: T.shadowMap, lightDirection: this.sunDir.clone().negate(), lightIntensity: 1,
        lightNear: 1, lightFar: 1400, lightMargin: 400,
      });
      this.csm.fade = true;
      this.csm.lights.forEach((l, i) => {
        fitBias(l.shadow); l.shadow.normalBias = 0.025 * (1 + i * 1.5); l.shadow.radius = 2;
        l.name = 'sun_cascade_' + i;
      });
      this.csmId = (this.csmId || 0) + 1;
    }
    this.sun.visible = !this.csm;
    r.shadowMap.needsUpdate = true;
    // the phone draws straight to the screen: haze in the materials (scene fog), tone mapping and grade at their end
    r.toneMapping = T.phone ? THREE.CustomToneMapping : THREE.NoToneMapping;
    r.toneMappingExposure = 1;
    this.scene.fog = T.phone ? (this.phoneFog || (this.phoneFog = new THREE.FogExp2(0xcccccc, 0.0005))) : null;
    for (const m of [this.sky.material, this.clouds.material, this.stars.material, this.motesMat()]) if (m) { m.fog = !!T.phone; m.needsUpdate = true; }
    PH.grade0.z = T.phone ? 1 : 0;
    this.scene.traverse((o) => { if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.needsUpdate = true; });

    // dust motes
    if (this.motes) { this.scene.remove(this.motes); this.motes.geometry.dispose(); this.motes.material.dispose(); this.motes = null; }
    if (T.motes) { this.motes = makeMotes(T.motes); this.motes.material.fog = !!T.phone; this.scene.add(this.motes); }

    // image chain (a new one each time: disposing the old composer disposes its effects); none on the phone (the haze
    // and grade effects are kept for their values)
    if (this.composer) { this.composer.dispose(); this.composer = null; }
    const cam = this.camera;
    this.atmos = new AtmosphereEffect(cam);
    this.grade = new GradeEffect();
    this.dofPass = null; this.ao = null;
    if (!T.phone) {
      this.toneMap = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
      this.bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 2.6, luminanceSmoothing: 0.6, intensity: 0.35, radius: 0.7, levels: 7 });
      this.dof = new DepthOfFieldEffect(cam, { worldFocusDistance: 3, worldFocusRange: 2.2, bokehScale: 2.4, resolutionScale: 0.5 });
      this.dof.target = new THREE.Vector3();
      this.smaa = new SMAAEffect({ preset: SMAAPreset.HIGH });
      const c = this.composer = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
      c.addPass(new RenderPass(this.scene, this.camera));
      if (T.ao) {
        const ao = this.ao = new N8AOPostPass(this.scene, this.camera, innerWidth, innerHeight);
        Object.assign(ao.configuration, {
          aoRadius: 2.2, distanceFalloff: 0.6, intensity: 2.4, aoSamples: T.aoHalf ? 8 : 16, denoiseSamples: T.aoHalf ? 4 : 8,
          denoiseRadius: 10, halfRes: !!T.aoHalf, depthAwareUpsampling: true, color: new THREE.Color(0.09, 0.06, 0.04), gammaCorrection: false,
        });
        c.addPass(ao);
      }
      if (T.dof) { this.dofPass = new EffectPass(this.camera, this.dof); this.dofPass.enabled = false; c.addPass(this.dofPass); }
      // SMAA samples the frame itself, so it goes first in the pass (a pass of its own after the AO pass would read the
      // depth texture it writes to)
      const fx = T.smaa ? [this.smaa, this.atmos] : [this.atmos]; if (T.bloom) fx.push(this.shafts = new ShaftsEffect(cam, this), this.bloom); else this.shafts = null; fx.push(this.toneMap, this.grade);
      c.addPass(new EffectPass(this.camera, ...fx));
    }
    this.resize();
    this.setTime(this.time);
    if (this.onTier) this.onTier(T);
  }
  motesMat() { return this.motes ? this.motes.material : null; }

  // The phone tier's steps (quality.js PHONE_STEPS) without making every material again (a new tier would): the step's
  // values; the ground's few materials are made again; with no sun shadow the map is cleared once and then never drawn
  // (its shaders stay as they are, so nothing else is made again), and with it back the map follows the hero again; the
  // dust in the air goes (and comes back on a step that has it).  A sun shadow on a phone that started without any
  // (its materials were made with no shadow) needs the whole tier made again (setTier).
  setPhoneStep(step) {
    this.phoneStep = step;
    if (!this.T.phone) return;
    const T = withMods(phoneTier(step), this.mods);
    if (T.sunShadow && !this.sun.castShadow && !this.noShadows) { this.setTier('phone'); return; }
    this.T = T;
    if (this.onTier) this.onTier(T);
    setGroundTier(this.T.name, this.T.groundDetail === 'min');
    if (this.motes && !this.T.motes) { this.scene.remove(this.motes); this.motes.geometry.dispose(); this.motes.material.dispose(); this.motes = null; }
    else if (!this.motes && this.T.motes) { this.motes = makeMotes(this.T.motes); this.motes.material.fog = true; this.scene.add(this.motes); this.setTime(this.time); }
    if (this.T.sunShadow && this.shadowCleared) {
      const S = this.T.sunShadow, sh = this.sun.shadow;
      this.shadowCleared = false;
      Object.assign(sh.camera, { left: -S.box, right: S.box, top: S.box, bottom: -S.box, near: 1, far: 600 }); sh.camera.updateProjectionMatrix(); fitBias(sh);
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.resize();
  }
  // values laid over the tier (quality.js BATTERY), or null; a phone takes them like a step, another tier is made again
  setMods(mods) {
    if ((this.mods || null) === (mods || null)) return;
    this.mods = mods || null;
    if (this.T.phone) this.setPhoneStep(this.phoneStep); else this.setTier(this.tier);
  }
  // the phone's sun shadow map with nothing in it (all lit): drawn once with a light view that holds nothing
  clearShadow() {
    if (this.shadowCleared) return;
    this.shadowCleared = true;
    const c = this.sun.shadow.camera; c.near = 0.01; c.far = 0.02; c.updateProjectionMatrix();
    this.renderer.shadowMap.autoUpdate = false; this.renderer.shadowMap.needsUpdate = true;
  }

  // The drawing size: the tier's pixel ratio (never above the screen's); on the phone so many pixels across as quality.js WIDTHS says
  // (main.js fitWidth), times the dynamic scale (main.js lowers it while frames are slow).  ?pr=0.5 caps it.
  // own: the points of the screen the canvas really covers.  innerWidth is a whole number and the screen's width in CSS pixels often is not (2400 / 2.625 = 914.29): a picture of 2399
  // points was stretched over 2400, and soft wherever it fell between two.  The browser says the true number (watchView).
  own() {
    const dpr = window.devicePixelRatio || 1, w = innerWidth * dpr, h = innerHeight * dpr, v = this.view;
    return v && Math.abs(v[0] - w) < 2 * dpr && Math.abs(v[1] - h) < 2 * dpr ? v : [Math.round(w - 0.01), Math.round(h - 0.01)];
  }
  // (a new number empties the canvas: main.js takes it at the start of the next picture)
  watchView() {
    if (typeof ResizeObserver === 'undefined') return;
    try { new ResizeObserver((l) => { const b = l[l.length - 1].devicePixelContentBoxSize; if (!b || !b[0] || !b[0].inlineSize) return; this.view = [b[0].inlineSize, b[0].blockSize]; this.viewNew = true; }).observe(this.renderer.domElement, { box: 'device-pixel-content-box' }); } catch { /* (an old browser: innerWidth has to do) */ }
  }
  size() { return drawSize(this.widths || WIDTHS.auto[0], Math.max(320, ...this.own()) / (window.devicePixelRatio || 1), window.devicePixelRatio || 1); }
  ratio() {
    const T = this.T, dpr = window.devicePixelRatio || 1;
    const prCap = Number(new URLSearchParams(location.search).get('pr')) || Infinity;
    let pr = Math.min(dpr, T.pixelRatio, prCap);
    if (T.phone) pr = Math.min(pr, this.size().ratio * (this.dynScale || 1));
    return Math.round(pr * 1e5) / 1e5;
  }
  setDynamicScale(s) { this.dynScale = s; this.resize(); }

  resize() {
    const r = this.renderer;
    const pr = this.ratio();
    if (this.composer) { if (Math.abs(r.getPixelRatio() - pr) > 1e-3) r.setPixelRatio(pr); this.composer.setSize(innerWidth, innerHeight, false); } else {
      const own = this.own(), k = pr / (window.devicePixelRatio || 1), w = Math.max(1, Math.round(own[0] * k)), h = Math.max(1, Math.round(own[1] * k)), c = r.domElement;
      if (c.width !== w || c.height !== h || r.getPixelRatio() !== pr) r.setDrawingBufferSize((w + 0.01) / pr, (h + 0.01) / pr, pr);          // (the same size once more would only empty the canvas; three.js cuts w x pr down to a whole number)
    }
    const b = r.getDrawingBufferSize(new THREE.Vector2());
    PH.grade1.w = 1 / Math.max(1, b.x); PH.grade2.w = 1 / Math.max(1, b.y);
    PH.hazeSharp.x = Math.max(-1, Math.min(0, Math.log2(r.getPixelRatio() / (window.devicePixelRatio || 1)) - 0.15));
    if (this.csm) this.csm.updateFrustums();
    if (this.motes) this.motes.material.uniforms.px.value = r.getPixelRatio() * innerHeight / 720;
  }

  // ------------------------------------------------------------ materials: cascaded shadows need every lit material set up
  setupMaterial(m) {
    if (!m || m.userData.csmId === this.csmId) return;
    if (!(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial)) return;
    if (!('ownHook' in m.userData)) m.userData.ownHook = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
    const own = m.userData.ownHook;
    this.csm.setupMaterial(m);
    const hook = m.onBeforeCompile;
    m.onBeforeCompile = function (sh, r) { if (own) own.call(this, sh, r); hook.call(this, sh, r); };
    m.userData.csmId = this.csmId; m.needsUpdate = true;
  }
  unsetupAll() {
    this.scene.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m.userData || !m.userData.csmId) continue;
        if (m.defines) { delete m.defines.USE_CSM; delete m.defines.CSM_CASCADES; delete m.defines.CSM_FADE; }
        if (m.userData.ownHook) m.onBeforeCompile = m.userData.ownHook; else delete m.onBeforeCompile;
        delete m.userData.csmId; m.needsUpdate = true;
      }
    });
    this.csm.shaders.clear();
  }
  prepare() {
    if (!this.csm) return;
    this.scene.traverse((o) => {
      if (!o.material || !(o.isMesh || o.isSkinnedMesh || o.isInstancedMesh)) return;
      if (Array.isArray(o.material)) o.material.forEach((m) => this.setupMaterial(m)); else this.setupMaterial(o.material);
    });
  }

  // ------------------------------------------------------------ time of day
  // a mood over every time of day: { sat, contrast, warm, exposure, gain: [r, g, b] } as factors (null: none)
  // a scene in a room (k > 1): the floor throws more light into the faces (they were almost black under a roof by day); by night the light of its
  // lamps comes back from the walls, and less of the blue sky comes in (who had the lamp behind her, Gandhari, stood blue in a warm room).  1: as ever
  // A scene under the open sky by night (open): a little of the moon's light comes back from the ground, on faces only, for the ground itself takes
  // none of it (who had the moon behind her, Shona at the village well, had a black face)
  // By day (back: how far he has the sun behind him, 0 to 1): the bright ground before him lights his face, as the moon's does (the smith in his lane, black against it)
  fillFaces(k, open = false, back = 0) {
    this.filled = k; this.openScene = open; this.backLit = back; if (this.bounceOf === undefined) return; const night = k > 1 ? 1 - this.byDay : 0, B = this.bounce;
    SHADE.w = k > 1 ? 0 : this.fillOf * (this.shadeK ?? 1);          // (the shade under the open sky: feel_look.js)
    B.intensity = this.bounceOf * (1 + (k - 1) * this.byDay) + ROOM_NIGHT.fill * night;
    B.color.setRGB(0.3, 0.38, 0.5).lerp(_sc.setRGB(...ROOM_NIGHT.warm), night); B.groundColor.setRGB(0.55, 0.42, 0.3).multiply(this.sunColor).lerp(_sc, night);
    const more = (n, c) => { if (n <= 0) return; const was = B.intensity; B.intensity += n; const o = was / B.intensity; B.color.multiplyScalar(o); B.groundColor.multiplyScalar(o).add(_sc.setRGB(...c).multiplyScalar(1 - o)); };
    if (open && k <= 1) { more((1 - this.byDay) * OPEN_NIGHT.fill, OPEN_NIGHT.moon); more(this.byDay * back * OPEN_DAY.fill, OPEN_DAY.sun); }
    this.scene.environmentIntensity = this.envLit * (1 - (1 - ROOM_NIGHT.sky) * night);
  }
  setMood(m) { this.mood = m || null; if (this.time) this.setTime(this.time); }
  // the air a mission asks for (weather.js), or null: clear; now: at once, else it rises and falls softly
  setAir(name, now) { if (!this.air) { if (!name) return; this.air = new Air(); } if (this.air.set(name, now) && this.time) this.setTime(this.time); }
  // the light and haze of the region he is in (region_look.js Looks.air), or null
  setRegion(a) { this.region = a; if (a) FAR_LEAF.value.set(...a.leaf); else FAR_LEAF.value.set(1, 1, 1); if (this.time) this.setTime(this.time); }
  // x east, -z north
  dirOf(el, az, v) { const e = THREE.MathUtils.degToRad(el), a = THREE.MathUtils.degToRad(az); return v.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize(); }
  setSky(U, t) {
    this.dirOf(t.sunEl, t.sunAz, U.sunPosition.value);
    U.turbidity.value = t.turbidity; U.rayleigh.value = t.rayleigh; U.mieCoefficient.value = t.mie; U.mieDirectionalG.value = t.mieG;
    setNightSky(U, t, this.moonDir);
  }
  // environment map: the sky (and the ground under it) for reflections and sky light (made once for a time of day and
  // kept while it is in use: a new tier keeps it; it is several draws and shaders, dear at load)
  envOf(base) {
    let rt = this.envs.get(base); if (rt) return rt;
    const t = whole(base), t0 = performance.now(); this.setSky(this.envSky.material.uniforms, t);
    this.envGround.material.color.setRGB(0.34, 0.29, 0.23).multiplyScalar(0.35 + 0.65 * t.lit).multiply(_sc.setRGB(...t.sun)).multiplyScalar(1 - 0.72 * t.night);
    rt = this.pmrem.fromScene(this.envScene, 0, 1, 20000); this.envs.set(base, rt);
    span('environment', performance.now() - t0);
    return rt;
  }
  // t: a time of the day; or a mix (night.js timeAt, mixTimes): m = { a, b, k }, the two times whose sky light it has
  setTime(t0, m = t0 === this.time ? this.mixNow : null) {
    this.time = t0; this.mixNow = m;
    let t = this.air ? airOver(whole(t0), this.air.name, this.air.k) : whole(t0); const land = this.region;
    if (land) t = regionAir(t, land, this.air ? 1 - this.air.k : 1);          // (each region its own light and haze: land/region_look.js)
    this.fogD = t.fogD;
    this.dirOf(t.el, t.az, this.sunDir); this.dirOf(litEl(t.el, this.sunLow), t.az, this.lightDir);
    this.setSky(this.SU, t);
    PH.hazeSharp.y = this.lampLevel = t.lamps;                    // how much of what burns at night burns (lamps.js)
    this.stars.userData.set(t, this.moonDir); if (this.stars.visible && !this.stars.parent) this.scene.add(this.stars);
    const sc = new THREE.Color(t.sun[0], t.sun[1], t.sun[2]);
    this.sunColor = sc;
    this.sun.color.copy(sc); const sunI = t.sunI * (this.T.phone ? 1 : t.desk); this.sun.intensity = sunI;
    setRim(this.sunDir, sc, t.el, t.night || 0);
    for (const l of [this.sun, ...(this.csm ? this.csm.lights : [])]) l.shadow.intensity = t.shade;        // (the moon's shadows are soft: what stands in them is still seen)
    if (this.csm) {
      this.csm.lightDirection.copy(this.sunDir).negate();
      for (const l of this.csm.lights) { l.color.copy(sc); l.intensity = sunI; }
    }
    const A = m ? m.a : t0, B = m && m.k > 0 && m.k < 1 ? m.b : A;
    const ea = this.envOf(A), eb = B === A ? ea : this.envOf(B);
    for (const [k, rt] of this.envs) if (k !== A && k !== B) { rt.dispose(); this.envs.delete(k); }
    if (B === A) this.envMix.free();
    this.scene.environment = (B === A ? ea : this.envMix.mix(ea, eb, m.k)).texture;
    this.envLit = t.env * (this.T.phone ? 1 : (1 + 0.8 * t.night) * t.desk);        // (the desktop's shadows are real ones: more of the night sky in them)
    this.bounceOf = t.bounce; this.fillOf = t.fill || 0; this.byDay = 1 - Math.min(1, t.lamps || 0); this.fillFaces(this.filled || 1, this.openScene, this.backLit || 0);
    // haze, exposure, grade
    const U = this.atmos.uniforms;
    U.get('fogCol').value.setRGB(t.fog[0], t.fog[1], t.fog[2]).multiplyScalar(1.1 + 1.1 * t.lit);
    U.get('sunCol').value.copy(sc).multiplyScalar(t.sunI * 0.45);
    U.get('sunDir').value.copy(this.sunDir);
    const M = this.mood, exposure = t.exposure * (M ? M.exposure ?? 1 : 1);
    U.get('sunGlow').value = t.glow; U.get('skyHaze').value = t.skyHaze; U.get('exposure').value = exposure;
    const G = this.grade.uniforms, g = M ? moodGrade(t.grade, M) : t.grade;
    G.get('saturation').value = g.sat; G.get('vibrance').value = g.vib || 0; G.get('contrast').value = g.contrast;
    G.get('warm').value.fromArray(g.warm); G.get('cool').value.fromArray(g.cool); G.get('gain').value.fromArray(g.gain);
    // the same values for the phone's haze and grade in the materials
    const fc = U.get('fogCol').value, gc = U.get('sunCol').value;
    Object.assign(PH.haze0, { x: fc.r, y: fc.g, z: fc.b, w: t.fogD });
    Object.assign(PH.haze1, { x: gc.r, y: gc.g, z: gc.b, w: t.glow });
    // the land and the water beyond the near picture (phone.js phBeyond): darker by night; in thick air little of them
    { const n = t.night || 0, g = THREE.MathUtils.smoothstep(t.glow, 0.5, 1.5) * (1 - n), d = (1 - 0.1 * n) * (1 - 0.25 * g), L = THREE.MathUtils.lerp, sea = (day, dusk, night) => L(L(day, dusk, g), night, n);
      const q = t.land || [1, 1, 1]; Object.assign(PH.hazeLand, { x: 0.5 * d * q[0], y: 0.48 * d * q[1], z: (0.4 + 0.1 * n) * d * q[2], w: 1 - 0.85 * THREE.MathUtils.smoothstep(t.fogD, 0.0016, 0.008) }); Object.assign(PH.hazeSea, { x: sea(0.54, 0.44, 0.36), y: sea(0.62, 0.44, 0.62), z: sea(0.645, 0.43, 0.75) }); }
    Object.assign(PH.haze2, { x: this.sunDir.x, y: this.sunDir.y, z: this.sunDir.z, w: t.skyHaze });
    Object.assign(PH.grade0, { x: g.sat, y: g.contrast, w: 0.14 + 0.14 * t.night });          // (w: the dark corners, half by day: they made a bright picture look dirty)
    Object.assign(PH.grade1, { x: g.warm[0], y: g.warm[1], z: g.warm[2] });
    Object.assign(PH.grade2, { x: g.cool[0], y: g.cool[1], z: g.cool[2] });
    Object.assign(PH.grade3, { x: g.gain[0], y: g.gain[1], z: g.gain[2], w: g.vib || 0 });
    if (this.T.phone) this.renderer.toneMappingExposure = exposure;
    if (this.motes) { const mu = this.motes.material.uniforms; mu.sunDir.value.copy(this.sunDir); mu.sunCol.value.copy(sc); mu.amount.value = t.motes; }
    // clouds: lit by the sun's colour, grey-blue in their shade, dimmer with a low sun
    const CU = this.clouds.material.uniforms, lit = t.cloud;
    CU.sunDir.value.copy(this.sunDir);
    CU.litCol.value.copy(sc).lerp(_sc.setRGB(0.94, 0.95, 0.97), 0.75 * (1 - t.night) * Math.min(1, Math.max(0, t.el - 8) / 25)).multiplyScalar(1.25 * lit);          // (white by day: the sun's own colour made them beige)
    CU.shadeCol.value.setRGB(0.52, 0.56, 0.64).lerp(sc, t.night > 0.5 ? 0.25 : 0.1).multiplyScalar(0.85 * lit);
    if (this.T.phone) this.renderer.shadowMap.needsUpdate = true;
  }

  // ------------------------------------------------------------ every frame, after the camera moved
  // focusPos: where the player is (shadow focus for the plain sun light); groundY: ground height there
  render(dt, focusPos, groundY) {
    this.t += dt; if (this.air && this.air.tick(dt)) this.setTime(this.time);
    const cam = this.camera;
    this.sky.position.copy(cam.position);
    this.clouds.position.copy(cam.position); if (this.stars.visible) this.stars.userData.tick(cam, this.t, this.hour, this.renderer.getPixelRatio()); this.clouds.material.uniforms.time.value = this.t;
    const U = this.atmos.uniforms;
    U.get('fogBase').value = (groundY ?? 0) - 2;
    U.get('fogDensity').value = (this.fogD ?? this.time.fogD) * (this.overview ? 0.35 : 1);
    if (this.motes) { const mu = this.motes.material.uniforms; mu.cam.value.copy(cam.position); mu.time.value = this.t; }
    const info = this.renderer.info; info.autoReset = false; info.reset();      // count the whole frame, not the last pass
    if (this.T.phone) {
      PH.haze0.w = U.get('fogDensity').value; PH.haze3.x = U.get('fogBase').value;
      // the far fade: at the phone's view distance (much farther in the high overview and the wide opening shot)
      const far = this.overview ? 6000 : this.T.viewDist; PH.haze3.z = far * 0.6; PH.haze3.w = far;
      if (this.sun.castShadow && this.T.sunShadow) this.followShadow(focusPos);
      else { if (this.sun.castShadow) this.clearShadow(); this.sun.target.position.copy(focusPos); this.sun.position.copy(focusPos).addScaledVector(this.lightDir, 300); }      // (without a shadow nobody moved it: on the low steps it stood straight above him all day)
      this.renderer.render(this.scene, cam);
      return;
    }
    if (this.csm) {
      if (this.fovSeen !== cam.fov || this.aspectSeen !== cam.aspect) { this.fovSeen = cam.fov; this.aspectSeen = cam.aspect; this.csm.updateFrustums(); for (const l of this.csm.lights) fitBias(l.shadow); }
      this.csm.maxFar = this.overview ? 1600 : this.T.shadowFar;
      if (this.maxFarSeen !== this.csm.maxFar) { this.maxFarSeen = this.csm.maxFar; this.csm.updateFrustums(); for (const l of this.csm.lights) fitBias(l.shadow); }
      cam.updateMatrixWorld();
      this.csm.update();
      // the low tier draws the shadow maps every other frame (the maps keep the light's matrix they were drawn with)
      const every = this.T.shadowEvery || 1;
      this.frameNo = (this.frameNo || 0) + 1;
      this.renderer.shadowMap.autoUpdate = every === 1;
      if (every > 1 && this.frameNo % every === 0) this.renderer.shadowMap.needsUpdate = true;
      this.prepare();
    } else {
      this.sun.target.position.copy(focusPos); this.sun.position.copy(focusPos).addScaledVector(this.sunDir, 400);
    }
    if (this.dofPass) {
      const on = !!this.focus;
      if (on) {
        this.dof.target.copy(this.focus);
        const d = cam.position.distanceTo(this.focus);
        this.dof.cocMaterial.worldFocusRange = Math.max(0.8, d * 0.55);
      }
      this.dofPass.enabled = on;
    }
    this.composer.render(dt);
  }

  // The phone's sun shadow: one small map (T.sunShadow.box metres each way) round the hero, its centre snapped to the
  // map's texels in the light's view so the edges do not crawl as he walks, drawn every `every` frames (the map keeps
  // the light's matrix it was drawn with, so between draws the shadows stay where they were).
  followShadow(focus) {
    const S = this.T.sunShadow, sh = this.sun.shadow, texel = (2 * S.box) / S.map;
    const d = this.lightDir, right = _sr.set(-d.z, 0, d.x); if (right.lengthSq() < 1e-6) right.set(1, 0, 0); right.normalize();
    const up = _su.crossVectors(d, right).normalize();
    const a = Math.round(focus.dot(right) / texel) * texel, b = Math.round(focus.dot(up) / texel) * texel, c = focus.dot(d);
    const p = _sp.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(d, c);
    this.sun.target.position.copy(p); this.sun.position.copy(p).addScaledVector(d, 300);
    this.sun.target.updateMatrixWorld(); this.sun.updateMatrixWorld();
    this.frameNo = (this.frameNo || 0) + 1;
    this.renderer.shadowMap.autoUpdate = false;
    if (this.frameNo % (S.every || 1) === 0) this.renderer.shadowMap.needsUpdate = true;
  }
}
// The shadow bias of a sun light: a little more than one point of its map, in metres along the ray.  As one number for
// every map it was 17 to 24 cm: the shadow of a man began that far from his feet, and he seemed to float.
function fitBias(sh) { const c = sh.camera; sh.bias = -1.2 * ((c.right - c.left) / sh.mapSize.x) / (c.far - c.near); }
// The phone's light (every step the same): it comes from where the sun is, but not from lower than SUN_LOW[0] degrees.  The sun of the morning
// and the evening is 7 to 11 degrees high: flat ground took next to nothing of it and lay almost black under bright people.
const ROOM_NIGHT = { fill: 1.05, sky: 0.25, warm: [1, 0.6, 0.34] };      // a scene in a room by night: what comes back from the walls, what is left of the sky's light
const OPEN_NIGHT = { fill: 1.5, moon: [0.5, 0.62, 0.85] };          // a scene under the open sky by night: what the ground gives back
const OPEN_DAY = { fill: 1.2, sun: [0.8, 0.62, 0.46] };          // (the sun behind him: the light of the ground before him)
const SUN_LOW = [22, 33];             // a sun on the horizon lights from the first; from the second on it is as it is
const litEl = (el, L) => (el >= L[1] ? el : L[0] + (Math.max(0, el) / L[1]) * (L[1] - L[0]));
const _sc = new THREE.Color(), _v2 = new THREE.Vector2();
const _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _sp = new THREE.Vector3();
