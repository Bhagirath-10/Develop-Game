// The story campaign of the preview: the eighteen chapters played in the open world, one mission after the other, the
// way the mission files chain them (each story mission waits for the `<id>.done` flag of the one before it; the last
// mission of a chapter sets `chNN.done`).  It is the "director" doc 02 B1 / B5 describes, kept outside the mission
// runner so the runner's rules stay those of the C# core (mission.js): it decides what the map shows, and the runner
// plays what the player starts.
//   - story givers (gold letter): every story, deed and prep mission whose `availability.requires` holds and that is not
//     passed; a teaser card and the "Next" line point at the first one; far ones (or ones off the built land) can be
//     travelled to ("skip the journey", doc 02 B11);
//   - side work (blue): jobs, activities and wanderers that are open now (requires, hours);
//   - random events (doc 02 B4.2): in free roam, after a short cooldown, an open event whose place is near the player
//     comes up as a red or blue marker with a cue; walking up to it starts it; a blue one walked past costs 1 Dharma
//     and comes back later;
//   - chapters: the chapter is the first one whose `chNN.done` flag is not set; a new chapter shows its card and is
//     saved (ui.js: an autosave and the chapter's own save for the Chapters menu);
//   - Dharma and standing: every change is shown at once (HUD wheel, a short toast with the reason), every answer the
//     player gives is kept for the "Your path" page, and the great choices are staged (game.js, hud.js);
//   - the four endings of chapter 18 (doc 02 B7): the outcome of the last mission sets flag `ending`; the ending
//     sequence (ui story.js) plays it, and the ending is remembered on this device ("Endings found");
//   - the threads (threads.js: what every answer and deed of the whole game weighs) and the doors to the ten further
//     endings (doors.js; each has its switch in game/world/endings.json, and with all of them off nothing here changes).
// The facts it needs for missions not loaded yet (availability, place, trigger) come from ui_data.json (make_data.mjs);
// a mission file is fetched when its blip is to be shown.  Nothing here changes a mission rule.
import { MissionCtx, TriggerManager, evalCond, inHours, flatM } from './mission.js';
import { Threads } from './threads.js';
import { Doors } from './doors.js';
import { scopeKey } from '../ui/profiles.js';     // endings found and chapters reached belong to the player profile

const ENDINGS_KEY = 'rathayuga.endings.v1';
const REACHED_KEY = 'rathayuga.reached.v1';
export const CHAIN = new Set(['story', 'deed', 'prep']);
export const SIDE = new Set(['job', 'activity', 'wanderer']);
export const chapterFlag = (n) => `ch${String(n).padStart(2, '0')}.done`;
// Dharma bands of doc 02 B7 (the wheel has five)
export const BANDS = [
  { id: 'cruel', from: -100, to: -61 }, { id: 'crooked', from: -60, to: -21 }, { id: 'ordinary', from: -20, to: 20 },
  { id: 'upright', from: 21, to: 60 }, { id: 'righteous', from: 61, to: 100 },
];
export const bandOf = (d) => BANDS.find((b) => d <= b.to) || BANDS[BANDS.length - 1];
// every ending the game can know: the four of the first game (their order is their number), then the ten of docs/design/28-endings.md
export const FIRST_ENDINGS = ['dharma', 'kuru', 'soldier', 'shadow'];
export const ENDING_IDS = [...FIRST_ENDINGS, 'widows', 'ferry', 'dogroad', 'lamps', 'song', 'golden', 'race', 'keys', 'names', 'seller'];
// the endings the pages count and show: the first four and every further one that is switched on (data: ui_data.json, ui.js gives it once)
let shownIds = FIRST_ENDINGS;
export const endingsShown = () => shownIds;
export function knowEndings(data) { const on = new Set(((data && data.doors && data.doors.doors) || []).filter((d) => d.on === true).map((d) => d.id)); shownIds = ENDING_IDS.filter((x, i) => i < FIRST_ENDINGS.length || on.has(x)); }
// Dharma lies between these two, so the wheel can always move again
export const DHARMA_MAX = 100;
const held = (d) => Math.max(-DHARMA_MAX, Math.min(DHARMA_MAX, d));

