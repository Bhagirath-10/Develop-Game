// A battle from the chariot (a drive_chariot goal with params.seconds: "Keep Karna in bowshot (120 s)"): the player drives, the
// warrior behind him shoots.  The time of the goal runs while he is in range (mission.js DriveChariot).
// Here is what is seen and felt of it:
//   the warrior (params.passenger) turns to the nearest foe in bowshot (params.range_of), draws and looses as his act does; three of four arrows
//     fell a man; where a body stands for several (params.band: how many they are) the next one comes (tactics.restand)
//   their archers shoot from far and aim well ahead (tactics.js): who drives straight on or stands still is hit, who weaves is not
//   his hits and the hits on the chariot are counted for the goals and medals that ask (warrior_hits_counter, damage_counter)
//   nobody heals at a distance meanwhile (systems.js); the time left stands under the goal, still while he is out of bowshot
// Check: test_aboard.mjs.
import * as THREE from 'three';
import { arrowMesh } from './archery.js';
import { audio } from '../audio/audio.js';
import { lineBlocked } from './player/sight.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z), P = (d, k) => (d && d.params ? d.params[k] : undefined);
export const HIT = 0.75, SPEED = 42, NEAREST = 5;          // of his arrows; m/s; nearer than that they are at the wheels
export class Rathin {
  constructor(sys) { this.sys = sys; this.o = null; this.arrows = []; this.shots = 0; this.felled = 0; this.bows = new Set(); }
  goal() { const c = this.sys.ctx, t = c && c.runner.tracker; return (t && t.active.find((o) => o.state === 'active' && o.def.type === 'drive_chariot' && Number(P(o.def, 'seconds')) > 0)) || null; }
  foes() { return [P(this.o.def, 'range_of') || []].flat().flatMap((id) => this.sys.entities(id)).filter((x) => !x.down && !x.dead && !x.gone); }
  begin(o) {
    this.o = o; this.shots = this.felled = 0; const L = this.foes(), men = Math.max(L.length, Number(P(o.def, 'band')) || 0);
    // (each body stands for its part of the band: systems.damage; nobody of them has still to see him)
    L.forEach((x, i) => { x.downFor = null; x.downsLeft = Math.floor(men / L.length) + (i < men % L.length ? 1 : 0); if (x.tac) x.tac.alerted = true; });
    this.around(L);
  }
  // who comes with this stage (spawned on the battle's place, that is at his wheels: six men struck him before the horses had moved)
  // comes from round about: men on foot 20 m off, archers 30 m; who stood there before stays where he is
  around(L) {
    const g = this.sys.g, c = this.sys.ctx, born = new Set(((c && c.stage && c.stage.on_enter) || []).filter((a) => a.do === 'spawn_npc').map((a) => a.id)); if (!born.size) return; const hero = flat(g.heroF0()), M = L.filter((x) => born.has(x.localId) && flat(x.pos).distanceTo(hero) < 16);
    M.forEach((x, i) => { const a = (i + 0.5) / M.length * Math.PI * 2, r = /archer|dhanur/.test(`${x.npcId} ${x.model}`) ? 30 : 20; this.sys.moveThing(x, g.onGround(g.free(hero.clone().add(V(Math.sin(a) * r, 0, Math.cos(a) * r)), 6, 1))); });
  }
  end() {
    const g = this.sys.g, id = this.o.def.id; this.o = null; g.hud.hideTimer('battle:' + id); g.hud.farWarning(null);
    for (const S of this.sys.aboard.on.values()) S.aim = null; for (const id of this.bows) g.acting.stop(id); this.bows.clear(); for (const A of this.arrows) if (A.mesh.parent) A.mesh.parent.remove(A.mesh); this.arrows = [];
  }
  update(dt) {
    const o = this.goal(), g = this.sys.g; if (this.o && o !== this.o) this.end(); if (!o) return; if (!this.o) this.begin(o);
    for (const x of this.foes()) if (x.tac && !x.tac.engaged) x.tac.alerted = true;
    g.hud.showTimer('battle:' + o.def.id, '', Math.max(0, o.durationS - o.held)); g.hud.farWarning(o.far && !g.cine ? 0 : null);
    for (const [n, S] of this.sys.aboard.on) if (this.sys.aboard.named(n) && n.rig) this.warrior(n, S, g);
    for (const A of [...this.arrows]) this.fly(A, dt, g);
  }
  warrior(n, S, g) {
    const far = (P(this.o.def, 'range_m') || [0, 120])[1], here = flat(n.pos), T = S.at; const d = (x) => flat(x.pos).distanceTo(here);
    if (!T || T.down || T.gone || (T.tac && T.tac.state === 'relieve') || d(T) > far) {
      const list = this.foes().filter((x) => !(x.tac && x.tac.state === 'relieve') && d(x) <= far && d(x) > NEAREST).sort((a, b) => d(a) - d(b));
      S.at = list.find((x) => !lineBlocked(g, this.eye(n), g.sceneOf(x.pos).add(V(0, 1.2, 0)))) || null;
    }
    if (!S.at) { S.aim = null; S.step = null; if (this.bows.delete(n.id)) g.acting.stop(n.id); return; }
    const to = flat(S.at.pos).sub(here); S.aim = Math.atan2(to.x, to.z); const a = n.act; if (!g.acting.performs.has(n.id)) { this.bows.add(n.id); g.acting.perform(n.id, 'shoot_bow', { loop: true }); }
    // (the arrow leaves as his hand lets go: the third step of his act, draw, hold, loose, rest)
    const step = a && a.id === 'shoot_bow' ? a.cycle : null; if (step === 2 && S.step !== 2) this.shoot(n, S.at, g); S.step = step;
  }
  eye(n) { return this.sys.g.sceneOf(n.pos).add(V(0, 1.45, 0)); }
  shoot(n, to, g) {
    const from = n.pos.clone().add(V(0, 1.45, 0)), hit = Math.random() < HIT, off = hit ? V() : V(Math.random() < 0.5 ? 1.1 : -1.1, 0.3, (Math.random() - 0.5) * 2); this.shots++;
    const mesh = arrowMesh(0.8); mesh.position.copy(from); g.root.add(mesh); this.arrows.push({ mesh, pos: from, to, off, hit, age: 0, dir: null });
    try { audio.bowRelease(g.sceneOf(from), 1, false); } catch { /* no sound yet */ }
  }
  // his arrow is in: who fights falls (the next man comes); a chariot or a rank that only stands there is hit, and that counts
  struck(x) {
    const c = this.sys.ctx, d = this.o && this.o.def; this.felled++; if (x.tac || x.task === 'fight_player') this.sys.damage(x, 999, false);
    if (c && d) { c.addCounter(P(d, 'warrior_hits_counter'), 1); this.sys.g.bus.emit('TargetHit', { target: d.target, entityId: x.id });
      const k = P(d, 'warrior_hits_counter'), o = k && c.runner.tracker.active.find((q) => q.def.type === 'hit_targets' && P(q.def, 'counter') === k); if (o && o.hits > 0 && o.hits <= o.count()) this.sys.g.hud.toast(`${o.hits} / ${o.count()}`, 1.2); }
  }
  hurt() { const c = this.sys.ctx; if (c && this.o) c.addCounter(P(this.o.def, 'damage_counter'), 1); }
  fly(A, dt, g) {
    const gone = () => { if (A.mesh.parent) A.mesh.parent.remove(A.mesh); this.arrows.splice(this.arrows.indexOf(A), 1); };
    A.age += dt; const up = !A.to.down && !A.to.gone && !(A.to.tac && A.to.tac.state === 'relieve'), at = A.to.pos.clone().add(V(0, 1.2, 0)).add(A.off), way = at.clone().sub(A.pos), L = way.length();
    if (up || !A.dir) A.dir = way.divideScalar(L || 1);          // (after him while he runs; past him, once he has fallen)
    const s = SPEED * dt; if (up && L <= s) { if (A.hit) this.struck(A.to); gone(); return; }
    A.pos.addScaledVector(A.dir, s); A.mesh.position.copy(A.pos); A.mesh.lookAt(g.sceneOf(A.pos.clone().add(A.dir))); const y = g.ground(A.pos); if (A.age > 4 || (y !== null && A.pos.y < y)) gone();
  }
}
