// The night glow of a flame (src/render/lamps.js) is thin air lit by it: with the lens inside there is hardly any between.  It faded within 2.8 m for
// every fire, a torch's measure; a camp fire's glow reaches 4.2 m, and a camera 2 m from it, before the faces of those who stand round the fire, saw the
// whole night through an orange sheet (c_overhear, ch11).  The shader's own line is read and reckoned here; then the line as it was.
//   node preview/test_no_veil.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'src/render/lamps.js'), 'utf8');
const line = (src.match(/vS = vec2\(0\.0, (smoothstep\(.*\))\); vT =/) || [])[1], kinds = Object.fromEntries([...src.slice(src.indexOf('const KIND = {'), src.indexOf('const hash')).matchAll(/(\w+): \{ r: [^}]*?\bg: ([\d.]+)/g)].map((m) => [m[1], +m[2]]));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const glow = (text) => { const f = new Function('smoothstep', 'max', 'kind', 'd', `return ${text};`); return (g, d) => f(smooth, Math.max, { y: g }, d); };
// how strong the sheet is 45 degrees beside the flame, the lens 1.2 m higher and m metres off
const sheet = (f, g, m) => { const d = Math.hypot(m, 1.2), near = d - Math.min(0.55, d * 0.4), at = (r) => { const q = Math.max(0, 1 - r / g); return (0.16 * q * q + 0.42 * q ** 7) * f(g, d); }; return at(near); };
let bad = 0; const say = (t, ok, v) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${t} ${JSON.stringify(v, (k, x) => (typeof x === 'number' ? +x.toFixed(3) : x))}`); };
say('the line and the kinds of fire are found', !!line && kinds.fire > 4 && kinds.torch > 2 && Object.keys(kinds).length >= 9, [line, kinds]); if (!line) { console.log('FAILED: 1'); process.exit(1); }
const now = glow(line), was = glow('smoothstep(0.3, 2.8, d)'), M = [0.5, 1, 1.5, 2], SMALL = Object.entries(kinds).filter(([, g]) => g > 0 && g <= 2.2);
const thin = (f) => M.every((m) => sheet(f, kinds.fire, m) < 0.03);
say('0.5, 1, 1.5 and 2 m from a camp fire no sheet lies over the picture (under 0.03 at its edge)', thin(now), M.map((m) => sheet(now, kinds.fire, m)));
say('3 m off, the fire beside the picture, it is a good third less', sheet(now, kinds.fire, 3) < 0.68 * sheet(was, kinds.fire, 3), [sheet(now, kinds.fire, 3), sheet(was, kinds.fire, 3)]);
say('from outside its size every glow is as it was', Object.values(kinds).filter((g) => g > 0).every((g) => [1, 1.5, 3, 10].every((k) => now(g, Math.max(2.8, g) * k) === 1)), kinds);
say('torches, lamps, hearths, doors, stalls and shrines are as they were, near and far', SMALL.length >= 6 && SMALL.every(([, g]) => [0.2, 0.6, 1, 1.7, 2.4, 3, 8].every((d) => Math.abs(now(g, d) - was(g, d)) < 1e-6)), SMALL.map(([k]) => k));
let last = -1, even = true; for (let d = 0; d < 6; d += 0.02) { const v = now(kinds.fire, d); if (v < last - 1e-9 || v - last > 0.05 && last >= 0) even = false; last = v; } say('it comes and goes evenly as one walks', even, even);
say('with the line as it was the sheet is there', !thin(was), M.map((m) => sheet(was, kinds.fire, m)));
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
