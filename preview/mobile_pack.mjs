// Phone pack: makes a smaller copy of the built page (preview/site) for the Android app (android/, android.yml).
// The desktop page keeps the full models; only the APK gets this copy.
//
//   node mobile_pack.mjs <site> <out> [--report pack_report.json]
//   e.g. node mobile_pack.mjs site /tmp/site_phone            (then serve it: SITE_DIR=/tmp/site_phone node serve.mjs)
//
// What it does:
//   - characters (chars/*/*.glb): meshes simplified to a phone budget (about 32k triangles a person, 20k an ordinary one; the skin mesh,
//     i.e. face and hands, kept finer than the clothes; hair cards, brows, lashes and eyes kept), animation keys that
//     change nothing dropped, textures WebP at most 1024 px (cut-out hair textures 512 px);
//   - animals, props: textures WebP at 512 px; nothing simplified (the props are also the camera's blockers);
//   - every .glb: EXT_meshopt_compression (vertex order for compression, UVs, colours and skin weights quantized,
//     normals and animation keys packed by meshopt filters). POSITION stays float32; the tiles (ground and town), which
//     the game reads heights, colliders and the ground grid from, keep every vertex bit for bit (no simplification, no
//     quantization); people, animals, props and tree models get positions on a 0.06 mm grid (packs better);
//   - every node, mesh, material, skin and animation name, the hierarchy, the node transforms and the extras stay as
//     they were (people.js finds bones, sockets and parts by name): the pack compares them before and after, and again
//     after reading the written file back, for every file, and stops if one differs;
//   - JSON minified, JPEG and PNG re-compressed (same file names and sizes, kept only when clearly smaller);
//   - left out: files the page never loads (sourcemaps, character portraits, the tile review renders, the plain
//     tile mesh <id>_static.glb when the tile has <id>_static_pbr.glb); the manifest loses the matching keys.
// The page needs the meshopt decoder on its GLTFLoaders (src/gltf.js); WebP is native in Android's WebView.
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO, Primitive, PropertyType, Accessor, Texture } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization, KHRTextureTransform } from '@gltf-transform/extensions';
import { reorder, quantize, resample, prune, compactPrimitive } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

// ---------------------------------------------------------------- settings
const CHAR_TRIANGLES = 32000;     // a person on the phone (all meshes); the desktop .glb has about 200k
const SKIN_ERROR = 0.0008;        // metres: the skin mesh (face, hands, feet) moves at most 0.8 mm
// the ordinary people (game/characters/bodies.json: crowds, seen by the dozen and seldom close up)
const BODY_TRIANGLES = 20000, BODY_CUTOUT = 256;
const CLOTHES_MIN = 10000;        // the clothes and the rest keep at least this many triangles
const SIMPLIFY_MAX_ERROR = 0.005; // metres: clothes never move more than 5 mm, even if that is over the budget
const TIGHT = /^(choli|blouse|sash|strap|belt|leather|bracer|bangle|armlet|necklace|mala|circlet|gold|silver|steel)/i;
const TIGHT_DETAIL = 0.5;         // close-fitting parts (blouse, straps, jewellery) at half the clothes' error
const STRAND_TOL = 0.002;         // metres: a hair / beard strand keeps the rings a straight piece would miss by more
const STRAND_TRIS = 12000;        // a strand mesh (long beard, moustache, long hair) keeps at most about this many triangles
const SIMPLIFY_MIN_TRIS = 400;    // smaller meshes (arrows, quiver parts) stay as they are
const SIMPLIFY_FLOOR_TRIS = 300, SIMPLIFY_FLOOR_RATIO = 0.06, SIMPLIFY_FLOOR_CAP = 3000;   // a simplified mesh keeps at least this much
const TEX = { char: 1024, animal: 512, prop: 512 };   // largest texture side (px) in the phone pack
const TEX_BIG = /\/elephant[^/]*\.glb$/;             // a beast that fills the screen: 1024
const TEX_CUTOUT = 512;           // hair cards, brows, lashes (textures with alpha on cut-out / blended materials)
const WEBP_QUALITY = 82, WEBP_ALPHA_QUALITY = 70;
const SNAP_POSITIONS = new Set(['char', 'animal', 'prop', 'tree']);
const UV_RANGE_MAX = 128;         // tile UVs (repeats) up to this range are stored as 16 bit with KHR_texture_transform
const JPEG_QUALITY = 82;

