// Skin, cloth, hair, metal and a horse's coat near the camera (doc 20, 25 Dec: "it still looks like a cartoon").  The bodies
// are small files: one colour picture, no normal maps, many parts with one flat colour.  Here their own shader makes what
// is missing, out of one small picture of noise made in code (nothing to download) and the place of each point on the
// standing body, so it stays on him as he moves and needs no uv:
//   skin    not one colour: slightly blotched, redder at elbows, knees, knuckles, nose and ears, darker in the small
//           hollows, its shine uneven
//   cloth   folds that hang down and bend the light, the thread close by, dust at the hem, a seam along the edge
//   hair    strands from the crown down, thinner toward its edge, where the skin shows between them
//   metal   small dents, darker in the hollows, bright where it looks at the sky and dark where it looks at the ground
//   coat    a horse's short hair: a broken sheen, darker legs (not a white one's), dust at the hooves
// It runs out between 6.5 and 9.5 m (the simple bodies begin at 11 m on a phone: crowd.js).  No draw, no material and no hook more: a
// define on people's own materials (as the rim: feel_look.js) and a few lines in the shader's own chunk.  2 to 4 looks
// into the noise a pixel.  LOOK.x = 0: as it was (for a picture of before).
import * as THREE from 'three';
import { span } from './perf.js';
import './feel_look.js';          // (first: its lines and the haze's, phone.js, stand round the ones added below)

