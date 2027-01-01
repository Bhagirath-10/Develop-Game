// Raja-danda, the king's justice (doc 02 B6, doc 11 C4): the wanted level 0-5 and the town watch (nagara-rakshaka)
// that comes after the hero, GTA V style.
//   - Crimes come as `Crime` events on the bus (the contract of the GTA wave: { kind, pos (scene), victimId, witnessed }).
//     melee.js strikeInnocent emits strike_person; blows on a watchman (NpcHurt / NpcDown) are strike_guard /
//     down_guard / kill_guard here.  A crime on a person counts only if someone else saw it (a person within 30 m with
//     a line of sight, a watchman within 45 m); one on the watch is always seen.  Who saw it decides when the watch
//     knows (doc 18 CE4, heat_witness.js): a watchman at once, a guard blows the conch (at once), a townsman runs to the
//     watch post first (he can be stopped); `witnessed: true` on the event is at once, `false` never.
//   - The watch: men with staves (npc_x_watchman) come from out of the camera's view 35-50 m away, more with the level
//     (at most 6), and are replaced every ~8 s while some are down or left behind.  They chase the hero only while they
//     see him (45 m in their view, or 12 m; sneaking in cover hides him), else they search round where he was last seen.
//   - Escape: unseen for 12 + 6 x level seconds (twice as fast outside the search area of 40 + 25 x level m round the
//     last-seen place) and the level drops to 0; the watch walks off and is gone out of sight.
//   - Yield (the context button next to a watchman): pay the fine, a bribe at level 1-2, or run; no money: a night in
//     the cells.  Busted: a watchman's blow that would drop the hero is "seized by the watch" (fine, released nearby).
//   - HUD: five war drums under the Dharma wheel (red: they see him; grey, dashed and flashing: they search), what the
//     watch seeks under them, red dots and the search area on the minimap; drum beats that quicken with the level
//     (music.js).  The description, the lines the guards call and the hot places are heat_eyes.js's (doc 18 HUD6).
// Others only read `game.heat` ({ level, seen, lastSeen, searchRadius, guards() }) and listen to `HeatChanged`.
// Nothing here is saved; a new game, a load and a mission's retry clear it.
import { indoor } from '../indoor.js';
import * as THREE from 'three';
import { hw } from './heat_words.js';
import { actorsNear } from './actors.js';
import { WATER_Y } from './moves.js';
import { WatchEyes } from './heat_eyes.js';
import { Witnesses } from './heat_witness.js';
import { wallBetween } from './sight.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const fd = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const HEAT = {
  count: [0, 2, 3, 4, 5, 6],                    // watchmen on the hero by level
  max: 6, bodies: 8,                            // at most 6 standing at once; 8 bodies with the ones down
  speed: (L) => 3.2 + 0.25 * L,                 // m/s on the run
  blow: (L) => ({ dmg: 4 + 1.2 * L, every: 1.9 - 0.15 * L }),
  lose: (L) => 12 + 6 * L,                      // seconds unseen to lose them
  search: (L) => 40 + 25 * L,                   // metres round the last-seen place
  seeM: 45, nearM: 12, witnessM: 30, replaceS: 8, spawnR: [35, 50],
};
// the level a crime brings (from the level now)
const RULES = {
  strike_person: (L) => Math.max(L, 1), down_person: (L) => Math.max(L, 2), kill_person: (L) => Math.max(L, 2),
  strike_guard: (L) => Math.max(L, 2), down_guard: (L) => Math.max(L + 1, 2), kill_guard: (L) => Math.max(L + 1, 2),
  theft: (L) => Math.max(L, 1), horse_theft: (L) => Math.max(L, 2), trespass: (L) => Math.max(L, 1),
  recognised: (L) => Math.max(L, 1),           // known again in a hot place (heat_eyes.js), not a crime on the bus
};
// the watch's clothes over the soldier's body (madder-red upper cloth, a turmeric sash) and a bamboo staff
const UNIFORM = { Uttariya: [0.3, 0.025, 0.012], Sash: [0.55, 0.36, 0.03], Dhoti: [0.5, 0.45, 0.36] };
let staffGeo = null, staffMat = null;

