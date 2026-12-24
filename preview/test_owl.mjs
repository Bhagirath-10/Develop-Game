// The night under the banyan (src/game/owl_tree.js) without a browser: the owl comes as the line shows it, takes nine crows one
// by one within the line's ten seconds and is gone; the crows lie on the ground, the others sleep on; the tree and the birds
// stay under their share of the picture.      node preview/test_owl.mjs
import { build } from 'esbuild';
import { unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), out = path.join(tmpdir(), `owl_${process.pid}.mjs`);
await build({ stdin: { contents: "export * from './src/game/owl_tree.js'; export { Maker } from './src/game/scene_places.js';", resolveDir: HERE }, bundle: true, format: 'esm', platform: 'node', loader: { '.txt': 'text' }, outfile: out, logLevel: 'error' });
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => null, style: {} }), body: {}, addEventListener() {} }; globalThis.window = globalThis.window || globalThis;
const M = await import(pathToFileURL(out)); unlinkSync(out);
let bad = 0; const check = (t, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${t}${ok ? '' : ' ' + JSON.stringify(more)}`); };
const g = M.owlRoost(), U = g.userData, y = (i) => U.crows.instanceMatrix.array[i * 16 + 13], N = U.crows.count, fell = () => U.fell.filter((v) => v !== null).length;
U.draw(1000); const all = [...Array(N).keys()].map(y); check('before the line: the crows sleep on the limbs, no owl', N === 26 && all.every((v) => v > 4.2) && !U.owl.visible && fell() === 0, all);
const seen = [], at = (t) => { U.draw(5000 + t * 1000); seen.push(fell()); };
U.seen(5000); for (let t = 0; t <= 13; t += 1 / 30) at(t);
check('the owl takes nine, one by one', seen.at(-1) === 9 && seen.every((v, i) => !i || v - seen[i - 1] <= 1), seen.at(-1));
check('all within ten seconds, then it is gone', M.TAKES_S < 10 && !U.owl.visible, M.TAKES_S);
check('nine lie on the ground, seventeen sleep on', [...Array(N).keys()].filter((i) => y(i) < 0.2).length === 9 && [...Array(N).keys()].filter((i) => y(i) > 4.2).length === 17);
U.seen(9000); check('a line that is shown again does not begin anew at once', fell() === 9);
const T = new M.Maker(() => 0); M.SETS_OWL.raiders_banyan.make(T); let n = 0; for (const l of T.bins.lists.values()) for (const q of l) n += (q.index ? q.index.count : q.attributes.position.count) / 3;
g.traverse((o) => { if (o.isMesh) n += o.geometry.attributes.position.count / 3 * (o.isInstancedMesh ? o.count : 1); }); check(`the tree, the scrub and the birds: ${n} triangles`, n < 30000, n);
console.log(bad ? `FAILED ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
