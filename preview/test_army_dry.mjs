// Nobody of an army stands in a river or a lake (src/game/army.js: 0.3 m over the water at least), in every mission that
// puts armies on the field, chapters 13 to 18.  The game's own Army is set up on the land's own ground, without a
// browser; the hero goes from place to place of each stage, the blocks form, fight, fall back and march with him.
//   node preview/test_army_dry.mjs        ARMY_DRY=0, ARMY_FREE=0: the armies without the rule (it must fail)   ARMY_ONLY=<part of a mission's id>  ARMY_TIER=desktop
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), json = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f)));
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = { search: '', href: 'http://x/', hostname: 'x' }; globalThis.addEventListener = () => {};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'army_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs'), src = (f) => JSON.stringify(path.join(HERE, 'src', f));
fs.writeFileSync(entry, `export * as THREE from 'three'; export { Army } from ${src('game/army.js')}; export { ArmyRiders } from ${src('game/army_riders.js')}; export { RQ } from ${src('render/quality.js')}; export { gltfLoader, AGAIN } from ${src('gltf.js')}; export { loadHorse } from ${src('game/player/mount.js')}; export { makeSpec } from ${src('land/spec.js')}; export { LandFn } from ${src('land/height.js')}; export { buildChunk, gridHeight } from ${src('land/build.js')};`);
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.glsl': 'text', '.txt': 'text' } });
const { THREE, Army, ArmyRiders, gltfLoader, AGAIN, loadHorse, RQ, makeSpec, LandFn, buildChunk, gridHeight } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
RQ.phone = process.env.ARMY_TIER !== 'desktop';
const LINE = 0.65 + 0.3, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const spec = makeSpec(json('world/regions.json'), json('world/locations.json')), land = new LandFn(spec), spots = new Map(spec.spots.filter((s) => s[3]).map((s) => [s[3], { x: s[0], y: s[1] }]));
// (places on the far maps: the game takes their region's own numbers, systems.js rawPlace)
{ const pois = new Map(), towns = new Map(); for (const r of json('world/regions.json').regions) { for (const p of r.poi || []) pois.set(p.id, p.pos_km); for (const p of r.settlements || []) towns.set(p.id, p.pos_km); }
  const list = new Map(json('world/locations.json').locations.map((l) => [l.id, l])), raw = (id, n = 0) => { const l = list.get(id); if (!l || n > 6) return null; const at = typeof l.at === 'string' ? { poi: l.at } : l.at || {}, b = pois.get(at.poi) || towns.get(at.settlement) || (at.location && raw(at.location, n + 1)); return b && [b[0] + ((l.offset_m || [])[0] || 0) / 1000, b[1] + ((l.offset_m || [])[1] || 0) / 1000]; };
  for (const id of list.keys()) if (!spots.has(id)) { const p = raw(id); if (p) spots.set(id, { x: p[0], y: p[1] }); } }
let squares = new Map();
const drawn = (x, y, segs = 32) => { const i = Math.floor(x), j = Math.floor(y), k = `${i},${j},${segs}`; let c = squares.get(k); if (!c) { if (squares.size > 80) squares = new Map(); squares.set(k, (c = buildChunk(land, i, j, 1, segs))); } return gridHeight(c, x, y); };
let failed = 0; const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };

