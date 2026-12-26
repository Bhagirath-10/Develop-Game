// Where the head of somebody is, for the camera of a scene (game.js face()): it glides, so that the picture does not nod with
// every gesture, but it goes with his body.  Kshema stood inside Yudhishthira and was set 1.2 m aside as his line began; his
// head came after him in a third of a second, and the picture was chosen for a head inside another man's.
//   node test_head_at_once.mjs
import { code } from './doc21_world.mjs';
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${extra === undefined ? '' : JSON.stringify(extra)}`); };
const real = performance.now; let t = 1000; performance.now = () => t;
async function look(cut) {
  const M = await code(cut), V = M.THREE.Vector3, g = Object.create(M.Game.prototype), body = new M.THREE.Object3D(), root = new M.THREE.Object3D(), bone = new M.THREE.Object3D(); body.add(root); root.add(bone); bone.position.set(0, 1.5, 0);
  const n = { pos: new V(), obj: body, height: 1.75, rig: { root, bones: { 'DEF-spine.006': bone } } }; Object.assign(g, { root: new M.THREE.Group(), sceneOf: (v) => v.clone(), state: { pos: new V(50, 0, 0) }, c: { hero: { rig: { height: 1.75, bones: { 'DEF-spine.006': bone } } } } });
  const go = (x, y, z) => { n.pos.set(x, y, z); body.position.copy(n.pos); }, rest = () => { for (let i = 0; i < 20; i++) { t += 100; g.face(n); } }, off = () => { const f = g.face(n); return Math.hypot(f.x - n.pos.x, f.z - n.pos.z); };
  const r = {}; rest(); go(1.2, 0, 0); r.aside = off(); rest(); go(1.2, 0.55, 2); r.up = Math.abs(g.face(n).y - (n.pos.y + 1.59)); rest();
  r.walk = 0; for (let i = 0; i < 20; i++) { t += 40; go(n.pos.x + 0.056, n.pos.y, n.pos.z); r.walk = Math.max(r.walk, off()); }
  r.ride = 0; for (let i = 0; i < 20; i++) { t += i % 2 ? 30 : 60; go(n.pos.x + (i % 2 ? 0.3 : 0.6), n.pos.y, n.pos.z); r.ride = Math.max(r.ride, off()); }
  // (he bows: half a metre forward and down in one picture; the camera follows softly, as before)
  rest(); bone.position.set(0, 1.0, 0.6); t += 16; const a = g.face(n); r.bow = Math.hypot(a.z - n.pos.z, a.y - n.pos.y - 1.59); rest(); const b = g.face(n); r.bowed = Math.hypot(b.z - n.pos.z - 0.6, b.y - n.pos.y - 1.09); bone.position.set(0, 1.5, 0); rest();
  // (a step of the ground, 12 cm: no nod)
  const y = g.face(n).y; go(n.pos.x, n.pos.y + 0.12, n.pos.z); t += 16; r.step = g.face(n).y - y;
  // (out of the picture: crowd.js leaves his root alone, and he is set 1.6 m aside and turned; asked for the first time in a while)
  rest(); body.updateMatrixWorld(true); root.matrixWorldAutoUpdate = false; t += 2000; go(n.pos.x + 1.6, n.pos.y, n.pos.z); r.unseen = off(); const m = root.matrixWorld.elements[12]; t += 600; r.unseen = Math.max(r.unseen, off()); r.drawn = Math.abs(root.matrixWorld.elements[12] - m);
  // (in every place a man can have: standing, on a saddle or a cart that turns, lying across a shoulder, a small one; moved and turned out of the picture)
  r.places = 0; for (const [seat, tilt, size] of [[0, 0, 1], [1.3, 0, 1], [0.9, -0.4, 1.06], [1.4, Math.PI / 2, 1], [0, -Math.PI / 2, 1], [0, 0, 0.7]]) for (const under of [0, 1]) {
    const o = new M.THREE.Object3D(), car = new M.THREE.Object3D(), R = new M.THREE.Object3D(), h = new M.THREE.Object3D(); o.add(car); (under ? car : o).add(R); R.add(h); h.position.set(0.05, 1.5, 0.1); R.position.y = seat; R.rotation.x = tilt; R.scale.setScalar(size); car.position.set(0, 0, 0.6); car.rotation.y = 0.5; g.root.add(o);
    const x = { pos: new V(3, 0, 3), obj: o, height: 1.75, rig: { root: R, bones: { 'DEF-spine.006': h } } }; o.position.copy(x.pos); o.updateMatrixWorld(true); R.matrixWorldAutoUpdate = false; t += 2000; g.face(x);
    x.pos.set(4.1, 0.2, 2.2); o.position.copy(x.pos); o.rotation.y = 1.9; car.rotation.y = -0.8; t += 2000; const a = g.face(x); t += 600; const b = g.face(x); R.matrixWorldAutoUpdate = true; o.updateMatrixWorld(true); t += 600; const want = g.face(x); r.places = Math.max(r.places, a.distanceTo(want), b.distanceTo(want)); }
  return r;
}
const r = await look(null); for (const k in r) r[k] = +r[k].toFixed(3);
say('set 1.2 m aside: his head is over his body at once', r.aside < 0.01, r.aside); say('set down on a higher place: at once as well', r.up < 0.01, r.up);
say('he walks, or rides fast with uneven pictures: his head stays over him', r.walk < 0.01 && r.ride < 0.01, [r.walk, r.ride]);
say('he bows: the camera follows softly, and gets there', r.bow < 0.08 && r.bowed < 0.02, [r.bow, r.bowed]); say('a step of the ground does not nod', r.step < 0.02, r.step);
say('out of the picture and set 1.6 m aside: his head is over his body, and what is drawn is not touched', r.unseen < 0.01 && r.drawn === 0, [r.unseen, r.drawn]);
say('standing, on a saddle, on a cart, over a shoulder, lying, a child: moved and turned out of the picture, his head is where it will be drawn', r.places < 0.01, r.places);
const u = await look([['game/game.js', 'if (R && R.parent && !R.matrixWorldAutoUpdate) {', 'if (0) {']]); say('without that line his head is where he was drawn last', u.unseen > 1.5 && u.places > 0.5, [+u.unseen.toFixed(2), +u.places.toFixed(2)]);
const c = await look([['game/game.js', 'was.p.add(d); }', '}']]); say('without the line his head is still where he stood', c.aside > 1, +c.aside.toFixed(2));
performance.now = real; console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
