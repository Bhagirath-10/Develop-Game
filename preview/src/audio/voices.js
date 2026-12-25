// The people's voices round the hero (no words: synthesised shouts through moving vowels, synth_more.js), and the
// events of the living world they answer (the shared contracts of the GTA wave, each one guarded: nothing here needs
// the heat, the crime or the money modules to be there):
//   Crime       { kind, pos, victimId, witnessed }  violence -> screams; theft or a guard struck -> the watch shouts "Halt!"
//               brandish -> a gasp and a little panic
//   Commotion   { pos, radius, kind }              the people near it scream as they flee; the crowd goes quiet
//   HeatChanged { level, seen }                     rising and seen -> "Halt!" from the nearest guard; kept for the score
//   MoneyChanged { amount, reason, total }          gold earned -> a small chime (no coins in this age: gold by weight)
//   WatchCall   { pos, text }                       a guard calls out what the watch seeks (heat_eyes.js): a lower shout
//   Conch       { pos }                             a guard saw a crime: the conch (heat_witness.js)
// and a crowd murmur bed near people in a town that thins at night and goes silent in a panic, and traders calling
// from the stalls by day.  Everything is placed in the world (positional), and few sound at once (phone first).
import * as THREE from 'three';

const VIOLENT = /^(strike|down|kill)_/;
const DAY = { morning: 0.8, noon: 0.75, afternoon: 1, evening: 0.35, night: 0.12 };      // how many are about to talk, by the hour
const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _c = new THREE.Vector3();

export class Voices {
  constructor(s) {
    this.s = s; this.bound = null; this.heat = null; this.panic = 0; this.people = 0;
    this.crowd = null; this.crowdG = 0; this.t = { trader: 6, sense: 0 };
    this.last = { halt: -1e9, scream: -1e9, commotion: -1e9, gasp: -1e9 };
    this.n = { halt: 0, scream: 0, trader: 0, gasp: 0, chime: 0, crime: 0, commotion: 0, heat: 0, money: 0, call: 0 };
  }
  now() { return performance.now() / 1000; }
  // the wanted level: the last HeatChanged (it is sent on every change), else the heat module's own numbers
  heatNow(g) {
    if (this.heat) return this.heat;
    const h = g && g.heat; return { level: (h && h.level) || 0, seen: !!(h && h.seen) };
  }
  // panic 0..1: the far town bed and the near crowd go quiet with it (ambience.js reads it)
  hush() { return this.panic >= 0.35 ? 0 : 1 - this.panic / 0.35; }        // silent while the panic is strong, then back by degrees

