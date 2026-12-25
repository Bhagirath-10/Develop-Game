// The answers under a thumb that still taps the talk on (src/ui/deaf.js): a thumb every 150 ms on the words, in a phone held
// sideways (800x360), through the lines of a story talk into its question; the same with a controller's A and with the keys
// 1-3.  Nobody answers before the answers have been on the screen for half a second; then the first press takes one.  A finger
// that was down on the words before them and lifts on an answer picks none.
//   node preview/test_deaf.mjs        (after: npm run build)      DEAF_ONLY=touch,down,pad,keys,looks    SITE_DIR=...: another page
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; const PARTS = ['touch', 'down', 'pad', 'keys', 'looks']; knownParts('DEAF_ONLY', PARTS);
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
await page.goto(`http://127.0.0.1:${port}/?q=phone&encounters=0&events=0&title=0`); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length));
// in the page: when the answers were first to be seen, and when one was taken (which way ever)
await E(() => {
  const g = window.__preview.game._game, D = window.__deaf = { seen: null, taken: null, id: null, was: g.choose.bind(g) };
  g.choose = (id) => { if (g.choice && D.taken === null) { D.taken = performance.now(); D.id = id; } return D.was(id); };
  setInterval(() => { const c = document.querySelector('#game-ui .g-choices.on'); if (g.choice && c && c.getClientRects().length && Number(getComputedStyle(c).opacity) >= 0.5) D.seen ??= performance.now(); }, 10);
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
  await frames(6); await E((conv) => { const g = window.__preview.game._game, c = g.runner.ctx; g.runner.dialogue.stopAll(); g.endCine(true); Object.assign(window.__deaf, { seen: null, taken: null, id: null }); g.runner.dialogue.play(c.conversation(conv), c); }, conv);
  await page.waitForSelector('.g-sub.on', { timeout: 60000 }).catch(() => { throw new Error(`${id}/${conv}: his words are not on the screen`); }); await frames(2);
};
const state = () => E(() => { const D = window.__deaf, g = window.__preview.game._game, r = document.querySelector('.g-sub.on')?.getBoundingClientRect(); return { choice: !!g.choice, after_ms: D.seen !== null && D.taken !== null ? Math.round(D.taken - D.seen) : null, taken: D.taken !== null, unseen: D.taken !== null && D.seen === null, id: D.id, sub: r && r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null }; });
// presses every 150 ms until an answer is taken (at the latest 6 s after the answers are there)
const hammer = async (press) => { let s = await state(), presses = 0, end = Date.now() + 90000; while (!s.taken && Date.now() < end) { const t = Date.now(); await press(s); presses++; s = await state(); await sleep(Math.max(0, 150 - (Date.now() - t))); } return { ...s, presses }; };
const good = (s) => s.taken && !s.unseen && s.after_ms >= 480;

for (const T of TALKS) {
  const name = `${T[0]}/${T[2]} (${T[3]})`;
  if (only.includes('touch')) { await begin(T); let at = null, on = null;
    // the thumb is on the words; the answers come up, and it goes to the one that is nearest (the last words stay on the screen under the answers).
    // under_the_words: whether an answer came up under the thumb itself
    const s = await hammer(async (s) => { if (!s.choice) at = s.sub || at; else on ??= await E((p) => { const h = document.elementFromPoint(p[0], p[1]), far = (r) => Math.hypot(Math.max(r.left - p[0], 0, p[0] - r.right), Math.max(r.top - p[1], 0, p[1] - r.bottom));
        const near = [...document.querySelectorAll('#game-ui .g-choices.on .g-choice')].map((e) => e.getBoundingClientRect()).sort((a, b) => far(a) - far(b))[0]; return { same: !!(h && h.closest('.g-choice')), px: Math.round(far(near)), p: [near.left + near.width / 2, near.top + near.height / 2] }; }, at);
      const p = on ? on.p : at; await touch('touchStart', p[0], p[1]); await sleep(50); await touch('touchEnd'); });
    check(`${name}: a thumb that taps every 150 ms answers only after it has seen the answers for half a second`, good(s), { ...s, sub: undefined, under_the_words: on && on.same, nearest_answer_px: on && on.px }); }
  if (only.includes('down')) { await begin(T); let s = await state(); const at = s.sub; await touch('touchStart', at[0], at[1]);
    await E(() => { const d = window.__preview.game._game.runner.dialogue; for (let i = 0; i < 9; i++) d.lineLeft = 0; }); await page.waitForFunction(() => { const d = window.__preview.game._game; if (!d.choice) d.runner.dialogue.nextLine(); return !!d.choice; }, null, { polling: 100 });
    await sleep(1500); const p = await E(() => { const r = document.querySelector('#game-ui .g-choices.on .g-choice').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await touch('touchMove', p[0], p[1]); await touch('touchEnd'); await sleep(500); s = await state(); check(`${name}: a finger down on the words before, lifted on an answer, picks none`, s.choice && !s.taken, s);
    if (only.includes('looks')) { const L = await E(() => [...document.querySelectorAll('#game-ui .g-choices.on .g-choice')].map((e) => { const c = getComputedStyle(e); return [e.disabled, c.opacity, c.color, c.backgroundColor]; })); check(`${name}: awake, the answers are at full strength`, L.length > 1 && L.every((x) => !x[0] && x[1] === '1'), L); await page.screenshot({ path: path.join(OUT, T[2] + '_awake.jpg'), type: 'jpeg' });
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
console.log(bad ? `FAILED: ${bad} of ${n}` : `PASSED: ${n} checks`); await b.close(); server.close(); process.exit(bad ? 1 : 0);
