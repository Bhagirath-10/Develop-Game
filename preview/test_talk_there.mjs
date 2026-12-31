// Who speaks is there.  For every talk of every stage of every mission, when it begins: (a) is each of its speakers in the world at
// all, and (b) is he near the player, does he walk along or come, or does the goal that is open send the player to him?  If not, the
// line waits ("he is too far away to speak") and the player has to guess that he must walk back: the owner of the runaway bull thanked
// him in the yard, and the child who speaks next stood 150 m off in the market.  With the real runner and the real places (stage_walk.mjs).
// A scene (kind "cutscene") fetches whoever is elsewhere (scene_cast.js), so there only (a) is asked.
//      node preview/test_talk_there.mjs            LIST=1: everything it finds, the named exceptions too; LIST=2: every speaker with the reason why he is heard
import { place, metres, walk, WALK } from './stage_walk.mjs'; import { comesIn } from './src/game/race_lane.js';
// who tells what happens elsewhere, heard and not seen
const TELLER = new Set(['npc_sanjaya', 'npc_o_w_singing_suta']);
const REACH = 25, MOST = 6, all_ = [], slow = new Map(), P = (o, k) => (o.params || {})[k], nobody = (sp) => !sp || sp === 'hero' || sp === 'narrator' || /^p_/.test(sp) || TELLER.has(sp);
// a person who is spoken for but stands nowhere is heard as a voice (nobody has to walk to him): counted, and shown with LIST=1.
// One who IS there and stands more than 60 m off, not at the goal, is a voice too (mission.js asVoice), without a mark; nearer, he waits.
// But a question is the goal: with nobody near who asks it, the player looks for him.  These are right:
const FINE = {
  'ch02_karnas_challenge/answer/c_answer/npc_a_townsman': 'a voice out of the crowd in the stands',
  'side_w_horse_trader/the_brand/c_owner/npc_x_panchala_charioteer': 'the wolves come on the way to the station, where he stands: only this walk through the stages takes them in another order',
  'side_re_flood_at_the_ferry/landing/c_landing/npc_a_farmer': 'he came over in the boat with him',
};
// he is on his way when his turn comes, and the player waits for him: more than MOST seconds is too long.  In the page these are there at
// once, set down out of sight (ways.js rejoin); looked at in a played run (seconds of the stage in the log)
const THERE = {
  'ch16_shalya_takes_the_reins/harness/c_shalya/npc_shalya': '35 s of way for 40 s of yoking and of words with Karna',
  'side_re_funeral_wood/woodseller/c_seller/npc_x_woodseller': '5 s for 5 s of words', 'ch17_the_owl_and_the_crows/the_runner/c_runner/npc_kritavarma': '17 s for 13 s of words',
  'side_re_runaway_bull/lead_home/c_owner/npc_a_milk_seller': 'made anew on fix/stage-directions', 'side_re_runaway_bull/lead_home/c_owner/npc_a_child': 'made anew on fix/stage-directions',
};

