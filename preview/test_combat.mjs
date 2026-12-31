// Automatic check of the fights (src/game/player/tactics.js, melee.js, weapons.js; Settings > Difficulty), on a desktop
// (keyboard and mouse, 1280 x 720) and on a phone held sideways (Pixel 7 landscape, touch):
//   - blows that end a fight: how many blows of the sword (light, heavy) and of the fists put each kind of foe down, on
//     Easy, Normal and Hard (written to the report as a table);
//   - a band of four (two soldiers, a bandit, an archer): the first who sees the hero calls the others, a leader with a
//     flag, turns (never more strikers at once than the difficulty allows), the waiting men on the flanks, the gold
//     and red signs over a man about to strike, the archer's arrows, the hero's strikes by real input with hit-stop;
//   - parry (a gold flash, the foe reels and is open), a heavy blow blocked costs much (roll instead), an arrow on the
//     shield, a soldier's guard (a light cut is blocked, a heavy one breaks it), a wounded man falls back, the leader
//     falls and the rest waver or run (a man who runs counts as beaten), a sneaking hero seen late, a call for help;
//   - a rider on a horse charges through and turns;
//   - Settings > Difficulty changes how they fight (Easy / Normal / Hard, English and Hindi);
//   - on the phone: the sword comes out by itself when a fight starts and goes back after it; no "Tap the fist" hint;
//     the signs on a phone screen; Strike by a tap.
//   node preview/test_combat.mjs            (after: npm run build)     Env: COMBAT_ONLY=desktop|phone, CI=1 (slow runner)
// Writes preview/out/combat/report.json and the pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('COMBAT_ONLY', ['desktop', 'phone'], true); knownParts('COMBAT_PART', ['balance', 'tempo', 'sneak', 'far', 'down', 'bystanders', 'walls'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'combat');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOW = process.env.CI ? 3 : 1;
const report = { started: new Date().toISOString(), runs: {} };
let failed = false;
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

// ---------------------------------------------------------------- the balance table (COMBAT_PART=balance): a player who
// reacts after 0.35 to 0.75 s (blocks a gold sign, rolls from a red one and from a charge, strikes an open man, else the nearest in reach) plays one
// fight each of the chapters, BALANCE_TRIES times (5), on BALANCE_DIFF (normal); BALANCE=1,4,... picks chapters.
// Wanted on Normal: lowest prana (of 100) chapters 1-3 about 70-85, 4-9 about 50-70, 10-18 about 30-55, 4 or 5 wins of 5
// (the fourth: the stage before it, which brings the fighters in; without it a fight had stand-ins only, and in 12 he comes on his chariot)
// The player is a middling human, fixed on 24 Dec before his first numbers and not to be tuned to reach a goal: he reacts 0.35 to 0.75 s
// after a sign, each time another, and in 3 of 10 blows (a gold or a red sign) he does nothing against it at all.
const HUMAN = { react: [0.35, 0.75], misses: 0.3 };
const FIGHTS = { 1: ['ch01_iron_for_the_smith', 'ambush', 'loc_market_lane', 'through_market'], 4: ['ch04_purochanas_mule_car', 'closed_mouths', 'loc_varanavata'], 9: ['ch09_gates_of_the_rajasuya', 'brawl', 'loc_rajasuya_gate', 'the_quarrel'],
  12: ['ch12_deed_herds_of_matsya', 'plain_battle', 'loc_matsya_ghosha_1', 'ride_out'], 14: ['ch14_the_first_morning_p', 'breach', 'loc_vajra_slot_p'], 15: ['ch15_outside_the_wheel_k', 'mace', 'loc_chakravyuha_mouth'],
  17: ['ch17_the_blind_kings_road_k', 'road_bandits', 'loc_kurujangala_road_shrine'] };
