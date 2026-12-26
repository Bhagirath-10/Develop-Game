// The shore as he meets it, not as the plan has it.  The ways, the arrow and the line on the map ask the land's formula; the
// ground under his wheels is the drawn net of 15.6 m squares (land/terrain.js).  A tongue of land narrower than a square is dry
// in the formula and river in the page: the Yamuna steps of Indraprastha were an island, and an ox cart sent there stood in the
// water for 900 s (ch09_the_tribute_count).  In node, with the game's own land and driving:
//   1. from every place of the missions in the open land a cart comes 190 m away on the drawn ground, where the plan says so
//   2. who drives into the river by thumb, with horses or bullocks, comes out again by pulling the stick to the shore
//   node preview/test_island.mjs        OLD=1: the steps where they were, and the team that turned left whatever he pulled (both must fail)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { code, BUILT } from './doc21_world.mjs';
const GAME = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game'), J = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${d === undefined ? '' : JSON.stringify(d)}`); };
const OLD = !!process.env.OLD, M = await code(OLD ? [['game/player/mount.js', 'roundFree(h, x, isHorse, len, turn)', 'roundFree(h, x, isHorse, len)']] : null), regions = J('world/regions.json'), WATER = 0.65, FINE = 64, DEEP = 0.9;          // (DEEP: mount.js drive)
const before = J('world/regions.json'); (function f(x) { if (x && typeof x === 'object') { if (x.id === 'ip_ghat' && x.pos_km) x.pos_km = [6.1, 6.9]; for (const v of Object.values(x)) f(v); } })(before);
let spec, fn; const seen = new Map(), land = (r) => { spec = M.makeSpec(r, J('world/locations.json')); fn = new M.LandFn(spec); seen.clear(); }; land(OLD ? before : regions);
const corner = (i, j) => { const k = i * 1e6 + j; let v = seen.get(k); if (v === undefined) { v = fn.height(i / FINE, j / FINE); seen.set(k, v); } return v; };
const drawn = (x, y) => { const u = x * FINE, v = y * FINE, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (corner(i, j) * (1 - a) + corner(i + 1, j) * a) * (1 - b) + (corner(i, j + 1) * (1 - a) + corner(i + 1, j + 1) * a) * b; };

// 1. the places
const built = new Set(BUILT.map(String)), tile = (x, y) => `t_${String(Math.floor(x)).padStart(2, '0')}_${String(Math.floor(y)).padStart(2, '0')}`;
const reach = (h, x, y) => {      // how far one comes without water that stops a cart, 4 m at a time, 200 m at most
  const ok = (i, j) => WATER - h(x + i * 0.004, y + j * 0.004) <= DEEP, at = new Set(['0,0']), Q = [[0, 0]]; let far = 0; if (!ok(0, 0)) return -1;
  while (Q.length) { const [i, j] = Q.pop(); far = Math.max(far, Math.hypot(i, j) * 4); for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const k = a + ',' + b; if (Math.hypot(a, b) > 50 || at.has(k) || !ok(a, b)) continue; at.add(k); Q.push([a, b]); } } return Math.round(far);
};
const cut = []; let asked = 0;
for (const [x, y, , id] of spec.spots) { if (!id || built.has(tile(x, y))) continue; asked++; const page = reach(drawn, x, y); if (page < 190 && reach((a, b) => fn.height(a, b), x, y) >= 190) cut.push(`${id}: ${page} m`); }
check('no place is an island in the page that the ways take for the shore', asked > 300 && !cut.length, { asked, cut });

// 2. into the river and out again: on the shore as it was, with the drowned tongue of land (the harder one)
land(before);
const V = (x = 0, y = 0, z = 0) => new M.THREE.Vector3(x, y, z), km = (p) => [6 + p.x / 1000, 6.9 - p.z / 1000], depth = (p) => WATER - drawn(...km(p));
function drive(seat, z, yaw, back) {
  const x0 = 30; let x = x0; while (depth(V(x, 0, z)) < 0 && x < 90) x += 0.5; const pos = V(x - 9, 0, z), body = { pos, yaw, speed: 0, state: 'mounted', stamina: 100, H: { o: new M.THREE.Group() }, C: { g: new M.THREE.Group() }, speeds: seat === 'bullocks' ? [0, 1.2, 2.2, 3.0, 3.6] : undefined };
  const floor = (p) => drawn(...km(p)), h = { state: { pos: pos.clone(), yaw, speed: 0, blocked: '' }, world: { heightAt: floor, tileAt: () => null, toWorldKm: (p) => ({ x: km(p)[0], y: km(p)[1] }) }, floorAt: floor, wallAhead: () => null, bumpInto: () => null, actorsNear: () => [], solidsNear: () => [], treeAt: () => null, say() {}, game: null, moves: { waterDepth: (p) => Math.max(0, depth(p)), swim: false } };
  const m = Object.create(M.Mount.prototype); Object.assign(m, { h, gait: 2, back: 0, tight: 0, heldT: 0, log: [] }); m[seat === 'horse' ? 'horse' : 'chariot'] = body; m.riding = seat === 'horse'; m.driving = seat !== 'horse';
  const pull = (dx, dz, s, till) => { for (let t = 0; t < s; t += 1 / 30) { m.drive(1 / 30, { dir: V(dx, 0, dz), mag: 1, hold: true }); if (till && till()) return t; } return null; };
  m.gait = 4; pull(1, 0, 14); const inWater = depth(pos), d = V(-1, 0, 0).applyAxisAngle(V(0, 1, 0), back); const out = pull(d.x, d.z, 40, () => depth(pos) < -0.2); return { inWater, out };
}
const slow = [], wet = []; let runs = 0, most = 0;
for (const seat of ['bullocks', 'team', 'horse']) for (const z of [-90, -40, -10, 40, 80]) for (const yaw of [0, 0.8, 1.57, 2.4, 3.1]) for (const back of [0, 0.6, -0.6]) {
  const r = drive(seat, z, yaw, back); runs++; wet.push(r.inWater); if (r.out === null) slow.push(`${seat} z ${z} yaw ${yaw} pull ${back}: ${r.inWater.toFixed(2)} m deep`); else most = Math.max(most, r.out);
}
check('who drives into the river comes out again: the stick to the shore, 40 s at most', !slow.length && wet.filter((d) => d > 0.1).length > runs / 2, { runs, in_the_water: wet.filter((d) => d > 0.1).length, deepest_m: +Math.max(...wet).toFixed(2), slowest_s: +most.toFixed(1), held: slow.length, first: slow.slice(0, 6) });
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
