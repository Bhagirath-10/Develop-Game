// Playing together (the Sabha): how the OTHER players, the bandits, the carts, the store, the bird, the ring and the race
// course look and move (src/net/sabha_people.js, sabha_things.js).  The server (server/sabha) runs here and serves the page.
// One page; the others are light bots (server/sabha/test/client.mjs), so no second page draws.
//   live    - eight in one room: they stand, walk, jog, run, ride and drive in the school's yard by the server's word; one falls in a
//             real bout; the clip is the right one for the speed, the feet do not slide, a horse is under a rider;
//   states  - what the server would say is given to the page in its own form, so that every state stands before the camera at
//             once: strikes with each weapon, guard, crouch, roll, flinch, fallen, yielding; all kinds of bandits; the cart,
//             the store (whole, smoking, burning), the bird, the ring, the race course.  Pictures at 1280 x 720 and 800 x 360;
//   leak    - players and bandits come and go 30 times: geometries, textures and scene nodes do not grow.
//   node preview/test_multi_look.mjs     (after: npm run build)    LOOK_PARTS=live,states,leak    LOOK_Q=phone (the phone's tier)
// Writes preview/out/multi_look/report.json and pictures; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server/sabha/server.js';
import { connect } from '../server/sabha/test/client.mjs';
import * as R from '../server/sabha/rules.js';
import { knownParts } from './part_names.mjs'; knownParts('LOOK_PARTS', ['live', 'states', 'leak']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'multi_look');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), SLOW = process.env.CI ? 3 : 1;
const PARTS = (process.env.LOOK_PARTS ?? 'live,states,leak').split(','), ONLY = (process.env.LOOK_ONLY || '').split(',').filter(Boolean), Q = process.env.LOOK_Q || 'low', PHONE = Q === 'phone';
const report = { started: new Date().toISOString(), q: Q, checks: [], errors: [], shots: [] }; let failed = false; const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`); };

const server = await startServer({ port: 0, host: '127.0.0.1', siteDir: process.env.SITE_DIR || path.join(HERE, 'site'), dev: true });
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const bots = [];
const done = async () => {
  for (const b of bots) { clearInterval(b.timer); b.c.close(); }
  await browser.close().catch(() => {}); await server.close?.();
  if (report.errors.length) failed = true;
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  const n = report.checks.filter((x) => x.ok).length; console.log(`${failed ? 'FAILED' : 'PASSED'}: ${n}/${report.checks.length} checks, ${report.errors.length} page errors, ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(failed ? 1 : 0);
};
process.on('unhandledRejection', (e) => { console.log('FAIL the test stopped: ' + (e && e.stack || e)); report.errors.push(String(e)); failed = true; done(); });