// (chapter 9's is a brawl at a sacrifice, staffs only, nobody may die: tactics.js tier() fights it as chapters 1-3)
const BRAWL = new Set([9]);
const WANT = (ch) => (ch <= 3 || BRAWL.has(ch) ? [70, 85] : ch <= 9 ? [50, 70] : [30, 55]);
// BALANCE_ONE=1: each fight only until it is won once.  BALANCE_FIGHTS=mission/stage,...: any other group fight, in the story's own state: the stages before it are entered one after the
// other (shortest way), so that who comes along is there; won when the men are down, wanted 2 of 3; "by" = own people within 15 m
// BALANCE_PHONE=1: only a few pictures are drawn, so that the game's steps are as short as on a phone.  A slow machine makes steps up to 0.25 s: on Hard a blow is announced
// for 0.5 s, two steps, and he could stop none (1 in 100, he meets most with the arm down).  step_ms of each try says how long they were.
// BALANCE_SET=hard_men:5,strikes_on_hard:2: the goal is tried with these params, the file stays as it is.
function wayTo(m, st) {
  const S = new Map(m.stages.map((x) => [x.id, x])), next = (n) => (Array.isArray(n) ? n : [n]).map((x) => (x && x.goto) || x).filter((x) => S.has(x)), from = new Map([[m.start_stage || m.stages[0].id, null]]);
  for (const id of from.keys()) for (const t of next(S.get(id).next)) if (!from.has(t)) from.set(t, id);
  const way = []; for (let id = from.get(st); id; id = from.get(id)) way.unshift(id); return way;
}
async function balance(R, check) {
  for (const f of (process.env.BALANCE_FIGHTS || '').split(',').filter(Boolean)) {
    const [m, st, one] = f.split('/'), def = JSON.parse(fs.readFileSync(new URL(`../game/missions/${m}.json`, import.meta.url), 'utf8')), stage = def.stages.find((x) => x.id === st); const kinds = [(x) => x.type === 'defeat' && (x.count || 1) > 1, (x) => x.type === 'drive_chariot' && (x.params || {}).seconds, (x) => x.type === 'defeat', (x) => x.type === 'defend' || x.type === 'survive'], o = stage && (one ? stage.objectives.find((x) => x.id === one) : kinds.map((k) => stage.objectives.find(k)).find(Boolean));          // (mission/stage/goal: that goal, where a stage has two ways)
         // (a group; a battle from the chariot: he drives, below; one man; only to stand or outlast: fight_measures.py lists them the same way)
    if (!o) throw new Error(`BALANCE_FIGHTS: ${f} has no fight`); // (where he is when it begins: the fight's own place, else another goal's of the stage, else where the stage before ended or the game itself set him down, params.start_at: without it he began the second fight in the grove at the ferry 3 km off; a stage that is over with any one of its goals: not at another's, side_job_gudhapurusha was won by "slip away to Vidura's house" before anybody struck)
    const way = wayTo(def, st), at = [stage.complete_when === 'any' ? { objectives: [o] } : stage, ...way.slice().reverse().map((id) => def.stages.find((x) => x.id === id))].map((x) => (x.objectives || []).filter((q) => !q.optional).map((q) => q.location || (q.params || {}).start_at).filter(Boolean)), place = o.location || at[0][0] || (at.slice(1).find((l) => l.length) || []).pop() || null;
    FIGHTS[f] = [m, st, place, way, o.id, ['men', 'drive', 'duel', 'hold'][kinds.findIndex((k) => k(o))], !o.location && stage.objectives.some((q) => q !== o && !q.optional && q.type === 'go_to' && q.location === place) ? 45 : 0];      // (last: is the stage over when he comes to that place, he starts so many metres short of it: set down on the banner of ch14, the_banner was done in the same second and nobody was fought)
  }
  const chs = (process.env.BALANCE || process.env.BALANCE_FIGHTS || Object.keys(FIGHTS).join(',')).split(','); const tries = Number(process.env.BALANCE_TRIES || 5);
  const diff = process.env.BALANCE_DIFF || 'normal'; const dset = { easy: 'katha', normal: 'yoddha', hard: 'maharathi' }[diff];
  R.balance = {};
  for (const ch of chs) {
    const [mid, stage, place, before, goal, , short] = FIGHTS[ch];
    const ctx = await browser.newContext({ ...playwright.devices['Pixel 7 landscape'] }); const page = await ctx.newPage(); page.setDefaultTimeout(240000);
    page.on('pageerror', (e) => R.errors.push(String(e)));
    if (process.env.BALANCE_SET) await page.route((u) => u.pathname.endsWith(`/${mid}.json`), async (r) => { const m = JSON.parse(fs.readFileSync(new URL(`../game/missions/${mid}.json`, import.meta.url), 'utf8')); Object.assign(m.stages.find((x) => x.id === stage).objectives.find((x) => x.id === goal).params, Object.fromEntries(process.env.BALANCE_SET.split(',').map((x) => [x.split(':')[0], Number(x.split(':')[1])]))); await r.fulfill({ json: m }); R.set = true; });
    await page.goto(`http://127.0.0.1:${port}/?q=phone&mission=${mid}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
    const E = (fn, a) => page.evaluate(fn, a);
    const rows = [];
    for (let k = 0; k < tries; k++) {
      await E(async ([m, st, pl, ds, bf, goal, wp, human, short]) => {
        const W = window.__preview, g = W.game._game, h = W.hero._h; document.body.dataset.difficulty = ds;
        if (g.failInfo) { g.hud.failScreen(null); g.failInfo = null; } if (g.runner.ctx) g.runner.quit();
        g.sys.heroHp = 100; h.moves.bala = 100; for (const n of [...g.npcs.values()]) if (n.tac) g.despawnNpc(n.id);
        if (pl) W.game.teleport(pl); await W.game.army().start(m); if (pl && !(g.runner.ctx && g.runner.ctx.stageId === st)) W.game.teleport(pl);      // (a fight that opens the mission: he is there before it starts, its foes come to him)
        const at = (id) => g.runner.ctx && g.runner.ctx.stageId === id;      // (a stage the mission has gone to by itself is not entered again: its people stood there twice)
        // (nobody plays him in the stages stepped through: he was killed in the clash before the banner stage, and that was written down as a fight lost with 100 prana)
        g.sys.hpFloor = 60; try {
        for (const id of [].concat(bf || [])) { if (at(st)) break; if (!at(id)) W.game.army().jump(id); await new Promise((r) => setTimeout(r, 1500)); for (let i = 0; i < 60 && g.sys.vehicle && !h.mount.driving; i++) await new Promise((r) => setTimeout(r, 500));      // (the stage's chariot is there and he stands on it, as after the drive)
          for (let i = 0; i < 40 && [...g.npcs.values()].some((n) => !n.loaded); i++) await new Promise((r) => setTimeout(r, 1000)); }
        if (!at(st)) { if (pl) W.game.teleport(pl, 1.2, short); W.game.army().jump(st); if (short) W.game.teleport(pl, 1.2, short); }
        // (the stage before asks him which way he goes: left without an answer it went on by itself, the other way: the banner stage was never seen, he stood in the_line)
        for (let i = 0; i < 6 && ((g.runner.ctx.def.stages.find((x) => x.id === [].concat(bf || []).at(-1)) || {}).next || []) instanceof Array; i++) { await new Promise((r) => setTimeout(r, 700)); if (!at(st)) { W.game.army().jump(st); if (short) W.game.teleport(pl, 1.2, short); } }
        // (who had to be beaten in the stages stepped through is beaten: in ch11 the four spearmen of the ford still stood there and fought beside the chief's three sons.  Not those this stage brings itself: the torch men of ch03 have the model of the scouts
        // before them and answered to their name, they were taken away and nobody came for 90 s)
        { const S = g.runner.ctx.def.stages, now = S.find((x) => x.id === st), keep = JSON.stringify([now.on_enter || [], now.objectives]), own = new Set((now.on_enter || []).map((a) => a.id)); for (const id of [].concat(bf || [])) for (const o of (S.find((x) => x.id === id) || { objectives: [] }).objectives) if (id !== st && o.type === 'defeat' && !o.optional && !keep.includes(`"${o.target}"`)) for (const x of g.sys.entities(o.target)) if (x.task === 'fight_player' && x.npcId && !own.has(x.localId)) g.despawnNpc(x.id); }
        // (a change of hero from a stage stepped through came late and put him where that hero had stood: the captain of the feast stood at the river, he 3 km off, for five minutes)
        if (pl) for (let i = 0; i < 5; i++) { const me = g.heroF0(), L = [...g.npcs.values()].filter((n) => n.task === 'fight_player' && !n.down && !n.gone); if (L.length && Math.min(...L.map((n) => Math.hypot(n.pos.x - me.x, n.pos.z - me.z))) > 300) W.game.teleport(pl); await new Promise((r) => setTimeout(r, 1000)); }
        } finally { g.sys.hpFloor = 0; } { const A = (g.runner.tracker || {}).active || []; for (const o of A) if (A.some((q) => q.state === 'waiting' && (q.def.params || {}).after === o.def.id)) o.met(); }          // (a fight that waits for another goal of its stage, the beacons of ch12: that one is done)
        g.sys.heroHp = 100;
        const B = window.__bot = { t: 0, hp: [], seen: new Map(), tr: [], end: null, stage0: st, goal, by: 0, atk: {}, far: 0, kinds: {}, own: { rolls: 0, swings: 0, hits: 0, shots: 0 }, seat: {}, hand: {}, ch: [], signs: [], unseen: 0, sg: new Map(), bow: wp === 'bow', ml: h.melee.log.length, bl: h.bow.log.length, tl: h.tactics.log.length, late: new Map(), who: new Set() }; h.input.release('t:block'); h.input.release('t:draw'); if (wp === 'bow') h.weapons.arrows = 24;
        if (!g.__botStep) { g.__botStep = g.step.bind(g); g.step = (dt) => { g.__botStep(dt); if (window.__bot && dt > 0) window.__botTick(dt); }; }
        const foes0Now = () => [...g.npcs.values()].filter((n) => n.tac && !n.down && n.task === 'fight_player');
        const foes0 = () => [...g.npcs.values()].filter((n) => n.tac && !n.down && n.task === 'fight_player').length;
        window.__botTick = (dt) => {
          const B = window.__bot, tc = h.tactics; if (B.end) return; B.t += dt; B.steps = (B.steps || 0) + 1;
          // BALANCE_FALL=1: he is felled one second before a goal that only lasts is over (it was "won" while he lay there): he has to get the fail screen, and Retry the fight again
          if (B.fall && !B.fell) { const o = g.runner.tracker.active.find((x) => x.def.id === B.goal), secs = o && /^(defend|survive)$/.test(o.def.type) && o.durationS; if (o && o.state === 'active' && secs > 0 && !B.fell && (o.held ?? o.elapsed) >= secs - 1) { B.fell = B.t; g.sys.hurtHero(500); }
            // (a goal to fell them: he falls first, a second later a friend of his has felled the last of them)
            if (o && o.def.type === 'defeat' && B.t > 4 && !B.fell) { B.fell = B.t; g.sys.hurtHero(500); } }
          if (B.fall && B.fell && !B.friends && B.t > B.fell + 1) { B.friends = true; const o = g.runner.tracker.active.find((x) => x.def.id === B.goal); if (o && o.def.type === 'defeat') for (const n of g.sys.defeatEntities(o.def)) for (let q = 0; q < 12 && !n.down && !n.dead && !n.gone; q++) g.sys.damage(n, 1e4, false, true); B.friends = o ? { felled: o.n, wanted: o.def.count || 1, met: !!o.ruleMet, state: o.state } : true; }
          if (g.failInfo) { B.end = { win: false, ...(B.fell ? { fell_s: Math.round(B.fell * 10) / 10, friends: B.friends, screen_s: Math.round((B.t - B.fell) * 10) / 10 } : {}), why: g.failInfo.reason || 'fail', ...(B.ctx ? {} : { empty: 'he fell before he was in the stage' }), t: Math.round(B.t) }; return; }
          // (won is only what the mission itself has written down as done: with "not among the goals now" or "another stage now" for won, a stage never entered,
          // a goal not begun yet and one that failed were all wins.  Empty: it says nothing about the fight)
          const now = g.runner.ctx, inIt = now && now.stageId === B.stage0; if (inIt) B.ctx = now; const done = !!(B.goal && B.ctx && B.ctx.doneObjectives.has(B.goal));
          if (!inIt && (B.ctx || B.t > 20)) { B.end = B.goal && !done ? { win: false, empty: B.ctx ? `the stage ended without its goal ${B.goal}` : 'he was never in the stage', to: now && now.stageId, t: Math.round(B.t) } : { win: true, to: now && now.stageId, t: Math.round(B.t) }; return; }
          if (!inIt) return;
          if (B.goal) { const o = g.runner.tracker.active.find((x) => x.def.id === B.goal); if (o) { B.n = o.n || 0; if (o.state === 'failed') { B.end = { win: false, why: 'the goal failed', t: Math.round(B.t) }; return; } if (o.state === 'active' && (o.def.type === 'defend' || o.def.type === 'survive')) B.fought = true; } if (done) { B.end = { win: true, t: Math.round(B.t) }; return; } }
          // (how many strike at one moment: winding up, striking, charging, aiming; what took his prana; what he did against it)
          // (a stage that opens with another goal, or whose foes never came: he stood there for five minutes and it was written down as a fight lost)
          if (foes0Now().length || B.seat.chariot) B.met = true; else if (!B.met && B.t > 90) { B.end = { win: false, empty: 'nobody came to fight him in 90 s', t: 90 }; return; }
          { const on = foes0Now(), k = Math.min(9, on.filter((n) => ['windup', 'strike', 'charge', 'aim'].includes(n.tac.state)).length); B.atk[k] = (B.atk[k] || 0) + dt; if (!B.far && on.length) B.far = Math.round(Math.min(...on.map((n) => n.tac.d || 99)));
            for (const l of tc.log.slice(B.tl)) { const q = /^blow (\S+) (\S+) (\d+)$/.exec(l); if (q) { const key = q[2] + (Number(q[3]) ? '' : '_stopped'); const e = (B.kinds[key] ||= [0, 0]); e[0]++; e[1] += Number(q[3]); } } B.tl = tc.log.length;
            for (const l of h.melee.log.slice(B.ml)) if (/^hit /.test(l)) B.own.hits++; else if (l === 'blocked' || l === 'parry' || l === 'hurt' || l === 'guard_broken') B.own[l] = (B.own[l] || 0) + 1; B.ml = h.melee.log.length; for (const l of h.bow.log.slice(B.bl)) { if (l === 'shot') B.own.shots++; else if (/^hit /.test(l)) B.own.hits++; } B.bl = h.bow.log.length;
            if (h.melee.attack && h.melee.attack !== B.at) B.own.swings++; B.at = h.melee.attack; const seat = h.mount.driving ? 'chariot' : h.mount.riding ? 'horse' : 'foot'; B.seat[seat] = (B.seat[seat] || 0) + dt; { const c = h.weapons.current; B.hand[c] = (B.hand[c] || 0) + dt; if (c === 'fists' && B.hand.fists > 5 && !B.why) { const T = tc; B.why = { selected: h.weapons.selected, waist: h.weapons.waist, back: h.weapons.back, declined: !!T.declined, auto: T.autoDrawn, held: h.carry.held && h.carry.held.kind, swim: !!h.moves.swim, practice: h.melee.practiceOnly, aiming: h.bow.aiming, locked: !!(g.inputLocked && g.inputLocked()), lesson: !!(h.fair && h.fair.fists && h.fair.fists()), by_rule: !!(h.fair && h.fair.mayHold && !h.fair.mayHold(h.weapons.selected)), noKill: T.noKill(), ctx: h.ctxNow }; } }
            // (each charge: when it began, how long its sign stood before the horse was on him, and whether a sign was there at all, over the rider or at the screen's edge)
            for (const n of on) { const S = B.sg.get(n.id); if (n.tac.state === 'charge' && !n.tac.passed) { if (!S) { B.sg.set(n.id, { t: B.t }); B.ch.push(B.t); } if (!(tc.shown || []).some((k) => /charge$/.test(k))) B.unseen += dt; } else if (S) { B.signs.push(B.t - S.t); B.sg.delete(n.id); } }
            if (h.melee.dodge && !B.rolling) B.own.rolls++; B.rolling = !!h.melee.dodge; B.own.block_s = (B.own.block_s || 0) + (h.melee.blocking ? dt : 0); }
          { const me = g.heroF0(); B.by = Math.max(B.by, [...g.npcs.values()].filter((n) => !n.down && !n.gone && (n.task === 'follow_player' || n.escort || n.ally) && n.pos.distanceTo(me) < 15).length); }
          if (B.t > 300) { B.end = { win: false, why: 'time', t: 300 }; return; }
          if (g.runner.dialogue.current) g.bus.emit('SkipConversation', {});
          // (a question left open by the stage before, which this test steps over: it held his hands, no sword came out, and he
          // fought ch14 first_morning_p with his fists.  He answers it, as a player has to; so also one that comes in the fight)
          if (g.choice) { const c = document.querySelector('.g-choice');
            if (c && c.disabled) { B.sleeps = B.sleeps || performance.now(); if (performance.now() - B.sleeps > 20000) B.end = { win: false, why: 'the answer on the screen did not wake in 5 s', t: Math.round(B.t) }; return; } B.sleeps = 0;      // (src/ui/deaf.js)
            if (c) c.click(); if (g.choice && (B.asked = (B.asked || 0) + 1) > 20) { g.choice = null; g.hud.choices(null); } }
          B.hp.push(g.sys.heroHp); B.most = Math.max(B.most || 0, foes0()); for (const n of foes0Now()) B.who.add(`${n.npcId || n.id}${n.group ? '+' : ''}`);
          // (who stands at the side and waits his turn is left alone, as long as another fights him)
          const all = [...g.npcs.values()].filter((n) => n.tac && !n.down && n.task === 'fight_player'), on = all.filter((n) => !n.waits), foes = on.length ? on : all;
          // (ch01: the runner with the iron is a chase of its own, played by the mission tests; here the fight is over when its fighters are down)
          B.none = foes.length ? 0 : (B.none || 0) + dt; if (foes.length) B.fought = true; else if (B.fought && B.own.hits && B.none > (B.goal ? 4 : 0) && [...g.npcs.values()].some((n) => n.task === 'flee' && (!B.goal || n.tac) && !n.down && !n.gone)) { B.end = { win: true, ran: true, t: Math.round(B.t) }; return; }
          if (B.t > (B.tr.length ? B.tr[B.tr.length - 1][0] : -9) + 3) B.tr.push([+B.t.toFixed(1), Math.round(g.sys.heroHp), h.melee.attack ? h.melee.attack.kind || 1 : 0, h.melee.canAct() ? 1 : 0, ...(B.bow ? [`bow ${h.weapons.selected} ${h.weapons.drawn ? 'out' : 'away'} back ${h.weapons.back} draw ${h.bow.drawing ? (h.bow.draw || 0).toFixed(1) : '-'} gap ${h.bow.gap == null ? '-' : h.bow.gap.toFixed(1)}`] : []), ...[...g.npcs.values()].filter((n) => n.tac || n.task === 'flee').map((n) => `${n.localId || n.id} ${n.task} ${n.tac ? n.tac.state + ' ' + (n.tac.d || 0).toFixed(1) + 'm hp' + Math.round(n.hp) + '/' + n.maxHp : ''}${n.down ? ' down' : ''}`)]);
          for (const n of foes) { const w = n.tac.state === 'windup' ? (n.tac.heavy ? 'heavy' : 'light') : null; if (w && !B.seen.has(n.id + w)) B.seen.set(n.id + w, B.t); if (!w) { B.seen.delete(n.id + 'light'); B.seen.delete(n.id + 'heavy'); } }
          // (HUMAN: late, each time another, or not at all; a block is the button held: set by hand it was gone in the next frame, and he had never blocked a blow)
          const ready = (n, w) => { if (!B.seen.has(n.id + w)) return false; const k = n.id + w + B.seen.get(n.id + w); if (!B.late.has(k)) B.late.set(k, w !== 'charge' && Math.random() < human.misses ? Infinity : human.react[0] + Math.random() * (human.react[1] - human.react[0])); return B.t - B.seen.get(n.id + w) >= B.late.get(k); };
          // BALANCE_SHOT=1: one look at whoever waits at the side (1.5 s after he is there; a little to the side, out from under the words), for a picture: not a fight that counts
          const side = B.shot !== 'done' && all.find((n) => n.waits); if (B.shot && side && side.obj && B.t > 1.5) { h.melee.lock = null; const p = g.sceneOf(side.pos); h.state.yaw = h.state.camYaw = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z) - 0.42; B.looks = (B.looks || 0) + dt; return; }
          // a battle from the chariot (drive_chariot with seconds): he drives round the foes, a new point every 4 to 7 s, in 3 of 10 he drives straight on
          // instead; his hand follows what he sees 0.35 to 0.75 s late, as on foot
          const drive = g.runner.tracker.active.find((x) => x.def.type === 'drive_chariot' && x.def.id === B.goal && x.state === 'active');
          // a goal that lasts, on the chariot (ch15: "Keep moving", Karna drives before him): he drives round him he follows, else round where he began.  He
          // had sat still there among sixteen men and fallen after 36 s.  Round one who drives on he keeps within 30 m: at 54 m he lost Karna (90 m) while his point stood still
          const seat = !drive && h.mount.driving && g.runner.tracker.active.some((x) => x.def.id === B.goal && x.def.type === 'survive');
          if (drive || seat) {
            const p = (drive && drive.def.params) || {}, S = B.stick ||= { next: 0, look: 0, side: 1, to: null }, inp = h.input; if (h.mount.driving) B.fought = true; B.held = drive ? drive.held : undefined;
            const L = [p.range_of || []].flat().flatMap((id) => g.sys.entities(id)).filter((x) => !x.gone), c = h.state.pos.clone().set(0, 0, 0); if (L.length) { for (const x of L) c.add(g.sceneOf(x.pos)); c.divideScalar(L.length); } else if (drive) c.copy(g.sceneOf(g.kmToF0(g.runner.ctx.resolveLocation(drive.def.location))));
            else { const f = g.runner.tracker.active.find((x) => x.def.type === 'follow' && x.state === 'active'), who = f && g.sys.entities(f.def.target)[0]; B.from0 ||= g.heroF0().clone(); c.copy(g.sceneOf(who ? who.pos : B.from0)); B.ring = who ? 50 : 90; }
            if (B.t >= S.next) { S.next = B.t + 4 + Math.random() * 3; if (Math.random() < 0.3) S.side = -S.side; const R = L.length ? (p.range_m || [0, 120])[1] : drive ? drive.def.radius_m : B.ring, a = Math.atan2(h.state.pos.x - c.x, h.state.pos.z - c.z) + S.side * (0.5 + Math.random() * 0.6), r = R * (0.25 + Math.random() * 0.35);
              S.to = Math.random() < human.misses ? null : c.clone().add(c.clone().set(Math.sin(a) * r, 0, Math.cos(a) * r)); }
            if (B.t >= S.look) { S.look = B.t + human.react[0] + Math.random() * (human.react[1] - human.react[0]); const yaw = h.mount.chariot ? h.mount.chariot.yaw : h.state.yaw, w = S.to ? Math.atan2(S.to.x - h.state.pos.x, S.to.z - h.state.pos.z) : yaw, k = w - h.state.camYaw; inp.stick.on = true; inp.stick.x = -Math.sin(k); inp.stick.y = -Math.cos(k); if (h.mount.gait < 3) inp.tap('t:faster'); }
            return;
          }
          // (his hand knows only the fight on foot: on the horse of ch14 break_horse he sat still for 93 s and hit nobody; he gets off, as a player can)
          if (h.mount.riding && foes.length) { B.off = (B.off || 0) + 1; h.mount.dismount(true); }
          if (B.stick) { h.input.stick.x = h.input.stick.y = 0; h.input.stick.on = false; B.stick = null; }
          const near = foes.filter((n) => n.tac.d < 3.2).sort((a, b) => a.tac.d - b.tac.d);
          const face = (n) => { const p = g.sceneOf(n.pos); h.state.yaw = h.state.camYaw = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z); };
          const heavy = near.find((n) => n.tac.state === 'windup' && n.tac.heavy && ready(n, 'heavy'));
          const light = near.find((n) => n.tac.state === 'windup' && !n.tac.heavy && ready(n, 'light'));
          if (heavy && !h.melee.dodge) { h.input.release('t:block'); const p = g.sceneOf(heavy.pos); const away = h.state.pos.clone().sub(p).setY(0).normalize(); h.melee.startDodge(new away.constructor(-away.z, 0, away.x)); return; }
          // a rider charges (the sign, and "Roll aside as he comes"): he rolls aside when the horse is near, sometimes early, sometimes late (5 to 2.2 m; at 1.6 m it hits)
          for (const n of foes) if (n.tac.state !== 'charge') { B.seen.delete(n.id + 'charge'); B.seen.delete(n.id + 'at'); } else if (!B.seen.has(n.id + 'charge')) { B.seen.set(n.id + 'charge', B.t); B.seen.set(n.id + 'at', 2.2 + Math.random() * 2.8); }
          const horse = foes.find((n) => n.tac.state === 'charge' && !n.tac.passed && ready(n, 'charge') && n.tac.d < B.seen.get(n.id + 'at'));
          if (horse && !h.melee.dodge) { B.seen.set(horse.id + 'at', 0); h.input.release('t:block'); const to = h.state.pos.clone().sub(g.sceneOf(horse.pos)).setY(0).normalize(); h.melee.startDodge(new to.constructor(-to.z, 0, to.x)); return; }
          if (light) { h.input.press('t:block'); face(light); return; }
          h.input.release('t:block');
          // BALANCE_WEAPON=bow: he shoots at whoever is nearest, a full draw, the aim held on him as a locked foe is on a phone
          // (24 arrows at the start of each fight, as he has them; when they are gone he takes the sword)
          if (B.bow && h.weapons.arrows <= 0 && !h.bow.drawing) { if (h.weapons.selected === 'bow') { h.input.release('t:draw'); h.bow.setAim(false); h.weapons.choose(h.weapons.main); } }
          else if (B.bow) {
            const w = h.weapons; if (!w.bowReady && !h.melee.attack) w.choose('bow'); const t = foes.filter((n) => n.tac.state !== 'relieve').sort((a, b) => a.tac.d - b.tac.d)[0]; if (!t) return;
            h.melee.lock = h.actorFor('mission', t); if (h.bow.drawing && h.bow.draw >= 0.9 && (h.bow.gap ?? 99) < 4) h.input.release('t:draw'); else if (!h.bow.drawing) { h.input.release('t:draw'); if (w.bowReady && !h.melee.dodge) h.input.press('t:draw'); } return;
          }
          const open = near.find((n) => n.tac.openUntil > tc.clock() || n.tac.state === 'stagger' || n.tac.state === 'recover');
          const tgt = open || near[0] || foes.sort((a, b) => a.tac.d - b.tac.d)[0]; if (!tgt) return;
          face(tgt);
          if (tgt.tac.d > 1.6) { const p = g.sceneOf(tgt.pos); const to = p.clone().sub(h.state.pos).setY(0); const L = to.length(); if (L > 1.5) h.state.pos.addScaledVector(to.normalize(), Math.min(L - 1.4, 3.6 * dt)); return; }
          if (!h.melee.attack && h.melee.canAct()) { h.melee.lock = h.actorFor('mission', tgt); h.melee.light(); }
        };
      }, [mid, stage, place, dset, before || null, goal || null, process.env.BALANCE_WEAPON || null, HUMAN, short]);
      if (process.env.BALANCE_PHONE) await E(() => { window.__preview.drawOnDemand = true; });
      if (process.env.BALANCE_FALL) await E(() => { window.__bot.fall = true; });
      const end = Date.now() + 1500000;          // (the whole battle of ch12 takes over 200 s of the game's time)
      if (process.env.BALANCE_SHOT) { await E(() => { window.__bot.shot = 'yes'; }); await page.waitForFunction(() => window.__bot.looks > 0.3 || window.__bot.end, null, { timeout: 300000 }); for (let i = 0; i < 6; i++) { await page.screenshot({ path: path.join(OUT, `waits_${mid}_${k}_${i}.png`) }); console.log('    waits ' + JSON.stringify(await E(() => { const P = window.__preview, g = P.game._game, me = g.heroF0(), b = [...document.querySelectorAll('.fws')].filter((e) => e.style.display === 'block').map((e) => `${e.textContent} ${e.style.left} ${e.style.top}`); return { t: +window.__bot.t.toFixed(1), says: b, men: [...g.npcs.values()].filter((n) => n.waits).map((n) => [n.id, +n.pos.distanceTo(me).toFixed(1), !!n.rig, !!(n.obj && n.obj.visible), !!(n.tac && n.tac.mounted), +(n.speed || 0).toFixed(1)]) }; }))); await sleep(1200); } await E(() => { window.__bot.shot = 'done'; }); }
      let b; for (;;) { await sleep(2000); b = await E(() => { const B = window.__bot; return { end: B.end, step_ms: Math.round(1000 * B.t / Math.max(1, B.steps || 1)), low: ((v) => (v > 0 && v < 1 ? Math.ceil(v * 10) / 10 : Math.round(v)))(Math.min(100, ...B.hp)), t: Math.round(B.t), most: B.most, who: [...B.who], n: B.n, held: B.held === undefined ? undefined : Math.round(B.held), good: window.__preview.game._game.sys.rathin.felled, shot: window.__preview.game._game.sys.rathin.shots, by: B.by, far: B.far, atk: Object.fromEntries(Object.entries(B.atk).map(([k, v]) => [k, Math.round(v)])), took: B.kinds, rolls: B.own.rolls, blocked: B.own.blocked || 0, parried: B.own.parry || 0, hurt: B.own.hurt || 0, swings: B.own.swings, shots: B.own.shots, hits: B.own.hits, hand: Object.fromEntries(Object.entries(B.hand).map(([k, v]) => [k, Math.round(v)])), fists_why: B.why, seat: Object.fromEntries(Object.entries(B.seat).map(([k, v]) => [k, Math.round(v)])), charges: B.ch.length, gap_s: B.ch.slice(1).map((t, i) => Math.round((t - B.ch[i]) * 10) / 10).sort((a, b) => a - b), sign_s: B.signs.map((x) => Math.round(x * 10) / 10).sort((a, b) => a - b), unseen_s: Math.round(B.unseen * 10) / 10, block_s: Math.round(B.own.block_s || 0), blows: (window.__preview.hero._h.melee.log || []).length }; }); if (b.end || Date.now() > end) break; }
      if (process.env.BALANCE_FALL) { await sleep(1500); await page.screenshot({ path: path.join(OUT, `fall_${mid}_${k}.png`) }); const again = await E(async () => { const g = window.__preview.game._game, r0 = { screen: !!g.failInfo, goal: (g.runner.tracker.active.find((x) => x.def.id === window.__bot.goal) || {}).state }; if (!g.failInfo) return r0; g.retry(); for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 250)); } const o = g.runner.tracker.active.find((x) => x.def.id === window.__bot.goal); return { ...r0, retry: { screen: !!g.failInfo, prana: Math.round(g.sys.heroHp), stage: g.runner.ctx && g.runner.ctx.stageId, goal: o && o.state, clock_s: o && Math.round(o.elapsed) } }; }); console.log(`  he fell at ${mid}/${stage}: ` + JSON.stringify({ end: b.end, again })); }
      // (over before anybody was seen: a scene of the stage before still ran and carried the mission past the fight.  It says nothing: once more)
      if (b.end && b.end.win && b.end.t < 3 && !b.who.length && (R.passedBy = (R.passedBy || 0) + 1) < 4) { console.log(`  no fight in ${ch} (the mission went on to ${b.end.to}): once more`); k--; continue; }
      // (a group or a man is his to fell: felled without one blow of his it was his own people's fight, or nobody's)
      const theirs = goal && /^(men|duel)$/.test(FIGHTS[ch][5]) && b.end && b.end.win && !b.hits ? 'not one blow of his' : null, alone = goal && FIGHTS[ch][5] === 'hold' && !b.who.length ? 'nobody came to fight him' : null;
      rows.push({ kind: FIGHTS[ch][5], ...((b.end && b.end.empty) || theirs || alone ? { empty: (b.end && b.end.empty) || theirs || alone } : {}), ...(b.end && b.end.ran ? { ran: true } : {}), win: !!(b.end && b.end.win) && !theirs && !alone, low: b.low, t: b.end ? b.end.t : b.t, step_ms: b.step_ms, men: b.most, who: b.who, by: b.by, felled: b.n, ...(b.held === undefined ? {} : { held: b.held, his_shots: b.shot, his_hits: b.good }), from_m: b.far, at_once_s: b.atk, took: b.took, rolls: b.rolls, blocked: b.blocked, parried: b.parried, hurt: b.hurt, swings: b.swings, shots: b.shots, hits: b.hits, hand: b.hand, fists_why: b.fists_why, seat: b.seat, charges: b.charges, gap_s: b.gap_s, sign_s: b.sign_s, unseen_s: b.unseen_s, block_s: b.block_s, why: b.end && b.end.why });
      console.log(`  balance ch${ch} ${diff} try ${k + 1}: ${JSON.stringify(rows[rows.length - 1])}`);
      { const r = rows[rows.length - 1], f = r.hand.fists || 0; if (f > r.t / 2 && r.fists_why && r.fists_why.locked && !r.fists_why.by_rule) { check(`try ${k + 1} of ${ch}: his hands were free (he fought with his fists because the page held them: this try says nothing)`, false, r.fists_why); } }
      const won = process.env.BALANCE_ONE && rows[rows.length - 1].win;
      if (process.env.BALANCE_TRACE) for (const l of await E(() => window.__bot.tr)) console.log('    ' + JSON.stringify(l));
      if (process.env.BALANCE_PHONE) await E(() => { window.__preview.drawOnDemand = false; });
      if (won) break;      // (BALANCE_ONE=1: can this fight be won at all; the first win is enough)
    }
    await ctx.close();
    const wins = rows.filter((r) => r.win).length, lows = rows.map((r) => r.low).sort((a, b) => a - b), half = lows.length >> 1, med = lows.length % 2 ? lows[half] : (lows[half - 1] + lows[half]) / 2;
    R.balance[ch] = { mission: mid, stage, diff, wins, tries, lows, median: med };
    console.log(`  BALANCE ch${ch} ${diff}: ${wins}/${rows.length} wins, lowest prana ${lows.join(' ')} (median ${med})${rows.some((r) => r.empty) ? `, EMPTY ${rows.filter((r) => r.empty).length}: ${[...new Set(rows.map((r) => r.empty).filter(Boolean))].join('; ')}` : ''}`);
    if (goal && process.env.BALANCE_ONE) { check(`fight ${ch}, ${diff}: won once in ${rows.length} (3 tries at most)`, wins > 0, R.balance[ch]); continue; }
    if (goal) { check(`balance ${ch}, ${diff}: ${wins} of ${tries} won (2 of 3 wanted)`, wins >= Math.ceil(tries * 2 / 3), R.balance[ch]); continue; }
    const [lo, hi] = WANT(Number(ch));
    if (diff === 'normal') check(`balance ch${ch} (${mid} ${stage}), Normal: ${wins} of ${tries} won (4-5 wanted), lowest prana median ${med} (${lo}-${hi} wanted)`, wins >= Math.ceil(tries * 0.8) && med >= lo - 10 && med <= hi + 10, R.balance[ch]);
    else if (diff === 'hard') check(`balance ch${ch} Hard: ${wins} of ${tries} won (2-3 of 5 wanted)`, wins >= 1 && wins <= Math.ceil(tries * 0.8), R.balance[ch]);
    else check(`balance ch${ch} Easy: ${wins} of ${tries} won (all wanted)`, wins === tries, R.balance[ch]);
  }
}

async function run(name, opts) {
  const R = { checks: [], errors: [], console: [], shots: [] };
  report.runs[name] = R;
  const touch = name === 'phone';
  const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/${touch ? '' : '?q=low'}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded', loadErr.length === 0 && (await E(() => !!window.__preview.hero)), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const S = () => E(() => window.__preview.hero.state());
  const T = () => E(() => window.__preview.hero.tactics());
  const step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  // (in a menu the world stands still and counts no frames: a short wait instead)
  const shot = async (file, note) => { if ((await E(() => window.__preview.ui.mode())) === 'play') await frames(2); else await sleep(600); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); };
  // wait (frame by frame) until fn(tactics info) holds; ms of real time, three times longer on a slow runner
  const untilT = async (what, fn, ms = 60000) => {
    const end = Date.now() + ms * SLOW; let t = null;
    for (;;) { t = await T(); let ok = false; try { ok = fn(t); } catch { ok = false; } if (ok) return t; if (Date.now() > end) { check(what, false, { counts: t.counts, foes: t.foes, log: t.log.slice(-12) }); return t; } await frames(1); }
  };
  const clear = async () => { await E(() => { const g = window.__preview.game._game; for (const n of [...g.npcs.values()]) if (n.tac || /^test_/.test(n.localId || '')) g.despawnNpc(n.id); const h = window.__preview.hero._h; h.melee.unlock(); h.melee.setBlock(false); h.tactics.reset(); g.sys.heroHp = 100; h.weapons.shieldOn = false; }); await frames(2); };
  // a tap of a touch button by its name (data-hc), when it is shown (a slow runner may show it a few frames late)
  const tapBtn = async (name) => { let p = null; const end = Date.now() + 30000 * SLOW;
    while (!p && Date.now() < end) { p = await E((x) => { const b = document.querySelector(`#hero-ui .hc-btn[data-hc="${x}"]`); if (!b || !b.classList.contains('on')) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, name); if (!p) await frames(1); }
    if (p) await page.touchscreen.tap(p.x, p.y); await frames(2); return !!p; };
  const spawn = (model, dist, ang, band) => E((a) => window.__preview.hero._h.tactics.testSpawn(a[0], a[1], a[2], a[3]), [model, dist, ang, band]);
  const home = async () => { await E(() => { const P = window.__preview; const st = P.state(); window.__home = window.__home || { x: st.x_km, y: st.y_km }; P.teleportKm(window.__home.x, window.__home.y); P.face(0); P.setView('follow'); }); await frames(3); };
  await E(() => { const st = window.__preview.state(); window.__home = { x: st.x_km, y: st.y_km }; });
  await frames(4);

  const partDown = async () => {
  // ---------------------------------------------------------------- 9. down to 0: outside a mission he gets up; in one, the fail screen
  step('down and up again');
  await home();
  // (out of any story mission first: what was running, its runner state and fail card are written down)
  const before9 = await E(() => { const g = window.__preview.game._game; const r = { mission: g.runner.ctx && g.runner.ctx.def.id, state: g.runner.state, fail: g.failInfo ? (g.failInfo.reason || g.failInfo.id || true) : null, hp: g.sys.heroHp };
    if (g.runner.ctx) g.runner.quit(); if (g.failInfo) { g.hud.failScreen(null); g.failInfo = null; } g.sys.heroHp = 100; return r; });
  console.log('  (before the get-up checks: ' + JSON.stringify(before9) + ')');
  await frames(4);
  const ups = [];
  for (const way of ['blow', 'hurt', 'set']) {
    await E((w) => { const h = window.__preview.hero._h, g = h.game; g.sys.heroHp = 50;
      if (w === 'blow') g.sys.hurtHero(500);           // a foe, a beast, the watch: every blow goes through here
      else if (w === 'hurt') h.hurt(500);             // a practice bout's blow, and the like
      else g.sys.heroHp = 0;                           // anything else that ever sets him to 0
    }, way);
    const end = Date.now() + 60000 * SLOW; let hp = 0;
    while (Date.now() < end && hp <= 0) { await frames(1); hp = await E(() => window.__preview.game._game.sys.heroHp); }
    ups.push({ way, hp, ...(await E(() => { const g = window.__preview.game._game; return { mission: g.runner.ctx && g.runner.ctx.def.id, state: g.runner.state, fail: !!g.failInfo }; })) });
  }
  check('outside a story mission, down to 0 by a blow, by hurt or set to 0: each time he gets up with about 30', ups.every((u) => !u.mission && u.hp >= 29 && u.hp <= 40), { before: before9, ups });
  // in a story mission: 0 by a blow ends in the fail screen with Retry within 10 game seconds, with or without a
  // "player_dead" rule in the mission, on foot and on a horse, after a scene and in a talk on the way
  const downIn = async (id, how) => {
    const st = await E(async ([mid, how]) => {
      const W = window.__preview, g = W.game._game, h = W.hero._h;
      if (g.runner.ctx) g.runner.quit(); if (g.failInfo) { g.hud.failScreen(null); g.failInfo = null; } g.sys.heroHp = 100;
      if (h.mount.riding) h.mount.dismount(true);
      const def = await g.campaign.load(mid); if (!def) return { error: 'no mission ' + mid };
      g.def = def; if (g.ensureGiver) g.ensureGiver(def);
      const ok = g.triggers.accept(mid); if (!ok) return { error: 'not started', state: g.runner.state };
      if (how === 'talk') { if (g.hud.card && g.hud.card.click) g.hud.card.click(); for (let k = 0; k < 200 && !g.runner.dialogue.current; k++) { g.step(0.05); await new Promise((r) => setTimeout(r, 10)); } }
      if (how === 'horse') {
        h.mount.whistle(); for (let k = 0; k < 400 && !h.mount.horse; k++) await new Promise((r) => setTimeout(r, 50));
        if (h.mount.horse) { h.mount.horse.pos.copy(h.state.pos); h.mount.mount(); }
      }
      const up = { card: !!(g.hud.card && g.hud.card.el && g.hud.card.el.classList && g.hud.card.el.classList.contains('on')), talk: !!g.runner.dialogue.current, riding: h.mount.riding, state: g.runner.state };
      // a scene he watches: no blow counts while it runs (systems.js watching); the first one after it does
      if (how === 'scene') {
        g.sys.heroHp = 30; up.watching = g.sys.watching; g.sys.hurtHero(500); up.hpInScene = g.sys.heroHp;
        const end = performance.now() + 60000; while (g.sys.watching && performance.now() < end) { g.runner.dialogue.nextLine(); g.step(0.05); await new Promise((r) => setTimeout(r, 5)); }
      }
      up.stage = g.runner.ctx && g.runner.ctx.stageId; up.still = g.sys.watching;
      g.sys.heroHp = 30; g.sys.hurtHero(500); window.__down0 = g.simT;
      return up;
    }, [id, how]);
    if (st.error) return { id, how, ...st };
    const end = Date.now() + 120000 * SLOW; let r = null;
    for (;;) {
      await frames(1);
      r = await E(() => { const g = window.__preview.game._game; return { fail: !!g.failInfo, reason: g.failInfo && (g.failInfo.reason || g.failInfo.title || ''), hp: g.sys.heroHp, t: Math.round((g.simT - window.__down0) * 10) / 10, state: g.runner.state }; });
      if (r.fail || Date.now() > end || r.t > 12) break;
    }
    // Retry: the stage again, prana full
    const after = r.fail ? await E(async () => { const g = window.__preview.game._game; g.retry(); for (let k = 0; k < 20; k++) { g.step(0.05); await new Promise((x) => setTimeout(x, 10)); } const o = { hp: g.sys.heroHp, state: g.runner.state, fail: !!g.failInfo }; g.runner.quit(); if (g.failInfo) { g.hud.failScreen(null); g.failInfo = null; } g.sys.heroHp = 100; if (window.__preview.hero._h.mount.riding) window.__preview.hero._h.mount.dismount(true); return o; }) : null;
    return { id, how, up: st, ...r, retry: after };
  };
  const ins = [];
  for (const [id, how] of [['ch01_school_of_arms', 'scene'], ['ch04_the_cart_for_baka', 'talk'], ['side_re_sura_brawl', 'foot'], ['side_re_sura_brawl', 'horse']]) ins.push(await downIn(id, how));
  console.log('  ' + JSON.stringify(ins));
  check('in a story mission, 0 by a blow: the fail screen within 10 game seconds (after a scene, in a talk on the way, on foot, on a horse; with and without a "player_dead" rule)', ins.every((x) => !x.error && x.fail && x.t <= 10 && !x.up.still) && ins[1].up.talk, ins);
  check('while he watches a scene no blow counts', ins[0].up && ins[0].up.watching && ins[0].up.hpInScene >= 30, ins[0].up);
  check('Retry after it: the mission again, prana full', ins.every((x) => x.retry && x.retry.hp >= 100 && !x.retry.fail && x.retry.state === 'stage'), ins.map((x) => x.retry));
  check('on a horse in the mission when he fell', ins.some((x) => x.how === 'horse' && x.up && x.up.riding), ins.find((x) => x.how === 'horse'));
  };
  // the tempo: game seconds from a fight's start (foes 5 m off, already seen) to the first blow started, the hero
  // standing still, holding his guard, or striking; one foe and three (Normal).  Each case three times, the middle one counts: who
  // of three comes first is chance, and the same case was 1.4 to 4.5 s in one night's runs
  const partTempo = async () => {
    step('tempo');
    await home();
    const res = [];
    for (const n of [1, 3]) for (const how of ['stand', 'block', 'strike']) {
      const once = () => E(async ([n, how]) => {
        const h = window.__preview.hero._h, g = h.game, tc = h.tactics;
        for (const x of [...g.npcs.values()]) if (x.tac || /^test_/.test(x.localId || '')) g.despawnNpc(x.id);
        g.sys.heroHp = 100; h.melee.setBlock(false); tc.firstWindup = {};
        const ids = []; for (let i = 0; i < n; i++) ids.push(tc.testSpawn(['soldier', 'bandit', 'soldier'][i], 5, (i - 1) * 0.6, 'test_tempo_' + n + how));
        const men = ids.map((id) => g.npcs.get(id));
        for (let k = 0; k < 1200 && !men.every((m) => m.loaded); k++) await new Promise((r) => setTimeout(r, 50));
        const t0 = g.simT; let first = null, k = 0;
        while (g.simT - t0 < 15 && first === null) {
          if (how === 'block') { h.melee.setBlock(true); h.melee.blockT0 = performance.now() / 1000 - 1; }
          if (how === 'strike' && !h.melee.attack && (k++ % 6) === 0) { const f = men.filter((m) => !m.down).sort((a, b) => a.tac && b.tac ? a.tac.d - b.tac.d : 0)[0]; if (f) { const p = g.sceneOf(f.pos); h.state.yaw = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z); } h.melee.light(); }
          g.sys.heroHp = 100; g.step(0.05); await new Promise((r) => setTimeout(r, 5));
          const ts = ids.map((id) => tc.firstWindup[id]).filter((x) => x != null); if (ts.length) first = Math.min(...ts) - t0;
        }
        h.melee.setBlock(false);
        const out = { n, how, first: first === null ? null : Math.round(first * 10) / 10, states: men.map((m) => m.tac && m.tac.state) };
        for (const id of ids) g.despawnNpc(id); return out;
      }, [n, how]);
      const three = []; for (let k = 0; k < 3; k++) three.push(await once());
      const s = three.map((r) => r.first).sort((a, b) => (a ?? 99) - (b ?? 99)); res.push({ n, how, first: s[1], all: three.map((r) => r.first), states: three.map((r) => r.states) });
    }
    console.log('  tempo ' + JSON.stringify(res));
    check('the tempo: a foe starts a blow within 4 game seconds of a fight, the middle one of three tries (1 or 3 foes; the hero standing, guarding, striking)', res.every((r) => r.first !== null && r.first <= 4), res);
  };
  if (process.env.COMBAT_PART === 'tempo') { await partTempo(); check('no page errors', R.errors.length === 0, R.errors.slice(0, 3)); await ctx.close(); return; }

  const partSneak = async () => {
  // ---------------------------------------------------------------- 5c. sneaking past a calm guard (phone): no weapon, Sneak stays; seen and attacked: the weapon
  if (touch) {
    step('sneak past a guard');
    await home(); await clear();
    await E(() => { const w = window.__preview.hero._h.weapons; if (w.drawn) w.holster(); });
    if (!(await S()).crouch) await tapBtn('second');            // Sneak, by touch (before he is there)
    // (set down with his back to the hero, in one step: a man set down faces him, and with his body already loaded he had
    // seen him before the next step of the test turned him away)
    const gid = await E(() => { const h = window.__preview.hero._h, g = h.game, id = h.tactics.testSpawn('soldier', 6, 0, 'test_guard'), n = g.npcs.get(id), p = g.sceneOf(n.pos); n.yaw = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z); n.obj.rotation.y = n.yaw; n.faceTarget = null; return id; });
    await E(async (id) => { const g = window.__preview.game._game, h = window.__preview.hero._h, n = g.npcs.get(id);
      const away = () => { const p = g.sceneOf(n.pos); n.yaw = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z); n.obj.rotation.y = n.yaw; n.faceTarget = null; };   // he looks away
      away(); for (let k = 0; k < 1200 && !n.loaded; k++) { away(); await new Promise((r) => setTimeout(r, 50)); } away(); }, gid);
    // creep up behind him to 3 m, a step at a time
    for (let k = 0; k < 6; k++) {
      await E(([id, k]) => { const g = window.__preview.game._game, h = window.__preview.hero._h, n = g.npcs.get(id); const p = g.sceneOf(n.pos); const to = p.clone().sub(h.state.pos).setY(0); const L = to.length();
        if (L > 3) h.state.pos.addScaledVector(to.normalize(), Math.min(0.6, L - 3)); n.yaw = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z); n.obj.rotation.y = n.yaw; n.faceTarget = null; }, [gid, k]);
      await frames(2);
    }
    const calm = await E((id) => { const g = window.__preview.game._game, h = window.__preview.hero._h, n = g.npcs.get(id); return { d: Math.round(g.sceneOf(n.pos).distanceTo(h.state.pos) * 10) / 10, drawn: h.weapons.drawn, crouch: h.moves.crouch, engaged: !!(n.tac && n.tac.engaged), second: h.ui.meaning && h.ui.meaning.second, ctx: h.ctxNow, tac: !!n.tac, log: h.tactics.log.slice(-8), melee: h.melee.log.slice(-4) }; }, gid);
    check('phone: sneaking up behind a calm guard to 3 m: no weapon comes out, the Sneak button stays (Stand)', calm.d <= 3.3 && !calm.drawn && calm.crouch && !calm.engaged && calm.second === 'crouch', calm);
    await shot('sneak_guard', 'phone: sneaking behind a calm guard, no weapon, Stand / Sneak in its place');
    // he turns round: seen, he comes at the hero; the weapon comes out
    await E((id) => { const g = window.__preview.game._game, h = window.__preview.hero._h, n = g.npcs.get(id); const p = g.sceneOf(n.pos); n.yaw = Math.atan2(h.state.pos.x - p.x, h.state.pos.z - p.z); n.obj.rotation.y = n.yaw; }, gid);
    const seen = await (async () => { const end = Date.now() + 60000 * SLOW; let x; do { await frames(1); x = await E((id) => { const g = window.__preview.game._game, h = window.__preview.hero._h, n = g.npcs.get(id); return { engaged: !!(n.tac && n.tac.engaged), state: n.tac && n.tac.state, drawn: h.weapons.drawn, weapon: h.weapons.current }; }, gid); } while (!x.drawn && Date.now() < end); return x; })();
    check('phone: then he sees him and comes on: the weapon comes out by itself', seen.engaged && seen.drawn && seen.weapon !== 'fists', seen);
    // with the weapon out (Block in Sneak's place), Sneak is under "more"
    await tapBtn('more'); await frames(2);
    const sn = await E(() => { const b = document.querySelector('#hero-ui .hc-btn[data-hc="sneak"]'); return { on: !!(b && b.classList.contains('on')), text: b ? b.textContent.trim() : null, second: window.__preview.hero._h.ui.meaning && window.__preview.hero._h.ui.meaning.second }; });
    check('phone: with the weapon out, Sneak is still there under "more"', sn.on, sn);
    if (sn.on) { await tapBtn('sneak'); await frames(2); }
    await shot('sneak_more', 'phone: in a fight, Sneak under "more"');
    await clear();
  }
  };
  if (process.env.COMBAT_PART === 'sneak') { await partSneak(); check('no page errors', R.errors.length === 0, R.errors.slice(0, 3)); await ctx.close(); return; }
  // doc 21 B5: the fight's foe stands 100 m away and the hero waits: one comes to him within 45 game seconds
  const partFar = async () => {
    step('the far foe comes');
    const r = await E(async () => {
      const W = window.__preview, g = W.game._game, h = W.hero._h;
      if (g.failInfo) { g.hud.failScreen(null); g.failInfo = null; } if (g.runner.ctx) g.runner.quit(); g.sys.heroHp = 100; h.moves.crouch = false;
      const mid = 'ch17_the_blind_kings_road_k'; await g.campaign.load(mid); if (!W.game.army().start(mid)) return { error: 'not started', state: g.runner.state };
      W.game.teleport('loc_kurujangala_road_shrine'); W.game.army().jump('road_bandits');
      for (let k = 0; k < 400; k++) { if (g.runner.dialogue.current) g.bus.emit('SkipConversation', {}); const f = g.sys.foes().filter((n) => n.task === 'fight_player'); if (f.length && f.every((n) => n.loaded)) break; await new Promise((x) => setTimeout(x, 50)); }
      const foes = g.sys.foes().filter((n) => n.task === 'fight_player'); if (!foes.length) return { error: 'no foes' };
      // the hero goes 100 m away from them
      const c = foes[0].pos; const away = g.heroF0().sub(c).setY(0); if (away.lengthSq() < 1e-3) away.set(1, 0, 0); away.normalize();
      const to = g.sceneOf(c.clone().addScaledVector(away, 100)); h.state.pos.copy(h.freeSpot(to, 6, 0.5)); for (const n of foes) if (n.tac) { n.tac.engaged = false; n.tac.alerted = false; n.tac.state = 'idle'; }
      const t0 = g.simT; let came = null;
      for (let k = 0; k < 3000 && came === null; k++) {
        if (g.runner.dialogue.current) g.bus.emit('SkipConversation', {}); g.sys.heroHp = 100; g.step(0.05);
        if (g.sys.foes().some((n) => n.tac && n.tac.engaged && flat3(g, n) < 6)) came = g.simT - t0;
        if (g.simT - t0 > 90) break; if (k % 20 === 0) await new Promise((x) => setTimeout(x, 0));
      }
      function flat3(g, n) { const p = g.sceneOf(n.pos); return Math.hypot(p.x - h.state.pos.x, p.z - h.state.pos.z); }
      const out = { came: came === null ? null : Math.round(came), start: 100, log: h.tactics.log.filter((l) => l.startsWith('come_on')).slice(-2) };
      g.runner.quit(); if (g.failInfo) { g.hud.failScreen(null); g.failInfo = null; } g.sys.heroHp = 100; return out;
    });
    check('doc 21 B5: the fight\'s foes 100 m away, the hero waiting: one comes to him within 45 game seconds', !r.error && r.came !== null && r.came <= 45, r);
  };
  if (process.env.COMBAT_PART === 'far') { await partFar(); check('no page errors', R.errors.length === 0, R.errors.slice(0, 3)); await ctx.close(); return; }
  const partBystanders = async () => {
  // ---------------------------------------------------------------- 5b. a townsman between or beside the hero and his foe: the blows go to the foe
  step('bystanders');
  await home();
  const by = await E(async () => {
    const h = window.__preview.hero._h, g = h.game, tc = h.tactics; const V3 = h.state.pos.constructor;
    const fwd = new V3(Math.sin(h.state.yaw), 0, Math.cos(h.state.yaw)), side = new V3(fwd.z, 0, -fwd.x);
    const put = (n, scene) => { n.pos.copy(scene.clone().sub(g.root.position)); g.onGround(n.pos); n.obj.position.copy(n.pos); };
    const foe = g.npcs.get(tc.testSpawn('bandit', 1.4, 0, 'test_by'));
    const t1 = g.npcs.get(g.spawnNpc({ npcId: null, model: 'townsman', localId: 'test_by_town', entityId: 'test_by_town_a' }));
    const t2 = g.npcs.get(g.spawnNpc({ npcId: null, model: 'townsman', localId: 'test_by_town', entityId: 'test_by_town_b' }));
    for (let k = 0; k < 1200 && !(foe.loaded && t1.loaded && t2.loaded); k++) await new Promise((r) => setTimeout(r, 50));
    window.__by = { foe: foe.id, t1: t1.id, t2: t2.id, at: { hero: h.state.pos.clone(), yaw: h.state.yaw, foe: h.state.pos.clone().addScaledVector(fwd, 1.4), t1: h.state.pos.clone().addScaledVector(fwd, 0.85).addScaledVector(side, 0.2), t2: h.state.pos.clone().addScaledVector(fwd, 0.9).addScaledVector(side, -0.75) }, put };
    h.melee.log.length = 0; return { loaded: foe.loaded && t1.loaded && t2.loaded };
  });
  // ten real blows (a click, a tap of Strike); before each the three stand where they were (a blow pushes a man back)
  const placeBy = () => E(() => { const h = window.__preview.hero._h, g = h.game, B = window.__by; const f = g.npcs.get(B.foe);
    // (the hero too: every blow carries him half a step on, after the first he stood on the foe's place, the foe was pushed
    // aside, and nine blows went past him)
    h.state.pos.copy(B.at.hero); h.state.yaw = B.at.yaw; h.state.speed = 0; if (h.moves.action) h.moves.action = null;
    for (const k of ['foe', 't1', 't2']) { const n = g.npcs.get(B[k]); if (n) B.put(n, B.at[k]); }
    if (f && f.tac) { f.tac.cd = 99; f.tac.state = 'circle'; f.tac.token = false; f.hp = f.maxHp = 9999; } g.sys.heroHp = 100; h.melee.flinch = 0; h.melee.lock = null; h.moves.bala = Math.max(h.moves.bala, 60); window.__byBala = Math.min(window.__byBala ?? 100, h.moves.bala); });
  const trace = [];
  for (let i = 0; i < 10; i++) {
    await placeBy(); await frames(1);
    if (touch) { const b = await E(() => { const e = document.querySelector('#hero-ui .hc-btn[data-hc="attack"].on'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); if (b) await page.touchscreen.tap(b.x, b.y); }
    else { await page.mouse.move(640, 360); await page.mouse.down(); await page.mouse.up(); }
    let saw = false, left = 0; for (let f = 0; f < 60; f++) { await frames(1); const m = await E(() => { const m = window.__preview.hero._h.melee; return { a: !!m.attack, q: !!m.queued, c: m.charge, f: m.flinch }; }); saw = saw || m.a; left = m; if (!m.a && !m.q && (saw || f > 5)) break; }
    trace.push(await E(([saw, left]) => { const h = window.__preview.hero._h, B = window.__by, g = h.game, f = g.npcs.get(B.foe); return { saw, left: saw ? undefined : left, hits: h.melee.log.length, last: h.melee.log.at(-1), foe: f && f.pos ? Math.round(g.sceneOf(f.pos).distanceTo(h.state.pos) * 100) / 100 : null, yaw: Math.round(h.state.yaw * 100) / 100, bala: Math.round(h.moves.bala), dt: h.dtNow }; }, [saw, left]));
  }
  const byLog = await E(() => window.__preview.hero._h.melee.log.slice());
  const byWhy = await E(() => { const h = window.__preview.hero._h, g = h.game; const el = document.elementFromPoint(640, 360); return { locked: g.inputLocked(), ui: window.__preview.ui.mode(), at: el ? (el.id || el.className || el.tagName) : null, ctx: h.ctxNow, weapon: h.weapons.current, strikes: h.counts.strike, bala: Math.round(h.moves.bala), mission: g.runner.ctx && g.runner.ctx.def.id, cine: !!g.cine, choice: !!g.choice, fail: !!g.failInfo }; });
  const onFoe = byLog.filter((l) => /^hit test_by|^foe_/.test(l)).length, onTown = byLog.filter((l) => l.startsWith('innocent')).length;
  check(`a townsman between and one beside the hero and his foe: ten ${touch ? 'taps of Strike' : 'clicks'} never strike a townsman`, by.loaded && onTown === 0 && onFoe >= 5, { onFoe, onTown, log: byLog.slice(-8), why: byWhy, trace });
  // with no foe near, a blow at a townsman is still a crime
  const crime = await E(async () => {
    const h = window.__preview.hero._h, g = h.game, B = window.__by; let seen = 0; const off = g.bus.on('Crime', (e) => { if (e.kind === 'strike_person') seen++; });
    h.state.pos.copy(B.at.hero); h.state.yaw = B.at.yaw; h.melee.lock = null; g.despawnNpc(B.foe);      // (still locked on the bandit who had walked round him, he turned to that empty place and cut the air)
    B.put(g.npcs.get(B.t1), B.at.t1); h.melee.log.length = 0; h.melee.attack = null; h.melee.flinch = 0;
    const T = g.npcs.get(B.t1), st = () => { const f = g.sceneOf(T.pos), m = h.melee; return { d: Math.round(f.distanceTo(h.state.pos) * 100) / 100, dy: Math.round((f.y - h.state.pos.y) * 100) / 100, gone: !!T.gone, down: !!T.down, dodge: !!m.dodge, act: h.moves.action && (h.moves.action.kind || h.moves.action.name || true), queued: !!m.queued, att: !!m.attack, bala: Math.round(h.moves.bala), lock: m.lock && m.lock.id, foes: m.foes().filter((x) => !x.down).map((x) => [x.id, Math.round(x.pos(new h.state.pos.constructor()).distanceTo(h.state.pos) * 10) / 10]).filter((x) => x[1] < 12), yaw: Math.round((h.state.yaw - B.at.yaw) * 100) / 100 }; };
    const tr = [st()];
    h.melee.light(); tr.push(st()); for (let k = 0; k < 2400 && h.melee.attack; k++) await new Promise((r) => setTimeout(r, 50));      // (a slow machine draws a picture in seconds)
    tr.push(st());
    if (typeof off === 'function') off();
    return { seen, log: h.melee.log.slice(-3), tr };
  });
  check('with no foe near, a blow at a townsman still lands on him and is a crime', crime.seen >= 1 && crime.log.some((l) => l.startsWith('innocent')), crime);
  await E(() => { const g = window.__preview.game._game, B = window.__by; for (const k of ['t1', 't2', 'foe']) if (g.npcs.has(B[k])) g.despawnNpc(B[k]); });
  await clear();
  };
  if (process.env.COMBAT_PART === 'bystanders') { await partBystanders(); if (process.env.BYSNEAK) await partSneak(); check('no page errors', R.errors.length === 0, R.errors.slice(0, 3)); await ctx.close(); return; }

  const partWalls = async () => {
  // ---------------------------------------------------------------- 8. doc 21 P3: blows, aim and targets (walls, bystanders, holds)
  if (!touch) {
    step('doc 21 P3: walls and bystanders');
    await home();
    // a wall near the start: a house side within 10 m (the hero's own wall test), the hero 0.8 m before it
    const W = await E(() => {
      const h = window.__preview.hero._h, g = h.game; const THREE_V = h.state.pos.constructor;
      // (the start's town has its houses about 110 m off: rings of points out to 160 m, eight ways from each)
      const P0 = h.state.pos.clone();
      for (let r0 = 0; r0 <= 160; r0 += 10) for (let k = 0; k < 24; k++) {
        const ak = (k / 24) * Math.PI * 2; const from = P0.clone().add(new THREE_V(Math.sin(ak) * r0, 0, Math.cos(ak) * r0)); const fy = h.world.heightAt(from, false); if (fy === null) continue; from.y = fy;
        for (let j = 0; j < 8; j++) {
          const a = (j / 8) * Math.PI * 2; const dir = new THREE_V(Math.sin(a), 0, Math.cos(a));
          // (wallAhead looks 0.3 m past its distance: the wall stands at the first x that hits, plus 0.3)
          let wd = null; for (let x = 1; x < 6; x += 0.05) if (h.wallAhead(from, dir, x)) { wd = x + 0.3; break; }
          if (wd === null) continue;
          const stand = from.clone().addScaledVector(dir, wd - 0.5); const gy = h.world.heightAt(stand, false); if (gy === null) continue; stand.y = gy;
          if (!h.wallAhead(stand, dir, 0.4) || h.wallAhead(stand, dir.clone().negate(), 4.5)) continue;      // (open behind him: the bystander check backs off 4 m)
          // (under the open sky, he and the 8 m behind him: a stand inside a house shows its walls from one side only; the open foe
          // was behind a wall whichever way, and a rider outside never saw the hero)
          const back = stand.clone().addScaledVector(dir, -4.5); let roof = h.wallAhead(back, dir, 4.2);
          for (let m = 0; m <= 8 && !roof; m += 1) { const q = stand.clone().addScaledVector(dir, -m), lo = h.world.heightAt(q, false), hi = h.world.heightAt(q, true); roof = lo === null || (hi !== null && hi - lo > 1); }
          if (roof) continue;
          h.state.pos.copy(stand); h.state.yaw = h.state.camYaw = a; window.__wallStand = { pos: stand.clone(), yaw: a };
          return { a, wd, r0, ok: true };
        }
      }
      return { ok: false };
    });
    W.at = await E(() => { const h = window.__preview.hero._h, k = h.world.toWorldKm(h.state.pos); return { km: [k.x, k.y].map((v) => Math.round(v * 1e5) / 1e5), home: window.__home }; });
    check('a house wall found near the start for the wall checks', W.ok, W);
    if (W.ok) {
      const P3 = await E(async () => {
        const h = window.__preview.hero._h, g = h.game, tc = h.tactics, mel = h.melee; const out = {};
        const V3 = h.state.pos.constructor; const fwd = new V3(Math.sin(h.state.yaw), 0, Math.cos(h.state.yaw));
        const put = (id, scene) => { const n = g.npcs.get(id); n.pos.copy(scene.clone().sub(g.root.position)); g.onGround(n.pos); n.obj.position.copy(n.pos); return n; };
        const behind = (m) => h.state.pos.clone().addScaledVector(fwd, m);
        // C3: a foe 1.6 m away on the other side of the wall: 30 blows each way, no hit
        const fid = tc.testSpawn('bandit', 2, 0, 'test_wall'); const f = put(fid, behind(1.3)); tc.init(f); f.tac.engaged = true;
        const A = h.actorFor('mission', f); mel.lock = A; const hp0 = f.hp, hh0 = g.sys.heroHp;
        for (let i = 0; i < 30; i++) { f.tac.state = 'circle'; mel.resolve({ kind: 'light', weapon: 'sword', move: 'cut' }); }
        for (let i = 0; i < 30; i++) { f.tac.heavy = false; tc.strike(f, 1.5); }
        out.c3 = { foeLost: hp0 - f.hp, heroLost: hh0 - g.sys.heroHp, wall: tc.wallTo(f) };
        // C3: 30 arrows from an archer behind the wall: they stop at it
        const aid = tc.testSpawn('archer', 2, 0, 'test_wall'); const ar = put(aid, behind(8)); tc.init(ar);
        const ah0 = tc.counts.arrowHits, aw0 = tc.counts.arrowWalls || 0;
        for (let i = 0; i < 30; i++) { tc.loose(ar, g.heroF0()); for (let k = 0; k < 20; k++) tc.tick(0.03); }
        out.c3arrows = { hits: tc.counts.arrowHits - ah0, stopped: (tc.counts.arrowWalls || 0) - aw0 };
        // C2: the lock takes the open foe at 9 m, not the one behind the wall at 5 m
        g.despawnNpc(aid); put(fid, behind(5));
        // the open one at 9 m where the hero sees him clearly (behind the hero or to a side: a tree or a house there too
        // on the full page would hide him as well)
        const oid = tc.testSpawn('bandit', 9, Math.PI, 'test_open'); const o = g.npcs.get(oid); tc.init(o); o.tac.engaged = true;
        const tried = [];
        for (const a2 of [Math.PI, Math.PI - 0.6, Math.PI + 0.6, Math.PI / 2, -Math.PI / 2, Math.PI - 1.2, Math.PI + 1.2]) {
          const y = h.state.yaw + a2; put(oid, h.state.pos.clone().add(new V3(Math.sin(y) * 9, 0, Math.cos(y) * 9)));
          const bw = mel.behindWall(h.actorFor('mission', o)); tried.push([Math.round(a2 * 10) / 10, bw]); if (!bw) break;
        }
        out.c2tried = tried;
        if (tried.every((t) => t[1])) {      // (every way blocked: what blocks each, from the hero and from the man, at 0.6 to 1.6 m; the ground between)
          const at = h.state.pos.clone(), r1 = (v) => (v === null ? null : Math.round(v * 100) / 100);
          const first = (p, d) => [0.6, 1, 1.3, 1.5].map((y) => { const q = p.clone(); q.y += y - 0.75; for (let x = 0; x < 9; x += 0.1) if (h.wallAhead(q, d, x)) return r1(x + 0.3); return null; });
          out.c2why = tried.map(([a2]) => { const y = h.state.yaw + a2, d = new V3(Math.sin(y), 0, Math.cos(y)), b = at.clone().addScaledVector(d, 9); b.y = h.world.heightAt(b, false) ?? at.y; let top = -99; for (let x = 0; x <= 9; x += 0.5) top = Math.max(top, h.world.heightAt(at.clone().addScaledVector(d, x), false) ?? -99); return { a: a2, hero: first(at, d), foe: first(b, d.clone().negate()), feet: [r1(at.y), r1(b.y)], ground: r1(top) }; });
        }
        mel.lock = null; const r = mel.ranked(); out.c2 = { first: r[0] && r[0].a.ref.id, open: oid, behindLock: r.some((x) => x.a.ref.id === fid), tried: out.c2tried, why: out.c2why, foes: mel.foes().map((a) => [a.ref.id, Math.round(a.pos(new V3()).distanceTo(h.state.pos) * 10) / 10, a.down]) };
        // C4: a foe behind the house at 10 m stays idle for 20 s
        g.despawnNpc(oid); g.despawnNpc(fid);
        const iid = tc.testSpawn('bandit', 2, 0, 'test_idle'); const idle = put(iid, behind(10));
        for (let k = 0; k < 1200 && !idle.loaded; k++) await new Promise((r) => setTimeout(r, 50));      // (driven once his body is there)
        for (let i = 0; i < 200; i++) g.step(0.1);
        out.c4 = { engaged: !!(idle.tac && idle.tac.engaged), seesLine: idle.tac ? idle.tac.los : null };
        g.despawnNpc(iid);
        // C5: a watchman 1.5 m away on the other side of the wall does not see him
        const wid = g.spawnNpc({ npcId: null, model: 'guard', localId: 'test_watch', entityId: 'test_watch_' + g.nextId }); const wn = put(wid, behind(1.5));
        out.c5 = { sees: g.heat && g.heat.sees ? g.heat.sees(wn, 1.5) : 'no heat' };
        g.despawnNpc(wid);
        // C1: a foe at 1.3 m and a townsman at 0.9 m in front (back from the wall): 50 blows, all on the foe
        h.state.pos.addScaledVector(fwd, -4); h.state.yaw += Math.PI; h.state.camYaw = h.state.yaw; const fw2 = fwd.clone().negate();
        const f2 = put(tc.testSpawn('bandit', 2, 0, 'test_c1'), h.state.pos.clone().addScaledVector(fw2, 1.3));
        for (let k = 0; k < 1200 && !f2.loaded; k++) await new Promise((r) => setTimeout(r, 50));      // (a man is driven once his body is there)
        tc.init(f2); f2.maxHp = f2.hp = 99999;
        const tid = g.spawnNpc({ npcId: null, model: 'townsman', localId: 'test_c1_town', entityId: 'test_c1_town_' + g.nextId }); put(tid, h.state.pos.clone().addScaledVector(fw2, 0.9).addScaledVector(new V3(fw2.z, 0, -fw2.x), 0.15));
        mel.lock = null; mel.log.length = 0;
        const f2at = h.state.pos.clone().addScaledVector(fw2, 1.3), tat = h.state.pos.clone().addScaledVector(fw2, 0.9).addScaledVector(new V3(fw2.z, 0, -fw2.x), 0.15);
        for (let i = 0; i < 50; i++) { put(f2.id, f2at); put(tid, tat); f2.tac.state = 'circle'; f2.tac.openUntil = 0; mel.resolve({ kind: 'light', weapon: 'sword', move: 'cut' }); }     // (both put back: a blow knocks them off)
        out.c1 = { foe: mel.log.filter((l) => l.startsWith('hit ' + f2.id)).length, innocent: mel.log.filter((l) => l.startsWith('innocent')).length };
        // C8: a man held in a choke goes free (and so does the hero) when the hero is struck
        const tn = g.npcs.get(tid); const ta = h.actorFor('mission', tn);
        h.acts.startTakedown(ta, false); const held = !!h.acts.busy;
        g.sys.heroHp = 100; tc.hitHero(f2, 8, 'light');
        out.c8 = { held, busyAfter: !!h.acts.busy, heldDown: !!tn.heldDown };
        g.despawnNpc(tid);
        // C6: a body that stands for more men falls (seen lying), and the next comes in from 6 m or more
        f2.maxHp = 60; f2.hp = 10; f2.downFor = null; f2.downsLeft = 2; f2.tac.state = 'circle';      // (no objective: downFor null)
        g.sys.damage(f2, 20, true, false);
        const fell = { state: f2.tac.state, lying: Math.abs(f2.obj.rotation.z) > 1 };
        let dist = null; for (let i = 0; i < 40 && dist === null; i++) { g.step(0.1); if (f2.tac.state !== 'relieve') dist = Math.round(g.sceneOf(f2.pos).distanceTo(h.state.pos) * 10) / 10; }
        out.c6 = { ...fell, after: f2.tac.state, dist, standing: Math.abs(f2.obj.rotation.z) < 0.1 };
        g.despawnNpc(f2.id); mel.lock = null; g.sys.heroHp = 100;
        return out;
      });
      check('doc 21 C3: 30 blows each way through a wall: no hit', P3.c3.wall && P3.c3.foeLost === 0 && P3.c3.heroLost === 0, P3.c3);
      check('doc 21 C3: 30 arrows at a wall: none gets through, they stop at it', P3.c3arrows.hits === 0 && P3.c3arrows.stopped >= 20, P3.c3arrows);
      check('doc 21 C2: the lock takes the open foe at 9 m, not the one behind the wall at 5 m', P3.c2.first === P3.c2.open && !P3.c2.behindLock, P3.c2);
      check('doc 21 C4: a foe behind the house at 10 m stays idle for 20 s (his sight asked, and blocked)', !P3.c4.engaged && P3.c4.seesLine === false, P3.c4);
      check('doc 21 C5: a watchman 1.5 m away through a wall does not see him', P3.c5.sees === false, P3.c5);
      check('doc 21 C1: a foe at 1.3 m and a townsman at 0.9 m: the foe takes 50 of 50 blows', P3.c1.foe === 50 && P3.c1.innocent === 0, P3.c1);
      check('doc 21 C8: struck while holding a man: both are free at once', P3.c8.held && !P3.c8.busyAfter && !P3.c8.heldDown, P3.c8);
      check('doc 21 C6: one body for several men falls (lying), and the next comes from 6 m or more', P3.c6.state === 'relieve' && P3.c6.lying && P3.c6.dist >= 6 && P3.c6.standing, P3.c6);
      // B3: a rider charging at the hero with the wall behind him never rides into it (he turns before it)
      const B3 = await E(async () => {
        const h = window.__preview.hero._h, g = h.game, tc = h.tactics; const ws = window.__wallStand;
        h.state.pos.copy(ws.pos); h.state.yaw = h.state.camYaw = ws.yaw + Math.PI; g.sys.heroHp = 100;
        const id = tc.testSpawn('rider', 14, 0, 'test_wall_rider'); const n = g.npcs.get(id);
        for (let k = 0; k < 1500 && !(n.tac && n.tac.mounted); k++) { g.step(0.02); await new Promise((r) => setTimeout(r, 20)); }
        if (!n.tac || !n.tac.mounted) { g.despawnNpc(id); return { mounted: false }; }
        const start = g.sceneOf(n.pos); let crossed = 0, charges = 0, steps = 0;
        for (let c = 0; c < 5; c++) {
          n.tac.state = 'charge'; n.tac.passed = false; n.tac.t = 0; const to = g.heroF0().sub(n.pos).setY(0).normalize(); n.tac.goal = g.heroF0().addScaledVector(to, 8); charges++;
          for (let k = 0; k < 120 && n.tac.state === 'charge'; k++) { g.step(0.05); steps++; if (tc.wallTo(n) && h.wallAhead(start, g.sceneOf(n.pos).sub(start).setY(0).normalize(), g.sceneOf(n.pos).distanceTo(start))) crossed++; g.sys.heroHp = 100; }
          for (let k = 0; k < 60; k++) g.step(0.05);
          n.tac.cd = 99;
        }
        const out = { mounted: true, charges, steps, crossed, blocked: tc.log.filter((l) => l.startsWith('rider_blocked')).length };
        g.despawnNpc(id); return out;
      });
      check('doc 21 B3: five charges at a man with a wall behind him: the horse never goes through it', B3.mounted && B3.crossed === 0, B3);
      // (chapter 9's groom rode on the spot between two walls, 1.8 m from the hero: the brawl never ended)
      const Rh = await E(async () => {
        const h = window.__preview.hero._h, g = h.game, tc = h.tactics, was = h.wallAhead; g.sys.heroHp = 100;
        const id = tc.testSpawn('rider', 3, 0, 'test_rider_held'); const n = g.npcs.get(id);
        for (let k = 0; k < 1500 && !(n.tac && n.tac.mounted); k++) { g.step(0.02); await new Promise((r) => setTimeout(r, 20)); }
        const mounted = !!(n.tac && n.tac.mounted); let s = 0; n.tac.state = 'ride'; h.wallAhead = () => true;
        for (; s < 25 && n.tac.mounted; s += 0.05) { g.step(0.05); g.sys.heroHp = 100; }
        h.wallAhead = was; for (let k = 0; k < 40; k++) g.step(0.05); const out = { mounted, down_after_s: +s.toFixed(1), on_foot: !n.tac.mounted, state: n.tac.state, held: tc.log.some((l) => l.startsWith('rider_held')) };
        g.despawnNpc(id); return out;
      });
      check('a rider who cannot ride off (walls on both sides) gets down and fights on foot', Rh.mounted && Rh.on_foot && Rh.held, Rh);
      // A7: 200 blows that knock men back by the wall, round a tree and in a crowd: no body goes through a wall, into a
      // trunk or into another body
      const A7 = await E(async () => {
        const h = window.__preview.hero._h, g = h.game, tc = h.tactics, mel = h.melee; const ws = window.__wallStand; const V3 = h.state.pos.constructor;
        h.state.pos.copy(ws.pos); h.state.yaw = h.state.camYaw = ws.yaw;
        const ids = []; for (let i = 0; i < 4; i++) ids.push(tc.testSpawn(['bandit', 'soldier', 'bandit', 'soldier'][i], 1.2 + i * 0.4, (i - 1.5) * 0.7, 'test_a7'));
        const men = ids.map((id) => g.npcs.get(id)); for (let k = 0; k < 1200 && !men.every((m) => m.loaded); k++) await new Promise((r) => setTimeout(r, 50));
        for (const m of men) { tc.init(m); m.maxHp = m.hp = 99999; }
        let blows = 0, bad = 0; const why = [];
        const near = (m, q, r) => men.some((o) => o !== m && Math.hypot(o.pos.x - q.x, o.pos.z - q.z) < r);
        for (let i = 0; i < 200; i++) {
          const m = men[i % men.length]; const a = h.actorFor('mission', m);
          const p = g.sceneOf(m.pos); const ang = Math.random() * Math.PI * 2;
          h.state.pos.copy(h.freeSpot(p.clone().add(new V3(Math.sin(ang) * 1.1, 0, Math.cos(ang) * 1.1)), 1, 0.3));
          const before = m.pos.clone(); const crowdBefore = near(m, before, 0.45);
          mel.knock(a, 0.3 + Math.random() * 0.5); blows++;
          const after = m.pos.clone(); const moved = Math.hypot(after.x - before.x, after.z - before.z) > 0.02; if (!moved) continue;
          const sa = g.sceneOf(after), sb = g.sceneOf(before); const d = sa.clone().sub(sb).setY(0); const L = d.length(); d.normalize();
          const wall = !!h.wallAhead(sb, d, Math.max(0, L - 0.3)); const tree = !!(h.treeAt && h.treeAt(sa, 0.2)); const crowd = !crowdBefore && near(m, after, 0.45);
          if (wall || tree || crowd) { bad++; if (why.length < 4) why.push({ wall, tree, crowd, L: Math.round(L * 100) / 100 }); }
        }
        for (const id of ids) g.despawnNpc(id);
        return { blows, bad, why };
      });
      check('doc 21 A7: 200 blows by a wall and in a crowd: no body knocked into a wall, a trunk or another body', A7.blows === 200 && A7.bad === 0, A7);
    }
    await clear();
  }
  };
  if (process.env.COMBAT_PART === 'walls') { await partWalls(); check('no page errors', R.errors.length === 0, R.errors.slice(0, 3)); await ctx.close(); return; }

  // COMBAT_PART=down: only that part (a quick look on a slow machine)
  if (process.env.COMBAT_PART === 'down') { await partDown(); check('no page errors', R.errors.length === 0, R.errors.slice(0, 3)); await ctx.close(); return; }

  // ---------------------------------------------------------------- 1. the setting and the blows that end a fight
  step('difficulty and blows');
  const d0 = await E(() => ({ body: document.body.dataset.difficulty, diff: window.__preview.hero.tactics().diff, setting: window.__preview.ui.settings().difficulty }));
  check('Settings > Difficulty is Normal by default (yoddha), the fights read it', d0.body === 'yoddha' && d0.diff === 'normal' && d0.setting === 'yoddha', d0);
  if (!touch) {
    const table = await E(() => {
      const t = window.__preview.hero._h.tactics; const out = {};
      for (const diff of ['easy', 'normal', 'hard']) {
        out[diff] = {};
        for (const m of ['bandit', 'soldier', 'champion', 'archer', 'rider']) {
          const s = t.testHits(m, 'sword', false, diff), hv = t.testHits(m, 'sword', true, diff), f = t.testHits(m, 'fists', false, diff), sp = t.testHits(m, 'spear', false, diff);
          out[diff][m] = { kind: s.kind, hp: s.hp, sword: s.hits, sword_heavy: hv.hits, fists: f.hits, spear: sp.hits };
        }
      }
      return out;
    });
    report.hitsToDown = table;
    console.log('  hits to down (sword light / sword heavy / fists / spear):');
    for (const [d, row] of Object.entries(table)) console.log(`    ${d.padEnd(6)} ` + Object.entries(row).map(([k, v]) => `${k} ${v.hp}hp ${v.sword}/${v.sword_heavy}/${v.fists}/${v.spear}`).join(' | '));
    const N = table.normal;
    check('each kind is what its name says', ['bandit', 'soldier', 'champion', 'archer', 'rider'].every((k) => N[k].kind === k), Object.fromEntries(Object.entries(N).map(([k, v]) => [k, v.kind])));
    check('Normal: a bandit falls to 4 sword cuts or 6-7 blows of the fist (no more 32 blows for nothing)', N.bandit.sword <= 4 && N.bandit.fists <= 7, N.bandit);
    check('Normal: a soldier 5 cuts, a champion 9-11, a heavy blow about half as many', N.soldier.sword === 5 && N.champion.sword >= 9 && N.champion.sword <= 11 && N.champion.sword_heavy <= 6, { soldier: N.soldier, champion: N.champion });
    check('every foe on every difficulty falls in 2 to 18 blows (fists: up to 20)', Object.values(table).every((r) => Object.values(r).every((v) => v.sword >= 2 && v.sword <= 18 && v.fists <= 20)), table);
    check('Hard needs more blows than Easy (a little: Hard is about how they fight)', table.hard.soldier.sword > table.easy.soldier.sword && table.hard.champion.sword <= table.easy.champion.sword + 3, { easy: table.easy.soldier, hard: table.hard.soldier });
  }
  const dd = await E(() => { const t = window.__preview.hero._h.tactics; const r = {}; for (const [k, v] of [['easy', 'katha'], ['normal', 'yoddha'], ['hard', 'maharathi']]) { document.body.dataset.difficulty = v; t.tick(0); r[k] = { attackers: t.D.attackers, windup: t.D.windup, react: t.D.react, dmg: t.D.dmg, maxEngaged: t.D.maxEngaged, hp: t.D.hp }; } document.body.dataset.difficulty = 'yoddha'; t.tick(0); return r; });
  check('Easy / Normal / Hard change turns, wind-up, reaction, numbers and damage, not just health', dd.easy.attackers < dd.normal.attackers && dd.normal.attackers < dd.hard.attackers && dd.easy.windup > dd.normal.windup && dd.normal.windup > dd.hard.windup &&
    dd.easy.react > dd.hard.react && dd.easy.maxEngaged < dd.hard.maxEngaged && dd.easy.dmg < dd.normal.dmg && dd.normal.dmg < dd.hard.dmg && dd.hard.hp / dd.easy.hp < 1.5, dd);

  // ---------------------------------------------------------------- 2. a band: call, leader, turns, flanks, signs, arrows, strikes
  step('a band of four');
  await home();
  if (touch) { await E(() => { const w = window.__preview.hero._h.weapons; if (w.drawn) w.holster(); }); await frames(2); }
  else { await page.keyboard.press('KeyR'); await frames(2); }
  const before = await S();
  await spawn('soldier', 9, 0.2, 'test_band'); await spawn('soldier', 10, -0.3, 'test_band'); await spawn('bandit', 8, 0.5, 'test_band'); await spawn('archer', 14, -0.1, 'test_band');
  let t = await untilT('the band sees him: one calls the others', (x) => x.counts.calls >= 1 && x.foes.filter((f) => f.engaged).length >= 4, 60000);
  check('the first who sees the hero calls the others (a shout, then all four come)', t.counts.calls >= 1 && t.foes.filter((f) => f.engaged).length >= 4, { calls: t.counts.calls, foes: t.foes.map((f) => [f.kind, f.state, f.engaged]) });
  t = await untilT('a leader with a flag', (x) => x.foes.some((f) => f.leader), 30000);
  const lead = t.foes.find((f) => f.leader);
  check('the band has a leader (the first soldier of three or more), with a flag on his back', lead && lead.kind === 'soldier' && (await E((id) => !!window.__preview.game._game.npcs.get(id).obj.getObjectByName('foe_flag'), lead.id)), lead);
  if (touch) {
    const s1 = await S();
    check('phone: the sword comes out by itself when the fight starts (owner\'s decision a)', !before.drawn && s1.drawn && s1.weapon === 'sword' && t.autoDrawn === 'sword', { before: before.drawn, after: s1.drawn, weapon: s1.weapon, autoDrawn: t.autoDrawn });
    const hint = await E(() => document.querySelector('.g-hint')?.textContent || '');
    check('phone: no "Tap the fist: draw your sword" hint', !/Tap the fist/.test(hint), hint);
  }
  // turns and flanks, sampled while they fight him (he stands and guards now and then)
  const samples = []; const signs = new Set(); let maxStrikers = 0; let flank = 0; let minD = 99;
  const end2 = Date.now() + 45000 * SLOW;
  while (Date.now() < end2) {
    const x = await T(); samples.push(x);
    for (const s of x.shown) signs.add(s);
    const strikers = x.foes.filter((f) => !f.down && ['approach', 'windup', 'strike'].includes(f.state) && f.kind !== 'archer').length; maxStrikers = Math.max(maxStrikers, strikers);
    for (const f of x.foes) if (!f.down && f.kind !== 'archer' && ['windup', 'strike', 'recover'].includes(f.state)) minD = Math.min(minD, f.d);
    const angs = x.foes.filter((f) => !f.down && f.kind !== 'archer' && ['circle', 'approach', 'windup', 'strike', 'recover', 'guard'].includes(f.state) && f.d < 6).map((f) => f.ang);
    for (let i = 0; i < angs.length; i++) for (let j = i + 1; j < angs.length; j++) { const a = Math.abs(((angs[i] - angs[j] + 540) % 360) - 180); flank = Math.max(flank, a); }
    if (x.counts.arrows >= 1 && (signs.has('light') || signs.has('heavy') || signs.has('edge_light') || signs.has('edge_heavy')) && flank >= 70 && samples.length > 20) break;
    await E(() => window.__preview.game._game.sys.heroHp = Math.max(window.__preview.game._game.sys.heroHp, 60));        // he must stand to see it all
    await frames(2);
  }
  t = await T();
  check('turns: never more men striking at once than Normal allows (2, 3 when he reels)', maxStrikers >= 1 && maxStrikers <= 3 && t.maxTokens <= 3, { maxStrikers, maxTokens: t.maxTokens });
  // (still not 60: watch on by the game's own clock, up to 25 game seconds more)
  if (flank < 60) {
    const g0 = await E(() => window.__preview.game._game.simT); let gt = g0;
    while (flank < 60 && gt - g0 < 25) {
      await E(() => window.__preview.game._game.sys.heroHp = Math.max(window.__preview.game._game.sys.heroHp, 60)); await frames(1);
      const x = await T(); gt = await E(() => window.__preview.game._game.simT);
      const angs = x.foes.filter((f) => !f.down && f.kind !== 'archer' && ['circle', 'approach', 'windup', 'strike', 'recover', 'guard'].includes(f.state) && f.d < 6).map((f) => f.ang);
      for (let i = 0; i < angs.length; i++) for (let j = i + 1; j < angs.length; j++) { const a = Math.abs(((angs[i] - angs[j] + 540) % 360) - 180); flank = Math.max(flank, a); }
    }
  }
  check('the waiting men spread round him (flanks): 60 degrees or more apart', flank >= 60, { flank });
  // (1.5 m when he stops; a blow that knocks the hero back can bring him closer to the man behind: never inside him)
  check('a man striking stands at blow range, not on top of him (0.9 m or more)', minD >= 0.9, { minD });
  check('a sign over a man about to strike (gold: light, red: heavy)', signs.has('light') || signs.has('heavy') || signs.has('edge_light') || signs.has('edge_heavy'), [...signs]);
  check('the archer keeps off and looses real arrows', t.counts.arrows >= 1 && t.foes.some((f) => f.kind === 'archer' && f.d >= 5), { arrows: t.counts.arrows, hits: t.counts.arrowHits, archer: t.foes.find((f) => f.kind === 'archer') });
  check('the blows of the band land on him (prana down) and are written down', t.log.some((l) => l.startsWith('blow ')) || (await S()).hp < 100, t.log.filter((l) => l.startsWith('blow ')).slice(-4));
  await shot('band', 'a band: the leader\'s flag, the sign over the next striker, the archer at range');
  // strike by real input: lock, strike until a blow lands (hit-stop)
  const stops0 = (await T()).counts.stops || 0; await E(() => { window.__preview.hero._h.melee.log.length = 0; });
  if (!touch) await page.keyboard.press('KeyQ');
  let landed = false;
  for (let k = 0; k < 12 && !landed; k++) {
    await E(() => { const h = window.__preview.hero._h; const g = h.game; g.sys.heroHp = 100; h.melee.flinch = 0; for (const n of g.sys.foes()) if (n.tac) { n.tac.cd = 3; if (n.tac.token) { n.tac.token = false; n.tac.state = 'circle'; } } const f = g.sys.foes().filter((n) => n.tac && n.tac.kind !== 'archer').sort((a, b) => a.tac.d - b.tac.d)[0]; if (f && f.tac.d > 1.8) { const p = g.sceneOf(f.pos); const to = h.state.pos.clone().sub(p).setY(0).normalize(); h.state.pos.copy(p.clone().addScaledVector(to, 1.4)); h.state.yaw = h.state.camYaw = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z); } if (f) h.melee.lock = h.actorFor('mission', f); });
    await frames(1);
    if (touch) { const b = await E(() => { const e = document.querySelector('#hero-ui .hc-btn[data-hc="attack"].on'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); if (b) await page.touchscreen.tap(b.x, b.y); }
    else { await page.mouse.move(640, 360); await page.mouse.down(); await page.mouse.up(); }
    for (let f = 0; f < 20 && !landed; f++) { await frames(1); landed = (await S()).melee.some((m) => m.startsWith('hit ') || m === 'foe_blocked' || m === 'foe_dodged' || m === 'foe_parried'); }
  }
  const after = await T(); const ms = (await S()).melee;
  check(touch ? 'phone: a tap of Strike lands on a foe (or he guards it)' : 'a click strikes a foe (or he guards it)', landed, ms.slice(-6));
  check('a blow that lands holds the world a moment (hit-stop)', (after.counts.stops || 0) > stops0 || !ms.some((m) => m.startsWith('hit ')), { stops: [stops0, after.counts.stops], log: ms.slice(-6) });

  // ---------------------------------------------------------------- 3. parry, heavy blocked, arrow on the shield, foe guard, retreat
  step('parry, guard, retreat');
  const P = await E(() => {
    const h = window.__preview.hero._h, g = h.game, tc = h.tactics; const r = {}; g.sys.heroHp = 100;      // (he may have fallen to the band)
    const foe = g.sys.foes().find((n) => n.tac && n.tac.kind === 'soldier' && !n.tac.leader) || g.sys.foes().find((n) => n.tac && n.tac.kind !== 'archer');
    const p = g.sceneOf(foe.pos); h.state.yaw = h.state.camYaw = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z); h.moves.bala = 100;
    // parry: the guard raised just before the blow
    h.melee.setBlock(false); h.melee.setBlock(true); h.melee.blockT0 = performance.now() / 1000;
    const hp0 = g.sys.heroHp; tc.hitHero(foe, 8, 'light');
    r.parry = { took: hp0 - g.sys.heroHp, state: foe.tac.state, open: foe.tac.openUntil > tc.clock(), flash: tc.flashEl.classList.contains('on'), log: h.melee.log.slice(-2) };
    // a heavy blow on a held guard (not a parry): a part of it and much breath
    h.melee.blockT0 = performance.now() / 1000 - 1; const b0 = h.moves.bala, hp1 = g.sys.heroHp; tc.hitHero(foe, 18, 'heavy');
    r.heavy = { took: Math.round((hp1 - g.sys.heroHp) * 10) / 10, bala: Math.round(b0 - h.moves.bala), log: h.melee.log.slice(-2) };
    // an arrow on the shield
    h.weapons.shieldOn = true; const hp2 = g.sys.heroHp; tc.hitHero(foe, 9, 'arrow'); r.arrow = { took: hp2 - g.sys.heroHp }; h.weapons.shieldOn = false; h.melee.setBlock(false);
    // a soldier's guard: a light cut blocked, a heavy one breaks it
    const a = h.actorFor('mission', foe); const w = h.weapons.def.id === 'fists' ? { dmg: [12, 24], lethal: false } : h.weapons.def;
    foe.tac.state = 'guard'; foe.tac.t = 1; foe.yaw = Math.atan2(h.state.pos.x - p.x, h.state.pos.z - p.z);
    const fh0 = foe.hp; h.melee.hitMission(a, w.dmg[0], { kind: 'light', weapon: 'sword', move: 'cut' }, w); r.guard = { lost: fh0 - foe.hp, log: h.melee.log.slice(-1)[0] };
    foe.tac.state = 'guard'; foe.tac.t = 1; const fh1 = foe.hp; h.melee.hitMission(a, w.dmg[1], { kind: 'heavy', weapon: 'sword', move: 'chop' }, w); r.guardBreak = { lost: Math.round(fh1 - foe.hp), log: h.melee.log.slice(-4), state: foe.tac.state };
    // wounded: he falls back
    const b = g.sys.foes().find((n) => n.tac && n.tac.kind === 'bandit');
    if (b) { b.tac.state = 'circle'; b.tac.retreated = false; b.tac.poise = b.tac.K.poise; b.hp = Math.round(b.maxHp * 0.4); h.melee.hitMission(h.actorFor('mission', b), 6, { kind: 'light', weapon: 'sword', move: 'cut' }, w); r.retreat = { state: b.tac.state, say: b.tac.say && b.tac.say.text }; }
    return r;
  });
  check('parry: the guard raised just before the blow takes nothing, a gold flash, the foe reels open', P.parry.took === 0 && P.parry.state === 'stagger' && P.parry.open && P.parry.flash, P.parry);
  check('a heavy blow on a held guard: a part of it gets through and costs much breath (roll instead)', P.heavy.took > 0 && P.heavy.took < 18 && P.heavy.bala >= 15 && P.heavy.log.includes('guard_shaken'), P.heavy);
  check('an arrow on the raised shield does nothing', P.arrow.took === 0, P.arrow);
  check('a soldier on guard blocks a light cut; a heavy blow breaks his guard', P.guard.lost === 0 && P.guard.log === 'foe_blocked' && P.guardBreak.lost > 0 && P.guardBreak.log.includes('guard_break'), { guard: P.guard, br: P.guardBreak });
  check('a wounded bandit falls back for a while ("Fall back!")', !P.retreat || (P.retreat.state === 'retreat' && !!P.retreat.say), P.retreat);
  await frames(2);
  await shot('parry', 'after a parry: the foe open (the gold star)');

  // ---------------------------------------------------------------- 4. the leader falls: the rest waver or run (a man who runs counts as beaten)
  step('the leader falls');
  const L = await E(() => {
    const h = window.__preview.hero._h, g = h.game, tc = h.tactics; const leader = g.sys.foes().find((n) => n.tac && n.tac.leader);
    if (!leader) return null; const w = h.weapons.def.dmg ? h.weapons.def : { dmg: [25, 42], lethal: true };
    let k = 0; while (!leader.down && k++ < 30) { leader.tac.state = 'circle'; leader.tac.openUntil = 0; h.melee.hitMission(h.actorFor('mission', leader), w.dmg[1], { kind: 'heavy', weapon: 'sword', move: 'chop' }, w); }
    return { down: leader.down, toast: h.lastToast, others: g.sys.foes().filter((n) => n.tac).map((n) => n.tac.state) };
  });
  check('the leader falls: "Their leader fell. They lose heart."', L && L.down && /leader fell/i.test(L.toast || ''), L);
  t = await untilT('the rest waver or run', (x) => x.counts.wavered + x.foes.filter((f) => f.state === 'flee' || f.fled).length >= 1, 20000);
  check('the rest waver or run when their leader falls', t.counts.wavered + t.foes.filter((f) => f.state === 'flee' || f.fled).length >= 1, t.foes.map((f) => [f.kind, f.state, f.fled]));
  // one who runs far enough is beaten (NpcDown fled)
  const fledDown = await E(() => {
    const g = window.__preview.game._game, tc = window.__preview.hero._h.tactics; let seen = 0; g.sys.heroHp = 100; const off = g.bus.on('NpcDown', (e) => { if (e.fled) seen++; });
    const f = [...g.npcs.values()].find((n) => n.tac && !n.down && n.tac.kind !== 'champion');
    if (f) { f.tac.state = 'flee'; f.tac.t = 0; g.sys.npcTask(f, g.heroF0(), 0.05); }
    if (typeof off === 'function') off();
    return { seen, down: f ? !!f.down : null, fled: f ? !!f.fled : null };
  });
  check('a man who runs away counts as beaten (NpcDown, fled)', fledDown.seen >= 1 && fledDown.down && fledDown.fled, fledDown);
  await clear();

  // ---------------------------------------------------------------- 5. stealth and the call for help; a rider's charge
  step('sneak, call, rider');
  await home();
  const C = await E(async () => {
    const h = window.__preview.hero._h, g = h.game, tc = h.tactics;
    h.moves.crouch = true;
    const near = tc.testSpawn('bandit', 14, 0, 'test_camp'), far = tc.testSpawn('bandit', 24, 0.15, 'test_camp');
    const N = g.npcs.get(near), F = g.npcs.get(far);
    // (a man fights once his body is there: systems.npcTask; wait for both, up to 60 s)
    for (let k = 0; k < 1200 && !(N.loaded && F.loaded); k++) await new Promise((r) => setTimeout(r, 50));
    for (let i = 0; i < 10; i++) g.step(0.1);
    const unseen = !(N.tac && N.tac.engaged) && !(F.tac && F.tac.engaged);
    // he creeps closer: seen at 9 m (Normal), the man shouts, the other comes
    const p = g.sceneOf(N.pos); const to = h.state.pos.clone().sub(p).setY(0).normalize(); h.state.pos.copy(p.clone().addScaledVector(to, 6));
    for (let i = 0; i < 25; i++) g.step(0.1);
    h.moves.crouch = false;
    return { unseen, near: N.tac.engaged, called: tc.counts.calls, farAlerted: F.tac.alerted, farEngaged: F.tac.engaged };
  });
  check('sneaking, the camp does not see him at 14 m; at 6 m one sees him, shouts, and the other comes', C.unseen && C.near && C.farAlerted && C.farEngaged, C);
  await clear();
  if (!touch) {
    const Rr = await E(async () => {
      const h = window.__preview.hero._h, g = h.game, tc = h.tactics;
      const id = tc.testSpawn('rider', 18, 0, 'test_riders'); const n = g.npcs.get(id);
      for (let k = 0; k < 1500 && !(n.tac && n.tac.mounted); k++) { g.step(0.02); await new Promise((r) => setTimeout(r, 20)); }
      const mounted = !!(n.tac && n.tac.mounted);
      let charged = false, turned = false; const hp0 = g.sys.heroHp;
      for (let k = 0; k < 400 && !turned; k++) { g.step(0.05); if (n.tac.state === 'charge') charged = true; if (charged && n.tac.state === 'turn') turned = true; }
      return { mounted, charged, turned, took: hp0 - g.sys.heroHp, horse: !!n.obj.getObjectByProperty('type', 'SkinnedMesh') || !!n.tac.horse };
    });
    check('a rider comes on a horse, charges through and turns wide (open while he turns)', Rr.mounted && Rr.charged && Rr.turned, Rr);
    await clear();
  }

  await partBystanders();
  await partSneak();

  // ---------------------------------------------------------------- 6. the setting by the Settings screen (English and Hindi)
  step('settings');
  const pb = await E(() => { const b = document.querySelector('.ui-pausebtn'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  if (pb && touch) await page.touchscreen.tap(pb.x, pb.y); else await page.keyboard.press('Escape');
  await sleep(500);
  await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 30000 * SLOW });
  if (touch) await page.tap('[data-ui="settings"]'); else await page.click('[data-ui="settings"]');
  await page.waitForSelector('[data-ui="set_difficulty"]', { timeout: 30000 * SLOW });
  await page.locator('[data-ui="set_difficulty"]').scrollIntoViewIfNeeded(); await sleep(300);
  const rowOf = () => E(() => { const r = document.querySelector('[data-ui="set_difficulty"]'); const b = r.getBoundingClientRect(); return { label: r.querySelector('.set-label').textContent, value: r.querySelector('b').textContent, right: Math.round(b.right), w: innerWidth }; });
  let row = await rowOf();
  check('Settings: Difficulty: Normal', row.label === 'Difficulty' && row.value === 'Normal' && row.right <= row.w, row);
  const arrow = page.locator('[data-ui="set_difficulty"] .arr[data-d="1"]'); if (touch) await arrow.tap(); else await arrow.click(); await sleep(300);
  row = await rowOf();
  const note = await E(() => document.querySelector('.set-note').textContent);
  const hardNow = await E(() => ({ body: document.body.dataset.difficulty, diff: (window.__preview.hero._h.tactics.tick(0), window.__preview.hero._h.tactics.diff) }));
  check('Settings: the arrow turns it to Hard, and the foes fight on Hard', row.value === 'Hard' && hardNow.body === 'maharathi' && hardNow.diff === 'hard', { row, hardNow });
  check('Settings: the note is short and says what it does', note.split(/\s+/).length <= 12 && /foes/i.test(note), note);
  await shot('settings', 'Settings > Difficulty');
  await E(() => window.__preview.ui.profiles.setSetting('language', 'hi')); await sleep(400);
  await page.locator('[data-ui="set_difficulty"]').scrollIntoViewIfNeeded(); await sleep(300);
  row = await rowOf();
  check('Settings in Hindi: कठिनाई: कठिन', row.label === 'कठिनाई' && row.value === 'कठिन', row);
  await E(() => window.__preview.ui.profiles.setSetting('language', 'en')); await sleep(300);
  await E(() => window.__preview.ui.profiles.setSetting('difficulty', 'yoddha')); await sleep(200);
  await page.keyboard.press('Escape'); await sleep(300); await page.keyboard.press('Escape'); await sleep(300);
  if ((await E(() => window.__preview.ui.mode())) !== 'play') await E(() => window.__preview.ui.skipToPlay());
  await frames(3);

  // ---------------------------------------------------------------- 7. the phone: the sword goes back after the fight; Hard is harder
  {
    step('draw and sheathe by itself');
    await home();
    await E(() => { const w = window.__preview.hero._h.weapons; if (w.drawn) w.holster(); }); await frames(2);
    const id = await spawn('bandit', 7, 0, 'test_one');
    const s1 = await (async () => { const end = Date.now() + 30000 * SLOW; let s; do { await frames(1); s = await S(); } while (!s.drawn && Date.now() < end); return s; })();
    check(`${touch ? 'phone' : 'keyboard'}: a bandit within 12 m: the sword is drawn by itself (a mission fight never starts with bare fists)`, s1.drawn && s1.weapon === 'sword', { drawn: s1.drawn, weapon: s1.weapon });
    await shot('auto_draw', touch ? 'phone: the sword drawn by itself, the fight buttons (Strike, Block, Kick, Roll)' : 'the sword drawn by itself');
    await E((x) => { const g = window.__preview.game._game; const n = g.npcs.get(x); g.sys.damage(n, 999, true, false); n.tac.state = 'gone'; }, id);
    // (4 s of game time with nobody near; a slow runner draws a frame in seconds: up to 3 minutes, more on CI)
    const s2 = await (async () => { const end = Date.now() + 180000 * SLOW; let s; do { await frames(2); s = await S(); } while (s.drawn && !(await T()).log.includes('auto_sheathe') && Date.now() < end); return s; })();
    const tl = (await T()).log.filter((l) => /auto_/.test(l));
    check(`${touch ? 'phone' : 'keyboard'}: the fight over, the sword goes back by itself`, !s2.drawn || tl.includes('auto_sheathe'), { drawn: s2.drawn, log: tl, calm: await E(() => window.__preview.hero._h.tactics.calmT) });
    await clear();
  }

  await partWalls();
  await partTempo();
  await partFar();
  await partDown();

  R.time = Math.round((Date.now() - t0) / 1000);
  check('no page errors', R.errors.length === 0, R.errors.slice(0, 3));
  await ctx.close();
}

try {
  const only = process.env.COMBAT_ONLY;
  const runs = [];
  if (process.env.COMBAT_PART === 'balance') runs.push(async () => { const R = { checks: [], errors: [], console: [], shots: [] }; report.runs.balance = R;
    const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [balance] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
    await balance(R, check); check('no page errors', R.errors.length === 0, R.errors.slice(0, 3)); });
  else {
  if (!only || only === 'desktop') runs.push(() => run('desktop', { viewport: { width: 1280, height: 720 } }));
  if (!only || only === 'phone') runs.push(() => run('phone', { ...playwright.devices['Pixel 7 landscape'] }));
  }
  for (const r of runs) { try { await r(); } catch (e) { failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e); } }
} catch (e) { failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e); }
report.passed = !failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
console.log(failed ? 'COMBAT: FAILED' : 'COMBAT: ALL PASSED');
process.exit(failed ? 1 : 0);
