// Accessibility, the aim assist and the period-true wanted level (doc 18 HUD8, MO8, HUD6) on a phone held sideways:
//   settings  the Access rows and Aim assist in Settings (English and Hindi words); each setting changes what it should:
//             subtitle size and shade, Large text (the HUD's type), Less motion (no camera widening, no flash, no
//             blinking), Colour-safe marks (the radar's marks get shapes), Tap, not hold (Block and Draw latch, a double
//             tap of Strike is the heavy blow, a hostile talk row is tapped twice); pictures of each
//   aim       the bow's assist pulls the aim toward a foe inside its cone (Low 6 degrees, High 10) and not one beyond it;
//             Off does not pull; High bends the arrow onto a foe the reticle is on, Low does not
//   lock      the fight's lock-on prefers the attacker who faces the hero over a nearer one turned away; a tap on a foe
//             locks him; the phone's own lock follows the setting (none with Off)
//   wanted    war drums (red seen, grey dashed searching) and what the watch seeks under them; the guards call the
//             description as short lines (subtitles); the drum beats quicken with the level (the audio state); the place
//             stays hot (radar) till dawn and the watch knows him again there with the look it was told of; a part he no
//             longer matches drops off
//   node preview/test_assist.mjs            (after: npm run build)
// Env: ASSIST_PARTS=settings,aim,lock,wanted (some parts only).  Pictures to preview/out/assist/; exits with 1 on a
// failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('ASSIST_PARTS', ['aim', 'lock', 'settings', 'wanted']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'assist');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const R = { started: new Date().toISOString(), checks: [], errors: [], shots: [] };
let failed = false;
const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`); };
const PARTS = (process.env.ASSIST_PARTS || '').split(',').filter(Boolean);
const want = (p) => !PARTS.length || PARTS.includes(p);

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ua = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: ua });
const page = await ctx.newPage();
page.setDefaultTimeout(240000);
page.on('pageerror', (e) => R.errors.push(String(e)));
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
const E = (fn, a) => page.evaluate(fn, a);
const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
const cdp = await ctx.newCDPSession(page);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
const tapAt = async (p, id = 7) => { await Promise.all([touch('touchStart', [{ x: p.x, y: p.y, id }]), touch('touchEnd', [])]); await frames(2); };
const tapUi = async (p) => { await touch('touchStart', [{ x: p.x, y: p.y, id: 7 }]); await touch('touchEnd', []); await sleep(300); };
const tapSel = async (sel) => { await page.waitForSelector(sel, { state: 'visible', timeout: 60000 }); await page.locator(sel).scrollIntoViewIfNeeded(); await page.tap(sel); await sleep(250); };
const centre = (sel) => E((s) => { const e = document.querySelector(s); if (!e || !e.checkVisibility()) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
const btn = (n) => E((x) => { const b = document.querySelector(`#hero-ui .hc-btn[data-hc="${x}"]`); if (!b || !b.classList.contains('on')) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, lit: b.classList.contains('lit') }; }, n);
const waitBtn = async (n) => { const end = Date.now() + 60000; let p = await btn(n); while (!p && Date.now() < end) { await frames(1); p = await btn(n); } return p; };
const tapBtn = async (n) => { const p = await waitBtn(n); if (!p) { check(`touch button ${n} shown`, false); return false; } await tapAt(p); return true; };
// two taps of one button, quick (the second within 380 ms)
// (sent as one batch: on a slow software-WebGL machine the page answers each event a frame or more later, and two
// taps sent apart would arrive further apart than a finger's double tap)
const doubleTap = async (n) => { const p = await waitBtn(n); if (!p) return false; await Promise.all([touch('touchStart', [{ x: p.x, y: p.y, id: 9 }]), touch('touchEnd', []), touch('touchStart', [{ x: p.x, y: p.y, id: 10 }]), touch('touchEnd', [])]); await frames(2); return true; };
const S = () => E(() => window.__preview.hero.state());
const set = async (k, v) => { await E(([a, b]) => window.__preview.ui.profiles.setSetting(a, b), [k, v]); if ((await E(() => window.__preview.ui.mode())) === 'play') await frames(2); else await sleep(300); };
const until = async (what, get, fn, ms = 60000) => {
  const end = Date.now() + ms;
  for (;;) { const s = await get(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, s); return s; } await frames(1); }
};
const shot = async (file, note, clip) => { if ((await E(() => window.__preview.ui.mode())) === 'play') await frames(2); else await sleep(500); const f = path.join(OUT, file); await page.screenshot({ path: f, timeout: 300000, ...(clip ? { clip } : {}) }); R.shots.push({ file: path.relative(HERE, f), note }); return fs.readFileSync(f); };
const goHome = async () => { await E(() => { const P = window.__preview; P.teleportKm(window.__home.x, window.__home.y); P.face(0); P.setView('follow'); }); await frames(3); };
// mission foes that stand still where they are put (their own mind does nothing), facing a yaw
const foeAt = (dist, deg, face) => E(([d, a, f]) => {
  const h = window.__preview.hero._h, g = h.game, st = h.state;
  const yaw = st.camYaw + (a * Math.PI) / 180;
  window.__foeN = (window.__foeN || 0) + 1;
  const id = g.spawnNpc({ npcId: null, model: 'bandit', localId: 'test_bandit', entityId: 'assist_foe_' + window.__foeN, location: null }); const n = g.npcs.get(id); n.task = 'fight_player'; n.hp = 100;
  const p = st.pos.clone(); p.x += Math.sin(yaw) * d; p.z += Math.cos(yaw) * d;
  const gy = h.world.heightAt(p, false); if (gy !== null) p.y = gy;
  n.pos.copy(p.sub(g.root.position)); n.obj.position.copy(n.pos); n.ai = () => true; n.hitT = 9;
  const toHero = Math.atan2(st.pos.x - (n.pos.x + g.root.position.x), st.pos.z - (n.pos.z + g.root.position.z));
  n.yaw = f === 'hero' ? toHero : toHero + Math.PI; n.obj.rotation.y = n.yaw;
  // (a person within 7 m turns to the hero by himself: one turned away looks at a point behind him)
  n.faceTarget = f === 'hero' ? null : n.pos.clone().add({ x: -Math.sin(toHero) * 5, y: 0, z: -Math.cos(toHero) * 5 });
  return id;
}, [dist, deg, face]);
const clearFoes = () => E(() => { const h = window.__preview.hero._h, g = h.game; for (const n of [...g.npcs.values()]) if (n.localId === 'test_bandit') g.despawnNpc(n.id); h.melee.unlock(); });