// ---------------------------------------------------------------- arguments
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const reportPath = opt('--report');
const [SRC, OUT] = argv.map((p) => p && path.resolve(p));
if (!SRC || !OUT) { console.error('usage: node mobile_pack.mjs <site> <out> [--report file.json]'); process.exit(2); }
if (!fs.existsSync(path.join(SRC, 'assets/manifest.json'))) { console.error(`${SRC}: no assets/manifest.json (not a built page)`); process.exit(2); }
if (OUT === SRC || OUT.startsWith(SRC + path.sep)) { console.error('the output must be outside the page folder'); process.exit(2); }
const isPack = (dir) => { try { return !!JSON.parse(fs.readFileSync(path.join(dir, 'assets/manifest.json'), 'utf8')).phone_pack; } catch { return false; } };
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length && !isPack(OUT)) {
  console.error(`${OUT} is not empty and was not made by this script: not touching it`); process.exit(2);
}
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});
io.setLogger({ debug() {}, info() {}, warn() {}, error: console.error });

// ---------------------------------------------------------------- what the page loads
const manifest = JSON.parse(fs.readFileSync(path.join(SRC, 'assets/manifest.json'), 'utf8'));
const drop = new Map();           // relative path -> why it is left out
const unusedStatic = new Set(manifest.tiles.filter((t) => t.static_pbr && t.static).map((t) => 'assets/' + t.static));
function dropReason(rel) {
  if (rel.endsWith('.map')) return 'sourcemap';
  if (/^assets\/chars\/[^/]+\/[^/]+_portrait\.jpg$/.test(rel)) return 'character portrait (the page shows none)';
  if (/^assets\/tiles\/[^/]+\/[^/]+_(view|map)\.jpg$/.test(rel)) return 'tile review render (not loaded: the map is painted in the page)';
  if (unusedStatic.has(rel)) return 'plain tile mesh (the page loads <id>_static_pbr.glb)';
  return null;
}

function walk(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(dir)) {
    const abs = path.join(dir, e), r = rel ? `${rel}/${e}` : e;
    const st = fs.statSync(abs);           // follows links (site/assets may be a link to the built models)
    if (st.isDirectory()) out.push(...walk(abs, r)); else out.push(r);
  }
  return out;
}

// ---------------------------------------------------------------- glb
const TRIANGLES = Primitive.Mode.TRIANGLES;
function triCount(doc) {
  let n = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    if (p.getMode() !== TRIANGLES) continue;
    n += (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3;
  }
  return n;
}

// names and structure the page depends on: must be the same after packing
function signature(doc) {
  const r = doc.getRoot();
  return ({
    scenes: r.listScenes().map((s) => [s.getName(), s.getExtras(), s.listChildren().map((n) => n.getName())]),
    nodes: r.listNodes().map((n) => [n.getName(), n.getMesh() ? n.getMesh().getName() : null, n.getSkin() ? 1 : 0,
      n.listChildren().map((c) => c.getName()), n.getTranslation(), n.getRotation(), n.getScale(), n.getExtras()]),
    meshes: r.listMeshes().map((m) => [m.getName(), m.listPrimitives().map((p) => (p.getMaterial() ? p.getMaterial().getName() : null))]),
    skins: r.listSkins().map((s) => [s.getName(), s.listJoints().map((j) => j.getName()), s.getSkeleton() ? s.getSkeleton().getName() : null]),
    animations: r.listAnimations().map((a) => [a.getName(), a.listChannels().map((c) => `${c.getTargetNode() ? c.getTargetNode().getName() : ''}.${c.getTargetPath()}`)]),
  });
}

