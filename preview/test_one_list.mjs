// What a map piece is put together from is the same as before, only quicker and in steps: the walls' one list (three.js's
// mergeGeometries and its boxes), and the ground's heights under the walls' feet.
//   node preview/test_one_list.mjs        (no browser)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'onelist-')), 'm.mjs');
await build({ stdin: { contents: "export * as THREE from 'three'; export { oneList, groundGrid } from './src/world.js'; export { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';", resolveDir: HERE }, bundle: true, format: 'esm', platform: 'node', outfile: out, loader: { '.txt': 'text' }, logLevel: 'error' });
globalThis.self = globalThis; const { THREE, oneList, groundGrid, mergeGeometries } = await import(pathToFileURL(out));
let bad = 0; const say = (what, ok, x) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(x)}`); }, same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, part = (nv, ni) => { const g = new THREE.BufferGeometry(), P = new Float32Array(nv * 3), I = new Uint32Array(ni); for (let i = 0; i < P.length; i++) P[i] = r() * 900 - 300; for (let i = 0; i < ni; i++) I[i] = Math.floor(r() * nv); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; };
for (const [name, L] of [['a village', [[300, 900], [40, 60]]], ['a town, some things without walls', [[90000, 150000], [60000, 0], [70000, 210000], [5, 9]]]]) {
  const parts = L.map(([a, b]) => part(a, b)); let t = performance.now(); const old = mergeGeometries(parts), box = new THREE.Box3(); for (const g of parts) { g.computeBoundingBox(); box.union(g.boundingBox); } const a = performance.now() - t;
  let most = 0; t = performance.now(); const now = await oneList(parts, async () => { most = Math.max(most, performance.now() - t); t = performance.now(); });
  say(`${name}: the same corners, triangles and box`, same(old.attributes.position.array, now.geometry.attributes.position.array) && same(Array.from(old.index.array), Array.from(now.geometry.index.array)) && box.equals(now.box), { corners: now.geometry.attributes.position.count, before_ms: +a.toFixed(1), longest_step_ms: +most.toFixed(1) });
}
{ const n = 41, s = 25, g = new THREE.PlaneGeometry(1000, 1000, 40, 40).rotateX(-Math.PI / 2).translate(500, 0, -500), G = g.attributes.position; for (let i = 0; i < G.count; i++) G.setY(i, r() * 9);
  const H = new Float32Array(n * n).fill(NaN); for (let k = 0; k < G.count; k++) { const i = Math.round(G.getX(k) / s), j = Math.round(-G.getZ(k) / s); if (i >= 0 && j >= 0 && i < n && j < n) H[j * n + i] = G.getY(k); }
  say('the heights under the walls are the same', same(H, groundGrid({ geometry: g }, { grid_n: n, grid_m: s })) && !H.some(Number.isNaN), { n: H.length }); }
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
