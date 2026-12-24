// Automatic check of the acting (wave 8, the owner: "all characters need to perform those actions accordingly,
// properly and perfectly"; decision (b): the town's walkers are ordinary townsfolk):
//   audit (node, no browser): every mission's people, tasks and lines have an act (report_acting.mjs);
//   desk: the townsfolk at their work with Hindi names (no epic name walks the town), mission people of many parts
//         (a fighter's sword and blow, a guard's spear, an archer's bow, a rider on a horse, a warrior in a chariot, a
//         herd of cows, a mourner, a captive kneeling, a sleeper lying, a drummer, a smith), a talk: the speaker's
//         gesture by his line, the listeners turn to him, the hero's own gesture; the perform action;
//   phone: 800x360 touch, the townsfolk and a scene in view, the same acts.
//   node preview/test_acting.mjs            (after: npm run build)      Env: ACTING_PARTS=audit,desk,phone   CI=1: slow waits
// Writes preview/out/acting/report.json and pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { audit } from './report_acting.mjs';
import { roleOf } from './src/game/acting_rules.js';
import { knownParts } from './part_names.mjs'; knownParts('ACTING_PARTS', ['audit', 'desk', 'phone', 'beasts']);

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'acting');
fs.mkdirSync(OUT, { recursive: true });
const SLOW = process.env.CI ? 3 : 1;
const PARTS = (process.env.ACTING_PARTS || 'audit,desk,phone').split(',');
const want = (p) => PARTS.includes(p);
const R = { started: new Date().toISOString(), checks: [], errors: [], console: [], shots: [] };
let failed = false;
const check = (what, ok, detail) => { R.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`); };
const t0 = Date.now();
const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
const DEV = /[\u0900-\u097F]/;
const EPIC = /^(arjuna|bhima|bhishma|chitrangada|dhritarashtra|draupadi|drona|duryodhana|ekalavya|gandhari|ghatotkacha|jarasandha|jayadratha|karna|kripa|krishna|kunti|vyasa|yudhishthira|shanku|bahu|gauri|shona|vasanti)$/i;

// ==================================================================== audit (no browser)
if (want('audit')) {
  step('audit');
  const a = audit();
  check('every mission read: people, tasks, lines', a.missions >= 200 && a.spawns >= 1500 && a.tasks >= 250 && a.lines >= 4000, { missions: a.missions, spawns: a.spawns, tasks: a.tasks, lines: a.lines });
  const plain = a.fixed.plain || 0;
  check('most people have a part to play (an act, a mount, an animal of their own): under 10 % stand plain', plain / a.spawns < 0.1, { plain, of: a.spawns, byAct: Object.entries(a.byAct).sort((x, y) => y[1] - x[1]).slice(0, 12) });
  check('animals are animals (horses, cows, bullocks, dogs ...), riders on horses, warriors in chariots', (a.fixed.animal || 0) >= 30 && (a.fixed.mounted || 0) >= 60, { animal: a.fixed.animal, mounted: a.fixed.mounted });
  for (const t of ['sit', 'sleep', 'pray_at_fire', 'work', 'stand_guard', 'fight_player', 'flee', 'train_archery']) check(`every ${t} task has its act`, (a.fixed['task:' + t] || 0) > 0, a.fixed['task:' + t]);
  const gestures = Object.keys(a.byGesture);
  check('the lines have gestures beyond talk (stern, sad, point, give, bow, bless ...)', gestures.length >= 15 && (a.byGesture.talk || 0) < a.lines * 0.5, a.byGesture);
  check('no beast is played by a man any more (elephants, deer, birds, gharials)', a.notFixed.length === 0, a.notFixed.map((x) => x.model));
  const beasts = { crow_flock: 'crow', vultures_x10: 'vulture', jackal_pack_x6: 'jackal', donkey: 'donkey', chital: 'chital', elephant_tribute_line_6: 'elephant_work', elephant_young_panicked: 'elephant_young', war_elephant_group: 'elephant_war', war_elephant_supratika: 'elephant_war', gharial_group: 'gharial' };
  const wrong = Object.entries(beasts).filter(([m, id]) => roleOf(m, 'x', 'npc_x').animal !== id).map(([m]) => m);
  check('each of the ten animals plays its own part, and a mahout or a king on an elephant stays a man', !wrong.length && !roleOf('mahout_hurt', 'x', '').animal && roleOf('king_old_on_elephant', 'x', '').mount === 'elephant' && roleOf('old_king_elephant', 'x', '').mount === 'elephant', wrong);
  check('the directed scenes use perform and line anims', a.performs >= 4 && a.anims >= 7, { performs: a.performs, anims: a.anims });
  fs.writeFileSync(path.join(OUT, 'audit.json'), JSON.stringify(a, null, 1));
}

// ==================================================================== the browser parts
const SCENE = [
  // model, task, where (m ahead, m to the right)
  ['soldier', 'fight_player', 3.2, -1.2], ['guard_night', 'stand_guard', 6, -3.4], ['archer', null, 6, -1.6], ['drummer', null, 6, 0.4],
  ['smith', 'work', 6, 2.4], ['mourning_citizens_x40', null, 8.5, -2.6], ['captive_kings_group', null, 8.5, -0.6], ['sleeping_soldiers_x30', null, 8.5, 1.6],
  ['horseman', null, 12, -4], ['warrior_chariot', null, 12.5, 3.5], ['herd_x40', null, 11, 0],
];
let server, browser;
async function open(ctxOpts) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') R.console.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=${ctxOpts.isMobile ? "phone" : "low"}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW });
  await page.waitForFunction(() => window.__preview.hero && window.__preview.game && window.__preview.game.acting, null, { timeout: 180000 * SLOW });          // (three minutes: on a busy machine the page took more than one)
  const E = (fn, a) => page.evaluate(fn, a);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 * SLOW }); };
  const waitFor = async (what, fn, arg, ms = 60000) => {
    const end = Date.now() + ms * SLOW; let v = null;
    for (;;) { v = await E(fn, arg); if (v && v.ok) return v; if (Date.now() > end) { check(what, false, v); return v; } await frames(2); }
  };
  const shot = async (file, note) => { await frames(3); const f = path.join(OUT, `${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); R.shots.push({ file: path.relative(HERE, f), note }); };
  return { ctx, page, E, frames, waitFor, shot };
}

