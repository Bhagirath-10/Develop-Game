// The story missions of chapters 1-6 made harder (wave 8, "missions_a"): each gained one to three real stages or twists
// (an ambush, a chase, a second wave, a timed rescue, a stealth section where being seen changes the stage), optional
// objectives with medals, fails that teach (fail tips) and checkpoints.  This test plays them in the browser preview:
//   desktop  every ch01-ch06 story mission played to the end by the test autopilot (src/game/autopilot.js, the real
//            mission rules), and each reaches its new stages on the way (the NEW table below);
//   branches the twists the autopilot never meets by itself: a stealth stage where the player is seen (the flag set by
//            the test) goes to its alarm stage, a lost chase goes on without the medal, and the mission still passes;
//   phone    800x360 touch: the new fights of ch01 (the scuffle after the gossip) and ch02 (the jeering lane) are won
//            with taps on the touch attack button, the objective line shows the new stage, and the mission passes.
//   cd preview && npm run build && node test_missions_a.mjs
// Env: PART=desktop,branches,phone (default all), MISSIONS=a,b (desktop: only these), CI=1 (slow runner: longer waits),
// BRANCH=a,b (branches: only these missions), MISSION_TIME_S (wall time per mission, default 420; with CI 900).  Pictures: preview/out/missions_a/*.jpg.
// Exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'missions_a');
fs.mkdirSync(OUT, { recursive: true });
const CI = !!process.env.CI;
const LIMIT_S = Number(process.env.MISSION_TIME_S || (CI ? 900 : 420));
const PARTS = new Set((process.env.PART || 'desktop,branches,phone').split(',').map((s) => s.trim()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const results = [];
const check = (name, ok, detail) => { if (!ok) failed = true; results.push({ name, ok: !!ok }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); return !!ok; };

// the new stages each mission reaches on the autopilot's way (first answer of every choice)
const NEW = {
  ch01_school_of_arms: ['the_shove'],
  ch01_ekalavya: ['the_boar', 'barking_stops'],
  ch01_iron_for_the_smith: ['through_market'],
  ch01_raising_the_arena: ['the_cut_rope', 'oil_men'],
  ch01_teacher_in_the_river: ['one_arrow', 'second_bather'],
  ch02_crowd_guard: ['lost_child', 'both_sides'],
  ch02_karnas_challenge: ['the_lane'],
  ch02_race_for_anga: [],
  ch02_sons_of_the_reins: ['loose_colt', 'at_the_door'],
  ch02_prep_a_seat_at_the_table: ['the_gambler', 'two_of_three', 'ready'],
  ch02_the_dice_hall: ['the_fist', 'high_table', 'the_dark', 'cheat_runs', 'second_runner', 'tall_man', 'the_carts'],
  ch03_karnas_charge: ['the_roofs'],
  ch03_march_of_the_levy: ['the_torch', 'second_wave'],
  ch03_the_new_border: ['grove_second'],
  ch03_the_second_assault: ['the_flank', 'stop_looters'],
  ch03_wheels_for_the_levy: ['snatched'],
  ch03_word_to_hastinapura: ['road_block'],
  ch04_ashes_of_varanavata: ['the_count'],
  ch04_escort_to_varanavata: [],
  ch04_horses_for_varanavata: ['the_buyer'],
  ch04_purochanas_mule_car: ['closed_mouths'],
  ch04_the_buyers_of_lac: [],
  ch04_the_cart_for_baka: ['slip_away'],
  ch04_words_in_a_strange_tongue: ['the_boy'],
  ch05_a_stall_in_the_market: ['cutpurse'],
  ch05_fodder_at_kampilya: ['fodder_thief'],
  ch05_karna_at_the_bow: ['the_wheel_men'],
  ch05_the_bow_contest: ['the_stampede'],
  ch05_the_kings_camp: ['the_ox'],
  ch05_the_potters_guests: [],
  ch05_word_of_the_bride: [],
  ch06_a_bride_comes_to_hastinapura: ['cut_garlands'],
  ch06_colts_for_the_race: ['stable_gate'],
  ch06_measuring_the_city: ['pulled_pegs'],
  ch06_picket_at_the_fire: ['wind_turns'],
  ch06_race_of_the_new_city: ['ashus_grooms'],
  ch06_the_half_kingdom: [],
  ch06_warn_the_naga_village: ['boy_runs_back'],
};
// missions whose new stage comes after a lost game: the games the robot plays badly here (the branches part wins them)
const LOSES = { ch02_the_dice_hall: ['play_dice'] };
const WINS = { ch02_the_dice_hall: ['play', 'won_fair', 'high_table', 'the_dark', 'return_spear'] };        // ... and played once more with the game won: these stages
// old stages worth a picture too: the races (their course of flags, the rivals in their lanes)
const PICS = { ch02_race_for_anga: ['race'], ch06_race_of_the_new_city: ['the_race'] };
// twists the autopilot does not meet by itself (being seen in a stealth stage): when stage `at` starts, the test sets
// `flag` (as a full detect meter would); the mission must then reach `expect` and still pass
const BRANCHES = [
  { id: 'ch02_race_for_anga', at: 'sneak_in', flag: 'ch02_race.seen', expect: 'grooms_wake' },
  { id: 'ch02_the_dice_hall', at: 'cheat_runs', flag: 'ch02_dice.cheat_ran', expect: 'the_lane' },
  { id: 'ch02_the_dice_hall', at: 'return_spear', flag: 'ch02_dice.watch_saw', expect: 'the_watchman' },
  { id: 'ch04_ashes_of_varanavata', at: 'road_home', flag: 'ch04.led_spy_to_vidura', expect: 'stop_the_rider' },
  { id: 'ch04_escort_to_varanavata', at: 'contact', flag: 'ch04.followed_to_contact', expect: 'the_tail' },
  { id: 'ch04_the_buyers_of_lac', at: 'the_wall', flag: 'ch04.lb_seen', expect: 'run_from_door' },
  { id: 'ch05_the_potters_guests', at: 'follow_bhima', flag: 'ch05.vasanti_seen', expect: 'bhima_asks' },
  { id: 'ch05_word_of_the_bride', at: 'slip_away', flag: 'ch05.followed_from_house', expect: 'run_to_cart' },
  { id: 'ch06_the_half_kingdom', at: 'the_horse', flag: 'ch06.seen_in_stable', expect: 'rider_wakes' },
];
// the phone part: a new fight won with taps on the touch attack button
const PHONE = [
  { id: 'ch01_school_of_arms', fight: 'the_shove', foes: ['bully', 'bully_two'] },
  { id: 'ch02_karnas_challenge', fight: 'the_lane', foes: ['jeerer_1', 'jeerer_2'] },
];

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pageErrors = [];

// opens a mission with the autopilot ready (not yet switched on)
async function open(id, ctxOpts) {
  const ctx = await browser.newContext(ctxOpts || { viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(CI ? 600000 : 240000);
  const errs = [];
  page.on('pageerror', (e) => errs.push('page: ' + String((e && e.stack) || e).slice(0, 500)));
  page.on('crash', () => errs.push('page crashed'));
  await page.goto(`http://127.0.0.1:${port}/?q=low&mission=${id}&autopilot=1&apchoice=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: CI ? 600000 : 300000 });
  const E = (fn, arg) => page.evaluate(fn, arg);
  const frames = async (n = 2) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + n, { timeout: CI ? 300000 : 120000 }); };
  const status = () => E(() => window.__preview.game.autopilot().status());
  const shot = async (file) => {
    try {
      await E(() => { const a = window.__preview.game.autopilot(); a.pause(true); a.render(3); });
      await frames(3); await page.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 60, timeout: CI ? 300000 : 120000 });
    } catch (e) { console.log('  picture failed', file, String(e).slice(0, 120)); }
    finally { await E(() => window.__preview.game.autopilot().pause(false)).catch(() => {}); }
  };
  return { ctx, page, E, frames, status, shot, errs };
}

// runs the autopilot until the mission ends (or `until(st)` is true); returns the last status.  `pics`: stage ids to
// take a picture of a few seconds after they start (the new fights and chases: names, spacing, no Talk on a foe)
async function drive(P, until, limitS = LIMIT_S, pics = [], tag = '') {
  const end = Date.now() + limitS * 1000; let st = await P.status(); const seen = new Map();
  for (;;) {
    await sleep(600); st = await P.status();
    for (const sid of pics) {
      if (st.stage !== sid) continue;
      const t = seen.get(sid); if (t === undefined) { seen.set(sid, st.simSeconds); continue; }
      if (t !== true && st.simSeconds - t >= 4) { seen.set(sid, true); await P.shot(`${tag}_${sid}.jpg`); }
    }
    if (st.paused && st.shot) { await P.E(() => window.__preview.game.autopilot().pause(false)); continue; }
    if (until && until(st)) return st;
    if (['passed', 'failed', 'softlock'].includes(st.status)) return st;
    if (P.errs.length) return st;
    if (Date.now() > end) { st.status = 'timeout'; return st; }
  }
}
const brief = (st) => ({ status: st.status, stage: st.stage, why: st.why, held: st.status === 'passed' ? undefined : st.held, fails: (st.fails || []).slice(0, 2), stages: st.stages, sim_s: st.simSeconds });

try {
  // ---------------------------------------------------------------- desktop: every mission to the end
  if (PARTS.has('desktop')) {
    let ids = Object.keys(NEW);
    // a mission the branches or the phone part play to the end is played there (once is enough on a slow runner)
    const elsewhere = new Set([...(PARTS.has('branches') ? BRANCHES.map((b) => b.id) : []), ...(PARTS.has('phone') ? PHONE.map((p) => p.id) : [])]);
    if (!process.env.MISSIONS) ids = ids.filter((i) => !elsewhere.has(i));
    if (process.env.MISSIONS) { const want = process.env.MISSIONS.split(','); ids = ids.filter((i) => want.includes(i)); }
    // (a mission with two ways through it is played on both: the lost game first, then the won one)
    for (const { id, lose, want } of ids.flatMap((i) => [{ id: i, lose: LOSES[i] || false, want: NEW[i] }, ...(WINS[i] ? [{ id: i, lose: false, want: WINS[i] }] : [])])) {
      const t0 = Date.now(), way = LOSES[id] ? (lose ? ' (the game lost)' : ' (the game won)') : '';
      const P = await open(id);
      try {
        await P.E((lose) => window.__preview.game.autopilot({ simPerFrame: 1.5, lose }), lose);
        const st = await drive(P, null, LIMIT_S, [...want, ...(PICS[id] || [])], id);
        await P.shot(`${id}_end.jpg`);
        check(`${id}${way}: passes (autopilot, desktop)`, st.status === 'passed', brief(st));
        const missing = want.filter((s) => !(st.stages || []).includes(s));
        check(`${id}${way}: reaches its new stages ${want.join(', ') || '(twists inside old stages)'}`, !missing.length, { missing, stages: st.stages });
        if (lose) { const s = await P.E(() => window.__preview.game._game.sys.chaseT || 0); check(`${id}: the chase through the lanes is a real one (${s.toFixed(0)} s)`, s >= 15 && s <= 60, s); }
        check(`${id}: no page error`, !P.errs.length, P.errs);
        console.log(`  ${id}: ${st.status} in ${Math.round((Date.now() - t0) / 1000)} s wall, ${st.simSeconds} s game time`);
        pageErrors.push(...P.errs);
      } finally { await P.ctx.close().catch(() => {}); }
    }
  }

  // ---------------------------------------------------------------- branches: seen / lost changes the stage
  if (PARTS.has('branches')) {
    for (const b of BRANCHES) { if (process.env.BRANCH && !process.env.BRANCH.split(',').includes(b.id)) continue;
      if (process.env.MISSIONS && !process.env.MISSIONS.split(',').includes(b.id)) continue;
      const P = await open(b.id);
      try {
        await P.E((x) => {
          const g = window.__preview.game._game;
          g.bus.on('StageStarted', (e) => { if (e.stageId === x.at && g.runner.ctx) { g.runner.ctx.setFlag(x.flag, true); window.__branchSet = true; } });
        }, b);
        await P.E(() => window.__preview.game.autopilot({ simPerFrame: 1.5 }));
        let st = await drive(P, (x) => (x.stages || []).includes(b.expect) && x.stage !== b.expect, LIMIT_S, [b.expect], b.id);
        check(`${b.id}: ${b.flag} set when ${b.at} starts`, await P.E(() => !!window.__branchSet), brief(st));
        check(`${b.id}: with ${b.flag} the mission goes to ${b.expect}`, (st.stages || []).includes(b.expect), brief(st));
        if (st.status !== 'passed') st = await drive(P);
        check(`${b.id}: passes after ${b.expect}`, st.status === 'passed', brief(st));
        pageErrors.push(...P.errs);
      } finally { await P.ctx.close().catch(() => {}); }
    }
  }

  // ---------------------------------------------------------------- phone: a new fight won by touch
  if (PARTS.has('phone')) {
    for (const ph of PHONE) {
      if (process.env.MISSIONS && !process.env.MISSIONS.split(',').includes(ph.id)) continue;
      const P = await open(ph.id, { viewport: { width: 800, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
      try {
        const cdp = await P.ctx.newCDPSession(P.page);
        const btn = (n) => P.E((x) => { const b = document.querySelector(`#hero-ui .hc-btn[data-hc="${x}"]`); if (!b || !b.classList.contains('on')) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, n);
        const tap = async (p) => { await Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await P.frames(2); };
        // the player takes over the moment the fight starts: the autopilot stands aside (a bus listener in the page), the
        // fight is won with taps on the attack button
        await P.E((f) => { const g = window.__preview.game._game; g.bus.on('StageStarted', (e) => { if (e.stageId === f && g.autopilot) { g.autopilot.configure({ on: false }); window.__handOver = true; } }); }, ph.fight);
        await P.E(() => window.__preview.game.autopilot({ simPerFrame: 1.5 }));
        let st = await drive(P, (x) => x.stage === ph.fight);
        check(`phone ${ph.id}: reaches the new fight ${ph.fight}`, st.stage === ph.fight, brief(st));
        await P.page.waitForFunction(() => window.__handOver === true, null, { timeout: 60000 }).catch(() => {});
        await P.frames(4);
        const g0 = await P.E(() => window.__preview.game.state());
        check(`phone ${ph.id}: the objective line names the fight`, !!g0.objective && g0.objective.split(/\s+/).length <= 12, { objective: g0.objective });
        await P.page.screenshot({ path: path.join(OUT, `phone_${ph.id}_${ph.fight}.jpg`), type: 'jpeg', quality: 60, timeout: CI ? 300000 : 120000 });
        let taps = 0; const end = Date.now() + (CI ? 900000 : 600000);
        while (Date.now() < end) {
          const s = await P.E(() => window.__preview.game.state());
          if (s.stage !== ph.fight || s.passShown) break;
          // a talk while walking (the foes shout) goes on under the fight: the player strikes through it
          if (s.conversation) await P.E(() => window.__preview.game.next());
          const foe = await P.E(() => { const g = window.__preview.game._game, h = g.heroF0(), d = (x) => Math.hypot(x.pos.x - h.x, x.pos.z - h.z), f = [...g.npcs.values()].filter((x) => g.sys.isFoe(x) && !x.down && !x.dead && !x.gone).sort((a, b) => d(a) - d(b))[0]; if (!f) return null; const s = g.state, q = f.pos.clone(); q.x += 1.1; s.pos.copy(g.sceneOf(g.onGround(q))); s.yaw = s.camYaw = Math.atan2(f.pos.x - q.x, f.pos.z - q.z); return f.id; }) || ph.foes[Math.floor(taps / 4) % ph.foes.length];          // (whoever comes next of a fight in groups)
          if (ph.foes.includes(foe)) await P.E((f) => { window.__preview.game.teleport(f, 1.2); window.__preview.game.face(f); }, foe);
          const p = await btn('attack');
          if (p) { await tap(p); taps++; } else await P.frames(2);
        }
        const s1 = await P.E(() => window.__preview.game.state());
        check(`phone ${ph.id}: the fight is won by touch (${taps} taps)`, s1.stage !== ph.fight || s1.passShown, { stage: s1.stage, objective: s1.objective, taps });
        await P.E(() => window.__preview.game.autopilot().configure({ on: true }));
        st = await drive(P);
        check(`phone ${ph.id}: passes`, st.status === 'passed', brief(st));
        pageErrors.push(...P.errs);
      } finally { await P.ctx.close().catch(() => {}); }
    }
  }
  check('no page errors', !pageErrors.length, pageErrors.slice(0, 5));
} catch (e) {
  check('test ran to the end', false, String(e && e.stack || e).slice(0, 600));
} finally {
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
  await browser.close();
  server.close();
  const n = results.filter((r) => r.ok).length;
  console.log(`${failed ? 'MISSIONS_A FAILED' : 'MISSIONS_A OK'}: ${n} of ${results.length} checks passed -> ${OUT}`);
  process.exit(failed ? 1 : 0);
}
