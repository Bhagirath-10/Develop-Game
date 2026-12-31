// The second road (docs/design/28-endings.md 5.3): going back to a chapter to try another ending, without losing anything.
// Going back is a second game beside the first.  The story's saves are never written while he is on the second road: every save made there
// has a name of its own (saves.js roadNow, `again.`), small (pack.js), so also dying, closing the app and a full store touch only them.
//   goBack(ui, { slot, door, fresh })   the story as it stands now is kept (slot `kept`), the save of `slot` begins the second road
//   goHome(ui)                          the second road is saved, the story goes on where he left it
//   goOn(ui)                            back to the second road
//   onAgain(), hasAgain()               is he on it?  is there one?
//   askBack / askHome                   the same with a question first
//   installAgain(ui, g)                 in the second game: "last time" at the answer he gave in his story
//   pauseRows(ui, v, add)               the pause menu: the sign, Return to my story, "As last time: go past ..."
//   againCards(ui, grid)                the Load list: his story from the second road, the second road from his story, the story kept
// Without room for it nothing begins, and nothing has changed.
import * as SV from './saves.js';
import { pickContinue, readWhole } from './saves_safe.js';
import { unpack } from './pack.js';
import { suspendSave } from './resume.js';
import { agw } from './again_words.js';
import { doorOf, feeds, stateOf } from './again_rules.js';

const FIRST = 'ch01_school_of_arms';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const onAgain = () => SV.roadNow() === SV.AGAIN;
export const hasAgain = () => !!SV.latestSave(16, 3, SV.AGAIN);
const playing = (ui) => ['play', 'pause', 'ending'].includes(ui.mode);
const tell = (ui, k) => ui.confirm(agw(ui.lang, k), null);

// the story as it stands, in a slot of its own (its former content stays as the copy); true when it can be read back
function keepStory(ui) {
  const { header, body } = ui.savePieces(); header.thumbnail = ui.lastThumb || null;
  const save = SV.makeSaveSync(SV.KEPT, 'kept', header, body, SV.STORY);
  if (!SV.writeSlotSync(SV.KEPT, save, { road: SV.STORY, pack: true })) return false;
  const back = SV.readSlot(SV.KEPT, SV.STORY); return !!back && !!back.checksum && back.checksum.body_fnv1a === save.checksum.body_fnv1a && back.header.seq === save.header.seq;
}
// A new game begins on the story's road: its autosaves take the place of the old ones, one after another.  So the newest save of the story he had
// goes into the slot `kept` first (the Load list shows it: "My story, kept").
export function keepLatest() {
  if (onAgain()) return false; const l = SV.latestSave(16, 3, SV.STORY); if (!l || l.slot === SV.KEPT || !l.save.body || (l.save.header.chapter || 1) < 2) return false;
  return SV.writeSlotSync(SV.KEPT, l.save, { road: SV.STORY, pack: true });
}
// nothing is saved from here on, until the load is over (ui.js loadSlot lets go): the game in the memory is not the game of the new road
const hold = (ui) => { ui.noAutosave = true; ui.restoring = true; };
const letGo = (ui) => { ui.noAutosave = false; ui.restoring = false; };

// where the save of a slot is: on the second road his own of that road first
export async function sourceOf(slot) {
  let why = 'none'; for (const r of onAgain() ? [SV.AGAIN, SV.STORY] : [SV.STORY]) { const x = await readWhole(slot, r); if (x.save) return x; if (x.why !== 'none') why = x.why; } return { why };
}
export const hasSource = (slot) => SV.hasSlot(slot) || SV.hasSlot(slot, SV.STORY);

