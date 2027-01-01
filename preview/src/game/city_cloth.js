// The far bodies of the living street and the still people of the markets, made for their work (city_look.js Wardrobe,
// city_stills.js makeKit).  People thinned out as a whole lose their clothes first: a pleated skirt falls into strips, a
// blouse of small pieces goes away and the skin under it stays.  Here every part has its own share of triangles:
//   the skirt, the dhoti, the sash   rings all round the body, taken from the real cloth's outside with its own hold on the
//                                    bones: closed in every pose and at every distance.  The legs under them are left out,
//                                    so none can come through; every second fold a little darker, the hem darkest
//   a woman's choli                  the real blouse's outside, and where that is cut out at the neck the body's own shape a
//                                    centimetre outside the skin, sewn to it; the skin is left out under both: her back and
//                                    shoulders are covered from every side, at every distance.  (From the skin alone it had
//                                    holes: the files of 23 December have no skin under a tight blouse)
//   skin, hair, turban, shoulder cloth   the real ones with fewer triangles, each from its own share
// And the cloths made in code: a woman's veil (over the crown, open at the hairline, and a wide piece over both
// shoulders and the upper back) and a man's shawl, both cut to the body's own size.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

const TAU = Math.PI * 2, LOWER = /^(dhoti|skirt|sari|lungi)/i, SASH = /^sash/i, SKIN = /^human\.body/i, CHOLI = /^(choli|blouse)/i, WRAP = /^(uttariya|shawl|veil)/i, TURBAN = /^turban/i;
const nameOf = (o) => (o.userData && o.userData.name) || o.name || '';
const matName = (m) => ((m && m.name) || '').replace(/_glb/g, '').replace(/\.\d+$/, '').replace(/_mat$/, '');
const boneName = (b) => (b ? (b.userData && b.userData.name) || b.name : '');
const ARM = /upper_arm|forearm|elbow|hand|thumb|f_|palm|finger/i, HEAD = /spine\.?006|face|jaw|(^|-)ear|eye|head|lip|brow|nose|cheek|chin|teeth|tongue|temple/i;
// triangles of each part in the five lists: the street's far body near and further off (the same as the still people's first), and three more
const SHARE = {
  face: [340, 130, 60, 30, 14], skin: [500, 220, 120, 66, 36], choli: [150, 110, 76, 42, 34], wrap: [150, 84, 46, 24, 0], turban: [300, 130, 64, 32, 16],
  beard: [110, 60, 34, 18, 8], herskin: [455, 198, 120, 66, 36], shell: [300, 130, 60, 26, 12], cap: [110, 60, 36, 24, 14], braid: [120, 60, 28, 0, 0], small: [60, 0, 0, 0, 0],
};
export const LISTS = 5;

// first: a surface of several sheets is made one of about so many triangles before it is thinned (sheet beside sheet cannot be thinned below their edges)
function simpler(ix, F, tris, first = 0) {
  if (ix.length / 3 <= tris) return ix;
  if (first && ix.length / 3 > first) try { const [s] = MeshoptSimplifier.simplifySloppy(ix, F, 3, null, first * 3, 1); if (s && s.length) ix = s; } catch { /* as it is */ }
  for (const flags of [['Permissive', 'Prune'], []]) try { const [l] = MeshoptSimplifier.simplify(ix, F, 3, tris * 3, 0.3, flags); if (l && l.length) return l; } catch { /* the plain way, or as it is */ }
  return ix;
}

// rings round the body through the outside of a cloth's corners.  at: the cloth's corners { x, y, z, si, sw }; cols: how many
// round; rows: shares of the height from the top down.  A corner stands at its own angle, as far out as the cloth is there,
// held by the bones that hold the cloth there and beside it
function rings(at, cols, rows, y0, y1, ease = 0, tight = 0) {
  const G = rows.map(() => new Array(cols).fill(null)), H = y0 - y1, band = rows.map((t, j) => [y0 - H * (j ? (t + rows[j - 1]) / 2 : 0) + (j ? 0 : 1), y0 - H * (j + 1 < rows.length ? (t + rows[j + 1]) / 2 : 1) - (j + 1 < rows.length ? 0 : 1)]);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of at) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (const p of at) {
    let j = band.findIndex((b) => p.y <= b[0] && p.y > b[1]); if (j < 0) j = p.y > y0 ? 0 : rows.length - 1; const a = Math.atan2(p.x - cx, p.z - cz), i = ((Math.round((a / TAU) * cols) % cols) + cols) % cols, r = Math.hypot(p.x - cx, p.z - cz);
    const s = r - Math.abs(p.y - (y0 - H * rows[j])) * 0.5; if (!G[j][i] || s > G[j][i].s) G[j][i] = { s, r, p };
  }
  // an empty place takes after the next one round, or over it
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < cols; i++) { if (G[j][i]) continue; for (let d = 1; d <= cols / 2 && !G[j][i]; d++) for (const q of [G[j][(i + d) % cols], G[j][(i - d + cols) % cols]]) if (q && !q.of) { G[j][i] = { ...q, of: true }; break; } }
  for (let j = 0; j < rows.length; j++) if (!G[j][0]) { const k = G.findIndex((g) => g[0]); if (k < 0) return null; G[j] = G[k].map((g) => ({ ...g })); }
  const V = { P: [], N: [], SI: [], SW: [] }, id = (j, i) => j * cols + ((i % cols) + cols) % cols;
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < cols; i++) {
    const a = (i / cols) * TAU, L = G[j][(i - 1 + cols) % cols], R = G[j][(i + 1) % cols], M = G[j][i]; const r = Math.max(M.r, (L.r + R.r) / 2) * (j ? 1 : 1 - tight) + ease; V.P.push(cx + Math.sin(a) * r, y0 - H * rows[j], cz + Math.cos(a) * r);
    const w = new Map(); for (const [q, k] of [[M, 0.5], [L, 0.25], [R, 0.25]]) for (let e = 0; e < 4; e++) if (q.p.sw[e] > 0) w.set(q.p.si[e], (w.get(q.p.si[e]) || 0) + q.p.sw[e] * k);
    const l = [...w].sort((p, q) => q[1] - p[1]).slice(0, 4), s = l.reduce((m, x) => m + x[1], 0) || 1; for (let e = 0; e < 4; e++) { V.SI.push(l[e] ? l[e][0] : 0); V.SW.push(l[e] ? l[e][1] / s : 0); }
  }
  const p = (k) => [V.P[k * 3], V.P[k * 3 + 1], V.P[k * 3 + 2]];
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < cols; i++) {
    const u = p(id(j, i + 1)), v = p(id(j, i - 1)), t = p(id(Math.max(0, j - 1), i)), b = p(id(Math.min(rows.length - 1, j + 1), i)), A = [u[0] - v[0], u[1] - v[1], u[2] - v[2]], B = [t[0] - b[0], t[1] - b[1], t[2] - b[2]];
    let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const l = Math.hypot(...n) || 1, o = p(id(j, i)); n = n.map((c) => c / l); if (n[0] * (o[0] - cx) + n[2] * (o[2] - cz) < 0) n = n.map((c) => -c); V.N.push(...n);
  }
  V.tris = (step, use) => { const o = []; for (let q = 0; q + 1 < use.length; q++) for (let i = 0; i < cols; i += step) { const a = id(use[q], i), b = id(use[q], i + step), c = id(use[q + 1], i), d = id(use[q + 1], i + step); o.push(a, c, b, b, c, d); } return o; };
  V.cols = cols; V.rows = rows.length; return V;
}