export const TUNE = [{ x: 4.0, y: 1.7, z: 0.6, w: 0.12 }, { x: 0.18, y: 1.0, z: 1.6, w: 2.0 }, { x: 0.7, y: 1.7, z: 1.0, w: 0.9 }];      // fold slope, fold dark, whitest cloth, less dye | skin less orange, darker, blotches, hollows | strands, metal, coat, dust
export const LOOK = { x: 1, y: 1, z: 0, w: 0 };          // x: all of it; y: the dust
const KIND = { skin: 1, cloth: 2, hair: 3, metal: 4, coat: 5, other: 6, feather: 7, joined: 9 };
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
for (const k of ['standard', 'physical']) { const u = THREE.ShaderLib[k].uniforms; u.plNoise = { value: noisePicture() }; u.plOn = { value: LOOK }; TUNE.forEach((t, i) => { u['plT' + i] = { value: t }; }); }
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
uniform vec4 plOn;
uniform vec4 plT0;
uniform vec4 plT1;
uniform vec4 plT2;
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
  vec3 P = vPLp, bn = abs( normalize( vPLn ) ), plV = normalize( vViewPosition ); float side = smoothstep( 0.35, 0.65, bn.x / max( 1e-4, bn.x + bn.z ) ), edge = vPL.y, hollow = vPL.z;
  vec3 dx = dFdx( P ), dy = dFdy( P );
  vec4 cloud = texture2D( plNoise, vec2( P.x + P.z, P.y ) * ( plK == 1 ? 1.1 : 2.3 ) );
  float dust = plOn.y * smoothstep( 0.42, 0.0, P.y ) * ( 0.25 + 0.75 * cloud.r ) * 0.62 * plT2.w;
  if ( plK == 1 ) {
    float fine = texture2D( plNoise, mix( P.xy, P.zy, side ) * 11.0 ).r - 0.5, big = cloud.r - 0.5; { float l = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb, vec3( 1.27, 0.93, 0.68 ) * l, plT1.x ) * plT1.y, plNear ); } fine *= plT1.z; big *= plT1.z; float oil = max( 0.0, 1.0 - 2.0 * hollow ); hollow = min( 1.0, max( 0.0, 2.0 * hollow - 1.0 ) * plT1.w );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.0 + 0.13 * big + 0.05 * fine, 1.0 + 0.04 * big + 0.05 * fine, 1.0 - 0.06 * big + 0.04 * fine ), plNear );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.2, 0.82, 0.74 ), vPL.x * 0.9 * plNear );
    diffuseColor.rgb *= 1.0 - hollow * plNear * vec3( 0.5, 0.5, 0.44 );
    #if PEOPLE_LOOK == 1
      if ( vPL.y > 0.38 ) { float st = texture2D( plNoise, vec2( atan( P.x, P.z + 0.01 ) * 2.387, P.y * 1.3 ) ).a - 0.5, hr = smoothstep( 0.465, 0.53, vPL.y + st * mix( 0.045, 0.1, side ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vPL.w * vPL.w * vec3( 1.2, 1.0, 0.82 ) + 0.01 + max( 0.0, st ) * 0.03, 0.94 * hr * plNear ); fine *= 1.0 - hr; }
    #endif
    roughnessFactor = clamp( roughnessFactor + plNear * ( fine * 0.1 + 0.15 - 0.24 * oil ), 0.42, 1.0 );
    normal = plBend( normal, plNear * 0.0011 * vec2( dot( dx, vec3( 1.0 ) ), dot( dy, vec3( 1.0 ) ) ) * fine * 12.0 );
  } else if ( plK == 2 ) {
    { float l = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ), m = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ); vec3 c = mix( diffuseColor.rgb, vec3( l ), plT0.w ); c *= min( 1.0, plT0.z / max( 0.01, m ) * ( 0.75 + 0.25 * min( 1.0, m ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, c, plNear ); }
    // (on pale cloth a strong thread is a grey check, and a cloud a stain)
    float hang = mix( 1.0, 0.42, smoothstep( 0.75, 1.05, P.y ) );
    vec4 fx = texture2D( plNoise, vec2( P.x * 1.9, P.y * 0.55 ) ), fz = texture2D( plNoise, vec2( P.z * 1.9 + 0.37, P.y * 0.55 ) );
    float sx = ( fx.g - 0.5 ) * ( 1.0 - side ), sz = ( fz.g - 0.5 ) * side, high = mix( fx.b, fz.b, side );
    normal = plBend( normal, plNear * hang * plT0.x * vec2( dx.x * sx + dx.z * sz, dy.x * sx + dy.z * sz ) );
    float pale = smoothstep( 0.2, 0.42, dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ); vec2 w = mix( P.xy, P.zy, side ) * 12.0; float thread = texture2D( plNoise, w ).a + texture2D( plNoise, w.yx ).a - 1.0;
    plFold = 1.0 + plNear * max( -0.42, hang * ( high - 0.62 ) * plT0.y + thread * mix( 0.2, 0.12, pale ) + ( cloud.r - 0.5 ) * mix( 0.12, 0.02, pale ) - hollow * 0.5 ); diffuseColor.rgb *= plFold;
    diffuseColor.rgb *= 1.0 - plNear * 0.3 * smoothstep( 0.72, 0.95, edge );
    float graze = 1.0 - abs( dot( normal, plV ) ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.2 + 0.02, plNear * graze * graze );
    roughnessFactor = min( 1.0, roughnessFactor + plNear * 0.1 );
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
      float fine = texture2D( plNoise, vec2( u * 3.0 + 0.31, P.y * 1.1 ) ).a; if ( plNear > 0.3 && edge > 0.62 + fine * 0.48 ) discard;
    #endif
    // (a moustache is loose hairs that look every way: seen along their side they mirrored the sky, a grey patch in a black beard)
    { float f = dot( normal, plV ); normal = normalize( normal + plV * plNear * max( 0.0, 0.55 - f ) ); }
    roughnessFactor = clamp( roughnessFactor - plNear * ( 0.1 + s * 0.12 ), 0.3, 1.0 );
  } else if ( plK == 4 ) {
    float d = texture2D( plNoise, mix( P.xy, P.zy, side ) * 9.0 ).r - 0.5; normal = plBend( normal, plNear * 0.12 * d * vec2( dot( dx, vec3( 1.0 ) ), dot( dy, vec3( 1.0 ) ) ) );
    vec3 r = reflect( - plV, normal ); float up = ( vec4( r, 0.0 ) * viewMatrix ).y;
    diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.7, 0.54, 0.36 ) / plT2.y, vec3( 1.2 ), smoothstep( -0.35, 0.6, up ) ) * ( 1.0 - 0.5 * hollow ) * ( 1.0 + 0.2 * d ), plNear );      // (what mirrors the ground is brown, not olive)
    roughnessFactor = clamp( roughnessFactor + plNear * ( d * 0.3 ), 0.12, 1.0 );
  } else if ( plK == 5 ) {
    float lum = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ); vec4 h = texture2D( plNoise, mix( P.zy, P.xy, 1.0 - side ) * vec2( 7.0, 3.2 ) );
    diffuseColor.rgb *= 1.0 + plNear * plT2.z * ( ( h.a - 0.5 ) * 0.24 + ( cloud.r - 0.5 ) * 0.34 );
    diffuseColor.rgb *= 1.0 - plNear * 0.55 * ( 1.0 - smoothstep( 0.22, 0.45, lum ) ) * smoothstep( 0.85, 0.35, P.y );
    normal = plBend( normal, plNear * 0.02 * ( h.a - 0.5 ) * vec2( dx.z + dx.x, dy.z + dy.x ) );
    roughnessFactor = clamp( min( roughnessFactor, mix( roughnessFactor, 0.55, plNear ) ) + plNear * ( h.a - 0.5 ) * 0.4, 0.35, 1.0 );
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

