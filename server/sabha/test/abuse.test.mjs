// Ways to crash, flood or cheat the server, each tried here and refused (doc 19, "Kept safe").   node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { startServer, addressKey } from '../server.js';
import { Room } from '../room.js';
import { loadVenues } from '../venues.js';
import { connect } from './client.mjs';
import { lerpAngle } from '../../../preview/src/net/sabha_net.js';
import * as R from '../rules.js';

const V = loadVenues();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hello = (name, kingdom = 'kuru') => ({ name, kingdom, proto: R.PROTO });
const make = async (S, name = 'Veer') => { const c = await connect(S.port); c.send({ t: 'make', ...hello(name) }); const w = await c.next((m) => m.t === 'welcome'); return Object.assign(c, { w }); };
const join = async (S, code, name) => { const c = await connect(S.port); c.send({ t: 'join', code, ...hello(name) }); const w = await c.next((m) => m.t === 'welcome' || m.t === 'no'); return Object.assign(c, { w }); };
// a raw line: what is written, then what came back (cut off hard when `reset`)
const raw = (port, text, { reset = false, ms = 200 } = {}) => new Promise((ok) => { let got = ''; const s = net.connect(port, '127.0.0.1', () => { s.write(text); setTimeout(() => { if (reset) s.resetAndDestroy(); else s.destroy(); ok(got); }, reset ? 0 : ms); }); s.on('data', (d) => (got += d)); s.on('error', () => {}); });
const upgradeText = (p) => `GET ${p} HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Key: ${crypto.randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\n\r\n`;
const alive = async (S) => { const c = await make(S, 'Alive'); assert.ok(R.validCode(c.w.code)); c.send({ t: 'leave' }); };
async function withServer(opts, fn) { const S = await startServer({ port: 0, ...opts }); try { await fn(S); } finally { await S.close(); } }
const until = async (fn, ms = 3000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) return false; await sleep(20); } return true; };

test('crash: addresses that are no address, a null byte, a line reset in the middle', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sabha-abuse-')); fs.writeFileSync(path.join(dir, 'big.bin'), Buffer.alloc(3e6));
  await withServer({ siteDir: dir }, async (S) => {
    for (const p of ['//', '///x', '/%00', '/%', '/%ff', '/..%2f..%2fetc%2fpasswd', '/%2e%2e%2f', 'http://[', '*']) {
      assert.doesNotMatch(await raw(S.port, `GET ${p} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`, { ms: 60 }), / 200 /, p);
      await raw(S.port, upgradeText(p), { ms: 40 });
    }
    await raw(S.port, 'nonsense\r\n\r\n'); await raw(S.port, `POST /health HTTP/1.1\r\nHost: x\r\nContent-Length: 5\r\n\r\nhello`);
    for (let i = 0; i < 25; i++) { await raw(S.port, upgradeText('/nope') + 'x'.repeat(9000), { reset: true }); await raw(S.port, upgradeText('/sabha') + 'x'.repeat(9000), { reset: true }); await raw(S.port, 'GET /big.bin HTTP/1.1\r\nHost: x\r\n\r\n', { reset: true }); }
    await sleep(200); await alive(S); assert.equal(S.stats.errors, 0);
  });
  fs.rmSync(dir, { recursive: true, force: true });
});

// values no honest page sends, for every field of every message
const ODD = [null, true, 0, -1, 1.5, 1e308, -1e308, '', 'x', '__proto__', 'constructor', 'toString', 'hasOwnProperty', '\u0000', 'क'.repeat(300), [], [[]], [null, null, null], [1e308, 1e308, 1e308], {}, { toString: 1 }, { valueOf: 1, toString: null }, { length: 3 }, { __proto__: null, a: 1 }];
const FIELDS = { make: ['name', 'kingdom', 'proto'], join: ['code', 'name', 'kingdom', 'proto'], rejoin: ['code', 'token', 'proto'], ping: ['c'], st: ['seq', 'p', 'yaw', 'mv', 'w', 'dr', 'bk', 'lo', 'at', 'wl'], hit: ['target', 'kind', 'wall'], shoot: ['o', 'v'],
  duel: ['to', 'kind'], answer: ['id', 'yes'], yield: [], race: [], archery: [], go: [], quit: [], contract: ['kind'], join_contract: [], bind: ['target'], raise: ['target'], help: ['target'], call: ['yes'], say: ['w'], give: ['to', 'n'], travel: ['to'], dnd: ['on'], send_away: ['target'], dev: ['hour'], board: [] };

