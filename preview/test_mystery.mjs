// Automatic check of the strange things (src/game/mystery.js, docs/design/18-gta-research.md CU6):
//   - every spot on a built, loaded tile, on the ground (the figure on the wall walk, the lamp on the river), not inside a
//     wall, a street prop or a tree trunk
//   - each of the eight, at its hour (the deer on a mist morning), found by the player's own looking or listening:
//       lamp (seen on the river at night), prints (walked to their end at the wall), well (heard at dawn, then at the
//       rim), deer (seen in the mist, then gone), wheel (heard humming, then beside it), figure (seen on the wall at dusk,
//       gone when he climbs up), drum (heard at night, silent at the spot), ruts (walked to their end, by day)
//     each gives one short line (the subtitle) and "Strange things: n of 8", nothing else (no money, no things, Kirti %
//     the same); found once per save
//   - out of their hour (the lamp at noon, the deer on a clear morning) nothing is there and nothing is found; a figure
//     come near without being seen first is not found
//   - the Guide's birds know of a thing out now (guide.js hiddenThings); no map pin
//   - Kirti: the group "Strange things 8 of 8", names and lore only for those found; the Chronicle's row "8 / 8"
//   - the suspend save and a reload with Continue keep them
//   - a phone (touch, 640x360 and 800x360): a thing found, its line on screen and not over the buttons, the Kirti list
//   node preview/test_mystery.mjs          (after: npm run build)
// Env: MYSTERY_PARTS=audit,find,off,books,save,phone.  Writes preview/out/mystery/report.json and pictures; exits 1 on a
// failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('MYSTERY_PARTS', ['audit', 'find', 'off', 'books', 'save', 'phone']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'mystery');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PARTS = new Set((process.env.MYSTERY_PARTS || 'audit,find,off,books,save,phone').split(','));
const ONLY = process.env.MYSTERY_ONLY ? new Set(process.env.MYSTERY_ONLY.split(',')) : null;     // (a few of the eight)
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SLOW = process.env.CI ? 3 : 1;
const words = (s) => String(s || '').trim().split(/\s+/).length;

