// The small games of a stage come when it is their turn (src/game/mission.js myTurn), for EVERY stage of every mission that
// has one, without a browser: a small game is not asked for while a needed objective written before it is open, and a talk
// written after it waits for it, as it waits for the way, the work and the time before it (go_to, drive, talk to, defend ...: the
// elders quarrelled while he was half a kilometre off), also where the stage's on_enter names the talk; a talk on the way
// (params.during, params.at) begins some way into it, not in its first second; nothing waits for ever, and a count-down stands
// still while he listens to what he came for.   node preview/test_order.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'order_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs');
fs.writeFileSync(entry, `export * from ${JSON.stringify(path.join(HERE, 'src/game/mission.js'))}; export * from ${JSON.stringify(path.join(HERE, 'src/game/tallies.js'))}; export * from ${JSON.stringify(path.join(HERE, 'src/game/dark.js'))};`);
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' });
const { Bus, MissionRunner, BEFORE_TALK, Tallies, TALLIES, tallyWord, StageFade, darken, isDark, DARK_MOST_S } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });

const DT = 0.1;
// a world of points: places and people by name (km), the hero's body as the page would report it
function world(def, before) {
  const W = { bus: new Bus(), places: { loc_a: { x: 0, y: 0 }, loc_b: { x: 0.2, y: 0 }, loc_post: { x: 0.1, y: 0 } }, hero: { x: 0, y: 0 }, npcs: {}, flags: new Map(), words: [] };
  W.body = { riding: false, driving: false, gait: 0, speed: 0, mode: 'stand', stamina: 100, noise: 0, hp: 100, person: null, talking: false, blade: false, bow: false, shots: 0, draw: 0, npc: (id) => W.npcs[id.replace(/^mission:/, '')] || null };
  const none = () => {};
  const hud = new Proxy({}, { get: () => none });
  const hub = {
    bus: W.bus, flags: W.flags, hud, log: none, lookup: () => null, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 },
    clock: { hour: 9, day: 1, setHour: none }, inventory: { count: () => 0, give: none, take: none, nishka: () => 0, addNishka: none },
    world: { heroId: 'p_sainik', playerPosition: () => W.hero, resolveLocation: (id) => W.places[id] || null, position: (id) => W.places[id] || null, spawnProp: none, despawn: none },
    npcs: { spawn: none, setTask: none, position: (id) => (W.npcs[id] && W.npcs[id].pos) || null, isDead: () => false, wasHurtByPlayer: () => false, exists: (id) => !!W.npcs[id], despawn: none },
  };
  W.hub = hub; W.runner = new MissionRunner(hub, { [def.id]: def });
  if (before) before(W);
  W.tallies = new Tallies({ bus: W.bus, runner: W.runner, sense: () => W.body, say: (t) => W.words.push(t) });
  W.tick = (s = DT) => { for (let t = 0; t < s - 1e-9; t += DT) { W.runner.tick(DT); W.tallies.update(DT); } };
  W.runner.start(def.id); W.tick();
  return W;
}

