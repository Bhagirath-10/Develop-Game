// The ring on the ground round a goal (src/game/marker.js) is never broader than 1.4 m, whatever the size of the place: at 300 m
// its line was 30 m broad and all the ground was gold.  No browser.   node preview/test_marker.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'marker_')), out = path.join(dir, 'o.mjs');
await build({ entryPoints: [path.join(HERE, 'src/game/marker.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')] });
const { makeMarker, poseMarker, ringOf } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let n = 0, bad = 0; const ok = (yes, text) => { n++; if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${text}`); };
const line = (mesh) => { const p = mesh.geometry.attributes.position, r = []; for (let i = 0; i < p.count; i++) r.push(Math.hypot(p.getX(i), p.getZ(i))); const s = [...new Set(r.map((x) => +x.toFixed(4)))].filter((x) => x > 0.5 && x < 0.9999); return (1 - Math.max(...s)) * mesh.scale.x; };
const m = makeMarker('objective'), a = m.userData.area, sizes = new Set();
for (const f of fs.readdirSync(path.join(HERE, '../game/missions'))) if (f.endsWith('.json')) for (const s of JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', f), 'utf8')).stages) for (const o of s.objectives) if (o.radius_m) sizes.add(o.radius_m);
let widest = 0, seen = 0; for (const r of [...sizes, 0, 8, 25, 90]) { poseMarker(m, r, 1.5); if (!a.visible) { ok(r > 90, `${r} m: no ring, he stands in a field`); continue; } seen++; for (const x of a.children) widest = Math.max(widest, line(x)); }
ok(seen > 15 && widest > 0.05 && widest <= 1.4, `${seen} sizes with a ring, the broadest line ${widest.toFixed(2)} m`);
// and never a hair either: a flat line of 0.45 m round a place of 30 m was dashes on a phone; a low band of light stands on it
for (const r of [25, 30, 36, 60, 61, 90]) { poseMarker(m, r, 0); const p = a.children[0].geometry.attributes.position; let top = 0; for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i)); const w = line(a.children[0]), h = top * a.children[0].scale.y; ok(w >= 0.8 && h > 0.25 && h < 0.8, `${r} m: the line is ${w.toFixed(2)} m broad, its band of light ${h.toFixed(2)} m high`); }
poseMarker(m, 300, 0); poseMarker(m, 4, 0); ok(a.visible && ringOf(4) === 'area', 'the same marker for a small place again: its ring is back');
console.log(`${bad ? 'FAILED' : 'PASSED'}: ${n - bad} of ${n} checks`); process.exit(bad ? 1 : 0);
