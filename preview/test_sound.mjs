// Automatic check of the sound's GTA feel (src/audio): the score's moods (music.js) switch calm -> combat -> chase -> calm
// on the game's own state and the shared events (a foe at hand, HeatChanged), with the layer gains to match, a victory
// sting when the fight is won, tension when wanted but unseen; the people's voices (voices.js) on Crime / Commotion /
// MoneyChanged (the watch's "Halt!", screams, the crowd hushed in a panic, the gold chime); the horse's hooves by gait and
// the chariot's wheels (hooves.js), no hero footsteps in the saddle; no audio warnings, no page errors; the work of the
// sound per frame stays small.
//   flock <lock> timeout 1800 node preview/test_sound.mjs     (after: npm run build)
// Writes preview/out/sound/report.json and two pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'sound');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { started: new Date().toISOString(), checks: [], errors: [], warnings: [] };
let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(240000);
page.on('pageerror', (e) => report.errors.push(String(e)));
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error') report.errors.push(t); else if (m.type() === 'warning' && /audio/i.test(t)) report.warnings.push(t); });
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
try {
  await page.goto(`http://127.0.0.1:${port}/?q=low`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  check('page loaded', (await E(() => window.__preview.errors.length)) === 0 && (await E(() => !!window.__preview.hero && !!window.__preview.game)));
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const A = () => E(() => window.__preview.audio.state());
  const until = async (what, fn, ms = 60000) => {
    const end = Date.now() + ms * (process.env.CI ? 3 : 1);
    for (;;) { const a = await A(); let ok = false; try { ok = fn(a); } catch { ok = false; } if (ok) return a; if (Date.now() > end) { check(what, false, { music: a.music, folk: a.folk, mount: a.mount }); return a; } await frames(1); await sleep(100); }
  };
  const key = async (k) => { await page.keyboard.press(k); await frames(2); };
  const hero = () => E(() => window.__preview.hero.state());
  const emit = (name, p) => E(([n, x]) => { const st = window.__preview.hero._h.state; if (x && x.pos === 'hero') x.pos = { x: st.pos.x + 3, y: st.pos.y, z: st.pos.z }; return window.__preview.audio.emit(n, x); }, [name, p]);

  // ---------------------------------------------------------------- 0. the first key press starts the sound; every buffer made
  step('start');
  await key('KeyQ');
  let a = await until('the audio context runs after a key press', (x) => x.context === 'running' && x.music && x.music.on !== undefined);
  check('sound runs', a.context === 'running', { context: a.context });
  a = await until('every sound made (the synth worker)', (x) => x.made >= x.toMake && x.toMake > 0, 180000);
  check('every sound made', a.made >= a.toMake, { made: a.made, toMake: a.toMake, make_ms: a.make_ms });
  await E(() => window.__preview.audio.resetCpu());

  // ---------------------------------------------------------------- 1. calm, standing still
  step('calm');
  a = await until('calm when nothing happens', (x) => x.music.mood === 'calm');
  check('mood: calm at the start', a.music.mood === 'calm' && a.music.mix.battle === 0 && a.music.mix.drive === 0 && a.music.mix.drone > 0.2, a.music);
  check('the folk listen to the game bus', a.folk && a.folk.bound, a.folk);

  // ---------------------------------------------------------------- 2. combat: a foe at hand
  step('combat');
  const foe = await E(() => window.__preview.hero.spawnFoe(4));
  a = await until('combat with a foe at hand', (x) => x.music.mood === 'combat', 30000);
  check('mood: combat (a foe within reach)', a.music.mood === 'combat' && a.music.mix.battle > 0.5 && a.music.mix.drive > 0 && a.music.mix.flute < 0.42, { mood: a.music.mood, mix: a.music.mix });
  await frames(6); await sleep(1500);
  a = await A();
  check('combat: the battle drums sound (the layer up, strokes played)', a.music.gains.battle > 0.3 && (a.counts.music_battle || 0) > 0, { gains: a.music.gains, hits: a.counts.music_battle });
  // the foe falls: victory
  await E((id) => { const g = window.__preview.game._game, n = g.npcs.get(id); for (let i = 0; i < 6 && n && !n.down; i++) g.sys.damage(n, 1000, true, true); }, foe);
  a = await until('a victory sting when the fight is won', (x) => x.music.stings.victory >= 1, 30000);
  check('victory sting (dundubhi, dhol roll, conch, bells)', a.music.stings.victory >= 1 && (a.counts.sting_victory || 0) >= 3, { stings: a.music.stings, n: a.counts.sting_victory, log: a.music.log });
  await E((id) => window.__preview.game._game.despawnNpc && window.__preview.game._game.despawnNpc(id), foe).catch(() => {});

  // ---------------------------------------------------------------- 3. chase: wanted and seen (the HeatChanged contract)
  step('chase');
  const halts0 = (await A()).counts.shout_halt || 0;
  check('HeatChanged sent on the bus', await emit('HeatChanged', { level: 2, seen: true }));
  a = await until('chase when wanted and seen', (x) => x.music.mood === 'chase', 20000);
  check('mood: chase (wanted level 2, seen)', a.music.mood === 'chase' && a.music.mix.drive > 0.5 && a.music.mix.battle === 0, { mood: a.music.mood, mix: a.music.mix });
  // the layers move with a time constant of the sound's own clock: waited for (a slow runner's frames are seconds apart)
  a = await until('chase: the dhol up, the battle layer fading', (x) => x.music.gains.drive > 0.3 && x.music.gains.battle < 0.4 && (x.counts.music_drive || 0) > 0, 20000);
  check('chase: the dhol drives (layer up), the battle layer fading out', a.music.gains.drive > 0.3 && a.music.gains.battle < 0.4 && (a.counts.music_drive || 0) > 0, { gains: a.music.gains, drive: a.counts.music_drive });
  check('the watch shouts "Halt!" when the heat rises and he is seen', (a.counts.shout_halt || 0) > halts0, { halts: a.counts.shout_halt, folk: a.folk.n });
  await page.screenshot({ path: path.join(OUT, 'chase.png') });

  // ---------------------------------------------------------------- 4. tension: wanted, unseen
  step('tension');
  await emit('HeatChanged', { level: 1, seen: false });
  a = await until('tension when wanted but unseen (after the chase holds a little)', (x) => x.music.mood === 'tension', 30000);
  check('mood: tension (heartbeat drum, no flute)', a.music.mood === 'tension' && a.music.mix.pulse > 0.4 && a.music.mix.flute === 0, { mood: a.music.mood, mix: a.music.mix });

  // ---------------------------------------------------------------- 5. back to calm
  step('calm again');
  await emit('HeatChanged', { level: 0, seen: false });
  a = await until('calm again once the heat is gone', (x) => x.music.mood === 'calm', 30000);
  await frames(4); await sleep(3000);
  a = await until('calm again: the drums faded out', (x) => x.music.mood === 'calm' && x.music.gains.drive < 0.2 && x.music.gains.battle < 0.1 && x.music.gains.pulse < 0.25, 30000);
  check('mood: calm again, the drums faded out', a.music.mood === 'calm' && a.music.gains.drive < 0.2 && a.music.gains.battle < 0.1 && a.music.gains.pulse < 0.25, { mood: a.music.mood, gains: a.music.gains, log: a.music.log });
  const seq = a.music.log.filter((x) => !x.startsWith('sting'));
  let at = -1; const order = ['calm>combat', '>chase', '>calm'].every((want) => { const j = seq.findIndex((x, i) => i > at && x.endsWith(want)); if (j < 0) return false; at = j; return true; });
  check('the moods went calm -> combat -> chase -> calm', order, seq);

  // ---------------------------------------------------------------- 6. the people: a crime, a commotion, gold
  step('voices');
  await sleep(4200);                     // the watch shouts at most every 4 s
  const c0 = await A();
  await emit('Crime', { kind: 'theft', pos: 'hero', victimId: null, witnessed: true });
  await emit('Commotion', { pos: 'hero', radius: 25, kind: 'fight' });
  await emit('MoneyChanged', { amount: 0.05, reason: 'test', total: 1.05 });
  await frames(4); await sleep(1200);
  // the crowd is looked at twice a second (voices.js): waited for, while the panic is still strong
  a = await until('Commotion: the crowd hushed', (x) => x.folk.panic > 0.5 && (x.folk.crowd === 0 || !x.folk.crowdOn || x.folk.crowd < 0.01), 20000);
  check('Crime (a witnessed theft): the watch shouts', (a.counts.shout_halt || 0) > (c0.counts.shout_halt || 0), { halts: a.counts.shout_halt, folk: a.folk.n });
  check('Commotion: panic, the crowd hushed', a.folk.panic > 0.5 && a.folk.n.commotion >= 1 && (a.folk.crowd === 0 || !a.folk.crowdOn || a.folk.crowd < 0.01), a.folk);
  const screamed = (a.counts.scream || 0) > (c0.counts.scream || 0);
  check('Commotion: people near scream (or nobody near to scream)', screamed || (a.folk.people === 0 && a.beds.town < 0.2), { screams: a.counts.scream, people: a.folk.people, town: a.beds.town });
  check('MoneyChanged: the gold chime', (a.counts.chime_gold || 0) >= 1, { chime: a.counts.chime_gold });

  // ---------------------------------------------------------------- 7. the horse: hooves by gait, no footsteps in the saddle
  step('horse');
  await key('KeyH');
  let h = await (async () => { const end = Date.now() + 300000; for (;;) { const s = await hero(); if (s.mount.horse && s.mount.horse.state === 'waiting') return s; if (Date.now() > end) return s; await frames(2); } })();
  if (h.mount.horse && h.mount.horse.state === 'waiting') {
    await E(() => window.__preview.hero.nextTo('horse')); await frames(2);
    await key('KeyF');
    await page.waitForFunction(() => window.__preview.hero.state().mount.riding, null, { timeout: 60000 });
    const m0 = await A();
    await key('KeyW'); await key('KeyW');
    await page.waitForFunction(() => window.__preview.hero.state().mount.horse.speed > 2.8, null, { timeout: 60000 });
    await frames(10); await sleep(2000);
    a = await A();
    check('riding at a trot: hooves', a.mount.hooves > m0.mount.hooves + 3 && (a.counts.hoof || 0) > 0, { hooves: a.mount.hooves, ground: a.mount.ground });
    check('no hero footsteps in the saddle', (a.counts.step_hero || 0) === (m0.counts.step_hero || 0), { before: m0.counts.step_hero, after: a.counts.step_hero });
    await page.screenshot({ path: path.join(OUT, 'horse.png') });
    await key('KeyS'); await key('KeyS');
    await page.waitForFunction(() => window.__preview.hero.state().mount.horse.speed < 0.3, null, { timeout: 60000 });
    await key('KeyF'); await frames(4);
  } else check('the horse came to the whistle', false, h.mount);

  // ---------------------------------------------------------------- 8. the chariot: the wheels roll
  step('chariot');
  await E(() => { const P = window.__preview, st = P.state(); P.teleportKm(st.x_km + 0.02, st.y_km + 0.02); P.face(0); }); await frames(3);
  await page.keyboard.down('KeyH'); await frames(4); await sleep(400); await frames(1); await page.keyboard.up('KeyH'); await frames(2);
  h = await (async () => { const end = Date.now() + 300000; for (;;) { const s = await hero(); if (s.mount.chariot && s.mount.chariot.state === 'waiting') return s; if (Date.now() > end) return s; await frames(2); } })();
  if (h.mount.chariot && h.mount.chariot.state === 'waiting') {
    await E(() => window.__preview.hero.nextTo('chariot', 1.4)); await frames(2);
    await key('KeyF');
    await page.waitForFunction(() => window.__preview.hero.state().mount.driving, null, { timeout: 60000 });
    await key('KeyW'); await key('KeyW');
    await page.waitForFunction(() => window.__preview.hero.state().mount.chariot.speed > 2, null, { timeout: 60000 });
    await frames(6); await sleep(1000);
    a = await A();
    check('driving: the wheels roll (a loop, louder with speed) and the team\'s hooves', a.mount.wheels && a.mount.wheelGain > 0.05 && (a.counts.wheels || 0) >= 1, a.mount);
    await key('KeyS'); await key('KeyS');
    await page.waitForFunction(() => window.__preview.hero.state().mount.chariot.speed < 0.3, null, { timeout: 60000 });
    await frames(6); await sleep(1000);
    a = await A();
    check('the wheels stop with the chariot', !a.mount.wheels, a.mount);
    await key('KeyF'); await frames(2);
  } else check('the chariot was brought', false, h.mount);

  // ---------------------------------------------------------------- 9. the cost and the errors
  a = await A();
  report.audio = { cpu_ms_per_frame: a.cpu_ms_per_frame, make_ms: a.make_ms, voices: a.voices, maxVoices: a.maxVoices, counts: a.counts, music: a.music, folk: a.folk, mount: a.mount };
  // (all of the sound's main-thread work per frame: listener, footsteps, ambience, voices, hooves, the score; the making of
  // buffers is counted apart.  Before the GTA wave it measured 0.34-0.55 ms here; a slow CI runner gets room)
  check('the sound\'s work per frame is small (< 1 ms on the main thread)', a.cpu_ms_per_frame < 1.0, { cpu_ms_per_frame: a.cpu_ms_per_frame });
  check('voices within the cap', a.voices <= a.maxVoices, { voices: a.voices });
  check('no audio warnings', report.warnings.length === 0, report.warnings.slice(0, 5));
} catch (e) {
  check('test ran to the end', false, String(e && e.stack || e));
}
check('no page errors', report.errors.length === 0, report.errors.slice(0, 5));
report.seconds = Math.round((Date.now() - t0) / 1000);
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
const n = report.checks.length, bad = report.checks.filter((c) => !c.ok).length;
console.log(`${n - bad}/${n} checks passed (${report.seconds} s)`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