const convOf = (o) => (o.params || {}).conversation ?? o.target, onWay = (o) => (o.params || {}).during || (o.params || {}).at != null;
const D = path.join(HERE, '..', 'game', 'missions'); let n = 0, bad = 0, drives = 0, stages = 0, ways = 0, rides = 0, gone = 0;
const ok = (yes, text) => { n++; if (!yes) { bad++; console.log('FAIL ' + text); } };
const isGame = (o) => o.type === 'recite' || o.type === 'minigame' || (o.type === 'hit_targets' && o.minigame), isTalk = (o) => (o.type === 'choose' || o.type === 'watch_cutscene') && !(o.params || {}).from && !['approaches', 'crew'].includes(o.target);
const toPerson = (o) => isTalk(o) && !onWay(o) && String(o.target || '').startsWith('npc_') && o.target !== convOf(o);
for (const f of fs.readdirSync(D).sort()) {
  if (!f.endsWith('.json')) continue; const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
  for (const st of m.stages || []) {
    const O = st.objectives || []; const way = O.some((o, i) => isTalk(o) && O.slice(0, i).some((x) => !x.optional && BEFORE_TALK.has(x.type))); const goesTo = O.some((o, i) => toPerson(o) && O.slice(i + 1).some((x) => isTalk(x) && !x.optional)); if (goesTo) gone++; if (!O.some(isGame) && !way && !goesTo) continue; if (O.some(isGame)) stages++; if (way) ways++;
    const def = { ...m, start_stage: 's', player: undefined, stages: [{ ...st, id: 's', on_enter: (st.on_enter || []).filter((a) => /^play_/.test(a.do)), on_exit: [], fail: [], next: undefined, objectives: O }, { id: 'last', on_enter: [], objectives: [{ id: 'zz', type: 'wait', hud: 'x', params: { until_timer: 'never' } }] }] };
    def.stages[0].next = 'last';
    const asked = [], heard = new Set(), W0 = world.length; void W0; const real = Bus.prototype.emit; Bus.prototype.emit = function (t, e) { if (t === 'MinigameRequested') asked.push(e.objectiveId); if (t === 'DialogueStarted') heard.add(e.conversation); return real.call(this, t, e); };
    try {
      const W = world(def), T = W.runner.tracker; if (process.env.DBG && stages < 4) console.log(m.id, st.id, W.runner.state, T.active.map((o) => o.def.id + ':' + o.state), asked); const by = (id) => T.active.find((o) => o.def.id === id), any = st.complete_when === 'any';
      for (let i = 0; i < O.length; i++) {
        const d = O[i], o = by(d.id), before = O.slice(0, i).filter((x) => !x.optional), at = `${m.id}/${st.id}/${d.id}`; if (!o) continue;
        // everything before it is done by now (the loop closed it): it must have its turn, and one written later not
        W.tick(0.3);
        if (isGame(d)) {
          ok(o.state !== 'active' || asked.includes(d.id), `${at}: its turn has come, and it is not asked for`);
          ok(asked.filter((x) => x === d.id).length <= 1, `${at}: asked for more than once`);
        }
        if (!any && !d.optional && o.state === 'active') for (const x of O.slice(i + 1)) {
          if (x.optional || !by(x.id)) continue;          // (not there: its `if` says no in this play)
          if (isGame(x)) ok(!asked.includes(x.id), `${at}: still open, and the small game after it (${x.id}) is asked for already`);
          else if (isTalk(x) && !onWay(x) && (isGame(d) || BEFORE_TALK.has(d.type))) ok(!by(x.id).started && !heard.has(convOf(x)), `${at}: he is still on it (${d.type}), and the talk after it (${x.id}) begins already`);
        }
        // he must walk up to somebody for this talk: the scene written after it waits for that (the old king's rites were over, "Now
        // we can go", before the gifts were given out)
        if (!any && !d.optional && toPerson(d) && o.state === 'active' && !o.started) for (const x of O.slice(i + 1)) if (!x.optional && isTalk(x) && !onWay(x)) ok(!by(x.id).started && !heard.has(convOf(x)), `${at}: he has not gone to ${d.target} yet, and the talk after it (${x.id}) begins already`);
        // a talk whose turn it is begins (one with somebody he must walk up to waits for that; one with "at" for the place)
        if (isTalk(d) && !any && o.state === 'active' && !o.started && !onWay(d)) { const t = d.target; if (o.convId && !(t && t !== o.convId && t.startsWith('npc_')) && !W.runner.ctx.findSpawned(t)) ok(false, `${at}: its turn has come, and the talk does not begin`); }
        void before; if (o.state === 'active') { o.state = 'done'; W.runner.ctx.doneObjectives.add(d.id); }
        if (W.runner.ctx && W.runner.ctx.stageId === 'last') break;
      }
      for (let i = 0; i < 40 && W.runner.ctx && W.runner.ctx.stageId === 's' && W.runner.state === 'stage'; i++) W.tick(0.5);
      ok(W.runner.ctx && W.runner.ctx.stageId === 'last', `${m.id}/${st.id}: every goal is done, and the stage does not end (${W.runner.state} ${W.runner.phase})`);
      // (jolt_counter, hurt_flag: what a goal writes down it does not need; only_if_flag, ..._unless_flag, requires_flag, message_flag are read)
      // nothing waits for itself: no goal before a talk that waits needs what only that talk (or what it leads to) brings
      if (!any) for (const x of O.filter((o) => isTalk(o) && !o.optional && !onWay(o))) {
        const brings = new Set([x.id]), seen = new Set(), walk = (c) => { if (!c || seen.has(c)) return; seen.add(c); const conv = (m.dialogue || []).find((q) => q.id === c); if (!conv) return; brings.add(c); for (const ch of conv.choices || []) { for (const a of ch.effects || []) for (const k of ['flag', 'counter', 'id', 'item', 'timer']) if (typeof a[k] === 'string' && a.do !== 'despawn') brings.add(a[k]); walk(ch.then); } };
        walk(convOf(x)); const kept = JSON.stringify((st.on_enter || []).concat((def.player || {}).loadout || []));
        for (const b of O.slice(0, O.indexOf(x)).filter((q) => !q.optional && (BEFORE_TALK.has(q.type) || isGame(q)))) {
          const { hud, id, type, ...rest } = b; void hud; void type; const needs = JSON.stringify(rest, (k, v) => (/^then_|(?<!(^|_)(if|unless|requires|message))_(counter|flag)$/.test(k) ? undefined : v)).match(/"[^"]+"/g).map((q) => q.slice(1, -1)), own = needs.filter((q) => brings.has(q) && !kept.includes(`"${q}"`));
          ok(!own.length, `${m.id}/${st.id}/${id}: it needs ${own}, which only the talk after it (${x.id}) brings`);
        }
      }
    } catch (e) { ok(false, `${m.id}/${st.id}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); }
    Bus.prototype.emit = real;
    for (const x of O.filter((o) => isTalk(o) && onWay(o))) try {        // on the way: not at once, and it comes while the way is still open
      const at = `${m.id}/${st.id}/${x.id}`, p = x.params, W = world(def), o = W.runner.tracker.active.find((a) => a.def.id === x.id), c = convOf(x); rides++;
      const before = O.slice(0, O.indexOf(x)).filter((b) => !b.optional && !isTalk(b)); ok(before.length > 0, `${at}: a talk on the way, and no way before it`);
      ok(m.dialogue.some((d) => d.id === c), `${at}: no conversation ${c}`);
      W.tick(1); ok(!o.started && !W.runner.dialogue.isQueuedOrPlaying(c), `${at}: a talk on the way begins in the first second`);
      if (p.at != null) { W.places[p.at] = { x: 3, y: 3 }; W.hero = { x: 3, y: 3 }; W.tick(0.5); ok(o.started, `${at}: he is there, and the talk does not begin`); continue; }
      if (/^npc_/.test(x.target || '')) { W.npcs[x.target] = { pos: { x: 0.01, y: 0 } }; W.places[x.target] = { x: 0.005, y: 0 }; }       // (he comes by him)
      // (params.after: one that is heard at the end of a way, over the work there: silent on the way, and it begins once that goal is done)
      if (p.after) { const w = W.runner.tracker.active.find((q) => q.def.id === p.after); ok(!!w && O.indexOf(w.def) < O.indexOf(x), `${at}: it comes after ${p.after}, which is no goal before it`); if (!w) continue; W.tick(40); ok(!o.started && !W.runner.dialogue.isQueuedOrPlaying(c), `${at}: he is still on ${p.after}, and the talk after it begins already`); w.state = 'done'; W.runner.ctx.doneObjectives.add(p.after); }
      let t = 0; const lim = (typeof p.during === 'number' ? p.during : 20) + 40; while (!o.started && t < lim) { const cur = W.runner.dialogue.cur; if (cur && cur.conv.id !== c) W.bus.emit(W.runner.dialogue.waitingChoice ? 'PlayerChoseOption' : 'SkipConversation', W.runner.dialogue.waitingChoice ? { conversation: cur.conv.id, choiceId: cur.conv.choices[0].id } : {}); W.tick(0.5); t += 0.5; }
      ok(o.started, `${at}: a talk on the way never begins`);
    } catch (e) { ok(false, `${m.id}/${st.id}/${x.id}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); }
  }
}
{ const talk = { id: 'x', title: 'x', start_stage: 's', dialogue: [{ id: 'c', kind: 'choice', lines: [], choices: [{ id: 'a', text: 'a' }] }], stages: [{ id: 's', objectives: [{ id: 't', type: 'talk_to', target: 'npc_k', hud: 't' }, { id: 'c', type: 'choose', target: 'npc_k', hud: 'c', params: { conversation: 'c' } }] }] };
  const W = world(talk), by = (id) => W.runner.tracker.active.find((o) => o.def.id === id); W.tick(1); ok(!by('c').started, 'talk to him, then answer him: nothing before the tap');
  W.bus.emit('TalkedTo', { entityId: 'npc_k', npcId: 'npc_k' }); W.tick(0.5); ok(!by('c') || by('c').started, 'one tap is both: the answer comes without a second one'); }
{ // the count-down of a stage: it runs on the way, and stands still while he listens to what he came for
  const def = { id: 'y', title: 'y', start_stage: 's', dialogue: [{ id: 'c', kind: 'cutscene', lines: [1, 2, 3, 4, 5].map((k) => ({ speaker: 'narrator', text: 'ten words are said here and it takes a time ' + k })) }],
    stages: [{ id: 's', on_enter: [{ do: 'start_timer', timer: 'x', seconds: 10 }, { do: 'play_cutscene', conversation: 'c' }], fail: [{ id: 'late', when: { type: 'timer_expired', timer: 'x' }, reason: 'late' }], objectives: [{ id: 'g', type: 'go_to', location: 'loc_b', radius_m: 5, hud: 'g' }, { id: 't', type: 'watch_cutscene', hud: 't', params: { conversation: 'c' } }], next: 'pass' }] };
  const W = world(def), left = () => W.runner.ctx.timerLeft ? W.runner.ctx.timerLeft('x') : null; void left; W.tick(8); ok(!W.runner.dialogue.current, 'on_enter names the scene at the end of the way: it waits for the way');
  W.hero = { ...W.places.loc_b }; W.tick(12); ok(W.runner.state === 'stage' && W.runner.dialogue.current === 'c', 'the scene (over 20 s) runs, and the 2 s that were left do not');
  W.tick(20); ok(W.runner.state !== 'failed', 'the scene is over: he was in time'); const L = world(def); L.tick(11); ok(L.runner.state === 'failed', 'on the way the time runs'); }
