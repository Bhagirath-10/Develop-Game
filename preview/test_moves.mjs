// Automatic check of the hero's deeds on foot and the views (src/game/player/acts.js, view.js): every new action
// through real input on a desktop (keyboard and mouse) and on a phone held sideways (touch: the buttons, the stick):
// the first-person view, the gesture wheel, sitting on a cot / stool, praying at a shrine, drinking at a well and the
// river, shoving a person, the stealth takedown (a choke, and the silent kill with a blade), the camera swinging back
// behind a horse, the breath coming back slower when badly hurt, and the rows of the Controls page.
//   node preview/test_moves.mjs            (after: npm run build)
// Env: MOVES_ONLY=desktop|phone.  Writes preview/out/moves/report.json and the pictures; exits with 1 on a failed check
// or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('MOVES_ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'moves');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function run(name, opts) {
  const R = { checks: [], errors: [], shots: [] };
  report.runs[name] = R;
  const touch = name === 'phone';
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/?q=low`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded', loadErr.length === 0 && (await E(() => !!window.__preview.hero)), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const S = () => E(() => window.__preview.hero.state());
  const until = async (what, fn, ms = 60000) => {
    const end = Date.now() + ms * (process.env.CI ? 3 : 1);
    for (;;) { const s = await S(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { if (touch) console.log(`  touches: ${JSON.stringify(await E(() => [window.__touches, window.__preview.frames, Math.round(performance.now())]))}`); check(what, false, { ...(await E(() => { const P = window.__preview, st = P.state(), g = P.game._game, h = g.heroF0();
      return { at: [st.x_km, st.y_km], running: g.runner.busy, near: [...g.npcs.values()].map((n) => [n.npcId || n.localId || n.id, Math.round(n.pos.distanceTo(h) * 10) / 10]).filter((x) => x[1] < 8).slice(0, 5) }; })), first: s.first, menu: s.menu, drawn: s.drawn, crouch: s.crouch, ctx: s.ctx, mode: s.mode, busy: s.busy, context: s.context, spot: s.spot, td: s.td, acts: s.acts, log: s.actLog, toast: s.toast }); return s; } await frames(1); }
  };
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const shot = async (file, note) => { if ((await E(() => window.__preview.ui.mode())) === 'play') await frames(2); else await sleep(600); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); };
  const key = async (k) => { await page.keyboard.press(k); await frames(2); };
  const cdp = touch ? await ctx.newCDPSession(page) : null;
  const vp = page.viewportSize();
  const btn = async (n) => E((x) => { const b = document.querySelector(`#hero-ui .hc-btn[data-hc="${x}"]`); if (!b || !b.classList.contains('on')) return null; const r = b.getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top + r.height / 2; const top = document.elementFromPoint(x0, y0); if (!top || !b.contains(top)) return null; return { x: x0, y: y0, text: b.textContent }; }, n);   // (shown, and a finger there meets this button)
  const touchAt = async (p) => { await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await frames(2); };
  const tapBtn = async (n) => {
    let p = await btn(n);
    // the view button sits in the top bar's tray: "more" opens it (src/ui/controls.js)
    if (!p && n === 'view') { const m = await btn('more'); if (m) { await touchAt(m); await frames(2); p = await btn(n); } }
    const end = Date.now() + 60000 * (process.env.CI ? 3 : 1); while (!p && Date.now() < end) { await frames(1); p = await btn(n); }
    // where it stands once the layout is still (a tray that slides open)
    for (let k = 0, q; p && k < 10; k++) { await frames(1); q = await btn(n); if (q && Math.hypot(q.x - p.x, q.y - p.y) < 1) break; if (q) p = q; }
    if (!p) { check(`touch button ${n} shown`, false); return false; } await touchAt(p); return true;
  };
  const stick = async (dy, on = true) => {
    const st = { x: vp.width * 0.18, y: vp.height * 0.7, id: 0 };
    if (!on) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(1); return; }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [st] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...st, y: st.y + dy }] }); await frames(2);
  };
  const home = async () => { await E(() => { const P = window.__preview; P.teleportKm(window.__home.x, window.__home.y); P.face(0); P.setView('follow'); }); await frames(3); };
  await E(() => { const st = window.__preview.state(); window.__home = { x: st.x_km, y: st.y_km }; window.__crimes = []; window.__preview.game._game.bus.on('Crime', (e) => window.__crimes.push(e.kind)); });
  await frames(6);

  // what the fingers met and what the game made of it, for a tap that did nothing (printed with a failed wait)
  if (touch) await E(() => { const h = window.__preview.hero._h, L = window.__touches = [], at = () => [window.__preview.frames, Math.round(performance.now())], put = (...x) => { L.push([...x, ...at()]); if (L.length > 14) L.shift(); };
    for (const t of ['pointerdown', 'pointerup', 'pointercancel']) addEventListener(t, (e) => put(t, (e.target.closest && e.target.closest('[data-hc]') || {}).dataset?.hc || e.target.id || e.target.tagName), true);
    const press = h.input.press.bind(h.input); h.input.press = (n) => { put('press', n); return press(n); }; const act = h.doContext.bind(h); h.doContext = () => { const a = h.contextAction(), r = act(); put('did', a, r, window.__preview.game._game.inputLocked()); return r; }; });

  // ---------------------------------------------------------------- 1. the first-person view
  step('first person');
  if (touch) await tapBtn('view'); else await key('KeyV');
  let s = await until('first person on', (x) => x.first);
  await frames(3);
  const cam1 = await E(() => window.__preview.hero.camera());
  check(touch ? 'the view button: through the hero\'s eyes (camera at his head, his body hidden)' : 'V: through the hero\'s eyes (camera at his head, his body hidden)', s.first && cam1.dxz < 0.6 && cam1.dy > 1.1 && cam1.dy < 2.0 && !cam1.visible, cam1);
  await shot('first_person', 'the first-person view');
  if (touch) await tapBtn('view'); else await key('KeyV');
  s = await until('first person off', (x) => !x.first);
  await frames(3);
  const cam2 = await E(() => window.__preview.hero.camera());
  check('the view again: over the shoulder (the camera behind, the body shown)', !s.first && cam2.dxz > 1.5 && cam2.visible, cam2);
  if (!touch) {
    const view = () => E(() => window.__preview.state().view), press = async () => { await page.keyboard.press('Shift+KeyV'); await frames(2); return view(); };
    const was = await E(() => document.body.classList.contains('debug')); await E(() => document.body.classList.remove('debug')); const player = await press();
    await E(() => document.body.classList.add('debug')); const v = await press(), back = await press(); if (!was) await E(() => document.body.classList.remove('debug'));
    check('Shift+V: nothing for a player, the flight view for the review', player === 'follow' && v === 'aerial' && back === 'follow', { player, v, back });
  }

  // ---------------------------------------------------------------- 2. gestures
  step('gestures');
  await home();
  if (touch) {
    const p = await (async () => { const end = Date.now() + 30000; for (;;) { const b = await btn('context'); if (b && /Gesture/.test(b.text)) return b; if (Date.now() > end) return b; await frames(1); } })();
    check('phone: standing still with nothing about, the context button is "Gesture"', p && /Gesture/.test(p.text), p);
    if (p) await touchAt(p);
    s = await until('the gesture wheel opens', (x) => x.wheel);
    await shot('gesture_wheel', 'the gesture wheel (the context button while standing still; tap one)');
    await sleep(400); await touchAt({ x: 60, y: vp.height - 60 });
    s = await until('a touch beside the wheel puts it away', (x) => !x.wheel); check('phone: a touch beside the wheel puts it away', !s.wheel, { wheel: s.wheel });
    await sleep(400); { const q = await btn('context'); if (q) await touchAt(q); } s = await until('the wheel opens again', (x) => x.wheel);
    const slot = await E(() => window.__preview.hero.gestureSlot('g_wave'));
    await sleep(400); await touchAt(slot);
    s = await until('waving', (x) => x.busy === 'g_wave');
    check('phone: tap a gesture on the wheel: the hero waves', s.busy === 'g_wave' && !s.wheel, { busy: s.busy, wheel: s.wheel });
    await until('the wave ends', (x) => !x.busy);
  } else {
    await key('KeyB');
    s = await until('namaskara', (x) => x.busy === 'g_namaste');
    check('tap B: namaskara (folded hands)', s.busy === 'g_namaste', s.busy);
    await until('the namaskara ends', (x) => !x.busy);
    await page.keyboard.down('KeyB');
    s = await until('the gesture wheel (B held)', (x) => x.wheel);
    const slot = await E(() => window.__preview.hero.gestureSlot('g_taunt'));
    await page.mouse.move(slot.x, slot.y); await frames(2);
    await shot('gesture_wheel', 'the gesture wheel (B held, the mouse picks)');
    await page.keyboard.up('KeyB'); await frames(2);
    s = await until('slapping the arms', (x) => x.busy === 'g_taunt');
    check('hold B: the gesture wheel; let go on one: the hero slaps his arms (a challenge)', s.busy === 'g_taunt' && !s.wheel, { busy: s.busy, wheel: s.wheel });
    await frames(6); await shot('taunt', 'slapping the arms (taal thokna)');
    await until('the taunt ends', (x) => !x.busy);
    // sit down on the ground from the wheel, get up by walking
    await page.keyboard.down('KeyB'); await until('the wheel again', (x) => x.wheel);
    const sl2 = await E(() => window.__preview.hero.gestureSlot('g_meditate'));
    await page.mouse.move(sl2.x, sl2.y); await frames(2); await page.keyboard.up('KeyB'); await frames(2);
    await E(() => window.__preview.hero.setDhyana(20));
    s = await until('meditating', (x) => x.busy === 'g_meditate' && x.clip === 'sit_cross');
    await frames(10); await sleep(1500); await frames(4);
    const sm = await S();
    check('meditate (the wheel): he sits cross-legged and dhyana comes back', sm.busy === 'g_meditate' && sm.clip === 'sit_cross' && sm.dhyana > 20, { busy: sm.busy, clip: sm.clip, dhyana: sm.dhyana, context: sm.context });
    { const off = await E(() => window.__preview.hero.state().shieldOff); check('sitting on the ground: the shield is on his back, not in the air over him', off === null || off < 0.4, off); }
    await shot('meditate', 'meditating (sit_cross, folded hands)');
    await page.keyboard.down('KeyW'); s = await until('up again', (x) => !x.busy); await page.keyboard.up('KeyW');
    check('walking gets him up', !s.busy, s.busy);
  }

  // ---------------------------------------------------------------- 3. sit on a cot (desktop) / a stool (phone)
  step('sit');
  const seat = touch ? 'stool' : 'charpai';
  let at = null;
  for (let k = 0; k < 4; k++) {      // somebody may walk up to him: the button says Talk then, so another free seat is chosen
    at = await E((id) => window.__preview.hero.goToSpot(id), seat); await frames(6);
    if (!at || (await S()).context === 'sit') break;
  }
  if (at) {
    s = await until(`the context is "sit" by the ${seat}`, (x) => x.context === 'sit');
    const y0 = s.y;
    if (touch) await tapBtn('context'); else await key('KeyF');
    s = await until('sitting', (x) => x.busy === 'sit');
    await frames(4); s = await S();
    check(`${touch ? 'the context button' : 'F'} by a ${seat}: he sits on it (sit_cross, on the seat)`, s.busy === 'sit' && s.clip === 'sit_cross' && s.y > y0 + 0.1 && s.context === 'stand_up', { y0, y: s.y, clip: s.clip, context: s.context, at });
    { const drawn = await E((id) => { const P = window.__preview, h = P.game._game.state.pos, m = P.game._game.world.props.models.get(id); let best = 99; for (const { im } of m ? m.lod[0] : []) for (let i = 0; i < (im.visible ? im.count : 0); i++) { const a = im.instanceMatrix.array, k = i * 16; best = Math.min(best, Math.hypot(a[k + 12] - h.x, a[k + 14] - h.z)); } return +best.toFixed(2); }, seat); check('the seat under him is drawn (he does not sit on air)', drawn < 1.5, drawn); }
    { const off = await E(() => window.__preview.hero.state().shieldOff); check('sitting on a seat: the shield is on his back, not in the air over him', off === null || off < 0.4, off); }
    await shot('sit', `sitting on a ${seat}`);
    if (touch) await stick(-60); else await page.keyboard.down('KeyW');
    s = await until('stood up', (x) => !x.busy);
    if (touch) await stick(0, false); else await page.keyboard.up('KeyW');
    check('moving stands him up', !s.busy, s.busy);
  } else check(`a ${seat} near the start`, false);

  if (!touch) {
    // ---------------------------------------------------------------- 4. pray at a shrine
    step('pray');
    const sh = await E(() => window.__preview.hero.goToSpot('shrine')); await frames(3);
    if (sh) {
      await E(() => window.__preview.hero.setDhyana(10));
      s = await until('the context is "pray" at the shrine', (x) => x.context === 'pray');
      const d0 = s.dharma;
      await key('KeyF');
      s = await until('praying', (x) => x.busy === 'pray');
      await frames(6); await shot('pray', 'praying at a shrine (folded hands, a bow)');
      s = await until('the prayer ends', (x) => !x.busy, 60000);
      check('F at a shrine: he prays, dhyana fills (+40), Dharma +1 once a day', s.dhyana >= 45 && s.dharma > d0, { dhyana: s.dhyana, dharma: [d0, s.dharma], toast: s.toast, at: sh });
    } else check('a shrine on the loaded tiles', false);

    // ---------------------------------------------------------------- 5. drink at a well and at the river
    step('drink');
    const wl = await E(() => window.__preview.hero.goToSpot('well')); await frames(3);
    if (wl) {
      await E(() => { const h = window.__preview.hero; h.heal(100); h.hurt(40); h.setBala(10); });
      s = await until('the context is "drink" at the well', (x) => x.context === 'drink');
      const hp0 = s.hp;
      await key('KeyF');
      s = await until('drinking', (x) => x.busy === 'drink');
      s = await until('drunk', (x) => !x.busy, 60000);
      check('F at a well: he drinks: prana +15, bala up', s.hp >= hp0 + 14 && s.bala >= 45, { hp: [hp0, s.hp], bala: s.bala, at: wl });
    } else check('a well on the loaded tiles', false);
    const riv = await E(() => window.__preview.hero.goToWater(9.78, 9.27, 0.3));
    if (riv) {
      await E((w) => { window.__preview.placeKm(w.x, w.y); window.__preview.setView('follow'); }, riv); await frames(3);
      s = await until('the context is "drink" at the river', (x) => x.context === 'drink' && x.spot === 'water', 30000);
      const pr = () => E(() => { const g = window.__preview.game._game; g.updatePrompt(); g.tvT = -1; g.tvCache = undefined; return { prompt: g.hud.lastPrompt, go: !!g.travelNow(), far: !!(g.campaign && g.campaign.travelOffer()) }; });
      const p1 = await pr(); check('at the river the journey waits: Drink, not "Go there"', p1.go === false && !/^(Go there|वहाँ)/.test(p1.prompt || ''), p1);
      await key('KeyF');
      s = await until('drinking from the river', (x) => x.busy === 'drink' && x.clip === 'crouch_walk', 30000);
      const p2 = await pr(); check('nor is it offered while he drinks', p2.go === false && !/^(Go there|वहाँ)/.test(p2.prompt || ''), p2);
      await frames(4); await shot('drink_river', 'drinking from the river (crouched, a hand to the mouth)');
      s = await until('drunk', (x) => !x.busy, 60000);
      check('F at the river\'s edge: he kneels and drinks', s.acts.drink >= 2, s.acts);
      const q = await E(() => {
        const g = window.__preview.game._game, a = g.c.heroControls.acts, c = a.contextLast, l = g.heat.level, ask = () => { g.tvT = -1; g.tvCache = undefined; return !!g.travelNow(); };
        const hc = g.c.heroControls; a.contextLast = () => null; hc.otherAt = 0; const far = !!g.campaign.travelOffer(), free = ask(); g.heat.level = 1; const hunted = ask(); g.heat.level = l; hc.otherAt = performance.now(); const just = ask(); a.contextLast = c; g.tvCache = undefined; return { far, free, hunted, just };
      });
      check('"Go there" is no way out of a chase, and does not take the place of a Talk of a moment ago', q.free === q.far && !q.hunted && !q.just, q);
    } else check('the river\'s edge near the bathing steps', false);
  }

  // ---------------------------------------------------------------- 6. shove a person (a key; walking into him)
  step('shove');
  await home();
  if (!touch) {
    const who = await E(() => window.__preview.hero.goToWalker(0, 1.0)); await frames(3);
    const w0 = (await E(() => window.__preview.hero.walkers())).find((w) => w.name === who);
    await key('KeyG');
    s = await until('shoved', (x) => x.acts.shove >= 1, 30000);
    await frames(4);
    const w1 = (await E(() => window.__preview.hero.walkers())).find((w) => w.name === who);
    check('G: shove the person in front (he steps back, says something)', s.acts.shove >= 1 && w1.dist > w0.dist + 0.3, { before: w0, after: w1, line: s.line, log: s.actLog });
    // Krishna, an elder or a queen (actors.js REVERED): the same man under such an id is neither shoved nor struck, and it costs nothing
    if (await E(() => window.__preview.hero.goToWalker(0, 1.0))) {
      await frames(3);
      const rv = await E(async () => { const h = window.__preview.hero._h, a = h.actorsNear(h.state.pos, 1.8).find((x) => x.kind === 'walker'); if (!a) return null; const c = a.ref.c; a.ref.c = { ...c, id: 'krishna' }; const beside = h.actorsNear(h.state.pos, 3).filter((x) => x !== a && x.kind === 'walker' && x.ref.c).map((x) => [x, x.ref.c]); for (const [x, k] of beside) x.ref.c = { ...k, id: 'krishna' };      // (whoever stands beside him is one of them too: the blow would land there)
        const p0 = a.pos().clone(), d0 = h.dharma(), n = { shove: h.acts.counts.shove, log: h.melee.log.length };
        h.acts.shoveT = 0; const shoved = h.acts.shove(a); h.state.yaw = Math.atan2(p0.x - h.state.pos.x, p0.z - h.state.pos.z);
        const landed = h.melee.resolve({ kind: 'light', move: 'jab', weapon: 'fists' }); const log = h.melee.log.slice(n.log);
        a.ref.c = c; for (const [x, k] of beside) x.ref.c = k; return { revered: true, shoved, landed, log, toast: h.lastToast, moved: a.pos().distanceTo(p0), dharma: h.dharma() - d0 }; });
      check('Krishna and the elders cannot be shoved or struck; it costs nothing', rv && !rv.shoved && !rv.landed && rv.moved < 0.05 && rv.dharma === 0 && rv.log.some((l) => /^spared/.test(l)) && !rv.log.some((l) => /^innocent/.test(l)), rv);
    }
  }
  const who2 = await E(() => window.__preview.hero.goToWalker(2, 1.3)); await frames(3);
  const sh0 = (await S()).acts.shove;
  if (touch) await stick(-50); else await page.keyboard.down('KeyW');
  // he keeps walking at the man (who may step on to his next errand meanwhile): the camera turned to him each frame, as a
  // player steers at a person he means to walk into
  const aim = () => E((name) => { const h = window.__preview.hero._h, s = h.state; const n = h.walkers().find((w) => h.actorFor('walker', w).name() === name); if (!n) return;
    const p = h.actorFor('walker', n).pos(s.pos.clone()); s.camYaw = Math.atan2(p.x - s.pos.x, p.z - s.pos.z); }, who2);
  // (30 s, and 40 frames at least: a slow runner's frame is seconds long)
  { const endW = Date.now() + 30000 * (process.env.CI ? 3 : 1); for (let i = 0; (Date.now() < endW || i < 40) && !((await S()).acts.shove > sh0); i++) { await aim(); await frames(1); } }
  s = await until('shoved by walking into him', (x) => x.acts.shove > sh0, 5000);
  if (touch) await stick(0, false); else await page.keyboard.up('KeyW');
  check(`walking into ${who2} shoves him out of the way`, s.acts.shove > sh0, { log: s.actLog });

  // ---------------------------------------------------------------- 7. the stealth takedown: a choke (non-lethal)
  step('takedown');
  // (sneaking first: the mission's people turn to a hero who walks up, not to one who sneaks)
  await home(); await E(() => { window.__crimes.length = 0; });
  if (touch) await tapBtn('second'); else await key('ControlLeft');
  await until('sneaking', (x) => x.crouch);
  const id1 = await E(() => window.__preview.hero.spawnBehind(1.0));
  await page.waitForFunction((id) => window.__preview.hero.npc(id)?.loaded, id1, { timeout: 120000 }).catch(() => {});
  s = await until('behind him, sneaking: the context is the takedown', (x) => x.crouch && x.context === 'takedown');
  await shot('takedown_prompt', 'sneaking up behind a guard: the takedown prompt');
  if (touch) await tapBtn('context'); else await key('KeyF');
  s = await until('the choke', (x) => x.busy === 'takedown');
  await frames(4); await shot('choke', 'the choke from behind');
  s = await until('the choke ends', (x) => !x.busy, 30000);
  await frames(2);
  const n1 = await E((id) => window.__preview.hero.npc(id), id1);
  const cr1 = await E(() => window.__crimes.slice());
  check(`${touch ? 'the context button' : 'F'} behind him, sneaking: the choke knocks him out (not dead); a crime (down_guard)`, n1 && n1.down && !n1.dead && cr1.includes('down_guard'), { npc: n1, crimes: cr1, log: s.actLog });
  await E(() => window.__preview.hero.wakeAll()); await frames(3);
  const n1b = await E((id) => window.__preview.hero.npc(id), id1);
  check('the knocked-out man wakes again (after two minutes)', n1b && !n1b.down, n1b);
  await E((id) => window.__preview.game._game.despawnNpc(id), id1);

  // ---------------------------------------------------------------- 8. the silent kill with a blade
  step('silent kill');
  await home(); await E(() => { window.__crimes.length = 0; });
  // nobody after him: somebody may have seen the choke, and with a watchman within 12 m the sword comes out by itself; then
  // the phone's sneak button is Block and the weapon button puts the sword away (0 of 5 tries; without a watchman 11 of 12)
  await E(() => { const g = window.__preview.game._game, h = window.__preview.hero._h; if (g.heat) g.heat.clear(true); h.weapons.holster(); h.tactics.autoDrawn = null; h.tactics.declined = false; }); await frames(2);
  // sneak, then draw the sword (on the phone the melee layout has no sneak button: sneak first)
  if (touch) { await tapBtn('second'); await tapBtn('weapon'); } else { await key('ControlLeft'); await key('KeyR'); }
  await until('sneaking with the sword drawn', (x) => x.crouch && x.drawn);
  const id2 = await E(() => window.__preview.hero.spawnBehind(1.0));
  await page.waitForFunction((id) => window.__preview.hero.npc(id)?.loaded, id2, { timeout: 120000 }).catch(() => {});
  s = await until('the silent kill offered', (x) => x.crouch && x.drawn && x.context === 'takedown_kill');
  const d2 = s.dharma;
  if (touch) {
    const b = await btn('attack');
    check('phone: the Strike button reads "Silent kill"', b && /Silent kill/.test(b.text), b);
    await tapBtn('attack');
  } else { await page.mouse.move(640, 360); await page.mouse.down(); await page.mouse.up(); await frames(2); }
  s = await until('the kill', (x) => x.busy === 'takedown', 30000);
  await frames(5); await shot('silent_kill', 'the silent kill with the copper sword');
  s = await until('done', (x) => !x.busy, 30000); await frames(2);
  const n2 = await E((id) => window.__preview.hero.npc(id), id2);
  const cr2 = await E(() => window.__crimes.slice());
  check(`${touch ? 'Silent kill' : 'a strike'} behind him with a blade: he dies silently; a crime (kill_guard), Dharma -10`, n2 && n2.dead && cr2.includes('kill_guard') && s.dharma <= d2 - 10, { npc: n2, crimes: cr2, dharma: [d2, s.dharma] });
  if (touch) await tapBtn('weapon'); else await key('KeyR');
  await E((id) => window.__preview.game._game.despawnNpc(id), id2);

  if (!touch) {
    // ---------------------------------------------------------------- 9. bala comes back slower when badly hurt
    const regen = await E(() => {
      const h = window.__preview.hero._h; const m = h.moves; const out = [];
      for (const hp of [20, 100]) { h.heal(100); if (hp < 100) h.hurt(100 - hp); m.bala = 0; m.balaRestT = 0; m.regen(1); out.push(m.bala); }
      h.heal(100); m.bala = 100; return out;
    });
    check('bala fills half as fast with prana under 30', regen[0] > 0 && regen[0] < regen[1] * 0.6, regen);

    // ---------------------------------------------------------------- 10. the camera swings back behind the horse
    step('horse camera');
    await home(); await E(() => { const g = window.__preview.game._game; if (g.heat) g.heat.clear(true); }); await frames(2);      // (the watch is still after him from the silent kill)
    const horse = await E(async () => { const h = window.__preview.hero._h; if (!h.mount.horse) await h.mount.spawnHorse(); h.mount.horse.state = 'waiting'; h.mount.horse.pos.copy(h.state.pos).add({ x: 2.5, y: 0, z: 0 }); return true; }).catch((e) => String(e));
    if (horse === true) {
      await E(() => window.__preview.hero.nextTo('horse')); await frames(2);
      await key('KeyF');
      s = await until('mounted', (x) => x.mount.riding, 30000);
      await key('KeyW'); await key('KeyW');
      await until('trotting', (x) => x.mount.horse?.speed > 2, 30000);
      await E(() => { const h = window.__preview.hero._h; h.state.camYaw = h.mount.horse.yaw + 1.6; });
      await frames(2);
      const off0 = await E(() => { const h = window.__preview.hero._h; let d = h.state.camYaw - h.mount.horse.yaw; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); });
      // it swings back after 1.6 s of play with no look, in about a second more: waited for in frames (a slow runner's
      // frame is a quarter second of play, whatever its length), at least 3.5 s
      const offNow = () => E(() => { const h = window.__preview.hero._h; let d = h.state.camYaw - h.mount.horse.yaw; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); });
      await sleep(3500); await frames(8);
      let off1 = await offNow();
      for (let i = 0; i < 60 && off1 >= 0.6; i++) { await frames(1); off1 = await offNow(); }
      check('riding: the look is free, and the camera swings back behind the horse by itself', off0 > 1.2 && off1 < 0.6, { off0, off1 });
      await shot('horse', 'riding: the camera back behind the horse');
      await key('KeyS'); await key('KeyS'); await key('KeyS');
      await until('stopped', (x) => x.mount.horse?.speed < 0.3, 60000);
      await key('KeyF'); await until('off', (x) => !x.mount.riding, 30000);
    } else check('a horse to ride', false, horse);

    // ---------------------------------------------------------------- 11. the Controls page
    step('controls page');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 30000 });
    await page.click('[data-ui="controls"]');
    await page.waitForSelector('.cp td', { timeout: 30000 }).catch(() => {});
    // the section headings and the first cell of each row (the words of the deeds were made short in the second wave:
    // "On foot: more", "Choke", "Look")
    const cells = await E(() => [...document.querySelectorAll('.cp h4, .cp td:first-child')].map((x) => x.textContent.trim()));
    const want = ['On foot: more', 'Gesture', 'Shove', 'Choke', 'Silent kill', 'Sit', 'Pray', 'Drink', 'View', 'Look'];
    check('the Controls page has a row for every new action', want.every((w) => cells.includes(w)), want.filter((w) => !cells.includes(w)));
    await shot('controls', 'the Controls page with the deeds on foot');
    await page.keyboard.press('Escape'); await sleep(300);
  }

  R.errors.push(...(await E(() => window.__preview.errors.slice())));
  check('no page errors', R.errors.length === 0, R.errors.slice(0, 5));
  R.seconds = Math.round((Date.now() - t0) / 1000);
  await ctx.close();
}

try {
  const only = process.env.MOVES_ONLY;
  if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } });
  if (!only || only === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'] });
} catch (e) { failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e); }
report.passed = !failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
console.log(failed ? 'MOVES: FAILED' : 'MOVES: ALL PASSED');
process.exit(failed ? 1 : 0);
