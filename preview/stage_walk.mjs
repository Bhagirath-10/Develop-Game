// Every stage of every mission without a browser, with the real runner (src/game/mission.js), the real places and the people and
// things the mission itself has put out so far.  He comes to a stage from the place where the stage before it ended, and stands
// then where each goal is done.  Map only: walls, crowds and what systems.js moves are not here.  For test_at_once and test_talk_there:
//   onStage   a stage has begun, half a second ago          onGoal   before he goes to a goal, and there (before: true / false)
//   onTurn    half a second after a goal: what was done by itself in it
//   onTalk    a talk begins                                 onEnd    the stage is over
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
export const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '..', 'game'), J = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'once_')), out = path.join(dir, 'o.mjs'); await build({ entryPoints: [path.join(HERE, 'src/game/mission.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' });
export const { Bus, MissionRunner, OBJECTIVES } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });

// ---- the places (km), as the page finds them: a settlement or a point of interest and so many metres from it
const at = {}; (function find(x) { if (x && typeof x === 'object') { if (!Array.isArray(x) && x.id && x.pos_km) at[x.id] = x.pos_km; for (const v of Object.values(x)) find(v); } })(J('world/regions.json'));
const L = new Map(J('world/locations.json').locations.map((l) => [l.id, l])), noPlace = new Set();
export const place = (id) => { const l = L.get(id), b = l && at[l.at.settlement || l.at.poi]; if (!b) { if (id) noPlace.add(id); return null; } const o = Array.isArray(l.offset_m) ? l.offset_m : [0, 0]; return { x: b[0] + o[0] / 1000, y: b[1] + o[1] / 1000 }; };
export const metres = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000, P = (o, k) => (o.params || {})[k];

// somebody with a name is there once: made anew elsewhere, his first self goes (comings.js)
const BEAST = /^npc_(horse|cow|bull|ox|pony|donkey|elephant|dog|chital|cobra|crow|jackal|vulture|wolf|wild_boar|gharial|mugger|sloth_bear)(_|$)/, oneMan = (id) => !!id && !BEAST.test(id) && (/^npc_[op]_/.test(id) || /^npc_[a-z]{2}/.test(id));
function world(def) {
  const W = { bus: new Bus(), toFetch: new Set(), hero: null, things: new Map(), n: 0, clock: 0 }, none = () => {}, hud = new Proxy({}, { get: () => none });
  const posOf = (id) => { const t = W.things.get(id); return t ? (t.task === 'follow_player' || (W.car && t.localId === W.car) ? W.hero : t.pos) : null; }, flags = new Map(), put = (kind) => (pos, x) => { const id = 'e' + ++W.n; W.things.set(id, { kind, pos: { ...pos }, ...x }); return id; }, npc = put('npc'), prop = put('prop');
  const hub = { bus: W.bus, flags, hud, log: none, lookup: () => null, progress: { chapter: def.chapter || 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 },
    clock: { hour: 9, day: 1, setHour(h) { this.hour = h; } }, inventory: { count: (id) => (W.toFetch.has(id) ? 0 : 99), give: none, take: none, nishka: () => 0, addNishka: none },
    world: { heroId: 'p_sainik', playerPosition: () => W.hero, resolveLocation: place, position: posOf, spawnProp: (m, pos, o) => prop(pos, o), despawn: (id) => W.things.delete(id) },
    npcs: { spawn: (o) => { if (oneMan(o.npcId)) for (const [id, t] of [...W.things]) if (t.npcId === o.npcId) { W.things.delete(id); const c = W.runner.ctx, k = c ? c.cleanup.findIndex((e) => e.entityId === id) : -1; if (k >= 0) c.cleanup.splice(k, 1); } return npc(o.position, o); }, setTask: (id, task, a) => { const t = W.things.get(id); if (!t) return; if (t.task === 'follow_player' && task !== 'follow_player') t.pos = { ...W.hero }; t.task = task; t.to = a && (a.target || a.location); t.way = task === 'walk_to' && t.to && place(t.to) ? { from: { ...t.pos }, to: place(t.to), since: W.clock, stage: W.runner.ctx && W.runner.ctx.stageId, name: t.to } : null; }, perform: none, position: posOf, isDead: () => false, wasHurtByPlayer: () => false, exists: (id) => W.things.has(id), despawn: (id) => W.things.delete(id) } };
  W.runner = new MissionRunner(hub, { [def.id]: def }); W.quiet = () => { try { W.runner.dialogue.stopAll(); } catch { /* */ } }; W.tick = (s) => { for (let t = 0; t < s - 1e-9; t += 0.1) W.runner.tick(0.1); };
  // who walks somewhere (task walk_to) stands there after the goal in this walk; where he really is at that time, by W.clock (the seconds
  // the goals took, guessed low): null when he is there.  One who comes along to the goal sets out and arrives with the hero (aboard.js notYet)
  W.onTheWay = (t) => { const w = t.way; if (!w || t.task !== 'walk_to') return null; const c = W.runner.ctx, s = c && c.stage; if (s && s.id === w.stage && (s.objectives || []).some((o) => o.location === w.name && LEGS.has(o.type))) return null;
    const all = metres(w.from, w.to), gone = Math.min(all, WALK * (W.clock - w.since)); if (all - gone < 1) return null; const k = gone / all; return { x: w.from.x + (w.to.x - w.from.x) * k, y: w.from.y + (w.to.y - w.from.y) * k }; };
  return W;
}
export const WALK = 1.5; const LEGS = new Set(['go_to', 'escort', 'follow', 'drive_chariot', 'reach_unseen', 'race', 'deliver']), ON_FOOT = 4, RIDING = 9;
// the seconds a goal takes, guessed low: the way (what is left of a cut road), the time it names, the words of its talk
const secondsOf = (m, o, from, to, rides) => { const way = to ? Math.min(metres(from, to), Number(P(o, 'cut_to_m')) || 1e9) : 0, c = (m.dialogue || []).find((x) => x.id === (P(o, 'conversation') ?? o.target)); return way / (rides ? RIDING : ON_FOOT) + (/^(wait|defend|survive)$/.test(o.type) ? Number(P(o, 'seconds') || o.time_limit_s || 0) : 2) + (c ? 3 * c.lines.length : 0); };
export const nexts = (s) => (typeof s.next === 'string' ? [s.next] : [...(Array.isArray(s.next) ? s.next : []), ...(s.branches || [])].map((b) => b.goto)).filter((x) => x && x !== 'pass' && x !== 'fail');
// the shortest way through the stages to each of them
function waysTo(def) { const by = new Map(def.stages.map((s) => [s.id, s])), way = new Map([[def.start_stage, [def.start_stage]]]), q = [def.start_stage]; while (q.length) { const id = q.shift(), s = by.get(id); if (!s) continue; for (const n of nexts(s)) if (by.has(n) && !way.has(n)) { way.set(n, [...way.get(id), n]); q.push(n); } } return way; }
const SOURCE = ['pick_up_at', 'pickup_at', 'fill_at', 'collect_from', 'reload_at'], RIDES = new Set(['drive_chariot', 'race']);

