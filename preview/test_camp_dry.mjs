// The story's camps (scene_places_mid.js camp(), the hunters' and the levy's) as the land makes their ground: nothing of a camp
// stands under the river's surface, neither tent nor fire, horse, cart, wall nor anybody who sits there, and a camp stays a
// camp.  At Kampilya a third of the Kuru camp stood in the river.  Without a browser, in seconds.
// And no yard, hamlet, market or camp of the story (scene_places.js) stands in the houses the land makes in the same village (towns.js): the
// yard of Ekachakra and the ferry hamlet at the Ganga stood right in them (30 Dec).
//   node test_camp_dry.mjs
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
import { code, worldOf } from './doc21_world.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8'));
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };

async function look(cut) {
  const M = await code(cut), T3 = M.THREE, w = worldOf(M, []), list = read('world/locations.json').locations, spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), fn = new M.LandFn(spec), spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }]));
  w.m.tiles = []; w.heightAt = (p) => { const k = w.toWorldKm(p); return fn.height(k.x, k.y); };
  const g = Object.create(M.Game.prototype); Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T3.Group(), npcs: new Map(), props: new Map(), locs: new Map(list.map((l) => [l.id, l])), locCache: new Map(), moved: new Map(), hub: { log() {}, clock: { hour: 10 }, missions: {} }, flags: { get: () => null }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, manifest: { tiles: [] }, params: new URLSearchParams(), c: {}, sys: { builtTile: () => false } });
  g.rawLocation = (id) => spot.get(id) || null; g.ground = (v) => w.heightAt(v, false); const SP = g.places = new M.ScenePlaces(g); SP.walls = () => {}; const out = {};
  for (const l of list) {
    const S = l.set && M.SETS[l.set], at = spot.get(l.id); if (!S || !at || !/camp/.test(l.set)) continue; SP.build(l, S, at, 'on'); const L = SP.live.get(l.id), T = L.T, wet = {};
    if (S.people) { T.seats = []; S.people(T, 'on', g); }
    const deep = (x, z) => T.sea - T.y(x, z), ask = (what, x, z) => { const d = deep(x, z); if (d > 0) (wet[what] = wet[what] || []).push([Math.round(x), Math.round(z), +d.toFixed(2)]); };
    for (const [x, z, a, , d, ry] of T.shades) for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) ask('tents', x + (i * a / 2) * Math.cos(ry) + (k * d / 2) * Math.sin(ry), z - (i * a / 2) * Math.sin(ry) + (k * d / 2) * Math.cos(ry));
    for (const [x, z] of T.solids) ask('solids', x, z); for (const b of T.beasts) ask('animals', b.x, b.z); for (const q of T.seats) ask('people', q.x, q.z);
    out[l.id] = { set: l.set, tents: T.shades.length, solids: T.solids.length, animals: T.beasts.length, people: T.seats.length, wet }; SP.drop(l.id);
  }
  if (!cut) for (const l of list) {
    const S = l.set && M.SETS[l.set], at = spot.get(l.id); if (!S || !at || /camp/.test(l.set)) continue; const near = spec.settlements.filter((s) => Math.hypot(s.x - at.x, s.y - at.y) < s.size + 0.05); if (!near.length || S.plan) continue; let st = 'on'; try { st = (S.state && S.state(g)) || 'on'; } catch { /* a set of a certain hour */ }
    try { SP.build(l, S, at, st); } catch { continue; } const L = SP.live.get(l.id); if (!L) continue; sets++;
    for (const t of spec.roadside) if (/stall|well|cart|shrine/.test(t.kind) && Math.hypot(t.x - at.x, t.y - at.y) * 1000 < (l.clear_radius_m || 0)) byRoad.push(`${l.id}: ${t.kind}`);
    for (const s of near) for (const o of layout(s, 9, spec.spots, (x, y) => fn.height(x, y), (x, y) => fn.sample(x, y, {}).road).items) { if (!HOUSE.test(o.k)) continue; const c = Math.cos(o.rot), q = Math.sin(o.rot); for (const [x, z, r] of L.T.solids) { const X = (at.x - s.x) * 1000 + x - o.x, Y = (at.y - s.y) * 1000 - z - o.y; if (Math.abs(X * c + Y * q) < o.w * 0.6 + r && Math.abs(Y * c - X * q) < o.d * 0.6 + r) { inHouse.push(`${l.id} (${l.set}) in a ${o.k} of ${s.id}`); break; } } } SP.drop(l.id);
  }
  return out;
}
const HOUSE = /^(thatch|flat|round|tall|leaf|tent|tentR|stall|well|cart)$/, inHouse = [], byRoad = []; let sets = 0; const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'camp_')), file = path.join(dir, 't.mjs'); await build({ entryPoints: [path.join(HERE, 'src/land/towns.js')], bundle: true, format: 'esm', outfile: file, logLevel: 'error', loader: { '.glsl': 'text', '.txt': 'text' } }); const { layout } = await import(pathToFileURL(file)); fs.rmSync(dir, { recursive: true, force: true });
const r = await look(null); for (const [id, o] of Object.entries(r)) console.log('  ', id, JSON.stringify({ ...o, wet: undefined }));
const bad = (o) => Object.entries(o).filter(([, q]) => Object.keys(q.wet).length).map(([id, q]) => [id, Object.fromEntries(Object.entries(q.wet).map(([k, v]) => [k, v.length]))]);
say('nothing of a camp stands under the water, and nobody sits there', !bad(r).length && Object.keys(r).length >= 4, bad(r));
say('the two camps of the kings at Kampilya stay camps: nine tents and two fires with people at least', ['loc_kings_camp_kampilya', 'loc_kuru_camp_kampilya'].every((id) => r[id] && r[id].tents >= 9 && r[id].people >= 8), Object.fromEntries(Object.entries(r).map(([k, o]) => [k, o.tents])));
say('nothing the story has built stands in the houses of its village', sets > 15 && !inHouse.length, { sets, inHouse: [...new Set(inHouse)] });
say('nor in a stall, a well or a cart by the road', !byRoad.length, byRoad);
const c = await look([['game/scene_places_mid.js', '> T.sea + 0.05);', '> -99);']]); say('without the look at the ground the check finds the tents in the river', bad(c).some(([id, q]) => id === 'loc_kuru_camp_kampilya' && q.tents), bad(c));
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