// Simplify a character to about `budget` triangles. The skin mesh (face, hands, feet) on a fixed small error
// (SKIN_ERROR); the clothes and the rest on one error limit (metres, ErrorAbsolute) found by bisection, so the dense cloth
// gives up most and small parts little (close-fitting ones at half the error). Hair cards, lashes and brows (alpha
// cut-outs), the eyes and small parts are kept; hair and beard strands are thinned on their own (thinStrands). The
// simplifier only removes vertices, never moves them, so skin weights, UV seams and borders stay valid.
function simplifyCharacter(doc, budget) {
  const items = []; let fixed = 0;
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    if (prim.getMode() !== TRIANGLES || !prim.getIndices()) { fixed += triCount1(prim); continue; }
    const tris = prim.getIndices().getCount() / 3;
    const mat = prim.getMaterial(); const mname = mat ? mat.getName() : '';
    if (tris < SIMPLIFY_MIN_TRIS || (mat && mat.getAlphaMode() !== 'OPAQUE') || /high-poly|cornea|eye/i.test(mname)) { fixed += tris; continue; }
    if (!(prim.getAttribute('POSITION').getArray() instanceof Float32Array)) { fixed += tris; continue; }
    const strands = thinStrands(doc, prim);
    if (strands) { fixed += strands.tris; continue; }
    const pos = prim.getAttribute('POSITION').getArray();
    // no mesh goes below its floor (a part seen up close, such as the bow, keeps its shape)
    const floor = Math.min(tris, Math.max(SIMPLIFY_FLOOR_TRIS, Math.min(SIMPLIFY_FLOOR_CAP, Math.round(tris * SIMPLIFY_FLOOR_RATIO))));
    const skin = /^human\.body/i.test(mname);
    items.push({ prim, tris, floor, skin, w: TIGHT.test(mname) ? TIGHT_DETAIL : 1, pos, idx: new Uint32Array(prim.getIndices().getArray()) });
  }
  // the skin mesh (face, hands, feet) on its own small error limit; it is under all the clothes, which must not get
  // so coarse that it shows through: the clothes share what is left of the budget, but never less than CLOTHES_MIN
  const simp = (it, e) => MeshoptSimplifier.simplify(it.idx, it.pos, 3, it.floor * 3, e, ['ErrorAbsolute'])[0];
  const body = items.filter((it) => it.skin), cloth = items.filter((it) => !it.skin);
  const bodyRes = body.map((it) => simp(it, SKIN_ERROR));
  const bodyTris = bodyRes.reduce((s, a) => s + a.length / 3, 0);
  const left = Math.max(CLOTHES_MIN, budget - fixed - bodyTris);
  const run = (e) => cloth.map((it) => simp(it, e * it.w));
  const total = (res) => res.reduce((s, a) => s + a.length / 3, 0);
  let hi = 0, best = cloth.map((it) => it.idx);
  if (total(best) > left) {
    let lo = 1e-6; hi = SIMPLIFY_MAX_ERROR; best = run(hi);
    for (let k = 0; k < 24; k++) {
      const mid = Math.sqrt(lo * hi), res = run(mid);
      if (total(res) > left) lo = mid; else { hi = mid; best = res; }
    }
  }
  const done = new Map([...body.map((it, i) => [it, bodyRes[i]]), ...cloth.map((it, i) => [it, best[i]])]);
  items.forEach((it) => {
    if (done.get(it) === it.idx) return;
    const src = it.prim.getIndices();
    const dst = doc.createAccessor().setType('SCALAR').setArray(done.get(it)).setBuffer(src.getBuffer());
    it.prim.setIndices(dst);
    if (!src.listParents().some((p) => p !== doc.getRoot())) src.dispose();
    compactPrimitive(it.prim);
  });
  return hi;
}
// Hair and beard strands (beard_long, moustache, hair_long) are thin tubes: rings of 4 corners, about 8 rings a strand,
// every quad with its own corners (flat normals). Simplifying them as a mesh removes whole strands (a tube is narrower
// than the error), which makes a beard sparse. Instead each strand keeps its tube and loses rings: only the rings a
// straight line between kept rings cannot follow within STRAND_TOL stay. Normals become the tube's own (out from the
// ring's centre). Where that is still more than
// STRAND_TRIS triangles, every so many strands are left out and the others made thicker to cover about the same.
// Returns null (nothing changed) for meshes that are not loose tubes.
function thinStrands(doc, prim) {
  const idx = prim.getIndices().getArray(), pos = prim.getAttribute('POSITION').getArray(), n = pos.length / 3;
  const tris = idx.length / 3;
  for (const a of [prim.getIndices(), prim.getAttribute('POSITION'), prim.getAttribute('NORMAL')]) if (a && a.listParents().filter((x) => x !== doc.getRoot()).length > 1) return null;
  // loose pieces: at least one per four triangles
  const uf = (size) => { const p = new Int32Array(size).map((_, i) => i); const f = (x) => { while (p[x] !== x) x = p[x] = p[p[x]]; return x; }; return { f, u: (a, b) => { p[f(a)] = f(b); } }; };
  { const { f, u } = uf(n); for (let t = 0; t < idx.length; t += 3) { u(idx[t], idx[t + 1]); u(idx[t + 1], idx[t + 2]); }
    let parts = 0; for (let i = 0; i < n; i++) if (f(i) === i) parts++;
    if (parts < tris / 4) return null; }
  // weld corners at the same place with the same skin
  const j = prim.getAttribute('JOINTS_0'), w = prim.getAttribute('WEIGHTS_0');
  const ja = j && j.getArray(), wa = w && w.getArray(), js = j ? j.getElementSize() : 0, ws = w ? w.getElementSize() : 0;
  const key = (i) => `${pos[i * 3]},${pos[i * 3 + 1]},${pos[i * 3 + 2]}|${ja ? Array.from(ja.subarray(i * js, i * js + js)) : ''}|${wa ? Array.from(wa.subarray(i * ws, i * ws + ws)) : ''}`;
  const first = new Map(), rep = new Uint32Array(n);
  for (let i = 0; i < n; i++) { const k = key(i); if (!first.has(k)) first.set(k, i); rep[i] = first.get(k); }
  const T = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) T[i] = rep[idx[i]];
  // edges (welded): neighbours and how many triangles use each edge
  const nb = new Map(), ecount = new Map();
  const ek = (a, b) => (a < b ? a * 4294967296 + b : b * 4294967296 + a);
  const link = (a, b) => { if (!nb.has(a)) nb.set(a, new Set()); nb.get(a).add(b); };
  for (let t = 0; t < T.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = T[t + e], b = T[t + (e + 1) % 3]; if (a === b) continue;
    link(a, b); link(b, a); ecount.set(ek(a, b), (ecount.get(ek(a, b)) || 0) + 1);
  }
  // strands = welded components
  const { f, u } = uf(n);
  for (let t = 0; t < T.length; t += 3) { u(T[t], T[t + 1]); u(T[t + 1], T[t + 2]); }
  const comps = new Map();
  for (const v of nb.keys()) { const r = f(v); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(v); }
  const target = new Uint32Array(n).map((_, i) => i);   // where each welded vertex goes
  const nrm = prim.getAttribute('NORMAL'); const na = nrm && nrm.getArray();
  const P = (v) => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]];
  let strands = 0, kept = 0; const list = [];
  for (const verts of comps.values()) {
    // boundary: edges used by one triangle; must be two loops (the open ends of the tube)
    const bset = new Set();
    for (const a of verts) for (const b of nb.get(a)) if (ecount.get(ek(a, b)) === 1) bset.add(a);
    const loops = []; const seen = new Set();
    for (const s of bset) {
      if (seen.has(s)) continue; const loop = []; const st = [s]; seen.add(s);
      while (st.length) { const a = st.pop(); loop.push(a); for (const b of nb.get(a)) if (bset.has(b) && !seen.has(b) && ecount.get(ek(a, b)) === 1) { seen.add(b); st.push(b); } }
      loops.push(loop);
    }
    if (loops.length !== 2 || loops[0].length !== loops[1].length || loops[0].length < 3) continue;
    const m = loops[0].length;
    // rings: edge distance from the first end
    const dist = new Map(loops[0].map((v) => [v, 0])); let q = loops[0].slice();
    while (q.length) { const nq = []; for (const a of q) for (const b of nb.get(a)) if (!dist.has(b)) { dist.set(b, dist.get(a) + 1); nq.push(b); } q = nq; }
    const R = Math.max(...dist.values()) + 1;
    const rings = Array.from({ length: R }, () => []);
    for (const v of verts) rings[dist.get(v)].push(v);
    if (R < 3 || rings.some((r) => r.length !== m) || !loops[1].every((v) => dist.get(v) === R - 1)) continue;
    const cen = rings.map((r) => r.map(P).reduce((s, p) => [s[0] + p[0] / m, s[1] + p[1] / m, s[2] + p[2] / m], [0, 0, 0]));
    // fewest segments whose straight pieces stay within STRAND_TOL of every ring centre
    let K = null;
    for (let S = 1; S < R; S++) {
      const ks = Array.from({ length: S + 1 }, (_, i) => Math.round((i * (R - 1)) / S));
      let ok = true;
      for (let i = 0; i < S && ok; i++) {
        const a = ks[i], b = ks[i + 1];
        for (let r = a + 1; r < b && ok; r++) {
          const t = (r - a) / (b - a); const c = cen[a].map((x, k) => x + (cen[b][k] - x) * t);
          if (Math.hypot(c[0] - cen[r][0], c[1] - cen[r][1], c[2] - cen[r][2]) > STRAND_TOL) ok = false;
        }
      }
      if (ok) { K = ks; break; }
    }
    if (!K) K = Array.from({ length: R }, (_, i) => i);
    list.push({ root: f(verts[0]), verts, rings, dist, cen, K, m, R });
  }
  // fewer strands where they are still too many triangles; the ones kept get thicker
  const triOf = (s) => 2 * s.m * (s.K.length - 1);
  const all = list.reduce((a, s) => a + triOf(s), 0);
  const frac = Math.min(1, STRAND_TRIS / all), grow = Math.min(2, 1 / Math.sqrt(frac));
  const dropped = new Set();
  list.forEach((s, i) => { if (Math.floor((i + 1) * frac) === Math.floor(i * frac)) dropped.add(s.root); });
  for (const { root, verts, rings, dist, cen, K, R } of list) {
    if (dropped.has(root)) continue;
    const keep = new Set(K);
    // each vertex of a dropped ring goes along its side (the nearest neighbour in the next ring) to the next kept ring
    const next = (v) => { const r = dist.get(v); let best = -1, bd = Infinity; const p = P(v);
      for (const b of nb.get(v)) if (dist.get(b) === r + 1) { const o = P(b); const d = Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]); if (d < bd) { bd = d; best = b; } }
      return best; };
    let bad = false;
    for (let r = R - 2; r >= 1 && !bad; r--) {
      if (keep.has(r)) continue;
      for (const v of rings[r]) { const nx = next(v); if (nx < 0) { bad = true; break; } target[v] = target[nx]; }
    }
    if (bad) { for (const v of verts) target[v] = v; continue; }
    // the tube's own normals
    for (const r of K) for (const v of rings[r]) {
      const p = P(v); const d = [p[0] - cen[r][0], p[1] - cen[r][1], p[2] - cen[r][2]]; const l = Math.hypot(...d) || 1;
      if (na) { na[v * 3] = d[0] / l; na[v * 3 + 1] = d[1] / l; na[v * 3 + 2] = d[2] / l; }
      for (let k = 0; k < 3; k++) pos[v * 3 + k] = cen[r][k] + d[k] * grow;
    }
    strands++; kept += K.length;
  }
  if (!strands) return null;
  const out = [];
  for (let t = 0; t < T.length; t += 3) {
    if (dropped.has(f(T[t]))) continue;
    const a = target[T[t]], b = target[T[t + 1]], c = target[T[t + 2]];
    if (a !== b && b !== c && a !== c) out.push(a, b, c);
  }
  if (na) nrm.setArray(na);
  prim.getAttribute('POSITION').setArray(pos);
  const src = prim.getIndices();
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(out)).setBuffer(src.getBuffer()));
  if (!src.listParents().some((p) => p !== doc.getRoot())) src.dispose();
  compactPrimitive(prim);
  return { strands, rings: kept / strands, tris: out.length / 3, frac, grow };
}
function triCount1(p) { return p.getMode() === TRIANGLES ? (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3 : 0; }

// Textures to WebP (EXT_texture_webp), at most `max` px; textures with alpha on cut-out or blended materials (hair, brows,
// lashes) at most TEX_CUTOUT px with lossy alpha; alpha dropped where no material uses it.
async function webpTextures(doc, max, cut = TEX_CUTOUT) {
  const root = doc.getRoot();
  const cutout = new Set();
  for (const m of root.listMaterials()) if (m.getAlphaMode() !== 'OPAQUE' && m.getBaseColorTexture()) cutout.add(m.getBaseColorTexture());
  let n = 0;
  for (const t of root.listTextures()) {
    const img = t.getImage(); if (!img || t.getName().startsWith('__external_')) continue;
    const meta = await sharp(img).metadata();
    const alpha = cutout.has(t) && meta.hasAlpha;
    const side = alpha ? Math.min(max, cut) : max;
    let p = sharp(img);
    if (Math.max(meta.width, meta.height) > side) p = p.resize({ width: side, height: side, fit: 'inside' });
    if (meta.hasAlpha && !alpha) p = p.removeAlpha();
    const out = await p.webp({ quality: WEBP_QUALITY, alphaQuality: WEBP_ALPHA_QUALITY, effort: 5 }).toBuffer();
    t.setImage(new Uint8Array(out)).setMimeType('image/webp');
    if (t.getURI()) t.setURI(t.getURI().replace(/\.\w+$/, '.webp'));
    n++;
  }
  if (n) doc.createExtension(EXTTextureWebP).setRequired(true);
}

// TEXCOORD on primitives whose material has no texture at all: nothing reads it (the water and the town's flat-coloured
// parts get their own materials in world.js, which use the position; the tree models keep theirs, see below)
function hasTexture(doc, mat) {
  const g = doc.getGraph();
  const own = (p) => g.listChildEdges(p).some((e) => e.getChild() instanceof Texture);
  return own(mat) || mat.listExtensions().some(own) || g.listChildEdges(mat).some((e) => e.getChild().propertyType === PropertyType.TEXTURE_INFO && own(e.getChild()));
}
function dropUnusedUVs(doc) {
  const root = doc.getRoot();
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    const mat = p.getMaterial();
    if (!mat || hasTexture(doc, mat)) continue;
    for (const s of p.listSemantics()) if (/^TEXCOORD_\d+$/.test(s)) { const a = p.getAttribute(s); p.setAttribute(s, null); if (!a.listParents().some((x) => x !== root)) a.dispose(); }
  }
}

