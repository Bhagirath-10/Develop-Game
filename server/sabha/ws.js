// A small WebSocket server (RFC 6455) on Node's own http module: text messages only, no extensions, no dependencies.
// What it refuses: a frame from a page that is not masked (1002), a binary message (1003), a message over maxBytes
// (1009), a fragmented message over maxBytes, and a page that answers no ping for `deadS` seconds.
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

export class Socket extends EventEmitter {
  constructor(sock, opts) {
    super();
    this.sock = sock; this.maxBytes = opts.maxBytes || 4096; this.buf = Buffer.alloc(0); this.parts = null; this.partLen = 0;
    this.open = true; this.seen = Date.now();
    sock.setNoDelay(true);
    sock.on('data', (d) => this.data(d));
    sock.on('close', () => this.gone(1006));
    sock.on('error', () => this.gone(1006));
    sock.on('end', () => this.gone(1006));
  }
  gone(code) { if (!this.open) return; this.open = false; try { this.sock.destroy(); } catch { /* gone */ } this.emit('close', code); }
  data(d) {
    this.seen = Date.now();
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    if (this.buf.length > this.maxBytes * 2 + 64) return this.close(1009, 'too big');
    while (this.open) {
      const b = this.buf; if (b.length < 2) return;
      const fin = (b[0] & 0x80) !== 0, rsv = b[0] & 0x70, op = b[0] & 0x0f, masked = (b[1] & 0x80) !== 0;
      let len = b[1] & 0x7f, at = 2;
      if (rsv) return this.close(1002, 'rsv');
      if (!masked) return this.close(1002, 'mask');
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); at = 4; }
      else if (len === 127) { if (b.length < 10) return; const hi = b.readUInt32BE(2); len = b.readUInt32BE(6); at = 10; if (hi) return this.close(1009, 'too big'); }
      if (len > this.maxBytes) return this.close(1009, 'too big');
      if (b.length < at + 4 + len) return;
      const mask = b.subarray(at, at + 4); const pl = Buffer.from(b.subarray(at + 4, at + 4 + len));
      for (let i = 0; i < pl.length; i++) pl[i] ^= mask[i & 3];
      this.buf = b.subarray(at + 4 + len);
      if (op === 0x8) { this.close(pl.length >= 2 ? pl.readUInt16BE(0) : 1000, ''); return; }
      if (op === 0x9) { this.frame(0xa, pl); continue; }
      if (op === 0xa) continue;
      if (op === 0x2) return this.close(1003, 'text only');
      if (op === 0x1 || op === 0x0) {
        if (op === 0x1) { if (this.parts) return this.close(1002, 'frag'); this.parts = []; this.partLen = 0; }
        else if (!this.parts) return this.close(1002, 'frag');
        this.parts.push(pl); this.partLen += pl.length;
        if (this.partLen > this.maxBytes) return this.close(1009, 'too big');
        if (fin) { const msg = Buffer.concat(this.parts).toString('utf8'); this.parts = null; this.emit('message', msg); }
        continue;
      }
      return this.close(1002, 'op');
    }
  }
  frame(op, payload) {
    if (!this.open) return;
    const n = payload.length; let head;
    if (n < 126) { head = Buffer.alloc(2); head[1] = n; }
    else if (n < 65536) { head = Buffer.alloc(4); head[1] = 126; head.writeUInt16BE(n, 2); }
    else { head = Buffer.alloc(10); head[1] = 127; head.writeUInt32BE(0, 2); head.writeUInt32BE(n, 6); }
    head[0] = 0x80 | op;
    try { this.sock.write(Buffer.concat([head, payload])); } catch { this.gone(1006); }
  }
  send(text) { this.frame(0x1, Buffer.from(text, 'utf8')); }
  ping() { this.frame(0x9, Buffer.alloc(0)); }
  close(code = 1000, reason = '') {
    if (!this.open) return;
    const r = Buffer.from(String(reason).slice(0, 60), 'utf8'); const p = Buffer.alloc(2 + r.length); p.writeUInt16BE(code, 0); r.copy(p, 2);
    this.frame(0x8, p); this.open = false;
    try { this.sock.end(); } catch { /* gone */ }
    setTimeout(() => { try { this.sock.destroy(); } catch { /* gone */ } }, 500).unref();
    this.emit('close', code);
  }
}

// Take an http 'upgrade' request: true when it became a Socket (onSocket called), false when refused (answered 4xx).
export function upgrade(req, sock, head, opts, onSocket) {
  const refuse = (code, why) => { try { sock.end(`HTTP/1.1 ${code} ${why}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); } catch { /* gone */ } return false; };
  if (String(req.headers.upgrade || '').toLowerCase() !== 'websocket') return refuse(400, 'Bad Request');
  const key = req.headers['sec-websocket-key'];
  if (!key || !/^[A-Za-z0-9+/]{22}==$/.test(key) || req.headers['sec-websocket-version'] !== '13') return refuse(400, 'Bad Request');
  if (opts.allowOrigin && !opts.allowOrigin(req.headers.origin || '')) return refuse(403, 'Forbidden');
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const s = new Socket(sock, opts);
  onSocket(s);
  if (head && head.length) s.data(head);
  return true;
}
