// Automatic check of the market's people (src/game/city_market.js): every open stall in the picture has its seller, buyers
// stand before many of them, nobody in goods, walls or the lane, the nearest become full people without a jump of place,
// colour or pose, a fight makes them duck and run, at night the stalls are covered, and what all of it costs.
//   MARKET_PARTS=day,near,fear,night,cost,town MARKET_SIZE=800x360 node preview/test_market.mjs     (after: npm run build)
// Writes preview/out/market/<part>_<width>.png and a report; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'market'); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.MARKET_PARTS || 'day,near,fear,night,cost,town').split(',');
const [W, H] = (process.env.MARKET_SIZE || '800x360').split('x').map(Number); const PHONE = process.env.MARKET_Q !== 'desktop'; const TAG = process.env.MARKET_TAG || `${PHONE ? '' : 'desktop_'}${W}`;
const report = { parts: PARTS, checks: [], errors: [], numbers: {} }; let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`); };
const server = await serve(Number(process.env.PORT || 0)); const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now(); const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
// places of the capital in km (the test's own; the game finds the stalls itself), and a walled town of the land
const AT = { market: [8.9975, 9.26, 0], market2: [9.0, 9.345, 180], end: [9.0, 9.215, 0], side: [9.0045, 9.262, 90], town: [7.3, 9.552, 0] };
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: PHONE, hasTouch: PHONE, deviceScaleFactor: 1 }); const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => report.errors.push(String((e && e.stack) || e))); page.on('console', (m) => { if (m.type() === 'error' || (/WebGL|shader/i.test(m.text()) && !/GPU stall/.test(m.text()))) report.errors.push(m.text().slice(0, 1500)); });
  // every tile is said to be here (the pack of the local test leaves the palace quarter out)
  await page.route('**/assets/manifest.json', async (r) => { const x = await r.fetch(); const j = await x.json(); delete j.content; await r.fulfill({ response: x, json: j }); });
  await page.goto(`http://127.0.0.1:${port}/?q=${process.env.MARKET_PAGEQ || (PHONE ? 'phone' : 'medium')}&city=on&encounters=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a); const errs = await E(() => window.__preview.errors.slice()); check('page loaded', !errs.filter((e) => !/404/.test(e)).length && (await E(() => !!window.__preview.city)), errs); step('loaded');
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const M = (k, a) => E(([f, x]) => window.__preview.city.market[f](x), [k, a]), S = () => M('state');
  const until = async (fn, ms = 60000) => { const end = Date.now() + ms; for (;;) { const s = await S(); if (fn(s)) return s; if (Date.now() > end) return s; await frames(2); } };
  const shot = async (f) => { await page.screenshot({ path: path.join(OUT, `${f}_${TAG}.png`), timeout: 300000 }); };
  const hour = (h) => E((x) => { const g = window.__preview.game; if (g.campaign && g.campaign() && g.campaign().setHour) g.campaign().setHour(x); else g._game.setHour(x); window.__preview.city.hourSet(x); }, h);
  const go = async ([x, y, deg]) => { await E(([a, b, d]) => { window.__preview.placeKm(a, b, null, d); if (window.__preview.face) window.__preview.face(d); }, [x, y, deg]); await frames(4); };
  const walk = async (s, keys = ['KeyW']) => { for (const k of keys) await page.keyboard.down(k); const end = Date.now() + s * 1000; while (Date.now() < end) await frames(2); for (const k of keys) await page.keyboard.up(k); };
  const ready = async () => { const s = await until((x) => x.kits.length >= 1 && x.sites > 5, 90000); await until((x) => x.kits.length >= Math.min(4, Number(process.env.MARKET_KITS || 3)), 40000); return s; };
  // where everybody stands: in the goods, a wall, the lane, another one
  const places = async (part, most = 5.4) => {
    const p = (await M('people')).filter((x) => x.shown >= 0 || x.full), bad = p.filter((x) => x.seat < 0.1 && x.room < 0.12 && x.mode === 'post' && !x.full); check(`${part}: nobody in goods, houses or trees`, !bad.length, bad.slice(0, 5));
    const wall = p.filter((x) => x.wall && x.role !== 'seller'); check(`${part}: no buyer is in a wall or on a roof (the world's own collision)`, !wall.length, wall.slice(0, 4));
    const lane = p.filter((x) => x.role !== 'seller' && x.mode === 'post' && x.side > most); check(`${part}: the lane's middle is free`, !lane.length, lane.slice(0, 4).map((x) => [x.role, x.x, x.y, x.side]));
    const air = p.filter((x) => x.ground === null || Math.abs(x.z - x.seat - x.ground) > 0.25); check(`${part}: all on the ground or on their seats`, !air.length, air.slice(0, 4).map((x) => [x.role, x.z, x.seat, x.ground]));
    const two = []; for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) if (Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y) < 0.42 && p[i].mode === 'post' && p[j].mode === 'post') two.push([p[i].id, p[j].id]); check(`${part}: nobody in another person`, !two.length, two.slice(0, 5));
  };
  const sellers = async (part, share = 0.97) => { const l = (await M('stalls', 76)).filter((x) => x.seen && !x.trade), no = l.filter((x) => !x.seller); check(`${part}: the open stalls in the picture have their sellers`, l.length >= 5 && no.length <= l.length * (1 - share), { stalls: l.length, without: no.map((x) => [x.x, x.y, x.d]), buyers: l.reduce((a, x) => a + x.buyers, 0) }); return l; };
  await hour(9.5);
  for (const part of PARTS) {
    step(part);
    if (part === 'day') {
      await go(AT.market); console.log('  ' + JSON.stringify(await ready())); await E(() => window.__preview.city.fill()); await frames(12); await shot('day_1'); report.numbers.day = await sellers('day'); await places('day'); console.log('  ' + JSON.stringify(await S()));
      await go(AT.end); await frames(10); await shot('day_2'); await sellers('day, from the end of the street'); await go(AT.market2); await frames(10); await shot('day_3'); await sellers('day, the other way'); await walk(8); await shot('day_4'); await sellers('day, after a walk'); await places('day, after a walk'); await go(AT.side); await frames(10); await shot('day_5'); console.log('  ' + JSON.stringify(await S()));
    } else if (part === 'near') {
      await go(AT.market); await ready(); await M('hold', true);
      // before three stalls: the still ones, then the full ones in their place
      const st = (await M('stalls', 40)).filter((x) => x.seller && x.buyers > 0 && !x.trade).slice(0, 12); let all = [], k = 0;
      for (const q of [st[0], st[3], st[7]].filter(Boolean)) {
        k++; const side = q.x < 9000 ? 1 : -1; await go([(q.x + side * 5.2) / 1000, q.y / 1000, side > 0 ? 270 : 90]); await frames(6); await shot(`near_${k}_still`); await M('hold', false); const s = await until((x) => x.full >= 2, 40000); await frames(3); await M('pause', true); await frames(2); const c = await M('compare'); await shot(`near_${k}_full`); await M('pause', false); console.log('  ' + JSON.stringify(c)); all = all.concat(c); check(`near ${k}: the nearest are full people`, s.full >= 2, { full: s.full, pool: s.pool });
        await M('hold', true); await frames(4); const back = await S(); check(`near ${k}: and still ones again when he has gone on`, back.full === 0, back.full); }
      check('near: the same place, turn, colours and pose as before', all.length >= 4 && all.every((c) => c.place < 0.03 && c.turn < 0.03 && c.colour < 0.02 && c.mean < 0.05 && c.most < 0.16), all.map((c) => [c.does, c.place, c.turn, c.colour, c.mean, c.most])); await M('hold', false);
      // walking past them: he sees the change at more than four metres, never one a frame after the other of the same person
      await go([8.9945, 9.352, 180]); await frames(8); const T0 = (await E(() => window.__preview.city.state())).t; await walk(14); const T = (await M('trace')).filter((x) => x.t >= T0); const ins = T.filter((x) => x.in); check('near: changed well before he is there', (ins.length > 0 || !PHONE) && ins.every((x) => x.d > 3.5 || x.t < T0), T.slice(-14)); await shot('near_walk');
    } else if (part === 'fear') {
      await go(AT.market); await ready(); await frames(10); const was = await M('people'); await shot('fear_0'); await M('alarm', 25); await frames(10); await shot('fear_1'); await frames(16); await shot('fear_2'); const ran = (await S()).stat; const now = (await M('people')).filter((p) => p.d < 20 && !p.full), duck = now.filter((p) => p.mode === 'duck').length, go1 = now.filter((p) => p.mode === 'go').length; check('fear: they duck or run', now.length > 5 && duck + go1 >= now.length * 0.9 && ran.fled > 0 && ran.ducked > 0, { fled: ran.fled, ducked: ran.ducked, near: now.length, duck, run: go1 });
      const end = Date.now() + 25000; while (Date.now() < end && (await M('people')).some((p) => p.mode === 'go')) await frames(3); await places('fear, after they ran', 9); await shot('fear_3'); await M('calm'); const e2 = Date.now() + 45000; let left = []; do { await frames(5); left = (await M('people')).filter((p) => p.mode !== 'post'); } while (left.length && Date.now() < e2); const after = await M('people'); const home = after.filter((p) => { const w = was.find((x) => x.id === p.id); return w && Math.hypot(w.x - p.x, w.y - p.y) < 0.4; }).length; check('fear: quiet again, most are back in their places', home >= was.length * 0.7, { home, of: was.length, left: left.length }); await places('fear, later', 7.6);
    } else if (part === 'night') {
      await go(AT.market); await ready(); await hour(22); await go(AT.lane || [8.836, 9.33, 0]); await frames(4); await go(AT.market); await E(() => window.__preview.city.fill()); await frames(14); await shot('night_1'); const l = (await M('stalls', 90)).filter((x) => !x.trade), shut = l.filter((x) => !x.seller && x.cover).length, lamp = l.filter((x) => x.lamp).length; check('night: most stalls are covered and empty, a few have a lamp', l.length > 8 && shut >= l.length * 0.7 && shut + lamp >= l.length * 0.95, { stalls: l.length, shut, lamp }); await go(AT.market2); await frames(10); await shot('night_2'); check('night: no buyers', !(await M('people')).some((p) => p.role !== 'seller'), (await S()).roles); await hour(9.5);
    } else if (part === 'cost') {
      const sample = () => E(() => new Promise((done) => {
        const a = window.__preview, C = a.game._game.city, r = a.game._game.c.renderer, L = { calls: [], tris: [], market: [], city: [], live: [] }; let k = 0, f0 = a.frames;
        const f = () => { if (a.frames !== f0) { f0 = a.frames; const q = a.quality(); L.calls.push(q.calls ?? r.info.render.calls); L.tris.push(q.triangles ?? r.info.render.triangles); L.market.push(C.folk.stat.ms); L.city.push(C.stat.ms); L.live.push(C.live.length); if (++k >= 40) { const m = (l) => l.sort((x, y) => x - y)[l.length >> 1]; done({ calls: m(L.calls), tris: m(L.tris), marketMs: +m(L.market).toFixed(3), marketMsMean: +(L.market.reduce((x, y) => x + y) / k).toFixed(3), cityMs: +m(L.city).toFixed(2), live: m(L.live), programs: r.info.programs.length, geo: r.info.memory.geometries, tex: r.info.memory.textures }); return; } } requestAnimationFrame(f); }; f();
      }));
      const out = {}; for (const [k, at] of [['street', AT.market], ['end', AT.end], ['other way', AT.market2]]) { await go(at); await ready(); await E(() => window.__preview.city.fill()); await frames(10); const s = await S(); const mine = await E(() => new Promise((done) => { const a = window.__preview, r = a.game._game.c.renderer, own = r.renderBufferDirect; let c = 0, t = 0, f0 = -1; r.renderBufferDirect = function (cam, sc, g, m, o, grp) { const c0 = r.info.render.calls, t0 = r.info.render.triangles; own.call(r, cam, sc, g, m, o, grp); if (o.name === 'city_stills') { c += r.info.render.calls - c0; t += r.info.render.triangles - t0; } }; const f = () => { if (f0 < 0) { f0 = a.frames; c = t = 0; } else if (a.frames > f0) { r.renderBufferDirect = own; done([c / (a.frames - f0), Math.round(t / (a.frames - f0))]); return; } requestAnimationFrame(f); }; requestAnimationFrame(f); })); const on = await sample(); await shot(`cost_${k.replace(' ', '_')}_on`); await M('show', false); await frames(4); const hid = await sample(); await M('show', true); await M('on', false); await frames(8); const off = await sample(); await shot(`cost_${k.replace(' ', '_')}_off`); await M('on', true); await frames(4); out[k] = { mine, on, hidden: hid, off, stills: s.shown, tris: s.tris, near: s.near }; console.log('  ' + JSON.stringify({ [k]: out[k] })); }
      report.numbers.cost = out; const L = Object.values(out); check('cost: at most 3 draws and 12,000 triangles more', L.every((x) => x.mine[0] >= 1 && x.mine[0] <= 3 && x.mine[1] <= 12000), L.map((x) => ({ its: x.mine, wholePicture: [x.on.calls - x.off.calls, x.on.tris - x.off.tris] }))); check('cost: no shader of its own', L.every((x) => x.on.programs === x.off.programs), L.map((x) => [x.on.programs, x.off.programs])); check('cost: the frame', true, L.map((x) => x.on.marketMs));
    } else if (part === 'town') {
      await go(AT.town); await until((x) => x.sites > 0 && x.kits.length > 1, 90000); await E(() => window.__preview.city.fill()); await frames(12); await shot('town_1'); const l = await M('stalls', 80); check('town: the stalls of the land have sellers', l.length >= 4 && l.filter((x) => x.seen && !x.seller).length <= 1, l.slice(0, 12)); await places('town');
      const q = l.filter((x) => x.seller).sort((a, b) => a.d - b.d)[0]; if (q) { const p = (await M('people')).find((x) => x.role === 'buyer') || { x: q.x, y: q.y - 4 }; const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1; await go([(q.x + dx / d * 7) / 1000, (q.y + dy / d * 7) / 1000, (Math.atan2(-dx, -dy) * 180) / Math.PI]); await frames(12); await shot('town_2'); }
    }
  }
  check('no error in the page', !report.errors.filter((e) => !/404|Failed to load/.test(e)).length, report.errors.slice(0, 5));
} catch (e) { failed = true; console.log('FAIL Error ' + (e && e.stack || e)); report.errors.push(String(e)); }
fs.writeFileSync(path.join(OUT, `${PARTS.join('_').slice(0, 40)}_${TAG}.json`), JSON.stringify(report, null, 1)); await browser.close(); server.close(); console.log(failed ? 'FAILED' : 'PASSED'); process.exit(failed ? 1 : 0);