test('crash: every message with every kind of wrong value, in and out of a room: refused, no fault, the room lives', async () => {
  await withServer({ limits: { msgPerSec: 1e6, msgBurst: 1e6, joinPerMin: 1e6, makePerMin: 1e6, roomsPerIp: 1e6 } }, async (S) => {
    const a = await make(S), b = await join(S, a.w.code, 'Bala'); const room = S.rooms.get(a.w.code);
    // out of a room, as text over the line (it is where names and codes are read)
    for (const t of ['make', 'join', 'rejoin', 'st']) for (const f of FIELDS[t]) for (const v of ODD) {
      const good = { t, ...hello('Good'), code: a.w.code, token: 'x'.repeat(24), p: [1, 1, 1], yaw: 0, mv: 'foot', w: 'fists' }; good[f] = v;
      const c = await connect(S.port); c.send(good); const m = await c.next((x) => x.t === 'no' || x.t === 'welcome'); if (m.t === 'welcome') c.send({ t: 'leave' }); c.close();
      assert.equal(c.closed, null, `${t}.${f}`); await until(() => !S.lines.size || S.lines.size <= 2, 500);
    }
    // in the room, straight to its rules
    for (const [t, fields] of Object.entries(FIELDS)) for (const f of fields.length ? fields : ['x']) for (const v of ODD) {
      if (t === 'send_away') continue;
      const m = { t, p: [...room.players.get(b.w.id).p], yaw: 0, mv: 'foot', w: 'fists', target: a.w.id, to: a.w.id, kind: 'raid', o: [1, 1, 1], v: [1, 1, 10], n: 1, id: 'd1', hour: 9 }; m[f] = v;
      assert.doesNotThrow(() => room.handle(b.w.id, JSON.parse(JSON.stringify(m))), `${t}.${f} = ${JSON.stringify(v)}`);
    }
    for (const t of ['__proto__', 'constructor', '', 'x'.repeat(4000)]) assert.equal(room.handle(b.w.id, { t }), false);
    for (const text of ['null', '1', '"x"', '[]', '[[[[', '{"t":{}}', '{"t":["st"]}', '{"__proto__":{"t":"st"}}', '['.repeat(4000)]) b.send(text);
    await sleep(300);
    const p = room.players.get(b.w.id); assert.ok(p.p.every(Number.isFinite) && Number.isFinite(p.yaw) && Number.isFinite(p.hp));
    assert.equal(({}).t, undefined, 'no prototype was touched');
    assert.equal(S.stats.errors, 0); await alive(S);
  });
});

test('a fault in one room (a bug of ours) does not stop the server or the other rooms', async () => {
  await withServer({}, async (S) => {
    const a = await make(S), b = await make(S, 'Bala'); const keep = console.error; console.error = () => {};
    try {
      S.rooms.get(a.w.code).tick = () => { throw new Error('test'); }; S.rooms.get(a.w.code).handle = () => { throw new Error('test'); };
      a.send({ t: 'say', w: 'namaste' }); assert.ok(await until(() => a.closed !== null)); assert.equal(a.closed, 1011);
      assert.ok(await until(() => !S.rooms.has(a.w.code)), 'the broken room is closed');
      b.drop(); await b.next((m) => m.t === 'snap'); assert.ok(S.stats.errors > 0); await alive(S);
    } finally { console.error = keep; }
  });
});

