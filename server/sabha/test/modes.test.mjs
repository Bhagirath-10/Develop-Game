// The modes played from start to finish: bouts of three rounds, the wrestlers' ring, parry and dodge, the race's order, the
// riddles, the night in the Sabha, and the three works with 1, 3 and 8 players who play as people do (test/bot.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../room.js';
import { RIDDLES } from '../riddles.js';
import { loadVenues } from '../venues.js';
import { bot } from './bot.mjs';
import * as R from '../rules.js';

const V = loadVenues();
const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function world(n, seed = 3) {
  let T = 1e6; const box = new Map(), rand = rng(seed); let seq = 0;
  const room = new Room({ code: 'K7Q2M', venues: V, now: () => T, rand, dev: true, send: (id, m) => { if (!box.has(id)) box.set(id, []); box.get(id).push(m); } });
  room.hour = 9;
  const W = {
    room, rand, get t() { return T; },
    wait(ms, each) { const end = T + ms; while (T < end) { T += 50; room.tick(); if (each && (T / 50) % 2 === 0) each(); } },
    st: (p, extra = {}) => room.handle(p.id, { t: 'st', seq: ++seq, p: [...p.p], yaw: p.yaw, mv: 'foot', w: 'sword', dr: 1, ...extra }),
    face: (p, q, extra = {}) => W.st(p, { yaw: Math.atan2(q.p[0] - p.p[0], -(q.p[1] - p.p[1])), ...extra }),
    evs: (id, e) => (box.get(id) || []).filter((m) => m.t === 'ev' && m.e === e), last: (id, e) => W.evs(id, e).at(-1),
    why: (id) => (box.get(id) || []).filter((m) => m.t === 'no').at(-1)?.why, clear: () => box.clear(),
    put(p, at) { p.p = [...at]; p.budget = 10; },
  };
  const ps = []; for (let i = 0; i < n; i++) { const p = room.add({ id: 'p' + i, name: 'Veer ' + i, kingdom: 'kuru' }); W.st(p); ps.push(p); }
  return { W, ps };
}
function bout(kind = 'sword', w = 'sword') {
  const { W, ps: [a, b] } = world(2), at = [V.sabha.at[0], V.sabha.at[1] - 90];
  W.put(a, [at[0], at[1], 0]); W.put(b, [at[0] + 1, at[1], 0]); W.face(a, b, { w }); W.face(b, a, { w });
  const ask = (x, y) => { const ok = W.room.handle(x.id, { t: 'duel', to: y.id, kind }); if (ok) W.room.handle(y.id, { t: 'answer', id: W.last(y.id, 'duel_ask').id, yes: true }); return ok; };
  assert.ok(ask(a, b)); W.wait(500);
  return { W, a, b, ask };
}
const hit = (W, p, t, kind = 'light') => W.room.handle(p.id, { t: 'hit', target: t.id, kind });

test('a guard raised just before the blow turns it aside and the striker staggers; held up or flapped it only blocks', () => {
  const { W, a, b } = bout();
  W.face(b, a, { bk: 1 }); W.wait(150);
  assert.ok(hit(W, a, b)); assert.equal(b.hp, 100); assert.equal(W.last('p0', 'parry').to, 'p1');
  assert.ok(b.breath <= 100 - R.GUARD.parryCost, 'it costs breath');
  W.wait(850); assert.equal(hit(W, a, b), false); assert.equal(W.why('p0'), 'stagger');
  W.wait(300); assert.ok(hit(W, a, b)); assert.ok(b.hp < 100 && b.hp > 90, 'the guard held since: a block');
  // up and down ten times a second: never a fresh guard
  let turned = 0;
  for (let i = 0; i < 40; i++) { W.wait(100); W.face(b, a, { bk: i % 2 }); const n = W.evs('p0', 'parry').length; hit(W, a, b); if (W.evs('p0', 'parry').length > n) turned++; b.hp = 100; }
  assert.equal(turned, 0);
});

test('a roll lets one blow pass, and cannot be held', () => {
  const { W, a, b } = bout();
  W.face(b, a, { at: 'roll' }); W.wait(100);
  assert.ok(hit(W, a, b)); assert.equal(b.hp, 100); assert.equal(W.evs('p1', 'dodged').length, 1);
  for (let i = 0; i < 9; i++) { W.wait(100); W.face(b, a, { at: 'roll' }); }
  assert.ok(hit(W, a, b)); assert.ok(b.hp < 100, 'still "rolling" a second later: struck');
});

