// A file that did not come once (a bad line) comes later, without loading the page again: models, the horse and the beasts, the small
// things of the streets, the near trees, the pictures the town's files share.  And a file the server does not have (404) is not waited for.
//   node preview/test_bad_line.mjs          in node, three.js' own file loader is replaced by one that fails when told to
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), src = (f) => JSON.stringify(path.join(HERE, 'src', f));
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = { search: '', href: 'http://x/', origin: 'http://x', hostname: 'x', pathname: '/' }; globalThis.addEventListener = () => {}; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'line_')), out = path.join(dir, 'o.mjs');
// (before the game's own files are read: some make their loader at once)
fs.writeFileSync(path.join(dir, 'p.js'), `import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; GLTFLoader.prototype.load = (...a) => globalThis.fileLoad(...a);`);
await build({ stdin: { contents: `import ${JSON.stringify(path.join(dir, 'p.js'))}; export * as THREE from 'three'; export { gltfLoader, AGAIN } from ${src('gltf.js')}; export { loadHorse } from ${src('game/player/mount.js')}; export { NearProps, NearAnimals } from ${src('life.js')}; export { NearTrees } from ${src('world.js')}; export { plainProp } from ${src('game/prop_plain.js')}; export { Teams } from ${src('game/teams.js')};`, resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.glsl': 'text', '.txt': 'text' } });
const M = await import(pathToFileURL(out)), { THREE, gltfLoader, AGAIN } = M; fs.rmSync(dir, { recursive: true, force: true });
let failed = 0; const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };

// the waits of the game are run through at once: a wait of 1000 ms and more takes 2 ms here
const real = globalThis.setTimeout; globalThis.setTimeout = (f, ms = 0, ...a) => real(f, ms >= 900 ? 2 : ms, ...a); const rest = (ms = 60) => new Promise((ok) => real(ok, ms));
const asked = {}; let bad = 0, missing = false;          // bad: so many tries of each file fail
globalThis.fileLoad = (url, ok, _, fail) => { const n = asked[url] = (asked[url] || 0) + 1; real(() => { if (missing) return fail(Object.assign(new Error('404'), { response: { status: 404 } })); if (n <= bad) return fail(new TypeError('Failed to fetch'));
  const scene = new THREE.Group(), id = url.split('/').pop().replace('.glb', ''); for (const k of ['_LOD0', '_LOD1']) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 3).toNonIndexed(), new THREE.MeshStandardMaterial()); m.name = id + k; scene.add(m); } ok({ scene, animations: [] }); }, 0); };
const get = (url) => new Promise((ok) => gltfLoader().load(url, () => ok(1), undefined, () => ok(0)));

bad = 2; { const r = await get('a.glb'); check('a model that fails twice comes with the third try, whoever asked for it waits', r === 1 && asked['a.glb'] === 3 && AGAIN.length === 2, { came: r, tries: asked['a.glb'] }); }
missing = true; { const r = await get('b.glb'); check('a model the server does not have is asked for once', r === 0 && asked['b.glb'] === 1, { came: r, tries: asked['b.glb'] }); } missing = false;
// longer without a line: whoever asks first gets nothing, the next one gets it
bad = 3; const world = {}, two = async (ask) => { const a = await ask().then(() => 1, () => 0); await rest(); return [a, await ask().then((x) => (x ? 1 : 0), () => 0)]; };
{ const r = await two(() => M.loadHorse('h/', world)); check('the horse: the first who asks has none, the next has it', String(r) === '0,1', r); }
{ const T = new M.Teams({ g: { world, c: { base: 't/' } } }), r = await two(() => T.bullock()); check('the bullock of a mission\'s cart: the same', String(r) === '0,1', r); }
{ const cow = async () => { const o = M.plainProp('cow_herd', { base: 'p/', world }); await rest(90); return o.children.length; }, r = [await cow(), await cow()]; check('the beasts of a mission: the same', r[0] === 0 && r[1] > 0, r); }
{ const A = new M.NearAnimals({ life: { animals: { dir: 'l/', catalogue: [{ id: 'goat' }] } } }, 's/'), r = await two(() => A.need('goat').then((x) => { if (!x) throw 0; return x; })); check('a beast of the streets: the same', String(r) === '0,1', r); }
{ let told = 0; const N = new M.NearProps({ life: { props: { dir: 'l/', catalogue: [{ id: 'jar' }] } } }, 's/'); N.onLate = () => told++; await N.loading; const first = N.models.size, ready = N.ready; await rest(120); check('the small things of the streets come later by themselves, and the start does not wait for them', first === 0 && ready && N.models.size === 1 && told === 1, { first, later: N.models.size, told }); }
{ globalThis.fileLoad = (url, ok, _, fail) => { const n = asked[url] = (asked[url] || 0) + 1; real(() => (n <= bad ? fail(new TypeError('Failed to fetch')) : ok({ scene: new THREE.Group(), animations: [] })), 0); }; globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {} }) };
  let told = 0, threw = 0; const N = new M.NearTrees({ trees: { glb: 'trees.glb' } }, 'w/', false, {}); N.onLate = () => told++; await N.loading.catch(() => { threw = 1; }); const first = !!N.ready; await rest(120); check('the near trees come later by themselves, and the start does not fail without them', !threw && !first && N.ready && told === 1, { threw, first, later: N.ready, told }); }
