// The body poses laid over a person (src/game/player/body.js) must not add up from frame to frame: a man without
// animation clips (Bhishma, Bhima, Karna ...) once folded in half after ten frames of fear.  No browser, no assets, a
// few seconds:  node test_pose.mjs
import { build } from 'esbuild';
import { fileURLToPath } from 'url';
import path from 'path';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = await build({
  stdin: { contents: "export * as THREE from 'three'; export { pose } from './src/people.js'; export { applyPose, MOVES } from './src/game/player/body.js';", resolveDir: HERE },
  bundle: true, format: 'esm', write: false, platform: 'browser', logLevel: 'error',
  plugins: [{ name: 'no-workers', setup(b) { b.onResolve({ filter: /\.gen\.txt$/ }, (a) => ({ path: a.path, namespace: 'gen' })); b.onLoad({ filter: /.*/, namespace: 'gen' }, () => ({ contents: '', loader: 'text' })); } }],
});
const el = () => ({ style: {}, getContext: () => null, setAttribute() {}, addEventListener() {}, relList: { supports: () => true } });
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
globalThis.document = { createElement: el, createElementNS: el, addEventListener() {}, body: el(), documentElement: el(), querySelector: () => null };
globalThis.location = { search: '', href: 'http://x/', pathname: '/' }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.addEventListener = () => {}; globalThis.localStorage = { getItem: () => null, setItem() {} };
const { THREE, pose, applyPose, MOVES } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));

const SPINE = ['DEF-spine', 'DEF-spine.001', 'DEF-spine.002', 'DEF-spine.003', 'DEF-spine.004', 'DEF-spine.006'];
function man() {
  const root = new THREE.Group(), obj = new THREE.Group(), bones = {}; obj.add(root);
  let p = root;
  SPINE.forEach((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.y = i ? 0.15 : 1; p.add(b); p = b; bones[n] = b; });
  const rest = {}; for (const n of ['DEF-spine.001', 'DEF-spine.002', 'DEF-spine.003']) rest[n] = bones[n].quaternion.clone();
  obj.updateMatrixWorld(true);
  return { obj, rig: { root, bones, rest } };
}
const y = (b) => b.getWorldPosition(new THREE.Vector3()).y;
let bad = 0;
const check = (ok, text) => { console.log((ok ? 'ok   ' : 'FAIL ') + text); if (!ok) bad++; };
for (const [name, p] of [['fear', { spine: [0, 0.45, 0] }], ['flinch', MOVES.flinch], ['prayer', MOVES.namaste]]) {
  const m = man(), up = () => { m.obj.updateMatrixWorld(true); return y(m.rig.bones['DEF-spine.006']) - y(m.rig.bones['DEF-spine']); };
  const frame = (q) => { pose(m.rig, 0, 0, 0); m.obj.updateMatrixWorld(true); if (q) applyPose(m.rig, m.obj, q); };
  const stand = up(); frame(p); const first = up();
  for (let i = 0; i < 120; i++) frame(p);
  const last = up();
  check(Math.abs(last - first) < 0.01, `${name}: the head stays ${first.toFixed(2)} m over the hips after 120 frames (${last.toFixed(2)})`);
  frame(null);
  check(Math.abs(up() - stand) < 0.01, `${name}: he stands straight again when it is over (${up().toFixed(2)} of ${stand.toFixed(2)} m)`);
}
process.exit(bad ? 1 : 0);
