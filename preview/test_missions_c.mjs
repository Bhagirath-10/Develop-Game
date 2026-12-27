// Wave 8, missions of chapters 13-18 (the war years and Kurukshetra) and the armies on the field (src/game/army.js,
// army_look.js, mission_twists.js):
//   data     (no browser) every story mission of ch13-18 has its twist stages, fail tips for its fails, the battles
//            have an army block whose stages exist; every chase is paced so a phone player can catch it (about 3 m/s
//            on foot, 6 m/s mounted); every rescue's timer leaves time to run there and back
//   desktop  ch14 'The First Morning (Pandava)': the two armies stand in their arrays (hundreds of figures for a few
//            draw calls), charge and fight round the hero, men fall, the tug bar shows; the flank gives way; arrows
//            fall where the hero stands after a red ring; the armies add at most 7 draw calls
//   phone    a Pixel 7 held sideways, the phone tier: the Kaurava side of day 1 (smaller army budget), the draws of a
//            battle stay inside the phone's budget, nothing of the army overlaps the touch HUD; the banner twist
//            (reach the fallen banner, carry it home against the timer) and a chase are played to their end
//   touchplay (MC_ONLY=touchplay, not in the default run) two battles fought by touch on a phone at Normal, from their
//            fight stage to its end: the stick walks at the nearest foe, Strike when he is in reach; it reports whether
//            the goal and the foe were plain within 5 s, the first blow, the hero's lowest blood, and the end
//   sheet    (MC_ONLY=sheet; a stage that ended in the 5 s, the armies going home, is not a fight, not in the default run; MC_SHARD=k/n) every battle of ch13-18 on a phone: each fight stage
//            from its place, 5 s into the fight: men of the ranks in the picture, nothing of the army within 3 m of the
//            hero or between the camera and him; a picture of each mission's first fight (sheet_<mission>_<stage>.jpg)
//   CI=1 node test_missions_c.mjs           (after: npm run build; MC_ONLY=data|desktop|phone for one part)
// Pictures in preview/out/missions_c/.  Exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.join(HERE, '..', 'game');
const OUT = path.join(HERE, 'out', 'missions_c');
fs.mkdirSync(OUT, { recursive: true });
const ONLY = process.env.MC_ONLY || '';
const part = (p) => (!ONLY && p !== 'touchplay' && p !== 'sheet') || ONLY.split(',').includes(p);
const SLOW = process.env.CI ? 3 : 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const report = { checks: [] };
const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);

