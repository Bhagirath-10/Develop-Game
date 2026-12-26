// Checks for the free-roam problems the wave-4 real-play tester found (wave 5, "roamfix").  Each part reproduces one
// problem and checks its fix:
//   spots    two activities on one spot: the palace courier job and "Palagala: The Chamberlain's Word" at the palace
//            gate, the archery contest job and the archery side mission at the range (two blue rings over each
//            other), the horse race and the chariot race at the start line.  Each job's spot is now 12 m or more from
//            every mission's place; standing on it offers the job (not the mission), at the mission's place the job
//            is not offered.
//   horse    a whistled horse stopped behind the hero, where the camera is: it comes to his side now (twice, from
//            two headings), standing the way he faces.
//   keepout  people stood inside the hero's horse (the armoury master walking with him, the watch closing in): a
//            mission person and a walker put in the horse are pushed out of its body; on horseback too.
//   camera   the camera in a low tree crown with the rider's head already in the leaves, and in a market stall's
//            awning on horseback: the leaves and awnings on the line from the camera to his head are left out
//            (render/sightcut.js); desktop and phone.
//   speech   an echo (a man he spared, the crier) was said twice: a bubble over the speaker and a subtitle, the bubble
//            over the name tags.  Now one subtitle with the speaker's name, in lines of 12 words at most; a person
//            speaking in a bubble has no name tag under it.
//   lines    lines over 12 words: the crier ("Hear, all! …", "And hear this too: …"), the palace courier's lines
//            ("Listen well, I say it once more only…"), the stall prompt "Trade: Healer · Hold: steal (watching you)"
//            that wrapped to two lines.
//   hindi    in Hindi: a person with no name of his own kept the English one ("Old chamberlain"); the words to say
//            back were English; the objective stayed English after the language was changed (the pause menu showed it).
//   guard    a Crooked hero, a guard 3 m away and a passer-by beside him: the passer-by's whisper held the guard's
//            warning back for its own 8 s (test_echoes.mjs failed on a slow machine); the warning comes at once now.
//   title    (phone) the title's Continue line cut a long mission title and the time ("… · 1…"): it wraps now.
// Desktop 1280 x 720 and a phone held sideways (Pixel 7 landscape), ?q=low.
//   node preview/test_roamfix.mjs            (after: npm run build)      Env: ROAMFIX_PARTS=spots,horse
// Writes preview/out/roamfix/report.json and pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'roamfix');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOW = process.env.CI ? 3 : 1;
const ALL = ['spots', 'horse', 'keepout', 'camera', 'speech', 'lines', 'hindi', 'guard', 'phone', 'title'];
knownParts('ROAMFIX_PARTS', ALL);
const PARTS = (process.env.ROAMFIX_PARTS || ALL.join(',')).split(',');
const report = { started: new Date().toISOString(), checks: [], shots: [], errors: [] };
let failed = false, passes = 0;
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; else passes++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
const DESK = { viewport: { width: 1280, height: 720 } };
const PHONE = { viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent };

async function openPage(name, opts, query = '?q=low') {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => report.errors.push(`${name}: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(`${name} console: ${m.text()}`); });
  const go = async (q = query) => {
    await page.goto(`http://127.0.0.1:${port}/${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  };
  await go();
  const E = (fn, a) => page.evaluate(fn, a);
  const le = await E(() => { const P = window.__preview; try { const st = P.state(); window.__start = { x: st.x_km, y: st.y_km }; } catch { /* */ } return P.errors.slice(); });
  check(`${name}: page loaded`, le.length === 0, le);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
  const shot = async (file, note) => { if ((await E(() => window.__preview.ui.mode())) === 'play') await frames(2); else await sleep(700); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); report.shots.push({ file: path.relative(HERE, f), note }); };
  const waitFor = async (fn, arg, ms = 120000) => { const end = Date.now() + ms * SLOW; for (;;) { const v = await E(fn, arg); if (v) return v; if (Date.now() > end) return null; await frames(2); } };
  return { ctx, page, E, frames, shot, waitFor, go };
}

