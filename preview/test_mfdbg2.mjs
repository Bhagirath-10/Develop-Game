// The map look, the flow of the first mission and the mounts' collisions (wave 2, "mapflow"):
//  1. ch01 "Carry the bows to the practice field": started as New game does, the bows carried to the range with real keys on
//     foot from two sides and on horseback from two sides (one behind the archery fence: the GPS line goes round it),
//     each time the stage must finish; the drop point has its ground ring the size of the place and its beam, and the
//     radar's GPS line ends there.
//  2. The radar and the pause map are painted maps (src/ui/mappaint.js), not the grey tile photo: their pixels vary,
//     roads, roofs and trees are there.
//  3. A horse ridden at a trunk stops at it (src/game/player/mountcollide.js), and the camera stays out of the crown.
// Desktop (1280 x 720, ?q=low) and a phone held sideways (Pixel 7 landscape).
//   node preview/test_mapflow.mjs            (after: npm run build)      Env: MAPFLOW_ONLY=desktop|phone
// Writes preview/out/mapflow/report.json and pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('MAPFLOW_PARTS', ['bows', 'maps', 'tree']); knownParts('MAPFLOW_ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'mapflow');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), runs: {} };
let failed = false, passes = 0;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SLOW = process.env.CI ? 3 : 1;
const PARTS = (process.env.MAPFLOW_PARTS || 'bows,maps,tree').split(',');      // a part alone while working on it

