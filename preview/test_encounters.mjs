// Automatic check of the chance meetings of free roam (src/game/encounters.js): each scene forced by the test hook
// spawns 60-120 m off the hero's way and out of view, calls out (a sound cue), shows the faint mini-map dot only within
// 40 m, talks when he comes near, and both of its answers apply their effects (Dharma, gold, standing, the deed, a
// crime for the loot); the scene cleans up after itself; walking past after they asked counts; the cooldown, the
// night, the wanted level and a running mission hold scenes back; a natural start follows the same rules.
//   node preview/test_encounters.mjs            (after: npm run build)
// Writes preview/out/encounters/report.json and pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { answer } from './awake.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'encounters');
fs.mkdirSync(OUT, { recursive: true });
const report = { started: new Date().toISOString(), checks: [], errors: [], console: [], shots: [] };
let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SLOW = process.env.CI ? 3 : 1;
const ONLY = process.env.ENC_ONLY ? process.env.ENC_ONLY.split(',') : null;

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
  check('page loaded', loadErr.length === 0 && (await E(() => !!(window.__preview.game && window.__preview.game.encounters()))), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const S = () => E(() => window.__preview.game.encounters().state());
  const enc = (fn, ...a) => E(([f, args]) => window.__preview.game.encounters()[f](...args), [fn, a]);
  const until = async (what, fn, ms = 60000) => {
    const end = Date.now() + ms * SLOW;
    for (;;) { const s = await S(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, s); return s; } await frames(1); }
  };
  const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const shot = async (file, note) => { await frames(3); const f = path.join(OUT, `${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); report.shots.push({ file: path.relative(HERE, f), note }); };
  const key = async (k) => { if (/^Digit/.test(k)) await answer(page, k.slice(5)); else await page.keyboard.press(k); await frames(2); };
  const setHour = (h) => E((x) => window.__preview.game.campaign().setHour(x), h);

  await frames(4);
  await E(() => { const g = window.__preview.game._game; g.money = 30; window.__preview.game.campaign().events(false); });
  await setHour(12);
  let s = await S();
  check('natural scenes are off under the test (no surprise scene)', s.on === false && !s.live, { on: s.on, live: s.live });
  const ids = await enc('ids');
  check('8 to 12 scenes', ids.length >= 8 && ids.length <= 12, ids);

  // one scene, one answer: spawn, cue, hint, meet, answer, effects, clean-up
  const runOne = async (id, which, opts = {}) => {
    await E(() => { const g = window.__preview.game._game; if (g.heat) g.heat.reset(); if (g.sys) g.sys.heroHp = 100; if (g.money < 10) g.money = 30; });
    const def = await enc('def', id);
    const cues0 = (await S()).cues;
    const sid = await enc('force', id);
    if (sid !== id) { check(`${id}/${which}: forced`, false, await S()); return; }
    s = await S();
    const sp = s.live.spawn;
    check(`${id}/${which}: spawns 60-120 m off the way, out of view`, sp.d >= 60 && sp.d <= 120 && !sp.inView && sp.off >= 45, sp);
    check(`${id}/${which}: at most 3 extra people`, s.live.people <= 3 && s.live.people === def.people, s.live);
    check(`${id}/${which}: no map icon while far`, !s.hint && s.blips.length === 0, s.blips);
    await enc('tick', 1.5);
    s = await S(); check(`${id}/${which}: a sound cue from the spot`, s.cues > cues0 && !!s.lastCue, { cues: [cues0, s.cues], cue: s.lastCue });
    await enc('goTo', 30); await enc('tick', 0.75);
    s = await S(); check(`${id}/${which}: the faint dot within 40 m`, s.hint && s.live.phase === 'cue', { hint: s.hint, live: s.live && s.live.phase, d: s.live && s.live.dist });
    if (opts.shotFar) { await enc('look'); await shot(opts.shotFar, `${id}: seen from 30 m`); }
    await enc('goTo'); await enc('tick', 0.75);
    s = await until(`${id}/${which}: they call to him`, (x) => x.live && x.live.phase === 'meet' && !!x.sub);
    check(`${id}/${which}: the line is short (≤ 12 words)`, s.sub.split(/\s+/).length <= 12, s.sub);
    s = await until(`${id}/${which}: the Talk prompt`, (x) => /Talk/.test(x.prompt || ''), 20000);
    const before = { dharma: s.dharma, money: s.money, standing: s.standing };
    if (opts.keys) {
      await key('KeyE');
      s = await until(`${id}/${which}: two answers on E`, (x) => x.menu && x.menu.length === 2, 20000);
      check(`${id}/${which}: one-word buttons`, s.menu.every((l) => !/\s/.test(l)), s.menu);
      { const q = await E(() => (document.querySelector('.g-choices.on .g-asked') || {}).textContent || ''); check(`${id}/${which}: what was asked stands over the answers, the round button closes them`, q.length > 12 && /Close/.test(s.prompt || ''), { q, prompt: s.prompt }); }
      if (opts.shotMenu) await shot(opts.shotMenu, `${id}: the two answers`);
      await key(which === 'a' ? 'Digit1' : 'Digit2');
    } else await enc('pick', which);
    const O = def[which];
    if (O.do === 'fight' || O.do === 'turn') {
      if (O.do === 'turn') await enc('tick', 3.5);
      s = await until(`${id}/${which}: foes turn on him`, (x) => x.live && x.live.phase === 'act' && x.live.foes >= 1, 30000);
      if (opts.shotFight) { await enc('look'); await shot(opts.shotFight, `${id}: the fight`); }
      await enc('downFoes'); await enc('tick', 0.75);
    } else if (O.do === 'spar') {
      s = await until(`${id}/${which}: the bout starts`, (x) => x.live && x.live.phase === 'act', 20000);
      await enc('spar', true); await enc('tick', 0.75);
    }
    s = await until(`${id}/${which}: the outcome`, (x) => x.live && x.live.phase === 'after' && x.live.result, 30000);
    // the effects the scene's answer names
    const fx = { ...O.fx };
    if (fx.give != null) { fx.money = -Math.min(fx.give, before.money); }
    if (fx.pay) fx.money = -fx.pay;
    const d = { dharma: s.dharma - before.dharma, money: Math.round((s.money - before.money) * 100) / 100, standing: s.standing - before.standing };
    const want = { dharma: fx.dharma || 0, money: fx.money || 0, standing: fx.standing || 0 };
    check(`${id}/${which}: effects applied`, d.dharma === want.dharma && Math.abs(d.money - want.money) < 0.011 && d.standing === want.standing && s.live.result.won, { got: d, want, result: s.live.result });
    if (fx.deed) check(`${id}/${which}: a deed in the log (${fx.deed})`, s.deeds && s.deeds.includes(fx.deed), s.deeds);
    if (fx.crime) {
      const heat = await E(() => window.__preview.game._game.heat.level);
      check(`${id}/${which}: the crime raises the wanted level`, heat >= 1, heat);
    }
    if (opts.shotAfter) await shot(opts.shotAfter, `${id}: after the answer`);
    await enc('finish'); await enc('tick', 1);
    s = await S();
    check(`${id}/${which}: cleaned up`, !s.live && s.npcs === 0 && s.root === 0 && !s.hint && s.menu === null, { live: s.live, npcs: s.npcs, root: s.root, hint: s.hint });
    await E(() => { const g = window.__preview.game._game; if (g.heat) g.heat.reset(); });
  };

  const SHOTS = {
    fire: { a: { shotFar: '1_fire_smoke_from_30m', shotAfter: '2_fire_put_out' } },
    raiders: { a: { keys: true, shotMenu: '3_raiders_answers', shotFight: '4_raiders_fight' } },
    wrestler: { a: { keys: true } },
    merchant: { b: { shotAfter: '5_merchant_looted' } },
  };
  // the fire first: its smoke is seen from the open ground of the start
  for (const id of ['fire', ...ids.filter((x) => x !== 'fire')]) {
    if (ONLY && !ONLY.includes(id)) continue;
    for (const which of ['a', 'b']) { step(`${id} ${which}`); await runOne(id, which, (SHOTS[id] && SHOTS[id][which]) || {}); }
  }

  // ---------------------------------------------------------------- walking past after they asked
  step('walk past');
  await E(() => { window.__preview.game._game.heat.reset(); });
  await enc('force', 'dogs'); await enc('goTo'); await enc('tick', 1);
  await until('dogs: met', (x) => x.live && x.live.phase === 'meet');
  s = await S(); const dh0 = s.dharma;
  await enc('away', 70); await enc('tick', 1);
  s = await S();
  const res = s.live ? s.live.result : s.lastEnd && s.lastEnd.result;
  check('walked past: Dharma −1 and the deed', res && res.choice === 'away' && s.dharma === dh0 - 1 && s.deeds[s.deeds.length - 1] === 'ignored', { res, dharma: [dh0, s.dharma], deeds: s.deeds });
  await enc('finish'); await enc('tick', 1);

  // ---------------------------------------------------------------- the rules: cooldown, night, wanted, a mission
  step('rules');
  s = await S();
  check('cooldown after a scene', (await enc('refusal', 'raiders')) === 'cooldown' && s.nextAt - s.freeT >= 100, { r: await enc('refusal', 'raiders'), freeT: s.freeT, nextAt: s.nextAt });
  await enc('roam', 300);
  check('free after the cooldown', (await enc('refusal', 'raiders')) === null, await enc('refusal', 'raiders'));
  await setHour(23);
  check('no daytime scene at night', (await enc('refusal', 'raiders')) === 'hours' && (await enc('refusal', 'fire')) === null, [await enc('refusal', 'raiders'), await enc('refusal', 'fire')]);
  await setHour(12);
  const wanted = await E(() => { const h = window.__preview.game._game.heat; h.level = 2; const r = window.__preview.game.encounters().refusal('raiders'); h.reset(); return r; });
  check('none at wanted level 2', wanted === 'wanted', wanted);
  // a natural start: the same rules (chance aside)
  await enc('on', true);
  // (one clock for all the world's offers, comings.js: something else has just wanted the player, so no meeting begins; a minute later one does)
  const early = await E(() => { const o = window.__preview.game._game.offers; if (!o) return null; o.took('test'); return true; }) && [await enc('attempt'), (await S()).lastRefusal];
  check('no meeting by itself within a minute of another offer', !early || (early[0] === null && early[1] === 'offer_clock'), early);
  // (in one go: between two calls from here something else of the world could take the clock again)
  const nid = await E(() => { const o = window.__preview.game._game.offers; if (o) { o.last = o.missionEnd = -1e9; } return window.__preview.game.encounters().attempt(); });
  s = await S();
  check('a natural start follows the rules', !!nid && s.live && s.live.spawn.d >= 60 && s.live.spawn.d <= 120 && !s.live.spawn.inView, { nid, spawn: s.live && s.live.spawn, refusal: s.lastRefusal });
  await enc('on', false);
  // a mission starts: the scene goes, and none starts in it
  const started = await E(() => window.__preview.game.campaign().start('ch01_school_of_arms'));
  await frames(3); await enc('tick', 0.5);
  s = await S();
  check('a mission ends the scene', started && !s.live && s.npcs === 0, { started, live: s.live, npcs: s.npcs });
  await enc('roam', 600);
  const r = await enc('force', 'fire'); s = await S();
  check('none during a mission', r === null && s.lastRefusal === 'busy', { r, refusal: s.lastRefusal });

  report.errors.push(...(await E(() => window.__preview.errors.slice())));
  check('no page errors', report.errors.length === 0, report.errors);
} catch (e) {
  check('test ran', false, String(e && e.stack || e));
} finally {
  report.finished = new Date().toISOString();
  report.passed = report.checks.filter((c) => c.ok).length; report.failed = report.checks.filter((c) => !c.ok).length;
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  console.log(`${report.passed} passed, ${report.failed} failed`);
  await browser.close(); server.close();
  process.exit(failed ? 1 : 0);
}
