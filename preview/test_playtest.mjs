// Playtest checks: problems found by playing the current game (title, cold open, ch01, free roam) with real input,
// each one reproduced here and checked fixed.
//   node preview/test_playtest.mjs            (after: npm run build)
// Env: PLAYTEST_ONLY=desktop|phone
// Writes preview/out/playtest/report.json and pictures; exits with 1 on a failed check or a page error.
//  1. HUD: the Dharma wheel (and its feed, the timers) sat on top of the hero's bars under the map (both at 196 px);
//     (the wheel is in the status at the top left now: test_hud.mjs checks every HUD box for overlaps)
//     at another HUD scale it was further off (its own zoom scaled its top a second time).
//  2. Walk and talk (ch01 "Carry the bows to the practice field"): the armoury master followed on the player's track, right
//     between the camera and the hero, his head and spear filling the middle of the screen the whole walk.
//  3. Name tags floated far over the armoury master: his height was taken from his bounding box, spear included (2.54 m).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('PLAYTEST_ONLY', ['desktop', 'phone'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'playtest');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ONLY = process.env.PLAYTEST_ONLY;
const overlap = (a, b) => a && b && a.w > 0 && b.w > 0 && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;

async function run(name, opts, query) {
  const R = { checks: [], errors: [], console: [], shots: [] };
  report.runs[name] = R;
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded', loadErr.length === 0 && (await E(() => !!window.__preview.hero)), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const shot = async (file, note) => { try { if ((await E(() => window.__preview.ui.mode())) === 'play') await frames(2); else await sleep(600); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); } catch (e) { console.log(`  (no picture ${file}: ${String(e).slice(0, 80)})`); } };
  const G = () => E(() => window.__preview.game.state());
  const vpW = page.viewportSize().width;
  const rect = (sel) => E((s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width) }; }, sel);

  // New game starts ch01 at the armoury master (ui/session.js startMission); a test driver comes straight into free roam
  await E(() => { const P = window.__preview, g = P.game._game; if (g.ensureGiver) g.ensureGiver(g.def); P.game.teleport(g.def.giver.npc); P.game.face(g.def.giver.npc); g.triggers.accept(g.def.id); });
  await frames(4);
  // past the armoury master's first lines (Enter, as a player does) into "Carry the bows to the practice field"
  for (let i = 0; i < 20; i++) {
    const s = await G();
    if (s.stage === 'carry_bows' && !s.cine && !s.conversation) break;
    await page.keyboard.press('Enter'); await frames(3);
  }
  check('ch01 reached "Carry the bows to the practice field" with Enter through the lines', (await G()).stage === 'carry_bows', (await G()).stage);

  // ------------------------------------------------------------ 1. the Dharma wheel under the bars, at 100 % and 150 %
  for (const hud of [1, 1.5]) {
    await E((h) => document.documentElement.style.setProperty('--hud', String(h)), hud);
    await frames(3);
    const map = await rect('#minimap'), bars = await rect('.hc-bars'), dh = await rect('.g-dharma'), feed = await rect('.g-feed');
    const shown = dh && dh.w > 0;
    if (name === 'phone') {
      // the phone puts the wheel top left under the pause button: only no overlap with the bars, the map or the buttons
      const btns = await E(() => [...document.querySelectorAll('#hero-ui .hc-btn.on, .ui-pausebtn')].map((b) => { const r = b.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, n: b.dataset.hc || 'pause' }; }));
      check(`phone HUD ${hud * 100} %: the Dharma wheel overlaps neither the bars, the map nor a button`, shown && !overlap(dh, bars) && !overlap(dh, map) && !btns.some((b) => overlap(dh, b)), { dh, bars, map });
    } else {
      // the wheel is in the status (top left, src/ui/controls.js); the bars under the map (top right)
      check(`HUD ${hud * 100} %: the Dharma wheel is on neither the hero's bars nor the map`, shown && !overlap(dh, bars) && !overlap(dh, map) && bars.t >= map.b, { map, bars, dharma: dh });
      check(`HUD ${hud * 100} %: the feed starts under the Dharma wheel`, feed && feed.t >= dh.b, { dharma: dh, feed });
    }
    if (hud === 1) await shot('hud', 'the bars under the map, the Dharma wheel under them');
  }
  await E(() => document.documentElement.style.setProperty('--hud', '1'));
  await frames(3);          // the buttons are placed again for 100 % on the next frame (a frame takes seconds on a slow runner)

  // ------------------------------------------------------------ 3. people's heights: no spear in it
  const heights = await E(() => Object.fromEntries([...window.__preview.game._game.npcs.values()].map((n) => [n.npcId, +(n.height || 0).toFixed(2)])));
  check('the armoury master is a man of 1.6-2.1 m (his spear not counted), the others too', Object.values(heights).every((h) => h > 1.5 && h < 2.1), heights);
  const tag = await E(() => {
    const g = window.__preview.game._game; const n = g.npcs.get('npc_o_armoury_master'); if (!n || !n.rig) return null;
    const head = n.rig.bones['DEF-spine.006']; const v = head.getWorldPosition(head.position.clone());
    return +(g.headOf(n).y - v.y).toFixed(2);
  });
  check('the armoury master\'s name tag is close over his head (< 0.45 m over the head bone)', tag !== null && tag < 0.45, tag);

  // ------------------------------------------------------------ 4. phone: what he carries and the prompt clear of the buttons
  if (name === 'phone') {
    const boxes = await E(() => {
      const r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, n: e.className.split(' ')[0] + (e.dataset.hc ? ':' + e.dataset.hc : '') }; };
      // what he carries is a chip in the status (top left); the mission's prompt is the context button (test_hud.mjs checks every context)
      const info = [...document.querySelectorAll('.hc-status .g-carry.on, #hero-ui .hc-btn.on[data-hc="context"]')].map(r);
      const ctl = [...document.querySelectorAll('#hero-ui .hc-btn.on:not([data-hc="context"]), #hero-ui .hc-bars, .g-dharma.on, #minimap, .ui-pausebtn, .hc-stick')].map(r);
      return { info, ctl };
    });
    const hits = []; for (const a of boxes.info) for (const c of boxes.ctl) if (overlap(a, c)) hits.push(`${a.n} on ${c.n}`);
    check('phone: the carry chip (and the context button, when there is one) are on screen and overlap no button, the bars or the map', boxes.info.length >= 1 && hits.length === 0 && boxes.info.every((a) => a.l >= 0 && a.r <= vpW && a.t >= 0), { hits, info: boxes.info });
  }

  // ------------------------------------------------------------ 2. walk and talk: he walks at the side, not in the view
  if (name === 'desktop') {
    const start = await E(() => { const s = window.__preview.state(); return { x: s.x_km, y: s.y_km }; });
    const samples = [];
    console.log('INFO the walk begins', JSON.stringify(await E(() => { const g = window.__preview.game._game, n = g.npcs.get('npc_o_armoury_master'), h = g.heroF0(); return { apart: +Math.hypot(n.pos.x - h.x, n.pos.z - h.z).toFixed(1), task: n.task, trail: g.trail.length, at: n.trailAt }; })));
    await page.keyboard.down('KeyW');
    for (let i = 0; i < 400 && samples.length < 6; i++) {
      await frames(2);
      const s = await E((st) => {
        const P = window.__preview, g = P.game._game, n = g.npcs.get('npc_o_armoury_master'); const s = P.state();
        const moved = Math.hypot(s.x_km - st.x, s.y_km - st.y) * 1000;
        if (!n) return { moved, none: true };
        // the master's distance from the line camera -> hero (ground plane), and whether he is between them
        const cam = P.three.camera.position, hero = g.state.pos, m = g.sceneOf(n.pos);
        const dx = hero.x - cam.x, dz = hero.z - cam.z, L = Math.hypot(dx, dz) || 1;
        const t = ((m.x - cam.x) * dx + (m.z - cam.z) * dz) / (L * L);
        const off = Math.abs((m.x - cam.x) * dz - (m.z - cam.z) * dx) / L;
        return { moved: +moved.toFixed(1), between: t > 0 && t < 1, off: +off.toFixed(2), toHero: +Math.hypot(m.x - hero.x, m.z - hero.z).toFixed(2), speed: +s.speed.toFixed(2) };
      }, start);
      if (s.none) break;
      if (s.moved > 4 + samples.length * 1.5) samples.push(s);
    }
    await shot('walk_and_talk', 'walking the bows to the range: the armoury master beside the hero, the view clear');
    await page.keyboard.up('KeyW');
    const inView = samples.filter((s) => s.between && s.off < 0.7);
    check('walk and talk: the armoury master is not between the camera and the hero while the hero walks', samples.length >= 4 && inView.length === 0, samples);
    // (he begins some 6 m off, where the scene before left him, and has caught up by the hero's seventh metre)
    const later = samples.filter((s) => s.moved > 7);
    check('walk and talk: he catches up and keeps up (within 3 m of the hero)', later.length >= 3 && later.every((s) => s.toHero < 3), samples.map((s) => [s.moved, s.toHero]));

    // pause and back (Esc), as a player checks the menu
    await page.keyboard.press('Escape'); await sleep(800);
    const pm = await E(() => window.__preview.ui.mode());
    await shot('pause', 'the pause menu over the walk');
    await page.keyboard.press('Escape'); await sleep(800); await frames(2);
    check('Esc pauses and Esc again goes back to play', pm === 'pause' && (await E(() => window.__preview.ui.mode())) === 'play', pm);
  } else await shot('play', 'phone in play: the Dharma wheel top left, the bars under the map');

  check('no page errors', R.errors.length === 0, R.errors.slice(0, 5));
  await ctx.close();
}

try {
  if (!ONLY || ONLY === 'desktop') await run('desktop', { viewport: { width: 1280, height: 720 } }, '?q=low');
  if (!ONLY || ONLY === 'phone') await run('phone', { ...playwright.devices['Pixel 7 landscape'] }, '?q=low');
} catch (e) { failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e); }
report.passed = !failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
console.log(failed ? 'PLAYTEST: FAILED' : 'PLAYTEST: ALL PASSED');
process.exit(failed ? 1 : 0);
