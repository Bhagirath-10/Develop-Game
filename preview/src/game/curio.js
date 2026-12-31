// Curiosities (docs/design/18-gta-research.md CU4, CU5, CU8): things a curious player finds in the built towns.
//  - CU4  27 star stones, one for each nakshatra, at fair places (a well, a shrine, a gate's arch, a wall walk, a tower
//         gallery, the river steps); they glint at dusk and at night.  Each nine found gives a small gift (money and
//         things for the satchel); all 27 draw a rough circle round the Moon's stone on the Ganga, which tells its lore
//         (the stars are Daksha's daughters, the Moon's wives; the Kurus are the Moon's children) and gives gold.
//  - CU5  animals that lead to secrets: a stray dog, a white crow, a kingfisher.  Come near and it leads; it waits when
//         the hero falls behind and goes back to its place when he leaves it.  At the end a thing is hidden: money, a
//         thing for the satchel, a rumour (echoes.js) or the circles of star stones near by.
//  - CU8  high places: a ladder up a gate's wall or a corner tower.  At the top the camera pans slowly over the land and up
//         to three rough circles (star stones, animals) appear, the nearest rumour of the town, and the other high places.
//         No full map reveal.
// Kept in the save as the flag 'curio' (a JSON string; game.flags go into every save and a new game clears them).
// Cheap: one instanced mesh for the stones and one points cloud for their glint (only those within 160 m), three small
// animals at most, a ladder mesh per high place near the hero, a step every 0.25 s; the raycasts only when a thing is
// placed (cached per tile).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RQ } from '../render/quality.js';
import { audio } from '../audio/audio.js';
import { spoken } from '../audio/spoken.js';      // (a line stands until its voice is through)
import { registerBlipKind } from '../ui/radar_kinds.js';
import { cw, nakName, installCurioWords } from './curio_words.js';
import { STONES, GROUP_GIFT, CLIMBS, ANIMALS, SECRET } from './curio_spots.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(1, 1, 1), _e = new THREE.Euler();
const DOWN = V(0, -1, 0);
const PLAIN = new THREE.Color(1, 1, 1), MOON = new THREE.Color(1.7, 1.7, 1.85);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hashStr = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const SHOW_M = 160;          // stones drawn within this of the hero
const TAKE_M = 1.5;          // reach of the hands (and 1.4 m up or down)
const CLIMB_M = 1.4;         // the ladder's foot, the top
const FLAG = 'curio';

registerBlipKind('view', { shape: 'disc', color: '#b07a2c', glyph: 'roof', size: 10, edge: false, label: { en: 'High place', hi: 'ऊँचा स्थान' } });

// the Chronicle's Secrets card (medals_ui.js) from the flag of the game or of a save: { title, rows: [[name, value, data-ui]] }
export function curioCard(flag, lang) {
  let st = null; try { st = flag ? JSON.parse(flag) : null; } catch { st = null; }
  const n = Curio.prototype.numbers.call(null, st && st.ver === 1 ? { ...fresh(), ...st } : fresh());
  return { title: cw(lang, 'curio'), rows: [[cw(lang, 'c_stones'), `${n.stones} / ${n.stones_max}`, 'chron_stones'], [cw(lang, 'c_animals'), `${n.animals} / ${n.animals_max}`, 'chron_animals'],
    [cw(lang, 'c_views'), `${n.views} / ${n.views_max}`, 'chron_views'], [cw(lang, 'c_secret'), cw(lang, n.secret ? 'c_yes' : 'c_no'), 'chron_secret']] };
}

export function attachCurio(g, h, opts = {}) {
  installCurioWords();
  const c = new Curio(g, h, opts); g.curio = c; return c;
}

export class Curio {
  constructor(g, h, opts) {
    this.g = g; this.h = h || null; this.world = opts.world || g.world; this.state = opts.state || (h && h.state);
    this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    this.rayAll = new THREE.Raycaster();
    this.st = fresh(); this.str = null; this.acc = 0; this.t = 0;
    this.yCache = new Map();          // key -> { y, tile } once its tile is in
    this.near = null;                 // { act, kind, i } what the context button does here
    this.pan = null; this.lore = null; this.log = [];
    this.animals = new Map();         // id -> the live animal
    this.ladders = new Map();         // climb id -> mesh
    this.group = new THREE.Group(); this.group.name = 'curio'; this.world.root.add(this.group);
    this.origin = { ...this.world.origin };
    // the animals stay home under a test driver (as the random events do) unless ?curio=1 or the test turns them on
    this.animalsOn = !navigator.webdriver || (g.params && g.params.get && g.params.get('curio') === '1');
    this.pace = 1;                    // the animals' speed factor (a test hook)
    this.makeStones();
    g.bus.on('MissionStarted', () => this.dropAnimals());
  }
  lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  w(k, o) { return cw(this.lang(), k, o); }

  // ---------------------------------------------------------------- the state (the flag 'curio' of the save)
  sync() {
    const f = this.g.flags.get(FLAG) ?? null;
    if (f === this.str) return;
    this.str = f; this.st = fresh();
    if (f) try { const j = JSON.parse(f); if (j && j.ver === 1) Object.assign(this.st, j); } catch { /* a broken flag: start again */ }
    this.dropAnimals(); this.markAll();
  }
  write() { this.str = JSON.stringify(this.st); this.g.flags.set(FLAG, this.str); }
  found(i) { return this.st.s.includes(i); }
  count() { return this.st.s.length; }

