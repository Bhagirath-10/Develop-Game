// The breath of the horses in the race of the arena road (activities.js), without any page so that node can count it out
// (test_roam31.mjs).  The road is over a kilometre long and a horse has 31 seconds of gallop in him: who gallops till his
// horse has no breath left is slow for a while, who eases off in time has it back soon.  The other rider's horse is no
// better: he gallops, rests at a canter, and gallops again.
export const SPENT_TO = 35;            // a horse ridden till he had no breath left gallops again from here on
export const TIRES = 25, FRESH = 65;   // when the hero is told to ease off, and when to gallop again
// the horse's breath in one step; racing: it comes back at a canter too.  true: this moment he has none left (down to a canter)
export function breathe(x, gait, ST, racing, dt) {
  if (gait === 4) { x.stamina -= ST.gallop * dt; if (x.stamina <= 0) { x.stamina = 0; x.spent = !!racing; return true; } }
  else x.stamina = Math.min(ST.max, x.stamina + ST.regen * dt * (gait <= 2 ? 1 : racing ? (x.spent ? 0.5 : 0.9) : 0.3));
  if (x.spent && (!racing || x.stamina >= SPENT_TO)) x.spent = false;
  return false;
}
export const maySprint = (x) => x.stamina >= (x.spent ? SPENT_TO : 10);
export const spentSlow = (x, gait) => (x.spent && gait === 3 ? 0.8 : 1);
// the other rider: m/s at a gallop and at a canter, how long each lasts (s); a little faster after each win of the hero
export const RIVAL = { gallop: 10.4, canter: 6.8, runS: 17, restS: 10, win: 0.015, level: { katha: 0.88, yoddha: 1, maharathi: 1.05 } };
export function rivalPace(r, dt, wins, level) {
  const c = RIVAL.runS + RIVAL.restS; r.paceT = (r.paceT || 0) + dt; r.rests = r.paceT % c > RIVAL.runS;
  return (r.rests ? RIVAL.canter : RIVAL.gallop) * (1 + RIVAL.win * Math.min(4, wins)) * (RIVAL.level[level] || 1) * (r.whipK || 1);
}
// how long the hero needs for the road, by the way he rides: 'pace' eases off when told to, 'dry' gallops whenever he can,
// 'canter' never gallops again after the first time (metres, s; lost: what the start, the post and a bump or two cost him)
export function rideOut(way, len, speeds, ST, lost = 6) {
  const x = { stamina: ST.max }, dt = 0.05; let t = lost, d = 0, gait = 4, ease = false, first = true;
  while (d < len && t < 999) {
    if (way === 'pace') { if (x.stamina < TIRES) ease = true; if (x.stamina > FRESH) ease = false; gait = ease ? 3 : 4; }
    else if (way === 'dry') { if (gait !== 4 && maySprint(x)) gait = 4; } else if (!first) gait = 3;
    if (breathe(x, gait, ST, true, dt)) { gait = 3; first = false; }
    d += speeds[gait] * spentSlow(x, gait) * dt; t += dt;
  }
  return t;
}
export function rivalOut(len, wins, level, lost = 5) { const r = {}; let t = lost, d = 0; while (d < len) { if (d > len * 0.75 && !r.whipK) r.whipK = 1.04; d += rivalPace(r, 0.05, wins, level) * 0.05; t += 0.05; } return t; }
