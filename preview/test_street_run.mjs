// What a street of Hastinapura costs a phone while the hero really runs through it: the key is pushed, he goes along the game's own ways, nobody sets him down on the way (a hero who was
// set down every 9 m gave 134 draws and 611,000 triangles before the palace, one who runs 109 and 420,000).  Every 5 s of the game the same instant is drawn twice: as it is, with who makes it
// (houses, ground, goods, people, beasts, shadows ...), and with what gives no dot left out, as render/town_hidden.js does in scenes: what the same looking away would save here, and how long
// a look takes the processor.  The sun's map is drawn in every second picture: of two the heavier counts.  Not one of the gate tests: it measures.
// The limits of the worst picture: step 0 105 draws and 495,000 triangles, step 1 99 and 450,000 (LIMIT=0: only the numbers; LIMIT=105: so many draws
// and 495,000 triangles, at any step; anything else is refused).  A walk that is known to be heavier has a limit of its own (known_points.mjs), but not where LIMIT is given.
//   WALKS=0,1,2,3 (palace gate, west gate, royal road, Sura's house) STEP=0 SECS=80 node test_street_run.mjs       pictures: out/street_run/, the heaviest and every fifth, a: as it is, b: looked away
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { serve } from './serve.mjs'; import { known, tellKnown } from './known_points.mjs';
const OUT = path.join(import.meta.dirname, 'out', 'street_run'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); } }
const L = (x) => 'loc_hastina' + x, ALL = [['palace gate', L('pura_palace_gate'), [L('_royal_road')]], ['west gate', L('pura_west_gate_east'), [L('_royal_road')]], ['royal road', L('_royal_road'), [L('pura_palace_gate')]], ["Sura's house", L('pura_sura_house'), ['loc_market_lane', L('pura_water_gate')]]];
const WALKS = (process.env.WALKS || '0,1,2,3').split(',').map(Number), STEP = process.env.STEP || '0', SECS = +(process.env.SECS || 80), LIMIT = process.env.LIMIT ?? '', MOST = LIMIT > 0 ? [+LIMIT, 495000] : STEP === '0' ? [105, 495000] : [99, 450000], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (LIMIT !== '' && !/^(0|[1-9]\d*)$/.test(LIMIT)) { console.log(`FAILED: LIMIT=${LIMIT} is no number of draws`); process.exit(1); }
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
const med = (l) => l.slice().sort((x, y) => x - y)[l.length >> 1];
for (const w of WALKS) {
  const [name, from, to] = ALL[w], page = await (await b.newContext({ viewport: { width: 800, height: 360 }, isMobile: true, hasTouch: true })).newPage(); page.setDefaultTimeout(300000); page.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', String(e.stack || e).slice(0, 300)); }); const E = (f, a) => page.evaluate(f, a);
  await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&step=${STEP}&title=0&events=0&encounters=0&dynres=0&city=on`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 300 });
  await E(async ([from, to]) => {
    const P = window.__preview, g = P.game._game, T = P.three, R = T.renderer, H = T.townHidden, K = T.look, A = g.location(from), F = async (n) => { for (let i = 0; i < n; i++) await new Promise((q) => requestAnimationFrame(q)); };
    P.ui.skipToPlay && P.ui.skipToPlay(); P.placeKm(A.x, A.y, null, 0); if (g.world.land) await g.world.land.ready({ x: A.x, y: A.y }, 30000).catch(() => {}); await F(60);
    let at = g.f0ToKm(g.heroF0()); const way = []; for (const id of to) { const q = g.location(id), k = { x: q.x, y: q.y }, c = g.sys.ways.whole(at, k, false); for (const p of c || [k]) way.push(p); at = k; }
    const W = window.__walk = { way: way.map((p) => g.kmToF0(p)), i: 0, t: 0, next: 2, m: 0, stuck: 0, side: 0, rows: [], over: false, planned: way.length, looks: [] };
    const owners = () => { const own = new Map(); for (const n of g.npcs.values()) if (n.obj) own.set(n.obj, 'people'); own.set(g.c.hero.obj, 'hero'); return own; };
    const KIND = [[/^(city_|feet_patches|person)/, 'people'], [/^near_animals|^sky_life/, 'beasts'], [/^(near_props|set:|dress|kit|prop_|joined|land_roadside|land_boats)/, 'goods'], [/^(ground$|ground_layers|land_ground|land_chunk|land_road|road_edge|land_far$|land_water|land$|water|river)/, 'ground'], [/^(near_trees|trees|land_trees|land_far_trees|green|land_cover|land_logs|ground_life)/, 'plants'], [/^(static|land_town|town_|landmarks)/, 'houses'], [/^(sky|sun|clouds|stars|dust|foot_dust|smoke|banners|night)/, 'sky'], [/^(held_|star_|mission$|curio)/, 'things of the game']], other = window.__other = {};
    const kind = (o, own) => { const names = []; for (let p = o; p; p = p.parent) { if (own.has(p)) return own.get(p); if (p.name) names.push(p.name); } for (const n of names) for (const [re, k] of KIND) if (re.test(n)) return k; const k = names.slice(0, 3).join('<') || o.type; other[k] = (other[k] || 0) + 1; return 'other'; };
    const was = K.render, own0 = R.renderBufferDirect;
    // one instant: two drawings one after the other (the sun's map is drawn in every second one)
    const twice = (a) => { const own = owners(), n = {}, pics = []; let sun = 0; R.renderBufferDirect = function (cam, sc, geo, mat, o, grp) { const I = this.info.render, c0 = I.calls, t0 = I.triangles; own0.call(this, cam, sc, geo, mat, o, grp); const k = cam && cam.isPerspectiveCamera ? kind(o, own) : 'shadows', e = n[k] || (n[k] = [0, 0]); if (cam && !cam.isPerspectiveCamera) sun++; e[0] += (I.calls - c0) / (k === 'shadows' ? 1 : 2); e[1] += (I.triangles - t0) / (k === 'shadows' ? 1 : 2); };
      try { for (let i = 0; i < 2; i++) { was.call(K, 0, a[1], a[2]); pics.push([R.info.render.calls, R.info.render.triangles]); } } finally { R.renderBufferDirect = own0; } for (const k in n) n[k] = n[k].map(Math.round); return { calls: Math.max(...pics.map((p) => p[0])), tris: Math.max(...pics.map((p) => p[1])), without_sun: Math.min(...pics.map((p) => p[0])), n }; };
    K.render = function (...a) {
      const v = was.apply(K, a); if (!W.want || W.busy) return v; W.want = false; W.busy = true; const I = R.info.render, keep = [I.calls, I.triangles], as = twice(a); W.pic = R.domElement.toDataURL('image/jpeg', 0.75);
      const read = R.readRenderTargetPixelsAsync; R.readRenderTargetPixelsAsync = function (rt, x, y, w, h, px) { this.readRenderTargetPixels(rt, x, y, w, h, px); return Promise.resolve(px); };          // (the answer at once, for this very instant)
      T.camera.getWorldDirection(H.d); T.camera.getWorldPosition(H.now); H.on = true; const n0 = H.stats.ms.length; try { H.look(g.world, T.camera); } finally { R.readRenderTargetPixelsAsync = read; }
      Promise.resolve().then(() => {}).then(() => {}).then(() => {
        const less = twice(a), hid = H.stats.hidden, pic2 = R.domElement.toDataURL('image/jpeg', 0.75), hole = H.missing ? H.missing(g.world, T.camera) : null; H.show(g.world, T.camera); H.on = false; I.calls = keep[0]; I.triangles = keep[1];
        W.rows.push({ t: Math.round(W.t), m: Math.round(W.m), v: +g.state.speed.toFixed(1), as, less, hid, dots: hole && hole.dots, ms: +(H.stats.ms.at(-1) || 0).toFixed(1), heavy: !!T.crowd.heavy, off: H.stats.off, pics: [W.pic, pic2] }); W.busy = false;
      }); return v;
    };
    // the feet: the way ahead in the middle of the picture, as a player turns it; who is held goes round
    let last = g.heroF0(); const step0 = g.step.bind(g); g.step = (dt) => { const r = step0(dt); if (W.over || !W.go) return r; const h = g.heroF0(), d = Math.hypot(h.x - last.x, h.z - last.z); last = h; W.m += d; W.t += dt;
      while (W.i < W.way.length && Math.hypot(W.way[W.i].x - h.x, W.way[W.i].z - h.z) < 2.5) W.i++; if (W.i >= W.way.length) { W.over = 'arrived'; return r; }
      W.stuck = d < 0.5 * dt ? W.stuck + dt : 0; if (W.stuck > 1) { W.side = 1.2; W.turn = -(W.turn || 1); W.stuck = 0; W.held = (W.held || 0) + 1; } if (W.side > 0) W.side -= dt;
      const q = W.way[W.i], want = Math.atan2(q.x - h.x, q.z - h.z) + (W.side > 0 ? W.turn * 1.2 : 0); let a = want - g.state.camYaw; a = Math.atan2(Math.sin(a), Math.cos(a)); g.state.camYaw += Math.max(-2 * dt, Math.min(2 * dt, a)); if (W.t >= W.next) { W.next += 5; W.want = true; } return r; };
    if (g.state.mode !== undefined) W.mode = g.state.mode;
  }, [from, to]);
  await E(() => { window.__walk.go = true; }); await page.keyboard.down('KeyW'); if (process.env.RUN !== '0') await page.keyboard.down('ShiftLeft');
  for (const T0 = Date.now(); Date.now() - T0 < 420000;) { await sleep(1000); if (await E((S) => { const W = window.__walk; return W.over || W.t > S; }, SECS)) break; }
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); await sleep(500);
  const W = await E(() => { const W = window.__walk, q = window.__preview.quality(); return { rows: W.rows, t: W.t, m: W.m, over: W.over, held: W.held || 0, planned: W.planned, step: q.step, other: window.__other }; }), R = W.rows; if (R.length < 6) bad++;
  const line = (f) => { const c = R.map((r) => f(r).calls), t = R.map((r) => f(r).tris); return `middle ${med(c)} / ${Math.round(med(t) / 1000)}k, worst ${Math.max(...c)} / ${Math.round(Math.max(...t) / 1000)}k, over 99 draws ${c.filter((x) => x > 99).length}, over 495k ${t.filter((x) => x > 495000).length}`; };
  console.log(`${R.length >= 6 ? 'PASS' : 'FAIL'} ${name}, step ${W.step}: ${R.length} pictures, ${Math.round(W.m)} m in ${Math.round(W.t)} s (${(W.m / W.t).toFixed(1)} m/s), held ${W.held} times, ${W.over || 'time up'}, way of ${W.planned} points`);
  console.log(`      as it is:  ${line((r) => r.as)}`); console.log(`      looked away: ${line((r) => r.less)}; pieces out ${med(R.map((r) => r.hid))}, dots missing at worst ${Math.max(...R.map((r) => r.dots ?? 0))}, one look ${med(R.map((r) => r.ms))} ms, worst ${Math.max(...R.map((r) => r.ms))} ms${R[0] && R[0].off ? ' OFF ' + R[0].off : ''}`);
  const kinds = [...new Set(R.flatMap((r) => [...Object.keys(r.as.n), ...Object.keys(r.less.n)]))], tell = (f) => kinds.map((k) => { const c = R.map((r) => (f(r).n[k] || [0, 0])[0]), t = R.map((r) => (f(r).n[k] || [0, 0])[1]); return [k, med(c), Math.round(med(t) / 1000), Math.max(...c), Math.round(Math.max(...t) / 1000)]; }).sort((x, y) => y[2] - x[2]).map(([k, c, t, C, X]) => `${k} ${c}/${t}k (${C}/${X}k)`).join(' · ');
  console.log('      who, middle (worst): ' + tell((r) => r.as)); console.log('      who, looked away:    ' + tell((r) => r.less)); if (Object.keys(W.other).length) console.log('      other: ' + JSON.stringify(W.other).slice(0, 400));
  if (LIMIT !== '0' && R.length) { const c = Math.max(...R.map((r) => r.as.calls)), t = Math.max(...R.map((r) => r.as.tris)), now = [c, Math.ceil(t / 1000)], over = c > MOST[0] || t > MOST[1], old = over && LIMIT === '' && known('street_run', name, STEP, now), ok = !over || old; if (!ok) bad++; if (old) tellKnown('street_run', name, STEP, now); else console.log(`${ok ? 'PASS' : 'FAIL'} ${name}, step ${W.step}: the worst picture is at most ${MOST[0]} draws and ${MOST[1] / 1000},000 triangles: ${c} / ${Math.round(t / 1000)}k`); }
  const worst = R.slice().sort((x, y) => y.as.tris - x.as.tris)[0]; if (worst) console.log('      heaviest: ' + JSON.stringify({ t: worst.t, m: worst.m, calls: worst.as.calls, tris: worst.as.tris, who: worst.as.n, looked_away: [worst.less.calls, worst.less.tris], people_simplified_for_weight: worst.heavy }));
  for (const r of R) console.log(`        ${r.t} s ${r.m} m ${r.v} m/s: ${r.as.calls}/${Math.round(r.as.tris / 1000)}k -> ${r.less.calls}/${Math.round(r.less.tris / 1000)}k  out ${r.hid} dots ${r.dots} heavy ${r.heavy}`);
  R.forEach((r, i) => { if (r === worst || i % 5 === 1) r.pics.forEach((x, k) => fs.writeFileSync(path.join(OUT, `${w}_step${STEP}_${String(r.t).padStart(2, '0')}s${r === worst ? '_heaviest' : ''}_${k ? 'b_looked_away' : 'a_as_it_is'}.jpg`), Buffer.from(x.split(',')[1], 'base64'))); });
  await page.context().close();
}
await b.close(); s.close?.(); console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