const found = new Map(); let talks = 0, lines = 0; const seen = new Set();
const convOf = (W, id) => (W.def.dialogue || []).find((c) => c.id === id);
// where his line is heard from: metres, or null when he is nowhere
function look(W, m, stage, conv, goal, when) {
  const key = `${m.id}/${stage}/${conv.id}`; if (seen.has(key)) return; seen.add(key); talks++; const c = W.runner.ctx; if (!c) return;
  for (const sp of new Set(conv.lines.map((l) => l.speaker))) {
    if (nobody(sp) || sp === c.heroId) continue; lines++; const n = c.nearest(sp), at = `${key}/${sp}`;
    if (!n) { found.set(at, { what: 'nowhere', kind: conv.kind, when }); continue; }
    const note = (w) => { all_.push(`${at} | ${conv.kind} | ${Math.round(n.d)} m | ${w}`); };
    if (conv.kind === 'cutscene') { note('a scene fetches him'); continue; } const max = Math.max(REACH, conv.max_distance_m || 0), mine = [...W.things.values()].filter((t) => t.npcId === sp || t.localId === sp);
    // he was sent here with walk_to: is he here already, or does everybody look at an empty place until he comes?
    const late = mine.map((t) => { const p = W.onTheWay(t), end = p && metres(t.way.to, W.hero), d = p && metres(p, W.hero); return !p ? (W.runsHere(t, max) ?? (metres(t.pos, W.hero) <= max ? 0 : 1e9)) : d <= max ? 0 : end <= max ? (metres(p, t.way.to) - Math.max(0, max - end)) / WALK : 1e9; }), least = Math.min(1e9, ...late);
    const comes = least > 0 && least < 1e9; if (!comes && n.d <= max) { note('near'); continue; }
    const all = mine; if (!comes && all.some((t) => t.task === 'follow_player' || t.task === 'fight_player')) { note('comes along'); continue; }
    // (he is set down away from them, or has to come unseen: a talk begun now stands still, "Too far. Go closer.", and sends him on past the eyes)
    const away = goal && (P(goal, 'start_at') || goal.type === 'reach_unseen') && conv.kind === 'scripted';
    if (goal && !away && ([goal.target, P(goal, 'chase'), P(goal, 'passenger'), P(goal, 'deliver_to')].flat().some((x) => x && all.some((t) => x === t.npcId || x === t.localId)) || (goal.location && place(goal.location) && metres(place(goal.location), n.pos) <= max + (goal.radius_m || 8)))) { note(`the goal ${goal.id} leads to him`); continue; }      // (the mark leads to him)
    const voice = (d) => conv.kind === 'scripted' && !!W.runner.dialogue.asVoice({ conv, ctx: c }, sp, d);
    if (comes && !voice(least * WALK + max)) { note(`waits ${Math.round(least)} s: he is still on his way here`); slow.set(at, { s: least, kind: conv.kind, when }); continue; }
    const heard = voice(comes ? least * WALK + max : n.d);          // (a remark from afar: no mark, nobody waits)
    note(heard ? 'a voice from afar' : 'WAITS for the player'); found.set(at, { heard, d: n.d, what: `${Math.round(n.d)} m off`, kind: conv.kind, when, goal: goal && goal.id, away });
  }
}
const TALK = new Set(['choose', 'watch_cutscene']); let now = null; const wait = [];
const flush = (goal) => { for (const x of wait.splice(0)) look(x.W, x.m, x.id, x.conv, goal, x.when); };
const next = (s, ctx, from) => (s.objectives || []).slice(from).find((o) => !o.optional && !ctx.doneObjectives.has(o.id));
const { missions, stages, broken } = walk({
  onTalk: (W, conv, ctx) => { if (!ctx || !ctx.stage) return; const m = W.def, id = ctx.stageId;
    if ((ctx.stage.objectives || []).some((o) => TALK.has(o.type) && (P(o, 'conversation') ?? o.target) === conv.id)) return;          // (a goal of its own: asked at its turn)
    wait.push({ W, m, id, conv, when: W.runner.phase }); if (W.runner.phase !== 'entering') flush(next(ctx.stage, ctx, 0)); },
  onStage: ({ s, ctx }) => flush(next(s, ctx, 0)),
  onGoal: ({ m, s, W, o, ctx, before }) => {
    // whom he fought or caught is where he is now
    if (!before && /^(defeat|follow|talk_to|escort)$/.test(o.type) && o.target) for (const e of ctx.entitiesFor(o.target)) { const t = W.things.get(e.entityId); if (t) t.pos = { ...W.hero }; }
    if (!before) for (const t of W.things.values()) if (t.task === 'fight_player') t.pos = { ...W.hero };
    const id = P(o, 'conversation') ?? o.target, conv = (TALK.has(o.type) || P(o, 'conversation')) && convOf(W, id); if (!conv) return;
    // a question asked by a person: the mark is at him, the talk begins beside him
    const toHim = o.type === 'talk_to' || (TALK.has(o.type) && o.target && o.target !== id && /^npc_/.test(o.target)) || P(o, 'at') != null;
    if (before === !toHim) look(W, m, s.id, conv, toHim ? null : P(o, 'during') ? next(s, ctx, 0) : null, 'goal ' + o.id);
  },
});
const COME = (() => { const l = comesIn([{ id: 'a', time: 40 }, { id: 'b', time: 60 }, { id: 'c', time: 61 }, { id: 'd', time: 62 }], 50, { x: 10, z: 20 }, Math.PI / 2, false); return l.length === 3 && l.every(([, x, z]) => x < 10 - 6 && x > 10 - 12 && Math.abs(z - 20) < 3) && l[0][2] !== l[1][2]; })();          // (he looks to +x)
if (process.env.LIST === '2') console.log(all_.join('\n'));
let bad = 0; const fail = (t) => { bad++; console.log('FAIL ' + t); };
for (const [at, f] of found) { if (process.env.LIST) console.log([f.what, f.kind, at, f.when, f.goal || '', f.heard ? 'a voice' : f.d > 60 ? 'WAITS' : ''].join(' | ')); else if (!FINE[at] && (f.kind === 'choice' || (!f.heard && (f.away || (f.d > 60 && /^goal /.test(f.when)))))) fail(`${at}: he speaks and is ${f.what} (${f.when})`); }
if (!COME) fail('after a race the rivals still on the road do not come in behind the player');
for (const [at, f] of slow) if (f.s > MOST && /^goal /.test(f.when) && !THERE[at]) fail(`${at}: he comes ${Math.round(f.s)} s after his turn to speak (${f.when}, ${f.kind})`);
for (const k of Object.keys(FINE)) if (!found.has(k)) fail(`${k} is right now: take it off the list`);
if (broken.length || talks < 1000) fail(`only ${talks} talks looked at, ${broken.length} missions not played through`);
const far = [...found.values()].filter((f) => f.kind !== 'cutscene' && f.kind !== 'choice'); console.log(`talks beside a goal: ${far.filter((f) => f.what !== 'nowhere').length} speakers farther off: ${far.filter((f) => f.heard).length} of them over 60 m, a voice without a mark, ${far.filter((f) => f.d > 60 && !f.heard).length} at the goal he goes to; ${far.filter((f) => f.what === 'nowhere').length} heard as a voice only`);
console.log(`${missions} missions, ${stages} stages, ${talks} talks, ${lines} speakers`); console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
