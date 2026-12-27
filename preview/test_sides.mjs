// Automatic check of the side work's twists (wave 8): the five side activities (src/game/activities.js with
// src/game/activities_twists.js) and the twist stages added to the 36 side missions (game/missions/side_*.json).
//   node preview/test_sides.mjs            (after: npm run build)
// Desktop (1280 x 720):
//   - courier: halfway, two road robbers step out and fight; beaten, the letter delivered: a metal and its bonus paid
//   - wrestling: losing, the wrestler throws sand (the screen dims, he gets his second wind), and is beaten all the same
//   - archery: after the second arrow a gust comes across the range (the arrows drift, the status shows the wind)
//   - horse race: side by side, the suta rams the hero's horse (it loses speed), the race goes on
//   - bounty: Vrika's hideout has two guards who come first; he stands by his fire, then runs when beaten down: caught
//     within reach he is taken alive (gold); left to run 25 m more, he gets away (the job fails)
//   - side missions: each twist stage tried by itself (entered through the runner): its people do what it says (fight,
//     flee, stand guard), its words are on the HUD, and finishing it (the foes down, the runner caught, the guests
//     led out) moves the mission on; the twist's fail ends it with its own reason
// Phone (Pixel 7 landscape, touch): the courier's robbers are beaten by taps on the attack button; the result card
// with its metal fits the screen.
// Env: SIDES_ONLY=desktop|phone, or activities|missions (one half of the desktop part).  Pictures in preview/out/sides/; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'sides');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOW = process.env.CI ? 3 : 1;
const ONLY = process.env.SIDES_ONLY || '';
let failed = false, passes = 0;
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function open(name, opts) {
  const check = (what, ok, detail) => { if (ok) passes++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000 * SLOW);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/?q=low&title=0&events=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW });
  const E = (fn, a) => page.evaluate(fn, a);
  const le = await E(() => window.__preview.errors.slice());
  check('page loaded with the side activities', le.length === 0 && !!(await E(() => window.__preview.game && window.__preview.game.jobs())), le);
  await E(() => window.__preview.ui.skipToPlay());
  await page.waitForFunction(() => !window.__preview.streaming, null, { timeout: 600000 * SLOW, polling: 1000 });
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 * SLOW }); };
  await frames(4);
  await E(() => { const g = window.__preview.game._game; g.money = 30; window.__preview.game.campaign().events(false); });
  const shot = async (file, note) => { await frames(2); await sleep(300); await page.screenshot({ path: path.join(OUT, `${name}_${file}.png`), timeout: 300000 }); step(`picture ${name}_${file}: ${note}`); };
  const J = () => E(() => { const j = window.__preview.game.jobs(); return { ...j.state(), tw: j.twist() }; });
  const jobs = (fn, ...a) => E(([f, args]) => window.__preview.game.jobs()[f](...args), [fn, a]);
  const until = async (what, fn, ms = 90000) => {
    const end = Date.now() + ms * SLOW;
    for (;;) { let s = null, ok = false; try { s = await J(); ok = !!fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, s); return s || {}; } await frames(1); }
  };
  const start = (kind, wager = 0) => E(([k, w]) => window.__preview.game._game.jobs.start(k, w), [kind, wager]);
  return { name, ctx, page, E, check, frames, shot, J, jobs, until, start, errors };
}

