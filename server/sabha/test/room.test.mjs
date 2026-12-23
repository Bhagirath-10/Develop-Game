// One room, driven step by step with a clock of its own: moving and the speed check, bouts by the rules of fair fight,
// the race's finish order, the archery's scores, the contracts and the room's purse.   node --test (in server/sabha)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../room.js';
import { loadVenues } from '../venues.js';
import * as R from '../rules.js';

const V = loadVenues();
function world(opts = {}) {
  let T = 1_000_000;
  const box = new Map();
  let k = 0; const rand = () => ((k = (k * 9301 + 49297) % 233280) / 233280);
  const room = new Room({ code: 'K7Q2M', venues: V, now: () => T, rand, dev: true, send: (id, m) => { if (!box.has(id)) box.set(id, []); box.get(id).push(m); }, ...opts });
  const W = {
    room, box,
    get t() { return T; },
    wait(ms) { const end = T + ms; while (T < end) { T = Math.min(end, T + 50); room.tick(); } },
    add(id, name = 'Veer ' + id, kingdom = 'kuru') { const p = room.add({ id, name, kingdom }); room.handle(id, st(p.p, 0)); return p; },
    msgs(id, pred = () => true) { return (box.get(id) || []).filter(pred); },
    last(id, pred) { const l = W.msgs(id, pred); return l[l.length - 1]; },
    evs(id, e) { return W.msgs(id, (m) => m.t === 'ev' && m.e === e); },
    nos(id) { return W.msgs(id, (m) => m.t === 'no').map((m) => m.why); },
    clear() { box.clear(); },
    // walk a player to a point at a speed (m/s), 10 updates a second, as a page does
    walk(p, to, speed = 4, mv = 'foot', extra = {}) {
      for (let i = 0; i < 2000; i++) {
        const d = R.dist2(p.p, to); if (d < 0.05) return true;
        W.wait(100);
        const s = Math.min(d, speed * 0.1); const u = [(to[0] - p.p[0]) / d, (to[1] - p.p[1]) / d];
        const yaw = Math.atan2(u[0], -u[1]);
        if (!room.handle(p.id, st([p.p[0] + u[0] * s, p.p[1] + u[1] * s, to[2] ?? p.p[2]], yaw, mv, extra))) return false;
      }
      return false;
    },
    // stand and face someone, with a weapon in hand
    face(p, q, w = 'sword', extra = {}) { const u = [q.p[0] - p.p[0], q.p[1] - p.p[1]]; return room.handle(p.id, st(p.p, Math.atan2(u[0], -u[1]), p.mv, { w, dr: 1, ...extra })); },
  };
  return W;
}
let seqN = 0;
const st = (p, yaw, mv = 'foot', extra = {}) => ({ t: 'st', seq: ++seqN, p: [...p], yaw, mv, w: 'fists', dr: 0, ...extra });
const away = (p, dE, dN) => [p[0] + dE, p[1] + dN, p[2]];

test('joining: a welcome with the places, the Sabha as the start, the first update must be there', () => {
  const W = world();
  const a = W.add('a');
  const w = W.last('a', (m) => m.t === 'welcome');
  assert.equal(w.code, 'K7Q2M'); assert.equal(w.proto, R.PROTO); assert.ok(w.venues.sabha && w.venues.race && w.venues.arena);
  assert.ok(R.dist2(a.p, V.sabha.at) < 6, 'starts at the Sabha');
  const b = W.room.add({ id: 'b', name: 'Bala', kingdom: 'matsya' });
  assert.equal(W.room.handle('b', st(away(b.p, 300, 0), 0)), false, 'a first update far from the start is refused');
  assert.equal(W.last('b', (m) => m.t === 'fix').why, 'start');
  assert.equal(W.evs('a', 'joined').length, 2, 'the others are told who came');
});

