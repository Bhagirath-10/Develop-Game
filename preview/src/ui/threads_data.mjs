// The threads and the doors as the game reads them (docs/design/28-endings.md, parts 3 and 8), made at build time and
// put into ui_data.json by make_data.mjs:
//   threads: { mission: { conversation: { h, a, f?, z? } } }
//       h  whose choice it is ('p_sainik' | 'p_bhanu' | 'p_vasanti'): the hero played in the stage that asks
//       a  the points of each answer (game/world/threads.json)
//       f  the flags by which an old save tells which answer was given (only flags no other mission sets)
//       z  the one answer that leaves no such flag, when the choice always comes up in its mission
//   doors: game/world/endings.json
// Pure but for readAll(): the node tests and tests/check_endings.py use the same rules.
import fs from 'node:fs';
import path from 'node:path';

export function readAll(repo) {
  const read = (p) => JSON.parse(fs.readFileSync(path.join(repo, p), 'utf8')); const missions = {};
  for (const f of fs.readdirSync(path.join(repo, 'game/missions')).sort()) if (f.endsWith('.json')) { const m = read(`game/missions/${f}`); missions[m.id] = m; }
  return { missions, points: read('game/world/threads.json'), doors: read('game/world/endings.json') };
}

const nexts = (s) => (Array.isArray(s.next) ? s.next.map((n) => n.goto) : [s.next]).filter(Boolean);
const asks = (s) => (s.objectives || []).filter((o) => o.type === 'choose').map((o) => (o.params && o.params.conversation) || o.conversation);

// whose choice each conversation of a mission is
export function heroesOf(m) {
  const start = m.player && /^p_/.test(m.player.start_as || '') ? m.player.start_as : 'p_sainik'; const out = {}; const by = new Map(m.stages.map((s) => [s.id, s]));
  const seen = new Map(); const go = [[m.start_stage || m.stages[0].id, start]];
  while (go.length) {
    const [id, h0] = go.pop(); const s = by.get(id); if (!s || seen.has(id)) continue; seen.set(id, h0);
    let h = h0; for (const o of s.objectives || []) { if (o.params && o.params.switch_to) h = o.params.switch_to; }
    for (const c of asks(s)) out[c] = h;
    for (const n of nexts(s)) go.push([n, h]);
  }
  return { start, of: out };
}
// does every way through the mission pass a stage that asks this conversation?
export function always(m, conv) {
  const by = new Map(m.stages.map((s) => [s.id, s])); const seen = new Set(); const go = [m.start_stage || m.stages[0].id];
  if (!m.stages.some((s) => asks(s).includes(conv))) return false;
  while (go.length) { const id = go.pop(); if (seen.has(id)) continue; seen.add(id); const s = by.get(id); if (!s) return false;          // ('pass': a way round it)
    if (asks(s).includes(conv)) continue; go.push(...nexts(s)); }
  return true;
}

export function buildThreads({ missions, points }) {
  // which missions set which flag (the _p and _k forms of a mission are one: only one of them is ever played)
  const who = new Map(); const twin = (id) => id.replace(/_[pk]$/, '');
  const note = (flag, w) => { if (!who.has(flag)) who.set(flag, new Set()); who.get(flag).add(w); };
  const walk = (o, w) => { if (Array.isArray(o)) o.forEach((x) => walk(x, w)); else if (o && typeof o === 'object') { if (o.do === 'set_flag' && o.flag) note(o.flag, w); Object.values(o).forEach((x) => walk(x, w)); } };
  for (const m of Object.values(missions)) {
    const t = twin(m.id); for (const k of Object.keys((m.rewards && m.rewards.flags) || {})) note(k, t);
    walk(m.stages, t); walk(m.outcomes, t);
    for (const d of m.dialogue || []) for (const c of d.choices || []) walk(c, t);
  }
  const out = {};
  for (const [id, convs] of Object.entries(points)) {
    const m = missions[id]; if (!m) throw new Error(`threads.json: no mission ${id}`); const H = heroesOf(m); const me = {};
    for (const [conv, answers] of Object.entries(convs)) {
      const d = (m.dialogue || []).find((x) => x.id === conv); if (!d || !d.choices) throw new Error(`threads.json: no choice ${id} ${conv}`);
      const e = { h: H.of[conv] || H.start, a: answers }; const f = {}; const bare = [];
      for (const c of d.choices) {
        const own = {}; for (const x of c.effects || []) if (x.do === 'set_flag' && x.flag !== 'dharma.side' && who.get(x.flag).size === 1) own[x.flag] = x.value ?? true;
        if (Object.keys(own).length) f[c.id] = own; else bare.push(c.id);
      }
      if (Object.keys(f).length) e.f = f;
      if (bare.length === 1 && always(m, conv)) e.z = bare[0];
      me[conv] = e;
    }
    out[id] = me;
  }
  return out;
}
export function threadsData(repo) { const all = readAll(repo); return { threads: buildThreads(all), doors: all.doors }; }
