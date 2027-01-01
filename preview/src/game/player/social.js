// Meeting people (doc 12 C12, doc 02 B12, doc 10 C10): walk up to someone and open the talk menu (F / E / Y / the
// context button): talk, namaskara, ask the way, ask for news, give alms, ask a blessing (priests and elders),
// intimidate, offer help, ask for a practice bout (men at arms).  The answers follow the person's temper and the
// hero's Dharma band; Dharma and standing move through the mission's own numbers (MissionCtx.addNumber, journaled
// for Retry) with the daily limits of doc 12 C12.3.  The mission's own talks come first: a person an objective wants
// (talk_to), the mission's start blip and things to pick up go to the mission as before (game.interact).
import { spoken } from '../../audio/spoken.js';
import * as THREE from 'three';
import { actorsNear } from './actors.js';
import { MOVES, applyPose, skipped } from './body.js';
import { PLACE } from './words.js';
import { TW } from './talk_words.js';
import { access } from '../../ui/access.js';
import { aw } from '../../ui/access_words.js';
import { turnK } from './turn.js';           // the turns of the people facing him, by time (doc 21 H2)
import { LYING } from '../bearing.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3();
const ELDER = /drona|kripa|bhishma|vyasa|dhritarashtra|gandhari|kunti|o_armoury_master|priest/;
const WARRIOR = /arjuna|bhima|duryodhana|karna|yudhishthira|o_bahu|ekalavya|jayadratha|jarasandha|ghatotkacha|guard|soldier|retainer|scout|bandit|chowki|smith/;
const DAY_S = 24 * 60;                        // a game day of the preview's daily limits (real seconds)

