// The problem report (Pause > Report a problem, Settings > Report a problem).
// The game writes down by itself what goes wrong while somebody plays, and keeps it on the device after it is closed:
// faults of the code (with their place in it), files that did not load, a picture that stands still, a low frame rate,
// a mission part that takes very long, deaths, retries and skips, and a game that ended without being put away (a crash).
// On the page the player adds what he saw in his own words and takes the report out: copied, or as a file.
// NOTHING IS SENT by the game.  The report holds no name of the player and no address (clean() below); it holds the phone's
// model, the place in the story and the numbers above.  tools: preview/read_report.mjs names the lines of the code.
import { S } from './strings.js';
const KEY = 'rathayuga.report', MAX_FAULTS = 40, MAX_EVENTS = 140, MAX_RUNS = 8, MAX_NOTES = 20, NOTE_CHARS = 1000;
const SAVE_MS = 5000, FREEZE_S = 1.5, SLOW_FPS = 20, SLOW_WINDOWS = 3, WINDOW_S = 10, LONG_S = [300, 900];

export const RW = {
  en: { report: 'Report a problem', rp_ask: 'What went wrong? Any idea to make it better?', rp_copy: 'Copy', rp_file: 'To a file', rp_clear: 'Clear', rp_clear_q: 'Clear the report?', rp_none: 'The game found no problem.', rp_found: 'The game noted', rp_note: 'Nothing is sent by itself. Copy the report and send it to us.',
    rp_copied: 'Copied. Paste it in a message.', rp_saved: 'The report is in the file.', rp_failed: 'That did not work. Try the other button.', rp_fault: ['error', 'errors'], rp_crash: ['sudden stop', 'sudden stops'], rp_freeze: ['freeze', 'freezes'], rp_slow: ['slow time', 'slow times'], rp_long: ['long wait in a mission', 'long waits in missions'], rp_notes: ['note', 'notes'] },
  hi: { report: 'गड़बड़ बताएँ', rp_ask: 'क्या गड़बड़ हुई? कोई सुझाव?', rp_copy: 'कॉपी करें', rp_file: 'फ़ाइल में रखें', rp_clear: 'मिटाएँ', rp_clear_q: 'रिपोर्ट मिटाएँ?', rp_none: 'खेल को कोई गड़बड़ नहीं मिली।', rp_found: 'खेल ने लिखा', rp_note: 'अपने आप कुछ नहीं भेजा जाता। रिपोर्ट कॉपी करके हमें भेजें।',
    rp_copied: 'कॉपी हो गई। संदेश में चिपकाएँ।', rp_saved: 'रिपोर्ट फ़ाइल में है।', rp_failed: 'नहीं हो पाया। दूसरा बटन आज़माएँ।', rp_fault: ['गड़बड़ी', 'गड़बड़ियाँ'], rp_crash: ['बार अचानक बंद', 'बार अचानक बंद'], rp_freeze: ['बार अटका', 'बार अटका'], rp_slow: ['बार धीमा', 'बार धीमा'], rp_long: ['लंबा इंतज़ार', 'लंबे इंतज़ार'], rp_notes: ['नोट', 'नोट'] },
};

for (const l of ['en', 'hi']) Object.assign(S[l], { report: RW[l].report, rp_open: { en: 'Open', hi: 'खोलें' }[l] });

