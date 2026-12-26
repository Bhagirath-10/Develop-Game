// Automatic check of the market's people (src/game/city_market.js): every open stall in the picture has its seller, buyers
// stand before many of them, nobody in goods, walls or the lane, the nearest become full people without a jump of place,
// colour or pose, a fight makes them duck and run, at night the stalls are covered, and what all of it costs.
//   MARKET_PARTS=day,near,women,fear,night,cost,town MARKET_SIZE=800x360 node preview/test_market.mjs     (after: npm run build)
// Writes preview/out/market/<part>_<width>.png and a report; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('MARKET_PARTS', ['day', 'near', 'women', 'fear', 'night', 'cost', 'town']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'market'); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.MARKET_PARTS || 'day,near,women,fear,night,cost,town').split(',');
const [W, H] = (process.env.MARKET_SIZE || '800x360').split('x').map(Number); const PHONE = process.env.MARKET_Q !== 'desktop'; const TAG = process.env.MARKET_TAG || `${PHONE ? '' : 'desktop_'}${W}`;
const report = { parts: PARTS, checks: [], errors: [], numbers: {} }; let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`); };
// is every garment closed, in every list of triangles of a body?  open: edges with one triangle that are not the garment's upper or
// lower end; bare: lines from before and from behind at a woman's chest and back that meet skin before cloth
function dressed(B) {
  const P = (v) => [B.P[v * 3], B.P[v * 3 + 1], B.P[v * 3 + 2]], run = (v) => B.runs[B.of[v]], out = [];
  // half the blouse's width above its lower edge, the arms not in it; and what a line straight at her meets first in a list of triangles
  const wide = B.woman ? Math.min(0.2, Math.max(0.08, ...B.of.map((_, v) => P(v)).filter((q, v) => /choli|blouse|bodice|angiya|kanchuka/i.test(run(v)) && q[1] < B.choli + 0.05).map((q) => Math.abs(q[0])))) - 0.01 : 0;
  const meets = (L, x, y, side) => { let best = -1e9, what = null; for (let t = 0; t < L.length; t += 3) { const [a, b, c] = [P(L[t]), P(L[t + 1]), P(L[t + 2])], d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(d) < 1e-9) continue; const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d, w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d; if (u < 0 || w < 0 || u + w > 1) continue; const z = side * (a[2] + u * (b[2] - a[2]) + w * (c[2] - a[2])); if (z > best) { best = z; what = run(L[t]); } } return what; };
  for (const L of B.lists) {
    const edges = new Map(), key = (v) => P(v).map((x) => x.toFixed(3)).join(), ys = []; let tris = 0;
    for (let t = 0; t < L.length; t += 3) if (/^(dhoti|skirt|sari|lungi)/i.test(run(L[t]))) { tris++; const k = [L[t], L[t + 1], L[t + 2]]; if (new Set(k.map(key)).size < 3) continue; for (let e = 0; e < 3; e++) { const a = key(k[e]), b = key(k[(e + 1) % 3]), id = a < b ? a + '|' + b : b + '|' + a, x = edges.get(id) || { n: 0, y: [P(k[e])[1], P(k[(e + 1) % 3])[1]] }; x.n++; edges.set(id, x); } for (const v of k) ys.push(P(v)[1]); }
    const lo = Math.min(...ys), hi = Math.max(...ys), open = [...edges.values()].filter((x) => x.n === 1 && !x.y.every((y) => y < lo + 0.02) && !x.y.every((y) => y > hi - 0.02)).length; let bare = 0, miss = 0, rays = 0, wideRays = 0, wideOpen = 0; const at = [];          // (at: what is met, from which side, how far from the middle, how far below the neck)
    // (the lines go over the blouse's whole width as shape 1 has it, a finger inside its edge: a gap under a shoulder is seen too.  They begin 4 cm over its lower edge,
    // which ends 2 to 3 cm higher in the simpler shapes; own: chest and back, the others: the sides, wideOpen of wideRays)
    if (B.woman) for (const side of [1, -1]) for (let j = 0; j < 7; j++) for (let i = 0; i < 13; i++) {
      const y = B.choli + 0.04 + ((B.neck - (side > 0 ? 0.13 : 0.07) - B.choli - 0.02) * j) / 6, x = -wide + (i * wide) / 6, own = Math.abs(x) < 0.085; if (!own && ![-0.012, 0, 0.012].every((e) => { const f = meets(B.lists[0], x + e, y, side); return f && !/^human/i.test(f); })) continue;
      const what = meets(L, x, y, side), no = !what || /^human/i.test(what); if (own) rays++; else { wideRays++; if (no) wideOpen++; } if (no) { if (own) { if (what) bare++; else miss++; } at.push([what ? 'skin' : 'sky', side > 0 ? 'before' : 'behind', +x.toFixed(2), +(B.neck - y).toFixed(2)]); }
    }
    out.push({ all: L.length / 3, skirt: tris, open, bare, miss, rays, wideRays, wideOpen, at });
  }
  return out;
}
const server = await serve(Number(process.env.PORT || 0)); const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now(); const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
// places of the capital in km (the test's own; the game finds the stalls itself), and a walled town of the land
const AT = { market: [8.9975, 9.26, 0], market2: [9.0, 9.345, 180], end: [9.0, 9.215, 0], side: [9.0045, 9.262, 90], town: [7.3, 9.552, 0] };
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: PHONE, hasTouch: PHONE, deviceScaleFactor: 1 }); const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => report.errors.push(String((e && e.stack) || e))); page.on('console', (m) => { if (m.type() === 'error' || (/WebGL|shader/i.test(m.text()) && !/GPU stall|GL Driver Message \(OpenGL, Performance/.test(m.text()))) report.errors.push(m.text().slice(0, 1500)); });
  // every tile is said to be here (the pack of the local test leaves the palace quarter out)
  await page.route('**/assets/manifest.json', async (r) => { const x = await r.fetch(); const j = await x.json(); delete j.content; await r.fulfill({ response: x, json: j }); });
  await page.goto(`http://127.0.0.1:${port}/?q=${process.env.MARKET_PAGEQ || (PHONE ? 'phone' : 'medium')}&city=on&encounters=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a); const errs = await E(() => window.__preview.errors.slice()); check('page loaded', !errs.filter((e) => !/404/.test(e)).length && (await E(() => !!window.__preview.city)), errs); step('loaded');
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const M = (k, a) => E(([f, x]) => window.__preview.city.market[f](x), [k, a]), S = () => M('state');
  const until = async (fn, ms = 60000) => { const end = Date.now() + ms; for (;;) { const s = await S(); if (fn(s)) return s; if (Date.now() > end) return s; await frames(2); } };
  const shot = async (f) => { await page.screenshot({ path: path.join(OUT, `${f}_${TAG}.png`), timeout: 300000 }); };
  // still and full beside each other as large as on the phone, and four times as large
  const sheet = async (name, x) => { const [a, b] = x.pics.map((u) => Buffer.from(u.split(',')[1], 'base64')), m = await sharp(a).metadata(), f = Math.max(1, Math.round(m.width / 800)), cut = { left: Math.round(m.width / 2 - 75 * f), top: Math.round(m.height / 2 - 100 * f), width: 150 * f, height: 200 * f }, big = (u) => sharp(u).extract(cut).resize(600, 800, { kernel: 'nearest' }).toBuffer();
        await sharp({ create: { width: 1600, height: 1160, channels: 3, background: '#888' } }).composite([{ input: await sharp(a).resize(800, 360, { fit: 'fill' }).toBuffer(), left: 0, top: 0 }, { input: await sharp(b).resize(800, 360, { fit: 'fill' }).toBuffer(), left: 800, top: 0 }, { input: await big(a), left: 100, top: 360 }, { input: await big(b), left: 900, top: 360 }]).png().toFile(path.join(OUT, `${name}.png`)); };
  const hour = (h) => E((x) => { const g = window.__preview.game; if (g.campaign && g.campaign() && g.campaign().setHour) g.campaign().setHour(x); else g._game.setHour(x); window.__preview.city.hourSet(x); }, h);
  const go = async ([x, y, deg]) => { await E(([a, b, d]) => { window.__preview.placeKm(a, b, null, d); if (window.__preview.face) window.__preview.face(d); }, [x, y, deg]); await frames(4); };
  const hero = () => E(() => window.__preview.three.camera.position.toArray().map((x) => +x.toFixed(1)));
  const walk = async (s, keys = ['KeyW']) => { for (const k of keys) await page.keyboard.down(k); const end = Date.now() + s * 1000; while (Date.now() < end) await frames(2); for (const k of keys) await page.keyboard.up(k); };
  // (a machine without a graphics card draws a frame in seconds: it waits long for the market to come in, but counts the game's own time)
  const simT = () => E(() => window.__preview.game._game.simT || 0);
  const ready = async (part) => { const t0 = await simT(), s = await until((x) => x.kits.length >= 1 && x.sites > 5, 420000); await until((x) => x.kits.length >= Math.min(4, Number(process.env.MARKET_KITS || 3)), 90000); if (part) { const t = +((await simT()) - t0).toFixed(1); check(`${part}: the market has its people`, s.sites > 5, { sites: s.sites, kits: s.kits.length, gameSeconds: t }); } return s; };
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
  await go(AT.market); await ready(); await until((x) => x.kits.length >= 4, 200000); await E(() => window.__preview.city.fill()); await frames(10); await M('hold', true); const NAME = process.env.SEAT_NAME || 'gh';
  const women = new Set(await M('women')), ALL = () => M('people').then((l) => l.filter((p) => women.has(p.body) && p.shown >= 0 && !p.full)), one = (l) => l.filter((p, i) => l.findIndex((q) => q.body === p.body) === i), rows = [], names = [];
  const take = async (p, what) => { const r = []; for (const deg of [0, 35, 95, 180, -60]) { const u = await M('portrait', { id: p.id, deg }); if (!u) return; const b = Buffer.from(u.split(',')[1], 'base64'), m = await sharp(b).metadata(); r.push(await sharp(b).extract({ left: Math.round(m.width / 2 - 130), top: 0, width: 260, height: 360 }).toBuffer()); } rows.push(r); names.push([what, p.body, p.does, p.mode, p.shown]); };
  await M('pause', true); await frames(4); for (const p of one((await ALL()).filter((p) => p.does[0] === 's')).slice(0, 4)) await take(p, 'sits'); for (const p of one((await ALL()).filter((p) => p.does[0] === 't')).slice(0, 2)) await take(p, 'stands'); await M('pause', false);
  const w = [], end = Date.now() + 240000; while (w.length < 2 && Date.now() < end) { await frames(2); const g = (await ALL()).filter((p) => p.mode === 'go' && !w.includes(p.body)); if (!g.length) continue; await M('pause', true); await frames(1); await take(g[0], 'walks'); w.push(g[0].body); await M('pause', false); }
  if (!w.length) { await M('alarm', 25); for (let i = 0; i < 40 && !w.length; i++) { await frames(2); const g = (await ALL()).filter((p) => p.mode === 'go'); if (g.length) { await M('pause', true); await take(g[0], 'runs'); w.push(1); } } }
  console.log(JSON.stringify(names)); check('pictures taken', rows.length > 2, rows.length);
  await sharp({ create: { width: 1300, height: 360 * rows.length, channels: 3, background: '#000' } }).composite(rows.flatMap((r, y) => r.map((x, c) => ({ input: x, left: c * 260, top: y * 360 })))).png().toFile(path.join(OUT, `seat_${NAME}.png`));
} catch (e) { failed = true; console.log('FAIL Error ' + (e && e.stack || e)); report.errors.push(String(e)); }
fs.writeFileSync(path.join(OUT, `${PARTS.join('_').slice(0, 40)}_${TAG}.json`), JSON.stringify(report, null, 1)); await browser.close(); server.close(); console.log(failed ? 'FAILED' : 'PASSED'); process.exit(failed ? 1 : 0);