export async function goBack(ui, { slot = null, door = null, fresh = false } = {}) {
  if (ui.goingBack) return false; ui.goingBack = true;
  try {
    const src = fresh ? null : await sourceOf(slot);
    if (src && !src.save) { tell(ui, 'no_save'); return false; }
    const was = SV.roadInfo(), live = playing(ui);
    if (!onAgain() && live && !ui.loadBad && !keepStory(ui)) { tell(ui, 'no_room'); return false; }
    const start = src ? { ...src.save, header: { ...src.save.header, slot: 'auto_1', kind: 'auto', from: slot, seq: 1, saved_at: new Date().toISOString() } } : null;
    hold(ui);
    if (!SV.beginAgain(start) || !SV.setRoad({ on: true, door, slot: slot || 'chapter_01', at: new Date().toISOString() })) { SV.setRoad(was); letGo(ui); tell(ui, 'no_room'); return false; }
    if (ui.mode === 'pause') ui.stack = [];
    if (fresh) { letGo(ui); await ui.playMission(FIRST, true); return true; }
    await ui.loadSlot('auto_1', { slot, save: start, note: src.copy ? 'copy' : null });
    // (the save broke half way: he is on the title, and the title's Continue is his story's again)
    if (ui.lastLoad && ui.lastLoad.failed) { SV.setRoad({ ...SV.roadInfo(), on: false }); if (ui.mode === 'title') ui.render(); return false; }
    installAgain(ui, ui.game); return true;
  } finally { ui.goingBack = false; }
}
async function change(ui, road) {
  if (ui.goingBack) return false; ui.goingBack = true;
  try {
    const pick = await pickContinue(16, 3, road); if (!pick) { ui.confirm(ui.t('damaged'), null); return false; }
    if (playing(ui)) { if (onAgain()) suspendSave(ui, 'road'); else if (!keepStory(ui)) { tell(ui, 'no_room'); return false; } }
    const was = SV.roadInfo(); hold(ui);
    if (!SV.setRoad({ ...was, on: road === SV.AGAIN })) { letGo(ui); tell(ui, 'no_room'); return false; }
    // (the story may have a newer save by now: it was picked before the road was changed, and nothing has written since)
    await ui.loadSlot(pick.slot, pick);
    if (road === SV.AGAIN) installAgain(ui, ui.game);
    return !(ui.lastLoad && ui.lastLoad.failed);
  } finally { ui.goingBack = false; }
}
export const goHome = (ui) => change(ui, SV.STORY);
export const goOn = (ui) => change(ui, SV.AGAIN);
// the question before it: what happens to his story, and to a second road there is already
export function askBack(ui, opts) {
  const L = ui.lang, n = opts.slot && /^chapter_(\d\d)$/.exec(opts.slot);
  const q = opts.fresh ? agw(L, 'go_q1') : n ? agw(L, 'go_q', { n: Number(n[1]) }) : agw(L, 'eve_q');
  ui.confirm(q + (onAgain() ? ' ' + agw(L, 'ends_q') : hasAgain() ? ' ' + agw(L, 'ended_q') : ''), () => goBack(ui, opts));
}
export const askHome = (ui) => ui.confirm(agw(ui.lang, 'home_q'), () => goHome(ui));

// ---------------------------------------------------------------- what he did in his story
let story = null;                    // { at, save, ...stateOf } of the newest save of the story, read once
export function storyThen(ui) {
  const l = SV.latestSave(16, 3, SV.STORY); if (!l || !ui.data) return null;
  if (!story || story.at !== l.save.checksum) story = { at: l.save.checksum, save: l.save, ...stateOf(ui.data, l.save) };
  return story;
}
export function installAgain(ui, g) {
  if (!g || g.againOn) return; g.againOn = true;
  g.bus.on('ChoiceOffered', (e) => {
    if (!onAgain()) return; const s = storyThen(ui), m = g.runner.ctx && g.runner.ctx.def.id, a = s && m && s.answers[m] && s.answers[m][e.conversation]; if (!a) return;
    css(); setTimeout(() => { const b = document.querySelector(`.g-choice[data-choice="${CSS.escape(a)}"]`); if (b && !b.querySelector('.ag-last')) { const i = document.createElement('i'); i.className = 'ag-last'; i.textContent = agw(ui.lang, 'last_time'); b.appendChild(i); } }, 60);
  });
}

// ---------------------------------------------------------------- "as last time": a mission of his story that does not weigh for the wished ending
export function passable(ui) {
  const g = ui.game, cam = g && g.campaign; if (!onAgain() || !cam || g.runner.busy || cam.betweenActs || g.passResult || g.passShown || g.failInfo || g.endingRunning || g.cine || g.choice || (g.jobs && g.jobs.run)) return null;
  const door = SV.roadInfo().door, m = cam.next(), s = door && storyThen(ui); if (!m || !s || !s.passed.has(m.id) || m.great || !doorOf(ui.data, door) || feeds(ui.data, door, m.id)) return null;
  return m;
}
const pairs = (def) => { const out = []; const go = (x) => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { x.forEach(go); return; } if (x.do === 'set_flag') out.push([x.flag, x.value ?? true]); for (const [k, v] of Object.entries(x)) if (k === 'flags' && v && typeof v === 'object' && !Array.isArray(v)) out.push(...Object.entries(v)); else go(v); }; go(def); return out; };
// Its flags as his story left them, its record, its answers, its pay.  Only what the mission's own file can set is taken over.
export async function passAsBefore(ui) {
  const m = passable(ui); if (!m) return null; const g = ui.game, cam = g.campaign, s = storyThen(ui), def = await cam.load(m.id); if (!def || passable(ui) !== m) return null;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const [k, v] of pairs(def)) if (k !== 'dharma.side' && same(s.flags[k], v)) g.flags.set(k, v);
  g.flags.set(m.id + '.done', true);
  const b = s.save.body, rec = (b.missions.passed || []).find((x) => x.id === m.id) || {}, { id: _, ...r } = rec, log = g.hub.missionLog, C = b.campaign || {};
  log.markPassed(m.id, r); for (const u of (def.rewards && def.rewards.unlocks) || []) log.unlocks.add(u);
  const said = (C.choices || []).filter((c) => c.mission === m.id), out = (C.outcomes || []).filter((o) => o.mission === m.id).pop();
  const o = out && (def.outcomes || []).find((x) => x.id === out.outcome), W = [def.rewards, o && o.rewards].filter(Boolean), P = g.progress;
  if (o) for (const u of (o.rewards && o.rewards.unlocks) || []) log.unlocks.add(u);
  if (s.answers[m.id]) cam.st.threads.a[m.id] = { ...s.answers[m.id] };
  cam.st.choices.push(...JSON.parse(JSON.stringify(said))); while (cam.st.choices.length > 120) cam.st.choices.shift();
  if (out) cam.st.outcomes.push({ ...out });
  const mine = !m.hero || !g.heroes || m.hero === g.heroes.active || !/^p_/.test(m.hero);          // (Dharma, respect and money belong to each hero alone)
  if (mine) {
    for (const w of W) { g.money += w.nishka || 0; P.xp += w.xp || 0; P.dharma += w.dharma || 0; for (const [k, v] of Object.entries(w.standing || {})) P.standing[k] = (P.standing[k] || 0) + v; for (const i of w.items || []) g.hub.inventory.give(i, 1); }
    for (const c of said) { P.dharma += c.dharma || 0; for (const [k, v] of Object.entries(c.standing || {})) P.standing[k] = (P.standing[k] || 0) + v; }
  }
  cam.shown.delete(m.id); delete g.triggers.missions[m.id]; g.hud.clearBlip('giver:' + m.id); g.triggers.available.delete(m.id); if (g.triggers.offered === m.id) g.triggers.offered = null;
  cam.acc = 1; if (g.onItems) g.onItems(); g.hud.toast(agw(ui.lang, 'as_before_ok', { m: ui.tx(m.title) }), 4); ui.autosave();
  return m.id;
}