// a cloth that lies round the body like a sling, over a shoulder and under the other arm: a ring in its own slanting plane.
// null when it is not closed
function sling(at, cols, ease) {
  let c = [0, 0, 0]; for (const p of at) { c[0] += p.x / at.length; c[1] += p.y / at.length; c[2] += p.z / at.length; }
  // the plane's normal: the direction it is thinnest in
  let best = null, bd = 1e9; for (let a = 0; a < 12; a++) for (let b = 0; b < 6; b++) { const u = (a / 12) * TAU, v = (b / 6) * Math.PI / 2, n = [Math.cos(u) * Math.cos(v), Math.sin(v), Math.sin(u) * Math.cos(v)]; let s = 0; for (let i = 0; i < at.length; i += 3) { const p = at[i]; s += ((p.x - c[0]) * n[0] + (p.y - c[1]) * n[1] + (p.z - c[2]) * n[2]) ** 2; } if (s < bd) { bd = s; best = n; } }
  const n = best, l0 = Math.hypot(n[2], n[0]) || 1, U = l0 > 0.05 ? [n[2] / l0, 0, -n[0] / l0] : [1, 0, 0], W = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]], G = Array.from({ length: cols }, () => null);
  for (const p of at) { const d = [p.x - c[0], p.y - c[1], p.z - c[2]], u = d[0] * U[0] + d[1] * U[1] + d[2] * U[2], w = d[0] * W[0] + d[1] * W[1] + d[2] * W[2], h = d[0] * n[0] + d[1] * n[1] + d[2] * n[2], r = Math.hypot(u, w), i = ((Math.round((Math.atan2(u, w) / TAU) * cols) % cols) + cols) % cols; const g = G[i] || (G[i] = { r: 0, a: null, b: null }); g.r = Math.max(g.r, r); if (!g.a || h < g.a.h) g.a = { h, p, r }; if (!g.b || h > g.b.h) g.b = { h, p, r }; }
  if (G.some((g) => !g)) return null; const V = { P: [], N: [], SI: [], SW: [], cols, rows: 2 };
  for (const e of ['a', 'b']) for (let i = 0; i < cols; i++) { const g = G[i], q = g[e], a = (i / cols) * TAU, r = (q.r + g.r) / 2 + ease, o = U.map((x, k) => x * Math.sin(a) + W[k] * Math.cos(a)); V.P.push(...o.map((x, k) => c[k] + x * r + n[k] * q.h)); { const l = Math.hypot(o[0], o[1] * 0.35, o[2]) || 1; V.N.push(o[0] / l, o[1] * 0.35 / l, o[2] / l); } V.SI.push(...q.p.si); V.SW.push(...q.p.sw); }
  V.tris = (step) => { const o = []; for (let i = 0; i < cols; i += step) { const j = (i + step) % cols; o.push(i, i + cols, j, j, i + cols, j + cols); } return o; };
  return V;
}