test('moving: a walk, a sprint and a gallop pass; a speed hack is put back and counted', () => {
  const W = world();
  const a = W.add('a');
  assert.ok(W.walk(a, away(a.p, 0, 40), 6.6), 'a sprint (6.6 m/s) passes');
  assert.ok(W.walk(a, away(a.p, 60, 0), 12.0, 'horse'), 'a gallop on a horse (12 m/s) passes');
  // a speed hack: 40 m/s on foot for two seconds (the page says where he is, 4 m further each tenth of a second)
  W.wait(2000);
  const start = [...a.p]; let claimed = [...a.p]; let refused = 0;
  W.clear();
  for (let i = 0; i < 20; i++) { W.wait(100); claimed = away(claimed, 0, 4); if (!W.room.handle('a', st(claimed, 0))) refused++; }
  const got = R.dist2(start, a.p), cap = (R.SPEED.foot * R.MOVE.k + R.MOVE.plus) * (2 + R.MOVE.holdFarS);
  assert.ok(refused >= 10, `refused ${refused} of 20`);
  assert.ok(got <= cap, `the server let him go ${got.toFixed(1)} m of the 80 he claimed (a sprint's budget ${cap.toFixed(1)})`);
  const fix = W.last('a', (m) => m.t === 'fix');
  assert.equal(fix.why, 'speed'); assert.deepEqual(fix.p, a.p, 'the page is told where he really is');
  assert.ok(a.cheat.speed >= 10);
  // a late update (half a second of nothing, then the whole way at once) is fine: the budget holds 1.5 s
  W.wait(600); assert.equal(W.room.handle('a', st(away(a.p, 0, 3.5), 0)), true);
  // travel to a known place (the race's start line), then not again at once
  assert.equal(W.room.handle('a', { t: 'travel', to: 'race' }), true);
  assert.ok(R.dist2(a.p, V.race.start) < 4);
  assert.equal(W.room.handle('a', { t: 'travel', to: 'sabha' }), false); assert.equal(W.nos('a').pop(), 'soon');
  assert.equal(W.room.handle('a', { t: 'travel', to: 'nowhere' }), false);
});

// two players stepped out of the Sabha, side by side, swords drawn
function pair(kind = 'sword', arms = 'sword') {
  const W = world();
  const a = W.add('a'), b = W.add('b');
  W.walk(a, away(V.sabha.at, 0, -80).concat(0), 5); W.walk(b, away(V.sabha.at, 1.0, -80).concat(0), 5);
  W.face(a, b, arms); W.face(b, a, arms);
  W.clear();
  assert.equal(W.room.handle('a', { t: 'duel', to: 'b', kind }), true);
  const ask = W.last('b', (m) => m.e === 'duel_ask');
  assert.ok(ask && ask.kind === kind);
  assert.equal(W.room.handle('b', { t: 'answer', id: ask.id, yes: true }), true);
  assert.ok(W.last('a', (m) => m.e === 'duel_on'));
  return { W, a, b, id: ask.id };
}

test('a bout: asked and answered; a blow lands by reach, facing and the weapon\'s pace; the fallen is spared', () => {
  const { W, a, b } = pair();
  W.wait(1000);
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b', kind: 'light' }), true);
  assert.equal(b.hp, 100 - R.WEAPONS.sword.dmg[0]);
  // the next blow too soon: refused (the sword's pace)
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b', kind: 'light' }), false); assert.equal(W.nos('a').pop(), 'fast');
  // a blow from 30 m: refused
  W.wait(800); W.walk(a, away(a.p, -30, 0), 5); W.face(a, b);
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b', kind: 'heavy', dmg: 999 }), false); assert.equal(W.nos('a').pop(), 'far');
  W.walk(a, away(b.p, -1.0, 0), 5);
  // facing away: refused
  W.room.handle('a', st(a.p, Math.atan2(-1, 0), 'foot', { w: 'sword', dr: 1 })); W.wait(800);
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b', kind: 'light' }), false); assert.equal(W.nos('a').pop(), 'facing');
  W.face(a, b);
  // a guard that faces the blow takes a fifth of it
  W.face(b, a, 'sword', { bk: 1 }); W.wait(500); const hp0 = b.hp;
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b', kind: 'heavy' }), true);
  assert.ok(Math.abs(hp0 - b.hp - R.WEAPONS.sword.dmg[1] * R.HIT.blockCut) < 0.01, `blocked: ${hp0} -> ${b.hp}`);
  W.face(b, a, 'sword', { bk: 0 });
  // the damage the page asked for is never used (dmg: 999 above): the server's table is
  let guard = 0; const fell = () => { guard = 0; while (b.st === 'ok' && guard++ < 20) { W.wait(1200); W.room.handle('a', { t: 'hit', target: 'b', kind: 'heavy' }); } };
  fell(); assert.equal(b.st, 'down');
  // the first round is his: a breath, both whole again, and the second round
  const rd = W.last('b', (m) => m.e === 'round'); assert.deepEqual([rd.win, rd.wins.a, rd.wins.b, rd.n], ['a', 1, 0, 2]); assert.equal(a.jaya, 0);
  W.wait(1200); assert.equal(W.room.handle('a', { t: 'hit', target: 'b', kind: 'heavy' }), false); assert.equal(W.nos('a').pop(), 'adharma_fallen', 'the fallen is not struck');
  W.wait(R.ROUNDS.restS * 1000); assert.ok(W.last('a', (m) => m.e === 'round_go')); assert.equal(b.st, 'ok'); assert.equal(b.hp, 100);
  fell(); assert.equal(b.st, 'down');
  const end = W.last('a', (m) => m.e === 'duel_end');
  assert.equal(end.win, 'a'); assert.equal(end.why, 'fall');
  assert.equal(a.jaya, 1);
  // the fallen is not struck: the bout is over, and he lies there
  W.wait(1200);
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b', kind: 'heavy' }), false);
  assert.ok(['no_bout'].includes(W.nos('a').pop()));
  W.wait(4500); assert.equal(b.st, 'ok', 'he rises after the bout'); assert.equal(b.hp, 100);
});

