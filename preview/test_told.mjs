// A line told by a voice that is not there in body (the storyteller, Sanjaya, the singing suta) and that names nothing to be
// seen: a wide, calm picture of whom or what the words name, of the armies, or of the place; never the face of whoever stands
// near, never from a wall, a head or a beast (src/game/told_shot.js).
//   node preview/test_told.mjs        (no browser)
import * as THREE from 'three';
import { toldShot, subjectOf, voiced } from './src/game/told_shot.js';

let bad = 0; const check = (what, ok, x) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${x !== undefined ? ' ' + JSON.stringify(x) : ''}`); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), show = (v) => v.toArray().map((x) => +x.toFixed(1));
const man = (id, x, z, o = {}) => ({ id: 'n_' + id, npcId: id, loaded: true, pos: V(x, 0, z), yaw: 0, obj: new THREE.Object3D(), ...o });
function world(texts, people = [], o = {}) {
  const off = V(500, 0, -300), hero = V(0, 0, 0), g = { cine: {}, def: { dialogue: [{ id: 'c', lines: texts.map((t) => (typeof t === 'string' ? { speaker: 'npc_sanjaya', text: { en: t } } : t)) }] }, npcs: new Map(people.map((n) => [n.id, n])), props: new Map((o.props || []).map((p, i) => ['p' + i, { id: 'p' + i, ...p }])), c: {}, sys: {}, state: { camYaw: 0 },
    army: o.army, heroF0: () => hero.clone(), sceneOf: (v) => v.clone().add(off), ground: () => 0, world: {}, face: (x) => (x === 'hero' ? hero.clone() : x.pos.clone()).add(V(0, x.high || 1.6, 0)).add(off), lineOfSight: (a, b) => !o.wall || o.wall(a.clone().sub(off), b.clone().sub(off)) };
  const at = (i) => { const w = { speaker: null, tale: true, e: { conversation: 'c', index: i, speaker: 'npc_sanjaya' } }, s = toldShot(g, w); return s && { p: s.pos.clone().sub(off), look: s.look.clone().sub(off), w }; }; return { g, at };
}
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
{ const karna = man('npc_karna', 14, 6), near = man('npc_o_kshema', 1.5, 1), { g, at } = world(['Karna stood alone.', 'Karna\'s son fell.', 'He wept.', 'Drona\'s son went in, and Karna saw it.'], [near, karna]);
  const s = at(0); check('the one the words name, whole and not close', far(s.look, karna.pos) < 0.1 && far(s.p, karna.pos) > 4.5 && far(s.p, near.pos) > 2.4, [show(s.p), show(s.look)]);
  check('"Karna\'s son" is not Karna: the place, the people small in it', subjectOf(g, 'Karna\'s son fell.').key === 'place' && far(at(1).p, V(0, 0, 0)) > 8); check('no name at all: the place', subjectOf(g, 'He wept.').key === 'place'); check('two names, the one of them only as a father: the other', subjectOf(g, 'Drona\'s son went in, and Karna saw it.').who === karna);
  check('a word that is no name', subjectOf(world(['x'], [man('npc_o_dawn', 2, 2)]).g, 'At dawn they went.').key === 'place'); }
{ const { g, at } = world(['The fight went on.', 'Men fell on both sides.', 'The wheel sank.'], [man('npc_o_kshema', 1.5, 1)], { army: { on: true, state: 'clash', F: { fwd: V(1, 0, 0) } }, props: [{ model: 'chariot_wheel_sunk', pos: V(-9, 0, 4) }] });
  const a = at(0), b = at(1), c = at(2); check('a battle: over the hero\'s head to where the armies meet', a.look.x > 5 && a.p.x < -5 && a.p.y > 5, [show(a.p), show(a.look)]); check('the next line about the same: the picture stands', b.w.wide === a.w.wide); check('the thing the words name', far(c.look, V(-9, 0, 4)) < 0.1 && far(c.p, V(-9, 0, 4)) > 3, show(c.p)); }
{ const m = world(['He wept.'], [], { wall: (a, b) => a.z < 6 && b.z < 6 }).at(0); check('a wall on one side: from another', m && m.p.z < 6, m && show(m.p));
  const room = world(['He wept.'], [], { wall: (a, b) => [a, b].every((p) => Math.hypot(p.x, p.z) < 6) }).at(0); check('a room: nearer, within its walls', room && Math.hypot(room.p.x, room.p.z) < 6 && Math.hypot(room.p.x, room.p.z) > 3, room && show(room.p));
  check('shut in on every side: none, as before', world(['He wept.'], [], { wall: () => false }).at(0) === null); }
{ const ring = Array.from({ length: 14 }, (_, i) => man('npc_x' + i, Math.sin(i * 0.449) * 13, Math.cos(i * 0.449) * 13)), s = world(['He wept.'], ring).at(0); check('people all round: the lens is in none of their heads', s && ring.every((n) => s.p.distanceTo(n.pos.clone().setY(1.6)) > 1.2), s && show(s.p));
  const el = Array.from({ length: 6 }, (_, i) => man('npc_e' + i, Math.sin(i * 1.05) * 13, Math.cos(i * 1.05) * 13, { animalObj: {}, animalId: 'elephant_war', high: 3 })), t = world(['He wept.'], el).at(0); check('elephants all round: in none of them', t && el.every((n) => far(t.p, n.pos) > 1 || t.p.y > 3.2), t && show(t.p)); }
check('who is there and speaks, or a line with a view of a person: not this picture', !voiced({}, { speaker: {}, e: { speaker: 'narrator' } }) && !voiced({}, { about: {}, e: { speaker: 'narrator' } }) && !voiced({}, { e: { speaker: 'npc_karna' } }) && voiced({}, { e: { speaker: 'narrator' } }));
check('a line that names its own view', (() => { const { g } = world([{ speaker: 'narrator', view: 'x', text: { en: 'He wept.' } }]); return toldShot(g, { e: { conversation: 'c', index: 0 } }) === null; })());
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
