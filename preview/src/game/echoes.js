// Echoes: a world that answers the hero's deeds (GTA's radio and street talk, RDR2's honour; doc 02 B7, B12, doc 12
// C12.3-C12.4, doc 16 N13, N20, N24, M18, M21).  "We stand in the Mahabharata, and what we did makes the ending."
//   - the deed log: the great choices (the side in ch10, the night in ch17, any answer worth Dharma), crossings of the
//     Dharma bands, crimes (the shared `Crime` event), missions won, chance meetings helped or walked past, alms, foes
//     spared or slain.  It is kept in the save (session.js: body.echoes).
//   - the town talks: now and then (free roam, every ~80 s at most) a town crier, the sutradhara or someone of a
//     group nearby says a line about the latest deed the town has not talked of yet (a subtitle with the speaker, and
//     a bubble over the speaker's head when there is one); people the hero passes greet him by his name in the town
//     (feared, loved, mocked); the talk menu's greeting and talk change the same way; a person he wronged will not
//     talk (or trade: refuses(actor) for the shops); guards watch a Crooked or Cruel hero (a warning, and the stealth
//     watchers see him from farther: suspicion()).
//   - deeds come back: someone he helped comes up to him later with a gift; a man he spared warns him of an ambush,
//     which is marked on the map and springs when he goes there.
//   - rumours: asking for news (or the crier) marks a place on the map ("a hermit by the river knows Drona's
//     secret"); there, the person of the rumour tells it and gives a little.
//   - the ending: endingFor() is the last mission's own rule (its outcomes: Dharma, the side, the night) and
//     because() the "Because you…" lines of the ending screen and the deeds of "Your path".
// Cheap: a step every 0.5 s of play, at most one extra person (and two for an ambush) at a time, DOM text only.
import * as THREE from 'three';
import { bandOf } from './campaign.js';
import { evalCond, flatM } from './mission.js';
import { NAMES } from './text.js';
import { PLACE } from './player/words.js';
import { EW, ECHO_NAMES, RUMOURS } from './echoes_words.js';
import { becauseExtra } from './endings.js';
import { MW } from './memory_words.js';
import { splitLine } from './player/social.js';
import { spoken } from '../audio/spoken.js';      // (a line stands until its voice is through)
import { withPlace } from './hindi.js';            // a place's name before "पर", "के पास" (its oblique form)

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _v = new THREE.Vector3();
const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const pickR = (a) => (Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a);
const fill = (s, o) => (o && o.place != null ? withPlace(s, o.place) : String(s ?? '')).replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// the weight of a deed (its sign: good or bad in the town's eyes)
const CRIME_W = { strike_person: -2, down_person: -4, kill_person: -10, strike_guard: -3, down_guard: -5, kill_guard: -12, theft: -3, horse_theft: -4, trespass: -1 };
const W = { ...CRIME_W, win: 1, helped: 3, ignored: -2, alms: 2, spared: 3, slew: -1, intimidate: -2, ambush: 2, side_pandava: 5, side_kaurava: -2, night_mercy: 8, night_blood: -15, night_stood_by: -3 };
// deeds the town talks of (the crier); the rest are only counted
const CRY = new Set([...Object.keys(W), 'choice', 'band']);
const MERGE = new Set(['strike_person', 'down_person', 'theft', 'alms', 'spared', 'slew', 'intimidate', 'strike_guard', 'down_guard', 'trespass']);
const REFUSE = new Set(['m_talk', 'm_greet', 'm_directions', 'm_news', 'm_help', 'm_blessing', 'm_alms', 'm_shop']);
const GUARD = /guard|soldier|watch|o_bahu|o_dridha|o_kshema|o_dirghabahu/;
const MAX_DEEDS = 80;
const CRIER_M = 38;             // m: so far off the crier's voice is heard; he stands at the market lane
const CRIER_GAP = 80;           // s of free play between two lines of the crier
const RETURN_GAP = 150;         // s between two people coming back

for (const [k, v] of Object.entries(ECHO_NAMES)) if (!NAMES[k]) NAMES[k] = v;
NAMES.npc_echo_crier = NAMES.echo_crier; NAMES.npc_x_returner_man = NAMES.echo_spared; NAMES.npc_x_returner_woman = NAMES.echo_grateful;

