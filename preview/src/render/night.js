// The night, and the soft way into it and out of it (look.js draws it; the lamps are in lamps.js, the stars in stars.js).
//
// A time of day is a set of numbers (look.js TIMES).  By day the world shows the four named times as they are.  From
// sunset (18:00) to full night (19:55) and from the first light (4:00) to sunrise (5:00) it shows a mix of the times
// below, so the evening sinks into the night as the clock runs.  timeAt(hour) gives what an hour looks like.
//
// The night is the moon's: a pale blue light with soft shadows from the south-east, a dark blue sky and haze that is
// never brighter than the land's own light.  It is lifted far above a real night, as a film does it: on a phone in the
// hand the road, the hero and a man 20 m away must be seen.
import * as THREE from 'three';

// fields of a time besides look.js's own:
//   sunEl, sunAz: where the sun is, when the light is the moon's (el and az are always the light's)
//   lit: how much the day lights the air and the clouds (sin(el) when it is not given); bounce: the ground's bounced light;
//   cloud: the clouds' brightness; night: how much of the sky is the night's; top, low: the night sky overhead and at the
//   horizon; band: the last or first light at the horizon where the sun is; moon: the moon's disc; lamps: how much burns;
//   stars: how bright they are; shade: how deep the shadows are; desk: how much of the
//   light and the sky the desktop's picture takes (its night takes more sky than the phone's)
export const NIGHT = {
  name: 'night', el: 33, az: 138, exposure: 1.18, sunEl: -14, sunAz: 290,
  sun: [0.38, 0.59, 1.0], sunI: 1.75, env: 0.95, turbidity: 2, rayleigh: 1, mie: 0.004, mieG: 0.8,
  fog: [0.040, 0.082, 0.165], fogD: 0.0011, glow: 0.035, skyHaze: 0.75, motes: 0.05,
  lit: 0.25, bounce: 0.2, cloud: 0.11, night: 1, top: [0.016, 0.042, 0.125], low: [0.047, 0.100, 0.208], band: [0, 0, 0], moon: 1, lamps: 1,
  grade: { sat: 0.98, vib: 0.1, contrast: 1.05, warm: [0.022, 0.008, -0.018], cool: [-0.012, 0.004, 0.034], gain: [0.98, 1.0, 1.06] },
};
// the same without a moon (a mission's weather clear_no_moon: amavasya, or the moon is not up yet): a black-blue sky full of
// stars; the light has no side, it comes from nearly overhead and throws hardly a shadow
export const DARK = {
  ...NIGHT, el: 76, az: 20, exposure: 1.22, sun: [0.36, 0.58, 1.0], sunI: 1.02, env: 2.2,          // (sunI: from overhead it lies flat on the ground, the moon's from 33 degrees: with the moon's number the ground was a third brighter than under the moon)
  fog: [0.029, 0.060, 0.124], glow: 0, bounce: 0.24, cloud: 0.05, top: [0.005, 0.015, 0.054], low: [0.034, 0.074, 0.158], moon: 0, stars: 3, shade: 0.3, desk: 0.7,
};
// the sun on the horizon, red; the first lamps
const DUSK = {
  name: 'evening', el: 1.6, az: 272, exposure: 1.45,
  sun: [1.0, 0.48, 0.26], sunI: 1.1, env: 1.0, fill: 0.2, turbidity: 7, rayleigh: 3.0, mie: 0.011, mieG: 0.86,
  fog: [0.49, 0.385, 0.41], fogD: 0.00078, glow: 1.6, skyHaze: 0.7, motes: 0.6,
  lit: 0.1, bounce: 0.36, cloud: 0.62, night: 0.35, top: [0.05, 0.075, 0.17], low: [0.24, 0.17, 0.22], band: [0.30, 0.10, 0.03], moon: 0.1, lamps: 0.45,
  grade: { sat: 1.02, vib: 0.2, contrast: 1.07, warm: [0.036, 0.010, -0.021], cool: [-0.016, 0.0, 0.03], gain: [1.02, 0.985, 0.965] },
};
// the blue hour: no light but the sky's; here the sun's light has gone and the moon's has not come yet
const BLUE = {
  name: 'night', el: 1.6, az: 272, exposure: 1.3, sunEl: -4, sunAz: 276,
  sun: [0.8, 0.6, 0.7], sunI: 0, env: 1.4, turbidity: 5, rayleigh: 2.4, mie: 0.008, mieG: 0.85,
  fog: [0.15, 0.15, 0.21], fogD: 0.00095, glow: 0, skyHaze: 0.7, motes: 0.1,
  lit: 0.16, bounce: 0.28, cloud: 0.24, night: 1, top: [0.035, 0.060, 0.150], low: [0.17, 0.165, 0.25], band: [0.34, 0.115, 0.05], moon: 0.55, lamps: 0.9,
  grade: { sat: 0.98, vib: 0.15, contrast: 1.06, warm: [0.032, 0.01, -0.022], cool: [-0.016, 0.002, 0.042], gain: [0.99, 0.99, 1.02] },
};
// the same before sunrise, in the east: cooler, and paler at the horizon
const FIRST = { ...BLUE, az: 96, sunAz: 92, fog: [0.14, 0.16, 0.22], low: [0.16, 0.18, 0.26], band: [0.26, 0.14, 0.08], moon: 0.4, lamps: 0.6 };
const DAWN = {
  ...DUSK, name: 'night', el: 3.5, az: 97, exposure: 1.28, sun: [1.0, 0.64, 0.42], sunI: 1.6, fill: 0.26, fog: [0.59, 0.51, 0.50], glow: 1.5, skyHaze: 0.6, motes: 0.7,
  cloud: 0.6, night: 0.25, band: [0.22, 0.11, 0.05], moon: 0, lamps: 0.25,
  grade: { sat: 1.02, vib: 0.22, contrast: 1.07, warm: [0.032, 0.013, -0.02], cool: [-0.016, 0.0, 0.03], gain: [1.02, 0.995, 0.955] },
};

