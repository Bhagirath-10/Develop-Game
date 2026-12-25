// The mission start card and the fail card (docs/design/18-gta-research.md MS1, MS3).
//  - Start: the title, one short line and "About 7 min" (the mission's `est_minutes`, else an estimate from its
//    objectives).  Tap to close; it fades by itself.
//  - Fail: why, in a few words (the first sentence of the reason), one tip (the mission's `fail_tips` for that fail,
//    else a plain one), and Retry (from the checkpoint) · Restart (from the start, when the checkpoint is a later one)
//    · Skip (after `retry.skip_after_fails` fails at the same checkpoint, 2 in the data, as in GTA) · Quit.
// The look is the one of the profile and Journey screens (src/ui/profile_ui.js): lamp-black card, gold line.
import { sw } from '../ui/session_words.js';
import { lastChapter, closingWord } from './closing.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// minutes an objective takes a player who knows where to go (a first try, a phone, no rush).  The same rules are in
// tests/test_game_data.py (the mission length check, doc 18 MS4: a story mission at most 12 min): change both.
export const OBJ_MIN = {
  watch_cutscene: 0.6, talk_to: 0.4, choose: 0.3, wait: 0.5, recite: 0.8, go_to: 1.0, deliver: 1.2, collect: 1.0,
  escort: 1.5, follow: 1.5, defeat: 1.5, defend: 2.0, survive: 2.0, race: 2.0, drive_chariot: 1.5, minigame: 1.5,
  hit_targets: 1.5, reach_unseen: 1.5,
};
const ALONG = new Set(['defend', 'survive']);       // beside other objectives they run alongside them
// The road to an objective's place counts as it is run: metres / speed and a little for the deed itself, when both places
// are known (setPlaces: the game gives the designed spots); a road with params.cut_to_m is cut (systems.js planCut).
const RUN_MPS = 3.6, DRIVE_MPS = 7, RACE_MPS = 9.5, OX_MPS = 2.8, TALK_M = 120, QUIET_M = 15;
const ROAD_BASE = { go_to: 0.1, deliver: 0.2, escort: 0.3, follow: 0.3, talk_to: 0.4, reach_unseen: 0.8, drive_chariot: 0.3, race: 0.3, collect: 0.7 };
let places = null;                                 // (loc id) => { x, y } in km, or null
export function setPlaces(fn) { places = fn; }
const place = (id) => (places && typeof id === 'string' && id.startsWith('loc_') ? places(id) : null);
const metres = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000;
const byWheel = (o) => { const p = o.params || {}; return o.type === 'drive_chariot' || o.type === 'race' || ['vehicle', 'by_chariot', 'on_horse', 'mount', 'drive'].some((k) => p[k]); };
function roadM(o, a, b, talk) {
  let d = metres(a, b); const cut = Number((o.params || {}).cut_to_m) || 0;
  if (cut && d > cut + Math.min(80, 2 * cut)) d = cut + (o.type === 'race' ? 0 : Math.min(talk ? TALK_M : QUIET_M, d - cut));
  return d;
}
// [minutes of the objective for a player who stands at `at`, the place he stands at afterwards]
function objMin(o, at, talk) {
  const p = o.params || {}; at = place(p.start_at) || at;
  const t = o.time_limit_s || p.seconds || 0;
  if ((ALONG.has(o.type) || o.type === 'wait') && typeof t === 'number' && t > 0) return [t / 60, at];
  const guess = OBJ_MIN[o.type] ?? 1.0, to = place(o.location || o.target);
  if (ROAD_BASE[o.type] == null || !at || !to) return [guess, to || at];
  if (Number(p.catch_m) > 0 || p.chase === true || p.catch === true) return [0.5, to];
  const post = place(p.turning_post);
  const way = post ? metres(at, post) + metres(post, to) + (Math.max(1, Number(p.laps) || 1) - 1) * 2 * metres(post, to) : roadM(o, at, to, talk);
  return [ROAD_BASE[o.type] + way / (p.cart ? OX_MPS : o.type === 'race' || p.pursuers ? RACE_MPS : byWheel(o) ? DRIVE_MPS : RUN_MPS) / 60, to];
}
// a stage: the objectives that must be done (the shortest one of an "any" stage); a stage a counter plays N times
// counts N times.  [minutes, the place the player stands at afterwards]
function stageMinutes(s, at) {
  const req = (s.objectives || []).filter((o) => !o.optional), talk = (s.on_enter || []).some((a) => a.do === 'play_dialogue');
  if (!req.length) return [0, at];
  const v = req.map((o) => { const [n, to] = objMin(o, at, talk); at = to; return n; });
  if (s.complete_when === 'any') return [Math.min(...v), at];
  let rest = 0, along = 0, nRest = 0, sumAlong = 0;
  req.forEach((o, i) => { if (ALONG.has(o.type)) { along = Math.max(along, v[i]); sumAlong += v[i]; } else { rest += v[i]; nRest++; } });
  const nx = Array.isArray(s.next) && s.next.some((b) => b.goto === s.id) ? s.next : [];
  const times = Math.max(1, ...nx.map((b) => (b.if && b.if.type === 'counter_at_least' && Number(b.if.value)) || 1));
  return [(nRest && along ? Math.max(rest, along) : rest + sumAlong) * times, at];
}
// the mission: the longest way through its stages (a player plays one branch of every fork)
export function estMinutes(def) {
  if (def && typeof def.est_minutes === 'number' && def.est_minutes > 0) return Math.round(def.est_minutes);
  const st = new Map(((def && def.stages) || []).map((s) => [s.id, s]));
  let best = 0;
  const go = (id, t, seen, at) => {             // every way through (a loop back ends it); the stage graphs are small
    const s = st.get(id); if (!s || seen.has(id)) { best = Math.max(best, t); return; }
    seen.add(id);
    const n = typeof s.next === 'string' ? [s.next] : (s.next || []).map((b) => b.goto); const [m, to] = stageMinutes(s, at);
    for (const x of n) go(x, t + m, seen, to);
    seen.delete(id);
  };
  go(def && def.start_stage, 0, new Set(), def && place((def.trigger || {}).location || (def.giver || {}).location));
  return Math.max(2, Math.round(best));
}

