// The Sabha server: rooms with join codes for playing RATHAYUGA together (docs/design/19-multiplayer.md).
//   node server/sabha/server.js                 on 127.0.0.1:8787 (this computer only)
//   HOST=0.0.0.0 node server/sabha/server.js    on the home Wi-Fi or a phone's hotspot too (LAN play)
//   SITE_DIR=preview/site ...                   also serves the game's page, so a phone opens http://<this computer>:8787/
// Env: PORT (8787), HOST, SITE_DIR, ALLOW_ORIGINS (comma list of page origins allowed to connect; empty: any),
//      TRUST_PROXY=1 (behind Caddy or nginx on this computer: the player's address is the last one of X-Forwarded-For;
//      without it everyone would share one address, and its limits),  SABHA_DEV=1 (tests only: lets a page set the room's clock; never on a public server).
// No accounts, nothing written to disk, no addresses logged: a player is a random id and the name he typed, for as
// long as his page is connected.  No dependencies: Node 20 or later.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { upgrade } from './ws.js';
import { Room } from './room.js';
import { loadVenues } from './venues.js';
import * as R from './rules.js';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.map': 'application/json', '.css': 'text/css',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm' };

// one player's address, for the limits: IPv4 as it is (also written inside IPv6), IPv6 by its /64 (one line's own block:
// it could take a new address of it for every try)
export function addressKey(a) {
  let s = String(a || '').trim().toLowerCase().replace(/%.*$/, ''); const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s); if (m) s = m[1];
  if (net.isIPv4(s)) return s;
  if (!net.isIPv6(s)) return '?';
  const [l, r] = s.split('::'), L = l ? l.split(':') : [];
  if (r !== undefined) { const R1 = r ? r.split(':') : []; while (L.length + R1.length < 8) L.push('0'); L.push(...R1); }
  return L.slice(0, 4).map((x) => (parseInt(x, 16) || 0).toString(16)).join(':') + '::/64';
}
const atHome = (a) => /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a) || a === '0:0:0:0::/64';
// the path of a request, or null when it is no address at all ("GET //" must not bring the server down)
function pathOf(req) { try { return new URL(req.url, 'http://x').pathname; } catch { return null; } }