test('dharma-yuddha: no blow to the unarmed, none from a horse at a man on foot, one fights one; a third time loses', () => {
  const { W, a, b } = pair();
  // b puts his sword away: a blow at him is adharma
  W.room.handle('b', st(b.p, b.yaw, 'foot', { w: 'sword', dr: 0 })); W.wait(800);
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b' }), false); assert.equal(W.nos('a').pop(), 'adharma_unarmed');
  assert.equal(b.hp, 100);
  assert.ok(W.last('b', (m) => m.e === 'adharma'), 'the one wronged is told');
  W.face(b, a);
  // a on a horse, b on foot
  W.room.handle('a', st(a.p, a.yaw, 'horse', { w: 'sword', dr: 1 })); W.wait(800);
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b' }), false); assert.equal(W.nos('a').pop(), 'adharma_mount');
  // a third player strikes into the bout
  W.room.handle('a', st(a.p, a.yaw, 'foot', { w: 'sword', dr: 1 }));
  const c = W.add('c'); W.walk(c, away(b.p, 0, 1.0), 6); W.face(c, b); W.wait(800);
  assert.equal(W.room.handle('c', { t: 'hit', target: 'b' }), false); assert.equal(W.nos('c').pop(), 'adharma_one');
  // a third wrong by a: he loses the bout
  W.room.handle('b', st(b.p, b.yaw, 'foot', { w: 'sword', dr: 0 })); W.wait(800);
  W.room.handle('a', st(a.p, a.yaw, 'foot', { w: 'sword', dr: 1 })); W.face(a, b);
  W.room.handle('a', { t: 'hit', target: 'b' });
  const end = W.last('b', (m) => m.e === 'duel_end');
  assert.ok(end, 'the bout ended'); assert.equal(end.win, 'b'); assert.equal(end.why, 'adharma');
});

test('the mace bout: a blow below the navel is a foul and loses; the wrong weapon does not count; wrestling is bare hands', () => {
  const { W, a, b } = pair('mace', 'mace');
  W.wait(1500);
  W.room.handle('a', st(a.p, a.yaw, 'foot', { w: 'sword', dr: 1 }));
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b' }), false); assert.equal(W.nos('a').pop(), 'arms');
  W.face(a, b, 'mace', { lo: 1 }); W.wait(1500);
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b', kind: 'heavy' }), false);
  const foul = W.last('b', (m) => m.e === 'foul'); assert.ok(foul && foul.by === 'a');
  const end = W.last('b', (m) => m.e === 'duel_end'); assert.equal(end.win, 'b'); assert.equal(end.why, 'foul');
  assert.equal(b.hp, 100, 'the foul blow did no harm');
  W.wait(5000);
  // wrestling: fists, and the other need not hold a weapon
  W.face(a, b, 'fists'); W.face(b, a, 'fists');
  W.room.handle('b', { t: 'duel', to: 'a', kind: 'wrestle' }); const ask = W.last('a', (m) => m.e === 'duel_ask'); W.room.handle('a', { t: 'answer', id: ask.id, yes: true });
  W.wait(800);
  W.room.handle('b', st(b.p, b.yaw, 'foot', { w: 'fists', dr: 0 }));
  assert.equal(W.room.handle('b', { t: 'hit', target: 'a', kind: 'light' }), true);
  assert.equal(a.hp, 100 - R.WEAPONS.fists.dmg[0] * R.RING.dmgK); assert.ok(W.last('a', (m) => m.e === 'hit').push, 'and drives him back');
  W.wait(800); assert.equal(W.room.handle('b', { t: 'hit', target: 'a', kind: 'kick' }), true);
  assert.equal(W.room.handle('a', { t: 'yield' }), true);
  assert.equal(W.last('a', (m) => m.e === 'duel_end').win, 'b');
});

