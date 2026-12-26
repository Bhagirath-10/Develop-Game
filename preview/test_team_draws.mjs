// What a column of carts with its bullocks (src/game/teams.js) costs in the picture on the phone, in the REAL page: the hero goes his way with it, and at some places the
// same instant is drawn with the teams and without.  At most 10 draws more in his own view; or the whole picture stays at 70 or less
// (ch06: two teams stand right before him as he sets out, 13 more, 57 in all: the phone's limits, 99 and 90, are far; the 10 are there for full pictures).  The view in which he turns to the carts is only written down.
// Of four pictures one after the other the heaviest counts (the sun's map is drawn in every second one only).
// Pictures: out/team_draws/<mission>_<nr>_<own|carts>.jpg, to be looked at.        STEP=0|1|2: the phone's step (quality.js).  VIEWS=<how many of each kind>
//   node test_team_draws.mjs        PLAYS=<mission>/<stage before>/<stage>/<place>/<chapter>/<the column>,...
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'team_draws'); fs.mkdirSync(OUT, { recursive: true });
const STEP = process.env.STEP || 0, VIEWS = +(process.env.VIEWS || 6), MORE = 10, LIGHT = 70, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PLAYS = (process.env.PLAYS || 'ch08_the_treasure_home/four_roads/the_procession/loc_ip_moat/8/obj_treasure_carts,ch06_measuring_the_city/the_column/road_south/loc_great_banyan_kuru/6/obj_settler_carts').split(',').map((x) => x.split('/'));
let failed = 0; const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [id, before, stage, at, chapter, column] of PLAYS) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }); page.setDefaultTimeout(600000); const errs = [], rows = [], notes = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=${STEP}&mission=${id}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
    await page.evaluate(async ([id, stages, at, ch]) => { const W = window.__preview, G = W.game._game; G.progress.chapter = +ch; W.game.teleport(at, 2); if (G.world.land) await G.world.land.ready(G.f0ToKm(G.heroF0()), 20000).catch(() => {}); G.triggers.accept(id); W.game.teleport(at, 2);
      for (const s of stages) { W.game.card.enterStage(s); for (let t = 0; t < 1; t += 0.05) G.step(0.05); G.bus.emit('SkipConversation', {}); } W.game.autopilot({ simPerFrame: 0.05, realMsPerFrame: 60, honest: true, choice: 0, retries: 3 }); G.autopilot.paused = true; }, [id, [before, stage], at, chapter]);
    await sleep(3000); const t0 = Date.now();
    while (rows.length < 2 * VIEWS && Date.now() - t0 < 420000) {
      await sleep(1500); const turn = rows.length % 2 === 1;
      const r = await page.evaluate(async ([column, stage, turn]) => {
        const W = window.__preview, G = W.game._game, s = G.state, X = [...G.props.values()].find((x) => x.localId === column && !x.gone); if (G.cine || G.runner.dialogue.current) G.bus.emit('SkipConversation', {});
        if (!G.runner.ctx || G.runner.ctx.stageId !== stage || !X || G.cine) return { not: G.runner.ctx ? `${G.runner.ctx.stageId}${G.cine ? ', a scene' : ''}${X ? '' : ', no column'}` : 'no mission' };
        G.autopilot.paused = true; const Te = G.sys.teams, place = Object.getPrototypeOf(Te).place, look = W.three.look, R = W.three.renderer, orig = look.render, h = G.heroF0(), yaw = s.camYaw; if (turn) s.camYaw = Math.atan2(X.pos.x - h.x, X.pos.z - h.z);
        let off = false, L = []; Te.place = function (T, dt, still) { place.call(this, T, dt, still); if (off) for (const H of [...(T.near || []), ...(T.herds || []).map((x) => x.H)]) H.o.visible = false; };
        look.render = function (...a) { const v = orig.apply(look, a); L.push([R.info.render.calls, Math.round(R.info.render.triangles / 1000)]); return v; };
        // (under the test's walker only some pictures are drawn: it is asked for them)
        const shot = async (o) => { off = o; const ask = async (n) => { L = []; for (let i = 0; i < 200 && L.length < n; i++) { G.autopilot.renderLeft = 8; if (W.draw) W.draw(8); await new Promise((r) => setTimeout(r, 60)); } }; await ask(3); await ask(4); const m = L.reduce((a, b) => (b[0] > a[0] ? b : a), [0, 0]), l = L.reduce((a, b) => (b[0] < a[0] ? b : a), [1e9, 0]); return { most: m, least: l }; };
        const without = await shot(true), all = await shot(false); delete Te.place; look.render = orig; const T = Te.of(X), k = G.f0ToKm(h);
        return { yaw, at: [+k.x.toFixed(2), +k.y.toFixed(2)], with: all.most, without: without.most, least: [all.least[0], without.least[0]], beasts: T && T.herds ? T.near.filter((H) => H.o.visible).length + T.herds.reduce((a, H) => a + (H.H.o.visible ? H.n : 0), 0) : -1, far: +Math.hypot(X.pos.x - h.x, X.pos.z - h.z).toFixed(1) };
      }, [column, stage, turn]);
      if (r.not) { notes.push(r.not); if (rows.length > 3 && !r.not.startsWith(stage)) break; await page.evaluate(() => { window.__preview.game._game.autopilot.paused = false; }); continue; }
      const { yaw, ...row } = r; row.view = turn ? 'he looks at the carts' : 'his own view'; row.more = row.with[0] - row.without[0]; rows.push(row); console.log(`INFO ${id}, ${JSON.stringify(row)}`);
      await page.screenshot({ path: path.join(OUT, `${id}_${rows.length}_${turn ? 'carts' : 'own'}.jpg`), type: 'jpeg', quality: 80 });
      await page.evaluate((y) => { const G = window.__preview.game._game; G.state.camYaw = y; G.autopilot.paused = false; }, yaw);
    }
  } catch (e) { errs.push(String(e).slice(0, 300)); }
  const own = rows.filter((r) => r.view === 'his own view'), most = (l, f) => l.reduce((a, r) => Math.max(a, f(r)), 0), carts = rows.filter((r) => r.view !== 'his own view');
  check(`${id}: at step ${STEP} the teams add at most ${MORE} draws in his own view, or that picture has no more than ${LIGHT}`, own.length > 1 && own.some((r) => r.beasts > 0) && own.every((r) => r.more <= MORE || r.with[0] <= LIGHT), { views: own.length, more: most(own, (r) => r.more), with_them: most(own, (r) => r.with[0]), without: most(own, (r) => r.without[0]) });
  console.log(`INFO ${id}, when he looks at the carts: ${JSON.stringify({ views: carts.length, more: most(carts, (r) => r.more), with_them: most(carts, (r) => r.with[0]), without: most(carts, (r) => r.without[0]), thousand_triangles: most(carts, (r) => r.with[1]) })}`);
  check(`${id}: no error on the page`, !errs.length, errs.length ? errs : undefined); if (rows.length < 2 * VIEWS) console.log(`INFO ${id}: ${rows.length} views; between them ${JSON.stringify([...new Set(notes)])}`); await page.close();
}
await browser.close(); server.close?.(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
