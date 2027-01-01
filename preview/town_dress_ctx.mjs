// shared context for the generator and checks (world metres)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = process.env.PV || path.dirname(fileURLToPath(import.meta.url)), rd = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/world', f), 'utf8'));
export async function context(plain = true) {
  const { code, realTiles, worldOf, clearGround } = await import(pathToFileURL(path.join(HERE, 'doc21_world.mjs'))), { makeSpec } = await import(pathToFileURL(path.join(HERE, 'src/land/spec.js')));
  const M = await code(), T = M.THREE, IDS = ['t_08_09', 't_09_09', 't_08_08', 't_09_08'], tiles = await realTiles(M, IDS, false, plain); if (!tiles) return null; const w = worldOf(M, tiles), spec = makeSpec(rd('regions.json'), rd('locations.json')); clearGround(M, w, spec);
  const ray = new T.Raycaster(); ray.firstHitOnly = true; const o = new T.Vector3(), d = new T.Vector3(), cols = tiles.map((e) => e.collider).filter(Boolean); for (const c of cols) c.geometry.computeBoundingBox();
  const X = (x) => x - 8000, Z = (y) => -(y - 9000);
  const R = (x, y, z, dx, dy, dz, far = 60) => { ray.set(o.set(X(x), z, Z(y)), d.set(dx, dz, -dy).normalize()); ray.far = far; let best = Infinity; for (const c of cols) { const b = c.geometry.boundingBox, p = c.parent.position; if (X(x) < p.x + b.min.x - far || X(x) > p.x + b.max.x + far || Z(y) < p.z + b.min.z - far || Z(y) > p.z + b.max.z + far) continue; const h = ray.intersectObject(c, false)[0]; if (h && h.distance < best) best = h.distance; } return best; };
  const v = new T.Vector3(), g = (x, y) => w.heightAt(v.set(X(x), 0, Z(y)), false) ?? 4;
  const top = (x, y, from = 400) => { const h = R(x, y, from, 0, 0, -1, from + 50); return h < Infinity ? from - h : -Infinity; };          // (the highest wall or roof under `from`)
  const spots = []; for (const p of spec.pois) spots.push([p.x * 1000, p.y * 1000, p.clear || 0, p.id || p.name || 'poi']); for (const q of spec.spots) spots.push([q[0] * 1000, q[1] * 1000, +q[4] || 0, String(q[3] || 'spot')]);
  // the things of the street and its trees
  const props = [], trees = []; for (const e of tiles) { const ox = e.tile.x * 1000, oy = e.tile.y * 1000; (e.place.life || []).forEach((l, i) => props.push({ e, i, id: l.id, type: l.type, zone: l.zone, set: l.set, rot: l.rot || 0, x: ox + l.pos[0], y: oy + l.pos[1], r: M.PROP_R[l.id] || (l.type === 'animal' ? 0.6 : 0.4) })); for (const t of e.place.trees || []) trees.push([ox + t.pos[0], oy + t.pos[1], 0.3 + 0.25 * (t.size || 1), t.size]); for (const s of e.place.dressSolids || []) trees.push([ox + s.x, oy + s.y, s.r]); }
  return { M, T, w, tiles, spec, R, g, top, spots, props, trees, HERE };
}
// the doors of the houses: upright boards of timber, a man high, at the foot of a wall
export function doorsOf(c) {
  const out = [], T = c.T; for (const e of c.tiles) e.st.traverse((o) => {
    if (!o.isMesh || o.material.name !== 'timber') return; const p = o.geometry.attributes.position, I = o.geometry.index.array, a = new T.Vector3(), b = new T.Vector3(), q = new T.Vector3(), n = new T.Vector3(), t = new T.Triangle(a, b, q), seen = new Set();
    for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(p, I[i]); b.fromBufferAttribute(p, I[i + 1]); q.fromBufferAttribute(p, I[i + 2]); const y0 = Math.min(a.y, b.y, q.y), y1 = Math.max(a.y, b.y, q.y), h = y1 - y0; if (h < 1.5 || h > 2.9) continue; t.getNormal(n); if (Math.abs(n.y) > 0.2) continue; const w = Math.max(Math.hypot(a.x - b.x, a.z - b.z), Math.hypot(a.x - q.x, a.z - q.z), Math.hypot(q.x - b.x, q.z - b.z)); if (w < 0.75 || w > 3.2) continue;
      const x = e.tile.x * 1000 + (Math.min(a.x, b.x, q.x) + Math.max(a.x, b.x, q.x)) / 2, y = e.tile.y * 1000 - (Math.min(a.z, b.z, q.z) + Math.max(a.z, b.z, q.z)) / 2; if (y0 - c.g(x, y) > 0.9) continue; const k = Math.round(x) + ',' + Math.round(y); if (seen.has(k)) continue; seen.add(k); out.push([x, y, w, n.x, -n.z]); }
  }); return out;
}
