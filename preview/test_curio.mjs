// Automatic check of the curiosities (src/game/curio.js, docs/design/18-gta-research.md CU4, CU5, CU8):
//   - every spot (27 star stones, the ladders' feet and tops, the animals' paths, the Moon's stone) on a built tile, on
//     its floor (not floating), not inside a wall, a street prop or a tree trunk, not in the river; the ladders clear
//   - a star stone taken with the context key (F), its toast, the glint at dusk and none at noon; a nine's gift
//   - a high place climbed with F: the climb, the slow pan, new rough circles (at most three) and the nearest rumour on
//     the map, F again to go down
//   - the three animals noticed, followed (the test stands behind each in turn) to their end, the find opened with F:
//     money, a rumour (the dog), star-stone circles (the kingfisher)
//   - all 27: the circle round the Moon's stone, its lore and gift; the Chronicle's Secrets card
//   - the suspend save and a reload with Continue keep it all
//   - a phone (touch): the context button takes a stone and climbs
//   node preview/test_curio.mjs          (after: npm run build)
// Env: CURIO_PARTS=audit,stone,climb,animals,all,save,phone.  Writes preview/out/curio/report.json and pictures; exits 1
// on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('CURIO_PARTS', ['audit', 'stone', 'climb', 'animals', 'all', 'save', 'phone']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'curio');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PARTS = new Set((process.env.CURIO_PARTS || 'audit,stone,climb,animals,all,save,phone').split(','));
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SLOW = process.env.CI ? 3 : 1;

