// Mission HUD of the preview (DOM over the 3D view): objective line, subtitles with speaker names, hints,
// timers, warnings, the start prompt and card, choices, fail and passed screens, carried item, archery panel.
// Layout after doc 11 C1 (objective and subtitles bottom centre, prompts bottom right) in our own look.
import { UI, NAMES, ITEMS, SKILLS, ORGS } from './text.js';
import { startCard, renderFail } from './mission_card.js';     // the start card with minutes, the fail card that teaches
import { NAMES_PLAIN } from './names_plain.js';      // names for ids that read badly
import { nameHi } from './names_hi.js';
import { ITEM_NAMES } from './item_names.js';      // what missions give and have carried
import { ITEM } from './player/words.js';
import { keyCap, inputMode } from '../ui/padmode.js';
import { deafAtFirst } from '../ui/deaf.js';
import { spoken } from '../audio/spoken.js';      // what the subtitle shows is said aloud
import { subtitlePages, shortObjective, asides } from './subpages.js';      // a long hint in pages, a long objective's last sentence
import { say } from './goal_say.js';
const farText = (m, h) => (m >= 1000 ? `${(m / 1000).toFixed(1)}\u00a0${h.t('km')}` : `${Math.round(m)}\u00a0${h.t('m')}`);          // (one way of saying it on the line, the mark and the card)
// (a townsman stands in the world as npc_town_smith_bhola: his name is the one of town_smith_bhola)
const plain = (id, lang) => { const n = NAMES_PLAIN[id] || NAMES_PLAIN[(id || '').replace(/^npc_/, '')]; return n && n[lang]; };

