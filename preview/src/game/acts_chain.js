// Big missions (docs/design/26-big-missions.md, N1): several mission files, or several parts of one file, played as the
// acts of ONE mission.  A file says so with  big: { id, act, of, next, title, hook, acts }  (game/schema/mission.schema.json).
//   - A file is won and names a next one: no pass card and no ride back.  It gets dark, the next act's title stands there for
//     LEAST_S seconds while its ground is read, and it begins, with him at its place (his horse or chariot beside him).
//   - A stage of `acts` begins: the same title, inside the file.
//   - "Later" on the title: he is free where he stands.  The next act waits on the map; from there it goes on, not from act 1.
//   - After the last act comes one pass card for the whole: time, medals and earnings of all acts together (profile_ui.js).
// Every file keeps its own id, its own `.done` flag, its own record and its own checkpoints: a save knows them as before.
// What is here is only how one leads to the next, and it is kept in the save (campaign.js, `big`), so that a call, a reload
// or an empty battery between two acts comes back exactly there.  Nothing in here may leave him in the dark: whatever goes
// wrong with a next act ends in "Later", with its mark on the map.
import { estMinutes } from './mission_card.js';
import { missionHero, FIRST } from './heroes_rules.js';
import { darken } from './dark.js';
import { roomFor } from './set_down.js';
import { cpToJson, cpFromJson } from '../ui/saves.js';
import { horseBack } from '../ui/saves_safe.js';

export const LEAST_S = 3.2;       // the title stands at least so long (seconds of the clock)
const MOST_S = 25;                // the next act's file and ground: after this "Later"
const SET_S = 30;                 // the change itself: light again after this, whatever happened
const FAR_M = 40;                 // nearer than this he walks the last steps himself: he is not moved
const FREE_S = 0.6, IDLE_S = 1.5, GUARD_S = 8;

const W = {
  en: { act: 'Act {n} of {of}', acts: '{n} acts', later: 'Later', back: 'Stop here', waits: 'Act {n} waits on your map', first: 'First: {t}', min: 'min', sec: 's' },
  hi: { act: 'अंक {n} / {of}', acts: '{n} अंक', later: 'बाद में', back: 'यहीं रुकें', waits: 'अंक {n} नक्शे पर मिलेगा', first: 'पहले: {t}', min: 'मिनट', sec: 'से.' },
};
export const actWord = (lang, k, v = {}) => Object.entries(v).reduce((s, [a, b]) => s.replace(`{${a}}`, String(b)), (W[lang] || W.en)[k] || W.en[k] || k);
export const actTime = (lang, s) => { s = Math.max(0, Math.round(s || 0)); const m = Math.floor(s / 60); return m ? `${m} ${actWord(lang, 'min')} ${s % 60} ${actWord(lang, 'sec')}` : `${s} ${actWord(lang, 'sec')}`; };

// ---------------------------------------------------------------- what the files say (m: a mission file, or its line in ui_data.json)
export const bigOf = (m) => (m && m.big && typeof m.big === 'object' && m.big.id ? m.big : null);
export const nextIds = (b) => (!b || !b.next ? [] : Array.isArray(b.next) ? b.next : [b.next]);
const actsIn = (b) => (Array.isArray(b.acts) ? b.acts : []);
// the files of a big mission in the order of their acts; of two files for the same act (one for each side) the better one
export function filesOf(id, all, better = () => 0) {
  const at = new Map();
  for (const m of all) { const b = bigOf(m); if (!b || b.id !== id) continue; const was = at.get(b.act || 1); if (!was || better(m) > better(was)) at.set(b.act || 1, m); }
  return [...at.values()].sort((a, b) => (a.big.act || 1) - (b.big.act || 1));
}
// the Journey's rows: the files of a big mission stand under its name as one (rows: { id, m, state, got, max, jump })
export function bigRows(list) {
  const out = [], at = new Map();
  for (const x of list) {
    const b = bigOf(x.m); if (!b) { out.push(x); continue; }
    let r = at.get(b.id); if (!r) { r = { id: b.id, big: b, title: b.title, parts: [] }; at.set(b.id, r); out.push(r); }
    r.parts.push(x);
  }
  for (const r of at.values()) {
    r.parts.sort((a, b) => (a.m.big.act || 1) - (b.m.big.act || 1)); const s = r.parts.map((p) => p.state), all = s.every((x) => x === 'done');
    r.state = all ? 'done' : s.includes('now') ? 'now' : s.includes('open') ? 'open' : s.includes('done') ? 'open' : 'locked';
    r.got = r.parts.reduce((n, p) => n + p.got, 0); r.max = r.parts.reduce((n, p) => n + p.max, 0); r.jump = r.parts.some((p) => p.jump);
    r.whole = all && !r.jump && r.parts.every((p) => p.m.replay);          // (the whole can be played again as one)
  }
  return out;
}

