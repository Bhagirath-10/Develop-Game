// Medals that stack, and the player's own numbers (docs/design/18-gta-research.md MS2, MS7).
//  - A mission's medals come from its file (`medals`: id, text, check).  A pass keeps the BEST of every try: the
//    medals won before stay won (they stack over replays), the best time is the shortest.  The record is the mission
//    log's own (`missionLog.passed`, saved per profile), so the Journey, the saves and the profile card see the stack.
//  - The metal of a mission (doc 18 MS2): copper = passed, silver = at least half of its medals, gold = all of them.
//  - The Chronicle's numbers (MS7): ground covered on foot and on horse or chariot, foes beaten (spared or slain).
// Nothing here knows a mission by name.

export const TIERS = ['copper', 'silver', 'gold'];
// the metal for `got` medals of `max`
export function tierOf(got, max) {
  if (!(max > 0)) return 'copper';
  if (got >= max) return 'gold';
  return got * 2 >= max ? 'silver' : 'copper';
}
// a pass record over an older one: medals joined, the best time kept
export function stack(prev, rec) {
  if (!prev || !rec) return rec;
  const medals = [...new Set([...(prev.medals || []), ...(rec.medals || [])])];
  const times = [prev.best_s, prev.seconds, rec.seconds].filter((s) => typeof s === 'number' && s > 0);
  const out = { ...prev, ...rec, medals, last: rec.medals || [] };
  if (times.length) out.best_s = Math.min(...times);
  if (!rec.jump) delete out.jump;                     // played for real now, not only counted by a chapter jump
  return out;
}

// the mission log keeps the stack; the game keeps what a run started with (for the card: which medals are new)
export function installMedals(g) {
  const log = g.hub.missionLog;
  if (!log || log.__stacked) return;
  log.__stacked = true;
  const mark = log.markPassed.bind(log);
  log.markPassed = (id, rec) => mark(id, stack(log.passed.get(id), rec));
  g.medalsAtStart = null;
  g.bus.on('MissionStarted', (e) => { const r = log.passed.get(e.missionId); g.medalsAtStart = { id: e.missionId, medals: r ? [...(r.medals || [])] : [], best_s: r ? r.best_s ?? r.seconds ?? null : null }; });
}

// ---------------------------------------------------------------- the Chronicle's numbers
const ZERO = () => ({ foot_m: 0, ride_m: 0, chariot_m: 0, spared: 0, slain: 0, fled: 0, missions_tried: 0, fails: 0, replays: 0 });
export class Chronicle {
  constructor() { this.n = ZERO(); this.last = null; }
  reset() { this.n = ZERO(); this.last = null; }
  toJson() { const o = {}; for (const [k, v] of Object.entries(this.n)) o[k] = Math.round(v); return o; }
  fromJson(j) { this.reset(); if (j && typeof j === 'object') for (const k of Object.keys(this.n)) if (typeof j[k] === 'number') this.n[k] = j[k]; }
  listen(g) {
    g.bus.on('NpcDown', (e) => { if (e.fled) this.n.fled++; else if (e.killed) this.n.slain++; else this.n.spared++; });
    g.bus.on('MissionStarted', () => { this.n.missions_tried++; });
    g.bus.on('MissionFailed', () => { this.n.fails++; });
  }
  // once a frame: the hero's step (a jump of more than 25 m is a teleport, a load or a travel cut: not counted)
  step(pos, how) {
    const L = this.last;
    if (L) {
      const d = Math.hypot(pos.x - L.x, pos.z - L.z);
      if (d > 0.02 && d < 25) this.n[how === 'ride' ? 'ride_m' : how === 'chariot' ? 'chariot_m' : 'foot_m'] += d;
    }
    if (!L) this.last = { x: pos.x, z: pos.z }; else { L.x = pos.x; L.z = pos.z; }
  }
}