  // ---------------------------------------------------------------- the game's bus (bound once a game is there)
  bind(g) {
    if (!g || !g.bus || this.bound === g) return;
    this.bound = g;
    const on = (name, fn) => g.bus.on(name, (e) => { try { fn(e || {}, g); } catch (err) { console.warn('audio:', name, err); } });
    on('Crime', (e, gg) => this.crime(e, gg));
    on('Commotion', (e, gg) => this.commotion(e.pos, e.radius || 20, e.kind, gg));
    on('HeatChanged', (e, gg) => {
      const was = this.heat ? this.heat.level : 0; this.n.heat++;
      this.heat = { level: Math.max(0, Math.min(5, Number(e.level) || 0)), seen: !!e.seen };
      if (this.heat.level > was && this.heat.seen) this.halt(gg, null);
      if (this.heat.level === 0) this.heat = null;            // cleared: back to whatever the heat module says
    });
    on('WatchCall', (e, gg) => {
      const at = e.pos ? this.scenePos(e.pos, gg, _q).clone() : null; if (at) at.y += 1.6;
      this.s.play('shout_halt', at ? { pos: at, gain: 0.6, ref: 8, roll: 0.8, prio: 2, rate: 0.82, as: 'watch_call' } : { bus: 'sfx', gain: 0.35, prio: 2, rate: 0.82, as: 'watch_call' });
      this.n.call++;
    });
    on('Conch', (e, gg) => {                                 // a guard saw a crime and blows the conch (heat_witness.js)
      const at = e.pos ? this.scenePos(e.pos, gg, _q).clone() : null; if (at) at.y += 1.6;
      this.s.play('start', at ? { pos: at, gain: 0.9, ref: 16, prio: 3, as: 'conch' } : { bus: 'sfx', gain: 0.5, prio: 3, as: 'conch' });
      this.n.conch = (this.n.conch || 0) + 1;
    });
    on('MoneyChanged', (e) => {
      this.n.money++; const a = Number(e.amount) || 0; if (!a) return;
      this.s.play('chime_gold', { bus: 'ui', gain: a > 0 ? 0.5 : 0.28, rate: a > 0 ? 1 : 0.75, prio: 3, as: a > 0 ? 'chime_gold' : 'chime_spend' });
      this.n.chime++;
    });
  }
  crime(e, g) {
    this.n.crime++;
    const pos = this.scenePos(e.pos, g, _c);
    if (e.kind === 'brandish') { this.panic = Math.max(this.panic, 0.6); this.gasp(pos, g); return; }
    if (VIOLENT.test(e.kind || '')) this.commotion(pos, 22, e.kind, g, true);
    if (e.witnessed !== false && (/guard/.test(e.kind || '') || /theft/.test(e.kind || '') || e.witnessed === true)) this.halt(g, pos);
  }
  // people near pos scream and flee; the crowd falls silent for a while
  commotion(at, radius, kind, g, fromCrime = false) {
    const now = this.now();
    if (fromCrime && now - this.last.commotion < 0.8) return;          // the same blow sent as a Crime and a Commotion
    this.last.commotion = now; this.n.commotion++;
    const pos = this.scenePos(at, g, _q);
    this.panic = 1;
    if (now - this.last.scream < 1.2) return;
    this.last.scream = now;
    const r = Math.min(30, radius || 20), near = this.peopleNear(pos, r, 2, g);
    near.forEach((p, k) => { this.s.play('scream', { pos: p, gain: 0.55, ref: 5, prio: 2, delay: 0.1 + k * (0.25 + Math.random() * 0.35) }); this.n.scream++; });
    if (!near.length && this.s.ambience && this.s.ambience.env.town > 0.2) {          // someone out of sight
      const a = Math.random() * Math.PI * 2; _p.set(pos.x + Math.cos(a) * 8, pos.y + 1.5, pos.z + Math.sin(a) * 8);
      this.s.play('scream', { pos: _p, gain: 0.45, ref: 5, prio: 2, delay: 0.2 }); this.n.scream++;
    }
  }
  gasp(pos, g) {
    const now = this.now(); if (now - this.last.gasp < 4) return; this.last.gasp = now;
    const near = this.peopleNear(pos, 15, 1, g);
    if (near.length) { this.s.play('gasp', { pos: near[0], gain: 0.5, ref: 4, prio: 1 }); this.n.gasp++; }
  }
  // the watch shouts: from the nearest guard (the heat module's guards(), else a mission person who is a guard), else from
  // somewhere off to the side of the hero
  halt(g, at) {
    const now = this.now(); if (now - this.last.halt < 4) return; this.last.halt = now;
    const hero = this.heroPos(_p); let best = null, bd = 70 * 70;
    const look = (x) => { const p = this.posOf(x, g, _q); if (!p) return; const d = p.distanceToSquared(hero); if (d < bd) { bd = d; best = best || new THREE.Vector3(); best.copy(p); } };
    try { const gs = g && g.heat && typeof g.heat.guards === 'function' ? g.heat.guards() : null; if (gs) for (const x of gs) look(x); } catch { /* no heat module */ }
    if (!best && g && g.npcs) for (const n of g.npcs.values()) if (!n.gone && /guard|watch|soldier|sentry/i.test(`${n.npcId || ''} ${n.localId || ''} ${n.spec && n.spec.model || ''}`)) look(n);
    if (!best) {
      const from = at || hero, a = Math.random() * Math.PI * 2;
      best = new THREE.Vector3(from.x + Math.cos(a) * 16, from.y, from.z + Math.sin(a) * 16);
    }
    best.y += 1.6;
    this.s.play('shout_halt', { pos: best, gain: 0.75, ref: 7, roll: 0.8, prio: 3, delay: 0.25 + Math.random() * 0.3 });
    this.n.halt++;
  }

