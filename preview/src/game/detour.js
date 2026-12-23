// A way round for the mission's people (escorts, foes, people led somewhere).  They walk straight at their goal and
// slide along what is in the way (game.js freeDir); held up for 2 s they used to walk straight on, through the house.
// Now the walk grid the radar's route uses (nav.js: 3 m cells made from the tiles' own colliders) is asked for a way
// round, a millisecond or two a step, and he walks it.  Straight on stays as the last resort only: out of the hero's
// sight, or after 6 s more with no way at all (and is then put out of the wall he ends in: solid.js); a man out of sight who made no way for 8 s is set at his goal's free
// spot, so a mission never waits for ever for someone it needs.
import { Nav } from './nav.js';

const SIGHT = 40;               // nearer to the hero than this he is "in the picture" (m)
const flat2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Detour {
  constructor(g) { this.g = g; this.nav = new Nav(g.world); this.counts = { planned: 0, none: 0, through: 0, set: 0 }; }
  // n was held up for 2 s on his way to goal (mission frame).  true: handled here (he waits, or walks the way round);
  // false: the caller walks him straight on.
  walk(n, goal, dt, speed) {
    const g = this.g; let d = n.detour;
    if (d && d.goal && flat2(d.goal, goal) > 6) d = n.detour = null;          // the goal moved on (the hero walked): anew
    if (!d) d = n.detour = { goal: goal.clone(), job: null, asked: false, path: null, held: 0 };
    // one plan at a time (the walk grid's planner builds a tile's grid while it plans: two at once trip over each other)
    if (!d.asked) { if (this.busy && this.busy !== n && !this.busy.gone && this.busy.detour && this.busy.detour.job) return true; this.busy = n; d.asked = true; d.job = this.nav.plan(g.f0ToKm(n.pos), g.f0ToKm(goal)); }
    if (d.job) {
      const t0 = performance.now();
      for (;;) {
        let r; try { r = d.job.next(); } catch { r = { done: true, value: null }; }
        if (r.done) {
          d.job = null;
          if (r.value && r.value.length > 2) { d.path = r.value.slice(1, -1).map((p) => g.onGround(g.kmToF0(p))); d.path.push(goal.clone()); this.counts.planned++; } else { d.none = true; this.counts.none++; }
          break;
        }
        if (performance.now() - t0 > 1.5) break;
      }
      if (d.job) return true;                     // he stands and looks for the way
    }
    if (d.path && d.path.length) {
      const next = d.path[0];
      if (flat2(next, n.pos) < 1.6) { d.path.shift(); d.held = 0; if (!d.path.length) { n.detour = null; n.blocked = 0; } return true; }
      const x = n.pos.x, z = n.pos.z; g.moveToward(n, next, dt, speed);
      if (Math.hypot(n.pos.x - x, n.pos.z - z) < speed * dt * 0.2) d.held += dt; else d.held = 0;
      n.blocked = 2;                              // (still on the way round)
      if (d.held > 3) { d.path = null; d.none = true; }
      return true;
    }
    // no way on the grid: wait while the player can see him, then straight on; out of sight for long: set at the goal
    d.wait = (d.wait || 0) + dt;
    const seen = flat2(n.pos, g.heroF0()) < SIGHT;
    if (!seen && d.wait > 8 && g.solid) {
      const q = g.solid.safeSpot(g.sceneOf(goal), { self: n, maxR: 6 }).sub(g.root.position); g.placeNpc(n, g.onGround(q)); n.detour = null; n.blocked = 0; this.counts.set++; return true;
    }
    if (seen && d.wait < 6) return true;
    this.counts.through++;
    return false;
  }
}