const flat = (v) => v.setY(0), shore = { men: 0, gone: 0, come: 0, jump: 0, wet: 0, halted: 0, set_down: 0 }, KINDS = ['foot', 'near', 'chariot', 'horse', 'elephant', 'banner'], sum = { missions: 0, looks: 0, figures: 0, wet: 0, moving: 0, movingWet: 0, fallenWet: 0, near: 0, flips: 0, big: 0, inRing: 0, onWay: 0, atHero: 0 }, riders = { looks: 0, near: 0, most: 0, twice: 0, moved: 0, wrong: 0 }, ringBy = {}, wetBy = {}, thin = [], lost = [];
for (const f of fs.readdirSync(path.join(HERE, '../game/missions')).filter((x) => /^ch1[3-8]_.*\.json$/.test(x)).sort()) {
  const def = json('missions/' + f); if (!def.army || !def.army.own || !def.army.foe || (process.env.ARMY_ONLY && !f.includes(process.env.ARMY_ONLY))) continue;
  const O = spots.get(def.army.own.at); if (!O) { lost.push(def.id); continue; }
  sum.missions++; const on = {}, hero = V(), cam = new THREE.PerspectiveCamera();
  const km = (v) => ({ x: O.x + v.x / 1000, y: O.y - v.z / 1000 }), F0 = (p) => V((p.x - O.x) * 1000, 0, -(p.y - O.y) * 1000);
  const g = { bus: { on: (n, h) => (on[n] = h), emit() {} }, root: new THREE.Group(), state: { yaw: 0, pos: hero }, runner: { state: 'stage', ctx: { def: { id: def.id }, stageId: null, stage: null, doneObjectives: new Set() }, missions: { [def.id]: def }, dialogue: {} }, def, npcs: new Map(), props: new Map(),
    camera: cam, hub: { log() {} }, hud: { lang: 'en', toast() {}, showHint() {} }, hour: 10, sys: { inDark: false, rawPlace: () => null, hurtHero() {}, foes: () => [] }, rawLocation: (id) => spots.get(id) || null, kmToF0: F0, f0ToKm: km,
    ground: (v) => { const p = km(v); return drawn(p.x, p.y); }, onGround: (v) => { v.y = g.ground(v); return v; }, heroF0: () => hero.clone(), sceneOf: (v) => v.clone(), locF0: (id) => (spots.has(id) ? g.onGround(F0(spots.get(id))) : null) };
  const a = new Army(g); a.eleph.want = () => {}; a.wantMen = () => {}; a.riders.want = () => {}; a.twists.tick = () => {}; if (process.env.ARMY_DRY === '0') a.anywhere = true; if (process.env.ARMY_FREE === '0') a.anyhow = true;
  a.setup();
  { // the near men (army_men.js), with a plain body: the same men, drawn by the other mesh
    const n = 28, geo = new THREE.BoxGeometry(); geo.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); geo.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), n); m.count = 0; m.setColorAt(0, new THREE.Color()); g.root.add(m); a.meshes.near = m; a.men = { hand: { x: 0, y: 1, z: 0 } }; a.nearR = 28; a.nearSet = new Set(); a.pickT = 0; }
  { // the near horsemen and chariots (army_riders.js), with plain boxes for their bodies
    const box = () => { const q = new THREE.BoxGeometry().toNonIndexed(); for (const k of ['aPart', 'aCloth']) q.setAttribute(k, new THREE.BufferAttribute(new Float32Array(q.attributes.position.count), 1)); return q; }; a.riders.put({ horse: box(), chariot: box() }); }
  const once = () => { for (const k of ['horse', 'chariot']) { const m = a.riders.m[k], fm = a.meshes[k]; if (!m || !fm || !fm.visible) continue; const B = fm.geometry.attributes.aB.array, set = m.userData.set; let hid = 0; for (let i = 0; i < fm.count; i++) if (B[i * 4 + 1] > 0.5) hid++;
      riders.looks++; riders.near += m.count; riders.most = Math.max(riders.most, m.count); if (hid !== m.count || m.count > m.instanceMatrix.count) riders.twice++;
      set.forEach((i, n) => { for (let j = 0; j < 16; j++) if (m.instanceMatrix.array[n * 16 + j] !== fm.instanceMatrix.array[i * 16 + j]) { riders.moved++; break; } if (m.geometry.attributes.aB.array[n * 4 + 1] || m.geometry.attributes.aB.array[n * 4 + 2] !== B[i * 4 + 2]) riders.wrong++; }); } };
  // elephants, war carts and horsemen: none in the ring of a goal of the stage, on the way there or at the hero himself
  const free = (figs) => { const st = g.runner.ctx.stage, O2 = ((st && st.objectives) || []).filter((o) => o.location && spots.has(o.location)).map((o) => ({ at: F0(spots.get(o.location)), r: Math.min(40, o.radius_m || 8), opt: o.optional })), way = O2.find((q) => !q.opt), u = way && flat(way.at.clone().sub(hero)), L = u ? u.length() : 0; if (L > 1) u.normalize();
    for (const q of figs) { if (!['elephant', 'chariot', 'horse'].includes(q.k)) continue; sum.big++; const d = flat(q.p.clone().sub(hero)); let bad = 0;
      if (O2.some((o) => flat(q.p.clone().sub(o.at)).length() < o.r)) { sum.inRing++; bad = 1; } if (L > 1) { const t = d.dot(u); if (t > 0 && t < L && Math.sqrt(Math.max(0, d.lengthSq() - t * t)) < 4) { sum.onWay++; bad = 1; } } if (d.length() < 5) { sum.atHero++; bad = 1; }
      if (bad) ringBy[`${def.id}/${st.id}`] = (ringBy[`${def.id}/${st.id}`] || 0) + 1; } };
  const look = (still) => { once(); let wet = 0; const figs = a.figures(KINDS); for (const q of figs) { if (q.k === 'near') sum.near++; if (g.ground(q.p) < LINE) wet++; } if (still) { free(figs); sum.looks++; sum.figures += figs.length; sum.wet += wet; if (wet) wetBy[def.id] = Math.max(wetBy[def.id] || 0, wet); } else { sum.moving += figs.length; sum.movingWet += wet; } return figs.length; };
  let at = F0(O); hero.copy(g.onGround(at.clone()));
  for (const st of def.stages || []) {
    g.runner.ctx.stageId = st.id; g.runner.ctx.stage = st; on.StageStarted({ stageId: st.id });
    const ids = [...new Set((JSON.stringify(st).match(/"location":"(loc_[a-z0-9_]+)"/g) || []).map((x) => x.split('"')[3]))].filter((x) => spots.has(x));
    for (const id of ids.length ? ids : [null]) {
      const to = id ? F0(spots.get(id)) : at.clone(), L = to.distanceTo(at), n = Math.max(1, Math.min(12, Math.ceil(L / 90))); if (L > 6000) { at = to; continue; }
      for (let k = 1; k <= n; k++) {
        // he rides the last 20 m there (10 m a second) and stops a little: the figures are looked at both times
        const p = at.clone().lerp(to, k / n), back = at.clone().sub(p); back.setLength(Math.min(20, back.length()));
        for (let i = 0; i < 20; i++) { hero.copy(p).addScaledVector(back, 1 - (i + 1) / 20); g.onGround(hero); a.tick(0.1); } look(false);
        if (!sum.horses) {      // a fallen foe's horse, and his own that waits, stand among the ranks: nobody of them in it
          a.tick(0.033); const men = a.figures(['foot']).filter((q) => q.p.distanceTo(hero) > 14 && q.p.distanceTo(hero) < 60), by = (P) => a.figures(['foot']).filter((q) => Math.hypot(q.p.x - P.x, q.p.z - P.z) < 1.6).length;
          if (men.length > 40) { const P = men[0].p.clone(), Q = men[men.length - 1].p.clone(), was = [by(P), by(Q)]; g.c = { heroControls: { mount: { horse: { pos: Q }, riding: false }, tactics: { horses: [{ loose: true, H: { o: { position: P, parent: g.root } } }] } } }; a.tick(0.001); sum.horses = [was, [by(P), by(Q)]]; delete g.c; a.tick(0.001); } }
        for (let i = 0; i < 30; i++) a.tick(0.1); for (let i = 0; i < 20; i++) a.tick(0.033); const now = look(true), men = a.meshes.foot ? a.meshes.foot.count : 0;
        if (a.state !== 'none' && a.U.uHideAlive.value < 0.5 && now < men * 0.5) thin.push(`${def.id}/${st.id} ${now} of ${men} (he ${(hero.y - 0.65).toFixed(1)} m over the water, ${km(hero).x.toFixed(3)} ${km(hero).y.toFixed(3)})`);
        // how many marks change when the ground comes in a finer grid (he comes nearer)
        if (a.meshes.foot && a.state !== 'none') { const m = a.meshes.foot, P = m.instanceMatrix.array, A = m.geometry.attributes.aA.array; for (let i = 0; i < m.count; i += 5) { const off = a.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off, q = km({ x: P[i * 16 + 12] + off.x, z: P[i * 16 + 14] + off.z }); if ((drawn(q.x, q.y) < LINE) !== (drawn(q.x, q.y, 64) < LINE)) sum.flips++; } }
      }
      at = to;
    }
  }
  // he walks and rides along the lake in the fight: nobody comes or goes before his eyes (12 to 60 m off, in the picture)
  if (def.id === 'ch15_ashvatthama_is_dead_k') for (const [speed, W] of [[1.6, [[3.61, 12.695], [3.5, 12.735]]], [6, [[3.61, 12.695], [3.5, 12.735]]], [6, [[3.43, 12.7], [3.43, 12.5]]], [2.5, [[3.62, 12.84], [3.6, 12.7]]], [2.5, [[3.3, 12.6], [3.43, 12.6]]], [2.5, [[3.76, 12.58], [3.65, 12.6]]], [2.5, [[3.54, 12.36], [3.54, 12.455]]]]) for (const turn of [0, 60, -60]) {
    on.StageStarted({ stageId: 'ride_back' }); const [P0, P1] = W.map(([x, y]) => F0({ x, y })), T = P0.distanceTo(P1) / speed, look2 = P1.clone().sub(P0).normalize().applyAxisAngle(V(0, 1, 0), (turn * Math.PI) / 180);
    const go = (t) => { hero.lerpVectors(P0, P1, t); g.onGround(hero); cam.position.copy(hero).addScaledVector(look2, -5); cam.position.y += 2; cam.lookAt(hero.x + look2.x * 10, hero.y + 1, hero.z + look2.z * 10); cam.updateMatrixWorld(); };
    go(0); for (let i = 0; i < 200; i++) a.tick(0.05);
    const m = a.meshes.foot, B = m.geometry.attributes.aB.array, M = m.instanceMatrix.array, A = m.geometry.attributes.aA.array, state = () => Array.from({ length: m.count }, (_, i) => { const off = a.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off; return [B[i * 4] > 0.5 ? 2 : B[i * 4 + 2] > 0.5 ? 0 : 1, M[i * 16 + 12] + (B[i * 4] > 0.5 ? 0 : off.x), M[i * 16 + 14] + (B[i * 4] > 0.5 ? 0 : off.z)]; });
    let was = state(); for (let t = 0; t < T; t += 1 / 30) { go(t / T); const o0 = a.sides.map((q) => q.off.clone()); a.tick(1 / 30); const now = state(); if (a.sides.some((q, i) => q.off.distanceTo(o0[i]) > 5)) { shore.set_down++; was = now; continue; }      // (he rode away from the fight: all of it is set down where he is, army.js snap)
      now.forEach(([k, x1, z1], i) => { const [k0, x0, z0] = was[i], x = k0 === 1 ? x0 : x1, z = k0 === 1 ? z0 : z1, d = Math.hypot(x - hero.x, z - hero.z); shore.men++; if (k === 2 || k0 === 2 || d < 12.5 || d > 60 || !k && !k0) return;
      const ax = x - cam.position.x, az = z - cam.position.z; if ((ax * look2.x + az * look2.z) / Math.hypot(ax, az) < 0.5) return; if (k !== k0) k ? shore.come++ : shore.gone++; else if (Math.hypot(x1 - x0, z1 - z0) > 1) shore.jump++; }); was = now; for (const q of a.figures(KINDS)) if (g.ground(q.p) < LINE - 0.02) shore.wet++; shore.halted = Math.max(shore.halted, m.userData.halted ? m.userData.halted.size : 0); }
  }
  // the fallen lie on dry ground too (those who fell in the fights and the field of the dead)
  if (a.meshes.foot) { const m = a.meshes.foot, P = m.instanceMatrix.array, B = m.geometry.attributes.aB.array; for (let i = 0; i < m.count; i++) if (B[i * 4] > 0.5 && g.ground(V(P[i * 16 + 12], 0, P[i * 16 + 14])) < LINE) sum.fallenWet++; }
  a.clear();
}
const worst = Object.entries(wetBy).sort((p, q) => q[1] - p[1]);
console.log('INFO', JSON.stringify(sum)); console.log('INFO fewer than half of the men drawn:', thin.length, thin.slice(0, process.env.ARMY_THIN ? 99 : 6).join('; '));
check('a horseman or a chariot near the hero is drawn once, by the near mesh, where the far one has him', riders.near > 0 && !riders.twice && !riders.moved && !riders.wrong, riders);
{ // foot soldiers and riders in one room: 32,000 triangles, 28 men of 1,016 here and riders before him: 12 men stay, the rest is the riders'; without riders all 28 stay
  const box = new THREE.BufferGeometry(); box.setAttribute('position', new THREE.BufferAttribute(new Float32Array(1016 * 9), 3)); const near = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial(), 28); let time = 0; const info = { frame: 0, triangles: 0 }, A = { meshes: { near }, nearHere: 28, g: { c: { renderer: { info: { render: info } } } } }, was = RQ.phone; RQ.phone = true;
  const go = (seen, base = 408000) => { A.nearCap = undefined; const R = new ArmyRiders(A); R.clock = () => time; R.seen = seen; let own = 0; R.own = () => own; for (let i = 0; i < 900; i++) { time += 1 / 30; near.count = Math.min(28, A.nearCap ?? 28); info.frame++; info.triangles = base + near.count * 1016 + own; R.load(); own = Math.min(32772, R.room); } return { men: Math.min(28, A.nearCap ?? 28), riders: Math.round(own), all: info.triangles }; };
  const both = go(true), foot = go(false), heavy = go(false, 436500); RQ.phone = was; check('with riders before him the near foot soldiers of a phone leave them room, without riders they all stay, and in a picture that is heavy without them only four', heavy.men === 4 && heavy.all <= 441000 && both.men === 12 && both.riders > 19000 && both.all <= 440001 && foot.men === 28, { both, foot, heavy }); }
{ // the picture says how many of the near row there is room for (a phone): 440,000 triangles with them, changed at most every 5 s and not to and fro at one border
  let time = 0, base = 0; const info = { frame: 0, triangles: 0 }, R = new ArmyRiders({ g: { c: { renderer: { info: { render: info } } } } }), was = RQ.phone, full = 10 * 1722 + 4 * 3888; RQ.phone = true; R.clock = () => time; let own = 0; R.own = () => own; const at = [], ups = []; let rooms = 0;
  const run = (s, f) => { for (let i = 0; i < s * 30; i++) { time += 1 / 30; info.frame++; base = f(time); info.triangles = base + own; R.load(); own = Math.min(full, Math.max(0, R.room)); if (R.room !== rooms) { at.push(time); if (R.room > rooms) ups.push(time); rooms = R.room; } } return Math.round(own); };
  const first = run(0.5, () => 380000), light = run(3, () => 380000), worst = run(8, () => 428000), sum = base + own, n = at.length, border = run(60, (t) => 428000 + (Math.floor(t / 2) % 2 ? 4000 : -4000)), changes = at.length - n, risen = ups.length - 1, over = run(8, () => 445000), back = run(20, () => 380000), gap = Math.min(...at.slice(1).map((x, i) => x - at[i])); RQ.phone = was;
  check('the near row of a phone keeps to the room its picture leaves, and does not flicker', first === 0 && light === full && worst <= 12000 && worst > 11000 && sum <= 440001 && border > 5000 && changes <= 2 && risen === 0 && over === 0 && back === full && gap >= 5, { first, light, worst, sum, border, changes, risen, over, back, gap }); }
{ // a bad line: the first try for the horse and for the elephant fails.  The next who asks for the horse gets it; the army asks again for the elephant by itself, and stops asking when it is there
  AGAIN.length = 0; const P = Object.getPrototypeOf(gltfLoader()), was = P.load; let up = false, asked = 0, busy = 0; P.load = (url, ok, _, fail) => { asked++; busy++; setTimeout(() => { busy--; if (!up) return fail(new Error('no line')); const scene = new THREE.Group(); scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 3, 4).toNonIndexed(), new THREE.MeshStandardMaterial())); ok({ scene, animations: [] }); }, 0); };
  const wait = () => new Promise((r) => setTimeout(r, 20)), rest = async () => { for (let i = 0; i < 250; i++) { await wait(); if (!busy && (!a.eleph.wanted || a.eleph.model)) return; } }, horse = () => loadHorse('', {}).then(() => 1, () => 0), box = new THREE.BoxGeometry(); for (const k of ['aA', 'aB']) box.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(16), 4));
  const a = new Army({ bus: { on() {} }, root: new THREE.Group(), npcs: new Map(), props: new Map(), hud: { lang: 'en' }, c: { base: '' }, world: {} }); a.meshes = { elephant: new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial(), 4) }; a.asks = { t: 30, n: 4 };
  const on = async (s) => { for (let i = 0; i < s * 10; i++) a.askAgain(0.1); await rest(); }; a.eleph.want(); const h0 = await horse(); await rest(); const e0 = !!a.eleph.model, n0 = asked; await on(31); const e1 = !!a.eleph.model, n1 = asked; up = true; const h1 = await horse(); await on(31); const e2 = !!a.meshes.elephant.userData.real, n2 = asked; await on(100); P.load = was;
  check('after a failed first try the horse and the elephants of an army still come, without loading the page again', h0 === 0 && !e0 && n1 > n0 && !e1 && h1 === 1 && e2 && asked === n2, { horse: [h0, h1], elephant: [e0, e1, e2], asked: [n0, n1, n2, asked] }); }
