// Strange things (docs/design/18-gta-research.md CU6, after RDR2's Strange Man and ghost train): eight small sights in
// the built land that are never explained and give nothing.  Each has its hour (and the deer its mist), is found only by
// the player's own looking or listening (no map pin, no marker; the Guide's birds may lift toward one that is out now,
// guide.js), leaves one short line, and is counted in Kirti and the Chronicle ("Strange things: 2 of 8").
//   lamp    a clay lamp burning on the Ganga at night, drifting, no one near        found: seen
//   prints  bare footprints in the morning dust that end at the west rampart        found: at their end
//   well    a voice reciting down the south well at dawn; at the rim it stops       found: at the rim while it speaks
//   deer    a white deer in the dawn mist on the north-west fields (mist mornings)  found: seen a moment; it fades
//   wheel   an old chariot wheel half in the earth that hums on windy afternoons    found: beside it while it hums
//   figure  someone on the west wall walk at dusk; climb up or come near: gone      found: seen, then gone
//   drum    a war drum beating on the empty fields at night; at the spot it stops   found: at the spot
//   ruts    chariot ruts that leave the south road and end in mid-field             found: at their end, by day
// Found once per save: the flag 'mystery' (a JSON string; game.flags go into every save and a new game clears them).
// Phone-cheap: a thing is built only while its hour holds and the hero is within a few hundred metres (one at a time
// in practice: they are kilometres apart), a few small meshes and sprites, a step every 0.25 s with at most one
// line-of-sight ray per thing; nothing at all once found.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { audio } from '../audio/audio.js';
import { spoken } from '../audio/spoken.js';      // (a line stands until its voice is through)
import { RQ } from '../render/quality.js';
import { MYSTERIES, inHours, mistDay, readFound } from './mystery_spots.js';
import { mw, mwOf } from './mystery_words.js';
import { burns } from '../render/burning.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(1, 1, 1), _e = new THREE.Euler();
const DOWN = V(0, -1, 0);
const WATER_Y = 0.65;                 // the river's surface (moves.js)
const FLAG = 'mystery';
const STEP_S = 0.25;
const SEE_S = 0.75;                   // in view this long to count as seen
const LINE_S = 4.6;

// ---------------------------------------------------------------- the flag (also read by kirti.js and the Chronicle)
// the Chronicle's row: [name, "2 / 8", data-ui]
export function mysteryRow(flag, lang) { return [mw(lang, 'row'), `${readFound(flag).size} / ${MYSTERIES.length}`, 'chron_strange']; }

export { readFound };
export function attachMystery(g, h, opts = {}) { const m = new Mystery(g, h, opts); g.mystery = m; return m; }

