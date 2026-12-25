// How many whole people (43,000 triangles and seven pieces each) a scene of the story shows on a phone while the picture is too heavy (render/crowd.js fullOf): who
// speaks, who spoke before, the named persons in the middle third (Draupadi in the hall, who says nothing) and the nearest: three to six, while
// the picture has room for them; the others are drawn as their simplified body.  At Bhishma's bed of arrows eleven whole men stood round him: 720,000
// triangles, the limit is 495,000.  In a light scene everybody near stays whole; in a fight two at the most, as before; in a menu or the opening nothing is changed.
// node test_scene_load.mjs      no browser
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sl_'));
await build({ stdin: { contents: "export * from './src/render/crowd.js'; export * as THREE from 'three';", resolveDir: HERE }, outfile: path.join(tmp, 'o.mjs'), bundle: true, format: 'esm', platform: 'browser', logLevel: 'error' });
const { crowd, updateCrowd, speaks, setCrowdStep, THREE } = await import(pathToFileURL(path.join(tmp, 'o.mjs'))); const { track } = await import(pathToFileURL(path.join(tmp, 'o.mjs'))); fs.rmSync(tmp, { recursive: true, force: true });
let bad = 0; const say = (what, ok, extra) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${extra === undefined ? '' : ' ' + JSON.stringify(extra)}`); };
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 2, 0.1, 500); scene.add(cam); cam.position.set(0, 1.6, 0); cam.lookAt(0, 1.6, 10); cam.updateMatrixWorld(true);
const box = () => new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.7, 0.3), new THREE.MeshBasicMaterial());
const men = Array.from({ length: 11 }, (_, i) => { const root = new THREE.Group(), body = box(), far = box(); far.name = 'far_body'; far.visible = false; root.add(body, far); root.position.set((i % 3) - 1, 0, 2.6 + i * 0.33); scene.add(root); const rig = { root, height: 1.75, bones: {}, far: { mesh: far, hide: [body] } }; track(rig); return rig; });
crowd.on = true;
// some pictures of it: what it would weigh follows from who is whole
let mid = ''; const look = (rest, set, line = null) => { Object.assign(crowd, { staged: false, scene: false, heavy: false, plain: false, info: null }, set); for (let i = 0; i < 50; i++) { if (!i) { cam.position.y = 9; } else if (i === 1) cam.position.y = 1.6; const whole = men.filter((r) => r.detailOn !== false).length; crowd.info = { triangles: rest + whole * 48000 + (men.length - whole) * 5000, calls: 40 + whole * 10 + (men.length - whole) }; speaks(line); updateCrowd(cam); if (i === 8) mid = men.map((r) => (r.detailOn ? 1 : 0)).join(''); } const held = men.map((r) => (r.detailOn ? 1 : 0)).join(''); return { steady: held === mid, whole: men.map((r, i) => (r.detailOn ? i : -1)).filter((i) => i >= 0), triangles: crowd.info.triangles, pieces: crowd.info.calls }; };
for (const step of ['', 'low']) { setCrowdStep(step); const S = { staged: true, scene: true }; look(0, S);
  const bed = look(190000, S, { conv: 'c', n: { rig: men[10] } }); say(`step ${step || 0}: a heavy scene keeps three to six whole, the one who speaks among them`, bed.whole.length <= 6 && bed.whole.length >= 3 && bed.steady && bed.whole.includes(10) && bed.whole.includes(0) && bed.triangles < 495000 && bed.pieces <= 99, bed);
  men[7].named = men[6].named = true; men[7].root.position.x = 0; men[6].root.position.x = 2.4; const hall = look(150000, S, { conv: 'c', n: { rig: men[10] } }); men[7].root.position.x = 0; men[6].root.position.x = -1; men[7].named = men[6].named = false;
  say(`step ${step || 0}: who has a name stays whole in the middle third though he is silent and far; never over the limit`, hall.whole.includes(7) && !hall.whole.includes(6) && hall.whole.length >= 4 && hall.whole.length <= 6 && hall.triangles < 495000 && hall.pieces <= 99, hall);
  const menu = look(190000, { staged: true, scene: false }); say(`step ${step || 0}: in a menu or the opening nobody is made simple for the weight`, menu.whole.length >= 9, menu.whole.length);
  const fight = look(190000, {}); say(`step ${step || 0}: in a fight two at the most, as before`, fight.whole.length <= 2, fight.whole); }
speaks(null); setCrowdStep(''); for (const r of men.splice(5)) scene.remove(r.root); look(-600000, { staged: true, scene: true }); await new Promise((r) => setTimeout(r, 3200));
const light = look(50000, { staged: true, scene: true }); say('a scene of five in a light picture keeps all of them whole', light.whole.length === 5, light);
console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
