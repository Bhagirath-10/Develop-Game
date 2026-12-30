// Guide with the world (docs/design/18-gta-research.md HUD2, CU9; src/ui/guidance.js, src/game/guide.js):
//   desktop (keyboard):
//   - Settings > Guide is Path by default; Path draws the gold line on the radar, Wind and Clues do not
//   - Wind: Y sends a gust the way of the radar's route to the objective: the grass's gust band runs that way, the
//     leaves blow that way (metres along, little across); Y does nothing in Path mode; with nowhere to go, "The wind is still"
//   - Birds: within 80 m of a hidden thing (a star stone, ...) a flock lifts off near the hero, flies to it and circles
//     it; none from far off; the same thing not again at once
//   - Smoke: a column of smoke over a chance meeting with no plume of its own, gone once the hero gets there
//   - Clues: a short spoken line under the objective (12 words at most, no metres, no ids), the metres hidden, the radar
//     and the map show a circle with the place in it (not at its middle), the world's beam only when close; in Hindi too;
//     the "Next" line of free roam gets its clue as well
//   phone (touch, 800x360 and 640x360):
//   - the Settings row (Guide: Path / Wind / Clues) turned with its arrow, in English and Hindi, nothing overlaps
//   - Wind: the hint says "Swipe up" (no key letters), a swipe up on the right half sends the gust
//   - Clues: the clue line in the HUD at 640x360 and 800x360: on screen, no two HUD pieces overlap
//   node preview/test_guide.mjs            (after: npm run build)
// Env: GUIDE_PARTS=desktop,phone.  Writes preview/out/guide/report.json and pictures; exits 1 on a failed check or a
// page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('GUIDE_PARTS', ['desktop', 'phone']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'guide');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PARTS = new Set((process.env.GUIDE_PARTS || 'desktop,phone').split(','));
const SLOW = process.env.CI ? 3 : 1;
const report = { started: new Date().toISOString(), runs: {} };
let failed = false, passes = 0, fails = 0;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

// ---- in the page: the HUD's boxes (as test_hudmode.mjs measures them, with the clue line): overlaps, off screen
function measure() {
  const W = innerWidth, H = innerHeight;
  const SKIP = '#foe-warn, .hm-dot, .hc-safe, .hc-focus, .hc-flash, .g-vignette, .g-letterbox, .g-screen, .g-card, .g-chapter, .g-reticle, .hc-ring, .hc-mark, .hc-bubble, .label, .perf-box';
  const CONT = '#game-ui, #hero-ui, .g-bottom, .g-top, .g-right, .g-toast, .g-feed, .g-timers, .hc-touch, .g-touch, .hc-status, .hc-rail, .hc-tray, .g-choices';
  const LEAF = '.g-clue, .hm-strip, .g-objective, .g-next, .gg-how, .g-jobstat, .g-hint, .g-warning, .g-toastline, .g-timers > div, .g-sub, .g-choice, .g-bigtitle, .g-prompt, .hc-prompt, .g-archery, .g-carry, .g-dharma, .hc-wpn, .g-feedline, .hc-btn, .g-tbtn, .hc-panel, .hc-wheel, .g-heat, .g-lang, .pt-chip, .pt-panel, .g-teaser, .g-jobcard, .hc-stick, .hc-bars';
  const shown = (e) => {
    if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    for (let p = e; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (parseFloat(cs.opacity) < 0.05) return false; }
    return true;
  };
  const name = (e) => (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).filter((c) => !/^(on|lit|down|new|up|big|hm-f|hm-off)$/.test(c)).join('.') : e.tagName.toLowerCase()) + (e.dataset.hc ? `[${e.dataset.hc}]` : '');
  const cand = new Set();
  for (const s of ['#minimap', '.ui-pausebtn']) for (const e of document.querySelectorAll(s)) cand.add(e);
  for (const root of [document.getElementById('game-ui'), document.getElementById('hero-ui')]) {
    if (!root) continue;
    for (const e of root.querySelectorAll('*')) {
      if (e.closest(SKIP) || e.matches(CONT)) continue;
      const up = e.parentElement && e.parentElement.closest(LEAF); if (up && root.contains(up)) continue;
      if (e.matches(LEAF) || getComputedStyle(e).position === 'fixed') cand.add(e);
    }
  }
  const boxes = [];
  for (const e of cand) { if (!shown(e)) continue; const r = e.getBoundingClientRect(); boxes.push({ n: name(e), l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), text: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40), el: e }); }
  const hits = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j]; if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l), oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (ox > 1 && oy > 1) hits.push(`${a.n} "${a.text.slice(0, 20)}" x ${b.n} "${b.text.slice(0, 20)}" (${ox}x${oy})`);
  }
  const off = boxes.filter((b) => b.l < -0.5 || b.t < -0.5 || b.r > W + 0.5 || b.b > H + 0.5).map((b) => `${b.n} [${b.l},${b.t},${b.r},${b.b}]`);
  return { W, H, boxes: boxes.map(({ el, ...b }) => b), hits, off };
}
// ---- in the page: the radar's pixels of the gold GPS line's colour (#ffbf2e, radar_draw.js)
function goldPixels() {
  const cv = document.getElementById('minimap'); if (!cv) return -1;
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 255) < 7 && Math.abs(d[i + 1] - 191) < 7 && Math.abs(d[i + 2] - 46) < 7) n++;
  return n;
}

