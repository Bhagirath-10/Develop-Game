// Automatic check of Kirti, the compendium and its percent (src/game/kirti.js, src/ui/kirti_ui.js; doc 18 MS6):
//   - the eleven groups and their totals from the game's data (story, side jobs, 4 tales, 27 stones, 7 animals and high
//     places, 5 mounts, 7 weapons, 27 people, 7 rumours, gold medals, 8 strange things of weight 0); a new game starts at the weapons it carries;
//   - what is noted: his own horse ridden, a weapon bought (and still counted once sold);
//   - from the real state: a story mission passed with every medal (story, gold, the people in it), star stones,
//     an animal and a high place (the curio flag), a rumour followed (echoes), a side tale done;
//   - Kirti % = the groups by weight; the toast "Kirti N%" comes once when it goes up a whole percent, not on a load;
//   - the page: from the Journey and from the Chronicle; "3 of 27" counts; a group's entries with one line of lore,
//     things not found shown as not found, people not met without a name; Back goes to the groups first; Hindi;
//   - saved per player profile: after a save and the title, the Journey's Kirti is the same; another player has his own;
//   - a phone held sideways (640x360 and 800x360, touch): the page, a list, the Journey's button, the toast, no overlap.
//   node preview/test_kirti.mjs          (after: npm run build)
// Env: KIRTI_ONLY=desktop|phone.  Writes preview/out/kirti/report.json and pictures; exits 1 on a failed check or a page
// error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'kirti');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ONLY = process.env.KIRTI_ONLY || '';
const SLOW = process.env.CI ? 3 : 1;
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const FIRST = 'ch01_school_of_arms', TALE = 'side_tale_half_cloth';
const WEIGHT = { story: 35, side: 10, tales: 5, stones: 10, wild: 5, horses: 5, weapons: 5, people: 10, rumours: 5, gold: 10, strange: 0 };
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function run(name, opts) {
  const R = { checks: [], errors: [], console: [], shots: [] };
  report.runs[name] = R;
  const touch = name === 'phone';
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(300000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const E = (fn, a) => page.evaluate(fn, a);
  const K = (fn, a) => E(([f, x]) => window.__preview.ui.kirti[f](...(x || [])), [fn, a]);
  const mode = () => E(() => window.__preview.ui.mode());
  const screen = () => E(() => window.__preview.ui.screen());
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const shot = async (file, note) => { if ((await mode()) === 'play') await frames(2); else await sleep(900); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); step(path.basename(f)); };
  const press = async (id) => { const sel = `[data-ui="${id}"]`; await page.waitForSelector(sel, { state: 'visible', timeout: 60000 * SLOW }); if (touch) await page.tap(sel); else await page.click(sel); await sleep(300); };
  const waitScreen = (id) => page.waitForFunction((x) => window.__preview.ui.screen() === x, id, { timeout: 60000 * SLOW }).then(() => true).catch(() => false);
  const pause = async () => { if (touch) await page.tap('.ui-pausebtn'); else await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 60000 * SLOW }); };
  const groupsDom = () => E(() => Object.fromEntries([...document.querySelectorAll('.kt-g')].map((r) => [r.dataset.ui.replace('kirti_g_', ''), { done: +r.dataset.done, total: +r.dataset.total, text: r.querySelector('em').textContent }])));
  // the layout of the page: every row inside the screen, none over another, no key letters
  const layout = (sel) => E((s) => {
    const W = innerWidth, H = document.documentElement.scrollHeight;
    const rs = [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
    let over = 0; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) over++; }
    const out = rs.filter((r) => r.left < -1 || r.right > W + 1).length;
    const panel = document.querySelector('.ui-panel'); const kbd = panel ? panel.querySelectorAll('kbd, .kbd, .key').length : 0;
    return { n: rs.length, over, out, kbd, W, H };
  }, sel);

  await page.goto(`http://127.0.0.1:${port}/?q=${touch ? 'phone' : 'low'}&kirti=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 });
  const err0 = await E(() => window.__preview.errors.slice());
  check('page loaded', err0.length === 0 && !!(await E(() => window.__preview.ui && window.__preview.ui.kirti)), err0);
  if (err0.length) { await ctx.close(); return; }
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 120000 });
  // free roam (a test browser starts at the first mission's giver), the feed lines watched
  await E(() => { const g = window.__preview.game._game; try { g.runner.dialogue.stopAll(); if (g.runner.state === 'stage') g.runner.quit(); } catch { /* none */ } g.hud.failScreen(null); g.failInfo = null; });
  await E(() => { window.__lines = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && n.classList.contains('g-feedline')) window.__lines.push(n.textContent); }).observe(document.body, { childList: true, subtree: true }); });
  const kirtiLines = () => E(() => window.__lines.filter((t) => /Kirti|कीर्ति/.test(t)));
  await frames(3);

  // ---------------------------------------------------------------- a new game
  const K0 = await K('check');
  step(`start: ${K0 && K0.pct}%`);
  const T = K0 && Object.fromEntries(Object.entries(K0.groups).map(([k, g]) => [k, g.total]));
  check('eleven groups with their totals from the data', !!K0 && Object.keys(K0.groups).length === 11 && T.strange === 8 && T.story > 100 && T.side > 20 && T.tales === 4 && T.stones === 27 && T.wild === 7 && T.horses === 5 && T.weapons === 7 && T.people === 27 && T.rumours === 7 && T.gold > 50, T);
  check('a new game: only the weapons he carries (bow, copper sword, spear, mace, hide shield)', !!K0 && K0.groups.weapons.done === 5 && K0.groups.story.done === 0 && K0.groups.people.done === 0 && K0.groups.horses.done === 0, K0 && K0.groups.weapons);
  const f0 = await K('flag');
  check('the first look sets the told percent quietly (no toast)', f0 && f0.top === K0.whole && (await kirtiLines()).length === 0 && (await K('log')).length === 0, { flag: f0, lines: await kirtiLines() });

  if (!touch) {
    // ---------------------------------------------------------------- noted: a horse ridden, a weapon bought then sold
    const rode = await E(async () => {
      const h = window.__preview.hero._h; const m = h.mount;
      if (!m.horse) await m.spawnHorse();
      m.horse.state = 'waiting'; m.horse.pos.copy(h.state.pos).add({ x: 1.5, y: 0, z: 0 }); m.horse.H && m.horse.H.o && m.horse.H.o.position.copy(m.horse.pos);
      return m.mount();
    });
    await page.waitForFunction(() => window.__preview.ui.kirti.trackLog().includes('rode own'), null, { timeout: 60000 * SLOW }).catch(() => {});
    check('his own horse ridden is noted (Mounts ridden)', rode && (await K('trackLog')).includes('rode own') && (await K('flag')).rode.includes('own'), await K('trackLog'));
    await E(() => window.__preview.hero._h.mount.dismount(true));
    await E(() => { const g = window.__preview.game._game; const k = JSON.parse(g.flags.get('econ.kit') || '{"swords":["item_sword_copper"],"long":["item_spear","item_mace"],"shields":["item_shield_hide"],"arrows":24}'); k.swords.push('item_sword_iron'); g.flags.set('econ.kit', JSON.stringify(k)); });
    await page.waitForFunction(() => window.__preview.ui.kirti.trackLog().includes('owns item_sword_iron'), null, { timeout: 60000 * SLOW }).catch(() => {});
    await E(() => { const g = window.__preview.game._game; const k = JSON.parse(g.flags.get('econ.kit')); k.swords = ['item_sword_copper']; g.flags.set('econ.kit', JSON.stringify(k)); });
    await frames(4);
    const Kw = await K('now');
    check('a weapon bought is noted, and still counts once sold (6 of 7)', Kw.groups.weapons.done === 6 && Kw.groups.weapons.got.includes('item_sword_iron'), Kw.groups.weapons);
  }

  // ---------------------------------------------------------------- the real state moves on
  const log0 = (await K('log')).length;              // (the horse and the sword above may have told a percent each)
  const fm = await K('mission', [FIRST]);
  await E(([id, tale, n]) => {
    const g = window.__preview.game._game;
    g.hub.missionLog.markPassed(id, { medals: Array.from({ length: n }, (_, i) => 'm' + i), seconds: 300, outcome: 'pass' });
    g.flags.set('curio', JSON.stringify({ ver: 1, s: [0, 1, 2], g: [], a: { dog: 1 }, up: { v_west_gate: 1 }, k: {}, c: {}, x: 0 }));
    if (g.echoes) g.echoes.st.rumours.hermit_river = 'found';
    g.flags.set('tale.nala.heard', true); g.flags.set('tale.savitri.heard', true);
    g.hub.missionLog.markPassed(tale, { medals: [], seconds: 200, outcome: 'pass' });
  }, [FIRST, TALE, fm ? fm.medals : 2]);
  const K1 = await K('check');
  const G = K1.groups;
  check('a story mission passed with every medal: story 1, gold 1, its people met', G.story.done === 1 && G.gold.done === 1 && G.people.done === fm.cast.length && fm.cast.length >= 3, { story: G.story, gold: G.gold, people: G.people, cast: fm.cast });
  check('star stones, an animal and a high place from the curio flag (3 of 27, 2 of 7)', G.stones.done === 3 && G.wild.done === 2 && G.wild.got.includes('dog') && G.wild.got.includes('v_west_gate'), { stones: G.stones, wild: G.wild });
  check('a rumour followed (echoes) and a side tale done (its mission passed)', G.rumours.done === 1 && G.tales.done === 1 && G.tales.got[0] === 'nala', { rumours: G.rumours, tales: G.tales });
  let want = 0; for (const [k, g] of Object.entries(G)) want += (WEIGHT[k] * g.done) / g.total;
  check('Kirti % is the groups by weight', Math.abs(K1.pct - Math.round(want * 10) / 10) < 0.051 && K1.whole === Math.floor(want + 1e-6), { pct: K1.pct, want });
  await sleep(500);
  const up = (await K('log')).slice(log0);
  const feedNow = () => E(() => [...document.querySelectorAll('.g-feedline.kirti:not(.out)')].map((d) => d.textContent.trim()));
  const lines1 = await feedNow();
  check('the toast comes once, for the new whole percent', K1.whole > K0.whole && up.length === 1 && up[0].to === K1.whole && lines1.length === 1 && lines1[0] === `Kirti ${K1.whole}%` && (await kirtiLines()).length >= 1, { lines: lines1, log: up, from: K0.whole, to: K1.whole });
  const box = await E(() => { const d = [...document.querySelectorAll('.g-feedline.kirti')].pop(); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, W: innerWidth, H: innerHeight, words: d.textContent.trim().split(/\s+/).length }; });
  check('the toast is short and on the screen', !!box && box.words <= 3 && box.x >= 0 && box.x + box.w <= box.W && box.y >= 0 && box.y + box.h <= box.H, box);
  await shot('toast', 'play: the feed line "Kirti N%" after progress');
  await K('check');
  check('no second toast for the same percent', (await K('log')).length === log0 + 1 && (await feedNow()).length <= 1, { log: await K('log'), feed: await feedNow() });      // (the first line may have faded by now: a second one must not come)

  // ---------------------------------------------------------------- the page: from the Journey
  await pause();
  await press('journey');
  await waitScreen('journey');
  const jb = await E(() => { const b = document.querySelector('[data-ui="journey_kirti"]'); const c = document.querySelector('[data-ui="journey_chronicle"]'); if (!b) return null; const r = b.getBoundingClientRect(), q = c && c.getBoundingClientRect();
    return { pct: b.querySelector('[data-ui="journey_kirti_pct"]').textContent, over: !!q && r.top < q.bottom && q.top < r.bottom && r.left < q.right && q.left < r.right, h: r.height }; });
  check('the Journey has a Kirti button with the percent, beside the Chronicle (not over it)', jb && jb.pct === `${K1.whole}%` && !jb.over && jb.h >= 40, jb);
  await press('journey_kirti');
  check('it opens the Kirti page', await waitScreen('kirti'));
  const gd = await groupsDom();
  const fmt = (g) => `${g.done} of ${g.total}`;
  check('each group shows "N of M" as the numbers say', Object.keys(G).every((k) => gd[k] && gd[k].done === G[k].done && gd[k].total === G[k].total && gd[k].text === fmt(G[k])), gd);
  check('the ring shows Kirti %', (await E(() => document.querySelector('[data-ui="kirti_pct"]')?.textContent)) === `${K1.whole}%`);
  const lay = await layout('.kt-g');
  check('the groups: all eleven, none over another, inside the screen, no key letters', lay.n === 11 && lay.over === 0 && lay.out === 0 && lay.kbd === 0, lay);
  const lineLen = await E(() => [...document.querySelectorAll('.kt-t small')].map((s) => s.textContent.split(/\s+/).length));
  check('one short line per group (at most 12 words)', lineLen.length === 11 && lineLen.every((n) => n <= 12), lineLen);
  await shot('page', 'the Kirti page: the ring and eleven groups with counts');

  await press('kirti_g_stones');
  const st = await E(() => { const ul = document.querySelector('[data-ui="kirti_list_stones"]'); return ul ? [...ul.children].map((li) => ({ cls: li.className, name: li.querySelector('b').textContent, lore: li.querySelector('small').textContent })) : null; });
  check('Star stones: 27 entries, 3 found with their lore, the others "Not found yet"', st && st.length === 27 && st.filter((x) => x.cls === 'got').length === 3 && st[0].name === 'Ashvini' && st[0].cls === 'got' && /healer/.test(st[0].lore) && st[5].lore === 'Not found yet', st && st.slice(0, 6));
  check('the list shows "3 of 27"', (await E(() => document.querySelector('[data-ui="kirti_list_n"]')?.textContent)) === '3 of 27');
  check('every lore line is short (at most 12 words)', st && st.every((x) => x.lore.split(/\s+/).length <= 12));
  await shot('stones', 'Star stones: three found');
  // Back: to the groups first, then out of the page
  if (touch) await press('kirti_back'); else await page.keyboard.press('Escape');
  await sleep(400);
  check('Back goes to the groups first', (await screen()) === 'kirti' && (await E(() => !!document.querySelector('.kt-grid') && !document.querySelector('.kt-list'))));
  await press('kirti_g_people');
  const pp = await E(() => [...document.querySelectorAll('[data-ui="kirti_list_people"] li')].map((li) => ({ cls: li.className, name: li.querySelector('b').textContent, lore: li.querySelector('small').textContent })));
  check('People met: the people of the mission named with a line; the others without a name', pp.length === 27 && pp.filter((x) => x.cls === 'got').length === fm.cast.length && pp.filter((x) => x.cls === 'no').every((x) => x.name === '· · ·' && x.lore === 'Not met yet') && pp.some((x) => x.name === 'Drona' && /teacher/.test(x.lore)), pp.slice(0, 8));
  const lay2 = await layout('.kt-list li');
  check('the list: none over another, inside the screen', lay2.over === 0 && lay2.out === 0, lay2);
  await shot('people', 'People met');
  await press('kirti_back');
  await press('kirti_g_horses');
  const hs = await E(() => [...document.querySelectorAll('[data-ui="kirti_list_horses"] li')].map((li) => li.className + ':' + li.querySelector('b').textContent));
  check(touch ? 'Mounts: five, none ridden yet on this phone' : 'Mounts: five, his own horse ridden', hs.length === 5 && (touch ? hs.every((x) => x.startsWith('no')) : hs[0] === 'got:Your horse' && hs.slice(1).every((x) => x.startsWith('no'))), hs);
  await press('kirti_back');

  if (touch) {
    // ---------------------------------------------------------------- 800x360: the page and a list again
    await page.setViewportSize({ width: 800, height: 360 }); await sleep(800);
    const lay3 = await layout('.kt-g');
    check('800x360: the groups, none over another, inside the screen', lay3.n === 11 && lay3.over === 0 && lay3.out === 0, lay3);
    await shot('page_800', 'the Kirti page at 800x360');
    await press('kirti_g_rumours');
    const lay4 = await layout('.kt-list li');
    const ru = await E(() => [...document.querySelectorAll('[data-ui="kirti_list_rumours"] li')].map((li) => li.className + ':' + li.querySelector('small').textContent));
    check('800x360 Rumours: one followed with what it was, inside the screen', ru.length === 7 && ru.filter((x) => x.startsWith('got:')).length === 1 && lay4.over === 0 && lay4.out === 0, { ru, lay4 });
    await shot('rumours_800', 'Rumours followed at 800x360');
    await page.setViewportSize({ width: 640, height: 360 }); await sleep(500);
  } else {
    // ---------------------------------------------------------------- the Chronicle's way in; Hindi
    await page.keyboard.press('Escape'); await waitScreen('journey');
    await press('journey_chronicle'); await waitScreen('chronicle');
    check('the Chronicle has a Kirti card with the percent', (await E(() => document.querySelector('[data-ui="chronicle_kirti_pct"]')?.textContent)) === `${K1.whole}%`);
    await shot('chronicle', 'the Chronicle with its Kirti card');
    await press('chronicle_kirti');
    check('the card opens the Kirti page', await waitScreen('kirti'));
    await E(() => window.__preview.ui.profiles.setSetting('language', 'hi')); await sleep(600);
    const hi = await E(() => ({ title: document.querySelector('.kt-head h3')?.textContent, n: document.querySelector('[data-ui="kirti_n_stones"]')?.textContent, g: document.querySelector('[data-ui="kirti_g_people"] b')?.textContent }));
    check('Hindi: the page in Devanagari ("27 में से 3")', hi.title === 'कीर्ति' && hi.n === '27 में से 3' && /[\u0900-\u097F]/.test(hi.g || ''), hi);
    await shot('hindi', 'the Kirti page in Hindi');
    await E(() => window.__preview.ui.profiles.setSetting('language', 'en')); await sleep(400);

    // ---------------------------------------------------------------- saved per player profile
    const me = await E(() => window.__preview.ui.profiles.active());
    await E(() => window.__preview.ui.saveTo('manual_16')); await sleep(800);
    for (let k = 0; k < 5 && (await screen()) !== 'pause'; k++) { await page.keyboard.press('Escape'); await sleep(400); }
    await press('quit_title'); await press('modal_yes');
    await page.waitForFunction(() => ['title', 'menu'].includes(window.__preview.ui.mode()), null, { timeout: 120000 * SLOW });
    const Kt = await K('now');
    check('after the title, the latest save of this player has the same Kirti', Kt && Kt.pct === K1.pct && Kt.groups.horses.done === 1, { title: Kt && Kt.pct, play: K1.pct });
    const other = await E(() => window.__preview.ui.profiles.create('Arun', 'lotus'));
    await E((id) => window.__preview.ui.profiles.switchTo(id), other);
    const Ko = await K('now');
    check('another player has his own Kirti (nothing done yet)', other && other !== me && Ko && Ko.groups.story.done === 0 && Ko.groups.people.done === 0 && Ko.pct < K1.pct, { other, pct: Ko && Ko.pct });
    await E((id) => window.__preview.ui.profiles.switchTo(id), me);
    const Kb = await K('now');
    check('back to the first player: his Kirti again', Kb && Kb.pct === K1.pct, Kb && Kb.pct);
  }

  R.errors.push(...(await E(() => window.__preview.errors.slice())));
  check('no page errors', R.errors.length === 0, R.errors.slice(0, 5));
  await ctx.close();
}

try {
  if (ONLY !== 'phone') await run('desktop', { viewport: { width: 1280, height: 720 } });
  if (ONLY !== 'desktop') await run('phone', { viewport: { width: 640, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
} catch (e) { console.log('FAIL exception', e); failed = true; }
report.finished = new Date().toISOString();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
const all = Object.values(report.runs).flatMap((r) => r.checks);
console.log(`${all.filter((c) => c.ok).length} / ${all.length} checks passed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
