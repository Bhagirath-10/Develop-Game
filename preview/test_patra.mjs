// Automatic check of the Patra (src/ui/patra.js): the palm-leaf letters, the doota's contacts and the tasks.
//   node preview/test_patra.mjs            (after: npm run build)
// Desktop (1280 x 720, keys): a story event (a mission passed) brings a letter (toast, unread badge), B opens the panel,
// Enter reads the letter (marked read, the way mark is set at its place), the contacts send for the horse (it comes) and
// ask the friend for advice, the tasks tab, Esc closes; a save and Continue keep which letters came and which were read.
// Phone (Pixel 7 landscape, touch): the leaf button of the top bar with its badge, the panel and a letter read by taps.
// Env: PATRA_ONLY=desktop|phone.  Pictures in preview/out/patra/; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('PATRA_ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'patra');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false; let passes = 0;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const only = process.env.PATRA_ONLY;

async function run(name, opts) {
  const touch = name === 'phone';
  const errors = [];
  const check = (what, ok, detail) => { if (ok) passes++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => errors.push(String(e)));
  const t0 = Date.now(); const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  await page.goto(`http://127.0.0.1:${port}/?q=low`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded with the hero and the Patra', loadErr.length === 0 && (await E(() => !!(window.__preview.hero && window.__preview.hero.patra))), loadErr);
  if (loadErr.length) { await ctx.close(); return; }
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const P = () => E(() => window.__preview.hero.patra.state());
  const until = async (what, fn, ms = 120000) => {
    const end = Date.now() + ms * (process.env.CI ? 3 : 1);
    for (;;) { const s = await P(); let ok = false; try { ok = await fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, s); return null; } await frames(1); }
  };
  const shot = async (file, note) => { await frames(2); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); step(`picture ${path.relative(HERE, f)}: ${note}`); };
  const key = async (k) => { await page.keyboard.press(k); await frames(2); };
  // a story event: the first mission passed (the runner's log, its flag and the MissionEnded the runner sends)
  const passMission = (id) => E((m) => { const g = window.__preview.game._game; g.runner.log.markPassed(m, {}); g.flags.set(m + '.done', true); g.bus.emit('MissionEnded', { missionId: m, passed: true }); }, id);

  await frames(4);
  const s0 = await P();
  check(`${s0.letters} letters are written (15-25), each in English and Hindi`, s0.letters >= 15 && s0.letters <= 25 && (await E(() => window.__preview.hero.patra.letters().every((l) => l.en > 40 && l.hi > 40))), s0.letters);
  // the shanku letter of the first minute may have come already: that is fine, it is read below with the rest
  await passMission('ch01_school_of_arms');
  step('story event: ch01_school_of_arms passed');
  const s1 = await until('the story event brings Drona\'s letter', (s) => s.got.some((x) => x.id === 'drona_range'));
  check('a runner\'s toast names the sender', !!(s1 && /Drona/.test(s1.toast || '')), s1 && s1.toast);
  check('the unread badge shows', !!(s1 && s1.unread >= 1 && Number(touch ? s1.badge.phone : s1.badge.chip) >= 1), s1 && s1.badge);
  // (the touch layout puts the leaf on the rail at its next update: a slow runner's frame comes seconds later)
  const badgeSeen = () => E((t) => { const b = document.querySelector(t ? '.pt-tbtn .pt-badge' : '.pt-chip .pt-badge'); if (!b) return false; const r = b.getBoundingClientRect(); return r.width > 0 && getComputedStyle(b).display !== 'none'; }, touch);
  let badgeVisible = await badgeSeen();
  for (const e1 = Date.now() + 30000 * (process.env.CI ? 3 : 1); !badgeVisible && Date.now() < e1;) { await frames(1); badgeVisible = await badgeSeen(); }
  check(touch ? 'the leaf button of the top bar carries the badge' : 'the leaf chip of the HUD carries the badge', badgeVisible);
  if (touch) {
    // (a leaf in the middle of the row pushed the whistle aside just as a finger came down on it: the letters opened)
    const row = await E(() => Object.fromEntries(['patra', 'satchel', 'quick', 'whistle', 'more'].map((n) => { const r = document.querySelector(`#hero-ui [data-hc="${n}"]`)?.getBoundingClientRect(); return [n, r && r.width ? Math.round(r.left) : null]; })));
    check('a coming letter moves no other button: its leaf is at the outer end of the row', row.patra != null && Object.entries(row).every(([n, x]) => n === 'patra' || x == null || x > row.patra), row);
  }
  await shot('badge', 'a letter came: the toast and the unread badge');

  if (!touch) {
    // ---- desktop: U opens, Enter reads, the way mark, the contacts, the tasks, Esc
    await key('u');
    let s = await P();
    check('U opens the Patra on its Messages tab', s.open && s.tab === 'msgs', { open: s.open, tab: s.tab });
    await shot('messages', 'the Patra: Messages, unread letters first');
    const unread0 = s.unread;
    await key('Enter');
    s = await P();
    const wp = await E(() => window.__preview.ui.waypoint());
    check('Enter reads the newest letter: Drona\'s, marked read', s.reading === 'drona_range' && s.got.find((x) => x.id === 'drona_range').read && s.unread === unread0 - 1, { reading: s.reading, unread: s.unread });
    check('reading it puts the way mark at the old range (loc_school_range)', s.lastMark === 'loc_school_range' && !!wp, { mark: s.lastMark, wp });
    await shot('letter', 'Drona\'s palm leaf, the way mark set');
    await key('Backspace');
    await key('e');
    s = await P();
    check('E goes to the Contacts tab', s.tab === 'contacts', s.tab);
    { const help = await page.evaluate(() => document.querySelector('.pt-help').textContent); check('the line below says what works here', /^U or Esc/.test(help), help); }
    await shot('contacts', 'Contacts: horse, charioteer, the friend\'s advice, a meeting');
    // ask the friend for advice (third row)
    await key('ArrowDown'); await key('ArrowDown'); await key('Enter');
    s = await P();
    check('the friend answers through the doota', !!s.reply && s.reply.length > 10, s.reply);
    await shot('advice', 'Kshema\'s answer');
    await key('e');
    s = await P();
    check('the Tasks tab', s.tab === 'tasks', s.tab);
    await shot('tasks', 'Tasks: the mission, the next story mission, side work, the way mark');
    // send for the horse (first row): the panel closes and the horse comes
    // (the first mission's pass lends the hero a horse that is brought to him, src/game/opening.js: it is put 60 m off,
    // so the Patra's call is what brings it)
    const horse0 = await E(() => { const m = window.__preview.hero._h.mount; if (m.horse) { m.horse.pos.x += 60; m.horse.state = 'waiting'; } return window.__preview.hero.state().mount.horse; });
    await E(() => { window.__preview.hero.patra.tab('contacts'); });
    await frames(1);
    await key('Enter');
    s = await P();
    check('sending for the horse closes the panel', !s.open, s.open);
    const until2 = async (fn, ms = 120000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = await E(fn); if (v) return v; await frames(1); } return null; };
    const hz = await until2(() => { const x = window.__preview.hero.state().mount.horse; return x && (x.state === 'coming' || (x.state === 'waiting' && x.dist < 10)) ? x : null; });
    check('the horse is sent for and comes', !!hz && (hz.state === 'coming' || hz.state === 'waiting'), { before: horse0, now: hz });
    // Esc closes the panel and does not pause
    await key('u'); s = await P(); const openB = s.open;
    await key('Escape'); s = await P();
    check('Esc closes the Patra (no pause menu)', openB && !s.open && (await E(() => window.__preview.ui.mode())) === 'play', { openB, open: s.open });
    // ---- a second letter, left unread, then save, quit, Continue
    await passMission('ch01_ekalavya');
    await until('the Nishada runner\'s letter comes after the hunt', (x) => x.got.some((y) => y.id === 'nishada_feather'));
    const before = await P();
    // the pause menu (no frames are drawn while it is up); Esc first closes a menu that is open (a chance meeting's on
    // the road, the opened town's, src/game/encounters.js), as a player presses it again then.  Esc does nothing while
    // the game loads (mode 'loading': a slow runner was still loading after the hunt) or a camera of its own is up, so
    // each press waits for play first; what held the menu back is printed
    const SLOW = process.env.CI ? 3 : 1;
    const mode = () => E(() => window.__preview.ui.mode());
    const held = () => E(() => { const P = window.__preview, g = P.game._game, h = g.c.heroControls;
      return { mode: P.ui.mode(), view: g.c.state ? g.c.state.view : null, cine: !!g.cine, job: g.jobs && g.jobs.run ? g.jobs.run.kind : null, enc: !!(g.encounters && g.encounters.menu),
        tale: !!(g.tales && g.tales.telling), post: !!(g.jobpost && g.jobpost.board), talk: !!(h && h.social && h.social.menu), patra: !!(h && h.patra && h.patra.open) }; }).catch((e) => String(e));
    // (the run on GitHub saw the menu come and go again: it must still be up a moment later)
    for (let i = 0; i < 8; i++) {
      if ((await mode()) === 'pause') { await sleep(1500); if ((await mode()) === 'pause') break; console.log('  the pause menu closed again:', JSON.stringify(await held())); continue; }
      if ((await mode()) !== 'play') await page.waitForFunction(() => window.__preview.ui.mode() === 'play' || window.__preview.ui.mode() === 'pause', null, { timeout: 120000 * SLOW }).catch(() => {});
      if ((await mode()) === 'pause') continue;
      if (i) console.log('  Esc again; the pause menu did not come:', JSON.stringify(await held()));
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 15000 * SLOW }).catch(() => {});
    }
    if ((await mode()) !== 'pause') console.log('  the pause menu did not come:', JSON.stringify(await held()));
    await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 60000 });
    const press = async (id) => { const sel = `[data-ui="${id}"]`; await page.waitForSelector(sel, { state: 'visible' }); await page.click(sel); await sleep(250); };
    await press('save');
    // (on GitHub the save never came within 60 s of the click: on a slow runner the save page is drawn again after the
    // click lands, or a picture of the game is still being taken; the slot is clicked again if nothing started, an
    // overwrite question is answered, and the save may take three times longer there)
    await page.waitForFunction(() => window.__preview.ui.screen() === 'save' && document.querySelector('.sv-card.empty'), null, { timeout: 60000 * SLOW });
    for (let i = 0; i < 3 && !(await E(() => window.__preview.ui.lastSave())); i++) {
      const slot = await E(() => [...document.querySelectorAll('.sv-card.empty')][0]?.dataset.ui);
      if (slot) await press(slot);
      if (await page.waitForSelector('.ui-modal [data-ui="modal_yes"]', { state: 'visible', timeout: 3000 }).catch(() => null)) await press('modal_yes');
      const saved = await page.waitForFunction(() => window.__preview.ui.lastSave() && window.__preview.ui.lastSave().ok !== undefined, null, { timeout: 30000 * SLOW }).then(() => true, () => false);
      if (!saved) console.log('  no save yet after a click on', slot, JSON.stringify(await E(() => ({ screen: window.__preview.ui.screen(), mode: window.__preview.ui.mode(), saving: !!document.querySelector('.ui-saving.on, .saving.on'), modal: !!document.querySelector('.ui-modal') }))));
    }
    await page.waitForFunction(() => window.__preview.ui.lastSave() && window.__preview.ui.lastSave().ok !== undefined, null, { timeout: 60000 * SLOW });
    check('saved', (await E(() => window.__preview.ui.lastSave())).ok);
    await press('back'); await press('quit_title'); await page.waitForSelector('.ui-modal');
    { const q = await page.textContent('.ui-modal p'); check('just saved: Quit says so, and does not speak of lost play', /saved\./.test(q) && !/lost/.test(q), q); } await press('modal_yes');
    await page.waitForFunction(() => window.__preview.ui.mode() === 'title', null, { timeout: 60000 });
    const cleared = await P();
    check('quit to title: the letters are cleared', cleared.got.length === 0, cleared.got.length);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__preview.ui.mode() === 'menu', null, { timeout: 60000 });
    await press('continue');
    await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 180000 });
    await frames(3);
    const after = await P();
    const sameGot = JSON.stringify(after.got.map((x) => [x.id, x.read])) === JSON.stringify(before.got.map((x) => [x.id, x.read]));
    check('Continue: the same letters came, the same are read', sameGot && after.got.find((x) => x.id === 'drona_range')?.read === true && after.got.find((x) => x.id === 'nishada_feather')?.read === false,
      { before: before.got.map((x) => [x.id, x.read]), after: after.got.map((x) => [x.id, x.read]) });
    check('Continue: the badge counts the unread', after.unread === before.unread && Number(after.badge.chip) === after.unread, { unread: after.unread, badge: after.badge });
    // nothing that already came comes again
    await frames(20);
    const again = await P();
    check('no letter comes twice', new Set(again.got.map((x) => x.id)).size === again.got.length, again.got.map((x) => x.id));
    // the meeting: the friend at the hero's place, met (he heals)
    await E(() => { window.__preview.game._game.c.heroControls.c.ui.setWaypoint(null); window.__preview.hero.patra.contact('meet'); });
    const m1 = await E(() => window.__preview.hero.patra.meetNow());
    await frames(4);
    const m2 = await E(() => window.__preview.hero.patra.meetNow());
    check('a meeting: the friend comes to the place and stands there', !!(m1 && m2 && (m2.npc || m2.met)), { m1, m2 });
  } else {
    // ---- phone: the top-bar leaf button, the panel, a letter read by taps
    const cdp = await ctx.newCDPSession(page);
    const tapAt = async (p) => { await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await frames(3); await sleep(450); };
    const centre = (sel) => E((s) => { const b = document.querySelector(s); if (!b) return null; const r = b.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } : null; }, sel);
    // the leaf button is in the top bar's tray: "more" opens it (src/ui/controls.js)
    if (!(await centre('#hero-ui .pt-tbtn'))) { const m = await centre('#hero-ui .hc-btn[data-hc="more"]'); if (m) await tapAt(m); }
    const bp = await centre('#hero-ui .pt-tbtn');
    check('phone: the leaf button is in the top bar, at least 44 px', !!bp && bp.y < 90 && bp.w >= 44, bp);
    await tapAt(bp);
    let s = await P();
    check('phone: a tap on the leaf button opens the Patra', s.open && s.tab === 'msgs', { open: s.open, tab: s.tab });
    const fit = await E(() => { const r = document.querySelector('.pt-panel').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, vw: innerWidth, vh: innerHeight }; });
    check('phone: the panel fits the screen', fit.top >= 0 && fit.bottom <= fit.vh && fit.left >= 0 && fit.right <= fit.vw, fit);
    await shot('messages', 'phone: the Patra over the world');
    const row = await centre('.pt-row[data-pt="msg_drona_range"]');
    await tapAt(row);
    s = await P();
    check('phone: a tap reads Drona\'s letter, the way mark is set', s.reading === 'drona_range' && s.lastMark === 'loc_school_range' && !!(await E(() => window.__preview.ui.waypoint())), { reading: s.reading, mark: s.lastMark });
    // read by itself (the rider's card): his own mark stays, and in a job no letter comes
    const own = await E(() => {
      const h = window.__preview.hero._h, p = h.patra, ui = h.c.ui, g = p.g, rec = p.st.got.find((x) => x.id === 'drona_range'), was = [ui.waypoint, p.reading, g.jobs.run];
      ui.setWaypoint({ x: 9.2, y: 9.2 }); rec.read = false; p.read('drona_range', true); const kept = ui.waypoint && ui.waypoint.x === 9.2;
      const q0 = p.quiet(); g.jobs.run = { kind: 'race' }; const q1 = p.quiet(); g.jobs.run = was[2];
      ui.setWaypoint(was[0]); p.reading = was[1]; p.render(); return { kept, q0, q1 };
    });
    check('phone: a letter read in the saddle leaves his own mark; none comes in a job', own.kept && !own.q1, own);
    await shot('letter', 'phone: the palm leaf');
    await tapAt(await centre('.pt-tab[data-pt="tab_contacts"]'));
    s = await P();
    check('phone: the Contacts tab by a tap', s.tab === 'contacts', s.tab);
    { const help = await page.evaluate(() => document.querySelector('.pt-help').textContent); check('phone: the line below says what works here', /choose/.test(help), help); }
    await shot('contacts', 'phone: Contacts');
    // the friend's answer stood under the rows, out of the picture on a phone: only "Kshema sends word" was seen
    await tapAt(await centre('.pt-row[data-pt="c_help"]'));
    const said = await E(() => { const a = document.querySelector('.pt-reply'), b = document.querySelector('.pt-body'); if (!a) return null; const r = a.getBoundingClientRect(), q = b.getBoundingClientRect(); return { top: Math.round(r.top - q.top), under: Math.round(q.bottom - r.bottom), words: a.textContent.length }; });
    check('phone: the friend\'s answer is in the picture, all of it', !!said && said.top >= -1 && said.under >= -1 && said.words > 20, said);
    await shot('answer', 'phone: the friend\'s answer');
    await tapAt(await centre('.pt-x'));
    s = await P();
    check('phone: × closes it', !s.open, s.open);
  }
  check('no page errors', errors.length === 0, errors.slice(0, 5));
  await ctx.close();
}

try {
  if (!only || only === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } });
  if (!only || only === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'] });
} catch (e) { console.error(e); failed = true; }
await browser.close(); server.close();
console.log(`${failed ? 'FAILED' : 'OK'}: ${passes} checks passed`);
process.exit(failed ? 1 : 0);
