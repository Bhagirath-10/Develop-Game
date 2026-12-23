// TEST ONLY: the way of the test's own player for a chariot in narrow ground (autopilot_walk.js).  The plan for a man on
// foot leads a team into gaps made for people, and straight at the place itself; a player drives by the street and is
// there as soon as he is inside the mark.  Felt in 1.5 m steps with the hero's own wall and trunk tests, a team wide;
// tight ground costs more, so he takes the street.
import * as THREE from 'three';
import { solidAt } from './player/mountcollide.js';

const CELL = 1.5, HALF = 1.05, ROOMY = 2.4, FAR = 140, MOST = 14000;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// from a to within `reach` m of b (frame 0): the corners without a, or null
export function carWay(g, a, b, reach) {
  if (Math.hypot(a.x - b.x, a.z - b.z) > FAR) return null; const W = g.sys.ways, hc = g.c.heroControls;
  const at = (x, z) => g.onGround(V(x, 0, z)), ring = (s, r) => { for (let k = 0; k < 8; k++) if (g.c.wallAhead(s, V(Math.sin(k * Math.PI / 4), 0, Math.cos(k * Math.PI / 4)), r)) return true; return false; };
  // 0: no room for a team, 1: roomy, 3: tight
  const room = (p) => { const s = g.sceneOf(p); if (hc && hc.moves && hc.moves.waterDepth(s) > 0.8) return 0; if (solidAt(g.world, s, HALF) || ring(s, HALF)) return 0; return solidAt(g.world, s, ROOMY) || ring(s, ROOMY) ? 3 : 1; };
  const cells = new Map(), key = (i, j) => i * 4096 + j, cell = (i, j) => { const k = key(i, j); let c = cells.get(k); if (!c) { const p = at(a.x + i * CELL, a.z + j * CELL); c = { i, j, p, room: i || j ? room(p) : 1, cost: 1e9, from: null, shut: false }; cells.set(k, c); } return c; };
  const left = (p) => Math.max(0, Math.hypot(p.x - b.x, p.z - b.z) - reach + 0.5), open = [cell(0, 0)]; open[0].cost = 0; open[0].f = left(a); let end = null;
  for (let n = 0; open.length && n < MOST; n++) {
    let m = 0; for (let k = 1; k < open.length; k++) if (open[k].f < open[m].f) m = k; const c = open[m]; open[m] = open[open.length - 1]; open.pop(); if (c.shut) continue; c.shut = true;
    if (left(c.p) <= 0) { end = c; break; }
    for (const [x, y] of DIRS) { const d = cell(c.i + x, c.j + y); if (d.shut || !d.room) continue; const cost = c.cost + Math.hypot(x, y) * CELL * d.room; if (cost >= d.cost || !W.clear(c.p, d.p, 0.3, true)) continue; d.cost = cost; d.from = c; d.f = cost + left(d.p); open.push(d); }
  }
  if (!end) return null; const pts = []; for (let c = end; c; c = c.from) pts.push(c); pts.reverse();
  // fewer corners, where the straight line has the same room
  const same = (p, q) => { const n = Math.ceil(Math.hypot(q.p.x - p.p.x, q.p.z - p.p.z)); for (let k = 1; k < n; k++) { const r = room(at(p.p.x + (q.p.x - p.p.x) * k / n, p.p.z + (q.p.z - p.p.z) * k / n)); if (!r || r > Math.max(p.room, q.room)) return false; } return W.clear(p.p, q.p, 0.8, true); };
  const out = []; let i = 0; while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 20); while (j > i + 1 && !same(pts[i], pts[j])) j--; out.push({ x: pts[j].p.x, z: pts[j].p.z }); i = j; } return out;
}
