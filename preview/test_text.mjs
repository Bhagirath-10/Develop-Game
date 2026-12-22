// Check of the player-facing words on a phone (doc: the wave-2 text rules): a phone set to Hindi still starts in
// English (loading, title, menu, cold open, subtitles), the opening lines and the first objective of the first
// mission are short, no raw id is ever on screen, a hint shows once per save, the feed says "Respect −2: Armoury
// master" (a name, not an id) and adds up repeated Dharma lines; then Hindi is picked in Settings and the HUD follows.
//   node preview/test_text.mjs            (after: npm run build)
// Also checks every line of the word tables and of the first chapters' missions against the length rules (no browser
// needed for that part).  Writes preview/out/text/report.json and the pictures; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'text');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { checks: [], seen: {}, longest: [] };
let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const ID = /\b(npc|item|loc)_[a-z0-9_]+/;
const DEVA = /[ऀ-ॿ]/;

// ---------------------------------------------------------------- 1. the tables and the first missions (no browser)
{
  const { INTRO, COLD_OPEN, TIPS } = await import('./src/ui/strings.js');
  const { UI } = await import('./src/game/text.js');
  const { W } = await import('./src/game/player/words.js');
  const long = (list, max) => list.filter((x) => words(x) > max);
  check('opening and cold open: every line 12 words or less', long([...INTRO, ...COLD_OPEN].map((x) => x.en), 12).length === 0, long([...INTRO, ...COLD_OPEN].map((x) => x.en), 12));
  check('loading tips: 12 words or less', long(TIPS.map((x) => x.en), 12).length === 0, long(TIPS.map((x) => x.en), 12));
  const btn = ['attack', 'block', 'kick', 'dodge', 'target', 'jump', 'crouch', 'draw', 'aim', 'throw', 'drop', 'weapon', 'satchel', 'whistle', 'sprint', 'talk', 'mount', 'dismount', 'board', 'leave_chariot', 'interact'];
  const wide = btn.filter((k) => words(W.en[k]) > 2);
  check('touch buttons: one or two words', wide.length === 0, wide.map((k) => `${k}: ${W.en[k]}`));
  check('HUD words have no long sentences (8 words or less)', long(Object.values(UI.en), 8).length === 0, long(Object.values(UI.en), 8));
  const root = path.join(HERE, '..', 'game', 'missions');
  const bad = [];
  for (const f of fs.readdirSync(root).filter((f) => /^ch0[12]_.*\.json$/.test(f))) {
    const m = JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
    (function walk(o) {
      if (!o || typeof o !== 'object') return;
      if (typeof o.en === 'string' && o.key) {
        const k = o.key; const n = words(o.en);
        const max = /\.(o|w)\.|^hint|\.medal\./.test(k) ? 7 : /\.summary$/.test(k) ? 16 : /\.f\./.test(k) ? 8 : 13;
        if (n > max) bad.push(`${f} ${k}: ${n} words`);
        if (o.hi === undefined && !/school_of_arms/.test(f)) bad.push(`${f} ${k}: no Hindi`);
      }
      for (const v of Object.values(o)) walk(v);
    })(m);
  }
  check('chapters 1-2: objectives/hints ≤ 7 words, fail reasons ≤ 8, subtitles ≤ 13, summaries ≤ 16, all with Hindi', bad.length === 0, bad.slice(0, 12));
}

// ---------------------------------------------------------------- 2. the phone (set to English), from the first frame
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-IN',
  userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
const page = await ctx.newPage();
page.setDefaultTimeout(240000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const E = (fn, a) => page.evaluate(fn, a);
const shot = async (file, note) => { const f = path.join(OUT, file); await page.screenshot({ path: f, timeout: 180000 }); console.log('  screenshot', file, '-', note); };
// every visible text on screen, with the class of its element
const visible = () => E(() => {
  const out = []; const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const t = n.textContent.replace(/\s+/g, ' ').trim(); if (!t) continue;
    const e = n.parentElement; if (!e || /^(SCRIPT|STYLE)$/.test(e.tagName)) continue;
    const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight) continue;
    let ok = true; for (let x = e; x; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) { ok = false; break; } }
    if (!ok) continue;
    const box = e.closest('[class]'); out.push({ t, cls: box ? String(box.className) : '' });
  }
  return out;
});
const seen = new Map();
const collect = async (phase) => { for (const v of await visible()) { const k = v.t; if (!seen.has(k)) seen.set(k, { ...v, phase }); } };
const rules = [[/g-objective|g-next/, 8, 'objective'], [/in-sub|g-sub/, 13, 'subtitle'], [/g-hint/, 6, 'hint'], [/g-toast|g-feed/, 5, 'toast/feed'], [/hc-btn|g-btn|mm-item/, 3, 'button']];