export class Heat {
  constructor(g) {
    this.g = g; g.heat = this;
    this.level = 0; this.seen = false; this.lastSeen = null; this.unseenT = 0; this.seenHold = 0;
    this.list = []; this.pool = []; this.serial = 0;
    this.spawnT = 0; this.burst = 0; this.shoutT = 0; this.t = 0; this.hudT = 0;
    this.blowBy = null; this.busting = false; this.parley = null; this.log = [];
    this.heroF0 = V(); this.ai = (n, hero, dt) => this.think(n, hero, dt);
    this.eyes = new WatchEyes(this);
    this.wit = new Witnesses(this, HEAT);           // who saw it: a runner to the watch post, a guard's conch (CE4)
    const b = g.bus;
    b.on('Crime', (e) => this.onCrime(e));
    b.on('NpcHurt', (e) => { const n = this.watchman(e.entityId); if (n) this.crimeOnWatch('strike_guard', n); });
    b.on('NpcDown', (e) => { const n = this.watchman(e.entityId); if (n && !e.fled) this.crimeOnWatch(e.killed ? 'kill_guard' : 'down_guard', n); });
    for (const k of ['MissionRetry', 'MissionSkipped']) b.on(k, () => this.reset());
    b.on('MissionStarted', () => this.clear(true));
    // a watchman's blow that would drop the hero while he is wanted: seized, not dead (the hero's own block and parry
    // wrap this again in hero.js bridge(), so they come first)
    const hurt = g.sys.hurtHero.bind(g.sys);
    g.sys.hurtHero = (amount) => {
      if (this.busting) return;
      if (this.blowBy && this.level > 0 && g.sys.heroHp - amount <= 0) { this.bust(); return; }
      hurt(amount);
    };
    // E next to a watchman offers to yield (before the talk menu); 1-3 pick in the yield box
    const key = g.key.bind(g);
    g.key = (e) => {
      if (this.parley && !e.repeat && /^Digit[1-9]$/.test(e.code)) { const o = this.parley.opts[Number(e.code.slice(5)) - 1]; if (o) this.pick(o.id); return true; }
      if (e.code === 'KeyE' && !e.repeat && !this.parley && this.canYield()) { this.offerYield(); return true; }
      return key(e);
    };
  }
  get searchRadius() { return HEAT.search(this.level); }
  guards() { return this.list.filter((n) => !n.gone); }
  hotKm() { return this.eyes.hotKm(); }                 // the hot places for the radar (radar.js)
  lang() { return this.g.hud.lang || 'en'; }
  w(k, n) { return hw(this.lang(), k, n); }
  hero() { return this.g.c.heroControls || null; }
  watchman(id) { const n = id && this.g.npcs.get(id); return n && n.watch ? n : null; }
  isWatchId(vid) { return typeof vid === 'string' && !!this.watchman(vid.replace(/^mission:/, '')); }
  standing(n) { return !n.gone && !n.down && !n.dead && n.mode !== 'leave'; }
  emit() { this.g.bus.emit('HeatChanged', { level: this.level, seen: this.seen }); }

  // ------------------------------------------------------------ crimes
  // a mission's own fight (its foes, a defeat objective) and scenes / locked input bring no heat
  quiet() {
    const g = this.g;
    if (g.inputLocked() || g.cine || this.busting) return true;
    if (g.sys.activeDefeat().length) return true;
    for (const n of g.npcs.values()) if (!n.watch && n.task === 'fight_player' && !n.down && !n.dead && !n.gone) return true;
    return false;
  }
  crimeOnWatch(kind, n) { this.g.bus.emit('Crime', { kind, pos: this.g.sceneOf(n.pos), victimId: 'mission:' + n.id, witnessed: true }); }
  onCrime(e) {
    if (!e || !e.kind) return;
    let kind = e.kind;
    if (/_person$/.test(kind) && this.isWatchId(e.victimId)) kind = kind.replace(/_person$/, '_guard');
    const rule = RULES[kind];
    if (!rule) return;                                    // brandish and the like: panic, no heat
    if (this.quiet()) { this.log.push(`quiet ${kind}`); return; }
    const pos = e.pos || this.g.state.pos;
    // (who saw it: the witness module; a townsman's word comes later, through report(); nobody: the event says so to
    // the others who hear it, echoes.js and the like)
    let seen, v = null;
    if (/_guard$/.test(kind)) seen = true;
    else if (e.witnessed !== undefined) seen = !!e.witnessed;
    else { v = this.wit.onCrime(kind, pos, e.victimId); seen = v === true; if (v === false) e.witnessed = false; }
    this.log.push(`${kind} ${seen ? 'seen' : v === 'later' ? 'witness' : 'unseen'}`); if (this.log.length > 30) this.log.shift();
    if (!seen) return;
    this.raise(kind, V(pos.x, pos.y, pos.z).sub(this.g.root.position), true);
  }
  // the watch knows of a crime at crime (frame 0).  here: they know where the hero is (a watchman or a guard saw it, or
  // the witness tells them he is still near the place); else they search the place.  look: what he looked like then.
  raise(kind, crime, here, look) {
    if (this.parley) this.closeYield();
    const L0 = this.level, L = Math.min(5, RULES[kind](L0));
    this.heroF0.copy(this.g.state.pos).sub(this.g.root.position);
    if (here) this.lastSeen = (this.lastSeen || V()).copy(this.heroF0);
    else if (!this.lastSeen || L > L0) this.lastSeen = (this.lastSeen || V()).copy(crime);
    this.eyes.crime(crime, L > L0 ? (L0 === 0 ? 'new' : 'up') : null, look);
    const was = this.seen;
    if (here) { this.seen = true; this.seenHold = 3; }
    this.unseenT = 0;
    if (L > L0) {
      this.level = L; this.burst = Math.max(0, HEAT.count[L] - this.standingCount()); this.spawnT = Math.min(this.spawnT, 0.3);
      for (const n of this.list) if (n.mode === 'leave' && !n.down && !n.gone) this.enlist(n);   // the ones walking off turn back
      if (here) this.shout(L0 === 0 ? 'shout_halt' : 'shout_seize', true);
      this.emit();
    } else if (was !== this.seen) this.emit();
  }
  // a witness got to the watch post (heat_witness.js): the deed he saw counts now (not in a mission's own fight)
  report(kind, crime, near, look) {
    if (!RULES[kind]) return;
    if (this.quiet()) { this.log.push(`quiet ${kind}`); return; }
    this.log.push(`${kind} seen`); this.log.push('told'); if (this.log.length > 30) this.log.shift();
    this.raise(kind, crime, near, look);
  }
  // did anyone else see it?  a watchman within 45 m, a person within 30 m with a clear line to it
  witnessed(pos, victimId) {
    const g = this.g;
    const k = Math.min(2, (g.echoes && g.echoes.suspicion()) || 1);          // a Crooked hero with a trail of crimes is watched (echoes.js)
    for (const n of this.list) if (this.standing(n) && fd(g.sceneOf(n.pos), pos) < HEAT.seeM * k) return true;
    const h = this.hero(); if (!h) return false;
    const at = _c.copy(pos).setY(pos.y + 1.2);
    let tries = 0;
    for (const a of actorsNear(h, pos, HEAT.witnessM * k)) {
      if (a.id === victimId || a.down || (a.kind === 'mission' && a.ref.watch)) continue;
      if (++tries > 8) break;
      if (g.lineOfSight(a.head(_a), at)) return true;
    }
    return false;
  }

