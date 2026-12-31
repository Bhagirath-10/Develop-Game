// The Patra: the hero's "phone", made period-true (doc 11 HUD, doc 02 story).  Palm-leaf letters are brought by runners
// at the story's moments and after the player's choices; a messenger (doota) carries his own word to his horse, his
// charioteer and his friend; and the work of the moment is listed with its way marks.  Three tabs:
//   Messages  the letters that came (unread ones marked; a letter that names a place puts a way mark there when read)
//   Contacts  send for the horse, send for the charioteer (mount.js), ask the friend for advice (a help line that reads
//             the story's state), ask the friend to meet you here or at the way mark within a muhurta (he comes there)
//   Tasks     the mission's objective now, the next story mission, the side work open now, the way mark, a meeting
// Opened with B, the gamepad's Back button, the leaf button of the phone's top bar or the leaf chip of the desktop HUD;
// Esc (ui.js -> hero.back), B or the gamepad's B close it.  The hero stands still while it is open; time goes on.
// What came and what was read is kept in the saves (ui/session.js: toJson / fromJson).  Nothing here runs per frame
// but a check of a few numbers: letters are looked for once a second, the panel is drawn only when it changes.
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { PW, LETTERS } from './patra_words.js';
import { LEAF_CSS, leafHtml, PatraLeaf } from './patra_leaf.js';
import { inputMode, glyph } from './padmode.js';

const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));
const BY_ID = new Map(LETTERS.map((l) => [l.id, l]));
const _p = new THREE.Vector3();
const TABS = ['msgs', 'contacts', 'tasks'];
const MEET_H = 0.8;              // a muhurta (48 minutes) of game time: 72 s of free play (campaign.js: an hour is 90 s)
const MEET_WAIT_H = 3;           // the friend waits this long at the place, then goes home
// seconds between two letters (doc 21 E2: several can fall due at once, at a new chapter): one each 3 minutes; the first
// after a mission passed or of a new chapter comes at once (the story's own news), the rest also wait for the world's
// one clock of offers (game/comings.js)
const GAP_S = 180;
// a palm leaf: a long strip with the two string holes
export const LEAF_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9.2C2 7.6 3 6.5 4.6 6.5h14.8C21 6.5 22 7.6 22 9.2v5.6c0 1.6-1 2.7-2.6 2.7H4.6C3 17.5 2 16.4 2 14.8z"/><circle cx="6.5" cy="12" r="1"/><circle cx="17.5" cy="12" r="1"/><path d="M9 10.3h6M9 13.7h6"/></svg>';

