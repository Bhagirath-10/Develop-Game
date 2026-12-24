// The stars over Hastinapura (29.2 north) in the time of the war: the bright stars at their true places, turned back by
// the precession of 5000 years (the pole is by Thuban, the Krittikas, the Pleiades, rise due east as the
// Shatapatha Brahmana says), in the month of Margashirsha, and a few hundred faint ones, thicker along the Milky Way.
// They turn with the game's clock.  One draw of points, only at night.
import * as THREE from 'three';
import { PH_SHADER, phoneUniforms } from './phone.js';

// right ascension (hours), declination (degrees) of J2000, magnitude, colour (0 blue-white .. 1 orange-red)
const S = [
  6.752, -16.72, -1.46, 0.1, 6.399, -52.70, -0.74, 0.3, 14.66, -60.83, -0.27, 0.45, 14.261, 19.18, -0.05, 0.8, 18.616, 38.78, 0.03, 0.05, 5.278, 46.00, 0.08, 0.5,
  5.242, -8.20, 0.13, 0, 7.655, 5.22, 0.34, 0.35, 1.629, -57.24, 0.46, 0, 5.919, 7.41, 0.5, 1, 14.064, -60.37, 0.61, 0, 19.846, 8.87, 0.77, 0.2, 12.443, -63.10, 0.76, 0,
  4.599, 16.51, 0.86, 0.9, 16.490, -26.43, 1.0, 1, 13.420, -11.16, 0.97, 0, 7.755, 28.03, 1.14, 0.7, 22.961, -29.62, 1.16, 0.15, 20.690, 45.28, 1.25, 0.1, 12.795, -59.69, 1.25, 0,
  10.139, 11.97, 1.35, 0.05, 6.977, -28.97, 1.5, 0, 7.577, 31.89, 1.58, 0.1, 17.560, -37.10, 1.62, 0, 5.419, 6.35, 1.64, 0, 5.438, 28.61, 1.65, 0.05, 9.220, -69.72, 1.68, 0.1,
  5.604, -1.20, 1.69, 0, 5.679, -1.94, 1.77, 0, 5.533, -0.30, 2.23, 0, 5.796, -9.67, 2.06, 0, 22.137, -46.96, 1.74, 0, 12.900, 55.96, 1.77, 0.05, 11.062, 61.75, 1.79, 0.6,
  3.405, 49.86, 1.79, 0.35, 7.140, -26.39, 1.84, 0.4, 18.403, -34.38, 1.85, 0.05, 13.792, 49.31, 1.86, 0, 8.375, -59.51, 1.86, 0.7, 17.622, -43.00, 1.87, 0.3, 5.992, 44.95, 1.9, 0.1,
  6.629, 16.40, 1.92, 0.05, 20.427, -56.74, 1.94, 0, 2.530, 89.26, 1.98, 0.4, 6.378, -17.96, 1.98, 0, 9.460, -8.66, 1.98, 0.85, 2.120, 23.46, 2.0, 0.7, 0.726, -17.99, 2.02, 0.6,
  13.399, 54.93, 2.04, 0.05, 1.162, 35.62, 2.05, 0.95, 0.140, 29.09, 2.06, 0, 14.845, 74.16, 2.08, 0.8, 17.582, 12.56, 2.08, 0.1, 3.136, 40.96, 2.12, 0.05, 11.818, 14.57, 2.14, 0.1,
  15.578, 26.71, 2.23, 0.05, 20.370, 40.26, 2.23, 0.4, 17.943, 51.49, 2.23, 0.8, 0.675, 56.54, 2.23, 0.6, 0.153, 59.15, 2.27, 0.35, 0.945, 60.72, 2.4, 0, 1.430, 60.24, 2.68, 0.1, 1.907, 63.67, 3.35, 0,
  11.031, 56.38, 2.37, 0.05, 11.897, 53.69, 2.44, 0.05, 12.257, 57.03, 3.31, 0.1, 16.005, -22.62, 2.32, 0, 16.091, -19.81, 2.62, 0, 15.981, -26.11, 2.89, 0, 16.836, -34.29, 2.29, 0.7, 17.708, -39.03, 2.41, 0,
  21.736, 9.88, 2.39, 0.8, 23.063, 28.08, 2.42, 0.85, 23.079, 15.21, 2.49, 0, 0.220, 15.18, 2.83, 0, 20.770, 33.97, 2.46, 0.6, 19.512, 27.96, 3.08, 0.7, 19.749, 45.13, 2.87, 0,
  14.845, -16.04, 2.75, 0.1, 15.283, -9.38, 2.61, 0, 5.545, -5.91, 2.77, 0, 5.585, 9.93, 3.4, 0, 3.038, 4.09, 2.53, 0.95, 2.065, 42.33, 2.1, 0.7, 5.627, 21.14, 3.0, 0,
  3.791, 24.11, 2.87, 0, 3.819, 24.05, 3.63, 0, 3.747, 24.11, 3.7, 0, 3.764, 24.37, 3.87, 0, 3.772, 23.95, 4.18, 0, 3.753, 24.47, 4.3, 0, 4.476, 15.87, 3.4, 0.3, 4.330, 15.63, 3.65, 0.6, 4.382, 17.54, 3.76, 0.6, 4.477, 19.18, 3.53, 0.6,
  10.333, 19.84, 2.01, 0.7, 11.235, 20.52, 2.56, 0.1, 10.122, 16.76, 3.49, 0, 9.764, 23.77, 2.98, 0.5, 12.694, -1.45, 2.74, 0.25, 13.036, 10.96, 2.83, 0.6, 14.073, 64.38, 3.65, 0.05,
  14.750, 27.07, 2.37, 0.6, 13.911, 18.40, 2.68, 0.4, 19.044, -29.88, 2.6, 0.1, 18.921, -26.30, 2.05, 0, 18.350, -29.83, 2.7, 0.7, 18.466, -25.42, 2.82, 0.6, 12.140, -50.72, 2.6, 0, 8.158, -47.34, 1.78, 0,
  8.745, -54.71, 1.96, 0.05, 9.133, -43.43, 2.21, 0.9, 7.286, -37.10, 2.7, 0.8, 8.060, -40.00, 2.25, 0, 7.401, -29.30, 2.45, 0, 12.519, -57.11, 1.63, 0.95, 22.711, -46.88, 2.1, 0.9, 5.661, -34.07, 2.64, 0,
];
const D = Math.PI / 180, dir = (raH, dec) => new THREE.Vector3(Math.cos(dec * D) * Math.cos(raH * 15 * D), Math.cos(dec * D) * Math.sin(raH * 15 * D), Math.sin(dec * D));     // z: the pole
const LAT = 29.2;
export function makeStars() {
  const P = [], C = [], Z = []; let s = 91; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  // J2000 to the time of the war: along the ecliptic by the precession of 5000 years, with the pole's tilt of then
  const pre = new THREE.Matrix4().makeRotationX(24.0 * D).multiply(new THREE.Matrix4().makeRotationZ(-69.5 * D)).multiply(new THREE.Matrix4().makeRotationX(-23.44 * D));
  const put = (v, mag, warm, k = 1) => {
    v.applyMatrix4(pre); P.push(v.x, v.y, v.z); const c = new THREE.Color(0.74, 0.85, 1.0).lerp(new THREE.Color(1.0, 0.72, 0.45), warm), b = Math.pow(10, -0.4 * 0.62 * (mag - 1.9)) * k; C.push(c.r * b, c.g * b, c.b * b);
    Z.push(THREE.MathUtils.clamp(3.9 - mag * 0.5, 1.8, 4.4));
  };
  for (let i = 0; i < S.length; i += 4) put(dir(S[i], S[i + 1]), S[i + 2], S[i + 3]);
  const gal = dir(12.857, 27.13), ga = dir(17.761, -28.94), gb = new THREE.Vector3().crossVectors(gal, ga);       // the Milky Way's pole and its middle
  for (let i = 0; i < 900; i++) {
    const v = new THREE.Vector3();
    if (i < 330) { const z = R() * 2 - 1, a = R() * 6.2832, r = Math.sqrt(1 - z * z); v.set(r * Math.cos(a), r * Math.sin(a), z); put(v, 3.3 + R() * 1.6, R() * 0.7); } else {
      const a = (R() + R() - 1) * Math.PI, h = (R() + R() + R() - 1.5) * 0.17; v.copy(ga).multiplyScalar(Math.cos(a)).addScaledVector(gb, Math.sin(a)).addScaledVector(gal, h).normalize(); put(v, 4.4 + R() * 1.2, R() * 0.4, 0.85);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(Z, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { turn: { value: new THREE.Matrix3() }, moon: { value: new THREE.Vector3(0, 1, 0) }, amount: { value: 0 }, time: { value: 0 }, px: { value: 1 }, ...phoneUniforms() },
    vertexShader: /* glsl */ `
      uniform mat3 turn; uniform vec3 moon; uniform float amount; uniform float time; uniform float px;
      attribute vec3 color; attribute float size; varying vec3 vC;
      void main() {
        vec3 d = turn * position;
        float up = smoothstep(0.02, 0.32, d.y), tw = 1.0 + 0.28 * (1.0 - 0.6 * up) * sin(time * (2.0 + fract(position.x * 91.7) * 4.0) + position.y * 400.0);
        vC = color * amount * up * tw * (1.0 - 0.75 * smoothstep(0.9, 0.99, dot(d, moon))) * (1.0 - smoothstep(0.9995, 0.9997, dot(d, moon)));
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * d, 1.0);
        gl_Position = d.y < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(p.xy, p.w * 0.99999, p.w);
        gl_PointSize = size * px;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC;
      ${PH_SHADER}
      void main() {
        vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.0;
        if (r > 1.0) discard;
        gl_FragColor = vec4(vC * (1.0 - r) * 1.5, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Points(g, m); o.name = 'stars'; o.frustumCulled = false; o.renderOrder = -2; o.visible = false;
  const U = m.uniforms, M = new THREE.Matrix4(), X = new THREE.Matrix4(); let last = null;
  // the sky at an hour of the clock: the full moon month of Margashirsha has the Krittikas high towards midnight
  const turnTo = (h) => {
    if (last !== null && Math.abs(last - h) < 0.002) return; last = h;
    const lst = (h - 23.0) * 15.04 * D;            // the vernal point of then (near the Krittikas) crosses the south at 23:00
    // equatorial (x: vernal point, z: pole) -> hour angle -> x east, y up, z south
    const L = LAT * D, sl = Math.sin(L), cl = Math.cos(L);
    X.set(0, 1, 0, 0, cl, 0, sl, 0, sl, 0, -cl, 0, 0, 0, 0, 1);
    M.makeRotationZ(-lst).premultiply(X); U.turn.value.setFromMatrix4(M);
  };
  turnTo(21);
  o.userData.set = (t, moonDir) => { const a = Math.max(0, (t.night - 0.45) / 0.55); o.visible = a > 0.01; U.amount.value = a * t.stars; if (t.moon > 0) U.moon.value.copy(moonDir); else U.moon.value.set(0, -1, 0); };
  o.userData.tick = (cam, time, hour, pr) => { U.time.value = time % 1000; U.px.value = Math.max(1, pr); turnTo(hour ?? 21); };
  return o;
}