export class Echoes {
  constructor(g) {
    this.g = g; this.seq = 0; this.wrapped = false; this.autoCry = true;
    this.reset();
    this.listen();
  }
  get hc() { return this.g.c.heroControls || null; }
  get lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  // a word or list of EW by its dotted path, in the HUD's language (English if missing)
  w(path) {
    const get = (L) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), EW[L]);
    return get(this.lang) ?? get('en') ?? path;
  }
  text(t) { return !t ? '' : this.lang === 'hi' && t.hi ? t.hi : this.g.text(t); }
  // (its own full stop off: the line that quotes it puts its own after the closing mark, “I carry bows, not words”.)
  quote(t) { const x = this.text(t).replace(/^\([^)]*\)\s*/, '').replace(/\s+/g, ' ').trim().replace(/\s*[.।]+$/, ''); return x.length > 70 ? x.slice(0, 68).replace(/\s+\S*$/, '') + '…' : x; }

  // ---------------------------------------------------------------- state (the save: toJson / fromJson)
  reset() {
    this.despawnAll();
    this.st = { v: 1, t: 0, deeds: [], n: {}, people: {}, pending: [], rumours: {}, rumour: null, ambush: null, crierAt: -1e9, retAt: -1e9 };
    this.acc = 0; this.subLeft = 0; this.barkT = 3; this.barked = new Map(); this.heard = []; this.lastLine = null; this.lastBark = null;
    this.ret = null; this.rumourNpc = null; this.ambushIds = []; this.talkActor = null; this.lastChoice = null;
  }
  toJson() { return JSON.parse(JSON.stringify(this.st)); }
  fromJson(j) {
    this.reset();
    if (!j || typeof j !== 'object' || !Array.isArray(j.deeds)) return;
    Object.assign(this.st, j, { ambush: j.ambush && !j.ambush.sprung ? j.ambush : null });
    this.st.deeds = this.st.deeds.slice(-MAX_DEEDS);
    if (this.st.rumour) this.markRumour();
    if (this.st.ambush) this.markAmbush();
  }

  // ---------------------------------------------------------------- what happened (the bus and the campaign)
  listen() {
    const g = this.g, b = g.bus, cam = g.campaign;
    b.on('Crime', (e) => this.onCrime(e || {}));
    b.on('ChoiceMade', (e) => this.onChoice(e));
    b.on('DharmaChanged', (e) => this.onDharmaWhy(e));
    b.on('NpcDown', (e) => this.onDown(e));
    b.on('MissionEnded', (e) => this.onEnded(e));
    b.on('MissionFailed', () => { this.count('failed'); });
    b.on('PlayerDied', () => { this.count('beaten'); });
    b.on('MissionStarted', () => { this.despawnAll(); this.clearSub(); });
    if (cam) {
      cam.on('Dharma', (e) => { const a = bandOf(e.from).id, z = bandOf(e.to).id; if (a !== z) this.add('band', { v: z, w: e.delta > 0 ? 2 : -2 }); });
      cam.on('EventIgnored', (e) => { if (e.colour === 'blue') this.add('ignored', { title: pickT(e.mission.title), m: e.mission.id }); });
    }
  }
  count(k, n = 1) { this.st.n[k] = (this.st.n[k] || 0) + n; }
  // one deed in the log (the same small deed again within 30 s counts on the last line: "×3")
  add(kind, o = {}) {
    const st = this.st; this.count(kind);
    const last = st.deeds[st.deeds.length - 1];
    if (last && last.k === kind && MERGE.has(kind) && st.t - last.t < 30) { last.c = (last.c || 1) + 1; last.t = Math.round(st.t); if (!o.quiet) last.told = false; if (o.at) last.at = o.at; if (o.seen) last.seen = true; return last; }
    const d = { k: kind, t: Math.round(st.t), ch: this.g.progress.chapter, w: o.w ?? W[kind] ?? 0, told: !!o.quiet || !CRY.has(kind) };
    for (const f of ['title', 'what', 'm', 'v', 'at', 'seen']) if (o[f] != null) d[f] = o[f];
    st.deeds.push(d); if (st.deeds.length > MAX_DEEDS) st.deeds.shift();
    this.g.bus.emit('DeedLogged', { kind, deed: d });
    return d;
  }
  onCrime(e) {
    const k = e.kind; if (!(k in CRIME_W)) { if (k) this.count(k); return; }
    const at = this.here();                                   // where: the shops and the people say it (memory.js)
    this.add(k, { quiet: e.witnessed === false, at, seen: e.witnessed !== false });           // nobody saw it: counted, not talked of
    if (e.victimId != null) this.mark(String(e.victimId), 'wronged', { at, why: k });
  }
  onChoice(e) {
    const cam = this.g.campaign; if (!cam) return;
    const c = cam.st.choices[cam.st.choices.length - 1];
    if (!c || c === this.lastChoice || c.conv !== e.conversation || c.choice !== e.choiceId) return;
    this.lastChoice = c;
    const o = { title: c.title, what: c.text, m: c.mission };
    if (c.side) this.add('side_' + c.side, o);
    else if (c.night) this.add('night_' + c.night, o);
    else if (c.big || Math.abs(c.dharma) >= 3) { this.add('choice', { ...o, w: c.dharma }); if (c.dharma >= 5) this.schedule('warn', o); }
  }
  onDharmaWhy(e) {
    const why = e && e.reason; const a = this.talkActor;
    if (why === 'alms') { this.add('alms', { at: this.here() }); if (a) this.mark(a, 'grateful'); if ((this.st.n.alms || 0) % 3 === 1) this.schedule('gift', { deed: 'alms' }); }
    else if (why === 'intimidated') { const at = this.here(); this.add('intimidate', { at, seen: true }); if (a) this.mark(a, 'wronged', { at, why: 'intimidate' }); }
    else if (why === 'namaskara') this.count('greet');
    else if (why === 'offered help') this.count('offered');
  }
  onDown(e) {
    const n = this.g.npcs.get(e.entityId);
    if (this.ambushIds.includes(e.entityId)) this.checkAmbush(e.entityId);
    if (!n || !n.hurt || e.fled) return;                     // only the player's own blows count
    if (e.killed) this.add('slew'); else { this.add('spared'); if ((this.st.n.spared || 0) % 2 === 1) this.schedule('warn', { deed: 'spared' }); }
  }
  onEnded(e) {
    if (!e.passed) return;
    const cam = this.g.campaign; const m = cam && cam.meta(e.missionId);
    const title = m ? pickT(m.title) : this.g.def && this.g.def.id === e.missionId ? pickT(this.g.def.title) : null;
    if (m && m.kind === 'random_event') { this.add('helped', { title, m: e.missionId, at: this.here() }); this.schedule('gift', { title }); }
    else this.add('win', { title, m: e.missionId });
  }
  // the people the hero met: grateful or wronged (keys: the actor's id, its roster id, a victim id of a Crime)
  // one of the epic's people (Bhishma) is the same man as a walker of the review cast ('bhishma') and as a mission's person
  // or a world giver ('npc_bhishma'): one key for both, so the man he struck still will not talk to him in either body
  // (not for the roles, npc_a_townsman ...: one townsman struck is not every townsman)
  keysOf(a) {
    // (a townsman of townsfolk.js, town_<work>_<name>, is one man as a walker and as a mission's npc_town_...)
    if (typeof a === 'string') { const w = /^walker:([a-z]+|town_[a-z_]+)$/.exec(a) || /^npc_([a-z]+|town_[a-z_]+)$/.exec(a); return w ? [a, 'person:' + w[1]] : [a]; }
    const ks = [a.id, a.rosterId, a.ref && a.ref.id].filter((x) => x != null).map(String);
    const r = String(a.rosterId || ''); const m = a.kind === 'walker' ? /^([a-z]+|town_[a-z_]+)$/.exec(r) : /^npc_([a-z]+|town_[a-z_]+)$/.exec(r);
    if (m) ks.push('person:' + m[1]);
    return ks;
  }
  mark(a, mood, o = {}) {
    const p = this.st.people; for (const k of this.keysOf(a)) { delete p[k]; p[k] = { mood, t: Math.round(this.st.t), ...o }; }
    const ks = Object.keys(p); for (let i = 0; i < ks.length - 40; i++) delete p[ks[i]];
  }
  person(a) { for (const k of this.keysOf(a)) if (this.st.people[k]) return this.st.people[k]; return null; }
  // a wronged person will not deal with the hero (the talk menu; the shops may ask too)
  refuses(a) { const p = this.person(a); return !!p && p.mood === 'wronged'; }
  // (a: the person: his refusal names where he was wronged, memory.js)
  refusal(a) { const line = pickR(this.w('refuse')); return a && this.g.memory ? this.g.memory.refusal(this.person(a), line) : line; }
  // the place of the town the hero is at now (a deed's place), or null
  here() { const m = this.g.memory; return m ? m.placeAt(this.g.hub.world.playerPosition()) : null; }
  schedule(kind, o = {}) {
    const st = this.st; if (st.pending.length >= 2 || st.pending.some((p) => p.kind === kind)) return;
    st.pending.push({ kind, deed: o.deed || null, title: o.title || null, due: Math.round(st.t + 70 + Math.random() * 60) });
  }

  // ---------------------------------------------------------------- the town's mood
  crimes() { let s = 0; for (const k of Object.keys(CRIME_W)) s += this.st.n[k] || 0; return s; }
  repute() {
    const n = this.st.n; const b = bandOf(this.g.progress.dharma).id; const c = (k) => n[k] || 0;
    const feared = c('strike_person') + 2 * c('down_person') + 4 * c('kill_person') + 1.5 * c('strike_guard') + 2.5 * c('down_guard') + 5 * c('kill_guard') +
      c('theft') + 1.5 * c('horse_theft') + c('intimidate') + 0.4 * c('slew') + (b === 'cruel' ? 5 : b === 'crooked' ? 2 : 0);
    const loved = 1.2 * c('alms') + 2.5 * c('helped') + 1.5 * c('spared') + 0.5 * c('win') + c('ambush') + (b === 'righteous' ? 5 : b === 'upright' ? 2 : 0);
    const mocked = 2 * c('ignored') + 0.8 * c('failed') + 1.5 * c('beaten');
    const s = { feared, loved, mocked }; let tone = 'plain', top = 2.99;
    for (const k of ['feared', 'loved', 'mocked']) if (s[k] > top) { top = s[k]; tone = k; }
    return { ...s, tone };
  }
  // how much the watch distrusts him: 1 (Ordinary and better) up to about 2 (Cruel, a trail of crimes)
  suspicion() {
    const b = bandOf(this.g.progress.dharma).id;
    return (b === 'cruel' ? 1.6 : b === 'crooked' ? 1.3 : 1) + Math.min(0.5, this.crimes() * 0.05);
  }
  // the latest deed worth talking of (for the talk menu)
  notable() { for (let i = this.st.deeds.length - 1; i >= 0; i--) { const d = this.st.deeds[i]; if (CRY.has(d.k) && d.k !== 'band' && this.st.t - d.t < 1800) return d; } return null; }
  deedPhrase(d) {
    const key = d.k === 'band' ? 'band' : d.k;
    return fill(this.w('deed.' + key), { title: this.text(d.title), what: this.quote(d.what), band: this.g.hud.t('band_' + d.v) });
  }

  // ---------------------------------------------------------------- the talk menu (social.js)
  // before the answer: a wronged person will not talk; returns his line, or null
  onTalk(a, opt) {
    this.talkActor = a; this.barkT = Math.max(this.barkT, 6); this.guardT = Math.max(this.guardT || 0, 6); this.barked.set(a.id, this.st.t);       // no remark over a talk
    if (REFUSE.has(opt) && this.refuses(a)) { this.count('refused'); const line = this.refusal(a); this.lastRefusal = { who: a.name(), opt, line }; return line; }
    return null;
  }
  // the person's answer, coloured by the deeds (null: the usual answer)
  reply(a, key) {
    const rep = this.repute();
    if (key === 'r_greet' || key === 'r_greet_cold') { const line = rep.tone !== 'plain' ? pickR(this.w('greet.' + rep.tone)) : null; return this.g.memory ? this.g.memory.greet(line) : line; }
    if (key === 'r_talk') { const d = this.notable(); return d ? fill(pickR(this.w('talk.' + rep.tone)), { deed: this.deedPhrase(d) }) : null; }
    if (key === 'r_news') { const r = this.offerRumour(); return r ? r[this.lang] : null; }
    return null;
  }

  // ---------------------------------------------------------------- each logic step (game.step)
  tick(dt) {
    if (!this.wrapped && this.hc) this.wrapWatch();
    this.acc += dt; if (this.acc < 0.5) return;
    const s = this.acc; this.acc = 0;
    if (this.subLeft > 0 && !(this.subLeft <= s && spoken.holds()) && (this.subLeft -= s) <= 0) { if (this.subQ && this.subQ.length) this.subPart(this.subQ.shift()); else this.clearSub(); }
    const g = this.g, r = g.runner; const mode = this.hc && this.hc.c.ui && this.hc.c.ui.mode;
    if ((mode && mode !== 'play') || r.busy || g.cine || g.passResult || g.endingRunning || g.coldOpen || g.choice || (g.campaign && g.campaign.travelling)) return;
    this.st.t += s;
    this.crierStands(); this.tickReturn(s); this.tickRumour(s); this.tickAmbush(s); this.tickBarks(s);
    if (this.autoCry && this.st.t > 40 && this.st.t - this.st.crierAt >= CRIER_GAP) this.cry();
  }
  // the stealth watchers see a distrusted hero from farther (doc 02 B7: "guards watch you" in the Crooked band)
  wrapWatch() {
    const g = this.g; this.wrapped = true;
    const sees = g.watcherSees.bind(g);
    g.watcherSees = (w, p) => { const d = sees(w, p); if (d === null || p) return d; const s = this.suspicion(); return s > 1 ? d / s : d; };
  }

  // ---------------------------------------------------------------- the town crier, the sutradhara, a passing group
  untold() {
    const st = this.st; let best = null;
    for (let i = st.deeds.length - 1; i >= 0; i--) {
      const d = st.deeds[i]; if (d.told || st.t - d.t > 900) continue;
      if (/^(side|night)_|^choice$|^band$/.test(d.k)) return d;          // the great ones first
      if (!best) best = d;
    }
    return best;
  }
  cryLine(d) {
    const k = d.k === 'choice' ? (d.w > 0 ? 'choice_good' : d.w < 0 ? 'choice_bad' : 'choice') : d.k === 'band' ? 'band_' + d.v : d.k;
    const list = this.w('crier.' + k); if (!list || typeof list === 'string') return null;
    return fill(pickR(list), { title: this.text(d.title), what: this.quote(d.what), place: this.placeName(this.g.hub.world.playerPosition()) });
  }
  // force: true (a deed or a rumour, now), 'rumour' (a rumour only)
  cry(force = false) {
    // (nobody who could say it: a deed waits till somebody is near; the crier was heard in the middle of the river)
    const st = this.st, sp = this.crierSpeaker(force); if (!sp) { st.crierAt = st.t - CRIER_GAP / 2; return null; }
    const d = force === 'rumour' ? null : this.untold();
    let text = d ? this.cryLine(d) : null;
    if (d) d.told = true;
    if (!text && (force || Math.random() < 0.5) && !st.rumour) { const r = this.offerRumour(); if (r) text = fill(pickR(this.w('crier.rumour')), { rumour: r[this.lang] }); }
    if (!text) { st.crierAt = st.t - CRIER_GAP / 2; return null; }
    st.crierAt = st.t;
    this.speak(sp.key, text, sp.actor, { kind: 'crier', deed: d ? d.k : 'rumour' });
    return this.lastLine;
  }
  // the town crier: a man who stands at the market lane by day and calls out, there while the hero is within 70 m
  crierStands() {
    const g = this.g, at = g.locF0('loc_market_lane'), hr = g.hour ?? 12, E = g.economy; let n = this.crier && g.npcs.get(this.crier.id) === this.crier ? this.crier : null; if (!n) this.crier = null;
    if (!at || !E || !E.built) return; const d = Math.hypot(at.x - g.heroF0().x, at.z - g.heroF0().z);
    if (n && (d > 90 || hr < 6 || hr >= 20)) { this.crier = null; g.leavers.retire(n.id); return; }
    if (n || d > 70 || hr < 6 || hr >= 20 || g.npcs.has('echo_crier')) return;
    const id = g.spawnNpc({ npcId: 'npc_echo_crier', model: 'herald', location: null, entityId: 'echo_crier' }); n = g.npcs.get(id); if (!n) return;
    const f = E.stalls[0].front, p = g.onGround(g.free(at.clone().addScaledVector(f, 7.5), 6, 0.6)); g.placeNpc(n, p); n.home = p.clone(); n.yaw = Math.atan2(f.x, f.z); n.obj.rotation.y = n.yaw; this.crier = n;
  }
  // someone of a group within 30 m speaks; else the crier, if the hero is near him; outside the towns the sutradhara; else
  // nobody (force, the tests: the old way)
  crierSpeaker(force = false) {
    const hc = this.hc; const g = this.g;
    if (hc) {
      let best = null, bd = 30;
      for (const n of hc.walkers()) {
        if (n.busy || !n.obj) continue;
        const d = n.obj.getWorldPosition(_v).distanceTo(hc.state.pos); if (d < bd) { bd = d; best = n; }
      }
      if (best) return { key: 'npc_' + best.c.id, actor: hc.actorFor('walker', best) };
    }
    const built = g.sys.builtTile(g.hub.world.playerPosition());
    const n = this.crier; if (n && !n.gone && !n.down && !n.fright && hc && g.sceneOf(n.pos).distanceTo(hc.state.pos) < CRIER_M) return { key: 'echo_crier', actor: hc.actorFor('mission', n) };
    return built && !force ? null : { key: built ? 'echo_crier' : 'echo_sutradhara', actor: null };
  }
  speak(key, text, actor, info = {}) {
    const g = this.g; if (g.runner.dialogue && g.runner.dialogue.current) return false;
    // one channel: the subtitle with the speaker's name (no bubble over him as well), in lines of twelve words at most
    const parts = splitLine(text); this.subKey = key; this.subActor = actor; this.subQ = parts.slice(1); this.subPart(parts[0], true);
    if (actor && actor.kind === 'mission') { actor.ref.faceTarget = g.heroF0(); actor.ref.lookUntil = performance.now() + 4000; }
    this.lastLine = { speaker: key, name: g.hud.name(key), text, t: Math.round(this.st.t), ...info };
    this.heard.push(this.lastLine); if (this.heard.length > 24) this.heard.shift();
    g.bus.emit('EchoSpoken', this.lastLine);
    return true;
  }
  // a bubble over the speaker's head (social.js draws them; its own last answer stays as it is)
  bubble(a, text) { spoken.bubble(a, text); if (this.hc) this.hc.social.bubbles.set(a.id, { a, text, until: performance.now() + Math.max(3800, text.length * 70) }); }
  // the next line of an echo; a mission's talk or another subtitle that took the place ends the rest
  subPart(t, first) {
    const g = this.g, cur = g.hud.render.sub;
    if (!first && ((g.runner.dialogue && g.runner.dialogue.current) || !(cur && cur.info && cur.info.kind === 'echo'))) { this.subQ = null; this.subLeft = 0; return; }
    const street = /^npc_/.test(this.subKey) && this.subActor && spoken.crowd(this.subActor);          // (one of a passing group: a voice of the street)
    g.hud.showSubtitle(this.subKey, t, 0, { kind: 'echo', ...(street ? { voice: street.plain, actor: this.subActor.ref } : {}) }); this.subLeft = Math.max(3.5, Math.min(7, 1.2 + t.length / 14));
  }
  clearSub() { const s = this.g.hud.render.sub; if (s && s.info && s.info.kind === 'echo') this.g.hud.showSubtitle(null, null); this.subLeft = 0; this.subQ = null; }

  // ---------------------------------------------------------------- people near him: greetings and guards
  isGuard(a) {
    if (GUARD.test(a.rosterId || '') || (a.kind === 'mission' && /guard|soldier/.test(a.ref.model || ''))) return true;
    const list = this.g.heat && typeof this.g.heat.guards === 'function' ? this.g.heat.guards() : null;
    return !!(list && list.includes && list.includes(a.ref));
  }
  isOurs(a) { return a.kind === 'mission' && /^echo_/.test(String(a.ref.id)); }
  // the people near him: a guard's warning has its own pause, so a passer-by's whisper (a model still loading when the
  // guard came near, the walker beside him) never holds the watch's warning back by its own 8 s; looked at once a second
  tickBarks(s) {
    this.barkT -= s; this.guardT = (this.guardT || 0) - s; this.scanT = (this.scanT || 0) - s;
    if (this.scanT > 0 || (this.barkT > 0 && this.guardT > 0)) return; this.scanT = 1;
    const hc = this.hc; if (!hc || hc.social.menu) return;
    const g = this.g; const now = this.st.t; const givers = g.worldGivers || new Map();
    let near = null, nd = 3.6, guard = null, gd = 10;
    for (const a of hc.actorsNear(hc.state.pos, 10)) {
      if (a.down || a.gone || !a.loaded || hc.melee.isFoe(a) || this.isOurs(a)) continue;
      if (a.kind === 'walker' && a.ref.busy) continue;
      if (a.kind === 'mission' && givers.has(a.ref.npcId)) continue;           // the story's people keep to the story
      const last = this.barked.get(a.id); if (last != null && now - last < 90) continue;
      const d = a.pos(_v).distanceTo(hc.state.pos);
      if (this.isGuard(a)) { if (d < gd) { gd = d; guard = a; } } else if (d < nd) { nd = d; near = a; }
    }
    const sus = this.suspicion();
    if (guard && this.guardT <= 0 && sus >= 1.25 && !((g.heat && g.heat.level) > 0)) {          // (while the watch hunts him, the heat module shouts)
      const line = pickR(this.w('guard.' + (sus >= 1.6 ? 'cruel' : 'crooked')));
      this.bubble(guard, line); this.barked.set(guard.id, now); this.guardT = 6; this.barkT = Math.max(this.barkT, 3);
      if (guard.kind === 'mission') { guard.ref.faceTarget = g.heroF0(); guard.ref.lookUntil = performance.now() + 4000; }
      this.noteBark({ who: guard.name(), text: line, kind: 'guard' });
      return;
    }
    const tone = this.repute().tone;
    if (near && this.barkT <= 0 && tone !== 'plain') {
      const line = pickR(this.w('pass.' + tone));
      this.bubble(near, line); this.barked.set(near.id, now); this.barkT = 8;
      this.noteBark({ who: near.name(), text: line, kind: 'pass', tone });
    }
  }
  // the last remark, and the last few (test_echoes.mjs: a guard's warning is not lost behind a whisper said after it)
  noteBark(b) { this.lastBark = b; (this.barks = this.barks || []).push({ ...b, t: Math.round(this.st.t) }); if (this.barks.length > 8) this.barks.shift();
  }

  // ---------------------------------------------------------------- deeds that come back: a gift, a warning
  tickReturn(s) {
    if (this.ret) { this.stepReturn(s); return; }
    const st = this.st; const p = st.pending[0];
    if (!p || (!p.force && (st.t < p.due || st.t - st.retAt < RETURN_GAP))) return;
    if (!p.force && this.g.encounters && this.g.encounters.live) return;             // (a chance meeting runs: her gift came in the middle of the wrestler's bout)
    if (!p.force && this.g.offers && !this.g.offers.may('return')) return;             // one clock for the world's offers (comings.js)
    this.spawnReturner(p);
    if (this.g.offers) this.g.offers.took('return');
  }
  spawnReturner(p) {
    const g = this.g; const hero = g.heroF0(); const yaw = g.state.camYaw ?? g.state.yaw;
    // from behind the camera (nobody appears in view), 12 m off
    const r = p.dist || 12;
    const at = g.onGround(g.free(hero.clone().add(V(-Math.sin(yaw) * r, 0, -Math.cos(yaw) * r)), 5, 0.5));
    const warn = p.kind === 'warn';
    const id = g.spawnNpc({ npcId: warn ? 'npc_x_returner_man' : 'npc_x_returner_woman', model: warn ? 'townsman' : 'townswoman', entityId: 'echo_ret_' + (++this.seq) });
    const n = g.npcs.get(id); if (!n) return;
    g.placeNpc(n, at); n.home = at.clone();
    this.ret = { id, p, age: 0, phase: 'come', speaker: warn ? 'echo_spared' : 'echo_grateful' };
    this.st.pending.shift(); this.st.retAt = this.st.t;
  }
  stepReturn(s) {
    const g = this.g, R = this.ret; const n = g.npcs.get(R.id);
    if (!n || n.gone) { this.ret = null; return; }
    R.age += s; const hero = g.heroF0(); const d = flatD(n.pos, hero);
    if (R.phase === 'come') {
      // (a chance meeting began while she was on her way: she goes again and comes when it is over)
      if (!R.p.force && g.encounters && g.encounters.live) { const st = this.st; st.pending.unshift({ ...R.p, due: st.t + 20 }); st.retAt = st.t + 20 - RETURN_GAP; this.ret = null; g.leavers.retire(R.id); return; }
      if (d > 2.4 && R.age < 30) { const km = g.f0ToKm(hero); n.task = 'walk_to'; n.taskArgs = { x_km: km.x, y_km: km.y, run: d > 9 }; return; }
      if (d > 2.4) { const p = g.onGround(g.free(hero.clone().add(V(1.6, 0, 1.2)), 2, 0.4)); g.placeNpc(n, p); }      // he could not get through: by his side
      n.task = null; n.path = null; n.faceTarget = g.heroF0(); R.phase = 'talk'; R.age = 0;
      this.deliver(R, n);
    } else if (R.phase === 'talk') {
      n.faceTarget = g.heroF0();
      if (R.age > 9) { const away = V(n.pos.x - hero.x, 0, n.pos.z - hero.z); if (away.lengthSq() < 1e-4) away.set(1, 0, 0); const q = n.pos.clone().addScaledVector(away.normalize(), 30); const km = g.f0ToKm(q); n.faceTarget = null; n.task = 'walk_to'; n.taskArgs = { x_km: km.x, y_km: km.y }; R.phase = 'go'; R.age = 0; }
    } else if (R.age > 14 || d > 28) { g.despawnNpc(R.id); this.ret = null; }
  }
  deliver(R, n) {
    const g = this.g, p = R.p; let line;
    if (p.kind === 'warn') {
      const amb = this.setAmbush();
      line = fill(pickR(this.w('ret.warn')), { place: amb.place });
    } else {
      line = fill(pickR(this.w(p.title ? 'ret.gift' : 'ret.gift_alms')), { title: this.text(p.title) });
      const what = this.giveGift(); g.hud.toast(fill(this.w('gift_toast'), { what }), 3.5);
    }
    this.speak(R.speaker, line, this.hc ? this.hc.actorFor('mission', n) : null, { kind: 'return', ret: p.kind });
    this.add('return_' + p.kind, { quiet: true });
  }
  earn(n, why) { const g = this.g; if (g.purse) g.purse.earn(n, why); else g.money += n; }
  giveGift() {
    this.earn(0.05, 'gift');
    if (this.hc) try { this.hc.satchel.give('item_apupa', 1); } catch { /* no satchel */ }
    return fill(this.w('money_word'), { n: 5 }) + (this.hc ? ` + ${this.hc.itemName('item_apupa')}` : '');
  }
  // ---------------------------------------------------------------- the ambush he was warned of
  setAmbush() {
    const g = this.g; const hero = g.heroF0(); const yaw = g.state.yaw + (Math.random() - 0.5) * 1.4;
    const at = g.onGround(g.free(hero.clone().add(V(Math.sin(yaw) * 110, 0, Math.cos(yaw) * 110)), 12, 1));
    const km = g.f0ToKm(at); const place = this.placeName(km);
    this.st.ambush = { x: km.x, y: km.y, place, until: Math.round(this.st.t + 360), sprung: false };
    this.markAmbush();
    return this.st.ambush;
  }
  markAmbush() {
    const A = this.st.ambush; if (!A) return;
    this.g.hud.setBlip('echo:ambush', { pos: { x: A.x, y: A.y }, kind: 'event', color: 'red' });
    this.g.hud.consequence(`<i class="dot red"></i>${esc(fill(this.w('ambush_mark'), { place: A.place }))}`, 'event_red', 8);
  }
  tickAmbush() {
    const A = this.st.ambush; if (!A) return;
    const g = this.g;
    if (!A.sprung) {
      if (this.st.t > A.until) { this.clearAmbush(); return; }
      if (flatM(g.hub.world.playerPosition(), A) < 45) this.springAmbush();
      return;
    }
    this.checkAmbush();
    if (this.st.ambush && this.st.t > A.until) this.clearAmbush();
  }
  springAmbush() {
    const g = this.g, A = this.st.ambush; A.sprung = true; A.until = this.st.t + 240;
    const hero = g.heroF0(); const c = g.onGround(g.kmToF0(A)); const dir = V(c.x - hero.x, 0, c.z - hero.z); if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1); dir.normalize();
    const side = V(-dir.z, 0, dir.x);
    for (let k = 0; k < 2; k++) {
      const id = g.spawnNpc({ npcId: null, model: 'bandit', localId: 'echo_bandit', entityId: 'echo_amb_' + (++this.seq) });
      const n = g.npcs.get(id); if (!n) continue;
      const p = g.onGround(g.free(hero.clone().addScaledVector(dir, 13).addScaledVector(side, k ? 3 : -3), 4, 0.5));
      g.placeNpc(n, p); n.task = 'fight_player'; n.hp = 100; this.ambushIds.push(id);
    }
    g.hud.clearBlip('echo:ambush');
    g.hud.toast(this.w('ambush_toast'), 3);
    const first = this.ambushIds[0] && g.npcs.get(this.ambushIds[0]);
    if (first) this.speak('echo_bandit', pickR(this.w('ambush_bark')), this.hc ? this.hc.actorFor('mission', first) : null, { kind: 'ambush' });
  }
  // all of the ambush down (the one just struck counts as down: NpcDown comes before his fall)
  checkAmbush(downNow = null) {
    const g = this.g; if (!this.ambushIds.length) return;
    const up = this.ambushIds.filter((id) => { const n = g.npcs.get(id); return id !== downNow && n && !n.gone && !n.down && !n.dead && !(n.fled); });
    if (up.length) return;
    this.add('ambush'); g.hud.toast(this.w('ambush_done'), 2.5);
    const ids = this.ambushIds.slice(); this.ambushIds = []; this.st.ambush = null;
    setTimeout(() => { for (const id of ids) if (!this.ambushIds.includes(id)) g.despawnNpc(id); }, 20000);
  }
  clearAmbush() {
    for (const id of this.ambushIds) this.g.despawnNpc(id);
    this.ambushIds = []; this.st.ambush = null; this.g.hud.clearBlip('echo:ambush');
  }

  // ---------------------------------------------------------------- rumours: a place on the map, a person there
  // the nearest rumour not told yet whose place is on the built land (the same one until it is found)
  offerRumour(id) {
    const g = this.g, st = this.st;
    if (st.rumour && !id) return RUMOURS.find((r) => r.id === st.rumour.id) || null;
    const me = g.hub.world.playerPosition();
    const list = [];
    for (const r of RUMOURS) {
      if (id ? r.id !== id : st.rumours[r.id]) continue;
      const raw = g.rawLocation(r.loc, 0); if (!raw || !g.sys.builtTile(raw)) continue;
      list.push({ r, d: flatM(me, raw) });
    }
    list.sort((a, b) => a.d - b.d);
    const c = list[0]; if (!c) return null;
    const km = g.location(c.r.loc); if (!km) return null;
    if (st.rumour) this.dropRumourNpc();
    // a rough circle, not a pin (doc 18 CU1, Ghost of Yotei): 150-250 m across its middle, the place somewhere inside
    // it (the same circle for the same rumour, so a load draws it again where it was)
    const h = hashStr(c.r.id); const rad = 150 + (h % 101); const ang = ((h >> 7) % 360) * Math.PI / 180; const off = rad * (0.25 + ((h >> 3) % 35) / 100) / 1000;
    st.rumour = { id: c.r.id, x: km.x, y: km.y, cx: km.x + Math.cos(ang) * off, cy: km.y + Math.sin(ang) * off, r: rad, day: g.sys ? g.sys.day || 0 : 0, seen: false };
    st.rumours[c.r.id] = 'told';
    this.markRumour();
    g.hud.consequence(`<b>?</b> ${esc(fill(this.w('rumour_mark'), { place: this.rumourNote(c.r.id) }))}`, 'info', 8);
    return c.r;
  }
  // the three words written by the circle ("a hermit's secret?")
  rumourNote(id) { const n = (MW[this.lang] || MW.en).rumour_note; return n[id] || n.default; }
  markRumour() {
    const R = this.st.rumour; if (!R) return;
    if (R.cx == null) { R.cx = R.x; R.cy = R.y; R.r = R.r || 200; }              // a save from before the circles
    this.g.hud.setBlip('echo:rumour', R.seen ? { pos: { x: R.x, y: R.y }, kind: 'rumour', area: 0, seen: true, note: this.rumourNote(R.id) }
      : { pos: { x: R.cx, y: R.cy }, kind: 'rumour', area: R.r, seen: false, note: this.rumourNote(R.id) });
  }
  // the place is found by looking: within 40 m and in sight, the ink of the circle turns into a solid mark
  lookForRumour(R, r) {
    const g = this.g; if (R.seen) return;
    const d = flatM(g.hub.world.playerPosition(), R); if (d > 40) return;
    let seen = true;
    try { const hero = g.sceneOf(g.heroF0()).add(V(0, 1.6, 0)); const spot = g.sceneOf(g.onGround(g.kmToF0(R))).add(V(0, 1.4, 0)); seen = d < 12 || g.lineOfSight(hero, spot); } catch { /* no line of sight test: near is enough */ }
    if (!seen) return;
    R.seen = true; this.markRumour();
    g.hud.consequence(`<b>?</b> ${esc(fill(MW[this.lang].rumour_seen, { place: this.locName(r.loc) }))}`, 'info', 5);
    g.bus.emit('RumourSeen', { id: R.id });
  }
  tickRumour(s) {
    const g = this.g, R = this.st.rumour; const N = this.rumourNpc;
    if (N && N.leave != null && (N.leave -= s) <= 0) { this.dropRumourNpc(); return; }
    if (!R) return;
    const r = RUMOURS.find((x) => x.id === R.id); if (!r) { this.st.rumour = null; return; }
    // ignored for three days of the game, the crier moves on and the rumour goes cold (it can come again)
    if (g.sys && R.day != null && (g.sys.day || 0) - R.day >= 3 && !this.rumourNpc) {
      this.st.rumour = null; delete this.st.rumours[R.id]; g.hud.clearBlip('echo:rumour');
      g.hud.consequence(`<b>?</b> ${esc(MW[this.lang].rumour_faded)}`, 'info', 4); return;
    }
    this.lookForRumour(R, r);
    const d = flatM(g.hub.world.playerPosition(), R);
    if (!this.rumourNpc && d < 70) {
      const id = g.spawnNpc({ npcId: r.npc, model: 'world', location: r.loc, entityId: 'echo_rumour_' + r.id });
      this.rumourNpc = { id, leave: null };
    }
    const n = this.rumourNpc && g.npcs.get(this.rumourNpc.id);
    if (n) {
      // the person comes up to him when he is near (as a GTA stranger does), and tells it
      const hero = g.heroF0(); const dn = flatD(n.pos, hero);
      if (dn < 3.2) { n.task = null; n.path = null; n.faceTarget = hero; this.payRumour(r, n); }
      else if (dn < 22) { const km = g.f0ToKm(hero); n.task = 'walk_to'; n.taskArgs = { x_km: km.x, y_km: km.y }; }
      else if (d > 140) this.dropRumourNpc();
    }
  }
  payRumour(r, n) {
    const g = this.g, st = this.st;
    st.rumours[r.id] = 'found'; st.rumour = null; g.hud.clearBlip('echo:rumour');
    this.speak(r.who, r.pay[this.lang] || r.pay.en, n && this.hc ? this.hc.actorFor('mission', n) : null, { kind: 'rumour', rumour: r.id });
    const rw = r.reward || {};
    if (rw.money) this.earn(rw.money, 'rumour');
    if (rw.dhyana && this.hc) this.hc.bow.dhyana = Math.min(100, this.hc.bow.dhyana + rw.dhyana);
    if (rw.dharma && this.hc) this.hc.addDharma(rw.dharma, 'listened');
    g.hud.toast(this.w('rumour_found'), 3);
    this.add('rumour', { quiet: true, v: r.id });
    if (this.rumourNpc) this.rumourNpc.leave = 25;
  }
  dropRumourNpc() { if (this.rumourNpc) this.g.despawnNpc(this.rumourNpc.id); this.rumourNpc = null; }

  // ---------------------------------------------------------------- places
  locName(id) { const l = this.g.locs.get(id); return l && l.name ? l.name[this.lang] || l.name.en : id; }
  placeName(km) {
    let best = null, bd = 1e9;
    for (const p of this.g.manifest.pois || []) { const d = Math.hypot(p.pos_km[0] - km.x, p.pos_km[1] - km.y); if (d < bd) { bd = d; best = p; } }
    if (!best) return '…';
    return PLACE[best.id] ? PLACE[best.id][this.lang] || PLACE[best.id].en : best.name;
  }
  despawnAll() {
    if (this.crier) { this.g.despawnNpc(this.crier.id); this.crier = null; }
    const g = this.g; if (!g || !g.npcs) return;
    if (this.ret) { g.despawnNpc(this.ret.id); this.ret = null; }
    this.dropRumourNpc();
    for (const id of this.ambushIds || []) g.despawnNpc(id);
    this.ambushIds = [];
    if (this.st && this.st.ambush && this.st.ambush.sprung) this.st.ambush = null;
    if (g.hud) { g.hud.clearBlip('echo:rumour'); g.hud.clearBlip('echo:ambush'); if (this.st) { if (this.st.rumour) this.markRumour(); if (this.st.ambush) this.g.hud.setBlip('echo:ambush', { pos: { x: this.st.ambush.x, y: this.st.ambush.y }, kind: 'event', color: 'red' }); } }
  }

  // ---------------------------------------------------------------- the ending: its rule and the "Because you…" lines
  // the ending the last mission's outcomes give now (ui_data endings: the outcomes of ch18_the_caravan_from_dwaraka in
  // the order the runner tries them; the Dharma, the side of ch10 and the night of ch17)
  endingFor() {
    const cam = this.g.campaign; if (!cam) return null;
    const c = cam.stubCtx({ id: 'echo_ending', availability: {} });
    for (const e of cam.data.endings || []) { if (!e.when) return e.id; try { if (evalCond(e.when, c)) return e.id; } catch { /* a rule it cannot read */ } }
    return 'soldier';
  }
  because(id = this.g.flags.get('ending') || this.endingFor()) {
    const g = this.g, n = this.st.n; const L = (k, o = {}) => fill(this.w('because.' + (o.n === 1 && EW[this.lang].because[k + '_one'] ? k + '_one' : k)), o);
    const side = g.flags.get('dharma.side'), night = g.flags.get('ch17.night_choice');
    const dh = Math.round(g.progress.dharma); const band = bandOf(dh).id;
    const bandLine = L('band', { band: g.hud.t('band_' + band), n: (dh > 0 ? '+' : '') + dh });
    const sideLine = side === 'pandava' || side === 'kaurava' ? L('side_' + side) : null;
    const nightLine = night && EW.en.because['night_' + night] ? L('night_' + night) : null;
    const c = (k) => n[k] || 0; const crimes = this.crimes();
    const choices = (g.campaign ? g.campaign.st.choices : []).filter((x) => !x.side && !x.night && x.dharma);
    const best = choices.slice().sort((a, b) => b.dharma - a.dharma)[0]; const worst = choices.slice().sort((a, b) => a.dharma - b.dharma)[0];
    const chLine = (x) => (x ? L('choice', { title: this.text(x.title), what: this.quote(x.text).replace(/[.।]$/, '') }) : null);
    const good = [c('helped') && L('helped', { n: c('helped') }), c('alms') && L('alms', { n: c('alms') }), c('spared') && L('spared', { n: c('spared') }), best && best.dharma > 0 && chLine(best)];
    const bad = [c('kill_person') && L('kill_person', { n: c('kill_person') }), crimes && L('crimes', { n: crimes }), c('ignored') && L('ignored', { n: c('ignored') }), worst && worst.dharma < 0 && chLine(worst)];
    // the last walk and the bonds (src/game/endings.js), after the great choices that decided the ending
    const ex = becauseExtra(g, id);
    let out;
    if (id === 'shadow') out = [night === 'blood' && nightLine, dh <= -21 && bandLine, ...ex, ...bad, sideLine, night !== 'blood' && nightLine];
    else if (id === 'dharma') out = [bandLine, nightLine, sideLine, ...ex, ...good];
    else if (id === 'kuru') out = [sideLine, nightLine, ...ex, bandLine, c('slew') && L('slew', { n: c('slew') }), ...(dh >= 0 ? good : bad)];
    else out = [...ex, sideLine, nightLine, bandLine, ...(dh >= 0 ? good : bad)];
    return [...new Set(out.filter(Boolean))].slice(0, 7);
  }
  // the deeds the town remembers, newest first (the "Your path" page)
  deedLines(k = 10) {
    const out = [];
    for (let i = this.st.deeds.length - 1; i >= 0 && out.length < k; i--) {
      const d = this.st.deeds[i]; if (!CRY.has(d.k) || d.k === 'band') continue;
      out.push({ ch: d.ch, good: d.w > 0, bad: d.w < 0, text: this.deedPhrase(d), times: d.c || 1 });
    }
    return out;
  }

  // ---------------------------------------------------------------- test hooks (test_echoes.mjs)
  testApi() {
    const e = this;
    return {
      state: () => ({ t: Math.round(e.st.t), deeds: e.st.deeds.map((d) => ({ k: d.k, w: d.w, c: d.c || 1, told: d.told, v: d.v || null, m: d.m || null })), n: { ...e.st.n },
        repute: e.repute(), suspicion: Math.round(e.suspicion() * 100) / 100, people: { ...e.st.people }, pending: e.st.pending.slice(), rumour: e.st.rumour, rumours: { ...e.st.rumours },
        ambush: e.st.ambush, ret: e.ret ? { phase: e.ret.phase, kind: e.ret.p.kind } : null, line: e.lastLine, bark: e.lastBark, barks: (e.barks || []).slice(), heard: e.heard.length, cries: e.heard.filter((l) => l.kind === 'crier').length, lastCry: [...e.heard].reverse().find((l) => l.kind === 'crier') || null,
        sub: e.g.hud.render.sub ? { speaker: e.g.hud.render.sub.speaker, text: e.g.hud.render.sub.text } : null, ending: e.endingFor(), because: e.because(), deeds_ui: e.deedLines(6) }),
      add: (kind, o) => e.add(kind, o || {}),
      autoCry: (on) => { e.autoCry = !!on; return e.autoCry; },
      crime: (kind, o = {}) => { const g = e.g; g.bus.emit('Crime', { kind, pos: g.state.pos.clone(), victimId: o.victimId ?? null, witnessed: o.witnessed }); return true; },
      cry: (force = true) => e.cry(force),
      freeRoam: (s) => { e.st.t += s; },
      returnNow: (kind = 'gift', title = null, dist = 12) => { if (e.ret) { e.g.despawnNpc(e.ret.id); e.ret = null; } e.st.pending.unshift({ kind, title, deed: null, due: 0, force: true, dist }); e.tickReturn(0); return !!e.ret; },
      rumour: (id) => { const r = e.offerRumour(id); return r ? { id: r.id, text: r[e.lang], at: e.st.rumour } : null; },
      wrong: (who) => { e.mark(who, 'wronged'); return true; },
      ambush: () => e.setAmbush(),
      json: () => e.toJson(),
    };
  }
}
function pickT(t) { return t ? { key: t.key || null, en: t.en || '', hi: t.hi || null } : null; }
function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