export class Mystery {
  constructor(g, h, o) {
    this.g = g; this.h = h; this.world = o.world || g.world; this.state = o.state || h.state; this.camera = o.camera || null;
    this.group = new THREE.Group(); this.group.name = 'mystery'; this.world.root.add(this.group);
    this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    this.st = fresh(); this.str = undefined; this.t = 0; this.acc = 0; this.log = []; this.line = null;
    this.live = new Map();            // id -> { def, ... } the things built now
    this.rest = new Map();            // id -> the day it went away unseen (the deer that fled: not again that day)
    this.origin = { ...this.world.origin };
    // they stay away under a test driver (as curio's animals and the guide's birds do) unless ?mystery=1 or the test
    this.on = !navigator.webdriver || (g.params && g.params.get && g.params.get('mystery') === '1');
    g.bus.on('CurioFound', (e) => { if (e && e.kind === 'view' && e.id === 'v_west_gate') this.climbed = this.t; });
  }
  lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }

  // ---------------------------------------------------------------- the state
  sync() {
    const f = this.g.flags.get(FLAG) ?? null; if (f === this.str) return;
    this.str = f; this.st = fresh();
    if (f) try { const j = JSON.parse(f); if (j && j.ver === 1 && j.f && typeof j.f === 'object') this.st.f = { ...j.f }; } catch { /* a broken flag: start again */ }
    for (const id of [...this.live.keys()]) if (this.found(id)) this.drop(id);
  }
  write() { this.str = JSON.stringify(this.st); this.g.flags.set(FLAG, this.str); }
  found(id) { return this.st.f[id] != null; }
  count() { return MYSTERIES.filter((d) => this.found(d.id)).length; }
  day() { return (this.g.sys && this.g.sys.day) || 1; }
  hour() { return this.g.hour ?? 12; }
  // its hour holds now (and the deer's mist), not found yet
  out(def) { return !this.found(def.id) && inHours(this.hour(), def.hours) && (!def.mist || mistDay(this.day())); }
  blocked() { const g = this.g, h = this.h; return !!(g.inputLocked() || g.coldOpen || (h.c.ui && h.c.ui.mode !== 'play')); }

  // ---------------------------------------------------------------- where (km -> the scene)
  local(km, y = 0) { return this.world.toLocal(km[0], km[1], y); }
  tileOf(km) { return this.world.tileAt(km[0], km[1]); }
  distKm(km) { const me = this.world.toWorldKm(this.state.pos); return Math.hypot(me.x - km[0], me.y - km[1]) * 1000; }
  ground(p) { return this.world.heightAt(p, false); }
  solids(e) { return [e.ground, e.collider].filter(Boolean); }
  // the highest surface under p (a wall walk)
  top(km) {
    const e = this.tileOf(km); if (!e) return null; const p = this.local(km);
    this.ray.set(_a.set(p.x, 400, p.z), DOWN); this.ray.far = 600;
    const hit = this.ray.intersectObjects(this.solids(e), false)[0];
    return hit ? hit.point.y : this.ground(p);
  }
  // the floor the feet stand on at p (a street's packed earth over the terrain): the first surface down from 1.2 m up
  floor(e, p) {
    const g = this.ground(p); if (g === null) return 0;
    this.ray.set(_a.set(p.x, g + 1.2, p.z), DOWN); this.ray.far = 3;
    const hit = this.ray.intersectObjects(this.solids(e), false)[0];
    return hit ? hit.point.y : g;
  }
  // the first solid from p along dir (m), or null
  wallAlong(e, p, dir, far) {
    if (!e.collider) return null;
    this.ray.set(p, dir); this.ray.far = far;
    const hit = this.ray.intersectObject(e.collider, false)[0];
    return hit ? hit.distance : null;
  }
  // p (scene) in the camera's view, within d m, nothing in the way
  inView(p, d) {
    const cam = this.camera; if (!cam) return false;
    if (cam.position.distanceTo(p) > d) return false;
    _c.copy(p).project(cam);
    if (_c.z > 1 || Math.abs(_c.x) > 0.8 || Math.abs(_c.y) > 0.85) return false;
    return this.g.lineOfSight(cam.position, p);
  }

  // ---------------------------------------------------------------- every frame (hero.js update)
  update(dt) {
    this.t += dt;
    const o = this.world.origin; if (o.x !== this.origin.x || o.y !== this.origin.y) { this.origin = { ...o }; this.dropAll(); this.acc = 1; }
    for (const L of this.live.values()) L.frame(dt);
    this.tickLine(dt);
    this.acc += dt; if (this.acc < STEP_S) return;
    const s = this.acc; this.acc = 0;
    this.sync();
    const free = this.on && !this.blocked();
    for (const def of MYSTERIES) {
      let L = this.live.get(def.id);
      if (L && L.leaving) { L.step(s); continue; }               // (a deer fading, a lamp going out: they finish)
      const d = this.out(def) && this.tileOf(def.at) ? this.distKm(def.at) : 1e9;
      const want = free && d < def.show && this.rest.get(def.id) !== this.day();
      if (!want) { if (L) this.drop(def.id); continue; }
      // the deer and the one on the wall only appear while the hero is still away from them
      if (!L && ((def.kind === 'figure' && d < def.gone + 8) || (def.kind === 'deer' && d < def.flee + 12))) continue;
      if (!L) { L = this.build(def); if (!L) continue; this.live.set(def.id, L); }
      L.step(s);
    }
  }
  build(def) {
    const K = KINDS[def.kind]; if (!K) return null;
    try { const L = new K(this, def); return L.ok === false ? null : L; } catch (e) { this.log.push('build ' + def.id + ' ' + e.message); return null; }
  }
  drop(id) { const L = this.live.get(id); if (!L) return; L.dispose(); this.live.delete(id); }
  dropAll() { for (const id of [...this.live.keys()]) this.drop(id); }

  // ---------------------------------------------------------------- found: one line, the count; nothing else
  find(def) {
    if (this.found(def.id)) return false;
    const g = this.g, lang = this.lang();
    this.st.f[def.id] = this.day(); this.write();
    const n = this.count();
    const text = mwOf(lang, 'line', def.id);
    const sub = g.hud.render.sub;
    if (!sub || (sub.info && sub.info.kind === 'mystery')) { g.hud.showSubtitle('narrator', text, 0, { kind: 'mystery' }); this.line = { left: LINE_S }; }
    else g.hud.consequence(esc(text), 'info', LINE_S);
    g.hud.consequence(`<b>?</b> ${esc(mw(lang, 'count', { n, m: MYSTERIES.length }))}`, 'info', 5, 'mystery');
    try { audio.play('ghanta', { gain: 0.22, rate: 0.5, bus: 'ui', prio: 2, as: 'mystery' }); } catch { /* no sound yet */ }
    this.log.push('found ' + def.id);
    g.bus.emit('MysteryFound', { id: def.id, n });
    return true;
  }
  tickLine(dt) {
    const L = this.line; if (!L) return;
    if ((L.left -= dt) > 0 || spoken.holds()) return;
    const s = this.g.hud.render.sub; if (s && s.info && s.info.kind === 'mystery') this.g.hud.showSubtitle(null, null);
    this.line = null;
  }

  // ---------------------------------------------------------------- for the Guide's birds (guide.js): those out now
  hidden() {
    const out = []; if (!this.on) return out;
    for (const def of MYSTERIES) if (this.out(def)) out.push({ key: 'm_' + def.id, x: def.at[0], y: def.at[1], kind: 'mystery' });
    return out;
  }

  // ---------------------------------------------------------------- checks (test_mystery.mjs): on the ground, not inside
  audit() {
    const c = this.g.curio, out = [];
    const check = (key, km, y, what) => {
      const e = this.tileOf(km); if (!e) { out.push({ key, what, loaded: false }); return; }
      const p = this.local(km, y);
      const r = { key, what, loaded: true, y: +y.toFixed(2), ground: +(this.ground(p) ?? NaN).toFixed(2) };
      if (c) Object.assign(r, { inside: c.inside(e, p.clone().setY(y + 0.15)), prop: c.propAt(e, p, y), tree: c.treeNear(e, p) });
      out.push(r);
    };
    for (const def of MYSTERIES) {
      if (def.kind === 'figure') { const y = this.top(def.at); if (y === null) out.push({ key: def.id, loaded: false }); else check(def.id, def.at, y, 'top'); continue; }
      const pts = def.kind === 'lamp' ? [def.at, def.to] : def.kind === 'prints' ? [def.at, def.turn] : def.kind === 'ruts' ? [def.from, def.at] : [def.at];
      pts.forEach((km, k) => { const p = this.local(km); const y = this.tileOf(km) ? this.ground(p) : null; if (y === null) out.push({ key: `${def.id}${k}`, loaded: !!this.tileOf(km) }); else check(`${def.id}${k}`, km, y, def.kind); });
    }
    return out;
  }

  // ---------------------------------------------------------------- test hooks (window.__preview.mystery)
  testApi() {
    const m = this;
    const sc = (p) => p && { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) };
    return {
      state: () => { m.sync(); return { found: Object.keys(m.st.f), count: m.count(), flag: m.g.flags.get(FLAG) ?? null, hour: m.hour(), day: m.day(), on: m.on,
        live: [...m.live.values()].map((L) => ({ id: L.def.id, ...L.info() })), log: m.log.slice(-20), sub: m.g.hud.render.sub ? m.g.hud.render.sub.text : null,
        out: MYSTERIES.filter((d) => m.out(d)).map((d) => d.id), birds: m.hidden().map((x) => x.key) }; },
      spots: () => MYSTERIES.map((d) => ({ ...d })),
      audit: () => m.audit(),
      on: (v = true) => { m.on = !!v; return m.on; },
      hold: (v = true) => { m.hold = !!v; return m.hold; },          // (a picture before it is seen)
      inView: (id) => { const L = m.live.get(id); return L ? m.inView(L.target().clone(), 500) : null; },
      reset: () => { m.g.flags.delete(FLAG); m.str = undefined; m.dropAll(); m.rest.clear(); m.sync(); return true; },
      setHour: (hr) => { m.g.setHour(hr); return m.hour(); },
      setDay: (d) => { if (m.g.sys) m.g.sys.day = d; return m.day(); },
      refresh: () => { m.acc = 1; m.update(0); return [...m.live.keys()]; },
      // where a thing is now (scene), to look at it
      where: (id) => { const L = m.live.get(id); return L ? sc(L.target()) : null; },
      // stand at km on the ground (or on the top surface), facing the thing (yaw, and the pitch to see it)
      standAt: (km, opt = {}) => {
        const p = m.local(km); if (!m.tileOf(km)) return null; p.y = opt.top ? m.top(km) : m.ground(p);
        m.state.pos.copy(p); m.state.vy = 0; if (m.h.moves) { m.h.moves.air = false; m.h.moves.vy = 0; }
        m.acc = 1; return sc(p);
      },
      // stand by a thing built now: dx, dz metres from its point (scene), on the ground
      standBy: (id, dx = 1, dz = 0) => { const L = m.live.get(id); if (!L) return null; const p = L.target().clone(); p.x += dx; p.z += dz; p.y = m.ground(p); m.state.pos.copy(p); m.state.vy = 0; if (m.h.moves) { m.h.moves.air = false; m.h.moves.vy = 0; } m.acc = 1; return sc(p); },
      lookAt: (id, pitch) => {
        const L = m.live.get(id); const def = MYSTERIES.find((d) => d.id === id); if (!def) return false;
        const p = L ? L.target() : m.local(def.at, m.ground(m.local(def.at)) ?? 0);
        const me = m.state.pos; const yaw = Math.atan2(p.x - me.x, p.z - me.z);
        m.state.yaw = m.state.camYaw = yaw; if (pitch != null) m.state.camPitch = pitch;
        return +yaw.toFixed(3);
      },
      find: (id) => { const def = MYSTERIES.find((d) => d.id === id); return def ? m.find(def) : false; },
      count: () => m.count(),
    };
  }
}
function fresh() { return { ver: 1, f: {} }; }
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

