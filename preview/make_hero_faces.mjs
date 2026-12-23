// The portraits of the three heroes (the wheel, the card of a change): head and shoulders of our own bodies, drawn once
// here and kept as small pictures in src/ui/hero_faces.js.
//   SITE_DIR=<a site with assets/chars> node preview/make_hero_faces.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = `
import * as THREE from 'three';
import { loadCharacter } from './src/people.js';
const HEX = { p_sainik: '#5a4526', p_bhanu: '#24452f', p_vasanti: '#26395c' };
window.face = async (c) => {
  const S = 384, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(S, S); document.body.appendChild(r.domElement);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(HEX[c.id]);
  scene.add(new THREE.HemisphereLight('#fff3e2', '#8a6a4a', 2.4));
  const key = new THREE.DirectionalLight('#ffe6c4', 2.6); key.position.set(-1.6, 2.6, 2.4); scene.add(key);
  const rim = new THREE.DirectionalLight('#ffc98a', 0.9); rim.position.set(2.2, 2.4, -2); scene.add(rim);
  const rig = await loadCharacter('assets/' + c.glb, c.colours); scene.add(rig.root);
  if (rig.anim) { rig.anim.act.idle.setEffectiveWeight(1); rig.anim.mixer.update(0.6); }
  rig.root.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) if (/hair|beard|brow|high-poly|lash/i.test(m.name)) { m.roughness = 1; m.metalness = 0; if (m.color) m.color.multiplyScalar(0.3); if ('specularIntensity' in m) m.specularIntensity = 0; if (!window.__m) window.__m = new Set(); window.__m.add(m.name); } });
  rig.root.updateMatrixWorld(true);
  const head = new THREE.Vector3(); (rig.bones['DEF-spine.006'] || rig.bones['DEF-spine.004']).getWorldPosition(head);
  const cam = new THREE.PerspectiveCamera(21, 1, 0.05, 20); const at = head.clone(); at.y += 0.055;
  cam.position.set(at.x + 0.34, at.y + 0.03, at.z + 1.0); cam.lookAt(at);
  for (let i = 0; i < 4; i++) { r.render(scene, cam); await new Promise((ok) => setTimeout(ok, 150)); }
  const out = document.createElement('canvas'); out.width = out.height = 144; const x = out.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r.domElement, 0, 0, 144, 144);
  const url = out.toDataURL('image/webp', 0.8); r.domElement.remove(); r.dispose(); return url;
};
window.faceReady = true;`;
const js = (await build({ stdin: { contents: SRC, resolveDir: HERE, loader: 'js' }, bundle: true, format: 'esm', write: false, loader: { '.txt': 'text' } })).outputFiles[0].text;
const server = await serve(0), port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); page.on('pageerror', (e) => console.log('PAGE ERROR', e));
await page.route('**/faces.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body><script type="module" src="faces.js"></script>' }));
await page.route('**/faces.js', (r) => r.fulfill({ contentType: 'text/javascript', body: js }));
await page.goto(`http://127.0.0.1:${port}/faces.html`); await page.waitForFunction(() => window.faceReady);
const man = await page.evaluate(() => fetch('assets/manifest.json').then((r) => r.json()));
const out = {}; const dir = path.join(HERE, 'out', 'heroes'); fs.mkdirSync(dir, { recursive: true });
for (const id of ['p_sainik', 'p_bhanu', 'p_vasanti']) {
  out[id] = await page.evaluate((c) => window.face(c), man.characters.find((c) => c.id === id));
  fs.writeFileSync(path.join(dir, `face_${id}.webp`), Buffer.from(out[id].split(',')[1], 'base64')); console.log(id, out[id].length);
}
await browser.close(); server.close();
fs.writeFileSync(path.join(HERE, 'src/ui/hero_faces.js'), `// The heroes' portraits: small pictures of our own three bodies (made by preview/make_hero_faces.mjs), so nothing is
// loaded for the wheel.
export const FACES = {
${Object.entries(out).map(([k, v]) => `  ${k}: '${v}',`).join('\n')}
};
`);
