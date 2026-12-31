// The roadside scenes, avenues and border stones (plan 27, package M7; src/land/sites*.js).  "The world is empty between the towns."
// Without a browser (always):
//   1. on every road something is to be seen at the latest every 600 m (roads that run in a river's bed are left out: nobody rides there);
//   2. no scene within 40 m of a mission's place, on a road, in water, in a town or on a hillside; the same kind not again soon;
//   3. no tree but its own in a scene, nothing of the road's other things; its own trees stand in nobody;
//   4. in each scene, in all its forms, nobody and nothing stands in another; one can walk up to what there is to do;
//   5. each capital has its avenue, each border its two stones with the colours of game/world/kingdoms.json in every chapter;
//   6. words in both languages; the triangles stay in the plan's budget.   And: with the scenes taken out the first rule fails.
// With SITES_PICS=1 (GitHub): the page.  Each kind from the saddle by day, a dozen by night (out/sites), what it costs (draws, triangles), that
// all its people are there, nobody hangs in the air, one cannot walk into it, and its button works.
//   node test_sites.mjs      SITES_KINDS=well,kiln  SITES_STEP=0|1|2  SITES_NIGHT=all  SITES_CLOSE=1 (a second picture on foot)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { createRequire } from 'node:module'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8')), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'sites_')), out = path.join(dir, 'o.mjs'); let failed = 0;
const say = (what, ok, d = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${typeof d === 'string' ? d : JSON.stringify(d)}`); };
globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null, appendChild() {}, classList: { add() {}, remove() {}, toggle() {} } }), addEventListener() {}, body: { appendChild() {} }, head: { appendChild() {} }, documentElement: { style: {} } }; globalThis.window ??= globalThis; globalThis.location ??= { search: '', href: 'http://x/' };
await build({ stdin: { contents: "export * from './src/land/sites.js'; export { rocksOf } from './src/land/rock_places.js'; export { SCENES, Scene, HOME } from './src/land/sites_kit.js'; export { ownerOf, FLAG, bake } from './src/land/sites_live.js'; export { SITE_DO, SITE_WORDS, SITE_LANDS } from './src/land/sites_words.js'; export { makeSpec } from './src/land/spec.js'; export { LandFn } from './src/land/height.js'; export { buildTrees } from './src/land/build.js';", resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', loader: { '.glsl': 'text', '.txt': 'text' }, plugins: [{ name: 'gen', setup(b) { b.onResolve({ filter: /\.gen\.txt$/ }, (a) => ({ path: a.path, namespace: 'gen' })); b.onLoad({ filter: /.*/, namespace: 'gen' }, () => ({ contents: '', loader: 'text' })); } }] });
const M = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true }); const { KINDS, settle, sitePoint, SCENES, Scene } = M, hyp = Math.hypot;
const regions = read('world/regions.json'), locs = read('world/locations.json'), spec = M.makeSpec(regions, locs), fn = new M.LandFn(spec), all = spec.sites.filter((s) => settle(s, fn)), scenes = all.filter((s) => s.kind !== 'border'), o = {};

// ---- 1. something to see
const cells = new Map(); for (const s of all) { const k = Math.floor(s.at[0] * 4) + ',' + Math.floor(s.at[1] * 4); (cells.get(k) || cells.set(k, []).get(k)).push(s); }
const near = (x, y, r, on) => { const i = Math.floor(x * 4), j = Math.floor(y * 4); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const s of cells.get(i + a + ',' + (j + b)) || []) if (on(s) && hyp(s.at[0] - x, s.at[1] - y) < r) return s; return null; };
function gaps(on) {
  const bad = []; let dry = 0, km = 0; for (const r of spec.roads) {
    const L = spec.siteLines.find((l) => l.id === r.id); if (!L) continue; let d = 0, from = 0, g = 0; const end = () => { if (g > 0.6) bad.push(`${r.id} ${from.toFixed(1)}+${g.toFixed(2)}`); };
    // (what the plan counted: towns, the first city, avenues, borders and scenes of other roads; the scenes only where they really stand)
    for (let i = 0; i + 1 < r.pts.length; i++) { const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1], l = hyp(bx - ax, by - ay); for (let t = 0; t < l; t += 0.01) { const x = ax + (bx - ax) * t / l, y = ay + (by - ay) * t / l, h = fn.height(x, y), q = d + t; km += 0.01; if (h > 0.9) dry += 0.01; if (h < 0.9 || near(x, y, 0.045, on) || town(x, y) || (on === yes && (L.stops || []).some((z) => q > z[0] - 0.03 && q < z[1] + 0.03))) { end(); g = 0; from = q; } else g = q - from; } d += l; } end();
  } return { bad, dry, km };
}
const town = (x, y) => spec.settlements.some((s) => Math.max(Math.abs(s.x - x), Math.abs(s.y - y)) < s.size * 0.6 + 0.1), yes = () => true, G = gaps(yes);
say('on every road something is to be seen at the latest every 600 m', G.bad.length === 0, { scenes: scenes.length, borders: all.length - scenes.length, road_km: Math.round(G.km), in_a_river_km: Math.round(G.km - G.dry), too_long: G.bad.slice(0, 6) });
const without = gaps(() => false); say('...and without the scenes it is not so (the old land)', without.bad.length > 100, { too_long: without.bad.length });

// ---- 2. where they stand
{
  const spots = spec.spots, close = [], wet = [], road = [], steep = [], town2 = [], twice = []; let least = 1e9;
  for (const s of all) {
    const [x, y] = s.at, R = s.kind === 'border' ? 1 : s.R; for (const q of spots) { const d = hyp(q[0] - x, q[1] - y) * 1000 - (s.kind === 'border' ? s.off : s.R); if (d < least) least = d; if (d < 40) close.push(`${s.id} ${s.kind} ${q[3]} ${d.toFixed(0)}`); }
    let lo = 1e9, hi = -1e9; for (let k = 0; k < 24; k++) { const w = k * Math.PI / 12, [px, py] = s.kind === 'border' ? sitePoint(s.at, 0, k % 2 ? s.off : -s.off) : [x + Math.cos(w) * R / 1000, y + Math.sin(w) * R / 1000]; fn.sample(px, py, o); if (o.h < 1) wet.push(s.id); if (o.road > 0.5) road.push(s.id + ' ' + s.kind); lo = Math.min(lo, o.h); hi = Math.max(hi, o.h); } if (s.kind !== 'border' && hi - lo > s.R * 1.3) steep.push(`${s.id} ${(hi - lo).toFixed(1)}`);
    if (spec.settlements.some((q) => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) < q.size * 0.5)) town2.push(s.id);
  }
  const by = {}; for (const s of scenes) (by[s.kind] ||= []).push(s); let same = 1e9; for (const l of Object.values(by)) for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const d = hyp(l[i].at[0] - l[j].at[0], l[i].at[1] - l[j].at[1]); if (d < same) same = d; if (d < 0.55) twice.push(`${l[i].kind} ${d.toFixed(2)}`); }
  const again = []; for (const r of spec.roads) { const l = scenes.filter((s) => s.road === r.id).sort((a, b) => a.d - b.d); l.forEach((s, i) => { for (let k = 1; k <= 4 && i - k >= 0; k++) if (l[i - k].kind === s.kind) again.push(`${r.id} ${s.kind} ${k}`); }); }
  say('none within 40 m of a mission\'s place', close.length === 0, { places: spots.length, nearest_m: Math.round(least), close: close.slice(0, 5) }); say('none in water, on a road, in a town, on a hillside', !wet.length && !road.length && !steep.length && !town2.length, { wet: wet.length, road: [...new Set(road)].slice(0, 5), steep: steep.slice(0, 5), town: town2.slice(0, 5) });
  say('the same scene not again within 550 m, nor among the next four of a road', !twice.length && !again.length, { nearest_km: +same.toFixed(2), twice: twice.slice(0, 5), again: again.slice(0, 5), kinds: Object.fromEntries(Object.entries(by).map(([k, l]) => [k, l.length])) }); say('all the kinds are met with', Object.keys(KINDS).every((k) => k === 'border' || (by[k] || []).length >= 5));
  const things = spec.roadside.filter((t) => near(t.x, t.y, 0.03, (s) => hyp(s.at[0] - t.x, s.at[1] - t.y) * 1000 < s.R)); say('the road\'s wells, carts and seats stand in no scene', !things.length, { things: spec.roadside.length, inside: things.length });
}
// ---- 2b. the rocks of the hills keep out as well
{
  const seen = new Map(), inside = []; for (const s of scenes) { const [x, y] = s.at, r = (s.R + 6) / 1000; for (let X = Math.floor((x - r) * 8); X <= Math.floor((x + r) * 8); X++) for (let Y = Math.floor((y - r) * 8); Y <= Math.floor((y + r) * 8); Y++) { const k = X + ',' + Y; if (!seen.has(k)) seen.set(k, M.rocksOf(fn, X, Y)); for (const z of seen.get(k)) if (s.kind !== 'border' && hyp(z.x - x, z.y - y) * 1000 < s.R + Math.max(z.sx, z.sz)) inside.push(`${s.id} ${s.kind}`); } }
  say('no rock of the hills lies in a scene', !inside.length, { rocks: [...seen.values()].reduce((a, l) => a + l.length, 0), inside: inside.slice(0, 5) });
}
// ---- 3. the trees
{
  const seen = new Set(), wrong = [], lost = []; let n = 0, own = 0; for (const s of scenes) { if (seen.size > 70 && !seen.has(Math.floor(s.at[0]) + ',' + Math.floor(s.at[1]))) continue; seen.add(Math.floor(s.at[0]) + ',' + Math.floor(s.at[1])); }
  for (const k of seen) { const [X, Y] = k.split(',').map(Number), t = M.buildTrees(fn, X, Y); n += t.length / 6; for (const s of scenes) { if (Math.floor(s.at[0]) !== X || Math.floor(s.at[1]) !== Y) continue; const mine = (KINDS[s.kind].trees || []).map(([x, z]) => sitePoint(s.at, s.v % 2 ? -x : x, z)); for (let i = 0; i < t.length; i += 6) { const x = X + t[i] / 1000, y = Y - t[i + 2] / 1000, d = hyp(x - s.at[0], y - s.at[1]) * 1000; if (d < s.R && !mine.some((m) => hyp(m[0] - x, m[1] - y) < 0.0005)) wrong.push(`${s.id} ${s.kind} ${d.toFixed(1)}`); } for (const m of mine) { if (Math.floor(m[0]) !== X || Math.floor(m[1]) !== Y) continue; own++; let ok = false; for (let i = 0; i < t.length && !ok; i += 6) ok = hyp(X + t[i] / 1000 - m[0], Y - t[i + 2] / 1000 - m[1]) < 0.0005; if (!ok) lost.push(s.id); } } }
  say('no tree in a scene but its own, and its own are there', !wrong.length && !lost.length && own > 5, { squares: seen.size, trees: n, own, wrong: wrong.slice(0, 4), lost: lost.slice(0, 4) });
}
// ---- 4. in the scenes
{
  const TREE = { 0: 0.45, 1: 0.9, 2: 0.4, 7: 0.3 }, meet = [], shut = [], out2 = [], far = [], none = [], tris = {}; const FOLK = [900, 560, 380], HERD = [1, 0.7, 0.55];
  const look = (kind, v, fine, st, plant) => {
    const S = new Scene(v, fine), s = { kind, v, R: KINDS[kind].R, off: 6, flags: [1, 2] }; SCENES[kind](S, s); if (plant) plant(S); const at = `${kind} ${v}/${fine}`, kit = S.P.reduce((n, p) => n + p.g.attributes.position.count / 3, 0), t = kit + S.folk.length * FOLK[st] + S.herd.reduce((n, b) => n + b.tris * HERD[st], 0); (tris[kind] ||= [0, 0, 0, 0])[fine === 2 ? 0 : fine === 1 ? 1 : 1 + st] = Math.max(tris[kind][fine === 2 ? 0 : fine === 1 ? 1 : 1 + st], Math.round(t));
    if (S.P.some((p) => !p.g.attributes.color || [...p.g.attributes.position.array].some((q) => !Number.isFinite(q)))) none.push(at);
    const men = S.folk.map((p) => [p.x, p.z, 0.3, p.who, p]).filter((m) => !m[4].y), beasts = S.herd.map((b) => { const l = b.kind.startsWith('elephant') ? 1.3 : /goat|vulture|crow|jackal/.test(b.kind) ? 0.3 : 0.7; return [-1, 0, 1].map((k) => [b.x + Math.sin(b.yaw) * l * k, b.z + Math.cos(b.yaw) * l * k, b.kind.startsWith('elephant') ? 0.8 : /goat|vulture|crow|jackal/.test(b.kind) ? 0.15 : 0.3, b.kind]); });
    const trees = (KINDS[kind].trees || []).map(([x, z, k]) => [S.m * x, z, TREE[k] || 0.5, 'tree']), solo = S.solids.filter((q) => !men.some((m) => hyp(m[0] - q[0], m[1] - q[1]) < 0.01));
    men.forEach((m, i) => { for (let j = 0; j < i; j++) if (hyp(m[0] - men[j][0], m[1] - men[j][1]) < 0.62) meet.push(`${at}: ${m[3]} in ${men[j][3]}`); for (const q of trees) if (hyp(m[0] - q[0], m[1] - q[1]) < q[2] + 0.25) meet.push(`${at}: ${m[3]} in a tree`); for (const b of beasts.flat()) if (hyp(m[0] - b[0], m[1] - b[1]) < b[2] + 0.25) meet.push(`${at}: ${m[3]} in a ${b[3]}`); for (const q of solo) if (!beasts.flat().some((b) => hyp(b[0] - q[0], b[1] - q[1]) < 0.12) && hyp(m[0] - q[0], m[1] - q[1]) < q[2] + 0.02) meet.push(`${at}: ${m[3]} in a thing at ${q.map((w) => +w.toFixed(1))}`); });
    beasts.forEach((B, i) => { for (let j = 0; j < i; j++) if (B.some((a) => beasts[j].some((b) => hyp(a[0] - b[0], a[1] - b[1]) < a[2] + b[2]))) meet.push(`${at}: ${B[0][3]} in ${beasts[j][0][3]}`); for (const q of trees) if (B.some((a) => hyp(a[0] - q[0], a[1] - q[1]) < a[2] + q[2])) meet.push(`${at}: ${B[0][3]} in a tree`); });
    for (const p of [...men, ...beasts.map((b) => b[1])]) if (hyp(p[0], p[1]) > s.R + 0.3 && kind !== 'border') out2.push(`${at}: ${p[3]} ${hyp(p[0], p[1]).toFixed(1)}`);
    for (const p of S.P) { p.g.computeBoundingBox(); const b = p.g.boundingBox, q = Math.max(hyp(b.min.x, b.min.z), hyp(b.max.x, b.max.z), hyp(b.min.x, b.max.z), hyp(b.max.x, b.min.z)); if (kind !== 'border' && q > s.R + 1.6) far.push(`${at} ${q.toFixed(1)}`); if (kind !== 'border' && b.max.z > s.R + 0.6) far.push(`${at} toward the road ${b.max.z.toFixed(1)}`); }
    // somebody can walk to it: from the road's side straight on, or round it
    const u = S.use; if (!u) { shut.push(at + ' nothing to do'); return; } const free = (x, z) => !S.solids.some((q) => hyp(x - q[0], z - q[1]) < q[2] + 0.3); let ok = false; for (let a = 0; a < 6.28 && !ok; a += 0.4) for (const r of [0, u[2] * 0.5, u[2] * 0.9]) if (free(u[0] + Math.sin(a) * r, u[1] + Math.cos(a) * r)) ok = true; if (!ok) shut.push(at);
  };
  look('well', 0, 1, 0, (S) => S.man('old', 'sit', 1.3, -0.2, 0)); look('caravan', 0, 1, 0, (S) => S.beast('cow', 4.2, -1, 0)); look('teller', 0, 1, 0, (S) => S.man('boy', 'sit', 0.3, 0.9, 0)); const planted = meet.length; say('planted: a man in the well, a cow in a bullock, a child in a child are found', planted >= 3 && !out2.length, meet.slice(0, 3)); meet.length = 0;
  for (const kind of Object.keys(SCENES)) for (let v = 0; v < 6; v++) for (const [fine, st] of [[2, 0], [1, 0], [0, 1], [0, 2]]) look(kind, v, fine, st);
  say('nobody and nothing stands in another', !meet.length, { n: meet.length, first: [...new Set(meet)].slice(0, 14) }); say('all of it stands inside the scene\'s ground', !out2.length && !far.length, { who: out2.slice(0, 6), what: [...new Set(far)].slice(0, 6) }); say('one can walk up to what there is to do', !shut.length, shut.slice(0, 5)); say('no broken thing', !none.length, none.slice(0, 5));
  const most = (i) => Object.entries(tris).map(([k, t]) => [t[i], k]).sort((a, b) => b[0] - a[0]), mid = (i) => { const l = most(i); return Math.round(l.reduce((n, q) => n + q[0], 0) / l.length); };
  say('triangles of a scene: a phone 6,500 at most and 4,500 in the middle; the weak step 3,200 and 2,400', most(1)[0][0] <= 6500 && mid(1) <= 4500 && most(3)[0][0] <= 3200 && mid(3) <= 2400, { computer: [mid(0), ...most(0).slice(0, 3).map(String)], phone: [mid(1), ...most(1).slice(0, 4).map(String)], low: [mid(2), ...most(2).slice(0, 3).map(String)], lite: [mid(3), ...most(3).slice(0, 4).map(String)] });
}
// what goes to the graphics card is whole: no corner without a place (a cloth of the dyers' was once missing so)
{
  const bad = [], kb = []; for (const kind of Object.keys(SCENES)) for (const v of [0, 1, 2]) { const S = new Scene(v, 1); S.kind = kind; SCENES[kind](S, { kind, v, off: 6, flags: [1, 2] }); if (S.P.some((p) => typeof p.wind === 'number')) bad.push(`${kind} ${v} wind`); const g = await M.bake(S, S.folk.map(() => null), S.herd.map(() => null), (x, z) => x * 0.1 + z * 0.05, async () => {}); for (const n of ['position', 'sway']) if ([...g.attributes[n].array].some((q) => !Number.isFinite(q) || Math.abs(q) > (n === 'sway' ? 3072 : 40))) bad.push(`${kind} ${v} ${n}`); kb.push(g.userData.bytes / 1024); }
  say('every corner of every scene has its place', !bad.length, { bad: bad.slice(0, 6), things_kB: [Math.round(kb.reduce((a, b) => a + b, 0) / kb.length), Math.round(Math.max(...kb))] });
}
// ---- 5. avenues and borders
{
  const caps = spec.settlements.filter((s) => s.kind === 'capital').map((s) => [s.id, spec.roadTrees.filter((t) => t[3] && t[3][0] === t[0] && t[3][1] === t[1] && hyp(t[0] - s.x, t[1] - s.y) < s.size * 0.5 + 1.6).length]); say('an avenue leads to each capital', caps.every((c) => c[1] >= 16), Object.fromEntries(caps));
  const kd = read('world/kingdoms.json').kingdoms, bad = []; const lin = (c) => Math.round(Math.max(0, Math.min(1, c)) * 255); for (const r of regions.regions) for (let ch = 1; ch <= 18; ch++) { const k = kd.find((q) => (q.regions || []).some((g) => g.id === r.id && ch >= g.from && ch <= g.to)), mine = M.ownerOf(r.id, ch); if ((k ? k.id : null) !== mine) bad.push(`${r.id} ${ch}: ${mine}, is ${k && k.id}`); else if (k) { const c = k.banner.primary.rgb, f = M.FLAG[mine]; if (Math.abs((f >> 16) - lin(c[0])) + Math.abs(((f >> 8) & 255) - lin(c[1])) + Math.abs((f & 255) - lin(c[2])) > 6) bad.push(`${mine} colour`); } }
  const pairs = all.filter((s) => s.kind === 'border'); say('the border stones: a pair on each road between two lands, in the colours of their kings', pairs.length >= 20 && !bad.length && pairs.every((s) => s.from !== s.to), { pairs: pairs.length, bad: [...new Set(bad)].slice(0, 6) });
}
// ---- 6. words
{ const no = []; for (const k of Object.keys(KINDS)) { const D = M.SITE_DO[k]; if (!D || !M.SITE_WORDS.en[D.act] || !M.SITE_WORDS.hi[D.act] || (k !== 'border' && (!D.en || !/[\u0900-\u097f]/.test(D.hi || '') || D.en.length > 64))) no.push(k); } for (const r of regions.regions) if (!M.SITE_LANDS[r.id]) no.push(r.id); say('words in both languages', !no.length, no); }

if (process.env.SITES_PICS) await page();
if (process.env.SITES_FRAMES) await frames();
console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);

// ---------------------------------------------------------------- in the page
async function page() {
  const { serve } = await import('./serve.mjs'), require = createRequire(import.meta.url), OUT = path.join(HERE, 'out/sites'); fs.mkdirSync(OUT, { recursive: true }); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
  const step = process.env.SITES_STEP || '0', kinds = (process.env.SITES_KINDS || Object.keys(KINDS).join(',')).split(','), nights = process.env.SITES_NIGHT === 'all' ? kinds : (process.env.SITES_NIGHT || 'well,shrine,caravan,kiln,hermit,pyre,watch,yajna,soldiers,charcoal,rest,honey,border').split(',').filter((k) => kinds.includes(k)), nth = +(process.env.SITES_NTH || 0);
  const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await (await b.newContext({ viewport: { width: 960, height: 432 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })).newPage(), E = (f, a) => pg.evaluate(f, a); pg.setDefaultTimeout(300000);
  pg.on('pageerror', (e) => { say('no error in the page', false, String(e).slice(0, 300)); }); pg.on('console', (m) => { if (/roadside|land part|site/i.test(m.text()) && /error|warn/.test(m.type())) { failed++; console.log('FAIL console ' + m.text().slice(0, 400)); } });
  await pg.goto(`http://127.0.0.1:${s.address().port}/?q=phone&step=${step}&title=0&skipintro=1&events=0&encounters=0&dynres=0`); await pg.waitForFunction(() => window.__preview && window.__preview.ready && window.__preview.game && window.__preview.land, null, { polling: 400 });
  await E(() => { const P = window.__preview; if (P.ui && P.ui.skipToPlay) P.ui.skipToPlay(); window.__g = P.game._game; window.__s = window.__g.world.land.parts.on.sites.testApi(); window.__f = (n = 1) => new Promise((ok) => { const go = () => (n-- > 0 ? requestAnimationFrame(go) : ok()); go(); }); window.__info = () => { const R = P.three.look.T && (P.three.renderer || (P.three.look && P.three.look.T.renderer)) || P.three.look.renderer; return R ? [R.info.render.calls, R.info.render.triangles] : null; }; });
  const rows = [], costs = [];
  for (const [hour, list] of [[+(process.env.SITES_HOUR || 9), kinds], [21.5, nights]]) {
    await E((h) => window.__g.setHour ? window.__g.setHour(h) : window.__preview.game.setHour(h), hour);
    for (const kind of list) {
      const at = await E(([k, n]) => window.__s.find(k, n), [kind, nth]); if (!at) { say(`${kind}: one stands in the open land`, false); continue; }
      // he rides up on the road, 24 m before it
      const r = await E(async (at) => {
        const g = window.__g, f = window.__f, c = Math.cos(at.rot), s = Math.sin(at.rot), pt = (x, z) => ({ x: at.x + (x * c + z * s) / 1000, y: at.y + (x * s - z * c) / 1000 }), stand = pt(-15, at.R + (at.kind === 'border' ? -4 : 3.5)), t0 = performance.now(); window.__pt = pt;
        g.placeHero(g.onGround(g.kmToF0(stand)), 0); if (g.world.land) await g.world.land.ready(g.f0ToKm(g.heroF0()), 60000).catch(() => {}); g.placeHero(g.onGround(g.kmToF0(stand)), 0); const L = () => window.__s.live().find((l) => l.id === at.id); while (performance.now() - t0 < 90000 && !(L() && L().show >= 1)) await f(3); await f(20); const to = at.night ? 0 : 1, t1 = performance.now(); while (performance.now() - t1 < 20000 && L() && L().day !== to) await f(3);          // (at dusk they fade out over some seconds)
        return { live: L(), ms: Math.round(performance.now() - t0) };
      }, { ...at, night: hour > 18 });
      const cam = async (from, look, h, th) => E(async ([a, l, h, th]) => { const g = window.__g, w = (p, up) => { const q = window.__pt(p[0], p[1]), v = g.sceneOf(g.onGround(g.kmToF0(q))); v.y += up; return v; }; g.camOverride = () => ({ pos: w(a, h), look: w(l, th) }); await window.__f(14); }, [from, look, h, th]);
      const L = r.live; if (!L || L.show < 1) { say(`${kind}: it is there`, false, r); continue; } const n = `${kind}_${hour > 18 ? 'night' : 'day'}`; await cam([-13, at.R + (kind === 'border' ? -5 : 4.5)], [0, -1], 2.7, 1.0); await pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 86 }); if (process.env.SITES_CLOSE) { await cam([3.5, kind === 'border' ? -1 : at.R + 0.8], [0, kind === 'border' ? 5 : -1.2], 1.75, 0.8); await pg.screenshot({ path: path.join(OUT, n + '_close.jpg'), type: 'jpeg', quality: 86 }); }
      rows.push({ kind, hour, ms: L.ms, tris: L.tris, kb: Math.round(L.bytes / 1024), people: L.people, missing: L.missing, day: L.day, sit: L.sit }); if (hour > 18) continue;
      // (the same instant drawn with it and without it: nothing else changes between the two)
      const cost = await E((id) => new Promise((ok) => { const L = window.__preview.three.look, was = L.render, R = window.__preview.three.renderer; L.render = function (...a) { const v = was.apply(L, a); L.render = was; const q = () => { was.call(L, 0, a[1], a[2]); was.call(L, 0, a[1], a[2]); return [R.info.render.calls, R.info.render.triangles]; }; const A = q(); window.__s.show(id, false); const B = q(); window.__s.show(id, true); ok([A[0] - B[0], A[1] - B[1], A[0], A[1]]); return v; }; setTimeout(() => ok(null), 60000); }), at.id); if (cost) costs.push([kind, ...cost]);
      // on foot to what there is to do: the button, the word that comes; and nobody walks through the middle of its things
      const u = await E(async (id) => { const g = window.__g, L = window.__s.live().find((l) => l.id === id); g.camOverride = null; let ok = null; for (const [dx, dy] of [[0, 0], [0.0012, 0], [-0.0012, 0], [0, 0.0012], [0, -0.0012], [0.0017, 0.0012], [-0.0017, -0.0012]]) if (!window.__s.bumpAt(L.use[0] + dx, L.use[1] + dy)) { ok = [L.use[0] + dx, L.use[1] + dy]; break; } if (!ok) return { shut: true }; g.placeHero(g.onGround(g.kmToF0({ x: ok[0], y: ok[1] })), 0); await window.__f(25); const prompt = window.__s.prompt(), shown = g.hud.lastPrompt, d0 = g.progress.dharma; const used = window.__s.use(); await window.__f(4); const solids = window.__s.solids(id); return { prompt, shown, used, dharma: g.progress.dharma - d0, solids: solids.length }; }, at.id); say(`${kind}: one button does what there is to do`, !!(u.prompt && u.used && u.shown), u);
    }
  }
  { const n = rows.filter((r) => r.hour > 18), wrong = n.filter((r) => r.day !== 0).concat(rows.filter((r) => r.hour < 18 && r.day !== 1)); if (n.length) say('at night those of the fields and the shops are at home', !wrong.length && n.every((r) => r.day === 0) && rows.filter((r) => r.hour < 18).every((r) => r.day === 1), wrong.map((r) => `${r.kind} ${r.hour}: ${r.day}`)); }
  { const up = rows.filter((r) => r.sit > 0.98).map((r) => `${r.kind} ${r.sit.toFixed(2)}`); say('who sits sits on the ground (his head at most a metre up: the hem of the cloth once held them in the air)', !up.length && (!process.env.CI || rows.some((r) => r.sit > 0.5) || rows.length < 6), { high: up, sitters: rows.filter((r) => r.sit > 0).map((r) => +r.sit.toFixed(2)) }); }
  say('every person and animal of the scenes is there', rows.every((r) => !r.missing), rows.filter((r) => r.missing)); const mid = (k) => Math.round(rows.reduce((n, r) => n + r[k], 0) / rows.length), top = (k) => Math.max(...rows.map((r) => r[k])); console.log('SCENES ' + rows.map((r) => `${r.kind}${r.hour > 18 ? '*' : ''} ${r.tris}t ${r.kb}kB ${r.ms}ms`).join('; '));
  if (costs.length) { const c = costs.map((q) => q[1]), t = costs.map((q) => q[2]); console.log('COST (draws, triangles of the scene; of the whole picture) ' + costs.map((q) => q.join(' ')).join('; ')); say('a scene costs 2 draws, 4 at the most (each of its passes counted)', Math.max(...c) <= 4, { middle: +(c.reduce((a, b) => a + b, 0) / c.length).toFixed(1), most: Math.max(...c), tris: Math.max(...t) }); }
  say('memory of a scene: 450 kB at the most', top('kb') <= 450, { middle: mid('kb'), most: top('kb'), ms: [mid('ms'), top('ms')] }); await b.close(); s.close?.();
}

