// No thing a mission puts down lies in another.  Every thing of a stage was put on the very point of its place, so two things of one
// place stood in each other: the fodder and the jars in the grooms' fire, the brazier in the wood pile, three rolled mats as one, the
// jars under the king's umbrella, a pot in the kitchen's own shelf (30 Dec: 54 pairs among the 615 things of all missions).  Now the small one
// goes a step aside, to the nearest free ground: off the other things, the people who stand there and what the place itself has
// (scene_places.js).  What is part of the ground, lies on a table, swims, or is as big as a house stays; the small ones go off it.
import * as THREE from 'three';
import { plainKind, places } from './prop_plain.js';

const CELL = 0.2, LOW = 0.08, TOP = 1.9, FAR = 4.6, WIDE = 7;          // (the step of the look; from how high over the ground to how high; so far a thing goes aside; what is wider is no small thing)
// the ground itself, marks on it, and what is thin enough to step over: nothing goes aside for these
const GROUND = /gully|furrow|sand_ring|track|footprint|(^|_)prints?(_|$)|marker|peg|cord_line|_fork|_edge|fire_front|brush_stretch|ditch|drain|_pit\b|ford_stake/;
// these stay where they are put (the big boat on the river, the dead, a part of a building, what lies on a table or an altar)
const STAYS = /boat_sail|raft|dead|body|bier|pyre|(^|_)door|pillar|wall|hut\b|house|device|figure|statue|dice|nut_heap|bead|garland|standard|banner|wooden_bird|on_altar_|column|caravan|ford_stake|tent_pole|umbrella|key_ring/;
// a fire goes off things, not off people: those round it are fire_round.js's
const FIRE = /camp_?fire|(^|_)(fire|bonfire|hearth|altar|pyre|burning)(_|$)/;
const key = (i, j) => i * 4096 + j, at = (v) => Math.round(v / CELL);
const _a = new THREE.Vector3(), V = (x, y, z) => new THREE.Vector3(x, y, z);