// the first sentence of a text (a reason or a summary), for one short line
export function firstSentence(s) {
  s = String(s || '').trim();
  const m = s.match(/^.+?[.!?।](?=\s|$)/);
  return m ? m[0] : s;
}
// the card's line: the whole summary when it is short, else its first sentence when that is short (14 words at most),
// else what to do first (the start stage's first objective): a player read "the Sainik hears Krishna's counsel: before
// any rajasuya, Jarasandha of Magadha and his.." cut off on a phone
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
export function oneLine(def, text, summary) {
  const s = summary != null ? summary : def && def.summary ? text(def.summary) : '';
  if (s && words(s) <= 14) return s;
  const f = firstSentence(s), label = !!f && words(f) < 4;           // "Day 12." or "Deed scouting." is a heading, not a line
  if (f && !label && words(f) <= 14) return f;
  // a heading: a day stays before what follows, "Deed scouting." says nothing to a player and goes (its Hindi too)
  const day = label && !/^(Deed|कारनाम|अभियान)/.test(f) ? f + ' ' : '';
  const g = label ? firstSentence(s.slice(f.length)) : '';
  if (g && words(day + g) <= 14) return day + g;
  const st = def && (def.stages || []).find((x) => x.id === def.start_stage);
  const o = st && (st.objectives || []).find((x) => !x.optional && x.hud);
  const h = o ? text(o.hud) : '';
  return h && h !== f ? day + h : h || f;
}

// the tip for a fail: the mission's own, else a plain one by the kind of fail
export function failTip(def, failId, lang, text) {
  const t = def && def.fail_tips && (def.fail_tips[failId] || def.fail_tips.any);
  if (t) return text(t);
  const id = String(failId || '');
  const k = id === 'died' ? 't_died' : /seen|caught/.test(id) ? 't_seen' : /slow|time|gone|away|escape/.test(id) ? 't_time'
    : /left|lost|behind|wander|fled|desert|far|post/.test(id) ? 't_far' : /hurt|struck|killed|ran_down/.test(id) ? 't_hurt' : 't_any';
  return sw(lang, k);
}

// ------------------------------------------------------------------ the start card (in the HUD's .g-card)
export function startCard(card, def, text, lang, head) {
  const n = estMinutes(def), line = oneLine(def, text);
  card.className = 'g-card mc';
  card.innerHTML = `<small>${esc(head)}</small><h1>${esc(text(def.title))}</h1>` + (line ? `<p>${esc(line)}</p>` : '') +
    `<em data-ui="card_minutes" data-min="${n}"><i></i>${esc(sw(lang, 'about_min', n))}</em>`;
  // side work that closes at a chapter says so (closing.js, doc 21 D16)
  const last = lastChapter(def); if (last != null && def.chapter == null) card.insertAdjacentHTML('beforeend', `<em data-ui="card_until" data-ch="${last}">${esc(closingWord(lang, 'until', { n: last }))}</em>`);
  card.classList.add('on');
}