// Repeating UVs (the town's walls and roofs: 0..100 repeats) as normalized 16-bit numbers, with the offset and scale
// moved to the material's textures (KHR_texture_transform), as the plain quantize() does only for UVs in 0..1.
function quantizeRepeatUVs(doc) {
  const root = doc.getRoot();
  const byMat = new Map();
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    const uv = p.getAttribute('TEXCOORD_0'); const mat = p.getMaterial();
    if (!uv || !mat || uv.getComponentType() !== Accessor.ComponentType.FLOAT) continue;
    if (!byMat.has(mat)) byMat.set(mat, []);
    byMat.get(mat).push(p);
  }
  let tt = null;
  for (const [mat, prims] of byMat) {
    const infos = [mat.getBaseColorTextureInfo(), mat.getNormalTextureInfo(), mat.getMetallicRoughnessTextureInfo(), mat.getOcclusionTextureInfo(), mat.getEmissiveTextureInfo()]
      .filter((i, k) => i && [mat.getBaseColorTexture(), mat.getNormalTexture(), mat.getMetallicRoughnessTexture(), mat.getOcclusionTexture(), mat.getEmissiveTexture()][k]);
    if (!infos.length || mat.listExtensions().length) continue;
    if (infos.some((i) => i.getTexCoord() !== 0 || i.getExtension('KHR_texture_transform'))) continue;
    // every UV accessor only used here, every user of the material in this list
    if (mat.listParents().some((x) => x instanceof Primitive && !prims.includes(x))) continue;
    if (prims.some((p) => p.getAttribute('TEXCOORD_0').listParents().some((x) => x !== root && x !== p))) continue;
    const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
    for (const p of prims) { const a = p.getAttribute('TEXCOORD_0'); const mn = a.getMin([]), mx = a.getMax([]); for (const k of [0, 1]) { lo[k] = Math.min(lo[k], mn[k]); hi[k] = Math.max(hi[k], mx[k]); } }
    if (lo[0] >= 0 && lo[1] >= 0 && hi[0] <= 1 && hi[1] <= 1) continue;          // quantize() does these
    const span = [hi[0] - lo[0] || 1, hi[1] - lo[1] || 1];
    if (Math.max(...span) > UV_RANGE_MAX) continue;
    for (const p of prims) {
      const a = p.getAttribute('TEXCOORD_0'), src = a.getArray(), dst = new Uint16Array(src.length);
      for (let i = 0; i < src.length; i++) dst[i] = Math.round(((src[i] - lo[i & 1]) / span[i & 1]) * 65535);
      a.setArray(dst).setNormalized(true);
    }
    tt = tt || doc.createExtension(KHRTextureTransform).setRequired(true);
    for (const i of infos) i.setExtension('KHR_texture_transform', tt.createTransform().setOffset(lo).setScale(span));
  }
}