const WIDE = { width: 1280, height: 720 }, SMALL = { width: 800, height: 360 };
const ctx = await browser.newContext(PHONE ? { viewport: SMALL, isMobile: true, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: 'block' } : { viewport: WIDE, serviceWorkers: 'block' });
// (the whole of the game's content is on hand: a phone pack would keep the arena's tile for its later download)
await ctx.route('**/assets/manifest.json', async (r) => { const a = await r.fetch(), m = await a.json(); delete m.content; await r.fulfill({ response: a, json: m }); });
const page = await ctx.newPage(); page.setDefaultTimeout(300000);
page.on('console', (m) => { if (m.type() === 'error' || /shader|WebGL/i.test(m.text())) console.log('CONSOLE ' + m.text().slice(0, 1500)); });
page.on('pageerror', (e) => { report.errors.push(String(e)); console.log('PAGE ERROR ' + e); });
await page.goto(`http://127.0.0.1:${server.port}/?q=${Q}&draw=demand`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 500000 * SLOW });
await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 120000 * SLOW });
await page.evaluate(() => { const g = window.__preview.game._game; try { g.runner.dialogue.stopAll(); if (g.runner.state === 'stage') g.runner.quit(); } catch { /* none */ } g.hud.failScreen(null); g.failInfo = null; });
const api = (fn, ...a) => page.evaluate(([f, x]) => window.__preview.sabha[f](...x), [fn, a]);
const look = (id) => page.evaluate((i) => window.__P.look(i), id), info = () => page.evaluate(() => window.__P.info());
const until = (fn, arg, ms = 30000) => page.waitForFunction(fn, arg, { timeout: ms * SLOW }).then(() => true).catch(() => false);
step('the page is loaded');
if (process.env.LOOK_DEBUG) { console.log(await page.evaluate(process.env.LOOK_DEBUG)); }
const made = await api('enter', 'make', { name: 'Veer', kingdom: 'kuru', server: '' }); check('a room is made', made.ok, made);
const V = await api('venues'), O = [V.school.at[0], V.school.at[1]];                 // the yard of the school of arms: open ground
await page.evaluate(() => { window.__S = window.__preview.game._game.sabha; window.__P = window.__S.people; });
await api('travel', 'school'); await until(() => window.__preview.sabha.state().log.concat(window.__preview.sabha.state().netLog).some((x) => /fix travel/.test(x)));
// the ground may still be on its way
const ground = (p, ms = 60000) => until((q) => { const S = window.__S, v = S.toScene([q[0], q[1], 0]); return S.world.heightAt(v, false) !== null; }, p, ms);
check('the ground is there', await ground(O), O);
await sleep(1500 * SLOW); await api('standAt', [O[0], O[1] - 9], O); await sleep(1200);
const H0 = Math.round((await api('state')).me.p[2] * 100) / 100;            // how high the ground is here: the bots say it too

// the picture: the camera free, from p to t (metres east, north, above the ground there); then both sizes
async function shot(name, from, to, { fov = 45, size, note } = {}) {
  if (typeof from === 'function') { for (const z of size) { const [f, t] = await from(); await shot(name, f, t, { fov, size: [z], note }); } return; }
  if (ONLY.length && !ONLY.some((x) => name.startsWith(x))) return;
  for (const s of size || (PHONE ? [SMALL] : [WIDE])) {
    await page.setViewportSize(s);
    await page.evaluate(([f, t, v]) => {
      const S = window.__S, a = S.toScene([f[0], f[1], 0]), b = S.toScene([t[0], t[1], 0]), gh = (q) => S.world.heightAt(q, false) ?? S.state.pos.y; a.y = gh(a) + f[2]; b.y = gh(b) + t[2];
      window.__preview.game._game.camOverride = () => { if (S.camera.fov !== v) { S.camera.fov = v; S.camera.updateProjectionMatrix(); } return { pos: a, look: b }; };
    }, [from, to, fov]);
    await sleep(350); await page.evaluate(() => window.__preview.draw(3)); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { timeout: 240000 }).catch(() => {});
    const f = `${name}_${s.width}.jpg`; await page.screenshot({ path: path.join(OUT, f), type: 'jpeg', quality: 88 }); report.shots.push({ file: f, note }); console.log('  picture ' + f);
  }
}

