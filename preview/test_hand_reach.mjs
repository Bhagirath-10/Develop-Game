// What he is to take, to come to or to bring to can be reached, on the open land (test_put_down.mjs asks it on the town's tiles).  Every
// thing a stage puts down is put there by the game's own rules (game.js spawnProp, set_down.js, settled.js, teams.js; the pieces by
// systems.js setupCollect), on flat land with nothing else on it, eight times with the carts turned another way.  Then a man walks
// in from 20 m on every side, a quarter of a metre at a time, round the standing carts and chariots: each piece must come within
// the reach of the hand (1.3 m, systems.js updatePickups), each go_to and deliver place within its radius; and no two carts stand
// in each other.  Found by a play: the ghee of chapter 17 lay under two carts on one spot, and the mission stood still; and
// the last harness part of chapter 2 in the side of Bhanu's chariot.
//   node test_hand_reach.mjs        ONLY=ch17,...   these missions
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code, worldOf } from './doc21_world.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.json') ? [path.join(d, e.name)] : [])).sort();
const HAND = 1.3, S = 0.25, FAR = 20, BODY = 0.3, TURNS = Number(process.env.TURNS || 8), only = process.env.ONLY ? process.env.ONLY.split(',') : null;
Math.random = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);

async function look(cut, only) {
  const M = await code(cut), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), w = worldOf(M, []); w.land = { heightAt: () => 4, treeAt: () => null, beingCleared: () => false };
  const spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), spot = new Map(spec.spots.map((q) => [q[3], { x: q[0], y: q[1] }]));
  const state = { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, g = Object.create(M.Game.prototype); let frame = 0, base = null;
  const solid = new M.Solid({ state, hero: { obj: new T.Group(), rig: null }, world: w, game: () => g, ctl: () => null, npcs: () => [], frame: () => ++frame }), near = M.main.near({ world: w, solid, state, game: g }); solid.c.floorAt = near.floorAt;
  // (the first place of what is asked is the middle of the flat land; the others lie from it as they do in the game)
  const here = (id) => { const k = typeof id === 'string' ? spot.get(id) : null; return k && base ? { x: 8.5 + k.x - base.x, y: 9.5 + k.y - base.y } : null; };
  Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), slots: new Map(), locCache: new Map(), moved: new Map(), hub: { log() {}, world: { heroId: 'npc_karna' } }, bus: { emit() {}, on() {} }, hud: { lang: 'en', toast() {} }, params: new URLSearchParams(), nextId: 1, solid, state, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt: null, hero: { obj: new T.Group(), rig: { height: 1.75 } } }, camera: null, location: here });
  const cleanup = [], ctx = { cleanup, entitiesFor: (t) => cleanup.filter((e) => e.localId === t || e.npcId === t), positionOf: here, resolveLocation: here, playerPosition: () => g.f0ToKm(g.heroF0()), runner: { tracker: { active: [] }, dialogue: { queue: [] } } };
  const s = Object.create(M.MissionWorld.prototype); Object.assign(s, { g, gaps: { places: {}, characters: {}, props: {}, systems: {}, notes: [] }, pickups: [], cuts: [], dark: null, builtTile: () => false, standInPlace: (id, r) => r || { x: 0, y: 0 } }); s.loads = new M.Loads(s); s.apart = new M.Apart(s); Object.defineProperty(s, 'ctx', { value: ctx }); g.sys = s; g.runner = { ctx, dialogue: null };
  g.settled = new M.Settled(g); g.settled.seen = () => false; g.beingCleared = () => false;
  const cars = () => [...g.props.values()].filter((p) => p.car && p.look).map((p) => { const y = p.look.rotation.y, a = p.look.position; return { p, x: a.x, z: a.z, s: Math.sin(y), c: Math.cos(y), front: /chariot/.test(p.model) ? 3.3 : /^ox_cart/.test(p.model) ? 3.2 : 2.4 }; });
  // (the body of a cart as solid_bodies.js has it: from 0.8 m behind the axle to the end of the pole, 0.72 m to each side)
  const gap = (C, x, z) => { const dx = x - C.x, dz = z - C.z, a = dx * C.s + dz * C.c, b = dx * C.c - dz * C.s; return Math.hypot(a - Math.max(-0.8, Math.min(C.front, a)), b) - 0.72; };
  const bad = new Map(), count = { stages: 0, carts: 0, pieces: 0, places: 0 }, say = (id, what) => { if (!bad.has(id)) bad.set(id, [what, 0]); bad.get(id)[1]++; };
  for (const f of files(path.join(GAME, 'missions'))) {
    const d = JSON.parse(fs.readFileSync(f, 'utf8')), id = path.basename(f, '.json'); if (!d.stages || (only && !only.some((o) => id.startsWith(o)))) continue; const kept = [];
    for (const st of d.stages) {
      const gone = (st.on_enter || []).filter((a) => a.do === 'despawn').map((a) => a.id); for (const x of gone) for (let i = kept.length - 1; i >= 0; i--) if (kept[i].id === x) kept.splice(i, 1);
      const mine = (st.on_enter || []).filter((a) => a.do === 'spawn_prop' && a.location && spot.has(a.location)); for (const a of mine) { const i = kept.findIndex((k) => k.id === a.id); if (i >= 0) kept.splice(i, 1); kept.push(a); }          // (put down in two ways the story can go: one of them is there)
      const goals = (st.objectives || []).filter((o) => ['collect', 'go_to', 'deliver'].includes(o.type) && !((o.params || {}).drift || (o.params || {}).spot_by || (o.params || {}).trail_to)); if (!kept.length) continue; count.stages++;
      for (const at of new Set([...mine.map((a) => a.location), ...goals.map((o) => o.location).filter((l) => spot.has(l))])) for (let turn = 0; turn < TURNS; turn++) {
        base = spot.get(at); const by = kept.filter((a) => { const k = here(a.location); return Math.hypot(k.x - 8.5, k.y - 9.5) < 0.04; }); if (!by.length) break;
        g.npcs.clear(); g.props.clear(); g.slots.clear(); g.settled.clear(); g.root.clear(); cleanup.length = 0; s.pickups = []; s.loads.reset(); state.pos.copy(g.sceneOf(V(500, 4, -500 + 18)));
        for (const a of by) { const pid = g.spawnProp(a.model || a.prop || 'jar', here(a.location), { localId: a.id }); cleanup.push({ kind: 'prop', entityId: pid, localId: a.id, model: a.model }); }
        for (let k = 0; k < 3; k++) g.settled.update(0.1);
        const C = cars(); if (!turn) count.carts += C.length; if (!C.length) break;
        for (let i = 0; i < C.length; i++) for (let j = 0; j < i; j++) { let least = 9; for (let a = -0.8; a <= C[i].front; a += 0.2) least = Math.min(least, gap(C[j], C[i].x + C[i].s * a, C[i].z + C[i].c * a) - 0.72); if (least < 0) say(`${id}/${st.id}`, `${C[i].p.localId} stands in ${C[j].p.localId}`); }
        const asked = goals.filter((o) => { const k = o.location && here(o.location), e = !k && s.entities(o.target)[0]; return e || (k && Math.hypot(k.x - 8.5, k.y - 9.5) < 0.04); }), put = new Set(), todo = [], n = FAR / S, open = (i, j) => C.every((c) => gap(c, 500 + i * S, -500 + j * S) > BODY); let walked = false;
        const comes = (p, r) => { if (!walked) { walked = true; const add = (i, j) => { const k = i * 1000 + j; if (Math.abs(i) > n || Math.abs(j) > n || put.has(k) || !open(i, j)) return; put.add(k); todo.push([i, j]); }; add(n, n); while (todo.length) { const [i, j] = todo.pop(); add(i + 1, j); add(i - 1, j); add(i, j + 1); add(i, j - 1); } }
          const ci = Math.round((p.x - 500) / S), cj = Math.round((p.z + 500) / S), m = Math.min(n, Math.ceil(r / S)); if (Math.abs(ci) > n || Math.abs(cj) > n) return true; for (let i = ci - m; i <= ci + m; i++) for (let j = cj - m; j <= cj + m; j++) if (put.has(i * 1000 + j) && Math.hypot(500 + i * S - p.x, -500 + j * S - p.z) < r - 0.1) return true; return false; };
        for (const o of asked) {
          if (o.type === 'collect') { s.pickups = []; s.loads.reset(); s.setupCollect(o); const P = s.pickups.filter((p) => p.objectiveId === o.id); if (!turn) count.pieces += P.length; P.forEach((p, i) => { if (C.some((c) => gap(c, p.pos.x, p.pos.z) < -0.2)) say(`${id}/${o.id}`, `piece ${i + 1} of ${P.length} lies under a cart or its team`); else if (!comes(p.pos, HAND)) say(`${id}/${o.id}`, `piece ${i + 1} of ${P.length} is out of the hand's reach`); }); }
          else if (here(o.location)) { if (!turn) count.places++; if (!comes(g.kmToF0(here(o.location)), Math.max(1, o.radius_m || 3))) say(`${id}/${o.id}`, 'nobody comes to the place'); }
        }
      }
    }
  }
  return { bad: [...bad].map(([k, v]) => `${k}: ${v[0]} (${v[1]} times)`), count };
}
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
const r = await look(null, only); for (const b of r.bad) console.log('  ', b);
say('on the open land every piece, place and goal can be reached past the carts and chariots of its stage, and no two of these stand in each other', !r.bad.length && (only ? r.count.carts > 0 : r.count.carts > 60 && r.count.pieces > 30), { ...r.count, out_of_reach: r.bad.length });
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
