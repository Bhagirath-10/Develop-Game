// A player for the tests: he fights as an ordinary player on a phone does.  He walks to the nearest bandit, strikes when he
// can, and when a blow is drawn back at him he steps back or rolls (as often as `skill` says, 0..1).
import * as R from '../rules.js';
export function bot(W, p, skill = 0.6, rnd = Math.random) {
  let seq = 1e6, seen = new Map(), next = 0, rollTill = 0, rollDir = null, bindT = 0;
  const say = (pos, yaw, extra = {}) => W.room.handle(p.id, { t: 'st', seq: ++seq, p: pos, yaw, mv: 'foot', w: 'sword', dr: 1, ...extra });
  const yawTo = (q) => Math.atan2(q[0] - p.p[0], -(q[1] - p.p[1]));
  const step = (to, v, extra = {}) => { const d = R.dist2(p.p, to), s = Math.min(d, v * 0.1), u = d > 0.01 ? [(to[0] - p.p[0]) / d, (to[1] - p.p[1]) / d] : [0, 0]; say([p.p[0] + u[0] * s, p.p[1] + u[1] * s, 0], extra.yaw ?? yawTo(to), extra); };
  // one tenth of a second of him; home: where he goes with nobody to fight
  return function act(home) {
    const now = W.t, C = W.room.contract; if (!C || p.st !== 'ok') return;
    const bs = [...C.bandits.values()], near = (l) => l.sort((x, y) => R.dist2(x.p, p.p) - R.dist2(y.p, p.p))[0];
    if (now < rollTill) return step([p.p[0] + rollDir[0], p.p[1] + rollDir[1], 0], 5.5, { at: 'roll', yaw: p.yaw });
    const threat = bs.find((b) => b.act === 'wind' && b.aim === p && R.dist2(b.p, p.p) < 2.6 && !seen.has(b.id + b.actT));
    if (threat && now - threat.actT > 300) { seen.set(threat.id + threat.actT, 1); if (rnd() < skill) { const u = [p.p[0] - threat.p[0], p.p[1] - threat.p[1]], l = Math.hypot(...u) || 1; rollDir = [u[0] / l * 3, u[1] / l * 3]; rollTill = now + 450; return; } }
    const kneel = near(bs.filter((b) => b.st === 'yielded')), foe = near(bs.filter((b) => b.st === 'fight' && R.dist2(b.p, p.p) < 60));
    if (kneel && (!foe || R.dist2(foe.p, p.p) > 6)) { if (R.dist2(kneel.p, p.p) > 1.8) return step(kneel.p, 5); if (!bindT) bindT = now + 1200; if (now >= bindT) { bindT = 0; W.room.handle(p.id, { t: 'bind', target: kneel.id }); } return say(p.p, yawTo(kneel.p)); }
    bindT = 0;
    // a friend fallen near by
    const fr = [...C.team].map((i) => W.room.players.get(i)).find((q) => q && q !== p && q.st === 'down' && R.dist2(q.p, p.p) < 15);
    if (fr && (!foe || R.dist2(foe.p, p.p) > 5)) { if (R.dist2(fr.p, p.p) > 1.5) return step(fr.p, 5); if (!fr.raise) W.room.handle(p.id, { t: 'raise', target: fr.id }); return say(p.p, p.yaw); }
    if (!foe) return R.dist2(p.p, home) > 3 ? step(home, 5) : say(p.p, p.yaw);
    if (R.dist2(foe.p, p.p) > 1.5) return step(foe.p, 4.5);
    say(p.p, yawTo(foe.p));
    if (now >= next) { const heavy = rnd() < 0.3; W.room.handle(p.id, { t: 'hit', target: foe.id, kind: heavy ? 'heavy' : 'light' }); next = now + (heavy ? 1300 : 800) + rnd() * 500; }
  };
}
