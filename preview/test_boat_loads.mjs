// The boat he rows carries what the words of the goal say (params.boat_ride of every objective in game/missions): "Row the pots across" had an empty
// boat, and of three pilgrims one was in it.  No browser: the words of the goal (and of the goal before it in its stage, params.after, when it says "them")
// name people, things or animals; boat_ride.with must name as many people as are said, each with a spawn of his own (a number in a model's name,
// pilgrim_x3, draws animals several times, never people), and boat_ride.load must be of that kind, as many as said, and all inside the boat.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'); let bad = 0;
const check = (n, ok, d) => { console.log(ok ? 'PASS' : 'FAIL', n, d === undefined ? '' : JSON.stringify(d)); if (!ok) bad++; };
const N = { two: 2, both: 2, three: 3, four: 4, five: 5, six: 6 }, PEOPLE = /\b(pilgrims?|people|family|women|men|children|passengers?|girl|boys?)\b/, THINGS = { pots: /\b(pots|jars)\b/, goats: /\bgoats?\b/ };
// what the words say is in the boat: null, or { people, kind, n }.  A man he rows TO, and "back" for the next load: nothing yet
export function said(en, before = '') {
  const t = en.toLowerCase(); if (/\brow back\b(?!.*\bthem\b)|\brow to him\b/.test(t) && !before) return null;
  const from = /\bthem\b|\ball\b/.test(t) || (before && !PEOPLE.test(t) && !Object.values(THINGS).some((r) => r.test(t))) ? `${t} ${before.toLowerCase()}` : t; if (/\bback\b.*\bfor the\b|\bempty\b/.test(t)) return null;
  const n = Object.entries(N).reduce((a, [w, k]) => (new RegExp(`\\b${w}\\b`).test(`${from} ${before.toLowerCase()}`) ? k : a), 0);
  for (const [kind, r] of Object.entries(THINGS)) if (r.test(from)) return { kind, n: n || (/\bgoat\b/.test(from) ? 1 : 2) };
  return PEOPLE.test(from) || (n && /\ball\b/.test(from)) ? { people: true, n: n || 1 } : null;
}
let L = null; try { L = await import('./src/game/boat_load.js'); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
let goals = 0, loaded = 0; const wrong = [];
for (const f of fs.readdirSync(DIR).filter((q) => q.endsWith('.json'))) {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), spawns = new Map(); (function walk(o) { if (!o || typeof o !== 'object') return; if (o.do === 'spawn_npc' || o.do === 'spawn_prop') spawns.set(o.id, o); Object.values(o).forEach(walk); })(m);
  for (const s of m.stages) for (const o of s.objectives) {
    const r = o.params && o.params.boat_ride; if (!r) continue; goals++; const who = `${m.id}/${o.id}`, en = (o.hud && o.hud.en) || '', b = o.params.after && s.objectives.find((q) => q.id === o.params.after), want = said(en, b && b.hud && /\bboat\b/.test(b.hud.en) ? b.hud.en : ''), aboard = [].concat(r.with || []), load = r.load || null; if (want) loaded++;
    for (const id of aboard) if (!spawns.has(id) || spawns.get(id).do !== 'spawn_npc') wrong.push([who, `"${id}" is nobody of this mission`]);
    if (new Set(aboard).size !== aboard.length) wrong.push([who, 'the same one twice']);
    if (want && want.people && aboard.length !== want.n) wrong.push([who, en, `${want.n} people said, ${aboard.length} aboard`]);
    if (want && want.kind && (!load || load.kind !== want.kind || load.count < want.n)) wrong.push([who, en, `${want.n} or more ${want.kind} said, ${load ? `${load.count} ${load.kind}` : 'nothing'} aboard`]);
    if (load) { if (!want || want.kind !== load.kind) wrong.push([who, en, `${load.kind} aboard, not in the words`]); if (!L || !L.LOADS[load.kind]) wrong.push([who, `no load "${load.kind}"`]); else { const P = L.places(load.kind, load.count); if (P.length !== load.count) wrong.push([who, `room for ${P.length} of ${load.count}`]); } if (load.from && !spawns.has(load.from)) wrong.push([who, `"${load.from}" is not there to be taken aboard`]); }
  }
}
check('the boat carries what the words of the goal say', goals > 8 && !wrong.length, { boat_goals: goals, with_a_load: loaded, wrong });
check('this measure reads the words', said('Row the pots across. Smoothly: every bump breaks one.').kind === 'pots' && said('Keep a straight line. Row them to the far landing.', 'Hand the three pilgrims into the boat.').n === 3 && said('Row back empty for the potter.') === null && said('Row back for the goats.') === null && said('Row back to the ferry steps.', 'Get all three into the boat, the girl first.').n === 3 && said('Row the goats across.', 'Get the four goats into the boat.').n === 4);
if (L) {
  // every place lies inside the hull at its own height, off the rower in the middle, and no two on one spot.  The hull is the lower half of a ball (prop_plain.js boat: 1.2 m wide,
  // 4.1 m long, its rim 0.5 m up, 0.51 deep), its flat faces 3 % inside that: it draws in toward the ends AND toward the floor.  K.at: the outline of one piece, [across, along, up]
  const through = (x, y, z) => y < 0.5 && (x / 0.582) ** 2 + ((y - 0.5) / 0.495) ** 2 + (z / 1.98) ** 2 > 1;
  const out = []; for (const [kind, K] of Object.entries(L.LOADS)) { const P = L.places(kind, K.most); P.forEach(([x, z, a = 0], i) => {
    if (K.at.some(([dx, dz, y]) => through(x + dx * Math.cos(a) + dz * Math.sin(a), 0.2 + y, z - dx * Math.sin(a) + dz * Math.cos(a)))) out.push([kind, i, 'through the hull']); if (Math.abs(z) - K.half < 0.24) out.push([kind, i, 'on the rower']);
    P.slice(0, i).forEach((q, k) => { if (Math.hypot(q[0] - x, (q[1] - z) * K.r / K.half) < K.r * 1.9) out.push([kind, k, i, 'on one spot']); }); }); }
  check('what is loaded lies in the boat, clear of the rower', !out.length, out);
}
console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
