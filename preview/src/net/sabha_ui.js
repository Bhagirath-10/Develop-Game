// "Play together": the pause menu's panel for the Sabha (docs/design/19-multiplayer.md).  Out of a room: the name
// (the player's profile name), the kingdom whose Sainik he is, the server, and New room / Join with a code.  In a room:
// the code to share, the players, and what to do (go to a place, a bout, the race or the archery, co-op work, a
// quick word), the rules of fair fight, Leave.  Each choice goes back to play at once.  Phone first: one column at
// 640 x 360, two from 760 px; no more than four buttons in a row.
import { sw } from './sabha_words.js';
import * as R from '../../../server/sabha/rules.js';
import { PW } from '../ui/profile_words.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const rgb = (c) => `rgb(${c.map((x) => Math.round(x * 255)).join(',')})`;
// the panel's title word (ui.js looks a panel's id up in the menus' words)
for (const l of ['en', 'hi']) if (PW[l] && !PW[l].together) PW[l].together = sw(l, 'together');

export class SabhaUi {
  constructor(u) { this.u = u; this.busy = false; this.msg = ''; this.pick = null; css(); }
  get lang() { return this.u.lang === 'hi' ? 'hi' : 'en'; }
  w(k, o) { return sw(this.lang, k, o); }
  get S() { return this.u.game && this.u.game.sabha; }
  label() { return this.w('together'); }
  back() { this.u.resume(); }

  build(body, res) {
    body.classList.add('sb-p'); this.body = body; this.res = res;
    const S = this.S;
    if (!S) { el('p', 'sb-note', body, '…'); return; }
    if (S.on) this.room(body, S); else this.door(body, S);
  }
  btn(parent, id, label, fn, cls = '') {
    const b = el('button', 'sb-pbtn ' + cls, parent, esc(label)); b.type = 'button'; b.dataset.ui = id; b.dataset.f = 'p';
    b.addEventListener('click', () => fn()); return b;
  }
  redraw() { if (this.body && this.body.isConnected) { this.body.innerHTML = ''; this.build(this.body, this.res); } }

  // ---------------------------------------------------------------- out of a room
  door(body, S) {
    const P = S.prefs;
    const col = el('div', 'sb-col', body);
    el('label', 'sb-lab', col, `${esc(this.w('name'))} <small>(${esc(this.w('not_real'))})</small>`);
    const name = el('input', 'sb-in', col); name.value = P.name; name.maxLength = 16; name.dataset.ui = 'sabha_name'; name.autocomplete = 'off';
    el('label', 'sb-lab', col, esc(this.w('kingdom')));
    const ks = el('div', 'sb-ks', col);
    let kingdom = P.kingdom;
    for (const k of R.KINGDOMS) {
      const b = el('button', 'sb-k' + (k.id === kingdom ? ' on' : ''), ks, `<i style="background:${rgb(k.a)};border-color:${rgb(k.b)}"></i>${esc(k[this.lang])}`);
      b.type = 'button'; b.dataset.ui = 'sabha_k_' + k.id; b.dataset.f = 'p';
      b.addEventListener('click', () => { kingdom = k.id; for (const x of ks.children) x.classList.toggle('on', x === b); });
    }
    const col2 = el('div', 'sb-col', body);
    el('label', 'sb-lab', col2, esc(this.w('server')));
    const server = el('input', 'sb-in', col2); server.value = P.server; server.placeholder = location.host || '192.168.43.1:8787'; server.dataset.ui = 'sabha_server'; server.autocomplete = 'off';
    el('p', 'sb-note', col2, esc(this.w('lan')));
    const row = el('div', 'sb-rowp', col2);
    const go = async (kind) => {
      if (this.busy) return; this.busy = true; this.msg = this.w('connecting'); note.textContent = this.msg;
      const r = await S.enter(kind, { name: name.value, kingdom, server: server.value, code: code.value }).then(() => null, (e) => e.message);
      this.busy = false;
      if (r) { const k = 'no_' + r; this.msg = this.w(k) !== k ? this.w(k) : this.w(r === 'offline' ? 'offline' : r); note.textContent = this.msg; return; }
      this.msg = ''; this.u.resume();
    };
    this.btn(row, 'sabha_make', this.w('make'), () => go('make'), 'gold');
    const jr = el('div', 'sb-rowp', col2);
    const code = el('input', 'sb-in code', jr); code.value = P.code || ''; code.maxLength = 5; code.placeholder = this.w('code'); code.dataset.ui = 'sabha_code'; code.autocomplete = 'off';
    code.addEventListener('input', () => { code.value = R.cleanCode(code.value); });
    this.btn(jr, 'sabha_join', this.w('join'), () => go('join'));
    const note = el('p', 'sb-msg', col2, esc(this.msg)); note.dataset.ui = 'sabha_msg';
    this.rules(body);
  }