// the start card (mission_card.js): the big mission's name, which act, one line, how long from here to its end
let known = () => [];          // the mission files read so far (the running game's)
export function bigCard(def, text, lang) {
  const b = bigOf(def); if (!b) return null;
  const files = filesOf(b.id, known(b)).filter((m) => (m.big.act || 1) >= b.act), min = (files.length ? files : [def]).reduce((n, m) => n + (m.stages ? estMinutes(m) : 10), 0);
  return { title: text(b.title), line: b.act > 1 ? `${actWord(lang, 'act', { n: b.act, of: b.of })} · ${text(def.title)}` : b.hook ? text(b.hook) : '', acts: b.act > 1 ? '' : actWord(lang, 'acts', { n: b.of }), min, act: b.act, of: b.of };
}

const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const within = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), sleep(ms)]);
const NUM = ['money', 'dharma', 'xp'];

export class ActsChain {
  // st: { id, phase: run | between | later | done, next, cur: { id, had, at, d0 }, recs: { file: { s, medals, had, d } }, held }
  //   run      an act is on;   between  the act before is won, the next has not begun;   later  he said so (or it could not begin)
  //   held     the start of an act inside a file: { id, stage, cp, km, z, yaw, s, hour }: from there it goes on, not from the file's start
  constructor(g) {
    this.g = g; this.st = null; this.flow = null; this.log = []; this.quiet = null; this.idleT = 0; this.last = 0; this.waitT = 0; this.side = null;
    // (a browser driven by a test plays each file for itself, as before, unless it asks for the acts: ?acts=1)
    this.off = typeof navigator !== 'undefined' && !!navigator.webdriver && !(g.params && g.params.get && g.params.get('acts') === '1');
    known = (b) => { const m = g.runner.missions; return g.campaign ? g.campaign.order.filter((x) => bigOf(x) && x.big.id === b.id).map((x) => m[x.id] || x) : Object.values(m); };
    const hub = g.hub, dark = hub.dark; hub.dark = (dt) => { const d = dark ? dark(dt) : false; return d || !!this.flow; };          // (nothing of the story runs under the title)
    if (g.inputLocked) { const locked = g.inputLocked.bind(g); g.inputLocked = () => !!this.flow || locked(); }
    const b = g.bus;
    b.on('MissionStarted', (e) => this.started(e.missionId)); b.on('MissionRetry', (e) => { this.quiet = e.stageId; }); b.on('StageStarted', (e) => this.stage(e.stageId));
    b.on('MissionPassed', (e) => this.passed(e)); b.on('MissionEnded', (e) => { if (!e.passed) this.left(e.missionId); });
  }
  get ui() { const h = this.g.c && this.g.c.heroControls; return (h && h.c && h.c.ui) || null; }
  get medals() { const u = this.ui; return (u && u.medals) || null; }
  get rp() { const m = this.medals; return (m && m.rp) || null; }          // (played again: medals_ui.js)
  get cam() { return this.g.campaign; }
  get lang() { return this.g.hud.lang || 'en'; }
  w(k, v) { return actWord(this.lang, k, v); }
  meta(id) { return (this.cam && this.cam.meta(id)) || this.g.runner.missions[id] || null; }
  note(k, more) { this.log.push({ k, ...more }); if (this.log.length > 60) this.log.shift(); try { this.g.hub.log(`acts: ${k} ${more ? JSON.stringify(more) : ''}`); } catch { /* no log */ } }
  busy() { return !!this.flow || (!this.off && !!this.st && this.st.phase === 'between'); }
  // one act alone: a replay of one file (not of the whole)
  alone() { const r = this.rp; return this.off || !!(r && !r.files); }

