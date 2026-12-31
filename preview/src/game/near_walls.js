import { roomAt } from './indoor.js';
// The walls (the tiles' colliders) that come within `reach` metres of a scene point.  A house at the edge of a map piece
// may stand over the edge, or on the next piece: the walls of every piece whose box comes near enough count (doc 21 A16).
import { Box3 } from 'three';
export function collidersNear(world, p, reach, out = []) {
  out.length = 0; { const R = roomAt(p); if (R) { out.push(...R.walls); return out; } }          // (in a room of the town, town_doors.js: its walls and no others)
  if (!world.tiles) return out;
  for (const e of world.tiles.values()) {
    for (const c of [e.collider, e.walls2]) {          // (walls2: the towers, boards and stands of the town's districts, town_districts.js)
      if (!c) continue; const g = c.geometry; if (!g.boundingBox) { if (g.boundsTree) g.boundingBox = g.boundsTree.getBoundingBox(new Box3()); else g.computeBoundingBox(); }          // (its tree knows how big it is: 200,000 corners looked at in one frame, 70 ms)
      const b = g.boundingBox, o = e.group.position, x = p.x - o.x, z = p.z - o.z;
      if (x > b.min.x - reach && x < b.max.x + reach && z > b.min.z - reach && z < b.max.z + reach) out.push(c);
    }
  }
  return out;
}
