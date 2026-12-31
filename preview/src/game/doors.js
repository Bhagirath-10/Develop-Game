// The doors to the endings (docs/design/28-endings.md 3.3 and part 8): which last missions this player has earned.
// The doors are data, game/world/endings.json; here is only the rule that reads them:
//   - a door is met when every line of `all` holds and (if there is an `any`) one of its lines.  A line is [thread, sign, number], the
//     thread may be a sum ("mercy+home"), or a group { all: [...] } / { any: [...] }; `no_dark`: no dark door of any hero is met;
//   - a door that `shuts` closes every other door of its hero but those it `spares`;
//   - a door named to the player (at the third song) stays open, unless it is a dark one, or a dark one shuts it;
//   - no door open: the one marked `else` is (so there is always an end); the three strongest are offered (`strength`: the mean of these threads).
// EACH DOOR HAS A SWITCH, `on`: while it is false its last mission is not built and the door does not exist for the game: it is not
// offered, it shuts nobody out, its flag `door.<id>` is never set.  With all of them off chapter 18 ends as it always did.
// When a hero's story is over (endings.json `heroes`: after which mission) the doors he is offered get their flag `door.<id>`; the last
// mission waits for it like any other (`availability.requires`).  It ends with the hero's flag (`ending.sainik` ...) = the door's id; then the
// others close.  "Play it also" (page of endings) opens one of them again: openAlso().
// Pure but for the class at the end; the same rule in Python: tests/check_endings.py.
import { HEROES, fameOf } from './threads.js';

const near = 1e-9;
const term = (v, name) => name.split('+').reduce((s, k) => s + (k[0] === '-' ? -(v[k.slice(1)] || 0) : v[k] || 0), 0);
function holds(line, v) {
  if (!Array.isArray(line)) return line.all ? line.all.every((x) => holds(x, v)) : line.any.some((x) => holds(x, v));
  const a = term(v, line[0]), n = line[2];
  return line[1] === '>=' ? a >= n - near : line[1] === '<=' ? a <= n + near : line[1] === '>' ? a > n + near : a < n - near;
}
export const needsMet = (d, v) => (d.all || []).every((x) => holds(x, v)) && (!d.any || !d.any.length || d.any.some((x) => holds(x, v)));
export const strengthOf = (d, v) => d.strength.reduce((s, k) => s + term(v, k), 0) / d.strength.length;

// E: endings.json; values: valuesOf(); named: { hero: [ids] }; on(door): does it exist? -> { hero: { met, open, offered } }, the strongest first
export function openDoors(E, values, named = {}, on = () => true) {
  const dark = E.doors.some((d) => d.dark && needsMet(d, values[d.hero])); const out = {};
  for (const h of HEROES) {
    const mine = E.doors.filter((d) => d.hero === h && on(d)), v = values[h];
    const met = mine.filter((d) => needsMet(d, v) && !(d.no_dark && dark));
    let open = mine.filter((d) => met.includes(d) || (!d.dark && ((named && named[h]) || []).includes(d.id)));
    const shut = met.filter((d) => d.shuts); if (shut.length) open = open.filter((d) => shut.includes(d) || shut.some((s) => (s.spares || []).includes(d.id)));
    if (!open.length) open = mine.filter((d) => d.else);
    open = open.map((d, i) => ({ id: d.id, s: strengthOf(d, v), i })).sort((a, b) => (Math.abs(b.s - a.s) > near ? b.s - a.s : a.i - b.i)).map((x) => x.id);
    out[h] = { met: met.map((d) => d.id), open, offered: open.slice(0, 3) };
  }
  return out;
}

export class Doors {
  // cam: the campaign (its `threads`, its save); found(id): an ending is remembered on this device.  `groups` gives kirti.js's groups:
  // game.js puts it in (kirti.js reads campaign.js itself)
  constructor(cam, data, { found = () => {} } = {}) {
    this.cam = cam; this.E = (data && data.doors) || { doors: [] }; this.groups = () => ({}); this.found = found; this.told = new Set();
    // on, and its mission is really there
    this.on = (d) => d.on === true && !!cam.meta(d.mission);
  }
  get flags() { return this.cam.hub.flags; }
  door(id) { return this.E.doors.find((d) => d.id === id) || null; }
  values() { return this.cam.threads.values(fameOf(this.E.fame, this.groups())); }
  // what stands open now; all: also the doors that are not built yet (the checker, the tests)
  now(all = false) { return openDoors(this.E, this.values(), this.cam.st.threads.named, all ? () => true : this.on); }
  // the third song says which doors stand open: from now on they stay (dark ones do not: there is a way out of them)
  name(hero) { const o = this.now()[hero].offered; const st = this.cam.st.threads; st.named[hero] = [...new Set([...(st.named[hero] || []), ...o.filter((id) => !this.door(id).dark)])]; return o; }
  // twice a second in free play (campaign.tick)
  tick() {
    const live = this.E.doors.filter(this.on); const st = this.cam.st.threads;
    for (const d of this.E.doors) if (!live.includes(d) && this.flags.get('door.' + d.id)) this.flags.set('door.' + d.id, false);          // (switched off again)
    if (!live.length) return;
    for (const h of HEROES) {
      const H = this.E.heroes[h], mine = live.filter((d) => d.hero === h); if (!mine.length) continue;
      const done = this.flags.get(H.flag);
      if (done) {          // his end is played: it is remembered, and the others close (but one asked for again)
        if (!this.told.has(done)) { this.told.add(done); this.found(done); }
        for (const d of mine) this.set(d.id, st.also === d.id && done !== d.id);
        continue;
      }
      if (!this.flags.get(H.after + '.done')) continue;
      // reckoned once at his moment, and again only when a newer app has more doors
      const of = mine.map((d) => d.id).join(); let o = st.offer[h];
      if (!o || o.of !== of) {
        const ids = this.now()[h].offered.slice(); const old = h === 'p_sainik' ? this.flags.get('ending') : null;
        if (old && mine.some((d) => d.id === old) && !ids.includes(old)) ids.push(old);          // the end he had by the old rule stays his
        o = st.offer[h] = { of, ids: [...new Set([...((o && o.ids) || []), ...ids])] };
      }
      for (const d of mine) this.set(d.id, o.ids.includes(d.id));
    }
  }
  set(id, v) { if (!!this.flags.get('door.' + id) !== v) this.flags.set('door.' + id, v); }
  // "Also open to you. Play it now?"
  openAlso(id) { const d = this.door(id), o = d && this.cam.st.threads.offer[d.hero]; if (!d || !this.on(d) || !o || !o.ids.includes(id)) return false; this.cam.st.threads.also = id; this.set(id, true); return true; }
}
