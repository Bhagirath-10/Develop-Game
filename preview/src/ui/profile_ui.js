// Player profiles in the menus (ui.js hooks): the first-launch "Who is playing?" screen (a name and a crest: one
// screen, two taps), the player chip on the title and the main menu, the Players panel (switch, new, rename, delete),
// the Journey panel (title menu and pause) and the "Mission complete" card that takes the place of the HUD's pass
// screen.  The store is profiles.js; the progress model and its drawing journey.js; the words profile_words.js.
import { actWord, actTime } from '../game/acts_chain.js';
import { listProfiles, activeProfile, hasProfiles, createProfile, setActive, updateProfile, deleteProfile, MAX_PROFILES, CRESTS, COLORS, reloadProfiles } from './profiles.js';
import { pw, crestSvg } from './profile_words.js';
import { journeyState, srcFromGame, srcFromSave, emptySrc, buildJourney, missionCard, curiosity, crestBadge, pctText, playText } from './journey.js';
import { loadSettings, storeSettings, applyCss, pickLanguage } from './settings.js';
import { CHAIN, chapterFlag } from '../game/campaign.js';
import { tierOf } from '../game/medals.js';
import * as SV from './saves.js';
import { audio } from '../audio/audio.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const CREST_COLOR = Object.fromEntries(CRESTS.map((c, i) => [c, Object.keys(COLORS)[i % Object.keys(COLORS).length]]));

export class ProfileUi {
  constructor(u) {
    this.u = u; const P = u.P;
    // a browser driven by a test, or a link straight into play, gets a default player at once (?who=1 asks anyway)
    this.ask = P.get('who') === '1';
    const direct = navigator.webdriver === true || P.has('skipintro') || P.has('mission') || P.get('title') === '0';
    if (!hasProfiles() && !this.ask && direct) createProfile({ name: pw('en', 'player_n', { n: 1 }), crest: 'sun', color: 'saffron' });
    this.whoFrom = null; this.lastCard = null; this.atStart = null;
    injectCss();
  }
  w(k, v) { return pw(this.u.lang, k, v); }
  needWho() { return !hasProfiles(); }
  active() { return activeProfile(); }

