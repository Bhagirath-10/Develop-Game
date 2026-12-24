import { parkAt } from './set_down.js'; import { darken } from './dark.js';

// Whose time it is: the chapter of the story mission that runs (also one played again later), else the chapter the
// story has come to.  What looks different in the war asks here (the council tents, the camps).
export function storyChapter(g) {
  if (!g) return 1;
  const d = g.runner && g.runner.state !== 'idle' ? g.def : null;
  return (d && /^(story|prep|deed)$/.test(d.kind) && d.chapter) || (g.progress && g.progress.chapter) || 1;
}

// The war camps when the story goes from chapter 12 to 13 while he is near one, or when a mission of an earlier or a later
// time is played there again: the camp of the other time is taken off and the right one put up, never before his eyes: in
// the dark there is (a cut road, the start of a scene), else in a short one of its own when nobody speaks.
export class CampTurn {
  constructor(g) { this.g = g; this.own = null; this.count = 0; }
  update() {
    const g = this.g, sys = g.sys, T = g.world.land && g.world.land.towns; if (!T || !T.outdated || !sys) return;
    const km = g.f0ToKm(g.heroF0()), p = T.outdated(km), D = sys.dark;
    if (!p) { if (this.own) { this.own.wait = false; this.own = null; } return; }
    if (D) { if (D.t > 0.3) { T.renew(p, km); this.count++; this.stand(); } return; }          // (0.3 s: the picture is black)
    this.own = null; const R = g.runner; if (g.cine || g.choice || g.failInfo || sys.mg || (sys.cuts && sys.cuts.length) || (R && R.dialogue && R.dialogue.current)) return;
    this.own = sys.dark = { t: 0, at: performance.now(), km: null, snap: false, wait: true }; darken(g, 'road', true);
  }
  // a tent may stand now where he stood: he, his horse or his team on the nearest free ground, with those who go with him
  stand() {
    const g = this.g, m = g.c.heroControls && g.c.heroControls.mount, at = g.heroF0(), fit = parkAt(g, at, g.state.yaw, m && m.driving ? 'team' : m && m.riding ? 'horse' : 'foot');
    if (fit && Math.hypot(fit.at.x - at.x, fit.at.z - at.z) > 0.5) g.walledIn.move(g.onGround(fit.at), fit.yaw);
  }
}
