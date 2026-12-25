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

export const TUNE = [{ x: 4.0, y: 1.7, z: 0.6, w: 0.12 }, { x: 0.18, y: 1.0, z: 1.6, w: 2.7 }, { x: 0.7, y: 1.7, z: 1.0, w: 0.9 }];      // fold slope, fold dark, whitest cloth, less dye | skin less orange, darker, blotches, hollows | strands, metal, coat, dust
export const LOOK = { x: 1, y: 1, z: 0, w: 0 };          // x: all of it; y: the dust
const KIND = { skin: 1, cloth: 2, hair: 3, metal: 4, coat: 5, other: 6, joined: 9 };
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
  // after the roughness, the metal and the normal are known, before the light
  C.normal_fragment_maps += `
#ifdef PEOPLE_LOOK
float plNear = plOn.x * ( 1.0 - smoothstep( 6.5, 9.5, length( vViewPosition ) ) );
if ( plNear > 0.0 ) {
  #if PEOPLE_LOOK == 9
    int plK = int( vPL.w * 255.0 + 0.5 );
  #else
    const int plK = PEOPLE_LOOK;
  #endif
  vec3 P = vPLp, bn = abs( normalize( vPLn ) ), plV = normalize( vViewPosition ); float side = smoothstep( 0.35, 0.65, bn.x / max( 1e-4, bn.x + bn.z ) ), edge = vPL.y, hollow = vPL.z;
  vec3 dx = dFdx( P ), dy = dFdy( P );
  vec4 cloud = texture2D( plNoise, vec2( P.x + P.z, P.y ) * ( plK == 1 ? 1.1 : 2.3 ) );
  float dust = plOn.y * smoothstep( 0.42, 0.0, P.y ) * ( 0.25 + 0.75 * cloud.r ) * 0.62 * plT2.w;
  if ( plK == 1 ) {
    float fine = texture2D( plNoise, mix( P.xy, P.zy, side ) * 11.0 ).r - 0.5, big = cloud.r - 0.5; { float l = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb, vec3( 1.16, 0.97, 0.84 ) * l, plT1.x ) * plT1.y, plNear ); } fine *= plT1.z; big *= plT1.z; hollow = min( 1.0, hollow * plT1.w );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.0 + 0.13 * big + 0.05 * fine, 1.0 + 0.04 * big + 0.05 * fine, 1.0 - 0.06 * big + 0.04 * fine ), plNear );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.2, 0.82, 0.74 ), vPL.x * 0.9 * plNear );
    diffuseColor.rgb *= 1.0 - hollow * plNear * vec3( 0.42, 0.56, 0.6 );
    #if PEOPLE_LOOK == 1
      if ( vPL.y > 0.02 ) { float st = texture2D( plNoise, vec2( atan( P.x, P.z + 0.01 ) * 2.387, P.y * 1.3 ) ).a - 0.5, hr = smoothstep( 0.22, 0.72, vPL.y + st * 0.8 ); diffuseColor.rgb = mix( diffuseColor.rgb, vPL.w * vec3( 1.05, 0.98, 0.92 ) + 0.012 + max( 0.0, st ) * 0.08, 0.92 * hr * plNear ); fine *= 1.0 - hr; }
    #endif
    roughnessFactor = clamp( roughnessFactor + plNear * ( fine * 0.1 + 0.13 - 0.05 * vPL.x ), 0.46, 1.0 );
    normal = plBend( normal, plNear * 0.0011 * vec2( dot( dx, vec3( 1.0 ) ), dot( dy, vec3( 1.0 ) ) ) * fine * 12.0 );
  } else if ( plK == 2 ) {
    { float l = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ), m = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ); vec3 c = mix( diffuseColor.rgb, vec3( l ), plT0.w ); c *= min( 1.0, plT0.z / max( 0.01, m ) * ( 0.75 + 0.25 * min( 1.0, m ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, c, plNear ); }
    float hang = mix( 1.0, 0.42, smoothstep( 0.75, 1.05, P.y ) );
    vec4 fx = texture2D( plNoise, vec2( P.x * 1.9, P.y * 0.55 ) ), fz = texture2D( plNoise, vec2( P.z * 1.9 + 0.37, P.y * 0.55 ) );
    float sx = ( fx.g - 0.5 ) * ( 1.0 - side ), sz = ( fz.g - 0.5 ) * side, high = mix( fx.b, fz.b, side );
    normal = plBend( normal, plNear * hang * plT0.x * vec2( dx.x * sx + dx.z * sz, dy.x * sx + dy.z * sz ) );
    vec2 w = mix( P.xy, P.zy, side ) * 7.0; float thread = texture2D( plNoise, w ).a + texture2D( plNoise, w.yx ).a - 1.0;
    diffuseColor.rgb *= 1.0 + plNear * max( -0.42, hang * ( high - 0.62 ) * plT0.y + thread * 0.26 + ( cloud.r - 0.5 ) * 0.16 - hollow * 0.5 );
    diffuseColor.rgb *= 1.0 - plNear * 0.3 * smoothstep( 0.72, 0.95, edge );
    float graze = 1.0 - abs( dot( normal, plV ) ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.2 + 0.02, plNear * graze * graze );
    roughnessFactor = min( 1.0, roughnessFactor + plNear * 0.1 );
  } else if ( plK == 3 ) {
    float u = atan( P.x, P.z + 0.01 ) * 0.795775; vec4 h = texture2D( plNoise, vec2( u * 2.0, P.y * 1.9 ) ); float s = h.a - 0.5;
    vec2 du = vec2( dx.x * P.z - dx.z * P.x, dy.x * P.z - dy.z * P.x ) / max( 0.002, P.x * P.x + P.z * P.z ) * 0.1; normal = plBend( normal, plNear * du * s * 1.1 * plT2.x );
    diffuseColor.rgb *= 1.0 + plNear * ( ( s > 0.0 ? s * 2.2 : s * 0.5 ) * plT2.x + ( cloud.r - 0.5 ) * 0.3 ); diffuseColor.rgb += plNear * max( 0.0, s ) * vec3( 0.08, 0.062, 0.05 );      // (black hair too has lighter ones in it)
    // toward its edge the hair ends in single strands, and his skin is under it
    #if PEOPLE_LOOK == 3
      float fine = texture2D( plNoise, vec2( u * 3.0 + 0.31, P.y * 1.1 ) ).a; if ( plNear > 0.3 && edge > 0.62 + fine * 0.48 ) discard;
    #endif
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

// ---------------------------------------------------------------- what the shader has to know of each corner
// pl: x skin: how red; hair: how light his skin is; y: at an open edge of the piece; z: in a hollow; w: what it is
const nameOf = (b) => (b.userData && b.userData.name) || b.name;
function cornersOf(geo, bind, kind, red, tone) {
  if (geo.attributes.pl || !geo.index) return null;
  const P = geo.attributes.position, Q = geo.attributes.normal, I = geo.index.array, n = P.count, out = new Uint8Array(n * 4), v = new THREE.Vector3(), w = new THREE.Vector3();
  // (corners at one place are one: a seam of the picture is no edge)
  const at = new Map(), id = new Uint32Array(n), X = new Float32Array(n * 3); let m = 0;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(bind); X[i * 3] = v.x; X[i * 3 + 1] = v.y; X[i * 3 + 2] = v.z; const k = Math.round(v.x * 4000) + 40000 + (Math.round(v.y * 4000) + 40000) * 1e5 + (Math.round(v.z * 4000) + 40000) * 1e10; let q = at.get(k); if (q === undefined) at.set(k, (q = m++)); id[i] = q; }
  const S = new Float32Array(m * 3), C = new Uint16Array(m), L = new Float32Array(m), E = new Map(), open = new Uint8Array(m);
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
    const i = I[t + e], j = I[t + ((e + 1) % 3)], a = id[i], b = id[j]; if (a === b) continue; const dx = X[j * 3] - X[i * 3], dy = X[j * 3 + 1] - X[i * 3 + 1], dz = X[j * 3 + 2] - X[i * 3 + 2], l = Math.hypot(dx, dy, dz);
    S[a * 3] += dx; S[a * 3 + 1] += dy; S[a * 3 + 2] += dz; C[a]++; L[a] += l; S[b * 3] -= dx; S[b * 3 + 1] -= dy; S[b * 3 + 2] -= dz; C[b]++; L[b] += l; const k = a < b ? a * m + b : b * m + a; E.set(k, (E.get(k) || 0) + 1);
  }
  for (const [k, c] of E) if (c === 1) { open[Math.floor(k / m)] = 1; open[k % m] = 1; }
  // (a long beard is all strands, each corner on an edge: it is not cut again)
  const line = []; if (kind === KIND.hair) { const got = new Uint8Array(m); for (let i = 0; i < n; i++) if (open[id[i]] && !got[id[i]]) { got[id[i]] = 1; line.push(new THREE.Vector3(X[i * 3], X[i * 3 + 1], X[i * 3 + 2])); } }
  if (kind === KIND.hair) { let c = 0; for (let a = 0; a < m; a++) c += open[a]; if (c > m * 0.3) open.fill(0); }
  const nm = new THREE.Matrix3().getNormalMatrix(bind);
  for (let i = 0; i < n; i++) {
    const a = id[i]; let h = 0; if (Q && C[a] && !open[a]) { w.fromBufferAttribute(Q, i).applyMatrix3(nm).normalize(); h = (w.x * S[a * 3] + w.y * S[a * 3 + 1] + w.z * S[a * 3 + 2]) / Math.max(1e-6, L[a]); }
    v.set(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]); out[i * 4] = 255 * Math.min(1, kind === KIND.skin && red ? red(v) : tone); out[i * 4 + 1] = open[a] ? 255 : 0; out[i * 4 + 2] = 255 * Math.min(1, Math.max(0, h * 2.6 - 0.08)); out[i * 4 + 3] = kind;
  }
  geo.setAttribute('pl', new THREE.BufferAttribute(out, 4, true)); return line;
}
// The hair and the beard are caps cut out of the head's own corners: their edge ran in hard steps over the skin.  So the skin
// itself is hairy round that edge, for 2.5 cm: y: how much, w: how light his hair is (a skin has its own picture and is
// never joined, w is free there).  A beard's and a moustache's edge (under the nose's height: face) is
// narrower, 1.4 cm.  Not the ears, the nose and the lips.  Only where the hair lies on the skin (8 mm): what
// hangs free, a long beard over the chest, leaves no shadow of hair there
const LINE_M = 0.025, ON_M = 0.008;
function hairline(skin, lines, face) {
  const P = skin.geometry.attributes.position, A = skin.geometry.attributes.pl, v = new THREE.Vector3(), cell = (x) => Math.floor(x / LINE_M), key = (x, y, z) => (x + 500) * 1e6 + (y + 500) * 1e3 + z + 500, grid = new Map(), X = []; let low = Infinity;
  for (const l of lines) for (const p of l.at) low = Math.min(low, p.y); low -= LINE_M; if (!(low < Infinity)) return;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(skin.bindMatrix); if (v.y < low) continue; const q = { i, x: v.x, y: v.y, z: v.z, d: LINE_M, t: 0 }; X.push(q); const k = key(cell(v.x), cell(v.y), cell(v.z)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
  for (const l of lines) for (const p of l.at) {
    const near = []; let on = Infinity; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const q of grid.get(key(cell(p.x) + a, cell(p.y) + b, cell(p.z) + c)) || []) { const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); on = Math.min(on, d); const w = p.y < face ? d * 1.8 : d; if (w < q.d) near.push([q, w]); }
    if (on < ON_M * 1.5) for (const [q, d] of near) { q.d = d; q.t = l.tone; }
  }
  for (const q of X) if (q.d < LINE_M) { A.array[q.i * 4 + 1] = 255 * (1 - q.d / LINE_M) * (1 - A.array[q.i * 4] / 255); A.array[q.i * 4 + 3] = 255 * Math.min(1, q.t); }
}
// where his skin is redder: round the elbows, knees, knuckles and heels, the nose and the ears
function redOf(o) {
  const inv = o.skeleton.boneInverses, m = new THREE.Matrix4(), spots = []; let head = null;
  o.skeleton.bones.forEach((b, i) => { const n = nameOf(b), p = new THREE.Vector3().setFromMatrixPosition(m.copy(inv[i]).invert()); if (/^DEF-(forearm|shin)\.[LR]$/.test(n)) spots.push([p, 0.07, 0.75]); else if (/^DEF-f_\w+\.0[12]\.[LR]$/.test(n)) spots.push([p, 0.022, 0.8]); else if (/^DEF-foot\.[LR]$/.test(n)) spots.push([p, 0.08, 0.6]); else if (/^DEF-hand\.[LR]$/.test(n)) spots.push([p, 0.09, 0.35]); else if (n === 'DEF-spine.006') head = p; });
  if (head) {
    const P = o.geometry.attributes.position, v = new THREE.Vector3(); let nose = null; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix); if (Math.abs(v.x) < 0.02 && v.y > head.y - 0.02 && v.y < head.y + 0.16 && (!nose || v.z > nose.z)) nose = v.clone(); }
    if (nose) { spots.push([nose, 0.035, 0.8], [new THREE.Vector3(0, nose.y - 0.042, nose.z - 0.014), 0.024, 0.8]); for (const s of [1, -1]) { spots.push([new THREE.Vector3(s * 0.045, nose.y - 0.005, nose.z - 0.035), 0.035, 0.45]); let ear = null; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix); if (Math.abs(v.y - nose.y - 0.01) < 0.05 && v.z < nose.z - 0.06 && v.x * s > 0 && (!ear || v.x * s > ear.x * s)) ear = v.clone(); } if (ear) spots.push([ear, 0.04, 0.8]); } }
  }
  return (p) => { let r = 0; for (const [c, d, k] of spots) { const q = p.distanceTo(c) / d; if (q < 1) r = Math.max(r, k * (1 - q * q)); } return r; };
}
// how high his nose is (the skin's foremost point in the middle of the head), or none
function noseOf(o) { const P = o.geometry.attributes.position, v = new THREE.Vector3(), i = o.skeleton.bones.findIndex((b) => nameOf(b) === 'DEF-spine.006'); if (i < 0) return -Infinity; const y = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(o.skeleton.boneInverses[i]).invert()).y; let z = -Infinity, at = -Infinity; for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(o.bindMatrix); if (Math.abs(v.x) < 0.02 && v.y > y - 0.02 && v.y < y + 0.16 && v.z > z) { z = v.z; at = v.y; } } return at; }
// a body that was just read in (before its copies): kindOf says what a material is, tone how light his skin is (0 to 1)
export function markPeople(root, kindOf, tone, colourOf) {
  root.updateMatrixWorld(true); const lines = []; let skin = null;
  root.traverse((o) => { if (!o.isMesh || Array.isArray(o.material) || o.name === 'far_body' || !o.geometry.index) return; const k = kindOf(o.material); if (!k) return; const at = cornersOf(o.geometry, o.isSkinnedMesh ? o.bindMatrix : new THREE.Matrix4(), KIND[k], k === 'skin' && o.isSkinnedMesh ? redOf(o) : null, tone); if (!at) return;
    if (k === 'skin' && o.isSkinnedMesh && o.material.map) skin = o; if (k === 'hair' && o.isSkinnedMesh && at.length) { const c = colourOf(o.material); lines.push({ at, tone: 0.3 * c.r + 0.6 * c.g + 0.1 * c.b }); } });
  if (skin) for (let i = 0, A = skin.geometry.attributes.pl.array; i < A.length; i += 4) A[i + 3] = 0; if (skin && lines.length) hairline(skin, lines, noseOf(skin) + 0.01);
}
// their materials (a copy of a material loses its defines: again for every copy)
export function peopleLook(root, kindOf) {
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !o.geometry.attributes.pl) return; const m = o.material, k = m.name === 'joined_parts' ? 'joined' : kindOf(m); if (!k || !(m.isMeshStandardMaterial) || (m.defines && 'PEOPLE_LOOK' in m.defines)) return;
    m.defines = { ...(m.defines || {}), PEOPLE_LOOK: KIND[k] }; m.needsUpdate = true;
  });
}
// a horse (its light body too): the coat needs nothing at its corners
export function coatLook(root) { root.traverse((o) => { for (const m of o.isMesh ? [o.material].flat() : []) if (m.isMeshStandardMaterial && !(m.defines && 'PEOPLE_LOOK' in m.defines) && !m.transparent) { m.defines = { ...(m.defines || {}), PEOPLE_LOOK: KIND.coat }; m.needsUpdate = true; } }); }
if (typeof window !== 'undefined') { window.__people_look = LOOK; window.__people_tune = TUNE; }          // (for pictures of before)