// the townsfolk: names, Hindi, no epic name, each at his work with its things
async function townsfolk(P, tag) {
  const { E, waitFor, shot } = P;
  step(`${tag}: townsfolk`);
  await E(() => { const P = window.__preview; if (P.ui && P.ui.skipToPlay) P.ui.skipToPlay(); });
  const got = await waitFor(`${tag}: the townsfolk stand at their work`, () => {
    const list = window.__preview.townsfolk();
    const busy = list.filter((t) => t.act && t.act === t.work).length;
    return { ok: list.length >= 6 && busy >= 4, busy, list };
  }, null, 90000);
  const list = (got && got.list) || [];
  check(`${tag}: the walkers are townsfolk (7), none of the epic's people`, list.length >= 6 && list.every((t) => t.id.startsWith('town_') && !EPIC.test(t.en || '')), list.map((t) => `${t.id} ${t.name}`));
  check(`${tag}: each has a Hindi name`, list.every((t) => DEV.test(t.hi || '')), list.map((t) => t.hi));
  const works = new Set(list.map((t) => t.work));
  check(`${tag}: their daily work: selling, carrying water, a watch, hammering, herding, the household fire, sweeping`, ['sell', 'carry_pot', 'spear_guard', 'hammer', 'herd', 'pray_fire', 'sweep'].every((w) => works.has(w)), [...works]);
  const by = (w) => list.find((t) => t.work === w) || {};
  const at = (w) => by(w).act === w;
  check(`${tag}: the smith hammers at his anvil, hammer in hand`, !at('hammer') || (by('hammer').props.R === 'hammer' && by('hammer').props.front === 'anvil'), by('hammer'));
  check(`${tag}: the seller has her basket of greens`, !at('sell') || by('sell').props.front === 'basket', by('sell'));
  check(`${tag}: the water carrier has a pot on her head`, !at('carry_pot') || by('carry_pot').props.head === 'pot', by('carry_pot'));
  check(`${tag}: the priest sits at the household fire`, !at('pray_fire') || (by('pray_fire').sitting && by('pray_fire').props.front === 'hearth'), by('pray_fire'));
  check(`${tag}: the cowherd is a boy with a staff`, by('herd').child && (!at('herd') || by('herd').props.R === 'staff'), by('herd'));
  // a picture of them: the hero a few steps back, looking at the market group
  await E(() => { const P = window.__preview; P.setView('follow'); const h = P.hero._h; const w = h.walkers(); if (!w.length) return; const c = w[0].group ? w[0].group.centre : w[0].obj.position; const s = h.state; const d = c.clone().sub(s.pos).setY(0); const L = d.length(); s.pos.addScaledVector(d.normalize(), Math.max(0, L - 6)); s.yaw = s.camYaw = Math.atan2(d.x, d.z); });
  await shot(`${tag}_townsfolk`, 'the townsfolk at their work');
  return list;
}

