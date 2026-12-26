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
  for (const part of PARTS) {
    step(part);
    if (part === 'day') {
      await go(AT.market); console.log('  ' + JSON.stringify(await ready('day'))); await E(() => window.__preview.city.fill()); await frames(12); await shot('day_1'); report.numbers.day = await sellers('day'); await places('day'); console.log('  ' + JSON.stringify(await S()));
      await go(AT.end); await frames(10); await shot('day_2'); await sellers('day, from the end of the street'); await go(AT.market2); await frames(10); await shot('day_3'); await sellers('day, the other way'); await walk(8); await shot('day_4'); await sellers('day, after a walk'); await places('day, after a walk'); await go(AT.side); await frames(10); await shot('day_5'); console.log('  ' + JSON.stringify(await S()));
    } else if (part === 'near') {
      await go(AT.market); await ready(); await M('hold', true);
      // before three stalls: the still ones, then the full ones in their place
      const st = (await M('stalls', 40)).filter((x) => x.seller && x.buyers > 0 && !x.trade).slice(0, 12); let all = [], k = 0;
      for (const q of [st[0], st[3], st[7]].filter(Boolean)) {
        k++; const side = q.x < 9000 ? 1 : -1; await go([(q.x + side * 5.2) / 1000, q.y / 1000, side > 0 ? 270 : 90]); await frames(6); await shot(`near_${k}_still`); await M('hold', false); const s = await until((x) => x.full >= 2, 40000); await frames(3); await M('pause', true); await frames(2); const c = await M('compare'); await shot(`near_${k}_full`); await M('pause', false); console.log('  ' + JSON.stringify(c)); all = all.concat(c); check(`near ${k}: the nearest are full people`, s.full >= 2, { full: s.full, pool: s.pool });
        await M('hold', true); await frames(4); const back = await S(); check(`near ${k}: and still ones again when he has gone on`, back.full === 0, back.full); }
      // every pose he can stand still in, at both its ends and with the head turned: the still one is the full one there (bones are joined up to 3 cm).  The control: forearms that turn with the head
      { const one = { ...(st[0]) }, side = one.x < 9000 ? 1 : -1, HEAD = 0.9; await go([(one.x + side * 5.2) / 1000, one.y / 1000, side > 0 ? 270 : 90]); await M('hold', false); await until((x) => x.full >= 2, 40000); await frames(3); await M('pause', true); await frames(2);
        const who = (await M('compare')).filter((c) => c.from[0] === 't').map((c) => c.id), PAIRS = [['t0', 't1'], ['tt0', 'tt1'], ['tp0', 'tp1'], ['tl0', 'tl1'], ['th0', 'th1'], ['tf0', 'tf1'], ['tk0', 'tk1'], ['tw0', 'tw1'], ['tc0', 'tc1']], tell = (c) => c && { off: [c.hand, c.rest, c.mean], id: c.id, body: c.body, pose: [c.from, c.to, c.k], bone: c.bone, at: c.at };
        const all9 = async (v) => { await M('swing', v); await M('keep', true); const r = []; for (const [a, b] of PAIRS) for (const k of [0, 1]) { for (const id of who) await M('strike', [id, a, b, k, HEAD]); await frames(3); r.push(...(await M('compare')).filter((c) => who.includes(c.id))); } r.sort((a, b) => b.most - a.most); return { r, kept: await M('keep', false) }; };
        const old = await all9(true), now = await all9(false), w = old.kept.hand; check('near: in every pose, the head turned, the still one stands as the full one', now.r.length >= 18 && now.r[0].most < 0.05, { poses: now.r.length, worst: tell(now.r[0]), hand: Math.max(...now.r.map((c) => c.hand)), rest: Math.max(...now.r.map((c) => c.rest)), mean: Math.max(...now.r.map((c) => c.mean)) });
        check('near: the check sees forearms that swing with the head', old.r.length >= 18 && old.r[0].hand > 0.1, { worst: tell(old.r[0]), rest: Math.max(...old.r.map((c) => c.rest)), mean: Math.max(...old.r.map((c) => c.mean)) });
        // the same one in the same pose, before and after
        if (w) { await sheet('arm_before', w); await M('strike', [w.what.id, w.what.from, w.what.to, w.what.k, HEAD]); await frames(3); const x = await M('beside', [w.what.id, w.what.at]); if (x) await sheet('arm_after', x); }
        await M('pause', false); await M('hold', true); await frames(4); await M('keep', true); }
      // (a hand on its way from one pose to another is blended a little differently: nobody is exchanged in that half second)
      // (five more stalls only for the worst pair that can be found: the two nearest of each are measured in twenty moments)
      for (const q of [st[1], st[2], st[4], st[5], st[6]].filter(Boolean)) { const side = q.x < 9000 ? 1 : -1; await go([(q.x + side * 5.2) / 1000, q.y / 1000, side > 0 ? 270 : 90]); await M('hold', false); await until((x) => x.full >= 2, 40000); for (let i = 0; i < 20; i++) { await frames(4); await M('compare'); } await M('hold', true); await frames(4); }
      check('near: the same place, turn, colours and pose as before', all.length >= 4 && all.every((c) => c.place < 0.03 && c.turn < 0.03 && c.colour < 0.02 && c.mean < 0.05 && c.most < (c.from.replace(/\d/, '') === c.to.replace(/\d/, '') ? 0.16 : 0.45)), all.map((c) => [c.from, c.to, c.k, c.place, c.turn, c.colour, c.mean, c.most])); await M('hold', false);
      // walking past them: he sees no change near him, never one a frame after the other of the same person
      await go([8.9945, 9.352, 180]); await frames(8); const P0 = await hero(); let at = P0, went = 0, still = 0;
      // (by the metres he has gone, not by the clock: on a slow machine 96 seconds were 4 metres, and he had passed nobody; does a buyer stand in his way, he goes round him, as a player does)
      // Each change of the walk is measured at once, as the pairs above: in a crowd (16 people within 9 m, two full ones on a phone) somebody becomes the nearest who stands close already.
      await E(() => { const M = window.__preview.city.market, W = window.__changes = []; let last = M.trace().at(-1); const frame = () => new Promise((r) => requestAnimationFrame(r)); window.__watching = true;
        (async () => { while (window.__watching) { await frame(); const T = M.trace(), at = last ? T.findIndex((x) => x.t === last.t && x.id === last.id && x.in === last.in) : -1, fresh = T.slice(at + 1).filter((x) => x.in); last = T.at(-1) || last; if (!fresh.length) continue; M.pause(true); await frame(); await frame(); const c = M.compare(); for (const x of fresh) W.push({ ...x, pair: c.find((q) => q.id === x.id) || null }); M.pause(false); } })(); });
      for (const end = Date.now() + 900000; went < 14 && still < 12 && Date.now() < end;) { await walk(still ? 2 : 4, still ? ['KeyW', still % 6 < 3 ? 'KeyA' : 'KeyD'] : ['KeyW']); const p = await hero(), d = Math.hypot(p[0] - at[0], p[2] - at[2]); went += d; still = d < 0.05 ? still + 1 : 0; at = p; }
      await E(() => { window.__watching = false; }); await frames(4); const changes = await E(() => window.__changes);
      // the worst pair of the hands and of all the rest, still and full in the same moment, 3.5 m off (no change is nearer): to be looked at
      const kept = await M('keep', false); for (const w of ['hand', 'rest']) { const x = kept[w]; check(`near: the worst pair is really drawn, still and full (${w})`, !!x && x.still > 1500 && x.full > 1500, x && { off_m: +x.off.toFixed(3), at_m: x.d, points: { still: x.still, full: x.full, differ: x.differ }, ...x.what }); if (!x) continue;
        await sheet('worst_' + w, x); }
      // farther than 3.5 m: as it is.  Nearer: only if nobody can see it (the corners 2.5 cm on average and 6 cm at most, the colours 0.01, the same place and turn), and it is told as a known point
      const unseen = (c) => !!c && c.mean <= 0.025 && c.most <= 0.06 && c.colour <= 0.01 && c.place < 0.03 && c.turn < 0.03, close = changes.filter((x) => x.d <= 3.5), tell = (x) => `${x.d} m, person ${x.id}, ${x.pair ? `${x.pair.from}>${x.pair.to} ${x.pair.k}, corners ${x.pair.mean} m on average and ${x.pair.most} m at most (${x.pair.where}), colour ${x.pair.colour}, place ${x.pair.place}, turn ${x.pair.turn}` : 'not measured'}`;
      for (const x of close.filter((y) => unseen(y.pair))) console.log('KNOWN POINT, NOT REPAIRED: changed near him, not to be seen: ' + tell(x));
      check('near: changed well before he is there, or so that nobody can see it', (changes.length > 0 || !PHONE) && close.every((x) => unseen(x.pair)), { changes: changes.length, near: close.length, seen: close.filter((x) => !unseen(x.pair)).map(tell) });
      console.log('  walked: ' + JSON.stringify({ metres: +went.toFixed(1), from: P0, to: await hero(), full: (await S()).full, near: (await M('people')).filter((p) => p.d < 9).map((p) => [p.id, p.d, p.mode, p.does]) }));
      // (the control: the same comparison with a full one turned by 20 degrees, and with one of another colour, must not pass)
      await M('pause', true); await frames(2); const fulls = await M('compare'), a = fulls[0], b = fulls[1] || fulls[0]; for (const [who, how] of a ? [[a, 'turn'], [b, 'colour']] : []) { const c = await E(([id, h]) => { const m = window.__preview.city.market; m.spoil([id, h]); const x = m.compare().find((q) => q.id === id); m.spoil([id, 'back']); return x; }, [who.id, how]); check(`near: the check sees a spoiled one (${how})`, !!c && !unseen(c) && (how === 'turn' ? c.turn > 0.3 : c.colour > 0.2), c); } check('near: there was one to spoil', !!a); await M('pause', false);
      await shot('near_walk');
    } else if (part === 'women') {
      // the clothes: whole at every distance, and never put away
      await go(AT.market); await ready(); await E(() => window.__preview.city.fill()); await frames(10);
      // (every woman the street may bring, not only who stands here: which of them come is chance; MARKET_WOMEN=a.b: these too)
      const TORN = 'town_sweeper_kamla', real = await M('women'), ask = [...new Set([...real, ...((await M('has', TORN)) ? [TORN] : []), ...(process.env.MARKET_WOMEN || '').split('.').filter(Boolean)])]; for (const id of ask) { await M('one', id); await frames(1); }
      const bodies = await M('bodies'), res = Object.fromEntries(Object.entries(bodies).map(([k, b]) => [k, dressed(b)])); console.log('  ' + JSON.stringify(res)); const women = Object.keys(bodies).filter((k) => bodies[k].woman), every = Object.values(res).flat();
      check('women: every skirt and dhoti is closed all round in every list of triangles', every.length > 4 && every.every((x) => x.skirt >= 12 && x.open === 0), Object.entries(res).map(([k, l]) => [k, ...l.map((x) => [x.skirt, x.open])]));
      // whole: chest and back are cloth in shapes 1 to 3; 4 and 5 may miss one point: they are never nearer than 7.6 m and 16.6 m (the steps
      // of city_market.js lod() at their nearest, 0.38), where a woman is 66 and 30 px high on a phone 360 px high and nothing of it is to be seen
      // (looked at from four sides).  Of all lines, the sides with them, at most 2 % (12 % in 4 and 5) go past her: simpler shapes are
      // narrower at the outermost finger
      const holes = (k) => res[k].map((x, i) => (x.bare + x.miss > (i < 3 ? 0 : 1) || x.wideOpen + x.bare + x.miss > (x.rays + x.wideRays) * (i < 3 ? 0.02 : 0.12) ? i + 1 : 0)).filter(Boolean);
      check('women: chest and back are cloth, from before and from behind, in every list', women.length > 0 && women.every((k) => k === TORN || !holes(k).length), women.filter((k) => k !== TORN).map((k) => [k, ...res[k].map((x) => [x.bare, x.miss, x.wideOpen, x.rays + x.wideRays])]));
      if (res[TORN]) check('women: the check sees the torn one (her shoulders come off the blouse in shapes 3 to 5; nobody in the street has her body)', holes(TORN).length > 0, [TORN, holes(TORN), ...res[TORN].map((x) => [x.bare, x.miss, x.wideOpen])]); else console.log('  INFO ' + TORN + ' is not in this page: the check had no torn one to see');
      // a woman who sits: no foot or shin lies bare on her skirt, in any list; and she stands with her feet.  (It names whom it did not ask)
      { const lent = await M('lent'), sat = {}; for (const id of real.filter((k) => bodies[k] && bodies[k].woman)) { sat[id] = await M('seated', id); await frames(1); } const l = Object.entries(sat), not = lent.filter((k) => !sat[k]);
        check(`women: no bare leg on the skirt of one who sits: ${l.length} of ${lent.length} women asked`, l.length > 0 && real.every((k) => sat[k]) && l.every(([, x]) => x.every((q) => q[2] === 0 && q[3] === 0)), { not_asked: not, lists: sat });
        check('women: she stands with her feet, and the check sees them on the skirt if she keeps them', l.every(([, x]) => x[0][0] > 0) && l.some(([, x]) => x.some((q) => q[1] > 0)), l.map(([k, x]) => [k, x.map((q) => q[0]), x.map((q) => q[1])])); }
      check('women: every woman the street may bring was asked', ask.length >= 1 && ask.every((k) => res[k]), { asked: ask, triangles: Object.fromEntries(Object.entries(res).map(([k, l]) => [k, l.map((x) => x.all)])) });
      const rows = []; for (const id of ask.filter((k) => bodies[k] && bodies[k].woman)) for (const [c, [l, deg]] of [[0, 0], [0, 180], [0, 90], [2, 0], [2, 180], [3, 180], [4, 0], [4, 180]].entries()) rows.push({ id, c, img: await sharp(Buffer.from((await M('alone', { id, l, deg })).split(',')[1], 'base64')).resize(200, 200, { fit: 'cover' }).toBuffer() });
      const ids = [...new Set(rows.map((x) => x.id))]; for (let q = 0; q < ids.length; q += 5) { const l = ids.slice(q, q + 5); await sharp({ create: { width: 1600, height: l.length * 200, channels: 3, background: '#888' } }).composite(rows.filter((x) => l.includes(x.id)).map((x) => ({ input: x.img, left: x.c * 200, top: l.indexOf(x.id) * 200 }))).png().toFile(path.join(OUT, `women_alone_${q / 5}_${TAG}.png`)); } console.log('  rows of women_alone: ' + ids.join(' '));
      const gone = {}; for (const k of women) gone[k] = await M('looks', k); check('women: no look puts choli, skirt, sash or shoulder cloth away', women.every((k) => !Object.keys(gone[k]).some((m) => /choli|blouse|dhoti|skirt|sari|sash|uttariya/i.test(m))), gone);
      await M('letGo');
      // the veil and the mantle hang to the body's own front, however she stood when she put them on
      const hung = await M('hung'); check('women: veil and mantle hang straight on every full body', hung.length > 0 && hung.every((x) => x[2] < 0.02), hung);
      // six of them close by: the still one, and the full one in her place, from three sides
      await M('hold', true); const seen = [], six = []; const took = async (id, name) => { for (const deg of [20, 180, 95]) { const u = await M('portrait', { id, deg }); if (!u) return; six.push([name, deg, await sharp(Buffer.from(u.split(',')[1], 'base64')).resize({ height: 360 }).toBuffer()]); } };
      // (who has gone away before all six pictures of her were taken does not count: another one)
      for (let i = 0, tries = 0; i < 6 && tries < 14; tries++) { const had = six.length;
        const l = (await M('people')).filter((p) => bodies[p.body] && bodies[p.body].woman && !p.hide && !p.wall && !p.empty && !seen.includes(p.id) && p.mode === 'post' && (i % 3 ? p.role === 'buyer' : p.role === 'mat')).sort((a, b) => a.d - b.d); let p = l[0]; if (!p) break; const side = p.x < 9000 ? 1 : -1; await go([(p.x + side * (i % 3 ? 2.6 : 1.8)) / 1000, p.y / 1000, side > 0 ? 270 : 90]); await frames(6);
        // (the nearest woman there: the nearest two become full)
        if (i % 3) p = (await M('people')).filter((q) => q.body === p.body && !seen.includes(q.id) && q.mode === 'post' && !q.hide && !q.empty).sort((a, b) => a.d - b.d)[0] || p; seen.push(p.id); await M('pause', true); await frames(2); await took(p.id, `${i + 1} still`); await M('pause', false);
        await M('hold', { only: p.id }); let q = null; const end = Date.now() + 40000; do { await frames(3); q = (await M('people')).find((x) => x.id === p.id); } while (q && !q.full && Date.now() < end); if (!(q && q.full)) console.log('  not full: ' + JSON.stringify({ q, near: (await M('people')).filter((x) => x.full).map((x) => [x.id, x.role, x.d]), s: await M('state') })); if (q && q.full) { await M('pause', true); await frames(3); await took(p.id, `${i + 1} full`); await M('pause', false); } await M('hold', true); await frames(3);
        if (six.length === had + 6) i++; else six.length = had;
      }
      await M('hold', false); check('women: six of them looked at, still and full', six.length === 36, six.length); const cw = 200; for (const [n, rows] of [['women_a', six.slice(0, 18)], ['women_b', six.slice(18)]]) if (rows.length) { const im = []; for (let i = 0; i < rows.length; i++) { const m = await sharp(rows[i][2]).metadata(); im.push({ input: await sharp(rows[i][2]).extract({ left: Math.round((m.width - cw) / 2), top: 0, width: cw, height: 360 }).toBuffer(), left: (i % 6) * cw, top: Math.floor(i / 6) * 360 }); } await sharp({ create: { width: cw * 6, height: 360 * Math.ceil(rows.length / 6), channels: 3, background: '#000' } }).composite(im).png().toFile(path.join(OUT, `${n}_${TAG}.png`)); }
    } else if (part === 'fear') {
      await go(AT.market); await ready(); await frames(10); const was = await M('people'); await shot('fear_0'); await M('alarm', 25); await frames(10); await shot('fear_1'); await frames(16); await shot('fear_2'); const ran = (await S()).stat; const now = (await M('people')).filter((p) => p.d < 20 && !p.full), duck = now.filter((p) => p.mode === 'duck').length, go1 = now.filter((p) => p.mode === 'go').length; check('fear: they duck or run', now.length > 5 && duck + go1 >= now.length * 0.9 && ran.fled > 0 && ran.ducked > 0, { fled: ran.fled, ducked: ran.ducked, near: now.length, duck, run: go1 });
      const end = Date.now() + 25000; while (Date.now() < end && (await M('people')).some((p) => p.mode === 'go')) await frames(3); await places('fear, after they ran', 9); await shot('fear_3'); await M('calm'); const clock = () => E(() => window.__preview.city.state().t), e2 = Date.now() + 480000, c0 = await clock(), t2 = c0 + 45; let left = [], t = 0; do { await frames(5); t = await clock(); left = (await M('people')).filter((p) => p.mode !== 'post'); } while (left.length && t < t2 && Date.now() < e2);      // (45 seconds of the game: the machine may be slow)
      const after = await M('people'); const home = after.filter((p) => { const w = was.find((x) => x.id === p.id); return w && Math.hypot(w.x - p.x, w.y - p.y) < 0.4; }).length; check('fear: quiet again, most are back in their places', home >= was.length * 0.7, { home, of: was.length, left: left.length, seconds: +(t - c0).toFixed(1), modes: left.reduce((m, p) => ({ ...m, [p.mode]: (m[p.mode] || 0) + 1 }), {}) }); await places('fear, later', 7.6);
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
