// No flame hangs in the air (docs/design/20, row 30): under every flame of the story's places and of the things of the
// missions stands what burns or what holds it (a bowl, a torch, logs, a hearth), and that stands on the ground, on a floor or
// on a wall.  Every place is built with its own code in every state it has, on flat ground, without a browser.
//   node test_flames.mjs      ONLY=<set>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code } from './doc21_world.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, 'src'), only = process.env.ONLY;
const states = ['on', 'old', 'raw', 'show', 'race', 'war', 'night'];
// the boxes of all parts: a flame's foot must be within 20 cm of the skin of one, and from that one a chain of parts that touch goes down
const boxes = (M, list) => list.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.computeBoundingBox(); return { b: q.boundingBox, p: q.attributes.position }; });
const gapTo = (M, q, v) => { const T = M.THREE, t = new T.Triangle(), c = new T.Vector3(); let d = 99; for (let i = 0; i + 2 < q.p.count; i += 3) { t.a.fromBufferAttribute(q.p, i); t.b.fromBufferAttribute(q.p, i + 1); t.c.fromBufferAttribute(q.p, i + 2); t.closestPointToPoint(v, c); d = Math.min(d, c.distanceTo(v)); } return d; };
export function hanging(M, P) {          // the flames of P (a list of geometries with .flames) that hang: [x, y, z, why]
  const Q = boxes(M, P), out = [];
  for (const [x, y, z, h] of P.flames) {
    const v = new M.THREE.Vector3(x, y, z), hold = Q.filter((q) => q.b.distanceToPoint(v) < 0.2 && gapTo(M, q, v) < 0.2); if (!hold.length) { if (y > 0.12) { const n = Q.map((q) => q.b.distanceToPoint(v)); out.push([x, y, z, h, `nothing within ${Math.min(9, ...n).toFixed(2)} m of its foot`]); } else if (h > 0.2 && !Q.some((q) => q.b.distanceToPoint(v) < 0.5)) out.push([x, y, z, h, 'a fire with nothing that burns']); continue; }
    const seen = new Set(hold), todo = [...hold]; let down = false; while (todo.length && !down) { const a = todo.pop(); if (a.b.min.y < 0.2) { down = true; break; } const wide = a.b.clone().expandByScalar(0.05); for (const q of Q) if (!seen.has(q) && wide.intersectsBox(q.b)) { seen.add(q); todo.push(q); } }
    if (!down) out.push([x, y, z, h, 'what holds it stands on nothing']);
  }
  return out;
}
let bad = 0, checks = 0; const check = (name, ok, more = '') => { checks++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${more ? ': ' + more : ''}`); };
const M = await code(); let sets = 0, flames = 0; const wrong = [], notBuilt = [];
const g = { progress: { chapter: 12 }, def: null, runner: { state: 'idle' }, hub: { clock: { hour: 21 } }, flags: { get: () => null }, locs: new Map() };
for (const [name, D] of Object.entries(M.SETS)) for (const st of states) {
  if (only && name !== only) continue; const T = new M.Maker(() => 0); T.sea = -9; T.town = true;
  try { D.make(T, st, g); } catch (e) { if (st === 'on') notBuilt.push(`${name}: ${String(e.message).slice(0, 80)}`); continue; }
  const P = [...T.P, ...T.flat, ...[...T.bins.lists.values()].flat(2).filter((x) => x && x.attributes)]; P.flames = T.P.flames; if (st === 'on') sets++; flames += P.flames.length;
  for (const h of hanging(M, P)) { const k = `${name} (${h.slice(0, 3).map((x) => x.toFixed(1)).join(', ')}) ${h[4]}`; if (!wrong.includes(k)) wrong.push(k); }
}
check('every place could be built', !notBuilt.length, notBuilt.join('; ')); check('no flame of a place of the story hangs in the air', !wrong.length && (only || flames > 300), `${sets} places, ${flames} flames${wrong.map((x) => '\n    ' + x).join('')}`);
const things = []; let n = 0; for (const [k, make] of Object.entries(M.SHAPES)) { const P = []; P.flames = []; try { make(P, 0, 0); } catch { continue; } n += P.flames.length; for (const h of hanging(M, P)) things.push(`${k}: ${h[4]}`); }
check('no flame of a thing of the missions hangs in the air', !things.length && n >= 6, `${n} flames${things.map((x) => '\n    ' + x).join('')}`);
// the counter-proof: the same places without the bowls and the logs
{ const P = []; P.flames = []; M.SHAPES.lampPost(P, 0, 0); const Q = P.slice(0, 0); Q.flames = P.flames; check('the check sees a flame without its lamp', hanging(M, Q).length === 1); const R = P.filter((q) => { q.computeBoundingBox(); return q.boundingBox.min.y > 1; }); R.flames = P.flames; check('and a lamp without its post', hanging(M, R).length === 1); }
// the fires that are no part of these: each has its heap, its stand or its hand
const has = (f, ...say) => { const s = fs.readFileSync(path.join(SRC, f), 'utf8'); return say.every((x) => s.includes(x)); };
check('the burning cloth of the opening lies on a charred heap', has('ui/story.js', 'if (s.userData.low) {', 'heap.add(one)', 'g.root.add(heap)'));
{ const s = fs.readFileSync(path.join(SRC, 'render/lamps.js'), 'utf8'), K = s.slice(s.indexOf('const KIND = {'), s.indexOf('};', s.indexOf('const KIND = {'))); const high = [...K.matchAll(/(\w+): \{ ([^}]*)\}/g)].filter((m) => { const y = +(/\by: ([\d.]+)/.exec(m[2]) || [])[1], f = +(/\bf: ([\d.]+)/.exec(m[2]) || [])[1]; return f > 0 && y > 0.5; }); check('every lamp of the night that burns high has its stand', high.length >= 4 && high.every((m) => /stand:/.test(m[2])), high.map((m) => m[1]).join(', ')); }
console.log(bad ? `FAILED: ${bad} of ${checks}` : `PASSED: ${checks}`); process.exit(bad ? 1 : 0);
