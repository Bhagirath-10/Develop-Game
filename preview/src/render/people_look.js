// Skin, cloth, hair, metal and a horse's coat near the camera (doc 20, 25 Dec: "it still looks like a cartoon").  The bodies
// are small files: one colour picture, no normal maps, many parts with one flat colour.  Here their own shader makes what
// is missing, out of one small picture of noise made in code (nothing to download) and the place of each point on the
// standing body, so it stays on him as he moves and needs no uv:
//   skin    not one colour: slightly blotched, redder at elbows, knees, knuckles, nose and ears, darker in the small
//           hollows, its shine uneven; from near pores and a net of fine lines, which bend the light
//   cloth   folds that hang down and bend the light, the weave close by, dust at the hem, a seam along the edge; silk shines a little
//   hair    strands from the crown down, thinner toward its edge, where the skin shows between them
//   metal   small dents, darker in the hollows, bright where it looks at the sky and dark where it looks at the ground
//   coat    a horse's short hair: a broken sheen, darker legs (not a white one's), dust at the hooves
//   leather a grain and worn places    wood    a grain along the bow and the shaft
// It runs out between 6.5 and 9.5 m (the simple bodies begin at 11 m on a phone: crowd.js).  No draw, no material and no hook more: a
// define on people's own materials (as the rim: feel_look.js) and a few lines in the shader's own chunk.  2 to 4 looks
// into the two small pictures a pixel (noise, made below; pores, threads and leather: skin_picture.js).  LOOK.x = 0: as it was (for a picture of before).
import * as THREE from 'three';
import { KIND } from './people_marks.js';          // (what it knows of each corner of a body is made there)
import { RQ } from './quality.js';
import { skinData } from './skin_picture.js';
import './feel_look.js';          // (first: its lines and the haze's, phone.js, stand round the ones added below)

