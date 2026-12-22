// The preview's side of the wave-8 mission twists (ch13-18): what the mission files ask with plain params, the
// browser shows here (the C# runtime needs none of it; its robot plays the same objectives).
//   deliver params.carry   a comrade (a prop: the wounded, the banner, a child) is carried: once the hero reaches him,
//                          he goes with the hero (the escort walk of systems.js) until the objective ends
//   defeat params.champion one strong fighter in the middle of the battle: he takes three times the blows and hits
//                          hard now and then (a red sign over him first: step away or block)
// Made by army.js (no line in the shared hubs).
import * as THREE from 'three';

const flat = (v) => new THREE.Vector3(v.x, 0, v.z);
const P = (d, k) => (d && d.params ? d.params[k] : undefined);

export class Twists {
  constructor(g) {
    this.g = g; this.carry = new Map(); this.champs = new Set();
    g.bus.on('ObjectiveStarted', (e) => this.started(e.def));
    g.bus.on('ObjectiveEnded', (e) => { this.carry.delete(e.objectiveId); });
    g.bus.on('ObjectiveCompleted', (e) => { this.carry.delete(e.objectiveId); });
    const reset = () => { this.carry.clear(); this.champs.clear(); if (this.mark) this.mark.visible = false; this.markOn = null; };
    g.bus.on('MissionEnded', reset); g.bus.on('MissionRetry', reset);
  }
  started(d) {
    if (!d) return;
    const sys = this.g.sys;
    if (d.type === 'deliver' && P(d, 'carry') && d.target && !d.target.startsWith('item_')) this.carry.set(d.id, { target: d.target, on: false });
    if (d.type === 'defeat' && P(d, 'champion')) {
      for (const x of sys.defeatEntities(d)) { x.hp = 260; x.champion = { t: 2.5, warn: 0 }; this.champs.add(x); }
    }
  }
  tick(dt) {
    const g = this.g, sys = g.sys; if (!sys || !g.runner || g.runner.state !== 'stage') return;
    const hero = g.heroF0();
    // the carried one: picked up within 2.5 m, then he goes with the hero
    for (const [oid, c] of this.carry) {
      if (c.on) continue;
      for (const x of sys.entities(c.target)) {
        if (flat(x.pos).distanceTo(flat(hero)) < 2.5) { x.escort = oid; c.on = true; g.hud.toast('✓', 0.8); }
      }
    }
    // the champion's heavy blow: a flash, then the blow if the hero is still in reach
    for (const x of this.champs) {
      if (x.gone || x.down || x.dead || !x.champion) { this.champs.delete(x); continue; }
      const ch = x.champion; const d = flat(x.pos).distanceTo(flat(hero));
      ch.t -= dt;
      if (ch.warn > 0) {
        ch.warn -= dt;
        if (ch.warn <= 0) { if (d < 2.4) sys.hurtHero(9); this.flash(x, false); ch.t = 3 + Math.random() * 1.5; }
      } else if (ch.t <= 0 && d < 3) { ch.warn = 0.8; this.flash(x, true); }
    }
    if (this.markOn && this.mark) this.mark.position.copy(this.markOn.pos).add(new THREE.Vector3(0, 2.4, 0));
  }
  // a small red sign over the champion while his heavy blow is coming (one mesh, shown only then)
  flash(x, on) {
    if (!this.mark) {
      this.mark = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xe0301a }));
      this.mark.name = 'champion_blow'; this.mark.visible = false; this.g.root.add(this.mark);
    }
    this.mark.visible = on; this.markOn = on ? x : null;
    if (on) this.mark.position.copy(x.pos).add(new THREE.Vector3(0, 2.4, 0));
  }
  testApi() { return { carrying: [...this.carry.entries()].map(([k, v]) => ({ objective: k, on: v.on })), champions: [...this.champs].map((x) => ({ id: x.id, hp: x.hp })) }; }
}