// ---------------------------------------------------------------- the bots
const NAMES = ['Bala', 'Chandra', 'Devika', 'Esha', 'Gopal', 'Hari', 'Indu'], KING = ['matsya', 'panchala', 'yadava', 'kashi', 'gandhara', 'sindhu', 'kalinga'].map((k, i) => (R.KINGDOMS.find((x) => x.id === k) || R.KINGDOMS[(i + 1) % R.KINGDOMS.length]).id);
// names on the screen: none on another, none under a button or a box
const tags = () => page.evaluate(() => { const vis = [...document.querySelectorAll('.sb-tag')].filter((e) => e.style.visibility !== 'hidden' && e.offsetWidth), r = vis.map((e) => e.getBoundingClientRect()), box = [...document.querySelectorAll('.hc-btn.on, .hc-stick, .sb-chip, .sb-bar.on, .sb-judge.on')].map((e) => e.getBoundingClientRect()).filter((x) => x.width > 4), hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2; let over = 0, under = 0; r.forEach((a, i) => { for (let j = i + 1; j < r.length; j++) if (hit(a, r[j])) over++; if (box.some((b) => hit(a, b))) under++; }); return { n: r.length, over, under }; });
async function join(i) {
  const c = await connect(server.port); c.send({ t: 'join', code: made.code, name: NAMES[i], kingdom: KING[i], proto: R.PROTO }); const w = await c.next((m) => m.t === 'welcome', 10000);
  const b = { c, id: w.id, seq: 0, s: { yaw: 0, mv: 'foot', w: 'sword', dr: 0, bk: 0, lo: 0, at: '' }, p: null }; bots.push(b);
  // ten times a second, as a page does; `go` moves him: {to:[E,N], v}
  b.timer = setInterval(() => {
    c.drop(); if (!b.p) return;
    if (b.go) { const d = R.dist2(b.p, b.go.to), s = b.go.v * 0.1; if (d <= s) { b.p = [...b.go.to, 0]; b.go = b.go.then || null; } else { const u = [(b.go.to[0] - b.p[0]) / d, (b.go.to[1] - b.p[1]) / d]; b.p = [b.p[0] + u[0] * s, b.p[1] + u[1] * s, 0]; b.s.yaw = Math.atan2(u[0], -u[1]); } }
    c.send({ t: 'st', seq: ++b.seq, p: [b.p[0], b.p[1], H0], ...b.s });
  }, 100);
  return b;
}