  // ---------------------------------------------------------------- kept in the save
  toJson() { return this.st && !this.off ? JSON.parse(JSON.stringify(this.st)) : null; }
  fromJson(j) {
    this.reset(); if (this.off || !j || typeof j !== 'object' || typeof j.id !== 'string' || !['run', 'between', 'later', 'done'].includes(j.phase)) return;
    const ok = (id) => typeof id === 'string' && !!this.meta(id) && bigOf(this.meta(id)) && this.meta(id).big.id === j.id;
    const st = { id: j.id, phase: j.phase, next: ok(j.next) ? j.next : null, cur: j.cur && ok(j.cur.id) ? j.cur : null, recs: {}, held: j.held && ok(j.held.id) && j.held.cp ? j.held : null };
    for (const [id, r] of Object.entries(j.recs || {})) if (ok(id) && r && typeof r === 'object') st.recs[id] = r;
    if (st.phase === 'between' && !st.next) st.phase = 'done';          // (the next act is no longer there: the campaign's own chain goes on)
    this.st = st; if (st.phase === 'later' && st.next && this.cam) this.cam.prefer = st.next;
  }
  reset() { this.close(); this.st = null; this.quiet = null; this.idleT = this.waitT = 0; this.side = null; }

  // ---------------------------------------------------------------- the runner's events
  // what he owns now, he and the two others together (an act may be another hero's)
  sum() {
    const g = this.g, o = Object.values((g.heroes && g.heroes.recs) || {}), p = g.progress || {};
    return Object.fromEntries(NUM.map((k) => [k, (k === 'money' ? g.money : p[k]) || 0]).map(([k, v]) => [k, v + o.reduce((n, r) => n + (Number(r && r[k]) || 0), 0)]));
  }
  started(id) {
    const g = this.g, def = g.runner.missions[id], b = bigOf(def); this.quiet = null; this.idleT = 0; if (!b || this.alone()) return;
    let st = this.st; const f = this.flow;
    if (st && st.id === b.id && st.phase === 'run' && st.cur && st.cur.id === id) { this.note('goes on', { id }); return; }          // (a save is put back)
    const held = f && f.held;
    if (!st || st.id !== b.id || (b.act === 1 && !held)) { st = this.st = { id: b.id, phase: 'run', next: null, cur: null, recs: {}, held: null }; this.side = null; }
    // the acts before this one that he won some other time (or before there were acts): their record as the log has it
    const all = this.cam ? this.cam.order : Object.values(g.runner.missions);
    for (const m of filesOf(b.id, all, (x) => (g.runner.log.isPassed(x.id) ? 1 : 0))) {
      if (m.big.act >= b.act || st.recs[m.id]) continue; const r = g.runner.log.passed.get(m.id); if (!r) continue;
      st.recs[m.id] = { s: r.seconds || r.best_s || 0, medals: r.last || r.medals || [], had: r.medals || [], d: null };
    }
    const had = g.medalsAtStart && g.medalsAtStart.id === id ? g.medalsAtStart.medals : ((g.runner.log.passed.get(id) || {}).medals || []);
    Object.assign(st, { phase: 'run', next: null, cur: { id, had: held ? held.had || had : [...had], at: null, d0: held ? held.d || null : null }, held: held || null }); delete st.recs[id];
    if (!this.side && this.cam) this.side = [...this.cam.sideMet()];
    if (f && g.hud.card) { g.hud.card.classList.remove('on'); g.hud.cardLeft = 0; }          // (the title said it)
    this.note('begins', { id, act: b.act });
  }
  stage(id) {
    const g = this.g, r = g.runner, c = r.ctx, st = this.st, quiet = this.quiet === id; this.quiet = null;
    const b = c && bigOf(c.def); if (!b || !st || st.id !== b.id || !st.cur || st.cur.id !== c.def.id || this.alone()) return;
    if (!st.cur.at) st.cur.at = this.sum();
    const k = actsIn(b).findIndex((a) => a.stage === id);
    if (k < 0 || !r.cp || r.cp.stageId !== id) { if (quiet && st.held && !(this.flow && this.flow.held)) this.fromHere(st.held); return; }
    // from here on this act is what "From start" and "Quit" go back to, not the file's first act
    r.startCp = r.cp;
    if (st.held && st.held.stage === id) return;          // (tried again, or a save put back: no second title)
    const p = g.f0ToKm(g.heroF0()), at = this.sum(), was = st.cur;
    st.held = { id: c.def.id, stage: id, cp: cpToJson(r.cp), km: { x: p.x, y: p.y }, z: g.state.pos.y, yaw: g.state.yaw, s: c.elapsed, hour: g.hour, had: was.had, d: Object.fromEntries(NUM.map((n) => [n, at[n] - was.at[n] + ((was.d0 && was.d0[n]) || 0)])) };
    if (!quiet) this.begin({ kind: 'stage', ctx: c, n: b.act + k + 1, of: b.of, title: actsIn(b)[k].title, big: b.title });
  }
  // a save made in the middle of an act inside a file: "From start" and "Quit" mean this act
  fromHere(h) { const r = this.g.runner; if (r.startCp && r.ctx && h.id === r.ctx.def.id && r.startCp.stageId === r.ctx.def.start_stage) { const cp = cpFromJson(h.cp); if (this.has(r.ctx.def, cp)) r.startCp = this.own(cp); } }
  has(def, cp) { return !!cp && (def.stages || []).some((s) => s.id === cp.stageId); }
  // an old checkpoint as if it were taken now: what he owns today stays his, the mission's things come back
  own(cp, items = this.g.items) {
    const g = this.g, H = g.heroes; cp.nishka = g.money; cp.items = new Map([...(cp.items || [])].map(([i, n]) => [i, Math.max(n, items.get(i) || 0)]));
    if (H) Object.assign(cp, { hero: H.active, switches: H.switches, rec: H.take(), others: JSON.parse(JSON.stringify(H.recs)) });
    return cp;
  }
  passed(e) {
    const g = this.g, def = g.runner.missions[e.missionId], b = bigOf(def), st = this.st; if (!b || !st || this.alone() || !st.cur || st.cur.id !== def.id) return;
    const c = st.cur, now = this.sum(), at = c.at || now, r = e.result || {};
    st.recs[def.id] = { s: r.seconds || 0, medals: [...(r.medals || [])], had: [...(c.had || [])], d: Object.fromEntries(NUM.map((k) => [k, now[k] - at[k] + ((c.d0 && c.d0[k]) || 0)])) };
    const next = this.nextOf(def); Object.assign(st, { cur: null, held: null, next, phase: next ? 'between' : 'done' }); this.idleT = this.waitT = 0;
    this.note('won', { id: def.id, next });
  }
  // the file after this one: of several the one that is open (the side, a choice); none that he has won already
  nextOf(def) {
    const rp = this.rp, cam = this.cam, ids = nextIds(bigOf(def)).filter((id) => this.meta(id) && (rp ? rp.files.includes(id) : !this.g.runner.log.isPassed(id)));
    return ids.find((id) => !cam || cam.requiresMet(this.meta(id))) || ids[0] || null;
  }
  // an act is left before its end (Quit on the fail card)
  left(id) {
    const st = this.st, b = bigOf(this.meta(id)); if (!st || !b || st.id !== b.id || !st.cur || st.cur.id !== id) return;
    this.close(); if (b.act === 1 && !st.held && !Object.keys(st.recs).length) { this.st = null; return; }          // (the first act: nothing of it is done)
    Object.assign(st, { phase: 'later', next: id, cur: null }); if (this.cam) { this.cam.prefer = id; this.cam.acc = 1; } this.note('left', { id });
  }

