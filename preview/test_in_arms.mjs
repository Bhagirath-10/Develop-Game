// What he brings is to be seen in his arms (src/game/in_arms.js): the player walked with empty hands in most of the goals that
// say "take the arrows to the line".  Without a browser:
//   1. over every mission: each goal of the type "deliver" shows a thing, or has a reason not to (WHY);
//   2. each thing is a small mesh of its own, no bigger than two arms can hold, on the phone cheap enough (one draw);
//   3. he has it from the moment he took it: nothing before; in his arms as he walks, on his back in a fight, on the ground in a
//      scene, before him in the saddle, beside him in the car; at the place it lies there, a person has it; never left behind;
//   4. the page calls it (systems.js) and his arms go under it (player/hero.js).
//   node test_in_arms.mjs        LIST=1: every goal and its thing
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'), out = path.join(HERE, 'out', `in_arms_${process.pid}.mjs`);
const any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : any), set: () => true, apply: () => any, construct: () => any });
globalThis.window ??= globalThis; globalThis.self ??= globalThis; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.document ??= { hidden: false, body: any, head: any, documentElement: { lang: 'en' }, createElement: () => ({ getContext: () => any, style: {} }), createElementNS: () => any, getElementById: () => null, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };
fs.mkdirSync(path.dirname(out), { recursive: true });
await build({ stdin: { contents: "export * from './src/game/in_arms.js'; export * as THREE from 'three';", resolveDir: HERE }, bundle: true, format: 'esm', outfile: out, logLevel: 'error', loader: { '.txt': 'text', '.glsl': 'text' } });
let M; try { M = await import(out); } finally { fs.rmSync(out, { force: true }); }
const { broughtBy, thingOf, thingMesh, InArms, PLACES, THREE } = M;
let failed = 0; const say = (what, ok, d = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${typeof d === 'string' ? d : JSON.stringify(d)}`); };

// 1. ------------------------------------------------ every goal
const WHY = { bow_bundle: 'the bows are shown by game.js onItems', standard: 'the standard is shown by game.js onItems', wooden_bird: 'on its pole', horse_string: 'horses', litter: 'two men carry them', nishka: 'coins' };
const none = []; let all = 0, shown = 0, borne = 0, led = 0; const kinds = new Map();
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) { const m = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); for (const s of m.stages || []) for (const o of s.objectives || []) {
  if (o.type !== 'deliver') continue; all++; if (o.params && o.params.carry) { borne++; continue; }
  const name = broughtBy(o), k = name && thingOf(name); if (process.env.LIST) console.log(`   ${m.id}/${s.id}/${o.id}  ${name || o.target}: ${k || '-'}`);
  if (k) { shown++; kinds.set(k, (kinds.get(k) || 0) + 1); } else if (!name) led++; else if (!Object.keys(WHY).some((w) => name.includes(w))) none.push(`${m.id}/${s.id}: ${name}`);
} }
say('every goal of bringing something shows it, or has its reason', !none.length, none.length ? none : { goals: all, shown, 'carried by the arms already (carry)': borne, 'a person or a beast that comes along': led });
say('at least 65 goals show a thing in his arms', shown >= 65, { shown });

// 2. ------------------------------------------------ the things
const bad = []; for (const k of kinds.keys()) { const g = thingMesh(k).geometry; g.computeBoundingBox(); const b = g.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z, t = (g.index ? g.index.count : g.attributes.position.count) / 3; if (w > 2.1 || h > 1.1 || d > 0.95 || Math.abs(b.min.y) > 0.12 || t > 2600) bad.push(`${k} ${[w, h, d].map((x) => x.toFixed(2))} from ${b.min.y.toFixed(2)}, ${t} triangles`); }
say('each thing is one small mesh that lies on its own foot', !bad.length, bad.length ? bad : [...kinds].map(([k, n]) => `${k} ${n}`).join(', '));

// 3. ------------------------------------------------ when and where
const hooks = {}, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), inv = new Map(), hero = V();
const g = { bus: { on: (e, f) => { hooks[e] = f; } }, hub: { inventory: { count: (i) => inv.get(i) || 0 } }, runner: { ctx: {}, tracker: { active: [] } }, root: new THREE.Group(), state: { yaw: 0 }, cine: null, heroF0: () => hero.clone(), onGround: (v) => v.setY(0), free: (v) => v,
  c: { hero: { obj: new THREE.Group() }, heroControls: { moves: {}, mount: {}, melee: {}, weapons: { drawn: false }, bow: {}, acts: {} } } };
const sys = { g, loads: { on: null }, heroHp: 100, vehicle: null }; g.sys = sys; const A = new InArms(sys), H = g.c.heroControls, up = (dt = 1) => { A.update(dt); return A.testApi(); };
const goal = { def: { id: 'bring', type: 'deliver', target: 'item_arrow_bundles', location: 'loc_x', params: {} }, state: 'active', n: 0 }; g.runner.tracker.active = [goal];
say('he has not taken it yet: nothing is in his arms', !up().seen && !A.pose()); inv.set('item_arrow_bundles', 3);
let r = up(); say('he has it: a bundle of arrows in his arms, and they go under it', r.seen && r.kind === 'arrows' && r.at === 'arms' && !!A.pose(), r);
H.weapons.drawn = true; r = up(); say('he fights: it is on his back, his arms are free', r.at === 'back' && !A.pose(), r); H.weapons.drawn = false; up(); r = up(); say('and back in his arms after it', r.at === 'arms', r);
{ const F = new THREE.Group(), W = H.weapons, cut = [], was = g.runner.tracker.active; const test = (kind, front) => { W.drawn = true; up(); A.drop(); A.want = () => ({ kind, id: 'x', def: {} }); up(); const b = new THREE.Box3().setFromObject(A.mesh); if (A.at !== 'back' || b.max.z > front + 1e-6) cut.push(`${kind} ${b.max.z.toFixed(2)}`); };          // (30 Dec: each of the 23 things stood in the shield on his back)
  W.frames = { back: F }; for (const k of kinds.keys()) { W.attached = { shield: { bone: F } }; test(k, -0.325); W.attached = {}; test(k, -0.23); } delete A.want; A.drop(); W.drawn = false; g.runner.tracker.active = was; up(); up(); say('on his back each thing lies outside the shield and the bow', !cut.length, cut); }
g.cine = {}; r = up(); say('a scene of the story: it stands at his feet', r.at === 'feet' && !A.pose(), r); g.cine = null; H.mount.riding = true; r = up(); say('in the saddle: before him', r.at === 'saddle', r); H.mount.riding = false; H.mount.driving = true; r = up(); say('in a car: on its floor', r.at === 'car', r); H.mount.driving = false;
up(); const m0 = A.mesh; hooks.ObjectiveCompleted({ objectiveId: 'bring' }); goal.state = 'done'; r = up(0.1); say('brought to a place: it lies there on the ground, not in his arms', !r.kind && r.left === 1 && m0.parent === g.root && Math.hypot(m0.position.x, m0.position.z) < 2, r);
hero.set(200, 0, 0); r = up(); say('and is gone when he is far away', r.left === 0 && !m0.parent, r); hero.set(0, 0, 0);
goal.state = 'active'; goal.def.params.deliver_to = 'npc_x'; up(); hooks.ObjectiveCompleted({ objectiveId: 'bring' }); goal.state = 'done'; r = up(); say('given to a person: gone', !r.kind && !r.left, r);
const col = { def: { id: 'draw', type: 'collect', target: 'obj_water_jars' }, state: 'active', n: 0 }, jar = { def: { id: 'to_tent', type: 'deliver', target: 'obj_water_jars', location: 'loc_y', params: { after: 'draw' } }, state: 'waiting', n: 0 }; g.runner.tracker.active = [col, jar];
r = up(); say('a thing he has to fetch first: nothing before the first piece', !r.seen, r); col.n = 1; r = up(); say('from the first piece on he carries it', r.kind === 'jar' && r.seen, r); A.reset(); say('the mission ends: nothing is left', !A.testApi().seen && !g.c.hero.obj.children.length);
say('it does not slow him down: nothing here touches his speed', !/speed|slow/.test(fs.readFileSync(path.join(HERE, 'src/game/in_arms.js'), 'utf8').replace(/\/\/.*/g, '')));

// 4. ------------------------------------------------ the page
const src = (f) => fs.readFileSync(path.join(HERE, 'src/game', f), 'utf8');
say('the page makes it, keeps it up to date and takes it away', /this\.inArms = new InArms\(this\)/.test(src('systems.js')) && /this\.inArms\.update\(dt\)/.test(src('systems.js')) && /this\.inArms\.reset\(\)/.test(src('systems.js')));
say('his arms take the pose', /inArms[^;]*ia && ia\.pose\(\)|ip = ia && ia\.pose\(\)/.test(src('player/hero.js')));
console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