test('bouts: not in the Sabha, not at night; the sun sets and the fight stops; one who runs off loses', () => {
  const W = world();
  const a = W.add('a'), b = W.add('b');
  W.face(a, b); W.face(b, a);
  assert.equal(W.room.handle('a', { t: 'duel', to: 'b', kind: 'sword' }), false); assert.equal(W.nos('a').pop(), 'sabha');
  W.walk(a, away(V.sabha.at, 0, -80).concat(0), 5); W.walk(b, away(V.sabha.at, 1, -80).concat(0), 5);
  W.room.handle('a', { t: 'dev', hour: 20 });
  assert.equal(W.room.handle('a', { t: 'duel', to: 'b', kind: 'sword' }), false); assert.equal(W.nos('a').pop(), 'night');
  W.room.handle('a', { t: 'dev', hour: 17.99 });
  W.face(a, b); W.face(b, a);
  W.room.handle('a', { t: 'duel', to: 'b', kind: 'sword' }); W.room.handle('b', { t: 'answer', id: W.last('b', (m) => m.e === 'duel_ask').id, yes: true });
  assert.ok(a.duel);
  W.wait(2000);
  const end = W.last('a', (m) => m.e === 'duel_end');
  assert.ok(end && end.why === 'sunset' && end.win === null, 'the conch at sunset ends the bout, no one wins');
  assert.ok(W.last('a', (m) => m.e === 'sunset'));
  assert.equal(a.duel, null);
  // morning again (30 s after the last challenge: doc 21 Q4); b runs 80 m off and stays away
  W.room.handle('a', { t: 'dev', hour: 9 }); W.wait(R.ASK.againS * 1000 + 100);
  W.face(a, b); W.face(b, a);
  W.room.handle('a', { t: 'duel', to: 'b', kind: 'sword' }); W.room.handle('b', { t: 'answer', id: W.last('b', (m) => m.e === 'duel_ask').id, yes: true });
  W.walk(b, away(b.p, 0, -80), 6.5);
  W.wait(11000);
  const fled = W.last('a', (m) => m.e === 'duel_end');
  assert.equal(fled.why, 'fled'); assert.equal(fled.win, 'a');
});

test('the chariot race: the server sees the turning post and the line, and gives one finish order to all', () => {
  const W = world();
  const a = W.add('a'), b = W.add('b'), c = W.add('c');
  for (const p of [a, b, c]) { assert.ok(W.room.handle(p.id, { t: 'travel', to: 'race' })); W.room.handle(p.id, st(p.p, 0, 'chariot')); }
  const S = V.race.start, P = V.race.post;
  // line up behind (north of) the line
  W.walk(a, [S[0] - 6, S[1] + 12, 0], 3, 'chariot'); W.walk(b, [S[0], S[1] + 12, 0], 3, 'chariot'); W.walk(c, [S[0] + 6, S[1] + 12, 0], 3, 'chariot');
  for (const p of [a, b, c]) assert.equal(W.room.handle(p.id, { t: 'race' }), true);
  const onFoot = W.add('d'); assert.equal(W.room.handle('d', { t: 'race' }), false);
  for (const p of [a, b, c]) W.room.handle(p.id, { t: 'go' });
  assert.ok(W.last('a', (m) => m.e === 'race_count'));
  W.wait(R.RACE.countS * 1000 + 100);
  assert.ok(W.last('a', (m) => m.e === 'race_go'));
  // three chariots round the post and back: a fast (11 m/s), b slower (9), c cuts the corner (never near the post)
  const lane = (x) => [[S[0] + x, P[1] + 5, 0], [S[0] + x + 0.01, S[1] + 15, 0]];
  const go = (p, pts, v) => pts.every((q) => W.walk(p, q, v, 'chariot'));
  // they move in turn here, so the times are from the server clock of each crossing
  const T0 = W.t;
  go(a, lane(-6), 11);
  const ta = W.last('a', (m) => m.e === 'race_finish');
  go(b, lane(0), 9);
  W.walk(c, [S[0] + 6, (S[1] + P[1]) / 2, 0], 11, 'chariot'); W.walk(c, [S[0] + 6, S[1] + 15, 0], 11, 'chariot');
  assert.ok(ta && ta.id === 'a', 'a finished');
  assert.ok(!W.msgs('a', (m) => m.e === 'race_finish').some((m) => m.id === 'c'), 'c cut the post: no finish');
  W.wait(R.RACE.maxS * 1000);
  const end = W.last('b', (m) => m.e === 'race_end');
  assert.ok(end, 'the race ended');
  assert.deepEqual(end.order.map((o) => o.id), ['a', 'b']); assert.deepEqual(end.out, ['c']);
  // everyone was told the same
  for (const id of ['a', 'b', 'c', 'd']) assert.deepEqual(W.last(id, (m) => m.e === 'race_end').order, end.order);
  assert.ok(end.order[0].t > 0 && end.order[0].t < end.order[1].t);
  assert.ok(Math.abs(end.order[0].t - (2 * (S[1] - P[1]) + 30) / 11) < 6, `a's time ${end.order[0].t}`);
  assert.equal(a.purse, 4); assert.equal(b.purse, 2); assert.equal(c.purse, 0);
  assert.ok(T0 > 0);
});