// ------------------------------------------------------------------ the fail card (in the HUD's .g-screen)
// actions: [[id, label, fn, small line]]
// Its buttons take nothing until he has seen the card for DEAF_MS of real time (it comes in under the band, a second after
// the fail: feel.js): who hammered Strike as he fell hit "Retry" and never read why.  Keys and pad the same (cardDeaf).
// They wake at the latest DEAF_MOST_MS after the fail, by a clock of its own: faded in or not, drawn or not
const DEAF_MS = 400, DEAF_MOST_MS = 3000;
export const cardDeaf = (screen) => { const b = screen.querySelector('.sfc button'); return !!b && b.disabled; };
function deafAtFirst(card) {
  const all = [...card.querySelectorAll('button')]; let since = 0, awake = false; for (const b of all) b.disabled = true;
  const wake = () => { awake = true; for (const b of all) b.disabled = false; };
  const look = () => {
    if (awake || !card.isConnected) return;
    const now = performance.now(); since = Number(getComputedStyle(card).opacity) < 0.5 ? 0 : since || now;
    if (since && now - since >= DEAF_MS) wake(); else setTimeout(look, 40);
  };
  requestAnimationFrame(look); setTimeout(wake, DEAF_MOST_MS);
}
export function renderFail(screen, info, actions, lang) {
  screen.className = 'g-screen on fail sf';
  screen.innerHTML = `<div class="sfc" data-ui="fail_card"><small class="sfc-k">${esc(sw(lang, 'failed'))}</small>` +
    `<h2 data-ui="fail_why">${esc(info.why || info.reason)}</h2>` +
    (info.tip ? `<p class="sfc-tip" data-ui="fail_tip"><b>${esc(sw(lang, 'tip'))}</b>${esc(info.tip)}</p>` : '') +
    `<div class="sfc-btns"></div><div class="sfc-quit"></div></div>`;
  const row = screen.querySelector('.sfc-btns'), low = screen.querySelector('.sfc-quit');
  for (const [id, label, fn, sub] of actions) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'g-btn ' + id; b.dataset.action = id; b.dataset.ui = 'fail_' + id;
    b.innerHTML = `<span>${esc(label)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}`;
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    (id === 'quit' ? low : row).appendChild(b);
  }
  deafAtFirst(screen.querySelector('.sfc'));
}

// what the fail card says and offers (game.js MissionFailed)
export function failCard(g, e) {
  const hud = g.hud, r = g.runner, def = (r.ctx && r.ctx.def) || g.def, lang = hud.lang;
  const fromStart = def.retry && def.retry.from === 'start';
  const later = !fromStart && !!e.checkpoint && e.checkpoint !== def.start_stage;
  const close = () => { hud.failScreen(null); g.failInfo = null; };
  const acts = [['retry', sw(lang, 'retry'), () => g.retry(), sw(lang, later ? 'from_cp' : 'from_start')]];
  if (later) acts.push(['restart', sw(lang, 'restart'), () => { close(); r.restart(); }, sw(lang, 'from_start')]);
  if (e.canSkip) acts.push(['skip', sw(lang, 'skip'), () => { close(); r.skip(); }, sw(lang, 'skip_part')]);
  acts.push(['quit', sw(lang, 'quit'), () => { close(); r.quit(); }]);
  const text = (t) => g.text(t);
  const info = { reason: e.reason, why: firstSentence(e.reason), tip: failTip(def, e.failId, lang, text), checkpoint: e.checkpoint, failId: e.failId,
    canSkip: !!e.canSkip, restart: later, fails: r.log ? r.log.failsAt(def.id, e.checkpoint) : null };
  return { info, acts };
}

// the hero's place at the start, for Restart; the start card closes at a tap
export function wireMissionCard(g) {
  const b = g.bus; setPlaces((id) => g.sys.rawPlace(id));
  b.on('MissionStarted', () => { g.startHero = null; });
  b.on('StageStarted', (e) => {
    const ctx = g.runner.ctx;
    if (ctx && e.stageId === ctx.def.start_stage && !g.startHero) g.startHero = { id: ctx.def.id, pos: g.heroF0(), yaw: g.state.yaw };
  });
  b.on('MissionRetry', (e) => {
    const ctx = g.runner.ctx, s = g.startHero;
    if (s && ctx && s.id === ctx.def.id && e.stageId === ctx.def.start_stage) g.placeHero(s.pos.clone(), s.yaw);
  });
  g.hud.card.addEventListener('click', () => { g.hud.card.classList.remove('on'); g.hud.cardLeft = 0; });
  css();
}