// the picture two files of the town share
{ let tries = 0, up = 4; const plugin = gltfLoader().pluginCallbacks.at(-1), file = () => plugin({ json: { textures: [{ source: 0 }], images: [{ uri: 'wall.jpg' }] }, options: { path: 'http://x/t/' }, sourceCache: {}, textureCache: {}, loadTextureImage() { tries++; return Promise.resolve(tries >= up ? { wall: 1 } : null); } });
  const a = await file().loadTexture(0); await rest(); const b = await file().loadTexture(0), c = await file().loadTexture(0); check('a picture of the town that did not come for one file comes for the next, and is then read once', a === null && !!b && c === b && tries === 4, { first: a, second: !!b, tries }); }
// LINE_PAGE=1: the real page of a phone, on which the first request of every model and every picture is cut off.  It starts, and a minute later everything
// has been asked for again; what has not is told by name
if (process.env.LINE_PAGE) { globalThis.setTimeout = real;
  const { serve } = await import('./serve.mjs'), { createRequire } = await import('node:module'), require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
  const OUT = path.join(HERE, 'out', 'bad_line'); fs.mkdirSync(OUT, { recursive: true }); const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage(); page.setDefaultTimeout(900000); const cut = new Map(), errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await page.route(/\/assets\/.*\.(glb|jpg|png|webp)(\?|$)/, (r) => { const u = new URL(r.request().url()).pathname.replace(/^.*\/assets\//, ''), n = (cut.get(u) || 0) + 1; cut.set(u, n); return n === 1 ? r.abort('connectionreset') : r.continue(); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&title=0&mission=ch01_school_of_arms`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { polling: 500 });
  await rest(150000); const s = await page.evaluate(() => { const P = window.__preview, c = P.content(); return { ready: !!P.ready, errors: P.errors.slice(0, 6), ...c.world, tiles: c.world && c.world.tiles.length }; }); await page.screenshot({ path: path.join(OUT, 'after.png') });
  // (the pictures that materials.js, render/kit.js and world.js load one by one are asked for once: known, for later; only a browser meets it, the app reads its files from the phone)
  const ONE = /^(tex|trees)\/[a-z_0-9]+\.(jpg|png)$/, once = [...cut].filter(([, n]) => n === 1).map(([u]) => u), never = once.filter((u) => !ONE.test(u)); console.log('INFO pictures loaded one by one, asked for once:', once.filter((u) => ONE.test(u)).join(' ')); check('the page starts on a line that cuts off the first request of every model and picture, with its tiles, trees, beasts and things', s.ready && s.tiles > 0 && s.trees && s.animals > 0 && s.props > 0, { ...s, page: errs.slice(0, 4) });
  check('no model and no picture of a model was given up after one try', cut.size > 30 && !never.length, { files: cut.size, never_again: never.length, which: never.slice(0, 60) }); await browser.close(); server.close();
}
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