test('flood: pings, empty pieces, long control frames, text that is not UTF-8, a binary message', async () => {
  await withServer({ limits: { connPerIp: 50 } }, async (S) => {
    const a = await make(S); for (let i = 0; i < 900; i++) a.raw(0x9, Buffer.alloc(0)); assert.ok(await until(() => a.closed !== null)); assert.equal(a.closed, 1008, 'pings');
    const b = await make(S, 'Bala'); b.sock.write(Buffer.concat([Buffer.from([0x01, 0x80, 0, 0, 0, 0]), ...Array(900).fill(Buffer.from([0x00, 0x80, 0, 0, 0, 0]))])); assert.ok(await until(() => b.closed !== null)); assert.equal(b.closed, 1008, 'empty pieces of a message that never ends');
    const cases = [[(c) => c.raw(0x9, Buffer.alloc(126)), 1002], [(c) => c.raw(0x8, Buffer.alloc(200)), 1002], [(c) => c.raw(0x1, Buffer.from([0x22, 0xff, 0xfe, 0x22])), 1007], [(c) => c.raw(0x2, Buffer.from('x')), 1003], [(c) => c.raw(0x3, Buffer.from('x')), 1002], [(c) => c.raw(0x0, Buffer.from('x')), 1002],
      [(c) => c.sock.write(Buffer.from([0xf1, 0x80, 0, 0, 0, 0])), 1002], [(c) => c.sock.write(Buffer.from([0x81, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0, 0, 0, 0])), 1009]];
    for (const [k, [fn, code]] of cases.entries()) { const c = await connect(S.port); fn(c); assert.ok(await until(() => c.closed !== null), `case ${k}`); assert.equal(c.closed, code, `case ${k}`); }
    await alive(S); assert.equal(S.stats.errors, 0);
  });
});

test('flood: a page that never reads is let go before its queue grows; meanwhile it skips snapshots', async () => {
  await withServer({ limits: { maxQueue: 60000, snapQueue: 700 } }, async (S) => {
    const a = await make(S); a.sock.pause();
    const conn = [...S.lines][0]; const real = conn.ws.sock.write.bind(conn.ws.sock);
    let queued = 0; Object.defineProperty(conn.ws.sock, 'writableLength', { get: () => queued }); conn.ws.sock.write = (d) => { queued += d.length; return real(d); };
    assert.ok(await until(() => S.stats.skipped > 5), 'snapshots skipped'); assert.ok(queued < 8000, `queued ${queued}`);
    for (let i = 0; i < 90 && conn.ws.open; i++) conn.ws.send('x'.repeat(1000));
    assert.equal(conn.ws.open, false, 'let go'); assert.ok(queued < 62000);
  });
});

test('flood: rooms from one address, lines at the door, joins and codes tried; nothing is kept for ever', async () => {
  let T = Date.now(); const now = () => T;
  await withServer({ now, limits: { roomsPerIp: 3, connPerIp: 60, makePerMin: 50, lobbyS: 5, look: 5, sweep: 10 } }, async (S) => {
    const cs = []; for (let i = 0; i < 3; i++) cs.push(await make(S));
    const d = await connect(S.port); d.send({ t: 'make', ...hello('Veer') }); assert.equal((await d.next((m) => m.t === 'no')).why, 'rate', 'a fourth standing room');
    // guessing codes: 20 tries a minute, then no answer but "slow down"
    const why = []; for (let i = 0; i < 25; i++) { d.send({ t: 'join', code: 'ZZZZ' + R.CODE_ABC[i], ...hello('Veer') }); why.push((await d.next((m) => m.t === 'no')).why); }
    assert.equal(why.filter((x) => x === 'code').length, R.LIMITS.joinPerMin); assert.equal(why.at(-1), 'rate');
    // a line that enters no room is closed after a while
    T += 6000; assert.ok(await until(() => d.closed !== null, 8000), 'the door is closed on it'); assert.equal(d.closed, 1001);
    // the lines drop without a word: places held 2 minutes, then the rooms go too (they stood for ever before)
    for (const c of cs) c.sock.destroy(); await until(() => S.lines.size === 0);
    assert.equal(S.rooms.size, 3); T += R.HOLD.s * 1000 + 1000; await sleep(200); assert.ok([...S.rooms.values()].every((r) => r.size === 0)); T += 61000; await until(() => S.rooms.size === 0); assert.equal(S.rooms.size, 0);
    assert.ok(await until(() => S.perIp.size === 0, 5000), 'the address is forgotten');
  });
});

