// Automatic check of the player profiles and the Journey (src/ui/profiles.js, profile_ui.js, journey.js):
//   - first launch asks who is playing (a name and a crest), and only once (a reload goes to the title);
//   - the player chip on the title; the Journey from the main menu and the pause menu (chapters as a path of nodes);
//   - a mission finished (test hook) shows the "Mission complete" card (medals, the progress bar moving, the next
//     mission), Continue closes it, and the mission's Journey node turns done;
//   - a second player keeps separate saves, settings and progress; switching back brings the first one's back;
//     rename and delete;
//   - a phone held sideways (touch): the first launch in two taps, the Journey, the card.
//   node preview/test_profile.mjs            (after: npm run build)
// Env: PROFILE_ONLY=desktop|phone.  Writes preview/out/profile/report.json and pictures; exits 1 on a failed check or a
// page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('PROFILE_ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'profile');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const FIRST = 'ch01_school_of_arms';
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function run(name, opts) {
  const R = { checks: [], errors: [], console: [], shots: [] };
  report.runs[name] = R;
  const touch = name === 'phone';
  let pass = 0;
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (ok) pass++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const E = (fn, a) => page.evaluate(fn, a);
  const mode = () => E(() => window.__preview.ui.mode());
  const screen = () => E(() => window.__preview.ui.screen());
  const PF = (fn, a) => E(([f, x]) => window.__preview.ui.profiles[f](...(x || [])), [fn, a]);
  const waitMode = (m, timeout = 180000) => page.waitForFunction((x) => window.__preview.ui.mode() === x, m, { timeout });
  const draw = async (k = 2) => { await E((x) => window.__preview.draw(x), k); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { timeout: 240000 }); };
  const shot = async (file, note) => {
    await draw(2);
    await E(() => Promise.race([new Promise((ok) => setTimeout(ok, 3000)), Promise.all(document.getAnimations()
      .filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))]));
    const f = path.join(OUT, `${name}_${file}.png`);
    await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); step(path.basename(f));
  };
  const press = async (id) => { const sel = `[data-ui="${id}"]`; await page.waitForSelector(sel, { state: 'visible' }); if (touch) await page.tap(sel); else await page.click(sel); await sleep(250); };
  const boot = async (query) => {
    await page.goto(`http://127.0.0.1:${port}/?${query}&draw=demand`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__preview && window.__preview.ui && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
    const err = await E(() => window.__preview.errors.slice());
    check(`page loaded (${query})`, err.length === 0, err);
    return err.length === 0;
  };
  // the chapter-1 mission from the Chapters menu, then the mission passed by the test hook and the card
  const playAndFinish = async (label) => {
    await press('chapters');
    await press('play_' + FIRST);
    await waitMode('play');
    await page.waitForFunction(() => window.__preview.game.state().mission === 'stage', null, { timeout: 120000 });
    step('in the mission');
    await sleep(600);
    const ok = await PF('finishMission');
    check(`${label}: the test hook passes the mission`, ok);
    await page.waitForSelector('.g-screen.on.pf-done [data-action="continue"]', { timeout: 180000 });
    await sleep(2200);              // the bar and the stars
    const card = await PF('card');
    check(`${label}: the Mission complete card shows`, !!card && card.shown && card.id === FIRST, card);
    check(`${label}: the card's progress moves up`, card && card.after > card.before && card.before === 0, card && { before: card.before, after: card.after });
    check(`${label}: medals as stars and a next mission with a short line`, card && card.max >= 2 && !!card.next && card.next !== FIRST && card.nextLine.length > 0 && card.nextLine.length <= 80, card && { got: card.got, max: card.max, next: card.next, line: card.nextLine });
    const dom = await E(() => ({ stars: document.querySelectorAll('.pf-done .pfc-stars i').length, pct: document.querySelector('[data-ui="card_pct"]')?.textContent, words: document.querySelector('.pf-done .pfc')?.innerText.split(/\s+/).length }));
    // the first mission opens the archery contest, a messenger's work and a tale: the card says so (contests first)
    const news = await E(() => document.querySelector('.pf-done [data-ui="card_new"]')?.textContent || '');
    check(`${label}: the card says what is new on the map`, card && card.opened.length >= 3 && card.opened.slice(0, 3).every((x) => news.includes(x)), { news, opened: card && card.opened });
    check(`${label}: few words on the card`, dom.words <= 60 && dom.stars === card.max, dom);
    return card;
  };

  // ------------------------------------------------------------------ first launch
  if (!(await boot(`title=1&who=1&q=${touch ? 'phone' : 'low'}`))) { await ctx.close(); return; }
  check('first launch: "Who is playing?"', (await mode()) === 'who' && !!(await page.$('[data-ui="who_name"]')), await mode());
  check('first launch: no player yet', (await PF('list')).length === 0);
  await sleep(800);
  await shot('who', 'first launch: who is playing (a name, a crest)');
  if (touch) {
    // two taps: a crest, Play (the name is filled in)
    await press('crest_lotus'); await press('who_play');
  } else {
    await press('crest_bow');
    await page.click('[data-ui="who_name"]'); await page.keyboard.press('Control+A'); await page.keyboard.type('Arjun');
    check('typing a name moves nothing in the menus', (await mode()) === 'who' && (await E(() => document.querySelector('[data-ui="who_name"]').value)) === 'Arjun');
    await page.keyboard.press('Enter');          // Enter in the name box plays
  }
  await waitMode('title', 30000);
  let list = await PF('list');
  const P1 = list[0];
  check('one player made, with the name and crest picked', list.length === 1 && (touch ? P1.name === 'Player 1' && P1.crest === 'lotus' : P1.name === 'Arjun' && P1.crest === 'bow'), list);
  check('the first player owns the plain keys (old saves kept), no cloud id yet', P1.ns === '' && P1.cloud === null, P1);
  check('the player chip on the title', await E(() => !!document.querySelector('.ui-title [data-ui="profile_chip"]')));
  await sleep(600);
  await shot('title', 'title with the player chip');

  // ------------------------------------------------------------------ the Journey before any progress
  if (touch) await page.tap('.ui-title .t-press'); else await page.keyboard.press('Enter');
  await waitMode('menu');
  await press('journey');
  check('Journey opens from the main menu', (await screen()) === 'journey');
  let J = await PF('journey');
  check('Journey: nothing done, chapter 1 is now', J && J.pct === 0 && J.chapterNow === 1 && J.chapters[0].state === 'now' && J.chapters[1].state === 'locked' && J.next === FIRST, J && { pct: J.pct, now: J.chapterNow, next: J.next });
  check('Journey: drawn from the mission data (18 chapters, every story mission)', J.chapters.length === 18 && J.total > 100 && (await E(() => document.querySelectorAll('.jy-node').length)) === 18, { chapters: J.chapters.length, total: J.total });
  if (!touch) await shot('journey_empty', 'Journey before any progress');
  await press('back');

  // ------------------------------------------------------------------ a mission finished: the card, the node done
  const card1 = await playAndFinish('player 1');
  await shot('card', 'Mission complete: medals, earned, the progress bar, the next mission');
  await press('card_continue');
  await page.waitForFunction(() => !document.querySelector('.g-screen.on.pf-done') && !window.__preview.game.state().passShown, null, { timeout: 60000 });
  check('Continue closes the card', true);
  await page.waitForFunction(() => window.__preview.ui.lastSave() && window.__preview.ui.lastSave().ok, null, { timeout: 60000 }).catch(() => {});
  await sleep(500);
  if (touch) await page.tap('.ui-pausebtn'); else await page.keyboard.press('Escape');
  await waitMode('pause');
  await press('journey');
  check('Journey opens from the pause menu', (await screen()) === 'journey');
  J = await PF('journey');
  const nodeState = await E((id) => document.querySelector(`[data-ui="journey_m_${id}"]`)?.dataset.state, FIRST);
  check('Journey: the finished mission is done (data and node)', J.missions[FIRST] === 'done' && nodeState === 'done' && J.done === 1 && J.pct === card1.after, { state: J.missions[FIRST], node: nodeState, done: J.done, pct: J.pct });
  check('Journey: the next mission is now', J.next === card1.next && J.missions[card1.next] === 'now', { next: J.next });
  await shot('journey', 'Journey in the pause menu: chapter 1 with the first mission done');
  if (touch) { check('no page errors', R.errors.length === 0, R.errors); R.pass = pass; await ctx.close(); return; }

  // ------------------------------------------------------------------ back to the title: the progress is the player's
  await press('back'); await press('quit_title'); await press('modal_yes');
  await waitMode('title');
  list = await PF('list');
  check('the player card keeps the progress', list[0].summary && list[0].summary.story_pct === card1.after && list[0].summary.done === 1, list[0].summary);

  // ------------------------------------------------------------------ a second player: nothing of the first one's
  await press('profile_chip');
  check('the chip opens the players', (await screen()) === 'players');
  await press('player_new');
  await waitMode('who');
  await page.click('[data-ui="who_name"]'); await page.keyboard.press('Control+A'); await page.keyboard.type('Bhima');
  await press('crest_mace'); await press('who_play');
  await waitMode('menu');
  list = await PF('list'); const P2 = list.find((p) => p.name === 'Bhima');
  check('second player made and playing, in its own key space', list.length === 2 && P2 && (await PF('active')) === P2.id && P2.ns.startsWith('p.'), list);
  check('second player: no saves (no Continue)', !(await page.$('[data-ui="continue"]')));
  J = await PF('journey');
  check('second player: nothing done', J.pct === 0 && J.missions[FIRST] === 'now', { pct: J.pct, state: J.missions[FIRST] });
  // its own settings: Hindi for this one
  await PF('setSetting', ['language', 'hi']);
  await press('journey');
  check('second player: the Journey in Hindi', await E(() => /यात्रा/.test(document.querySelector('.p-title')?.textContent || '') && /कहानी/.test(document.querySelector('.jy-top')?.textContent || '')));
  await shot('journey_hi_p2', 'the second player: Journey in Hindi, nothing done');
  await press('back');
  // the second one plays the mission too: its own saves
  const card2 = await playAndFinish('player 2');
  check('player 2: the card starts from 0 (not the first player\'s progress)', card2.before === 0);
  await press('card_continue');
  await page.waitForFunction(() => !window.__preview.game.state().passShown, null, { timeout: 60000 });
  await page.keyboard.press('Escape'); await waitMode('pause');
  await press('quit_title'); await press('modal_yes'); await waitMode('title');

  // ------------------------------------------------------------------ switch back: the first player's progress and settings
  await press('profile_chip');
  await shot('players', 'the players: two cards, the one playing marked');
  await press('player_0');
  check('switched back to the first player', (await PF('active')) === P1.id && (await screen()) === 'main');
  check('the first player\'s language comes back (English)', (await E(() => window.__preview.ui.lang())) === 'en');
  check('the first player\'s saves come back (Continue)', !!(await page.$('[data-ui="continue"]')));
  J = await PF('journey');
  check('the first player\'s progress comes back', J.missions[FIRST] === 'done' && J.pct === card1.after, { pct: J.pct });
  // rename and delete the second one
  await press('profile_chip');
  const i2 = (await PF('list')).findIndex((p) => p.id === P2.id);
  await press('player_edit_' + i2);
  await page.fill('[data-ui="edit_name"]', 'Bhimasena');
  await press('edit_save');
  check('rename', (await PF('list')).find((p) => p.id === P2.id)?.name === 'Bhimasena');
  await press('player_edit_' + i2); await press('edit_delete'); await press('modal_yes');
  list = await PF('list');
  const leftKeys = await E((ns) => { const o = []; for (let k = 0; k < localStorage.length; k++) if (localStorage.key(k).startsWith('rathayuga.' + ns)) o.push(localStorage.key(k)); return o; }, P2.ns);
  check('delete: the player and its saves are gone, the first one stays', list.length === 1 && list[0].id === P1.id && leftKeys.length === 0 && (await PF('active')) === P1.id, { list: list.map((p) => p.name), leftKeys });

  // ------------------------------------------------------------------ a reload: no first-launch screen again
  await boot('title=1&who=1&q=low');
  check('reload: straight to the title (the player is remembered)', (await mode()) === 'title' && (await PF('active')) === P1.id);
  check('no page errors', R.errors.length === 0, R.errors);
  R.pass = pass;
  await ctx.close();
}

try {
  const only = process.env.PROFILE_ONLY;
  if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } });
  if (!only || only === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'] });
} catch (e) { failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e); }
report.passed = !failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
const total = Object.values(report.runs).reduce((a, r) => a + r.checks.filter((c) => c.ok).length, 0);
console.log(failed ? `PROFILE: FAILED (${total} passed)` : `PROFILE: ALL ${total} PASSED`);
process.exit(failed ? 1 : 0);
