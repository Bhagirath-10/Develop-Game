// What a ridden horse or a driven chariot runs into besides the tile walls (mount.js drive): the tree trunks of the
// tile (and the dressed place's big trees, huts, wells), the solid village props (carts, stalls, troughs, wells,
// straw heaps, racks; place.life) and the school's rope fences (a horse without stirrups is not jumped over them).
// The horse is about 0.9 m across with the rider's legs, the chariot 1.9 m over its wheels: points along the body are
// tested with that half width.  And the follow camera is kept out of the tree crowns (crownLimit, main.js camera).
// One grid of circles per tile (8 m cells), made the first time it is asked for: cheap lookups every frame.
import { roomAt, bumpRoom, stepRoom, roomSolids } from '../indoor.js';          // (one of the twelve rooms of the town: town_doors.js)
import * as THREE from 'three';

const CELL = 8;
const TREE_MODELS = [[13.8, 7.7], [12.5, 7.2], [10.4, 5.0], [9.9, 4.8], [12.5, 6.3], [10.8, 5.3], [7.3, 3.7], [3.2, 2.4]];   // height, crown radius at scale 1 (world.js)
// solid props and their radius (m) for a horse; small pots, mats and lines are stepped over
export const PROP_R = {
  well: 1.4, shrine: 1.5, tree_platform: 2.2, cart_solid: 1.5, cart_spoked: 1.5, stall_pottery: 1.7, stall_cloth: 1.7, stall_vegetables: 1.7,
  stall_metalware: 1.7, straw_heap: 1.6, fodder_trough: 0.9, water_trough: 0.9, chicken_coop: 0.9, charpai: 0.9, hitching_rail: 1.0,
  fence_wattle: 1.2, fence_rail: 1.2, archery_target: 0.7, weapon_rack: 0.7, firewood_stack: 0.8, dung_wall: 1.0, sacks: 0.6,
  basket_stack: 0.5, storage_jar: 0.45, pot_stack: 0.45, grindstone: 0.5, tether_post: 0.25, hearth: 0.6, stool: 0.3,
};

function gridOf(e) {
  if (e._mgrid && e._mgridN === lenOf(e)) return e._mgrid;
  const cells = new Map(); const crowns = new Map();
  const put = (map, x, y, r, item) => {
    for (let cy = Math.floor((y - r) / CELL); cy <= Math.floor((y + r) / CELL); cy++) for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) {
      const k = cx * 4096 + cy; let a = map.get(k); if (!a) map.set(k, (a = [])); a.push(item);
    }
  };
  const P = e.place || {};
  for (const t of P.trees || []) {
    const m = TREE_MODELS[Math.min(t.model ?? 0, 7)], s = 0.62 * (t.size || 1);
    put(cells, t.pos[0], t.pos[1], 0.6, { x: t.pos[0], y: t.pos[1], r: 0.3 + 0.25 * (t.size || 1), kind: 'tree' });
    if ((t.model ?? 0) !== 7) {
      const h = m[0] * s, cr = m[1] * s * 0.8;
      put(crowns, t.pos[0], t.pos[1], cr, { x: t.pos[0], y: t.pos[1], z: (t.z ?? 0) + h * 0.68, rh: cr, rv: h * 0.28 });
    }
  }
  for (const s of P.dressSolids || []) put(cells, s.x, s.y, s.r + 0.3, s.kind === 'solid' ? s : { x: s.x, y: s.y, r: s.r, kind: 'solid' });          // (0.3: a man beside it over the cell's edge)
  for (const d of P.dressTrees || []) put(crowns, d.x, d.y, d.r, { x: d.x, y: d.y, z: 4 + d.r * 0.5, rh: d.r * 0.9, rv: 2.6 + d.r * 0.25, ground: true });
  for (const l of P.life || []) {
    if (l.type !== 'prop') continue; const r = PROP_R[l.id]; if (!r) continue;
    put(cells, l.pos[0], l.pos[1], r, { x: l.pos[0], y: l.pos[1], r, kind: 'prop', id: l.id, rot: l.rot || 0 });
  }
  e._mgrid = { cells, crowns }; e._mgridN = lenOf(e);
  return e._mgrid;
}
// trees and props are added to a tile after it loads (the school's dressing, the townsfolk's spots): made again then
// (and the stalls and posts of a story place, which come and go with it: scene_places.js)
const lenOf = (e) => ((e.place && e.place.trees) || []).length * 7 + ((e.place && e.place.life) || []).length + ((e.place && e.place.dressSolids) || []).length * 10007;

