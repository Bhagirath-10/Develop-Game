// What the painted things of a set (game/scene_places.js, scene_rooms.js) are made of.  A hall was floor, carpets, hangings, pillars and
// beams of one flat colour each.  Every corner carries what it belongs to and where it is on it (`stuff`: a number, two lengths and one
// value more, in cm), and the set's own shader paints it from that: no picture, no draw, no light more.
//   FLOOR    beaten, polished clay: large soft patches, fine grain, lighter where people walk, dark along the walls and round the feet of the
//            pillars, a weak sheen toward the door.   u, v: along the room; w: worn (over 0) or dark (under 0), 1 at the most
//   RUG      a woven carpet: rows of weft with streaks of the dye, small lozenges, a dark guard line along its long edges.  u: across, v: along; w: half its width
//   BAND     its border: teeth of the dark dye, no ruler's line.  u: across, v: along; w: half its width
//   HANG     a hanging cloth: soft folds, darker below.  u: across, v: down from its rail; w: the width of a fold
//   TRIM     the border at its foot (as HANG)
//   WOOD     grain along it, the paint rubbed where hands and backs touch it, dark at the foot.  u: along, v: round it; w: height over the floor
//   WALL     plaster: patches, the trowel, dirt at the foot.  u: along, v: height
//   REST     whatever else is painted in the same mesh (a throne, rings, lamps, chests): old paint, a little uneven.  u, v, w: where it is
// The fine parts (weave, grain) end with the distance before they could shimmer; the low steps leave them out.
import * as THREE from 'three';
import './phone.js';          // (first: its shader chunks are the ones changed below)
import { RQ } from './quality.js';

export const IS = { FLOOR: 1, RUG: 2, BAND: 3, HANG: 4, TRIM: 5, WOOD: 6, WALL: 7, REST: 8 };
export const ROOM = { get x() { return RQ.low || RQ.lite ? 0 : 1; }, y: 0.74, z: 0.3, w: 0 };          // x: the fine parts; y: how bright a dye may be; z: the sheen of the floor

// geo gets what it is and where: at(x, y, z) -> [u, v, w, dark] in metres; dark, 0 to 1: how much stands on it or beside it and takes its light
export function stuff(geo, is, at) {
  const p = geo.attributes.position, a = new Int16Array(p.count * 4), cm = (q) => Math.max(-32000, Math.min(32000, Math.round(q * 100)));
  for (let i = 0; i < p.count; i++) { const s = at(p.getX(i), p.getY(i), p.getZ(i), i); a[i * 4] = is * 100 + Math.round(45 * (s[3] || 0)); a[i * 4 + 1] = cm(s[0]); a[i * 4 + 2] = cm(s[1]); a[i * 4 + 3] = cm(s[2] || 0); }
  geo.setAttribute('stuff', new THREE.BufferAttribute(a, 4)); return geo;
}
// all of a list have it before they become one mesh
export function stuffAll(P) {
  if (P.some((g) => g.attributes.stuff)) for (const g of P) if (!g.attributes.stuff) stuff(g, IS.REST, (x, y, z) => [x, y, z]);
  return P;
}
export function stuffMat(m) { m.defines = { ...(m.defines || {}), STUFF: '' }; return m; }