// the same two on a night without a moon
const DARK_OF = new Map([[NIGHT, DARK], [BLUE, { ...BLUE, moon: 0, stars: 0.9 }], [FIRST, { ...FIRST, moon: 0, stars: 0.75 }]]);

export const nameAt = (h) => (h >= 5 && h < 9 ? 'morning' : h >= 9 && h < 13 ? 'noon' : h >= 13 && h < 17 ? 'afternoon' : h >= 17 && h < 19 ? 'evening' : 'night');

const lerp = (a, b, k) => a + (b - a) * k, mixA = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const RAD = Math.PI / 180;
const DEF = { desk: 1, fill: 0, night: 0, moon: 0, lamps: 0, cloud: null, bounce: null, lit: null };
const field = (t, f) => {
  if (t[f] !== undefined) return t[f];
  if (f === 'sunEl') return t.el; if (f === 'sunAz') return t.az;
  const s = Math.sin(t.el * RAD);
  return f === 'lit' ? s : f === 'cloud' ? 0.45 + 0.55 * s : f === 'bounce' ? 0.45 + 0.35 * s : f === 'top' ? [0.05, 0.075, 0.17] : f === 'low' ? [0.24, 0.17, 0.22] : f === 'band' ? [0, 0, 0] : f === 'stars' ? 0.3 + 0.7 * Math.min(1, (t.moon || 0) * 1.2) : f === 'shade' ? 1 - 0.35 * (t.night || 0) : DEF[f] ?? 0;
};
export const whole = (t) => { const o = { ...t }; for (const f of ['sunEl', 'sunAz', 'lit', 'cloud', 'bounce', 'top', 'low', 'band', 'night', 'moon', 'lamps', 'stars', 'shade', 'desk', 'fill']) o[f] = field(t, f); return o; };
const NUM = ['exposure', 'sunI', 'env', 'turbidity', 'rayleigh', 'mie', 'mieG', 'fogD', 'glow', 'skyHaze', 'motes', 'sunEl', 'sunAz', 'lit', 'cloud', 'bounce', 'night', 'moon', 'lamps', 'stars', 'shade', 'desk', 'fill'], ARR = ['sun', 'fog', 'top', 'low', 'band'];
// between two times, k 0..1.  The light's place is never moved across the sky: where one side has no light it is the
// other's; between two times of the day (the clock runs over 9, 13 or 17 o'clock) it changes in the middle, while the
// light is dimmed as by a passing cloud, so no shadow swings round.
export function mixTimes(a0, b0, k) {
  const a = whole(a0), b = whole(b0), o = { name: k < 0.5 ? a.name : b.name, grade: {} };
  for (const f of NUM) o[f] = lerp(a[f], b[f], k);
  for (const f of ARR) o[f] = mixA(a[f], b[f], k);
  for (const f of ['sat', 'vib', 'contrast']) o.grade[f] = lerp(a.grade[f] || 0, b.grade[f] || 0, k);
  for (const f of ['warm', 'cool', 'gain']) o.grade[f] = mixA(a.grade[f], b.grade[f], k);
  const near = Math.abs(a.az - b.az) < 8, from = near ? null : a.sunI === 0 ? b : b.sunI === 0 ? a : k < 0.5 ? a : b;
  if (from) { o.el = from.el; o.az = from.az; if (a.sunI && b.sunI) o.sunI *= Math.min(1, Math.max(a.night && b.night ? 0.6 : 0, 0.06 + Math.abs(k - 0.5) * 2)); } else { o.el = lerp(a.el, b.el, k); o.az = lerp(a.az, b.az, k); }
  return o;
}

