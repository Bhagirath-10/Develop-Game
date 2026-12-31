// Automatic check of the hero's controls (src/game/player, src/ui/controls.js): every action driven by real input,
// on a desktop (keyboard and mouse, 1280 x 720) and on a phone held sideways (Pixel 7 landscape, touch: the stick and
// the right side of the 3D view through CDP touch events, the buttons by taps and holds).
//   node preview/test_controls.mjs            (after: npm run build)
// Env: CONTROLS_ONLY=desktop|phone, SHEET=<jpg path> (a picture sheet of the phone layout: in play, a fight, the
// weapon wheel, on horseback, the talk menu, the satchel, the controls page).
// Writes preview/out/controls/report.json and the pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('CONTROLS_ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'controls');
const BAG_TAP = /BAG_OPENS_AT_TAP = true/.test(fs.readFileSync(path.join(HERE, 'src/game/player/satchel.js'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sheet = [];

async function run(name, opts) {
  const R = { checks: [], errors: [], console: [], shots: [], perf: {} };
  report.runs[name] = R;
  const touch = name === 'phone';
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/${touch ? '' : '?q=low'}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded', loadErr.length === 0 && (await E(() => !!window.__preview.hero)), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const S = () => E(() => window.__preview.hero.state());
  // what may hold the buttons back: an answer box (a witness caught, the watch), a menu, a cutscene; and what the button would do
  const holdUp = () => E(() => { const P = window.__preview, h = P.hero._h, g = P.game && P.game._game, t = P.game && P.game.heat ? P.game.heat.state() : null;
    return { act: h.contextAction(), choice: g && g.choice ? [...document.querySelectorAll('#game-ui .g-choices.on .g-choice')].map((b) => b.textContent) : null, locked: !!(g && g.inputLocked()), menu: !!h.social.menu, wheel: h.wheelOpen, gestures: h.acts.wheel.open, ui: P.ui.mode(), heat: t && { level: t.level, parley: t.parley, wit: t.wit.parley, log: t.log.slice(-6) } }; }).catch((e) => String(e));
  const until = async (what, fn, ms = 90000) => {
    const end = Date.now() + ms * (process.env.CI ? 3 : 1);   // a GitHub runner draws a frame in seconds: three times the wait there
    for (;;) { const s = await S(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, { ctx: s.ctx, mode: s.mode, held: await holdUp(), mount: s.mount, melee: s.melee, toast: s.toast }); return s; } await frames(1); }
  };
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const shot = async (file, note, forSheet) => {
    if ((await E(() => window.__preview.ui.mode())) === 'play') await frames(2); else await sleep(600);
    const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note });
    if (forSheet && touch) sheet.push({ file: f, note, order: forSheet });
  };
  const key = async (k) => { await page.keyboard.press(k); await frames(2); };
  const hold = async (k, n = 4) => { await page.keyboard.down(k); await frames(n); await sleep(400); await frames(1); await page.keyboard.up(k); await frames(2); };
  const cdp = touch ? await ctx.newCDPSession(page) : null;
  const vp = page.viewportSize();
  const btn = async (n) => E((x) => { const b = document.querySelector(`#hero-ui .hc-btn[data-hc="${x}"]`); if (!b || !b.classList.contains('on')) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, n);
  // touch: a tap or a hold of one finger (id 5), the other fingers untouched
  // (a quick tap is sent as one batch: on a slow software-WebGL machine the page answers each event a frame or more
  // later, and a press held over three frames and 0.32 s is a hold)
  const touchAt = async (p, holdFrames = 0, moveTo = null) => {
    if (!holdFrames && !moveTo) { await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await frames(2); return; }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] });
    if (holdFrames > 0) { await frames(holdFrames); if (holdFrames > 2) await sleep(400); }        // else a quick tap (lifted at once)
    if (moveTo) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: moveTo.x, y: moveTo.y, id: 5 }] }); await frames(2); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(2);
  };
  const tapBtn = async (n, holdFrames = 0, moveTo = null) => {
    // a button may come back a few frames late (after a person's answer, on a slow machine): wait for it
    let p = await btn(n); const end = Date.now() + 90000; while (!p && Date.now() < end) { await frames(1); p = await btn(n); }
    if (!p) { check(`touch button ${n} shown`, false); return false; } await touchAt(p, holdFrames, moveTo); return true; };
  const home = async () => { await E(() => { const P = window.__preview; const st = P.state(); window.__home = window.__home || { x: st.x_km, y: st.y_km }; P.teleportKm(window.__home.x, window.__home.y); P.face(0); P.setView('follow'); }); await frames(3); };
  await E(() => { const st = window.__preview.state(); window.__home = { x: st.x_km, y: st.y_km }; });

  // ---------------------------------------------------------------- 0. the layout and the performance at the start
  await frames(6);
  const q0 = await E(() => window.__preview.quality());
  R.perf.start = { tier: q0.tier, calls: q0.calls, js: q0.js, jsMax: q0.jsMax };
  if (touch) {
    const shown = await E(() => [...document.querySelectorAll('#hero-ui .hc-btn.on')].map((b) => { const r = b.getBoundingClientRect(); return { n: b.dataset.hc, w: Math.round(r.width) }; }));
    check('phone: the touch layout is on (stick, buttons), the RUN button is gone', shown.length >= 4 && (await E(() => getComputedStyle(document.getElementById('run')).display)) === 'none', shown);
    check('phone: every touch button is at least 44 px', shown.every((b) => b.w >= 44), shown);
    await shot('play', 'phone layout in play: stick, Strike / Sneak / Jump, the top bar (weapon, satchel, quick slot, whistle), the bars', 1);
  } else await shot('play', 'desktop in play: the bars under the map, the prompt');

  // ---------------------------------------------------------------- 1. sprint and bala
  step('sprint');
  let sprintBala = 100;
  // (who runs into somebody shoves him aside, and that costs breath, not the running: three people in the way were 24 of it)
  await E(() => { const c = window.__preview.hero._h.acts; window.__shoved = 0; const f = c.shove; c.shove = function (...q) { const b = this.h.moves.bala, r = f.apply(this, q); window.__shoved += Math.max(0, b - this.h.moves.bala); return r; }; });
  if (touch) {
    const st = { x: vp.width * 0.18, y: vp.height * 0.7, id: 0 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [st] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...st, y: st.y - 40 }] }); await frames(2);
    const walk = await S();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...st, y: st.y - 100 }] });
    const s1 = await until('sprint with the stick past its ring', (s) => s.mode === 'sprint' && s.speed > 4);
    await frames(6); const s2 = await S(); sprintBala = s2.bala; const shoved = await E(() => window.__shoved);
    check('phone: the stick walks, past its ring it sprints; running costs no bala (as in GTA)', walk.mode !== 'stand' && s1.mode === 'sprint' && s2.mode === 'sprint' && s2.bala + shoved >= 99, { shoved, walk: walk.mode, mode: s2.mode, bala: s2.bala, speed: s2.speed });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.keyboard.down('KeyW'); await frames(2);
    await page.keyboard.down('ShiftLeft'); await frames(2);
    const run = await S();
    await page.keyboard.up('ShiftLeft'); await frames(2);
    // two quick taps, the second held: sprint (RDR2).  (Sent in one go: a look at the hero between them took longer than
    // the 0.6 s two taps may be apart, on a busy machine.)
    await Promise.all([page.keyboard.down('ShiftLeft'), page.keyboard.up('ShiftLeft')]); await frames(1); await page.keyboard.down('ShiftLeft');
    const s1 = await until('sprint (Shift tapped twice and held)', (s) => s.mode === 'sprint' && s.speed > 4);
    await frames(6); const s2 = await S(); sprintBala = s2.bala; const shoved = await E(() => window.__shoved);
    check('Shift held jogs, a second tap held sprints; running costs no bala (as in GTA)', run.mode === 'run' && s1.mode === 'sprint' && s2.mode === 'sprint' && s2.bala + shoved >= 99, { shoved, run: run.mode, mode: s2.mode, bala: s2.bala, speed: s2.speed });
    await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW');
  }
  // (the breath waits 1 s of game time, then fills: wait for it frame by frame, up to a minute, rather than a fixed
  // number of frames; a slow runner's frame is 0.25 s of game time at most, a fast one's 0.02 s)
  await E(() => window.__preview.hero.setBala(40));         // (spent by the special moves: a dodge, a heavy blow)
  const b0 = (await S()).bala; let b1 = b0; const bEnd = Date.now() + 60000 * (process.env.CI ? 3 : 1);
  // (on a slow runner it may be full again before it is first read: then it rose from where the sprint left it)
  while (b1 <= b0 && b0 < 100 && Date.now() < bEnd) { await frames(2); b1 = (await S()).bala; }
  check('bala fills again at rest', b1 > b0, { sprint: sprintBala, before: b0, after: b1, why: b1 > b0 ? undefined : await E(() => { const h = window.__preview.hero._h, m = h.moves; return { restT: m.balaRestT, mode: m.mode, speed: h.state.speed, winded: m.winded, busy: !!h.acts.busy, riding: h.mount.riding, ctx: h.ctxNow, ui: window.__preview.ui.mode(), timeScale: h.timeScale, frames: window.__preview.frames, stick: h.input.stick && { on: h.input.stick.on, edge: h.input.stick.edge } }; }) });

  // ---------------------------------------------------------------- 2. sneak lowers detection (the mission's stealth meter)
  step('sneak');
  await home();
  if (touch) await tapBtn('second'); else await key('ControlLeft');
  let s = await S();
  check('sneak on (crouch_walk)', s.crouch && s.clip === 'crouch_walk', { crouch: s.crouch, clip: s.clip });
  // a watcher 25 m ahead looking at the hero: the meter of game.updateStealth with the hero crouched, then standing
  const meter = async () => E(() => {
    const g = window.__preview.game._game; const h = window.__preview.hero._h;
    let w = window.__watcher;
    if (!w) {
      const fwd = { x: Math.sin(h.state.yaw), z: Math.cos(h.state.yaw) };
      const at = h.state.pos.clone(); at.x += fwd.x * 25; at.z += fwd.z * 25;
      const id = g.spawnNpc({ npcId: null, model: 'guard', localId: 'test_watcher', entityId: 'test_watcher' }); w = g.npcs.get(id);
      w.pos.copy(at.sub(g.root.position)); w.obj.position.copy(w.pos); window.__watcher = w;
    }
    w.yaw = Math.atan2(g.heroF0().x - w.pos.x, g.heroF0().z - w.pos.z); w.obj.rotation.y = w.yaw; w.meter = 0;
    g.stealth = { objectiveId: 'test_sneak', watchers: [w], detectS: 1.5 };
    for (let i = 0; i < 4; i++) g.updateStealth(0.25);
    const m = w.meter; g.stealth = null; return m;
  });
  const mCrouch = await meter();
  if (touch) await tapBtn('second'); else await key('ControlLeft');
  const mStand = await meter();
  check('sneaking lowers detection: a guard 25 m away sees the hero standing, not crouched', mStand > 0.2 && mCrouch < mStand * 0.5, { crouched: Math.round(mCrouch * 100) / 100, standing: Math.round(mStand * 100) / 100 });
  await E(() => { const g = window.__preview.game._game; if (window.__watcher) { g.despawnNpc(window.__watcher.id); window.__watcher = null; } });

  // ---------------------------------------------------------------- 3. jump, vault the school's rope fence
  step('jump and vault');
  const y0 = (await S()).y;
  if (touch) await tapBtn('third'); else await page.keyboard.press('Space');
  s = await until('in the air after the jump', (x) => x.counts.jump >= 1, 20000);
  check('jump: the hero leaves the ground', s.counts.jump >= 1, { y0, y: s.y, counts: s.counts });
  await until('landed', (x) => !x.air, 20000);
  const fence = await E(() => window.__preview.hero.fenceSpot());
  if (fence) {
    await E((f) => { window.__preview.placeKm(f.x_km, f.y_km); window.__preview.hero.faceYaw(f.faceYaw); }, fence); await frames(3);
    const side0 = await E(() => window.__preview.hero.sideOfFence());
    const ob = await E(() => { const h = window.__preview.hero._h; return h.ui.obstacleNow && h.ui.obstacleNow.kind; });
    if (touch) { const st = { x: vp.width * 0.18, y: vp.height * 0.7, id: 0 }; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [st] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...st, y: st.y - 30 }] }); await frames(1); }
    else await page.keyboard.down('KeyW');
    await frames(2);
    const blocked = await E(() => window.__preview.state().blocked);
    if (touch) { const p = await btn('third'); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: vp.width * 0.18, y: vp.height * 0.7 - 30, id: 0 }, { x: p.x, y: p.y, id: 5 }] }); await frames(1); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: vp.width * 0.18, y: vp.height * 0.7 - 30, id: 0 }] }); }
    else await page.keyboard.press('Space');
    const sv = await until('vaulting', (x) => x.counts.vault >= 1, 20000);
    await until('over the fence', (x) => !x.action, 20000);
    if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await page.keyboard.up('KeyW');
    await frames(2);
    const side1 = await E(() => window.__preview.hero.sideOfFence());
    check('the rope fence stops a walk and is vaulted with jump (prompt "Vault")', ob === 'vault' && sv.counts.vault >= 1 && side1 !== side0, { prompt: ob, blocked, side0, side1, counts: sv.counts });
  } else check('a rope fence of the school was found', false);

  // ---------------------------------------------------------------- 4. swim in the river (no weapons)
  step('swim');
  const water = await E(() => window.__preview.hero.waterSpot(9.78, 9.27, 0.3));
  if (water) {
    await E((w) => { window.__preview.placeKm(w.x_km, w.y_km); window.__preview.setView('follow'); }, water);
    if (!touch) await key('KeyR');
    await frames(4);
    if (!touch) await page.keyboard.down('KeyW'); await frames(4); if (!touch) await page.keyboard.up('KeyW');
    s = await until('swimming', (x) => x.swim, 30000);
    check('deep water: he swims, slower, the weapon put away', s.swim && !s.drawn && s.speed <= 2.0, { swim: s.swim, drawn: s.drawn, speed: s.speed, y: s.y });
    if (!touch) await shot('swim', 'swimming in the Ganga by the bathing steps');
  } else check('deep water found near the bathing steps', false);

  // ---------------------------------------------------------------- 5. melee: draw, lock, strike, heavy, block, dodge, kick
  step('melee');
  await home();
  if (touch) await tapBtn('weapon'); else await key('KeyR');
  s = await S();
  check('draw: the copper sword in the hand', s.drawn && s.weapon === 'sword', { drawn: s.drawn, weapon: s.weapon });
  await E(() => window.__preview.hero.spawnFoe(3.2));
  await frames(4);
  if (!touch) await key('KeyQ');
  s = await until('locked on the foe', (x) => !!x.lock, 30000);
  check(touch ? 'phone: the lock is on by itself in a fight' : 'Q locks on the foe', !!s.lock, s.lock);
  // he comes into reach (the foe runs up to 1.6 m), then strike (again if the first swing came too early)
  const end5 = Date.now() + 60000;
  while (Date.now() < end5 && !((await E(() => window.__preview.hero.foeHp()))[0]?.dist < 2.2)) await frames(1);
  const hp0 = (await E(() => window.__preview.hero.foeHp()))[0];
  for (let k = 0; k < 3; k++) {
    if (touch) await tapBtn('attack'); else { await page.mouse.move(640, 360); await page.mouse.down(); await page.mouse.up(); }
    const endK = Date.now() + 15000; let landed = false;
    while (Date.now() < endK && !(landed = (await S()).melee.some((m) => m.startsWith('hit ')))) await frames(1);
    if (landed) break;
  }
  const hp1 = (await E(() => window.__preview.hero.foeHp()))[0];
  check('light strike: the foe loses health (systems.js damage)', hp1 && hp0 && hp1.hp < hp0.hp, { before: hp0, after: hp1 });
  if (touch) await shot('fight', 'a fight on the phone: lock ring, Strike / Block / Kick / Roll / Target', 2);
  else await shot('fight', 'a fight: the lock-on ring over the foe, the sword drawn');
  // heavy: hold.  (On a slow page the held button gives two, the second on his open guard: 20 + 34 + 44 of his 90, and nobody was
  // left to strike at the guard below; he has his health back first)
  await E(() => { for (const n of window.__preview.hero._h.game.npcs.values()) if (n.localId === 'test_bandit' && !n.down) n.hp = n.maxHp || 90; });
  // (he may step back out of the blow: three tries, as with the light one; what counts is a blow of the heavy strike that lands)
  const heavyLands = async () => (await S()).melee.some((m) => /^hit \S+ (3[0-9]|4[0-9])\b/.test(m));
  for (let k = 0; k < 3; k++) {
    if (touch) await tapBtn('attack', 6); else { await page.mouse.down(); await frames(4); await sleep(700); await frames(1); await page.mouse.up(); }
    const endK = Date.now() + 15000; let ok = false; while (Date.now() < endK && !(ok = await heavyLands())) await frames(1); if (ok) break;
  }
  s = await S();
  check('heavy strike (hold)', await heavyLands(), s.melee);
  // block: held while the foe strikes.  (Blows are stronger since the fights of tactics.js: by now the foe may be badly
  // hurt and falling back ("Fall back!"), and the hero low; both get their health back, so the foe comes on again)
  // (a heavy blow still held back by a slow runner lands first: wait for it, then start the clean log)
  for (let i = 0; i < 20 && (await S()).attack; i++) await frames(1);
  await E(() => { const h = window.__preview.hero._h, g = h.game; g.sys.heroHp = 100; for (const n of g.npcs.values()) if (n.localId === 'test_bandit' && !n.down) { n.hp = n.maxHp || 90; if (n.tac) { n.tac.fallBack = false; n.tac.retreated = true; n.tac.cd = 0; if (['retreat', 'stagger', 'waver'].includes(n.tac.state)) n.tac.state = 'circle'; } } h.melee.log.length = 0; });
  if (touch) { const p = await btn('second'); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }); }
  else await page.mouse.down({ button: 'right' });
  s = await until('a blow blocked or parried', (x) => x.melee.some((m) => m === 'blocked' || m === 'parry'), 60000);
  check('block (and parry): the foe\'s blow is taken on the guard', s.blocking && s.melee.some((m) => m === 'blocked' || m === 'parry'), { blocking: s.blocking, log: s.melee, hp: s.hp, foe: await E(() => { const t = window.__preview.hero.tactics(); return { foes: t.foes.map((f) => [f.id, f.state, f.hp, f.d, f.token]), log: t.log.slice(-8) }; }) });
  if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await page.mouse.up({ button: 'right' });
  // dodge: Space / a swipe on the right side
  const bd = (await S()).bala;
  if (touch) await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: vp.width * 0.6, y: vp.height * 0.45, id: 6 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: vp.width * 0.6 + 120, y: vp.height * 0.45, id: 6 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]);
  else await page.keyboard.press('Space');
  s = await until('dodge-roll', (x) => x.counts.dodge >= 1, 20000);
  check(touch ? 'swipe on the right side: dodge-roll (bala 15)' : 'Space with a weapon drawn: dodge-roll (bala 15)', s.counts.dodge >= 1, { counts: s.counts, bala: [bd, s.bala] });
  await frames(4);
  // the roll took him away: the foe runs up again (F is the kick only with a foe within 4 m)
  const endKick = Date.now() + 60000 * (process.env.CI ? 3 : 1);
  while (Date.now() < endKick && !((await E(() => window.__preview.hero.foeHp()))[0]?.dist < 2.5)) await frames(1);
  // a kick pressed while he is still reeling from a blow is lost: press again (up to 4 times) until it is seen
  const kicked = (x) => x.attack === 'kick' || x.melee.some((m) => m.startsWith('hit '));
  for (let k = 0; k < 4; k++) {
    if (touch) await tapBtn('third'); else await key('KeyF');
    let seen = false; for (let f = 0; f < 12 && !seen; f++) { await frames(1); seen = kicked(await S()); }
    if (seen) break;
  }
  s = await until('kick', kicked, 20000);
  check('kick (F / the kick button)', s.attack === 'kick' || s.melee.some((m) => m.startsWith('hit ')), { attack: s.attack, log: s.melee });

  // ---------------------------------------------------------------- 6. the weapon wheel (time slows) and the bow with dhyana
  step('weapon wheel');
  const bowAt = (await E(() => { const n = 6, i = 2, a = (i / n) * Math.PI * 2; return { x: innerWidth / 2 + Math.sin(a) * 108, y: innerHeight / 2 - Math.cos(a) * 108 }; }));
  if (touch) {
    const p = await btn('weapon');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] });
    s = await until('the wheel opens on a hold', (x) => x.wheel, 120000);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: bowAt.x, y: bowAt.y, id: 5 }] }); await frames(2);
    await shot('wheel', 'the weapon wheel (hold the weapon button, slide to a weapon; time slows to 20%)', 3);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(3);
  } else {
    await page.keyboard.down('Tab');
    s = await until('the wheel opens (Tab held)', (x) => x.wheel, 120000);
    await page.mouse.move(bowAt.x, bowAt.y); await frames(2);
    await shot('wheel', 'the weapon wheel (Tab held, the mouse picks)');
    await page.keyboard.up('Tab'); await frames(3);
  }
  const sw = await S();
  check('weapon wheel: open with time at 20%, the bow taken', s.wheel && s.timeScale <= 0.21 && sw.selected === 'bow' && sw.drawn, { wheel: s.wheel, timeScale: s.timeScale, selected: sw.selected });
  step('bow and dhyana');
  const shots0 = (await S()).shots;
  if (touch) {
    const p = await btn('attack');          // DRAW: hold = aim and draw
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] });
    await until('aiming', (x) => x.aiming, 30000);
    // the Dhyana button comes with the aim; on a slow runner its frame may come after the aim is seen: wait for it
    let d = await btn('third');
    for (const end = Date.now() + 60000 * (process.env.CI ? 3 : 1); !d && Date.now() < end;) { await frames(1); d = await btn('third'); }
    if (!d) { check('dhyana button shown while aiming', false, await S()); throw new Error('no Dhyana button while aiming'); }
    await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }, { x: d.x, y: d.y, id: 7 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: d.x, y: d.y, id: 7 }] })]); await frames(2);
    s = await until('dhyana on', (x) => x.focus, 30000);
    // tap the foe until he is marked (a slow runner: the foe may be off screen for a moment, or the tap may land between frames)
    for (let tries = 0, end = Date.now() + 40000 * (process.env.CI ? 3 : 1); tries < 4 && Date.now() < end; tries++) {
      const foeAt = await E(() => window.__preview.hero.screenOf('lockChest'));
      if (!foeAt) { await frames(1); continue; }
      { await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }, { x: foeAt.x, y: foeAt.y, id: 8 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: foeAt.x, y: foeAt.y, id: 8 }] })]); await frames(2); }
      let mk = 0; for (let k = 0; k < 4 && !mk && Date.now() < end; k++) { await frames(1); mk = (await S()).marks || 0; }   // (a slow runner's frame can take many seconds: the time is capped)
      if (mk >= 1) break;
    }
    const sm = await S();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    s = await until('the marked arrows fly', (x) => x.shots > shots0, 30000);
    check('dhyana on the phone: time slows, a tap marks the foe, lifting the thumb shoots the marks', sm.focus && sm.timeScale <= 0.31 && sm.marks >= 1 && s.shots > shots0, { focus: sm.focus, timeScale: sm.timeScale, marks: sm.marks, shots: s.shots, dhyana: sm.dhyana });
  } else {
    await page.mouse.down({ button: 'right' });
    await until('aiming', (x) => x.aiming, 30000);
    await key('KeyE');
    const sm = await until('dhyana marks the locked foe', (x) => x.focus && x.marks >= 1, 30000);
    await shot('dhyana', 'dhyana: the world slows, the foe marked');
    await page.mouse.down(); await frames(3); await page.mouse.up();
    s = await until('the marked arrows fly', (x) => x.shots > shots0, 30000);
    await page.mouse.up({ button: 'right' });
    check('bow: right mouse aims, E is dhyana (time 0.3, a mark), the release shoots the marks', sm.focus && sm.timeScale <= 0.31 && sm.marks >= 1 && s.shots > shots0, { focus: sm.focus, timeScale: sm.timeScale, marks: sm.marks, shots: s.shots, dhyana: sm.dhyana });
  }
  await E(() => { const g = window.__preview.game._game; for (const n of [...g.npcs.values()]) if (n.localId === 'test_bandit') g.despawnNpc(n.id); window.__preview.hero._h.melee.unlock(); });
  await frames(2);

  // ---------------------------------------------------------------- 7. the horse: whistle, mount, gaits, dismount; the long weapons on it
  step('horse');
  await home();
  if (touch) await tapBtn('whistle'); else await key('KeyH');
  s = await until('the horse comes and waits', (x) => x.mount.horse && x.mount.horse?.state === 'waiting', 400000);
  check('whistle: the horse comes to the hero', s.mount.horse && s.mount.horse?.state === 'waiting', s.mount);
  await E(() => window.__preview.hero.nextTo('horse')); await frames(2);
  // with the horse close the wheel offers the spear it carries
  await E(() => window.__preview.hero._h.weapons.choose('spear')); await frames(2);
  s = await S();
  check('the spear is taken from the horse (the bow goes onto it)', s.selected === 'spear' && s.back === 'spear' && s.horseCarries.includes('bow'), { selected: s.selected, back: s.back, horse: s.horseCarries });
  if (touch) await tapBtn('context'); else await key('KeyF');
  s = await until('mounted', (x) => x.mount.riding, 30000);
  check('mount (F / the context button)', s.mount.riding, s.mount);
  if (touch) { await tapBtn('faster'); await tapBtn('faster'); await tapBtn('faster'); } else { await key('KeyW'); await key('KeyW'); await key('KeyW'); }
  s = await until('cantering', (x) => x.mount.horse?.speed > 5, 60000);
  check('ride: three times faster = a canter (7 m/s)', s.mount.gait === 3 && s.mount.horse?.speed > 5, s.mount);
  await shot('horse', 'on horseback at a canter (gaits on the Faster / Slower pad)', 4);
  if (touch) { await tapBtn('slower'); await tapBtn('slower'); await tapBtn('slower'); } else { await key('KeyS'); await key('KeyS'); await key('KeyS'); }
  s = await until('the horse stops', (x) => x.mount.horse?.speed < 0.3, 60000);
  if (touch) await tapBtn('context'); else await key('KeyF');
  s = await until('dismounted', (x) => !x.mount.riding, 30000);
  check('slow to a stand and get off', !s.mount.riding && s.mount.horse?.state === 'waiting', s.mount);

  // ---------------------------------------------------------------- 8. the chariot: called (hold the whistle), the reins, drive, step down; the mission's vehicle
  step('chariot');
  // away from the horse first (the context button takes the nearer mount)
  await E(() => { const P = window.__preview; P.teleportKm(window.__home.x + 0.02, window.__home.y + 0.02); P.face(0); }); await frames(3);
  if (touch) await tapBtn('whistle', 6); else await hold('KeyH', 4);
  s = await until('the chariot is brought', (x) => x.mount.chariot && x.mount.chariot?.state === 'waiting', 400000);
  check('hold the whistle: the chariot is brought', s.mount.chariot && s.mount.chariot?.state === 'waiting', s.mount);
  await E(() => window.__preview.hero.nextTo('chariot', 1.4)); await frames(2);
  if (touch) await tapBtn('context'); else await key('KeyF');
  s = await until('on the chariot', (x) => x.mount.driving, 30000);
  const veh = await E(() => window.__preview.game._game.runner.vehicle ?? window.__preview.game._game.sys.vehicle);
  if (touch) { await tapBtn('faster'); await tapBtn('faster'); } else { await key('KeyW'); await key('KeyW'); }
  s = await until('the chariot rolls', (x) => x.mount.chariot?.speed > 2, 60000);
  check('take the reins and drive (the mission is told: PlayerVehicleChanged)', s.mount.driving && s.mount.chariot?.speed > 2 && veh === 'chariot', { mount: s.mount, vehicle: veh });
  if (!touch) await shot('chariot', 'driving the two-horse chariot');
  if (touch) { await tapBtn('slower'); await tapBtn('slower'); } else { await key('KeyS'); await key('KeyS'); }
  await until('the chariot stops', (x) => x.mount.chariot?.speed < 0.3, 60000);
  if (touch) await tapBtn('context'); else await key('KeyF');
  s = await until('stepped down', (x) => !x.mount.driving, 30000);
  const veh2 = await E(() => window.__preview.game._game.sys.vehicle);
  check('step down (the mission\'s vehicle let go)', !s.mount.driving && !veh2, { driving: s.mount.driving, vehicle: veh2 });
  await E(() => window.__preview.hero.emitVehicle('test_chariot')); await frames(3);
  s = await S();
  check('a mission that puts the player on a vehicle (drive_chariot) puts him on the chariot', s.mount.driving && s.mount.chariot?.vehicle === 'test_chariot', s.mount);
  if (touch) await tapBtn('context'); else await key('KeyF');
  await until('off the mission chariot', (x) => !x.mount.driving, 30000);

  // ---------------------------------------------------------------- 9. people: the talk menu
  step('people');
  await home();
  const who = await E(() => window.__preview.hero.goToWalker(1)); await frames(3);
  const d0 = (await S()).dharma;
  if (touch) await tapBtn('context'); else await key('KeyF');
  s = await until('the talk menu', (x) => !!x.menu, 30000);
  const tk = await E(() => window.__preview.hero.talk.info());
  check(`the talk menu with ${who}: four rows at most; talk, greet, ask (the way, news), give, help, threaten`, s.menu && s.menu.length <= 4 && tk && ['m_talk', 'm_greet', 'm_ask', 'm_alms', 'm_help', 'm_intimidate'].every((o) => tk.all.includes(o)), tk);
  if (touch) await shot('talk', 'the talk menu with a person of the town (tap a row)', 5);
  else await shot('talk', 'the talk menu (keys 1-4, G greet, hold T threaten)');
  // a choice: the digits (desktop) or the rows (phone) of More… / Ask, then its row; a hostile row is held
  const talkPick = async (opt, held) => {
    await sleep(450);
    const ks = await E((o) => window.__preview.hero.talk.keysFor(o), opt);
    for (let i = 0; i < ks.length; i++) {
      const last = i === ks.length - 1;
      if (!touch) { if (last && held) { await page.keyboard.down(ks[i]); await frames(4); await sleep(800); await frames(4); await page.keyboard.up(ks[i]); await frames(2); } else await key(ks[i]); continue; }
      const info = await E(() => window.__preview.hero.talk.info()); const o = info.list[Number(ks[i].slice(5)) - 1];
      if (last && held) { const p = await E((x) => { const r = document.querySelector(`#hero-ui .tk-row[data-hc="${x}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, o); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }); await frames(4); await sleep(800); await frames(4); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(3); }
      else { await page.tap(`#hero-ui .tk-row[data-hc="${o}"]`); await sleep(450); }
      await frames(2);
    }
  };
  if (touch) await talkPick('m_greet'); else await key('KeyG');
  await frames(3);
  s = await S();
  check('namaskara: folded hands, an answer, Dharma up (doc 12 C12.3)', s.dharma > d0 && !!s.line, { dharma: [d0, s.dharma], line: s.line });
  if (touch) await tapBtn('context'); else await key('KeyF');
  await until('the menu again', (x) => !!x.menu, 90000);
  await talkPick('m_directions');
  await frames(3);
  s = await S();
  // (what was said, from the log: somebody else nearby may say a word right after the answer)
  const told = (s.talkLog || []).filter((l) => l.startsWith('says: ')).map((l) => l.slice(6)).join(' ');
  check('ask the way: how many paces and a direction', /\d+ (paces|कदम|क़दम) ?\S+/.test(told), told);
  if (touch) await tapBtn('context'); else await key('KeyF');
  await until('the menu again', (x) => !!x.menu, 90000);
  const d1 = (await S()).dharma;
  await talkPick('m_alms');
  await frames(3);
  s = await S();
  check('give alms (food from the satchel): Dharma up', s.dharma > d1, { dharma: [d1, s.dharma], line: s.line });
  if (touch) await tapBtn('context'); else await key('KeyF');
  await until('the menu again', (x) => !!x.menu, 90000);
  const d2 = (await S()).dharma;
  await talkPick('m_intimidate', true);
  await until('threatened', (x) => !x.menu, 30000);
  s = await S();
  check('intimidate: Dharma down, the person steps back', s.dharma < d2, { dharma: [d2, s.dharma], line: s.line });

  // ---------------------------------------------------------------- 10. the satchel: eat to heal
  step('satchel');
  await E(() => window.__preview.hero.hurt(45)); await frames(2);
  const before = await S(); const hp = before.hp;
  if (touch) {
    const p = await btn('satchel');
    const had = await E(() => window.__preview.hero._h.satchel.items().map((x) => x.id + x.n).join());
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] });
    // (a tap or a long press, as the game's constant says; the finger is lifted late: the click of the press that opened the bag
    // must not fall on the first row of it)
    const lift = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); if (BAG_TAP) await lift();
    await until(BAG_TAP ? 'the satchel opens at a tap' : 'the satchel opens at a long press', (x) => x.satchel, 30000); await page.waitForTimeout(450); if (!BAG_TAP) await lift(); await frames(2);
    { const o = await E(() => ({ open: window.__preview.hero._h.satchelOpen, has: window.__preview.hero._h.satchel.items().map((x) => x.id + x.n).join() })); check(`the ${BAG_TAP ? 'tap' : 'long press'} that opens the bag eats nothing out of it`, o.open && o.has === had, { had, ...o }); }
    await shot('satchel', 'the satchel: food and medicine, tap to eat', 6);
    await page.tap('#hero-ui .hc-row[data-hc="item_meal_odana"]');
  } else {
    await page.keyboard.down('KeyC'); await until('the satchel opens (C held)', (x) => x.satchel, 30000);
    await shot('satchel', 'the satchel (C held)');
    await page.keyboard.up('KeyC'); await frames(2);
    await key('Digit2');
    if ((await S()).satchel) await page.click('#hero-ui .hc-row[data-hc="item_meal_odana"]');
  }
  s = await until('eaten: prana up', (x) => x.hp >= hp + 30, 120000);   // the toast may already be another one on a slow machine
  // (prana also comes back by itself out of a fight: on a slow machine the +30 can come before the meal is done, and
  // the quick slot below is refused while he still eats)
  await page.waitForFunction(() => !window.__preview.hero._h.satchel.eating, null, { timeout: 120000 * (process.env.CI ? 3 : 1) }).catch(() => {});
  check('eat a meal of odana from the satchel: one meal less, prana +40', s.hp >= hp + 30 && s.items.item_meal_odana === before.items.item_meal_odana - 1, { before: hp, after: s.hp, toast: s.toast, meals: [before.items.item_meal_odana, s.items.item_meal_odana] });
  const q0s = await S();
  if (touch) await tapBtn('quick'); else await key('Digit1');
  s = await until('quick slot eaten', (x) => (x.items.item_apupa || 0) < (q0s.items.item_apupa || 0) && /^(Eaten|खाया)/.test(x.toast || ''), 30000);
  check('quick-use slot (1 / the quick button): an apupa cake eaten', (s.items.item_apupa || 0) < (q0s.items.item_apupa || 0), { apupa: [q0s.items.item_apupa, s.items.item_apupa], hp: [q0s.hp, s.hp] });

  if (touch && !BAG_TAP) {
    await page.waitForFunction(() => !window.__preview.hero._h.satchel.eating, null, { timeout: 120000 * (process.env.CI ? 3 : 1) }).catch(() => {});
    const q1s = await S(); await tapBtn('satchel'); s = await until('a tap on the bag eats the first quick food', (x) => (x.items.item_apupa || 0) < (q1s.items.item_apupa || 0), 30000);
    check('a short tap on the bag eats the first quick food, the bag stays shut (BAG_OPENS_AT_TAP is false)', (s.items.item_apupa || 0) === q1s.items.item_apupa - 1 && !s.satchel, { apupa: [q1s.items.item_apupa, s.items.item_apupa], open: s.satchel });
  }

  // ---------------------------------------------------------------- 11. pick up, throw (a noise where it lands), drop
  step('pick up and throw');
  await E(() => window.__preview.hero.goToThing('stone')); await frames(3);
  if (touch) await tapBtn('context'); else await key('KeyF');
  s = await until('a stone in the hand', (x) => x.held === 'stone', 30000);
  check('pick up a stone (F / context)', s.held === 'stone', s.carryLog);
  if (touch) await tapBtn('attack'); else { await page.mouse.move(640, 300); await page.mouse.down(); await page.mouse.up(); }
  s = await until('thrown and landed', (x) => x.carryLog.some((l) => l.startsWith('landed')), 30000);
  check('throw it where the camera looks: it lands and makes a noise', !s.held && s.carryLog.some((l) => l.startsWith('landed')), s.carryLog);
  await E(() => window.__preview.hero.goToThing('pot')); await frames(3);
  // the labels are renewed ten times a second.  Here they have "just been renewed" when he picks the pot up: the button must
  // read Drop in that same frame all the same (two runs in GitHub's queue tapped it while it was still Block, and kept the pot)
  if (touch) { for (let i = 0; i < 40 && !(await E(() => window.__preview.hero._h.ui.meaning.context === 'pick_up')); i++) await frames(1); await E(() => { window.__preview.hero._h.ui.tick = performance.now() + 600000; }); }
  if (touch) await tapBtn('context'); else await key('KeyF');
  await until('a pot in the hand', (x) => x.held === 'pot', 30000);
  if (touch) { const m = await E(() => { const u = window.__preview.hero._h.ui, w = u.btn.second.innerText; const r = { second: u.meaning.second, word: w }; u.tick = 0; return r; }); check('phone: the pot in the hand, the button reads Drop in the same frame', m.second === 'drop', m); await frames(1); }
  // (what lies under the finger and whether the game takes any button)
  const look = () => E(() => { const w = window.__preview, g = w.game && w.game._game, b = document.querySelector('#hero-ui .hc-btn[data-hc="second"]'), r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, u = document.elementFromPoint(x, y);
    return { word: b.innerText, on: b.classList.contains('on'), under: u && (u.dataset.hc || u.closest('.hc-btn')?.dataset.hc || u.id || u.className), locked: !!(g && g.inputLocked && g.inputLocked()), choice: !!(g && g.choice), ui: w.ui.mode(), body: document.body.className, crouch: w.hero.state().crouch }; });
  const seen = [await look()];
  if (touch) await tapBtn('second'); else await key('KeyG');
  seen.push(await look());
  s = await until('dropped', (x) => !x.held, 30000);
  if (s.held) console.log('  the pot stays in the hand:', JSON.stringify([...seen, await look()]));
  check('drop it (G / Drop)', !s.held && s.carryLog.some((l) => l.startsWith('dropped')), s.carryLog);

  // ---------------------------------------------------------------- 12. performance with the controls on, and the Controls page
  await home(); await frames(8);
  const q1 = await E(() => window.__preview.quality());
  R.perf.end = { tier: q1.tier, calls: q1.calls, js: q1.js, jsMax: q1.jsMax };
  R.perf.heroMs = await E(() => { const h = window.__preview.hero._h; const t = performance.now(); for (let i = 0; i < 20; i++) { h.move(1 / 30); h.update(1 / 30, 1 / 30); } return Math.round((performance.now() - t) / 20 * 100) / 100; });
  check('performance: the hero controls cost little JS a frame', R.perf.heroMs < 6, R.perf);
  if (touch) check('phone budget with a horse and a chariot near: at most 230 draw calls', q1.calls <= 230, R.perf.end);
  step('controls page');
  if (touch) await page.tap('.ui-pausebtn'); else await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 30000 });
  if (touch) await page.tap('[data-ui="controls"]'); else await page.click('[data-ui="controls"]');
  await sleep(500);
  const cp = await E(() => ({ screen: window.__preview.ui.screen(), rows: document.querySelectorAll('.cp tr').length, lit: document.querySelector('.cp th.lit')?.textContent }));
  check('the Controls page of the pause menu lists the bindings (keyboard, gamepad, touch)', cp.screen === 'controls' && cp.rows > 30, cp);
  await shot('controls', 'the Controls page (pause menu)', 7);
  await E(() => window.__preview.game.lang('hi')); await E(() => { const u = window.__preview.ui; }); await sleep(300);
  await page.click('[data-ui="tab_map"]').catch(() => {}); await sleep(200);
  await page.click('[data-ui="map_more"]').catch(() => {}); await sleep(200); await page.click('[data-ui="tab_controls"]').catch(() => {}); await sleep(400);
  const hi = await E(() => document.querySelector('.cp h4')?.textContent);
  check('the Controls page in Hindi', /[ऀ-ॿ]/.test(hi || ''), hi);
  if (!touch) await shot('controls_hi', 'the Controls page in Hindi');
  await E(() => window.__preview.game.lang('en'));

  R.errors.push(...(await E(() => window.__preview.errors.slice())));
  check('no page errors', R.errors.length === 0, R.errors.slice(0, 5));
  R.seconds = Math.round((Date.now() - t0) / 1000);
  await ctx.close();
}