const CSS = `
.pt-panel { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(560px, 94vw); max-height: min(560px, 90vh); display: none; flex-direction: column; pointer-events: auto; z-index: 2;
  background: rgba(16,11,6,0.94); border: 1px solid rgba(217,164,65,0.7); border-radius: 8px; box-shadow: 0 6px 30px rgba(0,0,0,0.6); color: #f4ead6; }
.pt-panel.on { display: flex; animation: gfade 0.15s; }
/* a phone: the panel hangs from the top, so its tabs stay where they are when a list is longer (a tap at a tab's old place shut it) */
@media (max-height: 500px) { .pt-panel { top: max(5vh, 10px); transform: translate(-50%, 0); } #hero-ui .pt-tab, #hero-ui .pt-x { min-height: 44px; min-width: 44px; } }
.pt-head { display: flex; align-items: center; gap: 8px; padding: 8px 8px 0 12px; }
#hero-ui .pt-head > svg { width: 26px; height: 26px; color: #d9a441; flex: none; }
.pt-head > b { font: 600 15px/1 var(--serif, Georgia, serif); letter-spacing: 0.06em; color: #d9a441; margin-right: 6px; }
.pt-tabs { display: flex; gap: 4px; flex: 1; }
.pt-tab { position: relative; flex: 1; min-height: 34px; padding: 4px 8px; background: rgba(40,28,16,0.8); border: 1px solid transparent; border-radius: 4px 4px 0 0; color: #c9b896; font: inherit; font-size: 13px; cursor: pointer; }
.pt-tab.on { color: #1b140d; background: #d9a441; } .pt-tab.foc { border-color: #fff3cf; }
.pt-x { background: none; border: 0; color: #f4ead6; font-size: 24px; min-width: 40px; min-height: 36px; cursor: pointer; }
.pt-body { overflow-y: auto; padding: 8px 10px 4px; border-top: 2px solid #d9a441; min-height: 120px; }
.pt-row { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; margin: 3px 0; padding: 6px 10px; background: rgba(40,28,16,0.8); border: 1px solid transparent; border-radius: 4px; color: #f4ead6; font: inherit; font-size: 14px; text-align: left; cursor: pointer; }
.pt-row.sel, .pt-row:hover { border-color: #d9a441; background: rgba(80,50,15,0.9); }
.pt-row[disabled] { opacity: 0.45; cursor: default; }
.pt-row .ico { flex: none; width: 26px; height: 26px; color: #d9a441; } #hero-ui .pt-row .ico svg { width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-width: 1.6; }
.pt-row .tx { display: flex; flex-direction: column; min-width: 0; flex: 1; } .pt-row .tx b { font-weight: 600; } .pt-row .tx small { color: #c9b896; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pt-row.unread .tx b::before { content: ""; display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #e2553a; margin-right: 6px; vertical-align: middle; }
.pt-row em { margin-left: auto; font-style: normal; font-size: 11px; color: #1b140d; background: #d9a441; border-radius: 8px; padding: 1px 7px; flex: none; }
.pt-sec { margin: 8px 2px 2px; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #d9a441; }
.pt-note { margin: 4px 2px 8px; color: #c9b896; font-size: 13px; line-height: 1.4; }
.pt-reply { margin: 6px 2px; padding: 8px 10px; border-left: 3px solid #d9a441; background: rgba(60,40,15,0.6); font-size: 14px; line-height: 1.4; }
.pt-reply small { display: block; color: #d9a441; font-size: 11px; margin-bottom: 2px; }
.pt-help { padding: 4px 12px 8px; font-size: 11px; color: #a8987a; }
.pt-chip { position: fixed; top: 6px; right: calc(196px + 58px); pointer-events: auto; display: flex; align-items: center; gap: 5px; padding: 3px 9px 3px 5px; border-radius: 4px; border: 1px solid rgba(217,164,65,0.6);
  background: rgba(28,20,12,0.8); color: #f4ead6; font: 600 12px/1 system-ui; cursor: pointer; }
#hero-ui .pt-chip svg { width: 22px; height: 22px; fill: none; stroke: #d9a441; stroke-width: 1.6; }
.pt-chip kbd { padding: 1px 5px; border-radius: 3px; background: #f4ead6; color: #1b140d; font: 700 11px/1.4 system-ui; }
.pt-badge { display: none; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 9px; background: #e2553a; color: #fff; font: 700 11px/18px system-ui; text-align: center; }
.pt-badge.on { display: inline-block; }
.pt-chip.new, .pt-tbtn.new { animation: ptpulse 1s ease-in-out 3; }
@keyframes ptpulse { 50% { box-shadow: 0 0 0 5px rgba(226,85,58,0.55); } }
.pt-tbtn .pt-badge { position: absolute; right: -5px; top: -5px; }
body.hero-touch .pt-chip { display: none; }
body:has(#game-ui.cine) .pt-chip { visibility: hidden; }
`;

export class Patra {
  constructor(h) {
    this.h = h; this.open = false; this.tab = 'msgs'; this.sel = 0; this.reading = null; this.reply = null; this.openedAt = 0;
    this.acc = 0; this.lastAt = -1e9; this.prime = false; this.drawn = '';
    this.reset();
    if (h.game) h.game.patra = this;          // the saves reach it through the game (ui/session.js)
    if (!document.getElementById('patra-css')) { const st = el('style', null, document.head, CSS + LEAF_CSS); st.id = 'patra-css'; }
    this.leaf = new PatraLeaf(h);             // the leaf in his hands while it is open (patra_leaf.js, doc 18 HUD7)
    const ui = h.ui;
    this.panel = el('div', 'pt-panel', ui.root); this.panel.dataset.patra = 'panel';
    // the desktop: a small leaf chip by the language button (a badge when a leaf is unread)
    this.chip = el('button', 'pt-chip', ui.root, `${LEAF_SVG}<span class="nm"></span><kbd>U</kbd><span class="pt-badge"></span>`); this.chip.type = 'button'; this.chip.dataset.patra = 'chip';
    this.chip.addEventListener('click', (e) => { e.stopPropagation(); this.toggle(); });
    // the phone: one more button in the top bar (weapon, satchel, quick, whistle, patra)
    this.btn = el('button', 'hc-btn on pt-tbtn', ui.touch, `${LEAF_SVG}<span class="nm"></span><span class="pt-badge"></span>`); this.btn.type = 'button'; this.btn.dataset.hc = 'patra';
    this.btn.style.left = '32%';   /* left of the weapon button: 71.5% is the view button (acts) */ this.btn.style.top = '9%'; this.btn.style.setProperty('--s', '52px');
    this.btn.addEventListener('click', (e) => { e.stopPropagation(); this.toggle(); });
    addEventListener('keydown', (e) => this.onKey(e), true);
    // the chip's key sign follows the device: U on a keyboard, the pad's View button with a controller
    addEventListener('inputmode', () => { const k = this.chip.querySelector('kbd'); if (k) k.outerHTML = inputMode() === 'pad' ? glyph('⧉') : '<kbd>U</kbd>'; if (this.open) this.render(); });
    this.badge();
  }
  // ---------------------------------------------------------------- state (kept in the saves)
  reset() {
    this.st = { got: [], skipped: [], meet: null };
    this.reply = null; this.reading = null; this.lastAt = -1e9; this.prime = false;
    if (this.meetNpc) this.dropMeetNpc();
    if (this.panel) { this.show(false); this.badge(); }
  }
  toJson() { return JSON.parse(JSON.stringify(this.st)); }
  fromJson(j) {
    this.reset();
    if (j && typeof j === 'object') {
      this.st.got = (j.got || []).filter((x) => x && BY_ID.has(x.id)).map((x) => ({ id: x.id, v: x.v ?? -1, read: !!x.read, ch: x.ch || 1 }));
      this.st.skipped = (j.skipped || []).filter((id) => BY_ID.has(id));
      this.st.meet = j.meet && j.meet.km ? { ...j.meet, at: null, arrived: false, met: false } : null;
    } else this.prime = true;          // a save from before the Patra: what its story already passed does not come as a pile of letters
    this.badge();
  }
  // ---------------------------------------------------------------- words
  get g() { return this.h.game; }
  lang() { return this.h.lang(); }
  w(k, o) { const L = PW[this.lang()] || PW.en; const s = L[k] ?? PW.en[k] ?? k; return o ? fill(s, o) : s; }
  T(o) { return o ? (this.lang() === 'hi' ? o.hi || o.en : o.en) : ''; }
  // a letter as it came (its variant)
  view(rec) {
    const L = BY_ID.get(rec.id); const a = rec.v >= 0 && L.alt ? L.alt[rec.v] : null;
    return { id: L.id, from: (a && a.from) || L.from, subject: (a && a.subject) || L.subject, body: (a && a.body) || L.body, place: a && 'place' in a ? a.place : L.place || null, teaser: a && 'teaser' in a ? a.teaser : !!L.teaser };
  }
  placeName(id) { const l = this.g && this.g.locs && this.g.locs.get(id); return l && l.name ? this.T(l.name) : (id || '').replace(/^loc_/, '').replace(/_/g, ' '); }
  friend() {
    const g = this.g; const ch = g ? g.progress.chapter : 1;
    const gone = g && g.flags.get('npc.o_kshema.fate') && !g.flags.get('npc.o_kshema.alive_after_war');
    return ch >= 16 || gone ? { id: 'nila', npc: 'npc_o_nila' } : { id: 'kshema', npc: 'npc_o_kshema' };
  }
  unread() { let n = 0; for (const r of this.st.got) if (!r.read) n++; return n; }

