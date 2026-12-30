// "Skip this part" on the card of a failed part (mission.js skip), also after he fell in it: the story goes on as if the part
// were done.  He came out of it dead, among the men who felled him, his food eaten.  systems.js asks for this as the runner says
// MissionSkipped, before the last actions of the part and before the next one; behind a short dark:
//   foes      the men of the part are gone.  One the story still names stays: beaten, when he was to be beaten here; as he was, when
//             he is to be fought in a part still to come; else he has had enough, and stands there (fateOf)
//   hero      full of life and on his feet, on dry open ground; at the end of the part, when that is far off: the next one begins
//             there (its clock, its men), and his horse or car comes with him.  Who goes with him is set beside him as it begins (beside.js)
//   carried   who was to be carried lies where he was to be carried to; whom he was to follow is where that way ends
//   food      what he ate since the checkpoint is in his bag again (not what the mission itself gives and takes); after a Retry too.
//             Only what he ate: what he sold or gave away stays away, and he never has more than he came there with
import { FOOD } from './player/satchel.js';
import { onDry } from './dry_ground.js';
import { goalsOf } from './mission.js';

const P = (o, k) => (o.params ? o.params[k] : undefined), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FAR_M = 25;          // so far outside the ring of the last goal he is taken there

// whom he fights by the goals of a stage
export const against = (st) => (st && st.objectives ? st.objectives : []).flatMap((o) => [o.type === 'defeat' ? [o.target, P(o, 'group')] : null, P(o, 'attackers'), P(o, 'threat')].flat(2)).filter((t) => typeof t === 'string');
// what becomes of somebody (e: his entry in the mission's list) who fought him in the stage: 'gone', 'down', 'stays' or 'calm'.  Pure, for the test
export function fateOf(ctx, st, e) {
  const is = (t) => ctx.matches(t, e.entityId, e.npcId, null), come = ctx.def.stages.filter((s) => s.id !== st.id && !ctx.stagesReached.has(s.id));
  // made anew by a stage to come before anybody asks for him: this one goes
  const anew = (a) => a.do === 'spawn_npc' && (a.id === e.localId);
  const first = come.find((s) => against(s).some(is) || [...(s.on_enter || []), ...(s.on_exit || [])].some((a) => a.id && is(a.id))); if (first && (first.on_enter || []).some(anew)) return 'gone';
  if (come.some((s) => against(s).some(is))) return 'stays';
  const talks = new Set(), names = (o) => { let y = false; JSON.stringify(o, (k, v) => { if (typeof v === 'string') { if (is(v)) y = true; talks.add(v); } return v && v.do === 'despawn' ? undefined : v && v.do === 'spawn_npc' ? { faces: v.faces } : v; }); return y; };
  const rest = [st.on_exit, come.map((s) => [s.on_enter, s.objectives, s.fail, s.on_exit]), ctx.def.outcomes]; let named = names(rest);
  for (const c of ctx.def.dialogue || []) if (!named && talks.has(c.id)) named = c.lines.some((l) => l.speaker === e.npcId || l.speaker === e.localId || names(l.acts || []));
  return !named ? 'gone' : against(st).some(is) ? 'down' : 'calm';
}

// where the stage ends: the place of its last goal that has one, and its ring; or null
export function endOf(st) {
  const o = (st.objectives || []).filter((x) => !x.optional).map((x) => [x.location ?? (/^loc_/.test(x.target || '') ? x.target : null), x.radius_m > 0 ? x.radius_m : 5]).filter(([id]) => id).pop(); return o ? { id: o[0], r: o[1] } : null;
}
// what he gets back: { food id: how many }.  before: his bag then, ate: how many he has eaten since, used: what the mission's file names
export function eaten(before, count, ate, used) { const l = {}; for (const id of Object.keys(FOOD)) { const n = Math.min(ate(id), (before[id] || 0) - count(id)); if (n > 0 && !used.includes(id)) l[id] = n; } return l; }
// ... from what is written down of the checkpoint (F: keepFood); after it he has eaten nothing since then
function foodBack(sys, F) {
  const g = sys.g, c = g.runner.ctx, h = g.c.heroControls; if (!h || !c || !F || F.mission !== c.def.id || F.hero !== g.hub.world.heroId) return; const S = h.satchel;
  for (const [id, n] of Object.entries(eaten(F.items, (id) => S.count(id), (id) => (S.ate.get(id) || 0) - (F.ate.get(id) || 0), c.itemsUsed()))) S.give(id, n);
  S.ate = new Map(F.ate); if (F.water > S.waterUses) S.waterUses = F.water;
}

