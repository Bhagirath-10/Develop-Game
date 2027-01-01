// What the first ninety minutes need, without a browser (P9 "Play it"):
//   the race       a rival with params.rival_near stays in the picture, and still he wins who drives better
//   two ways       "Walk with Drona" is marked where Drona is, not where he goes
//   the talks      no scene of the first missions holds the player longer than half a minute without a verb
import fs from 'node:fs';
import { nearRival, doneOf, sameRoad } from './src/game/race_lane.js';
import { wayPoint, roundAbout, passed } from './src/ui/way_point.js';
import { howOf, say } from './src/game/goal_say.js';
import { tooDeep } from './src/game/player/ridepath.js';
import { TwoWays } from './src/game/two_ways.js';
let bad = 0, n = 0; const ok = (c, t, x) => { n++; if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + t + (x !== undefined ? ` (${x})` : '')); };

// a road of 800 m with a bend, there and back: km as in the game
const road = () => { const p = [[0, 0], [0, 250], [120, 400], [0, 250], [0, 0]].map(([x, y]) => ({ km: { x: x / 1000, y: y / 1000 } })); let len = 0; for (let i = 1; i < p.length; i++) len += Math.hypot(p[i].km.x - p[i - 1].km.x, p[i].km.y - p[i - 1].km.y) * 1000; return { start: p[0].km, path: p.slice(1), route: p.slice(1), len, t: 0 }; };
const at = (r, m) => { let a = r.start; for (const k of r.path) { const b = k.km, d = Math.hypot(b.x - a.x, b.y - a.y) * 1000; if (m <= d) return { x: a.x + (b.x - a.x) * m / d, y: a.y + (b.y - a.y) * m / d }; m -= d; a = b; } return a; };
function race(speed) {          // speed(t): the player's; the rival drives 6.75 m/s as in "Sons of the Reins"
  const r = road(), rv = { id: 'ashu', time: r.len / 6.75 + 2 }; let m = 0, seen = 0, all = 0, back = false, home = null, was = 0;
  while (r.t < 400 && home === null) { r.t += 0.1; m = Math.min(r.len, m + speed(r.t) * 0.1); nearRival(rv, r, at(r, m), 0.1); const s = Math.min(1, r.t / rv.time) * r.len; if (s < was - 0.05) back = true; was = s; all++; if (s - m > -8 && s - m < 45) seen++; if (m >= r.len) home = r.t; }
  return { won: home !== null && !(rv.time < home), seen: seen / all, back, off: Math.abs(doneOf(r, at(r, m)) - m) };
}
{ const K = (x, y) => ({ x: x / 1000, y: y / 1000 }), mk = () => ({ start: K(0, 0), route: [{ km: K(0, 474) }], path: [{ km: K(0, 474) }], len: 474, t: 0, rivals: [{ id: 'ashu', time: 474 / 6.75 + 2 }] }), gold = [K(2, 0), K(-190, 110), K(-190, 474), K(0, 474)];
  const r = mk(), v = 474 / r.rivals[0].time; ok(sameRoad(r, gold) && Math.abs(r.len - 773) < 8 && r.path.length === 3, 'the rival drives the road the map shows the player, not straight through the wall', Math.round(r.len)); ok(Math.abs(r.len / r.rivals[0].time - v) < 0.01 && !sameRoad(r, gold), 'he is as fast as before, and his road is laid once');
  ok(!sameRoad(mk(), [K(2, 0), K(500, 500), K(900, 900)]), 'a line to another place is not his road'); }
