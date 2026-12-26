// A long road with somebody to carry is skipped only when he is on the hero's shoulder.  Before that the picture went dark after three
// seconds and the hero stood near the camp, the wounded man still on the field (ch14_the_first_morning_k: 12 minutes of walking).
// The real updateCut of systems.js, with a hero, a goal 1 km off and a man on the ground.   node preview/test_carry_cut.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { code } from './doc21_world.mjs';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game/missions'); let failed = 0;
const say = (name, ok, more) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${more === undefined ? '' : JSON.stringify(more)}`); };
async function run(cut, liftAt) {
  const M = await code(cut), V = (x, z) => new M.THREE.Vector3(x, 0, z), def = { id: 'wounded', type: 'deliver', params: { carry: true, cut_to_m: 183 } }, hero = V(0, 0), b = liftAt === null ? null : { on: false, who: 'man' };
  const s = Object.create(M.MissionWorld.prototype), g = { heroF0: () => hero.clone(), sys: s, fade: null }; let cutAt = null, dangers = false, t = 0; const far = { lying: 0, on: 0 };
  Object.defineProperty(s, 'ctx', { value: { runner: { dialogue: { current: null, queue: [] }, tracker: { stage: {}, active: [{ def, state: 'active', body: () => b }] } } } });
  Object.assign(s, { g, dark: null, cuts: [{ d: def, id: 'loc_camp', goal: V(1000, 0), m: 183, from: hero.clone(), t: 0, fade: null }], far(k) { return hero.distanceTo(k.goal) > 250; }, roadLeft(k) { return hero.distanceTo(k.goal); }, cutRoad() { cutAt = t; } });
  for (; t < 60 && cutAt === null; t = Math.round((t + 0.1) * 10) / 10) { if (b && t >= liftAt) b.on = true; if (b && !b.on && t > 1 && s.cutsNow.length) dangers = true; s.updateCut(0.1); if (cutAt === null && !s.waitsForCut('wounded')) far[b && b.on ? 'on' : 'lying']++; }
  return { cutAt, dangers, far, after: s.waitsForCut('wounded') };
}
const slow = await run(null, 20), thing = await run(null, null), was = await run([['game/systems.js', 'if (this.toLift(k.d)) {', 'if (false) {']], 20);
say('he lifts him after 20 s: the road is skipped after that, not before', slow.cutAt > 22 && slow.cutAt < 26, slow);
say('and until then nothing holds still for a road that is not skipped yet', !slow.dangers);
say('with nobody to carry it is skipped after the first steps, as before', thing.cutAt > 2.9 && thing.cutAt < 5, thing);
say('without the question it is skipped before he has him', was.cutAt < 5, was);
say('the metres of the whole road are never shown with him on the shoulder, and before that they are', slow.far.on === 0 && slow.far.lying > 150, slow.far);
say('game.js asks for it where it writes the metres', /waitsForCut\(this\.hud\.objId\) \? null : this\.hud\.metresOf\(\)/.test(fs.readFileSync(path.join(DIR, '../../preview/src/game/game.js'), 'utf8')));
// and he lies where the hero is: no spawn of one who is carried away over a skipped road in a place the hero has to run to first
for (const f of ['k', 'p']) { const st = JSON.parse(fs.readFileSync(path.join(DIR, `ch14_the_first_morning_${f}.json`), 'utf8')).stages.find((x) => x.id === 'sunset'), at = st.on_enter.find((a) => a.id === 'obj_wounded').location; say(`the first morning (${f}): the wounded man lies at the hero's own line`, at === { k: 'loc_bhishma_division_slot_k', p: 'loc_vajra_slot_p' }[f], at); }
console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