// ------------------------------------------------------------------ desktop: the activities
async function activities(P) {
  const { E, page, check, frames, shot, J, jobs, until, start } = P;
  // ---- courier: the ambush on the way
  step('courier: the ambush');
  await jobs('goTo', 'courier'); await frames(3);
  check('courier starts', await start('courier'));
  let s = await J();
  check('the robbers wait on the way (a point 40-55 % of it), not at the start', s.tw?.run && s.tw?.run.at >= 0.4 && s.tw?.run.at <= 0.55 && !s.tw?.run.sprung, s.tw?.run);
  await jobs('toAmbush');
  s = await until('halfway, two robbers step out and fight', (x) => x.tw.run && x.tw.run.sprung && x.tw.run.foes.length === 2 && x.tw.run.foes.every((f) => f.task === 'fight_player'));
  check('the status counts the robbers', /Robbers: 2/.test((s && s.status) || ''), s && s.status);
  await shot('1_courier_ambush', 'courier: two road robbers on the way');
  const m0 = await E(() => window.__preview.game._game.money);
  for (let i = 0; i < 6 && (await J()).tw.run.down < 2; i++) { await jobs('hitFoes', 25); await frames(2); }
  s = await until('both robbers down', (x) => x.tw.run && x.tw.run.down >= 2);
  await jobs('toTarget');
  s = await until('delivered after the ambush', (x) => !x.run && x.card && x.card.kind === 'courier');
  const m1 = await E(() => window.__preview.game._game.money);
  check('courier: a metal (robbers beaten: silver or gold) and its bonus paid', s.card?.won && ['silver', 'gold'].includes(s.card?.metal) && s.card?.bonus > 0 && Math.abs(m1 - m0 - s.card?.pay) < 0.011, { card: s.card, paid: m1 - m0 });
  check('the robbers are gone with the run', (await E(() => [...window.__preview.game._game.npcs.values()].filter((n) => n.npcId === 'npc_x_job_robber' && !n.gone).length)) === 0);
  await shot('2_courier_card', 'courier: the result card with the metal');

  // ---- wrestling: sand in the eyes
  step('wrestling: the foul');
  await jobs('goTo', 'malla');
  await until('the wrestler stands in the ring', (x) => x.people.includes('malla'), 90000);
  check('the bout starts', await start('malla'));
  let hp0 = null;
  for (let i = 0; i < 8; i++) { const h = await jobs('hitOpponent', 18); await frames(2); s = await J(); if (s.tw?.run && s.tw?.run.dusted) break; hp0 = h; }
  s = await until('losing, he throws sand: the screen dims', (x) => x.tw.run && x.tw.run.dusted);
  const dim = await E(() => document.querySelector('.g-dust')?.classList.contains('on'));
  const hpNow = await jobs('hitOpponent', 0);
  check('the sand: the screen dims, the hero reels, he gets his second wind', dim && hpNow > (hp0 ?? 0), { dim, before: hp0, after: hpNow });
  await shot('3_malla_sand', 'wrestling: sand in the eyes');
  // (his partner was no foe for the buttons: no Block, no Roll, and on a phone the hero never turned to him again after the sand)
  await page.waitForFunction(() => !document.querySelector('.g-dust')?.classList.contains('on'), null, { timeout: 60000 * SLOW }); await frames(6);
  const bout = await E(() => { const h = window.__preview.hero.state(); return { ctx: h.ctx, lock: h.lock, device: h.device }; });
  check('after the sand it is still a fight: Block and Roll are there, a phone faces the wrestler again', bout.ctx === 'melee' && (bout.device !== 'touch' || !!bout.lock), bout);
  for (let i = 0; i < 14 && (await J()).run; i++) { await jobs('hitOpponent', 30); await frames(2); }
  s = await until('the cheat is thrown all the same', (x) => !x.run && x.card && x.card.kind === 'malla');
  check('wrestling: won, with a metal', s.card?.won && !!s.card?.metal, s.card);
  check('the dust is gone after the bout', !(await E(() => document.querySelector('.g-dust')?.classList.contains('on'))));

  // ---- archery: the gust
  step('archery: the gust');
  await jobs('goTo', 'archery'); await frames(3);
  check('the archery round starts', await start('archery'));
  s = await J(); check('no wind for the first two arrows', s.tw?.run && s.tw?.run.wind === 0, s.tw?.run);
  await E(() => { const g = window.__preview.game._game; if (g.arch) g.arch.left = 3; });
  s = await until('after the second arrow a gust comes across the range', (x) => x.tw.run && x.tw.run.gust !== 0 && x.tw.run.wind > 1);
  check('the status shows the wind', /wind [←→]/.test((s && s.status) || ''), s && s.status);
  await shot('4_archery_gust', 'archery: a gust across the range');
  await jobs('back'); await jobs('back');
  s = await until('given up: the wind is still again', (x) => !x.run && x.tw.run === null);
  check('the wind is reset with the round', (await E(() => window.__preview.game._game.flight.wind.length())) === 0);

  // ---- horse race: the ram
  step('race: the ram');
  await E(() => window.__preview.hero._h.mount.spawnHorse());
  await P.page.waitForFunction(() => !!window.__preview.hero._h.mount.horse, null, { timeout: 120000 * SLOW });
  await E(() => { const h = window.__preview.hero._h; h.mount.horse.pos.copy(h.state.pos).add({ x: 1.6, y: 0, z: 0 }); h.mount.horse.state = 'waiting'; h.mount.mount(); });
  await frames(3);
  await jobs('goTo', 'race'); await frames(3);
  check('the race starts on horseback', await start('race'));
  s = await until('race: countdown, then go', (x) => x.run && x.run.kind === 'race' && x.run.stage === 'go' && x.horse, 120000);
  await E(() => { const h = window.__preview.hero._h; h.mount.gait = 3; if (h.mount.horse) h.mount.horse.speed = 9; });
  await jobs('rideBeside');
  s = await until('side by side, the suta rams the hero', (x) => x.tw.run && x.tw.run.rams >= 1);
  const sp = await E(() => { const h = window.__preview.hero._h; return { speed: h.mount.horse ? Math.round(h.mount.horse.speed * 10) / 10 : null, gait: h.mount.gait }; });
  check('the ram costs the hero speed (trot: gait down, the horse slowed)', sp.gait <= 2 && sp.speed !== null && sp.speed < 9, sp);
  await shot('5_race_ram', 'horse race: rammed by the suta');
  await jobs('rivalTo', 5000);
  s = await until('the race ends', (x) => !x.run && x.card && x.card.kind === 'race');
  check('a lost race has no metal', !s.card?.won && !s.card?.metal, s.card);
  await E(() => window.__preview.hero._h.mount.dismount(true));

  // ---- bounty: the hideout (the test's hero does not fight back: his prana is kept from running out)
  step('bounty: the hideout');
  await E(() => { const g = window.__preview.game._game; g.sys.hpFloor = 40; g.sys.heroHp = 100; });
  await jobs('cool', 'bounty');
  await jobs('goTo', 'bounty', 30);
  s = await until('the bounty starts at the camp', (x) => x.run && x.run.kind === 'bounty', 60000);
  check('two guards stand in the hideout, Vrika waits by his fire', s.tw?.run && s.tw?.run.foes.length === 2 && s.tw?.run.foes.every((f) => f.task === 'stand_guard') && /guards/i.test(s.objective || ''), { tw: s.tw?.run, obj: s.objective });
  await jobs('goTo', 'bounty', 3);
  s = await until('in the camp the guards come at the hero', (x) => x.tw.run && x.tw.run.woke && x.tw.run.foes.every((f) => f.task === 'fight_player'));
  await shot('6_bounty_guards', 'bounty: the hideout\'s guards');
  for (let i = 0; i < 6 && (await J()).tw.run.down < 2; i++) { await jobs('hitFoes', 25); await frames(2); }
  s = await until('the guards down, Vrika comes himself', (x) => x.tw.run && x.tw.run.down >= 2 && /Alive/.test(x.objective || ''));
  // (Vrika has 70: two blows of 20 and one of 10 leave him a fifth, and he runs at less than a third)
  for (const d of [20, 20, 10]) { await jobs('hitDasyu', d); await frames(2); }
  s = await until('beaten down, Vrika runs', (x) => x.tw.run && x.tw.run.flee && /Catch/.test(x.objective || ''));
  await frames(6);
  await until('he has a moment to break away', (x) => x.run && x.run.stage === 'fight' && x.tw.run && x.tw.run.flee);
  for (let i = 0; i < 40 && (await J()).run?.stage === 'fight'; i++) { await E(() => { const g = window.__preview.game._game, r = g.jobs.run, n = r && g.npcs.get(r.npc); if (n) g.placeHero(n.pos.clone().add({ x: 1, y: 0, z: 0 })); }); await frames(2); }
  s = await until('caught within reach, he is bound', (x) => x.run && x.run.stage === 'bring');
  await jobs('toTarget');
  s = await until('Vrika brought to the gate', (x) => !x.run && x.card && x.card.kind === 'bounty', 60000);
  check('bounty: taken alive, no guard killed, in time: gold, half the pay again', s.card?.won && s.card?.metal === 'gold' && s.card?.bonus === 4 && s.card?.pay === 12, s.card);
  check('the best metal is kept with the record', s.tw?.metals.bounty === 'gold' && s.tw?.metals.courier && s.tw?.metals.malla, s.tw?.metals);
  // he gets away
  await jobs('cool', 'bounty');
  await jobs('goTo', 'bounty', 3);
  s = await until('a new bounty at the camp', (x) => x.run && x.run.kind === 'bounty', 60000);
  for (let i = 0; i < 6 && (await J()).tw.run.down < 2; i++) { await jobs('hitFoes', 25); await frames(2); }
  for (const d of [20, 20, 10]) { await jobs('hitDasyu', d); await frames(2); }
  await until('he runs again', (x) => x.tw.run && x.tw.run.flee);
  await E(() => { const g = window.__preview.game._game, r = g.jobs.run, n = g.npcs.get(r.npc); const me = g.heroF0(); const away = n.pos.clone().sub(me); away.y = 0; away.normalize(); g.placeHero(g.onGround(g.free(me.clone().addScaledVector(away, -45), 6, 0.5))); });
  s = await until('left to run, he gets away: the job fails', (x) => !x.run && x.card && x.card.kind === 'bounty' && !x.card.won, 60000);
  check('the card says he got away', /got away/.test(s.card?.res), s.card);
  await E(() => { const g = window.__preview.game._game; g.sys.hpFloor = 0; g.sys.heroHp = 100; });
}