// a text without addresses: hosts of links, plain IP addresses, mail addresses, long data
export function clean(s, max = 300) {
  return String(s ?? '').replace(/data:[^\s)'"]{40,}/g, 'data:…').replace(/\b(https?|wss?):\/\/[^/\s)'"]+/g, '$1://…').replace(/\b\d{1,3}(\.\d{1,3}){3}(:\d+)?\b/g, '(address)').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '(mail)').slice(0, max);
}
// the first places of a stack, short: "app.js:1:52345 app.js:1:991"
export function places(stack) { return (String(stack || '').match(/[\w.-]+\.(?:js|html|txt):\d+:\d+/g) || []).slice(0, 8).join(' '); }

const blank = () => ({ v: 1, faults: [], events: [], runs: [], notes: [] });
const arr = (x) => (Array.isArray(x) ? x : []);

export class Report {
  constructor({ store = null, now = () => Date.now() } = {}) {
    this.store = store; this.now = now; this.d = blank(); this.dirty = false; this.savedAt = -1e9; this.ctx = {}; this.run = null; this.live = true;
    this.win = { t: 0, n: 0, slow: 0 }; this.goal = { k: '', t: 0, told: 0 }; this.freezes = 0; this.slowAt = -1e9; this.bus = null; this.fresh = true;
    try { const j = JSON.parse((store && store.getItem(KEY)) || 'null'); if (j && j.v === 1) this.d = { v: 1, faults: arr(j.faults), events: arr(j.events), runs: arr(j.runs), notes: arr(j.notes) }; } catch { /* a broken report: a new one */ }
  }
  // a new run of the game; the one before it that was never put away ended by itself
  begin(about = {}) {
    const was = this.d.runs[this.d.runs.length - 1];
    if (was && was.open) { was.open = false; was.crash = true; this.event('crash', { last: new Date(was.seen).toISOString().slice(0, 19), at: was.at || null }); }
    const t = this.now(); this.run = { start: t, seen: t, open: true, crash: false, play_s: 0, frames: 0, ...about };
    this.d.runs.push(this.run); if (this.d.runs.length > MAX_RUNS) this.d.runs.shift();
    this.save(true);
  }
  where() { try { return (this.ctx.where && this.ctx.where()) || null; } catch { return null; } }
  fault(e, kind = 'code') {
    const raw = clean((e && e.message) || e || 'unknown'), msg = raw.replace(/^Uncaught (\(in promise\) )?(\w*Error: )?/, ''), at = places(e && e.stack), t = this.now();
    const f = this.d.faults.find((x) => x.msg === msg && (!at || !x.code || x.code === at));
    if (f && kind === 'load' && t - f.last < 1000) return;
    if (f) { if (!at && f.code && t - f.last < 1000) return; if (at && !f.code) { f.code = at; if (t - f.last < 1000) { this.save(true); return; } } f.n++; f.last = t; this.dirty = true; return; }          // (main.js tells the same fault a second time, without its place)
    this.d.faults.push({ kind, name: (e && e.name) || '', msg, code: at, n: 1, first: t, last: t, at: this.where() });
    if (this.d.faults.length > MAX_FAULTS) { const i = this.d.faults.findIndex((x) => x.n < 2); this.d.faults.splice(Math.max(0, i), 1); }
    this.save(true);
  }
  event(what, more = {}) {
    const x = { t: this.now(), what }; for (const [k, v] of Object.entries(more)) if (v != null) x[k] = typeof v === 'string' ? clean(v, 160) : v;
    this.d.events.push(x); if (this.d.events.length > MAX_EVENTS) { const i = this.d.events.findIndex((q) => !/^(crash|freeze|slow|long|picture_lost)$/.test(q.what)); this.d.events.splice(Math.max(0, i), 1); }
    this.dirty = true;
  }
  // put away (the tab hidden, the app in the background) and back
  away(yes) { if (!this.run) return; this.live = !yes; this.fresh = true; this.run.open = !yes; this.run.seen = this.now(); this.save(true); }
  listen(bus) {
    this.bus = bus; if (!bus) return; const id = (e) => e.missionId;
    bus.on('MissionStarted', (e) => this.event('mission', { id: id(e) })); bus.on('MissionPassed', (e) => this.event('passed', { id: id(e) }));
    bus.on('StageStarted', (e) => this.event('part', { id: id(e), part: e.stageId }));
    bus.on('MissionFailed', (e) => this.event('failed', { id: id(e), why: String(e.failId || ''), at: this.where() }));
    bus.on('MissionRetry', (e) => this.event('retry', { id: id(e), part: e.stageId })); bus.on('MissionSkipped', (e) => this.event('skipped', { id: id(e), part: e.stageId }));
    bus.on('PlayerDied', () => this.event('died', { at: this.where() }));
  }
  // every frame drawn: dt the real seconds since the last one
  tick(dt) {
    const R = this.run, c = this.ctx; if (!R || !this.live) return;
    const g = c.game && c.game(); if (g && g.bus && g.bus !== this.bus) this.listen(g.bus);
    const play = !c.mode || c.mode() === 'play';
    if (this.fresh || !play) { this.fresh = !play; this.win.t = this.win.n = 0; }          // (the first frame after a menu or a pause is no freeze)
    else {
      R.play_s += dt; R.frames++;
      if (dt > FREEZE_S && this.freezes < 12) { this.freezes++; this.event('freeze', { s: +dt.toFixed(1), at: this.where() }); }
      const W = this.win; W.t += dt; W.n++;
      if (W.t >= WINDOW_S) {
        const fps = W.n / W.t; W.t = W.n = 0; if (!(R.low_fps <= fps)) R.low_fps = +fps.toFixed(1);
        W.slow = fps < SLOW_FPS ? W.slow + 1 : 0;
        if (W.slow >= SLOW_WINDOWS && this.now() - this.slowAt > 180000) { this.slowAt = this.now(); this.event('slow', { fps: +fps.toFixed(1), at: this.where() }); }
      }
      this.wait(dt);
    }
    const t = this.now(); if (t - this.savedAt > SAVE_MS) { R.seen = t; R.at = this.where(); this.dirty = true; this.save(); }
  }
  // the same goal for five minutes of play, and for fifteen: he may be stuck
  wait(dt) {
    const k = (this.ctx.goal && this.ctx.goal()) || '', G = this.goal; if (k !== G.k) { G.k = k; G.t = 0; G.told = 0; } if (!k) return;
    G.t += dt; if (G.told < LONG_S.length && G.t > LONG_S[G.told]) { G.told++; this.event('long', { min: Math.round(G.t / 60), goal: k, at: this.where() }); }
  }
  // the player's own words: one note for each time he opens the page, kept as he types
  note(n, text) {
    const s = String(text || '').slice(0, NOTE_CHARS); let x = this.d.notes.find((q) => q.n === n);
    if (!s.trim()) { this.d.notes = this.d.notes.filter((q) => q !== x); this.save(true); return; }
    if (!x) { x = { n, t: this.now(), at: this.where() }; this.d.notes.push(x); if (this.d.notes.length > MAX_NOTES) this.d.notes.shift(); }
    x.text = s; this.save(true);
  }
  counts() { const n = (w) => this.d.events.filter((e) => e.what === w).length; return { fault: this.d.faults.length, crash: n('crash') + n('picture_lost'), freeze: n('freeze'), slow: n('slow'), long: n('long'), notes: this.d.notes.length }; }
  save(now = false) {
    if (!this.store || (!now && !this.dirty)) return; this.savedAt = this.now(); this.dirty = false;
    try { this.store.setItem(KEY, JSON.stringify(this.d)); } catch { /* no room: the saves of the game come first, the report stays in memory */ }
  }
  clear() { const r = this.run; this.d = blank(); if (r) this.d.runs.push(r); this.save(true); }
  // the whole report as text: the short version first, then everything
  text() {
    const D = this.d, day = (t) => new Date(t).toISOString().slice(5, 19).replace('T', ' '), w = (a) => (a ? ` @ ${[a.mission, a.part, a.km && a.km.join(',')].filter(Boolean).join(' ')}` : '');
    let dev = {}; try { dev = (this.ctx.device && this.ctx.device()) || {}; } catch { /* no numbers then */ }
    const L = ['RATHAYUGA report ' + new Date(this.now()).toISOString().slice(0, 19), JSON.stringify(dev), ''];
    if (D.notes.length) L.push('NOTES', ...D.notes.map((n) => `${day(n.t)}${w(n.at)}: ${n.text}`), '');
    L.push('ERRORS' + (D.faults.length ? '' : ' none'), ...D.faults.map((f) => `${day(f.last)} x${f.n} [${f.kind}] ${f.name ? f.name + ': ' : ''}${f.msg}${w(f.at)}${f.code ? `\n    ${f.code}` : ''}`), '');
    L.push('RUNS', ...D.runs.map((r) => `${day(r.start)} played ${Math.round(r.play_s / 60)} min, ${r.play_s > 1 ? (r.frames / r.play_s).toFixed(1) : '-'} fps, lowest ${r.low_fps ?? '-'}${r.crash ? ', STOPPED BY ITSELF' : ''}`), '');
    L.push('WHAT HAPPENED', ...D.events.map((e) => { const { t, what, at, ...m } = e; return `${day(t)} ${what} ${Object.values(m).join(' ')}${w(at)}`; }));
    return L.join('\n');
  }
}

// ---------------------------------------------------------------- in the page
let store = null; try { store = window.localStorage; } catch { /* no storage: the report lives as long as the page */ }
export const report = new Report({ store });
// errors: main.js's own list; what is put on it (a file that did not load, say) goes into the report too
export function startReport(errors) {
  addEventListener('error', (e) => { if (e.message || e.error) report.fault(e.error || e.message); });
  addEventListener('unhandledrejection', (e) => report.fault(e.reason || 'promise', 'promise'));
  document.addEventListener('webglcontextlost', () => { report.event('picture_lost', { at: report.where() }); report.save(true); }, true);
  Object.defineProperty(errors, 'push', { value: (...m) => { for (const x of m) report.fault(x, 'load'); return Array.prototype.push.apply(errors, m); } });
  document.addEventListener('visibilitychange', () => report.away(document.visibilityState === 'hidden'));
  addEventListener('pagehide', () => report.away(true)); addEventListener('pageshow', () => { if (report.run) report.away(false); });
  report.begin();
}
export const about = () => { try { return JSON.parse(window.RathayugaDevice.about()); } catch { return null; } };

const CSS = `
.rp { max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
.rp textarea { width: 100%; box-sizing: border-box; height: 92px; resize: none; padding: 10px 12px; border-radius: 8px; border: 1px solid rgba(217,164,65,.6); background: rgba(12,8,4,.7); color: #f7edd8; font: 16px/1.4 var(--sans, sans-serif); user-select: text; -webkit-user-select: text; }
.rp textarea:focus { outline: 2px solid var(--u-gold, #d9a441); }
.rp p { margin: 0; color: #d9ccb0; font: 14px/1.4 var(--sans, sans-serif); } .rp p b { color: #f7edd8; }
.rp-row { display: flex; gap: 10px; flex-wrap: wrap; } .rp-row .ui-btn { min-height: 44px; }
`;
async function copyText(s) {
  try { await navigator.clipboard.writeText(s); return true; } catch { /* a WebView may refuse: the old way */ }
  const t = document.createElement('textarea'); t.value = s; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } t.remove(); return ok;
}
export function buildReport(u, body, res) {
  if (!document.getElementById('rp-css')) { const s = document.createElement('style'); s.id = 'rp-css'; s.textContent = CSS; document.head.appendChild(s); }
  const T = (k) => (RW[u.lang] || RW.en)[k], n = report.now(), box = document.createElement('div'); box.className = 'rp'; body.appendChild(box);
  const ta = document.createElement('textarea'); ta.placeholder = T('rp_ask'); ta.maxLength = NOTE_CHARS; ta.dataset.f = 'p'; ta.dataset.ui = 'report_note'; ta.setAttribute('aria-label', T('rp_ask')); box.appendChild(ta);
  const found = document.createElement('p'); found.dataset.ui = 'report_found';
  const show = () => { const c = report.counts(), L = Object.entries(c).filter(([, v]) => v).map(([k, v]) => `${v} ${T('rp_' + k)[v > 1 ? 1 : 0]}`); found.textContent = L.length ? `${T('rp_found')}: ${L.join(' · ')}` : T('rp_none'); };
  ta.addEventListener('input', () => { report.note(n, ta.value); show(); });
  const row = document.createElement('div'); row.className = 'rp-row'; box.appendChild(row); box.appendChild(found);
  const say = (k) => u.confirm(T(k), null);
  const mk = (id, k, fn, gold) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ui-btn' + (gold ? ' gold' : ''); b.dataset.f = 'p'; b.dataset.ui = id; b.textContent = T(k); b.addEventListener('click', fn); row.appendChild(b); };
  mk('report_copy', 'rp_copy', async () => say((await copyText(report.text())) ? 'rp_copied' : 'rp_failed'), true);
  mk('report_file', 'rp_file', () => {
    const text = report.text(), day = new Date().toISOString().slice(0, 10), app = window.RathayugaFiles;
    if (app) {          // (the app writes .json files: the lines of the report as a list)
      window.__rathayugaFile = (r) => { u.lastFile = r; if (r === 'saved') say('rp_saved'); else if (r !== 'cancelled') say('rp_failed'); };
      const r = app.save(`rathayuga-report-${day}.json`, JSON.stringify({ format: 'rathayuga.report', report: text.split('\n') }, null, 1)); if (r !== 'asked' && r !== 'busy') say('rp_failed'); return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = `rathayuga-report-${day}.txt`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });
  mk('report_clear', 'rp_clear', () => u.confirm(T('rp_clear_q'), () => { report.clear(); ta.value = ''; show(); }));
  const p = document.createElement('p'); p.textContent = T('rp_note'); box.appendChild(p); show();
  if (res) res.report = report;
}
