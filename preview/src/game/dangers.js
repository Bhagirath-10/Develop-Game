// Dangers of a mission's own, asked for with plain params of any objective (the C# runtime needs none of it):
//   comes_and_goes   somebody comes and goes: { "who": "kanaka", "away_m": 24 | "to": "loc_x", "gone_s": 14, "stay_s": 7 }.
//                    He stands away, walks to the place, looks round, and goes again.  He is one of the objective's
//                    watchers; with sight_m he sees no farther than that (a lamp at night).
//   falling_branches burning wood falls near the hero: a red ring first, a second and a bit later the beam.
//                    true, or { "at": "loc_x", "within_m": 35, "every_s": 5 }
//   fire_front       a line of fire comes after him: { "model": "wood_on_fire_70", "speed": 2.4, "behind_m": 40 }
// And whoever walks into a burning house or a burning wood is burnt (every spawned prop of big_scenes.js that burns).
// Cost: a ring and a beam (3 draw calls, 200 triangles), the line of fire 2; nothing when no param asks.
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { bigProp, makeFire, layFire } from './big_scenes.js';
import { WATER_Y } from './player/moves.js';

const flat = (v) => new THREE.Vector3(v.x, 0, v.z);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const P = (d, k) => (d && d.params ? d.params[k] : undefined);
const WORDS = {
  comes: { en: 'He is coming. Out of his sight!', hi: 'वह आ रहा है। छिप जाओ!' }, gone: { en: 'He is gone. Go back.', hi: 'वह चला गया। लौट आओ।' },
  hot: { en: 'Too hot! Keep back.', hi: 'बहुत आँच है! पीछे हटो।' }, front: { en: 'The fire comes behind you. Run!', hi: 'आग पीछे आ रही है। भागो!' }, beam: { en: 'Burning wood falls. Watch the red rings!', hi: 'जलती लकड़ी गिर रही है। लाल घेरे से हटो!' },
};
const PYRE_M = 2.25;          // metres from the middle of a pyre: its logs and flames reach 1.25
const WITH_M = 40, BEHIND_M = 8 + 3.5, CLEAR_M = 6, OFF_M = 4.5;          // metres: so near he goes with him; the fire's middle behind the last one (its flames reach 3.5 m before it); no flames round a man; no burning branch at him
export class Dangers {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.rounds = new Map(); this.falls = null; this.front = null; this.hotT = 0;
    this.g.bus.on('ObjectiveStarted', (e) => this.begin(e.def)); this.g.bus.on('ObjectiveEnded', (e) => this.end(e.objectiveId)); this.g.bus.on('ObjectiveCompleted', (e) => this.end(e.objectiveId));
    const all = () => { for (const id of [...this.rounds.keys()]) this.end(id); this.end(null); }; this.g.bus.on('MissionEnded', all); this.g.bus.on('MissionRetry', all);
  }
  say(k, s = 2.4) { const w = WORDS[k]; this.g.hud.toast(w[this.g.hud.lang] || w.en, s); audio.ui('objective'); }
  place(id) { const km = id && this.sys.ctx && this.sys.ctx.resolveLocation(id); return km ? this.g.onGround(this.g.kmToF0(km)) : null; }
  begin(d) {
    if (!d) return; const g = this.g, r = P(d, 'comes_and_goes'), f = P(d, 'falling_branches'), w = P(d, 'fire_front'), at = this.place(d.location || (String(d.target).startsWith('loc_') ? d.target : null));
    if (r && r.who) {
      const n = this.sys.entities(r.who).find((x) => !this.sys.isProp(x)); const post = this.place(r.at) || at;
      if (n && post) {
        // (away: on the side the player does not come from, start_at when the mission sets him down there)
        let away = this.place(r.to), dir = null; if (!away || r.away_m) { dir = away ? flat(away).sub(flat(post)) : flat(post).sub(flat(this.place(P(d, 'start_at')) || g.heroF0())); if (dir.lengthSq() < 1) dir.set(0, 0, -1); dir.normalize(); away = this.wayOut(post, dir, r.away_m || 24); }
        n.path = null; n.faceTarget = null; this.sys.moveThing(n, away.clone()); this.rounds.set(d.id, { n, post, away, dir, m: r.away_m || 24, state: 'away', t: 0, gone: r.gone_s || 14, stay: r.stay_s || 7, sight: Number(P(d, 'sight_m')) || 45 }); n.round = d.id;
      }
    }
    if (f) this.falls = { id: d.id, at: this.place(f.at), within: f.within_m || 40, every: f.every_s || 5, t: 2.5, told: false };
    if (w && typeof w === 'object' && at) this.startFront(d, w, at);
  }
  // where he goes: the open way out of the place that is nearest to dir, so that he comes and goes straight.  (He was sent straight
  // away from the player, behind a palace or into the next yard: his way back led round the walls, 40 s instead of 18, or never
  // ended, and past the player who waited for him.)  No open way at all: from where his way is shortest
  wayOut(post, dir, m) {
    const g = this.g, W = this.sys.ways; if (!W || !W.on) return g.onGround(g.free(post.clone().addScaledVector(dir, m), 5, 0.8));
    for (const k of [1, 0.8, 0.65]) for (let i = 0; i < 64; i++) { const q = g.onGround(post.clone().addScaledVector(dir.clone().applyAxisAngle(V(0, 1, 0), (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 32), m * k)); if (q.y >= WATER_Y && W.clear(post, q, 0.35)) return q; }
    let best = null; for (let i = 0; i < 16; i++) {          // (a house with a crooked way out: Vidura's)
      const q = g.onGround(g.free(post.clone().addScaledVector(dir.clone().applyAxisAngle(V(0, 1, 0), (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8), m), 5, 0.8)); if (q.y < WATER_Y) continue; const w = W.planNow(g.f0ToKm(q), g.f0ToKm(post), false); if (!w.ok || w.more || !w.path) continue;
      let c = i, a = g.f0ToKm(q); for (const b of w.path) { c += Math.hypot(b.x - a.x, b.y - a.y) * 1000; a = b; } if (!best || c < best.c) best = { q, c };
    }
    return best ? best.q : g.onGround(g.free(post.clone().addScaledVector(dir, m), 5, 0.8));
  }
  // the walls of a room are there only when the player is near: is his way still straight?  If not, another
  look2(r) { const W = this.sys.ways; if (r.dir && W && W.on && !W.clear(r.post, r.away, 0.3)) r.away = this.wayOut(r.post, r.dir, r.m); }
  end(id) {
    const r = this.rounds.get(id); if (r) { r.n.round = null; r.n.faceTarget = null; r.n.leftPost = { at: r.n.pos.clone(), post: r.post.clone() }; this.rounds.delete(id); }
    if (this.falls && (id === null || this.falls.id === id)) { this.falls = null; if (this.ring) { this.ring.visible = this.beam.visible = false; this.drop = null; } }
    if (this.front && (id === null || this.front.id === id)) { this.g.root.remove(this.front.o); this.front = null; }
  }
  // ---- somebody comes and goes (called by systems.js npcTask; true = he was moved here)
  round(n, dt) {
    const r = this.rounds.get(n.round); if (!r) { n.round = null; return false; } r.t += dt;
    const near = (p) => flat(n.pos).distanceTo(flat(p)) < 1.2, late = (a, b, v) => flat(a).distanceTo(flat(b)) / v * 1.6 + 4, out = () => { n.faceTarget = r.away.clone().add(flat(r.away).sub(flat(r.post))); };
    if (r.state === 'away') { n.speed = 0; out(); if (r.t > r.gone) { const a = r.away; this.look2(r); if (a !== r.away && !(this.sys.ways.seen(n.pos) || this.sys.ways.seen(r.away))) { n.path = null; n.way = null; this.sys.moveThing(n, r.away.clone()); } r.state = 'in'; r.t = 0; r.may = late(n.pos, r.post, 1.7); n.faceTarget = null; this.say('comes'); } }
    // (something holds him on his way in or out: he looks round where he is, or turns back; he never keeps the player waiting for good)
    else if (r.state === 'in') { if (near(r.post) || (r.t > r.may && flat(n.pos).distanceTo(flat(r.post)) < 5)) { r.state = 'look'; r.t = 0; } else if (r.t > r.may) { r.state = 'out'; r.t = 0; this.look2(r); r.may = late(n.pos, r.away, 1.9); } else this.sys.step(n, r.post, dt, 1.7, 0); }
    else if (r.state === 'look') { n.speed = 0; const a = r.t / r.stay * Math.PI * 2; const back = flat(r.post).sub(flat(r.away)).normalize().applyAxisAngle(V(0, 1, 0), a); n.faceTarget = n.pos.clone().addScaledVector(back, 6); if (r.t > r.stay) { r.state = 'out'; r.t = 0; this.look2(r); r.may = late(n.pos, r.away, 1.9); n.faceTarget = null; } }
    else if (near(r.away) || (r.t > r.may && flat(n.pos).distanceTo(flat(r.post)) > r.m * 0.6)) { r.state = 'away'; r.t = 0; this.say('gone', 1.8); } else this.sys.step(n, r.away, dt, 1.9, 0);
    return true;
  }
  // somebody who is on his way here or looks round now (for the autopilot): a place where he does not see
  // goal: where he is going.  Out of sight he goes on when his way leads away from the watcher, else he stands and waits
  // late: he sees him only so many seconds after he set out (a player's reaction); without it a second before
  hide(hero, goal, late = 0) {
    for (const r of this.rounds.values()) if ((r.state === 'in' && r.t >= late) || r.state === 'look' || (!late && r.state === 'away' && r.t > r.gone - 1)) {
      const m = Math.min(r.sight, 30) + 5, d = flat(hero).distanceTo(flat(r.post));
      if (d > m - 1) {
        const on = goal ? flat(hero).add(flat(goal).sub(flat(hero)).clampLength(0, 3)) : flat(hero), e = on.distanceTo(flat(r.post));
        if (goal && (e > m + 6 || e > d + 0.5)) continue; return hero.clone();
      }
      const bad = flat(r.away).sub(flat(r.post)).normalize(); let best = null;
      for (let i = 0; i < 16; i++) { const w = V(Math.sin(i * Math.PI / 8), 0, Math.cos(i * Math.PI / 8)), p = this.g.onGround(r.post.clone().addScaledVector(w, m)); if (p.y < WATER_Y) continue; const c = flat(p).distanceTo(flat(hero)) + Math.max(0, w.dot(bad)) * 30; if (!best || c < best.c) best = { p, c }; }
      return best ? best.p : hero.clone();
    }
    return null;
  }
  // ---- fire
  // who goes with him: led by a goal and not left behind; and everybody the flames keep clear of
  led(hero) { return [...(this.g.npcs || new Map()).values()].filter((n) => !n.gone && n.pos && n.lead && flat(n.pos).distanceTo(flat(hero)) < WITH_M); }
  manAt(x, z, m) { for (const n of (this.g.npcs || new Map()).values()) if (!n.gone && n.pos && Math.hypot(n.pos.x - x, n.pos.z - z) < m) return n; return null; }
  startFront(d, w, at) {
    const g = this.g, hero = g.heroF0(), dir = flat(at).sub(flat(hero)); if (dir.length() < 5) return; dir.normalize();
    const o = bigProp(w.model || 'wood_on_fire_70'); if (!o) return; o.rotation.y = Math.atan2(dir.x, dir.z); g.root.add(o);
    this.front = { id: d.id, o, dir, goal: at.clone(), speed: w.speed || 2.4, behind: w.behind_m || 40, half: 35, last: hero.clone(), pos: flat(hero).addScaledVector(dir, -(w.behind_m || 40)) }; this.say('front', 3);
  }
  burn(dt, hp, k) { this.sys.hurtHero(hp * dt); this.hotT -= dt; if (this.hotT <= 0) { this.hotT = 3; this.say(k, 1.8); } }
  // is it too hot here (inside a burning house, in a burning wood)?  more: so many metres round it as well
  hot(p, more = 0, still = false) {
    for (const x of this.g.props.values()) {
      if (!x.look || !x.look.userData.big) continue; const house = /burning/.test(x.model); if (!house && !/^wood_on_fire/.test(x.model)) continue;
      x.look.updateWorldMatrix(true, false); const q = x.look.worldToLocal(this.g.sceneOf(p).clone());
      // (a pyre is hot round its logs; it had the ground of the burning house of lac, 22 by 16 m on one side of it, and he was burnt 15 m off.  And one is lit where he stands: nobody is
      // burnt while a scene or a song holds him there, still)
      const at = x.look.userData.hotAt; if (at) { if (!still && at.some(([a, b]) => Math.hypot(q.x - a, q.z - b) < PYRE_M + more)) return true; continue; }
      if (house ? Math.abs(q.x - 4) < 11.2 + more && Math.abs(q.z + 11.2) < 8.2 + more : Math.abs(q.x) < x.look.userData.long / 2 + 2 + more && Math.abs(q.z) < 4 + more) return true;
    }
    return false;
  }
  // the lines of fire lie on the land under them; the ground there may come later, and the one that comes after him moves
  lay(dt) {
    this.layT = (this.layT || 0) - dt; if (this.layT > 0) return; this.layT = 0.5; const g = this.g, hero = g.heroF0(), list = this.front ? [this.front.o] : [];
    // (burning grass 4 m high is not seen over half a kilometre, nor a wood's 7 m behind three lines that burn close by; drawn they were: 2 draws for each line)
    const lines = [...g.props.values()].filter((x) => x.look && x.look.userData.long).map((x) => [x, flat(x.look.position).distanceTo(flat(hero))]), close = lines.filter((q) => q[1] < 200).length > 2;
    for (const [x, m] of lines) { const near = m < 420 || !(/_low/.test(x.model || '') || (close && !/_high/.test(x.model || ''))); for (const o of x.look.children) o.visible = near; }
    for (const x of g.props.values()) if (x.look && x.look.userData.long && (this.laid || (this.laid = new WeakMap())).get(x.look) !== true && flat(x.look.position).distanceTo(flat(hero)) < 450) list.push(x.look);
    for (const o of list) {
      const moving = this.front && o === this.front.o, s = Math.sin(o.rotation.y), c = Math.cos(o.rotation.y); let there = true, men = false;
      layFire(o, (x, z) => { const h = g.world.heightAt(g.sceneOf(V(o.position.x + x * c + z * s, o.position.y, o.position.z - x * s + z * c)), false); if (h === null || h === undefined) { there = false; return 0; } if (this.manAt(o.position.x + x * c + z * s, o.position.z - x * s + z * c, CLEAR_M)) { men = true; return -60; } return h < WATER_Y ? -60 : h - o.position.y; });          // (no fire on the water, and none on a man or a beast: the old king sits in a clearing of it)
      if (!moving && there && !men) this.laid.set(o, true);
    }
  }
  update(dt) {
    this.lay(dt); const g = this.g; if (!g.runner || g.runner.state !== 'stage' || this.sys.cutsNow.some((k) => !k.d.optional || k.due)) return; const hero = g.heroF0();
    if (this.hot(hero, 0, !!(g.cine || this.sys.mg))) this.burn(dt, 14, 'hot');
    const f = this.front; if (f) {
      // (a cut, a Retry: he was set down elsewhere after the line began.  It lay 700 m from him: it begins again behind him)
      if (f.last && flat(f.last).distanceTo(flat(hero)) > 15 && flat(f.goal).distanceTo(flat(hero)) >= 5) { f.dir.copy(flat(f.goal).sub(flat(hero)).normalize()); f.pos.copy(flat(hero)).addScaledVector(f.dir, -f.behind); f.o.rotation.y = Math.atan2(f.dir.x, f.dir.z); } f.last = hero.clone();
      const gap = flat(hero).sub(f.pos).dot(f.dir); let step = f.speed * dt; if (gap > f.behind + 25) step = (gap - f.behind - 25) + step;      // it never stays far behind
      // (it comes behind the last of his people, not behind him: Sanjaya walked in the flames.  Does one fall back, it waits for him)
      const last = Math.min(gap, ...this.led(hero).map((n) => flat(n.pos).sub(f.pos).dot(f.dir))); step = Math.min(step, last - BEHIND_M);
      if (step < 0 || flat(f.goal).sub(f.pos).dot(f.dir) > 14) f.pos.addScaledVector(f.dir, step);
      const side = flat(hero).sub(f.pos); side.addScaledVector(f.dir, -side.dot(f.dir)); const c = f.pos.clone().addScaledVector(side, 0.9); g.onGround(c); f.o.position.lerp(c, Math.min(1, dt * 3)); if (f.o.position.distanceTo(c) > 30) f.o.position.copy(c);
      if (gap < 4.5) this.burn(dt, 16, 'hot');
    }
    const b = this.falls; if (!b) return;
    if (!b.told) { b.told = true; this.say('beam', 3); }
    if (b.at && flat(hero).distanceTo(flat(b.at)) > b.within) return;
    if (!this.ring) this.build(); b.t -= dt;
    if (b.t <= 0 && !this.drop) {
      const S = g.state, ahead = V(Math.sin(S.yaw), 0, Math.cos(S.yaw)).multiplyScalar(Math.min(4.5, (S.speed || 0) * 1.2)); const to = hero.clone().add(ahead).add(V(Math.random() - 0.5, 0, Math.random() - 0.5));
      if (b.last && flat(to).distanceTo(flat(b.last)) < 3) { const w = flat(to).sub(flat(b.last)); if (w.lengthSq() < 0.01) w.set(1, 0, 0); to.copy(b.last).addScaledVector(w.normalize(), 3); }      // (never twice in a row on the same spot)
      // (on nobody who goes with him: the ring is moved off them, toward him)
      for (let k = 0; k < 3; k++) { const n = this.manAt(to.x, to.z, OFF_M); if (!n) break; const w = flat(to).sub(flat(n.pos)); if (w.lengthSq() < 0.01) w.copy(flat(hero).sub(flat(n.pos))); if (w.lengthSq() < 0.01) w.set(1, 0, 0); to.copy(n.pos).addScaledVector(w.normalize(), OFF_M + 0.1); }
      this.drop = { at: g.onGround(to), t: 0 }; this.fire(1); b.last = this.drop.at.clone(); b.t = b.every * (0.8 + Math.random() * 0.4);
      if (this.drop.at.y < WATER_Y) this.drop.at.y = WATER_Y; this.ring.position.copy(this.drop.at).add(V(0, 0.09, 0)); this.ring.visible = true; this.beam.rotation.y = Math.random() * 6.3;
    }
    const D = this.drop; if (!D) return; if (!D.down && this.manAt(D.at.x, D.at.z, OFF_M)) { this.ring.visible = this.beam.visible = false; this.drop = null; return; }          // (one of them walks there now: it does not fall)
    D.t += dt; this.ring.material.opacity = 0.45 + 0.4 * Math.sin(D.t * 14);
    if (D.t > 1.25 && !D.down) { const k = (D.t - 1.25) / 0.35; this.beam.visible = true; this.beam.position.copy(D.at).add(V(0, Math.max(0.2, 9 * (1 - k * k)), 0)); if (k >= 1) { D.down = true; this.ring.visible = false; audio.play && audio.play('hit_wood', { pos: g.sceneOf(D.at), gain: 0.8 }); if (flat(hero).distanceTo(flat(D.at)) < 1.7) { this.sys.hurtHero(20); this.g.sys.shake && this.g.sys.shake(); } } }
    // (it is burnt out before one of them walks over it)
    if (D.down && !D.out && this.manAt(D.at.x, D.at.z, OFF_M)) D.out = D.t; if (D.out) { this.fire(Math.max(0, 1 - (D.t - D.out) / 0.4)); if (D.t - D.out > 0.4) D.t = Math.max(D.t, 4.01); }
    if (D.t > 4) { this.beam.visible = false; this.drop = null; }
  }
  fire(k) { if (this.beam) this.beam.children[1].material.uniforms.power.value = k; }
  build() {
    const g = this.g; this.ring = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.7, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff4a1c, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); this.beam = new THREE.Group();
    const wood = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 3, 7).rotateZ(Math.PI / 2 - 0.12), new THREE.MeshStandardMaterial({ color: 0x1a0f09, roughness: 1 })); this.beam.add(wood, makeFire([[0, 0, 0, 1.4, 0.15, 1.1, 1]], { flames: 14, smoke: 5, sparks: 10, rise: 6, glow: [[0, 0, 3]] })); this.ring.visible = this.beam.visible = false; g.root.add(this.ring, this.beam);
  }
  // the autopilot steps out of a ring as a player does; true = he does so now
  dodge(hero, late = 0) { const D = this.drop; if (!D || D.down || D.t < late || flat(hero).distanceTo(flat(D.at)) > 2.1) return null; const w = flat(hero).sub(flat(D.at)); if (w.lengthSq() < 0.01) w.set(1, 0, 0); return D.at.clone().addScaledVector(w.normalize(), 3); }
}