for (const v of [3.5, 7]) { const r = road(), rv = { id: 'ashu', time: r.len / 6.75 + 2 }; let m = 0, far = 0; while (r.t < 60) { r.t += 0.1; m += v * 0.1; nearRival(rv, r, at(r, m), 0.1); if (r.t > 20) far = Math.max(far, Math.abs(rv.s - m)); if (m > r.len * 0.6) break; }
  ok(far < 19, `who drives ${v} m/s has him close before him, not a dot behind his own team`, far.toFixed(0) + ' m'); }
{ const L = [[8.9172, 9.5484], [8.9172, 9.5516], [8.916, 9.556], [8.911, 9.556]].map(([x, y]) => ({ x, y })), me = { x: 8.9153, y: 9.5506 }, at = L[3];          // (the thumb hung at the back wall of Vidura's house: "7 m", and the arrow into the wall)
  ok(!passed(me, L[1], L[2], 6.9) && passed({ x: 8.9171, y: 9.553 }, L[1], L[2], 6.9) && passed(me, L[1], L[2], 60), 'the corner of the house stays on the line till he is round it');
  ok(roundAbout(me, L, at, 6.9), 'the place is 7 m off behind a wall and its door round the corner: the line stays'); ok(!roundAbout({ x: 8.916, y: 9.556 }, L, at, 5), 'in the door: the line may go');
  const r = fs.readFileSync(new URL('./src/ui/radar.js', import.meta.url), 'utf8'), c = fs.readFileSync(new URL('./src/ui/goal_card.js', import.meta.url), 'utf8'); ok(/crow < ARRIVED_M && !\(this\.route && this\.routeOk && roundAbout/.test(r) && /at\.m > 60 \|\| gpsRound/.test(c), 'the small map and the arrow lead round the wall'); }
{ const L = [{ x: 0, z: 0 }, { x: 0, z: 100 }, { x: 200, z: 100 }], q = wayPoint({ x: 3, y: 0, z: 20 }, L, 28), z = wayPoint({ x: 2, y: 0, z: 90 }, L, 28);
  ok(q && Math.abs(q.x) < 0.1 && Math.abs(q.z - 48) < 0.1, 'the arrow shows the way along the road, not through the wall'); ok(z && Math.abs(z.x - 18) < 0.1 && z.z === 100, 'and round the corner as he comes to it'); ok(!wayPoint({ x: 90, y: 0, z: 0 }, L, 28), 'far from the road it says nothing'); }
ok(howOf({ id: 'p', type: 'collect', count: 1, params: { drift: { from: 'x' } } }, {}) === 'take_swim' && /Swim/.test(say('en', 'take_swim')), 'what floats down the river he is told to swim to');
{ const h = (params) => howOf({ id: 'r', type: 'race', params }, { onFoot: false, mounted: true }); ok(h({ rivals: ['a'] }) === 'race_to' && !/ring/.test(say('en', 'race_to')), 'a race to one place speaks of no gold rings'); const c = (o) => howOf({ id: 'c', type: 'collect', count: 3, params: {} }, o); ok(c({ driving: true, seat: true, m: 5 }) === 'take_off' && c({ driving: true, m: 5 }) === 'take_more' && c({ driving: true, seat: true, m: 90 }) === 'drive_to', 'on the cart beside the iron he is told to get off; on his feet he is not'); ok(h({ laps: 3, turning_post: 'loc_x' }) === 'race' && h({ checkpoints: ['loc_a'] }) === 'race', 'one with marks does'); }
{ const T = fs.readFileSync(new URL('./src/game/player/tactics.js', import.meta.url), 'utf8'), m = /const BOAR = \{[^}]*light: (\d+), heavy: (\d+)/.exec(T); ok(m && +m[1] >= 10 && +m[2] >= 20 && /boar\/\.test/.test(T), 'the boar of the first hunt is felt', m && m[2]); }
{ const I = 'ch01_ekalavya ch01_iron_for_the_smith ch02_sons_of_the_reins ch01_teacher_in_the_river ch01_raising_the_arena ch02_crowd_guard ch02_karnas_challenge ch02_race_for_anga ch02_the_dice_hall ch03_wheels_for_the_levy ch03_march_of_the_levy ch03_karnas_charge ch03_the_second_assault'.split(' '), rough = [];
  for (const f of I) for (const s of JSON.parse(fs.readFileSync(new URL(`../game/missions/${f}.json`, import.meta.url))).stages) for (const o of s.objectives) if (/(उत्तर दो|सुनो|खोजो|रहो|लो|करो|देखो|पकड़ो|उठाओ|लाओ|बताओ|जाओ|चलाओ|घुसो|माँगो|जाँचो|तोड़ो|ख़रीदो)[।!:, ]*( |$)/.test((o.hud.hi || ''))) rough.push(o.id + ': ' + o.hud.hi);
  ok(!rough.length, 'the Hindi goals all speak to him alike, with respect', rough.join(' | ')); }
{ const H = (ox) => ({ moves: { waterDepth: (p) => p.d }, game: { sys: { ox } } }), t = (ox, d, n, horse) => tooDeep(H(ox), { d }, { d: n }, horse); ok(t(true, 0.6, 0.5) && !t(true, 0.4, 0.3) && !t(true, 0.7, 0.8), 'the bullock cart does not drive out into the river, and gets out of it'); ok(!t(null, 0.6, 0.5) && t(null, 1, 0.8) && !t(true, 0.6, 0.5, true), 'a chariot and a horse ford as before'); }
{ const a = race(() => 7.2), b = race(() => 5), c = race((t) => (t > 20 && t < 32 ? 0 : 7.2)), d = race(() => 9.5), e = race(() => 6.3);
  ok(a.won && a.seen > 0.85, 'he drives well: the rival is before him or beside him nearly all the way, and he wins', a.seen.toFixed(2)); ok(!e.won && e.seen > 0.8, 'a little too slow: the rival is in view and wins', e.seen.toFixed(2));
  ok(!b.won && b.seen > 0.6, 'much too slow: he loses, but not to one who is out of sight', b.seen.toFixed(2)); ok(c.seen > 0.6, 'he stands for twelve seconds: the rival does not run off for good', c.seen.toFixed(2)); ok(d.won, 'he flies: he wins'); ok(![a, b, c, d, e].some((x) => x.back), 'the rival never drives backwards'); ok(a.off < 1, 'the road there and back on one line: his metres are counted right', a.off.toFixed(1)); }

{ const s = { g: { heroF0: () => ({ x: 0, z: 0 }), onGround: (p) => p, kmToF0: (k) => k }, ctx: { resolveLocation: () => ({ x: 0, z: 104 }) }, entities: () => [{ pos: { x: 3, z: -4, clone() { return this; } } }] }, W = new TwoWays(s);
  ok(Math.round(W.at({ placeId: 'loc_x', def: { type: 'follow', target: 'npc_drona' } }).m) === 5, 'whom to follow is marked himself'); ok(Math.round(W.at({ placeId: 'loc_x', def: { type: 'go_to' } }).m) === 104, 'a place is marked where it is'); }

const read = (t) => Math.max(2, Math.min(8, 1.5 + 0.3 * t.split(/\s+/).length));
for (const f of ['ch01_school_of_arms', 'ch01_ekalavya', 'ch01_iron_for_the_smith', 'ch02_sons_of_the_reins', 'ch01_teacher_in_the_river', 'ch01_raising_the_arena', 'ch02_crowd_guard', 'ch02_karnas_challenge', 'ch02_race_for_anga', 'ch02_the_dice_hall', 'ch03_wheels_for_the_levy', 'ch03_march_of_the_levy', 'ch03_karnas_charge', 'ch03_the_second_assault']) {
  const L = JSON.parse(fs.readFileSync(new URL(`../game/missions/${f}.json`, import.meta.url))).dialogue.filter((d) => d.kind === 'cutscene').map((d) => [d.id, d.lines.reduce((s, l) => s + read(l.text.en), 0)]).sort((a, b) => b[1] - a[1])[0];
  ok(!L || L[1] <= (f === 'ch02_karnas_challenge' ? 32 : 29), `${f}: the longest scene`, L && `${L[0]} ${L[1].toFixed(0)} s`);          // (Karna's father in the arena is the heart of the day: it keeps all its lines)
}
{ // the river: a new player swims inside the ring, too slowly to bring the man home; the hint says how to swim fast, and the time is for a slow thumb
  const R = JSON.parse(fs.readFileSync(new URL('../game/missions/ch01_teacher_in_the_river.json', import.meta.url))).stages.find((s) => s.id === 'panic'), H = R.on_enter.find((a) => a.do === 'show_hint').text, T = R.on_enter.find((a) => a.do === 'start_timer');
  ok(/past the ring/.test(H.en) && /घेरे से बाहर/.test(H.hi) && T.seconds >= 120, 'the river: he is told how to swim fast', [H.en, T.seconds]);
  ok(howOf({ id: 's', type: 'escort', params: { fetch_m: 56 } }, {}) === 'fetch' && say('hi', 'lead', { who: 'उस' }).includes('उसके साथ'), 'who lies far out is reached first; उसके is one word', say('hi', 'fetch', { who: 'उस' }));
  // Drona walks on with the cord while they talk: who listens standing still has time to run after him
  const A = JSON.parse(fs.readFileSync(new URL('../game/missions/ch01_raising_the_arena.json', import.meta.url))).stages.find((s) => s.id === 'measure').objectives[0];
  ok(A.params.lost_after_s >= 18, 'the cord: eighteen seconds to come up with Drona again', A.params.lost_after_s);
  // Karna's charge: he is 45 m ahead and off at once; a new player reads the goal and finds the button first
  const C = JSON.parse(fs.readFileSync(new URL('../game/missions/ch03_karnas_charge.json', import.meta.url))).stages.find((s) => s.id === 'drive_in').objectives[0];
  ok(C.params.lost_after_s >= 20, 'the charge: twenty seconds to come up with Karna', C.params.lost_after_s);
  // the forge: the smith stands there after a Retry too, and he who offers half the gold is seen
  const I = JSON.parse(fs.readFileSync(new URL('../game/missions/ch01_iron_for_the_smith.json', import.meta.url))), F = I.stages.find((s) => s.id === 'forge');
  ok((F.on_enter || []).some((a) => a.do === 'spawn_npc' && a.id === 'smith') && I.dialogue.find((d) => d.id === 'c_offer').show_speaker === true, 'the forge: the smith is there and seen'); }
{ // whom he drives behind waits, 42 m ahead of the 60 allowed, till the player's team goes (30 s at most); his team looks at him as it begins
  const src = fs.readFileSync(new URL('./src/game/systems.js', import.meta.url), 'utf8'), i = src.indexOf('  paceOf(n, base, hero'), body = src.slice(i, src.indexOf('\n  }\n', i) + 4), flat = (v) => ({ x: v.x, z: v.z, distanceTo(o) { return Math.hypot(this.x - o.x, this.z - o.z); } });
  const mk = () => new Function('flat', 'SPEED', 'RIDE_TOP', `return { g: { state: { speed: 0 } }, ${body.trim()} };`)(flat, { run: 4 }, 11), K = () => ({ pos: { x: 45, z: 0 }, starts: { m: 42, left: 30 } }), me = { x: 0, z: 0 };
  const a = mk(), n = K(); let t = 0; while (a.paceOf(n, 7, me, 0.1) === 0 && t < 60) t += 0.1; ok(t > 29 && t < 31, 'Karna stands till the player has read the goal', t.toFixed(1) + ' s');
  const b = mk(), q = K(), at = (x) => ({ x, z: 0 }); b.paceOf(q, 7, me, 0.1); ok(b.paceOf(q, 7, at(-4), 0.1) === 0 && b.paceOf(q, 7, at(-4), 0.1) === 0, 'the game sets his team four metres on: Karna still waits'); let x = -4; for (let k = 0; k < 8; k++) b.paceOf(q, 7, at(x += 0.5), 0.1); ok(b.paceOf(q, 7, at(x), 0.1) > 3 && b.paceOf(q, 7, at(20), 0.1) >= 7, 'and goes as the player goes'); ok(b.paceOf(q, 7, at(-10), 0.1) === 3.5, 'he reins in for one who falls behind');
  { const d = { id: 'f', type: 'follow', target: 'npc_karna', params: { by_chariot: true } }; ok(howOf(d, { driving: true }) === 'follow_drive' && /faster/.test(say('en', 'follow_drive')) && howOf({ ...d, params: {} }, {}) === 'follow', 'behind a chariot he is told to tap Faster'); }
  ok(/if \(front && goal && led\[0\]/.test(src), 'the team he is put on looks at the one he is to follow'); }
{ // a stealth goal far off: the road is cut at once when nobody who must not see him is near
  const src = fs.readFileSync(new URL('./src/game/systems.js', import.meta.url), 'utf8'), l = /\n  watched\(d, hero\) (\{.*\})\n/.exec(src), f = l && new Function('P', 'flat', 'd', 'hero', l[1].slice(1, -1)), at = (x) => ({ x, distanceTo(o) { return Math.abs(this.x - o.x); } });
  const w = (x) => f.call({ entities: () => (x === null ? [] : [{ pos: at(x) }]) }, (d, k) => d.params[k], (p) => p, { params: { watchers: ['a'] } }, at(0)); ok(l && w(600) === false && w(20) === true && w(null) === true && /gone < 60 && this\.watched/.test(src), 'nobody creeps sixty metres over empty ground before the road is cut'); }
console.log(bad ? `FAILED: ${bad} of ${n}` : `PASSED: ${n} checks`); process.exit(bad ? 1 : 0);
