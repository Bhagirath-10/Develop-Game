// The pieces of a goal that gathers lie on the ground he walks on.  They are laid while he may be far away, with the height
// of the land's formula; near him the ground is a drawn grid, and in the ravine of ch18's forest the two are two metres apart:
// two baskets of fruit hung in the air and one lay under the earth.  game/systems.js toGround sets each piece on the drawn
// ground as he comes near; what lies on something (a floor, a table, a cart) or drifts on the river stays as it is.
//   node test_goods_ground.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code } from './doc21_world.mjs';
const GAME = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${extra === undefined ? '' : JSON.stringify(extra)}`); };
const SIDE = 64;          // squares a side of the finest kilometre (land/terrain.js FINE)
say('the drawn grid of this check is the page\'s own', new RegExp(`export const FINE = ${SIDE};`).test(fs.readFileSync(path.join(GAME, '../preview/src/land/terrain.js'), 'utf8')));

async function look(cut) {
  const M = await code(cut), V = M.THREE.Vector3, spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), fn = new M.LandFn(spec), spot = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0], y: q[1] }]));
  const grid = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), fx = (x - X) * SIDE, fy = (y - Y) * SIDE, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, h = (a, b) => fn.height(X + a / SIDE, Y + b / SIDE), a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1); return u >= v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v; };
  const km = (v) => ({ x: 8 + v.x / 1000, y: 9 - v.z / 1000 }), f0 = (k) => new V((k.x - 8) * 1000, 0, (9 - k.y) * 1000); let hero = null;
  const g = { heroF0: () => hero, f0ToKm: km, sceneOf: (v) => v.clone(), world: { land: { fn }, heightAt: (v) => { const k = km(v); return grid(k.x, k.y); } } }, W = Object.create(M.MissionWorld.prototype); W.g = g; W.loads = { carries: () => false };
  // one piece as addPickup has laid it, he stands `off` m from it: how high over the drawn ground is it then?
  const over = (k, o = {}) => { const pos = f0(k); pos.y = fn.height(k.x, k.y) + (o.up || 0); hero = pos.clone().add(new V(o.off || 12, 0, 0)); const lift = 0.35, mesh = { position: pos.clone().add(new V(0, lift, 0)), rotation: {} }, p = { pos, mesh, still: true, taken: false, objectiveId: 'x', ...(o.drift ? { drift: { v: new V(), end: pos.clone() } } : {}) }; W.pickups = [p]; W.updatePickups(1); return { y: p.pos.y - grid(k.x, k.y), was: fn.height(k.x, k.y) + (o.up || 0) - grid(k.x, k.y), mesh: mesh.position.y - lift - p.pos.y }; };
  const rows = []; let goals = 0, all0 = 0;
  for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) { const m = read('missions/' + f), put = new Map();
    for (const s of m.stages || []) { for (const a of s.on_enter || []) if (/^spawn_(prop|npc)$/.test(a.do)) put.set(a.id, a);
      for (const o of s.objectives || []) { if (o.type !== 'collect') continue; all0++; const P = o.params || {}, own = put.get(o.target), n = o.count || 1; let at = spot.get(P.apart_from) || (own && spot.get(own.location)) || spot.get(o.location), all = null;
        if (Array.isArray(P.apart_at)) all = P.apart_at.map((q) => (Array.isArray(q) ? { x: q[0], y: q[1] } : spot.get(q))).filter(Boolean); else if (!at) continue; else { const to = P.apart_to && (Array.isArray(P.apart_to) ? { x: P.apart_to[0], y: P.apart_to[1] } : spot.get(P.apart_to)); all = (P.apart_m ? M.apartSpots(n, f0(at), to ? f0(to) : null, Number(P.apart_m)) : [f0(at)]).map(km); }
        goals++; for (const k of all) rows.push([`${m.id}/${o.id}`, over(k), k]); } } }
  return { rows, goals, all0, over };
}
const r = await look(null), off = (q) => q.rows.filter(([, v]) => Math.abs(v.y) > 0.03 || Math.abs(v.mesh) > 1e-6).map(([k, v]) => `${k} ${v.y.toFixed(2)}`);
console.log(`  ${r.goals} of ${r.all0} goals that gather have a place of their own (the others lie on a way or beside him), ${r.rows.length} pieces; laid more than 15 cm off the drawn ground: ${r.rows.filter(([, v]) => Math.abs(v.was) > 0.15).map(([k, v]) => `${k} ${v.was.toFixed(2)}`).join(', ')}`);
say('every piece lies on the drawn ground when he is near', r.goals > 150 && !off(r).length, off(r));
const at = r.rows.find(([k, v]) => /ch18_the_forest_fire\/roots/.test(k) && v.was > 2)[2], table = r.over(at, { up: 0.8 }), floor = r.over(at, { up: 0.1 }), river = r.over(at, { drift: true }), far = r.over(at, { off: 200 });
say('what lies on a table or on a floor stays there', table.y === table.was && floor.y === floor.was, { table: +table.y.toFixed(2), floor: +floor.y.toFixed(2) });
say('what drifts on the river is left alone, and what is still far away too', river.y === river.was && far.y === far.was);
const c = await look([['game/systems.js', 'this.toGround(p, hero); }', '}']]); say('without the look at the ground the check finds the baskets in the air', off(c).some((x) => /roots 2\./.test(x)), off(c));
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
