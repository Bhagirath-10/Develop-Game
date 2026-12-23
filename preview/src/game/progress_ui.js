// What the menus say about the story's progress, from the campaign itself (progress.js keeps it moving):
// the pause menu's "Next" line in free roam (the mission line said only "Free roam", and nothing said what comes next).
import { pw } from '../ui/profile_words.js';

// u: the Ui; g: the game; r: the running mission (session.missionNow()) or null
export function pauseNextRow(u, g, r, esc) {
  const cam = g && g.campaign; if (r || !cam) return '';
  const lang = u.lang;
  if (cam.complete()) return `<div class="pz-row"><span>${esc(pw(lang, 'next'))}</span><b data-ui="pause_next">${esc(pw(lang, 'story_done'))}</b></div>`;
  const nx = cam.next(); if (!nx) return '';
  const ch = nx.chapter ? ` · ${pw(lang, 'chapter')} ${nx.chapter}` : '';
  return `<div class="pz-row"><span>${esc(pw(lang, 'next'))}</span><b data-ui="pause_next">${esc(u.tx(nx.title))}${esc(ch)}</b></div>`;
}

// ---------------------------------------------------------------- level and army rank (doc 02 B9)
// The XP every mission gives never moved anything: the level stayed 1 and the rank padati all game.  The level now
// follows the XP (about 50 at the end of the story: 61 460 XP in the 154 story missions), the rank the level, with
// the nine ranks of the board (design/gen_boards.py, unit sizes of the Adi Parva).
export const RANKS = [
  { id: 'padati', lvl: 1, en: 'Padati', hi: 'पदाति' }, { id: 'patti', lvl: 8, en: 'Patti', hi: 'पत्ति' }, { id: 'senamukha', lvl: 15, en: 'Senamukha', hi: 'सेनामुख' },
  { id: 'gulma', lvl: 22, en: 'Gulma', hi: 'गुल्म' }, { id: 'gana', lvl: 28, en: 'Gana', hi: 'गण' }, { id: 'vahini', lvl: 34, en: 'Vahini', hi: 'वाहिनी' },
  { id: 'pritana', lvl: 40, en: 'Pritana', hi: 'पृतना' }, { id: 'chamu', lvl: 45, en: 'Chamu', hi: 'चमू' }, { id: 'anikini', lvl: 50, en: 'Anikini', hi: 'अनीकिनी' },
];
export const levelOf = (xp) => Math.max(1, Math.min(50, 1 + Math.floor(Math.sqrt(Math.max(0, xp || 0) / 25))));
export const xpFor = (lvl) => 25 * (lvl - 1) * (lvl - 1);
export const rankOf = (lvl) => { let r = RANKS[0]; for (const x of RANKS) if (lvl >= x.lvl) r = x; return r; };
const LW = { en: { level: 'Level', rank: 'Rank', level_up: 'Level {n}', rank_up: 'Rank: {r}' }, hi: { level: 'स्तर', rank: 'पद', level_up: 'स्तर {n}', rank_up: 'पद: {r}' } };
export const lw = (lang, k, v = {}) => { let s = (LW[lang] || LW.en)[k] || LW.en[k] || k; for (const [a, b] of Object.entries(v)) s = s.replace('{' + a + '}', b); return s; };
// the running game: the level and rank follow the XP; a rise is said in the feed (not on a load: a jump of many levels)
export function syncLevel(g) {
  const p = g.progress; const L = levelOf(p.xp);
  if (L === p.level) return null;
  const was = p.level || 1; p.level = L;
  const r0 = rankOf(was), r1 = rankOf(L);
  if (L > was && L - was <= 4 && g.hud && g.hud.consequence) {
    const lang = g.hud.lang;
    g.hud.consequence(`<b>${lw(lang, 'level_up', { n: L })}</b>`, 'good', 4, 'level');
    if (r1.id !== r0.id) g.hud.consequence(`<b>${lw(lang, 'rank_up', { r: lang === 'hi' ? r1.hi : r1.en })}</b>`, 'good band', 6, 'rank');
  }
  return { from: was, to: L, rank: r1.id };
}

// ---------------------------------------------------------------- "Stuck? Retry this part" (the pause menu in a mission)
// A mission that cannot go on (a person stuck behind a wall, a thing out of reach) had no way out but Quit to title.
// The pause menu now offers the fail card's choices at once: the part again from its checkpoint, the whole mission
// again, Quit; after two tries at the same part the card also offers Skip (the runner's own rule, mission.js).
const SW = { en: { stuck: 'Stuck? Retry part', stuck_why: 'You chose to try this part again.', leave: 'Leave this work', leave_q: 'Leave this work and go your own way?' }, hi: { stuck: 'भाग फिर से', stuck_why: 'आपने यह भाग फिर से चुना।', leave: 'यह काम छोड़ें', leave_q: 'यह काम छोड़कर अपनी राह चलें?' } };
export const stuckWord = (lang, k) => (SW[lang] || SW.en)[k] || SW.en[k];
export function stuckRetry(g) {
  const r = g && g.runner; if (!r || r.state !== 'stage' || !r.ctx) return false;
  g.endCine(true); r.dialogue.stopAll(); g.choice = null; g.hud.choices(null);
  r.failMission('stuck', stuckWord(g.hud.lang, 'stuck_why'), false);
  return true;
}
// side work and a chance meeting can be left (only the card of a failed part had a way out: who had said yes was held)
const LEAVE = new Set(['job', 'activity', 'wanderer', 'random_event']);
// (the town's own work, activities.js, runs beside the missions: Esc twice left it, and a phone has no Esc)
export function canLeave(g) { if (g && g.jobs && g.jobs.run) return true; const r = g && g.runner; return !!(r && r.state === 'stage' && r.ctx && g.campaign && LEAVE.has(g.campaign.kindOf(r.ctx.def.id))); }
export function leaveWork(g) {
  if (!canLeave(g)) return false;
  if (g.jobs && g.jobs.run) { g.jobs.abandon('abandoned'); return true; }
  g.endCine(true); g.runner.dialogue.stopAll(); g.choice = null; g.hud.choices(null);
  return g.runner.quit();
}