  // ---------------------------------------------------------------- in a room
  room(body, S) {
    const n = S.net, me = n.id, u = this.u;
    const col = el('div', 'sb-col', body);
    el('div', 'sb-code', col, `<small>${esc(this.w('share'))}</small><b data-ui="sabha_code_big">${esc(n.code)}</b>`);
    const list = el('div', 'sb-list', col);
    for (const p of n.players.values()) {
      const K = R.KINGDOMS.find((k) => k.id === p.kingdom) || R.KINGDOMS[0];
      const r = el('div', 'sb-pl', list, `<i style="background:${rgb(K.a)};border-color:${rgb(K.b)}"></i><span>${esc(p.name)}${p.id === me ? ` <em>(${esc(this.w('you'))})</em>` : ''}</span>`);
      r.dataset.ui = 'sabha_pl_' + p.id;
      if (p.id !== me) this.btn(r, 'sabha_bout_' + p.id, this.w('duel'), () => { this.pick = p.id; this.redraw(); });
      if (p.id !== me && n.owner === me) this.btn(r, 'sabha_away_' + p.id, this.w('send_away'), () => u.confirm(`${this.w('send_away')}: ${p.name}?`, () => { S.sendAway(p.id); this.redraw(); }));
    }
    if (this.pick && n.players.has(this.pick)) {
      const r = el('div', 'sb-rowp', col);
      for (const k of Object.keys(R.DUELS)) this.btn(r, 'sabha_kind_' + k, this.w(k), () => { S.challenge(this.pick, k); this.pick = null; this.u.resume(); });
    }
    const lr = el('div', 'sb-rowp', col);
    this.btn(lr, 'sabha_dnd', `${S.dnd ? '✓ ' : ''}${this.w('dnd')}`, () => { S.setDnd(!S.dnd); this.redraw(); }, S.dnd ? 'gold' : '');
    this.btn(lr, 'sabha_leave', this.w('leave'), () => { S.leave(); this.redraw(); });
    const col2 = el('div', 'sb-col', body);
    el('h4', 'sb-h', col2, esc(this.w('go_to')));
    const go = el('div', 'sb-rowp', col2);
    for (const [id, k] of [['sabha', 'sabha'], ['arena', 'arena'], ['race', 'race_road'], ['school', 'school']]) this.btn(go, 'sabha_go_' + id, this.w(k), () => { S.travel(id); this.u.resume(); });
    el('h4', 'sb-h', col2, esc(this.w('games')));
    const ct = el('div', 'sb-rowp', col2);
    this.btn(ct, 'sabha_race', this.w('race'), () => { S.joinRace(); this.u.resume(); });
    this.btn(ct, 'sabha_archery', this.w('archery'), () => { S.joinArchery(); this.u.resume(); });
    this.btn(ct, 'sabha_riddle', this.w('riddle'), () => { S.joinRiddle(); this.u.resume(); });
    if (S.race || S.arch || S.work || S.riddle) this.btn(ct, 'sabha_quit', this.w('quit'), () => { S.quit(); this.u.resume(); });
    el('h4', 'sb-h', col2, esc(this.w('contracts')));
    const wk = el('div', 'sb-rowp', col2);
    if (S.running && !S.work) this.btn(wk, 'sabha_join_work', this.w('join_work'), () => { S.joinWork(); this.u.resume(); }, 'gold');
    for (const k of Object.keys(R.CONTRACTS)) this.btn(wk, 'sabha_work_' + k, this.w(k), () => { S.startWork(k); this.u.resume(); });
    el('h4', 'sb-h', col2, esc(this.w('quick')));
    const qw = el('div', 'sb-rowp', col2);
    for (const k of ['namaste', 'well_fought', 'follow', 'help']) this.btn(qw, 'sabha_say_' + k, R.WORDS[k][this.lang], () => { S.sayWord(k); this.u.resume(); });
    el('p', 'sb-note', col2, `${esc(this.w('jaya'))}: <b>${S.jaya}</b> · ${esc(this.w('purse'))}: <b>${S.purse}</b>`);
    this.rules(body);
  }
  rules(body) {
    const r = el('div', 'sb-col sb-rules', body);
    el('h4', 'sb-h', r, esc(this.w('rules')));
    el('ul', '', r, ['rule1', 'rule2', 'rule3', 'rule4', 'rule5', 'rule6'].map((k) => `<li>${esc(this.w(k))}</li>`).join(''));
  }
}

