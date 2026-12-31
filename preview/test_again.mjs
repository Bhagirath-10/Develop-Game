// Going back to try another ending, without losing anything (docs/design/28-endings.md 5.2, 5.3; src/ui/again.js, saves.js, endings_page.js):
//   0. without a browser (again_pure.mjs): the packer, a thousand random turns of the second road in a nearly full store, the reckoning
//   1. how much room a browser's store has left with the saves of all 18 chapters
//   2. the page of endings: how many, dark ones with a hint, one button; on a phone and upright, in English and Hindi
//   3. back to a chapter: a second game beside the first.  Every save of the first stays word for word: after playing on, after a failed
//      mission and Retry, after the app is closed and opened, after the store is full, after a file is written and read back
//   4. home again: the story goes on exactly where he left it; the second road is still there; "as last time" passes over a mission
//   cd preview && npm run build && node test_again.mjs        (CI=1: slow-runner waits)
// Pictures and report.json in preview/out/again; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { pure } from './again_pure.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'again');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const SLOW = process.env.CI ? 3 : 1, T0 = Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { checks: [] }; let failed = false;
const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`); return !!ok; };
const say = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);
await pure(check);

const server = await serve(0), port = server.address().port, errors = [];
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
const page = await ctx.newPage(); page.setDefaultTimeout(240000 * SLOW);
page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
const E = (fn, a) => page.evaluate(fn, a), mode = () => E(() => window.__preview.ui.mode());
const waitMode = (...m) => page.waitForFunction((x) => x.includes(window.__preview.ui.mode()), m, { timeout: 200000 * SLOW });
const open = async () => { await page.goto(`http://127.0.0.1:${port}/?q=low&draw=demand&autosave=1&title=1`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.ui && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW }); };
const shot = async (f) => { await sleep(900); await E(() => window.__preview.draw(2)); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { timeout: 240000 * SLOW }).catch(() => {}); await page.screenshot({ path: path.join(OUT, f + '.png') }); say('picture ' + f); };
const yes = async () => { await page.waitForSelector('.ui-modal [data-ui="modal_yes"]', { timeout: 30000 * SLOW }); await sleep(250); const t = await E(() => document.querySelector('.ui-modal')?.textContent || ''); await E(() => document.querySelector('.ui-modal [data-ui="modal_yes"]').click()); return t; };
const noWords = () => E(() => document.querySelector('.ui-modal [data-ui="modal_yes"], .ui-modal [data-ui="modal_no"], .ui-modal button')?.click());
const road = () => E(() => window.__preview.ui.again.road());
const words = () => E(() => window.__preview.ui.again.words());
const story = (w) => Object.fromEntries(Object.entries(w).filter(([k]) => !k.startsWith('again.') && k !== 'seq'));
// what differs in the story's saves; `may`: the slots that may (the story as it stood when he went back)
const differs = (a, b, may = ['kept', 'kept.bak']) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !may.includes(k) && a[k] !== b[k]);
const now = () => E(() => { const g = window.__preview.game._game, h = window.__preview.hero._h.state.pos; return { chapter: g.progress.chapter, money: g.money, dharma: g.progress.dharma, done: !!g.flags.get('game.complete'), ending: g.flags.get('ending') || null, passed: g.hub.missionLog.passed.size, x: Math.round(h.x), z: Math.round(h.z), threads: JSON.stringify(g.campaign.st.threads.a).length }; });
const settle = async () => { await E(() => { const r = window.__preview.game._game.runner; if (r.ctx) { r.dialogue.stopAll(); r.quit(); } }); await page.waitForFunction(() => !window.__preview.ui.saves2.state().restoring, null, { timeout: 60000 * SLOW }); await sleep(400); };
const save = (slot) => E((s) => window.__preview.ui.saveTo(s), slot);

