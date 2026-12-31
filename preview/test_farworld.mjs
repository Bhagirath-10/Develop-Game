// The far world (docs/design/27-better-map.md, 5.1 and 5.3, package M4; src/render/farworld.js, land/far_shapes.js, land/far_marks.js):
//   by the land's own numbers (no browser; FAR_ONLY=rules stops there):
//     from every gate of every town and from every 450 m of the king's roads there is something to ride to, at most 6 km away and not hidden by the ground, and what one
//     sees from one town is not what one sees from the next; each mark stands on dry free ground, off the roads, the towns and the places of the missions; its tree is there;
//     each shape fits its room; the hills in large and small squares meet; from one realm nothing of another is seen; the shapes take little memory;
//   in the page (phone tier): from the ghats, the south field and three roads the picture with the far world differs from the one without at the landmark; it takes at most
//     3 draws and 4,500 triangles more in the picture (3,000 on the lite step); what stands there near is not drawn far as well.
//   node preview/test_farworld.mjs     (after: npm run build)     Env: FAR_ONLY=rules   FAR_SEE=x,y/x,y   FAR_STEP=0|1|2
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeSpec, WATER_Y, CLEAR_KM } from './src/land/spec.js';
import { LandFn } from './src/land/height.js';
import { MARKS, CROWNS, GREAT, ROOM, SEE, FINE, MARK, MOST, realmOf, worth, spare } from './src/land/far_marks.js';
import { hillShape, townShape, crownShape, villageShape, markShape } from './src/land/far_shapes.js';
import { layout } from './src/land/towns.js';
import { buildTrees } from './src/land/build.js';
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${d === undefined ? '' : JSON.stringify(d)}`); };
const HERE = path.dirname(fileURLToPath(import.meta.url)), J = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/world', f))), spec = makeSpec(J('regions.json'), J('locations.json')), fn = new LandFn(spec), o = {};

// ---- what is there to be seen: hills (their top), towns (the roof of the king's house), the marks
const THINGS = [];
for (const f of spec.forms) { let b = null; for (const p of f.pts) for (let a = 0; a < 16; a++) for (const r of [0, 0.3, 0.6]) { const x = p[0] + Math.cos(a / 16 * 6.283) * f.r * r, y = p[1] + Math.sin(a / 16 * 6.283) * f.r * r, h = fn.height(x, y); if (!b || h > b.h) b = { x, y, h }; } THINGS.push({ id: f.id, ...b, reach: 6, near: 0.2 }); }
for (const s of spec.settlements) if (CROWNS[s.id] || s.id === 'hastinapura') THINGS.push({ id: s.id, x: s.x, y: s.y, h: (s.h ?? fn.height(s.x, s.y)) + (s.id === 'hastinapura' ? 19 : 46), reach: 6, near: s.size * 0.5 + 0.1 });
for (const m of MARKS) if (!m.ch || m.ch[0] === 1) THINGS.push({ id: m.id, x: m.x, y: m.y, h: fn.height(m.x, m.y) + (m.smoke ? 40 + 20 * m.smoke : m.what === 'none' ? 40 : m.what === 'mast' || m.what === 'banyan' ? 30 : 17), reach: m.smoke ? 6 : MARK - 0.2, near: 0.05 });
function seen(x, y) {
  const e = fn.height(x, y) + 2.4, out = []; for (const c of THINGS) { const d = Math.hypot(c.x - x, c.y - y); if (d > c.reach || d < c.near || realmOf(c.x, c.y) !== realmOf(x, y)) continue; let hill = 0; for (let q = 0.05; q < d - 0.12; q += 0.05) hill = Math.max(hill, (fn.height(x + (c.x - x) * q / d, y + (c.y - y) * q / d) - e) / (q * 1000));
    const v = ((c.h - e) * (1 + 0.5 * Math.min(1, Math.max(0, (d - 0.9) / 2.7))) / (d * 1000) - hill) * 57.3; if (v > 0.4) out.push([c.id, +v.toFixed(1), d]); } return out.sort((a, b) => b[1] - a[1]);          // (0.4 degrees: 9 of the 1080 lines of a phone)
}
{
  const none = [], by = {}; for (const s of spec.settlements) if (s.walled) { const S = s.wallS + 0.03, all = new Map(); let gates = 0; for (const [n, dx, dy] of [['north', 0, S], ['east', S, 0], ['south', 0, -S], ['west', -S, 0]]) { const L = seen(s.x + dx, s.y + dy).filter((q) => q[0] !== s.id); if (L.length) gates++; else none.push([s.id, n]); for (const q of L) all.set(q[0], Math.max(all.get(q[0]) || 0, q[1])); } by[s.id] = [...all].sort((a, b) => b[1] - a[1]).slice(0, 3).map((q) => q[0]); if (gates < 3) none.push([s.id, 'three gates of four see nothing']); }
  // (the west gate of Prasthala looks up the slope of its own mountain, with the snow over it)
  check(`from the gates of all ${Object.keys(by).length} towns one sees something to ride to`, none.filter((q) => q[0] !== 'prasthala' || q[1] !== 'west').length === 0, none);
  const K = Object.entries(by), same = []; for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) if (K[i][1].join() === K[j][1].join()) same.push([K[i][0], K[j][0]]); check('and not the same things from any two towns', !same.length, same.length ? same : by.hastinapura);
  let n = 0; const gap = [], few = []; for (const r of spec.roads) if (r.cls === 'kings_road') { const marks = new Set(); let D = 0, k = 0; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; D < L; D += 0.45) { const x = a[0] + (b[0] - a[0]) * D / L, y = a[1] + (b[1] - a[1]) * D / L; if (x < -0.5 || y < -0.5 || x > 23 || y > 16 || (x > 16 && x < 18)) continue; const q = seen(x, y); n++; k++; if (!q.length) gap.push([r.id, +x.toFixed(1), +y.toFixed(1)]); else marks.add(q[0][0]).add((q[1] || q[0])[0]); } D -= L; } if (k > 5 && marks.size < 3) few.push([r.id, [...marks]]); }
  // (in the pass of the Trigartas the walls of the pass are what one sees)
  check(`along the king's roads something is always in view (${n} places)`, gap.length <= 2, gap); check('and it changes on the way', !few.length, few);
}
// ---- each mark's ground, its tree
{
  const no = []; for (const m of MARKS) { fn.sample(m.x, m.y, o); if (m.what === 'none') continue; const w = []; if (o.h < WATER_Y + 0.8) w.push('wet'); if (o.road > 0.01) w.push('road'); if (o.town > 0.05) w.push('town'); if (o.tile) w.push('tile'); if (fn.clearDist(m.x, m.y) < CLEAR_KM + 0.015) w.push('mission place'); for (const s of spec.settlements) if (Math.hypot(s.x - m.x, s.y - m.y) < s.size * 0.5) w.push(s.id); if (w.length) no.push([m.id, w]); }
  check(`the ${MARKS.length} marks stand on dry free ground`, !no.length, no); check('each has a name of its own', new Set(MARKS.map((m) => m.id)).size === MARKS.length);
  const lost = []; for (const [x, y, sc] of GREAT) { const X = Math.floor(x), Y = Math.floor(y), T = buildTrees(fn, X, Y, 0.014, 2600); let ok = false; for (let i = 0; i < T.length; i += 6) if (Math.hypot(T[i] - (x - X) * 1000, T[i + 2] + (y - Y) * 1000) < 0.5 && Math.abs(T[i + 3] - sc) < 0.01) ok = true; if (!ok) lost.push([x, y]); } check(`its great tree stands there near as well (${GREAT.length})`, !lost.length, lost);
  const C = Object.values(CROWNS).map((c) => c.join()); check('no two towns have the same roof and flag', new Set(C).size === C.length);
}
// ---- the shapes
{
  let v = 0, ix = 0; for (const [k, a, b] of Object.values(ROOM)) { v += k * a; ix += k * b; } const kB = Math.round((v * 20 + ix * 2) / 1024); check('all pieces together take less than 1 MB', kB < 1024 && v < 65536, { kB, corners: v });
  const big = [], fits = (k, s, id) => { if (s && (s.pos.length / 3 > ROOM[k][1] || s.idx.length > ROOM[k][2] || s.pos.some((q) => !Number.isFinite(q)))) big.push([k, id, s.pos.length / 3, s.idx.length]); }; let hills = 0, t0 = performance.now();
  for (let Y = 0; Y < 16; Y++) for (let X = 0; X < 23; X++) for (const segs of [16, 8]) { const s = hillShape(fn, X, Y, segs); if (s) hills++; fits(segs === 16 ? 'fine' : 'hill', s, [X, Y]); } const ms = (performance.now() - t0) / 16 / 23 / 2; let most = 0;
  for (const s of spec.settlements) { const t = performance.now(), p = layout(s, 14, spec.spots, (x, y) => fn.height(x, y), (x, y) => fn.sample(x, y, o).road), base = s.h ?? fn.height(s.x, s.y); if (s.walled) { const T = townShape(p.items, base); fits('town', T.shape, s.id); if (CROWNS[s.id]) fits('crown', crownShape(...CROWNS[s.id], T.house, base).shape, s.id); } else fits('small', villageShape(p.items, (x, y) => fn.height(s.x + x / 1000, s.y + y / 1000)), s.id); most = Math.max(most, performance.now() - t); }
  for (const m of MARKS) for (const t of [true, false]) fits('small', markShape(m, 4, t), m.id); check(`each shape fits its room (${hills} of the land, ${spec.settlements.length} places)`, hills > 100 && !big.length, { big: big.slice(0, 6), msASquare: +ms.toFixed(2), msAPlace: +most.toFixed(0) });
  // the edge of a fine square lies on that of the coarse one beside it
  let off = 0, m = 0; for (const [X, Y] of [[0, 6], [4, 6], [18, 3], [20, 9]]) { const a = hillShape(fn, X, Y, 16), b = hillShape(fn, X + 1, Y, 8); if (!a || !b) continue; const E = (s, x) => { const q = new Map(); for (let i = 0; i < s.pos.length; i += 3) if (Math.abs(s.pos[i] - x) < 0.01) { const k = Math.round(-s.pos[i + 2]); q.set(k, Math.max(q.get(k) ?? -99, s.pos[i + 1])); } return q; }, A = E(a, 1000), B = E(b, 0); for (const [k, h] of B) if (A.has(k)) { m++; off = Math.max(off, Math.abs(A.get(k) - h)); } } check('large and small squares meet without a slit', m > 10 && off < 5, { points: m, off: +off.toFixed(2) });
}
// ---- whichever way he looks, the hills he sees stay within the triangles of one picture (from 350 places; towns and villages: in the page)
{
  const kept = new Map(), hs = (X, Y, n) => { const k = X + ',' + Y + ',' + n; if (!kept.has(k)) kept.set(k, hillShape(fn, X, Y, n)); return kept.get(k); }, over = []; let cut = 0;
  for (const lite of [false, true]) for (let y = 1; y < 16; y++) for (let x = 0.5; x < 23; x++) {
    const L = []; for (let Y = Math.floor(y - 7); Y < y + 7; Y++) for (let X = Math.floor(x - 7); X < x + 7; X++) { const d = Math.hypot(X + 0.5 - x, Y + 0.5 - y); if (d > SEE || realmOf(X + 0.5, Y + 0.5) !== realmOf(x, y) || Math.max(Math.abs(X - Math.floor(x)), Math.abs(Y - Math.floor(y))) <= 1) continue; const q = hs(X, Y, !lite && d < FINE ? 16 : 8); if (!q) continue; const w = worth(q.top, q.low, fn.height(x, y) + 3, d, lite); if (w > 1) L.push({ az: Math.atan2(X + 0.5 - x, Y + 0.5 - y), half: Math.atan2(0.7, d), tris: q.idx.length / 3, w }); }
    const most = lite ? 1500 : 2500, out = spare(L, most); if (out.size) cut++; for (let i = 0; i < 24; i++) { let n = 0; for (const p of L) { let d = Math.abs(p.az - i / 24 * Math.PI * 2) % (Math.PI * 2); if (d > Math.PI) d = Math.PI * 2 - d; if (!out.has(p) && d < 0.8 + p.half) n += p.tris; } if (n > most) over.push([x, y, lite, n]); }
  }
  check(`between many hills the least stay away, and no way he looks has more than its limit (${cut} places had)`, cut > 20 && !over.length && MOST.full <= 4500 && MOST.lite <= 3000, over.slice(0, 5));
}
if (process.env.FAR_SEE) for (const v of process.env.FAR_SEE.split('/')) { const [x, y] = v.split(',').map(Number); console.log(v, 'ground', fn.height(x, y).toFixed(1), JSON.stringify(seen(x, y).slice(0, 7).map((q) => [q[0], q[1], +q[2].toFixed(1)]))); }          // (what one sees from a place)
if (process.env.FAR_ONLY === 'rules') { console.log(bad ? `FARWORLD: ${bad} FAILED` : 'FARWORLD: ALL PASSED'); process.exit(bad ? 1 : 0); }