// ---------------------------------------------------------------- what the shader has to know of each corner
// pl, 4 bytes a corner: x skin: how red; hair: how light most of its picture is; y: at an open edge of the piece; skin: how
// near the hair's edge; z: in a hollow (skin: over a half; under it, how much it shines); w: what it is; skin: how light the
// hair there is; hair: how it is combed.  (Lightness as its root, 8 bits are few.)
// All of this is done once for a body, in steps of STEP_MS with a pause between them (a phone reads in several at once); while
// the loading picture stands, in long ones
const STEP_MS = 2, LOAD_MS = 24, stepMs = () => (typeof window !== 'undefined' && window.__preview && !window.__preview.live ? LOAD_MS : STEP_MS), SOME = 64;
const nameOf = (b) => (b.userData && b.userData.name) || b.name;
// Four bodies at a time (with ten, ten pieces came between two pictures), each in a room that is kept from body to body: asking for
// two new megabytes each time made the browser clean up its memory in the middle of a picture (halts of 10 to 30 ms).
const rooms = [{}, {}, {}, {}], wait = [];
function get(room, name, Kind, n) { let a = room[name]; if (!a || a.length < n) a = room[name] = new Kind(Math.ceil(n * 1.3)); else a.fill(0, 0, n); return a; }
// (a rest between two pieces: a message comes at once when the picture is done, a timer 4 ms late)
const post = typeof window === 'undefined' || typeof MessageChannel === 'undefined' ? null : new MessageChannel(), rests = []; if (post) post.port1.onmessage = () => rests.shift()();
const rest = () => new Promise((ok) => { if (post) { rests.push(ok); post.port2.postMessage(0); } else setTimeout(ok, 0); });
// places and edges: a table of whole numbers (three times as fast as a Map)
class Table {
  constructor(room, name, n) { let k = 1024; while (k < n * 2) k *= 2; this.mask = k - 1; this.at = get(room, `${name} at`, Int32Array, k); this.K = get(room, `${name} K`, Int32Array, n * 3 + 3); this.n = 0; }
  id(a, b, c) { const K = this.K; let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)); h = (h ^ (h >>> 15)) & this.mask; for (;;) { const q = this.at[h] - 1; if (q < 0) { const i = this.n++; K[i * 3] = a; K[i * 3 + 1] = b; K[i * 3 + 2] = c; this.at[h] = i + 1; return i; } if (K[q * 3] === a && K[q * 3 + 1] === b && K[q * 3 + 2] === c) return q; h = (h + 1) & this.mask; } }
}
function* cornersOf(room, geo, bind, kind, red, tone) {
  if (geo.attributes.pl || !geo.index) return null;
  const P = geo.attributes.position, Q = geo.attributes.normal, I = geo.index.array, n = P.count, out = new Uint8Array(n * 4), v = new THREE.Vector3(), w = new THREE.Vector3();
  // (corners at one place are one: a seam of the picture is no edge)
  const at = new Table(room, 'places', n), id = get(room, 'id', Uint32Array, n), X = get(room, 'X', Float32Array, n * 3); yield;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(bind); X[i * 3] = v.x; X[i * 3 + 1] = v.y; X[i * 3 + 2] = v.z; id[i] = at.id(Math.round(v.x * 4000), Math.round(v.y * 4000), Math.round(v.z * 4000)); if (i % SOME === 0) yield; }
  const m = at.n, S = get(room, 'S', Float32Array, m * 3), C = get(room, 'C', Uint16Array, m), L = get(room, 'L', Float32Array, m), E = new Table(room, 'edges', I.length), times = get(room, 'times', Uint8Array, I.length), open = get(room, 'open', Uint8Array, m); yield;
  for (let t = 0; t < I.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const i = I[t + e], j = I[t + ((e + 1) % 3)], a = id[i], b = id[j]; if (a === b) continue; const dx = X[j * 3] - X[i * 3], dy = X[j * 3 + 1] - X[i * 3 + 1], dz = X[j * 3 + 2] - X[i * 3 + 2], l = Math.hypot(dx, dy, dz);
      S[a * 3] += dx; S[a * 3 + 1] += dy; S[a * 3 + 2] += dz; C[a]++; L[a] += l; S[b * 3] -= dx; S[b * 3 + 1] -= dy; S[b * 3 + 2] -= dz; C[b]++; L[b] += l; const k = E.id(Math.min(a, b), Math.max(a, b), 0); if (times[k] < 2) times[k]++;
    }
    if (t % (3 * SOME) === 0) yield;
  }
  for (let k = 0; k < E.n; k++) { if (k % (16 * SOME) === 0) yield; if (times[k] === 1) { open[E.K[k * 3]] = 1; open[E.K[k * 3 + 1]] = 1; } }
  yield;
  // (a long beard is all strands, each corner on an edge: it is not cut again)
  const line = [], into = []; if (kind === KIND.hair) { const got = new Uint8Array(m); let c = 0; for (let i = 0; i < n; i++) if (open[id[i]] && !got[id[i]]) { got[id[i]] = 1; c++; const a = id[i]; line.push(new THREE.Vector3(X[i * 3], X[i * 3 + 1], X[i * 3 + 2])); into.push(new THREE.Vector3(S[a * 3], S[a * 3 + 1], S[a * 3 + 2]).normalize()); } if (c > m * 0.3) open.fill(0); else line.into = into; }          // (into: the way from its edge into the piece; none for loose strands)
  const nm = new THREE.Matrix3().getNormalMatrix(bind), skin = kind === KIND.skin;
  for (let i = 0; i < n; i++) {
    const a = id[i]; let h = 0; if (Q) w.fromBufferAttribute(Q, i).applyMatrix3(nm).normalize(); if (Q && C[a] && !open[a]) { h = (w.x * S[a * 3] + w.y * S[a * 3 + 1] + w.z * S[a * 3 + 2]) / Math.max(1e-6, L[a]); }
    v.set(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]); out[i * 4] = 255 * Math.min(1, skin && red ? red(v) : tone); out[i * 4 + 1] = open[a] && !skin ? 255 : 0; h = Math.min(1, Math.max(0, h * 2.6 - 0.08)); if (skin) { const q = red && red.shade ? red.shade(v, w) : 0; if (red && red.less) h *= red.less(v); h = q < 0 && h < 0.05 ? 0.5 + 0.5 * q : 0.5 + 0.5 * Math.min(1, h + Math.max(0, q)); } out[i * 4 + 2] = 255 * h; out[i * 4 + 3] = kind;
    if (i % SOME === 0) yield;
  }
  geo.setAttribute('pl', new THREE.BufferAttribute(out, 4, true)); return line;
}
// The hair and the beard are caps cut out of the head's own corners: their edge ran in hard steps over the skin.
//   a beard, a moustache, and the hair under the nose's height (face): the skin itself is hairy round that edge, for 1.4 cm, and
//     8 mm downward, on the neck
//   the hair of the head: the steps are drawn to one soft line (the middle of the edge within 2.8 cm).  On the hair's side of it the
//     skin is hair, on the other it is bare; and the cap ends at the same line
// Written in each corner: how far it is inside that line (a half: on it; 0 and 1: 4 cm outside and inside), so that the line runs
// true between corners that lie 3 cm apart; the strands' picture makes it uneven by 4 mm
// Not the ears, the nose and the lips.  Only where the hair lies on the skin (8 mm): what hangs free, a long beard over the
// chest, leaves no shadow of hair there
const LINE_M = 0.025, ON_M = 0.008, MIDDLE_M = 0.028, FAR_M = 0.06, SIGNED_M = 0.04;
function* hairline(skin, lines, face, thin) {
  const P = skin.geometry.attributes.position, A = skin.geometry.attributes.pl, v = new THREE.Vector3(), cell = (x) => Math.floor(x / LINE_M), key = (x, y, z) => (x + 500) * 1e6 + (y + 500) * 1e3 + z + 500, grid = new Map(), X = []; let low = Infinity;
  for (const l of lines) for (const p of l.at) low = Math.min(low, p.y); low -= LINE_M; if (!(low < Infinity)) return;
  for (let i = 0; i < P.count; i++) { if (i % SOME === 0) yield; v.fromBufferAttribute(P, i).applyMatrix4(skin.bindMatrix); if (v.y < low) continue; const q = { i, x: v.x, y: v.y, z: v.z, d: LINE_M, t: 0, e: FAR_M * FAR_M, s: -1, u: 0 }; X.push(q); const k = key(cell(v.x), cell(v.y), cell(v.z)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
  const about = new Map(), round = (p) => { const x = cell(p.x), y = cell(p.y), z = cell(p.z), k = key(x, y, z); let l = about.get(k); if (!l) { l = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const g = grid.get(key(x + a, y + b, z + c)); if (g) l.push(...g); } about.set(k, l); } return l; };
  for (const l of lines) {
    // (the edge of the head's hair, one point for every 8 mm: four shells of hair lie over each other there)
    const soft = [], edge = new Map(); if (l.at.into && l.scalp) for (let j = 0; j < l.at.length; j++) { const p = l.at[j]; if (p.y <= face) continue; const k = `${Math.round(p.x / 0.008)},${Math.round(p.y / 0.008)},${Math.round(p.z / 0.008)}`, e = edge.get(k); if (e) e[1].add(l.at.into[j]); else edge.set(k, [p, l.at.into[j].clone()]); }
    let j = 0; for (const [p] of edge.values()) {
      if (++j % 4 === 0) yield; let on = false; for (const q of round(p)) if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2 < (ON_M * 1.5) ** 2) { on = true; break; } if (!on) continue;
      const m = new THREE.Vector3(), g = new THREE.Vector3(); let n = 0; for (const [o, into] of edge.values()) { const d = p.distanceTo(o); if (d >= MIDDLE_M) continue; const w = 1 - d / MIDDLE_M; m.addScaledVector(o, w); g.addScaledVector(into, w / (into.length() || 1)); n += w; } if (g.length() > 0.2 * n) soft.push([m.divideScalar(n), g.normalize()]);
    }
    const had = new Set(), nq = [], nw = []; let some = 0; for (let j = 0; j < l.at.length; j++) {          // (a beard's strands stand close: one for every 4 mm)
      const p = l.at[j]; if (edge.size && p.y > face) continue; const c = (Math.round(p.x / 0.004) + 500) * 1e6 + Math.round(p.y / 0.004) * 1e3 + Math.round(p.z / 0.004) + 500; if (had.has(c)) continue; had.add(c); let on = Infinity, near = 0; if (++some % 4 === 0) yield;
      for (const q of round(p)) { const d = Math.sqrt((q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2); if (d < on) on = d; const w = p.y < face ? d * (q.y < p.y ? 3 : 1.8) : d * thin; if (w < q.d) { nq[near] = q; nw[near++] = w; } }
      if (on < ON_M * 1.5) for (let i = 0; i < near; i++) { nq[i].d = nw[i]; nq[i].t = l.tone; }
    }
    if (!soft.length) continue;
    // (the temples: before the ears and above the eyes, his hair is thin there)
    { let k = 0; for (const q of X) { if (q.y < face - 0.05) continue; if (++k % 12 === 0) yield; for (const [m, g] of soft) { const d = (q.x - m.x) ** 2 + (q.y - m.y) ** 2 + (q.z - m.z) ** 2; if (d < q.e) { q.e = d; q.s = (q.x - m.x) * g.x + (q.y - m.y) * g.y + (q.z - m.z) * g.z - 0.003 * Math.min(1, Math.max(0, (Math.abs(m.x) - 0.035) / 0.02)) * Math.min(1, Math.max(0, m.z / 0.03)); q.u = l.tone; } } } }
    const H = l.o.geometry.attributes.position, B = l.o.geometry.attributes.pl; for (let i = 0; i < H.count; i++) { if (i % 12 === 0) yield; v.fromBufferAttribute(H, i).applyMatrix4(l.o.bindMatrix); let e = LINE_M * 1.6, s = 0; for (const [m, g] of soft) { const d = v.distanceTo(m); if (d < e) { e = d; s = (v.x - m.x) * g.x + (v.y - m.y) * g.y + (v.z - m.z) * g.z; } } if (e < LINE_M * 1.6) B.array[i * 4 + 1] = 255 * Math.min(1, Math.max(0, 1 - s / 0.012)); }
  }
  for (const q of X) { const b = q.d < LINE_M ? 0.007 - q.d / 1.8 : -1, s = Math.max(b, q.s), y = 0.5 + s / (2 * SIGNED_M) - 0.4 * (A.array[q.i * 4] / 255); if (y > 0) { A.array[q.i * 4 + 1] = 255 * Math.min(1, y); A.array[q.i * 4 + 3] = 255 * Math.min(1, Math.sqrt(b > q.s ? q.t : q.u)); } }
}
// The same skin for a man of the street without that beard, or with grey hair (game/city_look.js): one for all of his kind, the
// corners shared.  off(y, z): is the beard gone there; light: how much lighter his hair is than it was made
const skins = new WeakMap();
export function skinWith(geo, name, off, light) {
  const A = geo.attributes.pl; if (!A) return geo; let v = skins.get(geo); if (!v) skins.set(geo, (v = {})); if (v[name]) return v[name];
  const P = geo.attributes.position, a = A.array.slice(); for (let i = 0; i < P.count; i++) { if (!a[i * 4 + 1]) continue; if (off && off(P.getY(i), P.getZ(i))) a[i * 4 + 1] = 0; else a[i * 4 + 3] = Math.min(255, a[i * 4 + 3] * Math.sqrt(light * 1.25)); }
  const g = new THREE.BufferGeometry(); for (const [k, x] of Object.entries(geo.attributes)) g.setAttribute(k, k === 'pl' ? new THREE.BufferAttribute(a, 4, true) : x);
  g.setIndex(geo.index); g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere; g.userData = geo.userData; return (v[name] = g);
}
// where his skin is redder: round the elbows, knees, knuckles and heels, the nose and the ears.  X: the skin's corners on the
// standing body.  -> [spots, how high his nose is]
function redOf(o, X) {
  const inv = o.skeleton.boneInverses, m = new THREE.Matrix4(), spots = [], V = (x, y, z) => new THREE.Vector3(x, y, z); let head = null, nose = null; const eyes = [], arms = [];
  o.skeleton.bones.forEach((b, i) => { const n = nameOf(b), p = V().setFromMatrixPosition(m.copy(inv[i]).invert()); if (/^DEF-(forearm|shin)\.[LR]$/.test(n)) spots.push([p, 0.07, 0.75]); else if (/^DEF-f_\w+\.0[12]\.[LR]$/.test(n)) spots.push([p, 0.022, 0.8]); else if (/^DEF-foot\.[LR]$/.test(n)) spots.push([p, 0.08, 0.6]); else if (/^DEF-hand\.[LR]$/.test(n)) spots.push([p, 0.09, 0.35]); else if (n === 'DEF-spine.006') head = p; else if (/^DEF-eye/.test(n)) eyes.push(p); else if (/^DEF-upper_arm\.[LR]$/.test(n)) arms.push(p); });
  if (head) {
    for (let i = 0; i < X.length; i += 3) if (Math.abs(X[i]) < 0.02 && X[i + 1] > head.y - 0.02 && X[i + 1] < head.y + 0.16 && (!nose || X[i + 2] > nose.z)) nose = V(X[i], X[i + 1], X[i + 2]);
    if (nose) { spots.push([nose, 0.035, 0.35], [V(0, nose.y - 0.042, nose.z - 0.014), 0.024, 0.7]); for (const s of [1, -1]) { spots.push([V(s * 0.045, nose.y - 0.005, nose.z - 0.035), 0.035, 0.22]); let ear = null; for (let i = 0; i < X.length; i += 3) if (Math.abs(X[i + 1] - nose.y - 0.01) < 0.05 && X[i + 2] < nose.z - 0.06 && X[i] * s > 0 && (!ear || X[i] * s > ear.x * s)) ear = V(X[i], X[i + 1], X[i + 2]); if (ear) spots.push([ear, 0.04, 0.6]); } }
  }
  // darker: beside the nose, under the lip and the chin (up to a tenth); and where skin shines a little: the forehead, the nose, the cheeks, the shoulders
  const deep = [], oil = arms.map((p) => [p, 0.12, 0.75]); if (nose) { for (const s of [1, -1]) { deep.push([V(s * 0.02, nose.y - 0.008, nose.z - 0.023), 0.015, 0.07]); oil.push([V(s * 0.043, nose.y + 0.014, nose.z - 0.036), 0.024, 0.5]); } deep.push([V(0, nose.y - 0.062, nose.z - 0.02), 0.013, 0.1]); oil.push([V(0, nose.y + 0.072, nose.z - 0.028), 0.055, 0.8], [nose, 0.02, 0.8]); }
  const most = (L, p) => { let r = 0; for (const [c, d, k] of L) { const x = Math.abs(p.x - c.x), y = Math.abs(p.y - c.y); if (x > d || y > d) continue; const q = p.distanceTo(c) / d; if (q < 1) r = Math.max(r, k * (1 - q * q)); } return r; };
  const shade = (p, n) => { let d = most(deep, p); if (nose && p.y < nose.y - 0.055 && p.y > nose.y - 0.15 && n.y < -0.15) d = Math.max(d, 0.07 * Math.min(1, -1.3 * n.y)); return d || -most(oil, p) * Math.min(1, Math.max(0, n.y + 0.6)); };
  // the hollows of the body itself, how much of them: under half on the neck (its sinews were dark spots, like dirt), a quarter round the eyes (they sank into a dark face)
  const pits = eyes.map((e) => V(e.x, e.y, e.z + 0.012)), less = (p) => { if (!nose || p.y < nose.y - 0.34) return 1; let k = 0.45 + 0.55 * Math.min(1, Math.max(0, Math.max((p.y - nose.y + 0.09) / 0.03, (nose.y - 0.28 - p.y) / 0.05))); for (const e of pits) { const d = p.distanceTo(e); if (d < 0.045) k = Math.min(k, 0.25 + 0.75 * Math.max(0, (d - 0.028) / 0.017)); } return k; };
  return [(p) => { let r = 0; for (const [c, d, k] of spots) { const x = Math.abs(p.x - c.x), y = Math.abs(p.y - c.y); if (x > d || y > d) continue; const q = p.distanceTo(c) / d; if (q < 1) r = Math.max(r, k * (1 - q * q)); } return r; }, nose ? nose.y : -Infinity, shade, less];
}
// how light most of a hair's picture is (the middle one of its points, without the clear ones), linear
const mids = new Map();
function middleOf(m) {
  const t = m.map; if (!t || !t.image) return 1; if (mids.has(t.uuid)) return mids.get(t.uuid); let k = 1;
  try { const c = document.createElement('canvas'), n = (c.width = c.height = 32), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(t.image, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, l = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) l.push(0.3 * d[i] + 0.6 * d[i + 1] + 0.1 * d[i + 2]); l.sort((a, b) => a - b); if (l.length) k = Math.max(0.004, (l[l.length >> 1] / 255) ** 2.2); } catch { /* a picture that cannot be read: any lightness */ }
  mids.set(t.uuid, k); return k;
}
const lightOf = (c) => 0.3 * c.r + 0.6 * c.g + 0.1 * c.b;
function* marks(room, root, kindOf) {
  root.updateMatrixWorld(true); const list = [], lines = [], v = new THREE.Vector3(), one = new THREE.Matrix4(); let skin = null, nose = -Infinity, woman = false;
  root.traverse((o) => { if (!o.isMesh || Array.isArray(o.material) || o.name === 'far_body' || !o.geometry.index || o.geometry.attributes.pl) return; const k = kindOf(o.material); if (/^(choli|blouse|sari)/i.test(o.material.name || '')) woman = true; if (k) list.push([o, k]); });
  let dark = 1; for (const [o, k] of list) if (k === 'hair') { dark = Math.min(dark, middleOf(o.material)); yield; }
  for (const [o, k] of list) {
    let red = null, tone = 0; if (k === 'hair') { tone = middleOf(o.material); if (tone < 0.08) tone = dark; }          // (all dark hair of a man is one colour; white hair stays)
    if (k === 'skin' && o.isSkinnedMesh) { const P = o.geometry.attributes.position, X = get(room, 'body', Float32Array, P.count * 3).subarray(0, P.count * 3); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix).toArray(X, i * 3); if (i % SOME === 0) yield; } const [f, y, shade, less] = redOf(o, X); red = (p) => (woman ? 0.45 : 1) * f(p); red.shade = shade; red.less = less; if (o.material.map) { skin = o; nose = y; } yield; }
    const at = yield* cornersOf(room, o.geometry, o.isSkinnedMesh ? o.bindMatrix : one, KIND[k], red, Math.sqrt(tone));
    if (k === 'hair' && o.isSkinnedMesh && at && at.length) lines.push({ o, at, tone: tone * lightOf(o.material.color) });
  }
  // (a woman's skin is smoother, and her hair is combed back: a fine edge of 1.2 cm, no fringe)
  if (skin) { for (let i = 0, A = skin.geometry.attributes.pl.array; i < A.length; i += 4) { A[i + 3] = 0; if (woman && A[i + 2] > 128) A[i + 2] = 128 + (A[i + 2] - 128) * 0.55; }
    // how far hair is combed (100 and up, so that a joined piece still tells it from the kinds): the middle not at all (a beard; what hangs lower than the nose), 100 a man's, 255 a woman's
    for (const [o, k] of list) { if (k !== 'hair') continue; const P = o.geometry.attributes.position, A = o.geometry.attributes.pl, Y = new Float32Array(P.count), Z = new Float32Array(P.count); if (!A) continue; let top = -Infinity; for (let i = 0; i < P.count; i++) { if (i % SOME === 0) yield; v.fromBufferAttribute(P, i); if (o.isSkinnedMesh) v.applyMatrix4(o.bindMatrix); Y[i] = v.y; Z[i] = v.z; top = Math.max(top, v.y); } const scalp = top > nose + 0.06; for (const l of lines) if (l.o === o) l.scalp = scalp; const S = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a))); for (let i = 0; i < P.count; i++) A.array[i * 4 + 3] = 100 + 155 * (0.5 + (scalp ? (woman ? 0.5 * S(Z[i], -0.07, -0.01) : -0.5) * S(Y[i], nose - 0.03, nose + 0.02) : 0)); yield; }
    if (lines.length) yield* hairline(skin, lines, nose + 0.01, woman ? 2.1 : 1); }
}
// a body that was just read in (before its copies): kindOf says what a material is
export async function markPeople(root, kindOf) {
  while (!rooms.length) await new Promise((ok) => wait.push(ok));
  const room = rooms.pop(); try { await markOne(room, root, kindOf); } finally { rooms.push(room); if (wait.length) wait.shift()(); }
}
async function markOne(room, root, kindOf) {
  const it = marks(room, root, kindOf); let t = performance.now(); const done = () => { const d = performance.now() - t; span('people_marks', d); peak.ms = Math.max(peak.ms, d); };
  while (!it.next().done) if (performance.now() - t > stepMs()) { done(); await rest(); t = performance.now(); }
  done();
}
export const peak = { ms: 0 };          // (the longest step so far)
// their materials (a copy of a material loses its defines: again for every copy)
export function peopleLook(root, kindOf) {
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !o.geometry.attributes.pl) return; const m = o.material, k = m.name === 'joined_parts' ? 'joined' : m.map && /^peacock/i.test(m.name) ? 'feather' : kindOf(m); if (!k || !(m.isMeshStandardMaterial) || (m.defines && 'PEOPLE_LOOK' in m.defines)) return;
    if (/^moustache/.test(o.name)) { m.roughness = 1; m.envMapIntensity = 0.1; }          // (loose hairs: the sky on them was a grey patch in a black beard)
    m.defines = { ...(m.defines || {}), PEOPLE_LOOK: KIND[k] }; m.needsUpdate = true;
  });
}
// a horse (its light body too): the coat needs nothing at its corners
export function coatLook(root) { root.traverse((o) => { for (const m of o.isMesh ? [o.material].flat() : []) if (m.isMeshStandardMaterial && !(m.defines && 'PEOPLE_LOOK' in m.defines) && !m.transparent) { m.defines = { ...(m.defines || {}), PEOPLE_LOOK: KIND.coat }; m.needsUpdate = true; } }); }
if (typeof window !== 'undefined') { window.__people_look = LOOK; window.__people_tune = TUNE; window.__people_peak = peak; }          // (for pictures of before)
