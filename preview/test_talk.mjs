// Automatic check of the talk prompt (src/game/player/social.js, src/ui/talk_ui.js) on a desktop (keyboard, 1280 x 720)
// and on a phone held sideways (Pixel 7 landscape, touch):
//   - one control for talking (phone: the context button says Talk, no second prompt; desktop: one "Talk: name" prompt);
//   - at most four rows, chosen by who the person is (trader: Trade first; elder: Blessing; man at arms: Spar; a
//     watchman while wanted: Yield), the rest behind More… and Ask; no keys shown on the phone, digits on the desktop;
//   - the person turns to the hero, the camera eases round;
//   - every kind of choice works: Greet, Talk, Ask (Way, News), More (Give, Help), Blessing, Spar, Trade, Yield;
//   - Threaten is held 0.6 s: a tap (or a quick key) does nothing, a hold does it; one quiet feed line, no raw id;
//   - short answers (one line, at most 12 words).
//   cd preview && npm run build && node test_talk.mjs          (TALK_ONLY=desktop|phone for one of them)
// Pictures: preview/out/talk/*.png.  Exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('TALK_ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'talk');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false; let passes = 0;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function run(name, opts) {
  const touch = name === 'phone';
  const T0 = Date.now();
  const check = (what, ok, detail) => { if (ok) passes++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - T0) / 1000)} s] ${s}`);
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/?q=low`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const le = await E(() => window.__preview.errors.slice());
  check('page loaded', le.length === 0 && (await E(() => !!window.__preview.hero)), le);
  await E(() => window.__preview.ui.skipToPlay && window.__preview.ui.skipToPlay());
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const S = () => E(() => window.__preview.hero.state());
  const I = () => E(() => window.__preview.hero.talk.info());
  const until = async (what, fn, ms = 60000, why = null) => {
    // (at least 80 frames: a slow runner draws ten in two minutes, and the people of a place come a few in a frame)
    const end = Date.now() + ms;
    for (let n = 0; ; n++) { let s = null; try { s = await fn(); } catch { s = null; } if (s) return s; if (Date.now() > end && n >= 80) { check(what, false, why && await why()); return null; } await frames(1); }
  };
  const shot = async (file) => { await frames(2); await page.screenshot({ path: path.join(OUT, `${name}_${file}.png`) }); step('picture ' + file); };
  const key = async (k) => { await page.keyboard.press(k); await frames(2); };
  const cdp = touch ? await ctx.newCDPSession(page) : null;
  const rect = (sel) => E((s) => { const b = document.querySelector(s); if (!b || !b.offsetParent && getComputedStyle(b).position !== 'fixed') return null; const r = b.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; }, sel);
  const tapAt = async (p) => { await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await frames(2); };
  const holdAt = async (p, ms) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }); await frames(4); await sleep(ms); await frames(4); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(2); };
  const row = (o) => `#hero-ui .tk-row[data-hc="${o}"]`;
  // open the menu with the context control (phone: the Talk button; desktop: F)
  const open = async () => {
    if (await I()) return true;
    if (touch) { const b = await until('the context button', () => rect('#hero-ui .hc-btn[data-hc="context"].on')); if (b) await tapAt(b); } else await key('KeyF');
    const ok = await until('the talk menu opens', () => I());
    await sleep(450); await frames(1);          // a menu just opened ignores the same tap's click (controls.fresh)
    return !!ok;
  };
  // reach a choice: the keys (desktop) or the rows (phone) of More…, Ask, Back, then the row
  const pick = async (opt) => {
    const keys = await E((o) => window.__preview.hero.talk.keysFor(o), opt);
    if (!keys) { check(`${opt} reachable from the menu`, false, await I()); return false; }
    for (const k of keys) {
      if (!touch) { await key(k); continue; }
      const info = await I(); const o = info.list[Number(k.slice(5)) - 1];
      const p = await rect(row(o)); if (!p) { check(`row ${o} on the screen`, false); return false; } await tapAt(p); await sleep(450);
    }
    await frames(3); return true;
  };
  const talkTo = async (opt) => { await open(); return pick(opt); };

  // ---------------------------------------------------------------- 1. one control for talking
  step('one control');
  const who = await E(() => window.__preview.hero.goToWalker(1)); await frames(4);
  const one = await until('the hero by a person: the context is talk', async () => { const s = await S(); return s.context === 'talk' ? s : null; });
  const readCtl = () => E(() => { const b = document.querySelector('#hero-ui .hc-btn[data-hc="context"]'); const pr = document.querySelector('.g-prompt'); const dp = document.querySelector('#hero-ui .hc-prompt');
    const vis = (e) => !!e && getComputedStyle(e).display !== 'none' && e.offsetWidth > 0;
    return { btn: vis(b) ? b.textContent.trim() : null, prompt: vis(pr) ? pr.textContent.trim() : null, desk: vis(dp) ? dp.textContent.trim() : null }; });
  // (the prompt comes a frame or more after the context: seconds on a slow runner; one frame more shows a second control)
  await until('a control to talk is shown', async () => { const c = await readCtl(); return c.btn || c.prompt || c.desk ? c : null; });
  await frames(2); const ctl = await readCtl();
  if (touch) check('phone: one control to talk (the Talk button, no second prompt)', ctl.btn === 'Talk' && !ctl.prompt && !ctl.desk, ctl);
  else check('desktop: one prompt "E Talk: name", the same word as the button', !!one && ((ctl.prompt && /Talk: /.test(ctl.prompt)) ? 1 : 0) + ((ctl.desk && /Talk/.test(ctl.desk)) ? 1 : 0) === 1 && !/Greet|Namaskara|Interact/.test((ctl.prompt || '') + (ctl.desk || '')), ctl);

  // ---------------------------------------------------------------- 2. the menu: four rows at most, keys only on the desktop
  step('the menu with ' + who);
  const cam0 = await E(() => { const h = window.__preview.hero._h; return { cam: h.state.camYaw, yaw: h.state.yaw }; });
  await open();
  let info = await I();
  const dom = await E(() => ({ rows: document.querySelectorAll('#hero-ui .tk.on .tk-row').length, kbd: [...document.querySelectorAll('#hero-ui .tk kbd')].filter((k) => getComputedStyle(k).display !== 'none').length,
    anyKbd: [...document.querySelectorAll('#hero-ui kbd, #game-ui kbd, .g-prompt kbd')].filter((k) => k.offsetWidth > 0).length,
    labels: [...document.querySelectorAll('#hero-ui .tk-row span')].map((s) => s.textContent) }));
  check('at most four rows, chosen for the person', info && info.list.length <= 4 && dom.rows === info.list.length && dom.rows >= 3, { info, dom });
  check('one-word labels', dom.labels.every((l) => l.trim().split(/\s+/).length === 1), dom.labels);
  check('every old choice is still there (on a page or under Ask)', ['m_talk', 'm_greet', 'm_alms', 'm_help', 'm_intimidate'].every((o) => info.all.includes(o)) && info.all.includes('m_ask'), info.all);
  if (touch) check('phone: no key signs on the screen', dom.kbd === 0 && dom.anyKbd === 0, dom);
  else check('desktop: the rows carry their digits', dom.kbd === dom.rows, dom);
  await frames(12);
  const face = await E(() => { const h = window.__preview.hero._h; const a = h.social.menu && h.social.menu.a; if (!a) return null; const p = a.pos(); const want = Math.atan2(h.state.pos.x - p.x, h.state.pos.z - p.z); let d = want - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return { off: Math.abs(d), cam: h.state.camYaw, yaw: h.state.yaw }; });
  check('the person turns to the hero', face && face.off < 0.6, face);
  check('the camera eases round a little', face && Math.abs(Math.atan2(Math.sin(face.cam - cam0.cam), Math.cos(face.cam - cam0.cam))) > 0.05, { face, cam0 });
  await shot('menu');
  if (process.env.TALK_QUICK) { await key('Escape'); await ctx.close(); return; }

  // ---------------------------------------------------------------- 3. each kind of choice
  step('greet');
  let d0 = (await S()).dharma;
  await pick('m_greet'); let s = await S();
  check('Greet: folded hands, an answer, Dharma up', s.dharma > d0 && !!s.line && !s.menu, { d: [d0, s.dharma], line: s.line });
  const feed = await E(() => [...document.querySelectorAll('.g-feed .g-feedline')].map((e) => e.textContent));
  check('one quiet feed line, no raw id', feed.length <= 2 && !feed.some((t) => /npc_|_master|standing/.test(t)), feed);
  await shot('greet');
  step('ask the way');
  await talkTo('m_directions'); s = await S();
  check('Ask → Way: paces and a direction', /\d+ ?(paces|कदम)( |$)/.test(s.line || ''), s.line);
  step('ask for news');
  await talkTo('m_news'); s = await S();
  check('Ask → News: an answer', !!s.line && !s.menu, s.line);
  step('talk');
  await talkTo('m_talk'); s = await S();
  check('Talk: an answer', !!s.line, s.line);
  step('give');
  await E(() => window.__preview.hero.give('item_fruit_jujube', 2));
  d0 = (await S()).dharma; await talkTo('m_alms'); s = await S();
  check('More → Give: alms, Dharma up', s.dharma > d0, { d: [d0, s.dharma], line: s.line });
  step('help');
  await talkTo('m_help'); s = await S();
  check('More → Help: an answer', !!s.line && /m_help/.test(s.talkLog.join('|')), s.talkLog);
  const lines = await E(() => window.__preview.hero._h.social.log.filter((l) => l.startsWith('says: ')).map((l) => l.slice(6)));
  check('answers are one short line (12 words at most)', lines.length >= 4 && lines.every((l) => l.split(/\s+/).length <= 12), lines);

  // ---------------------------------------------------------------- 4. Threaten: a tap does nothing, a hold does it
  step('threaten: tap, then hold');
  await open();
  d0 = (await S()).dharma;
  const ks = await E(() => window.__preview.hero.talk.keysFor('m_intimidate'));
  for (const k of ks.slice(0, -1)) { if (touch) { const i2 = await I(); const p = await rect(row(i2.list[Number(k.slice(5)) - 1])); if (p) await tapAt(p); await sleep(450); } else await key(k); }
  await frames(2);
  check('Threaten is on the screen with a Hold sign', !!(await rect(row('m_intimidate'))) && (await E((sel) => document.querySelector(sel)?.textContent || '', row('m_intimidate'))).includes('Hold'));
  await shot('threaten_row');
  const pT = await rect(row('m_intimidate'));
  if (touch) { if (pT) await tapAt(pT); } else await key(ks[ks.length - 1]);
  await frames(6); s = await S(); info = await I();
  check('a tap on Threaten does nothing (no Dharma lost, the menu stays)', s.dharma === d0 && !!info && !info.hold && !/m_intimidate/.test(s.talkLog.join('|')), { d: [d0, s.dharma], info, log: s.talkLog });
  if (touch) { await sleep(450); const p = await rect(row('m_intimidate')); if (p) await holdAt(p, 900); }
  else { const k = ks[ks.length - 1]; await page.keyboard.down(k); await frames(4); await sleep(900); await frames(4); await page.keyboard.up(k); await frames(2); }
  s = await until('the hold is done', async () => { const x = await S(); return /m_intimidate/.test(x.talkLog.join('|')) ? x : null; }, 20000);
  check('held 0.6 s: Threaten is done (Dharma down, the person steps back)', s && s.dharma < d0 && !s.menu, s && { d: [d0, s.dharma], line: s.line });
  if (!touch) {
    // a quick T (the old shortcut) is not a threat either
    await E(() => window.__preview.hero.goToWalker(1)); await frames(3);
    await open(); const d1 = (await S()).dharma; await key('KeyT'); await frames(4); s = await S();
    check('desktop: a quick T does nothing', s.dharma === d1 && !!s.menu, { d: [d1, s.dharma] });
    await key('KeyF');
  }

  // ---------------------------------------------------------------- 5. who the person is: elder, man at arms, trader, watchman
  step('the people: an elder, a man at arms, a trader, a watchman');
  const meet = (spec) => E(async (sp) => {
    const P = window.__preview; const h = P.hero._h; const g = P.game._game;
    const id = g.spawnNpc({ npcId: sp.npcId, model: sp.model, entityId: sp.entity });
    const n = g.npcs.get(id); n.task = null;
    const f = { x: Math.sin(h.state.yaw), z: Math.cos(h.state.yaw) }; const hero = g.heroF0();
    n.pos.set(hero.x + f.x * 1.4, hero.y, hero.z + f.z * 1.4); n.obj.position.copy(n.pos);
    for (let k = 0; k < 400 && !n.loaded; k++) await new Promise((r) => setTimeout(r, 50));
    const a = h.actorFor('mission', n); h.social.openMenu(a);
    return { id, list: h.social.menu.list.slice(), all: h.social.menu.all.slice() };
  }, spec);
  const bye = (id) => E((x) => { const g = window.__preview.game._game; const h = window.__preview.hero._h; if (h.social.menu) h.social.close(); g.despawnNpc(x); }, id);
  await E(() => window.__preview.hero.goToWalker(3, 6)); await frames(3);
  const elder = await meet({ npcId: 'npc_o_armoury_master', model: 'master', entity: 'test_elder' });
  check('an elder: Greet and Blessing first', elder.list[0] === 'm_greet' && elder.list.includes('m_blessing') && elder.list.length <= 4, elder);
  const dh0 = await E(() => { const h = window.__preview.hero._h; h.bow.dhyana = 20; return h.bow.dhyana; });
  await sleep(450); await pick('m_blessing');
  const dh1 = await E(() => window.__preview.hero._h.bow.dhyana);
  check('Blessing: dhyana up', dh1 > dh0, { dh0, dh1 });
  await shot('elder');
  await bye(elder.id);
  const guard = await meet({ npcId: 'npc_o_dridha', model: 'guard', entity: 'test_guard' });
  check('a watchman (a man at arms): Spar on a later page', guard.all.includes('m_spar') && !guard.list.includes('m_spar') && guard.list.length <= 4, guard);
  await sleep(450); await pick('m_spar');
  s = await S();
  check('Spar: a practice bout starts', s.spars.length > 0, s.spars);
  await E(() => { const h = window.__preview.hero._h; for (const sp of h.melee.spars.values()) sp.over = true; h.melee.spars.clear(); });
  // a watchman while wanted: Yield first (heat.js's yield box)
  await bye(guard.id);
  const g2 = await meet({ npcId: 'npc_o_dridha', model: 'guard', entity: 'test_guard2' });
  const y2 = await E((id) => {
    const P = window.__preview; const h = P.hero._h; const g = P.game._game; const ht = g.heat; if (!ht) return { none: true };
    h.social.close();
    const can = ht.canYield, off = ht.offerYield; let offered = 0;
    ht.canYield = () => true; ht.offerYield = () => { offered++; return true; };
    const a = h.actorFor('mission', g.npcs.get(id)); h.social.openMenu(a); const list = h.social.menu.list.slice();
    h.social.choose('m_yield'); ht.canYield = can; ht.offerYield = off;
    return { list, offered, open: !!h.social.menu };
  }, g2.id);
  check('a watchman while wanted: Yield first; it opens the yield box (heat.js)', y2.none || (y2.list[0] === 'm_yield' && y2.offered === 1 && !y2.open), y2);
  await bye(g2.id);
  // a market keeper: Trade first, it opens the stall's panel (economy.js)
  const km = await E(() => { const P = window.__preview; return P.econ && P.econ.marketKm ? P.econ.marketKm() : null; });
  if (km) {
    // to the market lane: the stalls are built and their keepers come (economy.js), then to the horse trader
    await E((k) => { window.__preview.teleportKm(k.x + 0.02, k.y); window.__preview.face(270); }, km);
    await until('the stalls and their keepers', () => E(() => { const st = window.__preview.econ.state(); return st.built && st.keepers.every((k) => k.keeper && k.loaded); }), 120000, () => E(() => window.__preview.econ.state()));
    await E(() => window.__preview.econ.goTo('horse')); await frames(4);
    await until('the horse trader is at his stall', () => E(() => { const e = window.__preview.game._game.economy; return !!e.keeperUp(e.stalls.find((x) => x.id === 'horse')); }), 90000);
    await E(() => { const h = window.__preview.hero._h; const g = window.__preview.game._game; const s0 = g.economy.stalls.find((x) => x.id === 'horse'); const n = g.economy.keeperUp(s0); if (n) h.social.openMenu(h.actorFor('mission', n)); });
    info = await I();
    check('a market keeper: Trade first', info && info.list[0] === 'm_shop' && info.list.length <= 4, info);
    await sleep(450); await pick('m_shop');
    s = await S();
    const shop = await E(() => !!window.__preview.hero._h.shopOpen);
    check('Trade opens the stall', shop, s.talkLog);
    await shot('trade');
    await E(() => window.__preview.hero._h.back());
  }
  await frames(2);
  check('no page errors', errors.length === 0, errors.slice(0, 5));
  await ctx.close();
}

const only = process.env.TALK_ONLY;
if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } });
if (!only || only === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'] });
await browser.close(); server.close();
console.log(`${failed ? 'FAILED' : 'OK'}: ${passes} checks passed`);
process.exit(failed ? 1 : 0);