test('one door per player: joining twice, a second room, leaving twice', async () => {
  await withServer({}, async (S) => {
    const a = await make(S), b = await make(S, 'Bala');
    a.send({ t: 'join', code: b.w.code, ...hello('Veer') }); assert.equal((await a.next((m) => m.t === 'no')).why, 'in_room');
    a.send({ t: 'make', ...hello('Veer') }); assert.equal((await a.next((m) => m.t === 'no')).why, 'in_room');
    a.send({ t: 'rejoin', code: a.w.code, token: a.w.token, proto: R.PROTO }); assert.equal((await a.next((m) => m.t === 'no')).why, 'in_room');
    assert.equal(S.rooms.get(a.w.code).size, 1); assert.equal(S.rooms.get(b.w.code).size, 1);
    a.send({ t: 'leave' }); a.send({ t: 'leave' }); await sleep(200); assert.equal(S.rooms.get(a.w.code).size, 0); assert.equal(S.stats.errors, 0);
  });
});

test('tokens: a stolen one does not work while its owner plays; it changes with each return; guesses fail; no one else sees it', async () => {
  let T = Date.now();
  await withServer({ now: () => T, limits: { joinPerMin: 100 } }, async (S) => {
    const a = await make(S), b = await join(S, a.w.code, 'Bala');
    assert.ok(!JSON.stringify([a.msgs, a.w]).includes(b.w.token), 'a is never told b\'s token');
    const thief = await connect(S.port); const ask = async (code, token) => { thief.send({ t: 'rejoin', code, token, proto: R.PROTO }); return thief.next((m) => m.t === 'no' || m.t === 'welcome'); };
    b.send({ t: 'say', w: 'ready' }); await sleep(100);
    assert.equal((await ask(a.w.code, b.w.token)).why, 'in_use'); assert.equal(b.closed, null, 'b plays on');
    for (const t of [undefined, null, '', 'x', {}, [], b.w.token.slice(0, 20), b.w.token + 'x', b.w.token.toLowerCase(), b.w.id, crypto.randomBytes(18).toString('base64url')]) assert.equal((await ask(a.w.code, t)).why, 'gone');
    assert.equal((await ask('ZZZZZ', b.w.token)).why, 'gone');
    // b's line drops and he returns: a new token; the old one is dead once he has spoken
    b.sock.destroy(); await a.next((m) => m.e === 'away');
    const b2 = await connect(S.port); b2.send({ t: 'rejoin', code: a.w.code, token: b.w.token, proto: R.PROTO }); const w2 = await b2.next((m) => m.t === 'welcome');
    assert.equal(w2.id, b.w.id); assert.notEqual(w2.token, b.w.token);
    b2.send({ t: 'say', w: 'ready' }); await sleep(100); b2.sock.destroy(); await a.next((m) => m.e === 'away');
    assert.equal((await ask(a.w.code, b.w.token)).why, 'gone', 'the old one');
    // the old line is dead but not closed (a phone that changed from Wi-Fi to mobile): after a few silent seconds he gets in
    const b3 = await connect(S.port); b3.send({ t: 'rejoin', code: a.w.code, token: w2.token, proto: R.PROTO }); const w3 = await b3.next((m) => m.t === 'welcome');
    T += (R.LIMITS.aliveS + 1) * 1000; const b4 = await connect(S.port); b4.send({ t: 'rejoin', code: a.w.code, token: w3.token, proto: R.PROTO }); assert.equal((await b4.next((m) => m.t === 'welcome')).id, b.w.id);
    assert.equal(S.rooms.get(a.w.code).size, 2);
  });
});

