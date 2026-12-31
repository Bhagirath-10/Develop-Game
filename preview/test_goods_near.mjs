// The small goods of the streets on a phone (src/life.js NearProps): a kind is a draw, and thirty kinds stand in every street.
//  - a small thing ends where it is too small to be missed, by its size; it goes 3 m later than it comes, so nothing flickers
//  - carts and stalls stay as far as before; in a scene and through a lens everything stands; without `ends` (a computer) nothing changes
//  - a kind of which nothing is in the picture is not drawn, and is drawn again when he turns round
//  - what throws a shadow (the full models near him) stays also behind the camera: its shadow falls into the picture
//   node preview/test_goods_near.mjs        (no browser)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = import.meta.dirname, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'goods-')), src = (f) => JSON.stringify(path.join(HERE, 'src', f)), out = path.join(dir, 'o.mjs');
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = { search: '', href: 'http://x/', origin: 'http://x', hostname: 'x', pathname: '/' }; globalThis.addEventListener = () => {}; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
await build({ stdin: { contents: `export * as THREE from 'three'; export { NearProps } from ${src('life.js')}; export { TownHidden } from ${src('render/town_hidden.js')}; export { World } from ${src('world.js')};`, resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.glsl': 'text', '.txt': 'text' } });
const { THREE, NearProps, TownHidden, World } = await import(pathToFileURL(out).href); fs.rmSync(dir, { recursive: true, force: true });
let bad = 0; const check = (what, ok, x) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${x !== undefined ? ' ' + JSON.stringify(x) : ''}`); };
const NEAR = 14, V = (x, z) => new THREE.Vector3(x, 0, z);
function street(things, ends, shadows = true) {
  const p = new NearProps({}, '', { far: 70, lod0: NEAR, ends, shadows }); p.ready = true;
  for (const [id, w, h] of [['pot', 0.4, 0.4], ['cot', 1.9, 0.6], ['cart', 4, 2]]) {
    const scene = new THREE.Group(); for (const n of [0, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial()); m.geometry.translate(0, h / 2, 0); m.name = `${id}_LOD${n}`; scene.add(m); } p.add(id, { scene });
  }
  const group = new THREE.Group(), world = { tiles: new Map([['t', { group, place: { life: things.map(([id, x, z]) => ({ type: 'prop', id, pos: [x, -z], z: 0, rot: 0 })) } }]]) };
  const n = (id) => p.models.get(id).lod.reduce((s, l) => s + l[0].im.count, 0), im = (id, l) => p.models.get(id).lod[l][0].im; return { p, world, n, im, at: (x, z) => p.update(world, V(x, z)) };
}
const eye = (yaw, fov = 55) => { const c = new THREE.PerspectiveCamera(fov, 800 / 360, 0.15, 900); c.position.set(0, 2.5, 0); c.rotation.y = yaw; c.updateMatrixWorld(); return c; };      // (yaw 0: it looks to -z)
const ENDS = 50, POT = Math.max(20, 0.4 * ENDS), COT = Math.sqrt(1.9 * 0.6) * ENDS;

{ const s = street([['pot', 0, -30], ['cot', 0, -30], ['cart', 0, -60]], ENDS); s.at(0, 0);
  check('30 m off: the pot has ended, the cot stands, and the cart at 60 m', !s.n('pot') && s.n('cot') === 1 && s.n('cart') === 1);
  s.at(0, -30 + POT - 0.5); check('he comes near: the pot stands', s.n('pot') === 1); s.at(0, -30 + POT + 2.5); check('2.5 m back past its end: it still stands', s.n('pot') === 1);
  s.at(0, -30 + POT + 3.5); check('3.5 m back: it goes', !s.n('pot')); s.at(0, -30 + POT + 2.5); check('and does not come again before its end', !s.n('pot'));
  s.at(0, -30 + COT + 3.5); check('the cot ends by its size', !s.n('cot'));
  s.p.whole = true; s.at(0, 0); check('in a scene all stand', s.n('pot') === 1 && s.n('cot') === 1); }
{ const s = street([['pot', 0, -60], ['cot', 0, -69]], 0); s.at(0, 0); check('on a computer the ends are as before', s.n('pot') === 1 && s.n('cot') === 1); }
{ // the ball round both pots lies round the hero: three.js alone draws them although both are behind and beside the picture
  const s = street([['cot', 30, 10], ['cot', -30, 10], ['cart', 0, 40], ['cart', 2, 45]], ENDS); s.at(0, 0); const im = s.im('cot', 1), f = new THREE.Frustum(), c = eye(0); f.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
  im.updateMatrixWorld(); const ball = f.intersectsObject(im); s.p.look(c); check('nothing of a kind in the picture: it is not drawn (before, the ball round them was in it)', ball && im.count === 2 && !im.visible, { ball });
  s.p.look(eye(-Math.PI / 2)); check('he turns to one: drawn', im.visible && !s.im('cart', 1).visible); s.p.look(eye(Math.PI)); check('round to the carts: those are drawn', s.im('cart', 1).visible && !im.visible); s.p.look(eye(0)); check('and away again: not drawn', !im.visible && !s.im('cart', 1).visible);
  s.at(0, 1); check('laid out anew: a kind that stands is ready to be drawn', im.visible); }
{ const s = street([['cot', -50, 1], ['cot', 0, -50]], 60); s.at(0, 0); s.p.look(eye(0)); check('one of two in the picture: drawn', s.im('cot', 1).visible);
  const e = street([['cot', -23.5, -20]], ENDS); e.at(0, 0); e.p.look(eye(0)); check('a cot whose corner alone looks into the picture: drawn', e.im('cot', 1).visible); }
{ const s = street([['cart', 0, 6], ['cart', 3, 30]], ENDS); s.at(0, 0); s.p.look(eye(0)); const a = s.im('cart', 0), b = s.im('cart', 1);
  check('a cart 6 m behind the camera keeps its shadow: the full model stays, and it is the one that throws it', a.visible && a.castShadow && a.count === 1);
  check('the far one behind it is not drawn, and never threw a shadow', !b.visible && !b.castShadow && b.count === 1); }
{ // the play: laid out anew every 4 m, whole in a scene and through a lens
  const s = street([['pot', 0, -30]], ENDS); let n = 0; const up = s.p.update.bind(s.p); s.p.update = (w, c) => { n++; up(w, c); }; const w = { props: s.p, tiles: s.world.tiles, lookProps: World.prototype.lookProps }, c = eye(0);
  w.lookProps(c, true, V(0, 0), false); s.at(0, 0); n = 0; w.lookProps(c, true, V(0, -3), false); check('3 m on: nothing is laid out', n === 0); w.lookProps(c, true, V(0, -4.5), false); check('4.5 m on: once', n === 1);
  w.lookProps(c, true, V(0, -4.5), true); check('a scene begins: the pot stands', n === 2 && s.n('pot') === 1); w.lookProps(c, true, V(0, -4.5), true); check('and only once', n === 2);
  w.lookProps(c, true, V(0, -4.5), false); check('the scene ends: as before', !s.n('pot')); w.lookProps(eye(0, 20), true, V(0, -4.5), false); check('through a lens: it stands', s.n('pot') === 1);
  n = 0; w.lookProps(c, false, V(0, -40), false); check('not a phone: not touched', n === 0);
}
{ // a kind that comes late (on a phone they are read one after the other) in the middle of a scene: what the look has hidden behind houses stays hidden (render/town_hidden.js formOf)
  const s = street([['pot', 0, -8], ['cot', 0, -9], ['cart', 0, -30]], 0), late = s.p.models.get('cart'), T = TownHidden.prototype, form = () => T.formOf({ tiles: new Map(), props: s.p }); s.p.models.delete('cart'); s.at(0, 0); const f0 = form(), v0 = s.im('pot', 0).instanceMatrix.version;
  s.at(0, 0); check('laid out again just as it lay: nothing is sent to the card, no hidden house comes back', form() === f0 && s.im('pot', 0).instanceMatrix.version === v0);
  s.p.models.set('cart', late); s.at(0, 0); check('a kind comes late: it stands there, and no hidden house comes back', s.n('cart') === 1 && s.im('cart', 1).instanceMatrix.version > 0 && form() === f0, { before: f0, now: form() });
  s.world.tiles.get('t').place.life[0].pos[0] = 1; s.at(0, 0); const f1 = form(); check('a pot is moved: all is looked at anew', f1 !== f0); s.world.tiles.get('t').place.life.shift(); s.at(0, 0); check('and when it goes: too', form() !== f1 && !s.n('pot')); }
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
