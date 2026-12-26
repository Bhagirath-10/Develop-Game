// Where a road that is cut goes on (params.cut_to_m, systems.js putOnRoad): on the way itself, facing along it, with room
// for what he has under him, and never in water.  He was set down facing the goal, however the way ran: Kunti's team stood
// with its noses against a porch, a bullock cart did not move, and a rider stood in a lake.
import * as THREE from 'three';
import { twoFaced } from './camclear.js';
import { solidAt, solidHit } from './player/mountcollide.js';

// metres before and behind the axle (or the horse's middle), and to each side; stood: a chariot that waits, with a way round it for a man; out, trot: a team's, a horse's free lane before its nose
export const BODY = { team: { ahead: 5.6, behind: 1.6, half: 0.8 }, horse: { ahead: 1.7, behind: 1.1, half: 0.45 }, stood: { ahead: 4.9, behind: 2.5, half: 2 }, out: { ahead: 14, behind: 1.6, half: 1 }, trot: { ahead: 8, behind: 1.1, half: 0.6 }, foot: { ahead: 0.4, behind: 0.4, half: 0.3 } };
const WATER_Y = 0.65, WADE = 0.3, FORD = 0.42, STEP_M = 0.55;          // (the rivers' level; so deep a wheel may stand; at a ford with no dry ground near; no such step under it)
const P = (d, k) => (d.params || {})[k];

