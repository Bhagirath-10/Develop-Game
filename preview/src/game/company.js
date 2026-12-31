// "The crowd", "five guards", "the widows": the mission files put down one person for a whole group (a model named _x20,
// _crowd, _group), and one man stood there.  Those who only stand get company: people who stand round him, at the side and
// behind him, all of one group in one mesh and one draw (onlookers.js), dressed as he is, or a mixed crowd for a crowd.
// No company: guards he has to steal past (these would see nothing); beasts (they are herds already, acting.js), riders and cars, who fights in this mission (mission_twists.js
// gives a fight its men), who walks or is led in this stage: the still ones would stay behind.
// They are solid (solid_bodies.js), and who of them stands before the lens or before the face of him who speaks is left out.
import * as THREE from 'three';
import { groupOf } from './acting_rules.js';
import { onlookers } from './onlookers.js';
import { plainMat } from './prop_plain.js';
import { RQ } from '../render/quality.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GROUP = /_x\d+|crowd|group|gathering/;
export const NEAR = 55, GONE = 80, MOST = 14;        // metres; so many still people at a time
const MOVES = new Set(['walk_to', 'follow_player', 'flee', 'escort', 'patrol', 'lead', 'ride_to']), FIGHTS = new Set(['fight_player']), GOALS = new Set(['defeat', 'escort', 'follow', 'hit_targets', 'defend']);
// how many are meant and stand there: a number in the name, a crowd eight, a group four
export function howMany(model) { const m = String(model || ''); if (!GROUP.test(m)) return 1; const n = groupOf(m).count; return /_x\d+/.test(m) ? Math.min(n, 12) : /crowd/.test(m) ? 9 : 4; }
const each = (o, f) => { if (Array.isArray(o)) for (const x of o) each(x, f); else if (o && typeof o === 'object') { f(o); for (const k in o) each(o[k], f); } };
// may he have company in this stage of this mission: he only stands there
export function stands(def, stage, n) {
  if (!n.role || n.role.animal || n.role.mount || n.role.child || n.role.act === 'dead' || n.task === 'fight_player' || howMany(n.model) < 2) return false;
  let ok = true; const his = (a) => a.id === n.localId, fight = (a) => { if ((a.do === 'set_npc_task' && his(a) && FIGHTS.has(a.task)) || (a.do === 'spawn_npc' && his(a) && FIGHTS.has(a.task)) || (a.type === 'defeat' && (a.target === n.localId || a.target === n.npcId))) ok = false; };
  each(def && def.stages, fight);
  // (where he steals past them: a still guard who sees nothing would be a lie)
  each(stage, (a) => { if (/^(reach_unseen)$/.test(a.type || '') && n.role.act !== 'mourn' && !n.role.crowd) ok = false; if (a.do === 'set_npc_task' && his(a) && MOVES.has(a.task)) ok = false; if (GOALS.has(a.type) && (a.target === n.localId || a.target === n.npcId)) ok = false; });
  return ok;
}
// what they do, and what they hold: the pose of a man with a sword or a bow in his hands looks empty without it
const ACT = { spear_guard: ['spear_guard', 'spear'], hold_weapon: ['spear_guard', 'spear'], herd: ['spear_guard', 'staff'], hold_bow: ['idle'], hold_torch: ['idle'], drum: ['idle'], carry_pot: ['idle'], play: ['idle'], stately: ['idle'], drive: ['idle'], cook: ['idle'], sell: ['idle'] };
export function actOf(n, crowdAct, i) { if (n.role.crowd) return [crowdAct === 'idle' || !crowdAct ? (i % 3 === 1 ? 'talk' : 'idle') : crowdAct === 'afraid' && i % 3 ? (i % 3 === 1 ? 'talk' : 'listen') : i % 4 === 3 && crowdAct !== 'cheer' ? 'idle' : crowdAct]; return ACT[n.role.act] || [n.role.act || 'idle']; }
// where they stand: at his sides and behind him (he looks to +z), a little out of line; who lies needs more room
export function places(n, lies) {
  const out = [], w = lies ? 1.5 : 0.95, d = lies ? 2.2 : 1.05;
  for (let i = 1; out.length < n; i++) { const row = Math.floor(i / 5), c = i % 5, x = [0, -1, 1, -2, 2][c] * w + (row % 2 ? w * 0.5 : 0), r = (k) => Math.abs(Math.sin(i * 12.9898 + k * 78.2)) - 0.5; out.push([x + r(1) * 0.3, -row * d - (Math.abs(c > 2 ? 2 : c > 0 ? 1 : 0)) * 0.12 + r(2) * 0.3, r(3) * 0.7]); }
  return out;
}