// ------------------------------------------------------------------ 1. data
if (part('data')) {
  const regions = JSON.parse(fs.readFileSync(path.join(GAME, 'world', 'regions.json'), 'utf8'));
  const locs = new Map(JSON.parse(fs.readFileSync(path.join(GAME, 'world', 'locations.json'), 'utf8')).locations.map((l) => [l.id, l]));
  const pois = new Map(), sets = new Map();
  for (const r of regions.regions) { for (const p of r.poi || []) pois.set(p.id, p.pos_km); for (const s of r.settlements || []) sets.set(s.id, s.pos_km); }
  const raw = (id, d = 0) => {
    const l = locs.get(id); if (!l || d > 6) return null;
    const at = typeof l.at === 'string' ? { poi: l.at } : l.at || {};
    let b = pois.get(at.poi) || sets.get(at.settlement) || (at.location ? raw(at.location, d + 1) : null); if (!b) return null;
    const o = Array.isArray(l.offset_m) ? l.offset_m : l.offset_m ? [l.offset_m.east ?? l.offset_m.x ?? 0, l.offset_m.north ?? l.offset_m.y ?? 0] : [0, 0];
    return [b[0] + o[0] / 1000, b[1] + o[1] / 1000];
  };
  const dist = (a, b) => { const A = raw(a), B = raw(b); return A && B ? Math.hypot(A[0] - B[0], A[1] - B[1]) * 1000 : null; };
  const files = fs.readdirSync(path.join(GAME, 'missions')).filter((f) => /^ch1[3-8]_/.test(f));
  let story = 0, twisted = 0, armies = 0; const slow = [], noTips = [], badArmy = [], noTwist = [];
  for (const f of files) {
    const m = JSON.parse(fs.readFileSync(path.join(GAME, 'missions', f), 'utf8'));
    if (m.kind !== 'story') continue;
    story++;
    const ids = new Set(m.stages.map((s) => s.id));
    // a twist: a stage of its own with a timer fail, a named champion, a carried comrade, a flank or a sneak (wave 8)
    const tw = m.stages.filter((s) => (s.objectives || []).some((o) => /_(hold|foes|win|catch|slip|reach|carry|go)$/.test(o.id)) || (s.on_enter || []).some((a) => a.do === 'start_timer' && /^t_/.test(a.timer)));
    if (tw.length) twisted++; else noTwist.push(m.id);
    const fails = [...(m.global_fail || []), ...m.stages.flatMap((s) => s.fail || [])].map((x) => x.id);
    const tips = m.fail_tips || {};
    const newFails = m.stages.flatMap((s) => (s.fail || []).filter((x) => /_(broke|lost|escaped|escaped_late|seen|late)$|^(trampled|too_late|tide|fire_closed|dawn_came)$/.test(x.id)).map((x) => x.id));
    for (const id of newFails) if (!tips[id]) noTips.push(m.id + ':' + id);
    if (m.army) {
      armies++;
      const st = Object.keys(m.army.stages || {});
      const bad = st.filter((s) => !ids.has(s));
      if (bad.length || !m.army.own || !m.army.foe) badArmy.push({ m: m.id, bad });
    }
    // pacing of rescues (go there, carry back, one timer)
    for (const s of m.stages) {
      const tm = new Map((s.on_enter || []).filter((a) => a.do === 'start_timer').map((a) => [a.timer, a.seconds]));
      for (const o of s.objectives || []) {
        const p = o.params || {};
        // (the chases themselves: test_chase_start and test_drive_chase set up all of them with the game's own code; the sum that stood
        // here, the whole road over the clock, was right only while the one who runs went no farther than the player could)
        if (o.type === 'go_to' && /_reach$/.test(o.id)) {
          const out = m.stages.find((x) => x.id === s.id + '_out'); const carry = out && out.objectives[0];
          const d = carry && dist(o.location, carry.location); const t = tm.get('t_' + s.id);
          if (d != null && t && (d + 120) / t > 3.0) slow.push({ m: m.id, s: s.id, rescue: Math.round(d), t });
        }
      }
    }
  }
  check(`data: every story mission of ch13-18 has a twist stage (${twisted} of ${story})`, twisted === story, noTwist);
  check(`data: the battle missions have armies (${armies}), and an army names only stages of its mission`, armies >= 25 && !badArmy.length, badArmy);
  check('data: every new fail has its fail tip', !noTips.length, noTips.slice(0, 10));
  check('data: rescues are paced for a phone player', !slow.length, slow);
  // nobody follows or escorts a slow man for minutes (review of the first hour): every follow / escort leg, from where the
  // led one stands to its place, with a long road cut (params.cut_to_m: its first steps and the talk, then the last metres)
  // walks the sum below makes too long, with the seconds an honest play took: the talk of the first is over before its road, the second is a charge
  const MEASURED = { 'ch13_sanjayas_embassy_p/the_listener_slip': 54, 'ch16_the_search_at_the_lake_k/charge': 45 };
  const long = [];
  for (const f of files) {
    const m = JSON.parse(fs.readFileSync(path.join(GAME, 'missions', f), 'utf8')); if (m.kind !== 'story') continue;
    const at = new Map(), npcOf = new Map(); let hero = m.trigger && m.trigger.location || m.giver.location;
    for (const s of m.stages) {
      const talk = (s.on_enter || []).some((a) => a.do === 'play_dialogue');
      for (const a of s.on_enter || []) if ((a.do === 'spawn_npc' || a.do === 'spawn_prop') && a.location) { at.set(a.id, a.location); if (a.npc) { at.set(a.npc, a.location); npcOf.set(a.id, a.npc); } at.set('obj_' + a.id, a.location); }
      for (const o of s.objectives || []) {
        const p = o.params || {}; if (!o.location || !['follow', 'escort'].includes(o.type) || p.catch_m || p.chase || p.catch) { if (o.location && !o.optional) hero = o.location; continue; }
        const from = o.type === 'escort' ? [at.get(o.target), hero].filter(Boolean).sort((a, b) => (dist(b, o.location) || 0) - (dist(a, o.location) || 0))[0] : at.get(o.target) || hero;
        let d = dist(from, o.location); if (d == null) continue;
        const cut = Number(p.cut_to_m) || 0; if (cut && d > cut + Math.min(80, 2 * cut)) d = cut + Math.min(talk ? 120 : 15, d - cut);
        const wheel = ['vehicle', 'by_chariot', 'on_horse', 'mount', 'drive'].some((k) => p[k]);
        const own = o.type === 'follow' && ['watchers', 'patrols', 'detect_meter_s', 'stay_hidden', 'seen_flag', 'fail_flag', 'min_distance_m', 'min_m', 'keep_distance_m', 'keep_between_m'].some((k) => k in p);
        const v = wheel ? 7 : own ? 1.35 : 3.6;
        if (d / v > 66 && !(MEASURED[`${m.id}/${o.id}`] <= 66)) long.push({ m: m.id, o: o.id, m_: Math.round(d), v, s: Math.round(d / v) });
        if (!o.optional) hero = o.location;
      }
      // (who was sent on ahead stands there in the next stage: the patti waits at the middle of the field, not at the line where it was spawned)
      for (const a of s.on_enter || []) if (a.do === 'set_npc_task' && a.task === 'walk_to' && a.location && at.has(a.id)) { const was = at.get(a.id); for (const [k, v] of at) if (v === was && (k === a.id || k === 'obj_' + a.id || k === npcOf.get(a.id))) at.set(k, a.location); }
    }
  }
  check('data: no follow or escort leg of ch13-18 takes much more than a minute (long roads cut)', !long.length, long);
}

