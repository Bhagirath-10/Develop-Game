// The world remembers, by name and with the reason (doc 18 CE2, CE3; Telltale's "X will remember this.", KCD2's town
// memory, RDR2's honour prices and greetings).
//   CE2  A big choice of the mission data with `remember` ({ who, name }) and `payoff_ids` leaves a palm-leaf note in the
//        feed: "Ekalavya will remember this." (rare: about ten over the game).  A later mission names the payoff at one
//        of its stages (`payoffs`: { id, stage, speaker, text, effects }): when that stage starts and the talk is quiet
//        (the speaker within 16 m, or 25 s) — or, when the stage's scene runs on, as the next line of its talk — the
//        speaker says the line, which names the old choice ("You bound my hand with
//        neem, the day of the fee. I have not forgotten."), a bubble over him, a note "Ekalavya remembers", and its
//        small gift (standing, an item, a little gold).  Once per play-through; kept in the save (echoes.st.mem).
//   CE3  The consequence where it bites, with the reason: the town's latest talked-of deed (echoes.js deed log, the
//        place it was done) moves the market's prices (+20 % after a crime that was seen, −10 % after help or alms),
//        and the shop says why ("+20% — they saw you at the river steps"); a greeting names it ("…You helped at the
//        ferry."); a wronged person's refusal names it ("Not after the market.") with a feed line "Refused · you struck
//        them".  A good deed after a bad one turns it round (the way back: alms, help); after 15 min of free play the
//        town has forgotten.
// Cheap: events and a check every frame on a short queue; DOM text only.
import { NAMES } from './text.js';
import { PLACE } from './player/words.js';
import { MW } from './memory_words.js';
import { spoken as voice } from '../audio/spoken.js';      // (a line stands until its voice is through)
import { withPlace } from './hindi.js';            // a place's name before "पर", "के पास" (its oblique form)

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fill = (s, o) => (o && o.place != null ? withPlace(s, o.place) : String(s ?? '')).replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));
const pickR = (a) => (Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a);
// the deeds the town holds against him (the reason word of a refusal), and the ones it thanks him for
const BAD = { strike_person: 'strike', down_person: 'down', kill_person: 'down', strike_guard: 'strike', down_guard: 'down', kill_guard: 'down', theft: 'theft', horse_theft: 'theft', intimidate: 'threat' };
const GOOD = new Set(['helped', 'alms']);
const WINDOW = 900;                 // s of free play the town talks of a deed
export const PRICE_UP = 20, PRICE_DOWN = 10;
const PLACE_KM = 0.35;              // a deed is "at" a place within 350 m of it
const HI_MARKET = 'हाट';

export class Memory {
  constructor(g) {
    this.g = g; this.queue = []; this.sayLeft = 0; this.quietT = 0; this.last = null; this.lastNote = null; this.log = [];
    g.bus.on('StageStarted', (e) => this.onStage(e));
    g.bus.on('MissionEnded', () => { this.queue.length = 0; });
    g.bus.on('DialogueStarted', (e) => {
      const q = this.queue[0]; if (!q) return;
      if (!q.inTalk) { this.beforeChoice(q); return; }
      if (e.conversation !== 'payoff_' + q.p.id) return;
      this.queue.shift(); this.pay(q, this.speakerNpc(q.p.speaker), true);
    });
    if (g.campaign) g.campaign.on('Chose', (e) => this.onChoice(e));
    style();
  }
  get lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  w(k) { return MW[this.lang][k] ?? MW.en[k]; }
  text(t) { return !t ? '' : this.lang === 'hi' && t.hi ? t.hi : t.en || ''; }
  get hc() { return this.g.c && this.g.c.heroControls || null; }
  // kept with the deeds (echoes.st: the save, New game)
  get st() {
    const e = this.g.echoes; const s = e ? e.st : (this._st || (this._st = {}));
    if (!s.mem) s.mem = { promised: {}, paid: {} };
    return s.mem;
  }
  who(id, name) { if (name) return this.text(name); return this.g.hud.name(id); }
  note(text, kind = 'leaf', secs = 5) { this.g.hud.consequence(`<i class="mem-leaf"></i>${esc(text)}`, kind, secs, 'mem'); this.log.push(text); if (this.log.length > 20) this.log.shift(); }

