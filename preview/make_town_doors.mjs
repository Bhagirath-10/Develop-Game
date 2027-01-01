// Which twelve doors of Hastinapura open (plan 27, package M11): asks the town's real doors, walls, things and the places of the story by numbers and writes src/game/town_doors_data.js.
// After make_town_dress.mjs: a door in which one of the districts' posts stands is none.      node make_town_doors.mjs        TILES=<folder of the tiles>   SAY=1: what was looked at
// Part of `npm run build` on GitHub (fit_town_doors.mjs) when the tiles are others: a house that moved takes its door along.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { context, doorsOf } from './town_dress_ctx.mjs'; import { X0, X1, Y0, Y1, letter, zoneAt, tilePrint } from './src/game/town_zones.js'; import { DRESS } from './src/game/town_dress_data.js'; import { WISH, HALF } from './src/game/town_doors_wish.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), MAIN = !!process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url), c = await context(false); if (!c && MAIN) { console.error('no tiles'); process.exit(2); }
const { R, g } = c || {}, far = (a, b, x, y) => Math.hypot(a - x, b - y), climbs = Object.values(DRESS).flatMap((D) => (D.climbs || []).flatMap((q) => [q.base]).map(([x, y]) => (x > 100 ? [x, y] : [x * 1000, y * 1000])));
// a door that can open: [x, y of its middle on the wall, the way out, how wide], or why not
export function look([x, y, w, nx, ny]) {
  // (the way out: open sky two metres off, and the front of the house when one looks back from there; behind it there is a roof)
  const z = g(x, y), sky = (s, m) => R(x + nx * s * m, y + ny * s * m, z + 0.6, 0, 0, 1, 12), s = [1, -1].find((k) => sky(k, 2.2) > 11 && sky(-k, 1.4) < 7); if (!s) return 'no house behind it, or a roof before it';
  const n = [nx * s, ny * s], free = R(x + n[0] * 0.3, y + n[1] * 0.3, z + 1.1, n[0], n[1], 0, 12), face = 2 - R(x + n[0] * 2, y + n[1] * 2, z + 1.1, -n[0], -n[1], 0, 4); if (free < 3) return 'no room before it'; if (face < -0.4 || face > 0.4) return 'it stands back';
  // (at a street, not in a yard: before it lies none of the blocks of houses)
  { const f = [x + n[0] * 2.4, y + n[1] * 2.4]; if (X0.some((a, i) => f[0] > a && f[0] < X1[i]) && Y0.some((a, j) => f[1] > a && f[1] < Y1[j])) return 'in a yard'; }
  const side = [-n[1], n[0]], F = [x + n[0] * 1.15, y + n[1] * 1.15];
  for (const k of [-0.8, 0.8]) if (R(F[0], F[1], z + 1, side[0] * Math.sign(k), side[1] * Math.sign(k), 0, 2) < 0.9) return 'narrow';
  if (Math.abs(g(...F) - z) > 0.6) return 'a step'; if (R(F[0], F[1], g(...F) + 0.3, 0, 0, 1, 3) < 1.9) return 'low';
  if (R(x + n[0] * 0.3 + side[0] * (w / 2 + 0.3), y + n[1] * 0.3 + side[1] * (w / 2 + 0.3), z + 2.15, n[0], n[1], 0, 2) < 0.8) return 'no room for the lamp';
  if (R(x + n[0] * 0.6 + side[0] * (w / 2 + 0.3), y + n[1] * 0.6 + side[1] * (w / 2 + 0.3), z + 2.15, -n[0], -n[1], 0, 2) > 0.9) return 'no wall for the lamp';
  for (const p of c.props) if (far(p.x, p.y, ...F) < p.r + 0.55) return 'a thing'; for (const t of c.trees) if (far(t[0], t[1], ...F) < t[2] + 0.55) return 'a post';
  for (const q of c.spots) if (far(q[0], q[1], ...F) < Math.max(q[2], 2) + 4) return 'a place of the story'; for (const q of climbs) if (far(q[0], q[1], ...F) < 4.5) return 'a ladder';
  // the room lies behind it, in the middle of the block: there is nobody of the street near, and no place of the story
  const M = [x - n[0] * 15, y - n[1] * 15]; for (const q of c.spots) if (far(q[0], q[1], ...M) < Math.max(q[2], 2) + HALF + 3) return 'a place of the story behind it';
  x += n[0] * face; y += n[1] * face; return { x, y, n, w, z, F, M };
}
if (MAIN) {
  const why = {}, L = doorsOf(c).map((d) => { const r = look(d); if (typeof r === 'string') { why[r] = (why[r] || 0) + 1; return null; } return r; }).filter(Boolean), out = [], r2 = (v, k = 100) => Math.round(v * k) / k; console.log(`doors: ${L.length} that can open`, why);
  for (const W of WISH) {
    const at = [(X0[W.block[0]] + X1[W.block[0]]) / 2, (Y0[W.block[1]] + Y1[W.block[1]]) / 2]; if (letter(...W.block) !== W.zone) throw new Error(`${W.id}: block ${W.block} is ${letter(...W.block)}`);
    const all = L.filter((d) => zoneAt(d.x - d.n[0] * 3, d.y - d.n[1] * 3) === W.zone && !out.some((q) => far(q.x, q.y, d.x, d.y) < 40 || far(q.rx, q.ry, d.M[0], d.M[1]) < 30)).sort((a, b) => far(a.x, a.y, ...at) - far(b.x, b.y, ...at)), d = all[0]; if (process.env.SAY) console.log(W.id, all.length, all.slice(0, 3).map((q) => [r2(q.x), r2(q.y), r2(far(q.x, q.y, ...at), 1)].join()));
    if (!d) { console.log(`doors: none for ${W.id}`); continue; } out.push({ id: W.id, x: r2(d.x), y: r2(d.y), nx: r2(d.n[0]), ny: r2(d.n[1]), w: r2(d.w), rx: r2(d.M[0]), ry: r2(d.M[1]) });
  }
  // (the back door of the inn and of the dye house: another house front near by, that looks to another street)
  for (const o of out) { if (!WISH.find((q) => q.id === o.id).back) continue; const b = L.filter((d) => { const m = far(d.x, d.y, o.x, o.y); return m > 24 && m < 95 && d.n[0] * o.nx + d.n[1] * o.ny < 0.3 && !out.some((q) => far(q.x, q.y, d.x, d.y) < 12); }).sort((p, q) => far(p.x, p.y, o.rx, o.ry) - far(q.x, q.y, o.rx, o.ry))[0]; if (b) Object.assign(o, { bx: r2(b.x), by: r2(b.y), bnx: r2(b.n[0]), bny: r2(b.n[1]) }); else console.log(`doors: no back way for ${o.id}`); }
  const prints = Object.fromEntries(c.tiles.map((e) => [e.tile.id, tilePrint(e.place)])), { stampOf } = await import('./fit_town_doors.mjs');
  fs.writeFileSync(path.join(HERE, 'src/game/town_doors_data.js'), `// Written by make_town_doors.mjs: which doors of Hastinapura open (metres of the world; n: the way out; r: the middle of the room), and for which build of the tiles.  Not by hand.\nexport const FITTED = '${stampOf(process.env.TILES || path.join(HERE, 'site/assets/tiles'))}';\nexport const PRINTS = ${JSON.stringify(prints)};\nexport const DOORS = [\n${out.map((d) => '  ' + JSON.stringify(d)).join(',\n')},\n];\n`);
  console.log(`doors: ${out.length} of ${WISH.length}`); console.log('DOORS-LIST ' + JSON.stringify({ prints, out })); process.exit(0);
}