// a scene that makes him another hero says where that hero stands (Bhanu "at Vrikasthala" stood at the ford, 1.4 km off, and
// ran after the fire-setter through the river); a stay after another goal of its stage names its place, for without one it is
// the place where the stage began (the lady was met 120 m from there, and the thirty seconds never ran); and
// where a scene moves him, things to be picked up name their place too: without one they lie where the stage began (the water
// jars lay 1.3 km from the fire)
for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.json'))) {
  const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), talk = new Map((m.dialogue || []).map((d) => [d.id, d]));
  for (const st of m.stages) for (const [i, o] of (st.objectives || []).entries()) { const p = o.params || {};
    const moved = JSON.stringify(st.on_enter || []).match(/"conversation":"(\w+)"/g)?.some((x) => talk.get(x.slice(16, -1))?.hero_at) || st.objectives.some((x) => talk.get(x.params?.conversation)?.hero_at);
    if (o.type === 'collect' && moved && String(o.target).startsWith('item_')) ok(o.location || p.from || p.search || p.herd_from || p.trail_to, `${m.id}/${st.id}/${o.id}: a scene moves him, and no place is named for the things to pick up`);
    if (p.switch_to && p.conversation) ok(talk.get(p.conversation)?.hero_at, `${m.id}/${st.id}/${o.id}: ${p.switch_to} is the hero now, and the scene ${p.conversation} does not say where he stands (hero_at)`);
    if (['wait', 'defend'].includes(o.type) && (p.stay_in_radius_m || p.stay_in_radius) && !o.location && !String(o.target).startsWith('loc_')) ok(!st.objectives.slice(0, i).some((x) => !x.optional), `${m.id}/${st.id}/${o.id}: he has to stay, after another goal of the stage, and no place is named`);
  }
}
// a time to wait that is written after a way begins at its end (params.after): it ran while he was still on the way, and what
// he should do there was over when he came (ch07: the beam had been lifted for 6 s before he was with the carpenter).  Work of
// the hands and a stay count at their place alone, and game days wait for their turn by themselves: they need no word.
{ const WAY = new Set(['go_to', 'drive_chariot', 'escort', 'follow', 'race', 'reach_unseen']); let waits = 0;
  for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.json'))) { const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
    for (const st of m.stages || []) for (const [i, o] of (st.objectives || []).entries()) { const p = o.params || {}, at = `${m.id}/${st.id}/${o.id}`; if (o.type !== 'wait' || o.optional || p.switch_to) continue; waits++;
      if (p.after) { ok(st.objectives.slice(0, i).some((x) => x.id === p.after), `${at}: it comes after ${p.after}, which is no goal before it`); continue; }
      if (st.complete_when === 'any' || (o.location && (p.activity || p.stay_in_radius_m || p.stay_in_radius))) continue; const way = st.objectives.slice(0, i).find((x) => !x.optional && WAY.has(x.type)); if (!way || p.game_days > 0) continue;
      ok(false, `${at}: its time runs while he is still on the way (${way.id}): "after": "${way.id}"`); } }
  ok(waits > 80, `only ${waits} waits looked at`); }
