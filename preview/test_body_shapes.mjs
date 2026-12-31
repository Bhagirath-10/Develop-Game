// Is one person or animal SEEN inside another?  Measured on what is drawn (body_shapes.mjs), in the town a player sees.
//   cd preview && npm run build && node test_body_shapes.mjs
// test_solid.mjs passed and players still saw people in people, for two reasons.  A browser under test has an empty street (city_life.js
// is off when navigator.webdriver is set), and the street's people were in no list of bodies; and bodies were upright lines 24 cm
// thick: no bow, no knee, no hand, no skirt.  So this page tells the game that it is no test, and measures the drawn limbs.
// Parts (SHAPES_PARTS=planted,near,street; default all):
//   planted  the measure itself, the separation off: two standing 20 cm apart are in each other, 90 cm apart they are not
//   near     put close and let go: two women face to face; the hero before one who prays on his knees; a bandit in the fight before him; two who run to one spot
//   street   everybody drawn within 30 m is known to the separation step; a man of the story who walks into a street's man, a townsman who walks into a market's seller (who makes room for the story's people by himself), is out of him
// Pictures: preview/out/body_shapes/.  Exits with 1 on a failed check.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs'; import { install } from './body_shapes.mjs'; import { knownParts } from './part_names.mjs'; knownParts('SHAPES_PARTS', ['planted', 'near', 'street']);
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'body_shapes'); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.SHAPES_PARTS || 'planted,near,street').split(','), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), CI = !!process.env.CI;
let failed = 0, passed = 0; const check = (name, ok, d) => { if (ok) passed++; else failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 600) : ''}`); };
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }), page = await ctx.newPage(); page.setDefaultTimeout(CI ? 900000 : 300000);
await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); });
const errors = []; page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=0&title=0&skipintro=1&sw=0&dynres=0&events=0&encounters=0`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length)); const E = (f, a) => page.evaluate(f, a); await E(install);
await E(() => {
  const W = window.__preview, c = W.solidProbe().c, g = c.game(), V3 = c.state.pos.constructor, S = (window.S = { W, c, g, h: c.ctl(), V: (x = 0, y = 0, z = 0) => new V3(x, y, z) }); W.ui.skipToPlay(); W.drawOnDemand = true; W.setHour(10);
  S.ground = (p) => { const y = c.world.heightAt(p, false); if (y !== null) p.y = y; return p; };
  S.put = (n, p) => { const q = S.ground(p.clone()); if (n === 'hero') { c.state.pos.copy(q); return; } if (n.tl) { n.tl.walking = false; n.tl.path = []; n.tl.gy = q.y; } n.obj.parent.worldToLocal(q); n.obj.position.copy(q); };
  // to p step by step, as one who walks (who is put down further off than that is set beside others by the rule for it, and nothing is tested)
  S.goTo = async (n, p) => { for (let i = 0; i < 60; i++) { const q = S.at(n), dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < 0.02) return; const k = Math.min(1, 0.6 / d); S.put(n, S.V(q.x + dx * k, q.y, q.z + dz * k)); await new Promise((r) => setTimeout(r, 25)); } };
  S.walk = () => c.npcs().filter((n) => !n.away && !n.sitting && !n.down);
  S.at = (n) => (n === 'hero' ? c.state.pos.clone() : n.obj.getWorldPosition(S.V()));
  S.turn = (n, to) => { const a = S.at(n), b = to.isVector3 ? to : S.at(to); if (n === 'hero') { c.state.yaw = Math.atan2(b.x - a.x, b.z - a.z); return; } n.obj.rotation.y = n.baseYaw = Math.atan2(b.x - a.x, b.z - a.z); if (n.yaw !== undefined && n.pos) n.yaw = n.baseYaw; };
  S.spawn = (model, p, task) => { const id = g.spawnNpc({ npcId: null, model, localId: 'x_' + model + (S.k = (S.k || 0) + 1), entityId: 'x_' + g.nextId++, location: null }), n = g.npcs.get(id), q = S.ground(p.clone()).sub(g.root.position); n.pos.copy(q); n.obj.position.copy(q); n.home = q.clone(); n.task = task || null; n.hp = 100; return n; };
  // the deepest of the two in each other now (cm); null: one of them is not drawn
  S.deep = (a, b) => { const o = (n) => (n === 'hero' ? c.hero.obj : n.obj), F = BODYSHAPES.figures(60), A = F.find((x) => x.top === o(a)), B = F.find((x) => x.top === (b.still || o(b)) || x.top === b); if (!A || !B) return null; const p = BODYSHAPES.pairs([A, B])[0]; return p ? p.cm : 0; };
  S.open = c.state.pos.clone();
});
const shot = async (name, at) => { const [w, n] = await E((p) => BODYSHAPES.picture(p), at); fs.writeFileSync(path.join(OUT, name + '.jpg'), Buffer.from(w.split(',')[1], 'base64')); fs.writeFileSync(path.join(OUT, name + '_near.jpg'), Buffer.from(n.split(',')[1], 'base64')); };
await page.waitForFunction(() => window.S.walk().length >= 4);
// the game goes on for s seconds of its own clock; `each` every picture
const go = (s, each) => E(async ([s, each]) => { const pr = window.__preview.solidProbe(), t = pr.clock, f = each && new Function('S', each); while (pr.clock - t < s) { if (f) f(window.S); await new Promise((r) => setTimeout(r, 15)); } }, [s, each]);

