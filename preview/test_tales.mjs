// Automatic check of the wandering suta's tales (src/game/tales.js, doc 18 CU3) and the job post (src/game/jobpost.js,
// MS8): the suta stands at his place for the hour (river steps, market lane, sutas' quarter; nowhere at night), Listen
// by the real E key tells the next tale in short lines (each 12 words or fewer), the tale heard opens its side mission
// (side_tale_*.json) as side work with a way mark to its giver, the mission is offered at its giver and passes with the
// test autopilot; the job post at the market and the west gate lists the open side work with minutes, pay and house
// tokens (also in Hindi), a tap on a row sets the way mark, and a side mission passed gives a token of its house.
//   node preview/test_tales.mjs            (after: npm run build)
// Env: TALES_MISSION (the tale mission to play, default side_tale_half_cloth), MISSION_TIME_S (default 420).
// Writes preview/out/tales/report.json and pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'tales');
fs.mkdirSync(OUT, { recursive: true });
const report = { started: new Date().toISOString(), checks: [], errors: [], console: [], shots: [] };
let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SLOW = process.env.CI ? 3 : 1;
const MID = process.env.TALES_MISSION || 'side_tale_half_cloth';
const LIMIT_S = Number(process.env.MISSION_TIME_S || 420);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => report.errors.push(String(e && e.stack || e)));
  page.on('console', (m) => { if (m.type() === 'error') report.console.push(m.text()); });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/?q=low`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded with the suta and the job post', loadErr.length === 0 && (await E(() => !!(window.__preview.game && window.__preview.game.tales() && window.__preview.game.jobpost()))), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const T = () => E(() => window.__preview.game.tales().state());
  const P = () => E(() => window.__preview.game.jobpost().state());
  const tales = (fn, ...a) => E(([f, args]) => window.__preview.game.tales()[f](...args), [fn, a]);
  const post = (fn, ...a) => E(([f, args]) => window.__preview.game.jobpost()[f](...args), [fn, a]);
  const until = async (what, get, fn, ms = 60000) => {
    const end = Date.now() + ms * SLOW;
    for (;;) { const s = await get(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, s); return s; } await frames(1); }
  };
  const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const shot = async (file, note) => { await frames(3); const f = path.join(OUT, `${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); report.shots.push({ file: path.relative(HERE, f), note }); };
  const key = async (k) => { await page.keyboard.press(k); await frames(2); };
  const setHour = (h) => E((x) => window.__preview.game.campaign().setHour(x), h);
  const waypoint = () => E(() => { const b = window.__preview.game._game.hud.blips.get('ui:waypoint'); return b ? { x: b.pos.x, y: b.pos.y } : null; });

  await frames(4);
  await E(() => { window.__preview.game.campaign().events(false); const g = window.__preview.game._game; if (g.encounters) g.encounters.reset(); });

  // ---------------------------------------------------------------- the data: four tales, short lines
  const list = await tales('tales');
  check('four tales, each with its side mission', list.length === 4 && list.every((t) => /^side_tale_/.test(t.mission)), list);
  check('every tale line is 12 words or fewer', list.every((t) => t.words <= 12), list.map((t) => [t.id, t.words]));
  const missions = await E(async (ids) => { const c = window.__preview.game._game.campaign; const out = []; for (const id of ids) { const d = await c.load(id); out.push(d ? { id, est: d.est_minutes, kind: d.kind, hi: !!(d.title && d.title.hi) } : { id, missing: true }); } return out; }, list.map((t) => t.mission));
  check('the tale missions load, 5-8 minutes, with Hindi text', missions.every((m) => !m.missing && m.est >= 5 && m.est <= 8 && m.hi), missions);

  // ---------------------------------------------------------------- the suta's hours
  step('the suta by the hour');
  const hrs = await E(() => [7, 13, 18, 23].map((h) => window.__preview.game.tales().spotAt(h)));
  check('he keeps hours: steps in the morning, market at midday, sutas\' quarter in the evening, nowhere at night',
    hrs[0] === 'loc_hastina_steps' && hrs[1] === 'loc_market_lane' && hrs[2] === 'loc_suta_quarter' && hrs[3] === null, hrs);
  await setHour(23);
  let s = await until('no suta at night', T, (x) => x.spot === null && !x.person && !x.blip);
  await setHour(8);
  s = await until('the suta\'s mark in the morning (river steps)', T, (x) => x.spot === 'loc_hastina_steps' && x.blip);
  await tales('goTo');
  s = await until('the suta stands at the river steps', T, (x) => x.person && x.offered);
  check('the prompt says Listen', /Listen/.test(s.prompt || ''), s.prompt);
  await shot('1_suta_morning', 'the suta at the river steps in the morning, Listen');
  await setHour(13);
  s = await until('at midday he is in the market lane', T, (x) => x.spot === 'loc_market_lane');
  await tales('goTo');
  s = await until('found at the market lane', T, (x) => x.person && x.offered);
  // (a stall of the full town may leave him at the very edge of the talk, 3.2 m: one step nearer, as a player goes)
  await E(() => { const g = window.__preview.game._game, p = g.tales.person.pos, h = g.heroF0(), d = Math.hypot(h.x - p.x, h.z - p.z); if (d > 2.4) g.placeHero(g.onGround(h.clone().lerp(p, 1 - 2.2 / d)), Math.atan2(p.x - h.x, p.z - h.z)); }); await frames(3);
  s = await until('he can still be heard from there', T, (x) => x.person && x.offered);

  // ---------------------------------------------------------------- a tale told by E, line by line
  step('a tale');
  const wp0 = await waypoint();
  // (who stands where when he presses E: said with the check, so a miss names its cause)
  const near = () => E(() => { const g = window.__preview.game._game, h = g.heroF0(), t = g.tales, c = g.c.heroControls, d = (p) => +Math.hypot(p.x - h.x, p.z - h.z).toFixed(1); return { hero: [+h.x.toFixed(1), +h.y.toFixed(1), +h.z.toFixed(1)], suta: t.person && [+t.person.pos.x.toFixed(1), +t.person.pos.y.toFixed(1), +t.person.pos.z.toFixed(1)], d: t.person && d(t.person.pos), round: t.person && [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const p = g.sceneOf(t.person.pos), V = p.constructor, f = new V(Math.sin(k * Math.PI / 4), 0, Math.cos(k * Math.PI / 4)); for (let l = 0.5; l <= 3; l += 0.5) if (g.c.wallAhead(p, f, l)) return l; return 9; }), stalls: g.economy && g.economy.stalls.map((x) => x.pos && d(x.pos)), town: t.spot && t.spot.town, blocked: t.blocked(), enc: !!(g.encounters && g.encounters.active), job: !!(g.jobs && g.jobs.offered), trig: !!g.triggers.offered, menu: !!(c && c.social && c.social.menu), ctx: c && c.ctx, mode: window.__preview.ui.mode(), prompt: (document.querySelector('.g-prompt') || {}).textContent, people: [...g.npcs.values()].filter((n) => n.pos && d(n.pos) < 5).map((n) => [n.npcId || n.id, d(n.pos)]) }; });
  const n0 = await near();
  await key('KeyE'); console.log('  E: ' + JSON.stringify({ before: n0, after: await near() }).slice(0, 1800));
  s = await until('the tale starts on E', T, (x) => !!x.telling && !!x.subtitle);
  check('the first tale is Nala\'s', s.telling.tale === 'nala', s.telling);
  const seen = [];
  for (let i = 0; i < 12; i++) {
    s = await T(); if (!s.telling) break;
    if (s.subtitle && !seen.includes(s.subtitle)) seen.push(s.subtitle);
    if (i === 3) await shot('2_tale_told', 'a line of the tale of Nala');
    await key('KeyE');
    await until('the next line', T, (x) => !x.telling || (x.subtitle && !seen.includes(x.subtitle)) || x.telling.line > i, 20000);
  }
  s = await until('the tale ends', T, (x) => !x.telling, 60000);
  check('the tale was told in several short lines (12 words or fewer)', seen.length >= 6 && seen.every((l) => words(l) <= 12), seen);
  check('the tale is heard (flag set)', s.heard.includes('nala') && s.next === 'savitri', s);
  const shown = await until('its side mission is shown as side work', () => E((id) => window.__preview.game.campaign().state().shown.includes(id), 'side_tale_half_cloth'), (x) => x === true, 30000);
  check('the tale mission opens after the tale', shown === true);
  const wp1 = await waypoint();
  check('the way mark goes to the one the tale named', !wp0 && !!wp1, { wp0, wp1 });

  // ---------------------------------------------------------------- the job post: list, minutes, tokens, way mark
  step('the job post');
  await post('goTo', 'market');
  let p = await until('the post at the market lane is near', P, (x) => x.near === 'market' && x.meshes.includes('market'));
  check('the post prompt says Read', /Read/.test(p.prompt || ''), p.prompt);
  check('both posts are on the map', p.blips.length === 2 && p.blips.every((b) => b.kind === 'post'), p.blips);
  await key('KeyE');
  p = await until('the post opens on E', P, (x) => x.open && x.rows && x.rows.length > 0);
  check('while the board is open the round button says Close (it said Use, and closed it)', p.prompt === 'Close', p.prompt);
  { const v = await E(() => { const c = document.querySelector('#hs-ui .hs-card'), was = c.classList.contains('on'); c.classList.add('on'); const o = getComputedStyle(c).visibility; c.classList.toggle('on', was); return o; }); check('the hero\'s card ("You are the Sainik") does not lie over the board', v === 'hidden', v); }
  check('at most four rows at once', p.rows.length <= 4, p.rows.length);
  check('every row has minutes and a house token', p.rows.every((r) => r.min > 0 && ['kuru', 'suta', 'nishada', 'temple'].includes(r.house)), p.rows);
  check('the tale\'s mission is on the post, first, with its minutes', p.rows[0] && p.rows[0].id === 'side_tale_half_cloth' && p.rows[0].min === 6 && p.rows[0].kind === 'tale' && p.rows[0].house === 'suta', p.rows[0]);
  check('side jobs are listed with their pay', p.all >= 3 && (p.rows.some((r) => r.kind === 'job' && r.pay) || p.all > 4), { all: p.all, rows: p.rows });
  const dom = await E(() => { const el = document.querySelector('[data-ui="job_post"]'); return el ? { rows: el.querySelectorAll('[data-ui="post_row"]').length, tokens: el.querySelectorAll('[data-ui="post_tokens"] [data-house]').length, text: el.innerText.slice(0, 400) } : null; });
  check('the post shows four house tokens and "About N min"', dom && dom.tokens === 4 && /About \d+ min/.test(dom.text), dom);
  await shot('3_job_post', 'the job post at the market: side work with minutes, pay and house tokens');
  if (p.all > 4) { await key('Digit5'); const p2 = await P(); check('More shows the next rows', p2.open && p2.rows.length > 0 && p2.rows[0].id !== p.rows[0].id, p2.rows); await key('Digit5'); }
  // Hindi
  await E(() => window.__preview.game._game.hud.setLang('hi'));
  await post('close'); await post('open', 'market');
  const hi = await E(() => { const el = document.querySelector('[data-ui="job_post"]'); return el ? el.innerText.slice(0, 300) : ''; });
  check('the post in Hindi', /[ऀ-ॿ]/.test(hi) && /लगभग/.test(hi), hi.slice(0, 120));
  await shot('3b_job_post_hi', 'the job post in Hindi');
  await E(() => window.__preview.game._game.hud.setLang('en'));
  await post('close'); await post('open', 'market');
  p = await P();
  const want = p.rows[0];
  await key('Digit1');
  p = await until('a row tapped closes the post', P, (x) => !x.open && x.picked);
  const wp2 = await waypoint();
  check('the row sets the way mark at its place', p.picked.id === want.id && wp2 && Math.abs(wp2.x - p.picked.km.x) < 1e-6 && Math.abs(wp2.y - p.picked.km.y) < 1e-6, { picked: p.picked, wp2 });
  // the gate post, and a tap with the mouse
  await post('goTo', 'gate');
  p = await until('the post at the west gate is near', P, (x) => x.near === 'gate' && x.meshes.includes('gate'));
  await key('KeyE');
  p = await until('the gate post opens', P, (x) => x.open && x.rows && x.rows.length > 0);
  await shot('4_gate_post', 'the job post at the west gate');
  // a phone in landscape: the post fits on the screen, every row's button is big enough to tap
  await page.setViewportSize({ width: 844, height: 390 }); await frames(3);
  const fit = await E(() => { const el = document.querySelector('[data-ui="job_post"]'); const r = el.getBoundingClientRect(); const rows = [...el.querySelectorAll('[data-ui="post_row"]')].map((b) => b.getBoundingClientRect().height);
    return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: innerWidth, h: innerHeight, minRow: Math.min(...rows) }; });
  check('on a phone the post fits the screen with rows of 44 px or more', fit.top >= 0 && fit.bottom <= fit.h && fit.left >= 0 && fit.right <= fit.w && fit.minRow >= 44, fit);
  await shot('4b_gate_post_phone', 'the job post on a phone in landscape');
  await page.setViewportSize({ width: 1280, height: 720 }); await frames(3);
  const box = await E(() => { const b = document.querySelectorAll('[data-ui="post_row"]')[1] || document.querySelector('[data-ui="post_row"]'); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: b.dataset.id }; });
  await page.mouse.click(box.x, box.y); await frames(2);
  p = await P();
  check('a click on a row marks it', !p.open && p.picked && p.picked.id === box.id, p.picked);

  // ---------------------------------------------------------------- the tale's mission: offered at its giver, passed by the autopilot
  step('the tale mission');
  await setHour(10);
  if (MID !== 'side_tale_half_cloth') await E((id) => { const t = window.__preview.game.tales(); const k = t.tales().find((x) => x.mission === id); if (k) t.hear(k.id); }, MID);
  const giver = await E(async (id) => { const g = window.__preview.game._game; const d = await g.campaign.load(id); return d ? d.giver.location : null; }, MID);
  await until('the mission is shown', () => E((id) => window.__preview.game.campaign().state().shown.includes(id), MID), (x) => x === true, 30000);
  await E((loc) => { const g = window.__preview.game._game; const at = g.locF0(loc); const q = g.onGround(g.free(at.clone(), 3, 0.4)); g.placeHero(q); }, giver);
  const st = () => E(() => window.__preview.game.state());
  let gs = await until('the mission is offered at its giver', st, (x) => x.offered === MID, 60000);
  check('offered with a Start prompt', gs.offered === MID, { offered: gs.offered });
  await shot('5_offer', `${MID}: offered at its giver`);
  const tok0 = (await P()).tokens;
  await key('KeyE');
  gs = await until('the mission starts', st, (x) => x.mission === 'stage', 60000);
  await E(() => window.__preview.game.autopilot({ simPerFrame: 1.5 }));
  const end = Date.now() + LIMIT_S * 1000 * SLOW;
  let ap = null;
  for (;;) {
    await sleep(700);
    ap = await E(() => window.__preview.game.autopilot().status());
    if (['passed', 'failed', 'softlock'].includes(ap.status)) break;
    if (report.errors.length) break;
    if (Date.now() > end) { ap.status = 'timeout'; break; }
  }
  check(`${MID} passes with the autopilot`, ap.status === 'passed', { status: ap.status, stage: ap.stage, why: ap.why, fails: ap.fails, choices: ap.choices, sim_s: ap.simSeconds });
  await E(() => { const a = window.__preview.game.autopilot(); a.configure({ on: false }); a.render(3); });
  await shot('6_passed', `${MID}: passed`);
  const tok1 = (await P()).tokens;
  const house = await post('houseOf', MID);
  check('a side job done gives a token of its house', tok1[house] === tok0[house] + 1, { house, tok0, tok1 });
  report.autopilot = { status: ap.status, stages: ap.stages, choices: ap.choices, sim_s: ap.simSeconds, notes: ap.notes };
} catch (e) {
  check('test ran', false, String(e && e.stack || e));
} finally {
  report.errors.length && check('no page errors', false, report.errors);
  if (!report.errors.length) check('no page errors', true);
  report.passed = report.checks.filter((c) => c.ok).length; report.failed = report.checks.filter((c) => !c.ok).length;
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  console.log(`${report.passed} passed, ${report.failed} failed -> ${path.join(OUT, 'report.json')}`);
  await browser.close(); server.close();
  process.exit(failed ? 1 : 0);
}
