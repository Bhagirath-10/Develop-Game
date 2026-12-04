// Automatic walk through the screens round the world (src/ui): title, the opening (skipped), main menu, chapters,
// settings, credits, load, new game, pause, the pause map, the journal, settings in the pause (language and quality
// applied at once), save, quit to title, continue (the position, mission and time of day put back), credits.
//   node preview/test_screens.mjs            (after: npm run build)
// Runs twice: a desktop window (1280 x 720, keyboard and mouse) and a phone held sideways (Pixel 7 landscape, touch).
// Every screen is photographed to preview/out/screens/ (the phone's to preview/out/screens/phone/); the report is
// preview/out/screens/report.json.  Exits with 1 on a failed check or a page error.  SCREENS_ONLY=desktop|phone runs one.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'screens');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'phone'), { recursive: true });
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function run(name, opts) {
  const R = { checks: [], errors: [], console: [], screenshots: [] };
  report.runs[name] = R;
  const touch = !!opts.hasTouch;
  const dir = name === 'phone' ? path.join(OUT, 'phone') : OUT;
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(180000);
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') R.console.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400) R.errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  // the Hindi webfont of the mission HUD is fetched from the internet when it is there; the screens must not need it
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());

  const t0 = Date.now();
  let n = 0;
  const shot = async (file, note) => {
    const f = path.join(dir, `${String(++n).padStart(2, '0')}_${file}.png`);
    await page.screenshot({ path: f, timeout: 300000 });
    R.screenshots.push({ file: path.relative(HERE, f), note });
    console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${path.basename(f)}`);
  };
  const ui = (fn, arg) => page.evaluate(fn, arg);
  const mode = () => ui(() => window.__preview.ui.mode());
  const screen = () => ui(() => window.__preview.ui.screen());
  const frames = async (k) => { const f0 = await ui(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const waitMode = (m, timeout = 120000) => page.waitForFunction((x) => window.__preview.ui.mode() === x, m, { timeout });
  // a press on a control: a tap on the phone, a click on the desktop
  const press = async (id) => { const sel = `[data-ui="${id}"]`; await page.waitForSelector(sel, { state: 'visible' }); if (touch) await page.tap(sel); else await page.click(sel); await sleep(250); };
  const hasText = (sel, re) => ui(([s, r]) => new RegExp(r).test((document.querySelector(s) || {}).textContent || ''), [sel, re.source]);

  // ---- boot: the loading screen with its tips, then the title
  await page.goto(`http://127.0.0.1:${port}/?title=1&q=low`, { waitUntil: 'load' });
  await page.waitForSelector('#loading .ls-tip.on');
  await shot('loading', 'loading screen at start: wheel, bar and a rotating tip');
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const loadErr = await ui(() => window.__preview.errors.slice());
  check('page loaded without errors', loadErr.length === 0, loadErr);
  if (loadErr.length) { await ctx.close(); return; }
  check('title screen first (?title=1)', (await mode()) === 'title');
  await frames(4); await sleep(1500);
  await shot('title', 'title over the live world, the camera slowly circling at golden hour');
  const cam0 = await ui(() => window.__preview.three.camera.position.toArray());
  await frames(6);
  const cam1 = await ui(() => window.__preview.three.camera.position.toArray());
  check('title camera moves', Math.hypot(cam0[0] - cam1[0], cam0[2] - cam1[2]) > 0.01, { cam0, cam1 });

  // ---- main menu
  if (touch) await page.tap('.ui-title'); else await page.keyboard.press('Enter');
  await waitMode('menu');
  check('title -> main menu', (await screen()) === 'main');
  check('no Continue before any save', !(await page.$('[data-ui="continue"]')));
  await sleep(400); await shot('main_menu', 'main menu');
  if (!touch) {
    await page.keyboard.press('ArrowDown');
    check('keyboard moves the menu focus', (await ui(() => window.__preview.ui.focused())) === 'chapters');
    await page.keyboard.press('Enter'); await sleep(300);
  } else await press('chapters');
  check('chapters open', (await screen()) === 'chapters');
  await shot('chapters', 'chapters: all eighteen, story missions of chapter 1, the playable one marked');
  check('chapter 1 lists the playable mission', !!(await page.$('[data-ui="play_ch01_school_of_arms"]')));
  await press('chapter_4');
  await shot('chapters_later', 'a later chapter: its missions shown as not in this preview');
  check('later chapters have no Play', !(await page.$('[data-ui^="play_"]')));
  if (!touch) { await page.keyboard.press('Escape'); await sleep(200); } else await press('back');
  check('back to the main menu', (await screen()) === 'main');

  await press('settings');
  check('settings open', (await screen()) === 'settings');
  await shot('settings', 'settings from the main menu');
  // language: System -> English -> Hindi, applied at once to the menus and the mission HUD
  await press('set_language'); await page.click('[data-ui="set_language"] .arr[data-d="1"]'); await sleep(200);
  await page.click('[data-ui="set_language"] .arr[data-d="1"]'); await sleep(300);
  const lang = await ui(() => ({ ui: window.__preview.ui.lang(), hud: window.__preview.game.state().lang, title: document.querySelector('.p-title').textContent, html: document.documentElement.lang }));
  check('language Hindi applies to menus and HUD', lang.ui === 'hi' && lang.hud === 'hi' && /[ऀ-ॿ]/.test(lang.title), lang);
  await shot('settings_hindi', 'settings in Hindi');
  await page.click('[data-ui="set_language"] .arr[data-d="-1"]'); await sleep(200);
  check('back to English', (await ui(() => window.__preview.ui.lang())) === 'en');
  // subtitle size: a CSS variable the subtitles use
  await page.click('[data-ui="set_subtitle_size"] .arr[data-d="1"]'); await sleep(100);
  const sub = await ui(() => getComputedStyle(document.documentElement).getPropertyValue('--sub-size').trim());
  check('subtitle size applies', sub === '26px', sub);
  await page.click('[data-ui="set_subtitle_size"] .arr[data-d="-1"]'); await sleep(100);
  if (!touch) { await page.keyboard.press('Escape'); await sleep(200); } else await press('back');

  await press('credits');
  check('credits open', (await screen()) === 'credits');
  await shot('credits', 'credits');
  await press('back');
  await press('load_game');
  check('load screen with no saves says so', await hasText('.p-body', /No saves/));
  await shot('load_empty', 'load game before any save');
  await press('back');

  // ---- new game: the opening, skipped by holding
  await press('new_game');
  await waitMode('intro');
  // the opening's clock is held for each picture (software WebGL draws a frame in seconds)
  await page.waitForFunction(() => window.__preview.ui.introLine() !== null);
  await ui(() => window.__preview.ui.holdIntro(true)); await frames(3); await sleep(1500);
  await shot('intro_1', 'opening, shot 1: Hastinapura from over the Ganga, the first narration line');
  await ui(() => window.__preview.ui.holdIntro(false));
  await page.waitForFunction(() => window.__preview.ui.introLine() >= 1, null, { timeout: 60000 });
  await ui(() => window.__preview.ui.holdIntro(true)); await frames(3); await sleep(1500);
  await shot('intro_2', 'opening, shot 2: the palace');
  // hold to skip: the ring fills while held (read from the page, as a picture can take longer than the hold)
  if (touch) await page.dispatchEvent('.ui-layer > .ui-intro', 'pointerdown', { pointerType: 'touch', isPrimary: true });
  else await page.keyboard.down('Space');
  const filled = await page.waitForFunction(() => { const c = document.querySelector('.in-skip .fg'); const v = c && c.style.strokeDashoffset; return (v && Number(v) < 100) ? Number(v) : window.__preview.ui.mode() !== 'intro' ? 'left the opening' : false; }, null, { timeout: 30000 }).then((h) => h.jsonValue()).catch(() => null);
  const lineAtSkip = await ui(() => window.__preview.ui.introLine());
  check('holding fills the skip ring', filled !== null, { ring: filled, line: lineAtSkip });
  await sleep(1500);
  if (touch) await page.dispatchEvent('.ui-layer > .ui-intro', 'pointerup', { pointerType: 'touch', isPrimary: true }).catch(() => {});
  else await page.keyboard.up('Space');
  await ui(() => window.__preview.ui.holdIntro(false));
  await page.waitForFunction(() => window.__preview.ui.mode() !== 'intro', null, { timeout: 30000 });
  check('holding skips the opening', lineAtSkip !== null && lineAtSkip < 5, { line: lineAtSkip });
  await waitMode('play', 120000);
  await page.waitForFunction(() => window.__preview.game.state().mission === 'stage', null, { timeout: 60000 });
  const g0 = await ui(() => ({ ...window.__preview.game.state(), def: window.__preview.game._game ? window.__preview.game._game.runner.ctx.def.id : null }));
  check('new game starts ch01_school_of_arms', g0.mission === 'stage' && (!g0.def || g0.def === 'ch01_school_of_arms'), { mission: g0.mission, stage: g0.stage, def: g0.def });
  await sleep(1500);
  const autos = await ui(() => window.__preview.ui.saves().filter((s) => s.kind === 'auto'));
  check('autosave at the start of the mission', autos.length >= 1, autos.map((s) => s.header.mission));
  await frames(4);
  await shot('play', 'in play after the opening (the mission has begun)');

  // on to a later checkpoint of the mission (the runner's own stage change), so the save below is taken there
  const jumped = await ui(() => { try { const g = window.__preview.game._game; g.endCine(true); g.runner.dialogue.stopAll(); g.runner.enterStage('set_target'); return g.runner.ctx.stageId; } catch (e) { return 'error: ' + e.message; } });
  check('mission moved on to the set_target checkpoint', jumped === 'set_target', jumped);
  await page.waitForFunction(() => window.__preview.ui.saves().some((s) => s.kind === 'auto' && s.mission && s.mission.checkpoint_stage === 'set_target'), null, { timeout: 60000 })
    .then(() => check('autosave at the checkpoint', true)).catch(() => check('autosave at the checkpoint', false));
  await frames(3);
  // ---- pause
  if (touch) await page.tap('.ui-pausebtn'); else await page.keyboard.press('Escape');
  await waitMode('pause');
  const p0 = await ui(() => window.__preview.state());
  await sleep(1200);
  const p1 = await ui(() => window.__preview.state());
  check('world frozen while paused', Math.hypot(p0.x_km - p1.x_km, p0.y_km - p1.y_km) < 1e-6, { p0: [p0.x_km, p0.y_km], p1: [p1.x_km, p1.y_km] });
  await shot('pause', 'pause menu over the frozen world');

  await press('map');
  check('pause map opens', (await screen()) === 'map');
  await sleep(1500);
  await shot('map', 'pause map: built tiles, the player arrow, blips');
  await press('map_zoom_in'); await press('map_zoom_in'); await sleep(500);
  const mv = await ui(() => window.__preview.ui.map());
  check('map zooms', mv && mv.s > 420, mv);
  // a click (or tap) on the map sets a way mark
  const box = await page.locator('.map-canvas').boundingBox();
  const at = { x: box.x + box.width * 0.62, y: box.y + box.height * 0.4 };
  if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
  await sleep(400);
  check('map sets a way mark', !!(await ui(() => window.__preview.ui.waypoint())));
  if (!touch) { await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await sleep(300); }
  await shot('map_zoomed', 'pause map zoomed in, a way mark set');
  await press('map_zoom_out'); await press('map_zoom_out'); await press('map_zoom_out'); await press('map_zoom_out'); await sleep(500);
  await shot('map_wide', 'pause map zoomed out: the heartland, land not yet open hatched');

  if (!touch) { await page.keyboard.press('KeyE'); await sleep(300); } else await press('tab_journal');
  check('journal opens', (await screen()) === 'journal');
  await shot('journal', 'journal (Smriti): the mission, objectives, what was said, missions by chapter');

  await press('tab_settings');
  check('settings in the pause', (await screen()) === 'settings');
  // graphics quality: Auto -> Low -> Medium, then back to Low, applied at once
  await page.click('[data-ui="set_quality"] .arr[data-d="1"]'); await sleep(200);
  await page.click('[data-ui="set_quality"] .arr[data-d="1"]'); await sleep(300);
  const q1 = await ui(() => window.__preview.quality());
  check('quality Medium applies', q1.tier === 'medium' && !q1.auto, { tier: q1.tier, auto: q1.auto });
  await page.click('[data-ui="set_quality"] .arr[data-d="-1"]'); await sleep(300);
  const q2 = await ui(() => window.__preview.quality());
  check('quality Low applies', q2.tier === 'low', { tier: q2.tier });
  await shot('pause_settings', 'settings in the pause');

  await press('tab_save');
  check('save screen', (await screen()) === 'save');
  await shot('save', 'save screen: own saves and a slot for a new one');
  const slot = await ui(() => [...document.querySelectorAll('.sv-card.empty')][0]?.dataset.ui);
  await press(slot);
  await page.waitForFunction(() => window.__preview.ui.lastSave() && window.__preview.ui.lastSave().ok !== undefined, null, { timeout: 60000 });
  const saved = await ui(() => window.__preview.ui.lastSave());
  check('manual save written', saved.ok, saved);
  await sleep(400);
  await shot('saved', 'the save with its picture');

  await press('back');
  check('back to the pause menu', (await screen()) === 'pause');
  await press('quit_title');
  await page.waitForSelector('.ui-modal');
  await shot('quit_confirm', 'quit to title asks first');
  await press('modal_yes');
  await waitMode('title');
  check('quit to title', true);

  // ---- continue: everything back where it was saved
  if (touch) await page.tap('.ui-title'); else await page.keyboard.press('Space');
  await waitMode('menu');
  check('Continue offered after a save', !!(await page.$('[data-ui="continue"]')));
  await sleep(300); await shot('main_menu_continue', 'main menu with Continue');
  await press('continue');
  await page.waitForSelector('#loading.again', { state: 'visible', timeout: 30000 }).then(() => shot('loading_continue', 'loading a save, with a tip')).catch(() => {});
  await waitMode('play', 120000);
  await sleep(600);
  const back = await ui(() => ({ st: window.__preview.state(), g: window.__preview.game.state(), load: window.__preview.ui.lastLoad(), time: null }));
  const sp = saved.position;
  const d = Math.hypot((back.st.x_km - sp.x_km) * 1000, (back.st.y_km - sp.y_km) * 1000);
  check('continue puts the position back', d < 2.5, { saved: [sp.x_km, sp.y_km], now: [back.st.x_km, back.st.y_km], metres: Math.round(d * 100) / 100 });
  check('continue puts the mission back at its checkpoint', saved.checkpoint === 'set_target' && back.g.mission === 'stage' && back.g.stage === saved.checkpoint && back.load && back.load.mission && back.load.mission.id === saved.mission,
    { saved: saved.mission, checkpoint: saved.checkpoint, now: back.g.mission, stage: back.g.stage, load: back.load });
  const tod = await ui(() => window.__preview.ui.testTime());
  check('continue puts the time of day back', tod === saved.time, { saved: saved.time, now: tod });
  await frames(4);
  await shot('continued', 'play again after Continue');

  // the pause's Load tab lists the saves
  if (touch) await page.tap('.ui-pausebtn'); else await page.keyboard.press('KeyP');
  await waitMode('pause');
  await press('load');
  const nSaves = await ui(() => document.querySelectorAll('.sv-card:not(.empty)').length);
  check('load lists the saves (autosave and manual)', nSaves >= 2, nSaves);
  await shot('load', 'load screen with saves');
  await press('back'); await press('resume');
  await waitMode('play');

  // ---- credits from the title again
  if (touch) await page.tap('.ui-pausebtn'); else await page.keyboard.press('Escape');
  await waitMode('pause');
  await press('quit_title'); await press('modal_yes');
  await waitMode('title');
  if (touch) await page.tap('.ui-title'); else await page.keyboard.press('KeyX');
  await waitMode('menu');
  await press('credits');
  check('credits again from the menu', (await screen()) === 'credits');

  const errs = R.errors.filter((e) => !/fonts\.(googleapis|gstatic)/.test(e));
  check('no page errors', errs.length === 0, errs.slice(0, 8));
  R.seconds = Math.round((Date.now() - t0) / 1000);
  await ctx.close();
}

try {
  const only = process.env.SCREENS_ONLY;
  if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } });
  if (!only || only === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'] });
} catch (e) {
  failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e);
} finally {
  report.passed = !failed;
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  await browser.close(); server.close();
}
console.log(failed ? 'SCREENS: FAILED' : 'SCREENS: ALL PASSED');
process.exit(failed ? 1 : 0);
