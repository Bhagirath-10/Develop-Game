// Every road lies on dry ground (plan 27, package M6b/M8).  Without a browser.  38 of 673 road kilometres lay in rivers: the king's road to the
// east ran for 12 km in the bed of the Ganga, the pilgrims' way to Gangadvara for 4 km.
//   1. a road is wet only where it goes over: at a ford or a ferry of the plan, once over, not along the river;
//   2. on foot (water to the knee) or by the ferry's boats one comes over at each of them: its two landings lie on the road;
//   3. the lines without their repair (land/road_lines.js) fail both.
//   node test_roads_dry.mjs     LIST=1 (all crossings)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { makeSpec, WATER_Y, segDist } from './src/land/spec.js'; import { LandFn } from './src/land/height.js'; import { landingsOf } from './src/land/landings.js'; import { CORE } from './src/land/sites.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8')), hyp = Math.hypot; let failed = 0;
const inCore = (x, y) => CORE.some(([i, j]) => x > i && y > j && x < i + 1 && y < j + 1);          // (the first city's own squares: their ground is built, not made here)
export function wetRuns(spec, fn, only) {
  const out = []; let km = 0, wetKm = 0;
  for (const r of spec.roads) {
    if (only && r.id !== only) continue; let run = null, s = 0; const end = () => { if (run && run.m > 25) out.push(run); run = null; };
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1], l = hyp(bx - ax, by - ay), n = Math.max(1, Math.round(l / 0.008));
      for (let k = 0; k < n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n, d = l / n; km += d; s += d; if (inCore(x, y) || fn.height(x, y) >= WATER_Y) { end(); continue; } wetKm += d; if (!run) run = { id: r.id, cls: r.cls, s, a: [x, y], m: 0 }; run.m += d * 1000; run.b = [x, y]; }
    } end();
  }
  return { runs: out, km, wetKm };
}
// what is wrong with a wet stretch: '' (a crossing) or why not
export function wrong(spec, run) {
  const [ax, ay] = run.a, [bx, by] = run.b, at = (l) => l.map((f) => [segDist(f.x, f.y, ax, ay, bx, by)[0], f]).sort((p, q) => p[0] - q[0])[0], f = at(spec.fords), g = at(spec.ferries);
  let w = 0, side = [0, 0]; for (const r of spec.rivers) for (let i = 0; i + 1 < r.pts.length; i++) { const p = r.pts[i], q = r.pts[i + 1], t = segDist((ax + bx) / 2, (ay + by) / 2, p[0], p[1], q[0], q[1]); if (t[0] * 1000 < (p[2] + q[2]) / 4 * 1.35 + 30) { w = Math.max(w, p[2] + (q[2] - p[2]) * t[1]); const c = (x, y) => Math.sign((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])); side = [c(ax, ay), c(bx, by)]; } }
  run.w = w; const ford = f && f[0] < f[1].r + 0.03 ? f[1] : null, ferry = g && g[0] < 0.12 ? g[1] : null; run.by = ford ? 'ford' : ferry ? 'ferry' : '';
  if (run.m > w * 1.5 + 60) return 'along the river'; if (!ford && !ferry) return 'no ford or ferry'; if (ford && !ferry && w > 145) return 'too deep for a ford'; return '';
}
export const roadDist = (r, x, y) => { let d = 9; for (let i = 0; i + 1 < r.pts.length; i++) d = Math.min(d, segDist(x, y, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1])[0]); return d; };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const say = (what, ok, d = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${typeof d === 'string' ? d : JSON.stringify(d)}`); };
  const regions = read('world/regions.json'), locs = read('world/locations.json');
  const all = (asWas) => { const spec = makeSpec(regions, locs, asWas && { asWas }), fn = new LandFn(spec), W = wetRuns(spec, fn), bad = []; for (const r of W.runs) { r.why = wrong(spec, r); if (r.why) bad.push(r); }
    const off = []; for (const r of spec.roads) if (r.cls !== 'track') for (const f of spec.ferries) if (f.road === r.id) for (const { x, y } of landingsOf(spec, fn, f)?.at || []) { const l = [x, y], d = roadDist(r, ...l) * 1000; if (d > 60 && !inCore(...l)) off.push(`${r.id} ${l.map((v) => v.toFixed(2))} ${d.toFixed(0)}`); }
    return { ...W, bad, off, spec }; };
  const N = all(false); if (process.env.LIST) for (const r of N.runs) console.log(`  ${r.id} ${r.a.map((v) => v.toFixed(2))} ${r.b.map((v) => v.toFixed(2))} ${r.m.toFixed(0)} m, river ${r.w.toFixed(0)} m, ${r.by} ${r.why}`);
  const show = (l) => l.sort((a, b) => b.m - a.m).slice(0, 12).map((r) => `${r.id} ${r.a.map((v) => v.toFixed(2))} ${(r.m / 1000).toFixed(2)} km ${r.why}`);
  say('a road is wet only at a ford or a ferry, straight over', !N.bad.length, { road_km: Math.round(N.km), wet_km: +N.wetKm.toFixed(1), crossings: N.runs.length, wrong_km: +(N.bad.reduce((n, r) => n + r.m, 0) / 1000).toFixed(1), n: N.bad.length, wrong: show(N.bad) });
  say('a ferry\'s two landings lie on its road (tracks aside)', !N.off.length, { n: N.off.length, off: N.off.slice(0, 14) });
  const O = all(true); say('...and the lines as they were fail it', O.bad.reduce((n, r) => n + r.m, 0) > 15000, { wet_km: +O.wetKm.toFixed(1), wrong_km: +(O.bad.reduce((n, r) => n + r.m, 0) / 1000).toFixed(1), n: O.bad.length });
  console.log(failed ? `${failed} FAILED` : 'ALL PASSED'); process.exit(failed ? 1 : 0);
}
