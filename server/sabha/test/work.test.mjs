// The middle and the end of the work (server/sabha/work.js): what needs hands (the wheel, the fire, the tied herdsman), the
// chief's call to fight one against one, the honours and the word for each; and what a page must not be able to do with them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../room.js';
import { loadVenues } from '../venues.js';
import * as R from '../rules.js';

const V = loadVenues();
function work(kind, n, seed = 5) {
  let T = 1e6, s = seed, seq = 0; const box = new Map(), rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const room = new Room({ code: 'K7Q2M', venues: V, now: () => T, rand, dev: true, send: (id, m) => { if (!box.has(id)) box.set(id, []); box.get(id).push(m); } }); room.hour = 9;
  const W = {
    room, get t() { return T; }, wait(ms, each) { const end = T + ms; while (T < end) { T += 50; room.tick(); if (each) each(); } },
    st: (p, x = {}) => room.handle(p.id, { t: 'st', seq: ++seq, p: [...p.p], yaw: p.yaw, mv: 'foot', w: 'sword', dr: 1, ...x }),
    face: (p, q, x = {}) => W.st(p, { yaw: Math.atan2(q.p[0] - p.p[0], -(q.p[1] - p.p[1])), ...x }), put(p, at) { p.p = [at[0], at[1], 0]; p.budget = 10; },
    evs: (id, e) => (box.get(id) || []).filter((m) => m.t === 'ev' && m.e === e), last: (id, e) => W.evs(id, e).at(-1), why: (id) => (box.get(id) || []).filter((m) => m.t === 'no').at(-1)?.why,
  };
  const ps = []; for (let i = 0; i < n; i++) { const p = room.add({ id: 'p' + i, name: 'Veer ' + i, kingdom: 'kuru' }); W.st(p); ps.push(p); }
  assert.ok(room.handle('p0', { t: 'contract', kind })); const C = room.contract, at = C.cart ? C.cart.p : room.workAt(kind); ps.forEach((p, i) => { W.put(p, [at[0] + 4 + i, at[1] + 2]); p.placed = false; W.st(p); });
  W.C = C; W.none = () => { C.bandits.clear(); C.more = null; }; W.job = (k) => [...C.jobs.values()].find((j) => j.kind === k);
  // straight to the chief's wave, all of them at his side
  W.chief = () => { C.wave = C.of - 1; W.none(); C.restT = 1; C.waveT = 1; if (C.cart) C.cart.moved = C.cart.total * 0.9; C.jam = 1; W.wait(200); if (C.kind === 'defend') { C.waveT = T - 1e6; W.wait(100); } const c = [...C.bandits.values()].find((b) => b.kind === 'chief'); assert.ok(c, 'the chief came'); return c; };
  W.calm = () => { for (const p of ps) p.hp = 100; if (C.store) C.store.hp = C.store.max; };
  return { W, C, ps, room };
}
const hit = (W, p, b, kind = 'heavy') => { W.put(p, [b.p[0] + 1, b.p[1]]); W.face(p, b); return W.room.handle(p.id, { t: 'hit', target: b.id, kind }); };

