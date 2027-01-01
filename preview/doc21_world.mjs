// For the checks without a browser (test_doc21.mjs): the page's own code bundled for node, with one repair of the list
// taken out when asked, and a small world of two map pieces, or the town's real ones when they are at hand.
import fs from 'node:fs';
import os from 'node:os';
import { freeLanes } from './src/land/street_lanes.js';          // (its own import: a test with a list of its own has the free streets too)
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, 'src');
const el = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => el(), querySelectorAll: () => [], offsetWidth: 0,
  getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : /Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : /ImageData/.test(String(k)) ? () => ({ data: new Uint8ClampedArray(4 * 65536) }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}), set: (t, k, v) => ((t[k] = v), true) }) });
const G = globalThis; G.self = G; G.window = G; G.addEventListener = () => {}; G.removeEventListener = () => {}; G.innerWidth = 800; G.innerHeight = 360;
G.document = { createElement: el, createElementNS: el, getElementById: () => null, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], body: el(), head: el(), documentElement: el() };
G.location = { search: '', href: 'http://x/', hostname: 'x' }; G.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; G.matchMedia = () => ({ matches: false, addEventListener() {} });
G.requestAnimationFrame ??= () => 0; G.navigator ??= { webdriver: true, userAgent: 'node' };

const between = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('main.js has changed: "' + (i < 0 ? a : b) + '" is not there'); return s.slice(i, j); };
// cut: [file (under src), what it says now, what it said before the repair]: must be there once
export async function code(cut = null) {
  let main = fs.readFileSync(path.join(SRC, 'main.js'), 'utf8'), used = false;
  const swap = (s, file) => { if (!cut) return s; for (const [f, a, b] of cut) if (f === file) { if (s.split(a).length !== 2) throw new Error(`the repair is not found once in ${file}: ${a}`); s = s.replace(a, () => b); used = true; } return s; };
  main = swap(main, 'main.js');
  const near = between(main, 'function solidsNear(p) {', '// floating origin\nfunction recentre'), free = between(main, 'function clearAround(q, room) {', '// ---------------------------------------------------------------- input'), cams = between(main, 'const camTarget = new THREE.Vector3();', '// who is drawn though he stands between');
  // main.js starts the page when it is read: only these two parts of it are taken, as they are written there
  const parts = `import * as THREE from 'three'; import { NearHide, WallSwing, EaveDrop, UnderEaves, camFloor, keepSide, sideRoom, headRoom, twoFaced, ON_FOOT, ON_CAR } from ${J('game/camclear.js')}; import { collidersNear } from ${J('game/near_walls.js')}; import { landRoom } from ${J('game/ways_land.js')}; import { crownLimit } from ${J('game/player/mountcollide.js')};
    const setSight = () => {}, leafCut = () => {}, crownsBy = () => [], setFov = () => {}; export function near({ world, land = null, solid = null, state = null, game = null }) { const STEP_UP = 0.65, ray = new THREE.Raycaster(); ray.firstHitOnly = true; const indoor = { on: null }, roomAt = () => null, floorY = () => 0, bumpRoom = () => false;\n${near}\n${free}\nreturn { solidsNear, floorAt, wallAhead, freeSpot }; }
    export function follow({ state, camera, world, land = null, ctl = null, game = null, feel = null, solidsNear }) { const ray = new THREE.Raycaster(); ray.firstHitOnly = true; const looks = {}, npcs = [], tune = { shake: 0, motion: 0 }, manifest = { speeds_mps: { walk: 1.4, run: 4.2 } };\n${cams}\nreturn { updateCamera, cam }; }`;
  const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'doc21_')), entry = path.join(dir, 'e.js'), page = path.join(dir, 'main_parts.js'), out = path.join(dir, 'o.mjs');
  fs.writeFileSync(page, parts);
  fs.writeFileSync(entry, `export * as THREE from 'three'; export * as main from ${JSON.stringify(page)}; export { World, freeRoots } from ${J('world.js')}; export { Game } from ${J('game/game.js')}; export * as economy from ${J('game/economy.js')}; export { Moves } from ${J('game/player/moves.js')}; export { HeroControl } from ${J('game/player/hero.js')};
    export { bigProp } from ${J('game/big_scenes.js')}; export { ArrowFlight, aimDirection } from ${J('game/archery.js')}; export { FairFight } from ${J('game/player/fair_fight.js')}; export { FoesCome } from ${J('game/foes_come.js')}; export { roleOf } from ${J('game/acting_rules.js')}; export { MissionCtx, spawn } from ${J('game/mission.js')};
    export { Solid } from ${J('game/solid.js')}; export { Apart, apartSpots } from ${J('game/apart.js')}; export { EarlyGround } from ${J('game/early_ground.js')}; export * as foeCar from ${J('game/player/foe_car.js')}; export { stillAhead } from ${J('game/race_lane.js')}; export { Mount } from ${J('game/player/mount.js')}; export { Rides } from ${J('game/player/rides.js')}; export { solidAt } from ${J('game/player/mountcollide.js')}; export { Witnesses } from ${J('game/player/heat_witness.js')}; export { Patra } from ${J('ui/patra.js')}; export { LETTERS } from ${J('ui/patra_words.js')}; export * as layout from ${J('ui/touch_layout.js')}; export { NearHide, twoFaced } from ${J('game/camclear.js')}; export { MissionWorld, placesOfNow } from ${J('game/systems.js')}; export { Ways } from ${J('game/ways.js')}; export { LandTowns } from ${J('land/towns.js')}; export { LandFn } from ${J('land/height.js')}; export { LandRoads } from ${J('land/roads.js')}; export { LandNav } from ${J('game/nav_land.js')}; export { Headway } from ${J('game/headway.js')}; export { Acting } from ${J('game/acting.js')}; export { Nav, bars } from ${J('game/nav.js')}; export * as setDown from ${J('game/set_down.js')}; export { bumpSolid } from ${J('game/player/mountcollide.js')}; export { carWay } from ${J('game/autopilot_car.js')}; export { Social } from ${J('game/player/social.js')}; export { Settled } from ${J('game/settled.js')}; export { WalledIn } from ${J('game/walled_in.js')}; export { ComingGround } from ${J('game/coming_ground.js')}; export { content } from ${J('ui/content.js')}; export { Feet } from ${J('game/autopilot_walk.js')}; export { OBJECTIVES } from ${J('game/mission.js')}; export { ScenePlaces, SETS, Maker } from ${J('game/scene_places.js')}; export { SHAPES, plainProp, piecesOf } from ${J('game/prop_plain.js')}; export { Loads } from ${J('game/loads.js')}; export { openPalace } from ${J('render/doorways.js')}; export { Tactics } from ${J('game/player/tactics.js')}; export * as sight from ${J('game/player/sight.js')}; export { makeSpec } from ${J('land/spec.js')}; export { Radar } from ${J('ui/radar.js')}; export { TileMapPainter } from ${J('ui/mappaint.js')}; export { Dangers } from ${J('game/dangers.js')};
    export { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'; export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; export { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'; export { positions } from ${J('render/bvh.js')}; export { openNow } from ${J('land/open_ground.js')}; export { dressTown, dressWalls, townPost } from ${J('game/town_districts.js')}; export { freeLanes, streetsOf } from ${J('land/street_lanes.js')}; export { PROP_R } from ${J('game/player/mountcollide.js')};`);
  try {
    await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.txt': 'text', '.glsl': 'text' },
      plugins: [{ name: 'cut', setup(b) { b.onLoad({ filter: /\.js$/ }, (a) => (cut && a.path.startsWith(SRC) ? { contents: swap(fs.readFileSync(a.path, 'utf8'), path.relative(SRC, a.path)), loader: 'js' } : undefined)); } }] });
    if (cut && !used) throw new Error('the repair to take out was not met'); return await import(pathToFileURL(out));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const J = (f) => JSON.stringify(path.join(SRC, f));

