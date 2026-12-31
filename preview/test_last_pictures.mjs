// The last pictures of the fourteen endings (src/game/ending_scene.js, ending_sets.js; docs/design/28-endings.md E14), in the browser on a phone:
// every ending is opened, also those whose way in is not built yet.  Each one: its own set stands, its people are drawn, do what the scene says and
// stand in no wall and in nobody; no head is under the words; at most 99 pieces and 495,000 triangles; every card comes, held wide and upright, and
// fits; "How it came to this" names two or three deeds; the last words stand at the end; the page of endings has the ending, his deeds and his own
// picture; afterwards he is where he was, at the hour it was, and nobody of the picture is left.  No two pictures have the same place and hour.
//   PICTURES=dharma,kuru,...  some of the fourteen.       Pictures: preview/out/last_pictures/*.png
//   cd preview && npm run build && node test_last_pictures.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'last_pictures'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const DOORS = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'game', 'world', 'endings.json'), 'utf8')).doors, ALL = DOORS.map((d) => d.id), IDS = (process.env.PICTURES || ALL.join(',')).split(',');
// who is there and what he does (the first: the one whose ending it is)
const WHO = {
  dharma: { master: 'teach', boy1: 'cheer', boy2: 'hold_bow', boy3: 'hold_bow', boy4: 'laugh' }, kuru: { guard: 'spear_guard', guard2: 'give' }, soldier: { potter: 'end_mould', gauri: 'end_mould', child1: 'laugh', child2: 'sit', child3: 'sit' },
  widows: { man: 'end_doze', w1: 'tend', w2: 'tend', w3: 'carry', w4: 'attend' }, ferry: { man: 'end_doze' }, shadow: { man: 'sit' }, dogroad: { man: 'give', pilgrim: 'receive', pilgrim2: 'attend', dog: null },
  lamps: { man: 'end_read', bhanu: 'sit', vasanti: 'tend', nila: 'attend' }, song: { bhanu: 'end_seat', singer: 'proclaim', son: 'pray', c1: 'pray', c2: 'pray', c3: 'pray', c4: 'pray', c5: 'pray' }, golden: { bhanu: 'end_strum' }, race: { bhanu: 'drive', ashu: 'end_scold' },
  keys: { vasanti: 'attend', girl: 'end_lamp' }, names: { girl: 'end_hand', vasanti: 'end_write', w1: 'attend', child2: 'sit' }, seller: { vasanti: 'end_seat', girl: 'end_washes' },
};
const CLOSE = { kuru: 0.5, race: 0, keys: 0.4 }, FIRST4 = ['dharma', 'kuru', 'soldier', 'shadow'], SLOW = process.env.CI ? 3 : 1, T0 = Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false; const rows = [], check = (name, ok, d) => { if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 900) : ''}`); return !!ok; }, say = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);
const server = await serve(0), browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent })).newPage(); page.setDefaultTimeout(240000 * SLOW);
page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /ending (scene|set)|^deeds/.test(t)) errors.push('console: ' + t); });
const E = (fn, a) => page.evaluate(fn, a), shot = async (f) => { await page.screenshot({ path: path.join(OUT, f + '.png') }); say('picture ' + f); }, frames = async (n) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + n); };
const until = async (fn, ms) => { const end = Date.now() + ms * SLOW; while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(400); } return null; };
const scene = () => E(() => window.__preview.ui.endingScene());
// the most of four pictures of the game one after the other
const load = () => E(async () => { const T = window.__preview.three, L = T.look, was = L.render, R = T.renderer, out = []; await new Promise((ok) => { L.render = function (...a) { const v = was.apply(L, a); out.push([R.info.render.calls, Math.round(R.info.render.triangles / 1000)]); if (out.length >= 4) { L.render = was; ok(); } return v; }; }); return [Math.max(...out.map((x) => x[0])), Math.max(...out.map((x) => x[1]))]; });
// the words: is every button and line inside the screen, and where does the text begin (0 at the top of the screen)
const words = () => E(() => { const c = document.querySelector('.en-card'); if (!c) return null; const r = c.getBoundingClientRect(), t = [...c.querySelectorAll('h1, small, p, li')].filter((x) => x.textContent.trim()).map((x) => x.getBoundingClientRect()), top = Math.min(...t.map((x) => x.top)), low = Math.max(...t.map((x) => x.bottom));
  return { text: c.innerText.replace(/\s+/g, ' ').slice(0, 400), top: +(top / innerHeight).toFixed(2), fits: low <= innerHeight + 1 && top >= 0 && t.every((x) => x.left >= -1 && x.right <= innerWidth + 1), deeds: c.querySelectorAll('.en-list li').length, h1: !!c.querySelector('h1') }; });

try {
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&title=1`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.ui && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW });
  await E(() => window.__preview.ui.skipToPlay()); await page.waitForFunction(() => window.__preview.ui.mode() === 'play');
  // a whole story behind him, with answers that lead somewhere: for each ending "How it came to this" is told from these
  await E(() => { const g = window.__preview.game._game, c = g.campaign, T = window.__preview.ui.again.data().threads; if (g.runner.ctx) { g.runner.dialogue.stopAll(); g.runner.quit(); } c.jumpToChapter(18, { side: 'pandava', dharma: 30 });
    for (const m of c.order) if (g.hub.missionLog.isPassed(m.id) && T[m.id] && !c.st.threads.a[m.id]) { const a = {}; for (const [conv, e] of Object.entries(T[m.id])) { const ids = Object.keys(e.a); a[conv] = ids[m.id.length % ids.length]; } c.st.threads.a[m.id] = a; } });
  for (const id of IDS) {
    const D = DOORS.find((d) => d.id === id); say(`-- ${id}`); await page.setViewportSize({ width: 844, height: 390 });
    const before = await E(() => { const g = window.__preview.game._game, p = g.f0ToKm(g.heroF0()); window.__preview.ui.holdEnding(true); return { x: p.x, y: p.y, hour: g.hour }; });
    await E((i) => { window.__preview.ui.playEnding(i); }, id);
    if (!check(`${id}: it opens`, await until(() => E((i) => { const e = window.__preview.ui.ending(); return window.__preview.ui.mode() === 'ending' && e && e.id === i; }, id), 120000))) continue;
    const want = WHO[id], names = Object.keys(want), sc = await until(async () => { const s = await scene(); return s && s.people.length === names.length && s.people.every((p) => p.drawn && (p.id === 'end_dog' || (p.act === want[p.id.slice(4)] && p.own))) ? s : null; }, 100000), s0 = sc || (await scene());
    check(`${id}: its set stands, its people are there and do what the scene says`, !!sc && sc.set, s0 && { set: s0.set, people: s0.people.map((p) => [p.id, p.act, p.drawn, p.own, p.char]) }); if (!s0) { await E(() => window.__preview.ui.endingDone(true)); continue; }
    await sleep(2500); await frames(3); const s1 = await scene(), w0 = await words(); await shot(`${id}_1`); const l1 = await load();
    const close = []; for (const [i, a] of s1.people.entries()) for (const b of s1.people.slice(i + 1)) { const d = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]); if (d < (CLOSE[id] ?? 0.6)) close.push([a.id, b.id, +d.toFixed(2)]); }
    check(`${id}: nobody stands in anybody`, !close.length, close); check(`${id}: nobody stands in a wall`, s1.people.every((p) => !p.wall), s1.people.filter((p) => p.wall).map((p) => [p.id, p.at]));
    const seen = s1.people.filter((p) => p.head[2] && p.head[0] > 0.02 && p.head[0] < 0.98 && p.head[1] > 0 && p.head[1] < 1); check(`${id}: all are in the picture, the first one's head over the words`, seen.length === s1.people.length && s1.people[0].head[1] < w0.top, { top: w0.top, heads: s1.people.map((p) => [p.id, p.head[0], p.head[1]]) });
    check(`${id}: the river is no deeper than to the thigh where people stand in it`, s1.people.every((p) => p.deep < 0.62), s1.people.filter((p) => p.deep > 0).map((p) => [p.id, p.deep]));
    // the cards, held wide; the last two also upright and in Hindi
    const n = await E(() => window.__preview.ui.ending().cards), cards = [w0], most = [l1]; let last = null;
    for (let i = 1; i < n; i++) { await E(() => window.__preview.ui.endingNext()); await sleep(500); if (FIRST4.includes(id) && i === n - 1) { await sleep(4000 * SLOW); await until(async () => { const s = await scene(); return s && s.part === 1; }, 20000); } else if (i === Math.ceil(n / 2)) most.push(await load()); cards.push(await words()); if (i === (FIRST4.includes(id) ? n - 2 : n - 1)) { await sleep(5200); await frames(3); if (id === 'shadow') await until(async () => !(await scene()).flames, 40000); last = await scene(); await shot(`${id}_2`); most.push(await load()); if (FIRST4.includes(id)) continue; await page.setViewportSize({ width: 390, height: 844 }); await sleep(900); await frames(2); cards.push(await words()); await shot(`${id}_3_upright`); await page.setViewportSize({ width: 844, height: 390 }); await sleep(300); } }
    if (id === 'dharma') { await frames(2); await shot('morning'); }
    const how = cards.find((c) => c && c.deeds); check(`${id}: ${n} cards, all fit the screen`, n >= 4 && n <= 8 && cards.every((c) => c && c.fits), cards.filter((c) => !c || !c.fits)); check(`${id}: "How it came to this" names two or three deeds`, !!how && how.deeds >= 2 && how.deeds <= 3, how && how.text);
    if (!FIRST4.includes(id)) check(`${id}: the last card has his last words`, cards[n - 1].text.includes(D.words.en.slice(0, 40)), cards[n - 1].text);
    const top = [Math.max(...most.map((x) => x[0])), Math.max(...most.map((x) => x[1]))]; check(`${id}: at most 99 pieces and 495,000 triangles`, top[0] <= 99 && top[1] <= 495, most);
    if (id === 'lamps') check('lamps: with every card more lights on the river', last.lamps > 60 && s1.lamps < 20, [s1.lamps, last.lamps]); if (id === 'keys') check('keys: at the end every lamp of the passage is out but the girl\'s', last.lamps === 0 && s1.lamps === 8, [s1.lamps, last.lamps]); if (id === 'shadow') check('shadow: the fire goes out', s1.flames === 1 && last.flames === 0, [s1.flames, last.flames]);
    // the credits
    await E(() => window.__preview.ui.endingNext()); await sleep(500); const cr = await E(() => ({ on: window.__preview.ui.ending().credits, say: document.querySelector('.en-say')?.textContent || '', buttons: [...document.querySelectorAll('.en-btns button')].map((b) => b.dataset.ui) })); check(`${id}: the credits: his last words, "The endings"`, cr.on && cr.say.includes(D.words.en.slice(0, 40)) && cr.buttons.includes('ending_page'), cr);
    const note = await until(() => E((i) => { const k = Object.keys(localStorage).find((x) => x.includes('rathayuga.endings.of.v1')), v = k && JSON.parse(localStorage.getItem(k)), q = v && (v[i] || (v.e && v.e[i])); return q && q.pic && q.deeds && q.deeds.length > 1 ? { deeds: q.deeds.length, pic: q.pic.length } : null; }, id), 20000); check(`${id}: the page of endings has his deeds and his own picture`, !!note, note); console.log('THUMB ' + id + ' ' + JSON.stringify(await E(() => { const t = window.__thumb || []; window.__thumb = []; return t; })));
    rows.push({ id, look: s1.look, hour: s1.hour, people: s1.people.length, load: top, at: s1.camera });
    await E(() => { window.__preview.ui.endingDone(true); }); await page.waitForFunction(() => window.__preview.ui.mode() === 'play'); await sleep(600);
    const after = await E(() => { const g = window.__preview.game._game, p = g.f0ToKm(g.heroF0()); return { x: p.x, y: p.y, hour: g.hour, left: [...g.npcs.keys()].filter((k) => String(k).startsWith('end_')).length, sets: g.root.children.filter((c) => c.name === 'ending_set').length }; });
    check(`${id}: he is where he was, at the hour it was, and nobody is left of the picture`, Math.hypot(after.x - before.x, after.y - before.y) < 0.006 && Math.abs(((after.hour - before.hour + 36) % 24) - 12) < 0.4 && !after.left && !after.sets, { before, after });
  }
  const twice = []; for (const [i, a] of rows.entries()) for (const b of rows.slice(i + 1)) if (Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) < 3 && Math.abs(a.hour - b.hour) < 1) twice.push([a.id, b.id]);
  check('no two have the same place at the same hour', !twice.length, twice); check('no errors on the page', !errors.length, errors.slice(0, 6));
} catch (e) { failed = true; console.log('FAIL the test stopped: ' + (e.stack || e)); await page.screenshot({ path: path.join(OUT, 'stopped.png') }).catch(() => {}); }
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(rows, null, 1)); console.table(rows.map(({ at, ...r }) => ({ ...r, load: r.load.join(' / ') }))); await browser.close(); server.close(); console.log(failed ? 'FAILED' : 'ALL PASSED'); process.exit(failed ? 1 : 0);
