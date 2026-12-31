// The last arrow is shot, and seven stood in his quiver still.  Without a browser, with the page's own code:
//   1. people.js draws the parts of a body that have one material as one mesh: the arrows of the quiver stay a mesh of their own,
//      not together with other wood, nor with the bow;
//   2. player/weapons.js: with arrows left they are to be seen, with none they are not, and again when he gets new ones; the quiver
//      itself stays; the arrow that belongs to the bow is not seen without the bow either.
//   3. the bow, the quiver and the shield on his back lie one behind the other (30 Dec: the bow went through the shield, always before the
//      player's eyes): the bow flat between them, standing, bent and turned; in the hand it is where the clip has it, and back again.
//   node test_quiver.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), out = path.join(HERE, 'out', `quiver_${process.pid}.mjs`);
const any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : any), set: () => true, apply: () => any, construct: () => any });
globalThis.window ??= globalThis; globalThis.self ??= globalThis; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.document ??= { hidden: false, body: any, head: any, documentElement: { lang: 'en' }, createElement: () => ({ getContext: () => any, style: {} }), createElementNS: () => any, getElementById: () => null, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };
fs.mkdirSync(path.dirname(out), { recursive: true });
await build({ stdin: { contents: "export { mergeSkinned } from './src/people.js'; export { Weapons } from './src/game/player/weapons.js'; export { kingly } from './src/game/townsfolk.js'; export * as THREE from 'three';", resolveDir: HERE }, bundle: true, format: 'esm', outfile: out, logLevel: 'error', loader: { '.txt': 'text', '.glsl': 'text' } });
let M; try { M = await import(out); } finally { fs.rmSync(out, { force: true }); }
const { mergeSkinned, Weapons, THREE, kingly } = M; let failed = 0; const say = (what, ok, d = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(d)}`); };

const root = new THREE.Group(), names = ['DEF-hand.R', 'DEF-hand.L', 'DEF-spine', 'DEF-spine.003'], bones = {}; let up = root; for (const n of names) { const b = new THREE.Bone(); b.name = n; up.add(b); up = b; bones[n] = b; }
const skeleton = new THREE.Skeleton(Object.values(bones)), wood = new THREE.MeshStandardMaterial({ name: 'Wood' }), feather = new THREE.MeshStandardMaterial({ name: 'Feather' }), leather = new THREE.MeshStandardMaterial({ name: 'Leather' });
const part = (name, mat) => { const g = new THREE.BoxGeometry(0.1, 0.1, 0.1), n = g.attributes.position.count; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).fill(0.25), 4)); const m = new THREE.SkinnedMesh(g, mat); m.name = name; m.bind(skeleton, new THREE.Matrix4()); root.add(m); };
for (const n of ['bow', 'bow_string', 'staff', 'mala']) part(n, wood); for (let i = 0; i < 7; i++) { part('quiver_arrow' + (i ? '00' + i : ''), wood); part('quiver_fl' + (i ? '00' + i : ''), feather); } part('quiver', leather); part('quiver_rim', leather); part('arrow', new THREE.MeshStandardMaterial({ name: 'arrow_wood' }));
mergeSkinned(root); const meshes = []; root.traverse((o) => { if (o.isMesh) meshes.push(o); }); const of = (o) => o.userData.mergedFrom || [o.name], isArrow = (n) => /^quiver_(arrow|fl)/.test(n);
say('the arrows in the quiver are meshes of their own, together with nothing else', meshes.every((o) => of(o).every(isArrow) || !of(o).some(isArrow)) && meshes.filter((o) => of(o).some(isArrow)).length === 2, meshes.map((o) => of(o).join('+')));

// Karna's gold is one material: his armlets and bracers go till he is king, the rings of the earrings he was born with stay (their red stones hung in the air)
{ const r2 = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ name: 'Gold.001' }), dress = (kavacha) => { r2.clear(); const put = (n, m) => { part(n, m); r2.add(root.children.at(-1)); }; for (const n of ['armlet_L', 'armlet_L001', 'armlet_R', 'bracer_L', 'bracer_R', 'earring_L', 'earring_R']) put(n, gold); if (kavacha) put('blouse_kavacha', new THREE.MeshStandardMaterial({ name: 'Kavacha' })); mergeSkinned(r2); return r2.children.filter((o) => o.isMesh); };
  const k = dress(true), shown = () => k.filter((o) => o.visible && !o.userData.away).flatMap(of).sort().join(); kingly({ root: r2 }, false); say('Karna before he is king: armlets and bracers off, both rings in his ears, his armour on', shown() === 'blouse_kavacha,earring_L,earring_R', shown());
  say('nobody else pays a draw for it', dress(false).length === 1); r2.clear(); }

const h = { hero: { rig: { root, bones, height: 1.75, footY: 0 }, obj: new THREE.Group() }, mount: null, carry: null }, w = new Weapons(h); h.hero.obj.add(root); w.hasShield = false; w.waist = null; w.init();
const seen = () => Object.fromEntries(meshes.map((o) => [o.name, o.visible])), arrows = () => meshes.filter((o) => of(o).some((n) => isArrow(n) || n === 'arrow')).map((o) => o.visible);
w.arrows = 2; w.follow(); say('two arrows left: they are to be seen', arrows().every(Boolean), seen()); w.arrows = 0; w.follow(); say('the last one is shot: none stands in the quiver, and the quiver is there', arrows().every((v) => !v) && seen().quiver, seen());
w.refresh(); say('and none after he has changed his weapon', arrows().every((v) => !v)); w.arrows = 24; w.follow(); say('new ones from the shop: there they are again', arrows().every(Boolean)); w.back = 'spear'; w.refresh(); say('without the bow: neither the bow nor its arrow', !seen().bow && !seen().arrow && seen().quiver, seen());

// ---- 3. the back: the bones as they stand in the Sainik's file (m; he looks to +z), the bow's stave an arc of 1.26 m with its string 0.2 m from the grip
{ const V = (...a) => new THREE.Vector3(...a), body = new THREE.Group(), B = {}, bone = (n, up, m) => { const b = new THREE.Bone(); b.name = n; up.add(b); up.updateMatrixWorld(true); up.matrixWorld.clone().invert().multiply(m).decompose(b.position, b.quaternion, b.scale); b.updateMatrixWorld(true); return (B[n] = b); }, M4 = () => new THREE.Matrix4();
  const spine = bone('DEF-spine.002', body, M4().makeTranslation(0, 1.2, -0.03)), sock = bone('socket_back', spine, M4().makeRotationY(Math.PI).setPosition(0, 1.33, -0.16)), pose = M4().compose(V(-0.03, -0.03, 0.141), new THREE.Quaternion(0, 0, 0.2079, 0.9781), V(1, 1, 1)); bone('prop_bow', sock, sock.matrixWorld.clone().multiply(pose));
  const hand = bone('DEF-hand.R', spine, M4().makeTranslation(-0.5, 0.9, 0.1)), sk = new THREE.Skeleton(Object.values(B)), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0], 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0], 4)); const sm = new THREE.SkinnedMesh(g, wood); body.add(sm); sm.bind(sk, new THREE.Matrix4());
  const hh = { hero: { rig: { root: body, bones: B, height: 1.75, footY: 0 }, obj: new THREE.Group() }, mount: null, carry: null }, W = new Weapons(hh); hh.hero.obj.add(body); W.back = 'bow'; W.init(); void hand;
  const stave = [], string = []; for (let i = -10; i <= 10; i++) { const y = i / 10; stave.push(V(0, y * 0.63, -0.206 * y * y)); string.push(V(0, y * 0.63, -0.206)); }
  // every point of the bow in the shield's own axes: its board is from z -0.01 to 0.07, 0.34 m round
  const look = () => { hh.hero.obj.updateMatrixWorld(true); W.follow(); hh.hero.obj.updateMatrixWorld(true); const s = W.attached.shield.mesh, inv = s.matrixWorld.clone().invert(), q = W.frames.back.matrixWorld.clone().invert(), b = B.prop_bow.matrixWorld; let cut = 0, z0 = 1e9, z1 = -1e9;
    for (const p of [...stave, ...string]) { const w = p.clone().applyMatrix4(b), l = w.clone().applyMatrix4(inv), f = w.applyMatrix4(q); if (Math.hypot(l.x, l.y) < 0.35 && l.z > -0.022 && l.z < 0.082) cut++; z0 = Math.min(z0, f.z); z1 = Math.max(z1, f.z); } return { cut, z0: +z0.toFixed(3), z1: +z1.toFixed(3) }; };
  const flat = (r) => r.cut === 0 && r.z1 < -0.2 && r.z0 > -0.235; let r = look(); say('the bow on the back lies between the quiver (to -0.20 m) and the shield, in neither', flat(r), r);
  r = look(); r = look(); say('and stays there while the clip gives its bone no new place', flat(r), r); hh.hero.obj.position.set(12, 1, -7); hh.hero.obj.rotation.y = 2; spine.rotation.x = 0.7; spine.rotation.y = 0.3; r = look(); say('he has gone, turned and bends: still so', flat(r), r); spine.rotation.set(0, 0, 0);
  B.prop_bow.position.set(-0.5, -0.3, -0.4); B.prop_bow.quaternion.set(0.5, 0.5, 0.5, 0.5); look(); say('taken to the hand by the clip it is where the clip has it', B.prop_bow.position.distanceTo(V(-0.5, -0.3, -0.4)) < 1e-6);
  pose.decompose(B.prop_bow.position, B.prop_bow.quaternion, B.prop_bow.scale); r = look(); say('and put back it lies there again', flat(r), r); hh.mount = { riding: true, loadHorse() {} }; r = look(); say('on a horse a little higher, in nothing', flat(r), r); }
console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
