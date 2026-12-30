// A rider who comes right before the camera is left out of the picture (render/crowd.js), and his horse was not: a horse without a
// rider walked before the player at the Abhira wells (chapter 8).  With the page's own code, without a browser: phone and desktop,
// the horse is seen when its rider is, goes when he goes (too near the lens, or too far for a weak phone) and comes back with him;
// a rider beside the picture keeps his horse, whose neck may reach into it.      node test_rider_horse.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rh_')), out = path.join(tmp, 'o.mjs');
await build({ stdin: { contents: "export * from './src/render/crowd.js'; export * as THREE from 'three';", resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error' });
const { crowd, updateCrowd, setCrowdPhone, setCrowdStep, track, THREE } = await import(pathToFileURL(out)); fs.rmSync(tmp, { recursive: true, force: true });
let bad = 0; const say = (what, ok, extra) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 2.16, 0.1, 900), mesh = () => new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.7, 0.4), new THREE.MeshBasicMaterial()); scene.isScene = true; scene.add(cam);
const rider = (z) => { const obj = new THREE.Group(), root = new THREE.Group(), mount = new THREE.Group(), far = mesh(), body = mesh(); far.name = 'far_body'; root.position.y = 0.9; root.add(body, far); mount.add(mesh()); obj.add(root, mount); obj.position.z = z; scene.add(obj);
  const rig = { root, height: 1.75, bones: {}, mounted: true, mount, far: { mesh: far, hide: [body] } }; track(rig); return { obj, rig, seen: () => [rig.root.visible, mount.visible] }; };
const R = rider(-8); for (let i = 0; i < 40; i++) rider(-60 - i);
for (const phone of [true, false]) {
  setCrowdPhone(phone); crowd.scene = crowd.staged = false; const at = (x, z) => { R.obj.position.set(x, 0, z); cam.position.set(0, 2.4, 0); for (let i = 0; i < 3; i++) updateCrowd(cam); return R.seen().join(); }, where = phone ? 'phone' : 'desktop';
  const a = at(0, -8), b = at(0, -0.6), c = at(0, -8); say(`${where}: before him, at the lens, before him again: [rider, horse]`, a === 'true,true' && b === 'false,false' && c === 'true,true', [a, b, c]);
  if (phone) { const d = at(9, -3); say('phone: he is beside the picture, his horse is left alone', d === 'false,true', d); setCrowdStep('lite'); R.obj.position.set(0, 0, -300); crowd.liteCut = 100; updateCrowd(cam); say('a weak phone leaves out whoever is far away: the horse too', R.seen().join() === 'false,false', R.seen()); setCrowdStep('high'); }
}
console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