  // ---------------------------------------------------------------- once a frame (game.update): true while the pass card must not come
  tick() {
    const g = this.g, st = this.st, now = performance.now(), dt = Math.min(0.5, (now - (this.last || now)) / 1000); this.last = now;
    if (this.flow) { try { this.step(now, dt); } catch (e) { this.note('fault', { why: String(e && e.message) }); this.later('fault'); } return true; }
    if (!st || this.off) return false; const D = g.runner.dialogue;
    if (st.phase === 'between') {
      if (g.passResult) { if (!D.current && !D.queue.length) { g.passResult = null; if (this.medals) this.medals.awaitCard = null; this.go(); } return true; }          // (after the last words, where the card would come)
      this.idleT = this.free() ? this.idleT + dt : 0; if (this.idleT > FREE_S) this.go(); return false;          // (a save made between the acts)
    }
    // a save whose act is not there any more, or an act that ended some other way: it waits on the map
    if (st.phase === 'run' && !g.runner.busy) { this.idleT = this.free() ? this.idleT + dt : 0; if (this.idleT > IDLE_S && st.cur) { this.idleT = 0; this.left(st.cur.id); } }
    return false;
  }
  free() { const g = this.g, u = this.ui; return !g.runner.busy && !g.passResult && !g.passShown && !g.failInfo && !g.cine && !g.choice && !g.coldOpen && !g.endingRunning && !g.runner.dialogue.current && (!u || (u.mode === 'play' && !u.restoring)); }
  // the safety net (progress.js, once a second of free play): between two acts for long, or the act that waits was won
  guard(s) {
    const st = this.st; if (!st || this.off || this.flow) return;
    if (st.phase === 'between' && this.free()) { this.waitT += s; if (this.waitT > GUARD_S) { this.waitT = 0; this.later('guard'); } } else this.waitT = 0;
    if (st.phase === 'later' && st.next && this.g.runner.log.isPassed(st.next)) this.st = null;
  }