  // ---------------------------------------------------------------- where things are (km -> the scene)
  local(km, y = 0) { return this.world.toLocal(km[0], km[1], y); }
  tileOf(km) { return this.world.tileAt(km[0], km[1]); }
  solids(e) { return [e.ground, e.collider].filter(Boolean); }
  // the first surface under p (scene) from fromY down: { y, ny } (ny: the normal's up part)
  surface(p, fromY, objs) {
    this.ray.set(_a.set(p.x, fromY, p.z), DOWN); this.ray.far = fromY + 200;
    const hit = this.ray.intersectObjects(objs, false)[0];
    if (!hit) return null;
    const ny = hit.face ? _b.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).y : 1;
    return { y: hit.point.y, ny };
  }
  // the height a spot stands at (cached per tile): see curio_spots.js for y
  spotY(key, km, how) {
    const e = this.tileOf(km); if (!e) return null;
    const c = this.yCache.get(key); if (c && c.tile === e) return c.y;
    const p = this.local(km); const ground = this.world.heightAt(p, false); if (ground === null) return null;
    let y = ground;
    if (how === 'top') { const s = this.surface(p, 400, this.solids(e)); y = s ? s.y : ground; }
    else if (typeof how === 'number') {
      const from = ground + how;
      const s = this.surface(p, from, this.solids(e)); y = s ? s.y : ground;
    }
    this.yCache.set(key, { y, tile: e });
    return y;
  }
  // a high place's foot and top heights (null while its tile is not in)
  climbY(cl) { if (cl.town) return { bY: cl.bY, tY: cl.tY }; return { bY: this.spotY('base:' + cl.id, cl.base, 'ground'), tY: this.spotY('top:' + cl.id, cl.top, cl.y || 'top') }; }
  heroKm() { return this.world.toWorldKm(this.state.pos); }
  distKm(km) { const me = this.heroKm(); return Math.hypot(me.x - km[0], me.y - km[1]) * 1000; }

  // ---------------------------------------------------------------- the stones: one instanced mesh, the glint as points
  makeStones() {
    const geo = stoneGeometry();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.15, name: 'curio_stone' });
    this.inst = new THREE.InstancedMesh(geo, mat, STONES.length + 1);
    for (let k = 0; k <= STONES.length; k++) this.inst.setColorAt(k, PLAIN);
    this.inst.count = 0; this.inst.frustumCulled = false; this.inst.castShadow = !RQ.phone; this.inst.receiveShadow = true; this.inst.name = 'star_stones';
    this.group.add(this.inst);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((STONES.length + 1) * 3), 3));
    this.glintMat = new THREE.PointsMaterial({ size: 0.95, map: glintTexture(), color: 0xffe2a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false });
    this.glint = new THREE.Points(pg, this.glintMat); this.glint.frustumCulled = false; this.glint.name = 'star_glint'; this.glint.renderOrder = 5;
    pg.setDrawRange(0, 0);
    this.group.add(this.glint);
    this.shown = [];                  // [{ i, pos }] the stones drawn now (and the Moon's stone as i = 27)
  }
  placeStones() {
    const me = this.state.pos; this.shown = [];
    const add = (i, km, how, rot, key) => {
      if (!this.tileOf(km)) return;
      const p = this.local(km); if (Math.hypot(p.x - me.x, p.z - me.z) > SHOW_M) return;
      const y = this.spotY(key, km, how); if (y === null) return;
      p.y = y; this.shown.push({ i, pos: p, rot });
    };
    STONES.forEach((s, i) => { if (!this.found(i)) add(i, s.at, s.y, s.rot || 0, 's' + i); });
    if (this.st.x === 1) add(27, SECRET.at, 'ground', 0, 'secret');
    const pa = this.glint.geometry.attributes.position;
    this.shown.forEach((s, k) => {
      const big = s.i === 27 ? 2.6 : 1;
      _q.setFromEuler(_e.set(0, s.rot, 0)); _s.set(big, big, big);
      this.inst.setMatrixAt(k, _m.compose(s.pos, _q, _s));
      this.inst.setColorAt(k, s.i === 27 ? MOON : PLAIN);         // the Moon's stone: pale, three times the size
      pa.setXYZ(k, s.pos.x, s.pos.y + 0.3 * big, s.pos.z);
    });
    this.inst.count = this.shown.length; this.inst.instanceMatrix.needsUpdate = true; if (this.inst.instanceColor) this.inst.instanceColor.needsUpdate = true;
    pa.needsUpdate = true; this.glint.geometry.setDrawRange(0, this.shown.length);
  }
  // the glint: at dusk strong, at night faint, by day none (a slow twinkle)
  glintNow() {
    const hr = this.g.hour ?? 12;
    const dusk = hr >= 17 && hr < 20.5 ? 1 : hr >= 20.5 || hr < 5 ? 0.45 : hr >= 5 && hr < 6.5 ? 0.35 : 0;
    return dusk * (0.6 + 0.4 * Math.sin(this.t * 3.1));
  }

  // ---------------------------------------------------------------- ladders (the high places)
  ladderFor(cl) {
    if (this.ladders.has(cl.id)) return this.ladders.get(cl.id);
    const { bY, tY } = this.climbY(cl);
    if (bY === null || tY === null) return null;
    const a = this.local(cl.base, bY);
    // the ladder leans from its foot to the top's edge (a little over the floor up there)
    const top = this.local(cl.edge || cl.top, tY + 0.9);
    const m = ladderMesh(a, top); this.group.add(m); this.ladders.set(cl.id, m);
    return m;
  }
  placeLadders() {
    const me = this.state.pos;
    for (const cl of CLIMBS) {
      const near = this.tileOf(cl.base) && this.distKm(cl.base) < 260;
      const m = this.ladders.get(cl.id);
      if (near && !m) this.ladderFor(cl);
      else if (!near && m) { this.group.remove(m); m.geometry.dispose(); this.ladders.delete(cl.id); }
    }
    void me;
  }

  // ---------------------------------------------------------------- every frame (hero.js update)
  update(dt) {
    const g = this.g, h = this.h; if (!h) return;
    this.t += dt;
    // the floating origin moved: everything is placed again
    const o = this.world.origin; if (o.x !== this.origin.x || o.y !== this.origin.y) { this.origin = { ...o }; this.yCache.clear(); for (const m of this.ladders.values()) { this.group.remove(m); m.geometry.dispose(); } this.ladders.clear(); this.dropAnimals(); this.acc = 1; }
    this.glintMat.opacity = this.glintNow(); this.glint.visible = this.glintMat.opacity > 0.002;
    this.tickPan(dt); this.tickLore(dt);
    for (const a of this.animals.values()) a.frame(dt);
    this.acc += dt; if (this.acc < 0.25) return;
    const s = this.acc; this.acc = 0;
    this.sync();
    this.placeStones(); this.placeLadders();
    const free = this.animalsOn && !(g.runner.state === 'stage') && !g.inputLocked() && !(h.c.ui && h.c.ui.mode !== 'play');
    this.tickAnimals(s, free);
    this.near = this.findNear();
  }

  // what the context button does here: take a stone, climb, go down, open a cache, read the Moon's stone
  findNear() {
    const h = this.h, me = this.state.pos; if (h.mount.riding || h.mount.driving || h.moves.action || h.moves.swim) return null;
    let best = null, bd = 99;
    const at = (p, r, o) => { const d = Math.hypot(p.x - me.x, p.z - me.z); if (d < r && Math.abs(p.y - me.y) < 1.4 && d < bd) { bd = d; best = o; } };
    for (const s of this.shown) at(s.pos, s.i === 27 ? 3 : TAKE_M, s.i === 27 ? { act: 'read_stone', i: 27 } : { act: 'take_stone', i: s.i });
    for (const cl of CLIMBS) {
      if (!this.ladders.has(cl.id)) continue;
      const { bY, tY } = this.climbY(cl);
      at(this.local(cl.base, bY), CLIMB_M, { act: 'climb_up', climb: cl });
      at(this.local(cl.top, tY), CLIMB_M + 0.6, { act: 'climb_down', climb: cl });
    }
    for (const cl of this.more || []) { at(this.local(cl.base, cl.bY), CLIMB_M, { act: 'climb_up', climb: cl }); at(this.local(cl.top, cl.tY), CLIMB_M, { act: 'climb_down', climb: cl }); }          // (Hastinapura's roofs and towers: roof_way.js)
    for (const a of this.animals.values()) if (a.cache && !a.opened) at(a.cache.position, 1.8, { act: 'open_cache', animal: a });
    return best;
  }
  contextAction() { return this.near ? this.near.act : null; }
  contextPress() {
    const n = this.near; if (!n) return false;
    this.near = null;                 // (found again at the next step)
    if (n.act === 'take_stone') return this.take(n.i);
    if (n.act === 'climb_up') return this.climb(n.climb, true);
    if (n.act === 'climb_down') return this.climb(n.climb, false);
    if (n.act === 'open_cache') return this.openCache(n.animal);
    if (n.act === 'read_stone') return this.readSecret();
    return false;
  }

  // ---------------------------------------------------------------- CU4: taking a stone, the nines, the 27
  take(i) {
    const g = this.g; if (this.found(i) || !STONES[i]) return false;
    this.st.s.push(i); this.st.s.sort((a, b) => a - b);
    this.clearCircle('s' + i);
    const n = this.count();
    g.hud.toast(this.w('stone_got', { name: nakName(i, this.lang()), n }), 2.5);
    try { audio.ui('pickup'); } catch { /* no sound yet */ }
    this.log.push('stone ' + i);
    g.bus.emit('CurioFound', { kind: 'stone', i, n });
    // a nine done: its gift
    const grp = Math.floor(i / 9);
    if (!this.st.g.includes(grp) && STONES.every((_, k) => Math.floor(k / 9) !== grp || this.found(k))) {
      this.st.g.push(grp); const gift = GROUP_GIFT[grp];
      const name = this.w('group_name')[grp];
      g.hud.consequence(`<b>✦</b> ${esc(this.w('group_done', { group: name }))} — ${esc(this.w('group_gift')[grp])}`, 'good', 7);
      this.give(gift, 'star stones');
      try { audio.ui('objective'); } catch { /* */ }
      g.bus.emit('CurioFound', { kind: 'group', group: grp });
    }
    if (n === STONES.length && !this.st.x) { this.st.x = 1; this.circleSecret(); g.hud.consequence(`<b>?</b> ${esc(this.w('all_done'))}`, 'info', 9); }
    this.write(); this.placeStones();
    return true;
  }
  give(gift, why) {
    const g = this.g, h = this.h; if (!gift) return;
    if (gift.money) { if (g.purse) g.purse.earn(gift.money, why); else g.money += gift.money; }
    for (const [id, k] of Object.entries(gift.items || {})) { if (h) h.satchel.give(id, k); else g.items.set(id, (g.items.get(id) || 0) + k); }
    if (gift.items && g.onItems) g.onItems();
    if (gift.dharma && h) h.addDharma(gift.dharma, 'listened');
  }
  circleSecret() { this.st.c.secret = { x: SECRET.at[0] + 0.035, y: SECRET.at[1] - 0.025, r: SECRET.r, note: 'note_secret' }; this.markAll(); }
  readSecret() {
    if (this.st.x !== 1) return false;
    this.st.x = 2; this.clearCircle('secret'); this.write();
    this.lore = { lines: this.w('secret_lore'), k: -1, left: 0 };
    this.give(SECRET.gift, 'listened');
    this.g.hud.consequence(`<b>☾</b> ${esc(this.w('secret_found'))}`, 'good', 8);
    try { audio.ui('passed'); } catch { /* */ }
    this.g.bus.emit('CurioFound', { kind: 'secret' });
    this.placeStones();
    return true;
  }
  tickLore(dt) {
    const L = this.lore; if (!L) return;
    if ((L.left -= dt) > 0 || spoken.holds()) return;
    L.k++;
    if (L.k >= L.lines.length) { const s = this.g.hud.render.sub; if (s && s.info && s.info.kind === 'curio') this.g.hud.showSubtitle(null, null); this.lore = null; return; }
    this.g.hud.showSubtitle('narrator', L.lines[L.k], 0, { kind: 'curio' }); L.left = 4.2;
  }

  // ---------------------------------------------------------------- the map: rough circles and high places
  markAll() {
    const hud = this.g.hud;
    for (const id of [...hud.blips.keys()]) if (id.startsWith('curio:')) hud.clearBlip(id);
    for (const [k, c] of Object.entries(this.st.c)) hud.setBlip('curio:' + k, { pos: { x: c.x, y: c.y }, kind: 'rumour', area: c.r, seen: false, note: this.w(c.note) });
    for (const cl of CLIMBS) if (this.st.k[cl.id]) hud.setBlip('curio:view:' + cl.id, { pos: { x: cl.base[0], y: cl.base[1] }, kind: 'view', color: this.st.up[cl.id] ? '#7a5a2a' : undefined });
  }
  circle(key, km, r, note) {
    const hs = hashStr(key); const ang = ((hs >> 5) % 360) * Math.PI / 180; const off = (r * (0.2 + ((hs >> 3) % 30) / 100)) / 1000;
    this.st.c[key] = { x: +(km[0] + Math.cos(ang) * off).toFixed(5), y: +(km[1] + Math.sin(ang) * off).toFixed(5), r, note };
  }
  clearCircle(key) { if (this.st.c[key]) { delete this.st.c[key]; this.g.hud.clearBlip('curio:' + key); } }

  // ---------------------------------------------------------------- CU8: climbing, the pan and what is seen
  climb(cl, up) {
    const h = this.h, mv = h.moves; if (mv.action) return false;
    const { bY, tY } = this.climbY(cl);
    if (bY === null || tY === null) return false;
    const base = this.local(cl.base, bY), top = this.local(cl.top, tY);
    const from = this.state.pos.clone(), dir = (up ? top.clone().sub(base) : base.clone().sub(top)).setY(0).normalize();
    const rise = Math.abs(tY - bY);
    // the hero's own climb / vault action (moves.js runAction), slower for a ladder: up the rungs, then onto the top
    if (up) mv.action = { kind: 'climb', t: 0, dur: Math.max(1.6, rise * 0.22), from, to: top, top: tY, dir };
    else mv.action = { kind: 'vault', t: 0, dur: Math.max(1.2, rise * 0.16), from, to: base, top: from.y, dir };
    this.state.yaw = Math.atan2(dir.x, dir.z); this.state.speed = 0; mv.crouch = false; mv.air = false; mv.vy = 0; mv.mode = mv.action.kind;
    if (h.onAction) h.onAction('climb');
    this.log.push((up ? 'up ' : 'down ') + cl.id);
    if (up) { this.climbing = cl; this.climbT = mv.action.dur; } else { this.climbing = null; this.endPan(); }
    return true;
  }
  // when the climb is done: the view (pan, marks)
  tickPan(dt) {
    if (this.climbing && this.climbT != null) {
      this.climbT -= dt;
      if (this.climbT <= 0 && !this.h.moves.action) { const cl = this.climbing; this.climbT = null; this.arrived(cl); }
    }
    const P = this.pan; if (!P) return;
    const s = this.state; P.t += dt; const k = Math.min(1, P.t / P.dur);
    const e = k < 0.15 ? k / 0.15 : k > 0.85 ? (1 - k) / 0.15 : 1;          // ease in and out
    s.camFar = 1 + 1.6 * e; s.camPitch = P.pitch0 + (-0.1 - P.pitch0) * e;
    s.camYaw = P.yaw0 + P.sweep * smooth(k);
    if (k >= 1) this.endPan();
  }
  endPan() { if (!this.pan) return; const s = this.state; s.camFar = undefined; s.camPitch = this.pan.pitch0; this.pan = null; }
  arrived(cl) {
    const g = this.g, first = !this.st.up[cl.id];
    if (cl.town && !cl.view) return; if (!cl.town) { this.st.up[cl.id] = 1; this.st.k[cl.id] = 1; }          // (the town's own ladders are not among the high places that are counted)
    if (!cl.view) { this.write(); return; }
    const marks = this.reveal(cl);
    this.write(); this.markAll();
    if (cl.town) { if (cl.seen && !marks.length) return; cl.seen = true; }          // (up the same tower again: he goes about freely, nothing is said)
    g.hud.consequence(`<b>◭</b> ${esc(this.w('view_top'))}${marks.length ? ' — ' + esc(this.w('view_marks', { n: marks.length })) : ''}`, 'info', 6);
    if (!marks.length && !first) g.hud.toast(this.w('view_none'), 2);
    // the pan: from where he looks, slowly round toward the new marks (or a half turn over the land)
    const s = this.state; const me = this.heroKm();
    let sweep = Math.PI * 0.9;
    if (marks.length) {
      const c = marks.reduce((o, m) => ({ x: o.x + m.x / marks.length, y: o.y + m.y / marks.length }), { x: 0, y: 0 });
      const want = Math.atan2(c.x - me.x, -(c.y - me.y));                    // three.js: +x east, +z south
      let d = want - s.camYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      sweep = d + Math.sign(d || 1) * 0.6;
    }
    this.pan = { t: 0, dur: 4.2, yaw0: s.camYaw, pitch0: s.camPitch, sweep };
    g.bus.emit('CurioFound', { kind: 'view', id: cl.id, marks: marks.length });
  }
  // up to three new rough circles (star stones, animals not followed), the nearest rumour, the high places near
  reveal(cl) {
    const at = cl.top, out = [];
    const near = (km, m) => Math.hypot(km[0] - at[0], km[1] - at[1]) * 1000 < m;
    const st = STONES.map((s, i) => ({ i, s, d: Math.hypot(s.at[0] - at[0], s.at[1] - at[1]) })).filter((x) => !this.found(x.i) && !this.st.c['s' + x.i] && x.d * 1000 < 420).sort((a, b) => a.d - b.d);
    for (const x of st.slice(0, 2)) { this.circle('s' + x.i, x.s.at, 40, 'note_stone'); out.push({ x: x.s.at[0], y: x.s.at[1] }); }
    for (const a of ANIMALS) {
      if (out.length >= 3) break;
      if (this.st.a[a.id] || this.st.c['a_' + a.id] || !near(a.path[0], 900)) continue;
      this.circle('a_' + a.id, a.path[0], 70, 'note_' + a.kind); out.push({ x: a.path[0][0], y: a.path[0][1] });
    }
    for (const x of st.slice(2)) { if (out.length >= 3) break; this.circle('s' + x.i, x.s.at, 40, 'note_stone'); out.push({ x: x.s.at[0], y: x.s.at[1] }); }
    for (const o of CLIMBS) if (o.id !== cl.id && !this.st.k[o.id] && near(o.base, 1600)) this.st.k[o.id] = 1;
    // the town's own talk: the nearest rumour not told yet (echoes.js), when none is open
    const e = this.g.echoes;
    if (e && !e.st.rumour) { try { const r = e.offerRumour(); if (r && e.st.rumour) out.push({ x: e.st.rumour.cx, y: e.st.rumour.cy, rumour: r.id }); } catch { /* no rumour here */ } }
    return out;
  }

  // ---------------------------------------------------------------- CU5: the animals
  tickAnimals(s, free) {
    const hr = this.g.hour ?? 12;
    for (const def of ANIMALS) {
      let a = this.animals.get(def.id);
      if (this.st.a[def.id]) { if (a && a.gone) this.dropAnimal(def.id); continue; }
      const out = hr >= def.hours[0] && hr < def.hours[1];
      const ref = a ? a.km() : def.path[0];
      const d = this.distKm(ref);
      if (!a) { if (free && out && d < 140 && this.tileOf(def.path[0])) { a = new Animal(this, def); if (a.ok) this.animals.set(def.id, a); } continue; }
      if (d > 220 || !free) { this.dropAnimal(def.id); continue; }
      a.step(s);
    }
  }
  dropAnimal(id) { const a = this.animals.get(id); if (a) { a.dispose(); this.animals.delete(id); } }
  dropAnimals() { for (const id of [...this.animals.keys()]) this.dropAnimal(id); }
  openCache(a) {
    const g = this.g, def = a.def; if (a.opened) return false;
    a.opened = true; this.st.a[def.id] = 1; this.clearCircle('a_' + def.id);
    const gift = def.gift || {};
    this.give(gift, 'found');
    g.hud.consequence(`<b>✦</b> ${esc(this.w('gift_' + def.kind))}`, 'good', 7);
    try { audio.ui('pickup'); } catch { /* */ }
    let marks = 0;
    if (gift.rumour && g.echoes && !g.echoes.st.rumour) { try { g.echoes.offerRumour(); } catch { /* */ } }
    if (gift.reveal) {
      const at = def.path[def.path.length - 1];
      const st = STONES.map((x, i) => ({ i, x, d: Math.hypot(x.at[0] - at[0], x.at[1] - at[1]) })).filter((x) => !this.found(x.i) && !this.st.c['s' + x.i]).sort((p, q) => p.d - q.d).slice(0, 3);
      for (const x of st) { this.circle('s' + x.i, x.x.at, 40, 'note_stone'); marks++; }
    }
    this.write(); this.markAll();
    a.leave();
    this.log.push('cache ' + def.id);
    g.bus.emit('CurioFound', { kind: 'animal', id: def.id, marks });
    return true;
  }

  // ---------------------------------------------------------------- the Chronicle's lines (medals_ui.js)
  numbers(st = this.st) {
    return { stones: st.s.length, stones_max: STONES.length, animals: Object.keys(st.a).length, animals_max: ANIMALS.length,
      views: Object.keys(st.up).filter((k) => CLIMBS.find((c) => c.id === k && c.view)).length, views_max: CLIMBS.filter((c) => c.view).length, secret: st.x === 2 };
  }

  // ---------------------------------------------------------------- checks (test_curio.mjs): on the floor, not inside
  // a solid, not floating; and the probe of a place
  audit() {
    const out = [];
    const check = (key, km, y, what) => {
      const e = this.tileOf(km); if (!e) { out.push({ key, what, loaded: false }); return; }
      const p = this.local(km, y);
      const s = this.surface(p, y + 0.3, this.solids(e));
      const floorGap = s ? +(y - s.y).toFixed(3) : null;
      out.push({ key, what, loaded: true, y: +y.toFixed(2), ground: +(this.world.heightAt(p, false) ?? NaN).toFixed(2), floorGap, flat: s ? +s.ny.toFixed(2) : null, inside: this.inside(e, p.clone().setY(y + 0.15)), headroom: this.headroom(e, p, y), prop: this.propAt(e, p, y), tree: this.treeNear(e, p), water: y < 0.75 });
    };
    STONES.forEach((s, i) => { const y = this.spotY('s' + i, s.at, s.y); if (y !== null) check('s' + i, s.at, y, s.where); else out.push({ key: 's' + i, what: s.where, loaded: !!this.tileOf(s.at) }); });
    for (const cl of CLIMBS) {
      const { bY, tY } = this.climbY(cl);
      if (bY !== null) check('base:' + cl.id, cl.base, bY, 'ladder foot'); else out.push({ key: 'base:' + cl.id, loaded: false });
      if (tY !== null) check('top:' + cl.id, cl.top, tY, 'top'); else out.push({ key: 'top:' + cl.id, loaded: false });
      if (bY !== null && tY !== null) out.push({ key: 'rise:' + cl.id, rise: +(tY - bY).toFixed(2), ladderClear: this.ladderClear(cl, bY, tY) });
    }
    if (this.tileOf(SECRET.at)) { const y = this.spotY('secret', SECRET.at, 'ground'); check('secret', SECRET.at, y, 'secret'); }
    for (const def of ANIMALS) def.path.forEach((pt, k) => {
      if (!this.tileOf(pt)) { out.push({ key: `${def.id}${k}`, loaded: false }); return; }
      const y = this.spotY(`${def.id}${k}`, pt, pt[2] || 'ground'); check(`${def.id}${k}`, pt, y, def.kind);
      if (def.kind === 'dog' && k > 0) out[out.length - 1].walk = this.walkClear(def.path[k - 1], pt);
    });
    return out;
  }
  // inside a solid: from the point, the first surface in most directions is a back face
  inside(e, p) {
    if (!e.collider) return false;
    const mat = e.collider.material, side = mat.side; mat.side = THREE.DoubleSide;
    let back = 0;
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0.7, 0.7, 0]]) {
      _c.set(...d).normalize(); this.rayAll.set(p, _c); this.rayAll.far = 40; this.rayAll.firstHitOnly = true;
      const hit = this.rayAll.intersectObject(e.collider, false)[0];
      if (hit && hit.face && _b.copy(hit.face.normal).transformDirection(e.collider.matrixWorld).dot(_c) > 0) back++;
    }
    mat.side = side;
    return back >= 5;
  }
  // a street prop (pipeline/props.py: a well, a shrine, a trough) whose box the point is in (0.2 m round it), by name
  propAt(e, p, y) {
    const P = this.world.props; if (!P || !P.models) return null;
    const lx = p.x - e.group.position.x, ly = -(p.z - e.group.position.z);
    for (const t of e.place.life || []) {
      if (t.type !== 'prop' || (t.pos[0] - lx) ** 2 + (t.pos[1] - ly) ** 2 > 64) continue;
      const box = propBox(P, t.id); if (!box) continue;
      // the point in the prop's own frame (rot about up; three.js z = -north)
      const dx = lx - t.pos[0], dz = -(ly - t.pos[1]), c = Math.cos(-(t.rot || 0)), s = Math.sin(-(t.rot || 0));
      const qx = dx * c + dz * s, qz = -dx * s + dz * c, qy = y + 0.1 - (t.z ?? 0);
      if (qx > box.min.x - 0.2 && qx < box.max.x + 0.2 && qz > box.min.z - 0.2 && qz < box.max.z + 0.2 && qy < box.max.y + 0.1 && qy > box.min.y - 0.5) return t.id;
    }
    return null;
  }
  // a tree trunk within its radius and 0.3 m (main.js treeAt)
  treeNear(e, p) {
    const lx = p.x - e.group.position.x, ly = -(p.z - e.group.position.z);
    for (const t of e.place.trees || []) { const r = 0.3 + 0.25 * t.size + 0.3; if ((t.pos[0] - lx) ** 2 + (t.pos[1] - ly) ** 2 < r * r) return true; }
    return false;
  }
  // the room over a spot to the first solid above (both sides: the town's boxes have no bottom faces)
  headroom(e, p, y) {
    if (!e.collider) return 99;
    const mat = e.collider.material, side = mat.side; mat.side = THREE.DoubleSide;
    this.ray.set(_a.set(p.x, y + 0.05, p.z), _c.set(0, 1, 0)); this.ray.far = 50;
    const hit = this.ray.intersectObject(e.collider, false)[0];
    mat.side = side;
    return hit ? +(hit.distance + 0.05).toFixed(2) : 99;
  }
  // nothing solid along a dog's walk (knee height)
  walkClear(a, b) {
    const e = this.tileOf(b); if (!e || !e.collider) return true;
    const pa = this.local(a), pb = this.local(b);
    pa.y = (this.world.heightAt(pa, false) ?? 0) + 0.45; const dir = pb.clone().sub(pa).setY(0); const L = dir.length(); dir.normalize();
    this.ray.set(pa, dir); this.ray.far = L;
    const hit = this.ray.intersectObject(e.collider, false)[0];
    return hit ? +hit.distance.toFixed(1) : true;
  }
  // the ladder's line clear of solids (samples along it)
  ladderClear(cl, bY, tY) {
    const e = this.tileOf(cl.base); if (!e) return null;
    const a = this.local(cl.base, bY + 0.4), b = this.local(cl.edge || cl.top, tY + 0.9); let bad = 0;
    for (let k = 1; k < 10; k++) { const p = a.clone().lerp(b, k / 10); if (this.inside(e, p)) bad++; }
    return bad;
  }
  // heights over a box of the land (the probe used to choose the spots): [ground, top] per cell, as numbers
  probe(x0, y0, x1, y1, step = 2) {
    const nx = Math.round((x1 - x0) * 1000 / step), ny = Math.round((y1 - y0) * 1000 / step);
    const g = new Float32Array(nx * ny), t = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const km = [x0 + (i + 0.5) * step / 1000, y0 + (j + 0.5) * step / 1000]; const e = this.tileOf(km);
      if (!e) { g[j * nx + i] = NaN; t[j * nx + i] = NaN; continue; }
      const p = this.local(km); const gy = this.world.heightAt(p, false); const s = this.surface(p, 400, this.solids(e));
      g[j * nx + i] = gy ?? NaN; t[j * nx + i] = s ? s.y : NaN;
    }
    return { nx, ny, g: Array.from(g, (v) => Math.round(v * 100) / 100), t: Array.from(t, (v) => Math.round(v * 100) / 100) };
  }

  // ---------------------------------------------------------------- test hooks (window.__preview.curio)
  testApi() {
    const c = this;
    const scene = (p) => ({ x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) });
    return {
      state: () => { c.sync(); return { st: JSON.parse(JSON.stringify(c.st)), flag: c.g.flags.get(FLAG) ?? null, near: c.near ? { act: c.near.act, i: c.near.i ?? null, climb: c.near.climb ? c.near.climb.id : null } : null,
        shown: c.shown.map((s) => ({ i: s.i, ...scene(s.pos) })), glint: +c.glintMat.opacity.toFixed(2), ladders: [...c.ladders.keys()], pan: c.pan ? { t: +c.pan.t.toFixed(2), dur: c.pan.dur } : null,
        animals: [...c.animals.values()].map((a) => a.info()), blips: [...c.g.hud.blips.entries()].filter(([k]) => k.startsWith('curio:') || k === 'echo:rumour').map(([k, b]) => ({ id: k, kind: b.kind, area: b.area || 0, note: b.note || null })),
        numbers: c.numbers(), log: c.log.slice(-30), lore: c.lore ? c.lore.k : null, sub: c.g.hud.render.sub ? c.g.hud.render.sub.text : null, money: c.g.money, hour: c.g.hour }; },
      spots: () => ({ stones: STONES.map((s) => ({ at: s.at, y: s.y, where: s.where })), climbs: CLIMBS.map((x) => ({ ...x })), animals: ANIMALS.map((a) => ({ id: a.id, kind: a.kind, path: a.path, hours: a.hours })), secret: SECRET }),
      audit: () => c.audit(),
      probe: (x0, y0, x1, y1, step) => c.probe(x0, y0, x1, y1, step),
      // stand at a spot (km) on its floor; 'stone' i, 'base' / 'top' of a climb, an animal's path point
      standAt: (km, y) => { const p = c.local(km); const e = c.tileOf(km); if (!e) return false; const s = y != null ? c.surface(p, y + 0.5, c.solids(e)) : null; p.y = s ? s.y : c.world.heightAt(p, false); c.state.pos.copy(p); c.state.vy = 0; c.h.moves.air = false; c.h.moves.vy = 0; c.acc = 1; return scene(p); },
      stoneKm: (i) => STONES[i] && { at: STONES[i].at, y: c.spotY('s' + i, STONES[i].at, STONES[i].y) },
      climbKm: (id) => { const cl = CLIMBS.find((x) => x.id === id); return cl && { base: cl.base, top: cl.top, ...c.climbY(cl) }; },
      take: (i) => c.take(i), press: () => c.contextPress(), refresh: () => { c.acc = 1; c.update(0); return c.near ? c.near.act : null; },
      // found without walking there (the test's fast path for the 27), as a player who took them all
      grant: (list) => { for (const i of list) if (!c.found(i)) c.take(i); return c.count(); },
      reset: () => { c.g.flags.delete(FLAG); c.str = undefined; c.sync(); c.yCache.clear(); return true; },
      setHour: (hr) => { c.g.setHour(hr); return c.glintNow(); },
      pace: (v = 1) => { c.pace = v; return v; },
      animalsOn: (v = true) => { c.animalsOn = !!v; return c.animalsOn; },
      animal: (id) => { const a = c.animals.get(id); return a ? a.info() : null; },
      // stand `back` metres behind an animal (opposite the way it faces), on the ground
      near: (id, back = 6, side = 0) => { const a = c.animals.get(id); if (!a) return false; const p = a.pos.clone().add(V(-Math.sin(a.yaw) * back - Math.cos(a.yaw) * side, 0, -Math.cos(a.yaw) * back + Math.sin(a.yaw) * side)); const y = c.world.heightAt(p, false); if (y === null) return false; p.y = y; c.state.pos.copy(p); c.state.yaw = c.state.camYaw = a.yaw; c.h.moves.air = false; c.h.moves.vy = 0; return true; },
      toCache: (id) => { const a = c.animals.get(id); if (!a || !a.cache) return false; const p = a.cache.position.clone().add(V(0.9, 0, 0)); const y = c.world.heightAt(p, false); p.y = y ?? p.y; c.state.pos.copy(p); c.h.moves.air = false; c.h.moves.vy = 0; return true; },
      secretKm: () => ({ at: SECRET.at, y: c.spotY('secret', SECRET.at, 'ground') }),
      numbers: () => c.numbers(),
    };
  }
}
function fresh() { return { ver: 1, s: [], g: [], a: {}, up: {}, k: {}, c: {}, x: 0 }; }
// (the state's fields: s stones found, g nines rewarded, a animals followed, up high places climbed (by id), k high places
// known on the map, c open circles { key: { x, y, r, note } }, x the Moon's stone: 0 hidden, 1 circled, 2 found)
const smooth = (k) => k * k * (3 - 2 * k);