for (const k of ['standard', 'physical']) THREE.ShaderLib[k].uniforms.phRoom = { value: ROOM };
const C = THREE.ShaderChunk;
C.color_pars_vertex += '\n#ifdef STUFF\nattribute vec4 stuff;\nvarying vec4 vStuff;\nvarying vec3 vDoor;\n#endif\n';
C.color_vertex += '\n#ifdef STUFF\nvStuff = stuff * 0.01;\nvDoor = ( modelViewMatrix * vec4( 0.0, 0.0, 1.0, 0.0 ) ).xyz;\n#endif\n';
C.color_pars_fragment += /* glsl */ `
#ifdef STUFF
uniform vec4 phRoom;
varying vec4 vStuff;
varying vec3 vDoor;
float stHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float stNoise( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( stHash( i ), stHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( stHash( i + vec2( 0.0, 1.0 ) ), stHash( i + 1.0 ), f.x ), f.y ); }
// a dye of plants: less pure than a painter's colour, a quarter less bright
vec3 stDye( vec3 c ) { float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); return ( mix( vec3( l ), c, 0.7 ) + vec3( 0.014, 0.008, 0.004 ) ) * phRoom.y; }
// two baths of the dye: one a little warmer and deeper, one paler, in broad soft patches
vec3 stBath( vec3 c, vec2 st ) { float k = smoothstep( 0.25, 0.75, stNoise( st * 0.9 + 5.0 ) ); return c * mix( vec3( 0.80, 0.84, 0.92 ), vec3( 1.20, 1.10, 0.98 ), k ); }
// a pattern of n repeats a metre, gone before a repeat is two points of the picture wide
float stNear( float px, float n ) { return 1.0 - smoothstep( 0.18, 0.45, px * n ); }
#endif
`;
C.color_fragment += /* glsl */ `
#ifdef STUFF
float stSheen = 0.0;
if ( vStuff.x > 0.5 ) {
  int stK = int( vStuff.x + 0.5 ); vec2 st = vStuff.yz; float sw = vStuff.w;
  float px = max( length( dFdx( st ) ), length( dFdy( st ) ) ) + 1e-5, fine = phRoom.x;
  vec3 sc = diffuseColor.rgb; float stDark = clamp( ( vStuff.x - float( stK ) ) / 0.45, 0.0, 1.0 );
  if ( stK == 1 ) {
    float big = stNoise( st * 0.45 + 7.0 ) * 0.62 + stNoise( st * 1.9 ) * 0.38, worn = max( sw, 0.0 ), dark = max( - sw, 0.0 );
    sc *= 0.66 + 0.56 * big; sc = mix( vec3( dot( sc, vec3( 0.2126, 0.7152, 0.0722 ) ) ), sc, 0.78 ); sc = mix( sc, sc * vec3( 1.05, 0.98, 0.88 ), stNoise( st * 0.8 + 31.0 ) );
    sc *= 1.0 + 0.34 * worn * ( 0.55 + 0.6 * big );
    if ( fine > 0.0 ) { float n1 = stNear( px, 22.0 ), n2 = stNear( px, 90.0 ); sc *= 1.0 + n1 * 0.16 * ( stNoise( st * 22.0 ) - 0.5 ) + n2 * 0.14 * ( stNoise( st * 90.0 ) - 0.5 ); }
    sc *= 1.0 - 0.68 * dark * ( 0.4 + 0.6 * dark );
    stSheen = ( 0.45 + 0.55 * big ) * ( 0.7 + 0.3 * worn ) * ( 1.0 - dark );
  } else if ( stK == 2 ) {
    float d = sw - abs( st.x ); sc = stBath( stDye( sc ), st );
    sc *= 1.06 + 0.24 * stNoise( vec2( st.x * 0.7, st.y * 7.0 ) );                    // (the dye was never twice the same: streaks along the weft)
    // a net of lozenges over the whole field, a small one in the middle of each
    float w1 = 0.02 + px * 1.6, l1 = abs( fract( ( st.x + st.y * 0.72 ) * 1.7 ) - 0.5 ), l2 = abs( fract( ( st.x - st.y * 0.72 ) * 1.7 ) - 0.5 );
    float net = 1.0 - smoothstep( 0.035, 0.035 + w1 * 2.0, min( l1, l2 ) ), dot1 = smoothstep( 0.36, 0.36 + w1 * 2.0, min( l1, l2 ) );
    sc *= 1.0 + ( 0.2 * dot1 - 0.12 * net ) * ( 1.0 - smoothstep( 0.03, 0.09, px ) ) * smoothstep( 0.2, 0.22, d );          // (from about 8 m on it goes out into the plain cloth: there it could only shimmer)
    float g = smoothstep( 0.1, 0.11 + px, d ) * ( 1.0 - smoothstep( 0.17, 0.18 + px, d ) ); sc *= 1.0 - 0.45 * g;
    if ( fine > 0.0 ) { float n = stNear( px, 45.0 ); if ( n > 0.0 ) sc *= 1.0 + n * ( 0.13 * sin( st.y * 283.0 ) * sin( st.x * 140.0 ) + 0.16 * ( stNoise( st * vec2( 24.0, 70.0 ) ) - 0.5 ) ); }
  } else if ( stK == 3 ) {
    float e = abs( st.x ) / max( sw, 0.01 ), t = abs( fract( st.y / 0.11 ) - 0.5 ) * 2.0;
    sc = stDye( sc ) * 0.8 * ( 0.8 + 0.3 * stNoise( st * vec2( 9.0, 5.0 ) ) ); float k = smoothstep( 0.0, 0.12 + px * 8.0, e - 0.28 - 0.62 * t );
    sc = mix( sc, sc * vec3( 0.34, 0.2, 0.2 ), k * ( 0.6 - 0.3 * smoothstep( 0.02, 0.07, px ) ) );          // (dark teeth on gold, eleven to the metre, ran past a walker like a flicker: a soft dye, softer still far off)
  } else if ( stK == 4 || stK == 5 ) {
    float sway = ( stNoise( vec2( st.x * 1.3, st.y * 0.8 ) ) - 0.5 ) * 0.9, f = 0.5 - 0.5 * cos( 18.85 * st.x / max( sw, 0.05 ) + 2.6 * sway * min( st.y, 1.5 ) + 2.0 * stNoise( vec2( st.x * 1.7, 3.0 ) ) );
    float f2 = stNoise( vec2( st.x * 9.0 + sway, st.y * 0.7 ) ); sc = stDye( sc ); sc = mix( sc, stBath( sc, st ), 0.5 ) * ( 1.0 + 0.26 * f * f * ( 3.0 - 2.0 * f ) + 0.24 * f2 ); sc *= 0.9 + 0.2 * stNoise( st * vec2( 1.2, 4.0 ) );
    if ( stK == 5 ) { float t = abs( fract( st.x / 0.15 ) - 0.5 ) * 2.0; sc = mix( sc, sc * vec3( 0.36, 0.2, 0.2 ), smoothstep( 0.0, 0.03 + px * 1.5, t * 0.14 - st.y ) ); }
    if ( fine > 0.0 ) { float n = stNear( px, 45.0 ); if ( n > 0.0 ) sc *= 1.0 + n * 0.12 * sin( st.y * 283.0 ) * sin( st.x * 283.0 ); }
  } else if ( stK == 6 ) {
    float g = stNoise( vec2( st.x * 1.1, st.y * 14.0 ) + 3.0 ); sc = mix( vec3( dot( sc, vec3( 0.2126, 0.7152, 0.0722 ) ) ), sc, 0.7 ) * ( 0.66 + 0.46 * g ); sc *= mix( vec3( 0.84, 0.86, 0.9 ), vec3( 1.1, 1.06, 1.0 ), stNoise( vec2( st.x * 0.9, st.y * 1.5 ) + 21.0 ) );
    if ( fine > 0.0 ) { float n = stNear( px, 60.0 ); if ( n > 0.0 ) sc *= 1.0 + n * 0.3 * ( stNoise( vec2( st.x * 3.0, st.y * 75.0 ) ) - 0.5 ); }
    float hand = 1.0 - smoothstep( 0.18, 0.75, abs( sw - 1.12 ) ), bare = hand * smoothstep( 0.42, 0.75, stNoise( vec2( st.x * 2.6, st.y * 7.0 ) + 11.0 ) );
    sc = mix( sc, max( dot( sc, vec3( 0.4 ) ), 0.02 ) * vec3( 1.7, 1.15, 0.72 ), 0.5 * bare ); sc *= 1.0 - 0.45 * ( 1.0 - smoothstep( 0.0, 0.55, sw ) );
  } else if ( stK == 8 ) {
    float l = dot( sc, vec3( 0.2126, 0.7152, 0.0722 ) ); sc = mix( vec3( l ), sc, 0.76 ) * ( 0.72 + 0.4 * stNoise( vec2( st.x + sw, st.y * 1.3 ) * 2.3 + 41.0 ) );
    if ( fine > 0.0 ) { float n = stNear( px, 20.0 ); sc *= 1.0 + n * 0.22 * ( stNoise( vec2( st.x + sw, st.y ) * 17.0 ) - 0.5 ); }
  } else {
    sc = mix( vec3( dot( sc, vec3( 0.2126, 0.7152, 0.0722 ) ) ), sc, 0.74 );
    float big = stNoise( st * 0.7 + 17.0 ) * 0.6 + stNoise( st * vec2( 2.4, 3.1 ) ) * 0.4; sc *= 0.8 + 0.3 * big;
    if ( fine > 0.0 ) { float n = stNear( px, 26.0 ); sc *= 1.0 + n * 0.1 * ( stNoise( st * vec2( 9.0, 26.0 ) ) - 0.5 ); }
    sc *= mix( vec3( 0.62, 0.55, 0.47 ), vec3( 1.0 ), smoothstep( 0.0, 0.5 + 0.5 * big, st.y ) );
  }
  diffuseColor.rgb = sc * ( 1.0 - 0.7 * stDark * ( 0.45 + 0.55 * stDark ) ); stSheen *= 1.0 - stDark;
}
#endif
`;
C.opaque_fragment = `#if defined( STUFF ) && defined( USE_FOG )
if ( stSheen > 0.0 ) {
  // the light of the door on the polished floor: seen toward the door, the flatter the look the more; its colour is the air's outside
  vec3 stV = normalize( vViewPosition ), stR = reflect( - stV, normal ), stD = normalize( vDoor ); float stF = 1.0 - clamp( dot( normal, stV ), 0.0, 1.0 );
  outgoingLight += phHaze0.rgb * ( phRoom.z * stSheen * stF * stF * stF * smoothstep( 0.55, 1.0, dot( stR, stD ) ) );
}
#endif
` + C.opaque_fragment;
