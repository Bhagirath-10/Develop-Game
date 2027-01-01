// "The Spear in the Dice Hall" (docs/design/26-big-missions.md 5.3) without a browser:   node test_dice_hall.mjs
// The throw with Shakuni that nobody wins; the hall whose lamps go out and whose back door opens, by the stage of the mission; and the two
// mission files: every place is on the list and nobody is put into another, a save of the old version goes on, each checkpoint makes again
// whom its goals need, and every way (two of three preparations, two approaches, three answers, seen or not) ends at the school at dawn.
// Each rule is also tried with its repair taken out.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), G = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8')), src = (f) => fs.readFileSync(path.join(HERE, 'src/game', f), 'utf8');
let bad = 0; const check = (what, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more !== '' ? ' (' + more + ')' : ''}`); if (!ok) bad++; };
const P = G('missions/ch02_prep_a_seat_at_the_table.json'), F = G('missions/ch02_the_dice_hall.json'), L = new Map(G('world/locations.json').locations.map((l) => [l.id, l]));

// ---- the throw nobody wins: the heaps as the game lays them (dice.js), a thousand times
const line = src('smallgames/dice.js').split('\n').filter((l) => /const good = |this\.heaps = \(/.test(l)).join('\n');
const heaps = (code, cannot) => { let won = 0; for (let i = 0; i < 1000; i++) { const D = i % 5, r = Math.random, me = {}, g = { mg: { params: cannot ? { cannot_win: true } : {} } }; new Function('D', 'r', 'G', code).call(me, D, r, g); if (me.heaps.some((h) => h.n % 4 === 0 || h.n < 1)) won++; } return won; };
check('with Shakuni no heap goes out in fours', heaps(line, true) === 0, heaps(line, true)); check('  ... and the check fails without it', heaps(line, false) === 1000);
const throwIt = F.stages.flatMap((s) => s.objectives).find((o) => o.id === 'one_throw'); check('his throw asks for that, and the loss is what goes on', throwIt.params.cannot_win === true && !!throwIt.params.lost_flag);

// ---- the hall: shut, open, dark
const body = src('scene_places.js'), a = body.indexOf('const HALL_OPEN'), rule = body.slice(a, body.indexOf('\n}\n', a) + 3).replace('export ', ''), hall = new Function('e12State', rule + 'return diceHall;')({ ears: () => null });
const at = (id, stage) => hall({ runner: { state: 'running', ctx: { stage: { id: stage } } }, def: { id } }), order = F.stages.map((s) => s.id), dark = order.filter((s) => at(F.id, s) === 'dark'), open = order.filter((s) => at(F.id, s) === 'open');
check('the lamps burn until the clap and never again that night', dark.join() === order.slice(order.indexOf('the_dark')).join(), dark.length); check('the back door is open once the bolt is drawn', open.join() === 'the_cook,lift_spear,high_table,the_truth,the_clap' || open.length === 5, open.join(' '));
check('on every other evening and in the preparation the hall is as it was', at(P.id, 'the_wall') === 'shut' && hall({ runner: { state: 'idle' }, def: null }) === 'shut');

// ---- the files
const names = (x) => { const out = []; const go = (v) => { if (typeof v === 'string') { if (/^loc_/.test(v)) out.push(v); } else if (v && typeof v === 'object') Object.values(v).forEach(go); }; go(x); return out; };
for (const m of [P, F]) check(`${m.id}: every place it names is on the list`, names(m).every((l) => L.has(l)), names(m).filter((l) => !L.has(l)).join(' '));
const OLD = ['intro', 'play', 'cheat_runs', 'the_lane', 'return_spear', 'the_watchman'], lost = (m) => OLD.filter((id) => !m.stages.some((s) => s.id === id && s.checkpoint)); check('every checkpoint of the old version is still one (a save made there goes on)', !lost(F).length, lost(F).join(' '));
// what each checkpoint makes by itself: a new start there has nobody from before
const bare = (m) => m.stages.filter((s) => s.checkpoint).flatMap((s) => { const made = (s.on_enter || []).filter((x) => /^spawn_/.test(x.do)).flatMap((x) => [x.id, 'obj_' + x.id, 'obj_' + x.id.replace(/_\d+$/, ''), x.npc]); return (s.objectives || []).filter((o) => /^(npc_|obj_)/.test(o.target || '') && !(o.params || {}).apart_at && !made.includes(o.target)).map((o) => `${s.id}.${o.id}`); });
for (const m of [P, F]) check(`${m.id}: each checkpoint makes again whom its goals are about`, !bare(m).length, bare(m).join(' ')); check('  ... and the check fails without it', bare({ stages: F.stages.map((s) => ({ ...s, on_enter: [] })) }).length > 5);
const M = Math.hypot, near = (s) => { const made = (s.on_enter || []).filter((x) => /^spawn_/.test(x.do) && L.has(x.location)), out = []; made.forEach((x, i) => made.slice(0, i).forEach((y) => { const p = L.get(x.location), q = L.get(y.location); if (x.if || y.if || JSON.stringify(p.at) !== JSON.stringify(q.at) || !p.offset_m || !q.offset_m) return; const d = M(p.offset_m[0] - q.offset_m[0], p.offset_m[1] - q.offset_m[1]); if (d < 0.7) out.push(`${x.id}/${y.id} ${d.toFixed(1)}`); })); return out; };
for (const m of [P, F]) { const n = m.stages.flatMap((s) => near(s).map((x) => s.id + ': ' + x)); check(`${m.id}: nobody is put into another`, !n.length, n.join(', ')); }

// ---- every way through: the stages by their "next", with each flag a goal may set tried both ways
const is = (c, f) => !c || (c.type === 'flag' ? (f[c.flag] ?? false) === (c.equals ?? true) : c.type === 'not' ? !(c.of || [c.condition]).some((x) => is(x, f)) : c.type === 'all' ? c.of.every((x) => is(x, f)) : c.type === 'any' ? c.of.some((x) => is(x, f)) : c.type === 'counter_at_least' ? (f['#' + c.counter] || 0) >= c.value : c.type === 'approach_is' ? f.approach === c.approach : false);
const talks = (m) => new Map(m.dialogue.map((d) => [d.id, d]));
function ways(m, start) {
  const D = talks(m), S = new Map(m.stages.map((s) => [s.id, s])), ends = [], seen = new Set();
  const go = (id, f, way) => {
    if (id === 'pass') { ends.push(f); return; } const key = id + JSON.stringify(f); if (seen.has(key)) return; seen.add(key); if (way.length > 40 || !S.has(id)) { ends.push({ broken: way.concat(id).join(' > ') }); return; }
    const s = S.get(id), g = { ...f }; for (const x of s.on_enter || []) if (x.do === 'set_flag') g[x.flag] = x.value; let all = [g]; const goals = s.objectives.filter((o) => is(o.if, g)); if (!goals.length) { ends.push({ broken: `${id}: no goal` }); return; }
    for (const o of goals) { const p = o.params || {}, C = o.type === 'choose' && (p.from === 'approaches' ? m.approaches.map((x) => ({ effects: [], ap: x.id })) : D.get(p.conversation).choices);
      if (C) all = all.flatMap((q) => C.map((c) => Object.assign({ ...q }, ...(c.effects || []).filter((e) => e.do === 'set_flag').map((e) => ({ [e.flag]: e.value })), c.ap ? { approach: c.ap } : {})));
      if (p.wins_counter) all = all.flatMap((q) => [q, { ...q, ['#' + p.wins_counter]: p.need_wins }]);
      for (const k of ['seen_flag', 'half_seen_flag', 'lost_flag', 'success_flag', 'hands_fail_flag']) if (p[k]) all = all.flatMap((q) => [q, { ...q, [p[k]]: true }]); }
    for (const q of all) { const n = typeof s.next === 'string' ? s.next : (s.next.find((x) => is(x.if, q)) || {}).goto; go(n, q, way.concat(id)); }
  };
  go(m.start_stage, start, []); return { ends, seen: new Set([...seen].map((k) => k.slice(0, k.indexOf('{')))) };
}
const prep = ways(P, {}), two = ['cloak', 'bolt', 'lamp'], picked = [...new Set(prep.ends.map((f) => two.filter((k) => f['ch02_dice.' + k]).join('+')))]; check('the evening before ends with two of the three, whichever he picked', picked.length === 3 && picked.every((x) => x.split('+').length === 2) && !prep.ends.some((f) => f.broken), picked.join(' '));
const all = picked.concat('').map((x) => ways(F, Object.fromEntries(x.split('+').filter(Boolean).map((k) => ['ch02_dice.' + k, true])))), broken = all.flatMap((w) => w.ends).filter((f) => f.broken); check('every way through the night ends at the school at dawn, also without a preparation (an old save)', !broken.length && all.every((w) => w.ends.length > 5), broken.slice(0, 3).map((f) => f.broken).join('; ') || all.map((w) => w.ends.length).join(' '));
const told = new Set(all.flatMap((w) => w.ends.map((f) => f['ch02.told_shakuni']))); check('and with each of the three answers to Shakuni', ['truth', 'lie', 'silent'].every((x) => told.has(x)), [...told].join(' '));
const never = F.stages.map((s) => s.id).filter((id) => !all.some((w) => w.seen.has(id))); check('no stage is out of reach', !never.length, never.join(' '));
const cut = { ...F, stages: F.stages.map((s) => (s.id === 'back_way' ? { ...s, next: s.next.slice(0, 1) } : s)) }; check('  ... and the check fails when a way is missing', ways(cut, {}).ends.some((f) => f.broken));
check('nowhere does he wait with empty hands', [P, F].every((m) => m.stages.every((s) => s.objectives.every((o) => o.type !== 'wait' || (o.params.hands && o.time_limit_s <= 20)))));
// ---- a seat is his in every stage: put there again he sits exactly there (the second time he was set down 2.2 m beside it: Shakuni in the back door)
const seat = (src('game.js').match(/const one = this\.locs\.get\(loc\); (if \(one && one\.spot.*?0\.25\)\); \})/) || [])[1] || '', sit = (code, others, before) => { const k = { other: before }, base = { x: 0, z: 0 }; return new Function('one', 'k', 'base', `return (function () { ${code} return 'beside'; }).call(this);`).call({ npcs: new Map(others.map((n, i) => [i, n])), onGround: (q) => q, spot: (q) => q }, { spot: true }, k, base) === base; };
check('put on his seat a second time he sits on it', !!seat && sit(seat, [{ gone: true, pos: { x: 0, z: 0 } }], 1) && !sit(seat, [{ pos: { x: 0.2, z: 0 } }], 1)); check('  ... and the check fails without it', !!seat && !sit(seat.replace(/\(!k\.other \|\| .*? < 0\.7\)\)/, '!k.other'), [], 1));
// ---- every talk of the files is heard (the gambler's, the keeper's and the tall man's stood only in a talk_to's params, which plays nothing)
const heard = (m) => { const out = new Set(); const go = (v, k, t) => { if (Array.isArray(v)) v.forEach((x) => go(x, k, t)); else if (v && typeof v === 'object') for (const [q, x] of Object.entries(v)) go(x, q, v.type || (q === 'params' ? v.type : t)); else if (typeof v === 'string' && /^c_/.test(v) && !(t === 'talk_to' && k === 'conversation') && k !== 'id') out.add(v); }; go(m, '', ''); return out; };
const mute = (m) => m.dialogue.map((d) => d.id).filter((id) => !heard(m).has(id)); for (const m of [P, F]) check(`${m.id}: every talk is heard`, !mute(m).length, mute(m).join(' '));
check('  ... and the check fails without it', mute({ ...P, stages: P.stages.map((s) => ({ ...s, on_exit: [] })) }).includes('c_gambler'));
// ---- Kshema stands without a spear till the tall man has given it back (he lost it at dice, and in every picture he leant on it)
const holds = (m, bare = /_unarmed$/) => m.stages.filter((s) => (s.on_enter || []).some((x) => x.do === 'spawn_npc' && x.npc === 'npc_o_kshema' && !bare.test(x.model))).map((s) => s.id), late = ['the_carts', 'return_spear', 'news'];
check('Kshema has no spear before the carts', !holds(P).length && holds(F).every((s) => late.includes(s)), holds(F).join(' ')); check('  ... and the check fails without it', holds(P, /^x$/).length > 0);
const acting = src('acting.js'); check('  a body named "_unarmed" holds nothing and shows no spear of its own', (acting.match(/BARE\.test\(n\.model/g) || []).length === 2);
const jar = F.stages.find((s) => s.id === 'serve'), from = L.get((jar.objectives[0].params || {}).pick_up_at), to = L.get(jar.objectives[0].location); check('the jar is fetched and carried, not just handed over', !!from && M(from.offset_m[0] - to.offset_m[0], from.offset_m[1] - to.offset_m[1]) > 8 && !jar.on_enter.some((x) => x.do === 'give_item'));
const brawl = F.stages.find((s) => s.id === 'the_dark').objectives[0].params, flagLine = (src('player/tactics.js').match(/if \(!L \|\| \(!named && this\.h\.fair.*return;/) || [])[0]; check('a brawl in a dice hall: fists, and nobody carries a flag', brawl.fists === 'all' && brawl.non_lethal && !!flagLine);
{ // the first three stand in the dark at once; the others come from more than 16 m (nearer than that the fight finds no unseen place for them: he stood alone for 75 s)
  const L = JSON.parse(fs.readFileSync(new URL('../game/world/locations.json', import.meta.url), 'utf8')), list = L.locations || L, off = (id) => list.find((l) => l.id === id).offset_m, m = (a, b) => Math.hypot(off(a)[0] - off(b)[0], off(a)[1] - off(b)[1]);
  const there = F.stages.find((s) => s.id === 'the_dark').on_enter.filter((a) => a.do === 'spawn_npc' && /^dark_man_/.test(a.id)).length, far = brawl.groups.slice(1).map((q) => Math.round(m(brawl.start_at, q.from)));
  check('the first men of the dark are there, the next come from far enough', there === brawl.groups[0].count && far.every((d) => d > 18), [there, far].join(' ')); }
// ---- the player of the tests goes round the hall to its back door (autopilot_walk.js): no corner is left out through a wall of the set
const walk = src('autopilot_walk.js'), way = walk.match(/\n  (past\(h, q\) \{.*\})\n/), past = (code) => new Function('V', 'd2', `return ({ ${code} }).past;`)((x, y, z) => ({ x, y, z }), (p, q) => Math.hypot(p.x - q.x, p.z - q.z)), wall = { g: { onGround: (q) => q }, sees: () => true, ways: { trunk: (p, q) => p.z * q.z < 0 } };
check('no corner is left out through the walls of a place', !!way && past(way[1]).call(wall, { x: 0, z: 5 }, { x: 0, z: -5 }) === false && past(way[1]).call(wall, { x: 0, z: 5 }, { x: 3, z: 5 }) === true && (walk.match(/this\.past\(h, w\.pts\[1\]\)/g) || []).length === 2);
check('  ... and the check fails without it', !!way && past(way[1].replace(/ && !\(d2.*\); \}$/, '; }')).call(wall, { x: 0, z: 5 }, { x: 0, z: -5 }) === true);
console.log(bad ? `${bad} failed` : 'all checks passed'); process.exit(bad ? 1 : 0);