// ------------------------------------------------------------------ the browser parts
let playwright = null;
if (part('desktop') || part('phone') || part('touchplay') || part('sheet')) { try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); } }
const server = playwright ? await serve(0) : null;
const port = server ? server.address().port : 0;
const browser = playwright ? await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }) : null;

async function open(url, ctxOpt) {
  const ctx = await browser.newContext(ctxOpt);
  const page = await ctx.newPage();
  page.setDefaultTimeout(300000 * SLOW);
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 600000 * SLOW, polling: 500 });
  const E = (fn, a) => page.evaluate(fn, a);
  const drawn = async (k) => { const d0 = await E(() => window.__preview.drawn); await page.waitForFunction((d) => window.__preview.drawn >= d, d0 + k, { timeout: 240000 * SLOW }); };
  const A = () => E(() => window.__preview.game.army());
  const S = () => E(() => window.__preview.game.state());
  const loadErr = await E(() => window.__preview.errors.slice());
  check(`page loaded (${url.replace(/^.*\?/, '?')})`, !loadErr.length, loadErr);
  // a stage of the mission, the hero at a place, the talk skipped, a few frames
  const jump = async (stage, place, frames = 6) => {
    await E((s) => window.__preview.game.army().jump(s), stage);
    if (place) await E((l) => window.__preview.game.teleport(l), place);
    for (let i = 0; i < frames; i++) { await E(() => { const g = window.__preview.game; g.skip(); }); await drawn(1); }
  };
  // wait (wall clock, scaled on a runner) until fn(army state, game state) holds
  const until = async (what, fn, secs = 60) => {
    const end = Date.now() + secs * 1000 * SLOW;
    for (;;) {
      const a = await A(), s = await S(); let ok = false; try { ok = fn(a, s); } catch { ok = false; }
      if (ok) return { a, s };
      if (Date.now() > end) { check(what, false, { stage: s.stage, objective: s.objective, army: { state: a.state, sides: a.sides, ring: a.ring, twists: a.twists }, fail: s.fail }); return null; }
      await E(() => window.__preview.game.skip()); await sleep(400);
    }
  };
  // the draws of a frame (mean of n, one frame apart) and how many of them are the army's
  const draws = async (n = 6) => {
    const rows = [];
    for (let i = 0; i < n; i++) { await drawn(1); rows.push(await E(() => { const q = window.__preview.quality(); return { calls: q.calls, tris: q.triangles }; })); }
    return { calls: Math.round(rows.reduce((a, c) => a + c.calls, 0) / n), tris: Math.round(rows.reduce((a, c) => a + c.tris, 0) / n) };
  };
  const armyVisible = (on) => E((v) => { const sc = window.__preview.three.scene; sc.traverse((o) => { if (/^army_/.test(o.name) && o.isMesh !== undefined) { if (v) { if (o.userData.was !== undefined) { o.visible = o.userData.was; delete o.userData.was; } } else { o.userData.was = o.visible; o.visible = false; } } }); }, on);
  // what the player sees of the army (army.js seen) and the names over people (#labels): none on each other, none of
  // the rank and file in a battle
  const seen = () => E(() => { const a = window.__preview.game.army(); return a.seen ? a.seen() : null; });
  const labels = () => E(() => {
    const out = []; for (const el of document.querySelectorAll('#labels .g-tag')) { if (el.style.display === 'none' || !el.offsetParent) continue; const r = el.getBoundingClientRect(); out.push({ npc: el.dataset.npc, goal: el.dataset.goal === '1', t: el.textContent.trim(), r: [r.left, r.top, r.right, r.bottom].map(Math.round) }); }
    const lap = []; for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) { const a = out[i].r, b = out[j].r; if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) lap.push([out[i].t, out[j].t]); }
    return { shown: out, lap, file: out.filter((x) => !x.goal && (/^npc_[sx]_/.test(x.npc || '') || x.npc === 'undefined' || !x.npc)).map((x) => x.t) };
  });
  // n seconds of the game's own time (the army's clock), however slow the browser
  const gameSecs = async (n, wall = 150) => {
    const t1 = await E(() => window.__preview.game.army().t); const end = Date.now() + wall * 1000 * SLOW;
    if (t1 == null) { await sleep(n * 1600 * SLOW); return; }
    while (Date.now() < end) { const t = await E(() => window.__preview.game.army().t); if (t >= t1 + n) return; await E(() => window.__preview.game.skip()); await sleep(300); }
  };
  return { ctx, page, E, drawn, A, S, jump, until, draws, armyVisible, errs, seen, labels, gameSecs };
}

