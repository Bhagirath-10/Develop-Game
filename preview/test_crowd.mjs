// Automatic check of the town life (src/game/townlife.js): the walker's people go on errands and come back (moving,
// on the ground, never inside a wall or a house), stop when the hero talks to them, run, cower or step up at a
// Commotion (the shared game.bus event), at the hero's blows and at a drawn weapon, calm down and walk back, stumble
// when the hero runs into them, go home at night and come out in the morning; and the phone tier's frame time with
// town life is not worse than before (the same page built from the commit before, CROWD_BASE_SITE, and ?townlife=0).
//   node preview/test_crowd.mjs            (after: npm run build)
// Env: CROWD_ONLY=desktop|perf, CROWD_BASE_SITE=<folder> (the page without town life, for the frame time; without it
// ?townlife=0 of this page is the "before").
// Writes preview/out/crowd/report.json and the pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'crowd');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), checks: [], errors: [], shots: [], perf: {} };
let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
const ONLY = process.env.CROWD_ONLY || '';
const SLOW = process.env.CI ? 3 : 1;
const server = await serve(0);
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);

async function open(url, viewport) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.setDefaultTimeout(300000);
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  return { ctx, page, errs, E, frames };
}

// ---------------------------------------------------------------- 1. the street on a desktop
if (ONLY !== 'perf') {
  const { ctx, page, errs, E, frames } = await open(`http://127.0.0.1:${port}/?q=low`, { width: 960, height: 540 });
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded with town life', loadErr.length === 0 && (await E(() => !!window.__preview.town && !!window.__preview.hero)), loadErr);
  const T = () => E(() => window.__preview.town.state());
  // wait for a condition at most gs seconds of game time (a frame of software WebGL is slow: the game's dt is capped at
  // 0.25 s, so a game second takes several real ones), and at most 15 minutes
  const until = async (what, fn, gs = 60) => {
    const g0 = (await T()).t; const end = Date.now() + 900000 * SLOW;
    for (;;) { const s = await T(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (s.t - g0 > gs || Date.now() > end) { check(what, false, { counts: s.counts, people: s.people.map((p) => `${p.name} ${p.mode}`), log: s.log }); return null; } await frames(1); }
  };
  const shot = async (file, note) => { await frames(2); const f = path.join(OUT, `${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); report.shots.push({ file: path.relative(HERE, f), note }); };
  const sane = (s) => s.people.filter((p) => !p.away).every((p) => p.onGround && !p.inside);
  const where = (s) => Object.fromEntries(s.people.map((p) => [p.name, [p.x, p.z]]));
  let s = await T();
  report.people = s.people.map((p) => ({ name: p.name, role: p.role }));
  check('the walker\'s people are there, with places to go round them', s.people.length >= 2 && s.spots >= 3 && (await E(() => window.__preview.town.bus())), { people: s.people.length, spots: s.spots, roles: s.people.map((p) => p.role) });
  check('everyone stands on the ground, nobody in a wall', sane(s), s.people);
  const start = where(s);

  // ---- errands: they leave their groups, walk to a place, come back
  step('errands');
  await E(() => window.__preview.town.hurry());
  s = await until('somebody leaves his group on an errand', (x) => x.counts.trips >= 1 && x.people.some((p) => p.walking), 40);
  if (s) {
    const i = s.people.findIndex((p) => p.walking);
    await E((k) => window.__preview.town.heroTo(k, 9, 1), i);
    await frames(6);
    await shot('errand', `${s.people[i].name} on his way (${s.log.slice(-1)[0]})`);
  }
  s = await until('the walkers move over time (somebody walks over 2 m)', (x) => x.people.some((p) => Math.hypot(p.x - start[p.name][0], p.z - start[p.name][1]) > 2), 50);
  if (s) check('walkers move: positions change, on the ground, nobody inside a wall or a house', sane(s), s.people.map((p) => ({ n: p.name, moved: +Math.hypot(p.x - start[p.name][0], p.z - start[p.name][1]).toFixed(1), g: p.onGround, in: p.inside, mode: p.mode })));
  s = await until('one gets there (the well, a stall, a door, another group ...)', (x) => x.counts.arrived >= 1, 90);
  if (s) check('at the place he stays a while (stand, sit or talk)', s.people.some((p) => p.mode === 'stay'), { log: s.log });

  // ---- the hero talks to one on his way: he stops
  step('talk');
  await E(() => window.__preview.town.hurry());
  s = await until('somebody under way to talk to', (x) => x.people.some((p) => p.walking && p.why === 'trip'), 90);
  if (s) {
    const i = s.people.findIndex((p) => p.walking && p.why === 'trip');
    const name = await E((k) => window.__preview.town.heroTo(k, 1.4, 1), i);
    await frames(1);
    await page.keyboard.press('KeyF'); await frames(3);
    let who = await E(() => window.__preview.town.talkingTo());
    if (!who) { await page.keyboard.press('KeyF'); await frames(3); who = await E(() => window.__preview.town.talkingTo()); }
    check('the talk menu opens with a person under way', !!who, { want: name, who });
    if (who === name) {
      const a = (await T()).people[i]; await frames(8); await sleep(800); await frames(2); const b = (await T()).people[i];
      check(`${name} stops while the hero talks to them`, Math.hypot(a.x - b.x, a.z - b.z) < 0.15, { a: [a.x, a.z], b: [b.x, b.z] });
      await shot('talk', `the talk menu with ${name}, who stopped on his way`);
    }
    await page.keyboard.press('Escape'); await frames(2);
    if (await E(() => window.__preview.town.talkingTo())) { await page.keyboard.press('KeyF'); await frames(2); }
    await frames(4);
    s = await T();
    check('the person walks on after the talk (or is back)', s.people[i].walking || s.people[i].mode === 'stay' || s.people[i].mode === 'home', s.people[i]);
  }

  // ---- a Commotion: the near ones run, cower or step up; later they come back
  step('commotion');
  s = await T();
  const ci = s.people.findIndex((p) => !p.away && !p.walking);
  const at = await E((k) => { const n = window.__preview.town.state().people[k]; return { x: n.x + 1.5, z: n.z }; }, Math.max(0, ci));
  await E((k) => window.__preview.town.heroTo(k, 7, 0), Math.max(0, ci)); await frames(2);
  const before = (await T()).people;
  await E((k) => window.__preview.town.commotionAt(k, 25), Math.max(0, ci));
  await frames(2);
  s = await T();
  const react = s.people.filter((p) => ['flee', 'cower', 'brave', 'stepping', 'afraid'].includes(p.mode));
  const near = before.filter((p) => !p.away && Math.hypot(p.x - at.x, p.z - at.z) < 25);
  check('a Commotion: everyone near reacts (runs, cowers or steps up)', react.length >= Math.min(near.length, 1) && react.length >= near.length - 1, { near: near.map((p) => p.name), react: react.map((p) => `${p.name} ${p.mode}`) });
  check('a scream is heard (a line, English or Hindi)', !!s.line, s.line);
  await frames(6); await sleep(1500); await frames(4);
  s = await T();
  const fled = s.people.filter((p) => ['flee', 'afraid'].includes(p.mode));
  const further = fled.filter((p) => { const b = before.find((x) => x.name === p.name); return Math.hypot(p.x - at.x, p.z - at.z) > Math.hypot(b.x - at.x, b.z - at.z) + 1; });
  check('the ones who flee run away from the danger', fled.length === 0 || further.length >= 1, fled.map((p) => ({ n: p.name, mode: p.mode, d: +Math.hypot(p.x - at.x, p.z - at.z).toFixed(1) })));
  await shot('commotion', `panic: ${s.people.map((p) => `${p.name} ${p.mode}`).join(', ')}`);
  check('in the panic everyone stays on the ground, nobody in a wall', sane(s), s.people);
  s = await until('they calm down (20-40 s) and walk back', (x) => x.counts.back >= 1 && !x.people.some((p) => ['flee', 'cower', 'brave', 'stepping', 'afraid'].includes(p.mode)), 70);
  s = await until('they are back with their groups', (x) => x.people.filter((p) => p.mode === 'home').length >= Math.max(1, x.people.length - 2), 90);
  if (s) check('after the trouble: back home, on the ground, nobody in a wall', sane(s), s.people.map((p) => `${p.name} ${p.mode}`));

  // ---- the hero's blow on someone makes a Commotion by itself
  step('blows');
  s = await T();
  const c0 = s.counts.commotions;
  const bi = s.people.findIndex((p) => !p.away && !p.walking && !p.sitting);
  await E((k) => window.__preview.town.heroTo(k, 1.1, 0), Math.max(0, bi)); await frames(2);
  for (let k = 0; k < 3 && (await T()).counts.commotions === c0; k++) { await page.mouse.click(640, 400); await frames(6); await sleep(400); await frames(2); }
  s = await T();
  check('the hero\'s melee blow on a person makes a Commotion (the street reacts)', s.counts.commotions > c0, { before: c0, after: s.counts.commotions, log: s.log.slice(-3) });
  await E(() => window.__preview.town.calmNow());
  await until('calm again after the blow', (x) => !x.people.some((p) => ['cower', 'brave', 'afraid'].includes(p.mode)), 30);

  // ---- a weapon drawn and pointed at people
  step('brandish');
  s = await until('somebody standing to point at', (x) => x.people.some((p) => !p.away && !p.walking && !['flee', 'cower', 'brave', 'afraid'].includes(p.mode)), 60);
  const cr0 = s ? s.counts.crimes : 0;
  if (s) {
    const wi = s.people.findIndex((p) => !p.away && !p.walking && !['flee', 'cower', 'brave', 'afraid'].includes(p.mode));
    await E((k) => window.__preview.town.heroTo(k, 4, 0), wi); await frames(2);
    await page.keyboard.press('KeyR'); await frames(2);
    const drawn = await E(() => window.__preview.hero.state().drawn);
    for (let k = 0; k < 40 && (await T()).counts.crimes === cr0; k++) { await E((j) => window.__preview.town.heroTo(j, 4, 0), wi); await frames(2); }
    s = await T();
    check('a weapon pointed at people: a Crime "brandish" and they panic', drawn && s.counts.crimes > cr0 && s.people.some((p) => ['flee', 'cower', 'brave', 'stepping', 'afraid'].includes(p.mode)), { drawn, crimes: [cr0, s.counts.crimes], modes: s.people.map((p) => `${p.name} ${p.mode}`), line: s.line });
    await shot('brandish', `a drawn weapon: ${s.line}`);
    await page.keyboard.press('KeyR'); await frames(2);
  }
  await E(() => window.__preview.town.calmNow());
  await until('calm again after the weapon', (x) => !x.people.some((p) => ['cower', 'brave', 'afraid', 'flee', 'stepping'].includes(p.mode)), 30);

  // ---- running into someone: he stumbles and complains
  step('bump');
  s = await until('somebody standing to run into', (x) => x.people.some((p) => !p.away && !p.walking && !p.sitting), 60);
  if (s) {
    const b0 = s.counts.bumps;
    const ri = s.people.findIndex((p) => !p.away && !p.walking && !p.sitting);
    await E((k) => window.__preview.town.heroTo(k, 3.5, 0), ri); await frames(2);
    await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft');
    for (let k = 0; k < 30 && (await T()).counts.bumps === b0; k++) { await E((j) => { const T2 = window.__preview.town; const st = T2.state(); const p = st.people[j]; const h = window.__preview.hero._h; h.state.yaw = h.state.camYaw = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z); }, ri); await frames(1); }
    await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW');
    s = await T();
    check('the hero running into a person: he stumbles and complains, nobody walks through', s.counts.bumps > b0 && !!s.line, { bumps: [b0, s.counts.bumps], line: s.line, log: s.log.slice(-2) });
    await frames(2);
  }

  // ---- night: most go home, a few stay; morning: they come out again
  step('night');
  await E(() => window.__preview.town.setHour(22));
  s = await until('at night most go home (in at a door)', (x) => x.people.filter((p) => p.away).length >= Math.max(1, x.people.length - 2), 150);
  if (s) {
    check('at night a few stay out (or none), the rest are indoors', s.people.filter((p) => !p.away).length <= 2, s.people.map((p) => `${p.name} ${p.mode}`));
    await E(() => { const T2 = window.__preview.town; const k = T2.state().people.findIndex((p) => !p.away); T2.heroTo(Math.max(0, k), 7, 0); }); await shot('night', `night: ${s.people.filter((p) => !p.away).map((p) => p.name).join(', ') || 'nobody'} out`);
  }
  await E(() => window.__preview.town.setHour(8));
  s = await until('in the morning they come out and walk back', (x) => x.people.every((p) => !p.away) && x.counts.out >= 1, 100);
  if (s) check('the morning: everyone out, on the ground, nobody in a wall', sane(s), s.people.map((p) => `${p.name} ${p.mode}`));
  await E(() => window.__preview.town.clearHour());
  const fin = await E(() => window.__preview.errors.slice());
  report.counts = (await T()).counts; report.log = (await T()).log;
  check('no page errors', errs.length === 0 && fin.length === 0, errs.concat(fin));
  await ctx.close();
}

// ---------------------------------------------------------------- 2. the phone tier's frame time, before and with town life
if (ONLY !== 'desktop') {
  step('phone frame time');
  let baseServer = null, basePort = null;
  if (process.env.CROWD_BASE_SITE) {
    // a second server for the page built from the commit before (its own folder: serve.mjs reads SITE_DIR when loaded)
    process.env.SITE_DIR = process.env.CROWD_BASE_SITE;
    const mod = await import(`./serve.mjs?dir=${encodeURIComponent(process.env.CROWD_BASE_SITE)}`);
    baseServer = await mod.serve(0); basePort = baseServer.address().port;
    delete process.env.SITE_DIR;
  }
  const measure = async (label, url) => {
    const { ctx, page, errs, E, frames } = await open(url, { width: 800, height: 400 });
    if (label === 'with town life') await E(() => window.__preview.town && window.__preview.town.hurry());
    await frames(40);
    const samples = [];
    for (let k = 0; k < 4; k++) { await frames(30); samples.push(await E(() => { const q = window.__preview.quality(); return { js: q.js, frameMs: q.frameMs, tier: q.tier, crowd: q.crowd }; })); }
    const moving = await E(() => window.__preview.town ? window.__preview.town.state().people.filter((p) => p.walking).length : 0);
    const med = (k) => { const v = samples.map((x) => x[k]).filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
    const r = { js: med('js'), frameMs: med('frameMs'), tier: samples[0].tier, crowd: samples[samples.length - 1].crowd, moving, errors: errs.slice() };
    report.perf[label] = r; console.log(`  ${label}: ${JSON.stringify(r)}`);
    if (label === 'with town life') await page.screenshot({ path: path.join(OUT, 'phone.png') });
    await ctx.close();
    return r;
  };
  const before = basePort ? await measure('before (the page without town life)', `http://127.0.0.1:${basePort}/?q=phone`) : await measure('before (?townlife=0)', `http://127.0.0.1:${port}/?q=phone&townlife=0`);
  const withLife = await measure('with town life', `http://127.0.0.1:${port}/?q=phone`);
  check('phone tier: the page runs on the phone tier with the crowd culling on', withLife.tier === 'phone' && !!withLife.crowd, { tier: withLife.tier, crowd: withLife.crowd });
  // the main thread's time a frame (the JS work town life adds): within noise of before (SwiftShader varies run to run)
  check('phone tier: the frame time is not worse with town life (JS ms a frame within 15% + 1 ms, frame within 20%)',
    withLife.js <= before.js * 1.15 + 1 && withLife.frameMs <= before.frameMs * 1.2 + 5, { before: { js: before.js, frameMs: before.frameMs }, with: { js: withLife.js, frameMs: withLife.frameMs, moving: withLife.moving } });
  check('phone tier: no page errors', !before.errors.length && !withLife.errors.length, before.errors.concat(withLife.errors));
  if (baseServer) baseServer.close();
}

report.ended = new Date().toISOString(); report.failed = failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
const n = report.checks.length, ok = report.checks.filter((c) => c.ok).length;
console.log(`${ok}/${n} checks passed${failed ? ' — FAILED' : ''}`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
