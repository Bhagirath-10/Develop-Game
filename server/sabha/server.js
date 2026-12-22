// The Sabha server: rooms with join codes for playing RATHAYUGA together (docs/design/19-multiplayer.md).
//   node server/sabha/server.js                 on 127.0.0.1:8787 (this computer only)
//   HOST=0.0.0.0 node server/sabha/server.js    on the home Wi-Fi or a phone's hotspot too (LAN play)
//   SITE_DIR=preview/site ...                   also serves the game's page, so a phone opens http://<this computer>:8787/
// Env: PORT (8787), HOST, SITE_DIR, ALLOW_ORIGINS (comma list of page origins allowed to connect; empty: any),
//      SABHA_DEV=1 (tests only: lets a page set the room's clock; never on a public server).
// No accounts, nothing written to disk, no addresses logged: a player is a random id and the name he typed, for as
// long as his page is connected.  No dependencies: Node 20 or later.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { upgrade } from './ws.js';
import { Room } from './room.js';
import { loadVenues } from './venues.js';
import * as R from './rules.js';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.map': 'application/json', '.css': 'text/css',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm' };

export function startServer(opts = {}) {
  const port = opts.port ?? Number(process.env.PORT || 8787);
  const host = opts.host ?? (process.env.HOST || '127.0.0.1');
  const siteDir = opts.siteDir ?? (process.env.SITE_DIR ? path.resolve(process.env.SITE_DIR) : null);
  const dev = opts.dev ?? process.env.SABHA_DEV === '1';
  const origins = (opts.allowOrigins ?? (process.env.ALLOW_ORIGINS || '')).split(',').map((s) => s.trim()).filter(Boolean);
  const now = opts.now || (() => Date.now());
  const venues = opts.venues || loadVenues();
  const L = { ...R.LIMITS, ...(opts.limits || {}) };
  const rooms = new Map();                 // code -> Room
  const conns = new Map();                 // player id -> connection
  const perIp = new Map();                 // address -> { n, joins: [times], makes: [times] }  (in memory only, never logged)
  const stats = { conns: 0, msgs: 0, dropped: 0, kicked: 0 };

  const newCode = () => { for (;;) { let c = ''; for (let i = 0; i < R.CODE_LEN; i++) c += R.CODE_ABC[crypto.randomInt(R.CODE_ABC.length)]; if (!rooms.has(c)) return c; } };
  const newId = () => crypto.randomBytes(6).toString('hex');
  const sendTo = (pid, msg) => { const c = conns.get(pid); if (c && c.ws.open) c.ws.send(JSON.stringify(msg)); };
  const ipOf = (req) => req.socket.remoteAddress || '?';
  const within = (list, ms, max) => { const t = now(); while (list.length && t - list[0] > ms) list.shift(); if (list.length >= max) return false; list.push(t); return true; };

  // ---------------------------------------------------------------- http: health, and the game's page when asked
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/health') {
      let players = 0; for (const r of rooms.values()) players += r.size;
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, proto: R.PROTO, rooms: rooms.size, players }));
      return;
    }
    if (!siteDir || req.method !== 'GET') { res.writeHead(404); res.end(); return; }
    let rel; try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400); res.end(); return; }
    let file = path.normalize(path.join(siteDir, rel));
    if (file !== siteDir && !file.startsWith(siteDir + path.sep)) { res.writeHead(403); res.end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      fs.createReadStream(file).pipe(res);
    });
  });

  // ---------------------------------------------------------------- websocket: /sabha
  server.on('upgrade', (req, sock, head) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname !== '/sabha') { sock.end('HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n'); return; }
    const ip = ipOf(req);
    const rec = perIp.get(ip) || { n: 0, joins: [], makes: [] };
    if (rec.n >= L.connPerIp) { sock.end('HTTP/1.1 429 Too Many Requests\r\nContent-Length: 0\r\n\r\n'); return; }
    upgrade(req, sock, head, { maxBytes: L.msgBytes, allowOrigin: origins.length ? (o) => origins.includes(o) : null }, (ws) => {
      rec.n++; perIp.set(ip, rec); stats.conns++;
      const c = { ws, ip, rec, pid: null, room: null, tokens: L.msgBurst, tokT: now(), over: 0, stT: [], seen: now() };
      ws.on('message', (text) => onMessage(c, text));
      ws.on('close', () => {
        rec.n = Math.max(0, rec.n - 1); if (!rec.n && !rec.joins.length && !rec.makes.length) perIp.delete(ip);
        // a page that said Leave (or was sent away) is gone; a dropped line keeps its place for a while (doc 21 Q6)
        if (c.pid && conns.get(c.pid) === c) {
          conns.delete(c.pid);
          if (c.room) { if (c.left) c.room.remove(c.pid); else c.room.drop(c.pid); if (!c.room.size) c.room.emptyT = now(); }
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
    if (m.t === 'ping') return reply(c, { t: 'pong', c: m.c, s: t });
    if (!c.room) {
      if (m.t === 'make') return make(c, m);
      if (m.t === 'join') return join(c, m);
      if (m.t === 'rejoin') return rejoin(c, m);
      return reply(c, { t: 'no', ref: m.t.slice(0, 16), why: 'no_room' });
    }
    if (m.t === 'make' || m.t === 'join' || m.t === 'rejoin') return reply(c, { t: 'no', ref: m.t, why: 'in_room' });
    if (m.t === 'leave') { c.left = true; c.ws.close(1000, 'bye'); return; }
    if (m.t === 'board') return reply(c, { t: 'board', list: c.room.board() });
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
    c.pid = newId(); c.room = room; conns.set(c.pid, c); room.emptyT = 0;
    // the secret that lets this page take its place back after a dropped line: only he is told it
    room.add({ id: c.pid, name: nm, kingdom, token: crypto.randomBytes(18).toString('base64url') });
  }
  function make(c, m) {
    if (!within(c.rec.makes, 60000, L.makePerMin)) return reply(c, { t: 'no', ref: 'make', why: 'rate' });
    if (rooms.size >= L.rooms) return reply(c, { t: 'no', ref: 'make', why: 'full' });
    const name = who(c, m); if (!name) return;
    const code = newCode();
    const room = newRoom(code);
    rooms.set(code, room);
    enter(c, room, name, m.kingdom);
  }
  function join(c, m) {
    if (!within(c.rec.joins, 60000, L.joinPerMin)) return reply(c, { t: 'no', ref: 'join', why: 'rate' });
    const code = R.cleanCode(m.code);
    const room = R.validCode(code) && rooms.get(code);
    if (!room) return reply(c, { t: 'no', ref: 'join', why: 'code' });
    if (room.banned.has(c.ip)) return reply(c, { t: 'no', ref: 'join', why: 'sent_away' });
    if (room.size >= L.players) return reply(c, { t: 'no', ref: 'join', why: 'full' });
    const name = who(c, m); if (!name) return;
    enter(c, room, name, m.kingdom);
  }

  function newRoom(code) {
    const room = new Room({ code, venues, now, dev, send: sendTo, kick: (pid) => {
      const k = conns.get(pid); if (!k) return;
      room.banned.add(k.ip); k.left = true; conns.delete(pid); k.ws.close(4001, 'sent away');
    } });
    room.banned = new Set();            // addresses sent away from this room (in memory, for the room's life)
    return room;
  }
  // back after a dropped line: the room's code and the secret token of the welcome
  function rejoin(c, m) {
    if (!within(c.rec.joins, 60000, L.joinPerMin)) return reply(c, { t: 'no', ref: 'rejoin', why: 'rate' });
    if (m.proto !== R.PROTO) return reply(c, { t: 'no', ref: 'rejoin', why: 'proto' });
    const room = rooms.get(R.cleanCode(m.code));
    const p = room && room.byToken(m.token);
    if (!p || room.banned.has(c.ip)) return reply(c, { t: 'no', ref: 'rejoin', why: 'gone' });
    const old = conns.get(p.id);
    if (old && old !== c) { old.replaced = true; conns.delete(p.id); old.ws.close(4000, 'replaced'); if (!p.away) room.drop(p.id); }
    c.pid = p.id; c.room = room; conns.set(p.id, c); room.emptyT = 0;
    room.rejoin(p.id);
  }

  // ---------------------------------------------------------------- the step: 20 a second; what each page sees, 10
  let n = 0;
  const step = setInterval(() => {
    const t = now(); n++;
    for (const [code, room] of rooms) {
      if (!room.size) { if (room.emptyT && t - room.emptyT > 60000) rooms.delete(code); continue; }
      room.tick();
      if (n % 2 === 0) for (const id of room.players.keys()) sendTo(id, room.snapshot(id));
    }
    if (n % 100 === 0) for (const c of conns.values()) { if (t - c.seen > L.idleS * 1000) c.ws.close(1001, 'idle'); else c.ws.ping(); }
  }, 50);
  step.unref?.();

  return new Promise((ok) => server.listen(port, host, () => {
    const addr = server.address();
    ok({ port: addr.port, host, rooms, stats, server,
      close: () => new Promise((done) => { clearInterval(step); for (const c of conns.values()) c.ws.close(1001, 'closing'); server.close(() => done()); setTimeout(done, 1500).unref(); }) });
  }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startServer().then((s) => {
    console.log(`Sabha on ws://${s.host}:${s.port}/sabha${process.env.SITE_DIR ? `  (the game's page at http://${s.host}:${s.port}/)` : ''}${process.env.SABHA_DEV === '1' ? '  DEV CLOCK ON' : ''}`);
    const bye = () => s.close().then(() => process.exit(0));
    process.on('SIGINT', bye); process.on('SIGTERM', bye);
  });
}
