// The war camps when the time of the story changes (land/towns.js time, game/story_chapter.js): from chapter 12 to 13 while
// the player stands on the camp's field, and back while a mission of an earlier chapter is played again there.
//   node test_camp_turn.mjs          a browser (llvmpipe), one page
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/camp_turn'); fs.mkdirSync(OUT, { recursive: true }); const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
let failed = 0; const check = (n, ok, x) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x === undefined ? '' : ' ' + JSON.stringify(x))); if (!ok) failed++; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true })).newPage(), errors = []; page.setDefaultTimeout(180000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&game=1`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && window.__preview.ready, null, { timeout: 240000 });
const E = (f, a) => page.evaluate(f, a), shot = async (n) => { await sleep(1200); await page.screenshot({ path: path.join(OUT, n + '.jpg'), quality: 80, type: 'jpeg' }); console.log('      picture ' + n); };
await E(() => { const G = window.__preview.game._game, L = G.world.land, T = L.towns, u = G.c.ui; if (u && u.close) try { u.close(); } catch { /* */ }
  window.__camp = (id) => { const p = T.places.get(id); return p ? p.lay.items.length : -1; };
  window.__tick = (s) => { for (let t = 0; t < s; t += 0.05) { G.step(0.05); T.update(G.f0ToKm(G.heroF0())); } };
  // each making of a camp: was the picture black, and for how long already
  const make = T.make.bind(T); window.__made = []; T.make = (s, km) => { make(s, km); if (s.kind === 'war_camp') window.__made.push({ id: s.id, tents: T.places.get(s.id).lay.items.length, m: Math.round(Math.hypot(s.x - km.x, s.y - km.y) * 1000), dark: G.sys.dark ? +G.sys.dark.t.toFixed(2) : 0, black: G.fadeEl ? G.fadeEl.classList.contains('on') : null }); };
  window.__put = async (l, dx = 0, dz = 0) => { const k = G.location(l), q = G.kmToF0(k); q.x += dx; q.z += dz; await L.ready(k, 15000); G.placeHero(G.onGround(q), Math.PI); G.state.camYaw = Math.PI; G.state.camPitch = -0.25; G.state.camDist = 8; for (let i = 0; i < 20; i++) T.update(k); };
  window.__free = () => G.solid.clearAt(G.sceneOf(G.heroF0()), { r: 0.35, people: false }); G.setHour(9); });
const state = () => E(() => { const G = window.__preview.game._game; return { chapter: G.progress.chapter, kaurava: window.__camp('kaurava_camp'), pandava: window.__camp('pandava_camp'), dark: !!G.sys.dark, free: window.__free(), made: window.__made.splice(0), council: [...G.places.live.keys()].filter((k) => /council/.test(k)) }; });
const run = async (s) => { for (let i = 0; i < s; i += 1) { await E(() => window.__tick(1)); await sleep(150); } };

// 1. chapter 12, on the field; he stands where a tent will be
await E(() => window.__preview.game._game.campaign.jumpToChapter(12)); await E(() => window.__put('loc_kaurava_camp')); await run(2);
const spot = await E(() => { const G = window.__preview.game._game, T = G.world.land.towns, s = T.spec.settlements.find((q) => q.id === 'kaurava_camp'), h = G.f0ToKm(G.heroF0()), hx = (h.x - s.x) * 1000, hy = (h.y - s.y) * 1000; G.progress.chapter = 13; const L = T.lay(s); G.progress.chapter = 12;
  const b = L.solids.filter((o) => !o.ring && o.hw > 1.5 && o.hd > 1.5).sort((p, q) => Math.hypot(p.x - hx, p.y - hy) - Math.hypot(q.x - hx, q.y - hy))[0]; const q = G.kmToF0({ x: s.x + b.x / 1000, y: s.y + b.y / 1000 }); G.placeHero(G.onGround(q), Math.PI); return [Math.round(b.x), Math.round(b.y)]; });
await run(1); let a = await state(); check('chapter 12: the field is empty, he stands where a tent will be', a.chapter === 12 && a.kaurava === 0 && a.free, { ...a, spot }); await shot('1_chapter_12');
// 2. the last mission of chapter 12 is passed: the campaign itself goes on to chapter 13
await E(() => { const G = window.__preview.game._game, c = G.campaign; for (const m of c.order) if (m.chapter === 12 && !c.runner.log.isPassed(m.id)) { c.runner.log.markPassed(m.id, { jump: true }); c.hub.flags.set(m.id + '.done', true); } c.hub.flags.set('ch12.done', true); }); await run(4);
a = await state(); check('chapter 13 by the campaign: the tents stand', a.chapter === 13 && a.kaurava > 100, a); check('they were put up in the dark, once', a.made.filter((m) => m.id === 'kaurava_camp').length === 1 && a.made.every((m) => m.black && m.dark > 0.3), a.made); check('he stands in no tent, and it is light again', a.free && !a.dark); await shot('2_chapter_13');
// 3. the next mission there
const started = await E(async () => { const c = window.__preview.game._game.campaign; await c.load('ch13_the_camp_ditches_k'); return !!(await window.__preview.game._game.triggers.accept('ch13_the_camp_ditches_k')); }); await run(3); await E(() => window.__put('loc_kaurava_council_tent', 0, 14)); await run(2);
a = await state(); check('the next mission: tents and the council tent', a.kaurava > 100 && a.council.includes('loc_kaurava_council_tent'), { started, ...a }); await shot('3_next_mission');
await E(() => { const r = window.__preview.game._game.runner; if (r.ctx) { r.dialogue.stopAll(); r.quit(); } }); await run(1);
// 4. chapter 15, at the Pandava camp: a mission of chapter 8 played again, and back to the story
await E(() => window.__preview.game._game.campaign.jumpToChapter(15)); await E(() => window.__put('loc_hiranvati')); await run(3); a = await state(); check('chapter 15: the camp stands', a.pandava > 100, a); await shot('4_chapter_15');
const again = await E(async () => { const G = window.__preview.game._game, c = G.campaign, at = G.heroF0(); await c.load('ch08_the_abhira_wells'); const ok = G.runner.start ? G.runner.start('ch08_the_abhira_wells') : false; G.placeHero(G.onGround(at), Math.PI); return { ok: ok !== false, id: G.def && G.def.id, state: G.runner.state }; });
for (let i = 0; i < 40; i++) { await run(1); await E(() => { const G = window.__preview.game._game; G.bus.emit('SkipConversation', {}); }); if ((await E(() => window.__camp('pandava_camp'))) === 0) break; }
a = await state(); check('the old mission again: the camp is gone', a.pandava === 0, { again, ...a }); check('it went in the dark or far away', a.made.filter((m) => m.tents === 0).every((m) => (m.black && m.dark > 0.3) || m.m > 1000), a.made); await shot('5_chapter_8_again');
await E(() => { const r = window.__preview.game._game.runner; if (r.ctx) { r.dialogue.stopAll(); r.quit(); } }); await run(4); await E(() => window.__put('loc_hiranvati')); await run(3); a = await state(); check('back in chapter 15: the camp stands again', a.pandava > 100, a); await shot('6_back');
check('no error in the page', !errors.length, errors); await browser.close(); server.close(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