export const TUNE = [{ x: 4.0, y: 1.7, z: 0.6, w: 0.35 }, { x: 0.18, y: 1.0, z: 1.6, w: 2.0 }, { x: 0.7, y: 1.7, z: 1.0, w: 0.9 }, { x: 0.4, y: 0.36, z: 0.5, w: 0 }, { x: 0.3, y: 0.02, z: 0.7, w: 0 }];      // fold slope, fold dark, whitest cloth, less dye | skin less orange, darker, blotches, hollows | strands, metal, coat, dust | skin's relief, its lines' dark, weave | coat's hairs, their relief, leather's relief
export const LOOK = { x: 1, y: 1, z: 1, w: 0 };          // x: all of it; y: the dust; z: how often the fine picture is repeated (a small one oftener); w: how much night it is (main.js)
// (A phone gets warm or slow with a speaker close by?  Turn first the reach at `float plNear` below: 6.5 to 9.5 m down to 2.5 to 4 m on step 1.  LOOK.x = 0 is the old look and its cost;
// both without a new program.  A pixel of cloth or hair takes 4 or 5 reads of the noise and the fine picture, skin 3, metal, leather, wood and a coat 2)
const N = 256;
// value noise that repeats: cx by cy cells over the picture
function noise(cx, cy, seed) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, g = new Float32Array(cx * cy).map(rnd), f = (t) => t * t * (3 - 2 * t);
  return (u, v) => { const x = u * cx, y = v * cy, i = Math.floor(x), j = Math.floor(y), a = f(x - i), b = f(y - j), at = (p, q) => g[(((q % cy) + cy) % cy) * cx + (((p % cx) + cx) % cx)]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
}
// r: clouds of every size; g: how steep a fold is across, b: how high it stands; a: hairs (thin across, long down)
let tex = null;
function noisePicture() {
  if (tex) return tex;
  const d = new Uint8Array(N * N * 4), A = [[5, 5, 11], [11, 11, 23], [23, 23, 47], [47, 47, 95], [96, 96, 5]].map((q) => noise(...q)), W = noise(3, 4, 77), F0 = noise(4, 2, 13), F1 = noise(9, 2, 31), F2 = noise(19, 3, 53), S1 = noise(128, 5, 7), S2 = noise(61, 3, 71), S3 = noise(23, 2, 19);
  const fold = (u, v) => { const w = u + (W(u, v) - 0.5) * 0.09; const a = F1(w, v), b = F2(w, v); return 0.45 * F0(w, v) + 0.38 * (1 - Math.abs(2 * a - 1)) + 0.17 * b; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, k = (j * N + i) * 4; let r = 0, z = 0; A.forEach((f, q) => { const w = 0.5 ** (q * 0.75); r += f(u, v) * w; z += w; });
    d[k] = Math.min(255, Math.max(0, ((r / z - 0.5) * 1.9 + 0.5) * 255)); const h = fold(u, v), s = (fold(u + 1.5 / N, v) - fold(u - 1.5 / N, v)) * 3.2; d[k + 1] = Math.min(255, Math.max(0, (s + 0.5) * 255)); d[k + 2] = h * 255;
    d[k + 3] = Math.min(255, Math.max(0, ((0.5 * S1(u, v) + 0.3 * S2(u, v) + 0.2 * S3(u, v) - 0.5) * 1.8 + 0.5) * 255));
  }
  tex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 2; tex.needsUpdate = true; tex.name = 'people_noise';
  tex.clone = () => tex;          // (a material's copy of the uniforms takes this one, not a second picture on the card)
  return tex;
}
// the pores, the threads and the grain of leather (skin_picture.js): made when the first person is dressed, for then it is known how strong the phone is
const FINE = { value: null };
function finePicture() {
  if (FINE.value) return; const n = RQ.lite ? 128 : RQ.low ? 256 : 512, t = FINE.value = new THREE.DataTexture(skinData(n), n, n, THREE.RGBAFormat); LOOK.z = 512 / n;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = RQ.lite ? 1 : 2; t.needsUpdate = true; t.name = 'people_skin'; t.clone = () => t;
}
for (const k of ['standard', 'physical']) { const u = THREE.ShaderLib[k].uniforms; u.plFine = FINE; u.plNoise = { value: noisePicture() }; u.plOn = { value: LOOK }; TUNE.forEach((t, i) => { u['plT' + i] = { value: t }; }); }
{
  const C = THREE.ShaderChunk;
  const FAR = '#if defined( RIM_LIGHT ) && ! defined( PEOPLE_LOOK )\n';          // (the simple body, and the few parts that are of no kind)
  C.color_pars_vertex = FAR + 'varying vec3 vPLp;\n#endif\n' + C.color_pars_vertex; C.color_pars_fragment = FAR + 'uniform sampler2D plNoise;\nuniform vec4 plOn;\nvarying vec3 vPLp;\n#endif\n' + C.color_pars_fragment;
  C.project_vertex = FAR + '#ifdef USE_SKINNING\n  vPLp = ( bindMatrix * vec4( position, 1.0 ) ).xyz;\n#else\n  vPLp = position;\n#endif\n#endif\n' + C.project_vertex;
  C.color_pars_vertex = '#ifdef PEOPLE_LOOK\nattribute vec4 pl;\nvarying vec4 vPL;\nvarying vec3 vPLp;\nvarying vec3 vPLn;\n#endif\n' + C.color_pars_vertex;
  C.project_vertex = `#ifdef PEOPLE_LOOK
  vPL = pl;
  #ifdef USE_SKINNING
    vPLp = ( bindMatrix * vec4( position, 1.0 ) ).xyz; vPLn = mat3( bindMatrix ) * normal;
  #else
    vPLp = position; vPLn = normal;
  #endif
#endif
` + C.project_vertex;
  C.color_pars_fragment = `#ifdef PEOPLE_LOOK
uniform sampler2D plNoise;
uniform sampler2D plFine;
uniform vec4 plOn;
uniform vec4 plT0;
uniform vec4 plT1;
uniform vec4 plT2;
uniform vec4 plT3;
uniform vec4 plT4;
varying vec4 vPL;
varying vec3 vPLp;
varying vec3 vPLn;
// the normal bent by a slope that is given along the screen (as three's bump map does it)
vec3 plBend( vec3 n, vec2 dh ) {
  vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition ), a = cross( py, n ), b = cross( n, px ); float det = dot( px, a ) * ( gl_FrontFacing ? 1.0 : - 1.0 );
  return normalize( abs( det ) * n - sign( det ) * ( dh.x * a + dh.y * b ) );
}
#endif
` + C.color_pars_fragment;
  // the peacock's feather: a card cut out of a picture whose shaft and threads are 3 mm wide.  From two metres on they fell out
  // of the picture's small sizes, and its eye floated over the crown: here the shaft is never thinner than a point of the
  // screen, and the threads count sooner the smaller the picture is taken.  (u across, the tip at v = 0)
  C.map_fragment += `
#ifdef PEOPLE_LOOK
#if PEOPLE_LOOK == 7
#ifdef USE_MAP
  if ( plOn.x > 0.5 ) { float across = abs( vMapUv.x - 0.5 ), up = 1.0 - vMapUv.y, dot1 = fwidth( vMapUv.x );
    if ( up < 0.64 ) diffuseColor.a = min( 1.0, diffuseColor.a * ( 1.0 + 1.4 * min( 1.0, dot1 * 20.0 ) ) );
    if ( up < 0.74 && across < max( 0.028, 0.75 * dot1 ) ) diffuseColor = vec4( diffuse * vec3( 0.36, 0.34, 0.2 ), 1.0 ); }
#endif
#endif
#endif
`;
  // after the roughness, the metal and the normal are known, before the light
  C.normal_fragment_maps += `
#ifdef PEOPLE_LOOK
float plNear = plOn.x * ( 1.0 - smoothstep( 6.5, 9.5, length( vViewPosition ) ) ), plFold = 1.0;
if ( plNear > 0.0 ) {
  #if PEOPLE_LOOK == 9
    int plK = int( vPL.w * 255.0 + 0.5 ); if ( plK > 20 ) plK = 3;
  #else
    const int plK = PEOPLE_LOOK;
  #endif
  float plDay = plNear * ( 1.0 - plOn.w );          // (skin and metal by night as they were: under the moon the new ones were 5 to 15 of 255 darker; the hairline stays)
  vec3 P = vPLp, bn = abs( normalize( vPLn ) ), plV = normalize( vViewPosition ); float side = smoothstep( 0.35, 0.65, bn.x / max( 1e-4, bn.x + bn.z ) ), edge = vPL.y, hollow = vPL.z;
  vec3 dx = dFdx( P ), dy = dFdy( P );
  vec4 cloud = texture2D( plNoise, vec2( P.x + P.z, P.y ) * ( plK == 1 ? 1.1 : 2.3 ) );
  float dust = plOn.y * smoothstep( 0.42, 0.0, P.y ) * ( 0.25 + 0.75 * cloud.r ) * 0.62 * plT2.w;
  if ( plK == 1 ) {
    float fine = texture2D( plNoise, mix( P.xy, P.zy, side ) * 11.0 ).r - 0.5, big = cloud.r - 0.5; { float l = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb, vec3( 1.27, 0.93, 0.68 ) * l, plT1.x ) * plT1.y, plDay ); } fine *= plT1.z; big *= plT1.z; float oil = max( 0.0, 1.0 - 2.0 * hollow ); hollow = min( 1.0, max( 0.0, 2.0 * hollow - 1.0 ) * plT1.w );
    // (in a talk his face fills the picture, and its own picture has a point every 2 mm there: within 2 to 5 m his skin has pores and a net of fine lines, 2 mm wide on the
    // face, 4 on the arms: laid on by the picture of the body itself, which has no seam where anybody looks.  They bend the light, so it breaks up as on skin and is no gloss.
    // smooth: a woman and a child (people.js) have a third of it)
    float pore = 0.0; vec2 poreDh = vec2( 0.0 );
    #ifdef USE_MAP
      float skinK = plNear * ( 1.0 - 0.4 * plOn.w ) * ( 1.0 - smoothstep( 2.0, 5.0, length( vViewPosition ) ) ) * ( roughnessFactor > 0.62 ? 0.4 : 1.0 );
      if ( skinK > 0.0 ) { vec2 su = vMapUv * ( 11.0 * plOn.z ); vec4 sk = texture2D( plFine, su ); skinK *= 1.0 + 0.6 * vPL.x; pore = ( sk.b - 0.5 ) * skinK; vec2 sl = ( sk.rg - 0.5 ) * ( skinK * plT3.x ); poreDh = vec2( dot( sl, dFdx( vMapUv ) ), dot( sl, dFdy( vMapUv ) ) );
        diffuseColor.rgb *= 1.0 + pore * plT3.y * vec3( 0.8, 1.0, 1.05 ); }          // (a line in the skin is redder, not black)
    #endif
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.0 + 0.13 * big + 0.05 * fine, 1.0 + 0.04 * big + 0.05 * fine, 1.0 - 0.06 * big + 0.04 * fine ), plDay );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.2, 0.82, 0.74 ), vPL.x * 0.9 * plDay );
    diffuseColor.rgb *= 1.0 - hollow * plDay * vec3( 0.5, 0.5, 0.44 );
    #if PEOPLE_LOOK == 1
      if ( vPL.y > 0.38 ) { float st = texture2D( plNoise, vec2( atan( P.x, P.z + 0.01 ) * 2.387, P.y * 1.3 ) ).a - 0.5, hr = 0.4 * smoothstep( 0.43, 0.52, vPL.y + st * 0.13 ) + 0.6 * smoothstep( 0.475, 0.55, vPL.y + st * mix( 0.09, 0.12, side ) );          // (first single short hairs with his skin between them, then the hair)
         diffuseColor.rgb = mix( diffuseColor.rgb, vPL.w * vPL.w * vec3( 1.2, 1.0, 0.82 ) + 0.01 + max( 0.0, st ) * 0.03, 0.94 * hr * plNear ); fine *= 1.0 - hr; }
    #endif
    roughnessFactor = mix( roughnessFactor, clamp( roughnessFactor + fine * 0.1 - pore * 0.3 + 0.15 - 0.24 * oil, 0.42, 1.0 ), plDay );
    normal = plBend( normal, plDay * 0.0011 * vec2( dot( dx, vec3( 1.0 ) ), dot( dy, vec3( 1.0 ) ) ) * fine * 12.0 + poreDh );
  } else if ( plK == 2 ) {
    { float l = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ), m = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ); float q = diffuseColor.g / max( diffuseColor.r, 0.001 ), keep = smoothstep( 0.1, 0.22, q ) * ( 1.0 - smoothstep( 1.05, 1.3, q ) ); vec3 c = mix( diffuseColor.rgb, vec3( l ), mix( plT0.w, min( plT0.w, 0.12 ), keep ) );          // (red, blue and green dyes are plant dyes in the sun; white, ochre and yellow cloth keeps its colour)
       c *= min( 1.0, plT0.z / max( 0.01, m ) * ( 0.75 + 0.25 * min( 1.0, m ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, c, plNear ); }
    // (on pale cloth a strong thread is a grey check, and a cloud a stain)
    float hang = mix( 1.0, 0.42, smoothstep( 0.75, 1.05, P.y ) );
    vec4 fx = texture2D( plNoise, vec2( P.x * 1.9, P.y * 0.55 ) ), fz = texture2D( plNoise, vec2( P.z * 1.9 + 0.37, P.y * 0.55 ) );
    float sx = ( fx.g - 0.5 ) * ( 1.0 - side ), sz = ( fz.g - 0.5 ) * side, high = mix( fx.b, fz.b, side );
    normal = plBend( normal, plNear * hang * plT0.x * vec2( dx.x * sx + dx.z * sz, dy.x * sx + dy.z * sz ) );
    float silk = 1.0 - step( 0.8, roughnessFactor );          // (people.js: the nobles' cloth came smoother than cotton)
    float pale = smoothstep( 0.2, 0.42, dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ); float thread = texture2D( plFine, ( side > 0.5 ? P.zy : P.xy ) * ( 10.0 * plOn.z ) ).a - 0.5;          // (one thread over, one under)
    plFold = 1.0 + plNear * max( -0.42, hang * ( high - 0.62 ) * plT0.y + thread * plT3.z * ( 1.0 - 0.5 * silk ) * ( 1.0 - 0.25 * pale ) + ( cloud.r - 0.5 ) * mix( 0.12, 0.02, pale ) - hollow * 0.5 ); diffuseColor.rgb *= plFold;
    diffuseColor.rgb *= 1.0 - plNear * 0.3 * smoothstep( 0.72, 0.95, edge );
    float graze = 1.0 - abs( dot( normal, plV ) ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.2 + 0.02, plNear * graze * graze );
    roughnessFactor = mix( min( 1.0, roughnessFactor + plNear * 0.1 ), roughnessFactor - plNear * ( 0.18 + 0.2 * thread ), silk );          // (silk shines a little along its folds, cotton does not)
  } else if ( plK == 3 ) {
    // (a moustache's picture has light hairs in black ones, on so few points it looked grey: none is lighter than most of his hair)
    { float l = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ), most = 1.3 * vPL.x * vPL.x * dot( diffuse, vec3( 0.3, 0.6, 0.1 ) ) + 0.003; diffuseColor.rgb *= mix( 1.0, min( 1.0, most / max( l, 0.001 ) ), plNear ); }
    float u = atan( P.x, P.z + 0.01 ) * 0.795775, s = texture2D( plNoise, vec2( u * 2.0, P.y * 1.9 ) ).a - 0.5;
    vec2 du = vec2( dx.x * P.z - dx.z * P.x, dy.x * P.z - dy.z * P.x ) / max( 0.002, P.x * P.x + P.z * P.z ) * 0.1;
    // (what hangs, a beard or long hair, runs down.  On the head a man's is combed back from the forehead, a woman's from the parting to both sides)
    #if PEOPLE_LOOK == 3 || PEOPLE_LOOK == 9
      float way = vPL.w < 0.3 ? 0.5 : ( vPL.w * 255.0 - 100.0 ) / 155.0, lady = step( 0.5, way ), comb = abs( way - 0.5 ) * 2.0;
      if ( comb > 0.02 ) { float ax = abs( P.x );
        vec2 top = mix( vec2( P.x, P.y + P.z ), vec2( 0.7 * ( P.y - P.z ), ax ), lady ), flank = mix( vec2( 0.8 * P.y - 0.6 * P.z, P.z ), vec2( 0.5 * P.y - 0.87 * P.z, P.y ), lady );
        float sc = mix( texture2D( plNoise, top * vec2( 14.0, 1.9 ) ).a, texture2D( plNoise, flank * vec2( 14.0, 1.9 ) ).a, side ) - 0.5;
        vec2 dt = mix( vec2( dx.x, dy.x ), 0.7 * vec2( dx.y - dx.z, dy.y - dy.z ), lady ), df = mix( vec2( 0.8 * dx.y - 0.6 * dx.z, 0.8 * dy.y - 0.6 * dy.z ), vec2( 0.5 * dx.y - 0.87 * dx.z, 0.5 * dy.y - 0.87 * dy.z ), lady );
        s = mix( s, sc * 0.42, comb ); du = mix( du, mix( dt, df, side ), comb );
        if ( lady > 0.5 ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.13, 0.07, 0.046 ), 0.85 * plNear * comb * smoothstep( 0.0032, 0.0012, ax + s * 0.0016 ) * smoothstep( 0.0, 0.03, P.z ) ); }
    #endif
    normal = plBend( normal, plNear * du * s * 1.1 * plT2.x );
    float brown = smoothstep( 0.012, 0.03, dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) );          // (black hair needs lighter ones in it to be hair; in brown hair the same looked grey)
    diffuseColor.rgb *= 1.0 + plNear * ( ( s > 0.0 ? s * mix( 1.5, 0.6, brown ) : s * 0.7 ) * plT2.x + ( cloud.r - 0.5 ) * 0.3 ); diffuseColor.rgb += plNear * max( 0.0, s ) * ( 1.0 - 0.85 * brown ) * vec3( 0.06, 0.047, 0.038 );
    // toward its edge the hair ends in single strands, and his skin is under it
    #if PEOPLE_LOOK == 3
      float fine = texture2D( plNoise, vec2( u * 3.0 + 0.31, P.y * 1.1 ) ).a, over = edge - 0.62 - fine * 0.48;
      #ifdef ALPHA_TO_COVERAGE
        { float w = max( 0.004, fwidth( over ) ); if ( plNear > 0.3 ) diffuseColor.a *= 1.0 - smoothstep( - w, 0.0, over ); if ( diffuseColor.a < 0.01 ) discard; }          // (a strand's edge in quarters of a point, not in whole ones: quality.js cutout)
      #else
        if ( plNear > 0.3 && over > 0.0 ) discard;
      #endif
    #endif
    // (a moustache is loose hairs that look every way: seen along their side they mirrored the sky, a grey patch in a black beard)
    { float f = dot( normal, plV ); normal = normalize( normal + plV * plNear * max( 0.0, 0.55 - f ) ); }
    roughnessFactor = clamp( roughnessFactor - plNear * ( 0.1 + s * 0.12 ), 0.3, 1.0 );
  } else if ( plK == 4 ) {
    float d = texture2D( plNoise, mix( P.xy, P.zy, side ) * 9.0 ).r - 0.5; normal = plBend( normal, plDay * 0.12 * d * vec2( dot( dx, vec3( 1.0 ) ), dot( dy, vec3( 1.0 ) ) ) );
    vec3 r = reflect( - plV, normal ); float up = ( vec4( r, 0.0 ) * viewMatrix ).y;
    diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.7, 0.54, 0.36 ) / plT2.y, vec3( 1.2 ), smoothstep( -0.35, 0.6, up ) ) * ( 1.0 - 0.5 * hollow ) * ( 1.0 + 0.2 * d ), plDay );      // (what mirrors the ground is brown, not olive)
    roughnessFactor = mix( roughnessFactor, clamp( roughnessFactor + d * 0.3, 0.12, 1.0 ), plDay );
  } else if ( plK == 5 ) {
    // a horse's hair: 1 to 3 cm long, lying down and back, in tufts of 1 to 5 mm that catch the light one by one; its shine is broken by them
    float lum = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ); vec2 hp = side > 0.5 ? P.zy : P.xy, hq = vec2( hp.x + 0.45 * hp.y, hp.y - 0.45 * hp.x ); float h = texture2D( plNoise, hq * vec2( 8.0, 30.0 ) + cloud.r * 0.15 ).a - 0.5;
    diffuseColor.rgb *= 1.0 + plNear * plT2.z * ( h * plT4.x + ( cloud.r - 0.5 ) * 0.34 );
    diffuseColor.rgb *= 1.0 - plNear * 0.55 * ( 1.0 - smoothstep( 0.22, 0.45, lum ) ) * smoothstep( 0.85, 0.35, P.y );
    { vec2 hx = side > 0.5 ? vec2( dx.z, dy.z ) : vec2( dx.x, dy.x ); normal = plBend( normal, plNear * plT4.y * h * ( hx + 0.45 * vec2( dx.y, dy.y ) ) ); }
    roughnessFactor = clamp( min( roughnessFactor, mix( roughnessFactor, 0.6, plNear ) ) - plNear * h * 0.3, 0.35, 1.0 );
  #if PEOPLE_LOOK > 7
  } else if ( plK == 8 ) {
    // leather: the grain of skin, 5 mm wide, worn pale where it is high and at its edges
    vec2 lp = ( side > 0.5 ? P.zy : P.xy ) * ( 4.5 * plOn.z ); vec4 g = texture2D( plFine, lp ); vec2 sl = ( g.rg - 0.5 ) * ( plNear * plT4.z );
    diffuseColor.rgb = diffuseColor.rgb * ( 1.0 + plNear * ( ( g.b - 0.5 ) * 1.6 + ( cloud.r - 0.5 ) * 0.9 - hollow * 0.4 ) ) + plNear * vec3( 0.05, 0.03, 0.016 ) * ( smoothstep( 0.5, 0.75, cloud.r ) * 0.6 + smoothstep( 0.75, 1.0, edge ) );
    normal = plBend( normal, vec2( dot( sl, dFdx( lp ) ), dot( sl, dFdy( lp ) ) ) / ( 4.5 * plOn.z ) ); roughnessFactor = clamp( roughnessFactor - plNear * ( g.b - 0.5 ) * 0.5, 0.35, 1.0 );
  } else if ( plK == 10 ) {
    // wood: the grain runs along the bow and the shaft
    float wa = ( vPL.x - 0.5 ) * 3.14159, wc = cos( wa ), ws = sin( wa ); float g = texture2D( plNoise, vec2( ( P.x * wc - P.y * ws + P.z ) * 4.0, ( P.x * ws + P.y * wc ) * 1.0 ) ).a - 0.5; diffuseColor.rgb *= 1.0 + plNear * ( g * 0.7 + ( cloud.r - 0.5 ) * 0.5 - hollow * 0.3 ); roughnessFactor = clamp( roughnessFactor - plNear * g * 0.3, 0.35, 1.0 );
  #endif
  } else {
    float d = texture2D( plNoise, mix( P.xy, P.zy, side ) * 13.0 ).r - 0.5; diffuseColor.rgb *= 1.0 + plNear * ( d * 0.45 + ( cloud.r - 0.5 ) * 0.25 - hollow * 0.4 );
  }
  if ( plK != 3 && plK != 4 ) { float light = dot( diffuseColor.rgb, vec3( 0.333 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.36, 0.27, 0.18 ) * ( 0.55 + 0.6 * light ), dust * plNear ); }
}
#endif
`;
}

