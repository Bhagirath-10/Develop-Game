// Automatic check of money and the market (src/game/economy.js, src/ui/shop.js): the purse (earn, spend, the toast,
// MoneyChanged), the prices against game/items/items.json, the market lane's stalls and keepers, buying (money down,
// the thing in the satchel or the weapons), refused without the money, selling, haggling (won and lost), theft (a Crime,
// seen and unseen), weapons bought and sold, a save and its load keeping the purse and the things, and the panel on a
// phone held sideways (touch: the context button, a row tapped twice, the close button).
//   node preview/test_economy.mjs            (after: npm run build)
// Env: ECON_ONLY=desktop|phone.  Writes preview/out/economy/report.json and pictures; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('ECON_ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'economy');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const ITEMS = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'game', 'items', 'items.json'), 'utf8')).items;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function run(name, opts) {
  const R = { checks: [], errors: [], console: [], shots: [] };
  report.runs[name] = R;
  const touch = name === 'phone';
  let pass = 0;
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (ok) pass++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  await page.goto(`http://127.0.0.1:${port}/?q=${touch ? 'phone' : 'low'}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded, the purse and the market are there', loadErr.length === 0 && (await E(() => !!(window.__preview.econ && window.__preview.game && window.__preview.hero))), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const S = () => E(() => window.__preview.econ.state());
  const H = () => E(() => window.__preview.hero.state());
  const until = async (what, fn, ms = 120000) => {
    const end = Date.now() + ms * (process.env.CI ? 3 : 1);
    for (;;) { const s = await S(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, { near: s.near, shop: s.shop, log: s.log.slice(-6), keepers: s.keepers }); return s; } await frames(1); }
  };
  const shot = async (file, note) => { await frames(2); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); };
  const key = async (k) => { await page.keyboard.press(k); await frames(2); };
  const near2 = (a, b) => Math.abs(a - b) < 1e-6;
  const cdp = touch ? await ctx.newCDPSession(page) : null;
  const tapAt = async (p) => { await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await frames(2); };
  const centre = (sel) => E((s) => { const b = document.querySelector(s); if (!b) return null; const r = b.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } : null; }, sel);
  // every toast line shown (they go after a second or two, longer than a slow frame)
  await E(() => { window.__toasts = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && n.classList.contains('g-toastline')) window.__toasts.push(n.textContent); }).observe(document.body, { childList: true, subtree: true }); });
  const toasts = () => E(() => window.__toasts.slice());

  // ---------------------------------------------------------------- the market
  const km = await E(() => window.__preview.econ.marketKm());
  for (let k = 0; k < 60 && !(await S()).blip; k++) await sleep(500);      // (the sign is set by the market's own step, a moment after the page is up)
  check('the market lane has a place (loc_market_lane) and a map blip of kind shop', !!km && (await S()).blip?.kind === 'shop', { km, blip: (await S()).blip });
  await E((k) => { window.__preview.teleportKm(k.x + 0.02, k.y); window.__preview.face(270); }, km);
  let s = await until('the stalls are built and their four keepers come', (x) => x.built && x.keepers.every((k) => k.keeper && k.loaded));
  { const near = await E(() => { const S = window.__preview.game._game.root.children.filter((o) => /^stall_(food|healer|smith|horse)/.test(o.name)).map((o) => o.position); let m = 99; S.forEach((p, i) => { for (let j = 0; j < i; j++) m = Math.min(m, Math.hypot(p.x - S[j].x, p.z - S[j].z)); }); return [S.length, m]; }); check('no stall stands in another (the healer\'s stood in the smith\'s)', near[0] === 4 && near[1] > 3, near); }
  check('four stalls with keepers (built characters as stand-ins)', s.keepers.length === 4 && s.keepers.every((k) => k.loaded), s.keepers);
  await E(() => window.__preview.econ.goTo('food')); await frames(4);
  s = await until('at the food stall', (x) => x.near === 'food');
  await shot('stalls', 'the market lane: four stalls and their keepers');

  if (!touch) {
    // ---------------------------------------------------------------- the purse
    step('purse');
    const m0 = (await S()).money;
    await E(() => { window.__mc = []; window.__preview.econ._off = window.__preview.hero._h.game.bus.on('MoneyChanged', (e) => window.__mc.push(e)); });
    await E(() => window.__preview.econ.earn(2, 'test reward'));
    await E(() => window.__preview.econ.earn(0.02, 'test alms'));
    const mc = await E(() => window.__mc.slice());
    const tl = await toasts();
    s = await S();
    check('earn: the money goes up, MoneyChanged { amount, reason, total }', near2(s.money, m0 + 2.02) && mc.length === 2 && mc[0].amount === 2 && mc[0].reason === 'test reward' && near2(mc[1].total, m0 + 2.02), { m0, money: s.money, mc });
    check('earn: a toast "+2 krishnala"', tl.some((t) => t.includes('+2 krishnala')) && tl.some((t) => t.includes('+2 nishka')), tl);
    check('can / spend refuse more than the purse holds', !(await E(() => window.__preview.econ.can(1000))) && !(await E(() => window.__preview.econ.spend(1000))) && near2((await S()).money, m0 + 2.02));
    // the prices are those of items.json
    const cat = await E(() => window.__preview.econ.catalogue());
    const bad = Object.entries(cat).filter(([id, c]) => { const it = ITEMS.find((x) => x.id === id); return !it || it.price_nishka !== c.p || (it.unit || 1) !== (c.unit || 1) || (it.chapter || 1) !== (c.ch || 1); }).map(([id]) => id);
    check('every price, unit and chapter of the stalls is that of game/items/items.json', bad.length === 0, bad);

    // ---------------------------------------------------------------- buy
    step('buy');
    s = await S();
    check('the prompt at a stall: Trade, hold to steal ("Seen" while the keeper looks)', /Trade/.test(s.prompt || '') && /steal|Seen/.test(s.prompt || ''), s.prompt);
    await key('KeyF');
    s = await until('F at the stall opens its panel', (x) => x.shopOpen && x.shop === 'food', 30000);
    if (!s.shopOpen) { console.log('  hero', JSON.stringify(await H()).slice(0, 600)); await E(() => window.__preview.econ.open('food')); s = await S(); }
    check('the panel shows the stall\'s goods with prices', s.rows && s.rows.length >= 5 && s.rows[0].id === 'item_meal_odana' && /krishnala/.test(s.rows[0].price), s.rows);
    await shot('shop', 'the food stall\'s panel (desktop)');
    let before = (await H()).items.item_meal_odana || 0; let m1 = s.money;
    await key('Enter');
    s = await until('a meal bought', (x) => x.money < m1 - 1e-6);
    let after = (await H()).items.item_meal_odana || 0;
    check('buy: 5 krishnala off the purse, the meal in the satchel', near2(s.money, m1 - 0.05) && after === before + 1, { m1, money: s.money, before, after });
    // not enough money
    await E(() => window.__preview.econ.spend(window.__preview.econ.state().money, 'test empty'));
    await key('KeyS'); await key('KeyW');               // the rows move and back (the meal again)
    before = (await H()).items.item_meal_odana || 0;
    await key('Enter'); await frames(3);
    s = await S(); after = (await H()).items.item_meal_odana || 0;
    check('buy with an empty purse: refused, nothing taken or given', s.money === 0 && after === before && /Not enough gold|light/.test(s.line || ''), { money: s.money, before, after, line: s.line });

    // ---------------------------------------------------------------- sell
    step('sell');
    await key('KeyD');
    s = await S();
    const row = s.rows && s.rows.find((r) => r.id === 'item_meal_odana');
    check('the Sell tab lists what the hero carries that the keeper buys', s.tab === 'sell' && !!row, s.rows);
    const idx = s.rows.findIndex((r) => r.id === 'item_meal_odana');
    before = (await H()).items.item_meal_odana || 0;
    for (let i = 0; i < idx; i++) await key('KeyS');
    await key('Enter');
    s = await until('a meal sold', (x) => x.money > 0);
    after = (await H()).items.item_meal_odana || 0;
    check('sell: the meal for less than its price (3 of 5 krishnala), out of the satchel', near2(s.money, 0.03) && after === before - 1, { money: s.money, before, after });
    await shot('sell', 'the Sell tab');
    await key('Escape');
    s = await until('Esc closes the panel', (x) => !x.shopOpen);

    // ---------------------------------------------------------------- haggle and weapons at the smith
    step('haggle');
    await E(() => { window.__preview.econ.earn(40, 'test'); window.__preview.econ.setRand(0); window.__preview.econ.goTo('smith'); }); await frames(3);
    await until('at the smith', (x) => x.near === 'smith');
    await key('KeyF'); s = await until('the smith\'s panel', (x) => x.shop === 'smith');
    const spearP = await E(() => window.__preview.econ.priceK('item_spear', 'smith'));
    await key('KeyH'); s = await S();
    const spearH = await E(() => window.__preview.econ.priceK('item_spear', 'smith'));
    check('haggle won: the prices of the day 10 % down', s.keepers.find((k) => k.id === 'smith').deal === 0.9 && spearH === Math.round(spearP * 0.9), { spearP, spearH, line: s.line });
    await key('KeyH'); s = await S();
    check('haggle a second time the same day: his last word', /last word/.test(s.line || ''), s.line);
    // sell the spear, buy it back; the iron sword from chapter 3
    let m = s.money;
    check('the spear is the hero\'s (on the horse) before', s.kit.long.includes('item_spear') && s.horseCarries.includes('spear'), s.horseCarries);
    await key('KeyD'); s = await S();
    const sp = s.rows.findIndex((r) => r.id === 'item_spear');
    for (let i = 0; i < sp; i++) await key('KeyS');
    await key('Enter'); s = await until('the spear sold', (x) => !x.kit.long.includes('item_spear'));
    check('sell a weapon: used gear at half price, gone from the horse', near2(s.money, m + 7.5) && !s.horseCarries.includes('spear') && JSON.parse(s.flag).long.indexOf('item_spear') < 0, { money: s.money, horse: s.horseCarries });
    await key('KeyA'); s = await S();
    const bi = s.rows.findIndex((r) => r.id === 'item_spear'); m = s.money;
    for (let i = 0; i < bi; i++) await key('KeyS');
    await key('Enter'); s = await until('the spear bought back', (x) => x.kit.long.includes('item_spear'));
    check('buy a weapon: haggled price off, tied to the horse', near2(s.money, m - spearH / 100) && s.horseCarries.includes('spear'), { money: s.money, m, horse: s.horseCarries });
    const iron0 = (await S()).rows.find((r) => r.id === 'item_sword_iron');
    check('the iron sword is shut until chapter 3', iron0 && iron0.off, iron0);
    await E(() => { window.__preview.econ.setChapter(3); window.__preview.econ.buy('item_sword_iron'); }); s = await S();
    check('iron sword bought: the sword strikes harder (28 / 44)', s.kit.swords.includes('item_sword_iron') && s.swordDmg[0] === 28 && s.swordDmg[1] === 44, { swords: s.kit.swords, dmg: s.swordDmg });
    const a0 = s.arrows; await E(() => window.__preview.econ.buy('item_arrow_reed')); s = await S();
    check('reed arrows: 20 more in the quiver', s.arrows === a0 + 20, { a0, arrows: s.arrows });
    await shot('smith', 'the smith: weapons and arrows, a haggled price');
    await key('KeyF'); await until('F closes the panel', (x) => !x.shopOpen);
    // haggle lost at the healer
    await E(() => { window.__preview.econ.setRand(0.99); window.__preview.econ.goTo('healer'); }); await frames(3);
    await until('at the healer', (x) => x.near === 'healer');
    await key('KeyF'); await until('the healer\'s panel', (x) => x.shop === 'healer');
    await key('KeyH'); s = await S();
    check('haggle lost: dearer today (+5 %), the keeper is cross', s.keepers.find((k) => k.id === 'healer').deal === 1.05 && s.line && s.line.length > 0, { line: s.line });
    await key('Escape'); await until('closed', (x) => !x.shopOpen);
    await E(() => window.__preview.econ.setRand(null));

    // ---------------------------------------------------------------- theft
    step('theft');
    await E(() => { window.__preview.econ.goTo('food'); window.__preview.econ.look('food', true); }); await frames(4);
    await until('the food seller looks away', (x) => x.near === 'food' && !x.keepers.find((k) => k.id === 'food').sees);
    let c0 = (await S()).crimes.length; const d0 = (await S()).dharma; const it0 = (await H()).items;
    await page.keyboard.down('KeyF');
    s = await until('held F steals', (x) => x.crimes.length > c0, 60000);
    await page.keyboard.up('KeyF'); await frames(3);
    const it1 = (await H()).items; s = await S();
    const got = Object.keys(it1).find((k) => (it1[k] || 0) > (it0[k] || 0));
    const cr = s.crimes[s.crimes.length - 1];
    check('theft unseen: a Crime { kind: theft }, not witnessed by the keeper, the thing in the satchel, Dharma -5', cr && cr.kind === 'theft' && cr.witnessed === undefined && !!got && s.dharma === d0 - 5 && !s.shopOpen, { cr, got, dharma: s.dharma, d0 });
    await E(() => window.__preview.econ.look('food', false)); await frames(4);
    await until('the food seller watches', (x) => x.keepers.find((k) => k.id === 'food').sees);
    c0 = (await S()).crimes.length;
    await page.keyboard.down('KeyF');
    s = await until('held F steals again', (x) => x.crimes.length > c0, 60000);
    await page.keyboard.up('KeyF'); await frames(3);
    s = await S(); const cr2 = s.crimes[s.crimes.length - 1];
    const bub = s.log.filter((l) => /^food says:/.test(l));      // his speech bubble (gone again after a few slow frames)
    check('theft seen: witnessed, the keeper shouts "Thief!" and will not trade today', cr2.witnessed === true && s.keepers.find((k) => k.id === 'food').banned && bub.some((b) => /[Tt]hief/.test(b)), { cr2, bub });
    await shot('thief', 'caught stealing: the keeper shouts');
    await key('KeyF'); await frames(3); s = await S();
    check('the banned keeper\'s panel stays shut', !s.shopOpen, s.log.slice(-3));
    // the talk menu of a keeper has Trade first (E)
    await E(() => window.__preview.econ.goTo('horse')); await frames(3);
    await until('at the horse trader', (x) => x.near === 'horse');
    await key('KeyE'); const menu = (await H()).menu;
    check('E: the talk menu of a keeper offers Trade first', menu && menu[0] === 'm_shop', menu);
    await key('Digit1'); s = await until('Trade from the talk menu opens the panel', (x) => x.shop === 'horse');
    await key('Escape'); await until('closed', (x) => !x.shopOpen);
    // the alms go through the purse
    await E(() => { window.__mc = []; });
    const al = await E(() => { const h = window.__preview.hero._h; const a = h.social.nearest(); if (!a) return null; h.social.openMenu(a); h.social.choose('m_alms'); return window.__mc.slice(); });
    check('alms are paid from the purse (MoneyChanged, reason alms)', al && al.some((e) => e.reason === 'alms' && near2(e.amount, -0.02)), al);

    // ---------------------------------------------------------------- save and load
    step('save and load');
    await E(() => window.__preview.econ.earn(1.37, 'test'));
    const saved = { money: (await S()).money, kit: (await S()).kit, items: (await H()).items };
    await E(() => window.__preview.ui.saveTo('manual_16'));
    await page.waitForFunction(() => { const l = window.__preview.ui.lastSave(); return l && l.slot === 'manual_16'; }, null, { timeout: 60000 }).catch(() => {});
    const ls = await E(() => window.__preview.ui.lastSave());
    check('saved', ls && ls.ok !== false, ls);
    // change everything, then load
    await E(() => { const e = window.__preview.econ; e.spend(e.state().money, 'test'); e.goTo('smith'); e.open('smith'); e.sell('item_sword_iron'); e.close(); window.__preview.hero.give('item_honey', 1); });
    await frames(3);
    const changed = await S();
    check('(the purse and the weapons were changed after the save)', changed.money !== saved.money || JSON.stringify(changed.kit) !== JSON.stringify(saved.kit), { money: changed.money, kit: changed.kit });
    await E(() => window.__preview.ui.loadSlot('manual_16'));
    await page.waitForFunction(() => { const l = window.__preview.ui.lastLoad(); return l && l.slot === 'manual_16' && window.__preview.ui.mode() === 'play'; }, null, { timeout: 240000 }).catch(() => {});
    await frames(6);
    s = await until('the kit put back after the load', (x) => x.kit && JSON.stringify(x.kit) === JSON.stringify(saved.kit), 60000);
    const items2 = (await H()).items;
    check('load: the purse as saved', near2(s.money, saved.money), { saved: saved.money, now: s.money });
    check('load: the weapons as saved (iron sword, spear, arrows) and on the hero', JSON.stringify(s.kit) === JSON.stringify(saved.kit) && s.swordDmg[0] === 28 && s.arrows === saved.kit.arrows, { saved: saved.kit, now: s.kit, dmg: s.swordDmg });
    check('load: the satchel as saved', JSON.stringify(items2) === JSON.stringify(saved.items), { saved: saved.items, now: items2 });
  } else {
    // ---------------------------------------------------------------- the phone: the panel by touch
    step('phone panel');
    await E(() => window.__preview.econ.earn(3, 'test'));
    const cb = await centre('#hero-ui .hc-btn.on[data-hc="context"]');
    const word = await E(() => { const b = document.querySelector('#hero-ui .hc-btn[data-hc="context"]'); return b ? b.textContent : null; });
    check('phone: the context button says Trade at a stall', !!cb && /Trade/.test(word || ''), word);
    if (cb) await tapAt(cb);
    s = await until('phone: the context button opens the panel', (x) => x.shopOpen);
    await frames(4); await sleep(500);
    const box = await E(() => { const b = document.querySelector('#hero-ui .hc-shop'); const r = b.getBoundingClientRect(); const rows = [...b.querySelectorAll('.sh-row')].map((e) => Math.round(e.getBoundingClientRect().height)); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, rows, vw: innerWidth, vh: innerHeight }; });
    check('phone: the panel fits the screen and its rows are big (>= 44 px)', box.top >= 0 && box.bottom <= box.vh + 1 && box.left >= 0 && box.right <= box.vw + 1 && box.rows.length > 0 && box.rows.every((h) => h >= 44), box);
    const hidden = await E(() => [...document.querySelectorAll('#hero-ui .hc-btn.on')].map((b) => b.dataset.hc));
    check('phone: the action buttons step aside while the panel is open', !hidden.includes('attack') && !hidden.includes('context'), hidden);
    await shot('shop', 'the food stall\'s panel on a phone held sideways');
    const m0 = (await S()).money; const before = (await H()).items.item_apupa || 0;
    const r1 = await centre('#hero-ui .hc-shop [data-hc="row_item_apupa"]');
    await tapAt(r1); await frames(2);
    s = await S();
    check('phone: a first tap only chooses the row', s.sel === 1 && near2(s.money, m0), { sel: s.sel, money: s.money });
    await tapAt(await centre('#hero-ui .hc-shop [data-hc="row_item_apupa"]'));
    s = await until('phone: a second tap buys', (x) => x.money < m0 - 1e-6);
    check('phone: bought by touch (3 krishnala, a cake in the satchel)', near2(s.money, m0 - 0.03) && (await H()).items.item_apupa === before + 1, { money: s.money });
    await tapAt(await centre('#hero-ui .hc-shop [data-hc="shop_sell"]'));
    s = await S(); check('phone: the Sell tab by touch', s.tab === 'sell', s.tab);
    await shot('sell', 'the Sell tab on a phone');
    await tapAt(await centre('#hero-ui .hc-shop [data-hc="shop_close"]'));
    s = await until('phone: the close button shuts the panel', (x) => !x.shopOpen);
    const back = await E(() => [...document.querySelectorAll('#hero-ui .hc-btn.on')].map((b) => b.dataset.hc));
    check('phone: the buttons come back', back.includes('context'), back);
  }

  check('no page errors', R.errors.length === 0, R.errors);
  R.pass = pass;
  await ctx.close();
}

try {
  const only = process.env.ECON_ONLY;
  if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } });
  if (!only || only === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'] });
} catch (e) { failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e); }
report.passed = !failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
const total = Object.values(report.runs).reduce((a, r) => a + r.checks.filter((c) => c.ok).length, 0);
console.log(failed ? `ECONOMY: FAILED (${total} passed)` : `ECONOMY: ALL ${total} PASSED`);
process.exit(failed ? 1 : 0);