check('the armies of chapters 13 to 18 are looked at, near men among them', sum.missions >= (process.env.ARMY_ONLY ? 1 : 25) && sum.near > 0 && !lost.length, { place_not_known: lost, missions: sum.missions, looks: sum.looks });
check('nobody of an army, no standard, no war cart stands in water', sum.wet === 0, { figures: sum.figures, wet: sum.wet, missions: worst.length, most_at_once: worst.slice(0, 6) });
check('no elephant, war cart or horseman of the ranks in the ring of a goal, on the way there or at the hero', sum.inRing + sum.onWay + sum.atHero === 0 && sum.big > 1000, { seen: sum.big, in_a_ring: sum.inRing, on_the_way: sum.onWay, at_the_hero: sum.atHero, most: Object.entries(ringBy).sort((p, q) => q[1] - p[1]).slice(0, 6) });
check('none of the fallen lies in water', sum.fallenWet === 0, { wet: sum.fallenWet });
check('while the armies move hardly one is seen in water (the marks follow in some frames)', sum.movingWet < Math.max(1, sum.moving * 0.002), { figures: sum.moving, wet: sum.movingWet });
if (shore.men) check('along the shore nobody comes, goes or jumps before his eyes', shore.gone + shore.come + shore.jump === 0 && shore.wet === 0 && shore.halted > 0, shore);
check('nobody of the ranks stands in a horse without a rider, a foe\'s or his own (men within 1.6 m, before and with it)', !!sum.horses && sum.horses[0].every((x) => x > 0) && sum.horses[1].every((x) => x === 0), sum.horses);
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