  // ---------------------------------------------------------------- the next act
  go() {
    const g = this.g, st = this.st, id = st.next, m = this.meta(id); this.idleT = 0; if (!m) { st.phase = 'done'; return; }
    const b = bigOf(m); if (!this.rp && this.cam && !this.cam.requiresMet(m)) return this.later('not open');
    this.begin({ kind: 'next', id, n: b.act, of: b.of, title: m.title, big: b.title, who: b.who, ready: false }); this.read(this.flow, m);
  }
  // from the map (campaign.js accept): an act inside a file goes on where it began
  take(def) {
    const st = this.st, h = st && st.held; if (this.off || this.flow || !h || st.phase !== 'later' || h.id !== def.id || this.rp) return false;
    const b = bigOf(def), k = actsIn(b).findIndex((a) => a.stage === h.stage); if (k < 0 || !this.has(def, h.cp)) { st.held = null; return false; }          // (that act is no longer there: the file from its start)
    this.begin({ kind: 'held', id: def.id, held: h, n: b.act + k + 1, of: b.of, title: actsIn(b)[k].title, big: b.title, ready: false }); this.read(this.flow, def); return true;
  }
  begin(f) {
    this.close(); const g = this.g; Object.assign(f, { t0: performance.now(), step: 'title', pad: true }); this.flow = f; g.passShown = false; darken(g, 'acts', true);
    if (g.hud.choices && !g.choice) g.hud.choices(null); if (this.medals && this.medals.hideNext) { this.medals.hideNext(); this.medals.pending = null; }
    this.show(f); this.note('title', { kind: f.kind, act: f.n });
  }
  // its file and its ground, while the title stands
  async read(f, m) {
    const g = this.g, H = g.heroes;
    try {
      let def = this.cam ? null : g.runner.missions[f.id];
      for (let i = 0; i < 8 && !def && this.flow === f; i++) { def = await this.cam.load(f.id); if (!def) await sleep(1500); }
      if (!def || this.flow !== f) { f.bad = !def; return; } f.def = def;
      const who = f.held && f.held.cp.hero ? f.held.cp.hero : missionHero(def, H ? H.active : FIRST); if (H && H.prepare && who !== H.active) H.prepare(who);
      const at = f.held ? f.held.km : g.location(def.trigger?.location ?? def.giver?.location), u = this.ui; f.km = at || null;
      if (at && u && u.c && u.c.loadAroundKm && !g.world.tileAt(at.x, at.y)) await within(u.c.loadAroundKm(at.x, at.y), 12000);
      f.ready = true;
    } catch (e) { f.bad = true; this.note('not read', { why: String(e && e.message) }); }
  }
  step(now, dt) {
    const g = this.g, f = this.flow, t = (now - f.t0) / 1000, r = g.runner; this.pad(f);
    if (this.flow !== f) return;
    if (f.kind === 'stage') { if (r.ctx) r.ctx.elapsed = Math.max(0, r.ctx.elapsed - dt); if (r.ctx !== f.ctx || r.state !== 'stage' || t >= LEAST_S) this.close(); return; }          // (the title's seconds are not his)
    if (f.step === 'title') {
      if (f.bad || t > MOST_S) return this.later('not read');
      if (t >= LEAST_S && f.ready) { f.step = 'set'; f.t1 = now; if (f.el) f.el.classList.add('go'); this.set(f).then(() => { f.done = true; }, (e) => { f.done = true; this.note('not begun', { why: String(e && e.message) }); }); }
      return;
    }
    if (r.ctx) r.ctx.elapsed = Math.max(0, r.ctx.elapsed - dt);          // (nor are those in which his body and the ground come)
    if (f.done || (now - f.t1) / 1000 > SET_S) { if (r.busy) this.close(); else this.later('not begun'); }
  }
  // in the dark: who plays it, at its place, what he rode beside him, and it begins
  async set(f) {
    const g = this.g, H = g.heroes, def = f.def, h = f.held, fly = H && H.noFlight, live = () => this.flow === f;
    const m = g.c.heroControls && g.c.heroControls.mount, car = m && m.chariot && (m.driving || m.chariot.pos.distanceTo(g.state.pos) < 60) ? m.chariot : null; if (m && m.riding) m.dismount(true); if (m && m.driving) m.leaveChariot();
    if (H) H.noFlight = true;
    try {
      const to = this.placeOf(f), who = h && h.cp.hero ? h.cp.hero : missionHero(def, H ? H.active : FIRST);
      if (H && who !== H.active) await within(H.change(who, { why: 'act', place: to || undefined }), 20000);
      else if (to) { const put = () => g.placeHero(g.onGround(to.pos.clone()), to.yaw); put(); if (H) { const k = g.f0ToKm(to.pos); await within(H.ground(k.x, k.y), 16000); } if (live()) { const p = this.placeOf(f, true); if (p) g.placeHero(g.onGround(p.pos), p.yaw); } }
      if (!live()) return;
      if (to) { horseBack(g, 12); if (car && m.chariot === car) this.carHere(car); }
      const items = new Map(g.items); g.def = def; if (!g.triggers.accept(def.id)) throw new Error('not taken');
      if (h) this.goOn(def, h, items);
      if (H && H.settle) await within(H.settle(), 8000);
      await sleep(250);
    } finally { if (H) H.noFlight = fly; }
  }
  // where he stands as it begins (frame 0), or null: he is there already.  A few steps before its giver, or where the act was left
  placeOf(f, again = false) {
    const g = this.g, h = f.held; if (h) { const p = g.kmToF0(h.km); p.y = h.z - (g.root ? g.root.position.y : 0); return { pos: p, yaw: h.yaw }; }
    const at = g.location(f.def.trigger?.location ?? f.def.giver?.location) || f.km; if (!at) return null;
    const L = g.kmToF0(at), me = g.heroF0(); if (!again && flatD(L, me) <= FAR_M) return null;
    const d = me.clone().sub(L).setY(0); if (d.lengthSq() < 1 || again) d.set(Math.sin(g.state.yaw + Math.PI), 0, Math.cos(g.state.yaw + Math.PI)); d.normalize();
    const p = g.free(L.clone().addScaledVector(d, 2.2), 6, 0.4); return { pos: p, yaw: Math.atan2(L.x - p.x, L.z - p.z) };
  }
  // his chariot stands near by, where there is room for the team and a way round it
  carHere(c) {
    const g = this.g, me = g.heroF0(), y0 = g.state.yaw;
    for (const r of [7, 11, 16, 22]) for (let k = 0; k < 12; k++) {
      const a = y0 + Math.PI / 2 + k * Math.PI / 6, p = g.onGround(me.clone().add({ x: Math.sin(a) * r, y: 0, z: Math.cos(a) * r }));
      for (const yaw of [y0, y0 + Math.PI / 2]) if (roomFor(g, p, yaw, 'stood')) { const s = g.sceneOf(p); c.pos.copy(s); c.yaw = yaw; c.speed = 0; c.state = 'waiting'; c.C.g.position.copy(s); c.C.g.rotation.y = yaw; return true; }
    }
    return false;
  }
  // the mission has begun at its first stage: on to the act he had come to, as a save goes on (session.js restore)
  goOn(def, h, items) {
    const g = this.g, r = g.runner, cp = cpFromJson(h.cp); if (!r.ctx || !this.has(def, cp)) return;
    if (g.endCine) g.endCine(true); const mine = this.own(cp, items); const pos = g.kmToF0(h.km); pos.y = h.z - (g.root ? g.root.position.y : 0);
    g.cpHero = { stage: cp.stageId, pos, yaw: h.yaw }; r.restoreTo(mine); g.bus.emit('MissionRetry', { missionId: def.id, stageId: cp.stageId }); r.enterStage(cp.stageId);
    if (r.ctx) r.ctx.elapsed = h.s || 0; if (typeof h.hour === 'number') g.setHour(h.hour);
  }
  // he stops here (his own wish), or the next act could not begin: free play, its mark on the map
  later(why = 'asked') {
    const g = this.g, st = this.st, f = this.flow; if (!st) { this.close(); return; }
    if (f && f.kind === 'stage' && g.runner.busy) { this.close(); if (this.rp) { this.medals.finish(); return; } const n = f.n; g.runner.quit(); this.say(n); this.note('later', { why, act: n }); this.kept(); return; }
    if (this.rp) { this.close(); this.medals.finish(); return; }
    const id = (f && f.id) || st.next, m = this.meta(id); this.close(); Object.assign(st, { phase: 'later', next: id || null, cur: null }); g.passShown = false; g.passResult = null;
    if (this.cam) { this.cam.prefer = id; this.cam.acc = 1; if (g.triggers) g.triggers.acc = 1; }
    const b = bigOf(m), first = why === 'not open' && this.cam ? this.cam.next() : null; if (b) this.say(f && f.held ? f.n : b.act, first && first.id !== id ? first : null);
    this.note('later', { why, id }); this.kept();
  }
  say(n, first) { const g = this.g; if (g.hud.toast) g.hud.toast(first ? this.w('first', { t: g.text(first.title) }) : this.w('waits', { n }), 5); }
  kept() { const u = this.ui; if (!u) return; try { u.autosave(); if (u.medals) u.medals.want('pass'); } catch { /* a test page */ } }