try {
  await open(); check('page loaded', (await E(() => window.__preview.errors.length)) === 0);
  await E(() => window.__preview.ui.skipToPlay()); await waitMode('play'); await settle();

  // ---- 1. a whole story: a save for every chapter, with the answers, outcomes and records a player has by then
  await E(() => window.__preview.ui.saves2.hold());
  const sizes = {};
  for (let n = 2; n <= 18; n++) {
    await E((k) => { const g = window.__preview.game._game, c = g.campaign, D = window.__preview.ui.again.data(), T = D.threads; c.jumpToChapter(k, { side: k > 10 ? 'pandava' : undefined, dharma: 24 });
      for (const m of c.order) if (g.hub.missionLog.isPassed(m.id) && T[m.id] && !c.st.threads.a[m.id]) { const a = {}; for (const [conv, e] of Object.entries(T[m.id])) { const ids = Object.keys(e.a); a[conv] = ids[m.id.length % ids.length]; c.st.choices.push({ mission: m.id, conversation: conv, choice: a[conv], dharma: 1, standing: { pandava: 1 }, chapter: m.chapter, text: { en: 'I will stay with the wounded until the morning comes.', hi: 'मैं सुबह तक घायलों के साथ रहूँगा।' } }); } c.st.threads.a[m.id] = a; c.st.outcomes.push({ mission: m.id, outcome: 'done', grade: 'gold', time_s: 312, chapter: m.chapter }); } while (c.st.choices.length > 120) c.st.choices.shift();
      g.money = 100 * k; g.progress.standing.pandava = 60; }, n);          // (a friend of the sons of Pandu: the way to the shadow is shut by the night of chapter 17 and nothing else)
    await save('chapter_' + String(n).padStart(2, '0')); sizes[n] = await E((k) => (localStorage.getItem(Object.keys(localStorage).find((x) => x.endsWith('rathayuga.save.chapter_' + k)) || '') || '').length, String(n).padStart(2, '0'));
  }
  // the last evening, the end, three autosaves and two saves of his own, each saved twice (their copies)
  await E(() => { const g = window.__preview.game._game, c = g.campaign; for (const m of c.order) if (['story', 'deed'].includes(m.kind) && m.id !== 'ch18_the_caravan_from_dwaraka') { if (!g.hub.missionLog.isPassed(m.id)) g.hub.missionLog.markPassed(m.id, { jump: true }); g.flags.set(m.id + '.done', true); } g.flags.set('ch17.night_choice', 'mercy'); });
  await save('eve'); await E(() => { const g = window.__preview.game._game; g.hub.missionLog.markPassed('ch18_the_caravan_from_dwaraka', {}); g.flags.set('ch18_the_caravan_from_dwaraka.done', true); g.flags.set('ending', 'dharma'); g.flags.set('game.complete', true); g.money = 777; });
  await E(() => localStorage.setItem(Object.keys(localStorage).find((k) => k.endsWith('rathayuga.save.chapter_18')).replace('save.chapter_18', 'endings.v1'), JSON.stringify(['dharma'])));
  for (const s of ['auto_1', 'auto_2', 'auto_3', 'manual_01', 'manual_02', 'auto_1', 'auto_2', 'auto_3', 'manual_01', 'manual_02']) await save(s);
  const used = await E(() => window.__preview.ui.again.size());
  const left = await E(() => { let n = 0; const add = (k) => { try { localStorage.setItem('fill' + n, 'x'.repeat(k)); n++; return true; } catch { return false; } }; for (const k of [500000, 50000, 5000]) while (add(k)); let got = 0; for (let i = 0; i < n; i++) { got += localStorage.getItem('fill' + i).length; localStorage.removeItem('fill' + i); } return got; });
  report.room = { used, left, sizes }; say(`the store: ${used} letters used, ${left} left; chapter saves ${JSON.stringify(sizes)}`);
  check('room: with 17 chapter saves, the last evening, three autosaves and two saves with their copies there is room for a second road', left > 400000, { used, left });

  // ---- 2. the page of endings, from the pause menu
  await E(() => { window.__preview.game._game.campaign.st.threads.offer = {}; }); await E(() => window.__preview.ui.pause('endings')); await page.waitForSelector('.eg-card', { timeout: 30000 * SLOW });
  const P1 = () => E(() => { const r = (e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.right, b.bottom].map(Math.round); }, cards = [...document.querySelectorAll('.eg-card')]; const b = document.querySelector('[data-ui="endings_go"]');
    return { count: document.querySelector('[data-ui="endings_count"]').textContent, cards: cards.map((c) => c.dataset.ui.slice(7) + (c.classList.contains('got') ? '+' : c.classList.contains('closed') ? '-' : '')), rects: cards.map(r), right: { ...document.querySelector('.eg-right').dataset }, text: document.querySelector('.eg-text').textContent, big: r(document.querySelector('.eg-right')), go: b ? { t: b.textContent, r: r(b) } : null, W: innerWidth, H: innerHeight }; });
  let p = await P1(); await shot('01_page_phone');
  const inside = (r, W, H) => r[0] >= 0 && r[1] >= 0 && r[2] <= W && r[3] <= H && r[2] - r[0] > 40 && r[3] - r[1] > 34;
  check('page: "You found 1 of 4", his own in colour, three open ones, eight still closed, the two hidden ones not shown', /1 of 4/.test(p.count) && p.cards.length === 12 && p.cards.filter((x) => x.endsWith('+')).join() === 'dharma+' && p.cards.filter((x) => x.endsWith('-')).length === 8 && !p.cards.some((x) => /dogroad|lamps/.test(x)), { count: p.count, cards: p.cards });
  check('page: every picture and the button are on the phone\'s screen at once', p.rects.every((r) => inside(r, p.W, p.H)) && (!p.go || inside(p.go.r, p.W, p.H)) && p.big[3] <= p.H, { rects: p.rects, go: p.go, big: p.big });
  const sel = async (id) => { await E((x) => document.querySelector(`[data-ui="ending_${x}"]`).click(), id); await sleep(150); return P1(); };
  const s1 = await sel('shadow'), s2 = await sel('ferry'), s3 = await sel('soldier'); await shot('02_page_closed_one_chosen');
  check('page: one not found: a hint, where the road turned, "Go back to chapter 17"', s1.right.kind === 'back' && s1.right.chapter === '17' && /turned in chapter 17/.test(s1.text) && /Go back to chapter 17/.test(s1.go.t) && !/shadow/i.test(s1.text), s1);
  check('page: one that is not built yet: closed, with a hint and no button', s2.right.kind === 'closed' && !s2.go && /later/.test(s2.text), s2); void s3;
  const tapped = []; for (const id of ['dharma', 'kuru', 'song', 'golden', 'race', 'keys', 'names', 'seller', 'widows']) { const x = await sel(id); tapped.push([id, x.right.kind, x.go && x.go.t]); } check('page: every picture can be chosen and says something', tapped.every((x) => x[1]), tapped);
  await E(() => window.__preview.ui.setSetting('language', 'hi')); await sleep(500); await sel('kuru'); await shot('03_page_hindi'); await E(() => window.__preview.ui.setSetting('language', 'en')); await sleep(400);
  await page.setViewportSize({ width: 390, height: 844 }); await sleep(500); await sel('soldier'); await shot('04_page_upright'); await page.setViewportSize({ width: 800, height: 360 }); await sleep(500);

  // ---- 3. back to chapter 17
  const w0 = story(await words()), n0 = await now();
  await sel('shadow'); await E(() => document.querySelector('[data-ui="endings_go"]').click()); const q = await yes(); check('back: the question says that his story stays', /Your story is kept safe/.test(q), q);
  await page.waitForFunction(() => window.__preview.ui.again.road().now === 'again' && window.__preview.ui.mode() === 'play' && !window.__preview.ui.saves2.state().restoring, null, { timeout: 240000 * SLOW });
  let r = await road(), n = await now(), w = story(await words());
  check('back: chapter 17 on the second road, for the ending he chose', r.on && r.door === 'shadow' && n.chapter === 17 && n.money === 1700 && !n.done, { r, n });
  check('back: his story is kept as it stood, and every save of it is as it was', w.kept && JSON.parse(w.kept).body.world.flags['game.complete'] === true && !differs(w0, w).length, differs(w0, w));
  await shot('05_second_road');
  // playing on: money, his own saves, autosaves, a mission failed and tried again, a chapter's save, putting the app away
  await settle(); await E(() => { window.__preview.game._game.money = 1234; }); await save('manual_01'); await save('manual_01'); await E(() => window.__preview.ui.saves2.autosave()); await sleep(6000 * SLOW);
  const died = await E(async () => { const g = window.__preview.game._game, m = g.campaign.next(); if (!m) return null; await g.campaign.load(m.id); g.runner.start(m.id); return m.id; }); await page.waitForFunction(() => window.__preview.game._game.runner.busy, null, { timeout: 60000 * SLOW }).catch(() => {});
  await page.waitForFunction(() => window.__preview.game._game.runner.state === 'stage', null, { timeout: 60000 * SLOW }).catch(() => {}); await E(() => { const x = window.__preview.game._game; for (let i = 0; i < 6 && x.runner.dialogue.current; i++) x.bus.emit('SkipConversation', {}); });
  const failedIt = await E(() => { const g = window.__preview.game._game, r0 = g.runner; if (r0.state !== 'stage') return r0.state; r0.failMission('killed', 'You fell.', false); return 'failed'; }); await sleep(2500 * SLOW);
  await E(() => { const b = document.querySelector('.g-screen.on [data-action="retry"]'); if (b) b.click(); }); await sleep(2500 * SLOW);
  await save('chapter_18'); await E(() => window.__rathayugaSuspend()); w = story(await words()); let all = await words();
  check('second road: saves of his own, autosaves, a fall and Retry, a chapter save, the app put away: the story\'s saves are word for word as they were', !differs(w0, w).length && !!all['again.manual_01'] && !!all['again.suspend'] && !!all['again.chapter_18'], { died, failedIt, off: differs(w0, w), again: Object.keys(all).filter((k) => k.startsWith('again.')) });
  // closed and opened
  await settle(); await E(() => { window.__preview.game._game.money = 1500; }); await save('manual_02'); await open(); await waitMode('title', 'menu'); r = await road(); w = story(await words());
  check('closed and opened: still the second road, the story untouched', r.on && !differs(w0, w).length, { r, off: differs(w0, w) });
  await E(() => window.__preview.ui._menu?.()); await page.keyboard.press('Enter'); await waitMode('play', 'menu'); if ((await mode()) === 'menu') { await E(() => document.querySelector('[data-ui="continue"]').click()); await waitMode('play'); } await settle(); n = await now();
  check('closed and opened: Continue goes on with the second road', n.chapter >= 17 && !n.done && n.money === 1500, n);
  // the store full to the brim
  const full = await E(async () => { let k = 0; for (const s of [100000, 5000, 200, 10]) for (;;) { try { localStorage.setItem('fill' + k, 'x'.repeat(s)); k++; } catch { break; } } window.__fill = k; const ok = await window.__preview.ui.saveTo('manual_03'); return { k, ok, st: window.__preview.ui.saves2.state().lastSaveFailed }; });
  w = story(await words()); check('the store is full: whatever the game does then, the story is as it was', !differs(w0, w).length, { full, off: differs(w0, w) });
  // ... and going back once more is refused in words, or done, with nothing lost
  const g1 = await E(() => window.__preview.ui.again.goBack({ slot: 'chapter_10', door: 'kuru' })); await sleep(800); const told = await E(() => document.querySelector('.ui-modal')?.textContent || ''); w = story(await words()); r = await road(); await shot('06_full');
  check('the store is full: going back again is done, or refused with a word; the story is as it was', !differs(w0, w).length && (g1 ? r.on && (await mode()) === 'play' : /No room/.test(told) && r.door === 'soldier'), { g1, told, r, off: differs(w0, w) }); await noWords();
  await E(() => { for (let i = 0; i < window.__fill; i++) localStorage.removeItem('fill' + i); }); await settle();
  // to a file, everything cleared, and back
  await save('manual_04'); const b0 = await words(), file = await E(async () => JSON.stringify(await window.__preview.ui.saves2.file())); await E(() => { window.__preview.ui.saves2.hold(); for (const k of window.__preview.ui.saves2.keys()) localStorage.removeItem(k); });
  await E(() => window.__preview.ui.pause('load')); await page.waitForSelector('.sv-file input[type="file"]', { state: 'attached', timeout: 30000 * SLOW });
  await page.setInputFiles('.sv-file input[type="file"]', { name: 'rathayuga-saves.json', mimeType: 'application/json', buffer: Buffer.from(file) }); await yes(); await sleep(1500); await noWords();
  const b1 = await words(), body = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !/\.bak$|seq$/.test(k)).map(([k, v]) => [k, JSON.stringify(JSON.parse(v).body)])), lost = differs(body(b0), body(b1), []); check('a file: both games are in it, and both come back as they were', !lost.length && Object.keys(body(b1)).length > 25 && Object.keys(b1).some((k) => k.startsWith('again.')), { lost, n: Object.keys(body(b1)).length, letters: file.length });
  await shot('07_load_list');

  // ---- 4. "as last time", and home
  await E(() => window.__preview.ui.resume()); await waitMode('play'); await E(() => window.__preview.ui.again.goBack({ slot: 'chapter_12', door: 'soldier' })); await waitMode('play'); await settle(); n = await now();
  const passed = []; for (let i = 0; i < 40 && passed.length < 3; i++) { const id = await E(() => window.__preview.ui.again.next()); if (!id) { const m = await E(() => { const g = window.__preview.game._game, x = g.campaign.next(); if (!x) return null; g.hub.missionLog.markPassed(x.id, {}); g.flags.set(x.id + '.done', true); g.campaign.acc = 1; return x.id; }); if (!m) break; await sleep(150); continue; } const did = await E(() => window.__preview.ui.again.pass()); await sleep(300); if (did) passed.push(did); else break; }
  const n2 = await now(), rec = await E((ids) => { const g = window.__preview.game._game; return ids.map((id) => [id, g.hub.missionLog.isPassed(id), !!g.flags.get(id + '.done')]); }, passed);
  check('as last time: missions of his story that do not weigh for this ending are passed over, one tap each', passed.length === 3 && rec.every((x) => x[1] && x[2]) && n2.passed > n.passed, { passed, rec });
  await E(() => window.__preview.ui.pause()); await page.waitForSelector('[data-ui="again_home"]', { timeout: 30000 * SLOW }); await shot('08_pause_second_road'); await E(() => document.querySelector('[data-ui="again_home"]').click()); const q2 = await yes();
  await page.waitForFunction(() => window.__preview.ui.again.road().now === '' && window.__preview.ui.mode() === 'play' && !window.__preview.ui.saves2.state().restoring, null, { timeout: 240000 * SLOW }); await settle(); n = await now();
  const near = Math.hypot(n.x - n0.x, n.z - n0.z); check('home: the story goes on where he left it: his place, his money, his deeds, his ending', near < 12 && ['chapter', 'money', 'dharma', 'done', 'ending', 'passed', 'threads'].every((k) => n[k] === n0[k]), { q2, n0, n, near });
  w = story(await words()); check('home: and every save of it is there', Object.keys(w0).filter((k) => !/\.bak$/.test(k)).every((k) => w[k] && JSON.stringify(JSON.parse(w[k]).body) === JSON.stringify(JSON.parse(w0[k]).body)), Object.keys(w));
  await E(() => window.__preview.ui.pause('load')); await page.waitForSelector('[data-ui="slot_again"]', { timeout: 30000 * SLOW }); await shot('09_load_story'); await E(() => document.querySelector('[data-ui="slot_again"]').click()); await yes();
  await page.waitForFunction(() => window.__preview.ui.again.road().now === 'again' && window.__preview.ui.mode() === 'play' && !window.__preview.ui.saves2.state().restoring, null, { timeout: 240000 * SLOW }); n = await now(); check('and the second road can be gone on with', !n.done && n.passed >= n2.passed, { n, n2 });
  // a chapter from the menu is played the same way
  await settle(); await E(() => window.__preview.ui.again.goHome()); await waitMode('play'); await settle(); const w3 = story(await words());
  await E(() => window.__preview.ui.pause('chapters')); await sleep(600); await E(() => { document.querySelector('[data-ui="chapter_5"]').click(); }); await sleep(400); await E(() => document.querySelector('[data-ui="play_chapter_5"]').click()); await yes();
  await page.waitForFunction(() => window.__preview.ui.again.road().now === 'again' && window.__preview.ui.mode() === 'play' && !window.__preview.ui.saves2.state().restoring, null, { timeout: 240000 * SLOW }); n = await now(); w = story(await words()); check('"Play this chapter": chapter 5 beside his story, which stays', n.chapter === 5 && !differs(w3, w).length, { n, off: differs(w3, w) });
} catch (e) { check('the test ran to its end', false, String((e && e.stack) || e).slice(0, 900)); try { await page.screenshot({ path: path.join(OUT, '99_stopped.png') }); console.log(JSON.stringify(await E(() => ({ mode: window.__preview.ui.mode(), screen: window.__preview.ui.screen(), road: window.__preview.ui.again.road(), st: window.__preview.ui.saves2.state() })))); } catch { /* gone */ } }
check('no page errors', errors.length === 0, errors.slice(0, 6));
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close(); console.log(failed ? 'FAILED' : 'ALL PASSED'); process.exit(failed ? 1 : 0);
