// The player's chariot and the people of the story: who rides with him stands on its floor (src/game/aboard.js), and every
// stage whose goal says "Drive <name>" has him as its passenger; in a scene it stands off from those who talk (ridepath.js
// talkRoom); no hint of the fight names a button a driver does not have (tactics_words.js hintFits).  No browser.   node preview/test_aboard.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'aboard_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs');
fs.writeFileSync(entry, `export { Aboard, PLACES } from ${JSON.stringify(path.join(HERE, 'src/game/aboard.js'))}; export { talkRoom } from ${JSON.stringify(path.join(HERE, 'src/game/player/ridepath.js'))}; export { hintFits, TW } from ${JSON.stringify(path.join(HERE, 'src/game/player/tactics_words.js'))}; export { CHARIOT } from ${JSON.stringify(path.join(HERE, 'src/game/player/mount.js'))}; export * as THREE from 'three';`);
globalThis.self = globalThis;
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], loader: { '.glsl': 'text' } });
const { Aboard, PLACES, CHARIOT, THREE, talkRoom, hintFits, TW } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let n = 0, bad = 0;
const ok = (yes, text) => { n++; if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${text}`); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function world() {
  const car = { pos: V(100, 5, 50), yaw: 0.7 }, mount = { driving: true, chariot: car }, list = new Set();
  const g = { root: { position: V(10, 0, 20) }, c: { heroControls: { mount } }, cine: null, onGround: (p) => { p.y = 5; return p; }, free: (p) => p };
  const sys = { g, vehicle: 'obj_karna_chariot', ox: null, passengerOf: (x) => list.has(x), moveThing: (x, p) => { x.pos.copy(p); x.obj.position.copy(p); } };
  const man = (side) => { const m = { id: 'm' + side, rig: {}, task: null, pos: V(90 + side, 5, 32), obj: new THREE.Group(), yaw: 0, speed: 3 }; list.add(m); return m; };
  const A = new Aboard(sys), run = (s) => { for (let t = 0; t < s; t += 0.05) A.update(0.05); };
  return { car, mount, g, sys, list, man, A, run, local: (m) => { const d = m.pos.clone().add(g.root.position).sub(car.pos), s = Math.sin(car.yaw), c = Math.cos(car.yaw); return { x: d.x * c - d.z * s, y: d.y, z: d.x * s + d.z * c }; } };
}
const onFloor = (p) => Math.abs(p.x) < 0.575 && Math.abs(p.z) < 0.475 && Math.abs(p.y - CHARIOT.deck) < 0.1;

{ const W = world(), k = W.man(2);
  ok(W.A.take(k), 'beside the chariot he steps up'); W.run(1);
  ok(onFloor(W.local(k)) && k.yaw === W.car.yaw && k.speed === 0, 'he stands on the floor, inside the rails, looking ahead, not walking');
  ok(Math.hypot(W.local(k).x, W.local(k).z - 0.05) > 0.42, 'and not inside the driver');
  W.car.pos.add(V(40, 0, -25)); W.car.yaw = -2; W.run(0.05); ok(onFloor(W.local(k)), 'the chariot drives and turns: he is on it');
  W.list.delete(k); W.run(0.2); ok(onFloor(W.local(k)), 'the next goal is not a drive: he stays on while nothing else is asked of him');
  W.g.cine = {}; W.run(0.05); const p = W.local(k); ok(!W.A.on.size && Math.abs(p.y) < 0.01 && Math.abs(p.x) > 1.2, 'a scene: he stands on the ground beside the wheel'); W.g.cine = null;
  k.pos.copy(W.car.pos).sub(W.g.root.position); W.list.add(k); W.A.take(k); W.run(1); k.task = 'fight_player'; W.list.delete(k); W.run(0.05); ok(!W.A.on.size, 'he has to fight: down'); }
{ const W = world(), a = W.man(1), b = W.man(2), c = W.man(3); ok(W.A.take(a) && W.A.take(b) && !W.A.take(c), 'two fit on the floor, the third keeps by the chariot'); W.run(1);
  ok(W.local(a).x * W.local(b).x < 0 && a.pos.distanceTo(b.pos) > 0.6, 'one on each side'); W.mount.driving = false; W.run(0.05); ok(!W.A.on.size && a.pos.y === 5 && b.pos.y === 5, 'the player gets off: they step down'); }
{ const W = world(), far = W.man(2); far.pos.x += 30; ok(!W.A.take(far), 'thirty metres off he has to come first'); const o = W.man(2); W.sys.ox = {}; ok(!W.A.take(o), 'no place on the bullock cart among its sacks'); }
void PLACES;

{ const at = V(0, 0, 0), ring = [0, 1, 2, 3, 4, 5].map((i) => V(2 * Math.sin(i), 0, 2 * Math.cos(i))), T = talkRoom(at, 0, ring), to = T && V(T[1] * T[0], 0, T[2] * T[0]);
  ok(T && T[0] <= 6 && talkRoom(to, 0, ring) === null, `in the middle of the ring of those who talk, people behind it too: ${T && T[0]} m off, and nobody is near the horses`);
  const W = talkRoom(at, 0, ring, (x, z) => z < 0); ok(W && W[2] === -1 && talkRoom(V(0, 0, -W[0]), 0, ring) === null, `walls beside and before it: ${W && W[0]} m back`); ok(talkRoom(at, 0, ring, () => false) === null, 'no room anywhere: it stays');
  ok(talkRoom(at, 0, [V(2, 0, 1), V(-2.4, 0, 0)]) === null, 'people beside the wheels: it stays where it is'); ok(talkRoom(at, 0, [V(0, 0, 4)])[0] === 1, 'one before the horses: a metre'); }
{ const button = /block|roll|strike|shield/i, driver = Object.keys(TW.en).filter((k) => /^t_hint_/.test(k) && hintFits(k, 'chariot'));
  ok(driver.every((k) => !button.test(TW.en[k])), `on the chariot: only ${driver.join(', ')}`); ok(Object.keys(TW.en).filter((k) => /^t_hint_/.test(k)).every((k) => hintFits(k, 'melee')), 'in a fight on foot all of them'); }

// the missions: "Drive <someone> ..." and he is the passenger
const D = path.join(HERE, '../game/missions'); let seen = 0;
for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.json')).sort()) {
  const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), ids = new Map();
  for (const s of m.stages) for (const a of [...(s.on_enter || []), ...(s.on_exit || [])]) if (a.do === 'spawn_npc') ids.set(a.id, a.npc);
  for (const s of m.stages) for (const o of s.objectives) {
    if (o.type !== 'drive_chariot') continue; const p = (o.params || {}).passenger, w = /^(?:Drive|Get) (Karna|the prince|the old king|the king)\b(?!')/.exec(o.hud.en); if (!p && !w) continue; seen++;
    if (p) ok(ids.has(p) || [...ids.values()].includes(p), `${m.id} ${s.id}: the passenger ${p} is somebody of the mission`); else ok(false, `${m.id} ${s.id}: "${o.hud.en}" has no passenger`);
  }
}
ok(seen > 10, `${seen} drives with somebody on the chariot`);
console.log(`${bad ? 'FAILED' : 'PASSED'}: ${n - bad} of ${n} checks`); process.exit(bad ? 1 : 0);