// a stage that begins in the dark (dark.js): every one of the game's, played with the real black picture: what changes is set
// while it is black, no goal, no count-down and no blow counts before it is light, it is short, and it never stays dark
{ const fake = (W) => { const on = new Set(), g = { runner: W.runner, npcs: new Map(), props: new Map(), heroF0: () => ({}), fadeEl: { classList: { toggle: (c, y) => { if (y) on.add(c); else on.delete(c); } } } }; W.g = g; W.black = () => on.has('on');
    g.stageFade = new StageFade(g); W.hub.fade = (d, x) => g.stageFade.fade(d, x); W.hub.dark = (dt = 0) => { if (dt) g.stageFade.tick(dt); return g.stageFade.on; };
    W.seen = []; const note = (what) => () => { W.seen.push([what, g.stageFade.black]); }; W.hub.clock.setHour = note('hour'); W.hub.npcs.spawn = note('person'); W.hub.world.spawnProp = note('thing'); W.hub.npcs.despawn = note('gone'); };
  let dark = 0;
  for (const f of fs.readdirSync(D).sort()) { if (!f.endsWith('.json')) continue; const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
    for (const st of m.stages) { if (!(st.on_enter || []).some((a) => a.do === 'fade_out')) continue; dark++; const at = `${m.id}/${st.id}`;
      const W = world({ ...m, start_stage: 's', player: undefined, stages: [{ ...st, id: 's', fail: [] }], global_fail: [] }, (W) => { fake(W); const emit = W.bus.emit; W.bus.emit = function (t, e) { if (t === 'ObjectiveStarted' && W.black()) W.early = e.objectiveId; return emit.call(this, t, e); }; });
      ok(W.black(), `${at}: it does not get dark`); let t = 0; while (W.black() && t < 10) { W.tick(DT); t += DT; }
      ok(t <= 1.2, `${at}: dark for ${t.toFixed(1)} s`); ok((W.seen.length || st.on_enter.some((x) => x.do === 'despawn')) && W.seen.every((x) => x[1]), `${at}: set down in his sight: ${W.seen.filter((x) => !x[1]).map((x) => x[0])}`); ok(!W.early, `${at}: the goal ${W.early} is asked for in the dark`);
      W.tick(0.5); ok(W.runner.phase !== 'entering', `${at}: its goals never begin`); } }
  ok(dark >= 27, `only ${dark} stages that begin in the dark`);
  const stage = (id, on_enter, more) => ({ id, on_enter, objectives: [{ id: 'g_' + id, type: 'go_to', location: 'loc_b', radius_m: 5, hud: 'g' }], ...more }), out = { do: 'fade_out', seconds: 9 }, back = { do: 'fade_in', seconds: 9 };
  const def = (a, more) => ({ id: 'd', title: 'd', start_stage: 'a', dialogue: [], stages: [stage('a', a, { checkpoint: true, next: 'b', ...more }), stage('b', [])] }), play = (a, more) => world(def(a, more), fake), until = (W) => { let t = 0; while (W.black() && t < 20) { W.tick(DT); t += DT; } return t; };
  { const W = play([out]), t = until(W); ok(t > 1 && t <= DARK_MOST_S + 0.2, `a stage that forgot its fade_in: light after ${t.toFixed(1)} s`); W.tick(0.5); ok(W.runner.phase === 'running', 'and its goals begin'); }
  { const late = { fail: [{ id: 'late', when: { type: 'timer_expired', timer: 'x' }, reason: 'late' }] }, W = play([{ do: 'start_timer', timer: 'x', seconds: 1 }, out], late); W.tick(2); ok(W.black() && W.runner.state === 'stage', 'nothing fails in the dark'); until(W); W.tick(0.5); ok(W.runner.state === 'stage', 'no count-down runs in the dark'); W.tick(1); ok(W.runner.state === 'failed', 'in the light it does'); }
  for (const [what, go] of [['left', (W) => W.runner.quit()], ['failed', (W) => W.runner.failMission('x', 'x', false)], ['on to the next', (W) => W.runner.enterStage('b')]]) { const W = play([out]); W.tick(0.5); ok(W.black(), `${what}: dark first`); go(W); W.tick(0.2); ok(!W.black(), `${what} in the dark: it stays dark`); }
  { const W = play([out, back]); W.tick(0.2); W.runner.failMission('x', 'x', false); W.tick(0.2); W.runner.retry(); ok(W.black(), 'tried again: it begins in the dark again'); ok(until(W) < 1.5, 'and it is light again'); W.tick(0.3); ok(W.runner.phase === 'running', 'and goes on'); }
  { const W = play([out, back]); darken(W.g, 'road', true); W.tick(2); ok(!W.g.stageFade.on && W.black(), 'a road is still being cut: the stage does not light it'); darken(W.g, 'road', false); ok(!W.black() && !isDark(W.g), 'both are done: light'); }
  { const W = play([]); const a = {}, b = {}; darken(W.g, a, true); darken(W.g, b, true); darken(W.g, a, false); ok(W.black(), 'two flashes: the first one done lights it'); darken(W.g, b, false); ok(!W.black(), 'and the second'); } }
