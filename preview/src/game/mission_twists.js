// The preview's side of the wave-8 mission twists (ch13-18): what the mission files ask with plain params, the
// browser shows here (the C# runtime needs none of it; its robot plays the same objectives).
//   deliver params.carry   a comrade (a prop: the wounded, the banner, a child) is carried: once the hero reaches him,
//                          he goes with the hero (the escort walk of systems.js) until the objective ends; a person lies
//                          across his shoulders (thing_people.js)
//   defeat (any)          a group the file spawns as one body standing for many ("break the foot soldiers (12)"):
//                          two more real fighters stand with it, so the fight has men in it
//   defeat params.comes_after_felled / comes_after_s (comes_side_m)  these foes wait in sight at the side and join in later (holdBack)
//   defeat params.champion one strong fighter in the middle of the battle: he takes three times the blows and hits
//                          hard now and then (a red sign over him first: step away or block)
// Made by army.js (no line in the shared hubs).
import * as THREE from 'three';
import { RQ } from '../render/quality.js';
import { movePeople } from './thing_people.js';

const flat = (v) => new THREE.Vector3(v.x, 0, v.z);
const P = (d, k) => (d && d.params ? d.params[k] : undefined);

export class Twists {
  constructor(g) {
    this.g = g; this.carry = new Map(); this.champs = new Set(); this.held = new Map();
    g.bus.on('ObjectiveStarted', (e) => this.started(e.def));
    const ended = (e) => { this.held.delete(e.objectiveId); this.carry.delete(e.objectiveId); for (const x of [...g.npcs.values()]) if (x.extraFor === e.objectiveId && !x.gone) g.despawnNpc(x.id); };
    g.bus.on('ObjectiveEnded', ended); g.bus.on('ObjectiveCompleted', ended);
    const reset = () => { this.held.clear(); this.carry.clear(); this.champs.clear(); if (this.mark) this.mark.visible = false; this.markOn = null; };
    g.bus.on('MissionEnded', reset); g.bus.on('MissionRetry', reset);
  }
  started(d) {
    if (!d) return;
    const sys = this.g.sys;
    if (d.type === 'deliver' && P(d, 'carry') && d.target && !d.target.startsWith('item_')) this.carry.set(d.id, { target: d.target, on: false });
    if (d.type === 'defeat' && !P(d, 'champion') && (d.count || 1) > 1) this.reinforce(d);
    if (d.type === 'defeat' && (P(d, 'comes_after_s') || P(d, 'comes_after_felled'))) this.holdBack(d);
    // (with the fights of player/tactics.js a champion is its own kind, named by his id: its blows, health and signs)
    if (d.type === 'defeat' && P(d, 'champion') && !(this.g.c && this.g.c.heroControls && this.g.c.heroControls.tactics)) {
      for (const x of sys.defeatEntities(d)) { x.hp = 260; x.champion = { t: 2.5, warn: 0 }; this.champs.add(x); }
    }
  }
  // params.comes_after_felled or comes_after_s (with comes_side_m, 18): these foes wait in sight, 40 degrees to the side of where the others come from,
  // and join in when so many of the others have fallen, or so many seconds after the first of them is on him (in chapter 15 the outrider
  // stood where the hero did, twelve footmen before him; as a fourth man among them he was still too much: dead after 27 s)
  holdBack(d) {
    const sys = this.g.sys, hero = this.g.heroF0(), own = [...new Set([...sys.defeatEntities(d), ...[...this.g.npcs.values()].filter((x) => x.extraFor === d.id)])].filter((x) => !sys.isProp(x) && !x.gone && !x.down);
    const from = new THREE.Vector3(); for (const x of sys.foes()) if (!own.includes(x)) from.add(flat(x.pos).sub(flat(hero)).normalize());
    if (from.lengthSq() < 1e-4) from.set(0, 0, 1); from.normalize(); const side = new THREE.Vector3(from.z, 0, -from.x), m = Number(P(d, 'comes_side_m')) || 18;
    own.forEach((x, i) => { sys.moveThing(x, this.g.onGround(this.g.free(hero.clone().addScaledVector(side, m * 0.64 + i * 2).addScaledVector(from, m * 0.77 - i * 1.2), 6, 1))); x.waits = { at: x.pos.clone(), along: side, first: !i }; });
    this.held.set(d.id, { own, left: Number(P(d, 'comes_after_s')) || 0, felled: Number(P(d, 'comes_after_felled')) || 0, most: 30 });
  }
  release(id) { const H = this.held.get(id); this.held.delete(id); if (!H) return; for (const x of H.own) x.waits = null;
    const tc = this.g.c && this.g.c.heroControls && this.g.c.heroControls.tactics, x = H.own[0]; if (tc && x && x.tac && !x.gone && !x.down) tc.say(x, 't_now', 2); }
  // more real fighters beside a body that stands for a whole group: they fight the hero and count for the objective
  // (their NpcDown carries the group's id as its tag); they go when the objective ends (systems.reset takes a group)
  reinforce(d) {
    const g = this.g, sys = g.sys; const bodies = sys.defeatEntities(d).filter((x) => !sys.isProp(x) && !x.gone);
    const first = bodies.find((x) => x.task === 'fight_player') || bodies[0]; if (!first || !d.target) return;
    // the group's own body fights as well when its file gave nobody of it that order (it stands for all the men but the two beside
    // it: in twelve against one those two fell, and the ten others stood there and let themselves be struck); not what is only to
    // be scared off.  Where one has the order, one without it is no foe: "patti" of chapter 15 is the hero's own man, of the same name
    if (!P(d, 'scare_only') && !bodies.some((x) => x.task === 'fight_player')) for (const x of bodies) if (!x.task && !x.down && !x.dead && !x.animal) x.task = 'fight_player';
    const want = Math.min((d.count || 1) - bodies.length, 2); if (want <= 0) return;      // (three in sight; the rest come as each falls: tactics restand)
    const hero = g.heroF0(); const to = flat(first.pos).sub(flat(hero)); if (to.lengthSq() < 1e-4) to.set(0, 0, 1); to.normalize();
    const side = new THREE.Vector3(to.z, 0, -to.x);
    for (let i = 0; i < want; i++) {
      const id = g.spawnNpc({ npcId: first.npcId, model: first.model, localId: d.target, entityId: `${d.target}_more${i + 1}` });
      const x = g.npcs.get(id); if (!x) continue;
      const at = first.pos.clone().addScaledVector(side, (i % 2 ? 1 : -1) * (2.2 + Math.floor(i / 2) * 2.2)).addScaledVector(to, 1.5 + Math.random());
      sys.moveThing(x, g.onGround(g.free(at, 3, 0.8)));
      x.group = d.target; x.task = 'fight_player'; x.hp = 100; x.hostileFor = d.id; x.extraFor = d.id;
    }
  }
  tick(dt) {
    const g = this.g, sys = g.sys; if (sys) movePeople(g, new Set([...this.carry.values()].filter((c) => c.on).flatMap((c) => sys.entities(c.target))));
    if (!sys || !g.runner || g.runner.state !== 'stage') return;
    const hero = g.heroF0();
    // who waits to join a fight (holdBack): his time runs once another foe is within 5 m; struck, or left alone for 30 s, he comes at once
    for (const [id, H] of this.held) {
      const others = sys.activeDefeat ? sys.activeDefeat().filter((o) => o.def.id !== id) : [];
      if (H.felled) { if (!others.length || others.some((o) => (o.n || 0) >= H.felled) || H.own.some((x) => x.hurt)) this.release(id); continue; }
      if (sys.foes().some((x) => !H.own.includes(x) && flat(x.pos).distanceTo(flat(hero)) < 5)) H.on = true;
      H.most -= dt; if (H.on) H.left -= dt; if (H.left <= 0 || H.most <= 0 || H.own.some((x) => x.hurt)) this.release(id);
    }
    // the carried one: picked up within 4.2 m, then he goes with the hero
    for (const [oid, c] of this.carry) {
      if (c.on) continue;
      for (const x of sys.entities(c.target)) {
        // (4.2 m: a standard stands 3.5 m beside its place, game.js spawnProp, and he is at the place)
        if (flat(x.pos).distanceTo(flat(hero)) < 4.2) { x.escort = oid; c.on = true; g.hud.toast('✓', 0.8); }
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
