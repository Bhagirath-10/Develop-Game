// The people who run across the hero's way (src/game/press.js): each gets a direction whichever way he looks, also when he
// stands on the place itself (sin² + cos² is 0.9999.. for some angles: they had none, and every frame threw).  No browser:
//   node preview/test_press.mjs
import * as esbuild from 'esbuild';
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs'; import os from 'node:os';
const HERE = path.dirname(fileURLToPath(import.meta.url)), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'press')), 'p.mjs');
globalThis.window = globalThis; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null }), addEventListener() {} }; globalThis.addEventListener ??= () => {};
await esbuild.build({ stdin: { contents: "export { Press } from './src/game/press.js'; export { Vector3 } from 'three';", resolveDir: HERE }, bundle: true, format: 'esm', platform: 'browser', outfile: out, logLevel: 'error', loader: { '.txt': 'text' } });
const { Press, Vector3 } = await import(out); let bad = 0, n = 0;
for (const at of [null, new Vector3(0, 0, 0), new Vector3(0.6, 0, 0), new Vector3(40, 0, 9)]) for (let i = 0; i < 3600; i++) {
  const yaw = i / 3600 * 6.2831853, g = { bus: { on() {} }, state: { yaw }, kmToF0: () => at, onGround: (p) => p }, sys = { g, moveThing() {}, ctx: { resolveLocation: () => at } }, P = Object.create(Press.prototype);
  Object.assign(P, { g, sys, on: { d: { location: at ? 'loc' : null } } }); const x = { pr: {} }; P.lane(x, new Vector3(0, 0, 0), 9); n++; if (!x.pr.dir || !(Math.abs(x.pr.dir.length() - 1) < 1e-6) || !(x.pr.left > 0)) bad++;
}
console.log(`${bad ? 'FAILED' : 'PASSED'}: ${n} runners, ${bad} without a direction`); process.exit(bad ? 1 : 0);