const PLACEHOLDER = await sharp({ create: { width: 1, height: 1, channels: 3, background: '#808080' } }).png().toBuffer();

async function packGlb(src, dst, kind) {
  const body = kind === 'char' && /^(b|town)_/.test(path.basename(src));
  const doc = await io.read(src);
  const root = doc.getRoot();
  const sig0 = signature(doc), tris0 = triCount(doc);
  // textures in other files (the tiles share tiles/textures/*.jpg): keep them as links, do not embed them
  const external = [];
  for (const t of root.listTextures()) {
    const uri = t.getURI();
    if (uri && !uri.startsWith('data:')) {
      external.push({ name: t.getName(), uri });
      t.setName(`__external_${external.length - 1}`).setImage(new Uint8Array(PLACEHOLDER)).setMimeType('image/png');
    }
  }
  let err = null;
  if (kind === 'char') {
    for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {     // extra vertex layers three.js never reads
      for (const s of p.listSemantics()) if (/^COLOR_[1-9]$/.test(s)) { const a = p.getAttribute(s); p.setAttribute(s, null); if (!a.listParents().some((x) => x !== root)) a.dispose(); }
    }
    err = simplifyCharacter(doc, body ? BODY_TRIANGLES : CHAR_TRIANGLES);
  }
  // Positions of things that are only drawn (people, animals, props, tree models) on a 1/16384 m grid (0.06 mm): still
  // float32 as the code expects, but the low bits are zero, which meshopt packs far better. The tiles (ground, town),
  // which the game reads heights and colliders from, keep their positions bit for bit.
  if (SNAP_POSITIONS.has(kind)) for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    const a = p.getAttribute('POSITION'); const v = a && a.getArray();
    if (v instanceof Float32Array) for (let i = 0; i < v.length; i++) v[i] = Math.round(v[i] * 16384) / 16384;
  }
  if (root.listAnimations().length) await doc.transform(resample({ cleanup: false }));
  if (TEX[kind] && root.listTextures().length) await webpTextures(doc, TEX_BIG.test(src) ? 1024 : TEX[kind], body ? BODY_CUTOUT : TEX_CUTOUT);
  // (not the tree models: their bark and leaf pictures are put on by world.js, the glTF's materials have none; without
  // their UVs every leaf card read the empty corner of the leaf picture and was cut away: bare trees on the phone)
  if (kind !== 'tree') dropUnusedUVs(doc);
  quantizeRepeatUVs(doc);
  const buf0 = root.listBuffers()[0];
  for (const a of root.listAccessors()) if (!a.getBuffer()) a.setBuffer(buf0);
  await doc.transform(
    reorder({ encoder: MeshoptEncoder, target: 'size' }),
    // no POSITION: positions stay float, exactly as built (heights, colliders, the ground grid, box-projected textures)
    quantize({ pattern: /^(TEXCOORD|JOINTS|WEIGHTS|COLOR)(_\d+)?$/, quantizeTexcoord: 14, quantizeColor: 8, quantizeWeight: 8, cleanup: false }),
    prune({ propertyTypes: [PropertyType.ACCESSOR], keepLeaves: true, keepAttributes: true, keepIndices: true, keepSolidTextures: true, keepExtras: true }),
  );
  for (const a of root.listAccessors()) if (!a.getBuffer()) a.setBuffer(buf0);
  // meshopt's octahedral filter stores normals as normalized bytes, which needs KHR_mesh_quantization
  if (root.listMeshes().some((m) => m.listPrimitives().some((p) => p.getAttribute('NORMAL')))) doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const d1 = sigDiff(sig0, signature(doc));
  if (d1) throw new Error(`${src}: names or structure changed by packing: ${d1}`);
  let bytes = await io.writeBinary(doc);
  if (external.length) bytes = relinkImages(bytes, external);
  fs.writeFileSync(dst, bytes);
  // read back and check again (meshopt decode, names)
  const back = await io.readBinary(external.length ? relinkForRead(bytes, external) : bytes);
  const d2 = sigDiff(sig0, signature(back));
  if (d2) throw new Error(`${dst}: names or structure differ when read back: ${d2}`);
  return { tris0, tris1: triCount(back), err };
}

