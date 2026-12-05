// Clouds: fair-weather clouds drifting over the plain, on a dome round the camera.  A tileable noise picture made once
// at start is read twice (two sizes drifting at two speeds) and seen in perspective on a flat layer high up, so the
// clouds bunch up toward the horizon, where the haze of the image chain (look.js; on the phone tier the haze here)
// melts them into the sky.  Lit by the sun from one side, greyer where they are thick.  Two texture reads a pixel of sky: cheap on every tier.
import * as THREE from 'three';
import { fbmTexture } from './terrain.js';
import { PH_SHADER, phoneUniforms } from './phone.js';

export function makeClouds() {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    uniforms: {
      noiseTex: { value: fbmTexture(256, [4, 4, 4, 4], 5, 1234) }, time: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
      litCol: { value: new THREE.Color(1, 1, 1) }, shadeCol: { value: new THREE.Color(0.5, 0.55, 0.6) }, cover: { value: 0.52 }, opacity: { value: 0.9 },
      ...phoneUniforms(),
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = vec4(p.xy, p.w * 0.99999, p.w);    // at the far plane: behind everything, still depth tested
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D noiseTex; uniform float time; uniform vec3 sunDir; uniform vec3 litCol; uniform vec3 shadeCol;
      uniform float cover; uniform float opacity;
      varying vec3 vDir;
      ${PH_SHADER}
      void main() {
        vec3 d = normalize(vDir);
        if (d.y < 0.015) discard;
        vec2 p = d.xz / (d.y + 0.06) * 0.22;     // a flat layer seen in perspective
        vec2 w = vec2(time * 0.0016, time * 0.0007);
        float n = texture2D(noiseTex, p * 0.45 + w).r * 0.7 + texture2D(noiseTex, p * 1.9 - w * 1.7 + 0.37).r * 0.3;
        float c = smoothstep(cover, cover + 0.16, n);
        if (c < 0.004) discard;
        float thick = smoothstep(cover + 0.05, cover + 0.34, n);
        // the side toward the sun is bright, the thick middle and the underside greyer, a bright rim near the sun
        float mu = max(dot(d, sunDir), 0.0);
        float side = clamp(0.5 + 0.5 * dot(normalize(vec3(d.x, 0.0, d.z) + 1e-4), normalize(vec3(sunDir.x, 0.0, sunDir.z) + 1e-4)), 0.0, 1.0);
        vec3 col = mix(litCol, shadeCol, thick * (0.75 - 0.35 * side));
        col += litCol * (pow(mu, 10.0) * 1.2 + pow(mu, 3.0) * 0.25) * (1.0 - thick * 0.7);
        float fade = smoothstep(0.015, 0.16, d.y);
        gl_FragColor = vec4(col, c * opacity * fade);
        #ifdef USE_FOG
        gl_FragColor.rgb = phSkyHaze(gl_FragColor.rgb, d);     // the phone tier: haze here, not in an image chain
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), m);
  mesh.name = 'clouds'; mesh.frustumCulled = false; mesh.renderOrder = -1;
  return mesh;
}