// he has to stay near his post: one with no named place has no mark, so where he stands still for a moment, moved out of it, is
// his post from then on and the time goes on (Kurukshetra, the first morning: "Hold your place" waited for ever, 15 minutes in a
// play); the flag of one who moved stays; walking about counts nothing.  A named place stays the post, and its mark is there
{ const stay = (o) => world({ id: 'y', title: 'y', start_stage: 's', stages: [{ id: 's', objectives: [{ id: 'hold', hud: 'h', ...o }] }] }), put = (W, m, s = DT) => { W.hero = { x: m / 1000, y: 0 }; W.tick(s); }, over = (W) => W.runner.state !== 'stage';
  for (const type of ['wait', 'defend']) { const o = { type, params: { seconds: 10, stay_in_radius_m: 8, moved_flag: 'moved' } };
    let W = stay(o); W.tick(5); ok(!W.flags.get('moved'), `${type}: he stayed, and is told he moved`); put(W, 30, 1); ok(W.flags.get('moved'), `${type}: 30 m away, and no flag`); W.tick(3); ok(!over(W), `${type}: over before its time`); W.tick(4); ok(over(W), `${type}: put 30 m off his post, which no mark shows, he waits for ever`);
    W = stay(o); for (let m = 0; m < 40; m += 0.2) put(W, m); ok(!over(W), `${type}: he walked about for 20 s, and it counted`);
    const marks = new Map(), N = stay({ ...o, location: 'loc_a', radius_m: 8 }); N.runner.ctx.hub.hud = new Proxy({}, { get: (_, k) => (k === 'setBlip' ? (id, b) => marks.set(id, b) : k === 'clearBlip' ? (id) => marks.delete(id) : () => {}) }); N.runner.tracker.blips.clear(); put(N, 30, 20);
    ok(!over(N), `${type}: a named place, and he held 30 m from it`); ok(marks.get('obj:hold') && marks.get('obj:hold').radius === 8, `${type}: a named place, and no mark of it`); put(N, 1, 11); ok(over(N), `${type}: back at his place, and the time does not run`); } }
