// The small games of a stage come when it is their turn (src/game/mission.js myTurn), for EVERY stage of every mission that
// has one, without a browser: a small game is not asked for while a needed objective written before it is open, and a talk
// written after it waits for it, as it waits for the way and the work before it (go_to, drive, talk to ...: the elders quarrelled
// while he was half a kilometre off); nothing waits for ever.   node preview/test_order.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'order_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs');
fs.writeFileSync(entry, `export * from ${JSON.stringify(path.join(HERE, 'src/game/mission.js'))}; export * from ${JSON.stringify(path.join(HERE, 'src/game/tallies.js'))};`);
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' });
const { Bus, MissionRunner, BEFORE_TALK, Tallies, TALLIES, tallyWord } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });

const DT = 0.1;
// a world of points: places and people by name (km), the hero's body as the page would report it
function world(def) {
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
  W.runner = new MissionRunner(hub, { [def.id]: def });
  W.tallies = new Tallies({ bus: W.bus, runner: W.runner, sense: () => W.body, say: (t) => W.words.push(t) });
  W.tick = (s = DT) => { for (let t = 0; t < s - 1e-9; t += DT) { W.runner.tick(DT); W.tallies.update(DT); } };
  W.runner.start(def.id); W.tick();
  return W;
}

const D = path.join(HERE, '..', 'game', 'missions'); let n = 0, bad = 0, stages = 0, ways = 0;
const ok = (yes, text) => { n++; if (!yes) { bad++; console.log('FAIL ' + text); } };
const isGame = (o) => o.type === 'recite' || o.type === 'minigame' || (o.type === 'hit_targets' && o.minigame), isTalk = (o) => (o.type === 'choose' || o.type === 'watch_cutscene') && !(o.params || {}).from && !['approaches', 'crew'].includes(o.target);
for (const f of fs.readdirSync(D).sort()) {
  if (!f.endsWith('.json')) continue; const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
  for (const st of m.stages || []) {
    const O = st.objectives || []; const way = O.some((o, i) => isTalk(o) && O.slice(0, i).some((x) => !x.optional && BEFORE_TALK.has(x.type))); if (!O.some(isGame) && !way) continue; if (O.some(isGame)) stages++; if (way) ways++;
    const def = { ...m, start_stage: 's', player: undefined, stages: [{ ...st, id: 's', on_enter: [], on_exit: [], fail: [], next: undefined, objectives: O }, { id: 'last', on_enter: [], objectives: [{ id: 'zz', type: 'wait', hud: 'x', params: { until_timer: 'never' } }] }] };
    def.stages[0].next = 'last';
    const asked = [], W0 = world.length; void W0; const real = Bus.prototype.emit; Bus.prototype.emit = function (t, e) { if (t === 'MinigameRequested') asked.push(e.objectiveId); return real.call(this, t, e); };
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
          if (x.optional) continue;
          if (isGame(x)) ok(!asked.includes(x.id), `${at}: still open, and the small game after it (${x.id}) is asked for already`);
          else if (isTalk(x) && BEFORE_TALK.has(d.type)) ok(!by(x.id).started, `${at}: he is still on it (${d.type}), and the talk after it (${x.id}) begins already`);
          else if (isTalk(x) && isGame(d)) ok(!by(x.id).started, `${at}: the small game is open, and the talk after it (${x.id}) begins already`);
        }
        // a talk whose turn it is begins (one with somebody he must walk up to waits for that; one with "at" for the place)
        if (isTalk(d) && !any && o.state === 'active' && !o.started && (d.params || {}).at == null) { const t = d.target; if (o.convId && !(t && t !== o.convId && t.startsWith('npc_')) && !W.runner.ctx.findSpawned(t)) ok(false, `${at}: its turn has come, and the talk does not begin`); }
        void before; if (o.state === 'active') { o.state = 'done'; W.runner.ctx.doneObjectives.add(d.id); }
        if (W.runner.ctx && W.runner.ctx.stageId === 'last') break;
      }
    } catch (e) { ok(false, `${m.id}/${st.id}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); }
    Bus.prototype.emit = real;
  }
}
{ const talk = { id: 'x', title: 'x', start_stage: 's', dialogue: [{ id: 'c', kind: 'choice', lines: [], choices: [{ id: 'a', text: 'a' }] }], stages: [{ id: 's', objectives: [{ id: 't', type: 'talk_to', target: 'npc_k', hud: 't' }, { id: 'c', type: 'choose', target: 'npc_k', hud: 'c', params: { conversation: 'c' } }] }] };
  const W = world(talk), by = (id) => W.runner.tracker.active.find((o) => o.def.id === id); W.tick(1); ok(!by('c').started, 'talk to him, then answer him: nothing before the tap');
  W.bus.emit('TalkedTo', { entityId: 'npc_k', npcId: 'npc_k' }); W.tick(0.5); ok(!by('c') || by('c').started, 'one tap is both: the answer comes without a second one'); }
ok(n > 150, `only ${n} checks made: the stages were not played`);
ok(ways > 250, `only ${ways} stages with a way before a talk`);
ok(stages > 80, `only ${stages} stages with a small game found`);
console.log(`${bad ? 'FAILED' : 'PASSED'}: ${n - bad} of ${n} checks, ${stages} stages with a small game, ${ways} with a talk at the end of a way`); process.exit(bad ? 1 : 0);
