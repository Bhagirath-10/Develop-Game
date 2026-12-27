// Who only watches in a hall (scene_places.js people(), onlookers.js) is a simple body without a face: in a scene of the story none of them
// may sit or stand so near the camera that his head is 8 % of the picture's height or more.  A woman without a face filled the left of the
// picture beside Krita in the dice hall.  Every line of every scene, without a browser: the game's own cameras (scene_shot.js, told_shot.js),
// the people of the stage at their places, the seats of the places round him; walls and what the people do meanwhile are left out, so the
// real camera can be nearer (8 % here was 13 % there): see to it that a seat has room to spare.  The great crowds (crowd.plain) have faces.
//   node preview/test_faceless.mjs       MIN=5 (list from so many %)   ONLY=<part of a mission's id>
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), json = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f)));
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = { search: '', href: 'http://x/', hostname: 'x' }; globalThis.addEventListener = () => {};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
{ const C2 = new Proxy(function () {}, { get: (t, k) => (k === 'data' ? new Uint8ClampedArray(4 * 1024 * 1024) : k === Symbol.toPrimitive ? () => 0 : C2), apply: () => C2, set: () => true }), el = () => ({ style: {}, width: 64, height: 64, addEventListener() {}, removeEventListener() {}, setAttribute() {}, appendChild() {}, getContext: () => C2, classList: { add() {}, remove() {} } }); globalThis.document = { createElementNS: el, createElement: el, addEventListener() {}, body: el(), documentElement: el(), querySelector: () => null }; }
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'faces_')), out = path.join(dir, 'o.mjs');
const CODE = `export * as THREE from 'three'; export { Game } from './src/game/game.js'; export { ScenePlaces, SETS } from './src/game/scene_places.js'; export { RQ } from './src/render/quality.js'; export { makeSpec } from './src/land/spec.js'; export { LandFn } from './src/land/height.js'; export { buildChunk, gridHeight } from './src/land/build.js';`;
await build({ stdin: { contents: CODE, resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', loader: { '.glsl': 'text', '.txt': 'text' }, plugins: [{ name: 'without', setup(b) { b.onResolve({ filter: /\.gen\.txt$/ }, (a) => ({ path: a.path, namespace: 'none' })); b.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: '', loader: 'text' })); } }] });
const { THREE, Game, ScenePlaces, SETS, RQ, makeSpec, LandFn, buildChunk, gridHeight } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
RQ.phone = true; const E = process.env, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z);
const spec = makeSpec(json('world/regions.json'), json('world/locations.json')), land = new LandFn(spec), spots = new Map(spec.spots.filter((s) => s[3]).map((s) => [s[3], { x: s[0], y: s[1] }]));
let squares = new Map(); const drawn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), k = `${i},${j}`; let c = squares.get(k); if (!c) { if (squares.size > 80) squares = new Map(); squares.set(k, (c = buildChunk(land, i, j, 1, 32))); } return gridHeight(c, x, y); };
let failed = 0; const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };
{ let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const calm = console.error; console.error = () => {};

// a mission's game, as far as its cameras and its places ask for it
function world(def, O) {
  const g = Object.create(Game.prototype), on = {}, hero = V(), km = (v) => ({ x: O.x + v.x / 1000, y: O.y - v.z / 1000 }), root = new THREE.Group();
  const own = { bus: { on: (n, h) => (on[n] = h), emit() {} }, root, origin0: O, state: { yaw: 0, camYaw: 0, pos: hero }, def, npcs: new Map(), props: new Map(), slots: new Map(), locs: new Map(), hour: 10,
    runner: { state: 'stage', ctx: { def: { id: def.id }, stageId: null, stage: null, doneObjectives: new Set(), cleanup: [], entityIdOf: () => null }, missions: { [def.id]: def }, dialogue: {} }, camera: new THREE.PerspectiveCamera(55, 844 / 390, 0.1, 4000),
    hub: { log() {}, world: { heroId: '' } }, hud: { lang: 'en', toast() {}, showHint() {} }, sys: { inDark: false, rawPlace: () => null, hurtHero() {}, foes: () => [] }, c: { hero: { rig: { height: 1.78, bones: {} }, obj: new THREE.Group() }, freeSpot: (v) => v.clone(), looks: null, heroControls: null },
    world: { heightAt: () => null }, places: null, acting: new Proxy({}, { get: () => () => null }), rawLocation: (id) => spots.get(id) || null, location: (id) => spots.get(id) || null, ground: (v) => { const p = km(v); return drawn(p.x, p.y); }, lineOfSight: () => true, solidsAt: () => [], on };
  for (const [k, value] of Object.entries(own)) Object.defineProperty(g, k, { value, writable: true, configurable: true, enumerable: true });
  g.progress = { chapter: def.chapter || 1 }; g.flags = { get: () => null }; g.hub.clock = { hour: 10 }; g.hub.world.playerPosition = () => km(hero); g.origin0 = O; g.world = { heightAt: (v) => { const p = km(v); return drawn(p.x, p.y); }, tiles: new Map(), tileAt: () => null, land: null, toWorldKm: km }; g.sys.builtTile = () => false; g.sys.isFoe = () => false; g.sys.moveThing = (x, to) => { if (x && x.pos) x.pos.copy(to); if (x && x.obj) x.obj.position.copy(to); }; g.sys.g = g; g.f0ToKm = km; g.manifest = { characters: [], tiles: [] };
  g.places = new ScenePlaces(g); g.places.walls = () => {}; g.places.plans = () => {}; g.places.list = LOCS.filter((l) => l.set && SETS[l.set]); return g;
}
const LOCS = json('world/locations.json').locations, HOURS = { dawn: 6, morning: 9, noon: 12, day: 12, midday: 12, afternoon: 15, evening: 18.5, dusk: 18.5, sunset: 18.5, night: 22, midnight: 0 };
const failSets = new Map();          // what could not be built
// all who only watch, near him, where they sit or stand: [set, seat, head]
function heads(g) {
  const P = g.places, k = g.hub.world.playerPosition(), o = [];
  for (const l of P.list) { const at = spots.get(l.id), S = SETS[l.set]; if (!at || !S.people) continue; const d = Math.hypot(at.x - k.x, at.y - k.y) * 1000; let st = null; try { st = S.state ? S.state(g) : 'on'; } catch (e) { failSets.set(l.set, String(e.message)); st = 'on'; }
    if (d > 60 || !st || (S.open && !S.open(g.hub.clock.hour, st))) { if (P.live.has(l.id)) P.drop(l.id); continue; } let L = P.live.get(l.id); if (L && L.state !== st) { P.drop(l.id); L = null; }
    if (!L) { try { P.build(l, S, at, st); L = P.live.get(l.id); if (L) { L.T.seats = []; S.people(L.T, st, g); } } catch (e) { failSets.set(l.set, String(e.stack).slice(0, 200)); P.live.delete(l.id); continue; } } if (!L) { failSets.set(l.set, 'not built'); continue; }
    L.group.updateMatrixWorld(true); const plain = (S.crowd && S.crowd.plain) ? ' (great crowd)' : ''; for (const q of L.T.seats) o.push([l.set + plain, q, L.group.localToWorld(V(q.x, (q.y || 0) + (/sit|kneel/.test(q.act) ? 0.78 : 1.6) * (q.s || 1), q.z))]); }
  return o;
}
const put = (g, r) => { if (r.do === 'spawn_npc') { const id = r.id || r.npc, n = { id, npcId: r.npc, localId: r.id, at: r.location, model: r.model, loaded: true, obj: new THREE.Object3D(), yaw: 0, speed: 0, height: 1.75, rig: null }; n.pos = spots.has(r.location) || !r.location ? g.slotFor({ location: r.location, model: r.model }) : null; if (!n.pos) return; n.home = n.pos.clone(); n.obj.position.copy(n.pos); g.npcs.set(id, n); }
  else if (r.do === 'set_npc_task') { const n = g.npcs.get(r.id || r.npc) || [...g.npcs.values()].find((x) => x.npcId === r.npc); if (n) n.with = /follow/.test(r.task || ''); }
  else if (r.do === 'spawn_prop' && spots.has(r.location)) g.props.set(r.id, { id: r.id, localId: r.id, model: r.model, pos: g.locF0(r.location), obj: new THREE.Object3D() }); else if (r.do === 'despawn') { g.npcs.delete(r.id); g.props.delete(r.id); } };
const rows = [], open = [], sum = { missions: 0, scenes: 0, lines: 0, heads: 0 };
for (const f of fs.readdirSync(path.join(HERE, '../game/missions')).filter((x) => /\.json$/.test(x) && (!E.ONLY || x.includes(E.ONLY))).sort()) {
  const def = json('missions/' + f); const O = [(def.giver || {}).location, (def.trigger || {}).location, ...def.stages.flatMap((q) => (q.objectives || []).map((o) => o.location))].map((q) => spots.get(q)).find(Boolean); if (!O) { open.push(def.id); continue; }
  const g = world(def, O); if (!g) { open.push(def.id); continue; } sum.missions++; const talks = new Map((def.dialogue || []).filter((c) => c.kind === 'cutscene').map((c) => [c.id, c]));
  let where = (def.giver || {}).location; const go = (l) => { if (l && spots.has(l)) { where = l; g.state.pos.copy(g.locF0(l)); } }; go(where);
  const play = (id, st) => {
    const conv = talks.get(id); if (!conv) return; talks.delete(id); go(conv.hero_at); for (const n of g.npcs.values()) if (n.with) { n.pos = g.slotFor({ location: null }); n.home = n.pos.clone(); } sum.scenes++;
    lines(conv, id, 0); g.cine = null;
  }, lines = (conv, id, m) => {
    g.cine = { conv: id, line: null };
    for (const [i, l] of conv.lines.entries()) {
      try { g.onLine({ conversation: id, index: i, speaker: l.speaker, key: l.key || `x.${i}` }); if (!g.cameraUpdate(0.033)) { const h = g.state.pos; g.camera.position.set(h.x - Math.sin(g.state.camYaw) * 4, h.y + 2, h.z - Math.cos(g.state.camYaw) * 4); g.camera.lookAt(h.x, h.y + 1.5, h.z); } g.camera.updateMatrixWorld(true); } catch (e) { open.push(`${def.id} ${id} ${i}: ${String(e.message).slice(0, 80)}`); continue; }
      sum.lines++; const cam = g.camera, tan = Math.tan(cam.fov * Math.PI / 360); cam.updateMatrixWorld(true);
      for (const [set, q, h] of heads(g)) { sum.heads++; const p = h.clone().project(cam), d = h.distanceTo(cam.position), part = 24 / (2 * d * tan); if (p.z < 1 && Math.abs(p.x) < 1.02 && Math.abs(p.y) < 0.9 && part > 5) rows.push({ id: def.id, conv: id, i, set, seat: `${q.x.toFixed(1)}, ${q.z.toFixed(1)} ${q.act}`, part: +part.toFixed(1), d: +d.toFixed(1), x: +p.x.toFixed(2), hour: g.hub.clock.hour }); }
    }
  };
  const run = (A, st) => { for (const r of A || []) { if (r.do === 'set_time') { const h = r.hour ?? HOURS[r.time ?? r.value ?? r.name]; if (h === undefined) failSets.set('time ' + JSON.stringify(r), 1); else g.hub.clock.hour = h; } put(g, r); if (r.conversation) play(r.conversation, st); } }, by = new Map(def.stages.map((s) => [s.id, s])), seen = new Set(), q = [def.start_stage, ...by.keys()];
  // (the stages as they follow each other)
  const walk = (id) => { const st = by.get(id); if (!st || seen.has(id)) return; seen.add(id); g.runner.ctx.stageId = id; g.runner.ctx.stage = st; run(st.on_enter, st);
    for (const o of st.objectives || []) { go(o.location); if (o.target) play(o.target, st); if (o.params && o.params.conversation) play(o.params.conversation, st); } run(st.on_exit, st); const next = []; JSON.stringify([st.next, st.branches, st.objectives], (k, v) => { if (typeof v === 'string' && by.has(v)) next.push(v); return v; }); next.forEach(walk); };
  q.forEach(walk);
}
console.error = calm;
const MIN = Number(E.MIN || 8), plain = (r) => / \(great crowd\)$/.test(r.set), big = rows.filter((r) => !plain(r) && r.part >= 8), by = new Map(); for (const r of rows.filter((q) => !plain(q) && q.part >= MIN)) { const k = `${r.id} ${r.conv}`; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
console.log(`${sum.missions} missions, ${sum.scenes} scenes, ${sum.lines} lines, ${sum.heads} heads of those who only watch looked at`);
for (const [k, l] of by) { const best = new Map(); for (const r of [...l].sort((a, b) => b.part - a.part)) if (!best.has(r.set + r.seat)) best.set(r.set + r.seat, r); console.log(`  ${k}: lines ${[...new Set(l.map((r) => r.i))].join(', ')}; ${[...best.values()].slice(0, 5).map((r) => `${r.set} [${r.seat}] ${r.part} % at ${r.d} m (line ${r.i})`).join('; ')}`); }
check('nobody without a face is large in the picture of a scene', !big.length, big.length ? { heads: big.length, scenes: new Set(big.map((r) => r.id + r.conv)).size } : undefined);
check('the scenes were looked at, and the places built', sum.lines > (E.ONLY ? 0 : 2500) && sum.heads > (E.ONLY ? 0 : 500) && !failSets.size && open.length < sum.lines * 0.01, { lines: sum.lines, heads: sum.heads, not_built: [...failSets].slice(0, 3), open: open.slice(0, 3) });
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
