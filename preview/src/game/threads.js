// The threads of the story (docs/design/28-endings.md part 3): what the player did, said and took in the whole game, kept as answers
// and deeds, and weighed only when somebody asks.  The doors to the endings (doors.js) read nothing else.
//   - each hero has his own: mercy, word, gold, home, banner (and fame, which the three share); the friends (kshema, nila, ashu, three)
//     are shared.  The points of every answer stand in game/world/threads.json, the numbers of the streets in game/world/endings.json;
//   - a thread is a SHARE, not a sum: ten times his points / the most points the choices he met could have given (up, or down), with
//     `floor` as the least number below the line; so it runs from -10 to +10, and a longer story does not tip the balance;
//   - the streets are added after that, each kind with a cap: they colour the story and never drown it;
//   - the save keeps answers and counts, never points: when a point is corrected, an old save follows.
// In the save (campaign.st.threads): { v: 1, a: { mission: { conversation: answer } }, d: { hero: { kill, alms, kind, theft, horse,
// witness, side, atoned } }, named: { hero: [door] }, offer: { hero: { of, ids } }, owe?: true }.
// A save made before this file has none: it is reckoned once, from its flags, its list of choices and the counts of echoes.js.
// Pure but for the class at the end.  The same rule is written in Python in tests/check_endings.py; test_doors.mjs compares them.
export const THREADS = ['mercy', 'word', 'gold', 'home', 'banner'];
export const FRIENDS = ['kshema', 'nila', 'ashu', 'three'];
export const HEROES = ['p_sainik', 'p_bhanu', 'p_vasanti'];
export const ATONEMENT = 'side_act_prayaschitta';
const SMALL = new Set(['wanderer', 'job', 'random_event']);          // the work of small people (feeds Home)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// T: ui_data.json `threads`; answers: { mission: { conversation: answer } } -> per hero { net, up, down } and the friends' plain sums
export function tally(T, answers) {
  const zero = () => Object.fromEntries(THREADS.map((k) => [k, { net: 0, up: 0, down: 0 }]));
  const out = { friends: Object.fromEntries(FRIENDS.map((k) => [k, 0])) }; for (const h of HEROES) out[h] = zero();
  for (const m of Object.keys(answers || {}).sort()) for (const c of Object.keys(answers[m]).sort()) {
    const e = T[m] && T[m][c]; if (!e || !e.a[answers[m][c]]) continue;
    const pts = e.a[answers[m][c]], H = out[e.h] || out.p_sainik;
    for (const k of THREADS) {
      let up = 0, down = 0; for (const a of Object.values(e.a)) { const v = a[k] || 0; if (v > up) up = v; if (-v > down) down = -v; }
      H[k].net += pts[k] || 0; H[k].up += up; H[k].down += down;
    }
    for (const k of FRIENDS) out.friends[k] += pts[k] || 0;
  }
  return out;
}
export const share = (x, floor) => (x.net >= 0 ? (10 * x.net) / Math.max(floor, x.up) : (10 * x.net) / Math.max(floor, x.down));
// what the streets and the side work add to one thread: R = endings.json `streets`, a list of { thread, deeds: { name: each }, cap }
export function streetPart(R, deeds, thread) {
  let v = 0;
  for (const r of R || []) { if (r.thread !== thread) continue; let s = 0; for (const [k, each] of Object.entries(r.deeds)) s += each * ((deeds && deeds[k]) || 0); v += r.cap < 0 ? Math.max(r.cap, s) : Math.min(r.cap, s); }
  return v;
}
// fame, 0 to 10, from the groups of kirti.js (without the story itself): F = endings.json `fame` { groups: { id: weight }, full }
export function fameOf(F, groups) {
  let s = 0; for (const [k, w] of Object.entries((F && F.groups) || {})) { const g = groups && groups[k]; if (g && g.total > 0) s += (w * Math.min(g.done, g.total)) / g.total; }
  return clamp((10 * s) / ((F && F.full) || 1), 0, 10);
}
// everything the doors ask, for each hero: E = endings.json
export function valuesOf(T, E, answers, deeds, fame = 0) {
  const t = tally(T, answers); const out = {};
  for (const h of HEROES) {
    const v = out[h] = { fame }; for (const k of THREADS) v[k] = clamp(share(t[h][k], E.floor || 12) + streetPart(E.streets, deeds && deeds[h], k), -10, 10);
    for (const k of FRIENDS) v[k] = t.friends[k];
  }
  return out;
}
// The deeds that made a thread what it is, the heaviest first (the cards "how it came to this", the page of endings).
// want: [['mercy', 1], ['gold', -1]]: the thread and the way it had to go -> [{ mission, conv, answer, points }]
export function reasonsFor(T, answers, hero, want) {
  const out = [];
  for (const [m, cs] of Object.entries(answers || {})) for (const [c, a] of Object.entries(cs)) {
    const e = T[m] && T[m][c]; if (!e || !e.a[a]) continue; let p = 0;
    for (const [k, way] of want) if (e.h === hero || FRIENDS.includes(k)) p += way * (e.a[a][k] || 0);
    if (p > 0) out.push({ mission: m, conv: c, answer: a, points: p });
  }
  return out.sort((x, y) => y.points - x.points || (x.mission < y.mission ? 1 : x.mission > y.mission ? -1 : 0));
}