const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmtTime = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// (the two ways: gold and blue, and the word on each: nobody has to tell them apart by the colour)
const WAY_CSS = `#game-ui .g-way2 { margin-top: -3px; } #game-ui .g-way2 small { font-size: 0.85em; opacity: 0.9; } #game-ui .g-way2 .w-b .t::before, #game-ui .g-objective.way-b > .t::before { background: #7cc7ff; } #game-ui .g-way2 .w-b .d, #game-ui .g-objective.way-b > .d { color: #a8daff; } #game-ui.cine .g-way2 { display: none; }
body:has(#game-ui.two-ways) .gg-pin { display: none !important; }
.g-wpin { position: fixed; left: 0; top: 0; width: 0; height: 0; display: none; pointer-events: none; z-index: 3; --c: #ffce4a; } .g-wpin.w-b { --c: #7cc7ff; } .g-wpin.on { display: block; } #game-ui.cine .g-wpin { display: none; }
.g-wpin i { position: absolute; left: -11px; top: -11px; width: 22px; height: 22px; box-sizing: border-box; background: var(--c); border: 2px solid #1b140d; transform: rotate(45deg) scale(0.72); box-shadow: 0 0 0 1.5px rgba(255, 250, 235, 0.85), 0 2px 8px rgba(0, 0, 0, 0.7); }
.g-wpin svg { position: absolute; left: -20px; top: -20px; width: 40px; height: 40px; display: none; overflow: visible; } .g-wpin path { fill: var(--c); stroke: #1b140d; stroke-width: 2; } .g-wpin.off i { display: none; } .g-wpin.off svg { display: block; }
.g-wpin b { position: absolute; left: 0; top: 14px; transform: translateX(-50%); white-space: nowrap; font-weight: 600; font-size: 13px; line-height: 1.3; color: #fff; background: rgba(20, 14, 8, 0.72); border-bottom: 2px solid var(--c); border-radius: 4px; padding: 1px 7px; }`;
export class Hud {
  constructor(root, opts = {}) {
    this.root = root; this.lang = opts.lang || 'en'; this.heroColour = opts.heroColour || '#E3A72F';
    this.blips = new Map(); this.timers = new Map(); this.onLang = null;
    this.letterbox = el('div', 'g-letterbox', root, '<i></i><i></i>');
    // the zones (the hero's controls, src/ui/controls.js, place them): top centre one column of what to do and what
    // just happened (objective, the round's count, timers, warning, hint, toast), so nothing there can overlap;
    // bottom centre the subtitles and choices; the prompt bottom right (desktop; on a touch screen it is the
    // context button); what is carried is a chip in the status, top left
    this.top = el('div', 'g-top', root);
    this.objBox = el('div', 'g-objective', this.top);
    this.wayBox = el('div', 'g-objective g-way2', this.top); this.wayPins = null;
    this.archBox = el('div', 'g-archery', this.top);
    this.timerBox = el('div', 'g-timers', this.top);
    this.warnBox = el('div', 'g-warning', this.top);
    this.hintBox = el('div', 'g-hint', this.top);
    this.toastBox = el('div', 'g-toast', this.top);
    this.bottom = el('div', 'g-bottom', root);
    this.choiceBox = el('div', 'g-choices', this.bottom);
    this.subBox = el('div', 'g-sub', this.bottom);
    this.right = el('div', 'g-right', root);
    this.carryBox = el('div', 'g-carry', this.right);
    this.promptBox = el('div', 'g-prompt', this.right);
    this.reticle = el('div', 'g-reticle', root, '<i></i><b></b>');
    this.card = el('div', 'g-card', root);
    this.screen = el('div', 'g-screen', root);
    this.langBtn = el('button', 'g-lang', root); this.langBtn.type = 'button'; this.langBtn.hidden = true;   // the language is picked in Settings only
    this.langBtn.addEventListener('click', () => this.setLang(this.lang === 'en' ? 'hi' : 'en'));
    this.touch = el('div', 'g-touch', root);
    // the story (campaign.js): the Dharma wheel, the feed of what changed and why, the "Next" line, teasers, chapter cards
    this.vignette = el('div', 'g-vignette', root);
    this.dharmaBox = el('div', 'g-dharma', root, dharmaWheelSvg() + '<span class="lbl"><b></b><small></small></span>');
    this.feed = el('div', 'g-feed', root);
    this.nextBox = el('div', 'g-next', this.top);
    this.top.insertBefore(this.nextBox, this.objBox);
    this.teaserBox = el('div', 'g-teaser', this.top);
    this.chapterBox = el('div', 'g-chapter', root);
    this.render = { objective: null, sub: null };
    this.setLang(this.lang);
  }
  t(k) { return (UI[this.lang] && UI[this.lang][k]) || UI.en[k] || k; }
  // (the roster id without its one-letter group, s_ servants, a_ ambient, o_ office, x_ extras: npc_s_old_chamberlain is
  // "Old chamberlain", not "S old chamberlain")
  // (an id that is no person's, "obj_market_gossips", and stands in no table of names: no name at all, never the id in words)
  name(id) { const n = NAMES[id], p = n ? n[this.lang] ?? n.en : plain(id, this.lang); return p || !/^(?:npc|p)_/.test(id || '') ? p || '' : (this.lang === 'hi' && nameHi(id)) || (id || '').replace(/^(?:npc_|p_)(?:[a-z]_)*/, '').replace(/_(?:k|p|ip)$/, '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()); }   // (no name of his own: from the id, in Hindi word by word, names_hi.js)
  item(id) { const n = ITEMS[id] || ITEM_NAMES[id] || ITEM[id]; return n ? (n[this.lang] ?? n.en) : id; }
  setLang(l) {
    this.lang = l; document.documentElement.lang = l; this.root.classList.toggle('hi', l === 'hi');
    if (l === 'hi') loadDevanagari();
    this.langBtn.textContent = this.t('lang'); this.langBtn.title = l === 'hi' ? 'English' : 'हिन्दी';
    if (this._carry) this.carry(this._carry);          // the carried card in the new language
    this.onLang && this.onLang(l);
  }

  // ---- runner services (IHud)
  setObjective(text, id, along) {
    this.objId = text && !along ? id || null : null;          // (whose metres are read: metresOf; along: a talk on the way, the metres are the way's)
    this.render.objective = text; this.objNote = null;
    this.objBox.innerHTML = text ? `<span class="t">${esc(shortObjective(text))}</span><span class="d"></span><button type="button" class="gg-q" data-ui="goal_help"></button>` : '';     // (a long one: what to do, subpages.js)
    this.objBox.classList.toggle('on', !!text);
    if (text) { this.objBox.classList.remove('new'); void this.objBox.offsetWidth; this.objBox.classList.add('new'); }
  }
  // the blip whose metres stand beside the goal: the shown goal's own, and none when what it asks for is here ("Soldiers crowd
  // round the fallen king. 1923 m" read the next goal's); a job's or a match's goal has one blip
  metresOf() { const own = this.objId && this.objId !== 'job' && [...this.blips.keys()].some((k) => k.startsWith('obj:')); if (own) return this.blips.get('obj:' + this.objId) || this.blips.get('small:' + this.objId) || null; return [...this.blips.values()].find((b) => b.kind === 'objective') || null; }
  setObjectiveNote(t, way = false) { this.objNote = t || null; this.noteWay = !!t && way; }          // what the goal counts, in the place of its metres ("Day 3 of 13"); with `way` before them ("2 / 6 · 14 m")
  objectiveDistance(m) { const d = this.objBox.querySelector('.d'); if (!d) return; const way = m == null || m < 5 ? '' : ` · ${farText(m, this)}`; const C = document.body.classList, note = this.objNote && C.contains('view-clear') && !C.contains('view-new') ? this.objNote.split(', ')[0] : this.objNote, t = note ? ` · ${note}${this.noteWay ? way : ''}` : way; if (d.textContent !== t) d.textContent = t; }      // (in a fight "2 left" is enough; "6 more coming" is there while the goal is whole, road_view.js.  No "· 0 m" where he stands: under 5 m the place is here)
  // two ways to choose from by doing (two_ways.js): w = { first: 'a' | 'b' (whose line is the goal's own), or, rest: [{ way, text, note }] }, or null
  setWays(w) {
    if (w && !this.wayCss) { this.wayCss = document.createElement('style'); this.wayCss.textContent = WAY_CSS; document.head.appendChild(this.wayCss); }
    if (w && this.objBox.nextSibling !== this.wayBox) this.objBox.after(this.wayBox);          // (right under the first way: how it is done stands below both)
    this.root.classList.toggle('two-ways', !!w); this.objBox.classList.toggle('way-b', !!w && w.first === 'b');
    this.wayBox.innerHTML = w ? w.rest.map((q) => `<div class="w-${q.way}"><small>${esc(w.or)}</small> <span class="t">${esc(shortObjective(q.text))}</span>${q.note ? `<span class="d"> · ${esc(q.note)}</span>` : ''}</div>`).join('') : ''; this.wayBox.classList.toggle('on', !!w && w.rest.length > 0);
  }
  // their two marks in the picture: [{ way, word, m, x, y, seen, rot }]; two that lie on each other stand side by side
  wayMarks(list) {
    if (!list || !list.length) { if (this.wayPins) for (const k of ['a', 'b']) this.wayPins[k].classList.remove('on'); return; }
    if (!this.wayPins) { this.wayPins = {}; for (const k of ['a', 'b']) this.wayPins[k] = el('div', 'g-wpin w-' + k, this.root, '<i></i><svg viewBox="-22 -22 44 44"><path d="M0 -20 L13 6 L0 0 L-13 6 Z"/></svg><b></b>'); }
    const foot = this.top.getBoundingClientRect ? this.top.getBoundingClientRect().bottom + 30 : 60, q = list.map((m) => ({ ...m, y: Math.max(m.y, foot) })).sort((a, b) => a.x - b.x || (a.way < b.way ? -1 : 1));
    for (let i = 1; i < q.length; i++) { const l = q[i - 1], r = q[i], over = 104 - (r.x - l.x); if (over > 0 && Math.abs(l.y - r.y) < 46) { l.x -= over / 2; r.x += over / 2; } }
    for (const k of ['a', 'b']) {
      const m = q.find((n) => n.way === k), e = this.wayPins[k]; e.classList.toggle('on', !!m); if (!m) continue; const t = m.m < 5 ? m.word : `${m.word} · ${farText(m.m, this)}`, b = e.querySelector('b'); if (b.textContent !== t) b.textContent = t;
      e.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px)`; e.classList.toggle('off', !m.seen); if (!m.seen) e.querySelector('svg').style.transform = `rotate(${m.rot.toFixed(3)}rad)`;
    }
  }
  showSubtitle(speaker, text, secs, info) {
    this.render.sub = speaker === null && text == null ? null : { speaker, text, info };
    spoken.line(speaker, text, info);
    if (!this.render.sub) { this.subBox.classList.remove('on'); this.subBox.innerHTML = ''; return; }
    const hero = speaker && speaker.startsWith('p_');
    const nm = speaker === 'narrator' ? '' : this.name(speaker);
    this.subBox.innerHTML = (nm ? `<b style="color:${hero ? this.heroColour : '#9fd3ff'}">${esc(nm)}:</b> ` : '') +
      `<span class="${speaker === 'narrator' ? 'narr' : ''}">${asides(esc(text))}</span>` +
      (info && info.kind === 'cutscene' ? `<small>${esc(this.t({ touch: 'next_line_touch', pad: 'next_line_pad' }[inputMode()] || 'next_line'))}</small>` : '');
    this.subBox.classList.add('on');
  }
  // a line waits while its speaker is too far away to be heard: no subtitle meanwhile
  dialoguePaused(p) { if (p) spoken.stop(); this.subBox.classList.toggle('far', p); }
  // key: a hint with a key is shown once per save (hintOnce, set by game.js, keeps the keys in the save's flags)
  showHint(text, secs = 5, key) {
    if (text && key && this.hintOnce && !this.hintOnce(key)) return;
    clearTimeout(this._hintT);
    // a long hint (the later chapters have hints of 30 words) in pages of a dozen words, one after the other (subpages.js)
    const pages = text ? subtitlePages(text) : [''];
    const show = (i) => {
      this.hintBox.textContent = pages[i] || ''; this.hintBox.classList.toggle('on', !!text);
      if (!text) return;
      const s = pages.length > 1 ? Math.max(3, 1.2 + 0.32 * pages[i].split(/\s+/).length) : document.body && document.body.classList.contains('view-road') ? Math.min(secs, 4) : secs;          // (on the road a hint is soon gone: src/ui/road_view.js)
      // (another word stood in its place at the edge, road_view.js: it is said after that one, else he never read it)
      let more = 3; const wait = () => { this._hintT = setTimeout(() => { if (more-- > 0 && document.body.classList.contains('view-clear') && !this.hintBox.offsetHeight) wait(); else if (i + 1 < pages.length) show(i + 1); else this.hintBox.classList.remove('on'); }, s * 1000 / (this.timeScale || 1)); }; wait();
    };
    show(0);
    this.lastHint = text;
  }
  showWarning(text, left) {
    this.warnBox.classList.toggle('on', !!text);
    this.warnBox.innerHTML = text ? `${esc(text)}${left > 0 ? ` <b>${Math.ceil(left)}</b>` : ''}` : '';
    this.lastWarning = text || null;
  }
  // the one he follows or walks with is getting away (mission.js TargetReachesPlace): the seconds left, or null: close again
  farWarning(left) { this.showWarning(left === null ? null : this.lang === 'hi' ? 'दूर हो रहे हैं! पास जाएँ' : 'Too far! Get closer', left || 0); }
  // one toast at a time, short: a new one takes the old one's place (they never stack)
  holdFeed(item) {
    (this._held = this._held || []).push(item);
    if (this._heldT) return;
    this._heldT = setInterval(() => { if (document.getElementById('title2')) return; clearInterval(this._heldT); this._heldT = null; const l = this._held; this._held = []; for (const x of l) this.consequence(...x); }, 400);
  }
  toast(text, secs = 2) {
    if (!text) return;
    text = String(text).replace(/\s*[:：]\s*$/, '');
    if (typeof document !== 'undefined' && document.getElementById('title2')) { this.holdFeed([esc(text), 'info', Math.max(2, secs), null]); return; }      // (a toast too, as a feed line after the card)
    if (this.chapterBox.classList.contains('on')) { this.consequence(esc(text), 'info', Math.max(2, secs), null); return; }      // (a new chapter's title stands in its place: at the side)
    clearTimeout(this._toastT);
    this.toastBox.textContent = '';
    const d = el('div', 'g-toastline', this.toastBox); d.textContent = text;
    this._toastT = setTimeout(() => d.remove(), Math.min(2.5, Math.max(1.2, secs)) * 1000);
  }
  showTimer(name, label, left) { this.timers.set(name, { label, left }); this.drawTimers(); }
  hideTimer(name) { this.timers.delete(name); this.drawTimers(); }
  drawTimers() {
    this.timerBox.innerHTML = [...this.timers.values()].map((t) => `<div class="${t.left < 20 ? 'low' : ''}"><span>${esc(this.t('time'))}</span><b>${fmtTime(t.left)}</b></div>`).join('');
  }
  setBlip(id, info) { this.blips.set(id, info); }
  clearBlip(id) { this.blips.delete(id); }

  // ---- screens of the glue
  // "Talk: Champa"; a person with no name of his own: only "Talk"
  named(word, name) { return name ? `${word}: ${name}` : word; }
  prompt(keyLabel, text) {
    if (text) text = text.replace(/\s*[:：]\s*$/, '');
    // touch: no key sign (the hero's context button does it there, src/ui/controls.js)
    // a controller: the pad's Y does the mission's prompt (the hero's context button, src/game/player/hero.js)
    this.promptBox.innerHTML = text ? `${keyCap(keyLabel, 'Y')}${inputMode() === 'kb' ? ' ' : ''}${esc(text)}` : '';
    this.promptBox.classList.toggle('on', !!text);
    this.lastPrompt = text || null;
  }
  // what the mission has him carry: a small chip (a bundle sign; its name beside it where there is room)
  carry(items) {
    this._carry = items;
    const names = items.map((i) => this.item(i));
    this.carryBox.innerHTML = items.length ? `<i>${BUNDLE}</i><span>${esc(names.join(', '))}</span>${items.length > 1 ? `<b>${items.length}</b>` : ''}` : '';
    this.carryBox.title = names.join(', ');
    this.carryBox.setAttribute('aria-label', `${this.t('carrying')}: ${names.join(', ')}`);
    this.carryBox.classList.toggle('on', items.length > 0);
  }
  archery(info) {
    if (!info) { this.archBox.classList.remove('on'); this.reticle.classList.remove('on'); return; }
    const dots = Array.from({ length: info.total }, (_, i) => `<i class="${i < info.left ? 'full' : ''}"></i>`).join('');
    this.archBox.innerHTML = `<div class="row"><span>${esc(this.t('arrows'))}</span><span class="dots">${dots}</span></div>` +
      `<div class="row"><span>${esc(this.t('hits'))}</span><b>${Math.min(info.hits, info.need)} / ${info.need}</b></div><small>${esc(this.t({ touch: 'aim_touch', pad: 'aim_pad' }[inputMode()] || 'aim_help'))}</small>`;
    this.archBox.classList.add('on');
    this.reticle.classList.toggle('on', !!info.aiming);
    this.reticle.style.setProperty('--draw', String(info.draw || 0));
  }
  tickCard(dt) { if (this.cardLeft > 0 && (this.cardLeft -= dt) <= 0) this.card.classList.remove('on'); }
  letterboxOn(on) { if (on && !this.root.classList.contains('cine')) { clearTimeout(this._toastT); this.toastBox.textContent = ''; }          // (a word of the fight before does not stand over the scene)
    this.letterbox.classList.toggle('on', on); this.root.classList.toggle('cine', on); }
  startCard(def, text, chapterName) {
    // (a chapter's own name, never chapter 1's for another chapter: "CHAPTER 14 · SCHOOL OF ARMS" when the names were not read)
    const where = chapterName || (def.chapter == null ? this.t('kind_' + def.kind) : '');
    startCard(this.card, def, text, this.lang, [def.chapter != null ? say(this.lang, 'chapter', { n: def.chapter }) : '', where].filter(Boolean).join(' · '));
    this.cardLeft = 5;           // seconds of game time (the glue counts it down, so a slow computer still shows it)
  }
  choices(list, pick, opts) {
    const big = !!(opts && opts.big);
    this.vignette.classList.toggle('on', !!list && big);
    this.choiceBox.classList.toggle('big', !!list && big);
    document.body.classList.toggle('asking', !!list && !big && !!(opts && opts.ask));       // a question of the story: nobody moves till it is answered (site/index.html)
    if (!list) { this.choiceBox.innerHTML = ''; this.choiceBox.classList.remove('on'); return; }
    this.choiceBox.innerHTML = big ? `<div class="g-bigtitle"><i></i><span>${esc(this.t('remembered_q'))}</span><i></i></div>` : opts && opts.q ? `<p class="g-asked">${esc(opts.q)}</p>` : '';          // (q: the question over its answers, as long as they are up)
    list.forEach((c, i) => {
      const b = el('button', 'g-choice', this.choiceBox, `${keyCap(String(i + 1), null)}${inputMode() === 'kb' ? ' ' : ''}${esc(c.label)}`); b.type = 'button'; b.dataset.choice = c.id;
      b.addEventListener('click', (e) => { e.stopPropagation(); pick(c.id); });
    });
    this.choiceBox.classList.add('on'); deafAtFirst(this.choiceBox, 500, /^Digit[1-9]$/);       // (a thumb that taps the talk on picks nothing by it)
  }
  failScreen(info, actions) {
    if (!info) { this.screen.className = 'g-screen'; this.screen.innerHTML = ''; return; }
    renderFail(this.screen, info, actions, this.lang);
  }
  passedScreen(result, def, text, onContinue) {
    const r = def.rewards || {};
    const medals = (def.medals || []).map((m) => { const got = result.medals.includes(m.id); return `<li class="${got ? 'got' : ''}"><i></i>${esc(text(m.text))}</li>`; }).join('');
    const sx = Object.entries(r.skill_xp || {}).map(([k, v]) => `+${v} ${esc((SKILLS[k] && (SKILLS[k][this.lang] || SKILLS[k].en)) || k)}`).join(' · ');
    const st = Object.entries(r.standing || {}).map(([k, v]) => `${v > 0 ? '+' : '−'}${Math.abs(v)} ${esc(ORGS[k] ? ORGS[k][this.lang] || ORGS[k].en : this.name(k))}`).join(' · ');
    const rows = [
      r.nishka ? `<div><span>${esc(this.t('nishka'))}</span><b>+${r.nishka}</b></div>` : '',
      r.xp ? `<div><span>${esc(this.t('xp'))}</span><b>+${r.xp}</b></div>` : '',
      sx ? `<div><span>${esc(this.t('skill_xp'))}</span><b>${sx}</b></div>` : '',
      st ? `<div><span>${esc(this.t('standing'))}</span><b>${st}</b></div>` : '',
      (r.items || []).length ? `<div><span>${esc(this.t('items'))}</span><b>${r.items.map((i) => esc(this.item(i))).join(', ')}</b></div>` : '',
      `<div><span>${esc(this.t('time'))}</span><b>${fmtTime(result.seconds)}</b></div>`,
    ].join('');
    this.screen.className = 'g-screen on pass';
    this.screen.innerHTML = `<div class="box"><h1>${esc(this.t('mission_passed'))}</h1><h2>${esc(text(def.title))}</h2>` +
      `<h3>${esc(this.t('medals'))} ${result.medals.length} / ${(def.medals || []).length}</h3><ul class="medals">${medals}</ul>` +
      `<h3>${esc(this.t('rewards'))}</h3><div class="rewards">${rows}</div>` +
      `<div class="btns"></div></div>`;
    const b = el('button', 'g-btn continue', this.screen.querySelector('.btns'), esc(this.t('cont'))); b.type = 'button'; b.dataset.action = 'continue';
    b.addEventListener('click', onContinue);
  }
  // ---- the story HUD (campaign.js, game.js)
  // the Dharma wheel (doc 02 B7): five bands from Cruel to Righteous; the needle turns with a CSS transform only
  dharma(value, band, bandName) {
    const v = Math.max(-100, Math.min(100, Math.round(value)));
    if (this._dv === v && this._db === bandName) return;
    const first = this._dv === undefined; const up = !first && v > this._dv; const down = !first && v < this._dv;
    this._dv = v; this._db = bandName;
    this.dharmaBox.style.setProperty('--a', `${(v / 100) * 150}deg`);
    this.dharmaBox.dataset.band = band;
    this.dharmaBox.querySelector('.lbl b').textContent = bandName;
    this.dharmaBox.querySelector('.lbl small').textContent = `${this.t('dharma')} ${v > 0 ? '+' : ''}${v}`;
    if (up || down) { this.dharmaBox.classList.remove('up', 'down'); void this.dharmaBox.offsetWidth; this.dharmaBox.classList.add(up ? 'up' : 'down'); }
  }
  showDharma(on) { this.dharmaBox.classList.toggle('on', !!on); }
  // one line of the feed: "+5 Dharma — you spared him" (kind: good, bad, event_blue, event_red, info)
  // key: a line of the same key still on screen is rewritten in place (no stack of "+2 Dharma" lines)
  consequence(html, kind = 'info', secs = 6, key) {
    // the title card at the first ride out ("Hastinapura · Dawn", endcards.js OB2): a feed line ("Kirti 7%") waits
    // until it has gone, then shows (it lay over the card)
    if (typeof document !== 'undefined' && document.getElementById('title2')) { this.holdFeed([html, kind, secs, key]); return; }
    const old = key && [...this.feed.children].find((x) => x.dataset.key === key && !x.classList.contains('out'));
    if (old) { old.className = 'g-feedline ' + kind; old.innerHTML = html; this.feedLife(old, secs); this.lastConsequence = old.textContent; return; }
    const d = el('div', 'g-feedline ' + kind, null, html); if (key) d.dataset.key = key;
    // what matters most stays: a remembered choice (rare) outranks a Dharma change, Dharma outranks respect, respect a rumour or a note
    const txt = d.textContent || ''; d.dataset.prio = key === 'mem' ? 3 : /dharma|धर्म/i.test(txt) || /dharma/i.test(key || '') ? 2 : /respect|सम्मान/i.test(txt) || /standing/i.test(key || '') ? 1 : 0;
    this.feed.prepend(d);
    while (this.feed.children.length > 2) {                                      // two lines at most: drop the least, oldest first
      const lines = [...this.feed.children]; let drop = lines[lines.length - 1];
      for (const x of lines.slice().reverse()) if (Number(x.dataset.prio || 0) < Number(drop.dataset.prio || 0)) drop = x;
      drop.remove();
    }
    this.feedLife(d, secs);
    this.lastConsequence = d.textContent;
  }
  // a feed line's time runs only while no screen (the pass screen, the fail screen) covers the game: a Dharma line of a
  // mission's rewards is still there when the player continues; a line rewritten in place gets its full time again
  feedLife(d, secs) {
    d._left = secs * 1000 / (this.timeScale || 1); if (d._t) return;
    const tick = () => { if (!d.isConnected) return; if (!this.screen.classList.contains('on')) d._left -= 250; if (d._left > 0) { d._t = setTimeout(tick, 250); return; } d.classList.add('out'); setTimeout(() => d.remove(), 600); };
    d._t = setTimeout(tick, 250);
  }
  // "A  Next: <mission>  230 m" while no mission runs: one line.  On a phone the name goes after some seconds and the
  // letter and the distance stay (index.html .g-next); it comes again with a new goal and when the line comes back
  setNext(text, letter) {
    if (text === this._next && letter === this._nextL) return;
    this._next = text; this._nextL = letter; const pre = `${this.t('next')}: `;
    this.nextBox.innerHTML = text ? `<i>${esc(letter || '!')}</i><span class="t">${text.startsWith(pre) ? `<em>${esc(pre)}</em>${esc(text.slice(pre.length))}` : esc(text)}</span><span class="d"></span><button type="button" class="gg-q" data-ui="goal_help"></button>` : '';
    this.nextBox.classList.toggle('on', !!text);
  }
  nextDistance(m) { const d = this.nextBox.querySelector('.d'); if (d) { const t = m == null ? '' : farText(m, this); if (d.textContent !== t) d.textContent = t; } }
  // a new story mission on the map: a short card with its first lines
  teaser(info) {
    clearTimeout(this._teaserT);
    // (the new chapter's title first, then the new mission's card: both lay on the middle of the screen)
    if (this.chapterBox.classList.contains('on')) { this._teaserT = setTimeout(() => { if (!this.render.objective) this.teaser(info); }, 400); return; }
    this.teaserBox.innerHTML = `<small>${esc(info.head)}</small><b>${esc(info.title)}</b><p>${esc(info.line)}</p><em><i>${esc(info.letter || '!')}</i>${esc(info.where)}</em>`;
    this.teaserBox.classList.remove('on'); void this.teaserBox.offsetWidth; this.teaserBox.classList.add('on');
    this._teaserT = setTimeout(() => this.teaserBox.classList.remove('on'), (info.secs || 9) * 1000);
    this.lastTeaser = info.title; this._teaserInfo = info;
  }
  // a new chapter: its number, name, book of the epic and what happens in it
  chapterCard(info) {
    clearTimeout(this._chapT);
    this.chapterBox.innerHTML = `<small>${esc(this.t('chapter'))} ${info.n}</small><h1>${esc(info.title)}</h1><p>${esc(info.parva)}</p><em>${esc(info.event)}</em>`;
    this.chapterBox.classList.remove('on'); void this.chapterBox.offsetWidth; this.chapterBox.classList.add('on');
    { const t = this.toastBox.textContent; if (t) { clearTimeout(this._toastT); this.toastBox.textContent = ''; this.toast(t); } }          // (one that is up: to the side)
    if (this.teaserBox.classList.contains('on')) { this.teaserBox.classList.remove('on'); this.teaser(this._teaserInfo); }       // one up already: again after the title
    this._chapT = setTimeout(() => this.chapterBox.classList.remove('on'), (info.secs || 7) * 1000);
  }
}

// the Dharma wheel: a chariot wheel whose rim is the five bands of doc 02 B7 (300 degrees from Cruel to Righteous) and
// a needle; 54 x 54 px of SVG, drawn once
export function dharmaWheelSvg() {
  const R = 22, seg = [['#7d1d12', -150, -91.5], ['#b0561f', -90, -31.5], ['#cdbf9c', -30, 30], ['#7fae4a', 31.5, 90], ['#f0c24a', 91.5, 150]];
  const pt = (a, r) => { const t = ((a - 90) * Math.PI) / 180; return [(Math.cos(t) * r).toFixed(2), (Math.sin(t) * r).toFixed(2)]; };
  let arcs = '';
  for (const [c, a0, a1] of seg) { const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R); arcs += `<path d="M${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1}" stroke="${c}"/>`; }
  let spokes = '';
  for (let i = 0; i < 8; i++) { const [x, y] = pt(i * 45, 15); spokes += `<line x1="0" y1="0" x2="${x}" y2="${y}"/>`; }
  return `<svg class="wh" viewBox="-27 -27 54 54" aria-hidden="true"><g fill="none" stroke-width="6" stroke-linecap="butt">${arcs}</g>` +
    `<g stroke="rgba(244,234,214,0.35)" stroke-width="1.4">${spokes}<circle r="15" fill="none"/></g>` +
    `<g class="needle"><path d="M0 -27 L4 -17 L-4 -17 Z" fill="#fff" stroke="#1b140d" stroke-width="1"/><line x1="0" y1="-17" x2="0" y2="-4" stroke="#fff" stroke-width="2"/></g><circle r="4" fill="#f4ead6"/></svg>`;
}

const BUNDLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9l8-4 8 4-8 4zM4 9v6l8 4 8-4V9M12 13v6"/></svg>';

let fontAsked = false;
// Hindi text needs a Devanagari font: the page brings its own two (site/fonts, @font-face in index.html; nothing is
// fetched from the internet, the phone app has none).  Asked for at once, so the first Hindi line is drawn in them.
export function loadDevanagari() {
  if (fontAsked || !document.fonts || !document.fonts.load) return; fontAsked = true;
  for (const f of ['16px "Noto Sans Devanagari"', '600 16px "Noto Sans Devanagari"', '16px "Tiro Devanagari Hindi"']) document.fonts.load(f, 'हिन्दी').catch(() => {});
}
