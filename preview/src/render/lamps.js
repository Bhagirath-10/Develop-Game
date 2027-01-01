// The light of what burns at night: lamps at doors and stalls, hearths, torches at the gates, camp fires, the lamps and
// torches people carry.  No real lights (each would cost every surface in the picture, on a phone most of all).
//
//   the light    a small picture of the ground round the hero, seen from above (128 x 128 m, one texel a metre): how bright
//                the fire light is there, from which side it comes and how high it burns.  Every lit material reads it once
//                a pixel (lights_fragment_end below), so forty lamps cost what one costs, and by day nothing: walls, people
//                and the road are lit warm from the lamp's side.  Painted anew when he has walked 6 m, and a few times a
//                second while somebody carries a flame near
//   the flames   one draw: a small tongue of flame and its glow in the air for every fire within 170 m, as quads; with it,
//                in the same draw, the turned wooden stands of the lamps at doors and stalls, taller ones at gates and shrines
//
// Where: the things the world already has (placements.json: hearths, stalls, shrines, the pots by the house doors, the
// gates; the land's towns and camps, src/land/towns.js) and whatever else burns in the scene (burning.js).
import * as THREE from 'three';
import { PH_SHADER, phoneUniforms } from './phone.js';
import { burning } from './burning.js';

const N = 128, SPAN = 128, HY = 12;      // texels, metres, the height range up and down (m)
class LampPicture extends THREE.DataTexture { clone() { return this; } }        // (three.js copies a material's uniforms: never this one)
const px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 3] = 128; }
const PIC = new LampPicture(px, N, N, THREE.RGBAFormat); PIC.minFilter = PIC.magFilter = THREE.LinearFilter; PIC.wrapS = PIC.wrapT = THREE.ClampToEdgeWrapping; PIC.needsUpdate = true;
// the middle of the picture (scene x, z), 1 / its size, the light's strength; the height of its middle, how much what
// stands is lifted out of the dark (0: day, nothing of this is done)
const L0 = { x: 0, y: 0, z: 1 / SPAN, w: 0 }, L1 = { x: 0, y: 0, z: 0, w: 0 };
for (const lib of Object.values(THREE.ShaderLib)) if (lib && lib.uniforms && lib.uniforms.directionalLights) Object.assign(lib.uniforms, { lampPic: { value: PIC }, lampAt: { value: L0 }, lampH: { value: L1 } });
const C = THREE.ShaderChunk;
C.normal_pars_fragment += `        // (not lights_pars_begin: the desktop's shadows, CSM, put their own in its place)
uniform sampler2D lampPic;
uniform vec4 lampAt;
uniform vec4 lampH;`;
C.lights_fragment_end += `
if ( lampH.y > 0.0 ) {
  vec3 lpN = ( vec4( normal, 0.0 ) * viewMatrix ).xyz;
  // what stands (people, foes, animals, trunks) a little out of the dark, brightest at its edge: the ground gets none
  float lpG = 0.8, lpU = 0.5;
  #ifdef USE_ALPHATEST
    lpG = 0.35; lpU = 0.25;        // (leaves: less, and greyer)
  #endif
  float lpS = length( vViewPosition ), lpE = 1.0 - clamp( dot( normal, vViewPosition ) / max( lpS, 0.01 ), 0.0, 1.0 );
  reflectedLight.directDiffuse += ( mix( vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ), diffuseColor.rgb, lpU ) * lpG + 0.022 * lpG ) * vec3( 0.52, 0.72, 1.0 ) * ( lampH.y * ( 1.0 - abs( lpN.y ) ) * ( 0.42 + 1.5 * lpE * lpE * lpE ) * ( 1.0 - 0.8 * smoothstep( 12.0, 45.0, lpS ) ) );
  vec3 lpW = ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz + cameraPosition;
  vec4 lpT = texture2D( lampPic, ( lpW.xz - lampAt.xy ) * lampAt.z + 0.5 );
  if ( lpT.b > 0.012 ) {
    vec2 lpD = lpT.rg * 2.0 - 1.004;
    float lpY = ( lpT.a * 2.0 - 1.004 ) * ${HY.toFixed(1)} + lampH.x - lpW.y;
    float lpR = min( dot( lpD, lpD ), 1.0 );
    float lpC = dot( lpN, vec3( lpD.x, clamp( lpY * 1.4, -1.0, 1.0 ) * sqrt( 1.0 - lpR * 0.8 ), lpD.y ) );
    float lpL = lpT.b * lpT.b * clamp( 0.22 + 0.78 * lpC, 0.0, 1.0 ) / ( 1.0 + 0.10 * lpY * lpY );
    // (what is pale takes less of a strong light than what is dark: the white walls of a hall burnt out beside its lamps, while faces were rightly lit)
    lpL *= lampAt.w; lpL /= 1.0 + 1.6 * lpL * dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) );
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 1.0, 0.47, 0.155 ) * lpL;
  }
}`;