const EVE = [[18, 'evening'], [18.6, DUSK], [19.2, BLUE], [19.92, NIGHT]], MORN = [[4, NIGHT], [4.42, FIRST], [4.76, DAWN], [5, 'morning']];
const smooth = (k) => k * k * (3 - 2 * k);
// what an hour looks like: { time, a, b, k }: the time's numbers, and the two times whose sky light (environment map) it
// mixes.  times: look.js TIMES; dark: there is no moon tonight
export function timeAt(h, times, dark = false) {
  const T = (x) => { const t = typeof x === 'string' ? times.find((q) => q.name === x) : x; return (dark && DARK_OF.get(t)) || t; };
  for (const S of [EVE, MORN]) {
    if (h <= S[0][0] || h >= S[3][0]) continue;
    let i = 0; while (h > S[i + 1][0]) i++;
    const k = (h - S[i][0]) / (S[i + 1][0] - S[i][0]), time = mixTimes(T(S[i][1]), T(S[i + 1][1]), k), all = (h - S[0][0]) / (S[3][0] - S[0][0]);
    time.name = nameAt(h);
    return { time, a: T(S[0][1]), b: T(S[3][1]), k: smooth(all) };
  }
  const t = T(nameAt(h)) || times[0]; return { time: t, a: t, b: t, k: 0 };
}

// What time of day is shown.  By its name (name, a story's scene or the title) until the game's clock is set or runs
// into another part of the day; else it follows the clock: the evening sinks into the night and the night into the
// morning by the hour, and where the clock runs over 9, 13 or 17 o'clock the light goes over in EASE seconds.
// o: { looks, times: look.js TIMES, hour(): the game's clock or null, shown(i, time): told when the light has changed }
const EASE = 10, hourStep = (h) => Math.round(h * 270) / 270;        // (a step of the light: a third of a second of the running clock, too small to be seen)
export class DayClock {
  constructor(o) { Object.assign(this, o); this.i = 0; this.at = null; this.dark = false; this.age = 0; }        // at: { h, q, T, ease } or null: a time by its name; dark: a night without a moon
  show(t, m) { this.looks.setTime(t, m); this.shown(this.i, this.looks.time); }
  name(i) {
    const n = this.times.length; this.i = (i + n) % n; this.at = null; this.dark = false; const t = this.times[this.i];
    this.looks.hour = { morning: 7, noon: 12, afternoon: 15, evening: 18, night: 21.5 }[t.name]; this.show(t, null);
  }
  // the moon of this night (on) or none, until the next day or until a time is shown by its name: with the clock's jump
  // that came just before, else the light goes over softly
  setMoon(on) {
    if (this.dark === !on) return; this.dark = !on;
    if (!this.at) { const t = this.times[this.i]; if (t === NIGHT) this.show(on ? NIGHT : DARK, null); return; }
    const was = this.at.T, T = timeAt(this.at.q, this.times, this.dark); if (T.time === was.time) return;
    this.at.T = T; this.at.ease = this.age > 1.5 && !was.k && !T.k ? { a: was.a, b: T.a, k: 0 } : null;
    if (!this.at.ease) this.show(T.time, T.k ? T : null);
  }
  // the clock stands at h now: at once when somebody set it, softly when it only ran on
  set(h) {
    const was = this.at, q = hourStep(h), ran = !!was && h >= was.h && h - was.h < 0.04;
    this.i = Math.max(0, this.times.findIndex((t) => t.name === nameAt(h))); this.looks.hour = h;
    if (ran && was.q === q) { was.h = h; return; }
    if (h >= 5 && h < 17) this.dark = false;
    if (!ran) this.age = 0;
    const T = timeAt(q, this.times, this.dark);
    if (ran && was.T.time === T.time) { was.h = h; was.q = q; return; }           // (the same light; what goes over now goes on)
    const ease = ran && !was.ease && !was.T.k && !T.k && !was.T.a.night && !T.a.night ? { a: was.T.a, b: T.a, k: 0 } : null;
    this.at = { h, q, T, ease }; if (!ease) this.show(T.time, T.k ? T : null);
  }
  // every frame
  follow(dt) {
    this.age += dt; const h = this.hour(); if (!this.at || h === null) return;
    if (h !== this.at.h) this.set(h);
    const e = this.at.ease; if (!e || !dt) return;
    e.k = Math.min(1, e.k + Math.min(dt, 0.1) / EASE);
    if (e.k >= 1) { this.at.ease = null; this.show(e.b, null); } else this.show(mixTimes(e.a, e.b, e.k), { a: e.a, b: e.b, k: e.k });
  }
  state() { const t = whole(this.looks.time); return { name: this.times[this.i].name, hour: this.looks.hour, byClock: !!this.at, easing: !!(this.at && this.at.ease), moon: t.moon, lamps: t.lamps, exposure: t.exposure, sunI: t.sunI, night: t.night }; }
}