test('the race: over the line before the conch costs three seconds', () => {
  const W = world();
  const a = W.add('a'); W.room.handle('a', { t: 'travel', to: 'race' }); W.room.handle('a', st(a.p, 0, 'horse'));
  const S = V.race.start; W.walk(a, [S[0], S[1] + 5, 0], 3, 'horse');
  W.room.handle('a', { t: 'race' }); W.room.handle('a', { t: 'go' });
  W.walk(a, [S[0], S[1] - 5, 0], 3, 'horse');
  assert.ok(W.last('a', (m) => m.e === 'race_false'));
  assert.equal(W.room.race.ents.get('a').pen, 3);
});

test('archery at the bird: the server flies the arrow and scores it; a shot from the wrong place or too fast is refused', () => {
  const W = world();
  const a = W.add('a'), b = W.add('b');
  for (const p of [a, b]) { W.room.handle(p.id, { t: 'travel', to: 'arena' }); W.room.handle(p.id, st(p.p, 0)); }
  W.walk(a, [V.arena.line[0] - 2, V.arena.line[1] - 3, 0], 3); W.walk(b, [V.arena.line[0] + 2, V.arena.line[1] - 3, 0], 3);
  for (const p of [a, b]) assert.equal(W.room.handle(p.id, { t: 'archery' }), true);
  for (const p of [a, b]) W.room.handle(p.id, { t: 'go' });
  assert.ok(W.last('a', (m) => m.e === 'archery_go'));
  const bird = V.arena.bird;
  const aim = (p, err = 0) => {
    // where his bird will be when the arrow is there, a second from now
    const T = 1.0, at = R.birdAt(bird, W.room.archery.ents.get(p.id).done, W.t + T * 1000);
    const o = [p.p[0], p.p[1], p.p[2] + 1.5], q = [at[0] + err, at[1], p.p[2] + at[2]];
    return { t: 'shoot', o, v: [(q[0] - o[0]) / T, (q[1] - o[1]) / T, (q[2] - o[2]) / T + 0.5 * 9.8 * T] };
  };
  assert.equal(W.room.handle('a', aim(a)), true);
  assert.equal(W.last('a', (m) => m.e === 'arrow').pts, 10);
  assert.equal(W.room.handle('a', aim(a)), false); assert.equal(W.nos('a').pop(), 'fast');
  W.wait(1300);
  const far = aim(a); far.o = [far.o[0] + 10, far.o[1], far.o[2]];
  assert.equal(W.room.handle('a', far), false); assert.equal(W.nos('a').pop(), 'origin');
  const hard = aim(a); hard.v = hard.v.map((x) => x * 3);
  assert.equal(W.room.handle('a', hard), false); assert.equal(W.nos('a').pop(), 'speed');
  for (let i = 0; i < 8; i++) { W.wait(1300); W.room.handle('a', aim(a, 0.4)); }
  for (let i = 0; i < 9; i++) { W.wait(1300); W.room.handle('b', aim(b, i === 0 ? 0 : 2)); }
  const end = W.last('b', (m) => m.e === 'archery_end');
  assert.ok(end, 'over when every arrow is shot');
  assert.deepEqual(end.order.map((o) => o.id), ['a', 'b']); assert.ok(end.order[0].score >= 10 + 8 * 4 && end.order[0].score <= 10 + 8 * 7, 'near the bird: ' + end.order[0].score); assert.ok(end.order[1].score >= 10);
  assert.equal(a.purse, 4);
});