// ---- in the page
const { serve } = await import('./serve.mjs'), require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(HERE, 'out', 'farworld'); fs.mkdirSync(OUT, { recursive: true }); const step = Number(process.env.FAR_STEP || 0);
// where he stands, the thing he looks at (THINGS); the hour
// (the last two: how many points of the picture it must fill, and how far beside its middle one looks. From the ghats: the citadel of Ahichchhatra, 4.1 km off, between the two wooded hills, which the ground itself draws)
const VIEWS = [['ghats', 9.70, 9.02, 'ahichchhatra', 12, 8, 70], ['khandava', 7.90, 8.75, 'khandava_mist', 12], ['south_field', 9.06, 8.02, 'red_banyan', 12], ['road_kampilya', 13.05, 4.35, 'kampilya', 12], ['road_virata', 3.05, 3.6, 'viratanagara', 12], ['road_indraprastha', 7.45, 7.5, 'indraprastha', 12], ['magadha', 20.0, 13.25, 'chaityaka', 12], ['gate_by_night', 13.05, 4.35, 'kampilya', 23], ['matsya_pass', 0.86, 6.02, 'viratanagara', 12, -1]];
const HORIZON = ['ghats', 'khandava', 'road_kampilya', 'road_virata', 'road_indraprastha', 'magadha'];
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 800, height: 360 } })).newPage(); page.setDefaultTimeout(400000); const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (/shader error|not compiled|land part/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&step=${step}&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 });
await page.evaluate(() => { window.__preview.three.renderer.domElement.classList.add('only-this'); }); await page.addStyleTag({ content: 'body *{visibility:hidden!important} canvas.only-this{visibility:visible!important}' });
for (const [name, x, y, id, hour, least = 12, wide = 22] of VIEWS) {
  const T = THINGS.find((t) => t.id === id), r = await page.evaluate(async ([kx, ky, tx, ty, th, hh, wide]) => {
    const P = window.__preview, W = P.game._game.world, L = W.land, F = L.parts.on.farworld, R = P.three; if (!F) return { none: true }; { const c = P.game.campaign && P.game.campaign(); if (c && c.setHour) c.setHour(hh); else P.game._game.setHour(hh); } const deg = Math.atan2(tx - kx, ty - ky) * 180 / Math.PI; P.placeKm(kx, ky, null, deg); await L.ready({ x: kx, y: ky }); P.placeKm(kx, ky, null, deg); P.face(deg);
    const wait = (n) => new Promise((q) => { const d = P.drawn, t = () => (P.drawn >= d + n ? q() : requestAnimationFrame(t)); t(); }), t0 = performance.now(); let still = 0; while (performance.now() - t0 < 60000 && still < 5) { await new Promise((q) => setTimeout(q, 250)); still = L.worker.busy() || F.need ? 0 : still + 1; } await wait(8); P.placeKm(kx, ky, null, deg); P.face(deg); await wait(8);
    const cv = R.renderer.domElement, two = document.createElement('canvas'); two.width = cv.width; two.height = cv.height; const g = two.getContext('2d', { willReadFrequently: true }), shoot = async () => { R.renderer.autoClear = true; await wait(3); g.drawImage(cv, 0, 0); R.renderer.autoClear = false; return { d: g.getImageData(0, 0, cv.width, cv.height).data }; };
    const lift = 1 + 0.5 * Math.min(1, Math.max(0, (Math.hypot(tx - kx, ty - ky) - 0.9) / 2.7)), v = W.toLocal(tx, ty, 8 + (th - 8) * lift).project(R.camera), v0 = W.toLocal(tx, ty, 12).project(R.camera), px = Math.round((v.x + 1) / 2 * cv.width), top = Math.round((1 - v.y) / 2 * cv.height), foot = Math.round((1 - v0.y) / 2 * cv.height);
    const on = await shoot(); // (its own draws and triangles in this picture; those of the whole picture go up and down with the shadows)
    const M = F.mesh, C = M._multiDrawCount || 0, draws = (M.visible && C > 0) + (F.air.visible && F.air.geometry.instanceCount > 0); let tris = F.air.geometry.instanceCount * 2; for (let i = 0; i < C; i++) tris += M._multiDrawCounts[i] / 3; F.off = true; F.mesh.visible = F.air.visible = false; await wait(12); const no = await shoot(); F.off = false; await wait(12);
    let n = 0, all = 0, warm = 0; for (let j = Math.max(0, top - 2); j <= foot + 2; j++) for (let i = px - wide; i <= px + wide; i++) { const k = (j * cv.width + i) * 4; if (i < 0 || i >= cv.width || j >= cv.height) continue; all++; if (Math.abs(on.d[k] - no.d[k]) + Math.abs(on.d[k + 1] - no.d[k + 1]) + Math.abs(on.d[k + 2] - no.d[k + 2]) > 14) n++; if (on.d[k] - no.d[k] > 20 && on.d[k] - no.d[k] > 1.3 * (on.d[k + 2] - no.d[k + 2])) warm++; }
    const A = F.testApi(), near = A.made.filter((p) => p.shown && p.k.startsWith('t:') && L.towns.places.has(p.k.slice(2))).length; return { n, all, warm, at: [px, top, foot], draws, tris, ms: +A.ms.toFixed(1), pieces: A.pieces, air: A.air, near, made: A.made.map((p) => [p.k, p.x, p.y]) };
  }, [x, y, T.x, T.y, T.h, hour, wide]);
  // the far town stands on land: by day, at dusk and by night, and in a storm's grey air, the picture just below the eye's own height is darker than the sky above the roofs
  if (HORIZON.includes(name)) {
    const h = await page.evaluate(async ([tx, ty]) => {
      const P = window.__preview, G = P.game._game, W = G.world, R = P.three, out = {}, c = P.game.campaign && P.game.campaign(), wait = (n) => new Promise((q) => { const d = P.drawn, t = () => (P.drawn >= d + n ? q() : requestAnimationFrame(t)); t(); });
      const cv = R.renderer.domElement, two = document.createElement('canvas'); two.width = cv.width; two.height = cv.height; const g = two.getContext('2d', { willReadFrequently: true }), k = cv.height / 360;
      for (const [what, hh, air] of [['day', 12], ['dusk', 18], ['night', 23], ['storm', 12, 'storm_far']]) {
        if (c && c.setHour) c.setHour(hh); else G.setHour(hh); G.c.looks.setAir(air || null, true); await wait(14); R.renderer.autoClear = true; await wait(3); g.drawImage(cv, 0, 0); R.renderer.autoClear = false;
        const v = W.toLocal(tx, ty, 0); v.y = R.camera.position.y; v.project(R.camera); const px = (v.x + 1) / 2 * cv.width, row = (1 - v.y) / 2 * cv.height, D = g.getImageData(0, 0, cv.width, cv.height).data;
        const mid = (a, b) => { const L = []; for (let j = Math.round(row + a * k); j <= row + b * k; j++) for (let i = Math.round(px - 90 * k); i <= px + 90 * k; i++) { if (i < 0 || i >= cv.width || j < 0 || j >= cv.height) continue; const q = (j * cv.width + i) * 4; L.push(0.21 * D[q] + 0.72 * D[q + 1] + 0.07 * D[q + 2]); } L.sort((x, y) => x - y); return Math.round(L[L.length >> 1]); };
        out[what] = { land: mid(2, 5), sky: mid(-28, -20) };
      }
      G.c.looks.setAir(null, true); return out;
    }, [T.x, T.y]);
    check(`${name}: under the far town lies land, darker than the sky above it`, Object.values(h).every((q) => q.land < q.sky - 3), h);
  }
  r.other = r.made.filter(([k, X, Y]) => realmOf(...(/^-?\d/.test(k) ? [X + 0.5, Y + 0.5] : [X, Y])) !== realmOf(x, y)).length; delete r.made;
  fs.writeFileSync(path.join(OUT, `${name}.jpg`), await page.screenshot({ type: 'jpeg', quality: 90 }));
  check(`${name}: ${id} stands out of the haze`, r.n > least, r); if (hour > 20) check(`${name}: warm lights burn there`, r.warm > 6, r.warm); check(`${name}: at most 3 draws and ${step ? 3000 : 4500} triangles more`, r.draws <= 3 && r.tris <= (step ? 3000 : 4500), [r.draws, r.tris]); check(`${name}: nothing twice, nothing of another realm`, r.near === 0 && r.other === 0, [r.near, r.other]);
}
check('no page or shader errors', !errs.length, errs);
await b.close(); s.close(); console.log(bad ? `FARWORLD: ${bad} FAILED` : 'FARWORLD: ALL PASSED'); process.exit(bad ? 1 : 0);