// ---------------------------------------------------------------- the menus
export function pauseRows(ui, v, add) {
  if (!onAgain()) return; css();
  const d = doorOf(ui.data, SV.roadInfo().door), s = document.createElement('span'); s.className = 'ag-sign'; s.dataset.ui = 'again_sign'; s.textContent = agw(ui.lang, 'second');
  v.querySelector('.pz-head').appendChild(s); void d;
  add('again_home', agw(ui.lang, 'home'), () => askHome(ui));
  const m = passable(ui); if (m) add('again_pass', agw(ui.lang, 'as_before'), () => ui.confirm(agw(ui.lang, 'as_before_q', { m: ui.tx(m.title) }), () => { ui.resume(); setTimeout(() => passAsBefore(ui), 60); }));
}
export function againCards(ui, grid) {
  css(); const L = ui.lang, out = [];
  const mk = (id, title, save, fn) => { const h = save.header, c = document.createElement('button'); c.type = 'button'; c.className = 'sv-card ag-card'; c.dataset.ui = id; c.dataset.f = 'p';
    c.innerHTML = `<div class="sv-pic">${h.thumbnail ? `<img alt="" src="${h.thumbnail}">` : ''}</div><div class="sv-txt"><b>${esc(title)}</b><span>${esc(ui.saveLine(save, true))}</span><small>${esc(ui.fmtWhen(h.saved_at))}</small></div>`; c.addEventListener('click', fn); grid.prepend(c); out.push(c); };
  if (onAgain()) { const l = SV.latestSave(16, 3, SV.STORY); if (l) mk('slot_story', agw(L, 'home'), l.save, () => askHome(ui)); return out.length > 0; }
  const k = SV.readSlot(SV.KEPT, SV.STORY); if (k && k.header) mk('slot_kept', agw(L, 'kept'), k, () => { if (ui.mode === 'pause') ui.confirm(ui.t('load_q'), () => ui.loadSlot(SV.KEPT)); else ui.loadSlot(SV.KEPT); });
  const a = SV.latestSave(16, 3, SV.AGAIN); if (a) mk('slot_again', agw(L, 'on_again'), a.save, () => (ui.mode === 'pause' ? ui.confirm(ui.t('load_q'), () => goOn(ui)) : goOn(ui)));
  return out.length > 0;
}
export function againTestApi(ui) {
  const words = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.includes('rathayuga.save.')) o[k.slice(k.indexOf('rathayuga.save.') + 15)] = unpack(localStorage.getItem(k)); } return o; };
  return {
    road: () => ({ ...SV.roadInfo(), now: SV.roadNow() }), words, goBack: (o) => goBack(ui, o), goHome: () => goHome(ui), goOn: () => goOn(ui), next: () => (passable(ui) || {}).id || null, pass: () => passAsBefore(ui),
    data: () => ui.data, size: () => { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += k.length + localStorage.getItem(k).length; } return n; },
  };
}
let done = false;
function css() {
  if (done) return; done = true; const s = document.createElement('style'); s.id = 'again-css';
  s.textContent = `.ag-sign { display: inline-block; margin-top: 6px; padding: 3px 10px; border: 1px solid rgba(143, 196, 214, .7); border-radius: 20px; font: 600 12px/1.2 var(--sans, sans-serif); color: #bfe3ee; letter-spacing: .04em; }
.g-choice .ag-last { margin-left: 10px; font: italic 500 12px/1 var(--sans, sans-serif); color: #bfe3ee; opacity: .85; }
.sv-card.ag-card { border-color: rgba(143, 196, 214, .75); } .sv-card.ag-card b { color: #bfe3ee; }`;
  document.head.appendChild(s);
}