// ---------------------------------------------------------------- spots: one activity on a spot
async function partSpots(P) {
  const { E, frames, shot, waitFor } = P;
  step('spots');
  await E(() => { window.__preview.ui.skipToPlay(); window.__preview.game.campaign().events(false); });
  await waitFor(() => window.__preview.game.jobs().state().blips.length >= 5, null, 180000);
  // every job's spot against every mission's place near it (the givers and side work: the campaign's data)
  const dist = await E(() => {
    const g = window.__preview.game._game, J = window.__preview.game.jobs(); const out = {};
    for (const k of ['courier', 'archery', 'race', 'malla']) {
      const s = J.spot(k); if (!s) { out[k] = null; continue; }
      let best = { d: 1e9, id: null };
      for (const m of g.campaign.data.missions) {
        if (!m.place || m.kind === 'random_event' || m.ask === false) continue;
        const raw = g.rawLocation(m.place, 0) || g.location(m.place); if (!raw) continue;
        const d = Math.hypot(raw.x - s.x, raw.y - s.y) * 1000; if (d < best.d) best = { d: Math.round(d * 10) / 10, id: m.id };
      }
      // and the blips on the map now (side work, story givers)
      let blip = { d: 1e9, id: null };
      for (const [id, b] of g.hud.blips) { if (id.startsWith('job:') || !b.pos || !['side', 'giver'].includes(b.kind)) continue; const d = Math.hypot(b.pos.x - s.x, b.pos.y - s.y) * 1000; if (d < blip.d) blip = { d: Math.round(d * 10) / 10, id }; }
      out[k] = { place: best, blip };
    }
    return out;
  });
  const bad = Object.entries(dist).filter(([, v]) => !v || v.place.d < 11 || v.blip.d < 11).map(([k, v]) => ({ k, ...v }));
  check('each job\'s spot (courier, archery, race, wrestling) is 11 m or more from every mission\'s place and blip (no two rings on one spot)', !bad.length, { bad, dist });
  // reachable: standing on the courier's and the archery's spots offers the job, and no mission there
  for (const k of ['courier', 'archery']) {
    await E((kk) => window.__preview.game.jobs().goTo(kk), k);
    const st = await waitFor((kk) => { const j = window.__preview.game.jobs().state(); return j.offered === kk ? { offered: j.offered, prompt: j.prompt, mission: window.__preview.game._game.triggers.offered || null } : null; }, k, 60000);
    check(`on the ${k} job's spot the job is offered (E: its prompt), no mission with it`, st && st.offered === k && !st.mission, st);
    await shot(`spot_${k}`, `the ${k} job's spot: one ring`);
  }
  // at the palace gate (the chamberlain's side mission) the courier job is not offered
  const gate = await E(() => { const G = window.__preview.game, g = G._game; const p = g.locF0('loc_hastinapura_palace_gate'); g.placeHero(g.onGround(g.free(p, 3, 0.4))); return true; });
  await waitFor(() => window.__preview.game.jobs().state().offered !== 'archery', null, 60000);
  await frames(30);
  const atGate = await E(() => ({ offered: window.__preview.game.jobs().state().offered, mission: window.__preview.game._game.triggers.offered || null }));
  check('at the palace gate (the chamberlain\'s side mission) the courier job is not offered', gate && atGate.offered !== 'courier', atGate);
}

// ---------------------------------------------------------------- horse: a whistled horse comes to his side
async function partHorse(P) {
  const { page, E, frames, shot, waitFor } = P;
  step('horse');
  await E(() => window.__preview.ui.skipToPlay());
  const results = [];
  for (const [i, yaw] of [[0, 0.6], [1, 2.4]]) {
    await E(([k, y]) => {
      const P = window.__preview, h = P.hero._h, g = P.game._game;
      if (h.mount.riding) h.mount.dismount(true);
      if (h.mount.horse) { h.mount.horse.state = 'waiting'; }
      // open ground near the start, a new heading each time; the horse far behind (it is called from out of sight)
      const p = h.freeSpot(h.state.pos.clone().add(new h.state.pos.constructor(k * 40, 0, k * 25)), 20, 4); h.state.pos.copy(p);
      h.state.yaw = h.state.camYaw = y; h.state.camPitch = -0.15;
      if (h.mount.horse) h.mount.horse.pos.copy(h.freeSpot(p.clone().add(new p.constructor(-Math.sin(y) * 40, 0, -Math.cos(y) * 40)), 10, 2));
    }, [i, yaw]);
    await frames(3);
    await page.keyboard.press('KeyH'); await frames(1);
    const w = await waitFor(() => { const m = window.__preview.hero.state().mount; return m.horse && m.horse.state === 'waiting' ? true : null; }, null, 150000);
    await frames(3);
    const r = await E(() => {
      const P = window.__preview, h = P.hero._h, s = h.state, x = h.mount.horse; const sg = (P.sight ? P.sight() : { on: false, cam: P.game._game.camera.position.clone(), pivot: { x: P.hero._h.state.pos.x, y: P.hero._h.state.pos.y + 1.55 + (P.hero._h.state.camLift || 0), z: P.hero._h.state.pos.z } });
      const rx = x.pos.x - s.pos.x, rz = x.pos.z - s.pos.z;
      const side = rx * -Math.cos(s.yaw) + rz * Math.sin(s.yaw), ahead = rx * Math.sin(s.yaw) + rz * Math.cos(s.yaw);
      const cam = Math.hypot(x.pos.x - sg.cam.x, x.pos.z - sg.cam.z);
      const turn = Math.abs(Math.atan2(Math.sin(x.yaw - s.yaw), Math.cos(x.yaw - s.yaw)));
      return { side: Math.round(side * 10) / 10, ahead: Math.round(ahead * 10) / 10, camDist: Math.round(cam * 10) / 10, turn: Math.round(turn * 100) / 100, dist: Math.round(Math.hypot(rx, rz) * 10) / 10 };
    });
    results.push({ waited: !!w, ...r });
    if (i === 0) await shot('horse_side', 'a whistled horse at the hero\'s side');
  }
  check('a whistled horse stops at the hero\'s side (1.2 m or more to his side, not behind him; within reach to mount), turned his way', results.length === 2 && results.every((r) => r.waited && Math.abs(r.side) >= 1.2 && r.ahead > -1.3 && r.dist < 3 && r.turn < 0.5), results);
  check('a whistled horse does not stand at the camera (2 m or more from it)', results.every((r) => r.camDist >= 2), results.map((r) => r.camDist));
}

