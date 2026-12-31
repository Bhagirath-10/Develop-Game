// The black picture (#g-fade).  Several things want it dark: a road being cut and what is set down behind it (systems.js,
// walled_in.js, settled.js: 'road'), a flash, a jump through the dark (game.js), and a mission's fade_out / fade_in.  It is
// light again when nobody wants it dark any more; before, the first one done lit it for all.
//   darken(g, who, on)     who: a name, or any object of one's own for a moment that may come twice
//   isDark(g)              does anybody want it dark?
//   darkUntil(g, promise)  dark until it is done (heroes.js: the other hero's body)
//   new StageFade(g)       fade(dark, seconds) for the missions' actions (hub.fade); on; tick(dt)
const wants = new WeakMap(), of = (g) => { let s = wants.get(g); if (!s) wants.set(g, s = new Set()); return s; };
// now: black in this very picture, not in a quarter of a second (he was set down elsewhere, and what stands there comes up meanwhile)
export function darken(g, who, on, now = false) {
  const s = of(g), el = g.fadeEl; if (on) s.add(who); else s.delete(who); if (!el) return;
  if (now && on && el.style) el.style.transition = 'none'; else if (!s.size && el.style && el.style.transition) { void el.offsetWidth; el.style.transition = ''; }
  el.classList.toggle('on', s.size > 0);
}
export const isDark = (g) => of(g).size > 0;
// dark until p is done, `most` milliseconds of the clock at most
export function darkUntil(g, p, most = 3000) { const who = {}, off = () => { clearTimeout(t); darken(g, who, false); }, t = setTimeout(off, most); darken(g, who, true); p.then(off, off); return p; }

const LEAST_S = 0.3, MOST_S = 0.6;        // the way into the dark: long enough to be black at its end (the picture takes 0.25 s), never a wait
const SET_S = 0.2, COME_S = 1.5;          // black a moment for what is set down in it; until who was put there has his body, at most so long
export const DARK_MOST_S = 3;             // whatever happens: light again after this
// A stage that begins in the dark: "fade_out, it is evening, Drona stands there, fade_in".  fade_out holds the list of actions
// until the picture is black; what follows happens unseen.  fade_in does not hold it: the scene after it is there when the
// picture comes back.  No goal, no clock and no blow counts before that (mission.js tick, systems.js inDark, game.js inputLocked).
export class StageFade {
  constructor(g) { this.g = g; this.f = null; this.last = null; this.count = { dark: 0, late: 0 }; }
  get on() { return !!this.f; }
  get black() { return !!this.f && this.f.handle.done; }
  fade(dark, seconds) {
    const r = this.g.runner, f = this.f;
    if (!dark) { if (f) { f.out = 0; f.handle.done = true; } return { done: true, blocking: false }; }
    if (f) return f.handle;
    this.f = { t: 0, s: Math.min(MOST_S, Math.max(LEAST_S, seconds)), out: null, ctx: r.ctx, stage: r.ctx && r.ctx.stageId, had: new Set([...this.g.npcs.keys(), ...this.g.props.keys()]), handle: { done: false, blocking: true } };
    this.count.dark++; darken(this.g, 'stage', true); return this.f.handle;
  }
  light(why) { const f = this.f; if (!f) return; this.f = null; f.handle.done = true; this.last = { why, s: Math.round(f.t * 100) / 100, stage: f.stage }; darken(this.g, 'stage', false); }
  coming() { const { npcs } = this.g, hero = this.g.heroF0(); for (const [id, n] of npcs) if (!this.f.had.has(id) && !n.loaded && !n.gone && n.pos.distanceTo(hero) < 60) return true; return false; }
  // before the mission's own step (runner.tick)
  tick(dt) {
    const f = this.f, r = this.g.runner; if (!f) return; f.t += dt;
    if (r.state !== 'stage' || r.ctx !== f.ctx || r.ctx.stageId !== f.stage) return this.light('its stage is over');          // failed, tried again, left, or on to the next
    if (f.t >= DARK_MOST_S) { this.count.late++; return this.light('at the latest'); }
    if (!f.handle.done) { if (f.t >= f.s) f.handle.done = true; return; }
    if (f.out === null) return; f.out += dt; if (f.out >= SET_S && (f.out >= COME_S || !this.coming())) this.light('done');
  }
}
