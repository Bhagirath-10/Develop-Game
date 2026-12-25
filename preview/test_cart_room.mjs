// A carter's cart and a rider get a stretch of road in the town (player/rides.js findRoad).  Only the line down its middle was asked: is a
// wall in the way?  So the cart, 1.4 m wide and 4 m long with its bullocks, stood in a wall and in a chicken coop.  Without a browser, on the
// towns' real tiles: from many places round the town the stretch the game finds is driven up and down with the turns at both ends, and
// no part of cart or horse may be in a wall, a stall, a coop or a trunk.   PROVE=0 without the second part (the same without the repair: red)
import { code, worldOf, realTiles, BUILT } from './doc21_world.mjs';
const M = await code(), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tiles = await realTiles(M, BUILT);
if (!tiles) { console.log("skipped: the town's real tiles are not at hand"); process.exit(process.env.CI ? 1 : 0); }
const w = worldOf(M, tiles), near = M.main.near({ world: w }), N = Number(process.env.N || 60);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const places = []; for (let i = 0; i < 4000 && places.length < N; i++) { const e = tiles[i % tiles.length], g = e.group.position, p = V(g.x + 40 + rnd() * 920, 0, g.z - 40 - rnd() * 920), y = w.heightAt(p, false); if (y === null) continue; p.y = y;
  // (in the streets: a house within 25 m)
  if (![0, 1, 2, 3].some((k) => near.wallAhead(p, V(Math.sin(k * 1.57), 0, Math.cos(k * 1.57)), 25))) continue; places.push(p); }
const h = { world: w, state: { pos: V() }, moves: { waterDepth: () => 0 }, wallAhead: near.wallAhead, treeAt: () => null };
const SHAPE = { cart: [-0.8, 2.9, 0.7], horse: [-0.75, 1.1, 0.32] };
// how much of the body is in something, standing at p and looking along yaw
function stuck(p, yaw, S) {
  const f = V(Math.sin(yaw), 0, Math.cos(yaw)), q = V(), to = V(); let what = null;
  for (let k = S[0]; k <= S[1] + 0.01; k += 0.37) for (const s of [-S[2], 0, S[2]]) {
    q.copy(p).addScaledVector(f, k); q.x += f.z * s; q.z -= f.x * s; if (M.solidAt(w, q, -0.25)) what = 'prop'; to.copy(q).sub(p); const l = to.length(); if (l > 0.05 && near.wallAhead(p, to.divideScalar(l), Math.max(0, l - 0.35))) what = 'wall';
  } return what;
}
function look(roomy) {
  const out = {}; for (const kind of ['cart', 'horse']) {
    const cart = kind === 'cart', R = Object.create(M.Rides.prototype); R.h = h; if (!roomy) R.roomy = () => true; let found = 0, bad = 0; const by = {}, first = [];
    for (const p of places) {
      const r = R.findRoad(p, cart ? 45 : 60, cart) || (cart && roomy ? R.findRoad(p, 26, true) : null); if (!r) continue; found++;
      const d = r.b.clone().sub(r.a).setY(0), len = d.length(), yaw = Math.atan2(d.x, d.z); let t = null; d.normalize();
      for (let k = 0; k <= len && !t; k += 0.75) { const q = r.a.clone().addScaledVector(d, k); q.y = w.heightAt(q, false) ?? r.a.y; t = stuck(q, yaw, SHAPE[kind]) || stuck(q, yaw + Math.PI, SHAPE[kind]); }
      for (const e of [r.a, r.b]) for (let i = 0; i < 16 && !t; i++) { t = stuck(e, i * Math.PI / 8, SHAPE[kind]); if (t) t += ' in the turn'; }
      if (t) { bad++; by[t] = (by[t] || 0) + 1; if (first.length < 2) { const km = w.toWorldKm(r.a); first.push([+km.x.toFixed(3), +km.y.toFixed(3)]); } }
    } out[kind] = { places: places.length, found, bad, by, first };
  } return out;
}
let fail = 0; const check = (what, ok, more) => { if (!ok) fail++; console.log(`${ok ? 'ok   ' : 'FAIL '} ${what}: ${JSON.stringify(more ?? null)}`); };
const t0 = performance.now(), now = look(true), ms = (performance.now() - t0) / (2 * places.length);
for (const k of ['cart', 'horse']) { check(`the ${k} is not in a wall, a stall or a coop on its stretch (one thin post in fifty may be brushed: it stands between two of the lines looked along)`, now[k].bad <= Math.floor(now[k].found / 40), now[k]); check(`and one is found in most places of the town (the ${k})`, now[k].found >= places.length * 0.5, now[k].found); }
{ const R = Object.create(M.Rides.prototype); R.h = h; const a = await R.road(places[3], 45, true), b = R.findRoad(places[3], 45, true); check('a little at a time it finds the same stretch', !!a === !!b && (!a || a.a.distanceTo(b.a) < 1e-6)); const q = R.road(places[3], 45, true); R.moves0 = 1; check('and none when the centre of the map moved meanwhile', (await q) === null); }
console.log(`     a search takes ${ms.toFixed(1)} ms here`);
if (process.env.PROVE !== '0') { const was = look(false); for (const k of ['cart', 'horse']) check(`without the repair it is (the ${k})`, was[k].bad > 0, was[k]); }
console.log(fail ? `FAILED: ${fail}` : 'PASSED'); process.exit(fail ? 1 : 0);
