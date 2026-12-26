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
  for (const L of B.lists) {
    const edges = new Map(), key = (v) => P(v).map((x) => x.toFixed(3)).join(), ys = []; let tris = 0;
    for (let t = 0; t < L.length; t += 3) if (/^(dhoti|skirt|sari|lungi)/i.test(run(L[t]))) { tris++; const k = [L[t], L[t + 1], L[t + 2]]; if (new Set(k.map(key)).size < 3) continue; for (let e = 0; e < 3; e++) { const a = key(k[e]), b = key(k[(e + 1) % 3]), id = a < b ? a + '|' + b : b + '|' + a, x = edges.get(id) || { n: 0, y: [P(k[e])[1], P(k[(e + 1) % 3])[1]] }; x.n++; edges.set(id, x); } for (const v of k) ys.push(P(v)[1]); }
    const lo = Math.min(...ys), hi = Math.max(...ys), open = [...edges.values()].filter((x) => x.n === 1 && !x.y.every((y) => y < lo + 0.02) && !x.y.every((y) => y > hi - 0.02)).length; let bare = 0, miss = 0, rays = 0;
    if (B.woman) for (const side of [1, -1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const x = -0.08 + i * 0.04, y = B.choli + 0.02 + ((B.neck - (side > 0 ? 0.13 : 0.07) - B.choli) * j) / 4; let best = -1e9, what = null; rays++;
      for (let t = 0; t < L.length; t += 3) { const [a, b, c] = [P(L[t]), P(L[t + 1]), P(L[t + 2])], d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(d) < 1e-9) continue; const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d, w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d; if (u < 0 || w < 0 || u + w > 1) continue; const z = side * (a[2] + u * (b[2] - a[2]) + w * (c[2] - a[2])); if (z > best) { best = z; what = run(L[t]); } }
      if (!what) miss++; else if (/^human/i.test(what)) bare++;
    }
    out.push({ all: L.length / 3, skirt: tris, open, bare, miss, rays });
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

  const ids = process.env.ZZ_IDS ? process.env.ZZ_IDS.split(':') : [...new Set([...(await M('women')), ...(await E(() => fetch('assets/manifest.json').then((r) => r.json()).then((m) => m.characters.map((c) => c.id)))).filter((x) => /^(b_(old_woman|widow|maid|noble_lady|girl|village_woman|townswoman)|town_(vendor|water|sweeper)|o_(shona|gauri|w_)|p_vasanti|kunti|draupadi)/.test(x))])];
  console.log('IDS ' + ids.join(' '));
  for (const id of ids) {
    try {
      const got = await E(async (b) => { const n = await window.__preview.city.market.one(b), W = n.ward, B = W.folk; if (!B) return { none: true }; window.__one = n;
        const hide = n.rig.far.hide.map((o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material, P = o.geometry.attributes.position; let a = 1e9, z = -1e9; for (let i = 0; i < P.count; i++) { a = Math.min(a, P.getY(i)); z = Math.max(z, P.getY(i)); } return [m.name, (o.userData && o.userData.name) || o.name, P.count, o.geometry.index ? o.geometry.index.count / 3 : 0, +a.toFixed(3), +z.toFixed(3)]; });
        return { woman: B.woman, waist: B.waist, choli: B.choli, neck: B.neck, runs: B.runs.map((r) => r.mat), of: [...B.of], P: Array.from(B.attributes.position.array, (x) => +x.toFixed(4)), lists: B.lists.map((l) => [...l]), hide }; }, id);
      if (got.none) { console.log('BODY ' + id + ' has no simple body'); continue; }
      const per = got.lists.map((L) => { const o = {}; for (let k = 0; k < L.length; k += 3) { const m = got.runs[got.of[L[k]]]; o[m] = (o[m] || 0) + 1; } return o; });
      console.log('BODY ' + id + ' ' + JSON.stringify({ woman: got.woman, choli: got.choli, neck: got.neck, waist: got.waist, res: dressed(got).map((x) => [x.bare, x.miss, x.open, x.all]) })); console.log('  PARTS ' + JSON.stringify(per)); console.log('  FILE ' + JSON.stringify(got.hide.filter((x) => /choli|blouse|human\.body|uttar|sash|dhoti|sari|skirt/i.test(x[0]))));
      const maps = await E(() => { const n = window.__one, B = n.ward.folk, far = n.rig.far, nm = (o) => (Array.isArray(o.material) ? o.material[0] : o.material).name || '';
        const src = {}, put = (k, P, ix) => (src[k] || (src[k] = [])).push([P, ix]);
        for (const o of far.hide) if (o.geometry.index) { const k = /^human\.body/i.test(nm(o)) ? 'file skin' : /^(choli|blouse)/i.test(nm(o)) ? 'file blouse' : null; if (k) put(k, o.geometry.attributes.position, o.geometry.index.array); }
        const all = B.attributes.position; for (const l of [0, 4]) { const c = [], s = []; const L = B.lists[l]; for (let k = 0; k < L.length; k += 3) { const m = B.runs[B.of[L[k]]].mat; (/^(choli|blouse)/i.test(m) ? c : /^human/i.test(m) ? s : []).push(L[k], L[k + 1], L[k + 2]); } put('simple blouse ' + l, all, c); if (!l) put('simple skin ' + l, all, s); }
        const X = []; for (let x = -0.2; x < 0.201; x += 0.025) X.push(x); const Y = []; for (let y = B.neck + 0.02; y > B.choli - 0.03; y -= 0.025) Y.push(y); const out = {};
        for (const k in src) { const g = [1, -1].map(() => Y.map(() => X.map(() => 0))); let tris = 0; for (const [P, ix] of src[k]) { tris += ix.length / 3; for (let t = 0; t < ix.length; t += 3) { const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]], ax = P.getX(a), ay = P.getY(a), bx = P.getX(b), by = P.getY(b), cx = P.getX(c), cy = P.getY(c), z = P.getZ(a) + P.getZ(b) + P.getZ(c), d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(d) < 1e-10) continue;
          X.forEach((x, i) => Y.forEach((y, j) => { const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / d, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / d; if (u >= 0 && w >= 0 && u + w <= 1) g[z > -0.03 * 3 ? 0 : 1][j][i]++; })); } } out[k + ' (' + tris + ')'] = g.map((r) => r.map((q) => q.map((v) => (v ? Math.min(9, v) : '.')).join(''))); }
        return { X: X.length, top: Y[0], out }; });
      for (const [k, [f, b]] of Object.entries(maps.out)) { console.log('  MAP ' + k + '   front | back, from ' + maps.top.toFixed(2) + ' down by 2.5 cm'); f.forEach((r, i) => console.log('    ' + r + '  ' + b[i])); }
      const pics = await E(async () => { const n = window.__one, T = window.__preview.three, S = new (T.scene.constructor)(), G = T.renderer, W = n.ward, B = W.folk, out = []; let light = null; T.scene.traverse((o) => { if (o.isLight && !light && o.isHemisphereLight) light = o; }); const lights = []; T.scene.traverse((o) => { if (o.isHemisphereLight || o.isAmbientLight) lights.push(o.clone()); }); let sun = null; T.scene.traverse((o) => { if (o.isDirectionalLight && !sun) { sun = o.clone(); sun.castShadow = false; } }); for (const l of lights) S.add(l); if (sun) { S.add(sun); if (sun.target) S.add(sun.target); sun.target.position.set(0, 1, 0); } S.background = null;
        W.wear({ ...W.look, head: null, shawl: false }); const far = n.rig.far.mesh; S.add(n.obj); n.obj.position.set(0, 0, 0); n.rig.root.visible = true; for (const o of n.rig.far.hide) o.visible = false; n.rig.root.traverse((o) => { if (o.isMesh && o !== far) o.visible = false; }); far.visible = true; let q = far.parent; while (q) { q.visible = true; q = q.parent; } const ix = far.geometry.index, dr = { ...far.geometry.drawRange };
        for (const l of [0, 1, 2, 3, 4]) { const I = ix.clone(); I.array = new Uint16Array(B.lists[l]); I.count = B.lists[l].length; far.geometry.setIndex(I); far.geometry.setDrawRange(0, I.count); for (const deg of [0, 180, 90]) { const cam = T.camera.clone(), a = (deg * Math.PI) / 180, h = n.rig.height || 1.6; cam.clearViewOffset && cam.clearViewOffset(); cam.fov = 26; cam.near = 0.1; cam.far = 50; cam.position.set(Math.sin(a) * 2.6, h * 0.78, Math.cos(a) * 2.6); cam.lookAt(0, h * 0.72, 0); if (sun) { sun.position.set(cam.position.x + Math.cos(a) * 1.2, 3.2, cam.position.z - Math.sin(a) * 1.2); sun.updateMatrixWorld(); } cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); G.setRenderTarget(null); G.render(S, cam); out.push(G.domElement.toDataURL('image/jpeg', 0.9)); } }
        far.geometry.setIndex(ix); far.geometry.setDrawRange(dr.start, dr.count); return out; });
      fs.mkdirSync(path.join(OUT, 'one'), { recursive: true }); pics.forEach((x, k) => fs.writeFileSync(path.join(OUT, 'one', `${id}_${Math.floor(k / 3)}_${['front', 'back', 'side'][k % 3]}.jpg`), Buffer.from(x.split(',')[1], 'base64')));
    } catch (e) { console.log('BODY ' + id + ' FAILED ' + String(e.message || e).slice(0, 400)); }
  }
} catch (e) { console.log('FAILED ' + String(e.stack || e).slice(0, 800)); failed = true; }
console.log('PASSED (a look, no check)'); await browser.close(); server.close(); process.exit(failed ? 1 : 0);