async function run(name, opts) {
  const R = { checks: [], errors: [], console: [], shots: [] };
  report.runs[name] = R;
  const touch = name === 'phone';
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(300000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const E = (fn, a) => page.evaluate(fn, a);
  const URL = `http://127.0.0.1:${port}/?q=${touch ? 'phone' : 'low'}&autosave=1`;   // (autosave=1: the suspend save also under a test driver)
  const loaded = async (what) => {
    await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 });
    const err = await E(() => window.__preview.errors.slice());
    check(`page loaded (${what})`, err.length === 0 && (await E(() => !!window.__preview.curio)), err);
    return err.length === 0;
  };
  await page.goto(URL, { waitUntil: 'load' });
  if (!(await loaded('first'))) { await ctx.close(); return; }
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const C = () => E(() => window.__preview.curio.state());
  const H = () => E(() => window.__preview.hero.state());
  // (minFrames: a long walk is given at least so many frames, however long the machine takes to draw them)
  const until = async (what, fn, ms = 90000, poll = null, minFrames = 0) => {
    const f0 = minFrames ? await E(() => window.__preview.frames) : 0; const end = Date.now() + ms * SLOW, last = end + 2400000;
    const over = async () => Date.now() > end && (!minFrames || Date.now() > last || (await E(() => window.__preview.frames)) - f0 >= minFrames);
    for (;;) { if (poll) await poll(); const s = await C(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (await over()) { check(what, false, { near: s.near, animals: s.animals, pan: s.pan, log: s.log.slice(-6) }); return null; } await frames(1); }
  };
  const shot = async (file, note) => { if ((await E(() => window.__preview.ui.mode())) === 'play') await frames(2); else await sleep(1500); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); step(path.basename(f)); };
  const key = async (k) => { await page.keyboard.press(k); await frames(2); };
  const cdp = touch ? await ctx.newCDPSession(page) : null;
  const tapCtx = async () => {
    let p = null; const end = Date.now() + 60000 * SLOW;
    while (!p && Date.now() < end) { p = await E(() => { const b = document.querySelector('#hero-ui .hc-btn[data-hc="context"]'); if (!b || !b.classList.contains('on')) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, word: b.textContent.trim() }; }); if (!p) await frames(1); }
    if (!p) { check('the context button is shown', false); return null; }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 7 }] }); await frames(2);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(2);
    return p;
  };
  const ctxKey = async () => { if (touch) return tapCtx(); await key('KeyF'); return true; };
  // the toasts and feed lines shown
  await E(() => { window.__lines = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && (n.classList.contains('g-toastline') || n.classList.contains('g-feedline'))) window.__lines.push(n.textContent); }).observe(document.body, { childList: true, subtree: true }); });
  const lines = () => E(() => window.__lines.slice());
  // free roam: no mission running (a test browser starts at the first mission's giver)
  await E(() => { const g = window.__preview.game._game; try { g.runner.dialogue.stopAll(); if (g.runner.state === 'stage') g.runner.quit(); } catch { /* none */ } g.hud.failScreen(null); g.failInfo = null; });
  // (the animals run 6x faster: software WebGL makes a few frames a second)
  await E(() => { window.__preview.curio.reset(); window.__preview.curio.animalsOn(true); window.__preview.curio.pace(6); });
  const stand = (km, y) => E(([k, yy]) => window.__preview.curio.standAt(k, yy), [km, y ?? null]);
  const refresh = () => E(() => window.__preview.curio.refresh());

  // ---------------------------------------------------------------- every spot on its floor, none inside a solid
  if (PARTS.has('audit') && !touch) {
    step('audit');
    const A = await E(() => window.__preview.curio.audit());
    const spots = A.filter((a) => !a.key.startsWith('rise:'));
    check('every spot is on a built, loaded tile', spots.every((a) => a.loaded), spots.filter((a) => !a.loaded).map((a) => a.key));
    const floating = spots.filter((a) => a.loaded && Math.abs(a.floorGap ?? 9) > 0.05);
    check('nothing floats: each spot is on the floor under it (raycast down)', !floating.length, floating);
    const inside = spots.filter((a) => a.inside);
    check('nothing is inside a wall or a house (raycasts in six directions)', !inside.length, inside);
    const props = spots.filter((a) => a.prop || a.tree);
    check('no stone or path point inside a street prop (well, shrine, trough) or a tree trunk', !props.length, props);
    const wet = spots.filter((a) => a.water);
    check('nothing under the river', !wet.length, wet);
    const arches = spots.filter((a) => a.what === 'arch');
    check('the stones under the gates\' arches have a roof over them (2-12 m)', arches.length === 4 && arches.every((a) => a.headroom > 2 && a.headroom < 12), arches.map((a) => [a.key, a.headroom]));
    const tops = spots.filter((a) => a.key.startsWith('top:'));
    check('the high places\' tops are level floors with room to stand', tops.every((a) => a.flat > 0.9 && a.headroom > 1.8), tops);
    const rise = A.filter((a) => a.key.startsWith('rise:'));
    check('every ladder climbs 4-14 m and its line is clear of the walls', rise.every((a) => a.rise > 4 && a.rise < 14 && a.ladderClear === 0), rise);
    const walk = spots.filter((a) => a.what === 'dog' && a.walk !== undefined && a.walk !== true);
    check('the dog\'s way is clear of walls (knee-high rays between its points)', !walk.length, walk);
    const high = spots.filter((a) => a.what === 'wall' || a.what === 'tower');
    check('stones on the wall walks and tower galleries are up high (5-13 m)', high.length === 4 && high.every((a) => a.y - a.ground > 4.5 && a.y - a.ground < 13), high.map((a) => [a.key, +(a.y - a.ground).toFixed(1)]));
    R.audit = A;
  }

  // ---------------------------------------------------------------- a stone by the context key, the glint at dusk
  if (PARTS.has('stone') || touch) {
    step('stone');
    const k3 = await E(() => window.__preview.curio.stoneKm(3));
    await E(() => window.__preview.setTime && window.__preview.curio.setHour(12));
    await stand([k3.at[0] + 0.0012, k3.at[1]]); await E(() => window.__preview.face(270)); await refresh();
    let s = await until('the stone is drawn near the hero', (x) => x.shown.some((t) => t.i === 3), 30000);
    check('noon: no glint', s && s.glint === 0, s && s.glint);
    const g18 = await E(() => window.__preview.curio.setHour(18.6)); await frames(3); s = await C();
    check('dusk: the stones glint', g18 > 0.15 || s.glint > 0.15, { g18, glint: s.glint });
    await stand([k3.at[0] + 0.0035, k3.at[1] - 0.0012]); await E(() => window.__preview.face(290)); await refresh();
    await shot('stone_dusk', 'a star stone by the well at dusk, its glint');
    await stand([k3.at[0] + 0.0008, k3.at[1]]); await E(() => window.__preview.face(270)); await refresh();
    s = await until('by the stone the context button takes it', (x) => x.near && x.near.act === 'take_stone' && x.near.i === 3, 30000);
    const hs = await H();
    check('the hero\'s context action is "take_stone"', hs.context === 'take_stone', hs.context);
    if (touch) await shot('stone_take', 'the context button says Take');
    const m0 = s ? s.money : 0;
    await ctxKey(); await refresh();
    s = await until('the stone is taken', (x) => x.st.s.includes(3), 20000);
    const L = await lines();
    check('taken with the context key: counted, kept in the flag, gone from the world', s && s.numbers.stones === 1 && /"s":\[3\]/.test(s.flag || '') && !s.shown.some((t) => t.i === 3), s && { n: s.numbers, flag: s.flag });
    check('a toast with its name and the count ("Rohini · 1/27")', L.some((t) => /(Rohini|रोहिणी) · 1\/27/.test(t)), L.slice(-4));
    if (!touch) {
      // the first nine: a gift (money and things for the satchel)
      const before = await E(() => ({ money: window.__preview.game._game.money, honey: window.__preview.hero.state().items.item_honey || 0, paste: window.__preview.hero.state().items.item_herb_paste || 0 }));
      await E(() => window.__preview.curio.grant([0, 1, 2, 4, 5, 6, 7, 8]));
      const after = await E(() => ({ money: window.__preview.game._game.money, honey: window.__preview.hero.state().items.item_honey || 0, paste: window.__preview.hero.state().items.item_herb_paste || 0 }));
      s = await C();
      check('nine found: the first nine\'s gift (+2 nishka, 2 honey, 2 salves)', s.st.g.includes(0) && Math.abs(after.money - before.money - 2) < 1e-6 && after.honey === before.honey + 2 && after.paste === before.paste + 2, { before, after, g: s.st.g });
      check('nine found: a feed line says so', (await lines()).some((t) => /first nine stars: all found/.test(t)), (await lines()).slice(-3));
      void m0;
      // in Hindi: the stone's name and the count
      await E(() => window.__preview.game._game.hud.setLang('hi'));
      await E(() => window.__preview.curio.grant([9]));
      const LH = await lines();
      check('in Hindi: "मघा · 10/27"', LH.some((t) => /मघा · 10\/27/.test(t)), LH.slice(-2));
      await E(() => window.__preview.game._game.hud.setLang('en'));
    }
  }

  // ---------------------------------------------------------------- a high place: climb, the pan, the marks, down
  if (PARTS.has('climb') || touch) {
    step('climb');
    const id = touch ? 'v_ne_tower' : 'v_west_gate';
    const ck = await E((x) => window.__preview.curio.climbKm(x), id);
    await E(() => window.__preview.curio.setHour(10));
    await stand(ck.base); await refresh();
    let s = await until('at the ladder\'s foot the context button climbs', (x) => x.near && x.near.act === 'climb_up' && x.ladders.includes(id), 30000);
    await shot('ladder', 'the ladder at the foot of the wall / tower');
    const circles0 = s ? s.blips.filter((b) => b.kind === 'rumour' && b.area > 0).length : 0;
    await ctxKey();
    s = await until('the climb ends at the top and the camera pans', (x) => !!x.pan, 40000);
    const h = await H();
    check(`climbed up ${id}: the hero stands on the top (${ck.tY.toFixed(1)} m)`, Math.abs(h.y - ck.tY) < 0.6, { y: h.y, top: ck.tY, base: ck.bY });
    await frames(4);
    await shot('view_pan', 'from the high place: the slow pan over the town');
    s = await C();
    const circles = s.blips.filter((b) => b.kind === 'rumour' && b.area > 0 && b.id.startsWith('curio:'));
    check('the view draws new rough circles (1-3), not pins', circles.length - circles0 >= 1 && circles.length - circles0 <= 3, s.blips);
    check('the view marks the high places near on the map (kind view)', s.blips.some((b) => b.kind === 'view'), s.blips.map((b) => b.id));
    check('the view feed line ("You see far from here")', (await lines()).some((t) => /You see far|दूर तक/.test(t)), (await lines()).slice(-3));
    check('climbed: kept in the flag', (s.st.up || {})[id] === 1, s.st.up);
    s = await until('the pan ends', (x) => !x.pan, 30000);
    // the map shows the circles
    if (!touch) {
      await page.keyboard.press('KeyM');
      await page.waitForFunction(() => window.__preview.ui.mode() !== 'play', null, { timeout: 60000 }).catch(() => null);
      await sleep(2500);
      const f = path.join(OUT, `${name}_map_marks.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note: 'the map: rough circles from the high place, the high places' });
      for (let k = 0; k < 3 && (await E(() => window.__preview.ui.mode())) !== 'play'; k++) { await page.keyboard.press('Escape'); await sleep(600); }
    }
    await refresh();
    s = await until('at the top the context button goes down', (x) => x.near && x.near.act === 'climb_down', 20000);
    await ctxKey();
    await until('down again at the ladder\'s foot', () => true, 1000);
    const end = Date.now() + 30000 * SLOW; let hy = null; while (Date.now() < end) { const hh = await H(); hy = hh.y; if (!hh.action && Math.abs(hh.y - ck.bY) < 0.6) break; await frames(1); }
    check('gone down: the hero is on the ground by the ladder', Math.abs(hy - ck.bY) < 0.6, { y: hy, base: ck.bY });
  }

  // ---------------------------------------------------------------- the animals: noticed, followed, the find opened
  if (PARTS.has('animals') && !touch) {
    for (const id of ['dog', 'crow', 'kingfisher']) {
      step('animal ' + id);
      const sp = await E(() => window.__preview.curio.spots());
      const def = sp.animals.find((a) => a.id === id);
      await E((hr) => window.__preview.curio.setHour(hr), 10);
      const p0 = def.path[0];
      await stand([p0[0] - 0.03, p0[1]]); await refresh();
      let s = await until(`${id}: it is out at its place when the hero comes within 140 m`, (x) => x.animals.some((a) => a.id === id), 30000);
      check(`${id}: waits at its place`, s && s.animals.find((a) => a.id === id).phase === 'wait');
      await E((x) => window.__preview.curio.near(x, 7), id); await refresh();
      s = await until(`${id}: noticed, it leads`, (x) => { const a = x.animals.find((b) => b.id === id); return a && a.phase === 'lead'; }, 20000);
      const L = await lines();
      check(`${id}: its toast when it is first seen`, L.some((t) => /white crow|stray dog|kingfisher|कौआ|कुत्ता|किलकिला/i.test(t)), L.slice(-3));
      const an = (await C()).animals.find((a) => a.id === id);
      check(`${id}: drawn (${an && an.model} model, visible meshes)`, an && an.meshes > 0, an);
      await E((x) => window.__preview.curio.near(x, 4.5, 2.2), id); await E((x) => { const a = window.__preview.curio.animal(x); return a; }, id);
      await frames(3); await shot(`${id}_leads`, `the ${id} leads, the hero behind it`);
      // follow: stand a few metres behind it (each time it waits at a point it goes on)
      s = await until(`${id}: followed to the end, the find is there`, (x) => { const a = x.animals.find((b) => b.id === id); return a && a.cache; }, 240000, async () => { await E((x) => window.__preview.curio.near(x, 6), id); }, 400);
      if (id === 'crow') await shot('crow_end', 'the white crow at the cremation grove, the clay pot it found');
      if (id === 'kingfisher') await shot('kingfisher_end', 'the kingfisher on the bank, the bronze bowl');
      const m0 = (await C()).money; const r0 = await E(() => (window.__preview.game.echoes ? window.__preview.game.echoes().state().rumour : null));
      await E((x) => window.__preview.curio.toCache(x), id); await refresh();
      s = await until(`${id}: at the find the context button opens it`, (x) => x.near && x.near.act === 'open_cache', 20000);
      await key('KeyF'); await refresh();
      s = await until(`${id}: opened`, (x) => x.st.a[id] === 1, 20000);
      const gift = { dog: 1, crow: 4, kingfisher: 3 }[id];
      check(`${id}: its gift (+${gift} nishka) and it is kept in the flag`, s && Math.abs(s.money - m0 - gift) < 1e-6 && new RegExp(`"${id}":1`).test(s.flag || ''), s && { m0, money: s.money });
      if (id === 'dog') { const r1 = await E(() => (window.__preview.game.echoes ? window.__preview.game.echoes().state().rumour : null)); check('dog: a rumour of the town is marked (echoes)', !!r1 || !!r0, { r0, r1 }); }
      if (id === 'kingfisher') check('kingfisher: star-stone circles near the river are drawn', s.blips.filter((b) => b.note === 'a star stone?').length >= 1, s.blips);
    }
  }

  // ---------------------------------------------------------------- all 27: the Moon's stone
  if (PARTS.has('all') && !touch) {
    step('all 27');
    await E(() => window.__preview.curio.grant([...Array(27).keys()]));
    let s = await C();
    check('all 27 found: the three nines\' gifts', s.numbers.stones === 27 && [0, 1, 2].every((k) => s.st.g.includes(k)), { n: s.numbers, g: s.st.g });
    check('all 27: a rough circle round the Moon\'s stone (140 m)', s.blips.some((b) => b.id === 'curio:secret' && b.area === 140), s.blips);
    const sk = await E(() => window.__preview.curio.secretKm());
    await E(() => window.__preview.curio.setHour(19)); await stand([sk.at[0] + 0.004, sk.at[1]]); await E(() => window.__preview.face(270)); await refresh();
    s = await until('the Moon\'s stone is drawn at the river', (x) => x.shown.some((t) => t.i === 27), 30000);
    await shot('moon_stone', 'the Moon\'s stone on the bank of the Ganga at dusk');
    await stand([sk.at[0] + 0.0015, sk.at[1]]); await refresh();
    s = await until('by it the context button reads it', (x) => x.near && x.near.act === 'read_stone', 20000);
    const m0 = s.money;
    await key('KeyF'); await refresh();
    s = await until('read: its lore is told', (x) => x.st.x === 2 && x.lore != null, 20000);
    check('the lore line (the 27 stars, the Moon)', s && /Twenty-seven stars/.test(s.sub || ''), s && s.sub);
    check('its gift: +10 nishka', s && Math.abs(s.money - m0 - 10) < 1e-6, s && { m0, money: s.money });
    await frames(3); await shot('moon_lore', 'the Moon\'s stone tells its lore');
    // the Chronicle's Secrets card
    await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 60000 });
    for (const id of ['journey', 'journey_chronicle']) { const sel = `[data-ui="${id}"]`; await page.waitForSelector(sel, { state: 'visible', timeout: 60000 }); await page.click(sel); await sleep(300); }
    await page.waitForSelector('[data-ui="chron_stones"]', { timeout: 60000 }).catch(() => null);
    const card = await E(() => { const b = document.querySelector('[data-ui="chron_stones"]'); return b ? b.textContent : null; });
    check('the Chronicle shows the star stones (27 / 27)', card && /27\s*\/\s*27/.test(card), card);
    if (card) await shot('chronicle', 'the Chronicle: the Secrets card');
    for (let k = 0; k < 4 && (await E(() => window.__preview.ui.mode())) !== 'play'; k++) { await page.keyboard.press('Escape'); await sleep(400); }
  }

  // ---------------------------------------------------------------- kept across a reload (the suspend save, Continue)
  if (PARTS.has('save') && !touch) {
    step('save');
    const before = await C();
    await E(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const sus = await E(() => window.__preview.ui.lastSuspend());
    check('the suspend save is written', sus && sus.ok, sus);
    await page.goto(`http://127.0.0.1:${port}/?title=1&q=low`, { waitUntil: 'load' });
    if (await loaded('reload')) {
      await page.waitForSelector('[data-ui="title_continue"]', { timeout: 120000 });
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 300000 });
      await sleep(800);
      const after = await C();
      check('after the reload: the stones, nines, animals, high places and the Moon\'s stone are as before', JSON.stringify(after.st) === JSON.stringify(before.st), { before: before.st, after: after.st });
      check('after the reload: the open circles are back on the map', after.blips.filter((b) => b.id.startsWith('curio:')).length === before.blips.filter((b) => b.id.startsWith('curio:')).length, { before: before.blips.length, after: after.blips.length });
    }
  }

  R.errors.push(...(await E(() => window.__preview.errors.slice())));
  check('no page errors', R.errors.length === 0, R.errors.slice(0, 5));
  await ctx.close();
}

try {
  if ([...PARTS].some((p) => p !== 'phone')) await run('desktop', { viewport: { width: 1280, height: 720 } });
  if (PARTS.has('phone')) await run('phone', { viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
} catch (e) { console.log('FAIL exception', e); failed = true; }
report.finished = new Date().toISOString();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
const all = Object.values(report.runs).flatMap((r) => r.checks);
console.log(`${all.filter((c) => c.ok).length} / ${all.length} checks passed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