// what he has on this road: a team, a horse, or his feet
export function bodyOn(g, d) {
  if (P(d, 'boat_ride') || P(d, 'rowing') || P(d, 'swim') || /boat|raft|ferry/.test(`${P(d, 'vehicle') || ''} ${d.type === 'drive_chariot' ? d.target : ''}`)) return 'boat';
  const m = g.c && g.c.heroControls && g.c.heroControls.mount; if (m && m.driving) return 'team'; if (m && m.riding) return P(d, 'cart') || d.type === 'drive_chariot' ? 'team' : 'horse';
  if (P(d, 'on_horse') || /horse|bareback/.test(P(d, 'mount') || '')) return 'horse';
  if (d.type === 'drive_chariot' || P(d, 'cart') || P(d, 'drive') || P(d, 'by_chariot') === true || (P(d, 'vehicle')) || (d.type === 'race' && !P(d, 'on_foot') && !P(d, 'mounted') && !P(d, 'mount'))) return 'team';
  return P(d, 'mounted') || P(d, 'mount') ? 'horse' : 'foot';
}
// dry: may a man, a horse or a wheel stand here?
export function dry(g, p, wade = WADE) { const q = g.onGround(p.clone()), L = g.world.land; if (q.y < WATER_Y - wade) return false; const k = g.f0ToKm(p); return !(L && L.fn && !g.world.tileAt(k.x, k.y) && L.fn.height(k.x, k.y) < WATER_Y - wade); }
// is there a floor or a roof close over his head at p?  The ground goes on inside the palace's great plinth, whose underside is
// 1.7 m over it: a way over the open land ended there, he was set down in the stone and drove out through its face
const _up = new THREE.Vector3(0, 1, 0), upRay = new THREE.Raycaster(); upRay.firstHitOnly = true;
export function covered(g, p, h = 3, from = 0.3) { if (!g.solidsAt) return false; const q = g.sceneOf(p); q.y += from; upRay.set(q, _up); upRay.far = h - from; return upRay.intersectObjects(twoFaced(g.solidsAt(q)), false).length > 0; }
// room for the whole of it at p (frame 0), facing yaw: no wall, trunk, stall, step or water under or in it
// for the tests' log (test_side_late.mjs): where a car was looked at, when, and what the look said; and where he and the camera are now
export function noteCar(g, what, p, yaw) {
  const L = g.carNotes || (g.carNotes = []), k = g.f0ToKm(p); if (L.length > 40) return;
  L.push({ s: Math.round(g.simT || 0), what, at: [k.x, k.y].map((v) => +v.toFixed(4)), yaw: +yaw.toFixed(2), room: roomFor(g, p, yaw, 'team'), lane: lane(g, p, yaw, 'team'), ground: !!g.world.tileAt(k.x, k.y), places: g.places ? [...g.places.live.keys()].filter((id) => { const l = g.location(id); return l && Math.hypot(l.x - k.x, l.y - k.y) < 0.09; }) : [] });
}
export function whereNow(g) {
  const p = g.heroF0(), k = g.f0ToKm(p), c = g.c.camera && g.c.camera.position, m = g.c.heroControls && g.c.heroControls.mount, over = (q) => { if (!g.solidsAt) return null; const a = q.clone(); a.y += 0.3; upRay.set(a, _up); upRay.far = 12; const h = upRay.intersectObjects(twoFaced(g.solidsAt(a)), false)[0]; return h ? +(h.distance + 0.3).toFixed(1) : null; };
  const f = c ? g.f0ToKm(c.clone().sub(g.root.position)) : null; return { at: [k.x, k.y].map((v) => +v.toFixed(4)), y: +p.y.toFixed(1), seat: m ? (m.driving ? 'car' : m.riding ? 'horse' : 'foot') : '', yaw: +g.state.yaw.toFixed(2), team_yaw: m && m.driving && m.chariot ? +m.chariot.yaw.toFixed(2) : undefined, roof_over_him_m: over(g.sceneOf(p)), camera: f && { at: [f.x, f.y].map((v) => +v.toFixed(4)), over_ground_m: +(c.y - (g.world.heightAt(c.clone(), false) ?? 0)).toFixed(1), roof_over_m: over(c), from_him_m: +c.distanceTo(g.state.pos).toFixed(1) } };
}
export function roomFor(g, p, yaw, body, wade = WADE) {
  const B = BODY[body] || BODY.foot, f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), s = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), at = (a, b) => g.onGround(p.clone().addScaledVector(f, a).addScaledVector(s, b));
  if (covered(g, at(0, 0), body === 'foot' ? 1.9 : 3)) return false;
  const wall = g.c.wallAhead, tree = g.c.treeAt, L = B.ahead + B.behind, n = Math.ceil(L / 0.6);
  // (and what stands in the story's places on the open land, off the tiles whose list solidAt asks)
  const set = (q) => (g.places && g.places.live && g.places.bump && g.root ? g.places.bump(q.clone().sub(g.root.position), 0.25) : null);
  // (what a horse and a wheel stop at counts, posts, troughs, stalls and trunks, over the whole width: the lines were a metre
  // apart, and the posts and the trough of the stables' shed stood between them)
  const W = g.world, hard = (q) => (!W || !W.toWorldKm ? null : body === 'foot' ? solidHit(W, q, 0.12, -0.45) : solidAt(W, q, 0.25) || set(q)), k = Math.max(1, Math.ceil(2 * B.half / 0.5));
  for (let i = 0, m = Math.ceil(L / 0.5); i <= m; i++) for (let j = 0; j <= k; j++) if (hard(g.sceneOf(p.clone().addScaledVector(f, -B.behind + L * i / m).addScaledVector(s, -B.half + 2 * B.half * j / k)))) return false;
  for (const b of body === 'stood' ? [0, -1, 1, -B.half, B.half] : [0, -B.half, B.half]) {
    let was = null;
    for (let i = 0; i <= n; i++) { const q = at(-B.behind + L * i / n, b); if (!dry(g, q, wade) || (was !== null && Math.abs(q.y - was) > STEP_M)) return false; was = q.y; if (tree && tree(g.sceneOf(q), 0.12)) return false; }
    if (wall && (wall(g.sceneOf(at(-B.behind, b)), f, L) || wall(g.sceneOf(at(B.ahead, b)), f.clone().negate(), L))) return false;
  }
  if (wall) for (let i = 0; i <= n; i += 2) { const a = -B.behind + L * i / n; if (wall(g.sceneOf(at(a, -B.half)), s, 2 * B.half) || wall(g.sceneOf(at(a, B.half)), s.clone().negate(), 2 * B.half)) return false; }
  return true;
}
// the spot about m metres before the end of the way `line` (frame 0, from the goal back), with its yaw toward the goal:
// the nearest one to m with room, a little to the side if need be; null when there is none
export function onLine(g, line, m, body, beside = true) {
  const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z)); const all = cum[cum.length - 1];
  const point = (d) => { let i = 1; while (i < line.length - 1 && cum[i] < d) i++; const l = cum[i] - cum[i - 1] || 1, k = Math.max(0, Math.min(1, (d - cum[i - 1]) / l)); return new THREE.Vector3(line[i - 1].x + (line[i].x - line[i - 1].x) * k, 0, line[i - 1].z + (line[i].z - line[i - 1].z) * k); };
  const ahead = Math.max(3, BODY[body].ahead), most = Math.min(all, m * 1.35), least = Math.max(ahead + 1, m * 0.7);
  // (first with a free lane before the nose as well, and never further from the goal than the mission says; else with room alone: a car
  // stood with room for itself and a hut before it, and who held on to the mark never left, ch10)
  for (const out of body === 'team' || body === 'horse' ? [true, false] : [false]) for (let o = 0; o <= Math.max(out ? 0 : most - m, m - least); o += 3) for (const d of o ? [m + o, m - o] : [m]) {
    if (d > (out ? m : most) || d < least) continue; const p = point(d), to = point(d - ahead); if (Math.hypot(to.x - p.x, to.z - p.z) < 1) continue; const yaw = Math.atan2(to.x - p.x, to.z - p.z);
    for (const side of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) { const q = p.clone().add(new THREE.Vector3(Math.cos(yaw) * side, 0, -Math.sin(yaw) * side)); if (roomFor(g, q, yaw, body) && (!out || lane(g, q, yaw, body))) return { at: g.onGround(q), yaw, d }; }
  }
  if (!beside) return null;
  // no room on the way itself (it swims a river, or runs along a lake): the nearest dry and open spot beside it, first on
  // the goal's own bank
  const p = point(Math.min(m, all)), to = line[0], over = (q) => { const n = Math.ceil(Math.hypot(q.x - to.x, q.z - to.z) / 4); for (let i = 1; i < n; i++) if (!dry(g, new THREE.Vector3(to.x + (q.x - to.x) * i / n, 0, to.z + (q.z - to.z) * i / n))) return true; return false; };
  for (const [bank, wade] of [[true, WADE], [false, WADE], [true, FORD]]) for (let r = 3; r <= m * 2.2; r += Math.max(3, r * 0.08)) for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, q = new THREE.Vector3(p.x + Math.sin(a) * r, 0, p.z + Math.cos(a) * r), d = Math.hypot(q.x - to.x, q.z - to.z); if (d < m * 0.6 || d > m * 1.2 || !dry(g, q, wade) || (bank && wade === WADE && over(q))) continue;
    const w = Math.atan2(to.x - q.x, to.z - q.z); for (const t of [0, 0.5, -0.5, 1, -1]) if (roomFor(g, q, w + t, body, wade)) return { at: g.onGround(q), yaw: w + t, d };
  }
  return null;
}
// the turn nearest to yaw in which the whole of it has room at p, or null
export function turnAt(g, p, yaw, body) { for (let k = 0; k < 16; k++) { const a = yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.393; if (roomFor(g, p, a, body)) return a; } return null; }
// can he drive or ride off from there?  A free lane of its own width before its nose (the spare car stood under the stables'
// roof with its team before the trough between two posts: room for it, and no way out)
export const lane = (g, p, yaw, body) => roomFor(g, p, yaw, body === 'horse' ? 'trot' : 'out');
// the turn nearest to yaw with room at p and a lane out of it, or null
export function laneAt(g, p, yaw, body) { for (let k = 0; k < 16; k++) { const a = yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.393; if (roomFor(g, p, a, body) && lane(g, p, a, body)) return a; } return null; }
// the nearest spot round p with room for it: { at, yaw }, or null
// (out: only with a free lane before it as well)
export function parkAt(g, p, yaw, body, far = 16, out = false, ok = null) {
  for (let r = 0; r <= far; r += 1.5) for (let k = 0; k < (r ? 10 : 1); k++) { const a = yaw + Math.PI + k * 0.628, q = new THREE.Vector3(p.x + Math.sin(a) * r, p.y, p.z + Math.cos(a) * r); if (!dry(g, q)) continue; const t = out ? laneAt(g, q, yaw, body) : turnAt(g, q, yaw, body); if (t !== null && (!ok || ok(q, t))) return { at: g.onGround(q), yaw: t }; }
  return null;
}
// where a mission's chariot or cart is stood: with a man's way all round it, else at least with room for its team (its turn
// was left to chance: now and then it closed the way between the stalls, and who had to look at its wheels stuck there)
// (and beside what the mission has stood there already, not in it: two carts of one place stood in each other, and the goods under both)
export const standAt = (g, p, yaw, self = null) => { const ok = (q, t) => byCars(g, q, t, self); return parkAt(g, p, yaw, 'stood', 14, true, ok) || parkAt(g, p, yaw, 'team', 22, true, ok) || parkAt(g, p, yaw, 'stood', 14, false, ok) || parkAt(g, p, yaw, 'team', 9, false, ok) || parkAt(g, p, yaw, 'team', 9); };
// does a man still get between a car at p (frame 0) that looks to yaw and every other the mission has stood here?
const NOSE_M = 3.4, TAIL_M = 1, BESIDE_M = 2.2;          // (from the axle to the end of the pole and the team, and behind it; from middle to middle: two half widths and a man)
export function byCars(g, p, yaw, self = null) {
  if (!g.props) return true; const fx = Math.sin(yaw), fz = Math.cos(yaw);
  for (const c of g.props.values()) {
    if (!c.car || !c.look || c === self || c.gone || c.driven || (c.obj && c.obj.visible === false)) continue; const y = c.look.rotation.y, sx = Math.sin(y), sz = Math.cos(y);
    if (Math.hypot(c.pos.x - p.x, c.pos.z - p.z) > 2 * NOSE_M + BESIDE_M) continue;
    for (let a = -TAIL_M; a <= NOSE_M; a += 0.4) { const dx = p.x + fx * a - c.pos.x, dz = p.z + fz * a - c.pos.z, b = Math.max(-TAIL_M, Math.min(NOSE_M, dx * sx + dz * sz)); if (Math.hypot(dx - b * sx, dz - b * sz) < BESIDE_M) return false; }
  }
  return true;
}
// Who stands in the place of a car, and where he steps to: beside it, on the side he is nearer to, with nobody there yet.  Karna
// stood between the horses in the first picture of his chapter: he and his chariot have one place.  Horses that wait to be yoked
// stand along the car, their heads its way.  null: he stands clear, or there is no room.
const REACH = (c) => (/chariot|^ox_cart/.test(c.model) ? 3.3 : 2.4), HALF_M = 0.72, MAN_M = 0.42;
const offCar = (c, x, z) => { const y = c.look.rotation.y, fx = Math.sin(y), fz = Math.cos(y), dx = x - c.pos.x, dz = z - c.pos.z, a = dx * fx + dz * fz, t = Math.max(-0.8, Math.min(REACH(c), a)); return { gap: Math.hypot(dx - t * fx, dz - t * fz) - HALF_M, a, b: dx * fz - dz * fx }; };
export const ROW_M = 1.4;          // from one horse of a waiting team to the next (acting_animals.js)
// where he stands, or each horse of the row
export const rowOf = (n) => Array.from({ length: n.rowN || 1 }, (_, i) => { const k = i * ROW_M * (n.rowSide || 1); return [n.pos.x + Math.cos(n.yaw || 0) * k, n.pos.z - Math.sin(n.yaw || 0) * k]; });
export function stepBeside(g, n, beast = false, row = 1) {
  const cars = [...g.props.values()].filter((c) => c.car && c.look && !c.gone && !c.driven && !(c.obj && c.obj.visible === false) && Math.hypot(c.pos.x - n.pos.x, c.pos.z - n.pos.z) < 14); if (!cars.length) return null;
  const LEN = beast ? [-0.7, 0, 1] : [0], room = (x, z, yaw, r, side = 1) => { for (let i = 0; i < row; i++) for (const l of LEN) { const px = x + Math.sin(yaw) * l + Math.cos(yaw) * side * i * ROW_M, pz = z + Math.cos(yaw) * l - Math.sin(yaw) * side * i * ROW_M; if (cars.some((c) => offCar(c, px, pz).gap < r)) return false; } return true; };
  for (const side of row > 1 ? [n.rowSide || 1, -(n.rowSide || 1)] : [1]) if (room(n.pos.x, n.pos.z, n.yaw || 0, MAN_M - 0.1, side)) { n.rowSide = side; return null; }
  const others = [...g.npcs.values()].filter((m) => m !== n && !m.gone && m.pos), out = [];
  for (const c of [...cars].sort((p, q) => offCar(p, n.pos.x, n.pos.z).gap - offCar(q, n.pos.x, n.pos.z).gap).slice(0, beast ? 4 : 1)) {
    const y = c.look.rotation.y, fx = Math.sin(y), fz = Math.cos(y), o = offCar(c, n.pos.x, n.pos.z), near = o.b < 0 ? -1 : 1;
    for (const s of [near, -near]) for (const w of [0, 0.9, 1.8, 2.7]) for (const a of beast ? [1.6, 0.4, 2.8] : [Math.max(-0.8, Math.min(3.3, o.a)), 0, 1.2, 2.4, -0.8, 3.4]) {
      const b = s * (HALF_M + (beast ? 1.05 : MAN_M + 0.2) + w), x = c.pos.x + fx * a + fz * b, z = c.pos.z + fz * a - fx * b; out.push({ x, z, y, s, d: Math.hypot(x - n.pos.x, z - n.pos.z) + (s === near ? 0 : 3) });
    }
  }
  for (const q of out.sort((p, r) => p.d - r.d)) {
    if (!room(q.x, q.z, beast ? q.y : 0, MAN_M, q.s)) continue; const all = Array.from({ length: row }, (_, i) => [q.x + Math.cos(q.y) * q.s * i * ROW_M, q.z - Math.sin(q.y) * q.s * i * ROW_M]);
    if (others.some((m) => rowOf(m).some(([mx, mz]) => all.some(([x, z]) => Math.hypot(mx - x, mz - z) < (beast || m.beast ? 1.5 : 0.95))))) continue;
    const at = all.map(([x, z]) => g.onGround(new THREE.Vector3(x, n.pos.y, z))); if (at.some((p) => Math.abs(p.y - n.pos.y) > 1.2 || !dry(g, p) || (g.solid && g.solid.on && !g.solid.clearAt(g.sceneOf(p.clone()), { r: 0.35, self: n, people: false })))) continue;
    return { at: at[0], yaw: beast ? q.y : null, side: q.s };
  }
  return null;
}
// a scene stands him on the very spot where the mission has stood a chariot or a cart (he stood in the horses till the scene
// was over): beside it then, on the side he is nearer to and where there is room
export function besideCars(g, p) {
  for (const c of g.props.values()) {
    if (!c.car || !c.look || c.gone || (c.obj && c.obj.visible === false)) continue;
    const y = c.look.rotation.y, f = [Math.sin(y), Math.cos(y)], dx = p.x - c.pos.x, dz = p.z - c.pos.z, a = dx * f[0] + dz * f[1], b = dx * f[1] - dz * f[0], IN = 1.3; if (a < -2 || a > 4.6 || Math.abs(b) > IN) continue;
    const n = b < 0 ? -1 : 1; for (const s of [n * 1.7, -n * 1.7]) for (const m of [a, 0, 2.5]) { const q = g.onGround(g.free(new THREE.Vector3(c.pos.x + f[0] * m + f[1] * s, p.y, c.pos.z + f[1] * m - f[0] * s), 1, 0.3)), ex = q.x - c.pos.x, ez = q.z - c.pos.z; if (Math.abs(ex * f[1] - ez * f[0]) > IN && dry(g, q)) return q; }
  }
  return p;
}