// ---- the world: World's own tileAt / heightAt / recentre on the tiles given
export function worldOf(M, entries, origin = { x: 8, y: 9 }) {
  const w = Object.create(M.World.prototype); Object.assign(w, { tiles: new Map(), origin: { ...origin }, ray: new M.THREE.Raycaster(), land: null, props: null, animals: null, root: new M.THREE.Group(), m: { tiles: [] } }); w.ray.firstHitOnly = true;
  for (const e of entries) { e.group.add(e.ground); if (e.collider) e.group.add(e.collider); for (const m of [e.ground, e.collider]) if (m && !m.geometry.boundsTree) m.geometry.computeBoundsTree(); w.tiles.set(e.tile.id, e); w.placeTile(e); }
  return w;
}
// a made tile: ground heights by h(x, y) (metres east, north in the tile), walls as boxes [x, y, wide, deep, z0, z1]
export function madeTile(M, x, y, h, boxes = [], place = {}, step = 10) {
  const T = M.THREE, geo = new T.PlaneGeometry(1000, 1000, 1000 / step, 1000 / step).rotateX(-Math.PI / 2).translate(500, 0, -500), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), -p.getZ(i)));
  const mesh = (g) => new T.Mesh(g, new T.MeshBasicMaterial()), col = boxes.length ? mesh(M.mergeGeometries(boxes.map(([bx, by, w, d, z0, z1]) => new T.BoxGeometry(w, z1 - z0, d).translate(bx, (z0 + z1) / 2, -by)))) : null;
  return { tile: { x, y, id: `t_${x}_${y}` }, group: new T.Group(), ground: mesh(geo), collider: col, place: { trees: [], life: [], dressSolids: [], ...place } };
}
// the town's real tiles (assets/tiles of a built page): ground and walls as world.js loadTile makes them; null: not at hand
// the built tiles of the page: nine on GitHub's, the first four in the phone's pack (those not there are left out)
export const BUILT = ['t_08_09', 't_09_09', 't_08_10', 't_09_10', 't_06_09', 't_07_08', 't_07_09', 't_08_08', 't_09_08'];
const there = (d, i) => fs.existsSync(path.join(d, i, `${i}_placements.json`));
// the folder with the first of these tiles that is there. On GitHub (CI is set) a check without the towns asked nothing: it FAILS;
// on a desk a note is enough, and in the job that has no page at all (tests.yml says so with NO_TOWNS)
export function tilesAt(ids = BUILT) {
  const all = process.env.TILES ? [process.env.TILES] : [path.join(HERE, 'site/assets/tiles'), path.join(HERE, 'dist/assets/tiles'), '/home/user/helpers/phone_site/assets/tiles'], at = all.find((d) => ids.some((i) => there(d, i))) || null;
  if (!at && process.env.NO_TOWNS && !tilesAt.said) { tilesAt.said = true; console.log("NOT ASKED: the towns' real tiles are not in this job (NO_TOWNS); the checks of the towns run in systems.yml"); }
  if (!at && process.env.CI && !process.env.NO_TOWNS) { console.log(`FAIL the towns' real tiles are not on this page, nothing was asked of them (looked in ${all.join(', ')})`); process.exit(1); }
  return at;
}
// (all: and every other tile that is there)
// (Hastinapura with its districts, game/town_districts.js, as the page has it; PLAINTOWN=1: without them)
export async function realTiles(M, ids, all = false, plain = process.env.PLAINTOWN === '1') {
  const at = tilesAt(ids); if (!at) return null; const gone = ids.filter((i) => !there(at, i)); ids = ids.filter((i) => there(at, i)); if (gone.length && !realTiles.said) console.log(`   not on this page: ${gone.join(' ')}`); if (!realTiles.said) { realTiles.said = true; console.log(`   tiles: ${ids.join(' ')}`); }
  await M.MeshoptDecoder.ready; const T = M.THREE, NOT = ['river', 'water', 'moat', 'road', 'yard', 'crop'];
  const load = async (f) => {          // (without its pictures: node has none)
    const b = fs.readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)); for (const k of ['images', 'textures', 'samplers']) delete j[k]; j.materials = (j.materials || []).map((m) => ({ name: m.name }));
    for (const k of ['extensionsUsed', 'extensionsRequired']) if (j[k]) j[k] = j[k].filter((e) => !/texture/i.test(e));
    let s = Buffer.from(JSON.stringify(j)); s = Buffer.concat([s, Buffer.alloc((4 - s.length % 4) % 4, 32)]); const rest = b.subarray(20 + n), o = Buffer.alloc(20 + s.length + rest.length); b.copy(o, 0, 0, 20); o.writeUInt32LE(o.length, 8); o.writeUInt32LE(s.length, 12); s.copy(o, 20); rest.copy(o, 20 + s.length);
    const L = new M.GLTFLoader(); L.setMeshoptDecoder(M.MeshoptDecoder); return (await L.parseAsync(o.buffer.slice(o.byteOffset, o.byteOffset + o.length), '')).scene;
  };
  if (all) ids = [...ids, ...fs.readdirSync(at).filter((d) => /^t_\d+_\d+$/.test(d) && !ids.includes(d) && fs.existsSync(path.join(at, d, `${d}_placements.json`))).sort()];
  const out = [];
  for (const id of ids) {
    const d = path.join(at, id), [x, y] = id.split('_').slice(1).map(Number), files = fs.readdirSync(d), ter = await load(path.join(d, files.find((f) => /terrain\.glb$/.test(f)))), st = await load(path.join(d, files.find((f) => /static_pbr\.glb$/.test(f)) || files.find((f) => /static\.glb$/.test(f))));
    const flatten = (o) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(M.positions(o.geometry), 3)); g.setIndex(o.geometry.index); return g.applyMatrix4(o.matrixWorld); };
    const place = JSON.parse(fs.readFileSync(path.join(d, `${id}_placements.json`))); if (!process.env.LANES_OLD) place.lanes = freeLanes(place); M.openPalace(place, st);
    let ground = null; const solids = []; ter.updateMatrixWorld(true); st.updateMatrixWorld(true); ter.traverse((o) => { if (o.isMesh && !ground) ground = o; }); const flatGround = new T.Mesh(flatten(ground), new T.MeshBasicMaterial()), tile = { x, y, id, grid_n: 101, grid_m: 10 }, group = new T.Group(); let own = {}; if (!plain && M.dressTown) { for (const _ of M.dressTown(tile, place, st, flatGround)); own = M.dressWalls(st, group, (g) => g.computeBoundsTree()); } st.traverse((o) => { if (o.isMesh && !o.userData.dress && !NOT.includes(o.material.name)) solids.push(o); });
    const mesh = (g) => new T.Mesh(g, new T.MeshBasicMaterial()), made = solids.length ? mesh(M.mergeGeometries(solids.map(flatten))) : null; let from = 0; if (made) made.userData.meshes = solids.map((o) => { const m = { at: from, flat: /^(street|sand)/.test(o.material.name) }; from += o.geometry.attributes.position.count; return m; });
    out.push({ tile, group, ground: flatGround, collider: made, st, place: { trees: [], life: [], dressSolids: [], ...place }, walls2: own.walls || null, covers: own.covers || null });
  }
  return out;
}
// the ground the story places need open: the tiles' houses there are gone, whole ones, by the page's own rule
// (land/open_ground.js, land/land.js clearTile, some frames after a tile is in; here the walls only)
export function clearGround(M, w, spec) {
  const circles = [...spec.pois.filter((p) => p.clear > 0).map((p) => [p.x, p.y, p.clear]), ...spec.spots.filter((q) => q[4] > 0).map((q) => [q[0], q[1], q[4]])]; let cut = 0;
  for (const e of w.tiles.values()) {
    if (!e.collider) continue; const g = e.collider.geometry, P = g.attributes.position, I = g.index.array, C = circles.filter(([x, y]) => x > e.tile.x - 0.1 && x < e.tile.x + 1.1 && y > e.tile.y - 0.1 && y < e.tile.y + 1.1).map(([x, y, r]) => [(x - e.tile.x) * 1000, (y - e.tile.y) * 1000, r]);
    const ms = e.collider.userData.meshes || [{ at: 0, flat: false }], { keep, life } = M.openNow(P.array, I, ms.map((m) => m.at), ms.map((m) => m.flat), C, e.place && e.place.life); if (life) e.place.life = life; cut += (I.length - keep.length) / 3;
    const ng = new M.THREE.BufferGeometry(); ng.setAttribute('position', P); ng.setIndex(keep); ng.computeBoundsTree(); e.collider.geometry = ng;
  }
  return cut;
}
