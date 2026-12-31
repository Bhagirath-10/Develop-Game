// The streets of the built town are free to drive (src/land/street_lanes.js): on the page's real tiles, with every wall, tree,
// thing and animal of the streets standing, a team 2.5 m wide and 5 m long, that turns in a circle of 5 m radius and never
// backs, gets from every wide street into every other one.  Walls from the collider after the story places' houses are gone.
//   node preview/test_street_lanes.mjs          TILES: another page's tiles          LANES_OLD=1: as the planner set them: must fail
import fs from 'node:fs';
import { code, realTiles, worldOf, clearGround, BUILT } from './doc21_world.mjs';
import { lanesFreed } from './src/land/street_lanes.js';
const OLD = !!process.env.LANES_OLD, M = await code(), rd = (f) => JSON.parse(fs.readFileSync(new URL('../game/world/' + f, import.meta.url)));

let failed = 0; const check = (n, ok, x) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x === undefined ? '' : ' ' + JSON.stringify(x))); if (!ok) failed++; };

// 1. a made-up market on a side street's mouth: the stall and its sacks go on together, the shop's pots stay where they are
{ const thing = (id, x, y, zone, set) => ({ id, type: 'prop', pos: [x, y], rot: 0, zone, set, z: 5 }), place = { settlements: [{ kind: 'town', pos: [500, 500], radius: 200 }], buildings: [[474, 400, 486, 455], [514, 400, 526, 455], [474, 464, 486, 520], [514, 464, 526, 520]].map((box) => ({ box })),
    life: [thing('stall_cloth', 489.7, 460, 'market_street', 'stall_cloth'), thing('sacks', 492, 460.5, 'market_street', 'stall_cloth'), thing('stall_cloth', 489.7, 468, 'market_street', 'stall_cloth'), thing('water_pot', 487, 453, 'house_front', 'pots')] }, was = place.life.map((t) => t.pos.slice()), r = M.freeLanes(place), d = place.life.map((t, i) => t.pos[1] - was[i][1]);
  check('a stall in a mouth moves along its row with its goods, and only it', r.moved === 2 && !r.gone && d[0] && d[0] === d[1] && !d[2] && !d[3] && Math.abs(place.life[0].pos[1] - 459.5) > 5, { r, d }); }

// set by set, with a break between two of them: a slow phone has the tile without a jerk (world.js loadTile waits for the end)
{ const life = []; for (let k = 0; k < 6; k++) life.push({ id: 'stall_cloth', type: 'prop', pos: [489.7, 400 + k * 50], rot: 0, zone: 'market_street', set: 'stall_cloth', z: 5 }); const town = () => ({ settlements: [{ kind: 'town', pos: [500, 500], radius: 200 }], life: life.map((t) => ({ ...t, pos: t.pos.slice() })), buildings: [0, 1, 2, 3, 4, 5, 6].flatMap((k) => [474, 514].map((x) => ({ box: [x, 354.5 + k * 50, x + 12, 395.5 + k * 50] }))) });
  const a = town(), b = town(), r = M.freeLanes(a), g = lanesFreed(b); let n = 1; while (!g.next().done) n++;
  check('the work is done set by set, with the same end', r.sets >= 4 && n > r.sets && JSON.stringify(a.life) === JSON.stringify(b.life), { sets: r.sets, pieces: n }); }

const tiles = await realTiles(M, BUILT); if (!tiles) { console.log(failed ? `${failed} FAILED` : 'PASSED (without the towns)'); process.exit(failed ? 1 : 0); }
const w = worldOf(M, tiles), spec = M.makeSpec ? M.makeSpec(rd('regions.json'), rd('locations.json')) : null; clearGround(M, w, spec);
if (!OLD) check('the market keeps its things: how many moved, how many went', tiles.reduce((n, e) => n + e.place.lanes.gone, 0) <= 5, Object.fromEntries(tiles.filter((e) => e.place.lanes.sets).map((e) => [e.tile.id, e.place.lanes])));