await page.goto(`http://127.0.0.1:${port}/?q=low&title=1`, { waitUntil: 'load' });
for (let i = 0; i < 400; i++) {                       // the loading screen, while the world loads
  const r = await E(() => !!(window.__preview && (window.__preview.ready || window.__preview.errors.length)));
  if (i < 30 || i % 5 === 0) await collect('loading');
  if (r) break; await sleep(700);
}
check('page loaded', errors.length === 0 && (await E(() => window.__preview.errors.length === 0)), errors);
check('a phone set to English starts in English (menus and HUD; a Hindi phone: test_feel.mjs small)', (await E(() => window.__preview.ui.lang())) === 'en' && (await E(() => document.documentElement.lang)) === 'en');
await collect('title');
await shot('01_title.png', 'title on an English phone');
await page.tap('.ui-title'); await sleep(800);
await collect('menu');
await shot('02_menu.png', 'main menu');
await page.tap('[data-ui="new_game"]');
await page.waitForFunction(() => window.__preview.ui.mode() === 'intro');
// the cold open and the opening narration: collect every line as it plays
const subs = new Set();
for (let i = 0; i < 400; i++) {
  const m = await E(() => window.__preview.ui.mode());
  // the cold open's fight at the gate (coldfight.js, played in test_opening.mjs): skipped here, as holding Skip does
  if (m === 'play' && (await E(() => window.__preview.ui.fight().on))) { if (i > 2) await shot('03b_cold_fight.png', 'the fight at the gate'); await E(() => window.__preview.ui.skipFight()); await sleep(600); continue; }
  if (m === 'play') break;
  const s = await E(() => document.querySelector('.in-sub span')?.textContent || ''); if (s) subs.add(s);
  if (i % 3 === 0) await collect('opening');
  if (i === 8) await shot('03_cold_open.png', 'cold open subtitle');
  await sleep(600);
}
report.openingLines = [...subs];
check('opening lines seen, all English, 12 words or less', subs.size >= 3 && [...subs].every((s) => !DEVA.test(s) && words(s) <= 12), [...subs]);
await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 240000 });
await page.waitForFunction(() => window.__preview.game.state().mission === 'stage', null, { timeout: 120000 });
// the first mission: its intro conversation, then the first objective (carry the bows)
const G = () => E(() => window.__preview.game.state());
let st = await G();
for (let i = 0; i < 600 && st.stage !== 'carry_bows'; i++) {
  if (st.subtitle && st.subtitle.text) subs.add(st.subtitle.text);
  if (i % 4 === 0) await collect('mission intro');
  await sleep(500); st = await G();
}
check('the first mission reaches "carry the bows"', st.stage === 'carry_bows', { stage: st.stage });
await sleep(1500); await collect('first objective');
st = await G();
check('first objective: "Take the bows to the range" (6 words)', st.objective === 'Take the bows to the range', st.objective);
check('the carry hint is short and English', /^Walk while carrying$/.test(st.hint || ''), st.hint);
await shot('04_first_objective.png', 'the first objective, the hint and the carried bows');
const once = await E(() => { const g = window.__preview.game._game; const before = g.hud.lastHint; g.hud.showHint(null);
  g.hud.showHint('Walk while carrying', 5, 'hint.carry'); return { flag: g.flags.get('hint.carry'), again: g.hud.lastHint }; });
check('a hint is shown once per save (kept in the flags; a second call shows nothing)', once.flag === true && once.again === null, once);
// the feed: a person's respect by name, and two Dharma changes on one line
// (the feed is written on the next frame and a line lives 5 s: on a slow runner a frame takes seconds, so each line is
// waited for and read while it is there)
// (in the first mission the lines wait for the first free ride, one_text.js: they are read where they wait)
const feedShown = () => E(() => [...document.querySelectorAll('.g-feedline:not(.out)')].map((x) => x.textContent.trim()));
const feedNow = () => E(() => window.__preview.game._game.oneText.q.filter((x) => x.html).map((x) => { const d = document.createElement('div'); d.innerHTML = x.html; return d.textContent.trim(); }));
const feedWait = async (fn) => { const end = Date.now() + 60000 * (process.env.CI ? 3 : 1); let f = await feedNow(); while (!fn(f) && Date.now() < end) { await sleep(200); f = await feedNow(); } return f; };
await E(() => { const g = window.__preview.game._game; g.progress.standing.npc_o_armoury_master = (g.progress.standing.npc_o_armoury_master || 0) - 2; });
const feedR = await feedWait((f) => f.some((x) => /Respect/.test(x)));
await E(() => { window.__preview.game._game.progress.dharma += 2; });
await feedWait((f) => f.some((x) => /Dharma/.test(x)));
await E(() => { window.__preview.game._game.progress.dharma += 2; });
const feed = await feedWait((f) => f.some((x) => /^\+4 Dharma$/.test(x)));
report.feed = { respect: feedR, dharma: feed, shown: await feedShown() };
check('feed: nothing of it on the screen in the first mission', report.feed.shown.length === 0, report.feed.shown);
check('feed: "Respect −2: Armoury master", no id', feedR.some((x) => /^Respect −2: Armoury master$/.test(x)) && !feedR.some((x) => ID.test(x)) && !feed.some((x) => ID.test(x)), feedR);
check('feed: two Dharma changes add up on one line (+4 Dharma)', feed.filter((x) => /Dharma/.test(x)).length === 1 && feed.some((x) => /^\+4 Dharma$/.test(x)), feed);
await collect('feed');
await shot('05_feed.png', 'the first mission goes on: no feed over it');

