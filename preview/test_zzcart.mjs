// a trial, not to be joined: the parked carts of the camps and roads near by, and what a camp's picture costs (draws, thousand triangles) in eight directions
import path from 'node:path'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(HERE, 'out/zzcart'); fs.mkdirSync(OUT, { recursive: true }); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const step of (process.env.STEPS || '0,2').split(',')) {
  const page = await browser.newPage({ viewport: { width: 800, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }); page.setDefaultTimeout(400000); const errors = []; page.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); const E = (f, a) => page.evaluate(f, a);
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&dynres=0&step=${step}&mission=ch16_shalya_takes_the_reins`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
  await E(async () => { const W = window.__preview, G = W.game._game; G.progress.chapter = 16; for (let n = 1; n < 16; n++) G.hub.flags.set(`ch${String(n).padStart(2, '0')}.done`, true); W.game.teleport('loc_karna_tent', 2); await G.world.land.ready(G.f0ToKm(G.heroF0()), 20000).catch(() => {}); G.triggers.accept('ch16_shalya_takes_the_reins'); W.game.teleport('loc_karna_tent', 2); for (let i = 0; i < 40; i++) G.step(0.05); });
  await sleep(6000); let most = [[0, 0], [0, 0]];
  for (const loc of ['loc_karna_tent', 'loc_kaurava_camp', 'loc_pandava_camp', 'road']) {
    const r = await E(async (l) => { const g = window.__preview.game._game, land = g.world.land, T = land.towns, o = g.location('loc_karna_tent'); let k, carts; g.camOverride = null;
      if (l === 'road') { carts = T.spec.roadside.filter((i) => i.kind === 'cart').map((i) => ({ x: i.x, y: i.y })).sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y)); k = carts[0]; } else k = g.location(l);
      g.placeHero(g.onGround(g.kmToF0(k)), 0); await land.ready(k, 20000).catch(() => {}); for (let i = 0; i < 40; i++) T.update(k);
      if (l !== 'road') { carts = []; for (const p of T.places.values()) for (const it of p.lay.items) if (it.k === 'cart') carts.push({ x: p.s.x + it.x / 1000, y: p.s.y + it.y / 1000, town: p.s.id }); carts.sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y)); }
      window.__c = carts[0]; window.__k = k; return { near: carts.slice(0, 3).map((c) => [c.town || 'road', Math.round(Math.hypot(c.x - k.x, c.y - k.y) * 1000)]), standing: l === 'road' ? undefined : carts.length }; }, loc).catch((e) => ({ err: String(e).slice(0, 300) }));
    console.log(`INFO step ${step} ${loc}: its carts ${JSON.stringify(r)}`); if (r.err) continue; await sleep(4000);
    if (loc !== 'road') for (let i = 0; i < 8; i++) { const v = await E(async (i) => { const W = window.__preview, G = W.game._game, look = W.three.look, R = W.three.renderer, orig = look.render, a = i * Math.PI / 4, L = [];
        G.state.yaw = a; G.camOverride = () => { const h = G.sceneOf(G.heroF0()), V = h.constructor; return { pos: new V(h.x - Math.sin(a) * 5, h.y + 2.6, h.z - Math.cos(a) * 5), look: new V(h.x, h.y + 1.4, h.z) }; };
        for (let n = 0; n < 12; n++) { W.draw && W.draw(2); await new Promise((r) => setTimeout(r, 60)); }
        look.render = function (...x) { const o = orig.apply(look, x); L.push([R.info.render.calls, Math.round(R.info.render.triangles / 1000)]); return o; };
        for (let n = 0; n < 60 && L.length < 3; n++) { W.draw && W.draw(2); await new Promise((r) => setTimeout(r, 60)); } delete look.render; if (look.render !== orig) look.render = orig;
        return [Math.max(0, ...L.map((x) => x[0])), Math.max(0, ...L.map((x) => x[1])), L.length]; }, i);
      console.log(`INFO step ${step} ${loc} direction ${i}: ${v[0]} draws, ${v[1]},000 triangles (${v[2]} pictures)`); if (v[1] > most[0][1]) most[0] = [v[0], v[1], loc, i]; if (v[0] > most[1][0]) most[1] = [v[0], v[1], loc, i]; if (step === '0') await page.screenshot({ path: path.join(OUT, `${loc}_dir${i}.jpg`), quality: 75, type: 'jpeg' }); }
    if (step === '0') for (const [i, dx, h, dz] of [[0, 4.5, 2.4, 3.5], [1, -5, 1.6, 2], [2, 1, 1.7, -6]]) { await E(([x, y, z]) => { const g = window.__preview.game._game, p = g.kmToF0(window.__c); if (!window.__at || window.__at !== window.__c) { window.__at = window.__c; const s = p.clone ? p.clone() : { ...p }; s.x += 9; s.z += 9; g.placeHero(g.onGround(s), 0); } g.camOverride = () => { const q = g.sceneOf(g.onGround(g.kmToF0(window.__c))), V = q.constructor; return { pos: new V(q.x + x, q.y + y, q.z + z), look: new V(q.x, q.y + 0.6, q.z) }; }; }, [dx, h, dz]); await sleep(3000); await page.screenshot({ path: path.join(OUT, `${loc}_cart${i}.jpg`), quality: 85, type: 'jpeg' }); }
  }
  console.log(`MOST step ${step}: most triangles ${JSON.stringify(most[0])}, most draws ${JSON.stringify(most[1])}; errors ${JSON.stringify(errors)}`); await page.close();
}
await browser.close(); server.close?.(); console.log('PASSED'); process.exit(0);