if (process.env.LOOK_AT) console.log(JSON.stringify(await page.evaluate(process.env.LOOK_AT)));
if (PARTS.includes('live')) {
  for (let i = 0; i < 7; i++) await join(i);
  await sleep(300); bots.forEach((b) => b.c.send({ t: 'travel', to: 'school' })); await sleep(700);
  bots.forEach((b, i) => { b.p = [O[0] - 6 + i * 2, O[1] - 2, 0]; b.s.yaw = 0; });
  check('seven others are drawn with their bodies', await until((ids) => ids.every((id) => { const x = window.__P.look(id); return x && x.rig; }), bots.map((b) => b.id), 60000), await info());
  await sleep(1500); await shot('live_stand', [O[0], O[1] - 10, 2], [O[0], O[1] - 2, 1], { size: PHONE ? undefined : [WIDE, SMALL], note: 'seven others at the school' });
  // each at his own pace, a long lane each
  const pace = [['foot', 1.3], ['foot', 2.2], ['foot', 3.6], ['foot', 5], ['foot', 6.8], ['horse', 6], ['chariot', 8]];
  bots.forEach((b, i) => { b.p = [O[0] - 9 + i * 3.4, O[1] - 2, 0]; });
  await sleep(2500);
  bots.forEach((b, i) => { b.s.mv = pace[i][0]; const e = O[0] - 9 + i * 3.4, n = O[1] - 2, L = Math.min(24, pace[i][1] * 7), lap = { to: [e, n + L], v: pace[i][1] }; lap.then = { to: [e, n], v: pace[i][1], then: lap }; b.go = lap; });
  // measured on the straight, not at a turn: the best of several looks, two seconds apart
  const got = bots.map(() => []); const n0 = Date.now(); let pictured = false;
  while (Date.now() - n0 < 9000 * SLOW) {
    const L = await Promise.all(bots.map((b) => look(b.id))); L.forEach((x, i) => x && got[i].push(x));
    if (!pictured && Date.now() - n0 > 2300) { pictured = true; await shot('live_moving', [O[0] - 14, O[1] - 8, 3], [O[0] + 2, O[1] + 6, 1], { size: PHONE ? undefined : [WIDE, SMALL], fov: 55, note: 'walk, jog, run, sprint, a rider, a driver' }); }
    await sleep(250);
  }
  const want = [/walk/, /walk|run/, /run/, /run/, /sprint|run/];
  for (let i = 0; i < 5; i++) {
    const ok = got[i].filter((x) => Math.abs(x.speed - pace[i][1]) < pace[i][1] * 0.2), clip = ok.length && ok[ok.length - 1].clip, a = got[i][0], z = got[i][got[i].length - 1];
    const gone = z.slide.gone - a.slide.gone, steps = z.slide.steps - a.slide.steps;
    check(`on foot at ${pace[i][1]} m/s: the clip for it, and his steps cover the way he goes`, ok.length > 2 && want[i].test(clip) && Math.abs(steps / gone - 1) < 0.2, { clip, looks: ok.length, gone: Math.round(gone * 10) / 10, steps: Math.round(steps * 10) / 10 });
  }
  for (const i of [5, 6]) { const x = got[i].filter((q) => q.speed > pace[i][1] * 0.7).pop() || got[i][got[i].length - 1]; check(i === 5 ? 'a rider sits on a horse that moves with him' : 'a driver stands in a chariot with its horses, the wheels turn', x && x.mount && x.mount.kind === pace[i][0] && x.mount.beasts === (i === 5 ? 1 : 2) && x.mount.ridden && x.mount.gap < 0.6 && (i === 5 || x.mount.turn > 1), x && { speed: x.speed, mount: x.mount }); }
  // a real bout with this page's player: he strikes and is drawn striking; this hero falls and lies
  bots.forEach((b, i) => { b.go = null; b.s.mv = 'foot'; b.p = b.p; });
  const F = bots[0]; F.go = { to: [O[0] + 1.2, O[1] - 5], v: 5 }; await api('standAt', [O[0], O[1] - 5], [O[0] + 1.2, O[1] - 5]); await sleep(6000);
  F.go = null; F.s.w = 'sword'; F.s.dr = 1; F.s.yaw = Math.atan2(-1, 0);
  const me = made.id; await page.evaluate(() => { const w = window.__S.h.weapons; try { w.set ? w.set('sword') : 0; } catch { /* the bout asks only for a drawn weapon */ } });
  F.c.send({ t: 'duel', to: me, kind: 'sword' }); await until(() => !!window.__preview.sabha.state().ask, null, 8000); await api('answer', true);
  const on = await until(() => !!window.__preview.sabha.state().bout, null, 8000); check('a bout with one of them begins', on, (await api('state')).log.slice(-6));
  if (on) {
    const s0 = (await look(F.id)).strikes; let down = null, act = null;
    for (let i = 0; i < 60 && !down; i++) { F.c.send({ t: 'hit', target: me, kind: i % 3 ? 'light' : 'heavy' }); F.s.at = i % 3 ? 'cut' : 'chop'; await sleep(350); F.s.at = ''; act = act || (await look(F.id)).strike; await until(() => window.__S.me.st === 'down', null, 650 / SLOW); const s = await api('state'); if (s.me.st === 'down' || !s.bout) down = s.me; }
    const x = await look(F.id); check('his blows are drawn, one for one', x.strikes > s0 + 1 && !!act, { strikes: x.strikes - s0, act });
    await until(() => window.__P.ownK > 0.97, null, 3000); const own = await page.evaluate(() => ({ k: window.__P.ownK, rx: window.__S.h.hero.rig.root.rotation.x, st: window.__S.me.st }));
    check("this player's own hero lies when he is beaten", own.st !== 'down' ? !!down : own.k > 0.9 && own.rx < -1.4, own);
  }
  bots.forEach((b) => { b.p = null; });
}

