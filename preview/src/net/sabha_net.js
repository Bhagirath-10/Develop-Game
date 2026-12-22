// The page's side of the Sabha's connection (server/sabha, docs/design/19-multiplayer.md): a WebSocket, the room's
// messages, the server's clock, and each other player's recent places for drawing him smoothly 120 ms in the past
// (interpolation; a little past the last one when a snapshot is late).  No game code here: sabha_play.js uses it.
import { PROTO, cleanCode, HANDS } from '../../../server/sabha/rules.js';

const KEEP = 24;                    // snapshots kept per player
export const BEHIND_MS = 120;        // how far in the past the others are drawn
const EXTRA_MS = 250;               // at most this far past the last snapshot (then they stand)

// Unencrypted ws:// is only for a Sabha at home: this computer, or a private address of the Wi-Fi or hotspot (10/8,
// 172.16/12, 192.168/16, 169.254/16).  Everything else must be wss://.  Asked of the host as the browser's own URL
// parser wrote it, so 0x7f.1 or 3232235777 are seen for what they are; a name (other than localhost) is never "home",
// since a name can point anywhere.
export function homeHost(host) {
  const h = String(host || '').toLowerCase();
  if (h === 'localhost' || h === '[::1]') return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h); if (!m) return false;
  const [a, b, c, d] = m.slice(1).map(Number); if ([a, b, c, d].some((x) => x > 255)) return false;
  return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}