const kept = new WeakMap();            // the far body's shared corners -> what was made of them
// { position, normal, skinIndex, skinWeight: attributes; runs: [{ v0, v1, mat, name, c, shade }], of: which run a corner is of; lists: [5] }
export function folkBody(rig, runs) { let r; const g = folkSteps(rig, runs); do r = g.next(); while (!r.done); return r.value; }
// the same in small steps, a few milliseconds a frame, while a body is being brought (city_life.js, city_market.js): so its first
// wardrobe finds everything ready
export async function folkReady(rig, runs) {
  for (const g of rig.far && runs ? [folkSteps(rig, runs), tuckSteps(rig)] : [tuckSteps(rig)]) for (let r = { done: false }; !r.done;) { const t0 = performance.now(); do r = g.next(); while (!r.done && performance.now() - t0 < 3); if (!r.done) await new Promise((ok) => setTimeout(ok, 12)); }
}
function* folkSteps(rig, runs) {
  const far = rig.far.mesh, A = far.geometry.attributes, had = kept.get(A.position); if (had) return had;
  const bones = far.skeleton.bones.map(boneName), si = A.skinIndex, sw = A.skinWeight, pos = A.position, nor = A.normal, aside = far.geometry.userData.aside, full = aside ? [...far.geometry.index.array, ...aside] : far.geometry.index.array;          // (aside: his beard, which the simple body has in its picture: people.js)
  const of = new Uint8Array(pos.count); runs.forEach((r, i) => of.fill(i, r.v0, r.v1)); const main = (v) => { let k = 0; for (let e = 1; e < 4; e++) if (sw.getComponent(v, e) > sw.getComponent(v, k)) k = e; return bones[si.getComponent(v, k)] || ''; };
  const F = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { F[i * 3] = pos.getX(i); F[i * 3 + 1] = pos.getY(i); F[i * 3 + 2] = pos.getZ(i); }
  const trisOf = (test) => { const o = []; for (let t = 0; t < full.length; t += 3) if (test(runs[of[full[t]]])) o.push(full[t], full[t + 1], full[t + 2]); return o; };
  const out = [];                     // { mat, name, c, shade, P, N, SI, SW, lists }
  const add = (r, P, N, SI, SW, lists, shade = 1) => { if (lists.some((l) => l.length)) out.push({ mat: r.mat, name: r.name, c: r.c, tint: r.tint, shade, P, N, SI, SW, lists }); };
  // the real cloth's corners (all of them, not the far body's few)
  const corners = (test) => { const l = []; for (const o of rig.far.hide) { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!test(matName(m), nameOf(o))) continue; const { position: p, skinIndex: a, skinWeight: b } = o.geometry.attributes; for (let i = 0; i < p.count; i++) l.push({ x: p.getX(i), y: p.getY(i), z: p.getZ(i), si: [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)], sw: [b.getX(i), b.getY(i), b.getZ(i), b.getW(i)] }); } return l; };
  const span = (l) => { let a = 1e9, b = -1e9; for (const p of l) { a = Math.min(a, p.y); b = Math.max(b, p.y); } return [b, a]; };
  // rings with their folds: the corners of every second one darker, the hem darkest (each a run of its own)
  const ringed = (r, at, ease, near, mid, folds, tight = 0) => {
    const [top, low] = span(at); for (const [cols, rows, use] of [near, mid]) {
      const V = rings(at, cols, rows, top, low, ease, tight); if (!V) return false; const lists = use.map((u) => (u ? V.tris(u[0], u[1]) : [])), kind = (v) => (!folds ? 0 : folds === 2 ? Math.floor(v / V.cols) % 2 : Math.floor(v / V.cols) === V.rows - 1 ? 2 : (v % V.cols) % 2);
      for (const [k, s] of folds === 2 ? [[0, 1], [1, 0.72]] : folds ? [[0, woman ? 1.35 : 1.12], [1, woman ? 0.52 : 0.64], [2, 0.6]] : [[0, 1]]) out.push({ mat: r.mat, name: r.name, c: r.c, tint: r.tint, shade: s, V, lists: k ? lists.map(() => []) : lists, mine: (v) => kind(v) === k, group: V });
    }
    return true;
  };
  yield; const woman = runs.some((r) => CHOLI.test(r.mat)), blouse = corners((m) => CHOLI.test(m)); yield; const lower = corners((m) => LOWER.test(m)); yield; const sash = corners((m) => SASH.test(m)); yield;
  const [lt, lb] = lower.length ? span(lower) : [0, 0], [st, sb] = sash.length ? span(sash) : [0, 0], doneRuns = new Set(); let waist = null;
  const lr = runs.find((r) => LOWER.test(r.mat)), sr = runs.find((r) => SASH.test(r.mat));
  yield;
  // (a cloth that also goes over the shoulder is no ring)
  let hip = 0; for (let v = 0; v < pos.count; v++) if (SKIN.test(runs[of[v]].mat) && /thigh/i.test(main(v))) hip = Math.max(hip, F[v * 3 + 1]);
  if (lr && lower.length > 40 && lt < hip + 0.25 && ringed(lr, lower, 0.004, [30, [0, 0.14, 0.36, 0.62, 0.88, 1], [[1, [0, 1, 2, 3, 4, 5]], null, null, null, null]], [18, [0, 0.4, 0.86, 1], [null, [1, [0, 1, 2, 3]], [1, [0, 1, 3]], [3, [0, 1, 3]], [3, [0, 3]]]], 1, 0.06)) { doneRuns.add(lr.mat); waist = { top: lt, low: lb }; }
  yield;
  if (sr && waist && sash.length > 20 && st - sb < 0.3 && ringed(sr, sash, 0.014, [20, [0, 0.3, 0.7, 1], [[1, [0, 1, 2, 3]], null, null, null, null]], [12, [0, 0.45, 1], [null, [1, [0, 1, 2]], [1, [0, 2]], [2, [0, 2]], [2, [0, 2]]]], 0, 0.12)) { doneRuns.add(sr.mat); waist.top = Math.max(waist.top, st); }

  yield;
  // where the choli lies: near the real one, and the back, chest and shoulders between its lower edge and the neck
  const cell = 0.04, net = new Map(), key = (x, y, z) => Math.floor(x / cell) * 73856093 ^ Math.floor(y / cell) * 19349663 ^ Math.floor(z / cell) * 83492791; for (const p of blouse) { const k = key(p.x, p.y, p.z); let c = net.get(k); if (!c) net.set(k, (c = [])); c.push(p); }
  const beside = (v) => { const x = F[v * 3], y = F[v * 3 + 1], z = F[v * 3 + 2]; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const p of net.get(key(x + a * cell, y + b * cell, z + c * cell)) || []) if ((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2 < 0.03 * 0.03) return true; return false; };
  // (the sleeve: as far down the upper arm as the real one)
  const joint = {}, sleeve = {}; for (const s of ['L', 'R']) { const b = far.skeleton.bones.findIndex((x) => boneName(x) === 'DEF-upper_arm.' + s); if (b < 0) continue; const M = new THREE.Matrix4().copy(far.skeleton.boneInverses[b]).invert(); joint[s] = new THREE.Vector3().setFromMatrixPosition(M).applyMatrix4(far.bindMatrixInverse); sleeve[s] = 0.07; }
  const reach = (x, y, z) => { const s = x > 0 ? 'L' : 'R', j = joint[s]; return j ? [s, Math.hypot(x - j.x, y - j.y, z - j.z)] : [s, 9]; }; for (const p of blouse) { let k = 0; for (let e = 1; e < 4; e++) if (p.sw[e] > p.sw[k]) k = e; if (!/upper_arm/i.test(bones[p.si[k]] || '')) continue; const [s, d] = reach(p.x, p.y, p.z); if (d < 0.2) sleeve[s] = Math.max(sleeve[s], d); }
  const cover = new Uint8Array(pos.count); const [bt, bb] = blouse.length ? span(blouse) : [0, 0];
  if (woman) for (let v = 0; v < pos.count; v++) { if (!SKIN.test(runs[of[v]].mat)) continue; const y = F[v * 3 + 1], b = main(v); if (HEAD.test(b) || y > bt) continue; if (ARM.test(b)) { const [s, d] = reach(F[v * 3], y, F[v * 3 + 2]); if (/upper_arm/i.test(b) && d < sleeve[s] - 0.01) cover[v] = 1; } else if (y > bb - 0.004 && (y < bt - 0.06 - (nor.getZ(v) > 0.2 ? 0.03 : 0) || beside(v))) cover[v] = 1; }
  yield; const isHead = (v) => HEAD.test(main(v));
  // the skin that is seen: not the legs under a skirt or dhoti, not the back under the choli
  const legs = new Uint8Array(pos.count); if (waist) for (let v = 0; v < pos.count; v++) { const y = F[v * 3 + 1], b = main(v); if (!ARM.test(b) && y < waist.top - 0.05 && y > waist.low + 0.09) legs[v] = 1; }
  const skinR = runs.find((r) => SKIN.test(r.mat)), skin = [], bare = [], face = [], over = [], choliR = runs.find((r) => CHOLI.test(r.mat)), cloth = [];
  for (let t = 0; t < full.length; t += 3) { const a = full[t], b = full[t + 1], c = full[t + 2]; if (!SKIN.test(runs[of[a]].mat)) continue; if (legs[a] && legs[b] && legs[c]) continue; const n = cover[a] + cover[b] + cover[c]; if (n) over.push(a, b, c); if (n < 3 && !(isHead(a) && isHead(b) && isHead(c))) { skin.push(a, b, c); if (!n || ARM.test(main(a)) || (Math.min(F[a * 3 + 1], F[b * 3 + 1], F[c * 3 + 1]) < bb)) bare.push(a, b, c); } }
  // the choli: the real one, and the skin's shape only where the real one is neither near nor over it (the neck, the ends of the sleeves); its
  // corners beside the real one become the real one's, so no gap is between the two
  yield; if (woman) {
    // (one corner in each place, and no edge of more than two triangles: else the simplifier may not take them away)
    const place = new Map(), one = (v) => { const k = [0, 1, 2].map((e) => Math.round(F[v * 3 + e] * 5000)).join(); if (!place.has(k)) place.set(k, v); return place.get(k); }, used = new Set(), put = (l) => { const e = l.map((v, i) => v * 65536 + l[(i + 1) % 3]); if (l[0] === l[1] || l[1] === l[2] || l[2] === l[0] || e.some((x) => used.has(x))) return; for (const x of e) used.add(x); cloth.push(...l); };
    const real = trisOf((x) => x === choliR).map(one); for (let t = 0; t < real.length; t += 3) put([real[t], real[t + 1], real[t + 2]]);
    const own = [...new Set(cloth)], at = new Map(), look = (v) => {
      let k = at.get(v); if (k) return k; const x = F[v * 3], y = F[v * 3 + 1], z = F[v * 3 + 2], a = nor.getX(v), b = nor.getY(v), c = nor.getZ(v); let d = 9, to = v, under = false;
      for (const u of own) { const p = F[u * 3] - x, q = F[u * 3 + 1] - y, s = F[u * 3 + 2] - z, e = p * p + q * q + s * s, h = p * a + q * b + s * c; if (e < d) { d = e; to = u; } if (h > -0.01 && h < 0.07 && e - h * h < 0.02 * 0.02) under = true; }
      at.set(v, (k = { to: d < 0.03 * 0.03 ? to : v, under: under || d < 0.02 * 0.02 })); return k;
    };
    for (let t = 0; t < over.length; t += 3) { if (t % 90 === 0) yield; const q = [look(over[t]), look(over[t + 1]), look(over[t + 2])]; if (q.every((x) => x.under)) continue; put(q.map((x) => x.to)); }
  }
  yield; const hers = SHARE[woman ? 'herskin' : 'skin'];
  const take = function* (r, ix, share, puff = 0, src = { F, nor, si, sw }, edge = null) {
    let l = new Uint32Array(ix); const lists = []; for (const k of share) { if (k <= 0) { lists.push([]); continue; } l = r === choliR && lists.length === 3 ? simpler(new Uint32Array(ix), src.F, k, 60) : simpler(l, src.F, k); lists.push(Array.from(l)); yield; }
    const at = new Map(), P = [], N = [], SI = [], SW = [];
    const into = (v) => { let k = at.get(v); if (k === undefined) { k = at.size; at.set(v, k); const n = [src.nor.getX(v), src.nor.getY(v), src.nor.getZ(v)]; for (let e = 0; e < 3; e++) { P.push(src.F[v * 3 + e] + n[e] * (puff.call ? puff(v) : puff)); N.push(n[e]); } if (edge) edge(v, P, k * 3); for (let e = 0; e < 4; e++) { SI.push(src.si.getComponent(v, e)); SW.push(src.sw.getComponent(v, e)); } } return k; };
    add(r, P, N, SI, SW, lists.map((q) => q.map(into)));
  };
  // the head from the real one: without what lies inside it (the eyes' holes, the mouth), its light soft like a round thing's, so
  // few triangles make no dark patches of the lips and the nose
  const hp = rig.far.hide.find((o) => SKIN.test(matName(Array.isArray(o.material) ? o.material[0] : o.material)) && o.geometry.index);
  let mask = null;          // (the face as it is after the thinning)
  if (skinR && hp) {
    const g = hp.geometry.attributes, n = g.position.count, f = new Float32Array(n * 3), top = new Uint8Array(n); let y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let v = 0; v < n; v++) { let k = 0; for (let e = 1; e < 4; e++) if (g.skinWeight.getComponent(v, e) > g.skinWeight.getComponent(v, k)) k = e; f[v * 3] = g.position.getX(v); f[v * 3 + 1] = g.position.getY(v); f[v * 3 + 2] = g.position.getZ(v); if (!HEAD.test(bones[g.skinIndex.getComponent(v, k)] || '')) continue; top[v] = 1; y0 = Math.min(y0, f[v * 3 + 1]); y1 = Math.max(y1, f[v * 3 + 1]); z0 = Math.min(z0, f[v * 3 + 2]); z1 = Math.max(z1, f[v * 3 + 2]); }
    yield; const cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, dir = (x, y, z) => Math.round(Math.atan2(x, z) * 8) * 64 + Math.round(Math.asin(Math.max(-1, Math.min(1, y / (Math.hypot(x, y, z) || 1)))) * 8), out_ = new Map(), nr = new Float32Array(n * 3), ix = hp.geometry.index.array;
    for (let v = 0; v < n; v++) if (top[v]) { const x = f[v * 3], y = f[v * 3 + 1] - cy, z = f[v * 3 + 2] - cz, r = Math.hypot(x, y, z), k = dir(x, y, z); if (r > (out_.get(k) || 0)) out_.set(k, r); }
    for (let v = 0; v < n; v++) { const x = f[v * 3], y = f[v * 3 + 1] - cy, z = f[v * 3 + 2] - cz, r = Math.hypot(x, y, z) || 1, q = [x / r * 0.7 + g.normal.getX(v) * 0.3, y / r * 0.7 + g.normal.getY(v) * 0.3, z / r * 0.7 + g.normal.getZ(v) * 0.3], l = Math.hypot(...q) || 1; for (let e = 0; e < 3; e++) nr[v * 3 + e] = q[e] / l; }
    for (let t = 0; t < ix.length; t += 3) { const l = [ix[t], ix[t + 1], ix[t + 2]]; if (!l.some((v) => top[v])) continue; let x = 0, y = 0, z = 0; for (const v of l) { x += f[v * 3] / 3; y += (f[v * 3 + 1] - cy) / 3; z += (f[v * 3 + 2] - cz) / 3; } if (Math.hypot(x, y, z) < (out_.get(dir(x, y, z)) || 0) - 0.04) continue; const e = [0, 1, 2].map((q) => f[l[1] * 3 + q] - f[l[0] * 3 + q]), h = [0, 1, 2].map((q) => f[l[2] * 3 + q] - f[l[0] * 3 + q]), w = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]]; if (w[0] * x + w[1] * y + w[2] * z < -0.35 * Math.hypot(...w) * Math.hypot(x, y, z)) continue; face.push(...l); }
    yield* take(skinR, face, SHARE.face, 0, { F: f, nor: new THREE.BufferAttribute(nr, 3), si: g.skinIndex, sw: g.skinWeight }); mask = out[out.length - 1];
    // the beard: the face's own shape where the real beard's hairs are, a little before it (the thinned shells of the real one were black shreds)
    const br = runs.find((r) => /^hair.*shell/i.test(r.mat)), hairs = br ? corners((m, n) => /^hair.*(shell|cards)/i.test(m)) : [], ec = hairs.length ? rig.far.hide.find((o) => /^human\.high-poly/i.test(matName(Array.isArray(o.material) ? o.material[0] : o.material))) : null;
    if (ec) {
      let ey = 0; const p = ec.geometry.attributes.position; for (let i = 0; i < p.count; i++) ey += p.getY(i) / p.count; const C = 0.012, net2 = new Map(), k3 = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512, c3 = (q) => Math.floor(q / C); yield;
      for (const q of hairs) if (q.y < ey - 0.02) { const k = k3(c3(q.x), c3(q.y), c3(q.z)); if (!net2.has(k)) net2.set(k, []); net2.get(k).push(q); }
      const hairy = new Int8Array(n).fill(-1), is = (v) => { if (hairy[v] >= 0) return hairy[v]; const x = f[v * 3], y = f[v * 3 + 1], z = f[v * 3 + 2]; let on = 0; for (let a = -1; a < 2 && !on; a++) for (let b = -1; b < 2 && !on; b++) for (let c = -1; c < 2 && !on; c++) for (const q of net2.get(k3(c3(x) + a, c3(y) + b, c3(z) + c)) || []) if ((q.x - x) ** 2 + (q.y - y) ** 2 + (q.z - z) ** 2 < 0.011 ** 2) { on = 1; break; } return (hairy[v] = on); };
      const l = []; for (let t = 0; t < face.length; t += 3) if (is(face[t]) + is(face[t + 1]) + is(face[t + 2]) > 1) l.push(face[t], face[t + 1], face[t + 2]); yield;
      if (l.length > 60) { yield* take(br, l, SHARE.beard, 0.007, { F: f, nor: new THREE.BufferAttribute(nr, 3), si: g.skinIndex, sw: g.skinWeight }); } doneRuns.add(br.mat);
    }
  }
  // (what lies under the choli's edges is drawn in, further off more: else it would come through)
  if (skinR) { const under = (arm, torso) => (v, P, i) => { if (cover[v]) { const d = ARM.test(main(v)) ? arm : torso; P[i] -= nor.getX(v) * d; P[i + 1] -= nor.getY(v) * d; P[i + 2] -= nor.getZ(v) * d; } }; yield* take(skinR, skin, hers.map((k, i) => (i ? 0 : k)), 0, undefined, under(0.012, 0.012)); yield* take(skinR, bare, hers.map((k, i) => (i ? k : -1)), 0, undefined, under(0.022, 0.03)); }
  {
    const wr = runs.find((r) => /^uttariya/i.test(r.mat)), at = wr ? corners((m) => /^uttariya/i.test(m)) : [], V = at.length > 40 ? sling(at, 20, 0.012) : null; if (V) { out.push({ mat: wr.mat, name: wr.name, c: wr.c, tint: wr.tint, shade: 0.9, V, lists: [V.tris(1), V.tris(1), V.tris(2), V.tris(2), []], mine: () => true }); doneRuns.add(wr.mat); }
    // the turban: its rolls one over the other, closed at the top
    const tr = runs.find((r) => TURBAN.test(r.mat)), tu = tr ? corners((m) => TURBAN.test(m)) : []; if (tu.length > 60 && ringed(tr, tu, 0.004, [16, [0, 0.16, 0.36, 0.55, 0.78, 1], [[1, [0, 1, 2, 3, 4, 5]], null, null, null, null]], [10, [0, 0.2, 0.6, 1], [null, [1, [0, 1, 2, 3]], [1, [0, 1, 3]], [2, [0, 1, 3]], [2, [0, 1, 3]]]], 2, 0.8)) doneRuns.add(tr.mat);
  } if (choliR && cloth.length) { 
    // (its edges drawn straight: the lower one all round, the sleeves' ends)
    yield* take(choliR, cloth, SHARE.choli, (v) => (SKIN.test(runs[of[v]].mat) ? 0.011 : 0.008), undefined, (v, P, i) => { if (cover[v] || !SKIN.test(runs[of[v]].mat)) return; if (/upper_arm|forearm|elbow/i.test(main(v))) { const [s, d] = reach(P[i], P[i + 1], P[i + 2]), j = joint[s], k = j ? sleeve[s] / Math.max(d, 1e-3) : 1; if (k < 1) { P[i] = j.x + (P[i] - j.x) * (0.25 + 0.75 * k); P[i + 1] = j.y + (P[i + 1] - j.y) * k; P[i + 2] = j.z + (P[i + 2] - j.z) * (0.25 + 0.75 * k); } } else if (P[i + 1] < bb) P[i + 1] = bb - 0.006; }); doneRuns.add(choliR.mat); }
  for (const r of runs) { if (SKIN.test(r.mat) || r.mat === 'far_eyes' || (r.hangs && woman) || [...doneRuns].some((m) => m === r.mat)) continue; const s = TURBAN.test(r.mat) ? 'turban' : /^hair.*shell/i.test(r.mat) ? 'shell' : /^hair/i.test(r.mat) ? 'cap' : WRAP.test(r.mat) || LOWER.test(r.mat) || SASH.test(r.mat) || CHOLI.test(r.mat) ? 'wrap' : 'small'; yield* take(r, trisOf((x) => x === r), SHARE[s], s === 'wrap' && woman ? 0.012 : s === 'cap' && !r.hangs ? (r.head && woman ? 0.009 : 0.013) : 0); }
  yield;
  // what people.js leaves out of a far body: a woman's braid, and the eyes (else two holes through the head)
  const sight = [];
  for (const o of rig.far.hide) {
    const g = o.geometry, a = g.attributes, m = Array.isArray(o.material) ? o.material[0] : o.material; if (!g.index || !a.skinIndex) continue; const FF = () => { const f = new Float32Array(a.position.count * 3); for (let i = 0; i < a.position.count; i++) { f[i * 3] = a.position.getX(i); f[i * 3 + 1] = a.position.getY(i); f[i * 3 + 2] = a.position.getZ(i); } return f; };
    if (woman && /braid/i.test(nameOf(o)) && /^hair/i.test(matName(m))) { const cap = runs.find((r) => /^hair_cap/i.test(r.mat)); yield* take({ mat: 'hair_0_cards', name: nameOf(o), c: cap ? cap.c : [0.02, 0.017, 0.015] }, g.index.array, SHARE.braid, 0, { F: FF(), nor: a.normal, si: a.skinIndex, sw: a.skinWeight }); }
    if (/^human\.high-poly/i.test(matName(m))) for (const s of [-1, 1]) {
      const f = FF(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z = -1e9, k = -1; for (let i = 0; i < a.position.count; i++) if (f[i * 3] * s > 0) { x0 = Math.min(x0, f[i * 3]); x1 = Math.max(x1, f[i * 3]); y0 = Math.min(y0, f[i * 3 + 1]); y1 = Math.max(y1, f[i * 3 + 1]); if (f[i * 3 + 2] > z) { z = f[i * 3 + 2]; k = i; } } if (k < 0 || x1 - x0 > 0.06) continue;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, P = [], N = [], SI = [], SW = []; for (const [u, v] of [[-0.018, 0], [0, -0.008], [0.018, 0], [0, 0.008]]) { P.push(cx + u, cy + v, z - Math.abs(u) * 0.45 + 0.006); N.push(0, 0, 1); for (let e = 0; e < 4; e++) { SI.push(a.skinIndex.getComponent(k, e)); SW.push(a.skinWeight.getComponent(k, e)); } }
      const q = [0, 1, 2, 0, 2, 3]; add({ mat: 'eye', name: 'eye', c: [0.035, 0.022, 0.016] }, P, N, SI, SW, [q, q, q, [], []]);
      sight.push([cx, cy, k, a]);
    }
  }
  // his brows, lips and moustache: a few triangles each, just before the skin (city_look.js runDress says who has a moustache and who is grey)
  if (sight.length === 2 && hp) {
    const g = hp.geometry.attributes.position, near = []; const ey = (sight[0][1] + sight[1][1]) / 2, wide = Math.abs(sight[0][0] - sight[1][0]) / 0.064; let nose = null;
    for (let v = 0; v < g.count; v++) { const x = g.getX(v), y = g.getY(v), z = g.getZ(v); if (Math.abs(x) > 0.08 || Math.abs(y - ey) > 0.12) continue; if (!near.length || z > near[0][2]) near[0] = [x, y, z]; if (Math.abs(x) < 0.02 && y < ey - 0.015 && y > ey - 0.075 * wide && (!nose || z > nose[2])) nose = [x, y, z]; }
// how far before him his thinned face reaches at (x, y), in any of the lists that have these strips: a brow that followed the real skin sank into it
    const flat = []; if (mask) for (const l of mask.lists.slice(0, 3)) for (let t = 0; t < l.length; t += 3) { const q = [l[t], l[t + 1], l[t + 2]].flatMap((v) => [mask.P[v * 3], mask.P[v * 3 + 1], mask.P[v * 3 + 2]]); if (Math.min(q[0], q[3], q[6]) < 0.07 && Math.max(q[0], q[3], q[6]) > -0.07 && Math.max(q[2], q[5], q[8]) > near[0][2] - 0.2 && Math.min(q[1], q[4], q[7]) < ey + 0.06 && Math.max(q[1], q[4], q[7]) > ey - 0.12) flat.push(q); }
    const front = (x, y) => { let z = -9; for (const q of flat) { const ax = q[3] - q[0], ay = q[4] - q[1], bx = q[6] - q[0], by = q[7] - q[1], d = ax * by - ay * bx; if (Math.abs(d) < 1e-9) continue; const u = ((x - q[0]) * by - (y - q[1]) * bx) / d, v = (ax * (y - q[1]) - ay * (x - q[0])) / d; if (u < -0.01 || v < -0.01 || u + v > 1.01) continue; z = Math.max(z, q[2] + u * (q[5] - q[2]) + v * (q[8] - q[2])); } return z; }, [, , k, a] = sight[0];
    // strip: places [x, y, half its height] from one end to the other
    const strip = (r, rows, out_, lists) => { const P = [], N = [], SI = [], SW = [], I = []; const most = (x, y, h) => Math.max(front(x, y), front(x, y + h), front(x, y - h)), zs = rows.map((r2) => most(...r2)); for (let i = 1; i < rows.length; i++) for (const e of [0.25, 0.5, 0.75]) { const m = most(...rows[i].map((q, n) => q * e + rows[i - 1][n] * (1 - e))), up = m - zs[i] * e - zs[i - 1] * (1 - e); if (up > 0 && up < 0.03) { zs[i] += up; zs[i - 1] += up; } }
      let bad = false; rows.forEach(([x, y, h], i) => { const z = zs[i]; if (z < -1) bad = true; for (const s of [1, -1]) { P.push(x, y + s * h, z + out_); N.push(x * 4, 0, 1); for (let e = 0; e < 4; e++) { SI.push(a.skinIndex.getComponent(k, e)); SW.push(a.skinWeight.getComponent(k, e)); } } if (i) { const b = i * 2; I.push(b - 2, b - 1, b, b, b - 1, b + 1); } }); if (!bad) add(r, P, N, SI, SW, lists(I)); };
    const w = wide, crown = runs.find((r) => /^hair/i.test(r.mat)), brow = { mat: 'hair_face', name: 'brows', c: crown && crown.c[1] > 0.12 ? crown.c.map((x) => x * 0.6) : [0.022, 0.016, 0.012] };          // (white hair: grey brows)
    for (const [cx] of sight) { const s = Math.sign(cx); strip(brow, (s > 0 ? [[0.013, 0.019, 0.0032], [0.032, 0.0245, 0.0036], [0.048, 0.019, 0.002]] : [[0.048, 0.019, 0.002], [0.032, 0.0245, 0.0036], [0.013, 0.019, 0.0032]]).map(([x, y, h]) => [s * x * w, ey + y * w, h * w]), 0.003, (I) => [I, I, I, [], []]); }
    if (nose) { const my = nose[1] - 0.042 * w, skin = skinR ? skinR.c : [0.3, 0.18, 0.12]; strip({ mat: 'mouth', name: 'mouth', c: [skin[0] * 0.62, skin[1] * 0.4, skin[2] * 0.42] }, [[-0.024 * w, my, 0.0015], [0, my, 0.0065 * w], [0.024 * w, my, 0.0015]], 0.003, (I) => [I, I, I, [], []]);
      if (!woman) strip({ ...brow, name: 'moustache' }, [[-0.034 * w, my + 0.004, 0.002], [-0.016 * w, my + 0.0125 * w, 0.0062], [0, my + 0.014 * w, 0.0045], [0.016 * w, my + 0.0125 * w, 0.0062], [0.034 * w, my + 0.004, 0.002]], 0.0055, (I) => [I, I, I, [], []]); }
  }
  yield;
  // all of it in one row of corners, run after run
  const P = [], N = [], SI = [], SW = [], R = [], lists = Array.from({ length: LISTS }, () => []); let n = 0; const groups = new Map();
  for (const o of out) {
    const v0 = n; if (o.V) {
      const c = o.V.P.length / 3; let map = groups.get(o.V); if (!map) groups.set(o.V, (map = new Int32Array(c).fill(-1)));
      for (let v = 0; v < c; v++) if (o.mine(v)) { map[v] = n++; for (let e = 0; e < 3; e++) { P.push(o.V.P[v * 3 + e]); N.push(o.V.N[v * 3 + e]); } for (let e = 0; e < 4; e++) { SI.push(o.V.SI[v * 4 + e]); SW.push(o.V.SW[v * 4 + e]); } }
    } else { n += o.P.length / 3; for (const [to, from] of [[P, o.P], [N, o.N], [SI, o.SI], [SW, o.SW]]) for (const x of from) to.push(x); o.lists.forEach((l, i) => { for (const v of l) lists[i].push(v + v0); }); }
    R.push({ v0, v1: n, mat: o.mat, name: o.name, c: o.c, tint: o.tint, shade: o.shade });
  }
  for (const o of out) if (o.V && o.lists.some((l) => l.length)) { const map = groups.get(o.V); o.lists.forEach((l, i) => { for (const v of l) lists[i].push(map[v]); }); }
  const body = { attributes: { position: new THREE.Float32BufferAttribute(P, 3), normal: new THREE.Float32BufferAttribute(N, 3), skinIndex: new THREE.Uint16BufferAttribute(SI, 4), skinWeight: new THREE.Float32BufferAttribute(SW, 4) }, runs: R, lists: lists.map((l) => new Uint16Array(l)), of: new Uint8Array(n), woman, waist, choli: bb, neck: bt };
  R.forEach((r, i) => body.of.fill(i, r.v0, r.v1)); kept.set(A.position, body); return body;
}

