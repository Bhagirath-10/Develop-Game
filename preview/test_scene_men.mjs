// In a scene of a battle no plain small man of the ranks stands right before the camera: who stands within 9 m of it in the picture is a
// whole man (src/game/army.js pickNear), and for whom there is no room is not drawn there (army_look.js uFootM).  Every line of every scene of chapters 14 to
// 17 with armies on the field, without a browser: the game's own army on the land's own ground, its own cameras (scene_shot.js,
// told_shot.js), the people of the stage at their places; walls, trees and what the people do meanwhile are left out.
//   node preview/test_scene_men.mjs       MEN_ROOM=4 (this many whole men at the most)   MEN_ONLY=<part of a mission's id>   MEN_LIST=1 (every line)
//        MEN_OUT=1|2|3 (without the rule, without the choice by the camera, without a turned camera as a new picture: it must fail)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), json = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f)));
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = { search: '', href: 'http://x/', hostname: 'x' }; globalThis.addEventListener = () => {};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'men_')), out = path.join(dir, 'o.mjs');
let cutOut = 0; const CODE = `export * as THREE from 'three'; export { Game } from './src/game/game.js'; export { Army } from './src/game/army.js'; export { RQ } from './src/render/quality.js'; export { makeSpec } from './src/land/spec.js'; export { LandFn } from './src/land/height.js'; export { buildChunk, gridHeight } from './src/land/build.js';`;
await build({ stdin: { contents: CODE, resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', loader: { '.glsl': 'text', '.txt': 'text' }, plugins: [{ name: 'without', setup(b) { b.onResolve({ filter: /\.gen\.txt$/ }, (a) => ({ path: a.path, namespace: 'none' })); b.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: '', loader: 'text' }));          // (the workers are made by the page's build)
  b.onLoad({ filter: /game\/army(_look)?\.js$/ }, (a) => { const t = fs.readFileSync(a.path, 'utf8'), [from, to] = { 1: ['scene ? 9 : 0', '0'], 2: ['if (scene) {', 'if (false) {'], 3: ['S.d.dot(look) < 0.96', 'false'] }[process.env.MEN_OUT] || ['', ''], c = from ? t.replace(from, to) : t; if (c !== t) cutOut++; return { contents: c, loader: 'js' }; }); } }] });
if (process.env.MEN_OUT && !cutOut) throw new Error('nothing to take out');
const { THREE, Game, Army, RQ, makeSpec, LandFn, buildChunk, gridHeight } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
RQ.phone = true; const E = process.env, NEAR = 9, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z);
const spec = makeSpec(json('world/regions.json'), json('world/locations.json')), land = new LandFn(spec), spots = new Map(spec.spots.filter((s) => s[3]).map((s) => [s[3], { x: s[0], y: s[1] }]));
let squares = new Map(); const drawn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), k = `${i},${j}`; let c = squares.get(k); if (!c) { if (squares.size > 80) squares = new Map(); squares.set(k, (c = buildChunk(land, i, j, 1, 32))); } return gridHeight(c, x, y); };
let failed = 0; const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };
{ let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; }          // (the same men fall each time)
const calm = console.error; console.error = () => {};