// ================================================================ the things
// Each: constructor (build), frame(dt) (looks), step(s) (every 0.25 s: seen / heard / found), target() (scene point to
// look at), info() (the test), dispose().  leaving: it finishes on its own (a fade) even when its hour ends.
class Thing {
  constructor(m, def) { this.m = m; this.def = def; this.obj = null; this.seenT = 0; this.leaving = false; this.done = false; }
  frame() {}
  step() {}
  target() { return this.obj ? this.obj.position : this.m.local(this.def.at); }
  info() { return { seenT: +this.seenT.toFixed(2), leaving: this.leaving }; }
  // (drawn after the see-through ground layers and the river: they would cover a print, a rut, a light on the water)
  add(o) { this.obj = o; o.traverse((x) => { if (x.material && x.material.transparent) x.renderOrder = 4; }); this.m.group.add(o); return o; }
  dispose() {
    if (!this.obj) return; this.m.group.remove(this.obj);
    this.obj.traverse((o) => { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((x) => { if (x.map && !x.map.userData.shared) x.map.dispose(); x.dispose(); }); });
    this.obj = null;
  }
  heroD(p) { const me = this.m.state.pos; return Math.hypot(p.x - me.x, p.z - me.z); }
  // seen: in view for SEE_S
  look(p, d, s) { if (this.m.hold) return false; if (this.m.inView(p, d)) this.seenT += s; else this.seenT = Math.max(0, this.seenT - s * 0.5); return this.seenT >= SEE_S; }
}

