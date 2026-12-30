// The opening's first look at Hastinapura on a phone: a picture from 150 m over the river, the town 600 to 1,600 m away.  A phone draws 250 to 520 m, so
// the ground and the houses were left out and the walls stood in an open sea.  In that one picture the whole town is drawn (world.js cull, `wide`), and the
// next picture is the phone's own again.  node test_wide_look.mjs      no browser
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
globalThis.navigator ??= { webdriver: true }; globalThis.matchMedia ??= () => ({ matches: false }); globalThis.innerWidth ??= 1280; globalThis.innerHeight ??= 720; globalThis.location ??= { search: '' };
const HERE = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wl_')), out = path.join(tmp, 'o.mjs');
await build({ stdin: { contents: "export { World } from './src/world.js'; export { SHOTS } from './src/ui/cine.js'; export * as THREE from 'three';", resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'browser', loader: { '.txt': 'text' }, logLevel: 'error' });
const { World, SHOTS, THREE } = await import(pathToFileURL(out)); fs.rmSync(tmp, { recursive: true, force: true });
let bad = 0; const say = (what, ok, x) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${x === undefined ? '' : ' ' + JSON.stringify(x)}`); };
// a tile of the town with two pieces of wall, its corner at `x`, `y` (km), the origin at 8, 9
const tile = (x, y) => { const group = new THREE.Group(); group.position.set((x - 8) * 1000, 0, -(y - 9) * 1000); const vis = [true, true];
  return { group, vis, pieces: [{ userData: { boxes: [[0, 125, -125, 0, Infinity, false], [800, 925, -900, -800, Infinity, false]] }, setVisibleAt: (i, v) => { vis[i] = v; } }], trees: { userData: { parts: [] } }, edges: [] }; };
const S = SHOTS.find((s) => s.wide), w = Object.create(World.prototype), T = new Map([['t_09_09', tile(9, 9)], ['t_08_09', tile(8, 9)], ['t_08_08', tile(8, 8)]]);
Object.assign(w, { tiles: T, viewDist: 520, cullAt: null, far: null });
const eye = new THREE.Vector3((S.from[0] - 8) * 1000, S.from[2], -(S.from[1] - 9) * 1000), shown = () => [...T].map(([k, e]) => k.slice(2) + (e.group.visible ? '+' : '-')).join(' ');
w.cull(eye); const own = shown(); say('as a phone draws: most of the town is too far away', own.includes('08_09-'), own);
const src = fs.readFileSync(path.join(HERE, 'src/main.js'), 'utf8'), m = Number((/WIDE_M = (\d+)/.exec(src) || [])[1]);
say('main.js asks for the wide look in the opening\'s shot over the river, for the town and the open land', m > 1700 && /world\.cull\(camera\.position, wide\)/.test(src) && /camera, wide \|\| looks\.T\.viewDist\)/.test(src), m);
w.cull(eye, m); say('the wide look: every tile of the town is there', !shown().includes('-') && [...T.values()].every((e) => e.vis.every(Boolean)), shown());
w.cull(eye); say('the next picture from the same place is the phone\'s own again', shown() === own, shown());
process.exit(bad ? 1 : 0);
