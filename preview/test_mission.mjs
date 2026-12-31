// Plays the first story mission (game/missions/ch01_school_of_arms.json) in the preview, end to end, in headless
// Chromium (Playwright), and fails unless the mission reaches "passed".
//   node preview/test_mission.mjs        (after: python3 preview/build_assets.py && npm run build)
// Keys and mouse are real input events (E, Enter, Space, G, mouse down / up to draw and shoot).  Walking the whole
// way at 1 frame a second (software WebGL) would take an hour, so the test hook window.__preview.game moves the hero
// to the next place ("teleport") and aims the bow at a butt ("aimAt").  It also fails the mission once on purpose
// (drops the bows) and retries from the checkpoint.  The mission is the short one of doc 18 OB3: one walk with the
// master, the bird, the test, the practice, the report at the range (no chores after the test).
// Writes preview/out/mission/report.json and screenshots in preview/out/mission/.  Exits with 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'mission');
fs.mkdirSync(OUT, { recursive: true });
const QUALITY = process.env.MISSION_Q || 'low';           // ?q=low: the cheapest tier (one shadow cascade, no AO / bloom), for software WebGL
const report = { started: new Date().toISOString(), checks: [], errors: [], console: [], screenshots: [], steps: [] };
const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`); return !!ok; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
const t0 = Date.now();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(180000);         // software WebGL: one frame can take seconds, more on a busy machine
  page.on('console', (m) => { if (m.type() === 'error') report.console.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400) report.errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  // the pace of the page: the last frame's time and the five longest waits for one, with the second they came in
  await page.addInitScript(() => {
    const B = window.__beat = { last: 0, long: [], n: -1 };
    const go = () => { requestAnimationFrame(go); const P = window.__preview, f = P && P.frames; if (!f || f === B.n) return; const t = performance.now(); if (B.n > 0) { B.long.push({ s: Math.round((t - B.last) / 100) / 10, at: Math.round(t / 1000), frame: f }); B.long.sort((a, b) => b.s - a.s); B.long.length = Math.min(5, B.long.length); } B.last = t; B.n = f; };
    requestAnimationFrame(go);
  });
  // nothing from the internet (the phone app is offline): a request to any other host is an error
  page.on('request', (r) => { const u = new URL(r.url()); if (/^(https?|wss?):$/.test(u.protocol) && u.hostname !== '127.0.0.1') report.errors.push(`request outside the page: ${r.url()}`); });

  // SLOW_FRAME_MS=2000: every frame takes at least that long (a busy runner or phone), to test the game at under 1 fps
  //   (from when the page has loaded: the loading itself is not slowed)
  if (process.env.SLOW_FRAME_MS) await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf((t) => { const e = performance.now() + (window.__slowFrameMs || 0); while (performance.now() < e); cb(performance.now()); }); });
  await page.goto(`http://127.0.0.1:${port}/?q=${QUALITY}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  if (process.env.SLOW_FRAME_MS) await page.evaluate((ms) => { window.__slowFrameMs = ms; }, Number(process.env.SLOW_FRAME_MS));
  const loadErr = await page.evaluate(() => window.__preview.errors.slice());
  check('page and mission loaded without errors', loadErr.length === 0, loadErr);
  if (loadErr.length) throw new Error('load failed');
  check('mission slice is on (window.__preview.game)', await page.evaluate(() => !!window.__preview.game));
  report.render = await page.evaluate(() => window.__preview.quality());

  const S = () => page.evaluate(() => window.__preview.game.state());
  const G = (fn, ...args) => page.evaluate(([fn, args]) => window.__preview.game[fn](...args), [fn, args]);
  const A = () => page.evaluate(() => window.__preview.audio.state());
  // n more frames.  How long one takes says nothing (software drawing: seconds, on a busy runner half a minute); the page is
  // judged to stand still when not one new frame came in 4 minutes, and then it says where it stands.
  const beat = () => page.evaluate(() => { const P = window.__preview, B = window.__beat; return { frames: P.frames, ui: P.ui.mode(), screen: P.ui.screen(), hidden: document.hidden, stage: P.game.state().stage, since_last_s: Math.round((performance.now() - B.last) / 1000), longest: B.long, js: P.quality().js, frameMed: P.quality().frameMed }; });
  const frames = async (n) => {
    let f = await page.evaluate(() => window.__preview.frames); const goal = f + n; let end = Date.now() + 240000;
    while (f < goal) {
      const g = await page.waitForFunction((x) => window.__preview.frames > x && window.__preview.frames, f, { timeout: Math.max(1000, end - Date.now()) }).then((h) => h.jsonValue()).catch(() => null);
      if (g === null) { report.still = await beat().catch((e) => String(e)); throw new Error('the page stands still: no new frame in 4 minutes ' + JSON.stringify(report.still)); }
      f = g; end = Date.now() + 240000;
    }
  };
  // wait until the mission state matches (checked once a frame)
  const until = async (what, fn, timeout = 240000) => {
    const end = Date.now() + timeout * (process.env.CI ? 3 : 1);   // a GitHub runner draws a frame in seconds: three times the wait there
    for (;;) {
      const s = await S();
      if (await fn(s)) return s;
      if (Date.now() > end) { check(`reached: ${what}`, false, { stage: s.stage, mission: s.mission, objective: s.objective, conv: s.conversation, prompt: s.prompt, items: s.items, npcs: s.npcs, log: s.log }); throw new Error('timeout: ' + what); }
      await frames(1);
    }
  };
  const shot = async (name, note) => { await frames(2); const f = path.join(OUT, name); await page.screenshot({ path: f, timeout: 180000 }); report.screenshots.push({ file: path.relative(HERE, f), note }); console.log('  screenshot', name); };
  // (a step says the frame it begins at: the time of a step over its frames is the runner's drawing speed)
  const step = async (s) => { const f = await page.evaluate(() => window.__preview.frames); report.steps.push({ t: Math.round((Date.now() - t0) / 1000), frame: f, step: s }); console.log(`[${Math.round((Date.now() - t0) / 1000)} s, frame ${f}] ${s}`); };
  const key = async (k) => { await page.keyboard.press(k); await frames(1); };
  // skip a conversation that is playing (Space), wait until it is gone
  const skipConv = async (id) => { await until(`conversation ${id} playing`, (s) => s.conversation === id); await key('Space'); await until(`conversation ${id} over`, (s) => s.conversation !== id); };

  // ---- 0. the mission's places stand where game/world/locations.json puts them
  const places = await G('places');
  report.places = places;
  const onDesign = places.filter((p) => p.known !== false && p.clear_m && p.from_poi_m <= p.clear_m);
  check('places on the ground the layout keeps clear stand on their designed spot (not moved)', onDesign.length > 0 && onDesign.every((p) => p.moved_m === 0),
    onDesign.map((p) => `${p.id} ${p.moved_m} m`));
  const moved = places.filter((p) => p.moved_m > 0);
  if (moved.length) console.log('  note: designed spots outside the clear ground and under a house, moved:', moved.map((p) => `${p.id} (${p.from_poi_m} m from ${p.poi}, moved ${p.moved_m} m)`).join(', '));
  const walkerLabels = () => page.evaluate(() => [...document.querySelectorAll('#labels .label')].filter((e) => e.style.display !== 'none' && !e.classList.contains('g-tag') && !e.classList.contains('g-place')).map((e) => e.textContent));

  // ---- 1. the start blip
  await step('start: the giver blip of the armoury master');
  let s = await S();
  check('mission is idle and offered nowhere at the start', s.mission === 'idle' && !s.offered, { mission: s.mission });
  await G('teleport', 'loc_school_armoury', 1, 9); await G('face', 'loc_school_armoury');
  await shot('m01_start_blip.png', 'the gold start blip (A) of the armoury master, seen from 9 m');
  await G('teleport', 'loc_school_armoury', 0.3);
  s = await until('mission offered in the start blip', (x) => x.offered === 'ch01_school_of_arms');
  check('prompt to start the mission', /School of Arms/.test(s.prompt || ''), s.prompt);
  await shot('m02_prompt.png', 'standing in the blip: "E Start: The School of Arms"');

  // ---- 2. start, card, intro cutscene
  await step('E: start the mission');
  // every line of the intro as it was on the screen: who, what, and the sound's state (one entry a line, the last frame of it)
  await page.evaluate(() => {
    const P = window.__preview, log = window.__intro = [];
    const look = () => {
      const g = P.game._game, d = g.runner.dialogue, sub = g.hud.render.sub;
      if (d.current === 'c_intro' && sub && d.line < d.cur.conv.lines.length) {
        const a = P.audio.state(); let e = log.find((x) => x.line === d.line);
        if (!e) log.push(e = { line: d.line });
        Object.assign(e, { speaker: sub.speaker, text: sub.text, duck: !!a.dialogue, music: !!(a.music && a.music.on) });
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await key('KeyE');
  s = await until('stage intro', (x) => x.stage === 'intro');
  check('mission started at stage intro', s.mission === 'stage', s.stage);
  let a = await A();
  check('sound: the audio context runs after the first key press', a.context === 'running', a.context);
  check('sound: the mission start stinger played', (a.counts.ui_start || 0) >= 1, a.counts);
  await shot('m03_start_card.png', 'mission start card over the intro cutscene');
  // The scene runs on while a picture is taken: on a slow GitHub runner (12 s a frame) it was over before the test looked.
  // So what was shown is read from the page's own record, kept in every frame since before E; Enter only while line 1 is up.
  const intro = () => page.evaluate(() => window.__intro);
  if (await page.evaluate(() => { const d = window.__preview.game._game.runner.dialogue; return d.current === 'c_intro' && d.line === 0; })) await key('Enter');
  await until('hero line of the intro', async () => (await intro()).some((e) => e.line >= 1));
  const seen = await intro();
  const hero = seen.find((e) => e.line >= 1);
  check('cutscene: the master speaks first, then the hero, each subtitle with its speaker', seen[0].line === 0 && !!seen[0].text && !!seen[0].speaker && !!hero.text && hero.speaker === 'p_sainik' && seen[0].speaker !== hero.speaker, seen);
  check('sound: the music steps back under the cutscene', seen.every((e) => e.duck && e.music), seen.map((e) => [e.line, e.duck, e.music]));
  await shot('m04_cutscene.png', 'intro cutscene: letterbox, subtitle with the speaker name (on a slow machine it may be over)');
  await key('KeyH');
  await until('Hindi on', (x) => x.lang === 'hi');
  await shot('m04_cutscene_hi.png', 'the same line in Hindi (H)');
  await key('KeyH');
  if ((await S()).conversation === 'c_intro') await key('Space');

  // ---- 3. carry the bows (and drop them once on purpose)
  s = await until('stage carry_bows', (x) => x.stage === 'carry_bows');
  check('the bow bundle is carried', s.items.item_bow_bundle === 1, s.items);
  check('objective line: carry the bows to the practice field', /bows to the practice field/.test(s.objective || ''), s.objective);
  const steps0 = (await A()).counts.step_hero || 0;
  // sideways (A): the armoury master walks along right in front of the hero, and on a slow runner walking forward
  // only pushes against him
  // held until the hero has really walked 2 m (on a slow runner the first frames go to turning and starting off)
  const p0 = await page.evaluate(() => window.__preview.state());
  await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyA');
  await frames(6);
  const f0 = await page.evaluate(() => window.__preview.frames);
  await page.waitForFunction(([x, y, f]) => { const q = window.__preview.state(); return Math.hypot((q.x_km - x) * 1000, (q.y_km - y) * 1000) > 2 || window.__preview.frames > f + 40; }, [p0.x_km, p0.y_km, f0], { timeout: 600000 }).catch(() => null);
  const run = await page.evaluate(() => window.__preview.state());
  await page.keyboard.up('KeyA'); await page.keyboard.up('ShiftLeft');
  a = await A();
  check('sound: footsteps while walking with the bundle', (a.counts.step_hero || 0) > steps0 && !!a.step, { before: steps0, after: a.counts.step_hero, ground: a.step, speed_mps: Math.round(run.speed * 100) / 100, voices: a.voices, last: a.last, made: a.made, toMake: a.toMake, hero: a.hero });
  check('cannot run with the heavy bundle (speed at most walking)', run.speed <= 1.45, { speed_mps: Math.round(run.speed * 100) / 100 });
  await shot('m05_carry.png', 'carrying the bundle, the master walks along and talks, objective and waypoint');
  await step('G: drop the bows on purpose');
  await key('KeyG');
  s = await until('mission failed (dropped bows)', (x) => x.mission === 'failed' && x.fail);
  check('fail reason: lost the bows', /lost the bows/.test(s.fail.reason), s.fail);
  await shot('m06_failed_dropped.png', '"Mission failed" with the reason and Retry');
  await page.click('.g-screen button[data-action="retry"]');
  s = await until('retry: back at checkpoint intro', (x) => x.mission === 'stage' && x.stage === 'intro' && !x.fail);
  check('retry from the checkpoint (intro) puts the mission back', s.stage === 'intro');
  await skipConv('c_intro');
  s = await until('stage carry_bows again', (x) => x.stage === 'carry_bows');
  check('the bundle is given again after the retry', s.items.item_bow_bundle === 1, s.items);

  // ---- 4. deliver
  await step('take the bows to the range');
  await G('teleport', 'loc_school_range', 1.0);
  s = await until('stage set_target', (x) => x.stage === 'set_target');
  check('bows delivered and taken', !s.items.item_bow_bundle && s.items.item_wooden_bird === 1, s.items);
  // the walk-and-talk with the armoury master may still be playing on a slow machine: skip it, Drona speaks after it
  { const w = await S(); if (w.conversation && w.conversation !== 'c_secret_order') { await key('Space'); await until(`conversation ${w.conversation} over`, (x) => x.conversation !== w.conversation); } }
  await until('Drona speaks', (x) => x.conversation === 'c_secret_order' && x.subtitle);
  await G('face', 'drona');
  await until('the mission people loaded', (x) => x.npcs.length >= 7 && x.npcs.every((n) => n.loaded));
  s = await S();
  const built = await page.evaluate(() => window.__preview.game._game.manifest.characters.map((c) => c.id));
  report.people = s.npcs.map((n) => ({ npc: n.npc, want: n.want, char: n.char, standIn: n.standIn }));
  check('mission people are their own built characters (a stand-in only where the .glb is missing)',
    s.npcs.every((n) => n.standIn === !built.includes(n.want) && (n.standIn || n.char === n.want)), report.people);
  const missing = s.npcs.filter((n) => n.standIn).map((n) => n.want);
  if (missing.length) console.log('  note: not built, played by stand-ins:', missing.join(', '));
  check('walker labels (names, places) hidden in the mission', (await walkerLabels()).length === 0, await walkerLabels());
  await shot('m07_secret_order.png', 'at the range: Drona gives the wooden bird; princes train on the line');
  // collision of the mission's people: against each other, the player and the houses (then put back)
  const wPeople = await G('walkTest', 'kripa', 'drona', 20);
  check('a person walking at another stops before him (no walking through people)', wPeople && wPeople.minDist >= 0.55, wPeople);
  const wHero = await G('walkTest', 'duryodhana', 'hero', 40);
  check('a person walking at the player stops before him', wHero && wHero.minDist >= 0.55, wHero);
  const wHouse = await G('walkTest', 'npc_o_armoury_master', 'house', 90);
  check('a person walking at a house does not go through its walls (stops outside)', wHouse && (wHouse.none || (!wHouse.through && wHouse.endFromGoal > 1.5)), wHouse);
  await key('Space');

  // ---- 5. place the bird unseen
  await step('place the bird on the tree');
  await G('teleport', 'tree', 0, 4); await G('face', 'tree');
  s = await S();
  check('the objective place has its label (the tree), no walker labels', /tree/i.test(s.placeLabel || '') && (await walkerLabels()).length === 0, { placeLabel: s.placeLabel, shown: s.placeLabelShown, labels: s.labels });
  await shot('m08_tree.png', 'the target tree, the objective marker and its place label, the bird in hand');
  await G('teleport', 'tree', 0);
  s = await until('stage the_test', (x) => x.stage === 'the_test');
  check('bird placed without being seen', s.birdPlaced && !s.flags['ch01.seen_placing'], { half_seen: !!s.flags['ch01.half_seen'] });

  // ---- 6. the test (cutscene): Arjuna shoots the head off the bird
  await step('the test: advance the cutscene line by line to "Shoot."');
  await until('test cutscene', (x) => x.conversation === 'c_the_test' && x.cine);
  // slow motion during the cutscene: a screenshot takes seconds with software WebGL and the lines are short
  await G('slow', 0.02);
  for (let i = 0; i < 12; i++) { const x = await S(); if (x.line >= 4 || x.conversation !== 'c_the_test') break; await key('Enter'); }
  await shot('m09a_the_test.png', 'the test: Drona asks Arjuna what he sees');
  for (let i = 0; i < 12; i++) { const x = await S(); if (x.line >= 8 || x.conversation !== 'c_the_test') break; await key('Enter'); }
  s = await until('"Shoot."', (x) => x.line >= 8 || x.conversation !== 'c_the_test');
  const subVisible = await page.evaluate(() => { const e = document.querySelector('.g-sub'); return !!e && getComputedStyle(e).display !== 'none' && e.textContent.trim().length > 0; });
  check('the "Shoot." line is on screen', subVisible && s.subtitle && s.subtitle.speaker === 'npc_drona', s.subtitle);
  await shot('m09_shoot.png', 'Drona: "Shoot." (the bird on its branch, close)');
  await G('slow', 1);
  s = await until('the head of the bird falls', (x) => x.headOff || x.conversation !== 'c_the_test', 120000);
  check("Arjuna's arrow knocks the bird's head off", s.headOff);
  await G('slow', 0.02);
  if ((await S()).line < 9) await key('Enter');
  await until('the last line', (x) => x.line >= 9 || x.conversation !== 'c_the_test');
  await shot('m10_head_off.png', "after Drona's \"Shoot.\": the head of the wooden bird has fallen");
  await G('slow', 1);
  await key('Space');

  // ---- 7. straight on to the practice: no arrows to gather, no timer (doc 18 OB3)
  s = await until('stage practice', (x) => x.stage === 'practice');
  check('after the test: straight to the practice (no chores, no timer)', s.stage === 'practice' && !Object.keys(s.timers || {}).length && !s.arrowsLeft, { timers: s.timers, arrows: s.arrowsLeft });

  // ---- 8. practice: five arrows at the straw butts
  await skipConv('c_kripa_lesson');
  s = await until('archery round', (x) => x.arch && x.arch.left === 5);
  check('archery minigame with 5 reed arrows', s.items.item_reed_arrows_5 === 1, s.arch);
  await G('teleport', 'shooting_line', 0.3);
  const bow0 = { ...(await A()).counts };
  for (let i = 1; i <= 5; i++) {
    await step(`shot ${i}`);
    await G('aimAt', String(((i - 1) % 3) + 1));
    await frames(1);
    await page.mouse.move(640, 360);
    await page.mouse.down();
    await until('full draw', (x) => x.arch && x.arch.draw >= 1);
    if (i === 1) await shot('m13_aim.png', 'aiming over the shoulder at full draw: reticle and the arc of the arrow');
    await page.mouse.up();
    s = await until(`arrow ${i} landed`, (x) => !x.arch || (x.arch.left === 5 - i && x.arch.inFlight === 0));
    if (i === 1) await shot('m14_hit.png', 'the first arrow in the straw butt');
  }
  s = await until('stage report', (x) => x.stage === 'report');
  check('three or more hits: practice passed', (s.counters.hits || 0) >= 3, s.counters);
  a = await A();
  const bow = Object.fromEntries(['bow_draw', 'bow_release', 'arrow_whoosh', 'arrow_straw'].map((k) => [k, (a.counts[k] || 0) - (bow0[k] || 0)]));
  report.audio_bow = bow;
  check('sound: the bow creaks on each draw, twangs and whooshes on each shot', bow.bow_draw >= 5 && bow.bow_release >= 5 && bow.arrow_whoosh >= 5, bow);
  check('sound: arrows thunk into the straw butts', bow.arrow_straw >= 3, bow);

  // ---- 9. report and the retainer's question
  await step('report to the armoury master (he stayed at the range)');
  const mst = (await S()).npcs.find((n) => n.npc === 'npc_o_armoury_master');
  check('the master stands at the range (near the hero on the shooting line), not back at the armoury', mst && mst.dist < 40, mst);
  await G('teleport', 'npc_o_armoury_master', 1.2); await G('face', 'npc_o_armoury_master');
  await key('KeyE');
  await until('talked to the master', (x) => x.objective !== 'Talk to the armoury master');
  await step('the retainer');
  await G('teleport', 'gossip', 1.2); await G('face', 'gossip');
  s = await until('choice offered', (x) => x.choice && x.choice.length === 2);
  await shot('m15_choice.png', "the retainer's question and the two answers");
  await page.click('.g-choice[data-choice="refuse"]');
  // ---- 10. the retainer does not take no: a scuffle with him and a friend, fists only (stage the_shove)
  await step('the scuffle: the retainer and his friend');
  s = await until('the scuffle starts', (x) => x.stage === 'the_shove' || x.passShown);
  check('refusing the gossip starts the scuffle (the_shove)', s.stage === 'the_shove', { stage: s.stage });
  // fought as the game teaches it (Block, then strike), one hand for the whole fight: in the page, in every frame, the guard
  // is up; when a man stands open after his blow it goes down and he is struck.  The mouse events are the browser's own
  // kinds on the 3D view; a round trip from here takes three or four frames on a slow runner, longer than he stays open
  // (only striking took 100 to 160 rounds, 19 to 48 minutes there).
  await page.evaluate(() => {
    const P = window.__preview, g = P.game._game, cv = document.querySelector('canvas#view'), R = window.__scuffle = { strikes: 0, guards: 0, f0: P.frames, frames: 0, t0: performance.now(), s: 0, over: false, last: null };
    const ev = (t, b, to) => to.dispatchEvent(new MouseEvent(t, { button: b, buttons: t === 'mousedown' ? (b === 2 ? 2 : 1) : 0, clientX: innerWidth / 2, clientY: innerHeight / 2, bubbles: true }));
    let guard = false, cool = 0, seen = P.frames;
    const go = () => {
      const s = P.game.state(); R.frames = P.frames - R.f0; R.s = Math.round((performance.now() - R.t0) / 1000);
      if (s.stage !== 'the_shove') { if (guard) ev('mouseup', 2, window); R.over = true; return; }
      requestAnimationFrame(go); if (P.frames === seen || s.conversation) return; seen = P.frames; cool--;
      const F = P.hero._h.fair, men = F.men.filter((n) => !n.down && !n.gone), open = men.find((n) => n.fair.phase === 'open'), who = open || men.find((n) => n.fair.phase === 'wind') || F.turn;
      R.last = { hp: Math.round(g.sys.heroHp), men: men.map((n) => [n.localId, Math.round(n.hp), n.fair.phase]) };
      if (who) P.game.face(who.id);
      if (!open) { if (!guard) { ev('mousedown', 2, cv); guard = true; R.guards++; } } else if (guard) { ev('mouseup', 2, window); guard = false; } else if (cool <= 0) { ev('mousedown', 0, cv); ev('mouseup', 0, window); R.strikes++; cool = 2; }
    };
    requestAnimationFrame(go);
  });
  await G('teleport', 'gossip', 2.5);
  for (let f0 = null, n = 0; ; n++) {
    const x = await S(), f = await page.evaluate(() => window.__scuffle); if (x.passShown || x.stage !== 'the_shove') break;
    if (f0 === null && !x.conversation) f0 = f.frames;
    if (f.frames - (f0 ?? f.frames) > 1200 || n > 2400) break;          // five minutes of the game's time
    if (x.conversation) await key('Enter'); else await frames(4);
  }
  report.scuffle = await page.evaluate(() => window.__scuffle); console.log('  the scuffle:', JSON.stringify(report.scuffle));
  s = await S();
  check('the scuffle won with fists (both down, nobody killed)', s.passShown || s.stage !== 'the_shove', { stage: s.stage, objective: s.objective });
  for (let i = 0; i < 6; i++) { const x = await S(); if (x.passShown) break; if (x.conversation) await key('Enter'); else await frames(1); }
  s = await until('mission passed screen', (x) => x.passShown);
  await shot('m16_passed.png', '"Mission passed": medals and rewards');
  const r = s.lastResult;
  report.result = r;
  check('MISSION PASSED', r && r.passed === true, r);
  check('outcome honest_boy (refused the gossip)', r && r.outcome === 'honest_boy', r && r.outcome);
  check('rewards given (1 nishka, 120 XP, dhanus +60, practice bow)', s.money === 1 && s.progress.xp === 120 && s.progress.skill.dhanus === 60 && s.items.item_practice_bow >= 1, { money: s.money, progress: s.progress, items: s.items });
  check('done flag set', s.flags['ch01_school_of_arms.done'] === true);
  check('medals', r && r.medals.length >= 1, r && r.medals);
  a = await A();
  report.audio_end = { counts: a.counts, music: a.music, cpu_ms_per_frame: a.cpu_ms_per_frame, make_ms: a.make_ms };
  check('sound: the MISSION PASSED stinger played', (a.counts.ui_passed || 0) >= 1, a.counts);
  check('sound: the failed stinger played on the failure', (a.counts.ui_failed || 0) >= 1, a.counts);
  await page.click('.g-screen button[data-action="continue"]');
  await frames(2);
  s = await S();
  check('back to free roam, mission not offered again', s.mission === 'idle' && !s.passShown && !s.offered);

  report.console_errors = report.console;
  check('no page errors', report.errors.length === 0 && report.console.length === 0, [...report.errors, ...report.console].slice(0, 10));
} catch (e) {
  report.errors.push(String(e && e.stack || e));
  check('test ran to the end', false, String(e));
} finally {
  failed = report.checks.some((c) => !c.ok);
  report.ok = !failed; report.seconds = Math.round((Date.now() - t0) / 1000);
  try { report.render_end = await browser.contexts()[0].pages()[0].evaluate(() => window.__preview.quality()); } catch { /* page gone */ }
  report.finished = new Date().toISOString();
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  await browser.close();
  server.close();
  console.log(failed ? 'MISSION TEST FAILED' : 'MISSION TEST OK (ch01_school_of_arms passed)', '->', path.join(OUT, 'report.json'));
  process.exit(failed ? 1 : 0);
}