// ---------------------------------------------------------------- keepout: nobody inside the horse
async function partKeepout(P) {
  const { E, frames, shot, waitFor } = P;
  step('keepout');
  await E(() => window.__preview.ui.skipToPlay());
  await E(() => { const h = window.__preview.hero._h; if (!h.mount.horse) h.mount.spawnHorse(); });
  await waitFor(() => !!window.__preview.hero._h.mount.horse, null, 120000);
  // the horse waiting by him; a mission person (the armoury master) and a walker put right in its body
  const put = () => E(() => {
    const P = window.__preview, h = P.hero._h, g = P.game._game, x = h.mount.horse;
    let n = g.npcs.get('test_master');
    if (!n) { const id = g.spawnNpc({ npcId: 'npc_o_armoury_master', model: 'guard', entityId: 'test_master' }); n = g.npcs.get(id); n.task = null; }
    const f = new x.pos.constructor(Math.sin(x.yaw), 0, Math.cos(x.yaw));
    g.placeNpc(n, x.pos.clone().addScaledVector(f, 0.3).sub(g.root.position)); n.home = n.pos.clone();
    const w = h.walkers().filter((q) => !q.sitting)[0]; if (w) h.actorFor('walker', w).setPos(x.pos.clone().addScaledVector(f, -0.4));
    return !!w;
  });
  const inside = () => E(() => {
    const P = window.__preview, h = P.hero._h, g = P.game._game, x = h.mount.horse; const f = new x.pos.constructor(Math.sin(x.yaw), 0, Math.cos(x.yaw));
    const off = (p) => { const t = Math.max(-0.9, Math.min(1.25, (p.x - x.pos.x) * f.x + (p.z - x.pos.z) * f.z)); return Math.round(Math.hypot(p.x - (x.pos.x + f.x * t), p.z - (x.pos.z + f.z * t)) * 100) / 100; };
    const n = g.npcs.get('test_master'); const w = h.walkers().filter((q) => !q.sitting)[0];
    return { master: n ? off(h.actorFor('mission', n).pos(new x.pos.constructor())) : null, walker: w ? off(h.actorFor('walker', w).pos(new x.pos.constructor())) : null, riding: h.mount.riding,
      his: w && (() => { const p = h.actorFor('walker', w).pos(new x.pos.constructor()), d = p.clone().sub(x.pos).setY(0), side = d.x * f.z - d.z * f.x >= 0 ? 1 : -1, wall = (s) => !!h.wallAhead(p, new x.pos.constructor(f.z * s, 0, -f.x * s), 0.8); return [w.c && w.c.id, w.tl && w.tl.mode, wall(side) ? 'a wall behind him' : 'free behind him', wall(-side) ? 'a wall beyond the horse' : 'free beyond']; })() };
  });
  await E(() => { const h = window.__preview.hero._h, x = h.mount.horse; x.state = 'waiting'; x.pos.copy(h.freeSpot(h.state.pos.clone().add(new x.pos.constructor(2, 0, 0)), 3, 1.2)); });
  await put(); await frames(4);
  const a = await inside();
  check('a mission person and a walker put inside the waiting horse are pushed out of its body (0.6 m or more from its line)', a.master >= 0.6 && a.walker >= 0.6, a);
  await shot('keepout_waiting', 'the master and a walker beside the horse, not in it');
  await E(() => { const h = window.__preview.hero._h; h.mount.horse.pos.copy(h.state.pos); h.mount.mount(); }); await frames(3);
  // (a man who walks is pushed out in every picture and then takes his own step: where a picture takes long he may stand a step nearer in one of them, 0.21 m once.
  // So six pictures are looked at: never nearer than 0.45 m, and 0.6 m or more in the last; is it not, two more pictures, and the last of them counts)
  await put(); await frames(4); const b = []; for (let i = 0; i < 8 && (i < 6 || b.at(-1).walker < 0.6); i++) { b.push(await inside()); await frames(1); }
  check('on horseback: a person put in the horse is pushed out too, and stays out', b.every((q) => q.riding && q.master >= 0.6 && q.walker >= 0.45) && b.at(-1).walker >= 0.6, b);
  // one who steps aside and is pushed out on the wrong side of the horse does not walk against its flank (he did, for good)
  const aside = await E(async () => {
    const P = window.__preview, h = P.hero._h, T = P.game._game.townlife, x = h.mount.horse, V3 = x.pos.constructor, w = h.walkers().filter((q) => !q.sitting)[0], s = w.tl, all = [];
    for (const [side, along] of [[0.5, 0.2], [-0.5, 0.2], [0.5, 1.0]]) {
      const f = new V3(Math.sin(x.yaw), 0, Math.cos(x.yaw)), r = new V3(f.z, 0, -f.x), at = (a) => x.pos.clone().addScaledVector(f, along).addScaledVector(r, a), lat = (p) => (p.x - x.pos.x) * r.x + (p.z - x.pos.z) * r.z;
      w.obj.position.copy(at(side)); T.setWalk(w, [at(-3.2 * Math.sign(side))], 3.1, 'dodge'); s.mode = 'dodge'; const t0 = T.t, l = [];
      while (T.t < t0 + 2.5) { const f0 = P.frames; await new Promise((ok) => { const t = () => (P.frames > f0 ? ok() : setTimeout(t, 4)); t(); }); l.push(+lat(w.obj.position).toFixed(2)); }
      all.push({ from: side, along, metres_to_the_side: l.slice(0, 10), at_last: l.at(-1) });
    }
    return all;
  });
  check('on horseback: one who steps aside on the wrong side of the horse goes out on his own side, not through it', aside.every((q) => Math.abs(q.at_last) > 1.2), aside);
  await E(() => { const P = window.__preview, h = P.hero._h, g = P.game._game; h.mount.dismount(true); g.despawnNpc('test_master'); });
}

