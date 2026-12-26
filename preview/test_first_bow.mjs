// The first arrows of the game (ch01_school_of_arms, "practice"), without a browser: the game's own aim and flight.
// Who holds the point on the middle of a straw target up to 20 m off hits it; farther off, beside it, at a foe, at a beast and at the
// wooden bird the arrow flies as it always did; a weak draw falls short; the arc on the screen is that same flight.
//   node preview/test_first_bow.mjs
import { code } from './doc21_world.mjs';
let bad = 0, n = 0; const check = (name, ok, info) => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info === undefined ? '' : ' ' + JSON.stringify(info)}`); };
const CURE = [['game/game.js', "this.arch && this.aimedAt && this.aimedAt.kind === 'straw'", "false && this.aimedAt && this.aimedAt.kind === 'straw'"]];

// he stands at 0, 0 and looks along +z; the camera of the drawn bow 2.6 m behind his right shoulder
function world(M, target, { arch = true, wall = null } = {}) {
  const T = M.THREE, V = (x, y, z) => new T.Vector3(x, y, z), g = Object.create(M.Game.prototype), root = new T.Group();
  const mesh = wall === null ? [] : [new T.Mesh(new T.BoxGeometry(4, 6, 0.2), new T.MeshBasicMaterial())]; if (mesh[0]) { mesh[0].position.set(0, 1, wall); mesh[0].updateMatrixWorld(true); }
  Object.assign(g, { root, camera: { position: V(-0.6, 1.9, -2.6) }, state: { pos: V(0, 0, 0), yaw: 0, camYaw: 0, camPitch: 0 }, arch: arch ? { left: 5 } : null, aimOverride: null });
  g.arrowTargets = () => [{ id: 'one', ...target, centre: target.centre.clone() }]; g.solidsAt = () => mesh; g.T = T; g.V = V; return g;
}
const point = (g, to) => { const d = to.clone().sub(g.camera.position); g.state.camYaw = Math.atan2(d.x, d.z); g.state.camPitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); g.state.yaw = g.state.camYaw; };
function shoot(M, g, draw = 1) {
  const { from, vel } = g.shotVelocity(draw); let got = null; const F = new M.ArrowFlight(new M.THREE.Group(), { targets: () => g.arrowTargets(), wind: new M.THREE.Vector3(), ground: () => 0, solids: () => [], solid: () => [] });
  F.fire(from.clone(), vel.clone(), 'player', { onLand: (a, t) => { got = { hit: t ? t.id : null, y: Math.round(a.pos.y * 100) / 100, z: Math.round(a.pos.z * 10) / 10 }; } });
  for (let i = 0; i < 400 && !got; i++) F.update(1 / 60); return { ...got, up: Math.round(1e4 * vel.y / vel.length()) / 1e4 };
}
async function run(cut) {
  const M = await code(cut), V = (x, y, z) => new M.THREE.Vector3(x, y, z), r = {}, straw = (d, x = 0) => ({ kind: 'straw', radius: 0.62, centre: V(x, 1.25, d) });
  const at = (t, off = V(0, 0, 0), o = {}, draw = 1) => { const g = world(M, t, o); point(g, t.centre.clone().add(off)); return shoot(M, g, draw); };
  r.middle = Object.fromEntries([12, 15, 16, 20].map((d) => [d, at(straw(d))])); r.far = at(straw(25)); r.outer = at(straw(15, 5.8));
  r.beside = [[1.0, 0], [-1.0, 0], [0, 1.4]].map(([x, y]) => at(straw(15), V(x, y, 0))); r.weak = at(straw(15), undefined, undefined, 0.3);
  r.foe = at({ kind: 'npc', radius: 0.28, centre: V(0, 1.45, 15) }); r.bird = at({ kind: 'bird', radius: 0.18, centre: V(0, 3, 15) }); r.beast = at({ ...straw(15), id: 'shot_at_0' }); r.noRound = at(straw(15), undefined, { arch: false }); r.behindWall = at(straw(15), undefined, { wall: 8 });
  return r;
}
// what counts when an arrow lands: the round's goal says whether its mark is the straw men or the wooden bird
async function lands(cut) {
  const M = await code(cut), out = {};
  for (const [round, goal] of [['ch01', 'straw_targets'], ['ch05', 'obj_turning_target'], ['ch08', null], ['ch13', 'obj_straw_men'], ['drill', undefined], ['bird', 'obj_wooden_bird'], ['none', 0]]) for (const kind of ['straw', 'bird', 'npc', 'miss']) {
    const said = [], sent = [], g = Object.assign(Object.create(M.Game.prototype), { arch: goal === 0 ? null : { target: goal, hits: 0, inFlight: 1, left: 1 }, hub: { log() {} }, hud: { t: (k) => k, toast: (t) => said.push(t) }, bus: { emit: (n, e) => sent.push(n + ' ' + e.target) } });
    g.arrowLanded({ owner: 'player' }, kind === 'miss' ? null : { kind, id: kind }); out[`${round}/${kind}`] = [g.arch ? g.arch.hits : null, said.join(), sent.join()];
  }
  // the bird set down: whole when it is the round's own mark, headless as it was when it is the one of Drona's test
  for (const [name, goal] of [['test', 'straw_targets'], ['contest', 'the_bird']]) { const g = Object.create(M.Game.prototype), T = M.THREE, V = () => new T.Vector3(); let off = 0;
    Object.assign(g, { nextId: 1, props: new Map(), root: new T.Group(), headOff: true, tree: { perchWorld: V(), pos: V(), facing: 0 }, kmToF0: V, onGround: (p) => p, sys: {}, settled: { put() {} }, def: { stages: [{ objectives: [{ type: 'hit_targets', target: goal }] }] }, knockHead: () => { off++; } }); g.spawnProp('wooden_bird', {}, { localId: 'the_bird' }); out['set down/' + name] = [g.headOff, off, !!g.bird]; }
  return out;
}
const now = await run(null), old = await run(CURE), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const d of [12, 15, 16, 20]) check(`the point on the middle of a straw target ${d} m off: a hit`, now.middle[d].hit === 'one', { now: now.middle[d], before: old.middle[d] });
check('the outer target of the three, 5.8 m to the side: a hit', now.outer.hit === 'one', now.outer);
check('25 m off: as before', same(now.far, old.far) && !now.far.hit, now.far);
check('the point clearly beside or over the target: a miss, as before', now.beside.every((x) => !x.hit) && same(now.beside, old.beside), now.beside);
check('a weak draw (a third) falls short', !now.weak.hit, now.weak);
for (const k of ['foe', 'bird', 'beast', 'noRound', 'behindWall']) check(`${k}: the same arrow as before`, same(now[k], old[k]), now[k]);
check('with the cure taken out the check fails (16 and 20 m missed)', !old.middle[16].hit && !old.middle[20].hit, old.middle);
const L = await lands(null), B = await lands([['game/game.js', "a && /bird/.test(a.target || '') ? 'bird' : 'straw'", "'straw'"]]);
check('the round at the wooden bird: the bird counts, a straw man is "Wrong target" and counts nothing', same(L['bird/bird'], [1, 'hit', 'TargetHit obj_wooden_bird']) && same(L['bird/straw'], [0, 'wrong_target', '']) && L['bird/miss'][1] === 'miss', [L['bird/bird'], L['bird/straw'], L['bird/miss']]);
check('every other round: straw, bird, person and miss count as before', Object.keys(L).filter((k) => !/^bird|^set/.test(k)).every((k) => same(L[k], B[k])) && L['ch01/straw'][0] === 1 && L['ch01/bird'][1] === 'wrong_target', Object.keys(L).filter((k) => !/^bird|^set/.test(k)).length);
check("Drona's bird stays without its head, the contest's is a new one", same(L['set down/test'], [true, 1, true]) && same(L['set down/contest'], [false, 0, true]), [L['set down/test'], L['set down/contest']]);
check('with that rule taken out straw wins the bird round again', B['bird/straw'][0] === 1 && B['bird/bird'][0] === 0, [B['bird/straw'], B['bird/bird']]);
console.log(bad ? `FAILED: ${bad} of ${n}` : `ALL PASS: ${n}`); process.exit(bad ? 1 : 0);