export function foundEndings() { try { const v = JSON.parse(localStorage.getItem(scopeKey(ENDINGS_KEY)) || '[]'); return Array.isArray(v) ? v.filter((x) => ENDING_IDS.includes(x)) : []; } catch { return []; } }
export function addEnding(id) { const f = foundEndings(); if (!f.includes(id)) { f.push(id); try { localStorage.setItem(scopeKey(ENDINGS_KEY), JSON.stringify(f)); } catch { /* no storage */ } } return f; }
export function reachedChapter() { try { return Math.max(1, Number(localStorage.getItem(scopeKey(REACHED_KEY))) || 1); } catch { return 1; } }
export function noteReached(n) { try { if (n > reachedChapter()) localStorage.setItem(scopeKey(REACHED_KEY), String(n)); } catch { /* no storage */ } }

// A great choice (the side in ch10, the last words in ch18: great_choice at the goal) is a scene: the camera on those who speak, no
// sticks, no map, no name plates; then the answers, close on his face.  It was said in ordinary play before.  Pure, for the test.
export function greatTalk(def) {
  for (const s of def.stages || []) for (const o of s.objectives || []) { const c = o.type === 'choose' && o.params && o.params.great_choice && (def.dialogue || []).find((d) => d.id === (o.params.conversation || o.conversation)); if (c && c.kind === 'choice') c.kind = 'cutscene'; }
  return def;
}

// The trigger manager of the campaign: the same offer / accept as mission.js TriggerManager, for the missions the
// campaign shows.  PREVIEW: every trigger type starts at its place (a runner's message, "talk to", "after the last
// mission" are a blip at the giver's place); a story mission outside its hours starts at the start of its hours
// (time passes, as a cut does); a new blip the player already stands in is not offered until he steps out of it.
const STORYISH = new Set(['story', 'deed', 'prep']);
export class CampaignTriggers extends TriggerManager {
  constructor(hub, runner, missions, campaign) { super(hub, runner, missions); this.campaign = campaign; }
  isAvailable(def) { return this.campaign.isShown(def.id); }
  tick(dt) {
    if (this.runner.busy || this.campaign.betweenActs) { this.hideAll(); this.offered = null; return; }
    this.acc += dt; if (this.acc < 0.5 && !this.offered) return; this.acc = 0;
    const cam = this.campaign;
    // several missions on one spot (ch07's preps and their deed at the village, the camps, Vidura's house): the one
    // the Next line names keeps the Start button, then a story one, then side work.  (Before, the last one looked at
    // took it every time: ch07's prep could never be started, its deed always came instead.)
    const nextId = cam.next()?.id ?? null;
    const rank = (def) => (def.id === nextId ? 0 : STORYISH.has(def.kind) ? 1 : 2);
    let best = null;
    for (const def of Object.values(this.missions)) {
      const ok = this.isAvailable(def); const id = 'giver:' + def.id;
      const place = this.place(def);
      if (ok && !this.available.has(def.id)) {
        const p = this.ctxFor(def).resolveLocation(place);
        if (p) this.hub.hud.setBlip(id, { pos: p, kind: cam.blipKind(def), letter: def.giver?.blip?.letter, color: def.giver?.blip?.color, missionId: def.id, location: place });
        this.available.add(def.id);
        // standing in it already (the next mission at the same giver): offered after a step out, or a moment of free
        // play there (progress.js)
        const d0 = this.ctxFor(def).playerDistanceTo(place);
        if (d0 !== null && d0 <= cam.startRadius(def)) this.declined.add(def.id);
      } else if (!ok && this.available.has(def.id)) { this.hub.hud.clearBlip(id); this.available.delete(def.id); if (this.offered === def.id) this.offered = null; }
      if (!ok) continue;
      const d = this.ctxFor(def).playerDistanceTo(place);
      const inside = d !== null && d <= cam.startRadius(def);
      if (!inside) { if (this.offered === def.id) { this.offered = null; this.hub.bus.emit('MissionOfferWithdrawn', { missionId: def.id }); } this.declined.delete(def.id); continue; }
      if (this.declined.has(def.id)) continue;
      if (!best || rank(def) < rank(best)) best = def;
    }
    // a job is on (a bout, the archery contest, the courier's run): no mission is offered.  The contest's line lies in the ring
    // of a side mission: its Start stood beside Draw, and a tap gave the contest and the bet away
    if (cam.g.jobs && cam.g.jobs.run) { if (this.offered) { this.hub.bus.emit('MissionOfferWithdrawn', { missionId: this.offered }); this.offered = null; } return; }
    if (best && this.offered !== best.id) {
      if (best.trigger?.ask_to_start === false) this.accept(best.id);
      else { this.offered = best.id; this.hub.bus.emit('MissionOffered', { missionId: best.id }); }
    }
  }
  accept(id) {
    const def = this.missions[id] || this.runner.missions[id]; if (!def || this.runner.busy) return false;
    if (this.campaign.g.acts && this.campaign.g.acts.take(def)) return true;          // (an act he left at its title goes on where it began: acts_chain.js)
    const h = def.availability?.hours;
    if (h && !inHours(this.hub.clock.hour, h.from, h.to)) { this.hub.clock.setHour(h.from + 0.25); this.campaign.timePassed(); }
    this.campaign.onAccept(def);
    return super.accept(id);
  }
}

