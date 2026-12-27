// The story's camps (scene_places_mid.js camp(), the hunters' and the levy's) as the land makes their ground: nothing of a camp
// stands under the river's surface, neither tent nor fire, horse, cart, wall nor anybody who sits there, and a camp stays a
// camp.  At Kampilya a third of the Kuru camp stood in the river.  Without a browser, in seconds.
//   node test_camp_dry.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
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
  return out;
}
const r = await look(null); for (const [id, o] of Object.entries(r)) console.log('  ', id, JSON.stringify({ ...o, wet: undefined }));
const bad = (o) => Object.entries(o).filter(([, q]) => Object.keys(q.wet).length).map(([id, q]) => [id, Object.fromEntries(Object.entries(q.wet).map(([k, v]) => [k, v.length]))]);
say('nothing of a camp stands under the water, and nobody sits there', !bad(r).length && Object.keys(r).length >= 4, bad(r));
say('the two camps of the kings at Kampilya stay camps: nine tents and two fires with people at least', ['loc_kings_camp_kampilya', 'loc_kuru_camp_kampilya'].every((id) => r[id] && r[id].tents >= 9 && r[id].people >= 8), Object.fromEntries(Object.entries(r).map(([k, o]) => [k, o.tents])));
const c = await look([['game/scene_places_mid.js', '> T.sea + 0.05);', '> -99);']]); say('without the look at the ground the check finds the tents in the river', bad(c).some(([id, q]) => id === 'loc_kuru_camp_kampilya' && q.tents), bad(c));
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