test('a bandit raid: taken at the Sabha, five waves, one who yields is spared and bound, the purse pays', () => {
  const W = world();
  const a = W.add('a'), b = W.add('b');
  assert.equal(W.room.handle('a', { t: 'contract', kind: 'raid' }), true);
  const on = W.last('b', (m) => m.e === 'contract_on');
  assert.deepEqual(on.team.sort(), ['a', 'b'], 'everyone in the Sabha comes along');
  const C = W.room.contract; W.wait(3000); assert.equal(C.bandits.size, 0, 'nobody there yet: it has not begun');
  for (const p of [a, b]) { W.room.handle(p.id, { t: 'travel', to: 'raid' }); W.room.handle(p.id, st(p.p, 0, 'foot', { w: 'sword', dr: 1 })); }
  W.wait(200); assert.equal(C.wave, 1); assert.equal(C.bandits.size, 5, 'three, and two more for the second player');
  // they come at them, draw back where one can see it, and strike
  let seen = 0; for (let i = 0; i < 140; i++) { W.wait(100); if (W.room.snapshot('a').bs.some((x) => x[9] === 'wind')) seen++; }
  assert.ok(seen > 3, 'the drawn blow is seen before it lands'); assert.ok(W.evs('a', 'hurt').length > 0, 'the bandits strike');
  let bad = 0;
  while (W.room.contract && W.t < 1_000_000 + 700000) {
    const bd = [...C.bandits.values()].find((x) => x.st === 'yielded') || [...C.bandits.values()].find((x) => x.st === 'fight');
    if (!bd || a.st !== 'ok') { W.wait(300); continue; }
    W.walk(a, [bd.p[0] - 1.0, bd.p[1], 0], 6, 'foot', { w: 'sword', dr: 1 }); W.face(a, bd); a.hp = 100;
    if (bd.st === 'yielded') {
      if (!bad) { W.wait(800); W.face(a, bd); assert.equal(W.room.handle('a', { t: 'hit', target: bd.id }), false); assert.equal(W.nos('a').pop(), 'adharma_yielded'); bad++; }
      if (!W.room.handle('a', { t: 'bind', target: bd.id })) assert.fail('bind: ' + W.nos('a').pop() + JSON.stringify([a.p, a.st, bd.p, bd.st])); continue;
    }
    W.wait(800); W.room.handle('a', { t: 'hit', target: bd.id, kind: 'light' });
  }
  const end = W.last('b', (m) => m.e === 'contract_end');
  assert.ok(end && end.won, JSON.stringify({ end, log: W.room.log.slice(-12) }));
  assert.equal(C.wave, 5); assert.equal(W.evs('a', 'chief_down').length, 2); assert.ok(end.caps >= 1);
  const want = R.CONTRACTS.raid.pay + Math.min(R.BANDIT.captureMost, Math.round((end.caps * R.BANDIT.captureBonus) / 2));      // shared by the two
  assert.equal(end.pays.b, want); assert.equal(end.pays.a, want - 3, 'the blow at the kneeling bandit cost a three');
  assert.equal(b.purse, want);
});

test('money: only the room pays; a page cannot claim, and cannot give what it has not got', () => {
  const W = world();
  const a = W.add('a'), b = W.add('b');
  assert.equal(W.room.handle('a', { t: 'earn', n: 1000 }), false); assert.equal(W.nos('a').pop(), 'unknown');
  assert.equal(a.cheat.money, 1); assert.equal(a.purse, 0);
  assert.equal(W.room.handle('a', { t: 'give', to: 'b', n: 5 }), false); assert.equal(W.nos('a').pop(), 'purse');
  W.room.pay(a, 6, 'test');
  assert.equal(W.room.handle('a', { t: 'give', to: 'b', n: 2.5 }), false);
  assert.equal(W.room.handle('a', { t: 'give', to: 'b', n: 4 }), true);
  assert.equal(a.purse, 2); assert.equal(b.purse, 4);
  assert.equal(W.last('b', (m) => m.e === 'got').n, 4);
});

