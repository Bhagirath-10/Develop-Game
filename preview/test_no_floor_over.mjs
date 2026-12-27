// Nobody of the street under a built floor.  Riders, carts and walkers go on the land; the yard of the king's hall is a floor 1.8 m over it and
// lies on the border of two tiles, and world.heightAt(p, true) knows only the floors of its own tile: a rider looked out of the yard from the
// chest up, the guards on their round went under it.  The real search for a road and under() run here against such a yard.
//   node test_no_floor_over.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
Object.defineProperty(globalThis, 'navigator', { value: { webdriver: false, userAgent: 'node' }, configurable: true }); globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = { search: '', href: 'http://x/' }; globalThis.addEventListener = () => {};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ style: {}, getContext: () => ctx2d, width: 1, height: 1 }), createElementNS: () => ({ style: {}, addEventListener() {} }), querySelector: () => null, addEventListener() {}, getElementById: () => null, documentElement: { style: {} } };
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'nofloor_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs'), at = (f) => JSON.stringify(path.join(HERE, f));
fs.writeFileSync(entry, `export * as THREE from ${at('node_modules/three/build/three.module.js')}; export { CityLife } from ${at('src/game/city_life.js')}; export { Rides } from ${at('src/game/player/rides.js')};`);
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.glsl': 'text' } });
const { THREE, CityLife, Rides } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let failed = 0; const check = (w, ok) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${w}`); };

// the land at 4 m, the yard from x = 0 to 40; the world's own answer knows only its half from x = 20 on.  The game's place is moved, as in the page
const V = (x, y, z) => new THREE.Vector3(x, y, z), root = { position: V(100, 0, -50) }, yard = (x) => x > 0 && x < 40;
const world = { tiles: new Map(), toWorldKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }), tileAt: () => null, heightAt: (p, solids) => 4 + (solids && yard(p.x) && p.x >= 20 ? 1.8 : 0) };
const game = { root, ground: (v) => 4 + (yard(v.x + root.position.x) ? 1.8 : 0) };
const ride = Object.create(Rides.prototype); ride.h = { world, wallAhead: () => false, game, moves: { waterDepth: () => 0 }, state: { pos: V(0, 4, 0) } }; const z = V(0, 0, 1);
const drain = (L) => { let r; do r = L.next(); while (!r.done); return r.value; }, room = (x, cart) => !drain(ride.underFloor(V(x, 4, -20), z.clone(), 40, cart));
for (const cart of [false, true]) { const w = cart ? 'a cart' : 'a rider';
  check(`${w} has a free street beside the yard`, room(-20, cart)); check(`${w} has no road in the yard, on the side of this tile`, !room(30, cart)); check(`${w} has no road in the yard, on the side of the tile next door`, !room(10, cart)); }
check('a road that only runs into the yard is none either', drain(ride.underFloor(V(-30, 4, 0), V(1, 0, 0), 40, false)));
const free = (R) => !!R && [...Array(41).keys()].every((k) => !yard(R.a.x + (R.b.x - R.a.x) * k / 40));
for (const [x, cart] of [[10, false], [30, false], [10, true], [30, true]]) { const R = ride.findRoad(V(x, 4, 0), 24, cart); check(`${cart ? 'a carter' : 'a rider'} looked for in the yard (x ${x}) gets a road, and outside it`, free(R)); }
const city = Object.create(CityLife.prototype); city.c = { game: () => game }; city.world = world; city.tiles = new Map(); city.toScene = (x, y, o = V()) => o.set(x, 0, -y);
check('a walker may go in the street', !city.under(-20, 0) && city.open(-20, 0, -20, 30)); check('a walker does not go under the yard, on the side of this tile', city.under(30, 0));
check('a walker does not go under the yard, on the side of the tile next door', city.under(10, 0) && !city.open(-10, 0, 12, 0));
city.c = { game: () => null }; check('without a game he asks the world, as before', city.under(30, 0) && !city.under(-20, 0));
console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
