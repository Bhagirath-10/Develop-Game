// The three wanderer missions of the GTA wave (game/missions/side_w_old_charioteer, side_w_snake_catcher,
// side_w_midwife) in free roam: with the story at chapter 3 they come up on the map as side blips of their own (blue
// "?") inside their hours, and not outside them; walking into one offers it, and taking the offer starts it.
// Playing them to the end is the all-missions test (test_all_missions.mjs, MISSIONS=<ids>).
//   cd preview && npm run build && node test_missions.mjs
// Pictures: preview/out/missions_gta/*.png.  Exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'missions_gta');
fs.mkdirSync(OUT, { recursive: true });
const Q = process.env.MISSION_Q || 'low';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const check = (name, ok, detail) => { if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };

const NEW = [
  { id: 'side_w_old_charioteer', hour: 10, place: 'loc_royal_stables' },
  { id: 'side_w_snake_catcher', hour: 10, place: 'loc_shmashana_woodpile' },
  { id: 'side_w_midwife', hour: 20, place: 'loc_suta_quarter' },
];

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => errors.push('page: ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(`http://127.0.0.1:${port}/?q=${Q}&draw=demand&title=0&events=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, arg) => page.evaluate(fn, arg);
  check('page loaded', (await E(() => window.__preview.errors.length)) === 0, await E(() => window.__preview.errors));
  const draw = async (k = 2) => { await E((n) => window.__preview.draw(n), k); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { timeout: 240000 }); };
  const shot = async (file) => { await draw(2); await sleep(600); await page.screenshot({ path: path.join(OUT, file), timeout: 300000 }); console.log('  picture', file); };
  const cam = () => E(() => window.__preview.game.campaign().state());
  const sideBlips = async () => (await cam()).blips.filter((b) => b.kind === 'side').map((b) => b.mission);

  // the story at chapter 3 (chapters 1-2 counted as done), the first mission of the page ended
  await E(() => { const g = window.__preview.game._game; if (g.runner.busy) g.runner.quit(); });
  await E(() => window.__preview.game.campaign().jumpToChapter(3));
  const st0 = await cam();
  check('chapter 3 checkpoint', st0.chapter === 3, { chapter: st0.chapter, next: st0.next });
  const metaOk = await E((ids) => ids.map((id) => { const m = window.__preview.game._game.campaign.meta(id); return m ? { id, kind: m.kind, place: m.place } : { id, missing: true }; }), NEW.map((n) => n.id));
  check('the three missions are in the menu data as wanderers with a place', metaOk.every((m) => m.kind === 'wanderer' && m.place), metaOk);

  for (const n of NEW) {
    // inside the hours: a side blip of its own; outside: none
    await E((h) => window.__preview.game.campaign().setHour(h), n.hour);
    let got = [];
    for (let k = 0; k < 30; k++) { await E(() => window.__preview.game.campaign().tick(1)); got = await sideBlips(); if (got.includes(n.id)) break; await sleep(300); }
    check(`${n.id}: a side blip in free roam at ${n.hour}:00`, got.includes(n.id), got);
    await E((h) => window.__preview.game.campaign().setHour(h), (n.hour + 12) % 24);
    let gone = false;
    for (let k = 0; k < 20 && !gone; k++) { await E(() => window.__preview.game.campaign().tick(1)); gone = !(await sideBlips()).includes(n.id); if (!gone) await sleep(300); }
    check(`${n.id}: no blip outside its hours`, gone);
    // back in its hours, walk into it: it is offered, and accepting starts it
    await E((h) => window.__preview.game.campaign().setHour(h), n.hour);
    for (let k = 0; k < 20; k++) { await E(() => window.__preview.game.campaign().tick(1)); if ((await sideBlips()).includes(n.id)) break; await sleep(300); }
    await E((p) => window.__preview.game.teleport(p, 30), n.place);
    await E(() => window.__preview.game.campaign().tick(1));
    await E((p) => window.__preview.game.teleport(p, 1.5), n.place);
    let offered = null;
    for (let k = 0; k < 30 && offered !== n.id; k++) { await E(() => window.__preview.game.campaign().tick(0.5)); offered = await E(() => window.__preview.game._game.triggers.offered); if (offered !== n.id) await sleep(300); }
    check(`${n.id}: offered when the player walks into it`, offered === n.id, { offered });
    // the prompt is set as frames are drawn (game.updatePrompt); just after a quit the input is locked for a moment
    let prompt = '';
    for (let k = 0; k < 10 && !prompt; k++) { await draw(1); prompt = await E(() => window.__preview.game._game.hud.lastPrompt || ''); if (!prompt) await sleep(500); }
    const title = await E((id) => window.__preview.game._game.text(window.__preview.game._game.triggers.missions[id].title), n.id);
    check(`${n.id}: the start prompt names it ("${title}")`, prompt.includes(title), prompt);
    if (n.id === 'side_w_old_charioteer') await shot('side_blip_offer.png');
    const started = await E((id) => window.__preview.game._game.triggers.accept(id), n.id);
    let stage = null;
    for (let k = 0; k < 40 && !stage; k++) { await E(() => window.__preview.game.campaign().tick(0.5)); stage = await E((id) => { const r = window.__preview.game._game.runner; return r.ctx && r.ctx.def.id === id && r.state === 'stage' ? r.ctx.stageId : null; }, n.id); if (!stage) await sleep(300); }
    check(`${n.id}: accepting starts it (stage ${stage})`, started && stage === 'meet', { started, stage });
    if (n.id === 'side_w_midwife') await shot('midwife_start.png');
    await E(() => { const g = window.__preview.game._game; if (g.runner.busy) g.runner.quit(); g.hud.failScreen(null); });
    for (let k = 0; k < 20; k++) { await E(() => window.__preview.game.campaign().tick(0.5)); if (!(await E(() => window.__preview.game._game.runner.busy))) break; await sleep(200); }
  }
  check('no page errors', errors.filter((e) => /^page:|HTTP/.test(e)).length === 0, errors.slice(0, 5));
} catch (e) {
  failed = true; console.error('TEST CRASHED', e);
} finally {
  await browser.close(); server.close();
  console.log(failed ? 'test_missions: FAILED' : 'test_missions: all checks passed');
  process.exit(failed ? 1 : 0);
}
