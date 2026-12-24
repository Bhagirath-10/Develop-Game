// Do things stand apart when the words say so?  "Build the small cairns at the turns of the goat path (5)" was one heap at one
// place and took 4 seconds.  A goal that gathers three things or more, and whose words speak of several places (at the turns, at
// the four posts, from the huts, in the forest), has them apart: params.apart_m / apart_at (game/apart.js), a trail, or looked
// at from afar; or it stands on the list HEAP with its reason.  Then the page's own code lays them out, on the towns' real
// tiles and on the open land: far enough from each other, on dry ground, the first one not further than the way asks.
//   node test_apart.mjs          LIST=1  every goal with its places        TILES=<assets/tiles>  the real tiles
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), LEVEL = 0.65;
const WORDS = /at the (turns|forks|three|four|five|six)|at (each|every)|\balong the|\bon the road\b|\bfrom the (huts|marsh|field|bank|broken)\b|\bin the (forest|cook lines)\b|\bround the (three|four|five|six)|dry wood|where the \w+ will pass|by their banners|the groups that/i;
const HEAP = {
  'ch13_prep_check_fords/collect_stakes': 'the stakes lie ready in one heap: the only dry ground by the ford is ten steps wide',
};
let bad = 0; const check = (what, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more ? '\n   ' + more : ''}`); if (!ok) bad++; };
const goals = []; for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) { const m = read('missions/' + f), put = new Map(); for (const s of m.stages || []) { for (const a of s.on_enter || []) if (a.do === 'spawn_prop' || a.do === 'spawn_npc') put.set(a.id, a); for (const o of s.objectives || []) if (o.type === 'collect') goals.push({ key: `${m.id}/${o.id}`, o, p: o.params || {}, own: put.get(o.target) || put.get(String(o.target).replace(/^(obj|npc|item)_/, '')) }); } }
const heaps = goals.filter((x) => x.o.count >= 3 && WORDS.test(x.o.hud ? x.o.hud.en : '') && !x.p.apart_m && !x.p.apart_at && !x.p.trail_to && !x.p.observe);
check(`words of several places, things in several places (${goals.length} goals that gather)`, heaps.every((x) => HEAP[x.key]), heaps.filter((x) => !HEAP[x.key]).map((x) => `${x.key}: ${x.o.hud.en}`).join('\n   '));
check('no reason is left over', Object.keys(HEAP).every((k) => heaps.some((x) => x.key === k)));

const M = await code(), T = M.THREE, spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), land = new M.LandFn(spec), tiles = await realTiles(M, BUILT), at = new Map(spec.spots.filter((s) => s[3]).map(([x, y, , id]) => [id, { x, y }]));
const { Apart, apartSpots } = M; let w = null, g = null;
if (tiles) { w = worldOf(M, tiles); clearGround(M, w, spec); }
const near = w && M.main.near({ world: w }); g = Object.create(M.Game.prototype);
Object.assign(g, { world: w || {}, origin0: { x: 8, y: 9 }, root: { position: new T.Vector3() }, npcs: new Map(), hub: { log() {} }, c: near ? { freeSpot: near.freeSpot, wallAhead: near.wallAhead } : {}, locCache: new Map(), moved: new Map(), locs: new Map(), manifest: { pois: [] }, sys: { builtTile: () => true, rawPlace: () => null } });
const onTile = (k) => !!(w && w.tileAt(k.x, k.y)), gone = (k) => BUILT.includes(`t_${String(Math.floor(k.x)).padStart(2, '0')}_${String(Math.floor(k.y)).padStart(2, '0')}`) && !onTile(k);
const H = (k) => { const q = onTile(k) ? w.heightAt(g.kmToF0(k), false) : null; return q === null || q === undefined ? land.height(k.x, k.y) : q; };
const F = { spot: (v, r, room) => (onTile(g.f0ToKm(v)) && near ? g.spot(v, r, room) : v), kmToF0: (k) => g.kmToF0(k), c: {} };
let laid = 0, unasked = 0; const say = [];
for (const { key, o, p, own } of goals) {
  if (!p.apart_m && !p.apart_at) continue; laid++; const ids = [...(p.apart_at || []), p.apart_from, p.apart_to, own ? own.location : o.location].filter((x) => typeof x === 'string'), un = ids.filter((x) => !at.has(x)); if (un.length) { say.push(`${key}: no such place ${un}`); continue; }
  const pos = (id) => { const k = at.get(id); return k ? g.kmToF0(k) : null; }, S = { g: F, gap: (a, b, c) => say.push(c), entityPos: pos }, A = new Apart(S);
  const me = own ? { id: 'e', localId: own.id, model: own.model, pos: pos(own.location) } : null, spots = A.lay(o, me ? [me] : []) || [], km = spots.map((s) => g.f0ToKm(s.pos));
  if (spots.length !== o.count) { say.push(`${key}: ${spots.length} places for ${o.count} things`); continue; } if (km.some(gone)) { unasked++; continue; }
  let least = Infinity; for (let i = 0; i < km.length; i++) for (let j = 0; j < i; j++) least = Math.min(least, Math.hypot(km[i].x - km[j].x, km[i].y - km[j].y) * 1000);
  const want = p.apart_m ? p.apart_m * 0.65 : 12, wet = km.filter((k) => { for (let a = 0; a < 8; a++) if (H({ x: k.x + Math.sin(a) * 0.0015, y: k.y + Math.cos(a) * 0.0015 }) < LEVEL) return true; return false; }).length;
  const steep = Math.max(...km.map((k) => Math.abs(H(k) - H({ x: k.x + 0.002, y: k.y })) / 2));
  if (process.env.LIST) console.log(`  ${key}: ${o.count} things, ${least.toFixed(0)} m at the least, ${onTile(km[0]) ? 'in a town' : 'open land'}, steepest ${steep.toFixed(2)}; ${km.map((k) => `${k.x.toFixed(3)},${k.y.toFixed(3)}`).join(' ')}`);
  if (least < want) say.push(`${key}: two of them ${least.toFixed(1)} m apart, ${want.toFixed(0)} asked`); if (wet) say.push(`${key}: ${wet} of them in the water`); if (steep > 0.9) say.push(`${key}: one of them on a wall of rock (${steep.toFixed(2)})`);
}
check(`laid out by the page's own code: apart, dry, on ground a man can walk (${laid} goals, ${unasked} on a missing tile)`, laid > 15 && !say.length, say.join('\n   '));