// test hooks (game.testApi().card)
export function missionCardTest(g) {
  return {
    // fail the stage now with its own first fail (as if the player had done it), the way the runner does
    failNow: () => {
      const r = g.runner, st = r.ctx && r.ctx.stage; const f = st && (st.fail || [])[0];
      if (!f || r.state !== 'stage') return null;
      r.failMission(f.id, r.ctx.text(f.reason), false); return f.id;
    },
    enterStage: (id) => { const r = g.runner; if (!r.ctx || !r.ctx.def.stages.some((s) => s.id === id)) return false; g.endCine(true); r.dialogue.stopAll(); r.enterStage(id); return true; },
    fail: () => {
      const s = g.hud.screen; if (!s.classList.contains('on') || !s.classList.contains('fail')) return null;
      return { why: s.querySelector('[data-ui="fail_why"]')?.textContent || '', tip: s.querySelector('[data-ui="fail_tip"]')?.textContent || '',
        actions: [...s.querySelectorAll('button[data-action]')].map((x) => x.dataset.action), info: g.failInfo };
    },
    start: () => {
      const c = g.hud.card; const m = c.querySelector('[data-ui="card_minutes"]');
      return { on: c.classList.contains('on'), title: c.querySelector('h1')?.textContent || '', line: c.querySelector('p')?.textContent || '', minutes: m ? Number(m.dataset.min) : null, text: m ? m.textContent : '' };
    },
    est: (def) => estMinutes(def || g.def),
  };
}