// every text seen in English: no Hindi, no id, within the limits
const all = [...seen.values()];
report.seen.en = all;
const hindi = all.filter((x) => DEVA.test(x.t));
check('nothing in Hindi was shown before Hindi was chosen', hindi.length === 0, hindi.slice(0, 8));
const ids = all.filter((x) => ID.test(x.t));
check('no id-like text on screen (npc_ / item_ / loc_)', ids.length === 0, ids.slice(0, 8));
const over = [];
for (const x of all) for (const [re, max, kind] of rules) if (re.test(x.cls) && words(x.t) > max) over.push(`${kind} (${words(x.t)}): ${x.t}`);
check('visible lines within the limits (objective 8, subtitle 13, hint 6, toast 5, button 3 words)', over.length === 0, over.slice(0, 10));
report.longest = all.map((x) => ({ n: words(x.t), t: x.t, cls: x.cls.slice(0, 40), phase: x.phase })).sort((a, b) => b.n - a.n).slice(0, 15);
console.log('  longest visible lines:'); for (const l of report.longest.slice(0, 8)) console.log(`   ${l.n} w [${l.phase}] ${l.t.slice(0, 120)}`);
const kbd = await E(() => [...document.querySelectorAll('#game-ui kbd, #hero-ui kbd')].filter((k) => k.getBoundingClientRect().width > 0).map((k) => k.textContent));
check('a phone shows no keyboard letters in the HUD', kbd.length === 0, kbd);

// ---------------------------------------------------------------- 3. Hindi, chosen in Settings
await page.tap('.ui-pausebtn'); await page.waitForFunction(() => window.__preview.ui.mode() === 'pause');
await page.tap('[data-ui="settings"]'); await sleep(500);
await page.tap('[data-ui="set_language"] .arr[data-d="1"]'); await sleep(800);
const hi = await E(() => ({ ui: window.__preview.ui.lang(), hud: window.__preview.game.state().lang, stored: JSON.parse(localStorage.getItem('rathayuga.settings.v1') || '{}').language }));
check('Hindi after picking it in Settings (menus, HUD, kept on the device)', hi.ui === 'hi' && hi.hud === 'hi' && hi.stored === 'hi', hi);
await shot('06_settings_hindi.png', 'settings in Hindi');
await page.tap('[data-ui="back"]').catch(() => {}); await sleep(300);
await E(() => window.__preview.ui.mode() === 'pause' && document.querySelector('[data-ui="resume"]')?.click()); await sleep(1500);
const obj = await E(() => document.querySelector('.g-objective .t')?.textContent || '');
check('the objective in Hindi', DEVA.test(obj) && words(obj) <= 8, obj);
  const carry = await E(() => document.querySelector('.g-carry')?.textContent || '');
  check('the carried card in Hindi', !carry || (DEVA.test(carry) && !/Carrying|Bows/.test(carry)), carry);
seen.clear(); await collect('hindi');
report.seen.hi = [...seen.values()];
const idsHi = report.seen.hi.filter((x) => ID.test(x.t));
check('no id-like text in Hindi either', idsHi.length === 0, idsHi.slice(0, 5));
await shot('07_hud_hindi.png', 'the HUD in Hindi');
// back to English for the next run on this machine (the setting is per device)
await E(() => localStorage.removeItem('rathayuga.settings.v1'));
check('no page errors', errors.length === 0, errors.slice(0, 5));

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
const pass = report.checks.filter((c) => c.ok).length;
console.log(`\n${pass} / ${report.checks.length} checks passed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