// mission people of many parts, and a talk
async function scene(P, tag) {
  const { E, frames, waitFor, shot } = P;
  step(`${tag}: a scene of many parts`);
  // (the fighter's blows do not wear the hero down in the test)
  // (the scene away from the townsfolk: the hero turns his back on them and walks 12 m on)
  await E(() => { const P = window.__preview; const g = P.game._game; if (g.heat && g.heat.clear) g.heat.clear(true); g.sys.hpFloor = 60; P.setView('follow');
    const h = P.hero._h, s = h.state; const w = h.walkers(); const c = w.length ? w[0].obj.position : s.pos; const d = s.pos.clone().sub(c).setY(0); if (d.lengthSq() < 0.01) d.set(0, 0, 1); d.normalize();
    const q = h.freeSpot(s.pos.clone().addScaledVector(d, 12), 6, 0.6); s.pos.copy(q); s.yaw = s.camYaw = Math.atan2(d.x, d.z); });
  await frames(4);
  const ids = await E((sc) => { const A = window.__preview.game.acting; return sc.map(([m, task, ahead, side]) => A.spawn(m, { task, ahead, side })); }, SCENE);
  const ready = await waitFor(`${tag}: everyone of the scene is in (bodies, horses, chariots, animals)`, (ids) => { const A = window.__preview.game.acting; const r = ids.map((id) => A.ready(id)); return { ok: r.every(Boolean), r }; }, ids, 150000);
  void ready; await frames(20);
  const ppl = await E((ids) => ids.map((id) => window.__preview.game.acting.person(id)), ids);
  const by = (m) => ppl.find((p) => p && p.model === m) || {};
  check(`${tag}: a fighter holds one sword and stands his guard`, by('soldier').act === 'fight' && by('soldier').hands[0] === 'sword', by('soldier'));
  check(`${tag}: a guard holds his spear upright`, by('guard_night').act === 'spear_guard' && by('guard_night').props.R === 'spear', by('guard_night'));
  check(`${tag}: an archer holds his bow`, by('archer').act === 'hold_bow' && by('archer').props.L === 'bow', by('archer'));
  check(`${tag}: a drummer drums`, by('drummer').act === 'drum' && by('drummer').props.front === 'drum', by('drummer'));
  check(`${tag}: a smith set to work hammers at his anvil`, by('smith').act === 'hammer' && by('smith').props.R === 'hammer' && by('smith').props.front === 'anvil', by('smith'));
  check(`${tag}: a mourner grieves, head down`, by('mourning_citizens_x40').act === 'mourn', by('mourning_citizens_x40'));
  check(`${tag}: a captive kneels bound (lower than standing)`, by('captive_kings_group').act === 'bound' && by('captive_kings_group').rootY < by('archer').rootY - 0.3, { captive: by('captive_kings_group'), archer: by('archer').rootY });
  check(`${tag}: a sleeper lies down`, by('sleeping_soldiers_x30').act === 'sleep' && by('sleeping_soldiers_x30').lying, by('sleeping_soldiers_x30'));
  check(`${tag}: a horseman sits a horse (astride, his spear in hand)`, by('horseman').mount === 'horse' && by('horseman').horse && by('horseman').act === 'ride' && by('horseman').props.R === 'spear', by('horseman'));
  check(`${tag}: a chariot warrior stands in his car with his bow`, by('warrior_chariot').mount === 'chariot' && by('warrior_chariot').lift > 0.6 && by('warrior_chariot').props.L === 'bow', by('warrior_chariot'));
  check(`${tag}: a herd is cattle, not a man`, by('herd_x40').animal === 'cow' && by('herd_x40').animalLoaded, by('herd_x40'));
  await shot(`${tag}_scene`, 'a fighter, a guard, an archer, a drummer, a smith, a mourner, a captive, a sleeper, a rider, a chariot, a herd');

  // ---- the talk: the speaker's gesture by his line; those near turn to him
  step(`${tag}: talk`);
  const g1 = await E(() => window.__preview.game.acting.say('act_archer', 'Look! There, on the hill.', 'urgent'));
  await frames(8);
  let sp = await E(() => window.__preview.game.acting.person('act_archer'));
  const near = await E(() => window.__preview.game.acting.person('act_drummer'));
  check(`${tag}: "Look! There..." makes the speaker point`, g1 === 'point' && sp.act === 'point' && sp.why === 'line', { g1, sp });
  check(`${tag}: a listener near by turns to the speaker`, near && (Math.abs(near.head) > 0.05 || near.faceTarget), near);
  await shot(`${tag}_talk_point`, 'the archer points; the others turn to him');
  const moods = await E(() => { const A = window.__preview.game.acting; return {
    sad: A.say('act_smith', 'My son did not come home.', 'sad'), angry: A.say('act_smith', 'You dare come here?', 'angry'), give: A.say('act_smith', 'Take it. It is yours.', 'calm'),
    bless: A.say('act_smith', 'Take my blessing, child.', 'calm'), kneel: A.say('act_smith', '(He kneels in the dust.)', 'sad'), anim: A.say('act_smith', 'Go now.', 'calm', 'beckon') }; });
  check(`${tag}: the gesture follows the line: sad, angry, give, bless, a stage direction, a line's own anim`, moods.sad === 'sad' && moods.angry === 'angry' && moods.give === 'give' && moods.bless === 'bless' && moods.kneel === 'kneel' && moods.anim === 'beckon', moods);
  const hero = await E(() => { const A = window.__preview.game.acting; A.say('hero', 'Welcome, friends.', 'calm'); const h = window.__preview.hero._h; return h.gesture ? h.gesture.kind : null; });
  check(`${tag}: the hero's own line moves his hands too`, hero === 'act_namaste', hero);

  // ---- the perform action (as a mission file runs it)
  step(`${tag}: perform`);
  const pf = await E(() => { const g = window.__preview.game._game; return { hub: g.hub.npcs.perform('act_archer', 'kneel', { seconds: 30, target: 'hero' }), bad: g.hub.npcs.perform('act_archer', 'fly', {}) }; });
  await frames(20);
  sp = await E(() => window.__preview.game.acting.person('act_archer'));
  check(`${tag}: perform: the archer kneels facing the hero (an unknown act is refused)`, pf.hub && !pf.bad && sp.act === 'kneel' && sp.why === 'perform' && sp.rootY < -0.2, { pf, sp });
  await E(() => window.__preview.game.acting.perform('act_soldier', 'weep', { seconds: 0.5 }));
  const back = await waitFor(`${tag}: a perform for seconds ends and he takes up his task again`, () => { const p = window.__preview.game.acting.person('act_soldier'); return { ok: p.act === 'fight', p }; }, null, 90000);
  if (back && back.ok) check(`${tag}: a perform for seconds ends and he takes up his task again`, true);
  await shot(`${tag}_perform`, 'the archer kneels (perform)');

  // ---- which way the back bends: a bow, a weeping man, one who touches an elder's feet lean forward (they leant backwards
  // from the first day: the sign in body.js applyPose), one who is afraid leans back; and nobody's feet are in the ground
  step(`${tag}: backs`);
  const bid = await E(() => window.__preview.game.acting.spawn('townsman_old', { ahead: 6, side: -5, id: 'act_back' })); await waitFor(`${tag}: he is in`, (id) => ({ ok: window.__preview.game.acting.ready(id) }), bid, 150000);
  const lean = async (act) => { if (act) await E(({ id, act }) => window.__preview.game.acting.perform(id, act, { seconds: 90 }), { id: bid, act }); await frames(16); return E((id) => { const g = window.__preview.game._game, n = g.npcs.get(id), B = n.rig.bones, o = n.obj, V = o.position.constructor; o.updateMatrixWorld(true);
    const at = (k) => o.worldToLocal(B[k].getWorldPosition(new V())), h = o.getWorldPosition(new V()); return { lean: +(at('DEF-spine.006').z - at('DEF-spine.001').z).toFixed(3), feet: +Math.min(...['L', 'R'].map((s) => B['DEF-foot.' + s].getWorldPosition(new V()).y - n.pos.y)).toFixed(3), y: +(h.y - n.pos.y).toFixed(3) }; }, bid); };
  const straight = await lean(null), backs = {}; for (const act of ['bow_head', 'touch_feet', 'weep', 'cower', 'pray', 'hammer', 'tend', 'afraid']) backs[act] = await lean(act);
  check(`${tag}: who bows, weeps, prays, works or touches feet leans forward; who is afraid leans back`, Object.entries(backs).every(([k, v]) => (k === 'afraid' ? v.lean < straight.lean - 0.02 : v.lean > straight.lean + (k === 'touch_feet' ? 0.3 : 0.08))), { straight, backs });
  check(`${tag}: nobody's feet are in the ground`, Object.values(backs).every((v) => v.feet > -0.08), backs);
  await E((id) => window.__preview.game.acting.perform(id, 'stand', { seconds: 0.1 }), bid);

  // ---- spacing: no body in a body. Two put on one spot step apart for a talk; a handing over closes to a reach; an
  // embrace is a marked contact (n.contact) that the separation of bodies leaves alone
  step(`${tag}: spacing`);
  const sp2 = await E(() => {
    const A = window.__preview.game.acting, g = window.__preview.game._game;
    const a = A.spawn('townsman', { ahead: 5, side: 4, id: 'act_pair_a' }), b = A.spawn('townsman_old', { ahead: 5, side: 4, id: 'act_pair_b' });
    const na = g.npcs.get(a), nb = g.npcs.get(b); nb.pos.copy(na.pos).add(new na.pos.constructor(0.3, 0, 0)); nb.obj.position.copy(nb.pos);
    return [a, b];
  });
  await waitFor(`${tag}: the pair is in`, (ids) => ({ ok: ids.every((id) => window.__preview.game.acting.ready(id)) }), sp2, 150000);
  await E(() => { const A = window.__preview.game.acting; A.say('act_pair_a', 'Listen to me, old man.', 'calm'); });
  await waitFor(`${tag}: they step apart`, () => { const A = window.__preview.game.acting; const p = A.person('act_pair_a'), q = A.person('act_pair_b'); return { ok: Math.hypot(p.x - q.x, p.z - q.z) >= 0.9 }; }, null, 60000);
  const apart = await E(() => { const A = window.__preview.game.acting; const p = A.person('act_pair_a'), q = A.person('act_pair_b'); return { d: Math.hypot(p.x - q.x, p.z - q.z), contact: p.contact || q.contact }; });
  check(`${tag}: two people on one spot step apart to talk (0.9 m or more, not in each other)`, apart.d >= 0.9 && !apart.contact, apart);
  await E(() => { const A = window.__preview.game.acting; A.perform('act_pair_b', 'give', { target: 'act_pair_a', seconds: 40 }); });
  await waitFor(`${tag}: a reach for the handing over`, () => { const A = window.__preview.game.acting; const p = A.person('act_pair_a'), q = A.person('act_pair_b'); const d = Math.hypot(p.x - q.x, p.z - q.z); return { ok: q.act === 'give' && d < 1.1, d }; }, null, 60000);
  const give = await E(() => { const A = window.__preview.game.acting; const p = A.person('act_pair_a'), q = A.person('act_pair_b'); return { d: Math.hypot(p.x - q.x, p.z - q.z), act: q.act }; });
  check(`${tag}: handing over: about 0.8 m apart (a reach)`, give.act === 'give' && give.d > 0.6 && give.d < 1.1, give);
  await E(() => { const A = window.__preview.game.acting; A.perform('act_pair_b', 'embrace', { target: 'act_pair_a', seconds: 40 }); });
  await waitFor(`${tag}: the embrace closes in`, () => { const A = window.__preview.game.acting; const p = A.person('act_pair_a'), q = A.person('act_pair_b'); return { ok: !!q.contact && Math.hypot(p.x - q.x, p.z - q.z) < 0.7 }; }, null, 60000);
  const hug = await E(() => { const A = window.__preview.game.acting; const p = A.person('act_pair_a'), q = A.person('act_pair_b'); return { d: Math.hypot(p.x - q.x, p.z - q.z), contact: q.contact }; });
  check(`${tag}: an embrace closes in and is marked as a contact (kind, with)`, hug.contact && hug.contact.kind === 'embrace' && hug.contact.with && hug.d < 0.7, hug);
  await shot(`${tag}_embrace`, 'an embrace: a marked contact');
  await E((ids) => { const g = window.__preview.game._game; for (const id of ids) g.despawnNpc(id); }, sp2);
  await E((ids) => { const g = window.__preview.game._game; for (const id of ids) g.despawnNpc(id); g.sys.hpFloor = 0; }, ids);
}

