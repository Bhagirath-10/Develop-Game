// The walls, roofs, beams, pots and cloth of a town: one draw on a phone, not one for each material.
//
// Before (31 Dec 2026): where four towns meet, at the palace gate, fifty draws were their houses alone.  All these materials have one shader already (world.js sameShader);
// they differ in their pictures, in how often those repeat, and in a colour, a roughness and a shine.  So the pictures lie one over the other in one block (a texture array: colours,
// bumps, and shade with roughness), each corner says of which material it is, and the rest is a short list for each town.
// The pieces of world.js chunkMesh stay what they are: how far each is drawn, which lies behind other houses (town_hidden.js), which gives way to an open place (land/land.js).  They
// only are not drawn themselves; the one mesh asks them, before each picture, which of its parts are to be seen.
import * as THREE from 'three';
import { RQ } from './quality.js';
import { memory } from './memory.js';
import { card } from './pictures.js';
import { drawPieces, inPlace, notDrawn } from './pieces.js';

const WALL = new Set(['brick', 'earthwork', 'lime', 'mud', 'ochre', 'pot', 'stone', 'thatch', 'tile', 'timber', 'cloth', 'gold', 'goods', 'cow']), FLAT = new Set(['road', 'yard', 'crop', 'street', 'sand']);          // (FLAT: what lies on the ground, pushed a little toward the eye, world.js: a second mesh of its own)
const LAYERS = 12, KINDS = 26, WAIT = 6;          // (LAYERS: brick, rampart, lime, mud, terracotta, stone, thatch, tiles, timber, road, yard, field; WAIT: pictures)
const SLOTS = ['map', 'normalMap', 'roughnessMap'];          // (the third one holds shade, roughness and shine: roughnessMap, metalnessMap and aoMap are the same picture)
export const townOne = { off: false, keep: false, all: new Set() };          // (off: the pieces are drawn as before, to compare; keep: what they need for that is not let go.  test_town_one.mjs)