  // ---------------------------------------------------------------- the title
  show(f) {
    if (typeof document === 'undefined' || !document.body) return; css(); const g = this.g, e = document.createElement('div'); e.className = 'ac' + (this.lang === 'hi' ? ' hi' : ''); e.dataset.ui = 'act_title'; e.dataset.act = f.n;
    const add = (tag, text, ui, box = e) => { const x = document.createElement(tag); x.textContent = text; if (ui) x.dataset.ui = ui; box.appendChild(x); return x; };
    const box = add('div', ''); add('small', g.text(f.big), 'act_big', box); add('em', this.w('act', { n: f.n, of: f.of }), 'act_n', box); add('h1', g.text(f.title), 'act_name', box); if (f.who) add('small', g.text(f.who), 'act_who', box);          // (another hero from here on: who, where, when)
    const b = add('button', this.w(this.rp ? 'back' : 'later'), 'act_later'); b.type = 'button'; b.disabled = true; setTimeout(() => { b.disabled = false; }, 400);          // (a thumb that still taps the last blow stops nothing)
    const ask = (ev) => { ev.stopPropagation(); if (this.flow === f && f.step === 'title') this.later(); };
    b.addEventListener('pointerdown', (ev) => ev.stopPropagation()); b.addEventListener('click', ask);
    f.key = (ev) => { if (ev.code === 'KeyL' && !b.disabled) { ev.preventDefault(); ask(ev); } }; if (typeof addEventListener === 'function') addEventListener('keydown', f.key, true);
    f.el = e; document.body.appendChild(e); document.body.classList.add('acts-on');
  }
  // the pad's B or Circle: Later (a new press, not one that is still held)
  pad(f) {
    let on = false; try { for (const p of (navigator.getGamepads && navigator.getGamepads()) || []) if (p && p.buttons[1] && p.buttons[1].pressed) on = true; } catch { /* no pad */ }
    if (on && !f.pad && f.step === 'title' && performance.now() - f.t0 > 400) { this.later(); return; } f.pad = on;
  }
  close() {
    const f = this.flow; if (!f) return; this.flow = null; if (f.key && typeof removeEventListener === 'function') removeEventListener('keydown', f.key, true);
    if (f.el) { f.el.classList.add('out'); const e = f.el; setTimeout(() => e.remove(), 350); } if (typeof document !== 'undefined' && document.body) document.body.classList.remove('acts-on');
    darken(this.g, 'acts', false);
  }

