// The follow camera's line of sight through leaves and awnings (cheap, phone first): the fragments of the materials
// given to sightCut() that sit between the camera and the hero (a soft tube round the line from the camera to his
// head, wider at his end) or right at the lens are left out with a small dither, so a crown he rides under, a market
// awning beside his horse or a low branch never fills the screen.  One shared uniform, set once a frame by the camera
// (main.js updateCamera: the hero's head in view space; w = 0 turns it off, e.g. in the first-person view); a few
// instructions a fragment on those materials only; the shadows are unchanged (the depth pass has no cut).
import * as THREE from 'three';

// xyz: the hero's head (the camera's pivot) in view space; w: 1 on, 0 off
export const SIGHT = { value: new THREE.Vector4(0, 0, 0, 0) };
export const SIGHT_R = { near: 1.5, cam: 0.7, hero: 1.35 };       // metres: round the lens; the tube's radius at the camera and at the hero

const CUT = /* glsl */ `
  if ( uSight.w > 0.5 ) {
    vec3 sp = - vViewPosition; vec3 sq = uSight.xyz; float sl = max( dot( sq, sq ), 1e-4 );
    float st = dot( sp, sq ) / sl;
    float sd = length( sp - sq * clamp( st, 0.0, 1.0 ) );
    float sr = mix( ${SIGHT_R.cam.toFixed(2)}, ${SIGHT_R.hero.toFixed(2)}, clamp( st, 0.0, 1.0 ) );
    // in the tube before the hero (not the leaves behind him), or close to the lens: a 2 x 2 dither at the edge
    float sa = st < 1.04 ? 1.0 - smoothstep( sr * 0.6, sr, sd ) : 0.0;
    sa = max( sa, 1.0 - smoothstep( ${(SIGHT_R.near * 0.6).toFixed(2)}, ${SIGHT_R.near.toFixed(2)}, length( sp ) ) );
    float sb = mod( floor( gl_FragCoord.x ) + 2.0 * floor( gl_FragCoord.y ), 4.0 ) * 0.25 + 0.125;
    if ( sa > sb ) discard;
  }
`;

const done = new WeakSet();
// add the cut to a three.js lit material (Standard / Phong / Lambert: they have vViewPosition); its own
// onBeforeCompile runs first; the program cache key keeps the materials with and without the cut apart
export function sightCut(m) {
  if (!m || done.has(m) || !(m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial)) return m;
  done.add(m);
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = function (sh, r) {
    if (prev) prev.call(this, sh, r);
    sh.uniforms.uSight = SIGHT;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uSight;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + CUT);
  };
  m.customProgramCacheKey = () => prevKey() + '|sight';
  m.needsUpdate = true;
  return m;
}

// the camera: the hero's head (scene position) seen from the camera now; null turns the cut off
const _s = new THREE.Vector3();
export function setSight(camera, head) {
  if (!head) { SIGHT.value.w = 0; return; }
  camera.updateMatrixWorld();
  _s.copy(head).applyMatrix4(camera.matrixWorldInverse);
  SIGHT.value.set(_s.x, _s.y, _s.z, 1);
}
