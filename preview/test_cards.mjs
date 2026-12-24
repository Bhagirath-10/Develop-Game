// The cards that lie over the game, and the words that must not be under them (docs/design/20-visual-bugs.md rows 7,
// 24, 27 and its small ones).  test_hud.mjs leaves these cards out.  A phone held sideways, 640 x 360:
//   start  a mission begins: nothing written lies on the start card's words, from its first picture to its last
//   pass   the mission is passed: the same for "Mission passed" and the card that comes after it, and the chapter's title
//   map    the pause map at five zooms: no name under one of its buttons, no name written twice
//   node preview/test_cards.mjs       (after: npm run build)     CARDS_PARTS=start,pass,map,goal   CARDS_ID=<mission>
// Writes the pictures to preview/out/cards/; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('CARDS_PARTS', ['start', 'pass', 'map', 'goal']);

const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'cards'); fs.mkdirSync(OUT, { recursive: true });
const SLOW = process.env.CI ? 3 : 1, PARTS = (process.env.CARDS_PARTS || 'start,pass,map,goal').split(','), ID = process.env.CARDS_ID || 'ch01_iron_for_the_smith';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errors = []; let failed = 0;
const check = (n, ok, x) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 700)}`); };
const server = await serve(Number(process.env.PORT || 0)), browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
const page = await ctx.newPage(); page.setDefaultTimeout(200000 * SLOW); page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
const E = (f, a) => page.evaluate(f, a), shot = (n) => page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 80, timeout: 300000 });
await page.goto(`http://127.0.0.1:${server.address().port}/?title=0&events=0&lang=en`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 * SLOW });

// every picture: the words of each kind that are on the screen, as boxes; what lies on what
await E(() => {
  const CARDS = { start: '.g-card.on', band: '.fx-band.on', pass: '.g-screen.on', chapter: '.g-chapter.on', next: '.nx:not(.mini):not(.out)' };
  const WORDS = { name: '#labels > *', goal: '.g-objective.on', nextline: '.g-next.on', said: '.g-sub.on', hint: '.g-hint.on', feed: '.g-feedline:not(.out)', toast: '.g-toast', prompt: '.g-prompt.on, .hc-prompt.on', choice: '.g-choices.on', wheel: '#ob6', warning: '.g-warning.on', job: '.g-jobcard.on', teaser: '.g-teaser.on', bubble: '.hc-bubble', call: '.fx-call.on' };
  const seen = (e) => { let o = 1; for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || (x === e && s.visibility !== 'visible')) return 0; o *= +s.opacity; } return o; };
  const lines = (root) => { const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) { if (!t.textContent.trim() || seen(t.parentElement) < 0.35) continue; const r = document.createRange(); r.selectNodeContents(t); for (const b of r.getClientRects()) if (b.width > 3 && b.height > 3 && b.right > 0 && b.left < innerWidth && b.bottom > 0 && b.top < innerHeight) out.push({ l: b.left, r: b.right, t: b.top, b: b.bottom, text: t.textContent.trim().slice(0, 40) }); } return out; };
  const get = (M) => Object.entries(M).flatMap(([k, q]) => [...document.querySelectorAll(q)].flatMap((e) => lines(e).map((b) => ({ k, e, ...b }))));
  const S = window.__cards = { on: {}, hits: new Map(), n: 0 };
  S.look = () => { const C = get(CARDS); S.n++; for (const c of C) S.on[c.k] = (S.on[c.k] || 0) + 1; if (!C.length) return; const all = C.concat(get(WORDS));
    for (const c of C) for (const w of all) { if (w.k === c.k || c.e === w.e || c.e.contains(w.e) || w.e.contains(c.e)) continue; const x = Math.min(c.r, w.r) - Math.max(c.l, w.l), y = Math.min(c.b, w.b) - Math.max(c.t, w.t); if (x > 3 && y > 3) { const k = `${c.k}: "${c.text}" | ${w.k}: "${w.text}"`; const h = S.hits.get(k) || { n: 0, px: 0 }; h.n++; h.px = Math.max(h.px, Math.round(x * y)); S.hits.set(k, h); } } };
  S.take = () => { const r = { on: S.on, looks: S.n, hits: [...S.hits].filter(([, h]) => h.n > 1).map(([k, h]) => [k, h.n, h.px]) }; S.on = {}; S.hits = new Map(); S.n = 0; return r; };
  setInterval(S.look, 60);
});
const take = () => E(() => window.__cards.take());