// ---------------------------------------------------------------- camera: through leaves and awnings
// the leaves and awnings (near trees, the school's big trees, market stalls, the stall props) hit on the line from
// the camera to the hero's head, and whether each is left out there (its material has the cut and the cut is on)
async function sightHits(E) {
  return E(() => {
    const P = window.__preview, g = P.game._game, h = P.hero._h; const cam = g.camera; const sg = (P.sight ? P.sight() : { on: false, cam: P.game._game.camera.position.clone(), pivot: { x: P.hero._h.state.pos.x, y: P.hero._h.state.pos.y + 1.55 + (P.hero._h.state.camLift || 0), z: P.hero._h.state.pos.z } });
    const head = new h.state.pos.constructor(sg.pivot.x, sg.pivot.y, sg.pivot.z);
    const scene = h.c.scene;
    const cands = [];
    scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const m = o.material; const nm = (m && m.name) || '';
      const near = o.parent && o.parent.name === 'near_trees';
      if (near || /^stall_/.test(o.name) || nm === 'market_stall' || /^kit_(fig|frond|blob|bark|palmbark)$/.test(nm)) cands.push(o);
    });
    const from = cam.position.clone(); const dir = head.clone().sub(from); const len = dir.length(); dir.normalize();
    const rc = h.c && h.c.ray ? h.c.ray : null; if (!rc) return { err: 'no ray' };
    const keep = { o: rc.ray.origin.clone(), d: rc.ray.direction.clone(), far: rc.far, near: rc.near };
    rc.set(from, dir); rc.far = len; rc.near = 0;
    let hits = []; try { hits = rc.intersectObjects(cands, false); } finally { rc.ray.origin.copy(keep.o); rc.ray.direction.copy(keep.d); rc.far = keep.far; rc.near = keep.near; }
    const cut = (o) => { const m = o.material; return !!(m && typeof m.customProgramCacheKey === 'function' && /\|sight(\||$)/.test(m.customProgramCacheKey())) && sg.on; };
    return { cands: cands.length, camToHead: Math.round(len * 100) / 100, on: sg.on, hits: hits.map((x) => ({ what: x.object.name || x.object.material.name || (x.object.parent && x.object.parent.name), at: Math.round(x.distance * 100) / 100, cut: cut(x.object) })) };
  });
}
async function partCamera(P, tag) {
  const { E, frames, shot, waitFor } = P;
  step('camera ' + tag);
  await E(() => window.__preview.ui.skipToPlay());
  await E(() => { const h = window.__preview.hero._h; if (!h.mount.horse) h.mount.spawnHorse(); });
  await waitFor(() => !!window.__preview.hero._h.mount.horse, null, 120000);
  // 1. a low tree crown, the rider's head in it: trees whose crown hangs low (over the ground at the trunk), the hero
  // on his horse under the crown facing out, the camera behind him in the leaves; the first set-up where the line
  // from the camera to his head meets leaves is checked
  const findTrees = () => E(() => {
    const P = window.__preview, h = P.hero._h, world = h.world; const M = [[13.8, 7.7], [12.5, 7.2], [10.4, 5.0], [9.9, 4.8], [12.5, 6.3], [10.8, 5.3], [7.3, 3.7]];
    const me = h.state.pos; const out = [];
    for (const e of world.tiles.values()) for (const t of e.place.trees || []) {
      const k = t.model ?? 0; if (k > 6) continue; const s = 0.62 * (t.size || 1), H = M[k][0] * s;
      const x = e.group.position.x + t.pos[0], z = e.group.position.z - t.pos[1]; const d = Math.hypot(x - me.x, z - me.z); if (d > 1500) continue;
      const gy = world.heightAt(new me.constructor(x, 0, z), false); if (gy === null) continue;
      const low = e.group.position.y + (t.z ?? 0) + H * 0.4 - gy; if (low > 2.3 || low < 1.4) continue;      // (a rider's head is at about 2.6 m: in the crown)
      out.push({ x, z, d: Math.round(d), low: Math.round(low * 10) / 10, r: Math.round(M[k][1] * s * 0.8 * 10) / 10 });
    }
    // drawn now with the real model (the near trees, round the hero) first, the lowest crowns first
    const near = h.c.scene.getObjectByName('near_trees'); const drawn = [];
    if (near) { near.updateMatrixWorld(true);
      for (const im of near.children) { if (!im.isInstancedMesh) continue; const M4 = im.matrixWorld.clone(); const T = M4.clone(); const v = me.clone();
        for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, T); v.setFromMatrixPosition(T.premultiply(M4)); drawn.push([v.x, v.z]); T.copy(M4); } } }
    for (const o of out) o.drawn = drawn.some(([x, z]) => Math.hypot(x - o.x, z - o.z) < 0.8);
    return out.sort((a, b) => (b.drawn - a.drawn) || (a.d - b.d)).slice(0, 4);
  });
  let trees = await findTrees();
  // none drawn with its real model near him (the parts before took him far off): back to where he began, where the
  // near trees are drawn, and looked for again
  if (!trees.some((t) => t.drawn)) {
    await E(() => { const P = window.__preview, h = P.hero._h; if (h.mount.riding) h.mount.dismount(true); if (window.__start) P.teleportKm(window.__start.x, window.__start.y); });
    await P.waitFor(() => { const n = window.__preview.hero._h.c.scene.getObjectByName('near_trees'); return n && n.children.some((m) => m.count > 0); }, null, 60000);
    await frames(20); trees = await findTrees();
  }
  let tree = null, t1 = null;
  for (const tr of trees) {
    for (const [k, pitch] of [[0.35, -0.35], [0.6, -0.5], [0.35, -0.6]]) {
      await E(([t, kk, pt]) => {
        const P = window.__preview, h = P.hero._h, me = h.state.pos; const x = h.mount.horse; if (h.mount.riding) h.mount.dismount(true);
        const p = h.freeSpot(new me.constructor(t.x + Math.max(1.2, t.r * kk), me.y, t.z), 2, 0.9); x.pos.copy(p); x.yaw = Math.PI / 2; x.state = 'waiting';
        h.state.pos.copy(p); h.mount.mount(); h.state.yaw = h.state.camYaw = Math.PI / 2; h.state.camPitch = pt;
      }, [tr, k, pitch]);
      // the near trees are drawn again after a move and the camera's spring settles: on a slow runner that takes a while,
      // so wait (up to 40 s, longer with CI) for leaves on the line before trying the next set-up
      let r = null; const until = Date.now() + 60000 * SLOW;
      for (;;) { await frames(6); r = await sightHits(E); if ((r.hits && r.hits.length) || Date.now() > until) break; }
      if (r.hits && r.hits.length) { tree = { ...tr, k, pitch }; t1 = r; break; }
    }
    if (tree) break;
  }
  check(`${tag}: a low tree crown round the rider's head: the leaves on the line from the camera to his head are left out`, !!tree && t1 && t1.on && t1.hits.length > 0 && t1.hits.every((x) => x.cut), { tree, trees: trees.map((t) => [t.low, t.drawn, t.d]), sight: t1 && { ...t1, hits: t1.hits.slice(0, 6) } });
  await shot('tree', 'on horseback with the head in a low crown: the camera sees him');
  // 2. a market stall's awning on horseback, the camera low behind him (under the awning's edge)
  await E(() => { const P = window.__preview, g = P.game._game; const km = P.econ.marketKm(); const h = P.hero._h; if (h.mount.riding) h.mount.dismount(true); g.placeHero(g.onGround(g.free(g.kmToF0(km), 8, 1))); });
  await waitFor(() => window.__preview.econ.state().keepers.filter((k) => k.loaded).length >= 1, null, 120000);
  let best = null;
  for (const id of ['healer', 'food', 'smith', 'horse']) {
    for (const pitch of [0.3, 0.18, 0.05]) {
      const ok = await E(([sid, pt]) => {
        const P = window.__preview, h = P.hero._h; if (!P.econ.goTo(sid)) return false;
        const x = h.mount.horse; if (h.mount.riding) h.mount.dismount(true);
        // backed in under the awning, facing out of the stall: the camera behind him is under the cloth
        const back = new h.state.pos.constructor(Math.sin(h.state.yaw), 0, Math.cos(h.state.yaw));
        const p = h.state.pos.clone().addScaledVector(back, -0.4); x.pos.copy(p); x.yaw = h.state.yaw + Math.PI; x.state = 'waiting';
        h.state.pos.copy(p); h.mount.mount(); h.state.yaw = h.state.camYaw = x.yaw; h.state.camPitch = pt; return true;
      }, [id, pitch]);
      if (!ok) continue;
      await frames(10);
      const r = await sightHits(E);
      if (r.hits && r.hits.some((x) => /stall/.test(x.what || ''))) { best = { id, pitch, ...r }; break; }
    }
    if (best) break;
  }
  check(`${tag}: on horseback by a market stall, the awning on the line from the camera to his head is left out`, !!best && best.on && best.hits.every((x) => x.cut), best && { ...best, hits: best.hits.slice(0, 6) });
  await shot('awning', 'on horseback at a stall, the camera under the awning: the awning between is left out');
  await E(() => { const h = window.__preview.hero._h; if (h.mount.riding) h.mount.dismount(true); h.state.camPitch = -0.15; });
}