  // ---------------------------------------------------------------- the pass card of the whole (profile_ui.js), or null: an ordinary one
  whole(def) {
    const b = bigOf(def), st = this.st; if (!b || !st || st.id !== b.id || this.alone() || !st.recs[def.id]) return null;
    const m = this.g.runner.missions, files = filesOf(b.id, Object.keys(st.recs).map((id) => (m[id] ? m[id] : this.meta(id))).filter(Boolean), (x) => (st.recs[x.id].d ? 1 : 0)), R = files.map((x) => st.recs[x.id]);
    const d = Object.fromEntries(NUM.map((k) => [k, R.reduce((n, r) => n + ((r.d && r.d[k]) || 0), 0)]));
    return { id: b.id, title: b.title, of: b.of, files: files.map((x) => ({ id: x.id, act: x.big.act, def: x, rec: st.recs[x.id] })), s: R.reduce((n, r) => n + (r.s || 0), 0), d, side: this.side, ids: files.map((x) => x.id) };
  }

  testApi() {
    const t = this;
    return { state: () => (t.st ? JSON.parse(JSON.stringify(t.st)) : null), flow: () => (t.flow ? { kind: t.flow.kind, step: t.flow.step, act: t.flow.n, id: t.flow.id || null } : null), log: () => t.log.slice(), later: () => t.later(), busy: () => t.busy(), off: () => t.off, on: (v) => { t.off = !v; },
      card: (id) => { const d = t.g.runner.missions[id]; return d ? bigCard(d, (x) => t.g.text(x), t.lang) : null; } };
  }
}