  // ---------------------------------------------------------------- CE2: remembered, then paid off by name
  onChoice(e) {
    const { def, conv, choice } = e; const r = choice && choice.remember; if (!r) return;
    for (const id of choice.payoff_ids || []) this.st.promised[id] = { m: def.id, conv: conv.id, c: choice.id, ch: def.chapter ?? null, who: r.who };
    const who = this.who(r.who, r.name);
    const text = fill(this.w('remember'), { who });
    this.note(text, 'leaf', 6);
    this.lastNote = { who, text, mission: def.id, choice: choice.id, payoffs: (choice.payoff_ids || []).slice() };
    this.g.bus.emit('ChoiceRemembered', this.lastNote);
  }
  onStage(e) {
    const ctx = this.g.runner.ctx; if (!ctx || ctx.def.id !== e.missionId) return;
    for (const p of ctx.def.payoffs || []) {
      if (p.stage !== e.stageId || !this.st.promised[p.id] || this.st.paid[p.id] || this.queue.some((q) => q.p.id === p.id)) continue;
      this.queue.push({ p, def: ctx.def, wait: 0 });
    }
  }
  speakerNpc(id) { for (const n of this.g.npcs.values()) if (!n.gone && !n.dead && n.npcId === id) return n; return null; }
  tick(dt) {
    const g = this.g;
    if (this.sayLeft > 0 && !(this.sayLeft <= dt && voice.holds()) && (this.sayLeft -= dt) <= 0) this.clearSub();
    const q = this.queue[0]; if (!q) return;
    const r = g.runner;
    if (!r.busy || !r.ctx || r.ctx.def.id !== q.def.id) { this.queue.shift(); return; }
    if (q.inTalk) return;                                     // said as the next line of the mission's own talk
    const talking = !!(r.dialogue && r.dialogue.current);
    const quiet = !talking && !g.choice && !g.cine && !g.passResult;
    if (!quiet) {
      this.quietT = 0;
      // the stage's own scene runs on into the next one (a cutscene, then a choice): the line waits for the scene
      // to end and is spoken between the two, so it is never lost
      if (talking && !g.choice && !g.passResult) {
        const D = r.dialogue, conv = this.lineOf(q), id = conv.id;
        D.play(conv, r.ctx);
        // next after the scene now running, before the talk the stage has queued behind it (its choice)
        const i = (D.queue || []).findIndex((e) => e.conv.id === id); if (i > 0) D.queue.unshift(D.queue.splice(i, 1)[0]);
        q.inTalk = true;
      }
      return;
    }
    this.quietT += dt; q.wait += dt;
    if (this.quietT < 1.2) return;
    const n = this.speakerNpc(q.p.speaker);
    if (n && q.wait < 25) { const h = g.heroF0(); if (Math.hypot(n.pos.x - h.x, n.pos.z - h.z) > 16) return; }
    this.queue.shift(); this.pay(q, n);
  }
  lineOf(q) {
    const p = q.p; if (p.name && !NAMES[p.speaker]) NAMES[p.speaker] = { en: p.name.en, hi: p.name.hi || p.name.en };
    return { id: 'payoff_' + p.id, kind: 'scripted', max_distance_m: 1e6, lines: [{ speaker: p.speaker, text: p.text }] };
  }
  // a talk that ends in a choice starts and the line is still unsaid (the scene before it was skipped at once): the
  // line comes first.  After the choice it was lost, when the choice ends the mission (Kripa at the last gate).
  beforeChoice(q) {
    const r = this.g.runner, D = r.dialogue, c = D && D.cur;
    if (!c || !r.ctx || r.ctx.def.id !== q.def.id || !(c.conv.choices || []).length) return;
    D.queue.unshift(c); D.cur = { conv: this.lineOf(q), ctx: r.ctx, handle: { done: false, blocking: false } };
    this.queue.shift(); this.pay(q, this.speakerNpc(q.p.speaker), true);
  }
  // spoken: the line is a line of the mission's talk (the dialogue shows it), else a subtitle of its own
  pay(q, n, spoken = false) {
    const g = this.g, p = q.p; const hc = this.hc;
    if (p.name && !NAMES[p.speaker]) NAMES[p.speaker] = { en: p.name.en, hi: p.name.hi || p.name.en };
    const text = this.text(p.text); const who = this.who(p.speaker, p.name);
    if (!spoken) { g.hud.showSubtitle(p.speaker, text, 0, { kind: 'memory' }); this.sayLeft = Math.max(5, Math.min(9, text.length / 12)); }
    if (n) { n.faceTarget = g.heroF0(); n.lookUntil = performance.now() + 6000; if (hc && g.echoes) g.echoes.bubble(hc.actorFor('mission', n), text); }
    this.note(fill(this.w('remembered'), { who }), 'leaf', 6);
    for (const a of p.effects || []) {
      try {
        if (a.do === 'add_standing' && a.org) g.progress.standing[a.org] = (g.progress.standing[a.org] || 0) + (a.amount || 0);
        else if (a.do === 'add_nishka') { if (g.purse) g.purse.earn(a.amount || 0, 'remembered'); else g.money += a.amount || 0; }
        else if (a.do === 'give_item' && hc) hc.satchel.give(a.item, a.amount || 1);
      } catch { /* a gift it cannot give now */ }
    }
    const from = this.st.promised[p.id];
    this.st.paid[p.id] = { m: q.def.id, t: Math.round(g.echoes ? g.echoes.st.t : 0) };
    this.last = { id: p.id, speaker: p.speaker, who, text, mission: q.def.id, stage: p.stage, from };
    g.bus.emit('PayoffSaid', this.last);
  }
  clearSub() { const s = this.g.hud.render.sub; if (s && s.info && s.info.kind === 'memory') this.g.hud.showSubtitle(null, null); this.sayLeft = 0; }

