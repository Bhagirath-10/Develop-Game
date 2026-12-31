// Which houses give way to the open ground of a story place (land.js clearTile): whole ones, never half a roof.
// The files of a built tile name no houses.  But each wall, roof, beam and pot is a closed body of its own, and each house
// has a box of walls: so the triangles near a circle are joined into bodies, the boxes of walls are the houses, and every
// other body belongs to the house it is on or beside.  A house whose walls or floor reach into the circle goes with all
// that is its own; the rest stays as it was built.  What is longer than LONG (a town wall, the palace's platform)
// stays whole when less than half of it lies in the circles, with the stones under it; else it is cut triangle by triangle at
// the circle's edge.  (A circle of 8 m touched the palace's front wall: 68 m long, two triangles a side, one of the two went,
// and one saw through the wall in stripes)
//   nearPart(P, I, meshes, flat, circles, brk) -> the part of a tile's collider near its circles { P, I, meshes, flat, vs },
//     read in small steps (brk: an awaited pause); vs: the corners' numbers in the whole
//   housesOn(part, circles) -> { gone, houses, longs }, in the land's worker: gone[corner of the part] 0 stays, 1 goes,
//     2 cut by the circle
//   P: corners x, y up, z (-z is north; metres of the tile), I: triangles, meshes: the first corner of each mesh the
//   collider was made of, flat: is that mesh lying ground (a street), circles: [[east, north, radius]]
// LONG: a body longer than that is no house, but a town wall or a platform.  The builder's houses are 12 m at most, the
// longest thing on one 25 m, the shortest piece of a town wall 47 m.  REACH: so far round a circle triangles are read; a
// body of LONG by LONG metres that touches the circle is then always seen whole (its diagonal is 37 m).
const LONG = 26, REACH = 37, SIDE = 2, TALL = 1.6, BESIDE = 2.4, INTO = 0.4, HEAD = 2.1, STEP = 3000, YARD = 12, WELD = 0.01;
// how deep a turned rectangle reaches into a circle (metres; negative: that far outside)
export const into = (r, [x, y, rad]) => { const dx = x - r.x, dy = y - r.y, u = Math.abs(dx * r.c + dy * r.s) - r.w / 2, v = Math.abs(dy * r.c - dx * r.s) - r.d / 2; return rad - Math.hypot(Math.max(0, u), Math.max(0, v)); };
// a point's distance from a turned rectangle (0 inside)
const away = (r, x, y) => { const dx = x - r.x, dy = y - r.y; return Math.hypot(Math.max(0, Math.abs(dx * r.c + dy * r.s) - r.w / 2), Math.max(0, Math.abs(dy * r.c - dx * r.s) - r.d / 2)); };

// Lying ground (a yard: one square of 55 m, the floor of a whole block; a field): its triangles joined at their corners; a
// piece with more than half of it in the circles goes whole, any other stays whole.  xy: its corners, east and north
//   -> 1 for each triangle that goes
export function floorsOut(xy, ia, n, circles) {
  const T = n / 3, f = Int32Array.from({ length: T }, (_, t) => t), at = new Map(), find = (a) => { while (f[a] !== a) a = f[a] = f[f[a]]; return a; }, v = (k) => (ia ? ia[k] : k) * 2, all = new Float64Array(T), inn = new Float64Array(T), out = new Uint8Array(T);
  for (let k = 0; k < n; k++) { const i = v(k), key = Math.round(xy[i] * 20) * 1e6 + Math.round(xy[i + 1] * 20), t = Math.floor(k / 3), q = at.get(key); if (q === undefined) at.set(key, t); else f[find(t)] = find(q); }
  for (let t = 0; t < T; t++) {
    const a = v(t * 3), b = v(t * 3 + 1), c = v(t * 3 + 2), ax = xy[a], ay = xy[a + 1], ux = xy[b] - ax, uy = xy[b + 1] - ay, wx = xy[c] - ax, wy = xy[c + 1] - ay, big = Math.abs(ux * wy - uy * wx) / 2, r = find(t); all[r] += big; let k = 0;
    if (circles.some(([x, y, q]) => x + q > Math.min(ax, ax + ux, ax + wx) && x - q < Math.max(ax, ax + ux, ax + wx) && y + q > Math.min(ay, ay + uy, ay + wy) && y - q < Math.max(ay, ay + uy, ay + wy))) for (let i = 0; i < 12; i++) for (let j = 0; j < 12 - i; j++) { const p = (i + 1 / 3) / 12, s = (j + 1 / 3) / 12, x = ax + ux * p + wx * s, y = ay + uy * p + wy * s; if (circles.some(([cx, cy, q]) => (x - cx) ** 2 + (y - cy) ** 2 < q * q)) k++; }
    inn[r] += big * k / 78;
  }
  for (let t = 0; t < T; t++) { const r = find(t); if (inn[r] > all[r] / 2) out[t] = 1; }
  return out;
}

