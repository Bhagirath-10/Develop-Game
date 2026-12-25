// The edge of a built tile's roads.  A tile's road is made of flat pieces some 10 m long that lie on the ground
// (pipeline/tile_build.py), and each ended in a straight cut line, like a plank.  Here a fringe is laid along the
// outside of every piece, not where another piece lies: about 0.7 m wide, its width uneven, with the road's own picture
// on it, fading into the ground.  One mesh and one draw a tile, drawn only near him (world.js cull).
// Where the road comes down a bank to the water its flat pieces stood off the ground and went on under the water: there
// they are taken out of the road's mesh and laid here in small squares on the ground, fading out above the waterline.
import * as THREE from 'three';
import { positions } from './bvh.js';
import { vnoise, hash2, smooth } from '../land/noise.js';
import { WATER_Y } from '../land/spec.js';

// road: the tile's road mesh; ground: its ground mesh (a grid of `step` metres); group: the tile's group.
// Returns the mesh (name 'road_edge', userData.at: x, z of the pieces in the tile's metres, userData.ends: where
// a road leaves the tile, userData.bank: x, z of the pieces laid down a bank) or null.  Call it before the road's mesh is
// drawn or cut in pieces: its index is changed.
export async function roadEdge(road, ground, group, { step = 10, size = 1000, long = 1.2, pause = () => null } = {}) {
  const g = road.geometry, uvA = g.attributes.uv, colA = g.attributes.color; if (!g.index || !uvA) return null;
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), local = (o) => { const p = positions(o.geometry), e = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld).elements, out = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) for (let c = 0; c < 3; c++) out[i + c] = e[c] * p[i] + e[c + 4] * p[i + 1] + e[c + 8] * p[i + 2] + e[c + 12]; return out; };
  const P = local(road), G = local(ground), I = g.index.array;
  // the ground's height from its grid
  const n = Math.round(size / step) + 1, H = new Float32Array(n * n).fill(NaN);
  for (let i = 0; i < G.length; i += 3) { const a = Math.round(G[i] / step), b = Math.round(-G[i + 2] / step); if (a >= 0 && b >= 0 && a < n && b < n) H[b * n + a] = G[i + 1]; }
  const high = (x, z, or) => { const u = Math.max(0, Math.min(n - 1.001, x / step)), v = Math.max(0, Math.min(n - 1.001, -z / step)), a = Math.floor(u), b = Math.floor(v), s = u - a, t = v - b, h = (H[b * n + a] * (1 - s) + H[b * n + a + 1] * s) * (1 - t) + (H[(b + 1) * n + a] * (1 - s) + H[(b + 1) * n + a + 1] * s) * t; return Number.isNaN(h) ? or : h; };
  // the pieces: two triangles with a common side, their four corners in order round the piece
  const quads = [], seen = new Set();
  // (the two stand side by side in a packed file; as built, all the first ones come before all the second ones)
  const sides = new Map(), pair = new Map(), side = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
  for (let k = 0; k + 2 < I.length; k += 3) for (let e = 0; e < 3; e++) {
    const key = side(I[k + e], I[k + (e + 1) % 3]), o = sides.get(key);
    if (o === undefined) sides.set(key, k); else if (pair.has(o) || pair.has(k)) return null; else { pair.set(o, k); pair.set(k, o); }          // (not the pieces this knows: the road stays as it is)
  }
  for (let k = 0; k + 2 < I.length; k += 3) {
    const k2 = pair.get(k); if (k2 === undefined) return null; if (k2 < k) continue;
    const A = [I[k], I[k + 1], I[k + 2]], B = [I[k2], I[k2 + 1], I[k2 + 2]], b = B.find((i) => !A.includes(i)), own = A.findIndex((i) => !B.includes(i));
    if (b === undefined || own < 0) return null;
    const q = [A[own], A[(own + 1) % 3], b, A[(own + 2) % 3]], X = q.map((i) => P[i * 3]), Z = q.map((i) => P[i * 3 + 2]);
    // (two roads that leave a gate together lie in the same place: one fringe)
    const same = X.concat(Z).map((v) => Math.round(v * 5)).sort().join(); if (seen.has(same)) continue; seen.add(same);
    let area = 0; for (let i = 0; i < 4; i++) area += X[i] * Z[(i + 1) % 4] - X[(i + 1) % 4] * Z[i];
    quads.push({ k, k2, q, X, Z, s: Math.sign(area), x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) });
  }
  const covered = (x, z, me) => { for (const Q of quads) { if (Q === me || x < Q.x0 || x > Q.x1 || z < Q.z0 || z > Q.z1) continue; let inside = true; for (let i = 0; i < 4 && inside; i++) { const j = (i + 1) % 4; inside = ((Q.X[j] - Q.X[i]) * (z - Q.Z[i]) - (Q.Z[j] - Q.Z[i]) * (x - Q.X[i])) * Q.s > 0; } if (inside) return true; } return false; };
  const pos = [], uv = [], col = [], idx = [], at = [], ends = [], bank = [];
  // how much of the road is seen at a ground height: none at the waterline, its end uneven
  const dry = (x, z, h) => smooth(WATER_Y + 0.04, WATER_Y + 0.42, h - 0.14 * vnoise(x * 0.4, z * 0.4, 33));
  let t0 = performance.now();
  for (const Q of quads) {
    if (performance.now() - t0 > 4) { await pause(); t0 = performance.now(); }
    at.push((Q.x0 + Q.x1) / 2, (Q.z0 + Q.z1) / 2);
    // a piece at the water, or standing off the ground: in squares of about 1.5 m on the ground (not on the hand's breadth
    // where the next piece lies over it: see-through twice)
    const bil = (V, s, t) => (V(Q.q[0]) * (1 - s) + V(Q.q[1]) * s) * (1 - t) + (V(Q.q[3]) * (1 - s) + V(Q.q[2]) * s) * t;
    const X_ = (i) => P[i * 3], Y_ = (i) => P[i * 3 + 1], Z_ = (i) => P[i * 3 + 2];
    let low = Infinity, lift = 0; for (let s = 0; s <= 1; s += 0.25) for (let t = 0; t <= 1; t += 0.25) { const y = bil(Y_, s, t), h = high(bil(X_, s, t), bil(Z_, s, t), y); low = Math.min(low, h); lift = Math.max(lift, y - h); }
    Q.bank = low < WATER_Y + 0.56 || lift > 0.14;
    if (Q.bank) {
      bank.push((Q.x0 + Q.x1) / 2, (Q.z0 + Q.z1) / 2); for (const t of [Q.k, Q.k2]) I[t + 1] = I[t + 2] = I[t];
      const cut = [0, 0, 0, 0], len = [0, 0, 0, 0];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, dx = Q.X[j] - Q.X[i], dz = Q.Z[j] - Q.Z[i]; len[i] = Math.hypot(dx, dz) || 1; if (covered((Q.X[i] + Q.X[j]) / 2 + (dz / len[i]) * Q.s * 0.12, (Q.Z[i] + Q.Z[j]) / 2 - (dx / len[i]) * Q.s * 0.12, Q)) cut[i] = 0.6; }
      const s0 = cut[3] / len[0], s1 = 1 - cut[1] / len[0], t0_ = cut[0] / len[1], t1 = 1 - cut[2] / len[1], ns = Math.max(2, Math.round(len[0] / 1.5)), nt = Math.max(2, Math.round(len[1] / 1.5)), base = pos.length / 3;
      for (let b = 0; b <= nt; b++) for (let a = 0; a <= ns; a++) {
        const s = s0 + (s1 - s0) * a / ns, t = t0_ + (t1 - t0_) * b / nt, x = bil(X_, s, t), z = bil(Z_, s, t), h = high(x, z, bil(Y_, s, t)); pos.push(x, h + 0.08, z);
        uv.push(bil((i) => uvA.getX(i), s, t), bil((i) => uvA.getY(i), s, t)); for (let c = 0; c < 3; c++) col.push(colA ? bil((i) => colA.getComponent(i, c), s, t) : 1); col.push(dry(x, z, h));
      }
      for (let b = 0; b < nt; b++) for (let a = 0; a < ns; a++) { const p = base + b * (ns + 1) + a, r = p + ns + 1; if (Math.max(col[p * 4 + 3], col[p * 4 + 7], col[r * 4 + 3], col[r * 4 + 7]) <= 0) continue; if (Q.s > 0) idx.push(p, r, p + 1, p + 1, r, r + 1); else idx.push(p, p + 1, r, p + 1, r + 1, r); }
    }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, o = (i + 3) % 4, a = Q.q[i], b = Q.q[j], d = Q.q[o], dx = Q.X[j] - Q.X[i], dz = Q.Z[j] - Q.Z[i], L = Math.hypot(dx, dz); if (L < 0.3) continue;
      // outward, and how the picture runs that way; the fringe has it mirrored at the edge (going on, it came to its
      // next wheel rut, a dark line along the whole road)
      const ox = (dz / L) * Q.s, oz = (-dx / L) * Q.s, ex = Q.X[o] - Q.X[i], ez = Q.Z[o] - Q.Z[i], deep = -(ex * ox + ez * oz) || 1, du = (uvA.getX(a) - uvA.getX(d)) / deep, dv = (uvA.getY(a) - uvA.getY(d)) / deep;
      // where the road leaves the tile: the land's road is led to this point (land/roads.js)
      const mx = (Q.X[i] + Q.X[j]) / 2, mz = (Q.Z[i] + Q.Z[j]) / 2;
      if (L < 9.6 && ((mx < 3 && ox < -0.7) || (mx > size - 3 && ox > 0.7) || (mz > -3 && oz > 0.7) || (mz < 3 - size && oz < -0.7)) && !covered(mx + ox * 0.12, mz + oz * 0.12, Q)) ends.push([mx, mz]);
      const m = Math.max(1, Math.round(L / long)); let last = -1;
      for (let k = 0; k <= m; k++) {
        const t = k / m, x = Q.X[i] + dx * t, z = Q.Z[i] + dz * t, y = P[a * 3 + 1] * (1 - t) + P[b * 3 + 1] * t, base = pos.length / 3;
        const w = 0.4 + 0.9 * vnoise(x * 0.55, z * 0.55, 31), u0 = uvA.getX(a) * (1 - t) + uvA.getX(b) * t, v0 = uvA.getY(a) * (1 - t) + uvA.getY(b) * t, half = 0.45 + 0.4 * hash2(Math.round(x * 10), Math.round(z * 10), 32);
        // (at its foot it lies on the ground; the road itself stands a hand above it)
        [[0, 1], [0.45, half], [1, 0]].forEach(([f, alpha]) => {
          const r = f * w, px = x + ox * r, pz = z + oz * r, g0 = high(px, pz, y), gy = g0 + 0.05; pos.push(px, Q.bank ? gy + 0.03 * (1 - f) : f === 0 ? y : f === 1 ? gy : (y + gy) / 2 + 0.01, pz); uv.push(u0 - du * r, v0 - dv * r);
          for (let c = 0; c < 3; c++) col.push(colA ? colA.getComponent(a, c) * (1 - t) + colA.getComponent(b, c) * t : 1); col.push(Q.bank ? alpha * dry(px, pz, g0) : alpha);
        });
        if (last >= 0) { const s = t - 0.5 / m; if (!covered(Q.X[i] + dx * s + ox * 0.12, Q.Z[i] + dz * s + oz * 0.12, Q)) for (const c of [0, 1]) if (Q.s > 0) idx.push(last + c, base + c, last + c + 1, base + c, base + c + 1, last + c + 1); else idx.push(last + c, last + c + 1, base + c, base + c, last + c + 1, base + c + 1); }
        last = base;
      }
    }
  }
  if (!idx.length) return null;
  const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); f.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); f.setIndex(idx);
  // the road's own material, see-through; from above only (from below, over a far edge, it was a dark sliver)
  const mat = road.material.clone(); mat.transparent = true; mat.depthWrite = false; mat.vertexColors = true; mat.side = THREE.FrontSide; mat.name = 'road_edge';
  mat.onBeforeCompile = road.material.onBeforeCompile; mat.customProgramCacheKey = road.material.customProgramCacheKey;
  const mesh = new THREE.Mesh(f, mat); mesh.name = 'road_edge'; mesh.receiveShadow = true; mesh.renderOrder = -4; mesh.raycast = () => {}; mesh.userData.at = at; mesh.userData.ends = ends; mesh.userData.bank = bank; mesh.userData.tris = idx.length / 3;
  return mesh;
}
