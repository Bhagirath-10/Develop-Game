// The answers under a thumb that still taps (src/ui/deaf.js): a thumb every 150 ms where a round button stood, in a phone held
// sideways (800x360), through the lines of a story talk into its question; the same with a controller's A and with the keys
// 1-3.  Nobody answers before the answers have been on the screen for half a second; then the first press takes one.  A finger
// that was down on the words before them and lifts on an answer picks none.
//   node preview/test_deaf.mjs        (after: npm run build)      DEAF_ONLY=touch,down,pad,keys,looks,again,busy    SITE_DIR=...: another page
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; const PARTS = ['touch', 'down', 'pad', 'keys', 'looks', 'again', 'busy']; knownParts('DEAF_ONLY', PARTS);
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'deaf'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const only = (process.env.DEAF_ONLY || PARTS.join()).split(','), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0, n = 0; const check = (what, ok, info) => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${info === undefined ? '' : ' ' + JSON.stringify(info).slice(0, 500)}`); };
const server = await serve(Number(process.env.PORT || 0)), port = server.address().port;
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(300000);
page.on('pageerror', (e) => check('no page error', false, e.message)); const E = (f, a) => page.evaluate(f, a), cdp = await page.context().newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 4 }] });
const frames = async (k) => { const f = await E(() => window.__preview.frames); await page.waitForFunction((x) => window.__preview.frames >= x, f + k); };
// (drawn only when a picture is taken: a page that needs half a second for a frame feels no thumb of every 150 ms)
await page.goto(`http://127.0.0.1:${port}/?q=phone&encounters=0&events=0&title=0&draw=demand`); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length));
// in the page: when each list of answers was first to be seen, and when one was taken (which way ever)
await E(() => {
  const g = window.__preview.game._game, D = window.__deaf = { lists: new WeakMap(), seen: null, taken: null, id: null, was: g.choose.bind(g) };
  g.choose = (id) => { if (g.choice && D.taken === null) { D.taken = performance.now(); D.id = id; D.seen = D.lists.get(document.querySelector('#game-ui .g-choices .g-choice')) ?? null; } return D.was(id); };
  const watch = () => { const c = document.querySelector('#game-ui .g-choices.on'); const b = c && c.querySelector('.g-choice'); if (b && c.getClientRects().length && Number(getComputedStyle(c).opacity) >= 0.5 && !D.lists.has(b)) D.lists.set(b, performance.now()); };
  setInterval(watch, 10); const frame = () => { requestAnimationFrame(frame); watch(); }; requestAnimationFrame(frame);          // (in every frame too: a page that stands still lets no clock ring)
});
const TALKS = [['ch09_the_first_honour', 'the_groom', 'c_groom', 'a great choice'], ['ch01_school_of_arms', 'report', 'c_retainer', 'an answer list']];
const begin = async ([id, stage, conv]) => {
  await E(async ([id, stage, conv]) => { const W = window.__preview, g = W.game._game; if (g.runner.busy) g.runner.quit(); g.hud.failScreen(null); g.failInfo = null; W.game.campaign().jumpToMission(id, {}); await g.campaign.load(id); g.def = g.campaign.defs.get(id);
    W.game.teleport(g.def.giver.location, 2); g.triggers.accept(id); g.hud.card.click(); W.game.card.enterStage(stage); g.runner.dialogue.stopAll(); }, [id, stage, conv]);
  await frames(4);
  // beside him who speaks (from afar his words are not shown)
  await page.waitForFunction((conv) => { const g = window.__preview.game._game, c = g.runner.ctx; return c.conversation(conv).lines.some((l) => { const n = g.npcByMission(l.speaker); return n && !n.gone && n.loaded; }); }, conv, { timeout: 60000 }).catch(() => {});
  const by = await E((conv) => { const W = window.__preview, g = W.game._game, c = g.runner.ctx, n = c.conversation(conv).lines.map((l) => g.npcByMission(l.speaker)).find((x) => x && !x.gone); g.runner.dialogue.stopAll(); g.endCine(true); if (!n) return null; W.game.teleport(n.localId, 1.8); W.game.face(n.localId); return n.localId; }, conv);
  if (!by) throw new Error(`${id}/${stage}: nobody of ${conv} is there`);
  // (the stage has begun this talk by itself, and its answers may be on the screen already: away with them, or an old list, long awake, is answered)
  await frames(6); await E((conv) => { const g = window.__preview.game._game, c = g.runner.ctx; g.runner.dialogue.stopAll(); g.endCine(true); g.choice = null; g.bigChoice = null; g.hud.letterboxOn(false); g.hud.choices(null); Object.assign(window.__deaf, { seen: null, taken: null, id: null }); g.runner.dialogue.play(c.conversation(conv), c); }, conv);
  await page.waitForSelector('.g-sub.on', { timeout: 60000 }).catch(() => { throw new Error(`${id}/${conv}: his words are not on the screen`); }); await frames(2);
  if ((await state()).choice) throw new Error(`${id}/${conv}: the answers are there before the words`);
};
const state = () => E(() => { const D = window.__deaf, g = window.__preview.game._game, r = document.querySelector('.g-sub.on')?.getBoundingClientRect(); return { choice: !!g.choice, after_ms: D.seen !== null && D.taken !== null ? Math.round(D.taken - D.seen) : null, taken: D.taken !== null, unseen: D.taken !== null && D.seen === null, id: D.id, sub: r && r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null }; });
// presses every 150 ms until an answer is taken (at the latest 6 s after the answers are there)
const hammer = async (press) => { let s = await state(), presses = 0, end = Date.now() + 90000; while (!s.taken && Date.now() < end) { const t = Date.now(); await press(s); presses++; s = await state(); await sleep(Math.max(0, 150 - (Date.now() - t))); } return { ...s, presses }; };
const good = (s) => s.taken && !s.unseen && s.after_ms >= 480;

