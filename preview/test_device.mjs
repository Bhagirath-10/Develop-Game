// The copy of Drupada's device the archers of ch05_the_bow_contest shoot at (big_scenes.js deviceCopy, systems.js setupDevice).
// Without a browser: it stands 25 m before him with its face to him, high over him; its wheel turns before the mark and is open
// in the middle; an arrow shot at the mark goes through that opening and hits; the shape is small.
//   node test_device.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { code } from './doc21_world.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), M = await code(), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
let bad = 0; const ok = (yes, text) => { if (!yes) bad++; console.log(`${yes ? 'PASS' : 'FAIL'} ${text}`); };
const m = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions/ch05_the_bow_contest.json'), 'utf8')), s = m.stages.find((q) => q.id === 'turning_target'), d = s.objectives[0], put = s.on_enter.find((a) => a.id === d.target);
const look = M.bigProp(put.model); ok(look && look.userData.mark > 6, `${put.model}: its mark hangs ${look && look.userData.mark} m high`);
let tris = 0; look.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); ok(tris < 6000, `${tris} triangles`);
// nobody stands between him and the marks: with men ahead he is turned to the next free way, with men all round to the way with the fewest
{ const men = (L) => new Map(L.map((p, i) => [i, { pos: p }])), W = Object.create(M.MissionWorld.prototype), hero = V(10, 0, 20), way = (L) => { Object.assign(W, { ways: null, g: { state: { yaw: 0 }, npcs: men(L) } }); const w = W.aimWay(hero, 15, 3.8); return Math.round(Math.atan2(w.x, w.z) * 180 / Math.PI); };
  const ring = Array.from({ length: 16 }, (_, i) => V(10 + Math.sin(i * Math.PI / 8) * 12, 0, 20 + Math.cos(i * Math.PI / 8) * 12));
  ok(way([]) === 0 && way([V(10, 0, 8)]) === 0, 'targets: straight ahead when nobody stands there'); const a = way([V(10, 0, 30)]); ok(Math.abs(a) >= 22, `targets: a man 10 m ahead, so ${a} degrees aside`);
  const b = way([V(10, 0, 42)]); ok(Math.abs(b) >= 22, `targets: a man 7 m behind them, so ${b} degrees aside`); ok(Number.isFinite(way(ring)), 'targets: men on every side, he still gets a way'); }
for (const yaw of [0, 1, 2.5, -2]) {
  const hero = V(100, 3, 50), root = new T.Group(), x = { obj: new T.Group(), pickups: [], look, model: put.model, pos: V() }; root.add(x.obj); x.obj.add(look);
  const g = { npcs: new Map(), state: { yaw }, root, straw: [], heroF0: () => hero.clone(), onGround: (p) => { p.y = 3; return p; } }, W = Object.create(M.MissionWorld.prototype); Object.assign(W, { g, ways: null, saveStraw: null });
  W.setupDevice(d, x); root.updateMatrixWorld(true); const t = g.straw[0], mark = t.pos.clone().add(V(0, 1.25, 0)), away = Math.hypot(mark.x - hero.x, mark.z - hero.z);
  const wheel = look.children[1], hub = wheel.getWorldPosition(V()), face = V(0, 0, 1).applyQuaternion(wheel.getWorldQuaternion(new T.Quaternion())), to = hero.clone().sub(mark).setY(0).normalize();
  let hits = 0, through = 0; for (const draw of [0.6, 1]) {
    const speed = 14 + 28 * draw, from = hero.clone().add(V(0, 1.45, 0)), fly = new M.ArrowFlight(root, { targets: () => [{ id: t.id, kind: 'straw', centre: mark, radius: 0.62 }], solids: () => [] });
    let was = from.clone(), at = null, end = null; fly.fire(from, M.aimDirection(from, mark, speed).multiplyScalar(speed), 'player', { onLand: (a, q) => { end = q; } });
    for (let i = 0; i < 600 && fly.flying.length; i++) { const a = fly.flying[0]; fly.update(1 / 120); const p = a.pos; const k0 = was.clone().sub(hub).dot(face), k1 = p.clone().sub(hub).dot(face); if (!at && k0 > 0 && k1 <= 0) at = was.clone().lerp(p, k0 / (k0 - k1)); was = p.clone(); }
    if (end && end.id === t.id) hits++; if (at && at.distanceTo(hub) < 0.74) through++;
  }
  ok(Math.abs(away - 25) < 0.1 && face.dot(to) > 0.99 && hub.distanceTo(hero) < mark.distanceTo(hero), `looking to ${yaw}: it stands ${away.toFixed(1)} m off, its face to him, the wheel before the mark`);
  ok(hits === 2 && through === 2, `looking to ${yaw}: a full and a half drawn shot go through the wheel (${through}) and hit the mark (${hits})`);
}
ok(s.on_exit.some((a) => a.do === 'despawn' && a.id === d.target), 'it is gone when he goes to the field');
console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