// the whole body's skin a little thinner where cloth lies over it (a centimetre under a blouse, three under a skirt), so an arm
// that is lifted or a leg in its step does not come through: one more list of places for each body, shared by all its copies
const tucked = new WeakMap();
export function tuck(rig) { const g = tuckSteps(rig); while (!g.next().done) { /* on */ } }
function* tuckSteps(rig) {
  const m = (o) => matName(Array.isArray(o.material) ? o.material[0] : o.material), l = []; rig.root.traverse((o) => { if (o.isSkinnedMesh && o.name !== 'far_body') l.push(o); });
  const skin = l.find((o) => SKIN.test(m(o)) && o.geometry.attributes.position.count > 1500), blouse = l.find((o) => CHOLI.test(m(o))), skirt = l.find((o) => LOWER.test(m(o))); if (!skin || !blouse) return;
  const g = skin.geometry; let t = tucked.get(g);
  if (!t) {
    const p = g.attributes.position, n = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = skin.skeleton.bones.map(boneName), cell = 0.035, net = new Map(), key = (x, y, z) => Math.floor(x / cell) * 73856093 ^ Math.floor(y / cell) * 19349663 ^ Math.floor(z / cell) * 83492791, b = blouse.geometry.attributes.position, P = new Float32Array(p.count * 3);
    for (let i = 0; i < b.count; i++) { const k = key(b.getX(i), b.getY(i), b.getZ(i)); let c = net.get(k); if (!c) net.set(k, (c = [])); c.push(b.getX(i), b.getY(i), b.getZ(i)); } let lo = 1e9, hi = -1e9; if (skirt) { const q = skirt.geometry.attributes.position; for (let i = 0; i < q.count; i++) { lo = Math.min(lo, q.getY(i)); hi = Math.max(hi, q.getY(i)); } }
    let bl = 1e9; for (let i = 0; i < b.count; i++) bl = Math.min(bl, b.getY(i)); yield;
    for (let v = 0; v < p.count; v++) {
      if (v % 700 === 699) yield; const x = p.getX(v), y = p.getY(v), z = p.getZ(v); let k = 0, d = 0; for (let e = 1; e < 4; e++) if (sw.getComponent(v, e) > sw.getComponent(v, k)) k = e; const name = bones[si.getComponent(v, k)] || '';
      if (/thigh|shin|knee/i.test(name)) d = 0.03 * Math.max(0, Math.min(1, (y - lo - 0.05) / 0.1, (hi - 0.02 - y) / 0.06));
      else if (y > bl - 0.03 && !/forearm|hand|thumb|f_|palm|spine\.?00[56]/i.test(name)) for (let a = -1; a <= 1 && d < 0.011; a++) for (let c = -1; c <= 1; c++) for (let e = -1; e <= 1; e++) { const q = net.get(key(x + a * cell, y + c * cell, z + e * cell)); if (q) for (let i = 0; i < q.length; i += 3) { const w = Math.hypot(q[i] - x, q[i + 1] - y, q[i + 2] - z); d = Math.max(d, 0.011 * Math.min(1, Math.max(0, (0.026 - w) / 0.008))); } }
      P[v * 3] = x - n.getX(v) * d; P[v * 3 + 1] = y - n.getY(v) * d; P[v * 3 + 2] = z - n.getZ(v) * d;
    }
    t = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) t.setAttribute(k, a); t.setAttribute('position', new THREE.BufferAttribute(P, 3)); t.setIndex(g.index); for (const q of g.groups) t.addGroup(q.start, q.count, q.materialIndex); t.boundingBox = g.boundingBox; t.boundingSphere = g.boundingSphere; tucked.set(g, t);
  }
  skin.geometry = t;
}