async function run(name, opts, query, plan) {
  const R = { checks: [], errors: [], console: [], shots: [], rides: [] };
  report.runs[name] = R;
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; else passes++; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 1500) : ''}`); };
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
  check('page loaded', loadErr.length === 0 && (await E(() => !!(window.__preview.game && window.__preview.hero && window.__preview.radar))), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const shot = async (file, note) => { if ((await E(() => window.__preview.ui.mode())) === 'play') await frames(2); else await sleep(700); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); };
  const G = () => E(() => window.__preview.game.state());
  const H = () => E(() => window.__preview.hero.state());

  // ---------------------------------------------------------------- 0. New game: ch01 at the armoury master
  step('ch01 start');
  await E(() => { const P = window.__preview, g = P.game._game; P.ui.skipToPlay(); if (g.ensureGiver) g.ensureGiver(g.def); P.game.teleport(g.def.giver.npc); P.game.face(g.def.giver.npc); g.triggers.accept(g.def.id); });
  await frames(4);
  for (let i = 0; i < 30; i++) { const s = await G(); if (s.stage === 'carry_bows' && !s.cine && !s.conversation) break; await page.keyboard.press('Enter'); await frames(3); }
  let s = await G();
  check('ch01: "Carry the bows to the practice field" with the bows in hand', s.stage === 'carry_bows' && s.items.item_bow_bundle === 1, { stage: s.stage, items: s.items });

  // the drop point: ring the size of the place, the beam; the GPS line ends there
  const drop = await E(() => { const g = window.__preview.game._game; const b = g.hud.blips.get('obj:deliver_bows'); const m = g.markers.get('obj:deliver_bows'); const km = g.location('loc_school_range');
    return { radius: b && b.radius, km, ring: m && m.userData.area ? Math.round(m.userData.area.children[0].scale.x * 10) / 10 : null, beam: !!(m && m.userData.beam && m.userData.beam.visible) }; });
  check('the drop point has a ground ring the size of the place and a light beam', drop.ring >= 6 && drop.ring === Math.max(1.6, drop.radius) && drop.beam, drop);
  // (80 frames at least, and up to a minute: on a slow runner the first route is planned after the nav grid is built)
  const rs = await (async () => { for (let i = 0, e1 = Date.now() + 60000 * SLOW; i < 80 || Date.now() < e1; i++) { const r = await E(() => window.__preview.radar.state()); if (r.route && !r.planning && r.target && r.target.kind === 'objective') return r; await frames(1); } return E(() => window.__preview.radar.state()); })();
  const end = rs.route ? rs.route[rs.route.length - 1] : null;
  check('the radar GPS line ends at the drop point', !!end && Math.hypot(end.x - drop.km.x, end.y - drop.km.y) * 1000 < 4, { end, drop: drop.km, routeM: Math.round(rs.routeM) });
  await shot('carry_start', 'ch01: the bows, the beam and the GPS line to the range');

  // ---- a ride or a walk to the drop point by real keys: W held, the camera turned to the GPS line's next point (on
  // foot), A / D to steer the horse toward it; the stage must finish (the bows delivered)
  const RANGE = drop.km;
  const go = async (label, side, mounted) => {
    step(`bows ${label}`);
    // a fresh start of the mission each time (New game's way: at the armoury master, his lines skipped by Enter)
    if ((await G()).stage !== 'carry_bows') {
      await E(() => { const P = window.__preview, g = P.game._game, h = P.hero._h; if (h.mount.riding) h.mount.dismount(true); if (g.passResult || g.passShown) { g.hud.failScreen(null); g.passShown = false; g.passResult = null; }
        if (g.runner.busy) g.runner.quit(); P.ui.skipToPlay(); if (g.ensureGiver) g.ensureGiver(g.def); P.game.teleport(g.def.giver.npc); g.triggers.accept(g.def.id); });
      await frames(3);
      // (by the clock, not a count of frames: a slow runner's frames are seconds apart)
      const endR = Date.now() + 120000 * SLOW;
      while (Date.now() < endR) { const x = await G(); if (x.stage === 'carry_bows' && !x.cine && !x.conversation) break; await page.keyboard.press('Enter'); await frames(3); }
    }
    const setup = await E(async ([side, mounted]) => {
      const P = window.__preview, g = P.game._game, h = P.hero._h;
      g.bus.emit('SkipConversation', {});
      if (h.mount.riding) h.mount.dismount(true);
      const R = g.locF0('loc_school_range');
      const p = g.free(R.clone().add(new R.constructor(side[0], 0, -side[1])), 6, 0.6); g.onGround(p); g.placeHero(p);
      P.game.face('loc_school_range');
      return { d0: Math.round(p.distanceTo(R)), items: Object.fromEntries(g.items) };
    }, [side, mounted]);
    await frames(3);
    // the stage starts again (its actions run first): wait until its objective runs
    const endS = Date.now() + 90000 * SLOW;
    while (Date.now() < endS) { const g = await G(); if (g.stage === 'carry_bows' && g.objective && /bows/i.test(g.objective) && g.items.item_bow_bundle) break; await E(() => window.__preview.game._game.bus.emit('SkipConversation', {})); await frames(2); }
    if (mounted) {
      // whistle (H), wait for the horse, step to it, mount (E)
      // (a tap of H: down and up in one frame; at under 3 frames a second a key held over two frames is a hold, which
      // calls the chariot instead)
      for (let tries = 0; tries < 3 && !(await H()).mount.riding; tries++) {
        if ((await H()).mount.driving) await E(() => window.__preview.hero._h.mount.leaveChariot());
        // (the horse left at the drop point by the ride before is called over: a step to it there would deliver the bows)
        if (!(await H()).mount.horse || (await H()).mount.horse.dist > 6) { await page.keyboard.press('KeyH'); await frames(1); }
        for (let i = 0; i < 200; i++) { const m = (await H()).mount; if (m.horse && m.horse.state === 'waiting') break; await frames(2); }
        await E(() => window.__preview.hero.nextTo('horse')); await frames(2);
        await page.keyboard.press('KeyE'); await frames(3);
        if (!(await H()).mount.riding) { await page.keyboard.press('KeyF'); await frames(3); }
      }
      const hs = await H(); if (!hs.mount.riding) R.rides.push({ label, mountFailed: hs.mount, ctx: hs.context });
    }
    const t1 = Date.now(); let last = null, held = null, minD = 1e9, blockedN = 0, saw = false;
    const hold = async (k) => { if (held === k) return; if (held) await page.keyboard.up(held); held = k; if (k) await page.keyboard.down(k); };
    if (!mounted) await page.keyboard.down('KeyW');
    while (Date.now() - t1 < 150000 * SLOW) {
      last = await E(([R, mounted]) => {
        const P = window.__preview, g = P.game._game, h = P.hero._h, r = P.radar.state();
        const me = g.f0ToKm(g.heroF0());
        // the next point of the GPS line (a player follows the line), else the drop point
        let to = R; if (r.route && r.route.length >= 2) { let i = 1; while (r.route[i + 1] && Math.hypot(r.route[i].x - me.x, r.route[i].y - me.y) * 1000 < (mounted ? 5 : 2)) i++; to = r.route[i]; }
        const want = Math.atan2((to.x - me.x) * 1000, -(to.y - me.y) * 1000);
        const st = h.state; let err = 0;
        if (!mounted) { st.camYaw = want; }
        else { const yaw = h.mount.horse ? h.mount.horse.yaw : st.yaw; err = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)); st.camYaw += Math.atan2(Math.sin(yaw - st.camYaw), Math.cos(yaw - st.camYaw)) * 0.5; }
        return { stage: g.runner.ctx && g.runner.ctx.stageId, d: Math.round(Math.hypot(R.x - me.x, R.y - me.y) * 10000) / 10, err, gait: h.mount.gait, riding: h.mount.riding, blocked: st.blocked || '', items: Object.fromEntries(g.items) };
      }, [RANGE, mounted]);
      minD = Math.min(minD, last.d);
      if (mounted && Date.now() - (R.lt || 0) > 4000) { R.lt = Date.now(); console.log('TR', label.slice(17), JSON.stringify(await E((R) => { const P = window.__preview, g = P.game._game, h = P.hero._h, x = h.mount.horse, me = g.f0ToKm(g.heroF0()), r = P.radar.state(); const rel = (p) => [Math.round((p.x - R.x) * 10000) / 10, Math.round((p.y - R.y) * 10000) / 10]; return { me: rel(me), yaw: x && Math.round(x.yaw * 100) / 100, gait: h.mount.gait, sp: x && Math.round((x.speed || 0) * 100) / 100, bl: h.state.blocked || '', st: g.runner.ctx && g.runner.ctx.stageId, cine: !!g.cine, route: (r.route || []).slice(0, 5).map(rel) }; }, RANGE))); }
      if (last.stage === 'carry_bows') saw = true;
      if (last.stage !== 'carry_bows') break;
      if (last.blocked) blockedN++;
      if (last.blocked && blockedN % 8 === 3) console.log('BLOCK', JSON.stringify(await E((R) => { const P = window.__preview, g = P.game._game, h = P.hero._h, me = g.f0ToKm(g.heroF0()), r = P.radar.state(); const rel = (p) => [Math.round((p.x - R.x) * 10000) / 10, Math.round((p.y - R.y) * 10000) / 10]; return { me: rel(me), yaw: h.mount.horse && h.mount.horse.yaw, route: (r.route || []).slice(0, 6).map(rel), wall: r.route && r.route.length > 1 ? P.radar.blockedKm((me.x + r.route[1].x) / 2, (me.y + r.route[1].y) / 2) : null }; }, RANGE)));
      if (mounted) {
        await hold(last.err > 0.12 ? 'KeyA' : last.err < -0.12 ? 'KeyD' : null);
        // a rider slows to a walk for a sharp turn (a trot turns wide) and trots on the straight
        if (Math.abs(last.err) > 0.7 && last.gait > 1) await page.keyboard.press('KeyS');
        else if (last.gait < 1 || (last.gait < 2 && Math.abs(last.err) < 0.35)) await page.keyboard.press('KeyW');
      }
      await frames(1);
    }
    await hold(null); if (!mounted) await page.keyboard.up('KeyW');
    const ride = { label, setup, saw, minD, last, blockedN, s: Math.round((Date.now() - t1) / 1000) };
    R.rides.push(ride);
    const ok = saw && last.stage === 'set_target' && minD <= 7.5 && (!mounted || last.riding);
    check(`ch01 bows delivered ${label}`, ok, ride);
    return ok;
  };
  for (const [label, side, mounted, pic] of PARTS.includes('bows') ? plan.bows : []) {
    const ok = await go(label, side, mounted);
    if (pic && ok) await shot(pic, `bows delivered ${label}`);
  }
  await E(() => { const h = window.__preview.hero._h; if (h.mount.riding) h.mount.dismount(true); });

  // ---------------------------------------------------------------- 2. the painted maps
  if (PARTS.includes('maps')) {
  step('maps');
  const look = await E(() => {
    const P = window.__preview, r = P.radar; r.painter.finish(20000);
    const st = r.painter.stats(); const me = P.game._game.f0ToKm(P.game._game.heroF0());
    const here = st.tiles.find((t) => { const [x, y] = t.id.slice(2).split('_').map(Number); return me.x >= x && me.x < x + 1 && me.y >= y && me.y < y + 1; });
    const all = st.tiles.map((t) => ({ id: t.id, ...r.painter.look(t.id), ms: t.ms, px: t.px }));
    return { here: here && here.id, stats: { painted: st.painted, ms: Math.round(st.ms) }, all };
  });
  R.maps = look;
  const hereLook = look.all.find((t) => t.id === look.here) || {};
  check('every loaded tile has its painted map', look.all.length > 0 && look.all.every((t) => t.px >= 512), look.all.map((t) => `${t.id} ${t.px}px ${t.ms}ms`));
  check('the painted map is varied colour, not a flat grey grid (sd, grey share)', hereLook.sd > 18 && hereLook.grey / hereLook.n < 0.15, hereLook);
  check('roads and paths are painted (road-coloured pixels)', look.all.reduce((a, t) => a + t.road, 0) > 200, look.all.map((t) => `${t.id} road ${t.road}`));
  check('the town tiles show roofs and the river tile its water', look.all.some((t) => t.roof > 300) && look.all.some((t) => t.water > 200), look.all.map((t) => `${t.id} roof ${t.roof} water ${t.water}`));
  check('a tile is painted in little time (ms, slowest)', Math.max(...look.all.map((t) => t.ms)) < 2500 * SLOW, look.all.map((t) => t.ms));
  for (const t of look.all.slice(0, 3)) { const url = await E((id) => window.__preview.radar.painter.dataUrl(id), t.id); fs.writeFileSync(path.join(OUT, `${name}_tile_${t.id}.png`), Buffer.from(url.split(',')[1], 'base64')); }
  await frames(3);
  const mini = await E(() => {
    const cv = document.getElementById('minimap'); const W = cv.width, d = cv.getContext('2d').getImageData(0, 0, W, W).data; const c = W / 2, rim = c - 30;
    let n = 0, s1 = 0, s2 = 0, grey = 0;
    for (let y = 0; y < W; y += 2) for (let x = 0; x < W; x += 2) {
      if (Math.hypot(x - c, y - c) > rim) continue; const i = (y * W + x) * 4; const R = d[i], G2 = d[i + 1], B = d[i + 2];
      n++; const m = (R + G2 + B) / 3; s1 += m; s2 += m * m; if (Math.abs(R - G2) < 8 && Math.abs(G2 - B) < 8) grey++;
    }
    const mean = s1 / n; return { n, sd: Math.round(Math.sqrt(s2 / n - mean * mean)), grey: Math.round((grey / n) * 100) / 100, url: cv.toDataURL('image/png') };
  });
  fs.writeFileSync(path.join(OUT, `${name}_minimap.png`), Buffer.from(mini.url.split(',')[1], 'base64')); delete mini.url;
  check('the radar shows the painted map (varied, little grey)', mini.sd > 14 && mini.grey < 0.25, mini);
  // the pause map
  await page.keyboard.press('KeyM'); await sleep(900);
  await page.waitForFunction(() => document.querySelector('.map-canvas'), null, { timeout: 30000 }).catch(() => {});
  await sleep(900);
  const pm = await E(() => {
    const cv = document.querySelector('.map-canvas'); if (!cv) return null; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let n = 0, road = 0, roof = 0, s1 = 0, s2 = 0;
    for (let i = 0; i < d.length; i += 16) { const R = d[i], G2 = d[i + 1], B = d[i + 2]; n++; const m = (R + G2 + B) / 3; s1 += m; s2 += m * m; if (Math.abs(R - 239) < 14 && Math.abs(G2 - 226) < 14 && Math.abs(B - 194) < 16) road++; if (R > 150 && R - B > 60 && G2 < 150) roof++; }
    const mean = s1 / n; return { n, sd: Math.round(Math.sqrt(s2 / n - mean * mean)), road, roof };
  });
  check('the pause map shows the painted tiles (roads, roofs)', pm && pm.sd > 18 && pm.road > 20 && pm.roof > 20, pm);
  await shot('pause_map', 'the pause map: painted tiles, names');
  // zoomed in on the school
  await E(() => { const m = document.querySelector('.map-canvas'); void m; }); for (let i = 0; i < 3; i++) { await page.keyboard.press('Equal'); await sleep(250); }
  await sleep(600); await shot('pause_map_zoom', 'the pause map closer');
  await E(() => window.__preview.ui.skipToPlay()); await frames(3);
  }

  // ---------------------------------------------------------------- 3. a horse ridden at a tree trunk
  if (PARTS.includes('tree')) {
  step('horse into a tree');
  const tree = await E(() => {
    const P = window.__preview, h = P.hero._h, w = h.world, me = h.state.pos;
    const km = w.toWorldKm(me); const e = w.tileAt(km.x, km.y); const ox = e.group.position.x, oz = e.group.position.z;
    const trees = e.place.trees; let best = null;
    for (const t of trees) {
      if ((t.model ?? 0) === 7) continue;
      const tx = ox + t.pos[0], tz = oz - t.pos[1]; const d = Math.hypot(tx - me.x, tz - me.z); if (d > 260 || d < 15) continue;
      // open ground 12 m to the south of it, no other tree near that line, on the walk grid
      let ok = true;
      for (const u of trees) { if (u === t) continue; const ux = ox + u.pos[0], uz = oz - u.pos[1]; if (Math.abs(ux - tx) < 4.5 && uz > tz - 2 && uz < tz + 14) { ok = false; break; } }
      if (!ok) continue;
      for (let k = 2; k <= 12 && ok; k += 2) { const q = w.toWorldKm({ x: tx, z: tz + k }); if (P.radar.blockedKm(q.x, q.y) || w.heightAt(new me.constructor(tx, 0, tz + k), false) === null) ok = false; }
      if (!ok) continue;
      if (!best || d < best.d) best = { d, tx, tz, r: 0.3 + 0.25 * (t.size || 1), model: t.model, size: t.size };
    }
    if (!best) return null;
    // the hero on his horse 9 m south of the trunk, facing it (north)
    const m = h.mount; const p = new me.constructor(best.tx, 0, best.tz + 9); p.y = w.heightAt(p, false); h.state.pos.copy(p); h.state.yaw = h.state.camYaw = Math.PI;
    return best;
  });
  check('a lone tree to ride at', !!tree, tree);
  if (tree) {
    await page.keyboard.press('KeyH');
    for (let i = 0; i < 200; i++) { const m = (await H()).mount; if (m.horse && m.horse.state === 'waiting') break; await frames(2); }
    await E((t) => { const h = window.__preview.hero._h, x = h.mount.horse; const p = new h.state.pos.constructor(t.tx, 0, t.tz + 9); p.y = h.world.heightAt(p, false); x.pos.copy(p); x.yaw = Math.PI; h.mount.nextTo ? 0 : 0; window.__preview.hero.nextTo('horse'); }, tree);
    await frames(2); await page.keyboard.press('KeyE'); await frames(3);
    await E((t) => { const h = window.__preview.hero._h, x = h.mount.horse; const p = new h.state.pos.constructor(t.tx, 0, t.tz + 9); p.y = h.world.heightAt(p, false); x.pos.copy(p); x.yaw = Math.PI; h.state.pos.copy(p); h.state.yaw = h.state.camYaw = Math.PI; }, tree);
    check('mounted for the tree ride', (await H()).mount.riding);
    await page.keyboard.press('KeyW'); await frames(1); await page.keyboard.press('KeyW'); await frames(1); await page.keyboard.down('KeyW');
    let minT = 1e9, stopT = null, lastM = null;
    const t2 = Date.now();
    while (Date.now() - t2 < 60000 * SLOW) {
      lastM = await E((t) => { const h = window.__preview.hero._h, x = h.mount.horse; return { d: Math.hypot(x.pos.x - t.tx, x.pos.z - t.tz), speed: x.speed, gait: h.mount.gait, blocked: h.state.blocked }; }, tree);
      minT = Math.min(minT, lastM.d);
      if (lastM.d < 6 && lastM.speed < 0.05) { stopT = stopT || Date.now(); if (Date.now() - stopT > 2500) break; } else stopT = null;
      if (lastM.d > 12) break;
      await frames(1);
    }
    await page.keyboard.up('KeyW');
    // (or he takes the rider past it, a metre clear of the bark)
    check('the horse stops at the trunk or goes round it (does not ride through it)', minT > tree.r + 0.4 && lastM.d < 3.5 || minT > tree.r + 0.9, { minT: Math.round(minT * 100) / 100, trunkR: tree.r, last: lastM });
    await shot('horse_tree', 'the horse stopped at a tree trunk');
    // turned round with the trunk behind him: the camera hangs over the trunk, but not in the crown
    await E(() => { const h = window.__preview.hero._h, x = h.mount.horse; x.yaw = 0; h.state.yaw = 0; h.state.camYaw = 0; h.state.camPitch = -0.15; });
    await frames(12);
    const cam = await E(() => {
      const P = window.__preview, h = P.hero._h, w = h.world, c = h.camera.position;
      const M = [[13.8, 7.7], [12.5, 7.2], [10.4, 5.0], [9.9, 4.8], [12.5, 6.3], [10.8, 5.3], [7.3, 3.7], [3.2, 2.4]];
      let inside = 0, worst = 9;
      for (const e of w.tiles.values()) for (const t of e.place.trees || []) {
        if ((t.model ?? 0) === 7) continue; const m = M[Math.min(t.model ?? 0, 7)], s = 0.62 * (t.size || 1);
        const cx = e.group.position.x + t.pos[0], cz = e.group.position.z - t.pos[1]; if (Math.hypot(cx - c.x, cz - c.z) > 12) continue;
        const rh = m[1] * s * 0.8, rv = m[0] * s * 0.28, cy = (t.z ?? 0) + m[0] * s * 0.68;
        const inn = (p) => ((p.x - cx) / rh) ** 2 + ((p.y - cy) / rv) ** 2 + ((p.z - cz) / rh) ** 2;
        // (the rider's own head in the leaves: no camera place helps there)
        if (inn({ x: h.state.pos.x, y: h.state.pos.y + 1.55 + (h.state.camLift || 0), z: h.state.pos.z }) < 1) continue;
        const q = inn(c); worst = Math.min(worst, q); if (q < 0.9) inside++;
      }
      return { inside, worst: Math.round(worst * 100) / 100, camDist: Math.round(Math.hypot(c.x - h.state.pos.x, c.z - h.state.pos.z) * 100) / 100 };
    });
    check('the camera stays out of the tree crown', cam.inside === 0, cam);
    await shot('horse_tree_camera', 'the trunk behind the rider: the camera in front of the crown');
    await E(() => { const h = window.__preview.hero._h; if (h.mount.riding) h.mount.dismount(true); });
  }
  }

  const errs = R.errors.concat(await E(() => window.__preview.errors.slice()));
  check('no page errors', errs.length === 0, errs.slice(0, 3));
  await ctx.close();
}

const only = process.env.MAPFLOW_ONLY;
try {
  // [label, east/north offset of the start from the drop point (m), mounted, picture]
  if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } }, '?q=low', { bows: [
    ['on horseback from the west', [-16, 4], true, null], ['on horseback from behind the south fence', [-10, -22], true, null], ['on horseback from behind the south fence', [-10, -22], true, null]] });
  if (!only || only === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'] }, '', { bows: [
    ['on foot from the east', [18, 2], false, null], ['on horseback from behind the south fence', [-10, -22], true, 'bows_horse']] });
} catch (e) { failed = true; console.error(e); report.crash = String(e && e.stack || e); }
report.passes = passes; report.failed = failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
console.log(failed ? `FAILED (${passes} passed)` : `ALL PASSED (${passes})`);
process.exit(failed ? 1 : 0);