// The answers of a save made before the threads were kept.  passed(id), flag(name); list: its `choices` (newest last, at most 120).
// The flags come first: a Retry takes them back, the list keeps what was answered before it.
export function reckon(T, passed, flag, list = []) {
  const said = new Map(); for (const c of list || []) if (c && c.mission && c.conv) said.set(c.mission + '/' + c.conv, c.choice);
  const side = flag('dharma.side'); const out = {};
  const put = (m, c, a) => { (out[m] = out[m] || {})[c] = a; };
  for (const [m, cs] of Object.entries(T)) {
    if (!passed(m)) continue; const used = new Set();
    const convs = Object.keys(cs).filter((c) => !(side === 'pandava' && /^c_k_/.test(c)) && !(side === 'kaurava' && /^c_p_/.test(c)));
    convs.sort((a, b) => said.has(m + '/' + b) - said.has(m + '/' + a));          // (two questions with one flag, only one of them asked: the one the list names)
    for (const c of convs) {
      const e = cs[c]; const old = said.get(m + '/' + c); let best = null, n = 0, tie = [];
      for (const [a, f] of Object.entries(e.f || {})) {
        const ks = Object.keys(f); if (!ks.every((k) => flag(k) === f[k]) || ks.every((k) => used.has(k))) continue;
        if (ks.length > n) { best = a; n = ks.length; tie = [a]; } else if (ks.length === n) tie.push(a);
      }
      if (tie.length > 1 && tie.includes(old)) best = old;
      if (best) { for (const k of Object.keys(e.f[best])) used.add(k); put(m, c, best); } else if (old && e.a[old]) put(m, c, old); else if (e.z) put(m, c, e.z);
    }
  }
  return out;
}

const fresh = () => ({ v: 1, a: {}, d: {}, named: {}, offer: {} });
const WHY = { alms: 'alms', 'offered help': 'kind', 'prayed at a shrine': 'kind', 'paid a witness': 'witness', 'scared a witness': 'witness' };
const CRIMES = { kill_person: 'kill', kill_guard: 'kill', theft: 'theft', horse_theft: 'horse' };

export class Threads {
  // cam: the campaign; it keeps `st.threads` in its save.  data: ui_data.json
  constructor(cam, data) {
    this.cam = cam; this.T = (data && data.threads) || {}; this.E = (data && data.doors) || { doors: [] };
    const b = cam.g.bus; if (b) { b.on('Crime', (e) => { const k = CRIMES[e && e.kind]; if (k) this.deed(k); }); b.on('DharmaChanged', (e) => { const k = WHY[e && e.reason]; if (k) this.deed(k); }); }
  }
  get st() { return this.cam.st.threads; }
  hero() { const H = this.cam.g.heroes; return H && HEROES.includes(H.active) ? H.active : 'p_sainik'; }
  reset() { this.cam.st.threads = fresh(); }
  // j: the campaign part of a save.  The rest of the save (flags, mission log) is in the game already (session.js restore)
  fromJson(j) {
    const t = j && j.threads;
    if (t && t.v === 1) { this.cam.st.threads = { ...fresh(), ...JSON.parse(JSON.stringify(t)) }; return; }
    this.reset(); const log = this.cam.runner.log, flags = this.cam.hub.flags;
    this.st.a = reckon(this.T, (id) => log.isPassed(id), (k) => flags.get(k), (j && j.choices) || []);
    this.st.owe = true;          // the counts of the streets are read a moment later: echoes.js is filled after the campaign
  }
  payOwed() {
    if (!this.st.owe) return; delete this.st.owe;
    const n = (this.cam.g.echoes && this.cam.g.echoes.st.n) || {}, log = this.cam.runner.log; const c = (k) => Number(n[k]) || 0;
    // the old counts were one for all three heroes: they are the Sainik's
    const d = this.of('p_sainik'); const add = (k, v) => { if (v > 0) d[k] = (d[k] || 0) + v; };
    add('kill', c('kill_person') + c('kill_guard')); add('theft', c('theft')); add('horse', c('horse_theft')); add('alms', c('alms')); add('kind', c('offered'));
    add('side', this.cam.order.filter((m) => SMALL.has(m.kind) && log.isPassed(m.id)).length);
    if (d.kill && log.isPassed(ATONEMENT)) d.kill /= 2;
  }
  of(hero) { const d = this.st.d; return d[hero] || (d[hero] = {}); }
  deed(k, n = 1) { this.payOwed(); const d = this.of(this.hero()); d[k] = (d[k] || 0) + n; }
  // a mission ended (campaign.onEnded): the answers as they stand after every Retry
  ended(e, meta) {
    if (!e.passed) return; const x = this.cam.runner.lastCtx;
    if (x && x.def.id === e.missionId && x.choices && x.choices.size) this.st.a[e.missionId] = { ...(this.st.a[e.missionId] || {}), ...Object.fromEntries(x.choices) };
    if (meta && SMALL.has(meta.kind)) this.deed('side');
    if (e.missionId === ATONEMENT) { const d = this.of(this.hero()), ch = this.cam.chapterNow(); if (d.atoned !== ch) { d.atoned = ch; if (d.kill) d.kill /= 2; } }
  }
  values(fame) { this.payOwed(); return valuesOf(this.T, this.E, this.st.a, this.st.d, fame); }
}
