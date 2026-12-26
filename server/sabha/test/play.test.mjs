// Honest players on bad lines, 3 to 8 of them, in one room with a clock of its own: nobody is put back, thrown out or
// held up for being slow, silent, late or idle (doc 19, "Playing with 3 to 8").   node --test (in server/sabha)
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../server.js';
import { Room } from '../room.js';
import { loadVenues } from '../venues.js';
import { connect } from './client.mjs';
import * as R from '../rules.js';

const V = loadVenues();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 4000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) return false; await sleep(20); } return true; };
const hello = (name) => ({ name, kingdom: 'kuru', proto: R.PROTO });
const st = (p, seq = 1) => ({ t: 'st', seq, p, yaw: 0, mv: 'foot', w: 'fists' });

test('eight players on poor phone lines sprint, ride and turn for two minutes: not one is put back', () => {
  let T = 1e6, k = 7; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647); const fixes = [];
  const room = new Room({ code: 'K7Q2M', venues: V, now: () => T, rand: rnd, send: (id, m) => { if (m.t === 'fix') { const q = room.players.get(id); fixes.push([id, m.why, q.mv, Math.round(q.budget), Math.round(q.up), T]); } } });
  const B = [];
  for (let i = 0; i < 8; i++) { const p = room.add({ id: 'p' + i, name: 'Veer ' + i, kingdom: 'kuru' }); B.push({ id: p.id, at: [...p.p], yaw: rnd() * 6, mv: i % 3 === 0 ? 'horse' : 'foot', v: i % 3 === 0 ? 12.2 : 6.6, q: [], free: 0, seq: 0, z: 0 }); }
  for (let step = 0; step < 2400; step++) {
    T += 50;
    for (const b of B) {
      if (step % 2 === 0) {                              // the page's own world: always on time
        if (rnd() < 0.02) b.yaw = rnd() * 6; const s = b.v * 0.1; b.at = [b.at[0] + Math.sin(b.yaw) * s, b.at[1] - Math.cos(b.yaw) * s, b.z = Math.max(0, b.z + (rnd() - 0.5) * 0.5)];
        if (R.dist2(b.at, V.sabha.at) > 600) b.yaw = Math.atan2(V.sabha.at[0] - b.at[0], -(V.sabha.at[1] - b.at[1]));
        // the line: 40-190 ms, now and then a stall of up to 2.5 s after which everything comes at once, in order (TCP)
        if (rnd() < 0.006) b.free = T + 500 + rnd() * 2000;
        b.free = Math.max(b.free, T + 40 + rnd() * 150); b.q.push([b.free, { t: 'st', seq: ++b.seq, p: b.at.map((x) => Math.round(x * 100) / 100), yaw: b.yaw, mv: b.mv, w: 'fists', dr: 0 }]);
      }
      while (b.q.length && b.q[0][0] <= T) room.handle(b.id, b.q.shift()[1]);
    }
    room.tick();
  }
  assert.deepEqual(fixes, []);
  for (const b of B) assert.ok(R.dist2(room.players.get(b.id).p, b.at) < b.v * 3, 'the server knows where he is');
});

test('a phone asleep (a call, no signal): gone from sight after 10 s, back with his next word, his place let go after 2 min', async () => {
  let T = Date.now();
  const S = await startServer({ port: 0, now: () => T, limits: { idleS: 1000 } });
  try {
    const a = await connect(S.port); a.send({ t: 'make', ...hello('Veer') }); const wa = await a.next((m) => m.t === 'welcome'); a.send(st(wa.you.p));
    const b = await connect(S.port); b.send({ t: 'join', code: wa.code, ...hello('Bala') }); const wb = await b.next((m) => m.t === 'welcome'); b.send(st(wb.you.p)); await sleep(100);
    const room = S.rooms.get(wa.code); room.pay(room.players.get(wb.id), 7, 'test');
    const skip = async (ms) => { for (let left = ms; left > 0; left -= 5000) { T += Math.min(left, 5000); a.send({ t: 'ping', c: 1 }); await sleep(60); } };
    a.drop(); await skip(11000); assert.ok(await a.next((m) => m.e === 'away' && m.id === wb.id)); assert.equal(b.closed, null, 'his line stays open');
    await sleep(150); a.drop(); assert.ok(!(await a.next((m) => m.t === 'snap')).ps.some((x) => x[0] === wb.id), 'no statue in the room');
    b.drop(); b.send(st(wb.you.p, 2)); const back = await b.next((m) => m.t === 'welcome'); assert.equal(back.resume, true); assert.equal(back.you.purse, 7); assert.equal(back.id, wb.id);
    await a.next((m) => m.e === 'back'); b.send(st(back.you.p, 3)); await sleep(100); assert.equal(room.players.get(wb.id).away, false);
    // asleep for longer than his place is kept: told so when he wakes, not left in a room that does not know him
    await skip(11000 + R.HOLD.s * 1000 + 12000); assert.ok(!room.players.has(wb.id)); b.send(st(wb.you.p, 4)); assert.ok(await until(() => b.closed === 1001)); assert.equal(S.stats.errors, 0);
    a.close();
  } finally { await S.close(); }
});

