// The server over real sockets: making and joining rooms by code, names, the room's snapshots, and what it refuses
// (a flood, an unmasked or oversized frame, a wrong code, a full room, too many pages from one address, an origin not
// allowed, a path outside the page's folder).   node --test (in server/sabha)
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startServer } from '../server.js';
import { connect } from './client.mjs';
import * as R from '../rules.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = (port, p) => new Promise((ok, no) => http.get({ host: '127.0.0.1', port, path: p }, (res) => { let b = ''; res.on('data', (d) => (b += d)); res.on('end', () => ok({ status: res.statusCode, body: b })); }).on('error', no));
const hello = (name, kingdom = 'kuru') => ({ name, kingdom, proto: R.PROTO });

test('rooms: one makes a room, the others join by its code and see each other move', async () => {
  const S = await startServer({ port: 0 });
  try {
    const a = await connect(S.port);
    a.send({ t: 'make', ...hello('Veer') });
    const wa = await a.next((m) => m.t === 'welcome');
    assert.ok(R.validCode(wa.code), wa.code);
    assert.match(wa.id, /^[0-9a-f]{12}$/, 'a random id, nothing else');
    const b = await connect(S.port);
    b.send({ t: 'join', code: wa.code.toLowerCase(), ...hello('Veer', 'matsya') });
    const wb = await b.next((m) => m.t === 'welcome');
    assert.equal(wb.code, wa.code);
    assert.equal(wb.you.name, 'Veer 2', 'a name already in the room gets a number');
    const j = await a.next((m) => m.t === 'ev' && m.e === 'joined' && m.id === wb.id);
    assert.equal(j.kingdom, 'matsya');
    // b walks north; a sees him there in a snapshot
    let p = [...wb.you.p];
    b.send({ t: 'st', seq: 1, p, yaw: 0, mv: 'foot', w: 'fists' });
    for (let i = 2; i < 12; i++) { await sleep(100); p = [p[0], p[1] + 0.5, p[2]]; b.send({ t: 'st', seq: i, p, yaw: Math.PI, mv: 'foot', w: 'fists' }); }
    const snap = await a.next((m) => m.t === 'snap' && m.ps.some((x) => x[0] === wb.id && Math.abs(x[2] - p[1]) < 0.01), 3000);
    assert.ok(snap.ps.length === 2 && snap.hour > 0);
    const mine = await b.next((m) => m.t === 'snap' && m.ack === 11, 3000);
    assert.ok(mine, 'b is told which of its updates the server has (ack)');
    a.close(); await b.next((m) => m.t === 'ev' && m.e === 'left');
    b.close();
  } finally { await S.close(); }
});

test('joining: a wrong code, an old page, a rude or story name, a full room are refused', async () => {
  const S = await startServer({ port: 0, limits: { players: 2 } });
  try {
    const a = await connect(S.port);
    a.send({ t: 'join', code: 'ZZZZZ', ...hello('Veer') }); assert.equal((await a.next((m) => m.t === 'no')).why, 'code');
    a.send({ t: 'make', name: 'Veer', kingdom: 'kuru', proto: 0 }); assert.equal((await a.next((m) => m.t === 'no')).why, 'proto');
    a.send({ t: 'make', ...hello('Ch0tiya') }); assert.equal((await a.next((m) => m.t === 'no')).why, 'name_rude');
    a.send({ t: 'make', ...hello('Arjuna') }); assert.equal((await a.next((m) => m.t === 'no')).why, 'name_story');
    a.send({ t: 'make', ...hello('Veer', 'atlantis') }); assert.equal((await a.next((m) => m.t === 'no')).why, 'kingdom');
    a.send({ t: 'st', p: [0, 0, 0] }); assert.equal((await a.next((m) => m.t === 'no')).why, 'no_room');
    a.send({ t: 'make', ...hello('Veer') }); const w = await a.next((m) => m.t === 'welcome');
    const b = await connect(S.port); b.send({ t: 'join', code: w.code, ...hello('Bala') }); await b.next((m) => m.t === 'welcome');
    const c = await connect(S.port); c.send({ t: 'join', code: w.code, ...hello('Chandra') });
    assert.equal((await c.next((m) => m.t === 'no')).why, 'full');
    for (const x of [a, b, c]) x.close();
  } finally { await S.close(); }
});

test('abuse: a flood is let go, a bad frame closes the socket, too many pages from one address are refused', async () => {
  const S = await startServer({ port: 0, limits: { connPerIp: 3 } });
  try {
    const a = await connect(S.port);
    a.send({ t: 'make', ...hello('Veer') }); await a.next((m) => m.t === 'welcome');
    for (let i = 0; i < 400; i++) a.send({ t: 'say', w: 'namaste' });
    await sleep(600);
    assert.equal(a.closed, 1008, 'closed for flooding');
    assert.ok(S.stats.kicked >= 1 && S.stats.dropped > 100);
    const b = await connect(S.port);
    b.raw(0x1, Buffer.from('{"t":"ping"}'), { mask: false });
    await sleep(300); assert.equal(b.closed, 1002, 'an unmasked frame from a page');
    const c = await connect(S.port);
    c.send('x'.repeat(R.LIMITS.msgBytes + 10));
    await sleep(300); assert.equal(c.closed, 1009, 'a message over the size');
    const d = await connect(S.port);
    d.send('{not json'); assert.equal((await d.next((m) => m.t === 'no')).why, 'bad');
    const e = await connect(S.port), f = await connect(S.port);
    await assert.rejects(connect(S.port), (err) => err.status === 429, 'a fourth page at once from one address');
    for (const x of [d, e, f]) x.close();
  } finally { await S.close(); }
});

test('origins, health and the page: only allowed pages connect; files outside the page are not served', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sabha-site-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>t</title>');
  const S = await startServer({ port: 0, allowOrigins: 'http://good.example', siteDir: dir });
  try {
    await assert.rejects(connect(S.port, { origin: 'http://evil.example' }), (e) => e.status === 403);
    const ok = await connect(S.port, { origin: 'http://good.example' }); ok.close();
    const h = await get(S.port, '/health'); assert.equal(h.status, 200); assert.equal(JSON.parse(h.body).ok, true);
    assert.equal((await get(S.port, '/')).status, 200);
    assert.notEqual((await get(S.port, '/../../etc/passwd')).status, 200);
    assert.notEqual((await get(S.port, '/%2e%2e/%2e%2e/etc/passwd')).status, 200);
    await assert.rejects(connect(S.port, { path: '/other', origin: 'http://good.example' }));
  } finally { await S.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the dev clock is off unless the server is started for tests', async () => {
  const S = await startServer({ port: 0 });
  try {
    const a = await connect(S.port); a.send({ t: 'make', ...hello('Veer') }); await a.next((m) => m.t === 'welcome');
    a.send({ t: 'dev', hour: 20 }); assert.equal((await a.next((m) => m.t === 'no')).why, 'off');
    a.close();
  } finally { await S.close(); }
});