// ---- the lamp on the river: a clay diya with a flame and a soft halo, drifting with the water (130 s from at to to)
class Lamp extends Thing {
  constructor(m, def) {
    super(m, def);
    const g = new THREE.Group(); g.name = 'mystery_lamp';
    const clay = new THREE.MeshStandardMaterial({ color: 0x8a4a28, roughness: 0.9, emissive: 0x4a1e08, emissiveIntensity: 0.6 });
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.06, 0.06, 10).translate(0, 0.03, 0), clay); g.add(bowl);
    const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.26, 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3e5a24, roughness: 0.8, side: THREE.DoubleSide }));
    leaf.scale.set(1, 1, 0.7); g.add(leaf);                     // it rides on a leaf plate, as river lamps do
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffc060, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    flame.scale.set(0.9, 1.2, 1); flame.position.y = 0.22; g.add(flame);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff9a40, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    halo.scale.set(7, 7, 1); halo.position.y = 0.3; g.add(halo);
    // its light on the water: a long soft streak toward the eye
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 7).rotateX(-Math.PI / 2).translate(0, 0.01, 3.2), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xff9030, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    g.add(streak); this.streak = streak;
    this.flame = flame; this.halo = halo; this.k = 0; this.fade = 1;
    this.a = m.local(def.at, WATER_Y); this.b = m.local(def.to, WATER_Y);
    this.add(burns(g, 'hand')); this.place(0);
  }
  place(dt) {
    this.k = (this.k + dt / 130) % 1;
    this.obj.position.lerpVectors(this.a, this.b, this.k); this.obj.position.y = WATER_Y + 0.02 + Math.sin(this.m.t * 1.3) * 0.02;
    this.obj.rotation.set(Math.sin(this.m.t * 0.9) * 0.05, this.m.t * 0.05, Math.cos(this.m.t * 1.1) * 0.05);
  }
  frame(dt) {
    this.place(dt);
    const fl = 0.85 + 0.15 * Math.sin(this.m.t * 17) * Math.sin(this.m.t * 7.3);
    this.flame.scale.set(0.9 * fl, 1.2 * fl, 1); this.flame.material.opacity = this.fade;
    this.halo.material.opacity = 0.85 * fl * this.fade; this.streak.material.opacity = 0.5 * fl * this.fade;
    // the streak lies toward the camera
    const cam = this.m.camera; if (cam) this.streak.rotation.y = Math.atan2(cam.position.x - this.obj.position.x, cam.position.z - this.obj.position.z) - this.obj.rotation.y;
    if (this.leaving) { this.fade = Math.max(0, this.fade - dt / 2.5); }
  }
  step(s) {
    if (this.leaving) { if (this.fade <= 0) this.m.drop(this.def.id); return; }
    if (this.look(_b.copy(this.obj.position).setY(this.obj.position.y + 0.2), this.def.see, s)) { this.m.find(this.def); this.leaving = true; }   // seen; then it goes out
  }
  info() { return { ...super.info(), fade: +this.fade.toFixed(2), d: +this.heroD(this.obj.position).toFixed(1) }; }
}

