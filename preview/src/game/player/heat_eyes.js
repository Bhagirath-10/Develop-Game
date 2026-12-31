// The watch's eyes (doc 18 HUD6, CE4): what the town watch knows of the hero and where it looks, so an escape is a plan
// (put the weapon away, leave the horse, keep out of the hot places till dawn), not a timer.  Part of heat.js.
//   - A description: when a crime is seen the watch notes what the hero looks like now: "a tall man", the weapon in his
//     hand ("a copper sword"), the horse or the chariot under him.  The guards call it out as short lines (subtitles,
//     a shout: "Look for a tall man with a copper sword.", "Riding a horse.").  A chip under the drums shows what they
//     seek ("Seen: copper sword · horse"); a part he no longer matches (the sword put away, off the horse) drops off
//     the chip; with none left the watch loses him faster.  While they see him they note his look again.
//   - Hot places: where a crime was seen stays watched till the next dawn (a hatched ring on the radar).  The watch
//     searching for him looks there first; back in a hot place with the look they were told of (the weapon out, on the
//     horse), people who see him for a few seconds know him again and the watch comes (level 1: "That's the one!").
//   - Paying the fine, a bribe, the cells or being seized forgives the description; the places stay hot till dawn.
// Cheap: a few checks twice a second, the description only on a crime or while seen.
import * as THREE from 'three';
import { hw } from './heat_words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const fd = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const EYES = { hotR: 45, hotMax: 4, merge: 30, knowS: 3, lineS: 2.8, searchLineS: 18 };

export class WatchEyes {
  constructor(heat) {
    this.H = heat; this.g = heat.g;
    this.desc = null;            // { who, parts: ['w_sword', 'horse'] } what the watch was told
    this.hot = [];               // { id, pos (F0), r, day, hour, night }
    this.queue = []; this.lines = []; this.sub = null; this.t = 0; this.senseT = 0; this.knownT = 0; this.lastLine = -1e9; this.serial = 0;
    this.wasSeen = false; this.log = [];
  }
  w(k) { return hw(this.H.lang(), k); }
  hero() { return this.H.hero(); }

  // ---- what the hero looks like now
  look() {
    const h = this.hero(); if (!h) return { who: 'man', parts: [] };
    const c = h.hero && h.hero.c; const woman = !!(c && /^f/i.test(c.sex || ''));
    const tall = ((h.hero && h.hero.rig && h.hero.rig.height) || 1.75) >= 1.72;
    const parts = []; const wp = h.weapons;
    if (wp.drawn && wp.current !== 'fists') parts.push('w_' + wp.current);
    if (h.mount.riding) parts.push('horse'); else if (h.mount.driving) parts.push(h.mount.chariot && h.mount.chariot.vehicleId === 'cart' ? 'cart' : 'chariot');      // (on a carter's ox cart the watch called "On a chariot")
    return { who: (tall ? 'tall_' : '') + (woman ? 'woman' : 'man'), parts };
  }
  // the parts of the description he still matches
  matching() { if (!this.desc) return []; const now = this.look().parts; return this.desc.parts.filter((p) => now.includes(p)); }
  // unseen with none of the told parts left: the watch loses him faster (heat.js)
  loseK() { return this.desc && this.desc.parts.length && !this.matching().length ? 1.6 : 1; }

  // ---- a crime seen (heat.onCrime): the place is hot, the look noted, the lines called out
  // (look: what he looked like at the deed, when a witness tells it later, heat_witness.js)
  crime(posF0, rising, look) {
    this.addHot(posF0);
    const now = look || this.look();
    if (!this.desc || rising === 'new') this.desc = { who: now.who, parts: now.parts.slice() };
    else for (const p of now.parts) if (!this.desc.parts.includes(p)) this.desc.parts.push(p);
    if (rising) this.callOut(rising === 'new');
  }
  callOut(fresh) {
    const d = this.desc; if (!d) return;
    const who = this.w('d_' + d.who), wpn = d.parts.find((p) => p.startsWith('w_'));
    const L = [wpn ? this.w('say_with').replace('{who}', who).replace('{w}', this.w('d_' + wpn)) : this.w('say_look').replace('{who}', who)];
    if (d.parts.includes('horse')) L.push(this.w('say_horse')); else if (d.parts.includes('chariot')) L.push(this.w('say_chariot')); else if (d.parts.includes('cart')) L.push(this.w('say_cart'));
    if (fresh) L.push(this.w('say_hot'));
    this.queue = L.map((text, i) => ({ at: this.t + 1.2 + i * (EYES.lineS + 0.3), text }));
  }
  addHot(p) {
    const g = this.g; const near = this.hot.find((x) => fd(x.pos, p) < EYES.merge);
    const stamp = { day: g.sys.day || 1, hour: g.hour ?? 12, night: false };
    if (near) { Object.assign(near, stamp); return; }
    this.hot.push({ id: ++this.serial, pos: p.clone(), r: EYES.hotR, ...stamp, lastHour: stamp.hour });
    if (this.hot.length > EYES.hotMax) this.hot.shift();
    this.log.push('hot ' + this.hot.length);
  }
  inHot(p) { for (const x of this.hot) if (fd(x.pos, p) < x.r) return x; return null; }
  // the next dawn ends a hot place: a new day at 6 or later, or the clock past 6 after a crime before it, or the
  // clock turned back (a night slept, a journey) to 6 or later
  expire() {
    const g = this.g, day = g.sys.day || 1, hr = g.hour ?? 12;
    for (let i = this.hot.length - 1; i >= 0; i--) {
      const x = this.hot[i];
      if (hr < x.lastHour - 0.5) x.night = true;
      x.lastHour = hr;
      if (hr >= 6 && (day > x.day || x.night || (x.hour < 6 && hr >= 6 && day === x.day && hr > x.hour))) { this.hot.splice(i, 1); this.log.push('dawn'); }
    }
  }
  // where a searching watchman looks first: the nearest hot place in reach he has not looked at yet
  firstLook(n, ls) {
    if (!this.hot.length) return null;
    const seen = n.hotSeen || (n.hotSeen = new Set());
    let best = null, bd = this.H.searchRadius + 60;
    for (const x of this.hot) { if (seen.has(x.id)) continue; const d = fd(x.pos, ls); if (d < bd) { bd = d; best = x; } }
    if (!best) return null;
    seen.add(best.id);
    const a = Math.random() * Math.PI * 2, r = Math.random() * best.r * 0.5;
    return V(best.pos.x + Math.sin(a) * r, best.pos.y, best.pos.z + Math.cos(a) * r);
  }
  // fine, bribe, the cells, seized: the slate is clean (the places stay hot till dawn)
  forgive() { this.desc = null; this.queue = []; this.knownT = 0; }
  reset() { this.forgive(); this.hot = []; this.lines = []; this.endSub(true); }

