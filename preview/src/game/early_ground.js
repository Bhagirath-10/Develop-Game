// Who and what a mission puts down far from the player gets the height of the land's formula, as long as the ground there is
// not in: on the open land the fine square is drawn only where he walks, and a town's own ground comes with its tile.  When it
// comes in, it is up to three metres higher or lower: the drum keepers sat in the air over their hill.  So each remembers that
// he was put down early; when the ground is there and the player comes near, he is set on it, once.  Not who has moved since,
// who lies, falls, rides, is carried or stands on something (he does not have the ground's height), and nothing that floats.
// (The rule beside it, updateNpcs in game.js, lifts one onto a floor that came in after the ground.)
import { inPicture } from './comings.js';

const NEAR = 80, CLOSE = 40, WAIT_S = 3, STEP_S = 0.5, SAME = 0.03, FLOATS = /boat|raft|ferry|sail/;
const same = (a, b) => Math.abs(a.x - b.x) < 0.05 && Math.abs(a.z - b.z) < 0.05 && Math.abs(a.y - b.y) < 0.02;

export class EarlyGround {
  constructor(g) { this.g = g; this.list = new Map(); this.t = 0; this.counts = { early: 0, set: 0, gone: 0 }; }
  // is the ground a man will walk on not in there yet?
  early(p) {
    const g = this.g, W = g.world, k = g.f0ToKm(p), T = W.land && W.land.terrain; if (!T) return false;
    return g.sys && g.sys.builtTile(k) ? !W.tileAt(k.x, k.y) : !T.fineAt(k.x, k.y);
  }
  // put down just now (a person or a thing): he has the ground's height, and the ground is only the formula's
  put(x) {
    if (FLOATS.test(x.model || '') || (x.pickups && x.pickups.length) || !this.early(x.pos)) return x;
    const y = this.g.world.heightAt(this.g.sceneOf(x.pos), false); if (y === null || Math.abs(y - x.pos.y) > 0.02) return x;
    this.list.set(x, { at: x.pos.clone(), wait: 0 }); this.counts.early++; return x;
  }
  over(x) { return x.gone || !(this.g.npcs.get(x.id) === x || this.g.props.get(x.id) === x) || x.retired || x.dead || x.down || x._lie || x.vehicle || x.rideOn || x.borne || x.heldDown || x.arrowBed || (x.act && /lie|fall|climb|swim/.test(x.act.id || '')) || (x.path && x.path.length); }
  // all: a scene begins now, before its first picture
  update(dt, all = false) {
    if (!this.list.size) return; const g = this.g; if (!all) { if (g.cine || (this.t -= dt) > 0) return; this.t = STEP_S; }
    const hero = g.heroF0();
    for (const [x, L] of this.list) {
      if (this.over(x) || !same(x.pos, L.at)) { this.list.delete(x); this.counts.gone++; continue; }
      const d = Math.hypot(x.pos.x - hero.x, x.pos.z - hero.z); if (d > NEAR || this.early(x.pos)) continue;
      if (!all && d < CLOSE && L.wait < WAIT_S && !(g.sys.dark && g.sys.dark.t > 0.3) && inPicture(g.c.camera, g.sceneOf(x.pos), 1.5, CLOSE + 20)) { L.wait += STEP_S; continue; }          // (he looks at it: in a moment, when he does not)
      this.list.delete(x); g.floorNew(x.pos); const y = g.ground(x.pos); if (y === null || Math.abs(y - x.pos.y) < SAME) continue;
      const to = x.pos.clone(); to.y = y; if (x.home && Math.hypot(x.home.x - to.x, x.home.z - to.z) < 0.05) x.home.y = y; g.sys.moveThing(x, to); this.counts.set++;
    }
  }
  clear() { this.list.clear(); }
}
