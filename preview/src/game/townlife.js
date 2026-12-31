// Town life (doc 12 B13 daily routines, C12 reactions): the walker's people (main.js npcs, standing about in groups
// near the start) live a small day like a GTA street.  Now and then one leaves his group and walks to a plausible
// place near by (the well, a market stall, a shrine, a doorway, the shade platform of a tree, another group), stands,
// sits or talks there and comes back.  At night most go home (they walk to a door and go in) and a few stay out.
// They react to what the hero does: a Commotion or a Crime event (the shared contract of game.bus) or a weapon drawn
// and pointed at them makes the people near it scream, run away at a run, cower (crouched, hands up) or, the brave
// men at arms, step up and shout; 20-40 s after the last trouble they calm down and walk back.  The hero running into
// someone makes him stumble and complain.  The hero's melee hits make a Commotion here, so the street reacts without
// the heat module too.
//
// Paths are straight lines checked once when a walk is planned (the tile's walls, tree trunks and solid pieces, the
// rope fences, no house under the feet, no deep water), with a turn at one side point when the direct line is blocked;
// on the way a person waits for, or steps round, the hero, the others and the mission's people.  The phone tier
// (src/render/crowd.js) lets fewer of them be on an errand at once; a person the crowd does not animate this frame
// is not posed either.
//
// main.js: update(dt) before its people are posed, pose() after; shift(d) with the floating origin.  A person under
// way has n.moving (main.js leaves his head and facing alone), a person gone indoors n.away (not drawn, not met).
import * as THREE from 'three';
import { setClip } from '../people.js';
import { MOVES, applyPose, scalePose, skipped } from './player/body.js';
import { crowd } from '../render/crowd.js';
import { TOWN_WORDS } from './townlife_words.js';
import { inPicture } from './comings.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const ASIDE = [[1, 3.2, 0], [1, 2.6, 0], [1, 2.6, 1.4], [1, 2.6, -1.4], [1, 2.3, 0], [1, 2.3, 1.4], [1, 2.3, -1.4], [1, 4.1, 0], [-1, 2.6, 0], [-1, 3.2, 0]], ASIDE_ANY = [[1, 3.2, 0], [-1, 3.2, 0]];          // (stepping aside for a horse: his side or the other, how far off its line, how far on along it)
const WALK = 1.3, RUN = 3.9;                 // m/s
const WATER_Y = 0.65;                        // river surface (tile_build.py)
const BRAVE = /arjuna|bhima|duryodhana|karna|yudhishthira|o_bahu|ekalavya|jayadratha|jarasandha|ghatotkacha|drona|kripa|guard|soldier|retainer|chowki|smith/;
const ELDER = /bhishma|vyasa|dhritarashtra|gandhari|kunti|o_armoury_master|priest/;
// what a person does at each kind of place: how far from its middle he stands, and how long (s)
const SPOT = {
  dodge: { r: 0, stay: [4, 8] },
  well: { r: 1.6, stay: [14, 30] }, stall: { r: 1.7, stay: [16, 34] }, shrine: { r: 1.3, stay: [10, 20] },
  shade: { r: 2.8, stay: [20, 40] }, door: { r: 0, stay: [12, 28] }, rest: { r: 1.1, stay: [14, 30] }, trough: { r: 1.1, stay: [10, 20] },
  group: { r: 1.15, stay: [16, 36] },
};
const PROP_KIND = { well: 'well', shrine: 'shrine', stall_pottery: 'stall', stall_cloth: 'stall', stall_vegetables: 'stall', stall_metalware: 'stall',
  tree_platform: 'shade', charpai: 'rest', stool: 'rest', hearth: 'door', water_trough: 'trough', fodder_trough: 'trough', grindstone: 'door' };
