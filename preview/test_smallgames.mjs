// The missions' small games (src/game/smallgames/) in EVERY place of the missions that has one, played by the robot:
//   places   won and lost, on a small phone and a desktop, in English and Hindi: one result, the score the wins, a miss for
//            every lost round, all of it on the screen, buttons big enough for a finger and clear of the pause button, no
//            English and no raw ids in Hindi, and not too long
//   fair     a player who sees the right thing but whose hand is up to 0.1 to 0.25 s late: at difficulty 1 most win the first time; a slow phone is no harder
//   scene    a real mission: the window waits for the opening talk, hides (its clock stands) when a talk begins, a passer-by's
//            line does not stop it, and no other button than Pause is on the screen while it is up ("Say it back" too);
//            two of one stage come one after the other, none over a race, and one about a thing opens beside it
//            (their turn in the stage: test_order.mjs); played with a finger, the keys and a controller, with real presses
//   node test_smallgames.mjs      SMALL_PARTS=places,fair,scene   SMALL_SHOTS=0: no pictures   SMALL_TABLE=1: who wins how often
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('SMALL_PARTS', ['places', 'fair', 'scene']);
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'smallgames'), D = path.join(HERE, '..', 'game', 'missions'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const PARTS = (process.env.SMALL_PARTS || 'places,fair,scene').split(','), SHOTS = process.env.SMALL_SHOTS !== '0';
const list = [], seen = new Set();
const walk = (o, m) => { if (Array.isArray(o)) return o.forEach((x) => walk(x, m)); if (!o || typeof o !== 'object') return;
  const p = o.params || {}, k = o.minigame || p.minigame || p.kind; if (o.id && o.type === 'minigame' && !/archery/.test(k) && !(/recite/.test(k) && p.mode !== 'conch_breath') && !seen.has(m + o.id)) { seen.add(m + o.id); list.push({ m, id: o.id, k, params: p }); }
  Object.values(o).forEach((x) => walk(x, m)); };
for (const f of fs.readdirSync(D).sort()) if (f.endsWith('.json')) walk(JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), f.slice(0, -5));
let bad = 0, n = 0; const check = (name, ok, info) => { n++; if (!ok) bad++; if (!ok || info === true) console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' ' + JSON.stringify(info ?? '').slice(0, 600))); };
const server = await serve(Number(process.env.PORT || 0)), port = server.address().port;
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async (q) => { const page = await (await b.newContext({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(120000); page.on('pageerror', (e) => { console.log('PAGE ERROR', e.message); bad++; });
  await page.goto(`http://127.0.0.1:${port}/?q=phone&encounters=0&dynres=0${q}`); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length)); return page; };

// games from beginning to result, in the page; each o: { L, lang, bad, look, seed, late: s of the hand's delay, dt, stopAt }
const play = async (page, o) => (await plays(page, [o]))[0];
const plays = (page, all) => page.evaluate((all) => all.map(({ L, lang, bad, look, seed, late, dt, stopAt }) => {
  const g = window.__preview.game._game, s = g.sys, out = { results: [], misses: 0, texts: [], faults: [], t: 0, plays: [] };
  g.hud.setLang(lang); g.def = { ...g.def, id: L.m }; Object.defineProperty(s, 'ctx', { configurable: true, get: () => ({ text: (v) => (typeof v === 'string' ? v : v[lang] || v.en), getFlag: () => true, stage: null }) });
  const emit = g.bus.emit; g.bus.emit = function (k, e) { if (k === 'MinigameResult') out.results.push({ ...e }); else if (k === 'MinigameMiss') out.misses++; else return emit.call(this, k, e); };
  const px = (e) => e.getBoundingClientRect(), pause = document.querySelector('.ui-pausebtn'), pr = pause && pause.checkVisibility({ visibilityProperty: true }) ? px(pause) : null;
  const inspect = () => {
    const el = document.querySelector('.g-minigame'), p = px(el.querySelector('.sg-p')), F = (x) => { if (out.faults.length < 6) out.faults.push(`${s.mg.play}/${s.mg.scene} round ${s.mg.round} ${s.small.phase}: ${x}`); };
    if (p.left < 0 || p.top < 0 || p.right > innerWidth || p.bottom > innerHeight) F(`window off the screen ${[p.left, p.top, p.right, p.bottom].map(Math.round)}`);
    if (pr && p.left < pr.right && p.top < pr.bottom) F('window over the pause button');
    for (const e of el.querySelectorAll('button')) { const q = px(e); if (!q.width) continue; if (q.left < p.left || q.right > p.right + 1 || q.top < p.top || q.bottom > p.bottom + 1) F(`button ${e.dataset.k} outside`); if (!e.classList.contains('sg-x') && (q.height < 40 || q.width < 44)) F(`button ${e.dataset.k} too small ${Math.round(q.width)}x${Math.round(q.height)}`); if (e.scrollWidth > e.clientWidth + 1) F(`button ${e.dataset.k}: words cut`); }
    const h = el.querySelector('.sg-h'); if (h.scrollWidth > h.clientWidth + 1) F('title cut'); const say = el.querySelector('.sg-say'); if (px(say).height > 50) F('more than two lines: ' + say.textContent); if (!say.textContent.trim()) F('no words');
    const t = el.innerText.replace(/\s+/g, ' ').trim(); if (!out.texts.includes(t)) out.texts.push(t);
  };
  try {
    s.smallSeed = seed; s.startMinigame({ minigame: L.k, objectiveId: L.id, params: L.params }); const mg = s.mg; out.kind = mg && mg.kind; out.rounds = mg.rounds; out.need = mg.need; let was = '', since = 0; const D = dt || 0.05;
    for (; out.t < 240 && s.mg; out.t += D) {
      const G = s.small, st = G.phase + mg.round + mg.play + G.sayEl.textContent + G.btnList.length; if (!out.plays.includes(mg.play)) out.plays.push(mg.play); if (st !== was) { was = st; if (look) inspect(); }
      if (stopAt != null && out.t >= stopAt) { G.draw(true); out.open = true; break; }
      if (late == null || G.phase !== 'play') G.bot(bad); else { since += D; if (since >= late) { since = 0; G.bot(bad); } }        // (a late hand acts only now and then)
      s.updateMinigame(D);
    }
    if (!out.open) { if (s.mg) { out.stuck = true; s.closeMinigame(); } if (document.querySelector('.g-minigame') || document.body.classList.contains('sg-on')) out.left = true; }
  } catch (e) { out.err = e.stack.slice(0, 300); s.closeMinigame(); }
  delete g.bus.emit; if (g.bus.emit !== emit) g.bus.emit = emit; delete s.ctx; return out;
}), all);

if (PARTS.includes('places')) {
  const page = await open(''); check(`the missions have ${list.length} small games`, list.length > 55, true); const kinds = {}; let longest = 0;
  for (const [size, w, h] of [['phone', 640, 360], ['desktop', 1280, 720]]) for (const lang of ['en', 'hi']) {
    await page.setViewportSize({ width: w, height: h });
    const all8 = list.flatMap((L, i) => [false, true].map((lose) => ({ L, lang, bad: lose, look: true, seed: 11 + i }))), R = []; for (let i = 0; i < all8.length; i += 12) R.push(...await plays(page, all8.slice(i, i + 12)));
    for (const [i, { L, bad: lose }] of all8.entries()) {
      const r = R[i], tag = `${size} ${lang} ${L.m}/${L.id} ${lose ? 'lost' : 'won'}`, all = r.texts.join(' '), one = r.results[0] || {}, every = L.params.win_needed === false;
      check(`${tag}: opens and ends by itself`, !r.err && !r.stuck && !r.left && r.kind === 'small', { err: r.err, stuck: r.stuck, left: r.left, kind: r.kind });
      check(`${tag}: one result, the right one`, r.results.length === 1 && one.success === (!lose || every) && one.objectiveId === L.id && one.minigame === L.k, r.results);
      check(`${tag}: the score is the wins, a miss for every lost round`, lose ? one.score === 0 && r.misses === (every ? r.rounds : r.rounds - r.need + 1) : one.score === (every ? r.rounds : r.need) && r.misses === 0, { ...one, misses: r.misses, rounds: r.rounds, need: r.need });
      check(`${tag}: all on the screen, fit for a thumb`, !r.faults.length, r.faults); check(`${tag}: no raw ids`, !/_|undefined|null|NaN|\|/.test(all), all);
      if (lang === 'hi') check(`${tag}: no English in Hindi`, !/[A-Za-z]{2,}/.test(all), all);
      if (size === 'phone' && lang === 'en' && !lose) { for (const k of r.plays) (kinds[k] ||= []).push(Math.round(r.t / (every ? r.rounds : r.need))); longest = Math.max(longest, r.t); }
    }
  }
  console.log('      seconds a round, won: ' + Object.entries(kinds).map(([k, v]) => `${k} ${Math.min(...v)}-${Math.max(...v)} (${v.length} places)`).join(', ') + `; the longest game ${Math.round(longest)} s`);
  check('at least six different plays', Object.keys(kinds).length >= 6, kinds); check('no game longer than 60 s when won', longest < 60, longest);
  if (SHOTS) for (const [size, w, h] of [['phone', 640, 360], ['desktop', 1280, 720]]) { await page.setViewportSize({ width: w, height: h });
    for (const [m, id, at, lang] of [['side_job_wheels_before_dawn', 'fit', 1, 'en'], ['side_job_wheels_before_dawn', 'pin', 2.4, 'hi'], ['side_w_physician', 'hold', 3, 'en'], ['side_re_deer_on_the_field', 'strap', 1.2, 'hi'], ['side_w_last_deer', 'read', 0.1, 'en'], ['side_act_wrestling_bout', 'win1', 1.4, 'hi'], ['ch02_the_dice_hall', 'play_dice', 1, 'en'], ['ch02_the_dice_hall', 'watch_hands', 2, 'hi']]) {
      const L = list.find((x) => x.m === m && x.id === id); if (!L) continue; await play(page, { L, lang, bad: false, seed: 5, stopAt: at });
      await page.screenshot({ path: path.join(OUT, `${size}_${m}_${id}.jpg`), type: 'jpeg', quality: 82 }); await page.evaluate(() => window.__preview.game._game.sys.closeMinigame()); } }
  await page.context().close();
}

if (PARTS.includes('fair')) {
  const page = await open(''); const rows = [], N = 12;
  for (const L of list) {
    const D = Number(L.params.difficulty) || 1, late = (k) => 0.1 + 0.15 * (k / (N - 1)), K = [...Array(N).keys()], won = (r) => r.filter((x) => x.results[0]?.success).length;
    const w = won(await plays(page, K.map((k) => ({ L, lang: 'en', bad: false, seed: 100 + k, late: late(k) })))), w2 = won(await plays(page, K.map((k) => ({ L, lang: 'en', bad: false, seed: 100 + k, late: late(k), dt: 0.25 }))));
    rows.push(`${L.m}/${L.id} (difficulty ${D}): ${w}/${N}, with 4 pictures a second ${w2}/${N}`); check(`a late hand can win ${L.m}/${L.id}`, w >= (D <= 1 ? 0.75 * N : 0.4 * N), `${w} of ${N}, difficulty ${D}`); check(`a slow phone is no harder: ${L.m}/${L.id}`, w2 >= w - 4, `${w} then ${w2} of ${N}`);
  }
  if (process.env.SMALL_TABLE) console.log(rows.join('\n'));
  // a press between two slow pictures counts for the moment of the finger
  const lag = await page.evaluate(() => { const g = window.__preview.game._game, s = g.sys; g.def = { ...g.def, id: 'side_job_wheels_before_dawn' }; Object.defineProperty(s, 'ctx', { configurable: true, get: () => ({ getFlag: () => true, stage: null }) }); s.startMinigame({ minigame: 'wheel_fitting', objectiveId: 'pin', params: { rounds: 3, need_wins: 2 } });
    const G = s.small; G.press(); while (G.game.t < -0.24) G.tick(0.01); const before = G.game.t; G.last = performance.now() - 230; G.press(); const r = { play: s.mg.play, before, hit: G.game.hits[0] }; G.letGo(); s.closeMinigame(); delete s.ctx; return r; });
  check('a blow 0.23 s after the last picture counts for its own moment', lag.play === 'beat' && lag.hit === true, lag);
  await page.context().close();
}

if (PARTS.includes('scene')) {
  // Water for Karna: the search of the field begins with Yuyutsu's words
  const page = await open('&mission=ch17_water_for_karna'); const look = () => page.evaluate(() => { const g = window.__preview.game._game, s = g.sys, el = document.querySelector('.g-minigame'), D = g.runner.dialogue; return { stage: g.runner.ctx?.stageId, state: g.runner.state, talk: D.current, paused: D.paused, cine: !!g.cine, wait: s.mgWait.map((w) => w.objectiveId), mg: s.mg && s.mg.objectiveId, hidden: s.mgHidden, shown: !!el && el.checkVisibility({ visibilityProperty: true }), t: s.small ? s.small.t + (s.small.game.t || 0) : 0 }; });
  const others = () => page.evaluate(() => { const L = []; for (const e of document.querySelectorAll('button, .g-prompt, .hc-stick, [data-act], .g-card.mc')) { if (e.closest('.g-minigame, .ui-pausebtn') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const q = e.getBoundingClientRect(); if (q.width && q.right > 0 && q.bottom > 0 && q.left < innerWidth && q.top < innerHeight) L.push(e.className + ' ' + (e.textContent || e.title || '').trim().slice(0, 20)); } const p = document.querySelector('.ui-pausebtn'); return { L, pause: !!p && p.checkVisibility({ visibilityProperty: true }) }; });
  const shot = async (k) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `scene_${k}.jpg`), type: 'jpeg', quality: 80 }); };
  await page.evaluate(() => window.__preview.game.autopilot({}).peek((g, ap) => { ap.paused = true; ap.simT = 9; ap.startT = 1; ap.start(); g.autopilot = null; }));        // (started as the robot starts it; then nobody plays)
  await page.waitForFunction(() => { const g = window.__preview.game._game; return g.runner.state !== 'idle' && g.runner.dialogue.current; }).catch(() => {}); let a = await look(); check('the opening talk: no window over it', a.talk && !a.mg && !a.shown, a); await shot('talk');
  const skip = () => page.evaluate(async () => { const g = window.__preview.game._game; for (let i = 0; i < 400; i++) { const D = g.runner.dialogue; if (!D.current && !g.cine && g.sys.mg && !g.sys.mgHidden) break; if (D.current) g.bus.emit('SkipConversation', { conversation: D.current }); await new Promise((r) => setTimeout(r, 100)); } });
  await skip(); a = await look(); check('the talk is over: the window is there', a.mg === 'search' && a.shown && !a.hidden, a); await page.waitForTimeout(900); let o = await others(); check('no button but Pause beside the small game', !o.L.length && o.pause, o); await shot('open');
  // a passer-by speaks: the window stays; a talk of the mission: it hides and its clock stands; then it is back
  await page.evaluate(() => window.__preview.game._game.hud.toast('Water! Water!', 3)); await page.waitForTimeout(500); a = await look(); check('a passer-by\'s line does not hide it', a.shown, a);
  await page.evaluate(() => { const g = window.__preview.game._game; g.runner.dialogue.play({ id: 'test_talk', kind: 'talk', lines: [{ speaker: 'narrator', text: { en: 'One moment, please, and then one more moment.', hi: 'एक क्षण।' } }, { speaker: 'narrator', text: { en: 'Listen first, and listen well, to all of it.', hi: 'पहले सुनो।' } }] }, g.runner.ctx); }); await page.waitForTimeout(700);
  a = await look(); await page.waitForTimeout(700); const a2 = await look(); check('a talk hides it and its clock stands', !a.shown && a.hidden && a.mg === 'search' && a.t === a2.t, { a, a2 });
  await skip(); await page.waitForTimeout(400); a = await look(); check('after the talk it is back', a.shown && !a.hidden && a.mg === 'search', a);
  // the mission's count-down stands while the window covers it, and goes on after it
  const count = () => page.evaluate(() => { const T = window.__preview.game._game.runner.ctx.timers.get('test_clock'); return T.left; });
  await page.evaluate(() => { window.__preview.game._game.runner.ctx.startTimer('test_clock', 500); }); await page.waitForTimeout(700); const left = await count();
  check('the count-down stands while a small game is up', left === 500, left);
  await page.evaluate(() => window.__preview.game._game.sys.closeMinigame()); await page.waitForTimeout(700); const left2 = await count(); check('it goes on when the small game is gone', left2 < 500, left2);
  await page.evaluate(() => window.__preview.game._game.runner.ctx.timers.delete('test_clock'));
  // say it back in the same stage: no other button either
  await page.evaluate(() => { const s = window.__preview.game._game.sys; s.closeMinigame(); s.mgWait = []; s.startMinigame({ minigame: 'recite_message', objectiveId: 'search', params: { words: ['one', 'two', 'three', 'four'] } }); }); await page.waitForTimeout(900); a = await look(); o = await others(); check('no button but Pause beside "Say it back"', a.shown && !o.L.length && o.pause, { a, o }); await shot('sayback');
  await page.evaluate(() => window.__preview.game._game.sys.closeMinigame()); await page.waitForTimeout(600); o = await others(); check('the phone\'s buttons come back', o.L.length > 2, o);
  // real presses: a finger held anywhere on the screen, E held, the arrows, the numbers; then a controller
  const begin = (m, id, k, params, seed = 3) => page.evaluate(({ m, id, k, params, seed }) => { const g = window.__preview.game._game, s = g.sys, def = g.def; s.closeMinigame(); s.mgWait = []; g.def = { ...def, id: m }; s.smallSeed = seed; s.startMinigame({ minigame: k, objectiveId: id, params }); g.def = def; }, { m, id, k, params, seed });
  const st = () => page.evaluate(() => { const s = window.__preview.game._game.sys, G = s.small; return G ? { play: s.mg.play, phase: G.phase, held: G.held, good: G.game.good, bad: G.game.bad, round: s.mg.round, chosen: G.game.chosen, tell: G.game.tell && G.game.tell.k, glow: G.game.glow, focus: !!document.querySelector('.sg .pn-focus') } : null; });
  const until = (f) => page.waitForFunction(f, null, { timeout: 20000, polling: 30 }).then(() => true, () => false), J = ['side_job_wheels_before_dawn', 'fit', 'wheel_fitting', { rounds: 5, need_wins: 3 }], M = ['side_act_wrestling_bout', 'win1', 'wrestling', { rounds: 3, falls_to_win: 2 }], T = ['side_w_last_deer', 'read', 'tracking', { rounds: 3, need_wins: 2 }];
  // (a lift that is let go under 0.18 is a touch and counts nothing, heave.js: on a slow machine 250 ms are one picture)
  const risen = () => until(() => { const G = window.__preview.game._game.sys.small; return !G || !G.held || G.game.v >= 0.3; });
  const cdp = await page.context().newCDPSession(page), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await begin(...J); await touch('touchStart', 40, 300); await page.waitForTimeout(250); a = await st(); await risen(); await touch('touchEnd'); const f2 = await until(() => !window.__preview.game._game.sys.small.held && window.__preview.game._game.sys.small.marks.length > 0); check('a finger held beside the window lifts the wheel, letting go ends it', a.held && a.phase === 'play' && f2, { a, end: await st() });
  await begin(...J); await page.keyboard.down('KeyE'); await page.waitForTimeout(250); a = await st(); await risen(); await page.keyboard.down('KeyE'); await page.keyboard.up('KeyE'); check('the same with E held', a.held && await until(() => window.__preview.game._game.sys.small.marks.length > 0), { a, end: await st() });
  // a thumb that stays down over the end of a round holds the horses in the next one too; with "one tap holds" it does not (it would hold for ever)
  { const H = ['ch12_the_northern_raid', 'hold_horses', 'chariot_race', { variant: 'calm_team', seconds: 20 }], taps = (on) => page.evaluate((on) => window.__preview.ui.profiles.setSetting('hold_to_toggle', on), on), next = async (press, lift) => {
      await begin(...H); await page.evaluate(() => { const G = window.__preview.game._game.sys.small; if (G.phase === 'ready') G.press(); }); await press(); await page.waitForTimeout(250); const first = await st();
      await page.evaluate(() => { const G = window.__preview.game._game.sys.small; G.over(true, G.game.s + '_ok'); }); const on = await until(() => { const s = window.__preview.game._game.sys; return s.mg && s.mg.round === 1 && s.small.phase === 'play'; }); await page.waitForTimeout(120); const second = await st(), lit = await page.evaluate(() => !!document.querySelector('.sg-b [data-k="hold"].down')); await lift(); await page.waitForTimeout(120); const up = await st(); return { on, first: first.held, second: second.held, lit, up: up && up.held }; };
    let r = await next(() => touch('touchStart', 40, 300), () => touch('touchEnd')); check('a thumb kept down over the end of a round holds on in the next, and lets go when it lifts', r.on && r.first && r.second && r.lit && r.up === false, r);
    r = await next(() => page.keyboard.down('KeyE'), () => page.keyboard.up('KeyE')); check('the same with E', r.on && r.first && r.second && r.lit && r.up === false, r);
    await taps(true); r = await next(() => touch('touchStart', 40, 300), () => touch('touchEnd')); check('with "one tap holds" nothing is held as the next round begins', r.on && r.first && !r.second && !r.lit && r.up === false, r); await taps(false); }
  await begin(...M); await page.keyboard.press('Space'); const tell = () => until(() => { const G = window.__preview.game._game.sys.small; return G.phase === 'play' && G.game.tell && !G.game.res; }); await tell(); a = await st(); await page.keyboard.press({ pull: 'ArrowLeft', push: 'ArrowRight', press: 'ArrowDown' }[a.glow]); o = await st(); check('the arrows answer the wrestler', a.glow && o.good === 1, { a, o });
  await until(() => !window.__preview.game._game.sys.small.game.tell); await tell(); const R = await page.evaluate(() => { const G = window.__preview.game._game.sys.small, k = G.game.right(G.game.tell.k), q = document.querySelector(`.sg-b [data-k="${k}"]`).getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }); await page.touchscreen.tap(...R); a = await st(); check('and a tap on the button, once', a.good === 2 && !a.bad, a);
  await begin(...T); await page.keyboard.press('Digit2'); a = await st(); check('2 takes the second picture', a.chosen === 1 && a.phase === 'after', a);
  await page.evaluate(() => { const pad = { id: 'Test pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), axes: [0, 0, 0, 0] }; window.__pad = (i, on) => { pad.buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }; pad.timestamp++; }; Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, value: () => [pad, null, null, null] }); });
  const pad = (i, on) => page.evaluate(([i, on]) => window.__pad(i, on), [i, on]), frames = async (k) => { const f = await page.evaluate(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f + k); }; await pad(5, true); await frames(3); await pad(5, false); await frames(3);
  await begin(...J); await frames(2); await pad(0, true); await frames(3); a = await st(); await pad(0, false); check('a controller: A held, let go', a.held && await until(() => window.__preview.game._game.sys.small.marks.length > 0), { a, end: await st() });
  await begin(...M); await frames(2); await pad(0, true); await frames(2); await pad(0, false); await tell(); a = await st(); const B = { pull: 2, press: 0, push: 1 }[a.glow]; await frames(1); await pad(B, true); await frames(3); await pad(B, false); o = await st(); check('a controller: X, A, B answer the wrestler', o.good === 1 && !o.bad, { a, o }); await shot('pad');
  await begin(...T); await frames(3); a = await st(); await pad(15, true); await frames(3); await pad(15, false); await frames(2); await pad(0, true); await frames(3); await pad(0, false); o = await st(); check('a controller: the ring goes over the pictures, A takes one', a.focus && o.chosen != null && o.chosen >= 0 && o.phase === 'after', { a, o });
  // the wheel lies 40 m away: a marker, no window; beside it the window, and no marker any more.  One at a time; none over a race
  const turn = await page.evaluate(() => { const g = window.__preview.game._game, s = g.sys; s.closeMinigame(); s.mgWait = []; const L = [{ id: 'fit', type: 'minigame', target: 'obj_wheel' }, { id: 'watch', type: 'minigame', optional: true }, { id: 'boys', type: 'race' }]; let d = 40;
    const c = { stage: { id: 'x', objectives: L }, getFlag: () => null, playerDistanceTo: () => d, positionOf: () => ({ x: 1, y: 1 }), text: (v) => v }; Object.defineProperty(s, 'ctx', { configurable: true, get: () => c });
    const go = (id, k, p = {}) => s.startMinigame({ minigame: k, objectiveId: id, params: p }), r = [], mg = () => (s.mg ? s.mg.objectiveId : ''); go('boys', 'chariot_race'); r.push(mg(), s.mgWait.length); go('fit', 'wheel_fitting'); r.push(mg(), g.hud.blips.has('small:fit')); go('watch', 'dice', { mode: 'watch_hands' }); r.push(mg(), !!document.querySelector('.sg-x')); d = 4; s.updateMinigame(0.01); r.push(mg()); s.leaveMinigame(); s.updateMinigame(0.01); r.push(mg(), g.hud.blips.has('small:fit'), !!document.querySelector('.sg-x')); s.closeMinigame(); r.push(s.mgWait.length); delete s.ctx; return r; });
  check('none over the race; the wheel waits with a marker until he is there; one at a time; only an optional one can be left', JSON.stringify(turn) === JSON.stringify(['', 0, '', true, 'watch', true, 'watch', 'fit', false, false, 0]), turn);
  await page.context().close();
}
await b.close(); server.close?.(); console.log(bad ? `FAILED: ${bad} of ${n}` : `PASSED: ${n} checks`); process.exit(bad ? 1 : 0);