// a battle from the chariot (drive_chariot with params.seconds): the time runs only while he drives and is in range, of one of
// those he has to keep in bowshot, else of the place; it is over early only when none of them stands.  (It was over in the
// moment it began: his own chariot was the "place", chapter 11, Karna's battle with the gandharvas; chapters 14 and 18 alike)
{ const car = (params, o = {}, foes = true) => { const W = world({ id: 'y', title: 'y', start_stage: 's', stages: [{ id: 's', objectives: [{ id: 'go', type: 'wait', hud: 'h', params: { seconds: 0.2 } }], next: 't' }, { id: 't', objectives: [{ id: 'fight', type: 'drive_chariot', hud: 'h', target: 'obj_car', params: { seconds: 10, ...params }, ...o }] }] });
    W.places.obj_car = W.hero; if (foes) for (const id of ['band_1', 'band_2']) { W.npcs[id] = { pos: { x: 0.05, y: 0 } }; W.runner.ctx.cleanup.push({ kind: 'npc', entityId: id, localId: id, npcId: 'npc_a_foe', model: 'foe' }); } W.tick(0.5); return W; };
  const drive = (W, on) => W.bus.emit('PlayerVehicleChanged', { vehicle: on ? 'chariot' : '' }), over = (W) => W.runner.state !== 'stage', at = (W, m) => { W.hero = { x: m / 1000, y: 0 }; W.places.obj_car = W.hero; };
  let W = car({ range_of: 'band', range_m: [0, 60] }); W.tick(12); ok(!over(W), 'a battle from the chariot: he stands beside it, and the time runs'); drive(W, true); W.tick(5); ok(!over(W), 'a battle from the chariot: over before its time');
  at(W, 300); W.tick(12); ok(!over(W), 'a battle from the chariot: he drove off, and the time went on'); at(W, 0); W.tick(6); ok(over(W), 'a battle from the chariot: its seconds are over, and it is not');
  W = car({ range_of: ['band'], range_m: [0, 60] }); drive(W, true); W.tick(1); ok(!over(W), 'a list of foes: over at once'); delete W.npcs.band_1; W.tick(1); ok(!over(W), 'one of them is gone, and it is over'); delete W.npcs.band_2; W.tick(0.5); ok(over(W), 'none of them stands, and he drives on');
  W = car({}, { location: 'loc_a', radius_m: 60 }, false); drive(W, true); W.tick(5); ok(!over(W), 'seconds in a place: over before their time'); at(W, 200); W.tick(12); ok(!over(W), 'seconds in a place: they ran while he was away'); at(W, 0); W.tick(6); ok(over(W), 'seconds in a place: they are over, and it is not'); }
