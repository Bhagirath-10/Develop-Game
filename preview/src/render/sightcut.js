// The follow camera's line of sight through leaves and awnings (cheap, phone first): the fragments of the materials
// given to sightCut() that sit between the camera and the hero (a soft tube round the line from the camera to his
// head, wider at his end) or right at the lens are left out with a small dither, so a crown he rides under, a market
// awning beside his horse or a low branch never fills the screen.  One shared uniform, set once a frame by the camera
// (main.js updateCamera: the hero's head in view space; w = 0 turns it off, e.g. in the first-person view); a few
// instructions a fragment on those materials only; the shadows are unchanged (the depth pass has no cut).
// A crown right beside the lens is more than a hole can mend: the leaves behind the hole fill the same part of the picture
// (half of it was black leaves while he waited for Karna).  So of a tree whose crown is within 3.5 m of the lens and takes
// more than its share of the picture (LEAF) the leaves on this side are left out too, softly by their distance, and the limbs near
// the lens with them; its trunk, the leaves at its far side and every other tree stay.  leafCut() finds those crowns, two at most, and eases in and out.
import * as THREE from 'three';

// xyz: the hero's head (the camera's pivot) in view space; w: 1 on, 0 off
export const SIGHT = { value: new THREE.Vector4(0, 0, 0, 0) };
export const SIGHT_R = { near: 1.5, cam: 0.7, hero: 1.35 };       // metres: round the lens; the tube's radius at the camera and at the hero

// Leaves go by clumps of 22 cm that stay where they are on the tree (LEAF_AT), not by dots of the screen: no print pattern, and
// nothing swims while he drives.
// edge: a crown so near the lens (m) is cut, one further off than the second number no more; fill: the same with the part of the
// picture it takes; under: the same with the lens' height over its lowest leaves (he who walks under a tree and looks up sees its
// leaves: only a crown at the height of the lens stands in the way); reach: how far from the lens its leaves are out of the way,
// the more of the picture it takes the further (metres when it takes full[1] of it), all there again at soft times that.  What
// lies behind stays, so a tree on his way is never bare, with single leaves hanging in the air.
export const LEAF = { edge: [3, 3.8], fill: [0.2, 0.12], under: [0.3, 0.1], full: [0.12, 0.45], reach: 6.5, soft: 1.35, wheels: 3.5 / 6.5, trunk: 0.7, on: 1 };
export const CROWNS = { at: { value: [new THREE.Vector4(), new THREE.Vector4()] }, k: { value: new THREE.Vector2() }, low: { value: new THREE.Vector2() } };          // (low: how far below its middle a crown's lowest leaves are)
const LEAF_AT = /* glsl */ `
  float cellAt( vec3 p, float n ) { vec3 c = floor( ( p * mat3( viewMatrix ) + cameraPosition ) * n ); c = fract( c * vec3( 0.1031, 0.1030, 0.0973 ) ); c += dot( c, c.yzx + 33.33 ); return fract( ( c.x + c.y ) * c.z ); }
  float leafAt( vec3 p ) { return cellAt( p, 4.5 ); }
  // how far from the lens the crown c is out of the way at p: its leaves; and its limbs, which stood bare before the lens as black
  // spikes, as far (what is higher than its lowest leaves and not the trunk, LEAF.trunk m round its middle)
  float outTo( vec4 c, float k, float low, vec3 p, bool leaf ) {
    vec3 q = p - c.xyz; if ( length( q ) > c.w ) return 0.0; float r = ${LEAF.reach.toFixed(1)} * k; if ( leaf ) return r;
    vec3 u = viewMatrix[ 1 ].xyz; float h = dot( q, u ); return h > - low && length( q - u * h ) > ${LEAF.trunk.toFixed(1)} ? r : 0.0;
  }`;
const LEAVES = (leaf) => /* glsl */ `
  if ( uCrownK.x + uCrownK.y > 0.01 ) {
    vec3 lp = - vViewPosition; bool lb = ${leaf}; float lr = max( outTo( uCrown[ 0 ], uCrownK.x, uCrownLow.x, lp, lb ), outTo( uCrown[ 1 ], uCrownK.y, uCrownLow.y, lp, lb ) );
    float lh = lr > 0.0 ? 1.0 - smoothstep( lr, lr * ( lb ? ${LEAF.soft.toFixed(2)} : 1.08 ) + 0.01, length( lp ) ) : 0.0;          // (wood ends short and fine: in clumps it was scraps in the air)
    if ( lh > ( lb ? leafAt( lp ) : cellAt( lp, 60.0 ) ) ) discard;
  }
`;

