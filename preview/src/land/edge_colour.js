// The colour of a built tile's ground along its four edges, as it is DRAWN: photo layers over each other, each with its
// own cover (pipeline/tile_export.py export_terrain), not the _ground.bin grid: that counts the grass as a closed
// cover, while half of its picture is see-through, so the land beside a tile was green where the tile was brown, in a
// straight line along the whole edge.  The land takes these colours at the edge and fades into its own over 130 m
// (height.js toTiles).
import { BED, bedAt } from './spec.js';
import { RQ } from '../render/quality.js';

const SEEN = { ground_grass: 0.51 };                 // how much of a layer's picture is not see-through (the mean of its alpha)
const PHOTO = 0.94;                                  // what the land's own sand photo leaves of a colour (terrain.js landMaterial)

// The phone draws straight to the screen: there the see-through layers are mixed in the screen's own values, not in light, and dark leaves over
// pale earth come out darker than the mean of the two; the leaves themselves count darker too (measured on the ferry hamlet's
// edge, 25 Dec: the tile 15 to 26 % darker than the land beside it where grass grows, equal on the bare sand).  The other tiers mix in light.
const SCREEN = 2.2, LEAVES = 1.2;

// group: the tile's group (world.js loadTile: its layers in 'ground_layers').  { S, N, W, E: Float32Array(101 * 3) } or null
export function layerEdges(group, size = 1000, n = 101, phone = RQ.phone) {
  const root = group.getObjectByName('ground_layers'); if (!root) return null;
  const layers = []; root.traverse((o) => { if (o.isMesh && !o.userData.chunk && o.geometry.attributes.color && o.material.userData.texture_mean) layers.push(o); });
  if (!layers.length) return null;
  const pw = phone ? SCREEN : 1, own = (seen) => (phone && seen < 1 ? LEAVES : PHOTO);          // (out: in the values they are mixed in)
  const out = {}; for (const s of 'SNWE') out[s] = new Float32Array(n * 3);
  const got = {}; for (const s of 'SNWE') got[s] = new Uint8Array(n);
  layers.forEach((o, l) => {
    const p = o.geometry.attributes.position, c = o.geometry.attributes.color, m = o.material.userData.texture_mean, seen = SEEN[o.material.userData.pbr] ?? 1, step = size / (n - 1);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = -p.getZ(i), near = (v, at) => Math.abs(v - at) < step * 0.2;
      for (const [s, on, u] of [['W', near(x, 0), y], ['E', near(x, size), y], ['S', near(y, 0), x], ['N', near(y, size), x]]) {
        if (!on) continue; const k = Math.round(u / step), a = l === 0 ? 1 : Math.min(1, (c.itemSize > 3 ? c.getW(i) : 1) * seen); if (k < 0 || k >= n || (got[s][k] >> l) & 1) continue;
        got[s][k] |= 1 << l; const q = out[s], v = [c.getX(i), c.getY(i), c.getZ(i)]; for (let b = 0; b < 3; b++) q[k * 3 + b] += (Math.pow(m[b] * v[b] / own(seen), 1 / pw) - q[k * 3 + b]) * a;
      }
    }
  });
  for (const s of 'SNWE') for (let k = 0; k < n; k++) if (!(got[s][k] & 1)) return null;          // (not the grid this knows)
  if (pw !== 1) for (const s of 'SNWE') for (let k = 0; k < n * 3; k++) out[s][k] = Math.pow(out[s][k], pw);
  return out;
}

// The deep bed of a built tile's river in the land's colour (spec.js BED): its first layer takes it, the layers over it end.
// Asked once, when the tile's ground is made (world.js), before anybody reads its colours.
export function sameBed(layers) {
  let n = 0;
  layers.forEach((o, l) => {
    const p = o.geometry.attributes.position, c = o.geometry.attributes.color, m = o.material.userData.texture_mean; if (!c || !m) return;
    for (let i = 0; i < p.count; i++) {
      const s = bedAt(p.getY(i)); if (!s) continue; n++;
      if (l) { if (c.itemSize > 3) c.setW(i, c.getW(i) * (1 - s)); continue; }
      c.setXYZ(i, c.getX(i) + (BED[0] / m[0] - c.getX(i)) * s, c.getY(i) + (BED[1] / m[1] - c.getY(i)) * s, c.getZ(i) + (BED[2] / m[2] - c.getZ(i)) * s);
    }
    c.needsUpdate = true;
  });
  return n;
}
