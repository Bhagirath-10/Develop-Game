// The living street without a browser: the real rules and the real walking (src/game/city_life.js) on the capital's own
// placements, with boxes for the houses and stick people, so ten minutes of the street are checked in some seconds:
// nobody appears or vanishes where the hero looks, nobody in a wall, a stall, a tree or another, nobody stuck, all by
// day and night, on foot and on a horse.        node preview/test_city_sim.mjs [CITY_TILES=<assets/tiles>] [CITY_MAP=<file.svg>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)); const TILES = process.env.CITY_TILES || [process.env.TILES, path.join(HERE, 'site/assets/tiles'), '/home/user/helpers/phone_site/assets/tiles'].find((d) => d && fs.existsSync(`${d}/t_08_09/t_08_09_placements.json`)) || path.join(HERE, 'site/assets/tiles');
if (!fs.existsSync(`${TILES}/t_08_09/t_08_09_placements.json`)) { console.log((process.env.CI ? 'FAIL' : 'SKIP') + ' the town is not at hand, nothing was asked: ' + TILES); process.exit(process.env.CI ? 1 : 0); }          // (on GitHub a check that asked nothing is no pass)
Object.defineProperty(globalThis, 'navigator', { value: { webdriver: false, userAgent: 'node' }, configurable: true }); globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = { search: '', href: 'http://x/' }; globalThis.addEventListener = () => {};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ style: {}, getContext: () => ctx2d, width: 1, height: 1 }), createElementNS: () => ({ style: {}, addEventListener() {} }), querySelector: () => null, addEventListener() {}, getElementById: () => null, documentElement: { style: {} } };
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'citysim_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs');
fs.writeFileSync(entry, `export * as THREE from ${JSON.stringify(path.join(HERE, 'node_modules/three/build/three.module.js'))}; export { CityLife } from ${JSON.stringify(path.join(HERE, 'src/game/city_life.js'))}; export * as R from ${JSON.stringify(path.join(HERE, 'src/game/city_rules.js'))}; export { LandTowns } from ${JSON.stringify(path.join(HERE, 'src/land/towns.js'))}; export { LandFn } from ${JSON.stringify(path.join(HERE, 'src/land/height.js'))}; export { makeSpec } from ${JSON.stringify(path.join(HERE, 'src/land/spec.js'))};`);
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.glsl': 'text' } });
const { THREE, CityLife, R, LandTowns, LandFn, makeSpec } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let failed = 0; const check = (w, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${w}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 700) : ''}`); };
let seed = Number(process.env.CITY_SEED) || 11; Math.random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };

// ---- the town: the placements' houses as boxes, flat ground
const O = { x: 8, y: 9 }, NONE = new Map(); let LAND = null, fn = null; const tiles = new Map(), G = 4;
for (const [x, y] of [[8, 9], [9, 9]]) {
  const id = `t_0${x}_0${y}`, place = JSON.parse(fs.readFileSync(`${TILES}/${id}/${id}_placements.json`)); const group = { position: new THREE.Vector3((x - O.x) * 1000, 0, -(y - O.y) * 1000) };
  const pos = [], ix = []; for (const b of place.buildings) if (b.box) { const g = new THREE.BoxGeometry(b.box[2] - b.box[0], 7, b.box[3] - b.box[1]).translate((b.box[0] + b.box[2]) / 2, G + 3.5, -(b.box[1] + b.box[3]) / 2); const n = pos.length / 3; pos.push(...g.attributes.position.array); for (const i of g.index.array) ix.push(i + n); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ix); const collider = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: 2 })); collider.position.copy(group.position); collider.updateMatrixWorld(true); tiles.set(id, { tile: { x, y, id }, place, group, collider, S: R.solidsOf({ buildings: place.buildings.filter((b) => b.box) }, x * 1000, y * 1000), T: R.solidsOf({ trees: place.trees }, x * 1000, y * 1000) });
}
const tileOf = (p) => { if (LAND) return null; const x = p.x + 8000, y = 9000 - p.z; for (const e of tiles.values()) if (x >= e.tile.x * 1000 && x < e.tile.x * 1000 + 1000 && y >= e.tile.y * 1000 && y < e.tile.y * 1000 + 1000) return [e, x, y]; return null; };
const root = new THREE.Group(); const world = { origin: O, tiles, root, animals: null, tileAt: () => null, heightAt: (p, solid) => { if (LAND) return fn.height(O.x + p.x / 1000, O.y - p.z / 1000); const e = tileOf(p); if (!e) return null; return solid && e[0].S.room(e[1], e[2]) < 0 ? G + 7 : G; } };
const ray = new THREE.Raycaster(); const wallAhead = (p, d, l) => { if (LAND) return LAND.towns.wallAhead(p, d, l); const e = tileOf(p); if (!e) return null; ray.set(new THREE.Vector3(p.x, p.y + 1, p.z), d); ray.far = l + 0.3; const h = ray.intersectObject(e[0].collider, false)[0]; return h ? h.face.normal : null; };
const treeAt = (p, pad = 0) => { const e = tileOf(p); return e && e[0].T.room(e[1], e[2]) < pad ? 'tree' : null; };
const rigOf = () => { const r = new THREE.Group(), bones = {}; let up = r; for (const [n, y] of [['DEF-spine.003', 1.35], ['DEF-spine.006', 1.55], ['DEF-upper_arm.R', 1.4], ['DEF-forearm.R', 1.15], ['DEF-hand.R', 0.9], ['DEF-upper_arm.L', 1.4], ['DEF-forearm.L', 1.15], ['DEF-hand.L', 0.9]]) { const b = new THREE.Bone(); b.position.set(0, y, 0); up.add(b); bones[n] = b; } up = null; return { root: r, bones, height: 1.72, footY: 0, rest: {}, detail: [] }; };

// the land's own plan (src/land): its towns, villages, roads and heights
const W0 = path.join(HERE, '../game/world'), json = (f) => JSON.parse(fs.readFileSync(path.join(W0, f)));
function landAt(x, y) {
  if (!fn) { const spec = makeSpec(json('regions.json'), json('locations.json')); fn = new LandFn(spec); fn.spec = spec; }
  O.x = Math.floor(x); O.y = Math.floor(y); world.tiles = NONE; const towns = new LandTowns({ world, fn, spec: fn.spec, group: new THREE.Group(), phone: true }); for (let i = 0; i < 40; i++) towns.update({ x, y }); LAND = world.land = { towns, spec: fn.spec };
}
function cityAt() { O.x = 8; O.y = 9; world.tiles = tiles; LAND = null; world.land = null; }
export async function run(name, o) { if (process.env.CITY_ONLY && !name.includes(process.env.CITY_ONLY)) return null; return run1(name, o); }
async function run1(name, { at, land = false, hour, secs, drive, dt = 1 / 30, n = 13, min = 5, close = 0, picture = 0, none = false }) {
  if (land) landAt(at[0], at[1]); else cityAt(); const G0 = () => (LAND ? world.heightAt(state.pos) : G);
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 2000); camera.userData.pxScale = 0.5; const state = { pos: new THREE.Vector3(), yaw: Math.PI, speed: 0 }; const g = { npcs: new Map(), bus: { on() {}, emit() {} }, params: new URLSearchParams(`city=${n}`), hour, hud: { lang: 'en' }, root: { position: new THREE.Vector3() }, flags: null, onGround: (v) => v, bump: () => null };
  const h = { update() {}, shift() {}, c: { walkers: () => [] }, bumpInto: () => null, social: { nearest: () => null, say() {} }, mount: { riding: false }, actorFor: (k, r) => ({ id: k, ref: r }), lang: () => 'en', toast() {} };
  const C = new CityLife(g, h, { world, state, camera, manifest: { hero: 'p_sainik', characters: ['o_armoury_master', 'o_bahu', 'p_bhanu', 'p_sainik', 'p_vasanti'].map((id) => ({ id, glb: id })) }, base: '', loadCharacter: async () => rigOf(), wallAhead, treeAt, timeName: () => 'x', looks: { T: { phone: true }, phoneStep: 0, tier: 'phone' } });
  let [x, y, deg] = at; state.pos.set((x - O.x) * 1000, G, (O.y - y) * 1000); state.pos.y = G0(); state.yaw = Math.PI - (deg * Math.PI) / 180; let camYaw = state.yaw;
  const cam = () => { camYaw += Math.atan2(Math.sin(state.yaw - camYaw), Math.cos(state.yaw - camYaw)) * 0.12; camera.position.set(state.pos.x - Math.sin(camYaw) * 3.6, (state.pos.y = G0()) + 2.1, state.pos.z - Math.cos(camYaw) * 3.6); camera.lookAt(state.pos.x, state.pos.y + 1.5, state.pos.z); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); };
  // (inPicture remembers the frame by the clock: the clock is the simulation's)
  let clock = 1; const real = performance.now.bind(performance); Object.defineProperty(performance, 'now', { value: () => clock, configurable: true, writable: true });
  cam(); for (let i = 0; i < 40; i++) { clock += 20; h.update(0.02); await new Promise((r) => setImmediate(r)); } C.fill('jump');
  const W = { pops: [], wall: [], one: [], stuck: [], min: 99, sum: 0, frames: 0, view: 0, roles: {}, path: [], hero: [] }; const N = Math.round(secs / dt); let ms = 0;
  for (let i = 0; i < N; i++) {
    clock += dt * 1000; if (drive) drive(state, h, i * dt, dt, C); cam(); const before = new Map(C.live.map((m) => [m, m.obj.position.clone()])); const f = C.stat.fills, filling = C.t < C.fillUntil; const a = real(), m0 = process.env.CITY_HEAP ? process.memoryUsage().heapUsed : 0; h.update(dt); if (m0) { const m1 = process.memoryUsage().heapUsed - m0; if (m1 > 0) { W.heap = (W.heap || 0) + m1; (W.heaps || (W.heaps = [])).push(m1); } } ms += real() - a; const fresh = filling || C.t < C.fillUntil || f !== C.stat.fills; if (i % 30 === 0) await new Promise((r) => setImmediate(r));
    if (i * dt < 1) continue; W.frames++; W.sum += C.live.length; W.min = Math.min(W.min, C.live.length);
    clock += 0.01; for (const m of C.live) if (!before.has(m) && !fresh && !C.unseen(m.obj.position, m.sitting ? 0.95 : 1.75, 0.5)) W.pops.push(['in', m.role, +(i * dt).toFixed(1)]);
    for (const [m, p] of before) if (!C.live.includes(m) && !fresh && !C.unseen(p, m.sitting ? 0.95 : 1.75, 0.5)) W.pops.push(['out', m.role, +(i * dt).toFixed(1)]);
    for (const m of C.live) {
      const p = m.obj.position, s = m.tl, o = s.post; if (i % 10 === 0 && !C.hidden(p, 0.4)) { W.view++; if (Math.hypot(p.x - state.pos.x, p.z - state.pos.z) < 40) W.close = (W.close || 0) + 1; } W.roles[m.role] = (W.roles[m.role] || 0) + dt; const r = C.net.room(C.wx(p), C.wy(p), o ? o.ex : undefined, o ? o.ey : undefined); if (r < 0.12) W.wall.push([m.role, s.mode, +r.toFixed(2), Math.round(C.wx(p)), Math.round(C.wy(p))]);
      for (const q of C.live) if (q !== m && Math.hypot(q.obj.position.x - p.x, q.obj.position.z - p.z) < 0.42) W.one.push([m.role, s.mode, q.role, q.tl.mode, +(i * dt).toFixed(1)]);
      if (s.mode === 'street') { m.standT = s.v < 0.15 && s.waitH === 0 ? (m.standT || 0) + dt : 0; if (m.standT > 6) { W.stuck.push([m.role, Math.round(C.wx(p)), Math.round(C.wy(p)), +(i * dt).toFixed(0)]); m.standT = 0; } } else m.standT = 0;
      if (i % 8 === 0 && s.mode === 'street') W.path.push([m.i, C.wx(p), C.wy(p)]);
    }
    if (process.env.CITY_LOG && i % 150 === 0) console.log(Math.round(i * dt), Math.round(C.wx(state.pos)), Math.round(C.wy(state.pos)), +state.yaw.toFixed(1), 'from', C.from && [Math.round(C.from.x), Math.round(C.from.y)], 'sight', C.sight, C.live.map((m) => `${m.role[0]}${m.tl.draw ? '>' : ''}${m.tl.mode === 'post' ? '#' : ''}${Math.round(C.wx(m.obj.position))},${Math.round(C.wy(m.obj.position))}${C.hidden(m.obj.position, 0.4) ? '' : '*'}`).join(' '));
    if (i % 8 === 0) W.hero.push([C.wx(state.pos), C.wy(state.pos)]);
  }
  Object.defineProperty(performance, 'now', { value: real, configurable: true, writable: true });
  const info = { people: +(W.sum / W.frames).toFixed(1), least: W.min, want: C.wanted, inPicture: +(W.view / (W.frames / 10)).toFixed(1), ...(W.heaps ? { kbFrame: +(W.heap / W.heaps.length / 1024).toFixed(1), kbMedian: +(W.heaps.sort((x, y) => x - y)[W.heaps.length >> 1] / 1024).toFixed(1) } : {}), close: +((W.close || 0) / (W.frames / 10)).toFixed(1), ...C.stat, ms: +(ms / N).toFixed(3) }; console.log(`-- ${name}`, JSON.stringify(info), Object.entries(W.roles).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v)}`).join(', '));
  check(`${name}: nobody appears or vanishes in view`, !W.pops.length, W.pops.slice(0, 6)); check(`${name}: nobody in a wall or a thing`, !W.wall.length, [W.wall.length, ...W.wall.slice(0, 4)]); check(`${name}: nobody in another`, !W.one.length, [W.one.length, ...W.one.slice(0, 4)]);
  check(`${name}: nobody stands stuck on the street`, W.stuck.length <= Math.ceil(secs / 60), W.stuck.slice(0, 6)); if (none) check(`${name}: nobody there`, info.people === 0, info.people); else check(`${name}: enough people`, info.people >= min, info.people); if (picture) check(`${name}: enough of them in the picture`, W.view / (W.frames / 10) >= picture, info.inPicture); if (close) check(`${name}: enough of them close before him`, (W.close || 0) / (W.frames / 10) >= close, info.close); return { C, W };
}
const walkAlong = (pts, v) => { let k = 0; return (s, h, t, dt) => { const [x, y] = pts[k % pts.length]; const tx = x - O.x * 1000, tz = O.y * 1000 - y; const dx = tx - s.pos.x, dz = tz - s.pos.z, d = Math.hypot(dx, dz); if (d < 1.5) { k++; return; } const w = Math.atan2(dx, dz); s.yaw += Math.max(-3 * dt, Math.min(3 * dt, Math.atan2(Math.sin(w - s.yaw), Math.cos(w - s.yaw)))); s.speed = v; s.pos.x += Math.sin(s.yaw) * v * dt; s.pos.z += Math.cos(s.yaw) * v * dt; if (h.mount.riding) { h.mount.horse.pos.copy(s.pos); h.mount.horse.yaw = s.yaw; h.mount.horse.speed = v; } }; };
const riding = (w) => (s, h, t, dt) => { if (!h.mount.riding) h.mount = { riding: true, horse: { pos: s.pos.clone(), yaw: s.yaw, speed: 0 } }; w(s, h, t, dt); };
landAt(7, 7.8); const ROAD = fn.spec.roads.find((r) => r.id === 'road_hastina_indraprastha').pts.filter((q) => q[1] < 8.1 && q[1] > 7.3); cityAt();
const RING = [[9000, 9239], [9000, 9367], [8841, 9367], [8841, 9239]];
const L = {
  stand: await run('stands in the market', { at: [8.998, 9.33, 0], hour: 9, secs: 150, min: 9, close: 6 }),
  // (picture: how many he sees, the mean; close: those within 40 m)
  few: await run('stands in the market with ten', { at: [8.998, 9.27, 0], hour: 9, secs: 150, min: 7, n: 10, picture: 6, close: 4.5 }),
  walk: await run('walks round the blocks', { at: [8.998, 9.25, 0], hour: 10, secs: 240, min: 8, close: 3, drive: walkAlong(RING, 1.5) }),
  run: await run('runs round the blocks', { at: [8.998, 9.25, 0], hour: 16, secs: 150, min: 7, drive: walkAlong(RING, 4.5) }),
  main: await run('runs up and down the market street', { at: [8.998, 9.20, 0], hour: 10, secs: 150, min: 7, close: 1.5, n: 12, drive: walkAlong([[8999, 9205], [8999, 9440]], 5.5) }),
  ride: await run('rides through', { at: [8.998, 9.25, 0], hour: 10, secs: 120, min: 5, drive: riding(walkAlong(RING, 9)) }),
  gallop: await run('gallops up and down the market street', { at: [8.998, 9.20, 0], hour: 10, secs: 120, min: 7, n: 12, drive: riding(walkAlong([[8999, 9205], [8999, 9460]], 12)) }),
  night: await run('at night', { at: [8.998, 9.33, 0], hour: 23, secs: 120, min: 2 }),
  town: await run('stands in the market of Varanavata', { land: true, at: [7.3, 9.552, 0], hour: 9, secs: 90, min: 6, close: 4 }),
  townw: await run('walks through Varanavata', { land: true, at: [7.3, 9.45, 0], hour: 10, secs: 150, min: 5, close: 2, drive: walkAlong([[7300, 9450], [7300, 9560], [7354, 9560], [7354, 9490]], 1.5) }),
  village: await run('stands in the village Hindon-grama', { land: true, at: [7.104, 8.391, 0], hour: 9, secs: 120, min: 4, close: 2 }),
  villagew: await run('walks through the village', { land: true, at: [7.1, 8.32, 0], hour: 16, secs: 120, min: 3, close: 0.8, drive: walkAlong([[7104, 8330], [7104, 8460]], 1.5) }),
  road: await run('rides on the road', { land: true, at: [...ROAD[0], 0], hour: 10, secs: 90, min: 0.6, drive: riding(walkAlong(ROAD.map(([x, y]) => [x * 1000, y * 1000]), 7)) }),
  open: await run('stands on open land', { land: true, at: [12.45, 9.75, 0], hour: 10, secs: 30, min: 0, none: true }),
  gate: await run('at the north gate', { at: [8.969, 9.87, 0], hour: 9, secs: 90, min: 6 }),
};
if (process.env.CITY_MAP) {
  const { C, W } = L[process.env.CITY_RUN || 'walk']; const xs = [8780, 9060], ys = [9200, 9470]; const X = (x) => (x - xs[0]) * 4, Y = (y) => (ys[1] - y) * 4; const s = [`<svg xmlns="http://www.w3.org/2000/svg" width="${X(xs[1])}" height="${Y(ys[0])}"><rect width="100%" height="100%" fill="#eee"/>`];
  for (const t of C.tiles.values()) { const seen = new Set(); for (const l of t.S.bins.values()) for (const o of l) { if (seen.has(o)) continue; seen.add(o); if (o.length === 8) { s.push(`<rect x="${o[4] * 4}" y="${-o[7] * 4}" width="${(o[6] - o[4]) * 4}" height="${(o[7] - o[5]) * 4}" fill="#c96" transform="translate(${X(o[0])} ${Y(o[1])}) rotate(${-Math.atan2(o[3], o[2]) * 57.2958})"/>`); } else if (o.length === 4) s.push(`<rect x="${X(o[0])}" y="${Y(o[3])}" width="${(o[2] - o[0]) * 4}" height="${(o[3] - o[1]) * 4}" fill="#bba"/>`); else s.push(`<circle cx="${X(o[0])}" cy="${Y(o[1])}" r="${o[2] * 4}" fill="#8a8"/>`); } }
  const c = ['#d00', '#00d', '#080', '#a0a', '#a60', '#088', '#000', '#f60', '#60f', '#840', '#06a', '#a06', '#555']; for (const [i, x, y] of W.path) s.push(`<circle cx="${X(x)}" cy="${Y(y)}" r="1.6" fill="${c[i % 13]}"/>`); for (const [x, y] of W.hero) s.push(`<circle cx="${X(x)}" cy="${Y(y)}" r="2.6" fill="none" stroke="#f0f"/>`); fs.writeFileSync(process.env.CITY_MAP, s.join('') + '</svg>');
}
// ---- the market's morning: he is there when the night ends.  Every stall that opens has its seller (the first dozen took all the places: those from 75 m on had goods and nobody all day)
if (!process.env.CITY_ONLY) {
  cityAt(); const at = [8.9975, 9.26]; const state = { pos: new THREE.Vector3((at[0] - O.x) * 1000, G, (O.y - at[1]) * 1000), yaw: Math.PI, speed: 0 }, camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 2000); camera.userData.pxScale = 0.5; camera.position.set(state.pos.x, G + 2, state.pos.z + 3.6); camera.lookAt(state.pos.x, G + 1.5, state.pos.z); camera.updateMatrixWorld();
  const g = { npcs: new Map(), bus: { on() {}, emit() {} }, params: new URLSearchParams('city=12'), hour: 22, hud: { lang: 'en' }, root: { position: new THREE.Vector3() }, flags: null, onGround: (v) => v, bump: () => null }, h = { update() {}, shift() {}, c: { walkers: () => [] }, bumpInto: () => null, social: { nearest: () => null, say() {} }, mount: { riding: false }, actorFor: (k, r) => ({ id: k, ref: r }), lang: () => 'en', toast() {} };
  const C = new CityLife(g, h, { world, state, camera, manifest: { hero: 'p_sainik', characters: ['o_armoury_master', 'o_bahu', 'p_bhanu', 'p_sainik', 'p_vasanti'].map((id) => ({ id, glb: id })) }, base: '', loadCharacter: async () => rigOf(), wallAhead, treeAt, timeName: () => 'x', looks: { T: { phone: true }, phoneStep: 1, tier: 'phone' } });
  for (let i = 0; i < 40; i++) { h.update(0.02); await new Promise((r) => setImmediate(r)); }
  // (its people as numbers only: no body is made here)
  const F = C.folk, none = () => {}; F.S = { mesh: { add: none }, add: () => ({ lod: -1 }), remove: none, set: none, put: none }; for (const [id, cls] of [['o_bahu', 'woman'], ['p_bhanu', 'man'], ['p_sainik', 'man'], ['o_armoury_master', 'old']]) F.kits.set(id, { id, cls });
  const sold = () => { const l = [...F.sites.values()].filter((s) => s.open && !s.shut); return { stalls: l.length, nobody: l.filter((s) => !s.people.some((p) => p.role === 'seller')).map((s) => [Math.round(s.x), Math.round(s.y)]), people: F.people.length, most: F.most() }; };
  for (const [name, soon] of [['he comes there with the morning', true], ['the morning comes while he looks along the street', false]]) {
    g.hour = 22; C.fillUntil = 1e9; F.findSites(); const night = [...F.sites.values()].filter((s) => s.open).length; g.hour = 9; C.fillUntil = soon ? 1e9 : -1; F.findSites(); const q = sold(); check(`market, ${name}: every open stall has its seller`, night === 0 && q.stalls >= (soon ? 15 : 5) && !q.nobody.length && q.people <= q.most, { open_at_night: night, ...q });
  }
}
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
