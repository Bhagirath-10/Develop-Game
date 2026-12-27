// Nobody stands in a camp fire: who is on his way to the place where a mission lays its fire, or stands idle there, goes to a free spot of the ring
// round it (src/game/fire_round.js).  The night at the banyan of ch11 with its own people, by the game's own spawnProp() and task(); then without the rule.
//   node preview/test_fire_round.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), pen = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createImageData' || k === 'getImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => pen), set: (o, k, v) => { o[k] = v; return true; } });
for (const [k, v] of Object.entries({ window: globalThis, matchMedia: () => ({ matches: false, addEventListener() {} }), location: { search: '', href: 'http://x/' }, localStorage: { getItem: () => null, setItem() {} }, addEventListener() {}, document: { createElement: () => ({ getContext: () => pen, style: {} }), addEventListener() {} } })) if (globalThis[k] === undefined) globalThis[k] = v;
async function load(cut) {
  const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'round_')), out = path.join(dir, 'o.mjs');
  const plugins = [{ name: 'cut', setup(b) { b.onLoad({ filter: /src[\\/]game[\\/](game|systems)\.js$/ }, (a) => { let s = fs.readFileSync(a.path, 'utf8'); for (const [f, x, y] of cut) if (a.path.endsWith(f)) { if (!s.includes(x)) throw new Error(`${f} has changed: ${x}`); s = s.replace(x, y); } return { contents: s, loader: 'js' }; }); } }];
  await build({ stdin: { contents: "export { Game } from './game.js'; export { MissionWorld } from './systems.js'; export { byFire } from './fire_round.js'; export * as THREE from 'three';", resolveDir: path.join(HERE, 'src/game') }, outfile: out, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'error', plugins });
  const M = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true }); return M;
}
const WHO = [['yudhishthira', 'prince_travel'], ['bhima', 'prince_travel'], ['arjuna', 'prince_travel'], ['nakula', 'prince_travel'], ['sahadeva', 'prince_travel'], ['draupadi', 'queen'], ['dhaumya', 'priest'], ['brahmins', 'brahmin']], d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function look(M, model = 'campfire_large', seen = false) {
  const V = M.THREE.Vector3, camera = new M.THREE.PerspectiveCamera(50, 2, 0.1, 500), P = Object.create(M.MissionWorld.prototype), hero = new V(60, 0, 0);
  const g = Object.assign(Object.create(M.Game.prototype), { npcs: new Map(), props: new Map(), nextId: 1, root: new M.THREE.Group(), state: { yaw: 0 }, c: { camera }, places: null, solid: null, settled: { put() {} }, world: { heightAt: () => 0 }, bus: { emit() {} }, runner: null });
  Object.assign(g, { heroF0: () => hero.clone(), onGround: (v) => v, ground: () => 0, spot: (v) => v, free: (v) => v, sceneOf: (v) => v, kmToF0: (k) => new V(k.x * 1000, 0, -k.y * 1000), f0ToKm: (v) => ({ x: v.x / 1000, y: -v.z / 1000 }) });
  if (seen) camera.position.set(0, 3, 14); else camera.position.set(0, 3, 500); camera.lookAt(0, 1, seen ? 0 : 900); camera.updateMatrixWorld(true);
  const step = (n, goal, dt, speed) => { const to = goal.clone().sub(n.pos), l = to.length(); if (l > 1e-6) n.pos.addScaledVector(to.normalize(), Math.min(l, speed * dt)); };
  g.sys = Object.assign(P, { g, ways: { clear: () => true, atEnd: () => false }, step, gap() {}, folk: null, dangers: {}, waits: () => false, passengerOf: () => null, paceOf: (n, v) => v, moveThing: (n, q) => { n.pos.copy(q); n.obj.position.copy(q); } });
  const man = (id, m, x, z, task = null, extra = {}) => { const n = { id, localId: id, model: m, pos: new V(x, 0, z), obj: new M.THREE.Group(), rig: null, task, ...extra }; n.obj.position.copy(n.pos); g.npcs.set(id, n); return n; };
  const lay = () => g.spawnProp(model, { x: 0, y: 0 }, { localId: 'fire' }), run = (s) => { for (let t = 0; t < s; t += 0.05) for (const n of g.npcs.values()) if (n.task === 'walk_to') g.sys.npcTask(n, hero, 0.05); };
  return { g, man, lay, run, far: () => [...g.npcs.values()].map((n) => d2(n.pos, { x: 0, z: 0 })), pair: () => { let m = 99; const L = [...g.npcs.values()]; L.forEach((a, i) => L.slice(i + 1).forEach((b) => { m = Math.min(m, d2(a.pos, b.pos)); })); return m; } };
}
const go = () => ({ task: 'walk_to', taskArgs: { x_km: 0, y_km: 0, location: 'loc_pramana_banyan' } });
function all(M) {
  const r = {};
  for (const [k, seen] of [['stood there', false], ['stood there, the player looks', true]]) { const w = look(M, 'campfire_large', seen); WHO.forEach(([id, m], i) => w.man(id, m, Math.sin(i) * (0.4 + 0.1 * i), Math.cos(i) * (0.4 + 0.1 * i))); const was = [...w.g.npcs.values()].map((n) => n.pos.clone()); w.lay(); const jump = Math.max(...[...w.g.npcs.values()].map((n, i) => d2(n.pos, was[i]))); w.run(6); r[k] = [Math.min(...w.far()), Math.max(...w.far()), w.pair(), jump]; }
  { const w = look(M); WHO.forEach(([id, m], i) => w.man(id, m, 14 + i, i % 2, null, go())); w.lay(); w.run(30); r['on their way'] = [Math.min(...w.far()), Math.max(...w.far()), w.pair()]; r.looks = [...w.g.npcs.values()].every((n) => M.byFire(w.g, n)); w.g.props.clear(); r.out = [...w.g.npcs.values()].some((n) => M.byFire(w.g, n)); r.told = [...w.g.npcs.values()].every((n) => n.arrivedAt === 'loc_pramana_banyan'); }
  { const w = look(M); w.lay(); WHO.forEach(([id, m], i) => w.man(id, m, 14 + i, i % 2, null, go())); w.run(30); r['come after it'] = [Math.min(...w.far()), Math.max(...w.far()), w.pair()]; }
  // left as they are
  const stays = (model, m, task, extra) => { const w = look(M, model), n = w.man('x', m, 0.5, 0, task, extra); w.lay(); w.run(5); return d2(n.pos, { x: 0.5, z: 0 }); };
  r.left = [stays('campfire_large', 'soldier', 'sit'), stays('campfire_large', 'soldier', 'follow_player'), stays('campfire_large', 'soldier_wounded', null), stays('campfire_large', 'soldier', null, { down: true }), stays('campfire_large', 'soldier', null, { borne: true }), stays('campfire_large', 'horse_bay', null), stays('fire_altar_square', 'priest', null), stays('burning_pyre', 'priest', null), stays('lac_house_burning', 'guard', null), stays('deadwood_pile_x6', 'guard', null)];
  return r;
}
let bad = 0; const say = (t, ok, v) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${t} ${JSON.stringify(v, (k, x) => (typeof x === 'number' ? +x.toFixed(2) : x))}`); };
const good = ([near, far, pair]) => near > 1.8 && far < 4.2 && pair > 0.9, r = all(await load([])), KEYS = ['stood there', 'stood there, the player looks', 'on their way', 'come after it'];
for (const k of KEYS) say(`${k}: nobody nearer than 1.8 m to the middle of the fire, none in another`, good(r[k]), r[k]);
say('who is seen walks there, he is not lifted', r['stood there, the player looks'][3] < 0.01, r['stood there, the player looks'][3]);
say('the mission hears that they have come to the place', r.told, r.told);
say('they look into the fire, and no more once it is gone', r.looks && !r.out, [r.looks, r.out]);
say('who sits, follows, is hurt, down or carried, a horse, and who stands at an altar, a pyre, a burning house or a pile of wood stays', Math.max(...r.left) === 0, r.left);
const o = all(await load([['game.js', 'fireLaid(this, p);', ''], ['systems.js', 'besideFire(this.g, n, this.g.onGround(this.g.kmToF0({ x: a.x_km, y: a.y_km })))', 'this.g.onGround(this.g.kmToF0({ x: a.x_km, y: a.y_km }))']]));
say('without the rule they stand in it', KEYS.every((k) => !good(o[k])), KEYS.map((k) => o[k][0]));
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