  // ---------------------------------------------------------------- the story: which letters may come now
  storyNow() {
    const g = this.g; const cam = g.campaign;
    return { ch: g.progress.chapter, dharma: g.progress.dharma, free: cam ? cam.freeT : 0, flag: (k) => g.flags.get(k), passed: (id) => g.runner.log.isPassed(id) };
  }
  due() {
    const g = this.g; if (!g || !g.runner) return [];
    const s = this.storyNow(); const have = new Set([...this.st.got.map((x) => x.id), ...this.st.skipped]); const out = [];
    for (const L of LETTERS) {
      if (have.has(L.id) || s.ch > L.until) continue;
      let ok = false; try { ok = !!L.when(s); } catch { ok = false; }
      if (ok) out.push(L);
    }
    return out;
  }
  // a quiet moment for a runner: in play, no cutscene, no choice on screen, no ending, no pass screen
  quiet() {
    const g = this.g, ui = this.h.c.ui;
    return !!g && (!ui || ui.mode === 'play') && !g.cine && !g.choice && !g.endingRunning && !g.passShown && !g.failInfo && !g.bigChoice && !(g.jobs && g.jobs.run) && !this.fighting();      // (nor in a job: in a race it lay over the score, and its mark took the gold line)
  }
  // a fight or a chase: no runner comes with a letter then (doc 18 HUD7: no pop-ups in fights; it waits)
  fighting() {
    const h = this.h; if (!h.melee) return false;
    if (h.melee.lock || (h.bow && (h.bow.aiming || h.bow.focus)) || (this.g?.heat?.level || 0) >= 2) return true;
    const me = h.state.pos; return h.melee.foes().some((a) => a.pos(_p).distanceTo(me) < 15);
  }
  // (heard from the first frame: a mission passed before any letter was due was missed, and its letter came minutes late)
  hear() {
    const g = this.g; if (!g || !g.bus || this.busOn === g.bus) return;
    this.busOn = g.bus; g.bus.on('MissionEnded', (e) => { if (e && e.passed) this.beat = true; });
  }
  check(force = false) {
    const g = this.g; if (!g) return null;
    this.hear();
    // a letter about an errand already done (the bows carried) is no longer "new": it waits read, with no badge
    if (this.st.got.some((r) => !r.read)) { const s = this.storyNow(); for (const r of this.st.got) { if (r.read) continue; const L = LETTERS.find((x) => x.id === r.id); let d = false; try { d = !!(L && L.done && L.done(s)); } catch { d = false; } if (d) r.read = true; } }
    const list = this.due(); if (!list.length) return null;
    if (this.prime) { this.prime = false; for (const L of list) this.st.skipped.push(L.id); return null; }
    const now = performance.now() / 1000;
    const news = this.beat || (this.lastCh != null && g.progress.chapter !== this.lastCh);
    if (!force && (!this.quiet() || (!news && now - this.lastAt < GAP_S) || (!news && g.offers && !g.offers.may('letter')))) return null;
    return this.deliver(list[0]);
  }
  deliver(L) {
    const s = this.storyNow();
    let v = -1; (L.alt || []).some((a, i) => { let ok = false; try { ok = !!a.when(s); } catch { ok = false; } if (ok) v = i; return ok; });
    const rec = { id: L.id, v, read: false, ch: s.ch };
    this.st.got.push(rec); this.lastAt = performance.now() / 1000; this.beat = false; this.lastCh = s.ch;
    if (this.g.offers) this.g.offers.took('letter');
    const who = this.w('n_' + this.view(rec).from).replace(/^(An?|The|Your) /, (m) => m.toLowerCase());          // ("News from a Nishada runner")
    // (in the saddle the card with the letter says who sent it, feel.js: the toast lay across it)
    if (!(this.h.mount && (this.h.mount.riding || this.h.mount.driving))) this.g.hud.toast(this.w('runner_brings', { who }), 4);
    this.lastToast = this.w('runner_brings', { who });
    try { audio.ui('pickup'); } catch { /* no sound yet */ }
    for (const b of [this.chip, this.btn]) { b.classList.remove('new'); void b.offsetWidth; b.classList.add('new'); }
    this.badge();
    if (this.open) this.render();
    this.g.bus.emit('PatraLetter', { id: L.id, from: this.view(rec).from });
    return L.id;
  }
  // read it: marked read, and a letter that names a place puts the way mark there
  // (byItself: the rider's card, feel.js: his own way mark and a mission's goal stay, the gold line turned him round on the road)
  read(id, byItself = false) {
    const rec = this.st.got.find((x) => x.id === id); if (!rec) return false;
    const first = !rec.read; rec.read = true; this.reading = id; this.sel = 0;
    const v = this.view(rec);
    const own = this.h.c.ui && this.h.c.ui.waypoint, job = this.g && ((this.g.jobs && this.g.jobs.run) || (this.g.runner && this.g.runner.busy));
    if (first && v.place && !(byItself && (own || job))) this.markPlace(v.place);
    this.badge(); this.render();
    return true;
  }
  markPlace(locId) {
    const g = this.g; const ui = this.h.c.ui; if (!g || !locId) return false;
    const km = g.location(locId); if (!km) return false;
    if (ui && ui.setWaypoint) ui.setWaypoint({ x: km.x, y: km.y }); else g.hud.setBlip('ui:waypoint', { pos: { x: km.x, y: km.y }, kind: 'waypoint' });
    g.markNamed = { x: km.x, y: km.y, title: this.placeName(locId), id: locId };
    g.hud.toast(this.w('waymark_set', { place: this.placeName(locId) }), 3);
    this.lastMark = locId;
    return true;
  }