// White cloth, turbans and beards in full sun, near and far: a wall of light without a fold (Gandhari in the evening sun was
// plaster).  What is brighter than WHITE_M on the screen's scale grows only with its root: the lit side stays under pure white,
// the shaded side is as it was, and the folds keep their whole depth.  So does a yellow coat.
// Gold sooner (GOLD_M): in a bright hall crowns were cream; now they keep their colour and the spot of light on them.  (No horse, and no
// skin: on the simple body skin is what has more than half as much red again as green; phones, whose materials do their own exposure)
const WHITE_M = 0.32, GOLD_M = 0.2;
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('if ( any( isnan( outgoingLight ) ) )', `#if defined( RIM_LIGHT ) && defined( TONE_MAPPING ) && defined( STANDARD )
if ( plOn.x > 0.5 ) {
  float gold = metalnessFactor, white = max( gold, smoothstep( 0.16, 0.34, dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ) * ( 1.0 - smoothstep( 1.5, 1.7, diffuseColor.r / max( diffuseColor.g, 0.01 ) ) ) ), wt = mix( ${WHITE_M}, ${GOLD_M}, gold );
  #ifdef PEOPLE_LOOK
    float wf = plFold;
    #if PEOPLE_LOOK == 5 || PEOPLE_LOOK == 1
      white = 0.0;
    #endif
  #else
    float wf = 1.0;
    #ifdef USE_COLOR
      if ( white > 0.0 ) outgoingLight *= 1.0 + white * 1.1 * ( 1.0 - gold ) * ( texture2D( plNoise, vec2( ( vPLp.x + vPLp.z ) * 1.9, vPLp.y * 0.55 ) ).b - 0.6 );
    #endif
  #endif
  if ( white > 0.0 ) { float wl = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ) * toneMappingExposure / wf; if ( wl > wt ) outgoingLight *= mix( 1.0, sqrt( wt / wl ), white ); }
}
#endif
if ( any( isnan( outgoingLight ) ) )`);

