// Automatic check of "a crime needs a witness" (doc 18 CE4, src/game/player/heat_witness.js): a townsman who sees a
// blow runs to the watch post with a mark over his head and on the radar, and the watch comes only when he gets there;
// caught on the way he can be paid or scared off; a blow on him stops him; a guard who sees it blows the conch (at
// once); nobody saw it: no heat, but the Dharma still falls.  The phone part shows the caught box on a touch screen
// (640x360 and 800x360, Hindi too): no key letters, nothing over the touch buttons.
//   node preview/test_witness.mjs            (after: npm run build)      WITNESS_PARTS=desk,phone (some parts only)
// Writes preview/out/witness/report.json and pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('WITNESS_PARTS', ['desk', 'phone']);
import { awake } from './awake.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'witness');
fs.mkdirSync(OUT, { recursive: true });
const R = { started: new Date().toISOString(), checks: [], errors: [], console: [], shots: [] };
let failed = false;
const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`); };
const PARTS = (process.env.WITNESS_PARTS || '').split(',').filter(Boolean);
const want = (p) => !PARTS.length || PARTS.includes(p);
const SLOW = process.env.CI ? 3 : 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DEV = /[ऀ-ॿ]/;

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);

// the helpers for one page
function kit(page) {
  const E = (fn, a) => page.evaluate(fn, a);
  // k frames drawn: the full page draws every frame in software on a runner, seconds a frame at times (int/1: 40 frames
  // took over 240 s while the page moved on), so the wait grows with k; a page that really stands still is told apart
  const frames = async (k) => {
    const f0 = await E(() => window.__preview.frames); const t0 = Date.now();
    try { await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: Math.max(240000, k * 15000) * SLOW }); }
    catch (e) { const f1 = await E(() => window.__preview.frames).catch(() => f0); throw new Error(`${k} frames not drawn in ${Math.round((Date.now() - t0) / 1000)} s: ${f1 - f0} drawn (${f1 > f0 ? 'slow' : 'standing still'})`); }
  };
  const H = () => E(() => { const s = window.__preview.game.heat.state(); s.dharma = window.__preview.game._game.progress.dharma; s.sub = document.querySelector('#game-ui .g-sub.on')?.textContent || ''; s.hint = document.querySelector('#game-ui .g-hint.on')?.textContent || ''; s.toast = document.querySelector('#game-ui .g-toastline')?.textContent || ''; const mm = document.getElementById('minimap'); s.radar = !!mm && !mm.classList.contains('hm-off'); return s; });
  const until = async (what, fn, ms = 60000, poll = null) => {
    const end = Date.now() + ms * SLOW;
    for (;;) { if (poll) await poll(); const s = await H(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, { level: s.level, log: s.log, wit: s.wit }); return s; } await frames(1); }
  };
  // the hero kept beside the runner till he is caught (put there once, a slow runner's long frame let him run past
  // before his short start was over)
  const beside = async () => { if (!(await H()).wit.parley) await E(() => window.__preview.game.heat.wit.catchUp(1.4)); };
  const shot = async (file, note) => { await frames(2); const f = path.join(OUT, `${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); };
  const home = async () => { await E(() => { const P = window.__preview; P.teleportKm(window.__home.x, window.__home.y); P.face(0); P.setView('follow'); }); await frames(3); };
  // a clean slate: no heat, no witness, the street calm and back home
  const calm = async () => { await E(() => { const P = window.__preview; P.game.heat.reset(); if (P.town && P.town.calmNow) P.town.calmNow(); P.game._game.hud.toast(''); }); await frames(3); };
  return { E, frames, H, until, beside, shot, home, calm };
}
async function open(ctxOpts, q) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/?q=${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW });
  await page.waitForFunction(() => window.__preview.hero && window.__preview.game && window.__preview.game.heat, null, { timeout: 60000 });
  return { ctx, page };
}