try {
  await page.goto(`http://127.0.0.1:${port}/?q=phone`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  await page.waitForFunction(() => window.__preview.hero && window.__preview.game && window.__preview.game.heat, null, { timeout: 60000 });
  await frames(4);
  check('page loaded', (await E(() => window.__preview.errors.length)) === 0, await E(() => window.__preview.errors.slice(0, 3)));
  await E(() => { const st = window.__preview.state(); window.__home = { x: st.x_km, y: st.y_km }; });
  await set('hud_mode', 'classic');
  const st0 = await E(() => window.__preview.ui.settings());
  check('the defaults: aim assist High, the Access settings off', st0.aim_assist === 'high' && !st0.big_text && !st0.reduce_motion && !st0.color_marks && !st0.hold_to_toggle, st0);

  // ================================================================== settings
  if (want('settings')) {
    step('settings screen');
    await tapUi(await centre('.ui-pausebtn'));
    await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 30000 });
    await tapSel('[data-ui="settings"]');
    const rows = await E(() => ['set_aim_assist', 'set_big_text', 'set_reduce_motion', 'set_color_marks', 'set_hold_to_toggle', 'set_subtitle_size', 'set_subtitle_bg_opacity'].map((k) => { const r = document.querySelector(`[data-ui="${k}"]`); return r ? r.querySelector('.set-label').textContent + ' = ' + r.querySelector('.set-ctl').textContent : null; }));
    check('Settings has Aim assist and the Access rows (Large text, Less motion, Colour-safe marks, Tap, not hold) next to the subtitle size and shade', rows.every(Boolean) && /Aim assist = ‹High›/.test(rows[0]), rows);
    await page.locator('[data-ui="set_big_text"]').scrollIntoViewIfNeeded(); await sleep(200);
    await shot('settings_access.png', 'Settings: Aim assist and the Access group');
    // Large text by a tap on the row's switch
    await tapSel('[data-ui="set_big_text"] .set-ctl');
    const big = await E(() => ({ on: window.__preview.ui.settings().big_text, body: document.body.classList.contains('big-text'), label: getComputedStyle(document.querySelector('.set-label')).fontSize }));
    check('Large text: a tap turns it on, the menu\'s words grow (18 px)', big.on && big.body && big.label === '18px', big);
    await shot('settings_big_text.png', 'Settings with Large text');
    // the aim assist row cycles Off / Low / High
    const arr = '[data-ui="set_aim_assist"] .arr[data-d="1"]';
    await tapSel(arr); const a1 = (await E(() => window.__preview.ui.settings())).aim_assist;
    await tapSel(arr); const a2 = (await E(() => window.__preview.ui.settings())).aim_assist;
    await tapSel(arr); const a3 = (await E(() => window.__preview.ui.settings())).aim_assist;
    check('Aim assist cycles High > Off > Low > High', a1 === 'off' && a2 === 'low' && a3 === 'high', [a1, a2, a3]);
    // Hindi words
    await set('language', 'hi'); await sleep(300);
    const hi = await E(() => ['set_aim_assist', 'set_big_text', 'set_reduce_motion', 'set_color_marks', 'set_hold_to_toggle'].map((k) => document.querySelector(`[data-ui="${k}"] .set-label`)?.textContent || ''));
    check('Hindi: the rows in Devanagari', hi.every((t) => /[ऀ-ॿ]/.test(t)), hi);
    await page.locator('[data-ui="set_big_text"]').scrollIntoViewIfNeeded(); await sleep(200);
    await shot('settings_hindi.png', 'Settings in Hindi (Large text on)');
    await set('language', 'en');
    await set('big_text', false);
    await E(() => window.__preview.ui.skipToPlay()); await frames(3);

    step('subtitles: size and shade');
    const sub = async () => { await E(() => window.__preview.game._game.hud.showSubtitle('npc_x_watchman', 'Look for a tall man with a copper sword.')); await frames(2); return E(() => { const e = document.querySelector('.g-sub'); const cs = getComputedStyle(e); return { size: parseFloat(cs.fontSize), bg: cs.backgroundColor }; }); };
    await set('subtitle_size', 'S'); await set('subtitle_bg_opacity', 0); const s1 = await sub(); await shot('sub_small_clear.png', 'subtitle S, no shade');
    await set('subtitle_size', 'XL'); await set('subtitle_bg_opacity', 100); const s2 = await sub(); await shot('sub_xl_shade.png', 'subtitle XL, full shade');
    check('subtitle size S -> XL grows the words; shade 0 -> 100 darkens the box', s2.size > s1.size + 6 && /, 0\)$/.test(s1.bg) && !/, 0\)$/.test(s2.bg), { s1, s2 });
    await set('subtitle_size', 'M'); await set('subtitle_bg_opacity', 60);
    await E(() => window.__preview.game._game.hud.showSubtitle(null, null));

    step('large text in play');
    const fs0 = await E(() => getComputedStyle(document.getElementById('hero-ui')).getPropertyValue('--hud-fs').trim());
    await set('big_text', true);
    const fs1 = await E(() => getComputedStyle(document.getElementById('hero-ui')).getPropertyValue('--hud-fs').trim());
    await E(() => window.__preview.game._game.hud.toast('Respect +2: Guard', 3)); await shot('big_text_play.png', 'Large text in play');
    check('Large text: the HUD type 14 px -> 17 px', fs0 === '14px' && fs1 === '17px', { fs0, fs1 });
    await set('big_text', false);

    step('less motion');
    const fovRun = async () => { await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft'); await frames(3); await page.keyboard.up('ShiftLeft'); await page.keyboard.down('ShiftLeft'); await frames(8); await sleep(800); await frames(4); const f = await E(() => ({ fov: window.__preview.hero._h.camera.fov, speed: window.__preview.hero._h.state.speed })); await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW'); await frames(2); return f; };
    await goHome(); const m0 = await fovRun();
    await set('reduce_motion', true); await goHome(); const m1 = await fovRun();
    const calm = await E(() => ({ body: document.body.classList.contains('calm'), flash: getComputedStyle(document.querySelector('.hc-flash')).display }));
    check('Less motion: no widening of the view when running (55 deg), the hit flash gone', m0.fov > 56 && Math.abs(m1.fov - 55) < 0.3 && m1.speed > 2 && calm.body && calm.flash === 'none', { m0, m1, calm });
    await E(() => window.__preview.game.heat.crime('strike_person', true)); await frames(3);
    await E(() => { window.__preview.game.heat._h.seen = false; window.__preview.game.heat._h.hudKey = null; window.__preview.game.heat._h.drawHud(); });
    const blink = await E(() => getComputedStyle(document.querySelector('.g-heat i.f')).animationDuration);
    check('Less motion: the drums do not blink (animation ends at once)', blink === '0.001s', blink);
    await E(() => window.__preview.game.heat.reset()); await set('reduce_motion', false); await goHome();

    step('colour-safe marks');
    await E(() => { const g = window.__preview.game._game; const st = window.__preview.state(); const k = { x: st.x_km, y: st.y_km }; g.hud.setBlip('t_obj', { pos: { x: k.x + 0.025, y: k.y + 0.012 }, kind: 'objective' }); g.hud.setBlip('t_npc', { pos: { x: k.x - 0.022, y: k.y + 0.018 }, kind: 'npc' }); g.hud.setBlip('t_ev', { pos: { x: k.x + 0.004, y: k.y - 0.026 }, kind: 'event' }); });
    await foeAt(14, 30, 'hero');
    await sleep(800); await frames(6);
    const mm = await E(() => { const r = document.getElementById('minimap').getBoundingClientRect(); return { x: Math.floor(r.left), y: Math.floor(r.top), width: Math.ceil(r.width), height: Math.ceil(r.height) }; });
    const p0 = await shot('marks_colour.png', 'radar marks by colour (objective, person, chance meeting, foe)', mm);
    await set('color_marks', true); await sleep(800); await frames(6);
    const p1 = await shot('marks_shapes.png', 'Colour-safe marks: diamond objective, triangle person, cross foe', mm);
    check('Colour-safe marks: the radar\'s marks change (shapes)', !p0.equals(p1) && (await E(() => document.body.classList.contains('cb-marks'))), { a: p0.length, b: p1.length });
    await set('color_marks', false);
    await E(() => { const g = window.__preview.game._game; for (const k of ['t_obj', 't_npc', 't_ev']) g.hud.clearBlip(k); });
    await clearFoes();

    step('tap, not hold');
    await set('hold_to_toggle', true);
    await goHome();
    await tapBtn('weapon');
    await until('the sword drawn', S, (x) => x.drawn && x.weapon === 'sword', 30000);
    await foeAt(1.5, 0, 'hero'); await frames(4);
    await until('a fight (the block button)', () => btn('second'), (x) => !!x, 30000);
    await tapBtn('second'); await frames(4); await sleep(1200); await frames(2);
    const b1 = await S(), lit1 = (await btn('second'))?.lit;
    await tapBtn('second'); await frames(4);
    const b2 = await S();
    check('Tap, not hold: a tap of Block keeps the guard up (still after 1 s, the button lit), a second tap lowers it', b1.blocking && lit1 && !b2.blocking, { b1: b1.blocking, lit1, b2: b2.blocking });
    await E(() => { window.__preview.hero._h.melee.log.length = 0; window.__preview.hero.setBala(100); });
    await frames(10); await sleep(500);
    await doubleTap('attack');
    const hv = await until('the heavy blow from a double tap', S, (x) => x.melee.includes('heavy'), 20000);
    check('Tap, not hold: a double tap of Strike is the heavy blow (chop)', hv.melee.includes('heavy_tap') && hv.melee.includes('heavy'), { attack: hv.attack, log: hv.melee });
    await clearFoes();
    // the bow: a tap draws (and aims), the next tap looses
    await E(() => { const h = window.__preview.hero._h; h.weapons.choose('bow'); });
    await until('the bow in hand', S, (x) => x.weapon === 'bow' && x.drawn, 20000);
    const shots0 = (await S()).shots;
    await tapBtn('attack');
    await until('aiming and drawing after one tap', S, (x) => x.aiming && x.draw > 0.3, 30000);
    await sleep(600); await frames(3);
    const d1 = await S();
    await shot('taps_draw.png', 'Tap, not hold: the bow drawn after one tap (Draw lit)');
    await tapBtn('attack');
    const d2 = await until('the arrow loosed on the second tap', S, (x) => x.shots > shots0, 20000);
    check('Tap, not hold: one tap draws and holds the bow, the next tap looses the arrow', d1.aiming && d1.draw > 0.3 && d2.shots > shots0, { d1: [d1.aiming, d1.draw], shots: [shots0, d2.shots] });
    await until('the aim let go', S, (x) => !x.aiming, 20000);
    await E(() => { const h = window.__preview.hero._h; h.weapons.choose('sword'); h.weapons.holster && h.weapons.holster(); });
    // a hostile talk row: tapped twice
    await goHome();
    await E(() => window.__preview.hero.goToWalker(0, 1.4)); await frames(3);
    await tapBtn('context');
    await until('the talk menu', S, (x) => !!x.menu, 30000);
    const t1 = await E(() => { const so = window.__preview.hero._h.social; const r = so.press('m_intimidate', 'ptr'); return { r, label: so.label('hold'), menu: !!so.menu }; });
    const t2 = await E(() => { const so = window.__preview.hero._h.social; return { r: so.press('m_intimidate', 'ptr'), log: so.log.slice(-3) }; });
    check('Tap, not hold: a hostile talk row says "Tap again" and acts on the second tap', t1.r === false && t1.label === 'Tap again' && t2.r === true, { t1, t2 });
    await E(() => { const so = window.__preview.hero._h.social; if (so.menu) so.close(); });
    await set('hold_to_toggle', false);
    await E(() => window.__preview.game.heat.reset()); await frames(2);
  }

  // ================================================================== aim assist (MO8)
  if (want('aim')) {
    step('aim assist');
    await goHome();
    await clearFoes();
    await E(() => { const h = window.__preview.hero._h; h.input.device = 'touch'; h.weapons.choose('bow'); });
    await until('the bow in hand', S, (x) => x.weapon === 'bow' && x.drawn, 20000);
    const id = await foeAt(16, 0, 'hero');
    await E(() => { const h = window.__preview.hero._h; h.input.press('t:aim'); h.bow.setAim(true); }); await frames(4); await sleep(500); await frames(2);      // the aim held (as the Draw button)
    // the angle (deg) between the aim and the foe's chest, from the camera; and an aim put off it by `off` degrees
    const gap = () => E((fid) => {
      const h = window.__preview.hero._h, g = h.game, n = g.npcs.get(fid), cam = h.camera.position;
      const c = { x: n.pos.x + g.root.position.x, y: n.pos.y + g.root.position.y + 1.35, z: n.pos.z + g.root.position.z };
      const d = g.aimDir(); const v = { x: c.x - cam.x, y: c.y - cam.y, z: c.z - cam.z }; const L = Math.hypot(v.x, v.y, v.z);
      return { gap: Math.acos(Math.max(-1, Math.min(1, (v.x * d.x + v.y * d.y + v.z * d.z) / L))) * 180 / Math.PI, override: !!g.aimOverride };
    }, id);
    const aimOff = async (off) => {
      for (let k = 0; k < 3; k++) {
        await E(([fid, o]) => {
          const h = window.__preview.hero._h, g = h.game, n = g.npcs.get(fid), cam = h.camera.position, st = h.state;
          const c = { x: n.pos.x + g.root.position.x, y: n.pos.y + g.root.position.y + 1.35, z: n.pos.z + g.root.position.z };
          st.camYaw = Math.atan2(c.x - cam.x, c.z - cam.z) + (o * Math.PI) / 180; st.yaw = st.camYaw;
          st.camPitch = Math.atan2(c.y - cam.y, Math.hypot(c.x - cam.x, c.z - cam.z));
        }, [id, off]);
        await frames(1);
      }
      return gap();
    };
    // (the aim is put off the foe with the assist Off, so it is still; then the setting is made)
    const trial = async (mode, off) => {
      await set('aim_assist', 'off');
      await E(() => { window.__preview.hero._h.bow.levelT = 0; });
      const a = await aimOff(off); await set('aim_assist', mode); const tA = Date.now();
      await frames(6); await sleep(1200); await frames(4);
      const b = await gap();
      return { mode, off, before: Math.round(a.gap * 10) / 10, after: Math.round(b.gap * 10) / 10, override: b.override, secs: (Date.now() - tA) / 1000 };
    };
    const lowIn = await trial('low', 4), lowOut = await trial('low', 9), highIn = await trial('high', 8), highOut = await trial('high', 15), off = await trial('off', 4);
    check('Low: a foe 4 deg off the aim pulls it in (under 1.5 deg)', lowIn.after < 1.5 && lowIn.before > 3, lowIn);
    check('Low: a foe 9 deg off (outside its 6 deg cone) does not pull', Math.abs(lowOut.after - lowOut.before) < 1, lowOut);
    check('High: a foe 8 deg off pulls it in', highIn.after < 1.5 && highIn.before > 7, highIn);
    check('High: a foe 15 deg off (outside its 10 deg cone) does not pull', Math.abs(highOut.after - highOut.before) < 1, highOut);
    check('Off: no pull at all', Math.abs(off.after - off.before) < 1, off);
    check('High bends the arrow onto a foe the reticle is on; Low does not', highIn.override && !lowIn.override, { high: highIn.override, low: lowIn.override });
    // the pull is gentle: at most 18 deg a second on Low, 40 on High (a 50 ms frame: 0.9 and 2 deg), never a snap
    await set('aim_assist', 'off');
    const gentle = {};
    for (const mode of ['low', 'high']) {
      await aimOff(5);
      gentle[mode] = await E(([fid, md]) => {
        window.__preview.ui.profiles.setSetting('aim_assist', md);          // (in the same moment: no frame pulls first)
        const h = window.__preview.hero._h, g = h.game, n = g.npcs.get(fid), cam = h.camera.position;
        const c = { x: n.pos.x + g.root.position.x, y: n.pos.y + g.root.position.y + 1.35, z: n.pos.z + g.root.position.z };
        const ang = () => { const d = g.aimDir(); const v = { x: c.x - cam.x, y: c.y - cam.y, z: c.z - cam.z }; const L = Math.hypot(v.x, v.y, v.z); return Math.acos(Math.max(-1, Math.min(1, (v.x * d.x + v.y * d.y + v.z * d.z) / L))) * 180 / Math.PI; };
        const a0 = ang(); h.bow.assist(0.05); const a1 = ang();
        return { before: Math.round(a0 * 100) / 100, after: Math.round(a1 * 100) / 100, closed: Math.round((a0 - a1) * 100) / 100 };
      }, [id, mode]);
      await set('aim_assist', 'off');
    }
    check('the pull is gentle: a 50 ms frame closes at most 0.9 deg on Low, 2 deg on High (of a 5 deg gap)', gentle.low.closed > 0.3 && gentle.low.closed <= 0.95 && gentle.high.closed > gentle.low.closed && gentle.high.closed <= 2.05, gentle);
    await set('aim_assist', 'high');
    await aimOff(1);
    await shot('aim_assist.png', 'the bow aimed (High): the reticle pulled onto the foe');
    await E(() => { const h = window.__preview.hero._h; h.input.release('t:aim'); h.bow.setAim(false); h.weapons.choose('sword'); });
    await clearFoes();
  }

  // ================================================================== lock-on (MO8)
  if (want('lock')) {
    step('lock-on');
    await goHome();
    await clearFoes();
    await E(() => { const h = window.__preview.hero._h; h.input.device = 'touch'; h.weapons.choose('sword'); });
    await until('the sword drawn', S, (x) => x.weapon === 'sword' && x.drawn, 20000);
    await set('aim_assist', 'off');
    // A: 6 m, 15 deg off, facing the hero; B: 4.5 m, 4 deg off, turned away
    const A = await foeAt(6, 15, 'hero'), B = await foeAt(4.5, -4, 'away');
    await frames(6);
    const auto0 = await E(() => window.__preview.hero._h.melee.lock);
    const pick = () => E(() => { const m = window.__preview.hero._h.melee; m.unlock(); const a = m.lockOn(false); return a ? a.ref.id : null; });
    const p1 = await pick();
    await E(([a, b]) => {
      const h = window.__preview.hero._h, g = h.game, st = h.state;
      for (const [id, away] of [[a, true], [b, false]]) {
        const n = g.npcs.get(id); const toHero = Math.atan2(st.pos.x - (n.pos.x + g.root.position.x), st.pos.z - (n.pos.z + g.root.position.z));
        n.faceTarget = away ? n.pos.clone().add({ x: -Math.sin(toHero) * 5, y: 0, z: -Math.cos(toHero) * 5 }) : null;
        n.yaw = away ? toHero + Math.PI : toHero; n.obj.rotation.y = n.yaw;
      }
    }, [A, B]);
    const p2 = await pick();
    check('lock-on prefers the attacker facing the hero over a nearer one turned away (and follows when they turn)', p1 === A && p2 === B, { A, B, p1, p2 });
    check('Aim assist Off: no lock by itself in a fight', !auto0, auto0);
    // a tap on a foe locks him (B faces now; tap A)
    await E(() => window.__preview.hero._h.melee.unlock());
    const sp = await E((a) => { const h = window.__preview.hero._h; const n = h.game.npcs.get(a); const p = h.actorFor('mission', n).head(); p.y -= 0.3; p.project(h.camera); return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight }; }, A);
    await tapAt(sp, 11); await frames(2);
    const tl = await E(() => { const l = window.__preview.hero._h.melee.lock; return l ? l.ref.id : null; });
    check('a tap on a foe locks him', tl === A, { tl, A, at: sp });
    await shot('lock_tap.png', 'a tap on the foe: the lock ring on him');
    // the phone locks by itself again with the assist on (the one facing him)
    await E(() => window.__preview.hero._h.melee.unlock());
    await set('aim_assist', 'high');
    const al = await until('the phone locks by itself (High)', () => E(() => { const l = window.__preview.hero._h.melee.lock; return l ? l.ref.id : null; }), (x) => !!x, 20000);
    check('Aim assist High: the phone locks by itself, onto the one facing him', al === B, { al, B });
    await clearFoes();
    await E(() => { const w = window.__preview.hero._h.weapons; if (w.drawn) w.toggleDraw(); });
  }

  // ================================================================== the wanted level, period-true (HUD6)
  if (want('wanted')) {
    step('wanted: drums, description, hot places');
    await goHome();
    await tapAt({ x: 420, y: 150 }, 12);               // a touch: the sound starts
    await until('sound runs', () => E(() => window.__preview.audio.state().context), (x) => x === 'running', 30000);
    await E(() => { const h = window.__preview.hero._h; h.weapons.choose('sword'); if (!h.weapons.drawn) h.weapons.toggleDraw(); });
    await until('the sword drawn', S, (x) => x.weapon === 'sword' && x.drawn, 20000);
    const H = () => E(() => window.__preview.game.heat.state());
    const A = () => E(() => window.__preview.audio.state().music.wanted);
    await E(() => window.__preview.game.heat.crime('strike_person', true));
    let h = await until('the guards call the description', H, (x) => x.eyes.lines.length >= 1, 30000);
    const subText = await E(() => { const e = document.querySelector('.g-sub'); return e && e.classList.contains('on') ? e.textContent : ''; });
    check('level 1: the watch notes the look (a man, the copper sword)', h.level === 1 && /man$/.test(h.eyes.desc.who) && h.eyes.desc.parts.includes('w_sword'), h.eyes);
    check('the guards call it out as a short line (subtitle): "Look for a tall man with a copper sword."', /Look for .*man with a copper sword\./.test(h.eyes.lines[0]) && h.eyes.lines[0].split(' ').length <= 10 && /Guard:/.test(subText), { lines: h.eyes.lines, subText });
    check('the chip under the drums: "Seen: copper sword"', h.eyes.chip === 'Seen: copper sword', h.eyes.chip);
    const drum = await E(() => { const e = document.querySelector('.g-heat i.f'); const cs = getComputedStyle(e); return { bg: cs.backgroundImage.slice(0, 60), w: e.getBoundingClientRect().width, border: cs.borderTopStyle, chip: document.querySelector('.g-heat b').textContent }; });
    await E(() => window.__preview.game.heat.faceGuard());
    await shot('wanted_level1.png', 'wanted: one drum, what the watch seeks, the guard\'s line');
    check('the HUD: drums (not staves), one lit', h.hud.filled === 1 && drum.w >= 14, drum);
    const w1 = await until('the drum beats (level 1)', A, (x) => x.level === 1 && x.beats >= 2, 30000);
    for (const k of ['strike_guard', 'down_guard', 'down_guard']) await E((c) => window.__preview.game.heat.crime(c), k);
    h = await H();
    const w4 = await until('the drums at the higher level', A, (x) => x.level === h.level && x.beats > w1.beats + 2, 30000);
    check(`the war drum quickens with the level: ${w1.bpm} bpm at 1 -> ${w4.bpm} bpm at ${w4.level}`, w1.bpm === 60 && w4.level >= 3 && w4.bpm > w1.bpm + 25, { w1, w4 });
    const chase = await E(() => window.__preview.audio.state().music);
    check('no siren: the beat is the dundubhi and the dhol (the watch\'s drum strokes counted)', (await E(() => window.__preview.audio.state().counts.watch_drum || 0)) >= 2, { counts: await E(() => window.__preview.audio.state().counts) , mood: chase.mood });
    // the hot place on the radar
    check('the place of the crime is hot (on the radar, round the hero now)', h.eyes.hot.length >= 1 && h.eyes.inHot && !!(await E(() => window.__preview.game._game.heat.hotKm())), h.eyes.hot);
    // out of sight, the sword put away: the part drops off the chip; the drums go grey
    await E(() => window.__preview.game.heat.setHp(100));
    await E(() => { const P = window.__preview; P.teleportKm(window.__home.x + 0.3, window.__home.y + 0.05); P.setView('follow'); });
    h = await until('unseen after running off', H, (x) => !x.seen, 60000);
    const grey = await E(() => { const e = document.querySelector('.g-heat i.f'); const cs = getComputedStyle(e); return { border: cs.borderTopStyle, bg: cs.backgroundImage.slice(0, 50) }; });
    check('searching: the drums grey and dashed (shape and colour)', grey.border === 'dashed' && /16[0-9], 1[0-9]{2}, 15[0-9]/.test(grey.bg), grey);
    await E(() => { const w = window.__preview.hero._h.weapons; if (w.drawn) w.toggleDraw(); });
    h = await until('the sword part dropped off', H, (x) => x.eyes.chip === '' && x.eyes.matching.length === 0, 20000);
    check('the sword put away: the part drops off the chip; the watch loses him faster', h.eyes.chip === '' && h.eyes.matching.length === 0 && h.eyes.desc.parts.includes('w_sword'), h.eyes);
    // the watch looks at the hot place first
    const fl = await E(() => { const H2 = window.__preview.game.heat._h; const p = H2.eyes.firstLook({}, H2.lastSeen); return p ? Math.round(Math.hypot(p.x - H2.eyes.hot[0].pos.x, p.z - H2.eyes.hot[0].pos.z)) : null; });
    check('a searching watchman goes to the hot place first', fl !== null && fl <= 45, fl);
    await shot('wanted_search.png', 'searching: grey dashed drums, the hot place hatched on the radar');
    // lost them; back at the hot place with the sword out: known again
    await E(() => window.__preview.game.heat._h.clear(false)); await frames(2);
    await goHome();
    await E(() => { const w = window.__preview.hero._h.weapons; if (!w.drawn) w.toggleDraw(); });
    await E(() => window.__preview.hero.goToWalker(0, 3)); await frames(2);
    h = await until('known again in the hot place', H, (x) => x.level >= 1 && x.log.includes('recognised seen'), 60000);
    check('back in the hot place with the sword out: people know him again, the watch comes ("That\'s the one!")', h.level >= 1 && h.eyes.log.includes('known') && h.shout === 'shout_known', { level: h.level, log: h.log, eyes: h.eyes.log });
    await E(() => window.__preview.game.heat.pick && window.__preview.game.heat.reset()); await frames(2);
    // with the sword away the same place does not know him
    await E(() => { const H2 = window.__preview.game.heat._h; H2.eyes.desc = { who: 'tall_man', parts: ['w_sword'] }; const w = window.__preview.hero._h.weapons; if (w.drawn) w.toggleDraw(); });
    await E(() => { const H2 = window.__preview.game.heat._h; H2.eyes.addHot(window.__preview.game._game.heroF0()); });
    await frames(10); await sleep(4000); await frames(6);
    h = await H();
    check('the sword away: not known in the hot place', h.level === 0, { level: h.level, eyes: h.eyes.log });
    // dawn ends the hot places
    const left = await E(() => window.__preview.game.heat.dawn()); await frames(4); await sleep(700); await frames(2);
    h = await H();
    check('the next dawn: the hot places end', left >= 1 && h.eyes.hot.length === 0, { before: left, after: h.eyes.hot });
    await E(() => window.__preview.game.heat.reset());
    const w0 = await until('the drums stop when no longer wanted', A, (x) => x.level === 0, 20000);
    check('no longer wanted: the drums stop', w0.level === 0 && w0.bpm === 0, w0);
  }

  await frames(4);
  check('no page errors', R.errors.length === 0 && (await E(() => window.__preview.errors.length)) === 0, R.errors.slice(0, 5));
} catch (e) {
  check('the test ran to the end', false, String(e && e.stack || e));
}
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(R, null, 2));
console.log(`${R.checks.filter((c) => c.ok).length} / ${R.checks.length} checks passed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