export function walk({ onStage = () => {}, onTalk = null, onGoal = () => {}, onTurn = () => {}, onEnd = () => {} } = {}) {
let missions = 0, stages = 0, goals = 0; const unseen = [], broken = [];
for (const f of fs.readdirSync(path.join(GAME, 'missions')).sort()) {
  if (!f.endsWith('.json')) continue; const m = J('missions/' + f); missions++; const ways = waysTo(m), done = new Set();
  for (const s of m.stages) if (!ways.has(s.id)) unseen.push(`${m.id}/${s.id}`);
  for (const way of [...ways.values()].sort((a, b) => b.length - a.length)) {
    if (way.every((id) => done.has(id))) continue; let W;
    try {
      const def = { ...m, global_fail: [], stages: m.stages.map((s) => ({ ...s, fail: [] })) }; W = world(def); W.hero = place((m.trigger || {}).location) || place((m.giver || {}).location) || { x: 0, y: 0 };
      let k = 0; const R = W.runner; R.exitTo = () => (k + 1 < way.length ? way[k + 1] : 'pass'); R.lastScene = () => false; W.def = m; if (onTalk) R.dialogue.play = (conv, ctx) => { onTalk(W, conv, ctx); return { done: true, blocking: false }; }; const enter = R.enterStage.bind(R);
      R.enterStage = (id) => { k = way.indexOf(id); const s = def.stages.find((x) => x.id === id), first = (s.objectives || []).map((o) => P(o, 'start_at')).find(Boolean); if (first && place(first)) W.hero = { ...place(first) };
        if ((s.objectives || []).some((o) => RIDES.has(o.type) || P(o, 'by_chariot') || P(o, 'vehicle'))) R.vehicle = 'chariot'; W.car = (s.objectives || []).filter((o) => o.type === 'drive_chariot' && !P(o, 'chase')).map((o) => o.target).find((t) => t && /^obj_/.test(t)) || W.car;
        // what he has to fetch first he does not have yet; everything else he may carry
        W.toFetch = new Set((s.objectives || []).filter((o) => SOURCE.some((k) => typeof P(o, k) === 'string') || o.type === 'collect').map((o) => (/^item_/.test(o.target || '') ? o.target : P(o, 'item'))).filter(Boolean)); enter(id); };
      R.start(m.id);
      for (let guard = 0; R.state === 'stage' && guard < 60; guard++) {
        const id = R.ctx.stageId, s = def.stages.find((x) => x.id === id), hero = { ...W.hero }; W.quiet(); for (let i = 0; i < 20 && R.phase === 'entering' && R.ctx.stageId === id; i++) { W.tick(0.1); W.quiet(); } const T = [...R.tracker.active]; if (R.ctx.playerVehicle == null && R.vehicle) R.ctx.playerVehicle = R.vehicle;
        const ctx = R.ctx, isDone = (o) => o.state === 'done' || ctx.doneObjectives.has(o.def.id); for (let i = 0; i < 5; i++) { W.tick(0.1); W.quiet(); if (R.ctx !== ctx || ctx.stageId !== id) break; }
        const fresh = !done.has(id); if (fresh) { done.add(id); stages++; goals += T.length; onStage({ m, s, id, W, T, hero, isDone, ctx }); }
        // the rest of the stage as if he had done it: he stands where it was done
        for (const o of T) { if (R.state !== 'stage' || R.ctx.stageId !== id || R.phase !== 'running') break; const goal = o.def.location && place(o.def.location), who = o.def.target && R.ctx.positionOf(o.def.target), chase = o.def.type === 'follow' && (P(o.def, 'catch') || P(o.def, 'chase')) || (o.def.type === 'defeat' && P(o.def, 'chase'));
          let p = goal || (who && !(o.def.type === 'defeat' && metres(who, W.hero) > 150) ? who : null);
          // whom he runs after he catches on the way, not at the place the man wants to reach (reached, he is lost): half way there, or at the first turn of his road
          if (chase) { const run = (Array.isArray(P(o.def, 'route')) && place(P(o.def, 'route')[0])) || (goal && who && { x: (who.x + goal.x) / 2, y: (who.y + goal.y) / 2 }); if (run) p = run; }
          // (no place named: behind him, where he has gone)
          else if (o.def.type === 'follow' && !goal && who && P(o.def, 'min_m')) { const l = metres(who, W.hero), k = Math.min(1, P(o.def, 'min_m') / (l || 1)); p = { x: who.x + (W.hero.x - who.x) * k, y: who.y + (W.hero.y - who.y) * k }; }
          // whom he follows unseen is near the end of his way and the goal is done: he himself is still behind him, by the gap he had to keep
          else if (o.def.type === 'follow' && goal) { const gap = P(o.def, 'min_gap_m') || (P(o.def, 'keep_distance_m') || [])[0] || 0, back = (o.def.radius_m || 8) + gap, w = who && metres(who, goal) > 1 ? who : W.hero, l = metres(w, goal); if (gap && l > 1) p = { x: goal.x + (w.x - goal.x) * Math.min(1, back / l), y: goal.y + (w.y - goal.y) * Math.min(1, back / l) }; }
          if (fresh) onGoal({ m, s, id, W, o: o.def, ctx, before: true, chase }); W.clock += secondsOf(m, o.def, W.hero, p, R.vehicle === 'chariot'); if (p) W.hero = { ...p };          // (foes far away are brought to him: systems.js)
          if (goal && /^(escort|follow|deliver|drive_chariot)$/.test(o.def.type) && o.def.target && !o.def.target.startsWith('loc_')) for (const e of R.ctx.entitiesFor(o.def.target)) { const t = W.things.get(e.entityId); if (t) t.pos = { ...(chase && p ? p : goal) }; }          // (whom he brought there is there: the envoy's chariot stood at the gate, 1.4 km from the thief)
          for (const t of W.things.values()) if (t.task === 'walk_to' && t.to && place(t.to)) t.pos = { ...place(t.to) }; // who rides with him or is brought along (params.passenger, escorting) is where he is
          for (const x of [P(o.def, 'passenger'), P(o.def, 'escorting'), P(o.def, 'vehicle')].flat()) if (typeof x === 'string') for (const e of R.ctx.entitiesFor(x)) { const t = W.things.get(e.entityId); if (t && t.pos && p) t.pos = { ...p }; }
          if (fresh) onGoal({ m, s, id, W, o: o.def, ctx, before: false, chase }); if (o.state !== 'done') { try { o.met(); } catch { /* */ } o.state = 'done'; } W.quiet();
          // (half a second between two goals: what is done in it, nobody had to do)
          if (o !== T.at(-1)) { const open = T.filter((x) => x.state !== 'done'); for (let i = 0; i < 5 && R.state === 'stage' && R.ctx === ctx && ctx.stageId === id; i++) { W.tick(0.1); W.quiet(); } if (fresh) onTurn({ m, s, id, W, ctx, after: o.def, done: open.filter((x) => x.state === 'done').map((x) => x.def) }); } }
        for (let i = 0; i < 200 && R.state === 'stage' && R.ctx.stageId === id; i++) { W.tick(0.1); W.quiet(); }
        if (fresh) onEnd({ m, s, id, W, ctx });
        if (R.state === 'stage' && R.ctx.stageId === id) { broken.push(`${m.id}/${id}: ${R.phase} ${R.tracker.active.map((o) => o.def.id + ' ' + o.state)}`); break; }
      }
    } catch (e) { broken.push(`${m.id} ${way.at(-1)}: ${String(e.stack || e).split('\n').slice(0, 2).join(' ')}`); }
  }
}
return { missions, stages, goals, unseen, broken, noPlace }; }
