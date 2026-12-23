// No building loses its roof or a wall when it is seen from far on the phone (src/render/pieces.js, src/world.js):
// for every tile of the page, the town's surfaces drawn from 200 m and from 400 m against those drawn near.
//   node preview/test_roofs.mjs           (after npm run build; no browser)      SITE_DIR: another page
// This is about the rule for the fine-detail materials alone (SHORT).  On the phone nothing of the town is drawn past the
// tier's own view distance (340 m, quality.js), where the haze hides it: 400 m is for the tiers and settings that see farther.
// A surface is what a player sees as one: triangles side by side that face the same way.  Large: over 20 m2.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer';
import { SHORT, BIG_FACE, bigFace } from './src/render/pieces.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SITE = process.env.SITE_DIR || path.join(HERE, 'site'), LARGE = 20;
const m = JSON.parse(fs.readFileSync(path.join(SITE, 'assets/manifest.json'), 'utf8'));
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
let failed = 0, tiles = 0, control = 0; const check = (name, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${d ? ' ' + JSON.stringify(d) : ''}`); };

// the flat surfaces of one mesh: [area, area in large faces]
function surfaces(X, Y, Z, I) {
  const ids = new Map(), id = Array.from(X, (x, i) => { const k = `${Math.round(x * 50)},${Math.round(Y[i] * 50)},${Math.round(Z[i] * 50)}`; if (!ids.has(k)) ids.set(k, ids.size); return ids.get(k); });
  const N = I.length / 3, up = Int32Array.from({ length: N }, (_, i) => i), top = (x) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; };
  const S = new Float64Array(N), W = new Float64Array(N * 3), edges = new Map();
  for (let i = 0; i < N; i++) {
    const [a, b, c] = [I[i * 3], I[i * 3 + 1], I[i * 3 + 2]], u = [X[b] - X[a], Y[b] - Y[a], Z[b] - Z[a]], v = [X[c] - X[a], Y[c] - Y[a], Z[c] - Z[a]];
    const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...w); S[i] = l / 2; for (let k = 0; k < 3; k++) W[i * 3 + k] = w[k] / (l || 1);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const x = Math.min(id[p], id[q]), y = Math.max(id[p], id[q]), key = x * 4194304 + y, l0 = edges.get(key); if (!l0) { edges.set(key, [i]); continue; }
      for (const o of l0) if (W[o * 3] * W[i * 3] + W[o * 3 + 1] * W[i * 3 + 1] + W[o * 3 + 2] * W[i * 3 + 2] > 0.97) up[top(o)] = top(i);
      l0.push(i);
    }
  }
  const G = new Map(); for (let i = 0; i < N; i++) { const r = top(i), g = G.get(r) || [0, 0]; G.set(r, g); g[0] += S[i]; if (bigFace(X, Y, Z, I[i * 3], I[i * 3 + 1], I[i * 3 + 2])) g[1] += S[i]; }
  return [...G.values()];
}
for (const t of m.tiles) {
  const f = path.join(SITE, 'assets', t.static || t.static_pbr || ''); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) continue;
  tiles++; const doc = await io.read(f), at = { near: 0, 200: 0, 400: 0 }, lost = []; let faces = 0, fine = 0;
  for (const n of doc.getRoot().listNodes()) {
    if (!n.getMesh()) continue; const M = n.getWorldMatrix();
    for (const p of n.getMesh().listPrimitives()) {
      const mat = p.getMaterial() ? p.getMaterial().getName() : '', pos = p.getAttribute('POSITION'), c = pos.getCount(), I = p.getIndices() ? p.getIndices().getArray() : Uint32Array.from({ length: c }, (_, i) => i);
      const X = new Float64Array(c), Y = new Float64Array(c), Z = new Float64Array(c), e = [0, 0, 0];
      for (let i = 0; i < c; i++) { pos.getElement(i, e); X[i] = M[0] * e[0] + M[4] * e[1] + M[8] * e[2] + M[12]; Y[i] = M[1] * e[0] + M[5] * e[1] + M[9] * e[2] + M[13]; Z[i] = M[2] * e[0] + M[6] * e[1] + M[10] * e[2] + M[14]; }
      const short = SHORT[mat]; if (short) { fine += I.length / 3; for (let i = 0; i < I.length; i += 3) if (bigFace(X, Y, Z, I[i], I[i + 1], I[i + 2])) faces++; }
      for (const [s, big] of surfaces(X, Y, Z, I)) {
        if (s < LARGE) continue; at.near += s;
        for (const d of [200, 400]) at[d] += short && d > short ? big : s;
        if (short && big < s * 0.8) lost.push([mat, Math.round(s)]); if (short) control += s;
      }
    }
  }
  const pc = (d) => (at.near ? Math.round((at[d] / at.near) * 1000) / 10 : 100);
  check(`${t.id}: no surface over ${LARGE} m2 is lost by the fine-detail rule from 200 m or 400 m`, !lost.length && pc(200) >= 99 && pc(400) >= 99, { near_m2: Math.round(at.near), at200: pc(200) + '%', at400: pc(400) + '%', lost: lost.slice(0, 4), farFaces: faces, ofFine: fine });
}
check('there were tiles to look at', tiles > 0, { tiles });
check('the check would see the old fault: these materials do have large surfaces', control > LARGE, { m2: Math.round(control), face_m2: BIG_FACE });
console.log(failed ? `ROOFS: ${failed} FAILED` : 'ROOFS: ALL PASSED'); process.exit(failed ? 1 : 0);
