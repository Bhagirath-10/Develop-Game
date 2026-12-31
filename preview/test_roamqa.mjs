// Checks for the bugs found by playing the game like its owner (wave 4, "roamqa": New game, the cold open, ch01, the
// lent horse, a long free roam on a phone held sideways and on a desktop).  Each part reproduces one bug and checks
// its fix, with real input where the bug was in the input:
//   mount   desktop: E by his own horse while a mission person stands within 3 m (the armoury master walking with him
//           in ch01 "Carry the bows to the practice field") mounts the horse; before, E opened a talk with the master (the touch
//           context button already mounted) and the prompt said "Talk: Armoury master"; F gets off, E mounts again.  Then the bows are ridden to
//           the range from the west with the keys (A / D steer, W the gait) and the stage finishes on horseback.
//           In ch01's first cutscene (letterbox, input locked) no "E Talk" prompt is shown (the hero's talk prompt came
//           back over every cutscene, choice and pass / fail screen on a desktop).
//   echo    the town crier quotes the hero's answer: “I carry bows, not words”. (it said .”. twice stopped); the man
//           who was spared warns "Men wait for you near the arena" (it said "near arena" in 20 words; landmarks with no
//           short name came out as the map's raw name, 'The house of lac ("Shiva")').
//   market  the market keepers' name tags carry no build word ("Healer · stand-in"); on horseback at a stall the prompt
//           does not offer Trade (the context button gets off there); the talk menu at a stall (Trade in it) has no
//           stall prompt left under it.
//   flee    wanted, a watchman at his side and his own horse by him: the context button (E) gets on the horse; it
//           offered only "Yield" there, so the horse could not be used to get away (a step away, the yield comes back);
//           a yield box left open closes when he gets on the horse.
//   labels  phone: a name over the world (the place of the next mission, a side job's spot, a person) is not drawn
//           over the objective column at the top ("Archery contest" read through "Next: The Dog and the Archer").
//   minigame the palace courier (side_courier_palace): the words to say back are the chamberlain's message (the data
//           keeps them as a|b|c and they fell back to "word for word as it was given"); the box says "Say it back ·
//           Round 1 / 11", not "recite message (preview minigame)", in Hindi too; "Old chamberlain", not "S old chamberlain"; the journal says "Side work" over it,
//           not "Chapter undefined · Mission"; the Patra opened over it hides the small game's box (they showed
//           through each other).
//           The gestures wheel on a phone (the context button with nobody near) hides the pause and context buttons
//           under it and could only be left by making a gesture: it has a close button now.
//   banner  the review walker's "Preview, not the game" label is not shown over the game.
// Desktop 1280 x 720 and (labels) a phone held sideways (Pixel 7 landscape), ?q=low.
//   node preview/test_roamqa.mjs            (after: npm run build)      Env: ROAMQA_PARTS=mount,banner
// Writes preview/out/roamqa/report.json and pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('ROAMQA_PARTS', ['mount', 'banner', 'echo', 'market', 'flee', 'labels', 'minigame']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'roamqa');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOW = process.env.CI ? 3 : 1;
const PARTS = (process.env.ROAMQA_PARTS || 'mount,banner,echo,market,flee,labels,minigame').split(',');
const report = { started: new Date().toISOString(), checks: [], shots: [], errors: [] };
let failed = false, passes = 0;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; else passes++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);

async function openPage(name, opts, query) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => report.errors.push(`${name}: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(`${name} console: ${m.text()}`); });
  await page.goto(`http://127.0.0.1:${port}/${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const le = await E(() => window.__preview.errors.slice());
  check(`${name}: page loaded`, le.length === 0, le);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const shot = async (file, note) => { if ((await E(() => window.__preview.ui.mode())) === 'play') await frames(2); else await sleep(700); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); report.shots.push({ file: path.relative(HERE, f), note }); };
  return { ctx, page, E, frames, shot };
}

