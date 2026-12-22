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