// may the page open this address?  The last gate, asked again right before every connection.
export function safeUrl(url) {
  let u; try { u = new URL(url); } catch { return false; }
  if (u.username || u.password || !u.hostname) return false;
  return u.protocol === 'wss:' || (u.protocol === 'ws:' && homeHost(u.hostname));
}
// what the player typed -> { url } or { why }: 'server' (not an address), 'unsafe' (an internet server without wss://)
export function readServer(input, loc = typeof location !== 'undefined' ? location : null) {
  let s = String(input || '').trim();
  if (!s) {
    if (!loc || !/^https?:$/.test(loc.protocol) || /androidplatform\.net$/.test(loc.hostname)) return { why: 'server' };
    s = `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}`;
  }
  if (s.length > 200 || /[\s\\\u0000-\u001f]/.test(s)) return { why: 'server' };
  s = s.replace(/^http(s?):\/\//i, 'ws$1://');
  const typed = /^wss?:\/\//i.test(s);
  if (!typed && /^[a-z][a-z0-9+.-]*:\/\//i.test(s)) return { why: 'server' };        // ftp://, file:// ...
  let u; try { u = new URL(typed ? s : 'ws://' + s); } catch { return { why: 'server' }; }
  if (u.username || u.password || !u.hostname) return { why: 'server' };
  // no ws:// or wss:// typed: a home address is plain, any other is encrypted
  if (!typed && !homeHost(u.hostname)) { try { u = new URL('wss://' + s); } catch { return { why: 'server' }; } }
  u.hash = ''; u.search = ''; if (u.pathname === '/' || !u.pathname) u.pathname = '/sabha';
  const url = u.toString().replace(/\/$/, '');
  return safeUrl(url) ? { url } : { why: 'unsafe' };
}
export const serverUrl = (input, loc) => readServer(input, loc).url || '';

// The Android app keeps plain ws:// shut and opens it only for a home address, which it checks itself (MainActivity,
// NetBridge); a browser has no such lock.
async function openHome(url) {
  const B = typeof window !== 'undefined' && window.RathayugaNet;
  if (!B || !B.home) return;
  const u = new URL(url), plain = u.protocol === 'ws:';
  if (!B.home(plain ? u.hostname : '') && plain) throw new Error('unsafe');
  if (plain) await new Promise((r) => setTimeout(r, 250));      // the WebView takes the new setting a moment later
}

export class SabhaNet {
  constructor() {
    this.ws = null; this.state = 'off';          // off | connecting | open | room
    this.id = null; this.code = null; this.players = new Map(); this.names = new Map(); this.venues = null; this.dev = false;
    this.handlers = new Map(); this.buf = new Map(); this.bandits = new Map(); this.thing = null; this.jobs = new Map(); this.duel = null;
    this.offset = null; this.rtt = null; this.pingT = 0; this.hour = 8; this.ack = 0; this.lastSnap = 0; this.snaps = 0;
    this.sent = 0; this.recv = 0; this.log = [];
  }
  on(e, fn) { if (!this.handlers.has(e)) this.handlers.set(e, []); this.handlers.get(e).push(fn); }
  emit(e, x) { for (const fn of [...(this.handlers.get(e) || [])]) { try { fn(x); } catch (err) { console.error(err); } } }
  now() { return Date.now(); }
  serverNow() { return this.now() + (this.offset || 0); }

  async connect(url) {
    this.close();
    if (!safeUrl(url)) throw new Error('unsafe');          // whatever the way here: no plain line to the internet
    await openHome(url);
    return new Promise((ok, fail) => {
      let ws;
      try { ws = new WebSocket(url); } catch (e) { fail(e); return; }
      this.ws = ws; this.state = 'connecting'; this.url = url;
      const t = setTimeout(() => { if (this.state === 'connecting') { try { ws.close(); } catch { /* gone */ } fail(new Error('timeout')); } }, 8000);
      ws.onopen = () => { clearTimeout(t); this.state = 'open'; this.ping(); ok(); };
      ws.onerror = () => { clearTimeout(t); if (this.state === 'connecting') fail(new Error('offline')); };
      ws.onclose = (e) => { clearTimeout(t); const was = this.state; this.state = 'off'; this.ws = null; if (was === 'room' || was === 'open') this.emit('closed', { code: e.code, reason: e.reason }); this.reset(); };
      ws.onmessage = (e) => { this.recv++; let m; try { m = JSON.parse(e.data); } catch { return; } this.message(m); };
    });
  }
  reset() { this.id = null; this.code = null; this.owner = null; this.players.clear(); this.buf.clear(); this.bandits.clear(); this.thing = null; this.jobs.clear(); this.duel = null; }
  // the line is open but dead (a tunnel, a changed network): the browser may not tell for minutes. Let go, as if it had closed.
  lost() {
    const ws = this.ws; if (!ws) return; const was = this.state;
    ws.onopen = ws.onerror = ws.onclose = ws.onmessage = null; try { ws.close(4998, 'silent'); } catch { /* gone */ }
    this.ws = null; this.state = 'off'; if (was === 'room') this.emit('closed', { code: 4998, reason: 'silent' }); this.reset();
  }
  close() {
    if (this.ws) { try { this.ws.close(1000, 'bye'); } catch { /* gone */ } }
    this.ws = null; this.state = 'off'; this.reset();
    if (typeof window !== 'undefined' && window.RathayugaNet && window.RathayugaNet.home) window.RathayugaNet.home('');      // the app's lock shut again
  }
  send(m) { if (!this.ws || this.ws.readyState !== 1) return false; this.ws.send(JSON.stringify(m)); this.sent++; return true; }
  ping() { this.pingT = this.now(); this.send({ t: 'ping', c: this.pingT }); }

  // make or join a room: resolves with the welcome, rejects with the server's reason
  enter(kind, { name, kingdom, code, token }) {
    return new Promise((ok, fail) => {
      const done = (m) => { this.off('welcome', done); this.off('no', bad); ok(m); };
      const bad = (m) => { if (m.ref !== kind) return; this.off('welcome', done); this.off('no', bad); fail(new Error(m.why)); };
      this.on('welcome', done); this.on('no', bad);
      this.send(kind === 'make' ? { t: 'make', name, kingdom, proto: PROTO } : kind === 'rejoin' ? { t: 'rejoin', code: cleanCode(code), token, proto: PROTO } : { t: 'join', code: cleanCode(code), name, kingdom, proto: PROTO });
    });
  }
  off(e, fn) { const l = this.handlers.get(e); if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } }

  message(m) {
    switch (m.t) {
      case 'pong': {
        const t = this.now(), rtt = t - m.c;
        if (rtt >= 0 && (this.rtt === null || rtt <= this.rtt * 1.5)) {
          const off = m.s - (m.c + rtt / 2);
          this.offset = this.offset === null ? off : this.offset + (off - this.offset) * 0.3;
          this.rtt = this.rtt === null ? rtt : this.rtt + (rtt - this.rtt) * 0.3;
        }
        return;
      }
      case 'welcome':
        this.state = 'room'; this.id = m.id; this.code = m.code; this.venues = m.venues; this.dev = !!m.dev; this.hour = Number(m.hour) || 0; m.you.purse = num(m.you.purse, 1e6); m.you.jaya = num(m.you.jaya, 1e6); this.token = m.token || this.token; this.owner = m.owner;
        if (this.offset === null) this.offset = m.now - this.now();
        this.players.clear(); for (const p of m.players) this.players.set(p.id, { ...p });
        this.names.clear(); for (const p of m.players) this.names.set(p.id, p.name);       // (kept when one leaves or his line is cut: the card at the end names him)
        break;
      case 'snap': this.snap(m); break;
      case 'ev':
        if (m.e === 'joined') this.players.set(m.id, { id: m.id, name: m.name, kingdom: m.kingdom, jaya: 0 });
        if (m.e === 'joined' || m.e === 'back') this.names.set(m.id, m.name);
        if (m.e === 'left' || m.e === 'away') { this.players.delete(m.id); this.buf.delete(m.id); }
        if (m.e === 'back') this.players.set(m.id, { id: m.id, name: m.name, kingdom: m.kingdom, jaya: 0 });
        if (m.e === 'owner') this.owner = m.id;
        if (m.e !== 'race_pos') { this.log.push(m.e); if (this.log.length > 200) this.log.shift(); }
        break;
      default: break;
    }
    if (m.t === 'ev') clean(m);
    this.emit(m.t, m);
    if (m.t === 'ev') this.emit('ev:' + m.e, m);
  }
  snap(m) {
    const t = m.now - (this.offset || 0);      // when it was, on this page's clock
    this.hour = m.hour; this.ack = m.ack; this.lastSnap = this.now(); this.snaps++;
    for (const r of m.ps) {
      const [id, E, N, H, yaw, mv, w, dr, bk, hp, st, at, lo, hd] = r;
      if (!this.buf.has(id)) this.buf.set(id, []);
      const b = this.buf.get(id); b.push({ t, p: [E, N, H], yaw, mv, w, dr: !!dr, bk: !!bk, hp, st, at, lo: !!lo, pot: !!(hd & 1), busy: !!(hd & 2) });
      if (b.length > KEEP) b.shift();
    }
    const seen = new Set();
    for (const r of m.bs || []) {
      const [id, E, N, H, yaw, hp, st, hitT, kind, act, actT] = r; seen.add(id);
      if (!this.bandits.has(id)) this.bandits.set(id, { id, buf: [] });
      const b = this.bandits.get(id); b.hp = hp; b.st = st; b.hitT = hitT; b.kind = kind; b.act = act; b.actT = actT; b.buf.push({ t, p: [E, N, H], yaw }); if (b.buf.length > KEEP) b.buf.shift();
    }
    for (const id of [...this.bandits.keys()]) if (!seen.has(id)) this.bandits.delete(id);
    // the jobs for hands and the chief's call (server/sabha/work.js workSnap)
    this.jobs.clear(); for (const [id, kind, E, N, k, n, left] of Array.isArray(m.jb) ? m.jb.slice(0, 12) : []) if (HANDS[kind]) this.jobs.set(String(id), { id: String(id), kind, p: [Number(E) || 0, Number(N) || 0], k: num(k, 100) / 100, n: num(n, 8), left: num(left, 999) });
    const D = Array.isArray(m.du) ? m.du : null; this.duel = D ? { chief: D[0], to: D[1], on: !!D[2], at: [Number(D[3]) || 0, Number(D[4]) || 0], r: Math.min(20, Number(D[5]) || 0), left: num(D[6], 60) } : null;
    this.thing = m.th ? { p: [m.th[0], m.th[1]], hp: m.th[2], kind: m.th[3] } : null;
  }
  // this player as the server has him
  mine() { const b = this.buf.get(this.id); return b && b.length ? b[b.length - 1] : null; }
  // where someone is to be drawn now: between the two snapshots round (now - BEHIND_MS)
  sample(list, at = this.now() - BEHIND_MS) {
    if (!list || !list.length) return null;
    let i = list.length - 1;
    while (i > 0 && list[i - 1].t > at) i--;
    const b = list[i], a = i > 0 ? list[i - 1] : null;
    if (!a || at >= b.t) {
      // past the last one: a little on along its way, then he stands
      if (a && at > b.t && at - b.t < EXTRA_MS && b.t > a.t) { const k = (at - b.t) / (b.t - a.t); return { ...b, p: lerp3(b.p, b.p.map((x, j) => x + (x - a.p[j]) * k), 1), yaw: b.yaw }; }
      return b;
    }
    const k = Math.max(0, Math.min(1, (at - a.t) / Math.max(1, b.t - a.t)));
    return { ...b, p: lerp3(a.p, b.p, k), yaw: lerpAngle(a.yaw, b.yaw, k) };
  }
}
// A Sabha may be anybody's: what it sends is taken as small whole numbers where the page counts, pays or repeats a sign
const num = (x, max) => Math.max(0, Math.min(max, Math.floor(Number(x)) || 0));
const nums = (o, max) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 16).map(([k, v]) => [k, num(v, max)]));
const CAPS = { paid: 60, gave: 500, got: 500, round: 9, round_go: 9, wave: 99, arrow: 99, riddle_q: 99, riddle_a: 99, race_post: 99 };
const PRAISE = ['duel', 'raised', 'water', 'hands', 'bound', 'beat', 'stood'];
export function clean(m) {
  if (m.n !== undefined) m.n = num(m.n, CAPS[m.e] ?? 999);
  for (const k of ['purse', 'score', 'left', 'arrows', 'of', 'caps', 's', 'win']) if (typeof m[k] === 'number' || (m[k] !== undefined && !['win'].includes(k) && typeof m[k] !== 'object')) m[k] = num(m[k], k === 'purse' ? 1e6 : k === 'win' || k === 'arrows' ? 20 : 9999);
  for (const k of ['wins', 'got', 'score', 'pays']) if (m[k] && typeof m[k] === 'object') m[k] = nums(m[k], k === 'wins' ? 9 : 9999);
  if (m.e === 'contract_end') {
    for (const k of ['honours', 'all']) m[k] = (Array.isArray(m[k]) ? m[k] : []).slice(0, 3).filter((x) => ['word', 'mercy', 'whole', 'freed'].includes(x));
    m.tally = (Array.isArray(m.tally) ? m.tally : []).slice(0, 8).filter((x) => Array.isArray(x) && PRAISE.includes(x[1])).map((x) => [String(x[0]), x[1], num(x[2], 999)]);
  }
  if (Array.isArray(m.order)) m.order = m.order.slice(0, 16).map((o) => (o && typeof o === 'object' ? { ...o, score: num(o.score, 9999), t: Math.max(0, Math.min(9999, Number(o.t) || 0)) } : String(o)));
  return m;
}
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export function lerpAngle(a, b, k) { const d = b - a; return Number.isFinite(d) ? a + Math.atan2(Math.sin(d), Math.cos(d)) * k : 0; }       // (no loop: a huge angle would hold the page up)
