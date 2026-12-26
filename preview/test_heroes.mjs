// The three heroes on the page (src/game/heroes.js): a mission is played as its hero, Retry and Restart, the change in a
// mission, the hero wheel in free roam, saves on each hero and an old save, never one of them twice; how long a change
// takes and what it leaves in memory; pictures of each one.
//   node preview/test_heroes.mjs          (after: npm run build)
// Env: HEROES_PARTS=mission,vasanti,inside,wheel,saves,others,far,looks,close,measure (default: all), HEROES_DPR=2, HEROES_SIZE=800x360, HEROES_LANG=en
// Writes preview/out/heroes/report.json and pictures; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('HEROES_PARTS', ['mission', 'vasanti', 'inside', 'wheel', 'saves', 'others', 'far', 'looks', 'close', 'measure']);

const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'heroes');
fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.HEROES_PARTS || 'mission,vasanti,inside,wheel,saves,others,far,looks,close,measure').split(',');
const [W, H] = (process.env.HEROES_SIZE || '800x360').split('x').map(Number), LANG = process.env.HEROES_LANG || 'en';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { parts: PARTS, size: [W, H], lang: LANG, checks: [], errors: [], numbers: {} };
const check = (what, ok, detail) => { report.checks.push({ what, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`); return !!ok; };
const t0 = Date.now(); const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);

const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const server = await serve(0); const port = server.address().port;
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: Number(process.env.HEROES_DPR || 1) });
const page = await ctx.newPage(); page.setDefaultTimeout(240000);
page.on('pageerror', (e) => { report.errors.push(String(e)); console.log('PAGE ERROR ' + e); });
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) console.log('  console: ' + m.text().slice(0, 200)); });
// (the phone pack marks far tiles "still to download": here all of what is there is there)
await page.route('**/assets/manifest.json', async (r) => { const res = await r.fetch(); const j = await res.json(); delete j.content; await r.fulfill({ response: res, json: j }); });
const E = (fn, a) => page.evaluate(fn, a);
const hs = () => E(() => window.__preview.heroes.state());
const wait = (what, fn, a, timeout = 90000) => page.waitForFunction(fn, a, { timeout, polling: 100 }).then(() => true).catch(() => check(`waited for: ${what}`, false));
const landed = () => wait('the camera is down', () => !window.__preview.heroes.state().flying).then(() => E(() => window.__preview.heroes.settle()));
const draw = async (k = 2) => { await E((x) => window.__preview.draw(x), k); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { timeout: 120000 }); };
const shot = async (name, k = 2) => { await draw(k); await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 82, timeout: 120000 }); step(name + '.jpg'); };
// play with chapter n reached: the heroes met by then are there
const chapter = (n) => E((k) => { const g = window.__preview.game._game; g.progress.chapter = k; if (g.campaign) g.campaign.chapterNow = () => k; }, n);
const start = (id) => E(async (x) => { const g = window.__preview.game._game; if (g.campaign && !g.runner.missions[x]) await g.campaign.load(x); const ok = g.runner.start(x); return ok; }, id);
const quit = () => E(() => { const g = window.__preview.game._game; g.hud.failScreen(null); g.failInfo = null; return g.runner.quit(); });
// every frame: how many bodies the hero wears, and whether a second one of him stands about
const watch = () => E(() => { const g = window.__preview.game._game; const w = window.__w = { frames: 0, none: 0, two: 0, twice: 0 }; clearInterval(window.__wt);
  const orig = g.cameraUpdate.bind(g); if (!g._w) { g._w = true; g.cameraUpdate = (dt) => { const o = g.c.hero.obj, W = window.__w; W.frames++; const bodies = o.children.filter((c) => c === g.c.hero.rig.root || (c.isGroup || c.type === 'Object3D' || c.type === 'Bone') && (() => { let s = 0; c.traverse((x) => { if (x.isSkinnedMesh) s++; }); return s > 1; })()).length;
    if (!bodies) W.none++; if (bodies > 1) W.two++; for (const n of g.npcs.values()) if (!n.gone && n.obj.visible && n.charId === g.c.hero.c.id && n.npcId === 'npc_' + g.hub.world.heroId) W.twice++; return orig(dt); }; } });
const watched = () => E(() => ({ ...window.__w }));

try {
  await page.goto(`http://127.0.0.1:${port}/?q=low&draw=demand&skipintro=1&autosave=1&lang=${LANG}`);
  await page.waitForFunction(() => window.__preview && window.__preview.heroes && window.__preview.ready, null, { timeout: 300000 });
  await wait('play', () => window.__preview.ui.mode() === 'play');
  step('page ready'); await watch();
  let s = await hs();
  check('a new game: the Sainik, alone', s.active === 'p_sainik' && s.body === 'p_sainik' && s.unlocked.length === 1, { active: s.active, body: s.body, unlocked: s.unlocked });
  await E(() => window.__preview.heroes.quiet());

  if (PARTS.includes('mission')) {
    await chapter(2);
    await E(() => { const g = window.__preview.game._game; g.money = 5.5; g.items.set('item_honey', 4); g.progress.dharma = 7; g.flags.delete('hero.met.p_bhanu'); });
    await start('ch02_race_for_anga');
    s = await hs(); check('ch02_race_for_anga starts: Bhanu at once, his own purse and bag', s.active === 'p_bhanu' && s.money === 1 && s.dharma === 0 && !(s.items.item_honey > 1), { money: s.money, items: s.items, dharma: s.dharma });
    check('the camera goes up, the HUD steps aside', s.flying === 'up' && /Bhanu|भानु/.test(s.card || ''), { flying: s.flying, card: s.card });
    await sleep(500); await shot('change_1_up', 1);
    await wait('up', () => window.__preview.heroes.state().flying !== 'up'); await shot('change_2_top', 1);
    await wait('down', () => ['down', null].includes(window.__preview.heroes.state().flying)); await shot('change_3_down', 1);
    await landed(); s = await hs();
    check('his body, his goad and dagger', s.body === 'p_bhanu' && s.attached.belt_dagger === 'dagger' && s.attached.belt_goad === 'goad' && !s.attached.waist && Math.abs(s.height - 1.72) < 0.08, { body: s.body, height: s.height, attached: s.attached });
    check('the change is logged', s.times.length === 1, s.times); report.numbers.mission_change = s.times[0];
    await sleep(600); await shot('mission_bhanu_scene');
    // the speaker, the mission's things, a retry
    const say = await E(() => { const g = window.__preview.game._game; return { hero: g.hud.name(g.hub.world.heroId), goad: g.items.get('item_drivers_goad'), acting: g.runner.ctx.heroId }; });
    check('lines of the hero are his; the loadout is with him', /Bhanu|भानु/.test(say.hero) && say.goad === 1 && say.acting === 'p_bhanu', say);
    await E(() => { const g = window.__preview.game._game; for (let i = 0; i < 12 && g.runner.dialogue.current; i++) g.bus.emit('SkipConversation', {}); });
    await wait('the next stage', () => window.__preview.game.state().stage === 'night_check');
    await E(() => { const g = window.__preview.game._game; g.money = 9; g.runner.failMission('test', 'Test', false); });
    await wait('the fail card', () => !!window.__preview.game.state().fail); await E(() => window.__preview.game._game.retry());
    s = await hs(); check('Retry: still Bhanu, with what he had at the checkpoint', s.active === 'p_bhanu' && s.money === 1 && s.recs.includes('p_sainik'), { active: s.active, money: s.money });
    await quit(); s = await hs(); const r = await E(() => window.__preview.heroes.rec('p_sainik'));
    check('the mission left: he goes on as Bhanu; the Sainik\'s things wait', s.active === 'p_bhanu' && r.money === 5.5 && r.items.item_honey === 4 && r.dharma === 7, { rec: { money: r.money, dharma: r.dharma } });
    const w = await watched(); check('no frame without a body, with two, or beside himself', w.frames > 20 && !w.none && !w.two && !w.twice, w);
  }

  if (PARTS.includes('vasanti')) {
    await chapter(4); await E(() => window.__preview.game._game.flags.delete('hero.met.p_vasanti'));
    await start('ch04_words_in_a_strange_tongue'); await landed(); s = await hs();
    check('a Vasanti mission of chapter 4', s.active === 'p_vasanti' && s.body === 'p_vasanti' && s.height < 1.68, { body: s.body, height: s.height, card: s.card });
    await sleep(600); await shot('mission_vasanti_scene');
    const p = await E(() => window.__preview.heroes.play()); check('her hands are quicker, she is seen from less far', p.choke === 1.2 && p.seen === 0.75 && p.seeM < 35, p);
    await E(() => { const g = window.__preview.game._game; g.runner.failMission('test', 'Test', false); }); await wait('the fail card', () => !!window.__preview.game.state().fail);
    await E(() => { const g = window.__preview.game._game; g.hud.failScreen(null); g.failInfo = null; g.runner.restart(); }); s = await hs(); check('Restart: still Vasanti', s.active === 'p_vasanti' && s.body === 'p_vasanti'); await quit();
  }

  if (PARTS.includes('inside')) {
    // a mission that changes the hero in the middle, with that hero standing there as a person
    await chapter(8); await E(() => { const h = window.__preview.heroes; h.fly(false); });
    if ((await hs()).active !== 'p_sainik') { await E(() => window.__preview.heroes.go('p_sainik')); await E(() => window.__preview.heroes.goDone()); }
    await start('ch08_the_treasure_home');
    await E(() => { const g = window.__preview.game._game; g.endCine(true); g.runner.dialogue.stopAll(); g.runner.queue.clear(); g.runner.enterStage('switch_to_bhanu'); g.runner.dialogue.stopAll(); g.endCine(true); });
    await wait('the change is asked for', () => { const g = window.__preview.game._game; if (g.runner.dialogue.current) g.bus.emit('SkipConversation', {}); return window.__preview.heroes.wanted() === 'p_bhanu'; });
    let n = await E(() => window.__preview.heroes.npcs()); check('Bhanu stands there as a person', n.some((x) => x.npc === 'npc_p_bhanu' && x.shown), n);
    const pr = await E(() => { const g = window.__preview.game._game; g.updatePrompt(); return g.hud.lastPrompt; }); check('the prompt asks for him', /Bhanu|भानु/.test(pr || ''), pr);
    await shot('inside_1_prompt');
    await E(() => window.__preview.heroes.fly(true)); await E(() => window.__preview.game._game.interact()); await landed();
    s = await hs(); n = await E(() => window.__preview.heroes.npcs());
    check('now he is Bhanu, and Bhanu does not stand there twice', s.active === 'p_bhanu' && s.body === 'p_bhanu' && !n.some((x) => x.npc === 'npc_p_bhanu' && x.shown), n);
    await shot('inside_2_bhanu');
    const cp = await E(() => { const g = window.__preview.game._game; const c = JSON.parse(JSON.stringify(window.__preview.heroes.save())); g.runner.failMission('test', 'Test', false); return { active: c.active, ids: Object.keys(c.heroes) }; });
    await wait('the fail card', () => !!window.__preview.game.state().fail); await E(() => window.__preview.game._game.retry()); await E(() => window.__preview.heroes.settle());
    s = await hs(); check('Retry goes back to the checkpoint\'s hero', s.active === cp.active && s.body === cp.active, { cp, active: s.active });
    await quit(); await E(() => window.__preview.heroes.fly(true));
    const w = await watched(); check('never two of him, never none', !w.none && !w.two && !w.twice, w);
  }

  if (PARTS.includes('wheel')) {
    await chapter(5); await E(() => { const h = window.__preview.heroes; h.quiet(); });
    await sleep(700); s = await hs();
    if (s.active !== 'p_sainik') { await E(() => window.__preview.heroes.go('p_sainik')); await E(() => window.__preview.heroes.goDone()); await landed(); }
    // by touch: the button, then a portrait
    await draw(1); let b = await page.$('.hc-btn[data-hc="heroes"].on'); if (!b) { await page.tap('.hc-btn[data-hc="more"]'); await sleep(400); await shot('wheel_tray', 1); b = await page.$('.hc-btn[data-hc="heroes"].on'); }
    check('the hero button is there', !!b); if (b) await b.tap(); await wait('the wheel', () => window.__preview.heroes.state().wheel);
    const it = await E(() => window.__preview.heroes.wheelItems()); check('three heroes on it, each with a place', it.length === 3 && it.every((x) => x.why === null), it.map((x) => x.label));
    await sleep(350); await shot('wheel_open');
    const from = await E(() => { const g = window.__preview.game._game; g.money = 3.25; g.sys.heroHp = 70; return window.__preview.state(); });
    await page.tap('[data-hs="p_bhanu"]'); await wait('the change', () => window.__preview.heroes.state().flying); await sleep(300);
    await wait('up', () => window.__preview.heroes.state().flying !== 'up'); await shot('sky', 1); await landed(); s = await hs();
    const at = await E(() => window.__preview.state()); const km = Math.hypot(at.x_km - from.x_km, at.y_km - from.y_km);
    check('Bhanu, at his place', s.active === 'p_bhanu' && s.body === 'p_bhanu' && km > 0.03, { km: +km.toFixed(3), times: s.times.at(-1), jump: s.jump });
    report.numbers.wheel_change = s.times.at(-1); await shot('free_bhanu');
    // by keys: F7, then Alt held with an arrow
    await page.keyboard.press('F7'); await wait('F7', () => window.__preview.heroes.state().active === 'p_vasanti'); await landed(); await shot('free_vasanti');
    await page.keyboard.down('Alt'); await wait('the wheel by Alt', () => window.__preview.heroes.state().wheel); await page.keyboard.press('ArrowLeft'); await sleep(200);
    const ts = await E(() => window.__preview.game._game.c.heroControls.timeScale); await page.keyboard.up('Alt');
    await wait('the Sainik by Alt', () => window.__preview.heroes.state().active === 'p_sainik'); await landed(); s = await hs(); const back = await E(() => window.__preview.state());
    check('the Sainik again: where he was left, with his purse and wounds', s.money === 3.25 && s.hp >= 69 && s.hp < 80 && Math.hypot(back.x_km - from.x_km, back.y_km - from.y_km) < 0.004, { money: s.money, hp: s.hp, m: Math.round(Math.hypot(back.x_km - from.x_km, back.y_km - from.y_km) * 1000) });
    check('the time runs at a fifth under the wheel', ts === 0.2, ts);
    // not now
    const no = await E(async () => { const g = window.__preview.game._game, h = window.__preview.heroes, c = g.c.heroControls, out = {}; g.heat.level = 2; out.heat = h.why('p_bhanu'); out.went = h.go('p_bhanu'); g.heat.level = 0; await c.mount.spawnHorse(); c.mount.horse.pos.copy(c.state.pos); c.mount.mount(); out.horse = h.why('p_bhanu'); c.mount.dismount(true); g.progress.chapter = 3; out.early = h.why('p_vasanti'); g.progress.chapter = 5; g.sabha = { on: true }; out.room = h.why('p_bhanu'); g.sabha = null; return out; });
    check('not while wanted, on a horse, in a room, before she is met', no.heat === 'danger' && !no.went && no.horse === 'get_off' && no.early === 'not_met' && no.room === 'not_in_room', no);
    const w = await watched(); check('no frame without a body, with two, or beside himself', !w.none && !w.two && !w.twice, w);
    // a change in a narrow lane: not through the house behind him, and nothing jumps when the camera is down; under a thatch it is a dark moment
    for (const [what, x, y, yaw, dark] of [['a house close behind him', 9.3337, 9.2457, 5.5, false], ['under the thatch of its veranda', 9.3337, 9.2457, 5.5, true]]) {
      const r = await E(async ([x, y, yaw, under]) => { const P = window.__preview, g = P.game._game, H = g.heroes; P.teleportKm(x, y); if (P.land) await P.land.ready(x, y); await new Promise((q) => setTimeout(q, 1500)); const S = g.state; S.yaw = yaw; S.camYaw = yaw; S.camPitch = -0.28; S.camDist = 4.2;
        if (under) { const V0 = S.pos.clone(); let best = null; for (let r = 0.5; r <= 5 && !best; r += 0.5) for (let a = 0; a < 16 && !best; a++) { const p = V0.clone(); p.x += Math.sin(a * Math.PI / 8) * r; p.z += Math.cos(a * Math.PI / 8) * r; const y = g.c.world.heightAt(p, false); if (y === null || Math.abs(y - V0.y) > 0.4) continue; p.y = y; const h = p.clone(); h.y += 1.6; const u = h.clone(); u.y += 6; const e = V0.clone(); e.y += 1.6; if (!g.lineOfSight(h, u) && g.lineOfSight(e, h)) best = p; } if (best) S.pos.copy(best); } await new Promise((q) => setTimeout(q, 1500));
        const k = g.c.world.toWorldKm(S.pos), A = { x: k.x, y: k.y }, head = S.pos.clone(); head.y += 1.6; const done = H.fly({ id: H.active, A, B: A, plan: { km: 0, height: 46, up: 1.2, pan: 0, down: 1.2 }, lines: [] }), dark = !!document.querySelector('.hs-dark.on'); if (H.flight) H.flight.yaw = yaw; await done;
        const b = H.below().pos; return { dark, clear: g.lineOfSight(head, b), m: +b.distanceTo(head).toFixed(1) }; }, [x, y, yaw, dark]);
      check(`a change of hero, ${what}`, r.dark === dark && r.clear && r.m < 4.5, r);
    }
  }

  if (PARTS.includes('saves')) {
    await chapter(5); const made = {};
    for (const id of ['p_bhanu', 'p_vasanti', 'p_sainik']) {
      await E(async (x) => { const h = window.__preview.heroes; h.fly(false); if (h.state().active !== x) { h.go(x); await h.goDone(); } const g = window.__preview.game._game; g.money = { p_sainik: 11, p_bhanu: 12.5, p_vasanti: 13 }[x]; g.progress.dharma = { p_sainik: 1, p_bhanu: 2, p_vasanti: 3 }[x]; g.items.set('item_curd', { p_sainik: 1, p_bhanu: 2, p_vasanti: 3 }[x]); }, id);
      made[id] = await E(async (x) => { const g = window.__preview.game._game; g.campaign.st.chapter = 5; await window.__preview.ui.saveTo('manual_0' + ({ p_bhanu: 1, p_vasanti: 2, p_sainik: 3 }[x])); return window.__preview.state(); }, id);
    }
    const saves = await E(() => window.__preview.ui.saves()); check('each save names its hero', ['manual_01', 'manual_02', 'manual_03'].every((k, i) => saves.find((q) => q.slot === k)?.header.active_hero === ['p_bhanu', 'p_vasanti', 'p_sainik'][i]), saves.map((q) => [q.slot, q.header.active_hero]));
    for (const [slot, id, money] of [['manual_02', 'p_vasanti', 13], ['manual_01', 'p_bhanu', 12.5], ['manual_03', 'p_sainik', 11]]) {
      await E((x) => window.__preview.ui.loadSlot(x), slot); await wait('play again', () => window.__preview.ui.mode() === 'play'); await E(() => window.__preview.heroes.settle()); s = await hs(); const p = await E(() => window.__preview.state());
      check(`${slot}: loads on ${id} with what is his`, s.active === id && s.body === id && s.money === money && s.items.item_curd === { p_sainik: 1, p_bhanu: 2, p_vasanti: 3 }[id] && Math.hypot(p.x_km - made[id].x_km, p.y_km - made[id].y_km) < 0.003, { active: s.active, body: s.body, money: s.money, recs: s.recs, dharma: s.dharma });
    }
    // an old save: the Sainik alone; then a broken entry, an unknown active hero, an old save inside a mission of Bhanu's
    // (a save without a checksum is read as it is: saves.js verify)
    const put = (slot, src) => E(([sl, code]) => { const k0 = Object.keys(localStorage).find((k) => k.endsWith('save.manual_03')); const raw = JSON.parse(localStorage.getItem(k0)); new Function('v', code)(raw); delete raw.checksum; localStorage.setItem(k0.replace('manual_03', sl), JSON.stringify(raw)); }, [slot, src]);
    {
      const old = 'v.header.slot = "SLOT"; const h = v.body.heroes.p_sainik; delete h.kit; delete h.arms; delete h.left_at; delete h.prana; delete h.kings_men; v.body.heroes = { p_sainik: h }; v.body.world.flags["econ.kit"] = JSON.stringify({ swords: ["item_sword_iron"], long: ["item_mace"], shields: [], arrows: 9 });';
      for (const [slot, code, what] of [['manual_04', old, 'an old save'], ['manual_05', 'v.header.slot = "SLOT"; v.header.active_hero = "p_bhanu"; v.body.heroes.p_bhanu = 7; v.body.heroes.p_nobody = {};', 'a broken entry'], ['manual_06', 'v.header.slot = "SLOT"; v.header.active_hero = "p_nobody";', 'an unknown hero']]) {
        await put(slot, code.replace('SLOT', slot)); await E((x) => window.__preview.ui.loadSlot(x), slot); await wait('play again', () => window.__preview.ui.mode() === 'play'); s = await hs();
        check(`${what}: loads on the Sainik, nothing of his lost`, s.active === 'p_sainik' && s.body === 'p_sainik' && s.money === 11 && s.items.item_curd === 1 && s.dharma === 1 && (slot !== 'manual_04' || (/item_sword_iron/.test(s.arms) && /"arrows":9/.test(s.arms))), { active: s.active, money: s.money, arms: s.arms });
      }
      // an old save inside a mission of Bhanu's (it was played with the Sainik then): it goes on as Bhanu, the Sainik keeps his
      await E(() => window.__preview.ui.loadSlot('manual_03')); await wait('play again', () => window.__preview.ui.mode() === 'play'); await start('ch02_race_for_anga'); await E(() => window.__preview.heroes.settle());
      await E(() => { const g = window.__preview.game._game; g.runner.dialogue.stopAll(); g.endCine(true); g.runner.enterStage('night_check'); });
      await E(() => window.__preview.ui.saveTo('manual_07')); await E(() => window.__preview.ui.loadSlot('manual_07')); await wait('play again', () => window.__preview.ui.mode() === 'play'); s = await hs();
      const st = () => E(() => { const g = window.__preview.game._game; return { stage: g.runner.ctx && g.runner.ctx.stageId, goad: g.items.get('item_drivers_goad') || 0, sainik: window.__preview.heroes.rec('p_sainik') }; });
      let q = await st(); check('a save inside his mission: Bhanu, at the checkpoint', s.active === 'p_bhanu' && s.body === 'p_bhanu' && q.stage === 'night_check' && q.goad >= 1 && q.sainik.money === 11, { active: s.active, stage: q.stage, goad: q.goad, sainik: q.sainik && q.sainik.money });
      await E(() => { const k0 = Object.keys(localStorage).find((k) => k.endsWith('save.manual_07')); const v = JSON.parse(localStorage.getItem(k0)); const h = v.body.heroes.p_sainik; h.inventory.push({ id: 'item_drivers_goad', count: 1 }); h.position = v.body.heroes.p_bhanu.position;
        for (const k of ['kit', 'arms', 'left_at', 'prana', 'kings_men']) delete h[k]; v.body.heroes = { p_sainik: h }; v.header.active_hero = 'p_sainik'; v.header.slot = 'manual_08'; const c = v.body.missions.active.checkpoint; for (const k of ['hero', 'switches', 'rec', 'others']) delete c[k]; delete v.checksum; localStorage.setItem(k0.replace('manual_07', 'manual_08'), JSON.stringify(v)); });
      await E(() => window.__preview.ui.loadSlot('manual_08')); await wait('play again', () => window.__preview.ui.mode() === 'play'); s = await hs(); q = await st();
      check('an old save inside his mission: it goes on as Bhanu, the Sainik keeps what is his', s.active === 'p_bhanu' && s.body === 'p_bhanu' && q.stage === 'night_check' && q.goad >= 1 && q.sainik.money === 11 && q.sainik.items.item_curd === 1 && !q.sainik.items.item_drivers_goad, { active: s.active, stage: q.stage, goad: q.goad, sainik: q.sainik && { money: q.sainik.money, items: q.sainik.items } });
      await quit();
    }
    await E(() => window.__preview.heroes.fly(true));
  }

  if (PARTS.includes('looks')) {
    await chapter(5); await E(() => { const h = window.__preview.heroes; h.fly(false); h.quiet(); });
    const pose = async (name, fn, secs = 0.8, side = 2.6) => { await E(fn); await sleep(secs * 1000); await E((d) => { const g = window.__preview.game._game, s = g.state; g.camOverride = () => { const p = g.c.hero.obj.position, a = s.yaw + d; const c = p.clone(); c.x += Math.sin(a) * 3.1; c.z += Math.cos(a) * 3.1; c.y += 1.35; const l = p.clone(); l.y += 0.95; return { pos: c, look: l }; }; }, side); await shot(name, 2); };
    for (const id of ['p_sainik', 'p_bhanu', 'p_vasanti']) {
      await E(async (x) => { const h = window.__preview.heroes; if (h.state().active !== x) { h.go(x); await h.goDone(); } await h.settle(); const g = window.__preview.game._game; const p = g.locF0('loc_hastinapura_west_gate') || g.heroF0(); void p; }, id); await sleep(600);
      const n = id.slice(2);
      await pose(`${n}_stand`, () => { const c = window.__preview.game._game.c.heroControls; c.weapons.drawn = false; c.weapons.refresh(); }, 0.5, 0.5);
      await pose(`${n}_back`, () => {}, 0.1, 3.6);
      await pose(`${n}_walk`, () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' })), 1.2, 1.4);
      await E(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' })));
      await pose(`${n}_weapon`, () => { const c = window.__preview.game._game.c.heroControls; c.weapons.toggleDraw(); }, 0.6, 0.6);
      await pose(`${n}_strike`, () => { const c = window.__preview.game._game.c.heroControls; const a = c.melee; a.light(); const t = setInterval(() => { if (a.attack) { a.attack.t = a.attack.dur * 0.5; } }, 10); setTimeout(() => clearInterval(t), 4000); }, 0.3, 0.9);
      if (id === 'p_bhanu') { await sleep(3500); await pose('bhanu_goad', () => { const c = window.__preview.game._game.c.heroControls; c.weapons.choose('goad'); }, 0.5, 0.6); }
      await sleep(3800); await pose(`${n}_crouch`, () => { const c = window.__preview.game._game.c.heroControls; c.weapons.drawn = false; c.weapons.refresh(); c.moves.crouch = true; }, 0.6, 1.2);
      await pose(`${n}_ride`, async () => { const c = window.__preview.game._game.c.heroControls; c.moves.crouch = false; await c.mount.spawnHorse(); c.mount.horse.pos.copy(c.state.pos); c.mount.mount(); }, 1.5, 1.4);
      await pose(`${n}_drive`, async () => { const c = window.__preview.game._game.c.heroControls; c.mount.dismount(true); c.scene.remove(c.mount.horse.H.o); c.mount.horse = null; await c.mount.spawnChariot('chariot', 0); c.mount.board(); }, 1.5, 1.4);
      await E(() => { const c = window.__preview.game._game.c.heroControls; c.mount.leaveChariot(); window.__preview.game._game.camOverride = null; });
    }
    await E(() => window.__preview.heroes.fly(true));
  }

  if (PARTS.includes('far')) {
    // far out on the land: the ground is there before the camera comes down, he stands on it; a save out there comes back
    await chapter(12); await E(() => { const h = window.__preview.heroes; h.quiet(); h.fly(false); }); s = await hs(); if (s.active !== 'p_bhanu') await E(async () => { const h = window.__preview.heroes; h.go('p_bhanu'); await h.goDone(); await h.settle(); });
    const stand = () => E(() => { const p = window.__preview, g = p.game._game, w = g.c.world, st = p.state(); const L = w.land, c = L.terrain.chunks.get(Math.floor(st.x_km) + ',' + Math.floor(st.y_km)); return { x: st.x_km, y: st.y_km, off: +(g.state.pos.y - w.heightAt(g.state.pos)).toFixed(2), ground: w.tileAt(st.x_km, st.y_km) ? 'tile' : c && c.segs ? 'land ' + c.segs : 'none', height: +w.heightAt(g.state.pos).toFixed(1) }; });
    await E(() => { window.__preview.heroes.fly(true); const r = window.__preview.heroes.rec('p_sainik'); r.left = -99999; r.place = { region: null, x_km: 1.9, y_km: 2.3, z_m: null, heading_deg: 0 }; });
    const T = await E(() => window.__preview.heroes.wheelItems().find((x) => x.id === 'p_sainik').label); check('chapter 12: the Sainik is in Viratanagara', /Viratanagara|विराटनगर/.test(T), T);
    await E(() => window.__preview.heroes.go('p_sainik')); await wait('over', () => window.__preview.heroes.state().flying === 'over'); await shot('far_1_sky', 1);
    let low = null; await wait('down', () => window.__preview.heroes.state().flying !== 'over'); low = await stand(); await landed(); s = await hs(); let q = await stand();
    check('the ground is there before the camera comes down', low.ground !== 'none' && Math.abs(low.off) < 0.3, low); check('he stands on it', s.active === 'p_sainik' && s.body === 'p_sainik' && Math.hypot(q.x - 1.8, q.y - 2.0) < 1 && Math.abs(q.off) < 0.3, { q, times: s.times.at(-1) }); report.numbers.far_change = s.times.at(-1);
    await sleep(1500); await shot('far_2_viratanagara');
    await E(() => window.__preview.ui.saveTo('manual_09')); await E(() => { window.__preview.heroes.fly(false); window.__preview.heroes.go('p_vasanti'); }); await E(() => window.__preview.heroes.goDone()); q = await stand(); check('Vasanti in the city again', (await hs()).active === 'p_vasanti' && q.ground === 'tile' && Math.abs(q.off) < 0.6, q);
    const at = low; await E(() => window.__preview.ui.loadSlot('manual_09')); await wait('play again', () => window.__preview.ui.mode() === 'play'); q = await stand(); s = await hs(); check('the save out on the land: he stands there again', s.active === 'p_sainik' && Math.hypot(q.x - at.x, q.y - at.y) < 0.02 && Math.abs(q.off) < 0.3 && q.ground !== 'none', q);
    await E(() => window.__preview.heroes.fly(true)); const w = await watched(); check('no frame without a body, with two, or beside himself', !w.none && !w.two && !w.twice, w);
  }

  if (PARTS.includes('others')) {
    // the one who is not played stands where he was left; the player goes on as him: he is not there twice.  Bhanu's focus
    await chapter(5); await E(() => { const h = window.__preview.heroes; h.fly(false); h.quiet(); });
    await E(async () => { const h = window.__preview.heroes; if (h.state().active !== 'p_sainik') { h.go('p_sainik'); await h.goDone(); } window.__at = { ...window.__preview.state() }; h.go('p_bhanu'); await h.goDone(); await h.settle(); });
    await E(() => { const g = window.__preview.game._game, p = window.__at; const q = g.kmToF0({ x: p.x_km + 0.011, y: p.y_km }); g.placeHero(g.onGround(q)); g.state.yaw = g.state.camYaw = -Math.PI / 2; });
    await wait('the Sainik stands there', () => window.__preview.heroes.npcs().some((x) => x.npc === 'npc_p_sainik' && x.shown && x.rig)); await sleep(600);
    let n = await E(() => window.__preview.heroes.npcs()); check('Bhanu sees the Sainik where he was left', n.length === 1 && n[0].d < 16, n);
    await E(() => { const g = window.__preview.game._game, m = [...g.npcs.values()].find((x) => x.npcId === 'npc_p_sainik'); const d = m.pos.clone().sub(g.heroF0()); g.state.yaw = g.state.camYaw = Math.atan2(d.x, d.z); }); await sleep(300); await shot('others_seen');
    await E(async () => { const h = window.__preview.heroes; h.go('p_sainik'); await h.goDone(); await h.settle(); }); await sleep(900);
    n = await E(() => window.__preview.heroes.npcs()); s = await hs(); check('now he is him: Bhanu stands there instead, the Sainik once', s.active === 'p_sainik' && !n.some((x) => x.npc === 'npc_p_sainik' && x.shown) && n.some((x) => x.npc === 'npc_p_bhanu'), n);
    await E(() => { const g = window.__preview.game._game, m = [...g.npcs.values()].find((x) => x.npcId === 'npc_p_bhanu'); if (!m) return; const d = m.pos.clone().sub(g.heroF0()); g.state.yaw = g.state.camYaw = Math.atan2(d.x, d.z); }); await sleep(300); await shot('others_bhanu');
    await E(async () => { const h = window.__preview.heroes; h.go('p_bhanu'); await h.goDone(); await h.settle(); const c = window.__preview.game._game.c.heroControls; await c.mount.spawnHorse(); c.mount.horse.pos.copy(c.state.pos); c.mount.mount(); }); await sleep(600);
    const f = await page.$('.hc-btn[data-hc="third"].on'); check('Bhanu in the saddle: the focus button', !!f); if (f) await f.tap(); await sleep(300);
    const z = await E(() => ({ focus: window.__preview.heroes.state().focus, time: window.__preview.game._game.c.heroControls.timeScale, turn: window.__preview.heroes.play().turnK, meter: window.__preview.heroes.state().meter, tire: window.__preview.game._game.c.heroControls.mount.horse.stam }));
    check('focus: half speed, the horse turns tighter and tires less', z.focus && z.time === 0.5 && z.turn > 1.1 && z.tire && z.tire.gallop < 3.2, z); await shot('bhanu_focus');
    await wait('the focus runs out', () => !window.__preview.heroes.state().focus, null, 20000); check('after some seconds it is over', (await hs()).meter < 5, (await hs()).meter);
    await E(() => { window.__preview.game._game.c.heroControls.mount.dismount(true); window.__preview.heroes.fly(true); });
  }

  if (PARTS.includes('close')) {
    // near: what hangs on the body and lies in the hand, on open ground, without the HUD
    await chapter(5); await E(() => { const h = window.__preview.heroes; h.fly(false); h.quiet(); const st = document.createElement('style'); st.textContent = '#hero-ui,#game-ui,#labels,#minimap,.ui-pausebtn,.hm-strip{opacity:0!important}'; document.head.appendChild(st); window.__home = { ...window.__preview.state() }; });
    const cam = (side, dist, h, at) => E(([d, r, y, l]) => { const g = window.__preview.game._game, s = g.state; g.camOverride = () => { const p = g.c.hero.obj.position, a = s.yaw + d; const c = p.clone(); c.x += Math.sin(a) * r; c.z += Math.cos(a) * r; c.y += y; const k = p.clone(); k.y += l; return { pos: c, look: k }; }; }, [side, dist, h, at]);
    const c0 = 'const g = window.__preview.game._game, c = g.c.heroControls, a = c.melee;';
    const strike = (t) => page.evaluate(`(() => { ${c0} a.combo = 0; a.light(); clearInterval(window.__sk); window.__sk = setInterval(() => { if (a.attack) a.attack.t = a.attack.dur * ${t}; }, 5); setTimeout(() => clearInterval(window.__sk), 3500); })()`);
    for (const id of ['p_sainik', 'p_bhanu', 'p_vasanti']) {
      await E(async (x) => { const h = window.__preview.heroes; if (h.state().active !== x) { h.go(x); await h.goDone(); } await h.settle(); const p = window.__home; window.__preview.game._game.placeHero(window.__preview.game._game.onGround(window.__preview.game._game.kmToF0({ x: p.x_km, y: p.y_km }))); window.__preview.game._game.state.yaw = 2.2; }, id); await sleep(500);
      const n = id.slice(2); console.log('  ' + n, JSON.stringify((await hs()).attached));
      await cam(0.5, 2.1, 1.35, 1.05); await sleep(300); await shot(`close_${n}_1`); await cam(-0.9, 1.7, 1.2, 0.95); await sleep(300); await shot(`close_${n}_2`); await cam(3.5, 2.1, 1.35, 1.05); await sleep(300); await shot(`close_${n}_3`);
      const arms = await page.evaluate(`(() => { ${c0} return c.weapons.wheelItems().filter((x) => x.carried && x.id !== 'fists' && x.id !== 'shield' && x.id !== 'bow').map((x) => x.id); })()`); console.log('  carries', arms.join(' '));
      for (const w of arms) { await page.evaluate(`(() => { ${c0} c.weapons.choose('${w}'); })()`); await cam(-0.9, 1.9, 1.3, 1.1); await sleep(700); await shot(`close_${n}_${w}`); await strike(0.55); await sleep(250); await shot(`close_${n}_${w}_hit`); await sleep(3600); }
      await page.evaluate(`(() => { ${c0} c.weapons.holster(); })()`);
    }
    await E(() => { window.__preview.game._game.camOverride = null; window.__preview.heroes.fly(true); });
  }

  if (PARTS.includes('measure')) {
    await chapter(5); await E(() => { window.__preview.heroes.quiet(); window.__preview.heroes.fly(true); });
    const mem = () => E(() => { if (window.gc) { window.gc(); window.gc(); } const p = window.__preview, i = p.renderer ? p.renderer().info : p.game._game.c.renderer.info; return { heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6), geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs.length, bodies: window.__preview.bodies.list.length, heroes: window.__preview.bodies.list.filter((b) => /p_(sainik|bhanu|vasanti)/.test(b.url)).length }; });
    const turn = async (k) => { for (let i = 0; i < k; i++) { await E(async (x) => { const h = window.__preview.heroes; const id = ['p_bhanu', 'p_vasanti', 'p_sainik'].filter((y) => y !== h.state().active)[x % 2]; h.go(id); await h.goDone(); await h.settle(); }, i); await landed(); if (i % 5 === 4) step(`change ${i + 1}`); } };
    // the first time a body is read (nothing of it in memory): how long that takes here
    report.numbers.first_read = await E(async () => { const c = window.__preview.game._game.c, out = {}; for (const id of ['p_bhanu', 'p_vasanti']) { const ch = window.__preview.game._game.manifest.characters.find((x) => x.id === id); const t = performance.now(); const kept = window.__preview.bodies.list.some((b) => b.url.endsWith(ch.glb)); await c.prepareCharacter(c.base + ch.glb + '?cold', ch.colours); out[id] = { ms: Math.round(performance.now() - t), kept }; } return out; });
    console.log('  first read ' + JSON.stringify(report.numbers.first_read));
    await turn(3); await draw(2); await sleep(500); const a = await mem(); await turn(20); await draw(2); await sleep(500); const c = await mem(); s = await hs();
    const ms = s.times.slice(-20).map((x) => x.ms).sort((x, y) => x - y), rd = s.times.slice(-20).map((x) => x.ready - x.top).sort((x, y) => x - y);
    report.numbers.twenty = { before: a, after: c, change_ms: { min: ms[0], median: ms[10], max: ms[19] }, work_at_the_top_ms: { min: rd[0], median: rd[10], max: rd[19] } };
    console.log('  numbers ' + JSON.stringify(report.numbers.twenty));
    check('20 changes leave nothing behind', c.geometries - a.geometries < 40 && c.textures - a.textures < 12 && c.heapMB - a.heapMB < 40, { before: a, after: c });
    check('a change is short', ms[10] < 9000, ms);
    const w = await watched(); check('no frame without a body, with two, or beside himself', !w.none && !w.two && !w.twice, w);
  }
} catch (e) { check('the test ran to its end', false, String(e && e.stack || e).slice(0, 600)); }
report.ok = !report.errors.length && report.checks.every((c) => c.ok);
fs.writeFileSync(path.join(OUT, `report_${PARTS.join('_').slice(0, 40)}.json`), JSON.stringify(report, null, 1));
console.log(`${report.ok ? 'PASSED' : 'FAILED'} ${report.checks.filter((c) => c.ok).length} / ${report.checks.length}, page errors ${report.errors.length}`);
await browser.close(); server.close(); process.exit(report.ok ? 0 : 1);