// ---------------------------------------------------------------- mount: E by the horse, the master at hand; the bows ridden in from the west
async function partMount() {
  const { ctx, page, E, frames, shot } = await openPage('mount', { viewport: { width: 1280, height: 720 } }, '?q=low');
  const G = () => E(() => window.__preview.game.state());
  const H = () => E(() => window.__preview.hero.state());
  step('ch01 at the armoury master');
  await E(() => { const P = window.__preview, g = P.game._game; P.ui.skipToPlay(); if (g.ensureGiver) g.ensureGiver(g.def); P.game.teleport(g.def.giver.npc); P.game.face(g.def.giver.npc); g.triggers.accept(g.def.id); });
  await frames(4);
  // the master's first lines are a cutscene (letterbox, input locked): no "E Talk: Armoury master" prompt over it
  for (let i = 0; i < 30 && !(await G()).cine; i++) await frames(1);
  await frames(3);
  let s = await G();
  const promptEl = await E(() => { const b = document.querySelector('#game-ui .g-prompt'); return b && b.classList.contains('on') ? b.textContent : null; });
  check('in the ch01 cutscene no talk prompt is shown (desktop)', s.cine && !s.prompt && !promptEl, { cine: s.cine, prompt: s.prompt, shown: promptEl, conversation: s.conversation });
  await shot('cutscene', 'the master\'s first lines: letterbox, no prompt');
  for (let i = 0; i < 40; i++) { const s = await G(); if (s.stage === 'carry_bows' && !s.cine && !s.conversation) break; await page.keyboard.press('Enter'); await frames(3); }
  s = await G();
  check('ch01: "Carry the bows to the practice field", the bows in hand', s.stage === 'carry_bows' && s.items.item_bow_bundle === 1, { stage: s.stage, items: s.items });
  // the horse whistled (H tapped), it comes and waits by him; the master stands by him (within 3 m)
  await page.keyboard.press('KeyH'); await frames(1);
  const end = Date.now() + 120000 * SLOW;
  while (Date.now() < end) { const m = (await H()).mount; if (m.horse && m.horse.state === 'waiting') break; await frames(2); }
  const near = await E(() => {
    const P = window.__preview, g = P.game._game, h = P.hero._h; const m = g.npcByMission('npc_o_armoury_master');
    // the master at the hero's side (where he walks with him), the horse on the other side, both within reach
    const s = h.state, right = new s.pos.constructor(-Math.cos(s.yaw), 0, Math.sin(s.yaw));
    if (m) { const p = g.onGround(g.free(g.heroF0().addScaledVector(right, -1.3), 1.2, 0.3)); g.placeNpc(m, p); }
    if (h.mount.horse) { const q = h.freeSpot(s.pos.clone().addScaledVector(right, 2.0), 1.2, 0.4); h.mount.horse.pos.copy(q); }
    return { master: m ? Math.round(Math.hypot(m.pos.x - g.heroF0().x, m.pos.z - g.heroF0().z) * 10) / 10 : null, horse: h.mount.horse ? Math.round(h.mount.horse.pos.distanceTo(s.pos) * 10) / 10 : null, talkable: g.nearestTalkable() ? g.nearestTalkable().npcId : null };
  });
  await frames(3);
  const before = { ...near, context: (await H()).context, prompt: (await G()).prompt };
  check('by his horse with the armoury master within 3 m: the context is Mount, the prompt says Mount (not "Talk")', before.master !== null && before.master < 3 && before.horse < 3 && before.context === 'mount' && /Mount/.test(before.prompt || ''), before);
  await shot('mount_prompt', 'the bows in hand, the horse and the master at hand: E Mount');
  await page.keyboard.press('KeyE'); await frames(4);
  let h = await H();
  check('desktop: E mounts the horse (no talk with the master)', h.mount.riding && !h.menu, { riding: h.mount.riding, menu: h.menu, talkLog: h.talkLog });
  // on the horse by the master: F gets off (in the saddle E stays the mission's: a talk, the travel offer)
  await page.keyboard.press('KeyF'); await frames(4);
  h = await H();
  check('desktop: F on the horse gets off', !h.mount.riding && !h.menu, { riding: h.mount.riding, menu: h.menu });
  await page.keyboard.press('KeyE'); await frames(4);
  h = await H();
  check('desktop: E mounts again', h.mount.riding, h.mount);
  // the bows ridden to the range from the west: 40 m west of the drop point, facing east, keys only
  step('the bows on horseback from the west');
  await E(() => { const P = window.__preview, g = P.game._game, h = P.hero._h; const R = g.locF0('loc_school_range'); const p = g.onGround(g.free(R.clone().add(new R.constructor(-40, 0, 0)), 6, 1.2)); const sp = g.sceneOf(p); h.mount.horse.pos.copy(sp); h.mount.horse.yaw = Math.PI / 2; h.state.pos.copy(sp); h.state.yaw = h.state.camYaw = Math.PI / 2; });
  await frames(3);
  const t1 = Date.now(); let last = null, held = null, minD = 1e9;
  const hold = async (k) => { if (held === k) return; if (held) await page.keyboard.up(held); held = k; if (k) await page.keyboard.down(k); };
  while (Date.now() - t1 < 150000 * SLOW) {
    last = await E(() => {
      const P = window.__preview, g = P.game._game, h = P.hero._h, R = g.locF0('loc_school_range'), me = g.heroF0();
      const want = Math.atan2(R.x - me.x, R.z - me.z); const yaw = h.mount.horse.yaw; const err = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      h.state.camYaw += Math.atan2(Math.sin(yaw - h.state.camYaw), Math.cos(yaw - h.state.camYaw)) * 0.5;
      return { stage: g.runner.ctx && g.runner.ctx.stageId, d: Math.round(Math.hypot(R.x - me.x, R.z - me.z) * 10) / 10, err, gait: h.mount.gait, riding: h.mount.riding, fromWest: me.x < R.x, blocked: h.state.blocked || '' };
    });
    minD = Math.min(minD, last.d);
    if (last.stage !== 'carry_bows') break;
    await hold(last.err > 0.12 ? 'KeyA' : last.err < -0.12 ? 'KeyD' : null);
    if (Math.abs(last.err) > 0.7 && last.gait > 1) await page.keyboard.press('KeyS');
    else if (last.gait < 1 || (last.gait < 2 && Math.abs(last.err) < 0.35)) await page.keyboard.press('KeyW');
    await frames(1);
  }
  await hold(null);
  check('ch01: the bows ridden in from the west are delivered on horseback (the stage finishes)', last.stage === 'set_target' && last.riding && minD <= 7.5, { last, minD, s: Math.round((Date.now() - t1) / 1000) });
  await shot('bows_west', 'the bows delivered on horseback from the west');
  await ctx.close();
}

