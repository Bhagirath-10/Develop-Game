// Out on the open land, at the places of the story (Kampilya's market, Kampilya's well), somebody really WALKS the way that
// test_set_ways_land.mjs only plans: one of the story's people by the task he gets in a mission ("walk_to"), and the player
// by the W key along the gold line.  From the side where the straight line goes longest through what stands there.
//   node test_walk_places.mjs      WALK_ONLY=market | well      PROVE=0 without the last part      pictures: out/walk_places/
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/walk_places'), SLOW = process.env.CI ? 3 : 1; fs.mkdirSync(OUT, { recursive: true });
const PLACES = [['market', 'loc_kampilya_market', 315, 50], ['well', 'loc_kampilya_well', 45, 45]].filter((p) => !process.env.WALK_ONLY || p[0] === process.env.WALK_ONLY);
let bad = 0; const check = (t, ok, x) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${t} ${JSON.stringify(x)}`); }; if (!PLACES.length) check('WALK_ONLY names a place', false, process.env.WALK_ONLY);
const server = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await b.newContext({ viewport: { width: 900, height: 560 } })).newPage(), errors = [];
page.setDefaultTimeout(300000 * SLOW); page.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); const E = (f, a) => page.evaluate(f, a), sleep = (m) => new Promise((r) => setTimeout(r, m));
await page.goto(`http://127.0.0.1:${server.address().port}/?title=0&events=0&q=low&chapter=3`); await page.waitForFunction(() => window.__preview && window.__preview.ready); await E(() => { const P = window.__preview; P.ui.skipToPlay(); try { P.game.campaign().events(false); } catch { /* none */ } });

