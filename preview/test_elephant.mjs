// Riding an elephant on the real page (src/game/player/elephant.js; the rules alone are in test_elephant_rules.mjs):
//   mount   he stands with his keeper; the button; the climb; the seat; walk; stop; the way down to free ground
//   feet    a foot on the ground stays where it is at every speed and in a turn; the body on sloping ground
//   charge  the warning first, the charge, a foe thrown and hurt, a peaceful man trampled (Dharma, crime), herds run
//   mood    fire: warning, calm, bolting; pressed too hard he refuses; a wall stops him
//   place   the real places are found by the ground's height, nobody appears in the picture, the mark on the map
//   rules   no elephant in a room with others; a mission sets him down; the hero's own horse is his again; a teleport
//   hud     640x360 and 800x360, English and Hindi: no button over another, 12 words a line at most
//   node preview/test_elephant.mjs   (after: npm run build)    ELEPHANT_PARTS=mount,feet ...
// Until the pack's manifest has the model it is lent from ELEPHANT_MODELS (a folder of models with its catalogue.json).
// The hero is moved by the page's own functions with a fixed step, so a slow machine sees the same ride as a fast one.
// Writes preview/out/elephant/*.png and <part>.json; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'elephant'); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.ELEPHANT_PARTS || 'mount,feet,charge,mood,place,rules,hud').split(','), SLOW = process.env.CI ? 3 : 1;
const MODELS = process.env.ELEPHANT_MODELS || '/home/user/helpers/animal_models', FIELD = (process.env.ELEPHANT_AT || '9.35,10.45').split(',').map(Number);
const own = fs.existsSync(path.join(MODELS, 'catalogue.json')) ? JSON.parse(fs.readFileSync(path.join(MODELS, 'catalogue.json'))).animals : [];
let failed = 0; const report = { started: new Date().toISOString(), parts: PARTS, checks: [], errors: [] };
const check = (what, ok, d) => { report.checks.push({ what, ok: !!ok, d }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 700) : ''}`); };
const info = (what, d) => console.log(`INFO ${what} ${JSON.stringify(d).slice(0, 1500)}`);
const server = await serve(Number(process.env.PORT || 0)), base = `http://127.0.0.1:${server.address().port}`;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function open(query = '', W = 800) {
  const ctx = await browser.newContext({ viewport: { width: W, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await ctx.newPage(); page.setDefaultTimeout(240000 * SLOW);
  page.on('pageerror', (e) => { report.errors.push(String((e && e.stack) || e)); console.log('PAGE ERROR ' + ((e && e.stack) || e)); });
  await page.route(/assets\/manifest\.json/, async (route) => {
    const r = await route.fetch(), m = await r.json(), A = m.life && m.life.animals; delete m.content;       // (the app's list of files still to come: here they are all on the disk)
    if (A) for (const a of own) if (/^elephant/.test(a.id) && !A.catalogue.some((x) => x.id === a.id)) A.catalogue.push({ id: a.id, clips: a.clips });
    await route.fulfill({ response: r, json: m });
  });
  await page.route(/\/animals\/elephant[a-z_]*\.glb/, (route) => { const f = path.join(MODELS, route.request().url().split('/').pop().split('?')[0]); return fs.existsSync(f) ? route.fulfill({ path: f, contentType: 'model/gltf-binary' }) : route.continue(); });
  const t0 = Date.now(); await page.goto(`${base}/?q=phone&title=0&events=0&dynres=0&wild=0&rides=0&elephant=1${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a), P = { page, ctx, E, W };
  P.frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  P.S = () => E(() => window.__preview.hero.elephant.state());
  P.go = (x, y, deg = 0) => E(([a, b, d]) => { const v = window.__preview; v.teleportKm(a, b); const s = v.hero._h.state; s.camYaw = s.yaw = Math.PI - (d * Math.PI) / 180; s.camPitch = -0.16; }, [x, y, deg]);
  // the ride: seconds of the page's own steps with keys held (`hold`), pressed once (`press`), and the stick (`dir`: radians)
  P.ride = (secs, o = {}) => E(([T, q]) => {
    const h = window.__preview.hero._h, e = h.elephants, g = h.game, I = h.input; const dt = 1 / 30, out = [], keys = h.c.keys; window.step = true; for (const k of q.hold || []) { keys.add(k); I.key({ code: k }, true); }
    const drive = h.mount.drive; if (q.dir !== undefined) { const orig = h.mount.drive; h.mount.drive = (d, s) => orig(d, { ...s, dir: { x: Math.sin(q.dir), z: Math.cos(q.dir) }, mag: 1, hold: true, turn: 0 }); }
    if (q.press) for (const k of q.press) I.key({ code: k }, true);
    for (let t = 0; t < T; t += dt) {
      h.move(dt); if (q.people) g.update(dt); h.update(dt); if (q.press && t === 0) for (const k of q.press) I.key({ code: k }, false);
      if (q.every && Math.floor((t + dt) / q.every) > Math.floor(t / q.every)) { const E = e.E, R = E && E.R; out.push([+(t + dt).toFixed(2), R ? R.mode : null, R ? +E.x.v.toFixed(2) : null, R ? +R.stamina.toFixed(1) : null, R ? +R.fear.toFixed(1) : null]); }
    }
    for (const k of q.hold || []) { keys.delete(k); I.key({ code: k }, false); } h.mount.drive = drive; window.step = false; return out;
  }, [secs, o]);
  P.shot = async (name) => { await P.frames(2); await page.screenshot({ path: path.join(OUT, `${name}.png`), timeout: 300000 }); };
  // the camera where it would be after a moment (a still picture on a slow machine)
  P.settle = () => E(() => { const h = window.__preview.hero._h; for (let i = 0; i < 40; i++) h.elephants.camera(0.05); });
  P.look = (yaw, pitch = -0.12) => E(([y, p]) => { const h = window.__preview.hero._h; h.state.camYaw = h.elephants.E.x.yaw + y; h.state.camPitch = p; h.view.lookT = 0; }, [yaw, pitch]);
  P.on = async () => { await E(() => window.__preview.hero.elephant.beside(1)); await P.ride(0.1); await P.ride(0.05, { press: ['KeyF'] }); await P.ride(2.7); };
  const err = await E(() => window.__preview.errors.slice()); if (err.length) check('the page loaded', false, err);
  await E(() => { const g = window.__preview.game._game; if (g.runner.busy && g.runner.abort) g.runner.abort('test'); const h = window.__preview.hero._h; h.elephants.placeT = 1e9;
    // the hero stands still between the steps of ride(): the page draws, but his time does not run (window.go: it runs)
    for (const k of ['move', 'update']) { const f = h[k].bind(h); h[k] = (dt, r) => f(window.go || window.step ? dt : 0, r); } }); console.log(`  open in ${Date.now() - t0} ms`); return P;
}
const field = async (P, deg = 0) => { await P.go(...FIELD, deg); await P.frames(3); const ok = await P.E(() => window.__preview.hero.elephant.put()); if (!ok) check('the elephant is there', false, await P.S()); return ok; };
const buttons = () => [...document.querySelectorAll('.hc-touch button, .hc-touch .hc-b, .hc-touch [data-hc]')].filter((b) => { const s = getComputedStyle(b), r = b.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0.05 && r.width > 8; }).map((b) => { const r = b.getBoundingClientRect(); return { t: (b.textContent || b.getAttribute('aria-label') || '').trim(), x: r.left, y: r.top, w: r.width, h: r.height, wide: b.scrollWidth - b.clientWidth }; });

const RUN = {
  async mount() {
    const P = await open(); await field(P); await P.E(() => window.__preview.hero.elephant.beside(1)); await P.frames(12);
    let s = await P.S(); check('he stands there with his keeper', s.there && s.keeper && s.keeper.loaded && s.near, s); await P.look(-2.3); await P.shot('stand');
    const pr = await P.E(() => { const h = window.__preview.hero._h; return { act: h.contextAction(), L: buttonsOf(h) }; function buttonsOf(x) { return x.ui.meaning; } }); check('the button says so', pr.act === 'ride_elephant', pr);
    await P.ride(0.05, { press: ['KeyF'] }); s = await P.S(); check('F: he begins to climb', s.on && s.climb !== null, s);
    for (const [t, n] of [[0.85, 'climb1'], [0.55, 'climb2'], [0.6, 'climb3']]) { await P.ride(t); await P.look(-2.0, -0.05); await P.shot(n); }
    await P.ride(0.8); s = await P.S(); const seat = await P.E(() => { const h = window.__preview.hero._h, e = h.elephants, p = e.E.B.seat.getWorldPosition(h.state.pos.clone()); const o = h.hero.obj.position; return { d: +Math.hypot(p.x - o.x, p.z - o.z).toFixed(3), up: +(p.y - o.y).toFixed(2), rig: h.hero.rig.height, ctx: h.ctxNow, horse: h.mount.riding, own: !!h.mount.horse.elephant }; });
    check('he sits on the neck, his hips on the seat', s.on && s.climb === null && seat.d < 0.12 && Math.abs(seat.up - seat.rig * 0.53) < 0.1, { s, seat }); await P.settle(); await P.look(0.6); await P.shot('seat'); await P.look(1.5, 0); await P.shot('seat_side'); await P.look(2.9, -0.05); await P.shot('seat_front');
    const w = await P.ride(5, { press: ['KeyW'], every: 0.5 }); s = await P.S(); check('W: he sets off slowly and walks at 1.6 m/s', w[0][2] < 0.8 && Math.abs(s.speed - 1.6) < 0.25, w.map((x) => x[2])); await P.settle(); await P.look(0.5); await P.shot('walk');
    await P.ride(5, { press: ['KeyW'] }); s = await P.S(); check('again: a fast walk', s.gait === 2 && s.speed > 3.3, s); await P.look(1.1); await P.shot('fast');
    // off: he stops first, then the hero climbs down beside him
    await P.ride(0.05, { press: ['KeyF'] }); s = await P.S(); check('F while he walks: first he comes to a stand', s.on && s.climb === null, s); const st = await P.ride(4, { every: 0.25 }); await P.ride(2.5); s = await P.S(); const at = await P.E(() => { const h = window.__preview.hero._h, p = h.state.pos; return { y: +(p.y - h.world.heightAt(p, false)).toFixed(2), wall: !!h.bumpInto(p), riding: h.mount.riding, horse: !!h.mount.horse }; });
    check('then he is down on free ground beside him', !s.on && s.dist > 1 && s.dist < 3.2 && Math.abs(at.y) < 0.1 && !at.wall && !at.riding && !at.horse, { s: { on: s.on, dist: s.dist, log: s.log }, at, st: st.map((x) => x[2]) }); await P.shot('down');
    await P.ctx.close();
  },
  async feet() {
    const P = await open(); await field(P); await P.on(); const res = {};
    // a foot low down for three steps in a row must not move over the ground
    const slide = (secs, dir) => P.E(([T, turn]) => { const h = window.__preview.hero._h, e = window.__preview.hero.elephant, dt = 1 / 60; window.step = true; let prev = null; const out = []; for (let t = 0; t < T; t += dt) { const orig = h.mount.drive; if (turn) h.mount.drive = (d, s) => orig(d, { ...s, turn }); h.move(dt); h.update(dt); h.mount.drive = orig; const f = e.feet(); if (prev) for (const n in f) { if (f[n][1] < prev.low[n] + 0.02 && prev.f[n][1] < prev.low[n] + 0.02) out.push(Math.hypot(f[n][0] - prev.f[n][0], f[n][2] - prev.f[n][2]) / dt); } const low = {}; for (const n in f) low[n] = prev ? Math.min(prev.low[n] + 0.002, f[n][1]) : f[n][1]; prev = { f, low }; } window.step = false; out.sort((a, b) => a - b); return { mid: +(out[out.length >> 1] || 0).toFixed(2), p90: +(out[Math.floor(out.length * 0.9)] || 0).toFixed(2), n: out.length, v: +e.state().speed, yaw: e.state().yaw }; }, [secs, dir]);
    await P.ride(4, { press: ['KeyW'] }); res.walk = await slide(3, 0); await P.ride(3, { press: ['KeyW'] }); res.fast = await slide(2, 0); res.turn = await slide(2.5, 1); await P.E(() => { const R = window.__preview.hero._h.elephants.E.R; R.gait = 3; R.mode = 'charge'; }); await P.ride(1.2); res.charge = await slide(1.6, 0);
    check('a foot on the ground stands still: under a fifth of his speed at every gait', ['walk', 'fast', 'turn', 'charge'].every((k) => res[k].n > 10 && res[k].mid < res[k].v * 0.2 + 0.05), res);
    // land that slopes and rolls (the page's ground is nearly flat, so the test bends what heightAt answers): the body
    // lies along it, the feet neither float nor sink, uphill he is slower
    await P.E(() => { const h = window.__preview.hero._h, w = h.world, H = w.heightAt.bind(w), E = h.elephants.E, o = E.x.pos.clone(); w.heightAt = (p, t) => { const y = H(p, t); return y === null ? null : y + 0.2 * (p.x - o.x) + 0.7 * Math.sin((p.z - o.z) / 8); }; E.R.stop(); E.R.fear = 0; E.R.uneasy = false; });
    await P.ride(4, { dir: Math.PI / 2 }); await P.ride(4, { press: ['KeyW'], dir: Math.PI / 2 }); const up = (await P.S()).speed, worst = []; for (let i = 0; i < 6; i++) { await P.ride(1.1, { dir: Math.PI / 2 + i * 0.5 }); worst.push(await P.E(() => { const E = window.__preview.hero._h.elephants.E; return { low: +Math.min(...Object.values(window.__preview.hero.elephant.feet()).map((v) => v[1])).toFixed(2), pitch: +E.pitch.toFixed(2), roll: +E.roll.toFixed(2) }; })); }
    await P.ride(0.1, { press: ['KeyS'] }); await P.ride(0.1, { press: ['KeyS'] }); await P.ride(4); const f = await P.E(() => Object.values(window.__preview.hero.elephant.feet()).map((v) => +v[1].toFixed(2)));
    check('on rolling land he lies along it: no foot floats or sinks (a foot bone is 0.2 m up)', worst.every((x) => Math.abs(x.low - 0.2) < 0.14) && f.every((x) => Math.abs(x - 0.2) < 0.14) && worst.some((x) => Math.abs(x.pitch) > 0.1), { worst, f }); check('uphill he is slower', up > 1.6 && up < 4.0, up); report.feet = res; await P.ctx.close();
  },
  async charge() {
    const P = await open('&townlife=0'); await field(P); await P.on(); await P.ride(3, { press: ['KeyW'] }); await P.ride(3.5, { press: ['KeyW'] });
    const n0 = await P.E(() => { const v = window.__preview, h = v.hero._h, g = h.game; window.crimes = []; g.bus.on('Crime', (e) => window.crimes.push(e.kind)); window.stirs = 0; g.bus.on('Commotion', () => window.stirs++); return h.dharma(); });
    // a robber and a peaceful man stand in his way
    await P.E(() => { const v = window.__preview, h = v.hero._h, g = h.game, x = h.elephants.E.x, f = (d, s = 0) => x.pos.clone().add({ x: Math.sin(x.yaw) * d + Math.cos(x.yaw) * s, y: 0, z: Math.cos(x.yaw) * d - Math.sin(x.yaw) * s }); const id = v.hero.spawnFoe(4), n = g.npcs.get(id); n.task = null; const p = f(40, 9); p.y = h.world.heightAt(p, false); g.placeNpc(n, p.sub(g.root.position)); n.speed = 0; window.foe = n; window.ahead = f; const w = h.walkers()[0]; if (w) { const q = f(26, -0.2); q.y = h.world.heightAt(q, false); w.obj.position.copy(q); w.busy = true; window.man = w; }
      // cattle graze 9 m beside his way (put into the tile's list of animals)
      window.herd = []; const e = h.world.tileAt(...Object.values(h.world.toWorldKm(x.pos))); for (const [id, d, s] of [['cow', 10, 9], ['goat', 14, -9], ['cow', 18, 10]]) { const q = f(d, s), t = { type: 'animal', id, pos: [q.x - e.group.position.x, -(q.z - e.group.position.z)], z: h.world.heightAt(q, false) - e.group.position.y, rot: 0 }; e.place.life = e.place.life || []; window.herd.push({ key: e.tile.id + ':' + e.place.life.length, x: q.x, z: q.z }); e.place.life.push(t); } h.world.animals.update(h.world, x.pos); });
    await P.ride(0.05, { press: ['KeyW'] }); let s = await P.S(); check('Charge: a warning first', s.mode === 'wind', s); await P.ride(0.7); await P.settle(); await P.look(2.6, -0.05); await P.shot('warning');
    const c = await P.ride(1.9, { every: 0.2 }); s = await P.S(); check('then he charges, faster than any man runs', s.mode === 'charge' && s.speed > 4.8, c); await P.look(0.35, -0.14); await P.shot('charge');
    await P.E(() => { const h = window.__preview.hero._h, g = h.game, n = window.foe, p = window.ahead(4.2, 0.25); p.y = h.world.heightAt(p, false); g.placeNpc(n, p.sub(g.root.position)); n.task = 'fight_player'; }); await P.ride(0.62); const dust = await P.E(() => { const G = window.__preview.hero._h.game.guide; const g = G && G.ground; return g ? g.puffs.filter((p) => p.age < 1).length : 'none'; }); await P.shot('charge_hit'); await P.ride(2.9); s = await P.S();
    const r = await P.E(() => { const h = window.__preview.hero._h; return { foe: { hp: window.foe.hp, d: +Math.hypot(h.game.sceneOf(window.foe.pos).x - h.elephants.E.x.pos.x, h.game.sceneOf(window.foe.pos).z - h.elephants.E.x.pos.z).toFixed(1) }, man: window.man && { down: !!window.man.down, rot: +window.man.obj.rotation.z.toFixed(2) }, crimes: window.crimes, stirs: window.stirs, dharma: h.dharma(), last: h.game.campaign && h.game.campaign.lastReason, line: h.game.hub.log && null }; });
    check('the robber is thrown aside and badly hurt', r.foe.hp <= 45, { ...r.foe, hits: s.hits }); check('the peaceful man lies on the ground: a crime, and Dharma is lost', r.man && r.man.down && r.crimes.includes('down_person') && r.dharma < n0, { ...r, before: n0 }); check('his feet throw up dust', dust > 3, dust); check('people heard him coming', r.stirs >= 2, r.stirs); await P.look(2.9, -0.1); await P.shot('after');
    const t = await P.ride(16, { every: 1 }); s = await P.S(); check('the charge tires him and he slows by himself', s.mode === 'free' && s.stamina < 40, t.map((x) => [x[1], x[2], x[3]])); check('the keeper is angry', await P.E(() => performance.now() / 1000 - window.__preview.hero._h.elephants.angryAt < 60), s.log);
    // the trunk: a second robber stands before him
    await P.E(() => { const v = window.__preview, h = v.hero._h, R = h.elephants.E.R; R.stop(); R.fear = 0; R.uneasy = false; }); await P.ride(3); await P.E(() => { const v = window.__preview, h = v.hero._h, g = h.game, n = g.npcs.get(v.hero.spawnFoe(4)), p = window.ahead(3.3, 0.5); p.y = h.world.heightAt(p, false); g.placeNpc(n, p.sub(g.root.position)); n.task = 'fight_player'; window.foe2 = n; h.melee.light(); }); await P.ride(0.3); await P.look(1.9, -0.05); await P.shot('swing1'); await P.ride(0.25); await P.shot('swing2'); await P.ride(1); const f2 = await P.E(() => window.foe2.hp); check('the trunk throws a man who stands before him', f2 > 50 && f2 < 80, { hp: f2, hits: (await P.S()).hits.slice(-1) });
    const run = await P.E(() => window.herd.map((k) => { const a = window.__preview.hero._h.world.animals.live.get(k.key); return a ? +Math.hypot(a.o.position.x - k.x, a.o.position.z - k.z).toFixed(1) : null; })); check('cattle near his way ran off', run.filter((d) => d > 3).length >= 2, run);
    await P.ctx.close();
  },
  async mood() {
    const P = await open('&townlife=0'); await field(P); await P.on(); await P.ride(4, { press: ['KeyW'] });
    const fire = (d) => P.E((k) => { const e = window.__preview.hero._h.elephants, x = e.E.x; const p = x.pos.clone(); p.x += Math.sin(x.yaw) * k; p.z += Math.cos(x.yaw) * k; e.testFires = [p]; }, d);
    await fire(5); await P.ride(0.05); const a = await P.ride(3.6, { every: 0.3 }); let s = await P.S(); check('fire ahead: he stops before it, he is afraid, and says so', s.speed === 0 && s.log.includes('balk') && s.uneasy || s.mode === 'bolt', { a, log: s.log }); await P.look(2.6, -0.05); await P.shot('afraid');
    await P.E(() => { window.__preview.hero._h.elephants.testFires = []; }); if ((await P.S()).mode !== 'bolt') { await P.ride(1.3, { press: ['Space'] }); await P.look(1.4, 0.02); await P.ride(1.2, { press: ['Space'] }); await P.ride(0.3); await P.shot('calm'); await P.ride(1.5); s = await P.S(); check('a calm hand: he settles', !s.uneasy && s.fear < 40, s); }
    // nothing done about it: he bolts away from the fire, then stands
    await P.E(() => { const R = window.__preview.hero._h.elephants.E.R; R.fear = 60; }); await P.ride(1); await fire(2.5); const y0 = (await P.S()).yaw; const b = await P.ride(4.5, { every: 0.25 }); s = await P.S(); check('left in it he bolts', s.log.includes('bolt'), { b: b.slice(-8), y0, yaw: s.yaw }); await P.look(0.5); await P.shot('bolt'); await P.E(() => { window.__preview.hero._h.elephants.testFires = []; }); await P.ride(8); s = await P.S(); check('and after some seconds he stands and listens again', s.mode === 'free' && s.speed === 0 && s.log.includes('spent'), s);
    // pressed too hard
    await P.E(() => { const R = window.__preview.hero._h.elephants.E.R; R.fear = 0; R.uneasy = false; R.stamina = 5; }); await P.ride(1, { press: ['KeyW'] }); await P.ride(3, { press: ['KeyW'] }); for (let i = 0; i < 3; i++) await P.ride(0.4, { press: ['KeyW'] }); s = await P.S(); check('tired and pressed three times: he will not go', s.mode === 'refuse', s); await P.ride(1.5); await P.look(2.8, -0.02); await P.shot('refuse');
    await P.ctx.close();
  },
  async place() {
    const P = await open('&townlife=0'); const out = [];
    await P.E(() => { window.go = true; }); for (const [id, x, y] of [['loc_hastina_ghat', 9.75, 9.0], ['loc_banyan_road_cutting', 8.3, 9.5]]) {
      await P.E(() => { const e = window.__preview.hero._h.elephants; e.remove(); e.placeT = 0; }); await P.go(x, y - 0.12, 180); await P.frames(5); let s;
      for (let i = 0; i < 60; i++) { await P.frames(3); s = await P.E(() => { const h = window.__preview.hero._h, r = window.__preview.game._game.runner; if (r.busy && r.abort) r.abort('test'); const q = window.__preview.hero.elephant.state(); if (q.there) h.elephants.placeT = 1e9; return q; }); if (s.there || s.no.includes(id)) break; }
      const look = await P.E(() => { const h = window.__preview.hero._h, E = h.elephants.E; if (!E) return null; const w = h.world, x = E.x, hs = []; for (let k = 0; k < 8; k++) { const p = x.pos.clone(); p.x += Math.cos(k * 0.785) * 3; p.z += Math.sin(k * 0.785) * 3; hs.push(+(w.heightAt(p, false) - x.pos.y).toFixed(2)); } return { off: +(x.pos.y - w.heightAt(x.pos, false)).toFixed(2), hs, tree: !!h.treeAt(x.pos, 2), water: h.moves.waterDepth(x.pos), blip: !!(h.game.hud.blips && (h.game.hud.blips.get ? h.game.hud.blips.get('elephant') : h.game.hud.blips.elephant)) }; });
      out.push({ id, there: s.there, dist: s.dist, look, log: s.log }); if (s.there) { await P.E(() => { const h = window.__preview.hero._h, x = h.elephants.E.x, p = x.pos.clone(); p.x += Math.sin(x.yaw + 0.8) * 9; p.z += Math.cos(x.yaw + 0.8) * 9; const q = h.freeSpot(p, 6, 0.4); h.state.pos.copy(q); h.state.yaw = h.state.camYaw = Math.atan2(x.pos.x - q.x, x.pos.z - q.z); h.state.camPitch = -0.12; }); await P.frames(14); await P.shot('place_' + id.slice(4)); }
    }
    check('he is found at the open places, on the ground, off trees and water', out.every((o) => o.there && Math.abs(o.look.off) < 0.05 && !o.look.tree && o.look.water === 0 && Math.max(...o.look.hs.map(Math.abs)) < 1.3), out); check('not one appeared before his eyes', out.every((o) => !o.there || o.dist > 20), out.map((o) => o.dist));
    // a ride there and back: he goes far, the keeper follows
    await P.ctx.close();
  },
  async rules() {
    const P = await open('&townlife=0'); await field(P); await P.E(() => window.__preview.hero.elephant.beside(1)); await P.ride(0.1);
    await P.E(() => { const g = window.__preview.hero._h.game; window.keep = g.sabha; g.sabha = { on: true }; }); await P.ride(0.05, { press: ['KeyF'] }); let s = await P.S(); check('in a room with others: only a line that says no', !s.on && s.log.includes('ele_room'), { log: s.log, toast: await P.E(() => window.__preview.hero._h.lastToast) }); await P.shot('room'); await P.E(() => { window.__preview.hero._h.game.sabha = window.keep; });
    // his own horse waits meanwhile
    await P.E(async () => { const h = window.__preview.hero._h; await h.mount.spawnHorse(); const x = h.mount.horse, e = h.elephants.E.x; x.pos.copy(e.pos); x.pos.x += 9; x.state = 'waiting'; window.own = x; }); await P.on(); s = await P.S(); check('riding the elephant his own horse waits', s.on && await P.E(() => window.__preview.hero._h.elephants.stash === window.own && window.own.state === 'waiting'), s);
    // a room opens under him; a mission starts
    await P.E(() => { const g = window.__preview.hero._h.game; g.sabha = { on: true }; }); await P.ride(0.1); s = await P.S(); check('a room opens: he is set down', !s.on && await P.E(() => window.__preview.hero._h.mount.horse === window.own && !window.__preview.hero._h.mount.riding), s); await P.E(() => { window.__preview.hero._h.game.sabha = window.keep; });
    await P.on(); s = await P.S(); const on1 = s.on; await P.E(() => { window.__preview.hero._h.game.bus.emit('MissionStarted', { mission: 'x' }); }); await P.ride(0.1); s = await P.S(); check('a mission starts: he is set down', on1 && !s.on, { on1, log: s.log });
    // a journey while he sits up there: the hero is where it took him, not back on the elephant
    await P.on(); await P.ride(0.2); const j = await P.E(() => { const h = window.__preview.hero._h, p = h.state.pos; const y = h.world.heightAt(p, false); p.x += 60; p.y = h.world.heightAt(p, false) ?? y; window.there = p.clone(); return true; }); await P.ride(0.3); s = await P.S(); check('taken somewhere else, he is there and on his feet', j && !s.on && await P.E(() => window.__preview.hero._h.state.pos.distanceTo(window.there) < 1), s.log.slice(-3));
    // left behind, the keeper comes for him
    await P.E(() => { const h = window.__preview.hero._h, E = h.elephants.E; E.left = true; E.leftT = 0; const n = E.keeper, g = h.game, p = E.x.pos.clone(); h.state.pos.copy(p).setZ(p.z + 4); p.x += 9; p.z += 5; const q = h.freeSpot(p, 4, 0.4); g.placeNpc(n, q.sub(g.root.position)); }); await P.ride(12, { people: true }); s = await P.S(); check('left, his keeper comes and takes him back', !s.left && s.log.some((x) => /s_ele_/.test(x)), s);
    // after a trampling he does not lend him
    await P.E(() => { window.__preview.hero._h.elephants.angryAt = performance.now() / 1000; window.__preview.hero.elephant.beside(1); }); await P.ride(0.1); await P.ride(0.05, { press: ['KeyF'] }); s = await P.S(); check('after a trampling the keeper refuses', !s.on && s.log.includes('s_ele_angry'), s.log); await P.shot('angry');
    // the bow from up there: the camera and the arrow start at his shoulder
    await P.E(() => { window.__preview.hero._h.elephants.angryAt = -1e9; }); await P.on(); await P.ride(1.2); const shot = await P.E(() => { const h = window.__preview.hero._h, g = h.game, x = h.elephants.E.x; h.weapons.choose('bow'); h.weapons.drawn = true; h.weapons.refresh(); h.weapons.arrows = Math.max(5, h.weapons.arrows); h.state.camYaw = x.yaw + 0.5; h.state.camPitch = -0.08; h.input.press('m:2'); h.bow.setAim(true); g.cameraUpdate(0.03); return { up: +(g.launchPoint().y - x.pos.y).toFixed(2), cam: +(h.camera.position.y - x.pos.y).toFixed(2), bow: h.weapons.bowReady }; }); await P.ride(0.3); await P.shot('bow');
    check('the bow from his neck: the arrow and the camera start up there', shot.bow && shot.up > 2.7 && shot.cam > 2.9, shot); await P.E(() => { const h = window.__preview.hero._h; h.input.release('m:2'); h.bow.setAim(false); }); await P.ctx.close();
  },
  async hud() {
    for (const lang of ['en', 'hi']) {
      const P = await open(`&townlife=0&lang=${lang}`); await field(P); await P.on(); await P.ride(3, { press: ['KeyW'] });
      for (const W of [640, 800]) {
        await P.page.setViewportSize({ width: W, height: 360 });
        for (const [st, fn] of [['walk', 'R.gait=1;R.fear=0;R.uneasy=false;R.mode="free"'], ['fast', 'R.gait=2;R.fear=0;R.uneasy=false;R.mode="free"'], ['afraid', 'R.gait=1;R.fear=80;R.uneasy=true;R.mode="free";e.said={};e.tell("ele_warn",6)']]) {
          await P.E((f) => { const e = window.__preview.hero._h.elephants, R = e.E.R; window.__preview.hero._h.input.device = 'touch'; new Function('R', 'e', f)(R, e); void e; }, fn); await P.frames(4);
          const b = await P.E(buttons), over = []; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const p = b[i], q = b[j], ox = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), oy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y); if (ox > 2 && oy > 2) over.push([p.t, q.t]); }
          const m = await P.E(() => window.__preview.hero._h.ui.meaning); const out = b.filter((x) => x.x < 0 || x.y < 0 || x.x + x.w > W || x.y + x.h > 360 || (x.wide > 1 && !/^\d+$/.test(x.t))).map((x) => x.t);
          check(`${lang} ${W} ${st}: no button over another or off the screen`, !over.length && !out.length && b.length > 5, { over, out, m }); await P.shot(`hud_${lang}_${W}_${st}`);
        }
      }
      // the buttons themselves, with a finger
      await P.E(() => { const e = window.__preview.hero._h.elephants, R = e.E.R; R.fear = 0; R.uneasy = false; R.gait = 0; e.log.length = 0; window.go = true; }); await P.frames(3);
      const tap = async (k) => { const r = await P.E((n) => { const b = window.__preview.hero._h.ui.btn[n], q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, k); await P.page.touchscreen.tap(r.x, r.y); await P.frames(4); };
      await tap('third'); const l1 = (await P.S()).log.includes('trumpet'); await P.shot(`trumpet_${lang}`); await P.frames(6); await tap('attack'); const l2 = (await P.S()).log.includes('sweep'); await tap('faster'); const g1 = (await P.S()).gait; await tap('slower'); const g2 = (await P.S()).gait; for (let i = 0; i < 40 && (await P.S()).speed > 0.05; i++) await P.frames(3); await tap('context'); for (let i = 0; i < 60 && (await P.S()).on; i++) await P.frames(3);
      const on = (await P.S()).on; check(`${lang}: a tap on Call, Swing, Faster, Slower, Get off does it`, l1 && l2 && g1 === 1 && g2 === 0 && !on, { l1, l2, g1, g2, on, log: (await P.S()).log }); await P.ctx.close();
    }
  },
};
for (const p of PARTS) { console.log('== ' + p); const n = report.checks.length; try { await RUN[p](); } catch (e) { check(`${p} ran to its end`, false, String((e && e.stack) || e).slice(0, 600)); } fs.writeFileSync(path.join(OUT, `${p}.json`), JSON.stringify(report.checks.slice(n), null, 1)); }
if (report.errors.length) { failed++; console.log(`FAIL no page errors ${JSON.stringify(report.errors.slice(0, 3))}`); }
await browser.close(); server.close(); console.log(failed ? `FAILED ${failed}` : `PASSED ${report.checks.length} checks`); process.exit(failed ? 1 : 0);
