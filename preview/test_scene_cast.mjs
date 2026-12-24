// Who speaks in a scene is there (src/game/scene_cast.js): the rule who is fetched.   node preview/test_scene_cast.mjs
import fs from 'node:fs';
import { missing, inScene } from './src/game/scene_cast.js';
import { onlyOnce } from './src/game/comings.js';
import { cast, partOf, pickBody } from './src/game/cast.js';
import { roleOf } from './src/game/acting_rules.js';
import { PLANS } from './src/game/scene_rooms_plan.js';
let bad = 0; const check = (n, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + n); if (!ok) bad++; };
const P = (id, x, z, post) => ({ id, pos: { x, y: 0, z }, post: post && { x: post[0], y: 0, z: post[1] } }), H = { x: 0, y: 0, z: 0 };
const ids = (l) => missing(l, H).map((p) => p.id).join(',');
check('Vidura, still at his house 162 m away, comes to the king', ids([P('king', 2, 3), P('vidura', 100, -128)]) === 'vidura');
check('a wide scene in the arena stays as it is', ids([P('kripa', 20, 0), P('arjuna', 87, 0), P('karna', -65, 10)]) === '');
check('all far away: the scene plays over there', ids([P('a', 900, 0), P('b', 905, 0)]) === '');
check('the one on his round comes back to his post', ids([P('king', 2, 3), P('duryodhana', 0, 17, [0, 2])]) === 'duryodhana');
check('the one on his round who stands at his post stays', ids([P('duryodhana', 0, 3, [0, 2])]) === '');
check('alone on his round: he comes back too', ids([P('duryodhana', 0, 17, [0, 2])]) === 'duryodhana');
{
  const all = { npc_karna: { id: 'karna' }, karna: null, npc_x_young_groom: { id: 'groom' }, npc_bhishma: { id: 'bhishma', arrowBed: {} } }; all.karna = all.npc_karna; const who = (l) => inScene(l, (id) => all[id] || null).map((n) => n.id).join(',');
  check('one the storyteller tells of and shows belongs to the scene, once', who([{ speaker: 'narrator', view: 'karna' }, { speaker: 'npc_karna' }, { speaker: 'p_bhanu' }]) === 'karna');
  check('a thing or a place that is shown is nobody, nor is one who lies on his arrows moved', who([{ speaker: 'narrator', view: 'obj_wheel' }, { speaker: 'narrator' }, { speaker: 'narrator', view: 'npc_bhishma' }]) === '');
}
// brought again by a later stage (comings.js onlyOnce): the one the player has just followed there is never lifted before his
// eyes, he goes the last steps on foot; after Retry, or far from the player, he is set at the place
{
  const v = (x, z) => ({ x, z, clone() { return v(x, z); } }), at = v(0, 0);
  const again = (n, hero = v(20, 0), req = {}) => { const g = { npcs: new Map(n ? [['e1', { id: 'e1', npcId: 'npc_s_guard', localId: 'captain', at: 'loc_square', yaw: 1, ...n }]] : []), heroF0: () => hero, despawnNpc(id) { this.npcs.delete(id); } };
    const p = onlyOnce(g, { npcId: 'npc_s_guard', localId: 'captain', location: 'loc_fire', ...req }, at); return { p, left: g.npcs.size }; };
  let r = again({ pos: v(9, 0), ledTo: 'loc_fire' }); check('followed to the fire: he stays where he stands and walks on, once', r.p && r.p.x === 9 && r.p.walkOn && r.p.yaw === 1 && r.left === 0);
  r = again({ pos: v(55, 0), ledTo: 'loc_fire' }); check('still on his way in the player\'s sight: he walks, he is not set down', r.p && r.p.x === 55 && r.p.walkOn);
  r = again({ pos: v(300, 0), ledTo: 'loc_fire' }); check('far from both (the way was skipped): he is set at the fire, once', !r.p && r.left === 0);
  r = again(null); check('after Retry he is not there: he is set at the fire', !r.p);
  r = again({ pos: v(5, 0) }); check('a guard nobody followed is another man: he stays, too', !r.p && r.left === 1);
  r = again({ npcId: 'npc_o_ashu', pos: v(6, 0) }, undefined, { npcId: 'npc_o_ashu' }); check('one with a name who only stood near takes his new spot (the start line of a race)', !r.p && r.left === 0);
}
// nobody who is to walk to a place in a stage is brought to that place when it begins (but the ones who are fetched: fetch_m)
{
  // on purpose: into the boat it is a few steps at the place itself, the maids go to the river first and come back;
  // to be looked at by who keeps those chapters: the Sainik of ch16 begins where his walk ends
  const KNOWN = ['ch16_water_for_the_womens_tents/river/back_up'];
  const D = new URL('../game/missions/', import.meta.url); let ways = 0; const wrong = [];
  for (const f of fs.readdirSync(D)) if (f.endsWith('.json')) { const m = JSON.parse(fs.readFileSync(new URL(f, D), 'utf8'));
    for (const s of m.stages || []) for (const e of s.on_enter || []) if (e.do === 'spawn_npc' && e.location) {
      const me = (t) => t === e.npc || t === e.id || t === 'obj_' + e.id;
      for (const o of s.objectives || []) if ((o.type === 'follow' || o.type === 'escort') && me(o.target)) { ways++; if (o.location === e.location && !(o.params && o.params.fetch_m)) wrong.push(`${m.id}/${s.id}/${o.id}`); }
      for (const t of s.on_enter) if (t.do === 'set_npc_task' && t.task === 'walk_to' && t.id === e.id) { ways++; if (t.location === e.location) wrong.push(`${m.id}/${s.id}: ${e.id} walks`); }
    } }
  for (const k of KNOWN) { const i = wrong.indexOf(k); if (i < 0) wrong.push(`${k} is no longer so: take it off the list`); else wrong.splice(i, 1); }
  check(`nobody is brought to the end of his own walk (${ways} walks) ${wrong.join(', ')}`, ways > 50 && !wrong.length);
  // who is led comes to the player when the goal begins.  If the player stands at the end of that way then, and first has to go
  // somewhere else, the way is done before it is gone (ch13 the_veil: the chase after it began 814 m off): params.after
  let led = 0; const early = [], place = (o) => o.location || (/^loc_/.test(o.target || '') ? o.target : null);
  for (const f of fs.readdirSync(D)) if (f.endsWith('.json')) { const m = JSON.parse(fs.readFileSync(new URL(f, D), 'utf8'));
    for (const s of m.stages || []) for (const p of (m.stages || []).filter((x) => x.next === s.id)) {
      const end = (p.objectives || []).filter((o) => !o.optional).map(place).filter(Boolean).pop();
      (s.objectives || []).forEach((o, i) => { if (o.type !== 'escort' || !o.location || !i) return; led++;
        if (end === o.location && !(o.params && o.params.after) && s.objectives.slice(0, i).some((x) => !x.optional && place(x) && place(x) !== o.location)) early.push(`${m.id}/${s.id}/${o.id}`); });
    } }
  check(`no way with somebody is done before it is gone (${led} looked at) ${early.join(', ')}`, led > 20 && !early.length);
}
// at a goal or a scene under a roof no animal walks after him, nor a rider's horse: the horses led to the royal stables followed
// Bhanu on into the king's hall and stood round Duryodhana (ch08_the_kamboja_horses).  Every way through every mission is gone
{
  const G = new URL('../game/', import.meta.url), D = new URL('missions/', G), rooms = new Set(JSON.parse(fs.readFileSync(new URL('world/locations.json', G), 'utf8')).locations.filter((l) => PLANS[l.set]).map((l) => l.id));
  const wrong = new Set(); let looked = 0; const places = new Set();
  for (const f of fs.readdirSync(D)) if (f.endsWith('.json')) { const m = JSON.parse(fs.readFileSync(new URL(f, D), 'utf8')), of = new Map((m.stages || []).map((s) => [s.id, s])), been = new Set();
    const nexts = (n) => (typeof n === 'string' ? [n] : (n || []).map((x) => x.goto)).filter((x) => of.has(x));
    // (who is there: id -> its beast and whether it follows; where he stands: the last place he had to go to)
    const go = (id, folk, at) => {
      const key = id + '|' + at + '|' + JSON.stringify([...folk].filter(([, b]) => b.with)); if (been.has(key)) return; been.add(key);
      const s = of.get(id), me = (x, k, b) => x === k || x === b.npc || x === 'obj_' + k; folk = new Map([...folk].map(([k, b]) => [k, { ...b }]));
      const act = (a) => { if (a.do === 'spawn_npc') { const r = roleOf(a.model, a.id, a.npc); folk.set(a.id, { npc: a.npc, beast: r.animal || r.mount, with: a.task === 'follow_player' }); }
        for (const [k, b] of folk) if (me(a.id, k, b)) { if (a.do === 'despawn') folk.delete(k); if (a.do === 'set_npc_task') b.with = a.task === 'follow_player'; } };
      (s.on_enter || []).forEach(act);
      for (const o of s.objectives || []) { if (o.optional) continue; const p = o.location || (/^loc_/.test(o.target || '') ? o.target : null); if (p) at = p;
        if (!rooms.has(at)) continue; looked++; places.add(at);
        for (const [k, b] of folk) if (b.beast && (b.with || (o.type === 'escort' && me(o.target, k, b)))) wrong.add(`${m.id}/${id}/${o.id}: ${k} (${b.beast}) in ${at}`); }
      (s.on_exit || []).forEach(act); for (const n of nexts(s.next)) go(n, folk, at);
    };
    if (of.size) go(m.start_stage || m.stages[0].id, new Map(), m.giver && m.giver.location); }
  check(`no animal walks after him under a roof (${looked} goals in ${places.size} rooms) ${[...wrong].join(', ')}`, looked > 150 && !wrong.size);
}
// whom he must bring something to stands at his place: he does not walk after him (Karna and Shalya came on foot behind the
// reserve chariot instead of standing at their duel); and who has left the story does not stay (Krishna stood in the ring of
// the three who swear the night attack)
{
  const D = new URL('../game/missions/', import.meta.url), J = (id) => JSON.parse(fs.readFileSync(new URL(id + '.json', D), 'utf8')), wrong = []; let looked = 0;
  for (const f of fs.readdirSync(D)) if (f.endsWith('.json')) { const m = J(f.slice(0, -5)), task = {};
    for (const s of m.stages || []) { for (const a of s.on_enter || []) { if (a.do === 'spawn_npc') task[a.id] = a.task; if (a.do === 'set_npc_task') task[a.id] = a.task; }
      for (const o of s.objectives || []) if (o.type === 'deliver' && o.location) { looked++; if (task[(o.params && o.params.deliver_to) || o.target] === 'follow_player') wrong.push(`${m.id}/${s.id}/${o.id}`); } } }
  const REST = 'ch15_the_needles_eye/sunset/resupply', i = wrong.indexOf(REST); if (i >= 0) wrong.splice(i, 1);      // (Karna drives beside him there: not looked at yet)
  check(`nobody he must bring something to walks after him (${looked} looked at) ${wrong.join(', ')}`, looked > 40 && !wrong.length);
  const m = J('ch16_the_search_at_the_lake_k'), there = new Set(); for (const s of m.stages) { for (const a of s.on_enter || []) { if (a.do === 'spawn_npc') there.add(a.id); if (a.do === 'despawn') there.delete(a.id); } if (s.id === 'friend') break; }
  check('no Pandava is there when the night attack is sworn', there.has('ashvatthama') && !['yudhishthira', 'bhima', 'arjuna', 'krishna', 'balarama'].some((x) => there.has(x)));
}
// three people of one kind side by side wear three bodies (doc 21 G5): at least three ordinary bodies suit each common word
{
  const J = (f) => JSON.parse(fs.readFileSync(new URL('../game/characters/' + f, import.meta.url), 'utf8')), B = J('bodies.json'), R = J('roster.json');
  const alike = (bodies, word) => { cast.set({ bodies }, R, { characters: [...bodies, ...R.characters] }); for (let t = 0; t < 100; t++) { const near = new Map(); for (let i = 0; i < 3; i++) { const b = pickBody(partOf({ model: word, localId: `v${t}` }), `|${word}|v${t}|e${i}`, near); near.set(b.id, (near.get(b.id) || 0) + 1); } if (near.size < 3) return true; } return false; };
  const words = ['villager', 'citizen', 'townsman', 'crowd_festival', 'guard', 'palace_guard', 'soldier', 'archer', 'horseman_group', 'herder', 'cowherd', 'servant', 'attendant', 'groom', 'cart_driver', 'bandit', 'maid'], two = words.filter((w) => alike(B.bodies, w));
  check(`three of a kind side by side wear three bodies ${two.join(', ')}`, !two.length);
  check('and with two bodies for a villager this check fails', alike(B.bodies.filter((b) => !/villager/.test(b.suits) || /farmer|townsman/.test(b.id)), 'villager'));
}
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