  // ---------------------------------------------------------------- the "Who is playing?" screen (ui mode 'who')
  openWho(from) { this.whoFrom = from || null; this.u.stack = []; this.u.setMode('who'); }
  renderWho(layer) {
    const u = this.u; const n = listProfiles().length + 1;
    const v = el('div', 'pf-who', layer);
    // (a choice of the language draws the screen again: a name already typed and the crest stay)
    const K = this.whoKeep || {}; this.whoKeep = null;
    v.innerHTML = `<div class="pf-box"><div class="pf-head"><h2>${esc(this.w('who'))}</h2><div class="pf-lang" role="radiogroup"></div></div>` +
      `<label class="pf-name"><span>${esc(this.w('name'))}</span><input type="text" maxlength="16" autocomplete="off" spellcheck="false" data-ui="who_name" value="${esc(K.name || this.w('player_n', { n }))}"></label>` +
      `<div class="pf-crests" role="radiogroup"></div><div class="pf-btns"></div></div>`;
    const row = v.querySelector('.pf-crests'); let pick = K.pick || CRESTS[(n - 1) % CRESTS.length];
    const crests = CRESTS.map((c) => {
      const b = el('button', 'pf-cbtn', row, `<span class="pf-badge" style="--pc:${COLORS[CREST_COLOR[c]]}">${crestSvg(c)}</span>`);
      b.type = 'button'; b.dataset.f = 'who'; b.dataset.ui = 'crest_' + c; b.setAttribute('aria-label', this.w('c_' + c));
      b.addEventListener('click', () => { pick = c; for (const x of crests) x.classList.toggle('on', x === b); u.focusEl(b, true); });
      return b;
    });
    crests[CRESTS.indexOf(pick)].classList.add('on');
    const inp = v.querySelector('input');
    inp.addEventListener('focus', () => inp.select());
    const own = this.w('player_n', { n });
    for (const [l, name] of [['en', 'English'], ['hi', 'हिन्दी']]) {
      const b = el('button', 'pf-lbtn' + (u.lang === l ? ' on' : ''), v.querySelector('.pf-lang'), name); b.type = 'button'; b.dataset.f = 'who'; b.dataset.ui = 'who_lang_' + l; b.lang = l; b.setAttribute('aria-pressed', String(u.lang === l));
      b.addEventListener('click', () => { if (u.lang === l) return; audio.ui('tick'); this.whoKeep = { name: inp.value.trim() === own ? null : inp.value, pick }; u.chooseLanguage(l); });
    }
    const btns = v.querySelector('.pf-btns');
    if (this.whoFrom) { const bk = el('button', 'ui-btn', btns, esc(this.w('cancel'))); bk.type = 'button'; bk.dataset.f = 'who'; bk.dataset.ui = 'who_cancel'; bk.addEventListener('click', () => this.whoBack()); }
    const go = el('button', 'ui-btn gold pf-play', btns, esc(this.w('play'))); go.type = 'button'; go.dataset.f = 'who'; go.dataset.ui = 'who_play';
    go.addEventListener('click', () => {
      const p = createProfile({ name: inp.value, crest: pick, color: CREST_COLOR[pick] }); if (!p) return;
      storeSettings({ ...loadSettings(null), language: u.lang });       // the language chosen here is this player's
      audio.ui('confirm'); this.applyProfile();
      if (this.whoFrom) { this.whoFrom = null; this.u.stack = ['main']; this.u.setMode('menu'); } else this.u.setMode('title');
    });
    this.whoInput = inp; this.whoGo = go;
    // the crests are a row: left and right (keys, the d-pad) go along it as up and down do
    return { el: v, group: 'who', focusFirst: () => crests[CRESTS.indexOf(pick)], innerBack: () => { this.whoBack(); return true; }, left: () => { u.move(-1); return true; }, right: () => { u.move(1); return true; } };
  }
  whoBack() { if (!this.whoFrom) return; this.whoFrom = null; this.u.stack = ['main', 'players']; this.u.setMode('menu'); }
  // keys typed into a name box: the box keeps them (Enter plays or saves, Esc leaves the box)
  inputKey(e) {
    const t = e.target; if (t && t.tagName === 'TEXTAREA') { e.stopImmediatePropagation(); if (e.code === 'Escape') { e.preventDefault(); t.blur(); } return true; }          // (the report's own words: Enter is a new line)
    if (!t || t.tagName !== 'INPUT') return false;
    e.stopImmediatePropagation();
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); const b = t.closest('.pf-box, .md-box')?.querySelector('.gold'); if (b) b.click(); }
    else if (e.code === 'Escape') { e.preventDefault(); t.blur(); }
    return true;
  }

  // ---------------------------------------------------------------- the player chip (title, main menu)
  chip(parent, cls = '') {
    const p = activeProfile(); if (!p) return null;
    const b = el('button', 'pf-chip ' + cls, parent, `${crestBadge(p)}<span>${esc(p.name)}</span><i>▾</i>`); b.type = 'button'; b.dataset.ui = 'profile_chip';
    b.addEventListener('pointerdown', (e) => e.stopPropagation());     // not the title's "tap to begin"
    b.addEventListener('click', (e) => { e.stopPropagation(); audio.ui('confirm'); this.u.stack = ['main', 'players']; this.u.setMode('menu'); });
    return b;
  }

  // ---------------------------------------------------------------- the Players panel (switch, new, edit)
  buildPlayers(body, res) {
    body.classList.add('pf-list');
    const grid = el('div', 'pf-grid', body);
    const act = activeProfile();
    listProfiles().forEach((p, i) => {
      const s = p.summary;
      const line = s ? `${this.w('chapter')} ${s.chapter || 1} · ${pctText(s.story_pct || 0)} · ${playText(this.u.lang, s.play_time_s)}` : this.w('no_progress');
      const card = el('div', 'pf-card' + (act && p.id === act.id ? ' on' : ''), grid);
      const main = el('button', 'pf-main', card, `${crestBadge(p, 'big')}<div><b>${esc(p.name)}</b><small>${esc(line)}</small></div>${act && p.id === act.id ? `<em>${esc(this.w('playing'))}</em>` : ''}`);
      main.type = 'button'; main.dataset.f = 'p'; main.dataset.ui = 'player_' + i;
      main.addEventListener('click', () => this.switchTo(p.id));
      const ed = el('button', 'pf-edit', card, `<span>${esc(this.w('edit'))}</span>`); ed.type = 'button'; ed.dataset.f = 'p'; ed.dataset.ui = 'player_edit_' + i;
      ed.addEventListener('click', () => this.editModal(p));
    });
    if (listProfiles().length < MAX_PROFILES) {
      const nb = el('button', 'pf-card pf-new', grid, `<span class="pf-plus">+</span><b>${esc(this.w('new_player'))}</b>`); nb.type = 'button'; nb.dataset.f = 'p'; nb.dataset.ui = 'player_new';
      nb.addEventListener('click', () => this.openWho('players'));
    } else el('p', 'pf-full', body, esc(this.w('full')));
    res.grid = true;
  }
  switchTo(id) {
    const a = activeProfile();
    if (!a || a.id !== id) { setActive(id); this.applyProfile(); }
    this.u.stack = ['main']; this.u.render();
  }
  editModal(p) {
    const u = this.u;
    const back = el('div', 'ui-modal pf-modal', u.layer, `<div class="md-box pf-box"><label class="pf-name"><span>${esc(this.w('name'))}</span><input type="text" maxlength="16" autocomplete="off" spellcheck="false" data-ui="edit_name" value="${esc(p.name)}"></label><div class="pf-crests"></div><div class="md-btns"></div></div>`);
    const prevGroup = u.focusGroup, prevFocus = u.layer.querySelector('[data-f].focus');
    const close = () => { back.remove(); u.modal = null; u.focusGroup = prevGroup; if (prevFocus && prevFocus.isConnected) u.focusEl(prevFocus); };
    let pick = p.crest; const row = back.querySelector('.pf-crests');
    const cs = CRESTS.map((c) => {
      const b = el('button', 'pf-cbtn' + (c === pick ? ' on' : ''), row, `<span class="pf-badge" style="--pc:${COLORS[CREST_COLOR[c]]}">${crestSvg(c)}</span>`); b.type = 'button'; b.dataset.f = 'modal'; b.dataset.ui = 'edit_crest_' + c;
      b.addEventListener('click', () => { pick = c; for (const x of cs) x.classList.toggle('on', x === b); });
      return b;
    });
    const btns = back.querySelector('.md-btns'); const inp = back.querySelector('input');
    const mk = (id, label, fn, cls) => { const b = el('button', 'ui-btn ' + cls, btns, esc(label)); b.type = 'button'; b.dataset.f = 'modal'; b.dataset.ui = 'edit_' + id; b.addEventListener('click', fn); return b; };
    mk('delete', this.w('delete'), () => { close(); u.confirm(this.w('delete_q', { name: p.name }), () => this.remove(p.id), null, true); }, 'pf-del');
    const sv = mk('save', this.w('save'), () => { updateProfile(p.id, { name: inp.value, crest: pick, color: CREST_COLOR[pick] }); close(); u.render(); }, 'gold');
    u.modal = { cancel: close };
    u.focusGroup = 'modal'; u.focusEl(sv);
  }
  remove(id) {
    const wasActive = activeProfile()?.id === id;
    deleteProfile(id);
    if (!hasProfiles()) { this.applyProfile(); this.openWho(null); return; }
    if (wasActive) this.applyProfile();
    this.u.stack = ['main', 'players']; this.u.render();
  }
  // the active profile's settings, language and sound, now
  applyProfile() {
    const u = this.u;
    u.settings = loadSettings(null);
    audio.setVolumes(u.settings); applyCss(u.settings);
    const l = pickLanguage(u.settings, u.P);
    if (l !== u.lang) { u.lang = l; document.documentElement.lang = l; if (u.game) u.game.hud.setLang(l); }
    u.applyTune(); u.applyPerf();
    if (!u.P.get('q')) u.applyQuality(false);                 // ?q= of the URL wins (tests, links)
    updateProfile(activeProfile()?.id, { played: true });
    this.refreshSummary();
  }
  // the card's line of the active profile, from its newest save (so it is right after an update of the game too)
  refreshSummary() {
    if (!activeProfile() || !this.u.data) return;
    const l = SV.latestSave(); if (l) this.noteSave(l.save);
  }
  noteSave(save) {
    if (SV.roadNow()) return;                      // (the card shows his story, not the second road: again.js)
    const p = activeProfile(); const D = this.u.data; if (!p || !D || !save) return;
    const J = journeyState(D, srcFromSave(save));
    updateProfile(p.id, { summary: { chapter: J.chapterNow, story_pct: J.story.pct, done: J.story.done, play_time_s: J.playTime, dharma: J.dharma, money: Math.floor(J.money), saved_at: save.header?.saved_at || null }, played: true });
  }

  // ---------------------------------------------------------------- the Journey panel
  journeyNow() {
    const u = this.u, D = u.data; if (!D) return null;
    let src;
    if (u.mode === 'pause' || u.mode === 'play') src = srcFromGame(u.game, { playTime: u.playTime, active: u.session.missionNow()?.ctx.def.id || null });
    else { const l = SV.latestSave(); src = l ? srcFromSave(l.save) : emptySrc(); }
    return journeyState(D, src);
  }
  buildJourney(body, res) {
    const J = this.journeyNow(); if (!J) { body.textContent = '…'; return; }
    this.journeyView = buildJourney(body, res, this.u, J, activeProfile());
  }

  // ---------------------------------------------------------------- the game: the "Mission complete" card
  listen(g) {
    g.bus.on('MissionStarted', () => { this.atStart = { money: g.money, dharma: g.progress.dharma, xp: g.progress.xp, side: g.campaign ? g.campaign.sideMet() : null }; });
    const hud = g.hud; const orig = hud.passedScreen.bind(hud);
    hud.passedScreen = (result, def, text, onContinue) => {
      try { this.card(g, result, def, text, onContinue); } catch (e) { console.warn('mission card', e); orig(result, def, text, onContinue); }
    };
  }
  card(g, result, def, text, onContinue) {
    const u = this.u, D = u.data || (g.campaign && g.campaign.data); if (!D) throw new Error('no ui data');
    const lang = g.hud.lang || u.lang; const w = (k) => pw(lang, k);
    // the last act of a big mission: one card for all of its acts (game/acts_chain.js)
    const B = g.acts ? g.acts.whole(def) : null, ids = B ? B.ids : [def.id];
    const src = srcFromGame(g, { playTime: u.playTime });
    const after = journeyState(D, src);
    const passed0 = new Map(src.passed); for (const id of ids) passed0.delete(id);
    const before = journeyState(D, { ...src, passed: passed0, open: null, keep: ids });     // (the mission just passed is counted in both)
    const meta = D.missions.find((m) => m.id === def.id);
    const kind = def.kind || meta?.kind || 'story';
    // what was earned: the purse, Dharma and XP since the start, the things given
    const s0 = this.atStart || { money: g.money, dharma: g.progress.dharma, xp: g.progress.xp };
    if (B && B.side) s0.side = new Set(B.side);
    const earned = []; const dm = Math.round((B ? B.d.money : g.money - s0.money) * 100) / 100, dd = B ? B.d.dharma : g.progress.dharma - s0.dharma, dx = B ? B.d.xp : (g.progress.xp || 0) - (s0.xp || 0);
    const sign = (v) => (v > 0 ? '+' : '−') + Math.abs(v);
    if (dm) earned.push([sign(dm), w('nishka')]);
    if (dd) earned.push([sign(dd), w('dharma')]);
    if (dx > 0) earned.push(['+' + dx, w('xp')]);
    const items = (B ? B.files.map((f) => f.def) : [def]).flatMap((d) => (d.rewards && d.rewards.items) || []); if (items.length) earned.push(['+' + items.length, w(items.length > 1 ? 'items' : 'item')]);
    const chapter = CHAIN.has(kind) ? def.chapter || meta?.chapter || null : null;
    const nx = after.next;
    // the medals (game/medals.js): won this time (new, or again), kept from an earlier try, not yet; the metal of the best
    const M = u.medals; const replay = !!(M && M.replaying(def.id));
    const medalsOf = (d, had, won) => {
      const at = new Set(had), run = new Set(won); const rec = g.hub.missionLog.passed.get(d.id); const best = new Set(rec && rec.medals ? rec.medals : won);
      return (d.medals || []).map((m) => ({ id: m.id, text: text(m.text), state: run.has(m.id) ? (at.has(m.id) ? 'got' : 'new') : best.has(m.id) ? 'kept' : 'no' }));
    };
    const medals = B ? B.files.flatMap((f) => medalsOf(f.def, f.rec.had, f.rec.medals)) : medalsOf(def, g.medalsAtStart && g.medalsAtStart.id === def.id ? g.medalsAtStart.medals : [], result.medals);
    const max = medals.length, got = medals.filter((m) => m.state !== 'no').length;
    // what it opened: work, contests and tales that wait on the map now and did not before
    const opened = !replay && s0.side && g.campaign ? [...g.campaign.sideMet()].filter((id) => !s0.side.has(id) && !ids.includes(id)).map((id) => u.tx(g.campaign.meta(id).title)) : [];
    const closed = () => { this.lastCard = { ...this.lastCard, closed: true }; onContinue(); };
    const info = { id: def.id, ids, lang, title: text(B ? B.title : def.title), acts: B ? `${actWord(lang, 'acts', { n: B.of })} · ${actTime(lang, B.s)}` : '', kind, got, max, earned: replay ? [] : earned.slice(0, 4), opened, before, after, chapter, medals, tier: tierOf(got, max), replay,
      chapterDone: !!(chapter && g.flags.get(chapterFlag(chapter))), nextTitle: '', nextLine: nx && nx.id !== def.id ? curiosity(u.tx(nx.summary)) : '',
      onContinue: () => { closed(); if (M) M.cardClosed(def); },
      onReplay: replay ? () => { closed(); M.again(); } : M && (B ? B.ids : [def.id]).every((id) => M.canReplay(id, g)) ? () => { closed(); M.replay(B ? B.ids[0] : def.id, !!B); } : null };
    g.hud.card.classList.remove('on'); g.hud.cardLeft = 0;          // a start card still fading goes at once
    missionCard(g.hud.screen, info);
    this.lastCard = { id: def.id, ids, acts: info.acts, seconds: B ? B.s : result.seconds, title: info.title, got, run: medals.filter((m) => m.state === 'new' || m.state === 'got').length, max, tier: info.tier, medals: medals.map((m) => m.state), replay, canReplay: !!info.onReplay,
      earned: info.earned, opened, before: before.story.pct, after: after.story.pct, sideBefore: before.side.done, sideAfter: after.side.done, chapter, chapterDone: info.chapterDone, next: nx ? nx.id : null, nextLine: info.nextLine, closed: false };
    this.atStart = null;
  }

  // ---------------------------------------------------------------- test hooks (window.__preview.ui.profiles)
  testApi() {
    const self = this, u = this.u;
    return {
      list: () => listProfiles().map((p) => ({ id: p.id, name: p.name, crest: p.crest, color: p.color, ns: p.ns, summary: p.summary, cloud: p.cloud })),
      active: () => activeProfile()?.id || null,
      create: (name, crest) => { const p = createProfile({ name, crest, color: CREST_COLOR[crest] }); if (p) self.applyProfile(); return p ? p.id : null; },
      switchTo: (id) => { if (!setActive(id)) return false; self.applyProfile(); if (u.mode === 'menu' || u.mode === 'title') u.render(); return true; },
      remove: (id) => { self.remove(id); return true; },
      reload: () => reloadProfiles().list.length,
      setSetting: (k, v) => { u.setSetting(k, v); return u.settings[k]; },
      // the running mission passed now, as if its last objective were met (the card comes when its last words end)
      finishMission: () => { const g = u.game; const r = g && g.runner; if (!r || !r.ctx || r.state !== 'stage') return false; r.dialogue.stopAll(); r.pass(); return true; },
      card: () => (self.lastCard ? { ...self.lastCard, shown: !!document.querySelector('.g-screen.on.pf-done') } : null),
      journey: () => { const J = self.journeyNow(); if (!J) return null; return { pct: J.story.pct, done: J.story.done, total: J.story.total, chapterNow: J.chapterNow, next: J.next ? J.next.id : null,
        side: J.side, medals: J.medals, band: J.band, money: J.money, playTime: J.playTime, chapters: J.chapters.map((c) => ({ n: c.n, state: c.state, done: c.done, total: c.total })),
        missions: Object.fromEntries(J.chapters.flatMap((c) => c.missions.map((x) => [x.id, x.state]))) }; },
    };
  }
}