// (and in the missions: who has to be kept in range is spawned, and a drive with a time names a place or such men)
for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.json'))) { const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), ids = new Set(JSON.stringify(m).match(/"do":"spawn_npc","id":"[^"]+"/g)?.map((x) => x.split('"')[7]));
  for (const st of m.stages) for (const o of st.objectives || []) { const p = o.params || {}; if (o.type !== 'drive_chariot' || !p.seconds) continue; const L = [p.range_of || []].flat(); drives++;
    ok(L.length || o.location, `${f}/${st.id}/${o.id}: a battle from the chariot with nobody and no place to keep in range`); for (const id of L) ok([...ids].some((x) => x === id || x.startsWith(id + '_')), `${f}/${st.id}/${o.id}: nobody called ${id} is spawned`); } }
ok(drives >= 3, `only ${drives} battles from the chariot found`);
// (and in the missions: who is counted in a fight fights too, or has another task; the robber on watch of chapter 8 stood there among his
// fighting friends, who had to fall for the goal, and nothing told the player)
let mixed = 0; for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.json'))) { const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), body = new Map();
  for (const st of m.stages) { const doing = (L) => { for (const a of L || []) { if (a.do === 'spawn_npc') body.set(a.id, { npc: a.npc, task: a.task || null }); else if (a.do === 'set_npc_task' && body.has(a.id)) body.get(a.id).task = a.task; else if (/^despawn/.test(a.do)) body.delete(a.id); } }; doing(st.on_enter);
    for (const o of st.objectives || []) { if (o.type !== 'defeat') continue; const T = [o.target, ...((o.params || {}).group || [])], B = [...body].filter(([id, b]) => T.includes(id) || T.includes(b.npc)); if (!B.some(([, b]) => b.task === 'fight_player')) continue; mixed++;
      for (const [id, b] of B) ok(b.task, `${f}/${st.id}/${o.id}: ${id} counts in the fight and only stands there`); }
    doing(st.on_exit); } }
ok(mixed > 20, `only ${mixed} fights found`);
// (and in the missions: a place he has to stay at is marked, with its ring)
for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.json'))) for (const st of JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')).stages) for (const o of st.objectives || []) { const p = o.params || {};
  if (['wait', 'defend'].includes(o.type) && o.location && (p.stay_in_radius_m || p.stay_in_radius || p.moved_flag || p.fail_flag)) ok(o.show_blip !== false && o.radius_m > 0, `${f}/${st.id}/${o.id}: he has to stay at ${o.location}, and no mark shows how near`); }
ok(rides > 25, `only ${rides} talks on a way`); ok(n > 150, `only ${n} checks made: the stages were not played`);
ok(ways > 250, `only ${ways} stages with a way before a talk`);
ok(gone > 0, 'no stage found with a talk he goes to and a talk after it');
ok(stages > 80, `only ${stages} stages with a small game found`);
console.log(`${bad ? 'FAILED' : 'PASSED'}: ${n - bad} of ${n} checks, ${stages} stages with a small game, ${ways} with a talk at the end of a way, ${rides} talks on the way, ${gone} talks he goes to with one after them`); process.exit(bad ? 1 : 0);
