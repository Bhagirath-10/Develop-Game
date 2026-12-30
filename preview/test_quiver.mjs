// The last arrow is shot, and seven stood in his quiver still.  Without a browser, with the page's own code:
//   1. people.js draws the parts of a body that have one material as one mesh: the arrows of the quiver stay a mesh of their own,
//      not together with other wood, nor with the bow;
//   2. player/weapons.js: with arrows left they are to be seen, with none they are not, and again when he gets new ones; the quiver
//      itself stays; the arrow that belongs to the bow is not seen without the bow either.
//   node test_quiver.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), out = path.join(HERE, 'out', `quiver_${process.pid}.mjs`);
const any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : any), set: () => true, apply: () => any, construct: () => any });
globalThis.window ??= globalThis; globalThis.self ??= globalThis; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.document ??= { hidden: false, body: any, head: any, documentElement: { lang: 'en' }, createElement: () => ({ getContext: () => any, style: {} }), createElementNS: () => any, getElementById: () => null, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };
fs.mkdirSync(path.dirname(out), { recursive: true });
await build({ stdin: { contents: "export { mergeSkinned } from './src/people.js'; export { Weapons } from './src/game/player/weapons.js'; export * as THREE from 'three';", resolveDir: HERE }, bundle: true, format: 'esm', outfile: out, logLevel: 'error', loader: { '.txt': 'text', '.glsl': 'text' } });
let M; try { M = await import(out); } finally { fs.rmSync(out, { force: true }); }
const { mergeSkinned, Weapons, THREE } = M; let failed = 0; const say = (what, ok, d = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(d)}`); };

const root = new THREE.Group(), names = ['DEF-hand.R', 'DEF-hand.L', 'DEF-spine', 'DEF-spine.003'], bones = {}; let up = root; for (const n of names) { const b = new THREE.Bone(); b.name = n; up.add(b); up = b; bones[n] = b; }
const skeleton = new THREE.Skeleton(Object.values(bones)), wood = new THREE.MeshStandardMaterial({ name: 'Wood' }), feather = new THREE.MeshStandardMaterial({ name: 'Feather' }), leather = new THREE.MeshStandardMaterial({ name: 'Leather' });
const part = (name, mat) => { const g = new THREE.BoxGeometry(0.1, 0.1, 0.1), n = g.attributes.position.count; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).fill(0.25), 4)); const m = new THREE.SkinnedMesh(g, mat); m.name = name; m.bind(skeleton, new THREE.Matrix4()); root.add(m); };
for (const n of ['bow', 'bow_string', 'staff', 'mala']) part(n, wood); for (let i = 0; i < 7; i++) { part('quiver_arrow' + (i ? '00' + i : ''), wood); part('quiver_fl' + (i ? '00' + i : ''), feather); } part('quiver', leather); part('quiver_rim', leather); part('arrow', new THREE.MeshStandardMaterial({ name: 'arrow_wood' }));
mergeSkinned(root); const meshes = []; root.traverse((o) => { if (o.isMesh) meshes.push(o); }); const of = (o) => o.userData.mergedFrom || [o.name], isArrow = (n) => /^quiver_(arrow|fl)/.test(n);
say('the arrows in the quiver are meshes of their own, together with nothing else', meshes.every((o) => of(o).every(isArrow) || !of(o).some(isArrow)) && meshes.filter((o) => of(o).some(isArrow)).length === 2, meshes.map((o) => of(o).join('+')));

const h = { hero: { rig: { root, bones, height: 1.75, footY: 0 }, obj: new THREE.Group() }, mount: null, carry: null }, w = new Weapons(h); h.hero.obj.add(root); w.hasShield = false; w.waist = null; w.init();
const seen = () => Object.fromEntries(meshes.map((o) => [o.name, o.visible])), arrows = () => meshes.filter((o) => of(o).some((n) => isArrow(n) || n === 'arrow')).map((o) => o.visible);
w.arrows = 2; w.follow(); say('two arrows left: they are to be seen', arrows().every(Boolean), seen()); w.arrows = 0; w.follow(); say('the last one is shot: none stands in the quiver, and the quiver is there', arrows().every((v) => !v) && seen().quiver, seen());
w.refresh(); say('and none after he has changed his weapon', arrows().every((v) => !v)); w.arrows = 24; w.follow(); say('new ones from the shop: there they are again', arrows().every(Boolean)); w.back = 'spear'; w.refresh(); say('without the bow: neither the bow nor its arrow', !seen().bow && !seen().arrow && seen().quiver, seen());
console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