export function startServer(opts = {}) {
  const port = opts.port ?? Number(process.env.PORT || 8787);
  const host = opts.host ?? (process.env.HOST || '127.0.0.1');
  const siteDir = opts.siteDir ?? (process.env.SITE_DIR ? path.resolve(process.env.SITE_DIR) : null);
  const dev = opts.dev ?? process.env.SABHA_DEV === '1';
  const origins = (opts.allowOrigins ?? (process.env.ALLOW_ORIGINS || '')).split(',').map((s) => s.trim()).filter(Boolean);
  const trustProxy = opts.trustProxy ?? process.env.TRUST_PROXY === '1';
  const now = opts.now || (() => Date.now());
  const venues = opts.venues || loadVenues();
  const L = { ...R.LIMITS, ...(opts.limits || {}) };
  const rooms = new Map();                 // code -> Room
  const conns = new Map();                 // player id -> connection
  const lines = new Set();                 // every open connection, in a room or not yet
  const perIp = new Map();                 // address -> { n, joins: [times], makes: [times] }  (in memory only, never logged)
  const stats = { conns: 0, msgs: 0, dropped: 0, kicked: 0, skipped: 0, errors: 0 };

  const newCode = () => { for (;;) { let c = ''; for (let i = 0; i < R.CODE_LEN; i++) c += R.CODE_ABC[crypto.randomInt(R.CODE_ABC.length)]; if (!rooms.has(c)) return c; } };
  const newId = () => crypto.randomBytes(6).toString('hex');
  const sendTo = (pid, msg) => { const c = conns.get(pid); if (c && c.ws.open) c.ws.send(JSON.stringify(msg)); };
  const ipOf = (req) => {
    const a = addressKey(req.socket.remoteAddress);
    if (trustProxy && atHome(a)) { const f = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim(); if (net.isIP(f)) return addressKey(f); }
    return a;
  };
  // a fault in one message or one room never stops the others: it is counted and written down (no names, no addresses)
  const fault = (where, e) => { stats.errors++; if (stats.errors <= 50) console.error(`Sabha: fault in ${where}: ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e}`); };
  const within = (list, ms, max) => { const t = now(); while (list.length && t - list[0] > ms) list.shift(); if (list.length >= max) return false; list.push(t); return true; };

  // ---------------------------------------------------------------- http: health, and the game's page when asked
  const server = http.createServer({ headersTimeout: 10000, requestTimeout: 20000, connectionsCheckingInterval: 2000 }, (req, res) => { try { page(req, res); } catch (e) { fault('http', e); try { if (!res.headersSent) res.writeHead(500); res.end(); } catch { /* gone */ } } });
  server.maxConnections = L.conns + 200;
  const socks = new Map();                 // address -> open sockets (of any kind)
  server.on('connection', (s) => { const a = addressKey(s.remoteAddress); if (trustProxy && atHome(a)) return; const k = (socks.get(a) || 0) + 1; if (k > L.sockPerIp) return s.destroy(); socks.set(a, k); s.on('close', () => { const j = socks.get(a) - 1; if (j > 0) socks.set(a, j); else socks.delete(a); }); });
  function page(req, res) {
    const no = (code) => { res.writeHead(code, { 'Content-Length': 0 }); res.end(); };
    const p = pathOf(req); if (p === null) return no(400);
    if (req.method !== 'GET' && req.method !== 'HEAD') return no(405);
    if (p === '/health') {
      let players = 0; for (const r of rooms.values()) players += r.size;
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, proto: R.PROTO, rooms: rooms.size, players }));
      return;
    }
    if (!siteDir) return no(404);
    let rel; try { rel = decodeURIComponent(p); } catch { return no(400); }
    if (rel.includes('\0')) return no(400);
    const file = path.normalize(path.join(siteDir, rel));
    if (file !== siteDir && !file.startsWith(siteDir + path.sep)) return no(403);
    const give = (f, again) => fs.stat(f, (err, st) => {
      if (!err && st.isDirectory() && again) return give(path.join(f, 'index.html'), false);
      if (err || !st.isFile()) return no(404);
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      if (req.method === 'HEAD') return res.end();
      res.setTimeout(20000, () => res.destroy());
      pipeline(fs.createReadStream(f), res, () => { /* the page went away or the file could not be read: both ends are closed */ });
    });
    give(file, true);
  }

  // ---------------------------------------------------------------- websocket: /sabha
  server.on('upgrade', (req, sock, head) => {
    sock.on('error', () => { try { sock.destroy(); } catch { /* gone */ } });       // a line reset while it is refused
    const no = (line) => { sock.end(`HTTP/1.1 ${line}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); setTimeout(() => sock.destroy(), 1000).unref(); };
    if (pathOf(req) !== '/sabha') return no('404 Not Found');
    const ip = ipOf(req);
    const rec = perIp.get(ip) || { n: 0, joins: [], makes: [] };
    if (rec.n >= L.connPerIp || lines.size >= L.conns) return no('429 Too Many Requests');
    upgrade(req, sock, head, { maxBytes: L.msgBytes, maxQueue: L.maxQueue, allowOrigin: origins.length ? (o) => origins.includes(o) : null }, (ws) => {
      rec.n++; perIp.set(ip, rec); stats.conns++;
      const c = { ws, ip, rec, pid: null, room: null, tokens: L.msgBurst, tokT: now(), over: 0, stT: [], seen: now(), openT: now() };
      lines.add(c);
      ws.on('message', (text) => { try { onMessage(c, text); } catch (e) { fault('a message', e); ws.close(1011, 'fault'); } });
      ws.on('close', () => {
        lines.delete(c);
        rec.n = Math.max(0, rec.n - 1); if (!rec.n && !rec.joins.length && !rec.makes.length) perIp.delete(ip);
        // a page that said Leave (or was sent away) is gone; a dropped line keeps its place for a while (doc 21 Q6)
        if (c.pid && conns.get(c.pid) === c) {
          conns.delete(c.pid);
          if (c.room) { try { if (c.left) c.room.remove(c.pid); else c.room.drop(c.pid); } catch (e) { fault('a leaving', e); } }
        }
      });
    });
  });

  function onMessage(c, text) {
    const t = now(); c.seen = t; stats.msgs++;
    // the rate: a token bucket; a page far over it is let go
    c.tokens = Math.min(L.msgBurst, c.tokens + ((t - c.tokT) / 1000) * L.msgPerSec); c.tokT = t;
    if (c.tokens < 1) { stats.dropped++; if (++c.over > L.msgPerSec * 3) { stats.kicked++; c.ws.close(1008, 'rate'); } return; }
    c.tokens -= 1; c.over = Math.max(0, c.over - 0.1);
    let m; try { m = JSON.parse(text); } catch { return reply(c, { t: 'no', ref: 'json', why: 'bad' }); }
    if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.t !== 'string') return reply(c, { t: 'no', ref: 'msg', why: 'bad' });
    if (m.t === 'ping') return reply(c, { t: 'pong', c: R.finite(m.c) ? m.c : 0, s: t });
    if (!c.room) {
      if (m.t === 'make') return make(c, m);
      if (m.t === 'join') return join(c, m);
      if (m.t === 'rejoin') return rejoin(c, m);
      return reply(c, { t: 'no', ref: m.t.slice(0, 16), why: 'no_room' });
    }
    // a page that slept speaks again: back in his place
    if (c.quiet) { c.quiet = false; if (!c.room.rejoin(c.pid, crypto.randomBytes(18).toString('base64url'))) return c.ws.close(1001, 'gone'); if (m.t === 'st') return; }
    if (m.t === 'make' || m.t === 'join' || m.t === 'rejoin') return reply(c, { t: 'no', ref: m.t, why: 'in_room' });
    if (m.t === 'leave') { c.left = true; c.ws.close(1000, 'bye'); return; }
    if (m.t === 'board') return reply(c, { t: 'board', list: c.room.board(c.pid) });
    // state updates count up to stateHz a second (the rest are dropped quietly)
    if (m.t === 'st' && !within(c.stT, 1000, L.stateHz)) { stats.dropped++; return; }
    c.room.handle(c.pid, m);
  }
  const reply = (c, msg) => { c.ws.send(JSON.stringify(msg)); };
  function who(c, m) {
    if (m.proto !== R.PROTO) { reply(c, { t: 'no', ref: m.t, why: 'proto', proto: R.PROTO }); return null; }
    const n = R.cleanName(m.name);
    if (!n.ok) { reply(c, { t: 'no', ref: m.t, why: 'name_' + n.why }); return null; }
    if (!R.KINGDOM_IDS.includes(m.kingdom)) { reply(c, { t: 'no', ref: m.t, why: 'kingdom' }); return null; }
    return n.name;
  }
  function enter(c, room, name, kingdom) {
    let nm = name; const taken = new Set([...room.players.values()].map((p) => p.name.toLowerCase()));
    for (let i = 2; taken.has(nm.toLowerCase()); i++) nm = `${name.slice(0, 13)} ${i}`;
    c.pid = newId(); room.addr.set(c.pid, c.ip); c.room = room; conns.set(c.pid, c); room.emptyT = 0;
    // the secret that lets this page take its place back after a dropped line: only he is told it
    room.add({ id: c.pid, name: nm, kingdom, token: crypto.randomBytes(18).toString('base64url') });
  }
  function make(c, m) {
    if (!within(c.rec.makes, 60000, L.makePerMin)) return reply(c, { t: 'no', ref: 'make', why: 'rate' });
    if (rooms.size >= L.rooms) return reply(c, { t: 'no', ref: 'make', why: 'full' });
    let mine = 0; for (const r of rooms.values()) if (r.madeBy === c.ip) mine++;
    if (mine >= L.roomsPerIp) return reply(c, { t: 'no', ref: 'make', why: 'rate' });
    const name = who(c, m); if (!name) return;
    const code = newCode();
    const room = newRoom(code); room.madeBy = c.ip;
    rooms.set(code, room);
    enter(c, room, name, m.kingdom);
  }
  function join(c, m) {
    if (!within(c.rec.joins, 60000, L.joinPerMin)) return reply(c, { t: 'no', ref: 'join', why: 'rate' });
    const code = R.cleanCode(m.code);
    const room = R.validCode(code) && rooms.get(code);
    if (!room) return reply(c, { t: 'no', ref: 'join', why: 'code' });
    if (room.banned.has(c.ip)) return reply(c, { t: 'no', ref: 'join', why: 'sent_away' });
    // empty places kept for dropped lines: two at the most for one address, and in a full room the one longest empty goes to
    // the newcomer (nobody fills a room by joining and cutting his line)
    const empty = [...room.players.values()].filter((p) => p.away).sort((a, b) => a.awayT - b.awayT), his = empty.filter((p) => room.addr.get(p.id) === c.ip);
    if (room.size >= L.players) { const old = his[0] || empty.find((p) => now() - p.awayT > L.emptyS * 1000); if (!old) return reply(c, { t: 'no', ref: 'join', why: 'full' }); room.remove(old.id); }
    else if (his.length > 1) room.remove(his[0].id);
    const name = who(c, m); if (!name) return;
    if (room.banned.has(c.ip + ' ' + R.foldName(name))) return reply(c, { t: 'no', ref: 'join', why: 'sent_away' });
    enter(c, room, name, m.kingdom);
  }

  function newRoom(code) {
    const room = new Room({ code, venues, now, dev, send: sendTo, kick: (pid) => {
      const k = conns.get(pid); if (!k) { const ip = room.addr.get(pid), q = room.players.get(pid); if (ip && q) room.banned.add(ip + ' ' + R.foldName(q.name)); return; }
      // the whole address is kept out, but not when friends still in the room share it (one home, one hotspot, one mobile
      // network): then only that name from it
      const shared = [...room.players.keys()].some((id) => id !== pid && conns.get(id) && conns.get(id).ip === k.ip);
      const p = room.players.get(pid);
      room.banned.add(shared && p ? k.ip + ' ' + R.foldName(p.name) : k.ip); k.left = true; conns.delete(pid); k.ws.close(4001, 'sent away');
    } });
    room.addr = new Map(); room.banned = new Set();            // addresses sent away from this room (in memory, for the room's life)
    return room;
  }
  // back after a dropped line: the room's code and the secret token of the welcome
  function rejoin(c, m) {
    if (!within(c.rec.joins, 60000, L.joinPerMin)) return reply(c, { t: 'no', ref: 'rejoin', why: 'rate' });
    if (m.proto !== R.PROTO) return reply(c, { t: 'no', ref: 'rejoin', why: 'proto' });
    const room = rooms.get(R.cleanCode(m.code));
    const p = room && room.byToken(m.token);
    if (!p) return reply(c, { t: 'no', ref: 'rejoin', why: 'gone' });
    const old = conns.get(p.id);
    // his own page is still there and speaking: this is not him (a stolen token), or his old line is not dead yet; a real
    // page asks again every 2 s and gets its place as soon as the old line is silent
    if (old && old !== c && old.ws.open && now() - old.seen < L.aliveS * 1000) return reply(c, { t: 'no', ref: 'rejoin', why: 'in_use' });
    if (old && old !== c) { old.replaced = true; conns.delete(p.id); old.ws.close(4000, 'replaced'); if (!p.away) room.drop(p.id); }
    c.pid = p.id; c.room = room; conns.set(p.id, c); room.emptyT = 0;
    room.rejoin(p.id, crypto.randomBytes(18).toString('base64url'));      // a new secret each time: an old one is worth nothing
  }

  // ---------------------------------------------------------------- the step: 20 a second; what each page sees, 10
  let n = 0;
  const step = setInterval(() => {
    const t = now(); n++;
    for (const [code, room] of rooms) {
      if (!room.size) { if (!room.emptyT) room.emptyT = t; else if (t - room.emptyT > 60000) rooms.delete(code); continue; }
      try {
        room.tick();
        if (n % 2 === 0) for (const id of room.players.keys()) {
          const c = conns.get(id); if (!c || c.quiet) continue;
          if (t - c.seen > L.quietS * 1000) { c.quiet = true; room.drop(id); continue; }
          if (c.ws.waiting > L.snapQueue) { stats.skipped++; continue; }        // a phone that falls behind: the next one, fresh
          c.ws.send(JSON.stringify(room.snapshot(id)));
        }
      } catch (e) {
        fault('a room', e);
        if ((room.faults = (room.faults || 0) + 1) > 20) { rooms.delete(code); for (const id of room.players.keys()) { const c = conns.get(id); if (c) { conns.delete(id); c.ws.close(1011, 'fault'); } } }
      }
    }
    if (n % L.look === 0) for (const c of [...lines]) {
      if (t - c.seen > L.idleS * 1000 || (!c.room && t - c.openT > L.lobbyS * 1000)) c.ws.close(1001, 'idle'); else c.ws.ping();
    }
    if (n % L.sweep === 0) for (const [ip, rec] of perIp) if (!rec.n && ![...rec.joins, ...rec.makes].some((x) => t - x < 60000)) perIp.delete(ip);
  }, 50);
  step.unref?.();

  return new Promise((ok) => server.listen(port, host, () => {
    const addr = server.address();
    ok({ port: addr.port, host, rooms, stats, server, perIp, lines,
      close: () => new Promise((done) => { clearInterval(step); for (const c of [...lines]) c.ws.close(1001, 'closing'); server.close(() => done()); setTimeout(done, 1500).unref(); }) });
  }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startServer().then((s) => {
    console.log(`Sabha on ws://${s.host}:${s.port}/sabha${process.env.SITE_DIR ? `  (the game's page at http://${s.host}:${s.port}/)` : ''}${process.env.SABHA_DEV === '1' ? '  DEV CLOCK ON' : ''}`);
    const bye = () => s.close().then(() => process.exit(0));
    process.on('SIGINT', bye); process.on('SIGTERM', bye);
  });
}
