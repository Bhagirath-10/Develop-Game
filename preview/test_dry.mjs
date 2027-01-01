// Does everybody stand on dry ground?  Every place of game/world/locations.json that a mission names, as the game itself sets it
// (Game.location: freeSpot): the ground under it and round it, where a mission sets its people down (game.js slotFor: 2.2 m
// off, a free spot near it; 3 m asked here), is over the water line, on the towns' real tiles and on the open land.  Ankle deep
// is wet too: the river is drawn dark to its edge, and at the ghat of the water offerings the old king sat on the river.
// A place that is meant to be in the water stands on the list WET with its reason; one on the list that is dry now fails too.
//   node test_dry.mjs          TILES=<assets/tiles>  the real tiles        DRY_ALL=1  every place with its height
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';

const WET = {
  loc_karna_prayer_water: 'Karna stands to his knees in the Ganga and worships the sun; the chariot waits on the bank (chapter 2, Sons of the Reins)',
  loc_karna_noon: 'Karna worships the sun up to his shins in the river (chapter 11)',
  loc_noon_brahmin: 'at the edge of the river, before Karna (chapter 11)',
  loc_hastina_current: 'in the stream: the pot drifts, the hero swims after it (chapter 1)',
  loc_rope_boat: 'the ferry boat lies there in the shallows, a hand deep; he steps in (chapter 1, The Cut Rope)',
  loc_rope_boat_out: 'where the boat goes, out on the river (chapter 1)',
  loc_rope_wade: 'a bather in the river, to the waist, beside the crocodile (chapter 1)',
  loc_rope_pin: 'the mud by the ferry, ankle-deep: there he holds the rider down (chapter 1)',
  loc_rope_sweep_1: 'a man is swept off by the current, he swims to him (chapter 1)',
  loc_rope_sweep_2: 'the second man, further out (chapter 1)',
  loc_rope_seized: 'Drona bathes there, to the waist, and the crocodile takes him by the leg (chapter 1)',
  loc_hastina_ghat_current: 'to the knee in the stream below the bathing ghat: the boy of the atonement floats there and is lifted out (side_act_prayaschitta)',
  loc_khandava_reed_deep: 'the crocodile lies there, in the shallows by the ford (chapter 13)',
  loc_dvaipayana_water: 'Duryodhana hides in the lake and speaks from the water, bent and wounded, to his chest in it (chapter 16)',
  loc_hastina_child: 'in the stream, where the hero can stand: a child floats there and is lifted out (chapter 11)',
  loc_ganga_current: 'in the stream, where the hero can stand: a child floats there and is lifted out (chapter 18)',
  loc_tl_boat_1: 'a ferry boat lies there in the shallows, a hand deep (chapter 18, The Lord of the Ferry)',
  loc_tl_boat_2: 'the second ferry boat (chapter 18, The Lord of the Ferry)',
  loc_tl_boat_3: 'the third ferry boat (chapter 18, The Lord of the Ferry)',
  loc_tl_push_off: 'his boat lies out on the river, he begins in it (chapter 18, The Lord of the Ferry)',
  loc_tl_knoll_water: 'out on the river before the reed bank: so far he rows (chapter 18, The Lord of the Ferry)',
  loc_tl_k_boat_1: 'a boat of the reed bank, in the shallows (chapter 18, The Lord of the Ferry)',
  loc_tl_k_boat_2: 'the second boat of the reed bank (chapter 18, The Lord of the Ferry)',
  loc_tl_k_boat_3: 'the third boat of the reed bank (chapter 18, The Lord of the Ferry)',
  loc_tl_bride_far: 'the wedding boat drifts there with the bride in it (chapter 18, The Lord of the Ferry)',
  loc_tl_bride_near: 'the wedding boat lies there when he has pulled it in (chapter 18, The Lord of the Ferry)',
  loc_tl_islet_boat: 'the boat of the lamp, in the shallows (chapter 18, The Lord of the Ferry)',
  loc_tl_islet_step: 'out on the river before the lamp: so far he rows (chapter 18, The Lord of the Ferry)',
  loc_dr_b_1: 'his boat lies out on the river in the fog, he begins in it (chapter 18, Seven Tracks)',
  loc_dr_b_2: 'out on the river: so he rows (chapter 18, Seven Tracks)',
  loc_dr_b_3: 'out on the river: so he rows (chapter 18, Seven Tracks)',
  loc_ld_s_water: 'from there the small lamps go out on the river (chapter 18, One Last Deed)',
  loc_ld_s_boat: "Nila's boat lies there in the shallows, a hand deep (chapter 18, One Last Deed)",
};
// never asked: their tile is not on the page.  This check says nothing about them
const NOT_MEASURED = { loc_khandava_overlook: 'not measured, tile t_06_09 missing', loc_serpent_pool: 'not measured, tile t_06_09 missing' };
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), LEVEL = 0.65, RING = 3;
// who names which place, and who is set down there
const used = new Map(), sets = new Map(), put = (M, k, v) => M.set(k, (M.get(k) || new Set()).add(v));
for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json'))) {
  const id = f.replace('.json', ''), m = read('missions/' + f); for (const l of new Set(JSON.stringify(m).match(/\bloc_[a-z0-9_]+/g) || [])) put(used, l, id);
  for (const s of m.stages || []) for (const a of [...(s.on_enter || []), ...(s.on_exit || [])]) if (a.location && (a.do === 'spawn_npc' || (a.do === 'set_npc_task' && a.task === 'walk_to'))) put(sets, a.location, `${id}/${s.id}`);
}
const M = await code(), T = M.THREE, spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), land = new M.LandFn(spec), tiles = await realTiles(M, BUILT), kinds = new Map(read('world/locations.json').locations.map((l) => [l.id, l.kind]));
let w = null, g = null; if (tiles) {
  w = worldOf(M, tiles); clearGround(M, w, spec); const near = M.main.near({ world: w }); g = Object.create(M.Game.prototype);
  Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: { position: new T.Vector3() }, npcs: new Map(), hub: { log() {} }, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead }, locCache: new Map(), moved: new Map(), locs: new Map(), manifest: { pois: [] }, sys: { builtTile: () => true, rawPlace: () => null } });
}
const out = []; let onTiles = 0, onLand = 0;
for (const [x, y, , id] of spec.spots) {
  if (!id || !used.has(id)) continue; let H, km = { x, y };
  // (a place at the edge of a tile: beyond it the open land)
  if (w && w.tileAt(x, y)) { onTiles++; g.rawLocation = () => ({ x, y }); km = g.location(id); H = (a, b) => { const q = w.tileAt(a, b) ? w.heightAt(g.kmToF0({ x: a, y: b }), false) : null; return q === null || q === undefined ? land.height(a, b) : q; }; }
  else if (M.main && BUILT.includes(`t_${String(Math.floor(x)).padStart(2, '0')}_${String(Math.floor(y)).padStart(2, '0')}`)) { out.push({ id, gone: true }); continue; }
  else { onLand++; H = (a, b) => land.height(a, b); }
  const mid = H(km.x, km.y); let low = mid, wet = 0; for (let k = 0; k < 16; k++) { const h = H(km.x + Math.sin(k * Math.PI / 8) * RING / 1000, km.y + Math.cos(k * Math.PI / 8) * RING / 1000); if (h === null) continue; if (h < LEVEL) wet++; if (low === null || h < low) low = h; }
  out.push({ id, kind: kinds.get(id), mid: LEVEL - mid, low: LEVEL - low, wet, tile: !!(w && w.tileAt(x, y)) });
}
const gone = out.filter((o) => o.gone).map((o) => o.id), bad = out.filter((o) => !o.gone && o.low > 0), by = (o) => `${o.id} (${o.kind}${o.tile ? ', town' : ''}): ${o.mid > 0 ? o.mid.toFixed(2) + ' m of water' : 'dry by ' + (-o.mid).toFixed(2) + ' m'} in the middle, ${o.low.toFixed(2)} m of water within ${RING} m, ${o.wet} of 16 round it wet; sets down: ${[...(sets.get(o.id) || [])].join(', ') || 'nobody'}; named by ${[...used.get(o.id)].join(', ')}`;
if (process.env.DRY_ALL) for (const o of out) if (!o.gone) console.log(`     ${by(o)}`);
let failed = 0; for (const o of bad) if (!WET[o.id]) { failed++; console.log('FAIL ' + by(o)); } else console.log(`  wet as meant: ${o.id}: ${WET[o.id]}`);
for (const id of Object.keys(WET)) if (!bad.some((o) => o.id === id) && !gone.includes(id)) { failed++; console.log(`FAIL ${id} is on the list of the wet places, and it is ${out.some((o) => o.id === id) ? 'dry' : 'named by no mission'}: take it off`); }
const open = gone.filter((id) => !NOT_MEASURED[id]); if (open.length) console.log(`   on tiles that are not here, not asked: ${open.join(' ')}`); if (open.length && process.env.CI && !process.env.NO_TOWNS) { failed++; console.log('FAIL on GitHub only the places of the list NOT_MEASURED may be left out'); }
for (const [id, why] of Object.entries(NOT_MEASURED)) if (gone.includes(id)) console.log(`   ${id}: ${why}`); else { failed++; console.log(`FAIL ${id} is on the list of the places not measured, and its tile is here: take it off`); }
if (onTiles + onLand < 300) { failed++; console.log(`FAIL only ${onTiles + onLand} places looked at`); }
console.log(`${failed ? 'FAILED' : 'PASSED'}: ${onTiles} places on the towns' tiles and ${onLand} on the open land looked at, ${bad.length} in or at the water, ${gone.length} NOT measured, ${failed} wrong`); process.exit(failed ? 1 : 0);