async function run(name, opts) {
  const R = { checks: [], errors: [], console: [], shots: [] };
  report.runs[name] = R;
  const touch = name === 'phone';
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(300000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const E = (fn, a) => page.evaluate(fn, a);
  const loaded = async (what) => {
    await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 });
    const err = await E(() => window.__preview.errors.slice());
    check(`page loaded (${what})`, err.length === 0 && (await E(() => !!window.__preview.mystery)), err);
    return err.length === 0;
  };
  await page.goto(`http://127.0.0.1:${port}/?q=${touch ? 'phone' : 'low'}&autosave=1`, { waitUntil: 'load' });
  if (!(await loaded('first'))) { await ctx.close(); return; }
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 120000 });
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const M = (fn, ...a) => E(([f, x]) => window.__preview.mystery[f](...x), [fn, a]);
  const S = () => M('state');
  const mode = () => E(() => window.__preview.ui.mode());
  const screen = () => E(() => window.__preview.ui.screen());
  const shot = async (file, note) => { if ((await mode()) === 'play') await frames(2); else await sleep(900); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); step(path.basename(f)); };
  const until = async (what, fn, ms = 60000) => {
    const end = Date.now() + ms * SLOW;
    for (;;) { const s = await S(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, { live: s.live, found: s.found, log: s.log.slice(-6), hour: s.hour }); return null; } await frames(1); }
  };
  const press = async (id) => { const sel = `[data-ui="${id}"]`; await page.waitForSelector(sel, { state: 'visible', timeout: 60000 * SLOW }); if (touch) await page.tap(sel); else await page.click(sel); await sleep(300); };
  const waitScreen = (id) => page.waitForFunction((x) => window.__preview.ui.screen() === x, id, { timeout: 60000 * SLOW }).then(() => true).catch(() => false);
  const pause = async () => { if (touch) await page.tap('.ui-pausebtn'); else await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 60000 * SLOW }); };
  const toPlay = async () => { for (let k = 0; k < 5 && (await mode()) !== 'play'; k++) { if (touch) { const b = await E(() => !!document.querySelector('[data-ui="resume"]')); if (b) await press('resume'); else await page.keyboard.press('Escape'); } else await page.keyboard.press('Escape'); await sleep(500); } };
  // the feed lines shown
  await E(() => { window.__lines = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && (n.classList.contains('g-toastline') || n.classList.contains('g-feedline'))) window.__lines.push(n.textContent); }).observe(document.body, { childList: true, subtree: true }); });
  const lines = () => E(() => window.__lines.slice());
  // free roam (a test browser starts at the first mission's giver)
  await E(() => { const g = window.__preview.game._game; try { g.runner.dialogue.stopAll(); if (g.runner.state === 'stage') g.runner.quit(); } catch { /* none */ } g.hud.failScreen(null); g.failInfo = null; });
  await M('reset'); await M('on', true);
  const spots = await M('spots');
  const SP = Object.fromEntries(spots.map((d) => [d.id, d]));
  const purse = () => E(() => ({ money: window.__preview.game._game.money, items: JSON.stringify(window.__preview.hero.state().items) }));
  const K = () => E(() => window.__preview.ui.kirti.check());
  const at = (km, dx, dy) => [km[0] + dx / 1000, km[1] + dy / 1000];       // km + metres east / north

  // ---------------------------------------------------------------- every spot on the ground, none inside a solid
  if (PARTS.has('audit') && !touch) {
    step('audit');
    const A = await M('audit');
    check('every spot is on a built, loaded tile', A.every((a) => a.loaded), A.filter((a) => !a.loaded).map((a) => a.key));
    const inside = A.filter((a) => a.inside);
    check('nothing is inside a wall or a house (raycasts in six directions)', !inside.length, inside);
    const props = A.filter((a) => (a.prop && !(a.key === 'well0' && a.prop === 'well')) || a.tree);
    check('no spot inside a street prop or a tree trunk (the voice is in the well itself)', !props.length, props);
    const lamp = A.filter((a) => a.what === 'lamp');
    check('the lamp\'s drift is on the river (the ground under the water)', lamp.length === 2 && lamp.every((a) => a.ground < 0.65 - 0.4), lamp);
    const dry = A.filter((a) => a.what !== 'lamp' && a.what !== 'top' && a.y < 0.9);
    check('the others are on dry land', !dry.length, dry);
    const top = A.find((a) => a.key === 'figure');
    check('the figure stands on the wall walk, 5-10 m over the ground', top && top.y - top.ground > 4.5 && top.y - top.ground < 10, top);
    R.audit = A;
  }

  // ---------------------------------------------------------------- the eight, at their hours
  const found = [];
  const L = (s, id) => s && s.live.find((x) => x.id === id);
  const lineOk = async (id, s) => {
    const cnt = await E(() => [...document.querySelectorAll('.g-feedline[data-key="mystery"]')].map((d) => d.textContent));   // (one line, updated in place)
    check(`${id}: one short line (${words(s && s.sub)} words) and the count`, s && s.sub && words(s.sub) <= 12 && cnt.some((t) => t.includes(`${found.length} of 8`)), { sub: s && s.sub, cnt: cnt.slice(-2) });
  };
  const done = async (id, s, p0) => {
    found.push(id);
    check(`${id}: found once, kept in the flag`, s && s.found.includes(id) && s.count === found.length && new RegExp(`"${id}":`).test(s.flag || ''), s && { found: s.found, flag: s.flag });
    await lineOk(id, s);
    const p1 = await purse();
    check(`${id}: no reward (money and things the same)`, p0 && p1.money === p0.money && p1.items === p0.items, { p0, p1 });
  };
  const want = (id) => !ONLY || ONLY.has(id);
  if (PARTS.has('find') && !touch) {
    const k0 = await K();
    // the lamp: seen from the river steps at night
    if (want('lamp')) {
      step('lamp');
      const d = SP.lamp; await M('setHour', 21.5); await M('hold', true);
      await M('standAt', at(d.at, -28, -6)); await M('refresh');
      let s = await until('lamp: on the river at night', (x) => !!L(x, 'lamp'), 30000);
      check('lamp: the Guide\'s birds know of it (no map pin)', s && s.birds.includes('m_lamp') && (await E(() => window.__preview.game._game.guide.hiddenThings().some((t) => t.key === 'm_lamp'))) && !(await E(() => [...window.__preview.game._game.hud.blips.keys()].some((k) => /myster/.test(k)))));
      await M('lookAt', 'lamp', -0.12); await frames(3); await shot('lamp', 'a lamp burning on the Ganga at night, no one near');
      const p0 = await purse(); await M('hold', false);
      s = await until('lamp: seen, found', (x) => x.found.includes('lamp'), 40000);
      await done('lamp', s, p0);
      s = await until('lamp: then it goes out', (x) => !L(x, 'lamp'), 30000);
    }
    // the footprints: morning; walked along to their end at the wall
    if (want('prints')) {
      step('prints');
      const d = SP.prints; await M('setHour', 7);
      await M('standAt', at(d.at, 1.2, 4)); await M('refresh');
      let s = await until('prints: in the dust in the morning', (x) => !!L(x, 'prints'), 30000);
      const P = L(s, 'prints');
      check('prints: a trail of footprints that stops at the rampart (a wall within reach of the turn)', P && P.prints >= 20 && P.wall != null && P.wall < 12, P);
      await M('lookAt', 'prints', -0.6); await frames(3); await shot('prints', 'footprints in the morning dust that end at the west rampart');
      const p0 = await purse();
      await M('standBy', 'prints', 1.2, 0.6);
      s = await until('prints: at their end, found', (x) => x.found.includes('prints'), 30000);
      await done('prints', s, p0);
    }
    // the well at dawn: heard from the square, found at the rim
    if (want('well')) {
      step('well');
      const d = SP.well; await M('setHour', 5.2);
      await M('standAt', at(d.at, 9, 0)); await M('refresh');
      let s = await until('well: a voice in it at dawn (heard from 9 m)', (x) => L(x, 'well') && L(x, 'well').voices >= 1, 30000);
      const snd = await E(() => window.__preview.audio ? window.__preview.audio.counts?.() : null).catch(() => null);
      R.wellSound = snd;
      await M('lookAt', 'well', -0.3); await shot('well', 'the south well at dawn: a voice recites down in it');
      const p0 = await purse();
      await M('standAt', at(d.at, 2.4, 0.4));
      s = await until('well: at the rim, the voice stops, found', (x) => x.found.includes('well'), 30000);
      await done('well', s, p0);
    }
    // the white deer: a mist morning (day 1), seen from 60 m, then only mist
    if (want('deer')) {
      step('deer');
      const d = SP.deer; await M('setHour', 6); await M('setDay', 1); await M('hold', true);
      await M('standAt', at(d.at, 40, -6)); await M('refresh');
      let s = await until('deer: in the mist at dawn', (x) => !!L(x, 'deer'), 30000);
      await M('lookAt', 'deer', -0.1); await frames(4); await shot('deer', 'a white deer in the dawn mist on the north-west fields');
      const p0 = await purse(); await M('hold', false);
      s = await until('deer: seen, found', (x) => x.found.includes('deer'), 40000);
      await done('deer', s, p0);
      await frames(2); await shot('deer_gone', 'the deer fades into the mist');
    }
    // the wheel: an afternoon; its hum heard from the road, found beside it
    if (want('wheel')) {
      step('wheel');
      const d = SP.wheel; await M('setHour', 15);
      await M('standAt', at(d.at, 8, -8)); await M('refresh');
      let s = await until('wheel: it hums in the afternoon wind', (x) => L(x, 'wheel') && L(x, 'wheel').hums >= 1, 30000);
      await M('lookAt', 'wheel', -0.3); await frames(2); await shot('wheel', 'an old chariot wheel half in the earth by the west road');
      const p0 = await purse();
      await M('standAt', at(d.at, 2, 1));
      s = await until('wheel: beside it, found', (x) => x.found.includes('wheel'), 30000);
      await done('wheel', s, p0);
    }
    // the figure: dusk, seen on the west wall walk from the street; gone when he climbs the ladder up
    if (want('figure')) {
      step('figure');
      const d = SP.figure; await M('setHour', 18.5); await M('hold', true);
      await M('standAt', at(d.at, 12, -25)); await M('refresh');
      let s = await until('figure: someone on the wall walk at dusk', (x) => !!L(x, 'figure'), 30000);
      await M('lookAt', 'figure', 0.12); await frames(3); await shot('figure', 'at dusk someone stands on the west wall walk');
      const p0 = await purse(); await M('hold', false);
      s = await until('figure: seen', (x) => L(x, 'figure') && L(x, 'figure').seen, 40000);
      check('figure: seen but not yet found (it is still there)', s && !s.found.includes('figure'), s && s.found);
      const top = await E(() => window.__preview.curio.climbKm('v_west_gate'));
      await M('standAt', top.top, { top: true });
      s = await until('figure: on the wall walk, no one there, found', (x) => x.found.includes('figure') && !L(x, 'figure'), 30000);
      await done('figure', s, p0);
      await M('lookAt', 'figure', -0.2); await frames(2); await shot('figure_gone', 'up on the wall walk: no one is there');
    }
    // the drum: night, heard from 80 m over the fields; silent at the spot
    if (want('drum')) {
      step('drum');
      const d = SP.drum; await M('setHour', 21);
      await M('standAt', at(d.at, 80, 0)); await M('refresh');
      let s = await until('drum: a war drum beats in the fields at night (heard from 80 m)', (x) => L(x, 'drum') && L(x, 'drum').beats >= 2, 40000);
      const p0 = await purse();
      await M('standAt', at(d.at, 3, 2));
      s = await until('drum: at the spot it stops, found', (x) => x.found.includes('drum') && !L(x, 'drum'), 30000);
      await done('drum', s, p0);
      await M('lookAt', 'drum', -0.2); await frames(2); await shot('drum', 'the field where the drum beat: empty');
    }
    // the ruts: by day, from the south road into a field, they end
    if (want('ruts')) {
      step('ruts');
      const d = SP.ruts; await M('setHour', 10);
      await M('standAt', at(d.from, -4, 3)); await M('refresh');
      let s = await until('ruts: chariot ruts leave the road', (x) => !!L(x, 'ruts'), 30000);
      await M('lookAt', 'ruts', -0.25); await frames(2); await shot('ruts', 'chariot ruts leave the south road into the fields');
      const p0 = await purse();
      await M('standAt', at(d.at, 1.5, 1));
      s = await until('ruts: at their end, found', (x) => x.found.includes('ruts'), 30000);
      await done('ruts', s, p0);
      await M('lookAt', 'ruts', -0.35); await frames(2);
    }
    if (!ONLY) {
      const k1 = await K();
      check('Kirti % is the same after all eight (they give nothing, not even fame)', k0 && k1 && k1.pct === k0.pct && k1.groups.strange.done === 8, { k0: k0 && k0.pct, k1: k1 && k1.pct, strange: k1 && k1.groups.strange });
      // found once: at the lamp's hour again, nothing is built
      await M('setHour', 22); await M('standAt', at(SP.lamp.at, -28, -6)); await M('refresh'); await frames(3);
      const s = await S();
      check('found once per save: the lamp does not come again', s && !L(s, 'lamp') && s.count === 8 && !s.birds.length, s && s.live);
    }
  }

  // ---------------------------------------------------------------- out of their hour, nothing
  if (PARTS.has('off') && !touch) {
    step('off');
    await M('reset');
    await M('setHour', 12); await M('standAt', at(SP.lamp.at, -28, -6)); await M('refresh'); await frames(3);
    let s = await S();
    check('noon: no lamp on the river', s && !L(s, 'lamp') && !s.out.includes('lamp'), s && s.live);
    await M('setHour', 6); await M('setDay', 3); await M('standAt', at(SP.deer.at, 60, -8)); await M('lookAt', 'deer', -0.1); await M('refresh'); await frames(3);
    s = await S();
    check('a clear morning (day 3): no deer, no mist', s && !L(s, 'deer') && !s.out.includes('deer'), s && s.live);
    await M('setHour', 18.5); await M('standAt', at(SP.figure.at, 70, -60)); await M('refresh');
    s = await until('dusk: the figure is up there (from far, not looked at)', (x) => !!L(x, 'figure'), 30000);
    const top = await E(() => window.__preview.curio.climbKm('v_west_gate'));
    await M('lookAt', 'lamp', 0); await E(() => { const st = window.__preview.hero._h.state; st.camYaw = st.yaw = st.yaw + Math.PI; });
    await M('standAt', top.top, { top: true }); await frames(3);
    s = await S();
    check('come near without seeing it first: no one there, and not found', s && !L(s, 'figure') && !s.found.includes('figure'), s && { live: s.live, found: s.found, log: s.log.slice(-4) });
    await M('setHour', 12); await M('refresh');
  }

  // ---------------------------------------------------------------- Kirti and the Chronicle
  if (PARTS.has('books') || touch) {
    step('books');
    if (touch || !PARTS.has('find') || ONLY) await E(() => { for (const id of ['lamp', 'prints', 'well', 'deer', 'wheel', 'figure', 'drum', 'ruts']) window.__preview.mystery.find(id); });
    else await E(() => { const g = window.__preview.game._game; g.flags.set('mystery', JSON.stringify({ ver: 1, f: { lamp: 1, prints: 1, well: 1, deer: 1, wheel: 1, figure: 1, drum: 1, ruts: 1 } })); });
    // three of eight for the list (names for those, "· · ·" for the rest)
    await E(() => { const g = window.__preview.game._game; g.flags.set('mystery', JSON.stringify({ ver: 1, f: { lamp: 2, well: 2, ruts: 3 } })); });
    await frames(2);
    await pause(); await press('journey'); await waitScreen('journey'); await press('journey_kirti');
    check('the Kirti page opens', await waitScreen('kirti'));
    const g = await E(() => { const r = document.querySelector('[data-ui="kirti_g_strange"]'); return r ? { done: +r.dataset.done, total: +r.dataset.total, text: r.querySelector('em').textContent, name: r.querySelector('b').textContent, line: r.querySelector('small').textContent } : null; });
    check('Kirti: the group "Strange things", 3 of 8', g && g.done === 3 && g.total === 8 && g.text === '3 of 8' && g.name === 'Strange things' && words(g.line) <= 12, g);
    await press('kirti_g_strange');
    const ls = await E(() => [...document.querySelectorAll('[data-ui="kirti_list_strange"] li')].map((li) => ({ cls: li.className, name: li.querySelector('b').textContent, lore: li.querySelector('small').textContent })));
    check('Kirti list: 8 entries, those found named with a line, the others "· · ·" and "Not found yet"', ls.length === 8 && ls.filter((x) => x.cls === 'got').length === 3 && ls[0].name === 'Lamp on the river' && ls.filter((x) => x.cls === 'no').every((x) => x.name === '· · ·' && x.lore === 'Not found yet') && ls.every((x) => words(x.lore) <= 12), ls);
    const lay = await E(() => { const W = innerWidth; const rs = [...document.querySelectorAll('.kt-list li')].map((e) => e.getBoundingClientRect()); let over = 0; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) over++; } return { n: rs.length, over, out: rs.filter((r) => r.left < -1 || r.right > W + 1).length }; });
    check('the list: none over another, inside the screen', lay.n === 8 && lay.over === 0 && lay.out === 0, lay);
    await shot('kirti_list', 'Kirti: Strange things, 3 of 8');
    if (touch) {
      await page.setViewportSize({ width: 800, height: 360 }); await sleep(800);
      const lay2 = await E(() => { const W = innerWidth; const rs = [...document.querySelectorAll('.kt-list li')].map((e) => e.getBoundingClientRect()); return { n: rs.length, out: rs.filter((r) => r.left < -1 || r.right > W + 1).length }; });
      check('800x360: the list inside the screen', lay2.n === 8 && lay2.out === 0, lay2);
      await shot('kirti_list_800', 'Kirti: Strange things at 800x360');
      await page.setViewportSize({ width: 640, height: 360 }); await sleep(500);
      await press('kirti_back');
    } else {
      await page.keyboard.press('Escape'); await sleep(400);
      await page.keyboard.press('Escape'); await waitScreen('journey');
    }
    if (!touch) {
      await press('journey_chronicle'); await waitScreen('chronicle');
      const row = await E(() => { const b = document.querySelector('[data-ui="chron_strange"]'); return b ? { v: b.textContent, k: b.previousElementSibling && b.previousElementSibling.textContent } : null; });
      check('the Chronicle: the row "Strange things 3 / 8" in the Secrets card', row && /3\s*\/\s*8/.test(row.v) && row.k === 'Strange things', row);
      await shot('chronicle', 'the Chronicle: Strange things 3 / 8');
      // Hindi
      await E(() => window.__preview.ui.profiles.setSetting('language', 'hi')); await sleep(800);
      const hi = await E(() => { const b = document.querySelector('[data-ui="chron_strange"]'); return b ? b.previousElementSibling && b.previousElementSibling.textContent : null; });
      check('Hindi: the row reads "अजीब बातें"', hi === 'अजीब बातें', hi);
      await E(() => window.__preview.ui.profiles.setSetting('language', 'en')); await sleep(500);
    }
    await toPlay();
  }

  // ---------------------------------------------------------------- a phone: one found by looking, one by listening
  if (touch) {
    step('phone find');
    await M('reset');
    await page.setViewportSize({ width: 640, height: 360 }); await sleep(500);
    await M('setHour', 18.5); await M('standAt', at(SP.figure.at, 12, -25)); await M('refresh');
    let s = await until('phone: the figure on the wall at dusk', (x) => !!L(x, 'figure'), 40000);
    await M('lookAt', 'figure', 0.12);
    s = await until('phone: seen', (x) => L(x, 'figure') && L(x, 'figure').seen, 40000);
    const top = await E(() => window.__preview.curio.climbKm('v_west_gate'));
    await M('standAt', top.top, { top: true });
    s = await until('phone: gone, found', (x) => x.found.includes('figure'), 30000);
    const box = await E(() => {
      const sub = document.querySelector('.g-sub.on, #game-ui .on.g-sub') || [...document.querySelectorAll('#game-ui *')].find((e) => e.classList && e.classList.contains('on') && /gone|चला/.test(e.textContent) && e.children.length <= 3);
      if (!sub) return null; const r = sub.getBoundingClientRect();
      const btns = [...document.querySelectorAll('#hero-ui .hc-btn.on, .ui-pausebtn')].map((b) => b.getBoundingClientRect()).filter((q) => q.width > 0);
      const over = btns.filter((q) => r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1).length;
      return { text: sub.textContent, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), W: innerWidth, H: innerHeight, over, kbd: sub.querySelectorAll('kbd, .kbd, .key').length };
    });
    check('640x360: the line on screen, inside it, not over the buttons, no key letters', box && box.x >= 0 && box.x + box.w <= box.W && box.y + box.h <= box.H && box.over === 0 && box.kbd === 0 && words(box.text) <= 12, box);
    await shot('figure_found_640', 'a phone at 640x360: the one on the wall is gone');
    await page.setViewportSize({ width: 800, height: 360 }); await sleep(500);
    await M('setHour', 5.2); await M('standAt', at(SP.well.at, 9, 0)); await M('refresh');
    s = await until('phone: the voice in the well at dawn', (x) => L(x, 'well') && L(x, 'well').voices >= 1, 40000);
    await M('standAt', at(SP.well.at, 2.4, 0.4));
    s = await until('phone: at the rim, found', (x) => x.found.includes('well') && x.count === 2, 30000);
    await shot('well_found_800', 'a phone at 800x360: a voice in the well, no one there');
    const ls = await E(() => [...document.querySelectorAll('.g-feedline[data-key="mystery"]')].map((d) => d.textContent));
    check('phone: "Strange things: 2 of 8"', ls.some((t) => t.includes('Strange things: 2 of 8')), ls);
  }

  // ---------------------------------------------------------------- kept across a reload (the suspend save, Continue)
  if (PARTS.has('save') && !touch) {
    step('save');
    await M('reset'); await M('find', 'deer'); await M('find', 'drum');
    const before = await S();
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
      const after = await S();
      check('after the reload: the strange things found are kept (2 of 8)', after.count === 2 && after.found.includes('deer') && after.found.includes('drum') && after.flag === before.flag, { before: before.flag, after: after.flag });
    }
  }

  R.errors.push(...(await E(() => window.__preview.errors.slice())));
  check('no page errors', R.errors.length === 0, R.errors.slice(0, 5));
  await ctx.close();
}

try {
  if ([...PARTS].some((p) => p !== 'phone')) await run('desktop', { viewport: { width: 1280, height: 720 } });
  if (PARTS.has('phone')) await run('phone', { viewport: { width: 640, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
} catch (e) { console.log('FAIL exception', e); failed = true; }
report.finished = new Date().toISOString();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
const all = Object.values(report.runs).flatMap((r) => r.checks);
console.log(`${all.filter((c) => c.ok).length} / ${all.length} checks passed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