// ---------------------------------------------------------------- the states: the server's word, given in its own form
await page.evaluate((K) => {
  const S = window.__S, net = S.net, snap = net.snap.bind(net), N = ['Bala', 'Chandra', 'Devika', 'Esha', 'Gopal', 'Hari', 'Indu', 'Lata', 'Madhu', 'Nala', 'Ojas', 'Priya'];
  window.__say = (e) => net.message({ t: 'ev', ...e });
  window.__world = null;
  net.snap = (m) => { const w = window.__world; if (!w) return snap(m); w.t0 ??= m.now; const t = (m.now - w.t0) / 1000;
    const ps = (w.ps ? new Function('t', 'now', 'O', 'return ' + w.ps)(t, m.now, w.O) : []); for (const r of ps) if (!net.players.has(r[0])) { const j = net.players.size; net.players.set(r[0], { id: r[0], name: N[j % N.length], kingdom: K[j % K.length], jaya: 0 }); }
    snap({ ...m, ps: m.ps.filter((r) => r[0] === net.id).map((r) => (window.__down ? r.with(10, 'down') : r)).concat(ps), bs: w.bs ? new Function('t', 'now', 'O', 'return ' + w.bs)(t, m.now, w.O) : [], th: w.th ? new Function('t', 'now', 'O', 'return ' + w.th)(t, m.now, w.O) : null }); };
  window.__set = (w) => { for (const [id] of [...net.buf]) if (id !== net.id && !(w && w.keep)) window.__say({ e: 'left', id }); window.__P.dropAll && window.__P.dropAll(); window.__world = w; window.__P.freeze = null; };
}, R.KINGDOMS.map((k) => k.id));
const world = (w) => page.evaluate((x) => window.__set(x), { ...w, O }), freeze = (k) => page.evaluate((x) => { window.__P.freeze = x; }, k);
const drawnAll = (ids) => until((L) => L.every((id) => { const x = window.__P.look(id); return x && x.rig; }), ids, 60000);
const front = (h = 1.7, d = 9.5) => [[O[0], O[1] - d, h], [O[0], O[1], 0.95]];