// ---------------------------------------------------------------- the kinds of fire
// r: how far its light reaches (m), p: how strong, y: the flame's height over the ground, f: the flame's size (m), g: its glow's (m)
const KIND = {
  door: { r: 7.5, p: 0.72, y: 1.02, f: 0.17, g: 1.5, stand: 1 }, stall: { r: 8, p: 0.8, y: 1.02, f: 0.18, g: 1.6, stand: 1 }, shrine: { r: 8, p: 0.8, y: 1.02, f: 0.2, g: 1.7, stand: 1 },
  gate: { r: 13, p: 1.0, y: 1.98, f: 0.5, g: 3.4, stand: 1.85 }, hearth: { r: 7.5, p: 0.75, y: 0.28, f: 0.34, g: 1.9 }, fire: { r: 13, p: 1.0, y: 0.45, f: 0.9, g: 4.2 },
  hand: { r: 6.5, p: 0.66, y: 0, f: 0, g: 0 }, torch: { r: 9.5, p: 0.9, y: 0, f: 0, g: 2.2 },
  room: { r: 13, p: 2.6, y: 0, f: 0, g: 1.6 },          // (a lamp in a room of the story, scene_rooms.js: its walls hold the light together, faces are read across it)
};
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const FILL = 0.34, SEEN = 170, CELL = 48, MAX = 220, STAND = 75;

