// The story never stalls (the owner: "sometimes after a mission completes it is stuck and does not progress").
// A watchdog over the campaign (campaign.js), run once a second of free play from game.step:
//   1. nothing to do: no story mission is open while the story is not finished.  The usual cause is a flag a later
//      mission waits for that was never set: "Skip this part" after two fails skipped the stage whose answer sets it
//      (ch12's plan of the herds, ch13's escort), or a mission file changed.  After STALL_S seconds the guard finds the
//      first story mission whose missing conditions are flags a mission the player HAS passed sets (ui_data.json
//      `sets`, make_data.mjs), sets them to the value that mission gives first, and the campaign offers it;
//   2. the next mission is open but not offered: its file not fetched, not shown, no blip on the map, or a blip with
//      no place: each is put right (the blip at the mission's place);
//   3. standing in the next mission's start circle when it opens (the next mission at the same giver, a save loaded
//      at its place): the campaign waited for a step out of it, and the player saw a marker under his feet and no
//      Start.  After 2 s of free play there the offer comes;
//   4. a screen left behind: the pass card waiting for talk whose speaker walked away (the card never came: no
//      teaser, no Next card), a fail card or answers with no mission, a cutscene camera with no words, a journey cut
//      that never ended.  Each is cleared after a few seconds.
// What it did is kept in `log` (test_progress.mjs, the debug page) and written to the game's log.
import { evalCond } from './mission.js';
import { CHAIN, chapterFlag } from './campaign.js';
import { syncLevel } from './progress_ui.js';

const STALL_S = 6;           // seconds with no story mission open before the repair
const INSIDE_S = 2;          // seconds standing in the next mission's circle before it is offered
const STUCK_S = 4;           // seconds a screen may be left behind with nothing under it

export class ProgressGuard {
  constructor(g) {
    this.g = g; this.acc = 0; this.noneT = 0; this.insideT = 0; this.log = [];
    this.t = { passWait: 0, failIdle: 0, choiceIdle: 0, cineIdle: 0, travel: 0, blip: 0 };
  }
  get cam() { return this.g.campaign; }
  note(kind, info) {
    const e = { kind, ...info, at: Math.round((this.g.campaign ? this.g.campaign.freeT : 0) * 10) / 10 };
    this.log.push(e); if (this.log.length > 60) this.log.shift();
    try { this.g.hub.log(`progress: ${kind} ${JSON.stringify(info)}`); } catch { /* no log */ }
    return e;
  }
  // free play: no mission, no card, no ending, no cold open
  free() {
    const g = this.g;
    return !g.runner.busy && !g.passResult && !g.passShown && !g.failInfo && !g.endingRunning && !g.coldOpen && !g.cine && !g.choice && !(g.acts && g.acts.flow);
  }

  tick(dt) {
    const g = this.g, cam = this.cam; if (!cam) return;
    this.screens(dt);
    this.acc += dt; if (this.acc < 1) return; const step = this.acc; this.acc = 0;
    const lv = syncLevel(g); if (lv) this.note('level', lv);           // the level and rank follow the XP
    if (g.acts) g.acts.guard(step);           // the next act of a big mission did not come: it waits on the map (acts_chain.js)
    if (cam.complete() || g.endingRunning || g.runner.busy) { this.noneT = 0; this.insideT = 0; return; }
    if (!this.free()) { this.insideT = 0; return; }
    const nx = cam.next();
    if (!nx) {
      this.noneT += step;
      if (this.noneT >= STALL_S) { this.noneT = 0; this.repair(); }
      return;
    }
    this.noneT = 0;
    this.offer(nx, step);
  }