async function run(name, opts) {
  const R = { checks: [], errors: [], console: [], shots: [] };
  report.runs[name] = R;
  const touch = name === 'phone';
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (ok) passes++; else { fails++; failed = true; } console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(300000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const E = (fn, a) => page.evaluate(fn, a);
  await page.goto(`http://127.0.0.1:${port}/?q=${touch ? 'phone' : 'low'}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 });
  const err0 = await E(() => window.__preview.errors.slice());
  check('page loaded', err0.length === 0 && (await E(() => !!window.__preview.guide)), err0);
  if (err0.length) { await ctx.close(); return; }
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const shot = async (file, note) => { if ((await E(() => window.__preview.ui.mode())) === 'play') await frames(2); else await sleep(1200); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); step(path.basename(f)); };
  const GD = (k, ...a) => E(([kk, aa]) => window.__preview.guide[kk](...aa), [k, a]);
  const setG = async (m) => { await E((x) => window.__preview.ui.profiles.setSetting('guidance', x), m); await frames(2); };
  // (given at least 80 frames, 20 s of play, whatever the machine takes to draw them: a runner drew one in 12 s)
  const until = async (what, fn, ms = 60000) => {
    const f0 = await E(() => window.__preview.frames), end = Date.now() + ms * SLOW, last = end + 1200000;
    for (;;) { let v = null; try { v = await fn(); } catch { v = null; } if (v) return v; if (Date.now() > last || (Date.now() > end && (await E(() => window.__preview.frames)) - f0 >= 80)) { check(what, false); return null; } await frames(1); }
  };
  // free roam, no mission running (a test browser starts at the first mission's giver)
  await E(() => { const g = window.__preview.game._game; try { g.runner.dialogue.stopAll(); if (g.runner.state === 'stage') g.runner.quit(); } catch { /* none */ } g.hud.failScreen(null); g.failInfo = null; g.setHour(11); });
  await E(() => { const P = window.__preview; const s = P.state(); window.__home = { x: s.x_km, y: s.y_km }; });
  // a made-up objective at a place (km): its line and its blip, as a mission sets them
  const objective = (km, text = 'Go to the well') => E(([k, t]) => { const g = window.__preview.game._game; g.hud.setObjective(t, 'test'); g.hud.setBlip('t:obj', { pos: { x: k.x, y: k.y }, kind: 'objective' }); }, [km, text]);
  const noObjective = () => E(() => { const g = window.__preview.game._game; g.hud.setObjective(null); g.hud.clearBlip('t:obj'); });
  const goKm = async (km, deg = null) => { await E(([k, d]) => { const P = window.__preview; P.teleportKm(k.x, k.y); if (d !== null) P.face(d); P.setView('follow'); }, [km, deg]); await frames(4); };
  const heroKm = async () => { const s = await E(() => window.__preview.state()); return { x: s.x_km, y: s.y_km }; };
  const bearing = (a, b) => (Math.atan2(b.x - a.x, b.y - a.y) * 180 / Math.PI + 360) % 360;
  const angDiff = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
  const WELL = { x: 8.9910, y: 9.1806 };          // the well of the market square (curio_spots.js, a star stone there)

  check('Settings > Guide is Path by default', (await GD('mode')) === 'path' && (await E(() => document.body.dataset.guidance)) === 'path' && (await E(() => window.__preview.ui.settings().guidance)) === 'path');

  if (!touch) {
    // ---------------------------------------------------------------- Path: the gold line; Wind and Clues: none
    step('path');
    await E(() => window.__preview.curio && window.__preview.curio.reset && window.__preview.curio.reset());
    const T = { x: WELL.x + 0.03, y: WELL.y + 0.11 };              // a target ~110 m north of the well, in the market streets
    await goKm({ x: T.x - 0.12, y: T.y - 0.05 }, 60);
    await objective(T);
    await E(() => window.__preview.radar.planNow(4000)); await frames(3);
    const pg = await E(goldPixels);
    const rs = await E(() => window.__preview.radar.state());
    check('Path: the radar plans a route and draws the gold line', !!rs.route && rs.route.length >= 2 && pg > 150, { gold: pg, route: rs.route && rs.route.length, target: rs.target });
    await shot('path_radar', 'Path (the default): the gold line on the radar');
    await setG('wind'); await frames(3);
    const wg = await E(goldPixels);
    check('Wind: no gold line on the radar (the route is still planned)', wg < 20 && !!(await E(() => window.__preview.radar.state().route)), { gold: wg });
    // ---------------------------------------------------------------- Wind: Y sends the gust along the route
    step('wind');
    await E(() => window.__preview.radar.planNow(4000)); await frames(2);
    const me = await heroKm();
    const rt = (await E(() => window.__preview.radar.state())).route;
    // the route's way 25 m on from the hero
    let left = 0.025, prev = me, aim = rt[rt.length - 1];
    for (let i = 1; i < rt.length; i++) { const seg = Math.hypot(rt[i].x - prev.x, rt[i].y - prev.y); if (seg >= left) { aim = { x: prev.x + (rt[i].x - prev.x) * left / seg, y: prev.y + (rt[i].y - prev.y) * left / seg }; break; } left -= seg; prev = rt[i]; }
    // the camera looks the way the wind will blow (the picture)
    await E((d) => window.__preview.face(d), bearing(me, aim)); await frames(3);
    await page.keyboard.press('KeyY'); await frames(2);
    const lg = await GD('lastGust');
    check('Wind: Y sends a gust', !!lg && lg.ok && lg.src === 'key', lg);
    if (lg && lg.ok) {
      check('Wind: the gust blows the way of the route (within 12°)', lg.via === 'route' && angDiff(lg.bearing, bearing(me, aim)) < 12, { gust: lg.bearing, route: Math.round(bearing(me, aim)), straight: Math.round(bearing(me, T)) });
      check('Wind: the gust points toward the objective (within 80°)', angDiff(lg.bearing, bearing(me, T)) < 80, { gust: lg.bearing, straight: Math.round(bearing(me, T)) });
      const gr = await GD('grass');
      check('Wind: the grass bends in a band that runs the gust\'s way', !!gr && gr.k > 0.2 && Math.abs(gr.x - lg.dir.x) < 0.01 && Math.abs(gr.z + lg.dir.y) < 0.01, gr);
      const dr = await until('Wind: the leaves are blown', async () => { const g = await GD('gusting'); return g && g.drift && g.drift.n > 5 && g.drift.along > 3 ? g : null; }, 40000);
      if (dr) await page.screenshot({ path: path.join(OUT, `${name}_wind_gust.png`) });           // (at once: the gust lasts a few frames on a slow computer)
      if (dr) check('Wind: the leaves go the gust\'s way (metres along, little across)', dr.drift.along > 3 && Math.abs(dr.drift.across) < dr.drift.along * 0.6 && dr.visible, dr);
      R.shots.push({ file: `out/guide/${name}_wind_gust.png`, note: 'Wind: Y sends a gust; leaves and dust blow the way to go' });
      await until('Wind: the gust dies down', async () => !(await GD('gusting')), 40000);
      const g2 = await GD('grass');
      check('Wind: at rest the grass has no gust', !g2 || g2.k === 0, g2);
    }
    await page.keyboard.press('KeyY'); await frames(2);
    // nowhere to go: the wind is still
    await noObjective(); await frames(2);
    await E(() => { const g = window.__preview.game._game; g._nextSave = g.campaign; g.campaign = null; });       // (no story "Next" either)
    await E(() => { window.__toasts = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && n.classList.contains('g-toastline')) window.__toasts.push(n.textContent); }).observe(document.body, { childList: true, subtree: true }); });
    // the gust's pause is in game seconds (a slow runner's frame is a quarter second of play, whatever its length)
    for (let i = 0; i < 100 && (await GD('cool')) > 0; i++) await frames(1);
    await page.keyboard.press('KeyY'); await frames(3);
    const still = await GD('lastGust'); const toasts = await E(() => window.__toasts.slice());
    check('Wind: with nowhere to go, "The wind is still"', !!still && !still.ok && still.why === 'none' && toasts.includes('The wind is still'), { still, toasts });
    await E(() => { const g = window.__preview.game._game; g.campaign = g._nextSave; });
    // Path mode: Y does nothing
    await setG('path'); await objective(T); await sleep(1400); await page.keyboard.press('KeyY'); await frames(2);
    const pm = await GD('lastGust');
    check('Path: Y sends no gust', !!pm && !pm.ok && pm.why === 'mode', pm);

    // ---------------------------------------------------------------- Birds: toward a hidden thing within 80 m
    step('birds');
    await noObjective();
    await GD('birds', false); await GD('forget');
    await goKm({ x: WELL.x - 0.055, y: WELL.y - 0.02 }, 70); await frames(3);
    const hid = await GD('hidden');
    const near = hid.filter((h) => h.d <= 80 && h.d >= 14);
    check('Birds: hidden things are known (stones, animals, the suta)', hid.length >= 20, hid.slice(0, 4));
    // (on and a look in one go: no frame between that could send the flock first)
    const key = await E(() => { const G = window.__preview.guide; G.birds(true); return G.look(); });
    check('Birds: within 80 m of a hidden thing a flock lifts off', !!key && near.some((h) => h.key === key), { key, near: near.slice(0, 4) });
    if (key) {
      const th = hid.find((h) => h.key === key);
      await E((d) => { window.__preview.face(d); window.__preview.hero._h.state.camPitch = 0.1; }, bearing(await heroKm(), th)); await frames(2);
      const f1 = await until('Birds: the flock is in the air', async () => { const f = await GD('flock'); return f && f.up > 2.5 ? f : null; }, 30000);
      if (f1) check('Birds: 5-7 birds, drawn, up off the ground', f1.count >= 5 && f1.count <= 7 && f1.visible, f1);
      await shot('birds_lift', 'Birds: a flock lifts off toward a hidden star stone');
      const f2 = await until('Birds: the flock reaches the hidden thing and circles it', async () => { const f = await GD('flock'); const l = await GD('lastFlock'); return (f && f.phase === 'circle') || (!f && l && l.closest !== undefined) ? (f || l) : null; }, 90000);
      if (f2) check('Birds: they fly to it (within 9 m of it)', (f2.closest ?? 99) < 9, f2);
      // (it circles 5.5 s and flies off 3 s of play: counted in frames, a slow runner's frame is 0.25 s of play)
      let fl = await GD('flock'); for (let i = 0; i < 250 && fl; i++) { await frames(1); fl = await GD('flock'); }
      check('Birds: the flock goes', !fl, fl);
      const again = await GD('look'); await GD('endFlock');
      check('Birds: not the same thing again at once', again !== key, { again, key });
    }
    await GD('forget');
    await goKm({ x: 8.86, y: 9.06 }, 0);
    const far = (await GD('hidden')).filter((h) => h.d <= 80);
    await GD('endFlock');
    const none = await GD('look');
    check('Birds: none far from every hidden thing', far.length > 0 || none === null, { none, far: far.slice(0, 2) });
    await GD('birds', false);

    // ---------------------------------------------------------------- Smoke over a chance meeting
    step('smoke');
    await goKm({ x: WELL.x - 0.03, y: WELL.y - 0.08 }, 0);
    const enc = await E(() => { const e = window.__preview.game.encounters(); if (!e) return null; for (const id of e.ids()) { const r = e.force(id); if (!r) continue; const s = e.state(); if (s.live && !s.live.plume) return { id, s: s.live }; e.finish(); } return null; });
    check('Smoke: a chance meeting without a plume of its own starts', !!enc, enc);
    if (enc) {
      const sm = await until('Smoke: a column of smoke rises over it', async () => { const s = await GD('smoke'); return s && s.k > 0.6 ? s : null; }, 40000);
      if (sm) {
        const L = await E(() => window.__preview.game.encounters().state().live);
        const live = await E(() => { const g = window.__preview.game._game; const L = g.encounters.live; return g.f0ToKm(L.at); });
        check('Smoke: the column stands by the meeting (within 12 m)', Math.hypot(sm.km.x - live.x, sm.km.y - live.y) * 1000 < 12 && L.phase === 'cue', { sm, live, phase: L.phase });
        // (the picture: from the open side of the meeting, looking at it, a little up)
        await E(() => { const e = window.__preview.game.encounters(); e.away(70); e.look(); window.__preview.hero._h.state.camPitch = 0.1; }); await frames(4);
        await shot('smoke_column', 'Smoke: a column over a chance meeting on the road');
      }
      await E(() => window.__preview.game.encounters().goTo()); await frames(4);
      // (it fades over 5 s of the game: 20 frames and more, and a slow runner drew one in 12 s here)
      const f0 = await E(() => window.__preview.frames); let gone = null;
      for (const end = Date.now() + 1200000; Date.now() < end;) { gone = !(await GD('smoke')); if (gone || (await E(() => window.__preview.frames)) - f0 > 80) break; await frames(1); }
      const met = await E(() => { const s = window.__preview.game.encounters().state(); return { live: s.live && { phase: s.live.phase, dist: s.live.dist }, end: s.lastEnd }; });
      check('Smoke: it goes once the hero is there', gone, { met, smoke: await GD('smoke') });
      await E(() => window.__preview.game.encounters().finish()); await frames(2);
    }

    // ---------------------------------------------------------------- Clues
    step('clues');
    await setG('clues');
    await goKm({ x: T.x - 0.2, y: T.y - 0.12 }, 50);
    await objective(T);
    await GD('step'); await frames(3); await GD('step');
    const cl = await until('Clues: a clue line under the objective', async () => { const c = await GD('clue'); return c && c.on && c.shown && c.text ? c : null; }, 20000);
    if (cl) {
      const w = cl.text.split(/\s+/).length;
      check('Clues: the clue is short and plain (≤12 words, no metres, no ids)', w <= 12 && !/\d/.test(cl.text) && !/(npc|loc|item)_/.test(cl.text) && /^[A-Z]/.test(cl.text), cl.text);
      const dd = await E(() => { const d = document.querySelector('.g-objective .d'); return d ? getComputedStyle(d).display : 'none'; });
      check('Clues: no metres on the objective line', dd === 'none', dd);
    }
    const ar = await GD('area', 'objective', T.x, T.y);
    check('Clues: a circle round the place, the place inside it but not at its middle', !!ar && Math.hypot(ar.x - T.x, ar.y - T.y) * 1000 > 10 && Math.hypot(ar.x - T.x, ar.y - T.y) < ar.r, ar);
    const cg = await E(goldPixels);
    check('Clues: no gold line on the radar', cg < 20, { gold: cg });
    await frames(3);
    check('Clues: no beam over the objective from afar', !(await GD('marker', 't:obj')));
    await shot('clues_hud', 'Clues: a spoken hint under the objective; a circle on the radar');
    // samples of the clue from round the town: short, no ids
    const samples = [];
    for (const [dx, dy] of [[-0.3, 0], [0.2, -0.25], [0, 0.4], [0.5, 0.1], [-0.15, -0.35], [0.03, 0.03]]) samples.push(await GD('clueFor', T.x, T.y, T.x + dx, T.y + dy, 'en'));
    const bad = samples.filter((s) => !s || s.split(/\s+/).length > 12 || /undefined|null|_|\{/.test(s));
    check('Clues: lines from round the town are short and whole', bad.length === 0, { samples, bad });
    check('Clues: a landmark or a tree names the way in most lines', samples.filter((s) => / of | past | across | through /.test(s)).length >= 3, samples);
    // the pause map: the circle (a picture)
    await page.keyboard.press('KeyM'); await sleep(1500);
    const onMap = await E(() => window.__preview.ui.mode());
    check('Clues: the pause map opens', onMap !== 'play', onMap);
    await shot('clues_map', 'Clues: the map shows a circle, not a pin');
    await page.keyboard.press('Escape'); await sleep(500); if ((await E(() => window.__preview.ui.mode())) !== 'play') { await page.keyboard.press('Escape'); await sleep(500); }
    await frames(2);
    // close: the real pin and the beam come back
    await goKm({ x: T.x - 0.012, y: T.y }, 90); await frames(4);
    check('Clues: close by, the true pin comes back (no circle)', (await GD('area', 'objective', T.x, T.y)) === null);
    await until('Clues: close by, the beam over the objective comes back', async () => GD('marker', 't:obj'), 20000);
    // Hindi
    await goKm({ x: T.x - 0.2, y: T.y - 0.12 }, 50);
    await E(() => window.__preview.ui.profiles.setSetting('language', 'hi')); await frames(2); await GD('step');
    const ch = await GD('clue');
    check('Clues: in Hindi the clue is Hindi', !!ch && /[ऀ-ॿ]/.test(ch.text) && !/[A-Za-z]{3}/.test(ch.text), ch && ch.text);
    await shot('clues_hindi', 'Clues in Hindi');
    await E(() => window.__preview.ui.profiles.setSetting('language', 'en')); await frames(2);
    // the "Next" line of free roam
    await noObjective(); await goKm(await E(() => window.__home), 0); await frames(6); await GD('step');
    const cn = await GD('clue');
    const nextOn = await E(() => document.querySelector('.g-next') && document.querySelector('.g-next').classList.contains('on'));
    check('Clues: in free roam the "Next" line gets a clue too', !nextOn || (cn.on && cn.target && cn.target.line === 'next' && !!cn.text), { nextOn, cn });
    await setG('path'); await frames(2); await GD('step');
    check('Path: no clue line', !(await GD('clue')).on);
  }

  if (touch) {
    // ---------------------------------------------------------------- the Settings row on a phone
    step('settings');
    for (const [w, h] of [[800, 360], [640, 360]]) {
      await page.setViewportSize({ width: w, height: h }); await frames(2);
      const pb = await E(() => { const b = document.querySelector('.ui-pausebtn'); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await page.touchscreen.tap(pb.x, pb.y); await sleep(500);
      await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 30000 });
      await page.tap('[data-ui="settings"]'); await sleep(400);
      await page.waitForSelector('[data-ui="set_guidance"]', { timeout: 30000 });
      await page.locator('[data-ui="set_guidance"]').scrollIntoViewIfNeeded(); await sleep(300);
      const row = await E(() => { const r = document.querySelector('[data-ui="set_guidance"]'); const b = r.getBoundingClientRect(); return { label: r.querySelector('.set-label').textContent, value: r.querySelector('b').textContent, w: Math.round(b.width), right: Math.round(b.right), arrows: [...r.querySelectorAll('.arr')].map((a) => Math.round(a.getBoundingClientRect().width)) }; });
      check(`Settings ${w}x${h}: the Guide row reads Guide: Path`, row.label === 'Guide' && row.value === 'Path' && row.right <= w, row);
      if (w === 640) {
        await page.locator('[data-ui="set_guidance"] .arr[data-d="1"]').tap(); await sleep(300);
        const v = await E(() => document.querySelector('[data-ui="set_guidance"] b').textContent);
        check('Settings: the arrow turns it to Wind', v === 'Wind' && (await E(() => document.body.dataset.guidance)) === 'wind', v);
        const note = await E(() => document.querySelector('.set-note').textContent);
        check('Settings: the row\'s note is short and has no key letters', note.split(/\s+/).length <= 12 && !/\bY\b/.test(note), note);
        await shot('settings_640', 'Settings > Guide on a phone (640x360)');
        await E(() => window.__preview.ui.profiles.setSetting('language', 'hi')); await sleep(400);
        await page.locator('[data-ui="set_guidance"]').scrollIntoViewIfNeeded(); await sleep(300);
        const hi = await E(() => { const r = document.querySelector('[data-ui="set_guidance"]'); return { label: r.querySelector('.set-label').textContent, value: r.querySelector('b').textContent }; });
        check('Settings in Hindi: राह: वायु', hi.label === 'राह' && hi.value === 'वायु', hi);
        await shot('settings_640_hi', 'Settings > Guide in Hindi (640x360)');
        await E(() => window.__preview.ui.profiles.setSetting('language', 'en')); await sleep(300);
      }
      await page.keyboard.press('Escape'); await sleep(300); await page.keyboard.press('Escape'); await sleep(300);
      if ((await E(() => window.__preview.ui.mode())) !== 'play') await E(() => window.__preview.ui.skipToPlay());
      await frames(2);
    }
    await page.setViewportSize({ width: 800, height: 360 }); await frames(3);
    // ---------------------------------------------------------------- Wind: the hint, the swipe up
    step('swipe');
    await setG('wind');
    const T = { x: WELL.x + 0.03, y: WELL.y + 0.11 };
    await goKm({ x: T.x - 0.12, y: T.y - 0.05 }, 60);
    await objective(T); await E(() => window.__preview.radar.planNow(4000)); await GD('step'); await frames(2);
    const hint = await E(() => window.__preview.game._game.hud.lastHint);
    check('Wind on a phone: the hint says swipe up (no key letters)', hint === 'Swipe up for the wind', hint);
    const cdp = await ctx.newCDPSession(page);
    const W = 800, H = 360;
    const at = { x: Math.round(W * 0.6), y: Math.round(H * 0.62) };
    const onCanvas = await E((p) => { const e = document.elementFromPoint(p.x, p.y); return e && e.tagName === 'CANVAS'; }, at);
    check('the swipe starts on the 3D view (no button under it)', onCanvas, at);
    // (a flick of 0.2 s by the touches' own times: on a slow software-drawn page each event waits a frame to be handled)
    const flick = async (x, y, id) => {
      const t = Date.now() / 1000;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id }], timestamp: t });
      for (let i = 1; i <= 3; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i, y: y - i * 45, id }], timestamp: t + i * 0.05 });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: t + 0.2 });
    };
    await flick(at.x, at.y, 3);
    await frames(3);
    const sg = await GD('lastGust');
    check('Wind on a phone: a swipe up on the right half sends the gust', !!sg && sg.ok && sg.src === 'swipe', { sg, look: await E(() => window.__preview.hero._h.ui.lastLook || null) });
    await frames(6);
    await shot('wind_swipe', 'Wind on a phone: a swipe up sends the gust');
    // a swipe on the left half (the stick) does not
    await sleep(1500);
    const before = await GD('lastGust');
    await flick(160, 250, 4);
    await frames(3);
    const after = await GD('lastGust');
    check('a swipe up on the left half (the stick) sends no gust', JSON.stringify(after) === JSON.stringify(before), { before, after });
    // ---------------------------------------------------------------- Clues: the line in the HUD, nothing overlaps
    step('clues');
    await setG('clues');
    await E((m) => { window.__m = new Function(`return (${m})()`); }, measure.toString());
    for (const lang of ['en', 'hi']) {
      await E((l) => window.__preview.ui.profiles.setSetting('language', l), lang); await frames(2);
      for (const [w, h] of [[800, 360], [640, 360]]) {
        await page.setViewportSize({ width: w, height: h }); await frames(3); await GD('step'); await frames(2);
        const c = await GD('clue');
        const m = await E(() => window.__m());
        const box = m.boxes.find((b) => b.n.includes('g-clue'));
        check(`Clues ${lang} ${w}x${h}: the clue line shows`, !!c.on && !!box, { c, box });
        check(`Clues ${lang} ${w}x${h}: no two HUD pieces overlap`, m.hits.length === 0, m.hits);
        check(`Clues ${lang} ${w}x${h}: every piece on the screen`, m.off.length === 0, m.off);
        await shot(`clues_${lang}_${w}x${h}`, `Clues on a phone (${lang}, ${w}x${h})`);
      }
    }
    await E(() => window.__preview.ui.profiles.setSetting('language', 'en'));
  }

  const errs = await E(() => window.__preview.errors.slice());
  check('no page errors', !R.errors.length && !errs.length, { page: R.errors.slice(0, 3), game: errs.slice(0, 3) });
  await ctx.close();
}

try {
  if (PARTS.has('desktop')) await run('desktop', { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  if (PARTS.has('phone')) {
    const ua = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
    await run('phone', { viewport: { width: 800, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: ua });
  }
} catch (e) { console.log('FAIL test crashed', e); failed = true; fails++; }
report.passes = passes; report.fails = fails;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(`${failed ? 'FAILED' : 'PASSED'}: ${passes} passed, ${fails} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