// ---------------------------------------------------------------- echo: the crier quotes an answer without a double stop
async function partEcho() {
  const { ctx, E } = await openPage('echo', { viewport: { width: 1280, height: 720 } }, '?q=low');
  const lines = await E(() => {
    const g = window.__preview.game._game, e = g.echoes; const out = [];
    const what = { en: 'I carry bows, not words.', hi: 'मैं धनुष ढोता हूँ, बातें नहीं।' }, title = { en: 'The School of Arms', hi: 'शस्त्र-विद्यालय' };
    for (const lang of ['en', 'hi']) { g.hud.setLang(lang); for (const w of [1, -1, 0]) for (let i = 0; i < 6; i++) out.push(e.cryLine({ k: 'choice', w, title, what })); out.push(e.deedText ? e.deedText({ k: 'choice', title, what }) : ''); }
    g.hud.setLang('en'); return [...new Set(out.filter(Boolean))];
  });
  const bad = lines.filter((l) => /[.।]”[.।]|[.।]”\s*—|[.।]”,/.test(l));
  check('the crier quotes the hero\'s answer without a stop doubled after the closing mark (".”." in English, "।”।" in Hindi)', lines.length >= 4 && bad.length === 0, { bad, lines: lines.slice(0, 4) });
  // the places the echoes name ("men wait for you near the arena"): every landmark has a short name with "the" before it,
  // (the landmarks of the tiles this build has: 8 on the four tiles of the public build, 15 on eight)
  // none the map's raw name ('The house of lac ("Shiva")', 'Assembly hall (dice hall of chapter 10)')
  const pl = await E(() => {
    const g = window.__preview.game._game, e = g.echoes; g.hud.setLang('en');
    const names = (g.manifest.pois || []).map((p) => e.placeName({ x: p.pos_km[0], y: p.pos_km[1] }));
    const warn = [].concat(e.w('ret.warn')).map((t) => t.replace('{place}', names[0]));
    return { names, warn, words: warn.map((t) => t.split(/\s+/).length) };
  });
  check('the echoes name every landmark plainly (no brackets, no quotes) and say "near the <place>" in a short line (about 12 words)',
    pl.names.length >= 5 && pl.names.every((n) => !/[()"“”]/.test(n) && n.length < 24) && pl.warn.every((t) => /near the /.test(t)) && pl.words.every((n) => n <= 14), pl);
  await ctx.close();
}

// ---------------------------------------------------------------- market: no build words over the keepers; no Trade from the saddle
async function partMarket() {
  const { ctx, page, E, frames, shot } = await openPage('market', { viewport: { width: 1280, height: 720 } }, '?q=low');
  await E(() => window.__preview.ui.skipToPlay());
  await E(() => { const km = window.__preview.econ.marketKm(); const g = window.__preview.game._game; g.placeHero(g.onGround(g.free(g.kmToF0(km), 8, 1))); });
  const end = Date.now() + 120000 * SLOW;
  while (Date.now() < end && !(await E(() => window.__preview.econ.state().keepers.filter((k) => k.loaded).length >= 2))) await frames(2);
  const st = await E(() => window.__preview.econ.state().keepers.find((k) => k.loaded));
  await E((id) => window.__preview.econ.goTo(id), st.id);
  // (the keepers' tags over their heads can sit in the HUD's top band from a step away, where they are not shown: the
  // band off for this look)
  const topT = await E(() => { const v = document.documentElement.style.getPropertyValue('--top-t'); document.documentElement.style.setProperty('--top-t', '0px'); return v; });
  await sleep(700); await frames(4);
  const tags = await E(() => [...document.querySelectorAll('#labels .g-tag')].filter((e) => e.style.display !== 'none').map((e) => e.textContent));
  const standIns = await E(() => [...window.__preview.game._game.npcs.values()].filter((n) => n.standIn).length);
  check('the keepers\' name tags carry no build word ("stand-in")', tags.length > 0 && !tags.some((t) => /stand-in/.test(t)), { tags, standIns });
  await E((v) => document.documentElement.style.setProperty('--top-t', v), topT);
  const onFoot = await E(() => window.__preview.game._game.hud.lastPrompt);
  await shot('stall', 'at a stall: the keeper\'s name, the Trade prompt');
  // E: the talk menu with the keeper (its first row Trade): the stall's prompt is not left under it
  await page.keyboard.press('KeyE'); await frames(4);
  const menu = await E(() => ({ menu: window.__preview.hero.state().menu, prompt: window.__preview.game._game.hud.lastPrompt, shown: document.querySelector('#game-ui .g-prompt.on') ? document.querySelector('#game-ui .g-prompt').textContent : null }));
  check('the talk menu at a stall (Trade in it) hides the stall\'s prompt', menu.menu && menu.menu.includes('m_shop') && !menu.prompt && !menu.shown, menu);
  await shot('stall_menu', 'E at a stall: the talk menu, no prompt under it');
  await E(() => window.__preview.hero._h.back()); await frames(3);
  // the horse at the stall, the hero on it: the context is Get off, the prompt no Trade
  await E(() => { const h = window.__preview.hero._h; h.mount.whistle(); }); await frames(2);
  const end2 = Date.now() + 90000 * SLOW;
  while (Date.now() < end2 && !(await E(() => { const m = window.__preview.hero.state().mount; return m.horse && m.horse.state === 'waiting'; }))) await frames(2);
  await E(() => { const h = window.__preview.hero._h; h.mount.horse.pos.copy(h.state.pos); h.mount.mount(); }); await frames(4);
  const riding = await E(() => ({ riding: window.__preview.hero.state().mount.riding, context: window.__preview.hero.state().context, prompt: window.__preview.game._game.hud.lastPrompt, near: window.__preview.econ.state().near }));
  check('at a stall on horseback no "Trade" prompt (the context button gets off there)', /Trade/.test(onFoot || '') && riding.riding && riding.context === 'dismount' && !/Trade/.test(riding.prompt || ''), { onFoot, ...riding });
  await shot('stall_horse', 'at a stall on horseback: no Trade prompt');
  await ctx.close();
}

// ---------------------------------------------------------------- flee: wanted, the watch at his side, his horse by him: he gets on
async function partFlee() {
  const { ctx, page, E, frames, shot } = await openPage('flee', { viewport: { width: 1280, height: 720 } }, '?q=low');
  const H = () => E(() => window.__preview.hero.state());
  await E(() => window.__preview.ui.skipToPlay());
  await E(() => window.__preview.game.heat.crime('strike_person', true));
  const end = Date.now() + 120000 * SLOW;
  while (Date.now() < end && !(await E(() => window.__preview.game.heat.state().guards.some((g) => g.loaded)))) await frames(2);
  await page.keyboard.press('KeyH'); await frames(1);
  const end2 = Date.now() + 90000 * SLOW;
  while (Date.now() < end2 && !(await E(() => { const m = window.__preview.hero.state().mount; return m.horse && m.horse.state === 'waiting'; }))) await frames(2);
  await E(() => window.__preview.hero.nextTo('horse')); await E(() => window.__preview.game.heat.guardTo(1.8)); await frames(2);
  const by = await E(() => ({ level: window.__preview.game.heat.state().level, context: window.__preview.hero.state().context, guards: window.__preview.game.heat.state().guards.map((g) => g.dist), horse: window.__preview.hero.state().mount.horse }));
  check('wanted, a watchman at his side and his horse by him: the context button gets on the horse (not Yield)', by.level >= 1 && by.context === 'mount' && by.guards.some((d) => d < 4), by);
  await page.keyboard.press('KeyE'); await frames(4);
  let h = await H();
  check('E gets him on the horse with the watch at hand (a flight is possible)', h.mount.riding && !(await E(() => window.__preview.game.heat.state().parley)), { riding: h.mount.riding, parley: await E(() => window.__preview.game.heat.state().parley) });
  await shot('flee', 'on the horse with the watch at his side');
  // a yield box opened on foot goes away when he gets on the horse (it stayed on screen in the saddle)
  await E(() => { const h = window.__preview.hero._h, H = window.__preview.game.heat._h; h.mount.dismount(true); const can = H.canYield; H.canYield = () => true; H.offerYield(); H.canYield = can; });
  const opened = await E(() => window.__preview.game.heat.state().parley);
  await E(() => window.__preview.hero._h.mount.mount()); await frames(3);
  const after = await E(() => ({ parley: window.__preview.game.heat.state().parley, choices: !!document.querySelector('#game-ui .g-choices.on') }));
  check('the yield box closes when he gets on the horse', !!opened && !after.parley && !after.choices, { opened, ...after });
  // off the horse and away from it: the yield is offered by the watchman again
  await E(() => { const h = window.__preview.hero._h; h.mount.dismount(true); const p = h.state.pos; const x = h.mount.horse; const away = p.clone().sub(x.pos).setY(0).normalize(); h.state.pos.copy(h.freeSpot(p.clone().addScaledVector(away, 6), 2, 0.3)); });
  await E(() => window.__preview.game.heat.guardTo(1.8)); await frames(3);
  h = await H();
  check('away from the horse a watchman at hand offers the yield', h.context === 'yield', { context: h.context, horse: h.mount.horse });
  await ctx.close();
}

// ---------------------------------------------------------------- labels: world names out of the HUD's top band (phone)
async function partLabels() {
  const { ctx, page, E, frames, shot } = await openPage('labels', { viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent }, '?q=low');
  await E(() => window.__preview.ui.skipToPlay()); await frames(3);
  // a few metres from the armoury master (his name tag over his head), facing him; the camera tilted down step by step
  // so the tag climbs the screen into the top band
  for (let i = 0; i < 40; i++) { const st = await E(() => window.__preview.game.state()); if (st.stage === 'carry_bows' && !st.cine && !st.conversation) break; await E(() => window.__preview.game.skip()); await frames(2); }
  const spot = await E(() => { const G = window.__preview.game; G.teleport('loc_school_armoury', 5); G.face('npc_o_armoury_master'); return G.state().npcs.filter((n) => n.dist < 20).map((n) => n.id); });
  const seen = []; let bad = null;
  for (const pitch of [0.1, -0.1, -0.25, -0.4, -0.55, -0.7, -0.85]) {
    await E((v) => { window.__preview.hero._h.state.camPitch = v; }, pitch); await frames(3);
    const r = await E(() => {
      const top = [...document.querySelectorAll('#game-ui .g-top > *')].filter((e) => e.offsetParent && e.textContent.trim()).map((e) => e.getBoundingClientRect());
      const labs = [...document.querySelectorAll('#labels .label')].filter((e) => e.style.display !== 'none' && e.textContent.trim()).map((e) => ({ t: e.textContent, r: e.getBoundingClientRect() }));
      const hit = labs.filter((l) => top.some((t) => l.r.left < t.right && l.r.right > t.left && l.r.top < t.bottom && l.r.bottom > t.top));
      return { labs: labs.map((l) => `${l.t}@${Math.round(l.r.bottom)}`), hit: hit.map((l) => l.t), top: top.map((t) => [Math.round(t.top), Math.round(t.bottom)]) };
    });
    seen.push({ pitch, ...r });
    if (r.hit.length && !bad) { bad = { pitch, ...r }; await shot('overlap', 'a world label over the objective'); }
  }
  check('phone: no name over the world (place, side job, person) is drawn over the objective column at the top', !bad && seen.some((x) => x.labs.length), { bad, seen: seen.map((x) => ({ p: x.pitch, labs: x.labs, top: x.top })) , spot });
  // the gestures wheel (the context button with nobody near, on a phone): the pause and context buttons step aside under
  // it, so it has its own close button; a tap on it puts the wheel away without a gesture
  await E(() => { const h = window.__preview.hero._h; h.state.camPitch = -0.1; if (h.contextAction() === 'gestures') h.doContext(); else h.acts.wheel.show(true, true); });
  await frames(2); await sleep(400);
  const w0 = await E(() => ({ open: window.__preview.hero._h.acts.wheel.open, pauseShown: !!document.querySelector('.ui-pausebtn') && document.querySelector('.ui-pausebtn').checkVisibility({ checkVisibilityCSS: true }), x: !!document.querySelector('[data-hc="gesture_close"]') }));
  await shot('gestures', 'the gestures wheel on a phone: a close button');
  if (w0.x) await page.tap('[data-hc="gesture_close"]');
  await frames(2);
  const w1 = await E(() => ({ open: window.__preview.hero._h.acts.wheel.open, gesture: window.__preview.hero.state().action }));
  check('phone: the gestures wheel has a close button (the pause button is hidden under it); a tap closes it, no gesture made', w0.open && !w0.pauseShown && w0.x && !w1.open && !w1.gesture, { w0, w1 });
  await ctx.close();
}

// ---------------------------------------------------------------- minigame: the palace courier's message is the one to say back
async function partMinigame() {
  const { ctx, page, E, frames, shot } = await openPage('minigame', { viewport: { width: 1280, height: 720 } }, '?q=low');
  await E(() => window.__preview.ui.skipToPlay());
  const started = await E(async () => { const C = window.__preview.game.campaign(); const ok = await C.start('side_courier_palace'); return ok; });
  const end = Date.now() + 120000 * SLOW; let mg = null;
  while (Date.now() < end) { mg = await E(() => { const m = window.__preview.game._game.sys.mg; const el = document.querySelector('.g-minigame'); return m && el ? { words: m.words.slice(), options: m.options.slice(), text: el.textContent } : null; }); if (mg) break; await frames(2); }
  // (first he hears it: the words stand there to be read, with one button; then he says them back)
  const heard = mg && mg.text; if (await E(() => window.__preview.game._game.sys.mg?.learn)) {
    check('the palace courier: first the message is there to be read', /twenty boats/i.test(heard) && !/preview|_|undefined/.test(heard), heard);
    // (while somebody speaks the box steps aside: the button is pressed as soon as it is there)
    const end2 = Date.now() + 60000 * SLOW; while (Date.now() < end2 && await E(() => { const m = window.__preview.game._game.sys.mg; if (m && m.learn) document.querySelector('.g-minigame button')?.click(); return !m || !!m.learn; })) await frames(2);
    if (!(await E(() => !!window.__preview.game._game.sys.mg))) console.log('INFO the small game is gone', JSON.stringify(await E(() => { const g = window.__preview.game._game; return { hidden: g.sys.mgHidden, stage: g.runner.ctx?.stageId, state: g.runner.state, fail: g.failInfo, talk: g.runner.dialogue?.current }; })));
    mg = await E(() => { const m = window.__preview.game._game.sys.mg, el = document.querySelector('.g-minigame'); return m && el ? { words: m.words.slice(), options: m.options.slice(), text: el.textContent } : null; });
  }
  const gaps = await E(() => Object.keys(window.__preview.game.gaps().systems || {}).filter((k) => /recite/.test(k)));
  const name = await E(() => window.__preview.game._game.hud.name('npc_s_old_chamberlain'));
  check('the palace courier: the words to say back are the chamberlain\'s message (not placeholder words), shown plainly',
    !!started && mg && mg.words.join(' ').includes('twenty') && /boats/.test(mg.words.join(' ')) && !gaps.length && !/preview|_|undefined/.test(mg.text) && /Say it back/.test(mg.text), { started, mg, gaps });
  check('a roster name without its group letter ("Old chamberlain", not "S old chamberlain")', name === 'Old chamberlain', name);
  await shot('recite', 'say the message back: the real words, a short title');
  await E(() => window.__preview.game._game.hud.setLang('hi')); await E(() => window.__preview.game._game.sys.drawMinigame()); await frames(2);
  const hi = await E(() => document.querySelector('.g-minigame') ? document.querySelector('.g-minigame').textContent : '');
  check('the small game\'s title in Hindi when Hindi is chosen', /दोहराएँ/.test(hi) && !/Say it back|Round/.test(hi), hi);
  await E(() => window.__preview.game._game.hud.setLang('en'));
  // the Patra opened over the small game: the game's box steps aside (it showed through the Patra's list)
  await E(() => window.__preview.hero._h.patra.show(true)); await frames(3); await sleep(300);
  const under = await E(() => { const m = document.querySelector('.g-minigame'); return { modal: document.body.classList.contains('hc-modal'), shown: !!m && m.checkVisibility({ checkVisibilityCSS: true }) }; });
  check('the Patra over the small game hides the game\'s box', under.modal && !under.shown, under);
  await E(() => window.__preview.hero._h.patra.show(false)); await frames(2);
  // the pause menu's journal over a side mission (no chapter): "Side work", not "Chapter undefined · Mission"
  await page.keyboard.press('Escape'); await sleep(1200);
  if ((await E(() => window.__preview.ui.mode())) === 'pause') { await page.click('[data-ui="journal"]').catch(() => {}); await sleep(1200); }
  const jr = await E(() => ({ screen: window.__preview.ui.screen(), ch: document.querySelector('.jr-ch') ? document.querySelector('.jr-ch').textContent : null }));
  check('the journal of a side mission says "Side work" (not "Chapter undefined")', jr.screen === 'journal' && jr.ch && !/undefined/.test(jr.ch), jr);
  await shot('journal', 'the journal over the palace courier');
  await ctx.close();
}

// ---------------------------------------------------------------- banner: no "Preview, not the game" over the game
async function partBanner() {
  const { ctx, E, frames, shot } = await openPage('banner', { viewport: { width: 1280, height: 720 } }, '?q=low');
  await E(() => window.__preview.ui.skipToPlay()); await frames(3);
  const b = await E(() => { const e = document.getElementById('banner'); return { game: document.body.classList.contains('game'), shown: !!e && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }), text: e ? e.textContent : null }; });
  check('in the game the review walker\'s "Preview, not the game" label is hidden', b.game && !b.shown, b);
  await shot('play', 'desktop in play: no preview label at the top');
  await ctx.close();
}

try {
  if (PARTS.includes('mount')) await partMount();
  if (PARTS.includes('banner')) await partBanner();
  if (PARTS.includes('echo')) await partEcho();
  if (PARTS.includes('market')) await partMarket();
  if (PARTS.includes('flee')) await partFlee();
  if (PARTS.includes('labels')) await partLabels();
  if (PARTS.includes('minigame')) await partMinigame();
} catch (e) { failed = true; console.error(e); report.crash = String(e && e.stack || e); }
check('no page errors', report.errors.length === 0, report.errors.slice(0, 4));
report.passes = passes; report.failed = failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
console.log(failed ? `ROAMQA: FAILED (${passes} passed)` : `ROAMQA: ALL PASSED (${passes})`);
process.exit(failed ? 1 : 0);