test('sent away: friends behind the same address may stay, come and come back; the one sent away may not', async () => {
  await withServer({}, async (S) => {
    const a = await make(S), b = await join(S, a.w.code, 'Bala'), c = await join(S, a.w.code, 'Chandra');
    a.send({ t: 'send_away', target: b.w.id }); assert.ok(await until(() => b.closed === 4001));
    assert.equal((await join(S, a.w.code, 'Bala')).w.why, 'sent_away'); assert.equal((await join(S, a.w.code, 'BALA')).w.why, 'sent_away');
    c.sock.destroy(); await a.next((m) => m.e === 'away');
    const c2 = await connect(S.port); c2.send({ t: 'rejoin', code: a.w.code, token: c.w.token, proto: R.PROTO }); assert.equal((await c2.next((m) => m.t === 'welcome' || m.t === 'no')).t, 'welcome');
    assert.equal((await join(S, a.w.code, 'Devi')).w.t, 'welcome');
  });
});

test('names: hidden, odd and towering characters', () => {
  for (const bad of ['', ' ', 'a', '\u200b\u200bab\u202e'.slice(0, 3), '😀😀😀', '<b>Veer</b>', 'Veer"', 'Vееr', 'Ｖｅｅｒ', 'V\u0301eer', '\u094d\u094d\u094d', '\u0902\u0902', 'क\u0902\u0902\u0902\u0902\u0902', 'Veer\u0902', '१२३', '...', "'-'", 'x'.repeat(17), 'x'.repeat(5000), {}, [], 5, null, undefined, { toString: 1 }])
    assert.equal(R.cleanName(bad).ok, false, JSON.stringify(bad));
  for (const good of ['Veer', 'Veer 2', 'वीर', 'लक्ष्मी', 'कृपाँ', 'श्रीकांत', 'सूर्या', 'Ravi K.', "D'Souza", 'Anne-Marie']) assert.deepEqual(R.cleanName(good), { ok: true, name: good }, good);
  assert.equal(R.cleanName('Ve\u200ber\u202e').name, 'Veer', 'hidden ones taken out');
});

test('behind a proxy each player has his own address; without TRUST_PROXY the header is not believed', async () => {
  assert.equal(addressKey('::ffff:1.2.3.4'), '1.2.3.4'); assert.equal(addressKey('2001:db8:1:2:3:4:5:6'), addressKey('2001:db8:1:2::9')); assert.notEqual(addressKey('2001:db8:1:2::1'), addressKey('2001:db8:1:3::1')); assert.equal(addressKey('nonsense'), '?'); assert.equal(addressKey('fe80::1%eth0'), 'fe80:0:0:0::/64');
  const withHeader = async (S, f) => { await raw(S.port, upgradeText('/sabha').replace('\r\n\r\n', `\r\nX-Forwarded-For: ${f}\r\n\r\n`), { ms: 60 }); };
  await withServer({ trustProxy: true }, async (S) => { const seen = []; const add = S.perIp.set.bind(S.perIp); S.perIp.set = (k, v) => { seen.push(k); return add(k, v); }; await withHeader(S, '9.9.9.9, 5.6.7.8'); await withHeader(S, 'nonsense'); assert.deepEqual(seen, ['5.6.7.8', '127.0.0.1']); });
  await withServer({}, async (S) => { const seen = []; const add = S.perIp.set.bind(S.perIp); S.perIp.set = (k, v) => { seen.push(k); return add(k, v); }; await withHeader(S, '5.6.7.8'); assert.deepEqual(seen, ['127.0.0.1']); });
});