test('best of three: both rise whole for each round, the second round won wins the bout, and it can be fought again at once', () => {
  const { W, a, b, ask } = bout();
  const fell = (x, y) => { let n = 0; while (y.st === 'ok' && n++ < 20) { W.wait(1300); W.face(x, y); W.face(y, x); hit(W, x, y, 'heavy'); } assert.equal(y.st, 'down'); };
  fell(a, b); W.wait(R.ROUNDS.restS * 1000 + 100); assert.equal(b.hp, 100);
  fell(b, a); assert.deepEqual(W.last('p0', 'round').wins, { p0: 1, p1: 1 }); W.wait(R.ROUNDS.restS * 1000 + 100);
  fell(a, b); const end = W.last('p1', 'duel_end'); assert.equal(end.win, 'p0'); assert.deepEqual(end.wins, { p0: 2, p1: 1 }); assert.equal(a.jaya, 1);
  W.wait(5000); W.face(a, b); W.face(b, a);
  assert.ok(ask(a, b), 'again, at once'); assert.equal(W.room.handle('p0', { t: 'yield' }), true);
  W.wait(5000); assert.ok(ask(a, b), 'and again');
});

test('a bout nobody ends: at the time limit the rounds count first, then the prana', () => {
  const { W, a, b } = bout(); const D = a.duel && [...W.room.duels.values()][0]; D.wins.p1 = 1; b.hp = 20;
  W.wait(R.DUEL.maxS * 1000 + 1000);
  assert.equal(W.last('p0', 'duel_end').win, 'p1');
});

test('wrestling: a blow drives the other back, out of the ring the round is lost, both have time to step in at the start', () => {
  const { W, a, b } = bout('wrestle', 'fists'); const on = W.last('p0', 'duel_on'); assert.ok(on.ring && on.ring.r === R.RING.r && on.win === 2);
  assert.ok(hit(W, a, b, 'heavy')); const p = W.last('p0', 'hit').push; assert.ok(Math.hypot(...p) > 1 && p[0] > 0, 'away from the striker: ' + p);
  const out = [on.ring.at[0] + R.RING.r + 2, on.ring.at[1], 0]; W.put(b, out); W.put(a, [out[0] - 2, out[1], 0]); W.st(b, { w: 'fists' }); W.st(a, { w: 'fists' });
  W.wait(3000); assert.equal(W.evs('p0', 'round').length, 0, 'the first seconds: no harm');
  W.put(a, [out[0] - 4, out[1], 0]); W.wait(R.RING.startS * 1000);
  assert.deepEqual([W.last('p0', 'round').win, W.last('p0', 'round').why], ['p0', 'ring']);
});

test('the race: each second who is where; the one round the post is ahead of the one who has yet to turn', () => {
  const { W, ps: [a, b] } = world(2), { start: S, post: P } = V.race;
  for (const p of [a, b]) { W.put(p, [S[0], S[1], 0]); W.st(p, { mv: 'horse' }); W.room.handle(p.id, { t: 'race' }); } for (const p of [a, b]) W.room.handle(p.id, { t: 'go' });
  W.wait(9000); W.put(b, [S[0] + (P[0] - S[0]) * 0.3, S[1] + (P[1] - S[1]) * 0.3, 0]); W.wait(1100);
  assert.deepEqual(W.last('p0', 'race_pos').order, ['p1', 'p0']);
  W.room.race.ents.get('p0').post = 1; W.wait(1100); assert.deepEqual(W.last('p1', 'race_pos').order, ['p0', 'p1']);
});

test('the bird is still for the first three arrows, then swings; page and server ask the same place', () => {
  const bird = V.arena.bird; for (let t = 0; t < 9000; t += 500) for (const k of [0, 1, 2]) assert.deepEqual(R.birdAt(bird, k, t), [bird[0], bird[1], R.ARCHERY.birdH]);
  const reach = (k) => { let m = 0; for (let t = 0; t < 9000; t += 50) m = Math.max(m, Math.abs(R.birdAt(bird, k, t)[0] - bird[0])); return m; };
  assert.ok(reach(3) > 1 && reach(6) > reach(3) + 0.5 && reach(8) < 2.5);
});

