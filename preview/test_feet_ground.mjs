// Who and what a mission puts down far from the player stands on the ground when he comes there.  It got the height of the land's
// formula; near him the ground is a drawn grid, or a town's own ground, up to three metres higher or lower: the drum keepers and
// their fire hung over Chaityaka, Yudhishthira a metre over the ground of the banyan.  game/early_ground.js sets each down once.  Here
// every person and thing of every mission is put down from where the player is at that moment, by the page's own code.
//   node test_feet_ground.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, BUILT } from './doc21_world.mjs';
const GAME = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${extra === undefined ? '' : JSON.stringify(extra)}`); };
const SIDE = 64, TOWN = new Set(BUILT.map((i) => i.split('_').slice(1).map(Number).join(','))), sq = (k) => Math.floor(k.x) + ',' + Math.floor(k.y);

async function look(cut) {
  const M = await code(cut), V = M.THREE.Vector3, spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), fn = new M.LandFn(spec), spot = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0], y: q[1] }]));
  const grid = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), fx = (x - X) * SIDE, fy = (y - Y) * SIDE, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, h = (a, b) => fn.height(X + a / SIDE, Y + b / SIDE), a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1); return u >= v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v; };
  const km = (v) => ({ x: 8 + v.x / 1000, y: 9 - v.z / 1000 }), f0 = (k) => new V((k.x - 8) * 1000, 0, (9 - k.y) * 1000);
  // (a town's ground: another one than the formula's, by as much as the real tiles have it)
  const town = (k) => fn.height(k.x, k.y) + 2.6 * Math.sin(k.x * 37) * Math.cos(k.y * 41); let inNow = false, hero = new V();
  const real = (k) => (TOWN.has(sq(k)) ? town(k) : grid(k.x, k.y)), g = Object.create(M.Game.prototype), W = Object.create(M.MissionWorld.prototype); W.g = g; W.builtTile = (k) => TOWN.has(sq(k)) || null;
  Object.assign(g, { c: {}, cine: null, sys: W, npcs: new Map(), props: new Map(), heroF0: () => hero, f0ToKm: km, sceneOf: (v) => v.clone(), ground: (v) => { const k = km(v); return (inNow ? real(k) : fn.height(k.x, k.y)) + (g.floor || 0); }, floorNew() {}, world: { land: { fn, terrain: { fineAt: (x, y) => inNow && !TOWN.has(sq({ x, y })) } }, tileAt: (x, y) => (inNow && TOWN.has(sq({ x, y })) ? {} : null), heightAt: (v) => { const k = km(v); return inNow ? real(k) : fn.height(k.x, k.y); } } });
  let nr = 0; const put = (k, npc, more = {}) => { inNow = false; g.floor = 0; g.cine = null; hero = f0(k).add(new V(900, 0, 0)); const F = g.earlyGround = new M.EarlyGround(g), pos = f0(k); pos.y = fn.height(k.x, k.y) + (more.up || 0); const x = { id: 'x' + nr++, pos, obj: { position: npc ? pos.clone() : new V() }, model: more.model || 'guard' }; if (npc) x.home = pos.clone(); else x.pickups = []; (npc ? g.npcs : g.props).set(x.id, x); F.put(x); return x; };
  const come = (x, s = 6) => { inNow = true; hero = x.pos.clone().add(new V(12, 0, 0)); for (let t = 0; t < s; t += 0.1) g.earlyGround.update(0.1); }, off = (x) => x.pos.y - real(km(x.pos)), bodyOff = (x) => (x.home ? x.obj.position.y : x.obj.position.y + (x.base ? x.base.y : x.pos.y)) - x.pos.y;
  const rows = []; let all = 0;
  for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => x.endsWith('.json')).sort()) { const m = read('missions/' + f);
    for (const s of m.stages || []) for (const a of [...(s.on_enter || []), ...(s.on_exit || [])]) { if (!/^spawn_(prop|npc)$/.test(a.do)) continue; const p = spot.get(a.location); if (!p) continue; all++; const npc = a.do === 'spawn_npc', x = put(p, npc, { model: a.model }), was = fn.height(p.x, p.y) - real(p); come(x); rows.push({ who: `${m.id}/${s.id}/${a.id}`, model: a.model || '', was, off: off(x), body: bodyOff(x) }); g.npcs.clear(); g.props.clear(); } }
  return { M, V, rows, all, put, come, off, g, spot, real, km, fn, set: (v) => { inNow = v; } };
}
const FLOATS = /boat|raft|ferry|sail/, r = await look(null), bad = (q) => q.rows.filter((x) => !FLOATS.test(x.model) && (Math.abs(x.off) > 0.03 || Math.abs(x.body) > 1e-6));
console.log(`  ${r.all} people and things with a place; ${r.rows.filter((x) => Math.abs(x.was) > 0.15).length} of them would be more than 15 cm off, were each put down from afar`);
say('each stands on the ground when the player is there, his body with him', r.all > 2500 && !bad(r).length, bad(r).slice(0, 5));
const peak = r.spot.get('loc_chaityaka_peak'), off0 = r.fn.height(peak.x, peak.y) - r.real(peak); say('the peak of Chaityaka is such a place (2 m before the hill had its level top, land/forms.js)', off0 > 0.3, +off0.toFixed(2));
const left = (x) => Math.abs(r.off(x) - off0) < 0.03, t = (more, f) => { const x = r.put(peak, true, more); if (f) f(x); r.come(x); return x; };
{ const table = r.put(peak, true, { up: 0.8 }); r.come(table); say('who stands on something higher stays there', Math.abs(r.off(table) - off0 - 0.8) < 1e-6); }
say('a boat stays on its water', left(t({ model: 'boat_sail_small' })));
say('who lies, falls, rides, is carried or walks is left alone', [(x) => { x.act = { id: 'lie' }; }, (x) => { x.down = true; }, (x) => { x.rideOn = {}; }, (x) => { x.vehicle = 'car'; }, (x) => { x.borne = true; }, (x) => { x.path = [new r.V()]; }].every((f) => left(t({}, f))));
{ const x = r.put(peak, true); x.pos.x += 3; const y = x.pos.y; r.come(x); say('who has moved since is not touched', x.pos.y === y); }
{ const x = r.put(peak, true); r.g.cine = {}; r.come(x); const during = left(x); r.g.earlyGround.update(0, true); say('not in a running scene, but before its first picture', during && Math.abs(r.off(x)) < 0.03); r.g.cine = null; }
{ const x = r.put(peak, true); r.come(x); const y = x.pos.y; x.pos.y = y + 0.5; r.come(x); say('once: what a floor or the game does to him later stays', x.pos.y === y + 0.5); }
{ const x = r.put(peak, true); r.set(true); r.g.heroF0().copy(x.pos).add(new r.V(200, 0, 0)); for (let i = 0; i < 40; i++) r.g.earlyGround.update(0.1); say('200 m away nothing is asked of it yet', left(x)); }
const c = await look([['game/early_ground.js', 'this.list.set(x, {', 'if (0) this.list.set(x, {']]); say('without it the check finds them in the air', bad(c).some((x) => /drum_fire\/drum_keepers/.test(x.who)) && bad(c).length > 100, bad(c).length);
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