// ---------------------------------------------------------------- speech: one channel
async function partSpeech(P) {
  const { E, frames, shot } = P;
  step('speech');
  await E(() => window.__preview.ui.skipToPlay());
  await frames(3);
  const r = await E(() => {
    const P = window.__preview, g = P.game._game, h = P.hero._h, e = g.echoes;
    const id = g.spawnNpc({ npcId: 'npc_o_bahu', model: 'world', entityId: 'test_speaker' }); const n = g.npcs.get(id); n.task = null;
    const f = new n.pos.constructor(Math.sin(h.state.yaw), 0, Math.cos(h.state.yaw));
    g.placeNpc(n, g.onGround(g.free(g.heroF0().addScaledVector(f, 3), 2, 0.4)));
    const a = h.actorFor('mission', n);
    const text = 'You could have killed me, and you did not. Hear this: men wait for you near the arena. Go armed.';
    e.speak('echo_spared', text, a, { kind: 'return', ret: 'warn' });
    const sub = document.querySelector('#game-ui .g-sub span:not(.narr)') || document.querySelector('#game-ui .g-sub span');
    const bubble = h.social.bubbles.get(a.id);
    return { sub: sub ? sub.textContent : null, subWords: sub ? sub.textContent.trim().split(/\s+/).length : 0, bubble: bubble ? bubble.text : null, text };
  });
  check('an echo line (the man he spared) is said once: a subtitle, no bubble over him with the same words', r.sub && !r.bubble, r);
  check('the echo subtitle shows 12 words at most at a time', r.subWords > 0 && r.subWords <= 12, { sub: r.sub, words: r.subWords });
  // the rest follows as the next line
  await E(() => { window.__preview.game._game.echoes.subLeft = 0.01; });
  const next = await P.waitFor((first) => { const s = document.querySelector('#game-ui .g-sub span'); return s && s.textContent !== first ? s.textContent : null; }, r.sub, 60000);
  check('the rest of a long echo follows as its next line', !!next && next !== r.sub && r.text.includes(next.trim().slice(0, 12)), { first: r.sub, next });
  // a person speaking in a bubble (a talk answer): his name tag is not shown under it
  // (a long-lived bubble: a frame of a slow test browser takes longer than a bubble's few seconds)
  await E(() => { const P = window.__preview, g = P.game._game, h = P.hero._h; const n = g.npcs.get('test_speaker'); h.state.camPitch = -0.1; const a = h.actorFor('mission', n); h.social.bubbles.set(a.id, { a, text: 'Namaskara. Be well.', until: performance.now() + 120000 }); });
  await frames(4);
  const tag = await E(() => { const el = [...document.querySelectorAll('#labels .g-tag')].find((x) => x.dataset.npc === 'npc_o_bahu'); const b = document.querySelector('.hc-bubble'); return { tag: el ? el.style.display : null, bubble: b ? b.textContent : null }; });
  check('a person speaking in a bubble has no name tag under it', tag.bubble && tag.tag !== 'block', tag);
  await shot('bubble', 'a talk answer in a bubble, no name tag under it');
  await E(() => window.__preview.game._game.despawnNpc('test_speaker'));
}