// where o has something between LOW and TOP over the ground: cells of CELL m, from the point p (frame 0)
export function cellsOf(o, p, root, into = new Set()) { for (const s = cellSteps(o, p, root, into); !s.next().done;); return into; }
// ... in pieces of STEP triangles: a hall of the king was 49 ms in one go
const STEP = 1500;
export function* cellSteps(o, p, root, into = new Set()) {
  o.updateWorldMatrix(true, true); const Ox = p.x + root.x, Oy = p.y + root.y, Oz = p.z + root.z, lo = Oy + LOW, hi = Oy + TOP, all = []; let last = NaN, had = 0;
  o.traverse((m) => { if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || m.visible === false || !m.geometry.attributes.position) return; const t = Array.isArray(m.material) ? m.material[0] : m.material; if (t && !t.transparent && !t.isShaderMaterial && t.blending !== THREE.AdditiveBlending) all.push(m); });
  for (const m of all) {
    const P = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : P.count, I = ix && ix.array, A = new Float64Array(P.count * 3); for (let i = 0; i < P.count; i++) _a.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).toArray(A, i * 3);
    for (let i = 0; i < n; i += 3) {
      if (++had % STEP === 0) yield; const a = 3 * (I ? I[i] : i), b = 3 * (I ? I[i + 1] : i + 1), c = 3 * (I ? I[i + 2] : i + 2), ay = A[a + 1], by = A[b + 1], cy = A[c + 1]; if ((ay < lo && by < lo && cy < lo) || (ay > hi && by > hi && cy > hi)) continue;
      const ax = A[a], az = A[a + 2], bx = A[b], bz = A[b + 2], cx = A[c], cz = A[c + 2], s = Math.max(1, Math.min(60, Math.ceil(Math.sqrt(Math.max((ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2, (bx - cx) ** 2 + (by - cy) ** 2 + (bz - cz) ** 2, (cx - ax) ** 2 + (cy - ay) ** 2 + (cz - az) ** 2)) / CELL)));
      for (let u = 0; u <= s; u++) for (let v = 0; v <= s - u; v++) { const q = u / s, r = v / s, w = 1 - q - r, y = ay * w + by * q + cy * r; if (y < lo || y > hi) continue; const k = key(at(ax * w + bx * q + cx * r - Ox), at(az * w + bz * q + cz * r - Oz)); if (k !== last) { last = k; into.add(k); } }
    }
  }
}
// where frame 0 lies in the world of o: a thing just made does not hang on the game's root yet
const NONE = V(0, 0, 0), rootOf = (g, o) => { for (let q = o; q; q = q.parent) if (q === g.root) return g.root.position; return NONE; };
const un = (k) => { const i = Math.round(k / 4096); return [i, k - i * 4096]; };
const box = (into, x, z, yaw, back, ahead, half) => { const s = Math.sin(yaw), c = Math.cos(yaw); for (let a = -back; a <= ahead; a += CELL) for (let b = -half; b <= half; b += CELL) into.add(key(at(x + a * s + b * c), at(z + a * c - b * s))); return into; };
// what a mission's thing takes, from its own point
function own(g, p) {
  if (p.cells) return p.cells; const c = new Set(); if (!p.look) return (p.cells = c); const k = p.car ? {} : plainKind(p.model || '');
  if (k.animal) places(k.n, 2.6).forEach(([x, z], i) => box(c, x, z, Math.sin(i * 5) * 0.9, 1.1, 1.2, 0.4)); else cellsOf(p.look, p.pos, rootOf(g, p.look), c);          // (the beasts are read in later: their room)
  if (!c.size && !p.car && !k.animal) { const b = new THREE.Box3().setFromObject(p.look); if (b.max.x - b.min.x < 0.8 && b.max.z - b.min.z < 0.8) c.add(key(0, 0)); }          // (a seal, a ring: too low for the cells, and it lay in the camp fire)
  if (p.car) box(c, 0, 0, p.look.rotation.y, 1.3, /chariot|^ox_cart/.test(p.model) ? 4 : 3.1, 0.9);          // (and its team)
  return (p.cells = c);
}
const ground = (p) => GROUND.test(p.model || '') || !p.look || p.item || p.bird, small = (g, p) => {
  if (p.small !== undefined) return p.small; if (p.car || ground(p) || STAYS.test(p.model || '') || (p.look.userData && (p.look.userData.big || p.look.userData.walls)) || (p.pickups && p.pickups.length)) return (p.small = false);
  let m = 0; for (const k of own(g, p)) { const [i, j] = un(k); m = Math.max(m, Math.abs(i), Math.abs(j)); } return (p.small = m * CELL * 2 < (/dugout/.test(p.model || "") ? 11 : WIDE) && own(g, p).size > 0);          // (three dugouts side by side are wide, and go aside for a chariot all the same)
};
const add = (into, cells, p) => { const i0 = at(p.x), j0 = at(p.z); for (const k of cells) { const [i, j] = un(k); into.add(key(i + i0, j + j0)); } return into; };
const near = (a, b, m) => Math.abs(a.x - b.x) < m && Math.abs(a.z - b.z) < m;
// all that stands round p but p itself (what: the sets of the places too)
function taken(g, p) {
  const O = new Set(); for (const q of g.props.values()) if (q !== p && !q.gone && !q.driven && q.pos && !ground(q) && near(q.pos, p.pos, 14)) add(O, own(g, q), q.pos);
  if (!FIRE.test(p.model || '')) for (const n of g.npcs.values()) if (!n.gone && n.pos && !n.mounted && !n.borne && near(n.pos, p.pos, 10)) box(O, n.pos.x, n.pos.z, 0, 0.3, 0.3, 0.3);
  if (g.places && g.places.live) for (const L of g.places.live.values()) { const o = L.group.position; if (!near(o, p.pos, 60)) continue; if (!L.cells) L.cells = cellsOf(L.group, o, rootOf(g, L.group)); add(O, L.cells, o); }
  return O;
}
const hits = (cells, i0, j0, O, room) => { for (const k of cells) { const [i, j] = un(k), a = i + i0, b = j + j0; if (O.has(key(a, b)) || (room && (O.has(key(a + 1, b)) || O.has(key(a - 1, b)) || O.has(key(a, b + 1)) || O.has(key(a, b - 1))))) return true; } return false; };
// the ground nearest to p where it lies in nothing; null: it lies well, or there is none
export function besideThings(g, p) {
  if (!small(g, p)) return null; const c = own(g, p), O = taken(g, p); if (!hits(c, at(p.pos.x), at(p.pos.z), O)) return null;
  const S = g.solid && g.solid.on ? g.solid : null, from = g.sceneOf(p.pos.clone()), d = V(0, 0, 0); from.y += 0.5;
  for (let r = 0.4; r <= FAR; r += 0.3) for (let k = 0, n = r < 1.4 ? 10 : 16; k < n; k++) {
    const a = k * 2.39996 + r, x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r; if (hits(c, at(x), at(z), O, true)) continue; const q = g.onGround(V(x, p.pos.y, z)); if (Math.abs(q.y - p.pos.y) > (/boat|dugout/.test(p.model) ? 0.25 : 0.5)) continue;          // (a boat stays in the water)
    if (S && !S.clearAt(g.sceneOf(q.clone()), { r: 0.35, self: p, people: false })) continue; d.set(Math.sin(a), 0, Math.cos(a)); if (g.c.wallAhead && g.c.wallAhead(from, d, r)) continue; return q;
  }
  return null;
}
// p was put down just now, or a place was built round it (all: whatever stands near `mid`): the small things go aside
export function thingsApart(g, p) { if (!p || ground(p)) return; if (small(g, p)) aside(g, p); else { for (const q of g.props.values()) if (q !== p && near(q.pos, p.pos, 14)) aside(g, q); if (!p.car && !FIRE.test(p.model || '')) peopleOut(g, p); } }
export function thingsRound(g, mid, m) { for (const q of g.props.values()) if (q.pos && near(q.pos, mid, m)) aside(g, q); }
function aside(g, p) {
  if (p.gone || p.taken || p.lead) return; const to = besideThings(g, p); if (!to) return; const by = to.clone().sub(p.pos); if (g.hub && g.hub.log) g.hub.log(`${p.localId || p.model}: ${by.length().toFixed(1)} m aside, it lay in something`);
  if (p.obj.parent) g.sys.moveThing(p, to); else { p.pos.copy(to); p.look.position.add(by); }
  for (const q of (g.sys && g.sys.pickups) || []) if ((q.on ? q.on === p.id : q.entityId === p.id) && !q.taken) { q.pos.add(by); g.onGround(q.pos); q.mesh.position.add(by); }
}
// who stands where a row of carts, a door or a tent's poles are put down stands beside them (a chariot or a cart alone: settled.js beside)
const inCells = (c, x, z, r) => { for (let a = -r; a <= r; a += CELL) for (let b = -r; b <= r; b += CELL) if (c.has(key(at(x + a), at(z + b)))) return true; return false; };
function off(g, c, pos, self, also = null) {          // (also: what he must not step into either)
  if (!c.size || !inCells(c, pos.x, pos.z, 0.2)) return null;
  for (let r = 0.4; r <= 4; r += 0.3) for (let k = 0; k < 14; k++) { const a = k * 2.39996 + r, q = g.onGround(V(pos.x + Math.sin(a) * r, pos.y, pos.z + Math.cos(a) * r)); if (Math.abs(q.y - pos.y) > 0.5 || inCells(c, q.x, q.z, 0.4) || (also && inCells(also, q.x, q.z, 0.4)) || (g.solid && g.solid.on && !g.solid.clearAt(g.sceneOf(q.clone()), { r: 0.35, self }))) continue; return q; }
  return null;
}
function peopleOut(g, p) {
  const c = add(new Set(), own(g, p), p.pos), cars = new Set(); for (const q of g.props.values()) if (q !== p && q.car && !q.gone && q.pos && near(q.pos, p.pos, 20)) add(cars, own(g, q), q.pos);          // (off the raft, not into the cart beside it)
  for (const n of g.npcs.values()) {
    if (n.gone || n.dead || n.down || n.path || n.mounted || n.rideOn || n.borne || n.heldDown || n.reins || n.raceCar || !n.pos || !near(n.pos, p.pos, 14)) continue; const to = off(g, c, n.pos, n, cars); if (!to) continue;
    if (n.home && Math.hypot(n.home.x - n.pos.x, n.home.z - n.pos.z) < 1) n.home.copy(to); n.pos.copy(to); if (n.obj) n.obj.position.copy(to);
  }
  // the hero too: the bier of ch12 was put down where he stood in the hall, and he stood in it
  const st = g.state, hc = g.c && g.c.heroControls, m = hc && hc.mount; if (!st || !st.pos || g.cine || (m && (m.riding || m.driving)) || (hc && hc.moves && hc.moves.swim)) return;
  const h = g.heroF0(); if (!near(h, p.pos, 14)) return; const to = off(g, c, h, st, cars); if (to) { st.pos.copy(g.sceneOf(to)); st.speed = 0; }
}
// and who is put down where such things stand already (game.js slotFor)
export function besideWhatStands(g, pos) { let c = null; if (!g.props) return pos; for (const p of g.props.values()) if (!p.gone && p.pos && !p.car && !ground(p) && !/boat|raft|dugout/.test(p.model || '') && near(p.pos, pos, 14)) add(c || (c = new Set()), own(g, p), p.pos); return (c && off(g, c, pos, null)) || pos; }
