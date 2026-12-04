// Mission HUD of the preview (DOM over the 3D view): objective line, subtitles with speaker names, hints,
// timers, warnings, the start prompt and card, choices, fail and passed screens, carried item, archery panel.
// Layout after doc 11 C1 (objective and subtitles bottom centre, prompts bottom right) in our own look.
import { UI, NAMES, ITEMS, SKILLS } from './text.js';

const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmtTime = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export class Hud {
  constructor(root, opts = {}) {
    this.root = root; this.lang = opts.lang || 'en'; this.heroColour = opts.heroColour || '#E3A72F';
    this.blips = new Map(); this.timers = new Map(); this.onLang = null;
    this.letterbox = el('div', 'g-letterbox', root, '<i></i><i></i>');
    this.hintBox = el('div', 'g-hint', root);
    this.warnBox = el('div', 'g-warning', root);
    this.toastBox = el('div', 'g-toast', root);
    this.timerBox = el('div', 'g-timers', root);
    this.bottom = el('div', 'g-bottom', root);
    this.choiceBox = el('div', 'g-choices', this.bottom);
    this.objBox = el('div', 'g-objective', this.bottom);
    this.subBox = el('div', 'g-sub', this.bottom);
    this.right = el('div', 'g-right', root);
    this.archBox = el('div', 'g-archery', this.right);
    this.carryBox = el('div', 'g-carry', this.right);
    this.promptBox = el('div', 'g-prompt', this.right);
    this.reticle = el('div', 'g-reticle', root, '<i></i><b></b>');
    this.card = el('div', 'g-card', root);
    this.screen = el('div', 'g-screen', root);
    this.langBtn = el('button', 'g-lang', root); this.langBtn.type = 'button';
    this.langBtn.addEventListener('click', () => this.setLang(this.lang === 'en' ? 'hi' : 'en'));
    this.touch = el('div', 'g-touch', root);
    this.render = { objective: null, sub: null };
    this.setLang(this.lang);
  }
  t(k) { return (UI[this.lang] && UI[this.lang][k]) || UI.en[k] || k; }
  name(id) { const n = NAMES[id]; return n ? (n[this.lang] ?? n.en) : (id || '').replace(/^npc_(o_|x_)?/, '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()); }
  item(id) { const n = ITEMS[id]; return n ? (n[this.lang] ?? n.en) : id; }
  setLang(l) {
    this.lang = l; document.documentElement.lang = l; this.root.classList.toggle('hi', l === 'hi');
    if (l === 'hi') loadDevanagari();
    this.langBtn.textContent = this.t('lang'); this.langBtn.title = l === 'hi' ? 'English' : 'हिन्दी';
    this.onLang && this.onLang(l);
  }

  // ---- runner services (IHud)
  setObjective(text, id) {
    this.render.objective = text;
    this.objBox.innerHTML = text ? `<span class="t">${esc(text)}</span><span class="d"></span>` : '';
    this.objBox.classList.toggle('on', !!text);
    if (text) { this.objBox.classList.remove('new'); void this.objBox.offsetWidth; this.objBox.classList.add('new'); }
  }
  objectiveDistance(m) { const d = this.objBox.querySelector('.d'); if (d) d.textContent = m == null ? '' : ` · ${Math.round(m)} ${this.t('m')}`; }
  showSubtitle(speaker, text, secs, info) {
    this.render.sub = speaker === null && text == null ? null : { speaker, text, info };
    if (!this.render.sub) { this.subBox.classList.remove('on'); this.subBox.innerHTML = ''; return; }
    const hero = speaker && speaker.startsWith('p_');
    const nm = speaker === 'narrator' ? '' : this.name(speaker);
    this.subBox.innerHTML = (nm ? `<b style="color:${hero ? this.heroColour : '#9fd3ff'}">${esc(nm)}:</b> ` : '') +
      `<span class="${speaker === 'narrator' ? 'narr' : ''}">${esc(text)}</span>` +
      (info && info.kind === 'cutscene' ? `<small>${esc(this.t(matchMedia('(pointer: coarse)').matches ? 'next_line_touch' : 'next_line'))}</small>` : '');
    this.subBox.classList.add('on');
  }
  // a line waits while its speaker is too far away to be heard: no subtitle meanwhile
  dialoguePaused(p) { this.subBox.classList.toggle('far', p); }
  showHint(text, secs = 6) {
    clearTimeout(this._hintT);
    this.hintBox.textContent = text || ''; this.hintBox.classList.toggle('on', !!text);
    if (text) this._hintT = setTimeout(() => this.hintBox.classList.remove('on'), secs * 1000 / (this.timeScale || 1));
    this.lastHint = text;
  }
  showWarning(text, left) {
    this.warnBox.classList.toggle('on', !!text);
    this.warnBox.innerHTML = text ? `${esc(text)}${left > 0 ? ` <b>${Math.ceil(left)}</b>` : ''}` : '';
    this.lastWarning = text || null;
  }
  toast(text, secs = 3) {
    const d = el('div', 'g-toastline', this.toastBox, esc(text));
    setTimeout(() => d.remove(), secs * 1000);
  }
  showTimer(name, label, left) { this.timers.set(name, { label, left }); this.drawTimers(); }
  hideTimer(name) { this.timers.delete(name); this.drawTimers(); }
  drawTimers() {
    this.timerBox.innerHTML = [...this.timers.values()].map((t) => `<div class="${t.left < 20 ? 'low' : ''}"><span>${esc(this.t('time'))}</span><b>${fmtTime(t.left)}</b></div>`).join('');
  }
  setBlip(id, info) { this.blips.set(id, info); }
  clearBlip(id) { this.blips.delete(id); }

  // ---- screens of the glue
  prompt(keyLabel, text) {
    // phones: the prompt itself is the button (game.js), so it shows a tap sign, not a keyboard key
    const key = matchMedia('(pointer: coarse)').matches ? this.t('tap') : keyLabel;
    this.promptBox.innerHTML = text ? `<kbd>${esc(key)}</kbd> ${esc(text)}` : '';
    this.promptBox.classList.toggle('on', !!text);
    this.lastPrompt = text || null;
  }
  carry(items) {
    this.carryBox.innerHTML = items.length ? `<small>${esc(this.t('carrying'))}</small>` + items.map((i) => `<div>${esc(this.item(i))}</div>`).join('') : '';
    this.carryBox.classList.toggle('on', items.length > 0);
  }
  archery(info) {
    if (!info) { this.archBox.classList.remove('on'); this.reticle.classList.remove('on'); return; }
    const dots = Array.from({ length: info.total }, (_, i) => `<i class="${i < info.left ? 'full' : ''}"></i>`).join('');
    this.archBox.innerHTML = `<div class="row"><span>${esc(this.t('arrows'))}</span><span class="dots">${dots}</span></div>` +
      `<div class="row"><span>${esc(this.t('hits'))}</span><b>${info.hits} / ${info.need}</b></div><small>${esc(this.t(matchMedia('(pointer: coarse)').matches ? 'aim_touch' : 'aim_help'))}</small>`;
    this.archBox.classList.add('on');
    this.reticle.classList.toggle('on', !!info.aiming);
    this.reticle.style.setProperty('--draw', String(info.draw || 0));
  }
  tickCard(dt) { if (this.cardLeft > 0 && (this.cardLeft -= dt) <= 0) this.card.classList.remove('on'); }
  letterboxOn(on) { this.letterbox.classList.toggle('on', on); this.root.classList.toggle('cine', on); }
  startCard(def, text) {
    this.card.innerHTML = `<small>${esc(this.t('chapter'))} ${def.chapter ?? ''} · ${esc(this.t('school'))}</small>` +
      `<h1>${esc(text(def.title))}</h1>${this.lang === 'en' && def.title.hi ? `<h2 lang="hi">${esc(def.title.hi)}</h2>` : ''}`;
    this.card.classList.add('on');
    this.cardLeft = 4.5;           // seconds of game time (the glue counts it down, so a slow computer still shows it)
  }
  choices(list, pick) {
    if (!list) { this.choiceBox.innerHTML = ''; this.choiceBox.classList.remove('on'); return; }
    this.choiceBox.innerHTML = '';
    list.forEach((c, i) => {
      const b = el('button', 'g-choice', this.choiceBox, `<kbd>${i + 1}</kbd> ${esc(c.label)}`); b.type = 'button'; b.dataset.choice = c.id;
      b.addEventListener('click', (e) => { e.stopPropagation(); pick(c.id); });
    });
    this.choiceBox.classList.add('on');
  }
  failScreen(info, actions) {
    if (!info) { this.screen.className = 'g-screen'; this.screen.innerHTML = ''; return; }
    this.screen.className = 'g-screen on fail';
    this.screen.innerHTML = `<div class="box"><h1>${esc(this.t('mission_failed'))}</h1><p>${esc(info.reason)}</p>` +
      `<div class="btns"></div><small>${esc(this.t('checkpoint'))}: ${esc(info.checkpoint || '')}</small></div>`;
    const btns = this.screen.querySelector('.btns');
    for (const [id, label, fn] of actions) { const b = el('button', 'g-btn ' + id, btns, esc(label)); b.type = 'button'; b.dataset.action = id; b.addEventListener('click', fn); }
  }
  passedScreen(result, def, text, onContinue) {
    const r = def.rewards || {};
    const medals = (def.medals || []).map((m) => { const got = result.medals.includes(m.id); return `<li class="${got ? 'got' : ''}"><i></i>${esc(text(m.text))}</li>`; }).join('');
    const sx = Object.entries(r.skill_xp || {}).map(([k, v]) => `+${v} ${esc((SKILLS[k] && (SKILLS[k][this.lang] || SKILLS[k].en)) || k)}`).join(' · ');
    const st = Object.entries(r.standing || {}).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${esc(k)}`).join(' · ');
    const rows = [
      r.nishka ? `<div><span>${esc(this.t('nishka'))}</span><b>+${r.nishka}</b></div>` : '',
      r.xp ? `<div><span>${esc(this.t('xp'))}</span><b>+${r.xp}</b></div>` : '',
      sx ? `<div><span>${esc(this.t('skill_xp'))}</span><b>${sx}</b></div>` : '',
      st ? `<div><span>${esc(this.t('standing'))}</span><b>${st}</b></div>` : '',
      (r.items || []).length ? `<div><span>${esc(this.t('items'))}</span><b>${r.items.map((i) => esc(this.item(i))).join(', ')}</b></div>` : '',
      `<div><span>${esc(this.t('time'))}</span><b>${fmtTime(result.seconds)}</b></div>`,
      result.outcome ? `<div><span>${esc(this.t('outcome'))}</span><b>${esc(result.outcome.replace(/_/g, ' '))}</b></div>` : '',
    ].join('');
    const unl = (r.unlocks || []).map((u) => `<span>${esc(u.replace(':', ': ').replace(/_/g, ' '))}</span>`).join('');
    this.screen.className = 'g-screen on pass';
    this.screen.innerHTML = `<div class="box"><h1>${esc(this.t('mission_passed'))}</h1><h2>${esc(text(def.title))}</h2>` +
      `<h3>${esc(this.t('medals'))} ${result.medals.length} / ${(def.medals || []).length}</h3><ul class="medals">${medals}</ul>` +
      `<h3>${esc(this.t('rewards'))}</h3><div class="rewards">${rows}</div>` +
      (unl ? `<h3>${esc(this.t('unlocked'))}</h3><div class="unlocks">${unl}</div>` : '') +
      `<div class="btns"></div></div>`;
    const b = el('button', 'g-btn continue', this.screen.querySelector('.btns'), esc(this.t('cont'))); b.type = 'button'; b.dataset.action = 'continue';
    b.addEventListener('click', onContinue);
  }
}

let fontAsked = false;
// Hindi text needs a Devanagari font: the page brings its own two (site/fonts, @font-face in index.html; nothing is
// fetched from the internet, the phone app has none).  Asked for at once, so the first Hindi line is drawn in them.
export function loadDevanagari() {
  if (fontAsked || !document.fonts || !document.fonts.load) return; fontAsked = true;
  for (const f of ['16px "Noto Sans Devanagari"', '600 16px "Noto Sans Devanagari"', '16px "Tiro Devanagari Hindi"']) document.fonts.load(f, 'हिन्दी').catch(() => {});
}