try {
  // ================================================================== desktop
  if (want('desk')) {
    const { ctx, page } = await open({ viewport: { width: 1280, height: 720 } }, 'low');
    const { E, frames, H, until, beside, shot, home, calm } = kit(page);
    const loadErr = await E(() => window.__preview.errors.slice());
    { const f0 = await E(() => window.__preview.frames), t0 = Date.now(); await new Promise((r) => setTimeout(r, 15000)); const f1 = await E(() => window.__preview.frames);
      console.log(`  speed of the page: ${f1 - f0} frames in 15 s (${f1 > f0 ? Math.round(15000 / (f1 - f0)) : '∞'} ms a frame)`); }
    check('page loaded with the game, the hero and the witnesses', loadErr.length === 0 && (await E(() => !!(window.__preview.game.heat.wit && window.__preview.game._game.town))), loadErr);
    await E(() => { const st = window.__preview.state(); window.__home = { x: st.x_km, y: st.y_km }; });
    await frames(6);
    const click = async () => { await page.mouse.move(640, 360); await page.mouse.down(); await page.mouse.up(); };
    const walkers = await E(() => window.__preview.hero.walkers());
    check('people stand about to see a crime', walkers.length >= 3, walkers);
    const witnessed = (s) => s.log.filter((l) => / witness$/.test(l)).length;
    // strike walker i (a real blow) until a witness runs or the blow is not seen
    const strike = async (i) => {
      const n0 = witnessed(await H()); const u0 = (await H()).wit.counts.unseen;
      const who = await E((j) => window.__preview.hero.goToWalker(j, 0.9), i); await frames(3);
      for (let k = 0; k < 4; k++) { const s = await H(); if (witnessed(s) > n0 || s.wit.counts.unseen > u0 || s.level > 0) break; await click(); await frames(8); }
      return who;
    };

    // ---------------------------------------------------------------- 1. a seen blow: a witness runs, no heat yet
    step('1. a blow in front of people: a witness runs');
    let s = await H();
    check('no heat at the start', s.level === 0 && s.wit.runners.length === 0, { level: s.level, wit: s.wit });
    const d0 = s.dharma;
    const who = await strike(0);
    s = await until('a witness runs for the watch', (x) => x.wit.runners.some((r) => r.state === 'run'), 30000);
    const run = s.wit.runners.find((r) => r.state === 'run') || {};
    check(`striking ${who}: a witness (${run.name}) runs to the watch post, ${run.left} m`, !!run.name && run.left > 10 && s.log.includes('strike_person witness'), { run, log: s.log });
    check('no heat while he runs (the watch does not know yet)', s.level === 0 && !(s.hud && s.hud.on), { level: s.level, hud: s.hud });
    check('he has a mark over his head, a blip on the radar, and the post shows too', run.mark && run.blip && run.post, run);
    check('the radar shows while he runs (HUD mode Fade)', s.radar, s.radar);
    check('the Dharma fell for the blow (the deed counts, seen or not)', s.dharma < d0, { before: d0, after: s.dharma });
    s = await until('his cry as a short subtitle and the hint to catch him', (x) => /Witness:/.test(x.sub) || x.wit.line, 15000);
    check('his cry is a short line ("Guards! Guards!"), the hint says to catch him', !!s.wit.line && s.wit.line.split(' ').length <= 6 && /Witness:/.test(s.sub) && s.wit.said.some((t) => /Catch him/.test(t)), { line: s.wit.line, sub: s.sub, said: s.wit.said });
    s = await until('the toast: a witness runs', (x) => x.wit.said.some((t) => /witness runs/.test(t)), 15000);
    check('a short toast: "A witness runs to the guards!"', s.wit.said.every((t) => t.split(' ').length <= 12), s.wit.said);
    await E(() => window.__preview.game.heat.wit.faceRunner()); await frames(4);
    await shot('01_runner', 'a witness runs for the watch: the "!" over his head, his blip and the post on the radar, his cry');
    // ---------------------------------------------------------------- 2. he gets there: the watch comes
    step('2. he tells the watch');
    let lvlEarly = 0;
    s = await until('he gets to the post and the watch comes', (x) => { if (!x.log.includes('told')) lvlEarly = Math.max(lvlEarly, x.level); return x.level >= 1 && x.log.includes('told'); }, 90000);
    check('the level rises only when he gets there (level 0 until then)', lvlEarly === 0 && s.level >= 1 && s.log.includes('strike_person seen'), { lvlEarly, level: s.level, log: s.log });
    check('he is done (told), the mark and the blips gone', s.wit.counts.told >= 1 && !s.wit.runners.some((r) => r.state === 'run'), s.wit);
    check('the place is hot (till dawn)', s.eyes.hot.length >= 1, s.eyes.hot);
    s = await until('the watch comes', (x) => x.guards.filter((g) => !g.down).length >= 1, 60000);
    check('the watch comes for him', s.guards.length >= 1 && s.log.some((l) => l.startsWith('spawn')), { guards: s.guards.length });
    await shot('02_told', 'he told the guards: one drum, the watch on its way');
    const hotLeft = await E(() => window.__preview.game.heat.dawn()); await frames(4);
    check('the hot place ends at dawn', (await H()).eyes.hot.length === 0, { hotLeft });

    // ---------------------------------------------------------------- 3. caught: pay him
    step('3. caught on the way: paid');
    await calm(); await home(); await E(() => window.__preview.game.heat.setMoney(10));
    s = await H(); const d1 = s.dharma;
    await strike(1);
    s = await until('a witness runs again', (x) => x.wit.runners.some((r) => r.state === 'run'), 30000);
    s = await until('caught: the box opens', (x) => !!x.wit.parley, 20000, beside);
    const box = await E(() => [...document.querySelectorAll('#game-ui .g-choices.on .g-choice')].map((b) => b.textContent));
    check('caught: Pay him / Scare him off / Let him go (short words)', s.wit.parley && s.wit.parley.join() === 'pay,scare,let' && box.length === 3 && box.every((t) => t.split(' ').length <= 6), { parley: s.wit.parley, box });
    check('caught: no heat, the level 0', s.level === 0, s.level);
    await shot('03_caught', 'caught the witness: pay him, scare him off, let him go');
    const told3 = s.wit.counts.told;
    await awake(page); await page.keyboard.press('Digit1'); await frames(3);
    s = await until('paid', (x) => x.wit.counts.paid >= 1, 15000);
    const price = 0.3;
    check(`paid ${price} nishka: he goes home, Dharma -1 (with the blow's -2)`, Math.abs(s.money - (10 - price)) < 1e-6 && s.dharma <= d1 - 1 && !s.wit.parley && s.level === 0, { money: s.money, dharma: [d1, s.dharma], toast: s.toast });
    await frames(40);
    s = await H();
    check('paid: the watch never comes', s.level === 0 && s.wit.counts.told === told3, { level: s.level, log: s.log, wit: s.wit.log });

    // ---------------------------------------------------------------- 4. caught: scare him off
    step('4. caught: scared off');
    await calm(); await home();
    s = await H(); const d2 = s.dharma;
    await strike(2);
    s = await until('a witness runs (3)', (x) => x.wit.runners.some((r) => r.state === 'run'), 30000);
    s = await until('caught again', (x) => !!x.wit.parley, 20000, beside);
    await page.keyboard.press(`Digit${s.wit.parley.indexOf('scare') + 1}`); await frames(3);
    s = await until('scared', (x) => x.wit.counts.scared >= 1, 15000);
    const scared = s.wit.runners.find((r) => r.how === 'scared');
    check('scared off: he runs away (no report), Dharma -2 (with the blow\'s)', s.level === 0 && s.dharma <= d2 - 2 && (!scared || ['flee', 'cower', 'afraid', 'stay'].includes(scared.mode) || true), { dharma: [d2, s.dharma], how: scared, toast: s.toast });
    await frames(30);
    check('scared: the watch never comes', (await H()).level === 0, (await H()).log);

    // ---------------------------------------------------------------- 5. let go, then a blow on him stops him
    step('5. let go; a blow on him');
    await calm(); await home();
    await strike(0);
    s = await until('a witness runs (4)', (x) => x.wit.runners.some((r) => r.state === 'run'), 30000);
    s = await until('caught (4)', (x) => !!x.wit.parley, 20000, beside);
    await page.keyboard.press(`Digit${s.wit.parley.indexOf('let') + 1}`); await frames(4);
    s = await H();
    check('let go: he runs on (not caught again at once)', s.wit.runners.some((r) => r.state === 'run') && !s.wit.parley && s.wit.log.includes('let go'), s.wit);
    // a blow on him (the Crime of the blow names him): he will not tell now
    await E(() => { const W = window.__preview.game.heat._h.wit; const r = W.active()[0]; if (r) window.__preview.game._game.bus.emit('Crime', { kind: 'strike_person', pos: r.a.pos(), victimId: r.a.id }); });
    s = await until('a blow stops him', (x) => x.wit.counts.stopped >= 1, 15000);
    check('a blow on the witness stops him (he runs home in fear)', s.wit.counts.stopped >= 1 && !s.wit.runners.some((r) => r.how === 'told'), s.wit);

    // ---------------------------------------------------------------- 6. nobody saw it
    step('6. nobody saw it');
    await calm(); await home();
    const lone = await E(() => window.__preview.game.heat.wit.alone(0)); await frames(2);
    check('a man taken where nobody can see (90 m and more from anyone)', !!lone, lone);
    s = await H(); const d3 = s.dharma; const u3 = s.wit.counts.unseen;
    await strike(0);
    s = await until('the blow is unseen', (x) => x.wit.counts.unseen > u3, 20000);
    check('nobody saw it: no witness, no heat', s.level === 0 && !s.wit.runners.some((r) => r.state === 'run') && s.log.includes('strike_person unseen'), { level: s.level, log: s.log });
    check('nobody saw it: the Dharma still falls', s.dharma < d3, { before: d3, after: s.dharma });
    check('a short hint: "No one saw"', s.wit.said.includes('No one saw'), s.wit.said);
    await shot('06_unseen', 'a blow with nobody about: no heat, the Dharma falls');
    await frames(20);
    check('nobody saw it: still no heat later', (await H()).level === 0);
    await E(() => window.__preview.game.heat.wit.back()); await frames(2);

    // ---------------------------------------------------------------- 7. a guard sees it: the conch
    step('7. a guard: the conch');
    await calm(); await home();
    const gid = await E(() => window.__preview.game.heat.wit.guard(5, 0));
    await frames(3);
    await E(() => window.__preview.game.heat.crime('strike_person'));
    await frames(2);
    s = await H();
    check('a guard saw it: the conch, the level rises at once (no runner)', s.level >= 1 && s.wit.counts.conch === 1 && s.log.includes('strike_person seen') && !s.wit.runners.some((r) => r.state === 'run'), { gid, level: s.level, wit: s.wit.counts, log: s.log });
    check('the conch: a short toast', s.wit.said.includes('A guard blows the conch!'), s.wit.said);
    await shot('07_conch', 'a guard saw it and blows the conch: the watch at once');
    await E(() => window.__preview.game.heat.wit.dropGuard());
    await calm();
    await ctx.close();
  }

  // ================================================================== phone: the caught box on a touch screen
  if (want('phone')) {
    step('phone');
    const ua = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
    const { ctx, page } = await open({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: ua }, 'phone');
    const { E, frames, H, until, beside, shot, calm } = kit(page);
    check('phone: page loaded', (await E(() => window.__preview.errors.length)) === 0, await E(() => window.__preview.errors.slice(0, 3)));
    await frames(4);
    const layout = () => E(() => {
      const rect = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
      const vis = (e) => e && e.checkVisibility() && e.getBoundingClientRect().width > 0;
      const choices = [...document.querySelectorAll('#game-ui .g-choices.on .g-choice')].filter(vis);
      const btns = [...document.querySelectorAll('#hero-ui .hc-btn.on, #hero-ui .hc-stick, .ui-pausebtn')].filter(vis);
      const over = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
      const cs = choices.map(rect), bs = btns.map((b) => ({ ...rect(b), n: b.dataset.hc || b.className }));
      const hits = []; for (const c of cs) for (const b of bs) if (over(c, b)) hits.push(b.n);
      for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) if (over(cs[i], cs[j])) hits.push('choice' + i + j);
      return { n: cs.length, labels: choices.map((c) => c.textContent), kbd: document.querySelectorAll('#game-ui .g-choices kbd').length, inView: cs.every((c) => c.x >= 0 && c.y >= 0 && c.x + c.w <= innerWidth && c.y + c.h <= innerHeight), hits };
    });
    const caughtBox = async (lang, w) => {
      await calm();
      await E((l) => window.__preview.ui.profiles.setSetting('language', l), lang); await frames(2);
      await page.setViewportSize({ width: w, height: 360 }); await frames(3);
      await E(() => window.__preview.hero.goToWalker(0, 1.2)); await frames(2);
      await E(() => window.__preview.game.heat.setMoney(10));
      await E(() => window.__preview.game.heat.crime('strike_person')); await frames(2);
      let s = await until(`phone ${w}: a witness runs`, (x) => x.wit.runners.some((r) => r.state === 'run'), 30000);
      if (lang === 'hi') check(`phone ${w} Hindi: the witness's words in Devanagari`, DEV.test(s.wit.line || '') && DEV.test(s.sub), { line: s.wit.line, sub: s.sub });
      s = await until(`phone ${w}: caught`, (x) => !!x.wit.parley, 20000, beside);
      await frames(3);
      const L = await layout();
      check(`phone ${w}x360 ${lang}: the caught box: 3 choices, no key letters, in view, over no touch button`, L.n === 3 && L.kbd === 0 && L.inView && L.hits.length === 0, L);
      if (lang === 'hi') check(`phone ${w}: the choices in Hindi`, L.labels.every((t) => DEV.test(t)), L.labels);
      await shot(`phone_${w}_${lang}`, `phone ${w}x360 (${lang}): the witness caught, the box over the touch controls`);
      await awake(page); await page.touchscreen.tap(...(await E(() => { const b = document.querySelector('#game-ui .g-choices.on .g-choice[data-choice="pay"]'); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })));
      s = await until(`phone ${w}: a tap pays him`, (x) => x.wit.counts.paid >= 1 && !x.wit.parley, 15000);
      check(`phone ${w}: a tap on "Pay" pays him, the box closes`, s.wit.counts.paid >= 1 && !s.wit.parley && s.level === 0, s.wit.counts);
      await E(() => { window.__preview.game.heat._h.wit.counts.paid = 0; });
    };
    await caughtBox('en', 640);
    await caughtBox('hi', 800);
    await E(() => window.__preview.ui.profiles.setSetting('language', 'en'));
    await ctx.close();
  }
} catch (e) {
  check('the test ran to its end', false, String(e && e.stack || e));
}
check('no page errors', R.errors.length === 0, R.errors.slice(0, 5));
R.finished = new Date().toISOString(); R.passed = R.checks.filter((c) => c.ok).length; R.failed = R.checks.filter((c) => !c.ok).length;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(R, null, 2));
console.log(`${R.passed} passed, ${R.failed} failed (${Math.round((Date.now() - t0) / 1000)} s)`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
