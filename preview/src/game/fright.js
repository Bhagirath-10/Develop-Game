// People at work take fright like everybody else in the street (townlife.js has the walkers, city_market.js the market's still people,
// this the ones who are people of the game: the four who keep a stall, the ones who give out side work).  The smith hammered on
// while he was struck.  Who is struck runs from the hero, ducks a good way off with his hands over his head, and walks back to his
// place when it has been quiet for a while; who only sees a fight close by ducks where he stands (behind his counter).
// A mission's own people stand for the story: while one runs, only the stall keepers take fright.
import { REVERED } from './player/actors.js';

export const FRIGHT = { see: 9, quiet: [16, 26], runM: 15, runS: 9 };
const ROUGH = /^(strike|down|kill)_/;
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Fright {
  constructor(g) {
    this.g = g; this.counts = { ran: 0, ducked: 0, back: 0 };
    g.bus.on('Crime', (c) => { if (c && ROUGH.test(c.kind || '') && c.pos) this.alarm(c.pos, c.victimId); });
    g.bus.on('Commotion', (c) => { if (c && c.kind === 'fight' && c.pos) this.alarm(c.pos, null); });
  }
  // may he take fright?  not a foe, a fighter, a guard with his own mind, somebody who follows or lies there
  may(n) {
    const g = this.g; if (n.gone || !n.loaded || !n.rig || n.animalObj || n.down || n.dead || n.tac || n.ai || n.borne || n.folk || n.escort || n.lead || n.rides || n.job === 'twist' || (n.task && n.task !== 'work')) return false;
    if (REVERED.test(n.npcId || '')) return false;
    if (n.trader) return true; if (g.runner && g.runner.busy) return false;
    const h = g.c.heroControls, sp = h && h.melee && h.melee.spars.get('mission:' + n.id); return !(sp && !sp.over) && !(g.sys && g.sys.isFoe(n));
  }
  // p: where it is (scene); victim: the actor's id of the one who was struck
  alarm(p, victim) {
    const g = this.g, at = p.clone().sub(g.root.position);
    for (const n of g.npcs.values()) {
      const hit = victim === 'mission:' + n.id; if ((!hit && d2(n.pos, at) > FRIGHT.see) || !this.may(n)) continue;
      const F = n.fright || (n.fright = { mode: 'duck', t: 0, home: (n.home || n.pos).clone(), yaw: n.yaw }), [a, b] = FRIGHT.quiet; F.calm = a + Math.random() * (b - a); n.faceTarget = null;
      if (hit && F.mode !== 'run') { F.mode = 'run'; F.t = 0; this.counts.ran++; } else if (!hit && F.mode !== 'run') { F.mode = 'duck'; this.counts.ducked++; }
      const E = g.economy; if (E && n.trader && E.shop && E.shop.id === n.trader) E.closeShop();
    }
  }
  // systems.js npcTask: what he does in this step
  task(n, hero, dt) {
    const F = n.fright; F.t += dt; F.calm -= dt; const sys = this.g.sys;
    if (F.mode === 'run') { if (F.t < FRIGHT.runS && d2(n.pos, hero) < FRIGHT.runM) { sys.step(n, sys.ways.fleeTo(n, hero), dt, 3.6, 0); return true; } F.mode = 'duck'; }
    if (F.mode === 'duck') { n.speed = 0; if (F.calm > 0) return true; F.mode = 'back'; F.t = 0; }
    // back to his place; one who cannot find the way is there when nobody looks
    if (d2(n.pos, F.home) > 0.5) { if (F.t < 25 || this.g.leavers.seen(n)) { sys.step(n, F.home, dt, 1.35, 0.3); if (F.t < 60) return true; } n.pos.copy(F.home); }
    n.yaw = F.yaw; n.fright = null; n.speed = 0; this.counts.back++; return true;
  }
}