export class LampField {
  // o: { scene, world(), game(), land(), looks }
  constructor(o) {
    Object.assign(this, o); this.sites = new Map(); this.near = []; this.live = []; this.at = null; this.t = 0; this.scanT = 0; this.paintT = 0; this.level = 0; this.ms = 0; this.counts = { lamps: 0, live: 0 };
    this.I = new Float32Array(N * N); this.X = new Float32Array(N * N); this.Z = new Float32Array(N * N); this.H = new Float32Array(N * N); this.base = [this.I, this.X, this.Z, this.H].map((a) => a.slice());
    this.flames = this.makeFlames();        // (in the scene from the first night on: its shader is not made at the start)
  }
  makeFlames() {
    const Q = (k) => [-1, -1, k, 1, -1, k, 1, 1, k, -1, 1, k];           // z: 0 the flame, 1 the stand under it
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([...Q(1), ...Q(0)], 3)); q.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    this.fa = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.fb = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.fa.setUsage(THREE.DynamicDrawUsage); this.fb.setUsage(THREE.DynamicDrawUsage);
    q.setAttribute('at', this.fa); q.setAttribute('kind', this.fb); q.instanceCount = 0;           // at: x, y, z, how bright; kind: flame size, glow size, phase, the stand's height; without a stand minus the flame's height over the ground
    const m = new THREE.ShaderMaterial({
      // (the fire adds its light to the picture, alpha: how much of what lies behind it that light takes the place of; the stand covers it, alpha 1)
      transparent: true, depthWrite: false, blending: THREE.NormalBlending, premultipliedAlpha: true, fog: false, uniforms: { time: { value: 0 }, level: { value: 0 }, ...phoneUniforms() },
      vertexShader: /* glsl */ `
        uniform float time; attribute vec4 at; attribute vec4 kind; varying vec2 vQ; varying vec4 vK; varying float vT; varying vec2 vS; varying float vG;
        void main() {
          // (vS.y: the glow is thin air lit by the flame: with the lens inside it there is hardly any between; three torches 1 m off made a whole scene white. From 2.8 m it is whole;
          // a glow wider than that of a torch fades over its own size: that of a camp fire reaches 4.2 m, and 2 m off, before the faces round it, it lay over the whole night)
          vec4 mv = viewMatrix * vec4(at.xyz, 1.0); float d = length(mv.xyz); vS = vec2(0.0, smoothstep(max(0.3, 0.8 * (kind.y - 1.85)), max(2.8, kind.y), d)); vT = time * 6.0 + kind.z; vG = 1.0;
          if (position.z > 0.5) {
            float H = kind.w, W = H > 1.5 ? 0.27 : 0.17, a = 1.0 - smoothstep(${(STAND * 0.8).toFixed(1)}, ${STAND.toFixed(1)}, d);
            if (H <= 0.0 || a <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vQ = vec2(0.0); vK = vec4(0.0, 1.0, 0.0, 1.0); return; }
            float h = (position.y * 0.5 + 0.5) * H; mv = viewMatrix * vec4(at.x, at.y - H + h, at.z, 1.0); mv.x += position.x * W;
            vQ = vec2(position.x * W, h); vS = vec2(H, a); vK = vec4(0.0, 1.0, at.w, 1.0); gl_Position = projectionMatrix * mv; return;
          }
          float fl = 1.0 + 0.10 * sin(time * 9.1 + kind.z) + 0.07 * sin(time * 17.3 + kind.z * 2.3);
          // far off a flame keeps a size that can be seen: a point of light down the street
          float s = max(kind.y * (0.93 + 0.07 * fl), d * 0.012);
          mv.xyz *= 1.0 - min(0.55, d * 0.4) / max(d, 0.01);           // (a little towards the eye: the wall behind does not cut the glow)
          mv.xy += position.xy * s; vQ = position.xy * s; vK = vec4(kind.x, s, at.w * smoothstep(${SEEN.toFixed(1)}, ${(SEEN * 0.7).toFixed(1)}, d), fl);
          // how high over the ground, in heights of the flame: the glow has faded away where the picture of it meets the ground
          float H = max(abs(kind.w), 0.12); vG = 1.0 + dot(mv.xyz - (viewMatrix * vec4(at.xyz, 1.0)).xyz, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) / H;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float level; varying vec2 vQ; varying vec4 vK; varying float vT; varying vec2 vS; varying float vG;
        ${PH_SHADER}
        void main() {
          if (vS.x > 0.0) {
            // the stand: a broad foot, a turned pole with a knot, the clay bowl; lit by its own flame from above
            float k = vS.x > 1.5 ? 1.7 : 1.08, h = vQ.y / vS.x, x = abs(vQ.x) / k;
            float r = h < 0.09 ? mix(0.15, 0.045, h / 0.09) : h < 0.86 ? 0.021 + 0.012 * (1.0 - h) + 0.02 * exp(-pow((h - 0.66) * 34.0, 2.0)) + 0.012 * exp(-pow((h - 0.3) * 40.0, 2.0)) : h < 0.985 ? mix(0.03, 0.112, sqrt((h - 0.86) / 0.125)) : 0.0;
            float e = max(fwidth(x), 0.0005), a = (1.0 - smoothstep(r - e * 0.5, r + e * 0.5, x)) * min(1.0, r / e * 1.5) * vS.y; if (a <= 0.01) discard;
            float n = sqrt(max(0.0, 1.0 - min(1.0, x * x / max(r * r, 1e-5)))), far = (1.0 - h) * vS.x;
            vec3 col = vec3(0.24, 0.13, 0.065) * (vec3(0.035, 0.05, 0.085) * (0.4 + 0.6 * n) + vec3(0.42, 0.21, 0.08) * level * (0.35 + 0.65 * n) * (h > 0.86 ? 0.35 : 0.75 / (0.35 + far * far * 1.6)));
            gl_FragColor = vec4(col * a, a);
          } else {
            float r = length(vQ) / vK.y; if (r >= 1.0) discard;
            float g = 1.0 - r; vec3 c = vec3(1.0, 0.46, 0.14) * (0.16 * g * g + 0.42 * pow(g, 7.0)) * smoothstep(0.0, 0.95, vG) * vS.y;
            // the tongue: wide at the foot, drawn out to a point that leans in the air
            if (vK.x > 0.0) { vec2 p = vQ / vK.x; p.y = p.y / vK.w + 0.35; p.x += 0.10 * sin(vT) * max(p.y, 0.0);
              float w = 0.34 * sqrt(max(p.y + 0.28, 0.0)) * (1.0 - smoothstep(0.0, 1.25, p.y)); float e = 1.0 - smoothstep(w * 0.45, w, abs(p.x));
              c += mix(vec3(3.4, 1.9, 0.62), vec3(2.6, 0.85, 0.16), smoothstep(0.0, 0.9, p.y)) * e * step(-0.28, p.y) * step(p.y, 1.25); }
            gl_FragColor = vec4(c * vK.z * level, 0.0);
          }
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          // (before something bright the glow takes the place of as much of it as it adds: before a dark night nothing changes, and before a white wall two torches stay orange)
          if (vS.x <= 0.0) gl_FragColor.a = clamp(max(gl_FragColor.r, gl_FragColor.g), 0.0, 1.0);
        }`,
    });
    const o = new THREE.Mesh(q, m); o.name = 'night_flames'; o.frustumCulled = false; o.renderOrder = 6; o.visible = false; return o;
  }

  // ---------------------------------------------------------------- where the fires are
  // the sites of a tile, in cells of 48 m, made once: { x, y (tile metres), kind, on (which part of the evening it is lit), late (burns through the night) }
  tileSites(e) {
    const cells = new Map(), pl = e.place || {}, all = [];
    const free = (x, y, d) => { const i = Math.floor(x / CELL), j = Math.floor(y / CELL); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const s of cells.get(a + ',' + b) || []) if (Math.hypot(s.x - x, s.y - y) < d) return false; return true; };
    const put = (kind, x, y, z, gap) => { if (gap && !free(x, y, gap)) return; const k = Math.floor(x / CELL) + ',' + Math.floor(y / CELL), h = hash(x, y), s = { x, y, z, kind, on: h * 0.7, late: kind === 'gate' || kind === 'shrine' || kind === 'fire' || h < 0.5, ph: h * 40 }; let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push(s); all.push(s); };
    for (const b of pl.buildings || []) if (b.kind === 'gate' && b.pos) { const c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0); for (const v of [-9.5, 6.5]) for (const u of [-1, 1]) put('gate', b.pos[0] + u * 4.3 * c - v * s, b.pos[1] + u * 4.3 * s + v * c, null); }
      else if (b.kind === 'hut' && b.pos) put('door', b.pos[0] + 3 * Math.sin(b.rot || 0) + 0.9 * Math.cos(b.rot || 0), b.pos[1] - 3 * Math.cos(b.rot || 0) + 0.9 * Math.sin(b.rot || 0), b.z ?? null);
      else if (b.kind === 'palace' && b.pos) for (let i = 0; i < 8; i++) put('gate', b.pos[0] - 28 + i * 8, b.pos[1] - 34, null);
    const L = pl.life || [], near = (l, a, b) => { const s = Math.sin(l.rot || 0), c = Math.cos(l.rot || 0); return [l.pos[0] + a * c - b * s, l.pos[1] + a * s + b * c]; };
    for (const l of L) if (l.type === 'prop') {
      if (l.id === 'hearth') put('hearth', l.pos[0], l.pos[1], l.z, 9); else if (/^stall_/.test(l.id)) put('stall', ...near(l, 1.55, -0.95), l.z, 5); else if (l.id === 'shrine') put('shrine', ...near(l, 0.75, -0.6), l.z, 4);
    }
    for (const l of L) if (l.type === 'prop' && l.zone === 'house_front' && /^(water_pot|pot_stack|grain_basket|storage_jar)$/.test(l.id)) put('door', ...near(l, 0.62, 0.05), l.z, 11);
    for (const f of pl.townFires || []) put(f.kind, f.x, f.y, f.z, f.kind === 'door' ? 8 : 0);          // (the forges, kilns and altars of the town's districts, game/town_districts.js)
    for (const s of pl.dressSpots || []) if (s.kind === 'shrine' || s.kind === 'door') put('door', s.x, s.y, null, 9);
    return { cells, all };
  }
  // the same for a town or camp of the land (its layout: metres round its middle)
  townSites(pl) {
    const cells = new Map(), s = pl.s; let n = 0;
    const put = (kind, x, y) => { const k = Math.floor(x / CELL) + ',' + Math.floor(y / CELL), h = hash(x + 3, y), c = cells.get(k) || []; if (!cells.has(k)) cells.set(k, c); if (c.some((o) => Math.hypot(o.x - x, o.y - y) < 10)) return; c.push({ x, y, z: null, kind, on: h * 0.7, late: kind !== 'door' || h < 0.5, ph: h * 40 }); n++; };
    for (const it of (pl.lay && pl.lay.items) || []) {
      const ox = Math.sin(it.rot || 0), oy = -Math.cos(it.rot || 0), side = 0.24 * it.w;
      if (/^(flat|thatch|tall|round|leaf|tent|tentR)$/.test(it.k)) { if (hash(it.x, it.y + 5) < 0.6) put('door', it.x + ox * (it.d / 2 + 0.45) - oy * side, it.y + oy * (it.d / 2 + 0.45) + ox * side); } else if (it.k === 'fire' || it.k === 'altar') put('fire', it.x, it.y); else if (it.k === 'stall') put('stall', it.x + ox * 1.8, it.y + oy * 1.8); else if (it.k === 'guard') put('gate', it.x, it.y);      // (the gates' guard places: torches)
      else if (it.k === 'gatehouse') for (const u of [-1, 1]) { const a = u * (it.w / 2 - 3.6), b = it.d / 2 + 4.8; put('gate', it.x - oy * a + ox * b, it.y + ox * a + oy * b); }      // (and one on each side of the road before the gate)
    }
    // (the lamp stands and the forges of a square, and a lamp by its well, its terrace, its stage: land/town_life.js)
    for (const it of (pl.lay && pl.lay.extra) || []) if (it.k === 'forge') put('hearth', it.x, it.y); for (const q of (pl.lay && pl.lay.lights) || []) put(q.kind, q.x, q.y);
    return { cells, n, id: s.id };
  }
  // the sites near the hero with their places in the scene (heights looked up once, a few at a time)
  gather(p) {
    const out = this.near; out.length = 0; const W = this.world(), land = this.land && this.land();
    const take = (S, ox, oz, key) => {
      const x = p.x - ox, y = -(p.z - oz), r = Math.ceil(SEEN / CELL), ci = Math.floor(x / CELL), cj = Math.floor(y / CELL);
      for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (const s of S.cells.get(i + ',' + j) || []) { const d = Math.hypot(s.x - x, s.y - y); if (d < SEEN) out.push({ s, x: ox + s.x, z: oz - s.y, d, key }); }
    };
    const used = new Set();
    for (const [id, e] of W.tiles) { const k = 't' + id; used.add(k); let S = this.sites.get(k); if (!S || S.life !== (e.place && e.place.life)) { S = this.tileSites(e); S.life = e.place && e.place.life; this.sites.set(k, S); } take(S, e.group.position.x, e.group.position.z, k); }
    if (land && land.towns && land.towns.places) for (const [id, pl] of land.towns.places) { const k = 'l' + id; used.add(k); let S = this.sites.get(k); if (!S || S.lay !== pl.lay) { S = this.townSites(pl); S.lay = pl.lay; this.sites.set(k, S); } take(S, (pl.s.x - W.origin.x) * 1000, -(pl.s.y - W.origin.y) * 1000, k); }
    for (const k of this.sites.keys()) if (!used.has(k)) this.sites.delete(k);
    out.sort((a, b) => a.d - b.d); if (out.length > MAX - 24) out.length = MAX - 24;
  }
  // the ground under a site and whether something stands there already (a stand inside a wall is moved off or left out)
  settle(n) {
    const s = n.s, W = this.world(), v = _v.set(n.x, 0, n.z); s.ok = true;
    const g = W.heightAt(v, false); if (g === null || g === undefined) { s.gy = s.z ?? 0; s.ok = s.z !== null; return; }
    s.gy = g; if (!KIND[s.kind].stand) return;
    const over = (x, z) => { v.set(x, 0, z); const t = W.heightAt(v, true); return t !== null && t - g > 0.4; };
    if (over(n.x, n.z)) { s.ok = false; for (const [dx, dz] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]]) if (!over(n.x + dx, n.z + dz)) { s.x += dx; s.y -= dz; n.x += dx; n.z += dz; s.ok = true; break; } }
  }
  // how high a flame of the scene is over the ground (looked up again when it has moved)
  over(c, x, y, z) {
    const g = c.o.userData; if (!g.lampG || Math.hypot(g.lampG.x - x, g.lampG.z - z) > 1.5) g.lampG = { x, z, y: this.world().heightAt(_v.set(x, y, z), false) };
    return g.lampG.y === null || g.lampG.y === undefined ? 1.2 : THREE.MathUtils.clamp(y - g.lampG.y, 0.12, 3);
  }
  // the flames of people and things (burning.js) that are in the scene now
  scan() { this.live = burning(this.scene).map((x) => ({ o: x.o, k: KIND[x.kind] })); }

  // ---------------------------------------------------------------- the picture of the light
  add(A, x, y, z, r, p) {
    const [I, X, Z, H] = A, u = (x - L0.x) / SPAN * N + N / 2 - 0.5, v = (z - L0.y) / SPAN * N + N / 2 - 0.5, m = SPAN / N, R = r / m;
    const i0 = Math.max(1, Math.ceil(u - R)), i1 = Math.min(N - 2, Math.floor(u + R)), j0 = Math.max(1, Math.ceil(v - R)), j1 = Math.min(N - 2, Math.floor(v + R));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (u - i) * m, dz = (v - j) * m, d2 = dx * dx + dz * dz, q = 1 - d2 / (r * r); if (q <= 0) continue;
      const w = p * q * q / (1 + d2 * 0.16), k = j * N + i, l = w / Math.sqrt(d2 + 0.8); I[k] += w; X[k] += dx * l; Z[k] += dz * l; H[k] += (y - L1.x) * w;
    }
  }
  encode(A) {
    const [I, X, Z, H] = A;
    for (let k = 0, o = 0; k < N * N; k++, o += 4) {
      const w = I[k]; if (w <= 0) { if (px[o + 2]) { px[o] = px[o + 1] = px[o + 3] = 128; px[o + 2] = 0; } continue; }
      px[o] = 128 + 127 * X[k] / w; px[o + 1] = 128 + 127 * Z[k] / w; px[o + 2] = Math.min(255, 255 * Math.sqrt(Math.min(1, w))); px[o + 3] = Math.max(0, Math.min(255, 128 + 127 * H[k] / w / HY));
    }
    PIC.needsUpdate = true;
  }
  burns(s, level, late) { return s.ok && level > s.on * 0.8 && (!late || s.late); }

  // every frame.  p: the hero (scene), level: how much burns (looks.lampLevel), hour: the clock's
  update(dt, p, level, hour, night) {
    const t0 = performance.now(); this.t += dt; this.level = level; L1.y = night * FILL;
    if (level <= 0.001) { if (this.flames.visible || L0.w) { this.flames.visible = false; L0.w = 0; this.at = null; } this.ms = 0; return; }
    if (!this.flames.parent) this.scene.add(this.flames);
    const org = this.world().origin, late = hour >= 22.5 || hour < 4, F = this.flames.material.uniforms; F.time.value = this.t % 1000; F.level.value = Math.min(1, level * 1.6);
    L0.w = Math.min(1, level * 1.25) * 1.9 * (1 + 0.025 * Math.sin(this.t * 8.3) + 0.02 * Math.sin(this.t * 13.7));
    this.scanT -= dt; if (this.scanT <= 0) { this.scanT = 1.1; this.scan(); }
    // (a town of the land is made after the hero has come: how many there are, and the plan of the newest)
    const P = this.land && this.land(), pls = P && P.towns && P.towns.places, towns = pls ? pls.size : 0; let lay = null; if (towns) for (const q of pls.values()) lay = q.lay;
    const A = this.at, moved = !A || Math.hypot(A.x - p.x, A.z - p.z) > 6 || A.o !== org.x + ',' + org.y || A.tiles !== this.world().tiles.size || A.towns !== towns || A.lay !== lay || A.late !== late || Math.abs(A.level - level) > 0.02 || this.todo;
    let paint = false;
    if (moved && (!A || !this.todo || Math.hypot(A.x - p.x, A.z - p.z) > 6 || this.t > this.todoT)) {
      this.gather(p); L0.x = Math.round(p.x); L0.y = Math.round(p.z); L1.x = Math.round(p.y);
      let n = 0; this.todo = false; const most = A ? 6 : 400;
      for (const x of this.near) if (x.s.ok === undefined) { if (n++ >= most) { this.todo = true; break; } this.settle(x); }
      this.todoT = this.t + 0.12;
      for (const a of this.base) a.fill(0);
      for (const x of this.near) if (x.d < SPAN * 0.62 && this.burns(x.s, level, late)) { const K = KIND[x.s.kind]; this.add(this.base, x.x, x.s.gy + K.y + 0.15, x.z, K.r, K.p); }
      this.at = { x: p.x, z: p.z, o: org.x + ',' + org.y, tiles: this.world().tiles.size, towns, lay, late, level }; paint = true;
    }
    // what is carried, and the flames of the story: their places now
    const carried = this.live, a = this.fa.array, b = this.fb.array; let k = 0, any = 0;
    this.paintT -= dt; const now = paint || (carried.length && this.paintT <= 0);
    if (now) { this.paintT = 0.14; this.I.set(this.base[0]); this.X.set(this.base[1]); this.Z.set(this.base[2]); this.H.set(this.base[3]); }
    const lit = k;          // (from here on: the carried flames that glow, crowd() below)
    for (const c of carried) {
      if (!c.o.parent) continue; let on = true; for (let q = c.o; q; q = q.parent) if (!q.visible) { on = false; break; } if (!on) continue;
      const m = c.o.matrixWorld.elements, x = m[12], y = m[13], z = m[14], d = Math.hypot(x - p.x, z - p.z); if (d > 90) continue; any++;
      if (now && d < SPAN / 2) this.add([this.I, this.X, this.Z, this.H], x, y + 0.2, z, c.k.r, c.k.p);
      if (c.k.g && k < MAX) { const i = k++ * 4; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = 1; b[i] = 0; b[i + 1] = c.k.g; b[i + 2] = c.o.id % 40; b[i + 3] = -this.over(c, x, y, z); }
    }
    this.crowd(lit, k);
    if (now && (paint || any || this.hadAny)) { this.encode([this.I, this.X, this.Z, this.H]); this.hadAny = any > 0; }
    if (paint || k || this.hadK) {
      for (const x of this.near) { if (k >= MAX) break; if (!this.burns(x.s, level, late)) continue; const K = KIND[x.s.kind], i = k++ * 4; a[i] = x.x; a[i + 1] = x.s.gy + K.y; a[i + 2] = x.z; a[i + 3] = 1; b[i] = K.f; b[i + 1] = K.g; b[i + 2] = x.s.ph; b[i + 3] = K.stand ? K.y - 0.04 : -K.y; }
      this.flames.geometry.instanceCount = k; this.fa.needsUpdate = this.fb.needsUpdate = true; this.hadK = any > 0;
    }
    this.flames.visible = this.flames.geometry.instanceCount > 0; this.counts.lamps = k || this.flames.geometry.instanceCount; this.counts.live = any;
    this.ms = this.ms * 0.95 + (performance.now() - t0) * 0.05;
  }
  // Flames that stand close together share one glow: each adds its light to the air before it, and five torches round a bier
  // (the night watch, in the hall) made the wall behind them white.  Two side by side are still brighter than one
  crowd(from, to) {
    const a = this.fa.array, b = this.fb.array;
    for (let i = from; i < to; i++) {
      let n = 1; for (let j = from; j < to; j++) if (j !== i) { const d = Math.hypot(a[i * 4] - a[j * 4], a[i * 4 + 1] - a[j * 4 + 1], a[i * 4 + 2] - a[j * 4 + 2]), r = b[j * 4 + 1] * 1.6; if (d < r) n += 1 - d / r; }
      a[i * 4 + 3] = Math.pow(n, -0.8);
    }
  }
  // the fire that burns nearest to a place, within so many metres: { x, z, d } or null (face_light.js)
  fireNear(p, most) {
    let best = null; const take = (x, z) => { const d = Math.hypot(x - p.x, z - p.z); if (d > 0.7 && d < most && (!best || d < best.d)) best = { x, z, d }; }, late = !!(this.at && this.at.late);
    for (const x of this.near) if (this.burns(x.s, this.level, late)) take(x.x, x.z); for (const x of this.live) if (x.o.parent) { x.o.getWorldPosition(_v); take(_v.x, _v.z); }
    return best;
  }
  state() { return { ...this.counts, ms: +this.ms.toFixed(3), todo: !!this.todo }; }
}
const _v = new THREE.Vector3();
