// Do the hills of landforms.json touch a town, a road, a river, a built tile or a place of the missions?   node docs/design/27/check_landforms.mjs
import fs from 'node:fs'; const B = new URL('../../../', import.meta.url).pathname;
const { makeSpec } = await import(B + 'preview/src/land/spec.js'); const { LandFn } = await import(B + 'preview/src/land/height.js');
const J = (f) => JSON.parse(fs.readFileSync(B + f)); const spec = makeSpec(J('game/world/regions.json'), J('game/world/locations.json')), fn = new LandFn(spec);
// [id, line pts, foot radius km, height m, flat top share]
const F = JSON.parse(fs.readFileSync(new URL('./landforms.json', import.meta.url)));
const sg = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L ? ((px - a[0]) * dx + (py - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(a[0] + dx * t - px, a[1] + dy * t - py); };
const dist = (f, x, y) => { let d = 9; const p = f.pts; if (p.length === 1) return Math.hypot(p[0][0] - x, p[0][1] - y); for (let i = 1; i < p.length; i++) d = Math.min(d, sg(x, y, p[i - 1], p[i])); return d; };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const h1 = (f, x, y) => f.h * (1 - sm(f.r * (f.top || 0), f.r, dist(f, x, y)));
const H = (x, y) => F.reduce((s, f) => s + h1(f, x, y), 0);
const built = new Set(['7,8', '7,9', '8,8', '8,9', '8,10', '9,8', '9,9', '9,10']);
let bad = 0;
for (const f of F) {
  const notes = [];
  for (const s of spec.settlements) { const d = dist(f, s.x, s.y); if (d < f.r + s.R) { const v = h1(f, s.x, s.y); notes.push(`${s.made ? 'made ' : ''}${s.id} gap ${((d - f.r - s.R) * 1000) | 0} lift ${v.toFixed(0)}`); } }
  let sp = 0, steep = 0, names = []; for (const p of spec.spots) { const v = h1(f, p[0], p[1]); if (v > 0.5) { sp++; const g = Math.hypot(H(p[0] + .015, p[1]) - H(p[0] - .015, p[1]), H(p[0], p[1] + .015) - H(p[0], p[1] - .015)) / 30; if (g > 0.12) { steep++; names.push(p[3] + ':' + v.toFixed(0) + 'm/' + (g * 100 | 0) + '%'); } } }
  const rd = new Map(); for (const r of spec.roads) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t < L; t += .02) { const x = a[0] + (b[0] - a[0]) * t / L, y = a[1] + (b[1] - a[1]) * t / L; if (h1(f, x, y) < .3) continue; const x2 = x + (b[0] - a[0]) * .02 / L, y2 = y + (b[1] - a[1]) * .02 / L, g = Math.abs(H(x2, y2) - H(x, y)) / 20; rd.set(r.id, Math.max(rd.get(r.id) || 0, g)); } }
  const rv = []; for (const r of spec.rivers) { let m = 9; for (const p of r.pts) m = Math.min(m, dist(f, p[0], p[1]) - p[2] / 2000); if (m < f.r) rv.push(r.id + ' ' + ((m - f.r) * 1000 | 0)); }
  let tile = ''; for (let a = 0; a < 1; a += .01) for (const p of f.pts) for (let k = 0; k < 24; k++) { const x = p[0] + Math.cos(k * .262) * f.r, y = p[1] + Math.sin(k * .262) * f.r; if (built.has(Math.floor(x) + ',' + Math.floor(y))) tile = 'IN BUILT TILE ' + Math.floor(x) + ',' + Math.floor(y); }
  const g = f.h * 1.5 / (f.r * (1 - (f.top || 0)) * 1000);
  console.log(f.id.padEnd(18), `h ${f.h} r ${f.r} slope max ${(g * 100).toFixed(0)}%`, '| places:', notes.join(', ') || '-', '| spots', sp, steep ? 'STEEP ' + names.slice(0, 6).join(' ') : '', '| roads', [...rd].map(([k, v]) => k + ' ' + (v * 100).toFixed(0) + '%').join(', ') || '-', '| rivers', rv.join(',') || '-', tile);
}