  // ---- every step (heat.update)
  update(dt) {
    const H = this.H, g = this.g;
    this.t += dt;
    // the lines, one at a time, as subtitles (never over a mission's own line)
    if (this.queue.length && this.queue[0].at <= this.t) this.say(this.queue.shift().text);
    if (this.sub && this.t > this.sub.until) this.endSub();
    if ((this.senseT -= dt) > 0) return;
    this.senseT = 0.5;
    if (this.hot.length) this.expire();
    if (H.level > 0) {
      // seen: they note his look again; lost from sight: a guard calls the description now and then
      if (H.seen) { const now = this.look(); this.desc = { who: now.who, parts: now.parts }; }
      else if (this.wasSeen && this.t - this.lastLine > EYES.searchLineS && !this.queue.length) this.callOut(false);
      this.wasSeen = H.seen; this.knownT = 0;
      return;
    }
    this.wasSeen = false;
    // known again: back in a hot place with the look they were told of, seen by people about
    if (!this.desc || !this.hot.length || H.quiet()) { this.knownT = 0; return; }
    const hero = H.heroF0.copy(g.state.pos).sub(g.root.position);
    if (!this.inHot(hero) || !this.matching().length) { this.knownT = Math.max(0, this.knownT - 0.5); return; }
    if (H.witnessed(g.state.pos, null)) this.knownT += 0.5; else this.knownT = Math.max(0, this.knownT - 0.25);
    if (this.knownT >= EYES.knowS) {
      this.knownT = 0; this.log.push('known');
      H.onCrime({ kind: 'recognised', pos: g.state.pos.clone(), victimId: null, witnessed: true });
      g.hud.toast(this.w('shout_known'), 2.2); H.lastShout = 'shout_known';
    }
  }
  say(text) {
    const g = this.g, hud = g.hud; this.lastLine = this.t;
    this.lines.push(text); if (this.lines.length > 8) this.lines.shift();
    // from the nearest watchman (the voice: voices.js on WatchCall)
    const n = this.H.nearestGuard(80);
    g.bus.emit('WatchCall', { pos: n ? g.sceneOf(n.pos) : null, text });
    if (hud.render && hud.render.sub && !this.sub) return;              // a mission's line is on: the call is heard, not shown
    hud.showSubtitle('npc_x_watchman', text, EYES.lineS); this.sub = { text, until: this.t + EYES.lineS };
  }
  endSub(force) {
    const s = this.sub; this.sub = null; if (!s) return;
    const hud = this.g.hud; const r = hud.render && hud.render.sub;
    if (force || (r && r.speaker === 'npc_x_watchman' && r.text === s.text)) hud.showSubtitle(null, null);
  }

  // ---- the HUD chip under the drums and the radar's hot places
  chip() {
    if (!this.desc || this.H.level <= 0) return '';
    const parts = this.matching(); if (!parts.length) return '';
    return `${this.w('seen')}: ${parts.map((p) => this.w('d_' + p).replace(/^(a|an) /, '')).join(' · ')}`;
  }
  hotKm() { const g = this.g; if (!this.hot.length || !g.f0ToKm) return null; return this.hot.map((x) => { const k = g.f0ToKm(x.pos); return { x: k.x, y: k.y, r: x.r / 1000 }; }); }
  state() {
    const hero = this.g.heroF0();
    return { desc: this.desc ? { who: this.desc.who, parts: this.desc.parts.slice() } : null, matching: this.matching(), chip: this.chip(), lines: this.lines.slice(), queued: this.queue.length,
      hot: this.hot.map((x) => ({ id: x.id, dist: Math.round(fd(x.pos, hero)), r: x.r, day: x.day, hour: x.hour })), inHot: !!this.inHot(hero), knownT: this.knownT, log: this.log.slice(-8) };
  }
}