// ---------------------------------------------------------------- a ride past them on a small phone's page: how long it is held up, without them and with them, twice
async function frames() {
  await (await import('./phone_page.mjs')).phonePage(); const { open, ride, sleep } = await import('./measure_smooth.mjs'), { watch, NO_PAINT } = await import('./long_frames.mjs');
  const x = await open({ step: '', ram: 2, query: '&title=1&stream=1', demand: false, mem: false, init: NO_PAINT, throttle: process.env.SITES_FRAMES === 'names' ? 4 : 1 }), { E } = x; await x.page.waitForFunction(() => window.__preview.perf.marks.all, null, { polling: 500 }); await x.page.touchscreen.tap(400, 180);
  await E(() => { window.__preview.three.renderer.debug.checkShaderErrors = false; window.__preview.ui.skipToPlay(); window.__s = window.__preview.game._game.world.land.parts.on.sites.testApi(); }); await sleep(12000);
  const way = await E(() => window.__s.stretch(6)); console.log('WAY', way && way.road, way && way.len.toFixed(2), 'km', way && way.kinds.join(' ')); if (!way) { say('a stretch of road to ride', false); return; }
  await E(ride, [way.pts, 7, 250]); await sleep(3000); const out = { without: [], with: [] };
  // (SITES_FRAMES=names: on a processor four times slower, what the long ones were busy with)
  if (process.env.SITES_FRAMES === 'names') { for (const k of ['without', 'with']) { await E((v) => window.__s.off(v), k === 'without'); await sleep(4000); const w = await watch(x.cdp, E, () => E(ride, [way.pts, 7, 700])); console.log('NAMES', k, JSON.stringify({ over50: w.over50, over100: w.over100, worst: w.worst })); for (const t of w.tasks) console.log('  ', t.ms, t.js, t.what.slice(0, 600)); console.log('   by', w.by.join(', ')); } await x.close(); return; }
  for (const k of ['without', 'with', 'without', 'with']) { await E((v) => window.__s.off(v), k === 'without'); await sleep(2500); const n0 = await E(() => window.__s.log().length), w = await watch(x.cdp, E, () => E(ride, [way.pts, 7, 400]), x); w.made = (await E(() => window.__s.log().length)) - n0; out[k].push(w); console.log('RIDE', k, JSON.stringify(w)); }
  const long = (l) => l.reduce((a, w) => a + w.x4.over100, 0) / l.length, worst = (l) => Math.max(...l.map((w) => w.worst[0] || 0)), made = out.with.reduce((a, w) => a + w.made, 0);
  say('a ride past six scenes: made in small steps, hardly a stop more than without them', made >= 6 && long(out.with) <= long(out.without) + 1.5 * way.kinds.length && worst(out.with) <= Math.max(60, worst(out.without) + 25), { made, over100_without: long(out.without), over100_with: long(out.with), worst_without: worst(out.without), worst_with: worst(out.with) }); await x.close();
}