// one goes from the side `deg`, `far` metres out, to the place.  who: 'person' or 'player'; cut: the ways do not know the set
async function walk([name, id, deg, far], who, cut) {
  await E((i) => window.__preview.game.teleport(i, 2), id);
  await page.waitForFunction((i) => { const L = window.__preview.game._game.places.live.get(i); return L && L.solids.length > 20 && L.wall; }, id); await sleep(1500);
  await E(([id, deg, far, who, cut]) => {
    const P = window.__preview, g = P.game._game, at = g.rawLocation(id, 0) ?? g.sys.rawPlace(id), a = deg * Math.PI / 180, k = { x: at.x + Math.sin(a) * far / 1000, y: at.y + Math.cos(a) * far / 1000 }, L = g.places.live.get(id), goal = g.onGround(g.kmToF0(at)), from = g.onGround(g.kmToF0(k));
    if (window.__w) { window.__w.off = true; if (window.__w.n) window.__w.n.gone = true; } P.drawOnDemand = true;
    if (window.__rooms) { window.__rooms = null; g.places.planned = null; g.places.plans(); }          // (told anew: the list kept at the last place has not the walls of this one)
    window.__told = g.world.rooms.some((r) => r.id === 'set_' + id);
    if (cut) { window.__rooms = g.world.rooms; g.world.rooms = g.world.rooms.filter((r) => !/^set_/.test(r.id)); g.world.roomsAt++; }
    const w = (window.__w = { id, goal, who, solids: L.solids.map((o) => ({ x: o.x, z: o.z, r: o.r })), m: 0, inside: 0, near: 1e9, jump: 0, frames: 0, pts: [], moved0: g.sys.ways.counts.moved, held0: g.sys.ways.counts.held, d: 1e9 });
    g.placeHero(who === 'player' ? from : g.onGround(from.clone().addScaledVector(goal.clone().sub(from).normalize(), -5))); g.state.yaw = g.state.camYaw = Math.atan2(goal.x - from.x, goal.z - from.z);
    P.radar.setWaypoint(who === 'player' ? { x: at.x, y: at.y } : null);
    if (who === 'person') { const e = g.spawnNpc({ npcId: 'npc_s_ashvapala', model: 'groom_gandhara', localId: 'walker', entityId: 'walker_' + g.nextId++, location: null }), n = (w.n = g.npcs.get(e)); n.pos.copy(from); n.obj.position.copy(from); n.path = null; n.home = from.clone(); n.task = 'walk_to'; n.taskArgs = { x_km: at.x, y_km: at.y }; }
    const look = () => {
      if (w.off) return; const p = w.n ? w.n.pos : g.heroF0(); w.frames++;
      if (w.x !== undefined) { const s = Math.hypot(p.x - w.x, p.z - w.z); w.m += s; w.jump = Math.max(w.jump, s); let e = 1e9; for (const o of w.solids) e = Math.min(e, Math.hypot(o.x - p.x, o.z - p.z) - o.r); w.near = Math.min(w.near, e); if (e < 0) w.inside += s; }
      w.x = p.x; w.z = p.z; w.d = Math.hypot(p.x - goal.x, p.z - goal.z); if (!w.pts.length || Math.hypot(p.x - w.pts[w.pts.length - 1].x, p.z - w.pts[w.pts.length - 1].z) > 0.5) w.pts.push(p.clone());
      if (w.n) { const h = g.heroF0(); if (Math.hypot(h.x - p.x, h.z - p.z) > 14 && w.pts.length > 14) g.placeHero(w.pts[w.pts.length - 12].clone()); }          // (the player comes after him: he is seen, nobody is set on out of sight)
      else { const r = P.radar.state(), me = g.f0ToKm(p); w.ready = !!(r.route && !r.planning); if (r.route && r.route.length > 1) { let i = 1; while (r.route[i + 1] && Math.hypot(r.route[i].x - me.x, r.route[i].y - me.y) * 1000 < 1.5) i++; const t = r.route[i]; g.state.camYaw = Math.atan2(t.x - me.x, -(t.y - me.y)); } }
      requestAnimationFrame(look);
    }; look();
  }, [id, deg, far, who, cut]);
  const told = await E(() => window.__told); if (!told) check(`${name}: the ways know the walls of this place`, false, id);
  if (who === 'player') { await page.waitForFunction(() => window.__w.ready); await sleep(500); await page.keyboard.down('KeyW'); }
  const t0 = Date.now(); let r = null; while (Date.now() - t0 < 150000 * SLOW) { await sleep(500); r = await E(() => { const w = window.__w; return { left: +w.d.toFixed(1), metres: +w.m.toFixed(1), inside: +w.inside.toFixed(2), nearest: +w.near.toFixed(2), longest_step: +w.jump.toFixed(2), frames: w.frames }; }); if (r.left < 2.5) break; } r.s = Math.round((Date.now() - t0) / 1000);
  if (who === 'player') await page.keyboard.up('KeyW');
  Object.assign(r, await E(() => { const w = window.__w, W = window.__preview.game._game.sys.ways; w.off = true; return { set_on: W.counts.moved - w.moved0, past: W.counts.held - w.held0 }; }));
  // the picture from above, the steps he took as dots
  await E((id) => { const g = window.__preview.game._game, L = window.__w.goal, c = g.sceneOf(L.clone()); g.camOverride = () => ({ pos: c.clone().add({ x: 14, y: 46, z: -6 }), look: c.clone().add({ x: 0, y: 0, z: -9 }) }); window.__preview.draw(3); }, id); await sleep(1500);
  await E(() => { const g = window.__preview.game._game; for (const a of window.__w.pts) { const v = g.sceneOf(a.clone()).project(g.camera), d = document.createElement('i'); d.className = 'zz'; d.style.cssText = `position:fixed;z-index:9999;width:6px;height:6px;border-radius:9px;background:#f2c14e;border:1px solid #000;left:${(v.x + 1) / 2 * innerWidth - 4}px;top:${(1 - v.y) / 2 * innerHeight - 4}px`; document.body.appendChild(d); } });
  await page.screenshot({ path: path.join(OUT, `${name}_${who}${cut ? '_without' : ''}.png`), timeout: 300000 }); await E(() => { document.querySelectorAll('.zz').forEach((e) => e.remove()); window.__preview.game._game.camOverride = null; });
  return r;
}
for (const p of PLACES) {
  for (const who of ['person', 'player']) { const r = await walk(p, who, false); check(`${p[0]}: ${who === 'person' ? "one of the story's people walks" : 'the player walks along the gold line'} in from ${p[2]} degrees, round what stands there`, r.left < 2.5 && r.inside === 0 && r.longest_step < 2.5 && r.set_on === 0, r); }
  if (process.env.PROVE !== '0') { const r = await walk(p, 'person', true); check(`${p[0]}: without the repair he goes through it or does not come`, r.inside > 0 || r.left >= 2.5 || r.nearest < 0.3, r); }          // (nearest: 0.03 m is shoulder in the post, with the repair it is 0.8)
}
check('no page errors', !errors.length, errors); console.log(bad ? `FAILED ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