  // ---------------------------------------------------------------- 2 and 3: the next mission is really offered
  offer(nx, step) {
    const g = this.g, cam = this.cam, tm = g.triggers;
    const def = cam.defs.get(nx.id);
    if (!def) { cam.load(nx.id); this.t.blip += step; if (this.t.blip > 10) { this.t.blip = 0; this.note('load_again', { mission: nx.id }); } return; }
    if (!cam.shown.has(nx.id) || !tm.missions[nx.id]) {
      this.t.blip += step;
      if (this.t.blip >= 2) { this.t.blip = 0; cam.show([...cam.openChain().map((m) => m.id), ...cam.openSide().map((m) => m.id)]); this.note('shown', { mission: nx.id }); }
      return;
    }
    const bid = 'giver:' + nx.id;
    if (tm.available.has(nx.id) && !g.hud.blips.has(bid)) {
      // the place did not resolve when it was first shown: the blip at the mission's place (or its giver's)
      const place = tm.place(def);
      const p = tm.ctxFor(def).resolveLocation(place) || g.location(nx.place || place);
      if (p) { g.hud.setBlip(bid, { pos: p, kind: cam.blipKind(def), letter: def.giver?.blip?.letter, color: def.giver?.blip?.color, missionId: def.id, location: place }); this.note('blip', { mission: nx.id }); }
    }
    this.t.blip = 0;
    // standing in its circle since it opened: offered after a moment of free play (never one that starts by itself)
    if (tm.declined.has(nx.id) && tm.offered !== nx.id && def.trigger?.ask_to_start !== false) {
      const d = tm.ctxFor(def).playerDistanceTo(tm.place(def));
      if (d !== null && d <= cam.startRadius(def)) {
        this.insideT += step;
        if (this.insideT >= INSIDE_S) { tm.declined.delete(nx.id); tm.acc = 1; this.insideT = 0; this.note('offer_inside', { mission: nx.id }); }
      } else this.insideT = 0;
    } else this.insideT = 0;
  }

  // ---------------------------------------------------------------- 1: nothing open: set what a passed mission sets
  // the flags that would make `cond` true, each set by a mission already passed; null when that cannot be
  fix(cond, ctx, want) {
    if (!cond || evalCond(cond, ctx)) return [];
    if (cond.type === 'all') { const out = []; for (const c of cond.of || []) { const f = this.fix(c, ctx, want); if (!f) return null; out.push(...f); } return out; }
    if (cond.type === 'any') { for (const c of cond.of || []) { const f = this.fix(c, ctx, want); if (f) return f; } return null; }
    if (cond.type !== 'flag') return null;
    if (this.g.flags.get(cond.flag) != null) return null;          // only a flag never set: an answer given is never changed
    const cam = this.cam; const log = this.g.runner.log;
    for (const m of cam.order) {
      if (!log.isPassed(m.id)) continue;
      for (const [k, v] of m.sets || []) {
        if (k !== cond.flag) continue;
        const ok = cond.equals === undefined ? !!v : v === cond.equals;
        if (ok) return [[k, v, m.id]];
      }
    }
    return null;
  }
  repair() {
    const g = this.g, cam = this.cam; const ch = cam.chapterNow(); const side = g.flags.get('dharma.side');
    // the chapter of now first; never a mission of a chapter that is over (an old prep of another plan)
    const list = [...cam.order.filter((m) => m.chapter === ch), ...cam.order.filter((m) => m.chapter !== ch && (m.chapter == null || m.chapter < ch) && !g.flags.get(chapterFlag(m.chapter)))];
    for (const m of list) {
      if (!CHAIN.has(m.kind) || cam.passed(m.id)) continue;
      if (side && sideGate(m) && sideGate(m) !== side) continue;
      const ctx = cam.stubCtx(m); const flags = [];
      let ok = true;
      for (const r of m.availability?.requires || []) { const f = this.fix(r, ctx, m); if (!f) { ok = false; break; } flags.push(...f); }
      if (!ok || !flags.length) continue;
      for (const [k, v] of flags) g.flags.set(k, v);
      cam.acc = 1; g.triggers.acc = 1;
      return this.note('repaired', { mission: m.id, chapter: ch, flags: flags.map(([k, v, by]) => ({ flag: k, value: v, by })) });
    }
    return this.note('stalled', { chapter: ch, why: 'no story mission can be opened' });
  }