if (PARTS.includes('planted')) {
  await E(() => { S.W.solid.on(false); const [a, b] = S.walk(); S.pair = [a, b]; a.busy = b.busy = true; });
  const plant = (gap) => E(async (gap) => { const [a, b] = S.pair, f = S.V(Math.sin(S.c.state.yaw), 0, Math.cos(S.c.state.yaw)), m = S.open.clone().addScaledVector(f, 4), r = S.V(f.z, 0, -f.x); for (let i = 0; i < 12; i++) { S.put(a, m.clone().addScaledVector(r, gap / 2)); S.put(b, m.clone().addScaledVector(r, -gap / 2)); S.turn(a, S.open); S.turn(b, S.open); await new Promise((q) => setTimeout(q, 30)); } return S.deep(a, b); }, gap);
  const near = await plant(0.2), far = await plant(0.9); check('planted: two side by side 20 cm apart are in each other (6 cm and more), 90 cm apart they are not', near >= 6 && far === 0, { near, far });
  await E(() => { S.W.solid.on(true); for (const n of S.pair) n.busy = false; });
}
if (PARTS.includes('near')) {
  // two women in wide skirts, face to face as near as the old rule let them stand (54 cm)
  const w = await E(async () => { const l = S.walk().filter((n) => /vendor|water|sweeper|maid|woman/.test(n.c.id)), [a, b] = l.length > 1 ? l : S.walk(), m = S.open.clone().add(S.V(4, 0, 0)); S.pair = [a, b]; S.put(a, m); S.put(b, m.clone().add(S.V(2, 0, 0))); return [a.c.id, b.c.id]; });
  await go(0.5); await E(async () => { const [a, b] = S.pair; a.busy = b.busy = true; await S.goTo(b, S.at(a).add(S.V(0.55, 0, 0))); }); await go(4, 'const [a,b]=S.pair; S.turn(a, b); S.turn(b, a);');
  const d = await E(() => ({ cm: S.deep(...S.pair), apart: +S.at(S.pair[0]).distanceTo(S.at(S.pair[1])).toFixed(2), parts: (() => { const F = BODYSHAPES.figures(60), p = BODYSHAPES.pairs(S.pair.map((n) => F.find((x) => x.top === n.obj)).filter(Boolean))[0]; return p && p.parts; })(), step: S.W.solid.drawn ? (({ over, w }) => ({ over, w }))(S.W.solid.drawn(...S.pair.map((n) => 'walker:' + n.c.id)) || {}) : null })); await E(() => { for (const n of S.pair) n.busy = false; });
  check('near: two women face to face are not in each other\'s skirts', d.cm !== null && d.cm <= 3 && d.apart < 1.4, { who: w, ...d });
  // one who prays on his knees and bows: the hero walks up to him from before, then a man of the story does
  await page.waitForFunction(() => S.c.npcs().some((x) => !x.away && x.sitting), null, { timeout: 120000 }).catch(() => {}); const pr = await E(() => { const n = S.c.npcs().find((x) => !x.away && x.sitting); S.prays = n; return n && n.c.id; });
  if (!pr) check('near: somebody prays on his knees in the first town', false);
  else {
    await E(() => { const p = S.at(S.prays), y = S.prays.obj.rotation.y; S.put('hero', p.clone().add(S.V(Math.sin(y) * 2.5, 0, Math.cos(y) * 2.5))); S.aim = setInterval(() => { const a = S.at('hero'), b = S.at(S.prays); S.c.state.camYaw = Math.atan2(b.x - a.x, b.z - a.z); }, 40); });
    await page.keyboard.down('KeyW'); await go(3); await page.keyboard.up('KeyW'); let worst = 0; for (let i = 0; i < 16; i++) { await go(0.4); worst = Math.max(worst, await E(() => S.deep('hero', S.prays)) || 0); } await E(() => clearInterval(S.aim)); await shot('prays', await E(() => S.at(S.prays).toArray()));
    check('near: who bows in prayer does not bow through the hero who came up to him', worst <= 5, { who: pr, cm: worst, m: await E(() => +S.at('hero').distanceTo(S.at(S.prays)).toFixed(2)) });
    await E(async () => { const p = S.at(S.prays), y = S.prays.obj.rotation.y, f = S.V(Math.sin(y), 0, Math.cos(y)); S.put('hero', p.clone().addScaledVector(f, 4)); S.man = S.spawn('bandit', p.clone().addScaledVector(f, 1.8), null); S.f = f; }); await page.waitForFunction(() => S.man.loaded); await go(0.5);
    let bad = 0, n = 0; for (let i = 0; i < 14; i++) { await E(() => { const p = S.at(S.prays), q = S.at(S.man), dx = p.x - q.x, dz = p.z - q.z, l = Math.hypot(dx, dz), k = l > 0.6 ? 0.25 / l : 0; S.man.pos.x += dx * k; S.man.pos.z += dz * k; S.man.obj.position.copy(S.man.pos); }); await go(0.4); if (i > 5) { n++; if ((await E(() => S.deep(S.man, S.prays)) || 0) > 5) bad++; } }
    check('near: nor through a man of the story who does', bad <= 1, { looks: n, in_him: bad }); await E(() => { S.man.gone = true; S.man.obj.visible = false; });
  }
  // two townsmen on their last step to one spot
  const one = await E(() => { const [a, b] = S.walk().filter((n) => n.tl && !S.pair.includes(n)).concat(S.pair); S.pair = [a, b]; const m = S.open.clone().add(S.V(-5, 0, 0)), q = S.ground(m.clone()); S.put(a, m.clone().add(S.V(0.3, 0, 0.05))); S.put(b, m.clone().add(S.V(-0.3, 0, -0.05))); for (const n of [a, b]) { const p = q.clone(); n.obj.parent.worldToLocal(p); Object.assign(n.tl, { mode: 'flee', why: 'flee', walking: true, path: [p], speed: 3, danger: m.clone(), calmAt: 1e9 }); n.moving = true; } return [a.c.id, b.c.id]; });
  await go(1.6); const o = await E(() => ({ cm: S.deep(...S.pair), m: +S.at(S.pair[0]).distanceTo(S.at(S.pair[1])).toFixed(2) })); check('near: two who run to one spot stand beside each other there', o.m >= 0.5 && !(o.cm > 4), { who: one, ...o });
}
if (PARTS.includes('street')) {
  await E(() => { S.h.teleport ? S.h.teleport('loc_market_lane') : S.W.game.teleport('loc_market_lane', 0.3); }); let full = false; for (let i = 0; i < (CI ? 400 : 120) && !full; i++) { await sleep(1000); full = await E(() => { const C = S.g.city; return C.live.length >= 4 && C.folk.people.length > 4; }); } await go(2);
  check('street: the street and the market have their people', full, await E(() => ({ live: S.g.city.live.length, market: S.g.city.folk.people.length })));
  // everybody who is drawn is in the one list of bodies
  const list = await E(() => { const pr = S.W.solidProbe(); pr.now(); const F = BODYSHAPES.figures(60), hp = S.c.state.pos, out = []; let n = 0; for (const f of F) { const x = f.at[0], z = f.at[2], d = Math.hypot(x - hp.x, z - hp.z); if (d > 14) continue; n++; if (!pr.bodies.some((b) => { const q = b.shape ? 1.6 : 0.9; return Math.hypot(b.pos.x - x, b.pos.z - z) < q; })) out.push([f.id, +d.toFixed(1)]); } return { n, out }; });
  check('street: whoever is drawn near the hero is known to the step that keeps bodies apart', list.n >= 3 && list.out.length === 0, list);
  // a man of the story in one of the street, in one of the market (each with the hero three metres off)
  for (const kind of ['the street', 'the market']) {
    let ok = false; for (let t = 0; t < 3; t++) { ok = await E((kind) => { const C = S.g.city, hp = S.c.state.pos, l = (kind === 'the street' ? C.live.filter((n) => !n.down && !n.still && !n.beast).map((n) => [n, S.at(n)]) : C.folk.people.filter((p) => !p.hide && !p.empty && !p.wait && p.mode === 'post' && p.seat < 0.1).map((p) => [p, C.toScene(p.x, p.y).clone()])).sort((a, b) => a[1].distanceTo(hp) - b[1].distanceTo(hp))[0]; if (!l) return false;
      S.put('hero', l[1].clone().add(S.V(2.6, 0, 1.5))); S.turn('hero', l[1]); S.c.state.camYaw = S.c.state.yaw; let n; if (kind === 'the street') n = S.spawn('villager', l[1].clone().add(S.V(2, 0, -2)), null); else { n = S.walk()[0]; if (!n) return false; n.busy = true; S.put(n, l[1].clone().add(S.V(2, 0, -2))); } S.two = [l[0], n]; return true; }, kind); if (!ok) { await go(3); continue; } await go(2.5); const there = await E(() => { const [a] = S.two, C = S.g.city; S.W.solidProbe().now(); return C.live.includes(a) || C.folk.people.includes(a); }); if (there && t) break; if (t < 2) await E(() => { if (S.two[1].tl) S.two[1].busy = false; else { S.two[1].gone = true; S.two[1].obj.visible = false; } }); }          // (he was put there from far off: the street fills itself anew, and the one he came to may be gone)
    if (!ok) { check(`street: somebody of ${kind} is there`, false); continue; }
    await page.waitForFunction(() => S.two[1].loaded || S.two[1].tl); await go(0.5);
    const where = () => E(() => { const [a, n] = S.two, p = a.n ? S.at(a.n) : a.obj ? S.at(a) : S.g.city.toScene(a.x, a.y), q = S.at(n); S.W.solidProbe().now(); return { there: S.g.city.live.includes(a) || S.g.city.folk.people.includes(a), m: +Math.hypot(p.x - q.x, p.z - q.z).toFixed(2), cm: S.deep(n, a.n || a), is: a.look || a.post ? [!!a.n, a.hide, a.empty && a.empty - S.g.city.t, a.wait, a.mode, a.role] : undefined, body: S.W.solidProbe().bodies.filter((b) => b.ref === a || b.ref === a.n).map((b) => b.id) }; });
    // (step by step into him, as one who walks there: a man put down at once is set beside him by the rule for that)
    let worst = 0; for (let i = 0; i < 12; i++) { await E(() => { const [a, n] = S.two, p = a.n ? S.at(a.n) : a.obj ? S.at(a) : S.g.city.toScene(a.x, a.y).clone(), q = S.at(n), d = Math.hypot(p.x - q.x, p.z - q.z), k = Math.min(0.5, d) / (d || 1); if (n.tl) { S.put(n, S.V(q.x + (p.x - q.x) * k, q.y, q.z + (p.z - q.z) * k)); return; } n.pos.x += (p.x - q.x) * k; n.pos.z += (p.z - q.z) * k; n.obj.position.copy(n.pos); }); await go(0.25); if (i > 5) worst = Math.max(worst, (await where()).cm || 0); }
    await go(1); const r = await where(); check(`street: ${kind === 'the street' ? 'a man of the story' : 'a townsman'} who walks into one of ${kind} does not stay in him`, r.m >= 0.4 && worst <= 9 && !(r.cm > 4), { ...r, worst_on_the_way: worst }); await shot(kind === 'the street' ? 'street' : 'market', await E(() => S.at(S.two[1]).toArray()));
    await E(() => { if (S.two[1].tl) S.two[1].busy = false; else { S.two[1].gone = true; S.two[1].obj.visible = false; } });
  }
}
const ms = await E(() => S.W.solid.msPerStep()); console.log(`the separation step: ${ms} ms a frame here`);
check('no page errors', !errors.length, errors.slice(0, 4)); console.log(`${failed ? 'FAILED' : 'PASSED'}: ${passed} passed, ${failed} failed`); await browser.close(); server.close(); process.exit(failed ? 1 : 0);
