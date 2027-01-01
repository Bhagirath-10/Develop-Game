// The land's roads (src/land): the king's roads between the capitals (raised earth, two cart ruts), the village tracks
// and the pilgrims' paths of the plan, and the tracks to every village (spec.js), drawn as soft-edged strips of packed
// earth laid on the ground near the hero (one draw; made again as he travels), and the road network the GPS follows
// (route(): along the roads from the road nearest the hero to the road nearest the way mark, the gold line of the
// radar and the map).  No strip on a loaded built tile: the tile has its own streets.
import * as THREE from 'three';
import { WATER_Y, ROAD_HALF } from './spec.js';
import { roadLook } from '../render/terrain.js';

const COL = { kings_road: [0.34, 0.27, 0.18], village_track: [0.31, 0.25, 0.17], pilgrim_path: [0.3, 0.25, 0.17], track: [0.3, 0.24, 0.16] };
const STEP = 0.008;                       // km between the strip's cross sections

// a polygon ([km x, km y, ...] corners) cut along the lines of the ground's finest grid and its diagonals (build.js
// gridHeight; the lines of the coarser grids are among them): a list of polygons
const CELL = 1 / 64, LINES = [(q) => q[0] / CELL, (q) => q[1] / CELL, (q) => (q[0] - q[1]) / CELL];
function cutByGrid(poly) {
  let list = [poly];
  for (const f of LINES) {
    let lo = Infinity, hi = -Infinity; for (const q of poly) { const d = f(q); lo = Math.min(lo, d); hi = Math.max(hi, d); }
    for (let c = Math.floor(lo) + 1; c < hi; c++) {
      const next = [];
      for (const P of list) {
        const A = [], B = [];
        for (let i = 0; i < P.length; i++) {
          const q = P[i], r = P[(i + 1) % P.length], d = f(q) - c, e = f(r) - c;
          if (d <= 0) A.push(q); if (d >= 0) B.push(q);
          if ((d < 0 && e > 0) || (d > 0 && e < 0)) { const t = d / (d - e), m = q.map((v, k) => v + (r[k] - v) * t); A.push(m); B.push(m); }
        }
        if (A.length > 2) next.push(A); if (B.length > 2) next.push(B);
      }
      list = next;
    }
  }
  return list;
}