const CUT = (leaf) => /* glsl */ `
  if ( uSight.w > 0.5 ) {
    vec3 sp = - vViewPosition; vec3 sq = uSight.xyz; float sl = max( dot( sq, sq ), 1e-4 );
    float st = dot( sp, sq ) / sl;
    float sd = length( sp - sq * clamp( st, 0.0, 1.0 ) );
    float sr = mix( ${SIGHT_R.cam.toFixed(2)}, ${SIGHT_R.hero.toFixed(2)}, clamp( st, 0.0, 1.0 ) );
    // in the tube before the hero (not the leaves behind him), or close to the lens: a 2 x 2 dither at the edge
    float sa = st < 1.04 ? 1.0 - smoothstep( sr * 0.6, sr, sd ) : 0.0;
    sa = max( sa, 1.0 - smoothstep( ${(SIGHT_R.near * 0.6).toFixed(2)}, ${SIGHT_R.near.toFixed(2)}, length( sp ) ) );
    float sb = mod( floor( gl_FragCoord.x ) + 2.0 * floor( gl_FragCoord.y ), 4.0 ) * 0.25 + 0.125;
    ${leaf ? `if ( ${leaf} ) sb = leafAt( sp );` : ''}
    if ( sa > sb ) discard;
  }
`;

const done = new WeakSet();
// add the cut to a three.js lit material (Standard / Phong / Lambert: they have vViewPosition); its own
// onBeforeCompile runs first; the program cache key keeps the materials with and without the cut apart.
// `leaf`: which of its fragments are leaves (glsl; 'true': all of them, 'false': none, the wood of a tree), for the crown beside the lens
export function sightCut(m, leaf = null) {
  if (!m || done.has(m) || !(m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial)) return m;
  done.add(m);
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = function (sh, r) {
    if (prev) prev.call(this, sh, r);
    sh.uniforms.uSight = SIGHT; if (leaf) { sh.uniforms.uCrown = CROWNS.at; sh.uniforms.uCrownK = CROWNS.k; sh.uniforms.uCrownLow = CROWNS.low; }
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec4 uSight;${leaf ? '\nuniform vec4 uCrown[ 2 ];\nuniform vec2 uCrownK;\nuniform vec2 uCrownLow;' + LEAF_AT : ''}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + CUT(leaf) + (leaf ? LEAVES(leaf) : ''));
  };
  m.customProgramCacheKey = () => prevKey() + '|sight' + (leaf ? '|leaf ' + leaf : '');
  m.needsUpdate = true;
  return m;
}

// the camera: the hero's head (scene position) seen from the camera now; null turns the cut off
const _s = new THREE.Vector3();
export function setSight(camera, head) {
  CROWNS.k.value.set(0, 0);
  if (!head) { SIGHT.value.w = 0; return; }
  camera.updateMatrixWorld();
  _s.copy(head).applyMatrix4(camera.matrixWorldInverse);
  SIGHT.value.set(_s.x, _s.y, _s.z, 1);
}

