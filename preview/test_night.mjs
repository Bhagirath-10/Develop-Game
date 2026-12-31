// Automatic check of the night (src/render/night.js, lamps.js, stars.js): every time of the day in the market, a lane,
// at a gate, in a village, on open land, by the river, in a forest and in missions that happen at night; how bright the
// pictures are, a slow run of the clock through dusk, night and dawn without a jump, and what the night costs a frame.
//   NIGHT_PARTS=rules,moonless,hearth,land,look,times,clock,mission,cost NIGHT_Q=phone|medium|high NIGHT_SIZE=800x360 NIGHT_AT=market,lane NIGHT_HOURS=22,19 node preview/test_night.mjs
// Writes preview/out/night/<part>_<place>_<hour>_<tier>.png and a report (json); exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { timeAt, whole, nameAt, NIGHT } from './src/render/night.js';
import { TIMES as LT } from './src/render/look.js';
import { knownParts } from './part_names.mjs'; knownParts('NIGHT_PARTS', ['rules', 'look', 'times', 'clock', 'moonless', 'hearth', 'land', 'mission', 'cost']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const sharp = require('sharp');
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'night'); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.NIGHT_PARTS || 'rules,look,times,clock,moonless,hearth,land,mission,cost').split(','), Q = process.env.NIGHT_Q || 'phone', PHONE = Q.startsWith('phone');
const [W, H] = (process.env.NIGHT_SIZE || (PHONE ? '800x360' : '1280x720')).split('x').map(Number), TAG = process.env.NIGHT_TAG || `${Q}_${W}`;
const HUD = process.env.NIGHT_HUD !== '0';
const report = { q: Q, checks: [], errors: [], numbers: {} }; let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`); };
// places (km) and the way the camera looks (0 north, 90 east)
const AT = { market: [8.9975, 9.26, 0], street: [9.0, 9.345, 180], lane: [8.836, 9.33, 0], gate: [8.9692, 9.846, 0], gateout: [8.9692, 9.93, 180], village: [8.4905, 10.262, 0], town: [7.3, 9.555, 0], towngate: [7.3, 9.345, 0], camp: [8.5985, 11.878, 0], bigcity: [5.5, 6.84, 0], open: [6.86, 7.95, 200], river: [9.688, 9.84, 60], school: [8.68, 9.28, 0], forest: [9.51, 10.05, 0], ...JSON.parse(process.env.NIGHT_PLACES || '{}') };
const ALL = (process.env.NIGHT_AT || 'market,lane,gate,village,open,river,forest').split(',');
const server = await serve(Number(process.env.PORT || 0)); const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now(), step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
let page;
const E = (fn, a) => page.evaluate(fn, a);
let auto = false;         // (the autopilot of a mission draws only the pictures it is asked for)
const frames = async (k) => { if (auto) await E((n) => window.__preview.game.autopilot().render(n + 2), k); const f0 = await E(() => window.__preview.drawn); await page.waitForFunction((f) => window.__preview.drawn >= f, f0 + k, { timeout: 240000 }); };
async function open(extra = '') {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: PHONE, hasTouch: PHONE, deviceScaleFactor: 1 }); page = await ctx.newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => report.errors.push(String((e && e.stack) || e))); page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text().slice(0, 600)); });
  // every tile is said to be here (the pack of the local test leaves the palace quarter out)
  await page.route('**/assets/manifest.json', async (r) => { const x = await r.fetch(); const j = await x.json(); delete j.content; await r.fulfill({ response: x, json: j }); });
  await page.goto(`http://127.0.0.1:${port}/?q=${Q}&encounters=0&dynres=0${extra}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const errs = await E(() => window.__preview.errors.slice()); check('page loaded', !errs.filter((e) => !/404/.test(e)).length, errs); step('loaded');
  return ctx;
}
const hour = (h) => E((x) => { const g = window.__preview.game; if (g.campaign && g.campaign() && g.campaign().setHour) g.campaign().setHour(x); else g._game.setHour(x); }, h);
const go = async ([x, y, deg]) => {
  await E(([a, b, d]) => { window.__preview.placeKm(a, b, null, d); window.__preview.face(d); }, [x, y, deg]); await frames(8);
  // off the built tiles: the land's towns are made a few pieces at a time
  if (![[8, 9], [8, 10], [9, 9], [9, 10]].some(([i, j]) => Math.floor(x) === i && Math.floor(y) === j)) { for (let i = 0; i < 6; i++) { await page.waitForTimeout(1500); await frames(4); } await E(([a, b, d]) => { window.__preview.placeKm(a, b, null, d); window.__preview.face(d); }, [x, y, deg]); await frames(8); }
};
const hide = (on) => E((v) => { let s = document.getElementById('nohud'); if (!s) { s = document.createElement('style'); s.id = 'nohud'; document.head.appendChild(s); } s.textContent = v ? 'body > *:not(#view) { visibility: hidden !important; } #view, #view * { visibility: visible !important; }' : ''; }, on);
// where in the picture the hero is, and the ground 15 m before him
const marks = () => E(() => {
  const P = window.__preview, g = P.game._game, cam = g.c.camera, p = g.c.state.pos, w = g.c.world, V = p.constructor; cam.updateMatrixWorld();
  const pr = (v) => { const q = v.clone().project(cam); return [(q.x * 0.5 + 0.5) * innerWidth, (0.5 - q.y * 0.5) * innerHeight, q.z]; };
  const f = new V(); cam.getWorldDirection(f); f.y = 0; f.normalize(); const G = [];
  for (const d of [8, 12, 15, 18]) for (const s of [-3, 0, 3]) { const q = p.clone().addScaledVector(f, d); q.x += -f.z * s; q.z += f.x * s; const top = w.heightAt(q, true), gr = w.heightAt(q, false); if (gr === null || (top !== null && top - gr > 0.4)) continue; q.y = gr; G.push([d, ...pr(q)]); }
  return { head: pr(p.clone().setY(p.y + 1.62)), chest: pr(p.clone().setY(p.y + 1.25)), foot: pr(p.clone().setY(p.y + 0.1)), ground: G, light: P.light(), drawn: P.drawn };
});
const lum = (d, o) => 0.2126 * d[o] + 0.7152 * d[o + 1] + 0.0722 * d[o + 2];
async function measure(buf, m) {
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true }); const w = info.width, h = info.height, k = w / W;
  let r = 0, g = 0, b = 0, dark = 0, l = 0, hot = 0; const n = w * h; for (let i = 0; i < n; i++) { const y = lum(data, i * 3); r += data[i * 3]; g += data[i * 3 + 1]; b += data[i * 3 + 2]; l += y; if (y < 9) dark++; if (y > 235) hot++; }
  const box = (x0, y0, x1, y1) => { let s = 0, s2 = 0, c = 0; for (let y = Math.max(0, Math.round(y0 * k)); y < Math.min(h, Math.round(y1 * k)); y++) for (let x = Math.max(0, Math.round(x0 * k)); x < Math.min(w, Math.round(x1 * k)); x++) { const v = lum(data, (y * w + x) * 3); s += v; s2 += v * v; c++; } return c ? { l: s / c, sd: Math.sqrt(Math.max(0, s2 / c - (s / c) ** 2)) } : { l: 0, sd: 0 }; };
  const tall = Math.max(20, m.foot[1] - m.head[1]), half = tall * 0.11, x = m.chest[0], A = box(x - half, m.head[1], x + half, m.foot[1] - tall * 0.05), L = box(x - tall * 0.5, m.head[1], x - tall * 0.32, m.foot[1]), R = box(x + tall * 0.32, m.head[1], x + tall * 0.5, m.foot[1]);
  const G = m.ground.filter((q) => q[3] < 1 && q[1] > 0 && q[1] < W && q[2] > 0 && q[2] < H && Math.abs(q[1] - x) > tall * 0.3).map((q) => box(q[1] - 5, q[2] - 2, q[1] + 5, q[2] + 2).l);
  const f = (v) => +v.toFixed(1); return { mean: f(l / n), dark: +(dark / n).toFixed(3), hot: +(hot / n).toFixed(4), rgb: [f(r / n), f(g / n), f(b / n)], hero: f(A.l), heroSpread: f(A.sd), beside: f((L.l + R.l) / 2), ground: G.length ? f(G.reduce((a, c) => a + c, 0) / G.length) : null };
}
async function shot(name) {
  if (HUD) await page.screenshot({ path: path.join(OUT, `${name}_${TAG}_hud.png`), timeout: 300000 });
  await hide(true); await frames(1); const m = await marks(), buf = await page.screenshot({ path: path.join(OUT, `${name}_${TAG}.png`), timeout: 300000 }); await hide(false);
  const v = await measure(buf, m); report.numbers[name] = { ...v, light: m.light }; console.log('  ' + name + ' ' + JSON.stringify(v) + ' ' + JSON.stringify(m.light)); return v;
}
// what a night picture must be: not black, not orange, not washed out; the ground ahead and the hero to be seen
function judge(name, v) {
  check(`${name}: the picture is neither black nor washed out`, v.mean > 20 && v.mean < 105 && v.dark < 0.3 && v.hot < 0.02, v);
  check(`${name}: a blue night, not an orange evening`, v.rgb[2] > v.rgb[0] * 0.92, v.rgb);
  if (v.ground !== null) check(`${name}: the ground 8 to 18 m ahead can be seen`, v.ground > 24 && v.ground < 130, v.ground);
  check(`${name}: the hero stands out`, Math.abs(v.hero - v.beside) + v.heroSpread > 13, { hero: v.hero, spread: v.heroSpread, beside: v.beside });
}
// the light's numbers over the whole day, without a page: no step where the clock runs, the light's place changes only
// where there is no light, and the hours of the day as they always were
function rules() {
  for (const dark of [false, true]) {
  const T = LT, on = dark ? ' (no moon)' : ''; let was = null, worst = [0, ''], swing = null;
  for (let h = 17.5; h < 29.4; h += 1 / 270) {
    const x = timeAt(h % 24, T, dark), t = whole(x.time), v = [t.exposure, t.sunI / 5, t.env, t.fogD * 500, t.glow / 2, t.skyHaze, t.cloud, t.bounce, t.night, t.lamps, ...t.sun, ...t.fog, ...t.top, ...t.low, ...t.band];
    if (was) { v.forEach((q, i) => { const d = Math.abs(q - was.v[i]); if (d > worst[0]) worst = [+d.toFixed(4), `${h.toFixed(2)} #${i}`]; }); if ((Math.abs(t.az - was.t.az) > 1 || Math.abs(t.el - was.t.el) > 1) && Math.max(t.sunI, was.t.sunI) > 0.03) swing = [h, t.sunI, was.t.sunI]; }
    was = { v, t };
  }
  check('rules: the evening, the night and the morning run into each other without a step' + on, worst[0] < 0.03, worst); check('rules: the light changes its place only in the dark of the blue hour' + on, !swing, swing);
  }
  const T = LT;
  const want = { 5: 'morning', 6.5: 'morning', 8.9: 'morning', 9: 'noon', 12: 'noon', 13: 'afternoon', 16.9: 'afternoon', 17: 'evening', 18: 'evening' }; const bad = Object.entries(want).filter(([h, n]) => { const x = timeAt(Number(h), T); return x.k !== 0 || x.time !== T.find((t) => t.name === n); });
  check('rules: the hours of the day look as they did', !bad.length, bad); check('rules: 20:00 to 4:00 is the full night', [20, 22, 23.9, 0, 2, 4].every((h) => timeAt(h, T).time === NIGHT && nameAt(h) === 'night'));
}
// the clock runs through dusk, night and dawn (faster than in play, in the same small steps): 60 pictures of the same place
async function clock() {
  await hour(17.9); await go(AT.lane); await hide(true); await frames(4);
  const small = async () => { const b = await page.screenshot({ timeout: 300000 }); const { data } = await sharp(b).removeAlpha().resize(20, 9, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true }); return { b, data }; };
  const L = []; let last = null, worst = [0, 0]; const strip = [];
  for (const [a, z] of [[17.9, 20.1], [3.9, 5.15]]) {
    await hour(a); await frames(3); last = null;
    for (let h = a; h <= z; h += 0.05) {
      await E((x) => new Promise((ok) => { const g = window.__preview.game._game, f = () => { g.hour = Math.min(x, g.hour + 0.02); if (g.campaign) g.campaign.clockBucket = null; if (g.hour >= x) ok(); else requestAnimationFrame(f); }; f(); }), h); await frames(1);
      const s = await small(); let d = 0; if (last) { const e = []; for (let i = 0; i < s.data.length; i += 3) e.push(Math.abs(lum(s.data, i) - lum(last.data, i))); e.sort((x, y) => x - y); d = e[Math.floor(e.length * 0.8)]; } if (d > worst[0]) worst = [+d.toFixed(1), +h.toFixed(2)];
      let m = 0; for (let i = 0; i < s.data.length; i += 3) m += lum(s.data, i); L.push([+h.toFixed(2), +(m / (s.data.length / 3)).toFixed(1), +d.toFixed(1)]); last = s; if (Math.round((h - a) / 0.05) % 4 === 0) strip.push(await sharp(s.b).resize(400).toBuffer());
    }
  }
  await hide(false); report.numbers.clock = L; console.log('  hour, brightness, change: ' + JSON.stringify(L)); check('clock: no jump in the picture (three minutes of the clock, four fifths of the picture)', worst[0] < 14, worst);
  const hh = Math.round(400 * H / W), rows = Math.ceil(strip.length / 4); await sharp({ create: { width: 1600, height: rows * hh, channels: 3, background: '#000' } }).composite(strip.map((b, i) => ({ input: b, left: (i % 4) * 400, top: Math.floor(i / 4) * hh }))).png().toFile(path.join(OUT, `clock_${TAG}.png`));
}
// what the night costs: the draws and triangles that are the night's, and the time of a frame with and without its lamps
async function cost() {
  const take = () => E(() => new Promise((done) => {
    const P = window.__preview, r = P.game._game.c.renderer, s0 = P.game._game.c.scene, own = r.renderBufferDirect, L = {}, ms = []; let f0 = P.drawn, n = 0, t = 0;
    r.renderBufferDirect = function (cam, sc, g, m, o, grp) { const a = r.info.render.triangles, c = r.info.render.calls; own.call(r, cam, sc, g, m, o, grp); if (/^(night_flames|stars)$/.test(o.name)) { const x = L[o.name] || (L[o.name] = [0, 0]); x[0] += r.info.render.calls - c; x[1] += r.info.render.triangles - a; } };
    const render = r.render; let inside = 0; r.render = function (s, c) { const a = performance.now(); inside++; render.call(r, s, c); inside--; if (!inside && s.children.length > 5) { r.getContext().finish(); ms.push(performance.now() - a); } };
    const f = () => { if (P.drawn !== f0) { f0 = P.drawn; n++; } if (n >= 30) { r.renderBufferDirect = own; r.render = render; ms.sort((a, b) => a - b); const q = P.quality(); for (const k in L) L[k] = L[k].map((v) => Math.round(v / n)); let lights = 0; s0.traverse((o) => { if (o.isLight && o.visible) lights++; }); done({ lights, programs: r.info.programs.length, calls: q.calls, triangles: q.triangles, ms: +ms[ms.length >> 1].toFixed(2), night: L, js: P.light().field.ms, field: P.light().field }); return; } requestAnimationFrame(f); }; requestAnimationFrame(f); void t;
  }));
  const N = {}; for (const a of ['market', 'lane']) { await go(AT[a]); await hour(12); await frames(6); N[a + ' day'] = await take(); await hour(22); await frames(12); N[a + ' night'] = await take(); await E(() => { window.__preview.noLamps = true; }); await frames(4); N[a + ' night, no lamps'] = await take(); await E(() => { window.__preview.noLamps = false; }); await frames(4); }
  report.numbers.cost = N; for (const k in N) console.log(`  ${k}: ${JSON.stringify(N[k])}`);
  for (const a of ['market', 'lane']) { const x = N[a + ' night'], d = Object.values(x.night).reduce((s, v) => s + v[0], 0); check(`cost: ${a}: at most 2 more draws and 2000 triangles at night`, d <= 2 && Object.values(x.night).reduce((s, v) => s + v[1], 0) <= 2000, x.night); check(`cost: ${a}: the lamps' own work in the page stays under 0.3 ms a frame`, x.js < 0.3, x.js); }
  { const a = N['market day'], b = N['market night']; check('cost: no light more or less at night', a.lights === b.lights, [a.lights, b.lights]); check('cost: the night makes at most 5 new shaders (flames, stars, the mix of two skies)', b.programs - a.programs <= 5, [a.programs, b.programs]); }
  const d = N['market day'].night; check('cost: by day nothing of it is drawn', !Object.keys(d).length, d);
}
// a night without a moon (the missions' weather clear_no_moon) beside the same place with it: no moon, more stars, and the
// ground ahead no darker
async function moonless() {
  const moon = async (on) => { await E((v) => window.__preview.game._game.setMoon(v), on); await hour(21); await hour(22); }, N = {};
  for (const a of ['market', 'lane', 'gate', 'village']) {
    await go(AT[a]); await moon(true); await frames(6); const m = await shot(`moon_${a}`); await moon(false); await frames(6); const d = await shot(`dark_${a}`), L = await E(() => window.__preview.light()); N[a] = [m.ground, d.ground];
    check(`no moon: ${a}: no moon stands in the sky`, L.moon === 0 && L.name === 'night', L.moon); judge(`no moon: ${a}`, d); check(`no moon: ${a}: the ground 8 to 18 m ahead is as bright as under the moon, no darker and not much brighter`, d.ground >= m.ground * 0.95 && d.ground <= m.ground * 1.15, [m.ground, d.ground]);
  }
  await E(() => { window.__preview.face(150); window.__preview.game._game.c.state.camPitch = 0.22; }); await frames(5); await shot('dark_sky');
  await hour(12); await hour(22); await frames(3); check('no moon: the next night has its moon again', (await E(() => window.__preview.light().moon)) === 1); report.numbers.moonless = N;
}
// a hearth on the ground from near by: its glow must not end in a line where it meets the ground (to be looked at)
async function hearth() {
  await hour(21); await go(AT.lane); await frames(20);
  const at = await E(() => { const g = window.__preview.game._game, m = g.c.scene.getObjectByName('night_flames'), a = m.geometry.attributes.at.array, b = m.geometry.attributes.kind.array, p = g.c.state.pos, w = g.c.world; let best = null; for (let i = 0; i < m.geometry.instanceCount; i++) if (b[i * 4 + 3] < -0.2 && b[i * 4 + 3] > -0.4) { const d = Math.hypot(a[i * 4] - p.x, a[i * 4 + 2] - p.z); if (!best || d < best[2]) best = [w.origin.x + (a[i * 4] - 1.6) / 1000, w.origin.y - (a[i * 4 + 2] + 3) / 1000, d]; } return best; });
  check('hearth: there is one near', !!at, at); if (at) { await go([at[0], at[1], 0]); await frames(6); await shot('hearth'); }
}
// missions that happen at night by their own data: started as a player would, the picture of their first stage
async function mission() {
  for (const id of (process.env.NIGHT_MISSIONS || 'ch12_the_night_watch').split(',')) {
    const ctx = await open(`&title=0`); await frames(10); await page.waitForFunction(() => window.__preview.game && window.__preview.game.campaign && window.__preview.game.campaign(), null, { timeout: 200000 });
    await E((x) => window.__preview.game.campaign().jumpToMission(x), id); await frames(10); await E((x) => window.__preview.game.campaign().start(x), id);
    // the stages by the autopilot until the mission's own clock says night; then a player's view of it
    await page.evaluate(() => window.__preview.game.autopilot({ simPerFrame: 0.5 })); auto = true; const night = () => E(() => { const g = window.__preview.game._game; return { hour: g.hour, state: g.runner.state, light: window.__preview.light().name, stage: g.runner.ctx && g.runner.ctx.stageId }; });
    const till = async (ok) => { let q; for (const e1 = Date.now() + 420000; ;) { q = await night(); if (ok(q) || Date.now() > e1) break; await page.waitForTimeout(150); } return q; };
    // (its first stages are in the palace by lamplight, warm and rightly so, but the torches round the bier may not make the hall white; the blue night is judged at the burning ground, under the sky)
    if (/night_watch/.test(id)) {
      await till((q) => ['procession', 'cremation_ground'].includes(q.stage)); await E(() => window.__preview.game.autopilot().pause(true)); await frames(4);
      const r = await shot(`mission_${id}_hall`); check(`mission ${id}: torches close together do not make the hall white`, r.mean < 125 && r.hot < 0.02, r); await E(() => window.__preview.game.autopilot().pause(false));
    }
    let s = await till((q) => (q.hour >= 19.9 || q.hour < 4) && q.state !== 'idle' && (!/night_watch/.test(id) || q.stage === 'cremation_ground'));
    // (out of a scene's flight over the place: a player's view, the hero in the picture)
    for (let i = 0; i < 60; i++) { await frames(3); const m = await marks(); if (m.head[2] < 1 && m.head[0] > 0 && m.head[0] < W && m.head[1] > 0 && m.foot[1] < H && m.foot[1] - m.head[1] > 40) break; await page.waitForTimeout(1000); }
    await E(() => window.__preview.game.autopilot().pause(true)); await frames(4); console.log('  ' + JSON.stringify(s));
    const v = await shot(`mission_${id}`), L = await E(() => window.__preview.light()); check(`mission ${id}: its own clock says night and the night is shown`, L.night > 0.9 && L.name === 'night', { ...s, now: L.name }); if (/night_watch/.test(id)) check(`mission ${id}: the dark of the moon: no moon`, L.moon === 0, L.moon); judge(`mission ${id}`, v); auto = false; await ctx.close();
  }
}
try {
  if (PARTS.includes('rules')) rules();
  if (PARTS.some((p) => p !== 'mission' && p !== 'rules')) {
    const first = await open(process.env.NIGHT_URL || '');
    for (const part of PARTS) {
      if (part === 'look') for (const a of ALL) { for (const h of (process.env.NIGHT_HOURS || '22').split(',').map(Number)) { await hour(h); await go(AT[a]); await frames(6); const v = await shot(`${a}_${h}`); if (h >= 20 || h < 4) judge(`${a} ${h}:00`, v); } }
      // foes at night: the hero, two of them, their red rings and the marks on the map
      if (part === 'foes') { await go(AT.lane); await hour(22); await E(() => { const h = window.__preview.hero; h.spawnFoe(4); h.spawnFoe(8); }); await frames(20); for (const k of [1, 2, 3]) { await frames(10); await shot(`foes${k}`); } }
      if (part === 'clock') await clock();
      if (part === 'cost') await cost();
      if (part === 'moonless') await moonless();
      if (part === 'hearth') await hearth();
      // a town, its gate, a camp and a great city on the land round the built tiles
      if (part === 'land') for (const a of ['town', 'towngate', 'camp', 'bigcity']) { await hour(21); await go(AT[a]); judge(`land: ${a}`, await shot(`land_${a}`)); const L = await E(() => window.__preview.light()); check(`land: ${a}: its lamps burn`, L.field.lamps > 0, L.field); }
      if (part === 'times') { const L = []; for (const h of [7, 11, 15, 17.5, 18.5, 19, 19.5, 21, 3, 4.4, 4.8]) { await hour(h); await go(AT.market); await frames(3); L.push([h, await shot(`times_${h}`)]); } }
    }
    await first.close();          // (two pages at once on two slow cores: the mission's page did not come up in five minutes)
  }
  if (PARTS.includes('mission')) await mission();
  check('no error in the page', !report.errors.filter((e) => !/404|Failed to load/.test(e)).length, report.errors.slice(0, 5));
} catch (e) { failed = true; console.log('FAIL Error ' + ((e && e.stack) || e)); report.errors.push(String(e)); }
fs.writeFileSync(path.join(OUT, `${PARTS.join('_')}_${TAG}.json`), JSON.stringify(report, null, 1)); await browser.close(); server.close(); console.log(failed ? 'FAILED' : 'PASSED'); process.exit(failed ? 1 : 0);