// a mission's game, as far as its cameras and its army ask for it
function world(def, O) {
  const g = Object.create(Game.prototype), on = {}, hero = V(), km = (v) => ({ x: O.x + v.x / 1000, y: O.y - v.z / 1000 }), root = new THREE.Group();
  const own = { bus: { on: (n, h) => (on[n] = h), emit() {} }, root, origin0: O, state: { yaw: 0, camYaw: 0, pos: hero }, def, npcs: new Map(), props: new Map(), slots: new Map(), locs: new Map(), hour: 10,
    runner: { state: 'stage', ctx: { def: { id: def.id }, stageId: null, stage: null, doneObjectives: new Set(), cleanup: [], entityIdOf: () => null }, missions: { [def.id]: def }, dialogue: {} }, camera: new THREE.PerspectiveCamera(55, 844 / 390, 0.1, 4000),
    hub: { log() {}, world: { heroId: '' } }, hud: { lang: 'en', toast() {}, showHint() {} }, sys: { inDark: false, rawPlace: () => null, hurtHero() {}, foes: () => [] }, c: { hero: { rig: { height: 1.78, bones: {} }, obj: new THREE.Group() }, freeSpot: (v) => v.clone(), looks: null, heroControls: null },
    world: { heightAt: () => null }, places: null, acting: new Proxy({}, { get: () => () => null }), rawLocation: (id) => spots.get(id) || null, location: (id) => spots.get(id) || null, ground: (v) => { const p = km(v); return drawn(p.x, p.y); }, lineOfSight: () => true, solidsAt: () => [], on };
  for (const [k, value] of Object.entries(own)) Object.defineProperty(g, k, { value, writable: true, configurable: true, enumerable: true });
  const a = g.army = new Army(g); a.eleph.want = () => {}; a.wantMen = () => {}; a.riders.want = () => {}; a.twists.tick = () => {}; a.setup(); if (!a.meshes || !a.meshes.foot) return null;
  // the whole men (army_men.js), with a plain body: the same men, drawn by the other mesh
  const n = 28, geo = new THREE.BoxGeometry(); for (const k of ['aA', 'aB']) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), n); m.count = 0; m.setColorAt(0, new THREE.Color()); root.add(m); a.meshes.near = m; a.men = { hand: { x: 0, y: 1, z: 0 } }; a.nearR = 28; a.nearSet = new Set(); a.pickT = 0; a.nearCap = Number(E.MEN_ROOM || 28); return g;
}
const put = (g, r) => { if (r.do === 'spawn_npc') { const id = r.id || r.npc, n = { id, npcId: r.npc, localId: r.id, at: r.location, model: r.model, loaded: true, obj: new THREE.Object3D(), yaw: 0, speed: 0, height: 1.75, rig: null }; n.pos = spots.has(r.location) || !r.location ? g.slotFor({ location: r.location, model: r.model }) : null; if (!n.pos) return; n.home = n.pos.clone(); n.obj.position.copy(n.pos); g.npcs.set(id, n); }
  else if (r.do === 'set_npc_task') { const n = g.npcs.get(r.id || r.npc) || [...g.npcs.values()].find((x) => x.npcId === r.npc); if (n) n.with = /follow/.test(r.task || ''); }
  else if (r.do === 'spawn_prop' && spots.has(r.location)) g.props.set(r.id, { id: r.id, localId: r.id, model: r.model, pos: g.locF0(r.location), obj: new THREE.Object3D() }); else if (r.do === 'despawn') { g.npcs.delete(r.id); g.props.delete(r.id); } };
