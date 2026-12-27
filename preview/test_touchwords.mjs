// No word of a keyboard or a mouse on a phone.  Every screen and card a phone player can meet is opened in phone mode, in
// English and Hindi, and every text on the screen is read: "Enter: next", "Wheel: zoom", "Click:", "Press Y", a key cap.
// The Back or a volume key of the phone comes first (a key made the page think of a keyboard: the endings and the map then
// said Enter and Wheel).  Also: no label that ends with ":" (a name that was not there), and on the map no name over another.
//   cd preview && npm run build && node test_touchwords.mjs       (SITE_DIR=<folder> for another built page)
// The page is drawn on demand (few frames).  Writes preview/out/touchwords/report.json and pictures; exits 1 on a failed check.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { awake, RETRY } from './awake.mjs';
const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'touchwords'); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const report = { checks: [], seen: {} };
const check = (what, ok, detail) => { report.checks.push({ what, ok: !!ok, detail }); if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`); };
const server = await serve(0);
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ ...playwright.devices['Pixel 7 landscape'] })).newPage(); page.setDefaultTimeout(240000);
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
// Every text shown (visible, on the screen), read whenever the page's elements change, under the name of the place open now
await page.addInitScript(() => {
  const KEYS = [/\b(Enter|Esc|Escape|Space|Spacebar|Click|Wheel|Backspace|Shift|Ctrl|Tab)\s*:/, /\b(Esc|Ctrl|WASD|Backspace|Spacebar|Right click|Left click|Right mouse|mouse)\b/i, /\b(Click|Space|Enter|Shift) (to|and|again)\b/, /press any key/i,
    /\b[Pp]ress [A-Z0-9]\b(?!\w)/, /\b[Hh]old [A-Z]\b(?!\w)/, /\[[A-Z]\]/, /[↑↓←→]\s*:/, /माउस|क्लिक/, /(^|[·:,]\s*)(Enter|Space|Esc|Shift|Tab)(\s*[·:,]|$)/];
  const W = window.__words = { at: 'loading', bad: {}, colon: {}, seen: {} };
  const shown = (e) => { const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none') return false; const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight * 4) return false; for (let p = e; p; p = p.parentElement) { const c = getComputedStyle(p); if (c.opacity === '0' || c.display === 'none') return false; } return true; };
  W.look = () => {
    if (!document.body) return;
    const done = new Set();
    const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = it.nextNode(); n; n = it.nextNode()) {
      const p = n.parentElement; if (!p || !n.data.trim() || /^(SCRIPT|STYLE)$/.test(p.tagName) || done.has(p)) continue; done.add(p); if (!shown(p)) continue;
      const t = p.innerText.replace(/\s+/g, ' ').trim(); if (!t) continue;
      W.seen[W.at] = (W.seen[W.at] || 0) + 1;
      if (KEYS.some((r) => r.test(t)) || (p.tagName === 'KBD' && !p.classList.contains('pg'))) (W.bad[W.at] = W.bad[W.at] || new Set()).add(`${t.slice(0, 80)} <${p.tagName.toLowerCase()}.${p.className}>`);
      if (/[^\s:]\s*:$/.test(t) && /g-prompt|hc-prompt|hc-btn|g-toast|g-feed/.test(p.className + ' ' + (p.closest('.g-prompt, .hc-prompt, .hc-btn, .g-toastline') ? 'g-prompt' : ''))) (W.colon[W.at] = W.colon[W.at] || new Set()).add(t.slice(0, 80));
    }
  };
  let due = 0; const later = () => { if (!due) due = setTimeout(() => { due = 0; W.look(); }, 30); };
  addEventListener('DOMContentLoaded', () => new MutationObserver(later).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style'] }));
  W.take = () => { W.look(); const f = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [...v]])); const r = { bad: f(W.bad), colon: f(W.colon), seen: { ...W.seen } }; W.bad = {}; W.colon = {}; W.seen = {}; return r; };
});
const E = (fn, a) => page.evaluate(fn, a), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const at = (name) => E((n) => { window.__words.look(); window.__words.at = n; }, name);
const draw = async (n = 2) => { const f0 = await E((k) => { window.__preview.draw?.(k); return window.__preview.frames; }, n); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + n); };
const look = async (name, pic) => { await sleep(350); for (let k = 0; k < 20 && !(await E(() => { const W = window.__words; W.look(); return W.seen[W.at]; })); k++) await sleep(250);      // (a panel fades in)
   if (pic) await page.screenshot({ path: path.join(OUT, `${name.replace(/\W+/g, '_')}.png`) }).catch(() => {}); };
const phoneKey = () => page.keyboard.press('AudioVolumeUp');      // the phone's own key
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/?title=1&q=phone&draw=demand`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && window.__preview.ui && ['title', 'menu'].includes(window.__preview.ui.mode()) && (window.__preview.ready || window.__preview.errors.length));
  await phoneKey(); await at('title'); await look('title', true);
  for (const lang of ['en', 'hi']) {
    const L = (s) => `${lang} ${s}`;
    await E((l) => { const u = window.__preview.hero._h.c.ui; if (u.lang !== l) u.setSetting ? u.setSetting('language', l) : 0; }, lang);
    const now = await E((l) => { const u = window.__preview.hero._h.c.ui; if (u.lang !== l) { u.lang = l; window.__preview.game._game.hud.setLang(l); } return u.lang; }, lang);
    check(`${lang}: the language is set`, now === lang);
    // ---- the menus from the title and from the pause
    for (const [mode, ids] of [['menu', ['main', 'chapters', 'settings', 'credits', 'load', 'controls']], ['pause', ['pause', 'map', 'journal', 'path', 'journey', 'settings', 'save', 'load', 'controls']]]) {
      if (mode === 'pause') { await E(() => window.__preview.ui.skipToPlay()); await draw(3); await phoneKey(); await at(L('play')); await look(L('play'), lang === 'en'); await E(() => window.__preview.hero._h.c.ui.pause()); await sleep(300); }
      else await E(() => window.__preview.hero._h.c.ui.toMenu());
      for (const id of ids) {
        await at(L(`${mode}/${id}`)); await phoneKey();
        await E(([m, i]) => { const u = window.__preview.hero._h.c.ui; u.stack = i === m || i === 'main' ? [m === 'menu' ? 'main' : 'pause'] : [m === 'menu' ? 'main' : 'pause', i]; u.render(); }, [mode, id]);
        await sleep(200); await phoneKey(); await look(L(`${mode}/${id}`), id === 'map' || id === 'controls');
        if (id === 'map') {
          // (the names on the map: the story's first, none over another, at three sizes)
          for (const s of [700, 1600, 5000]) {
            const m = await E((k) => { const M = window.__preview.hero._h.c.ui.map; M.view.s = k; const p = M.o.player(); if (p) { M.view.x = p.x; M.view.y = p.y; } M.draw(); const b = M.wordBoxes; let over = [];
              for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const [a, c] = [b[i].box, b[j].box]; if (a[0] < c[2] && a[2] > c[0] && a[1] < c[3] && a[3] > c[1]) over.push(`${b[i].text} / ${b[j].text}`); }
              return { shown: b.map((x) => x.text), left: M.wordsOut, over }; }, s);
            check(`${lang}: map at ${s} px a km: no name over another`, m.over.length === 0 && m.shown.length > 0, m); await look(L(`map ${s}`), lang === 'en');
          }
        }
      }
    }
    await E(() => window.__preview.ui.skipToPlay()); await draw(3);
    // ---- over the play view
    const H = (fn, a) => E(fn, a);
    await at(L('weapon wheel')); await H(() => window.__preview.hero._h.openWheel()); await draw(2); await look('w'); await H(() => window.__preview.hero._h.back?.());
    await at(L('satchel')); await H(() => window.__preview.hero._h.toggleSatchel(true)); await draw(2); await look('s'); await H(() => window.__preview.hero._h.toggleSatchel(false));
    for (const t of ['msgs', 'contacts', 'tasks']) { await at(L('patra ' + t)); await H((k) => window.__preview.hero._h.patra.show(true, k), t); await draw(2); await phoneKey(); await look('p'); }
    await H(() => window.__preview.hero._h.patra.show(false));
    await at(L('gestures')); await H(() => window.__preview.hero._h.acts.wheel.show(true, true)); await draw(2); await look('g'); await H(() => window.__preview.hero._h.acts.wheel.show(false));
    await at(L('talk')); const who = await H(() => { const w = window.__preview.hero.goToWalker(0); return w; }); await draw(3); await H(() => { const s = window.__preview.hero._h.social, a = s.nearest(); if (a) s.openMenu(a); return !!a; }); await draw(2); await look(L('talk'), lang === 'en'); await H(() => window.__preview.hero._h.social.close());
    // a person with no name of his own
    await at(L('nameless')); await H(() => { const g = window.__preview.game._game; window.__preview.hero.spawnFoe(1.2); for (const n of g.npcs.values()) if (n.localId === 'test_bandit') { n.task = null; n.hp = 100; } }); await draw(4); await look('n');
    check(`${lang}: a person with no name: the prompt has no ":" at its end`, await H(() => { const g = window.__preview.game._game; g.hud.prompt('E', g.hud.named(g.hud.t('talk'), '')); const a = g.hud.promptBox.textContent; g.hud.prompt('E', 'Talk: '); const b = g.hud.promptBox.textContent; g.hud.prompt(null); return !/[:：]\s*$/.test(a) && !/[:：]\s*$/.test(b); }));
    await H(() => { const g = window.__preview.game._game; for (const n of [...g.npcs.values()]) if (n.localId === 'test_bandit') g.despawnNpc(n.id); });
    await at(L('shop')); await H(() => { const e = window.__preview.game._game.economy, st = e.stalls[0]; e.keeperUp = () => ({ id: 'test_keeper', npcId: st.npc, pos: st.pos || { x: 0, y: 0, z: 0 } }); e.open = () => true; const h = window.__preview.hero._h, f = h.social.face, y = h.social.say; h.social.face = h.social.say = () => {}; try { e.openShop(st); } finally { h.social.face = f; h.social.say = y; } });
    check(`${lang}: the shop is open`, await H(() => !!window.__preview.game._game.economy.shop)); await draw(2); await phoneKey(); await look(L('shop'), lang === 'en'); await H(() => window.__preview.game._game.economy?.closeShop());
    // ---- a mission: its card, a scene, the word game, the archery line, a warning, the failed and the passed card
    await at(L('mission')); await H(async () => { const g = window.__preview.game._game, c = g.campaign; const d = await c.load('ch01_school_of_arms'); c.register(d); g.triggers.missions[d.id] = d; g.def = d; g.triggers.accept(d.id); });
    await draw(4); await phoneKey(); await draw(3); await look(L('scene'), lang === 'en');
    const ev = async (name, fn) => { await at(L(name)); const r = await H(fn).catch((e) => String(e).slice(0, 160)); await draw(2); await phoneKey(); await look(L(name), lang === 'en'); return r; };
    await H(() => { const g = window.__preview.game._game; g.runner.dialogue.stopAll(); g.endCine(true); });
    await ev('word game', () => { const g = window.__preview.game._game; g.sys.startMinigame({ minigame: 'recite', objectiveId: 'x', params: { words: ['one', 'two', 'three'] } }); });
    const games = [['forge', {}], ['forge', { pieces: 3 }], ['dice', {}], ['wrestling', {}], ['tracking', {}], ['wheel_fitting', {}], ['recite_message', { mode: 'conch_breath' }]];
    for (let k = 0; k < games.length; k++) {
      await at(L(`small game ${k} ${games[k][0]}`)); const up = await H(([m, p]) => { const g = window.__preview.game._game, y = g.sys; y.closeMinigame(); y.mgWait = []; y.mgWait.push({ minigame: m, objectiveId: 'x', params: p, at: null }); y.nextMinigame(true); return !!y.mg; }, games[k]);
      if (!up) check(`${lang}: the small game ${games[k][0]} opens`, false); await draw(2); await look(L(`small game ${k}`), lang === 'en');
      await H(() => { const b = [...document.querySelectorAll('.sg button, [class^="sg-"] button')].find((x) => /Begin|शुरू/.test(x.textContent)); if (b) b.click(); }); await draw(2); await phoneKey(); await look(L(`small game ${k} on`), lang === 'en');
    }
    await H(() => window.__preview.game._game.sys.closeMinigame());
    await ev('archery', () => { const g = window.__preview.game._game; g.runner.enterStage('practice'); });
    await ev('bow lesson', () => { const g = window.__preview.game._game; g.bowLesson.begin(); });
    await ev('failed card', () => { const g = window.__preview.game._game; g.runner.failMission('test', 'You lost the bows.', true); });
    await awake(page, RETRY); await H(() => { const b = document.querySelector('.g-screen button[data-action="retry"]'); if (b) b.click(); }); await draw(2);
    await ev('passed card', () => { const g = window.__preview.game._game; g.runner.pass ? g.runner.pass() : 0; });
    await H(() => { const b = document.querySelector('.g-screen button[data-action="continue"]'); if (b) b.click(); const g = window.__preview.game._game; if (g.runner.busy) g.runner.quit(); }); await draw(2);
    // ---- the four endings, card by card, and the credits
    for (const id of ['dharma', 'kuru', 'soldier', 'shadow']) {
      await at(L('ending ' + id)); await H((i) => { window.__preview.ui.holdEnding(true); window.__preview.ui.playEnding(i); }, id); await page.waitForFunction(() => window.__preview.ui.ending());
      for (let k = 0; k < 14; k++) { await phoneKey(); await look(L(`ending ${id}`), k === 0 && lang === 'en'); const e = await H(() => window.__preview.ui.ending()); if (!e || e.credits) break; await H(() => window.__preview.ui.endingNext()); await sleep(60); }
      const end = await H(() => window.__preview.ui.ending()); check(`${lang}: the ending ${id} was read to its credits`, end && end.credits, end);
      await H(() => { window.__preview.ui.holdEnding(false); window.__preview.ui.endingDone(false); }); await page.waitForFunction(() => !window.__preview.ui.ending() && window.__preview.ui.mode() === 'title'); await sleep(120);          // (faded out: the next one began while this one still went, and was closed with it)
      await E(() => window.__preview.ui.skipToPlay()); await draw(2);
    }
    const r = await E(() => window.__words.take()); report.seen[lang] = r.seen;
    check(`${lang}: every place had words to read`, ['weapon wheel', 'satchel', 'gestures', 'patra msgs', 'talk', 'shop', 'archery', 'failed card', 'passed card', 'pause/map', 'ending dharma'].every((k) => r.seen[L(k)] > 0) && Object.keys(r.seen).length >= 40, { places: Object.keys(r.seen).length, texts: Object.values(r.seen).reduce((a, b) => a + b, 0) });
    check(`${lang}: no key or mouse word on any of them`, Object.keys(r.bad).length === 0, r.bad);
    check(`${lang}: no label ends with ":" and no name behind it`, Object.keys(r.colon).length === 0, r.colon);
  }
  check('no page errors', errors.length === 0, errors.slice(0, 5));
} catch (e) { check('the test ran to its end', false, String(e && e.stack || e).slice(0, 500)); }
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(bad ? `test_touchwords: ${bad} FAILED` : `test_touchwords: all ${report.checks.length} passed`);
await browser.close(); server.close(); process.exit(bad ? 1 : 0);