// first difference between two signatures (numbers: within 1e-5, the writer drops a scale of 1.000001), or null
function sigDiff(a, b, at = '') {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-5 ? null : `${at}: ${a} vs ${b}`;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length || ka.some((k, i) => k !== kb[i])) return `${at}: keys ${ka} vs ${kb}`;
    for (const k of ka) { const d = sigDiff(a[k], b[k], `${at}/${Array.isArray(a) && a[k] && a[k][0] && typeof a[k][0] === 'string' ? a[k][0] : k}`); if (d) return d; }
    return null;
  }
  return a === b ? null : `${at}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`;
}

// GLB chunks: [json, bin]
function glbChunks(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jl = v.getUint32(12, true);
  const json = JSON.parse(Buffer.from(bytes.subarray(20, 20 + jl)).toString('utf8'));
  const bin = bytes.byteLength > 20 + jl ? bytes.subarray(20 + jl + 8, 20 + jl + 8 + v.getUint32(20 + jl, true)) : null;
  return { json, bin };
}
function glbBuild(json, bin) {
  let js = Buffer.from(JSON.stringify(json), 'utf8');
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const parts = [js];
  const head = Buffer.alloc(12), jh = Buffer.alloc(8);
  jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  let total = 12 + 8 + js.length;
  let bh = null, bb = null;
  if (bin) {
    bb = Buffer.concat([Buffer.from(bin), Buffer.alloc((4 - (bin.byteLength % 4)) % 4, 0)]);
    bh = Buffer.alloc(8); bh.writeUInt32LE(bb.length, 0); bh.writeUInt32LE(0x004e4942, 4);
    total += 8 + bb.length;
  }
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(total, 8);
  return new Uint8Array(Buffer.concat(bin ? [head, jh, parts[0], bh, bb] : [head, jh, parts[0]]));
}
// the placeholder images go back to their links (the few placeholder bytes stay in the bin chunk, unused)
function relinkImages(bytes, external) {
  const { json, bin } = glbChunks(bytes);
  for (const img of json.images || []) {
    const m = /^__external_(\d+)$/.test(img.name || '') ? external[Number(img.name.slice(11))] : null;
    if (!m) continue;
    delete img.bufferView; delete img.mimeType; img.uri = m.uri; if (m.name) img.name = m.name; else delete img.name;
  }
  for (const t of json.textures || []) if (/^__external_\d+$/.test(t.name || '')) { const m = external[Number(t.name.slice(11))]; if (m.name) t.name = m.name; else delete t.name; }
  return glbBuild(json, bin);
}
// for the check after writing: the linked images as placeholders again (readBinary does not load other files)
function relinkForRead(bytes, external) {
  const { json, bin } = glbChunks(bytes);
  let b = Buffer.from(bin);
  for (const img of json.images || []) {
    if (!img.uri || external.every((e) => e.uri !== img.uri)) continue;
    const off = b.length; b = Buffer.concat([b, PLACEHOLDER, Buffer.alloc((4 - (PLACEHOLDER.length % 4)) % 4)]);
    json.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: PLACEHOLDER.length });
    delete img.uri; img.bufferView = json.bufferViews.length - 1; img.mimeType = 'image/png';
  }
  json.buffers[0].byteLength = b.length;
  return glbBuild(json, b);
}

