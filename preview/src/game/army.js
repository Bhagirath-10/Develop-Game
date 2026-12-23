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
import { audio } from '../audio/audio.js';
import { armyUniforms, armyMaterial, soldierGeometry, chariotGeometry, horsemanGeometry, elephantGeometry, bannerGeometry, BUBBLES, MODE } from './army_look.js';
import { AW } from './army_words.js';
import { Twists } from './mission_twists.js';     // carried comrades, champions (the wave-8 twists)
import { ArmyElephants } from './army_elephants.js';   // the real war elephant (ranks instanced, the near one full)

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
const STATES = new Set(['none', 'camp', 'form', 'advance', 'clash', 'push', 'hold', 'fall_back', 'rout', 'withdraw', 'night', 'fallen']);
const FIGHTING = new Set(['clash', 'push', 'hold', 'fall_back']);
// how many figures a tier draws at most (both sides together): the phone and its lighter steps far fewer
function budget() {
  if (RQ.lite) return { foot: 240, chariot: 16, horse: 24, elephant: 6, banner: 14 };
  if (RQ.phone) return { foot: RQ.low ? 320 : 420, chariot: 24, horse: 36, elephant: 8, banner: 20 };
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
    this.twists = new Twists(g); this.eleph = new ArmyElephants(this);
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
    const mk = (kind, geo, hip, near = 0) => {
      const total = this.counts[kind][0] + this.counts[kind][1]; if (!total) return null;
      const g = geo(); const mat = armyMaterial(this.U, hip, near);
      const m = new THREE.InstancedMesh(g, mat, total);
      m.name = 'army_' + kind; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.geometry.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4));
      m.geometry.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4));
      m.setColorAt(0, new THREE.Color());
      this.g.root.add(m);
      return m;
    };
    this.meshes = { foot: mk('foot', soldierGeometry, 0.8), chariot: mk('chariot', chariotGeometry, 0.95), horse: mk('horse', horsemanGeometry, 0.95), elephant: mk('elephant', elephantGeometry, 1.4, 30), banner: mk('banner', bannerGeometry, 0) };
    // arrows in the air: short lines (one draw call, only while a volley flies)
    const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(new Float32Array(96 * 6), 3));
    this.arrowLines = new THREE.LineSegments(ag, new THREE.LineBasicMaterial({ color: 0x2a2016 })); this.arrowLines.frustumCulled = false; this.arrowLines.visible = false; this.arrowLines.name = 'army_arrows';
    this.g.root.add(this.arrowLines);
    // the ring where a volley will fall (only while it is coming)
    this.ring = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.5, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xd23a1c, transparent: true, opacity: 0.7, depthWrite: false }));
    this.ring.visible = false; this.ring.name = 'army_volley_ring'; this.g.root.add(this.ring);
    this.makeFx();
    this.layout();
    this.bar();
    if (this.meshes.elephant) { if (this.eleph.model) this.eleph.apply(); else this.eleph.want(); }
  }
  clear() {
    if (this.eleph) this.eleph.clear();
    for (const m of Object.values(this.meshes)) if (m) { this.g.root.remove(m); m.geometry.dispose(); m.material.dispose(); }
    if (this.arrowLines) { this.g.root.remove(this.arrowLines); this.arrowLines.geometry.dispose(); this.arrowLines = null; }
    if (this.ring) { this.g.root.remove(this.ring); this.ring = null; }
    if (this.fx) { this.g.root.remove(this.fx.pts); this.fx.pts.geometry.dispose(); this.fx = null; }
    this.meshes = {}; this.sides = []; this.on = false; this.state = 'none'; this.volley = null; this.arrows = []; this.seeded = false;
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
    return { front, fwd, lat: V(fwd.z, 0, -fwd.x), D };
  }
  // every instance at its slot: side 0 at our front facing the enemy, side 1 at D ahead facing us
  layout(forms) {
    if (!this.on) return;
    const F = this.F = this.frame(); const g = this.g; const r = rng(7 + (this.def.id || '').length * 131);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V(1, 1, 1), up = V(0, 1, 0), col = new THREE.Color();      // (sc: set per figure in put)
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
        A.setXYZW(i, r() * Math.PI * 2, s.i, rank, r()); Bt.setXYZW(i, 0, 0, 0, 0);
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
  }

  colourOf(i) { return new THREE.Color(COLOUR[this.sides[i] ? this.sides[i].cfg.side : ''] ?? 0x887766); }

  // ------------------------------------------------------------ the stage says what the armies do
  stageSpec(id) {
    const st = this.cfg && this.cfg.stages; const v = st ? st[id] : undefined;
    if (v === undefined) return null;
    return typeof v === 'string' ? { state: v } : { ...v };
  }
  stage(id) {
    if (!this.on) return;
    const sp = this.stageSpec(id); if (!sp) return;            // a stage not named keeps what the armies were doing
    const state = STATES.has(sp.state) ? sp.state : 'form';
    const was = this.state; this.state = state; this.spec = sp;
    const forms = [sp.formation_own ?? (sp.formation === 'camp' ? 'camp' : null), sp.formation_foe ?? (sp.formation === 'camp' ? 'camp' : null)];
    const back = [this.sides[0].cfg.formation || 'line', this.sides[1].cfg.formation || 'line'];
    const want = forms.map((f, i) => f || back[i]);
    if (want[0] !== this.sides[0].form || want[1] !== this.sides[1].form) { this.layout(want); for (const s of this.sides) s.off.set(0, 0, 0); }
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
    this.g.hub.log(`army: ${state}${sp.volleys ? ' (volleys ' + sp.volleys + ')' : ''}`);
  }

  // ------------------------------------------------------------ every step
  tick(dt) {
    this.twists.tick(dt);
    if (!this.on || !this.F) return;
    this.t += dt; const U = this.U; U.uTime.value = this.t;
    const F = this.F, hero = this.g.heroF0();
    // the hero along the field (0: our front); far off the field the fight stays on it
    // (a fight goes where he is, even far from the arrays: the mission's people may stand a kilometre off the slots)
    const sH = THREE.MathUtils.clamp(flat(hero).sub(flat(F.front)).dot(F.fwd), -2000, F.D + 2000);
    const [own, foe] = this.sides; const st = this.state;
    const push = THREE.MathUtils.clamp((own.morale - foe.morale) * 0.15, -8, 8);
    // where each side's front should be along the field (s), its pace and what it does
    let sOwn = 0, sFoe = F.D, vOwn = 1.4, vFoe = 1.4;
    own.turn = 0; foe.turn = 0;
    if (st === 'advance') { sOwn = F.D / 2 - 22; sFoe = F.D / 2 + 22; }
    else if (FIGHTING.has(st)) {
      const want = st === 'hold' ? (this.lineS ?? sH + 6) : st === 'push' ? sH + 14 + push : st === 'fall_back' ? sH - 4 : sH + 6 + push;
      this.lineS = this.lineS == null ? want : this.lineS + THREE.MathUtils.clamp(want - this.lineS, -2.5 * dt, 2.5 * dt);
      sOwn = st === 'fall_back' ? this.lineS - 9 : this.lineS - 1.3; sFoe = this.lineS + 1.3;
      vOwn = vFoe = 3.2;
    } else if (st === 'rout') { sOwn = (this.lineS ?? sH) + 10; sFoe = F.D + 260; vFoe = 4; foe.turn = 1; }
    else if (st === 'withdraw') { sOwn = -70; sFoe = F.D + 70; own.turn = 1; foe.turn = 1; vOwn = vFoe = 1.2; }
    // across the field: in a fight both blocks slide to where the hero is (the battle is round him), in the arrays they
    // stand where the file puts them, and going back they go straight back from where they fought
    const latH = THREE.MathUtils.clamp(flat(hero).sub(flat(F.front)).dot(F.lat), -2000, 2000);
    const latWant = FIGHTING.has(st) || st === 'rout' ? latH : st === 'withdraw' ? (this.latS ?? 0) : 0;
    if (this.snap && Math.abs(latWant - (this.latS ?? 0)) > 40) this.latS = latWant;
    this.latS = (this.latS ?? 0) + THREE.MathUtils.clamp(latWant - (this.latS ?? 0), -3 * dt, 3 * dt);
    own.goal.copy(F.fwd).multiplyScalar(sOwn).addScaledVector(F.lat, this.latS); foe.goal.copy(F.fwd).multiplyScalar(sFoe - F.D).addScaledVector(F.lat, this.latS);
    // a fight that starts far from where the armies stood: they are already there, and charge only the last 40 m
    if (this.snap) { for (const s of this.sides) { const d = s.goal.clone().sub(s.off); if (d.length() > 60) s.off.copy(s.goal).addScaledVector(d.normalize(), -40); } this.snap = false; }
    for (const [s, v] of [[own, vOwn], [foe, vFoe]]) {
      const d = s.goal.clone().sub(s.off); const len = d.length();
      const moving = len > 0.4;
      if (moving) s.off.addScaledVector(d, Math.min(1, (v * dt) / len));
      const fighting = FIGHTING.has(st) && !moving || (FIGHTING.has(st) && len < 4);
      s.mode = st === 'rout' && s === foe ? MODE.flee : st === 'rout' && s === own ? (moving ? MODE.walk : MODE.cheer)
        : fighting ? MODE.fight : moving ? (v > 2 && len > 6 ? MODE.run : MODE.walk) : MODE.still;
      if (st === 'fall_back' && s === own && moving) s.mode = MODE.walk;
    }
    U.uOff0.value.copy(own.off); U.uOff1.value.copy(foe.off);
    U.uMode0.value = own.mode; U.uMode1.value = foe.mode; U.uTurn0.value = own.turn; U.uTurn1.value = foe.turn;
    // the bubbles: round the hero, and round the real people of the mission near him
    const B = U.uBub.value; let k = 0;
    const heroR = FIGHTING.has(st) ? 7 : 5;      // (the figures are for the middle distance: none right at his shoulder)
    B[k++].set(hero.x, hero.y, hero.z, heroR);
    const near = [];
    for (const n of this.g.npcs.values()) { if (n.gone) continue; const d = flat(n.pos).distanceTo(flat(hero)); if (d < 90) near.push([d, n]); }
    for (const p of this.g.props.values()) { if (p.gone || !p.pos) continue; const d = flat(p.pos).distanceTo(flat(hero)); if (d < 90) near.push([d, p, 3.2]); }
    near.sort((a, b) => a[0] - b[0]);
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
    this.reground();
    this.updateFx(dt, hero);
    if (FIGHTING.has(st)) for (const sd of this.sides) { sd.wreckT = (sd.wreckT ?? 20 + Math.random() * 20) - dt; if (sd.wreckT <= 0) { sd.wreckT = 25 + Math.random() * 25; this.wreck(sd); } }
    this.updateVolleys(dt, hero);
    this.sound(FIGHTING.has(st) || st === 'rout');
    this.drawBar();
  }
  // dust over the press and birds wheeling high above the field (the field of the dead: vultures): one draw of soft points
  makeFx() {
    const N = this.fxN = { dust: RQ.phone ? 28 : 56, birds: RQ.phone ? 12 : 22, torches: RQ.phone ? 18 : 36 }; const n = N.dust + N.birds + N.torches;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n), 1));
    geo.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'attribute float aSize; attribute vec4 aCol; varying vec4 vCol; void main(){ vCol = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(aSize * 320.0 / max(1.0, -mv.z), step(0.01, aSize) * 2.5); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec4 vCol; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; float a = vCol.a * (vCol.a < 0.95 ? smoothstep(0.5, 0.0, d) : 1.0); gl_FragColor = vec4(vCol.rgb, a); }',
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
    const st = this.state, F = this.F, fight = FIGHTING.has(st) || st === 'rout' || st === 'advance', h = this.g.hour ?? 12, dark = h >= 18.7 || h < 5.3;
    const birds = !dark && (fight || st === 'fallen' || st === 'withdraw'), torches = dark && !['none', 'night', 'fallen'].includes(st);
    fx.pts.visible = fight || birds || torches; if (!fx.pts.visible) return;
    const pos = fx.pts.geometry.attributes.position.array, size = fx.pts.geometry.attributes.aSize.array, col = fx.pts.geometry.attributes.aCol.array;
    const line = F.front.clone().addScaledVector(F.fwd, this.lineS ?? F.D / 2).addScaledVector(F.lat, this.latS || 0);
    let i = 0;
    for (const d of fx.dust) {
      d.life += dt;
      if (d.life > d.T || d.life < 0 && !fight) { d.life = fight ? 0 : -1; d.p.copy(line).addScaledVector(F.lat, (Math.random() - 0.5) * 220).addScaledVector(F.fwd, (Math.random() - 0.5) * 16); d.p.y = (this.g.ground(d.p) ?? d.p.y) + 0.5; }
      const u = Math.max(0, d.life) / d.T, on = fight && d.life >= 0;
      pos[i * 3] = d.p.x; pos[i * 3 + 1] = d.p.y + u * 5; pos[i * 3 + 2] = d.p.z;
      size[i] = on ? 6 + u * 10 : 0; col.set([0.62, 0.52, 0.38, on ? 0.32 * Math.sin(u * Math.PI) : 0], i * 4); i++;
    }
    const c0 = this.state === 'fallen' ? hero : line;
    for (const b of fx.birds) {
      b.a += b.w * dt; const y = (this.g.ground(c0) ?? c0.y) + b.h + Math.sin(b.a * 3) * 1.5;
      pos[i * 3] = c0.x + Math.cos(b.a) * b.r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = c0.z + Math.sin(b.a) * b.r;
      size[i] = birds ? 0.5 : 0; col.set([0.08, 0.07, 0.06, birds ? 1 : 0], i * 4); i++;
    }
    const fm = this.meshes.foot, arr = fm ? fm.instanceMatrix.array : null, Bf = fm ? fm.geometry.attributes.aB.array : null;
    if (torches && fm && !fx.torches.length && this.ranges) for (const sd of this.sides) { const [i0, cnt] = this.ranges.foot[sd.i]; const A = fm.geometry.attributes.aA.array; for (let i = i0, k = 0; i < i0 + cnt && k < this.fxN.torches / 2; i += 7) if (A[i * 4 + 2] < 0.6) { fx.torches.push({ i, side: sd.i, ph: Math.random() * 6 }); k++; } }
    for (let j = 0; j < this.fxN.torches; j++) {
      const t = fx.torches[j]; const on = torches && t && arr && Bf[t.i * 4] < 0.5;
      if (on) { const off = this.sides[t.side].off; pos[i * 3] = arr[t.i * 16 + 12] + off.x + 0.3; pos[i * 3 + 1] = arr[t.i * 16 + 13] + 2.35; pos[i * 3 + 2] = arr[t.i * 16 + 14] + off.z; }
      size[i] = on ? 0.55 + 0.12 * Math.sin(this.t * 13 + (t ? t.ph : 0)) : 0; col.set([1.0, 0.62, 0.22, on ? 0.9 : 0], i * 4); i++;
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
      m.getMatrixAt(i, m4); m4.decompose(p, q, sc); p.add(sd.off); p.y = (this.g.ground(p) ?? p.y) + 0.78;      // (on its side: the near wheel on the ground, not in it)
      if (p.distanceTo(this.g.heroF0()) < 12) continue;
      q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 1.2)); m4.compose(p, q, sc); m.setMatrixAt(i, m4);
      Bt.setX(i, 1); m.instanceMatrix.addUpdateRange(i * 16, 16); m.instanceMatrix.needsUpdate = true; Bt.addUpdateRange(i * 4, 4); Bt.needsUpdate = true; return;
    }
  }
  // feet on the ground where the blocks have walked to (the land rolls: a block moved as one would float or sink):
  // a slice of the figures a frame gets the ground's height under where it stands now (one upload range a frame)
  reground() {
    const kinds = ['foot', 'chariot', 'horse', 'elephant', 'banner'].filter((k) => this.meshes[k]); if (!kinds.length) return;
    const per = RQ.phone ? 70 : 180;
    this.rg = this.rg || { k: 0, i: 0 };
    const m = this.meshes[kinds[this.rg.k % kinds.length]];
    const n = m.count, i0 = this.rg.i, i1 = Math.min(n, i0 + per);
    const arr = m.instanceMatrix.array, A = m.geometry.attributes.aA.array, B = m.geometry.attributes.aB.array, p = V();
    for (let i = i0; i < i1; i++) {
      if (B[i * 4] > 0.5) continue;                                  // the fallen keep the ground they fell on
      const off = this.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off;
      p.set(arr[i * 16 + 12] + off.x, 0, arr[i * 16 + 14] + off.z);
      const h = this.g.ground(p); if (h !== null) arr[i * 16 + 13] = h;
    }
    m.instanceMatrix.addUpdateRange(i0 * 16, (i1 - i0) * 16); m.instanceMatrix.needsUpdate = true;
    if (i1 >= n) { this.rg.i = 0; this.rg.k++; } else this.rg.i = i1;
  }
  // one of the front ranks of side s falls where he stands now (his matrix laid down, no longer moved by the side)
  fall(s) {
    const m = this.meshes.foot; if (!m || s.fallen > s.foot * 0.34) return;
    const [i0, n] = this.ranges.foot[s.i]; const A = m.geometry.attributes.aA, Bt = m.geometry.attributes.aB;
    for (let tries = 0; tries < 8; tries++) {
      const i = i0 + Math.floor(Math.random() * n);
      if (Bt.getX(i) > 0.5 || A.getZ(i) > 0.35) continue;
      const m4 = new THREE.Matrix4(); m.getMatrixAt(i, m4);
      const p = V().setFromMatrixPosition(m4).add(s.off); p.y = this.g.ground(p) ?? p.y;
      // not in the hero's clearing (he would see a man drop out of nothing)
      if (flat(p).distanceTo(flat(this.g.heroF0())) < 8) continue;
      m4.compose(p.add(V(0, LIE, 0)), lying(m4, Math.random()), V(1, 1, 1)); m.setMatrixAt(i, m4);
      Bt.setX(i, 1);
      m.instanceMatrix.addUpdateRange(i * 16, 16); m.instanceMatrix.needsUpdate = true;
      Bt.addUpdateRange(i * 4, 4); Bt.needsUpdate = true;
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
        m.getMatrixAt(i, m4); p.setFromMatrixPosition(m4); p.x += (r() - 0.5) * 0.5; p.z += (r() - 0.5) * 0.5; p.y = (this.g.ground(p) ?? p.y) + LIE;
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
    if (v && this.g.runner.state === 'stage') {
      v.t -= dt;
      if (v.phase === 'wait' && v.t <= 0) {
        const lead = this.lastHero ? flat(hero).sub(flat(this.lastHero)).multiplyScalar(1 / Math.max(dt, 1e-3)).clampLength(0, 6) : V();
        v.at.copy(hero).addScaledVector(lead, 0.8).add(V((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)); this.g.onGround(v.at);
        v.phase = 'warn'; v.t = 1.7;
        this.ring.position.copy(v.at).add(V(0, 0.06, 0)); this.ring.visible = true;
        if (!this.hinted) { this.hinted = true; this.g.hud.showHint(AW(this.g.hud.lang, 'arrows'), 4, 'hint.army_arrows'); }
        const src = v.at.clone().addScaledVector(this.F.fwd, 90); src.y += 6;
        for (let i = 0; i < 18; i++) { const b = v.at.clone().add(V((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)); this.arrows.push({ a: src.clone().add(V((Math.random() - 0.5) * 20, 0, 0)), b, t: 1.7 - 1.7, T: 1.7, h: 16 }); }
        try { audio.play('arrow_whoosh', { pos: this.g.sceneOf(v.at), gain: 0.8, ref: 6 }); } catch { /* no sound */ }
      } else if (v.phase === 'warn' && v.t <= 0) {
        this.ring.visible = false; v.phase = 'wait'; v.t = 5.5 + Math.random() * 2;
        if (flat(hero).distanceTo(flat(v.at)) < 3.6) { this.hits++; this.g.sys.hurtHero(12); this.g.hud.toast(AW(this.g.hud.lang, 'hit'), 1.4); }
        try { audio.play('hit_ground', { pos: this.g.sceneOf(v.at), gain: 0.9, ref: 6 }); } catch { /* no sound */ }
      }
    } else if (this.ring) this.ring.visible = false;
    this.lastHero = hero.clone();
    // fly the arrows (each a short line along its path)
    const L = this.arrowLines; if (!L) return;
    const arr = L.geometry.attributes.position.array; let n = 0;
    this.arrows = this.arrows.filter((r) => { r.t += dt; return r.t < r.T; });
    for (const r of this.arrows) {
      if (r.t < 0 || n >= 96) continue;
      const u = r.t / r.T, u2 = Math.min(1, u + 0.03);
      const p = (w) => V(r.a.x + (r.b.x - r.a.x) * w, r.a.y + (r.b.y - r.a.y) * w + r.h * 4 * w * (1 - w), r.a.z + (r.b.z - r.a.z) * w);
      const p1 = p(u), p2 = p(u2); const dir = p2.sub(p1).normalize().multiplyScalar(1.1);
      arr.set([p1.x, p1.y, p1.z, p1.x + dir.x, p1.y + dir.y, p1.z + dir.z], n * 6); n++;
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

  testApi() {
    const g = this.g;
    const count = (k) => (this.meshes[k] ? this.meshes[k].count : 0);
    return {
      on: this.on, state: this.state, spec: this.spec, twists: this.twists.testApi(), hits: this.hits, arrows: this.arrows.length, volley: this.volley ? this.volley.phase : null, ring: !!(this.ring && this.ring.visible),
      meshes: Object.entries(this.meshes).filter(([, m]) => m).map(([k, m]) => ({ kind: k, count: m.count, visible: m.visible, tris: Math.round((m.geometry.attributes.position.count / 3) * m.count) })),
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
      hero: (() => { if (!this.F) return null; const h = this.g.heroF0(); return Math.round(flat(h).sub(flat(this.F.front)).dot(this.F.fwd)); })(),
    };
  }
}
