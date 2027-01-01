// Solid bodies (wave 10, "solid"): nobody stands, walks, fights, falls or is put inside another body, a wall, a tree
// or a prop.  The overlap detector (src/game/solid_probe.js) measures every body near the hero each frame; this test
// first proves the detector with planted overlaps (so that a clean result means something), then plays the scenes
// where bodies met and counts what the detector saw:
//   rules     test_solid_rules.mjs: the same rules in node on a small world (no browser, two seconds).
//   detector  planted overlaps, each measured to a few cm: two people 10 cm in each other, a man 12 cm in a wall, one
//             inside a wall, one in a tree trunk, a fallen man through a wall, the hero on a fallen man, a man in the
//             horse, feet 30 cm over and 20 cm under the ground, the camera in a wall and in a head; and clean
//             places report nothing.  (Run with the separation off: the planted overlaps must stay.)
//   grooms    the owner's picture rebuilt (ch02, the two grooms by a stable wall): the hero put on a groom's spot,
//             the other groom knocked down 40 cm from the wall, both named Ashvapala.  No body in a body or a wall,
//             no "Talk" on a man who fights or lies there, no name over the fallen one, the two names told apart.
//   town      the first town: standing among the people, walking through a group, walking along a wall.
//   brawl     six foes on the hero with his back to a wall, and in a narrow lane: blows, knock-backs, falls.
//   mount     the horse called beside a wall: mount and get off three times; the chariot the same.
//   hero      his own steps: he can always walk away from what he touches, carts and wells stop him, a long step
//             (a low frame rate) does not carry him through a man, the free-spot finder answers only free spots.
//   place     the placement rule: a man put on the hero, in a wall, in a tree, on another man is moved to a free
//             spot; a spawn on a taken spot; a teleport of the hero onto a man.
//   labels    two names over each other are parted; a name over a fallen man is gone.
//   missions  a sample of missions from every chapter through the autopilot (the detector samples every logic step;
//             the end of every cutscene is in there); one that does not end "passed" is red.  SOLID_MISSIONS=a,b chooses, =all is every mission; SOLID_SHARD=2/4 a share.
//   cost      the separation step's cost a frame on the phone tier, in a crowd and in a brawl.
// Desktop 1280 x 720, ?q=low; `cost` on a phone (Pixel 7 landscape).
//   node preview/test_solid.mjs            (after: npm run build)     Env: SOLID_PARTS=detector,grooms
//   SOLID=0 node preview/test_solid.mjs    the same scenes with the separation off (as the game was): the numbers
//                                          go to out/solid/before.json, nothing is asserted but the detector
// Writes preview/out/solid/report.json (after.json / before.json) and pictures; exits with 1 on a failed check.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; import { knownTouch } from './known_points.mjs'; import { notPlayedOut } from './played_out.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'solid');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOW = process.env.CI ? 3 : 1;
const FIX = process.env.SOLID !== '0';                  // 0: the separation off, as the game was (the "before" numbers)
const ALL = ['rules', 'detector', 'grooms', 'town', 'follow', 'beasts', 'brawl', 'mount', 'hero', 'place', 'broom', 'labels', 'missions', 'cost'];
knownParts('SOLID_PARTS', ALL);
const PARTS = (process.env.SOLID_PARTS || ALL.join(',')).split(',');
// a sample of every chapter (short ones with people, fights, escorts, cutscenes)
const SAMPLE = ['ch01_school_of_arms', 'ch02_race_for_anga', 'ch02_crowd_guard', 'ch03_karnas_charge', 'ch04_escort_to_varanavata', 'ch05_the_bow_contest', 'ch06_picket_at_the_fire', 'ch07_the_freed_kings', 'ch08_the_tribute_column',
  'ch09_gates_of_the_rajasuya', 'ch10_the_doorkeeper', 'ch11_karnas_conquest', 'ch12_the_cattle_raid', 'ch13', 'ch14', 'ch15_the_horse_lines_at_night', 'ch16', 'ch17_the_guest_by_night', 'ch18',
  // and the ones whose pictures showed bodies in bodies, in wheels, in the ground (docs: the picture review)
  'ch08_the_elephant_king', 'side_act_chariot_race', 'side_act_wrestling_bout', 'side_re_deserter', 'side_re_stuck_wheel', 'side_tale_banyan_vow',
  // companions close behind the hero, foes brought near on the open field
  'ch03_march_of_the_levy', 'ch03_the_second_assault', 'ch06_race_of_the_new_city'];
const TAG = FIX ? 'after' : 'before';
const report = { started: new Date().toISOString(), fix: FIX, parts: {}, checks: [], shots: [], errors: [] };
let failed = false, passes = 0;
// with the separation off only the detector's own checks count (`always`); the rest are recorded as numbers
const check = (what, ok, detail, always = false) => {
  const counts = FIX || always;
  report.checks.push({ name: what, ok: !!ok, detail, counted: counts }); if (!ok && counts) failed = true; else if (ok) passes++;
  console.log(`${ok ? 'PASS' : counts ? 'FAIL' : 'was '} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`);
};
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
const DESK = { viewport: { width: 1280, height: 720 } };
const PHONE = { viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent };

