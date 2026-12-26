// The files of a page carry places as they were on the day the towns were built (manifest.json, <tile>_placements.json); the game's
// data are today's (game/world/regions.json).  A place moved in between stood in two spots: the house of lac, 160 m, and chapter 4's
// tunnel could not be won, on GitHub's page only.  So:
//   1. every field of every place, town and tile in the packed files is compared with today's data.  What differs must be in OLD,
//      with the reason; anything else FAILS, and so does a page built after the change that still has the old value
//   2. the game's own list after its start (systems.js placesOfNow) is today's in every field, new and gone places too
//   node test_packed_places.mjs        TILES=<assets/tiles>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { tilesAt, code } from './doc21_world.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), R = JSON.parse(fs.readFileSync(path.join(HERE, '../game/world/regions.json'), 'utf8'));
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
// place or town, field: [the packed value, today's, why the game is right all the same]
const OLD = {
  'lac_house pos_km': [[7.5, 9.4], [7.66, 9.4], 'moved out of the houses on 22 December; the game takes the place from the map data and clears its ground when the tile comes in (land.js clearTile)'],
  'hindon_ford pos_km': [[7.25, 9], [7.03, 8.303], "the ford lies where the king's road crosses the river since 24 December; the game takes the place from the map data"],
  'hindon_ford new': [false, true, 'the same: it stands on the tile north of its old one now'],
  'arena clear_m': [0, 75, 'the open ground was asked for on 22 December, after the towns were built; the game takes the houses away when the tile comes in'],
  'indra_pole_ground clear_m': [0, 45, 'the same'],
};
// (the builder knows a land by one word of its name: tile_build.py BIOMES; "riverine_farmland" is built as farmland)
const KIND = [...(/^BIOMES = \{([^]*?)^\}/m.exec(fs.readFileSync(path.join(HERE, '../pipeline/tile_build.py'), 'utf8'))[1].matchAll(/^ {4}'([a-z_]+)':/gm))].map((x) => x[1]), kindOf = (b) => KIND.find((k) => String(b).includes(k)) || b;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), dir = tilesAt();
if (!dir) { console.log("skipped: the towns' real tiles are not at hand"); process.exit(0); }
const M = JSON.parse(fs.readFileSync(path.join(dir, '../manifest.json'), 'utf8')), P = M.tiles.map((t) => [t, JSON.parse(fs.readFileSync(path.join(dir, t.id, `${t.id}_placements.json`), 'utf8'))]);
const pois = R.regions.flatMap((r) => (r.poi || []).map((p) => ({ ...p, unlock_chapter: p.unlock_chapter ?? r.unlock_chapter }))).filter((p) => p.pos_km), on = (p, t) => Math.floor(p.pos_km[0]) === t.x && Math.floor(p.pos_km[1]) === t.y, diff = [];
const put = (where, id, field, packed, now) => { if (!same(packed, now)) diff.push({ where, key: `${id} ${field}`, packed, now }); };
const lists = (where, packed, today, fields) => { const a = new Map(packed.map((p) => [p.id, p])), b = new Map(today.map((p) => [p.id, p])); for (const [id, p] of a) { const q = b.get(id) || pois.find((x) => x.id === id); if (!q) { put(where, id, 'gone', true, false); continue; } for (const [f, of] of fields) put(where, id, f, p[f], of(q, p)); } for (const id of b.keys()) if (!a.has(id)) put(where, id, 'new', false, true); };
lists('manifest', M.pois, pois.filter((p) => M.tiles.some((t) => on(p, t))), [['name', (q) => q.name], ['kind', (q) => q.kind], ['pos_km', (q) => q.pos_km], ['clear_m', (q, p) => q.clear_radius_m ?? p.clear_m]]);
const towns = R.regions.flatMap((r) => (r.settlements || []).map((s) => ({ ...s })));
for (const [t, p] of P) {
  lists(t.id, p.markers || [], pois.filter((q) => on(q, t)), [['name', (q) => q.name], ['kind', (q) => q.kind], ['pos_km', (q) => q.pos_km], ['unlock_chapter', (q) => q.unlock_chapter]]);
  for (const s of p.settlements || []) { const q = towns.find((x) => x.id === s.id); if (!q) { put(t.id, s.id, 'gone', true, false); continue; } put(t.id, s.id, 'name', s.name, q.name); put(t.id, s.id, 'kind', s.kind, q.kind); put(t.id, s.id, 'pos_km', [t.x + s.pos[0] / 1000, t.y + s.pos[1] / 1000].map((v) => +v.toFixed(4)), q.pos_km.map((v) => +v.toFixed(4))); put(t.id, s.id, 'radius_m', s.radius, Math.round((q.size || 0) * 500)); }
  const now = R.tiles.find((x) => x.id === t.id); if (now) { for (const f of ['x', 'y', 'region']) put('manifest', t.id, f, t[f], now[f]); put('manifest', t.id, 'biome', kindOf(t.biome), kindOf(now.biome)); }
}
const known = (d) => OLD[d.key] && same(OLD[d.key][0], d.packed) && same(OLD[d.key][1], d.now), news = diff.filter((d) => !known(d));
for (const d of diff) console.log(`  ${known(d) ? 'known' : 'NEW'}  ${d.where}  ${d.key}: packed ${JSON.stringify(d.packed)}, today ${JSON.stringify(d.now)}${known(d) ? `  (${OLD[d.key][2]})` : ''}`);
say('what the packed files say of places, towns and tiles is today\'s, or a difference with its reason', !news.length && M.pois.length > 5, { page: M.generated, places: M.pois.length, tiles: P.length, known: diff.length - news.length, new: news.map((d) => `${d.where} ${d.key}`) });
const G = (await code()), list = JSON.parse(JSON.stringify(M)), want = pois.filter((p) => M.tiles.some((t) => on(p, t))); G.placesOfNow(list, R);
const wrong = want.filter((p) => { const q = list.pois.find((x) => x.id === p.id); return !q || !same(q.pos_km, p.pos_km) || q.name !== p.name || q.kind !== p.kind || (p.clear_radius_m != null && q.clear_m !== p.clear_radius_m); }).map((p) => p.id);
say("the game's own list after its start is today's, new and gone places too", !wrong.length && list.pois.length === want.length, { places: list.pois.length, wrong });
// and it does so for any of them
const odd = JSON.parse(JSON.stringify(M)), a = odd.pois.pop(); odd.pois[0].pos_km = [odd.pois[0].pos_km[0] + 0.2, 1]; odd.pois[1].clear_m = 7777; odd.pois.push({ id: 'no_such_place', name: 'x', kind: 'x', pos_km: [8.5, 9.5], clear_m: 0 }); G.placesOfNow(odd, R);
say('one moved, one new, one gone, one with another open ground: all set right', same(odd.pois.map((p) => [p.id, p.pos_km]).sort(), list.pois.map((p) => [p.id, p.pos_km]).sort()) && odd.pois.some((p) => p.id === a.id) && !odd.pois.some((p) => p.clear_m === 7777 && want.find((q) => q.id === p.id).clear_radius_m != null), odd.pois.length);
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