  // ------------------------------------------------------------ every step of the game (game.step)
  update(dt) {
    const g = this.g;
    this.t += dt;
    if (this.parley) this.updateYield();
    this.eyes.update(dt);
    this.wit.update(dt);
    if (!this.level && !this.list.length) { if (this.hudOn) this.drawHud(); return; }
    const hero = this.heroF0.copy(g.state.pos).sub(g.root.position);
    const frozen = g.inputLocked() || this.busting;
    // seen: any watchman sees him now (their own looks, think()); the moment of the crime counts for 3 s
    if (this.level > 0 && !frozen) {
      this.seenHold = Math.max(0, this.seenHold - dt);
      // (the moment of the crime keeps the marks solid but the last-seen place stays where it happened)
      // (where a watchman saw him at his last look, not where he is now: a jump between two looks is not seen)
      let eyes = null; for (const n of this.list) if (this.standing(n) && n.sees && n.sawAt) { eyes = n; break; }
      const now = !!eyes || this.seenHold > 0;
      if (now) {
        if (!this.seen && eyes) this.shout('shout_there');          // a watchman spotted him again
        if (eyes) this.lastSeen.copy(eyes.sawAt);
        this.unseenT = 0;
      } else {
        if (this.seen && this.standingCount()) this.shout('shout_search');
        const out = fd(hero, this.lastSeen) > this.searchRadius;
        this.unseenT += dt * (out ? 2 : 1) * this.eyes.loseK() * (indoor.on && indoor.on.hold ? 0 : 1);
        if (this.unseenT >= HEAT.lose(this.level)) { this.clear(false); }
      }
      if (now !== this.seen && this.level > 0) { this.seen = now; this.emit(); }
    }
    this.keepWatch(dt, hero, frozen);
    this.hudT -= dt; if (this.hudT <= 0) { this.hudT = 0.2; this.drawHud(); }
  }
  // the watchmen: bring more, send the far ones home, take the gone ones away out of sight
  keepWatch(dt, hero, frozen) {
    const g = this.g;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const n = this.list[i];
      if (n.gone) { this.list.splice(i, 1); continue; }
      if (n.loaded && !n.dressed) this.dress(n);
      const d = fd(n.pos, hero);
      if (n.down || n.dead) { n.downT = (n.downT || 0) + dt; if ((this.level === 0 || n.downT > 25) && (d > 80 || !this.inView(n.pos))) this.park(n); continue; }
      if (n.mode === 'leave') { if (d > 90 || (d > 40 && !this.inView(n.pos))) this.park(n); continue; }
      // left far behind (a horse outruns them): sent home unless he is still in their search area
      const dl = this.lastSeen ? fd(n.pos, this.lastSeen) : 0;
      if (d > 110 && dl > this.searchRadius + 20) this.park(n);
    }
    if (!this.level || frozen) return;
    const want = HEAT.count[this.level];
    if (this.standingCount() >= want) { this.burst = 0; return; }
    this.spawnT -= dt;
    if (this.spawnT > 0) return;
    if (this.list.length >= HEAT.bodies) {
      // room for one more: the farthest body lying out of sight goes
      const down = this.list.filter((n) => n.down || n.dead).sort((a, b) => fd(b.pos, hero) - fd(a.pos, hero))[0];
      if (down && !this.inView(down.pos)) this.park(down); else { this.spawnT = 1; return; }
    }
    const n = this.spawn(hero); if (!n) { this.spawnT = 0.6; return; }          // no hidden spot just now: look again soon
    this.log.push(`spawn ${Math.round(fd(n.pos, hero))} m ${this.inView(n.pos) ? 'in view' : 'unseen'}`);
    this.spawnT = this.burst > 0 ? (this.burst--, 1.2) : HEAT.replaceS;
  }
  standingCount() { let k = 0; for (const n of this.list) if (this.standing(n)) k++; return k; }
  // is the point (frame 0) in the camera's picture and in plain sight of it?
  inView(p) {
    const g = this.g; const s = _b.copy(p).add(g.root.position); s.y += 1.0;
    const q = _a.copy(s).project(g.camera);
    if (q.z > 1 || q.z < -1 || Math.abs(q.x) > 1.1 || Math.abs(q.y) > 1.1) return false;
    return true;
  }
  // ... with nothing solid between the camera and it
  plain(p) { const g = this.g; const s = V().copy(p).add(g.root.position); s.y += 1.0; return g.lineOfSight(g.camera.position.clone(), s); }
  // a spot out of view on open ground: 35-50 m from the hero (away from the last-seen place: round it, 30-70 m off him)
  spawnSpot(hero) {
    const g = this.g; const [r0, r1] = HEAT.spawnR;
    // (away from where he was last seen they come to that place, never straight to him: they do not know where he is)
    const centre = this.lastSeen && fd(this.lastSeen, hero) > 25 ? this.lastSeen : hero;
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = centre === hero ? r0 + Math.random() * (r1 - r0) : 10 + Math.random() * Math.min(40, this.searchRadius * 0.6);
      const p = V(centre.x + Math.sin(a) * r, centre.y, centre.z + Math.cos(a) * r);
      let q; try { q = g.onGround(g.free(p, 6, 0.8)); } catch { continue; }
      const dh = fd(q, hero);
      if (dh < 30 || dh > 70) continue;
      const gy = g.world.heightAt(g.sceneOf(q), false);
      if (gy !== null && gy < WATER_Y + 0.15) continue;
      if (this.inView(q) && this.plain(q)) continue;          // never out of thin air before his eyes: later, or from behind a house
      return q;
    }
    return null;
  }
  spawn(hero) {
    const g = this.g; const at = this.spawnSpot(hero); if (!at) return null;
    let n = this.pool.pop();
    if (n) { n.gone = false; g.root.add(n.obj); g.npcs.set(n.id, n); }
    else {
      const id = g.spawnNpc({ npcId: 'npc_x_watchman', model: 'watchman', localId: 'watchman', entityId: `watch_${++this.serial}` });
      n = g.npcs.get(id); if (!n) return null;
      n.watch = true; n.ai = this.ai;
    }
    g.placeNpc(n, at); n.home = at.clone();
    n.down = false; n.dead = false; n.hurt = false; n.hp = 100; n.downT = 0; n.downFor = undefined; n.downsLeft = undefined;
    n.obj.rotation.z = 0; n.yaw = Math.atan2(hero.x - at.x, hero.z - at.z); n.obj.rotation.y = n.yaw;
    this.enlist(n);
    n.sees = false; n.losT = Math.random() * 0.3; n.hitT = 1.2; n.goal = null;
    this.list.push(n);
    return n;
  }
  enlist(n) { n.mode = 'search'; n.task = 'fight_player'; n.faceTarget = null; }
  // out of the world, kept for the next one (no new body to load)
  park(n) {
    const g = this.g; const i = this.list.indexOf(n); if (i >= 0) this.list.splice(i, 1);
    if (g.npcs.get(n.id) === n) g.despawnNpc(n.id); else n.gone = true;
    n.task = null; n.mode = 'parked'; n.faceTarget = null;
    if (this.pool.length < HEAT.bodies && n.watch) this.pool.push(n);
  }
  dress(n) {
    n.dressed = true;
    if (n.rig) n.rig.root.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) { const c = UNIFORM[(m.name || '').replace(/\.\d+$/, '')]; if (c && m.color) m.color.setRGB(c[0], c[1], c[2]); }
    });
    if (!staffGeo) { staffGeo = new THREE.CylinderGeometry(0.022, 0.028, 1.85, 6).translate(0, 0.92, 0); staffMat = new THREE.MeshStandardMaterial({ color: 0x6b4a26, roughness: 0.9 }); }
    const s = new THREE.Mesh(staffGeo, staffMat); s.position.set(-0.3, 0.02, 0.18); s.rotation.z = -0.06; s.castShadow = false; s.name = 'danda';
    n.obj.add(s);
  }

  // ------------------------------------------------------------ a watchman's mind (systems.npcTask calls n.ai first)
  think(n, hero, dt) {
    const g = this.g;
    if (n.mode === 'parked') return true;
    const d = fd(n.pos, hero);
    if (n.mode === 'leave') {
      // walks off, away from the hero, at a walk
      const away = _a.set(n.pos.x - hero.x, 0, n.pos.z - hero.z); if (away.lengthSq() < 1e-4) away.set(1, 0, 0);
      if (!n.goal) n.goal = V();
      if (g.sys.ways.on) n.goal.copy(g.sys.ways.fleeTo(n, hero, 6)); else n.goal.copy(n.pos).addScaledVector(away.normalize(), 6);
      g.sys.step(n, n.goal, dt, 1.35, 0); n.faceTarget = null;
      return true;
    }
    if (g.inputLocked() || this.busting || this.level === 0) { n.faceTarget = null; return true; }
    if (this.parley) { this.look(n, hero); return true; }
    if (indoor.on && indoor.on.hold) { n.sees = false; return g.doors.holds(n, dt); }          // (he went into a house before their eyes: they stand at its door, town_doors.js)
    n.losT -= dt;
    if (n.losT <= 0) { n.losT = 0.3 + Math.random() * 0.1; n.sees = this.sees(n, d); if (n.sees) (n.sawAt || (n.sawAt = V())).copy(hero); }
    const L = this.level; const run = HEAT.speed(L);
    if (n.sees) {
      n.mode = 'chase'; n.goal = null;
      if (d > 1.6) g.sys.step(n, hero, dt, run, 1.6);
      this.look(n, hero);
      n.hitT = (n.hitT ?? 1.2) - dt;
      if (d <= 1.9 && n.hitT <= 0 && !wallBetween(g.c.wallAhead, g.sceneOf(n.pos), g.state.pos)) {      // no blow through a wall (doc 21 C3)
        const b = HEAT.blow(L); n.hitT = b.every;
        this.blowBy = n; try { g.sys.hurtHero(b.dmg); } finally { this.blowBy = null; }
      }
      return true;
    }
    // search: to where he was last seen, then about it
    n.mode = 'search'; n.faceTarget = null; n.hitT = Math.max(n.hitT ?? 0, 0.6);
    const ls = this.lastSeen || hero;
    if (!n.goal) n.goal = this.eyes.firstLook(n, ls) || ls.clone();          // the hot places first (heat_eyes.js)
    if (fd(n.pos, n.goal) < 1.5 || (n.goalT = (n.goalT || 0) + dt) > 12) {
      const hp = this.eyes.firstLook(n, ls);
      if (hp) n.goal.copy(hp);
      else { const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * Math.min(18, this.searchRadius * 0.3); n.goal.set(ls.x + Math.sin(a) * r, ls.y, ls.z + Math.cos(a) * r); }
      n.goalT = 0;
    }
    g.sys.step(n, n.goal, dt, fd(n.pos, ls) > 15 ? run * 0.85 : 1.8, 0);
    return true;
  }
  look(n, hero) { if (!n.faceTarget) n.faceTarget = V(); n.faceTarget.copy(hero); }
  // does this watchman see the hero?  in his view within 45 m (game.watcherSees, which sneaking shortens to 20 m), or
  // within 12 m with a clear line (crouched there: only within 8 m), or close enough to touch
  sees(n, d) {
    if (indoor.on) return false;          // (nobody sees through a door)
    const g = this.g; const h = this.hero();
    if (d < 2.5) return !wallBetween(g.c.wallAhead, g.sceneOf(n.pos), g.state.pos) && g.lineOfSight(g.headOf(n), _c.copy(g.state.pos).add({ x: 0, y: 1.0, z: 0 }));    // close, but not through a wall (doc 21 C5)
    if (d > HEAT.seeM) return false;
    const low = !!(h && (h.moves.crouch || h.moves.swim));
    if (d < HEAT.nearM && (!low || d < 8)) {
      const chest = _c.copy(g.state.pos); chest.y += low ? 0.8 : 1.2;
      if (g.lineOfSight(g.headOf(n), chest)) return true;
    }
    return g.watcherSees(n) !== null;
  }

  // ------------------------------------------------------------ ending it: lost them, a clean slate, seized
  clear(quietly) {
    const was = this.level;
    this.level = 0; this.seen = false; this.unseenT = 0; this.seenHold = 0; this.burst = 0;
    if (this.parley) this.closeYield();
    if (quietly) { this.eyes.forgive(); this.wit.forgive(); }   // the fine, a bribe, the cells, seized, a new mission: forgiven
    for (const n of this.list) if (!n.down && !n.dead) { n.mode = 'leave'; n.task = null; n.faceTarget = null; n.goal = null; n.sees = false; n.hotSeen = null; }
    if (was > 0) {
      if (!quietly) this.g.hud.toast(this.w('lost'), 3);
      this.lastSeen = null; this.log.push(quietly ? 'cleared' : 'lost'); this.emit();
    }
    this.drawHud();
  }
  // everything gone at once (a new game, a load, a retry, after the cells or being seized)
  // (keep: seized or a night in the cells: the places stay hot till dawn)
  reset(keep) {
    const was = this.level;
    this.clear(true);
    for (const n of [...this.list]) this.park(n);
    this.lastSeen = null; if (keep) this.eyes.forgive(); else { this.eyes.reset(); this.wit.reset(); }
    if (was > 0) this.emit();
  }
  canPay(n) { const g = this.g; return g.purse ? g.purse.can(n) : g.money >= n - 1e-9; }
  pay(n, why) {
    const g = this.g; if (n <= 0) return true;
    if (g.purse) return g.purse.spend(n, why);
    if (g.money < n - 1e-9) return false;
    g.money = Math.round((g.money - n) * 100) / 100; return true;
  }
  wealth() { const g = this.g; return Math.max(0, Number(g.money) || 0); }
  bust() {
    const g = this.g; if (this.busting) return;
    this.busting = true; const L = Math.max(1, this.level);
    if (this.parley) this.closeYield();
    this.log.push('busted');
    g.fadeThen(() => {
      const fine = Math.min(this.wealth(), 2 * L);
      this.pay(fine, 'fine');
      // released a little way off, on open ground
      const hero = g.heroF0(); const a = Math.random() * Math.PI * 2;
      let q = V(hero.x + Math.sin(a) * 14, hero.y, hero.z + Math.cos(a) * 14);
      try { q = g.onGround(g.free(q, 8, 0.8)); } catch { q = hero; }
      g.placeHero(q);
      g.sys.heroHp = 60;
      this.busting = false;
      this.reset(true);
      g.hud.toast(fine > 0 ? this.w('busted_fine', fine) : this.w('busted_free'), 4);
      g.bus.emit('Busted', { fine, level: L });
    });
  }

  // ------------------------------------------------------------ yield (the context button next to a watchman)
  nearestGuard(r) {
    let best = null, bd = r; const hero = this.heroF0.copy(this.g.state.pos).sub(this.g.root.position);
    for (const n of this.list) { if (!this.standing(n)) continue; const d = fd(n.pos, hero); if (d < bd) { bd = d; best = n; } }
    return best;
  }
  canYield() {
    const g = this.g, h = this.hero();
    if (this.level <= 0 || this.busting || this.parley || g.choice || g.inputLocked()) return false;
    if (h && (h.mount.riding || h.mount.driving)) return false;
    // by his own horse or chariot the context button gets on it (a flight from the watch, GTA style); a step away, it yields
    if (h && (h.mount.horseNear(3) || h.mount.chariotNear())) return false;
    // so with a horse or a cart that is not his, when the button says "Take" (rides.js)
    if (h && h.rides && h.rides.contextAction()) return false;
    return !!this.nearestGuard(4);
  }
  offerYield() {
    const g = this.g; if (!this.canYield()) return false;
    const L = this.level; const fine = L, bribe = L / 2;
    const opts = [{ id: 'fine', label: this.canPay(fine) ? this.w('pay_fine', fine) : this.w('pay_cells', fine) }];
    if (L <= 2 && this.canPay(bribe)) opts.push({ id: 'bribe', label: this.w('bribe', bribe) });
    opts.push({ id: 'run', label: this.w('run') });
    this.parley = { opts, guard: this.nearestGuard(4) };
    g.hud.choices(opts, (id) => this.pick(id), { q: this.w('yield_q') });          // (as a toast it was gone after 2.5 s, the answers stayed without a question)
    this.log.push('yield');
    return true;
  }
  updateYield() {
    const n = this.parley.guard; const hero = this.heroF0.copy(this.g.state.pos).sub(this.g.root.position);
    const h = this.hero();
    if (!n || !this.standing(n) || fd(n.pos, hero) > 6 || this.level === 0 || this.g.choice || (h && (h.mount.riding || h.mount.driving))) this.closeYield();   // in the saddle: away, not yielding
  }
  closeYield() { if (!this.parley) return; this.parley = null; if (!this.g.choice) this.g.hud.choices(null); }
  pick(id) {
    const g = this.g; const L = this.level; if (!this.parley) return;
    this.closeYield();
    const h = this.hero();
    if (id === 'run' || L <= 0) { this.log.push('ran'); return; }
    if (id === 'bribe' && L <= 2 && this.pay(L / 2, 'bribe')) {
      if (h) h.addDharma(-2, 'bribed the watch');
      g.hud.toast(this.w('bribe_taken', L / 2), 3); this.log.push('bribed'); this.clear(true); return;
    }
    if (this.pay(L, 'fine')) {
      if (h) h.addDharma(1, 'yielded to the law');
      g.hud.toast(this.w('fine_paid', L), 3); this.log.push('fined'); this.clear(true); return;
    }
    // no money: a night in the cells (time passes, the things are kept)
    this.log.push('cells');
    g.hud.toast(this.w('cells'), 3);
    this.busting = true;
    g.fadeThen(() => {
      if (g.hour >= 6) g.sys.restDay();
      g.setHour(6);
      g.sys.heroHp = Math.max(g.sys.heroHp, 80);
      this.busting = false; this.reset(true);
      g.hud.toast(this.w('released'), 4);
    });
  }

  // ------------------------------------------------------------ the HUD: five war drums under the Dharma wheel (doc 18 HUD6)
  shout(k, force) {
    if (!force && this.t - this.shoutT < 6) return;
    this.shoutT = this.t; this.g.hud.toast(this.w(k), 2.2); this.lastShout = k;
  }
  drawHud() {
    const g = this.g; const L = this.level;
    if (!this.el) {
      if (!document.getElementById('g-heat-css')) {
        const st = document.createElement('style'); st.id = 'g-heat-css';
        // a drum: a kettle body (round at the foot) with its pale skin on top; red while they see him, grey and
        // dashed while they search (shape and colour, not colour alone: Settings > Colour-safe marks, access.js)
        st.textContent = '.g-heat{position:fixed;right:12px;top:200px;display:none;flex-wrap:wrap;justify-content:flex-end;gap:7px 5px;padding:6px 6px 3px;zoom:var(--hud);pointer-events:none;z-index:3;max-width:190px}' +
          '.g-heat.on{display:flex}.g-heat i{display:block;position:relative;width:15px;height:12px;margin-top:2px;border-radius:2px 2px 8px 8px/2px 2px 10px 10px;background:rgba(244,234,214,0.12);border:1px solid rgba(0,0,0,0.6);box-shadow:0 1px 2px rgba(0,0,0,0.6)}' +
          '.g-heat i::before{content:"";position:absolute;left:-2px;right:-2px;top:-4px;height:4px;border-radius:50%;background:rgba(244,234,214,0.22);border:1px solid rgba(0,0,0,0.6)}' +
          '.g-heat i.f{background:linear-gradient(#e0603e,#9c2a17 70%,#5e170b);border-color:#2a0d06}.g-heat i.f::before{background:#f1dfc0}' +
          '.g-heat.unseen i.f{background:linear-gradient(#a7a199,#6a645c 70%,#45403a);border-style:dashed;border-color:#1b1814;animation:g-heat-blink 0.7s steps(2,jump-none) infinite}' +
          '.g-heat.unseen i.f::before{background:#cfc8bb;border-style:dashed}' +
          '.g-heat b{flex:1 0 100%;text-align:right;font:600 12px/1.25 system-ui,sans-serif;color:#f6eedd;text-shadow:0 1px 2px #000,0 0 6px #000;white-space:nowrap}.g-heat b:empty{display:none}' +
          '@keyframes g-heat-blink{0%{opacity:1}100%{opacity:0.3}}' +
          'body:has(#game-ui.cine) .g-heat{opacity:0}';
        document.head.appendChild(st);
      }
      this.el = document.createElement('div'); this.el.className = 'g-heat';
      this.el.innerHTML = '<i></i><i></i><i></i><i></i><i></i><b></b>';
      (g.hud.root || document.body).appendChild(this.el);
      this.marks = [...this.el.querySelectorAll('i')]; this.chipEl = this.el.querySelector('b');
    }
    const on = L > 0;
    if (on !== this.hudOn) { this.el.classList.toggle('on', on); this.hudOn = on; }
    if (!on) return;
    const key = `${L}${this.seen ? 's' : 'u'}`;
    if (key !== this.hudKey) {
      this.hudKey = key;
      this.marks.forEach((m, i) => m.classList.toggle('f', i < L));
      this.el.classList.toggle('unseen', !this.seen);
      this.el.title = `${this.w('title')}: ${this.w('level')[L] || L}`;
    }
    const chip = this.eyes.chip(); if (this.chipEl.textContent !== chip) this.chipEl.textContent = chip;
    // under the Dharma wheel when it shows, else under the minimap
    if ((this.placeT = (this.placeT || 0) - 1) <= 0) {
      this.placeT = 5;
      const dh = g.hud.dharmaBox, mm = document.getElementById('minimap');
      const r = dh && dh.classList.contains('on') ? dh.getBoundingClientRect() : mm ? mm.getBoundingClientRect() : null;
      const z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud')) || 1;
      if (r && r.height) this.el.style.top = `${Math.round((r.bottom + 4) / z)}px`;
    }
  }
  // the minimap (game.drawMinimap): the watch as red dots (flashing while unseen) and the search area round the
  // last-seen place
  drawMinimap(ctx, W, km, k) {
    if (!this.level && !this.list.length) return;
    const g = this.g; const half = W / 2, edge = half - 10;
    if (this.level > 0 && !this.seen && this.lastSeen) {
      const p = g.f0ToKm(this.lastSeen); const x = (p.x - km.x) * 1000 * k + half, y = half - (p.y - km.y) * 1000 * k;
      ctx.save(); ctx.fillStyle = 'rgba(224,74,47,0.13)'; ctx.strokeStyle = 'rgba(224,74,47,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.arc(x, y, this.searchRadius * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    const blink = !this.seen && this.level > 0 && Math.floor(performance.now() / 350) % 2;
    for (const n of this.list) {
      if (n.gone || n.down || n.dead || n.mode === 'leave') continue;
      const p = g.f0ToKm(n.pos); let x = (p.x - km.x) * 1000 * k, y = -(p.y - km.y) * 1000 * k; const d = Math.hypot(x, y);
      if (d > edge) { x *= edge / d; y *= edge / d; }
      ctx.fillStyle = blink ? 'rgba(224,74,47,0.35)' : '#e04a2f'; ctx.strokeStyle = '#1b140d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x + half, y + half, 7, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
    }
  }

  // ------------------------------------------------------------ hooks for the automatic test (test_heat.mjs)
  testApi() {
    const H = this, g = this.g;
    const r1 = (v) => Math.round(v * 10) / 10;
    return {
      state: () => {
        const hero = g.heroF0();
        return { level: H.level, seen: H.seen, unseenT: r1(H.unseenT), lose: HEAT.lose(H.level), searchRadius: H.searchRadius, lastSeen: H.lastSeen ? r1(fd(H.lastSeen, hero)) : null,
          guards: H.list.map((n) => ({ id: n.id, mode: n.mode, sees: !!n.sees, task: n.task, down: !!n.down, hp: Math.round(n.hp ?? 100), loaded: !!n.loaded, dist: r1(fd(n.pos, hero)), inView: H.inView(n.pos) })),
          pool: H.pool.length, parley: H.parley ? H.parley.opts.map((o) => o.id) : null, canYield: H.canYield(), busting: H.busting, log: H.log.slice(-12),
          hud: H.el ? { on: H.el.classList.contains('on'), filled: H.el.querySelectorAll('i.f').length, unseen: H.el.classList.contains('unseen') } : null,
          money: g.money, hp: Math.round(g.sys.heroHp), hour: g.hour, day: g.sys.day, shout: H.lastShout || null, eyes: H.eyes.state(), wit: H.wit.state() };
      },
      crime: (kind, witnessed) => { g.bus.emit('Crime', { kind, pos: g.state.pos.clone(), victimId: null, witnessed }); return H.level; },
      // a watchman (the nearest standing one) put next to the hero, facing him
      guardTo: (dist = 1.8) => {
        const n = H.list.find((x) => H.standing(x)); if (!n) return null;
        const hero = g.heroF0(); const f = V(Math.sin(g.state.yaw), 0, Math.cos(g.state.yaw));
        const p = g.onGround(g.free(hero.clone().addScaledVector(f, dist), 1.5, 0.3)); g.placeNpc(n, p); n.yaw = Math.atan2(hero.x - p.x, hero.z - p.z); n.obj.rotation.y = n.yaw;
        return n.id;
      },
      // the hero turns to the nearest standing watchman (the camera behind him looks at the chase)
      faceGuard: () => {
        const hero = g.heroF0(); const n = H.list.filter((x) => H.standing(x)).sort((a, b) => fd(a.pos, hero) - fd(b.pos, hero))[0]; if (!n) return false;
        g.state.yaw = g.state.camYaw = Math.atan2(n.pos.x - hero.x, n.pos.z - hero.z); return true;
      },
      setMoney: (n) => { g.money = n; },
      // the next dawn (a night passes: the hot places end)
      dawn: () => { g.sys.restDay(); g.setHour(6.5); H.eyes.senseT = 0; return H.eyes.hot.length; },
      setHp: (n) => { g.sys.heroHp = n; },
      reset: () => H.reset(),
      pick: (id) => H.pick(id),
      wit: H.wit.testApi(),
      _h: H,
    };
  }
}
