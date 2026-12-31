// Halls, stables and yards round a man who is set down among them, or round a chariot that a stage stands there: on a phone they come up in pieces, a few
// milliseconds of work a picture, behind the dark (scene_places.js soon, dark.js), and whatever needs them waits: the chariot is stood after them, no goal
// and no word begins before them.  Five halls round Vidura's house in one go were the longest stop of a scene.  Without a browser, the game's own code.
//   node preview/test_place_pieces.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), json = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f)));
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = { search: '', href: 'http://x/', hostname: 'x' }; globalThis.addEventListener = () => {};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
{ const C2 = new Proxy(function () {}, { get: (t, k) => (k === 'data' ? new Uint8ClampedArray(4 * 1024 * 1024) : k === Symbol.toPrimitive ? () => 0 : C2), apply: () => C2, set: () => true }), el = () => ({ style: {}, width: 64, height: 64, addEventListener() {}, removeEventListener() {}, setAttribute() {}, appendChild() {}, getContext: () => C2, classList: { add() {}, remove() {} } }); globalThis.document = { createElementNS: el, createElement: el, addEventListener() {}, body: el(), documentElement: el(), querySelector: () => null }; }
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'pieces_')), out = path.join(dir, 'o.mjs');
const CODE = `export * as THREE from 'three'; export { Game } from './src/game/game.js'; export { ActionQueue } from './src/game/mission.js'; export { ScenePlaces, SETS } from './src/game/scene_places.js'; export { isDark } from './src/game/dark.js'; export { RQ } from './src/render/quality.js'; export { makeSpec } from './src/land/spec.js'; export { LandFn } from './src/land/height.js';`;
await build({ stdin: { contents: CODE, resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', loader: { '.glsl': 'text', '.txt': 'text' }, plugins: [{ name: 'without', setup(b) { b.onResolve({ filter: /\.gen\.txt$/ }, (a) => ({ path: a.path, namespace: 'none' })); b.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: '', loader: 'text' })); } }] });
const { THREE, Game, ActionQueue, ScenePlaces, SETS, isDark, RQ, makeSpec, LandFn } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), spec = makeSpec(json('world/regions.json'), json('world/locations.json')), land = new LandFn(spec), spots = new Map(spec.spots.filter((s) => s[3]).map((s) => [s[3], { x: s[0], y: s[1] }])), LOCS = json('world/locations.json').locations;
let failed = 0; const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };
function world(at) {
  const O = spots.get(at), g = Object.create(Game.prototype), hero = V(900, 0, 900), km = (v) => ({ x: O.x + v.x / 1000, y: O.y - v.z / 1000 }), cls = new Set(), high = (v) => { const p = km(v); return land.height(p.x, p.y); };
  const own = { manifest: { characters: [], tiles: [] }, bus: { on() {}, emit() {} }, root: new THREE.Group(), origin0: O, state: { yaw: 0, camYaw: 0, pos: hero }, npcs: new Map(), props: new Map(), slots: new Map(), locs: new Map(), runner: { ctx: null }, hub: { log() {}, clock: { hour: 10 }, world: { heroId: '', playerPosition: () => km(hero) } }, cine: null,
    fadeEl: { style: {}, offsetWidth: 1, classList: { toggle: (k, on) => (on ? cls.add(k) : cls.delete(k)) } }, sys: { rawPlace: () => null, builtTile: () => false }, c: {}, world: { heightAt: high, tiles: new Map(), tileAt: () => null, land: null, toWorldKm: km }, rawLocation: (id) => spots.get(id) || null, ground: high, f0ToKm: km, progress: { chapter: 6 }, flags: { get: () => null } };
  for (const [k, value] of Object.entries(own)) Object.defineProperty(g, k, { value, writable: true, configurable: true, enumerable: true });
  const P = g.places = new ScenePlaces(g); P.walls = () => {}; P.plans = () => {}; P.life = () => {}; P.list = LOCS.filter((l) => l.set && SETS[l.set]); g.black = () => cls.has('on'); g.near = (m) => P.list.filter((l) => { const p = spots.get(l.id), k = km(hero), S = SETS[l.set]; return p && Math.hypot(p.x - k.x, p.y - k.y) * 1000 < m && (!S.state || S.state(g)); }).map((l) => l.id); return g;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// he is set down among the halls: picture after picture
async function setDown(phone, at) {
  RQ.phone = phone; const g = world(at), P = g.places; P.tick(0.033); await wait(1); const t = g.kmToF0(spots.get(at)); g.state.pos.set(t.x, t.y, t.z); const want = g.near(60), close = g.near(35), rows = [];
  for (let i = 0; i < 200; i++) { const n = P.live.size; P.tick(0.033); rows.push({ up: P.live.size - n, black: g.black(), close: close.every((id) => P.live.has(id)), all: want.every((id) => P.live.has(id)) }); if (rows[i].all && !P.rush?.length && !P.job && i > 3) break; await wait(1); }
  return { want: want.length, pictures: rows.findIndex((r) => r.all) + 1, most: Math.max(...rows.map((r) => r.up)), bare: rows.filter((r) => !r.close && !r.black).length, dark: rows.filter((r) => r.black).length, end: rows[rows.length - 1], still: isDark(g), first: rows[0] };
}
for (const at of ['loc_vidura_house', 'loc_dice_hall']) {
  const r = await setDown(true, at); check(`${at}: all that stands within 60 m of him comes up, not two in one picture`, r.want > 0 && r.end.all && r.most <= 1 && r.pictures > r.want, r);
  check(`${at}: it is dark until what is close to him stands, and light again after it`, r.bare === 0 && r.dark > 0 && r.dark <= 40 && !r.still, { bare: r.bare, dark: r.dark });
}
{ const r = await setDown(false, 'loc_vidura_house'); check('a computer sets them up at once, without the dark', r.first.all && r.dark === 0, r.first); }
// a stage stands a chariot at the palace gate, then a man: the hall there first, then the chariot, then the man; what waits is asked once
{
  RQ.phone = true; const g = world('loc_hastinapura_palace_gate_car'), P = g.places, done = [], at = spots.get('loc_hastinapura_palace_gate_car'), halls = () => P.lacking ? P.lacking(at, 90).length : -1, had = halls(); g.state.pos.copy(g.kmToF0(at)); P.at = g.state.pos.clone(); P.cine = false; P.t = 9; P.real = performance.now();
  const c = { hub: { first: (a, x) => (g.standsFirst ? g.standsFirst(a, x) : null) }, cleanup: [], resolveLocation: (id) => spots.get(id) || null, flags: g.flags }; const log = (what) => done.push([what, halls()]);
  const Q = new ActionQueue(); c.hub.log = () => {}; c.hub.world = { spawnProp: () => { log('chariot'); return 'p1'; }, despawn() {} }; c.hub.npcs = { spawn: () => { log('man'); return 'n1'; } }; c.runner = { phase: 'entering' };
  Q.start([{ do: 'spawn_prop', id: 'car', model: 'chariot_two_horse', location: 'loc_hastinapura_palace_gate_car' }, { do: 'spawn_npc', id: 'bhima', npc: 'npc_bhima', location: 'loc_hastinapura_palace_gate' }], c); const at0 = done.length; let n = 0; while (!Q.idle && n++ < 200) { P.tick(0.033); Q.pump(c); await wait(1); }
  check('a chariot is stood only when the halls round its place stand, and the stage goes on after it', had > 0 && at0 === 0 && Q.idle && done.length === 2 && done[0][0] === 'chariot' && done[0][1] === 0, { halls: had, done, pictures: n });
  g.stood = null; Q.start([{ do: 'spawn_prop', id: 'car2', model: 'chariot_two_horse', location: 'loc_hastinapura_palace_gate_car' }], c); const later = done.length, stood = !!g.stood; await wait(8); Q.pump(c); const looked = !!g.stood; await wait(8); Q.pump(c); check('where they stand already it waits two pictures: the look for its ground is a work of its own, found before it is made', later === 2 && !stood && looked && Q.idle && done.length === 3, { later, stood, looked });
}
// the people of a stage that begins in the dark: a few milliseconds of them in a picture; in the light, or on a computer, all at once; what a stage does at its end is never cut
{
  const run = (over) => { const done = [], c = { hub: { pace: 6, dark: () => true, log() {}, npcs: { spawn: (d) => { const t = performance.now(); while (performance.now() - t < 5); done.push(d); return 'n' + done.length; } }, ...over.hub }, cleanup: [], resolveLocation: () => ({ x: 0, y: 0 }), runner: { phase: over.phase || 'entering' } }, Q = new ActionQueue(), L = [...'abcdef'].map((id) => ({ do: 'spawn_npc', id, npc: 'npc_' + id, location: 'loc_x' })); Q.start(L, c); const first = done.length; let n = 0; while (!Q.idle && n++ < 50) Q.pump(c); return { first, all: done.length, pictures: n + 1 }; };
  const a = run({ hub: {} }), b = run({ hub: { dark: () => false } }), c = run({ hub: { pace: 0 } }), d = run({ hub: {}, phase: 'exiting' });
  const e = run({ hub: { dark: () => false, far: () => true } }); check('in the light those who come far from him begin a picture after the stage, a few in each', e.first === 0 && e.all === 6 && e.pictures >= 3 && e.pictures <= 7, e);
  check('the people of a stage come behind the dark in a few pictures, not in one', a.first >= 1 && a.first <= 3 && a.all === 6 && a.pictures <= 6, a); check('in the light, on a computer and at the end of a stage nothing is put off', [b, c, d].every((x) => x.first === 6 && x.pictures === 1), [b, c, d]);
}
// what a mission stood half a kilometre off is no draw while it is a speck, and is there again when he comes; a tree there stays, and a flame
{
  const { Specks } = await import('./src/game/specks.js'), put = (geo, m = new THREE.MeshStandardMaterial()) => { const o = new THREE.Mesh(geo, m), g = new THREE.Group(); g.position.set(0, 0, -500); g.add(o); g.updateMatrixWorld(true); return { obj: g, o }; };
  const L = { twig: put(new THREE.BoxGeometry(1.5, 1, 1)), ring: put(new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2)), tree: put(new THREE.SphereGeometry(3)), flame: put(new THREE.PlaneGeometry(0.4, 0.6), new THREE.MeshBasicMaterial({ transparent: true })) }, S = new Specks(), eye = new THREE.Vector3(0, 1.6, 0), there = () => { S.t = 0; S.tick(Object.values(L), eye, 0.1); return Object.keys(L).filter((k) => L[k].o.layers.mask); };
  const far = there(); eye.z = -390; const near = there(); check('a speck half a kilometre off is not drawn, a tree and a flame are; nearer all are there', far.join() === 'tree,flame' && near.length === 4, { far, near });
}
// a save's picture is read back only when the card has drawn it, never before (that held the page), and in any case at the end
{
  const { whenDrawn } = await import('./src/render/when_drawn.js'), run = (after, o = {}) => { let t = 0, at = null, looks = 0; const L = [], gl = { SYNC_STATUS: 1, SIGNALED: 2, fenceSync: () => ({}), flush() {}, deleteSync() {}, isContextLost: () => !!o.lost, getSyncParameter: () => { looks++; return t >= after ? 2 : 3; } }; whenDrawn(o.none ? null : gl, () => { at = t; }, { later: (f, ms) => L.push([t + ms, f]), now: () => t }); while (L.length && t < 1e5) { const [k, f] = L.shift(); t = k; f(); } return [at, looks]; };
  const r = [run(0), run(700), run(1e9), run(0, { none: true }), run(1e9, { lost: true })].map((x) => x[0]); check('a picture for the save is read back when it is drawn, not before, and at the latest after 5 s', r[0] <= 60 && r[1] >= 700 && r[1] <= 760 && r[2] >= 5000 && r[2] <= 5100 && r[3] === 120 && r[4] <= 60, r);
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