function* parts(P, I, meshes, flat, circles) {
  // (a map of the tile and 100 m round it in cells of 4 m: near a circle or not)
  const N = 300, map = new Uint8Array(N * N); for (const [cx, cy, r] of circles) {
    const q = r + REACH + 3, i1 = Math.min(N - 1, Math.ceil((cx + q + 98) / 4)), j0 = Math.max(0, Math.floor((cy - q + 98) / 4)), j1 = Math.min(N - 1, Math.ceil((cy + q + 98) / 4));
    for (let i = Math.max(0, Math.floor((cx - q + 98) / 4)); i <= i1; i++) for (let j = j0; j <= j1; j++) if ((i * 4 - 98 - cx) ** 2 + (j * 4 - 98 - cy) ** 2 < q * q) map[i * N + j] = 1;
  }
  const nv = P.length / 3, no = new Int32Array(nv), T = new Int32Array(I.length / 3); let nt = 0;
  for (let t = 0; t < I.length; t += 3) { if (t % (STEP * 3) === 0) yield; const a = I[t] * 3, i = (P[a] + 100) >> 2, j = (100 - P[a + 2]) >> 2; if (i >= 0 && j >= 0 && i < N && j < N && map[i * N + j]) { T[nt++] = t; no[I[t]] = no[I[t + 1]] = no[I[t + 2]] = 1; } }
  let n = 0; const first = [], vs = new Int32Array(nt * 3); for (let v = 0, m = 0; v < nv; v++) { if (v % (STEP * 3) === 0) yield; while (m < meshes.length && meshes[m] <= v) { first.push(n); m++; } if (no[v]) { vs[n] = v; no[v] = n++; } }
  while (first.length < meshes.length) first.push(n);
  yield; const p = new Float32Array(n * 3), ix = new Uint32Array(nt * 3);
  for (let i = 0; i < n; i++) { if (i % STEP === 0) yield; const k = vs[i] * 3; p[i * 3] = P[k]; p[i * 3 + 1] = P[k + 1]; p[i * 3 + 2] = P[k + 2]; }
  for (let i = 0; i < nt; i++) { if (i % STEP === 0) yield; for (let q = 0; q < 3; q++) ix[i * 3 + q] = no[I[T[i] + q]]; }
  return { P: p, I: ix, meshes: first, flat, vs: vs.subarray(0, n) };
}
const inSteps = async (g, brk) => { for (;;) { const r = g.next(); if (r.done) return r.value; await brk(); } }, atOnce = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };
export const nearPart = (P, I, meshes, flat, circles, brk) => inSteps(parts(P, I, meshes, flat, circles), brk);
// all of it at once (the checks without a browser): the collider's triangles that stay, and the things
export function openNow(P, I, meshes, flat, circles, life = null) {
  const part = atOnce(parts(P, I, meshes, flat, circles)), { gone, plans } = housesOn(part, circles), all = new Uint8Array(P.length / 3); part.vs.forEach((v, i) => { all[v] = gone[i]; });
  const inside = (x, y) => circles.some(([cx, cy, q]) => (x - cx) ** 2 + (y - cy) ** 2 < q * q), keep = [];
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]], f = all[a]; if (f === 1 || (f === 2 && inside((P[a * 3] + P[b * 3] + P[c * 3]) / 3, -(P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3))) continue; keep.push(a, b, c); }
  if (life) { const { n, at } = atOnce(yards(life, circles)); life = yardsLeft(life, n, yardsGone(plans, at)); }
  return { keep, life };
}