// ---- the footprints: bare feet along the street, then a turn to the rampart; they end at its foot
class Prints extends Thing {
  constructor(m, def) {
    super(m, def);
    const e = m.tileOf(def.turn); if (!e) { this.ok = false; return; }
    const a = m.local(def.at), t = m.local(def.turn);
    // the wall: from the turn, west at knee height, the first solid
    const dir = V(-1, 0, 0);
    const kneeY = (m.ground(t) ?? 0) + 0.5;
    const hit = m.wallAlong(e, _a.set(t.x, kneeY, t.z), dir, 25);
    const end = t.clone().addScaledVector(dir, hit != null ? Math.max(0.5, hit - 0.35) : 6);
    this.wallHit = hit;
    const pts = [];
    const walk = (p0, p1, startFoot) => {
      const d = p1.clone().sub(p0).setY(0); const L = d.length(); d.normalize(); const side = V(-d.z, 0, d.x);
      const n = Math.max(1, Math.floor(L / 0.8));
      for (let i = 0; i <= n; i++) { const f = (i + startFoot) % 2 ? 1 : -1; const p = p0.clone().addScaledVector(d, (L * i) / n).addScaledVector(side, f * 0.12); pts.push({ p, yaw: Math.atan2(d.x, d.z), f }); }
      return n + 1;
    };
    const n1 = walk(a, t, 0); walk(t.clone().addScaledVector(dir, 0.8), end, n1);
    const geo = footGeometry();
    const mat = new THREE.MeshBasicMaterial({ color: 0x140c05, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const inst = new THREE.InstancedMesh(geo, mat, pts.length); inst.name = 'mystery_prints'; inst.frustumCulled = false;
    pts.forEach((x, i) => {
      x.p.y = m.floor(e, x.p) + 0.03;
      _q.setFromEuler(_e.set(0, x.yaw, 0)); _s.set(x.f * 1.5, 1, 1.5);          // the left foot mirrored
      inst.setMatrixAt(i, _m.compose(x.p, _q, _s));
    });
    this.end = pts[pts.length - 1].p.clone(); this.n = pts.length;
    this.add(inst);
  }
  target() { return this.end; }
  step() { if (this.heroD(this.end) < this.def.near && Math.abs(this.m.state.pos.y - this.end.y) < 1.5) { this.m.find(this.def); this.leaving = true; this.m.drop(this.def.id); } }
  info() { return { ...super.info(), prints: this.n, wall: this.wallHit != null ? +this.wallHit.toFixed(2) : null, end: { x: +this.end.x.toFixed(2), z: +this.end.z.toFixed(2) }, d: +this.heroD(this.end).toFixed(1) }; }
}

// ---- the voice in the well: a low murmur of verses down the shaft, every few seconds; at the rim, silence
class Well extends Thing {
  constructor(m, def) {
    super(m, def);
    const p = m.local(def.at); this.src = p.setY((m.ground(p) ?? 0) - 1.2); this.next = 0; this.voices = 0;
  }
  target() { return this.src; }
  step(s) {
    const d = this.heroD(this.src);
    if (d < this.def.near && this.voices > 0) { this.m.find(this.def); this.leaving = true; this.m.drop(this.def.id); return; }
    if (d < this.def.hear && (this.next -= s) <= 0) {
      this.voices++; this.next = 3.6;
      try { audio.play('chatter', { pos: this.src, gain: 0.55, rate: 0.62, ref: 3, roll: 1.4, prio: 2, as: 'mystery_voice' }); } catch { /* */ }
    }
  }
  info() { return { voices: this.voices, d: +this.heroD(this.src).toFixed(1) }; }
}

// ---- the white deer in the mist: still, grazing; looked at for a moment, it lifts its head and is gone
class Deer extends Thing {
  constructor(m, def) {
    super(m, def);
    const p = m.local(def.at); p.y = m.ground(p) ?? 0;
    const g = new THREE.Group(); g.name = 'mystery_deer'; g.position.copy(p); g.rotation.y = 2.2;
    const body = deerMesh(); g.add(body); this.body = body;
    // a low bank of mist round it (a few big soft sprites)
    this.mist = [];
    for (let i = 0; i < (RQ.phone ? 5 : 8); i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color: 0xe8ecef, transparent: true, opacity: 0.0, depthWrite: false, fog: false }));
      const a = (i / 8) * Math.PI * 2, r = 3 + (i % 3) * 3;
      sp.position.set(Math.cos(a) * r, 1.0 + (i % 2) * 0.6, Math.sin(a) * r); const k = 9 + (i % 3) * 4; sp.scale.set(k, k * 0.6, 1); sp.userData.ph = i * 1.7;
      g.add(sp); this.mist.push(sp);
    }
    this.alpha = 1; this.head = 0;
    this.add(g);
  }
  target() { return _b.copy(this.obj.position).setY(this.obj.position.y + 1.1); }
  frame(dt) {
    const t = this.m.t;
    for (const sp of this.mist) { sp.material.opacity = 0.5 * Math.min(1, t * 0.5) * (0.8 + 0.2 * Math.sin(t * 0.3 + sp.userData.ph)); sp.position.x += Math.sin(t * 0.1 + sp.userData.ph) * dt * 0.15; }
    // grazing: the neck dips and rises; alarmed: up
    const want = this.leaving ? 0 : 0.55 + 0.25 * Math.sin(t * 0.7);
    this.head += (want - this.head) * Math.min(1, dt * 3); this.body.userData.neck.rotation.x = this.head;
    if (this.leaving) {
      this.alpha = Math.max(0, this.alpha - dt / 2.2);
      this.body.traverse((o) => { if (o.material) { o.material.transparent = true; o.material.opacity = this.alpha; } });
    }
  }
  step(s) {
    if (this.leaving) { if (this.alpha <= 0) this.m.drop(this.def.id); return; }
    const near = this.heroD(this.obj.position) < this.def.flee;
    if (this.look(this.target().clone(), this.def.see, s)) { this.m.find(this.def); this.leaving = true; return; }
    if (near) { this.leaving = true; this.fled = true; this.m.rest.set(this.def.id, this.m.day()); this.m.log.push('deer fled'); }          // too close, not seen: gone, it may come another mist morning
  }
  dispose() { super.dispose(); }
  info() { return { ...super.info(), alpha: +this.alpha.toFixed(2), d: +this.heroD(this.obj.position).toFixed(1), fled: !!this.fled }; }
}

