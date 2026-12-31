// The player's progress, shown like a level map: the Journey screen (title menu and pause) and the short "Mission
// complete" card after each mission.  Everything comes from the game's own data: the missions and chapters of
// ui_data.json (make_data.mjs, from game/missions) in story order, campaign.js CHAIN / SIDE, and what the save or the
// running game says was passed (missionLog: medals, outcome), the flags (chNN.done, dharma.side), Dharma, the purse,
// the play time and the side activities' records (activities.js).  No mission list is written here.
import { activeEntry } from '../game/heroes_rules.js';
import { CHAIN, SIDE, chapterFlag, bandOf } from '../game/campaign.js';
import { pw, crestSvg } from './profile_words.js';
import { COLORS } from './profiles.js';
import { tierOf } from '../game/medals.js';
import { bigRows } from '../game/acts_chain.js';
import { mw, coinSvg } from './medals_words.js';
import { evalCond } from '../game/mission.js';
import { levelOf, rankOf, lw } from '../game/progress_ui.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const SIDE_KINDS = new Set([...SIDE, 'random_event']);
// a mission only one side plays (availability: flag dharma.side equals ...)
const sideGate = (m) => { for (const r of m.availability?.requires || []) if (r && r.type === 'flag' && r.flag === 'dharma.side') return r.equals; return null; };

// ---------------------------------------------------------------- where the numbers come from
export const emptySrc = () => ({ passed: new Map(), flag: () => undefined, dharma: 0, xp: 0, money: 0, playTime: 0, jobs: null, active: null, open: null });
export function srcFromGame(g, extra = {}) {
  if (!g) return emptySrc();
  return { passed: new Map(g.hub.missionLog.passed), flag: (k) => g.flags.get(k), dharma: g.progress.dharma || 0, xp: g.progress.xp || 0, money: g.money || 0,
    jobs: g.jobs ? g.jobs.rec : null, open: g.campaign ? openNow(g.campaign) : null, playTime: 0, active: null, ...extra };
}
// the open story missions, the campaign's next first (the prep a plan card sent the player to)
function openNow(cam) { const o = cam.openChain().map((m) => m.id); const n = cam.next(); if (n && o[0] !== n.id) { o.splice(o.indexOf(n.id), 1); o.unshift(n.id); } return o; }
export function srcFromSave(save) {
  if (!save || !save.body) return emptySrc();
  const b = save.body, h = activeEntry(save), flags = (b.world && b.world.flags) || {};
  return { passed: new Map((b.missions?.passed || []).map(({ id, ...rec }) => [id, rec])), flag: (k) => flags[k], dharma: h.dharma || 0, xp: h.xp || 0,
    money: (h.purse?.nishka || 0) + (h.purse?.krishnala || 0) / 100, playTime: save.header?.play_time_s || 0,
    jobs: b.jobs && b.jobs.rec ? b.jobs.rec : null, active: b.missions?.active?.id || null, open: null };
}

// a story mission that will not be played on this path: the prep of the other plan (ch04's tunnel by land or by river),
// one open only until a later mission is passed (ch06's dugouts), anything of a chapter that is over.  Such missions
// are not counted, so a whole story reads 100 % and a whole chapter n / n (they read 154 / 159 before: never full).
export function closedOnPath(m, src) {
  if (src.passed.has(m.id) || (src.keep || []).includes(m.id)) return false;
  if (m.chapter && src.flag(chapterFlag(m.chapter))) return true;
  for (const r of m.availability?.requires || []) {
    if (!r) continue;
    if (r.type === 'flag' && r.equals !== undefined && r.equals !== true && r.flag !== 'dharma.side') { const v = src.flag(r.flag); if (v != null && v !== r.equals) return true; }
    if (r.type === 'not') for (const c of r.of || []) if (c && c.type === 'mission_passed' && src.passed.has(c.mission)) return true;
  }
  return false;
}
// the story missions open now, from the save's flags and passes alone (the title's Journey has no running game)
export function openOf(D, src, chapterNow) {
  const log = { isPassed: (id) => src.passed.has(id), failsAt: () => 0, passed: src.passed };
  const ctx = { getFlag: (k) => src.flag(k), log, progress: { chapter: chapterNow, dharma: src.dharma || 0, standing: {}, skill: {}, level: 1, grade: 'padati', kingsMen: 0 },
    hub: { inventory: { nishka: () => src.money || 0, count: () => 0 }, clock: { hour: 12 } }, doneObjectives: new Set(), stagesReached: new Set(), timerExpired: () => false, getCounter: () => 0 };
  const ok = (m) => { try { return (m.availability?.requires || []).every((r) => evalCond(r, ctx)); } catch { return false; } };
  return D.missions.filter((m) => CHAIN.has(m.kind) && !src.passed.has(m.id) && ok(m)).map((m) => m.id);
}

