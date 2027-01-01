// What the missions of chapters 3 to 7 need for a new player, without a browser (P9 "Play it", second part):
//   the guard      he who watches a goal leaves its way in free for more than half of the time, and nobody stands on a small goal for good
//   the metres     a race and a drive tell the metres of the road, not those through the walls
//   the tracks     who reads tracks sees no mark far off
//   the rival      with one other team on the road he stays in the picture
//   the waits      no wait of these chapters is only standing still
//   the ferry      nothing that stands on the ground stands in the river
import fs from 'node:fs';
import { roadLeft, ON_THE_ROAD } from './src/ui/way_point.js';
import { outOfHisWay } from './src/game/guard_look.js';
import { wetAt, IN_WATER } from './src/game/wet_place.js';
let bad = 0, n = 0; const ok = (c, t, x) => { n++; if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + t + (x !== undefined && x !== '' ? ` (${x})` : '')); };
const dir = new URL('../game/missions/', import.meta.url), all = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(new URL(f, dir)))), mine = all.filter((m) => /^ch0[3-7]_(?!deed_captive|prep_(gate|hill|snataka))/.test(m.id));
const src = (f) => fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8'), goals = (list) => list.flatMap((m) => m.stages.flatMap((s) => s.objectives.map((o) => ({ m, s, o, p: o.params || {} }))));

