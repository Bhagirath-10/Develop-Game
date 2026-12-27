// The painted map of the town (src/ui/mappaint.js, the radar and the pause map) shows whole houses: one picture a map
// piece, and a house that stands on two pieces belongs to one of them; the king's palace was painted only by half.  In
// node on the town's real tiles: every roof or wall seen from above that hangs 2 m or more over its piece's edge must be
// painted in the picture next door, whichever of the two is painted first.  The canvas is a stand-in that keeps what is
// filled.
//   node test_mappaint.mjs        TILES=<assets/tiles>  the real tiles        PROVE=0  without the second part (the repair taken out: must fail)
import { code, worldOf, realTiles } from './doc21_world.mjs';

const INK = { mud: '#7d5f45', brick: '#7d5f45', earthwork: '#7d5f45', stone: '#7d5f45', thatch: '#b4925a', tile: '#b0603f', lime: '#ddd2bb' };
const noop = () => {}; let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };
const paper = { createElement: () => {
  const fills = []; let path = [], poly = null; const ctx = { fills, beginPath() { path = []; }, moveTo(x, y) { path.push(poly = [x, y]); }, lineTo(x, y) { if (poly) poly.push(x, y); }, closePath: noop, fill() { if (path.length) fills.push([ctx.fillStyle, path]); path = []; }, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) };
  for (const k of ['putImageData', 'drawImage', 'fillRect', 'save', 'restore', 'translate', 'rotate', 'stroke', 'arc']) ctx[k] = noop; return { width: 0, height: 0, getContext: () => ctx };
} };
const inside = (t, x, y) => { let p = 0, n = 0; for (let i = 0; i < 3; i++) { const a = i * 2, b = ((i + 1) % 3) * 2, c = (t[b] - t[a]) * (y - t[a + 1]) - (t[b + 1] - t[a + 1]) * (x - t[a]); if (c > 1e-6) p++; if (c < -1e-6) n++; } return !p || !n; };

async function look(cut, near) {
  delete globalThis.document; const M = await code(cut), tiles = await realTiles(M, ['t_08_09', 't_09_09', 't_08_10', 't_09_10']); if (!tiles) return null; const w = worldOf(M, tiles), v = new M.THREE.Vector3();
  for (const e of tiles) { e.st.name = 'static'; e.group.add(e.st); e.tile.counts = { buildings: 1 }; e.group.updateMatrixWorld(true); }
  globalThis.document = paper; const P = new M.TileMapPainter(w, { pois: [] }); while (P.pump(1000, near)); const over = {}; let all = 0, shown = 0;
  for (const e of tiles) e.st.traverse((o) => {
    if (!o.isMesh || !INK[o.material.name]) return; const p = o.geometry.attributes.position, I = o.geometry.index; for (let k = 0; k < I.count; k += 3) {
      const q = [0, 1, 2].map((j) => { v.fromBufferAttribute(p, I.getX(k + j)).applyMatrix4(o.matrixWorld); return [v.x, -v.z]; }), area = Math.abs((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0])) / 2; if (area < 1) continue;
      const X = 8000 + (q[0][0] + q[1][0] + q[2][0]) / 3, Y = 9000 + (q[0][1] + q[1][1] + q[2][1]) / 3, x0 = e.tile.x * 1000, y0 = e.tile.y * 1000; if (Math.max(x0 - X, X - x0 - 1000, y0 - Y, Y - y0 - 1000) < 2) continue;
      const to = w.tileAt(X / 1000, Y / 1000); if (!to || to === e) continue; all++; const c = P.get(to.tile.id), N = c.width / 1000, px = (X - to.tile.x * 1000) * N, py = (1000 - (Y - to.tile.y * 1000)) * N;
      if (c.getContext('2d').fills.some(([s, l]) => s === INK[o.material.name] && l.some((t) => t.length === 6 && inside(t, px, py)))) shown++; else { const at = `${Math.round(X / 50) * 50},${Math.round(Y / 50) * 50}`; over[at] = (over[at] || 0) + 1; }
    }
  });
  return { all, shown, missing_near: over, ms: Math.round(P.stats.ms) };
}
for (const [name, near] of [['the west painted first', { x: 8.2, y: 9.5 }], ['the east painted first', { x: 9.8, y: 9.5 }]]) { const r = await look(null, near); if (!r) { console.log("skipped: the town's real tiles are not at hand"); process.exit(0); } say(`what hangs over a piece's edge is painted next door, ${name}`, r.all > 50 && r.shown === r.all, r); }
if (process.env.PROVE !== '0') { const r = await look([['ui/mappaint.js', 'yield* this.over(o.e, r); yield* this.over(r.e, o);', '']], { x: 8.2, y: 9.5 }); say('without the repair the check fails', r.shown < r.all, r); }
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
