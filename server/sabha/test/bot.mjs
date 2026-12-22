// A player for the tests: he fights as an ordinary player on a phone does.  He walks to the nearest bandit, strikes when he
// can, and when a blow is drawn back at him he steps back or rolls (as often as `skill` says, 0..1).
import * as R from '../rules.js';
export function bot(W, p, skill = 0.6, rnd = Math.random, bold = 1) {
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
    // their chief calls him out: he takes a breath and goes (a timid one says no); in the ring he fights the chief and nobody else
    const D = C.call; if (D && !D.on) { if (D.to === p.id && now - D.askT > 1500 && !seen.has('c' + D.askT)) { seen.set('c' + D.askT, 1); W.room.handle(p.id, { t: 'call', yes: bold > 0 && rnd() < bold }); } return say(p.p, yawTo(C.bandits.get(D.chief).p)); }
    const mine = D && D.on && D.to === p.id; for (let i = bs.length - 1; i >= 0; i--) if (D && (bs[i].id === D.chief) !== mine) bs.splice(i, 1);
    const kneel = mine ? null : near(bs.filter((b) => b.st === 'yielded')), foes = bs.filter((b) => b.st === 'fight' && R.dist2(b.p, p.p) < 60), far = (b) => R.dist2(b.p, p.p) - (b.kind === 'torch' ? 8 : 0), foe = foes.sort((x, y) => far(x) - far(y))[0];      // the torches first
    if (kneel && (!foe || R.dist2(foe.p, p.p) > 6)) { if (R.dist2(kneel.p, p.p) > 1.8) return step(kneel.p, 5); if (!bindT) bindT = now + 1200; if (now >= bindT) { bindT = 0; W.room.handle(p.id, { t: 'bind', target: kneel.id }); } return say(p.p, yawTo(kneel.p)); }
    bindT = 0;
    // the hands: a fire (water from the well first), a wheel, a tied man.  One or two of them go; the others keep the bandits off
    const jobs = mine ? [] : [...C.jobs.values()], rank = [...C.team].map((i) => W.room.players.get(i)).filter((q) => q && q.st === 'ok' && !(D && D.on && D.to === q.id)), nth = (at) => [...rank].sort((x, y) => R.dist2(x.p, at) - R.dist2(y.p, at)).indexOf(p);
    const fire = jobs.find((j) => j.kind === 'fire'), job = p.pot && fire ? fire : jobs.find((j) => j.kind !== 'fire' && j.kind !== 'well' && nth(j.p) < 2) || (fire && nth(fire.p) < 2 ? jobs.find((j) => j.kind === 'well') : null);
    if (job && (!foe || R.dist2(foe.p, p.p) > (rank.length > 2 || p.pot ? 2.5 : 5) || (p.hand && !bs.some((b) => b.act === 'wind' && b.aim === p)))) { if (R.dist2(job.p, p.p) > 2) return step(job.p, 5); if (!p.hand) W.room.handle(p.id, { t: 'help', target: job.id }); return say(p.p, yawTo(job.p)); }
    // a friend fallen near by
    const fr = mine ? null : [...C.team].map((i) => W.room.players.get(i)).find((q) => q && q !== p && q.st === 'down' && R.dist2(q.p, p.p) < 15);
    if (fr && (!foe || R.dist2(foe.p, p.p) > 5)) { if (R.dist2(fr.p, p.p) > 1.5) return step(fr.p, 5); if (!fr.raise) W.room.handle(p.id, { t: 'raise', target: fr.id }); return say(p.p, p.yaw); }
    if (!foe) return R.dist2(p.p, home) > 3 ? step(home, 5) : say(p.p, p.yaw);
    if (R.dist2(foe.p, p.p) > 1.5) return step(foe.p, 4.5);
    say(p.p, yawTo(foe.p));
    if (now >= next) { const heavy = rnd() < 0.3; W.room.handle(p.id, { t: 'hit', target: foe.id, kind: heavy ? 'heavy' : 'light' }); next = now + (heavy ? 1300 : 800) + rnd() * 500 + (1 - skill) * 700; }
  };
}
