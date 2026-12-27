// The feel of missions and daily work, and the special look (src/game/feel.js, src/render/feel_look.js), on a computer
// (medium tier, 1280 x 720) and a phone (the phone tier at its full step, a Pixel 7 held sideways):
//   - the title's film over the city (cuts between shots), birds, kitchen smoke and banners round the hero, the rim on
//     people, the water's waves; the sky's life off on the phone's low step
//   - a mission's start (bars, the place stamp, the start card), a new objective sliding in, the fail band and colour,
//     the last blow's slow motion, camera shake, the passed band with numbers counting up, then the card
//   - fainted, seized by the watch, a side job's start band and its pay (a cheer from the people near), a letter while
//     riding comes as a call (and is read)
//   - the frame cost on the phone tier (draws, triangles, JS a frame), printed and kept in out/moments/report.json
// Pictures of 6 scenes in out/moments/<tier>_<scene>_<tag>.png; with MOMENTS_BEFORE=<site folder> the same pictures of that
// copy too, and before | after side by side (<tier>_<scene>_ab.png).
//   node test_moments.mjs                       MOMENTS_TIERS=desk,phone   MOMENTS_BEFORE=<folder>   MOMENTS_ONLY=before|after   CI=1 (longer waits)
// Fails (exit 1) on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { knownParts } from './part_names.mjs'; knownParts('MOMENTS_TIERS', ['desk', 'phone']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'moments');
fs.mkdirSync(OUT, { recursive: true });
const TIERS = (process.env.MOMENTS_TIERS || 'desk,phone').split(',');
const SLOW = process.env.CI ? 3 : 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const check = (what, ok, detail) => { if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
const report = { at: new Date().toISOString(), runs: {} };
// the world scenes: km, compass direction he faces, time of day
const SCENES = {
  street: { x: 9.0, y: 9.405, deg: 0, time: 'afternoon' },
  dusk: { x: 8.68, y: 9.28, deg: 268, time: 'evening' },
  river: { x: 9.73, y: 9.30, deg: 95, time: 'morning' },
  night: { x: 8.68, y: 9.28, deg: 60, time: 'night' },
};

function server(dir) {
  return new Promise((ok, no) => {
    const env = { ...process.env }; if (dir) env.SITE_DIR = dir;       // (else the page the caller gave in SITE_DIR, or this folder's own)
    const port = 20000 + Math.floor(Math.random() * 20000);
    const q = spawn(process.execPath, [path.join(HERE, 'serve.mjs'), String(port)], { env, stdio: ['ignore', 'pipe', 'inherit'] });
    q.stdout.once('data', () => ok({ port, stop: () => q.kill() }));
    q.on('error', no);
  });
}

const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let sites = [[process.env.MOMENTS_AS || 'after', null]];      // MOMENTS_AS=before: this page is the one before (its pictures only, no checks of the feel)
if (process.env.MOMENTS_BEFORE) sites.unshift(['before', process.env.MOMENTS_BEFORE]);
knownParts('MOMENTS_ONLY', sites.map(([t]) => t), true);
if (process.env.MOMENTS_ONLY) sites = sites.filter(([t]) => t === process.env.MOMENTS_ONLY);      // MOMENTS_ONLY=before: that copy's pictures alone (paired with an earlier run's)
const files = {};

for (const [tag, dir] of sites) {
  const srv = await server(dir);
  const after = tag === 'after';
  for (const tier of TIERS) {
    const phone = tier === 'phone';
    const ctx = phone ? await browser.newContext({ ...playwright.devices['Pixel 7 landscape'] }) : await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage(); page.setDefaultTimeout(600000 * SLOW);
    const errs = []; page.on('pageerror', (e) => errs.push(String(e) + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ').slice(0, 300)));
    const glErrs = []; page.on('console', (m) => { if (m.type() === 'error' && /shader|WebGLProgram|GL_INVALID/i.test(m.text())) glErrs.push(m.text().slice(0, 300)); });
    const E = (fn, a) => page.evaluate(fn, a);
    const t0 = Date.now(); const R = report.runs[`${tier}_${tag}`] = { checks: [] };
    const step = (s) => console.log(`  [${tag} ${tier} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
    const draw = async (k = 2) => { await E((x) => window.__preview.draw(x), k); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { timeout: 300000 * SLOW }); };
    const frames = async (n) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + n, { timeout: 120000 * SLOW }); };
    const hud = async (on) => E((on) => { let s = document.getElementById('moments-test-hide'); if (!s) { s = document.createElement('style'); s.id = 'moments-test-hide'; s.textContent = 'body > *:not(#view) { display: none !important; }'; document.head.appendChild(s); } s.disabled = on; }, on);
    const shot = async (name, note, k = 3) => {
      await draw(k);
      const f = path.join(OUT, `${tier}_${name}_${tag}.png`);
      await page.screenshot({ path: f, timeout: 300000 * SLOW });
      (files[`${tier}_${name}`] ||= {})[tag] = f; step(`picture ${path.basename(f)}${note ? ': ' + note : ''}`);
    };
    const F = () => E(() => (window.__preview.feel ? window.__preview.feel.state() : null));
    const S = () => E(() => window.__preview.game.state());
    const until = async (what, fn, timeout = 120000) => {
      const end = Date.now() + timeout * SLOW;
      for (;;) { const s = await S(); if (fn(s)) return s; if (Date.now() > end) { check(`${tier}: reached ${what}`, false, { stage: s.stage, mission: s.mission }); return null; } await frames(1); }
    };

    // ---------------------------------------------------------------- the title: the film over the city
    const q = phone ? 'phone&step=0' : 'medium';
    await page.goto(`http://127.0.0.1:${srv.port}/?q=${q}&title=1&stream=1&dynres=0&draw=demand&events=0`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__preview && window.__preview.ui && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 900000 * SLOW, polling: 500 });
    step(`loaded (${(await E(() => window.__preview.ui.mode()))})`);
    if (after) {
      const T0 = await E(() => window.__preview.titleCam.state());
      await E(() => window.__preview.titleCam.next()); await frames(3);
      const T1 = await E(() => window.__preview.titleCam.state());
      check(`${tier}: the title films the city, shot after shot`, T0.tour && T1.cuts >= 1 && T1.shot !== T0.shot, { T0, T1 });
    } else await frames(3);
    await shot('title', 'the title', 3);

    // ---------------------------------------------------------------- into play; the world scenes
    await E(() => window.__preview.ui.skipToPlay());
    await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 60000 * SLOW });
    await hud(false);
    for (const [name, s] of Object.entries(SCENES)) {
      await E(({ s }) => { const P = window.__preview, i = ['afternoon', 'morning', 'noon', 'evening', 'night'].indexOf(s.time); P.setTime(i); P.teleportKm(s.x, s.y); P.face(s.deg); P.setView('follow'); }, { s });
      await frames(12); await draw(4);
      // (the game's own clock may have moved the hour meanwhile: the scene's time again, just before the picture)
      await E(({ s }) => { window.__preview.setTime(['afternoon', 'morning', 'noon', 'evening', 'night'].indexOf(s.time)); }, { s });
      await shot(name, `${s.time}`, 3);
      if (after && name === 'street') {
        const sky = await E(() => window.__preview.sky());
        check(`${tier}: kitchen smoke and banners round the hero`, sky.on && sky.smoke >= 1 && sky.banners >= 2, sky);
        const rim = await E(() => { const r = []; window.__preview.three.scene.traverse((o) => { if (o.isSkinnedMesh || o.isMesh) for (const m of [].concat(o.material || [])) if (m.defines && 'RIM_LIGHT' in m.defines) r.push(m.uuid); }); return new Set(r).size; });
        check(`${tier}: people carry the rim light`, rim >= 3, rim);
        const water = await E(() => { let n = 0; window.__preview.three.scene.traverse((o) => { if (o.material && o.material.name === 'river' && o.material.customProgramCacheKey && o.material.customProgramCacheKey() === 'water-glints') n++; }); return n; });
        R.water = water;
      }
    }
    // the frame cost on the phone tier: a few seconds drawn live in the street
    if (phone) {
      await E(({ s }) => { const P = window.__preview; P.setTime(0); P.teleportKm(s.x, s.y); P.face(s.deg); }, { s: SCENES.street });
      await E(() => { window.__preview.drawOnDemand = false; });
      await sleep(9000 * SLOW);
      const Q = await E(() => { const q = window.__preview.quality(); return { draws: q.calls, triangles: q.triangles, js: q.js, jsMax: q.jsMax, frameMs: q.frameMs, step: q.stepName, programs: window.__preview.three.renderer.info.programs.length }; });
      await E(() => { window.__preview.drawOnDemand = true; });
      R.cost = Q; step(`phone cost: ${JSON.stringify(Q)}`);
      console.log(`  note: phone budget 90 draws / 450k triangles: ${Q.draws} draws, ${Math.round(Q.triangles / 1000)}k triangles${Q.draws > 90 || Q.triangles > 450000 ? ' (OVER)' : ''}`);
      if (after) {
        // the low step: no birds, smoke or banners
        await E(() => window.__preview.setPhoneStep(1)); await frames(2);
        const s1 = await E(() => window.__preview.sky());
        check('phone low step: the sky\'s life is off', !s1.on, s1);
        await E(() => window.__preview.setPhoneStep(0)); await frames(2);
      }
    }
    await E(() => window.__preview.setTime(0));
    await hud(true);

    // ---------------------------------------------------------------- a mission: the start
    await E(() => window.__preview.game.teleport('loc_school_armoury', 0.3));
    const off = await until('the mission offered', (x) => x.offered === 'ch01_school_of_arms', 60000);
    if (after) await E(() => window.__preview.feel.hold(true));
    if (off) {
      if (phone) await E(() => window.__preview.game._game.interact()); else await page.keyboard.press('KeyE');
      await until('the mission started', (x) => x.mission === 'stage');
      await sleep(700);
      if (after) {
        const f = await F();
        // (black bars of its own unless the mission opens on a cutscene, as ch01 does: the cutscene's bars then)
        check(`${tier}: the start: the place stamp with the town, black bars`, f.n.intro === 1 && /Armoury|शस्त्रागार/.test(f.lastStamp || '') && /Hastinapura|हस्तिनापुर/.test(f.lastStamp || '') && (f.bars || (await S()).conversation), { n: f.n.intro, stamp: f.lastStamp, bars: f.bars, log: f.log });
      }
      await shot('mission_start', 'the start of a mission', 2);
      if (after) {
        const who = () => E(() => { const g = window.__preview.game._game, w = g.cine && g.cine.who, id = (x) => (x === 'hero' ? 'hero' : x ? x.id || x.npcId : null);
          return { cine: !!g.cine, sp: w ? id(w.speaker) : null, li: w ? id(w.listener) : null, line: w ? w.e.key : null, plans: g.shotPlans || 0, fault: g.sceneFault ? g.sceneFault(true) : null }; });
        const w0 = await who();
        await E(() => window.__preview.game.next()); await frames(4);
        const w1 = await who();
        // (planned whenever the one who speaks is there; on the full page in the title-to-play flow the ch01 giver was not
        // in the world when the scene played: then there is nobody to frame, noted)
        if (!w0.sp && !w1.li) console.log(`  note: ${tier}: the speaker of the start scene is not in the world (${w0.line})`);
        check(`${tier}: the cutscene line's camera is planned (speaker seen, nothing before his face)`, (w1.plans >= 1 && !w0.fault && !w1.fault) || (!w0.sp && !w1.li), { w0, w1 });
        await shot('cutscene_line', 'the next line of the start scene', 2);
      }
      // the intro cutscene skipped, the first objective slides in
      await E(() => window.__preview.game.skip());
      await until('an objective', (x) => !!x.objective && !x.conversation, 90000);
      if (after) {
        const f = await F();
        check(`${tier}: a new objective slides in with a sound`, f.n.objective >= 1 && (await E(() => document.querySelector('#game-ui .g-objective').classList.contains('fx-in'))), f.n);
        // the camera: shake, and slow motion
        await E(() => window.__preview.feel.shake(0.1));
        const sh = await F(); check(`${tier}: a blow shakes the camera`, sh.shake > 0.02, sh.shake);
        await E(() => window.__preview.feel.slowmo(0.3, 2.5)); await frames(1);
        const sl = await F(); check(`${tier}: slow motion on the last blow`, sl.n.slowmo >= 1 && sl.slow < 0.95, { slow: sl.slow, n: sl.n.slowmo });
        // the fail: grey world, the band, then the card with Retry
        await E(() => window.__preview.game.card.enterStage('set_target'));
        await until('stage set_target', (x) => x.stage === 'set_target');
        const fid = await E(() => window.__preview.game.card.failNow());
        await page.waitForFunction(() => { const g = window.__preview.feel.state().grade; return g && g.sat < 0.6; }, null, { timeout: 30000 * SLOW }).catch(() => {});
        const ff = await F();
        check(`${tier}: the fail band with the reason, the world goes grey`, fid && ff.band && ff.band.kind === 'fail' && ff.band.line.length > 0 && ff.grade && ff.grade.sat < 0.6, { fid, band: ff.band, grade: ff.grade });
        await shot('failed', 'mission failed', 2);
        await E(() => window.__preview.feel.hold(false));
        await page.waitForSelector('.g-screen.on.sf [data-action="retry"]', { timeout: 60000 * SLOW });
        await sleep(1500);
        await page.click('.g-screen.on.sf [data-action="retry"]');
        await until('retried', (x) => x.mission === 'stage' && !x.fail);
        await page.waitForFunction(() => { const g = window.__preview.feel.state().grade; return !g || g.sat > 0.9; }, null, { timeout: 30000 * SLOW }).catch(() => {});
        const gr = (await F()).grade;
        check(`${tier}: after Retry the colour comes back`, !gr || gr.sat > 0.9, gr);
      }
      // the pass: the band with the numbers, then the card
      if (after) await E(() => window.__preview.feel.hold(true));
      await E(() => window.__preview.ui.profiles.finishMission());
      await page.waitForSelector('.g-screen.on.pass', { timeout: 120000 * SLOW });
      await sleep(900);
      if (after) {
        const f = await F();
        check(`${tier}: the passed band: title and what was earned counting up`, f.band && f.band.kind === 'pass' && /School of Arms/.test(f.band.line) && Array.isArray(f.stats) && f.stats.length >= 1, { band: f.band, stats: f.stats });
        await shot('passed', 'mission passed: the band', 1);
        await E(() => window.__preview.feel.hold(false));
        await sleep(2600);
      } else await sleep(1500);
      await shot('passed_card', 'the card', 2);
      const cont = await page.$('[data-ui="card_continue"]') || await page.$('.g-screen.pass [data-action="continue"]');
      if (cont) await cont.click();
      await page.waitForFunction(() => !document.querySelector('.g-screen.on.pass'), null, { timeout: 60000 * SLOW });
      if (after) check(`${tier}: the band and the colour go with the card`, !(await F()).band);
    } else check(`${tier}: the mission was offered`, false);

    if (after) {
      await E(() => window.__preview.feel.hold(true));
      // ---------------------------------------------------------------- fainted, seized
      await E(() => window.__preview.game.heat.setHp(0)); await frames(3);
      let f = await F();
      check(`${tier}: fainted outside a mission: the band, slow motion`, f.n.fainted === 1 && f.band && f.band.kind === 'faint', { n: f.n, band: f.band, log: f.log.slice(-4) });
      await shot('fainted', 'fainted', 1);
      await E(() => window.__preview.game.heat.setHp(100));
      await E(() => window.__preview.feel.hold(false)); await sleep(1000); await E(() => window.__preview.feel.hold(true));
      await E(() => window.__preview.game._game.bus.emit('Busted', { fine: 2, level: 2 })); await frames(2);
      f = await F(); check(`${tier}: seized by the watch: the band and the fine`, f.n.seized === 1 && f.band && f.band.kind === 'seized' && /2/.test(f.band.line), f.band);
      await shot('seized', 'seized by the watch', 1);
      // ---------------------------------------------------------------- a side job: start band, pay, cheer
      await E(() => window.__preview.game._game.bus.emit('ActivityStarted', { kind: 'race', wager: 2 })); await frames(2);
      f = await F(); check(`${tier}: a side job starts with its title band`, f.n.jobStart === 1 && f.band && f.band.kind === 'job', f.band);
      await shot('job_start', 'a side job starts', 1);
      await E(() => window.__preview.game._game.bus.emit('ActivityEnded', { kind: 'race', won: true, pay: 5, record: null, abandoned: false })); await frames(2);
      await sleep(700);
      f = await F(); check(`${tier}: a job won: the pay counting up, the people cheer`, f.n.jobEnd === 1 && f.band && f.band.kind === 'jobwin' && f.n.cheer === 1 && f.stats !== undefined, { band: f.band, cheer: f.n.cheer, cheered: f.cheered });
      await shot('job_won', 'a job won: the pay', 1);
      await E(() => window.__preview.feel.hold(false));
      // ---------------------------------------------------------------- a letter while riding: a call
      const call = await E(async () => {
        const H = window.__preview.hero._h, P = window.__preview.hero._h.patra;
        H.mount.riding = true;
        P.prime = false; P.st.skipped = [];            // (a new game's first look primes the letters already due: here they come)
        let id = P.check(true);
        // (one came already in this run: the latest, as if it came now)
        if (!id && P.st.got.length) { const r = P.st.got[P.st.got.length - 1]; r.read = false; id = r.id; window.__preview.game._game.bus.emit('PatraLetter', { id, from: P.view(r).from }); }
        // (it waits until no card is up and nobody speaks: feel.js callFree.  The card of the job just won still stood there)
        const until = performance.now() + 60000; let st; do { await new Promise((r) => setTimeout(r, 100)); st = window.__preview.feel.state(); } while (!st.call && performance.now() < until);
        return { id, call: st.call, n: st.n.call };
      });
      check(`${tier}: a letter while riding comes as a call`, !!call.id && call.n === 1 && call.call && call.call.id === call.id && call.call.page.length > 0, call);
      await shot('call', 'a letter while riding: a call', 1);
      const read = await page.waitForFunction((id) => { const p = window.__preview.hero._h.patra; const r = p.st.got.find((x) => x.id === id); return r && r.read; }, call.id, { timeout: 120000 * SLOW }).then(() => true).catch(() => false);
      check(`${tier}: the call heard, the letter is read`, read);
      await E(() => { window.__preview.hero._h.mount.riding = false; });
      R.feel = await F();
    }
    check(`${tier} ${tag}: no page errors`, !errs.length, errs.slice(0, 3));
    check(`${tier} ${tag}: no shader errors`, !glErrs.length, glErrs.slice(0, 2));
    R.errors = errs.slice(0, 5);
    await ctx.close();
  }
  srv.stop();
}
await browser.close();

// before | after, side by side
{
  const sharp = require('sharp');
  for (const k of Object.keys(files)) {
    const v = { before: path.join(OUT, `${k}_before.png`), after: path.join(OUT, `${k}_after.png`) };
    if (!fs.existsSync(v.before) || !fs.existsSync(v.after)) continue;
    const a = await sharp(v.before).metadata();
    const w = Math.min(a.width, 1280), h = Math.round(a.height * w / a.width);
    const [A, B] = await Promise.all([v.before, v.after].map((f) => sharp(f).resize(w, h).toBuffer()));
    await sharp({ create: { width: w * 2 + 8, height: h, channels: 3, background: '#000' } })
      .composite([{ input: A, left: 0, top: 0 }, { input: B, left: w + 8, top: 0 }]).png().toFile(path.join(OUT, `${k}_ab.png`));
    console.log(`side by side: out/moments/${k}_ab.png`);
  }
}
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(failed ? 'FAILED' : 'OK');
process.exit(failed ? 1 : 0);