if (PARTS.includes('states')) {
  bots.forEach((b) => { clearInterval(b.timer); b.c.close(); }); bots.length = 0; await sleep(800);
  await api('standAt', [O[0] - 16, O[1] - 14], O); await sleep(500);
  const both = PHONE ? undefined : [WIDE, SMALL];
  // strikes: with each weapon, drawn back and at the moment they land
  const mv = [['fists', 'jab'], ['sword', 'cut'], ['sword', 'chop'], ['sword', 'thrust'], ['spear', 'thrust'], ['spear', 'sweep'], ['mace', 'chop'], ['mace', 'smash']];
  await world({ ps: `${JSON.stringify(mv)}.map(([w, m], i) => ['p' + i, O[0] - 6.3 + i * 1.8, O[1], 0, 0.6, 'foot', w, 1, 0, 100, 'ok', t > 1.5 ? m : ''])` });
  await drawnAll(mv.map((_, i) => 'p' + i)); await sleep(800); await freeze(0.38); await sleep(900);
  const st = await Promise.all(mv.map((_, i) => look('p' + i))); check('a strike with each weapon has its own move', st.filter((x) => x.strike).length >= 7 && new Set(st.map((x) => x.strike && x.strike.move)).size >= 4, st.map((x) => [x.weapon, x.strike && x.strike.move]));
  await shot('strikes_back', ...front(), { size: both, note: 'fists, sword x3, spear x2, mace x2: drawn back' });
  await freeze(0.64); await sleep(500); await shot('strikes_land', ...front(), { note: 'the same, landing' });
  // guard, crouch, bow, down, yielding, kneeling to nobody, a word with its gesture
  await world({ ps: `[['g1','foot','sword',1,1,'ok','',0],['g2','foot','spear',1,1,'ok','',0],['g3','foot','mace',1,1,'ok','',0],['g4','foot','sword',1,0,'ok','',1],['g5','foot','bow',1,0,'ok','bow',0],['g6','foot','sword',1,0,'down','',0],['g7','foot','sword',0,0,'ok','',0],['g8','foot','sword',1,0,'ok','roll',0]].map(([id, m, w, d, b, s, a, l], i) => [id, O[0] - 6.3 + i * 1.8, O[1], 0, 0.6, m, w, d, b, 100, s, i === 7 && t % 2 > 0.6 ? '' : a, l])` });
  await drawnAll(['g1', 'g8']); await sleep(1500); await page.evaluate(() => { window.__say({ e: 'said', id: 'g7', w: 'help' }); window.__say({ e: 'said', id: 'g1', w: 'ready' }); }); await sleep(700);
  const g = await Promise.all(['g1', 'g4', 'g6'].map(look)); check('the fallen lies, the one who crouches is lower', g[2].down > 0.9 && g[2].head[1] < 0.6 && g[1].head[1] < g[0].head[1] - 0.12, { guard: g[0].head, crouch: g[1].head, down: g[2].head });
  await shot('postures', ...front(), { size: both, note: 'guard x3, crouch, bow, fallen, a call for help, a roll' });
  await sleep(600); const tg = await tags(); check('names: none on another, none under a button or a box', tg.n >= 5 && !tg.over && !tg.under, tg);
  // this page's own hero beaten: he lies as the others lie (in the bout above he is up again before a slow page has drawn him)
  await page.evaluate(() => { window.__down = true; }); check("this player's own hero falls and lies", await until(() => window.__P.ownK > 0.97, null, 20000)); const mine = await page.evaluate(() => window.__S.myMetres());
  await shot('own_beaten', [mine[0] - 2.8, mine[1] - 3.6, 1.8], [mine[0], mine[1], 0.5], { note: 'the own hero lies' });
  await page.evaluate(() => { window.__down = false; }); check('he gets up again', await until(() => window.__P.ownK === 0 && window.__S.h.hero.rig.root.rotation.x === 0, null, 20000));
  // the bandits, all kinds and states
  await world({ bs: `[['b1','fight','man',''],['b2','fight','man','wind'],['b3','fight','torch',''],['b4','fight','chief',''],['b5','fight','chief','wind'],['b6','fight','man','stun'],['b7','yielded','man',''],['b8','bound','man',''],['b9','down','man','']].map(([id, s, k, a], i) => [id, O[0] - 7.2 + i * 1.8, O[1], 0, 0.5, 60, s, 0, k, a, a === 'wind' ? now - t * 1000 + Math.floor(t / 1.4) * 1400 : 0])` });
  await drawnAll(['b1', 'b5', 'b9']); await sleep(1500); await freeze(0.36); await sleep(900);
  const b = await Promise.all(['b1', 'b2', 'b3', 'b4', 'b7', 'b8', 'b9'].map(look));
  check('bandits: a torch in the hand of a torch man, the yielded kneels without his weapon, the fallen lies', b[2].weapon === 'torch' && !b[4].weapon && b[4].kneel > 0.9 && b[4].head[1] < b[0].head[1] - 0.35 && b[6].down > 0.9, b.map((x) => ({ w: x.weapon, kneel: x.kneel, down: x.down, head: x.head[1] })));
  await shot('bandits', ...front(1.7, 10.5), { size: both, note: 'fights, winds up, torch, chief on guard, chief winds up, staggers, yielded, bound, down' });
  await shot('bandits_near', [O[0] - 4.2, O[1] - 4.2, 1.6], [O[0] - 3.6, O[1], 1], { note: 'near' });
  // riders and drivers at each pace
  await world({ ps: `[['r1','horse',0],['r2','horse',1.6],['r3','horse',4],['r4','horse',10],['r5','chariot',0],['r6','chariot',7]].map(([id, m, v], i) => { const L = Math.max(1, v * 6), k = (t * v) % (2 * L), n = k < L ? k : 2 * L - k; return [id, O[0] - 9 + i * 3.6, O[1] + (v ? n : 0), 0, v ? (k < L ? Math.PI : 0) : 0.4, m, 'sword', 0, 0, 100, 'ok', '']; })` });
  await drawnAll(['r1', 'r6']); await sleep(3500);
  const r = await Promise.all(['r1', 'r2', 'r3', 'r4', 'r5', 'r6'].map(look)); check('every rider and driver has his animals', r.every((x, i) => x.mount && x.mount.beasts === (i < 4 ? 1 : 2)), r.map((x) => x.mount && [x.mount.kind, x.mount.beasts]));
  await shot('riders', [O[0] - 13, O[1] - 7, 2.4], [O[0] - 2, O[1] + 3, 1.2], { size: both, fov: 50, note: 'horses standing, walking, trotting, galloping; chariots' });
  await shot('rider_near', [O[0] - 11.4, O[1] - 3.6, 1.8], [O[0] - 9, O[1], 1.3], { note: 'a rider near' });
  await shot('chariot_near', [O[0] + 1.2, O[1] - 5.2, 2], [O[0] + 5.4, O[1] + 0.3, 1.1], { note: 'a chariot near' });
  // the carts of the escort, with bandits about
  await world({ th: `[O[0] - 6 + t * 1.1, O[1], 120, 'cart']`, bs: `[['c1','fight','torch',''],['c2','fight','man','']].map(([id, s, k, a], i) => [id, O[0] - 1 + i * 2 + t * 1.1, O[1] + 5, 0, 3.1, 60, s, 0, k, a, 0])` });
  await until(() => { const c = window.__P.info().cart; return c && c.beasts === 2; }, null, 30000); await sleep(2000);
  const c0 = await info(); await sleep(1200); const c1 = await info(); check('the cart has two bullocks and a carter, and its wheels turn with the way it goes', c0.cart && c0.cart.beasts === 2 && c0.cart.man && c1.cart.turn > c0.cart.turn + 0.3, { a: c0.cart, b: c1.cart });
  await shot('cart', async () => { const [e, n] = (await info()).cart.at; return [[e + 6, n - 7.5, 2.4], [e + 2.2, n, 1]]; }, null, { size: both || [SMALL], note: 'the cart of the escort, the carter afraid' });
  // the store: whole, then burning
  for (const [k, hp] of [['store', 200], ['store_burns', 12]]) { await world({ th: `[O[0], O[1], ${hp}, 'store']`, bs: `[['d1','fight','torch','']].map(([id, s, k, a], i) => [id, O[0] - 4, O[1] - 2, 0, 1.5, 60, s, 0, k, a, 0])` }); await sleep(k === 'store' ? 2500 : 4000); await shot(k, [O[0] - 6, O[1] - 12, 2.2], [O[0], O[1], 2.9], { size: both, note: `the grain store, prana ${hp}` }); }
  if (process.env.LOOK_AT2) console.log(JSON.stringify(await page.evaluate(process.env.LOOK_AT2)));
  const sto = await info(); check('a store near its end smokes and burns', sto.store && sto.store.fire > 0.3 && sto.store.smoke > 0.5, sto.store);
  // the bird as an archer sees it from the line; the ring; the race course
  await world({}); await sleep(6000); await api('travel', 'arena'); await sleep(1500); await ground(V.arena.bird); await sleep(2500); await page.evaluate((me) => { window.__S.arch = { phase: 'run', ents: [me], score: 0, left: 5, done: 4 }; }, made.id); await sleep(1500);
  const L = V.arena.line, B = V.arena.bird; await shot('bird', [L[0], B[1] - R.ARCHERY.lineM, 1.6], [B[0], B[1], 3], { size: both, fov: 40, note: 'the bird on its pole, from the line' });
  await shot('bird_near', [B[0] - 2, B[1] - 6, 3], [B[0], B[1], 3.6], { note: 'the bird near' });
  await page.evaluate(() => { window.__S.arch = null; }); await sleep(9000); await api('travel', 'school'); await sleep(2500); await api('standAt', [O[0] - 16, O[1] - 14], O); await sleep(1500);
  await page.evaluate(([o, r]) => { const S = window.__S; S.bout = { id: 'x', foe: 'w1', kind: 'fists', ring: { at: o, r }, wins: {}, n: 1 }; }, [O, R.RING.r]);
  await world({ ps: `[['w1', 0.8, 0], ['w2', -4, 6], ['w3', 1.5, 7], ['w4', 5, 6.2]].map(([id, e, n], i) => [id, O[0] + e, O[1] + n, 0, 0, 'foot', 'fists', i ? 0 : 1, 0, 100, 'ok', ''])` }); await drawnAll(['w1', 'w4']); await sleep(1200);
  await shot('ring', [O[0] - 3, O[1] - 10, 3], [O[0], O[1], 0.6], { size: both, note: 'the wrestling ring, the foe marked' });
  await page.evaluate(() => { window.__S.bout = null; });
  // (the arena road: the page has to be there, the ground is loaded about the player)
  const A0 = V.race.start; await page.evaluate((x) => { window.__world = null; window.__S.race = { phase: 'run', ents: x, order: [], t0: Date.now() }; }, [made.id]);
  await sleep(10500); await api('travel', 'race'); await sleep(1500); const road = await ground(A0, 20000); await sleep(4000 * SLOW);          // (a phone pack may be without the race's tile)
  await shot('course_start', [A0[0], A0[1] + 12, 2.6], [A0[0], A0[1] - 40, 1.5], { size: both, fov: 55, note: 'the start of the race, the turning post far down the lane' });
  const P0 = V.race.post; await page.evaluate((q) => window.__preview.sabha.standAt([q[0], q[1] + 60], q), P0); await sleep(3000);
  await shot('course_turn', [P0[0] - 3, P0[1] + 45, 2.4], [P0[0], P0[1], 3], { size: both, fov: 50, note: 'the turning post' });
  const crs = (await info()).course; check('the course is set out: line, flags, all placed', crs && (crs.line || !road) && crs.placed === crs.of, { ...crs, road });
  await page.evaluate(() => { window.__S.race = null; }); await sleep(300); await page.evaluate(() => { window.__preview.game._game.camOverride = null; });
}