let cssDone = false;
function css() {
  if (cssDone || typeof document === 'undefined') return; cssDone = true;
  const s = document.createElement('style'); s.id = 'mission-card-css';
  s.textContent = `
  /* the mission start card: a small lamp-black card at the top, tap to close */
  .g-card.mc { top: 15%; width: min(440px, 86vw); padding: 14px 22px 13px; background: rgba(14, 10, 6, 0.84); border: 1px solid rgba(217, 164, 65, 0.5);
               border-radius: 10px; box-shadow: 0 18px 50px rgba(0, 0, 0, 0.55); font-family: var(--sans); transition: opacity 0.6s, transform 0.6s; transform: translate(-50%, -40%); }
  .g-card.mc.on { pointer-events: auto; cursor: pointer; transform: translate(-50%, -50%); }
  .g-card.mc small { display: block; font-size: 11px; font-weight: 700; letter-spacing: 0.22em; color: var(--u-gold2); }
  #game-ui.hi .g-card.mc small { letter-spacing: 0.04em; font-size: 13px; }
  .g-card.mc h1 { margin: 7px 0 0; font: 400 30px/1.15 var(--disp); letter-spacing: 0.02em; text-shadow: none; }
  #game-ui.hi .g-card.mc h1 { font-family: var(--deva); font-weight: 600; font-size: 27px; }
  .g-card.mc p { margin: 6px 0 0; font-size: 15px; line-height: 1.35; color: var(--u-dim); }
  .g-card.mc em { display: inline-flex; align-items: center; gap: 7px; margin-top: 10px; padding: 4px 12px; border: 1px solid rgba(224, 173, 79, 0.45); border-radius: 999px;
                  background: rgba(224, 173, 79, 0.12); font: 600 14px/1.2 var(--sans); font-style: normal; color: #fff; }
  .g-card.mc em i { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--u-gold2); position: relative; }
  .g-card.mc em i::after { content: ""; position: absolute; left: 4px; top: 1px; width: 2px; height: 5px; background: var(--u-gold2); }
  @media (max-height: 500px) { .g-card.mc, .g-card.mc.on { top: 10px; transform: translate(-50%, 0); padding: 9px 18px; } .g-card.mc small { font-size: 10px; } .g-card.mc h1 { font-size: 24px; } .g-card.mc p { font-size: 13px; } .g-card.mc em { margin-top: 7px; }
    /* a phone: while the card is up, the top row's buttons and the objective line wait (they showed through it) */
    body:has(#game-ui .g-card.mc.on) :is(#hero-ui .hc-btn.ico, #hero-ui .pt-tbtn, #game-ui .g-top, #labels) { opacity: 0 !important; pointer-events: none; } }
  /* on a desktop too: the objective line, its hint and the names behind the card wait for it (they showed through) */
  body:has(#game-ui .g-card.mc.on) :is(#game-ui .g-top, #labels) { opacity: 0 !important; }
  /* a great choice (or the Dharma wheel over answers) owns the screen: a hint or a toast of the ride before it ("Trot on
     the long straights.", "Walk openly; only hide when...") lay over the Dharma wheel and its line */
  body:has(#game-ui .g-choices.big.on) #game-ui :is(.g-hint, .g-toast), body:has(#ob6:not(.out)) #game-ui :is(.g-hint, .g-toast) { opacity: 0 !important; }
  /* answers on the screen: the names over people's heads wait ("Daruka" lay over an answer on a phone) */
  body:has(#game-ui .g-choices.on) #labels .g-tag { visibility: hidden; }
  /* the fail card */
  body:has(.g-screen.on.sf) #hero-ui, body:has(.g-screen.on.sf) .ui-pausebtn, body:has(.g-screen.on.sf) #run, body:has(.g-screen.on.sf) :is(.g-dharma, .g-feed, #minimap, .g-prompt, .g-top, #labels) { visibility: hidden; }
  .g-screen.sf { background: radial-gradient(ellipse at center, rgba(40, 8, 4, 0.42), rgba(8, 3, 1, 0.84)); }
  .sfc { width: min(460px, 92vw); max-height: 94vh; overflow: auto; padding: 20px 24px 14px; background: rgba(14, 10, 6, 0.88); border: 1px solid rgba(217, 85, 58, 0.55);
         border-radius: 10px; box-shadow: 0 24px 70px rgba(0, 0, 0, 0.65); text-align: center; color: var(--u-ink); font-family: var(--sans); animation: sfcin 0.45s cubic-bezier(0.2, 0.8, 0.2, 1); }
  @keyframes sfcin { from { opacity: 0; transform: translateY(16px) scale(0.97); } to { opacity: 1; transform: none; } }
  #game-ui.hi .sfc { font-family: var(--deva), var(--sans); }
  .g-screen .sfc-k { display: block; font-size: 12px; font-weight: 700; letter-spacing: 0.24em; text-transform: uppercase; color: #ff8c73; }
  #game-ui.hi .g-screen .sfc-k { letter-spacing: 0.04em; font-size: 14px; }
  .g-screen .sfc h2 { margin: 8px 0 0; font: 400 25px/1.2 var(--disp); color: #fff; }
  #game-ui.hi .sfc h2 { font-family: var(--deva); font-weight: 600; }
  .sfc-tip { display: flex; gap: 10px; align-items: baseline; justify-content: center; margin: 12px 0 0; padding: 9px 12px; border-radius: 8px; background: rgba(224, 173, 79, 0.1);
             border: 1px solid rgba(224, 173, 79, 0.28); font-size: 15px; line-height: 1.35; color: #f1e3c4; text-align: left; }
  .g-screen .sfc-tip { margin: 12px 0 0; font-size: 15px; color: #f1e3c4; }
  .sfc-tip b { flex: none; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--u-gold2); }
  .sfc-btns { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin-top: 16px; }
  .sfc-btns .g-btn { min-width: 120px; min-height: 56px; padding: 9px 18px; border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; }
  .sfc button { transition: opacity 0.3s; } .sfc button:disabled { opacity: 0.55; }          /* (still coming, in its own colours) */
  .sfc-btns .g-btn span { font: 600 18px/1.1 var(--sans); }
  .sfc-btns .g-btn small { display: block; margin: 0; font: 500 11px/1.1 var(--sans); color: inherit; opacity: 0.75; }
  .sfc-btns .g-btn.retry { min-width: 150px; background: linear-gradient(#e8b85c, #c98f2e); border-color: #f3d08a; color: #1b1108; }
  .sfc-btns .g-btn.skip { border-color: var(--u-gold2); }
  .sfc-quit { margin-top: 8px; }
  .sfc-quit .g-btn { border: 0; background: none; padding: 10px 18px; min-height: 44px; font-size: 14px; color: var(--u-dim); text-decoration: underline; text-underline-offset: 3px; }
  @media (max-height: 500px) { .sfc { padding: 12px 20px 8px; } .g-screen .sfc h2 { font-size: 21px; } .sfc-tip { margin-top: 8px; padding: 7px 10px; font-size: 14px; } .sfc-btns { margin-top: 10px; } .sfc-quit { margin-top: 2px; } }
  `;
  document.head.appendChild(s);
}
