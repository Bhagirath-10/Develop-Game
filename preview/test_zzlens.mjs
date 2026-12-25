// What stands before the lens?  Two pictures of a real play (24 Dec): on a chariot in a lane the house's wall was the whole
// picture, the driver not to be seen; in the palace's guest rooms the leaves over the door and a pillar were.  The page's own
// follow camera (main.js updateCamera) moved in node over the towns' real tiles, a town of the land and the story's rooms, and
// asked against everything that is drawn there, not against the camera's own list.  No browser, about three minutes.
//   CAR   a chariot in the lanes of Hastinapura and of Dwaraka: stands, drives, and the player turns his view; quick and slow phones
//   ROOM  on foot in every room of the story: at each spot, and in and out through the door
//   GATE  the gates of every walled town of the land are open: the bank of the wall lay 3.6 m high across them
//   WALL  on foot close to the walls, towers and gates of the land's towns
//   DOOR  on foot in the doors of the great houses, in the middle and with his arm at the post
//   EAVE  on foot beside the houses of the land's villages and towns: the roof's edge reaches 1 to 2 m over the wall
//   node test_lens_free.mjs      ONLY=CAR,ROOM,GATE,WALL,DOOR,EAVE   PROVE=0 (not once more with the repair taken out)   SPOTS=24   SEED=7919   PICS=<dir>
import fs from 'node:fs'; import zlib from 'node:zlib';
import { code, worldOf, realTiles, clearGround } from './doc21_world.mjs';
import { knownParts } from './part_names.mjs';