export class Campaign {
  // game: the mission page (game.js); data: ui_data.json (missions in story order, chapters, endings)
  constructor(game, data) {
    this.g = game; this.data = data;
    this.byId = new Map(data.missions.map((m) => [m.id, m]));
    this.order = data.missions;                       // chapter, then the chain (make_data.mjs sorts it)
    this.defs = new Map(); this.loading = new Map();
    this.shown = new Set(); this.teased = new Set();
    this.eventsOn = true; this.listeners = new Map();
    this.threads = new Threads(this, data);
    this.doors = new Doors(this, data, { found: addEnding });
    this.reset();
  }
  // ---------------------------------------------------------------- state (kept in the saves: toJson / fromJson)
  reset() {
    this.st = { choices: [], outcomes: [], chapter: 1, events: {}, ignored: 0, helped: 0 };
    this.threads.reset();
    this.freeT = 0; this.checkT = 0; this.live = null; this.lastEventT = -1e9; this.recentDone = new Map();
    this.shown.clear(); this.teased.clear(); this.endingPending = null; this.lastReason = null;
    this.shownDharma = this.g.progress ? this.g.progress.dharma : 0; this.shownStanding = { ...(this.g.progress?.standing || {}) };
    this.clockBucket = null; this.travelling = false; this.acc = 1; this.prefer = null; if (this.g.acts) this.g.acts.reset();
  }
  toJson() { return { ...JSON.parse(JSON.stringify(this.st)), big: this.g.acts ? this.g.acts.toJson() : null }; }          // (big: the big mission he is in: acts_chain.js)
  get betweenActs() { return !!this.g.acts && this.g.acts.busy(); }
  fromJson(j) {
    this.reset();
    if (j && typeof j === 'object') Object.assign(this.st, { choices: j.choices || [], outcomes: j.outcomes || [], chapter: j.chapter || 1, events: j.events || {}, ignored: j.ignored || 0, helped: j.helped || 0 });
    this.threads.fromJson(j);          // (a save from before the threads: reckoned once)
    this.g.progress.dharma = held(this.g.progress.dharma);
    this.shownDharma = this.g.progress.dharma; this.shownStanding = { ...this.g.progress.standing };
    this.g.progress.chapter = this.chapterNow();
    this.st.chapter = Math.max(this.st.chapter, this.g.progress.chapter); if (this.g.acts) this.g.acts.fromJson(j && j.big);
    this.prefetch();
  }
  on(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type).add(fn); }
  emit(type, e = {}) { for (const fn of this.listeners.get(type) || []) fn(e); }

  // ---------------------------------------------------------------- facts
  get hub() { return this.g.hub; }
  get runner() { return this.g.runner; }
  meta(id) { return this.byId.get(id) || null; }
  kindOf(id) { const m = this.meta(id); return m ? m.kind : null; }
  blipKind(def) { const k = def.kind || this.kindOf(def.id); return CHAIN.has(k) ? 'giver' : k === 'random_event' ? 'event' : 'side'; }
  startRadius(def) {
    const t = def.trigger || {};
    if (def.kind === 'random_event') return Math.min(14, Math.max(6, t.radius_m || 10));
    return Math.max(3, Math.min(8, t.radius_m || 3));
  }
  chapterNow() { for (let n = 1; n <= 18; n++) if (!this.hub.flags.get(chapterFlag(n))) return n; return 18; }
  complete() { return !!this.hub.flags.get('game.complete'); }
  stubCtx(m) { return new MissionCtx({ id: m.id, availability: m.availability, stages: [] }, this.hub, this.runner.log, this.runner); }
  requiresMet(m) { const c = this.stubCtx(m); return (m.availability?.requires || []).every((r) => evalCond(r, c)); }
  hoursOk(m) { const h = m.availability?.hours; return !h || inHours(this.hub.clock.hour, h.from, h.to); }
  passed(id) { return this.runner.log.isPassed(id); }
  isShown(id) { return this.shown.has(id); }
  // the story missions open now, in story order (the first is "next")
  openChain() {
    const out = [];
    for (const m of this.order) if (CHAIN.has(m.kind) && !this.passed(m.id) && this.requiresMet(m)) out.push(m);
    return out;
  }
  // the first in story order; a prep the plan card sent the player to ("Prep first", approach.js) while it is open
  next() {
    const open = this.openChain();
    if (this.prefer) { const p = open.find((m) => m.id === this.prefer); if (p) return p; this.prefer = null; }
    return open[0] || null;
  }
  openSide() {
    const out = [];
    for (const m of this.order) {
      if (!SIDE.has(m.kind)) continue;
      if (this.passed(m.id) && !m.availability.repeatable) continue;
      const done = this.recentDone.get(m.id); if (done != null && this.freeT - done < 120) continue;
      if (this.requiresMet(m) && this.hoursOk(m) && !(m.availability.max_kings_men != null && this.hub.progress.kingsMen > m.availability.max_kings_men)) out.push(m);
    }
    return out;
  }

  // the side work whose conditions hold now, at any hour (the mission card shows what a mission opened: "New on your map").
  // The chapter's number follows its flag only a moment later: taken as it will be.
  sideMet() {
    const p = this.g.progress, ch = p.chapter; p.chapter = Math.max(ch, this.chapterNow());
    const first = (m) => (m.kind === 'activity' ? 0 : m.kind === 'job' ? 1 : 2);          // contests, work, then people with a story
    try { return new Set(this.order.filter((m) => SIDE.has(m.kind) && !this.passed(m.id) && this.requiresMet(m)).sort((a, b) => first(a) - first(b)).map((m) => m.id)); } finally { p.chapter = ch; }
  }

  // ---------------------------------------------------------------- mission files (fetched when their blip is shown)
  async load(id) {
    if (this.defs.has(id)) return this.defs.get(id);
    if (this.loading.has(id)) return this.loading.get(id);
    const p = fetch(`assets/game/missions/${id}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((def) => {
      this.loading.delete(id); if (!def) return null; greatTalk(def);
      this.defs.set(id, def); this.runner.missions[id] = def; return def;
    });
    this.loading.set(id, p); return p;
  }
  register(def) { greatTalk(def); this.defs.set(def.id, def); this.runner.missions[def.id] = def; }
  // the story missions of this chapter and the next, and the side work: fetched ahead, so a blip comes at once
  prefetch() {
    const ch = this.chapterNow();
    for (const m of this.order) if ((m.chapter === ch || m.chapter === ch + 1) && CHAIN.has(m.kind)) this.load(m.id);
  }
  // show these missions (and only these) as blips: the trigger manager's list
  show(ids) {
    const tm = this.g.triggers; const want = new Set(ids);
    for (const id of [...this.shown]) if (!want.has(id) && !(this.live && this.live.id === id)) { this.shown.delete(id); }
    for (const id of want) {
      const def = this.defs.get(id);
      if (!def) { this.load(id); continue; }
      tm.missions[id] = def; this.shown.add(id);
    }
    if (this.live && this.defs.get(this.live.id)) { tm.missions[this.live.id] = this.defs.get(this.live.id); this.shown.add(this.live.id); }
    for (const id of Object.keys(tm.missions)) {
      if (this.shown.has(id)) continue;
      delete tm.missions[id];
      // its blip goes with it (side work out of its hours, a job on its cooldown): the trigger manager no longer sees it
      if (tm.available.has(id)) { this.g.hud.clearBlip('giver:' + id); tm.available.delete(id); tm.declined.delete(id); if (tm.offered === id) { tm.offered = null; this.hub.bus.emit('MissionOfferWithdrawn', { missionId: id }); } }
    }
  }

  // ---------------------------------------------------------------- each logic step (game.step)
  tick(dt) {
    const g = this.g; const r = this.runner;
    const idle = !r.busy && !g.cine && !g.passResult && !g.endingRunning && !g.coldOpen;          // (the opening is one night: a fight of 90 s took the hour from 8 to 9, and day broke over it)
    if (idle) { this.freeT += dt; this.advanceClock(dt); }
    this.watchNumbers();
    this.acc += dt; if (this.acc < 0.5) return; this.acc = 0;
    // the chapter
    const ch = this.chapterNow();
    if (ch !== g.progress.chapter) g.progress.chapter = ch;
    if (ch > this.st.chapter && !this.complete()) { this.st.chapter = ch; noteReached(ch); this.prefetch(); this.emit('ChapterStarted', { chapter: ch }); }
    if (r.busy || this.betweenActs) return;
    this.doors.tick();
    // what the map shows now
    const chain = this.openChain(); const side = this.openSide();
    this.show([...chain.map((m) => m.id), ...side.map((m) => m.id)]);
    // a teaser for each new story mission (the first one only, once)
    const nx = this.prefer ? this.next() : chain[0];
    if (nx && !this.teased.has(nx.id) && this.defs.has(nx.id) && idle && !g.choice) { this.teased.add(nx.id); this.emit('Teaser', { mission: nx }); }
    if (idle) this.tickEvents(0.5);
  }
  onAccept(def) {
    if (this.live && this.live.id === def.id) { this.live.started = true; }
    this.lastAccept = def.id;
  }
  // a mission ended (game.js MissionEnded)
  onEnded(e) {
    const m = this.meta(e.missionId);
    this.threads.ended(e, m);
    if (m && m.kind === 'random_event') {
      if (this.live && this.live.id === e.missionId) this.live = null;
      this.lastEventT = this.freeT;
      if (e.passed) { this.st.helped++; this.st.events[e.missionId] = 'done'; }
    }
    if (e.passed && m && SIDE.has(m.kind)) this.recentDone.set(m.id, this.freeT);
    if (e.passed) {
      const res = this.runner.lastResult;
      if (res && res.outcome && m && (CHAIN.has(m.kind) || m.kind === 'random_event')) this.st.outcomes.push({ mission: m.id, chapter: m.chapter, outcome: res.outcome });
    }
    this.acc = 1;
  }

  // ---------------------------------------------------------------- free-roam clock: an hour every 90 s of free play
  advanceClock(dt) {
    const g = this.g; let h = g.hour + dt / 90; if (h >= 24) { h -= 24; if (g.sys) g.sys.day++; }
    const bucket = (x) => (x >= 5 && x < 9 ? 'morning' : x >= 9 && x < 13 ? 'noon' : x >= 13 && x < 17 ? 'afternoon' : x >= 17 && x < 19 ? 'evening' : 'night');
    if (this.clockBucket === null) this.clockBucket = bucket(g.hour);
    if (bucket(h) !== this.clockBucket) { this.clockBucket = bucket(h); g.setHour(h); } else g.hour = h;
  }
  timePassed() { this.clockBucket = null; this.emit('TimePassed', { hour: this.g.hour }); }

  // ---------------------------------------------------------------- Dharma and standing: every change shown at once
  // A choice's change is shown with the choice (game.js calls choiceMade); anything else (a stage's action, the rewards
  // of a pass) with the mission's name.
  watchNumbers() {
    const p = this.g.progress; if (p.dharma !== held(p.dharma)) p.dharma = held(p.dharma);          // (another hero of an old save)
    if (p.dharma !== this.shownDharma) {
      const d = p.dharma - this.shownDharma; const was = this.shownDharma; this.shownDharma = p.dharma;
      this.emit('Dharma', { delta: d, from: was, to: p.dharma, reason: this.lastReason || this.reasonNow() });
    }
    for (const k of new Set([...Object.keys(p.standing), ...Object.keys(this.shownStanding)])) {
      const a = p.standing[k] || 0, b = this.shownStanding[k] || 0;
      if (a !== b) { this.emit('Standing', { org: k, delta: a - b, reason: this.lastReason || this.reasonNow() }); }
    }
    this.shownStanding = { ...p.standing };
    this.lastReason = null;
  }
  reasonNow() { const c = this.runner.ctx || this.runner.lastCtx; return c ? { kind: 'mission', title: c.def.title } : null; }
  // the player answered: keep the answer for the "Your path" page and show its weight
  choiceMade(info) {
    const { def, conv, choice, before, big } = info;
    const p = this.g.progress;
    const dharma = p.dharma - before.dharma;
    const standing = {}; for (const k of new Set([...Object.keys(p.standing), ...Object.keys(before.standing)])) { const d = (p.standing[k] || 0) - (before.standing[k] || 0); if (d) standing[k] = d; }
    const side = (choice.effects || []).find((e) => e.do === 'set_flag' && e.flag === 'dharma.side');
    const night = (choice.effects || []).find((e) => e.do === 'set_flag' && e.flag === 'ch17.night_choice');
    const weighty = big || dharma !== 0 || Object.keys(standing).length > 0 || !!side || !!night || (choice.effects || []).some((e) => e.do === 'add_dharma' && e.amount);          // (the last: at 100 he gets no more, and still he said it)
    if (weighty) {
      this.st.choices.push({ mission: def.id, chapter: def.chapter ?? null, title: pick(def.title), conv: conv.id, choice: choice.id, text: pick(choice.text),
        dharma, standing, big: !!big, side: side ? side.value : null, night: night ? night.value : null });
      if (this.st.choices.length > 120) this.st.choices.shift();
    }
    this.lastReason = { kind: 'choice', text: choice.text, big: !!big };
    this.watchNumbers();
    if (big) this.emit('Remembered', { def, choice });
    this.emit('Chose', { def, conv, choice, big: !!big });             // (memory.js: a choice someone will remember)
  }

  // ---------------------------------------------------------------- random events (doc 02 B4.2)
  eventCandidates(force) {
    const me = this.hub.world.playerPosition(); const out = [];
    for (const m of this.order) {
      if (m.kind !== 'random_event' || !m.place) continue;
      if (this.passed(m.id) && !m.availability.repeatable) continue;
      const ig = this.st.events[m.id]; if (!force && typeof ig === 'number' && this.freeT - ig < 300 && ig <= this.freeT) continue;
      if (!this.requiresMet(m) || !this.hoursOk(m)) continue;
      if (m.availability.max_kings_men != null && this.hub.progress.kingsMen > m.availability.max_kings_men) continue;
      const p = this.g.location(m.place); if (!p) continue;
      const d = flatM(me, p);
      if (!force && d > Math.max(m.radius || 60, 60) + 220) continue;
      out.push({ m, d });
    }
    return out.sort((a, b) => a.d - b.d);
  }
  tickEvents(dt, force = false) {
    if (!this.eventsOn && !force) return;
    const g = this.g;
    if (this.live) {
      const L = this.live; L.age += dt;
      const p = g.location(L.m.place); const d = p ? flatM(this.hub.world.playerPosition(), p) : 1e9;
      if (d < 40) L.near = true;           // he came near enough to hear the call (doc 21 E4: only then is walking past a slight)
      if (!L.started && (d > Math.max(Math.max(L.m.radius || 60, 60) + 260, (L.d0 || 0) + 150) || L.age > 180)) this.ignoreEvent(L);
      return;
    }
    this.checkT += dt;
    if (!force && (this.checkT < 4 || this.freeT - this.lastEventT < 75 || this.freeT < 45)) return;
    if (!force && g.offers && !g.offers.may('event')) return;              // one clock for every offer (comings.js, doc 21 E3)
    this.checkT = 0;
    const list = this.eventCandidates(!!force); if (!list.length) return null;
    const pickOne = force && force.id ? list.find((x) => x.m.id === force.id) : list[0];
    if (!pickOne) return null;
    if (!force && Math.random() > Math.min(0.6, (pickOne.m.chance || 0.2) * 1.5)) return null;
    return this.spawnEvent(pickOne.m);
  }
  async spawnEvent(m) {
    const def = await this.load(m.id); if (!def || this.live || this.runner.busy) return null;
    const at = this.g.location(m.place);
    this.live = { id: m.id, m, age: 0, started: false, colour: m.colour || 'blue', d0: at ? flatM(this.hub.world.playerPosition(), at) : 0 };
    this.show([...this.shown, m.id]);
    this.emit('EventSpawned', { mission: m, colour: this.eventColour(m) });
    if (this.g.offers) this.g.offers.took('event');
    return m.id;
  }
  eventColour(m) { return m.colour === 'red' ? 'red' : m.colour === 'white' ? 'white' : 'blue'; }
  // walked past: a blue event (someone who needed help) costs a little Dharma and comes back later (GTA V)
  ignoreEvent(L) {
    this.live = null; this.lastEventT = this.freeT; this.st.events[L.id] = this.freeT; this.st.ignored++;
    this.shown.delete(L.id); delete this.g.triggers.missions[L.id]; this.g.hud.clearBlip('giver:' + L.id); this.g.triggers.available.delete(L.id);
    const colour = this.eventColour(L.m);
    if (colour === 'blue' && L.near) { this.lastReason = { kind: 'ignored', title: L.m.title }; this.g.progress.dharma = Math.max(-100, this.g.progress.dharma - 1); this.watchNumbers(); }
    this.emit('EventIgnored', { mission: L.m, colour });
  }

  // ---------------------------------------------------------------- travel ("skip the journey", doc 02 B11)
  // the next story mission, if it is far (or off the built land) from the player: where to go and how far
  travelOffer() {
    const nx = this.next(); if (!nx || !this.defs.has(nx.id) || !nx.place) return null;
    const p = this.g.location(nx.place); if (!p) return null;
    const d = flatM(this.hub.world.playerPosition(), p);
    const built = !!this.g.sys.builtTile(p);
    if (d < 350 && (built || d < 40)) return null;
    return { mission: nx, km: d / 1000, pos: p, built };
  }

  // ---------------------------------------------------------------- the ending (game.js asks after the last pass)
  takeEnding() {
    const id = this.hub.flags.get('ending');
    if (!id || !this.complete() || this.endingTaken === id) return null;
    this.endingTaken = id;
    const found = addEnding(id);
    noteReached(18);
    return { id, found };
  }
  // which ending is coming into view (the "Your path" page shows only an omen, not the name): the outcomes of the last
  // mission in their order, with the night's choice taken as mercy while it is not made yet (doc 02 B7)
  omen() {
    const p = this.g.progress; const night = this.hub.flags.get('ch17.night_choice');
    for (const e of this.data.endings || []) {
      if (!e.when) return e.id;
      const c = this.stubCtx({ id: 'omen', availability: {} });
      const save = night; if (night == null) this.hub.flags.set('ch17.night_choice', p.dharma >= 21 ? 'mercy' : 'stood_by');
      let ok = false; try { ok = evalCond(e.when, c); } finally { if (save == null) this.hub.flags.delete('ch17.night_choice'); }
      if (ok) return e.id;
    }
    return 'soldier';
  }

  // ---------------------------------------------------------------- chapter checkpoints (tests, the Chapters menu)
  // Everything before chapter n counted as done (each story mission passed and its flags set), the side and the Dharma
  // given; what a real play-through would have set on the way (other flags) stays unset.
  jumpToChapter(n, opts = {}) {
    const flags = this.hub.flags; const log = this.runner.log;
    for (const m of this.order) {
      if (m.chapter == null || m.chapter >= n || !CHAIN.has(m.kind)) continue;
      if (otherSide(m, opts.side)) continue;
      if (!log.isPassed(m.id)) log.markPassed(m.id, { jump: true });
      flags.set(m.id + '.done', true);
    }
    for (let k = 1; k < n; k++) flags.set(chapterFlag(k), true);
    if (opts.side) flags.set('dharma.side', opts.side);
    if (opts.dharma != null) this.g.progress.dharma = opts.dharma;
    for (const [k, v] of Object.entries(opts.flags || {})) flags.set(k, v);
    this.g.progress.chapter = this.chapterNow(); this.st.chapter = this.g.progress.chapter; noteReached(this.st.chapter);
    this.shownDharma = this.g.progress.dharma; this.shownStanding = { ...this.g.progress.standing };
    this.prefetch(); this.acc = 1;
    return this.g.progress.chapter;
  }
  // the chain inside a chapter: everything before mission `id` of its chapter counted as done
  jumpToMission(id, opts = {}) {
    const m = this.meta(id); if (!m) return false;
    this.jumpToChapter(m.chapter, opts);
    for (const x of this.order) {
      if (x.id === id) break;
      if (x.chapter !== m.chapter || !CHAIN.has(x.kind)) continue;
      if (otherSide(x, opts.side)) continue;
      if (!this.runner.log.isPassed(x.id)) this.runner.log.markPassed(x.id, { jump: true });
      this.hub.flags.set(x.id + '.done', true);
    }
    return this.requiresMet(m);
  }
}

// a mission of the other branch after chapter 10 (it waits for flag dharma.side to be the other side)
function otherSide(m, side) {
  if (!side) return false;
  const want = []; const walk = (c) => { if (!c) return; if (c.type === 'flag' && c.flag === 'dharma.side') want.push(c.equals); (c.of || []).forEach(walk); };
  (m.availability?.requires || []).forEach(walk);
  return want.length > 0 && !want.includes(side);
}
function pick(t) { return t ? { key: t.key || null, en: t.en || '', hi: t.hi || null } : null; }
