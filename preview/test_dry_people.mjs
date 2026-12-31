// Nobody is set down in the river beside a player who swims (game/dry_ground.js).  Every stage of every mission that brings a person without
// a place of his own (he comes to the player): the player stands where the goal before has left him, the game's own slotFor sets
// the person down, and there the water is not deeper than the knee.  And: a scene that follows a goal in deep water has a way to the bank before it
// (the teacher spoke on the steps, the player heard him fifty metres out in the stream).
//   node test_dry_people.mjs          TILES=<assets/tiles>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf, realTiles, clearGround, BUILT } from './doc21_world.mjs';

// a talk in the water, as meant
const IN_WATER = {          // he sits in his boat before the bank; the choice itself sets him down on it (params.start_at, start_near_m)
  'ch18_end_the_toll/the_island_nila': 'he comes by boat, the choice sets him down before the lamp', 'ch18_end_the_toll/the_island_girl': 'he comes by boat, the choice sets him down before the lamp',
};
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')), LEVEL = 0.65, KNEE = 0.45;
const M = await code(), T = M.THREE, spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), land = new M.LandFn(spec), tiles = await realTiles(M, BUILT), at = new Map(spec.spots.filter((s) => s[3]).map((s) => [s[3], { x: s[0], y: s[1] }]));
const w = worldOf(M, tiles || []); if (tiles) clearGround(M, w, spec); const near = M.main.near({ world: w });
const own = w.heightAt.bind(w); w.heightAt = (v, b) => { const k = w.toWorldKm(v), q = w.tileAt(k.x, k.y) ? own(v, b) : null; return q === null || q === undefined ? land.height(k.x, k.y) : q; };       // (beyond the tiles the open land)
const g = Object.create(M.Game.prototype); let hero = null;
Object.assign(g, { world: w, origin0: { ...w.origin }, root: { position: new T.Vector3() }, npcs: new Map(), slots: new Map(), locs: new Map(), locCache: new Map(), moved: new Map(), manifest: { pois: [] }, hub: { log() {} }, places: null, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead }, sys: { builtTile: () => true, rawPlace: () => null } });
g.heroF0 = () => hero.clone();
let failed = 0, set = 0, wet = 0, talks = 0; const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL ' + what); } };
const depth = (v) => LEVEL - g.ground(v), slot = (km) => { hero = g.onGround(g.kmToF0(km)); g.slots = new Map(); g.floors = null; return { hero: depth(hero), him: depth(g.slotFor({ npcId: 'npc_x', model: 'guard' })) }; };
// the way out into the stream: a thing that drifts is caught anywhere on its way, out_m from the bank toward its place
const ends = (o) => { const D = o.params && o.params.drift, a = D && at.get(D.toward), p = at.get(o.location) || at.get(o.target); if (a) return [a]; return p ? [p] : []; };
const TALK = /^(watch_cutscene|choose|talk_to)$/;
for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) {
  const m = read('missions/' + f), by = new Map(m.stages.map((s) => [s.id, s]));
  for (const s of m.stages) {
    const goals = (s.objectives || []).filter((o) => !o.optional);
    // where the player is as the stage begins: the last goal with a place, here or in the stages before
    let q = s, last = null, k = 0; while (!last && k++ < 12) { q = m.stages.find((x) => x.next === q.id || (Array.isArray(x.next) && x.next.some((n) => (n.stage || n.to || n) === q.id))) || m.stages[m.stages.indexOf(q) - 1]; if (!q) break; last = [...(q.objectives || [])].reverse().find((o) => !o.optional && ends(o).length); }
    if (!last) continue;
    for (const km of ends(last)) {
      const come = (s.on_enter || []).filter((a) => a.do === 'spawn_npc' && !a.location);
      if (come.length) { set += come.length; const r = slot(km); if (r.hero > KNEE) wet++; check(r.him <= KNEE, `${m.id}/${s.id}: ${come.map((a) => a.id).join(', ')} beside the player after "${last.id}": ${r.him.toFixed(2)} m of water`); }
      const first = goals[0]; if (!first || !TALK.test(first.type) || first.location) continue; hero = g.onGround(g.kmToF0(km)); const d = depth(hero); talks++;
      if (d > KNEE) { const id = `${m.id}/${s.id}`; if (IN_WATER[id]) console.log(`  in the water as meant: ${id}: ${IN_WATER[id]}`); else check(false, `${id}: the talk begins where "${last.id}" has left the player, in ${d.toFixed(2)} m of water: a goal on the bank belongs before it`); }
    }
  }
}
// the case itself: fifty metres out in the river of Hastinapura
const mid = at.get('loc_hastina_current'), r = tiles && mid ? slot(mid) : null; if (r) { console.log(`   the pot in the stream: the player in ${r.hero.toFixed(2)} m, the one who comes to him in ${r.him.toFixed(2)} m`); check(r.hero > KNEE && r.him <= 0, 'the servant waits on the bank'); }
else if (process.env.CI && !process.env.NO_TOWNS) check(false, 'the tiles are not at hand');
check(set >= 15 && talks >= 50, `only ${set} people and ${talks} talks looked at`);
console.log(`${failed ? 'FAILED' : 'PASSED'}: ${set} people who come to the player without a place (${wet} of them while he is in the water), ${talks} talks after a goal with a place`); process.exit(failed ? 1 : 0);