// ---- the old wheel: half in the earth, tilted; on its afternoons a low hum when the hero is near
class Wheel extends Thing {
  constructor(m, def) {
    super(m, def);
    const p = m.local(def.at); p.y = m.ground(p) ?? 0;
    const w = wheelMesh(); w.scale.setScalar(1.25); w.position.copy(p).setY(p.y - 0.3); w.rotation.set(1.05, 0.9, 0.25);      // leaning far over, a third under the earth
    this.add(w); this.next = 0; this.hums = 0;
  }
  target() { return _b.copy(this.obj.position).setY(this.obj.position.y + 0.4); }
  step(s) {
    const d = this.heroD(this.obj.position);
    if (d < this.def.hear && (this.next -= s) <= 0) {
      this.hums++; this.next = 2.4;
      try { audio.play('vina', { pos: this.target().clone(), gain: 0.5, rate: 0.26, ref: 4, roll: 1.2, prio: 2, as: 'mystery_hum' }); } catch { /* */ }
      if (this.hums % 2) try { audio.play('bed_wind', { pos: this.target().clone(), gain: 0.35, ref: 5, prio: 1, as: 'mystery_wind' }); } catch { /* */ }
    }
    if (d < this.def.near && this.hums > 0) { this.m.find(this.def); this.leaving = true; this.m.drop(this.def.id); }
  }
  info() { return { hums: this.hums, d: +this.heroD(this.obj.position).toFixed(1) }; }
}