try {
  const only = process.env.CONTROLS_ONLY;
  const runs = [];
  if (!only || only === 'desktop') runs.push(() => run('desktop', { viewport: { width: 1280, height: 720 } }));
  if (!only || only === 'phone') runs.push(() => run('phone', { ...playwright.devices['Pixel 7 landscape'] }));
  const out = await Promise.allSettled(runs.map((r) => r()));
  for (const o of out) if (o.status === 'rejected') { failed = true; console.error('FAIL', o.reason); report.crash = String(o.reason && o.reason.stack || o.reason); }
  // the picture sheet: the phone's pictures, three across
  const SHEET = process.env.SHEET || path.join(OUT, 'controls_sheet.jpg');
  if (sheet.length) {
    const sharp = require('sharp');
    sheet.sort((a, b) => a.order - b.order);
    const meta = await sharp(sheet[0].file).metadata();
    const W = 640, Hh = Math.round(W * meta.height / meta.width), cols = 3, rows = Math.ceil(sheet.length / cols);
    const tiles = [];
    for (let i = 0; i < sheet.length; i++) {
      const img = await sharp(sheet[i].file).resize(W, Hh, { fit: 'cover' }).toBuffer();
      const label = Buffer.from(`<svg width="${W}" height="26"><rect width="100%" height="100%" fill="#120d08" opacity="0.8"/><text x="8" y="18" font-family="sans-serif" font-size="14" fill="#f3d08a">${sheet[i].note.replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 88)}</text></svg>`);
      tiles.push({ input: img, left: (i % cols) * W, top: Math.floor(i / cols) * (Hh + 26) + 26 }, { input: label, left: (i % cols) * W, top: Math.floor(i / cols) * (Hh + 26) });
    }
    await sharp({ create: { width: W * cols, height: rows * (Hh + 26), channels: 3, background: '#000' } }).composite(tiles).jpeg({ quality: 86 }).toFile(SHEET);
    report.sheet = SHEET; console.log('picture sheet:', SHEET);
  }
} catch (e) { failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e); }
report.passed = !failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
console.log(failed ? 'CONTROLS: FAILED' : 'CONTROLS: ALL PASSED');
process.exit(failed ? 1 : 0);