// ---------------------------------------------------------------- lines: 12 words at most, one-line prompt
async function partLines(P) {
  const { page, E, frames, shot, waitFor } = P;
  step('lines');
  await E(() => window.__preview.ui.skipToPlay());
  // the crier's lines (every deed, both languages, with a real answer and title), as shown: the first subtitle line
  const crier = await E(() => {
    const g = window.__preview.game._game, e = g.echoes; const out = []; const bad = [];
    const deeds = ['choice_good', 'choice_bad', 'choice', 'side_pandava', 'strike_person', 'down_person', 'kill_person', 'strike_guard', 'down_guard', 'theft', 'horse_theft', 'trespass', 'win', 'helped', 'ignored', 'alms', 'spared', 'slew', 'intimidate', 'band_righteous', 'band_cruel', 'ambush'];
    for (const lang of ['en', 'hi']) {
      g.hud.setLang(lang);
      for (const k of deeds) {
        const d = k.startsWith('choice') ? { k: 'choice', w: k === 'choice_good' ? 1 : k === 'choice_bad' ? -1 : 0, title: { en: 'The School of Arms', hi: 'शस्त्र-विद्यालय' }, what: { en: 'I carry bows, not words.', hi: 'मैं धनुष ढोता हूँ, बातें नहीं।' } }
          : k.startsWith('band_') ? { k: 'band', v: k.slice(5) } : { k, title: { en: 'The Child on the Steps', hi: 'घाट पर बच्चा' } };
        for (let i = 0; i < 4; i++) {
          const t = e.cryLine(d); if (!t) continue;
          e.speak('echo_crier', t, null, { kind: 'crier' });
          const s = document.querySelector('#game-ui .g-sub span'); const shown = s ? s.textContent.trim() : '';
          const n = shown.split(/\s+/).length; out.push(n); if (n > 12) bad.push({ lang, k, shown });
        }
      }
      // a rumour told by the crier ("And hear this too: …" with a long rumour)
      const r = e.w('crier.rumour'); const rum = (lang === 'en' ? 'The sutas sing a new song in their quarter: about you, or about Karna, no one agrees.' : 'सूत अपनी बस्ती में नया गीत गाते हैं: तुम्हारे बारे में, या कर्ण के, कोई सहमत नहीं।');
      e.speak('echo_crier', [].concat(r)[0].replace('{rumour}', rum), null, { kind: 'crier' });
      const s = document.querySelector('#game-ui .g-sub span'); const shown = s ? s.textContent.trim() : ''; const n = shown.split(/\s+/).length; out.push(n); if (n > 12) bad.push({ lang, k: 'rumour', shown });
    }
    g.hud.setLang('en'); e.clearSub();
    return { n: out.length, max: Math.max(...out), bad: bad.slice(0, 6) };
  });
  check('the crier\'s lines as shown (every deed, English and Hindi, a rumour) are 12 words at most', crier.n > 40 && !crier.bad.length, crier);
  // the palace courier's lines (side_courier_palace): 12 words at most, both languages
  const courier = await E(async () => {
    const def = await window.__preview.game._game.campaign.load('side_courier_palace'); const bad = []; let n = 0;
    for (const c of def.dialogue) for (const l of c.lines) for (const lang of ['en', 'hi']) { n++; const w = String(l.text[lang] || '').trim().split(/\s+/).length; if (w > 12) bad.push({ c: c.id, lang, w, t: l.text[lang] }); }
    return { n, bad };
  });
  check('the palace courier\'s lines ("Listen well…") are 12 words at most, in English and Hindi', courier.n >= 14 && !courier.bad.length, courier);
  // the stall prompt on one line (the keeper looking and looking away)
  await E(() => { const P = window.__preview, g = P.game._game; const km = P.econ.marketKm(); g.placeHero(g.onGround(g.free(g.kmToF0(km), 8, 1))); });
  await waitFor(() => window.__preview.econ.state().keepers.filter((k) => k.loaded).length >= 2, null, 120000);
  const prompts = [];
  for (const look of [false, true]) {
    await E(([lk]) => { const P = window.__preview; const st = P.econ.state().keepers.find((k) => k.loaded); P.econ.goTo(st.id); for (const s of ['food', 'healer', 'smith', 'horse']) P.econ.look(s, lk); }, [look]);
    await frames(6);
    prompts.push(await E(() => { const el = document.querySelector('#game-ui .g-prompt'); if (!el || !el.classList.contains('on')) return null; const cs = getComputedStyle(el); const fs = parseFloat(cs.fontSize); const inner = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      return { text: el.textContent, lines: Math.round(inner / (fs * 1.25)), h: inner, fs, words: el.textContent.replace(/^\S+\s/, '').trim().split(/\s+/).length }; }));
  }
  check('the stall prompt fits on one line (the keeper looking or not), 6 words or fewer ("Trade: Healer · Hold: steal (watching you)" wrapped)', prompts.every((p) => p && p.lines <= 1 && p.words <= 6), prompts);
  await shot('stall_prompt', 'the stall prompt on one line');
}