// a circle of radius `pad` at the scene point p hits a trunk, a solid or a prop: its kind, else null
export function solidAt(world, p, pad) {
  const R = roomAt(p); if (R) return bumpRoom(R, p, pad);
  const km = world.toWorldKm(p); const e = world.tileAt(km.x, km.y); if (!e) return world.land ? world.land.treeAt(p, pad) : null;       // off the tiles: the trunks of the land (src/land)
  const lx = p.x - e.group.position.x, ly = -(p.z - e.group.position.z);
  const g = gridOf(e); const a = g.cells.get(Math.floor(lx / CELL) * 4096 + Math.floor(ly / CELL)); if (!a) return null;
  for (const s of a) { const r = s.r + pad; if ((s.x - lx) ** 2 + (s.y - ly) ** 2 < r * r) return s.kind; }
  return null;
}

// does anything of the street stand or lie within r of the scene point p: a trunk, a stall, but a mat, a bed of pots or a basket too
// (ridden over they are no wall; a team that is brought and stands does not stand in them)
export function thingAt(world, p, r) {
  if (solidAt(world, p, r)) return true; if (roomAt(p)) return false;
  const km = world.toWorldKm(p), e = world.tileAt(km.x, km.y); if (!e || !e.place) return false; const lx = p.x - e.group.position.x, ly = -(p.z - e.group.position.z), k = r + 0.35;
  for (const l of e.place.life || []) if (l.type === 'prop' && (l.pos[0] - lx) ** 2 + (l.pos[1] - ly) ** 2 < k * k) return true;
  return false;
}

// the trunks, solids and props of the cell round the scene point p (tile coordinates: x east, y north), and p in them
export function solidsRound(world, p) {
  const R = roomAt(p); if (R) return roomSolids(R, p);
  const km = world.toWorldKm(p); const e = world.tileAt(km.x, km.y); if (!e) return null;
  const lx = p.x - e.group.position.x, ly = -(p.z - e.group.position.z);
  const a = gridOf(e).cells.get(Math.floor(lx / CELL) * 4096 + Math.floor(ly / CELL)); return a ? { list: a, lx, ly } : null;
}
// the trunk, solid or prop a person at the scene point p stands in (trunks and solids widened by pad, props by
// propPad: their radius in the list is a horse's): { x, z (scene), r, kind } or null
export function solidHit(world, p, pad = 0, propPad = -0.45) {
  const R = roomAt(p); if (R) { const q = roomSolids(R, p); for (const s of q.list) { const r = s.r + pad; if ((s.x - q.lx) ** 2 + (s.y - q.ly) ** 2 < r * r) { const c = Math.cos(R.turn), n = Math.sin(R.turn), a = s.x - q.lx, b = q.ly - s.y; return { x: p.x + a * c + b * n, z: p.z + b * c - a * n, r, kind: 'solid' }; } } return null; }
  const km = world.toWorldKm(p); const e = world.tileAt(km.x, km.y); if (!e) return null;
  const ox = e.group.position.x, oz = e.group.position.z; const lx = p.x - ox, ly = -(p.z - oz);
  const g = gridOf(e); const a = g.cells.get(Math.floor(lx / CELL) * 4096 + Math.floor(ly / CELL)); if (!a) return null;
  for (const s of a) { const r = s.r + (s.kind === 'prop' ? propPad : pad); if (r > 0 && (s.x - lx) ** 2 + (s.y - ly) ** 2 < r * r) return { x: ox + s.x, z: oz - s.y, r, kind: s.kind }; }
  return null;
}