// ---------------------------------------------------------------- cheats, step by step in one room
function bout(kind = 'sword') {
  let T = 1e6; const box = []; let seq = 0;
  const room = new Room({ code: 'K7Q2M', venues: V, now: () => T, rand: () => 0.5, dev: true, send: (id, m) => box.push([id, m]) });
  const G = { room, box, get t() { return T; }, wait(ms) { const end = T + ms; while (T < end) { T = Math.min(end, T + 50); room.tick(); } }, evs: (id, e) => box.filter(([i, m]) => i === id && m.e === e).map(([, m]) => m), nos: (id) => box.filter(([i, m]) => i === id && m.t === 'no').map(([, m]) => m.why),
    st: (p, x = {}) => room.handle(p.id, { t: 'st', seq: ++seq, p: [...p.p], yaw: p === G.a ? Math.PI / 2 : -Math.PI / 2, mv: 'foot', w: kind === 'wrestle' ? 'fists' : kind, dr: 1, ...x }), hit: (p, t, k = 'light') => room.handle(p.id, { t: 'hit', target: t.id, kind: k }) };
  G.a = room.add({ id: 'a', name: 'Veer', kingdom: 'kuru' }); G.b = room.add({ id: 'b', name: 'Bala', kingdom: 'matsya' });
  const at = V.arena.line; G.a.p = [at[0], at[1], 0]; G.b.p = [at[0] + 1, at[1], 0]; for (const p of [G.a, G.b]) { p.placed = true; G.st(p); }
  room.handle('a', { t: 'duel', to: 'b', kind }); assert.equal(room.handle('b', { t: 'answer', id: G.evs('b', 'duel_ask')[0].id, yes: true }), true); G.wait(1000);
  return G;
}

test('cheat: an angle that is no angle does not turn a blow round, nor hold up the others\' pages', () => {
  const G = bout();
  for (const yaw of [1.7e308, 1e300, 1e15, -1e15]) { G.st(G.a, { yaw }); assert.ok(Math.abs(G.a.yaw) <= 3.15, String(G.a.yaw)); }
  G.st(G.a, { yaw: -Math.PI / 2 + Math.PI * 200 }); G.wait(1000); assert.equal(G.hit(G.a, G.b), false); assert.equal(G.nos('a').pop(), 'facing');
  assert.equal(G.room.handle('a', { t: 'st', p: G.a.p, yaw: null, mv: 'foot', w: 'fists' }), false);
  const t = Date.now(); for (const y of [1e300, Infinity, NaN, null, -1e18]) assert.ok(Number.isFinite(lerpAngle(0, y, 0.5))); assert.ok(Math.abs(lerpAngle(3, -3, 1) - (3 + (2 * Math.PI - 6))) < 1e-9); assert.ok(Date.now() - t < 50);
});

test('cheat: hiding behind the rules: a sword put away or a horse mounted does not make the honest one lose', () => {
  let G = bout(); G.wait(1000);
  // put away as the blow comes: refused, not held against him
  for (let i = 0; i < 4; i++) { G.st(G.b); G.wait(900); G.st(G.b, { dr: 0 }); assert.equal(G.hit(G.a, G.b), false); assert.equal(G.nos('a').pop(), 'adharma_unarmed'); }
  assert.equal(G.a.adharma, 0); assert.ok(G.a.duel);
  // it stays away: he is told, then he has yielded
  G.wait(9000); assert.equal(G.evs('b', 'take_arms').length, 1); assert.deepEqual([G.evs('a', 'duel_end')[0].win, G.evs('a', 'duel_end')[0].why], ['a', 'laid_down']);
  G = bout(); for (let i = 0; i < 5; i++) { G.st(G.b, { mv: 'horse' }); G.wait(700); assert.equal(G.hit(G.a, G.b), false); assert.equal(G.nos('a').pop(), 'mounted'); }
  assert.equal(G.a.adharma, 0); G.wait(6000); assert.equal(G.evs('a', 'duel_end')[0].win, 'a'); assert.equal(G.evs('b', 'get_down').length, 1);
  // sheathing between his own blows only (drawn one moment in four) runs out as well
  G = bout(); for (let i = 0; i < 60 && G.a.duel; i++) { G.st(G.b, { dr: i % 4 === 3 ? 1 : 0 }); G.wait(300); } assert.equal(G.evs('a', 'duel_end')[0].win, 'a');
});