// The part of the camera's picture a crown c { x, y, z (scene), rh, rv } takes: 13 x 7 looks through the picture.  c is the
// ellipsoid the camera keeps out of, but the outer boughs hang low, down to HANG times rv below its middle also at its rim: a
// crown is an upright drum here (where he waits for Karna a third of the picture was leaves where the ellipsoid took a fourteenth).
const LOWER = 1.25, HANG = 1.3, TOP = 0.9;
const _o = new THREE.Vector3(), _d = new THREE.Vector3();
export function fillOf(camera, c) {
  if (!edgeOf(camera, c)) return 1;
  const e = camera.matrixWorld.elements, t = Math.tan((camera.fov * Math.PI) / 360), w = t * camera.aspect, R = c.rh, ox = e[12] - c.x, oz = e[14] - c.z, lo = c.y - c.rv * HANG - e[13], hi = c.y + c.rv * TOP - e[13], C = ox * ox + oz * oz - R * R; let n = 0;
  for (let i = 0; i < 13; i++) for (let j = 0; j < 7; j++) {
    const x = ((i + 0.5) / 6.5 - 1) * w, y = ((j + 0.5) / 3.5 - 1) * t, dx = e[0] * x + e[4] * y - e[8], dy = e[1] * x + e[5] * y - e[9], dz = e[2] * x + e[6] * y - e[10];
    const A = dx * dx + dz * dz + 1e-9, B = ox * dx + oz * dz, D = B * B - A * C; if (D < 0) continue; const q = Math.sqrt(D); let a = Math.max(0, (-B - q) / A), b = (-B + q) / A;
    if (Math.abs(dy) > 1e-6) { const u = lo / dy, v = hi / dy; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } else if (lo > 0 || hi < 0) continue;
    if (b > a) n++;
  }
  return n / 91;
}
// how far the lens is from the crown's outermost leaves (m; 0: among them)
function edgeOf(camera, c) {
  const e = camera.matrixWorld.elements; return Math.hypot(Math.max(0, Math.hypot(e[12] - c.x, e[14] - c.z) - c.rh), Math.max(0, c.y - c.rv * HANG - e[13], e[13] - c.y - c.rv * TOP));
}
// is a crown in the way?  (was: what it was a moment ago; the numbers to come out of it are further off, so it does not go to and fro)
// 0: no; 1: yes; LEAF.wheels: yes, on a chariot under its lowest leaves (his lens is high and far behind him, and drives into them): only 3.5 m
// round the lens, so the crown over him is not bare
export function inTheWay(camera, c, was = 0, wheels = false) {
  const e = camera.matrixWorld.elements, i = was ? 1 : 0; const under = e[13] - (c.y - c.rv * LOWER) < LEAF.under[was === 1 ? 1 : 0]; if (under && !wheels) return 0;
  return edgeOf(camera, c) < LEAF.edge[i] && fillOf(camera, c) > LEAF.fill[i] ? (under ? LEAF.wheels : 1) : 0;
}
const wish = (f) => Math.max(0, Math.min(1, (f - LEAF.full[0]) / (LEAF.full[1] - LEAF.full[0])));
// every frame, after setSight: `crowns` near the lens (each with X, Z: its place on the map in metres, by which it is known again)
// (the share is counted in 91 looks and goes up and down by one or two as the camera swings: a change smaller than STEADY is none, so the edge does not go to and fro)
const STEADY = 0.15;
let live = []; const EASE = 2.5;          // in less than half a second, so nothing pops at a gallop
export function leafCut(camera, crowns, dt, wheels = false) {
  camera.updateMatrixWorld(); for (const s of live) s.to = 0;
  for (const c of crowns) {
    let s = live.find((x) => Math.abs(x.X - c.X) < 0.5 && Math.abs(x.Z - c.Z) < 0.5); const most = inTheWay(camera, c, s && s.on ? s.most : 0, wheels); if (!most) { if (s) { s.on = false; s.c = c; } continue; }
    if (!s) live.push((s = { X: c.X, Z: c.Z, k: 0 })); const f = wish(fillOf(camera, c)); if (!s.on || Math.abs(f - s.want) > STEADY) s.want = f; s.on = true; s.most = most; s.to = LEAF.on * Math.min(most, s.want); s.c = c;
  }
  for (const s of live) s.k += Math.max(-dt * EASE, Math.min(dt * EASE, s.to - s.k));
  live = live.filter((s) => s.k > 0.001 && crowns.includes(s.c)).sort((a, b) => b.k - a.k);
  for (let i = 0; i < 2; i++) {
    const s = live[i], v = CROWNS.at.value[i]; CROWNS.k.value.setComponent(i, s ? s.k : 0); if (!s) continue; CROWNS.low.value.setComponent(i, s.c.rv * HANG);
    _o.set(s.c.x, s.c.y, s.c.z).applyMatrix4(camera.matrixWorldInverse); v.set(_o.x, _o.y, _o.z, Math.max(s.c.rh, s.c.rv) * 1.35 + 0.6);          // (the drawn leaves reach past the ellipsoid)
  }
  return live;
}