// ---------------------------------------------------------------- the made cloths, cut to a body
function grid(nu, nv, f) {
  const P = [], I = [], uv = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv, j); P.push(p[0], p[1], p[2]); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const lerp = (a, b, k) => a + (b - a) * k;
// at: the rest places of the head bone, the chest bone and the arm's joint, in the body's own frame.  The veil hangs from the
// head bone, the mantle (its wide lower half) and the shawl from the chest bone, each measured from its bone.
// nu, nv of each: how many steps across and down (the still people take every second one)
export function cutCloths(body, { head, chest, arm }) {
  if (body.cloths) return body.cloths; const p = body.attributes.position, m = { w: 0.07, top: 0.2, back: 0.09, front: 0.1, df: 0.1, db: 0.1 }; let any = false;
  body.runs.forEach((r) => {
    const skin = SKIN.test(r.mat), hair = /^hair/i.test(r.mat) && !/braid/i.test(r.name), body_ = skin || CHOLI.test(r.mat); if (!body_ && !hair) return;
    for (let v = r.v0; v < r.v1; v++) {
      const x = Math.abs(p.getX(v)), y = p.getY(v), z = p.getZ(v);
      if (y > head.y + 0.07) { if (!any) { any = true; m.w = 0; m.top = 0; m.back = 0; } m.w = Math.max(m.w, x); m.top = Math.max(m.top, y - head.y); m.back = Math.max(m.back, head.z - z); }
      if (body_ && x < arm.x && y < arm.y + 0.02 && y > arm.y - 0.24) { m.df = Math.max(m.df, z - chest.z); m.db = Math.max(m.db, chest.z - z); }
    }
  });
  const W = m.w + 0.016, T = m.top + 0.022, B = m.back + 0.018, H = arm.y - head.y;            // (H: the shoulders, below the head bone)
  // arches from the hairline back over the crown and down to the shoulders: [y of the arch's top, half its width, how far its ends hang below it, z]
  const A = [[T * 0.985, W * 0.96, T + 0.05, 0.052], [T, W * 1.02, T + 0.10, 0.012], [T * 0.985, W * 1.06, T + 0.13, -B * 0.42], [T * 0.8, W * 1.06, T + 0.10, -B * 0.84], [T * 0.4, W * 1.05, T * 0.4 + 0.1, -B * 1.02], [0.0, W * 1.22, 0.1, -B * 1.06], [H * 0.45, W * 1.55, 0.09, -B * 1.14], [H * 0.8, W * 1.6, 0.05, -B * 1.2]];
  const veil = grid(16, 14, (u, v) => {
    const n = A.length - 1, f = v * n, i = Math.min(n - 1, Math.floor(f)), k = f - i, a = A[i], b = A[i + 1], y = lerp(a[0], b[0], k), w = lerp(a[1], b[1], k), h = lerp(a[2], b[2], k), z = lerp(a[3], b[3], k);
    const s = Math.sign(u - 0.5), t = Math.abs(u * 2 - 1), arc = Math.min(1, t / 0.55) * Math.PI / 2, down = Math.max(0, (t - 0.55) / 0.45), fold = 0.006 * Math.sin(u * 19 + v * 5) * Math.min(1, down + v);
    // over the top round like the head, then down at the sides, a little forward and outward onto the shoulders
    return [s * (w * Math.sin(arc) + down * 0.02 + fold), y - w * 0.9 * (1 - Math.cos(arc)) - down * Math.max(0, h - w * 0.9), z + down * 0.02 * (1 - v) + fold + v * v * (1 - Math.cos(arc)) * 0.05];
  });
  // round the shoulders from the left breast over the back to the right one: [share of the width, of the depth, y from the arm's joint]
  const S = arm.x + 0.052, M = [[0.32, 0.6, 0.1], [0.66, 0.86, 0.082], [1.0, 1.0, 0.035], [1.1, 1.12, -0.06], [1.1, 1.16, -0.17], [1.15, 1.36, 0]], oy = arm.y - chest.y, open = 0.62;
  const mantle = grid(16, 5, (u, v, j) => {
    const a = open + u * (TAU - 2 * open), back = (1 - Math.cos(a)) / 2, R = M[j], fold = j < 2 ? 0 : 0.008 * Math.sin(a * 9 + 1) * (j - 1) / 3, c = Math.cos(a), s = Math.sin(a), x = Math.sign(s) * Math.pow(Math.abs(s), 0.8);
    return [x * (S * R[0] + fold), oy + (j === 5 ? lerp(-0.21, -0.4, back) + 0.012 * Math.sin(a * 5) : R[2] - 0.03 * (1 - Math.abs(s)) * (j < 3 ? 1 : 0)), c * ((c > 0 ? m.df : m.db) * R[1] + 0.02 + fold)];
  });
  // a man's shawl: over the left shoulder, a panel falling in front and one behind
  const shawl = grid(5, 16, (u, v) => {
    const x = arm.x * 0.5 + u * 0.125, t = v * 2 - 1, over = Math.min(1, Math.abs(t) / 0.22), down = Math.max(0, (Math.abs(t) - 0.22) / 0.78), z = (t < 0 ? m.df : -m.db) + (t < 0 ? 0.018 : -0.02);
    return [x + 0.012 * Math.sin(down * 5 + u), oy + 0.085 - u * u * 0.03 - (1 - Math.cos(over * Math.PI / 2)) * 0.07 - down * (t < 0 ? 0.42 : 0.47), z * Math.sin(over * Math.PI / 2) + 0.004 * Math.sin(u * 16 + v * 9)];
  });
  return (body.cloths = { veil, mantle, shawl });
}