// ---------------------------------------------------------------- an animal that leads
class Animal {
  constructor(c, def) {
    this.c = c; this.def = def; this.i = 0; this.phase = 'wait'; this.wait = 0; this.lost = 0; this.opened = false; this.gone = false; this.cache = null; this.seen = false;
    this.fly = def.kind !== 'dog';
    const p0 = this.pointAt(0); if (!p0) { this.ok = false; return; }
    this.ok = true; this.pos = p0.clone(); this.from = p0.clone(); this.to = p0.clone(); this.t = 1; this.dur = 1; this.yaw = 0;
    this.obj = this.fly ? birdMesh(def.kind) : dogMesh(c.world);
    this.obj.position.copy(this.pos); c.group.add(this.obj);
    this.flap = 0; this.cryT = 2 + Math.random() * 3;
  }
  pointAt(k) {
    const pt = this.def.path[k]; if (!pt) return null;
    const y = this.c.spotY(`${this.def.id}${k}`, pt, pt[2] || 'ground'); if (y === null) return null;
    return this.c.local(pt, y);
  }
  km() { return this.c.world.toWorldKm(this.pos); }
  info() { return { id: this.def.id, kind: this.def.kind, phase: this.phase, i: this.i, n: this.def.path.length, x: +this.pos.x.toFixed(2), y: +this.pos.y.toFixed(2), z: +this.pos.z.toFixed(2), cache: !!this.cache, opened: this.opened, model: this.fly ? 'bird' : this.obj.userData.mixer ? 'built' : 'stand-in', meshes: (() => { let n = 0; this.obj.traverseVisible((o) => { if (o.isMesh) n++; }); return n; })() }; }
  // the logic step (0.25 s): notice the hero, lead on, wait, get lost
  step(s) {
    const c = this.c, me = c.state.pos; const d = Math.hypot(me.x - this.pos.x, me.z - this.pos.z);
    if (this.phase === 'leave') return;
    if (this.phase === 'wait' && d < 16) {
      this.phase = 'lead';
      if (!this.seen) { this.seen = true; c.g.hud.toast(c.w('seen_' + this.def.kind), 2.5); c.g.hud.showHint(c.w('follow'), 4, 'curio_follow'); }
      this.cry();
    }
    if (this.phase === 'lead') {
      if (this.t >= 1) {                       // at a point: on when he is near, else wait for him
        if (this.i >= this.def.path.length - 1) { this.arrive(); return; }
        if (d < 11) this.go(this.i + 1);
        else if ((this.cryT -= s) <= 0) { this.cryT = 4 + Math.random() * 3; this.cry(); }
      }
      // he went away: after 25 s far off it goes back to its place
      if (d > 70) { this.lost += s; if (this.lost > 25) this.reset(); } else this.lost = 0;
    }
    if (this.phase === 'there' && d > 90) { this.lost += s; if (this.lost > 40) this.reset(); }
  }
  go(k) {
    const p = this.pointAt(k); if (!p) return;
    this.i = k; this.from.copy(this.pos); this.to.copy(p);
    const L = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); this.dur = Math.max(0.6 / this.c.pace, L / (this.def.speed * this.c.pace)); this.t = 0;
    this.yaw = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); this.arc = this.fly ? Math.min(8, 1.5 + L * 0.12) : 0;
  }
  arrive() {
    const c = this.c; this.phase = 'there';
    const end = this.pos.clone();
    const m = cacheMesh(this.def.kind); m.position.copy(end).add(V(Math.sin(this.yaw) * 0.9, 0, Math.cos(this.yaw) * 0.9));
    const y = c.world.heightAt(m.position, false); if (y !== null && !this.fly) m.position.y = y; else if (y !== null) m.position.y = Math.max(y, end.y - 0.02);
    // (a bird ends on the ground by the thing: its last point is a ground point)
    c.group.add(m); this.cache = m;
    c.g.hud.toast(c.w('cache_here'), 2.5); this.cry();
  }
  leave() { this.phase = 'leave'; this.t = 0; this.from.copy(this.pos); this.to.copy(this.pos).add(V(Math.sin(this.yaw) * 30, this.fly ? 18 : 0, Math.cos(this.yaw) * 30)); this.dur = this.fly ? 4 : 10; this.arc = 0; setTimeout(() => { this.gone = true; }, 6000); }
  reset() { this.c.g.hud.toast(this.c.w(this.fly ? 'lost_bird' : 'lost_dog'), 2); this.phase = 'wait'; this.lost = 0; this.i = 0; const p = this.pointAt(0); if (p) { this.pos.copy(p); this.to.copy(p); this.t = 1; } if (this.cache) { this.c.group.remove(this.cache); this.cache = null; } }
  cry() { try { audio.play(this.def.kind === 'dog' ? 'bark' : this.def.kind === 'crow' ? 'crow' : 'sparrow', { pos: this.pos.clone().add(V(0, 0.5, 0)), gain: 0.5, ref: 5, prio: 1, rate: this.def.kind === 'kingfisher' ? 1.6 : 1 }); } catch { /* no sound yet */ } }
  // every frame: move along the leg (a flight arc for the birds), wings, the dog's clip
  frame(dt) {
    if (!this.ok) return;
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.dur);
      const k = this.fly ? smooth(this.t) : this.t;
      this.pos.lerpVectors(this.from, this.to, k);
      if (this.fly) this.pos.y += Math.sin(Math.PI * this.t) * this.arc;
      else { const y = this.c.world.heightAt(this.pos, false); if (y !== null) this.pos.y = y; }
    }
    const moving = this.t < 1;
    this.obj.position.copy(this.pos);
    let dy = this.yaw - this.obj.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.obj.rotation.y += dy * Math.min(1, dt * 8);
    if (this.fly) {
      this.flap += dt * (moving ? 18 : 2);
      const w = this.obj.userData.wings; const a = moving ? Math.sin(this.flap) * 0.9 : 1.2 + 0.05 * Math.sin(this.flap);          // perched: folded down along the body
      if (w) { w[0].rotation.z = a; w[1].rotation.z = -a; }
      this.obj.rotation.x = moving ? -0.12 : 0;
    } else if (this.obj.userData.mixer) {
      const want = moving ? (this.def.speed > 1.8 ? 'trot' : 'walk') : this.phase === 'there' ? 'sniff' : 'idle';
      if (want !== this.clip) { this.clip = want; dogClip(this.obj, want); }
      this.obj.userData.mixer.update(dt);
    } else if (this.obj.userData.legs) {
      this.flap += dt * (moving ? 12 : 0); const L = this.obj.userData.legs; for (let k = 0; k < 4; k++) L[k].rotation.x = Math.sin(this.flap + (k % 2 ? Math.PI : 0)) * 0.5;
    }
    if (this.cache) this.cache.rotation.y += dt * 0.0;
  }
  dispose() { this.c.group.remove(this.obj); if (this.cache) this.c.group.remove(this.cache); this.obj.traverse((o) => { if (o.isMesh && o.userData.own) o.geometry.dispose(); }); }
}