// ------------------------------------------------------------------ desktop: the side missions' twist stages
const TWISTS = [
  // [mission, twist stage, what its people do, how it is finished, the stage after, the stage that brings its people]
  ['side_re_pot_thief', 'friends', { npc: 'npc_x_lane_tough', task: 'fight_player', n: 2 }, 'down', 'judge'],
  ['side_act_chariot_race', 'grooms', { npc: 'npc_x_gandhara_groom', task: 'fight_player', n: 2 }, 'down', 'results'],
  ['side_re_dice_cheat', 'cheat_runs', { npc: 'npc_x_dice_cheat', task: 'flee', n: 1 }, 'catch', 'return'],
  ['side_w_ascetic', 'bundle_chase', { npc: 'npc_x_smiling_pilgrim', task: 'flee', n: 1 }, 'catch', 'parting', 'false_pilgrim'],
  ['side_tale_churning_rope', 'rope_thief', { npc: 'npc_x_rope_thief', task: 'flee', n: 1 }, 'catch', 'carry'],
  ['side_job_gudhapurusha', 'trap', { npc: 'npc_x_gandhara_thug', task: 'fight_player', n: 2 }, 'down', 'report'],
  ['side_re_atithi_guest', 'face_them', { npc: 'npc_x_slave_catcher', task: 'fight_player', n: 2 }, 'down', 'pass', 'hunters'],
];
async function missions(P) {
  const { E, check, frames, shot } = P;
  const M = () => E(() => { const g = window.__preview.game._game, r = g.runner, c = r.ctx;
    return { state: r.state, stage: c ? c.stageId : null, obj: g.hud.render.objective || '', failId: r.lastResult ? r.lastResult.failId : null, why: r.lastResult ? r.lastResult.reason || null : null,
      npcs: [...g.npcs.values()].filter((n) => !n.gone).map((n) => ({ id: n.id, npc: n.npcId || null, task: n.task || null, down: !!n.down })) }; });
  const waitM = async (what, fn, ms = 60000) => { const end = Date.now() + ms * SLOW; for (;;) { const m = await M(); if (fn(m)) return m; if (Date.now() > end) { check(what, false, m); return null; } await frames(1); } };
  const begin = (id, stage, pre) => E(async ([mid, sid, first]) => {
    const P = window.__preview, g = P.game._game, cam = g.campaign;
    if (g.runner.busy) { g.runner.dialogue.stopAll(); g.runner.quit(); }
    g.hud.failScreen(null); g.failInfo = null; g.passResult = null; g.passShown = false; g.endCine(true);
    const def = await cam.load(mid); if (!def) return { err: 'no mission file' };
    cam.register(def); g.triggers.missions[mid] = def;
    const ok = g.triggers.accept(mid);
    if (!ok) return { err: 'not accepted' };
    g.runner.dialogue.stopAll();
    if (first) { P.game.card.enterStage(first); for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r)); g.runner.dialogue.stopAll(); }
    return { ok: P.game.card.enterStage(sid) };
  }, [id, stage, pre || null]);
  for (const [id, stage, who, how, nextStage, pre] of TWISTS) {
    step(`${id}: ${stage}`);
    const b = await begin(id, stage, pre);
    if (!b || !b.ok) { check(`${id}: the twist stage ${stage} can be entered`, false, b); continue; }
    const def = await E((mid) => window.__preview.game._game.campaign.defs.get(mid) || null, id);
    let m = await waitM(`${id}: at ${stage}, its people (${who.npc}: ${who.task})`, (x) => x.stage === stage && x.npcs.filter((n) => n.npc === who.npc && n.task === who.task).length >= who.n);
    if (!m) continue;
    const hud = def && def.stages.find((s) => s.id === stage).objectives.map((o) => o.hud.en);
    check(`${id}: ${stage}: its words on the HUD`, !!hud && hud.some((t) => m.obj.includes(t.slice(0, 18))), { obj: m.obj, hud });
    if (id === 'side_re_pot_thief') await shot('7_twist_friends', 'side mission twist: the thief\'s lane friends');
    if (how === 'down') {
      for (let i = 0; i < 8; i++) {
        const left = await E((npc) => { const g = window.__preview.game._game; let k = 0; for (const n of g.npcs.values()) if (n.npcId === npc && !n.down && !n.dead && !n.gone) { g.sys.damage(n, 60, true, false); k++; } return k; }, who.npc);
        await frames(3); if (!left) break;
      }
    } else {
      // (he is not caught in his first metres: the hero stays at his heels, as a player does)
      for (let i = 0; i < 12; i++) {
        await E((npc) => { const g = window.__preview.game._game; const n = [...g.npcs.values()].find((x) => x.npcId === npc && !x.gone); if (n) g.placeHero(n.pos.clone().add({ x: 0.8, y: 0, z: 0 })); }, who.npc);
        await frames(3); if (await E((st) => { const r = window.__preview.game._game.runner; return !r.ctx || r.ctx.stageId !== st; }, stage)) break;
      }
    }
    m = await waitM(`${id}: the twist done, the mission goes on (${nextStage})`, (x) => (nextStage === 'pass' ? (x.state !== 'stage' || x.stage !== stage) : x.stage === nextStage));
    if (m) check(`${id}: ${stage} finished ${how === 'down' ? 'by putting them down' : 'by the catch'}, on to ${nextStage}`, true);
    await E(() => { const g = window.__preview.game._game; if (g.runner.busy) { g.runner.dialogue.stopAll(); g.runner.quit(); } g.hud.failScreen(null); g.endCine(true); });
  }
  // a twist's fail: the dice cheat escapes (his lost flag) and the mission fails with the twist's own reason
  step('a twist\'s fail');
  const b = await begin('side_re_dice_cheat', 'cheat_runs');
  if (b && b.ok) {
    await waitM('the cheat runs', (x) => x.stage === 'cheat_runs');
    await E(() => window.__preview.game._game.flags.set('re.dice.cheat_escaped', true));
    const m = await waitM('the twist fails the mission with its own reason', (x) => x.failId === 'cheat_escaped' || x.state === 'failed');
    check('the cheat got away: failed, "cheat_escaped", with its reason', !!m && m.failId === 'cheat_escaped', m && { failId: m.failId, why: m.why, state: m.state });
    await E(() => { const g = window.__preview.game._game; if (g.runner.busy) g.runner.quit(); g.hud.failScreen(null); g.failInfo = null; g.endCine(true); });
  } else check('side_re_dice_cheat can be entered at cheat_runs', false, b);
}