// ---- someone on the wall walk at dusk: a dark shape in a shawl, still; seen, then gone when the hero climbs or nears
class Figure extends Thing {
  constructor(m, def) {
    super(m, def);
    const y = m.top(def.at); if (y === null) { this.ok = false; return; }
    const f = figureMesh(); f.position.copy(m.local(def.at, y)); f.rotation.y = Math.PI / 2 + 0.2;     // looking east, into the town
    this.add(f); this.seen = false; this.c0 = m.climbed ?? -1;
  }
  target() { return _b.copy(this.obj.position).setY(this.obj.position.y + 1.3); }
  step(s) {
    const p = this.obj.position, me = this.m.state.pos, d = this.heroD(p);
    const up = me.y > p.y - 2.5 || (this.m.climbed ?? -1) !== this.c0 || (this.m.h.moves && this.m.h.moves.action && this.m.h.moves.action.kind === 'climb');
    if (!this.seen && this.look(this.target().clone(), this.def.see, s)) { this.seen = true; this.m.log.push('figure seen'); }
    if (up || d < this.def.gone) {
      if (this.seen) { this.m.find(this.def); this.leaving = true; }
      this.m.drop(this.def.id);                    // no one there (not seen first: it may stand there another dusk)
    }
  }
  info() { return { ...super.info(), seen: this.seen, d: +this.heroD(this.obj.position).toFixed(1) }; }
}

// ---- the drum in the empty field: the dundubhi, three beats and a rest; at the spot it stops
class Drum extends Thing {
  constructor(m, def) { super(m, def); const p = m.local(def.at); this.src = p.setY((m.ground(p) ?? 0) + 1); this.next = 0; this.beat = 0; this.beats = 0; }
  target() { return this.src; }
  step(s) {
    const d = this.heroD(this.src);
    if (d < this.def.near && this.beats > 0) { this.m.find(this.def); this.leaving = true; this.m.drop(this.def.id); return; }
    if (d < this.def.hear && (this.next -= s) <= 0) {
      this.beat = (this.beat + 1) % 4; this.next = this.beat === 0 ? 2.0 : 0.75;
      if (this.beat !== 0) { this.beats++; try { audio.play('dundubhi', { pos: this.src, gain: 0.9, ref: 22, roll: 1, prio: 2, rate: 0.9, as: 'mystery_drum' }); } catch { /* */ } }
    }
  }
  info() { return { beats: this.beats, d: +this.heroD(this.src).toFixed(1) }; }
}