// the beasts of the missions: each its own model (when this build has it), a herd is a herd, a king rides his elephant,
// birds take off, a killed elephant falls and its rider is on foot; no man is drawn in a beast's place
const BEASTS = [['war_elephant_supratika', 9, 0], ['king_old_on_elephant', 9, 0], ['elephant_tribute_line_6', 14, 12], ['vultures_x10', 16, -9], ['jackal_pack_x6', 9, -8], ['chital', 20, 2], ['donkey', 5, 5], ['gharial_group', 5, -4], ['wolf_x3', 8, 8]];
async function beasts(P, tag) {
  const { E, frames, waitFor, shot } = P;
  const sure = async (what, ...a) => { const r = await waitFor(what, ...a); if (r && r.ok) check(what, true); };
  step(`${tag}: the beasts`);
  const ids = await E((sc) => { const P = window.__preview; const A = P.game.acting; P.setView('follow'); return sc.map(([m, ahead, side]) => A.spawn(m, { ahead, side, localId: m === 'chital' ? 'herd' : undefined })); }, BEASTS);
  await waitFor(`${tag}: the beasts are in`, (ids) => { const A = window.__preview.game.acting; const r = ids.map((id) => A.ready(id)); return { ok: r.every(Boolean), r }; }, ids, 300000);
  await frames(12);
  const L = await E((ids) => { const g = window.__preview.game._game; const list = g.world.animals.list; return ids.map((id) => { const n = g.npcs.get(id); return { ...window.__preview.game.acting.person(id), man: !!(n.animalObj && n.rig && n.rig.root.parent), has: n.animalId ? !!(list && list.has(n.animalId)) : null }; }); }, ids);
  // one body of a beast is drawn, its full model or its light one, never both (the mission's beasts, the street's, a
  // rider's horse), and all the animals together need no more than two kinds of material (each is a shader to make)
  const one = await E(async (ids) => {
    const P = window.__preview, g = P.game._game, A = g.world.animals; const bad = [], kinds = new Set(); let seen = 0;
    const look = (o, who) => { const on = [0, 0]; o.traverse((c) => { if (!c.isMesh || !/_LOD[01](_\d+)?$/.test(c.name)) return; for (const m of [].concat(c.material)) kinds.add([m.type, !!m.map, !!m.normalMap, m.alphaTest > 0, m.transparent, m.side].join()); let v = true; for (let p = c; p && p !== o.parent; p = p.parent) if (!p.visible && p !== o) v = false; if (v) on[/_LOD1/.test(c.name) ? 1 : 0]++; }); seen++; if ((on[0] > 0) === (on[1] > 0)) bad.push([who, on]); };
    for (const id of ids) { const n = g.npcs.get(id); if (n.animal) for (const m of n.animal.m) look(m.o, n.model); }
    for (const [k, a] of A.live) look(a.o, 'street ' + a.id + ' ' + k);
    for (const id of ['cow', 'bullock', 'calf', 'goat', 'horse', 'dog', 'chicken']) { const s = await A.need(id); if (s) look(A.take(id).o, 'new ' + id); }
    const rider = A && g.npcs.get(window.__preview.game.acting.spawn('horseman', { ahead: 6, side: 9, id: 'beast_rider' })); for (let i = 0; i < 600 && !(rider.horse); i++) await new Promise((ok) => setTimeout(ok, 100));
    if (rider.horse) look(rider.horse.o, 'the rider\'s horse'); g.despawnNpc(rider.id);
    return { seen, bad, kinds: [...kinds], rider: !!rider.horse };
  }, ids);
  check(`${tag}: one body is drawn for each beast (the full model or the light one, never both)`, one.seen >= 20 && one.rider && !one.bad.length, one);
  check(`${tag}: the animals need no more than two kinds of material`, one.kinds.length <= 2 && !one.kinds.some((k) => /Physical/.test(k)), one.kinds);
  const by = (m) => L.find((x) => x.model === m) || {};
  const b = L.filter((x) => x.animal && x.animal !== 'gharial' && x.has !== false);       // (a page without the model keeps the man: nothing to see here)
  check(`${tag}: every beast plays itself (its own model where the build has it) and no man is drawn with it`, (b.length >= 1 || !by('war_elephant_supratika').has) && b.every((x) => x.herd && x.herd.count && !x.man && (!x.has || x.herd.model === x.animal)), b.map((x) => [x.model, x.animal, x.has, x.herd, x.man]));
  check(`${tag}: a pack, a flock and a line are more than one, and no more than the phone can draw`, ['elephant_tribute_line_6', 'vultures_x10', 'jackal_pack_x6', 'chital', 'wolf_x3'].filter((m) => by(m).has).every((m) => by(m).herd && by(m).herd.count >= 3 && by(m).herd.count <= (tag === 'phone' ? 6 : 10)), b.map((x) => [x.model, x.herd && x.herd.count]));
  const K = by('king_old_on_elephant'), ELE = by('war_elephant_supratika').has;
  if (!ELE) check(`${tag}: no elephant in this page: the old king stands on his feet, he does not sit in the air`, !K.lift && !K.rideOn && K.act !== 'sit', K);
  else check(`${tag}: the old king sits on the back of his elephant, not beside it or in it`, K.mount === 'elephant' && !!K.rideOn && K.act === 'sit' && K.lift > 2.2, K);
  await shot(`${tag}_beasts`, 'war elephant with the old king, a line of work elephants, vultures, jackals, deer, a donkey, gharials');
  await E((id) => { const P = window.__preview, g = P.game._game, h = P.hero._h; const n = g.npcs.get(id); h.state.pos.copy(g.sceneOf(n.pos)); h.state.pos.x += 1.2; }, ids[3]);
  await sure(`${tag}: the birds take off when he walks in among them`, (id) => { const p = window.__preview.game.acting.person(id); return { ok: !!p.herd && p.herd.up >= 3, p: p.herd }; }, ids[3], 120000);
  await shot(`${tag}_birds`, 'the vultures take off');
  if (ELE) await E((id) => { window.__preview.game._game.npcs.get(id).dead = true; }, ids[0]);
  if (ELE) await sure(`${tag}: a killed elephant falls on its side and its rider is on foot`, ([s, k]) => { const A = window.__preview.game.acting; const p = A.person(s), q = A.person(k); return { ok: p.herd.tip > 0.95 && !q.rideOn && !q.mount && q.rootY < 0.6, p: p.herd, q }; }, [ids[0], ids[1]], 120000);
  await E((ids) => { const g = window.__preview.game._game; for (const id of ids) g.despawnNpc(id); }, ids);
}