test('escort: the carts roll only with an escort near, the bandits come on the way, the carts arrive', () => {
  const W = world();
  const a = W.add('a');
  W.room.handle('a', { t: 'contract', kind: 'escort' });
  const C = W.room.contract; assert.ok(C.cart);
  W.room.handle('a', { t: 'travel', to: 'escort' }); W.room.handle('a', st(a.p, 0, 'foot', { w: 'sword', dr: 1 }));
  W.wait(3000); const m0 = C.cart.moved; assert.ok(m0 > 3, 'rolls with him near');
  W.walk(a, away(a.p, -60, 0), 6); const m1 = C.cart.moved; W.wait(3000);
  assert.ok(m1 > m0 && C.cart.moved === m1, 'waits when he is far');
  let guard = 0;
  while (W.room.contract && guard++ < 3000) {
    const all = [...C.bandits.values()].filter((b) => b.st === 'fight'), fight = all.find((b) => b.kind === 'torch') || all[0];
    if (fight) {
      W.walk(a, [fight.p[0] - 1, fight.p[1], 0], 6, 'foot', { w: 'sword', dr: 1 });
      const u = [fight.p[0] - a.p[0], fight.p[1] - a.p[1]]; W.room.handle('a', st(a.p, Math.atan2(u[0], -u[1]), 'foot', { w: 'sword', dr: 1 }));
      a.hp = 100; W.wait(1300); W.room.handle('a', { t: 'hit', target: fight.id, kind: 'heavy' });
    } else if (C.jobs.size) { W.walk(a, [C.cart.p[0] + 2, C.cart.p[1], 0], 5); const [j] = C.jobs.values(); W.room.handle('a', { t: 'help', target: j.id }); W.wait(500);          // the wheel that came off
    } else { W.walk(a, [C.cart.p[0] + 3, C.cart.p[1], 0], 5, 'foot', { w: 'sword', dr: 1 }); W.wait(500); }
  }
  const end = W.last('a', (m) => m.e === 'contract_end');
  assert.ok(end, 'the escort ended'); assert.equal(end.why, 'arrived', JSON.stringify(end)); assert.equal(end.won, true);
  assert.ok(C.wave === R.CONTRACTS.escort.waves.length, 'all the ambushes came');
});

test('the race: a page that rides faster than a horse can is refused, fined, and put out; the honest rider wins', () => {
  const W = world();
  const a = W.add('a'), c = W.add('c');
  for (const p of [a, c]) { W.room.handle(p.id, { t: 'travel', to: 'race' }); W.room.handle(p.id, st(p.p, 0, 'horse')); }
  const S = V.race.start, P = V.race.post;
  W.walk(a, [S[0] - 5, S[1] + 10, 0], 3, 'horse'); W.walk(c, [S[0] + 5, S[1] + 10, 0], 3, 'horse');
  for (const p of [a, c]) W.room.handle(p.id, { t: 'race' });
  for (const p of [a, c]) W.room.handle(p.id, { t: 'go' });
  W.wait(R.RACE.countS * 1000 + 100);
  // c claims 25 m/s, a page step every 0.1 s from where the server last put him
  let claimed = [...c.p];
  for (let i = 0; i < 80 && !W.room.race.ents.get('c').done; i++) {
    W.wait(100); claimed = [claimed[0], claimed[1] - 2.5, 0];
    if (!W.room.handle('c', st(claimed, 0, 'horse'))) claimed = [...c.p];
  }
  assert.ok(W.last('a', (m) => m.e === 'race_out' && m.id === 'c'), 'c is put out');
  W.walk(a, [S[0] - 5, P[1] + 5, 0], 11.5, 'horse'); W.walk(a, [S[0] - 5, S[1] + 15, 0], 11.5, 'horse');
  const end = W.last('a', (m) => m.e === 'race_end');
  assert.deepEqual(end.order.map((o) => o.id), ['a']); assert.deepEqual(end.out, ['c']);
  assert.equal(c.purse, 0);
});


test('doc 21 Q2: a page that always blocks is beaten in a bout (the guard runs out of breath)', () => {
  const { W, a, b } = pair();
  W.face(b, a, 'sword', { bk: 1 });
  let hits = 0;
  for (let i = 0; i < 40 && b.st === 'ok' && a.duel; i++) {
    W.wait(1200); W.face(b, a, 'sword', { bk: 1 });         // he says "I block" every time
    if (W.room.handle('a', { t: 'hit', target: 'b', kind: 'heavy' })) hits++;
  }
  assert.equal(b.st, 'down', `b fell after ${hits} blows`);
  assert.ok(hits <= 10, `${hits} blows`);
  assert.ok(W.evs('a', 'guard_broken').length >= 1);
});