// ---- the chariot ruts: two thin dark grooves (a chariot's track, 1.5 m apart) from the road into the field; they stop
class Ruts extends Thing {
  constructor(m, def) {
    super(m, def);
    const a = m.local(def.from), b = m.local(def.at);
    const d = b.clone().sub(a).setY(0); const L = d.length(); d.normalize(); const side = V(-d.z, 0, d.x);
    const n = Math.max(2, Math.ceil(L / 2.5)), pos = [], idx = [];
    for (const off of [-0.75, 0.75]) {
      const base = pos.length / 3;
      for (let i = 0; i <= n; i++) {
        const c = a.clone().addScaledVector(d, (L * i) / n).addScaledVector(side, off);
        const wob = Math.sin(i * 0.7) * 0.05; const w = 0.09 * (i === n ? 0.6 : 1);
        for (const sgn of [-1, 1]) { const q = c.clone().addScaledVector(side, wob + sgn * w); q.y = (m.ground(q) ?? 0) + 0.025; pos.push(q.x, q.y, q.z); }
        if (i < n) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ color: 0x46341f, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(geo, mat); mesh.name = 'mystery_ruts'; mesh.frustumCulled = false;
    this.end = b.setY(m.ground(b) ?? 0); this.add(mesh);
  }
  target() { return this.end; }
  step() { if (this.heroD(this.end) < this.def.near) { this.m.find(this.def); this.leaving = true; this.m.drop(this.def.id); } }
  info() { return { d: +this.heroD(this.end).toFixed(1) }; }
}

const KINDS = { lamp: Lamp, prints: Prints, well: Well, deer: Deer, wheel: Wheel, figure: Figure, drum: Drum, ruts: Ruts };

// ================================================================ small meshes and textures
let glow = null, puff = null;
function glowTex() {
  if (glow) return glow;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.25, 'rgba(255,200,110,0.75)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); glow = new THREE.CanvasTexture(c); glow.userData.shared = true; return glow;
}
function puffTex() {
  if (puff) return puff;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,0.8)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); puff = new THREE.CanvasTexture(c); puff.userData.shared = true; return puff;
}
const put = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => { geo.rotateX(rx); geo.rotateY(ry); geo.rotateZ(rz); geo.translate(x, y, z); return geo; };
// a bare foot lying flat (sole and five toes), heel at the origin, toes toward +z; ~0.25 m long
function footGeometry() {
  const P = [put(new THREE.CircleGeometry(0.045, 8).scale(1, 1.25, 1), 0, 0, 0.05, -Math.PI / 2), put(new THREE.CircleGeometry(0.052, 8).scale(1, 1.4, 1), 0.005, 0, 0.14, -Math.PI / 2)];
  [[-0.035, 0.215, 0.017], [-0.012, 0.225, 0.014], [0.01, 0.225, 0.013], [0.03, 0.218, 0.012], [0.047, 0.205, 0.011]].forEach(([x, z, r]) => P.push(put(new THREE.CircleGeometry(r, 6), x, 0, z, -Math.PI / 2)));
  return mergeGeometries(P, false);
}
// the white deer: body, neck and head (the neck a group so it can graze), thin legs, small antlers; pale, a little bright
function deerMesh() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.85, emissive: 0x2a2a2a });
  const g = new THREE.Group();
  const body = [put(new THREE.SphereGeometry(0.32, 10, 8).scale(1, 0.95, 2.1), 0, 1.0, 0)];
  for (const [x, z] of [[-0.15, 0.48], [0.15, 0.48], [-0.15, -0.48], [0.15, -0.48]]) body.push(put(new THREE.CylinderGeometry(0.035, 0.028, 0.9, 5), x, 0.47, z));
  body.push(put(new THREE.ConeGeometry(0.06, 0.18, 5), 0, 1.08, -0.7, -2.3));                  // the tail
  g.add(new THREE.Mesh(mergeGeometries(body, false), mat));
  const neck = new THREE.Group(); neck.position.set(0, 1.12, 0.55);
  const nk = [put(new THREE.CylinderGeometry(0.08, 0.12, 0.6, 6), 0, 0.26, 0.08, 0.45), put(new THREE.ConeGeometry(0.1, 0.36, 6), 0, 0.55, 0.32, 1.9),
    put(new THREE.ConeGeometry(0.04, 0.14, 4), -0.08, 0.64, 0.2, 0, 0, 0.6), put(new THREE.ConeGeometry(0.04, 0.14, 4), 0.08, 0.64, 0.2, 0, 0, -0.6)];
  for (const s of [-1, 1]) { nk.push(put(new THREE.CylinderGeometry(0.012, 0.018, 0.34, 4), s * 0.07, 0.8, 0.18, -0.2, 0, -s * 0.35)); nk.push(put(new THREE.CylinderGeometry(0.01, 0.012, 0.14, 4), s * 0.12, 0.88, 0.25, 0.7, 0, -s * 0.2)); }
  neck.add(new THREE.Mesh(mergeGeometries(nk, false), mat)); g.add(neck);
  g.userData.neck = neck;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.material = mat.clone(); } });
  return g;
}
// an old chariot wheel: rim, twelve spokes, hub; dark weathered wood
function wheelMesh() {
  const P = [new THREE.TorusGeometry(0.62, 0.05, 6, 24)];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; P.push(put(new THREE.CylinderGeometry(0.018, 0.024, 0.6, 4), Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0, 0, 0, a - Math.PI / 2)); }
  P.push(put(new THREE.CylinderGeometry(0.09, 0.11, 0.26, 8), 0, 0, 0, Math.PI / 2));
  const m = new THREE.Mesh(mergeGeometries(P.map((g) => g.index ? g.toNonIndexed() : g), false), new THREE.MeshStandardMaterial({ color: 0x4a3722, roughness: 0.95 }));
  m.name = 'mystery_wheel'; m.castShadow = !RQ.phone; m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m); return g;
}
// a dark standing shape: a robe, a shawl over the head; seen against the dusk sky
function figureMesh() {
  const P = [put(new THREE.CylinderGeometry(0.2, 0.3, 1.35, 8), 0, 0.68, 0), put(new THREE.SphereGeometry(0.13, 8, 6), 0, 1.5, 0.02), put(new THREE.CylinderGeometry(0.17, 0.26, 0.55, 8, 1, true), 0, 1.33, -0.01),
    put(new THREE.SphereGeometry(0.16, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, 1.5, -0.01)];
  const m = new THREE.Mesh(mergeGeometries(P.map((g) => g.index ? g.toNonIndexed() : g), false), new THREE.MeshBasicMaterial({ color: 0x17120e, side: THREE.DoubleSide }));
  m.name = 'mystery_figure';
  const g = new THREE.Group(); g.add(m); return g;
}