// ------------------------------------------------------------ the block of pictures, one for all towns; let go with the last of them
let block = null, users = 0, line = Promise.resolve();
const uniforms = { tMap: { value: null }, tNormal: { value: null }, tOrm: { value: null } };
function make(side, relief) {
  const one = (n, colour) => { const t = new THREE.DataArrayTexture(null, n, n, LAYERS); t.source.dataReady = false; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = RQ.aniso; if (colour) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; card.renderer.initTexture(t); return t; };
  block = { of: [], T: [one(side, true), one(relief), one(relief)] }; [uniforms.tMap.value, uniforms.tNormal.value, uniforms.tOrm.value] = block.T;
}
function leave() { if (--users > 0 || !block) return; for (const P of block.of) if (P) for (const p of P) p.chip--; for (const t of block.T) t.dispose(); block = null; for (const u of Object.values(uniforms)) u.value = null; }
const sizeOf = (p) => (p.data ? Math.max(p.data.width, p.data.height) : 0);
const has = (m) => SLOTS.every((k) => m[k] && m[k].source && m[k].source.open) && m.aoMap && m.aoMap.source === m.roughnessMap.source && (!m.metalnessMap || m.metalnessMap.source === m.roughnessMap.source);
// the layers of these materials: what is not in the block yet is sent, a picture at a time.  -> the layer of each (-1: no room, or it cannot be had)
async function layersOf(mats, pause) {
  const out = [], fresh = [], pics = (m) => SLOTS.map((k) => m[k].source); if (!block && mats.length) { let a = 0, b = 0; for (const m of mats) { const [c, n, o] = pics(m); a = Math.max(a, sizeOf(c)); b = Math.max(b, sizeOf(n), sizeOf(o)); } make(Math.max(64, Math.min(a, memory.row.town)), Math.max(64, Math.min(b, memory.row.townRelief))); }
  for (const m of mats) { const P = pics(m); let i = block.of.findIndex((x) => x && x.every((p, k) => p === P[k])); if (i < 0 && block.of.length < LAYERS) { i = block.of.length; block.of.push(P); fresh.push([i, P]); } out.push(i); }
  mats.forEach((m, j) => { if (out[j] >= 0 && !fresh.some((x) => x[0] === out[j])) for (const p of pics(m)) if (p.data && !p.data.gone) p.sent(); });          // (unpacked for this town, and in the block already)
  if (!fresh.length) return out; const r = card.renderer, gl = r.getContext(), state = r.state;
  for (const [i, P] of fresh) for (let k = 0; k < 3; k++) {
    const p = P[k], t = block.T[k], n = t.image.width; let b = null; try { await p.open(); b = p.data; if (b.width !== n || b.height !== n) b = await createImageBitmap(b, { resizeWidth: n, resizeHeight: n, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { console.warn('town picture', String(e)); block.of[i] = null; out.forEach((x, j) => { if (x === i) out[j] = -1; }); break; }
    state.activeTexture(); state.bindTexture(gl.TEXTURE_2D_ARRAY, r.properties.get(t).__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); if (b !== p.data) b.close(); await pause();
  }
  // (what the block has need not be unpacked again for the next town, pictures.js picOf: 12 MB of them stayed in the page of a small phone)
  for (const [i, P] of fresh) if (block.of[i]) for (const p of P) { p.chip++; p.sent(); }
  for (const t of block.T) { state.activeTexture(); state.bindTexture(gl.TEXTURE_2D_ARRAY, r.properties.get(t).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); await pause(); }
  return out;
}

// ------------------------------------------------------------ the shader: the town's own (with all that phone.js does to it), only where its pictures and numbers come from is another
const whole = (s) => s.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (_, k) => whole(THREE.ShaderChunk[k]));
const put = (s, from, to, least = 1) => { const n = s.split(from).length - 1; if (n < least) throw new Error(`town_one: the shader has no ${from}`); return s.split(from).join(to); };
export function shaderOf(vertex, fragment) {
  let v = whole(put(vertex, '#include <color_vertex>', '#include <color_vertex>\nvColor = vec4( color.rgb * tTint[ tK ], 1.0 );')), f = whole(fragment);
  v = put(v, 'void main() {', `uniform vec4 tUv[ ${KINDS} ];\nuniform vec3 tTint[ ${KINDS} ];\nuniform vec4 tKind[ ${KINDS} ];\nflat varying vec4 vTown;\nvoid main() {\nint tK = int( color.a * 255.0 + 0.5 ); vTown = tKind[ tK ];`);
  v = put(v, 'vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;', 'vMapUv = uv * tUv[ tK ].xy + tUv[ tK ].zw;'); v = put(v, '( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy', 'vMapUv');
  // (the town has no normals, a zero one was made one metre long there: no number, and the sun's shadow of the hero and the trees ended where a paved street or a wall began)
  v = put(v, 'inverseTransformDirection( transformedNormal, viewMatrix )', 'vec3( 0.0 )', 0);
  // (vTown: the layer, or -1 for what has no picture; roughness, shine; the fine grit of a wall close by, 1 or 0)
  f = put(f, 'void main() {', `flat varying vec4 vTown;
uniform sampler2DArray tMap;
uniform sampler2DArray tNormal;
uniform sampler2DArray tOrm;
vec4 townPic( sampler2DArray t, float bias, vec4 plain ) { vec4 c = texture( t, vec3( vMapUv, max( vTown.x, 0.0 ) ), bias ); return vTown.x < 0.0 ? plain : c; }
void main() {`);
  f = put(f, 'texture2D( map, vMapUv, phHazeSharp.x )', 'townPic( tMap, phHazeSharp.x, vec4( 1.0 ) )', 0); f = put(f, 'texture2D( map, vMapUv )', 'townPic( tMap, 0.0, vec4( 1.0 ) )');
  f = put(f, 'texture2D( normalMap, vNormalMapUv )', 'townPic( tNormal, 0.0, vec4( 128.0, 128.0, 255.0, 255.0 ) / 255.0 )');
  f = put(f, 'float roughnessFactor = roughness;', 'vec4 townOrm = townPic( tOrm, 0.0, vec4( 1.0 ) ); float roughnessFactor = vTown.y;'); f = put(f, 'texture2D( roughnessMap, vRoughnessMapUv )', 'townOrm');
  f = put(f, 'float metalnessFactor = metalness;', 'float metalnessFactor = vTown.z;'); f = put(f, 'texture2D( metalnessMap, vMetalnessMapUv )', 'townOrm'); f = put(f, 'texture2D( aoMap, vAoMapUv )', 'townOrm');
  f = put(f, '( gr.a - 0.5 ) * 1.05', '( gr.a - 0.5 ) * 1.05 * vTown.w', 0);
  return [v, f];
}
function material(like, kinds) {
  const m = like.clone(); m.name = 'town_one'; m.defines = { ...like.defines }; m.color.setRGB(1, 1, 1); m.roughness = 1; m.metalness = 1;
  // (three.js asks for a place in a picture where a material has one: a point stands there, nothing reads it)
  const dot = card.dot || (card.dot = (() => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; t.dispose = () => {}; return t; })()); for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) m[k] = dot;
  const pad = (l, z) => [...l, ...Array.from({ length: KINDS - l.length }, () => z())];
  const own = { tUv: { value: pad(kinds.map((k) => k.uv), () => new THREE.Vector4()) }, tTint: { value: pad(kinds.map((k) => k.tint), () => new THREE.Vector3(1, 1, 1)) }, tKind: { value: pad(kinds.map((k) => k.kind), () => new THREE.Vector4()) } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, own, uniforms); [s.vertexShader, s.fragmentShader] = shaderOf(s.vertexShader, s.fragmentShader); }; m.customProgramCacheKey = () => 'town_one'; return m;
}