// the simple men (and the whole ones) in the picture within 9 m of the camera (within 2.65 m nobody was drawn before either); rule: with the one of the shader
const FIGHT = new Set(['clash', 'push', 'hold', 'fall_back', 'advance', 'fight']), fr = new THREE.Frustum(), M4 = new THREE.Matrix4();
function count(g, rule) {
  const cam = g.camera, U = g.army.U, c = cam.position.clone().sub(g.root.position), r = { foot: 0, near: 0 }; cam.updateMatrixWorld(true); fr.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  for (const q of g.army.figures(['foot', 'near'])) { const m = flat(q.p).distanceTo(flat(c)); if (m > NEAR || m < 2.65 || ![0.3, 1, 1.7].some((h) => fr.containsPoint(g.sceneOf(q.p).add(V(0, h, 0))))) continue;
    if (rule && q.k === 'foot' && Math.hypot(q.p.x - U.uEyeP.value.x, q.p.z - U.uEyeP.value.z) < (U.uFootM ? U.uFootM.value : 0) + 1.25) continue; r[q.k]++; } return r;
}
const rows = [], open = [], sum = { missions: 0, scenes: 0, lines: 0 };
for (const f of fs.readdirSync(path.join(HERE, '../game/missions')).filter((x) => /^ch1[4-7]_.*\.json$/.test(x)).sort()) {
  const def = json('missions/' + f); if (!def.army || !def.army.own || !def.army.foe || (E.MEN_ONLY && !f.includes(E.MEN_ONLY))) continue; const O = spots.get(def.army.own.at); if (!O) { open.push(def.id); continue; }
  const g = world(def, O); if (!g) { open.push(def.id); continue; } sum.missions++; const talks = new Map((def.dialogue || []).filter((c) => c.kind === 'cutscene').map((c) => [c.id, c])), a = g.army;
  let where = (def.giver || {}).location; const go = (l) => { if (l && spots.has(l)) { where = l; g.state.pos.copy(g.locF0(l)); } }; go(def.army.own.at); go(where);
  const play = (id, st) => {
    const conv = talks.get(id); if (!conv) return; talks.delete(id); go(conv.hero_at); for (const n of g.npcs.values()) if (n.with) { n.pos = g.slotFor({ location: null }); n.home = n.pos.clone(); } for (let i = 0; i < 30; i++) a.tick(0.1); sum.scenes++;
    // the people of the stage where it puts them, and as the fight leaves them: 10 and 18 m nearer to the foe, at the edge of the ranks
    const H = g.heroF0(), here = [...g.npcs.values()].filter((n) => flat(n.pos).distanceTo(flat(H)) < 60).map((n) => [n, n.pos.clone()]), ahead = a.F && FIGHT.has(a.state) ? [0, 10, 18] : [0];
    for (const m of ahead) { for (const [n, p] of here) n.pos = g.onGround(p.clone().addScaledVector(flat(a.F ? a.F.fwd : V()), n.with ? m / 2 : m)); for (let i = 0; i < 3; i++) a.tick(0.1); lines(conv, id, m); g.cine = null; a.eye(0.033); }
    for (const [n, p] of here) n.pos = p;
  }, lines = (conv, id, m) => {
    g.cine = { conv: id, line: null };
    for (const [i, l] of conv.lines.entries()) {
      try { g.onLine({ conversation: id, index: i, speaker: l.speaker, key: l.key || `x.${i}` }); if (!g.cameraUpdate(0.033)) { const h = g.state.pos; g.camera.position.set(h.x - Math.sin(g.state.camYaw) * 4, h.y + 2, h.z - Math.cos(g.state.camYaw) * 4); g.camera.lookAt(h.x, h.y + 1.5, h.z); } g.camera.updateMatrixWorld(true); } catch (e) { open.push(`${def.id} ${id} ${i}: ${String(e.message).slice(0, 80)}`); continue; }
      // before: who is whole was chosen by the distance to the hero
      const cine = g.cine; g.cine = null; a.nearDirty = true; a.pickNear(0); g.cine = cine; const was = count(g, false);
      a.nearDirty = true; a.eye(0.033); const now = count(g, true); for (let k = 0; k < 8; k++) { a.tick(0.1); a.eye(0.1); } const later = count(g, true);
      sum.lines++; rows.push({ id: def.id, conv: id, i: m ? `${i} (${m} m on)` : `${i}`, m, was: was.foot, whole: now.near, now: now.foot, later: later.foot });
    }
  };
  const run = (A, st) => { for (const r of A || []) { put(g, r); if (r.conversation) play(r.conversation, st); } }, by = new Map(def.stages.map((s) => [s.id, s])), seen = new Set(), q = [def.start_stage, ...by.keys()];
  // (the stages as they follow each other)
  const walk = (id) => { const st = by.get(id); if (!st || seen.has(id)) return; seen.add(id); g.runner.ctx.stageId = id; g.runner.ctx.stage = st; g.on.StageStarted({ stageId: id }); for (let i = 0; i < 20; i++) a.tick(0.1); run(st.on_enter, st);
    for (const o of st.objectives || []) { go(o.location); if (o.target) play(o.target, st); if (o.params && o.params.conversation) play(o.params.conversation, st); } run(st.on_exit, st); const next = []; JSON.stringify([st.next, st.branches, st.objectives], (k, v) => { if (typeof v === 'string' && by.has(v)) next.push(v); return v; }); next.forEach(walk); };
  q.forEach(walk);
}
console.error = calm;
const had = rows.filter((r) => r.was), worst = [...rows].sort((x, y) => y.was - x.was);
if (E.MEN_LIST) for (const r of rows) console.log(`${r.id} ${r.conv} ${r.i}: plain men within ${NEAR} m in the picture ${r.was} -> ${r.now}, whole ones ${r.whole}`);
console.log(`${sum.missions} missions, ${sum.scenes} scenes, ${sum.lines} lines; before: ${had.length} lines with plain men within ${NEAR} m, ${had.reduce((s, r) => s + r.was, 0)} men; now ${rows.reduce((s, r) => s + r.now, 0)} men, whole ones there ${rows.reduce((s, r) => s + r.whole, 0)}`);
console.log('the worst before: ' + worst.slice(0, 12).map((r) => `${r.id} ${r.conv} ${r.i}: ${r.was} (whole now ${r.whole})`).join('; ')); if (open.length) console.log(`not measured: ${open.length} ${open.slice(0, 6).join(' | ')}`);
check('no plain man of the ranks within 9 m of the camera of a scene, in the picture', !rows.some((r) => r.now), rows.filter((r) => r.now).slice(0, 4)); check('nor does one come up while the line is spoken', !rows.some((r) => r.later), rows.filter((r) => r.later).slice(0, 4));
const ROOM = Number(E.MEN_ROOM || 28), few = had.filter((r) => r.was > 3 && r.whole < Math.min(ROOM, r.was) * 0.6); check('and whole men stand there as far as there is room for them', !few.length, few.slice(0, 4)); check('the scenes were measured', sum.lines > (E.MEN_ONLY ? 0 : 200) && open.length < sum.lines * 0.05, { lines: sum.lines, open: open.length });
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