test('cheat: flying: no rising out of reach, no standing on a roof for ever, no 40 m hops', () => {
  const G = bout(); const z0 = G.b.p[2];
  assert.equal(G.st(G.b, { p: [G.b.p[0], G.b.p[1], z0 + 39] }), false); let up = 0; for (let i = 0; i < 20; i++) { G.wait(100); G.st(G.b, { p: [G.b.p[0], G.b.p[1], G.b.p[2] + 3] }); up = Math.max(up, G.b.p[2]); }
  assert.ok(up <= R.MOVE.upHold + R.MOVE.up * 2 + 2, `${up}`); assert.equal(G.hit(G.a, G.b), false);
  G.wait(11000); assert.deepEqual([G.evs('a', 'duel_end')[0].win, G.evs('a', 'duel_end')[0].why], ['a', 'fled']); assert.equal(G.evs('b', 'come_back').length, 1);
});

test('cheat: a bout that never ends goes to the one with more prana; the fallen cannot walk off', () => {
  let G = bout(); G.hit(G.a, G.b); assert.ok(G.b.hp < 100); G.wait(R.DUEL.maxS * 1000); assert.deepEqual([G.evs('b', 'duel_end')[0].win, G.evs('b', 'duel_end')[0].why], ['a', 'time']);
  G = bout(); while (G.a.duel) { G.wait(1200); G.hit(G.a, G.b, 'heavy'); } assert.equal(G.b.st, 'down'); const at = [...G.b.p]; G.wait(300); assert.equal(G.st(G.b, { p: [at[0] + 2, at[1], at[2]] }), false); assert.deepEqual(G.b.p, at);
  assert.equal(G.room.handle('b', { t: 'travel', to: 'sabha' }), false); G.wait(4000); assert.equal(G.b.st, 'ok'); assert.equal(G.st(G.b, { p: [at[0] + 2, at[1], at[2]] }), true);
});

test('cheat: pay for nothing: two friends yielding in turn, work joined to be healed, a share for one who never came', () => {
  const G = bout(); let n = 0;
  for (let i = 0; i < 4; i++) { if (i) { G.wait(R.ASK.againS * 1000 + 5000); G.room.handle('a', { t: 'dev', hour: 9 }); for (const p of [G.a, G.b]) G.st(p); G.room.handle('a', { t: 'duel', to: 'b', kind: 'sword' }); assert.equal(G.room.handle('b', { t: 'answer', id: G.evs('b', 'duel_ask').at(-1).id, yes: true }), true); } G.room.handle('b', { t: 'yield' }); n++; }
  assert.equal(n, 4); assert.equal(G.a.purse, 3, 'one of the four was paid');
  // the work: hurt, he quits and joins again: as hurt as he was
  const s = V.sabha.at; for (const p of [G.a, G.b]) { p.p = [s[0], s[1], 0]; p.placed = true; }
  G.wait(5000); assert.equal(G.room.handle('a', { t: 'contract', kind: 'defend' }), true); G.a.hp = 12;
  G.room.handle('a', { t: 'quit' }); assert.ok(G.evs('a', 'quit').length); G.room.handle('a', { t: 'join_contract' }); assert.equal(G.a.hp, 12);
  // the fallen who quits is not left lying for ever
  G.a.st = 'down'; G.a.hp = 0; G.a.downT = G.t; G.room.handle('a', { t: 'quit' }); G.wait(4100); assert.equal(G.a.st, 'ok');
  // b stood at the Sabha all the while: no share
  G.room.handle('a', { t: 'join_contract' }); G.a.p = [...V.defend.at, 0]; G.wait(9000); for (let i = 0; i < 2000 && G.room.contract; i++) { for (const x of G.room.contract.bandits.values()) x.st = 'bound'; G.a.hp = 100; G.a.st = 'ok'; G.wait(100); }
  const end = G.evs('a', 'contract_end').at(-1); assert.equal(end.won, true); assert.ok(end.pays.a > 0); assert.equal(end.pays.b, 0);
});

test('cheat: what a page was refused is shown to the room\'s maker only; logs do not grow', () => {
  const G = bout(); for (let i = 0; i < 2000; i++) G.room.handle('b', { t: 'earn', n: 5 });
  assert.ok(G.room.log.length <= 300); assert.equal(G.room.board('a').find((x) => x.id === 'b').cheat.money, 2000); assert.ok(!JSON.stringify(G.room.board('b')).includes('money'));
});