// ---------------------------------------------------------------- the night in the sky's shader (look.js dimSky)
export function nightSkyUniforms() {
  return { nTop: { value: new THREE.Vector4() }, nLow: { value: new THREE.Vector4() }, nBand: { value: new THREE.Vector3() }, nMoon: { value: new THREE.Vector3(0, 1, 0) } };
}
export function setNightSky(u, t, moonDir) {
  u.nTop.value.set(...t.top, t.night); u.nLow.value.set(...t.low, t.moon); u.nBand.value.set(...t.band); u.nMoon.value.copy(moonDir);
}
export const NIGHT_SKY = /* glsl */ `
uniform vec4 nTop;
uniform vec4 nLow;
uniform vec3 nBand;
uniform vec3 nMoon;
vec3 nightSky( vec3 day, vec3 rd, vec3 sun ) {
  if ( nTop.w <= 0.0 ) return day;
  float up = max( rd.y, 0.0 );
  vec3 c = mix( nLow.rgb, nTop.rgb, 1.0 - exp( - up * 3.6 ) );
  // the last light where the sun went down
  float side = max( dot( normalize( rd.xz + vec2( 1e-5 ) ), normalize( sun.xz + vec2( 1e-5 ) ) ), 0.0 );
  c += nBand * ( 0.25 + 0.75 * side * side ) * exp( - up * 7.0 );
  if ( nLow.w > 0.0 ) {
    // the moon: some days past full, larger than life, with the grey seas on it and a soft ring of light round it
    float mu = max( dot( rd, nMoon ), 0.0 );
    c += vec3( 0.30, 0.40, 0.58 ) * nLow.w * ( 0.55 * pow( mu, 900.0 ) + 0.20 * pow( mu, 60.0 ) + 0.10 * pow( mu, 9.0 ) );
    if ( mu > 0.999 ) {
      vec3 r = normalize( cross( vec3( 0.0, 1.0, 0.0 ), nMoon ) );
      vec2 p = vec2( dot( rd, r ), dot( rd, cross( nMoon, r ) ) ) / 0.0235;
      float d = dot( p, p );
      vec3 n = vec3( p, sqrt( max( 1.0 - d, 0.0 ) ) );
      float lit = smoothstep( -0.12, 0.3, dot( n, vec3( -0.52, 0.18, 0.835 ) ) );
      float sea = 0.30 * smoothstep( 0.42, 0.1, length( p - vec2( -0.28, 0.30 ) ) ) + 0.26 * smoothstep( 0.36, 0.08, length( p - vec2( 0.22, 0.34 ) ) )
        + 0.22 * smoothstep( 0.34, 0.1, length( p - vec2( 0.36, -0.02 ) ) ) + 0.18 * smoothstep( 0.4, 0.1, length( p - vec2( -0.45, -0.18 ) ) );
      c = mix( c, vec3( 1.25, 1.24, 1.12 ) * ( 1.0 - 1.35 * sea ) * ( 0.12 + 0.88 * lit ), smoothstep( 1.0, 0.9, d ) * min( nLow.w * 1.4, 1.0 ) );
    }
  }
  return mix( day, c, nTop.w );
}`;

// ---------------------------------------------------------------- the sky light between two times
// Two environment maps of the same shape mixed into a third with one cheap picture (a full one costs dozens of draws):
// done a few times a second while the evening or the morning comes, never else.
export class EnvMix {
  constructor(renderer) {
    this.r = renderer;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 1.0, 1.0 ); }',
      fragmentShader: 'uniform sampler2D a; uniform sampler2D b; uniform float k; varying vec2 vUv; void main() { gl_FragColor = mix( texture2D( a, vUv ), texture2D( b, vUv ), k ); }',
    });
    this.scene = new THREE.Scene(); this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat)); this.scene.children[0].frustumCulled = false;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.rt = null;
  }
  mix(a, b, k) {
    if (!this.rt) {
      const t = a.texture; this.rt = new THREE.WebGLRenderTarget(a.width, a.height, { magFilter: t.magFilter, minFilter: t.minFilter, generateMipmaps: false, type: t.type, format: t.format, colorSpace: t.colorSpace, depthBuffer: false });
      this.rt.texture.mapping = t.mapping; this.rt.texture.name = 'env_mix';
    }
    const r = this.r, was = r.getRenderTarget(), auto = r.autoClear, u = this.mat.uniforms; u.a.value = a.texture; u.b.value = b.texture; u.k.value = k;
    r.autoClear = false; r.setRenderTarget(this.rt); r.render(this.scene, this.cam); r.setRenderTarget(was); r.autoClear = auto;
    return this.rt;
  }
  free() { if (this.rt) { this.rt.dispose(); this.rt = null; } }
}
