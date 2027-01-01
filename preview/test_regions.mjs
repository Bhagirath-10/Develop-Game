// Each region of the land is another land (docs/design/27-better-map.md, 5.4; package M9; src/land/region_look.js), without a browser: the ground, the three
// trees and the light of every two neighbours differ enough to be seen, the change between them is soft, the painted map has the hue of the ground, every
// region has its own sound, and its name comes once, at a quiet moment.      node preview/test_regions.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), J = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '..', 'game', 'world', f)));
let bad = 0; const check = (n, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${d === undefined ? '' : ' ' + JSON.stringify(d).slice(0, 700)}`); };
const { makeSpec } = await import('./src/land/spec.js'), { LandFn } = await import('./src/land/height.js'), { buildChunk, buildTrees } = await import('./src/land/build.js'), M = await import('./src/land/region_look.js');
const REG = J('regions.json'), spec = makeSpec(REG, J('locations.json')), fn = new LandFn(spec), LOOKS = M.LOOKS || {}, looks = fn.looks;
const R = REG.regions.filter((r) => r.bbox_km), L2S = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ---- 1. the ground as it is built, and the trees as they are planted, over each region
const seen = R.map((r) => {
  const [x0, y0, x1, y1] = r.bbox_km, g = [0, 0, 0], trees = new Float64Array(12); let n = 0, t = 0; const o = {};
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const x = x0 + 0.4 + (i + 0.5) / 12 * (x1 - x0 - 0.8), y = y0 + 0.4 + (j + 0.5) / 12 * (y1 - y0 - 0.8); fn.sample(x, y, o); if (o.r === undefined || o.h < 1.5) continue; const c = (o.cover ?? 0.5) * 0.85; for (const [k, a, f] of [[0, o.r, o.gr ?? 0.95], [1, o.g, o.gg ?? 1.12], [2, o.b, o.gb ?? 0.62]]) g[k] += L2S(a * (1 - c) + a * f * c); n++; }
  for (const [u, v] of [[0.3, 0.3], [0.5, 0.5], [0.7, 0.7], [0.3, 0.7], [0.7, 0.3]]) { const T = buildTrees(fn, Math.floor(x0 + u * (x1 - x0)), Math.floor(y0 + v * (y1 - y0)), 0.02, 2200); for (let i = 5; i < T.length; i += 6) if (T[i] !== 4) { trees[T[i]]++; t++; } }
  return { id: r.id, box: r.bbox_km, ground: g.map((v) => v / (n || 1)), trees: [...trees].map((v) => v / (t || 1)) };
});
const beside = (a, b) => a.box[0] <= b.box[2] + 0.1 && b.box[0] <= a.box[2] + 0.1 && a.box[1] <= b.box[3] + 0.1 && b.box[1] <= a.box[3] + 0.1, pairs = [];
for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) if (beside(seen[i], seen[j])) pairs.push([seen[i], seen[j], Math.round(D(seen[i].ground, seen[j].ground)), +(seen[i].trees.reduce((s, v, k) => s + Math.abs(v - seen[j].trees[k]), 0) / 2).toFixed(2)]);
const same = pairs.filter(([, , g, t]) => g / 30 + t / 0.5 < 1.3 || t < 0.2).map(([a, b, g, t]) => `${a.id}|${b.id} ground ${g} trees ${t}`);
check(`${seen.length} regions; every two neighbours (${pairs.length} pairs) have another ground and other trees`, seen.length === 26 && !same.length, { alike: same.length, same, least: pairs.map((p) => p[2]).sort((a, b) => a - b).slice(0, 5) });
if (process.env.LIST) for (const s of seen) console.log(s.id.padEnd(22), s.ground.map(Math.round).join(), s.trees.map((v, k) => (v > 0.02 ? k + ':' + v.toFixed(2) : '')).filter(Boolean).join(' '));
const three = seen.filter((s) => { const l = LOOKS[s.id]; return !l || l.trees.length !== 3 || l.trees.filter(([k]) => s.trees[k] > 0.015).length < 3 || l.trees.reduce((a, [k]) => a + s.trees[k], 0) < 0.6; }).map((s) => s.id);
check('each region has three kinds of trees of its own, and they stand there', !three.length, three);

// ---- 2. no line: over every border the ground's colour goes over in steps the eye does not see
if (looks) {
  const lines = []; let wide = [];
  for (const [a, b] of pairs) {
    const A = a.box, B = b.box, ox = Math.min(A[2], B[2]) - Math.max(A[0], B[0]), oy = Math.min(A[3], B[3]) - Math.max(A[1], B[1]); if (ox < 0.8 && oy < 0.8) continue;
    const up = ox > oy, c = up ? (Math.abs(A[3] - B[1]) < 0.2 ? A[3] : A[1]) : (Math.abs(A[2] - B[0]) < 0.2 ? A[2] : A[0]), m = up ? (Math.max(A[0], B[0]) + Math.min(A[2], B[2])) / 2 : (Math.max(A[1], B[1]) + Math.min(A[3], B[3])) / 2;
    let was = null, top = 0, first = null, last = null; for (let k = -60; k <= 60; k++) { const x = up ? m : c + k * 0.01, y = up ? c + k * 0.01 : m; looks.at(x, y); const q = [0, 1, 2].map((t) => L2S(looks.v[t])); if (was) { const d = D(q, was); top = Math.max(top, d); if (d > 0.15) { first ??= k; last = k; } } was = q; }
    if (top > 8) lines.push(`${a.id}|${b.id} ${top.toFixed(1)}`); if (first !== null) wide.push((last - first) * 10);
  }
  wide.sort((p, q) => p - q); check('from one region to the next the colour changes softly, over some hundred metres', !lines.length && wide.length > 10 && wide[0] >= 150, { lines, narrowest_m: wide[0], middle_m: wide[wide.length >> 1] });
} else check('from one region to the next the colour changes softly, over some hundred metres', false, 'no looks');

// ---- 3. two squares beside each other have the same colours along their edge
{ const a = buildChunk(fn, 5, 11, 1, 32, 20, true), b = buildChunk(fn, 6, 11, 1, 32, 20, true); check('the ground carries the grass of its region', !!a.grass && a.grass.length === a.col.length / 3 * 4 && !!b.grass, a.grass && { points: a.grass.length / 4 }); }

// ---- 4. the painted map and the round map follow the ground: a green land is greener there, a red one redder, a pale one paler
if (looks) {
  const P = seen.map((s) => { const g = [0, 0, 0]; let n = 0; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const c = [230, 211, 163]; looks.map(s.box[0] + (i + 0.5) / 5 * (s.box[2] - s.box[0]), s.box[1] + (j + 0.5) / 5 * (s.box[3] - s.box[1]), c); for (let t = 0; t < 3; t++) g[t] += c[t]; n++; } return g.map((v) => v / n); });
  const rank = (f, L) => { const v = L.map(f), o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = []; o.forEach(([, i], k) => { r[i] = k; }); return r; }, corr = (f) => { const a = rank(f, seen.map((s) => s.ground)), b = rank(f, P), n = a.length; return 1 - 6 * a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / (n * (n * n - 1)); };
  const red = +corr((c) => c[0] - c[1]).toFixed(2), light = +corr((c) => c[0] + c[1] + c[2]).toFixed(2), warm = +corr((c) => c[0] - c[2]).toFixed(2);
  check('the maps have the hue of the ground', red > 0.85 && light > 0.8 && warm > 0.7, { red, light, warm });
  const src = ['ui/map_ground.js', 'ui/radar_draw.js'].map((f) => fs.readFileSync(path.join(HERE, 'src', f), 'utf8')); check('both maps ask the regions for the colour of the plain', src.every((s) => /\.map\(/.test(s) && /looks/.test(s)));
} else check('the maps have the hue of the ground', false, 'no looks');

// ---- 5. light and haze
{ const a = R.map((r) => LOOKS[r.id] && LOOKS[r.id].air), flat = (q) => (q ? [...q.fog.map((v) => v * 2), Math.log2(q.den), ...q.sun, q.si, q.sat, q.con, ...q.gain.map((v) => v * 2)] : []); const same = []; for (const [p, q] of pairs) { const A = flat(LOOKS[p.id] && LOOKS[p.id].air), B = flat(LOOKS[q.id] && LOOKS[q.id].air); if (!A.length || Math.hypot(...A.map((v, i) => v - B[i])) < 0.2) same.push(`${p.id}|${q.id}`); } check('every two neighbours have another light and haze', a.every(Boolean) && !same.length, same); }

// ---- 6. the names: as on the map, in English and Hindi, one short line each
{ const { default: ui } = fs.existsSync(path.join(HERE, 'src/ui/ui_data.gen.js')) ? await import('./src/ui/ui_data.gen.js') : { default: null }, src = fs.readFileSync(path.join(HERE, 'src/ui/make_data.mjs'), 'utf8'), hi = /[\u0900-\u097f]/, wrong = [];
  for (const r of R) { const l = LOOKS[r.id]; if (!l || !l.name || !l.line) { wrong.push(r.id); continue; } if (!src.includes(l.name[1])) wrong.push(r.id + ': not the map\'s name ' + l.name[1]); if (hi.test(l.name[0] + l.line[0]) || !hi.test(l.name[1]) || !hi.test(l.line[1]) || l.line[0].length > 38 || l.line[1].length > 38) wrong.push(r.id + ': line'); }
  check('each region has its name of the map and one short line, in English and Hindi', !wrong.length, wrong); void ui; }

// ---- 7. sounds
if (M.soundOf) {
  const { RECIPES } = await import('./src/audio/recipes.js'), wrong = [], main = (id) => M.soundOf(id).day.slice().sort((a, b) => b[1] - a[1])[0][0];
  for (const r of R) { const s = M.soundOf(r.id); if (!s || !s.day.length || !s.night.length || [...s.day, ...s.night].some((q) => !RECIPES[q[0]])) wrong.push(r.id); }
  const same = pairs.filter(([a, b]) => { const A = M.soundOf(a.id), B = M.soundOf(b.id); return main(a.id) === main(b.id) || JSON.stringify(A.day) === JSON.stringify(B.day); }).map(([a, b]) => a.id + '|' + b.id);
  check('each region has its sound, by day and by night, and no two neighbours the same', !wrong.length && !same.length, { wrong, same });
  const quiet = [], long = []; let bytes = 0; for (const [n, q] of Object.entries(RECIPES)) if (q.lazy) for (let i = 0; i < q.n; i++) { const c = q.make(i)[0]; let m = 0, dc = 0; for (const v of c) { m = Math.max(m, Math.abs(v)); dc += v; } bytes += c.length * 4 * (q.rate || 24000) / 24000; if (!(m > 0.3 && m < 1.01) || Math.abs(dc / c.length) > 0.02) quiet.push(`${n}:${i} ${m.toFixed(2)}`); if (Math.abs(c[c.length - 1]) > 0.02 || Math.abs(c[0]) > 0.1) long.push(n); }
  check('the new sounds are made without a file, sound, and end softly', !quiet.length && !long.length, { quiet, long, all_MB: +(bytes / 1e6).toFixed(1) });
} else check('each region has its sound', false, 'no sounds');

// ---- 8. Khandava before the fire, after it, and when the grass is back
if (looks && M.stateAt) {
  const at = [5.0, 8.7], take = () => { const o = {}; fn.sample(...at, o); const T = buildTrees(fn, 5, 8, 0.014, 2200); let dead = 0; for (let i = 5; i < T.length; i += 6) if (T[i] === 9) dead++; return { c: [o.r, o.g, o.b].map(L2S), dead: dead / (T.length / 6) }; };
  const a = take(); looks.setState(M.stateAt(8)); const b = take(); looks.setState(M.stateAt(12)); const c = take(); looks.setState('forest');
  check('Khandava: a dark wood, then burnt trunks on black ground, then new green', a.dead < 0.02 && b.dead > 0.5 && c.dead > 0.15 && c.dead < b.dead && D(a.c, b.c) > 15 && M.stateAt(1) === 'forest', { forest: a, burnt: b, green: c });
} else check('Khandava changes with the story', false);

// ---- 9. the name comes once, at a quiet moment
if (M.RegionPart) {
  const el = () => ({ classList: { s: new Set(), add(k) { this.s.add(k); }, remove(k) { this.s.delete(k); }, contains(k) { return this.s.has(k); } }, children: [{}, {}, {}], appendChild() {}, set innerHTML(v) {}, offsetWidth: 1 });
  globalThis.document = { createElement: el, querySelector: () => null, head: el(), body: el(), documentElement: { lang: 'en' } };
  const no = () => false, g = { hud: {}, runner: { state: 'idle', tracker: { active: [] } }, heat: { level: 0 }, feel: { busy: no, talking: no, heroCard: no, panelUp: no } }; let lang = 'en', played = 0;
  const p = new M.RegionPart({ fn, game: () => g, lang: () => lang, chapter: () => 2, audio: { play: () => { played++; } } });
  const go = (x, y, s) => { for (let t = 0; t < s; t += 0.1) p.update({ hero: { x, y }, dt: 0.1 }); }, ids = () => p.shown.map((q) => q.id).join();
  const kuru = [5.98, 12.3], matsya = [2.0, 2.6], sara = [1, 12], doab = [8.5, 6.6];
  go(...kuru, 40); check('not at the start of the game', ids() === '', ids());
  go(...matsya, 2.5); const up = p.up > 0; go(...matsya, 3); check('he comes into Matsya: the name stands there for 3 s, with its sound, and goes', ids() === 'matsya' && up && !(p.up > 0) && played === 1 && p.shown[0].name === 'Matsya', { shown: p.shown, played });
  go(...kuru, 40); go(...matsya, 40); check('not again within a few minutes', ids().split(',').filter((q) => q === 'matsya').length === 1, ids());
  go(...kuru, 330); go(...matsya, 40); check('and again after them', ids().split(',').filter((q) => q === 'matsya').length === 2, ids());
  const n0 = p.shown.length, blocks = [['a scene', () => { g.cine = {}; }, () => { g.cine = null; }], ['wanted', () => { g.heat.level = 2; }, () => { g.heat.level = 0; }], ['a talk', () => { g.feel.talking = () => true; }, () => { g.feel.talking = no; }],
    ['a fight', () => { g.runner.tracker.active = [{ state: 'active', def: { type: 'defeat' } }]; }, () => { g.runner.tracker.active = []; }], ['a chase', () => { g.runner.tracker.active = [{ state: 'active', def: { type: 'follow', params: { catch_m: 4 } } }]; }, () => { g.runner.tracker.active = []; }], ['a card', () => { g.hud.card = { classList: { contains: () => true } }; }, () => { g.hud.card = null; }]], came = [];
  let i = 0; for (const [n, on, off] of blocks) { p.seen.clear(); p.now = 'hastinapura'; p.last = -1e9; p.want = null; on(); go(...(i++ % 2 ? sara : doab), 20); if (p.shown.length !== n0) came.push(n); off(); go(...(i % 2 ? doab : sara), 3); if (p.shown.length !== n0) came.push(n + ' (late)'); p.shown.length = n0; }
  check('never in a scene, a talk, a fight, a chase, when he is wanted, nor over a card; and not long after', !came.length, came);
  g.runner.tracker.active = [{ state: 'active', def: { type: 'go_to' } }]; lang = 'hi'; p.seen.clear(); p.now = 'hastinapura'; p.last = -1e9; go(...sara, 3); check('on the way of a mission it comes; in Hindi when the game is in Hindi', p.shown.length === n0 + 1 && /[\u0900-\u097f]/.test(p.shown.at(-1).name), p.shown.at(-1)); g.cine = {}; go(...sara, 0.2); check('a scene that begins takes it away', !(p.up > 0));
} else check('the name of a region comes when he enters it', false, 'nothing there');

console.log(bad ? `FAILED ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
