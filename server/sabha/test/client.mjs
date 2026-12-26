// A small WebSocket client for the tests (Node 20 has no WebSocket of its own): masked text frames, as a browser sends.
import http from 'node:http';
import crypto from 'node:crypto';

export function connect(port, { path = '/sabha', origin } = {}) {
  return new Promise((ok, fail) => {
    const key = crypto.randomBytes(16).toString('base64');
    const req = http.request({ host: '127.0.0.1', port, path, headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': key, 'Sec-WebSocket-Version': '13', ...(origin ? { Origin: origin } : {}) } });
    req.on('upgrade', (res, sock) => {
      const c = { sock, msgs: [], waiters: [], closed: null, buf: Buffer.alloc(0) };
      c.raw = (op, payload, { mask = true } = {}) => {
        const n = payload.length; let head;
        if (n < 126) { head = Buffer.alloc(2); head[1] = n; } else if (n < 65536) { head = Buffer.alloc(4); head[1] = 126; head.writeUInt16BE(n, 2); } else { head = Buffer.alloc(10); head[1] = 127; head.writeUInt32BE(n, 6); }
        head[0] = 0x80 | op;
        if (!mask) { sock.write(Buffer.concat([head, payload])); return; }
        head[1] |= 0x80; const m = crypto.randomBytes(4); const p = Buffer.from(payload); for (let i = 0; i < p.length; i++) p[i] ^= m[i & 3];
        sock.write(Buffer.concat([head, m, p]));
      };
      c.send = (obj) => c.raw(0x1, Buffer.from(typeof obj === 'string' ? obj : JSON.stringify(obj)));
      c.close = () => { try { c.raw(0x8, Buffer.from([0x03, 0xe8])); } catch { /* gone */ } sock.end(); };
      c.next = (pred, ms = 3000) => new Promise((done, no) => {
        const i = c.msgs.findIndex(pred); if (i >= 0) { done(c.msgs.splice(i, 1)[0]); return; }
        const w = { pred, done }; c.waiters.push(w);
        setTimeout(() => { const k = c.waiters.indexOf(w); if (k >= 0) { c.waiters.splice(k, 1); no(new Error('timeout waiting')); } }, ms);
      });
      c.drop = () => { c.msgs.length = 0; };
      sock.on('data', (d) => {
        c.buf = Buffer.concat([c.buf, d]);
        for (;;) {
          const b = c.buf; if (b.length < 2) return;
          const op = b[0] & 0x0f; let len = b[1] & 0x7f, at = 2;
          if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); at = 4; } else if (len === 127) { if (b.length < 10) return; len = b.readUInt32BE(6); at = 10; }
          if (b.length < at + len) return;
          const p = b.subarray(at, at + len); c.buf = b.subarray(at + len);
          if (op === 0x8) { c.closed = p.length >= 2 ? p.readUInt16BE(0) : 1005; continue; }
          if (op === 0x9) { c.raw(0xa, Buffer.from(p)); continue; }
          if (op !== 0x1) continue;
          const msg = JSON.parse(p.toString('utf8'));
          const k = c.waiters.findIndex((w) => w.pred(msg));
          if (k >= 0) { const w = c.waiters.splice(k, 1)[0]; w.done(msg); } else { c.msgs.push(msg); if (c.msgs.length > 500) c.msgs.shift(); }
        }
      });
      sock.on('close', () => { if (c.closed === null) c.closed = 1006; });
      ok(c);
    });
    req.on('response', (res) => fail(Object.assign(new Error('refused ' + res.statusCode), { status: res.statusCode })));
    req.on('error', fail);
    req.end();
  });
}