// ---------------------------------------------------------------- the look: dark see-through panels, a gold line, one type scale (11 / 14 / 18 / 24)
let cssDone = false;
function injectCss() {
  if (cssDone) return; cssDone = true;
  const s = document.createElement('style'); s.id = 'profile-css';
  s.textContent = `
  .pf-badge { --pc: #e0ad4f; flex: none; display: inline-grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--pc); background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--pc) 70%, #fff), var(--pc) 60%, color-mix(in srgb, var(--pc) 70%, #000)); color: #1b1108; box-shadow: 0 0 0 2px rgba(20, 14, 8, 0.9), 0 0 0 3px color-mix(in srgb, var(--pc) 60%, transparent); }
  .pf-badge .pf-crest { width: 64%; height: 64%; }
  .pf-badge.big { width: 46px; height: 46px; }
  .pf-chip { position: absolute; top: 14px; right: max(16px, 3vw); z-index: 4; display: flex; align-items: center; gap: 9px; padding: 5px 14px 5px 5px; border: 1px solid var(--u-line); border-radius: 999px; background: rgba(14, 10, 6, 0.74); color: var(--u-ink); font: 600 14px/1 var(--sans); cursor: pointer; backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
  .ui-layer.hi .pf-chip { font-family: var(--deva); }
  .pf-chip .pf-badge { width: 30px; height: 30px; }
  .pf-chip span { max-width: 9em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pf-chip i { font-style: normal; font-size: 11px; color: var(--u-gold); }
  .pf-chip:hover, .pf-chip.pressed { border-color: var(--u-gold); }
  /* first launch: who is playing */
  .pf-who { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: radial-gradient(ellipse at center, rgba(14, 10, 6, 0.45), rgba(6, 4, 2, 0.85)); animation: ufade 0.5s; }
  .pf-box { width: min(460px, 92vw); padding: 22px 24px; background: rgba(14, 10, 6, 0.82); border: 1px solid var(--u-line); border-radius: 8px; box-shadow: 0 24px 70px rgba(0, 0, 0, 0.6); text-align: center; backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
  .pf-box h2 { margin: 0 0 16px; font: 400 24px/1.2 var(--disp); letter-spacing: 0.04em; color: #fbf0d6; }
  .pf-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 12px; } .pf-head h2 { margin: 0 !important; text-align: left; }
  .pf-lang { display: flex; flex: none; gap: 8px; }
  .pf-lbtn { min-width: 76px; min-height: 48px; padding: 0 12px; border: 1px solid rgba(217, 164, 65, 0.4); border-radius: 6px; background: none; color: var(--u-dim); font: 600 15px/1 var(--sans); cursor: pointer; }
  .pf-lbtn.on { border-color: var(--u-gold2); background: rgba(224, 173, 79, 0.22); color: #fff; } .pf-lbtn.focus { box-shadow: 0 0 0 2px rgba(243, 208, 138, 0.5); }
  .ui-layer.hi .pf-box h2 { font-family: var(--deva); font-weight: 600; }
  .pf-name { display: flex; align-items: center; gap: 12px; padding: 0 4px 0 14px; border: 1px solid rgba(217, 164, 65, 0.45); border-radius: 6px; background: rgba(0, 0, 0, 0.35); }
  .pf-name:focus-within { border-color: var(--u-gold2); box-shadow: 0 0 0 2px rgba(243, 208, 138, 0.3); }
  .pf-name span { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--u-dim); }
  .pf-name input { flex: 1; min-width: 0; height: 44px; border: 0; outline: 0; background: none; color: #fff; font: 600 18px/1 var(--sans); user-select: text; -webkit-user-select: text; }
  .pf-crests { display: flex; justify-content: center; gap: 10px; margin: 16px 0 18px; flex-wrap: wrap; }
  .pf-cbtn { padding: 4px; border: 2px solid transparent; border-radius: 50%; background: none; cursor: pointer; transition: transform 0.15s, border-color 0.15s; }
  .pf-cbtn .pf-badge { width: 46px; height: 46px; opacity: 0.6; transition: opacity 0.15s; }
  .pf-cbtn.on { border-color: var(--u-gold2); transform: scale(1.08); }
  .pf-cbtn.on .pf-badge, .pf-cbtn:hover .pf-badge, .pf-cbtn.focus .pf-badge { opacity: 1; }
  .pf-cbtn.focus { box-shadow: 0 0 0 2px rgba(243, 208, 138, 0.4); }
  .pf-btns { display: flex; gap: 10px; justify-content: center; }
  .pf-btns .ui-btn { min-width: 130px; padding: 12px 22px; font-size: 18px; }
  /* the players */
  .pf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; max-width: 900px; }
  .pf-card { position: relative; display: flex; align-items: stretch; border: 1px solid var(--u-line); border-radius: 8px; background: rgba(14, 10, 6, 0.72); overflow: hidden; }
  .pf-card.on { border-color: var(--u-gold); box-shadow: inset 3px 0 0 var(--u-gold2); }
  .pf-main { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 0; background: none; cursor: pointer; text-align: left; }
  .pf-main div { min-width: 0; flex: 1; }
  .pf-main b { display: block; font: 400 18px/1.2 var(--disp); color: #fbf0d6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ui-layer.hi .pf-main b { font-family: var(--deva); }
  .pf-main small { display: block; margin-top: 4px; font-size: 11px; color: var(--u-dim); }
  .pf-main em { font-style: normal; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--u-gold2); }
  .pf-main.focus, .pf-main:hover { background: linear-gradient(90deg, rgba(224, 173, 79, 0.18), transparent); }
  .pf-edit { flex: none; padding: 0 14px; border: 0; border-left: 1px solid var(--u-line); background: rgba(0, 0, 0, 0.2); cursor: pointer; font-size: 14px; color: var(--u-dim); }
  .pf-edit.focus, .pf-edit:hover { color: var(--u-gold2); background: rgba(224, 173, 79, 0.12); }
  .pf-new { align-items: center; justify-content: center; gap: 12px; min-height: 72px; border-style: dashed; cursor: pointer; color: var(--u-dim); font-size: 14px; }
  .pf-new b { font-weight: 600; } .pf-plus { font-size: 24px; color: var(--u-gold); }
  .pf-new.focus, .pf-new:hover { border-color: var(--u-gold); color: var(--u-ink); }
  .pf-full { color: var(--u-dim); font-size: 14px; }
  .pf-modal .pf-box { text-align: left; } .pf-modal .md-btns { justify-content: space-between; }
  .pf-del { border-color: #a5463a; color: #f0b4a8; }
  /* the journey */
  .p-body.jy { display: flex; flex-direction: column; gap: 14px; }
  .p-body.jy > * { flex: none; }
  .jy-top { display: flex; flex-wrap: wrap; gap: 10px; }
  .jy-who, .jy-stat, .jy-card { background: rgba(14, 10, 6, 0.72); border: 1px solid var(--u-line); border-radius: 8px; }
  .jy-who { display: flex; align-items: center; gap: 10px; padding: 8px 16px 8px 8px; }
  .jy-who b { font: 400 18px/1.1 var(--disp); color: #fbf0d6; max-width: 9em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ui-layer.hi .jy-who b { font-family: var(--deva); }
  .jy-stat { padding: 8px 14px; min-width: 84px; }
  .jy-stat > small { display: block; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--u-dim); }
  .ui-layer.hi .jy-stat > small { letter-spacing: 0.02em; }
  .jy-stat > b { display: flex; align-items: center; gap: 6px; margin-top: 4px; font: 400 18px/1 var(--disp); color: var(--u-gold2); white-space: nowrap; }
  .ui-layer.hi .jy-stat > b { font-family: var(--deva); }
  .jy-stat > b small { font: 400 11px/1 var(--sans); color: var(--u-dim); }
  .jy-ring { --p: 0; width: 18px; height: 18px; border-radius: 50%; background: radial-gradient(closest-side, #1a130b 58%, transparent 60%), conic-gradient(var(--u-gold2) calc(var(--p) * 1%), rgba(255, 255, 255, 0.14) 0); }
  .jy-star { color: var(--u-gold2); }
  .jy-band { width: 10px; height: 10px; border-radius: 50%; background: #b9a888; }
  .jy-band.b-cruel { background: #c8443a; } .jy-band.b-crooked { background: #d9853a; } .jy-band.b-upright { background: #8fc36a; } .jy-band.b-righteous { background: #f3d08a; box-shadow: 0 0 8px #f3d08a; }
  .jy-path { display: flex; overflow-x: auto; padding: 10px 8px 22px; scrollbar-width: none; scroll-behavior: smooth; }
  .jy-path::-webkit-scrollbar { display: none; }
  .jy-node { position: relative; flex: none; width: 58px; height: 46px; padding: 0; border: 0; background: none; cursor: pointer; display: flex; justify-content: center; }
  .jy-node::before { content: ""; position: absolute; top: 20px; right: 50%; width: 100%; height: 3px; background: rgba(217, 164, 65, 0.25); }
  .jy-node:first-child::before { display: none; }
  .jy-node.done::before, .jy-node.now::before { background: linear-gradient(90deg, #c98f2e, #f3d08a); }
  .jy-node > b { position: relative; z-index: 1; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; border: 2px solid rgba(217, 164, 65, 0.4); background: #17110a; font: 600 16px/1 var(--disp); color: var(--u-mute); transition: transform 0.15s; }
  .jy-node.done > b { background: linear-gradient(#e8b85c, #c98f2e); border-color: #f3d08a; color: #1b1108; }
  .jy-node.now > b { --p: 0; border: 0; background: radial-gradient(closest-side, #241a0e 82%, transparent 84%), conic-gradient(var(--u-gold2) calc(var(--p) * 1%), rgba(217, 164, 65, 0.3) 0); color: #fff; box-shadow: 0 0 0 4px rgba(224, 173, 79, 0.22), 0 0 18px rgba(224, 173, 79, 0.55); animation: jypulse 2.2s ease-in-out infinite; }
  .jy-node.locked > b { opacity: 0.55; }
  .jy-node.sel > b { transform: scale(1.14); outline: 2px solid #fff; outline-offset: 3px; }
  .jy-node.focus > b { outline: 2px solid var(--u-gold2); outline-offset: 3px; }
  html[lang="hi"] .jy-node small { margin-top: 5px; }
  .jy-node small { position: absolute; top: 46px; left: 50%; transform: translateX(-50%); font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--u-gold2); white-space: nowrap; }
  @keyframes jypulse { 0%, 100% { box-shadow: 0 0 0 4px rgba(224, 173, 79, 0.22), 0 0 14px rgba(224, 173, 79, 0.4); } 50% { box-shadow: 0 0 0 7px rgba(224, 173, 79, 0.12), 0 0 24px rgba(224, 173, 79, 0.7); } }
  .jy-main { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(220px, 1fr); gap: 14px; align-items: start; }
  .jy-card { padding: 12px 16px; }
  .jy-ch header { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 6px; }
  .jy-ch header small { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--u-gold); }
  .ui-panel .jy-ch h3 { flex: 1; font-size: 24px; }
  .jy-count { font: 600 14px/1 var(--sans); color: var(--u-dim); }
  .jy-ms { list-style: none; margin: 0; padding: 0; }
  .jy-ms li { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-top: 1px solid rgba(217, 164, 65, 0.12); font-size: 14px; color: var(--u-ink); }
  .jy-ms li.act { padding: 5px 0 5px 26px; border-top: 0; font-size: 13px; color: var(--u-dim); } .jy-ms li.act > i { width: 9px; height: 9px; }
  .jy-ms li > i { flex: none; width: 14px; height: 14px; border-radius: 50%; border: 2px solid rgba(217, 164, 65, 0.4); }
  .jy-ms li.done > i { background: var(--u-gold); border-color: var(--u-gold2); }
  .jy-ms li.now > i { border-color: var(--u-gold2); box-shadow: 0 0 10px rgba(243, 208, 138, 0.8); background: #fff6df; }
  .jy-ms li.open > i { border-color: var(--u-gold2); }
  .jy-ms li.locked { color: var(--u-mute); }
  .jy-ms li > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .jy-ms li.now > span { color: #fff; font-weight: 600; }
  .jy-ms li > em { flex: none; font-style: normal; letter-spacing: 2px; }
  .jy-ms li > em i { font-style: normal; color: var(--u-gold2); } .jy-ms li > em i.off { color: rgba(243, 208, 138, 0.22); }
  .jy-ms li > em.now { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--u-gold2); }
  .jy-aside { display: flex; flex-direction: column; gap: 12px; }
  .jy-next { border-color: var(--u-gold); background: linear-gradient(160deg, rgba(224, 173, 79, 0.16), rgba(14, 10, 6, 0.78) 60%); }
  .jy-next small { display: block; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--u-gold); }
  .jy-next b { display: block; margin-top: 6px; font: 400 18px/1.2 var(--disp); color: #fff; }
  .ui-layer.hi .jy-next b { font-family: var(--deva); font-weight: 600; }
  .jy-next p { margin: 6px 0 0; font-size: 14px; line-height: 1.35; color: var(--u-dim); }
  .jy-sidebox h5 { margin: 10px 0 2px; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--u-gold); }
  .jy-kv { display: flex; justify-content: space-between; gap: 10px; padding: 4px 0; font-size: 14px; color: var(--u-dim); }
  .jy-kv b { color: var(--u-ink); font-weight: 600; }
  @media (max-width: 700px) { .jy-main { grid-template-columns: 1fr; } }
  @media (max-height: 500px) { .jy-stat { padding: 6px 12px; } .jy-top { gap: 8px; } .p-body.jy { gap: 10px; } .jy-path { padding-bottom: 16px; } .pf-box { padding: 16px 20px; } .pf-box h2 { margin-bottom: 12px; } .pf-crests { margin: 12px 0 14px; } }
  /* the mission complete card (in the HUD's pass screen) */
  body:has(.g-screen.on.pf-done) #hero-ui, body:has(.g-screen.on.pf-done) .ui-pausebtn, body:has(.g-screen.on.pf-done) #run, body:has(.g-screen.on.pf-done) :is(.g-dharma, .g-feed, #minimap, .g-top, #labels) { visibility: hidden; }   /* the card alone: no touch buttons over it */
  .g-screen.pf-done { background: radial-gradient(ellipse at center, rgba(20, 14, 6, 0.35), rgba(6, 4, 2, 0.8)); }
  .pfc { width: min(440px, 92vw); max-height: 94vh; overflow: auto; padding: 20px 24px 18px; background: rgba(14, 10, 6, 0.86); border: 1px solid rgba(217, 164, 65, 0.5); border-radius: 10px; box-shadow: 0 24px 70px rgba(0, 0, 0, 0.65); text-align: center; color: var(--u-ink); font-family: var(--sans); animation: pfcin 0.5s cubic-bezier(0.2, 0.8, 0.2, 1); }
  #game-ui.hi .pfc { font-family: var(--deva), var(--sans); }
  @keyframes pfcin { from { opacity: 0; transform: translateY(16px) scale(0.97); } to { opacity: 1; transform: none; } }
  .pfc-k { display: block; font-size: 11px; font-weight: 700; letter-spacing: 0.24em; text-transform: uppercase; color: var(--u-gold2); }
  #game-ui.hi .pfc-k { letter-spacing: 0.04em; font-size: 14px; }
  .g-screen .pfc h2 { margin: 8px 0 4px; font: 400 24px/1.2 var(--disp); color: #fff; }
  #game-ui.hi .pfc h2 { font-family: var(--deva); font-weight: 600; }
  .g-screen .pfc .pfc-acts { margin: 0 0 6px; font-size: 14px; color: var(--u-dim); }
  .pfc-stars { font-size: 24px; letter-spacing: 6px; }
  .pfc-stars i { font-style: normal; display: inline-block; color: var(--u-gold2); text-shadow: 0 0 12px rgba(243, 208, 138, 0.7); animation: pfpop 0.45s both; }
  .pfc-stars i:nth-child(2) { animation-delay: 0.15s; } .pfc-stars i:nth-child(3) { animation-delay: 0.3s; }
  .pfc-stars i.off { color: rgba(243, 208, 138, 0.2); text-shadow: none; }
  @keyframes pfpop { from { opacity: 0; transform: scale(0.3); } 70% { transform: scale(1.25); } to { opacity: 1; transform: none; } }
  .pfc-earn { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 12px 0 14px; }
  .pfc-earn span { padding: 5px 12px; border: 1px solid rgba(224, 173, 79, 0.4); border-radius: 999px; background: rgba(224, 173, 79, 0.12); font-size: 14px; color: var(--u-dim); }
  .pfc-earn b { color: #fff; }
  .pfc-new { margin: 0 0 14px; font-size: 14px; line-height: 1.5; color: var(--u-ink); } .pfc-new small { display: block; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #8fcdee; }
  .pfc-new span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pfc-new em { font-style: normal; color: var(--u-dim); }
  .pfc-prog { text-align: left; }
  .pfc-row { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--u-dim); }
  .pfc-row b { font: 600 18px/1 var(--sans); letter-spacing: 0; color: var(--u-gold2); }
  .pfc-bar { height: 8px; border-radius: 4px; background: rgba(255, 255, 255, 0.1); overflow: hidden; }
  .pfc-bar i { display: block; height: 100%; border-radius: 4px; background: linear-gradient(90deg, #c98f2e, #f3d08a); box-shadow: 0 0 10px rgba(243, 208, 138, 0.6); transition: width 1.3s cubic-bezier(0.2, 0.7, 0.2, 1); }
  .pfc-nodes { display: flex; justify-content: center; gap: 7px; margin-top: 12px; }
  .pfc-nodes i { width: 12px; height: 12px; border-radius: 50%; border: 2px solid rgba(217, 164, 65, 0.4); }
  .pfc-nodes i.done { background: var(--u-gold); border-color: var(--u-gold2); }
  .pfc-nodes i.now { border-color: var(--u-gold2); }
  .pfc-nodes i.just { border-color: #fff; background: #f3d08a; box-shadow: 0 0 12px #f3d08a; animation: pfpop 0.6s 1.2s both; }
  .pfc-ch { margin-top: 8px; text-align: center; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--u-dim); }
  .pfc-ch b { color: var(--u-gold2); }
  .pfc-next { margin-top: 14px; padding: 12px 0 0; border-top: 1px solid rgba(217, 164, 65, 0.22); text-align: left; animation: ufade 0.6s 1.6s both; }
  .pfc-next small { display: block; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--u-gold); }
  .pfc-next b { display: block; margin-top: 4px; font: 400 18px/1.2 var(--disp); color: #fff; }
  #game-ui.hi .pfc-next b { font-family: var(--deva); font-weight: 600; }
  .pfc-next p { margin: 4px 0 0; font-size: 14px; line-height: 1.35; font-style: italic; color: var(--u-dim); }
  .pfc .btns { margin-top: 16px; display: flex; justify-content: center; }
  .pfc .g-btn { min-width: 160px; padding: 12px 24px; font-size: 18px; }
  /* a phone held sideways: two columns (what was earned | the progress and the next mission), Continue below */
  @media (max-height: 500px) {
    .pfc { width: min(720px, 94vw); display: grid; grid-template-columns: 1fr 1fr; column-gap: 26px; align-items: start; padding: 14px 22px 12px; }
    .pfc-k, .g-screen .pfc h2, .g-screen .pfc .pfc-acts, .pfc-stars, .pfc-earn { grid-column: 1; }
    .pfc-new { grid-column: 2; grid-row: 4 / 6; margin: 10px 0 0; padding-top: 8px; border-top: 1px solid rgba(224, 173, 79, 0.25); min-width: 0; }
    .pfc-prog { grid-column: 2; grid-row: 1 / 4; margin-top: 4px; } .pfc-next { grid-column: 2; grid-row: 4 / 6; margin-top: 8px; padding-top: 8px; }
    .pfc .btns { grid-column: 1 / -1; margin-top: 10px; }
    .g-screen .pfc h2 { font-size: 22px; } .pfc-stars { font-size: 20px; } .pfc-earn { margin: 8px 0 0; } .pfc-earn span { font-size: 13px; padding: 4px 10px; }
    .pfc-nodes { margin-top: 8px; } .pfc .g-btn { padding: 10px 22px; font-size: 16px; }
    /* the medals of a whole big mission (five or more): in two columns over the full width, what was earned beside the buttons */
    .pfc.many { padding: 10px 22px; } .pfc.many .pfc-prog { grid-row: 1 / 3; } .pfc.many .pfc-new, .pfc.many .pfc-next { grid-row: 3 / 5; margin-top: 2px; } .pfc.many .pfc-same { grid-row: 1 / 5; }
    .pfc.many h2 { margin: 4px 0 2px; } .pfc.many .pfc-acts { margin: 0; } .pfc.many .pfc-new { line-height: 1.3; } .pfc.many .pfc-nodes { margin-top: 6px; } .pfc.many .pfc-ch { margin-top: 4px; }
    .g-screen .pfc.many .pfc-stars { grid-column: 1 / -1; grid-row: 5; max-width: none; width: 100%; display: grid; grid-template-columns: 1fr 1fr; column-gap: 26px; margin: 4px 0 0; }
    .pfc.many .pfc-earn { grid-row: 6; align-self: center; } .pfc.many .btns { grid-column: 2; grid-row: 6; margin-top: 8px; } .pfc.many:not(:has(.pfc-earn)) .btns { grid-column: 1 / -1; }
    .pfc.many .g-btn { min-width: 0; flex: 1; }
    /* seven to nine medals (three acts): two lines of what is new on the map; and if it is still too long, the buttons stay in sight */
    .pfc.many:has(.pfc-stars li:nth-child(7)) .pfc-new :is(span:nth-of-type(n+3), em) { display: none; } .pfc.many .btns { position: sticky; bottom: -2px; z-index: 1; }
  }
  `;
  document.head.appendChild(s);
}
