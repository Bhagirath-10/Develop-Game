// What waits for its turn in a stage whose goals are all open at once (game/systems.js, no browser):
// a cut road (params.cut_to_m) only when the goals before it are done, or when he sets out for it himself; a race and every
// blow only when the scene is over.  The faults it was made for: "Bring the carts home" took him to the palace gate, five
// kilometres from the attendants he was to talk to; Kichaka was at the court door before the cry was over; slingers killed
// him while he heard the elders.
//   node preview/test_turns.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { code } from './doc21_world.mjs';
const MIS = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game/missions'), files = fs.readdirSync(MIS).filter((f) => f.endsWith('.json'));
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(extra)}`); };

const dialogueOf = (r) => r.dialogue;
async function look(cut) {
  // (the dangers of a place are not handed out by doc21_world.mjs: they put themselves there as they are read)
  const M = await code([...(cut || []), ['game/dangers.js', 'export class Dangers {', 'export class Dangers { static { globalThis.DANGERS = this; }']]), V = (x = 0, y = 0, z = 0) => new M.THREE.Vector3(x, y, z), HERO = V();
  const world = (stage, where) => {
    const dialogue = { queue: [], current: null }, tracker = { stage, active: (stage.objectives || []).map((def) => ({ def, state: 'active' })) }, runner = { dialogue, tracker, inScene: false };
    const s = Object.create(M.MissionWorld.prototype), g = { cine: null, runner, heroF0: () => HERO.clone(), kmToF0: (p) => V(p.x * 1000, 0, -p.y * 1000), fadeEl: null, hub: { log() {} }, bus: { emit() {} }, hud: { lang: 'en', toast() {} } };
    Object.assign(s, { g, cuts: [], dark: null, heroHp: 100 }); Object.defineProperty(s, 'ctx', { value: { runner, resolveLocation: where || (() => ({ x: 3, y: 0 })), positionOf: () => null, entitiesFor: () => [], cleanup: [], playerPosition: () => ({ x: 9, y: 9 }) } });
    s.entities = () => []; s.went = []; s.cutRoad = (k) => s.went.push(k.d.id); return { s, g, tracker, runner };
  };
  const early = [], never = []; let roads = 0, later = 0;
  for (const f of files) for (const st of JSON.parse(fs.readFileSync(path.join(MIS, f), 'utf8')).stages || []) {
    const cuts = (st.objectives || []).filter((o) => Number((o.params || {}).cut_to_m) > 0 && o.type !== 'race'); if (!cuts.length) continue; HERO.set(0, 0, 0);
    const { s, tracker } = world(st); for (const o of cuts) s.planCut(o); const run = (sec) => { for (let t = 0; t < sec; t += 0.25) s.updateCut(0.25); };
    for (const [i, o] of st.objectives.entries()) {
      run(1); if (o.type === 'reach_unseen') HERO.z += 70; run(8);          // (unseen: first some steps away from the watchers)
      for (const id of s.went) { const j = st.objectives.findIndex((x) => x.id === id); if (st.complete_when !== 'any' && st.objectives.slice(0, j).some((x, n) => !x.optional && n >= i)) early.push(`${f.slice(0, -5)}/${st.id}/${id}`); }
      if (cuts.includes(o)) { roads++; if (i) later++; if (!o.optional && !s.went.includes(o.id)) never.push(`${f.slice(0, -5)}/${st.id}/${o.id}`); }
      tracker.active.find((a) => a.def === o).state = 'done'; s.cuts = s.cuts.filter((k) => k.d.id !== o.id);
    }
  }
  // two goals, a kilometre to the west and three to the east: he walks to one of them
  const walk = (mps, optional) => {
    const a = { id: 'a', type: 'talk_to', location: 'loc_west' }, b = { id: 'b', type: 'go_to', location: 'loc_east', optional, params: { cut_to_m: 100 } }; HERO.set(0, 0, 0);
    const { s } = world({ objectives: [a, b] }, (id) => ({ x: id === 'loc_west' ? -1 : 3, y: 0 })); s.planCut(b); for (let t = 0; t < 80 && !s.went.length; t += 0.25) { HERO.x += mps * 0.25; s.updateCut(0.25); } return s.went.length ? Math.round(HERO.x) : null;
  };
  const own = { to_the_first: walk(-3.6), to_the_second: walk(3.6), stays: walk(0), optional: walk(3.6, true), optional_stays: walk(0, true) };
  // he goes out and comes back in one stage: as it begins he stands where the second road ends (Sanjaya's chariot, 2.3 km on
  // foot).  Until its turn such a road holds nobody up: the dangers of the place go on, foes come to him, a talk far off is not waited for
  const back = (km, optional) => {
    const a = { id: 'a', type: 'go_to', location: 'loc_out' }, b = { id: 'b', type: 'escort', location: 'loc_home', optional, params: { cut_to_m: 100 } }; HERO.set(0, 0, 0);
    const { s, g, runner, tracker } = world({ objectives: [a, b] }, (id) => ({ x: id === 'loc_out' ? km : 0, y: 0 })), D = Object.create(globalThis.DANGERS.prototype); let burnt = 0; g.props = g.props || new Map(); runner.state = 'stage'; Object.assign(D, { g, sys: s, hot: () => true, burn: () => { burnt++; }, front: null, falls: null });
    const run = () => { for (let t = 0; t < 12; t += 0.25) s.updateCut(0.25); }, held = () => { const n = burnt; D.update(0.1); return s.cutsNow.length > 0 && burnt === n ? 1 : s.cutsNow.length || burnt === n ? 'odd' : 0; };
    s.planCut(b); const h = [held()]; run(); const early = s.went.length; HERO.set(km * 1000, 0, 0); run(); const out = s.went.length; h.push(held()); tracker.active[0].state = 'done'; s.updateCut(0.25); h.push(held()); run(); return [early, out, s.went.length, 'held', ...h].join(' ');
  };
  own.back = back(2); own.back_short = back(0.15); own.back_optional = back(2, true);
  const { s, g, runner } = world({ objectives: [] }); s.race = { t: 0, next: 0, laps: 1, len: 100, rivals: [], route: [{ km: { x: 0, y: 0 } }], start: { x: 0, y: 0 }, path: [], onFoot: true }; s.raceMark = () => {}; g.c = {}; g.state = { yaw: 0 };
  const say1 = (kind) => { dialogueOf(runner).cur = { conv: { id: 'c', kind } }; };
  const step = () => { try { s.updateRace(0.5); s.hurtHero(3); } catch (e) { return [String(e).slice(0, 160)]; } return [s.race.t, s.heroHp]; }; runner.inScene = true; say1('scripted'); const h0 = s.heroHp; s.hurtHero(1); const talk = h0 - s.heroHp; s.heroHp = 100; say1('cutscene'); const held = step(); runner.inScene = false; g.cine = {}; const cine = step(); g.cine = null; const on = step();
  // he is set down on one tile and the goal lies on the next, which is not there yet: dark until both are, and then he is put on the road anew
  const twoTiles = [1050, 1450].map((gx) => {
    const { s, g, runner } = world({ objectives: [] }), all = new Set(['0,0']), log = []; HERO.set(500, 0, -500); runner.dialogue.cur = null; s.roads = 0; s.dark = null; g.stageFade = null;
    Object.assign(g, { locs: new Map(), world: { tileAt: (x, y) => all.has(Math.floor(x) + ',' + Math.floor(y)) || null, land: null }, f0ToKm: (v) => ({ x: v.x / 1000, y: -v.z / 1000 }), clearingNear: () => false });
    s.standFree = (D) => { D.blind = true; }; s.builtTile = () => true; s.farthest = () => HERO.clone(); s.putOnRoad = () => { log.push(all.size); return { at: V(950, 0, -500), km: { x: 0.95, y: 0.5 } }; };
    M.MissionWorld.prototype.cutRoad.call(s, { d: { id: 'd', type: 'go_to' }, id: 'loc_far', m: 100, goal: V(gx, 0, -500) });
    for (let t = 0; t < 3; t += 0.1) s.updateCut(0.1); const still = !!s.dark; all.add('1,0'); for (let t = 0; t < 1.5; t += 0.1) s.updateCut(0.1); return [still, !!s.dark, ...log].join(' ');
  }).join(', ');
  return { twoTiles, roads, later, early: [...new Set(early)], never, own, held, cine, on, talk };
}
const r = await look();
say('a road is cut only when the goals before it in its stage are done', !r.early.length && r.later > 40, { roads: r.roads, later_goals: r.later, too_early: r.early });
say('and then it is cut', !r.never.length, { never: r.never });
say('who sets out for a later or an optional goal himself has its road cut, who goes to the first or stays has not', r.own.to_the_first === null && r.own.stays === null && r.own.optional_stays === null && r.own.to_the_second > 90 && r.own.to_the_second < 200 && r.own.optional > 90 && r.own.optional < 200, r.own);
say('a way back is cut too, when he has been there and only when it is long; till then it holds up nothing', r.own.back === '0 0 1 held 0 0 1' && r.own.back_short === '0 0 0 held 0 0 0' && r.own.back_optional === '0 0 0 held 0 0 0', [r.own.back, r.own.back_short, r.own.back_optional]);
say('while he watches a scene the race and its rivals stand, and nobody hurts him', [r.held, r.cine].every(([t, hp]) => t === 0 && hp === 100), { scene: r.held, picture: r.cine });
say('a talk while he walks, drives or flees does not make him safe', r.talk === 1, r.talk);
say('the picture stays dark until the ground of the goal is there too, not only the ground under him; a goal further off than a phone loads is not waited for', r.twoTiles === 'true false 1 2, false false 1', r.twoTiles);
say('after it both go on', r.on[0] === 0.5 && r.on[1] === 97, r.on);
if (process.env.PROVE !== '0') { const c = await look([['game/systems.js', 'c.fade != null || this.cutTurn(c.d)', 'true || this.cutTurn(c.d)'], ['game/systems.js', '|| this.inDark || this.watching) return;', '|| this.inDark) return;'], ['game/systems.js', '    if (this.watching) return;\n', '']]);
  say('without the three rules this check fails', c.early.includes('ch11_the_womens_carts/camp/home') && !(c.held[0] === 0 && c.held[1] === 100), { too_early: c.early.length, scene: c.held }); }
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