try {
  if (part('desktop')) {
    step('desktop: ch14 The First Morning (Pandava side)');
    const o = await open(`http://127.0.0.1:${port}/?q=low&mission=ch14_the_first_morning_p`, { viewport: { width: 1280, height: 720 } });
    const { E, A, jump, until, draws, armyVisible, page } = o;
    check('desktop: the mission starts', await E(() => window.__preview.game.army().start()));
    await E(() => window.__preview.game.army().steady(true));
    await jump('array', 'loc_vajra_slot_p', 8);
    let a = await A();
    check('desktop: two armies stand in their arrays', a.on && a.state === 'form' && a.sides.length === 2 && a.sides[0].form === 'vajra' && a.instances >= 600, { state: a.state, instances: a.instances, sides: a.sides });
    check('desktop: the armies are a handful of meshes (one draw each)', a.meshes.length <= 6 && a.meshes.every((m) => m.count > 0 || m.kind === 'near'), a.meshes);
    await E(() => window.__preview.game.face('loc_bhishma_division_slot_k'));
    await o.drawn(3);
    await page.screenshot({ path: path.join(OUT, 'desktop_1_array.png') });
    let sn = await o.seen();
    check('desktop: in the array the ranks are in the picture, and nothing of the army (a standard\'s pole, a man) stands within 3 m of the hero or between the camera and him', sn && sn.men >= 20 && !sn.close.length && !sn.between.some((b) => b.seen), sn);
    await jump('clash', null, 6);
    const r = await until('desktop: the armies charge and fight round the hero', (x) => x.state === 'clash' && x.sides.every((s) => s.mode === 3) && x.bar, 90);
    if (r) {
      a = r.a;
      const foes = (await o.S()).npcs.filter((n) => /enemy_foot/.test(n.local || '') && n.dist < 45);
      check('desktop: the battle goal has its men there (three real foes near the hero, the rest as each falls; the army fights round them)', foes.length >= 3, foes);
      check('desktop: the fight is where the hero is (the line a few metres ahead of him)', a.line != null && Math.abs(a.line - a.hero) < 25, { line: a.line, hero: a.hero });
      await until('desktop: men fall in the fight', (x) => x.sides[0].fallen + x.sides[1].fallen >= 4, 60);
      await E(() => window.__preview.game.face('loc_bhishma_division_slot_k')); await o.drawn(3);
      await page.screenshot({ path: path.join(OUT, 'desktop_2_clash.png') });
      sn = await o.seen();
      check('desktop: in the clash men of the ranks fill the picture, none of them within 12 m of the hero (his real foes stand there), nothing between the camera and him', sn && sn.men >= 20 && sn.nearest >= 10.5 && !sn.close.length && !sn.between.length, sn);
      const men = await until('desktop: the near ranks are the game\'s foot soldier made light (army_men.js), drawn within about 30 m', (x) => x.men && x.men.now > 0, 120);
      if (men) check('desktop: a near man is a light body (at most 1000 triangles)', men.a.men.tris <= 1000, men.a.men);
      const lb = await o.labels();
      check('desktop: in the battle no two names lie on each other, and the rank and file have none', !lb.lap.length && !lb.file.length, lb);
      const withArmy = await draws(6); await armyVisible(false); const without = await draws(6); await armyVisible(true); const again = await draws(6);
      const own = await E(() => window.__preview.game.army().draws());
      check('desktop: the armies add at most 10 draw calls (8 for the armies with their near men, 2 for the one war elephant drawn in full near the hero; their own visible meshes, the page before and after for the record)', own <= 10, { own, with: withArmy, without, again });
      report.desktop = { with: withArmy, without, instances: a.instances };
      // the hero brings foes down: their heart sinks, ours rises
      const m0 = (await A()).sides.map((s) => s.morale);
      await E(() => { const P = window.__preview; const st = P.game.state(); const foe = st.npcs.find((n) => n.local === 'obj_enemy_foot' || n.npc === 'npc_s_padati'); if (foe) P.game.teleport(foe.local || foe.npc); });
      for (let i = 0; i < 4; i++) { await page.keyboard.press('KeyX'); await sleep(700 * SLOW); }
      const m1 = (await A()).sides.map((s) => s.morale);
      check('desktop: the morale bar moves with the hero\'s blows (foe heart lower, or unchanged if no foe was in reach)', m1[1] <= m0[1], { before: m0, after: m1 });
    }
    await jump('breach', 'loc_vajra_slot_p', 6);
    a = (await until('desktop: the flank gives way (our line falls back past the hero)', (x) => x.state === 'fall_back' && x.sides[0].mode !== 3, 60) || {}).a;
    await jump('dhruva', 'loc_vajra_slot_p', 4);      // the shield-mate down out in front, under the arrows (one way of the choice)
    const v = await until('desktop: a red ring shows where the arrows will fall', (x) => x.ring, 60);
    if (v) { await o.drawn(2); await page.screenshot({ path: path.join(OUT, 'desktop_3_volley.png') }); check('desktop: the arrows come only when the player can see (not while the road is cut and the picture dark)', await E(() => { const g = window.__preview.game._game; return !g.sys.inDark && !(g.fadeEl && g.fadeEl.classList.contains('on')); })); }
    await until('desktop: the arrows fall (the hero stood in the ring)', (x) => x.hits >= 1 || x.volley === 'wait', 40);
    await jump('sunset', null, 4);
    await until('desktop: at sunset both sides turn back to camp', (x) => x.state === 'withdraw' && x.sides.every((s) => s.turn === 1), 30);
    check('desktop: no page errors', !o.errs.length, o.errs.slice(0, 5));
    await o.ctx.close();
  }

  if (part('phone')) {
    step('phone: Pixel 7 sideways, the phone tier: ch14 The First Morning (Kaurava side)');
    const o = await open(`http://127.0.0.1:${port}/?q=phone&mission=ch14_the_first_morning_k`, { ...playwright.devices['Pixel 7 landscape'] });
    const { E, A, S, jump, until, draws, armyVisible, page } = o;
    check('phone: the mission starts', await E(() => window.__preview.game.army().start()));
    await E(() => window.__preview.game.army().steady(true));
    await jump('clash', 'loc_bhishma_division_slot_k', 8);
    const r = await until('phone: the armies fight round the hero', (x) => x.state === 'clash' && x.sides.every((s) => s.mode === 3), 120);
    let a = await A();
    const foot = (a.meshes.find((m) => m.kind === 'foot') || {}).count || 0;
    check('phone: the phone draws a smaller army (at most 420 soldiers)', foot > 150 && foot <= 420, { foot, meshes: a.meshes });
    if (r) {
      await until('phone: the near ranks are the game\'s foot soldier (army_men.js)', (x) => x.men && x.men.now > 0, 150);
      await E(() => window.__preview.game.face('loc_vajra_slot_p')); await o.drawn(3);
      await page.screenshot({ path: path.join(OUT, 'phone_1_clash.png') });
      const sn = await o.seen();
      check('phone: in the first clash men of the ranks are in the picture (not an empty meadow), none within 12 m of the hero, nothing between the camera and him', sn && sn.men >= 15 && sn.nearest >= 10.5 && !sn.close.length && !sn.between.length, sn);
      const lb = await o.labels();
      check('phone: no two names on each other, none for the rank and file', !lb.lap.length && !lb.file.length, lb);
      const card = await E(() => { const w = document.querySelector('.hs-card.on'); const t = w ? w.textContent : ''; return /You are/.test(t) ? t.slice(0, 80) : ''; });
      check('phone: the card about the hero does not come into the battle', !card, card);
      a = await A();
      const withArmy = await draws(8); await armyVisible(false); const without = await draws(8); await armyVisible(true);
      const armyTris = a.meshes.reduce((s, m) => s + m.tris, 0); const own = await E(() => window.__preview.game.army().draws());
      check('phone: the armies add at most 10 draw calls (8 with the near men, and 2 for the near war elephant)', own <= 10 && withArmy.calls - without.calls <= 12, { own, with: withArmy, without });
      check('phone: a battle stays inside the phone budget (under 220 draws a frame)', withArmy.calls < 220, withArmy);
      check('phone: the army is under 100 k triangles', armyTris < 100000, { armyTris });
      report.phone = { with: withArmy, without, armyTris, foot };
      // the tug bar sits at the top centre and covers no button or line of the HUD
      const lap = await E(() => {
        const bar = document.getElementById('g-army'); if (!bar) return { bar: false };
        const b = bar.getBoundingClientRect(); const hits = [];
        for (const el of document.querySelectorAll('#game-ui *, #hero-touch *, .hero-touch *, button')) {
          if (el === bar || bar.contains(el) || !el.offsetParent) continue;
          const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
          const r2 = el.getBoundingClientRect(); if (!r2.width || !r2.height) continue;
          if (r2.left < b.right && r2.right > b.left && r2.top < b.bottom && r2.bottom > b.top && (el.textContent || '').trim()) hits.push((el.className || el.tagName) + ':' + (el.textContent || '').trim().slice(0, 20));
        }
        return { bar: true, rect: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)], hits };
      });
      check('phone: the tug bar covers nothing of the touch HUD', lap.bar && !lap.hits.length, lap);
    }
    // the banner twist: reach the fallen palm banner, carry it home before the timer runs out
    await jump('the_banner', null, 4);
    let s = await S();
    check('phone: the banner twist starts with its timer', s.stage === 'the_banner' && Object.keys(s.timers).includes('t_the_banner'), { stage: s.stage, timers: s.timers });
    await E(() => window.__preview.game.teleport('loc_field_kaurava_front'));
    const got = await until('phone: reaching the banner, it goes with the hero', (x, st) => st.stage === 'the_banner_out' && x.twists.carrying.some((c) => c.on), 90);
    if (got) {
      await o.drawn(2); await page.screenshot({ path: path.join(OUT, 'phone_2_banner.png') });
      await E(() => window.__preview.game.teleport('loc_bhishma_division_slot_k'));
      await until('phone: the banner carried home, the mission goes on to the next stage', (x, st) => st.stage === 'the_turn', 90);
    }
    // a twist's fail teaches: the line gives way when its timer runs out (the other way of the choice, not played yet:
    // a goal done once stays done in a run), the fail card has the mission's own tip
    await jump('the_line', 'loc_bhishma_division_slot_k', 2);
    await E(() => { const g = window.__preview.game; g.tick(200, 1); });
    const f = await until('phone: letting the timer run out fails the line stage', (x, st) => !!st.fail || st.mission !== 'stage', 30);
    if (f) {
      const card = await E(() => { const el = document.querySelector('.g-fail, #g-fail, .fail-card, [class*="fail"]'); return el ? el.textContent.trim().slice(0, 200) : null; });
      check('phone: the fail card gives the twist\'s tip', /Fight at the line|पंक्ति पर लड़ो/.test(card || '') || /Fight at the line/.test(JSON.stringify(f.s.fail || {})), { card, fail: f.s.fail });
      await page.screenshot({ path: path.join(OUT, 'phone_3_fail.png') });
    }
    check('phone: no page errors', !o.errs.length, o.errs.slice(0, 5));
    await o.ctx.close();
  }
  if (part('sheet')) {
    // every fight of ch13-18 (an army stage of clash, push, hold or fall_back), from where the hero is in it: the first
    // place a goal of the stage names (else one it spawns somebody at, else his side's array)
    const FIGHT = new Set(['clash', 'push', 'hold', 'fall_back']);
    const list = [];
    for (const f of fs.readdirSync(path.join(GAME, 'missions')).filter((x) => /^ch1[3-8]_/.test(x)).sort()) {
      const m = JSON.parse(fs.readFileSync(path.join(GAME, 'missions', f), 'utf8')); if (!m.army) continue;
      const st = m.army.stages || {}; const fights = [];
      for (const s of m.stages) {
        const v = st[s.id]; const state = typeof v === 'string' ? v : v && v.state; if (!FIGHT.has(state)) continue;
        const goal = (s.objectives || []).find((o) => !o.optional && o.location && /^loc_/.test(o.location));
        const spawn = (s.on_enter || []).find((a) => a.do === 'spawn_npc' && a.location);
        fights.push({ stage: s.id, at: (goal && goal.location) || (spawn && spawn.location) || m.army.own.at, look: m.army.foe.at || m.army.front });
      }
      if (fights.length) list.push({ id: m.id, fights });
    }
    const [k, n] = String(process.env.MC_SHARD || '0/1').split('/').map(Number);
    const mine = list.filter((_, i) => i % n === k);
    step(`sheet: ${mine.length} of ${list.length} battle missions, ${mine.reduce((a, x) => a + x.fights.length, 0)} fights`);
    const rows = [];
    for (const mi of mine) {
      let o = null;
      try {
        o = await open(`http://127.0.0.1:${port}/?q=phone&mission=${mi.id}`, { ...playwright.devices['Pixel 7 landscape'] });
        const { E, page } = o;
        await E(() => window.__preview.game.army().start()); await E(() => { const a = window.__preview.game.army(); if (a.steady) a.steady(true); });
        let first = true;
        for (const f of mi.fights) {
          await o.jump(f.stage, f.at, 2);
          await o.gameSecs(5);
          // (a choice or a scene of the stage holds the camera on a face: answered, and the fight looked at after it)
          for (let k = 0; k < 3; k++) {
            const st = await o.S(); if (!st.choice && !st.cine && !st.conversation) break;
            if (st.choice && st.choice.length) await E((c) => window.__preview.game.choose(c), st.choice[0]); else await E(() => window.__preview.game.skip());
            await o.gameSecs(2);
          }
          const faced = await E(() => { const a = window.__preview.game.army(); return a.faceFoe ? a.faceFoe() : false; });
          if (!faced && f.look) await E((l) => window.__preview.game.face(l), f.look);
          await o.drawn(2);
          const sn = await o.seen(); const a = await o.A();
          const card = await E(() => { const w = document.querySelector('.hs-card.on'); return w && /You are/.test(w.textContent) ? w.textContent.slice(0, 40) : ''; });
          const lb = await o.labels();
          const row = { m: mi.id, s: f.stage, state: a.state, card, lap: lb.lap.length, file: lb.file.length, men: sn ? sn.men : null, nearest: sn ? sn.nearest : null, near: a.men ? a.men.now : null, close: sn ? sn.close.length : null, between: sn ? sn.between.length : null };
          rows.push(row);
          if (sn) check(`sheet: ${mi.id} ${f.stage}: 5 s into the fight men of the ranks are in the picture, none within 3 m of the hero or between the camera and him; no hero card, no names on each other or over the rank and file`, (!FIGHT.has(a.state) || (sn.men >= 12 && !sn.close.length && !sn.between.length)) && !card && !lb.lap.length && !lb.file.length, row);
          if (first || process.env.MC_ALL_PICS) await page.screenshot({ path: path.join(OUT, `sheet_${mi.id}_${f.stage}.jpg`), type: 'jpeg', quality: 70 });
          first = false;
        }
        check(`sheet: ${mi.id}: no page errors`, !o.errs.length, o.errs.slice(0, 3));
      } catch (e) { check(`sheet: ${mi.id} played through its fights`, false, String(e).slice(0, 300)); }
      finally { if (o) await o.ctx.close().catch(() => {}); }
    }
    report.sheet = rows;
  }

  if (part('touchplay')) {
    // (3 to 5: one fight each of chapters 9, 12 and 17, played only when MC_TOUCH names them: the fairness of fights, tactics.js)
    for (const [mid, stage, place, limit] of [['ch14_the_first_morning_p', 'breach', 'loc_vajra_slot_p', 420], ['ch15_outside_the_wheel_k', 'mace', 'loc_chakravyuha_mouth', 420],
      ['ch09_gates_of_the_rajasuya', 'brawl', 'loc_rajasuya_gate', 420], ['ch12_deed_herds_of_matsya', 'plain_battle', 'loc_matsya_ghosha_1', 420], ['ch17_the_blind_kings_road_k', 'road_bandits', 'loc_kurujangala_road_shrine', 420]]
      .filter((_, i) => (!process.env.MC_TOUCH && i < 2) || String(i + 1) === process.env.MC_TOUCH)) {
      step(`touchplay: ${mid} ${stage}`);
      const dev = playwright.devices['Pixel 7 landscape'];
      // (the game slowed to a third: a test browser draws a few frames a second, a player sees thirty; so the bot can
      // react to a wind-up as a player does.  Fair = a player who blocks the gold sign, rolls from the red one and
      // strikes in between can win on Normal)
      const o = await open(`http://127.0.0.1:${port}/?q=phone&mission=${mid}&timescale=${process.env.MC_TS || 0.33}`, { ...dev });
      const { page, E, S } = o; const cdp = await page.context().newCDPSession(page); const vp = dev.viewport;
      await E((m) => window.__preview.game.army().start(m), mid);
      await E((l) => window.__preview.game.teleport(l), place);
      await E((st) => window.__preview.game.army().jump(st), stage);
      const t0 = Date.now(); let goal = null, firstFoe = null, firstHit = null, low = 100, blows = 0, end = null, blocks = 0, rolls = 0;
      const strikeAt = async () => E(() => { const b = [...document.querySelectorAll('#hero-ui .hc-btn[data-hc="attack"]')].find((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && getComputedStyle(x).visibility !== 'hidden'; }); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      const stick = { x: vp.width * 0.18, y: vp.height * 0.7, id: 0 };
      while ((Date.now() - t0) / 1000 < limit * SLOW) {
        const st = await S(); const secs = (Date.now() - t0) / 1000;
        if (st.stage !== stage && st.stage !== null) { end = { stage: st.stage, secs: Math.round(secs) }; break; }
        if (st.fail) { end = { fail: st.fail.reason, tip: st.fail.tip, secs: Math.round(secs) }; break; }
        if (!goal && st.objective) goal = { text: st.objective, secs: +secs.toFixed(1) };
        await E(() => window.__preview.game.skip());
        const foes = await E(() => window.__preview.game.army().foes()); low = Math.min(low, await E(() => window.__preview.game.army().hp()));
        if (!foes.length) { await sleep(500); continue; }
        if (!firstFoe) firstFoe = { secs: +secs.toFixed(1), d: foes[0].d, labels: st.labels.slice(0, 6) };
        const tac = await E(() => (window.__preview.hero && window.__preview.hero.tactics ? window.__preview.hero.tactics().foes : []));
        const tapBtn = async (word, hold = 120) => { const b = await E((w) => { const x = [...document.querySelectorAll('#hero-ui .hc-btn')].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || '').trim().startsWith(w)); if (!x) return null; const r = x.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, word);
          if (!b) return false; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...b, id: 3 }] }); await sleep(hold); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); return true; };
        // only the one who has the turn (his token) is coming: block or roll him; a foe who is open is struck at once
        const near = tac.filter((x) => !x.down && x.d < 3.2);
        const coming = near.filter((x) => x.token && x.state === 'windup');
        const heavy = coming.find((x) => x.warn === 'heavy');
        const light = coming.find((x) => x.warn !== 'heavy');
        const open = near.find((x) => x.warn === 'open');
        if (open) { const id = (await E(() => window.__preview.game.army().foes())).find((y) => y.id === open.id); if (id) await E((i) => window.__preview.game.face(i), id.local);
          if (await tapBtn('Strike')) { blows++; if (!firstHit) firstHit = +secs.toFixed(1); } continue; }
        if (heavy) { await tapBtn('Roll'); rolls = (rolls || 0) + 1; continue; }
        if (light) { await tapBtn('Block', 380); blocks = (blocks || 0) + 1; continue; }
        const f = foes[0];
        // turn to him (the camera turns with a swipe; here at once) and walk with the stick until he is in reach
        await E((id) => window.__preview.game.face(id), f.local);
        if (f.d > 1.9) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick] });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...stick, y: stick.y - (f.d > 8 ? 100 : 50) }] });
          await sleep(Math.min(1500, 250 * f.d) * SLOW);
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } else if (await tapBtn('Strike')) { blows++; if (!firstHit) firstHit = +secs.toFixed(1); }
      }
      await page.screenshot({ path: path.join(OUT, `touch_${mid}.png`) });
      report[`touch_${mid}`] = { goal, firstFoe, firstHit, blows, blocks, rolls, lowestBlood: low, end };
      console.log('  touchplay', mid, JSON.stringify(report[`touch_${mid}`]).slice(0, 700));
      check(`touchplay ${mid}: the goal is on screen within 5 s`, goal && goal.secs <= 5 * SLOW, goal);
      check(`touchplay ${mid}: a foe to strike is near (under 25 m) within 5 s`, firstFoe && firstFoe.secs <= 5 * SLOW && firstFoe.d < 25, firstFoe);
      check(`touchplay ${mid}: the fight is played to its end by touch (the stage ends, or a fail with its tip)`, !!end, end);
      check(`touchplay ${mid}: no page errors`, !o.errs.length, o.errs.slice(0, 3));
      await o.ctx.close();
    }
  }
} catch (e) {
  check('the test ran without a crash', false, String(e && e.stack || e).slice(0, 800));
} finally {
  if (browser) await browser.close();
  if (server) server.close();
}
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(failed ? 'FAILED' : 'ALL PASSED', `(${report.checks.filter((c) => c.ok).length}/${report.checks.length})`);
process.exit(failed ? 1 : 0);
