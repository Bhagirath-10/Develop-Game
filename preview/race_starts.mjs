// Room at the start of a race, for test_set_ways_land.mjs: the way to the line of
// the arena road led between two tents of the grooms, and the rival's horses stood in one of them.
import fs from 'node:fs'; import path from 'node:path';
const GAME = path.join(import.meta.dirname, '../game'), read = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
// the starts of all races with a car or a horse, and the places he comes there from (the goal before)
const RACES = new Map(); for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((f) => f.endsWith('.json'))) { const d = read('missions/' + f); let at = null, was = null; for (const st of d.stages || []) for (const o of st.objectives || []) { const p = o.params || {}; if (o.type === 'race' && !p.on_foot && !p.by_chariot && !p.mounted && !p.checkpoints) { const start = p.turning_post ? o.location : p.field && p.start_at ? p.start_at : at; if (start) { if (!RACES.has(start)) RACES.set(start, { def: d.id, places: new Set() }); for (const q of p.field ? [] : [at, was, p.turning_post]) if (q && q !== start) RACES.get(start).places.add(q); } } if (o.location && o.location !== at) { was = at; at = o.location; } } }
// (sides that are closed, degrees from north to the east: a rope with the people behind it, the king's stand, the house of the relay)
const RACE_SHUT = { loc_doab_relay: [[0, 115], [290, 360]], loc_arena_road_start: [[40, 140]], loc_ip_race_line: [[200, 340]] };
// c: { M, g, SP, W, w, list, spot, only }
export function raceStarts({ M, g, SP, W, w, list, spot, only }) {
  const m = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000;
  // the start of a race: whoever comes to it with a car, and the cars that drive off, have 5 m of room (two cars beside each other)
  // on the last 30 m from every side one can come from; nothing of the set stands there.  Sides: the ways of the missions (from the
  // place of the goal before), the course to the turning post, and all but those behind a rope or a stand (closed: told in RACE_SHUT)
  // (a start in a built town is asked too: what the set puts there is the same with and without the town's tile)
  const tiles = w.m.tiles, asks = g.sys.builtTile; w.m.tiles = []; g.sys.builtTile = () => false; const starts = []; for (const [id, from] of RACES) {
    const at = spot.get(id); if (!at) continue; const l = list.find((q) => q.id === id), S = l && l.set && M.SETS[l.set]; if (only && !only.some((o) => id.startsWith(o))) continue;
    for (const n of [...SP.live.keys()]) SP.drop(n); for (const q of list) { const o = spot.get(q.id), Q = q.set && M.SETS[q.set]; if (!o || !Q || m(o, at) > 150) continue; let st = 'on'; try { g.def = { id: from.def }; st = Q.state ? Q.state(g) : 'on'; } catch { st = 'on'; } if (st === null) continue; SP.build(q, Q, o, st || 'on'); }          // (null: it stands only while another mission runs)
    const c = g.kmToF0(at), solids = [...SP.live].flatMap(([n, L]) => L.solids.map((q) => { if (!L.tile) return { x: q.x, z: q.z, r: q.r, n }; const f = g.kmToF0({ x: L.tile.tile.x + q.x / 1000, y: L.tile.tile.y + q.y / 1000 }); return { x: f.x, z: f.z, r: q.r, n }; })).filter((q) => Math.hypot(q.x - c.x, q.z - c.z) < 40);
    const e = { id, set: l.set || null, solids: solids.length, bad: [] }, hit = (x, z) => solids.find((q) => Math.hypot(q.x - x, q.z - z) < q.r + 2.5), sides = new Map();
    for (let k = 0; k < 16; k++) sides.set(`${Math.round(k * 22.5)} deg`, [Math.sin(k * Math.PI / 8), -Math.cos(k * Math.PI / 8)]);
    for (const [name, [ux, uz]] of sides) { const deg = parseFloat(name); if ((RACE_SHUT[id] || []).some(([a, b]) => deg >= a && deg <= b)) continue; for (let d = 30; d >= 0; d -= 0.5) { const q = hit(c.x + ux * d, c.z + uz * d); if (q) { e.bad.push(`${name}, ${d} m from the line: ${q.n} at ${(q.x - c.x).toFixed(1)},${(q.z - c.z).toFixed(1)}`); break; } } }
    for (const f of from.places) { const a = spot.get(f); if (!a || m(a, at) < 5) continue; const r = W.whole(a, at, false); if (!r) continue; let q = a; for (const p of r) { const L = m(q, p); for (let d = 0; d <= L; d += 0.5) { const v = g.kmToF0({ x: q.x + (p.x - q.x) * d / (L || 1), y: q.y + (p.y - q.y) * d / (L || 1) }), h = Math.hypot(v.x - c.x, v.z - c.z); if (h > 30 && !e.come) continue; if (h <= 30 && (!e.come || !e.come.includes(f))) (e.come = e.come || []).push(f, `${Math.round((Math.atan2(v.x - c.x, -(v.z - c.z)) * 57.3 + 360) % 360)} deg`); const o = h <= 30 && hit(v.x, v.z); if (o) { e.bad.push(`the way from ${f}, ${h.toFixed(1)} m from the line: ${o.n} at ${(o.x - c.x).toFixed(1)},${(o.z - c.z).toFixed(1)}`); break; } } q = p; } }
    starts.push(e); for (const n of [...SP.live.keys()]) SP.drop(n);
  }
  w.m.tiles = tiles; g.sys.builtTile = asks; return starts;
}
export function sayStarts(starts, say, least) {
  for (const e of starts) { if (e.bad.length || process.env.SET_ALL) console.log('   race', JSON.stringify(e)); }
  say('two cars beside each other come to the start of every race, nothing of a set is in their way', !starts.some((e) => e.bad.length) && starts.length > least, { starts: starts.length, with_a_set: starts.filter((e) => e.solids).length, wrong: starts.filter((e) => e.bad.length).length });
}
