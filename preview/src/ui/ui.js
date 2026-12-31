// The screens round the world (doc 11): title, the opening, main menu, chapters, loading, pause, the pause map (C7),
// the journal Smriti (C8), settings (C14-C16), saves (C11) and credits.  DOM over the 3D view; keyboard, mouse,
// gamepad (Gamepad API) and touch.  main.js asks it each frame whether the world is frozen and whether it moves the
// camera (title flight, opening shots).  URL flags: ?title=1 always shows the title; ?skipintro=1, ?mission=... or
// ?title=0 go straight into play as before (and so does a browser driven by a test, navigator.webdriver, unless ?title=1).
import { whenDrawn } from '../render/when_drawn.js'; import { pauseNextRow, stuckRetry, stuckWord, canLeave, leaveWork } from '../game/progress_ui.js';
import { pickContinue, pickSlot, saveFailed, tickQuietSave, watchLoading, savesCss, sw as saveWord, heroKit, restoreKit, savesTestApi, fileRow, horseBack } from './saves_safe.js';     // saves that do not lose the game (doc 21 P4)      // the pause menu's "Next" line in free roam
import { MedalsUi } from './medals_ui.js';
import { KirtiUi } from './kirti_ui.js';
import { SabhaUi } from '../net/sabha_ui.js';               // "Play together": rooms, bouts, races (docs/design/19-multiplayer.md)                 // Kirti, the compendium and its percent (doc 18 MS6)
import { S, INTRO, TIPS, CREDITS, CREDITS_HI, POI_HI, COLD_OPEN, ENDINGS } from './strings.js';
import { EndingScene } from '../game/ending_scene.js';          // what the four endings show
import { darkUntil } from '../game/dark.js';
import { variant } from '../game/endings.js';
import { ColdOpen, EndingCam, endingCards, buildPath, renderEnding } from './story.js';
import { foundEndings, endingsShown, knowEndings, reachedChapter, CHAIN } from '../game/campaign.js';
import { loadSettings, storeSettings, applyCss, pickLanguage, defaults } from './settings.js';
import * as SV from './saves.js';
import { PauseMap, iconCanvas, routeCanvas } from './map.js';
import { activePad, deadZone } from './padpick.js';
import { BLIP_KINDS, kindLabel, RADAR_WORDS } from './radar_kinds.js';
import { gpsRoute, heatCircle } from './radar.js';
import { showsRoute } from './guidance.js';
import './guide_words.js';
import { TitleCam, IntroCam, SHOTS, lineSeconds } from './cine.js';
import { Session } from './session.js';
import { textOf } from '../game/mission.js';
import { lastChapter, closingWord } from '../game/closing.js';
import { HI } from '../game/text.js';
import { loadDevanagari } from '../game/hud.js';
import { asides } from '../game/subpages.js';                // how somebody says his line: an aside, no brackets
import { audio } from '../audio/audio.js';
import { spoken } from '../audio/spoken.js';
import { installTaps } from './tap.js';
import { buildControlsPage } from './controls_page.js';
import { ProfileUi } from './profile_ui.js';          // player profiles, the Journey, the mission complete card
import { PW } from './profile_words.js';
import './access_words.js';                                 // the words of the Access settings and the aim assist
import './hudmode_words.js';                                // the words of the HUD modes and the touch layout editor
import { openTouchEditor, touchEditor } from './touch_editor.js';   // Settings > Touch layout
import { loadLayout } from './touch_layout.js';
import { watchMore } from './more.js';                       // a list that goes on below says so
import { titleContinue, titleKey } from './session_ui.js';   // Continue first on the title (doc 18 OB7)
import { RW, buildReport } from './report.js';               // Report a problem: what the game noted, the player's words, a copy or a file
import { paperLinks, buildPaper } from './papers.js';         // the privacy policy and the licences (store app)
import { installSuspend, restoreHeat } from './resume.js';     // the suspend save when the app is put away (doc 18 MO1)
import { ow } from './opening_words.js';                  // the first minutes: the fight at the gate, the title card
import { FIGHT, openingCss } from './coldfight.js';
import { makeEve, eveCard, EVE } from './eve.js';                // "The eve of the last day" after an ending (doc 18 CE5)
import { activeEntry } from '../game/heroes_rules.js';
import { OB6 } from '../game/endcards.js';                        // "Your deeds will decide how this story ends." (doc 18 OB6)
import { ew } from '../game/endcards_words.js';
import { installPadMode, keysMode, notePad, glyph, setPadLang } from './padmode.js';   // touch / keys / a controller (doc 18 MO7)
import { padw } from './pad_words.js';
const MARK_NEAR = 12, MARK_FAR = 25;                       // the player's mark on the map goes when he comes this near (m), once he was farther off
const TITLE_S = 2.6;                                       // the RATHAYUGA card after the cold open's question (doc 18 OB1)

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FIRST = 'ch01_school_of_arms';           // the story starts here (New game, chapter 1 of the Chapters menu)
const PAUSE_TABS = ['map', 'journal', 'path', 'journey', 'settings', 'save', 'load', 'controls'];
const chapterSlot = (n) => `chapter_${String(n).padStart(2, '0')}`;

// a chariot wheel: twelve spokes, rim studs (the emblem, the loading and the saving sign)
export function wheelSvg(cls = '') {
  let sp = '', st = '';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    sp += `<line x1="${(c * 9).toFixed(2)}" y1="${(s * 9).toFixed(2)}" x2="${(c * 37).toFixed(2)}" y2="${(s * 37).toFixed(2)}"/>`;
    const b = a + Math.PI / 12; st += `<circle cx="${(Math.cos(b) * 44).toFixed(2)}" cy="${(Math.sin(b) * 44).toFixed(2)}" r="2.2"/>`;
  }
  return `<svg class="wheel ${cls}" viewBox="-50 -50 100 100" aria-hidden="true"><g fill="none" stroke="currentColor"><circle r="44" stroke-width="6"/><circle r="37.5" stroke-width="1.6"/>` +
    `<g stroke-width="3.2" stroke-linecap="round">${sp}</g><circle r="12" stroke-width="2"/></g><g fill="currentColor"><circle r="6.5"/>${st}</g></svg>`;
}

export function createUi(ctx) { return new Ui(ctx); }

class Ui {
  // ctx: { params, base, state, world(), manifest(), game(), gameApi(), camera, looks, setView, setQuality, setAutoQuality,
  //        quality(), tune, placeKm, loadAroundKm, timeName(), setTimeName(), look(dx, dy), errors }
  constructor(ctx) {
    this.c = ctx; this.P = ctx.params;
    this.prof = new ProfileUi(this);          // before the settings: they are the active player's
    this.settings = loadSettings(null);
    audio.setVolumes(this.settings);
    this.lang = pickLanguage(this.settings, this.P);
    const force = this.P.get('title') === '1';
    this.direct = !force && (this.P.has('skipintro') || this.P.has('mission') || this.P.get('title') === '0' || navigator.webdriver === true);
    this.mode = 'boot'; this.stack = []; this.memory = []; this.playTime = 0; this.unsaved = 99; this.waypoint = null; this.saving = 0;          // (unsaved: seconds played since the last save)
    this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'kb';
    installPadMode(); setPadLang(this.lang);
    this.data = null;
    this.dataP = fetch(ctx.base + 'game/ui_data.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    this.session = new Session({ game: ctx.game, gameApi: ctx.gameApi, state: ctx.state, get world() { return ctx.world(); }, manifest: ctx.manifest,
      placeKm: ctx.placeKm, loadAroundKm: ctx.loadAroundKm, timeName: ctx.timeName, setTimeName: ctx.setTimeName });
    this.titleCam = new TitleCam({ get world() { return ctx.world(); }, manifest: ctx.manifest, camera: ctx.camera, looks: ctx.looks });
    this.introCam = new IntroCam({ get world() { return ctx.world(); }, camera: ctx.camera, looks: ctx.looks, state: ctx.state });
    this.cold = new ColdOpen(this);
    this.medals = new MedalsUi(this);          // medals that stack, Replay, the Next card, the Chronicle (medals_ui.js)
    this.sabha = new SabhaUi(this);            // Play together: the Sabha's panel (net/sabha_ui.js)
    this.kirti = new KirtiUi(this);            // Kirti: the compendium page, the toast of a whole percent (kirti_ui.js)