  // ---------------------------------------------------------------- CE3: the reason where it bites
  // the place of a deed: the nearest place of the town (the market lane, the built tiles' places) within 350 m
  placeAt(km) {
    if (!km) return null;
    let best = null, bd = PLACE_KM;
    const mk = this.g.economy && this.g.economy.marketKm ? this.g.economy.marketKm() : null;
    if (mk) { const d = Math.hypot(mk.x - km.x, mk.y - km.y); if (d < 0.12) return 'market'; }
    for (const p of (this.g.manifest && this.g.manifest.pois) || []) { const d = Math.hypot(p.pos_km[0] - km.x, p.pos_km[1] - km.y); if (d < bd) { bd = d; best = p.id; } }
    return best;
  }
  placeName(id) {
    if (!id) return null;
    if (id === 'market') return this.lang === 'hi' ? HI_MARKET : 'market';
    if (PLACE[id]) return PLACE[id][this.lang] || PLACE[id].en;
    const p = ((this.g.manifest && this.g.manifest.pois) || []).find((x) => x.id === id); return p ? p.name : null;
  }
  // the latest deed the town still talks of: a crime that was seen, or help and alms (the later one wins)
  mood() {
    const e = this.g.echoes; if (!e) return null; const st = e.st;
    for (let i = st.deeds.length - 1; i >= 0; i--) {
      const d = st.deeds[i]; if (st.t - d.t > WINDOW) break;
      if (BAD[d.k] && d.seen !== false) return { kind: 'bad', d, place: this.placeName(d.at) };
      if (GOOD.has(d.k)) return { kind: 'good', d, place: this.placeName(d.at) };
    }
    return null;
  }
  priceF() { const m = this.mood(); return !m ? 1 : m.kind === 'bad' ? 1 + PRICE_UP / 100 : 1 - PRICE_DOWN / 100; }
  priceWhy() {
    const m = this.mood(); if (!m) return null;
    const key = m.kind === 'bad' ? (m.place ? 'price_bad' : 'price_bad_far') : m.place ? (m.d.k === 'alms' ? 'price_good_alms' : 'price_good_helped') : 'price_good_far';
    return { bad: m.kind === 'bad', pct: m.kind === 'bad' ? PRICE_UP : -PRICE_DOWN, text: fill(this.w(key), { n: m.kind === 'bad' ? PRICE_UP : PRICE_DOWN, place: m.place }) };
  }
  keeperLine() { const m = this.mood(); return m && m.place ? fill(pickR(this.w('keeper_' + m.kind)), { place: m.place }) : null; }
  // a greeting: the person's own words (the town's mood, echoes.js) and the reason; a plain greeting becomes the reason
  greet(line) {
    const m = this.mood(); if (!m || !m.place) return line;
    const full = fill(pickR(this.w('greet_' + m.kind)), { place: m.place });
    if (!line) return full;
    const tail = full.split(/(?<=[.!?।])\s+/).filter((x) => x.includes(m.place)).pop() || '';
    return tail && !line.includes(m.place) ? `${line} ${tail}` : line;
  }
  // a wronged person: the refusal names where (a feed line says why); null: he has no place on record
  refusal(person, line) {
    if (!person) return line;
    const place = this.placeName(person.at); const why = this.w('why_' + (BAD[person.why] || 'wrong'));
    this.g.hud.consequence(`<b>${esc(fill(this.w('refused'), { why }))}</b>`, 'bad', 4, 'refused');
    if (!place) return line;
    const at = fill(pickR(this.w('refuse_at')), { place });
    const tail = at.split(/(?<=[.!?।])\s+/).find((x) => x.includes(place)) || at;
    return line ? `${line.replace(/\s*$/, '')} ${tail}` : at;
  }