let cssDone = false;
function css() {
  if (cssDone) return; cssDone = true; const s = document.createElement('style'); s.id = 'acts-css';
  s.textContent = `
  .ac { position: fixed; inset: 0; z-index: 5; display: flex; align-items: center; justify-content: center; background: #050302; color: #f3e7cb; font-family: var(--sans); animation: acin 0.35s; pointer-events: auto; user-select: none; -webkit-user-select: none; }
  .ac.out { opacity: 0; transition: opacity 0.3s; pointer-events: none; }
  @keyframes acin { from { opacity: 0; } }
  .ac > div { text-align: center; padding: 0 24px; max-width: 86vw; }
  .ac small { display: block; font-size: 14px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--u-gold2, #f3d08a); }
  .ac em { display: block; margin-top: 14px; font: 600 15px/1.2 var(--sans); font-style: normal; color: #cdbb95; }
  .ac small[data-ui=act_who] { margin: 10px auto 0; max-width: 34em; font-size: 17px; line-height: 1.4; letter-spacing: 0; text-transform: none; color: #f1e3c4; }
  .ac h1 { margin: 6px 0 0; font: 400 clamp(30px, 6vw, 46px)/1.15 var(--disp); }
  .ac.hi small { letter-spacing: 0.03em; font-size: 16px; } .ac.hi, .ac.hi h1, .ac.hi em { font-family: var(--deva); } .ac.hi h1 { font-weight: 600; }
  .ac button { position: absolute; right: max(18px, env(safe-area-inset-right)); bottom: max(16px, env(safe-area-inset-bottom)); min-width: 112px; min-height: 52px; padding: 0 22px; border: 1px solid rgba(217, 164, 65, 0.55); border-radius: 8px; background: rgba(224, 173, 79, 0.1); color: #f3e7cb; font: 600 17px/1 var(--sans); cursor: pointer; transition: opacity 0.3s; }
  .ac.hi button { font-family: var(--deva); } .ac button:disabled { opacity: 0.45; } .ac.go button { visibility: hidden; }
  body.acts-on :is(#hero-ui, #hs-ui, .ui-pausebtn, #minimap, #labels, #game-ui .g-top, #game-ui .g-next, #game-ui .g-feed) { visibility: hidden; }`;
  document.head.appendChild(s);
}