for (const T of TALKS) {
  const name = `${T[0]}/${T[2]} (${T[3]})`;
  if (only.includes('touch')) {
    // the words themselves stay where they are under the answers (a thumb that taps them on hits none); but the thumb that still taps
    // where a round button stood (Talk, Attack ...) has an answer come up under it.  Where: looked up once, before the thumb begins
    const round = await E(() => [...document.querySelectorAll('#hero-ui .hc-btn[data-hc]')].map((e) => { const r = e.getBoundingClientRect(); return r.width ? [e.dataset.hc, Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] : null; }).filter(Boolean));
    await begin(T); await page.waitForFunction(() => { const g = window.__preview.game._game; if (!g.choice) g.runner.dialogue.nextLine(); return !!g.choice; }, null, { polling: 100 }); await sleep(900);
    const under = await E((L) => { const R = [...document.querySelectorAll('#game-ui .g-choices.on .g-choice')].map((e) => e.getBoundingClientRect()), hit = L.find((p) => R.some((r) => p[1] > r.left + 4 && p[1] < r.right - 4 && p[2] > r.top + 4 && p[2] < r.bottom - 4)), r = R[R.length - 1]; return hit || ['the last answer, no round button is under one', r.left + r.width / 2, r.top + r.height / 2]; }, round);
    await begin(T); let on = true, taps = 0; const thumb = (async () => { while (on) { touch('touchStart', under[1], under[2]).catch(() => {}); await sleep(50); touch('touchEnd').catch(() => {}); taps++; await sleep(100); } })();
    let s = await state(); for (const end = Date.now() + 90000; !s.taken && Date.now() < end;) { await E(() => { const g = window.__preview.game._game; if (!g.choice) g.runner.dialogue.nextLine(); }); await sleep(250); s = await state(); }
    on = false; await thumb; await sleep(300); check(`${name}: a thumb that taps every 150 ms answers only after it has seen the answers for half a second`, good(s), { ...s, sub: undefined, taps, place: under[0], at: [Math.round(under[1]), Math.round(under[2])], buttons: round }); }
  if (only.includes('down')) { await begin(T); let s = await state(); const at = s.sub; await touch('touchStart', at[0], at[1]);
    await E(() => { const d = window.__preview.game._game.runner.dialogue; for (let i = 0; i < 9; i++) d.lineLeft = 0; }); await page.waitForFunction(() => { const d = window.__preview.game._game; if (!d.choice) d.runner.dialogue.nextLine(); return !!d.choice; }, null, { polling: 100 });
    await sleep(1500); const p = await E(() => { const r = document.querySelector('#game-ui .g-choices.on .g-choice').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await touch('touchMove', p[0], p[1]); await touch('touchEnd'); await sleep(500); s = await state(); check(`${name}: a finger down on the words before, lifted on an answer, picks none`, s.choice && !s.taken, s);
    if (only.includes('looks')) { const L = await E(() => [...document.querySelectorAll('#game-ui .g-choices.on .g-choice')].map((e) => { const c = getComputedStyle(e); return [e.disabled, c.opacity, c.color, c.backgroundColor]; })); check(`${name}: awake, the answers are at full strength`, L.length > 1 && L.every((x) => !x[0] && x[1] === '1'), L); await E(() => window.__preview.draw(3)); await page.waitForFunction(() => window.__preview.drawLeft === 0); await sleep(300); await page.screenshot({ path: path.join(OUT, T[2] + '_awake.jpg'), type: 'jpeg' });
      await E(() => { const g = window.__preview.game._game; g.showChoices(); }); const A = await E(() => [...document.querySelectorAll('#game-ui .g-choices.on .g-choice')].map((e) => { const c = getComputedStyle(e); return [e.disabled, c.color, c.backgroundColor]; })); await page.screenshot({ path: path.join(OUT, T[2] + '_asleep.jpg'), type: 'jpeg' });
      check(`${name}: asleep, they have the same colours (not a grey "forbidden")`, A.every((x, i) => x[0] && x[1] === L[i][2] && x[2] === L[i][3]), { asleep: A, awake: L }); } }
  if (only.includes('keys')) { await begin(T); const s = await hammer(async (s) => { await page.keyboard.press(s.choice ? 'Digit1' : 'Enter'); });
    check(`${name}: with Enter and then 1 every 150 ms`, good(s), { ...s, sub: undefined }); }
  if (only.includes('pad')) { await begin(T);
    await E(() => { const p = { id: 'Test pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), axes: [0, 0, 0, 0] }; window.__pads = navigator.getGamepads; navigator.getGamepads = () => [p, null, null, null]; window.__padA = (on) => { p.buttons[0] = { pressed: on, touched: on, value: on ? 1 : 0 }; p.timestamp++; }; });
    // (each press lasts until the hero's hands have read it, and so does the pause: the page draws slowly here)
    const down = (on) => page.waitForFunction((o) => window.__preview.hero._h.input.down0.has('p:0') === o, on, { timeout: 60000, polling: 5 });
    const s = await hammer(async () => { await E(() => window.__padA(true)); await down(true); await E(() => window.__padA(false)); await down(false); });
    const ring = await E(() => window.__preview.hero.padNav()); check(`${name}: with the controller's A, that means "next line"`, good(s), { ...s, sub: undefined, log: ring.log });
    await E(() => { navigator.getGamepads = window.__pads; }); await touch('touchStart', 400, 60); await touch('touchEnd'); await frames(2); }
}
// ---- the menu of a side job (the courier's): closed and opened again within the 3 s, and on a machine that is busy
const menu = async () => { await E(async () => { const g = window.__preview.game._game; if (g.runner.busy) g.runner.quit(); g.runner.dialogue.stopAll(); g.endCine(true); g.choice = null; g.hud.failScreen(null); g.failInfo = null; g.hud.choices(null); }); await frames(4); };
if (only.includes('again')) {
  // the box is held unseen (opacity 0), so only the last clock can wake anything: the first menu's would ring 3 s after the first opening
  await menu(); const r = await E(async () => {
    const g = window.__preview.game._game, J = g.jobs, box = g.hud.choiceBox, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), asleep = () => [...box.querySelectorAll('.g-choice')].map((b) => b.disabled);
    let on = 0; const add = window.addEventListener, off = window.removeEventListener; window.addEventListener = function (t, f, o) { if (t === 'keydown' && o === true) on++; return add.call(this, t, f, o); }; window.removeEventListener = function (t, f, o) { if (t === 'keydown' && o === true) on--; return off.call(this, t, f, o); };
    const one = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2', bubbles: true, cancelable: true })), t0 = performance.now(), t = () => Math.round(performance.now() - t0);
    box.style.transition = 'none'; box.style.opacity = '0'; J.openMenu('courier'); const o = { first: asleep(), listeners: [on] }; await wait(1000); J.closeMenu(); await wait(300); o.closed_listeners = on; one(); o.closed_key_ok = !J.menu;
    J.openMenu('courier'); const again = t(); await wait(3500 - t()); o.at_3500 = asleep(); one(); o.key_dead = !!J.menu;                         // (the first clock has rung, the second not yet)
    while (asleep().includes(true) && t() < 20000) await wait(20); o.woke_after = t() - again; o.after_listeners = on; one(); o.key_leaves = !J.menu;
    // seen from the start: half a second after the second opening, not after the first
    box.style.opacity = ''; J.openMenu('courier'); await wait(300); J.closeMenu(); J.openMenu('courier'); const s = performance.now(); while (asleep().includes(true) && performance.now() - s < 20000) await wait(10); o.seen_woke_after = Math.round(performance.now() - s); J.closeMenu();
    await wait(200); o.left = on; window.addEventListener = add; window.removeEventListener = off; box.style.transition = ''; return o;
  });
  check('a menu closed and opened again within 3 s: the first clock does not wake the second one\'s buttons, nor its key', r.first.every(Boolean) && r.at_3500.length === 2 && r.at_3500.every(Boolean) && r.key_dead && r.woke_after >= 2950 && r.woke_after < 4000, r);
  check('... seen at once, the second one wakes half a second after its own opening', r.seen_woke_after >= 480 && r.seen_woke_after < 1500, r.seen_woke_after);
  check('... the answer\'s key works then, and no listener stays behind', r.key_leaves && r.closed_listeners === 0 && r.after_listeners === 0 && r.left === 0, r);
}
if (only.includes('busy')) for (const ms of [500, 4500]) {
  // every frame holds the page for so long: the buttons are awake at the first free moment after half a second seen, 3 s at the latest
  await menu(); const r = await E((hold) => new Promise((done) => {
    const g = window.__preview.game._game, L = []; let t0 = null;
    const frame = () => { if (t0 !== null) { const a = [...g.hud.choiceBox.querySelectorAll('.g-choice')]; L.push([Math.round(performance.now() - t0), a.length, a.filter((b) => b.disabled).length]); if (!a.some((b) => b.disabled) || L.length > 12) { g.jobs.closeMenu(); done(L); return; } }
      const e = performance.now() + hold; if (t0 === null) { g.jobs.openMenu('courier'); t0 = performance.now(); } while (performance.now() < e); requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  }), ms);
  // (each entry: ms since it opened, its buttons, how many sleep, as a frame begins)
  const woke = r[r.length - 1]; check(`a page held for ${ms} ms in every frame: the buttons wake all the same`, woke[1] === 2 && woke[2] === 0 && woke[0] < 3000 + 2.5 * ms, r);
}
// a phone that stands still once, just as the answers come up: they are to be seen after that, and so are the taps of that time
if (only.includes('busy')) for (const ms of [800, 3500]) {
  await menu(); const r = await E((hold) => new Promise((done) => {
    const g = window.__preview.game._game, asleep = () => [...g.hud.choiceBox.querySelectorAll('.g-choice')].some((b) => b.disabled);
    requestAnimationFrame(() => { g.jobs.openMenu('courier'); const o = performance.now(); requestAnimationFrame(() => setTimeout(() => { const before = Math.round(performance.now() - o), e = performance.now() + hold; while (performance.now() < e); const t = performance.now();
      const id = setInterval(() => { const n = performance.now() - t; if (!asleep() || n > 20000) { clearInterval(id); g.jobs.closeMenu(); done({ before, after: Math.round(n) }); } }, 5); }, 20)); });
  }), ms);
  check(`the page stands still for ${ms} ms as the answers come up: they still sleep until they were to be seen for half a second without it`, r.before + r.after >= 480 && r.after >= 400 && r.after < 1500, r);
}
console.log(bad ? `FAILED: ${bad} of ${n}` : `PASSED: ${n} checks`); await b.close(); server.close(); process.exit(bad ? 1 : 0);
