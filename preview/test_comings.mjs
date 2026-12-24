// Automatic check of coming and going in plain sight, and the calls (doc 21, package P5; src/game/comings.js,
// closing.js and the hooks in game.js, mission.js, systems.js, townlife.js, campaign.js, encounters.js, echoes.js,
// ui/patra.js, rides.js, heat_witness.js):
//   node: the tales that close at a chapter are found (D16); one clock for offers: no two within 60 s, none in the first
//         60 s after a mission (E3)
//   desk: a mission person the player sees is not taken away at the end: he walks off and goes once out of the
//         picture (G3); no talk before the body is in (G4); stand-ins near each other differ in body (G5); a walker
//         who would go in where he is waits while he is seen (G2); a call for help far off costs no Dharma when
//         ignored (E4); a chance meeting waits for the offer clock (E3); the start card of a closing tale says until
//         when (D16)
//   phone: the start card of a closing tale at 640x360, its "until" line in view
//   node preview/test_comings.mjs            (after: npm run build)      Env: COMINGS_PARTS=node,desk,phone   CI=1
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { lastChapter } from './src/game/closing.js';
import { OfferClock } from './src/game/comings.js';
import { knownParts } from './part_names.mjs'; knownParts('COMINGS_PARTS', ['node', 'desk', 'phone']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'comings');
fs.mkdirSync(OUT, { recursive: true });
const SLOW = process.env.CI ? 3 : 1;
const PARTS = (process.env.COMINGS_PARTS || 'node,desk,phone').split(',');
const R = { started: new Date().toISOString(), checks: [], errors: [], shots: [] };
let failed = false;
const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };

