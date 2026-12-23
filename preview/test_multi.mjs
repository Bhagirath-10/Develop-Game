// Playing together (the Sabha, docs/design/19-multiplayer.md): the server (server/sabha) run here on this computer,
// serving the page too, and three pages in one browser: A a desktop (1280 x 720), B a phone held sideways (800 x 360,
// touch), C a second desktop.  The world is drawn on each page only for its pictures (?draw=demand): the game's logic,
// the network and the menus run on as usual.
//   - A makes a room; B joins through the pause menu's "Play together" panel by taps (name, kingdom, the code); C joins;
//     everyone starts at the Sabha;
//   - they see each other move: A walks (keys), B draws A's Sainik where A is (interpolated), with his name;
//   - a bout at the arena by the rules of fair fight (dharma-yuddha): A asks, B taps Accept; a blow at B with his sword
//     put away is refused (adharma), C's blow into their bout is refused (one fights one), A's blows land until B falls,
//     A wins on every page; then a bout stopped by the sunset;
//   - cheats: C's speed hack is put back (A never sees him jump), C's fake hit from far off and his claim of money are
//     refused;
//   - the chariot race on the arena road: A and B ride, C rides faster than a horse can and is put out; the server's
//     finish order, the same on all three pages; B taps Ready;
//   - archery at the bird (A), a bandit raid begun at the Sabha (all three): the bandits drawn, they strike, A strikes back;
//   - the phone's line is cut in the raid: it comes back by itself, same purse and team (doc 21 Q6);
//   - C leaves; the others see him go.  No page error anywhere.
//   - the village and the carts (defend, escort) from start to pay by three pages that play for themselves: the third comes
//     late, one falls and is raised; everyone on the ground, the carts on the road; then once more, lost;
//   node preview/test_multi.mjs          (after: npm run build)    MULTI_PARTS=move,bout,wrestle,cheat,race,archery,riddle,raid,defend,escort (some only)
// Writes preview/out/multi/report.json and pictures; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { MOVE, SPEED, CALL } from '../server/sabha/rules.js';
import { startServer } from '../server/sabha/server.js';
import { knownParts } from './part_names.mjs'; knownParts('MULTI_PARTS', ['move', 'bout', 'wrestle', 'cheat', 'race', 'archery', 'riddle', 'raid', 'defend', 'escort']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', process.env.MULTI_OUT || 'multi');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOW = process.env.CI ? 3 : 1;
CALL.askS *= SLOW;       // (time to answer the chief: the pages of a slow machine see the card late)
const PARTS = (process.env.MULTI_PARTS || 'move,bout,wrestle,cheat,race,archery,riddle,raid,defend,escort').split(',');
const report = { started: new Date().toISOString(), checks: [], errors: [], shots: [] };
let failed = false;
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// the server: on this computer only, serving the built page, with the clock the tests may set
const server = await startServer({ port: 0, host: '127.0.0.1', siteDir: process.env.SITE_DIR || path.join(HERE, 'site'), dev: true });
const base = `http://127.0.0.1:${server.port}/`;
step(`Sabha on ${base}`);
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function open(name, opts, q) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(300000);
  page.on('pageerror', (e) => { report.errors.push(`${name}: ${e}`); console.log(`PAGE ERROR [${name}] ${e}`); });
  // the whole world, also from a phone pack that lists a part of it as still to download (src/ui/content.js)
  await page.route('**/assets/manifest.json*', async (r) => { const a = await r.fetch(), m = await a.json(); delete m.content; await r.fulfill({ response: a, json: m }); });
  await page.goto(`${base}?${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 500000 * SLOW });
  const err = await page.evaluate(() => window.__preview.errors.slice());
  check(`[${name}] page loaded`, err.length === 0 && !!(await page.evaluate(() => !!window.__preview.sabha)), err);
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 120000 * SLOW });
  // free roam (a test browser starts at the first mission's giver)
  await page.evaluate(() => { const g = window.__preview.game._game; try { g.runner.dialogue.stopAll(); if (g.runner.state === 'stage') g.runner.quit(); } catch { /* none */ } g.hud.failScreen(null); g.failInfo = null; });
  const P = { name, page, touch: !!opts.hasTouch };
  P.E = (fn, a) => page.evaluate(fn, a);
  P.S = (fn, a) => page.evaluate(([f, x]) => window.__preview.sabha[f](...(x || [])), [fn, a]);
  P.st = () => P.S('state');
  P.wait = (fn, arg, ms = 60000) => page.waitForFunction(fn, arg, { timeout: ms * SLOW }).then(() => true).catch(() => false);
  P.waitLog = (re, ms = 30000) => P.wait((r) => { const s = window.__preview.sabha.state(); return s.log.concat(s.netLog).some((x) => new RegExp(r).test(x)); }, re, ms);
  // the world is drawn only for the pictures (three software-drawn pages at once would starve each other)
  P.shot = async (file, note) => { await P.E(() => window.__preview.draw(3)); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { timeout: 240000 }).catch(() => {}); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); report.shots.push({ file: path.relative(HERE, f), note }); step(path.basename(f)); };
  P.hero = (fn) => page.evaluate(fn);
  return P;
}

const A = await open('desktop', { viewport: { width: 1280, height: 720 } }, 'q=low&draw=demand');
step('A loaded');
const B = await open('phone', { viewport: { width: 800, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, 'q=phone&draw=demand');
step('B loaded');
const C = await open('third', { viewport: { width: 960, height: 540 } }, 'q=low&draw=demand');
step('C loaded');

// ---------------------------------------------------------------- the room
const made = await A.S('enter', ['make', { name: 'Veer', kingdom: 'kuru', server: '' }]);
check('A makes a room (a five-letter code)', made.ok && /^[A-Z2-9]{5}$/.test(made.code), made);
const code = made.code;
await A.wait(() => window.__preview.sabha.state().snaps > 2);
const V = await A.S('venues');
let sa = await A.st();
check('A starts at the Sabha', d2(sa.me.p, V.sabha.at) < 25, { me: sa.me.p, sabha: V.sabha.at });

// B joins by taps on the phone: pause, Play together, name, kingdom, code, Join
await B.page.tap('.ui-pausebtn');
await B.wait(() => window.__preview.ui.mode() === 'pause');
await B.page.tap('[data-ui="together"]');
await B.page.waitForSelector('[data-ui="sabha_name"]', { timeout: 60000 * SLOW });
await B.page.fill('[data-ui="sabha_name"]', 'Bala');
await B.page.tap('[data-ui="sabha_k_matsya"]');
await B.page.fill('[data-ui="sabha_code"]', code.toLowerCase());
await B.shot('panel', 'the phone: Play together (name, kingdom, server, New room, the code, Join, the rules)');
const panel = await B.E(() => {
  const r = [...document.querySelectorAll('.sb-p button, .sb-p input')].map((e) => e.getBoundingClientRect()).filter((x) => x.width > 0);
  let over = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i], b = r[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) over++; }
  return { n: r.length, over, out: r.filter((x) => x.left < -1 || x.right > innerWidth + 1).length, kbd: document.querySelectorAll('.sb-p kbd').length };
});
check('the panel on a phone: nothing overlaps or runs off the screen, no key letters', panel.n >= 12 && panel.over === 0 && panel.out === 0 && panel.kbd === 0, panel);
await B.page.tap('[data-ui="sabha_join"]');
check('B joins by the code (taps)', await B.wait(() => window.__preview.sabha.state().on && window.__preview.ui.mode() === 'play', null, 60000), await B.st().then((s) => ({ on: s.on, code: s.code, log: s.log })));
const cj = await C.S('enter', ['join', { name: 'Chandra', kingdom: 'panchala', code, server: '' }]);
check('C joins by the code', cj.ok && cj.code === code, cj);
// a name refused: a story hero's
const bad = await C.E(() => window.__preview.sabha.state());
check('three players in the room, on every page', await A.wait(() => window.__preview.sabha.state().players.length === 3) && await B.wait(() => window.__preview.sabha.state().players.length === 3), { A: (await A.st()).players.map((p) => p.name), C: bad.players.length });
const ids = { A: made.id, B: (await B.st()).id, C: cj.id };

if (PARTS.includes('move')) {
  // ---------------------------------------------------------------- see each other move
  await B.wait((id) => { const s = window.__preview.sabha.state(); return s.others.some((o) => o.id === id && o.rig); }, ids.A, 120000);
  const before = (await A.st()).me.p;
  await A.page.keyboard.down('KeyW'); await A.wait((q) => { const p = window.__preview.sabha.state().me.p; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 3; }, before, 45000); await A.page.keyboard.up('KeyW');       // (a slow machine draws a frame in seconds)
  await sleep(800);
  const after = (await A.st()).me.p;
  check('A walked (keys)', d2(before, after) > 2, { moved: d2(before, after) });
  const seen = await B.wait(([id, p]) => { const d = window.__preview.sabha.drawn(id); return d && Math.hypot(d.x - p[0], d.y - p[1]) < 0.8; }, [ids.A, after], 30000);
  const drawn = await B.S('drawn', [ids.A]);
  check('B draws A where A is (within 0.8 m) with his body', seen && drawn && drawn.rig, { drawn, after });
  const tag = await B.E(() => [...document.querySelectorAll('.sb-tag')].map((t) => ({ text: t.textContent, vis: t.style.visibility !== 'hidden' })));
  check("A's name over his head on B's screen", tag.some((t) => t.text === 'Veer'), tag);
  await B.shot('sees_a', "the phone sees A's Sainik (Kuru colours) and his name");
  await A.shot('sabha', 'the desktop at the Sabha with B and C');
}

if (PARTS.includes('bout')) {
  // ---------------------------------------------------------------- a bout at the arena by the rules of fair fight
  for (const P of [A, B, C]) await P.S('travel', ['arena']);
  for (const P of [A, B, C]) await P.waitLog('fix travel', 30000);
  await sleep(2500);
  const L = V.arena.line;
  const pa = [L[0], L[1] + 3], pb = [L[0], L[1] + 4.1], pc = [L[0] + 1.1, L[1] + 4.1];
  await A.S('standAt', [pa, pb]); await B.S('standAt', [pb, pa]); await C.S('standAt', [pc, pb]);
  await sleep(1500);
  await A.S('challenge', [ids.B, 'sword']); const asked1 = Date.now();
  check('B is asked (a card with Accept and Decline)', await B.wait(() => !!document.querySelector('.sb-ask.on [data-ui="sabha_accept"]'), null, 30000));
  await B.shot('asked', 'the phone: a bout is asked');
  await B.page.tap('[data-ui="sabha_accept"]');
  check('the bout begins on both pages, judged by Drona in the arena', await A.wait(() => !!window.__preview.sabha.state().bout) && await B.wait(() => !!window.__preview.sabha.state().bout), (await A.st()).bout);
  await A.S('face', [pb]); await B.S('face', [pa]);
  // B puts his sword away: A's blow is adharma
  await B.hero(() => window.__preview.hero._h.weapons.holster());
  await sleep(1200);
  await A.hero(() => { const h = window.__preview.hero._h; h.weapons.choose('sword'); });
  await sleep(600);
  await A.hero(() => window.__preview.hero._h.melee.light());
  check('a blow at a man with his sword put away is refused (adharma)', await A.waitLog('no hit adharma_unarmed', 30000), (await A.st()).log);
  check("B's prana is whole and he is told", (await B.st()).me.hp === 100 && await B.waitLog('adharma', 10000));
  // C strikes into their bout
  await C.hero(() => { const h = window.__preview.hero._h; h.weapons.choose('sword'); });
  await sleep(600); await C.hero(() => window.__preview.hero._h.melee.light());
  check("C's blow into the bout is refused (one fights one)", await C.waitLog('no hit adharma_one', 30000), (await C.st()).log);
  // B takes up his sword; A's blows land until he falls
  await B.hero(() => window.__preview.hero._h.weapons.choose('sword'));
  await sleep(1200);
  let n = 0;
  while (n++ < 40 && (await A.st()).bout) {
    if ((await A.st()).bout?.till) { if (!report.round) { report.round = 1; await B.shot('round', 'the phone between two rounds: the score, the seconds left'); } await sleep(700); continue; }
    await A.S('face', [pb]);
    await A.hero(() => window.__preview.hero._h.melee.heavy());
    await A.wait(() => !window.__preview.hero._h.melee.attack, null, 20000);
    await sleep(900);
    if (n === 2) await B.shot('bout', 'the phone in the bout: the two prana bars, Drona\'s line');
  }
  const hb = await B.st();
  check('the bout is best of three: a round, a breath, the next round', await A.waitLog('banner You won the round', 5000) && await A.waitLog('banner Round 2', 5000));
  check('A wins the bout on every page; B fell (spared)', await A.waitLog('banner You won the bout', 30000) && await B.waitLog('banner You lost the bout', 30000), { A: (await A.st()).log.slice(-6), B: hb.log.slice(-6) });
  // the "Again" button stays 20 s; a picture alone can take longer on a slow machine, so here it stays longer
  for (const P of [A, B]) await P.E(() => { const a = window.__preview.game._game.sabha.again; if (a) a.till += 600000; });
  await A.shot('won', 'the desktop: You won the bout');
  check('B rises after the bout', await B.wait(() => window.__preview.sabha.state().me.st === 'ok' && window.__preview.sabha.state().me.hp === 100, null, 30000));
  // once more: the button on the phone, no wait of 30 s for two who have just fought
  check('the phone offers "Again"', await B.wait(() => !!document.querySelector('[data-ui="sabha_again"]'), null, 15000));
  await B.shot('again', 'the phone after the bout: Again');
  await B.page.tap('[data-ui="sabha_again"]'); check('A is asked again at once', await A.wait(() => !!window.__preview.sabha.state().ask, null, 15000), { s: (Date.now() - asked1) / 1000 });
  await A.S('answer', [false]); await sleep(1500);
  await sleep(Math.max(0, 31000 - (Date.now() - asked1)));
  await A.S('challenge', [ids.B, 'wrestle']); await B.wait(() => !!window.__preview.sabha.state().ask, null, 30000); await B.S('answer', [true]);
  await A.wait(() => !!window.__preview.sabha.state().bout, null, 30000);
  if (PARTS.includes('wrestle')) {
    // the ring of earth: a heavy blow drives B back on his own page
    await A.S('standAt', [pa, pb]); await B.S('standAt', [pb, pa]); await sleep(1200);
    const b0 = (await B.st()).me.p; await A.hero(() => window.__preview.hero._h.melee.heavy());
    await B.wait((q) => { const p = window.__preview.sabha.state().me.p; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.8; }, b0, 20000); await sleep(600);
    const b1 = (await B.st()).me.p; check('wrestling: a heavy blow drives the other back', d2(b0, b1) > 0.8 && d2(pa, b1) > d2(pa, b0), { b0, b1, log: (await A.st()).log.slice(-4) });
    await A.shot('wrestle', 'the desktop: wrestling in the ring');
  }
  await A.S('send', [{ t: 'dev', hour: 17.99 }]);
  check('the sun sets: the bout stops on both pages, no one wins', await A.waitLog('banner Sunset', 30000) && await B.waitLog('banner Sunset', 30000) && !(await A.st()).bout);
  await B.shot('sunset', 'the phone: sunset, the bout stops');
  await A.S('send', [{ t: 'dev', hour: 9 }]);
}

if (PARTS.includes('cheat')) {
  // ---------------------------------------------------------------- cheats are refused
  await sleep(1500);
  const c0 = (await C.st()).me.p;
  const far = [c0[0] + 400, c0[1]];
  // A watches where he draws C: never further from where C stood than a sprint's held budget (C claims 100 m)
  const watch = A.E(([id, c]) => { window.__maxJump = 0; window.__jumpT = setInterval(() => { const d = window.__preview.sabha.drawn(id); if (!d) return; window.__maxJump = Math.max(window.__maxJump, Math.hypot(d.x - c[0], d.y - c[1])); }, 100); }, [ids.C, c0]);
  await watch;
  const tHack = Date.now();
  C.S('drive', [[far], 40, 'foot']);
  await sleep(2500);
  await C.S('stopDrive');
  const hackS = (Date.now() - tHack) / 1000;
  // the most the server lets anyone on foot go: its budget, 125 % of a sprint (+0.5 m/s), plus the 1.5 s it holds
  const allowed = (SPEED.foot * MOVE.k + MOVE.plus) * (hackS + MOVE.holdFarS) + 2, claimed = 40 * hackS;
  await sleep(1500);
  const cs = await C.st();
  const jump = await A.E(() => { clearInterval(window.__jumpT); return window.__maxJump; });
  check("C's speed hack (40 m/s) is put back by the server: no further than a sprint's budget", cs.fixes > 3 && cs.lastFix && cs.lastFix.why === 'speed' && d2(cs.me.p, c0) <= allowed && d2(cs.me.p, c0) < claimed / 2, { fixes: cs.fixes, moved: d2(cs.me.p, c0), allowed, claimed });
  check('A never sees C further than that budget', jump <= allowed, { jump, allowed });
  await C.S('send', [{ t: 'hit', target: ids.A, kind: 'heavy', dmg: 999 }]);
  check("C's fake blow at A from far off is refused", await C.waitLog('no hit (far|fast)', 15000), (await C.st()).log.slice(-4));
  await C.S('send', [{ t: 'earn', n: 1000 }]);
  check("C's claim of money is refused; his purse stays", await C.waitLog('no earn unknown', 15000) && (await C.st()).purse === 0);
}

if (PARTS.includes('race')) {
  // ---------------------------------------------------------------- the chariot race: one finish order from the server
  await sleep(10500);           // the travel's pause
  for (const P of [A, B, C]) await P.S('travel', ['race']);
  for (const P of [A, B, C]) await P.waitLog('fix travel', 30000);
  await sleep(2000);
  const S = V.race.start, P = V.race.post;
  // by his own keys, not by the test's hand: the track is ground he can go on
  const s0 = (await A.st()).me.p; await A.page.keyboard.down('KeyW');
  check('he can walk at the start line (keys)', await A.wait((q) => { const p = window.__preview.sabha.state().me.p; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 4; }, s0, 45000)); await A.page.keyboard.up('KeyW');
  await Promise.all([A.S('drive', [[[S[0] - 6, S[1] + 10]], 3, 'horse']), B.S('drive', [[[S[0], S[1] + 10]], 3, 'horse']), C.S('drive', [[[S[0] + 6, S[1] + 10]], 3, 'horse'])]);
  for (const Q of [A, C]) await Q.S('joinRace');
  await B.S('joinRace');
  check('the race lobby: Ready on the phone', await B.wait(() => !!document.querySelector('[data-ui="sabha_ready"]'), null, 30000));
  await A.S('ready'); await C.S('ready');
  await B.page.tap('[data-ui="sabha_ready"]');
  check('the conch: the race starts on all pages', await A.waitLog('race_go', 30000) && await B.waitLog('race_go', 30000) && await C.waitLog('race_go', 30000));
  const lane = (x) => [[S[0] + x, P[1] + 4], [S[0] + x, S[1] + 15]];
  const rides = [A.S('drive', [lane(-6), 11.5, 'horse']), B.S('drive', [lane(0), 10, 'horse']), C.S('drive', [lane(6), 25, 'horse'])];
  await sleep(20000);
  await B.shot('race', 'the phone in the race');
  await Promise.all(rides);
  const ok = await A.wait(() => !!window.__preview.sabha.state().result, null, 60000);
  const res = await Promise.all([A, B, C].map((Q) => Q.st().then((s) => s.result)));
  // (who of the two is the faster is the machine's: the page with fewer pictures a second rides slower)
  check('the race ends with the server\'s order, the shorter time first: A and B; C (too fast) is out', ok && res[0] && res[0].order.length === 2 && res[0].order[0].t <= res[0].order[1].t && res[0].order.map((o) => o.id).sort().join() === [ids.A, ids.B].sort().join(), res[0]);
  check('every page shows the same order', res.every((r) => r && JSON.stringify(r.order) === JSON.stringify(res[0].order)), res.map((r) => r && r.order.map((o) => o.id)));
  check('C was put out of the race for riding faster than a horse', await C.waitLog('race_out', 5000));
  check('A is paid from the room\'s purse', (await A.st()).purse >= 4);
  await A.shot('race_end', 'the desktop: the race won');
  for (const Q of [A, B, C]) await Q.S('stopDrive');
}

if (PARTS.includes('archery')) {
  // ---------------------------------------------------------------- archery at the bird
  await sleep(10500);
  await A.S('travel', ['arena']); await A.waitLog('fix travel', 30000); await sleep(1500);
  await A.S('standAt', [V.arena.line, V.arena.bird]); await sleep(1500);
  await A.S('joinArchery'); await A.wait(() => !!window.__preview.sabha.state().arch, null, 30000);
  await A.S('ready');
  check('the archery begins (Drona: only the eye)', await A.waitLog('banner Look only', 30000));
  for (let i = 0; i < 9; i++) { await A.S('shootBird', [i === 4 ? 0.45 : 0]); await sleep(1500 * SLOW); if (i === 6) await A.shot('archery', 'the desktop: the bird swings, the score'); }
  const ok = await A.wait(() => !!(window.__preview.sabha.state().result && window.__preview.sabha.state().result.kind === 'archery'), null, 60000);
  const r = (await A.st()).result;
  // aimed at where the bird will be: page and server see it in the same place
  check('the server scored the nine arrows, the bird still and swinging', ok && r.order[0].score >= 75 && r.order[0].score < 90, r);
}

if (PARTS.includes('riddle')) {
  // ---------------------------------------------------------------- riddles in the Sabha
  if (PARTS.length > 1) await sleep(10500);
  for (const P of [A, B, C]) await P.S('travel', ['sabha']); await sleep(2500);
  await A.S('joinRiddle');
  check('the phone near is offered to join', await B.wait(() => !!document.querySelector('[data-ui="sabha_call"]'), null, 20000));
  await B.shot('call', 'the phone: Join the riddles');
  await B.page.tap('[data-ui="sabha_call"]'); await B.wait(() => !!document.querySelector('[data-ui="sabha_ready"]'), null, 20000);
  await A.S('ready'); await B.page.tap('[data-ui="sabha_ready"]');
  check('the first riddle on both pages', await B.wait(() => window.__preview.sabha.state().riddle?.phase === 'ask' && document.querySelectorAll('.sb-ra button').length === 4) && await A.wait(() => window.__preview.sabha.state().riddle?.phase === 'ask'));
  await B.shot('riddle', 'the phone: a riddle, four answers');
  await B.page.tap('[data-ui="sabha_ans_1"]').catch(() => {}); await A.S('answerRiddle', [0]);
  await B.wait(() => window.__preview.sabha.state().riddle?.phase === 'show', null, 20000); await B.shot('riddle_answer', 'the phone: the right answer in gold');
  await B.E(() => window.__preview.game._game.hud.setLang('hi')); await B.wait(() => window.__preview.sabha.state().riddle?.phase === 'ask', null, 20000); await B.shot('riddle_hi', 'the phone: a riddle in Hindi'); await B.E(() => window.__preview.game._game.hud.setLang('en'));
  let g = 0; while (g++ < 60 && (await A.st()).riddle) { const s = await A.st(); if (s.riddle?.phase === 'ask' && s.riddle.mine < 0) { await A.S('answerRiddle', [g % 4]); await B.S('answerRiddle', [(g + 1) % 4]); } await sleep(700); }
  const ra = (await A.st()).result, rb = (await B.st()).result;
  check('seven riddles to the end: the same points on both pages', ra && ra.kind === 'riddle' && JSON.stringify(ra.order) === JSON.stringify(rb && rb.order), ra);
}

if (PARTS.includes('raid')) {
  // ---------------------------------------------------------------- a bandit raid, begun at the Sabha
  await sleep(10500);
  for (const P of [A, B, C]) await P.S('travel', ['sabha']);
  for (const P of [A, B, C]) await P.waitLog('fix travel', 30000);
  await sleep(1500);
  await A.S('startWork', ['raid']);
  check('the raid begins for all three (they stood in the Sabha)', await A.wait(() => !!window.__preview.sabha.state().work) && await B.wait(() => !!window.__preview.sabha.state().work) && await C.wait(() => !!window.__preview.sabha.state().work));
  await A.wait(() => !!document.querySelector('[data-ui="sabha_to_work"]'), null, 20000);
  check('the phone is offered to go there', await B.wait(() => !!document.querySelector('[data-ui="sabha_to_work"]'), null, 20000)); await B.page.tap('[data-ui="sabha_to_work"]');
  for (const P of [A, C]) await P.S('travel', ['raid']);
  const drawn = await A.wait(() => { const s = window.__preview.sabha.state(); return s.bandits.length >= 3; }, null, 60000);
  check('the bandits are there (the server\'s)', drawn, (await A.st()).bandits);
  check('the bandits strike', await A.wait(() => window.__preview.sabha.state().netLog.includes('hurt'), null, 60000 * 2));
  const bs = (await A.st()).bandits.filter((b) => b.st === 'fight');
  if (bs.length) {
    const me = (await A.st()).me.p; bs.sort((x, y) => d2(me, x.p) - d2(me, y.p)); const b = bs[0];
    await A.S('standAt', [[b.p[0] - 1, b.p[1]], b.p]); await sleep(400);
    await A.hero(() => window.__preview.hero._h.weapons.choose('sword'));
    for (let i = 0; i < 4; i++) { const s = (await A.st()).bandits.find((x) => x.id === b.id); if (s) { await A.S('standAt', [[s.p[0] - 1, s.p[1]], s.p]); } await A.hero(() => window.__preview.hero._h.melee.light()); await sleep(1300); }
    check("A's blows land on a bandit (the server's word)", await A.wait(() => window.__preview.sabha.state().netLog.includes('hit'), null, 30000), (await A.st()).log.slice(-6));
  }
  // doc 21 Q6: the phone's line is cut in the middle of the work; it comes back by itself, same purse and team
  const pb0 = await B.st();
  await B.S('cutLine');
  check('B loses the line: the others see him go away', await A.wait((id) => !window.__preview.sabha.state().players.some((p) => p.id === id), ids.B, 20000));
  const tCut = Date.now();
  // (an earlier part cut a line too: only a return after THIS cut counts)
  const back = await B.wait(() => { const st = window.__preview.sabha.state(), at = (w) => st.log.findLastIndex((l) => l.startsWith(w)); return st.on && at('closed') >= 0 && at('resume') > at('closed'); }, null, 30000);
  const pb1 = await B.st();
  check('B is back by itself within 10 s: the same id, purse and team (doc 21 Q6)', back && Date.now() - tCut < 10000 * SLOW && pb1.id === ids.B && pb1.purse === pb0.purse && pb1.work && pb1.work.kind === 'raid',
    { s: Math.round((Date.now() - tCut) / 1000), id: pb1.id, purse: [pb0.purse, pb1.purse], work: pb1.work, log: pb1.log.slice(-5) });
  check('the others see him again', await A.wait((id) => window.__preview.sabha.state().players.some((p) => p.id === id), ids.B, 20000));
  await A.shot('raid', 'the desktop: the bandit raid at the great banyan');
  await B.shot('raid', 'the phone: the bandit raid');
  // the second wave holds a herdsman: he kneels tied, two untie him, he gets up and runs home
  const RC = server.rooms.get(code).contract, free = () => [...RC.jobs.values()].find((j) => j.kind === 'free'), none = () => { RC.bandits.clear(); RC.more = null; };
  for (let i = 0; i < 100 && RC.wave < 2; i++) { none(); RC.restT = 1; await sleep(100); }
  await A.waitLog('banner They hold a herdsman', 20000); none(); RC.restT = Date.now() + 1e9; const j = free(); check('the second wave holds a herdsman', !!j, { wave: RC.wave });
  if (j) {
    await A.S('standAt', [[j.p[0] - 4, j.p[1] - 2], j.p]); await B.S('standAt', [[j.p[0] + 3.5, j.p[1] + 1], j.p]);
    check('he is there on the pages, on the ground', await A.wait(() => window.__preview.game._game.sabha.hands.info().jobs.some((x) => x.kind === 'free' && x.rig), null, 60000) && await A.E(() => { const S = window.__preview.game._game.sabha, o = [...S.hands.jobs.values()].find((x) => x.kind === 'free').obj.position; return Math.abs(o.y - S.world.heightAt(o, false)) < 0.1; }));
    await sleep(800); await A.shot('raid_herdsman', 'the desktop: the herdsman tied'); await B.shot('raid_herdsman', 'the phone: the herdsman tied');
    await A.S('standAt', [[j.p[0] - 1.4, j.p[1]], j.p]); await B.S('standAt', [[j.p[0] + 1.4, j.p[1]], j.p]);
    check('two untie him: he is free, and he goes', await A.wait(() => window.__preview.sabha.state().netLog.includes('freed'), null, 40000)); await sleep(1500); await A.shot('raid_freed', 'the desktop: he is free');
    check('nothing of him is left', await A.wait(() => { const i = window.__preview.game._game.sabha.hands.info(); return !i.jobs.length && !i.leaving; }, null, 40000));
  }
  for (const P of [A, B, C]) await P.S('send', [{ t: 'quit' }]);
}

// ---------------------------------------------------------------- the village and the carts, from start to pay and once lost
// The pages play by themselves (pilot): each hero runs by his own keys, turns, strikes, rolls away and kneels with the game's
// own moves, as a player would; the server is asked only to look on.  mode: fight | stand (where he is, no guard) | off (away
// from the carts or the store, no fight) | raise (to the fallen friend) | none.
const PILOT = (name) => {
  if (window.__pilot) return; const P0 = (window.__pilot = { mode: 'none', yes: true, asked: 0, beats: 0, hits: 0, rolls: 0 });
  const g = window.__preview.game._game, S = g.sabha, h = S.h, st = S.state, held = {}, seen = new Set(), n = { desktop: 0, phone: 1, third: 2 }[name];
  const key = (c, on) => { if (!!held[c] === on) return; held[c] = on; window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, bubbles: true })); };
  const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const halt = () => { key('KeyW', false); key('ShiftLeft', false); };
  // to a place: he looks that way and runs (keys)
  const go = (q, near, run) => { const me = S.myMetres(), d = d2(me, q); if (d <= near) { halt(); return true; }
    // round the store, not against its wall
    const T = S.net.thing; if (T && T.kind === 'store' && d > 2.5) { const u = [(q[0] - me[0]) / d, (q[1] - me[1]) / d], w = [T.p[0] - me[0], T.p[1] - me[1]], k = w[0] * u[0] + w[1] * u[1], x = w[0] * u[1] - w[1] * u[0]; if (k > 0 && k < d && Math.abs(x) < 3.2) { const s = x > 0 ? -1 : 1; q = [T.p[0] + u[1] * s * 4, T.p[1] - u[0] * s * 4]; } } st.camYaw = Math.atan2(q[0] - me[0], -(q[1] - me[1])); key('KeyW', true); key('ShiftLeft', !!run || d > 7); return false; };
  const face = (q) => { const me = S.myMetres(); st.yaw = st.camYaw = Math.atan2(q[0] - me[0], -(q[1] - me[1])); };
  const last = (b) => (b.buf.length ? b.buf[b.buf.length - 1].p : null);
  window.__pilotT = setInterval(() => {
    P0.beats++; if (!S.on || !S.work || P0.mode === 'none' || S.me.st !== 'ok') { halt(); return; }
    const me = S.myMetres(), th = S.net.thing, home = th ? th.p : Array.isArray(S.work.at[0]) ? S.work.at[0] : S.work.at;
    if (P0.mode === 'off') { const a = n * 2.1 + 0.4; go([home[0] + Math.cos(a) * 22, home[1] + Math.sin(a) * 22], 2, true); return; }
    // their chief calls him out: a breath, then he says yes with the card's button (or no)
    if (S.ask && S.ask.kind === 'call') { halt(); const card = document.querySelector('.sb-ask.on [data-ui="sabha_accept"]'); if (card) P0.card = true; P0.asked = P0.asked || Date.now(); if (Date.now() - P0.asked > 5000) { P0.asked = 0; const b = document.querySelector(`[data-ui="${P0.yes ? 'sabha_accept' : 'sabha_decline'}"]`); if (b) b.click(); } return; } P0.asked = 0;
    const D = S.net.duel, mine = !!D && D.on && D.to === S.net.id;
    const bs = [...S.net.bandits.values()].filter((b) => last(b) && (!D || (D.on && (b.id === D.chief) === mine))), near = (l) => l.sort((x, y) => d2(last(x), me) - d2(last(y), me))[0];
    const down = [...S.net.buf].filter(([id, b]) => id !== S.net.id && b.length && b[b.length - 1].st === 'down').map(([, b]) => b[b.length - 1].p).sort((x, y) => d2(x, me) - d2(y, me))[0];
    if (P0.mode === 'raise' && down) { if (go(down, 1.4, true)) face(down); return; }
    // the bait: he goes among them and stands there, no guard, no blow
    if (P0.mode === 'stand') { const b = near(bs.filter((x) => x.st === 'fight' && x.kind !== 'torch')); if (b) { if (go(last(b), 2, true)) face(last(b)); } else halt(); return; }
    if (h.weapons.current !== 'sword' || !h.weapons.drawn) { if (!h.melee.attack) h.weapons.choose('sword'); }
    const now = S.net.serverNow(), at = bs.find((b) => b.st === 'fight' && b.act === 'wind' && d2(last(b), me) < 2.6 && !seen.has(b.id + b.actT) && now - b.actT > 250);
    if (at) { seen.add(at.id + at.actT); if (Math.random() < 0.65) { const q = last(at); halt(); h.melee.startDodge(st.pos.clone().set(me[0] - q[0], 0, -(me[1] - q[1]))); P0.rolls++; return; } }
    const foe = near(bs.filter((b) => b.st === 'fight' && d2(last(b), home) < 60 && (b.kind === 'torch' || !bs.some((x) => x.st === 'fight' && x.kind === 'torch')))), kneel = near(bs.filter((b) => b.st === 'yielded'));
    // in the ring: he keeps off its edge; else his hands where they are needed (the phone's player first at the fires)
    if (mine && d2(me, D.at) > D.r - 1.2) { go(D.at, 1.5); return; }
    const jobs = mine ? [] : [...S.net.jobs.values()], pot = (S.net.mine() || {}).pot, fire = jobs.find((j) => j.kind === 'fire'), job = pot && fire ? fire : jobs.find((j) => j.kind === 'wheel' || (j.kind === 'free' && (n === 1 || d2(j.p, me) < 8))) || (fire && n === 1 ? jobs.find((j) => j.kind === 'well') : null);
    if (job && (!foe || d2(last(foe), me) > (pot ? 2 : 4) || (S.net.mine() || {}).busy)) { if (go(job.p, job.kind === 'fire' ? 1.6 : job.kind === 'free' ? 1.5 : 2.4, true)) face(job.p); return; }
    if (D && !D.on) { halt(); return; }
    if (down && !mine && d2(down, me) < 15 && (!foe || d2(last(foe), me) > 4)) { if (go(down, 1.4, true)) face(down); return; }
    if (kneel && !mine && d2(last(kneel), me) < 25 && (!foe || d2(last(foe), me) > 6)) { if (go(last(kneel), 1.3)) face(last(kneel)); return; }
    if (!foe) { const a = n * 2.1 + 0.4, r = th && th.kind === 'store' ? 4.5 : 3.5; go([home[0] + Math.cos(a) * r, home[1] + Math.sin(a) * r], 1.2); return; }
    const q = last(foe); if (!go(q, 1.7, true)) return;
    face(q); if (!h.melee.attack && !h.melee.dodge && h.melee.flinch <= 0) { if (Math.random() < 0.3) h.melee.heavy(); else h.melee.light(); P0.hits++; }
  }, 70);
};
// what stands wrongly on a page now: a man, a bandit, the carts or the store in the earth, in the air, in a wall or a tree
const PROBE = () => {
  const g = window.__preview.game._game, S = g.sabha, W = S.world, P = S.people, out = [], me = S.state.pos, r = (x) => Math.round(x * 100) / 100; let n = 0;
  const y = (x, z) => W.heightAt(me.clone().set(x, 0, z), false), top = (x, z) => W.heightAt(me.clone().set(x, 0, z), true);
  const on = (what, o, up = 0.25) => { n++; const a = y(o.x, o.z); if (a === null) { out.push(what + ': no ground'); return; } const t = top(o.x, o.z); if (o.y < a - 0.12) out.push(`${what}: ${r(a - o.y)} m in the earth`); else if (o.y > Math.max(a, t ?? a) + up) out.push(`${what}: ${r(o.y - a)} m in the air`); if (t !== null && t - a > 0.6 && !(t - a > 2.2 && [[1, 0], [0, 1], [-1, 0], [0, -1]].filter(([q, z]) => S.h.wallAhead(o, me.clone().set(q, 0, z), 0.4)).length < 3)) out.push(`${what}: in a wall (${S.world.toWorldKm(o).x.toFixed(4)}, ${S.world.toWorldKm(o).y.toFixed(4)})`);       // (a roof's edge or a gate over his head is no wall: he stands free on two sides)
    if (S.h.treeAt(o, -0.1)) out.push(what + ': in a tree'); };
  if (!S.h.moves.air) on('he himself', me, 0.4);
  for (const a of P.avatars.values()) if (a.rig && a.y !== null) on(a.name, a.obj.position, 0.6);
  for (const d of P.dasyus.values()) if (d.rig && d.y !== null) on('a bandit (' + d.kind + ')', d.obj.position);
  const th = P.things.thing; let wheels = null;
  if (th) {
    const o = th.obj; on(th.kind, o.position); o.updateMatrixWorld(true);
    // the cart's wheels and the beasts' feet, the store's edge: each against the ground under it
    const pts = th.kind === 'cart' ? [[0.8, 0], [-0.8, 0], [0.56, 2.36], [-0.56, 2.36]] : [[1.9, 0], [-1.9, 0], [0, 1.9], [0, -1.9]];
    wheels = pts.map(([x, z]) => { const v = me.clone().set(x, 0, z).applyMatrix4(o.matrixWorld), a = y(v.x, v.z); return a === null ? null : r(v.y - a); });
    const e = o.position, f = th.yaw || 0, inside = (v) => (th.kind === 'store' ? Math.hypot(v.x - e.x, v.z - e.z) < 1.95 : [-0.8, 0.3, 1.4, 2.5].some((k) => Math.hypot(v.x - e.x - Math.sin(f) * k, v.z - e.z - Math.cos(f) * k) < 0.8));
    if (inside(me)) out.push('he himself: inside the ' + th.kind); for (const d of P.dasyus.values()) if (d.rig && d.st === 'fight' && inside(d.obj.position)) out.push('a bandit: inside the ' + th.kind);
    const cam = S.camera.position; if (th.kind === 'store' && Math.hypot(cam.x - e.x, cam.z - e.z) < 2 && cam.y < e.y + 2.5) out.push(`the camera: inside the store (${r(Math.hypot(cam.x - e.x, cam.z - e.z))} m from its middle, he ${r(Math.hypot(me.x - e.x, me.z - e.z))} m, ${S.state.view || ''})`);
    if (wheels.some((w) => w === null || w < -0.2 || w > 0.2)) out.push(`${th.kind}: its feet are off the ground by ${wheels}`);
  }
  for (const x of S.hands.jobs.values()) if (x.kind !== 'wheel' && !x.run && (x.kind !== 'free' || x.rig)) on('job ' + x.kind, x.obj.position, 0.3);
  return { bad: out, n, wheels, bandits: P.dasyus.size, thing: th ? { kind: th.kind, at: S.net.thing && S.net.thing.p } : null };
};
async function coop(kind) {
  const room = server.rooms.get(code), K = kind === 'escort' ? 'cart' : 'store', all = [A, B, C], T0 = Date.now();
  const mode = (P, m) => P.E((x) => { window.__pilot.mode = x; }, m), work = () => room.contract, thing = () => work() && (work().cart || work().store);
  const bads = new Map(), once = new Map(); let looks = 0, seenMost = 0;          // (in the air: at two looks; one alone, of 4385, is a man on his way down from a step)
  // the pictures of the great moments, each once, when the server says it is so
  const by = (id) => ({ [ids.A]: A, [ids.B]: B, [ids.C]: C })[id], job = (k, n = 0) => work() && [...work().jobs.values()].find((j) => j.kind === k && j.k >= n), taken = new Set(), saw = {};
  const MOMENTS = {
    call: () => { const D = work() && work().call; return D && !D.on && by(D.to); }, duel: () => { const D = work() && work().call; return D && D.on && room.now() - D.onT > 2500 && by(D.to); }, duel_seen: () => { const D = work() && work().call; return D && D.on && taken.has('duel') && (D.to === ids.A ? B : A); },
    wheel: () => job('wheel', 0.15) && B, fire: () => job('fire') && A, pot: () => { const p = [...room.players.values()].find((x) => x.pot); return p && by(p.id); }, free: () => job('free', 0.1) && B, pour: () => { const f = job('fire'), p = f && [...room.players.values()].find((x) => x.pot && d2(x.p, f.p) < 6); return p && by(p.id); },
  };
  const moments = async () => { for (const [k, f] of Object.entries(MOMENTS)) { if (taken.has(k)) continue; const P = f(); if (!P) continue;
    // the fire: once it burns full on that page, in its view
    if (k === 'fire' && !await P.E(() => { const S = window.__preview.game._game.sabha, j = [...S.hands.jobs.values()].find((x) => x.fire && x.fire.t >= 1); if (!j) return false; const v = j.obj.position.clone().setY(j.obj.position.y + 1).project(S.camera); return v.z < 1 && Math.abs(v.x) < 0.8 && Math.abs(v.y) < 0.8; })) continue;
    // the duel can be short: what he who fights and one who looks on see is read at the same moment, then the pictures are taken
    const read = (Q) => Q.E(() => ({ ...window.__preview.game._game.sabha.hands.info(), ask: !!document.querySelector('.sb-ask.on') })); taken.add(k);
    if (k === 'duel') [saw.duel, saw.duel_seen] = await Promise.all([read(P), read(P === A ? B : A)]); else if (k !== 'duel_seen') saw[k] = await read(P);
    await P.shot(`${kind}_${k}`, k); } };
  // this part must show how a WON work ends, also where three pages share one slow machine and strike late: the store and the carts
  // hold out (how often a work is won is measured with a hundred games of the server's bots: server/sabha/test/sim.mjs)
  const keep = () => { const o = thing(); if (o && o.hp < o.max * 0.4) o.hp = o.max * 0.4;
    // the duel waits for the pictures: the chief does not strike before both pages were looked at (15 s at the most)
    const D = work() && work().call, ch = D && D.on && work().bandits.get(D.chief); if (ch && !taken.has('duel_seen') && room.now() - D.onT < 15000 * SLOW) ch.readyT = Math.max(ch.readyT, room.now() + 1500); };
  // the chief stays on his feet and calls again till the duel was seen
  // low in prana: some back, but not in the duel nor for him who stands among them without a guard and must fall
  let bare = false;
  const care = () => { const D = work().call; for (const P of Object.values(ids)) { const p = room.players.get(P); if (p && p.st === 'ok' && p.hp < 45 && !(D && D.on && D.to === P) && !(bare && P === ids.A)) p.hp = 80; } };
  // their chief stays on his feet till the duel was seen.  In the scene of the fall he calls no one out (the pilots stand still), after it he calls till one takes it
  const chief = (calls) => { const W = work(), ch = [...W.bandits.values()].find((b) => b.kind === 'chief' && b.st === 'fight'); if (!ch || taken.has('duel')) return; ch.hp = Math.max(ch.hp, ch.max * 0.6); if (!W.call) W.callT = calls ? W.callT || room.now() + 1000 : 0; };
  let hold = () => { keep(); care(); chief(false); };
  // (its own clock: a slow machine takes up to a minute for one picture, and in that time nobody helped them)
  const holding = setInterval(() => { try { if (hold && work()) hold(); } catch { /* the work ended this moment */ } }, 100);
  // look on: what the server says 5 times a second, how it stands on the pages every second or two, till fn is true
  const watch = async (fn, secs, pages = all) => { const end = Date.now() + secs * 1000 * SLOW; let k = 0; while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(200); await moments(); if (k++ % 8 === 0) for (const P of pages) { const s = await P.E(PROBE).catch(() => null); if (!s) continue; looks += s.n; seenMost = Math.max(seenMost, s.bandits); for (const b of s.bad) { const w = P.name + ' ' + b.replace(/[\d.-]+ m/, 'x m'); once.set(w, (once.get(w) || 0) + 1); if (!/in the air/.test(b) || once.get(w) > 1) bads.set(w, P.name + ' ' + b); else console.log('  once: ' + w); } } } return null; };
  for (const P of all) await P.E(PILOT, P.name); for (const P of all) await P.E(() => { window.__pilot.card = false; });
  const go = async (P) => { const f = (await P.st()).fixes; check(`${kind}: ${P.name} is offered to go there, and goes`, await P.wait(() => !!document.querySelector('[data-ui="sabha_to_work"]'), null, 30000)); await P.E(() => document.querySelector('[data-ui="sabha_to_work"]').click()); await P.wait((x) => window.__preview.sabha.state().fixes > x, f, 20000); };
  const begin = async () => {
    await A.S('send', [{ t: 'dev', hour: 8 }]);
    for (const P of all) if ((await P.st()).on) { await P.wait(() => !window.__preview.sabha.state().work); await P.S('travel', ['sabha']); }
    await sleep(1500); let ok = false; for (let i = 0; i < 12 && !ok; i++) { if (room.inSabha(room.players.get(ids.A)) && room.inSabha(room.players.get(ids.B))) { await A.S('startWork', [kind]); ok = await watch(() => !!work(), 3, []); } else { for (const P of all) if ((await P.st()).on) await P.S('travel', ['sabha']); await sleep(2500); } }
    return ok;
  };

  // C is not in the room when it begins: he comes late
  await C.S('leave'); await watch(() => room.size === 2, 20, []);
  check(`${kind}: the work begins for the two in the Sabha`, await begin() && work().team.size === 2, { team: work() && work().team.size });
  await go(A); await go(B);
  const at0 = kind === 'escort' ? V.escort.route[0] : V.defend.at;
  check(`${kind}: both are there, on the ground`, await watch(() => [ids.A, ids.B].every((i) => d2(room.players.get(i).p, at0) < 30), 20, [A, B]), [ids.A, ids.B].map((i) => room.players.get(i).p));
  for (const P of [A, B]) await P.wait((k) => { const t = window.__preview.game._game.sabha.people.things.thing; return t && t.kind === k; }, K, 30000);
  await A.shot(`${kind}_start`, 'the desktop: at the start of the work'); await B.shot(`${kind}_start`, 'the phone: at the start of the work');
  await mode(A, 'fight'); await mode(B, 'fight');
  check(`${kind}: the first bandits come`, await watch(() => work() && work().wave >= 1, 90, [A, B]) && await A.wait(() => window.__preview.sabha.state().bandits.length > 0, null, 20000), { wave: work() && work().wave });
  await A.wait(() => [...window.__preview.game._game.sabha.people.dasyus.values()].some((d) => d.rig), null, 30000); await B.shot(`${kind}_first`, 'the phone: the first bandits');
  // C comes late, in the middle of it
  await watch(() => !work() || work().wave >= 2, 200, [A, B]);
  const cj2 = await C.S('enter', ['join', { name: 'Chandra', kingdom: 'panchala', code, server: '' }]); ids.C = cj2.id;
  check(`${kind}: the third comes late and is offered to join`, cj2.ok && await C.wait(() => !!document.querySelector('[data-ui="sabha_call"]'), null, 20000), { wave: work() && work().wave, log: (await C.st()).log.slice(-4) });
  await C.E(() => { const b = document.querySelector('[data-ui="sabha_call"]'); if (b) b.click(); }); await C.wait(() => !!window.__preview.sabha.state().work, null, 20000); await go(C);
  check(`${kind}: he stands by the others, where the ${K} is now`, await watch(() => thing() && d2(room.players.get(ids.C).p, thing().p) < 20, 15), { him: room.players.get(ids.C).p, thing: thing() && thing().p });
  await mode(C, 'fight');
  // one stands without a guard among them and falls; a friend raises him
  let fell = false;
  for (let i = 0; i < 6 && !fell && work(); i++) {
    await watch(() => !work() || (room.fighters().length >= 2 && room.fighters().some((b) => R2(b, ids.A) < 12)), 120); if (!work()) break; room.players.get(ids.A).hp = Math.min(40, room.players.get(ids.A).hp);        // (he has fought before)
    bare = true; await mode(A, 'stand'); await mode(B, 'off'); await mode(C, 'off');
    fell = !!(await watch(() => !work() || room.players.get(ids.A).st === 'down' || !room.fighters().length, 30)) && !!work() && room.players.get(ids.A).st === 'down'; bare = false; if (!fell) for (const P of all) await mode(P, 'fight');
  }
  function R2(b, id) { return d2(b.p, room.players.get(id).p); }
  check(`${kind}: he who does not guard himself falls`, fell && await A.waitLog('banner You fell', 10000), room.players.get(ids.A).hp);
  if (fell) {
    const t = Date.now(); await mode(B, 'raise'); await mode(C, 'fight');
    check(`${kind}: the phone reads "Raise him" by the fallen`, await B.wait(() => !!document.querySelector('[data-ui="sabha_raise"]'), null, 25000)); await B.shot(`${kind}_raise`, 'the phone: a friend lies, Raise him');
    const by = await watch(() => !work() || room.players.get(ids.A).st === 'ok', 30); check(`${kind}: his friend raises him`, by && !!work() && (await A.st()).netLog.includes('raised'), { s: (Date.now() - t) / 1000, hp: room.players.get(ids.A).hp });
  }
  // the scene of the fall has cost them prana: whoever is low gets some back from now on, but not in the duel
  hold = () => { keep(); care(); chief(true); };
  for (const P of all) await mode(P, 'fight');
  await watch(() => !work() || work().wave >= Math.max(3, work().of - 1), 240); if (work()) { await sleep(2500); await A.shot(`${kind}_fight`, 'the desktop: in the middle of it'); await C.shot(`${kind}_fight`, 'the one who came late'); }
  await watch(() => !work(), 420); hold = null;
  const end = await A.wait(() => (window.__preview.sabha.state().result || {}).kind === 'work', null, 20000);
  // (a slow page hears of the end some seconds after the first: it still showed the work before, and an empty purse)
  const won0 = JSON.stringify((await A.st()).result); await Promise.all(all.map((P) => P.wait((w) => JSON.stringify(window.__preview.sabha.state().result) === w, won0, 30000)));
  const st = await Promise.all(all.map((P) => P.st()));
  check(`${kind}: won, on all three pages`, end && st.every((s) => s.result && s.result.won) && await B.waitLog('banner Done well', 5000), st.map((s) => s.result));
  check(`${kind}: all three are paid what the server says`, st.every((s) => s.purse > 0 && s.purse === room.players.get(s.id).purse), st.map((s) => s.purse));
  // the card at the end: a word for each of the three, the honours; and the great moments were there to see
  const card = await B.E(() => { const c = document.querySelector('.sb-tally'); return c ? { rows: c.querySelectorAll('.sb-ty-l > div').length, has: c.querySelectorAll('.sb-ty-h .has').length, of: c.querySelectorAll('.sb-ty-h > div').length, text: c.textContent } : null; });
  check(`${kind}: the card at the end has a word for each`, card && card.rows === 3 && card.of === 3 && !/p_|h_|undefined/.test(card.text), card); await B.shot(`${kind}_end`, 'the phone: the work is done');
  const asked = await Promise.all(all.map((P) => P.E(() => !!window.__pilot.card)));
  check(`${kind}: the chief called one of them out: he saw the card, all saw the ring`, asked.some(Boolean) && saw.duel && saw.duel.ring && saw.duel_seen && saw.duel_seen.ring, { asked, duel: saw.duel, seen: saw.duel_seen, honours: (st[0].result || {}).honours });
  if (kind === 'escort') check('escort: the wheel came off, the cart leaned, and they lifted it', saw.wheel && saw.wheel.tilt > 0.03 && saw.wheel.jobs.some((x) => x.kind === 'wheel') && (await A.st()).netLog.length > 0, saw.wheel);
  if (kind === 'defend') check('defend: the thatch caught fire', [saw.fire, saw.pot, saw.pour].some((s) => s && s.jobs.some((x) => x.kind === 'fire')), { fire: saw.fire, pot: saw.pot });
  const pil = await Promise.all(all.map((P) => P.E(() => ({ ...window.__pilot })))); step(`${kind}: ${Math.round((Date.now() - T0) / 1000)} s, the pages' own blows and rolls ${pil.map((p) => `${p.hits}/${p.rolls} in ${p.beats}`).join(', ')}`);

  // and once lost: nobody guards it
  const purse = st.map((s) => s.purse); for (const P of all) await mode(P, 'none'); await sleep(1000); await A.E(() => { window.__preview.sabha.state().result = null; window.__preview.game._game.sabha.result = null; });
  await begin(); for (const P of all) { if (work() && work().team.has((await P.st()).id)) { await P.wait(() => !!window.__preview.sabha.state().work, null, 30000); await go(P); } } if (kind === 'escort') { await mode(A, 'fight'); await watch(() => !work() || work().wave >= 1, 120); }
  for (const P of all) await mode(P, 'off');
  const lost = await watch(() => !work(), 260);
  const s2 = await A.wait(() => (window.__preview.sabha.state().result || {}).kind === 'work', null, 20000) && await A.st();
  check(`${kind}: left alone, the ${K} is lost: they read it, no pay`, lost && s2 && !s2.result.won && s2.result.why === K && (await A.waitLog('banner It failed', 5000)) && (await A.st()).purse === purse[0], s2 && s2.result);
  await B.shot(`${kind}_lost`, 'the phone: it is lost');
  check(`${kind}: afterwards nothing of it is left on the pages, and all are whole`, await A.wait(() => { const s = window.__preview.sabha.state(), g = window.__preview.game._game.sabha; return !s.work && s.me.st === 'ok' && s.me.hp === 100 && !g.people.things.thing && !g.hud?.blips?.has?.('sabha:work'); }, null, 60000), (await A.st()).me);
  check(`${kind}: nobody and nothing stood in the earth, in the air, in a wall or a tree (${looks} looks)`, bads.size === 0 && looks > 100 && seenMost >= 2, [...bads.values()]);
  clearInterval(holding); for (const P of all) await mode(P, 'none');
}
for (const kind of ['defend', 'escort']) if (PARTS.includes(kind)) await coop(kind);

// ---------------------------------------------------------------- C leaves
await C.S('leave');
check('C leaves: the others see him go', await A.wait((id) => !window.__preview.sabha.state().others.some((o) => o.id === id), ids.C, 30000) && await B.wait((id) => !window.__preview.sabha.state().players.some((p) => p.id === id), ids.C, 30000));
check('and his name is still known to them (the card at the end)', (await A.E((id) => window.__preview.game._game.sabha.nameOf(id), ids.C)) === (await A.E((id) => window.__preview.game._game.sabha.net.names.get(id), ids.C)) && (await A.E((id) => window.__preview.game._game.sabha.nameOf(id), ids.C)) !== '?');
check('no page error', report.errors.length === 0, report.errors);
report.server = { ...server.stats };
report.finished = new Date().toISOString();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
const pass = report.checks.filter((c) => c.ok).length;
console.log(`${failed ? 'FAILED' : 'PASSED'}: ${pass}/${report.checks.length} checks in ${Math.round((Date.now() - t0) / 1000)} s`);
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