{ // four looks, a quarter turn aside and back: how many of them see the player who comes straight on
  const sees = (base, back) => [0, 1, 0, -1].filter((k) => { const d = base + k * Math.PI / 2 - back; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 1.05; }).length;
  let worst = 0, was = 0; for (let i = 0; i < 72; i++) { const back = i * Math.PI / 36, base = 0.7; worst = Math.max(worst, sees(outOfHisWay(base, back), back)); was = Math.max(was, sees(base, back)); }
  ok(worst <= 1 && was >= 2, 'a guard at a door looks along the wall: one of his four looks falls on the way', `${worst} of 4, before ${was}`);
  ok(/outOfHisWay\(centre/.test(src('game/game.js')) && /stand_guard\|work/.test(src('game/game.js')), 'the game sets its guards so, and those at their work too'); }
{ const A = all.find((m) => m.id === 'ch02_race_for_anga'), G = A.stages.flatMap((s) => s.objectives).filter((o) => o.type === 'reach_unseen');
  ok(G.length === 2 && G.every((o) => o.params.comes_and_goes && o.params.watchers.length === 1), 'the stable of the Gandhara men: the groom goes away and comes back, the other one sleeps'); }
{ const km = (x, y) => ({ x: x / 1000, y: y / 1000 }), L = [km(0, 0), km(-190, 0), km(-190, 474), km(0, 474)], q = roadLeft(km(3, 2), L, km(0, 474));
  ok(q && Math.abs(q - 854) < 12, 'the metres of the race are those of the road', Math.round(q)); ok(roadLeft(km(-190, 400), L, km(0, 474)) < 270, 'and they grow fewer on the way'); ok(roadLeft(km(300, 0), L, km(0, 474)) === null && roadLeft(km(0, 0), L, km(900, 900)) === null, 'off the road, or to another place: as the crow flies');
  ok(ON_THE_ROAD.test('race') && ON_THE_ROAD.test('drive_chariot') && !ON_THE_ROAD.test('go_to'), 'for who drives'); }
ok(/reads = o\.def\.type === 'minigame' && o\.def\.minigame === 'tracking'/.test(src('game/mission.js')), 'who reads tracks sees no mark far off');
{ const R = goals(all).filter((g) => g.o.type === 'race' && ((g.p.rivals || []).length === 1 || (!g.p.rivals && /^npc_/.test(g.o.target || ''))) && g.p.vehicle && /^ch0[1-7]/.test(g.m.id)), L = R.filter((g) => !g.p.rival_near).map((g) => `${g.m.id}/${g.o.id}`); ok(!L.length, 'one other team on the road: it stays in the picture', L.join(' ')); }
{ const DOES = ['hands', 'switch_to', 'horses_spook', 'calm_animals', 'falling_branches', 'fire_front', 'comes_and_goes', 'stay_hidden', 'sparks', 'hold_button_s', 'press', 'stampede'];
  const L = goals(mine).filter((g) => g.o.type === 'wait' && !DOES.some((k) => g.p[k]) && Number(g.p.seconds || g.o.time_limit_s || 0) > 8).map((g) => `${g.m.id}/${g.o.id} ${g.p.seconds || g.o.time_limit_s}s`); ok(!L.length, 'chapters 3 to 7: no wait of more than 8 seconds is only standing still', L.join(' ')); }
{ const rough = goals(mine).map((g) => g.o.hud.hi).filter((h) => /(?:^| )(?:जाओ|करो|पकड़ो|बचो|बताओ|दौड़ो|देखो|चलो|ढूँढो|रोको|छिपो|लाओ|रखो|लो|सुनो|भागो|रहो)(?=$|[ ।!?.,:(])/.test(h)); ok(!rough.length, 'chapters 3 to 7: the Hindi goals speak to him with respect, like those before', rough.join(' | ')); }
{ const y = (x) => (x > 9 ? -2 : 0.5); ok(wetAt(y, -0.3, 11.8, 0, 1.3, 0.1) && !wetAt(y, -0.3, 4, 0, 1.3, 0.1) && !wetAt(y, undefined, 11.8, 0), 'the ferry: a cart is not set down in the river'); const S = src('game/scene_places.js');
  ok(['chariot(x, z', 'beast(kind', 'thing(name', 'seat(x, z'].every((k) => { const i = S.indexOf('  ' + k); return i > 0 && S.slice(i, i + 330).includes('this.wet('); }), 'the ferry: nor a beast, a jar or a man'); ok(IN_WATER.test('wash') && !IN_WATER.test('tend'), 'who washes stands in it'); }
{ const G = src('game/game.js'), b = G.slice(G.indexOf('  nearestTalkable('), G.indexOf('  droppedNear()')); ok(/fight && !want/.test(b) && /game\.fightNear\(\)\) return null/.test(src('game/player/social.js')), 'no Talk button beside Strike while one who fights him is near'); ok(/heroHp = Math\.max\(this\.sys\.heroHp, BREATH_HP\)/.test(G) && Number((/const BREATH_HP = (\d+)/.exec(G) || [])[1]) >= 50, 'at a checkpoint he gets his breath: no fight begins with a third of his strength'); }
{ const S = src('game/systems.js'), b = S.slice(S.indexOf('  markOf(d, placed)'), S.indexOf('  come(d, mine, m)')); ok(/!\(this\.eyesOn && g\.simT - this\.eyesOn\.t > EYES_S\)/.test(b) && /!\(lone \|\| by\)/.test(b), 'a thing to pick up that he has not found after a while gets the mark, also at a goal with a place'); }
ok(/const show = !\(n\.tac && n\.tac\.warn\)/.test(src('game/game.js')), 'no name lies under the sign of a coming blow');
{ const T = src('game/settled.js'), b = T.slice(T.indexOf('  fits(x, L)'), T.indexOf('  // the player\'s own chariot')), m = T.slice(T.indexOf('  move(x, L)')); ok(/this\.open\(x\.pos, PICK_M, this\.thing\(x\)\)/.test(b) && /moveThing\(p, to\)/.test(m), 'the axle pin and its light lie together: a thing is not in its own way'); }
{ const P = src('game/prop_plain.js'), rules = [...P.slice(P.indexOf('const RULES'), P.indexOf('const ANIMALS')).matchAll(/\[(\/(?:[^\/\\]|\\.)+\/), (?:'(\w+)'|null)/g)].map((m) => [new RegExp(m[1].slice(1, -1)), m[2]]), un = [], lac = rules.find(([r]) => r.test('lac_cakes'));
  for (const m of all) for (const s of m.stages || []) for (const o of s.objectives || []) { const l = (o.params || {}).trail_look; if (l && !rules.some(([r]) => r.test(l))) un.push(`${m.id}/${o.id}: ${l}`); }
  ok(!un.length && lac && lac[1] === 'lac', 'what lies along a trail looks like what the goal says (red lac, straw), not like a pale sack', un.join(', ')); }
{ const H = src('game/player/hero.js'), t = /export function walksOff\(([^)]*)\) (\{.*\})\n/.exec(H), f = t && new Function(...t[1].split(', '), t[2].slice(1, -1)), run = (list) => { const m = {}; return list.some((p) => f(m, p, 0.1)); };
  ok(f && !run([1, 1, 1, 1, 1, 1]) && run([0, 1, 1, 1, 1]) && !run([0, 0.3, 0.3, 0.3, 0.3, 0.3]) && /walksOff\(this\.social\.menu/.test(H), 'the stick shuts an open talk menu: a tap on Talk by mistake does not hold him to the spot'); }
{ const W = src('game/player/weapons.js'), r = /export const POOR = (\/.*?\/);/.exec(W), P = r && new RegExp(r[1].slice(1, -1)); ok(P && P.test('farmer') && !P.test('guard') && !P.test('warrior') && /this\.dress\(P &&/.test(W) && /visible = !poor/.test(W), 'who goes as a farmer carries no shield on his back'); }
{ const L = mine.flatMap((m) => m.stages.flatMap((s) => (s.on_enter || []).filter((a) => a.do === 'set_npc_task' && a.task === 'walk_to' && !a.location && !(a.args && a.args.location) && a.id !== 'patrol').map((a) => `${m.id}/${s.id} ${a.id}`)));
  ok(!L.length, 'nobody is sent off with no place to go to (Bhima stayed in the village while his cart went to the forest)', L.join(', '));
  const C = goals(mine).filter((g) => g.o.type === 'reach_unseen' && g.m.id === 'ch04_the_cart_for_baka'); ok(C.every((g) => Number(g.p.cut_to_m) <= 90), 'Baka\'s hill: the creeping is short');
  const S = goals(mine).filter((g) => g.o.type === 'reach_unseen' && g.p.cut_to_m > 90); ok(!S.length, 'nobody creeps further than 90 m', S.map((g) => `${g.m.id}/${g.o.id} ${g.p.cut_to_m}`).join(', ')); }
{ const M = mine.find((m) => m.id === 'ch04_purochanas_mule_car'), A = src('game/aboard.js');
  ok(goals([M]).filter((g) => g.o.type === 'drive_chariot' && g.p.cargo_counter).every((g) => new RegExp(`^const LOADS = .*\\b${g.p.cargo}: \\[`, 'm').test(A) && [].concat(g.p.passenger || []).includes('purochana')), 'the mule car: the jars and Purochana are seen on it');
  const st = M.stages.find((s) => s.id === 'closed_mouths'), foes = st.on_enter.filter((a) => a.do === 'spawn_npc'); ok(foes.length === 2 && foes.every((a) => a.location !== 'loc_lac_house_yard'), 'the two thugs come from some steps away, not out of the driver\'s own place'); }
{ const L = goals(mine).filter((g) => g.o.type === 'follow' && !g.p.catch_m && g.p.cut_to_m && g.p.lead_m && g.p.cut_to_m - (g.o.radius_m || 0) - g.p.lead_m < 24);
  ok(!L.length, 'who is followed has a way left after the picture goes dark (the buyer of the pins was at his door in six seconds)', L.map((g) => `${g.m.id}/${g.o.id}`).join(', ')); }
{ const L = mine.flatMap((m) => { const t = JSON.stringify(m), ids = [...t.matchAll(/"do":"spawn_(?:npc|prop)","id":"([^"]+)"/g)].map((x) => x[1]); return goals([m]).flatMap((g) => [].concat(g.p.watchers || []).filter((w) => !ids.some((i) => i === w || i.startsWith(w + '_'))).map((w) => `${m.id}/${g.o.id} ${w}`)); });
  ok(!L.length, 'who keeps watch at a goal is there in that mission (a guard who was never there held the long creeping uncut)', L.join(', '));
  const S = goals(mine).filter((g) => g.o.type === 'reach_unseen' && ['contact', 'outside', 'the_yard'].includes(g.s.id)); ok(S.length >= 3 && S.every((g) => g.p.comes_and_goes), 'the guard who stands on the goal itself goes away for a while', S.filter((g) => !g.p.comes_and_goes).map((g) => g.m.id).join(', ')); }
ok(/oneWord = .*\(उस\|उन\)/.test(src('game/goal_say.js')) && /return oneWord\(/.test(src('ui/goal_card.js')), 'the hint in Hindi: उनके पीछे, not उन के पीछे');
{ const S = src('game/systems.js'), m = /const cutFrom = \(m, slow = false\) => m \+ Math\.min\(80, \(slow \? ([\d.]+) : 2\) \* m\)/.exec(S); ok(m && 60 + 60 * m[1] <= 96 && (S.match(/cutFrom\(k\.m, slowly\(k\.d\)\)/g) || []).length === 2, 'who creeps does not creep 103 m: his road is cut sooner'); }
{ const two = []; for (const f of fs.readdirSync(new URL('../game/missions/', import.meta.url))) for (const st of JSON.parse(fs.readFileSync(new URL('../game/missions/' + f, import.meta.url))).stages || []) for (const o of st.objectives || []) { const p = o.params || {}; if (p.hands && p.comes_and_goes) two.push(`${f} ${o.id}`); }
  ok(!two.length, 'never two things at once: the eye under his thumb, and a watcher who comes and goes', two.join(', ')); }
ok(/b\.on\('DialogueLine', \(e\) => this\.speaks\(e\)\)/.test(src('ui/goal_card.js')) && /speaks\(e\) \{/.test(src('ui/goal_card.js')), 'who is spoken to from behind turns to the one who speaks');
ok(/const READ_S = [4-8];/.test(src('game/systems.js')) && /r\.off = r\.read <= 0 \|\| flat\(hero\)\.distanceTo\(r\.at\) > 1\.5/.test(src('game/systems.js')), 'a chase on foot begins when the player runs, or after the time to read it');
{ const M = all.find((m) => m.id === 'ch06_the_half_kingdom'), L = M.stages.find((q) => q.id === 'listen'), at = L.objectives.find((o) => o.id === 'pillar').location; ok(L.on_enter.filter((a) => a.do === 'spawn_npc' && a.location === at).length === 0, 'The Half Kingdom: nobody stands at the pillar she hides behind'); }
console.log(bad ? `test_play_two: ${bad} of ${n} FAILED` : `test_play_two: PASSED (${n} checks)`); process.exit(bad ? 1 : 0);
