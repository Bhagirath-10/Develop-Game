// What a phone has to hold, and how long its frames are: the numbers behind "it must run smoothly on little RAM".  It measures, it does not judge (test_memory.mjs and test_long_frames.mjs do).
//   PART=mem   after loading, after a ride of 24 km through towns (ten minutes at a gallop, driven faster), after three missions one after the other, and after a save was loaded: MB by kind (mem_probe.mjs)
//   PART=frames  the parts of play one after the other: how many tasks would hold a middling phone (4 times slower) and a small one (6 times) for more than 50 and 100 ms;  NAMES=1: what they were busy with
//   PART=load  what holds the page while it starts, by name
//   STEP=0|1|2 the phone's step   RAM=2|3|4|8 what the phone says it has (the app's answer; the old page does not ask)    TAG=before    SITE_DIR=<page>
//   node measure_smooth.mjs        numbers: out/smooth/<TAG>_<PART>_step<STEP>.json
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs'; import { MEM_INIT, memory, processes } from './mem_probe.mjs'; import { LONG_INIT, NO_PAINT, watch, watchLoad, traceOn, traceOff } from './long_frames.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
export const OUT = path.join(import.meta.dirname, 'out', 'smooth'); fs.mkdirSync(OUT, { recursive: true });
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// what the app tells of the phone (DeviceBridge.java): the tests' stand-in for a phone with so much memory
export const PHONE = (gb) => { window.RathayugaDevice = { state: () => JSON.stringify({ headroom: 0.2, status: 0, saver: false, battery: 80, charging: false, font: 1, sdk: 33, ...(gb ? { ram_mb: Math.round(gb * 940), low_ram: gb <= 2, heap_mb: gb <= 2 ? 128 : 256 } : {}) }), about: () => '{}' }; };
export async function open({ step = '0', ram = 0, query = '', throttle = 1, demand = true, init = null, mem = true, profile = false, trace = false, ua = undefined, q = 'phone' } = {}) {
  const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, ...(ua ? { userAgent: ua } : {}) }); if (mem) await ctx.addInitScript(MEM_INIT); await ctx.addInitScript(PHONE, +ram); await ctx.addInitScript(LONG_INIT); if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(), errs = []; page.setDefaultTimeout(900000); page.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGE ERROR', String(e).slice(0, 300)); }); const cdp = await ctx.newCDPSession(page);
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  const loaded = profile ? await watchLoad(cdp, ctx) : null;
  if (trace) await traceOn(b, page);
  await page.goto(`http://127.0.0.1:${s.address().port}/?${q ? `q=${q}&` : ''}lang=en${step === '' ? '' : `&step=${step}`}&events=0&encounters=0&dynres=0${demand ? '&draw=demand' : ''}${query}`);
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { polling: 500 });
  return { page, cdp, browser: b, errs, loaded, E: (fn, a) => page.evaluate(fn, a), draw: async (n = 2) => { await page.evaluate((k) => window.__preview.draw(k), n); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { polling: 100 }); }, close: async () => { await b.close(); s.close(); } };
}
// the ride: from place to place in a straight line, 40 m at a time, a picture every fourth time
export const ride = ([ids, stepM, ms]) => new Promise((done) => {
  const P = window.__preview, g = P.game._game, spec = g.world.land.spec, at = [], km = { m: 0, n: 0, fails: 0 };
  for (const id of ids) { const q = typeof id === 'string' ? (spec.settle || spec.settlements || []).find((x) => x.id === id) || (() => { try { return g.location(id); } catch { return null; } })() : id; if (q) at.push({ x: q.x, y: q.y }); else km.fails++; }
  let i = 1, p = at[0]; const go = () => { if (i >= at.length) { done({ ...km, places: at.length }); return; } const q = at[i], d = Math.hypot(q.x - p.x, q.y - p.y), s = stepM / 1000; if (d < s) { i++; p = q; } else p = { x: p.x + ((q.x - p.x) * s) / d, y: p.y + ((q.y - p.y) * s) / d }; P.placeKm(p.x, p.y, null, (Math.atan2(q.x - p.x, q.y - p.y) * 180) / Math.PI); km.m += stepM; if (++km.n % 4 === 0) P.draw(1); setTimeout(go, ms); }; go();
});
const main = async () => {
  const PART = process.env.PART || 'mem', STEP = process.env.STEP ?? '0', RAM = process.env.RAM || 0, TAG = process.env.TAG || 'now', rows = {};
  if (PART === 'mem') {
    const x = await open({ step: STEP, ram: RAM, query: '&title=1&stream=1' }), { page, cdp, E, draw } = x;
    const row = async (k) => { await draw(3); await sleep(1500); rows[k] = { ...(await memory(page, cdp)), ...(await processes(x.browser)), ...(await E(() => { const P = window.__preview; return { tiles: P.quality().memory.tiles, bodies: P.bodies.kept, npcs: P.game._game.npcs.size, geometries: P.quality().memory.geometries, programs: P.three.renderer.info.programs.length }; })) }; console.log(k, JSON.stringify(rows[k])); };
    await page.touchscreen.tap(400, 180); await E(() => { window.__preview.ui.skipToPlay(); }); await sleep(12000); await row('loaded');
    if (process.env.SIZES) console.log((await E(() => window.__mem.sizes(20))).join('\n'));
    const ids = process.env.RIDE ? process.env.RIDE.split(',') : ['loc_hastinapura_west_gate', 'loc_varanavata', 'loc_indraprastha', 'loc_kurukshetra_middle', 'loc_kampilya_market', 'loc_hastina_royal_road'];
    console.log('ride', JSON.stringify(await E(ride, [ids, 40, 150]))); await sleep(4000); await row('ridden');
    console.log('ride', JSON.stringify(await E(ride, [ids, 40, 150]))); await sleep(4000); await row('ridden_again');
    if (process.env.MISSIONS !== '0') for (const id of (process.env.MISSIONS || 'ch01_school_of_arms,ch06_a_bride_comes_to_hastinapura,ch14_the_eighth_day_p').split(',')) {
      const ok = await E(async (m) => { const P = window.__preview, c = P.game.campaign(); const a = P.game.autopilot({ simPerFrame: 1.5 }); if (P.game._game.autopilot) P.game._game.autopilot.on = true; const j = await c.jumpToMission(m); const s = await c.start(m); return { j: !!j, s }; }, id).catch((e) => String(e).slice(0, 200));
      for (let k = 0; k < 240; k++) { await sleep(1000); const s = await E(() => { const P = window.__preview, a = P.game.autopilot(); if (Math.random() < 0.3) a.render(1); const st = a.status(); return { st: st.status, r: st.result, busy: P.game._game.runner.busy, d: st.def, sim: st.simSeconds, stage: P.game.state().stage }; }); if (k % 20 === 0) console.log('  ', id, JSON.stringify(s)); if (!s.busy && k > 5) break; }
      await E(() => { const g = window.__preview.game._game; if (g.runner.busy) g.runner.quit(); if (g.autopilot) g.autopilot.on = false; }); await sleep(2500); await row('mission ' + id); console.log('   started', JSON.stringify(ok));
    }
    console.log('save', await E(async () => { const u = window.__preview.ui; const s = await u.saveTo(3); return JSON.stringify(s).slice(0, 200); }).catch((e) => String(e).slice(0, 200)));
    console.log('load', await E(async () => { const u = window.__preview.ui; const s = await u.loadSlot(3); return JSON.stringify(s || null).slice(0, 200); }).catch((e) => String(e).slice(0, 200)));
    await sleep(9000); await row('save_loaded'); rows.errors = await E(() => window.__preview.errors.slice(0, 8)); await x.close();
  }
  if (PART === 'load') {          // what holds the page while it starts, by name
    const T = +(process.env.THROTTLE || 1), x = await open({ step: STEP, ram: RAM, query: '&title=1&stream=1', throttle: T, demand: false, mem: false, init: NO_PAINT, profile: true }); await x.page.waitForFunction(() => window.__preview.perf.marks.all || window.__preview.perf.marks.tiles, null, { polling: 500 }).catch(() => {});
    rows.load = await x.loaded(x.E); rows.marks = await x.E(() => ({ marks: window.__preview.perf.marks, spans: window.__preview.perf.spans })); console.log(JSON.stringify(rows.load, null, 1)); console.log(JSON.stringify(rows.marks)); await x.close();
  }
  if (PART === 'frames') {
    const NAMES = process.env.NAMES === '1', T = NAMES ? +(process.env.THROTTLE || 4) : 1, only = process.env.ONLY ? process.env.ONLY.split(',') : null, x = await open({ step: STEP, ram: RAM, query: '&title=1&stream=1', throttle: T, demand: false, mem: false, init: NO_PAINT, trace: !NAMES }), { page, cdp, E } = x;
await page.waitForFunction(() => window.__preview.perf.marks.all, null, { polling: 500 }); rows.loading = { ...(NAMES ? {} : await traceOff(x.browser)), marks: await E(() => window.__preview.perf.marks), spans: await E(() => window.__preview.perf.spans) }; console.log('loading', JSON.stringify(rows.loading));
    await page.touchscreen.tap(400, 180); await E(() => window.__preview.ui.skipToPlay()); await sleep(15000);
    const part = async (name, fn) => { if (only && !only.includes(name)) return; try { const r = (rows[name] = await watch(cdp, E, fn, NAMES ? null : x)); console.log(name, JSON.stringify(r)); } catch (e) { console.log(name, 'FAILED', String(e).slice(0, 300)); } };
    const go = (place) => E(async (p) => { const g = window.__preview.game._game; window.__preview.game.teleport(p); const A = g.location(p); if (g.world.land) await g.world.land.ready({ x: A.x, y: A.y }, 60000).catch(() => {}); }, place);
    const run = async (s) => { await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft'); await sleep(s * 1000); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); };
    await part('standing', () => sleep(8000));
    await part('first_town', async () => { await go('loc_hastinapura_west_gate'); await sleep(9000); });
    await part('market', async () => { await go('loc_hastina_royal_road'); await run(12); });
    await part('ride_fast', () => E(ride, [['loc_hastinapura_west_gate', 'loc_hastina_royal_road', 'loc_hastinapura_palace_gate'], 7, 500]));
    await part('map', async () => { await E(() => window.__preview.ui.pause('map')); await sleep(5000); await E(() => window.__preview.ui.resume()); await sleep(1500); });
    await part('menus', async () => { for (const k of ['journal', 'settings']) { await E((q) => window.__preview.ui.pause(q), k).catch(() => {}); await sleep(1500); await E(() => window.__preview.ui.resume()); await sleep(600); } });
    await part('save', async () => { await E(() => window.__preview.ui.saveTo(3)); await sleep(1500); });
    const stage = (m, st, place) => E(async ([m, st, place]) => { const P = window.__preview, G = P.game, g = G._game; if (g.runner.busy) g.runner.quit(); const c = G.campaign(); await c.jumpToMission(m); await c.start(m); for (let i = 0; i < 40 && !(g.runner.ctx && g.runner.ctx.def.id === m); i++) { await new Promise((r) => setTimeout(r, 500)); if (i % 8 === 7) g.runner.start(m); } if (!g.runner.ctx) throw new Error('not started: ' + m); G.teleport(place); if (st) G.army().jump(st); G.teleport(place); g.sys.hpFloor = 60; return [g.runner.ctx.def.id, g.runner.ctx.stageId]; }, [m, st, place]);
    await part('scene', async () => { console.log(' ', await stage('ch06_a_bride_comes_to_hastinapura', 'arrival', 'loc_vidura_house')); await sleep(14000); });
    await part('fight', async () => { console.log(' ', await stage('ch10_the_road_to_exile', 'the_riot', 'loc_hastinapura_west_gate')); await sleep(16000); });
    await part('battle', async () => { console.log(' ', await stage('ch14_the_eighth_day_p', 'break_horse', 'loc_gandhara_horse_k')); await sleep(16000); });
    rows.errors = await E(() => window.__preview.errors.slice(0, 8)); await x.close();
  }
  fs.writeFileSync(path.join(OUT, `${TAG}_${PART}_step${STEP}${process.env.NAMES === '1' ? '_names' : ''}.json`), JSON.stringify(rows, null, 1)); console.log(JSON.stringify(rows.errors || []));
};
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) await main();