  // ---------------------------------------------------------------- contacts
  contacts() {
    const m = this.h.mount; const f = this.friend(); const fn = this.w('n_' + f.id);
    const ui = this.h.c.ui; const way = ui && ui.waypoint;
    const busy = m.riding || m.driving;
    // (who that is, till the player has met him: "Ask Kshema" stood here a mission before Kshema came into the story)
    const met = f.id !== 'kshema' || !this.g || !this.g.hub || this.g.hub.missionLog.passed.has('ch01_ekalavya'), who = met ? '' : this.w('who_kshema');
    return [
      { id: 'horse', icon: 'horse', title: this.w('c_horse'), sub: this.w('c_horse_sub'), off: busy },
      { id: 'chariot', icon: 'chariot', title: this.w('c_chariot'), sub: this.w('c_chariot_sub'), off: busy },
      { id: 'help', icon: 'leaf', title: this.w('c_help', { friend: fn }), sub: who || this.w('c_help_sub') },
      { id: 'meet', icon: 'meet', title: this.w('c_meet', { friend: fn }), sub: this.w(way ? 'c_meet_way' : 'c_meet_here') },
    ];
  }
  contact(id) {
    const h = this.h, m = h.mount, g = this.g;
    if ((id === 'horse' || id === 'chariot') && (m.riding || m.driving)) { h.toast(this.w('c_no_mount'), 2); return false; }
    if (id === 'horse') { this.show(false); h.toast(this.w('c_horse_sent'), 2); m.whistle(); return true; }
    if (id === 'chariot') { this.show(false); h.toast(this.w('c_chariot_sent'), 2); m.callChariot(); return true; }
    if (id === 'help') { this.reply = { who: this.friend().id, text: this.advice() }; this.render(); return true; }
    if (id === 'meet' && g) {
      const ui = h.c.ui; const way = ui && ui.waypoint;
      const km = way ? { x: way.x, y: way.y } : g.f0ToKm(g.heroF0());
      const f = this.friend();
      this.st.meet = { who: f.id, npc: f.npc, km, place: way ? 'mark' : 'here', at: this.clock() + MEET_H };
      if (this.meetNpc) this.dropMeetNpc();
      g.hud.clearBlip('patra:meet');
      this.reply = { who: f.id, text: this.w('meet_sent', { friend: this.w('n_' + f.id), place: this.w(way ? 'place_mark' : 'place_here') }) };
      h.toast(this.reply.text, 3);
      this.render();
      return true;
    }
    return false;
  }
  // the friend's answer: what matters most now, from the story's own state
  advice() {
    const g = this.g, h = this.h; if (!g) return this.w('help_none');
    if ((g.heat?.level || 0) > 0) return this.w('help_heat');
    if (h.hp() < 40) return this.w('help_low');
    if (g.runner.busy && g.hud.render.objective) return this.w('help_mission', { obj: g.hud.render.objective });
    const cam = g.campaign;
    const nx = cam && cam.next(); const def = nx && (cam.defs.get(nx.id) || nx);
    if (nx && def) return this.w('help_next', { title: g.text(def.title), letter: def.giver?.blip?.letter || nx.letter || '' });
    const side = cam ? cam.openSide() : [];
    if (side.length) return this.w('help_side', { title: g.text(side[0].title) });
    return this.w('help_none');
  }
  clock() { const g = this.g; return g ? ((g.sys?.day || 1) * 24 + g.hour) : 0; }
  // the meeting: the friend comes to the place within a muhurta, waits there, then goes home
  tickMeet() {
    const M = this.st.meet, g = this.g; if (!M || !g) return;
    const now = this.clock(); const who = this.w('n_' + M.who);
    if (M.at == null) M.at = now + 0.1;            // put back from a save (the day is not saved): he comes soon
    const me = g.f0ToKm(g.heroF0()); const d = Math.hypot(me.x - M.km.x, me.y - M.km.y) * 1000;
    // met: he stays a minute, or till the hero walks off; not met: he waits, then goes home
    if (M.met) { this.meetT = (this.meetT || 0) + 1; if (this.meetT > 60 || d > 120 || g.runner.busy) { this.dropMeetNpc(); this.st.meet = null; } return; }
    if (now >= M.at + MEET_WAIT_H) { this.dropMeetNpc(); this.st.meet = null; g.hud.toast(this.w('meet_gone', { friend: who }), 3); return; }
    if (now < M.at) return;
    if (!M.arrived) { M.arrived = true; g.hud.setBlip('patra:meet', { pos: M.km, kind: 'npc' }); g.hud.toast(this.w('meet_arrived', { friend: who }), 3); if (this.open) this.render(); }
    if (this.meetNpc && g.runner.busy) { this.dropMeetNpc(); return; }
    if (!this.meetNpc && d < 45 && !g.runner.busy) {
      // he stands at the place (a person of the page: game.spawnNpc, his own body or a stand-in)
      const id = g.spawnNpc({ npcId: M.npc, model: 'world', entityId: 'patra_meet' });
      const n = g.npcs.get(id);
      if (n) { const p = g.onGround(g.free(g.kmToF0(M.km), 4, 0.5)); g.placeNpc(n, p); n.home = p.clone(); }
      this.meetNpc = id; this.meetT = 0;
    }
    const n = this.meetNpc && g.npcs.get(this.meetNpc);
    if (n && g.heroF0().distanceTo(n.pos) < 4) {
      M.met = true; this.meetT = 0; this.h.heal(30); g.hud.clearBlip('patra:meet');
      this.h.toast(`${who}: ${this.w('meet_line_' + M.who)}`, 5);
      g.bus.emit('PatraMet', { who: M.who });
    }
  }
  dropMeetNpc() { const g = this.g; if (g && this.meetNpc) g.despawnNpc(this.meetNpc); this.meetNpc = null; if (g) g.hud.clearBlip('patra:meet'); }

