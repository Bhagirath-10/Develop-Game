// Automatic check of the radar (src/ui/radar.js, src/game/nav.js, src/ui/radar_kinds.js): the round mini-map turns
// with the camera (its state and its pixels: the north mark moves round the rim), a way mark makes a GPS route that is
// no shorter than the straight line and goes round the walls (no route point under a roof, no leg through a tile
// collider), the route is planned again as the hero moves, a pretend wanted level (g.heat) draws the watch's search
// circle, the radar looks farther when the hero goes fast, the pause map shows the route; the draw cost is measured.
// Desktop (1280 x 720, ?q=low) and a phone held sideways (Pixel 7 landscape).
//   node preview/test_radar.mjs            (after: npm run build)      Env: RADAR_ONLY=desktop|phone
// Writes preview/out/radar/report.json and the pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('RADAR_ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'radar');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), runs: {} };
let failed = false, passes = 0;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function run(name, opts, query) {
  const R = { checks: [], errors: [], console: [], shots: [], perf: {} };
  report.runs[name] = R;
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; else passes++; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 300) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded with the radar', loadErr.length === 0 && (await E(() => !!window.__preview.radar)), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const RS = () => E(() => window.__preview.radar.state());
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  // (pics: at least so many pictures too.  The first line is about 0.7 s of work at 5 ms a picture, 130 to 250 pictures: 4 to 8 s for a
  // player, but a page of one picture a second had made 100 when its two minutes were over)
  const until = async (what, fn, ms = 60000, pics = 0, also = null) => {          // (also: what counts too when the time is over)
   
    const end = Date.now() + ms * (process.env.CI ? 3 : 1), last = Date.now() + 900000, f0 = await E(() => window.__preview.frames);
    for (;;) { const s = await RS(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end && ((await E(() => window.__preview.frames)) - f0 >= pics || Date.now() > last)) { if (also && await also()) return s; check(what, false, { R: s.R, speed: s.speed, pictures: (await E(() => window.__preview.frames)) - f0, heading: s.heading, route: s.route && s.route.length, planning: s.planning, nav: s.nav }); return s; } await frames(1); }
  };
  const shot = async (file, note) => {
    await frames(2);
    const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note });
    // the mini-map's own canvas, full size, to look at closely
    const url = await E(() => document.getElementById('minimap').toDataURL('image/png'));
    const g = path.join(OUT, `${name}_${file}_minimap.png`); fs.writeFileSync(g, Buffer.from(url.split(',')[1], 'base64')); R.shots.push({ file: path.relative(HERE, g), note: note + ' (mini-map canvas)' });
  };
  // counts of pixels near a colour in a box of the mini-map canvas
  const px = (box, rgb, tol = 40) => E(([b, c, t]) => {
    const cv = document.getElementById('minimap'); const d = cv.getContext('2d').getImageData(b[0], b[1], b[2], b[3]).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - c[0]) < t && Math.abs(d[i + 1] - c[1]) < t && Math.abs(d[i + 2] - c[2]) < t) n++;
    return n;
  }, [box, rgb, tol]);
  const W = await E(() => document.getElementById('minimap').width);
  const c = W / 2, rim = c - 4;
  await E(() => { const P = window.__preview; P.setView('follow'); const st = P.state(); window.__home = { x: st.x_km, y: st.y_km }; });
  await frames(4);
  for (const e = Date.now() + 120000; !(await RS()).u && Date.now() < e;) await frames(1);          // (its first picture is drawn: on a phone each 95 ms)
  const U = (await RS()).u, NR = rim - 6.2 * U;          // (U: canvas points of one screen point; the N mark's middle)
  const northBox = (h) => { const x = c - Math.sin(h) * NR, y = c - Math.cos(h) * NR; return [Math.round(x - 15), Math.round(y - 15), 30, 30]; };
  const DARK = [42, 26, 16];

  // ---------------------------------------------------------------- 1. the radar turns with the camera
  step('heading');
  check('the mini-map canvas is round', (await E(() => getComputedStyle(document.getElementById('minimap')).borderRadius)).includes('50%'));
  await E(() => window.__preview.face(0)); await frames(3);
  let s = await until('heading follows a camera to the north', (x) => Math.abs(Math.atan2(Math.sin(x.heading), Math.cos(x.heading))) < 0.25);
  const hN = s.heading; await frames(2);
  const darkN0 = await px(northBox(hN), DARK, 22), darkN0opp = await px(northBox(hN + Math.PI), DARK, 22);
  const pic0 = await E(() => document.getElementById('minimap').toDataURL('image/png').length);
  await E(() => window.__preview.face(90)); await frames(3);
  s = await until('heading follows a camera to the east', (x) => Math.abs(Math.atan2(Math.sin(x.heading - Math.PI / 2), Math.cos(x.heading - Math.PI / 2))) < 0.25);
  const hE = s.heading; await frames(2);
  const darkE = await px(northBox(hE), DARK, 22), darkEatOldN = await px(northBox(hN), DARK, 22);
  check('the north mark sits on the rim where north is (pixels)', darkN0 > 250 && darkN0 > darkN0opp * 1.6, { darkN0, darkN0opp });
  check('the north mark moves round the rim as the camera turns (pixels)', darkE > 250 && darkE > darkEatOldN * 1.6, { darkE, darkEatOldN, hN, hE });
  const pic1 = await E(() => document.getElementById('minimap').toDataURL('image/png').length);
  check('the mini-map picture changes as it turns', pic0 !== pic1, { pic0, pic1 });
  await E(() => window.__preview.face(0)); await frames(3);

  // ---------------------------------------------------------------- 2. a way mark makes a route round the walls
  step('route');
  const tgt = await E(() => {
    const P = window.__preview, r = P.radar; const me = P.state(); const a = { x: me.x_km, y: me.y_km };
    let best = null;
    for (const d of [0.22, 0.3, 0.16, 0.4]) for (let k = 0; k < 24 && !best; k++) {
      const ang = (k / 24) * Math.PI * 2; const b = { x: a.x + Math.sin(ang) * d, y: a.y + Math.cos(ang) * d };
      if (P.heightAtKm(b.x, b.y) === null || r.pointInside(b) || r.blockedKm(b.x, b.y)) continue;
      if (r.segmentHits(a, b) > 0) best = b;
    }
    return best;
  });
  check('a way mark found behind walls', !!tgt, tgt);
  if (tgt) {
    await E((t) => window.__preview.radar.setWaypoint(t), tgt);
    s = await until('a route is planned to the way mark', (x) => x.route && x.route.length >= 2 && !x.planning && x.target && x.target.kind === 'waypoint', 120000, 500);
    R.perf.firstPlan = { planMs: s.planMs, nav: s.nav };
    check('the route was found on the walk grid', s.routeOk, s.nav);
    check('the route is no shorter than the straight line', s.routeM >= s.straightM - 1, { routeM: Math.round(s.routeM), straightM: Math.round(s.straightM) });
    check('the route bends round the walls', s.route.length >= 3, s.route.length);
    const bad = await E((rt) => { const r = window.__preview.radar; let legs = 0, inside = 0; for (let i = 1; i < rt.length; i++) if (r.segmentHits(rt[i - 1], rt[i])) legs++; for (const p of rt.slice(1)) if (r.pointInside(p)) inside++; return { legs, inside }; }, s.route);
    check('no route leg goes through a collider (1 and 1.6 m over the ground)', bad.legs === 0, bad);
    check('no route point is inside a building', bad.inside === 0, bad);
    const end = s.route[s.route.length - 1];
    check('the route ends at the way mark', Math.hypot(end.x - tgt.x, end.y - tgt.y) * 1000 < 4, end);
    await frames(3);
    const gold = await px([0, 0, W, W], [255, 191, 46], 12);
    check('the gold GPS line is drawn on the mini-map', gold > 150, gold);
    await shot('route', 'a way mark behind the town walls: the gold GPS line');

    // ---------------------------------------------------------------- 3. the route follows the hero
    step('re-plan');
    const plans0 = s.nav.plans; const mid = s.route[Math.min(1, s.route.length - 1)];
    const r0 = s.route.map((p) => `${p.x.toFixed(4)},${p.y.toFixed(4)}`).join(' ');
    // to a free spot about 25 m along the first leg
    const me0 = s.hero; const f = Math.min(1, 0.025 / Math.max(1e-6, Math.hypot(mid.x - me0.x, mid.y - me0.y)));
    await E((p) => window.__preview.teleportKm(p.x, p.y), { x: me0.x + (mid.x - me0.x) * f, y: me0.y + (mid.y - me0.y) * f });
    s = await until('the route is planned again after the hero moves', (x) => x.nav.plans > plans0 && !x.planning && x.route, 60000);
    const r1 = s.route.map((p) => `${p.x.toFixed(4)},${p.y.toFixed(4)}`).join(' ');
    check('the new route starts at the hero', Math.hypot(s.route[0].x - s.hero.x, s.route[0].y - s.hero.y) * 1000 < 1, { start: s.route[0], hero: s.hero });
    check('the route changed with the hero', r0 !== r1 && s.routeM >= s.straightM - 1, { routeM: Math.round(s.routeM), straightM: Math.round(s.straightM) });
    // walking: the hero's own steps (W held) also re-plan within ~1.5 s
    const plans1 = s.nav.plans;
    // held until he has walked 3 m and 2.2 s have passed (a frame's time is clamped to 0.25 s: on a slow runner a few
    // frames of walking are only a metre or two)
    const w0 = await E(() => { const st = window.__preview.state(); return { x: st.x_km, y: st.y_km }; }); const wt = Date.now();
    await page.keyboard.down('KeyW'); await frames(4);
    for (;;) {
      const st = await E(() => { const q = window.__preview.state(); return { x: q.x_km, y: q.y_km }; });
      if ((Math.hypot(st.x - w0.x, st.y - w0.y) * 1000 >= 3 && Date.now() - wt >= 2200) || Date.now() - wt > 60000 * (process.env.CI ? 3 : 1)) break;
      await frames(1);
    }
    await frames(2); await page.keyboard.up('KeyW');
    s = await until('walking re-plans the route', (x) => x.nav.plans > plans1, 30000);
    R.perf.replan = { planMs: s.planMs, expanded: s.nav.expanded };
    check('a re-plan is cheap (ms)', s.planMs < 120, { planMs: Math.round(s.planMs), expanded: s.nav.expanded });
  }

  // ---------------------------------------------------------------- 4. the wanted level: the search circle
  step('heat');
  const hot = () => E(() => {
    const cv = document.getElementById('minimap'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i] - d[i + 1] > 70 && d[i] - d[i + 2] > 120) n++;
    return n;
  });
  const hot0 = await hot();
  await E(() => window.__preview.radar.setHeat({ level: 2, searchRadius: 70 }));
  await frames(3);
  s = await RS();
  check('the radar sees the wanted level', s.heat && s.heat.level === 2 && Math.abs(s.heat.r - 0.07) < 1e-6, s.heat);
  const hot1 = await hot(); await sleep(450); await frames(2); const hot2 = await hot();
  check('the search circle is drawn (its red or saffron rim)', Math.min(hot1, hot2) > hot0 + 600, { hot0, hot1, hot2 });
  await shot('heat', 'wanted: the watch\'s search circle, red and saffron');
  await E(() => window.__preview.radar.setHeat(null)); await frames(2);
  check('no circle once the hero is not wanted', !(await RS()).heat);

  // ---------------------------------------------------------------- 5. farther out when fast
  step('speed zoom');
  const R0 = (await RS()).R;
  // riding at 15 m/s (a gallop): the hero carried north a little every frame
  await E(() => {
    const P = window.__preview; const st = P.state(); const x = st.x_km; let y = st.y_km, t = performance.now(); window.__ride = true;
    // north over the open ground from the start and back, 150 m each way, for as long as the test waits (a
    // software-drawn frame can take seconds: by the clock; a slow runner reached the end of a one-way ride between two
    // of the radar's draws and then stood still)
    let d = 0; const y0 = y;
    const go = () => { if (!window.__ride) return; const now = performance.now(); d += 15 * (now - t) / 1000; t = now; const m = d % 300; window.__maxR = Math.max(window.__maxR || 0, P.radar.state().R); P.teleportKm(x, y0 + (m < 150 ? m : 300 - m) / 1000); requestAnimationFrame(go); };
    requestAnimationFrame(go);
  });
  // (the farthest it looked: a computer that draws three pictures and then stands still for ten seconds sees him ride only in between; how far for which speed: test_round_map.mjs)
  let far = 0; s = await until('the radar looks farther when the hero goes fast', (x) => { far = Math.max(far, x.R); return x.R > R0 + 60; }, 20000, 40, () => E(() => window.__maxR).then((v) => { far = Math.max(far, v); return far > R0 + 12; }));
  await E(() => { window.__ride = false; window.__preview.teleportKm(window.__home.x, window.__home.y); }); await frames(2);
  check('zoomed out at speed', far > R0 + 12, { R0: Math.round(R0), R: Math.round(far), speed: Math.round(s.speed) });

  // ---------------------------------------------------------------- 5b. how it looks: a street, the palace with foes, the river, the open land, riding
  if (name === 'phone' && process.env.RADAR_LOOK !== '0') {
    step('look');
    await E(() => { const P = window.__preview; P.ui.profiles.setSetting('radar_mode', 'round'); P.radar.setWaypoint(null); });
    const css = await E(() => { const r = document.getElementById('minimap').getBoundingClientRect(); return [Math.round(r.width), innerHeight]; });
    check('the round map is a tenth larger: 104 px on a screen 360 px high', css[0] >= Math.min(132, Math.max(92, css[1] * 0.26)) + 9, css);
    const near = (...cols) => E(([L, W]) => { const d = document.getElementById('minimap').getContext('2d').getImageData(0, 0, W, W).data, n = L.map(() => 0); let all = 0; for (let y = 0; y < W; y += 2) for (let x = 0; x < W; x += 2) { if (Math.hypot(x - W / 2, y - W / 2) > W * 0.36) continue; all++; const i = (y * W + x) * 4; L.forEach((k, j) => { if (Math.abs(d[i] - k[0]) < 14 && Math.abs(d[i + 1] - k[1]) < 14 && Math.abs(d[i + 2] - k[2]) < 14) n[j]++; }); } return n.map((v) => Math.round(v / all * 1000) / 10); }, [cols, W]);
    const go = async (at, face, way) => {
      await E(([a, f, w]) => { const P = window.__preview; P.teleportKm(a[0], a[1]); P.face(f); P.radar.setWaypoint(w ? { x: a[0] + w[0] / 1000, y: a[1] + w[1] / 1000 } : null); }, [at, face, way]); await frames(6);
      for (const e = Date.now() + 420000; Date.now() < e;) { const r = await E(() => { const R = window.__preview.radar, p = R.pieces(), s = R.state(); return !p.busy && p.list.length > 0 && !s.planning; }); if (r) break; await frames(2); } await sleep(400); await frames(4);
      return { ...(await RS()), squares: await E(() => window.__preview.radar.pieces()) };
    };
    const TOP = [212, 166, 124], STREET = [242, 228, 192], WATER = [47, 111, 143], WAY = [255, 191, 46];
    let q = await go([9.0, 9.2], 90, [250, 64]), n = await near(TOP, STREET, WAY);
    check('in a street: flat blocks, pale streets and the gold way (% of the map)', n[0] > 30 && n[1] > 8 && n[2] > 0.5, { block: n[0], street: n[1], way: n[2] }); await shot('look_street', 'the round map in a street of Hastinapura');
    check('on foot it looks 150 m far', Math.abs(q.R - 150) < 8, Math.round(q.R));
    await E(() => { const P = window.__preview, h = P.hero._h, g = h.game, st = h.state; window.__foes = [];
      for (const [d, a] of [[45, 0.3], [60, -0.5], [75, 0.1]]) { const id = g.spawnNpc({ npcId: null, model: 'bandit', localId: 'test_bandit', entityId: 'map_foe_' + d, location: null }), f = g.npcs.get(id); f.task = 'fight_player'; f.hp = 100; f.ai = () => true; const p = st.pos.clone(); p.x += Math.sin(st.camYaw + a) * d; p.z += Math.cos(st.camYaw + a) * d; f.pos.copy(p.sub(g.root.position)); f.obj.position.copy(f.pos); window.__foes.push(f); }
      const f = window.__foes[0]; f.yaw = Math.atan2(st.pos.x - f.pos.x - g.root.position.x, st.pos.z - f.pos.z - g.root.position.z); f.meter = 0.5; g.__sw = g.stealthWatchers; g.stealthWatchers = () => new Map([[f, []]]); });
    await frames(6); await sleep(500); await frames(2); q = await RS();
    check('foes: red dots, and the cone of the one who sees him', q.foes >= 2 && q.cones === 1, { foes: q.foes, cones: q.cones }); await shot('look_foes', 'three foes, one of them sees the hero (the red cone)');
    await E(() => { const g = window.__preview.game._game; delete g.stealthWatchers; for (const f of window.__foes) g.despawnNpc(f.id); });
    q = await go([9.76, 9.13], 60, [15, 120]); n = await near(WATER); check('at the river: the river is there (% of the map)', n[0] > 5, n); await shot('look_river', 'the round map at the Ganga');
    q = await go([6.6, 8.5], 100, [1300, -130]); check('on the open land: the goal on the rim with its metres', q.signs && q.signs.goal === 'waypoint' && q.signs.edge >= 1 && q.signs.edge <= 2 && /\d/.test(q.signs.text || ''), q.signs); await shot('look_land', 'the round map on the open land');
    // riding at a gallop: a horse under him, carried on at 12 m/s
    await E(async () => { const h = window.__preview.hero._h, m = h.mount; if (!m.horse) await m.spawnHorse(); m.horse.pos.copy(h.state.pos); m.horse.state = 'waiting'; m.mount(); });
    await E(() => { const P = window.__preview, st = P.state(), x = st.x_km, y0 = st.y_km; let t = performance.now(), d = 0; window.__ride = true; const go = () => { if (!window.__ride) return; const now = performance.now(); d += 12.2 * (now - t) / 1000; t = now; const m = d % 600; P.teleportKm(x, y0 + (m < 300 ? m : 600 - m) / 1000); const h = P.hero._h; if (h.mount.horse) h.mount.horse.pos.copy(h.state.pos); requestAnimationFrame(go); }; requestAnimationFrame(go); });
    q = await until('at a gallop it looks 420 m far', (x) => x.R > 400, 90000, 60); if (q) check('at a gallop it looks 420 m far', q.R < 421, Math.round(q.R)); await shot('look_ride', 'the round map at a gallop');
    await E(() => { window.__ride = false; const m = window.__preview.hero._h.mount; m.gait = 0; m.dismount(true); window.__preview.teleportKm(window.__home.x, window.__home.y); window.__preview.face(0); }); await frames(4);
    R.perf.pieces = await E(() => window.__preview.radar.pieces()); console.log('  squares ' + JSON.stringify(R.perf.pieces).slice(0, 900));
  }

  // ---------------------------------------------------------------- 6. the pause map shows the route
  step('pause map');
  if (tgt) {
    await E((t) => window.__preview.radar.setWaypoint(t), tgt);
    await until('a route again', (x) => x.route && !x.planning, 60000);
    await page.keyboard.press('KeyM'); await sleep(800);
    await page.waitForFunction(() => window.__preview.ui && window.__preview.ui.map && window.__preview.ui.map(), null, { timeout: 30000 }).catch(() => {});
    await sleep(800);
    const mgold = await E(() => { const cv = document.querySelector('.map-canvas'); if (!cv) return -1; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 242) < 30 && Math.abs(d[i + 1] - 193) < 30 && Math.abs(d[i + 2] - 78) < 30) n++; return n; });
    check('the pause map draws the GPS line', mgold > 100, mgold);
    const f = path.join(OUT, `${name}_map.png`); await page.screenshot({ path: f }); R.shots.push({ file: path.relative(HERE, f), note: 'the pause map with the route' });
    await E(() => window.__preview.ui.skipToPlay()); await sleep(300); await frames(2);
    await E(() => window.__preview.radar.setWaypoint(null)); await frames(2);
    check('no route without a way mark or objective', !(await RS()).route || (await RS()).target?.kind !== 'waypoint');
  }

  // ---------------------------------------------------------------- 7. the cost
  // (the squares round him are made, then sixty pictures: what one costs as he plays, not the building after the rides of this test)
  for (const e = Date.now() + 240000; Date.now() < e && await E(() => window.__preview.radar.pieces().busy);) await frames(2);
  { const f0 = await E(() => window.__preview.frames); for (const e = Date.now() + 150000; Date.now() < e && (await E(() => window.__preview.frames)) < f0 + 64;) await sleep(1000); }
  s = await RS();
  R.perf.drawMs = +s.drawMs.toFixed(3); R.perf.drawMax = +s.drawMax.toFixed(2); R.perf.nav = s.nav;
  check('the radar draws in little time (ms a draw, average)', s.drawMs < 4, { avg: +s.drawMs.toFixed(2), max: +s.drawMax.toFixed(2), buildMs: Math.round(s.nav.buildMs) });
  const errs = R.errors.concat(await E(() => window.__preview.errors.slice()));
  check('no page errors', errs.length === 0, errs.slice(0, 3));
  await ctx.close();
}

const only = process.env.RADAR_ONLY;
try {
  if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } }, '?q=low');
  if (!only || only === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'] }, '');
} catch (e) { failed = true; console.error(e); report.crash = String(e && e.stack || e); }
await browser.close(); server.close();
report.passes = passes; report.failed = failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(`${failed ? 'FAILED' : 'ALL PASSED'}: ${passes} checks passed`);
process.exit(failed ? 1 : 0);