  // ---------------------------------------------------------------- per frame (cheap): panic fades, the crowd, the traders
  update(dt, t, still) {
    const s = this.s, c = s.c;
    this.bind(c.game && c.game());
    this.panic = Math.max(0, this.panic - dt / 20);          // about 13 s of silence, then the talk comes back
    if ((this.t.sense -= dt) > 0) return;
    this.t.sense = 0.5;
    const g = c.game && c.game(), hero = this.heroPos(_p);
    this.people = this.countNear(hero, 25, g);
    // the crowd: people near in a town, more by day, none in a panic
    const amb = s.ambience, town = amb ? amb.env.town : 0, time = c.timeName(), day = DAY[time] ?? 1;
    const presence = Math.min(1, Math.max(town * 0.55, this.people / 8));
    const want = still ? this.crowdG : presence * day * this.hush() * 0.32;
    if (!this.crowd && want > 0.01) {
      const v = s.play('bed_crowd', { bus: 'amb', gain: 0.0001, loop: true, prio: 2, as: 'crowd' });
      if (v) this.crowd = v;
    }
    if (this.crowd && !s.voices.includes(this.crowd)) { this.crowd = null; this.crowdG = 0; }
    if (this.crowd && Math.abs(want - this.crowdG) > 0.003) { this.crowd.ch.g.gain.setTargetAtTime(want, t, want < this.crowdG && this.panic > 0.3 ? 0.25 : 1.5); this.crowdG = want; }
    // a trader calls from a stall by day (not in a panic, not at night)
    if (!still && (this.t.trader -= 0.5) <= 0) {
      this.t.trader = 7 + Math.random() * 10;
      if (day >= 0.75 && this.panic < 0.1 && !s.dialogue) {
        const stalls = amb ? amb.near.props.filter((q) => q.id.startsWith('stall_') && (q.x - hero.x) ** 2 + (q.z - hero.z) ** 2 < 30 * 30) : [];
        let at = null;
        if (stalls.length) { const q = stalls[Math.floor(Math.random() * stalls.length)]; at = _q.set(q.x, q.y + 1.0, q.z); }
        else if (town > 0.5 && this.people >= 3) at = this.peopleNear(hero, 22, 1, g, 6)[0] || null;
        if (at) { s.play('call_trader', { pos: at, gain: 0.42, ref: 4, prio: 1, rate: 0.94 + Math.random() * 0.12 }); this.n.trader++; }
      }
    }
  }

  // ---------------------------------------------------------------- people and places
  heroPos(out) { const c = this.s.c; return out.copy(c.state && c.state.pos ? c.state.pos : c.camera.position); }
  // a scene point from a payload's pos (scene Vector3 by the contract; a plain {x,y,z} is taken too)
  scenePos(p, g, out) { if (p && typeof p.x === 'number') return out.set(p.x, p.y || 0, p.z); return this.heroPos(out); }
  // a person's scene position: an Actor (pos(out)), a mission person (pos in the mission frame), a walker (obj)
  posOf(x, g, out) {
    if (!x) return null;
    if (typeof x.pos === 'function') return x.pos(out);
    if (x.pos && x.pos.isVector3) { out.copy(x.pos); if (g && g.npcs && g.npcs.get(x.id) === x) out.add(g.root.position); return out; }
    if (x.obj && x.obj.getWorldPosition) return x.obj.getWorldPosition(out);
    return null;
  }
  // up to n people within r of p (heads, scene points; mission people who are not foes, and walkers); skip a few at random
  peopleNear(p, r, n, g, minD = 0) {
    const out = [], r2 = r * r, m2 = minD * minD, c = this.s.c;
    const consider = (x) => {
      if (out.length >= n || !x || x.gone || x.down || x.dead) return;
      const q = this.posOf(x, g, new THREE.Vector3()); if (!q) return;
      const d = q.distanceToSquared(p); if (d > r2 || d < m2 || Math.random() < 0.3) return;
      q.y += 1.55; out.push(q);
    };
    if (g && g.npcs) for (const x of g.npcs.values()) { if (g.sys && g.sys.isFoe && g.sys.isFoe(x)) continue; consider(x); }
    const w = c.walkers && c.walkers(); if (w) for (const x of w) consider(x);
    return out;
  }
  countNear(p, r, g) {
    let n = 0; const r2 = r * r, c = this.s.c;
    if (g && g.npcs) for (const x of g.npcs.values()) { if (x.gone || !x.obj) continue; _q.copy(x.pos).add(g.root.position); if (_q.distanceToSquared(p) < r2) n++; }
    const w = c.walkers && c.walkers(); if (w) for (const x of w) { if (x.obj && x.obj.getWorldPosition(_q).distanceToSquared(p) < r2) n++; }
    return n;
  }
  state() {
    return { panic: Math.round(this.panic * 100) / 100, people: this.people, crowd: Math.round(this.crowdG * 1000) / 1000, crowdOn: !!this.crowd, heat: this.heat, bound: !!this.bound, n: { ...this.n } };
  }
}