function css() {
  if (document.getElementById('sabha-ui-css')) return;
  const s = document.createElement('style'); s.id = 'sabha-ui-css';
  s.textContent = `
.sb-p { display: grid; grid-template-columns: 1fr; gap: 12px; align-content: start; }
@media (min-width: 760px) { .sb-p { grid-template-columns: 1fr 1fr; } .sb-rules { grid-column: 1 / -1; } }
.sb-col { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.sb-lab, .sb-h { font-size: 13px; color: var(--u-gold2, #f3d08a); margin: 4px 0 0; font-weight: 600; }
.sb-in { font: inherit; font-size: 16px; padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(243, 208, 138, 0.4); background: rgba(0, 0, 0, 0.35); color: #f3e6c8; min-width: 0; }
.sb-lab small { font-weight: 400; opacity: 0.8; margin-left: 4px; }
.sb-in.code { width: 8.4em; letter-spacing: 0.2em; text-transform: uppercase; } .sb-in.code::placeholder { letter-spacing: 0.06em; }
.sb-ks { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.sb-k { font: inherit; font-size: 13px; padding: 6px 4px; border-radius: 8px; border: 1px solid rgba(243, 208, 138, 0.25); background: rgba(0, 0, 0, 0.25); color: #f3e6c8; display: flex; gap: 5px; align-items: center; justify-content: center; white-space: nowrap; overflow: hidden; }
.sb-k.on { border-color: #f3d08a; background: rgba(200, 144, 47, 0.3); }
.sb-k i, .sb-pl i { width: 12px; height: 12px; border-radius: 50%; border: 3px solid; flex: none; }
.sb-rowp { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.sb-pbtn { font: inherit; font-size: 14px; min-height: 38px; padding: 6px 14px; border-radius: 19px; border: 1px solid rgba(243, 208, 138, 0.5); background: rgba(30, 20, 10, 0.7); color: #f3e6c8; }
.sb-pbtn.gold { background: #c8902f; color: #1b140d; border-color: #f3d08a; font-weight: 600; }
.sb-note { font-size: 12px; opacity: 0.8; margin: 2px 0; }
.sb-msg { font-size: 14px; color: #f3b08a; min-height: 1.2em; margin: 2px 0; }
.sb-code { display: flex; flex-direction: column; align-items: flex-start; }
.sb-code b { font-size: 30px; letter-spacing: 0.25em; color: #f3d08a; }
.sb-list { display: flex; flex-direction: column; gap: 4px; }
.sb-pl { display: flex; gap: 8px; align-items: center; padding: 3px 6px; border-radius: 8px; background: rgba(0, 0, 0, 0.2); }
.sb-pl span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sb-pl .sb-pbtn { min-height: 32px; padding: 3px 12px; }
.sb-rules ul { margin: 0; padding-left: 18px; font-size: 13px; line-height: 1.5; }
`;
  document.head.appendChild(s);
}