// ------------------------------------------------------------------ phone: the ambush beaten by touch
async function phone(P) {
  const { E, page, check, frames, shot, J, jobs, until, start, ctx } = P;
  const cdp = await ctx.newCDPSession(page);
  const tapAt = async (p) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 7 }] }); await frames(1); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(2); };
  const btn = (n) => E((x) => { const b = document.querySelector(`#hero-ui .hc-btn[data-hc="${x}"]`); if (!b || !b.classList.contains('on')) return null; const r = b.getBoundingClientRect(); if (!r.width) return null; return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }, n);
  step('phone: the courier\'s ambush by touch');
  await jobs('goTo', 'courier'); await frames(3);
  await E(() => { const g = window.__preview.game._game; g.sys.hpFloor = 40; });
  check('phone: the courier starts', await start('courier'));
  await jobs('toAmbush');
  let s = await until('phone: the robbers step out', (x) => x.tw.run && x.tw.run.sprung && x.tw.run.foes.length === 2);
  // the robbers come to the hero; he turns to the nearest (the stick) and taps the attack button
  // (taps until the first robber is down by them; the second is put down by the hook, to keep the run short)
  let taps = 0;
  for (let i = 0; i < 60 * SLOW && (await J()).tw?.run?.down < 1; i++) {
    // (the stick: he walks up to the nearest robber and faces him)
    await E(() => { const g = window.__preview.game._game; const r = g.jobs.run; const me = g.heroF0(); const up = r.tw.foes.filter((n) => !n.down && !n.dead);
      if (!up.length) return; const n = up.sort((a, b) => a.pos.distanceTo(me) - b.pos.distanceTo(me))[0];
      const to = n.pos.clone().sub(me); to.y = 0; const d = to.length(); to.normalize();
      if (d > 1.2) g.placeHero(g.onGround(n.pos.clone().addScaledVector(to, -1.1)), Math.atan2(to.x, to.z)); else g.placeHero(me, Math.atan2(to.x, to.z)); });
    const a = await btn('attack'); if (a) { await tapAt(a); taps++; } else await frames(2);
  }
  s = await J();
  check('phone: a robber beaten by taps on the attack button', s.tw?.run && s.tw.run.down >= 1, { taps, tw: s.tw?.run, btn: await btn('attack') });
  for (let i = 0; i < 4 && (await J()).tw?.run?.down < 2; i++) { await jobs('hitFoes', 40); await frames(2); }
  await shot('1_ambush_touch', 'phone: the robbers beaten by touch');
  await jobs('toTarget');
  s = await until('phone: delivered', (x) => !x.run && x.card && x.card.kind === 'courier');
  await frames(4);
  const card = await E(() => { const c = document.querySelector('.g-jobcard.on'); if (!c) return null; const r = c.getBoundingClientRect(); return { top: r.top, left: r.left, bottom: r.bottom, right: r.right, vw: innerWidth, vh: innerHeight, text: c.textContent }; });
  check('phone: the result card with its metal fits the screen', !!card && card.top >= 0 && card.left >= 0 && card.bottom <= card.vh && card.right <= card.vw && /Medal/.test(card.text), card);
  await shot('2_card', 'phone: the result card with the metal');
}

try {
  if (!ONLY || ['desktop', 'activities', 'missions'].includes(ONLY)) {
    const P = await open('desktop', { viewport: { width: 1280, height: 720 } });
    if (ONLY !== 'missions') await activities(P);
    if (ONLY !== 'activities') await missions(P);
    P.check('no page errors', P.errors.length === 0, P.errors.slice(0, 5));
    await P.ctx.close();
  }
  if (!ONLY || ONLY === 'phone') {
    const P = await open('phone', { ...playwright.devices['Pixel 7 landscape'] });
    await phone(P);
    P.check('no page errors', P.errors.length === 0, P.errors.slice(0, 5));
    await P.ctx.close();
  }
} catch (e) { console.error(e); failed = true; }
await browser.close(); server.close();
console.log(`${failed ? 'SIDES: FAILED' : 'SIDES: ALL PASSED'} (${passes} checks passed, ${Math.round((Date.now() - t0) / 1000)} s)`);
process.exit(failed ? 1 : 0);