test('riddles: the words are whole, seven different ones in a game, the quick right answer counts most, no answer is known early', () => {
  for (const r of RIDDLES) { assert.ok(r.en && r.hi && r.a.length === 4 && r.a.every((x) => x[0] && x[1])); assert.equal(new Set(r.a.map((x) => x[0])).size, 4, r.en); assert.equal(new Set(r.a.map((x) => x[1])).size, 4, r.hi); }
  const { W, ps: [a, b, c] } = world(3); W.room.hour = 21;                  // by night too
  assert.ok(W.room.handle('p0', { t: 'riddle' })); W.put(c, [V.sabha.at[0], V.sabha.at[1] - 100, 0]); assert.equal(W.room.handle('p2', { t: 'riddle' }), false); assert.equal(W.why('p2'), 'work_sabha');
  assert.ok(W.room.handle('p1', { t: 'riddle' })); W.room.handle('p0', { t: 'go' }); W.room.handle('p1', { t: 'go' });
  const asked = new Set();
  for (let n = 1; n <= R.RIDDLE.n; n++) {
    const q = W.last('p0', 'riddle_q'); assert.equal(q.n, n); assert.ok(!('right' in q)); asked.add(q.en); const right = q.a.findIndex((x) => x[0] === RIDDLES.find((r) => r.en === q.en).a[0][0]);
    W.wait(1000); assert.ok(W.room.handle('p0', { t: 'ans', n, i: right })); assert.equal(W.room.handle('p0', { t: 'ans', n, i: (right + 1) % 4 }), false, 'one answer');
    assert.equal(W.evs('p1', 'riddle_in').at(-1).i, undefined); for (const bad of [-1, 4, 1.5, '1', null]) assert.equal(W.room.handle('p1', { t: 'ans', n, i: bad }), false);
    if (n % 2) { W.wait(6000); assert.ok(W.room.handle('p1', { t: 'ans', n, i: right })); } else W.wait(R.RIDDLE.askS * 1000 - 900);
    const res = W.last('p1', 'riddle_a'); assert.equal(res.right, right); assert.ok(res.got.p0 > R.RIDDLE.right && res.got.p0 > res.got.p1);
    W.wait(R.RIDDLE.showS * 1000 + 60);
  }
  const end = W.last('p1', 'riddle_end'); assert.equal(asked.size, 7); assert.equal(end.order[0].id, 'p0'); assert.ok(a.purse === 4 && b.purse === 2 && a.jaya === 1); assert.equal(W.room.riddle, null);
  assert.ok(W.room.handle('p1', { t: 'riddle' })); W.room.handle('p1', { t: 'go' }); assert.ok(!asked.has(W.last('p1', 'riddle_q').en), 'another game: other questions');
  assert.ok(W.room.handle('p1', { t: 'quit' })); assert.equal(W.room.riddle, null);
});

test('the night: with all in the Sabha it goes by quickly; with one outside it does not', () => {
  const { W, ps: [a] } = world(2); W.room.hour = 20; W.wait(20000); const quick = W.room.hour - 20; assert.equal(W.evs('p0', 'resting').length, 1);
  W.put(a, [V.sabha.at[0], V.sabha.at[1] - 200, 0]); W.room.hour = 20; W.wait(20000); assert.ok(quick > (W.room.hour - 20) * 4.5);
});

for (const kind of ['raid', 'escort', 'defend']) for (const n of [1, 3, 8]) test(`the work "${kind}" from start to finish with ${n}: won by ordinary players, long enough, never stuck`, () => {
  let won = 0; const mins = [];
  for (let g = 0; g < 4; g++) {
    const { W, ps } = world(n, 11 + g * 17); assert.ok(W.room.handle('p0', { t: 'contract', kind })); const C = W.room.contract;
    const bots = ps.map((p) => bot(W, p, 0.6, W.rand)); for (const p of ps) { W.room.handle(p.id, { t: 'travel', to: kind }); W.st(p); }
    const t0 = W.t; let most = 0;
    while (W.room.contract && W.t - t0 < 16 * 60000) W.wait(100, () => { if (!W.room.contract) return; const at = C.cart ? C.cart.p : W.room.workAt(kind); most = Math.max(most, W.room.fighters().length); bots.forEach((b, i) => b([at[0] + 3 + i * 0.8, at[1] + 1, 0])); });
    const end = W.last('p0', 'contract_end'); assert.ok(end, 'it ended'); assert.ok(most <= R.BANDIT.most); mins.push((W.t - t0) / 60000);
    if (end.won) { won++; assert.equal(C.wave, C.of, 'every wave came'); assert.ok(ps[0].purse >= R.CONTRACTS[kind].pay && ps[0].purse < 40, 'pay ' + ps[0].purse); assert.equal(W.evs('p0', 'wave').length, C.of); }
  }
  assert.ok(won >= 2, `won ${won} of 4`); const m = mins.reduce((x, y) => x + y) / 4; assert.ok(m > 1.5 && m < 8, 'minutes ' + mins.map((x) => x.toFixed(1)));
});

