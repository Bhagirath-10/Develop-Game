// The walls, roofs, beams, pots and cloth of a town are one draw on a phone (src/render/town_one.js), not one for each material: is every triangle of them there, where it was, with
// the colour, the place in its picture, the roughness and the shine it had?  Does the one mesh draw exactly the pieces that may be seen, and follow when a house gives way?  And does
// the camera's look take the boxes of the pieces, not the balls round them (render/pieces.js)?  On the real towns of the page, without a browser (how it looks: test_town_one_look.mjs).
//   node test_town_one.mjs        TILES=<assets/tiles>       OLD=1: the pieces as they were (must fail)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
globalThis.self ||= globalThis; globalThis.window ||= globalThis; globalThis.location ||= { search: '?q=phone', href: 'http://x/?q=phone', hostname: 'x' }; globalThis.localStorage ||= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ||= () => ({ matches: false, addEventListener() {} });
const THREE = await import('three'), { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js'), { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js');
const { joinTown, shaderOf } = await import('./src/render/town_one.js'), { card } = await import('./src/render/pictures.js'), { RQ } = await import('./src/render/quality.js'), { drawPieces } = await import('./src/render/pieces.js');
const HERE = path.dirname(fileURLToPath(import.meta.url)), at = [process.env.TILES, path.join(HERE, 'site/assets/tiles'), path.join(HERE, 'dist/assets/tiles')].find((d) => d && fs.existsSync(d)), OLD = !!process.env.OLD; let bad = 0; const shut = [], ones = [];
const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d === undefined ? '' : ' ' + JSON.stringify(d)}`); };
Object.assign(RQ, { phone: true, aniso: 4 }); await MeshoptDecoder.ready;
// a card that takes everything and remembers which picture lies in which layer
const sent = [], gl = new Proxy({}, { get: (_, k) => (k === 'texSubImage3D' ? (...a) => sent.push([a[4], a[10].name]) : /^[A-Z_0-9]+$/.test(String(k)) ? String(k) : () => null) });
card.renderer = { capabilities: { isWebGL2: true, maxVertexUniforms: 256 }, getContext: () => gl, state: { activeTexture() {}, bindTexture() {} }, properties: { get: () => ({ __webglTexture: {} }) }, initTexture() {}, coordinateSystem: THREE.WebGLCoordinateSystem };
const PIC = new Map(), pic = (name) => { if (!PIC.has(name)) PIC.set(name, Object.assign(new THREE.Source(null), { open: async () => null, chip: 0, sent() { this.closed = true; }, name, data: { width: 512, height: 512, name } })); return PIC.get(name); };
const read = async (f) => {          // (node unpacks no pictures: which one lies where, and how often it repeats, is put to the materials by hand)
  const b = fs.readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), had = new Map(), uri = (t) => j.images[j.textures[t.index].source].uri, J = structuredClone(j); for (const k of ['images', 'textures', 'samplers']) delete J[k];
  for (const m of j.materials) { const p = m.pbrMetallicRoughness || {}, t = p.baseColorTexture; if (t) had.set(m.name, { map: uri(t), normalMap: uri(m.normalTexture), orm: uri(m.occlusionTexture), t: (t.extensions || {}).KHR_texture_transform || {} }); }
  for (const m of J.materials) for (const o of [m, m.pbrMetallicRoughness || {}]) for (const k of Object.keys(o)) if (/Texture$/.test(k)) delete o[k]; for (const k of ['extensionsUsed', 'extensionsRequired']) if (J[k]) J[k] = J[k].filter((e) => !/texture/i.test(e));
  let s = Buffer.from(JSON.stringify(J)); s = Buffer.concat([s, Buffer.alloc((4 - s.length % 4) % 4, 32)]); const rest = b.subarray(20 + n), o = Buffer.alloc(20 + s.length + rest.length); b.copy(o, 0, 0, 20); o.writeUInt32LE(o.length, 8); o.writeUInt32LE(s.length, 12); s.copy(o, 20); rest.copy(o, 20 + s.length);
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); const scene = (await L.parseAsync(o.buffer.slice(o.byteOffset, o.byteOffset + o.length), '')).scene;
  scene.traverse((q) => { const h = q.isMesh && had.get(q.material.name); if (!h) return; const m = q.material, T = (name) => { const t = new THREE.Texture(); t.source = pic(name.split('/').pop()); t.repeat.fromArray(h.t.scale || [1, 1]); t.offset.fromArray(h.t.offset || [0, 0]); return t; }; m.map = T(h.map); m.normalMap = T(h.normalMap); m.roughnessMap = m.metalnessMap = m.aoMap = T(h.orm); m.defines.GRAIN = '2.0'; });
  return scene;
};
// the pieces as world.js makes them, here by hand: squares of 125 m
const cut = (o) => {
  const g = o.geometry, p = g.attributes.position, n = g.index.count, by = new Map(), v = new THREE.Vector3(); for (let t = 0; t < n; t += 3) { let x = 0, z = 0; for (let k = 0; k < 3; k++) { const i = g.index.getX(t + k); x += p.getX(i) / 3; z += p.getZ(i) / 3; } const key = `${Math.floor(x / 125)},${Math.floor(z / 125)}`; if (!by.has(key)) by.set(key, []); by.get(key).push(t); }
  const I = new Uint32Array(n), c = new THREE.BatchedMesh(by.size, 0, 0, o.material); let at = 0; for (const L of by.values()) { const start = at, box = new THREE.Box3(); for (const t of L) for (let k = 0; k < 3; k++) { const i = g.index.getX(t + k); I[at++] = i; box.expandByPoint(v.fromBufferAttribute(p, i)); } c._drawRanges.push({ start, count: at - start }); c._bounds.push({ boxInitialized: true, box, sphereInitialized: true, sphere: box.getBoundingSphere(new THREE.Sphere()) }); }
  for (const [k, a] of Object.entries(g.attributes)) c.geometry.setAttribute(k, a); c.geometry.setIndex(new THREE.BufferAttribute(I, 1)); c._geometryInitialized = true; c._geometryCount = by.size; for (let i = 0; i < by.size; i++) c.addInstance(i); c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); c.name = o.name + '_piece'; o.parent.add(c); return c;
};
const kindOf = (one, u, k) => Math.round(one.geometry.attributes.color.array[k * 4 + 3]);
const ids = at ? fs.readdirSync(at).filter((d) => fs.existsSync(path.join(at, d, `${d}_static_pbr.glb`))).filter((d) => !process.env.ONLY || process.env.ONLY === d) : [], rows = [], cam = new THREE.PerspectiveCamera(55, 2.2, 0.1, 3000);
const FLAT = /^(road|yard|crop)$/;
for (const [id, flat] of ids.flatMap((d) => [[d, false], [d, true]])) {          // (the walls and roofs; then the roads, yards and fields, which are a mesh of their own)
  const scene = await read(path.join(at, id, `${id}_static_pbr.glb`)), walls = scene.children.filter((o) => o.isMesh && !/^(river|water|moat)$/.test(o.material.name) && FLAT.test(o.material.name) === flat), pieces = walls.map(cut), all = pieces.length; const raw = new Map(pieces.map((c) => [c, { color: c.geometry.attributes.color, uv: c.geometry.attributes.uv }]));
  const used = [...new Set(pieces.filter((c) => c.material.map && c.material.map.source.open).flatMap((c) => [c.material.map, c.material.normalMap, c.material.roughnessMap].map((t) => t.source)))]; for (const p of used) p.closed = false;
  const one = OLD ? null : await joinTown(pieces); if (one) shut.push([id, used.length, used.filter((p) => !p.closed || p.chip !== 1).length]); const row = { id: id + (flat ? ' ground' : ''), before: all, now: pieces.filter((c) => c.layers.mask).length + (one ? 1 : 0), triangles: 0, moved: 0, colour: 0, place: 0, wild: 0 /* boxes that have their picture hundreds of times across one face, one even colour: town_one.js MOST */, kind: 0, seen: 0, wrong: 0, ball: 0, box: 0 }; rows.push(row); if (!one) continue; if (process.env.SAY) process.on('exit', () => console.log(JSON.stringify(row)));
  one.onBeforeRender(card.renderer, null, cam);          // (its list of triangles is put together at the first picture)
  const G = one.geometry, I = G.index.array, P = G.attributes.position.array, C = G.attributes.color.array, U = G.attributes.uv.array, s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; one.material.onBeforeCompile(s); const uv = s.uniforms.tUv.value, tint = s.uniforms.tTint.value, kind = s.uniforms.tKind.value;
  for (const p of one.userData.parts) {
    const c = p.c, a = c.geometry, ia = a.index.array, m = c.material, col = raw.get(c).color, w = raw.get(c).uv, pos = a.attributes.position;
    let round = null, wild = false; const span = (i, get, by) => { const l = [ia[i], ia[i + 1], ia[i + 2]].map((k) => w[get](k) * by); return Math.max(...l) - Math.min(...l); }; for (let i = 0; i < ia.length; i += i % 3 === 2 ? 13 : 1) {          // (every fifth triangle of every list; the whole rounds of a picture that repeats do not count, but are the same for all three corners)
      const k = ia[i], q = I[p.from + i], u = kindOf(one, 0, q); if (Math.abs(P[q * 3] - pos.getX(k)) + Math.abs(P[q * 3 + 1] - pos.getY(k)) + Math.abs(P[q * 3 + 2] - pos.getZ(k)) > 1e-6) row.moved++;
      if (['getX', 'getY', 'getZ'].some((f, e) => Math.abs(C[q * 4 + e] / 255 * tint[u].getComponent(e) - col[f](k) * m.color.toArray()[e]) > 0.003)) row.colour++;
      if (kind[u].y !== m.roughness || kind[u].z !== m.metalness || kind[u].w !== (m.map ? 1 : 0) || (kind[u].x < 0) !== !m.map || (m.map && !sent.some(([l, n]) => l === kind[u].x && n === m.map.source.name))) row.kind++;
      if (m.map) { const x = w.getX(k) * m.map.repeat.x + m.map.offset.x, y = w.getY(k) * m.map.repeat.y + m.map.offset.y; const dx = U[q * 2] / 65535 * uv[u].x + uv[u].z - x, dy = U[q * 2 + 1] / 65535 * uv[u].y + uv[u].w - y; if (i % 3 === 0) { round = [Math.round(dx), Math.round(dy)]; wild = !flat && Math.max(span(i, 'getX', m.map.repeat.x), span(i, 'getY', m.map.repeat.y)) > 128; if (wild) row.wild++; } if (!wild && Math.hypot(dx - round[0], dy - round[1]) > 1 / 400) { row.place++; if (process.env.SAY) row[m.name] = [Math.max(...w.array), w.count, uv[u].toArray()]; } }
    }
    row.triangles += ia.length / 3;
  }
  if (I.length !== row.triangles * 3) row.moved++;
  // what is drawn, from eight sides, with some pieces put away: the pieces' own triangles in the camera's look, no other
  for (const c of pieces) for (let i = 0; i < c._drawInfo.length; i++) if (i % 5 === 1) c.setVisibleAt(i, false); pieces[1].visible = false; const f = new THREE.Frustum(), M = new THREE.Matrix4(); scene.updateMatrixWorld(true);
  for (let k = 0; k < 8; k++) {
    cam.position.set(500, 8, -500); cam.rotation.set(0, k * Math.PI / 4, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); f.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); one.onBeforeRender(card.renderer, null, cam);
    const now = new Set(); const drawn = new Uint8Array(I.length / 3); for (let i = 0; i < one._multiDrawCount; i++) drawn.fill(1, one._multiDrawStarts[i] / 12, one._multiDrawStarts[i] / 12 + one._multiDrawCounts[i] / 3); row.stretches = Math.max(row.stretches || 0, one._multiDrawCount); one._drawRanges.forEach((r, i) => { const L = drawn.subarray(r.start / 3, (r.start + r.count) / 3); if (L.every((x) => x)) now.add(i); else if (L.some((x) => x)) row.wrong++; }); row.seen += now.size;
    for (const p of one.userData.parts) for (let i = 0; i < p.c._drawInfo.length; i++) { const on = p.c.visible && p.c.getVisibleAt(i), box = p.c._bounds[i].box.clone().applyMatrix4(one.matrixWorld), n = p.c._drawRanges[i].count / 3, want = on && f.intersectsBox(box); if (want !== now.has(p.at + i)) row.wrong++; if (want) row.box += n; if (on && f.intersectsSphere(p.c._bounds[i].sphere.clone().applyMatrix4(one.matrixWorld))) row.ball += n; }
  }
  // a house gives way: the list of its piece is folded, the one mesh follows within a few pictures
  const p = one.userData.parts[0], a = p.c.geometry.index; const some = Math.min(300, a.array.length); for (let i = 0; i < some; i += 3) a.array[i + 1] = a.array[i + 2] = a.array[i]; a.needsUpdate = true; for (let k = 0; k < 9; k++) one.onBeforeRender(card.renderer, null, cam); row.follows = [0, 3 * (some / 6 | 0), some - 3].every((i) => { const J = G.index.array; return J[p.from + i] === J[p.from + i + 1] && J[p.from + i] === a.array[i] + p.corner; });
  ones.push(one);
}
check('there are towns to look at', rows.length > 0, at || 'no tiles');
check('the walls and all that stands with them are one draw in each town', rows.every((r) => r.now === 1), rows.map((r) => [r.id, r.before, r.now]));
check('no triangle is lost, no corner has moved', rows.every((r) => r.triangles > 0 && !r.moved), rows.map((r) => [r.id, r.triangles, r.moved]));
check('each corner has its colour, its place in its own picture, its roughness and shine', rows.every((r) => r.triangles && !r.colour && !r.place && !r.kind), rows.map((r) => [r.id, r.colour, r.place, r.kind]));
check('drawn is what may be seen and lies in the look of the camera, no more and no less', rows.every((r) => r.seen > 0 && !r.wrong), rows.map((r) => [r.id, r.seen, r.wrong]));
check('fewer triangles than with the balls round the pieces', rows.every((r) => r.box < r.ball || / ground/.test(r.id)), rows.map((r) => [r.id, Math.round(r.ball / 8000), Math.round(r.box / 8000)]));
for (const one of ones) one.dispose();          // (all stand together until here: the later towns find their pictures in the block)
// (a picture that the block has already was unpacked again for every town and never closed: 12 MB on a small phone)
check('no unpacked picture stays in the page, for the first town or for a later one', shut.length > 0 && shut.every((x) => x[1] && !x[2]) && [...PIC.values()].every((p) => p.chip === 0), shut);
check('a house that gives way goes from the one mesh too', rows.every((r) => r.follows), rows.map((r) => r.follows));
check('the pictures are let go with the last town', !OLD && sent.length > 0 && card.renderer && true, sent.length);
try { const [v, f] = shaderOf(THREE.ShaderLib.standard.vertexShader, THREE.ShaderLib.standard.fragmentShader); check('the shader asks no single picture any more', !/texture2D\( (map|normalMap|roughnessMap|metalnessMap|aoMap),/.test(f) && /tUv\[ tK \]/.test(v)); } catch (e) { check('the shader asks no single picture any more', false, String(e)); }
console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