// The same skin for a man of the street without that beard, or with grey hair (game/city_look.js): one for all of his kind, the
// corners shared.  off(y, z): is the beard gone there; light: how much lighter his hair is than it was made
const skins = new WeakMap();
function shaved(geo, a, off, light) {
  const P = geo.attributes.position; a.set(geo.attributes.pl.array); for (let i = 0; i < P.count; i++) { if (!a[i * 4 + 1]) continue; if (off && off(P.getY(i), P.getZ(i))) a[i * 4 + 1] = 0; else a[i * 4 + 3] = Math.min(255, a[i * 4 + 3] * Math.sqrt(light * 1.25)); }
}
export function skinWith(geo, name, off, light) {
  const A = geo.attributes.pl; if (!A) return geo; let v = skins.get(geo); if (!v) skins.set(geo, (v = {})); if (v[name]) return v[name].g;
  const a = new Uint8Array(A.array.length); shaved(geo, a, off, light);
  const g = new THREE.BufferGeometry(); for (const [k, x] of Object.entries(geo.attributes)) g.setAttribute(k, k === 'pl' ? new THREE.BufferAttribute(a, 4, true) : x);
  g.setIndex(geo.index); g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere; g.userData = geo.userData; v[name] = { g, off, light }; return g;
}
// (his marks came after he was dressed: people_work.js)
export function skinsAgain(geo) { for (const { g, off, light } of Object.values(skins.get(geo) || {})) { shaved(geo, g.attributes.pl.array, off, light); g.attributes.pl.needsUpdate = true; } }
// their materials (a copy of a material loses its defines: again for every copy)
export function peopleLook(root, kindOf) {
  finePicture();
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !o.geometry.attributes.pl) return; const m = o.material, k = m.name === 'joined_parts' ? 'joined' : m.map && /^peacock/i.test(m.name) ? 'feather' : kindOf(m); if (!k || !(m.isMeshStandardMaterial) || (m.defines && 'PEOPLE_LOOK' in m.defines)) return;
    if (/^moustache/.test(o.name)) { m.roughness = 1; m.envMapIntensity = 0.1; }          // (loose hairs: the sky on them was a grey patch in a black beard)
    m.defines = { ...(m.defines || {}), PEOPLE_LOOK: KIND[k] }; m.needsUpdate = true;
  });
}
// a horse (its light body too): the coat needs nothing at its corners
export function coatLook(root) { finePicture(); root.traverse((o) => { for (const m of o.isMesh ? [o.material].flat() : []) if (m.isMeshStandardMaterial && !(m.defines && 'PEOPLE_LOOK' in m.defines) && !m.transparent) { m.defines = { ...(m.defines || {}), PEOPLE_LOOK: KIND.coat }; m.needsUpdate = true; } }); }
if (typeof window !== 'undefined') { window.__people_look = LOOK; window.__people_tune = TUNE; }          // (for pictures of before)