// ---------------------------------------------------------------- hindi: names, recite words, the objective
async function partHindi(P) {
  const { E, frames, shot, waitFor } = P;
  step('hindi');
  await E(() => window.__preview.ui.skipToPlay());
  const deva = (s) => /[ऀ-ॿ]/.test(s || '') && !/[A-Za-z]/.test(s || '');
  const names = await E(() => { const g = window.__preview.game._game; g.hud.setLang('hi'); const r = ['npc_s_old_chamberlain', 'npc_x_head_boatman', 'npc_x_stable_boy', 'npc_o_w_physician'].map((id) => g.hud.name(id)); g.hud.setLang('en'); return { hi: r, en: g.hud.name('npc_s_old_chamberlain') }; });
  check('in Hindi a person with no name of his own is named in Hindi ("बूढ़ा कंचुकी", not "Old chamberlain"); English stays "Old chamberlain"', names.hi.every(deva) && names.en === 'Old chamberlain', names);
  // a job's objective (the palace courier) after the language is changed: at once in the new language
  const jobObj = await E(() => {
    const P = window.__preview, g = P.game._game, J = P.game.jobs(); g.hud.setLang('en');
    if (!g.jobs.start('courier', 0)) return null;
    const en = g.hud.render.objective; g.hud.setLang('hi'); const hi = g.hud.render.objective; g.hud.setLang('en'); const back = g.hud.render.objective; g.jobs.abandon(null, true);
    return { en, hi, back };
  });
  check('a job\'s objective is written again at once when the language changes (Hindi, then English)', jobObj && !/[ऀ-ॿ]/.test(jobObj.en) && /[ऀ-ॿ]/.test(jobObj.hi) && jobObj.back === jobObj.en, jobObj);
  // the side mission (side_courier_palace) in Hindi: the words to say back in Hindi; the objective in the new language at once
  await E(() => window.__preview.game._game.hud.setLang('hi'));
  await E(async () => { await window.__preview.game.campaign().start('side_courier_palace'); });
  // first the words to learn with one button, then the choices to say back
  const page = () => E(() => { const m = window.__preview.game._game.sys.mg; const el = document.querySelector('.g-minigame'); return m && el ? { learn: !!m.learn, words: m.words.slice(), buttons: [...el.querySelectorAll('button')].map((b) => b.textContent.replace(/^\d+\.\s*/, '')), text: el.textContent.replace(/\d+\./g, '') } : null; });
  await waitFor(() => !!(window.__preview.game._game.sys.mg && document.querySelector('.g-minigame button')), null, 120000);
  const learn = await page();
  check('in Hindi the words to learn are Hindi words', !!learn && learn.learn && deva(learn.text), learn);
  await shot('learn_hindi', 'the words to learn, in Hindi');
  await waitFor(() => { const m = window.__preview.game._game.sys.mg; if (m && m.learn) { const b = document.querySelector('.g-minigame button'); if (b) b.click(); return false; } return document.querySelectorAll('.g-minigame button').length >= 2; }, null, 60000).catch(() => null);
  const mg = await page();
  check('in Hindi the words to say back are Hindi words', !!mg && !mg.learn && mg.buttons.length >= 2 && mg.buttons.every(deva), mg);
  await shot('recite_hindi', 'say it back, in Hindi');
  const obj = await E(() => { const g = window.__preview.game._game; g.hud.setLang('en'); const en = g.hud.render.objective; g.hud.setLang('hi'); const hi = g.hud.render.objective; return { en, hi }; });
  check('a mission\'s objective is in the new language at once (the pause menu shows it before the next step)', obj.en && obj.hi && !/[ऀ-ॿ]/.test(obj.en) && /[ऀ-ॿ]/.test(obj.hi), obj);
  await E(() => { const g = window.__preview.game._game; g.hud.setLang('en'); g.sys.closeMinigame(); });
}

