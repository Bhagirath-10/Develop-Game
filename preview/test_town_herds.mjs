// The beasts in the pens of the capitals are there when he comes.  A phone has few at a time (wild.js LIMITS): the first places it took kept them up to 200 m behind him, and every pen he walked up to stood
// empty, the milkmaid without her cow.  Without a browser: wild.js townHerds itself, asked as the game asks, twice and a half a second, while he walks through a town at 4 m/s and looks ahead.
//   node test_town_herds.mjs      OLD=1  with the rule as it was (it must fail)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild'; import { town } from './test_town_squares.mjs';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'town_herds')), out = path.join(dir, 'w.mjs'); await build({ entryPoints: [fileURLToPath(new URL('./src/game/wild.js', import.meta.url))], bundle: true, format: 'esm', outfile: out, logLevel: 'error', loader: { '.txt': 'text' } });
const { Wild } = await import(pathToFileURL(out).href); fs.rmSync(dir, { recursive: true });
const lay = await town(false), L = { max: 14, herds: 3, show: 130 }; let bad = 0; const say = (t, ok, x) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${t} ${JSON.stringify(x)}`); };
const WAYS = { mathura: [[-280, 0], [0, 0], [0, 160], [-150, 160], [-150, -20]], viratanagara: [[0, -300], [0, 0], [60, 60], [60, 120], [130, 120]], girivraja: [[-300, 0], [0, 0], [120, 0], [120, -150]], takshashila: [[0, -200], [0, 0], [160, 0], [160, -90]], ahichchhatra: [[-300, 0], [0, 0], [60, 0], [60, 180]] };
for (const [id, way] of Object.entries(WAYS)) {
  const P = lay(id), W = Object.create(Wild.prototype); let yaw = [0, 1], most = 0, seenN = 0, full = 0; Object.assign(W, { world: { land: { towns: { places: new Map([[id, { s: { id, x: 0, y: 0 }, lay: P }]]) } } }, hero: { x: 0, z: 0 }, herds: [], models: new Map(), done: new Map(), t: 9, freshT: 0, env: { h: () => 0 }, has: () => true,
    seen(x, y, z, r) { const dx = x - this.hero.x, dz = z - this.hero.z, d = Math.hypot(dx, dz); return d < r || (dx * yaw[0] + dz * yaw[1]) / d > Math.cos(0.72) - r / d * 0.5; }, make(kind, x, z, seed, key, l, a, b, ids) { const H = { cx: x, cz: z, cell: key, kind, m: ids.map((i) => ({ id: i })), shown: false }; this.herds.push(H); return H; } });
  if (process.env.OLD === '1') W.townHerds = function (l) { if (this.herds.length >= l.herds) { this.makeRoom(l); if (this.herds.length >= l.herds) return false; } return Wild.prototype.townHerds.call(this, l); };
  for (let i = 0; i + 1 < way.length; i++) { const [a, b] = [way[i], way[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); yaw = [(b[0] - a[0]) / d, -(b[1] - a[1]) / d];
    for (let s = 0; s < d; s += 1.6) { W.t += 0.4; W.hero.x = a[0] + (b[0] - a[0]) * s / d; W.hero.z = -(a[1] + (b[1] - a[1]) * s / d); if (i === 0 && s === 0) W.freshT = W.t + 2.5;
      for (const H of W.herds) { const r = W.dist(H.cx, H.cz); H.shown = r < L.show && W.seen(H.cx, 1, H.cz, 2); } for (let k = W.herds.length - 1; k >= 0; k--) if (W.dist(W.herds[k].cx, W.herds[k].cz) > L.show + 70) W.herds.splice(k, 1);
      W.townHerds(L); most = Math.max(most, W.awake()); for (const [n, h] of P.herds.entries()) if (W.dist(h.x, -h.y) < 32 && W.seen(h.x, 1, -h.y, 1)) { seenN++; if (W.herds.some((H) => H.cell === `town:${id}:${n}`)) full++; } } }
  say(`${id}: of the pens and herds within 32 m before him most have their beasts, never more than ${L.max} beasts`, seenN > 0 && full / seenN > 0.7 && most <= L.max, { share: +(full / seenN).toFixed(2), looked: seenN, most });
}
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
