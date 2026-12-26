// Automatic check of the living street (src/game/city_life.js): the market, a lane, a gate, the night, on a horse, on
// the phone's two picture sizes and on a desktop.  A watch runs in the page at every frame and sees what a player would:
//   nobody appears or vanishes in the picture (unless the picture itself is new), nobody stands in a house, a prop, a tree
//   or another person, nobody walks on the spot, no two who look alike stand near each other
//   CITY_PARTS=look,market,lane,gate,night,horse,fear,scene,sit,cost node preview/test_city.mjs       (after: npm run build)
// Writes preview/out/city/<part>.json and pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { unlike, TWINS } from './src/game/city_rules.js';
import { knownParts } from './part_names.mjs'; knownParts('CITY_PARTS', ['look', 'market', 'lane', 'gate', 'night', 'horse', 'fear', 'scene', 'sit', 'cost']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'city'); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.CITY_PARTS || 'look,market,lane,gate,night,horse,fear,scene,sit,cost').split(',');
const [W, H] = (process.env.CITY_SIZE || '640x360').split('x').map(Number); const PHONE = process.env.CITY_Q !== 'desktop'; const TAG = process.env.CITY_TAG || `${PHONE ? '' : 'desktop_'}${W}`;
const report = { parts: PARTS, checks: [], errors: [], numbers: {} }; let failed = false;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`); };
const server = await serve(Number(process.env.PORT || 0)); const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now(); const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
// places of the capital in km (the test's own; the game finds its streets itself)
const AT = { market: [8.9975, 9.26, 0], market2: [9.0, 9.345, 180], lane: [8.836, 9.33, 0], gate: [8.9692, 9.862, 0], south: [8.9692, 9.93, 180], start: null, town: [7.3, 9.552, 0], village: [7.104, 8.391, 0], road: [6.86, 7.95, 200] };
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: PHONE, hasTouch: PHONE, deviceScaleFactor: 1 }); const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => report.errors.push(String((e && e.stack) || e))); page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text().slice(0, 300)); });
  // every tile is said to be here (the pack of the local test leaves the palace quarter out)
  await page.route('**/assets/manifest.json', async (r) => { const x = await r.fetch(); const j = await x.json(); delete j.content; await r.fulfill({ response: x, json: j }); });
  await page.goto(`http://127.0.0.1:${port}/?q=${process.env.CITY_PAGEQ || (PHONE ? 'phone' : 'medium')}&city=${process.env.CITY_N || 'on'}&encounters=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a); const errs = await E(() => window.__preview.errors.slice()); check('page loaded', !errs.filter((e) => !/404/.test(e)).length && (await E(() => !!window.__preview.city)), errs); step('loaded');
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const S = () => E(() => window.__preview.city.state()), P = () => E(() => window.__preview.city.people());
  const until = async (fn, ms = 60000) => { const end = Date.now() + ms; for (;;) { const s = await S(); if (fn(s)) return s; if (Date.now() > end) return s; await frames(2); } };
  const shot = async (f) => { await page.screenshot({ path: path.join(OUT, `${f}_${TAG}.png`), timeout: 300000 }); };
  const hour = (h) => E((x) => { const g = window.__preview.game; if (g.campaign && g.campaign() && g.campaign().setHour) g.campaign().setHour(x); else g._game.setHour(x); window.__preview.city.hourSet(x); }, h);
  const go = async ([x, y, deg]) => { await E(([a, b, d]) => { window.__preview.placeKm ? window.__preview.placeKm(a, b, null, d) : window.__preview.teleportKm(a, b); if (window.__preview.face) window.__preview.face(d); }, [x, y, deg]); await frames(4); };
  // the watch: what stands in the picture, at every frame
  await E(() => {
    const A = window.__preview, C = A.game._game.city, W = (window.__watch = { on: false, seen: new Map(), pops: [], inWall: [], inOne: [], spot: [], n: 0, max: 0, sum: 0 });
    const f = C.frame.bind(C); C.frame = (dt) => {
      const before = new Map(C.live.map((n) => [n, n.obj.position.clone()])), fills = C.stat.fills, filling = C.t < C.fillUntil; f(dt); if (!W.on) return; W.n++; let k = 0;
      const fresh = filling || C.stat.fills !== fills || C.t < C.fillUntil;
      for (const n of C.live) if (!before.has(n) && !n.still && !fresh && !C.unseen(n.obj.position, n.sitting ? 0.95 : 1.75, 0.55)) W.pops.push(['in', n.c.id, n.role, +C.t.toFixed(1)]);
      for (const [n, p] of before) if (!C.live.includes(n) && !fresh && !(n.folk && n.wasStill) && !C.unseen(p, n.sitting ? 0.95 : 1.75, 0.55)) W.pops.push(['out', n.c.id, n.role, +C.t.toFixed(1)]);
      for (const n of C.live) {
        const p = n.obj.position, s = n.tl, o = s.post; if (!C.hidden(p, 0.4)) k++;
        const r = C.net.room(C.wx(p), C.wy(p), o ? o.ex : undefined, o ? o.ey : undefined); if (r < 0.12 && s.mode !== 'stay') W.inWall.push([n.c.id, n.role, s.mode, +r.toFixed(2), Math.round(C.wx(p)), Math.round(C.wy(p))]);
        for (const m of C.live) if (m !== n && Math.hypot(m.obj.position.x - p.x, m.obj.position.z - p.z) < 0.42) W.inOne.push([n.c.id, n.role, s.mode, m.c.id, m.role, m.tl.mode]);
        // the legs go and he does not
        const A2 = n.rig.anim; const q = before.get(n); const drawn = A2 && A2.lastT !== n.spotL; if (A2) n.spotL = A2.lastT; if (A2 && !drawn) continue; if (A2 && q && dt > 0.001 && A2.speed > 0.5 && Math.hypot(q.x - p.x, q.z - p.z) < 0.02 * dt) { n.spotT = (n.spotT || 0) + dt; if (n.spotT > 0.7) { W.spot.push([n.c.id, n.role, s.mode]); n.spotT = 0; } } else n.spotT = 0;
      }
      W.max = Math.max(W.max, k); W.sum += k;
    };
  });
  const watch = (on) => E((v) => { const w = window.__watch; if (v) Object.assign(w, { on: true, pops: [], inWall: [], inOne: [], spot: [], n: 0, max: 0, sum: 0 }); else w.on = false; return { pops: w.pops.slice(0, 8), nPops: w.pops.length, inWall: w.inWall.slice(0, 6), nWall: w.inWall.length, inOne: w.inOne.slice(0, 6), nOne: w.inOne.length, spot: w.spot.slice(0, 6), frames: w.n, max: w.max, mean: +(w.sum / Math.max(1, w.n)).toFixed(1) }; }, on);
  const judge = async (part, w, few = 4) => {
    if (part !== 'scene') check(`${part}: nobody appears or vanishes in the picture`, w.nPops === 0, w.pops); check(`${part}: nobody in a wall or a thing`, w.nWall === 0, w.inWall); check(`${part}: nobody in another person`, w.nOne === 0, w.inOne); check(`${part}: nobody walks on the spot`, w.spot.length === 0, w.spot);
    const p = await P(); let near = 99, pair = null; for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) { const u = unlike(p[i].look, p[j].look); if (u < near) { near = u; pair = [p[i].id, p[j].id, +u.toFixed(2)]; } }
    check(`${part}: no two look alike`, near > TWINS, pair); check(`${part}: the street lives`, p.length >= few, { people: p.length, inPicture: { mean: w.mean, max: w.max }, roles: p.map((x) => x.role + (x.seen ? '*' : '')).join(' ') });
    // (the way through a gate has a roof too)
    const gates = await E(() => { const C = window.__preview.game._game.city, l = []; for (const t of C.tiles.values()) for (const b of (t.e.place && t.e.place.buildings) || []) if (b.kind === 'gate' && b.pos) l.push([t.x0 + b.pos[0], t.y0 + b.pos[1]]); return l; }); const inGate = (x) => gates.some(([a, b]) => Math.hypot(x.x - a, x.y0 - b) < 14);
    const at = await E(() => { const C = window.__preview.game._game.city; return C.live.map((n) => [n.c.id, C.wx(n.obj.position), C.wy(n.obj.position)]); }); for (const x of p) { const q = at.find((l) => l[0] === x.id); x.x = q ? q[1] : 0; x.y0 = q ? q[2] : 0; }
    if (part === 'gate') console.log('  round the gate: how high the roof is and the walls within 1.5 m', JSON.stringify(await E(() => { const C = window.__preview.game._game.city, V = C.state.pos.clone().constructor, l = []; for (let x = 8944; x <= 8994; x += 5) for (const y of [9879, 9883, 9887, 9892]) { const q = C.toScene(x, y); const p = new V(q.x, 0, q.z), g = C.world.heightAt(p, false); if (g === null) continue; p.y = g; const t = C.world.heightAt(p, true); let w = ''; for (let k = 0; k < 8; k++) w += C.c.wallAhead(p, new V(Math.sin(k * 0.785), 0, Math.cos(k * 0.785)), 1.5) ? '#' : '.'; l.push(`${x},${y} ${g.toFixed(1)} ${t === null ? '-' : (t - g).toFixed(1)} ${w}`); } return l; })));
    const off = p.filter((x) => (x.house && !inGate(x)) || x.ground === null || Math.abs(x.y - x.ground) >= 0.5); check(`${part}: nobody under a roof or off the ground`, !off.length, off.map((x) => [x.id, x.role, x.y, x.ground, Math.round(x.x), Math.round(x.y0)]));
  };
  // who stands before the hero, as far as he would call it his street
  // (with the still people of the market: city_market.js)
  const inView = () => E(() => [...window.__preview.city.people().filter((x) => x.seen && x.d < 50).map((x) => `${x.role} ${Math.round(x.d)}`), ...window.__preview.city.market.people().filter((x) => x.shown >= 0 && x.d < 50).map((x) => `still ${x.role} ${Math.round(x.d)}`)]);
  const NEED = { market: 6, lane: 3, horse: 6, gate: 3, night: 1, fear: 3, scene: 3, town: 5, village: 3, road: 0 };
  const walk = async (s, keys = ['KeyW']) => { for (const k of keys) await page.keyboard.down(k); const end = Date.now() + s * 1000; while (Date.now() < end) await frames(2); for (const k of keys) await page.keyboard.up(k); };
  // (they are read in between the pictures, a little in each: so it is asked in pictures, not on the clock.  All twelve took 104 pictures here, 151 and 206 on the test machines with everybody's model, where a picture takes up to a second; 300 are 10 s on a phone)
  const p0 = await E(() => window.__preview.frames), pictures = async () => (await E(() => window.__preview.frames)) - p0; let st0 = await S(); for (const end = Date.now() + 600000; !(st0.slots >= st0.most || (st0.failed.length && !st0.loading)) && await pictures() < 300 && Date.now() < end;) { await frames(2); st0 = await S(); }
  step(`bodies ${st0.slots} of ${st0.most} after ${await pictures()} pictures, ${st0.t} s of the game`); check('the bodies are in', st0.slots >= st0.most, st0); await hour(9);
  for (const part of PARTS) {
    step(part);
    if (part === 'look') {
      await go(AT.market); await E(() => { const c = window.__preview.game._game.city; c.h.hero.obj.visible = false; window.__preview.city.lineup([], 0.86, 1.1); }); await frames(6); await shot('look_near'); if (process.env.CITY_BACK) { await E(() => { for (const n of window.__preview.game._game.city.slots) n.obj.rotation.y += 2.4; }); await frames(6); await shot('look_back'); } await E(() => window.__preview.city.far(true)); await frames(2); await shot('look_far'); await E(() => { window.__preview.city.endLineup(); window.__preview.game._game.city.h.hero.obj.visible = true; window.__preview.city.fill(); }); await frames(3);
    } else if (part === 'cost') {
      // with and without, the same place, the same picture, the medians of 40 frames; the people counted that are drawn
      const sample = () => E(() => new Promise((done) => {
        const a = window.__preview, C = a.game._game.city, r = a.game._game.c.renderer, L = { calls: [], tris: [], city: [], drawn: [], near: [] }; let k = 0, f0 = a.frames;
        const f = () => { if (a.frames !== f0) { f0 = a.frames; const q = a.quality(); L.calls.push(q.calls ?? r.info.render.calls); L.tris.push(q.triangles ?? r.info.render.triangles); L.city.push(C.stat.ms); L.drawn.push(C.live.filter((n) => !C.hidden(n.obj.position, 0.4)).length); L.near.push(C.live.filter((n) => !C.hidden(n.obj.position, 0.4) && n.obj.position.distanceTo(C.state.pos) < 11).length); if (++k >= 40) { const m = (l) => l.sort((x, y) => x - y)[l.length >> 1]; done({ calls: m(L.calls), tris: m(L.tris), cityMs: +m(L.city).toFixed(2), cityMsMean: +(L.city.reduce((x, y) => x + y) / k).toFixed(2), inPicture: m(L.drawn), within11m: m(L.near), geo: r.info.memory.geometries, tex: r.info.memory.textures }); return; } } requestAnimationFrame(f); }; f();
      }));
      // what one frame is made of: draws and triangles by the thing's name (the nearest named one above it)
      const parts = () => E(() => new Promise((done) => {
        const a = window.__preview, r = a.game._game.c.renderer, L = {}; const own = r.renderBufferDirect; let f0 = -1, n = 0;
        const key = (o) => { const l = []; for (let p = o; p && l.length < 3; p = p.parent) if (p.name && !p.isScene) l.push(p.name.replace(/[\d_.]+$/, '').slice(0, 26)); let q = o, k = ''; while (q) { if (/^(city_|b_|o_|p_|npc|land|horse|chariot)/.test(q.name || '')) k = q.name; q = q.parent; } return (k && !l.includes(k) ? k + ' > ' : '') + l.reverse().join('/'); };
        r.renderBufferDirect = function (cam, sc, g, m, o, grp) { const t0 = r.info.render.triangles, c0 = r.info.render.calls; own.call(r, cam, sc, g, m, o, grp); const k = (cam.isOrthographicCamera ? '[ortho] ' : '') + (key(o) || o.type) + ' {' + (m.name || m.type) + '}'; const e = L[k] || (L[k] = [0, 0]); e[0] += r.info.render.calls - c0; e[1] += r.info.render.triangles - t0; };
        const f = () => { if (f0 < 0) { f0 = a.frames; for (const k in L) delete L[k]; } if (a.frames > f0) { r.renderBufferDirect = own; done({ frames: a.frames - f0, list: Object.entries(L).map(([k, v]) => [k, ...v]) }); return; } requestAnimationFrame(f); }; requestAnimationFrame(f);
      }));
      const one = async (at) => { await go(at); await E(() => window.__preview.city.fill()); await until((s) => s.live >= s.want - 1, 20000); await frames(6); const on = await sample(); (report.made || (report.made = [])).push({ at, on: await parts() }); await E(() => window.__preview.city.setOn(false)); await frames(4); const off = await sample(); (report.made || (report.made = [])).push({ at, off: await parts() }); await E(() => window.__preview.city.setOn(true)); return { on, off }; };
      const C0 = { market: await one(AT.market), lane: await one(AT.lane) };
      // the worst there is: all of them in a row before him
      await go(AT.market); await E(() => window.__preview.city.lineup([], 0.86, 1.1)); await frames(8); const row = await sample(); await E(() => { window.__preview.city.endLineup && window.__preview.city.endLineup(); window.__preview.city.setOn(false); }); await frames(4); C0.row = { on: row, off: await sample() }; await E(() => window.__preview.city.setOn(true));
      report.numbers.cost = C0; console.log(JSON.stringify(C0)); for (const m of report.made) { const k = m.on ? 'on' : 'off', l = m[k].list; console.log(`== ${k} ${JSON.stringify(m.at)} draws ${l.reduce((x, y) => x + y[1], 0)} triangles ${l.reduce((x, y) => x + y[2], 0)}`); if (m.off) { const was = new Map(report.made.find((x) => x.on && String(x.at) === String(m.at)).on.list.map((x) => [x[0], [x[1], x[2]]])); for (const x of l) { const w = was.get(x[0]) || [0, 0]; was.set(x[0], [w[0] - x[1], w[1] - x[2]]); } console.log('   the people alone: ' + [...was].filter((x) => x[1][0] || x[1][1]).sort((p, q) => q[1][1] - p[1][1]).map((x) => `${x[1][0]} ${x[1][1]} ${x[0]}`).join('\n                    ')); } for (const y of l.sort((p, q) => q[2] - p[2]).slice(0, 26)) console.log(`   ${y[1]} ${y[2]} ${y[0]}`); }
    } else if (part === 'sit') {
      // two townsmen sit on cots; one cot goes with its house (land/open_ground.js): he who sat on it stands up, the other stays
      await go(AT.lane); await until((x) => x.live >= 3, 25000); await E(() => { window.__preview.game._game.city.fill = () => {}; });
      const sat = await E(() => {
        const C = window.__preview.game._game.city, W = C.world, two = []; const cot = (p) => { for (const e of W.tiles.values()) { const l = (e.place.life || []).find((q) => q.id === p.id && Math.hypot(q.pos[0] + e.tile.x * 1000 - p.ex, q.pos[1] + e.tile.y * 1000 - p.ey) < 0.1); if (l) return { e, l }; } return null; };
        const at = (p) => Math.hypot(p.x - C.wx(C.state.pos), p.y - C.wy(C.state.pos)), had = C.live.filter((n) => n.sitting && n.tl.mode === 'post' && n.tl.post.seat && cot(n.tl.post)).slice(0, 2), posts = C.posts.filter((p) => p.seat && !p.taken && !p.bad && cot(p) && at(p) < 80).sort((a, b) => at(a) - at(b)), folk = C.live.filter((n) => !n.mate && !n.tl.post && n.c.cls !== 'child');
        for (const n of had) { n.tl.timer = 600; two.push({ n, p: n.tl.post, ...cot(n.tl.post) }); } for (let i = 0; two.length < 2 && posts[i] && folk[i]; i++) { const n = folk[i], p = posts[i]; n.tl.post = p; p.taken = n; C.stand(n); n.tl.timer = 600; two.push({ n, p, ...cot(p) }); } window.__sit = two; return { sat: had.length, posts: posts.length, folk: folk.length, all: C.posts.filter((p) => p.seat).map((p) => [p.id, p.kind, !!p.taken, !!p.bad, Math.round(at(p)), !!cot(p)]).slice(0, 12), sitting: two.map((q) => [q.n.sitting, q.n.tl.mode, q.p.id]) };
      }); await frames(8); await shot('sit_1');
      await E(() => { const q = window.__sit[0]; if (q) q.e.place.life = q.e.place.life.filter((l) => l !== q.l); }); await frames(20); await shot('sit_2');
      const now = await E(() => window.__sit.map((q) => ({ sits: q.n.sitting, mode: q.n.tl.mode, onIt: q.n.tl.post === q.p, live: q.n.inUse, root: +q.n.rig.root.position.y.toFixed(2) })));
      const lost = await E(async () => {          // (a thing put into the town makes its walls again: nobody may stand in the wall meanwhile)
        const C = window.__preview.game._game.city, l = []; const e = [...C.tiles.values()].find((t) => t.e.place && R0(C, t)).e; function R0(c, t) { const x = c.wx(c.state.pos) - t.x0, y = c.wy(c.state.pos) - t.y0; return x >= 0 && y >= 0 && x < 1000 && y < 1000; }
        (e.place.dressSolids || (e.place.dressSolids = [])).push({ x: 1, y: 1, r: 0.1 }); let made = 0;
        for (let i = 0; i < 12; i++) { await new Promise((r) => { const f0 = window.__preview.frames, w = () => (window.__preview.frames > f0 ? r() : setTimeout(w, 4)); w(); }); for (const t of C.tiles.values()) if (t.e === e && !t.done) made++; if (C.net.room(C.wx(C.state.pos), C.wy(C.state.pos)) === -1) l.push(i); }
        return { pictures_it_was_made_in: made, pictures_without_walls: l };
      });
      check('sit: the walls stay while the town is made again', lost.pictures_without_walls.length === 0, lost);
      check('sit: two sit on their cots', sat.sitting.length === 2 && sat.sitting.every((q) => q[0] && q[1] === 'post'), sat); check('sit: his cot goes and he stands up; the other one stays seated', now.length === 2 && !now[0].sits && !now[0].onIt && now[0].mode !== 'post' && now[1].sits && now[1].onIt, now);
    } else {
      const run = { market: [AT.market, 9], lane: [AT.lane, 10], gate: [AT.gate, 9], night: [AT.market, 22], horse: [AT.market, 10], fear: [AT.lane, 10], scene: [AT.lane, 10], town: [AT.town, 9], village: [AT.village, 9], road: [AT.road, 10] }[part]; await hour(run[1]); await go(run[0]);
      let s = await until((x) => x.live >= Math.max(2, x.want - 1), 25000); await frames(6); await shot(part + '_1'); const seen1 = await inView(); console.log('  ' + JSON.stringify(s)); await watch(true);
      // (the ride comes after the night: in the morning the stalls from 75 m on stood open with goods and nobody all day)
      if (/^(market|horse)$/.test(part)) { const l = await E(() => { const F = window.__preview.game._game.city.folk, o = [...F.sites.values()].filter((q) => q.open && !q.shut); return { stalls: o.length, nobody: o.filter((q) => !q.people.some((p) => p.role === 'seller')).map((q) => [Math.round(q.x), Math.round(q.y)]) }; }); check(`${part}: every open stall has its seller`, l.stalls > 5 && !l.nobody.length, l); }
      if (part === 'horse') {
        const ok = await E(async () => { const h = window.__preview.game._game.city.h, m = h.mount; if (!m.horse) await m.spawnHorse(); m.horse.pos.copy(h.state.pos); m.horse.yaw = h.state.yaw; m.horse.state = 'waiting'; m.mount(); m.gait = 2; return !!m.riding; }); check('horse: he is on the horse', ok);
      }
      if (part === 'fear') {
        const mid = await E(() => { const C = window.__preview.game._game.city; const n = C.live.slice().sort((a, b) => a.obj.position.distanceTo(C.state.pos) - b.obj.position.distanceTo(C.state.pos)); const p = C.state.pos.clone(); C.bus.emit('Commotion', { pos: p, radius: 30, kind: 'fight' }); return n.length; }); await frames(12); await shot('fear_2'); const pp = await P(); check('fear: they run, cower or stand up', pp.filter((x) => /flee|afraid|cower|brave|stepping/.test(x.mode)).length >= 1, pp.map((x) => [x.role, x.mode, x.d])); await E(() => window.__preview.city.calmNow());
        // (he who runs goes on to where he runs to, 20 m at 3.5 m/s or more, 5.7 s: so it waits by the game's time, 6 s at least and 10 at the most; on a slow machine 6 s of the clock were 1 of the game)
        const fears = async () => (await P()).filter((x) => /flee|afraid|cower/.test(x.mode)).length, t1 = (await S()).t; await page.keyboard.down('KeyW'); for (;;) { await frames(2); const t = (await S()).t - t1; if (t > 10 || t > 6 && await fears() <= 1) break; } await page.keyboard.up('KeyW');
        const p2 = await P(); check('fear: then the day goes on', p2.filter((x) => /flee|afraid|cower/.test(x.mode)).length <= 1, { after_s: +((await S()).t - t1).toFixed(1), them: p2.map((x) => [x.role, x.mode]) }); void mid;
      } else if (part === 'scene') {
        await E(() => { window.__preview.game._game.sabha = new Proxy({ on: true }, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && k !== 'then' ? () => null : undefined) }); }); await frames(3); check('scene: nobody in a room with other players', (await S()).live === 0); await E(() => { window.__preview.game._game.sabha = null; }); await frames(6); check('scene: and back after it', (await S()).live > 2, (await S()).live);
      } else { await walk(Number(process.env.CITY_S || 14)); await shot(part + '_2'); const seen2 = await inView(); check(`${part}: enough in view after a walk`, seen2.length >= Math.max(part === 'road' ? 0 : 1, NEED[part] - (part === 'horse' ? 4 : part === 'gate' ? 2 : 1)), seen2);          // (at the gate he then stands before the walls of its passage, 4 m of road between them: the guard may be the only one just now; how many he sees on the whole way is asked below)
        await walk(Number(process.env.CITY_S || 14) / 2, ['KeyW', 'ShiftLeft']); const stallsNow = async (w) => console.log('  STALLS ' + part + ' ' + w, JSON.stringify(await E(() => { const C = window.__preview.game._game.city, F = C.folk, st = C.state, hy = C.wy(st.pos), hx = C.wx(st.pos), l = []; const id = (p) => p.role + (p.wait ? ' WAIT(taken by ' + (!p.wait.taken ? 'nobody' : p.wait.taken === F ? 'market' : p.wait.taken.c ? p.wait.taken.c.id + ' ' + p.wait.taken.role + (C.live.includes(p.wait.taken) ? ' live ' + p.wait.taken.tl.mode + ' at ' + Math.round(C.wx(p.wait.taken.obj.position)) + ',' + Math.round(C.wy(p.wait.taken.obj.position)) : ' GONE') : '?') + (p.site.t.posts.includes(p.wait) ? '' : ' OLD POST') + ')' : '') + (p.empty ? ' EMPTY ' + (p.empty - C.t).toFixed(0) : '') + (p.hide ? ' HIDE' : '') + (p.n ? ' BODY ' + p.n.tl.mode : '') + ' lod' + (p.x_ && p.x_.lod);
          for (const T of C.tiles.values()) for (const s of T.stalls || []) { const dy = s.y - hy, dx = s.x - hx; if (Math.abs(dx) > 25 || dy < -14 || dy > 32) continue; const z = F.sites.get(Math.round(s.x * 10) + ':' + Math.round(s.y * 10)); l.push([Math.round(s.x), Math.round(s.y), 'ahead ' + Math.round(dy), F.sees(s.x, s.y, 1) ? 'SEEN' : '-', !z ? 'NO SITE' : z.shut ? 'shut' : z.open ? 'open' : 'closed', z ? z.people.map(id).join(', ') || 'NOBODY' : '', z && !z.seller ? 'no place for a seller' : ''].join(' ')); } return l; }), null, 1)); await stallsNow('before the picture'); await shot(part + '_3'); await stallsNow('after the picture'); console.log('  third picture', JSON.stringify(await inView()), JSON.stringify(await E(() => { const C = window.__preview.game._game.city, p = C.state.pos; return { at: [Math.round(C.wx(p)), Math.round(C.wy(p))], v: C.speedNow(), riding: !!C.h.mount.riding }; })));
        if (part === 'market') {          // (a scene's things put into the town make its walls again: the stalls keep their people)
          const kept = await E(async () => {
            const C = window.__preview.game._game.city, F = C.folk, t = [...F.sites.values()][0].t, had = F.people.filter((p) => p.role !== 'buyer').map((p) => p.id); (t.e.place.dressSolids || (t.e.place.dressSolids = [])).push({ x: 1, y: 2, r: 0.1 });
            const t0 = C.t; let t1 = 0; while (C.t < t0 + 15 && !(t1 && C.t > t1 + 1.5)) { if (!t1 && [...F.sites.values()][0]?.t !== t) t1 = C.t; const f0 = window.__preview.frames; await new Promise((r) => { const w = () => (window.__preview.frames > f0 ? r() : setTimeout(w, 4)); w(); }); } const now = new Set(F.people.map((p) => p.id));
            return { sellers: had.length, gone: had.filter((id) => !now.has(id)).length, made_again: !!t1 };
          });
          check('market: the stalls keep their sellers when the town is made again', kept.sellers > 2 && kept.made_again && kept.gone === 0, kept);
        }
        if (part === 'horse') await E(() => window.__preview.game._game.city.h.mount.dismount(true)); }
      check(`${part}: in view when he arrives`, seen1.length >= NEED[part], seen1); const w = await watch(false); await judge(part, w, part === 'night' ? 2 : part === 'road' ? 1 : part === 'gate' || part === 'village' ? 3 : 5); report.numbers[part] = { ...w, state: await S() }; console.log('  ' + JSON.stringify((await S()).stat));
    }
  }
  check('no error in the page', !report.errors.filter((e) => !/404|Failed to load/.test(e)).length, report.errors.slice(0, 5));
} catch (e) { failed = true; console.log('FAIL Error ' + (e && e.stack || e)); report.errors.push(String(e)); }
fs.writeFileSync(path.join(OUT, `${PARTS.join('_').slice(0, 40)}_${TAG}.json`), JSON.stringify(report, null, 1)); await browser.close(); server.close(); console.log(failed ? 'FAILED' : 'PASSED'); process.exit(failed ? 1 : 0);
