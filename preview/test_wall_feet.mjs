// No wall of masonry hangs over the ground: under each foot of the town walls, the palace's walls and the houses of the real
// tiles stands ground, a floor or a plinth (the palace's enclosure wall stood over the edge of its platform, 550 m of it 1.8 m
// over the ground: render/doorways.js).  Single corners up to 3 m are not faults: the measure meets a corner from beside.
//   node preview/test_wall_feet.mjs        (no browser; the tiles must be at hand)
import { code, worldOf, realTiles } from './doc21_world.mjs';
import { nearPart, housesOn } from './src/land/open_ground.js';

const M = await code(), T = M.THREE, all = await realTiles(M, ['t_08_09', 't_09_09', 't_08_10', 't_09_10']);
if (!all) { console.log("skipped: the town's real tiles are not at hand"); process.exit(0); }
const w = worldOf(M, all), tiles = all.filter((e) => e.collider), rows = [], NOT = ['river', 'water', 'moat', 'road', 'yard', 'crop'], LIGHT = /timber|thatch|tile|cloth|gold/; let looked = 0;
const solid = tiles.map((e) => { const c = w.tiles.get(e.tile.id).collider; c.updateWorldMatrix(true, false); const m = new T.Mesh(c.geometry, new T.MeshBasicMaterial({ side: 2 })); m.matrixAutoUpdate = false; m.matrixWorld.copy(c.matrixWorld); return m; });
const V = (x, y, z) => new T.Vector3(x, y, z), first = (o, d, far) => { const R = new T.Raycaster(o, d, 0, far); let y = null; for (const m of solid) { const h = R.intersectObject(m, false)[0]; if (h && (y === null || h.distance < y)) y = h.distance; } return y; }, DOWN = V(0, -1, 0);
for (const e of tiles) {
  const g = e.collider.geometry, ms = e.collider.userData.meshes, names = []; e.st.traverse((o) => { if (o.isMesh && !NOT.includes(o.material.name)) names.push(o.material.name); });
  const C = [[500, 500, 900]], part = await nearPart(g.attributes.position.array, g.index.array, ms.map((m) => m.at), ms.map((m) => m.flat), C, async () => {}), H = housesOn(part, C), p = part.P, ix = part.I, at = w.tiles.get(e.tile.id).collider.matrixWorld;
  const stuff = (t) => { let k = 0; while (k + 1 < part.meshes.length && part.meshes[k + 1] <= ix[t]) k++; return names[k]; };
  for (const b of [...H.longs, ...H.houses.filter((h) => h.walls && h.r).map((h) => h.b[0])]) {
    if (LIGHT.test(stuff(b.t[0]))) continue; looked++; const feet = new Map();       // the lowest point of the body in each square metre, and which way its wall looks
    for (const t of b.t) {
      const a = [0, 1, 2].map((q) => { const i = ix[t + q] * 3; return V(p[i], p[i + 1], p[i + 2]); }), n = a[1].clone().sub(a[0]).cross(a[2].clone().sub(a[0])), l = n.length(); if (l < 1e-6 || Math.abs(n.y) > 0.3 * l) continue; n.divideScalar(l);
      for (let q = 0; q < 3; q++) { const u = a[q], v = a[(q + 1) % 3], N = Math.max(1, Math.ceil(Math.hypot(u.x - v.x, u.z - v.z) * 2)); for (let i = 0; i <= N; i++) { const s = u.clone().lerp(v, i / N), key = Math.floor(s.x) + ',' + Math.floor(s.z), c = feet.get(key); if (!c || s.y < c.s.y) feet.set(key, { s, n }); } }
    }
    let m = 0, worst = 0, where = null; for (const { s, n } of feet.values()) {
      const o = s.applyMatrix4(at), ground = w.heightAt(o, false); if (ground === null) continue; const side = (k, y) => V(o.x + n.x * k, y, o.z + n.z * k), under = [0.15, -0.15].map((k) => first(side(k, o.y - 0.06), DOWN, 30)).filter((d) => d !== null), gap = Math.min(o.y - ground, ...under.map((d) => d + 0.06)); if (gap <= 0.3) continue;
      if ([0.12, 0.3, -0.12, -0.3].some((k) => first(side(k, o.y + 0.17), DOWN, 0.35) !== null)) continue;          // (a floor or a porch at its foot)
      if (![0.25, 0.6].some((f) => [1, -1].every((k) => first(side(k, o.y - gap * f), V(-n.x * k, 0, -n.z * k).normalize(), 2) === null))) continue;          // (closed below by a plinth)
      m++; if (gap > worst) { worst = gap; where = [Math.round(o.x), Math.round(-o.z)]; }
    }
    if (m > 3) rows.push([e.tile.id, stuff(b.t[0]), `${(b.x1 - b.x0).toFixed(0)}x${(b.y1 - b.y0).toFixed(0)} m`, 'hangs over', m, 'm', +worst.toFixed(2), where]);
  }
}
console.log(`${rows.length ? 'FAIL' : 'PASS'} ${looked} walls and houses looked at, ${rows.length} hang ${JSON.stringify(rows.slice(0, 12))}`); console.log(rows.length ? `FAILED ${rows.length}` : 'PASSED'); process.exit(rows.length ? 1 : 0);