test('the call: all stand still while he asks; then one against one; beaten, his men lay down arms and the word is an honour', () => {
  const { W, C, ps: [a, b], room } = work('raid', 2); C.tally.set('p1', { beat: 3, bound: 0, raised: 0, hands: 0, water: 0, duel: 0 });
  const ch = W.chief(); W.put(a, [ch.p[0] + 3, ch.p[1]]); W.put(b, [ch.p[0] + 4, ch.p[1] + 1]); W.wait(100);
  const call = W.last('p0', 'call'); assert.equal(call.to, 'p1', 'he who has beaten the most is called'); assert.equal(room.snapshot().du[1], 'p1');
  const hp = [a.hp, b.hp]; W.wait(4000); assert.deepEqual([a.hp, b.hp], hp, 'nobody strikes while he asks'); assert.equal(hit(W, b, ch), false); assert.equal(W.why('p1'), 'parley');
  assert.equal(room.handle('p0', { t: 'call', yes: true }), false, 'another cannot answer for him'); W.put(b, [ch.p[0] + 4, ch.p[1]]); assert.ok(room.handle('p1', { t: 'call', yes: true })); assert.equal(room.handle('p1', { t: 'call', yes: true }), false, 'once');
  const D = C.call; assert.equal(ch.hp, R.CALL.hp); W.wait(900); assert.equal(hit(W, a, ch), false); assert.equal(W.why('p0'), 'adharma_one');
  const man = room.fighters().find((x) => x !== ch); W.wait(900); assert.equal(hit(W, b, man), false); assert.equal(W.why('p1'), 'adharma_one');
  W.put(b, D.ring.at); W.put(a, [D.ring.at[0] + 12, D.ring.at[1]]);
  // for a while nobody but the chief strikes b, and he stays in the ring; the others stay out of it
  for (let i = 0; i < 40; i++) { W.wait(200); W.calm(); W.put(b, D.ring.at); assert.ok(R.dist2(ch.p, D.ring.at) <= D.ring.r); for (const x of room.fighters()) if (x !== ch) assert.ok(R.dist2(x.p, D.ring.at) > D.ring.r); }
  assert.ok(W.evs('p1', 'hurt').filter((m) => m.to === 'p1').every((m) => m.by === ch.id)); assert.ok(W.evs('p1', 'hurt').some((m) => m.to === 'p1'), 'the chief strikes');
  for (let i = 0; i < 40 && ch.st === 'fight'; i++) { W.wait(1500); W.calm(); assert.ok(hit(W, b, ch), W.why('p1')); }
  assert.equal(W.evs('p0', 'earnest').length, 1); assert.equal(W.last('p0', 'call_won').id, 'p1'); assert.equal(room.fighters().length, 0); assert.equal(C.call, null); assert.equal(C.more, null);
  W.wait(R.CONTRACTS.raid.maxS * 100, () => { for (const x of C.bandits.values()) if (x.st === 'yielded') { W.put(b, x.p); room.handle('p1', { t: 'bind', target: x.id }); } });
  const end = W.last('p0', 'contract_end'); assert.ok(end.won); assert.deepEqual(end.honours, ['word', 'mercy']); assert.deepEqual(end.tally.find((x) => x[0] === 'p1').slice(0, 2), ['p1', 'duel']);
});

test('the call: refused, unanswered, lost by a fall, by leaving the ring, by leaving the room: the fight goes on for all', () => {
  const start = (n = 2) => { const x = work('raid', n), ch = x.W.chief(); x.ps.forEach((p, i) => x.W.put(p, [ch.p[0] + 3 + i, ch.p[1]])); x.W.wait(100); return { ...x, ch }; };
  let { W, C, ps: [a, b], room, ch } = start(); const first = C.call.to; assert.ok(room.handle(first, { t: 'call', yes: 'yes' }), 'anything but true is a no'); assert.notEqual(C.call.to, first, 'the next is asked');
  W.wait(R.CALL.askS * 1000 + 200); assert.equal(C.call, null); assert.equal(W.evs('p0', 'call_off').length, 1); W.wait(5000); assert.equal(W.evs('p0', 'call').length, 2, 'he does not ask again'); W.wait(900); W.calm(); assert.ok(hit(W, a, ch) || hit(W, b, ch), W.why('p0'));
  ({ W, C, room, ch } = start(1)); room.handle('p0', { t: 'call', yes: true }); room.players.get('p0').hp = 1; W.wait(20000, () => W.put(room.players.get('p0'), room.contract && C.call ? C.call.ring.at : [ch.p[0], ch.p[1]])); assert.equal(W.last('p0', 'call_lost').why, 'fell');
  ({ W, C, room, ch } = start()); let p = room.players.get(C.call.to); room.handle(p.id, { t: 'call', yes: true }); const at = [C.call.ring.at[0] + 12, C.call.ring.at[1]]; W.wait((R.CALL.startS + R.CALL.outS) * 1000 + 500, () => { p.hp = 100; W.put(p, at); }); assert.equal(W.last('p0', 'call_lost').why, 'ring'); assert.equal(ch.st, 'fight');
  ({ W, C, room, ch } = start()); p = room.players.get(C.call.to); room.handle(p.id, { t: 'call', yes: true }); room.remove(p.id); W.wait(200); assert.equal(C.call, null); assert.ok(room.contract, 'the other fights on');
});