if (want('desk') || want('phone') || want('beasts')) {
  server = await serve(Number(process.env.PORT || 0));
  browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    if (want('beasts') && !want('desk')) { const P = await open({ viewport: { width: 1280, height: 720 } }); await beasts(P, 'desk'); await P.ctx.close(); }     // the beasts alone (ten minutes less)
    if (want('desk')) {
      step('desktop');
      const P = await open({ viewport: { width: 1280, height: 720 } });
      check('desktop: page loaded', (await P.E(() => window.__preview.errors.length)) === 0, await P.E(() => window.__preview.errors.slice(0, 3)));
      await townsfolk(P, 'desk');
      // Hindi: the names in Devanagari where the hero meets them
      const hi = await P.E(() => { const P = window.__preview; const h = P.hero._h; const g = P.game._game; g.hud.lang = 'hi'; const n = P.hero.goToWalker(0); g.hud.lang = 'en'; return n; });
      check('desk: in Hindi the townsman\'s name is Devanagari', DEV.test(hi || ''), hi);
      await scene(P, 'desk');
      await beasts(P, 'desk');
      await P.ctx.close();
    }
    if (want('phone')) {
      step('phone');
      const ua = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
      const P = await open({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: ua });
      check('phone: page loaded', (await P.E(() => window.__preview.errors.length)) === 0, await P.E(() => window.__preview.errors.slice(0, 3)));
      await townsfolk(P, 'phone');
      await scene(P, 'phone');
      await beasts(P, 'phone');
      const caps = await P.E(() => { const A = window.__preview.game._game.acting; return { ...A.caps, phone: A.phone }; });
      check('phone: the page runs on the phone tier', !!caps.phone, caps);
      check('phone: horses and chariots under people are capped (2 and 1 on the phone tier, 6 and 3 else)', caps.phone ? caps.horse === 2 && caps.chariot === 1 : caps.horse === 6 && caps.chariot === 3, caps);
      await P.ctx.close();
    }
  } catch (e) { R.errors.push(String(e && e.stack || e)); console.error(e); }
  await browser.close(); server.close();
}

const errs = R.errors.filter((e) => !/favicon|ERR_FILE_NOT_FOUND/.test(e));
check('no page errors', errs.length === 0, errs.slice(0, 5));
R.passed = R.checks.filter((c) => c.ok).length; R.failed = R.checks.length - R.passed;
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(R, null, 1));
console.log(`${failed ? 'FAILED' : 'ALL PASSED'}: ${R.passed}/${R.checks.length}`);
process.exit(failed ? 1 : 0);