  // ---------------------------------------------------------------- 4: screens left behind
  screens(dt) {
    const g = this.g, r = g.runner, d = r.dialogue, t = this.t;
    // the pass card waits for the last words; words whose speaker is too far (paused) never end
    if (g.passResult && !g.passShown && d.current) {
      t.passWait += dt;
      if ((d.paused && t.passWait > 1.5) || t.passWait > 30) { d.stopAll(); g.endCine(true); t.passWait = 0; this.note('pass_words', { paused: !!d.paused }); }
    } else t.passWait = 0;
    // a fail card with no mission behind it
    if (g.failInfo && r.state === 'idle') { t.failIdle += dt; if (t.failIdle > STUCK_S) { g.failInfo = null; g.hud.failScreen(null); t.failIdle = 0; this.note('fail_card', {}); } } else t.failIdle = 0;
    // answers on screen nobody waits for
    if (g.choice && !d.waitingChoice) { t.choiceIdle += dt; if (t.choiceIdle > STUCK_S) { g.choice = null; g.hud.choices(null); g.bigChoice = null; g.hud.letterboxOn(false); t.choiceIdle = 0; this.note('answers', {}); } } else t.choiceIdle = 0;
    // a cutscene camera with no words and no mission
    if (g.cine && !d.current && !r.busy) { t.cineIdle += dt; if (t.cineIdle > STUCK_S) { g.endCine(true); t.cineIdle = 0; this.note('cutscene', {}); } } else t.cineIdle = 0;
    // a journey cut that never ended
    if (g.campaign && g.campaign.travelling) { t.travel += dt; if (t.travel > 12) { g.campaign.travelling = false; t.travel = 0; this.note('travel', {}); } } else t.travel = 0;
  }

  testApi() {
    const g = this.g, cam = this.cam;
    return {
      log: () => this.log.slice(),
      state: () => ({ noneT: Math.round(this.noneT * 10) / 10, insideT: Math.round(this.insideT * 10) / 10, free: this.free(), next: cam ? cam.next()?.id ?? null : null }),
      repair: () => this.repair(),
      // play a story mission to its pass at once (test_progress.mjs walks the whole chain): the answers it gives (the
      // plan's for the side, the night and the approach plans, else the first) and the flags its stages set, then the
      // runner's own pass (rewards, outcome, MissionPassed, MissionEnded) as a played one ends
      passNow: (plan = {}) => {
        const r = g.runner, ctx = r.ctx; if (!ctx || r.state !== 'stage') return false;
        const def = ctx.def;
        for (const conv of def.dialogue || []) {
          const ch = conv.choices || []; if (!ch.length) continue;
          const want = ch.find((c) => c.id === plan[conv.id]) || ch.find((c) => (c.effects || []).some((e) => e.do === 'set_flag' && plan[e.flag] !== undefined && plan[e.flag] === e.value)) || ch[0];
          for (const e of want.effects || []) if (e.do === 'set_flag') ctx.setFlag(e.flag, e.value ?? true);
          ctx.choices.set(conv.id, want.id);
        }
        const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.do === 'set_flag' && o.flag !== 'approach' && !g.flags.has(o.flag)) ctx.setFlag(o.flag, o.value ?? true); Object.values(o).forEach(walk); } };
        walk(def.stages);
        for (const st of def.stages || []) { ctx.stagesReached.add(st.id); for (const o of st.objectives || []) ctx.doneObjectives.add(o.id); }
        r.tracker.stop(); r.dialogue.stopAll(); r.queue.clear();
        r.pass();
        return true;
      },
    };
  }
}
function sideGate(m) { for (const r of m.availability?.requires || []) if (r && r.type === 'flag' && r.flag === 'dharma.side') return r.equals; return null; }