export function partSkipped(sys, stageId) {
  const g = sys.g, c = g.runner.ctx, h = g.c.heroControls, raw = c && c.def.stages.find((s) => s.id === stageId); if (!raw) return; const st = { ...raw, objectives: goalsOf(c, raw) };
  g.flash(); foesGo(g, c, st);
  // on his feet
  if (h) { if (h.fair) h.fair.clear(); if (h.fell && h.fell.ownK) h.fell.ownK = 1e-6; h.satchel.eating = null; }
  const end = endOf(st), km = end && c.resolveLocation(end.id), to = km && g.kmToF0(km), here = g.heroF0();
  if (to && flat(to, here) > end.r + FAR_M) {
    const car = h && h.mount.chariot, by = car && !h.mount.driving && flat(car.pos, h.state.pos) < 60; sys.startAt(end.id, 0);          // (his car, left where he fell, too; 6.5 m off: his people are within 4)
    if (by) { const s = h.state, p = s.pos.clone(); p.x += Math.cos(s.yaw) * 6.5; p.z -= Math.sin(s.yaw) * 6.5; car.pos.copy(h.freeSpot(p, 8, 1.6)); car.yaw = s.yaw; car.speed = 0; car.state = 'waiting'; }
  }
  else g.placeHero(onDry(g, g.onGround(g.free(here, 4, 0.5))), g.state.yaw);
  // the carried, and whom he followed
  for (const o of st.objectives || []) {
    const at = (o.type === 'follow' || (o.type === 'deliver' && P(o, 'carry'))) && o.location && c.resolveLocation(o.location); if (!at) continue; const p = g.kmToF0(at);
    for (const x of sys.entities(o.target)) if (!x.gone && flat(x.pos, p) > 4) { x.path = null; sys.moveThing(x, g.onGround(g.free(p.clone(), 3, 0.5))); }
  }
  foodBack(sys, sys.foodAt);
}
// what is in his bag as he comes to a checkpoint (sys.foodAt), and as the mission began (sys.foodFirst: Restart).  Retry takes the
// checkpoint anew, with what he has left then: the first time counts
export function keepFood(sys) {
  const g = sys.g, b = g.bus; let again = null;
  b.on('MissionStarted', () => { sys.foodAt = sys.foodFirst = again = null; });
  b.on('MissionRetry', (e) => { again = [sys.foodAt, sys.foodFirst].find((F) => F && F.mission === e.missionId && F.stage === e.stageId) || null; if (again) foodBack(sys, sys.foodAt = again); });
  b.on('StageStarted', (e) => {
    const c = g.runner.ctx, h = g.c.heroControls, back = again && again.stage === e.stageId, first = c && e.stageId === c.def.start_stage; again = null; if (back || !h || !c || !(e.checkpoint || first)) return;
    sys.foodAt = { mission: e.missionId, stage: e.stageId, hero: g.hub.world.heroId, items: Object.fromEntries(Object.keys(FOOD).map((id) => [id, h.satchel.count(id)])), ate: new Map(h.satchel.ate), water: h.satchel.waterUses };
    if (first && !sys.foodFirst) sys.foodFirst = sys.foodAt;
  });
}
function foesGo(g, c, st) {
  const T = g.c.heroControls && g.c.heroControls.tactics, away = (x) => { if (T) T.release(x); g.despawnNpc(x.id); };
  for (const e of [...c.cleanup]) {
    const x = e.kind === 'npc' && !e.past && g.npcs.get(e.entityId); if (!x || x.gone || x.down || x.dead) continue;
    if (x.task !== 'fight_player' && !against(st).some((t) => c.matches(t, e.entityId, e.npcId, null))) continue;
    const f = fateOf(c, st, e); if (f === 'stays') continue;
    if (f === 'gone') { away(x); c.cleanup.splice(c.cleanup.indexOf(e), 1); continue; }
    if (T) T.release(x); if (/^(fight_player|flee)$/.test(x.task || '')) x.task = null; x.path = null; x.speed = 0;
    if (f === 'down') { x.down = true; x.hp = 0; if (x.obj && !x.animal) x.obj.rotation.z = Math.PI / 2; }          // (as a blow lays him down: systems.js damage)
  }
  for (const x of [...g.npcs.values()]) if (x.extraFor && !x.gone) away(x);          // (the men beside a group's body: mission_twists.js)
}
