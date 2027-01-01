// Armies on the field (wave 8): a mission file's `army` block (game/schema/mission.schema.json) puts two whole armies
// on the stand-in plain of Kurukshetra (or any field): foot soldiers in their formation, chariots in front, horsemen
// on the wings, elephants, standards.  They are drawn as a few InstancedMeshes (army_look.js: one draw call each, no
// shadows, animated in the vertex shader), so a phone draws an army of hundreds for 4-6 draw calls.
//
// Only the people near the hero are real fighters (the mission's own spawns: systems.js); the army is the crowd
// round them.  Each side's block moves as one (an offset a side), so a stage of the mission can make the armies
//   form     stand in their array            advance  walk toward each other      clash  meet at the hero and fight
//   push     our side gains ground           hold     the line stands where it is  fall_back  our line gives way: the
//   rout     the foe turns and runs          withdraw both go back to camp          hero is left in front
//   night    only the fallen lie on the field camp  soldiers stand about the camp   none   no army
//   fallen   after the war: the field of the dead (half of each army lies where it stood, the rest are gone)
// (army.stages: { stage id: state, or { state, formation, own_morale, foe_morale, volleys, fall } }).  The line of a
// fight follows the hero (the fight is where he is), shifted by morale: every foe the hero brings down lowers the
// foe's morale and raises his own side's, and the line moves forward; the side with the lower morale loses more men.
// The fallen stay where they fell for the rest of the mission.  volleys "hero": arrows fall where the hero stands
// (a ring on the ground shows where, a moment before): keep moving.  The browser shows this; the C# runtime has no
// army (it is the look of the field, not a rule of the mission: no objective depends on it).
import * as THREE from 'three';
import { RQ } from '../render/quality.js';
import { seenOnly } from '../render/in_view.js';
import { audio } from '../audio/audio.js';
import { armyUniforms, armyMaterial, eyeStep, dressAs, soldierGeometry, chariotGeometry, horsemanGeometry, elephantGeometry, bannerGeometry, BUBBLES, MODE } from './army_look.js';
import { AW } from './army_words.js';
import { Twists } from './mission_twists.js';     // carried comrades, champions (the wave-8 twists)
import { ArmyRiders, riderNote } from './army_riders.js';      // the near horsemen and chariots: the game's own horse, the men of the ranks
import { ArmyElephants } from './army_elephants.js';   // the real war elephant (ranks instanced, the near one full)
import { WATER_Y } from './player/moves.js';
import { nearMen, nearBudget, menNote } from './army_men.js';      // the near ranks: the game's own foot soldier, made light

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v) => V(v.x, 0, v.z);
// the side's colour (cloth, coats, flags): the Pandavas in saffron, the Kurus in dark red, their allies by kingdom
const COLOUR = {
  pandava: 0xd98a26, kuru: 0x8e1d16, kaurava: 0x8e1d16, gandhara: 0x4a5878, madra: 0x3f6a34, matsya: 0x2b7470, panchala: 0xe6ddc0,
  sindhu: 0x7a5530, naga: 0x2d5a38, rakshasa: 0x2a2220, trigarta: 0x6a3570, vrishni: 0xcfb233, yadava: 0xcfb233, manipura: 0x4f86b8,
  kalinga: 0x9a4a2a, pragjyotisha: 0x6b6b30, kekaya: 0xb05a7a, dasyu: 0x4a4030,
};
// a fallen man lies on his back (his front, shield and spear up: nothing of him under the ground), along the way he
// faced (heads and feet of the next ranks, not bodies across each other), turned a little; LIE: his back off the ground
const LIE = 0.13, _q = new THREE.Quaternion(), _s = V(), _p = V(), _e = new THREE.Euler();
function lying(m4, u) {
  m4.decompose(_p, _q, _s); _e.setFromQuaternion(_q, 'YXZ');
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, _e.y + (u - 0.5) * 0.6 + (u > 0.8 ? Math.PI : 0), 0, 'YXZ'));
}
// nobody of an army stands in a river or a lake: whoever's ground lies lower than this is left out while his place is
// there (aB.z 1: the far figure, the near one, the elephant, the torch, all read the one mark).  0.5 m over the water:
// the marks follow a walking block in some frames, so he is out before he is wet (test_army_dry.mjs asks for 0.3 m).
// A fight's blocks go along with the hero, so on a shore men's places cross the water line all the time: nobody comes or
// goes before his eyes (`sees`): whose place goes into the water there halts on the bank (`halted`), whose place comes
// out of it waits until he looks away.
const DRY = WATER_Y + 0.5;
const ASK = { every: 30, most: 4 };      // askAgain: seconds between, times in a battle
const BEAST = 4;      // half the length of an elephant or a war cart, and a step (m)
const HAND_FAR = { x: -0.27, y: 1.3, z: 0.22 };      // the far figure's spear hand (army_look.js soldierGeometry)
const STATES = new Set(['none', 'camp', 'form', 'advance', 'clash', 'push', 'hold', 'fall_back', 'rout', 'withdraw', 'night', 'fallen']);
const FIGHTING = new Set(['clash', 'push', 'hold', 'fall_back']);
// how many figures a tier draws at most (both sides together): the phone and its lighter steps far fewer
function budget() {
  if (RQ.lite) return { foot: 240, chariot: 16, horse: 24, elephant: 6, banner: 14 };
  if (RQ.phone) return { foot: RQ.low ? 320 : 400, chariot: 24, horse: 36, elephant: 8, banner: 20 };
  let tier = 'high'; try { tier = (typeof window !== 'undefined' && window.__preview && window.__preview.quality && window.__preview.quality().tier) || 'high'; } catch { /* before the page is up */ }
  if (tier === 'low') return { foot: 700, chariot: 36, horse: 50, elephant: 12, banner: 30 };
  if (tier === 'medium') return { foot: 1100, chariot: 48, horse: 70, elephant: 16, banner: 40 };
  return { foot: 1400, chariot: 60, horse: 90, elephant: 20, banner: 48 };
}
// a tiny seeded random (the same army every time a stage starts)
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ------------------------------------------------------------------ formations: slots { x: across, d: back from the front }
// The arrays of the epic by their names (vyuha): vajra (the thunderbolt, three prongs), krauncha / garuda / shyena (a
// bird: beak, body, wings), makara (the crocodile's jaws), chakra / padma / mandala (the wheel, rings with a mouth),
// suchi (the needle), shakata (the cart), ardhachandra (the half moon), line, column (on the march) and camp.
export function footSlots(form, n, r) {
  const out = []; const sx = 1.5, sd = 1.7;
  const rows = (count, perRow, x0 = 0, d0 = 0, taper = 0) => {
    for (let i = 0; out.length < n && i < count; i++) {
      const row = Math.floor(i / perRow), k = i % perRow;
      const w = Math.max(1, Math.min(perRow, taper ? 1 + row * taper : perRow));
      if (taper && k >= w) { count++; continue; }
      out.push({ x: x0 + (k - (w - 1) / 2) * sx, d: d0 + row * sd });
    }
  };
  const f = String(form || 'line');
  if (f === 'vajra') { const per = Math.ceil(n / 3), W = Math.sqrt(per) * 3.2; for (const x0 of [-W, 0, W]) rows(per, Math.ceil(Math.sqrt(per * 2.2)), x0, x0 === 0 ? 0 : 6, 2); }
  else if (f === 'suchi' || f === 'column') rows(n, f === 'column' ? 5 : 7, 0, 0, f === 'suchi' ? 1 : 0);
  else if (f === 'wedge') rows(n, Math.ceil(Math.sqrt(n * 2.5)), 0, 0, 2);
  else if (f === 'krauncha' || f === 'garuda' || f === 'shyena') {
    rows(Math.round(n * 0.18), 5, 0, 0, 1);                            // the beak
    const body = Math.round(n * 0.4); rows(body, Math.ceil(Math.sqrt(body * 3)), 0, 12);
    for (let i = 0; out.length < n; i++) {                              // the wings, swept back
      const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), along = Math.floor(k / 4), across = k % 4;
      out.push({ x: s * (Math.ceil(Math.sqrt(body * 3)) * sx / 2 + 3 + along * 1.6), d: 14 + along * 1.1 + across * sd });
    }
  } else if (f === 'makara') { const per = Math.ceil(n * 0.3); rows(per, Math.ceil(Math.sqrt(per * 2)), -14, 0, 2); rows(per, Math.ceil(Math.sqrt(per * 2)), 14, 0, 2); rows(n - out.length, Math.ceil(Math.sqrt(n)), 0, 16); }
  else if (f === 'chakra' || f === 'padma' || f === 'mandala') {
    let R = 8; const mouth = f === 'chakra' ? 0.28 : 0;
    while (out.length < n) {
      const m = Math.floor((2 * Math.PI * R) / 1.7);
      for (let i = 0; i < m && out.length < n; i++) { const a = (i / m) * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < mouth) continue; out.push({ x: Math.sin(a) * R, d: (1 - Math.cos(a)) * R }); }
      R += 2.2;
    }
  } else if (f === 'ardhachandra' || f === 'crescent') { rows(n, Math.ceil(Math.sqrt(n * 9)), 0, 0); const W = Math.ceil(Math.sqrt(n * 9)) * sx / 2; for (const s of out) s.d += 22 * (1 - (s.x / W) ** 2); }
  else if (f === 'shakata') { const per = Math.ceil(Math.sqrt(n * 4)); rows(n, per, 0, 0); for (const s of out) s.x *= 0.55 + 0.45 * Math.min(1, s.d / 25); }
  else if (f === 'camp') {
    for (let g = 0; out.length < n; g++) {                              // small groups round their fires
      const cx = (r() - 0.5) * 150, cd = r() * 90, m = 6 + Math.floor(r() * 8);
      for (let i = 0; i < m && out.length < n; i++) { const a = (i / m) * Math.PI * 2 + r(); const rr = 2.2 + r() * 1.5; out.push({ x: cx + Math.sin(a) * rr, d: cd + Math.cos(a) * rr, face: a + Math.PI }); }
    }
  } else rows(n, Math.ceil(Math.sqrt(n * 8)), 0, 0);
  for (const s of out) { s.x += (r() - 0.5) * 0.5; s.d += (r() - 0.5) * 0.5; }
  return out.slice(0, n);
}