// objective types (besides talk_to) whose target the hero talks to with E: the mission's interact, not the talk menu
const TALKS = new Set(['choose', 'minigame', 'recite', 'deliver', 'watch_cutscene', 'collect']);
// the talk prompt (GTA / RDR2 style): at most four choices at once, picked by who the person is; the rest behind More…
export const PAGE = 4;
// choices that hurt someone: held for HOLD_S seconds, so a tap never makes them
export const HOSTILE = new Set(['m_intimidate', 'm_shove', 'm_rob']);
export const HOLD_S = 0.6;
const NAV = new Set(['m_more', 'm_ask', 'm_back', 'm_leave']);
const ASK = ['m_directions', 'm_news', 'm_back'];
const MAX_WORDS = 12;                          // an answer's line: twelve words at most
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// a long answer is split into lines of twelve words at most (by sentence, else at a comma, else in even parts),
// shown one after the other
export function splitLine(text) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim(); if (!s) return [''];
  const n = (x) => x.split(' ').length;
  const parts = [];
  for (const sen of s.split(/(?<=[.!?।])\s+/)) {
    if (n(sen) <= MAX_WORDS) { parts.push(sen); continue; }
    const w = sen.split(' '); const k = Math.ceil(w.length / MAX_WORDS); const size = Math.ceil(w.length / k);
    for (let i = 0; i < w.length;) {
      // end the piece at a comma near its even end, if there is one
      let end = Math.min(w.length, i + size);
      for (let j = end; j > i + 3 && j > end - 4; j--) if (/[,;:]$/.test(w[j - 1]) && j - i <= MAX_WORDS) { end = j; break; }
      parts.push(w.slice(i, end).join(' ')); i = end;
    }
  }
  const out = [];
  for (const p of parts) { const L = out.length - 1; if (L >= 0 && n(out[L]) + n(p) <= MAX_WORDS) out[L] += ' ' + p; else out.push(p); }
  return out;
}
// the choices of a page: four fit; more than four: three and More…; the last page has Back when there is room
export function pagesOf(all) {
  if (all.length <= PAGE) return [all.slice()];
  const out = []; let i = 0;
  while (i < all.length) {
    const left = all.length - i;
    if (left <= PAGE) { const p = all.slice(i); if (p.length < PAGE) p.push('m_back'); out.push(p); break; }
    out.push([...all.slice(i, i + PAGE - 1), 'm_more']); i += PAGE - 1;
  }
  return out;
}
export class Social {
  constructor(h) {
    this.h = h; this.menu = null; this.greetedToday = new Map(); this.dharmaToday = { greet: 0, taunt: 0, day: 0 };
    this.gifts = new Map(); this.bubbles = new Map(); this.reacting = new Map(); this.log = [];
    this.hold = null; this.promptT = 0; this.promptAct = null;
  }
  dayKey() { return Math.floor(performance.now() / 1000 / DAY_S); }
  isHostile(opt) { return HOSTILE.has(opt); }
  // the word of a choice (talk_words.js; else the hero's words)
  label(opt) { if (opt === 'hold' && access.taps) return aw(this.h.lang(), 'tap_again'); const L = TW[this.h.lang()] || TW.en; return L[opt] ?? TW.en[opt] ?? this.h.w(opt); }
  // the person to meet: close (2.6 m), in front first, not someone fighting the hero
  // (from the saddle a mounted one up to 4 m off: horse beside horse they are no nearer)
  nearest(r = 2.6) {
    const h = this.h, s = h.state, up = h.mount.riding || h.mount.driving; const fwd = V(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    if (h.game && h.game.fightNear && h.game.fightNear()) return null;          // (in a fight nobody is chatted with: the Talk button stood beside Strike)
    let best = null, bs = 1e9;
    for (const a of actorsNear(h, s.pos, up ? Math.max(r, 4) : r)) {
      if (a.down || h.melee.isFoe(a) || !a.loaded || (a.kind === 'mission' && LYING.test(a.ref.model || ''))) continue;          // (one who lies there is lifted, not talked to: bearing.js)
      const to = a.pos(_a).sub(s.pos).setY(0); const d = to.length(); if (d > r && !(a.ref && a.ref.mountObj)) continue;
      const sc = d + (1 - fwd.dot(to.normalize())) * 0.8;
      if (sc < bs) { bs = sc; best = a; }
    }
    return best;
  }
  // the mission's own interaction wins (start blip, a dropped thing, a person an objective wants to talk to)
  missionWants() {
    const g = this.h.game; if (!g) return false;
    if (g.triggers.offered || g.droppedNear()) return true;
    if (g.jobs && g.jobs.wantsInteract()) return true;                // a side activity's spot (activities.js)
    if (g.encounters && g.encounters.wantsInteract()) return true;    // a chance meeting (encounters.js)
    if (g.tales && (g.tales.offered || g.tales.telling || g.jobpost.near || g.jobpost.board)) return true;   // the suta, the job post (tales.js, jobpost.js)
    return this.wantsHim(g.nearestTalkable());
  }
  // does an objective want him to talk to this one?
  wantsHim(n) {
    const g = this.h.game; if (!n) return false;
    const wanted = g.talkTargets(); if (wanted.has(n.npcId) || wanted.has(n.localId)) return true;
    // (one of a group, sleepers_1 of "sleepers": the button said "Talk" and opened the menu of the street, and nobody woke)
    if (g.wantsTalk(n)) return true;
    // any other active objective aimed at this person that talks (a choose with a conversation, a deliver ...): the mission's
    for (const o of g.runner.tracker.active || []) {
      if (o.state !== 'active' || !o.def.target || (o.def.target !== n.npcId && o.def.target !== n.localId)) continue;
      if (TALKS.has(o.def.type)) return true;
    }
    return false;
  }
  // the interact button: the mission first, then the menu
  interact(orig) {
    if (this.menu) { this.close(); return true; }
    if (this.h.bow.aiming) return false;                     // E while aiming the bow is dhyana
    const g = this.h.game;
    // nobody talks to a foe: the mission's talk prompt is not for him
    if (g && !g.triggers.offered && !g.droppedNear()) { const n = g.nearestTalkable(); if (n && g.sys.isFoe(n) && !this.missionWants()) { const a = this.nearest(); if (a) { this.openMenu(a); return true; } return false; } }
    if (this.missionWants()) return orig();
    const a = this.nearest();
    if (a) { this.openMenu(a); return true; }
    return orig ? orig() : false;
  }
  // one control for talking: on a phone the context button ("Talk") is the control, so the mission's own talk prompt
  // is not shown beside it; on a keyboard the prompt says the same word as the button (hero.js updatePrompt)
  prompt() {
    const h = this.h, g = h.game; if (!g) return;
    const now = performance.now();
    if (now - this.promptT > 120) { this.promptT = now; this.promptAct = g.triggers.offered || this.menu ? null : h.contextAction(); this.promptWho = this.promptAct === 'talk' ? this.nearest() : null; }
    if (this.menu) { if (g.hud.lastPrompt) g.hud.prompt(null); return; }
    if (this.promptAct !== 'talk' || !this.promptWho) return;
    if (h.ui.isTouch) { if (g.hud.lastPrompt) g.hud.prompt(null); return; }
    const text = g.hud.named(this.label('m_talk'), this.promptWho.name());
    if (g.hud.lastPrompt !== text) g.hud.prompt('E', text);
  }
  // who the person is: a market keeper, a watchman, an elder or a priest, a man at arms
  roles(a) {
    const g = this.h.game; const id = a.rosterId || '';
    const guard = !!(g && g.echoes && g.echoes.isGuard ? g.echoes.isGuard(a) : /guard|soldier|watch/.test(id));
    return {
      trader: !!(g && g.economy && g.economy.traderOf(a)),
      guard, elder: ELDER.test(id),
      warrior: WARRIOR.test(id) || guard || (a.kind === 'mission' && /prince|guard|soldier/.test(a.ref.model || '')),
    };
  }
  // every choice for this person, the likeliest first (the first page shows three of them and More…)
  options(a) {
    const r = this.roles(a); const g = this.h.game;
    const first = [];
    if (r.trader) first.push('m_shop');                                              // a market keeper (economy.js)
    if (r.guard && g && g.heat && g.heat.canYield && g.heat.canYield()) first.push('m_yield');      // wanted, by a watchman (heat.js)
    if (r.elder) first.push('m_greet', 'm_blessing', 'm_talk', 'm_ask'); else first.push('m_talk', 'm_greet', 'm_ask');
    const rest = [];
    if (r.warrior && a.sex() === 'male' && !a.sitting) rest.push('m_spar');
    rest.push('m_alms', 'm_help', 'm_intimidate');
    return [...first, ...rest];
  }
  // the rows shown now: a page of the choices, or the questions of Ask
  view(m) { if (m.sub === 'ask') return ASK.slice(); const p = pagesOf(m.all); return p[Math.min(m.page, p.length - 1)]; }
  openMenu(a) {
    this.menu = { a, all: this.options(a), page: 0, sub: null, list: [], sel: 0, t0: performance.now() };
    this.menu.list = this.view(this.menu);
    this.cancelHold(false);
    this.face(a);
    if (a.kind === 'walker') a.ref.busy = true;
    this.h.ui.showTalk(this.menu);
    this.log.push('menu ' + a.name());
  }
  setView() { const m = this.menu; if (!m) return; m.list = this.view(m); m.sel = 0; this.cancelHold(false); this.h.ui.showTalk(m); }
  close() {
    const m = this.menu; this.menu = null; this.cancelHold(false); this.h.ui.showTalk(null);
    if (m && m.a.kind === 'walker' && !this.reacting.has(m.a.id) && !this.h.melee.spars.has(m.a.id)) m.a.ref.busy = false;
  }
  move(d) { if (!this.menu) return; const n = this.menu.list.length; this.menu.sel = (this.menu.sel + d + n) % n; this.h.ui.showTalk(this.menu); }
  confirm(src) { if (this.menu) this.press(this.menu.list[this.menu.sel], src); }
  // a row pressed (a tap, a key, the pad's A): a hostile choice only starts the hold, the rest act at once
  press(opt, src = 'ptr') {
    if (!this.menu || !opt) return false;
    // Tap, not hold (Settings, access.js): a hostile row acts on a second tap within 3 s; the first says "Tap again"
    if (HOSTILE.has(opt) && access.taps) {
      const now = performance.now();
      if (this.armed && this.armed.opt === opt && now - this.armed.t < 3000) { this.armed = null; this.h.ui.talkHold(opt, null); this.choose(opt); return true; }
      this.armed = { opt, t: now }; this.h.ui.talkHold(opt, 0.5); this.h.ui.talkNudge(opt); return false;
    }
    if (HOSTILE.has(opt)) { this.hold = { opt, src, t0: performance.now(), f0: this.h.input.frameNo }; this.h.ui.talkHold(opt, 0); return false; }
    this.choose(opt); return true;
  }
  // the finger or the key let go before the hold was full: nothing happens (the row says "Hold")
  release(src) { if (this.hold && this.hold.src === src) this.cancelHold(true); }
  cancelHold(nudge) { const o = this.hold && this.hold.opt; this.hold = null; if (o) { this.h.ui.talkHold(o, null); if (nudge) this.h.ui.talkNudge(o); } }
  // the keys and the pad while the menu is open (hero.move; P = pressed this frame)
  keys(P) {
    const m = this.menu; if (!m) return;
    if (P('k:ArrowUp') || P('k:KeyW') || P('p:12')) this.move(-1);
    if (P('k:ArrowDown') || P('k:KeyS') || P('p:13')) this.move(1);
    for (const k of ['k:Enter', 'k:Space', 'p:0']) if (P(k)) { this.confirm(k); return; }
    for (let i = 1; i <= PAGE; i++) if (P('k:Digit' + i)) { const o = m.list[i - 1]; if (o) this.press(o, 'k:Digit' + i); return; }
    if (P('k:KeyG') && m.all.includes('m_greet')) { this.choose('m_greet'); return; }
    if (P('k:KeyT') && m.all.includes('m_intimidate')) { this.press('m_intimidate', 'k:KeyT'); return; }
    if (P('k:Backspace') && (m.sub || m.page)) { this.choose('m_back'); return; }
    if (P('k:KeyF') || P('k:KeyE') || P('p:1') || P('p:3')) this.close();
  }
  // the hero turns to the person, the person to the hero
  face(a) {
    const h = this.h, p = a.pos(_a);
    h.state.yaw = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z);
    if (a.kind === 'mission') a.ref.lookUntil = performance.now() + 4000;
  }
  // Dharma and standing of one choice: one quiet line in the feed (the Dharma line names the person; standing alone
  // says "Respect +1: name"), never a raw id
  deed(a, dharma, why, standing) {
    const h = this.h, g = h.game; if (!g) return;
    if (dharma) { h.addDharma(dharma, why); if (g.campaign) g.campaign.lastReason = { kind: 'deed', text: a.name() }; }
    if (!standing) return;
    h.addStanding(a, standing);
    const cam = g.campaign; if (!cam || !cam.shownStanding) return;
    const key = a.rosterId || 'townsfolk'; cam.shownStanding[key] = g.progress.standing[key] || 0;
    if (!dharma && g.hud.consequence) g.hud.consequence(`<b>${esc(this.label('respect'))} ${standing > 0 ? '+' : '−'}${Math.abs(standing)}</b>${a.name() ? `: ${esc(a.name())}` : ''}`, standing > 0 ? 'info up' : 'info down', 4);
  }
  choose(opt) {
    const h = this.h, m = this.menu; if (!m) return;
    this.cancelHold(false);
    // the menu's own rows: another page, the questions, back
    if (NAV.has(opt)) {
      if (opt === 'm_more') { m.page = (m.page + 1) % pagesOf(m.all).length; m.sub = null; }
      else if (opt === 'm_ask') m.sub = 'ask';
      else if (opt === 'm_back') { if (m.sub) m.sub = null; else m.page = 0; }
      else { this.close(); return; }
      this.log.push(opt); this.setView(); return;
    }
    const a = m.a; const id = a.rosterId || a.id;
    this.log.push(opt + ' ' + a.name());
    const day = this.dayKey(); if (this.dharmaToday.day !== day) this.dharmaToday = { greet: 0, taunt: 0, day };
    const cold = h.dharma() <= -30;            // the Cruel and Crooked bands are answered coldly (doc 12 C12.2)
    // the deeds (echoes.js): a person the hero wronged will not talk to him
    const refusal = h.game && h.game.echoes && h.game.echoes.onTalk(a, opt); if (refusal) { this.say(a, refusal); this.react(a, 'step_back'); this.close(); return; }
    switch (opt) {
      case 'm_talk': {
        const g = h.game; const n = g && a.kind === 'mission' ? a.ref : null;
        if (n) { g.bus.emit('TalkedTo', { entityId: n.id, npcId: n.npcId }); n.lookUntil = performance.now() + 3000; }
        this.reply(a, 'r_talk'); this.react(a, 'talk'); break;
      }
      case 'm_greet': {
        // namaskara: folded hands; +1 Dharma a new person (+1 more for an elder), at most +5 a day (doc 12 C12.3)
        this.react(a, 'namaste'); h.heroGesture('namaste', 1.6);
        const k = day + ':' + id;
        if (!this.greetedToday.has(k) && this.dharmaToday.greet < 5 && !cold) {
          this.greetedToday.set(k, true);
          const add = Math.min(5 - this.dharmaToday.greet, ELDER.test(id) ? 2 : 1); this.dharmaToday.greet += add;
          this.deed(a, add, 'namaskara', 1);
        }
        this.reply(a, cold ? 'r_greet_cold' : 'r_greet'); h.game && h.game.bus.emit('PlayerGreeted', { entityId: a.kind === 'mission' ? a.ref.id : null, npcId: id });
        break;
      }
      case 'm_directions': this.say(a, this.directions()); break;
      case 'm_news': {
        // a rumour: always to the Upright and Righteous, half to the Ordinary, a fifth to the Crooked, never to the Cruel (C12.4)
        const d = h.dharma(); const p = d >= 30 ? 1 : d > -30 ? 0.5 : d > -60 ? 0.2 : 0;
        this.reply(a, Math.random() < p || this.newsGiven === undefined ? 'r_news' : 'r_news_none'); this.newsGiven = true; break;
      }
      case 'm_alms': {
        // dana: a little money if he has any, else food from the satchel (anna-dana); once a day for each person
        const k = day + ':' + id;
        if (this.gifts.has(k)) { this.reply(a, 'r_alms_again'); break; }
        const g = h.game; let gave = false;
        if (g && (g.purse ? g.purse.can(0.02) : g.money >= 0.02)) { if (g.purse) g.purse.spend(0.02, 'alms'); else g.money -= 0.02; gave = true; }
        else { const food = ['item_fruit_jujube', 'item_apupa', 'item_saktu', 'item_meal_odana'].find((x) => h.satchel.count(x) > 0); if (food) { h.satchel.take(food, 1); gave = true; } }
        if (!gave) { h.toast(h.w('nothing_to_give'), 1.5); break; }
        this.gifts.set(k, true); this.deed(a, 2, 'alms', 2);
        this.react(a, 'namaste'); this.reply(a, 'r_alms'); break;
      }
      case 'm_blessing': this.react(a, 'bless'); this.reply(a, 'r_blessing'); h.bow.dhyana = Math.min(100, h.bow.dhyana + 10); break;
      case 'm_help': this.reply(a, 'r_help'); if (!this.gifts.has('help:' + day + ':' + id)) { this.gifts.set('help:' + day + ':' + id, true); this.deed(a, 1, 'offered help', 0); } break;
      case 'm_intimidate': {
        // −1 Dharma (−3 to an elder or a priest), −2 standing; the timid flee, the tough bristle (C12.1, C12.3)
        let sub = 0; if (this.dharmaToday.taunt > -5) { sub = ELDER.test(id) ? 3 : 1; this.dharmaToday.taunt -= sub; }
        this.deed(a, -sub, 'intimidated', -2); this.react(a, 'step_back'); this.reply(a, 'r_intimidate'); break;
      }
      case 'm_shop': { this.close(); const e = h.game.economy, s = e.traderOf(a); if (s) e.openShop(s); return; }
      case 'm_yield': { this.close(); const ht = h.game && h.game.heat; if (ht && ht.offerYield) ht.offerYield(); return; }
      case 'm_spar': this.close(); this.reply(a, 'r_spar_yes'); h.melee.startSpar(a); return;
    }
    this.close();
  }
  directions() {
    // the objective's place if there is one, else the nearest named place of the map
    const h = this.h, g = h.game, lang = h.lang();
    let target = null;
    if (g) {
      const b = [...g.hud.blips.values()].find((x) => x.kind === 'objective' && x.pos) || [...g.hud.blips.values()].find((x) => x.kind === 'giver' && x.pos);
      const loc = b && (b.location || (b.kind === 'giver' ? g.def.giver.location : null)); const L = loc && g.locs.get(loc);
      if (b) target = { km: g.blipPos(b), name: L && L.name ? L.name[lang] || L.name.en : null };
    }
    const here = h.world.toWorldKm(h.state.pos);
    if (!target || !target.km) {
      let bd = 1e9;
      for (const p of h.manifest.pois || []) { const d = Math.hypot(p.pos_km[0] - here.x, p.pos_km[1] - here.y); if (d > 0.04 && d < bd) { bd = d; target = { km: { x: p.pos_km[0], y: p.pos_km[1] }, name: PLACE[p.id] ? PLACE[p.id][lang] : p.name }; } }
    }
    if (!target) return h.w('r_dir_none');
    const dx = (target.km.x - here.x) * 1000, dy = (target.km.y - here.y) * 1000; const dist = Math.round(Math.hypot(dx, dy) / 10) * 10;
    const deg = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
    const dir = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(deg / 45) % 8];
    this.pointAt = { km: target.km, until: performance.now() + 8000 };
    return h.w(target.name ? 'r_dir' : 'r_dir_there').replace('{place}', target.name || '').replace('{dist}', dist).replace('{dir}', h.w(dir));
  }
  reply(a, key) {
    const e = this.h.game && this.h.game.echoes && this.h.game.echoes.reply(a, key); if (e) { this.say(a, e); return; }      // coloured by the hero's deeds (echoes.js)
    const v = this.h.w(key); this.say(a, Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v); }
  say(a, text) {
    const lines = splitLine(text); const now = performance.now(); const said = spoken.bubble(a, text) * 1000 * (lines[0].length / Math.max(1, String(text).length));      // (aloud too: audio/spoken.js)
    this.bubbles.set(a.id, { a, text: lines[0], next: lines.slice(1), until: now + Math.max(said, this.lineMs(lines[0])) });
    this.lastLine = lines.join(' '); for (const l of lines) this.log.push('says: ' + l);
  }
  lineMs(t) { return Math.max(2600, Math.min(4200, 1400 + t.length * 45)); }
  // the person answers with the body: folded hands, a blessing hand, a step back, talking
  react(a, kind) {
    this.reacting.set(a.id, { a, kind, until: performance.now() + (kind === 'talk' ? 3500 : 1800) });
    if (a.kind === 'walker') { a.ref.busy = true; }
    if (kind === 'step_back') {
      const h = this.h; const p = a.pos(V()); const away = p.clone().sub(h.state.pos).setY(0).normalize();
      const q = p.addScaledVector(away, 1.2); if (!h.wallAhead(a.pos(V()), away, 1.4)) { const gy = h.world.heightAt(q, false); if (gy !== null) q.y = gy; a.setPos(q); }
    }
    if ((kind === 'talk') && a.rig && a.rig.anim) { a.rig.anim.prevOverride = a.rig.anim.override; this.h.setRigClip(a.rig, 'talk'); }
  }
  update(dt = 1 / 60) {
    const now = performance.now(), h = this.h;
    for (const [id, r] of this.reacting) if (r.until < now) {
      this.reacting.delete(id);
      if (r.a.kind === 'walker' && !h.melee.spars.has(r.a.id) && !(this.menu && this.menu.a === r.a)) r.a.ref.busy = false;
      if (r.kind === 'talk' && r.a.rig && r.a.rig.anim && r.a.rig.anim.override === 'talk') h.setRigClip(r.a.rig, r.a.ref.sitting ? 'sit_cross' : null);
    }
    for (const [id, b] of this.bubbles) {
      if (b.a.gone) { this.bubbles.delete(id); continue; }
      if (b.until < now) { if (b.next && b.next.length) { b.text = b.next.shift(); b.until = now + this.lineMs(b.text); } else this.bubbles.delete(id); }
    }
    const m = this.menu; if (!m) return;
    // the menu closes when the person is left behind or falls
    if (m.a.pos(_a).distanceTo(h.state.pos) > 4 || m.a.down || m.a.gone) { this.close(); return; }
    // a hostile choice held: full after HOLD_S (and three frames, so one slow frame is not a hold); let go: nothing
    const hd = this.hold;
    if (hd) {
      if (hd.src !== 'ptr' && !h.input.down(hd.src)) this.cancelHold(true);
      else {
        const k = Math.min(1, (now - hd.t0) / (HOLD_S * 1000)); h.ui.talkHold(hd.opt, k);
        if (k >= 1 && h.input.frameNo - hd.f0 >= 3) { this.hold = null; this.choose(hd.opt); return; }
      }
    }
    // the person looks at the hero; the camera eases round a little so both are seen (the first moment only)
    if (m.a.kind === 'mission') m.a.ref.lookUntil = now + 1500;
    if (now - m.t0 < 1400) {
      // (in the first-person view the hero looks where the camera looks: there the camera turns to the person)
      const p = m.a.pos(_a); const want = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z) + (h.view && h.view.first ? 0 : 0.38);
      let d = want - h.state.camYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      h.state.camYaw += d * Math.min(1, dt * 3.5);
    }
  }
  pose() {
    const h = this.h;
    // the person of the open menu turns to face the hero
    const ma = this.menu && this.menu.a;
    if (ma && ma.obj && !ma.sitting) { const p = ma.pos(_a); const want = Math.atan2(h.state.pos.x - p.x, h.state.pos.z - p.z); let d = want - ma.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 0.02) ma.yaw += d * turnK(this.poseDt); }
    for (const r of this.reacting.values()) {
      const a = r.a; if (!a.rig || skipped(a.rig)) continue;
      // the walker's people turn to the hero by themselves (main.js); the mission's people look at him (lookUntil)
      if (a.kind === 'walker') { const p = a.pos(_a); const want = Math.atan2(h.state.pos.x - p.x, h.state.pos.z - p.z); let d = want - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); a.yaw += d * turnK(this.poseDt); }
      if (r.kind === 'namaste') applyPose(a.rig, a.obj, MOVES.namaste);
      else if (r.kind === 'bless') applyPose(a.rig, a.obj, MOVES.bless);
      else if (r.kind === 'step_back') applyPose(a.rig, a.obj, MOVES.stepBack);
    }
  }
  // ---- hooks for the automatic tests
  testApi() {
    const so = this;
    return {
      info: () => { const m = so.menu; return m ? { who: m.a.name(), list: m.list.slice(), all: m.all.slice(), page: m.page, sub: m.sub, hold: so.hold ? so.hold.opt : null } : null; },
      // the keys (desktop) that reach a choice from the rows shown now: the digits of More…, Ask, Back and then the row
      keysFor: (opt) => {
        const m = so.menu; if (!m) return null;
        const seen = new Set(); const q = [{ page: m.page, sub: m.sub, keys: [] }];
        while (q.length) {
          const st = q.shift(); const k = st.page + ':' + st.sub; if (seen.has(k)) continue; seen.add(k);
          const rows = so.view({ all: m.all, page: st.page, sub: st.sub });
          const i = rows.indexOf(opt); if (i >= 0) return [...st.keys, 'Digit' + (i + 1)];
          rows.forEach((r, j) => {
            const keys = [...st.keys, 'Digit' + (j + 1)];
            if (r === 'm_more') q.push({ page: (st.page + 1) % pagesOf(m.all).length, sub: null, keys });
            else if (r === 'm_ask') q.push({ page: st.page, sub: 'ask', keys });
            else if (r === 'm_back') q.push(st.sub ? { page: st.page, sub: null, keys } : { page: 0, sub: null, keys });
          });
        }
        return null;
      },
    };
  }
}