// a prop model's box in its own frame (its full model's parts), cached
const PBOX = new Map();
function propBox(P, id) {
  if (PBOX.has(id)) return PBOX.get(id);
  const md = P.models.get(id); if (!md || !md.lod[0].length) return null;
  const box = new THREE.Box3();
  for (const { im, local } of md.lod[0]) { if (!im.geometry.boundingBox) im.geometry.computeBoundingBox(); box.union(im.geometry.boundingBox.clone().applyMatrix4(local)); }
  PBOX.set(id, box); return box;
}

// ---------------------------------------------------------------- small meshes (made once, shared)
function paint(geo, hex) {
  const x = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(x.attributes)) if (!['position', 'normal'].includes(k)) x.deleteAttribute(k);
  const col = new THREE.Color(hex); const n = x.attributes.position.count; const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  x.setAttribute('color', new THREE.BufferAttribute(a, 3)); return x;
}
const put = (geo, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => geo.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(s, s, s)));
// a small upright stone (a stele the size of a hand-span and a half) with a six-pointed star inlaid in pale gold on both faces
function stoneGeometry() {
  const P = [];
  const slab = new THREE.CylinderGeometry(0.13, 0.15, 0.34, 6, 1); slab.scale(1, 1, 0.45); P.push(paint(put(slab, 0, 0.17, 0), 0x6d6a63));
  P.push(paint(put(new THREE.SphereGeometry(0.13, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 0.45), 0, 0.34, 0), 0x6d6a63));
  const star = new THREE.Shape(); for (let k = 0; k < 12; k++) { const r = k % 2 ? 0.035 : 0.075, a = (k / 12) * Math.PI * 2; if (k) star.lineTo(Math.sin(a) * r, Math.cos(a) * r); else star.moveTo(0, r); }
  for (const side of [1, -1]) { const s = new THREE.ShapeGeometry(star); if (side < 0) s.rotateY(Math.PI); P.push(paint(put(s, 0, 0.2, side * 0.071), 0xe9c46a)); }
  P.push(paint(put(new THREE.CylinderGeometry(0.17, 0.19, 0.03, 8), 0, 0.015, 0), 0x55524c));        // its foot
  const g = mergeGeometries(P, false); g.computeVertexNormals(); return g;
}
let GLINT = null;
function glintTexture() {
  if (GLINT) return GLINT;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,236,180,0.6)'); gr.addColorStop(1, 'rgba(255,220,140,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = 'rgba(255,250,225,0.9)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(32, 4); x.lineTo(32, 60); x.moveTo(4, 32); x.lineTo(60, 32); x.stroke();
  GLINT = new THREE.CanvasTexture(cv); GLINT.colorSpace = THREE.SRGBColorSpace; return GLINT;
}
let MAT = null;
const mat = () => MAT || (MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02, name: 'curio_kit' }));
// a bamboo ladder from a (the foot, scene) to b (its top)
function ladderMesh(a, b) {
  const L = a.distanceTo(b), P = [];
  for (const x of [-0.24, 0.24]) P.push(paint(put(new THREE.CylinderGeometry(0.035, 0.04, L, 5), x, L / 2, 0), 0x9c8452));
  for (let y = 0.3; y < L - 0.1; y += 0.34) P.push(paint(put(new THREE.CylinderGeometry(0.022, 0.022, 0.5, 4), 0, y, 0, 0, 0, Math.PI / 2), 0x8a7347));
  const geo = mergeGeometries(P, false);
  const m = new THREE.Mesh(geo, mat()); m.name = 'curio_ladder'; m.castShadow = !RQ.phone; m.receiveShadow = true;
  m.position.copy(a);
  const up = b.clone().sub(a).normalize(); m.quaternion.setFromUnitVectors(V(0, 1, 0), up);
  // the rungs face the wall: turn about the ladder's own line so its sides are level
  const flat = V(b.x - a.x, 0, b.z - a.z); if (flat.lengthSq() > 1e-4) { const side = V(-flat.z, 0, flat.x).normalize(); const now = V(1, 0, 0).applyQuaternion(m.quaternion); const ang = Math.atan2(now.clone().cross(side).dot(up), now.dot(side)); m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(up, ang)); }
  return m;
}
// a bird: body, head, beak, tail, two wings (the white crow, a kingfisher: blue back, orange breast, a long dark beak)
function birdMesh(kind) {
  const crow = kind === 'crow', s = crow ? 1 : 0.62;
  const back = crow ? 0xe9e7df : 0x1f86c9, belly = crow ? 0xdedbd2 : 0xd9772b, beak = crow ? 0x3a3a3a : 0x1b1b1b;
  const P = [];
  P.push(paint(put(new THREE.SphereGeometry(0.1, 8, 6).scale(0.8, 0.8, 1.6), 0, 0.16, 0), back));
  P.push(paint(put(new THREE.SphereGeometry(0.08, 8, 6).scale(0.75, 0.6, 1.3), 0, 0.12, 0.02), belly));
  P.push(paint(put(new THREE.SphereGeometry(0.065, 8, 6), 0, 0.25, 0.14), back));
  P.push(paint(put(new THREE.ConeGeometry(0.022, crow ? 0.09 : 0.13, 5), 0, 0.245, crow ? 0.23 : 0.25, Math.PI / 2), beak));
  P.push(paint(put(new THREE.BoxGeometry(0.08, 0.015, 0.14), 0, 0.17, -0.19, 0.25), back));
  for (const x of [-0.03, 0.03]) P.push(paint(put(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 3), x, 0.045, 0.02), 0x2a2a2a));
  for (const x of [-0.035, 0.035]) P.push(paint(put(new THREE.SphereGeometry(0.012, 4, 3), x, 0.27, 0.18), 0x111111));
  const body = new THREE.Mesh(mergeGeometries(P, false), mat()); body.userData.own = true; body.castShadow = !RQ.phone;
  const g = new THREE.Group(); g.add(body); g.name = 'curio_' + kind;
  const wings = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.06, 0.2, 0.01);
    const wg = paint(put(new THREE.BoxGeometry(0.2, 0.012, 0.13), sx * 0.1, 0, -0.02), back); const wm = new THREE.Mesh(wg, mat()); wm.userData.own = true;
    piv.add(wm); g.add(piv); wings.push(piv);
  }
  g.userData.wings = wings; g.scale.setScalar(s * 1.5);
  return g;
}
// the stray dog: the built dog of the town's animals (its clips), else a small stand-in of boxes
function dogMesh(world) {
  const src = world && world.animals && world.animals.src && world.animals.src.get('dog');
  if (src) {
    const o = cloneSkinned(src.g.scene); o.traverse((m) => { if (m.isMesh) { m.castShadow = !RQ.phone; m.frustumCulled = false; } });
    const g = new THREE.Group(); g.add(o); g.name = 'curio_dog';
    g.userData.mixer = new THREE.AnimationMixer(o); g.userData.clips = src.g.animations; return g;
  }
  const P = [], C = 0x8a6440;
  P.push(paint(put(new THREE.BoxGeometry(0.22, 0.2, 0.55), 0, 0.42, 0), C));
  P.push(paint(put(new THREE.BoxGeometry(0.17, 0.17, 0.2), 0, 0.55, 0.33), C));
  P.push(paint(put(new THREE.BoxGeometry(0.09, 0.08, 0.12), 0, 0.51, 0.47), 0x6e4e30));
  for (const x of [-0.06, 0.06]) P.push(paint(put(new THREE.ConeGeometry(0.035, 0.08, 4), x, 0.66, 0.3), 0x5e4028));
  P.push(paint(put(new THREE.CylinderGeometry(0.02, 0.03, 0.25, 4), 0, 0.5, -0.33, -0.8), C));
  const body = new THREE.Mesh(mergeGeometries(P, false), mat()); body.userData.own = true;
  const g = new THREE.Group(); g.add(body); g.name = 'curio_dog';
  const legs = [];
  for (const [x, z] of [[-0.08, 0.2], [0.08, 0.2], [-0.08, -0.2], [0.08, -0.2]]) { const piv = new THREE.Group(); piv.position.set(x, 0.34, z); const l = new THREE.Mesh(paint(put(new THREE.BoxGeometry(0.06, 0.34, 0.06), 0, -0.17, 0), C), mat()); l.userData.own = true; piv.add(l); g.add(piv); legs.push(piv); }
  g.userData.legs = legs; return g;
}
function dogClip(obj, name) {
  const mx = obj.userData.mixer, clips = obj.userData.clips || [];
  const clip = THREE.AnimationClip.findByName(clips, name) || THREE.AnimationClip.findByName(clips, 'idle') || clips[0]; if (!clip) return;
  mx.stopAllAction(); mx.clipAction(clip).play();
}
// what is hidden at the end: a clay pot (the crow), a cloth bundle (the dog), a bronze bowl (the kingfisher)
function cacheMesh(kind) {
  const P = [];
  if (kind === 'crow') { P.push(paint(put(new THREE.SphereGeometry(0.17, 8, 6).scale(1, 0.85, 1), 0, 0.15, 0), 0x8c4a2a)); P.push(paint(put(new THREE.CylinderGeometry(0.08, 0.1, 0.08, 8), 0, 0.31, 0), 0x7a3f22)); P.push(paint(put(new THREE.SphereGeometry(0.05, 6, 4), 0.03, 0.37, 0), 0xe0b84a)); }
  else if (kind === 'dog') { P.push(paint(put(new THREE.SphereGeometry(0.16, 8, 6).scale(1.2, 0.6, 1), 0, 0.1, 0), 0xb8462e)); P.push(paint(put(new THREE.ConeGeometry(0.06, 0.12, 5), 0, 0.24, 0), 0xb8462e)); }
  else { P.push(paint(put(new THREE.CylinderGeometry(0.15, 0.09, 0.08, 10), 0, 0.05, 0, 0.25), 0xb08a3c)); P.push(paint(put(new THREE.SphereGeometry(0.035, 6, 4), 0.05, 0.08, 0), 0xe0c060)); }
  const m = new THREE.Mesh(mergeGeometries(P, false), mat()); m.userData.own = true; m.name = 'curio_cache'; m.castShadow = !RQ.phone; return m;
}