    this.root = el('div', 'ui', document.body); this.root.id = 'ui';
    this.layer = el('div', 'ui-layer', this.root);
    // a soft sound for every button pressed in the menus (Back sounds lower; the arrows of a setting tick in adjust)
    this.layer.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && !b.classList.contains('arr')) audio.ui(b.dataset.ui === 'back' ? 'back' : 'confirm'); }, true);
    this.fade = el('div', 'ui-fade', this.root);
    this.savingEl = el('div', 'ui-saving', this.root, `${wheelSvg('spin')}<span></span>`);
    this.pauseBtn = el('button', 'ui-pausebtn', document.body, '<i></i><i></i>'); this.pauseBtn.type = 'button'; this.pauseBtn.setAttribute('aria-label', 'Pause');
    this.pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); if (this.mode === 'play') this.pause(); });
    applyCss(this.settings); this.applyTune();
    this.setupLoading();
    this.setupInput();
    installTaps();              // touch: every control answers the tap at once (src/ui/tap.js)
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'play' && !this.direct) this.pause(); });
    installSuspend(this);
    window.__rathayugaBack = () => this.osBack();     // the phone's Back in the Android app (android/ MainActivity.java)
    addEventListener('resize', () => { this.needRender = 2; });
  }
  t(k) { return (S[this.lang] && S[this.lang][k]) || S.en[k] || (PW[this.lang] && PW[this.lang][k]) || PW.en[k] || k; }
  tx(obj) { if (!obj) return ''; return textOf(obj, (key, t) => (this.lang === 'hi' ? HI[key] ?? t.hi ?? null : null)); }
  get game() { return this.c.game(); }
  lt(o) { return o ? (o[this.lang] || o.en) : ''; }

  // ================================================================ hooks of main.js
  // the world is loaded: show the title (or go straight into play)
  async booted() {
    this.data = await this.dataP; knowEndings(this.data);
    this.stopTips();
    const g = this.game;
    if (g) {
      g.hud.setLang(this.lang);
      const prev = g.hud.onLang; g.hud.onLang = (l) => { prev && prev(l); if (l !== this.lang) { this.lang = l; this.settings.language = l; storeSettings(this.settings); this.render(); } };
      this.listenGame(g);
      g.onEnding = (end) => this.playEnding(end);
    }
    this.applyQuality(true);
    this.applyPerf();
    document.documentElement.lang = this.lang;
    if (this.direct) { this.setMode('play'); return; }
    this.c.setTimeName('evening');
    this.prof.refreshSummary();
    this.setMode(this.prof.needWho() ? 'who' : 'title');       // first launch: who is playing
  }
  // true: the world stands still (pause, loading)
  // (also a full panel of the main menu: it covers the world, so the world is not drawn behind it)
  frozen() { return this.mode === 'pause' || this.mode === 'loading' || (this.mode === 'menu' && this.stack.length > 1); }
  // per frame: play time, autosave timer, the camera of the title and the opening (true: the UI placed the camera)
  update(dt) {
    tickQuietSave(this, dt);                // quiet free play is saved every five minutes (saves_safe.js)
    if (this.mode === 'play' && this.cold.fight.on) this.cold.fight.update(dt);       // the cold open's fight (coldfight.js)
    if (this.mode === 'play') this.unsaved += dt; if (this.mode === 'play' && !this.game?.inputLocked?.()) this.playTime += dt;
    if (this.mode === 'play' && this.waypoint) this.reachMark();
    if (this.mode === 'title' || this.mode === 'menu' || this.mode === 'who') { this.titleCam.update(dt); return true; }
    if (this.mode === 'intro') { if (!this.cold.update(dt)) this.introCam.update(dt); return true; }
    if (this.mode === 'ending') { if (this.endingCam) this.endingCam.update(dt); this.tickEnding(dt); return true; }
    if (this.mode === 'loading' || (this.mode === 'pause' && this.camHold)) return true;
    return false;
  }
  // while frozen the picture is drawn again only when needed (a save picture, a new window size)
  wantsRender() { return !this.frozen() || this.thumbWanted || this.needRender > 0; }
  // a picture that has to be drawn now (a save picture, a new window size, the world behind a menu just opened)
  mustDraw() { return !!this.thumbWanted || this.needRender > 0; }
  afterRender(canvas) {
    if (this.needRender > 0) this.needRender--;
    const want = this.thumbWanted; if (!want) return; this.thumbWanted = null;
    const [w, h] = (this.data && this.data.ui.save.thumbnail_px) || [320, 180];
    try {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
      const r = canvas.width / canvas.height, rr = w / h; let sw = canvas.width, sh = canvas.height, sx = 0, sy = 0;
      if (r > rr) { sw = sh * rr; sx = (canvas.width - sw) / 2; } else { sh = sw / rr; sy = (canvas.height - sh) / 2; }
      x.drawImage(canvas, sx, sy, sw, sh, 0, 0, w, h);
      // (read back and packed when the graphics card says that this picture is finished: asked for before, the page stood still until it was, 0.1 s and more at every checkpoint, seconds on a slow card)
      const pack = () => { try { c.toBlob((b) => { if (!b) { want(null); return; } const r = new FileReader(); r.onload = () => want(r.result); r.onerror = () => want(null); r.readAsDataURL(b); }, 'image/jpeg', 0.62); } catch { want(null); } };
      whenDrawn(canvas.getContext('webgl2'), pack);
    } catch { want(null); }
  }
  thumbnail() {
    return new Promise((ok) => { let done = false; this.thumbWanted = (d) => { if (!done) { done = true; ok(d); } }; setTimeout(() => { if (!done) { done = true; this.thumbWanted = null; ok(null); } }, 8000); });
  }

  // ================================================================ modes
  setMode(m) {
    const was = this.mode; this.mode = m;
    document.body.classList.toggle('ui-on', m !== 'play');
    document.body.classList.toggle('ui-intro-on', m === 'intro' || m === 'ending');
    document.body.classList.toggle('ui-title-on', m === 'title' || m === 'menu' || m === 'who');
    if (m === 'play') { this.c.setView('follow'); this.c.looks.overview = false; }
    else if (m === 'title' || m === 'menu' || m === 'who' || m === 'intro' || m === 'ending') this.c.setView('free');
    if (m === 'pause' && was !== 'pause') this.needRender = 1;
    this.render();
  }
  pause(tab) {
    if (this.mode !== 'play' || this.cold.fight.on) return;
    this.stack = tab ? ['pause', tab] : ['pause'];
    audio.ui('pause');
    this.setMode('pause');
  }
  resume() { audio.ui('resume'); this.stack = []; this.closeMap(); this.setMode('play'); }

  // ================================================================ rendering
  render() {
    this.closeMap(true);
    if (this.lang === 'hi') loadDevanagari();
    this.layer.innerHTML = ''; this.layer.className = 'ui-layer ' + (this.lang === 'hi' ? 'hi ' : '') + 'm-' + this.mode;
    this.view = null; this.modal = null;
    if (this.mode === 'title') this.view = this.renderTitle();
    else if (this.mode === 'menu') this.view = this.renderMenuStack();
    else if (this.mode === 'pause') this.view = this.renderPauseStack();
    else if (this.mode === 'intro') this.view = this.renderIntro();
    else if (this.mode === 'ending') this.view = renderEnding(this.layer, this);
    else if (this.mode === 'who') this.view = this.prof.renderWho(this.layer);
    this.focusGroup = this.view && this.view.group || null;
    this.focusFirst();
    this.renderHints();
    for (const b of this.layer.querySelectorAll('.mm-list, .pz-list, .p-body, .ch-list, .ch-detail, .mp-side')) watchMore(b);
  }
  screenId() {
    if (this.mode === 'menu' || this.mode === 'pause') return this.stack[this.stack.length - 1] || this.mode;
    return this.mode;
  }
  renderHints() {
    if (!(this.mode === 'menu' || this.mode === 'pause') || this.device === 'touch') return;
    const pad = this.device === 'pad';
    const tabs = this.mode === 'pause' && this.stack.length > 1;
    const k = (a, b) => (pad ? glyph(b) : `<kbd>${a}</kbd>`);
    el('div', 'ui-hints', this.layer, `<span>${k('Enter', 'A')} ${esc(this.t('select'))}</span><span>${k('Esc', 'B')} ${esc(this.t('back'))}</span>` +
      (tabs ? `<span>${k('Q', 'LB')}${k('E', 'RB')} ${esc(this.t('tabs'))}</span>` : ''));
  }

  // ---------------------------------------------------------------- title
  renderTitle() {
    const v = el('div', 'ui-title', this.layer);
    const press = this.device === 'touch' ? this.t('tap_begin') : this.device === 'pad' ? this.t('press_a') : this.t('press_any');
    v.innerHTML = `<div class="t-vig"></div><div class="t-mid">${wheelSvg('t-wheel')}<h1 class="t-name" data-ui="title">RATHAYUGA</h1>` +
      `<div class="t-rule"><i></i><b></b><i></i></div><div class="t-sub">${esc(this.t('subtitle'))}</div></div>` +
      `<div class="t-press">${esc(press)}</div><div class="t-endings" data-ui="title_endings">${esc(this.t('endings_found'))} <b>${foundEndings().length} / ${endingsShown().length}</b></div><div class="t-foot">${esc(this.t('preview_note'))}</div>`;
    // the menu opens when the finger goes up (data-tap: tap.js clicks it and drops the browser's own click of that touch):
    // opened on the press, the rest of the same tap pressed whatever the menu had under the finger
    v.dataset.tap = '1';
    v.addEventListener('pointerdown', (e) => { this.device = e.pointerType === 'touch' ? 'touch' : this.device === 'pad' ? 'pad' : keysMode(); });
    v.addEventListener('click', () => { this.toMenu(); if (this.device === 'touch') this.shieldTaps(400); });
    const go = titleContinue(this, v);   // a save: Continue first and focused, then Menu
    this.prof.chip(v);                   // who is playing: tap to switch
    return { el: v, group: go ? 'title' : null };
  }
  toMenu() { audio.ui('confirm'); this.stack = ['main']; this.setMode('menu'); }
  // a second quick tap of an impatient thumb lands on nothing: the menu was just built under it.  The time runs from
  // the moment the menu can be seen (a slow phone takes a second to draw it, and the thumb taps again meanwhile)
  shieldTaps(ms) {
    const d = el('div', 'ui-shield', this.root); d.style.cssText = 'position:absolute;inset:0;z-index:50;pointer-events:auto';
    const seen = () => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => d.remove(), ms)));
    seen(); setTimeout(() => d.remove(), 4000);       // (a page in the background draws no frames)
  }

  // ---------------------------------------------------------------- main menu and its screens
  renderMenuStack() {
    const id = this.stack[this.stack.length - 1];
    if (id === 'main') return this.renderMain();
    return this.renderPanel(id, false);
  }
  renderMain() {
    const v = el('div', 'ui-main', this.layer);
    v.innerHTML = `<div class="mm-shade"></div><div class="mm-col"><div class="mm-logo">${wheelSvg('mm-wheel')}<div><b>RATHAYUGA</b><small>${esc(this.t('subtitle'))}</small></div></div><nav class="mm-list"></nav><div class="mm-note"></div></div>` +
      `<div class="mm-foot">${esc(this.t('preview_note'))}</div>`;
    const list = v.querySelector('.mm-list');
    const latest = SV.latestSave();
    const add = (id, label, fn, sub) => {
      const b = el('button', 'mm-item', list, `<span>${esc(label)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}`); b.type = 'button'; b.dataset.f = 'main'; b.dataset.ui = id;
      b.addEventListener('click', fn); return b;
    };
    if (latest) add('continue', this.t('continue'), () => this.continueGame(), this.saveLine(latest.save));
    add('new_game', this.t('new_game'), () => this.newGame());
    add('chapters', this.t('chapters'), () => this.push('chapters'));
    add('load_game', this.t('load_game'), () => this.push('load'));
    add('settings', this.t('settings'), () => this.push('settings'));
    add('journey', this.t('journey'), () => this.push('journey'));
    add('credits', this.t('credits'), () => this.push('credits'));
    const nf = foundEndings().length;
    v.querySelector('.mm-note').innerHTML = `<span class="mm-endings" data-ui="endings_found">${esc(this.t('endings_found'))}: <b>${nf} / ${endingsShown().length}</b></span>`;
    this.prof.chip(v);
    return { el: v, group: 'main', back: () => { this.stack = []; this.setMode('title'); } };
  }
  push(id) { this.stack.push(id); this.needRender = 1; this.render(); }
  back() {
    audio.ui('back');
    if (this.modal) { this.modal.cancel(); return; }
    if (this.view && this.view.innerBack && this.view.innerBack()) return;
    if (this.mode === 'menu') { if (this.stack.length > 1) this.popPanel(); else this.view && this.view.back && this.view.back(); return; }
    if (this.mode === 'pause') { if (this.stack.length > 1) this.popPanel(); else this.resume(); }
  }
  // the phone's Back (or a pad's B that Android turned into Back): the game's own back; false: nothing to go back to
  // here (the title, the first "Who is playing?"): the app is put away.  The opening, loading and an ending stay.
  osBack() {
    const m = this.mode;
    if (m === 'boot' || m === 'title' || (m === 'who' && !this.prof.whoFrom)) return false;
    if (m === 'play') { if (!(this.c.heroBack && this.c.heroBack())) this.pause(); return true; }
    if (m === 'menu' || m === 'pause' || m === 'who') this.back();
    return true;
  }
  // back from a panel: the focus goes back to the menu entry that opened it (not to the top of the menu)
  popPanel() {
    const id = this.stack.pop(); this.render();
    if (this.stack.length === 1 && this.device !== 'touch') this.refocus(this.mode === 'menu' && id === 'load' ? 'load_game' : id);
  }

  // a full panel: header (title or the pause tabs, Back), body
  renderPanel(id, inPause) {
    const v = el('div', 'ui-panel' + (inPause ? ' in-pause' : ''), this.layer);
    v.dataset.screen = id;
    const head = el('header', 'p-head', v);
    const backBtn = el('button', 'p-back', head, `<span>‹</span> ${esc(this.t('back'))}`); backBtn.type = 'button'; backBtn.dataset.ui = 'back';
    backBtn.addEventListener('click', () => this.back());
    if (inPause) {
      const tabs = el('div', 'p-tabs', head);
      for (const tid of PAUSE_TABS) {
        const b = el('button', 'p-tab' + (tid === id ? ' on' : ''), tabs, esc(this.t(tid))); b.type = 'button'; b.dataset.ui = 'tab_' + tid;
        if (tid === 'path') b.classList.add('path');
        b.addEventListener('click', () => { this.stack = ['pause', tid]; this.render(); });
      }
    } else el('h2', 'p-title', head, esc(this.t(id === 'load' ? 'load_game' : id)));
    const body = el('div', 'p-body', v);
    const res = { el: v, group: 'p' };
    const sub = { chapters: () => this.buildChapters(body, res), settings: () => this.buildSettings(body, res), credits: () => this.buildCredits(body, res), privacy: () => buildPaper(this, body, id), licences: () => buildPaper(this, body, id),
      load: () => this.buildSaves(body, res, 'load'), save: () => this.buildSaves(body, res, 'save'), journal: () => this.buildJournal(body, res), map: () => this.buildMap(body, res),
      path: () => buildPath(body, this),
      journey: () => this.prof.buildJourney(body, res), players: () => this.prof.buildPlayers(body, res), chronicle: () => this.medals.buildChronicle(body, res), kirti: () => this.kirti.build(body, res), together: () => this.sabha.build(body, res), report: () => buildReport(this, body, res),
      controls: () => buildControlsPage(body, this.lang, this.device) }[id];
    if (sub) sub();
    return res;
  }

  // ---------------------------------------------------------------- chapters
  buildChapters(body, res) {
    const D = this.data; body.classList.add('ch');
    if (!D) { body.textContent = '…'; return; }
    const list = el('div', 'ch-list', body), detail = el('div', 'ch-detail', body);
    const g = this.game; const passed = g ? g.hub.missionLog.passed : new Map();
    const active = this.session.missionNow()?.ctx.def.id;
    // a chapter is open for play once the story has reached it on this device (its chapter save is kept); chapter 1 always
    const reached = reachedChapter(); const nf = foundEndings().length;
    el('div', 'ch-endings', body, `${esc(this.t('endings_found'))}: <b>${nf} / ${endingsShown().length}</b>`).dataset.ui = 'chapters_endings';
    const canPlay = (n) => n === 1 || (n <= reached && !!SV.readSlot(chapterSlot(n)));
    const show = (ch) => {
      const ms = D.missions.filter((m) => m.chapter === ch.n);
      const story = ms.filter((m) => m.kind === 'story');
      const others = {}; for (const m of ms) if (m.kind !== 'story') others[m.kind] = (others[m.kind] || 0) + 1;
      detail.innerHTML = `<div class="ch-num">${esc(this.t('chapter'))} ${ch.n} · ${esc(this.lt(ch.parva))}</div><h3>${esc(this.lt(ch.title))}</h3><p class="ch-ev">${esc(this.lt(ch.event))}</p>` +
        `<h4 class="ch-sm">${esc(this.t('story_missions'))}</h4><ul class="ch-ms"></ul>` +
        (Object.keys(others).length ? `<h4>${esc(this.t('other_work'))}</h4><p class="ch-oth">${Object.entries(others).map(([k, n]) => `${n} ${esc(this.t('kind_' + k))}`).join(' · ')}</p>` : '');
      const ul = detail.querySelector('.ch-ms');
      if (ch.n === 1) {
        const b = el('button', 'ui-btn gold ch-play', detail, esc(this.t('chapter_new'))); b.type = 'button'; b.dataset.f = 'detail'; b.dataset.ui = 'play_' + FIRST;
        b.addEventListener('click', () => this.playMission(FIRST));
        detail.querySelector('.ch-sm').before(b);
      } else if (canPlay(ch.n)) {
        const b = el('button', 'ui-btn gold ch-play', detail, esc(this.t('play_chapter'))); b.type = 'button'; b.dataset.f = 'detail'; b.dataset.ui = 'play_chapter_' + ch.n;
        b.addEventListener('click', () => this.playChapter(ch.n));
        detail.querySelector('.ch-sm').before(b);
      } else el('p', 'ch-lock', detail, esc(this.t('chapter_locked'))).dataset.ui = 'chapter_locked';
      for (const m of story) {
        const st = passed.has(m.id) ? 'passed' : active === m.id ? 'active' : ch.n <= reached ? 'open' : 'locked';
        const li = el('li', 'ch-m ' + st, ul);
        li.innerHTML = `<div class="ch-mt"><b>${esc(this.tx(m.title))}</b>${m.side ? `<i>${esc(this.t(m.side === 'pandava_side' ? 'side_pandava' : 'side_kaurava'))}</i>` : ''}</div>` +
          `<p>${esc(this.tx(m.summary))}</p><div class="ch-st">${esc(st === 'passed' ? this.t('passed') : st === 'active' ? this.t('active') : st === 'open' ? this.t('available') : this.t('not_in_preview'))}</div>`;
      }
    };
    for (const ch of D.chapters) {
      const has = canPlay(ch.n);
      const b = el('button', 'ch-item' + (has ? ' has' : ''), list, `<span class="n">${ch.n}</span><span class="tt">${esc(this.lt(ch.title))}</span>${has ? '<i></i>' : ''}`);
      b.type = 'button'; b.dataset.f = 'p'; b.dataset.ui = 'chapter_' + ch.n;
      b.addEventListener('focus', () => { show(ch); for (const x of list.children) x.classList.toggle('sel', x === b); });
      b.addEventListener('click', () => { this.focusEl(b, true); show(ch); for (const x of list.children) x.classList.toggle('sel', x === b); const f = detail.querySelector('[data-f]'); if (f) { this.focusGroup = 'detail'; this.focusEl(f); } });
    }
    show(D.chapters[0]); list.firstChild.classList.add('sel');
    res.innerBack = () => { if (this.focusGroup === 'detail') { this.focusGroup = 'p'; this.focusEl(list.querySelector('.sel') || list.firstChild); return true; } return false; };
    res.right = () => { const f = detail.querySelector('[data-f]'); if (f && this.focusGroup !== 'detail') { this.focusGroup = 'detail'; this.focusEl(f); return true; } return false; };
    res.left = () => res.innerBack();
  }

  // ---------------------------------------------------------------- settings
  settingRows() {
    return [
      ['group', 's_group_lang'],
      ['language', 'choice', [['en', null, 'English'], ['hi', null, 'हिन्दी']]],
      ['subtitles', 'choice', [['on', 's_on'], ['story', 's_story'], ['off', 's_off']]],
      ['subtitle_size', 'choice', [['S', null, 'S'], ['M', null, 'M'], ['L', null, 'L'], ['XL', null, 'XL']]],
      ['subtitle_bg_opacity', 'slider', 0, 100, 10, '%'],
      ['speaker_names', 'toggle'],
      ['group', 's_group_display'],
      ['quality', 'choice', [['auto', 's_auto'], ['high', 's_clear'], ['balanced', 's_smooth'], ['battery', 's_battery']], (v) => this.pictureNow(v)],
      ['hud_mode', 'choice', [['fade', 'hm_fade'], ['classic', 'hm_classic'], ['compass', 'hm_compass']], (v) => 'hm_note_' + v],
      ['guidance', 'choice', [['path', 'gd_path'], ['wind', 'gd_wind'], ['clues', 'gd_clues']], 'gd_note'],      // the way shown (guidance.js)
      ['hud_scale', 'slider', 75, 150, 5, '%'],
      ['camera_shake', 'slider', 0, 100, 10, '%'],
      ...this.perfRows(),
      ['group', 's_group_controls'],
      ['invert_look', 'toggle'],
      ['mount_camera', 'choice', [['on', 'mc_on'], ['slow', 'mc_slow'], ['off', 's_off']], 's_mountcam_note'],
      ['touch_button_opacity', 'slider', 20, 100, 5, '%'],
      ['touch_button_scale', 'slider', 75, 150, 5, '%'],
      ['touch_layout', 'button', 's_touch_edit', null, null, null, 's_touch_note'],
      ['aim_assist', 'choice', [['off', 's_off'], ['low', 'a_low'], ['high', 'a_high']], 's_aim_note'],
      ['group', 's_group_access'],
      ['big_text', 'toggle', null, null, null, null, 's_big_note'],
      ['reduce_motion', 'toggle', null, null, null, null, 's_calm_note'],
      ['color_marks', 'toggle', null, null, null, null, 's_marks_note'],
      ['hold_to_toggle', 'toggle', null, null, null, null, 's_taps_note'],
      ['group', 's_group_sound'],
      ['master_volume', 'slider', 0, 100, 5, '%', 's_audio_note'],
      ['voices', 'toggle', null, null, null, null, () => this.voicesNote()],
      ['voice_volume', 'slider', 0, 100, 5, '%', () => this.voicesNote()],
      ...(spoken.progress() || this.settings.voices_mobile ? [['voices_mobile', 'toggle', null, null, null, null, 's_voices_mob_note']] : []),      // (in the app, while they are not all in)
      ['music', 'toggle'],
      ['music_volume', 'slider', 0, 100, 5, '%', 's_audio_note'],
      ['sfx_volume', 'slider', 0, 100, 5, '%', 's_audio_note'],
      ['ambience_volume', 'slider', 0, 100, 5, '%', 's_audio_note'],
      ['group', 's_group_game'],
      ['difficulty', 'choice', [['katha', 'd_katha'], ['yoddha', 'd_yoddha'], ['maharathi', 'd_maharathi']], 's_diff_note'],
      ['report', 'button', 'rp_open'],
    ];
  }
  // (how much of the voices of his language is on the phone)
  voicesNote() { const p = spoken.progress(); return this.t('s_voices_note') + (p ? ' ' + this.t('s_voices_got').replace('{a}', p.got).replace('{b}', p.all) + (p.waits ? ' ' + this.t('s_voices_wait') : '') : ''); }
  static LABEL = { language: 's_language', subtitles: 's_subtitles', subtitle_size: 's_sub_size', subtitle_bg_opacity: 's_sub_bg', speaker_names: 's_speaker', quality: 's_quality',
    hud_scale: 's_hud', camera_shake: 's_shake', invert_look: 's_invert', mount_camera: 's_mountcam', touch_button_opacity: 's_touch_op', touch_button_scale: 's_touch_scale', hud_mode: 's_hud_mode', guidance: 's_guidance', touch_layout: 's_touch_layout',
    master_volume: 's_master', music: 's_music_on', music_volume: 's_music', sfx_volume: 's_sfx', ambience_volume: 's_ambience', voices: 's_voices', voice_volume: 's_voice_vol', voices_mobile: 's_voices_mob', difficulty: 's_difficulty', show_perf: 's_perf', report: 'report',
    aim_assist: 's_aim', big_text: 's_big_text', reduce_motion: 's_calm', color_marks: 's_marks', hold_to_toggle: 's_taps' };
  buildSettings(body, res) {
    body.classList.add('set');
    const list = el('div', 'set-list', body); const note = el('div', 'set-note', body);
    const s = this.settings;
    for (const row of this.settingRows()) {
      if (row[0] === 'group') { el('h4', 'set-group', list, esc(this.t(row[1]))); continue; }
      const [key, type] = row;
      const r = el('div', 'set-row', list); r.dataset.f = 'p'; r.dataset.ui = 'set_' + key; r.tabIndex = -1;
      el('span', 'set-label', r, esc(this.t(Ui.LABEL[key])));
      const ctl = el('span', 'set-ctl ' + type, r);
      const hint = row[type === 'choice' ? 3 : 6];
      // (a hint may be one line for each choice: it says what the one shown now does)
      const tell = () => { const h = typeof hint === 'function' ? hint(s[key]) : hint; note.textContent = h ? (S.en[h] ? this.t(h) : h) : ''; };
      r.addEventListener('focus', tell);
      if (type === 'choice') {
        const opts = row[2]; const label = () => { const o = opts.find((x) => x[0] === s[key]) || opts[0]; return o[1] ? this.t(o[1]) : o[2]; };
        ctl.innerHTML = `<button type="button" class="arr" data-d="-1">‹</button><b></b><button type="button" class="arr" data-d="1">›</button>`;
        const show = () => { ctl.querySelector('b').textContent = label(); };
        r.adjust = (d) => { const i = Math.max(0, opts.findIndex((x) => x[0] === s[key])); const n = opts[(i + d + opts.length) % opts.length][0]; audio.ui('tick'); this.setSetting(key, n); show(); if (typeof hint === 'function') tell(); };
        ctl.querySelectorAll('.arr').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.focusEl(r); r.adjust(Number(b.dataset.d)); }));
        r.activate = () => r.adjust(1);
        show();
      } else if (type === 'slider') {
        const [, , min, max, step, unit] = row;
        ctl.innerHTML = `<input type="range" min="${min}" max="${max}" step="${step}" value="${s[key]}" tabindex="-1"><b></b>`;
        const inp = ctl.querySelector('input'), out = ctl.querySelector('b');
        const show = () => { inp.value = s[key]; out.textContent = s[key] + unit; inp.style.setProperty('--v', String((s[key] - min) / (max - min))); };
        inp.addEventListener('input', () => { audio.ui('tick'); this.setSetting(key, Number(inp.value)); show(); });
        // (a thumb that scrolls the list over a slider moved it at the touch: the button size, the volume.  The scroll takes
        // the touch away, pointercancel: what it was comes back)
        let kept = s[key];
        inp.addEventListener('pointerdown', () => { kept = s[key]; this.focusEl(r); });
        inp.addEventListener('pointercancel', () => { this.setSetting(key, kept); show(); });
        r.adjust = (d) => { audio.ui('tick'); this.setSetting(key, Math.min(max, Math.max(min, s[key] + d * step))); show(); };
        show();
      } else if (type === 'button') {
        // a page of its own (the touch layout editor, touch_editor.js)
        ctl.innerHTML = `<button type="button" class="arr wide" data-ui="${'set_' + key + '_open'}">${esc(this.t(row[2]))}</button>`;
        r.activate = () => { audio.ui('tick'); this.openSub(key); };
        r.adjust = () => {};
        ctl.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); this.focusEl(r); r.activate(); });
      } else if (type === 'toggle') {
        ctl.innerHTML = '<i></i><b></b>';
        const show = () => { r.classList.toggle('yes', !!s[key]); ctl.querySelector('b').textContent = s[key] ? this.t('s_on') : this.t('s_off'); };
        r.activate = () => { audio.ui('tick'); this.setSetting(key, !s[key]); show(); };
        r.adjust = () => r.activate();
        ctl.addEventListener('click', (e) => { e.stopPropagation(); this.focusEl(r); r.activate(); });
        show();
      }
      r.addEventListener('click', () => this.focusEl(r));
    }
    const reset = el('button', 'ui-btn set-reset', list, esc(this.t('s_reset'))); reset.type = 'button'; reset.dataset.f = 'p'; reset.dataset.ui = 'set_reset';
    // (asked first; the language stays: a word he cannot read would be no way back)
    reset.addEventListener('click', () => this.confirm(this.t('s_reset_q'), () => { const d = defaults(this.data && this.data.ui.settings_defaults); delete d.language; for (const k of Object.keys(d)) this.setSetting(k, d[k], true); storeSettings(this.settings); this.render(); }, null, true));
  }
  // the first screen's choice (a page asked for with ?lang=hi follows it too)
  chooseLanguage(l) { if (this.P.get('lang')) this.P.delete('lang'); this.settings.language = null; this.lang = null; this.setSetting('language', l); }
  setSetting(key, value, quiet) {
    const s = this.settings; if (s[key] === value) return;
    s[key] = value;
    if (!quiet) storeSettings(s);
    if (key === 'language') {
      const l = pickLanguage(s, this.P);
      if (l !== this.lang) { this.lang = l; setPadLang(l); document.documentElement.lang = l; if (this.game) this.game.hud.setLang(l); if (!quiet) { const f = this.focusedKey(); this.render(); this.refocus(f); } }
    } else if (key === 'quality') { this.applyQuality(false); if (!quiet) { const f = this.focusedKey(); this.render(); this.refocus(f); } }
    else if (key === 'invert_look' || key === 'camera_shake' || key === 'mount_camera') this.applyTune();
    else if (key === 'reduce_motion') { this.applyTune(); applyCss(s); }
    else if (key === 'show_perf') this.applyPerf();
    else if (key === 'music' || key === 'voices' || key === 'voices_mobile' || /_volume$/.test(key)) audio.setVolumes(s);
    else applyCss(s);
  }
  // a Settings row's own page: the touch layout editor over the menu; back in Settings when it closes
  openSub(key) {
    if (key === 'report') { this.push('report'); return; }
    if (key !== 'touch_layout' || this.editor) return;
    this.editor = openTouchEditor({ lang: this.lang, onClose: () => { this.editor = null; } });
  }
  focusedKey() { const f = this.layer.querySelector('[data-f].focus'); return f && f.dataset.ui; }
  refocus(id) { const f = id && this.layer.querySelector(`[data-ui="${id}"]`); if (f) this.focusEl(f); }
  applyTune() { const calm = this.settings.reduce_motion ? 0 : 1; this.c.tune.invertY = !!this.settings.invert_look; this.c.tune.swing = { slow: 0.35, off: 0 }[this.settings.mount_camera] ?? 1; this.c.tune.shake = (this.settings.camera_shake / 100) * calm; this.c.tune.motion = calm; }
  // the performance readout (src/ui/perf.js): FPS, frame time, tier, drawing size, draws, GPU, load times
  perfRows() { return [['show_perf', 'toggle', null, null, null, null, 's_perf_note']]; }
  applyPerf() { if (this.c.showPerf) this.c.showPerf(!!this.settings.show_perf || this.P.get('perf') === '1'); }
  // what the choice does, and what is drawn now: on a phone the points across and down (the owner reads them to us), on a computer the tier
  pictureNow(v) {
    const q = this.c.quality(), b = q.buffer || [0, 0], now = q.wide ? `${b[0] >= 1880 ? 'Full HD · ' : ''}${b[0]} × ${b[1]}` : this.t('s_' + (q.label || q.tier));
    return `${this.t('s_q_' + v)} ${this.t('s_quality_now')}: ${now}${q.warm ? ' · ' + this.t('s_warm') : ''}`;
  }
  // Graphics: Auto / Clear picture / Smooth play / Save battery, saved as auto, high, balanced, battery (main.js setQualityMode; doc 18 MO3)
  applyQuality(boot) {
    const q = this.settings.quality;
    if (boot && this.P.get('q')) return;               // ?q= of the URL wins (tests, links)
    if (q === 'auto' && boot) return;
    this.c.setQualityMode(q);
  }

  // ---------------------------------------------------------------- saves
  saveLine(save) {
    const h = save.header; const D = this.data;
    const ch = D && D.chapters[(h.chapter || 1) - 1];
    const m = h.mission && D && D.missions.find((x) => x.id === h.mission);
    return [ch ? `${this.t('chapter')} ${ch.n}` : '', m ? this.tx(m.title) : h.place_name ? this.lt(h.place_name) : this.t('free_roam')].filter(Boolean).join(' · ');
  }
  fmtWhen(iso) { try { return new Date(iso).toLocaleString(this.lang === 'hi' ? 'hi-IN' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return iso; } }
  fmtPlay(s) {
    s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    const [uh, um, us] = this.lang === 'hi' ? ['घंटे', 'मिनट', 'सेकंड'] : ['h', 'min', 's'];
    return h ? `${h} ${uh} ${m} ${um}` : `${m} ${um} ${s % 60} ${us}`;
  }
  buildSaves(body, res, kind) {
    body.classList.add('sv');
    if (kind === 'save' && this.session.missionNow()) el('p', 'sv-note', body, esc(this.t('in_mission_save')));
    const grid = el('div', 'sv-grid', body);
    const n = this.data ? this.data.ui.save : { manual_slots: 16, auto_slots: 3 };
    let any = false, blank = false;
    // Load lists the saves there are; Save lists the player's own saves and one empty slot for a new one
    for (const { slot, kind: k, save } of SV.listSaves(n.manual_slots, n.auto_slots)) {
      if (kind === 'save' && k === 'auto') continue;
      if (!save && (kind === 'load' || blank)) continue;
      if (!save) blank = true;
      if (save) any = true;
      const num = Number(slot.split('_')[1]);
      const card = el('button', 'sv-card' + (save ? '' : ' empty') + (k === 'auto' ? ' auto' : ''), grid); card.type = 'button'; card.dataset.ui = 'slot_' + slot;
      const usable = kind === 'save' || !!save; if (usable) card.dataset.f = 'p'; else card.disabled = true;
      const h = save && save.header;
      card.innerHTML = `<div class="sv-pic">${h && h.thumbnail ? `<img alt="" src="${h.thumbnail}">` : save ? wheelSvg('sv-wheel') : '<i class="sv-plus"></i>'}</div>` +
        `<div class="sv-txt"><b>${esc(k === 'auto' ? this.t('slot_auto') : this.t('slot_manual'))} ${num}</b>` +
        (h ? `<span>${esc(this.saveLine(save))}</span><small>${esc(this.fmtWhen(h.saved_at))} · ${esc(this.t('play_time'))} ${esc(this.fmtPlay(h.play_time_s))}${h.checkpoint ? ` · ${esc(this.t('at_checkpoint'))}` : ''}</small>`
          : `<span class="e">${esc(kind === 'save' ? this.t('save_here') : this.t('empty'))}</span>`) + '</div>';
      card.addEventListener('click', () => {
        if (kind === 'save') {
          if (save) this.confirm(this.t('overwrite'), () => this.saveTo(slot)); else this.saveTo(slot);
        } else if (save) {
          if (this.mode === 'pause') this.confirm(this.t('load_q'), () => this.loadSlot(slot)); else this.loadSlot(slot);
        }
      });
    }
    if (kind === 'load' && eveCard(this, grid)) any = true;
    if (kind === 'load' && !any) el('p', 'sv-note', body, esc(this.t('no_saves')));
    if (kind === 'load') fileRow(this, body);           // all saves to a file and back (saves_safe.js)
    res.grid = true;
  }

  // ---------------------------------------------------------------- credits
  buildCredits(body) {
    body.classList.add('cr');
    const list = this.lang === 'hi' ? CREDITS_HI : CREDITS;
    const box = el('div', 'cr-roll', body, `${wheelSvg('cr-wheel')}<h3>RATHAYUGA</h3><div class="cr-sub">${esc(this.t('subtitle'))}</div>`);
    for (const [h, p] of list) el('div', 'cr-item', box, `<h4>${esc(h)}</h4><p>${esc(p)}</p>`);
    el('div', 'cr-end', box, '॥');
    paperLinks(this, box);
  }

  // ---------------------------------------------------------------- pause
  renderPauseStack() {
    const id = this.stack[this.stack.length - 1];
    if (id === 'pause') return this.renderPause();
    return this.renderPanel(id, true);
  }
  renderPause() {
    const v = el('div', 'ui-pause', this.layer);
    const g = this.game; const r = this.session.missionNow();
    const D = this.data; const ch = D && D.chapters[((g && g.progress.chapter) || 1) - 1];
    const tname = this.c.timeName();
    const money = g ? g.money : 0;
    const goal = g && g.goalCard ? g.goalCard.pauseHtml() : '';          // which mission, what, where, how (goal_card.js)
    v.innerHTML = `<div class="pz-shade"></div><div class="pz-col"><div class="pz-head"><small>${esc(this.t('paused'))}</small><b>${ch ? `${esc(this.t('chapter'))} ${ch.n} · ${esc(this.lt(ch.title))}` : 'RATHAYUGA'}</b></div><nav class="pz-list"></nav></div>` +
      `<aside class="pz-info">${goal || `<div class="pz-row"><span>${esc(this.t('mission'))}</span><b data-ui="pause_mission">${r ? esc(this.text(r.ctx.def.title)) : esc(this.t('free_roam'))}</b></div>` + pauseNextRow(this, g, r, esc)}` +
      (g && !goal && g.hud.render.objective ? `<div class="pz-row obj"><span>${esc(this.t('objective'))}</span><b>${esc(g.hud.render.objective)}</b></div>` : '') +
      `<div class="pz-row"><span>${esc(this.t('time_of_day'))}</span><b>${esc(this.t(tname))}${g ? ` · ${esc(this.t('muhurta'))} ${Math.floor(((g.hour - 6 + 24) % 24) / 0.8) + 1}/30` : ''}</b></div>` +
      `<div class="pz-row"><span>${esc(this.t('play_time'))}</span><b>${esc(this.fmtPlay(this.playTime))}</b></div>` +
      `<div class="pz-row"><span>${esc(this.t('purse'))}</span><b>${Math.floor(money + 1e-9)} ${esc(this.t('nishka'))}${Math.round((money - Math.floor(money + 1e-9)) * 100) > 0 ? ` · ${Math.round((money - Math.floor(money + 1e-9)) * 100)} ${esc(this.t('krishnala'))}` : ''}</b></div></aside>`;
    const list = v.querySelector('.pz-list');
    const add = (id, label, fn) => { const b = el('button', 'mm-item', list, `<span>${esc(label)}</span>`); b.type = 'button'; b.dataset.f = 'main'; b.dataset.ui = id; b.addEventListener('click', fn); };
    add('resume', this.t('resume'), () => this.resume());
    if (goal) add('goal_help', g.goalCard.w('what_now'), () => { this.resume(); setTimeout(() => { if (g.goalCard.open('ask')) g.goalCard.look(); }, 60); });
    if (r && r.state === 'stage') add('stuck', stuckWord(this.lang, 'stuck'), () => { this.resume(); setTimeout(() => stuckRetry(g), 60); });     // a way out of a mission that cannot go on (progress_ui.js)
    if (canLeave(g)) add('leave', stuckWord(this.lang, 'leave'), () => this.confirm(stuckWord(this.lang, 'leave_q'), () => { this.resume(); setTimeout(() => leaveWork(g), 60); }));
    add('map', this.t('map'), () => this.push('map'));
    add('journal', this.t('journal'), () => this.push('journal'));
    add('settings', this.t('settings'), () => this.push('settings'));
    add('save', this.t('save'), () => this.push('save'));
    add('load', this.t('load'), () => this.push('load'));
    add('controls', this.t('controls'), () => this.push('controls'));
    add('path', this.t('path'), () => this.push('path'));
    add('journey', this.t('journey'), () => this.push('journey'));
    if (g && g.sabha) add('together', this.sabha.label(), () => this.push('together'));
    add('report', this.t('report'), () => this.push('report'));
    add('quit_title', this.t('quit_title'), () => this.confirm(this.t(this.justSaved() ? 'quit_saved' : 'quit_q'), () => this.quitToTitle()));
    return { el: v, group: 'main' };
  }
  text(t) { const g = this.game; return g ? g.text(t) : this.tx(t); }
  tabStep(d) {
    if (this.mode !== 'pause' || this.stack.length < 2) return;
    const i = PAUSE_TABS.indexOf(this.stack[1]); this.stack = ['pause', PAUSE_TABS[(i + d + PAUSE_TABS.length) % PAUSE_TABS.length]]; this.render();
  }

  // ---------------------------------------------------------------- journal (Smriti)
  buildJournal(body) {
    body.classList.add('jr');
    const g = this.game, D = this.data; const r = this.session.missionNow();
    const now = el('section', 'jr-now', body);
    if (r) {
      const def = r.ctx.def;
      const done = r.ctx.doneObjectives;
      const objs = [];
      for (const st of def.stages) for (const o of st.objectives || []) if (o.hud && (done.has(o.id) || st.id === r.ctx.stageId)) objs.push({ o, done: done.has(o.id) });
      now.innerHTML = `<div class="jr-ch">${esc(def.chapter != null ? `${this.t('chapter')} ${def.chapter} · ${this.t('mission')}` : this.t('other_work'))}</div><h3>${esc(this.text(def.title))}</h3><p class="jr-sum">${esc(this.text(def.summary))}</p>` +
        `<ul class="jr-objs">${objs.map(({ o, done: d }) => `<li class="${d ? 'done' : 'now'}"><i></i>${esc(this.text(o.hud))}</li>`).join('')}</ul>`;
    } else now.innerHTML = `<h3>${esc(this.t('free_roam'))}</h3><p class="jr-sum">${esc(this.t(g ? 'j_no_mission' : 'j_none'))}</p>`;
    el('h4', 'jr-h', now, esc(this.t('j_log')));
    const log = el('ol', 'jr-log', now);
    const items = this.memory.slice(-40).reverse();
    if (!items.length) el('li', 'e', log, esc(this.t('j_none')));
    for (const m of items) {
      const li = el('li', 'k-' + m.t, log);
      if (m.t === 'line') {
        const md = g && g.runner.missions[m.mission];
        const line = md ? (md.dialogue || []).find((c) => c.id === m.conv)?.lines[m.index] : null;
        if (!line) { li.remove(); continue; }
        const who = m.speaker === 'narrator' ? '' : m.speaker === 'hero' ? g.hud.name(g.hub.world.heroId) : g.hud.name(m.speaker);
        li.innerHTML = (who ? `<b>${esc(who)}</b> ` : '') + `<span>${asides(esc(this.text(line.text)))}</span>`;
      } else if (m.t === 'obj') {
        const md = g && g.runner.missions[m.mission];
        const o = md ? md.stages.flatMap((s) => s.objectives || []).find((x) => x.id === m.id) : null;
        if (!o || !o.hud) { li.remove(); continue; }
        li.innerHTML = `<i></i><span>${esc(this.text(o.hud))}</span>`;
      } else {
        const def = D && D.missions.find((x) => x.id === m.mission);
        if (m.t === 'chapter') { const ch = D && D.chapters[m.n - 1]; li.innerHTML = `<em>${esc(this.t('chapter'))} ${m.n}</em> <span>${ch ? esc(this.lt(ch.title)) : ''}</span>`; continue; }
        li.innerHTML = `<em>${esc(this.t(m.t === 'start' ? 'j_started' : m.t === 'pass' ? 'j_passed' : m.t === 'fail' ? 'j_failed' : 'j_checkpoint'))}</em> <span>${def ? esc(this.tx(def.title)) : ''}</span>`;
      }
    }
    // the open tales that close at a chapter (closing.js, doc 21 D16)
    const closing = g && g.campaign ? g.campaign.openSide().map((m) => ({ m, last: lastChapter(m) })).filter((x) => x.last != null) : [];
    if (closing.length) {
      const sec = el('section', 'jr-ms jr-closing', body); el('h4', 'jr-h', sec, esc(closingWord(this.lang, 'tales')));
      const ul = el('ul', 'jr-list', sec);
      for (const { m, last } of closing.sort((a, b) => a.last - b.last)) el('li', 'open', ul, `<i></i><span>${esc(this.tx(m.title))}</span><small data-ui="jr_until">${esc(closingWord(this.lang, 'until', { n: last }))}</small>`);
    }
    // missions by chapter
    const ms = el('section', 'jr-ms', body);
    el('h4', 'jr-h', ms, esc(this.t('j_missions')));
    if (D) {
      const passed = g ? g.hub.missionLog.passed : new Map(); const act = r && r.ctx.def.id;
      for (const ch of D.chapters) {
        const story = D.missions.filter((m) => m.chapter === ch.n && m.kind === 'story');
        const sec = el('div', 'jr-chap' + (ch.n === ((g && g.progress.chapter) || 1) ? ' open' : ''), ms);
        const hb = el('button', 'jr-chh', sec, `<span>${ch.n}</span><b>${esc(this.lt(ch.title))}</b><small>${story.filter((m) => passed.has(m.id)).length} / ${story.length}</small>`);
        hb.type = 'button'; hb.dataset.f = 'p'; hb.dataset.ui = 'jr_ch_' + ch.n;
        hb.addEventListener('click', () => sec.classList.toggle('open'));
        hb.activate = () => sec.classList.toggle('open');
        const ul = el('ul', 'jr-list', sec);
        for (const m of story) {
          const st = passed.has(m.id) ? 'passed' : act === m.id ? 'active' : g && g.campaign && g.campaign.openChain().some((x) => x.id === m.id) ? 'open' : 'locked';
          el('li', st, ul, `<i></i><span>${esc(this.tx(m.title))}</span><small>${esc(st === 'passed' ? this.t('passed') : st === 'active' ? this.t('active') : st === 'open' ? this.t('available') : this.t('not_in_preview'))}</small>`);
        }
      }
    }
  }

  // ---------------------------------------------------------------- the pause map
  buildMap(body, res) {
    body.classList.add('mp');
    const host = el('div', 'mp-host', body);
    const side = el('aside', 'mp-side', body);
    const g = this.game; const m = this.c.manifest(); const w = this.c.world();
    if (!this.data) { host.textContent = '…'; return; }
    const places = (m.pois || []).map((p) => ({ kind: p.kind, x: p.pos_km[0], y: p.pos_km[1], id: p.id, label: this.lang === 'hi' ? (POI_HI[p.id] || p.name) : p.name }));
    const blips = () => {
      const out = [];
      if (g) for (const [id, b] of g.hud.blips) {
        if (id === 'ui:waypoint') continue;
        const p = g.blipPos(b); if (!p) continue;
        out.push({ kind: b.kind === 'giver' ? 'giver' : b.kind === 'side' ? 'side' : b.kind === 'event' ? (b.color === 'red' ? 'event_red' : 'event') : b.kind === 'npc' ? 'person' : BLIP_KINDS[b.kind] && b.kind !== 'area' && b.kind !== 'waypoint' ? b.kind : 'objective', x: p.x, y: p.y, letter: b.letter, label: b.label, color: b.color, shape: b.shape, area: b.area, seen: b.seen, note: b.note });
      }
      return out;
    };
    const player = () => { const k = w.toWorldKm(this.c.state.pos); return { x: k.x, y: k.y, yaw: this.c.state.yaw }; };
    this.map = new PauseMap(host, {
      data: this.data.map, manifest: m, base: this.c.base, player, blips, places: () => places,
      chapter: () => (g ? g.progress.chapter : 1), lang: () => this.lang, t: (k) => this.t(k),
      waypoint: () => this.waypoint, onWaypoint: (km) => this.setWaypoint(km), resume: () => this.resume(),
    });
    this.map.view.s = 420; this.map.centreOnPlayer();
    // legend: select a kind to jump to the nearest one
    const kinds = [['you', 'you'], ['giver', 'giver'], ['side', 'side_blip'], ['event', 'event_blip'], ['event_red', 'event_blip'], ['objective', 'objective_blip'], ['person', 'person'], ['waypoint', 'waypoint'],
      ['tirtha', 'tirtha'], ['ferry', 'ferry'], ['landmark', 'landmark'], ['activity', 'activity'], ['story_place', 'story_place'], ['viewpoint', 'viewpoint'],
      ...Object.keys(BLIP_KINDS).filter((k) => !['waypoint', 'objective', 'area', 'npc', 'giver', 'side', 'event'].includes(k)).map((k) => [k, () => kindLabel(k, this.lang)])];
    el('h4', 'mp-h', side, esc(this.t('legend')));
    const leg = el('div', 'mp-leg', side);
    for (const [k, label] of kinds) {
      const all = () => k === 'you' ? [player()] : k === 'waypoint' ? (this.waypoint ? [this.waypoint] : []) : [...blips(), ...places].filter((b) => b.kind === k);
      if (!all().length && k !== 'waypoint') continue;
      const b = el('button', 'mp-item', leg); b.type = 'button'; b.dataset.f = 'p'; b.dataset.ui = 'legend_' + k;
      b.appendChild(iconCanvas(k, k === 'giver' ? { letter: 'A' } : {})); el('span', '', b, esc(typeof label === 'function' ? label() : this.t(label)));
      b.addEventListener('click', () => {
        const list = all(); if (!list.length) return; const me = player();
        list.sort((a, c) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(c.x - me.x, c.y - me.y));
        this.map.view.x = list[0].x; this.map.view.y = list[0].y; this.map.view.s = Math.max(this.map.view.s, 900); this.map.redraw();
      });
    }
    this.map.landLegend(leg, el);          // the land's towns, roads, rivers, fords and fog (src/ui/map.js, mapland.js)
    for (const [k, on] of [['route', () => !!gpsRoute() && showsRoute()], ['search', () => !!heatCircle()]]) {
      if (!on()) continue;
      const b = el('div', 'mp-item', leg); b.dataset.ui = 'legend_' + k; b.appendChild(routeCanvas(k)); el('span', '', b, esc(RADAR_WORDS[k][this.lang] || RADAR_WORDS[k].en));
    }
    const tools = el('div', 'mp-tools', host);
    const tool = (id, label, fn, cls = '') => { const b = el('button', 'mp-tool ' + cls, tools, label); b.type = 'button'; b.title = this.t(id); b.dataset.ui = 'map_' + id; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); };
    tool('zoom_in', '+', () => this.map.zoom(1.5)); tool('zoom_out', '−', () => this.map.zoom(1 / 1.5));
    tool('centre', '◎', () => this.map.centreOnPlayer());
    // names on and off, in a word (it said "Aa"); a small phone's legend is a tap away (shown over the map, tap again to hide)
    tool('labels', esc(this.t('labels')), () => { this.map.labels = !this.map.labels; this.map.redraw(); }, 'small word');
    tool('legend', esc(this.t('legend')), () => { body.classList.toggle('leg-on'); }, 'small word leg');
    el('div', 'mp-cross', host);         // with a controller: the stick moves the map under this cross, X marks it
    el('div', 'mp-help', host, this.mapHelp());
    res.mapKeys = true;
  }
  mapHelp() { return this.device === 'pad' ? `${glyph('X')}${esc(padw(this.lang, 'mark'))} · ${glyph('Y')}${esc(padw(this.lang, 'me'))} · ${glyph('LT')}${glyph('RT')}${esc(padw(this.lang, 'zoom'))}` : esc(this.t(this.device === 'touch' ? 'map_help_touch' : 'map_help')); }
  closeMap() { if (this.map) { this.map.destroy(); this.map = null; } }
  // the mark is taken away when he gets there.  It stayed, and as the mark goes before all else on the radar a job taken
  // at the marked spot had no gold line to its goal
  reachMark() {
    const g = this.game, km = this.waypoint; if (!g || !km || !g.heroF0) return;
    const me = g.f0ToKm(g.heroF0()), d = Math.hypot(me.x - km.x, me.y - km.y) * 1000;
    if (d > MARK_FAR) this.markFar = true; else if (d < MARK_NEAR && this.markFar) this.setWaypoint(null);
  }
  setWaypoint(km) {
    this.waypoint = km; this.markFar = false; const g = this.game;
    if (!g) return;
    if (km) g.hud.setBlip('ui:waypoint', { pos: { x: km.x, y: km.y }, kind: 'waypoint' }); else g.hud.clearBlip('ui:waypoint');
  }

  // ---------------------------------------------------------------- confirm dialog
  // yes = null: nothing is asked, only said ("Your saves are in the file."): one button, OK
  // safe: what cannot be undone (a player removed, the settings wiped): "No" is the golden button and has the focus
  // nothing was played since the last save (it said "Unsaved play is lost" to one who had just saved)
  justSaved() { return this.unsaved < 2; }
  confirm(msg, yes, no, safe = false) {
    const back = el('div', 'ui-modal' + (safe ? ' safe' : ''), this.layer, `<div class="md-box"><p>${esc(msg)}</p><div class="md-btns"></div></div>`);
    const btns = back.querySelector('.md-btns');
    const prevGroup = this.focusGroup, prevFocus = this.layer.querySelector('[data-f].focus');
    const close = () => { back.remove(); this.modal = null; this.focusGroup = prevGroup; if (prevFocus && prevFocus.isConnected) this.focusEl(prevFocus); };
    const mk = (id, label, fn, cls) => { const b = el('button', 'ui-btn ' + cls, btns, esc(label)); b.type = 'button'; b.dataset.f = 'modal'; b.dataset.ui = 'modal_' + id; b.addEventListener('click', () => { close(); fn && fn(); }); return b; };
    const y = mk('yes', this.t(yes ? 'yes' : 'ok'), yes, safe ? '' : 'gold'), n = yes && mk('no', this.t('no'), no, safe ? 'gold' : '');
    this.modal = { cancel: () => { close(); no && no(); } };
    this.focusGroup = 'modal'; this.focusEl(safe && n ? n : y);
  }

  // ---------------------------------------------------------------- the opening
  renderIntro() {
    const v = el('div', 'ui-intro', this.layer);
    v.innerHTML = `<div class="in-place"></div><div class="in-sub"><span></span></div>` +
      `<div class="in-skip"><svg viewBox="0 0 40 40"><circle class="bg" cx="20" cy="20" r="16"/><circle class="fg" cx="20" cy="20" r="16"/></svg><span>${esc(this.t('hold_skip'))}</span></div>`;
    v.addEventListener('pointerdown', (e) => { e.preventDefault(); this.holdStart('pointer', e.timeStamp); });
    v.addEventListener('pointerup', (e) => this.holdEnd('pointer', false, e.timeStamp)); v.addEventListener('pointercancel', () => this.holdEnd('pointer', true));
    if (!this.introTold) { this.introTold = true; v.querySelector('.in-skip').classList.add('on'); this.skipHideT = setTimeout(() => this.layer.querySelector('.in-skip')?.classList.remove('on'), 5000); }     // said once, on the first line
    return { el: v };
  }
  async newGame() {
    if (this.mode === 'pause') { this.confirm(this.t('new_q'), () => this.startNew()); return; }
    this.startNew();
  }
  async startNew() {
    this.noAutosave = false;
    await this.fadeOut();
    this.session.reset(); this.memory = []; this.playTime = 0; this.setWaypoint(null);
    // the cold open: the last night of the war, at a gate, on a night without a moon (story.js ColdOpen; ch17_deed_night_raid)
    this.c.setTimeName('night'); this.c.setMoon(false);
    const staged = this.cold.stage();
    this.introTold = false; this.introToken = {}; const token = this.introToken; this.introIndex = null;
    this.stack = []; this.setMode('intro');
    this.fadeIn();
    let sub, place;
    const grab = () => { sub = this.layer.querySelector('.in-sub span'); place = this.layer.querySelector('.in-place'); };
    grab();
    const say = (text, cls) => { sub.textContent = text; sub.className = cls || ''; sub.parentNode.classList.remove('on'); void sub.offsetWidth; sub.parentNode.classList.add('on'); };
    let beat = 0, skipped = false;
    this.fightResult = null;
    for (let k = 0; staged && k < COLD_OPEN.length && this.introToken === token; k++, beat++) {
      const L = COLD_OPEN[k]; const text = this.tx(L); const dur = Math.max(lineSeconds(text), spoken.seconds(L.speaker || 'narrator', text));
      this.cold.shot(k, dur + 0.6);
      place.innerHTML = L.place ? `<b>${esc(this.lang === 'hi' ? 'कुरुक्षेत्र' : 'Kurukshetra')}</b><small>${esc(this.lang === 'hi' ? 'अठारहवीं रात' : 'The eighteenth night')}</small>` : '';
      place.classList.toggle('on', !!L.place);
      say(L.speaker ? `“${text}”` : text, L.speaker ? 'said' : 'narr'); spoken.line(L.speaker || 'narrator', text);
      this.introIndex = beat;
      if (await this.waitIntro(dur * 1000, token)) { skipped = true; break; }
      // the fight at the gate (coldfight.js): the player's hands on the spear, then back to the story's camera
      if (L.then === 'fight' && this.introToken === token) {
        this.cold.i = -1;
        this.setMode('play');
        this.fightResult = await this.cold.fight.start();
        if (this.introToken !== token) return;
        this.setMode('intro'); grab();
      }
    }
    // the title card, then "Years earlier…": out of the night into the morning of chapter 1
    if (staged && !skipped && this.introToken === token) {
      place.classList.remove('on'); sub.parentNode.classList.remove('on');
      openingCss();
      const tc = el('div', 'in-title', this.layer, `<b>${esc(ow(this.lang, 'title'))}</b><small>${esc(ow(this.lang, 'subtitle'))}</small><em class="in-deeds">${esc(ew(this.lang, 'deeds'))}</em>`);
      OB6.lineSeen = true;
      this.introIndex = beat++;
      audio.ui('start');
      if (await this.waitIntro(TITLE_S * 1000, token)) skipped = true;
      tc.classList.add('out'); await sleep(450); tc.remove();
    }
    if (staged && !skipped && this.introToken === token) {
      const card = el('div', 'in-years', this.layer, `<span>${esc(this.t('years_earlier'))}</span>`);
      place.classList.remove('on'); sub.parentNode.classList.remove('on');
      this.introIndex = beat++;
      await sleep(700);
      this.cold.unstage(); this.session.toGiver(); this.c.setTimeName('morning');
      // the first look at the city: its tiles in before the shot (an empty meadow under "Hastinapura": int5 04_years_earlier)
      await this.cityIn(token);
      if (await this.waitIntro(1400, token)) skipped = true;
      card.classList.add('out'); await sleep(450); card.remove();
    } else { this.cold.unstage(); this.session.toGiver(); this.c.setTimeName('morning'); }
    for (let i = 0; !skipped && i < INTRO.length && this.introToken === token; i++, beat++) {
      const text = this.tx(INTRO[i]); const dur = Math.max(lineSeconds(text), spoken.seconds('narrator', text));
      this.introCam.shot(Math.min(i, SHOTS.length - 1), dur + 0.6);
      place.innerHTML = SHOTS[i] && SHOTS[i].place ? `<b>${esc(this.lang === 'hi' ? 'हस्तिनापुर' : 'Hastinapura')}</b><small>${esc(this.lang === 'hi' ? 'कुरुओं का नगर' : 'City of the Kurus')}</small>` : '';
      place.classList.toggle('on', !!(SHOTS[i] && SHOTS[i].place));
      say(text, 'narr'); spoken.line('narrator', text);
      this.introIndex = beat;
      if (await this.waitIntro(dur * 1000, token)) break;
    }
    if (this.cold.staged) { this.cold.unstage(); this.session.toGiver(); this.c.setTimeName('morning'); }
    if (this.introToken !== token) return;
    this.introToken = null;
    await this.fadeOut(400);
    await this.enterPlay(() => this.session.startMission(), 0.4);
    this.autosave();                     // the start of the chapter (doc 11 C11.1)
  }
  // the tiles of the city's first shot loaded (asked for, waited for up to 10 s under the "Years earlier" card)
  async cityIn(token) {
    const S = SHOTS[0], w = this.c.world && this.c.world(); if (!S || !S.look || !w) return;
    const at = [S.look, S.from, S.to].map((p) => [p[0], p[1]]);
    try { if (this.c.loadAroundKm) await Promise.race([Promise.all(at.slice(0, 1).map((p) => this.c.loadAroundKm(p[0], p[1]))), sleep(10000)]); } catch { /* streamed later */ }
    const t0 = performance.now();
    while (this.introToken === token && performance.now() - t0 < 10000 && !at.slice(0, 1).every((p) => w.tileAt(p[0], p[1]))) await sleep(200);
  }
  // a line's time; `introHeld` (a test hook) stops the clock so a slow machine can take its picture
  // a tap (or a short press of a key) goes on to the next line (holdEnd)
  waitIntro(ms, token) { this.introNext = false; return new Promise((done) => { const ok = (v) => { spoken.stop(); done(v); };          // (gone on by a tap: the voice too)
    let left = ms, t = performance.now(); const t0 = t; const tick = () => { if (this.introNext) { this.introNext = false; if (performance.now() - t0 > 250) left = 0; } const now = performance.now(); if (!this.introHeld) left -= now - t; t = now; if (this.introToken !== token || this.skipIntro) { ok(true); return; } if (left <= 0) { ok(false); return; } setTimeout(tick, 50); }; tick(); }); }
  holdStart(src, at = performance.now()) {
    if (this.mode !== 'intro') return;
    if (!this.hold) this.hold = { src, t0: performance.now(), at };
    this.layer.querySelector('.in-skip')?.classList.add('on');
    clearTimeout(this.skipHideT);
  }
  holdEnd(src, cancelled = false, at = performance.now()) {
    if (!this.hold || this.hold.src !== src) return;
    if (!cancelled && at - this.hold.at < 600) this.introNext = true;       // (the finger's own times: a busy phone hands both over late)
    this.hold = null; this.setHoldRing(0);
    this.skipHideT = setTimeout(() => this.layer.querySelector('.in-skip')?.classList.remove('on'), 2000);
  }
  setHoldRing(f) { const c = this.layer.querySelector('.in-skip .fg'); if (c) c.style.strokeDashoffset = String(100.5 * (1 - f)); }
  tickHold() {
    if (!this.hold || this.mode !== 'intro') return;
    const f = Math.min(1, (performance.now() - this.hold.t0) / 1200); this.setHoldRing(f);
    if (f >= 1) { this.hold = null; this.skipIntro = true; setTimeout(() => { this.skipIntro = false; }, 200); }
  }

  // ---------------------------------------------------------------- into play: the loading screen, then the world
  // work() does the change (start a mission, put a save back); the screen shows at least `minS` seconds
  async enterPlay(work, minS = 1.2) {
    this.closeMap(); this.stack = [];
    this.setMode('loading');
    this.showLoading(true); this.fadeIn();
    const t0 = performance.now(); this.loadFrac = 0; savesCss(); const unwatch = watchLoading(this, t0);     // a hang: Back to title
    let out = null;
    if (this.c.whenLoaded) await this.c.whenLoaded();    // the rest of the world still streaming in after the title
    try { out = await work((f) => this.loadProgress(f)); } catch (e) { console.error(e); (this.c.errors || []).push('menu: ' + (e && e.message || e)); }
    if (out !== null && this.c.groundHere) this.c.groundHere();          // (0.2 s at most, and it never fails)
    this.loadProgress(1); unwatch();
    if (this.loadAborted) { this.loadAborted = false; return null; }        // Back to title was pressed meanwhile
    const left = minS * 1000 - (performance.now() - t0); if (left > 0) await sleep(left);
    await this.fadeOut(250);
    this.showLoading(false);
    this.setMode('play');
    this.fadeIn();
    return out;
  }
  // the newest whole save: a broken one's copy, else the one before it (saves_safe.js)
  async continueGame() {
    const pick = await pickContinue(); if (!pick) { if (SV.latestSave()) this.confirm(this.t('damaged'), null); return; }
    await this.loadSlot(pick.slot, pick);
  }
  async loadSlot(slot, picked = null) {
    const pick = picked || await pickSlot(slot);
    if (!pick.save) { this.confirm(pick.why === 'newer' ? saveWord(this.lang, 'newer_game') : this.t('damaged'), null); return; }
    const save = pick.save;
    await this.fadeOut();
    this.restoring = true; this.noAutosave = true; this.loadBad = null; this.quietT = 0;
    await this.enterPlay(async (progress) => {
      // a load that goes wrong half way leaves a half game: it is never played on nor saved (doc 21 M3)
      let r;
      try { r = await this.session.restore(save, progress); await restoreKit(this.game, save.body.kit); } catch (e) { console.warn('load failed', e); this.loadBad = String((e && e.message) || e); return null; }
      r.heat = restoreHeat(this.game, save);             // a suspend save keeps the wanted level (resume.js)
      this.playTime = save.header.play_time_s || 0;
      this.memory = (save.body.journal && save.body.journal.remembered) || [];
      this.waypoint = null; this.setWaypoint(save.body.journal && save.body.journal.waypoint || null);
      // the settings belong to the player, never to a save (doc 11 C11.5): an old save's own copy of them is left alone
      this.lastLoad = { slot, ...r, opened: pick.note || null };
      return r;
    });
    if (this.loadBad) { this.restoring = false; this.lastLoad = { slot, failed: this.loadBad }; await this.quitToTitle(); this.confirm(saveWord(this.lang, 'load_failed'), null); return; }
    this.noAutosave = false;
    setTimeout(() => { this.restoring = false; }, 200);
    // which save was opened, when it was not the one asked for
    if (pick.note && this.game) this.game.hud.toast(saveWord(this.lang, pick.note === 'copy' ? 'opened_copy' : 'opened_older'), 5);
  }
  // a chapter from the Chapters menu: the save made when the story reached it
  async playChapter(n) {
    const go = () => this.loadSlot(chapterSlot(n));
    if (this.mode === 'pause') this.confirm(this.t('new_q'), go); else go();
  }
  // ---------------------------------------------------------------- the ending (story.js): cards, then the credits
  async playEnding(end) {
    const g = this.game; const E = ENDINGS[end.id];
    if (!E || !g) { if (g) g.endingRunning = false; return; }
    if (this.mode === 'pause') { this.stack = []; }
    await this.fadeOut(900);
    g.hud.failScreen(null); g.hud.letterboxOn(false);
    this.c.setTimeName(E.time);
    const c = this.c;
    // (what the ending names, with its people, near and at eye height: ending_scene.js; if it cannot be set, the old flight over the town)
    if (this.endingCam && this.endingCam.back) this.endingCam.back(); const scene = new EndingScene(g, c.camera, c.looks); let there = false; try { there = await scene.set(end.id); } catch (e) { console.warn('ending scene', e); scene.back(); }
    this.endingCam = there ? scene : new EndingCam({ get world() { return c.world(); }, camera: c.camera, looks: c.looks }, E.at);
    this.ending = { id: end.id, found: end.found, step: 0, cards: endingCards(end.id, g.flags, g), t: 0 };
    makeEve();                          // the eve of the last day: other choices, other endings (eve.js)
    this.stack = []; this.setMode('ending'); if (there) await sleep(700); this.fadeIn();          // (drawn once in the dark: a body stood there as a shadow only)
    audio.ui('passed');
  }
  tickEnding(dt) {
    const E = this.ending; if (!E || E.step >= E.cards.length || this.endingHeld) return;
    E.t += dt; const c = E.cards[E.step];
    if (!spoken.holds() && E.t > lineSeconds(this.lang === 'hi' ? c.hi : c.en) + 3) this.endingNext();
  }
  endingNext() {
    const E = this.ending; if (!E || E.step >= E.cards.length) return;
    E.step++; E.t = 0; audio.ui('move'); this.render();
    // the last morning, whatever the hour of the ending
    if (E.step === E.cards.length - 1 && this.endingCam && this.endingCam.morning) { const S = this.endingCam; darkUntil(this.game, sleep(320).then(() => { this.c.setTimeName('morning'); return S.morning(variant(this.game, E.id).bird); }).then(() => sleep(250)), 6000); }
  }
  async endingDone(keep) {
    const g = this.game, S = this.endingCam; if (S && S.back) { await this.fadeOut(); S.back(); } this.ending = null; this.endingCam = null;
    if (g) { g.endingRunning = false; g.passShown = false; g.passResult = null; g.hud.failScreen(null); }
    if (keep === 'eve') { await this.loadSlot(EVE); return; }
    if (keep) { await this.fadeOut(); this.stack = []; this.setMode('play'); this.fadeIn(); this.autosave(); }
    else await this.quitToTitle();
  }
  async playMission(id) {
    const go = async () => { this.noAutosave = false; await this.fadeOut(); this.session.reset(); this.memory = []; this.playTime = 0; await this.enterPlay(async () => { const ok = await this.session.startMission(id); if (this.game && this.game.heroes) await this.game.heroes.settle(); return ok; }); this.autosave(); };
    if (this.mode === 'pause') this.confirm(this.t('new_q'), go); else go();
  }
  async quitToTitle() {
    await this.fadeOut();
    this.closeMap(); this.session.reset(); this.setWaypoint(null); this.memory = []; this.playTime = 0;
    this.c.setTimeName('evening');
    this.stack = []; this.setMode('title');
    this.fadeIn();
  }

  // ---------------------------------------------------------------- saving
  // the header and body of a save of now (no picture yet); the suspend save (resume.js) takes them at once
  savePieces() {
    const g = this.game; const snap = this.session.snapshot();
    const D = this.data; const pos = snap.position;
    const poi = (this.c.manifest().pois || []).reduce((best, p) => { const d = Math.hypot(p.pos_km[0] - pos.x_km, p.pos_km[1] - pos.y_km); return !best || d < best.d ? { p, d } : best; }, null);
    const body = { ...snap.body, journal: { remembered: this.memory.slice(-60), waypoint: this.waypoint }, stats: { play_time_s: Math.round(this.playTime) } };
    { const k = heroKit(g); if (k) body.kit = k; }           // the weapon on his back, the quick slots, the horse he rode (saves_safe.js)
    const header = {
      play_time_s: Math.round(this.playTime), chapter: g ? g.progress.chapter : 1, active_hero: snap.hero,
      place: poi ? poi.p.id : null, place_name: poi ? { en: poi.p.name, hi: POI_HI[poi.p.id] || null } : null, region: pos.region,
      percent: D ? Math.round((snap.body.missions.passed.length / D.missions.length) * 1000) / 10 : 0, difficulty: this.settings.difficulty,
      mission: snap.active ? snap.active.id : null, checkpoint: snap.active ? snap.active.checkpoint_stage : null, thumbnail: null,
    };
    return { header, body, pos };
  }
  async saveTo(slot, kind = 'manual') {
    const { header, body, pos } = this.savePieces();
    this.showSaving(true);
    header.thumbnail = await this.thumbnail(); if (header.thumbnail) this.lastThumb = header.thumbnail;
    const save = await SV.makeSave(slot, kind, header, body);
    const ok = await SV.writeSlot(slot, save);
    if (ok) this.prof.noteSave(save);              // the player card's progress line
    else saveFailed(this, kind);                   // the player is told; an autosave tries again (saves_safe.js)
    this.lastSave = { slot, ok, position: pos, mission: header.mission, checkpoint: header.checkpoint, time: body.world.time }; if (ok) this.unsaved = 0;
    setTimeout(() => this.showSaving(false), 1500);
    if (this.mode === 'pause' && this.screenId() === 'save') { const f = this.focusedKey(); this.render(); this.refocus(f); }
    return ok;
  }
  autosave() {
    if (this.direct && navigator.webdriver && this.P.get('autosave') !== '1') return;   // the older tests keep their storage clean
    if (this.cold.staged) return;                                    // nothing of the cold open is saved
    if (this.restoring || this.autoPending) return;                  // putting a save back is not new progress
    if (this.noAutosave) return;                                     // a load went wrong: nothing is written over the good saves
    this.quietT = 0;
    this.autoPending = true;
    setTimeout(() => {
      this.autoPending = false;
      if (this.restoring || !(this.mode === 'play' || this.mode === 'pause')) return;
      const n = this.data ? this.data.ui.save.auto_slots : 3;
      this.saveTo(SV.nextAutoSlot(n), 'auto');
    }, 80);
  }
  showSaving(on) {
    if (on) { this.saving++; this.savingEl.querySelector('span').textContent = this.t('saving'); this.savingEl.classList.add('on'); }
    else if (--this.saving <= 0) { this.saving = 0; if (!this.savingEl.classList.contains('bad')) this.savingEl.classList.remove('on'); }     // ("Not saved" stays its 5 s)
  }

  // ---------------------------------------------------------------- the journal's memory and autosaves (events of the mission)
  listenGame(g) {
    const b = g.bus; const mem = (m) => { this.memory.push({ mission: g.def.id, ...m }); if (this.memory.length > 200) this.memory.shift(); };
    b.on('MissionStarted', (e) => mem({ t: 'start', mission: e.missionId }));
    this.prof.listen(g);                 // the mission complete card
    this.medals.listen(g);               // medals stack, replays, the Next card
    this.kirti.listen(g);                // the mounts ridden and weapons owned, for Kirti
    b.on('ObjectiveCompleted', (e) => mem({ t: 'obj', id: e.objectiveId }));
    b.on('DialogueLine', (e) => mem({ t: 'line', conv: e.conversation, index: e.index, speaker: e.speaker }));
    b.on('MissionFailed', () => mem({ t: 'fail' }));
    b.on('MissionPassed', () => mem({ t: 'pass' }));
    // autosaves: at a checkpoint of a mission (after its first stage) and after a mission is passed (doc 11 C11.1)
    b.on('StageStarted', (e) => {
      if (!e.checkpoint) return;
      if (g.runner.ctx && g.runner.ctx.stagesReached.size > 1) mem({ t: 'cp' });
      this.autosave();
    });
    b.on('MissionEnded', (e) => { if (e.passed) this.autosave(); });
    for (const k of ['MissionRetry', 'MissionSkipped']) b.on(k, () => setTimeout(() => horseBack(g), 400));      // his horse, left far behind, beside him again (saves_safe.js)
    // a big choice is sealed at once (doc 18 CE7); game.js marks it big when it is offered
    let bigNow = false;
    b.on('ChoiceOffered', () => { bigNow = !!g.bigChoice; });
    b.on('ChoiceMade', () => { if (bigNow) this.autosave(); bigNow = false; });
    b.on('ActivityEnded', (e) => { if (!e.abandoned) this.autosave(); });     // a side activity's record (activities.js)
    // a new chapter (campaign.js): an autosave, and the chapter's own save for the Chapters menu (doc 11 C11.1)
    if (g.campaign) g.campaign.on('ChapterStarted', (e) => {
      mem({ t: 'chapter', n: e.chapter });
      if (this.direct && navigator.webdriver && this.P.get('autosave') !== '1') return;
      setTimeout(() => { if ((this.mode === 'play' || this.mode === 'pause') && !this.noAutosave) this.saveTo(chapterSlot(e.chapter), 'chapter'); }, 200);
    });
  }

  // ================================================================ loading screen (the page's #loading, also at boot)
  setupLoading() {
    this.loadEl = document.getElementById('loading');
    if (!this.loadEl) return;
    this.loadEl.classList.add('ui-loadscreen');
    if (!this.loadEl.querySelector('.ls-mark')) {
      const mark = el('div', 'ls-mark', null, `${wheelSvg('spin')}<b>RATHAYUGA</b><small></small>`); this.loadEl.prepend(mark);
      this.tipEl = el('div', 'ls-tip', this.loadEl);
    } else this.tipEl = this.loadEl.querySelector('.ls-tip');
    this.startTips();
  }
  startTips() {
    { const s = this.loadEl && this.loadEl.querySelector('.ls-mark small'); if (s) s.textContent = this.t('subtitle'); }     // (the language may have changed since)
    if (!this.tipEl) return;
    let i = Math.floor(Math.random() * TIPS.length);
    const show = () => { const tp = TIPS[i++ % TIPS.length]; this.tipEl.innerHTML = `<small>${esc(this.t(tp.kind === 'tip' ? 'tip' : tp.kind === 'epic' ? 'from_epic' : 'from_earth'))}</small><span>${esc(tp[this.lang] || tp.en)}</span>`; this.tipEl.classList.remove('on'); void this.tipEl.offsetWidth; this.tipEl.classList.add('on'); };
    show(); clearInterval(this.tipT); this.tipT = setInterval(show, 6000);
  }
  stopTips() { clearInterval(this.tipT); this.tipT = 0; }
  showLoading(on) {
    if (!this.loadEl) return;
    this.loadEl.style.display = on ? '' : 'none';
    this.loadEl.classList.toggle('again', on);
    if (on) { this.loadProgress(0); const t = document.getElementById('loadtext'); if (t) t.textContent = this.t('loading') + '…'; this.startTips(); } else this.stopTips();
  }
  loadProgress(f) { this.loadFrac = f; const b = document.getElementById('loadbar'); if (b) b.style.width = `${Math.round(f * 100)}%`; }

  fadeOut(ms = 350) { this.fade.classList.add('on'); return sleep(ms); }
  fadeIn() { setTimeout(() => this.fade.classList.remove('on'), 60); }

  // ================================================================ input: keyboard, mouse, touch, gamepad
  setupInput() {
    addEventListener('keydown', (e) => this.onKey(e), true);
    addEventListener('keyup', (e) => {
      if (this.mode === 'intro' && ['Space', 'Enter', 'Escape', 'NumpadEnter'].includes(e.code)) { this.holdEnd('key'); e.stopImmediatePropagation(); }
    }, true);
    addEventListener('pointerdown', (e) => {
      const dev = e.pointerType === 'touch' ? 'touch' : keysMode();
      if (dev !== this.device) { this.device = dev; if (this.mode !== 'play' && this.mode !== 'intro') this.renderHintsOnly(); }
    }, true);
    this.pad = { prev: [], rep: {}, t: 0 };
    setInterval(() => { this.pollPad(); this.tickHold(); }, 33);
  }
  renderHintsOnly() { this.layer.querySelector('.ui-hints')?.remove(); this.renderHints(); const mh = this.map && this.layer.querySelector('.mp-help'); if (mh) mh.innerHTML = this.mapHelp(); if (this.mode === 'title') { const p = this.layer.querySelector('.t-press'); if (p) p.textContent = this.device === 'touch' ? this.t('tap_begin') : this.device === 'pad' ? this.t('press_a') : this.t('press_any'); } }
  onKey(e) {
    const code = e.code; const m = this.mode;
    if (m === 'boot') return;
    if (this.editor) { if (code === 'Escape' || code === 'Backspace') { e.preventDefault(); this.editor.close(); } return; }      // the touch layout editor
    if (this.prof.inputKey(e)) return;                                       // typing a player's name
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(code)) return;     // browser keys (reload, devtools ...)
    if (this.device !== keysMode() && !e.repeat) { this.device = keysMode(); if (m !== 'play' && m !== 'intro') this.renderHintsOnly(); }
    const eat = () => { e.preventDefault(); e.stopImmediatePropagation(); return true; };
    if (m === 'play') {
      if (e.repeat) return;
      if (code === 'Escape' && this.c.state.view !== 'follow') return;      // the walker's own views (overview, low flight): Esc goes back
      if (code === 'Escape' && this.c.heroBack && this.c.heroBack()) return eat();   // closes the hero's talk menu, wheel or satchel first
      if (code === 'Escape' || code === 'KeyP') { this.pause(); return eat(); }
      if (code === 'KeyM') { this.pause('map'); return eat(); }
      if (code === 'KeyJ') { this.pause('journal'); return eat(); }
      return;
    }
    if (m === 'loading') return eat();
    if (m === 'ending' && this.ending && this.ending.step < this.ending.cards.length) {
      if (!e.repeat && ['Enter', 'NumpadEnter', 'Space', 'KeyE'].includes(code)) this.endingNext();
      return eat();
    }
    if (m === 'title') { if (!e.repeat && titleKey(this, code)) return eat(); if (!e.repeat && !['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(code)) this.toMenu(); return eat(); }
    if (m === 'intro') {
      if (['Space', 'Enter', 'Escape', 'NumpadEnter'].includes(code)) { if (!e.repeat) this.holdStart('key'); }
      else this.layer.querySelector('.in-skip')?.classList.add('on');
      return eat();
    }
    // menus and pause
    if (this.map && !this.modal && this.map.key(code)) return eat();
    switch (code) {
      case 'ArrowUp': case 'KeyW': this.move(-1, 'v'); break;
      case 'ArrowDown': case 'KeyS': this.move(1, 'v'); break;
      case 'ArrowLeft': case 'KeyA': this.side(-1); break;
      case 'ArrowRight': case 'KeyD': this.side(1); break;
      case 'Enter': case 'NumpadEnter': case 'Space': if (!e.repeat) this.activate(); break;
      case 'Escape': case 'Backspace': if (!e.repeat) this.back(); break;
      case 'KeyQ': case 'PageUp': if (!this.modal) this.tabStep(-1); break;
      case 'KeyE': case 'PageDown': if (!this.modal) this.tabStep(1); break;
      case 'KeyM': if (m === 'pause' && !this.modal) { this.stack = ['pause', 'map']; this.render(); } break;
      case 'KeyJ': if (m === 'pause' && !this.modal) { this.stack = ['pause', 'journal']; this.render(); } break;
      default: return eat();
    }
    return eat();
  }
  focusables(group = this.focusGroup) {
    return [...this.layer.querySelectorAll(group ? `[data-f="${group}"]` : '[data-f]')].filter((x) => x.offsetParent !== null && !x.disabled);
  }
  focusFirst() {
    if (!this.view) return;
    const list = this.focusables(); if (!list.length) return;
    const first = (this.view.focusFirst && this.view.focusFirst()) || list[0];
    if (this.device === 'touch' || first.closest('.p-body.jr')) { this.focusEl(first, true); return; }      // (a page opens at its top: the journal opened at its missions)
    this.focusEl(first);
  }
  focusEl(x, quiet) {
    if (!x) return;
    for (const o of this.layer.querySelectorAll('[data-f].focus')) o.classList.remove('focus');
    x.classList.add('focus'); if (x.dataset.f) this.focusGroup = x.dataset.f;
    // (a page that opens on a line to write in: only the frame on a phone.  The real focus brought the keyboard up over the whole page before he had read it)
    if (quiet && this.device === 'touch' && x.matches('textarea, input[type="text"]')) return;
    try { x.focus({ preventScroll: true }); } catch { /* not focusable */ }
    if (!quiet) x.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  current() { return this.layer.querySelector('[data-f].focus'); }
  move(d, axis) {
    const list = this.focusables(); if (!list.length) return;
    const cur = this.current(); let i = list.indexOf(cur);
    let step = d;
    if (this.view && this.view.grid && axis === 'v' && !this.modal && cur) {
      const top = cur.offsetTop; const cols = list.filter((x) => x.offsetTop === list[0].offsetTop).length || 1; step = d * cols; void top;
    }
    i = i < 0 ? 0 : Math.min(list.length - 1, Math.max(0, i + step));
    if (list[i] !== cur) audio.ui('move');
    this.focusEl(list[i]);
  }
  side(d) {
    const cur = this.current();
    if (this.modal) { this.move(d); return; }
    if (cur && cur.adjust) { cur.adjust(d); return; }
    if (this.view && this.view.grid) { this.move(d); return; }
    if (this.view && d > 0 && this.view.right && this.view.right()) return;
    if (this.view && d < 0 && this.view.left && this.view.left()) return;
    if (this.mode === 'pause' && this.stack.length > 1 && !cur?.adjust) this.tabStep(d);
  }
  activate() {
    const cur = this.current(); if (!cur) return;
    if (cur.activate) cur.activate(); else cur.click();
  }

  pollPad() {
    if (this.editor) return;
    const p = activePad(); if (!p) { this.c.tune.pad.x = this.c.tune.pad.y = 0; return; }     // the controller in use (ui/padpick.js)
    this.pad.n = (this.pad.n || 0) + 1;
    const B = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
    const prev = this.pad.prev; const now = performance.now();
    const pressed = (i) => B(i) && !prev[i];
    const ax = (i) => deadZone(p.axes[i]);
    const any = p.buttons.some((b) => b && b.pressed) || p.axes.some((a) => Math.abs(a) > 0.5);
    if (any) notePad();
    if (any && this.device !== 'pad') { this.device = 'pad'; if (this.mode !== 'play' && this.mode !== 'intro') this.renderHintsOnly(); }
    // a held direction repeats (first after 0.35 s, then every 0.12 s; and only once it was seen held three times: a
    // short press across one slow frame of a phone is one step, not two)
    const dir = (name, on) => { const r = this.pad.rep[name]; if (!on) { delete this.pad.rep[name]; return false; } if (!r) { this.pad.rep[name] = { at: now + 350, n: 1 }; return true; } r.n++; if (now >= r.at && r.n >= 3) { r.at = now + 120; return true; } return false; };
    const m = this.mode;
    if (m === 'play') {
      this.c.tune.pad.x = ax(0); this.c.tune.pad.y = ax(1);
      const lx = ax(2), ly = ax(3); if (lx || ly) this.c.look(lx * 14, ly * 10);
      if (pressed(9)) this.pause();
      if (pressed(0) && this.game && !(this.c.heroPad && this.c.heroPad())) this.game.interact();   // the hero's controls read the pad themselves (A sprints, Y interacts)
    } else {
      this.c.tune.pad.x = this.c.tune.pad.y = 0;
      if (m === 'title') { if (this.layer.querySelector('.t-go') && (pressed(0) || pressed(12) || pressed(13))) { if (pressed(0)) this.activate(); else this.move(pressed(12) ? -1 : 1, 'v'); } else if (p.buttons.some((b, i) => b && b.pressed && !prev[i])) this.toMenu(); }
      else if (m === 'intro') { if (B(0) || B(1) || B(9)) this.holdStart('pad'); else this.holdEnd('pad'); }
      else if (m === 'ending' && this.ending && this.ending.step < this.ending.cards.length) { if (pressed(0)) this.endingNext(); }
      else if (m === 'menu' || m === 'pause' || m === 'ending' || m === 'who') {
        if (this.map && !this.modal) { const z = (p.buttons[7]?.value || 0) - (p.buttons[6]?.value || 0); this.map.pad(ax(0), ax(1), z); }
        if (dir('up', B(12) || (!this.map && ax(1) < -0.5))) this.move(-1, 'v');
        if (dir('down', B(13) || (!this.map && ax(1) > 0.5))) this.move(1, 'v');
        if (dir('left', B(14) || (!this.map && ax(0) < -0.5))) this.side(-1);
        if (dir('right', B(15) || (!this.map && ax(0) > 0.5))) this.side(1);
        if (pressed(0)) this.activate();
        if (pressed(1)) this.back();
        if (pressed(4)) this.tabStep(-1);
        if (pressed(5)) this.tabStep(1);
        if (pressed(9) && m === 'pause') this.resume();
        if (pressed(3) && this.map) this.map.centreOnPlayer();
        if (pressed(2) && this.map && !this.modal) { const { w, h } = this.map.size; this.map.click(w / 2, h / 2); }
      }
    }
    this.pad.prev = p.buttons.map((b) => !!(b && b.pressed));
  }

  // ================================================================ test hooks (window.__preview.ui, test_screens.mjs)
  testApi() {
    const u = this;
    return {
      profiles: u.prof.testApi(), medals: u.medals.testApi(), kirti: u.kirti.testApi(),
      saves2: savesTestApi(u),          // broken saves, a failed load, a full storage (saves_safe.js)
      // the touch layout editor (test_hudmode.mjs): its state, the stored layout of the player
      touchEditor: () => { const e = touchEditor(); return e ? e.state() : null; }, touchEditorSet: (st) => { const e = touchEditor(); if (e) e.setSet(st); return !!e; }, touchLayout: () => JSON.parse(JSON.stringify(loadLayout())),
      screen: () => u.screenId(), mode: () => u.mode, lang: () => u.lang, settings: () => ({ ...u.settings }), setSetting: (k, v) => u.setSetting(k, v), direct: u.direct,
      focused: () => u.focusedKey(), padPolls: () => u.pad.n || 0, lastSave: () => u.lastSave || null, lastLoad: () => u.lastLoad || null,
      // the suspend save (resume.js) and the latest save Continue would load (test_session.mjs)
      lastSuspend: () => u.lastSuspend || null, latestSave: () => { const l = SV.latestSave(); return l ? { slot: l.slot, kind: l.kind, saved_at: l.save.header.saved_at, mission: l.save.header.mission } : null; },
      saves: () => SV.listSaves().filter((s) => s.save).map((s) => ({ slot: s.slot, kind: s.kind, header: { ...s.save.header, thumbnail: s.save.header.thumbnail ? s.save.header.thumbnail.length : 0 }, position: activeEntry(s.save).position, mission: s.save.body.missions.active, time: s.save.body.world.time })),
      mapDrawn: () => (u.map ? u.map.drawn : null),
      memory: () => u.memory.length, introLine: () => u.introIndex ?? null, holdIntro: (on) => { u.introHeld = !!on; }, testTime: () => u.c.timeName(), waypoint: () => u.waypoint, map: () => (u.map ? { ...u.map.view } : null),
      // straight into play (free roam at the start), as ?skipintro=1 would have done: for the phone test
      ending: () => (u.ending ? { id: u.ending.id, step: u.ending.step, cards: u.ending.cards.length, credits: u.ending.step >= u.ending.cards.length, found: foundEndings() } : null),
      holdEnding: (on) => { u.endingHeld = !!on; }, endingNext: () => u.endingNext(), endingDone: (keep) => u.endingDone(keep),
      saveTo: (slot) => u.saveTo(slot), loadSlot: (slot) => u.loadSlot(slot), playEnding: (id) => u.playEnding({ id, found: foundEndings() }),
      endingsFound: () => foundEndings(), coldOpen: () => (u.cold.staged ? { beat: u.cold.i } : null),
      // the scripted parts of the opening in seconds (a line's time, the cards), for test_opening.mjs's clock
      openingPlan: () => ({ cold: COLD_OPEN.map((L) => lineSeconds(u.tx(L))), cards: 0.7 + 1.4 + 0.45 + TITLE_S + 0.45, intro: INTRO.map((L) => lineSeconds(u.tx(L))), loading: 0.4 + 0.4, fight: FIGHT.maxS - 5 }),
      // the cold open's fight: its state, and the end of it (as holding Skip does)
      fight: () => u.cold.fight.state(), fightResult: () => u.fightResult || null, fightWall: (s) => { FIGHT.wallS = s; return true; }, skipFight: () => { if (u.cold.fight.on) u.cold.fight.finish('skipped'); return true; },
      pause: (tab) => u.pause(tab), resume: () => u.resume(),   // (android/test/phone_check.mjs)
      _quit: () => u.quitToTitle(),        // (test_realplay.mjs: when the pause menu cannot be reached)
      skipToPlay: () => { u.introToken = null; u.stack = []; u.closeMap(); u.showLoading(false); u.setMode('play'); u.fade.classList.remove('on'); },
    };
  }
}