// 2. what stands in the way, in cells of 25 cm: 1 where the middle of a disc 1.25 m wide each way cannot be
const C = 0.25, W = 1.25, byTown = new Map(), KIND = new Set(['capital', 'town', 'city']);
for (const e of tiles) for (const s of e.place.settlements || []) if (KIND.has(s.kind)) { const t = byTown.get(s.id) || { id: s.id, x: e.tile.x * 1000 + s.pos[0], y: e.tile.y * 1000 + s.pos[1], r: s.radius }; byTown.set(s.id, t); }
for (const town of byTown.values()) {
  const R = town.r + 20, N = Math.ceil(2 * R / C), X0 = town.x - R, Y0 = town.y - R, no = new Uint8Array(N * N).fill(1), hard = new Uint8Array(N * N), streets = [], add = (x, y, r) => { if (!streets.some((q) => Math.hypot(q.x - x, q.y - y) < 3)) streets.push({ x, y, r }); };
  const stamp = (x, y, r) => { const i0 = Math.max(0, Math.floor((x - r - X0) / C)), i1 = Math.min(N - 1, Math.ceil((x + r - X0) / C)), j0 = Math.max(0, Math.floor((y - r - Y0) / C)), j1 = Math.min(N - 1, Math.ceil((y + r - Y0) / C)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if ((X0 + (i + 0.5) * C - x) ** 2 + (Y0 + (j + 0.5) * C - y) ** 2 < r * r) no[j * N + i] = 1; };
  const mine = tiles.filter((e) => e.tile.x * 1000 < town.x + R && e.tile.x * 1000 + 1000 > town.x - R && e.tile.y * 1000 < town.y + R && e.tile.y * 1000 + 1000 > town.y - R), cell = (x, y) => Math.floor((y - Y0) / C) * N + Math.floor((x - X0) / C);
  for (const e of mine) { const ox = e.tile.x * 1000, oy = e.tile.y * 1000; for (let y = Math.max(oy, Y0); y < Math.min(oy + 1000, Y0 + N * C); y += C) for (let x = Math.max(ox, X0); x < Math.min(ox + 1000, X0 + N * C); x += C) no[cell(x + 0.01, y + 0.01)] = 0; }
  for (const e of mine) {
    const ox = e.tile.x * 1000, oy = e.tile.y * 1000, P = e.collider && e.collider.geometry.attributes.position.array, I = e.collider && e.collider.geometry.index.array, G = e.ground.geometry.attributes.position, hi = new Float32Array(251 * 251).fill(NaN);
    // (the ground's height every 4 m; a wall counts between 35 cm and 2 m over it)
    const gi = e.ground.geometry.index.array; for (let t = 0; t < gi.length; t += 3) { const p = [0, 1, 2].map((q) => [G.getX(gi[t + q]), -G.getZ(gi[t + q]), G.getY(gi[t + q])]), [a, b, c] = p, D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(D) < 1e-6) continue;
      for (let i = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) / 4 - 0.01)); i <= Math.min(250, Math.max(a[0], b[0], c[0]) / 4 + 0.01); i++) for (let j = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) / 4 - 0.01)); j <= Math.min(250, Math.max(a[1], b[1], c[1]) / 4 + 0.01); j++) { const u = ((b[1] - c[1]) * (i * 4 - c[0]) + (c[0] - b[0]) * (j * 4 - c[1])) / D, v = ((c[1] - a[1]) * (i * 4 - c[0]) + (a[0] - c[0]) * (j * 4 - c[1])) / D; if (u > -0.01 && v > -0.01 && u + v < 1.01) hi[i * 251 + j] = u * a[2] + v * b[2] + (1 - u - v) * c[2]; } }
    const ground = (x, y) => hi[Math.min(250, Math.max(0, Math.round(x / 4))) * 251 + Math.min(250, Math.max(0, Math.round(y / 4)))];
    // (each triangle cut into pieces no longer than a cell, a point on each)
    if (P) for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x = ox + P[a], y = oy - P[a + 2]; if (Math.abs(x - town.x) > R + 80 || Math.abs(y - town.y) > R + 80) continue;
      const g0 = ground(P[a], -P[a + 2]); if (Number.isNaN(g0) || (Math.max(P[a + 1], P[b + 1], P[c + 1]) < g0 + 0.35) || Math.min(P[a + 1], P[b + 1], P[c + 1]) > g0 + 2) continue;
      const L = Math.max(Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]), Math.hypot(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2])), n = Math.max(1, Math.ceil(L / 0.2)); if (n > 600) continue;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, h = P[a + 1] + (P[b + 1] - P[a + 1]) * u + (P[c + 1] - P[a + 1]) * v; if (h < g0 + 0.35 || h > g0 + 2) continue; const px = ox + P[a] + (P[b] - P[a]) * u + (P[c] - P[a]) * v, py = oy - (P[a + 2] + (P[b + 2] - P[a + 2]) * u + (P[c + 2] - P[a + 2]) * v); if (px > X0 && py > Y0 && px < X0 + N * C && py < Y0 + N * C) hard[cell(px, py)] = 1; }
    }
    for (const t of e.place.trees || []) stamp(ox + t.pos[0], oy + t.pos[1], 0.3 + 0.25 * (t.size || 1) + W);
    for (const t of (e.place.dressSolids || []).filter((q) => q.town)) stamp(ox + t.x, oy + t.y, t.r + W);          // (the posts of the town's districts, game/town_districts.js)
    for (const t of e.place.life || []) { const r = t.type === 'prop' ? M.PROP_R[t.id] : /^(cow|bullock|horse)$/.test(t.id) ? 0.8 : /^(calf|goat|dog)$/.test(t.id) ? 0.4 : 0; if (r) stamp(ox + t.pos[0], oy + t.pos[1], r + W); }
    // the wide streets: beside each side of each block, 4.5 m out, when no other block is there; and the main street's middle
    const B = mine.flatMap((q) => (q.place.buildings || []).filter((b) => b.box).map((b) => [q.tile.x * 1000 + b.box[0], q.tile.y * 1000 + b.box[1], q.tile.x * 1000 + b.box[2], q.tile.y * 1000 + b.box[3]]));
    for (const b of B) for (const [x, y, dx, dy] of [[(b[0] + b[2]) / 2, b[1], 0, -1], [(b[0] + b[2]) / 2, b[3], 0, 1], [b[0], (b[1] + b[3]) / 2, -1, 0], [b[2], (b[1] + b[3]) / 2, 1, 0]]) if (B.some((q) => q !== b && x + dx * 11 > q[0] && x + dx * 11 < q[2] && y + dy * 11 > q[1] && y + dy * 11 < q[3])) add(x + dx * 4.5, y + dy * 4.5);
    for (const S of M.streetsOf(e.place)) for (let i = 1; i < S.ys.length; i++) add(ox + (S.w + S.e) / 2, oy + (S.ys[i - 1] + S.ys[i]) / 2, 7);          // (28 m wide: beside a row of stalls down its middle too)
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (hard[j * N + i]) stamp(X0 + (i + 0.5) * C, Y0 + (j + 0.5) * C, W);
  // (the palace's court lies across the main street: its wall stands on the ground all round and its gate has steps, so it is a
  // place for people on foot, no street.  No mission has a team in there)
  const courts = mine.flatMap((e) => (e.place.buildings || []).filter((b) => b.kind === 'palace' && b.pos).map((b) => [e.tile.x * 1000 + b.pos[0], e.tile.y * 1000 + b.pos[1]])), inCourt = (x, y, m = 0) => courts.some(([a, b]) => Math.abs(x - a) < 75 - m && Math.abs(y - b) < 60 - m);
  // 3. where the team can go: its axle's place in squares of 50 cm to 1 m and 32 ways it looks, on at a time; its body three discs
  const H = 32, RAD = 5, st = Math.PI * 2 / H * RAD, sin = [], cos = []; for (let h = 0; h < H; h++) { sin.push(Math.sin(h * 2 * Math.PI / H)); cos.push(Math.cos(h * 2 * Math.PI / H)); }
  const at = (x, y) => { const i = Math.floor((x - X0) / C), j = Math.floor((y - Y0) / C); return i < 0 || j < 0 || i >= N || j >= N || no[j * N + i]; }, fits = (x, y, h) => !at(x, y) && !at(x + sin[h] * 1.25, y + cos[h] * 1.25) && !at(x + sin[h] * 2.5, y + cos[h] * 2.5) && !at(x + sin[h] * 3.2, y + cos[h] * 3.2);
  // from these places on (way 1), or to them (way -1: the same moves taken back); box: not beyond it; one square in `size` m
  const go = (from, way, size, box) => {
    const K = Math.ceil(2 * R / size), seen = new Uint8Array(K * K * H), stack = from.filter(([x, y, h]) => fits(x, y, h)); let n = 0;
    while (stack.length) { const [x, y, h] = stack.pop(); for (const d of [0, 1, -1]) { const g = (h + d + H) % H, m = (h * 2 + d + 2 * H) * Math.PI / H, u = x + way * Math.sin(m) * st, v = y + way * Math.cos(m) * st; if ((box && (u < box[0] || v < box[1] || u > box[2] || v > box[3])) || !fits(u, v, g)) continue; const k = (Math.floor((v - Y0) / size) * K + Math.floor((u - X0) / size)) * H + g; if (seen[k]) continue; seen[k] = 1; n++; stack.push([u, v, g]); } }
    // was he within `r` metres of the place, looking that way (one step of the 32 more or less)?
    const there = (x, y, h, r) => { for (let v = y - r; v <= y + r; v += size) for (let u = x - r; u <= x + r; u += size) { const k = (Math.floor((v - Y0) / size) * K + Math.floor((u - X0) / size)) * H; for (const d of [-1, 0, 1]) if (seen[k + (h + d + H) % H]) return true; } return false; };
    return { n, there, seen, K };
  };
  const here = (x, y) => mine.some((e) => x >= e.tile.x * 1000 && x < e.tile.x * 1000 + 1000 && y >= e.tile.y * 1000 && y < e.tile.y * 1000 + 1000), list = streets.filter((q) => !inCourt(q.x, q.y) && [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]].every(([a, b]) => here(q.x + a, q.y + b)));
  // each side street from the main street, coming from the north and from the south, and out of it to both: by its own mouth
  const mouths = [], [w0, e0, ys] = (() => { let a = null; const y = []; for (const e of mine) for (const S of M.streetsOf(e.place)) if (Math.abs(e.tile.x * 1000 + (S.w + S.e) / 2 - town.x) < 3) { a = [Math.max(a ? a[0] : -1e9, e.tile.x * 1000 + S.w), Math.min(a ? a[1] : 1e9, e.tile.x * 1000 + S.e)]; for (const q of S.ys) if (!y.some((v) => Math.abs(v - q - e.tile.y * 1000) < 1)) y.push(q + e.tile.y * 1000); } return a ? [...a, y.sort((p, q) => p - q)] : [0, 0, []]; })();
  for (const y of ys) for (const [x, h] of [[w0, 24], [e0, 8]]) {
    const o = h === 8 ? 1 : -1; if (!here(x + o * 20, y - 30) || !here(x + o * 20, y + 30) || !streets.some((q) => Math.abs(q.y - y) < 1 && (q.x - x) * o > 0 && (q.x - x) * o < 40)) continue;
    const box = [Math.min(town.x - 9, x + o * 16), y - 30, Math.max(town.x + 9, x + o * 16), y + 30], mid = town.x, no = [];
    for (const [name, s, a] of [['north', 22, 16], ['south', -22, 0]]) { if (!go([-5.4, -3, 0, 3, 5.4].map((d) => [mid + d, y + s, a]), 1, 0.5, box).there(x + o * 12, y, h, 1.5)) no.push('in from the ' + name); if (!go([-1, 0, 1].map((d) => [x + o * 12, y + d, (h + 16) % 32]), 1, 0.5, box).there(mid, y + s, (a + 16) % 32, 6)) no.push('out to the ' + name); }
    // (and the lane itself, 4 m wide, from the main street's middle into the side street: nothing with a body stands in it)
    for (const e of mine) for (const t of e.place.life || []) { const r = t.type === 'prop' ? M.PROP_R[t.id] : /^(cow|bullock|horse)$/.test(t.id) ? 0.8 : 0, u = (e.tile.x * 1000 + t.pos[0] - mid) * o, v = Math.abs(e.tile.y * 1000 + t.pos[1] - y); if (r && u > 0 && u < Math.abs(x - mid) + 12 && v < 2 + r * 0.7) no.push(`${t.id} in the lane`); }
    mouths.push({ at: [Math.round(x), Math.round(y)], no });
  }
  const bad = mouths.filter((m) => m.no.length); check(`${town.id}: from the main street into each side street and out of it, without a way round`, !mouths.length || !bad.length, { mouths: mouths.length, not: bad.length, first: bad.slice(0, 20) });
  // and every wide street from every other: from the main street to it, and from it to the main street, both ways along it
  const start = streets.filter((q) => Math.abs(q.x - town.x) < 3).sort((a, b) => Math.abs(a.y - town.y + 150) - Math.abs(b.y - town.y + 150))[0]; if (!start) { console.log(`   ${town.id}: only its edge is on this page`); continue; }
  const from = [0, H / 2].map((h) => [start.x, start.y, h]), to = go(from, 1, 1), back = go(from, -1, 1), out = list.filter((q) => ![[0, 16], [8, 24]].some((d) => d.every((h) => to.there(q.x, q.y, h, q.r || 2) && back.there(q.x, q.y, h, q.r || 2))));
  check(`${town.id}: a team gets from every wide street into every other`, list.length > 10 && !out.length, { streets: list.length, not: out.length, first: out.slice(0, 12).map((q) => [Math.round(q.x), Math.round(q.y)]), places: to.n }); const { seen, K } = to;
  if (courts.length) { let n = 0, first = null; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) if (inCourt(X0 + i + 0.5, Y0 + j + 0.5, 3)) for (let h = 0; h < H; h++) if (seen[(j * K + i) * H + h]) { n++; first ||= [Math.round(X0 + i), Math.round(Y0 + j)]; break; } check(`${town.id}: no team gets into the palace's court, under a wall or through one`, !n, { squares: n, first }); }
  if (process.env.MAP) { const { writeFileSync } = await import('node:fs'); const b = Buffer.alloc(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = ((j >> 2) * K + (i >> 2)) * H; let s = 0; for (let h = 0; h < H; h++) if (seen[k + h]) { s = 1; break; } b[(N - 1 - j) * N + i] = hard[j * N + i] ? 0 : s ? 255 : no[j * N + i] ? 90 : 170; } writeFileSync(`${process.env.MAP}_${town.id}.pgm`, Buffer.concat([Buffer.from(`P5 ${N} ${N} 255\n`), b])); }
}
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