  testApi() {
    const m = this;
    return {
      state: () => ({ promised: { ...m.st.promised }, paid: { ...m.st.paid }, queue: m.queue.map((q) => q.p.id), head: m.queue[0] ? { inTalk: !!m.queue[0].inTalk, wait: Math.round(m.queue[0].wait * 10) / 10 } : null, quietT: Math.round(m.quietT * 10) / 10,
        why: { talk: m.g.runner.dialogue.current, choice: !!m.g.choice, cine: !!m.g.cine, pass: !!m.g.passResult, near: (() => { const n = m.speakerNpc(m.queue[0] ? m.queue[0].p.speaker : ''); if (!n) return null; const h = m.g.heroF0(); return Math.round(Math.hypot(n.pos.x - h.x, n.pos.z - h.z)); })() }, last: m.last, lastNote: m.lastNote, log: m.log.slice(-6),
        mood: (() => { const x = m.mood(); return x ? { kind: x.kind, k: x.d.k, at: x.d.at || null, place: x.place } : null; })(), priceF: m.priceF(), priceWhy: m.priceWhy() }),
      placeAt: (x, y) => m.placeAt({ x, y }),
      // the payoffs of a mission (its stage, its speaker): what a test drives toward
      payoffs: (id) => { const d = m.g.campaign && m.g.campaign.defs.get(id); return d ? (d.payoffs || []).map((p) => ({ id: p.id, stage: p.stage, speaker: p.speaker })) : null; },
    };
  }
}

let styled = false;
function style() {
  if (styled || typeof document === 'undefined') return; styled = true;
  const st = document.createElement('style');
  st.textContent = `#game-ui .g-feedline.leaf, .g-feedline.leaf { background: linear-gradient(90deg, rgba(214,186,124,0.96), rgba(236,214,160,0.92)); color: #2b1d0d; border-left: 3px solid #7a5527;
  font-family: Georgia, 'Noto Serif Devanagari', serif; font-style: italic; text-shadow: none; }
#game-ui .g-feedline.leaf .mem-leaf, .g-feedline.leaf .mem-leaf { display: inline-block; width: 15px; height: 9px; margin-right: 7px; vertical-align: 1px; border-radius: 50% 6px; background: #6d8a3a; transform: rotate(-18deg); box-shadow: inset -3px 0 0 #4f6a28; }`;
  document.head.appendChild(st);
}
