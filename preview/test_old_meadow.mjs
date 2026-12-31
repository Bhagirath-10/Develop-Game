// A save of free play from before the far towns (Girivraja, Dwaraka, Takshashila, Manipura): where he stood on a meadow there may
// be a house now.  Without a browser, on the big land: put into the middle of each house he is set on open ground beside it
// (game/walled_in.js oldPlace), once the town stands and not before; one who stood in the street stays where he is.
//   node test_old_meadow.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf } from './doc21_world.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8'));
const M = await code(), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), fn = new M.LandFn(spec);
let failed = 0; const say = (what, ok, more) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(more)}`); };
for (const id of ['girivraja', 'dwaraka', 'takshashila', 'manipura']) {
  const s = spec.settlements.find((q) => q.id === id), w = worldOf(M, [], { x: Math.floor(s.x), y: Math.floor(s.y) }), towns = new M.LandTowns({ world: w, group: new T.Group(), fn, spec, phone: true });
  const land = w.land = { towns, spec, fn, treeAt: () => null, wallAhead: (p, d, l) => towns.wallAhead(p, d, l), heightAt: (p) => { const k = w.toWorldKm(p); return fn.height(k.x, k.y); } }, near = M.main.near({ world: w, land }), root = V(), state = { pos: V(), yaw: 0 };
  const g = { world: w, sys: { ways: { planner: { tiles: {} } }, dark: null, putHero: (at) => state.pos.copy(at) }, state, c: {}, npcs: new Map(), props: new Map(), hub: { log() {} }, f0ToKm: (v) => w.toWorldKm(v), heroF0: () => state.pos.clone(), kmToF0: (p) => w.toLocal(p.x, p.y), ground: (v) => w.heightAt(v, false), sceneOf: (v) => v.clone(), root: { position: root }, clearingNear: () => false,
    onGround: (v) => { v.y = w.heightAt(v, false) ?? v.y; return v; }, free: (v, r = 3, room = 0.8) => near.freeSpot(v, r, room) };
  const W = new M.WalledIn(g), lay = towns.lay(s), boxes = lay.solids, inside = (v, pad = 0) => { const k = w.toWorldKm(v), x = (k.x - s.x) * 1000, y = (k.y - s.y) * 1000; return boxes.some((b) => { const dx = x - b.x, dy = y - b.y, c = Math.cos(b.rot || 0), q = Math.sin(b.rot || 0); return Math.abs(dx * c + dy * q) < b.hw + pad && Math.abs(-dx * q + dy * c) < b.hd + pad; }); };
  let n = 0, wrong = 0, far = 0, early = 0, still = 0, open = 0; const go = (x, y) => { state.pos.copy(g.onGround(w.toLocal(s.x + x / 1000, s.y + y / 1000))); W.ask(); };
  for (const b of boxes.filter((_, i) => i % 7 === 0)) {
    towns.places.clear(); go(b.x, b.y); const was = state.pos.clone(); if (!inside(was)) continue; n++; W.update(); if (state.pos.distanceTo(was) > 0.1) early++;
    towns.places.clear(); for (let i = 0; i < 4 || (i < 30 && !towns.places.size && !towns.there(w.toWorldKm(state.pos))); i++) towns.update(w.toWorldKm(state.pos)); W.update();          // (a town comes in in small steps: until it stands)
    g.sys.dark && (g.sys.dark.t = 1); W.update(); g.sys.dark = null;
    if (inside(state.pos, 0.3)) wrong++; far = Math.max(far, state.pos.distanceTo(was));
  }
  for (let i = 0; i < 400; i++) { const x = ((i * 0.618) % 1 - 0.5) * s.size * 700, y = ((i * 0.414) % 1 - 0.5) * s.size * 700; go(x, y); if (inside(state.pos, 1.2)) continue; open++; const was = state.pos.clone(); for (let i = 0; i < 3; i++) towns.update(w.toWorldKm(state.pos)); W.update(); g.sys.dark && (g.sys.dark.t = 1); W.update(); g.sys.dark = null; if (state.pos.distanceTo(was) > 0.5) still++; }
  say(`${s.name}: from inside a house he is set beside it`, n > 10 && !wrong && !early && far < 40, { houses: n, still_inside: wrong, before_the_town_stands: early, farthest_m: Math.round(far) }); say(`${s.name}: in the street he stays`, open > 50 && !still, { places: open, moved: still });
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