export function housesOn({ P, I, meshes, flat }, circles) {
  const nv = P.length / 3, gone = new Uint8Array(nv), f = new Int32Array(nv), next = new Int32Array(nv);
  // 1. the triangles joined into bodies: corners of one mesh at one place are one (the files give each face its own)
  const find = (a) => { while (f[a] !== a) a = f[a] = f[f[a]]; return a; }, side = (u) => (u < 0.25 ? -1 : u > 0.75 ? 1 : 0);
  for (let m = 0; m < meshes.length; m++) {
    const at = new Map(), end = m + 1 < meshes.length ? meshes[m + 1] : nv;
    for (let v = meshes[m]; v < end; v++) { if (flat[m]) { gone[v] = 2; f[v] = v; continue; }
      // (in cells of 4 cm; one within 1 cm of a cell's side looks into the next one too: a gable stands a hair off its wall)
      const x = (P[v * 3] + 100) * 25, y = (100 - P[v * 3 + 2]) * 25, z = (P[v * 3 + 1] + 20) * 25, i = Math.floor(x), j = Math.floor(y), l = Math.floor(z), di = side(x - i), dj = side(y - j), dl = side(z - l); f[v] = v;
      for (let n = 0; n < 8; n++) {
        if ((n & 1 && !di) || (n & 2 && !dj) || (n & 4 && !dl)) continue; const k = ((i + (n & 1 ? di : 0)) * 32768 + j + (n & 2 ? dj : 0)) * 32768 + ((l + (n & 4 ? dl : 0)) & 32767), first = at.get(k); let same = false;
        for (let q = first === undefined ? -1 : first; q >= 0 && !same; q = next[q]) if (Math.abs(P[q * 3] - P[v * 3]) < WELD && Math.abs(P[q * 3 + 1] - P[v * 3 + 1]) < WELD && Math.abs(P[q * 3 + 2] - P[v * 3 + 2]) < WELD) { f[find(v)] = find(q); same = true; }
        if (!n && !same) { next[v] = first === undefined ? -1 : first; at.set(k, v); }
      } }
  }
  for (let t = 0; t < I.length; t += 3) { const a = find(I[t]); f[find(I[t + 1])] = a; f[find(I[t + 2])] = a; }
  // 2. each body: its box and its triangles
  const bodies = new Map();
  for (let t = 0; t < I.length; t += 3) {
    if (gone[I[t]]) continue; const r = find(I[t]); let b = bodies.get(r); if (!b) bodies.set(r, (b = { t: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 })); b.t.push(t);
    for (let q = 0; q < 3; q++) { const k = I[t + q] * 3, x = P[k], z = P[k + 1], y = -P[k + 2]; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; if (z < b.z0) b.z0 = z; if (z > b.z1) b.z1 = z; }
  }
  const longs = [], big = [], small = []; for (const b of bodies.values()) { const w = b.x1 - b.x0, d = b.y1 - b.y0; b.x = (b.x0 + b.x1) / 2; b.y = (b.y0 + b.y1) / 2; (Math.max(w, d) > LONG ? longs : Math.min(w, d) >= SIDE ? big : small).push(b); }
  // (how much of it lies in the circles, by area: a large triangle at 36 points, a small one at its middle)
  const lies = (b) => { let all = 0, inn = 0; for (const t of b.t) { const i = I[t] * 3, j = I[t + 1] * 3, l = I[t + 2] * 3, ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], vx = P[l] - P[i], vy = P[l + 1] - P[i + 1], vz = P[l + 2] - P[i + 2], big = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), n = Math.max(ux * ux + uz * uz, vx * vx + vz * vz) > 16 ? 8 : 1; let k = 0, m = 0; for (let g = 0; g < n; g++) for (let h = 0; h < n - g; h++) { const p = (g + 1 / 3) / n, s = (h + 1 / 3) / n, x = P[i] + ux * p + vx * s, y = -(P[i + 2] + uz * p + vz * s); m++; for (const c of circles) if ((x - c[0]) ** 2 + (y - c[1]) ** 2 < c[2] * c[2]) { k++; break; } } all += big; inn += big * k / m; } return all ? inn / all : 0; };
  const whole = []; for (const b of longs) { if (lies(b) < 0.5) { whole.push(b); continue; } for (const t of b.t) for (let q = 0; q < 3; q++) gone[I[t + q]] = 2; }
  // (a wall's foot, its coping, a post in it: its middle on the ground of the wall, and touching it)
  const ofWall = (b) => whole.some((w) => b.x > w.x0 - 0.3 && b.x < w.x1 + 0.3 && b.y > w.y0 - 0.3 && b.y < w.y1 + 0.3 && b.z0 < w.z1 + 0.1 && b.z1 > w.z0 - 0.1);
  // the turned rectangle a body covers: along the edge that makes it smallest
  const rect = (b) => {
    const dirs = [], pts = []; let up = 0;
    for (const t of b.t) { const k = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3]; for (let q = 0; q < 3; q++) { const i = k[q], j = k[(q + 1) % 3], x = P[j] - P[i], y = P[i + 2] - P[j + 2], l = Math.hypot(x, y); pts.push(P[i], -P[i + 2]); if (l > 0.8 && Math.abs(P[j + 1] - P[i + 1]) < 0.1 * l) { let a = Math.atan2(y, x) % (Math.PI / 2); if (a < 0) a += Math.PI / 2; if (dirs.length < 24 && !dirs.some((o) => Math.abs(o - a) < 0.02)) dirs.push(a); } }
      const [i, j, l] = k, ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], vx = P[l] - P[i], vy = P[l + 1] - P[i + 1], vz = P[l + 2] - P[i + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = Math.hypot(nx, ny, nz); if (Math.abs(ny) < 0.3 * n) up += n / 2; }
    let best = null; for (const a of dirs.length ? dirs : [0]) { const c = Math.cos(a), s = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < pts.length; i += 2) { const u = pts[i] * c + pts[i + 1] * s, v = pts[i + 1] * c - pts[i] * s; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; } const w = u1 - u0, d = v1 - v0; if (!best || w * d < best.w * best.d) best = { c, s, w, d, x: (u0 + u1) / 2 * c - (v0 + v1) / 2 * s, y: (u0 + u1) / 2 * s + (v0 + v1) / 2 * c }; }
    best.walls = up / (2 * (best.w + best.d) * Math.max(0.1, b.z1 - b.z0)); return best;
  };
  // 3. the houses: the boxes of walls, from the ground up (an upper floor belongs to the one under it); then what has a
  // floor or a roof but no walls (a cattle shed, a stall, a shrine)
  for (const b of big) b.r = rect(b);
  // (the houses round a spot, by cells of 8 m)
  const houses = [], cells = new Map(), add = (r, b, walls) => { const h = { r, b, walls }, e = (r.w * Math.abs(r.c) + r.d * Math.abs(r.s)) / 2 + BESIDE, g = (r.w * Math.abs(r.s) + r.d * Math.abs(r.c)) / 2 + BESIDE; houses.push(h); for (let i = Math.floor((r.x - e) / 8); i <= Math.floor((r.x + e) / 8); i++) for (let j = Math.floor((r.y - g) / 8); j <= Math.floor((r.y + g) / 8); j++) { const k = i * 4096 + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(h); } };
  // (the nearest; on a wall two houses share the one that covers more of it, then the one whose middle is nearer)
  const share = (r, b, more = 0.3) => { let n = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (away(r, b.x0 + (b.x1 - b.x0) * i / 2, b.y0 + (b.y1 - b.y0) * j / 2) < more) n++; return n; };
  // (floors: a small thing goes with what carries it, a porch's step or a roof's ridge; else by the floors, not only by the
  // walls: a porch reaches past them)
  const home = (x, y, more, b, floors = false) => { let best = null, d0 = more, m0 = 0; for (const h of cells.get(Math.floor(x / 8) * 4096 + Math.floor(y / 8)) || []) { let d = away(h.r, x, y), n = 0; if (d > more) continue; if (floors) for (const o of h.b) if (o.r && o.z0 < b.z0 + 0.1) { if (o.z0 < h.b[0].z0 + 1) d = Math.min(d, away(o.r, x, y)); if (Math.abs(o.z1 - b.z0) < 0.12) n = Math.max(n, share(o.r, b, 0.02)); } if (n > 4) d = -1; if (d > d0 + 0.05 || d > more || (d === d0 && !best)) continue; const m = Math.hypot(h.r.x - x, h.r.y - y) - 100 * (n > 4 ? n : share(h.r, b)); if (!best || d < d0 - 0.05 || m < m0) { d0 = Math.min(d, best ? d0 : d); m0 = m; best = h; } } return best; };
  const walls = (b) => b.r.walls > 0.6 && b.z1 - b.z0 >= TALL && Math.min(b.r.w, b.r.d) >= SIDE, area = (b) => b.r.w * b.r.d;
  big.sort((a, b) => a.z0 - b.z0 || area(b) - area(a));
  for (const b of big) if (walls(b)) { const h = home(b.r.x, b.r.y, 1e-6, b); if (h) h.b.push(b); else add(b.r, [b], true); b.in = true; }
  for (const b of big.filter((b) => !b.in).sort((a, b) => area(b) - area(a))) { const h = home(b.r.x, b.r.y, 1, b); if (h) h.b.push(b); else add(b.r, [b], false); }
  // 4. the small things: to the house they are on or beside; the others (a well, a cart, a cow) by themselves, those that
  // touch together
  const loose = []; for (const b of small) { const h = home(b.x, b.y, BESIDE, b, true); if (h) h.b.push(b); else loose.push(b); }
  while (loose.length) { const g = [loose.pop()]; for (let i = 0; i < g.length; i++) for (let j = loose.length - 1; j >= 0; j--) { const a = g[i], b = loose[j]; if (a.x0 - 0.2 < b.x1 && b.x0 - 0.2 < a.x1 && a.y0 - 0.2 < b.y1 && b.y0 - 0.2 < a.y1 && a.z0 - 0.3 < b.z1 && b.z0 - 0.3 < a.z1) { g.push(b); loose.splice(j, 1); } } houses.push({ r: null, b: g, walls: false }); }
  // 5. what reaches into a circle goes whole: walls and floors below a man's head; eaves over the edge may stay
  for (const h of houses) {
    const floor = Math.min(...h.b.map((b) => b.z0)); h.deep = -1e9;
    for (const b of h.b) { if (b.z0 > floor + HEAD) continue; const r = b.r || { x: b.x, y: b.y, c: 1, s: 0, w: b.x1 - b.x0, d: b.y1 - b.y0 }; for (const c of circles) h.deep = Math.max(h.deep, into(r, c)); }
    h.goes = h.deep > INTO && !(!h.walls && h.b.every(ofWall)); if (!h.goes) continue;
    for (const b of h.b) for (const t of b.t) for (let q = 0; q < 3; q++) gone[I[t + q]] = 1;
  }
  // the ground plans of the houses, six numbers and 1 (goes) or 0 for each: yardsLeft
  const own = houses.filter((h) => h.walls && h.r), plans = new Float32Array(own.length * 7); own.forEach((h, i) => plans.set([h.r.x, h.r.y, h.r.c, h.r.s, h.r.w, h.r.d, h.goes ? 1 : 0], i * 7));
  return { gone, houses, longs, plans };
}
// The things before a house and in its yard (a tile's placements, zones house_front and courtyard: pots, a hearth, a cot, a
// cow) go with their house, the nearest one; stalls, wells and what stands at a gate stay.
//   yardsNear(life, circles, brk) -> { n, at }: those near a circle, their numbers in the list and their places;
//   yardsGone(plans, at) -> 1 for each that goes (in the land's worker: 40 ms of work in a large town)
function* yards(life, circles) {
  const n = [], at = []; for (let i = 0; i < life.length; i++) {
    if (i % 400 === 0) yield; const l = life[i]; if (l.zone !== 'house_front' && l.zone !== 'courtyard') continue;
    const x = l.pos[0], y = l.pos[1]; for (let k = 0; k < circles.length; k++) { const c = circles[k], dx = x - c[0], dy = y - c[1], r = c[2] + YARD * 2; if (dx * dx + dy * dy < r * r) { n.push(i); at.push(x, y); break; } }
  }
  return { n, at: Float32Array.from(at) };
}
export const yardsNear = (life, circles, brk) => inSteps(yards(life, circles), brk);
export function yardsGone(plans, at) {
  const P = [], out = new Uint8Array(at.length / 2); for (let i = 0; i < plans.length; i += 7) P.push([{ x: plans[i], y: plans[i + 1], c: plans[i + 2], s: plans[i + 3], w: plans[i + 4], d: plans[i + 5] }, plans[i + 6]]);
  for (let i = 0; i < out.length; i++) { let least = YARD; for (const [r, g] of P) { const d = away(r, at[i * 2], at[i * 2 + 1]); if (d < least) { least = d; out[i] = g; } } }
  return out;
}
export const yardsLeft = (life, n, gone) => { const go = new Set(n.filter((_, i) => gone[i])); return go.size ? life.filter((_, i) => !go.has(i)) : life; };
