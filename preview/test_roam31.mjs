// The free roam as a new player had it (wave 31, "roam").  Each check fails on the game before the fixes:
//   words    a tap opens the bag and the Controls page says so; the horse race's Hindi says "the other rider"
//   race     counted out without a page: who eases off when told to wins on Normal, who gallops till the horse is dry does not
//   saddle   nobody stands inside a mount, in the picture that is drawn (behind it, foes who step up to a rider)
//   car      a called chariot comes past beside the hero, not through the camera, and stands on nothing of the street
//   fright   the smith, struck, runs and ducks and does no smith's work; a while later he is at his anvil again
//   night    the market's keepers are away with a cloth over their goods, and back in the morning
//   crier    the town crier is a man at the market: heard near him, and not in the river's middle
//   pause    the pause list says that there is more above, too
//   stone    the boundary stone is no box
//   gift     a grateful person waits till a chance meeting is over (her gift came into the wrestler's prize)
//   start    the race once begun: the goal is the post (not "Mount at the start line"), and a word how to ride
//   towns    a far town's walls have their pictures on a phone at the size of the wall, not pulled out over it
//   node preview/test_roam31.mjs     (after: npm run build)     Env: ROAM31_PARTS=words,race,...
// Writes preview/out/roam31/report.json and pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'roam31'); fs.mkdirSync(OUT, { recursive: true });
const ALL = ['words', 'race', 'saddle', 'car', 'fright', 'night', 'crier', 'pause', 'stone', 'gift', 'start', 'towns'];
knownParts('ROAM31_PARTS', ALL);
const PARTS = (process.env.ROAM31_PARTS || ALL.join(',')).split(','), SLOW = process.env.CI ? 3 : 1;
const report = { started: new Date().toISOString(), checks: [], errors: [] }; let failed = false, passes = 0;
const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); if (ok) passes++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`); };
const src = (f) => fs.readFileSync(path.join(HERE, 'src', f), 'utf8');

if (PARTS.includes('words')) {
  const W = src('game/player/words.js'), row = (W.match(/\['satchel',[^\]]*\]/) || [''])[0];
  check('bag: a tap opens it, and the Controls page names the button without "hold"', /BAG_OPENS_AT_TAP = true/.test(src('game/player/satchel.js')) && /'Bag button'\]$/.test(row) && !/bag[^'\n]*hold|hold[^'\n]*bag/i.test(row), row);
  const says = ['game/goal_say.js', 'game/guide.js', 'game/opening_words.js', 'ui/opening_words.js', 'game/player/words.js', 'game/comings_words.js'].filter((f) => fs.existsSync(path.join(HERE, 'src', f))).flatMap((f) => src(f).split('\n').filter((l) => !/^\s*\/\//.test(l)).flatMap((l) => l.match(/['"`][^'"`]*\b[Hh]old\b[^'"`]*\b[Bb]ag\b[^'"`]*['"`]/g) || []).map((s) => f + ': ' + s));
  check('bag: no word anywhere tells him to hold it', !says.length, says);
  const race = ['game/activities_words.js', 'game/activities_twists_words.js', 'game/feel_words.js'].flatMap((f) => src(f).split('\n').filter((l) => /सूत(?!्र)/.test(l) && /rival|race|rammed|whip/.test(l)).map((l) => f + ': ' + l.trim().slice(0, 90)));
  check('race: the Hindi has no charioteer in it', !race.length, race);
}
if (PARTS.includes('race')) {
  const R = await import('./src/game/race_pace.js').catch(() => null); check('race: the horses\' breath is counted', !!R);
  if (R) {
    const M = src('game/player/mount.js'), V = JSON.parse(M.match(/HORSE_SPEED = (\[[^\]]*\])/)[1]), num = (k) => Number(M.match(new RegExp('HORSE_STAMINA = \\{[^}]*' + k + ': ([\\d.]+)'))[1]), ST = { max: num('max'), gallop: num('gallop'), regen: num('regen') };
    const L = 1068, t = { pace: R.rideOut('pace', L, V, ST), dry: R.rideOut('dry', L, V, ST), canter: R.rideOut('canter', L, V, ST), rival: [0, 1, 2, 3, 4].map((w) => R.rivalOut(L, w, 'yoddha')), easy: R.rivalOut(L, 0, 'katha'), hard: R.rivalOut(L, 0, 'maharathi') };
    for (const k in t) t[k] = [].concat(t[k]).map((x) => Math.round(x * 10) / 10);
    check('race: on Normal who eases off when told to is first, with a few seconds in hand, however often he has won', t.rival.every((x) => x - t.pace[0] >= 3), t);
    check('race: who gallops the horse dry, or never gallops again, is not', t.dry[0] > t.rival[0] && t.canter[0] > t.rival[0], t);
    check('race: harder on Hard, easier on Easy', t.easy[0] > t.rival[0] && t.hard[0] < t.rival[0], t);
    const r = {}; let rests = 0; for (let i = 0; i < 1200; i++) { R.rivalPace(r, 0.1, 0, 'yoddha'); if (r.rests) rests++; } check('race: the other rider rests his horse too', rests > 240 && rests < 720, { of120s: rests / 10 });
  }
}