test('doc 21 Q2: no blow from behind a raised guard: striking lowers it for a moment', () => {
  const { W, a, b } = pair();
  W.wait(1200); W.face(a, b, 'sword', { bk: 1 }); assert.equal(a.blk, true);
  W.room.handle('a', { t: 'hit', target: 'b', kind: 'light' });
  assert.equal(a.blk, false);
  W.face(a, b, 'sword', { bk: 1 }); assert.equal(a.blk, false, 'the page cannot raise it again at once');
  W.wait(700); W.face(a, b, 'sword', { bk: 1 }); assert.equal(a.blk, true);
});

test('doc 21 Q7: two race, one finishes, the other leaves: the race ends at once', () => {
  const W = world();
  const a = W.add('a'), b = W.add('b');
  for (const p of [a, b]) { W.room.handle(p.id, { t: 'travel', to: 'race' }); W.room.handle(p.id, st(p.p, 0, 'horse')); }
  const S = V.race.start, P = V.race.post;
  W.walk(a, [S[0] - 5, S[1] + 10, 0], 3, 'horse'); W.walk(b, [S[0] + 5, S[1] + 10, 0], 3, 'horse');
  for (const p of [a, b]) W.room.handle(p.id, { t: 'race' });
  for (const p of [a, b]) W.room.handle(p.id, { t: 'go' });
  W.wait(R.RACE.countS * 1000 + 100);
  W.walk(a, [S[0] - 5, P[1] + 5, 0], 11.5, 'horse'); W.walk(a, [S[0] - 5, S[1] + 15, 0], 11.5, 'horse');
  assert.ok(W.room.race, 'b still racing');
  W.room.remove('b');
  const end = W.last('a', (m) => m.e === 'race_end');
  assert.ok(end && end.order[0].id === 'a', 'over at once');
  assert.equal(W.room.race, null);
  // a dropped line too: the archery goes on without him
  const c = W.add('c'), d = W.add('d');
  for (const p of [c, d]) { W.room.handle(p.id, { t: 'travel', to: 'arena' }); W.room.handle(p.id, st(p.p, 0)); }
  W.wait(11000);
  for (const p of [c, d]) W.room.handle(p.id, { t: 'archery' });
  W.room.handle('c', { t: 'go' });
  W.room.drop('d');
  assert.ok(W.last('c', (m) => m.e === 'archery_go'), 'the one left ready: it begins');
});

test('doc 21 Q4: ten challenges in a row: one arrives; "do not disturb" refuses them', () => {
  const W = world();
  const a = W.add('a'), b = W.add('b');
  W.walk(a, away(V.sabha.at, 0, -80).concat(0), 5); W.walk(b, away(V.sabha.at, 1, -80).concat(0), 5);
  W.clear();
  for (let i = 0; i < 10; i++) { W.wait(500); W.room.handle('a', { t: 'duel', to: 'b', kind: 'sword' }); }
  assert.equal(W.evs('b', 'duel_ask').length, 1);
  assert.ok(W.nos('a').filter((x) => x === 'soon').length === 9);
  W.room.handle('b', { t: 'dnd', on: true }); W.wait(31000);
  assert.equal(W.room.handle('a', { t: 'duel', to: 'b', kind: 'mace' }), false); assert.equal(W.nos('a').pop(), 'dnd');
});

test('doc 21 Q8: a wall both pages see between them: no blow; one page alone: it lands and is counted', () => {
  const { W, a, b } = pair();
  W.wait(1200);
  W.face(b, a, 'sword', { wl: ['a'] });
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b', kind: 'light', wall: true }), false); assert.equal(W.nos('a').pop(), 'wall');
  assert.equal(b.hp, 100);
  W.wait(1200);
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b', kind: 'light', wall: false }), true);
  assert.equal(a.cheat.wall, 1);
  W.face(b, a, 'sword', { wl: [] }); W.wait(1200);
  assert.equal(W.room.handle('a', { t: 'hit', target: 'b', kind: 'light' }), true);
  assert.equal(a.cheat.wall, 1);
});