async function openPage(name, opts = DESK, query = '?q=low', fix = FIX) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => report.errors.push(`${name}: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) report.errors.push(`${name} console: ${m.text()}`); });
  await page.goto(`http://127.0.0.1:${port}/${query}${fix ? '' : '&solid=0'}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a);
  const le = await E(() => window.__preview.errors.slice());
  check(`${name}: page loaded`, le.length === 0, le, true);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const shot = async (file, note) => { await E(() => window.__preview.draw(4)); await frames(4); const f = path.join(OUT, `${TAG}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); report.shots.push({ file: path.relative(HERE, f), note }); };
  // free roam at the first town, the story's events quiet, the helpers the parts share
  const roam = async () => {
    await E(() => { const P = window.__preview; P.ui.skipToPlay(); try { P.game.campaign().events(false); } catch { /* */ } });
    await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 120000 });
    await E(() => { window.__preview.drawOnDemand = true; });          // the world is drawn only for the pictures: the scenes play many times faster on a software renderer
    await E(() => {
      const P = window.__preview, pr = P.solidProbe(), c = pr.c, T = pr.ray.ray.origin.constructor;
      const V = (x = 0, y = 0, z = 0) => new T(x, y, z);
      const S = window.S = { pr, c, V, g: c.game(), h: c.ctl() };
      S.ground = (p) => { const y = c.world.heightAt(p, false); if (y !== null) p.y = y; return p; };
      S.hero = (p, yaw) => { c.state.pos.copy(S.ground(p.clone())); c.state.speed = 0; if (yaw !== undefined) c.state.yaw = c.state.camYaw = yaw; };
      S.walkers = () => c.npcs().filter((n) => !n.away && !n.sitting && n.obj.visible);
      S.putWalker = (n, p) => { const q = S.ground(p.clone()); if (n.obj.parent) n.obj.parent.worldToLocal(q); n.obj.position.copy(q); n.moving = false; if (n.tl) { n.tl.mode = 'stay'; n.tl.walking = false; n.tl.path = []; n.tl.timer = 600; n.tl.spot = null; } };
      S.putNpc = (n, p) => { const q = S.ground(p.clone()).sub(S.g.root.position); n.pos.copy(q); n.obj.position.copy(q); n.path = null; n.home = q.clone(); };
      S.spawn = (npcId, model, p, task) => { const id = S.g.spawnNpc({ npcId, model, localId: 'solid_' + model, entityId: 'solid_' + S.g.nextId++, location: null }); const n = S.g.npcs.get(id); S.putNpc(n, p); n.task = task || null; n.hp = 100; return n; };
      S.fix = (on) => (P.solid ? P.solid.on(on) : false);
      S.hasFix = !!(P.solid && P.solid.on());
      // the faults of a body right now
      S.faults = (id) => pr.now().faults.filter((f) => !id || f.a === id || f.b === id);
      S.cm = (list, type) => Math.max(0, ...list.filter((f) => f.type === type).map((f) => f.cm));
    });
  };
  // `seconds` of the game's own time (a slow machine draws few frames a second: the scene still plays as long), at most 12 x as long on the wall
  const run = async (seconds, each) => { const clock = () => E(() => window.S.pr.clock || 0); const c0 = await clock(); const end = Date.now() + seconds * 12000; let i = 0; while ((await clock()) - c0 < seconds && Date.now() < end) { if (each) await each(i++); await frames(2); } };
  const probe = { start: () => E(() => { window.S.pr.reset(); window.S.pr.start(); }), stop: () => E(() => { const r = window.S.pr.stop().report(5); window.S.pr.reset(); return r; }) };
  return { ctx, page, E, frames, shot, roam, run, probe };
}
const brief = (r) => ({ total: r.total, seconds: r.seconds, by: Object.fromEntries(Object.entries(r.by).map(([k, v]) => [k, `${v.count} (${v.seconds} s, worst ${v.worstCm} cm)`])), exempt: r.exempt });
const keep = (name, r) => { for (const e of (r.events || []).filter((e) => !/ground/.test(e.type) && !brush(e)).slice(0, 8)) console.log(`  ${name}: ${e.type} ${(e.names || [e.a, e.b]).join(' / ')} (${e.a}) ${e.cm} cm ${e.s} s from ${e.from} at ${JSON.stringify(e.where)}`); report.parts[name] = { total: r.total, seconds: r.seconds, samples: r.samples, by: Object.fromEntries(Object.entries(r.by).map(([k, v]) => [k, { count: v.count, seconds: v.seconds, worstCm: v.worstCm, worst: v.worst }])), exempt: r.exempt, events: r.events.slice(0, 12) }; };
// the bodies' faults (the ground and camera kinds are listed apart)
// in a mission run a step is a tenth of a second: what is there for one step only is no more than a picture or two, and what is
// under a second and under 10 cm nobody sees; both are written down as seen by the measuring only (docs/design/21 A1)
const faultsOf = (r) => (r.events || []).filter((e) => !/ground|camera/.test(e.type)), seenOnes = (r) => faultsOf(r).filter((e) => !onlyMeasured(e));
const onlyMeasured = (e) => e.s < 0.15 ? e.cm < 25 : e.s < 1 && e.cm < 10;
const bodyFaults = (r) => Object.entries(r.by).filter(([k]) => !/ground|camera/.test(k)).reduce((n, [, v]) => n + v.count, 0);
// two people who walk or fight side by side may brush each other, half a body's radius deep and for half a second: it came once in two of four runs, each time somebody else, and nobody sees
// more than two shoulders that touch.  Only person against person, only in the parts where several people move freely (follow, brawl); a wall, a beast, a car, a fallen man: nothing at all.  Each is printed
const brush = (e) => e.type === 'person/person' && e.s <= 0.6 && e.cm <= 12;
const freeFaults = (r) => { const b = (r.events || []).filter(brush); if (b.length) console.log('  ALLOWED, a brush: ' + b.map((e) => `${(e.names || [e.a, e.b]).join(' / ')} ${e.cm} cm ${e.s} s`).join('; ')); return bodyFaults(r) - b.length; };

// ---------------------------------------------------------------- detector: planted overlaps are found and measured
async function partDetector() {
  const P = await openPage('detector', DESK, '?q=low', false);          // the separation off: what is planted stays
  const { E, roam, frames } = P;
  step('detector'); await roam(); await frames(20);
  await E(() => window.S.h.mount.whistle()); await page_wait(P, () => !!window.S.h.mount.horse, 60000);          // his horse, for the planted man in it
  const r = await E(() => {
    const S = window.S, { pr, c, V } = S; const out = {};
    const hero0 = c.state.pos.clone(); const W = S.walkers(); const w = W[0], w2 = W[1]; if (!w || !w2) return { error: 'no walkers' };
    const id = 'walker:' + w.c.id; const home = w.obj.position.clone(), home2 = w2.obj.position.clone();
    // an open spot: the hero and a man 3 m apart, nobody else within 4 m, no fault of the two
    let open = null;
    for (let r = 4; r < 80 && !open; r += 4) for (let a = 0; a < 6.28 && !open; a += 0.5) {
      const p = V(hero0.x + Math.cos(a) * r, hero0.y, hero0.z + Math.sin(a) * r); if (c.world.heightAt(p, false) === null) continue;
      S.hero(p); S.putWalker(w, c.state.pos.clone().add(V(3, 0, 0))); const f = pr.now();
      if (f.faults.some((x) => x.a === 'hero' || x.b === 'hero' || x.a === id || x.b === id)) continue;
      if (pr.bodies.some((b) => b.id !== 'hero' && b.id !== id && b.pos.distanceTo(c.state.pos) < 4)) continue;
      open = c.state.pos.clone();
    }
    if (!open) return { error: 'no open spot' };
    out.clean = S.faults('hero').concat(S.faults(id));
    // two people 10 cm in each other (radius 0.24 each)
    S.putWalker(w, open.clone().add(V(0.48 - 0.10, 0, 0))); out.personPerson = S.cm(S.faults(id), 'person/person');
    S.putWalker(w, open.clone().add(V(0.48 + 0.10, 0, 0))); out.personApart = S.faults(id).filter((f) => f.type === 'person/person').length;
    // feet over and under the ground
    S.putWalker(w, open.clone().add(V(3, 0, 0))); w.obj.position.y += 0.3; out.feetOver = S.cm(S.faults(id), 'feet over ground'); w.obj.position.y -= 0.5; out.feetUnder = S.cm(S.faults(id), 'feet under ground'); w.obj.position.y += 0.2;
    // a fallen man (turned a quarter about his feet, as the game drops him), the hero standing on his middle
    S.putWalker(w, open.clone().add(V(3, 0, 0))); w.down = true; w.obj.rotation.z = Math.PI / 2; w.obj.updateMatrixWorld(true);
    const lie = pr.now(); out.fallenUnderGround = S.cm(lie.faults.filter((f) => f.a === id), 'fallen/under ground');
    const b0 = pr.bodies.find((b) => b.id === id); out.fallenState = b0 && b0.state;
    // his middle, from his bones
    const head = w.rig.bones['DEF-spine.006'].getWorldPosition(V()), fl = w.rig.bones['DEF-foot.L'].getWorldPosition(V());
    out.fallenLen = +head.distanceTo(fl).toFixed(2); out.fallenLevel = +Math.abs(head.y - fl.y).toFixed(2);
    S.hero(head.clone().lerp(fl, 0.5)); out.heroOnFallen = S.cm(S.faults(id), 'person/fallen');
    S.hero(head.clone().lerp(fl, 0.5).add(V(0, 0, 1.5))); out.heroByFallen = S.faults(id).filter((f) => f.type === 'person/fallen').length;
    w.down = false; w.obj.rotation.z = 0;
    // a wall: 12 cm in it, inside it, a step off it; a fallen man through it
    const wall = pr.findWall(hero0, 300); out.wall = !!wall;
    if (wall) {
      S.hero(wall.point.clone().addScaledVector(wall.normal, 4));
      S.putWalker(w, wall.point.clone().addScaledVector(wall.normal, 0.24 - 0.12)); out.inWall12 = S.cm(S.faults(id), 'person/wall');
      // (35 cm behind its face, where no other face is within his radius: the point the search gave lies 3 cm beside the seam of two houses built together, and there
      // it hung on the tiles that had come in whether he was "in a wall by 27 cm" or "by 21": test_solid of 31 Dec)
      const side = V(-wall.normal.z, 0, wall.normal.x); let in1 = null; for (const k of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) { const q = wall.point.clone().addScaledVector(wall.normal, -0.35).addScaledVector(side, k), o = q.clone().add(V(0, 1.15, 0)); let m = 9; for (let a = 0; a < 16; a++) { const x = pr.cast(pr.colliders(o), o, V(Math.sin(a * Math.PI / 8), 0, Math.cos(a * Math.PI / 8)), 1); if (x) m = Math.min(m, x.t); } if (m > 0.25) { in1 = [q, k]; break; } }
      out.insideAt = in1 && in1[1]; S.putWalker(w, in1 ? in1[0] : wall.point.clone().addScaledVector(wall.normal, -0.35)); out.insideWall = S.cm(S.faults(id), 'person/wall');
      S.putWalker(w, wall.point.clone().addScaledVector(wall.normal, 0.24 + 0.12)); out.offWall = S.faults(id).filter((f) => f.type === 'person/wall').length;
      // fallen, feet 0.5 m before the wall, head into it: the head lies to (-cos yaw, 0, sin yaw)
      S.putWalker(w, wall.point.clone().addScaledVector(wall.normal, 0.5)); w.down = true; w.obj.rotation.z = Math.PI / 2; w.obj.rotation.y = Math.atan2(-wall.normal.z, wall.normal.x); w.obj.updateMatrixWorld(true);
      out.fallenInWall = S.cm(S.faults(id), 'fallen/wall');
      w.obj.rotation.y += Math.PI; w.obj.updateMatrixWorld(true); out.fallenFromWall = S.faults(id).filter((f) => f.type === 'fallen/wall').length;
      w.down = false; w.obj.rotation.z = 0;
      // the camera: in the wall, before it
      out.camInWall = pr.cameraFaults(wall.point.clone().addScaledVector(wall.normal, -0.2).add(V(0, 1.5, 0)), []).filter((f) => f.type === 'camera/wall').length;
      out.camFree = pr.cameraFaults(wall.point.clone().addScaledVector(wall.normal, 1.5).add(V(0, 1.5, 0)), []).length;
    }
    // the camera in a man's head, and half a metre off it
    S.putWalker(w, open.clone().add(V(3, 0, 0))); w.obj.updateMatrixWorld(true); S.hero(open);
    const hd = w.rig.bones['DEF-spine.006'].getWorldPosition(V()); hd.y += 0.08;
    out.camInHead = pr.cameraFaults(hd, pr.now() && pr.bodies).filter((f) => f.type === 'camera/head').length; out.camByHead = pr.cameraFaults(hd.clone().add(V(0.6, 0, 0)), pr.bodies).filter((f) => f.type === 'camera/head').length;
    // a tree trunk: 10 cm in it
    const tree = pr.findTree(hero0); out.tree = !!tree;
    if (tree) { S.hero(tree.point.clone().add(V(5, 0, 0))); S.putWalker(w, tree.point.clone().add(V(tree.r + 0.24 - 0.10, 0, 0))); out.inTree = S.cm(S.faults(id), 'person/tree'); S.putWalker(w, tree.point.clone().add(V(tree.r + 0.24 + 0.15, 0, 0))); out.offTree = S.faults(id).filter((f) => f.type === 'person/tree').length; }
    // the horse: a man in its body; the hero in the saddle is exempt (riding)
    const m = S.h.mount;
    if (m.horse) {
      m.horse.pos.copy(open).add(V(0, 0, 6)); S.ground(m.horse.pos); m.horse.yaw = 0; m.horse.state = 'waiting'; S.hero(open);
      S.putWalker(w, m.horse.pos.clone().add(V(0.2, 0, 0.3))); const f = pr.now(); out.inHorse = S.cm(f.faults.filter((x) => x.a === id || x.b === id), 'person/mount');
      S.putWalker(w, m.horse.pos.clone().add(V(1.2, 0, 0.3))); out.byHorse = S.faults(id).filter((x) => x.type === 'person/mount').length;
      S.hero(m.horse.pos.clone().add(V(0.1, 0, 0.2))); out.heroInHorse = S.cm(S.faults('hero'), 'person/mount');
      m.riding = true; const ex = pr.now(); out.ridingExempt = ex.exempt.riding || 0; out.ridingFaults = ex.faults.filter((x) => x.a === 'hero' || x.b === 'hero').length; m.riding = false;
    }
    S.hero(hero0); w.obj.position.copy(home); w2.obj.position.copy(home2);
    return out;
  });
  report.parts.detector = r;
  const near = (v, want, tol) => typeof v === 'number' && Math.abs(v - want) <= tol;
  check('detector: an open spot reports nothing', r.clean && r.clean.length === 0, r.clean, true);
  check('detector: two people 10 cm in each other: 10 cm', near(r.personPerson, 10, 1.5), r.personPerson, true);
  check('detector: two people 10 cm apart: nothing', r.personApart === 0, r.personApart, true);
  check('detector: feet 30 cm over the ground, 20 cm under it', near(r.feetOver, 30, 2) && near(r.feetUnder, 20, 2), [r.feetOver, r.feetUnder], true);
  check('detector: a fallen body is measured from its bones (lying level, 1.3 m or more from foot to head)', r.fallenState === 'down' && r.fallenLen > 1.3 && r.fallenLevel < 0.4, [r.fallenState, r.fallenLen, r.fallenLevel], true);
  check('detector: the hero standing on a fallen man: 15 cm or more; 1.5 m beside him: nothing', r.heroOnFallen >= 15 && r.heroByFallen === 0, [r.heroOnFallen, r.heroByFallen], true);
  check('detector: a real wall was found', r.wall, null, true);
  check('detector: a man 12 cm in a wall: 12 cm; 12 cm off it: nothing', near(r.inWall12, 12, 2.5) && r.offWall === 0, [r.inWall12, r.offWall], true);
  check('detector: a man inside a wall: his radius and more', r.insideWall >= 24, [r.insideWall, r.insideAt], true);
  check('detector: a fallen man with his head through a wall: 40 cm or more; lying away from it: nothing', r.fallenInWall >= 40 && r.fallenFromWall === 0, [r.fallenInWall, r.fallenFromWall], true);
  check('detector: the camera in a wall is found, before the wall not', r.camInWall >= 1 && r.camFree === 0, [r.camInWall, r.camFree], true);
  check('detector: the camera in a head is found, 60 cm beside it not', r.camInHead >= 1 && r.camByHead === 0, [r.camInHead, r.camByHead], true);
  check('detector: a man 10 cm in a tree trunk: 10 cm; 15 cm off it: nothing', !r.tree || (near(r.inTree, 10, 1.5) && r.offTree === 0), [r.tree, r.inTree, r.offTree], true);
  check('detector: a man in the horse: 20 cm or more; beside it: nothing; the hero in it too', r.inHorse >= 20 && r.byHorse === 0 && r.heroInHorse >= 20, [r.inHorse, r.byHorse, r.heroInHorse], true);
  check('detector: the hero in the saddle is deliberate contact (exempt: riding), no fault', r.ridingExempt >= 1 && r.ridingFaults === 0, [r.ridingExempt, r.ridingFaults], true);
  report.parts.detector.fallenAsDropped = `a body dropped the game's way (a quarter turn about its feet) lies ${r.fallenUnderGround} cm in the ground`;
  await P.ctx.close();
}

// ---------------------------------------------------------------- grooms: the owner's picture rebuilt
async function partGrooms() {
  const P = await openPage('grooms');
  const { E, roam, frames, shot, run, probe } = P;
  step('grooms'); await roam(); await frames(10);
  const ok = await E(() => {
    const S = window.S, { pr, c, V } = S; const wall = pr.findWall(c.state.pos, 300); if (!wall) return false;
    const n = wall.normal, side = V(-n.z, 0, n.x); S.wall = wall;
    // the hero 0.6 m before the wall looking along it; one groom on his very spot, the other 0.9 m on, 0.4 m from the wall
    const at = wall.point.clone().addScaledVector(n, 0.6);
    for (const w of S.walkers()) if (w.obj.getWorldPosition(V()).distanceTo(at) < 12) S.putWalker(w, at.clone().addScaledVector(n, 14).addScaledVector(side, Math.random() * 8));
    S.hero(at, Math.atan2(side.x, side.z));
    S.g1 = S.spawn('npc_s_ashvapala', 'groom_gandhara', at, 'fight_player');
    S.g2 = S.spawn('npc_s_ashvapala', 'groom_gandhara', wall.point.clone().addScaledVector(n, 0.4).addScaledVector(side, 0.9), null);          // (he stands there till he is struck down: as a fighter he circled off before the picture)
    // he looks at the wall: dropped the game's way, his head falls to his left, along the wall; turned so it falls into it
    S.g2.yaw = Math.atan2(-n.z, n.x); S.g2.obj.rotation.y = S.g2.yaw; S.g2.faceTarget = null;
    return true;
  });
  check('grooms: a wall for the scene', ok, null, true);
  await page_wait(P, () => window.S.g1.loaded && window.S.g2.loaded);
  await probe.start();
  await frames(3);
  await E(() => { const S = window.S, n = S.wall.normal; S.g2.task = null; S.g2.yaw = Math.atan2(-n.z, n.x); S.g2.obj.rotation.y = S.g2.yaw; S.g.sys.damage(S.g2, 9999, true, false); });       // the second groom goes down by the wall
  await run(4);
  const st = await E(() => {
    const S = window.S, g = S.g; const tags = [...document.querySelectorAll('#labels .g-tag')].filter((e) => e.style.display !== 'none').map((e) => ({ text: e.textContent, r: e.getBoundingClientRect() })).map((t) => ({ text: t.text, x: Math.round(t.r.left), y: Math.round(t.r.top), w: Math.round(t.r.width), h: Math.round(t.r.height) }));
    const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    return { prompt: g.hud.lastPrompt || null, tags, down: !!S.g2.down, heroToG1: +d(g.sceneOf(S.g1.pos), S.c.state.pos).toFixed(2), heroToG2: +d(g.sceneOf(S.g2.pos), S.c.state.pos).toFixed(2), seen: [S.g1, S.g2].map((n) => ({ vis: n.obj.visible, mounted: !!n.mounted, tac: n.tac && n.tac.state, y: +(n.pos.y - S.g.heroF0().y).toFixed(2), lie: n._lie ? { lean: !!n._lie.lean, rz: +n._lie.rz.toFixed(2) } : null, task: n.task || null })), now: S.pr.now().faults };
  });
  // seen from the open side, the wall behind them (as in the owner's picture), and from along the wall
  await E(() => { const S = window.S, n = S.wall.normal; S.g.sys.heroHp = 100; S.c.state.camYaw = Math.atan2(-n.x, -n.z); S.c.state.camPitch = -0.35; });
  await frames(12); await shot('grooms', 'the two grooms by the wall: one fights, one lies there');
  await E(() => { const S = window.S, n = S.wall.normal; S.c.state.camYaw = Math.atan2(n.z, -n.x); }); await frames(12); await shot('grooms_along', 'the same, seen along the wall');
  await E(() => { const S = window.S, n = S.wall.normal; S.c.state.camYaw = Math.atan2(-n.x, -n.z) + 0.5; S.c.state.camPitch = -0.06; }); await frames(12); await shot('grooms_eye', 'the same at eye height');
  const r = await probe.stop(); keep('grooms', r);
  console.log('  grooms', JSON.stringify(brief(r)), JSON.stringify(st));
  // (a townsman's cart or horse that stands in something near by is no part of this scene: told apart, not counted here)
  check('grooms: after 4 s no body is in a body, a wall or the ground', st.now.filter((f) => !/^mount\//.test(f.type)).length === 0, st.now);
  { const tm = st.now.filter((f) => /^mount\//.test(f.type)); if (tm.length) console.log('  known: a cart or horse of the town in a thing near by', JSON.stringify(tm)); report.townMounts = tm; }
  check('grooms: the hero and the groom on his spot stand apart, at a blow\'s distance (0.9 m or more)', st.heroToG1 >= 0.9, st.heroToG1);
  check('grooms: no "Talk" on a man who fights or lies there', !st.prompt || !/Talk/i.test(st.prompt), st.prompt);
  check('grooms: at most one name tag (the fallen man has none; the one who fights may stand out of sight), not two of one name', st.down && st.tags.length <= 1, st.tags);
  // the two standing: told apart
  await E(() => { const S = window.S; S.g3 = S.spawn('npc_s_ashvapala', 'groom_gandhara', S.c.state.pos.clone().addScaledVector(S.wall.normal, 3), null); });
  await page_wait(P, () => window.S.g3.loaded);
  // both before the lens: he looks from the wall into the open, the other groom is set beside this one
  await E(() => { const S = window.S, g = S.g, n = S.wall.normal, side = S.V(-n.z, 0, n.x); S.g1.task = null; for (const [m, k] of [[S.g1, -1.2], [S.g3, 1.2]]) { const q = S.c.state.pos.clone().addScaledVector(n, 5).addScaledVector(side, k); g.placeNpc(m, g.onGround(q.sub(g.root.position))); } S.c.state.camYaw = S.c.state.yaw = Math.atan2(n.x, n.z); S.c.state.camPitch = 0; });
  await frames(12); await shot('grooms_two', 'two standing men of one name');
  // (of these two: another man of the town, "Rider", who comes by has his own name and needs no number)
  const two = await E(() => { const S = window.S; return [S.g1, S.g3].map((n) => S.g.tags.get(n.id)).filter((e) => e && e.style.display !== 'none').map((e) => e.textContent); });
  check('grooms: two standing men of one name are told apart (a number on each tag that is shown)', two.length >= 1 && new Set(two).size === two.length && two.every((t) => /\d$/.test(t)), two);
  await P.ctx.close();
}
async function page_wait(P, fn, ms = 90000) { const end = Date.now() + ms * SLOW; for (;;) { if (await P.E(fn)) return true; if (Date.now() > end) return false; await P.frames(2); } }

// ---------------------------------------------------------------- town: standing, walking through people, along a wall
async function partTown() {
  const P = await openPage('town');
  const { E, roam, frames, shot, run, probe, page } = P;
  step('town'); await roam(); await frames(10);
  await probe.start();
  await run(5);                                                   // standing where the game starts
  // walking through the nearest group of people, there and back
  const walkAt = async (secs) => { await page.keyboard.down('KeyW'); await run(secs); await page.keyboard.up('KeyW'); };
  for (let k = 0; k < 2; k++) {
    await E((k) => { const S = window.S, { c, V } = S; const W = S.walkers().map((n) => n.obj.getWorldPosition(V())).sort((a, b) => a.distanceTo(c.state.pos) - b.distanceTo(c.state.pos)); const t = W[Math.min(k * 3, W.length - 1)]; if (t) { const d = t.clone().sub(c.state.pos); c.state.yaw = c.state.camYaw = Math.atan2(d.x, d.z); } }, k);
    await walkAt(5);
  }
  await shot('town_crowd', 'walking through the people of the first town');
  // along a wall at a shallow angle (the shoulder was in it); the detector looks away while the test puts him there
  // and the camera comes after him
  await E(() => { window.S.pr.on = false; });
  await E(() => { const S = window.S, { pr, c, V } = S; const wall = pr.findWall(c.state.pos, 300); if (!wall) return; const n = wall.normal, side = V(-n.z, 0, n.x); S.hero(wall.point.clone().addScaledVector(n, 1.0).addScaledVector(side, -2)); const d = side.clone().addScaledVector(n, -0.35); c.state.yaw = c.state.camYaw = Math.atan2(d.x, d.z); });
  await run(1.5); await E(() => { window.S.pr.on = true; });
  await walkAt(4);
  await shot('town_wall', 'walking along a wall');
  // an animal of the town and he on one spot (a cow stood through him in the market): he is put on it, then stands, then walks into it
  const beast = await E(() => { const S = window.S, { c, V } = S; const an = c.world.animals; let best = null, bd = 1e9; if (an && an.live) for (const a of an.live.values()) { if (!a.o.visible) continue; const d = a.o.position.distanceTo(c.state.pos); if (d < bd) { bd = d; best = a; } }
    if (!best) return null; const p = best.o.position.clone(); S.hero(p.clone().add(V(0.15, 0, 0.1))); S.beast = best; return { id: best.id, d: Math.round(bd) }; });
  if (beast) { await run(3);
    await E(() => { const S = window.S, { c, V } = S; const p = S.beast.o.position; const from = p.clone().add(V(2.5, 0, 0)); S.hero(from); c.state.yaw = c.state.camYaw = Math.atan2(p.x - from.x, p.z - from.z); });
    await walkAt(3); await shot('town_beast', 'the hero walks into an animal of the town'); }
  report.beast = beast;
  const r = await probe.stop(); keep('town', r); console.log('  town', JSON.stringify(brief(r)));
  check('town: no body in a body, a wall, a tree or a prop', bodyFaults(r) === 0, brief(r));
  await P.ctx.close();
}

// ---------------------------------------------------------------- follow: two who walk with the hero (a player's own steps, not the robot's)
async function partFollow() {
  const P = await openPage('follow');
  const { E, roam, frames, shot, run, probe, page } = P;
  step('follow'); await roam(); await frames(10);
  // beside a wall, two followers behind him; he walks along it, turns into it, turns round and walks back through them
  await E(() => { const S = window.S, { pr, c, V } = S; const wall = pr.findWall(c.state.pos, 300); const n = wall ? wall.normal : V(0, 0, 1), side = V(-n.z, 0, n.x); const at = wall ? wall.point.clone().addScaledVector(n, 1.2) : c.state.pos.clone();
    S.fw = { n, side }; S.hero(at, Math.atan2(side.x, side.z)); S.fol = [0, 1].map((i) => S.spawn(null, 'groom', at.clone().addScaledVector(side, -1.2 - i).addScaledVector(n, 0.3 * i), 'follow_player')); });
  await page_wait(P, () => window.S.fol.every((n) => n.loaded));
  await probe.start();
  const face = (k) => E((k) => { const S = window.S, { c } = S, { n, side } = S.fw; const d = side.clone().multiplyScalar(k[0]).addScaledVector(n, k[1]); c.state.yaw = c.state.camYaw = Math.atan2(d.x, d.z); }, k);
  const walk = async (secs) => { await page.keyboard.down('KeyW'); await run(secs); await page.keyboard.up('KeyW'); };
  await face([1, -0.3]); await walk(5); await shot('follow_wall', 'two followers, along a wall');
  await face([0, -1]); await walk(2); await run(2);
  await face([-1, 0.1]); await walk(5); await run(3);
  await shot('follow_back', 'two followers, turned round and walked back through them');
  const r = await probe.stop(); keep('follow', r); console.log('  follow', JSON.stringify(brief(r)));
  check('follow: no body in a body, a wall, a tree or a prop (two people may brush: 12 cm, 0.6 s)', freeFaults(r) === 0, brief(r));
  check('follow: the brush lets nothing else pass', brush({ type: 'person/person', cm: 11.4, s: 0.57 }) && ![['person/person', 13, 0.3], ['person/person', 5, 0.7], ['person/wall', 5, 0.1], ['person/fallen', 5, 0.1], ['person/mount', 5, 0.1], ['person/tree', 5, 0.1]].some(([type, cm, s]) => brush({ type, cm, s })), 'counter-proof');
  // doc 21 A9: left 30 m behind in plain sight, he runs and is not set down while he is in the picture
  // (he stood at the wall, where the camera swings round to the open side: the companion was 105 degrees beside the picture, and the
  // check asked nothing.  So: from the wall into the open, the first place and direction where the companion is seen 30 m ahead)
  let sees = null;
  for (const [out, k] of [[4, 1], [4, -1], [7, 1], [7, -1], [10, 1], [10, -1]]) {
    await E(([out, k]) => { const S = window.S, { side, n } = S.fw; S.a9at = S.a9at || S.c.state.pos.clone(); S.a9k = k; S.hero(S.a9at.clone().addScaledVector(n, out), Math.atan2(side.x * k, side.z * k)); S.putNpc(S.fol[0], S.c.state.pos.clone().addScaledVector(side, 30 * k)); S.fol[0].task = null; }, [out, k]); await frames(20);
    if (await E(() => { const S = window.S, n = S.fol[0]; return S.g.sys.ways.seen(n.pos) && S.g.sys.headway.seen(n.pos); })) { sees = [out, k]; break; }
  }
  await E(() => { window.S.fol[0].task = 'follow_player'; }); check('follow: a place from where the companion is seen 30 m ahead', !!sees, sees, true);
  const a9 = await E(async () => {
    const S = window.S, g = S.g, n = S.fol[0], { side } = S.fw; const hw = g.sys.headway;
    g.placeNpc(n, g.onGround(g.heroF0().clone().addScaledVector(side, 30 * S.a9k)));
    let last = n.pos.clone(), maxSeen = 0, r0 = performance.now(), t0 = g.simT * 1000, back = null, frames = 0, seen = 0, inPic = 0;          // (15 s of the game's time: a busy machine runs slower than the clock)
    while (g.simT * 1000 - t0 < 15000 && performance.now() - r0 < 120000) { await new Promise((r) => requestAnimationFrame(r)); frames++;
      const step = Math.hypot(n.pos.x - last.x, n.pos.z - last.z); if (hw && (hw.seen(n.pos) || hw.seen(last))) { seen++; maxSeen = Math.max(maxSeen, step); } if (g.sys.ways.seen(n.pos)) inPic++; last.copy(n.pos);
      const d = Math.hypot(n.pos.x - g.heroF0().x, n.pos.z - g.heroF0().z); if (d < 5) { back = +(g.simT - t0 / 1000).toFixed(1); break; } }
    return { maxSeen: +maxSeen.toFixed(2), back, frames, seenFrames: seen, inPicture: inPic, left: +Math.hypot(n.pos.x - g.heroF0().x, n.pos.z - g.heroF0().z).toFixed(1) };
  });
  console.log('  follow a9', JSON.stringify(a9));
  check('follow: a companion left 30 m behind in plain sight is never moved more than 2 m in a step, and is back within 15 s (doc 21 A9)', a9.maxSeen <= 2 && a9.back !== null && a9.seenFrames > 10 && a9.inPicture > 10, a9);
  check('follow: no companion stays between the camera and the hero', ((r.by['camera/person in the way'] || {}).seconds || 0) < 3, brief(r).by);
  await P.ctx.close();
}

// ---------------------------------------------------------------- beasts: a herd of the open land, the elephant and his rider
async function partBeasts() {
  const P = await openPage('beasts', DESK, '?q=low&wild=1&elephant=1');
  const { E, roam, frames, shot, run, probe, page } = P;
  step('beasts'); await roam(); await frames(10);
  const walk = async (secs) => { await page.keyboard.down('KeyW'); await run(secs); await page.keyboard.up('KeyW'); };
  await probe.start();
  // a herd of cattle 9 m before him: he walks into it and through it
  const herd = await E(async () => { const w = window.__preview.wild; if (!w) return null; w.on(true); const ok = w.put('cattle', 9, 0); for (let i = 0; i < 200 && !w.ready(); i++) await new Promise((r) => setTimeout(r, 100)); w.hold(60); return { ok: !!ok, herds: w.state().herds.length }; }).catch((e) => ({ error: String(e).slice(0, 120) }));
  await run(2); const seenHerd = await E(() => window.__preview.solid.kinds().wild || 0); await walk(7); await shot('beasts_herd', 'the hero walks into a herd of cattle');
  // the elephant stands on open ground: the field south of the town (test_elephant.mjs)
  await E(() => { window.S.pr.on = false; window.__preview.teleportKm(9.35, 10.45); }); await run(2); await E(() => { window.S.pr.on = true; });
  // the elephant: he stands beside him, climbs up (F), rides on, stops
  const ele = await E(async () => { const e = window.__preview.hero.elephant; if (!e) return null; const ok = await e.put(); if (ok === false) return { ok: false }; e.beside(1); return { ok: true, state: e.state().there }; }).catch((e) => ({ error: String(e).slice(0, 120) }));
  if (ele && ele.ok) { await run(2); await page.keyboard.press('KeyF'); await run(4); await walk(6); await run(2); await shot('beasts_elephant', 'the hero on the elephant'); }
  const seenEle = await E(() => window.__preview.solid.kinds().elephant || 0);
  report.beasts = { herd, ele, seenHerd, seenEle, riding: ele && ele.ok ? await E(() => window.__preview.hero.elephant.state().on) : null };
  const r = await probe.stop(); keep('beasts', r); console.log('  beasts', JSON.stringify(brief(r)), JSON.stringify(report.beasts));
  if (!seenHerd) console.log('  beasts: NOT JUDGED, no herd came (its models are not in this page)'); if (!seenEle) console.log('  beasts: NOT JUDGED, no elephant came (no model, or no open place)');
  check('beasts: no body in a body, a wall, a tree or a prop (a herd, the elephant)', bodyFaults(r) === 0, brief(r));
  await P.ctx.close();
}

// ---------------------------------------------------------------- brawl: six foes, back to a wall; a narrow lane
async function partBrawl() {
  for (const lane of [false, true]) {
    if (process.env.SOLID_LANE && (process.env.SOLID_LANE === '1') !== lane) continue;          // SOLID_LANE=0 / 1: one of the two
    const name = lane ? 'brawl_lane' : 'brawl_wall';
    const P = await openPage(name);
    const { E, roam, frames, shot, run, probe } = P;
    step(name); await roam(); await frames(10);
    const ok = await E((lane) => {
      const S = window.S, { pr, c, V } = S; const wall = pr.findWall(c.state.pos, 300, lane); if (!wall) return null;
      const n = wall.normal, side = V(-n.z, 0, n.x); const at = wall.point.clone().addScaledVector(n, lane ? wall.lane / 2 : 0.8);
      for (const w of S.walkers()) if (w.obj.getWorldPosition(V()).distanceTo(at) < 14) S.putWalker(w, at.clone().addScaledVector(n, 16).addScaledVector(side, Math.random() * 8));
      S.hero(at, lane ? Math.atan2(side.x, side.z) : Math.atan2(n.x, n.z));
      S.foes = [];
      for (let i = 0; i < 6; i++) {
        // in a half ring before him; in the lane three from each end
        const p = lane ? at.clone().addScaledVector(side, (i < 3 ? 1 : -1) * (2.5 + (i % 3) * 0.9)) : at.clone().addScaledVector(n, 2.2 + (i % 2) * 0.9).addScaledVector(side, (i - 2.5) * 0.9);
        S.foes.push(S.spawn(null, 'bandit', p, 'fight_player'));
      }
      S.hp = () => { S.g.sys.heroHp = 100; };
      return { lane: wall.lane };
    }, lane);
    if (!ok) { check(`${name}: a place for it`, !lane, 'no lane 1.8 to 3.2 m wide in reach', !lane); await P.ctx.close(); continue; }
    await page_wait(P, () => window.S.foes.every((n) => n.loaded));
    await probe.start();
    // (how one lies who is found in a wall or in the ground: his plan, his bones, how long ago he fell)
    await E(() => { const S = window.S, pr = S.pr, note = pr.note.bind(pr), r = (v) => Math.round(v * 100) / 100; S.how = []; pr.note = (type, a, b, cm, p, x) => { if (/^fallen/.test(type) && cm > 8 && S.how.length < 40) { const n = S.g.npcs.get(a.slice(8)), L = n && n._lie, B = pr.bodies.find((q) => q.id === a), k = n && n.rig && n.rig.bones, O = S.g.root.position, at = (q) => { if (!q) return null; const v = q.getWorldPosition(S.V()); return [r(v.x), r(v.y), r(v.z)]; };
      S.how.push(`${type} ${a} ${b} ${Math.round(cm)} cm, ${L ? r(S.g.solid.now - L.born) + ' s after' : 'not laid'}, ${L ? `lies ${r(L.x)} ${r(L.y)} ${r(L.z)} head to ${r(L.x - Math.cos(L.yaw) * B.h)} ${r(L.z + Math.sin(L.yaw) * B.h)} rz ${r(L.rz)} fix ${L.fix || 0}` : ''}, head ${at(k && k['DEF-spine.006'])} hip ${at(k && k['DEF-spine'])} foot ${at(k && k['DEF-foot.L'])} | stands ${r(n.pos.x + O.x)} ${r(n.pos.y + O.y)} ${r(n.pos.z + O.z)} obj ${at(n.obj)} turn ${r(n.obj.rotation.z)}`); } 
      if (type === 'person/prop' && cm > 5 && S.how.length < 60) { const n = S.g.npcs.get(a.slice(8)), B = pr.bodies.find((q) => q.id === a), so = S.g.solid, out = { x: 0, y: 0 }; if (n && B) S.how.push(`${type} ${a} ${Math.round(cm)} cm, ${n.task} ${B.state} fights ${B.fighting} foe ${B.foe} held ${B.heldDown} seated ${B.seated}, at ${r(B.pos.x)} ${r(B.pos.y)} ${r(B.pos.z)}, the step sees ${so.trunkAt(B.pos, 0, out)} ${r(out.x)} ${r(out.y)}, inside ${so.inSolid(B.pos)}, clear ${so.clearAt(B.pos, { self: n })}, tac ${JSON.stringify(n.tac && { hold: n.tac.hold, do: n.tac.do || n.tac.state || n.tac.move })} clock ${r(pr.clock)}`); }
      return note(type, a, b, cm, p, x); }; });
    let downs = 0;
    await run(14, async (i) => {
      // he strikes the nearest one, turned to him; every blow knocks back, a heavy one more; he is kept alive
      downs = await E((i) => { const S = window.S, { c, h } = S; S.hp(); const up = S.foes.filter((n) => !n.down); const t = up.map((n) => ({ n, d: S.g.sceneOf(n.pos).distanceTo(c.state.pos) })).sort((a, b) => a.d - b.d)[0];
        if (t) { const p = S.g.sceneOf(t.n.pos); c.state.yaw = Math.atan2(p.x - c.state.pos.x, p.z - c.state.pos.z); if (i % 3 === 2) h.melee.heavy(); else h.melee.light(); }
        // and now and then a blow that knocks the nearest one back 0.7 m (melee.js knock) and floors him, whatever his strength
        if (t && t.d < 2.6 && S.pr.clock - (S.lastDown || 0) > 2.2) { S.lastDown = S.pr.clock; h.melee.knock(h.actorFor('mission', t.n), 0.7); t.n.task = null; S.g.sys.damage(t.n, 9999, true, false); }
        return S.foes.filter((n) => n.down).length; }, i);
    });
    await shot(name, lane ? 'six foes in a narrow lane' : 'six foes, the hero\'s back to a wall');
    await E(() => { window.__preview.game._game.c.state.camPitch = -0.05; }); await frames(12); await shot(name + '_eye', 'the same at eye height');
    const how = await E(() => window.S.how); for (const l of how) console.log('    ' + l);
    const r = await probe.stop(); keep(name, r); console.log(`  ${name}`, JSON.stringify(brief(r)), 'down', downs);
    report.parts[name].down = downs;
    report.parts[name].lies = await E(() => ({ counts: window.__preview.solid.counts(), lies: window.__preview.solid.lies() })); console.log(`  ${name} lies`, JSON.stringify(report.parts[name].lies));
    check(`${name}: men went down in the fight`, downs >= 1, downs, true);
    check(`${name}: no body in a body, a wall, a tree or a prop (two people may brush: 12 cm, 0.6 s)`, freeFaults(r) === 0, brief(r));
    check(`${name}: no fallen body in the ground or over it`, !r.by['fallen/under ground'] && !r.by['fallen/over ground'], brief(r).by);
    await P.ctx.close();
  }
}

// ---------------------------------------------------------------- mount: the horse and the chariot beside a wall
async function partMount() {
  const P = await openPage('mount');
  const { E, roam, frames, shot, run, probe } = P;
  step('mount'); await roam(); await frames(10);
  await E(() => { const S = window.S, { pr, c, V } = S; const wall = S.wall = pr.findWall(c.state.pos, 300); const n = wall.normal, side = V(-n.z, 0, n.x); S.hero(wall.point.clone().addScaledVector(n, 1.0), Math.atan2(side.x, side.z)); });
  await probe.start();
  const log = [];
  for (const what of ['horse', 'chariot']) {
    await E((what) => { const m = window.S.h.mount; if (what === 'horse') m.whistle(); else m.callChariot(); }, what);
    await page_wait(P, (what) => { const m = window.S.h.mount; const x = what === 'horse' ? m.horse : m.chariot; return x && x.state === 'waiting'; }, 40000);
    for (let k = 0; k < 3; k++) {
      // the mount stood along the wall, 0.7 m (the chariot 1.2 m) from it, the wall on the side he gets off to
      await E(([what, k]) => { const S = window.S, { V, c } = S, m = S.h.mount, x = what === 'horse' ? m.horse : m.chariot; const n = S.wall.normal, side = V(-n.z, 0, n.x);
        x.pos.copy(S.wall.point).addScaledVector(n, what === 'horse' ? 0.7 : 1.25).addScaledVector(side, k * 0.8); S.ground(x.pos); x.yaw = Math.atan2(side.x, side.z) + (k % 2 ? Math.PI : 0); x.state = 'waiting'; x.speed = 0;
        c.state.pos.copy(x.pos).addScaledVector(n, 1.3); S.ground(c.state.pos); if (what === 'horse') m.mount(); else m.board(); }, [what, k]);
      await run(1.2);
      await E((what) => { const m = window.S.h.mount; if (what === 'horse') m.dismount(); else m.leaveChariot(); }, what);
      await run(1.2);
      log.push(await E(() => window.S.faults('hero')));
    }
    await shot('mount_' + what, `got off the ${what} beside a wall`);
    await E((what) => { const S = window.S, m = S.h.mount, x = what === 'horse' ? m.horse : m.chariot; if (x) { x.pos.addScaledVector(S.wall.normal, 30); S.ground(x.pos); } }, what);
  }
  const r = await probe.stop(); keep('mount', r); console.log('  mount', JSON.stringify(brief(r)));
  check('mount: after every get-off the hero stands free (not in the wall, the mount or a man)', log.every((f) => f.length === 0), log.filter((f) => f.length));
  check('mount: no person in a wall or a mount while mounting and getting off', !r.by['person/wall'] && !r.by['person/mount'], brief(r).by);
  await P.ctx.close();
}

// ---------------------------------------------------------------- hero: his own steps (doc 21: A3, A15, A13, A11)
async function partHero() {
  const P = await openPage('hero');
  const { E, roam, frames } = P;
  step('hero'); await roam(); await frames(10);
  const r = await E(() => {
    const S = window.S, { pr, c, V } = S; const mv = S.h.moves; const out = {}; const hero0 = c.state.pos.clone(); const fix = S.fix();     // (the steps alone, one after the other within this call: no frame passes, nothing eases him out)
    const w = S.walkers()[0]; const tree = pr.findTree(hero0);
    // an open spot
    let open = null; for (let r = 6; r < 80 && !open; r += 4) for (let a = 0; a < 6.28 && !open; a += 0.5) { const p = S.ground(V(hero0.x + Math.cos(a) * r, hero0.y, hero0.z + Math.sin(a) * r)); if (c.world.heightAt(p, false) === null) continue; S.hero(p); S.putWalker(w, p.clone().add(V(8, 0, 0))); pr.now(); if (!pr.bodies.some((b) => b.id !== 'hero' && b.pos.distanceTo(p) < 5) && !pr.findWall(p, 4)) open = p; }
    if (!open) return { error: 'no open spot' };
    // how far he gets in 1 s of steps in each of 8 directions from a place; the best of the directions that lead away
    const leave = (from, thing) => { let best = 0; for (let k = 0; k < 8; k++) { S.hero(from); const d = V(Math.sin(k * Math.PI / 4), 0, Math.cos(k * Math.PI / 4)); if (d.dot(from.clone().sub(thing).setY(0).normalize()) < 0.3) continue; for (let i = 0; i < 30; i++) mv.stepMove(d.clone(), 0.047); best = Math.max(best, c.state.pos.distanceTo(from)); } return +best.toFixed(2); };
    // A3: 0.2 m from a standing man, a fallen man, a trunk: he can walk away
    S.putWalker(w, open.clone().add(V(0.2, 0, 0))); out.fromMan = leave(open, open.clone().add(V(0.2, 0, 0)));
    w.down = true; out.fromFallen = leave(open, open.clone().add(V(0.2, 0, 0)));
    // ... and through the fallen man's place he is not held either (he is eased round him by the separation)
    S.hero(open.clone().add(V(-1, 0, 0))); for (let i = 0; i < 40; i++) mv.stepMove(V(1, 0, 0), 0.047); out.pastFallen = +(c.state.pos.x - open.x + 1).toFixed(2); w.down = false;
    // towards a standing man he is still stopped
    S.hero(open.clone().add(V(-2, 0, 0))); S.putWalker(w, open); for (let i = 0; i < 80; i++) mv.stepMove(V(1, 0, 0), 0.047); out.stopAtMan = +c.state.pos.distanceTo(S.ground(open.clone())).toFixed(2);
    // A13: steps of 1.6 m (a sprint at 4 frames a second) at a man 3 m ahead: he does not pass through
    S.hero(open.clone().add(V(-3, 0, 0))); for (let i = 0; i < 5; i++) mv.stepMove(V(1, 0, 0), 1.6); out.longStepAtMan = +(open.x - c.state.pos.x).toFixed(2);
    // ... and in the open the same distance is walked
    S.putWalker(w, open.clone().add(V(0, 0, 30))); S.hero(open.clone().add(V(-3, 0, 0))); mv.stepMove(V(1, 0, 0), 1.6); out.longStepFree = +(c.state.pos.x - (open.x - 3)).toFixed(2);
    if (tree) { const at = tree.point.clone().add(V(tree.r + 0.2, 0, 0)); out.fromTrunk = leave(at, tree.point); S.hero(tree.point.clone().add(V(3, 0, 0))); for (let i = 0; i < 5; i++) mv.stepMove(V(-1, 0, 0), 1.6); out.longStepAtTrunk = +(c.state.pos.x - tree.point.x).toFixed(2); }
    // A15: the solid things of the street: he stops at each kind that stands near
    S.fix(true); out.props = {};
    const R = { well: 1.4, cart_solid: 1.5, cart_spoked: 1.5, stall_pottery: 1.7, stall_cloth: 1.7, stall_vegetables: 1.7, stall_metalware: 1.7, straw_heap: 1.6, fodder_trough: 0.9, water_trough: 0.9, shrine: 1.5, firewood_stack: 0.8 };
    for (const e of c.world.tiles.values()) for (const l of e.place.life || []) {
      if (l.type !== 'prop' || !R[l.id] || out.props[l.id]) continue;
      const at = S.ground(V(e.group.position.x + l.pos[0], 0, e.group.position.z - l.pos[1])); let best = null;
      // from the side with open ground
      for (let k = 0; k < 8 && !best; k++) { const d = V(Math.sin(k * Math.PI / 4), 0, Math.cos(k * Math.PI / 4)); const from = at.clone().addScaledVector(d, R[l.id] + 2); if (c.world.heightAt(from, false) === null || pr.findWall(from, 3)) continue;
        S.hero(from); for (let i = 0; i < 120; i++) mv.stepMove(d.clone().negate(), 0.047); best = { dist: +Math.hypot(c.state.pos.x - at.x, c.state.pos.z - at.z).toFixed(2), need: +(R[l.id] - 0.45).toFixed(2), blocked: c.state.blocked || '' }; }
      if (best) out.props[l.id] = best;
    }
    // A11: the free-spot finder: 300 asks round the town, none in a wall, a trunk, a prop or a person
    let bad = 0, n = 0; const so = S.g.solid;
    for (let i = 0; i < 300; i++) { const p = V(hero0.x + ((i * 37) % 120) - 60, hero0.y, hero0.z + ((i * 53) % 120) - 60); if (c.world.heightAt(p, false) === null) continue; const q = c.ctl().freeSpot(p, 6, 0.4); n++; if (!so.clearAt(q, { self: c.state })) bad++; }
    out.freeSpot = { asked: n, bad };
    S.fix(fix); S.hero(hero0);
    return out;
  });
  report.parts.hero = r; console.log('  hero', JSON.stringify(r));
  check('hero: 0.2 m from a standing man he can walk away (1 m in a second)', r.fromMan >= 1, r.fromMan);
  check('hero: a man on the ground does not hold him', r.fromFallen >= 1 && r.pastFallen >= 1.5, [r.fromFallen, r.pastFallen]);
  check('hero: walking at a standing man he still stops before him (0.5 m or more)', r.stopAtMan >= 0.5 && r.stopAtMan < 0.7, r.stopAtMan);
  check('hero: 0.2 m from a trunk he can walk away', r.fromTrunk === undefined || r.fromTrunk >= 1, r.fromTrunk);
  check('hero: steps of 1.6 m (4 frames a second) do not carry him through a man or a trunk', r.longStepAtMan >= 0.5 && (r.longStepAtTrunk === undefined || r.longStepAtTrunk >= 0.3), [r.longStepAtMan, r.longStepAtTrunk]);
  check('hero: a long step in the open goes the whole way (1.6 m)', Math.abs(r.longStepFree - 1.6) < 0.02, r.longStepFree);
  const props = Object.entries(r.props || {});
  check(`hero: carts, stalls, wells and troughs stop him (${props.length} kinds near)`, props.length > 0 && props.every(([, v]) => v.dist >= v.need - 0.1), r.props);
  check('hero: the free-spot finder never answers a spot in a wall, a trunk, a prop or a person', r.freeSpot && r.freeSpot.asked > 50 && r.freeSpot.bad === 0, r.freeSpot);
  await P.ctx.close();
}

// ---------------------------------------------------------------- place: the one placement rule
async function partPlace() {
  const P = await openPage('place');
  const { E, roam, frames } = P;
  step('place'); await roam(); await frames(10);
  const cases = ['on the hero', 'in a wall', 'at a wall', 'in a tree', 'on another man', 'the hero onto a man', 'spawned on a taken spot'];
  const res = {};
  for (const what of cases) {
    const id = await E((what) => {
      const S = window.S, { pr, c, V } = S; const hp = c.state.pos; const wall = S.wall || (S.wall = pr.findWall(hp, 300)); const tree = S.tree || (S.tree = pr.findTree(hp));
      const mk = (p) => S.spawn('npc_o_bahu', 'world', p, null);
      if (what === 'on the hero') { S.t = mk(hp.clone()); }
      else if (what === 'in a wall') { S.hero(wall.point.clone().addScaledVector(wall.normal, 5)); S.t = mk(wall.point.clone().addScaledVector(wall.normal, -0.3)); }
      else if (what === 'at a wall') { S.t = mk(wall.point.clone().addScaledVector(wall.normal, 0.08)); }
      else if (what === 'in a tree') { if (!tree) return 'none'; S.hero(tree.point.clone().add(V(4, 0, 0))); S.t = mk(tree.point.clone().add(V(0.1, 0, 0))); }
      else if (what === 'on another man') { S.hero(wall.point.clone().addScaledVector(wall.normal, 6)); const a = mk(c.state.pos.clone().add(V(2, 0, 0))); S.t = mk(c.state.pos.clone().add(V(2, 0, 0))); void a; }
      else if (what === 'the hero onto a man') { S.t = mk(c.state.pos.clone().add(V(0, 0, 3))); S.g.placeHero(S.t.pos.clone()); }
      else { const base = c.state.pos.clone().add(V(-3, 0, 0)); S.t = mk(base); S.g.placeNpc(S.t, S.t.pos); const q = S.g.free(S.t.pos.clone(), 3, 0.4); S.t2 = mk(S.g.sceneOf(q)); }
      return 'mission:' + S.t.id;
    }, what);
    if (id === 'none') continue;
    await page_wait(P, () => window.S.t.loaded); await frames(8);
    res[what] = await E(() => window.S.pr.now().faults.filter((f) => !/ground|camera/.test(f.type)));
    await E(() => { const S = window.S; for (const n of [...S.g.npcs.values()]) if (String(n.id).startsWith('solid_')) S.g.despawnNpc(n.id); });
  }
  report.parts.place = res;
  for (const [what, f] of Object.entries(res)) check(`place: a man put ${what} ends on a free spot`, f.length === 0, f);
  await P.ctx.close();
}

// ---------------------------------------------------------------- labels: no name on another, none over a fallen man
// the woman who sweeps before her door: he walks up to her and stays there, before her and at her side.  Her broom keeps out of his legs
async function partBroom() {
  const P = await openPage('broom', DESK, '?q=low'); const { E, roam, frames, shot, run } = P;
  step('broom'); await roam(); await frames(10);
  const ok = await page_wait(P, () => window.S.c.npcs().some((n) => !n.away && n.work && n.work.act === 'sweep' && n.work.props.R));
  check('broom: a woman sweeps before her door', ok, null, true); if (!ok) { await P.ctx.close(); return; }
  await E(() => { const S = window.S, n = S.k = S.c.npcs().find((n) => !n.away && n.work && n.work.act === 'sweep' && n.work.props.R); n.tl.timer = 1e9; S.at = () => n.obj.getWorldPosition(S.V());
    S.broom = () => { const m = n.work.props.R, a = m.geometry.attributes.position, p = S.V(), h = S.c.state.pos; let d = 9, low = 9; m.updateWorldMatrix(true, false); for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); if (p.y < h.y + 1.7) d = Math.min(d, Math.hypot(p.x - h.x, p.z - h.z)); low = Math.min(low, p.y); } return [d, low - S.at().y]; }; });
  const out = {};
  for (const [who, f, r] of [['before her', 0.75, 0], ['to her right', 0.7, -0.45], ['to her left', 0.7, 0.45], ['a step before her', 1.1, 0.1]]) {
    await E(([f, r]) => { const S = window.S, p = S.at(), y = S.k.obj.rotation.y, s = Math.sin(y), c = Math.cos(y); S.hero(p.clone().add(S.V(s * (f + 2.2), 0, c * (f + 2.2)))); S.to = p.clone().add(S.V(s * f + c * r, 0, c * f - s * r)); }, [f, r]); await run(1);
    await E(() => { const S = window.S; S.hero(S.to, Math.atan2(S.at().x - S.to.x, S.at().z - S.to.z)); }); await run(0.6); let deep = 0, secs = 0, low = 9;
    await run(3, async () => { const [d, l] = await E(() => window.S.broom()); deep = Math.max(deep, 0.17 - d); if (d < 0.17) secs++; low = Math.min(low, l); }); out[who] = { cm: Math.round(deep * 100), times: secs, low: Math.round(low * 100) };
    if (f === 0.75) { await E(() => { const S = window.S; S.c.state.camYaw = Math.atan2(S.at().x - S.c.state.pos.x, S.at().z - S.c.state.pos.z) + 1.4; }); await shot('broom', 'the hero stands before the woman who sweeps'); }
  }
  report.parts.broom = out; console.log('  broom', JSON.stringify(out));
  check('broom: while he stands in its reach it is not in his legs, and it is not in the ground', Object.values(out).every((o) => o.cm <= 2 && o.low > -8), out);
  // he goes away: she sweeps on
  await E(() => { const S = window.S, y = S.k.obj.rotation.y; S.hero(S.at().add(S.V(Math.sin(y) * 5, 0, Math.cos(y) * 5))); }); const y0 = []; await run(3); for (let i = 0; i < 30 && !await E(() => !!window.S.k.work.props.R); i++) await run(1); await run(2, async () => y0.push(await E(() => window.S.k.work.props.R.getWorldQuaternion(new window.S.g.camera.quaternion.constructor()).toArray())));
  check('broom: when he has gone she sweeps on', y0.length > 3 && y0.some((q) => Math.abs(q[0] - y0[0][0]) + Math.abs(q[1] - y0[0][1]) > 0.02), y0.length); await P.ctx.close();
}
async function partLabels() {
  const P = await openPage('labels');
  const { E, roam, frames, shot } = P;
  step('labels'); await roam(); await frames(10);
  // three people 0.7 m apart seen from 9 m: their names would lie on each other
  await E(() => { const S = window.S, { c, V } = S; const hp = c.state.pos; const f = V(Math.sin(c.state.yaw), 0, Math.cos(c.state.yaw)), side = V(f.z, 0, -f.x);
    S.three = [0, 1, 2].map((i) => S.spawn(['npc_o_bahu', 'npc_o_shona', 'npc_s_ashvapala'][i], 'world', hp.clone().addScaledVector(f, 9 + i * 0.7).addScaledVector(side, (i - 1) * 0.25), null)); });
  await page_wait(P, () => window.S.three.every((n) => n.loaded)); await frames(8);
  const read = () => E(() => [...document.querySelectorAll('#labels .label')].filter((e) => e.style.display !== 'none' && e.offsetWidth).map((e) => { const r = e.getBoundingClientRect(); return { text: e.textContent, l: r.left, r: r.right, t: r.top, b: r.bottom }; }));
  await shot('labels', 'three people close together: their names');
  // (a name stays out of the goal's column at the top, and that is longer while a hint of the opening stands in it, some ten seconds: ui/labelzone.js.  160
  // frames in which nothing is drawn are over in two: the list was empty.  So he waits for the hint to go, and says what stood there when no name comes)
  const why = () => E(() => { const S = window.S, g = S.g, V = S.V, c = document.querySelector('#game-ui .g-top'); return { top: c ? [...c.children].filter((e) => e.offsetHeight).map((e) => [Math.round(e.getBoundingClientRect().bottom), e.textContent.trim().slice(0, 40)]) : null, scene: !!g.cine, names: S.three.map((n) => { const e = g.tags.get(n.id), p = g.headOf(n).add(V(0, 0.35, 0)).project(g.camera); return [e && e.style.display, Math.round((p.x * 0.5 + 0.5) * innerWidth), Math.round((-p.y * 0.5 + 0.5) * innerHeight), n.sight]; }) }; });
  let tags = await read(); const w0 = tags.length < 2 ? await why() : null, end = Date.now() + 60000; while (tags.length < 2 && Date.now() < end) { await sleep(500); await E(() => window.__preview.draw(1)); await frames(2); tags = await read(); }
  if (w0) console.log('  labels: at first', JSON.stringify(w0), 'then', JSON.stringify(await why()));
  let over = 0; for (let i = 0; i < tags.length; i++) for (let j = i + 1; j < tags.length; j++) { const a = tags[i], b = tags[j]; if (a.l < b.r - 2 && b.l < a.r - 2 && a.t < b.b - 2 && b.t < a.b - 2) over++; }
  report.parts.labels = { tags, over };
  check('labels: no name lies on another', over === 0 && tags.length >= 2, tags.map((t) => [t.text, Math.round(t.l), Math.round(t.t)]));
  await E(() => { const S = window.S; S.three[0].down = true; S.three[0].obj.rotation.z = Math.PI / 2; }); await frames(6);
  const after = await read(); const gone = await E(() => window.S.g.hud.name(window.S.three[0].npcId));
  check('labels: a fallen man has no name over him', !after.some((t) => t.text === gone), [gone, after.map((t) => t.text)]);
  await P.ctx.close();
}

// ---------------------------------------------------------------- missions: a sample of every chapter, by the autopilot
// (SOLID_TRACE=all: before every overlap of any two bodies, and everybody within 30 m of the hero)
// SOLID_TRACE=1: before every overlap with a car or a horse deeper than 8 cm the last steps are printed: where the hero's car and everybody within 7 m of it stood before and
// after solid.js put them apart, who moved them, whether they could be moved, and in a race where the rivals were
function traced(all) {
  const W = window.__preview, G = W.game._game, S = G.solid, pr = W.solidProbe(), m = W.hero._h.mount, ring = [], out = window.__trace = [], O = () => G.root.position, r = (v) => Math.round(v * 100) / 100; let hot = 0;
  const say = (x) => { if (hot > 0) out.push(x); else { ring.push(x); if (ring.length > 26) ring.shift(); } }, car = () => m.chariot, at = (p) => [r(p.x + O().x), r(p.z + O().z)], close = (p, d) => all ? Math.hypot(p.x + O().x - G.c.state.pos.x, p.z + O().z - G.c.state.pos.z) < 30 : !!car() && Math.hypot(p.x + O().x - car().pos.x, p.z + O().z - car().pos.z) < d;
  const who = () => [...G.npcs.values()].filter((n) => !n.gone && n.obj && close(n.pos, 7)).map((n) => [n.npcId || n.localId, ...at(n.pos), r(n.pos.y), n.task, n.tac && n.tac.state, n.sitting ? 'sits' : '', n.heldDown ? 'held' : '', n.down ? 'down' : '', n.obj.visible ? '' : 'hidden', n.contact ? 'touch' : ''].filter((x) => x !== '' && x !== undefined && x !== null).join(' ')).join(' | ');
  const note = pr.note.bind(pr); pr.note = (type, a, b, cm, p, x) => { if ((all ? /^(person|fallen|mount)\/(person|fallen|mount)/ : /mount/).test(type) && cm > 8) { if (hot <= 0) out.push('----', ...ring.splice(0)); hot = 1; out.push(`OVERLAP ${type} ${(x.names || []).join(' / ')} ${Math.round(cm)} cm`); } return note(type, a, b, cm, p, x); };
  const step = S.step.bind(S); S.step = (dt) => { const b = who(), c = car(); step(dt); hot -= dt; const F = G.autopilot && G.autopilot.feet, R = G.sys.race;
    say(`dt ${r(dt)}${G.cine ? ', a scene' : ''} | ${G.runner.ctx && G.runner.ctx.stageId}: ${G.autopilot && G.autopilot.why}, put ${F && F.puts} | car ${c ? [r(c.pos.x), r(c.pos.z), r(c.pos.y), 'yaw ' + r(c.yaw), r(c.speed || 0) + ' m/s', m.driving ? 'driven' : 'stands'].join(' ') : 'none'} | before ${b} | after ${who()}`);
    if (R && R.lanes) say('   race: ' + R.rivals.map((v) => { const q = R.lanes.cars.get(v); return q ? `${v.id} ${at(q)} yaw ${r(q.yaw)} m ${r(v.m || 0)} held ${r(v.held || 0)} back ${r(v.back || 0)} through ${r(v.thru || 0)}` : v.id; }).join(' | ')); };
  for (const k of ['ease', 'beside']) { const f = S[k].bind(S); S[k] = (B, ...x) => { const v = f(B, ...x); if (B.kind === 'mission') say(`   ${k} ${B.name}: ${v ? 'moved' : 'NO ROOM'}`); return v; }; }
  const mv = G.sys.moveThing.bind(G.sys); G.sys.moveThing = (x, to, ...q) => { if (x && x.pos && !(G.sys.race && x.raceCar) && close(to, 5)) say(`   moveThing ${x.npcId || x.localId} ${at(x.pos)} to ${at(to)}, by ${(new Error().stack || '').split('\n').slice(2, 5).map((l) => l.trim().replace(/^at /, '').replace(/ \(.*/, '')).join(' < ')}`); return mv(x, to, ...q); };
}
async function partMissions() {
  const MDIR = path.join(HERE, 'site', 'assets', 'game', 'missions');
  const all = fs.readdirSync(MDIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
  knownParts('SOLID_MISSIONS', ['all', ...all]);
  let ids = process.env.SOLID_MISSIONS === 'all' ? all.slice() : process.env.SOLID_MISSIONS ? process.env.SOLID_MISSIONS.split(',') : SAMPLE.map((s) => all.find((a) => a === s) || all.find((a) => a.startsWith(s + '_'))).filter(Boolean);
  if (process.env.SOLID_SHARD) { const [i, n] = process.env.SOLID_SHARD.split('/').map(Number); ids = ids.filter((_, k) => k % n === i - 1); }
  const LIMIT = Number(process.env.SOLID_MISSION_S || 140) * SLOW;          // (420 s on GitHub's slow machines, as in test_all_missions.mjs)
  const out = report.parts.missions = {};
  for (const id of ids) {
    step('mission ' + id);
    const P = await openPage('m_' + id, DESK, `?q=low&mission=${id}&autopilot=1&apchoice=0`);
    const { E, shot } = P;
    try {
      await E(() => { const P = window.__preview; P.game.autopilot({ simPerFrame: 1.0, pictures: false }); const pr = P.solidProbe(); pr.reset(); pr.start(); });
      if (process.env.SOLID_TRACE) await E(traced, process.env.SOLID_TRACE === 'all');
      const end = Date.now() + LIMIT * 1000; let st;
      for (;;) { await sleep(1500); st = await E(() => { const s = window.__preview.game.autopilot().status(); return { status: s.status, stage: s.stage, sim: s.simSeconds, why: s.why, done: s.done, act: s.objectives.map((o) => o.id + ':' + o.state).join(' ') }; }); // (SOLID_DEBUG=<stage>: once in that stage, where the mission's carts and the hero's own chariot stand)
        if (process.env.SOLID_DEBUG === st.stage && !out._dbg) { out._dbg = 1; console.log('  debug', JSON.stringify(await E(() => { const P = window.__preview, g = P.game._game, h = P.hero._h, m = h && h.mount; const r = (v) => v && [Math.round(v.x * 10) / 10, Math.round(v.z * 10) / 10];
          return { vehicle: g.sys.vehicle, hero: r(g.heroF0()), props: [...g.props.values()].filter((p) => p.look).map((p) => ({ model: p.model, localId: p.localId, vis: p.obj.visible, driven: !!p.driven, pos: r(p.pos), look: r(p.look.position), escort: p.escort || null })),
            chariot: m && m.chariot ? { pos: r(g.toF0 ? g.toF0(m.chariot.pos) : m.chariot.pos), scene: r(m.chariot.pos), root: r(g.root.position), driving: m.driving, vehicleId: m.chariot.vehicleId || null, vis: m.chariot.C && m.chariot.C.g.visible } : null }; }))); }
        if (['passed', 'failed', 'softlock'].includes(st.status) || Date.now() > end) break; }
      const r = await E(() => window.__preview.solidProbe().stop().report(5));
      if (process.env.SOLID_TRACE) for (const l of (await E(() => window.__trace)).slice(0, 400)) console.log('    ' + l);
      const old = seenOnes(r).filter((e) => knownTouch('solid', `${id}/${e.stage}`, e)), seenHere = (r) => seenOnes(r).filter((e) => !old.includes(e)); for (const e of old) console.log(`KNOWN POINT, NOT REPAIRED: ${id}/${e.stage}: ${e.names.join(' / ')} ${e.cm} cm ${e.s} s`);
      out[id] = { status: st.status, stage: st.stage, why: st.status === 'passed' ? undefined : st.why, sim_s: st.sim, total: r.total, bodies: seenHere(r).length, measured: faultsOf(r).filter(onlyMeasured).length, by: Object.fromEntries(Object.entries(r.by).map(([k, v]) => [k, { count: v.count, seconds: v.seconds, worstCm: v.worstCm, worst: v.worst }])), exempt: r.exempt, events: (r.events || []).filter((e) => !/ground|camera/.test(e.type)).slice(0, 40) };
      const hw = await E(() => { const y = window.__preview.game._game.sys.headway; return y ? { ...y.counts, who: y.log.map((l) => `${l.who}${l.last ? '!' : ''}[${l.stage} ${l.task} ${l.dist}m: ${l.held}, blocked ${l.blocked}${l.tile ? '' : ', off the tiles'}${l.way ? ', way ' + l.way : ''}${l.rules ? '; step refused by: ' + l.rules : ''}]`).join(' ') } : null; });
      out[id].headway = hw;
      console.log(`  ${id}: ${st.status} at ${st.stage}, ${st.sim} game s: ${JSON.stringify(brief(r).by)}` + (hw && hw.held ? ` | let through ${hw.unseen} unseen, ${hw.last} at last (${hw.who})` : ''));
      if (st.status !== 'passed') console.log('    stopped:', st.why, '| active', st.act, '|', JSON.stringify(await E(() => { const g = window.__preview.game._game; const r = (v) => v && [Math.round(v.x * 10) / 10, Math.round(v.y * 10) / 10, Math.round(v.z * 10) / 10]; return { hero: r(g.heroF0()), people: [...g.npcs.values()].filter((n) => n.escort || n.lead || n.task === 'follow_player').map((n) => ({ id: n.localId, pos: r(n.pos), escort: n.escort || null, task: n.task || null, blocked: Math.round((n.blocked || 0) * 10) / 10, way: n.way ? { path: n.way.path ? n.way.path.length : 0, none: !!n.way.none, straight: !!n.way.straight } : null, down: !!n.down, act: (n.act && n.act.id) || (n.acting && n.acting.act) || null, contact: n.contact ? (typeof n.contact === 'object' ? Object.keys(n.contact).join(',') : String(n.contact)) : null, loaded: !!n.loaded })), solid: g.solid ? g.solid.counts : null, ways: g.sys.ways ? g.sys.ways.state() : null, headway: g.sys.headway ? { ...g.sys.headway.counts, log: g.sys.headway.log.slice(-6) } : null }; })));
      if (seenHere(r).length && process.env.SOLID_SHOTS) { await E(() => { const a = window.__preview.game.autopilot(); a.pause(true); a.render(3); }); await shot('m_' + id, 'the end of the run'); }
    } catch (e) { out[id] = { ...out[id], error: String(e).slice(0, 200) }; report.errors.push(`${id}: ${String(e).slice(0, 200)}`); }
    await P.ctx.close();
  }
  delete out._dbg;
  const ends = notPlayedOut(out); for (const l of ends) console.log('NOT PLAYED TO ITS END: ' + l);
  check(`missions: each of the ${ids.length} was played to its end`, !ends.length, ends);
  const sum = Object.values(out).reduce((n, m) => n + (m.bodies || 0), 0);
  report.parts.missions_total = sum;
  const few = Object.entries(out).filter(([, m]) => m.measured); if (few.length) console.log('  seen by the measuring only: ' + few.map(([k, m]) => `${k} ${m.events.filter(onlyMeasured).map((e) => `${e.names.join(' / ')} ${e.cm} cm ${e.s} s`).join(', ')}`).join('; '));
  check('the limit still finds what is seen', [[21, 15], [96, 0.3], [12, 0.5], [30, 0.1], [6, 1.2]].every(([cm, s]) => !onlyMeasured({ cm, s })) && onlyMeasured({ cm: 8, s: 0.6 }), 'counter-proof');
  check(`missions: ${ids.length} missions through the autopilot, no body in a body, a wall, a tree or a prop`, sum === 0, Object.fromEntries(Object.entries(out).filter(([, m]) => m.bodies).map(([k, m]) => [k, m.events.filter((e) => !onlyMeasured(e) && !knownTouch('solid', `${k}/${e.stage}`, e)).map((e) => [e.type, e.names, e.cm, e.s, e.stage])])));
}

// ---------------------------------------------------------------- cost: the step's cost a frame on the phone tier
async function partCost() {
  const P = await openPage('cost', PHONE, '?q=low', true);
  const { E, roam, frames, run } = P;
  step('cost'); await roam(); await frames(20);
  await E(() => window.__preview.solid.reset()); await run(6);
  const crowd = await E(() => ({ ms: window.__preview.solid.msPerStep(), bodies: window.__preview.solid.bodies(), js: window.__preview.quality().js, tier: window.__preview.quality().tier }));
  // a brawl: six foes on him
  await E(() => { const S = window.S, { c, V } = S; S.foes = []; for (let i = 0; i < 6; i++) S.foes.push(S.spawn(null, 'bandit', c.state.pos.clone().add(V(Math.cos(i) * 3, 0, Math.sin(i) * 3)), 'fight_player')); });
  await page_wait(P, () => window.S.foes.every((n) => n.loaded));
  await E(() => window.__preview.solid.reset()); await run(6, () => E(() => { window.S.g.sys.heroHp = 100; }));
  const brawl = await E(() => ({ ms: window.__preview.solid.msPerStep(), bodies: window.__preview.solid.bodies(), js: window.__preview.quality().js }));
  report.parts.cost = { crowd, brawl, note: 'ms of the separation step a frame, beside the page\'s whole script time a frame (js), on this machine\'s software renderer' };
  console.log('  cost', JSON.stringify(report.parts.cost));
  // the phone's frame is 33 ms (30 a second); the step may take a twentieth of what the page's script takes, 0.5 ms at most here
  check('cost: the step takes under 0.5 ms a frame in the town and in a brawl (phone tier)', [crowd, brawl].every((c) => c.ms < 0.5 * SLOW || c.ms < 0.06 * c.js), [crowd, brawl]);          // (or a twentieth-odd of the page's own script time, on a machine that is busy with other tests)
  await P.ctx.close();
}

try {
  // the rules in node, on a small world (test_solid_rules.mjs)
  if (PARTS.includes('rules')) { step('rules'); const r = spawnSync(process.execPath, [path.join(HERE, 'test_solid_rules.mjs')], { cwd: HERE, encoding: 'utf8' }); const bad = (r.stdout || '').split('\n').filter((l) => l.startsWith('FAIL')); report.parts.rules = (r.stdout || '').trim().split('\n').pop(); check('rules: the detector and the separation on a small world (node)', r.status === 0, bad.length ? bad : report.parts.rules, true); }
  if (PARTS.includes('detector')) await partDetector();
  if (PARTS.includes('grooms')) await partGrooms();
  if (PARTS.includes('town')) await partTown();
  if (PARTS.includes('follow')) await partFollow();
  if (PARTS.includes('beasts')) await partBeasts();
  if (PARTS.includes('brawl')) await partBrawl();
  if (PARTS.includes('mount')) await partMount();
  if (PARTS.includes('hero') && FIX) await partHero();
  if (PARTS.includes('place') && FIX) await partPlace();
  if (PARTS.includes('broom') && FIX) await partBroom();
  if (PARTS.includes('labels') && FIX) await partLabels();
  if (PARTS.includes('missions')) await partMissions();
  if (PARTS.includes('cost') && FIX) await partCost();
} catch (e) { report.errors.push('test: ' + String(e && e.stack || e).slice(0, 600)); failed = true; console.error(e); }
check('no page errors', report.errors.length === 0, report.errors.slice(0, 5), true);
report.seconds = Math.round((Date.now() - t0) / 1000); report.passes = passes; report.failed = failed;
// one file per run and part list; the before / after table is made from all of them (out/solid/table.md)
const file = path.join(OUT, `${TAG}_${PARTS.join('-').slice(0, 60)}${process.env.SOLID_LANE ? '_lane' + process.env.SOLID_LANE : ''}${process.env.SOLID_SHARD ? '_' + process.env.SOLID_SHARD.replace('/', 'of') : ''}.json`);
fs.writeFileSync(file, JSON.stringify(report, null, 1));
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(`${failed ? 'FAILED' : 'OK'}: ${passes} checks passed, ${report.checks.filter((c) => !c.ok && c.counted).length} failed, ${report.seconds} s -> ${path.relative(HERE, file)}`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