// ==================================================================== node
if (PARTS.includes('node')) {
  const dir = path.join(HERE, '..', 'game', 'missions');
  const tales = fs.readdirSync(dir).filter((f) => /^side_w_/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  const closing = tales.map((m) => ({ id: m.id, last: lastChapter(m) })).filter((x) => x.last != null);
  check('the tales that close at a chapter are known (gambler until 9)', closing.length >= 6 && closing.find((x) => x.id === 'side_w_gambler')?.last === 9, closing);
  const c = new OfferClock(); const got = [];
  for (let t = 0; t < 1200; t++) { c.tick(1); if (t === 300) c.ended(); for (const k of ['event', 'encounter', 'letter', 'return']) if (Math.random() < 0.2 && c.may(k)) { c.took(k); got.push(c.t); } }
  const gaps = got.slice(1).map((t, i) => t - got[i]);
  check('one clock for offers: 20 minutes of offers wanting him, gaps of 60 s or more', got.length >= 10 && gaps.every((x) => x >= 60), { offers: got.length, least: Math.min(...gaps) });
  check('none in the first 60 s after a mission', !got.some((t) => t > 301 && t < 361), got.filter((t) => t > 290 && t < 400));
}

// ==================================================================== browser
let server, browser;
async function open(ctxOpts) {
  const ctx = await browser.newContext(ctxOpts); const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=low`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW });
  await page.waitForFunction(() => window.__preview.hero && window.__preview.game && window.__preview.game.comings, null, { timeout: 60000 * SLOW });
  const E = (fn, a) => page.evaluate(fn, a);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const waitFor = async (what, fn, arg, ms = 60000) => { const end = Date.now() + ms * SLOW; let v; for (;;) { v = await E(fn, arg); if (v && v.ok) return v; if (Date.now() > end) { check(what, false, v); return v; } await frames(2); } };
  const shot = async (file, note) => { await frames(3); const f = path.join(OUT, `${file}.png`); await page.screenshot({ path: f }); R.shots.push({ file: path.relative(HERE, f), note }); };
  await E(() => { const P = window.__preview; if (P.ui && P.ui.skipToPlay) P.ui.skipToPlay(); P.setView('follow'); });
  return { ctx, page, E, frames, waitFor, shot };
}
const startCardOf = (P, id) => P.E(async (id) => {
  const g = window.__preview.game._game; const def = await g.campaign.load(id); g.hud.startCard(def, (t) => g.text(t), null);
  const u = g.hud.card.querySelector('[data-ui="card_until"]'); const r = u && u.getBoundingClientRect();
  return { html: g.hud.card.textContent, until: u ? u.textContent : null, inView: !!r && r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight };
}, id);

if (PARTS.includes('desk') || PARTS.includes('phone')) {
  server = await serve(Number(process.env.PORT || 0));
  browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    if (PARTS.includes('desk')) {
      const P = await open({ viewport: { width: 1280, height: 720 } });
      const { E, frames, waitFor, shot } = P;
      // G4: no talk before the body is in
      const early = await E(() => { const g = window.__preview.game._game; const h = g.heroF0(); const id = g.spawnNpc({ npcId: null, model: 'townsman', localId: 'cm_early', entityId: 'cm_early', location: null });
        const n = g.npcs.get(id); g.placeNpc(n, g.onGround(h.clone().add(new h.constructor(Math.sin(g.state.yaw) * 1.2, 0, Math.cos(g.state.yaw) * 1.2)))); const t = g.nearestTalkable(3); return { loaded: n.loaded, talk: t ? t.id : null }; });
      check('G4: no talk with a person before his body is in', !early.loaded && early.talk !== 'cm_early', early);
      // G3: the player sees him: retired, he stays and walks off; turned away, he goes
      await waitFor('the person is in', () => ({ ok: !!window.__preview.game._game.npcs.get('cm_early')?.loaded }), null, 120000);
      await frames(5);
      const ret = await E(() => { const g = window.__preview.game._game; const n = g.npcs.get('cm_early'); window.__preview.game.comings.retire('cm_early'); return { there: g.npcs.has('cm_early'), retired: !!n.retired }; });
      await frames(4);
      const walks = await E(() => { const n = window.__preview.game._game.npcs.get('cm_early'); return n ? n.task : null; });
      check('G3: a mission person in view is not taken away at once: he walks off', ret.there && ret.retired && walks === 'walk_to', { ret, walks });
      await frames(20);
      await E(() => { const s = window.__preview.hero._h.state; s.yaw += Math.PI; s.camYaw = s.yaw; });
      const gone = await waitFor('G3: out of the picture, he goes', () => { const g = window.__preview.game._game; return { ok: !g.npcs.has('cm_early'), c: window.__preview.game.comings.leavers() }; }, null, 90000);
      check('G3: out of the picture, he goes', gone && gone.ok, gone && gone.c);
      // G5: three stand-ins of one kind side by side differ in body
      const ids = await E(() => { const A = window.__preview.game.acting; return [0, 1, 2].map((i) => A.spawn('villager', { ahead: 4, side: (i - 1) * 1.5, id: 'cm_v' + i })); });
      await waitFor('the villagers are in', (ids) => ({ ok: ids.every((id) => window.__preview.game._game.npcs.get(id)?.loaded) }), ids, 150000);
      const bodies = await E((ids) => ids.map((id) => window.__preview.game._game.npcs.get(id).charId), ids);
      check('G5: three stand-ins near each other: three bodies', new Set(bodies).size === 3, bodies);
      await shot('desk_villagers', 'three villagers, three bodies');
      await E((ids) => { const g = window.__preview.game._game; for (const id of ids) g.despawnNpc(id); }, ids);
      // doc 20 #12, #22: a wrestler, a groom and a boy are played by plain bodies, with no crown, gold, bow or spear
      // (a borrowed body in plain clothes, or an ordinary one of cast.js that is no king's)
      const plainIds = await E(() => { const A = window.__preview.game.acting; return ['wrestler', 'groom', 'stable_boy'].map((m, i) => A.spawn(m, { ahead: 5, side: (i - 1) * 1.6, id: 'cm_p' + i })); });
      await waitFor('the plain people are in', (ids) => ({ ok: ids.every((id) => window.__preview.game._game.npcs.get(id)?.loaded) }), plainIds, 150000);
      const plain = await E(async (ids) => { const own = new Map((await (await fetch('assets/game/characters/bodies.json')).json()).bodies.map((b) => [b.id, !!b.royal])); return ids.map((id) => { const n = window.__preview.game._game.npcs.get(id); const epic = []; n.rig.root.traverse((o) => { const nm = (o.userData && o.userData.name) || o.name || ''; if (o.isMesh && /^(spear|kirita|mukuta|crown|bow|quiver|mace)/i.test(nm)) epic.push(nm); }); return { model: n.model, body: n.charId, plain: !!n.plain || (own.has(n.charId) && !own.get(n.charId)), epic }; }); }, plainIds);
      check('doc 20 #12: a wrestler, a groom, a stable boy: no king\'s body, no white beard, nothing of the epic\'s people in hand or on the head', plain.every((p) => p.plain && !['duryodhana', 'yudhishthira', 'krishna', 'jarasandha', 'karna', 'bhishma', 'drona', 'kripa', 'vyasa', 'dhritarashtra', 'bhima', 'ghatotkacha'].includes(p.body) && !p.epic.length), plain);
      await shot('desk_plain_people', 'a wrestler, a groom, a stable boy in plain bodies');
      await E((ids) => { const g = window.__preview.game._game; for (const id of ids) g.despawnNpc(id); }, plainIds);
      // G2: a walker counts as seen in front of the camera, not behind it (he goes in or comes out only unseen)
      const look = async (back) => { await E((back) => { const h = window.__preview.hero._h; const w = h.walkers().filter((n) => !n.sitting)[0]; const s = h.state; const p = w.obj.getWorldPosition(new s.pos.constructor());
        s.yaw = s.camYaw = Math.atan2(p.x - s.pos.x, p.z - s.pos.z) + (back ? Math.PI : 0); }, back); await frames(4); return E(() => { const T = window.__preview.town; const h = window.__preview.hero._h; const i = T.state().people.findIndex((p) => p.name === h.walkers().filter((n) => !n.sitting)[0].c.short); return T.seenAt(i); }); };
      const front = await look(false), back = await look(true);
      check('G2: a walker in front of the camera is seen (he will not vanish there); behind it he is not', front === true && back === false, { front, back });
      // E4: a call for help far off, ignored: no Dharma lost; near: one
      const e4 = await E(() => { const g = window.__preview.game._game, cam = g.campaign; const m = cam.order.find((x) => x.colour === 'blue' || x.kind === 'event') || cam.order[0];
        const d0 = g.progress.dharma; cam.ignoreEvent({ id: m.id, m: { ...m, colour: 'blue' }, near: false }); const d1 = g.progress.dharma; cam.ignoreEvent({ id: m.id, m: { ...m, colour: 'blue' }, near: true }); const d2 = g.progress.dharma; g.progress.dharma = d0; return { d0, d1, d2 }; });
      check('E4: a call far off runs out: Dharma unchanged (heard and passed by: -1)', e4.d1 === e4.d0 && e4.d2 === e4.d0 - 1, e4);
      // E3: a chance meeting waits for the clock
      const e3 = await E(() => { const g = window.__preview.game._game; g.offers.took('test'); const e = window.__preview.game.encounters(); e.on(true); const id = e.attempt(); const why = e.state ? e.state().lastRefusal : null; e.on(false); return { id, why, clock: g.offers.state() }; });
      check('E3: just after another offer, no chance meeting starts', !e3.id, e3);
      // D16: the start card of a tale that closes
      const card = await startCardOf(P, 'side_w_gambler');
      check('D16: the start card of the gambler\'s tale says "Open until chapter 9"', card.until === 'Open until chapter 9' && card.inView, card);
      await shot('desk_card_until', 'a closing tale\'s start card');
      await P.ctx.close();
    }
    if (PARTS.includes('phone')) {
      const ua = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
      const P = await open({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: ua });
      const card = await startCardOf(P, 'side_w_horse_trader');
      check('phone 640x360: the closing tale\'s card line is in view', card.until === 'Open until chapter 13' && card.inView, card);
      await P.E(() => { window.__preview.game._game.hud.lang = 'hi'; });
      const hi = await startCardOf(P, 'side_w_horse_trader');
      check('phone, Hindi: the line in Devanagari', /[\u0900-\u097F]/.test(hi.until || ''), hi.until);
      await P.shot('phone_card_until', 'phone: a closing tale\'s start card');
      await P.ctx.close();
    }
  } catch (e) { R.errors.push(String(e && e.stack || e)); console.error(e); }
  await browser.close(); server.close();
}
check('no page errors', R.errors.length === 0, R.errors.slice(0, 5));
R.passed = R.checks.filter((c) => c.ok).length;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(R, null, 1));
console.log(`${failed ? 'FAILED' : 'ALL PASSED'}: ${R.passed}/${R.checks.length}`);
process.exit(failed ? 1 : 0);