test('eight come, a ninth does not fit; they go and come in any order; the maker\'s place passes on; the last one closes it', async () => {
  const S = await startServer({ port: 0, limits: { connPerIp: 40, joinPerMin: 100 } });
  try {
    const cs = []; const a = await connect(S.port); a.send({ t: 'make', ...hello('Veer') }); a.w = await a.next((m) => m.t === 'welcome'); cs.push(a); const code = a.w.code;
    const enter = async (name) => { const c = await connect(S.port); c.send({ t: 'join', code, ...hello(name) }); c.w = await c.next((m) => m.t === 'welcome' || m.t === 'no'); return c; };
    for (let i = 1; i < 8; i++) cs.push(await enter('Veer')); const room = S.rooms.get(code);
    assert.equal(new Set([...room.players.values()].map((p) => p.name)).size, 8, 'eight names'); const spots = [...room.players.values()].map((p) => p.p); for (let i = 0; i < 8; i++) for (let j = 0; j < i; j++) assert.ok(R.dist2(spots[i], spots[j]) > 1, 'nobody stands in another');
    assert.equal((await enter('Late')).w.why, 'full');
    for (const i of [0, 3, 5]) cs[i].send({ t: 'leave' }); assert.ok(await until(() => room.size === 5)); assert.equal(room.owner, cs[1].w.id);
    const more = [await enter('Devi'), await enter('Ravi'), await enter('Usha')]; assert.ok(more.every((c) => c.w.t === 'welcome')); const s2 = [...room.players.values()].map((p) => p.p); for (let i = 0; i < 8; i++) for (let j = 0; j < i; j++) assert.ok(R.dist2(s2[i], s2[j]) > 1, 'nor one who comes later');
    // each is told the same people
    for (const c of [cs[1], more[2]]) { c.drop(); const s = await c.next((m) => m.t === 'snap'); assert.deepEqual(s.ps.map((x) => x[0]).sort(), [...room.players.keys()].sort()); }
    for (const c of [...cs, ...more]) c.send({ t: 'leave' }); assert.ok(await until(() => room.size === 0)); assert.equal(room.owner, null); assert.equal(S.stats.errors, 0);
  } finally { await S.close(); }
});

test('all lines of a room drop at once (the Wi-Fi restarts) and all come back', async () => {
  const S = await startServer({ port: 0 });
  try {
    const code = await (async () => { const a = await connect(S.port); a.send({ t: 'make', ...hello('Veer') }); const w = await a.next((m) => m.t === 'welcome'); a.w = w; return [a, w.code]; })(); const cs = [code[0]];
    for (let i = 0; i < 7; i++) { const c = await connect(S.port); c.send({ t: 'join', code: code[1], ...hello('Bala ' + i) }); c.w = await c.next((m) => m.t === 'welcome'); cs.push(c); }
    for (const c of cs) c.sock.destroy(); const room = S.rooms.get(code[1]); assert.ok(await until(() => [...room.players.values()].every((p) => p.away)));
    const back = await Promise.all(cs.map(async (c) => { const d = await connect(S.port); d.send({ t: 'rejoin', code: code[1], token: c.w.token, proto: R.PROTO }); return (await d.next((m) => m.t === 'welcome' || m.t === 'no')); }));
    assert.deepEqual(back.map((w) => w.id), cs.map((c) => c.w.id)); assert.equal(room.size, 8);
  } finally { await S.close(); }
});