// ---------------------------------------------------------------- other files
async function packImage(src, dst, ext) {
  const inBuf = fs.readFileSync(src);
  let out = null;
  try {
    const img = sharp(inBuf);
    out = ext === '.png' ? await img.png({ compressionLevel: 9, adaptiveFiltering: true, effort: 10 }).toBuffer()
      : await img.jpeg({ quality: JPEG_QUALITY, mozjpeg: true }).toBuffer();
  } catch { out = null; }
  // keep the original unless the new file is clearly smaller
  fs.writeFileSync(dst, out && out.length < inBuf.length * 0.9 ? out : inBuf);
}

function kindOf(rel) {
  if (/^assets\/chars\//.test(rel)) return 'char';
  if (/^assets\/animals\//.test(rel)) return 'animal';
  if (/^assets\/props\//.test(rel)) return 'prop';
  if (/^assets\/trees\//.test(rel)) return 'tree';
  return 'tile';                  // the ground and the town: meshopt only, positions as built
}

// ---------------------------------------------------------------- run
const t0 = Date.now();
const files = walk(SRC);
const stats = {};                 // folder -> { before, after, files }
const chars = [];
const folderOf = (rel) => { const p = rel.split('/'); return p[0] === 'assets' && p.length > 2 ? 'assets/' + p[1] : p.length > 1 ? p[0] : '(page)'; };
const jobs = [];
for (const rel of files) {
  const src = path.join(SRC, rel), size = fs.statSync(src).size, f = folderOf(rel);
  const s = stats[f] || (stats[f] = { before: 0, after: 0, files: 0, dropped: 0 });
  s.before += size;
  const why = dropReason(rel);
  if (why) { drop.set(rel, why); s.dropped++; continue; }
  jobs.push({ rel, src, dst: path.join(OUT, rel), f });
}
let done = 0;
async function work(j) {
  fs.mkdirSync(path.dirname(j.dst), { recursive: true });
  const ext = path.extname(j.rel).toLowerCase();
  if (ext === '.glb') {
    const kind = kindOf(j.rel);
    const r = await packGlb(j.src, j.dst, kind);
    if (kind === 'char') chars.push({ file: j.rel, before: r.tris0, after: r.tris1, mb_before: +(fs.statSync(j.src).size / 1e6).toFixed(2), mb_after: +(fs.statSync(j.dst).size / 1e6).toFixed(2), error_m: r.err });
  } else if (ext === '.json') {
    let data = JSON.parse(fs.readFileSync(j.src, 'utf8'));
    if (j.rel === 'assets/manifest.json') {
      for (const c of data.characters || []) delete c.portrait;
      for (const t of data.tiles || []) { if (t.static_pbr) delete t.static; delete t.map; }
      data.phone_pack = { note: 'phone copy made by preview/mobile_pack.mjs: meshopt, WebP, simplified characters' };
    }
    fs.writeFileSync(j.dst, JSON.stringify(data));
  } else if (ext === '.jpg' || ext === '.jpeg' || ext === '.png') {
    await packImage(j.src, j.dst, ext);
  } else if (j.rel === 'app.js') {
    fs.writeFileSync(j.dst, fs.readFileSync(j.src, 'utf8').replace(/\n\/\/# sourceMappingURL=\S+\s*$/, '\n'));
  } else fs.copyFileSync(j.src, j.dst);
  stats[j.f].after += fs.statSync(j.dst).size; stats[j.f].files++;
  if (++done % 25 === 0) console.log(`  ${done}/${jobs.length} files (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
// a few at a time: sharp works on other threads while the next model is simplified
const queue = jobs.slice().sort((a, b) => fs.statSync(b.src).size - fs.statSync(a.src).size);
await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = queue.shift());) await work(j); }));

// ---------------------------------------------------------------- report
const MB = (n) => (n / 1e6).toFixed(1).padStart(7);
const rows = Object.entries(stats).sort((a, b) => b[1].before - a[1].before);
let tb = 0, ta = 0;
console.log(`\nphone pack: ${SRC} -> ${OUT} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
console.log('folder                 before MB  after MB  files  left out');
for (const [f, s] of rows) { tb += s.before; ta += s.after; console.log(`${f.padEnd(22)} ${MB(s.before)}   ${MB(s.after)}  ${String(s.files).padStart(5)}  ${s.dropped || ''}`); }
console.log(`${'total'.padEnd(22)} ${MB(tb)}   ${MB(ta)}`);
chars.sort((a, b) => a.file.localeCompare(b.file));
console.log('\ncharacter                         triangles before -> after     MB before -> after');
for (const c of chars) console.log(`${path.basename(c.file).padEnd(32)} ${String(c.before).padStart(8)} -> ${String(c.after).padStart(6)}   ${String(c.mb_before).padStart(7)} -> ${c.mb_after}`);
const left = {}; for (const why of drop.values()) left[why] = (left[why] || 0) + 1;
console.log('\nleft out:', JSON.stringify(left));
if (reportPath) {
  fs.writeFileSync(reportPath, JSON.stringify({ src: SRC, out: OUT, seconds: (Date.now() - t0) / 1000,
    folders: Object.fromEntries(rows), total: { before: tb, after: ta }, characters: chars, left_out: Object.fromEntries(drop) }, null, 1));
}