test('the wheel: the carts stand till it is on; one lifts it slowly, two quickly; a blow or a strike breaks it off', () => {
  const time = (n) => {
    const { W, C, ps, room } = work('escort', n); C.wave = 1; W.none(); C.cart.moved = C.cart.total * (R.JAM.at + 0.01); W.wait(100); W.none(); const j = W.job('wheel'); assert.ok(j, 'the wheel came off'); const m = C.cart.moved; C.jam = W.t + 1e9;
    for (const p of ps) { W.put(p, [C.cart.p[0] + 2, C.cart.p[1]]); W.st(p); assert.ok(room.handle(p.id, { t: 'help', target: j.id }), W.why(p.id)); } const t = W.t; while (C.jobs.size && W.t - t < 60000) W.wait(100); assert.ok(C.cart.moved - m < 0.3, 'it stood'); W.wait(1000); assert.ok(C.cart.moved > m, 'it rolls again'); return (W.t - t) / 1000 - 1;
  };
  const one = time(1), two = time(2), eight = time(8); assert.ok(Math.abs(one - R.HANDS.wheel.one) < 0.4, one); assert.ok(Math.abs(two - R.HANDS.wheel.two) < 0.4, two); assert.equal(eight, two);
  const { W, C, ps: [a], room } = work('escort', 1); C.wave = 1; W.none(); C.cart.moved = C.cart.total * 0.52; W.wait(100); W.none(); const j = W.job('wheel'); W.put(a, [C.cart.p[0] + 2, C.cart.p[1]]); W.st(a); room.handle('p0', { t: 'help', target: j.id }); W.wait(3000); const k = j.k; assert.ok(k > 0.1);
  assert.equal(room.snapshot().ps[0].at(-1), 2, 'the others see him at it'); room.handsOff(a, true); W.wait(3000); assert.ok(j.k < k && j.k > 0, 'what was lifted sinks slowly');
});

test('the fire: a pot at the well, poured on the fire; a blow that lands spills it; the grain burns till then', () => {
  const { W, C, ps: [a], room } = work('defend', 1); W.wait(100); const well = W.job('well'); room.lightFire({ id: 'b1', p: [C.store.p[0] + 5, C.store.p[1], 0] }); const f = W.job('fire'); C.waveT = W.t + 1e9; C.restT = W.t + 1e9;
  const hp = C.store.hp; W.wait(5000); assert.ok(Math.abs(hp - C.store.hp - 5 * R.FIRE.burn) < 0.3); W.put(a, f.p); W.st(a); assert.equal(room.handle('p0', { t: 'help', target: f.id }), false); assert.equal(W.why('p0'), 'no_water');
  const draw = () => { W.put(a, well.p); W.st(a); W.wait(500); assert.ok(room.handle('p0', { t: 'help', target: well.id }), W.why('p0')); W.wait(1600); assert.ok(a.pot); };
  draw(); assert.equal(room.handle('p0', { t: 'help', target: well.id }), false); assert.equal(W.why('p0'), 'has_water'); room.banditBlow({ id: 'b9', kind: 'man', p: [a.p[0] + 1, a.p[1], 0], yaw: Math.atan2(-1, 0) }, R.BANDITS.man, a, W.t, C.store); assert.equal(a.pot, false, 'spilled'); assert.equal(W.evs('p0', 'spilled').length, 1);
  draw(); W.put(a, f.p); W.st(a); W.wait(500); const was = C.store.hp; assert.ok(room.handle('p0', { t: 'help', target: f.id })); W.wait(1200); assert.equal(W.job('fire'), undefined); assert.equal(a.pot, false); assert.ok(C.store.hp > was); assert.equal(C.tally.get('p0').water, 1);
  for (let i = 0; i < 9; i++) room.lightFire({ id: 'b1', p: [C.store.p[0] + Math.cos(i) * 5, C.store.p[1] + Math.sin(i) * 5, 0] }); assert.ok([...C.jobs.values()].filter((j) => j.kind === 'fire').length <= R.FIRE.most);
});