export class Army {
  constructor(g) {
    this.g = g; this.on = false; this.U = armyUniforms(); this.t = 0;
    this.meshes = {}; this.sides = []; this.state = 'none'; this.spec = null; this.volley = null; this.arrows = []; this.hits = 0;
    this.twists = new Twists(g); this.eleph = new ArmyElephants(this); this.riders = new ArmyRiders(this);
    const b = g.bus;
    b.on('MissionStarted', (e) => this.setup(e.missionId));
    b.on('StageStarted', (e) => this.stage(e.stageId));
    b.on('MissionEnded', () => this.clear());
    b.on('NpcDown', (e) => this.downed(e));
  }
  get def() { const g = this.g; const id = g.runner && g.runner.ctx && g.runner.ctx.def.id; return (id && g.runner.missions[id]) || g.def; }

  // ------------------------------------------------------------ setup: the two armies of the mission, or none
  setup() {
    this.clear();
    const a = this.def && this.def.army; if (!a || !a.own || !a.foe) return;
    this.cfg = a; this.on = true; this.t = 0; this.hits = 0; this.latS = 0; this.lineS = null;
    const B = budget();
    const size = (s) => Math.max(1, Number(s.size) || 1000);
    const tot = size(a.own) + size(a.foe);
    this.sides = [a.own, a.foe].map((s, i) => ({ cfg: s, i, share: size(s) / tot, morale: Number(s.morale ?? 60), off: V(), goal: V(), mode: MODE.still, turn: 0, speed: 1.4, fallen: 0, form: s.formation || 'line' }));
    // the meshes: as many instances as the budget gives, split between the sides by their size
    this.counts = {
      foot: this.sides.map((s) => Math.round(B.foot * s.share)),
      chariot: this.sides.map((s) => Math.min(Number(s.cfg.chariots ?? 8), Math.round(B.chariot * s.share * 1.2))),
      horse: this.sides.map((s) => Math.min(Number(s.cfg.horse ?? 0), Math.round(B.horse * s.share * 1.2))),
      elephant: this.sides.map((s) => Math.min(Number(s.cfg.elephants ?? 0), Math.round(B.elephant * s.share * 1.2))),
      banner: this.sides.map((s) => Math.min(Number(s.cfg.banners ?? 10), Math.round(B.banner * s.share * 1.2))),
    };
    const mk = (kind, geo, hip, near = 0, far = 0, eye = 0.1) => {
      const total = this.counts[kind][0] + this.counts[kind][1]; if (!total) return null;
      const g = geo(); const mat = armyMaterial(this.U, hip, near, far, eye);
      const m = new THREE.InstancedMesh(g, mat, total);
      m.name = 'army_' + kind; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.geometry.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4));
      m.geometry.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4));
      m.setColorAt(0, new THREE.Color());
      this.g.root.add(m); if (RQ.phone) this.onlySeen(m, { banner: 6, chariot: 5, elephant: 6 }[kind] || 3.5, far);
      return m;
    };
    this.meshes = { foot: mk('foot', () => soldierGeometry(!!RQ.phone), 0.8, 0, 1), chariot: mk('chariot', chariotGeometry, 0.95, 0, 1, 1), horse: mk('horse', horsemanGeometry, 0.95, 0, 1, 1), elephant: mk('elephant', elephantGeometry, 1.4, 30, 0, 0.3), banner: mk('banner', bannerGeometry, 0) };
    // arrows in the air: short lines (one draw call, only while a volley flies)
    const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(new Float32Array(140 * 6), 3));
    this.arrowLines = new THREE.LineSegments(ag, new THREE.LineBasicMaterial({ color: 0x2a2016 })); this.arrowLines.frustumCulled = false; this.arrowLines.visible = false; this.arrowLines.name = 'army_arrows';
    this.g.root.add(this.arrowLines);
    // the ring where a volley will fall (only while it is coming): red dots on the ground, drawn with the dust (no draw of its own)
    this.ring = { visible: false, position: V() };
    this.makeFx();
    this.wantMen(); this.riders.want(); this.asks = { t: ASK.every, n: ASK.most };
    this.layout();
    this.bar();
    if (this.meshes.elephant) { if (this.eleph.model) this.eleph.apply(); else this.eleph.want(); }
  }
  clear() {
    if (this.eleph) this.eleph.clear(); if (this.riders) this.riders.clear();
    for (const m of Object.values(this.meshes)) if (m) { this.g.root.remove(m); m.geometry.dispose(); m.material.dispose(); }
    if (this.arrowLines) { this.g.root.remove(this.arrowLines); this.arrowLines.geometry.dispose(); this.arrowLines = null; }
    this.ring = null; this.nearSet = null;
    if (this.fx) { this.g.root.remove(this.fx.pts); this.fx.pts.geometry.dispose(); this.fx = null; }
    this.meshes = {}; this.sides = []; this.on = false; this.state = 'none'; this.volley = null; this.arrows = []; this.seeded = false; this.zones = null; this.way = null; this.freeAt = undefined;
    this.sound(false); if (this.barEl) this.barEl.classList.remove('on');
  }

  // where a place of the mission is (F0), without making a stand-in patch for it (the army is only the look)
  placeF0(id) {
    const g = this.g; if (!id) return null;
    const raw = (g.rawLocation && g.rawLocation(id, 0)) ?? (g.sys && g.sys.rawPlace(id));
    return raw ? g.onGround(g.kmToF0(raw)) : null;
  }
  // the frame of the field: our front (where our first rank stands), the direction to the enemy, the gap between the fronts
  frame() {
    const a = this.cfg; const hero = this.g.heroF0();
    let own = this.placeF0(a.own.at) || hero.clone();
    let foe = this.placeF0(a.foe.at) || this.placeF0(a.front);
    let fwd = foe ? flat(foe).sub(flat(own)) : V(Math.sin(this.g.state.yaw), 0, Math.cos(this.g.state.yaw));
    if (fwd.lengthSq() < 1) fwd = V(0, 0, 1);
    fwd.normalize();
    const ahead = Number(a.own.ahead_m ?? 8);
    const front = own.clone().addScaledVector(fwd, ahead);
    const D = Math.max(90, Math.min(Number(a.gap_m ?? 320), foe ? flat(foe).distanceTo(flat(front)) : 320));
    return { front, fwd, lat: V(fwd.z, 0, -fwd.x), D, known: !!this.placeF0(a.own.at) };
  }
  wet(h) { return h < DRY && !this.anywhere ? 1 : 0; }      // (anywhere: the tests' look at the armies without the rule)
  // the big ones of the ranks (elephants, war carts, horsemen) keep off the ground round the goals of the stage, off the
  // way there and off the hero: an elephant stood in the ring he raced to, and in his chariot.  Told once in a while (F0)
  freeGround() {
    const c = this.g.runner && this.g.runner.ctx, st = c && c.stage, done = (c && c.doneObjectives) || new Set(), Z = (this.zones = []); this.way = null;
    for (const o of (st && st.objectives) || []) {
      if (!o.location || done.has(o.id)) continue; const p = this.placeF0(o.location); if (!p) continue;
      Z.push({ x: p.x, z: p.z, r: Math.min(40, Math.max(8, Number(o.radius_m) || 8)) + BEAST }); if (!this.way && !o.optional) this.way = p;
    }
  }
  // in a house or a wall of a town of the land: nobody of the ranks stands there (the Fall of Kampilya is fought in its streets)
  housed(x, z) { const T = this.g.world && this.g.world.land && this.g.world.land.towns, r = this.g.root.position; return T && T.within && T.within(x + r.x, z + r.z, 0.35) ? 1 : 0; }
  taken(m, x, z) {
    if (this.housed(x, z)) return 1;
    if (!this.zones || this.anyhow || (m !== this.meshes.elephant && m !== this.meshes.chariot && m !== this.meshes.horse)) return 0;
    for (const q of this.zones) if ((x - q.x) ** 2 + (z - q.z) ** 2 < q.r * q.r) return 1;
    const h = this.g.heroF0(), r = this.heroR || 6, dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz < r * r) return 1;
    if (!this.way) return 0; const wx = this.way.x - h.x, wz = this.way.z - h.z, l = Math.hypot(wx, wz); if (l < 1) return 0;
    const a = (dx * wx + dz * wz) / l; return a > 0 && a < l && Math.abs(dx * wz - dz * wx) / l < BEAST + 2 ? 1 : 0;
  }
  // every instance at its slot: side 0 at our front facing the enemy, side 1 at D ahead facing us
  layout(forms) {
    if (!this.on) return;
    const F = this.F = this.frame(); const g = this.g; const r = rng(7 + (this.def.id || '').length * 131);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V(1, 1, 1), up = V(0, 1, 0), col = new THREE.Color();      // (sc: set per figure in put)
    for (const m of Object.values(this.meshes)) if (m) m.userData.halted = null;
    const at = { foot: 0, chariot: 0, horse: 0, elephant: 0, banner: 0 };
    this.ranges = { foot: [], chariot: [], horse: [], elephant: [], banner: [] };
    for (const s of this.sides) {
      if (forms && forms[s.i]) s.form = forms[s.i];
      const sign = s.i === 0 ? 1 : -1;
      const base = s.i === 0 ? F.front.clone() : F.front.clone().addScaledVector(F.fwd, F.D);
      const fw = F.fwd.clone().multiplyScalar(sign), lt = F.lat.clone().multiplyScalar(sign);
      const yaw = Math.atan2(fw.x, fw.z);
      const tint = new THREE.Color(COLOUR[s.cfg.side] ?? 0x887766);
      const put = (kind, x, d, faceOff = 0, rank = 0) => {
        const mesh = this.meshes[kind]; if (!mesh) return;
        const i = at[kind]++;
        const p = base.clone().addScaledVector(lt, x).addScaledVector(fw, -d); g.onGround(p);
        // no two alike: a man's height and build, a turn of the body, a gap in the ranks now and then (a man not there),
        // the cloth of his own house: the side's colour darker or lighter, a few in plain undyed linen
        const man = kind === 'foot', h = man ? 0.92 + r() * 0.16 : 0.96 + r() * 0.08;
        if (man && r() < 0.05) sc.set(0, 0, 0); else sc.set(h * (man ? 0.94 + r() * 0.12 : 1), h, h);
        q.setFromAxisAngle(up, yaw + faceOff + (man ? (r() - 0.5) * 0.35 : 0)); m4.compose(p, q, sc); mesh.setMatrixAt(i, m4);
        const A = mesh.geometry.attributes.aA, Bt = mesh.geometry.attributes.aB;
        A.setXYZW(i, r() * Math.PI * 2, s.i, rank, r()); Bt.setXYZW(i, 0, 0, this.wet(p.y) || this.housed(p.x, p.z), 0);
        const u = r(); if (man && u < 0.08) col.setHex(0xd8ccb0).multiplyScalar(0.85 + r() * 0.2);
        else { col.copy(tint).multiplyScalar(0.7 + r() * 0.5); col.offsetHSL((r() - 0.5) * 0.04, (r() - 0.5) * 0.2, 0); }
        mesh.setColorAt(i, col);
      };
      const foot = footSlots(s.form, this.counts.foot[s.i], r);
      const maxD = Math.max(1, ...foot.map((f) => f.d));
      const W = Math.max(30, ...foot.map((f) => Math.abs(f.x))) ;
      this.ranges.foot.push([at.foot, foot.length]);
      for (const f of foot) put('foot', f.x, f.d, f.face !== undefined ? f.face : 0, Math.min(1, f.d / maxD));
      const camp = s.form === 'camp';
      const nc = this.counts.chariot[s.i]; this.ranges.chariot.push([at.chariot, nc]);
      // chariots on the wings beyond the horse (two columns a side, their horses' heads behind the front rank), horsemen
      // on the wings, elephants behind the foot: when two fronts meet only the foot press against each other (no figure
      // of one side stands inside the other's)
      for (let k = 0; k < nc; k++) { if (camp) { put('chariot', (r() - 0.5) * 140, 20 + r() * 70, r() * 6.28, 1); continue; } const sd = k % 2 ? 1 : -1, j = Math.floor(k / 2); put('chariot', sd * (W + 34 + (j % 2) * 5), 4 + Math.floor(j / 2) * 7, 0, 0.3); }
      const nh = this.counts.horse[s.i]; this.ranges.horse.push([at.horse, nh]);
      for (let k = 0; k < nh; k++) { const sd = k % 2 ? 1 : -1, j = Math.floor(k / 2); put('horse', sd * (W + 14 + (j % 5) * 2.6), 4 + Math.floor(j / 5) * 3.4, 0, 0.2); }
      const ne = this.counts.elephant[s.i]; this.ranges.elephant.push([at.elephant, ne]);
      for (let k = 0; k < ne; k++) camp ? put('elephant', (r() - 0.5) * 160, 40 + r() * 60, r() * 6.28, 1) : put('elephant', (k - (ne - 1) / 2) * Math.max(14, (2 * W) / Math.max(1, ne)) + 5, maxD + 9, 0, 0.9);
      const nb = this.counts.banner[s.i]; this.ranges.banner.push([at.banner, nb]);
      for (let k = 0; k < nb; k++) { const f = foot[Math.floor(((k + 0.5) / nb) * foot.length)] || { x: 0, d: 0 }; put('banner', f.x + 0.8, Math.max(2, f.d * 0.35 + 3), 0, 0.4); }
      s.foot = foot.length; s.fallen = 0;
    }
    for (const m of Object.values(this.meshes)) if (m) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.geometry.attributes.aA.needsUpdate = true; m.geometry.attributes.aB.needsUpdate = true; }
    if (this.nearSet) { this.nearSet = new Set(); this.nearDirty = true; }
  }

  colourOf(i) { return new THREE.Color(COLOUR[this.sides[i] ? this.sides[i].cfg.side : ''] ?? 0x887766); }

  // ------------------------------------------------------------ the stage says what the armies do
  stageSpec(id) {
    const st = this.cfg && this.cfg.stages; const v = st ? st[id] : undefined;
    if (v === undefined) return null;
    return typeof v === 'string' ? { state: v } : { ...v };
  }
  stage(id, late = false) {
    if (!this.on) return;
    const ran = !!this.flow; if (ran && !late) { const st = this.def && (this.def.stages || []).find((s) => s.id === id), f = st && (st.on_enter || [])[0]; if (f && f.do === 'fade_out') { this.flow.later = { id, t: (f.seconds || 0.5) + 0.05 }; return; } } if (ran) this.flow.end();          // (they ran as a crowd: karna_day.js; the ranks are laid out anew)
    const sp = this.stageSpec(id) || (ran ? { state: this.state } : null); if (!sp) return;            // a stage not named keeps what the armies were doing
    const state = STATES.has(sp.state) ? sp.state : 'form';
    const was = this.state; this.state = state; this.spec = sp;
    const forms = [sp.formation_own ?? (sp.formation === 'camp' ? 'camp' : null), sp.formation_foe ?? (sp.formation === 'camp' ? 'camp' : null)];
    const back = [this.sides[0].cfg.formation || 'line', this.sides[1].cfg.formation || 'line'];
    const want = forms.map((f, i) => f || back[i]);
    // (the field again where its places are: at the mission's start they may not have been known, and the arrays stood
    // round the hero's first place, kilometres from the fight)
    const F2 = this.F && !this.F.known ? this.frame() : null, moved = !!(F2 && F2.known);
    if (moved || want[0] !== this.sides[0].form || want[1] !== this.sides[1].form) { this.layout(want); for (const s of this.sides) s.off.set(0, 0, 0); this.latS = 0; }
    if (typeof sp.own_morale === 'number') this.sides[0].morale = sp.own_morale;
    if (typeof sp.foe_morale === 'number') this.sides[1].morale = sp.foe_morale;
    this.lineS = null; this.snap = FIGHTING.has(state) || state === 'advance';
    this.volley = sp.volleys === 'hero' ? { t: 3, phase: 'wait', at: V(), land: 0 } : null;
    if (FIGHTING.has(state) && !FIGHTING.has(was)) { try { audio.play('dundubhi', { gain: 0.7, bus: 'sfx' }); } catch { /* no sound */ } }
    if (state === 'fallen' && !this.seeded) this.seedFallen();
    const dark = state === 'night' || state === 'none' || state === 'fallen';
    this.U.uHideAlive.value = dark ? 1 : 0;
    for (const k of ['chariot', 'horse', 'elephant', 'banner']) if (this.meshes[k]) this.meshes[k].visible = !dark;
    if (this.meshes.foot) this.meshes.foot.visible = state !== 'none';
    if (this.meshes.near) { this.meshes.near.visible = state !== 'none'; this.nearDirty = true; }
    this.g.hub.log(`army: ${state}${sp.volleys ? ' (volleys ' + sp.volleys + ')' : ''}`);
  }

  // after the camera is set (main.js)
  eye(dt) { if (this.on && this.F && eyeStep(this.U, this.seen || (this.seen = {}), this.g.camera.position.clone().sub(this.g.root.position), !!this.g.cine, this.sides[0].off, this.sides[1].off, dt, this.g.camera.getWorldDirection(V()), this.flow ? 4.5 : 10)) { this.nearDirty = this.cutTo = true; this.pickNear(0); } }

  // ------------------------------------------------------------ every step
  tick(dt) {
    this.twists.tick(dt);
    if (!this.on || !this.F) return;
    this.t += dt; const U = this.U; U.uTime.value = this.t;
    const F = this.F, hero = this.g.heroF0();
    // the hero along the field (0: our front); far off the field the fight stays on it
    // (a fight goes where he is, even far from the arrays: the mission's people may stand a kilometre off the slots)
    const sH = flat(hero).sub(flat(F.front)).dot(F.fwd);      // (no limit: kilometres off the arrays, the fight is where he is)
    const [own, foe] = this.sides; const st = this.state;
    const push = THREE.MathUtils.clamp((own.morale - foe.morale) * 0.15, -8, 8);
    // where each side's front should be along the field (s), its pace and what it does
    let sOwn = 0, sFoe = F.D, vOwn = 1.4, vFoe = 1.4;
    own.turn = 0; foe.turn = 0;
    if (st === 'advance') { sOwn = F.D / 2 - 22; sFoe = F.D / 2 + 22; }
    else if (FIGHTING.has(st)) {
      // where the two fronts meet: just past his clearing (12 m), his own ranks round him and behind, the foe's beyond
      // (the foe's block is only some 9 m deep: met at 6 m it lay all in his clearing and the picture was empty); falling
      // back, his line goes 10 m behind him and the foe stands 13 m before him: he is alone between them
      const want = st === 'hold' ? (this.lineS != null && Math.abs(this.lineS - sH - 9) < 15 ? this.lineS : sH + 9) : st === 'push' ? sH + 14 + push : st === 'fall_back' ? sH + 12 : sH + 9 + push;
      // (far from him, the line is already where he is: he came by a cut of the road, a change of hero, a retry, a
      // teleport; walking 2.5 m a second a kilometre back, the field round him stood empty)
      if (this.lineS != null && Math.abs(want - this.lineS) > 60) { this.lineS = null; this.snap = true; this.snapShort = 0; }
      this.lineS = this.lineS == null ? want : this.lineS + THREE.MathUtils.clamp(want - this.lineS, -2.5 * dt, 2.5 * dt);
      sOwn = st === 'fall_back' ? this.lineS - 22 : this.lineS - 1.3; sFoe = this.lineS + 1.3;
      vOwn = vFoe = 3.2; if (st === 'fall_back') vOwn = 1.2;      // (his line gives way slowly, step by step, facing the foe)
    } else if (st === 'rout') { sOwn = (this.lineS ?? sH) + 10; sFoe = F.D + 260; vFoe = 4; foe.turn = 1; }
    else if (st === 'withdraw') { sOwn = -70; sFoe = F.D + 70; own.turn = 1; foe.turn = 1; vOwn = vFoe = 1.2; }
    // across the field: in a fight both blocks slide to where the hero is (the battle is round him), in the arrays they
    // stand where the file puts them, and going back they go straight back from where they fought
    const latH = flat(hero).sub(flat(F.front)).dot(F.lat);
    const latWant = FIGHTING.has(st) || st === 'rout' ? latH : st === 'withdraw' ? (this.latS ?? 0) : 0;
    if ((this.snap || FIGHTING.has(st)) && Math.abs(latWant - (this.latS ?? 0)) > 40) { if (!this.snap) this.snapShort = 0; this.latS = latWant; this.snap = true; }
    this.latS = (this.latS ?? 0) + THREE.MathUtils.clamp(latWant - (this.latS ?? 0), -3 * dt, 3 * dt);
    own.goal.copy(F.fwd).multiplyScalar(sOwn).addScaledVector(F.lat, this.latS); foe.goal.copy(F.fwd).multiplyScalar(sFoe - F.D).addScaledVector(F.lat, this.latS);
    // a fight that starts far from where the armies stood: they are already there, and charge only the last 40 m
    // (at a stage's start they charge the last 15 m; when he came to them in the middle of it, they are there)
    let jumped = false;
    if (this.snap) { const short = this.snapShort ?? (st === 'advance' ? 40 : 15); for (const s of this.sides) { const d = s.goal.clone().sub(s.off); if (d.length() > 40) { s.off.copy(s.goal).addScaledVector(d.normalize(), -short); jumped = true; } } this.snap = false; this.snapShort = null; }
    for (const [s, v] of [[own, vOwn], [foe, vFoe]]) {
      if (this.g.cine && FIGHTING.has(st)) s.goal.copy(s.off);      // (in a scene the lines fight on where they are: they slid through the picture to stand round him)
      const d = s.goal.clone().sub(s.off); const len = d.length();
      const moving = len > 0.4;
      if (moving) { s.off.addScaledVector(d, Math.min(1, (v * dt) / len)); s.way = d.clone().multiplyScalar(1 / len); }
      const fighting = FIGHTING.has(st) && !moving || (FIGHTING.has(st) && len < 4);
      s.mode = st === 'rout' && s === foe ? MODE.flee : st === 'rout' && s === own ? (moving ? MODE.walk : MODE.cheer)
        : fighting ? MODE.fight : moving ? (v > 2 && len > 6 ? MODE.run : MODE.walk) : MODE.still;
      if (st === 'fall_back' && s === own && moving) s.mode = MODE.walk;
    }
    U.uOff0.value.copy(own.off); U.uOff1.value.copy(foe.off);
    U.uMode0.value = own.mode; U.uMode1.value = foe.mode; U.uTurn0.value = own.turn; U.uTurn1.value = foe.turn;
    // the bubbles: round the hero, and round the real people of the mission near him
    const B = U.uBub.value; let k = 0;
    // (nobody of the ranks within 12 m of him in a fight: the real fighters stand there; 6 m in the arrays and on the march)
    const heroR = this.heroR = this.flow ? this.flow.r : FIGHTING.has(st) || st === 'rout' ? 12 : 6;
    B[k++].set(hero.x, hero.y, hero.z, heroR);
    const near = [];
    for (const n of this.g.npcs.values()) { if (n.gone) continue; const d = flat(n.pos).distanceTo(flat(hero)); if (d < 90) near.push([d, n, (n.tac && n.tac.mounted) || n.mountObj ? Math.max(2.2, Number(this.spec && this.spec.room_m) || 0) : 0]); }          // (stages room_m: both armies stand back from the two who fight, and nobody of the ranks stands in their horses)
    for (const p of this.g.props.values()) { if (p.gone || !p.pos) continue; const d = flat(p.pos).distanceTo(flat(hero)); if (d < 90) near.push([d, p, 3.2]); }
    // (horses without a rider are nobody of the mission: one stood in a man of the ranks, whose shield came out of its flank.  A fallen foe's, and his own that waits)
    const him = this.g.c && this.g.c.heroControls, M = him && him.mount, free = him && him.tactics ? him.tactics.horses.filter((r) => r.loose && r.H.o.parent).map((r) => r.H.o.position) : [];
    if (M && M.horse && !M.riding) free.push(M.horse.pos.clone().sub(this.g.root.position));
    for (const pos of free) { const d = flat(pos).distanceTo(flat(hero)); if (d < 90) near.push([d, { pos }, 2]); }
    near.sort((a, b) => a[0] - b[0]);
    this.askAgain(dt);
    for (const q of this.eleph.tick(dt)) if (k < BUBBLES) B[k++].set(q.x, q.y, q.z, 2.6);        // the near elephant is the full model
    for (const [, n, r] of near) { if (k >= BUBBLES) break; B[k++].set(n.pos.x, n.pos.y, n.pos.z, r || 1.5); }
    while (k < BUBBLES) B[k++].set(0, -999, 0, 0);
    // the fallen: the side with less heart loses more (front ranks), at most a third of a side
    if (FIGHTING.has(st)) for (const s of this.sides) {
      const o = this.sides[1 - s.i];
      const rate = 0.7 * (Number(this.spec?.fall ?? 1)) * THREE.MathUtils.clamp(o.morale / Math.max(5, s.morale), 0.3, 3) * (st === 'fall_back' && s === own ? 1.8 : 1) * (st === 'push' && s === foe ? 1.8 : 1);
      s.fallT = (s.fallT || 0) + dt * rate;
      while (s.fallT >= 1) { s.fallT -= 1; this.fall(s); }
    }
    // (with a new stage at once, in the dark or the cut before it; later only behind his back, or they stop at the edge)
    const stage = this.g.runner && this.g.runner.ctx && this.g.runner.ctx.stageId, fresh = stage !== this.freeAt; this.freeT = (this.freeT || 0) - dt;
    if (fresh || jumped || this.freeT <= 0) { this.freeT = 0.5; this.freeAt = stage; this.freeGround(); }
    if (fresh && !jumped && !this.flow) for (const k of ['chariot', 'horse', 'elephant']) if (this.meshes[k]) this.groundRange(this.meshes[k], 0, this.meshes[k].count, true);
    if (this.flow) this.flow.tick(dt); else { this.reground(jumped); this.holdHalted(); }
    this.riders.tick(dt, jumped || fresh); this.pickNear(dt);
    this.updateFx(dt, hero);
    if (FIGHTING.has(st)) for (const sd of this.sides) { sd.wreckT = (sd.wreckT ?? 20 + Math.random() * 20) - dt; if (sd.wreckT <= 0) { sd.wreckT = 25 + Math.random() * 25; this.wreck(sd); } }
    this.updateVolleys(dt, hero);
    this.sound(FIGHTING.has(st) || st === 'rout');
    this.drawBar();
  }
  // on a phone the figures behind the camera are not given to the graphics card (render/in_view.js), nor those that the shader would hide anyway
  onlySeen(m, r, far) {
    const S = this.sides, U = this.U;
    seenOnly(m, r, { key: () => `${S.map((s) => s.off.x.toFixed(0) + ' ' + s.off.y.toFixed(0) + ' ' + s.off.z.toFixed(0)).join(' ')} ${U.uHideAlive.value > 0.5}`,
      shift: (i, out) => {
        const A = m.geometry.attributes.aA.array, B = m.geometry.attributes.aB.array, alive = B[i * 4] < 0.5;
        if (far && B[i * 4 + 1] > 0.5 || alive && (B[i * 4 + 2] > 0.5 || U.uHideAlive.value > 0.5)) return null;
        if (alive) { const o = S[A[i * 4 + 1] > 0.5 ? 1 : 0].off; out.x = o.x; out.y = o.y; out.z = o.z; } return out;
      } });
  }
  // ------------------------------------------------------------ the near men (army_men.js): the real body within ~30 m
  // a model that did not come (a bad line): the elephants stayed boxes, the riders and the men near him small figures, for the rest
  // of the battle.  Whatever is still missing is asked for again, a few times
  askAgain(dt) {
    const A = this.asks, M = this.meshes; if (!A || A.n <= 0 || (A.t -= dt) > 0) return; A.t = ASK.every; A.n--;
    if (M.foot && !M.near) this.wantMen(); if ((M.horse || M.chariot) && !this.riders.m.horse && !this.riders.m.chariot) this.riders.want(); if (M.elephant && !this.eleph.model) this.eleph.want();
  }
  wantMen() {
    const B = nearBudget(); if (!B.n || !this.meshes.foot) return;
    const want = this.def && this.def.id;
    nearMen(this.g).then((men) => {
      if (!men || !this.on || !this.meshes.foot || this.meshes.near || !this.def || this.def.id !== want) return;
      this.men = men; const n = B.n; for (const k of ['foot', 'horse', 'chariot']) if (this.meshes[k]) dressAs(this.meshes[k].geometry, men.look);
      const geo = men.geo.clone();
      geo.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
      geo.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
      const m = new THREE.InstancedMesh(geo, armyMaterial(this.U, men.hip, 0, 0), n);
      m.name = 'army_near_men'; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color()); m.visible = this.meshes.foot.visible;
      this.g.root.add(m); if (RQ.phone) this.onlySeen(m, 3.5, 0); this.meshes.near = m; this.nearR = B.r; this.nearSet = new Set(); this.pickT = 0;
    }).catch(() => {});
  }
  // the men of the ranks within nearR of the hero (standing or fallen; not in his clearing), nearest first: the near mesh
  // draws them, the far one hides them (aB.y).  In a scene the picture is what counts: those in it, nearest to the camera; who was chosen
  // as the picture began stays while it lasts, and whoever there is no room for is not drawn before the camera (army_look.js uFootM)
  pickNear(dt) {
    const nm = this.meshes.near, fm = this.meshes.foot; if (!nm || !fm) return;
    if ((this.pickT -= dt) > 0 && !this.nearDirty) return;
    this.pickT = 0.25; this.nearDirty = false;
    const hero = this.g.heroF0(), arr = fm.instanceMatrix.array, A = fm.geometry.attributes.aA.array, B = fm.geometry.attributes.aB.array;
    const R2 = this.nearR * this.nearR, r0 = Math.max(0, (this.heroR || 9) - 1.5), cand = [];
    // the men in the camera's view first (a man behind the camera is not seen: the near ones are those he looks at)
    const cam = this.g.camera, cf = V(); cam.getWorldDirection(cf); const cx = cam.position.x - this.g.root.position.x, cz = cam.position.z - this.g.root.position.z;
    const cl = Math.hypot(cf.x, cf.z) || 1, fx = cf.x / cl, fz = cf.z / cl;
    const dark = this.U.uHideAlive.value > 0.5;
    const scene = !!this.g.cine, held = scene && !this.cutTo ? this.nearSet : new Set(), pic = scene && new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert())), at = V(), bub = this.U.uBub.value; this.cutTo = false; let kept = 0;
    if (nm.visible) for (let i = 0; i < fm.count; i++) {
      if (arr[i * 16] === 0 && arr[i * 16 + 5] === 0 && arr[i * 16 + 10] === 0) continue;      // a gap in the ranks
      const fallen = B[i * 4] > 0.5; if (dark && !fallen || !fallen && B[i * 4 + 2] > 0.5) continue;
      const off = fallen ? null : this.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off;
      const dx = arr[i * 16 + 12] + (off ? off.x : 0) - hero.x, dz = arr[i * 16 + 14] + (off ? off.z : 0) - hero.z, d2 = dx * dx + dz * dz;
      const ax = dx + hero.x - cx, az = dz + hero.z - cz, al = Math.hypot(ax, az) || 1;
      if (scene) {
        const x = dx + hero.x, z = dz + hero.z, y = arr[i * 16 + 13] + (off ? off.y : 0); if (al > this.nearR || al < 2.65 || ![0.2, 1, 1.8].some((h) => pic.containsPoint(at.set(x, y + h, z).add(this.g.root.position)))) continue;      // (within 2.65 m nobody is drawn: army_look.js)
        if (!fallen && bub.some((b) => b.w > 0 && (x - b.x) ** 2 + (z - b.z) ** 2 < b.w * b.w)) continue;          // (he is not there: a person of the story stands in his place)
        const was = held.has(i); if (was) kept++; cand.push(al * al + (fallen ? 81 : 0) - (was ? 1e6 : 0), i); continue;          // (who stands right there comes before who lies there)
      }
      if (!(d2 < R2 && (fallen || d2 > r0 * r0))) continue;
      cand.push(d2 + ((ax * fx + az * fz) / al < 0.55 ? 4000 : 0), i);          // (out of a ~110 degree view: after all those in it)
    }
    const idx = []; for (let k = 0; k < cand.length; k += 2) idx.push(k);
    idx.sort((a, b) => cand[a] - cand[b]);
    const want = new Set(); const nA = nm.geometry.attributes.aA.array, nB = nm.geometry.attributes.aB.array, nM = nm.instanceMatrix.array, fc = fm.instanceColor.array, nc = nm.instanceColor.array;
    this.nearHere = idx.length; const n = Math.min(idx.length, nm.instanceMatrix.count, Math.max(kept, this.nearCap ?? Infinity));      // (nearCap: army_riders.js, on a phone with horsemen near by)
    for (let k = 0; k < n; k++) {
      const i = cand[idx[k] + 1]; want.add(i);
      nM.set(arr.subarray(i * 16, i * 16 + 16), k * 16); nA.set(A.subarray(i * 4, i * 4 + 4), k * 4);
      nB[k * 4] = B[i * 4]; nB[k * 4 + 1] = 0; nc.set(fc.subarray(i * 3, i * 3 + 3), k * 3);
    }
    let changed = false;
    for (const i of this.nearSet) if (!want.has(i)) { B[i * 4 + 1] = 0; changed = true; }
    for (const i of want) if (!this.nearSet.has(i)) { B[i * 4 + 1] = 1; changed = true; }
    this.nearSet = want; nm.count = n;
    nm.instanceMatrix.needsUpdate = true; nm.geometry.attributes.aA.needsUpdate = true; nm.geometry.attributes.aB.needsUpdate = true; nm.instanceColor.needsUpdate = true;
    if (changed) { fm.geometry.attributes.aB.clearUpdateRanges(); fm.geometry.attributes.aB.needsUpdate = true; }      // (all of it: a fall's range alone would leave the rest)
  }
  // where a torch-bearer's flame is (his staff from the hand up), or null when he is not drawn (fallen, in the clearing)
  torchAt(t) {
    const fm = this.meshes.foot; if (!fm) return null; const e = fm.instanceMatrix.array, o = t.i * 16, off = this.sides[t.side].off;
    if (e[o] === 0 && e[o + 5] === 0 || fm.geometry.attributes.aB.array[t.i * 4 + 2] > 0.5) return null;
    const near = this.men && this.nearSet && this.nearSet.has(t.i);
    const h = near ? this.men.hand : HAND_FAR;
    const at = (x, y, z) => V(e[o] * x + e[o + 4] * y + e[o + 8] * z + e[o + 12] + off.x, e[o + 1] * x + e[o + 5] * y + e[o + 9] * z + e[o + 13] + off.y, e[o + 2] * x + e[o + 6] * y + e[o + 10] * z + e[o + 14] + off.z);
    const hand = at(h.x, h.y - 0.25, h.z + 0.05), top = at(h.x, h.y + 0.75, h.z + 0.05);
    const hero = this.g.heroF0(); if ((hand.x - hero.x) ** 2 + (hand.z - hero.z) ** 2 < (this.heroR || 9) ** 2) return null;
    top.hand = hand; return top;
  }

  // dust over the press and birds wheeling high above the field (the field of the dead: vultures): one draw of soft points
  makeFx() {
    const N = this.fxN = { dust: RQ.phone ? 28 : 56, birds: RQ.phone ? 12 : 22, torches: RQ.phone ? 18 : 36, ring: 28 }; const n = N.dust + N.birds + N.torches + N.ring;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n * 2), 2));          // (how wide; dust only: its middle's height over the ground, else 0)
    geo.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'attribute vec2 aSize; attribute vec4 aCol; varying vec4 vCol; varying float vLow; void main(){ vCol = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); float w = aSize.x; vLow = aSize.y > 0.0 ? aSize.y / max(w, 0.1) : 9.0; if (aSize.y > 0.0) vCol.a *= smoothstep(3.0, 3.0 + w, -mv.z); gl_PointSize = max(w * 320.0 / max(1.0, -mv.z), step(0.01, w) * 2.5); gl_Position = projectionMatrix * mv; }',
      // (a puff is flat: the ground cut it in a straight line, and one near the lens was a wall. It thins out down to the ground and before the lens)
      fragmentShader: 'varying vec4 vCol; varying float vLow; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; float a = vCol.a * (vCol.a < 0.95 ? smoothstep(0.5, 0.0, d) * (1.0 - smoothstep(vLow * 0.1, vLow * 0.8, c.y)) : 1.0); gl_FragColor = vec4(vCol.rgb, a); }',
    });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.name = 'army_dust_birds'; pts.visible = false; this.g.root.add(pts);
    this.fx = { pts, dust: [], birds: [] };
    for (let i = 0; i < N.dust; i++) this.fx.dust.push({ p: V(), life: -Math.random() * 6, T: 5 + Math.random() * 4 });
    // torches carried in the ranks at night (a man in every few of the front ranks; they go where his block goes)
    this.fx.torches = [];          // (chosen once the ranks are laid out: updateFx)
    for (let i = 0; i < N.birds; i++) this.fx.birds.push({ a: Math.random() * 6.28, r: 25 + Math.random() * 45, h: 28 + Math.random() * 20, w: (0.12 + Math.random() * 0.1) * (Math.random() < 0.5 ? 1 : -1) });
  }
  updateFx(dt, hero) {
    const fx = this.fx; if (!fx) return;
    const st = this.state, F = this.F, fight = FIGHTING.has(st) || st === 'rout' || st === 'advance', h = this.g.hour ?? 12, dark = h >= 19.2 || h < 4.8;      // (torches only in the dark: at dawn they were glowing balls before the men)
    const birds = !dark && (fight || st === 'fallen' || st === 'withdraw'), torches = dark && !['none', 'night', 'fallen'].includes(st);
    const ring = !!(this.ring && this.ring.visible);
    fx.pts.visible = fight || birds || torches || ring; if (!fx.pts.visible) return;
    const pos = fx.pts.geometry.attributes.position.array, size = fx.pts.geometry.attributes.aSize.array, col = fx.pts.geometry.attributes.aCol.array;
    const line = F.front.clone().addScaledVector(F.fwd, this.lineS ?? F.D / 2).addScaledVector(F.lat, this.latS || 0);
    let i = 0; const lit = dark ? 0.16 : 1;          // (dust has no light of its own: at night it stood there as bright as by day)
    for (const d of fx.dust) {
      d.life += dt;
      if (d.life > d.T || d.life < 0 && !fight) { d.life = fight ? 0 : -1; d.p.copy(line).addScaledVector(F.lat, (Math.random() - 0.5) * 220).addScaledVector(F.fwd, (Math.random() - 0.5) * 16); const y = this.g.ground(d.p) ?? d.p.y; d.wet = !this.anywhere && y < DRY; d.p.y = y + 0.5; }      // (no dust over water: a glow hung there at night)
      const u = Math.max(0, d.life) / d.T, on = fight && d.life >= 0 && !d.wet;
      pos[i * 3] = d.p.x; pos[i * 3 + 1] = d.p.y + u * 5; pos[i * 3 + 2] = d.p.z;
      size[i * 2] = on ? 6 + u * 10 : 0; size[i * 2 + 1] = 0.5 + u * 5; col.set([0.62 * lit, 0.52 * lit, 0.38 * lit, on ? 0.32 * Math.sin(u * Math.PI) : 0], i * 4); i++;
    }
    const c0 = this.state === 'fallen' ? hero : line;
    for (const b of fx.birds) {
      b.a += b.w * dt; const y = (this.g.ground(c0) ?? c0.y) + b.h + Math.sin(b.a * 3) * 1.5;
      pos[i * 3] = c0.x + Math.cos(b.a) * b.r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = c0.z + Math.sin(b.a) * b.r;
      size[i * 2] = birds ? 0.5 : 0; col.set([0.08, 0.07, 0.06, birds ? 1 : 0], i * 4); i++;
    }
    const fm = this.meshes.foot, arr = fm ? fm.instanceMatrix.array : null, Bf = fm ? fm.geometry.attributes.aB.array : null;
    if (torches && fm && !fx.torches.length && this.ranges) for (const sd of this.sides) { const [i0, cnt] = this.ranges.foot[sd.i]; const A = fm.geometry.attributes.aA.array; for (let i = i0, k = 0; i < i0 + cnt && k < this.fxN.torches / 2; i += 7) if (A[i * 4 + 2] < 0.6) { fx.torches.push({ i, side: sd.i, ph: Math.random() * 6 }); k++; } }
    for (let j = 0; j < this.fxN.torches; j++) {
      const t = fx.torches[j]; const on = torches && t && arr && Bf[t.i * 4] < 0.5 && !!this.torchAt(t);
      // the flame on a staff in his right hand (the staff is a line of the arrows' draw: updateVolleys)
      if (on) { const f = this.torchAt(t); pos[i * 3] = f.x; pos[i * 3 + 1] = f.y; pos[i * 3 + 2] = f.z; }
      size[i * 2] = on ? 0.32 + 0.07 * Math.sin(this.t * 13 + (t ? t.ph : 0)) : 0; col.set([1.0, 0.62, 0.22, on ? 0.9 : 0], i * 4); i++;
    }
    for (let j = 0; j < this.fxN.ring; j++) {
      const a = (j / this.fxN.ring) * Math.PI * 2, c = this.ring ? this.ring.position : hero;
      pos[i * 3] = c.x + Math.cos(a) * 3.3; pos[i * 3 + 1] = c.y + 0.12; pos[i * 3 + 2] = c.z + Math.sin(a) * 3.3;
      size[i * 2] = ring ? 0.42 : 0; col.set([0.86, 0.2, 0.1, ring ? 1 : 0], i * 4); i++;
    }
    for (const k of ['position', 'aSize', 'aCol']) fx.pts.geometry.attributes[k].needsUpdate = true;
  }
  // a chariot of the side broken in the press: laid on its side where it is (one now and then while the armies fight)
  wreck(sd) {
    const m = this.meshes.chariot; if (!m || !this.ranges.chariot[sd.i]) return;
    const [i0, n] = this.ranges.chariot[sd.i]; if (!n) return;
    const Bt = m.geometry.attributes.aB, m4 = new THREE.Matrix4(), p = V(), q = new THREE.Quaternion(), sc = V();
    for (let t = 0; t < 6; t++) {
      const i = i0 + Math.floor(Math.random() * n); if (Bt.getX(i) > 0.5) continue;
      m.getMatrixAt(i, m4); m4.decompose(p, q, sc); p.add(sd.off); p.y = this.g.ground(p) ?? p.y; if (this.wet(p.y) || this.taken(m, p.x, p.z)) continue; p.y += 0.78;      // (on its side: the near wheel on the ground, not in it)
      if (p.distanceTo(this.g.heroF0()) < 12) continue;
      q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 1.2)); m4.compose(p, q, sc); m.setMatrixAt(i, m4);
      Bt.setX(i, 1); m.instanceMatrix.addUpdateRange(i * 16, 16); m.instanceMatrix.needsUpdate = true; Bt.needsUpdate = true; return;
    }
  }
  // feet on the ground where the blocks have walked to (the land rolls: a block moved as one would float or sink):
  // a slice of the figures a frame gets the ground's height under where it stands now (one upload range a frame)
  // (all: every one of them now, after a block was set down elsewhere)
  reground(all = false) {
    if (all) { for (const m of Object.values(this.meshes)) if (m && m !== this.meshes.near) this.groundRange(m, 0, m.count, true); this.nearDirty = true; return; }
    const kinds = ['foot', 'chariot', 'horse', 'elephant', 'banner'].filter((k) => this.meshes[k]); if (!kinds.length) return;
    const per = RQ.phone ? 70 : 180;
    this.rg = this.rg || { k: 0, i: 0 };
    const m = this.meshes[kinds[this.rg.k % kinds.length]];
    const n = m.count, i0 = this.rg.i, i1 = Math.min(n, i0 + per);
    this.groundRange(m, i0, i1);
    if (i1 >= n) { this.rg.i = 0; this.rg.k++; } else this.rg.i = i1;
  }
  // is a place of the field before the hero's eyes: near him, in the camera's view, outside his clearing
  sees(x, z) {
    const h = this.g.heroF0(), d2 = (x - h.x) ** 2 + (z - h.z) ** 2, r = (this.heroR || 6) - 1; if (d2 > 90 * 90 || d2 < r * r) return false;
    const c = this.g.camera, f = c.getWorldDirection(_p), l = Math.hypot(f.x, f.z) || 1, ax = x + this.g.root.position.x - c.position.x, az = z + this.g.root.position.z - c.position.z;
    return (ax * f.x + az * f.z) / l > 0.4 * Math.hypot(ax, az);
  }
  groundRange(m, i0, i1, all = false) {
    const arr = m.instanceMatrix.array, A = m.geometry.attributes.aA.array, Bt = m.geometry.attributes.aB, B = Bt.array, p = V(); let turned = false;
    const mark = (i, w) => { if (B[i * 4 + 2] === w) return; B[i * 4 + 2] = w; turned = true; if (m === this.meshes.foot) this.nearDirty = true; };
    for (let i = i0; i < i1; i++) {
      const o = i * 16, off = this.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off, H = m.userData.halted && m.userData.halted.get(i);
      if (B[i * 4] > 0.5) { if (all && m === this.meshes.chariot && this.taken(m, arr[o + 12], arr[o + 14])) arr.fill(0, o, o + 11); continue; }      // the fallen keep the ground they fell on (a broken cart is not left in the ring of a new goal)
      p.set((H ? H.x : arr[o + 12]) + off.x, 0, (H ? H.z : arr[o + 14]) + off.z);
      const h = this.g.ground(p); if (h === null) continue; const w = this.wet(h) || this.taken(m, p.x, p.z);
      if (H) {
        if (!all && this.sees(H.wx, H.wz) && (w || (p.x - H.wx) ** 2 + (p.z - H.wz) ** 2 > 1)) continue;      // he stays on the bank
        m.userData.halted.delete(i); arr[o + 12] = H.x; arr[o + 14] = H.z; arr[o + 13] = h; mark(i, w); if (m === this.meshes.foot) this.nearDirty = true; continue;
      }
      arr[o + 13] = h;
      if (w === B[i * 4 + 2]) continue;
      if (all || !this.sees(p.x, p.z)) mark(i, w);
      else if (w) {                                                    // (he halts here, or on the last dry step of the way he came)
        const s = this.sides[A[i * 4 + 1] > 0.5 ? 1 : 0]; let k = 0, y = h; const x = p.x, z = p.z, no = () => y < WATER_Y + 0.35 || this.taken(m, p.x, p.z);
        while (no() && k < 2.4 && s.way) { k += 0.3; p.set(x - s.way.x * k, 0, z - s.way.z * k); y = this.g.ground(p) ?? y; }
        if (no()) { mark(i, w); continue; }
        (m.userData.halted || (m.userData.halted = new Map())).set(i, { x: arr[o + 12], z: arr[o + 14], wx: p.x, wz: p.z }); arr[o + 13] = y;
      }
    }
    m.instanceMatrix.addUpdateRange(i0 * 16, (i1 - i0) * 16); m.instanceMatrix.needsUpdate = true;
    if (turned) Bt.needsUpdate = true;
  }
  // those who halted on the bank stay where they are while their block goes on
  holdHalted() {
    for (const m of Object.values(this.meshes)) {
      const H = m && m.userData.halted; if (!H || !H.size) continue;
      const arr = m.instanceMatrix.array, A = m.geometry.attributes.aA.array, B = m.geometry.attributes.aB.array; let i0 = 1e9, i1 = -1;
      for (const [i, q] of H) {
        if (B[i * 4] > 0.5) { H.delete(i); continue; }                 // (he fell there)
        const off = this.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off, x = q.wx - off.x, z = q.wz - off.z; if (arr[i * 16 + 12] === Math.fround(x) && arr[i * 16 + 14] === Math.fround(z)) continue;
        arr[i * 16 + 12] = x; arr[i * 16 + 14] = z; i0 = Math.min(i0, i); i1 = Math.max(i1, i);
        if (m === this.meshes.foot && this.nearSet && this.nearSet.has(i)) this.nearDirty = true;
      }
      if (i1 >= 0) { m.instanceMatrix.addUpdateRange(i0 * 16, (i1 - i0 + 1) * 16); m.instanceMatrix.needsUpdate = true; }
    }
  }
  // one of the front ranks of side s falls where he stands now (his matrix laid down, no longer moved by the side)
  fall(s) {
    const m = this.meshes.foot; if (!m || s.fallen > s.foot * 0.34) return;
    const [i0, n] = this.ranges.foot[s.i]; const A = m.geometry.attributes.aA, Bt = m.geometry.attributes.aB;
    for (let tries = 0; tries < 8; tries++) {
      const i = i0 + Math.floor(Math.random() * n);
      if (Bt.getX(i) > 0.5 || A.getZ(i) > 0.35) continue;
      const m4 = new THREE.Matrix4(); m.getMatrixAt(i, m4);
      const p = V().setFromMatrixPosition(m4).add(s.off); p.y = this.g.ground(p) ?? p.y; if (this.wet(p.y)) continue;
      // not in the hero's clearing (he would see a man drop out of nothing)
      if (flat(p).distanceTo(flat(this.g.heroF0())) < 8) continue;
      m4.compose(p.add(V(0, LIE, 0)), lying(m4, Math.random()), V(1, 1, 1)); m.setMatrixAt(i, m4);
      Bt.setX(i, 1); if (this.nearSet && this.nearSet.has(i)) this.nearDirty = true;
      m.instanceMatrix.addUpdateRange(i * 16, 16); m.instanceMatrix.needsUpdate = true;
      Bt.needsUpdate = true;                                             // (all of it, a few kB: a range alone would leave another change of this frame)
      s.fallen++; return;
    }
  }
  // the field after the war: about half of each army lies where its array stood (once a mission)
  seedFallen() {
    const m = this.meshes.foot; if (!m) return; this.seeded = true;
    const Bt = m.geometry.attributes.aB, m4 = new THREE.Matrix4(), p = V(), one = V(1, 1, 1);
    const r = rng(99);
    for (const s of this.sides) {
      const [i0, n] = this.ranges.foot[s.i];
      for (let i = i0; i < i0 + n; i++) {
        if (Bt.getX(i) > 0.5 || r() > 0.4) continue;
        m.getMatrixAt(i, m4); p.setFromMatrixPosition(m4); p.x += (r() - 0.5) * 0.5; p.z += (r() - 0.5) * 0.5; p.y = this.g.ground(p) ?? p.y; if (this.wet(p.y)) continue; p.y += LIE;
        m4.compose(p, lying(m4, r()), one); m.setMatrixAt(i, m4);
        Bt.setX(i, 1); s.fallen++;
      }
    }
    m.instanceMatrix.needsUpdate = true; Bt.needsUpdate = true;
  }
  // a foe of the mission brought down: his side's heart sinks, ours rises (the line moves forward)
  downed(e) {
    if (!this.on || !FIGHTING.has(this.state)) return;
    const x = this.g.npcs.get(e.entityId) || this.g.props.get(e.entityId);
    if (!x || !this.g.sys.isFoe || !(x.hostileFor || x.task === 'fight_player' || x.group)) return;
    this.sides[1].morale = Math.max(0, this.sides[1].morale - 2.5); this.sides[0].morale = Math.min(100, this.sides[0].morale + 1.2);
  }

  // ------------------------------------------------------------ arrows: volleys over the field, and at the hero
  updateVolleys(dt, hero) {
    const st = this.state; const F = this.F;
    // over the field: a flight now and then from the back ranks of one side to the front of the other
    if ((FIGHTING.has(st) || st === 'advance') && this.spec?.volleys !== false) {
      this.flyT = (this.flyT || 0) - dt;
      if (this.flyT <= 0) {
        this.flyT = 2.5 + Math.random() * 2.5;
        const from = Math.random() < 0.5 ? 0 : 1, s = this.sides[from], o = this.sides[1 - from];
        const sA = from === 0 ? -30 : F.D + 30, sB = from === 0 ? F.D : 0;
        for (let i = 0; i < 14 && this.arrows.length < 90; i++) {
          const lat = (Math.random() - 0.5) * 160;
          const a = F.front.clone().addScaledVector(F.fwd, sA).addScaledVector(F.lat, lat).add(s.off); a.y += 2;
          const b = F.front.clone().addScaledVector(F.fwd, sB + (Math.random() - 0.5) * 20).addScaledVector(F.lat, lat + (Math.random() - 0.5) * 30).add(o.off);
          b.y = this.g.ground(b) ?? b.y;
          if (flat(b).distanceTo(flat(hero)) < 10) continue;      // the field's arrows never fall on him without a warning
          this.arrows.push({ a, b, t: -Math.random() * 0.4, T: 2.2 + Math.random() * 0.4, h: 22 + Math.random() * 10 });
        }
      }
    }
    // at the hero: the ring shows where, then the arrows fall there; standing in it hurts
    const v = this.volley;
    if (v && (this.g.sys.inDark || this.g.sys.watching)) { v.phase = 'wait'; v.t = Math.max(v.t, 2.5); this.ring.visible = false; }          // (the road is being cut: first he sees where he is; a scene is played: no ring, no "Arrows hit you" over Sanjaya's words)
    else if (v && this.g.runner.state === 'stage') {
      v.t -= dt;
      if (v.phase === 'wait' && v.t <= 0 && !this.hinted && this.g.hud.hintBox && this.g.hud.hintBox.classList.contains('on')) v.t = 0.3;          // (the first volley and its word wait until the mission's own hint has been read: it stood for two seconds)
      if (v.phase === 'wait' && v.t <= 0) {
        const leads = !!this.leads, lead = this.lastHero ? flat(hero).sub(flat(this.lastHero)).multiplyScalar(1 / Math.max(dt, 1e-3)).clampLength(0, leads ? 12 : 6) : V();          // (leads: at a car they aim where it comes to if it goes straight on; who turns is missed)
        v.at.copy(hero).addScaledVector(lead, leads ? 1.6 : 0.8).add(V((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)); this.g.onGround(v.at);
        v.phase = 'warn'; v.t = 1.7;
        this.ring.position.copy(v.at).add(V(0, 0.06, 0)); this.ring.visible = true;
        if (!this.hinted) { this.hinted = true; this.g.hud.showHint(AW(this.g.hud.lang, 'arrows'), 4, 'hint.army_arrows'); }
        const src = v.at.clone().addScaledVector(this.F.fwd, 90); src.y += 6;
        for (let i = 0; i < 18; i++) { const b = v.at.clone().add(V((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)); this.arrows.push({ a: src.clone().add(V((Math.random() - 0.5) * 20, 0, 0)), b, t: 1.7 - 1.7, T: 1.7, h: 16 }); }
        try { audio.play('arrow_whoosh', { pos: this.g.sceneOf(v.at), gain: 0.8, ref: 6 }); } catch { /* no sound */ }
      } else if (v.phase === 'warn' && v.t <= 0) {
        this.ring.visible = false; v.phase = 'wait'; v.t = this.leads ? 4 + Math.random() * 2 : 5.5 + Math.random() * 2;
        if (flat(hero).distanceTo(flat(v.at)) < 3.6) { this.hits++; this.g.sys.hurtHero(this.leads ? 5.5 : 12);          // (leads: every one of them finds a car that goes straight on; who never turns still lives for the 65 seconds)
          this.g.hud.toast(AW(this.g.hud.lang, 'hit'), 1.4); }
        try { audio.play('hit_ground', { pos: this.g.sceneOf(v.at), gain: 0.9, ref: 6 }); } catch { /* no sound */ }
      }
    } else if (this.ring) this.ring.visible = false;
    this.lastHero = hero.clone();
    // fly the arrows (each a short line along its path)
    const L = this.arrowLines; if (!L) return;
    const arr = L.geometry.attributes.position.array; let n = 0;
    this.arrows = this.arrows.filter((r) => { r.t += dt; return r.t < r.T; });
    for (const r of this.arrows) {
      if (r.t < 0 || n >= 110) continue;
      const u = r.t / r.T, u2 = Math.min(1, u + 0.03);
      const p = (w) => V(r.a.x + (r.b.x - r.a.x) * w, r.a.y + (r.b.y - r.a.y) * w + r.h * 4 * w * (1 - w), r.a.z + (r.b.z - r.a.z) * w);
      const p1 = p(u), p2 = p(u2); const dir = p2.sub(p1).normalize().multiplyScalar(1.1);
      arr.set([p1.x, p1.y, p1.z, p1.x + dir.x, p1.y + dir.y, p1.z + dir.z], n * 6); n++;
    }
    // the torches' staffs (the same draw)
    if (this.fx && this.fx.torches.length && this.fx.pts.visible) for (const t of this.fx.torches) {
      if (n >= 140) break; const B = this.meshes.foot && this.meshes.foot.geometry.attributes.aB.array; if (!B || B[t.i * 4] > 0.5) continue;
      const f = this.torchAt(t); if (!f || this.U.uHideAlive.value > 0.5) continue;
      const h = this.g.hour ?? 12; if (!(h >= 19.2 || h < 4.8)) break;
      arr.set([f.hand.x, f.hand.y, f.hand.z, f.x, f.y - 0.1, f.z], n * 6); n++;
    }
    L.geometry.setDrawRange(0, n * 2); L.geometry.attributes.position.needsUpdate = n > 0; L.visible = n > 0;
  }

  // ------------------------------------------------------------ the roar of the battle (a crowd bed while the armies fight)
  sound(on) {
    if (on === !!this.roar) return;
    try {
      if (on) this.roar = audio.play('bed_crowd', { loop: true, gain: 0.32, bus: 'amb' });
      else { if (this.roar) audio.stop(this.roar, 1.2); this.roar = null; }
    } catch { this.roar = null; }
  }
  // the tug of the battle: a thin bar at the top, our colour against theirs (only while the armies fight)
  bar() {
    if (this.barEl || typeof document === 'undefined') return;
    const el = this.barEl = document.createElement('div'); el.id = 'g-army';
    el.innerHTML = '<b></b><i></i>';
    const css = document.createElement('style');
    css.textContent = '#g-army{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 6px);width:150px;height:5px;margin-left:-75px;border-radius:3px;overflow:hidden;opacity:0;transition:opacity .4s;pointer-events:none;z-index:5;background:#5a1a14;box-shadow:0 0 0 1px rgba(0,0,0,.45)}#g-army.on{opacity:.9}#g-army b{position:absolute;left:0;top:0;bottom:0;background:#d98a26;transition:width .5s}#g-army i{position:absolute;top:-2px;bottom:-2px;width:2px;background:#fff;left:50%}';
    document.head.appendChild(css);
    (document.getElementById('game-ui') || document.body).appendChild(el);
  }
  drawBar() {
    const el = this.barEl; if (!el) return;
    const on = FIGHTING.has(this.state);
    el.classList.toggle('on', on);
    if (!on) return;
    const [a, b] = this.sides; const own = this.sides[0].cfg.side, foe = this.sides[1].cfg.side;
    const w = Math.round((100 * a.morale) / Math.max(1, a.morale + b.morale));
    if (w !== this.barW) { this.barW = w; el.firstChild.style.width = w + '%'; el.firstChild.style.background = '#' + new THREE.Color(COLOUR[own] ?? 0xd98a26).getHexString(); el.style.background = '#' + new THREE.Color(COLOUR[foe] ?? 0x8e1d16).getHexString(); }
  }

  // every living, drawn figure of the army (kind, its place in the scene's frame, the scene position)
  figures(kinds = ['foot', 'near', 'chariot', 'horse', 'elephant', 'banner']) {      // (a horseman or a chariot is told of by the far mesh, whichever draws him)
    const out = []; const U = this.U; if (!this.on || U.uHideAlive.value > 0.5) return out;
    const bub = U.uBub.value; const m4 = new THREE.Matrix4(), p = V();
    for (const k of kinds) {
      const m = this.meshes[k]; if (!m || !m.visible) continue;
      const A = m.geometry.attributes.aA.array, B = m.geometry.attributes.aB.array;
      for (let i = 0; i < m.count; i++) {
        if (B[i * 4] > 0.5 || B[i * 4 + 2] > 0.5) continue;             // fallen (lying: no pole, no man standing), or left out: his place is in the water
        if (k === 'foot' && B[i * 4 + 1] > 0.5) continue;               // drawn by the near figures
        m.getMatrixAt(i, m4); if (m4.elements[0] === 0 && m4.elements[5] === 0) continue;      // a gap in the ranks
        p.setFromMatrixPosition(m4).add(this.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off);
        let hid = false; for (const b of bub) if (b.w > 0 && (p.x - b.x) ** 2 + (p.z - b.z) ** 2 < b.w * b.w) { hid = true; break; }
        if (k === 'elephant' && this.meshes.elephant.material.userData.near && (p.x - bub[0].x) ** 2 + (p.z - bub[0].z) ** 2 < 900) hid = true;
        if (!hid) out.push({ k, p: p.clone() });
      }
    }
    return out;
  }
  seen() {
    const g = this.g, cam = g.camera; cam.updateMatrixWorld(); const hero = g.heroF0();
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const camF0 = cam.position.clone().sub(g.root.position);
    const inPic = {}; let nearest = null; const close = []; const between = [];
    const seg = new THREE.Line3(V(camF0.x, 0, camF0.z), V(hero.x, 0, hero.z)), cp = V();
    for (const f of this.figures()) {
      const d = flat(f.p).distanceTo(flat(hero));
      const head = g.sceneOf(f.p).add(V(0, f.k === 'banner' ? 3 : 1.2, 0));
      if (d < 400 && fr.containsPoint(head)) { inPic[f.k] = (inPic[f.k] || 0) + 1; if (f.k === 'foot' || f.k === 'near') nearest = Math.min(nearest ?? 1e9, d); }
      if (d < 3) close.push({ k: f.k, d: +d.toFixed(1) });
      if (g.cine && f.k === 'foot' && flat(f.p).distanceTo(flat(camF0)) < 9) continue;          // (not drawn in a scene: army_look.js uFootM)
      seg.closestPointToPoint(V(f.p.x, 0, f.p.z), true, cp);
      if (cp.distanceTo(V(f.p.x, 0, f.p.z)) < (f.k === 'banner' ? 0.6 : 0.5) && d > 0.6 && flat(f.p).distanceTo(flat(camF0)) > 0.3) between.push({ k: f.k, d: +d.toFixed(1), eye: +flat(f.p).distanceTo(flat(camF0)).toFixed(1), seen: fr.intersectsSphere(new THREE.Sphere(g.sceneOf(f.p).add(V(0, 0.9, 0)), 0.9)) });
    }
    return { inPic, men: (inPic.foot || 0) + (inPic.near || 0), nearest: nearest == null ? null : +nearest.toFixed(1), close: close.slice(0, 5), between: between.slice(0, 5),
      offs: this.sides.map((s) => [Math.round(s.off.x), Math.round(s.off.z)]), goals: this.sides.map((s) => [Math.round(s.goal.x), Math.round(s.goal.z)]), latS: Math.round(this.latS || 0), fwd: this.F ? [+this.F.fwd.x.toFixed(2), +this.F.fwd.z.toFixed(2)] : null, front: this.F ? [Math.round(this.F.front.x - hero.x), Math.round(this.F.front.z - hero.z)] : null };
  }

  testApi() {
    const g = this.g;
    const count = (k) => (this.meshes[k] ? this.meshes[k].count : 0);
    return {
      on: this.on, state: this.state, spec: this.spec, t: this.t, twists: this.twists.testApi(), hits: this.hits, arrows: this.arrows.length, volley: this.volley ? this.volley.phase : null, ring: !!(this.ring && this.ring.visible),
      meshes: Object.entries(this.meshes).filter(([, m]) => m).map(([k, m]) => ({ kind: k, count: k === 'near' ? m.instanceMatrix.count : m.count, visible: m.visible, tris: Math.round(((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3) * (k === 'near' ? m.instanceMatrix.count : m.count)) })),
      menNote: { ...menNote }, riders: this.riders.api(), riderNote: { ...riderNote },
      men: this.men ? { body: this.men.body, tris: Math.round(this.men.tris), standIn: this.men.standIn, now: this.meshes.near ? this.meshes.near.count : 0, r: this.nearR } : null,
      instances: count('foot') + count('chariot') + count('horse') + count('elephant') + count('banner'),
      sides: this.sides.map((s) => ({ side: s.cfg.side, form: s.form, foot: s.foot, fallen: s.fallen, morale: Math.round(s.morale), mode: s.mode, turn: s.turn, off: [Math.round(s.off.x), Math.round(s.off.z)] })),
      line: this.lineS == null ? null : Math.round(this.lineS), gap: this.F ? Math.round(this.F.D) : null,
      bar: this.barEl ? this.barEl.classList.contains('on') : false,
      start: (id) => g.runner.start(id || g.def.id),
      jump: (stage) => { if (g.runner.dialogue.current) g.bus.emit('SkipConversation', {}); if (g.failInfo) { g.hud.failScreen(null); g.failInfo = null; } g.runner.enterStage(stage); return g.runner.ctx && g.runner.ctx.stageId; },
      // tests: the hero cannot fall (the fight test is about the armies, not his blood)
      // tests: what lies under the hero (scene meshes hit by a ray from 6 m above him, top first)
      under: () => { const p = g.state.pos; const t0 = g.world.heightAt(p, false); const dbg = { groundF0: g.ground(g.heroF0()), t0, solid: t0 == null ? null : g.world.heightAt(p, true, t0 + 1.8), floors: g.floors ? g.floors.size : null, direct: 0 }; const rc = new THREE.Raycaster(V(p.x, p.y + 6, p.z), V(0, -1, 0), 0, 12); return rc.intersectObjects(g.scene.children.filter((o) => o !== g.root), true).slice(0, 10).map((h) => { let n = h.object, path = []; while (n && path.length < 4) { if (n.name) path.push(n.name); n = n.parent; } return [+h.point.y.toFixed(2), path.join('<') || h.object.type]; }).slice(0, 3).concat([dbg]); },
      // tests: the foes the hero may strike now, nearest first (metres, the camera-relative bearing in degrees, label)
      foes: () => { const h = g.heroF0(); return g.sys.foes().filter((x) => !x.gone && x.pos).map((x) => { const dx = x.pos.x - h.x, dz = x.pos.z - h.z; return { id: x.id, local: x.localId || x.npcId, d: +Math.hypot(dx, dz).toFixed(1), yaw: Math.atan2(dx, dz) }; }).sort((a, b) => a.d - b.d).slice(0, 8); },
      hp: () => Math.round(g.sys.heroHp),
      // the draws the armies add: every visible mesh, line and point set of the army (one draw each: no shadow, no groups)
      draws: () => { let n = 0; g.root.traverse((o) => { if (!/^army_/.test(o.name)) return; let v = true; for (let p = o; p && p !== g.root; p = p.parent) if (!p.visible) v = false; if (v && (o.isMesh || o.isPoints || o.isLine)) n += Array.isArray(o.material) ? o.material.length : 1; if (v && o.name === 'army_elephant_near') o.traverse((c) => { if (c !== o && c.isMesh && c.visible) n++; }); }); return n; },
      steady: (on = true) => { g.sys.hpFloor = on ? 1 : 0; g.sys.heroHp = 100; },
      morale: (own, foe) => { if (own != null) this.sides[0].morale = own; if (foe != null) this.sides[1].morale = foe; },
      // what the player SEES of the ranks: living figures of each kind inside the camera's picture (within 400 m), the
      // nearest of them, and anything of the army (pole, figure) within 3 m of the hero or between the camera and him
      seen: () => this.seen(),
      // tests: the camera looks along the field toward the foe (where the fight is, wherever he stands across it)
      faceFoe: () => { if (!this.F) return false; const y = Math.atan2(this.F.fwd.x, this.F.fwd.z); g.state.yaw = g.state.camYaw = y; return true; },
      hero: (() => { if (!this.F) return null; const h = this.g.heroF0(); return Math.round(flat(h).sub(flat(this.F.front)).dot(this.F.fwd)); })(),
    };
  }
}