knownParts('ONLY', ['CAR', 'ROOM', 'GATE', 'WALL', 'DOOR', 'EAVE']);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : ['CAR', 'ROOM', 'GATE', 'WALL', 'DOOR', 'EAVE'], SPOTS = +(process.env.SPOTS || 24), SEED = +(process.env.SEED || 7919), PICS = process.env.PICS;
const png = (w, h, rgb) => { const ck = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(zlib.crc32(b) >>> 0); return Buffer.concat([l, b, c]); }, H = Buffer.alloc(13); H.writeUInt32BE(w, 0); H.writeUInt32BE(h, 4); H[8] = 8; H[9] = 2; const r = Buffer.alloc(h * (w * 3 + 1)); for (let y = 0; y < h; y++) rgb.copy(r, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ck('IHDR', H), ck('IDAT', zlib.deflateSync(r)), ck('IEND', Buffer.alloc(0))]); };
const read = (f) => JSON.parse(fs.readFileSync(new URL('../game/' + f, import.meta.url), 'utf8')), real = performance.now.bind(performance), t0 = real(); let clock = 1e6; performance.now = () => clock;
if (PICS) fs.mkdirSync(PICS, { recursive: true });
let pass = 0, fail = 0, shots = 0; const say = (ok, text, info) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${text} ${JSON.stringify(info)}`); };
const spec0 = [read('world/regions.json'), read('world/locations.json')], list = spec0[1].locations;

function stage(M) {
  const T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), ray = new T.Raycaster(), BOTH = new T.MeshBasicMaterial({ side: T.DoubleSide }); ray.firstHitOnly = true;
  const both = (m) => { const q = new T.Mesh(m.geometry, BOTH); q.matrixAutoUpdate = false; q.matrixWorld = m.matrixWorld; q.name = m.name; return q; };
  const first = (L, from, dir, far) => { ray.set(from, dir); ray.far = far; return ray.intersectObjects(L, false)[0]; };
  // the camera behind one at p.  drawn(): what is drawn round him; seat: car or foot
  const eye = ({ w, near, land = null, g = null }, p, yaw, pitch, dist, seat, drawn) => {
    const car = seat === 'car', s = { pos: p.clone(), yaw, camYaw: yaw, camPitch: pitch, camDist: dist, speed: 0, view: 'follow', camLift: car ? 0.85 : 0, camFar: car ? 1.5 : 1 }, camera = new T.PerspectiveCamera(55, 2.22, 0.15, 500);
    const F = M.main.follow({ state: s, camera, world: w, land, game: g, solidsNear: near.solidsNear, ctl: { view: { camera: () => false }, mount: { riding: false, driving: car }, elephants: null } }), top = car ? 2.4 : 1.55;
    const frame = (dt = 1 / 30) => { clock += dt * 1000; F.updateCamera(dt); camera.updateMatrixWorld(true); };
    // bad: nothing of him from breast to head to be seen; the picture full of one thing within a hand's reach; the lens in his neck
    // (main.js does not draw him then: camclear.js NearHide).  A roof's edge in a corner of the picture is no fault
    const ask = () => {
      const L = drawn(s.pos), e = camera.position; let seen = 0, close = 0;
      for (const y of [top, top - 0.35, top - 0.7]) { const c = V(s.pos.x, s.pos.y + y, s.pos.z), u = e.clone().sub(c), k = u.length(); if (!first(L, c, u.divideScalar(k), k)) seen++; }
      for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const q = V(i / 2, j, -1).unproject(camera).sub(e); if (first(L, e, q.normalize(), 0.8)) close++; }
      return !seen ? 'hidden' : close >= 8 ? 'close' : car && e.distanceTo(V(s.pos.x, s.pos.y + top, s.pos.z)) < 0.85 ? 'at his head' : null;
    };
    const what = () => { const L = drawn(s.pos), e = camera.position, o = {}; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const q = V(i / 2, j, -1).unproject(camera).sub(e).normalize(), h = first(L, e, q, 0.8); if (h) { const k = `${h.object.name}|${h.object.material && h.object.material.name}|n${h.face.normal.toArray().map((v) => v.toFixed(1))}`; (o[k] ||= []).push(+h.distance.toFixed(2)); } } const c = V(s.pos.x, s.pos.y + top, s.pos.z); return { lens: e.toArray().map((v) => +v.toFixed(2)), him: s.pos.toArray().map((v) => +v.toFixed(2)), dist: +e.distanceTo(c).toFixed(2), hits: o }; };
    const shot = (name) => { if (!PICS || shots >= 60) return; const L = drawn(s.pos), W = 200, H = 90, body = new T.Mesh(new T.CylinderGeometry(0.22, 0.3, 1.7, 8).translate(s.pos.x, s.pos.y + 0.85 + (car ? 0.7 : 0), s.pos.z), BOTH), out = Buffer.alloc(W * H * 3); body.name = 'hero'; L.push(body);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = V((i + 0.5) / W * 2 - 1, 1 - (j + 0.5) / H * 2, -1).unproject(camera).sub(camera.position), h = first(L, camera.position.clone().add(q), q.clone().normalize(), 60); let c = [120, 160, 200]; if (h) { const C = h.object.geometry.attributes.color, f = 0.6 + 0.4 * Math.abs(h.face.normal.dot(ray.ray.direction)); c = (h.object.name === 'hero' ? [255, 0, 255] : C ? [0, 1, 2].map((k) => 255 * Math.pow(Math.max(0, C.array[h.face.a * C.itemSize + k]), 1 / 2.2)) : [150, 120, 90]).map((v) => Math.min(255, v * f)); } out.set(c, (j * W + i) * 3); }
      fs.writeFileSync(`${PICS}/${String(shots++).padStart(2, '0')}_${name}.png`, png(W, H, out)); };
    return { s, frame, ask, shot, camera, what };
  };
  return { T, V, both, first, eye };
}

// Hastinapura: the real tiles; Dwaraka: the land's own town, its pieces laid out as one mesh
async function hastinapura(M, S) {
  const tiles = await realTiles(M, ['t_08_09', 't_09_09', 't_08_10', 't_09_10']); if (!tiles) return null; const w = worldOf(M, tiles), spec = M.makeSpec(...spec0); clearGround(M, w, spec); w.m.tiles = tiles.map((e) => ({ x: e.tile.x, y: e.tile.y })); w.dressBlockers = () => [];
  const near = M.main.near({ world: w }); return { w, spec, near, at: [9.0, 9.4, 0.65], drawn: (p) => near.solidsNear(p).map(S.both), wall: near.wallAhead };
}
function townOf(M, S, spec, fn, s) {
  const { T } = S, w = worldOf(M, [], { x: Math.floor(s.x), y: Math.floor(s.y) }); w.dressBlockers = () => [];
  const height = (p) => fn.height(w.origin.x + p.x / 1000, w.origin.y - p.z / 1000), towns = new M.LandTowns({ world: w, group: new T.Group(), fn, spec, phone: true }); for (let i = 0; i < 400 && !towns.places.has(s.id); i++) towns.update({ x: s.x, y: s.y });
  const pl = towns.places.get(s.id); if (!pl) throw new Error(s.id + ' is not made'); pl.group.updateMatrixWorld(true); const out = [], m = new T.Matrix4();
  const put = (g, k) => { const q = new T.BufferGeometry(); q.setAttribute('position', (g.index ? g.toNonIndexed() : g).attributes.position.clone()); out.push(q.applyMatrix4(k)); };
  pl.group.traverse((o) => { if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); put(o.geometry, m.clone().premultiply(o.matrixWorld)); } else if (o.isMesh) put(o.geometry, o.matrixWorld); });
  const town = new T.Mesh(M.mergeGeometries(out), new T.MeshBasicMaterial({ side: T.DoubleSide })); town.geometry.computeBoundsTree(); town.name = 'town'; return { w, towns, town, height };
}
function dwaraka(M, S) {
  const spec = M.makeSpec(...spec0), fn = new M.LandFn(spec), s = spec.settlements.find((q) => q.id === 'dwaraka'), { w, towns, town, height } = townOf(M, S, spec, fn, s);
  w.heightAt = height; const land = { towns, heightAt: height, flora: { crownLimit: (p, b, d) => d } }, near = { solidsNear: () => [] };
  return { w, land, near, at: [s.x, s.y, s.size * 0.8 || 0.4], drawn: () => [town], wall: (p, d, l) => towns.wallAhead(p, d, l), blocked: (p) => towns.bump && towns.bump(p, 0.9), town: true };
}

// ---- a chariot in the lanes
const VIEWS = [[-0.28, 4.2], [-0.6, 7], [-0.3, 7]], TURNS = [0, 0.35, -0.35, 1.2, -1.2, 2.4, -2.4, 3.14];
function drives(M, S, X, spots) {
  const { V, eye, first } = S, { w, wall, drawn } = X, dir = (a) => V(Math.sin(a), 0, Math.cos(a)), [cx, cy, R] = X.at, bad = {}, ex = []; let got = 0, looks = 0, all = 0, long = 0;
  for (let q = 0; q < 60000 && got < spots; q++) {
    const k = (q * SEED) % 60000, r = Math.sqrt((k + 0.5) / 60000) * R, t = q * 2.39996 + 0.7, p = w.toLocal(cx + r * Math.cos(t), cy + r * Math.sin(t)); p.y = w.heightAt(p, false); if (p.y === null || !(p.y > -50)) continue; if (X.town && p.y < 0.8) continue;
    const roof = first(drawn(p), V(p.x, p.y + 60, p.z), V(0, -1, 0), 80); if (roof && roof.point.y > p.y + 0.4) continue; if (X.blocked && X.blocked(p)) continue; if ([0, 1, 2, 3, 4, 5, 6, 7].some((i) => wall(p, dir(i * Math.PI / 4), 0.95))) continue;
    // (a lane: a house within 4 m at one side, and room for the team before it)
    let yaw = null; for (let i = 0; i < 8 && yaw === null; i++) if (wall(p, dir(i * Math.PI / 4), 4) && !wall(p, dir((i + 2) * Math.PI / 4), 5)) yaw = (i + 2) * Math.PI / 4; if (yaw === null) continue; got++; const f = dir(yaw), sides = [dir(yaw + Math.PI / 2), dir(yaw - Math.PI / 2)];
    for (const dt of [1 / 30, 0.2]) for (const off of TURNS) for (const [pi, di] of VIEWS) {
      const E = eye(X, p, yaw, -0.28, 4.2, 'car', drawn); for (let i = 0; i < 20; i++) E.frame(); let m = 0, run = 0, shown = false;
      for (let time = 0; time < 3.4; time += dt) {
        const go = m < 12 && !wall(E.s.pos, f, 5) && !sides.some((d) => wall(E.s.pos, d, 0.75)); if (go) { E.s.pos.addScaledVector(f, 6 * dt); E.s.pos.y = w.heightAt(E.s.pos, false) ?? E.s.pos.y; m += 6 * dt; } E.s.speed = go ? 6 : 0; if (m >= 3 || !go) { E.s.camYaw = yaw + off; E.s.camPitch = pi; E.s.camDist = di; }
        E.frame(dt); looks++; const b = E.ask(); if (!b) { run = 0; continue; } all++; run += dt; bad[b] = (bad[b] || 0) + 1; if (run > 0.5) { long++; if (!shown) { shown = true; const K = w.toWorldKm(E.s.pos), at = [K.x.toFixed(4), K.y.toFixed(4), off, pi, +dt.toFixed(2), b]; ex.push(at); if (ex.length < 40) console.log('  SEEN ' + JSON.stringify([at, E.what()])); E.shot(`car_${at.join('_').replace(/ /g, '')}`); } }
      }
    }
  }
  return { spots: got, looks, bad: all, ...bad, longer_than_half_a_second: long, where: ex.map((e) => e.join(' ')) };
}
async function CAR(M, tell, few = false) {
  const S = stage(M), n = few ? Math.ceil(SPOTS / 3) : SPOTS;
  for (const [name, X] of [['Hastinapura', await hastinapura(M, S)], ['Dwaraka', dwaraka(M, S)]]) { if (process.env.TOWN && process.env.TOWN !== name) continue; if (!X) { console.log(`note: ${name}: its real tiles are not at hand`); continue; } const r = drives(M, S, X, n); tell(r.spots >= n * 0.8 && r.bad <= r.looks * 0.004 && r.longer_than_half_a_second <= r.looks * 0.001, `CAR ${name}: a chariot in narrow lanes, nothing fills the picture and the driver is seen`, r); }
}

// ---- on foot in the story's rooms
// the story's rooms on the town's ground: the game's own builder of places, every kind of room once
async function rooms(M, S) {
  const { T, V, both } = S, X = await hastinapura(M, S); if (!X) return null; const { w, near, spec } = X, spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }]));
  const g = Object.create(M.Game.prototype); Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), locs: new Map(list.map((l) => [l.id, l])), locCache: new Map(), moved: new Map(), hub: { log() {}, clock: { hour: 10 }, missions: {} }, flags: { get: () => null }, progress: { chapter: 12 }, bus: { emit() {}, on() {} }, manifest: { tiles: w.m.tiles }, params: new URLSearchParams(), state: { pos: V() }, c: {} });
  g.rawLocation = (id) => spot.get(id) || null; g.ground = (v) => w.heightAt(v, false); g.sys = { rawPlace: () => null, builtTile: (k) => !!w.tileAt(k.x, k.y) }; const SP = (g.places = new M.ScenePlaces(g)); SP.list = []; X.g = g;
  // every kind of room once: those of this town where they stand, the others (Virata's, Maya's) on this ground, where there is room
  const kinds = new Map(); for (const l of list) { const Z = l.set && M.SETS[l.set]; if (!Z || !Z.plan) continue; const at = spot.get(l.id), here = !!(at && w.tileAt(at.x, at.y)); if (!kinds.has(l.set) || (here && !kinds.get(l.set).here)) kinds.set(l.set, { l, Z, at, here }); }
  const free = spot.get('loc_raja_nivesana');
  // one of them stands there: what is drawn, where its door is, a spot of it on the ground (x, z in the room)
  const build = ({ l, Z, at, here }) => {
    SP.build(l, Z, here ? at : free, 'on'); const L = SP.live.get(l.id); if (!L) return null; g.root.add(L.group); g.root.updateMatrixWorld(true);
    // (what the camera sees through is not in the way: render/sightcut.js)
    const mine = L.group.children.filter((m) => m.isMesh && m.visible && !/flame|flat|water/.test(m.name) && !m.material.customProgramCacheKey().endsWith('|sight')).map(both); for (const m of mine) if (!m.geometry.boundsTree) m.geometry.computeBoundsTree(); const drawn = (p) => (here ? near.solidsNear(p).map(both) : []).concat(mine), Y = here ? X : { ...X, near: { solidsNear: () => [] } };
    const o = L.group.position, a0 = l.set_turn ? l.set_turn * Math.PI / 180 : Z.turn || 0, c = Math.cos(a0), n = Math.sin(a0), W = Z.plan ? Z.plan.w / 2 : 0, D = Z.plan ? Z.plan.d / 2 : 0, solid = (x, z) => L.T.solids.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + 0.35), put = (x, z) => { const p = V(o.x + x * c + z * n, 0, o.z - x * n + z * c), y = w.heightAt(p, false); p.y = z < D + 0.5 ? o.y : y === null ? o.y : Math.max(y, z < D + 3.4 ? o.y : y); return p; };
    return { L, Y, drawn, put, solid, W, D, c, n, gone: () => { g.root.remove(L.group); SP.drop(l.id); } };
  };
  return { X, g, SP, kinds, build, spot };
}
async function ROOM(M, tell) {
  const S = stage(M), { eye } = S, R = await rooms(M, S); if (!R) return; const { SP, kinds, build } = R; let looks = 0, walked = 0, inLong = 0; const stood = {}, went = {}, ex = [];
  for (const [set, q] of kinds) {
    const B = build(q); if (!B) continue; const { L, Y, drawn, put, solid, W, D, c, n, gone } = B, { Z } = q;
    L.deep = true; SP.walls(); const step = W > 10 ? 2.6 : 1.6;
    for (let x = -W + 0.7; x < W; x += step) for (let z = -D + 0.7; z < D; z += step) { if (solid(x, z)) continue; for (let k = 0; k < 8; k++) for (const [pi, di] of VIEWS.slice(0, 2)) { const E = eye(Y, put(x, z), k * Math.PI / 4 + 0.2, pi, di, 'foot', drawn); for (let i = 0; i < 45; i++) E.frame(); looks++; const b = E.ask(); if (b) { stood[set] = (stood[set] || 0) + 1; ex.push([set, b, +x.toFixed(1), +z.toFixed(1), k, pi]); E.shot(`room_${set}_${b}_${x.toFixed(1)}_${z.toFixed(1)}_${k}`); } } }
    // in through the door and out again
    const dx = (Z.plan.door && Z.plan.door.x) || 0, face = Math.atan2(-n, -c), to = -D + Math.min(4, D);
    for (const [pi, di] of VIEWS) for (const off of [0, 0.35, -0.35, 0.8, -0.8, 1.4, 3.14]) for (const way of [1, -1]) { let z = way > 0 ? D + 5 : to, run = 0; L.deep = way < 0; SP.walls(); const E = eye(Y, put(dx, z), face + off, pi, di, 'foot', drawn); for (let i = 0; i < 30; i++) E.frame();
      while (way > 0 ? z > to : z < D + 5) { z -= way * 1.4 / 15; E.s.pos.copy(put(dx, z)); E.s.speed = 1.4; const deep = z < D - 3; if (deep !== !!L.deep) { L.deep = deep; SP.walls(); } E.frame(1 / 15); walked++; const b = E.ask(); if (b) { went[set] = (went[set] || 0) + 1; run += 1 / 15; if (run > 0.5) { inLong++; if (run < 0.6) { ex.push([set, b, 'door', +z.toFixed(1), off, pi, way]); E.shot(`door_${set}_${b}_${z.toFixed(1)}_${off}_${pi}_${way}`); } } } else run = 0; } }
    gone();
  }
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  tell(kinds.size >= 12 && sum(stood) <= looks * 0.002, `ROOM ${kinds.size} rooms, he stands and looks round: nothing between the lens and him`, { looks, bad: sum(stood), ...stood, where: ex.filter((e) => e[2] !== 'door').slice(0, 8) });
  tell(sum(went) <= walked * 0.006 && inLong <= walked * 0.002, 'ROOM in and out through the door: the leaves, the posts and the pillars do not hide him', { pictures: walked, bad: sum(went), ...went, longer_than_half_a_second: inLong, where: ex.filter((e) => e[2] === 'door').slice(0, 8) });
}

// ---- in the doors of the great houses (24 Dec: he stood with his arm at the post of the sabha's door, every look back began in the post,
// and the lens was pushed up over him): the two doors of the king's assembly hall and the door of every room, in the middle and at each
// post, a metre before and behind; he walks there, stands, and the player looks to eight sides
async function DOOR(M, tell) {
  const S = stage(M), { V, eye } = S, R = await rooms(M, S); if (!R) return; const { X, g, SP, kinds, build, spot } = R, { w, near } = X, own = g.ground; let doors = 0, looks = 0, all = 0, long = 0; const bad = {}, ex = [];
  // out: the way out through the door; put(across, out): a spot on the ground
  const door = (name, half, out, put, Y, drawn) => { doors++; const yaw = Math.atan2(out.x, out.z);
    for (const [a, b] of [[0, 0], [0, 1], [0, -1], [half - 0.03, 0], [0.03 - half, 0], [half - 0.12, 0.2], [0.12 - half, -0.2]]) for (const way of [1, -1]) for (let k = 0; k < 8; k++) for (const [pi, di] of VIEWS.slice(0, 2)) {
      const E = eye(Y, put(a * 0.3, b + way * 2.4), yaw + k * Math.PI / 4 + 0.17, pi, di, 'foot', drawn); for (let i = 0; i < 8; i++) E.frame(); let run = 0;
      for (let t = 0; t < 2.9; t += 1 / 15) { const m = Math.max(0, 1 - t / 1.5); E.s.pos.copy(put(a * (1 - 0.7 * m), b + way * 2.4 * m)); E.s.speed = m ? 1.6 : 0; E.frame(1 / 15); looks++; const f = E.ask(); if (!f) { run = 0; continue; } all++; run += 1 / 15; if (run > 0.5) { long++; if (run < 0.58) { bad[name] = (bad[name] || 0) + 1; ex.push([name, f, +a.toFixed(2), b, way, k, pi]); E.shot(['door', name, f, a.toFixed(2), b, way, k].join('_')); } } }
    } };
  { const l = list.find((x) => x.id === 'loc_sabha_hall'), B = build({ l, Z: M.SETS.court_hall, at: spot.get(l.id), here: true }); g.ground = M.Game.prototype.ground;
    for (const e of w.tiles.values()) for (const d of e.place.doors || []) { const half = 1.5, put = (a, b) => { const v = { x: e.tile.x + (d.x + d.dy * a - d.dx * b) / 1000, y: e.tile.y + (d.y - d.dx * a - d.dy * b) / 1000 }, p = w.toLocal(v.x, v.y); p.y = g.sceneOf(g.onGround(g.kmToF0(v))).y; return p; }; door(d.dy ? 'the hall, south' : 'the hall, east', half, V(-d.dx, 0, d.dy), put, X, B.drawn); }
    g.ground = own; B.gone(); }
  for (const [set, q] of kinds) { const B = build(q); if (!B) continue; const D0 = { x: 0, w: 3.2, ...(q.Z.plan.door || {}) }; B.L.deep = false; SP.walls(); door(set, D0.w / 2, V(B.n, 0, B.c), (a, b) => B.put(D0.x + a, B.D + 0.18 + b), B.Y, B.drawn); B.gone(); }
  tell(doors >= 14 && long <= looks * 0.0003 /* (36 with headRoom, 81 without, of 177,408) */, `DOOR ${doors} doors of the great houses: he stands in the door and at its posts, his head and breast are free to be seen`, { looks, bad: all, longer_than_half_a_second: long, ...bad, where: ex.slice(0, 8) });
}


// ---- the gates of the land's towns (land/towns.js: 14 m between the runs of the wall, the towers' foot takes 2.2 m at each side)
function GATE(M, tell) {
  const S = stage(M), { V, first } = S, spec = M.makeSpec(...spec0), fn = new M.LandFn(spec), bad = {}; let gates = 0, towns = 0, looks = 0;
  for (const s of spec.settlements.filter((q) => q.walled)) {
    const { w, town } = townOf(M, S, spec, fn, s), base = s.h ?? 0, half = s.wallS * 1000, X = (s.x - w.origin.x) * 1000, Y = (s.y - w.origin.y) * 1000; towns++;
    for (const [name, u] of [['south', [0, -1]], ['east', [1, 0]], ['north', [0, 1]], ['west', [-1, 0]]]) { gates++; for (let o = -4.5; o <= 4.51; o += 0.75) for (let h = 0.3; h <= 3.01; h += 0.45) {
      // (from 9 m before the wall's middle to 9 m behind it: the houses inside are further off)
      const p = V(X + u[0] * (half + 9) - u[1] * o, base + h, -(Y + u[1] * (half + 9) + u[0] * o)); looks++; if (first([town], p, V(-u[0], 0, u[1]), 18)) bad[`${s.id} ${name}`] = (bad[`${s.id} ${name}`] || 0) + 1; } }
    town.geometry.dispose();
  }
  tell(gates >= 20 && !Object.keys(bad).length, `GATE ${gates} gates of ${towns} walled towns of the land: nothing stands in the opening, 9 m wide, up to 3 m`, { looks, bad });
}

// ---- on foot at the towns' walls: he stands as near as he can come to the wall, its towers and gates (a thief was caught at the
// Kings' gate, and the picture was the inside of the bank)
function WALL(M, tell) {
  const S = stage(M), { V, eye } = S, spec = M.makeSpec(...spec0), fn = new M.LandFn(spec), bad = {}, ex = []; let looks = 0, towns = 0, all = 0, spots = 0;
  for (const s of spec.settlements.filter((q) => q.walled).filter((q, i) => i % 4 === 0 || q.id === 'indraprastha')) {
    const { w, towns: T, town, height } = townOf(M, S, spec, fn, s), base = s.h ?? 0, X0 = (s.x - w.origin.x) * 1000, Y0 = (s.y - w.origin.y) * 1000, land = { towns: T, heightAt: height, flora: { crownLimit: (p, b, d) => d } }, X = { w, land, near: { solidsNear: () => [] } }; towns++;
    const solids = T.places.get(s.id).lay.solids, feet = solids.filter((b) => ['wall', 'tower'].includes(b.k)), step = Math.max(1, Math.floor(feet.length / 14));
    for (let i = 0; i < feet.length; i += step) for (const [u, v] of [[0, 1], [0, -1], [1, 0], [0.9, 1], [-0.9, -1]]) {
      const b = feet[i], c = Math.cos(b.rot), n = Math.sin(b.rot), x = u * (b.hw + (Math.abs(u) === 1 ? 0.35 : -0.5)), y = v * (b.hd + 0.35), p = V(X0 + b.x + x * c - y * n, 0, -(Y0 + b.y + x * n + y * c)); p.y = height(p) ?? base; if (solids.some((q) => { const X1 = b.x + x * c - y * n - q.x, Y1 = b.y + x * n + y * c - q.y, k = Math.cos(q.rot), m = Math.sin(q.rot); return !q.ring && Math.abs(X1 * k + Y1 * m) < q.hw + 0.29 && Math.abs(-X1 * m + Y1 * k) < q.hd + 0.29; })) continue; spots++;
      for (let k = 0; k < 8; k++) for (const [pi, di] of VIEWS.slice(0, 2)) { const E = eye(X, p, k * Math.PI / 4 + 0.2, pi, di, 'foot', () => [town]); for (let q = 0; q < 45; q++) E.frame(); looks++; const r = E.ask(); if (r) { all++; bad[r] = (bad[r] || 0) + 1; ex.push([s.id, r, i, u, v, k, pi]); E.shot(`wall_${s.id}_${r}_${i}_${u}_${v}_${k}`); } }
    }
    town.geometry.dispose();
  }
  tell(spots > 60 && all <= looks * 0.004, `WALL on foot at the walls, towers and gates of ${towns} towns of the land: the lens is not in the bank`, { spots, looks, bad: all, ...bad, where: ex.slice(0, 6) });
}

// ---- on foot beside the houses with an eave (25 Dec: beside a hut of a herd station the lens hung in the thatch, and the whole picture was
// its underside).  Every kind of house the land's villages, camps and towns have, he 0.4 to 3 m from its wall, all round; he stands and the
// player looks to eight sides; and he walks along the wall: the camera does not jump
const STEP_M = 0.5;          // so far the lens may go in a picture (1/30 s) more than he does, relative to him
function EAVE(M, tell, few = false) {
  const S = stage(M), { V, eye } = S, spec = M.makeSpec(...spec0), fn = new M.LandFn(spec), kinds = {}, ex = [], jumps = []; let looks = 0, all = 0, walks = 0, pics = 0, jump = 0, run = 0, long = 0;
  const T0 = spec.settlements, some = process.env.PLACE ? process.env.PLACE.split(',') : ['matsya_ghosha_2', 'dwaraka', 'girivraja', ...['village', 'forest_village', 'herders_camp', 'ashrama', 'town'].flatMap((k) => T0.filter((s) => s.kind === k).slice(0, 2).map((s) => s.id))];
  for (const id of new Set(some)) {
    const s = T0.find((q) => q.id === id); if (!s) continue; const { w, towns: T, town, height } = townOf(M, S, spec, fn, s), base = s.h ?? 0, X0 = (s.x - w.origin.x) * 1000, Y0 = (s.y - w.origin.y) * 1000, land = { towns: T, heightAt: height, flora: { crownLimit: (p, b, d) => d } }, X = { w, land, near: { solidsNear: () => [] } }; w.heightAt = height;
    const solids = T.places.get(s.id).lay.solids, free = (x, y, pad) => !solids.some((q) => { const a = x - q.x, b = y - q.y, k = Math.cos(q.rot), m = Math.sin(q.rot); return !q.ring && Math.abs(a * k + b * m) < q.hw + pad && Math.abs(-a * m + b * k) < q.hd + pad; }), put = (x, y) => { const p = V(X0 + x, 0, -(Y0 + y)); p.y = height(p) ?? base; return p; };
    for (const k of ['round', 'thatch', 'flat', 'tall', 'leaf', 'gatehouse']) { const of = solids.filter((b) => b.k === k), step = Math.max(1, Math.floor(of.length / (few ? 1 : 3))); for (let i = 0, n = 0; i < of.length && n < (few ? 1 : 3); i += step, n++) {
      const b = of[i], c = Math.cos(b.rot), q = Math.sin(b.rot), at = (x, y) => [b.x + x * c - y * q, b.y + x * q + y * c], K = (kinds[k] = kinds[k] || { houses: 0, looks: 0, bad: 0 }); K.houses++;
      for (const d of [0.4, 1, 1.6, 2.2, 3]) for (const [u, v] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0.8, 1], [1, -0.8], [1, 1], [-1, -1]]) {
        const far = Math.abs(u) === 1 && Math.abs(v) === 1 ? d * 0.75 : d, [x, y] = at(u * b.hw + (Math.abs(u) === 1 ? Math.sign(u) * far : 0), v * b.hd + (Math.abs(v) === 1 ? Math.sign(v) * far : 0)); if (!free(x, y, 0.3)) continue; const p = put(x, y);
        for (let k8 = 0; k8 < 8; k8++) for (const [pi, di] of VIEWS.slice(0, 2)) { const E = eye(X, p, k8 * Math.PI / 4 + 0.2, pi, di, 'foot', () => [town]); for (let f = 0; f < 45; f++) E.frame(); looks++; K.looks++; const r = E.ask(); if (r) { all++; K.bad++; ex.push([s.id, k, r, i, d, u, v, k8, pi]); E.shot(`eave_${s.id}_${k}_${r}_${d}_${u}_${v}_${k8}_${pi}`); } }
      }
      // along the wall, 1 and 2 m from it, from 7 m before the house to 7 m behind it: the camera behind him, and turned to each side
      for (const d of [0.8, 1.6, 2.4]) for (const off of [0, 0.5, -0.5, 1.5, -1.5]) {
        const [ax, ay] = at(-b.hw - 7, b.hd + d), [zx, zy] = at(b.hw + 7, b.hd + d), L = Math.hypot(zx - ax, zy - ay); let ok = true; for (let m = 0; m <= L; m += 0.5) if (!free(ax + (zx - ax) * m / L, ay + (zy - ay) * m / L, 0.3)) { ok = false; break; } if (!ok) continue; walks++;
        const yaw = Math.atan2(zx - ax, -(zy - ay)), E = eye(X, put(ax, ay), yaw + off, -0.28, 4.2, 'foot', () => [town]), rel = V(); E.s.yaw = yaw; for (let f = 0; f < 40; f++) E.frame(); rel.copy(E.camera.position).sub(E.s.pos); run = 0;
        let v = 0; for (let m = 0; m <= L; m += v / 30) { v = Math.min(3, v + 8 / 30); E.s.pos.copy(put(ax + (zx - ax) * m / L, ay + (zy - ay) * m / L)); E.s.speed = v; E.frame(1 / 30); pics++; const now = E.camera.position.clone().sub(E.s.pos), j = now.distanceTo(rel); rel.copy(now); if (j > STEP_M) { jump++; jumps.push([+j.toFixed(2), s.id, k, i, d, off, +m.toFixed(1)]); } const r = E.ask(); if (r) { run += 1 / 30; if (run > 0.4 && run < 0.44) { long++; ex.push([s.id, k, 'walk ' + r, i, d, off, +m.toFixed(1)]); } } else run = 0; }
      }
    } }
    town.geometry.dispose();
  }
  jumps.sort((a, b) => b[0] - a[0]); if (process.env.ALL) for (const e of ex) console.log('  ', e.join(' '));
  tell(Object.keys(kinds).length >= (process.env.PLACE ? 1 : 4) && all <= looks * 0.004, 'EAVE beside every kind of house of the land: no roof between him and the lens, the lens in none', { looks, bad: all, kinds, where: ex.slice(0, 6) });
  tell(walks > (process.env.PLACE ? 0 : 20) && jump <= pics * 0.0007 && !(jumps[0] && jumps[0][0] > 1.2) && long <= walks * 0.02, `EAVE he walks along their walls: the camera does not jump, and he is seen`, { walks, pictures: pics, jumps: jump, hidden_for_0_4_s: long, worst: jumps.slice(0, 5) }); if (process.env.ALL) for (const j of jumps) console.log('  J', j.join(' '));
}

const RUN = { CAR, ROOM, GATE, WALL, DOOR, EAVE }, CUT = {
  CAR: ['main.js', 'const car = !!(ctl && ctl.mount.driving && !(ctl.elephants && ctl.elephants.on)) && !state.fast;', 'const car = false;'],
  GATE: ['land/towns.js', 'paint(bank(0.62, 0.78, 0.4), EARTH)', 'paint(new THREE.CylinderGeometry(0.62, 0.78, 0.4, 4, 1, false).rotateY(Math.PI / 4).scale(1.41, 1, 1.41).translate(0, 0.2, 0), EARTH)'],
  DOOR: ['main.js', 'if (solid && !state.fast && !car) headRoom(cast, head, back);', ''],
  WALL: ['main.js', 'if (solid && !state.fast) {\n    const hs', 'if (objs.length && !state.fast) {\n    const hs'],
  EAVE: ['main.js', 'if (land && land.towns.eaves && !state.fast && !car) cam.eaves.update', 'if (false) cam.eaves.update'],
  ROOM: ['game/scene_places.js', 'if (l[i].boundingBox.max.y > 0.35) l[i].userData.open = true;', ''],
};
const M = await code(); for (const k of ONLY) await RUN[k](M, say);
if (process.env.PROVE !== '0') for (const k of ONLY) { const O = await code([CUT[k]]), bad = []; await RUN[k](O, (ok, text, info) => { if (!ok) bad.push([text, info.bad]); }, true); say(bad.length > 0, `${k} with the repair taken out the check fails`, bad); }
console.log(`${fail ? 'FAILED' : 'ALL PASS'}: ${pass} passed, ${fail} failed, ${Math.round((real() - t0) / 1000)} s`); process.exit(fail ? 1 : 0);
