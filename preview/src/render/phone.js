// Shader parts of the phone tier (src/render/quality.js), shared by every material: see PH below.
import * as THREE from 'three';
import { gritPicture } from './grit.js';
import { RQ } from './quality.js';

// The phone tier (quality.js) has no image chain: the haze is laid on in every material (before tone mapping, as the
// image chain does), and the exposure, ACES tone mapping, colour grade and vignette are three.js's "custom" tone
// mapping at the end of every material.  Their values are shared by every material: plain {x, y, z, w} objects, which
// three.js does not copy when it makes a material's uniforms (a Vector4 it would), so setting them here changes them
// everywhere at once.  The haze is on where the scene has fog (USE_FOG: only the phone tier sets scene.fog), the
// grade where grade0.z is 1.
export const PH = {
  haze0: { x: 0.8, y: 0.78, z: 0.74, w: 0.0005 },     // haze colour, density (1/m at the ground)
  haze1: { x: 0, y: 0, z: 0, w: 0 },                   // sun colour of the glow, glow strength
  haze2: { x: 0, y: 1, z: 0, w: 0.4 },                 // sun direction (world), haze over the sky at the horizon
  haze3: { x: 0, y: 1 / 70, z: 260, w: 520 },          // haze base height, fall-off with height, the far fade from .. to (m)
  hazeMark: { x: 0, y: 0, z: 0, w: 1e6 },              // the landmark whose near version is drawn (landmarks.js): its middle x, z, half its side, its foot (m)
  hazeWall: { x: 0, y: 0, z: 0, w: 1e6 },              // the same for the town wall: the middle x, z of its square, half its side, its foot (m)
  hazeLand: { x: 0.5, y: 0.48, z: 0.4, w: 1 },         // the land beyond the near picture, below the horizon: its colour as a part of the haze's; how much of it is seen (thick air: less)
  hazeSea: { x: 0.47, y: 0.55, z: 0.585, w: 0 },       // the same for water; how much water lies that way ..
  hazeWet: { x: 0, y: 1, z: 1, w: 0 },                 // .. the way to it (world x, z), the cosine of half its width (render/farworld.js)
  grade0: { x: 1, y: 1, z: 0, w: 0.28 },               // saturation, contrast, on (1), vignette
  grade1: { x: 0, y: 0, z: 0, w: 1 },                  // warm highlights, 1 / drawing width
  grade2: { x: 0, y: 0, z: 0, w: 1 },                  // cool shadows, 1 / drawing height
  grade3: { x: 1, y: 1, z: 1, w: 0 },                  // gain
  hazeSharp: { x: 0, y: 0, z: 0, w: 0 },               // x: how much sharper a copy of a picture is read (look.js resize; below); y: how much of what burns at night burns (look.js lampLevel; farworld.js)
};
const PH_NAMES = Object.keys(PH).map((k) => 'ph' + k[0].toUpperCase() + k.slice(1));
// the uniforms for a ShaderMaterial of ours (sky, clouds, dust)
export function phoneUniforms() {
  const u = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
  Object.keys(PH).forEach((k, i) => { u[PH_NAMES[i]] = { value: PH[k] }; });
  return u;
}
for (const lib of Object.values(THREE.ShaderLib)) {
  if (lib && lib.uniforms) Object.keys(PH).forEach((k, i) => { lib.uniforms[PH_NAMES[i]] = { value: PH[k] }; });
}
const PH_DECL = PH_NAMES.filter((n) => /Haze/.test(n)).map((n) => `uniform vec4 ${n};`).join('\n');
// haze over a lit surface: d is the world offset from the camera (the same height haze as the image chain's), and
// past haze3.z .. haze3.w everything fades into the haze (the phone draws nothing beyond)
const PH_HAZE = /* glsl */ `
vec3 phScatter( vec3 rd ) {
  float mu = max( dot( rd, phHaze2.xyz ), 0.0 );
  return phHaze0.rgb + phHaze1.rgb * phHaze1.w * ( 0.75 * pow( mu, 10.0 ) + 0.18 * mu * mu );
}
// What lies beyond the near picture: above the horizon the air, below it the plain far off (or the river), darker than the sky, and paler the farther it is.  All that fades
// into the distance fades into this, and the sky draws it below the horizon: so no seam where the near ground ends, and a far town stands on land.  (It was the sky's own
// colour on both sides: the horizon seemed to lie where the near ground ends, and the towns hung above it.)  air: phScatter( rd )
vec3 phBeyond( vec3 rd, vec3 air ) {
  float below = ( 1.0 - smoothstep( 0.0003, 0.0027, rd.y ) ) * phHazeLand.w;          // (a little above the eye's own height: the foot of a town 2 km off stands some metres higher than the river)
  if ( below <= 0.0 ) return air;
  float t = max( cameraPosition.y - min( phHaze3.x, 4.0 ), 2.0 ) / max( - rd.y, 1e-4 );
  vec3 part = phHazeLand.rgb;
  float wet = phHazeSea.w * smoothstep( phHazeWet.z - 0.15, phHazeWet.z + 0.15, dot( normalize( rd.xz + vec2( 1e-5 ) ), phHazeWet.xy ) ) * ( 1.0 - smoothstep( 500.0, 1900.0, t ) );          // (it begins as bright as the near water ends, and goes over into the far bank)
  part = mix( mix( part, part * 0.35 + vec3( 0.27, 0.32, 0.36 ) * phHazeLand.g / 0.48, smoothstep( 300.0, 3500.0, t ) ), phHazeSea.rgb, wet );
  return mix( air, ( phHaze0.rgb + ( air - phHaze0.rgb ) * 0.2 ) * part, below );          // (less of the glow round the sun: against it the land is dark)
}
// a great landmark (the palace, a gate: landmarks.js) keeps its shape past the far fade
float phMarkFade( float dist ) {
  float w = phHaze3.w;
  float s = 0.25 * smoothstep( phHaze3.z, w, dist ) + 0.3 * clamp( ( dist - w ) / ( 2.0 * w ), 0.0, 1.0 );
  return mix( s, 0.78, smoothstep( w * 2.0, 6000.0, dist ) );
}
// what stands higher than the plain (a hill and all that is on it, a town's walls and roofs, the shapes of render/farworld.js) comes out of the mist and never goes
// into it wholly: at the edge of the near picture as at 6 km (plan 27, 5.3)
float phFar( float dist ) {
  float w = phHaze3.w;
  return 0.36 * smoothstep( phHaze3.z * 0.6, w, dist ) + 0.1 * clamp( ( dist - w ) / ( 2.0 * w ), 0.0, 1.0 ) + 0.27 * smoothstep( w * 2.0, max( 6000.0, w * 3.0 ), dist );
}
vec3 phHazeApply( vec3 col, vec3 d ) {
  float dist = max( length( d ), 1e-3 );
  vec3 rd = d / dist;
  float fall = phHaze3.y;
  float k = rd.y * fall * dist;
  float h = max( cameraPosition.y - phHaze3.x, 0.0 );
  float integ = phHaze0.w * exp( - fall * h ) * ( abs( k ) > 1e-4 ? ( 1.0 - exp( - k ) ) / ( rd.y * fall ) : dist );
  vec3 p = cameraPosition + d;
  #ifdef LANDMARK_FAR
    float far = phMarkFade( dist );
  #else
    bool mark = p.y > phHazeMark.w && max( abs( p.x - phHazeMark.x ), abs( p.z - phHazeMark.y ) ) < phHazeMark.z;
    mark = mark || ( p.y > phHazeWall.w && abs( max( abs( p.x - phHazeWall.x ), abs( p.z - phHazeWall.y ) ) - phHazeWall.z ) < 7.5 );
    float far = mark ? phMarkFade( dist ) : smoothstep( phHaze3.z, phHaze3.w, dist );
  #endif
  #ifdef FAR_KEEP
    float most = phFar( dist ); far = mix( far, most, vFogKeep );
  #endif
  #ifdef FAR_SHRINK          // (a tree never goes all into the mist: it stands there darker than what is behind it, and grows small into the ground at the end: fog_vertex)
    far = min( far, 0.42 );
  #endif
  #if defined( FAR_KEEP ) && FAR_KEEP == 1
    if ( far > 0.985 ) discard;          // (a tree of the plain that is all mist: against the plain nobody saw it, against a hill behind it stood there white)
  #endif
  float mist = 1.0 - exp( - integ ), amount = max( mist, far ); vec3 air = phScatter( rd ), low = rd;
  #ifdef FAR_KEEP
    // (the foot of a hill or of a far town goes over into the land it stands on also where it is a little above the horizon: into the air, there was a white slit under it)
    #if FAR_KEEP == 3 || FAR_KEEP == 1          // (a tree on the plain goes over into the land behind it, not into the white air: before a town's dark wall it stood there as a white spot)
      low.y = min( low.y, 0.0 );
    #elif FAR_KEEP == 4
      low.y = mix( min( low.y, 0.0 ), low.y, smoothstep( 0.006, 0.016, low.y ) );          // (a town wall 1 km off: its lower half was the sky's colour, a pale line under it)
    #elif FAR_KEEP == 2
      low.y = mix( low.y, min( low.y, 0.0 ), max( smoothstep( 0.0, 0.08, vFogKeep ), 1.0 - smoothstep( 0.02, 0.05, low.y ) ) );
    #endif
  #elif defined( FAR_LAND )
    low.y = mix( min( low.y, 0.0 ), low.y, smoothstep( 0.02, 0.05, low.y ) );          // (the ground far off that lies a little over the eye's height is land too: into the air, it was a white line between the plain and the hills)
  #endif
  vec3 to = phBeyond( low, air ), mild = mix( air, to, 0.85 * smoothstep( phHaze3.w * 0.2, phHaze3.w * 0.85, dist ) );          // (and the mist toward the edge of the near picture has that colour already: no pale band before the dark)
  #ifdef FAR_KEEP
    // (and the air before it is a little darker and bluer than the white mist over the plain: a hill far off is a blue shape, not a pale one)
    amount = mix( amount, min( amount, max( most, 0.4 ) ), vFogKeep ); mist = min( mist, amount );
    air *= mix( vec3( 1.0 ), vec3( 0.7, 0.8, 0.93 ), vFogKeep * smoothstep( phHaze3.z * 0.5, phHaze3.w * 1.6, dist ) ); to = mix( to, air, vFogKeep ); mild = mix( mild, air, vFogKeep );
  #endif
  // (the mist between has the air's colour; what is lost in the distance goes over into the land there)
  float gone = clamp( ( amount - mist ) / max( 1.0 - mist, 1e-3 ), 0.0, 1.0 );
  return mix( mix( min( col, vec3( 200.0 ) ), mild, clamp( mist, 0.0, 1.0 ) ), to, gone );
}
// the same haze over the sky (rd: the view direction)
vec3 phSkyHaze( vec3 col, vec3 rd ) {
  float amount = rd.y < 0.0 ? 1.0 : phHaze2.w * exp( - rd.y * 7.0 );
  vec3 air = phScatter( rd ); col = mix( min( col, vec3( 200.0 ) ), air, clamp( amount, 0.0, 1.0 ) );
  return rd.y < 0.0027 ? mix( col, phBeyond( rd, air ), 1.0 - smoothstep( 0.0003, 0.0027, rd.y ) ) : col;
}`;
// The colour grade in display space (the image chain's GradeEffect and the phone's tone mapping share it):
// saturation with vibrance (dull colours gain more than strong ones, so skin and red cloth do not glow), cool shadows
// and warm highlights, a filmic S-curve for contrast (the contrast is in the mid-tones; deep shade and the bright sky
// roll off softly instead of clipping), and a gain per channel.
export const GRADE_CORE = /* glsl */ `
vec3 gradeCore( vec3 c, float sat, float vib, float contrast, vec3 warm, vec3 cool, vec3 gain ) {
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  float s = max( c.r, max( c.g, c.b ) ) - min( c.r, min( c.g, c.b ) );
  c = mix( vec3( l ), c, sat * ( 1.0 + vib * ( 1.0 - smoothstep( 0.0, 0.45, s ) ) ) );
  c += cool * ( 1.0 - smoothstep( 0.0, 0.5, l ) ) + warm * smoothstep( 0.35, 1.0, l );
  c = clamp( c, 0.0, 1.0 );
  c = mix( c, c * c * ( 3.0 - 2.0 * c ), clamp( ( contrast - 1.0 ) * 3.0, -1.0, 1.0 ) );
  return c * gain;
}`;
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\n  varying vec3 vFogDir;\n  #ifdef FAR_KEEP\n  varying float vFogKeep;\n  #endif\n  #ifdef FAR_SHRINK\n  uniform vec4 phHaze3;\n  #endif\n#endif\n';
// the world offset from the camera: the view position turned back by the view matrix's rotation (row vector times it)
// FAR_KEEP (a define of the material): it stands out of the haze (phFar) by its height: 1 by that of its foot (trees, rocks), 2 by its own (the ground), 3 as its colour's
// fourth number says (farworld.js), 4 by its own over the foot of a town.  The heights: land/far_shapes.js LOW, HIGH
C.fog_vertex = `#ifdef USE_FOG
  vFogDir = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
  #ifdef FAR_KEEP
    #if FAR_KEEP == 3
      vFogKeep = color.a;
    #else
      float keepH = cameraPosition.y + vFogDir.y;
      #if FAR_KEEP == 1 && defined( USE_BATCHING )
        keepH = batchingMatrix[ 3 ].y;
      #elif FAR_KEEP == 1 && defined( USE_INSTANCING )
        keepH = instanceMatrix[ 3 ].y;
      #endif
      vFogKeep = smoothstep( 8.0, FAR_KEEP == 4 ? 14.0 : 21.0, keepH );
    #endif
    #if defined( FAR_SHRINK ) && ( defined( USE_INSTANCING ) || defined( USE_BATCHING ) )
      // (a tree of the plain at the end of the near picture grows smaller into the ground, till it is gone before the ground is all mist; on a hill it stays)
      #ifdef USE_BATCHING
      #define FOOT_M batchingMatrix
      #else
      #define FOOT_M instanceMatrix
      #endif
      { vec3 foot = ( modelMatrix * FOOT_M[ 3 ] ).xyz; float gone = smoothstep( phHaze3.w * 0.7, phHaze3.w * 0.95, distance( foot, cameraPosition ) ) * ( 1.0 - vFogKeep );
        gl_Position = projectionMatrix * ( mvPosition + vec4( ( viewMatrix * vec4( ( foot - cameraPosition - vFogDir ) * gone, 0.0 ) ).xyz, 0.0 ) ); }
    #endif
  #endif
#endif
`;
C.fog_pars_fragment = `#ifdef USE_FOG\n  uniform vec3 fogColor;\n  varying vec3 vFogDir;\n  #ifdef FAR_KEEP\n  varying float vFogKeep;\n  #endif\n  #ifdef FOG_EXP2\n    uniform float fogDensity;\n  #else\n    uniform float fogNear;\n    uniform float fogFar;\n  #endif\n${PH_DECL}\n${PH_HAZE}\n#endif\n`;
C.fog_fragment = '';       // the haze is laid on before tone mapping (opaque_fragment below)
// Every lit material: no light above what a half-float buffer holds and no NaN (a mirror-smooth highlight of the sun
// on water can reach 1e5; one such pixel would spread through the bloom and black out half the screen).
C.opaque_fragment = C.opaque_fragment.replace(
  'gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'if ( any( isnan( outgoingLight ) ) ) outgoingLight = vec3( 0.0 );\n#ifdef USE_FOG\noutgoingLight = phHazeApply( outgoingLight, vFogDir );\n#endif\ngl_FragColor = vec4( min( outgoingLight, vec3( 2000.0 ) ), diffuseColor.a );');
// exposure (toneMappingExposure) and ACES as the image chain's, then its colour grade and vignette (GRADE below)
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `${PH_NAMES.filter((n) => /Grade/.test(n)).map((n) => `uniform vec4 ${n};`).join('\n')}
${GRADE_CORE.replace(/gradeCore/g, 'phGradeCore')}
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color );
  if ( phGrade0.z < 0.5 ) return c;
  c = pow( clamp( c, 0.0, 1.0 ), vec3( 1.0 / 2.2 ) );
  c = phGradeCore( c, phGrade0.x, phGrade3.w, phGrade0.y, phGrade1.xyz, phGrade2.xyz, phGrade3.xyz );
  vec2 vd = gl_FragCoord.xy * vec2( phGrade1.w, phGrade2.w ) - 0.5;
  c *= 1.0 - phGrade0.w * smoothstep( 0.1, 0.75, dot( vd, vd ) * 2.2 );
  return pow( clamp( c, 0.0, 1.0 ), vec3( 2.2 ) );
}`);
// Sharp pictures.  The GPU chooses the smaller copy of a picture (mipmap) by the points it draws, not by the points of the screen: drawn 1920 across and shown on
// 2400, everything was one third of a step too soft.  hazeSharp.x puts that back.
C.map_fragment = C.map_fragment.replace('vec4 sampledDiffuseColor = texture2D( map, vMapUv );', `#ifdef USE_FOG
    vec4 sampledDiffuseColor = texture2D( map, vMapUv, phHazeSharp.x );
  #else
    vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  #endif`);