  // ---------------------------------------------------------------- tasks
  tasks() {
    const g = this.g; const out = { mission: null, next: null, side: [], way: null, meet: null }; if (!g) return out;
    if (g.runner.busy) out.mission = g.hud.render.objective || g.text(g.def.title);
    const cam = g.campaign;
    if (cam) {
      const nx = cam.next(); const def = nx && cam.defs.get(nx.id);
      if (nx) out.next = { title: g.text((def || nx).title), letter: def?.giver?.blip?.letter || nx.letter || '', place: def ? def.trigger?.location ?? def.giver?.location : nx.place };
      out.side = cam.openSide().slice(0, 5).map((m) => ({ id: m.id, title: g.text(m.title), place: m.place }));
    }
    const ui = this.h.c.ui; const wp = ui && ui.waypoint;
    if (wp) { const me = g.f0ToKm(g.heroF0()); out.way = { km: wp, m: Math.hypot(me.x - wp.x, me.y - wp.y) * 1000 }; }
    if (this.st.meet) out.meet = { who: this.st.meet.who, there: this.clock() >= this.st.meet.at };
    return out;
  }
  dist(m) { return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`; }

  // ---------------------------------------------------------------- the panel
  canOpen() { const g = this.g; const ui = this.h.c.ui; return (!ui || ui.mode === 'play') && !(g && g.inputLocked && g.inputLocked()) && !this.h.wheelOpen; }
  toggle() { this.show(!this.open); }
  show(on, tab) {
    if (on && !this.canOpen()) return false;
    if (on && (this.h.social.menu || this.h.satchelOpen)) { if (this.h.social.menu) this.h.social.close(); if (this.h.satchelOpen) this.h.toggleSatchel(false); }
    const was = this.open; this.open = !!on;
    if (tab) this.tab = tab;
    if (on && !was) { this.openedAt = performance.now(); this.sel = 0; this.reading = null; if (!tab) this.tab = this.unread() ? 'msgs' : this.tab; try { audio.ui('pause'); } catch { /* */ } }
    if (!on && was) { this.reading = null; this.lifted = null; try { audio.ui('back'); } catch { /* */ } }
    this.panel.classList.toggle('on', this.open);
    this.drawn = '';
    if (this.open) this.render();
    return true;
  }
  fresh() { return performance.now() - this.openedAt < 350; }
  setTab(t) { this.tab = t; this.sel = 0; this.reading = null; this.reply = null; this.render(); try { audio.ui('move'); } catch { /* */ } }
  tabStep(d) { this.setTab(TABS[(TABS.indexOf(this.tab) + d + TABS.length) % TABS.length]); }
  back() { if (this.reading) { this.reading = null; this.lifted = null; this.sel = 0; this.render(); return true; } this.show(false); return true; }
  // the rows of the panel now: [{ html, act(), cls, off }]
  rows() {
    const R = [];
    const ico = (k) => `<span class="ico">${k === 'leaf' ? LEAF_SVG : ROW_ICON[k] || ''}</span>`;
    if (this.tab === 'msgs') {
      if (this.reading) {
        const rec = this.st.got.find((x) => x.id === this.reading); const v = rec && this.view(rec);
        if (v && v.place) R.push({ html: `${ico('mark')}<span class="tx"><b>${esc(this.w('mark_place'))}</b><small>${esc(this.placeName(v.place))}</small></span>`, act: () => this.markPlace(v.place) });
        R.push({ html: `${ico('back')}<span class="tx"><b>${esc(this.w('back'))}</b></span>`, act: () => this.back() });
        return R;
      }
      for (const rec of [...this.st.got].reverse()) {
        const v = this.view(rec);
        R.push({ cls: rec.read ? '' : 'unread', id: 'msg_' + rec.id, html: `${ico('leaf')}<span class="tx"><b>${esc(this.w('n_' + v.from))}</b><small>${esc(this.T(v.subject))}</small></span>${rec.read ? '' : `<em>${esc(this.w('new'))}</em>`}`, act: () => this.read(rec.id) });
      }
      return R;
    }
    if (this.tab === 'contacts') {
      for (const c of this.contacts()) R.push({ id: 'c_' + c.id, off: c.off, html: `${ico(c.icon)}<span class="tx"><b>${esc(c.title)}</b><small>${esc(c.sub)}</small></span>`, act: () => this.contact(c.id) });
      return R;
    }
    const t = this.tasks();
    if (t.next && t.next.place) R.push({ id: 't_next', sec: 'next', html: `${ico('mark')}<span class="tx"><b>${esc(t.next.title)}</b><small>${esc(t.next.letter)} · ${esc(this.placeName(t.next.place))}</small></span><em>${esc(this.w('t_mark'))}</em>`, act: () => this.markPlace(t.next.place) });
    for (const s of t.side) R.push({ id: 't_side_' + s.id, sec: 'side', html: `${ico('mark')}<span class="tx"><b>${esc(s.title)}</b><small>${esc(this.placeName(s.place))}</small></span><em>${esc(this.w('t_mark'))}</em>`, act: () => this.markPlace(s.place) });
    if (t.way) R.push({ id: 't_way', sec: 'way', html: `${ico('mark')}<span class="tx"><b>${esc(this.w('t_way'))}</b><small>${esc(this.dist(t.way.m))} ${esc(this.w('t_away'))}</small></span><em>${esc(this.w('t_clear'))}</em>`, act: () => { const ui = this.h.c.ui; if (ui && ui.setWaypoint) ui.setWaypoint(null); this.render(); } });
    return R;
  }
  render() {
    if (!this.open) return;
    const rows = this.rows(); this.rowList = rows;
    if (this.sel >= rows.length) this.sel = Math.max(0, rows.length - 1);
    const mode = inputMode(), pad = mode === 'pad', touch = mode === 'touch';
    const tabs = TABS.map((t) => `<button type="button" class="pt-tab${t === this.tab ? ' on' : ''}" data-pt="tab_${t}">${esc(this.w('tab_' + t))}${t === 'msgs' && this.unread() ? ` <span class="pt-badge on">${this.unread()}</span>` : ''}</button>`).join('');
    let body = '';
    if (this.tab === 'msgs' && this.reading) {
      const rec = this.st.got.find((x) => x.id === this.reading); const v = this.view(rec);
      body += leafHtml({ from: `${esc(this.w('from'))}: ${esc(this.w('n_' + v.from))} · ${esc(this.w('chapter'))} ${rec.ch}`, subject: esc(this.T(v.subject)), body: esc(this.T(v.body)), lift: this.lifted !== this.reading });
      this.lifted = this.reading;
    } else if (this.tab === 'msgs' && !this.st.got.length) body += `<p class="pt-note">${esc(this.w('no_msgs'))}</p>`;
    if (this.tab === 'tasks') {
      const t = this.tasks();
      body += `<div class="pt-sec">${esc(this.w('t_mission'))}</div><p class="pt-note">${esc(t.mission || this.w('t_none'))}</p>`;
      if (t.meet) body += `<div class="pt-sec">${esc(this.w('t_meet'))}</div><p class="pt-note">${esc(this.w('meet_waiting', { friend: this.w('n_' + t.meet.who), place: this.w(this.st.meet.place === 'mark' ? 'place_mark' : 'place_here') }))} · ${esc(this.w(t.meet.there ? 'meet_there' : 'meet_soon'))}</p>`;
    }
    body += '<div class="pt-rows"></div>';
    if (this.tab === 'contacts' && this.reply) body += `<div class="pt-reply" data-pt="reply"><small>${esc(this.w('friend_says', { friend: this.w('n_' + this.reply.who) }))}</small>${esc(this.reply.text)}</div>`;
    if (this.tab === 'tasks' && !this.tasks().way) body += `<p class="pt-note">${esc(this.w('t_way_none'))}</p>`;
    this.panel.innerHTML = `<div class="pt-head">${LEAF_SVG}<b>${esc(this.w('patra'))}</b><div class="pt-tabs">${tabs}</div><button type="button" class="pt-x" data-pt="close" aria-label="${esc(this.w('close'))}">×</button></div>` +
      `<div class="pt-body">${body}</div><div class="pt-help">${esc(this.w(touch ? (this.tab === 'msgs' && !this.reading ? 'help_touch' : 'help_touch2') : pad ? 'help_pad' : 'help_kb'))}</div>`;
    const host = this.panel.querySelector('.pt-rows');
    // the Tasks rows go under their headings
    let sec = null;
    rows.forEach((r, i) => {
      if (r.sec && r.sec !== sec && r.sec !== 'way') { sec = r.sec; el('div', 'pt-sec', host, esc(this.w(r.sec === 'next' ? 't_next' : 't_side'))); }
      const b = el('button', `pt-row ${r.cls || ''}${i === this.sel && !touch ? ' sel' : ''}`, host, r.html + (pad && i === this.sel ? glyph('A') : '')); b.type = 'button'; if (r.id) b.dataset.pt = r.id; if (r.off) b.disabled = true;
      b.addEventListener('click', (e) => { e.stopPropagation(); if (this.fresh() || r.off) return; this.sel = i; r.act(); });
    });
    for (const b of this.panel.querySelectorAll('.pt-tab')) b.addEventListener('click', (e) => { e.stopPropagation(); if (!this.fresh()) this.setTab(b.dataset.pt.slice(4)); });
    this.panel.querySelector('.pt-x').addEventListener('click', (e) => { e.stopPropagation(); this.show(false); });
    // (on a phone the friend's answer stood under the four rows, out of the picture: only "Kshema sends word" was seen)
    const said = this.panel.querySelector('.pt-reply'); if (said) said.scrollIntoView({ block: 'nearest' });
  }
  moveSel(d) { const n = (this.rowList || []).length; if (!n) return; this.sel = (this.sel + d + n) % n; this.render(); try { audio.ui('move'); } catch { /* */ } const s = this.panel.querySelector('.pt-row.sel'); if (s) s.scrollIntoView({ block: 'nearest' }); }
  activate() { const r = (this.rowList || [])[this.sel]; if (r && !r.off) r.act(); }
  // the unread count on the chip and the top-bar button
  badge() {
    const n = this.unread(); const nm = this.w('patra');
    for (const b of [this.chip, this.btn]) {
      if (!b) continue;
      const bd = b.querySelector('.pt-badge'); bd.classList.toggle('on', n > 0); bd.textContent = n ? String(n) : '';
      const s = b.querySelector('.nm'); if (s.textContent !== nm) s.textContent = nm;
    }
  }

  // ---------------------------------------------------------------- input
  // keys (the capture phase, after ui.js: Esc is ui.js's and comes here through hero.back)
  onKey(e) {
    const ui = this.h.c.ui; if (ui && ui.mode !== 'play') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (!this.open) {
      if (e.code === 'KeyU' && !e.repeat) { if (this.show(true)) eat(); }
      return;
    }
    if (e.repeat && !/^Arrow/.test(e.code)) { eat(); return; }
    switch (e.code) {
      case 'KeyU': this.show(false); break;
      case 'ArrowUp': case 'KeyW': this.moveSel(-1); break;
      case 'ArrowDown': case 'KeyS': this.moveSel(1); break;
      case 'KeyQ': case 'ArrowLeft': case 'KeyA': case 'PageUp': this.tabStep(-1); break;
      case 'KeyE': case 'ArrowRight': case 'KeyD': case 'PageDown': this.tabStep(1); break;
      case 'Enter': case 'NumpadEnter': case 'Space': this.activate(); break;
      case 'Backspace': this.back(); break;
      case 'Escape': this.back(); break;
      default: if (/^Digit[1-9]$/.test(e.code)) { const i = Number(e.code.slice(5)) - 1; if (this.rowList && this.rowList[i]) { this.sel = i; this.activate(); } } break;
    }
    eat();
  }
  // the gamepad while it is open (hero.js calls this in place of the hero's actions): P(name) = pressed this frame
  pad(P) {
    if (P('p:8') || P('p:1')) { if (P('p:8')) { this.eat8 = true; this.show(false); } else this.back(); return; }
    if (P('p:12')) this.moveSel(-1);
    if (P('p:13')) this.moveSel(1);
    if (P('p:4') || P('p:14')) this.tabStep(-1);
    if (P('p:5') || P('p:15')) this.tabStep(1);
    if (P('p:0')) this.activate();
  }
  // once a frame (hero.update): Back opens it; letters are looked for once a second; the meeting
  update(dt) {
    const h = this.h, inp = h.input, ui = h.c.ui, g = this.g;
    if (!this.open && inp.tapped('p:8') && !this.eat8 && this.canOpen()) this.show(true);
    if (inp.released('p:8')) this.eat8 = false;
    // a pause menu, a cutscene or a choice takes the screen: the panel closes
    if (this.open && ((ui && ui.mode !== 'play') || (g && g.inputLocked && g.inputLocked()))) this.show(false);
    const on = !h.wheelOpen; if (this.btnOn !== on) { this.btnOn = on; this.btn.classList.toggle('on', on); }
    this.hear();
    this.acc += dt; if (this.acc < 1) return; this.acc = 0;
    if (!g || g.coldOpen) return;                 // no letters at the camp gate of the cold open
    this.check();
    this.tickMeet();
    if (this.open && this.tab === 'tasks') { const k = JSON.stringify(this.tasks()); if (k !== this.drawn) { this.drawn = k; this.render(); } }
    this.badge();
  }
  testApi() {
    const p = this;
    return {
      state: () => ({ open: p.open, tab: p.tab, reading: p.reading, unread: p.unread(), got: p.st.got.map((x) => ({ ...x })), skipped: p.st.skipped.slice(), meet: p.st.meet ? { ...p.st.meet } : null,
        reply: p.reply ? p.reply.text : null, toast: p.lastToast || null, lastMark: p.lastMark || null, due: p.g ? p.due().map((L) => L.id) : [], letters: LETTERS.length,
        badge: { chip: p.chip.querySelector('.pt-badge').textContent, phone: p.btn.querySelector('.pt-badge').textContent } }),
      check: (force) => p.check(!!force),
      show: (on, tab) => p.show(on, tab), read: (id) => p.read(id), contact: (id) => p.contact(id), tab: (t) => p.setTab(t),
      meetNow: () => { if (p.st.meet && !p.st.meet.met) p.st.meet.at = p.clock(); p.tickMeet(); return p.st.meet ? { ...p.st.meet, npc: p.meetNpc || null } : null; },
      letters: () => LETTERS.map((L) => ({ id: L.id, from: L.from, until: L.until, place: L.place || null, en: L.body.en.length, hi: (L.body.hi || '').length, alt: (L.alt || []).length })),
    };
  }
}

// the contacts' and tasks' small signs (stroke SVG like controls.js)
const ROW_ICON = {
  horse: '<svg viewBox="0 0 24 24"><path d="M5 20l2-6-3-3 4-6 3 2h5l3 3-2 2-3-1-1 4 2 5M9 9h.01"/></svg>',
  chariot: '<svg viewBox="0 0 24 24"><circle cx="8" cy="16" r="5"/><circle cx="8" cy="16" r="1"/><path d="M8 11v10M3 16h10M13 14h8M11 9h7l2 5"/></svg>',
  meet: '<svg viewBox="0 0 24 24"><circle cx="8" cy="7" r="3"/><circle cx="16" cy="7" r="3"/><path d="M3 20c0-4 2-7 5-7s5 3 5 7M11 20c0-4 2-7 5-7s5 3 5 7"/></svg>',
  mark: '<svg viewBox="0 0 24 24"><path d="M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M14 6l-6 6 6 6"/></svg>',
};
