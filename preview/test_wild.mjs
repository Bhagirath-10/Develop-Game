// The wild animals of the open land on the real page (src/game/wild.js; how they think is in test_wild_mind.mjs):
//   herd      cattle graze on good ground with their feet on it, off trees and walls; he walks in among them; big ones
//             stand in his way but never hold him; egrets with them
//   flee      deer look up, then run together when he comes fast; birds go up and come down elsewhere
//   night     jackals howl, keep off towns and fires, cattle are gone
//   elephant  the warning (words in English and Hindi, 12 at most, nothing of the HUD covered), the charge, the blow,
//             the way out
//   vultures  over a dead animal or an old battlefield: on the ground, in circles above, their take-off
//   land      eight places of the big land (src/land): who comes there, on what ground, how it looks
//   kill      a killed peaceful animal costs Dharma, once, brings nothing, and falls on its side; arrows; fists do not kill
//   off       off under a test driver, in a cutscene, in a room with others, in a mission with animals of its own
//   spawn     nobody appears in the picture; the cap holds; memory is given back
//   heap      (only when asked for) which functions leave garbage, and how much the whole page does
//   cost      draws, triangles and ms of a far herd, a near one, the birds and all together, on the open land
//   measure   draw calls, triangles and the main thread's time with and without them
//   node preview/test_wild.mjs      (after: npm run build)     WILD_PARTS=herd,flee ...
// Species whose model is not in the pack's manifest are lent one for the test: from WILD_DRAFTS (a folder of
// models with its catalogue.json, e.g. pipeline/out/animals) or, without it, another animal's body (the report's `lent` says which): only the behaviour counts then.
// Writes preview/out/wild/<part>.json and pictures at 640x360 and 800x360; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('WILD_PARTS', ['herd', 'flee', 'night', 'vultures', 'land', 'elephant', 'kill', 'off', 'spawn', 'measure']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'wild'); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.WILD_PARTS || 'herd,flee,night,vultures,land,elephant,kill,off,spawn,measure').split(','), SLOW = process.env.CI ? 3 : 1, DRAFTS = process.env.WILD_DRAFTS || '', Q = process.env.WILD_Q || 'phone';
const report = { started: new Date().toISOString(), parts: PARTS, tier: Q, lent: {}, checks: [], errors: [], numbers: {} }; let failed = 0;
const check = (what, ok, d) => { report.checks.push({ what, ok: !!ok, d }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 420) : ''}`); };
const info = (what, d) => { report.numbers[what] = d; console.log(`INFO ${what} ${JSON.stringify(d).slice(0, 1500)}`); };
const server = await serve(Number(process.env.PORT || 0)), base = `http://127.0.0.1:${server.address().port}`;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const STAND = { chital: 'goat', chital_doe: 'goat', jackal: 'dog', elephant: 'bullock', elephant_young: 'calf', vulture: 'chicken' };
const drafts = DRAFTS && fs.existsSync(path.join(DRAFTS, 'catalogue.json')) ? JSON.parse(fs.readFileSync(path.join(DRAFTS, 'catalogue.json'))).animals : [];

