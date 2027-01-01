// Automatic check of the medals, Replay, the Next card and the Chronicle (src/game/medals.js, src/ui/medals_ui.js,
// the pass card and the Journey of src/ui/journey.js; docs/design/18-gta-research.md MS2, MO2, MS7):
//   - the first mission passed with one of its three medals: the pass card shows the metal (copper), the medal lines and
//     Replay; Continue brings the Next card with three choices and their minutes; a tap on the story one marks its
//     giver on the map;
//   - Replay from the Journey (pause): the mission starts again as a replay (its start card says so); passed with the
//     OTHER two medals: the card shows the stack (two new, one kept: gold) and "your story stays the same"; Continue puts the
//     story back exactly as it was (money, Dharma, XP, flags, passed missions, the mark on the map) with the best medals
//     kept; the Journey shows the gold coin; the Next card comes again and its rumour and side job each mark the right
//     place (the rumour is told);
//   - a replay quit from the fail card goes back to the story at once, medals kept;
//   - the Chronicle counts missions, medals by metal and replays; the medals stay after the title and Continue;
//   - a phone held sideways (touch): the card, the Next card, the Journey's Replay, the replay's card.
//   node preview/test_medals.mjs            (after: npm run build)
// Env: MEDALS_ONLY=desktop|phone.  Writes preview/out/medals/report.json and pictures; exits 1 on a failed check or a
// page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('MEDALS_ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'medals');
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
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (ok) pass++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const E = (fn, a) => page.evaluate(fn, a);
  const mode = () => E(() => window.__preview.ui.mode());
  const MD = (fn, a) => E(([f, x]) => window.__preview.ui.medals[f](...(x || [])), [fn, a]);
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
  const pause = async () => { if (touch) await page.tap('.ui-pausebtn'); else await page.keyboard.press('Escape'); await waitMode('pause'); };
  // the story as the save sees it: what a replay must not change
  const story = () => E(() => {
    const g = window.__preview.game._game;
    const flags = Object.fromEntries([...g.flags].filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b)));
    return { money: Math.round(g.money * 100) / 100, dharma: g.progress.dharma, xp: g.progress.xp, standing: JSON.stringify(g.progress.standing), chapter: g.progress.chapter,
      items: JSON.stringify([...g.items].filter(([, n]) => n > 0).sort()), passed: [...g.hub.missionLog.passed.keys()].sort().join(','), flags: JSON.stringify(flags),
      outcomes: JSON.stringify(g.campaign ? g.campaign.st.outcomes : null), waypoint: JSON.stringify(window.__preview.ui.waypoint()) };
  });
  const finish = async (label, setup) => {
    await page.waitForFunction(() => window.__preview.game.state().mission === 'stage', null, { timeout: 180000 });
    await sleep(600);
    await E((s) => { const g = window.__preview.game._game; const c = g.runner.ctx; if (s.hits != null) c.counters.set('hits', s.hits); if (s.seen != null) g.flags.set('ch01.half_seen', s.seen); if (s.fists) c.doneObjectives.add('beat_bullies'); c.doneObjectives.add('place_bird'); }, setup);
    const ok = await PF('finishMission');
    check(`${label}: the mission passes (test hook)`, ok);
    await page.waitForSelector('.g-screen.on.pf-done [data-action="continue"]', { timeout: 180000 });
    await sleep(2400);              // the coin and the medals, one by one
    return PF('card');
  };
  const waitNext = async (label) => {
    const ok = await page.waitForFunction(() => { const n = window.__preview.ui.medals.next(); return n && n.shown; }, null, { timeout: 90000 }).then(() => true).catch(() => false);
    const n = await MD('next');
    check(`${label}: the Next card comes with three choices, each with its minutes`, ok && n && n.opts.length === 3 && n.opts.every((o) => o.min >= 1 && o.min < 120 && o.title && o.km) &&
      (await E(() => [...document.querySelectorAll('.nx [data-min]')].every((b) => /\d/.test(b.querySelector('em').textContent)))), n && n.opts.map((o) => `${o.kind}:${o.title}:${o.min}`));
    return n;
  };
  const near = (a, b) => !!a && !!b && Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;

  // ------------------------------------------------------------------ boot, the first mission from the Chapters menu
  await page.goto(`http://127.0.0.1:${port}/?title=1&q=${touch ? 'phone' : 'low'}&draw=demand`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && window.__preview.ui && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const errs = await E(() => window.__preview.errors.slice());
  check('page loaded', errs.length === 0, errs);
  if (errs.length) { await ctx.close(); return; }
  await waitMode('title', 60000);
  if (touch) await page.tap('.ui-title .t-press'); else await page.keyboard.press('Enter');
  await waitMode('menu');
  // (a tap while the menu still slides in can miss: tried again until the chapters screen is open)
  for (let k = 0; k < 4 && (await E(() => window.__preview.ui.screen())) !== 'chapters'; k++) { await press('chapters'); await sleep(600); }
  await press('play_' + FIRST);
  await waitMode('play');
  step('in the mission');

  // ------------------------------------------------------------------ pass 1: one medal of three (unseen, not the five hits nor the quick fight)
  const c1 = await finish('pass 1', { hits: 0, seen: false });
  check('pass 1: the card shows the metal and each medal (copper: 1 of 3)', c1 && c1.max === 3 && c1.got === 1 && c1.tier === 'copper' &&
    (await E(() => document.querySelector('[data-ui="card_tier"]')?.dataset.tier)) === 'copper' && (await E(() => document.querySelectorAll('.pf-done .md-list li').length)) === 3, c1 && { got: c1.got, tier: c1.tier, medals: c1.medals });
  check('pass 1: a story mission offers Replay on its card', c1 && c1.canReplay && !!(await page.$('[data-ui="card_replay"]')));
  // (the names of what is new on the map stand in their own column, at most three; the rest of the card stays as short as before)
  const words = await E(() => { const n = (t) => (t || '').split(/\s+/).filter(Boolean).length; const c = document.querySelector('.pf-done .pfc'), m = c?.querySelector('[data-ui="card_new"]'); return { card: n(c?.innerText) - n(m?.innerText), names: m ? m.querySelectorAll('span').length : 0 }; });
  check('pass 1: few words on the card', words.card > 0 && words.card <= 45 && words.names <= 3, words);
  await shot('pass1', 'pass 1: Silver, the medal won and the one not yet, rewards, the chapter bar, Replay / Continue');
  // the opening's lent horse and the opened town (ch01's own flow) count as done here, so the Next card comes at once
  await E(() => { const g = window.__preview.game._game; g.flags.set('ch01.horse_taken', true); g.flags.set('opening.town', true); if (g.opening) { g.opening.step = 'done'; g.hud.clearBlip('open:horse'); } });
  await press('card_continue');
  await page.waitForFunction(() => !window.__preview.game.state().passShown, null, { timeout: 60000 });

  // ------------------------------------------------------------------ the Next card after a pass
  const n1 = await waitNext('after pass 1');
  check('after pass 1: the first choice is the next story mission', n1 && n1.why === 'pass' && n1.opts[0].kind === 'story' && n1.opts[0].id !== FIRST, n1 && n1.opts[0]);
  await shot('next', 'the Next card: story, side job, rumour, each with minutes');
  if (n1) {
    await press('next_story');
    const wp = await E(() => window.__preview.ui.waypoint());
    check('Next: Story marks the next mission\'s giver on the map', near(wp, n1.opts[0].km) && !(await MD('next')), { wp, want: n1.opts[0].km });
  }
  await page.waitForFunction(() => window.__preview.ui.lastSave() && window.__preview.ui.lastSave().ok, null, { timeout: 60000 }).catch(() => {});
  const before = await story();

  // ------------------------------------------------------------------ Replay from the Journey (pause)
  await pause();
  await press('journey');
  check('Journey: the passed mission has a copper coin and Replay', (await E((id) => document.querySelector(`[data-ui="journey_m_${id}"]`)?.dataset.tier, FIRST)) === 'copper' && !!(await page.$(`[data-ui="replay_${FIRST}"]`)));
  if (!touch) await shot('journey', 'Journey: the done mission with its coin, stars and Replay; the Chronicle button');
  const save0 = await E(() => JSON.stringify(window.__preview.ui.lastSave()));
  await press('replay_' + FIRST);
  await waitMode('play');
  await page.waitForFunction(() => { const r = window.__preview.ui.medals.replaying(); return r && r.phase === 'running'; }, null, { timeout: 120000 });
  const sc = await E(() => ({ ...window.__preview.game.card.start(), head: document.querySelector('.g-card small')?.textContent || '' }));
  check('Replay: the mission starts again, and its start card says Replay', sc.on && /Replay/.test(sc.head), sc);
  // pass 2: the OTHER two (five hits and the quick fight, but seen)
  const c2 = await finish('pass 2 (replay)', { hits: 5, seen: true, fists: true });
  check('replay: the card stacks the medals (two new, one kept: gold)', c2 && c2.replay && c2.got === 3 && c2.run === 2 && c2.tier === 'gold' && c2.medals.includes('new') && c2.medals.includes('kept'), c2 && { got: c2.got, run: c2.run, tier: c2.tier, medals: c2.medals });
  check('replay: no rewards and no progress on its card; "Again" and Continue', c2 && c2.earned.length === 0 && !!(await page.$('[data-ui="card_same"]')) && !(await page.$('.pf-done .pfc-bar')) && !!(await page.$('[data-ui="card_replay"]')));
  check('replay: no save is written while it runs', (await E(() => JSON.stringify(window.__preview.ui.lastSave()))) === save0);
  await shot('pass2_replay', 'the replay\'s card: Gold, one medal new and one kept, the story stays the same');
  await press('card_continue');
  await page.waitForFunction(() => { const l = window.__preview.ui.medals.lastReplay(); return l && l.restored && window.__preview.ui.mode() === 'play'; }, null, { timeout: 180000 });
  await sleep(800);
  const after = await story();
  const diff = Object.keys(before).filter((k) => before[k] !== after[k]);
  check('after the replay: the story is exactly as it was (money, Dharma, XP, flags, passed, the mark)', diff.length === 0, diff.map((k) => ({ k, before: before[k].slice?.(0, 160) ?? before[k], after: after[k].slice?.(0, 160) ?? after[k] })));
  const rec = await MD('record', [FIRST]);
  check('after the replay: the best medals are kept (all three)', rec && rec.medals.length === 3 && rec.medals.includes('quick_fists') && rec.medals.includes('five_hits') && rec.medals.includes('unseen'), rec);
  const saved = await page.waitForFunction((s0) => JSON.stringify(window.__preview.ui.lastSave()) !== s0 && window.__preview.ui.lastSave().ok, save0, { timeout: 60000 }).then(() => true).catch(() => false);
  check('after the replay: the story with its new medals is saved once it is back', saved);

  // ------------------------------------------------------------------ the Next card after a replay: rumour and side job
  const n2 = await waitNext('after the replay');
  const rum = n2 && n2.opts.find((o) => o.kind === 'rumour'), job = n2 && n2.opts.find((o) => o.kind === 'job');
  check('after the replay: the Next card has a side job and a rumour', !!rum && !!job, n2 && n2.opts.map((o) => o.kind));
  if (rum) {
    await press('next_rumour');
    const r = await E(() => ({ wp: window.__preview.ui.waypoint(), told: window.__preview.game._game.echoes?.st.rumour || null }));
    check('Next: Rumour tells the rumour and marks its place', r.told && r.told.id === rum.id && near(r.wp, { x: r.told.x, y: r.told.y }), { r, want: rum.id });
  }
  if (job) {
    await MD('showNext', ['test']);
    await page.waitForSelector('.nx:not(.out) [data-ui="next_job"]', { state: 'visible', timeout: 60000 });      // (the new card, not the one that fades out; it waits until the rumour's text is gone)
    const jb = (await MD('next')).opts.find((o) => o.kind === 'job');
    await press('next_job');
    const wp = await E(() => window.__preview.ui.waypoint());
    check('Next: Side job marks the job\'s place', !!jb && near(wp, jb.km), { wp, want: jb && jb.km, id: jb && jb.id });
  }

  if (!touch) {
    // ---------------------------------------------------------------- a replay quit from the fail card: back at once
    const b2 = await story();
    await pause(); await press('journey');
    check('Journey: the mission now has a gold coin', (await E((id) => document.querySelector(`[data-ui="journey_m_${id}"]`)?.dataset.tier, FIRST)) === 'gold');
    await press('replay_' + FIRST);
    await waitMode('play');
    await page.waitForFunction(() => { const r = window.__preview.ui.medals.replaying(); return r && r.phase === 'running' && window.__preview.game.state().mission === 'stage'; }, null, { timeout: 120000 });
    await sleep(500);
    await E(() => { const g = window.__preview.game._game; g.money += 7; g.flags.set('test.replay_dirt', true); g.runner.failMission('test', 'Test fail.', false); });
    await page.waitForSelector('[data-ui="fail_quit"]', { state: 'visible', timeout: 60000 });
    await press('fail_quit');
    await page.waitForFunction(() => { const l = window.__preview.ui.medals.lastReplay(); return l && l.restored && l.runs === 1 && !window.__preview.ui.medals.replaying() && window.__preview.ui.mode() === 'play'; }, null, { timeout: 180000 });
    await sleep(600);
    const a2 = await story();
    const d2 = Object.keys(b2).filter((k) => b2[k] !== a2[k]);
    check('a replay quit from the fail card: the story is back as it was', d2.length === 0, d2);
    check('a replay quit: the medals stay', (await MD('record', [FIRST]))?.medals.length === 3);

    // ---------------------------------------------------------------- the Chronicle
    await pause(); await press('journey'); await press('journey_chronicle');
    const ch = await MD('lastChronicle');
    check('Chronicle: missions, medals by metal, replays', ch && ch.story === 1 && ch.medals === 3 && ch.tiers.gold === 1 && ch.numbers.replays === 2, ch);
    check('Chronicle: the road and the foes are shown', await E(() => !!document.querySelector('[data-ui="chron_foot"]') && !!document.querySelector('[data-ui="chron_spared"]')));
    await shot('chronicle', 'the Chronicle: missions, medals by metal, the road, foes, records');

    // ---------------------------------------------------------------- the medals are the player's: after the title and Continue
    await press('back'); await press('back');
    await press('quit_title'); await press('modal_yes');
    await waitMode('title');
    await press('title_continue');
    await waitMode('play');
    await sleep(800);
    const rec2 = await MD('record', [FIRST]);
    check('after the title and Continue: the stacked medals are kept', rec2 && rec2.medals.length === 3, rec2);
    const n3 = await waitNext('Continue (resume)');
    check('Continue: the Next card comes when not in a mission', n3 && n3.why === 'resume', n3 && n3.why);
    await shot('next_resume', 'the Next card on Continue');
  }
  check('no page errors', R.errors.length === 0, R.errors);
  R.pass = pass;
  await ctx.close();
}

try {
  const only = process.env.MEDALS_ONLY;
  if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } });
  if (!only || only === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'] });
} catch (e) { failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e); }
report.passed = !failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
const total = Object.values(report.runs).reduce((a, r) => a + r.checks.filter((c) => c.ok).length, 0);
console.log(failed ? `MEDALS: FAILED (${total} passed)` : `MEDALS: ALL ${total} PASSED`);
process.exit(failed ? 1 : 0);