export class Companies {
  constructor(sys, fill = onlookers) { this.sys = sys; this.fill = fill; this.g = sys.g; this.of = new Map(); this.t = 0; this.stage = null; this.no = new Set(); }
  get people() { let n = 0; for (const C of this.of.values()) n += C.seats.length; return n; }
  update(dt) {
    const g = this.g, ctx = g.runner && g.runner.ctx, on = ctx && ctx.stage ? `${ctx.def.id}/${ctx.stageId}` : '';
    if (on !== this.stage) { this.stage = on; this.no.clear(); }
    if (this.of.size) { this.mask(); this.aside(dt); }
    if ((this.t -= dt) > 0) return; this.t = 0.4;
    const hero = g.heroF0(), far = (p) => Math.hypot(p.x - hero.x, p.z - hero.z);
    for (const [n, C] of this.of) {
      const gone = n.gone || n.dead || n.down || n.task === 'fight_player' || n.pos.distanceTo(C.at) > 1.6 || !ctx || ctx.def.id !== C.mission || !stands(ctx.def, ctx.stage, n), d = far(C.at);
      // (he walks off, or his part is over: those who are looked at stay until nobody looks)
      // (he races: his fellows drive too.  The four drivers' three still ones stood on at the start line, and every lap went through them)
      if (d > GONE || n.raceCar || n.racePace != null || (gone && (n.task === 'fight_player' || !this.seen(C)))) this.drop(n);
    }
    if (!ctx || !ctx.stage || g.sys.inDark) return;
    for (const n of g.npcs.values()) {
      if (this.of.has(n) || this.no.has(n) || n.gone || !n.loaded || n.down || !n.obj || n.obj.visible === false || n.speed > 0.05 || n.raceCar || n.racePace != null || far(n.pos) > NEAR || this.people >= MOST) continue;
      if (!stands(ctx.def, ctx.stage, n)) { this.no.add(n); continue; }
      // (three of the same "widows_x30" side by side are one group)
      if ([...this.of.keys()].some((m) => m.model === n.model && m.pos.distanceTo(n.pos) < 15)) { this.no.add(n); continue; }
      const own = [...g.npcs.values()].filter((m) => !m.gone && m.model === n.model && m.pos.distanceTo(n.pos) < 15).length;
      this.make(n, Math.min(howMany(n.model) - own, MOST - this.people), ctx);
    }
  }
  make(n, want, ctx) {
    if (want < 1) { this.no.add(n); return; }
    const g = this.g, A = g.acting, crowdAct = n.role.crowd && A ? (A.crowd(n), n.crowdAct) : null, lies = ['sleep', 'wounded', 'lie'].includes(n.role.act), s = Math.sin(n.yaw || 0), c = Math.cos(n.yaw || 0), taken = [], seats = [], hero = g.heroF0(), o = g.root.position, parked = own(g.c && g.c.heroControls && g.c.heroControls.mount).filter((r) => r[1]).map(([x, , S]) => [x.pos.x - o.x, x.pos.z - o.z, x.yaw || 0, S]);
    for (const [x, z, turn] of places(want * 2, lies)) {
      if (seats.length >= want) break; const p = g.onGround(V(n.pos.x + x * c + z * s, n.pos.y, n.pos.z - x * s + z * c)); if (Math.abs(p.y - n.pos.y) > 0.7 || Math.hypot(p.x - hero.x, p.z - hero.z) < 1.1) continue;
      if ([...g.npcs.values()].some((m) => m !== n && !m.gone && m.pos && Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < (m.model === n.model ? 0.75 : 1.4)) || taken.some((q) => q.distanceTo(p) < 0.62)) continue;
      if (parked.some((r) => inCar(p.x, p.z, r))) continue;
      const q = g.free(p.clone(), 0.6, 0.3); if (Math.hypot(q.x - p.x, q.z - p.z) > 0.12 || !g.lineOfSight(g.sceneOf(n.pos).add(V(0, 1.2, 0)), g.sceneOf(p).add(V(0, 1.2, 0)))) continue;
      const [act, held] = actOf(n, crowdAct, seats.length); taken.push(p); seats.push({ x: p.x, y: p.y, z: p.z, yaw: (n.yaw || 0) + turn, act, held, woman: this.dress(n), s: 1 });
    }
    if (!seats.length) { this.no.add(n); return; }
    const group = new THREE.Group(), C = { group, seats, at: n.pos.clone(), mission: ctx.def.id, mesh: null, off: '' }; group.name = 'company'; this.of.set(n, C); g.root.add(group);
    // (the page is not held up: they are there when their figures are)
    this.fill(g, group, seats, plainMat, { tris: RQ.phone ? 1100 : 2400, bodies: 6, turns: true }).then(() => { C.mesh = group.children[0] || null; if (C.mesh) C.all = C.mesh.geometry.index.array.slice(); }).catch(() => {});
  }
  // a crowd of the town is mixed; soldiers are soldiers; women in black are widows; the others wear what he wears (his own body)
  dress(n) {
    const id = n.charId || '', m = `${n.model} ${n.localId || ''}`;
    if (/soldier|_host|footm|survivor|picket/.test(m)) return /^b_padati_\d$/; if (/maid/.test(m)) return /^(b_maid|b_townswoman_\d|b_village_woman)$/; if (/servant/.test(m)) return /^(b_maid|b_groom|town_water_ganga|b_steward)$/;
    if (/widow/.test(m)) return /^b_widow$/; if (/women|_w$|_w_/.test(m)) return true; if (n.role.crowd || !id || /villager|citizen|camp_|gossip/.test(m)) return undefined; return new RegExp(`^${id}$`);
  }
  // He rides or drives at them, or a rival does: they step out of the way in time, like everybody in the road (they are one still mesh,
  // so nothing pushed them, and the car went through them).  Only the corners of him who steps are moved
  aside(dt) {
    const g = this.g, m = g.c && g.c.heroControls && g.c.heroControls.mount, o = g.root.position, cars = this.cars || (this.cars = []); cars.length = 0;
    // (also when he has got down: it stands there, and they stood in it)
    for (const [x, seen, S, on] of own(m)) if (seen) cars.push([x.pos.x - o.x, x.pos.z - o.z, x.yaw || 0, on ? Math.max(0, x.speed || 0) : 0, S]);
    if (g.sys.race) for (const n of g.npcs.values()) if (n.raceCar && !n.gone) cars.push([n.pos.x, n.pos.z, n.yaw || 0, Math.max(0, n.racePace || 0), CAR]);
    if (cars.length) for (const C of this.of.values()) if (C.mesh) for (const [cx, cz, yaw, v, S] of cars) {
      if (Math.hypot(C.at.x - cx, C.at.z - cz) > 26) continue; const fx = Math.sin(yaw), fz = Math.cos(yaw);
      C.seats.forEach((s, i) => {
        const dx = s.x - cx, dz = s.z - cz, u = dx * fx + dz * fz, w = dx * fz - dz * fx, need = S.r + 0.24 + 0.2; if (u < S.back - 0.3 || u > S.front + 0.5 + v * AHEAD_S || Math.abs(w) >= need) return;
        // (in time at his pace; who is nearly under it, at once)
        const k = Math.min(need - Math.abs(w), Math.max(STEP * dt, u < S.front + 0.4 ? need - Math.abs(w) - 0.2 : 0)); let sd = w >= 0 ? 1 : -1;
        if (!this.free(s, fz * sd, -fx * sd, k)) { sd = -sd; if (Math.abs(w) > 0.5 || !this.free(s, fz * sd, -fx * sd, k)) return; }
        this.shift(C, i, fz * sd * k, -fx * sd * k);
      });
    }
  }
  free(s, dx, dz, k) { const S = this.g.solid; return !S || !S.wayClear || S.wayClear(this.g.sceneOf(V(s.x, s.y, s.z)), V(dx, 0, dz), k); }
  shift(C, seat, dx, dz) {
    const s = C.seats[seat]; s.x += dx; s.z += dz; const R = (C.mesh.userData.who || []).find((r) => r[0] === seat); if (!R) return;
    const A = C.mesh.geometry.attributes.position, span = (C.span || (C.span = new Map())).get(seat) || (() => { let a = Infinity, b = -1; for (let i = R[1]; i < R[2]; i++) { a = Math.min(a, C.all[i]); b = Math.max(b, C.all[i]); } C.span.set(seat, [a, b]); return [a, b]; })();
    for (let i = span[0]; i <= span[1]; i++) { A.array[i * 3] += dx; A.array[i * 3 + 2] += dz; } A.needsUpdate = true; C.mesh.geometry.boundingSphere = null; this.stepped = (this.stepped || 0) + 1;
  }
  // who is before the lens, or between it and him who speaks
  mask() {
    const g = this.g, cam = g.camera && g.camera.position; if (!cam) return; const o = g.root.position, L = g.cine && g.acting && g.acting.line, who = L && (L.n || L.who), f = L ? (who && who.pos ? g.face(who) : L.hero ? g.face('hero') : null) : null;
    for (const C of this.of.values()) {
      if (!C.mesh || !C.all) continue; let off = '';
      C.seats.forEach((s, i) => { const x = s.x + o.x, y = s.y + o.y, z = s.z + o.z, dx = cam.x - x, dz = cam.z - z; let hide = dx * dx + dz * dz < (g.cine ? 2.2 : 0.5) && cam.y - y < 2.2;
        if (!hide && g.cine) for (const t of f ? [f] : []) { const ax = t.x - cam.x, az = t.z - cam.z, l2 = ax * ax + az * az, k = ((x - cam.x) * ax + (z - cam.z) * az) / (l2 || 1); if (k > 0.02 && k < 0.97 && Math.hypot(cam.x + ax * k - x, cam.z + az * k - z) < 0.5) hide = true; }
        if (hide) off += i + ','; });
      if (off === C.off) continue; C.off = off; const set = new Set(off.split(',').filter(Boolean).map(Number)), I = C.mesh.geometry.index; let k = 0;
      for (const [seat, a, b] of C.mesh.userData.who || []) if (!set.has(seat)) { I.array.set(C.all.subarray(a, b), k); k += b - a; }
      I.needsUpdate = true; C.mesh.geometry.setDrawRange(0, k);
    }
  }
  seen(C) { const cam = this.g.camera; if (!cam || !C.mesh) return false; const p = C.at.clone().add(this.g.root.position); if (p.distanceTo(cam.position) > 45) return false; const s = new THREE.Sphere(p.add(V(0, 0.9, 0)), 2.6), F = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return F.intersectsSphere(s); }
  // for solid_bodies.js: each of them as a thing that stands there
  bodies(near, out, root) { for (const C of this.of.values()) if (C.mesh) C.seats.forEach((s, i) => { const p = V(s.x, s.y, s.z).add(root); if (near(p)) out.push({ id: `company:${i}`, kind: 'animal', name: 'one of a crowd', pos: p, yaw: s.yaw, shape: SHAPE, state: 'mount', obj: null, ref: s, fixed: true, herd: this }); }); }
  drop(n) { const C = this.of.get(n); if (!C) return; this.of.delete(n); C.group.userData.gone = true; C.group.removeFromParent(); for (const m of C.group.children) m.geometry.dispose(); }
  reset() { for (const n of [...this.of.keys()]) this.drop(n); this.no.clear(); }
  testApi() { return [...this.of].map(([n, C]) => ({ of: n.localId || n.id, model: n.model, with: C.seats.length, drawn: C.mesh ? (C.mesh.userData.who || []).length : 0, act: C.seats[0].act, tris: C.mesh ? C.mesh.geometry.index.count / 3 : 0, off: C.off })); }
}
const CAR = { back: -0.8, front: 3.3, r: 0.72 }, HORSE = { back: -0.75, front: 1.1, r: 0.32 }, AHEAD_S = 0.8, STEP = 2.6;          // (solid_bodies.js SHAPE; seconds before it is there; m/s)
const SHAPE = { back: -0.04, front: 0.04, r: 0.24, mid: 0.9 };
// his chariot and his horse, driven or left standing: [it, does it stand in the picture, its size, is he on it]
function own(m) {
  const out = []; if (!m) return out; const C = m.chariot, H = m.horse;
  if (C && C.pos) out.push([C, m.driving || !!(C.C && C.C.g && C.C.g.visible !== false), CAR, !!m.driving]);
  if (H && H.pos) out.push([H, m.riding || !!(H.H && H.H.o && H.H.o.visible !== false), HORSE, !!m.riding]);
  return out;
}
function inCar(x, z, [cx, cz, yaw, S]) { const fx = Math.sin(yaw), fz = Math.cos(yaw), dx = x - cx, dz = z - cz, u = dx * fx + dz * fz, w = dx * fz - dz * fx; return u > S.back - 0.4 && u < S.front + 0.4 && Math.abs(w) < S.r + 0.44; }