test('the herdsmen: one tied, two for four players; untied in time they are an honour, else they are led away', () => {
  const go = (n) => { const x = work('raid', n); x.C.wave = 1; x.W.none(); x.C.restT = 1; x.W.wait(100); assert.equal(x.C.wave, 2); return { ...x, jobs: [...x.C.jobs.values()] }; };
  assert.equal(go(2).jobs.length, 1); const { W, C, ps, room, jobs } = go(4); assert.equal(jobs.length, 2); assert.equal(C.held, 2);
  const posted = [...C.bandits.values()].filter((b) => b.post); assert.ok(posted.length >= 2, 'guarded'); W.none(); C.restT = W.t + 1e9;
  W.put(ps[0], jobs[0].p); W.st(ps[0]); room.handle('p0', { t: 'help', target: jobs[0].id }); W.wait(R.HANDS.free.one * 1000 + 200); assert.equal(C.freed, 1); assert.deepEqual(W.last('p1', 'freed').by, ['p0']);
  W.wait(R.CAPTIVE.tillS * 1000); assert.equal(C.jobs.size, 0); assert.equal(W.evs('p1', 'taken').length, 1); assert.equal(C.freed, 1);
});

test('abuse: hands from afar, from the saddle, for another room\'s job, by one who fell, by a stranger to the work, like a drum', () => {
  const { W, C, ps: [a, b], room } = work('defend', 2); W.wait(100); const well = W.job('well'), help = (id, target = well.id) => { const ok = room.handle(id, { t: 'help', target }); return ok || W.why(id); };
  W.put(a, [well.p[0] + 40, well.p[1]]); W.st(a); assert.equal(help('p0'), 'far'); assert.equal(help('p0', 'j999'), 'who'); assert.equal(help('p0', '__proto__'), 'who');
  W.put(a, well.p); W.st(a, { mv: 'horse' }); assert.notEqual(help('p0'), true); a.mv = 'foot'; a.st = 'down'; assert.equal(help('p0'), 'down'); a.st = 'ok'; assert.equal(help('p0'), true);
  W.wait(R.HANDS.well.one * 1000 + 100); a.pot = false; a.hand = null; let n = 0; for (let i = 0; i < 100; i++) { a.hand = null; if (room.handle('p0', { t: 'help', target: well.id })) n++; W.wait(50); } assert.ok(n <= 14, 'at most two or three a second: ' + n);
  room.handle('p1', { t: 'quit' }); W.put(b, well.p); assert.equal(help('p1'), 'who');
  assert.equal(room.handle('p0', { t: 'call', yes: true }), false); assert.equal(W.why('p0'), 'gone');
  // running about he does not lift: he must stand by it; and gone from the line he lets go
  a.hand = null; W.wait(500); W.put(a, well.p); help('p0'); W.put(a, [well.p[0] + 10, well.p[1]]); W.wait(100); assert.equal(a.hand, null); assert.equal(a.pot, false);
});

test('the end: each has a word of his own, help before blows; once more at the place, but only the same work, by the same, soon', () => {
  const { W, C, ps, room } = work('defend', 4); for (const p of ps) C.came.set(p.id, 60); const T = (x) => ({ beat: 0, bound: 0, raised: 0, hands: 0, water: 0, duel: 0, ...x });
  C.tally.set('p0', T({ beat: 9, raised: 2 })); C.tally.set('p1', T({ beat: 7, raised: 1 })); C.tally.set('p2', T({ beat: 1, water: 1 })); const word = room.praise();
  assert.deepEqual(new Map(word.map((x) => [x[0], x[1]])), new Map([['p0', 'raised'], ['p2', 'water'], ['p1', 'beat'], ['p3', 'stood']])); room.endContract(false, 'store'); W.wait(500);
  assert.equal(room.handle('p0', { t: 'contract', kind: 'raid' }), false); assert.equal(W.why('p0'), 'work_sabha'); ps[1].p = [...V.race.start, 0];
  assert.ok(room.handle('p0', { t: 'contract', kind: 'defend' }), W.why('p0')); assert.deepEqual([...room.contract.team].sort(), ['p0', 'p2', 'p3'], 'he who has gone away is not taken along'); room.endContract(false, 'store');
  W.wait(R.AGAIN.s * 1000 + 100); assert.equal(room.handle('p0', { t: 'contract', kind: 'defend' }), false); assert.equal(W.why('p0'), 'work_sabha');
});