// ------------------------------------------------------------ a town
const bare = (n) => (n || '').replace(/\.\d+$/, ''), same = (a, b) => a.elements.every((x, i) => Math.abs(x - b.elements[i]) < 1e-6);
const fits = (c) => { const m = c.material, a = c.geometry.attributes; return c.isBatchedMesh && !c.userData.isGround && !c.userData.layer && m.isMeshStandardMaterial && (WALL.has(bare(m.name)) || FLAT.has(bare(m.name))) && !m.transparent && !m.alphaTest && !m.emissiveMap && !Object.hasOwn(m, 'onBeforeCompile') && a.color && a.color.itemSize === 4 && !a.normal && c.geometry.index; };
// may this material be asked for a picture of its own (world.js sameShader gives a white one to those that have none)
const plain = (m) => !m.map || !m.map.source.open;
// pieces: the drawn pieces of a town just loaded (world.js finishTile), before they are shown.  -> the one mesh, or null: they stay as they are
export async function joinTown(pieces, pause = () => null) {
  const r = card.renderer; if (!RQ.phone || !r || r.capabilities.isWebGL2 === false || r.capabilities.maxVertexUniforms < 224) return null;
  let list = pieces.filter((c) => fits(c) && (plain(c.material) || has(c.material))); if (!list.length) return null; const first = list[0], flat = (c) => FLAT.has(bare(c.material.name)); list = list.filter((c) => flat(c) === flat(first) && c.renderOrder === first.renderOrder && c.parent === first.parent && c.material.side === first.material.side && same(c.matrix.compose(c.position, c.quaternion, c.scale), first.matrix)).slice(0, KINDS); if (list.length < 2) return null;
  list.sort((a, b) => a.material.id - b.material.id);          // (three.js drew them in this order: where two faces lie in one plane, the later one is seen)
  users++; let one = null; try { const job = line.then(() => build(list, pause)); line = job.then(() => null, () => null); one = await job;          // (the line keeps no town: the last one built was held for good)
    } catch (e) { console.warn('town_one', e); } if (!one) leave(); return one;
}
async function build(list, pause) {
  const pics = list.filter((c) => !plain(c.material)), L = await layersOf(pics.map((c) => c.material), pause), layer = new Map(pics.map((c, i) => [c, L[i]])); list = list.filter((c) => !layer.has(c) || layer.get(c) >= 0); if (list.length < 2) return null;
  // the corners: they lie one after the other in the list of the town's walls already (world.js, the collider), and are read from there; else a list of their own
  const P = list.map((c) => c.geometry.attributes.position), buf = P[0].array.buffer; let lo = Infinity, hi = 0, pos;
  if (P.every((a) => !a.isInterleavedBufferAttribute && a.itemSize === 3 && a.array instanceof Float32Array && a.array.buffer === buf)) { for (const a of P) { lo = Math.min(lo, a.array.byteOffset); hi = Math.max(hi, a.array.byteOffset + a.count * 12); } if (hi - lo > P.reduce((s, a) => s + a.count, 0) * 12 * 1.3) lo = Infinity; }
  let nv = 0; const at = P.map((a) => { if (lo < Infinity) return (a.array.byteOffset - lo) / 12; const k = nv; nv += a.count; return k; });
  if (lo < Infinity) { nv = (hi - lo) / 12; pos = new Float32Array(buf, lo, nv * 3); } else { pos = new Float32Array(nv * 3); for (const [k, a] of P.entries()) { for (let i = 0; i < a.count; i++) { pos[(at[k] + i) * 3] = a.getX(i); pos[(at[k] + i) * 3 + 1] = a.getY(i); pos[(at[k] + i) * 3 + 2] = a.getZ(i); } await pause(); } }
  const C = new Uint8Array(nv * 4), U = new Uint16Array(nv * 2), kinds = [], ranges = [], bounds = [], parts = []; let ni = 0;
  for (const [k, c] of list.entries()) {
    const g = c.geometry, a = g.attributes.color, uv = g.attributes.uv, m = c.material, n = P[k].count, o = at[k], pic = layer.has(c) ? layer.get(c) : -1, raw = !a.isInterleavedBufferAttribute && a.array instanceof Uint8Array;
    for (let i = 0, j = o * 4; i < n; i++, j += 4) { if (raw) { C[j] = a.array[i * 4]; C[j + 1] = a.array[i * 4 + 1]; C[j + 2] = a.array[i * 4 + 2]; } else { C[j] = Math.round(a.getX(i) * 255); C[j + 1] = Math.round(a.getY(i) * 255); C[j + 2] = Math.round(a.getZ(i) * 255); } C[j + 3] = k; }
    await pause(); const to = new THREE.Vector4(1, 1, 0, 0);
    if (pic >= 0 && uv) {
      const t = m.map, q = new THREE.Vector4(t.repeat.x, t.repeat.y, t.offset.x, t.offset.y);
      if (!uv.isInterleavedBufferAttribute && uv.array instanceof Uint16Array && uv.normalized) { U.set(uv.array.subarray(0, n * 2), o * 2); to.copy(q); }
      else {
        // (the pots' places in their picture run on from pot to pot, up to 12 000 times round it: each thing is brought back by whole rounds to where the picture begins.
        // Some boxes have it a thousand times across one face, which looks like one even colour: MOST times are that too, and leave the others their fine steps)
        const X = new Float32Array(n), Y = new Float32Array(n), f = Int32Array.from({ length: n }, (_, i) => i), find = (i) => { while (f[i] !== i) i = f[i] = f[f[i]]; return i; }, ia = g.index.array, lx = new Float32Array(n).fill(Infinity), ly = new Float32Array(n).fill(Infinity), hx = new Float32Array(n).fill(-Infinity), hy = new Float32Array(n).fill(-Infinity), MOST = FLAT.has(bare(m.name)) ? Infinity : 128; for (let i = 0; i < n; i++) { X[i] = uv.getX(i); Y[i] = uv.getY(i); } await pause();
        const wild = (i) => { const [a, b, c] = [ia[i], ia[i + 1], ia[i + 2]]; return Math.max((Math.max(X[a], X[b], X[c]) - Math.min(X[a], X[b], X[c])) * q.x, (Math.max(Y[a], Y[b], Y[c]) - Math.min(Y[a], Y[b], Y[c])) * q.y) > MOST; }, good = new Uint8Array(n);
        for (const bad of [false, true]) for (let i = 0; i < ia.length; i += 3) { if (wild(i) !== bad) continue; const t = [ia[i], ia[i + 1], ia[i + 2]]; if (bad) { if (t.some((k) => good[k])) continue; } else for (const k of t) good[k] = 1; const r = find(t[0]); f[find(t[1])] = r; f[find(t[2])] = r; } await pause();
        for (let i = 0; i < n; i++) { const r = find(i); if (X[i] < lx[r]) lx[r] = X[i]; if (Y[i] < ly[r]) ly[r] = Y[i]; if (X[i] > hx[r]) hx[r] = X[i]; if (Y[i] > hy[r]) hy[r] = Y[i]; } await pause();
        let w = 1e-6, h = 1e-6; for (let i = 0; i < n; i++) { const r = find(i); const a = lx[r], b = ly[r]; X[i] = a - Math.floor(a * q.x) / q.x + (X[i] - a) * Math.min(1, MOST / q.x / (hx[r] - a || 1)); Y[i] = b - Math.floor(b * q.y) / q.y + (Y[i] - b) * Math.min(1, MOST / q.y / (hy[r] - b || 1)); w = Math.max(w, X[i]); h = Math.max(h, Y[i]); }
        for (let i = 0; i < n; i++) { U[(o + i) * 2] = Math.round(Math.max(0, X[i]) / w * 65535); U[(o + i) * 2 + 1] = Math.round(Math.max(0, Y[i]) / h * 65535); } to.set(w * q.x, h * q.y, q.z, q.w);
      }
    }
    kinds.push({ uv: to, tint: new THREE.Vector3(m.color.r, m.color.g, m.color.b), kind: new THREE.Vector4(pic, m.roughness, m.metalness, m.defines && m.defines.GRAIN ? 1 : 0) });
    parts.push({ c, at: ranges.length, from: ni, corner: o, version: g.index.version }); for (const x of c._drawRanges) ranges.push({ start: x.start + ni, count: x.count }); bounds.push(...c._bounds); ni += g.index.count; await pause();
  }
  const fill = () => { const I = new Uint32Array(ni); for (const p of parts) { const a = p.c.geometry.index.array; for (let i = 0; i < a.length; i++) I[p.from + i] = a[i] + p.corner; } return I; };
  const like = (list.find((c) => layer.has(c) && c.material.defines && c.material.defines.GRAIN) || list.find((c) => layer.has(c)) || list[0]).material, one = new THREE.BatchedMesh(ranges.length, 0, 0, material(like, kinds)), G = one.geometry, gone = function () { if (!townOne.keep) this.array = new this.array.constructor(0); };
  G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); G.setIndex(new THREE.BufferAttribute(new Uint32Array(0), 1)); G.index.count = ni; G.attributes.color.onUpload(gone); G.attributes.uv.onUpload(gone); G.index.onUpload(gone);
  one._geometryInitialized = true; one._geometryCount = ranges.length; one._drawRanges.push(...ranges); one._bounds.push(...bounds); inPlace(one, ranges.length);
  one.sortObjects = false; one.frustumCulled = false; one.raycast = () => {}; one.castShadow = false; one.receiveShadow = list[0].receiveShadow; one.name = FLAT.has(bare(list[0].material.name)) ? 'static_ground_one' : 'static_town_one'; one.renderOrder = list[0].renderOrder; one.position.copy(list[0].position); one.quaternion.copy(list[0].quaternion); one.scale.copy(list[0].scale);
  Object.assign(one.userData, { chunk: true, one: true, cast0: false, parts }); const draw = drawPieces(one, parts); let wait = 0, late = 0, sent = 0, first = true;          // (first: the list of triangles is put together in the moment it goes to the card, or a town that lies too far off to be drawn held it a second time)
  // (houses that give way to an open place, land.js clearTile: the triangles of a piece's own list are folded.  Followed when the work rests for a few pictures, or the whole list would be sent for each material)
  one.onBeforeRender = function (...a) {
    if (first) { first = false; for (const p of parts) p.version = p.c.geometry.index.version; G.index.array = fill(); }
    if (sent && ++sent > 3) { sent = 0; gone.call(G.index); } let other = false; for (const p of parts) { const v = p.c.geometry.index.version; if (v !== p.version) { p.version = v; other = true; } } if (other) { wait = WAIT; late = late || 1; } if (late) late++;
    if (late && (--wait < 0 || late > 40)) { late = 0; wait = 0; G.index.array = fill(); G.index.needsUpdate = true; sent = 1; }
    draw.apply(this, a);
  };
  const free = one.dispose; one.dispose = function () { if (!this.userData.over) { this.userData.over = true; townOne.all.delete(this); leave(); } return free.call(this); };
  for (const p of parts) { p.c.layers.mask = townOne.off ? 1 : 0; p.c.userData.one = one; p.c.userData.oneAt = p.at; p.c.userData.inJoined = p.c.material.userData.inOne = true; if (!townOne.keep) { notDrawn(p.c); for (const [k, a] of Object.entries(p.c.geometry.attributes)) if (k !== 'position') a.onCard = true; } }          // (onCard: they never go to the card, and are let go as if they were there: world.js onCardOnly)
  one.visible = !townOne.off; list[0].parent.add(one); townOne.all.add(one); return one;
}
// for the tests: the town drawn piece by piece as before (off), or as one
export function showParts(off) { townOne.off = off; for (const one of townOne.all) { one.visible = !off; for (const p of one.userData.parts) p.c.layers.mask = off ? 1 : 0; } }