// a step of a man on foot from `from` to p into a trunk, a post, a hut or a cart.  Already in one (put there, pushed, or a set that
// came in round him): the steps out of it are free, and where several stand into each other every step is, else he could not leave
export function bumpSolid(world, treeAt, p, from) {
  const R = roomAt(p); if (R) return stepRoom(R, p, from);
  const t = solidHit(world, p, 0, -0.45), hit = t ? t.kind : treeAt(p);          // (treeAt: off the grid's cells nothing; kept for the school's own solids)
  if (!hit || (t && (t.x - p.x) ** 2 + (t.z - p.z) ** 2 >= (t.x - from.x) ** 2 + (t.z - from.z) ** 2)) return null;
  const f = solidHit(world, from, 0, -0.45); return (f ? !t || f.x !== t.x || f.z !== t.z : !t && treeAt(from)) ? null : hit;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
// the body of a mount moving `step` metres along fwd from x.pos: blocked by a trunk, a prop or a fence?  (null: free)
// Each point is only tested where it is going, and a point already touching (a turn on the spot beside a tree) does
// not hold the horse there: he can always ride away.
export function mountBlocked(h, x, fwd, step, isHorse, len) {
  const w = h.world, half = isHorse ? 0.42 : 0.92;
  const pts = isHorse ? [[len + 0.3, 0.3], [len * 0.45, half], [-0.6, half]] : [[len + 0.3, 0.85], [len * 0.55, half], [0, half]];
  for (const [s, pad] of pts) {
    _a.copy(x.pos).addScaledVector(fwd, s); _b.copy(_a).addScaledVector(fwd, step + 0.05);
    const hit = solidAt(w, _b, pad); if (!hit) continue;
    if (s < len && solidAt(w, _a, pad)) continue;            // already touching: not held
    return hit;
  }
  // the school's rope fences (moves.js): the horse's front crossing one
  if (h.moves && h.moves.fenceAhead) { const f = h.moves.fenceAhead(x.pos, fwd, len + step + 0.2, x.pos.y); if (f) return 'fence'; }
  return null;
}

// turning on the spot or in a bend from yaw0 to yaw1: does a part of the body that was clear swing into a wall, a trunk
// or a prop?  (a chariot and its team are 4 m long: they went through house walls as they turned; people are pushed
// aside, keepout.js)
const _d = new THREE.Vector3();
export function turnBlocked(h, x, yaw0, yaw1, isHorse, len) {
  const w = h.world, half = isHorse ? 0.42 : 0.92;
  const pts = isHorse ? [[len, 0, 0.3], [-0.9, 0, 0.3]] : [[len, 0, 0.7], [len * 0.6, half, 0.2], [len * 0.6, -half, 0.2], [-0.5, half, 0.15], [-0.5, -half, 0.15]];
  const at = (out, yaw, s, side) => out.set(x.pos.x + Math.sin(yaw) * s + Math.cos(yaw) * side, x.pos.y, x.pos.z + Math.cos(yaw) * s - Math.sin(yaw) * side);
  // from the middle of the body out to the part: a wall between
  const wall = (yaw, s, side, pad) => { at(_d, yaw, s, side).sub(x.pos).setY(0); const L = _d.length(); return !!h.wallAhead(x.pos, _d.divideScalar(L), Math.max(0, L + pad - 0.3)); };
  for (const [s, side, pad] of pts) {
    if (solidAt(w, at(_b, yaw1, s, side), pad) && !solidAt(w, at(_a, yaw0, s, side), pad)) return true;
    if (wall(yaw1, s, side, pad) && !wall(yaw0, s, side, pad)) return true;
  }
  return false;
}

// the crowns of the built tile round a scene point (render/sightcut.js leafCut): { x, y, z (scene), rh, rv, X, Z (map, m) }
export function crownsNear(world, p, out = []) {
  const km = world.toWorldKm(p), e = world.tileAt(km.x, km.y); if (!e) return out;
  const g = gridOf(e), o = e.group.position, lx = p.x - o.x, ly = -(p.z - o.z), seen = new Set(), n = Math.ceil(12 / CELL);
  for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) for (const c of g.crowns.get((Math.floor(lx / CELL) + dx) * 4096 + Math.floor(ly / CELL) + dy) || []) {
    if (seen.has(c)) continue; seen.add(c); out.push({ x: o.x + c.x, y: o.y + c.z, z: o.z - c.y, rh: c.rh, rv: c.rv, X: e.tile.x * 1000 + c.x, Z: e.tile.y * 1000 + c.y });
  }
  return out;
}

// the farthest the camera may hang behind the pivot along `back` (unit) without sitting in a tree crown: d, or less
const _c = new THREE.Vector3();
export function crownLimit(world, pivot, back, d) {
  const km = world.toWorldKm(pivot); const e = world.tileAt(km.x, km.y); if (!e) return d;
  const g = gridOf(e); const ox = e.group.position.x, oz = e.group.position.z, oy = e.group.position.y;
  // the crowns round the far end of the camera's line
  _c.copy(pivot).addScaledVector(back, d);
  const seen = new Set(); let best = d;
  for (const p of [pivot, _c]) {
    const lx = p.x - ox, ly = -(p.z - oz);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const a = g.crowns.get((Math.floor(lx / CELL) + dx) * 4096 + Math.floor(ly / CELL) + dy); if (!a) continue;
      for (const c of a) {
        if (seen.has(c)) continue; seen.add(c);
        // the ray pivot + back * t against the crown (an ellipsoid), in units where it is a sphere of radius 1
        const cx = ox + c.x, cz = oz - c.y, cy = oy + c.z;
        const px = (pivot.x - cx) / c.rh, py = (pivot.y - cy) / c.rv, pz = (pivot.z - cz) / c.rh;
        const vx = back.x / c.rh, vy = back.y / c.rv, vz = back.z / c.rh;
        const A = vx * vx + vy * vy + vz * vz, B = 2 * (px * vx + py * vy + pz * vz), Cc = px * px + py * py + pz * pz - 1;
        if (Cc < 0) continue;                                   // the head is in the crown already: nothing to gain
        const disc = B * B - 4 * A * Cc; if (disc < 0) continue;
        const t = (-B - Math.sqrt(disc)) / (2 * A);
        if (t > 0 && t < best) best = t;
      }
    }
  }
  return best < d ? Math.max(0.6, best - 0.3) : d;
}
