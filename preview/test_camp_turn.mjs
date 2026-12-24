// The war camps when the time of the story changes (land/towns.js time, game/story_chapter.js): from chapter 12 to 13 while
// the player stands on the camp's field, and back while a mission of an earlier chapter is played again there.
// Also while he sits on a horse or drives a chariot, and with the Journey's Replay itself.
//   node test_camp_turn.mjs          a browser (llvmpipe), two pages
//   TURN=mounts | replay             that part alone
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/camp_turn'); fs.mkdirSync(OUT, { recursive: true }); const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
let failed = 0; const check = (n, ok, x) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x === undefined ? '' : ' ' + JSON.stringify(x))); if (!ok) failed++; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true })).newPage(), errors = []; page.setDefaultTimeout(180000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&game=1`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && window.__preview.ready, null, { timeout: 240000 });
const E = (f, a) => page.evaluate(f, a), shot = async (n) => { await sleep(1200); await page.screenshot({ path: path.join(OUT, n + '.jpg'), quality: 80, type: 'jpeg' }); console.log('      picture ' + n); };
let a = null; const TURN = process.env.TURN || '', hooks = () => { const G = window.__preview.game._game, L = G.world.land, T = L.towns, u = G.c.ui; if (u && u.close) try { u.close(); } catch { /* */ }
  window.__camp = (id) => { const p = T.places.get(id); return p ? p.lay.items.length : -1; };
  window.__tick = (s) => { for (let t = 0; t < s; t += 0.05) { G.step(0.05); T.update(G.f0ToKm(G.heroF0())); } };
  // each making of a camp: was the picture black, and for how long already
  const make = T.make.bind(T); window.__made = []; T.make = (s, km) => { make(s, km); if (s.kind === 'war_camp') window.__made.push({ id: s.id, tents: T.places.get(s.id).lay.items.length, m: Math.round(Math.hypot(s.x - km.x, s.y - km.y) * 1000), dark: G.sys.dark ? +G.sys.dark.t.toFixed(2) : 0, black: G.fadeEl ? G.fadeEl.classList.contains('on') : null }); };
  window.__put = async (l, dx = 0, dz = 0) => { const k = G.location(l), q = G.kmToF0(k); q.x += dx; q.z += dz; await L.ready(k, 15000); G.placeHero(G.onGround(q), Math.PI); G.state.camYaw = Math.PI; G.state.camPitch = -0.25; G.state.camDist = 8; for (let i = 0; i < 20; i++) T.update(k); };
  window.__free = () => G.solid.clearAt(G.sceneOf(G.heroF0()), { r: 0.35, people: false }); G.setHour(9); };
await E(hooks);
const state = () => E(() => { const G = window.__preview.game._game; return { chapter: G.progress.chapter, kaurava: window.__camp('kaurava_camp'), pandava: window.__camp('pandava_camp'), dark: !!G.sys.dark, free: window.__free(), made: window.__made.splice(0), council: [...G.places.live.keys()].filter((k) => /council/.test(k)) }; });
const run = async (s) => { for (let i = 0; i < s; i += 1) { await E(() => window.__tick(1)); await sleep(150); } };

if (!TURN) {
// 1. chapter 12, on the field; he stands where a tent will be
await E(() => window.__preview.game._game.campaign.jumpToChapter(12)); await E(() => window.__put('loc_kaurava_camp')); await run(2);
const spot = await E(() => { const G = window.__preview.game._game, T = G.world.land.towns, s = T.spec.settlements.find((q) => q.id === 'kaurava_camp'), h = G.f0ToKm(G.heroF0()), hx = (h.x - s.x) * 1000, hy = (h.y - s.y) * 1000; G.progress.chapter = 13; const L = T.lay(s); G.progress.chapter = 12;
  const b = L.solids.filter((o) => !o.ring && o.hw > 1.5 && o.hd > 1.5).sort((p, q) => Math.hypot(p.x - hx, p.y - hy) - Math.hypot(q.x - hx, q.y - hy))[0]; const q = G.kmToF0({ x: s.x + b.x / 1000, y: s.y + b.y / 1000 }); G.placeHero(G.onGround(q), Math.PI); return [Math.round(b.x), Math.round(b.y)]; });
await run(1); a = await state(); check('chapter 12: the field is empty, he stands where a tent will be', a.chapter === 12 && a.kaurava === 0 && a.free, { ...a, spot }); await shot('1_chapter_12');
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
}
// 5. the same on his horse and with his chariot: he keeps his seat, and the horse and the whole team stand clear of the tents
if (!TURN || TURN === 'mounts') for (const kind of ['horse', 'chariot']) {
  await E(() => { const G = window.__preview.game._game, c = G.campaign, m = G.c.heroControls.mount; if (m.driving) m.leaveChariot(); if (m.riding) m.dismount(true); window.__now = 12; c.chapterNow = () => window.__now; G.progress.chapter = 12; }); await run(2); await E(() => window.__put('loc_kaurava_camp')); await run(2);
  const q = await E(async (k) => { const G = window.__preview.game._game, T = G.world.land.towns, s = T.spec.settlements.find((x) => x.id === 'kaurava_camp'), m = G.c.heroControls.mount, h = G.f0ToKm(G.heroF0()), hx = (h.x - s.x) * 1000, hy = (h.y - s.y) * 1000; window.__now = 13; G.progress.chapter = 13; const L = T.lay(s); window.__now = 12; G.progress.chapter = 12;
    const b = L.solids.filter((o) => !o.ring && o.hw > 1.5 && o.hd > 1.5).sort((x, y) => Math.hypot(x.x - hx, x.y - hy) - Math.hypot(y.x - hx, y.y - hy))[0]; G.placeHero(G.onGround(G.kmToF0({ x: s.x + b.x / 1000, y: s.y + b.y / 1000 })), Math.PI);
    if (k === 'horse') { if (!m.horse) await m.spawnHorse(); m.horse.pos.copy(G.state.pos); m.horse.yaw = G.state.yaw; m.mount(); } else { m.wanted = 'chariot'; await m.missionVehicle('chariot'); } window.__made.splice(0); return [Math.round(b.x), Math.round(b.y)]; }, kind);
  await run(2); const seat = () => E(() => { const G = window.__preview.game._game, m = G.c.heroControls.mount, x = m.riding ? m.horse : m.driving ? m.chariot : null, T = G.world.land.towns, p = T.places.get('kaurava_camp'), s = p && p.s, k = x && G.f0ToKm(x.pos.clone().sub(G.root.position)); let near = 99;
    if (k) for (const f of m.driving ? [-0.8, 0.5, 1.8, 3.1] : [-0.8, 0, 0.8]) for (const o of p.lay.solids) { if (o.ring) continue; const X = (k.x - s.x) * 1000 + Math.sin(x.yaw) * f - o.x, Y = (k.y - s.y) * 1000 - Math.cos(x.yaw) * f - o.y, c = Math.cos(o.rot || 0), n = Math.sin(o.rot || 0); near = Math.min(near, Math.hypot(Math.max(0, Math.abs(X * c + Y * n) - o.hw), Math.max(0, Math.abs(-X * n + Y * c) - o.hd))); }
    return { riding: !!m.riding, driving: !!m.driving, clear_m: +near.toFixed(2), hero_from_seat_m: x ? +Math.hypot(x.pos.x - G.state.pos.x, x.pos.z - G.state.pos.z).toFixed(1) : null }; });
  const before = await seat(); await E(() => { window.__now = 13; }); await run(4); const b = await state(), after = await seat(), on = kind === 'horse' ? 'riding' : 'driving';
  check(`with a ${kind}: the tents stand, put up once in the dark, and it is light again`, b.kaurava > 100 && !b.dark && b.made.filter((m) => m.id === 'kaurava_camp').length === 1 && b.made.every((m) => m.black && m.dark > 0.3), b);
  check(`with a ${kind}: he keeps his seat, clear of the tents`, before[on] && after[on] && after.clear_m > 0.2 && after.hero_from_seat_m < 3, { spot: q, before, after }); await shot(`7_${kind}`);
}
// 6. the Journey's Replay itself, in a game begun from the title: the camp is gone in the old mission, and stands after it
if (!TURN || TURN === 'replay') {
  await page.goto(`http://127.0.0.1:${server.address().port}/?title=1&q=low`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.ui && window.__preview.ready, null, { timeout: 300000 });
  const mode = (m) => page.waitForFunction((x) => window.__preview.ui.mode() === x, m, { timeout: 180000 }), press = async (id) => { await page.waitForSelector(`[data-ui="${id}"]`, { state: 'visible' }); await page.click(`[data-ui="${id}"]`); await sleep(300); };
  await mode('title'); await page.keyboard.press('Enter'); await mode('menu'); for (let k = 0; k < 4 && (await E(() => window.__preview.ui.screen())) !== 'chapters'; k++) { await press('chapters'); await sleep(600); } await press('play_ch01_school_of_arms'); await mode('play');
  await page.waitForFunction(() => window.__preview.game.state().mission === 'stage', null, { timeout: 180000 }); await sleep(1000);
  await E(hooks); await E(() => { const G = window.__preview.game._game, r = G.runner; r.dialogue.stopAll(); r.quit(); G.campaign.jumpToChapter(15); }); await run(2); await E(() => window.__put('loc_hiranvati')); await run(3);
  let c = await state(); check('Replay: before it, chapter 15 with its camp', c.chapter === 15 && c.pandava > 100, c);
  const did = await E(() => window.__preview.ui.medals.replay('ch08_the_abhira_wells')); await page.waitForFunction(() => { const r = window.__preview.ui.medals.replaying(); return r && r.phase === 'running'; }, null, { timeout: 180000 }); await run(3);
  c = await state(); const G8 = await E(() => window.__preview.game._game.def.id); check('Replay: the old mission runs and no camp of tents stands', did && G8 === 'ch08_the_abhira_wells' && c.kaurava <= 0 && c.pandava <= 0, { did, G8, ...c });
  await E(() => window.__put('loc_hiranvati')); await run(5); c = await state(); check('Replay: at the camp itself there is an empty field', c.pandava === 0, c); await shot('8_replay');
  await E(() => window.__preview.ui.medals.finish()); await page.waitForFunction(() => { const l = window.__preview.ui.medals.lastReplay(); return l && l.restored && window.__preview.ui.mode() === 'play'; }, null, { timeout: 180000 }); await run(5);
  c = await state(); check('Replay: back in the story, at the river, the camp stands', c.chapter === 15 && c.pandava > 100 && !c.dark, c); await shot('9_after_replay');
}
check('no error in the page', !errors.length, errors); await browser.close(); server.close(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