// the mark goes from one to the next; what is done stays there
{ const V = (x, z) => new T.Vector3(x, 0, z), root = new T.Group(), sys = { g: { root, spot: (v) => v, c: {}, kmToF0: (k) => V(k.x, k.y) }, gap() {}, entityPos: () => V(0, 100), pickups: [] }, A = new Apart(sys);
  const d = { id: 'c', type: 'collect', target: 'obj_c', count: 5, params: { apart_m: 30, apart_to: 'x', apart_look: 'stone_pile', apart_done: 'cairn' } }, own = { id: 1, localId: 'obj_c', model: 'cairn_spot_x5', pos: V(0, 0), look: new T.Group() }, L = A.lay(d, [own]);
  check('five in a row on the way', L.length === 5 && L.every((s, i) => Math.abs(s.pos.z - (i + 0.5) * 30) < 0.01 && Math.abs(s.pos.x) < 4 && s.apart === 'stone_pile') && !own.look.visible);
  const p = { ...L[0], mesh: new T.Group() }; A.leave(p); check('a cairn stands where he built it, till the mission ends', A.left.length === 1 && root.children.length === 1 && !A.left[0].position.distanceTo(p.pos) && (A.reset(), root.children.length === 0));
  const ring = apartSpots(4, V(0, 0), null, 60); check('without a way: a ring', ring.every((q, i) => Math.abs(q.distanceTo(ring[(i + 1) % 4]) - 60) < 0.1));
  sys.pickups = [{ objectiveId: 'c', taken: false, pos: V(0, 50) }]; check('the mark is the nearest one only when he is near', A.near(d, () => 50) && !A.near(d, () => 300) && !A.near({ id: 'c', params: {} }, () => 5)); }
console.log(bad ? `${bad} CHECKS FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