async function open(query = 'wild=1', W = 800) {
  const ctx = await browser.newContext({ viewport: { width: W, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await ctx.newPage(); page.setDefaultTimeout(240000 * SLOW);
  page.on('pageerror', (e) => { report.errors.push(String((e && e.stack) || e)); console.log('PAGE ERROR ' + e); });
  page.on('console', (m) => { if (/wild:/.test(m.text())) { report.errors.push(m.text()); console.log('PAGE ' + m.text()); } });
  page.on('response', (r) => { if (/animals\//.test(r.url()) && (r.status() >= 400 || process.env.WILD_DEBUG)) console.log(`  ${r.status()} ${r.url().split('/').pop()}`); });
  await page.route(/assets\/manifest\.json/, async (route) => {
    const r = await route.fetch(), m = await r.json(), A = m.life && m.life.animals; delete m.content;          // (the app's list of files still to download: here they are all on the disk)
    if (A) for (const [id, body] of Object.entries(STAND)) {
      if (A.catalogue.some((a) => a.id === id)) continue; const d = drafts.find((a) => a.id === id);
      if (d) { A.catalogue.push({ id, clips: d.clips }); report.lent[id] = 'folder'; } else { const b = A.catalogue.find((a) => a.id === body); if (b) { A.catalogue.push({ id, clips: b.clips }); report.lent[id] = body; } }
    }
    await route.fulfill({ response: r, json: m });
  });
  for (const [id, body] of Object.entries(STAND)) await page.route(new RegExp(`/animals/${id}\\.glb`), async (route) => {
    const own = path.join(DRAFTS || '/none', `${id}.glb`); if (drafts.some((a) => a.id === id) && fs.existsSync(own)) return route.fulfill({ path: own, contentType: 'model/gltf-binary' });
    if (!report.lent[id]) return route.continue(); return route.fulfill({ response: await route.fetch({ url: route.request().url().replace(`/${id}.glb`, `/${body}.glb`) }) });
  });
  const t0 = Date.now(); await page.goto(`${base}/?q=${Q}&title=0&events=0&dynres=0&${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a), S = () => E(() => window.__preview.wild.state());
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const until = async (fn, ms = 30000) => { const end = Date.now() + ms * SLOW; let s; for (;;) { s = await S(); let ok = false; try { ok = fn(s); } catch { /* not yet */ } if (ok) return s; if (Date.now() > end) return null; await frames(1); } };
  const P = { page, E, S, frames, until, ctx, W };
  P.wild = (fn, ...a) => E(([f, args]) => window.__preview.wild[f](...args), [fn, a]);
  P.hour = (h) => E((x) => window.__preview.game.campaign().setHour(x), h);
  P.go = async (x, y, deg = 0, pitch = -0.2) => { await E(([a, b, d, p]) => { const v = window.__preview; v.teleportKm(a, b); const s = v.game._game.state; s.camYaw = s.yaw = Math.PI - (d * Math.PI) / 180; s.camPitch = p; }, [x, y, deg, pitch]); await frames(3); };
  P.size = async (w) => { await page.setViewportSize({ width: w, height: 360 }); await frames(3); };
  // looks where the birds in the air are (kind: 'flock' or 'herd'); false: none
  P.aim = async (what) => { const ok = await E((what) => { const v = window.__preview, W = v.wild._wild, L = what === 'flock' ? W.flocks.flatMap((F) => F.b) : W.herds.flatMap((H) => H.m); if (!L.length) return false; const cam = W.camera.position, s = v.game._game.state, m = (f) => L.reduce((a, b) => a + f(b), 0) / L.length, x = m((b) => b.x) - W.env.ox() - cam.x, z = m((b) => b.z) - W.env.oz() - cam.z, y = m((b) => (b.y || 0) + (b.alt || 0)) - cam.y; const f = W.camera.matrixWorld.elements; s.camYaw += Math.atan2(x, z) - Math.atan2(-f[8], -f[10]); s.camPitch = Math.max(-0.5, Math.min(0.45, Math.atan2(y, Math.hypot(x, z)))); return [Math.round(x), Math.round(y), Math.round(z)]; }, what); await frames(2); return ok; };
  // everything of ours stands still in the picture (a picture takes a second here), and goes on
  P.freeze = (on) => E((on) => { const W = window.__preview.wild._wild; if (on) W.update = () => {}; else delete W.update; }, on);
  P.shot = async (name, both = true) => { for (const w of both ? [800, 640] : [800]) { await P.size(w); await page.screenshot({ path: path.join(OUT, `${name}_${w}.png`), timeout: 300000 }); } if (both) await P.size(W); };
  P.loaded = () => page.waitForFunction(() => window.__preview.wild.ready() && window.__preview.wild.state().models.length > 0, null, { timeout: 120000 * SLOW });
  const err = await E(() => window.__preview.errors.slice()); if (err.length) check('the page loaded', false, err);
  // free roam: no mission, no cutscene, nobody talking
  await E(() => { const g = window.__preview.game._game; if (g.runner.busy && g.runner.abort) g.runner.abort('test'); }); console.log(`  open in ${Date.now() - t0} ms`); return P;
}
// the pieces of the HUD that a line of words may not lie on
const hudHits = () => { const t = document.querySelector('.g-toastline, .g-toast'), out = []; const r = t && t.getBoundingClientRect(); if (!r || r.width < 2) return { text: t ? t.textContent : null, out: ['no toast'] }; for (const s of ['#minimap', '.ui-pausebtn', '.g-objective', '.g-dharma', '.hc-btn', '.hc-wpn', '.hc-prompt', '.g-sub']) for (const e of document.querySelectorAll(s)) { if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue; const b = e.getBoundingClientRect(); if (b.width < 2) continue; if (Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1) out.push(s); } if (r.left < 0 || r.right > innerWidth || r.top < 0) out.push('off screen'); return { text: t.textContent.trim(), out }; };
const MEADOW = (process.env.WILD_AT || '9.35,10.45').split(',').map(Number);

// places of the big land: [name, x, y (km), hour]
const LANDS = [['sal_forest', 10.72, 13.08, 8], ['elephant_river', 6.39, 8.547, 12], ['farmland', 14.5, 3.658, 9], ['aravalli', 4.332, 2.968, 17], ['terai', 26.461, 16.468, 8], ['desert', -17.401, 11.942, 8], ['foothills', 11.928, 18.599, 8], ['grassland', 8.152, -7.663, 9]];

const RUN = {
  async scout() {
    const P = await open(); for (const h of [6.5, 11, 17.5, 22]) info(`plans at ${h}`, await P.wild('plans', h));
    await P.hour(9); await P.wild('still', true); await P.go(...MEADOW, 0); await P.shot('scout_n', false); await P.go(...MEADOW, 90); await P.shot('scout_e', false); await P.go(...MEADOW, 180); await P.shot('scout_s', false); await P.go(...MEADOW, 270); await P.shot('scout_w', false);
    for (const [k, id] of [['deer', 'chital'], ['elephants', 'elephant'], ['cattle', 'cow'], ['jackals', 'jackal']]) { await P.wild('clear'); info(k, await P.wild('put', k, 13, 8)); await P.loaded(); await P.frames(14); await P.shot(`look_${k}`, false); info(`${k} state`, (await P.S()).models); }
    await P.ctx.close();
  },
  async herd() {
    const P = await open(); await P.hour(9); await P.wild('still', true); await P.go(...MEADOW, 90); await P.wild('blind', true); await P.wild('clear');
    const put = await P.wild('put', 'cattle', 15, 4, ['cow', 'cow', 'calf', 'bullock', 'cow', 'cow']); check('a herd of cattle on the meadow', put && put.n === 6, put && put.km); await P.loaded(); await P.wild('birds', 'egret', 'ground', 9, -14); await P.frames(20);
    let s = await P.until((x) => x.herds[0].shown); check('they are drawn', !!s && s.shown >= 4, s && { shown: s.shown, models: s.models.map((m) => [m.id, m.now, m.tris]) }); await P.shot('herd');
    let worst = { bad: [], feet: 0 }; for (let i = 0; i < 10; i++) { await P.frames(6); const c = await P.wild('check'); if (c.bad.length) worst.bad.push(...c.bad); worst.feet = Math.max(worst.feet, c.feet); }
    check('nobody in a tree, a wall or water; feet on the ground (0.1 m)', !worst.bad.length && worst.feet < 0.1, worst);
    // he walks up to one: a big one stands in his way, he can step back
    await P.wild('blind', false); const at = await P.wild('at', 0, 0); const way = await P.E(([a]) => { const v = window.__preview, W = v.wild._wild, st = v.game._game.state, keep = st.pos.clone(); const m = W.herds[0].m[0], s = Math.sin(m.yaw), c = Math.cos(m.yaw); st.pos.set(a.x + c * 1.3, st.pos.y, a.z - s * 1.3); W.look(0.01); const at = (k) => W.h.bumpInto(keep.clone().set(a.x + c * k, st.pos.y, a.z - s * k)); const into = at(0.75), back = at(1.8); st.pos.set(a.x + c * 0.7, st.pos.y, a.z - s * 0.7); const out = at(0.8); st.pos.copy(keep); return { into, back, out }; }, [at]);
    check('a cow stands in his way, stepping back is free, also from inside', way.into === 'cow' && !way.back && !way.out, way);
    s = await P.S(); const near = s.herds[0]; await P.E(() => { const v = window.__preview, W = v.wild._wild, H = W.herds[0], st = v.game._game.state; const p = W.world.toLocal((H.cx - 5) / 1000, -H.cz / 1000); p.y = W.world.heightAt(p, false); st.pos.copy(p); }); let fled = false, inHim = 0; for (let i = 0; i < 14; i++) { await P.frames(5); const x = await P.S(); if (x.herds[0].state === 'flee') fled = true; if (x.herds[0].m.some((m) => m.d < 0.5)) inHim++; } check('he stands among them: they stay, and nobody stands in him', !fled && inHim <= 1, { fled, inHim, was: near.state });
    await P.shot('herd_among'); await P.ctx.close();
  },
  async flee() {
    const P = await open(); await P.hour(7); await P.wild('still', true); await P.go(...MEADOW, 90); await P.wild('blind', true); await P.wild('clear');
    await P.wild('put', 'deer', 24, 2, ['chital', 'chital_doe', 'chital_doe', 'chital', 'chital_doe']); await P.loaded(); await P.wild('birds', 'myna', 'ground', 8, -16); await P.frames(18); await P.shot('deer'); await P.wild('clear'); await P.wild('put', 'deer', 8.5, 10, ['chital', 'chital_doe', 'chital_doe', 'chital', 'chital_doe']); await P.loaded(); await P.frames(12); await P.shot('deer_near'); await P.wild('clear'); await P.wild('put', 'deer', 24, 2, ['chital', 'chital_doe', 'chital_doe', 'chital', 'chital_doe']); await P.wild('birds', 'myna', 'ground', 8, -16); await P.frames(8); check('deer graze and stand', (await P.S()).herds[0].m.every((m) => /graze|idle|walk/.test(m.clip)), (await P.S()).herds[0].m.map((m) => m.clip));
    await P.wild('blind', false); let s = await P.until((x) => x.herds[0].state === 'look', 20000); check('24 m off, walking pace: they look up', !!s, (await P.S()).herds[0].state);
    await P.frames(10); await P.shot('deer_look', false);
    // he comes at a gallop: put it into his numbers
    await P.E(() => { const W = window.__preview.wild._wild, look = W.look.bind(W); W.look = (dt) => { look(dt); if (W.rush) { W.hero.how = 3; W.hero.v = 12; W.hero.still = 0; } }; W.rush = true; });
    s = await P.until((x) => x.herds[0].state === 'flee', 20000); check('a gallop: they flee', !!s, s && s.log.slice(-3)); const d0 = s ? s.herds[0].d : 0; await P.frames(8); await P.shot('deer_flee', false); let vmax = 0, clips = new Set(), spread = 0; const s2 = await P.until((x) => { for (const m of x.herds[0].m) { vmax = Math.max(vmax, m.v); clips.add(m.clip); } const D = x.herds[0].m.map((m) => m.d); spread = Math.max(spread, Math.max(...D) - Math.min(...D)); return x.herds[0].d > d0 + (report.lent.chital === 'goat' ? 6 : 25); }, 60000);
    check('away together at a run', !!s2 && vmax > (report.lent.chital === 'goat' ? 3 : 6) && spread < 26, { from: d0, to: s2 && s2.herds[0].d, vmax, clips: [...clips], spread: +spread.toFixed(1) });
    s = await P.S(); check('the birds went up too', s.flocks.every((f) => f.how !== 'ground') || s.log.some((l) => /myna/.test(l)) , s.flocks); await P.E(() => { window.__preview.wild._wild.rush = false; }); await P.wild('clear'); await P.wild('blind', true); await P.frames(2); await P.wild('birds', 'egret', 'ground', 5.5, 16); await P.wild('birds', 'myna', 'ground', 4.5, -22); await P.frames(12); await P.shot('birds'); await P.wild('blind', false); await P.E(() => { window.__preview.wild._wild.rush = true; }); const u = await P.until((x) => x.flocks.length && x.flocks.every((f) => f.how === 'up'), 20000); check('egrets and mynas take off at a gallop', !!u, (await P.S()).flocks); await P.until((x) => !x.flocks.length || x.flocks.every((f) => f.y > 8.5), 8000); await P.aim('flock'); info('birds in the air at', await P.aim('flock')); await P.freeze(true); await P.shot('birds_up', false); await P.freeze(false); await P.ctx.close();
  },
  async night() {
    const P = await open(); await P.wild('still', true); await P.hour(22); await P.go(...MEADOW, 90); await P.wild('blind', true); await P.wild('clear'); const plans = await P.wild('plans', 23); const kinds = {}; for (const t of Object.values(plans)) for (const [k] of t.at) kinds[k] = (kinds[k] || 0) + 1; check('at night jackals are about, cattle and goats are not', kinds.jackals > 5 && !kinds.cattle && !kinds.goats, kinds);
    const near = await P.E((pl) => { const env = window.__preview.wild._wild.env; let t = 1e9, f = 1e9; for (const T of Object.values(pl)) for (const [k, x, y] of T.at) if (k === 'jackals') { t = Math.min(t, env.town(x * 1000, -y * 1000)); f = Math.min(f, env.fire(x * 1000, -y * 1000)); } return { t, f }; }, plans); check('they keep 90 m off houses and 40 m off fires', near.t >= 90 && near.f >= 40, near);
    await P.wild('put', 'jackals', 11, 3, ['jackal', 'jackal', 'jackal']); await P.loaded(); await P.frames(15); await P.shot('jackals'); await P.wild('clear'); await P.wild('put', 'jackals', 29, 3, ['jackal', 'jackal', 'jackal']); await P.frames(6); await P.E(() => { window.__preview.wild._wild.herds[0].callT = 0; });
    const s = await P.until((x) => x.log.includes('jackals: howl'), 20000), howls = await P.until((x) => x.herds[0].m.filter((m) => m.act === 'howl' && (m.clip === 'howl' || report.lent.jackal !== 'folder')).length >= 2, 20000); check('they howl, one after the other', !!s && !!howls, (await P.S()).log.slice(-4)); await P.frames(6); await P.shot('jackals_howl', false); await P.ctx.close();
  },
  async vultures() {
    const P = await open(); await P.hour(12); await P.wild('still', true); await P.go(...MEADOW, 90); await P.wild('blind', true); await P.wild('clear'); let s = await P.S(); check('no model but those of the streets is loaded before a herd wants it', !s.loaded.some((x) => /chital|elephant|jackal|vulture|crow|donkey/.test(x)), s.loaded);
    await P.wild('put', 'vultures', 8, 6, ['vulture', 'vulture', 'vulture', 'vulture']); await P.wild('birds', 'vulture', 'soar', 45, 0, 24); await P.loaded(); await P.frames(15); s = await P.S(); check('vultures on the ground, others turn above; only their model came', s.herds[0].m.length === 4 && s.flocks[0].how === 'soar' && s.loaded.includes('vulture') && !s.loaded.includes('elephant') && !s.loaded.includes('chital'), s.loaded); await P.shot('vultures');
    await P.wild('blind', false); await P.E(() => { window.__preview.wild._wild.herds[0].scare(window.__preview.wild._wild.hero.x, window.__preview.wild._wild.hero.z, 1); }); const clips = new Set(); const up = await P.until((x) => { x.herds[0] && x.herds[0].m.forEach((m) => clips.add(m.clip)); return clips.has('fly') || (report.lent.vulture === 'chicken' && x.t > 0); }, 30000); await P.aim('herd'); info('vultures at', await P.aim('herd')); await P.freeze(true); await P.shot('vultures_up', false); await P.freeze(false); check('they spring up and fly off', !!up && (report.lent.vulture === 'chicken' || clips.has('takeoff')), [...clips]); await P.wild('still', false); if (report.lent.vulture === 'chicken') info('a lent chicken cannot fly: not looked at whether they are gone', true); else { const gone = await P.until((x) => !x.herds.some((H) => H.kind === 'vultures'), 60000); check('and are gone', !!gone); }
    // their memory is given back, and they can come again
    await P.wild('still', true); await P.wild('clear'); const away = await P.E(() => { const W = window.__preview.wild._wild; W.tidy(20); W.tidy(20); return W.models.has('vulture'); }); await P.frames(5);
    await P.wild('blind', true); await P.wild('put', 'vultures', 6, 3, ['vulture', 'vulture', 'vulture']); await P.loaded(); await P.frames(12); s = await P.S(); check('their model is given back when nobody needs it, and comes again', !away && s.shown >= 1, { away, shown: s.shown, models: s.models }); await P.shot('vultures_again', false); await P.ctx.close();
  },
  // the big land round the built tiles (src/land): herds come by themselves in its forests, by its rivers, in its hills and
  // desert, stand on its ground as it is drawn and keep off its trees, villages and roads
  async land() {
    const P = await open(); if (!(await P.E(() => !!window.__preview.land))) { check('the land of src/land is there', false); return; } const kinds = {}; let badAll = [], feet = 0, ms = 0, seen = 0;
    for (const [name, x, y, hour] of (process.env.WILD_LAND ? JSON.parse(process.env.WILD_LAND) : LANDS)) {
      await P.wild('still', true); await P.wild('clear'); await P.hour(hour); await P.E(([a, b]) => window.__preview.land.ready(a, b), [x, y]); await P.go(x, y, 90); await P.frames(3); await P.E(([a, b]) => window.__preview.land.ready(a, b), [x, y]);
      await P.E(() => { const W = window.__preview.wild._wild; W.msMax = 0; W.still = false; W.done.clear(); W.fresh(); }); await P.until((z) => z.herds.length && z.herds.every((H) => H.shown || H.asleep || H.d > 60), 25000); await P.frames(12);
      const s = await P.S(), c = await P.wild('check'), w = await P.E(() => { const W = window.__preview.wild._wild, e = W.env.tile(W.hero.x, W.hero.z); return { land: W.landAt(W.hero.x, W.hero.z), biome: e && e.land ? e.land.spec.biomeAt(e.tile.x, e.tile.y) : 'tile', town: Math.round(W.env.home(W.hero.x, W.hero.z)), max: +W.msMax.toFixed(1), off: W.herds.filter((H) => W.env.town(H.cx, H.cz) < H.K.town * 0.8 || (H.K.road && W.env.road(H.cx, H.cz, H.K.road * 0.5))).map((H) => H.kind) }; });
      for (const H of s.herds) kinds[H.kind] = (kinds[H.kind] || 0) + 1; seen += s.herds.length; badAll = badAll.concat(c.bad.map((b) => [name, ...b]), w.off.map((k) => [name, k, 'too near people or on a road'])); feet = Math.max(feet, c.feet); ms = Math.max(ms, w.max);
      info(name, { ...w, herds: s.herds.map((H) => `${H.kind} ${H.n} ${H.d} m`), birds: s.flocks.map((F) => `${F.kind} ${F.how}`) });
      // the picture: he looks at the nearest herd from 14 m
      await P.wild('blind', true); await P.wild('still', true); const H = s.herds.slice().sort((a, b) => a.d - b.d)[0]; if (H) { const to = await P.E((k) => { const W = window.__preview.wild._wild, h = W.herds.find((q) => q.kind === k); if (!h) return null; for (let i = 0; i < 24; i++) { const a = i * 0.26, px = h.cx + Math.sin(a) * 15, pz = h.cz + Math.cos(a) * 15; let clear = W.env.free(px, pz, 0.6); for (let q = 3; q < 14 && clear; q += 2) if (!W.env.free(px - Math.sin(a) * q, pz - Math.cos(a) * q, 0.4)) clear = false; if (clear) return [px / 1000, -pz / 1000, (Math.atan2(h.cx - px, -(h.cz - pz)) * 180) / Math.PI]; } return null; }, H.kind); if (to) { await P.go(to[0], to[1], to[2]); await P.frames(10); } }
      await P.shot('land_' + name, false); await P.wild('blind', false);
    }
    info('kinds that came', kinds); check('herds come by themselves in most places of the land', seen >= (process.env.WILD_LAND ? 1 : 7), seen); check('several kinds, by the land', Object.keys(kinds).length >= (process.env.WILD_LAND ? 1 : 4), kinds); check('none in a tree, a house or deep water, off villages and roads; feet on the ground (0.12 m)', !badAll.length && feet < 0.12, { bad: badAll.slice(0, 6), feet }); info('longest moment of ours, ms', ms); await P.ctx.close();
  },
  async elephant() {
    const P = await open(); await P.hour(10); await P.wild('still', true); await P.go(...MEADOW, 90); await P.wild('blind', true); await P.wild('clear'); await P.wild('put', 'elephants', 19, 3, ['elephant', 'elephant_young', 'elephant']); await P.loaded(); await P.frames(15); await P.shot('elephants');
    await P.wild('blind', false); const hp0 = await P.E(() => window.__preview.game._game.sys.heroHp); let s = await P.until((x) => x.log.includes('elephants: warn'), 30000); check('near: the warning', !!s && s.toast === 'warn', s && s.log.slice(-2)); await P.frames(4); const t = await P.E(hudHits); check('the warning is on the screen, 12 words at most, over nothing', t.text && t.text.split(/\s+/).length <= 12 && !t.out.length, t); await P.shot('elephant_warn');
    // he comes closer and stands there
    await P.E(() => { const v = window.__preview, W = v.wild._wild, H = W.herds[0], m = H.m[H.guard < 0 ? 0 : H.guard], st = v.game._game.state, dx = st.pos.x + W.env.ox() - m.x, dz = st.pos.z + W.env.oz() - m.z, d = Math.hypot(dx, dz); const p = W.world.toLocal((m.x + (dx / d) * 9) / 1000, -(m.z + (dz / d) * 9) / 1000); p.y = W.world.heightAt(p, false); st.pos.copy(p); W.herds[0].charged = true; });
    s = await P.until((x) => x.log.includes('elephants: charge'), 30000); check('he stays close: it charges', !!s, (await P.S()).log.slice(-4)); await P.shot('elephant_charge', false); s = await P.until((x) => x.log.includes('hit') || x.log.includes('dodged'), 30000); const hp = await P.E(() => window.__preview.game._game.sys.heroHp); check('it hits him once, he lives, and is thrown clear', !!s && hp < hp0 && hp >= hp0 - 40, { hp0, hp, log: (await P.S()).log.slice(-4) }); await P.frames(20); const hp2 = await P.E(() => window.__preview.game._game.sys.heroHp); check('no second blow right after', hp2 >= hp - 0.01, { hp, hp2 });
    // Hindi, and the narrow screen
    await P.page.setViewportSize({ width: 640, height: 360 }); await P.E(() => { const g = window.__preview.game._game; g._l = g.hud.lang; g.hud.lang = 'hi'; const W = window.__preview.wild._wild; W.toastT = -99; W.toast('warn', 30); }); await P.frames(3); const hi = await P.E(hudHits); check('the warning in Hindi at 640 wide, over nothing', /[\u0900-\u097f]/.test(hi.text || '') && !hi.out.length, hi); await P.page.screenshot({ path: path.join(OUT, 'elephant_hi_640.png') }); await P.E(() => { const g = window.__preview.game._game; g.hud.lang = g._l; }); await P.ctx.close();
  },
  async kill() {
    const P = await open(); await P.hour(10); await P.wild('still', true); await P.go(...MEADOW, 90); await P.wild('blind', true); await P.wild('clear'); await P.wild('put', 'deer', 10, 3, ['chital_doe', 'chital', 'chital_doe']); await P.loaded(); await P.frames(10); const num = () => P.E(() => { const g = window.__preview.game._game; return { dharma: g.progress.dharma, money: g.money, items: JSON.stringify(g.hub.inventory && (g.hub.inventory.items || [])) }; }); const a = await num();
    // every line the screen ever shows from here on
    await P.E(() => { const T = window.__txt = [], read = () => { for (const e of document.querySelectorAll('.g-feedline, .g-toastline, .g-dharma')) { const t = e.textContent.trim(); if (t && !T.includes(t)) T.push(t); } }; read(); new MutationObserver(read).observe(document.body, { childList: true, subtree: true, characterData: true }); });
    // his arrow through the game's own flight
    const shot = await P.E(() => { const v = window.__preview, W = v.wild._wild, g = v.game._game, m = W.herds[0].m[0]; const T = g.arrowTargets().filter((t) => t.id === 'wild_' + m.id); if (!T.length) return 'no target'; const c = T[0].centre.clone().sub(g.root.position), from = c.clone(); from.x -= 5; from.y += 0.3; g.flight.fire(from, c.clone().sub(from).normalize().multiplyScalar(45), 'player'); return T.length; });
    let s = await P.until((x) => x.herds[0].m.some((m) => m.dead), 20000); await P.frames(2); check('an arrow kills a deer', !!s, shot); await P.shot('killed'); await P.frames(8); const b = await num(); check('Dharma falls by 2, once; no money, nothing to carry', b.dharma === a.dharma - 2 && b.money === a.money && b.items === a.items, { a, b }); check('the others flee', (await P.S()).herds[0].state !== 'calm', (await P.S()).herds[0].state);
    const txt = await P.E(() => window.__txt); check('he is told what it was, and the number', txt.some((x) => /peaceful animal/i.test(x)) && txt.some((x) => /[−-]2/.test(x)), txt); await P.frames(6); await P.shot('killed_later', false);
    // the line itself: the game takes every such line away after 2.5 s, so it is shown once more for this slow machine's picture
    for (const l of ['en', 'hi']) { const over = await P.E(`(() => { const W = window.__preview.wild._wild, H = W.g.hud, l0 = H.lang; H.lang = '${l}'; W.toastT = -99; W.toast('wild_kill', 3); H.lang = l0; return (${hudHits})(); })()`); check(`the line can be seen, over nothing (${l})`, (l === 'en' ? /peaceful/ : /[\u0900-\u097f]/).test(over.text || '') && !over.out.length, over); await P.page.screenshot({ path: path.join(OUT, `killed_line_${l}_800.png`) }); }
    const pin = await P.E(() => { const m = window.__preview.wild._wild.herds[0].m.find((x) => x.dead); return m && m.pin ? m.pin.children.length : -1; }); check('the arrow stays in it', pin === 1, pin);
    // a cow, by the sword; bare hands never kill
    await P.wild('clear'); await P.wild('put', 'cattle', 10, 3, ['cow', 'cow']); await P.loaded(); const c0 = await num(); const f = await P.E(() => { const W = window.__preview.wild._wild; for (let i = 0; i < 30; i++) W.strike(W.herds[0], W.herds[0].m[0], 10, 0, 0, false); return W.herds[0].m[0].dead; }); check('30 blows of the fist: driven off, alive', f === false && (await num()).dharma === c0.dharma); await P.wild('hit', 0, 0, 999); const c1 = await num(); check('killing a cow: Dharma -10', c1.dharma === c0.dharma - 10, { c0: c0.dharma, c1: c1.dharma });
    const mel = await P.E(() => { const v = window.__preview, W = v.wild._wild, m = W.herds[0].m[1], st = v.game._game.state; const p = W.world.toLocal((m.x + Math.cos(m.yaw) * 1.4) / 1000, -(m.z - Math.sin(m.yaw) * 1.4) / 1000); p.y = W.world.heightAt(p, false); st.pos.copy(p); st.yaw = Math.atan2(-Math.cos(m.yaw), Math.sin(m.yaw)); const hp = m.hp; const n = W.h.melee.resolve({ weapon: 'fists', kind: 'light', move: 'jabR' }); return { n, hp, now: m.hp }; }); check('his own blow (melee) lands on it', mel.n >= 1 && mel.now < mel.hp, mel); await P.ctx.close();
  },
  async off() {
    let P = await open('events=0'); await P.go(...MEADOW, 90); await P.frames(30); let s = await P.S(); check('off under a test driver without ?wild=1', s.off === 'off' && !s.herds.length && !s.flocks.length, { off: s.off }); 
    const set = (fn, a) => P.E(fn, a); await P.wild('on', true); await P.wild('still', true); await P.wild('put', 'cattle', 20, 0); await P.loaded(); await P.frames(6); check('on: a herd is drawn', (await P.S()).shown > 0);
    await set(() => { window.__preview.game._game.sabha = { on: true, update() {} }; }); await P.frames(3); s = await P.S(); check('a room with others: none', s.off === 'off' && !s.herds.length, s.off); await set(() => { window.__preview.game._game.sabha = null; });
    await P.wild('put', 'cattle', 20, 0); await P.frames(4); await set(() => { const g = window.__preview.game._game; g.cine = { conv: 'x', shot: null }; }); await P.page.waitForTimeout(500); const hid = await set(() => { const W = window.__preview.wild._wild; return { off: W.off(), n: W.herds.length }; }); await set(() => { window.__preview.game._game.cine = null; }); await P.frames(4); check('a cutscene: hidden, and back after it', hid.off === 'hide' && hid.n === 1 && !(await P.S()).off, hid);
    const mis = await set(() => { const g = window.__preview.game._game, W = window.__preview.wild._wild, out = {}, M = g.runner.missions, keep = { def: g.def, ctx: g.runner.ctx }; for (const id of Object.keys(M)) { g.def = M[id]; const c = g.runner.ctx; if (c) g.runner.ctx = null; W.sceneOf = null; out[id] = W.ownScene(); g.runner.ctx = c; } g.def = keep.def; W.sceneOf = null; return out; }); const own = Object.keys(mis).filter((k) => mis[k]), free = Object.keys(mis).filter((k) => !mis[k]); info('missions with animals of their own', { own: own.length, free: free.length, own_: own }); if ('ch11_the_cattle_expedition' in mis) check('the raids on the herds are left alone', mis.ch11_the_cattle_expedition && mis.ch12_the_cattle_raid !== false); await P.ctx.close();
  },
  async spawn() {
    const P = await open(); await P.hour(8.5);
    // every herd made while he looks about: was it where he could see it?
    await P.E(() => { const W = window.__preview.wild._wild, make = W.make.bind(W); W.seenMade = []; W.make = (k, x, z, ...a) => { const L = W.limits(), d = W.dist(x, z); W.seenMade.push({ k, d: Math.round(d), bad: d < L.show * 0.95 && W.t > W.freshT && W.seen(x, W.env.h(x, z) + 1, z, 6) }); return make(k, x, z, ...a); }; }); let cap = 0, herds = 0, bad = [], feet = 0; const L = await P.E(() => window.__preview.wild._wild.limits()); const seen = new Set();
    for (const [x, y, deg] of [[9.35, 10.45, 90], [9.55, 10.45, 0], [9.5, 10.7, 200], [8.35, 10.75, 45], [8.5, 10.6, 180]]) { await P.go(x, y, deg); await P.wild('on', true); await P.frames(45); for (let k = 0; k < 3; k++) { await P.E((d) => { const s = window.__preview.game._game.state; s.camYaw += d; }, 1.7); await P.frames(14); const s = await P.S(); cap = Math.max(cap, s.awake); herds = Math.max(herds, s.herds.length); s.herds.forEach((h) => seen.add(h.kind)); const c = await P.wild('check'); bad.push(...c.bad); feet = Math.max(feet, c.feet); } if (deg === 90 || deg === 45) await P.shot(`natural_${deg}`, false); }
    const made = await P.E(() => window.__preview.wild._wild.seenMade); info('herds that came by themselves', { made: made.map((m) => `${m.k} ${m.d} m`), kinds: [...seen], flocks: (await P.S()).flocks }); check('herds come by themselves, each made once', made.length >= 4 && made.length <= 16, made.length); check('nobody appears where he looks', !made.some((m) => m.bad), made.filter((m) => m.bad)); check(`never more than ${L.max} awake, ${L.herds} herds`, cap <= L.max && herds <= L.herds, { cap, herds }); check('all of them on good ground, feet on it', !bad.length && feet < 0.15, { bad: bad.slice(0, 4), feet });
    // memory
    const m0 = await P.wild('memory'); await P.wild('on', false); await P.frames(3); await P.E(() => { const W = window.__preview.wild._wild; for (const K of W.models.values()) K.idle = 99; W.tidy(1); }); await P.frames(3); const m1 = await P.wild('memory'), s = await P.S(); check('off: the models are given back', !s.models.length && m1.textures < m0.textures && m1.geometries < m0.geometries, { m0, m1 }); await P.ctx.close();
  },
  // what each thing costs in one picture of the open land (the grassland of src/land; its tier: WILD_Q)
  async cost() {
    const P = await open(), at = JSON.parse(process.env.WILD_COST || '[8.152,-7.663]'); await P.hour(9); await P.wild('still', true); await P.wild('clear'); await P.go(at[0], at[1], 90); await P.E(([a, b]) => window.__preview.land && window.__preview.land.ready(a, b), at); await P.wild('blind', true); await P.frames(40);
    const COWS = ['cow', 'cow', 'calf', 'cow', 'bullock', 'calf', 'cow', 'cow'], DEER = ['chital', 'chital_doe', 'chital_doe', 'chital_doe', 'chital_doe', 'chital'];
    const cases = { 'without': [], 'far herd of 8 cattle, 60 m': [['put', 'cattle', 60, 0, COWS]], 'far: 8 cattle and 6 deer': [['put', 'cattle', 60, 0, COWS], ['put', 'deer', 55, 22, DEER]], 'near herd of 8 cattle, 9 m': [['put', 'cattle', 9, 0, COWS]], 'near herd of 6 deer, 9 m': [['put', 'deer', 9, 0, DEER]], 'two flocks of birds': [['birds', 'egret', 'ground', 14, 6], ['birds', 'myna', 'ground', 18, -8]], 'all: near cattle, far deer, birds': [['put', 'cattle', 9, 0, COWS], ['put', 'deer', 55, 12, DEER], ['birds', 'egret', 'ground', 14, 6], ['birds', 'myna', 'ground', 18, -8]] };
    const out = {}; for (const [name, list] of Object.entries(cases)) {
      await P.wild('clear'); for (const c of list) await P.wild(...c); if (list.some((c) => c[0] === 'put')) await P.loaded(); await P.frames(14);
      // the same picture with our things drawn and not drawn, turn about, so nothing else that moves is counted
      const see = async (on) => { await P.E((on) => { window.__preview.wild._wild.group.visible = on; }, on); await P.frames(4); const t = Date.now(); await P.frames(8); const f = (Date.now() - t) / 8; return { ...(await P.E(() => { const x = window.__preview.quality(); return { calls: x.calls, tris: x.triangles }; })), f }; };
      const A = [], B = []; for (let i = 0; i < 5; i++) { B.push(await see(false)); A.push(await see(true)); } const m = (L, k) => L.map((x) => x[k]).sort((x, y) => x - y)[2];
      const ours = await P.E(() => { const W = window.__preview.wild._wild, a = []; for (let i = 0; i < 300; i++) { const t = performance.now(); W.update(1 / 30); a.push(performance.now() - t); } a.sort((x, y) => x - y); return +(a.reduce((x, y) => x + y, 0) / 300).toFixed(3); });
      out[name] = { calls: m(A, 'calls'), triangles: m(A, 'tris'), more_calls: m(A, 'calls') - m(B, 'calls'), more_triangles: m(A, 'tris') - m(B, 'tris'), ours_ms: ours, frame_ms_here: Math.round(m(A, 'f')), frame_ms_here_without: Math.round(m(B, 'f')) }; info(name, { ...out[name], drawn: (await P.S()).models.filter((x) => x.now.some((n) => n)).map((x) => [x.id, x.now]) }); await P.shot('cost_' + Object.keys(out).length, false);
    }
    const d = (k) => out[k].more_calls, full = 'all: near cattle, far deer, birds'; check('a far herd is one draw, also two herds of five kinds', d('far herd of 8 cattle, 60 m') === 1 && d('far: 8 cattle and 6 deer') === 1, [d('far herd of 8 cattle, 60 m'), d('far: 8 cattle and 6 deer')]); check('all birds are one draw', d('two flocks of birds') === 1, d('two flocks of birds'));
    check('the fullest picture: at most 10 draws and 30 000 triangles more', d(full) <= 10 && out[full].more_triangles <= 30000, { calls: d(full), triangles: out[full].more_triangles }); await P.ctx.close();
  },
  async heap() {
    const P = await open(); await P.hour(9); await P.wild('still', true); await P.go(...MEADOW, 90); await P.wild('blind', true); await P.wild('clear'); await P.wild('put', 'cattle', 18, -8, ['cow', 'cow', 'calf', 'bullock', 'cow']); await P.wild('put', 'deer', 35, 12, ['chital', 'chital_doe', 'chital_doe', 'chital_doe']); await P.wild('put', 'horses', 50, 0, ['horse', 'horse', 'horse']); await P.wild('birds', 'egret', 'ground', 12, 5); await P.loaded(); await P.frames(8);
    const c = await P.ctx.newCDPSession(P.page); const mine = async (what, arg) => { await P.E(() => { const W = window.__preview.wild._wild; for (let i = 0; i < 400; i++) W.update(1 / 30); }); await c.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
      await P.E((a) => { const W = window.__preview.wild._wild; for (let i = 0; i < 600; i++) { if (a && i % 60 === 0) for (const H of W.herds) H.scare(H.cx - 9, H.cz, 1); W.update(1 / 30); } }, arg); const { profile } = await c.send('HeapProfiler.stopSampling'); const by = {}; let all = 0; const walk = (n, inside) => { const f = n.callFrame, k = `${f.functionName}@${f.lineNumber}:${f.columnNumber}`; const me = inside || f.functionName === 'update'; if (me) { by[k] = (by[k] || 0) + n.selfSize; all += n.selfSize; } for (const q of n.children) walk(q, me); }; walk(profile.head, false); info(`garbage a frame, bytes: ${what}`, { all: Math.round(all / 600), top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${Math.round(v / 600)}`) }); };
    await mine('calm', false); await mine('fleeing', true);
    const f0 = await P.E(() => window.__preview.frames); await c.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); await P.frames(60); const { profile } = await c.send('HeapProfiler.stopSampling'), n = (await P.E(() => window.__preview.frames)) - f0; let sum = 0; const walk = (q) => { sum += q.selfSize; q.children.forEach(walk); }; walk(profile.head); info('the whole page, KB of garbage a frame', Math.round(sum / 1024 / n)); await P.ctx.close();
  },
  async measure() {
    const P = await open(); await P.hour(9); await P.wild('still', true); await P.wild('on', true); await P.go(...MEADOW, 90); await P.frames(30); const q = () => P.E(() => { const x = window.__preview.quality(); return { calls: x.calls, tris: x.triangles, js: x.js, step: x.why }; });
    const avg = async (n = 6) => { const a = []; for (let i = 0; i < n; i++) { await P.frames(10); a.push(await q()); } const m = (k) => a.map((x) => x[k]).sort((x, y) => x - y)[n >> 1]; return { calls: m('calls'), tris: m('tris'), js: m('js') }; };
    await P.wild('clear'); const none = await avg(); await P.wild('put', 'cattle', 18, -8, ['cow', 'cow', 'calf', 'bullock', 'cow', 'cow']); await P.wild('put', 'deer', 45, 12, ['chital', 'chital_doe', 'chital_doe', 'chital_doe', 'chital']); await P.wild('put', 'horses', 70, 0, ['horse', 'horse', 'horse']); await P.wild('birds', 'egret', 'ground', 12, 5); await P.loaded(); await P.wild('blind', true); await P.frames(12); const all = await avg(), s = await P.S(); await P.shot('measure', false);
    info('without', none); info('with 14 animals of 6 kinds and birds', { ...all, ms_of_ours: s.ms, ms_max: s.msMax, shown: s.shown, models: s.models.map((m) => [m.id, m.now, m.tris, m.bakeMs]) }); const dc = all.calls - none.calls, dt = all.tris - none.tris; info('cost', { calls: dc, triangles: dt, ms: +(all.js - none.js).toFixed(2) }); check('the cost of the fullest picture: at most 16 draws and 45 000 triangles more', dc <= 16 && dt <= 45000, { dc, dt });
    await P.wild('clear'); await P.wild('put', 'cattle', 18, 0, ['cow', 'cow', 'cow', 'cow', 'cow']); await P.frames(10); const one = await avg(4); info('one herd of five cows', { calls: one.calls - none.calls, triangles: one.tris - none.tris }); check('one herd: at most 6 draws', one.calls - none.calls <= 6, one.calls - none.calls);
    // the main thread's time of ours alone, without the drawing's noise, and what it leaves for the garbage collector
    await P.wild('clear'); await P.wild('put', 'cattle', 18, -8, ['cow', 'cow', 'calf', 'bullock', 'cow']); await P.wild('put', 'deer', 35, 12, ['chital', 'chital_doe', 'chital_doe', 'chital_doe']); await P.wild('put', 'horses', 50, 0, ['horse', 'horse', 'horse']); await P.wild('birds', 'egret', 'ground', 12, 5); await P.frames(8);
    const run = await P.E(() => { const W = window.__preview.wild._wild, go = (n, each) => { const a = []; for (let i = 0; i < n; i++) { if (each) each(i); const t = performance.now(); W.update(1 / 30); a.push(performance.now() - t); } a.sort((x, y) => x - y); return { mean: +(a.reduce((x, y) => x + y, 0) / n).toFixed(3), p99: +a[Math.floor(n * 0.99)].toFixed(2), max: +a[n - 1].toFixed(2) }; };
      go(200); const calm = go(600); if (window.gc) window.gc(); const h0 = performance.memory.usedJSHeapSize; go(300); const kb = (performance.memory.usedJSHeapSize - h0) / 1024 / 300; const flee = go(300, (i) => { if (i % 60 === 0) for (const H of W.herds) H.scare(H.cx - 9, H.cz, 1); });
      W.env.forget(); W.env.tiles.clear(); W.still = false; W.clear(); const fresh = go(60, () => { W.spawnT = 0; }); return { calm, flee, fresh_land: fresh, kb_a_frame: +kb.toFixed(2) }; });
    info('our own time a frame, ms (12 animals, 3 herds, 1 flock)', run); check('under 1.5 ms a frame calm, under 3 ms fleeing on this machine; under 50 KB of short-lived numbers a frame', run.calm.mean < 1.5 * SLOW && run.flee.mean < 3 * SLOW && run.kb_a_frame < 50, run);
    await P.ctx.close();
  },
};
try {
  for (const part of PARTS) { if (!RUN[part]) { check(`part ${part} exists`, false); continue; } console.log(`== ${part}`); await RUN[part](); }
} catch (e) { check('the test ran to its end', false, String((e && e.stack) || e)); }
check('no page errors', !report.errors.length, report.errors.slice(0, 4));
report.failed = failed; fs.writeFileSync(path.join(OUT, `${PARTS.join('_')}.json`), JSON.stringify(report, null, 1));
await browser.close(); server.close(); console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