// ---------------------------------------------------------------- the state of the journey
export function journeyState(D, src) {
  const side = src.flag('dharma.side') ?? null;
  // before the side is taken (chapter 10) the Pandava road is counted: the other's missions come in its place after
  const skipped = (m) => { const s = sideGate(m); return !!(s && (side ? s !== side : s === 'kaurava')); };
  const chain = D.missions.filter((m) => CHAIN.has(m.kind) && m.chapter && !skipped(m) && !closedOnPath(m, src));
  let chapterNow = D.chapters.length;
  for (const ch of D.chapters) if (!src.flag(chapterFlag(ch.n))) { chapterNow = ch.n; break; }
  const complete = !!src.flag('game.complete');
  const openIds = src.open || (complete ? [] : openOf(D, src, chapterNow));
  const open = new Set(openIds);
  const nextM = complete ? null : (src.active && chain.find((m) => m.id === src.active))
    || (openIds.length ? D.missions.find((m) => m.id === openIds[0]) : null)
    || chain.find((m) => !src.passed.has(m.id) && m.chapter >= chapterNow) || null;
  let medalsGot = 0, medalsMax = 0;
  const chapters = D.chapters.map((ch) => {
    const missions = chain.filter((m) => m.chapter === ch.n).map((m) => {
      const rec = src.passed.get(m.id); const got = rec && Array.isArray(rec.medals) ? rec.medals.length : 0; const max = m.medals || 0;
      medalsMax += max; medalsGot += got;
      const state = rec ? 'done' : nextM && m.id === nextM.id ? 'now' : open.has(m.id) ? 'open' : 'locked';
      return { id: m.id, m, state, got, max, tier: tierOf(got, max), jump: !!(rec && rec.jump) };
    });
    const done = missions.filter((x) => x.state === 'done').length;
    const state = src.flag(chapterFlag(ch.n)) || ch.n < chapterNow || (complete && ch.n <= chapterNow) ? 'done' : ch.n === chapterNow ? 'now' : 'locked';
    const rows = bigRows(missions);          // (what the screen counts: a big mission is one, its acts under it)
    return { n: ch.n, ch, state, missions, done, total: missions.length, rows, rowsDone: rows.filter((x) => x.state === 'done').length };
  });
  const storyDone = chain.filter((m) => src.passed.has(m.id)).length;
  const sideAll = D.missions.filter((m) => SIDE_KINDS.has(m.kind));
  const sideDone = sideAll.filter((m) => src.passed.has(m.id)).length;
  return { chapters, chapterNow, complete, next: nextM, story: { done: storyDone, total: chain.length, pct: chain.length ? Math.round((storyDone / chain.length) * 1000) / 10 : 0 },
    side: { done: sideDone, total: sideAll.length }, medals: { got: medalsGot, max: medalsMax }, dharma: src.dharma, band: bandOf(src.dharma || 0).id,
    level: levelOf(src.xp || 0), rank: rankOf(levelOf(src.xp || 0)).id,
    money: src.money, playTime: src.playTime, records: records(src.jobs), any: storyDone > 0 || sideDone > 0 || src.playTime > 0 };
}
// the side activities' best records (activities.js rec), only the ones played
function records(rec) {
  if (!rec) return [];
  const out = []; const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  if (rec.archery && rec.archery.rounds) out.push(['r_archery', rec.archery.best != null ? `${rec.archery.best} / 50` : '—']);
  if (rec.race && rec.race.races) out.push(['r_race', rec.race.best != null ? mmss(rec.race.best) : '—']);
  if (rec.malla && rec.malla.bouts) out.push(['r_malla', `${rec.malla.wins || 0} {wins}`]);
  if (rec.courier && rec.courier.runs) out.push(['r_courier', String(rec.courier.runs)]);
  if (rec.bounty && rec.bounty.taken) out.push(['r_bounty', String(rec.bounty.taken)]);
  return out;
}
// one short line about a mission: the first sentence of its summary, cut at a word
export function curiosity(text, max = 64) {
  const t = String(text || '').replace(/\s+/g, ' ').trim(); if (!t) return '';
  const first = t.split(/(?<=[.!?।])\s+/)[0];
  if (first.length <= max) return first;
  return first.slice(0, max).replace(/[\s,;:]+\S*$/, '') + '…';
}
export const pctText = (p) => `${p >= 10 || p === 0 ? Math.round(p) : p.toFixed(1)}%`;
export function playText(lang, s) {
  s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}${pw(lang, 'h')} ${m}${pw(lang, 'min')}` : `${m}${pw(lang, 'min')}`;
}
export const stars = (got, max) => Array.from({ length: max }, (_, i) => `<i class="${i < got ? 'on' : 'off'}">★</i>`).join('');
export function crestBadge(p, cls = '') {
  return `<span class="pf-badge ${cls}" style="--pc:${p ? COLORS[p.color] || COLORS.gold : COLORS.gold}">${crestSvg(p ? p.crest : 'sun')}</span>`;
}

// ---------------------------------------------------------------- the Journey screen (a panel of ui.js)
// u: the Ui (t, tx, lang, focusEl, focusGroup); J: journeyState; profile: the active profile record
export function buildJourney(body, res, u, J, profile) {
  const w = (k, v) => pw(u.lang, k, v);
  body.classList.add('jy');
  // the totals
  const top = el('div', 'jy-top', body);
  if (profile) el('div', 'jy-who', top, `${crestBadge(profile)}<b data-ui="journey_name">${esc(profile.name)}</b>`);
  const stat = (k, v, cls = '', ui = '') => el('div', 'jy-stat ' + cls, top, `<small>${esc(w(k))}</small><b${ui ? ` data-ui="${ui}"` : ''}>${v}</b>`);
  const stat2 = (label, v, ui) => el('div', 'jy-stat', top, `<small>${esc(label)}</small><b data-ui="${ui}">${v}</b>`);
  stat('story', `<span class="jy-ring" style="--p:${J.story.pct}"></span>${esc(pctText(J.story.pct))}`, 'big', 'journey_pct');
  stat('medals', `<span class="jy-star">★</span>${J.medals.got}<small>/${J.medals.max}</small>`);
  stat('time', esc(playText(u.lang, J.playTime)));
  stat('dharma', `<span class="jy-band b-${J.band}"></span>${esc(w('band_' + J.band))}`);
  { const r = rankOf(J.level); stat2(lw(u.lang, 'level'), `${J.level} <small>${esc(u.lang === 'hi' ? r.hi : r.en)}</small>`, 'journey_level'); }
  stat('purse', `${Math.floor(J.money * 10 + 1e-6) / 10} <small>${esc(w('nishka'))}</small>`);
  // the chapters as a path of nodes
  const path = el('div', 'jy-path', body);
  const nodes = J.chapters.map((c) => {
    const b = el('button', `jy-node ${c.state}`, path, `<b${c.state === 'now' ? ` style="--p:${c.total ? Math.round((c.rowsDone / c.rows.length) * 100) : 0}"` : ''}>${c.state === 'done' ? '✓' : c.n}</b>${c.state === 'now' ? `<small>${esc(w('now'))}</small>` : ''}`);
    b.type = 'button'; b.dataset.f = 'p'; b.dataset.ui = 'journey_ch_' + c.n; b.dataset.state = c.state;
    b.setAttribute('aria-label', `${w('chapter')} ${c.n}`);
    return b;
  });
  const main = el('div', 'jy-main', body);
  const chBox = el('section', 'jy-card jy-ch', main);
  const aside = el('aside', 'jy-aside', main);
  // the next goal, the side work and the records
  const N = J.next;
  if (N) el('div', 'jy-card jy-next', aside, `<small>${esc(w('next'))} · ${esc(w('chapter'))} ${N.chapter}</small><b data-ui="journey_next">${esc(u.tx(N.title))}</b><p>${esc(curiosity(u.tx(N.summary)))}</p>`);
  else el('div', 'jy-card jy-next', aside, `<small>${esc(w('next'))}</small><b data-ui="journey_next">${esc(w(J.complete ? 'story_done' : 'no_progress'))}</b>`);
  const sideBox = el('div', 'jy-card jy-sidebox', aside, `<div class="jy-kv"><span>${esc(w('side'))}</span><b data-ui="journey_side">${J.side.done} / ${J.side.total}</b></div>`);
  if (J.records.length) {
    el('h5', '', sideBox, esc(w('best')));
    for (const [k, v] of J.records) el('div', 'jy-kv', sideBox, `<span>${esc(w(k))}</span><b>${esc(v.replace('{wins}', w('wins')))}</b>`);
  }
  // the player's own numbers (medals_ui.js)
  if (u.medals) {
    const cb = el('button', 'jy-chron', aside, `<span>${esc(mw(u.lang, 'chronicle'))}</span><i>›</i>`); cb.type = 'button'; cb.dataset.f = 'p'; cb.dataset.ui = 'journey_chronicle';
    cb.addEventListener('click', () => u.push('chronicle'));
  }
  if (u.kirti) u.kirti.journeyButton(aside);          // Kirti, the compendium (kirti_ui.js)
  let sel = Math.max(0, J.chapters.findIndex((c) => c.state === 'now'));
  if (J.complete) sel = J.chapters.length - 1;
  const show = (i, focus) => {
    sel = Math.max(0, Math.min(J.chapters.length - 1, i)); const c = J.chapters[sel];
    nodes.forEach((b, k) => b.classList.toggle('sel', k === sel));
    chBox.innerHTML = `<header><small>${esc(w('chapter'))} ${c.n}</small><h3>${esc(u.lt(c.ch.title))}</h3><span class="jy-count">${c.rowsDone} / ${c.rows.length}</span></header><ol class="jy-ms"></ol>`;
    const ol = chBox.querySelector('.jy-ms');
    // (parts: a big mission, its acts under it; the whole is played again from its first act, or one act where not all may be)
    const lines = c.rows.flatMap((x) => (x.parts ? [{ ...x, id: 'big_' + x.id, m: { title: x.title, replay: x.whole }, first: x.parts[0].id, tier: tierOf(x.got, x.max) }, ...x.parts.map((p) => ({ ...p, act: true, m: x.whole ? { ...p.m, replay: false } : p.m }))] : [x]));
    for (const x of lines) {
      const done = x.state === 'done';
      const li = el('li', x.state + (x.act ? ' act' : ''), ol, `<i></i><span>${esc(x.state === 'locked' && c.state === 'locked' ? '· · ·' : u.tx(x.m.title))}</span>${done ? `${coinSvg(x.tier)}<em>${stars(x.got, x.max)}</em>` : x.state === 'now' ? `<em class="now">${esc(w('now'))}</em>` : ''}`);
      li.dataset.ui = 'journey_m_' + x.id; li.dataset.state = x.state; if (done) li.dataset.tier = x.tier;
      // a story mission passed (not skipped by a chapter jump) whose file allows it: Replay (medals only, the story stays)
      if (done && x.m.replay && !x.jump && u.medals && !u.medals.replaying()) {
        const rb = el('button', 'jy-rp', li, esc(mw(u.lang, 'replay'))); rb.type = 'button'; rb.dataset.f = 'p'; rb.dataset.ui = 'replay_' + x.id;
        rb.addEventListener('click', () => u.medals.replay(x.first || x.id, !!x.first));
      }
    }
    const nb = nodes[sel]; const pr = path.getBoundingClientRect(), r = nb.getBoundingClientRect();
    if (r.left < pr.left + 20 || r.right > pr.right - 20) path.scrollLeft += r.left - pr.left - (pr.width - r.width) / 2;
    if (focus) u.focusEl(nb, true);
  };
  nodes.forEach((b, i) => { b.addEventListener('click', () => show(i, true)); b.addEventListener('focus', () => { if (sel !== i) show(i); }); });
  show(sel);
  requestAnimationFrame(() => show(sel));            // once laid out: the path scrolled to the chapter of now
  res.right = () => { show(sel + 1, true); return true; };
  res.left = () => { show(sel - 1, true); return true; };
  res.focusFirst = () => nodes[sel];
  return { select: (n) => show(n - 1), selected: () => J.chapters[sel].n };
}

// ---------------------------------------------------------------- the "Mission complete" card (in the HUD's pass screen)
// before / after: journeyState without and with this mission; earned: [[label, value]]; medals: [{ text, state }]
// (state: new | got | kept | no); tier: the metal of the best (copper / silver / gold); replay: this run was a replay
// (the story does not move: no rewards, no progress); onReplay: the Replay (or Again) button, null for none
export function missionCard(screen, o) {
  const { lang, title, kind, max, earned, before, after, chapter, chapterDone, onContinue, medals = [], tier = 'copper', replay = false, onReplay = null, opened = [] } = o;
  const w = (k) => pw(lang, k), m = (k) => mw(lang, k);
  const story = CHAIN.has(kind);
  const ch = chapter ? after.chapters.find((c) => c.n === chapter) : null;
  const ch0 = ch ? before.chapters.find((c) => c.n === chapter) : null, own = new Set(o.ids || [o.id]);
  // the bar: the chapter for a story mission (it moves a good step), the side jobs for the others
  const [a0, a1, tot] = ch ? [ch0.rowsDone, ch.rowsDone, ch.rows.length] : [before.side.done, after.side.done, after.side.total];
  const p0 = tot ? (a0 / tot) * 100 : 0, p1 = tot ? (a1 / tot) * 100 : 0;
  screen.className = 'g-screen on pass pf-done' + (replay ? ' rp' : '');
  const prog = replay ? `<p class="pfc-same" data-ui="card_same">${esc(m('story_same'))}</p>` :
    `<div class="pfc-prog"><div class="pfc-row"><span>${esc(ch ? `${w('chapter')} ${ch.n}` : w('side'))}</span><b data-ui="card_count">${a0} / ${tot}</b></div>` +
    `<div class="pfc-bar"><i style="width:${p0}%"></i></div>` +
    (ch ? `<div class="pfc-nodes">${ch.rows.map((x) => `<i class="${x.state === 'done' ? ((x.parts || [x]).some((p) => own.has(p.id)) ? 'just' : 'done') : x.state === 'now' ? 'now' : ''}"></i>`).join('')}</div>` : '') +
    `<div class="pfc-ch">${chapterDone ? `<b>${esc(w('chapter_done'))}</b> · ` : ''}${esc(w('story'))} <b data-ui="card_pct">${esc(pctText(story ? before.story.pct : after.story.pct))}</b></div></div>`;
  screen.innerHTML = `<div class="pfc${max > 4 ? ' many' : ''}" data-ui="mission_card"><small class="pfc-k">${esc(replay ? m('replaying') : w(story ? 'mission_complete' : 'job_done'))}</small><h2>${esc(title)}</h2>` + (o.acts ? `<p class="pfc-acts" data-ui="card_acts">${esc(o.acts)}</p>` : '') +
    `<div class="pfc-medal" data-ui="card_tier" data-tier="${tier}">${coinSvg(tier)}<b>${esc(m(tier))}</b></div>` +
    (max ? `<ul class="pfc-stars md-list" data-ui="card_stars">${medals.map((x) => `<li class="${x.state}"><i></i><span>${esc(x.text)}</span>${x.state === 'new' ? `<em>${esc(m('new_medal'))}</em>` : ''}</li>`).join('')}</ul>` : '') +
    (earned.length ? `<div class="pfc-earn">${earned.map(([v, k]) => `<span><b>${esc(v)}</b> ${esc(k)}</span>`).join('')}</div>` : '') +
    (opened.length ? `<div class="pfc-new" data-ui="card_new"><small>${esc(w('new_map'))}</small>${opened.slice(0, 3).map((x) => `<span>${esc(x)}</span>`).join('')}${opened.length > 3 ? `<em>+${opened.length - 3}</em>` : ''}</div>` : '') +
    prog + `<div class="btns"></div></div>`;
  const row = screen.querySelector('.btns');
  if (onReplay) {
    const r = el('button', 'g-btn replay', row, esc(m(replay ? 'again' : 'replay'))); r.type = 'button'; r.dataset.action = 'replay'; r.dataset.ui = 'card_replay';
    r.addEventListener('click', onReplay);
  }
  const b = el('button', 'g-btn continue', row, esc(replay ? m('back_story') : w('cont'))); b.type = 'button'; b.dataset.action = 'continue'; b.dataset.ui = 'card_continue';
  b.addEventListener('click', onContinue);
  if (replay) return;
  // the bar moves to the new value, the numbers count up with it
  const bar = screen.querySelector('.pfc-bar i'), num = screen.querySelector('[data-ui="card_count"]'), pct = screen.querySelector('[data-ui="card_pct"]');
  setTimeout(() => { bar.style.width = p1 + '%'; }, 350);
  const t0 = performance.now() + 350, dur = 1300, s0 = before.story.pct, s1 = after.story.pct;
  const tick = () => {
    if (!num.isConnected) return;
    const f = Math.max(0, Math.min(1, (performance.now() - t0) / dur)), e = 1 - (1 - f) ** 3;
    num.textContent = `${Math.round(a0 + (a1 - a0) * e)} / ${tot}`;
    if (story) pct.textContent = pctText(s0 + (s1 - s0) * e);
    if (f < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