export class LandRoads {
  // o: { world, group, fn, spec, phone, heightKm; drawnKm: the ground as it is drawn; built: how many squares were made }
  constructor(o) {
    Object.assign(this, { world: o.world, fn: o.fn, spec: o.spec, phone: !!o.phone, heightKm: o.heightKm || null, drawnKm: o.drawnKm || null, built: o.built || (() => 0) });
    this.R = this.phone ? 0.9 : 3.2;        // km of road drawn round the hero
    // the strip is made again after `again` km; within `near` it is laid on the drawn ground corner by corner (wider than
    // `again`, or he comes to a stretch that was not: it lay under the grass)
    this.again = this.phone ? 0.25 : 0.6; this.near2 = (this.phone ? 0.45 : 0.9) ** 2;
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.98, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    this.mat.name = 'land_road'; roadLook(this.mat);
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.name = 'land_roads'; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = -5;          // (before the waters, terrain.js)
    o.group.add(this.mesh);
    // each road as cross sections every 8 m (km x, y; the height comes when drawn)
    this.lines = this.spec.roads.map((r) => {
      const P = []; const pts = r.pts;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / STEP));
        for (let k = 0; k < n; k++) P.push(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n);
      }
      P.push(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < P.length; i += 2) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); }
      return { r, P, H: null, box: [x0, y0, x1, y1] };
    });
    this.at = null; this.graph = null;
  }
  // the strips round km, made again after a way (`again`), or when the tiles or the ground change: in slices of about a
  // millisecond a frame, the old strip stays until the new one is ready.  force: all of it now (tests)
  update(km, force = false) {
    const O = this.world.origin, tk = [...this.world.tiles.keys()].join(), t = performance.now(), key = O.x + ',' + O.y;
    const far = this.at ? Math.hypot(this.at.x - km.x, this.at.y - km.y) : Infinity;
    // (ground made again near him, in a finer grid: the strip is laid on it again, at most once in a second)
    const laid = !this.job && this.builtAt !== this.built() && t - (this.laidAt || 0) > 1000;
    if (force || laid || far >= this.again || this.O !== key || this.tk !== tk) {
      const D = this.drawnAt; this.hurry = !D || Math.hypot(D.x - km.x, D.y - km.y) > this.again * 1.6;            // (he was set down elsewhere, or there is no road yet)
      this.at = { x: km.x, y: km.y }; this.O = key; this.tk = tk; this.builtAt = this.built(); this.laidAt = t;
      this.job = this.make(this.at, { x: O.x, y: O.y });
    }
    // the old strip in its place while the scene's origin moves under it
    if (this.drawnO) this.mesh.position.set((this.drawnO.x - O.x) * 1000, 0, -(this.drawnO.y - O.y) * 1000);
    if (!this.job) return;
    const end = t + (force ? Infinity : this.hurry ? 4 : 1); let now;
    do { if (this.job.next().done) { this.job = null; now = performance.now(); break; } now = performance.now(); } while (now < end);
    const S = this.slices || (this.slices = { n: 0, ms: 0, max: 0, made: 0 }); S.n++; S.ms += now - t; S.max = Math.max(S.max, now - t); if (!this.job) S.made++;
  }
  // makes the strips round km and puts them in the scene; gives way after every cross section
  * make(km, O) {
    const pos = [], col = [], idx = [];
    const R = this.R, R2 = R * R;
    for (const L of this.lines) {
      const b = L.box; if (km.x < b[0] - R || km.x > b[2] + R || km.y < b[1] - R || km.y > b[3] + R) continue;
      const hw = (ROAD_HALF[L.r.cls] || 1.5), c = COL[L.r.cls] || COL.track, kings = L.r.cls === 'kings_road';
      // across: edge (clear), shoulder, rut, middle, rut, shoulder, edge (the king's road); a track with grass between its ruts; a pilgrims' path
      const across = kings ? [[-1.25, 0], [-0.85, 0.85], [-0.45, 1], [0, 0.95], [0.45, 1], [0.85, 0.85], [1.25, 0]] : L.r.cls === 'pilgrim_path' ? [[-1.35, 0], [-0.6, 0.9], [0, 1], [0.6, 0.9], [1.35, 0]] : [[-1.35, 0], [-0.7, 0.75], [-0.42, 1], [0, 0.7], [0.42, 1], [0.7, 0.75], [1.35, 0]];
      const shade = kings ? [1, 1, 0.82, 1.08, 0.82, 1, 1] : across.length === 5 ? [1, 1, 1.05, 1, 1] : [1, 1, 0.84, 1.08, 0.84, 1, 1];
      if (!L.H) { L.H = new Float32Array(L.P.length / 2); for (let i = 0; i < L.H.length; i++) L.H[i] = NaN; }
      let prev = -1, old = null;
      for (let i = 0; i < L.P.length; i += 2) {
        const x = L.P[i], y = L.P[i + 1];
        const on = (x - km.x) ** 2 + (y - km.y) ** 2 < R2 && !this.fn.inTile(x, y) && !this.world.tileAt(x, y);
        if (!on) { prev = -1; if (!(i & 254)) yield; continue; }
        const j = i / 2;
        if (Number.isNaN(L.H[j])) { L.H[j] = this.heightKm ? this.heightKm(x, y) : this.fn.height(x, y); }
        const xa = L.P[Math.max(0, i - 2)], ya = L.P[Math.max(1, i - 1)], xb = L.P[Math.min(L.P.length - 2, i + 2)], yb = L.P[Math.min(L.P.length - 1, i + 3)];
        let tx = xb - xa, ty = yb - ya; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        const nx = -ty, ny = tx;           // left (km frame)
        // near him each corner lies on the ground as it is drawn now: a strip at the land's own height lay up to 12 cm
        // under a square drawn in a coarser grid
        const h = L.H[j] + 0.07, near = this.drawnKm && (x - km.x) ** 2 + (y - km.y) ** 2 < this.near2;
        const sees = Math.min(1, Math.max(0, (L.H[j] - WATER_Y - 0.6) / 1.4)), row = [];
        for (let a = 0; a < across.length; a++) { const w = (across[a][0] * hw) / 1000, u = x + nx * w, v = y + ny * w; row.push(u, near ? this.drawnKm(u, v) + 0.07 : h, v); }
        // (going down a bank to the water the strip fades: the ground's own trodden earth goes on, the water hides it)
        const ct = this.fn.looks ? this.fn.looks.road(x, y, c) : c;          // (the region's own earth: region_look.js)
        const put = (u, v, e, sh, al) => { pos.push((u - O.x) * 1000, e, -(v - O.y) * 1000); col.push(ct[0] * sh, ct[1] * sh, ct[2] * sh, al * (near ? Math.min(1, Math.max(0, (e - WATER_Y - 0.12) / 0.35)) : 1)); return pos.length / 3 - 1; };
        const base = pos.length / 3, n = across.length;
        for (let a = 0; a < n; a++) put(row[a * 3], row[a * 3 + 2], row[a * 3 + 1], shade[a], across[a][1] * sees);
        // between two cross sections the ground may bend (a bank, a gully, a hillside): there the strip is cut along the
        // lines of the ground's grid, so each piece lies flat on one triangle of it, neither over it nor under it
        if (prev >= 0 && near && old.near && this.bends(old.row, row)) {
          for (let a = 0; a < n - 1; a++) {
            const at = (R, k, dry) => [R[k * 3], R[k * 3 + 2], shade[k], across[k][1] * dry];
            for (const P of cutByGrid([at(old.row, a, old.sees), at(row, a, sees), at(row, a + 1, sees), at(old.row, a + 1, old.sees)])) { const f = P.map((q) => put(q[0], q[1], this.drawnKm(q[0], q[1]) + 0.07, q[2], q[3])); for (let k = 2; k < f.length; k++) idx.push(f[0], f[k - 1], f[k]); }
          }
        } else if (prev >= 0) for (let a = 0; a < n - 1; a++) { const p0 = prev + a, p1 = base + a; idx.push(p0, p1 + 1, p0 + 1, p0, p1, p1 + 1); }          // (facing up: the other way round no strip was ever seen from above)
        prev = base;
        old = { row, near, sees };
        yield;
      }
    }
    const g = new THREE.BufferGeometry(), up = new Int8Array(pos.length); for (let i = 1; i < up.length; i += 3) up[i] = 127;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); yield;
    g.setAttribute('normal', new THREE.BufferAttribute(up, 3, true));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); yield;
    g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    this.mesh.geometry.dispose(); this.mesh.geometry = g; this.mesh.visible = !!(g.index ? g.index.count : g.attributes.position && g.attributes.position.count);          // (in a town there is none: an empty draw in every picture)
     this.drawnO = O; this.drawnAt = km; this.mesh.position.set(0, 0, 0);
    this.tris = idx.length / 3;
  }
  // does the ground between two cross sections (rows of km x, height, km y) leave the straight strip?
  bends(A, B) {
    const last = A.length - 3, off = (o, q, t) => { const m = (R, k) => (R[o + k] + R[q + k]) / 2; return Math.abs(this.drawnKm(m(A, 0) * (1 - t) + m(B, 0) * t, m(A, 2) * (1 - t) + m(B, 2) * t) + 0.07 - m(A, 1) * (1 - t) - m(B, 1) * t) > 0.02; };
    for (let o = 0; o <= last; o += 3) { for (const t of [0.12, 0.3, 0.5, 0.7, 0.88]) if (off(o, o, t)) return true; if (o < last && (off(o, o + 3, 0) || off(o, o + 3, 0.5) || off(o, o + 3, 1))) return true; }
    return false;
  }
  // a built tile came in: its edges' heights are new
  tilesChanged() { for (const L of this.lines) L.H = null; this.job = null; this.at = null; }

  // ---------------------------------------------------------------- the road network for the GPS
  buildGraph() {
    const nodes = [], adj = [], key = new Map(), onRoads = [];
    const cellOf = (x, y) => KEY(Math.floor(x / 0.04), Math.floor(y / 0.04));
    const nodeAt = (x, y) => {
      const cx = Math.floor(x / 0.04), cy = Math.floor(y / 0.04);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of key.get(KEY(cx + i, cy + j)) || []) if (Math.hypot(nodes[n][0] - x, nodes[n][1] - y) < 0.035) return n;
      const n = nodes.length; nodes.push([x, y]); adj.push([]); onRoads.push(new Set()); const k = cellOf(x, y); let l = key.get(k); if (!l) key.set(k, (l = [])); l.push(n); return n;
    };
    this.lines.forEach((L, li) => {
      const P = L.P, every = 12, f = L.r.cls === 'kings_road' ? 0.85 : L.r.cls === 'track' ? 1.15 : 1;
      let prev = -1, acc = 0, px = P[0], py = P[1];
      for (let i = 0; i < P.length; i += 2) {
        if (i) acc += Math.hypot(P[i] - px, P[i + 1] - py); px = P[i]; py = P[i + 1];
        if (i !== 0 && i !== P.length - 2 && (i / 2) % every) continue;
        const n = nodeAt(P[i], P[i + 1]); onRoads[n].add(li);
        if (prev >= 0 && prev !== n) { adj[prev].push([n, acc * f]); adj[n].push([prev, acc * f]); }
        prev = n; acc = 0;
      }
    });
    const coarse = new Map();
    nodes.forEach((p, n) => { const k = KEY(Math.floor(p[0] / 0.25), Math.floor(p[1] / 0.25)); let l = coarse.get(k); if (!l) coarse.set(k, (l = [])); l.push(n); });
    this.graph = { nodes, adj, key, coarse };
    // a road that ends near another road (the plan's roads meet at a place, not always at one point): joined
    this.lines.forEach((L, li) => { for (const end of [[L.P[0], L.P[1]], [L.P[L.P.length - 2], L.P[L.P.length - 1]]]) {
      const n = nodeAt(end[0], end[1]); let best = -1, bd = 1.0;
      for (const [k, d] of this.nodesNear(end[0], end[1], 1.0)) { if (k === n || adj[n].some(([m]) => m === k)) continue; if (d < bd && !onRoads[k].has(li)) { bd = d; best = k; } }
      if (best >= 0) { adj[n].push([best, bd * 1.3]); adj[best].push([n, bd * 1.3]); }
    } });
  }
  nearestNode(x, y, max = 2.5) {
    const G = this.graph; let best = -1, bd = max;
    const cx = Math.floor(x / 0.04), cy = Math.floor(y / 0.04), r = Math.ceil(max / 0.04);
    // a ring search outward (near points first)
    for (let ring = 0; ring <= r; ring++) {
      for (let i = -ring; i <= ring; i++) for (const j of ring === 0 ? [0] : (Math.abs(i) === ring ? range(-ring, ring) : [-ring, ring])) {
        for (const n of G.key.get(KEY(cx + i, cy + j)) || []) { const d = Math.hypot(G.nodes[n][0] - x, G.nodes[n][1] - y); if (d < bd) { bd = d; best = n; } }
      }
      if (best >= 0 && bd < (ring - 1) * 0.04) break;
    }
    return best;
  }
  // the road nodes within r km of a point, with their distance
  nodesNear(x, y, r) {
    const G = this.graph, out = [], cx = Math.floor(x / 0.25), cy = Math.floor(y / 0.25), n = Math.ceil(r / 0.25);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const k of G.coarse.get(KEY(cx + i, cy + j)) || []) { const d = Math.hypot(G.nodes[k][0] - x, G.nodes[k][1] - y); if (d < r) out.push([k, d]); }
    return out;
  }
  // a route along the roads (km points from `a` to `b`), or null when a road would not help.  Off the road at either
  // end counts more than on it (the cross-country legs at 1.6x), so it takes the road that serves both ends best.
  route(a, b) {
    const straight = Math.hypot(b.x - a.x, b.y - a.y);
    if (straight < 0.45) return null;
    // the same way mark and the hero still on the last route: that route from where he is (no new search)
    const last = this.last;
    if (last && Math.hypot(last.b.x - b.x, last.b.y - b.y) < 0.01) {
      let bi = -1, bd = 0.15;
      for (let i = 0; i < last.path.length; i++) { const d = Math.hypot(last.path[i].x - a.x, last.path[i].y - a.y); if (d < bd) { bd = d; bi = i; } }
      if (bi >= 0) return [{ x: a.x, y: a.y }, ...last.path.slice(bi + 1)];
    }
    const r = this.search(a, b, straight);
    this.last = r ? { b: { x: b.x, y: b.y }, path: r.slice(1) } : null;
    return r;
  }
  search(a, b, straight) {
    if (!this.graph) this.buildGraph();
    const G = this.graph, OFF = 1.6;
    let starts = this.nodesNear(a.x, a.y, 1.5), ends = this.nodesNear(b.x, b.y, 1.5);
    if (!starts.length) { const s = this.nearestNode(a.x, a.y, 3); if (s >= 0) starts = [[s, Math.hypot(G.nodes[s][0] - a.x, G.nodes[s][1] - a.y)]]; }
    if (!ends.length) { const t = this.nearestNode(b.x, b.y, 3); if (t >= 0) ends = [[t, Math.hypot(G.nodes[t][0] - b.x, G.nodes[t][1] - b.y)]]; }
    if (!starts.length || !ends.length) return null;
    const N = G.nodes.length, dist = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1);
    const heap = [];
    const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    for (const [k, d] of starts) if (d * OFF < dist[k]) { dist[k] = d * OFF; push([d * OFF, k]); }
    const endCost = new Map(ends.map(([k, d]) => [k, d * OFF]));
    let best = -1, bestC = Infinity;
    while (heap.length) {
      const [d, n] = pop(); if (d > dist[n]) continue; if (d >= bestC) break;
      const ec = endCost.get(n); if (ec !== undefined && d + ec < bestC) { bestC = d + ec; best = n; }
      for (const [m, w] of G.adj[n]) if (d + w < dist[m]) { dist[m] = d + w; from[m] = n; push([d + w, m]); }
    }
    if (best < 0 || bestC > straight * OFF * 0.98 || bestC > straight * 3.2 + 1) return null;      // the roads do not help
    const path = []; for (let n = best; n >= 0; n = from[n]) path.push({ x: G.nodes[n][0], y: G.nodes[n][1] });
    path.reverse();
    return [{ x: a.x, y: a.y }, ...path, { x: b.x, y: b.y }];
  }
}
const KEY = (i, j) => (i + 20000) * 40000 + (j + 20000);
const range = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push(i); return o; };
