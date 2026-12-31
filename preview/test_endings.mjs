// The endings, remembered choices, consequences with their reason and rumour circles (doc 18 CE1, CE2, CE3, CU1;
// src/game/endings.js, src/game/memory.js, src/game/echoes.js, src/ui/radar.js, src/ui/map.js), in the browser:
//   1. the ending rule (ch18_the_caravan_from_dwaraka outcomes): the last words (ending.walk), the Dharma band and two
//      bonds (standing with the sons of Pandu and the Kuru court) over the side and the night pick each of the four
//      endings as designed; over a grid of plays every ending comes out and none is chosen more than 60 % of the time;
//   2. a rumour draws a rough 150-250 m circle (not a pin, never a route, no marker in the world), on the radar and the
//      pause map; the exact place turns solid only when the hero sees it;
//   3. the consequence where it bites, with the reason: a crime seen at the market makes the market dearer and the shop
//      says why ("+20% — they saw you at the market"), alms turn it round ("−10% — you gave alms at the river steps");
//      a greeting names the good deed; a wronged man's refusal names the place, with a feed line;
//   4. a remembered choice: in ch01_ekalavya "stay" leaves "Ekalavya will remember this.", and in ch08_the_nishada_king
//      Ekalavya pays it off by name ("You bound my hand with neem…");
//   5. the last stage of the last mission played four times (the real runner picks the outcome): dharma (by the road,
//      both bonds), kuru (the Kuru side, no bonds), soldier (home beats a high Dharma), shadow (the road with no friend);
//      Kripa names the night at the gate; each ending's cards carry its variants (the first card by the last walk, who
//      came to his door, what it cost, the last morning's bird and song) and "Because you…" names the walk and the bonds.
// Pictures: preview/out/endings/*.png.  Exits with 1 on a failed check or a page error.
//   cd preview && npm run build && node test_endings.mjs          (ENDINGS=dharma,kuru,... for some of the four)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'endings');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
let failed = false; let passes = 0;
const check = (name, ok, detail) => { if (ok) passes++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`); };
const step = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
page.setDefaultTimeout(240000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
try {
  await page.goto(`http://127.0.0.1:${port}/?q=low`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const le = await E(() => window.__preview.errors.slice());
  check('page loaded, the memory is there', le.length === 0 && (await E(() => !!(window.__preview.game && window.__preview.game.memory()))), le);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const M = () => E(() => window.__preview.game.memory().state());
  const X = () => E(() => window.__preview.game.echoes().state());
  const H = () => E(() => window.__preview.hero.state());
  const shot = async (file) => { await frames(2); await page.screenshot({ path: path.join(OUT, file + '.png') }); step('picture ' + file); };
  const key = async (k) => { await page.keyboard.press(k); await frames(2); };
  const waitFor = async (what, fn, ms = 90000) => {
    const end = Date.now() + ms;
    for (;;) { let v = null; try { v = await fn(); } catch { v = null; } if (v) return v; if (Date.now() > end) { check(what, false, 'timed out'); return null; } await frames(2); }
  };
  await E(() => { window.__preview.ui.skipToPlay(); window.__preview.game.echoes().autoCry(false); const st = window.__preview.state(); window.__home = { x: st.x_km, y: st.y_km }; });
  const home = async () => { await E(() => { const P = window.__preview; P.teleportKm(window.__home.x, window.__home.y); P.face(0); }); await frames(3); };
  // talk to walker i and pick an option (as test_echoes.mjs): the person's answer from the talk log
  const talk = async (i, opt) => {
    await E(() => window.__preview.ui.skipToPlay());
    const who = await E((n) => window.__preview.hero.goToWalker(n), i); await frames(3);
    await key('KeyF');
    for (let k = 0; k < 60 && !(await H()).menu; k++) await frames(1);
    const n0 = await E(() => window.__preview.hero._h.social.log.length);
    const keys = await E((o) => window.__preview.hero.talk.keysFor(o), opt);
    for (const k of keys || []) await key(k);
    await frames(3);
    const line = await E(([n, o]) => { const L = window.__preview.hero._h.social.log.slice(n); const i = L.findIndex((x) => x.startsWith(o + ' ')); if (i < 0) return null;
      const sayI = L.slice(i + 1).find((x) => x.startsWith('says: ')); return sayI ? sayI.slice(6) : null; }, [n0, opt]);
    const feed = await E(() => window.__preview.game._game.hud.lastConsequence || '');
    return { who, line, feed };
  };

  // ------------------------------------------------------------------ 1. the ending rule
  step('the ending rule');
  const rule = await E(() => {
    const g = window.__preview.game._game; const keep = { d: g.progress.dharma, st: { ...g.progress.standing } };
    const set = (c) => {
      g.flags.set('dharma.side', c.side); g.flags.set('ch17.night_choice', c.night); if (c.walk) g.flags.set('ending.walk', c.walk); else g.flags.delete('ending.walk');
      g.progress.dharma = c.d; g.progress.standing.pandava = c.pa || 0; g.progress.standing.kuru = c.ku || 0;
    };
    const one = (c) => { set(c); return g.echoes.endingFor(); };
    const cases = {
      dharma_school: { side: 'pandava', night: 'mercy', d: 45, walk: 'school', want: 'dharma' },
      dharma_bonds: { side: 'pandava', night: 'stood_by', d: 30, walk: 'road', pa: 60, ku: 70, want: 'dharma' },
      kuru_side: { side: 'kaurava', night: 'stood_by', d: 12, walk: 'school', want: 'kuru' },
      kuru_court: { side: 'pandava', night: 'stood_by', d: 10, walk: 'school', ku: 70, want: 'kuru' },
      soldier_home: { side: 'pandava', night: 'mercy', d: 45, walk: 'home', want: 'soldier' },
      soldier_plain: { side: 'pandava', night: 'stood_by', d: 8, walk: 'school', want: 'soldier' },
      soldier_road_friend: { side: 'pandava', night: 'stood_by', d: 5, walk: 'road', pa: 60, want: 'soldier' },
      shadow_road: { side: 'pandava', night: 'stood_by', d: 5, walk: 'road', want: 'shadow' },
      shadow_blood: { side: 'pandava', night: 'blood', d: 40, walk: 'school', want: 'shadow' },
      shadow_cruel: { side: 'kaurava', night: 'mercy', d: -40, walk: 'school', want: 'shadow' },
    };
    const got = {}; for (const [k, c] of Object.entries(cases)) got[k] = { got: one(c), want: c.want };
    // a grid of plays: every last walk, night, band, side and both bonds
    const count = { dharma: 0, kuru: 0, soldier: 0, shadow: 0 }; let n = 0;
    for (const walk of ['school', 'home', 'road']) for (const night of ['mercy', 'stood_by', 'blood']) for (const d of [-40, -10, 10, 40, 80])
      for (const side of ['pandava', 'kaurava']) for (const pa of [0, 60]) for (const ku of [0, 70]) { count[one({ walk, night, d, side, pa, ku })]++; n++; }
    g.progress.dharma = keep.d; g.progress.standing = keep.st; g.flags.delete('ending.walk'); g.flags.delete('ch17.night_choice'); g.flags.delete('dharma.side');
    return { got, share: Object.fromEntries(Object.entries(count).map(([k, v]) => [k, Math.round((v / n) * 100)])), n };
  });
  for (const [k, v] of Object.entries(rule.got)) check(`rule: ${k} -> ${v.want}`, v.got === v.want, v);
  check('over a grid of plays every ending comes out and none is chosen more than 60 % of the time (no obvious best)', Object.values(rule.share).every((p) => p >= 5 && p <= 60), rule.share);

  const QUICK = !!process.env.ENDINGS_ONLY;      // only the last stage of the last mission (a shorter run while working on it)
  let s = null, m = null;
  if (!QUICK) {
  // ------------------------------------------------------------------ 2. a rumour: a rough circle, not a pin
  step('a rumour circle');
  await home();
  const rum = await E(() => window.__preview.game.echoes().rumour());
  const B = () => E(() => { const g = window.__preview.game._game; const b = g.hud.blips.get('echo:rumour'); return b ? { kind: b.kind, area: b.area, seen: !!b.seen, note: b.note, pos: { ...b.pos }, marker: g.markers.has('echo:rumour') } : null; });
  let rb = await B();
  const R = rum && rum.at;
  const off = R && rb ? Math.hypot(rb.pos.x - R.x, rb.pos.y - R.y) * 1000 : null;
  check('a rumour marks a circle of 150-250 m (kind rumour), with its note', !!rb && rb.kind === 'rumour' && rb.area >= 150 && rb.area <= 250 && !rb.seen && !!rb.note, { rb, rum });
  check('the circle is rough: the place is inside it but not at its middle', off != null && off > 20 && off < rb.area, { off, area: rb && rb.area });
  check('no marker in the world for a rumour', rb && !rb.marker);
  // the GPS never routes to it
  await E((c) => window.__preview.teleportKm(c.x + 0.09, c.y - 0.05), rb.pos); await frames(6);
  const rad = await E(() => window.__preview.radar.state());
  check('the GPS does not go to a rumour', !rad.target || rad.target.kind !== 'rumour', rad.target);
  await shot('01_rumour_radar');
  await page.keyboard.press('KeyM');            // (the game's frames stop while the map is open)
  await page.waitForFunction(() => window.__preview.ui.screen() === 'map', null, { timeout: 30000 }).catch(() => {});
  await sleep(500);
  const leg = await E(() => !!document.querySelector('[data-ui="legend_rumour"]'));
  check('the pause map\'s legend has the rumour', leg);
  await E(() => document.querySelector('[data-ui="legend_rumour"]')?.click()); await sleep(800);
  await page.screenshot({ path: path.join(OUT, '02_rumour_map.png') }); step('picture 02_rumour_map');
  await page.keyboard.press('Escape'); await sleep(300); await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 30000 }).catch(() => E(() => window.__preview.ui.skipToPlay()));
  // found by looking: near the place and in sight, the ink turns solid
  await E(() => { window.__seen = []; window.__preview.game._game.bus.on('RumourSeen', (e) => window.__seen.push(e.id)); });
  await E((r) => window.__preview.teleportKm(r.x + 0.006, r.y), R);
  const seen = await waitFor('the rumour\'s place is seen', () => E(() => window.__seen.length > 0), 60000);
  rb = await B();
  check('seen within 40 m: the circle becomes a solid mark at the place itself', !!seen && (!rb || (rb.seen && rb.area === 0 && Math.hypot(rb.pos.x - R.x, rb.pos.y - R.y) < 0.002)), rb);
  if (rb) await shot('03_rumour_seen');

  // ------------------------------------------------------------------ 3. the consequence where it bites, with the reason
  step('prices and talk with a reason');
  const mk = await E(() => window.__preview.econ.marketKm());
  await E((k) => { window.__preview.teleportKm(k.x + 0.02, k.y); window.__preview.face(270); }, mk);
  await waitFor('the market is built', () => E(() => { const s = window.__preview.econ.state(); return s.built && s.keepers.every((k) => k.keeper && k.loaded); }), 120000);
  await E(() => window.__preview.econ.goTo('food')); await frames(4);
  // the real Crime path keeps the place of the deed (here an unseen theft: the town does not know, the price stays)
  const p0 = await E(() => window.__preview.econ.priceK('item_spear', 'smith'));
  await E(() => window.__preview.game.echoes().crime('theft', { witnessed: false }));
  s = await X(); m = await M();
  const th = s.deeds.filter((d) => d.k === 'theft').pop();
  check('a crime keeps where it was done (the market)', !!th && (await E(() => window.__preview.game._game.echoes.st.deeds.filter((d) => d.k === 'theft').pop().at)) === 'market', th);
  check('an unseen crime does not move the price', m.priceF === 1 && (await E(() => window.__preview.econ.priceK('item_spear', 'smith'))) === p0, m);
  // a crime the town saw at the market: dearer, and the shop says why
  await E(() => window.__preview.game.echoes().add('strike_person', { at: 'market', seen: true }));
  const p1 = await E(() => window.__preview.econ.priceK('item_spear', 'smith'));
  check('a crime seen at the market: prices up 20 %', Math.abs(p1 / p0 - 1.2) < 0.01, { p0, p1 });
  await E(() => window.__preview.econ.open('food')); await frames(4);
  let sh = await E(() => ({ why: document.querySelector('[data-hc="shop_why"]')?.textContent || '', bad: document.querySelector('[data-hc="shop_why"]')?.classList.contains('bad'), line: window.__preview.econ.state().line }));
  check('the shop says why: "+20% — they saw you at the market"', /\+20%/.test(sh.why) && /saw you at the market/.test(sh.why) && sh.bad, sh);
  check('the keeper says it too', /market/.test(sh.line || ''), sh.line);
  await shot('04_shop_dearer');
  await E(() => window.__preview.econ.close());
  // the way back: alms at the river steps turn it round
  await E(() => window.__preview.game.echoes().add('alms', { at: 'hastina_steps' }));
  const p2 = await E(() => window.__preview.econ.priceK('item_spear', 'smith'));
  await E(() => window.__preview.econ.open('food')); await frames(4);
  sh = await E(() => ({ why: document.querySelector('[data-hc="shop_why"]')?.textContent || '', bad: document.querySelector('[data-hc="shop_why"]')?.classList.contains('bad') }));
  check('alms after it: prices 10 % under, and the shop says why', Math.abs(p2 / p0 - 0.9) < 0.01 && /−10%/.test(sh.why) && /alms at the river steps/.test(sh.why) && !sh.bad, { p0, p2, sh });
  await shot('05_shop_kinder');
  await E(() => window.__preview.econ.close());
  // a greeting names the good deed
  await home();
  const gr = await talk(1, 'm_greet');
  check('a greeting names the good deed and its place', /river steps/.test(gr.line || ''), gr);
  await shot('06_greet_reason');
  // a wronged man: the refusal names the place, the feed says why
  await home();
  const victim = await E(() => { const P = window.__preview; P.hero.goToWalker(0); const h = P.hero._h; const a = h.social.nearest(3); if (!a) return null;
    P.game._game.echoes.mark(a, 'wronged', { at: 'market', why: 'strike_person' }); return { id: a.id, name: a.name() }; });
  await home();
  const rf = await talk(0, 'm_talk');
  rf.said = await E(() => { const r = window.__preview.game._game.echoes.lastRefusal; return r ? r.line : null; });     // (a long answer is said in short parts)
  check(`the man he struck (${victim && victim.name}) refuses and names the market; the feed says why`, /market/.test(rf.said || '') && /Refused/.test(rf.feed || '') && /struck/.test(rf.feed || ''), rf);
  await shot('07_refused_reason');

  }
  // ------------------------------------------------------------------ 4. a remembered choice, paid off by name
  step('remembered: Ekalavya');
  // start a story mission at a stage (the runner's own stage change, as test_screens.mjs), the campaign checkpoint before it
  const startAt = (id, stage, opts = {}) => E(async (a) => {
    const P = window.__preview, g = P.game._game, cam = g.campaign;
    if (g.runner.busy) g.runner.quit();
    g.hud.failScreen(null); g.passResult = null; g.passShown = false;
    cam.jumpToMission(a.id, a.opts);
    const def = await cam.load(a.id); if (!def) return { err: 'no mission file' };
    cam.register(def); g.triggers.missions[a.id] = def; g.def = def;
    P.ui.skipToPlay();
    const ok = g.triggers.accept(a.id);
    g.endCine(true); g.runner.dialogue.stopAll(); g.runner.enterStage(a.stage);
    return { ok, stage: g.runner.ctx && g.runner.ctx.stageId };
  }, { id, stage, opts });
  // one step of a scene: the planned answer to a choice, else skip the talk (the subtitles are skipped as a player can)
  const drive = (plan) => E((p) => {
    const g = window.__preview.game._game;
    if (g.choice) { const want = p[g.choice.conversation]; const id = want && g.choice.choiceIds.includes(want) ? want : g.choice.choiceIds[0]; const c = g.choice.conversation; g.choose(id); return `${c}:${id}`; }
    if (g.runner.dialogue.current) { g.bus.emit('SkipConversation', {}); return 'skip'; }
    return null;
  }, plan);
  let st = null;
  if (!QUICK) {
  st = await startAt('ch01_ekalavya', 'after_choice');
  check('ch01_ekalavya at its last choice', st.ok && st.stage === 'after_choice', st);
  await waitFor('Ekalavya asks: stay or go', () => E(() => { const g = window.__preview.game._game; if (g.runner.dialogue.current && !g.choice) g.runner.dialogue.nextLine(); return !!g.choice; }), 60000);
  await drive({ c_after: 'stay' }); await frames(3);
  m = await M();
  const feedNote = await E(() => [...document.querySelectorAll('.g-feedline.leaf')].map((x) => x.textContent));
  check('the choice leaves "Ekalavya will remember this." (a palm-leaf note)', m.lastNote && m.lastNote.text === 'Ekalavya will remember this.' && feedNote.some((t) => /Ekalavya will remember this/.test(t)) && !!m.promised.po_ekalavya_stay, { note: m.lastNote, feedNote, promised: m.promised });
  await shot('08_remember_note');
  await E(() => { const g = window.__preview.game._game; if (g.runner.busy) g.runner.quit(); g.hud.failScreen(null); });
  // chapter 8: Ekalavya again, by the hunters' fire
  st = await startAt('ch08_the_nishada_king', 'the_hunters');
  check('ch08_the_nishada_king at the hunters\' fire', st.ok && st.stage === 'the_hunters', st);
  await waitFor('Ekalavya is at the fire', () => E(() => window.__preview.game.teleport('ekalavya', 3)), 60000);
  const forest0 = await E(() => window.__preview.game._game.progress.standing.forest || 0);
  const paid = await waitFor('Ekalavya pays the memory off', async () => { const x = await M(); if (x.last && x.last.id === 'po_ekalavya_stay') return x; await drive({}); await sleep(400); return null; }, 120000);
  const sub = await E(() => { const s = window.__preview.game._game.hud.render.sub; return s ? { speaker: s.speaker, text: s.text } : null; });
  check('a later mission names the old choice: "You bound my hand with neem…" (Ekalavya)', !!paid && /neem/.test(paid.last.text) && paid.last.speaker === 'npc_ekalavya' && paid.last.from && paid.last.from.m === 'ch01_ekalavya' && !!paid.paid.po_ekalavya_stay, paid && paid.last);
  check('the line is shown with his name, a note "Ekalavya remembers", and his gift (forest standing)', (!sub || sub.speaker === 'npc_ekalavya' || /neem/.test(sub.text)) && paid && paid.log.some((t) => /Ekalavya remembers/.test(t)) &&
    (await E(() => window.__preview.game._game.progress.standing.forest || 0)) === forest0 + 2, { sub, log: paid && paid.log });
  await shot('09_payoff_by_name');
  await E(() => { const g = window.__preview.game._game; if (g.runner.busy) g.runner.quit(); g.hud.failScreen(null); });
  check('the memory is kept in the save (echoes json)', !!(await E(() => { const j = window.__preview.game.echoes().json(); return j.mem && j.mem.paid && j.mem.paid.po_ekalavya_stay; })));

  }
  // ------------------------------------------------------------------ 5. the last stage of the last mission, four times
  const RUNS = [
    { ending: 'dharma', side: 'pandava', dharma: 45, night: ['c_p_prisoner', 'protect', 'mercy'], walk: 'road', pa: 60, ku: 70, pay: 'po_kripa_night_mercy',
      variants: ['open:dharma_road', 'bond:both', /^morning:swan\//], because: [/walked out after them/, /sons of Pandu called you friend/, /Kuru court trusted you/] },
    { ending: 'kuru', side: 'kaurava', dharma: 12, night: ['c_k_gate', 'stand_by', 'stood_by'], walk: 'school', pa: 0, ku: 0, pay: 'po_kripa_night_stood_by',
      variants: ['bond:none', /^morning:crow\//], because: [/walked to the old school/] },
    { ending: 'soldier', side: 'pandava', dharma: 45, night: ['c_p_prisoner', 'protect', 'mercy'], walk: 'home', pa: 60, ku: 0, pay: 'po_kripa_night_mercy',
      variants: ['bond:pandava', /^morning:swan\//, 'cost:soldier'], because: [/walked home to the wheel/, /sons of Pandu called you friend/] },
    { ending: 'shadow', side: 'pandava', dharma: 5, night: ['c_p_prisoner', 'stand_by', 'stood_by'], walk: 'road', pa: 0, ku: 0, pay: 'po_kripa_night_stood_by',
      variants: ['bond:none', 'morning:crow/-', 'cost:shadow'], because: [/walked out after them/, /no one at court/] },
  ].filter((r) => !process.env.ENDINGS || process.env.ENDINGS.split(',').includes(r.ending));
  const keys = [];
  for (const run of RUNS) {
    step(`the ${run.ending} ending`);
    await E(() => { const g = window.__preview.game._game; for (const f of ['ending', 'game.complete', 'ch18.done', 'ch18_the_caravan_from_dwaraka.done', 'ending.walk']) g.flags.delete(f); g.echoes.st.mem = { promised: {}, paid: {} }; });
    // the night of chapter 17, as made before (the flag, and the choice someone remembers)
    const note = await E(async (r) => {
      const g = window.__preview.game._game, cam = g.campaign;
      g.flags.set('ch17.night_choice', r.night[2]);
      const d17 = await cam.load('ch17_deed_night_raid'); const conv = d17.dialogue.find((c) => c.id === r.night[0]); const choice = conv.choices.find((c) => c.id === r.night[1]);
      cam.choiceMade({ def: d17, conv, choice, before: { dharma: g.progress.dharma, standing: { ...g.progress.standing } }, big: true });
      return g.memory.lastNote;
    }, run);
    st = await startAt('ch18_the_caravan_from_dwaraka', 'the_departure', { side: run.side, dharma: run.dharma });
    // the Dharma and the two bonds the whole game left
    await E((r) => { const g = window.__preview.game._game; g.progress.dharma = r.dharma; g.progress.standing.pandava = r.pa; g.progress.standing.kuru = r.ku; }, run);
    check(`${run.ending}: at the last gate (the night remembered: "${note && note.text}")`, st.ok && st.stage === 'the_departure' && note && /Kripa will remember this/.test(note.text), { st, note });
    // (one ending with the scene before the last choice skipped before the memory looked, as on a slow phone: his line
    // came after the choice, and the choice ends the mission)
    if (run.ending === 'kuru') await E(() => { const m = window.__preview.game._game.memory, D = window.__preview.game._game.runner.dialogue; const t = m.tick.bind(m); m.tick = (dt) => { if (D.current === 'c_three' || (m.last && m.last.id === 'po_kripa_night_stood_by')) { delete m.tick; t(dt); } }; });
    // (that scene begins at the gate: from beside Kripa he may stand a step outside its ring)
    if (run.ending === 'kuru') await E(() => window.__preview.game.teleport('loc_hastinapura_west_gate', 2)), await frames(3);
    // Kripa at the gate names the night
    await waitFor(`${run.ending}: Kripa is at the gate`, () => E(() => window.__preview.game.teleport('kripa', 2, 11)), 60000);     // (spawned by the stage: may take a moment)
    // (the gate is near: the sons of Pandu leave at once; the scene is skipped as a player can, the line comes after it)
    const kp = await waitFor(`${run.ending}: Kripa names the night`, async () => {
      const x = await M(); if (x.last && x.last.id === run.pay) return x.last;
      await E(() => { const g = window.__preview.game._game; const c = g.runner.dialogue.current; if (c && !c.startsWith('payoff_') && !g.choice) g.bus.emit('SkipConversation', {}); });
      return null;
    }, 120000);
    check(`${run.ending}: Kripa at the gate names the night ("${kp && kp.text}")`, !!kp && kp.speaker === 'npc_kripa' && /That night at the camp gate/.test(kp.text), kp || { mem: await M().then((x) => ({ queue: x.queue, head: x.head, quietT: x.quietT, why: x.why })), talk: await E(() => window.__preview.game._game.runner.dialogue.current), stage: await E(() => window.__preview.game._game.runner.ctx?.stageId) });
    if (run.ending === 'dharma') await shot('10_kripa_remembers');
    // the gate, the sons of Pandu leave, the last words
    await E(() => window.__preview.game.teleport('loc_hastinapura_west_gate', 2));
    const ended = await waitFor(`${run.ending}: the mission passes`, async () => {
      const r = await E(() => { const g = window.__preview.game._game; return { res: g.runner.lastResult, state: g.runner.state, ending: !!window.__preview.ui.ending() }; });
      if (r.res && r.res.passed && r.res.missionId === 'ch18_the_caravan_from_dwaraka') return r;
      await drive({ c_three: run.walk }); await sleep(300); return null;
    }, 150000);
    if (!ended) console.log('      where it stands: ' + JSON.stringify(await E(() => { const g = window.__preview.game._game, R = g.runner, h = g.heroF0(); return { state: R.state, stage: R.ctx && R.ctx.stageId, talk: R.dialogue.current, choice: !!g.choice, cine: !!g.cine, last: R.lastResult, objectives: (g.objectives || []).map((o) => [o.id || o.def?.id, o.state]), hero: [+h.x.toFixed(1), +h.z.toFixed(1)], mode: window.__preview.ui.mode() }; }).catch((e) => String(e))));
    const outcome = ended && ended.res.outcome;
    check(`${run.ending}: the runner picks ending_${run.ending} (walk ${run.walk}, ${run.side}, night ${run.night[2]}, Dharma ${run.dharma}, bonds ${run.pa}/${run.ku})`, outcome === 'ending_' + run.ending, ended && ended.res);
    await E(() => window.__preview.ui.holdEnding(true));
    await waitFor(`${run.ending}: the ending sequence starts`, async () => { await drive({}); return E(() => window.__preview.ui.mode() === 'ending'); }, 120000);
    const cards = [];
    for (let k = 0; k < 12; k++) {
      const c = await E(() => { const e = window.__preview.ui.ending(); const el = document.querySelector('.en-card'); return e && !e.credits && el ? { step: e.step, variant: el.dataset.variant || null, who: el.querySelector('small')?.textContent, text: el.querySelector('p')?.textContent } : null; });
      if (!c) break;
      cards.push(c);
      if (run.ending === 'dharma' && c.variant === 'bond:both') await shot('11_card_bond');
      if (run.ending === 'kuru' && c.variant && c.variant.startsWith('cost:')) await shot('12_card_cost');
      if (run.ending === 'soldier' && c.variant && c.variant.startsWith('morning:')) await shot('13_card_morning');
      await E(() => window.__preview.ui.endingNext()); await sleep(150);
    }
    const vs = cards.map((c) => c.variant).filter(Boolean);
    const has = (v) => (v instanceof RegExp ? vs.some((x) => v.test(x)) : vs.includes(v));
    check(`${run.ending}: its cards carry the variants of this play (${run.variants.map(String).join(', ')})`, run.variants.every(has) && cards.length >= 5 && cards.length <= 8, { vs, n: cards.length });
    check(`${run.ending}: it costs something (a "What it cost" card)`, cards.some((c) => c.variant === 'cost:' + run.ending && c.who === 'What it cost' && c.text), cards.map((c) => c.who));
    keys.push(vs.join('|'));
    const cr = await E(() => ({ credits: !!(window.__preview.ui.ending() || {}).credits, because: [...document.querySelectorAll('.en-because li')].map((x) => x.textContent) }));
    check(`${run.ending}: "Because you…" names the last walk and the bonds`, cr.credits && run.because.every((re) => cr.because.some((x) => re.test(x))) && cr.because.length <= 7, cr.because);
    if (run.ending === 'shadow') { await E(() => { const r = document.querySelector('.en-because'); if (r) r.scrollIntoView({ block: 'center' }); }); await sleep(4000); await page.screenshot({ path: path.join(OUT, '14_because.png') }); }
    await E(() => window.__preview.ui.endingDone(true));
    await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 60000 }).catch(() => {});
  }
  if (RUNS.length >= 2) check('the variants differ between plays (at least two kinds of each ending\'s cards)', new Set(keys).size === keys.length, keys);

  const pe = errors.filter((e) => !/favicon/.test(e));
  check('no page errors', pe.length === 0, pe.slice(0, 6));
} catch (e) {
  failed = true; console.error('TEST CRASHED', e);
} finally {
  await browser.close(); server.close();
  console.log(failed ? `test_endings: FAILED (${passes} passed)` : `test_endings: all ${passes} checks passed`);
  process.exit(failed ? 1 : 0);
}