if (PARTS.includes('leak')) {
  // the renderer's own count of what lies in the graphics memory, after a round that has loaded everything
  const count = () => page.evaluate(async () => { const i = window.__preview.gpu(); return { geometries: i.geometries, textures: i.textures, nodes: window.__P.info().nodes, people: window.__P.info().people }; });
  const at = await page.evaluate(() => window.__S.myMetres()), round = async (n) => {
    await page.evaluate(([o]) => window.__set({ O: o, ps: "[0,1,2,3,4,5,6].map((i) => ['q' + i, O[0] - 6 + i * 2, O[1] + 7, 0, 0, i === 5 ? 'horse' : i === 6 ? 'chariot' : 'foot', ['sword','spear','mace','bow'][i % 4], 1, 0, 100, i === 4 ? 'down' : 'ok', ''])", bs: "[0,1,2,3].map((i) => ['z' + i, O[0] - 3 + i * 2, O[1] + 10, 0, 0, 60, ['fight','yielded','bound','down'][i], 0, ['man','torch','chief','man'][i], '', 0])" }), [at]);
    await drawnAll(['q0', 'q5', 'q6', 'z0']); await sleep(120); if (n % 6 === 0) { await page.evaluate(() => window.__preview.draw(1)); await until(() => window.__preview.drawLeft === 0); } await page.evaluate(() => window.__set({})); await sleep(60);
  };
  const settle = async () => { await sleep(700); await page.evaluate(() => { window.__P.clear(); window.__preview.draw(1); }); await until(() => window.__preview.drawLeft === 0); await sleep(500); return count(); };
  for (let i = 0; i < 3; i++) await round(0);
  const a = await settle(); for (let i = 0; i < 30; i++) await round(i); const b = await settle();
  check('30 times joined and left: nothing is left behind', b.geometries <= a.geometries + 6 && b.textures <= a.textures + 3 && b.nodes <= a.nodes + 4, { before: a, after: b });
}
await done();