const WEB = PARTS.filter((p) => !['words', 'race'].includes(p));
if (WEB.length) {
  const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
  const server = await serve(Number(process.env.PORT || 0)), port = server.address().port;
  const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent }), page = await ctx.newPage(); page.setDefaultTimeout(300000);
  page.on('pageerror', (e) => report.errors.push(String(e))); const E = (f, a) => page.evaluate(f, a), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const wait = async (f, a, ms = 60000) => { const end = Date.now() + ms * SLOW; for (;;) { const v = await E(f, a); if (v || Date.now() > end) return v; await sleep(250); } };
  const shot = async (n) => { await E(() => window.__preview.draw(3)); await sleep(1500); await page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 85, timeout: 300000 }); };
  await page.goto(`http://127.0.0.1:${port}/?q=phone&events=0&mystery=0&encounters=1&curio=0`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  await E(() => { const P = window.__preview; P.ui.skipToPlay(); P.game.campaign().events(false); P.drawOnDemand = true; P.game.encounters().on(false); P.game.campaign().setHour(10); P.setHour(10);
    const g = P.game._game, h = P.hero._h; window.__T = {
      at: (p, d, a, look = 0) => { h.state.pos.set(p.x + Math.sin(a) * d, p.y, p.z + Math.cos(a) * d); const y = h.world.heightAt(h.state.pos, false); if (y !== null) h.state.pos.y = y; h.state.yaw = h.state.camYaw = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z) + look; },
      sc: (n) => g.sceneOf(n.pos.clone()), market: () => { const p = g.sceneOf(g.locF0('loc_market_lane').clone()); h.state.pos.copy(p); const y = h.world.heightAt(p, false); if (y !== null) h.state.pos.y = y; } }; });
  await sleep(1500);

  if (WEB.includes('pause')) {
    await E(() => { window.__preview.drawOnDemand = false; }); await page.touchscreen.tap(36, 36); await wait(() => { const l = document.querySelector('.pz-list'); return l && l.scrollHeight > l.clientHeight + 40; }); await sleep(500);
    const look = () => E(() => { const s = (c) => { const e = document.querySelector('.pz-list > .' + c); return !!e && getComputedStyle(e).display !== 'none'; }, l = document.querySelector('.pz-list'); return { up: s('u-more-up'), dn: s('u-more-dn'), first: l.querySelector('button, [role=button], li, a') ? Math.round(l.querySelector('button, [role=button], li, a').getBoundingClientRect().top - l.getBoundingClientRect().top + l.scrollTop) : null }; });
    const a = await look(); await E(() => { document.querySelector('.pz-list').scrollTop = 80; }); await sleep(600); const b = await look(); await shot('pause'); await E(() => { document.querySelector('.pz-list').scrollTop = 9999; }); await sleep(600); const c = await look();
    check('pause: an arrow for more above when the list was moved up, and none at its start', !a.up && a.dn && b.up && b.dn && c.up && !c.dn && a.first !== null && a.first < 12, { a, b, c });
    await page.touchscreen.tap(45, 34); await sleep(900); await E(() => { const u = window.__preview.ui; if (u.mode() !== 'play') u.skipToPlay(); window.__preview.drawOnDemand = true; });
  }

  if (WEB.includes('car')) {
    const r = await E(async () => {
      const P = window.__preview, h = P.hero._h, M = h.mount; let min = 99, n = 0; h.state.camYaw = h.state.yaw;
      // (a bed of the street, put down where the horses would stand on his right)
      const s = h.state, km = h.world.toWorldKm(s.pos), e = h.world.tileAt(km.x, km.y), beds = []; if (e && e.place) for (const side of [3]) for (const z of [1.2, 2.6, 3.8]) { const x = s.pos.x - Math.cos(s.yaw) * side + Math.sin(s.yaw) * z, y = s.pos.z + Math.sin(s.yaw) * side + Math.cos(s.yaw) * z; beds.push([x, y]); (e.place.life ||= []).push({ type: 'prop', id: 'grain_drying_mat', pos: [x - e.group.position.x, -(y - e.group.position.z)], rot: 0 }); }
      M.callChariot(); const end = Date.now() + 90000;
      const box = (c, f) => { for (let z = -0.8; z <= 3.8; z += 0.3) for (const s of [-0.75, 0, 0.75]) f(c.pos.x + Math.sin(c.yaw) * z + Math.cos(c.yaw) * s, c.pos.z + Math.cos(c.yaw) * z - Math.sin(c.yaw) * s); };
      while (Date.now() < end) { await new Promise((q) => requestAnimationFrame(q)); const c = M.chariot; if (!c) continue; const k = h.camera.position; if (c.state === 'coming') { n++; box(c, (x, z) => { min = Math.min(min, Math.hypot(x - k.x, z - k.z)); }); } if (c.state === 'waiting') break; }
      let bed = 99; box(M.chariot, (x, z) => { for (const b of beds) bed = Math.min(bed, Math.hypot(b[0] - x, b[1] - z)); });
      return { beds: beds.length, bed: Math.round(bed * 10) / 10, side: M.chariot.side, state: M.chariot && M.chariot.state, min: Math.round(min * 10) / 10, n, from: Math.round(M.chariot.pos.distanceTo(h.state.pos) * 10) / 10 };
    });
    await shot('car'); check('car: it comes, stands beside him, and passes no nearer than 2.5 m to the camera', r.state === 'waiting' && r.n > 5 && r.min >= 2.5 && r.from < 7, r);
    check('car: a bed of vegetables lies on his right: it stands with neither wheels nor horses in it', r.state === 'waiting' && r.beds && r.bed > 1.2, r);
  }

  if (WEB.includes('saddle')) {
    const r = await E(async () => {
      const P = window.__preview, h = P.hero._h, g = P.game._game, M = h.mount; g.sys.hurtHero = () => {}; if (M.driving) M.leaveChariot(); if (!M.horse) await M.spawnHorse(); M.horse.pos.copy(h.state.pos).add({ x: 1.6, y: 0, z: 0 }); M.horse.state = 'waiting'; M.mount(); M.gait = 0;
      const at = (n) => { const o = n.obj.getWorldPosition(new n.pos.constructor()), x = M.horse, dx = o.x - x.pos.x, dz = o.z - x.pos.z, f = [Math.sin(x.yaw), Math.cos(x.yaw)]; return [dx * f[0] + dz * f[1], Math.abs(dx * f[1] - dz * f[0])]; };
      const inside = ([a, l]) => a > -1.3 && a < 1.5 && l < 0.45; const ids = []; for (const d of [-3, -4, 4]) { g.nextId++; ids.push(P.hero.spawnFoe(d, 'bandit')); }
      // (a man who has stepped into the horse, as his blow brings him: out again before the picture is drawn)
      let bad = 0, n = 0, worst = null; const end = Date.now() + 12000; let k = 0;
      while (Date.now() < end) { await new Promise((q) => requestAnimationFrame(q)); n++; for (const id of ids) { const m = g.npcs.get(id); if (!m || m.down) continue; const p = at(m); if (inside(p)) { bad++; worst = p; } } if (++k % 20 === 0) { const m = g.npcs.get(ids[k / 20 % 3]), x = M.horse; if (m) { const t = x.pos.clone().sub(g.root.position); const u = g.updateNpcs; g.updateNpcs = function (dt) { u.call(this, dt); g.updateNpcs = u; m.pos.set(t.x - Math.sin(x.yaw) * 0.9, m.pos.y, t.z - Math.cos(x.yaw) * 0.9); m.obj.position.copy(m.pos); }; } } }
      return { riding: M.riding, n, bad, worst };
    });
    await E(() => { const s = window.__preview.hero._h.state; s.camYaw = s.yaw + 1.2; }); await sleep(600); await shot('saddle');
    check('saddle: nobody is inside the horse in any picture, whoever steps into it', r.riding && r.n > 60 && r.bad === 0, r);
    await E(() => { const P = window.__preview, g = P.game._game; for (const n of [...g.npcs.values()]) if (/test_bandit/.test(n.localId || '')) g.despawnNpc(n.id); P.hero._h.mount.dismount(true); if (g.heat) g.heat.level = 0; });
  }

  if (WEB.includes('gift')) {
    const r = await E(async () => {
      const P = window.__preview, g = P.game._game, e = g.echoes, A = P.game.encounters(), id = A.force('bard') || A.force('cobra') || A.force('quarrel'); const due = () => { const s = e.st; s.pending.length = 0; s.pending.unshift({ kind: 'gift', title: null, deed: null, due: 0 }); s.retAt = -1e9; if (g.offers) g.offers.last = g.offers.missionEnd = -1e9; }, sl = (ms) => new Promise((q) => setTimeout(q, ms));
      if (e.ret) { g.despawnNpc(e.ret.id); e.ret = null; } due(); let during = false; for (let i = 0; i < 24; i++) { await sl(250); if (e.ret) during = true; if (g.offers) g.offers.last = -1e9; } const live = !!g.encounters.live; g.encounters.end("test");
      // on her way when the meeting begins: she turns round, and is still to come
      await sl(500); due(); for (let i = 0; i < 24 && !e.ret; i++) { if (g.offers) g.offers.last = -1e9; await sl(250); } const came = !!e.ret, m0 = g.money, id2 = A.force('bard') || A.force('cobra') || A.force('quarrel'); await sl(6000); const at2 = { ret: e.ret && e.ret.phase, paid: g.money - m0, pending: e.st.pending.length, live: !!g.encounters.live }, turned = !e.ret && g.money === m0 && e.st.pending.length >= 1 && e.st.pending[0].kind === 'gift'; g.encounters.end('test'); return { id, live, during, came, id2, turned, at2 };
    });
    check('gift: nobody comes with a gift while a chance meeting runs', r.id && r.live && !r.during && r.came && r.id2 && r.turned, r);
  }

  if (WEB.includes('stone')) {
    const r = await E(async () => { const P = window.__preview, g = P.game._game, A = P.game.encounters(); if (g.encounters.live && A.clear) A.clear(); const id = A.force('quarrel'); await new Promise((q) => setTimeout(q, 1500)); const L = g.encounters.live, p = L && L.props.find((x) => x.id === 'stone'); if (!p || !p.o) return { id }; let v = 0, box = false; p.o.traverse((o) => { if (o.isMesh) { v += o.geometry.attributes.position.count; if (o.geometry.type === 'BoxGeometry') box = true; } }); window.__T.at(p.o.getWorldPosition(g.root.position.clone()), 3, 0.4, 0.3); return { id, v, box }; });
    await sleep(800); await shot('stone'); check('stone: hewn, not a box', r.v > 300 && !r.box, r);
    await E(() => { const e = window.__preview.game._game.encounters; if (e.live && e.end) e.end('test'); });
  }

  if (['fright', 'night', 'crier'].some((p) => WEB.includes(p))) {
    await E(() => window.__T.market()); const built = await wait(() => { const g = window.__preview.game._game; return g.economy.built && g.npcs.get('econ_smith') && g.npcs.get('econ_smith').loaded; }, null, 90000); check('market: its four stalls are there', built);
  }
  if (WEB.includes('crier')) {
    const n = await wait(() => { const c = window.__preview.game._game.echoes.crier; return c && c.loaded ? c.act && c.act.id : null; }, null, 40000); check('crier: a man stands at the market and calls out', n === 'proclaim', { act: n });
    await E(() => { const g = window.__preview.game._game, c = g.echoes.crier; if (c) window.__T.at(window.__T.sc(c), 3, c.obj.rotation.y - 0.8, -0.4); }); await sleep(700); await shot('crier');
    const near = await E(() => { const e = window.__preview.game._game.echoes; return (e.crierSpeaker() || {}).key || null; });
    const far = await E(async () => { const P = window.__preview, g = P.game._game, h = P.hero._h, was = h.state.pos.clone(), p = window.__T.sc(g.npcs.get('econ_smith')), out = []; for (const [x, z] of [[160, 40], [-170, 60], [60, 180], [-40, -190]]) { h.state.pos.set(p.x + x, p.y, p.z + z); const km = g.hub.world.playerPosition(); if (!g.sys.builtTile(km)) continue; const s = g.echoes.crierSpeaker(); if (s && !s.actor) out.push([x, z, s.key]); } h.state.pos.copy(was); return out; });
    check('crier: his voice near him, and nowhere else in the town out of the air', near === 'echo_crier' && !far.length, { near, far });
  }
  if (WEB.includes('fright')) {
    const r = await E(async () => {
      const P = window.__preview, g = P.game._game, h = P.hero._h, sl = (ms) => new Promise((q) => setTimeout(q, ms)), n = g.npcs.get('econ_smith'), from = n.pos.clone(); g.sys.hurtHero = () => {}; window.__T.at(window.__T.sc(n), 1.2, n.obj.rotation.y + 0.6); await sl(600); const seen = []; const note = () => { const m = g.npcs.get('econ_smith'); seen.push(m ? [m.act && m.act.id, Math.round(m.pos.distanceTo(from) * 10) / 10] : ['gone', 0]); };
      note(); h.input.press('t:attack'); await sl(120); h.input.release('t:attack'); for (let i = 0; i < 6; i++) { await sl(1000); note(); } const first = seen.slice(); let back = null; const end = Date.now() + 75000; while (Date.now() < end) { await sl(1000); note(); const [a, d] = seen.at(-1); if (a === 'hammer' && d < 1) { back = true; break; } } return { first, all: seen.slice(7).filter((x, i, l) => !i || x[0] !== l[i - 1][0]), back };
    });
    const after = r.first.slice(1); await shot('fright');
    check('fright: struck, the smith leaves his work, runs and ducks', after.some((x) => x[0] === 'flee') && after.slice(1).every((x) => x[0] !== 'hammer') && Math.max(...after.map((x) => x[1])) > 3, r.first);
    check('fright: he does no smith\'s work on the way, and is back at his anvil when it is quiet', r.back && !r.all.some((x) => x[0] === 'hammer' && x[1] >= 1), r.all);
  }
  if (WEB.includes('night')) {
    const S = () => { const g = window.__preview.game._game; return g.economy.stalls.map((s) => [s.id, !!g.npcs.get('econ_' + s.id), !!(s.cover && s.cover.visible)]); };
    await E(() => { const P = window.__preview, g = P.game._game; if (g.heat) g.heat.level = 0; P.game.campaign().setHour(22.9); P.setHour(22.9); }); await sleep(3000); await E(() => { const h = window.__preview.hero._h; h.state.camYaw += Math.PI; h.state.yaw += Math.PI; });
    const gone = await wait(() => { const g = window.__preview.game._game; return g.economy.stalls.every((s) => !g.npcs.get('econ_' + s.id)); }, null, 60000), a = await E(S); await E(() => { const h = window.__preview.hero._h; h.state.camYaw -= Math.PI; h.state.yaw -= Math.PI; }); await sleep(600); await shot('night');
    check('night: no keeper stands at a closed stall, a cloth lies over the goods', gone && a.every((s) => !s[1] && s[2]), a);
    await E(() => { const P = window.__preview; P.game.campaign().setHour(8); P.setHour(8); }); const back = await wait(() => { const g = window.__preview.game._game; return g.economy.stalls.every((s) => g.npcs.get('econ_' + s.id) && !(s.cover && s.cover.visible)); }, null, 60000); check('night: in the morning all four are back and the cloths are off', back, await E(S));
  }
  if (WEB.includes('start')) {
    const r = await E(async () => {
      const P = window.__preview, g = P.game._game, h = P.hero._h, J = P.game.jobs(), sl = (ms) => new Promise((q) => setTimeout(q, ms)), says = []; const toast = g.hud.toast.bind(g.hud); g.hud.toast = (t, s) => { says.push(t); return toast(t, s); };
      P.game.campaign().setHour(10); P.setHour(10); if (g.heat) g.heat.level = 0; J.goTo('race'); await sl(3000); if (!h.mount.horse) await h.mount.spawnHorse(); if (!h.mount.riding) { h.mount.horse.pos.copy(h.state.pos).add({ x: 1.6, y: 0, z: 0 }); h.mount.horse.state = 'waiting'; h.mount.mount(); }
      const end = Date.now() + 40000; while (!J.state().menu && Date.now() < end) { g.interact(); await sl(500); } const m = J.state().menu; if (!m) return { menu: null, offered: J.state().offered }; h.mount.horse.yaw += Math.PI * 0.9; h.state.camYaw = h.state.yaw = h.mount.horse.yaw; J.pick(m[0]); let o = null; while (Date.now() < end) { await sl(200); o = g.hud.render.objective; if (says.includes('Go!')) { await sl(400); o = g.hud.render.objective; break; } } const m0 = g.jobs.run ? g.jobs.run.marks[0] : null, me = g.heroF0(), w = (d) => Math.abs(Math.atan2(Math.sin(d), Math.cos(d))), to = m0 && Math.atan2(m0.x - me.x, m0.z - me.z); return { o, says, off: m0 ? [w(h.mount.horse.yaw - to), w(h.state.camYaw - to)].map((v) => Math.round(v * 100) / 100) : null };
    });
    await shot('start'); check('start: once they are off the goal is the post, he was told how to ride, and he looks that way', (r.off || [9]).every((v) => v < 0.35) && /round the post/.test(r.o || '') && (r.says || []).some((x) => /ease off/.test(x)), r); await E(() => { const J = window.__preview.game.jobs(); if (J.back) { J.back(); J.back(); } });
  }
  if (WEB.includes('towns')) {
    const r = await E(async () => {
      const P = window.__preview, g = P.game._game, T = g.world.land.towns, s = T.spec.settlements.filter((q) => q.walled && !g.world.tileAt(q.x, q.y)).sort((a, b) => b.size - a.size)[1]; const h0 = P.hero._h; if (h0.mount.riding) h0.mount.dismount(true); await new Promise((q) => setTimeout(q, 600)); P.game.campaign().setHour(10); P.setHour(10); P.teleportKm(s.x, s.y + 0.05); const end = Date.now() + 60000; while (!T.places.get(s.id) && Date.now() < end) await new Promise((q) => setTimeout(q, 500)); const pl = T.places.get(s.id); if (!pl) return { id: s.id, made: false };
      const km = g.hub.world.playerPosition(), O = (i) => Math.hypot(s.x + i.x / 1000 - km.x, s.y + i.y / 1000 - km.y), it = pl.lay.items.filter((i) => /flat|tall|thatch/.test(i.k)).sort((a, b) => O(a) - O(b))[0], p = g.world.toLocal(s.x + it.x / 1000, s.y + it.y / 1000); window.__T.at(p, Math.max(it.w, it.d) / 2 + 5, 0.6 + it.rot); await new Promise((q) => setTimeout(q, 2500)); const sh = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>\n#include <map_fragment>' }; T.mat.onBeforeCompile(sh);
      const pics = Object.values(sh.uniforms).map((u) => u.value).filter((v) => v && v.isTexture).map((v) => v.image && v.image.src ? v.image.src.split('/').pop() : v.image && v.image.width); return { id: s.id, made: true, phone: T.phone, scaled: /instanceMatrix/.test(sh.vertexShader), pics };
    });
    await shot('towns'); check('towns: on a phone the wall\'s and the roof\'s pictures lie on a far town at their true size', r.made && r.phone && r.scaled && r.pics.some((x) => /plaster/.test(x)) && r.pics.some((x) => /thatch/.test(x)), r);
  }
  check('no page error', !report.errors.length, report.errors.slice(0, 4)); await browser.close(); server.close();
}
report.failed = failed; fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1)); console.log(`${failed ? 'FAILED' : 'PASSED'} ${passes} of ${report.checks.length} checks`); process.exit(failed ? 1 : 0);
