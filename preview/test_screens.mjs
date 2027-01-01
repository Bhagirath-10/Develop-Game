// Automatic walk through the screens round the world (src/ui): title, the opening (skipped), main menu, chapters,
// settings, credits, load, new game, pause, the pause map, the journal, settings in the pause (language and quality
// applied at once), save, quit to title, continue (the position, mission and time of day put back), credits.
//   node preview/test_screens.mjs            (after: npm run build)
// Runs twice, side by side in one browser: a desktop window (1280 x 720, keyboard and mouse) and a phone held sideways
// (Pixel 7 landscape, touch).  Every screen is photographed to preview/out/screens/ (the phone's to
// preview/out/screens/phone/); the report is preview/out/screens/report.json.  Exits with 1 on a failed check, a page
// error or a request to any host but the local server (the phone app has no internet).  SCREENS_ONLY=desktop|phone
// runs one; SCREENS_SERIAL=1 runs them one after the other.
// Speed (software WebGL draws a frame in seconds): the page runs with ?draw=demand, so the world is drawn only for the
// pictures (shot() asks for two frames first), a save picture and a menu opened over the world; the menus, the
// camera and the mission logic run at full speed in between.
// Load times (the page's own marks, window.__preview.perf): the title comes up as soon as the start area is in, the
// rest streams in after it (report.json runs.<name>.load: ms to the title, to play, to everything loaded).  The
// performance readout (Settings > Show performance) is switched on and off in the pause settings.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('SCREENS_ONLY', ['desktop', 'phone'], true);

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
const T0 = Date.now();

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
  // the two papers of the Credits page come only with the store app (release.yml puts them beside the page); this page has
  // none, and then shows no buttons for them (ui/papers.js).  Every other missing file is an error.
  const storeOnly = (u) => ['/privacy.html', '/licences.txt'].includes(new URL(u).pathname);
  page.on('response', (r) => { if (r.status() >= 400 && !(r.status() === 404 && storeOnly(r.url()))) R.errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  // nothing may come from the internet (fonts included): the phone app serves the page from the APK and is offline
  const outside = [];
  const fontsLoaded = [];   // from the request log: the browser's own resource list stops at 250 entries (the page loads 400+)
  page.on('request', (r) => { const u = new URL(r.url()); if (/\.woff2$/.test(u.pathname)) fontsLoaded.push(u.pathname); if (/^(https?|wss?):$/.test(u.protocol) && u.hostname !== '127.0.0.1') outside.push(r.url()); });

  const t0 = Date.now();
  let n = 0;
  // the next k frames are drawn (?draw=demand); at once when nothing is to be drawn (a full menu over the frozen world)
  const draw = async (k = 2) => { await ui((x) => window.__preview.draw(x), k); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { timeout: 240000 }); };
  const shot = async (file, note) => {
    await draw(2);
    // the menus' fades and slides have ended (a picture is no longer taken in the middle of one; endless ones skipped)
    await ui(() => Promise.race([new Promise((ok) => setTimeout(ok, 3000)), Promise.all(document.getAnimations()
      .filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))]));
    const f = path.join(dir, `${String(++n).padStart(2, '0')}_${file}.png`);
    await page.screenshot({ path: f, timeout: 300000 });
    R.screenshots.push({ file: path.relative(HERE, f), note });
    console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${path.basename(f)}`);
  };
  const ui = (fn, arg) => page.evaluate(fn, arg);
  const mode = () => ui(() => window.__preview.ui.mode());
  const screen = () => ui(() => window.__preview.ui.screen());
  const frames = async (k) => { const f0 = await ui(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const waitMode = (m, timeout = process.env.CI ? 360000 : 120000) => page.waitForFunction((x) => window.__preview.ui.mode() === x, m, { timeout });
  // a press on a control: a tap on the phone, a click on the desktop
  const press = async (id) => { const sel = `[data-ui="${id}"]`; await page.waitForSelector(sel, { state: 'visible' }); if (touch) await page.tap(sel); else await page.click(sel); await sleep(250); };
  const hasText = (sel, re) => ui(([s, r]) => new RegExp(r).test((document.querySelector(s) || {}).textContent || ''), [sel, re.source]);

  // ---- boot: the loading screen with its tips, then the title
  // the desktop at the low tier; the phone with no ?q=: the page picks the phone tier itself, as in the Android app
  await page.goto(`http://127.0.0.1:${port}/?title=1${name === 'phone' ? '' : '&q=low'}&draw=demand`, { waitUntil: 'load' });
  await page.waitForSelector('#loading .ls-tip.on');
  await shot('loading', 'loading screen at start: wheel, bar and a rotating tip');
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const loadErr = await ui(() => window.__preview.errors.slice());
  check('page loaded without errors', loadErr.length === 0, loadErr);
  if (loadErr.length) { await ctx.close(); return; }
  check('title screen first (?title=1)', (await mode()) === 'title');
  // time to the title: it came before everything was loaded (the tiles round the start, people, grass streamed after it)
  const marks = await ui(() => ({ ...window.__preview.perf.marks }));
  R.load = { title_ms: marks.title ?? null, all_ms: marks.all ?? null, marks };
  check(`${name}: the title came up before the rest was loaded (title ${marks.title} ms, everything ${marks.all} ms)`,
    typeof marks.title === 'number' && typeof marks.all === 'number' && marks.title < marks.all, R.load);
  if (name === 'phone') {
    const q = await ui(() => window.__preview.quality());
    check('phone: the phone tier is picked by itself', q.tier === 'phone' && q.auto === true, { tier: q.tier, auto: q.auto, why: q.why });
    // about 1100 px across (not the screen's 2.6 pixels a CSS pixel), straight to the screen, 30 frames a second at most
    check('phone: drawing size about 1100 px across, 30 FPS cap', q.buffer[0] >= 900 && q.buffer[0] <= 1300 && q.cap === 30, { buffer: q.buffer, pixelRatio: q.pixelRatio, cap: q.cap });
    check('phone: no image chain (no post-processing passes)', !(await ui(() => !!window.__preview.three.look.composer)));
  }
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
  if (!touch) check('Back puts the focus on the entry that opened the panel', (await ui(() => window.__preview.ui.focused())) === 'chapters');

  await press('settings');
  check('settings open', (await screen()) === 'settings');
  await shot('settings', 'settings from the main menu');
  // language: English (the default) -> Hindi, applied at once to the menus and the mission HUD
  check('English is the default language', (await ui(() => window.__preview.ui.lang())) === 'en');
  await press('set_language'); await page.click('[data-ui="set_language"] .arr[data-d="1"]'); await sleep(300);
  const lang = await ui(() => ({ ui: window.__preview.ui.lang(), hud: window.__preview.game.state().lang, title: document.querySelector('.p-title').textContent, html: document.documentElement.lang }));
  check('language Hindi applies to menus and HUD', lang.ui === 'hi' && lang.hud === 'hi' && /[ऀ-ॿ]/.test(lang.title), lang);
  // Hindi is drawn in the page's own Devanagari font (site/fonts), not a system or internet one
  const deva = await page.waitForFunction(() => { const f = [...document.fonts].filter((x) => /Noto Sans Devanagari/.test(x.family));
    return f.some((x) => x.status === 'loaded') && document.fonts.check('16px "Noto Sans Devanagari"', 'हिन्दी') ? f.map((x) => x.status) : false; }, null, { timeout: 30000 })
    .then((h) => h.jsonValue()).catch(() => null);
  const fontFile = fontsLoaded.slice();
  check('Hindi uses the bundled Devanagari font (site/fonts)', !!deva && fontFile.some((u) => /\/fonts\/noto-sans-devanagari\.woff2$/.test(u)), { faces: deva, files: fontFile });
  await shot('settings_hindi', 'settings in Hindi');
  await page.click('[data-ui="set_language"] .arr[data-d="-1"]'); await sleep(200);
  check('back to English', (await ui(() => window.__preview.ui.lang())) === 'en');
  // subtitle size: a CSS variable the subtitles use
  await page.click('[data-ui="set_subtitle_size"] .arr[data-d="1"]'); await sleep(100);
  const sub = await ui(() => getComputedStyle(document.documentElement).getPropertyValue('--sub-size').trim());
  check('subtitle size applies', sub === '26px', sub);
  await page.click('[data-ui="set_subtitle_size"] .arr[data-d="-1"]'); await sleep(100);
  // sound: master, music on/off, music, effects and ambience; a change is heard at once and kept with the settings
  const soundRows = await ui(() => ['master_volume', 'music', 'music_volume', 'sfx_volume', 'ambience_volume'].filter((k) => !document.querySelector(`[data-ui="set_${k}"]`)));
  check('sound settings: master, music on/off, music, effects and ambience', soundRows.length === 0, { missing: soundRows });
  await page.locator('[data-ui="set_ambience_volume"] input').fill('40'); await sleep(100);
  if (touch) await page.tap('[data-ui="set_music"] .set-ctl'); else await page.click('[data-ui="set_music"] .set-ctl');
  await sleep(200);
  const snd = await ui(() => { let kept = null; try { kept = JSON.parse(localStorage.getItem('rathayuga.settings.v1')); } catch { /* none */ }
    const st = window.__preview.ui.settings(); return { set: { ambience_volume: st.ambience_volume, music: st.music }, kept: kept && { ambience_volume: kept.ambience_volume, music: kept.music }, audio: window.__preview.audio.state().volumes }; });
  check('sound settings apply and are kept (ambience 40 %, music off)', snd.set.ambience_volume === 40 && snd.set.music === false && snd.kept && snd.kept.ambience_volume === 40 && snd.kept.music === false
    && snd.audio.ambience === 40 && snd.audio.musicOn === false, snd);
  await page.locator('[data-ui="set_ambience_volume"] input').fill('80');
  if (touch) await page.tap('[data-ui="set_music"] .set-ctl'); else await page.click('[data-ui="set_music"] .set-ctl');
  await sleep(200);
  check('sound settings back (ambience 80 %, music on)', await ui(() => { const v = window.__preview.audio.state().volumes; return v.ambience === 80 && v.musicOn === true; }));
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
  await waitMode('play');
  await page.waitForFunction(() => window.__preview.game.state().mission === 'stage', null, { timeout: 60000 });
  const g0 = await ui(() => ({ ...window.__preview.game.state(), def: window.__preview.game._game ? window.__preview.game._game.runner.ctx.def.id : null }));
  check('new game starts ch01_school_of_arms', g0.mission === 'stage' && (!g0.def || g0.def === 'ch01_school_of_arms'), { mission: g0.mission, stage: g0.stage, def: g0.def });
  await page.waitForFunction(() => window.__preview.ui.saves().some((s) => s.kind === 'auto'), null, { timeout: 60000 }).catch(() => {});          // (its picture takes a slow machine some seconds)
  const autos = await ui(() => window.__preview.ui.saves().filter((s) => s.kind === 'auto'));
  check('autosave at the start of the mission', autos.length >= 1, autos.map((s) => s.header.mission));
  await frames(4);
  if (touch) {
    // the mission's first cutscene: on the phone no keyboard keys in the subtitle, no RUN button over it
    const cs = await ui(() => ({ cine: document.getElementById('game-ui').classList.contains('cine'), hint: document.querySelector('#game-ui .g-sub small')?.textContent ?? null,
      run: getComputedStyle(document.getElementById('run')).visibility }));
    if (cs.cine) check('phone cutscene: tap hint, no RUN button over the subtitle', cs.hint !== null && !/Enter|Space/.test(cs.hint) && cs.run === 'hidden', cs);
  }
  await shot('play', 'in play after the opening (the mission has begun)');

  // on to a later checkpoint of the mission (the runner's own stage change), so the save below is taken there
  const jumped = await ui(() => { try { const g = window.__preview.game._game; g.endCine(true); g.runner.dialogue.stopAll(); g.runner.enterStage('set_target'); return g.runner.ctx.stageId; } catch (e) { return 'error: ' + e.message; } });
  check('mission moved on to the set_target checkpoint', jumped === 'set_target', jumped);
  await page.waitForFunction(() => window.__preview.ui.saves().some((s) => s.kind === 'auto' && s.mission && s.mission.checkpoint_stage === 'set_target'), null, { timeout: 60000 })
    .then(() => check('autosave at the checkpoint', true)).catch(() => check('autosave at the checkpoint', false));
  await frames(3);
  if (name === 'phone') {
    // the budget of the phone tier in the play view at the school of arms (the follow camera behind the hero, the
    // people of the start round him): two frames drawn one after the other (one of them draws the sun's shadow map)
    const fr = [];
    for (let k = 0; k < 2; k++) { await draw(1); fr.push(await ui(() => { const q = window.__preview.quality(); return { calls: q.calls, triangles: q.triangles, view: window.__preview.state().view }; })); }
    const avg = (f) => fr.reduce((a, x) => a + x[f], 0) / fr.length;
    R.phoneBudget = fr;
    check('phone budget: at most 200 draw calls a frame (two frames on average; each under 230)', avg('calls') <= 200 && fr.every((x) => x.calls <= 230), fr);
    // the triangles only with the phone pack's models (SITE_DIR of mobile_pack.mjs): the desktop page's people have 200k each
    const pack = await ui(() => fetch('assets/manifest.json').then((r) => r.json()).then((m) => !!m.phone_pack));
    if (pack) check('phone budget: at most 600k triangles a frame with the phone pack (two frames on average; each under 700k)', avg('triangles') <= 600000 && fr.every((x) => x.triangles <= 700000), fr);
  }
  // ---- pause
  if (touch) {
    // with a thumb held on the walk stick (left half of the 3D view), a tap of the other thumb on the pause button
    // pauses at once (the browser makes no click for that second touch: src/ui/tap.js answers it)
    const cdp = await ctx.newCDPSession(page);
    const pb = await ui(() => { const r = document.querySelector('.ui-pausebtn').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    const vp = page.viewportSize(); const stick = { x: vp.width * 0.18, y: vp.height * 0.7, id: 0 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...stick, y: stick.y - 30 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...stick, y: stick.y - 30 }, { x: pb.x, y: pb.y, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: pb.x, y: pb.y, id: 1 }] });     // the second finger lifts
    await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 15000 })
      .then(() => check('phone: the pause button answers a tap while the other thumb walks', true))
      .catch(async () => check('phone: the pause button answers a tap while the other thumb walks', false, { mode: await mode() }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    if ((await mode()) !== 'pause') await page.tap('.ui-pausebtn');
  } else await page.keyboard.press('Escape');
  await waitMode('pause');
  const p0 = await ui(() => window.__preview.state());
  await sleep(1200);
  const p1 = await ui(() => window.__preview.state());
  check('world frozen while paused', Math.hypot(p0.x_km - p1.x_km, p0.y_km - p1.y_km) < 1e-6, { p0: [p0.x_km, p0.y_km], p1: [p1.x_km, p1.y_km] });
  const aP = await ui(() => window.__preview.audio.state());
  check('sound: the world is muffled under the pause menu', aP.context === 'running' && aP.muffled === true, { context: aP.context, muffled: aP.muffled });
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

  if (!touch) { await page.keyboard.press('KeyE'); await sleep(300); } else { await press('map_more'); await press('tab_journal'); }
  check('journal opens', (await screen()) === 'journal');
  await shot('journal', 'journal (Smriti): the mission, objectives, what was said, missions by chapter');

  await press('tab_settings');
  check('settings in the pause', (await screen()) === 'settings');
  // graphics (doc 18 MO3): Auto -> High -> Balanced -> Battery (30 fps) -> Auto, applied at once. On the desktop (?q=low):
  // the high and medium tiers, the low tier with the battery overlay, and the low tier of the URL again; on the phone:
  // the phone tier's step 0 and step 1, the battery overlay, and the automatic choice again
  const qNext = async () => { await page.click('[data-ui="set_quality"] .arr[data-d="1"]'); await sleep(300); return ui(() => window.__preview.quality()); };
  const q0 = await qNext();
  check('quality High applies', q0.mode === 'high' && !q0.auto && (name === 'phone' ? q0.tier === 'phone' && q0.step === 0 && !(await ui(() => !!window.__preview.three.look.composer)) : q0.tier === 'high'), { tier: q0.tier, step: q0.step, mode: q0.mode });
  const q1 = await qNext();
  check('quality Balanced applies', q1.mode === 'balanced' && (name === 'phone' ? q1.tier === 'phone' && q1.step === 2 : q1.tier === 'medium'), { tier: q1.tier, step: q1.step, mode: q1.mode });
  const q2 = await qNext();
  check('quality Battery (30 fps) applies', q2.mode === 'battery' && q2.battery && q2.cap === 30 && q2.tier === (name === 'phone' ? 'phone' : 'low'), { tier: q2.tier, battery: q2.battery, cap: q2.cap });
  const q3 = await qNext();
  check(name === 'phone' ? 'quality Auto goes back to the phone tier' : 'quality Auto goes back to the tier of the URL', q3.mode === 'auto' && !q3.battery && (name === 'phone' ? q3.tier === 'phone' && q3.auto : q3.tier === 'low'), { tier: q3.tier, auto: q3.auto, battery: q3.battery });
  await shot('pause_settings', 'settings in the pause');

  // the performance readout: Show performance on (the numbers in a corner), then off again
  const perfToggle = async () => { const sel = '[data-ui="set_show_perf"] .set-ctl'; await page.locator(sel).scrollIntoViewIfNeeded(); if (touch) await page.tap(sel); else await page.click(sel); await sleep(700); };
  const perfBox = () => ui(() => { const b = document.querySelector('.perf-box'); return b ? { shown: getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().width > 0, text: b.textContent } : { shown: false, text: '' }; });
  await perfToggle();
  const pf = await perfBox();
  check('Show performance: the readout shows FPS, tier, draws, GPU and load times', pf.shown && (await ui(() => window.__preview.ui.settings().show_perf)) === true &&
    ['FPS', 'frame', 'tier', 'draws', 'triangles', 'GPU', 'memory', 'load: title'].every((w) => pf.text.includes(w)), pf);
  if (name === 'phone') check('phone: the readout names the phone tier', /tier phone/.test(pf.text), pf.text.split('\n')[3]);
  await shot('perf', 'Show performance on: FPS, frame time, tier, drawing size, draws, GPU, memory, load times');
  await perfToggle();
  const pf2 = await perfBox();
  check('Show performance off hides the readout', !pf2.shown && (await ui(() => window.__preview.ui.settings().show_perf)) === false, { shown: pf2.shown });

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
  await waitMode('play');          // (two pages side by side on GitHub's machine: 21 s once, over 120 s once)
  await sleep(600);
  const back = await ui(() => ({ st: window.__preview.state(), g: window.__preview.game.state(), load: window.__preview.ui.lastLoad(), time: null }));
  const sp = saved.position;
  const d = Math.hypot((back.st.x_km - sp.x_km) * 1000, (back.st.y_km - sp.y_km) * 1000);
  check('continue puts the position back', d < 2.5, { saved: [sp.x_km, sp.y_km], now: [back.st.x_km, back.st.y_km], metres: Math.round(d * 100) / 100 });
  check('continue puts the mission back at its checkpoint', saved.checkpoint === 'set_target' && back.g.mission === 'stage' && back.g.stage === saved.checkpoint && back.load && back.load.mission && back.load.mission.id === saved.mission,
    { saved: saved.mission, checkpoint: saved.checkpoint, now: back.g.mission, stage: back.g.stage, load: back.load });
  const tod = await ui(() => window.__preview.ui.testTime());
  check('continue puts the time of day back', tod === saved.time, { saved: saved.time, now: tod });
  const card = () => ui(() => document.querySelector('#game-ui .g-card').classList.contains('on'));
  check('continue shows no mission start card (the mission was already started)', !(await card()));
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
  await frames(2);
  check('sound: not muffled after resuming', (await ui(() => window.__preview.audio.state().muffled)) === false);

  // ---- credits from the title again
  if (touch) await page.tap('.ui-pausebtn'); else await page.keyboard.press('Escape');
  await waitMode('pause');
  await press('quit_title'); await press('modal_yes');
  await waitMode('title');
  if (touch) await page.tap('.ui-title'); else await page.keyboard.press('KeyX');
  await waitMode('menu');
  await press('credits');
  check('credits again from the menu', (await screen()) === 'credits');
  await press('back');

  // ---- continue a second time: the same checkpoint again, and still no mission start card
  await press('continue');
  await waitMode('play');
  await sleep(600);
  const back2 = await ui(() => ({ g: window.__preview.game.state(), card: document.querySelector('#game-ui .g-card').classList.contains('on') }));
  check('second continue puts the mission back at its checkpoint', back2.g.mission === 'stage' && back2.g.stage === saved.checkpoint, { stage: back2.g.stage, checkpoint: saved.checkpoint });
  check('second continue shows no mission start card', !back2.card);
  if (touch) {
    const key = await ui(() => document.querySelector('#game-ui .g-prompt.on kbd')?.textContent ?? null);
    if (key !== null) check('phone: the action prompt shows a tap sign, not a keyboard key', !/^[A-Z]$/.test(key), key);
  }
  await frames(4);
  await shot('continued_again', 'play after a second Continue: no mission start card');

  // time to play (through the menus and the opening, skipped) as the page counted it
  Object.assign(R.load, { play_ms: (await ui(() => window.__preview.perf.marks.play)) ?? null, long_tasks: await ui(() => ({ ...window.__preview.perf.long })) });
  console.log(`  [${name}] load: title ${R.load.title_ms} ms, play ${R.load.play_ms} ms, everything ${R.load.all_ms} ms`);
  check('no page errors', R.errors.length === 0, R.errors.slice(0, 8));
  check('no request outside the page (fonts included)', outside.length === 0, outside.slice(0, 8));
  R.seconds = Math.round((Date.now() - t0) / 1000);
  await ctx.close();
}

try {
  const only = process.env.SCREENS_ONLY;
  const runs = [];
  if (!only || only === 'desktop') runs.push(() => run('desktop', { viewport: { width: 1280, height: 720 } }));
  if (!only || only === 'phone') runs.push(() => run('phone', { ...playwright.devices['Pixel 7 landscape'] }));
  // the two runs have their own browser context (own storage: saves and settings), so they can run side by side
  if (process.env.SCREENS_SERIAL === '1') for (const r of runs) await r();
  else {
    const out = await Promise.allSettled(runs.map((r) => r()));
    for (const o of out) if (o.status === 'rejected') throw o.reason;
  }
} catch (e) {
  failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e);
} finally {
  report.passed = !failed;
  report.seconds = Math.round((Date.now() - T0) / 1000);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  await browser.close(); server.close();
}
console.log(`${failed ? 'SCREENS: FAILED' : 'SCREENS: ALL PASSED'} (${report.seconds} s)`);
process.exit(failed ? 1 : 0);