// A wall or the earth close to the eye: their pictures have a point every 5 to 12 mm, and the screen one every 2: what is nearer than some 8 m was
// a blur.  There a picture as fine as the screen is laid over it (grit.js: one for all of them).
//   earth  sand, crumbs, small stones and straw, and their slopes turn toward the sun as real ones do; the same once more, four times as large and turned, for the
//          ground from 5 to 50 m, which ran into long smears (that second look not on weak GPUs)
//   wall   an even fine grit
// GRAIN: how many times it goes into one repeat of the material's own picture.  GRAIN_OWN: the material says itself where it is (vGrit: land/terrain.js)
// At the end of all that makes the colour (terrain.js, room_look.js): the roughness comes next.
const GRAIN = { value: null };
for (const k of ['standard', 'physical']) THREE.ShaderLib[k].uniforms.phGrain = GRAIN;
C.map_pars_fragment += `
#if defined( GRAIN ) && defined( USE_FOG )
uniform sampler2D phGrain;
vec2 phDh = vec2( 0.0 );
#ifdef GRAIN_OWN
varying vec2 vGrit;
#endif
#endif
`;
C.roughnessmap_fragment = `
#if defined( GRAIN ) && defined( USE_FOG )
  {
    #ifdef GRAIN_OWN
      vec2 gu = vGrit;
    #else
      vec2 gu = vMapUv * GRAIN;
    #endif
    float gd = length( vViewPosition ), glum = 1.0 - 0.5 * min( 1.0, dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) );
    vec4 gr = texture2D( phGrain, gu );
    #ifdef GRAIN_EARTH
      float gn = 1.0 - smoothstep( 9.0, 26.0, gd ), gk = ( gr.r - 0.5 ) * 2.8 * gn; vec2 gs = ( gr.gb - 0.5 ) * 4.0 * gn;
      #ifdef GRAIN_FAR
        const mat2 GT = mat2( 0.1892, - 0.1478, 0.1478, 0.1892 );          // (0.24 of its size, turned)
        float gf = smoothstep( 3.0, 9.0, gd ) * ( 1.0 - smoothstep( 45.0, 90.0, gd ) );
        vec4 g2 = texture2D( phGrain, GT * gu ); gk += ( g2.r - 0.5 ) * 2.2 * gf; gs += ( ( g2.gb - 0.5 ) * GT ) * 9.0 * gf;
      #endif
      diffuseColor.rgb *= max( 0.3, 1.0 + glum * gk );
      vec2 gm = gs * ( 1.1 * GRAIN_RELIEF ); phDh = vec2( dot( gm, dFdx( gu ) ), dot( gm, dFdy( gu ) ) );
    #else
      diffuseColor.rgb *= 1.0 + ( 1.0 - smoothstep( 4.0, 13.0, gd ) ) * glum * ( gr.a - 0.5 ) * 1.05;
    #endif
  }
#endif
` + C.roughnessmap_fragment;
// (the surface tilted by a slope given along the screen, as three.js does a bump map)
C.normal_fragment_maps += `
#if defined( GRAIN ) && defined( USE_FOG ) && defined( GRAIN_EARTH )
  {
    vec3 gx = dFdx( - vViewPosition ), gy = dFdy( - vViewPosition ), ga = cross( gy, normal ), gb = cross( normal, gx ); float gdet = dot( gx, ga ) * ( gl_FrontFacing ? 1.0 : - 1.0 );
    if ( abs( gdet ) > 1e-12 ) normal = normalize( abs( gdet ) * normal - sign( gdet ) * ( phDh.x * ga + phDh.y * gb ) );
  }
#endif
`;
// m: a material with a picture (own: it gives vGrit itself, in units of the picture's 1.1 m); earth: false for a wall.  The pictures of walls repeat every 1.5 to 2.5 m, those of the
// earth every 4 to 6: one number for each of the two, so that all walls keep one shader between them (it was one for each repeat: five more to make at the start)
export function grain(m, { earth = true, own = false } = {}) {
  if (!RQ.phone || RQ.lite || (!m.map && !own) || (m.defines && m.defines.GRAIN)) return m;
  GRAIN.value ||= gritPicture(Math.min(4, RQ.aniso), RQ.low ? 256 : 512);
  m.defines = { ...(m.defines || {}), GRAIN: earth ? '4.5' : '2.0', ...(own ? { GRAIN_OWN: '' } : {}), ...(earth ? { GRAIN_EARTH: '', GRAIN_RELIEF: '0.5' } : {}), ...(earth && !RQ.low ? { GRAIN_FAR: '' } : {}) };
  return m;
}
// What the sharp picture is paid with (three times as many points as before, each of them cheaper):
// - dull things (earth, walls, cloth, leaves: rough 0.86 and more) mirror nothing: the sky's light on them is the light they have from it already, not a second look at it
C.lights_fragment_maps = C.lights_fragment_maps.replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', `#if defined( USE_FOG ) && defined( RE_IndirectDiffuse ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
      if ( material.roughness > 0.86 ) radiance += iblIrradiance * RECIPROCAL_PI; else
    #endif
    radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );`);
// - the sun's shadow: 9 reads of its map instead of 17 (only the phone has this kind of shadow map), weighed by where between them the point is, so its edge is smooth, not in steps
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(/(#if defined\( SHADOWMAP_TYPE_PCF \)\n)[\s\S]*?(\n\t\t#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))/, `$1
      vec2 ts = 1.0 / shadowMapSize, su = shadowCoord.xy * shadowMapSize, sn = floor( su ), sd = su - sn - 0.5, sc = ( sn + 0.5 ) * ts;          // (the nearest point of the map, and how far from its middle)
      vec3 wx = vec3( 0.5 * ( 0.5 - sd.x ) * ( 0.5 - sd.x ), 0.75 - sd.x * sd.x, 0.5 * ( 0.5 + sd.x ) * ( 0.5 + sd.x ) ), wy = vec3( 0.5 * ( 0.5 - sd.y ) * ( 0.5 - sd.y ), 0.75 - sd.y * sd.y, 0.5 * ( 0.5 + sd.y ) * ( 0.5 + sd.y ) );
      #define PH_S( X, Y ) texture2DCompare( shadowMap, sc + vec2( X, Y ) * ts, shadowCoord.z )
      #define PH_R( Y ) dot( wx, vec3( PH_S( - 1.0, Y ), PH_S( 0.0, Y ), PH_S( 1.0, Y ) ) )
      shadow = dot( wy, vec3( PH_R( - 1.0 ), PH_R( 0.0 ), PH_R( 1.0 ) ) );
$2`);
// for our own ShaderMaterials (sky, clouds, dust): the declarations and the haze, then the tone mapping as above
export const PH_SHADER = `#ifdef USE_FOG\n${PH_DECL}\n${PH_HAZE}\n#endif\n`;