test('on high ground a torch bearer can be struck too, also while he goes for the store', () => {
  const { W, ps: [a] } = world(1); assert.ok(W.room.handle('p0', { t: 'contract', kind: 'defend' })); W.room.handle('p0', { t: 'travel', to: 'defend' }); W.st(a);
  const C = W.room.contract; W.put(a, [a.p[0], a.p[1], 14.3]); W.wait(1000);
  let b = null; for (let i = 0; i < 4000 && !b; i++) { a.hp = 100; C.store.hp = C.store.max; for (const x of C.bandits.values()) if (x.kind !== 'torch' && x.st === 'fight') x.st = 'gone'; W.wait(100); b = [...C.bandits.values()].find((x) => x.kind === 'torch' && x.st === 'fight'); }
  assert.ok(b, 'a torch bearer came'); W.wait(500); W.put(a, [b.p[0] + 1, b.p[1], 14.3]); W.face(a, b); W.wait(1000); W.put(a, [b.p[0] + 1, b.p[1], 14.3]); W.face(a, b); const hp = b.hp;
  assert.ok(hit(W, a, b), W.why('p0')); assert.ok(b.hp < hp); assert.equal(b.p[2], 14.3);
});

// ---------------------------------------------------------------- the holes the review of 22 Dec found, closed
test('no win from the air: a height far off after a travel is refused, and no bout is asked or taken from above', () => {
  const { W, ps: [a, b] } = world(2), at = [V.sabha.at[0], V.sabha.at[1] - 90]; a.placed = false;
  assert.equal(W.st(a, { p: [a.p[0], a.p[1], 2500] }), false); assert.ok(Math.abs(a.p[2]) < 30); assert.ok(W.st(a));
  W.put(a, [at[0], at[1], 8 + R.DUEL.leaveH]); W.put(b, [at[0] + 1, at[1], 0]); W.room.handle('p0', { t: 'duel', to: 'p1', kind: 'sword' }); assert.equal(W.why('p0'), 'far');
  W.put(a, [at[0], at[1], 0]); W.face(a, b); W.face(b, a); assert.ok(W.room.handle('p0', { t: 'duel', to: 'p1', kind: 'sword' })); W.put(a, [at[0], at[1], 20]);
  assert.equal(W.room.handle('p1', { t: 'answer', id: W.last('p1', 'duel_ask').id, yes: true }), false);
});

test('he who strikes once and rides off loses; rolls cost breath and no blow falls out of a roll', () => {
  const { W, a, b } = bout(); hit(W, a, b); W.put(a, [a.p[0] - 20, a.p[1], 0]); W.wait(9000, () => W.st(a, { mv: 'horse' })); assert.equal(W.last('p0', 'duel_end').win, 'p1');
  const g = bout(); let n = 0; for (let i = 0; i < 60; i++) { g.W.wait(100); g.W.face(g.b, g.a, { at: i % 5 < 2 ? 'roll' : '' }); if (g.W.t - g.b.rollT < 60) { n++; assert.equal(hit(g.W, g.b, g.a), false); assert.equal(g.W.why('p1'), 'stagger'); } }
  assert.ok(n >= 3 && n < 9, 'rolls in six seconds: ' + n);
});

test('the race: nobody rides ahead before the conch; the work leaves out who wants no disturbance; joining and leaving is not a drum', () => {
  const { W, ps: [a, b] } = world(2), { start: S, post: P } = V.race, u = [(P[0] - S[0]) / R.dist2(S, P), (P[1] - S[1]) / R.dist2(S, P)];
  W.room.handle('p1', { t: 'dnd', on: true }); assert.ok(W.room.handle('p0', { t: 'contract', kind: 'raid' })); assert.ok(!W.room.contract.team.has('p1')); assert.ok(W.room.handle('p0', { t: 'quit' }));
  let ok = 0; for (let i = 0; i < 20; i++) { W.wait(100); if (W.room.handle('p0', { t: 'contract', kind: 'raid' })) ok++; W.room.handle('p0', { t: 'quit' }); } assert.ok(ok <= 3, 'began ' + ok); W.wait(11000);
  W.put(a, [S[0], S[1], 0]); W.st(a, { mv: 'horse' }); assert.ok(W.room.handle('p0', { t: 'race' })); let along = 0;
  for (let i = 1; i < 60; i++) { W.wait(100); const q = [a.p[0] + u[0], a.p[1] + u[1], 0]; W.st(a, { mv: 'horse', p: q }); along = Math.max(along, W.room.overLine(a.p)); } assert.ok(along < 6, 'past the line: ' + along); void b;
});

test('names: a story or office name with digits is the same name; a phone number is no name', () => {
  for (const n of ['Admin1', 'Sabha 1', 'Krishna7', '9876543210a', 'Arjuna १']) assert.equal(R.cleanName(n).ok, false, n);
  for (const n of ['Veer 2', 'Bala07', 'वीर १']) assert.equal(R.cleanName(n).ok, true, n);
});
