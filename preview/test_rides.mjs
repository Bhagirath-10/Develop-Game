// Automatic check of other people's mounts (src/game/player/rides.js): a world horse with its keeper near the start,
// taken with the context key (F): the keeper is pulled down and shouts, a Crime { kind: 'horse_theft' } is emitted;
// ridden (faster than walking), left; the keeper walks to it; the hero's own horse still comes to the whistle; a
// bullock cart taken too.  Desktop, 1280 x 720, ?q=low.
//   node preview/test_rides.mjs            (after: npm run build)
// Writes preview/out/rides/report.json and the pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('RIDES_ONLY', ['fight', 'ways'], true);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'rides');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const R = { started: new Date().toISOString(), checks: [], errors: [], console: [], shots: [] };
let failed = false;
const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/?q=low`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const loadErr = await E(() => window.__preview.errors.slice());
  check('page loaded', loadErr.length === 0 && (await E(() => !!(window.__preview.hero && window.__preview.hero.rides))), loadErr);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const S = () => E(() => { const h = window.__preview.hero; return { ...h.state(), rides: h.rides.state() }; });
  const until = async (what, fn, ms = 90000) => {
    const end = Date.now() + ms * (process.env.CI ? 3 : 1);
    for (;;) { const s = await S(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, { ctx: s.context, mount: s.mount, rides: s.rides }); return s; } await frames(1); }
  };
  const shot = async (file, note) => { await frames(2); const f = path.join(OUT, `${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); };
  const key = async (k) => { await page.keyboard.press(k); await frames(2); };
  const hold = async (k, n = 4) => { await page.keyboard.down(k); await frames(n); await sleep(400); await frames(1); await page.keyboard.up(k); await frames(2); };

  let s;
  all: { if (process.env.RIDES_ONLY) break all;          // RIDES_ONLY=fight: only part 7, RIDES_ONLY=ways: only part 8
  // ---------------------------------------------------------------- 1. a world horse with its keeper near the start
  step('a world horse near the start');
  s = await until('a horse at a tie post near the start, its keeper there', (x) => x.rides.list.some((r) => r.role === 'tether' && r.dist < 45 && r.owner && r.owner.loaded), 120000);
  const horse = s.rides.list.find((r) => r.role === 'tether');
  check('a world horse (pack horse) exists near the start, with its keeper', !!horse && horse.dist < 45 && !!horse.owner, s.rides.list);
  check('few world mounts near the hero (the cap)', s.rides.list.length <= s.rides.max && s.rides.max <= 3, { n: s.rides.list.length, max: s.rides.max });
  const q0 = await E(() => window.__preview.quality());
  R.perf = { start: { tier: q0.tier, calls: q0.calls } };
  await E((id) => window.__preview.hero.rides.nextTo(id, 5), horse.id); await frames(6);
  await shot('1_world_horse', 'a pack horse at a tie post, its keeper beside it');

  // ---------------------------------------------------------------- 2. take it: the keeper is pulled down and shouts; a crime
  step('take the horse');
  await E((id) => window.__preview.hero.rides.nextTo(id, 1.5), horse.id); await frames(3);
  s = await S();
  check('the context button offers "Take the horse"', s.context === 'take_horse', { context: s.context });
  const prompt = await E(() => [...document.querySelectorAll('.g-prompt.on, .hc-prompt.on')].map((e) => e.textContent).join(' | '));
  check('the prompt says "Take horse"', /Take (the )?horse/.test(prompt), prompt);
  const dharma0 = s.dharma;
  await key('KeyF');
  s = await until('riding the taken horse', (x) => x.mount.riding && x.rides.taken === horse.id, 30000);
  check('F takes the horse: he is in its saddle', s.mount.riding && s.rides.taken === horse.id, { mount: s.mount, taken: s.rides.taken });
  const cr = s.rides.crimes[0];
  check('a Crime { kind: horse_theft } is emitted, seen (the keeper was there)', !!cr && cr.kind === 'horse_theft' && cr.witnessed === true && !!cr.victimId, s.rides.crimes);
  const own = s.rides.list.find((r) => r.id === horse.id).owner;
  check('the keeper is pulled down and shouts', !!own && ['shoved', 'chase'].includes(own.state) && /thief|horse/i.test(own.said || ''), { owner: own, line: own && own.said });
  check('Dharma goes down for the theft', s.dharma < dharma0, { before: dharma0, after: s.dharma });
  await shot('2_taken', 'the horse taken: the keeper pushed back, shouting');

  // ---------------------------------------------------------------- 3. ride it: faster than walking (a pack horse: slower than a war horse)
  step('ride');
  for (let i = 0; i < 3; i++) await key('KeyW');
  s = await until('the taken horse at a canter', (x) => x.mount.horse && x.mount.horse.speed > 4, 60000);
  const walk = 1.39;     // manifest speeds_mps.walk
  check('the taken horse moves much faster than walking', s.mount.horse.speed > walk * 2.5, { speed: s.mount.horse.speed, walk, gait: s.mount.gait });
  check('a pack horse is slower than the hero\'s own horse (its canter under 7.2 m/s)', s.mount.horse.speed < 7.0, { speed: s.mount.horse.speed });
  await shot('3_riding', 'riding the stolen pack horse at a canter');
  for (let i = 0; i < 4; i++) await key('KeyS');
  s = await until('the horse stops', (x) => x.mount.horse && x.mount.horse.speed < 0.3, 60000);
  await key('KeyF');
  s = await until('off the taken horse', (x) => !x.mount.riding && !x.rides.taken, 30000);
  const left = s.rides.list.find((r) => r.id === horse.id);
  check('dismount: the taken horse stays where it was left, his own horse slot is his again', !s.mount.riding && !!left && left.left && !s.rides.taken && (s.mount.horse === null || s.rides.ownHorse), { left, mount: s.mount });

  // ---------------------------------------------------------------- 4. the keeper walks to it later
  step('the keeper comes for his horse');
  s = await until('the keeper walks to his horse', (x) => { const r = x.rides.list.find((q) => q.id === horse.id); return r && r.owner && (r.owner.state === 'fetch' || r.owner.state === 'hold'); }, 120000);
  const k1 = s.rides.list.find((r) => r.id === horse.id);
  check('the owner walks to the left horse (or has it back)', !!k1 && !!k1.owner && ['fetch', 'hold'].includes(k1.owner.state), k1);

  // ---------------------------------------------------------------- 5. his own horse still comes to the whistle
  step('whistle the own horse');
  // (away from the left pack horse first: on a slow runner its keeper has not led it off yet, and by two horses the
  // nearer one is offered: his own horse came to wait 1.8 m off, the pack horse stood 1.1 m off)
  await E((id) => { const P = window.__preview, h = P.hero._h; const R = h.rides.list.find((q) => q.id === id);
    const p = h.state.pos.clone(); if (R && R.x) { const a = p.clone().sub(R.x.pos).setY(0); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); p.copy(R.x.pos).addScaledVector(a.normalize(), 14); }
    h.state.pos.copy(h.freeSpot(p, 6, 0.5)); h.state.yaw = h.state.camYaw = h.state.yaw + Math.PI; }, horse.id); await frames(2);
  await key('KeyH');
  s = await until('his own horse comes and waits', (x) => x.mount.horse && x.mount.horse.state === 'waiting' && x.rides.ownHorse, 400000);
  check('his own horse still comes to the whistle', !!s.mount.horse && s.mount.horse.state === 'waiting' && s.rides.ownHorse, s.mount);
  await E(() => window.__preview.hero.nextTo('horse')); await frames(3);
  s = await S();
  check('by his own horse the context is Mount (not take)', s.context === 'mount', { context: s.context });
  await key('KeyF');
  s = await until('on his own horse', (x) => x.mount.riding, 30000);
  check('he rides his own horse again', s.mount.riding && !s.rides.taken, s.mount);
  await key('KeyF'); s = await until('off his own horse', (x) => !x.mount.riding, 30000);

  // ---------------------------------------------------------------- 6. a bullock cart: take it from the carter, drive slowly, step down
  step('a bullock cart');
  // (the horse was stolen before people: the watch is after him, and beside a watchman the button is "Yield", as it should be)
  await E(() => window.__preview.game.heat.reset());
  await E(() => { const h = window.__preview.hero._h; const p = h.state.pos.clone(); p.x += 14; p.z += 10; h.state.pos.copy(h.freeSpot(p, 15, 2)); });
  await frames(2);
  const cartId = await E(() => window.__preview.hero.rides.spawn('cart', 10));
  check('a carter and his bullock cart', !!cartId, cartId);
  if (cartId) {
    s = await until('the carter is there', (x) => { const r = x.rides.list.find((q) => q.id === cartId); return r && r.owner && r.owner.loaded; }, 60000);
    await E((id) => window.__preview.hero.rides.nextTo(id, 1.8), cartId); await frames(3);
    s = await S();
    check('the context button offers "Take the cart"', s.context === 'take_cart', { context: s.context });
    await shot('4_cart', 'a bullock cart and its carter on the road');
    await E((id) => window.__preview.hero.rides.nextTo(id, 1.8), cartId); await frames(2);
    s = await S(); const cr0 = s.rides.list.find((q) => q.id === cartId);
    check('the carter halts for the hero beside his cart', cr0 && cr0.speed < 0.6, cr0);
    await key('KeyF');
    s = await until('driving the cart', (x) => x.mount.driving && x.rides.taken === cartId, 30000);
    const c2 = s.rides.crimes[s.rides.crimes.length - 1];
    check('taking the cart: a theft (vehicle cart), the carter pulled down', s.mount.driving && c2 && c2.kind === 'theft' && c2.vehicle === 'cart', s.rides.crimes);
    for (let i = 0; i < 4; i++) await key('KeyW');
    s = await until('the cart rolls', (x) => x.mount.chariot && x.mount.chariot.speed > 1, 60000);
    check('the cart is slow (oxen: under 3 m/s at its fastest)', !!s.mount.chariot && s.mount.chariot.speed > 1 && s.mount.chariot.speed < 3, s.mount.chariot);
    await shot('5_cart_driven', 'driving the stolen bullock cart');
    await key('KeyF');
    s = await until('off the cart', (x) => !x.mount.driving && !x.rides.taken, 30000);
    check('step down: the cart stays, his own chariot slot is his again', !s.mount.driving && !s.rides.taken && (!s.mount.chariot || s.mount.chariot.vehicle !== 'cart'), s.mount);
  }
  }

  // ---------------------------------------------------------------- 7. in a fight, in a crowd, beaten in the saddle, a mission's chariot
  fight: { if (process.env.RIDES_ONLY === 'ways') break fight;
  step('a fight beside his horse');
  // an open place, no watch after him, nobody hurts him, his own horse at his side
  const place = async () => {
    await E(async () => { const P = window.__preview, h = P.hero._h, g = P.game._game, m = h.mount; if (m.riding) m.dismount(true); if (m.driving) m.leaveChariot(); g.heat.clear(true); g.sys.heroHp = 100;
      if (!window.__blow) { window.__blow = g.sys.hurtHero; g.sys.hurtHero = () => {}; }
      for (const n of [...g.npcs.values()]) if (n.localId === 'test_bandit') g.despawnNpc(n.id);
      h.state.pos.copy(h.freeSpot(window.__open || (window.__open = h.state.pos.clone()), 12, 3)); if (!m.horse) await m.spawnHorse();
      // (open: the carter's cart he drove a moment ago stood here, his horse was put between its oxen and never made a step)
      for (const R of [...h.rides.list]) if (!R.taken && R !== window.__cart && R.x.pos.distanceTo(h.state.pos) < 25) h.rides.despawn(R);
      const x = m.horse; x.state = 'waiting'; x.shy = null; x.speed = 0; x.yaw = h.state.yaw; x.pos.copy(h.state.pos); x.pos.x += Math.cos(x.yaw) * 1.5; x.pos.z -= Math.sin(x.yaw) * 1.5; }); await frames(3); };
  await place();
  await E(() => { const h = window.__preview.hero._h; h.weapons.choose('sword'); window.__preview.hero.spawnFoe(2.6); h.state.yaw = h.state.camYaw = Math.atan2(h.mount.horse.pos.x - h.state.pos.x, h.mount.horse.pos.z - h.state.pos.z); });
  s = await until('a foe beside him, the sword drawn', (x) => x.drawn, 30000); await frames(3);
  const said = await E(() => [...document.querySelectorAll('.g-prompt.on, .hc-prompt.on')].map((e) => e.textContent).join(' | '));
  await key('KeyF'); await sleep(700); s = await S();
  check('a fight beside his horse, the sword drawn: the prompt says Mount and F gets on (it was the kick)', /Mount/.test(said) && s.mount.riding, { prompt: said, riding: s.mount.riding, melee: s.melee });

  // somebody right in the way of a trot and of a gallop: he steps aside, the horse is not held for good
  step('a man in the way');
  for (const [gait, word, v] of [[2, 'trot', 3.6], [4, 'gallop', 11]]) {
    await place(); await E(() => window.__preview.hero._h.mount.mount()); await sleep(700);
    await E(([gait, v]) => { const P = window.__preview, h = P.hero._h, g = P.game._game, m = h.mount, x = m.horse; m.gait = gait; x.speed = v;
      const f = { x: Math.sin(x.yaw), z: Math.cos(x.yaw) }; const n = [...g.npcs.values()].find((q) => q.obj && !q.gone && !q.down && !q.watch && !q.rides && q.obj.visible); if (!n) return; const p = x.pos.clone(); p.x += f.x * 4; p.z += f.z * 4; n.pos.copy(p.sub(g.root.position)); n.obj.position.copy(n.pos); window.__at = x.pos.clone(); }, [gait, v]);
    // (until he is past him, a minute at the most: a slow machine draws few pictures in 6 s, he was 5 m on and trotting)
    await sleep(6000); await page.waitForFunction(() => { const x = window.__preview.hero._h.mount.horse; return x && x.pos.distanceTo(window.__at) > 6.2; }, null, { timeout: 60000, polling: 300 }).catch(() => {}); await frames(4); const r = await E(() => { const m = window.__preview.hero._h.mount; return { gait: m.gait, speed: +m.horse.speed.toFixed(1), went: +m.horse.pos.distanceTo(window.__at).toFixed(1), blocked: window.__preview.hero._h.state.blocked }; });
    check(`at a ${word} a man is in the way: he steps aside and the horse goes on (it stood there for good)`, r.gait > 0 && r.speed > 2 && r.went > 6, r);
  }

  // beaten to 0 in the saddle: he falls and lies on the ground, the horse steps away from him; then he gets up
  step('beaten in the saddle');
  await place();
  // (a carter's cart has stopped right where he sits on his horse: he lay between the oxen, under its pole)
  const cart = await E(async () => { const h = window.__preview.hero._h; let R = h.rides.list.find((q) => q.kind === 'cart' && !q.taken); if (!R) for (const d of [8, 25, 60, -40]) { R = await h.rides.spawn('cart', h.state.pos.clone().add({ x: Math.sin(h.state.yaw) * d, y: 0, z: Math.cos(h.state.yaw) * d })); if (R) break; }
    window.__cart = R; return !!R; });
  await E(() => window.__preview.hero._h.mount.mount()); await sleep(700);
  await E(() => { const x = window.__preview.hero._h.mount.horse, R = window.__cart; if (!R) return; R.x.yaw = x.yaw + 0.6; R.x.pos.set(x.pos.x - Math.sin(R.x.yaw) * 1.4, x.pos.y, x.pos.z - Math.cos(R.x.yaw) * 1.4); }); await frames(3);
  await E(() => { const g = window.__preview.game._game; g.sys.hurtHero = window.__blow; g.sys.hitBy = null; g.sys.heroHp = 0; }); let low = 0, off = false;
  for (let i = 0; i < 60; i++) { const q = await E(() => { const h = window.__preview.hero._h; return { r: h.mount.riding, x: h.hero.rig.root.rotation.x }; }); if (!q.r) off = true; low = Math.min(low, q.x); if (low < -1.2) break; await frames(1); }
  await shot('6_beaten', 'beaten in the saddle: he lies on the ground, the horse steps away');
  // from his feet to his head against the line from the cart's tail to its pole's end
  const under = await E(() => { const s = window.__preview.hero._h.state, R = window.__cart; if (!R) return null; let m = 99; for (let i = 0; i <= 12; i++) for (let k = 0; k <= 16; k++) { const a = 1.75 * i / 12, b = -0.8 + 3.2 * k / 16;
    m = Math.min(m, Math.hypot(s.pos.x - Math.sin(s.yaw) * a - R.x.pos.x - Math.sin(R.x.yaw) * b, s.pos.z - Math.cos(s.yaw) * a - R.x.pos.z - Math.cos(R.x.yaw) * b)); } return +m.toFixed(2); });
  check('beaten in the saddle beside a carter\'s cart: he does not lie under it or between its oxen', cart && under > 0.6, { cart, under });
  s = await until('he is up again', (x) => x.hp > 0, 30000); await sleep(2500); await frames(3);
  const gone = await E(() => { const h = window.__preview.hero._h; return { horse: +h.mount.horse.pos.distanceTo(h.state.pos).toFixed(1), up: +h.hero.rig.root.rotation.x.toFixed(2) }; });
  check('beaten to 0 in the saddle: he falls off and lies on the ground, the horse steps away, he gets up', off && low < -1.2 && gone.horse > 2.5 && Math.abs(gone.up) < 0.1, { off, lying: +low.toFixed(2), ...gone });

  // his own horse and a carter's cart, one before him and one behind: the button is the one's he faces, also when the other is a little nearer
  await place(); const two = await E(() => { const h = window.__preview.hero._h, s = h.state, x = h.mount.horse, R = window.__cart; if (!R) return null; const y0 = s.yaw, f = [Math.sin(y0), Math.cos(y0)], o = {};
    for (const [n, hd, cd, turn] of [['horse', 1.9, 1.5, 0], ['cart', 1.5, 1.9, Math.PI]]) { s.yaw = y0 + turn; x.pos.set(s.pos.x + f[0] * hd, s.pos.y, s.pos.z + f[1] * hd); R.x.pos.set(s.pos.x - f[0] * cd, s.pos.y, s.pos.z - f[1] * cd); o[n] = h.contextAction(); }
    s.yaw = y0; return o; });
  check('his own horse and a cart in reach: the button is the one\'s he faces (it stole the cart behind his back)', two && two.horse === 'mount' && two.cart === 'take_cart', two);
  await E(() => { const R = window.__cart; if (R) window.__preview.hero._h.rides.despawn(R); });          // (his button is the horse's again, not the cart's)
  // the ground of a place comes after the horse (a slow phone): the waiting horse is put on it, and he can mount
  step('the ground comes later');
  await place(); for (const d of [-3, 3]) { await E((v) => { const h = window.__preview.hero._h, x = h.mount.horse; x.state = 'waiting'; x.shy = null; x.pos.y = h.state.pos.y + v; }, d);
    await page.waitForFunction(() => { const h = window.__preview.hero._h; return Math.abs(h.mount.horse.pos.y - h.state.pos.y) < 1; }, null, { timeout: 30000, polling: 200 }).catch(() => {});
    const q = await E(() => { const h = window.__preview.hero._h; return { off: +(h.mount.horse.pos.y - h.state.pos.y).toFixed(2), act: h.contextAction() }; }); check(`his horse ${d} m off the ground is put on it`, Math.abs(q.off) < 1 && q.act === 'mount', q); }

  { const q = await E(async () => { const h = window.__preview.hero._h, x = h.mount.horse, was = h.floorAt, y = x.pos.y; h.floorAt = () => y + 1.5; try { for (let k = 0; k < 4; k++) h.mount.footing(x, 0.6); } finally { h.floorAt = was; } const up = +(x.pos.y - y).toFixed(2); x.pos.y = y; return { up }; });
    check('in a boat (its deck is the hero\'s floor) a horse left in the water stays where it stands', q.up === 0, q); }

  // a mission puts him on a chariot that stands far off: it is brought to him, he does not jump through the world
  step('a chariot parked far off');
  await place();
  const jump = await E(async () => { const P = window.__preview, h = P.hero._h, g = P.game._game, m = h.mount; if (!m.chariot) await m.spawnChariot('test_far', 0); const c = m.chariot; c.state = 'waiting'; c.pos.copy(h.freeSpot(h.state.pos.clone().add({ x: 60, y: 0, z: 20 }), 10, 2));
    const p = h.state.pos.clone(), far = c.pos.distanceTo(p); m.wanted = 'test_far'; await m.missionVehicle('test_far');          // (`wanted` as the mission's event sets it)
    return { far: +far.toFixed(1), moved: +h.state.pos.distanceTo(p).toFixed(1), driving: m.driving }; });
  check('a mission\'s chariot that stands far off is brought to him (he was put where it stood)', jump.driving && jump.far > 30 && jump.moved < 5, jump);
  await E(() => { const m = window.__preview.hero._h.mount; m.leaveChariot(); });

  }
  // ---------------------------------------------------------------- 8. the ways of a horse and a chariot (src/game/player/ridepath.js), stepped with a fixed time
  ways: { if (process.env.RIDES_ONLY === 'fight') break ways;
  step('lanes, walls, trees, the whistle, a scene');
  await E(async () => { const P = window.__preview, h = P.hero._h, m = h.mount, w = h.world, V = h.state.pos.constructor, g = P.game._game; g.sys.hurtHero = () => {}; g.heat.clear(true);
    if (m.riding) m.dismount(true); if (m.driving) m.leaveChariot(); if (!m.horse) await m.spawnHorse(); if (!m.chariot) await m.spawnChariot('test_far', 0);
    const f = (x) => new V(Math.sin(x.yaw), 0, Math.cos(x.yaw)), wall = (p, d, l) => !!h.wallAhead(p, d, l - 0.3);
    window.__W = {
      at: (x, y, yaw) => { if (m.riding) m.dismount(true); if (m.driving) m.leaveChariot(); const p = h.freeSpot(w.toLocal(x, y), 20, 1.4); h.state.pos.copy(p); h.state.yaw = h.state.camYaw = yaw; g.sys.vehicle = null; return p; },
      on: (car, yaw) => { const x = car ? m.chariot : m.horse; x.state = 'waiting'; x.shy = null; x.speed = 0; x.pos.copy(h.state.pos); x.yaw = yaw; if (car) m.board(true); else m.mount(); x.pos.copy(h.state.pos); x.yaw = yaw; return x; },
      // so many seconds on the reins; how often the nose was in a wall, or a wall was driven through
      drive: (x, sec, st) => { const len = m.riding ? 1.2 : 3.7, r = { nose: 0, through: 0, p0: x.pos.clone() }; for (let t = 0; t < sec; t += 0.05) { const a = x.pos.clone(); m.drive(0.05, typeof st === 'function' ? st(t) : st); const v = x.pos.clone().sub(a).setY(0), l = v.length(); if (l > 0.01 && wall(a, v.normalize(), l)) r.through++; if (wall(x.pos, f(x), len - 0.15)) r.nose++; } r.went = +x.pos.distanceTo(r.p0).toFixed(1); return r; } }; });
  const lane = [8.8099, 9.64];
  let w1 = await E(([a, b]) => { const W = window.__W, h = window.__preview.hero._h, m = h.mount; W.at(a, b, 1.57); const x = W.on(true, 1.57), d = { x: 0, z: 0 }, turn = (k) => { d.x = Math.sin(x.yaw + k); d.z = Math.cos(x.yaw + k); return { dir: d, mag: 1, hold: true }; };
    m.gait = 2; const go = W.drive(x, 5, {}), tries = [1.4, -1.4, 2.2, -2.2].map((k) => W.drive(x, 4, () => turn(k))); return { go, nose: tries.reduce((n, r) => n + r.nose, 0), through: tries.reduce((n, r) => n + r.through, go.through) }; }, lane);
  check('a chariot turned in a narrow lane: its horses never stand in a wall, and it never drives through a house', !w1.nose && !w1.through, w1);
  let w2 = await E(([a, b]) => { const W = window.__W, m = window.__preview.hero._h.mount; W.at(a, b, 1.57); const x = W.on(true, 1.57); m.gait = 2; W.drive(x, 8, {}); const p = x.pos.clone(), y = x.yaw; const r = W.drive(x, 5, () => ({ dir: { x: -Math.sin(x.yaw), z: -Math.cos(x.yaw) }, mag: 1, hold: true }));
    const back = +((p.x - x.pos.x) * Math.sin(y) + (p.z - x.pos.z) * Math.cos(y)).toFixed(1); m.gait = 0; x.speed = 0; const q = x.pos.clone(); W.drive(x, 2, (t) => (t === 0 ? { slower: true } : {})); return { back, tap: +x.pos.distanceTo(q).toFixed(2), ...r }; }, lane);
  check('at the end of a lane the stick pulled back drives the chariot back; one tap on Slower at a halt is a step back', w2.back > 1.5 && w2.tap > 0.6 && !w2.through, w2);
  let w3 = await E(() => { const W = window.__W, h = window.__preview.hero._h, w = h.world, m = h.mount, V = h.state.pos.constructor, T = w.tiles.get('t_08_09').place.trees.filter((t) => (t.model ?? 0) !== 7), out = []; W.at(8.69, 9.28, 0);
    for (let i = 0; i < T.length && out.length < 8; i += 5) for (let k = 0; k < 8; k++) { const a = k * 0.8, t = w.toLocal(8 + T[i].pos[0] / 1000, 9 + T[i].pos[1] / 1000), d = new V(Math.sin(a), 0, Math.cos(a)), s = new V(d.z, 0, -d.x), p = t.clone().addScaledVector(d, -14); p.y = w.heightAt(p, false) ?? 0;
      if ([0, 3, -3].some((e) => { const q = p.clone().addScaledVector(s, e); return h.bumpInto(q) || h.wallAhead(q, d, 26); })) continue; let only = true; for (let r = 2; r < 22; r += 0.7) for (const e of [-1.6, 0, 1.6]) if (Math.abs(r - 14) > 1.6 && h.bumpInto(p.clone().addScaledVector(d, r).addScaledVector(s, e))) only = false; if (!only) continue;
      // (one that was held long before the tree met something else: that run says nothing about trees)
      if (m.riding) m.dismount(true); h.state.pos.copy(p); const x = W.on(false, a); m.gait = 3; x.speed = 7; W.drive(x, 2.9, {}); const far = +((x.pos.x - t.x) * d.x + (x.pos.z - t.z) * d.z).toFixed(1); if (far < -4) break; out.push(far > 1 ? far : [far, h.state.blocked, m.gait, i, k]); break; } return out; });
  check('a canter straight at a lone tree: the horse goes round it by itself (it stopped dead at the trunk)', w3.length >= 4 && w3.filter((d) => !Array.isArray(d)).length >= w3.length - 1, w3);
  let w8 = await E(async () => { const W = window.__W, h = window.__preview.hero._h, m = h.mount, g = window.__preview.game._game, r = [], C = m.chariot; W.at(8.69, 9.28, 0);
    // his own chariot stands across the way: at a canter straight at it, and from a stand before it
    for (const [off, gait, v, sec] of [[14, 3, 7, 3.4], [3.6, 2, 0, 7]]) { W.at(8.69, 9.28, 0); const x = W.on(false, 0); C.state = 'waiting'; C.yaw = 1.57; C.pos.copy(x.pos); C.pos.x -= 1.2; C.pos.z += off; const p0 = x.pos.clone(); let min = 9;
      m.gait = gait; x.speed = v; for (let t = 0; t < sec; t += 0.05) { C.C.g.position.copy(C.pos); g.solid.step(0.0001); m.drive(0.05, {}); const f = C.pos.x - 0.8, l = Math.max(f, Math.min(C.pos.x + 3.3, x.pos.x)); min = Math.min(min, Math.hypot(x.pos.x - l, x.pos.z - C.pos.z)); if (m.gait === 0) m.gait = gait; } r.push([+min.toFixed(2), +(x.pos.z - C.pos.z).toFixed(1)]); m.dismount(true); } return r; });
  check('a chariot stands across his way: the horse goes round it, not through it, at a canter and from a stand', w8.every(([min, past]) => min > 0.8 && past > 1), w8);
  let w4 = await E(([a, b]) => { const W = window.__W, h = window.__preview.hero._h, m = h.mount, V = h.state.pos.constructor, r = []; for (const s of [1, -1]) { W.at(a, b, 1.57); const x = W.on(false, 1.57), l = new V(Math.cos(x.yaw) * s, 0, -Math.sin(x.yaw) * s); for (let k = 0; k < 80 && !h.wallAhead(x.pos, l, 0.2); k++) x.pos.addScaledVector(l, 0.1); h.state.pos.copy(x.pos); m.dismount(); const d = h.state.pos.clone().sub(x.pos).setY(0), n = d.length(); r.push([+n.toFixed(1), !!h.wallAhead(x.pos, d.normalize(), n - 0.3)]); } return r; }, lane);
  check('he gets off beside a wall on the free side, never behind the wall', w4.every(([d, wall]) => d < 2.2 && !wall), w4);
  let w5 = await E(([a, b]) => { const W = window.__W, h = window.__preview.hero._h, m = h.mount, w = h.world, V = h.state.pos.constructor, r = { seen: 0, through: 0, came: 0, n: 0, pops: [], secs: [] }; h.camera.updateMatrixWorld();
    for (const [dx, dz] of [[45, 20], [-40, 25], [10, -50], [-20, -45]]) { W.at(a, b, 1.57); const s = h.state, x = m.horse, f = new V(Math.sin(s.camYaw), 0, Math.cos(s.camYaw)); x.pos.copy(h.freeSpot(s.pos.clone().add(new V(dx, 0, dz)), 20, 1)); m.comeTo(x); r.n++;
      for (let t = 0; t < 60 && x.state === 'coming'; t += 0.05) { const p = x.pos.clone(), ways = h.game.sys.ways; if (ways) ways.tick(0.05); m.come(x, 0.05); r.t = +t.toFixed(0); const v = x.pos.clone().sub(p).setY(0), l = v.length(); if (l > 2) { const q = x.pos.clone().sub(s.pos).setY(0); r.pops.push([+l.toFixed(0), +q.length().toFixed(1)]); if (q.normalize().dot(f) > 0.3) r.seen++; } else if (l > 0.01 && wallHit(h, p, v, l)) r.through++; }
      r.secs.push(r.t); if (x.state === 'waiting' && x.pos.distanceTo(s.pos) < 5) r.came++; } return r; function wallHit(h, p, v, l) { return !!h.wallAhead(p, v.normalize(), l - 0.3); } }, lane);
  check('called into a lane from behind the houses the horse comes, through no wall, and is never put down before his eyes', w5.came === w5.n && !w5.seen && !w5.through, w5);
  let w6 = await E(() => { const W = window.__W, h = window.__preview.hero._h, m = h.mount, g = window.__preview.game._game; W.at(8.69, 9.28, 0); W.on(false, 0); const p = h.freeSpot(h.state.pos.clone().add({ x: 60, y: 0, z: 0 }), 10, 1); g.placeHero(p.clone().sub(g.root.position), 1); m.drive(0.05, {}); const r = { off: +h.state.pos.distanceTo(p).toFixed(1), horse: +m.horse.pos.distanceTo(p).toFixed(1) };
    W.at(8.69, 9.28, 0); const x = W.on(false, 0); m.gait = 2; x.speed = 3.6; m.update(0.05); g.startCine('test'); m.update(0.05); r.scene = [m.riding, +x.pos.distanceTo(h.state.pos).toFixed(1)]; g.endCine(); m.update(0.05); r.after = m.riding; if (m.riding) m.dismount(true); return r; });
  check('put somewhere else by the story while he rides, he is there and his horse beside him (he was drawn back to it)', w6.off < 1 && w6.horse < 8, w6);
  check('a scene that begins while he rides: he stands, the horse behind him; then he is in the saddle again (it trotted on through the scene)', w6.scene[0] === false && w6.scene[1] > 2 && w6.after === true, w6);
  // (in the ring on the ground: beside the giver on his far side he stands up to 1.6 m outside it, and nothing is offered there)
  await E(() => { const P = window.__preview, h = P.hero._h, g = P.game._game, m = h.mount; if (g.ensureGiver) g.ensureGiver(g.def); P.game.teleport(g.def.giver.npc); g.placeHero(g.free(g.locF0(g.triggers.place(g.def)), 1, 0.3)); const x = m.horse; x.state = 'waiting'; x.pos.copy(h.state.pos); m.mount(); x.pos.copy(h.state.pos); m.dismount(true); }); await frames(4);
  let w7 = await E(() => { const h = window.__preview.hero._h, x = h.mount.horse, a = h.contextAction(); h.state.yaw = Math.atan2(x.pos.x - h.state.pos.x, x.pos.z - h.state.pos.z); return { off: a, turned: h.contextAction(), offered: !!window.__preview.game._game.triggers.offered }; });
  check('off the horse beside the one who gives the mission: the button starts it; turned to the horse it mounts (it only mounted)', w7.off === 'mission' && w7.turned === 'mount', w7);
  }

  const q1 = await E(() => window.__preview.quality());
  (R.perf || (R.perf = {})).end = { tier: q1.tier, calls: q1.calls };
  R.errors.push(...(await E(() => window.__preview.errors.slice())));
  check('no page errors', R.errors.length === 0, R.errors.slice(0, 5));
  R.log = (await S()).rides.log;
  await ctx.close();
} catch (e) { failed = true; console.error('FAIL', e); R.crash = String(e && e.stack || e); }
R.seconds = Math.round((Date.now() - t0) / 1000);
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(R, null, 2));
console.log(`${R.checks.filter((c) => c.ok).length} passed, ${R.checks.filter((c) => !c.ok).length} failed, ${R.seconds} s`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