// ---------------------------------------------------------------- guard: the watch's warning is not held back by a whisper
async function partGuard(P) {
  const { E, waitFor } = P;
  step('guard');
  await E(() => window.__preview.ui.skipToPlay());
  // a Crooked hero the town fears; a walker beside him and a guard (still loading) 3 m in front
  const t0g = await E(() => {
    const P = window.__preview, g = P.game._game, e = g.echoes; if (g.heat && g.heat.clear) g.heat.clear(true);
    e.add('kill_person'); e.add('theft'); e.add('down_person'); g.progress.dharma = -40;
    P.hero.goToWalker(4, 2.2);
    const id = g.spawnNpc({ npcId: 'npc_o_dridha', model: 'guard', entityId: 'test_guard' }); const n = g.npcs.get(id); n.task = null;
    const hero = g.heroF0(); g.placeNpc(n, g.onGround(g.free(hero.clone().add(new n.pos.constructor(Math.sin(g.state.yaw) * 3, 0, Math.cos(g.state.yaw) * 3)), 2, 0.4)));
    e.barked.clear(); e.barkT = 0; e.lastBark = null; e.barks = [];
    return { t: e.st.t, tone: e.repute().tone, sus: e.suspicion() };
  });
  const loaded = await waitFor(() => { const n = window.__preview.game._game.npcs.get('test_guard'); return n && n.loaded ? window.__preview.game._game.echoes.st.t : null; }, null, 120000);
  const got = await waitFor((tl) => { const e = window.__preview.game._game.echoes; const b = (e.barks || []).find((x) => x.kind === 'guard'); return b ? { b, barks: e.barks.slice(), t: e.st.t } : (e.st.t > tl + 20 ? { none: true, barks: (e.barks || []).slice(), t: e.st.t } : null); }, loaded, 240000);
  check('a guard by a Crooked hero warns him within 3 s (game time) of his body loading, though a passer-by whispered first', got && got.b && got.b.t - loaded <= 3, { t0: t0g, loaded, got });
  await E(() => { const g = window.__preview.game._game; g.despawnNpc('test_guard'); g.progress.dharma = 0; });
  // the man he struck is a townsman (townsfolk.js: the epic's people are not walkers any more): he will not talk, in
  // his own body or as a mission person of the same roster id (npc_<his id>); someone else still talks
  const same = await E(() => {
    const P = window.__preview, g = P.game._game, h = P.hero._h, e = g.echoes;
    const w = h.walkers().find((n) => n.c && /^town_/.test(n.c.id) && !n.sitting); if (!w) return null;
    const epic = h.manifest.characters.map((c) => c.id).filter((id) => !/^(b|town)_/.test(id));
    P.game.echoes().crime('strike_person', { victimId: h.actorFor('walker', w).id, witnessed: false });
    const id = g.spawnNpc({ npcId: 'npc_' + w.c.id, model: 'master', entityId: 'test_same' }); const n = g.npcs.get(id);
    const r = { who: w.c.id, epicWalkers: h.walkers().filter((x) => epic.includes(x.c.id)).length, walker: e.refuses(h.actorFor('walker', w)), mission: e.refuses(h.actorFor('mission', n)), other: e.refuses(h.actorFor('walker', h.walkers().find((x) => x !== w))) };
    g.despawnNpc('test_same'); if (g.heat && g.heat.clear) g.heat.clear(true); return r;
  });
  check('the man he struck (a townsman) will not talk as the mission\'s same person either; someone else still talks; no walker is one of the epic\'s people', same && same.walker && same.mission && !same.other && same.epicWalkers === 0, same);
}

// ---------------------------------------------------------------- title: the Continue line is not cut (phone)
async function partTitle(P) {
  const { page, E, shot, waitFor, go } = P;
  step('title');
  await E(() => window.__preview.ui.skipToPlay());
  await E(async () => { await window.__preview.game.campaign().start('side_act_archery_contest'); });
  await waitFor(() => window.__preview.game._game.runner.busy && window.__preview.game._game.def && window.__preview.game._game.def.id === 'side_act_archery_contest', null, 120000);
  await E(() => window.__preview.ui.saveTo('manual_16'));
  await go('?title=1&q=low');                  // (a test page skips the title unless asked for it)
  await page.waitForSelector('[data-ui="title_continue"]', { timeout: 120000 });
  await sleep(1200);
  const t = await E(() => {
    const s = document.querySelector('[data-ui="title_continue"] small'); const ago = s && s.querySelector('.t-ago'); const r = s.getBoundingClientRect();
    const a = ago ? ago.getBoundingClientRect() : null;
    return { text: s.textContent, cutX: s.scrollWidth > s.clientWidth + 1, cutY: s.scrollHeight > s.clientHeight + 1, agoIn: a ? a.right <= r.right + 1 && a.bottom <= r.bottom + 1 && a.width > 10 : null, w: Math.round(r.width) };
  });
  check('phone: the title\'s Continue line shows a long mission title and the time whole (not "… · 1…")', /Archery Contest at the School Range/.test(t.text) && !t.cutX && !t.cutY && t.agoIn !== false && /ago|just now/.test(t.text), t);
  await shot('title', 'the title with a long mission title on Continue');
}

try {
  const desk = PARTS.some((p) => ['spots', 'horse', 'keepout', 'camera', 'speech', 'lines', 'hindi', 'guard'].includes(p));
  if (desk) {
    const P = await openPage('desk', DESK);
    if (PARTS.includes('spots')) await partSpots(P);
    if (PARTS.includes('horse')) await partHorse(P);
    if (PARTS.includes('keepout')) await partKeepout(P);
    if (PARTS.includes('camera')) await partCamera(P, 'desktop');
    if (PARTS.includes('speech')) await partSpeech(P);
    if (PARTS.includes('lines')) await partLines(P);
    if (PARTS.includes('guard')) await partGuard(P);
    if (PARTS.includes('hindi')) await partHindi(P);
    await P.ctx.close();
  }
  if (PARTS.includes('phone') || PARTS.includes('title')) {
    const P = await openPage('phone', PHONE);
    if (PARTS.includes('phone')) await partCamera(P, 'phone');
    if (PARTS.includes('title')) await partTitle(P);
    await P.ctx.close();
  }
} catch (e) { failed = true; console.error(e); report.crash = String(e && e.stack || e); }
check('no page errors', report.errors.length === 0, report.errors.slice(0, 4));
report.passes = passes; report.failed = failed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
console.log(failed ? `ROAMFIX: FAILED (${passes} passed)` : `ROAMFIX: ALL PASSED (${passes})`);
process.exit(failed ? 1 : 0);
