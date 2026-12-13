// Meeting people (doc 12 C12, doc 02 B12, doc 10 C10): walk up to someone and open the talk menu (F / E / Y / the
// context button): talk, namaskara, ask the way, ask for news, give alms, ask a blessing (priests and elders),
// intimidate, offer help, ask for a practice bout (men at arms).  The answers follow the person's temper and the
// hero's Dharma band; Dharma and standing move through the mission's own numbers (MissionCtx.addNumber, journaled
// for Retry) with the daily limits of doc 12 C12.3.  The mission's own talks come first: a person an objective wants
// (talk_to), the mission's start blip and things to pick up go to the mission as before (game.interact).
import * as THREE from 'three';
import { actorsNear } from './actors.js';
import { MOVES, applyPose, skipped } from './body.js';
import { PLACE } from './words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3();
const ELDER = /drona|kripa|bhishma|vyasa|dhritarashtra|gandhari|kunti|o_armoury_master/;
const WARRIOR = /arjuna|bhima|duryodhana|karna|yudhishthira|o_bahu|ekalavya|jayadratha|jarasandha|ghatotkacha|guard|soldier|retainer|scout|bandit/;
const DAY_S = 24 * 60;                        // a game day of the preview's daily limits (real seconds)

// objective types (besides talk_to) whose target the hero talks to with E: the mission's interact, not the talk menu
const TALKS = new Set(['choose', 'minigame', 'recite', 'deliver', 'watch_cutscene', 'collect']);
export class Social {
  constructor(h) {
    this.h = h; this.menu = null; this.greetedToday = new Map(); this.dharmaToday = { greet: 0, taunt: 0, day: 0 };
    this.gifts = new Map(); this.bubbles = new Map(); this.reacting = new Map(); this.log = [];
  }
  dayKey() { return Math.floor(performance.now() / 1000 / DAY_S); }
  // the person to meet: close (2.6 m), in front first, not someone fighting the hero
  nearest(r = 2.6) {
    const h = this.h, s = h.state; const fwd = V(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    let best = null, bs = 1e9;
    for (const a of actorsNear(h, s.pos, r)) {
      if (a.down || h.melee.isFoe(a) || !a.loaded) continue;
      const to = a.pos(_a).sub(s.pos).setY(0); const d = to.length();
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
    const n = g.nearestTalkable(); if (!n) return false;
    const wanted = g.talkTargets(); if (wanted.has(n.npcId) || wanted.has(n.localId)) return true;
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
  options(a) {
    const id = a.rosterId || ''; const elder = ELDER.test(id); const warrior = WARRIOR.test(id) || (a.kind === 'mission' && /prince|guard|soldier/.test(a.ref.model || ''));
    const list = ['m_talk', 'm_greet', 'm_directions', 'm_news', 'm_alms'];
    if (elder) list.push('m_blessing');
    list.push('m_help', 'm_intimidate');
    if (warrior && a.sex() === 'male' && !a.sitting) list.push('m_spar');
    if (this.h.game && this.h.game.economy && this.h.game.economy.traderOf(a)) list.unshift('m_shop');       // a market keeper (economy.js)
    list.push('m_leave');
    return list;
  }
  openMenu(a) {
    this.menu = { a, list: this.options(a), sel: 0 };
    this.face(a);
    this.h.ui.showTalk(this.menu);
    this.log.push('menu ' + a.name());
  }
  close() { this.menu = null; this.h.ui.showTalk(null); }
  move(d) { if (!this.menu) return; const n = this.menu.list.length; this.menu.sel = (this.menu.sel + d + n) % n; this.h.ui.showTalk(this.menu); }
  confirm() { if (this.menu) this.choose(this.menu.list[this.menu.sel]); }
  // the hero turns to the person, the person to the hero
  face(a) {
    const h = this.h, p = a.pos(_a);
    h.state.yaw = Math.atan2(p.x - h.state.pos.x, p.z - h.state.pos.z);
    if (a.kind === 'mission') a.ref.lookUntil = performance.now() + 4000;
  }
  choose(opt) {
    const h = this.h, m = this.menu; if (!m) return;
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
          const add = Math.min(5 - this.dharmaToday.greet, ELDER.test(id) ? 2 : 1); this.dharmaToday.greet += add; h.addDharma(add, 'namaskara');
          h.addStanding(a, 1);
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
        this.gifts.set(k, true); h.addDharma(2, 'alms'); h.addStanding(a, 2);
        this.react(a, 'namaste'); this.reply(a, 'r_alms'); break;
      }
      case 'm_blessing': this.react(a, 'bless'); this.reply(a, 'r_blessing'); h.bow.dhyana = Math.min(100, h.bow.dhyana + 10); break;
      case 'm_help': this.reply(a, 'r_help'); if (!this.gifts.has('help:' + day + ':' + id)) { this.gifts.set('help:' + day + ':' + id, true); h.addDharma(1, 'offered help'); } break;
      case 'm_intimidate': {
        // −1 Dharma (−3 to an elder or a priest), −2 standing; the timid flee, the tough bristle (C12.1, C12.3)
        if (this.dharmaToday.taunt > -5) { const sub = ELDER.test(id) ? 3 : 1; this.dharmaToday.taunt -= sub; h.addDharma(-sub, 'intimidated'); }
        h.addStanding(a, -2); this.react(a, 'step_back'); this.reply(a, 'r_intimidate'); break;
      }
      case 'm_shop': { this.close(); const e = h.game.economy, s = e.traderOf(a); if (s) e.openShop(s); return; }
      case 'm_spar': this.close(); this.reply(a, 'r_spar_yes'); h.melee.startSpar(a); return;
      case 'm_leave': break;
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
  say(a, text) { this.bubbles.set(a.id, { a, text, until: performance.now() + 3800 }); this.lastLine = text; this.log.push('says: ' + text); }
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
  update() {
    const now = performance.now();
    for (const [id, r] of this.reacting) if (r.until < now) {
      this.reacting.delete(id);
      if (r.a.kind === 'walker' && !this.h.melee.spars.has(r.a.id)) r.a.ref.busy = false;
      if (r.kind === 'talk' && r.a.rig && r.a.rig.anim && r.a.rig.anim.override === 'talk') this.h.setRigClip(r.a.rig, r.a.ref.sitting ? 'sit_cross' : null);
    }
    for (const [id, b] of this.bubbles) if (b.until < now || b.a.gone) this.bubbles.delete(id);
    // the menu closes when the person is left behind
    if (this.menu && this.menu.a.pos(_a).distanceTo(this.h.state.pos) > 4) this.close();
  }
  pose() {
    const h = this.h;
    for (const r of this.reacting.values()) {
      const a = r.a; if (!a.rig || skipped(a.rig)) continue;
      // the walker's people turn to the hero by themselves (main.js); the mission's people look at him (lookUntil)
      if (a.kind === 'walker') { const p = a.pos(_a); const want = Math.atan2(h.state.pos.x - p.x, h.state.pos.z - p.z); let d = want - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); a.yaw += d * 0.15; }
      if (r.kind === 'namaste') applyPose(a.rig, a.obj, MOVES.namaste);
      else if (r.kind === 'bless') applyPose(a.rig, a.obj, MOVES.bless);
      else if (r.kind === 'step_back') applyPose(a.rig, a.obj, MOVES.stepBack);
    }
  }
}