if (PARTS.includes('start') || PARTS.includes('pass')) {
  await E(async (i) => { const W = window.__preview, g = W.game._game; if (g.runner.busy) g.runner.quit(); W.game.campaign().jumpToMission(i, {}); await g.campaign.load(i); g.def = g.campaign.defs.get(i); if (g.ensureGiver) g.ensureGiver(g.def); W.game.teleport(g.def.giver.location, 2); window.__cards.take(); g.triggers.accept(i); }, ID);
  const came = await page.waitForFunction(() => (window.__cards.on.start || 0) > 3, null, { timeout: 120000 * SLOW, polling: 100 }).then(() => true, () => false); if (came) await shot('start');
  await page.waitForFunction(() => !document.querySelector('.g-card.on'), null, { timeout: 120000 * SLOW, polling: 100 }).catch(() => {});
  const s = await take(); check('start: the start card came, and nothing written lay on its words', came && !s.hits.length, s);
}
if (PARTS.includes('pass')) {
  await E(() => window.__preview.ui.profiles.finishMission()); await page.waitForFunction(() => (window.__cards.on.band || 0) + (window.__cards.on.pass || 0) > 1, null, { timeout: 200000 * SLOW, polling: 60 }).catch(() => {}); await shot('pass_1');
  await page.waitForSelector('.g-screen.on [data-action="continue"]', { timeout: 200000 * SLOW }).catch(() => {}); await sleep(2500); await shot('pass_2');
  const p = await take(); check('pass: "Mission passed" and the card after it, one after the other, nothing on their words', (p.on.band || 0) > 0 && (p.on.pass || 0) > 0 && !p.hits.length, p);
  for (let k = 0; k < 10 && (await E(() => { const b = document.querySelector('.g-screen.on [data-action="continue"]'); if (b) b.click(); return !!b; })); k++) await sleep(300);
  await E(() => window.__cards.take()); await E(() => { const h = window.__preview.game._game.hud; h.toast('News from Drona', 4); }); await sleep(200); await E(() => { const h = window.__preview.game._game.hud; h.chapterCard({ n: 2, title: 'The House of Lac', parva: 'Adi Parva', event: 'The Pandavas leave the city' }); setTimeout(() => h.toast('A second note', 3), 1500); }); await sleep(1500 * SLOW); await shot('chapter');
  await sleep(3000); const c = await take(); check('pass: a new chapter\'s title stands alone', (c.on.chapter || 0) > 0 && !c.hits.length, c);
}
if (PARTS.includes('map')) {
  await E(() => { const P = CanvasRenderingContext2D.prototype, f = P.fillText; window.__names = []; P.fillText = function (t, x, y, ...r) { if (this.canvas.classList.contains('map-canvas')) { const m = this.getTransform(), b = this.canvas.getBoundingClientRect(), k = b.width / this.canvas.width, w = this.measureText(t).width * m.a * k, cx = b.left + (m.a * x + m.e) * k, cy = b.top + (m.d * y + m.f) * k, h = parseFloat((this.font.match(/([\d.]+)px/) || [0, 12])[1]) * m.d * k, l = this.textAlign === 'center' ? cx - w / 2 : this.textAlign === 'right' ? cx - w : cx; window.__names.push({ t, l, r: l + w, t0: cy - h / 2, b: cy + h / 2 }); } return f.call(this, t, x, y, ...r); }; });
  await E(() => { const u = window.__preview.game._game.c.ui; u.skipToPlay ? u.skipToPlay() : 0; }).catch(() => {}); await page.keyboard.press('KeyM'); await page.waitForSelector('.map-canvas'); await sleep(1500);
  const bad = [], twice = [], over = []; let words = 0;
  for (let z = 0; z < 5; z++) {
    const press = (id) => E((x) => document.querySelector(`[data-ui="map_${x}"]`).click(), id);
    if (z) for (let k = 0; k < (z === 3 ? 6 : 2); k++) { await press(z < 3 ? 'zoom_out' : 'zoom_in'); await sleep(80); }
    // (names off and on: one whole picture drawn anew, and only its words are looked at)
    await sleep(900 * SLOW); await press('labels'); await sleep(500); await E(() => { window.__names = []; }); await press('labels'); await sleep(900 * SLOW);
    const r = await E(() => { const B = [...document.querySelectorAll('.mp-tools button')].map((e) => { const b = e.getBoundingClientRect(); return { n: e.dataset.ui || e.textContent, l: b.left, r: b.right, t: b.top, b: b.bottom }; }).filter((b) => b.r > b.l), M = new Map(); for (const n of window.__names) M.set(`${n.t}@${Math.round(n.l / 4)},${Math.round(n.t0 / 4)}`, n); const N = [...M.values()].filter((n) => n.t.length > 3 && !/^not yet$/i.test(n.t) && n.r > 0 && n.l < innerWidth && n.b > 0 && n.t0 < innerHeight);
      const under = N.flatMap((n) => B.filter((b) => Math.min(b.r, n.r) - Math.max(b.l, n.l) > 4 && Math.min(b.b, n.b) - Math.max(b.t, n.t0) > 4).map((b) => `${n.t} under ${b.n}`)), c = {}; for (const n of N) (c[n.t.toLowerCase()] ||= []).push([Math.round(n.l), Math.round(n.t0)]);
      const D = window.__preview.ui.mapDrawn() || { names: [], icons: [] }; return { drawn: D.names.length, over: D.names.flatMap((b, i) => D.icons.filter(([x, y]) => x > b[0] && x < b[2] && y > b[1] && y < b[3]).map((p) => [i, b.map(Math.round), p.map(Math.round)])), n: N.length, buttons: B.length, under, twice: Object.entries(c).filter(([, v]) => v.length > 1) }; });
    words += r.n; over.push(...r.over.map((x) => [z, ...x])); if (!r.buttons) bad.push('no buttons found'); bad.push(...r.under.map((x) => `zoom ${z}: ${x}`)); twice.push(...r.twice.map((x) => [z, ...x])); await shot('map_' + z);
  }
  check('map: no name under a button', words > 5 && !bad.length, { words, bad }); check('map: no icon on a town\'s name', words > 5 && !over.length, over); check('map: no name written twice', words > 5 && !twice.length, twice);
}
// a phone with a controller, or a small window: no touch buttons, the sides are as wide as on a big screen: the goal stood in 84 px, a word a line
if (PARTS.includes('goal')) {
  const res = []; for (const [W, H] of [[740, 360], [800, 360], [932, 430]]) {
    const c2 = await browser.newContext({ viewport: { width: W, height: H } }), q = await c2.newPage(); q.setDefaultTimeout(200000 * SLOW); q.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
    await q.goto(`http://127.0.0.1:${server.address().port}/?title=0&events=0&lang=en&q=low`); await q.waitForFunction(() => window.__preview && window.__preview.ready); await q.evaluate(() => window.__preview.ui.skipToPlay()); await sleep(1500);
    res.push(await q.evaluate(async () => { const h = window.__preview.game._game.hud, box = (x) => { const e = document.querySelector(x), b = e && e.getBoundingClientRect(); return b && b.width ? b : null; }, over = (a, b) => !!a && !!b && a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 2 && a.bottom > b.top + 2; h.setNext && h.setNext('');
      h.setObjective('Hide from the guard!', 'o'); h.consequence('<b>+2 Dharma</b>: you spared him', 'good', 30); await new Promise((r) => setTimeout(r, 900)); const e = document.querySelector('.g-objective'), t = e.querySelector('.t'), r = document.createRange(); r.selectNodeContents(t); const rows = new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size, b = box('.g-objective'), feed = box('.g-feedline');
      return { size: `${innerWidth} x ${innerHeight}`, touch: document.body.classList.contains('hero-touch'), rows, wide: Math.round(b.width), on: { radar: over(b, box('#minimap')), feed: over(b, feed) }, feed: !!feed }; }));
    await q.screenshot({ path: path.join(OUT, `goal_${W}.jpg`), type: 'jpeg', quality: 85, timeout: 300000 }); await c2.close();
  }
  check('goal: on a phone without touch buttons it stands in one line, clear of the radar and the notes', res.every((r) => !r.touch && r.rows === 1 && !r.on.radar && !r.on.feed && r.feed), res);
}
check('no page errors', !errors.length, errors.slice(0, 4));
await browser.close(); server.close(); console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
