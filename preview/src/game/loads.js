// Loading by hand (collect with params.carry_to: a cart or a place): the hero takes one thing at a time into his arms,
// walks it over and puts it down; there it stays, and then it counts.  params.walk_only: the thing is heavy or breaks:
// he may walk with it; when he runs for a second it slips and lies where it was (the medals count the crack themselves).
// More than 80 m from pile to place: nothing is carried, a thing counts when he picks it up.
// Without it he cannot run with his arms full, that is all.  A few hundred triangles and one draw call for each thing.
import * as THREE from 'three';
import { plainProp } from './prop_plain.js';

const WORDS = { slip: { en: 'It slipped! Walk with it.', hi: 'हाथ से फिसल गया! चलकर ले जाओ।' }, to: { en: 'Carry it over', hi: 'इसे वहाँ ले जाओ' } };
const flat = (v) => new THREE.Vector3(v.x, 0, v.z);
const P = (d, k) => (d && d.params ? d.params[k] : undefined);
const REACH = 2.4, FAR = 80;
// one thing out of a pile's name: jar_sealed_x6 -> jar_sealed
const one = (model) => String(model || 'sack').replace(/_x\d+$|_\d+$/, '');

export class Loads {
  constructor(sys) { this.sys = sys; this.g = sys.g; this.on = null; this.put = []; this.def = null; this.hid = []; }
  say(k) { const w = WORDS[k]; this.g.hud.toast(w[this.g.hud.lang] || w.en, 2); }
  // the pickups of a carried collect look like what they are, and the pile they stand for goes
  begin(d) {
    if (!P(d, 'carry_to')) return; this.end(); this.def = d; const g = this.g; let i = 0;
    for (const x of this.sys.entities(d.target)) if (x.look) { x.look.visible = false; this.hid.push(x.look); this.model = one(x.model); }
    if (!this.model) this.model = one((d.target || '').replace(/^(obj|item)_/, '').replace(/s$/, ''));
    const far = this.sys.pickups.find((p) => p.objectiveId === d.id), dest = this.goal();
    if (far && dest && flat(far.pos).distanceTo(flat(dest)) > FAR) { this.def = null; this.model = null; for (const l of this.hid) l.visible = true; this.hid = []; return; }      // too far to walk once for each: picked up as before
    // the pile stands a few steps from where it goes (the mission puts the cart and the jars on one spot)
    const to = this.goal(), mine = this.sys.pickups.filter((p) => p.objectiveId === d.id); let base = null; const hot = (p, m) => !!(this.sys.dangers && this.sys.dangers.hot(p, m));
    if (to && mine.length && flat(mine[0].pos).distanceTo(flat(to)) < 6) { const w = flat(g.heroF0()).sub(flat(to)); if (w.length() < 1) w.set(1, 0, 0); w.normalize();
      const hc = g.c.heroControls; for (const k of [0, 1, -1, 2, -2, 3, -3, 4]) {      // not in the village well, nor behind a wall, nor in the burning house
        const c = Math.cos(k * Math.PI / 4), n = Math.sin(k * Math.PI / 4), at = g.free(to.clone().add(new THREE.Vector3((w.x * c - w.z * n) * 8, 0, (w.x * n + w.z * c) * 8)), 4, 1.2), dir = flat(at).sub(flat(to)); if (hot(at, 1.5) || hot(at.clone().lerp(to, 0.5), 0)) continue; if (!base) base = at;
        if (!hc || !hc.wallAhead || dir.lengthSq() < 1 || !hc.wallAhead(g.onGround(to.clone()).add(g.root.position), dir.clone().normalize(), dir.length() + 1.3)) { base = at; break; }
      } }
    for (const p of mine) {
      const a = i * 2.4, r = 0.35 + 0.32 * Math.sqrt(i); i++; g.root.remove(p.mesh); if (base) p.pos.copy(base); p.pos.add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); g.onGround(p.pos);
      p.mesh = plainProp(this.model, null); p.mesh.position.copy(p.pos); p.still = true; g.root.add(p.mesh);
    }
  }
  carries(p) { return !!(this.def && p.objectiveId === this.def.id); }
  // he comes to one: into his arms, when they are empty
  take(p) {
    if (this.on) return; p.taken = true; this.g.root.remove(p.mesh); const m = p.mesh; m.position.set(0, 0.95, 0.36); this.g.c.hero.obj.add(m);
    this.on = { p, m, run: 0 }; if (!this.told) { this.told = true; this.say('to'); }
  }
  goal() { const d = this.def, to = P(d, 'carry_to'); const x = this.sys.entities(to)[0]; if (x) return x.pos; const km = this.sys.ctx && this.sys.ctx.resolveLocation(to); return km ? this.g.onGround(this.g.kmToF0(km)) : null; }
  update(dt) {
    const L = this.on; if (!L) return; const g = this.g, hero = g.heroF0(), to = this.goal(), S = g.state;
    L.run = P(this.def, 'walk_only') && (S.speed || 0) > 2.6 ? L.run + dt : 0;
    if (L.run > 1) { this.on = null; g.c.hero.obj.remove(L.m); L.p.taken = false; L.m.position.copy(L.p.pos); g.root.add(L.m); this.say('slip'); return; }
    if (!to || flat(to).distanceTo(flat(hero)) > Math.max(REACH, this.def.location ? 0 : REACH)) return;
    this.on = null; g.c.hero.obj.remove(L.m); const i = this.put.length, cart = this.sys.entities(P(this.def, 'carry_to'))[0];
    if (cart && cart.look) { L.m.position.set((i % 2 - 0.5) * 0.5, 0.75, (Math.floor(i / 2) - 1) * 0.42); cart.look.add(L.m); } else { L.m.position.copy(g.onGround(to.clone().add(new THREE.Vector3(Math.cos(i * 1.3) * 0.9, 0, Math.sin(i * 1.3) * 0.9)))); g.root.add(L.m); }
    const mine = this.sys.pickups.filter((x) => x.objectiveId === L.p.objectiveId), n = `${mine.filter((x) => x.taken).length} / ${mine.length}`;       // (before the last one ends the goal, which clears its things)
    this.put.push(L.m); g.bus.emit('ItemPicked', { entityId: L.p.entityId ?? null, itemId: L.p.itemId ?? null, tag: L.p.tag ?? null, count: 1 }); g.hud.toast(n, 1.2);
  }
  // how fast with full arms (walk_only: he can run, and it slips)
  cap(S) { return this.on && !P(this.def, 'walk_only') ? S.walk * 1.35 : Infinity; }
  end(id) { if (!this.def || (id && this.def.id !== id)) return; if (this.on) { this.g.c.hero.obj.remove(this.on.m); this.on = null; } this.def = null; this.model = null; }
  reset() { this.end(); for (const m of this.put) if (m.parent) m.parent.remove(m); this.put = []; for (const l of this.hid) l.visible = true; this.hid = []; this.told = false; }
}