// a Crime's kind: how far the noise of it carries (m); 0 = nobody runs
const CRIME_R = { kill_person: 34, kill_guard: 34, down_person: 26, down_guard: 26, strike_person: 18, strike_guard: 18, theft: 9, horse_theft: 14, brandish: 10, trespass: 0 };
// hands up, bent forward: a person cowering (body.js pose: upper arm and forearm directions in his own frame)
const COWER = { armR: [0.4, 0.45, 0.8, 0.15, 0.95, 0.25, 1], armL: [-0.4, 0.45, 0.8, -0.15, 0.95, 0.25, 1], spine: [0, 0.45, 0] };
const AFRAID = scalePose(MOVES.flinch, 0.45);

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (l) => l[Math.floor(Math.random() * l.length)];
const flatDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const turnTo = (cur, want, k) => { let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d)); return cur + d * Math.min(1, k); };
// do the 2D segments p1-p2 and q1-q2 cross?
function crosses(p1x, p1y, p2x, p2y, q1x, q1y, q2x, q2y) {
  const d = (p2x - p1x) * (q2y - q1y) - (p2y - p1y) * (q2x - q1x); if (Math.abs(d) < 1e-9) return false;
  const t = ((q1x - p1x) * (q2y - q1y) - (q1y - p1y) * (q2x - q1x)) / d, u = ((q1x - p1x) * (p2y - p1y) - (q1y - p1y) * (p2x - p1x)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

export class TownLife {
  // c: { world, state, camera, npcs(), groups, game(), hero() (HeroControl or null), wallAhead, treeAt, timeName() }
  constructor(c) {
    this.c = c; this.world = c.world; this.state = c.state;
    this.t = 0; this.alarmT = -99; this.toastT = -99; this.brandT = -99; this.commotionT = -99; this.planAt = 0;
    this.spots = null; this.spotsT = -99; this.hourSet = null; this.night = false; this.log = []; this.bus = null; this.wrapped = null;
    this.counts = { trips: 0, arrived: 0, back: 0, fled: 0, cowered: 0, brave: 0, bumps: 0, home: 0, out: 0, commotions: 0, crimes: 0 };
  }
  get game() { return this.c.game(); }
  get hero() { return this.c.hero(); }
  people() { return this.c.npcs(); }
  lang() { const h = this.hero; return h ? h.lang() : (this.game && this.game.hud.lang) || 'en'; }
  line(key) { const L = TOWN_WORDS[this.lang()] || TOWN_WORDS.en; return pick(L[key] || TOWN_WORDS.en[key]); }
  hour() {
    if (this.hourSet !== null) return this.hourSet;
    const g = this.game; if (g && typeof g.hour === 'number') return g.hour;
    return { morning: 7, noon: 11, afternoon: 15, evening: 18.5, night: 21.5 }[this.c.timeName()] ?? 12;
  }
  isNight() { const h = this.hour(); return h >= 20 || h < 5; }

  // ---------------------------------------------------------------- the events this listens to
  hook() {
    const g = this.game;
    if (g && g.bus && this.bus !== g.bus) {
      this.bus = g.bus;
      g.bus.on('Commotion', (e) => this.onCommotion(e));
      g.bus.on('Crime', (e) => this.onCrime(e));
    }
    const h = this.hero;
    if (h && h.melee && this.wrapped !== h.melee) {
      // the hero's blows that land make a noise the street hears (not the blows of a practice bout)
      this.wrapped = h.melee; const mel = h.melee; const orig = mel.resolve.bind(mel);
      mel.resolve = (at) => {
        const landed = orig(at);
        if (landed && !mel.practiceOnly && this.t - this.commotionT > 1.2) { this.commotionT = this.t; this.emit('Commotion', { pos: this.state.pos.clone(), radius: 22, kind: 'fight' }); }
        return landed;
      };
    }
  }
  emit(name, e) { if (this.bus) this.bus.emit(name, e); else if (name === 'Commotion') this.onCommotion(e); else this.onCrime(e); }
  onCommotion(e) { if (!e || !e.pos) return; this.counts.commotions++; this.alarm(e.pos, e.radius || 20, e.kind || 'noise'); }
  onCrime(e) {
    if (!e || !e.pos) return; this.counts.crimes++;
    const r = CRIME_R[e.kind] ?? 16; if (r > 0) this.alarm(e.pos, r, e.kind === 'brandish' ? 'brandish' : /strike|down|kill/.test(e.kind) ? 'fight' : e.kind);
  }

  // ---------------------------------------------------------------- every frame, before main.js poses the people
  update(dt) {
    this.t += dt;
    this.hook();
    const list = this.people(); if (!list.length) return;
    for (const n of list) if (!n.tl) this.adopt(n);
    if (!this.spots || this.t - this.spotsT > 30) this.findSpots();
    this.watchWeapon(dt);
    // night: most go home, a few (the men at arms first) stay out; at daybreak they come out again
    const night = this.isNight();
    if (night !== this.night) { this.night = night; this.nightChange(night); }
    const quiet = this.quiet || 0;          // after the war (endcards.js): this share stays in by day too
    const movers = list.filter((n) => n.tl.walking && n.tl.why === 'trip').length;
    const maxTrips = quiet ? 1 : crowd.on ? 2 : 3;
    let planned = false;
    for (const n of list) {
      const s = n.tl;
      if (n.busy || this.talking(n)) { this.hold(n, dt); continue; }
      if (s.stumble > 0) { s.stumble -= dt; if (s.stumble <= 0 && n.rig) n.rig.root.rotation.x = 0; continue; }
      s.timer -= dt;
      const indoors = night || (quiet > 0 && !s.keep && s.q < quiet);       // (in for the night, or in mourning)
      switch (s.mode) {
        case 'home':
          // an errand now and then (one planned a frame, at most a few under way)
          if (s.timer <= 0 && !planned && !indoors && this.t > this.planAt) {
            planned = true; s.timer = rnd(20, 50);
            if (movers < maxTrips && Math.random() < 0.8) this.startTrip(n);
          } else if (s.timer <= 0 && indoors && !s.keep && !planned && this.t > (s.retryAt || 0)) { planned = true; this.goIndoors(n); }
          break;
        case 'stay':
          if (indoors && !s.keep && !planned && this.t > (s.retryAt || 0)) { planned = true; this.goIndoors(n); }
          else if (s.timer <= 0) this.goBack(n);
          break;
        case 'inside':
          // out again at his door, or where he went in once nobody looks there (doc 21 G2)
          if (!indoors && s.timer <= 0 && !planned && (s.door || !this.seen(n.obj.position))) { planned = true; this.comeOut(n); }
          break;
        case 'afraid': case 'cower': case 'brave':
          if (s.danger) n.obj.rotation.y = turnTo(n.obj.rotation.y, yawTo(n.obj.position, s.danger), dt * 5);
          if (this.t > s.calmAt) this.calm(n);
          break;
      }
      if (s.walking) this.walk(n, dt);
      else { n.amount = 0; }
    }
    this.bumps(dt);
    this.giveWay();
  }

  // a new person: his place in his group is his home
  adopt(n) {
    const p = n.obj.position;
    n.tl = { mode: 'home', home: p.clone(), homeYaw: n.obj.rotation.y, homeGroup: n.group, homeSit: !!n.sitting, timer: rnd(3, 15) + this.people().indexOf(n) * 2, q: Math.random(),
      walking: false, path: [], speed: WALK, why: '', spot: null, danger: null, calmAt: 0, stumble: 0, blockT: 0, groundT: 0, said: -99,
      role: n.c && n.c.sex !== 'female' && BRAVE.test(n.c.id || '') ? 'brave' : ELDER.test((n.c && n.c.id) || '') ? 'elder' : 'common' };
    n.phase = 0; n.amount = 0;
    const brave = this.people().filter((x) => x.tl && x.tl.role === 'brave');
    // (out at night: the town's watchman of townsfolk.js, else the first brave ones)
    n.tl.keep = n.c && n.c.town ? n.c.town.work === 'spear_guard' : n.tl.role === 'brave' && brave.indexOf(n) < (crowd.on ? 1 : 2);
  }

  // ---------------------------------------------------------------- the places to go
  findSpots() {
    this.spotsT = this.t;
    const list = this.people(); if (!list.length) return;
    const mid = V(); for (const n of list) mid.add(n.tl ? n.tl.home : n.obj.position); mid.divideScalar(list.length);
    const out = [];
    for (const e of this.world.tiles.values()) {
      // (a person keeps his spot when the town has long been let go: only where the town stands, never the town itself, 25 MB)
      const own = e.standsAt || (e.standsAt = { group: { position: e.group.position } });
      const ox = e.group.position.x, oz = e.group.position.z, pl = e.place || {};
      const near = (x, y) => Math.hypot(ox + x - mid.x, oz - y - mid.z) < 60;
      for (const t of pl.life || []) {
        if (t.type !== 'prop') continue;
        let kind = PROP_KIND[t.id]; if (!kind && t.zone === 'house_front' && /water_pot|pot_stack|grain_basket/.test(t.id)) kind = 'door';
        if (!kind || !near(t.pos[0], t.pos[1])) continue;
        out.push({ e: own, x: t.pos[0], y: t.pos[1], kind, taken: null });
      }
      for (const s of pl.dressSpots || []) if (near(s.x, s.y)) out.push({ e: own, x: s.x, y: s.y, kind: s.kind, face: s.face, taken: null });
    }
    // keep what was taken
    if (this.spots) for (const s of out) { const o = this.spots.find((x) => x.e === s.e && x.x === s.x && x.y === s.y); if (o) s.taken = o.taken; }
    this.spots = out;
  }
  spotPos(s, out = V()) { out.set(s.e.group.position.x + s.x, 0, s.e.group.position.z - s.y); const g = this.world.heightAt(out, false); out.y = g ?? this.state.pos.y; return out; }

  // a place on open ground: not in a house, a tree trunk or a solid piece, not in deep water
  standOk(q) {
    const g = this.world.heightAt(q, false); if (g === null || g < WATER_Y - 0.4) return false;
    const top = this.world.heightAt(q, true); if (top !== null && top - g > 0.25) return false;
    if (this.c.treeAt(q, 0.3)) return false;
    q.y = g; return true;
  }
  // a straight walk from a to b (scene points on the ground) that goes through nothing
  clear(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 0.05) return true;
    const dir = _c.set(dx / d, 0, dz / d);
    if (this.c.wallAhead(a, dir, d)) return false;
    if (this.c.wallAhead(b, _d.set(-dir.x, 0, -dir.z), d)) return false;
    // tree trunks and solid pieces every 0.7 m, the ground (no house, no water, no step) every 1.4 m
    const q = _b; let last = a.y;
    const n = Math.ceil(d / 0.7);
    for (let i = 1; i <= n; i++) {
      const k = i / n; q.set(a.x + dx * k, a.y, a.z + dz * k);
      if (i % 2 && i !== n) { if (this.c.treeAt(q, 0.3)) return false; continue; }
      if (!this.standOk(q)) return false;
      if (Math.abs(q.y - last) > 0.8) return false;        // a step or a ditch
      last = q.y;
    }
    // the rope fences of the school (low walls in tile metres)
    for (const e of this.world.tiles.values()) {
      const runs = e.place && e.place.dressFences; if (!runs) continue;
      const ox = e.group.position.x, oz = e.group.position.z;
      const ax = a.x - ox, ay = -(a.z - oz), bx = b.x - ox, by = -(b.z - oz);
      for (const run of runs) for (let i = 0; i < run.length - 1; i++) if (crosses(ax, ay, bx, by, run[i][0], run[i][1], run[i + 1][0], run[i + 1][1])) return false;
    }
    return true;
  }
  // a path from a to b: the straight line, else round one side point
  route(a, b) {
    if (this.clear(a, b)) return [b.clone()];
    const d = flatDist(a, b); const side = V(-(b.z - a.z) / d, 0, (b.x - a.x) / d);
    for (const off of [6, -6]) {
      const m = V((a.x + b.x) / 2, 0, (a.z + b.z) / 2).addScaledVector(side, off);
      if (!this.standOk(m)) continue;
      if (this.clear(a, m) && this.clear(m, b)) return [m, b.clone()];
    }
    return null;
  }
  // where to stand at a place: round it at its distance, the side toward the person first
  standAt(n, s) {
    const c = this.spotPos(s, V()); const r = SPOT[s.kind].r; const from = n.obj.position;
    if (r === 0) return this.standOk(c) ? c : null;
    const a0 = Math.atan2(from.x - c.x, from.z - c.z);
    for (const da of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI]) {
      const q = V(c.x + Math.sin(a0 + da) * r, c.y, c.z + Math.cos(a0 + da) * r);
      if (this.standOk(q) && !this.crowded(q, n)) return q;
    }
    return null;
  }
  crowded(q, self) { for (const m of this.people()) if (m !== self && !m.away && flatDist(m.obj.position, q) < 0.9) return true; return false; }

  startTrip(n) {
    const s = n.tl; const from = n.obj.position;
    const cands = [];
    for (const sp of this.spots || []) {
      if (sp.taken && sp.taken !== n) continue;
      const d = flatDist(this.spotPos(sp, _a), from); if (d < 4 || d > 50) continue;
      cands.push({ sp, w: (sp.kind === 'well' || sp.kind === 'stall' || sp.kind === 'shrine' ? 3 : sp.kind === 'shade' ? 2 : 1) / (1 + d / 25) });
    }
    // another group to talk to
    for (const g of this.c.groups) if (g !== s.homeGroup && g.members.length >= 1 && g.members.length < 4) cands.push({ group: g, w: 2.2 });
    for (let tries = 0; tries < 3 && cands.length; tries++) {
      let sum = 0; for (const x of cands) sum += x.w; let r = Math.random() * sum; let ch = cands[0];
      for (const x of cands) { r -= x.w; if (r <= 0) { ch = x; break; } }
      cands.splice(cands.indexOf(ch), 1);
      let q = null, kind;
      if (ch.group) {
        kind = 'group'; const cen = ch.group.centre; const a0 = Math.atan2(from.x - cen.x, from.z - cen.z);
        for (const da of [0, 0.8, -0.8, 1.6, -1.6]) { const t = V(cen.x + Math.sin(a0 + da) * SPOT.group.r * (1 + 0.25 * ch.group.members.length), cen.y, cen.z + Math.cos(a0 + da) * SPOT.group.r * (1 + 0.25 * ch.group.members.length)); if (this.standOk(t) && !this.crowded(t, n)) { q = t; break; } }
      } else { kind = ch.sp.kind; q = this.standAt(n, ch.sp); }
      if (!q) continue;
      const path = this.route(from, q); if (!path) continue;
      this.leaveGroup(n);
      if (ch.sp) ch.sp.taken = n;
      s.spot = ch.sp || null; s.joinGroup = ch.group || null; s.kind = kind;
      this.setWalk(n, path, WALK * rnd(0.9, 1.08), 'trip'); s.mode = 'go';
      this.counts.trips++; this.log.push(`${n.c.short} goes to the ${kind}`);
      return true;
    }
    return false;
  }
  setWalk(n, path, speed, why) {
    const s = n.tl; s.path = path; s.speed = speed; s.walking = true; s.why = why; s.blockT = 0; s.waitT = 0; n.moving = true;
    if (n.rig && !(n.rig.anim && n.rig.anim.override === null)) setClip(n.rig, null);
  }
  leaveGroup(n) {
    const g = n.group; const s = n.tl;
    if (g) {
      const i = g.members.indexOf(n); if (i >= 0) g.members.splice(i, 1);
      if (g.speaker >= g.members.length) g.speaker = -1;
      if (g.members.length < 2) for (const m of g.members) if (!m.sitting && !m.busy && m.rig) setClip(m.rig, null);
    }
    n.group = null;
    if (n.sitting) { n.sitting = false; if (n.rig) setClip(n.rig, null); }
    if (n.rig) setClip(n.rig, null);
    if (s.cowerClip) this.uncower(n);
  }
  rejoinHome(n) {
    const s = n.tl; const g = s.homeGroup;
    n.moving = false; s.walking = false; s.mode = 'home'; s.timer = this.night && !s.keep ? rnd(1, 8) : rnd(25, 70); s.why = '';
    if (g && !g.members.includes(n)) { g.members.push(n); n.group = g; }
    n.baseYaw = s.homeYaw; n.obj.rotation.y = turnTo(n.obj.rotation.y, s.homeYaw, 1);
    if (s.homeSit && n.rig && n.rig.anim && n.rig.anim.by.sit_cross) { setClip(n.rig, 'sit_cross'); n.sitting = true; }
    this.counts.back++;
  }
  goBack(n) {
    const s = n.tl;
    if (s.spot && s.spot.taken === n) s.spot.taken = null;
    if (s.joinGroup) { const i = s.joinGroup.members.indexOf(n); if (i >= 0) s.joinGroup.members.splice(i, 1); if (s.joinGroup.speaker >= s.joinGroup.members.length) s.joinGroup.speaker = -1; s.joinGroup = null; }
    n.group = null; s.spot = null;
    if (n.sitting) { n.sitting = false; }
    if (n.rig) setClip(n.rig, null);
    if (flatDist(n.obj.position, s.home) < 0.4) { this.rejoinHome(n); return; }
    const path = this.route(n.obj.position, s.home);
    if (path) { this.setWalk(n, path, WALK * rnd(0.9, 1.05), 'back'); s.mode = 'back'; return; }
    // no way back from here: this is his place now
    s.home.copy(n.obj.position); s.homeGroup = null; s.homeSit = false; s.homeYaw = n.obj.rotation.y; this.rejoinHome(n);
  }
  arrive(n) {
    const s = n.tl; s.walking = false; n.amount = 0;
    if (s.why === 'trip') {
      this.counts.arrived++;
      s.mode = 'stay'; n.moving = false;
      const [a, b] = SPOT[s.kind].stay; s.timer = rnd(a, b);
      // face the place (or the middle of the group he joins, whose talk he takes part in)
      let face = null;
      if (s.joinGroup) { face = s.joinGroup.centre; s.joinGroup.members.push(n); n.group = s.joinGroup; }
      else if (s.spot) face = s.spot.face ? V(s.spot.e.group.position.x + s.spot.face[0], 0, s.spot.e.group.position.z - s.spot.face[1]) : this.spotPos(s.spot, V());
      if (face) { n.baseYaw = yawTo(n.obj.position, face); }
      if (s.kind === 'shade' && n.rig && n.rig.anim && n.rig.anim.by.sit_cross) { setClip(n.rig, 'sit_cross'); n.sitting = true; }
      else if ((s.kind === 'stall' || s.kind === 'door') && n.rig) { setClip(n.rig, 'talk'); this.near(n, 12) && this.bubble(n, s.kind === 'stall' ? 'stall' : 'calm', false); }
      else if (s.kind === 'well' && this.near(n, 10)) this.bubble(n, 'well', false);
    } else if (s.why === 'back') this.rejoinHome(n);
    else if (s.why === 'flee') { s.mode = 'afraid'; n.moving = true; this.counts.fled++; }
    else if (s.why === 'brave') { s.mode = 'brave'; n.moving = true; }
    else if (s.why === 'dodge') { s.mode = 'stay'; s.kind = 'dodge'; s.spot = null; n.moving = false; n.baseYaw = n.obj.rotation.y; s.timer = rnd(4, 8); }
    else if (s.why === 'home') { s.mode = 'inside'; n.away = true; n.obj.visible = false; n.moving = true; s.timer = rnd(2, 10); this.counts.home++; }
  }
  near(n, r) { return flatDist(n.obj.position, this.state.pos) < r; }
  // where the player can see it (the camera's picture, within 80 m)
  seen(p) { const w = _d.copy(p); const parent = this.people()[0] && this.people()[0].obj.parent; if (parent) parent.localToWorld(w); return inPicture(this.c.camera, w, 1, 80); }

  // ---------------------------------------------------------------- walking a path
  walk(n, dt) {
    const s = n.tl, p = n.obj.position; const tgt = s.path[0];
    if (!tgt) { this.arrive(n); return; }
    const dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.2) { s.path.shift(); if (!s.path.length) this.arrive(n); return; }
    const dir = _a.set(dx / d, 0, dz / d);
    // who is in the way: the hero, the others, the mission's people
    const hp = this.state.pos; const run = s.speed > 2.5;
    let blocked = false;
    const toH = _b.set(hp.x - p.x, 0, hp.z - p.z); const dh = toH.length();
    if (dh < (run ? 1.3 : 1.1) && toH.dot(dir) > 0.2 * dh) blocked = true;
    // the hero stands by him, facing him (come to talk): he waits and looks at him
    if (!run && dh < 2 && this.state.speed < 0.3 && -(toH.x * Math.sin(this.state.yaw) + toH.z * Math.cos(this.state.yaw)) > 0.7 * dh) {
      n.amount = 0; s.blockT = 0; n.obj.rotation.y = turnTo(n.obj.rotation.y, yawTo(p, hp), dt * 4); return;
    }
    if (!blocked) for (const m of this.people()) {
      if (m === n || m.away) continue; const q = m.obj.position; const ox = q.x - p.x, oz = q.z - p.z, dm = Math.hypot(ox, oz);
      if (dm < 0.85 && ox * dir.x + oz * dir.z > 0.3 * dm && !(m.tl && m.tl.walking && m.tl.blockT > 0)) { blocked = true; break; }
    }
    const g = this.game; const step = Math.min(d, s.speed * dt);
    if (!blocked && g && g.bump(_c.copy(p).addScaledVector(dir, Math.max(step, 0.35)))) blocked = true;
    if (blocked) {
      s.blockT += dt; n.amount = 0;
      // step round after a moment (at once when running away)
      if (s.blockT > (run ? 0.2 : 1.0)) {
        s.blockT = 0;
        const side = _c.set(-dir.z, 0, dir.x); if (side.dot(toH) > 0) side.negate();
        const via = p.clone().addScaledVector(side, 1.1).addScaledVector(dir, 0.6);
        if (this.standOk(via) && this.clear(p, via) && this.clear(via, tgt)) s.path.unshift(via);
        else if ((s.waitT = (s.waitT || 0) + 1) > 6 && s.why === 'trip') { s.waitT = 0; this.goBack(n); }
        else if (s.waitT > 6 && s.why === 'home' && !this.near(n, 12)) { s.waitT = 0; this.arrive(n); }   // stuck on the way home: in at the nearest house
      }
      return;
    }
    s.blockT = 0;
    p.x += dir.x * step; p.z += dir.z * step;
    // the ground under him (now and then on the phone tier)
    s.groundT -= dt;
    if (s.groundT <= 0) { s.groundT = crowd.on ? 0.15 : 0; const gy = this.world.heightAt(p, false); if (gy !== null) s.gy = gy; }
    if (s.gy !== undefined) p.y += (s.gy - p.y) * Math.min(1, dt * 12);
    n.obj.rotation.y = turnTo(n.obj.rotation.y, Math.atan2(dir.x, dir.z), dt * (run ? 10 : 6));
    n.amount = s.speed / 1.39; n.phase = (n.phase || 0) + dt * (2 + s.speed * 1.2);
  }
  // the hero talks to him (or he is in a bout): he stops where he is and turns to the hero
  talking(n) { const h = this.hero; return !!(h && h.social && h.social.menu && h.social.menu.a.ref === n); }
  hold(n, dt) {
    const s = n.tl; n.amount = 0;
    if (s.walking || s.mode === 'stay') n.obj.rotation.y = turnTo(n.obj.rotation.y, yawTo(n.obj.position, this.state.pos), dt * 4);
    if (s.mode === 'cower') this.uncower(n);
    if (s.mode === 'cower' || s.mode === 'afraid' || s.mode === 'brave') { s.mode = 'stay'; s.timer = 3; s.walking = false; n.moving = false; s.why = ''; }
  }

  // ---------------------------------------------------------------- night and day
  nightChange(night) {
    this.log.push(night ? 'night: going home' : 'day: coming out');
    for (const n of this.people()) {
      const s = n.tl; if (!s) continue;
      if (night && !s.keep) s.timer = rnd(0.5, 12);
      if (!night && s.mode === 'inside') s.timer = rnd(0.5, 10);
      if (!night && s.mode === 'indoors') this.goBack(n);          // still on the way home: back out at daybreak
    }
  }
  // after the war (src/game/endcards.js): a share q of the people stay in by day too; they go in (or come out) soon
  setQuiet(q) {
    q = Math.max(0, Math.min(1, q || 0)); if (q === (this.quiet || 0)) return;
    this.quiet = q; this.log.push(q ? `quiet ${q}: mourning indoors` : 'quiet over');
    for (const n of this.people()) {
      const s = n.tl; if (!s) continue;
      if (s.mode === 'home' || s.mode === 'stay' || s.mode === 'inside') s.timer = Math.min(s.timer, rnd(0.5, 10));
    }
  }
  goIndoors(n) {
    const s = n.tl; const from = n.obj.position;
    if (s.spot && s.spot.taken === n) s.spot.taken = null;
    // the nearest doors (a few tried, not all: the paths are checked here, in one frame)
    let best = null;
    const doors = (this.spots || []).filter((sp) => sp.kind === 'door').map((sp) => ({ sp, q: this.spotPos(sp, V()) })).map((x) => ({ ...x, d: flatDist(x.q, from) }))
      .filter((x) => x.d < 55).sort((a, b) => a.d - b.d).slice(0, 3);
    for (const x of doors) { if (!this.standOk(x.q)) continue; const path = this.route(from, x.q); if (path) { best = { sp: x.sp, path }; break; } }
    this.leaveGroup(n); s.joinGroup = null;
    if (this.near(n, 14)) this.bubble(n, 'home', false);
    if (best) { s.door = best.sp; this.setWalk(n, best.path, WALK * 1.1, 'home'); s.mode = 'indoors'; return; }
    // no door near: he goes in where he is, once the hero is not close by
    s.door = null;
    // (not where the player sees him, within 80 m: doc 21 G2)
    if (this.seen(n.obj.position)) { s.mode = 'stay'; s.timer = 30; s.retryAt = this.t + 8; n.moving = false; return; }
    s.why = 'home'; this.arrive(n);
  }
  comeOut(n) {
    const s = n.tl; n.away = false; n.obj.visible = true; n.moving = true; this.counts.out++;
    s.mode = 'back'; const path = this.route(n.obj.position, s.home);
    if (path) this.setWalk(n, path, WALK, 'back');
    else if (!this.seen(n.obj.position) && !this.seen(s.home)) { n.obj.position.copy(s.home); this.rejoinHome(n); }
    else { s.home.copy(n.obj.position); s.homeGroup = null; s.homeSit = false; this.rejoinHome(n); }       // no way home in sight: here is home
  }

  // ---------------------------------------------------------------- trouble
  // a weapon drawn and pointed at people near the hero: panic (Crime 'brandish', no heat)
  // (not while he talks with someone: the menu open, or a person still answering him)
  watchWeapon(dt) {
    const h = this.hero; if (!h || !h.weapons || !h.weapons.drawn || (h.carry && h.carry.held) || (h.social && (h.social.menu || h.social.bubbles.size)) || (h.melee && h.melee.practiceOnly)) { this.aimT = 0; return; }
    if (this.t - this.brandT < 6) return;
    const swing = !!(h.melee && h.melee.attack);
    const s = this.state; const fwd = _a.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    let who = null;
    for (const n of this.people()) {
      if (n.away || n.busy) continue; const q = n.obj.position; const ox = q.x - s.pos.x, oz = q.z - s.pos.z, d = Math.hypot(ox, oz);
      if (d < 6 && (ox * fwd.x + oz * fwd.z) > 0.75 * d) { who = n; break; }
    }
    if (!who) { this.aimT = 0; return; }
    // held pointed at them a few seconds (a blade drawn in passing is not yet a threat), or swung at them
    this.aimT = (this.aimT || 0) + dt;
    if (this.aimT < 3 && !swing) return;
    this.brandT = this.t; this.aimT = 0;
    const a = h.actorFor ? h.actorFor('walker', who) : null;
    this.emit('Crime', { kind: 'brandish', pos: s.pos.clone(), victimId: a ? a.id : null, witnessed: true });
  }
  alarm(pos, radius, kind) {
    const list = this.people(); const hit = [];
    for (const n of list) {
      const s = n.tl; if (!s || n.away || s.mode === 'report') continue;          // (a witness running to the watch: heat_witness.js)
      const h = this.hero; if (h && h.melee && [...h.melee.spars.values()].some((x) => !x.over && x.actor.ref === n)) continue;
      const d = flatDist(n.obj.position, pos); if (d > radius) continue;
      hit.push({ n, d });
    }
    if (!hit.length) return;
    hit.sort((a, b) => a.d - b.d);
    this.alarmT = this.t;
    const h = this.hero; if (h && h.social && h.social.menu && hit.some((x) => x.n === h.social.menu.a.ref)) h.social.close();
    let braves = 0, screamer = null, braveOne = null, cowerer = null;
    for (const { n, d } of hit) {
      const s = n.tl; const calm = this.t + rnd(20, 40);
      s.danger = pos.clone(); s.calmAt = Math.max(s.calmAt || 0, calm);
      if (n.busy) continue;
      if (s.mode === 'afraid' || s.mode === 'cower' || s.mode === 'brave' || (s.walking && (s.why === 'flee' || s.why === 'brave'))) {
        // already in it: one who stood afraid close by runs on
        if (s.mode === 'afraid' && d < 9) this.flee(n, pos);
        continue;
      }
      if (s.spot && s.spot.taken === n) s.spot.taken = null;
      if (s.joinGroup) { const i = s.joinGroup.members.indexOf(n); if (i >= 0) s.joinGroup.members.splice(i, 1); s.joinGroup = null; }
      this.leaveGroup(n);
      if (s.role === 'brave' && braves < 2 && kind !== 'theft') { braves++; this.standUp(n, pos); braveOne = braveOne || n; continue; }
      if ((s.role === 'elder' && d < 7) || (d < 4 && Math.random() < 0.35)) { this.cower(n); cowerer = cowerer || n; continue; }
      this.flee(n, pos); if (s.mode === 'flee') screamer = screamer || n; else cowerer = cowerer || n;
    }
    // what is heard: one scream (and the brave man's shout), not one for each
    if (this.t - this.toastT > 3) {
      this.toastT = this.t;
      if (screamer) this.bubble(screamer, kind === 'brandish' ? 'scream_brandish' : kind === 'fight' ? 'scream_fight' : kind === 'shove' ? 'scream_shove' : 'scream', true);
      if (cowerer) this.bubble(cowerer, kind === 'shove' ? 'cower_shove' : 'cower', !screamer);
      if (braveOne) this.bubble(braveOne, 'brave', !screamer && !cowerer);
    }
    this.log.push(`alarm ${kind} r ${radius}: ${hit.map((x) => x.n.c.short + ' ' + x.n.tl.mode).join(', ')}`);
  }
  flee(n, from) {
    const s = n.tl; const p = n.obj.position;
    let away = _d.set(p.x - from.x, 0, p.z - from.z); if (away.lengthSq() < 0.01) away.set(Math.random() - 0.5, 0, Math.random() - 0.5); away.normalize();
    const a0 = Math.atan2(away.x, away.z);
    // two who stood together (a talking pair) run apart, not into each other: each leans away from the nearest one beside him
    let near = null, nd = 2.2; for (const m of this.live || this.people()) if (m !== n && m.obj && !m.away) { const d = Math.hypot(m.obj.position.x - p.x, m.obj.position.z - p.z); if (d < nd) { nd = d; near = m.obj.position; } }
    const lean = near ? ((near.x - p.x) * Math.cos(a0) - (near.z - p.z) * Math.sin(a0) > 0 ? -0.32 : 0.32) : 0;
    for (const dist of [20, 12]) for (const da of [lean, lean + 0.55, lean - 0.55, lean + 1.1, lean - 1.1]) {
      const q = V(p.x + Math.sin(a0 + da) * dist, p.y, p.z + Math.cos(a0 + da) * dist);
      if (!this.standOk(q) || this.crowded(q, n)) continue;
      if ((this.live || this.people()).some((m) => m !== n && m.tl && m.tl.mode === 'flee' && m.tl.path.length && Math.hypot(m.tl.path[m.tl.path.length - 1].x - q.x, m.tl.path[m.tl.path.length - 1].z - q.z) < 1)) continue;          // (another one runs to just there: they stood in each other)
      if (this.clear(p, q)) { this.uncower(n); this.setWalk(n, [q], RUN * rnd(0.9, 1.08), 'flee'); s.mode = 'flee'; return; }
    }
    this.cower(n);
  }
  cower(n) {
    const s = n.tl; s.mode = 'cower'; s.walking = false; n.moving = true; this.counts.cowered++;
    if (n.rig && n.rig.anim && n.rig.anim.by.crouch_walk && setClip(n.rig, 'crouch_walk')) {
      const act = n.rig.anim.act.crouch_walk; act.time = n.rig.anim.by.crouch_walk.duration * 0.3; act.timeScale = 0; s.cowerClip = true;
    }
  }
  uncower(n) {
    const s = n.tl; if (!s.cowerClip) return; s.cowerClip = false;
    if (n.rig && n.rig.anim && n.rig.anim.act.crouch_walk) n.rig.anim.act.crouch_walk.timeScale = 1;
    if (n.rig) setClip(n.rig, null);
  }
  standUp(n, at) {
    const s = n.tl; const p = n.obj.position; this.counts.brave++;
    const to = _d.set(p.x - at.x, 0, p.z - at.z); const d = to.length();
    if (d > 5.5) {
      const q = V(at.x, p.y, at.z).addScaledVector(to.normalize(), 4.5);
      if (this.standOk(q) && this.clear(p, q)) { this.setWalk(n, [q], WALK * 1.5, 'brave'); s.mode = 'stepping'; return; }
    }
    s.mode = 'brave'; s.walking = false; n.moving = true;
  }
  calm(n) {
    const s = n.tl; this.uncower(n);
    s.danger = null; s.walking = false;
    if (this.near(n, 12)) this.bubble(n, 'calm', false);
    s.mode = 'stay'; this.goBack(n);
  }

  // ---------------------------------------------------------------- a horse or a chariot coming: people step aside
  giveWay() {
    const h = this.hero; const m = h && h.mount; if (!m || !(m.riding || m.driving)) return;
    const x = m.riding ? m.horse : m.chariot; if (!x || !x.pos) return;
    const fx = Math.sin(x.yaw), fz = Math.cos(x.yaw); const reach = 7 + Math.abs(x.speed || 0) * 1.5;
    for (const n of this.people()) {
      const s = n.tl; if (!s || n.away || n.busy || s.mode === 'report') continue; const dodges = s.walking && s.why === 'dodge';
      const p = n.obj.position; const rx = p.x - x.pos.x, rz = p.z - x.pos.z;
      const along = rx * fx + rz * fz, lat = rx * fz - rz * fx;            // ahead, and to the right (+) of the line
      if (along < -1 || along > reach || Math.abs(lat) > (dodges ? 1 : 2.2)) continue;
      // (one on his way aside is let go on, but not through the horse: pushed out of it to its other side, he walked against its flank on the spot)
      if (dodges) { const e = s.path[s.path.length - 1]; if (!e || ((e.x - x.pos.x) * fz - (e.z - x.pos.z) * fx) * lat >= 0) continue; }
      // to 3.2 m off the line on his side, or a little nearer or farther, where nobody stands and nobody is in between; else on the other side; else among them, for the horse comes
      for (let k = 0; k < ASIDE.length + ASIDE_ANY.length; k++) {
        const open = k < ASIDE.length, [side, to, on] = open ? ASIDE[k] : ASIDE_ANY[k - ASIDE.length], sd = lat >= 0 ? side : -side, off = to - sd * lat, at = (u) => V(p.x + (fz * sd * off + fx * on) * u, p.y, p.z + (fz * on - fx * sd * off) * u), q = at(1);
        if (open && side < 0 && along < 2 + off * Math.abs(x.speed || 0) / 3) continue;          // (no time left to cross before it)
        if (open && (this.crowded(q, n, 0.75) || (Math.abs(off) > 1.4 && to + Math.abs(lat) > 3.4 && this.crowded(at(0.5), n, 0.75)))) continue;
        if (!this.standOk(q) || !this.clear(p, q)) continue;
        if (s.spot && s.spot.taken === n) s.spot.taken = null;
        if (s.joinGroup) { const i = s.joinGroup.members.indexOf(n); if (i >= 0) s.joinGroup.members.splice(i, 1); s.joinGroup = null; }
        this.leaveGroup(n); this.uncower(n);
        this.setWalk(n, [q], RUN * 0.8, 'dodge'); s.mode = 'dodge';
        if (this.t - s.said > 4) { s.said = this.t; this.bubble(n, 'dodge', false); }
        this.log.push(`${n.c.short} steps out of the way`);
        break;
      }
    }
  }

  // ---------------------------------------------------------------- the hero runs into someone
  bumps(dt) {
    const h = this.hero; const st = this.state; if (!h) return;
    const running = st.speed > 2.4;
    const fwd = _a.set(Math.sin(st.yaw), 0, Math.cos(st.yaw));
    for (const n of this.people()) {
      const s = n.tl; if (n.away || !s || s.stumble > 0) continue;
      const q = n.obj.position; const ox = q.x - st.pos.x, oz = q.z - st.pos.z, d = Math.hypot(ox, oz);
      // the hero's step stops at 0.55 m from a person (main.js bumpInto): at a slow frame rate a running step stops
      // short of that, with his name in state.blocked
      const touch = d < 0.85 || (st.blocked === n.c.short && d < 0.6 + st.speed * 0.3);
      if (!touch) { if (n === this.pushed) this.pushT = 0; continue; }
      if (running && ox * fwd.x + oz * fwd.z > 0.2 * d) {
        // a stumble: knocked half a metre on, a cry
        s.stumble = 0.8; this.counts.bumps++;
        const k = q.clone().addScaledVector(fwd, 0.55);
        if (this.standOk(k) && this.clear(q, k)) { q.x = k.x; q.z = k.z; }
        if (this.t - s.said > 2.5) { s.said = this.t; this.bubble(n, 'bump', true); }
        this.log.push('bumped ' + n.c.short);
      } else if (!running && st.speed > 0.3 && !n.sitting && s.mode !== 'cower') {
        // pushing into him at a walk: after a moment he steps aside with a word
        if (this.pushed !== n) { this.pushed = n; this.pushT = 0; }
        this.pushT += dt;
        if (this.pushT > 1.0) {
          this.pushT = 0; const side = V(-fwd.z, 0, fwd.x); if (side.x * ox + side.z * oz < 0) side.negate();
          const k = q.clone().addScaledVector(side, 0.8);
          if (this.standOk(k) && this.clear(q, k)) { q.x = k.x; q.z = k.z; if (!s.walking && s.mode === 'home') { s.home.copy(q); } }
          if (this.t - s.said > 4) { s.said = this.t; this.bubble(n, 'push', false); }
        }
      }
    }
  }
  bubble(n, key, toast) {
    const h = this.hero; const text = this.line(key);
    if (h && h.social) h.social.say(h.actorFor('walker', n), text);
    if (toast && !(this.near(n, 25) && this.seen(n.obj.position))) { const t = `${n.c.short}: ${text}`; if (h) h.toast(t, 2.5); else if (this.game) this.game.hud.toast(t, 2.5); }
    this.lastLine = text;
  }

  // ---------------------------------------------------------------- after main.js posed the people: the bodies
  pose() {
    for (const n of this.people()) {
      const s = n.tl; if (!s || n.away || !n.rig || skipped(n.rig) || n.busy) continue;
      if (s.stumble > 0) { const k = Math.sin((s.stumble / 0.8) * Math.PI); applyPose(n.rig, n.obj, scalePose(MOVES.flinch, k)); n.rig.root.rotation.x = -0.25 * k; continue; }
      if (s.mode === 'cower') applyPose(n.rig, n.obj, COWER);
      else if (s.mode === 'afraid') applyPose(n.rig, n.obj, AFRAID);
      else if (s.mode === 'brave') applyPose(n.rig, n.obj, MOVES.readyFists);
      else if (s.mode === 'stay' && s.kind === 'shrine') applyPose(n.rig, n.obj, MOVES.namaste);
    }
  }
  // the floating origin moved by d
  shift(d) {
    for (const n of this.people()) { const s = n.tl; if (!s) continue; s.home.add(d); for (const q of s.path) q.add(d); if (s.danger) s.danger.add(d); }
  }

  // ---------------------------------------------------------------- hooks for the automatic test (test_crowd.mjs)
  testApi() {
    const T = this; const w = this.world;
    return {
      state: () => ({ t: +T.t.toFixed(2), hour: T.hour(), night: T.night, counts: { ...T.counts }, spots: T.spots ? T.spots.length : 0, line: T.lastLine || null, log: T.log.slice(-10),
        people: T.people().map((n) => {
          const p = n.obj.position; const g = w.heightAt(p, false), top = w.heightAt(p, true);
          return { id: n.c.id, name: n.c.short, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), ground: g, onGround: g !== null && Math.abs(p.y - g) < 0.35,
            inside: (top !== null && g !== null && top - g > 0.25) || !!T.c.treeAt(p, 0), mode: n.tl ? n.tl.mode : null, walking: !!(n.tl && n.tl.walking), why: n.tl ? n.tl.why : '',
            away: !!n.away, busy: !!n.busy, sitting: !!n.sitting, role: n.tl ? n.tl.role : null, dist: +flatDist(p, T.state.pos).toFixed(1) };
        }) }),
      setHour: (hr) => { T.hourSet = hr; const g = T.game; if (g && g.setHour) g.setHour(hr); return T.hour(); },
      clearHour: () => { T.hourSet = null; },
      // everyone at home starts an errand soon
      hurry: () => { for (const n of T.people()) if (n.tl && n.tl.mode === 'home') n.tl.timer = Math.random() * 2; T.planAt = 0; },
      // a Commotion (through game.bus like any other system) dx, dz metres from the hero, or at a walker
      commotion: (dx = 0, dz = 0, radius = 20, kind = 'fight') => { const p = T.state.pos.clone().add(V(dx, 0, dz)); T.emit('Commotion', { pos: p, radius, kind }); return T.counts.commotions; },
      commotionAt: (i, radius = 20) => { const n = T.people()[i]; if (!n) return null; const p = n.obj.position.clone().add(V(1.5, 0, 0)); T.emit('Commotion', { pos: p, radius, kind: 'fight' }); return n.c.short; },
      // the hero dist metres in front of (side 0) or beside (side 1) walker i, facing him
      heroTo: (i, dist = 1.6, side = 0) => {
        const n = T.people()[i]; const h = T.hero; if (!n || !h) return null;
        const p = n.obj.position; const y = n.obj.rotation.y + (side ? Math.PI / 2 : 0); const f = V(Math.sin(y), 0, Math.cos(y));
        const q = h.freeSpot(p.clone().addScaledVector(f, dist), 2, 0.3); h.state.pos.copy(q); h.state.yaw = h.state.camYaw = yawTo(q, p); h.state.speed = 0;
        return n.c.short;
      },
      talkingTo: () => { const h = T.hero; const m = h && h.social && h.social.menu; return m ? m.a.name() : null; },
      seenAt: (i) => { const n = T.people()[i]; return n ? T.seen(n.obj.position) : null; },
      calmNow: () => { for (const n of T.people()) if (n.tl && n.tl.calmAt) n.tl.calmAt = T.t; },
      bus: () => !!T.bus,
    };
  }
}
