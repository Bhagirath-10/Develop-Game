// The tip on the fail card by what the player had to do.  Without a tip of the mission and with a reason nobody foresaw the
// card said "Try a new way.", which helps nobody.  The mission's own tips (fail_tips) and the tips by reason
// (mission_card.js failTip) come first.
import { sw } from '../ui/session_words.js';

const KIND = {
  follow: 'g_follow', race: 'g_ride', drive_chariot: 'g_ride', escort: 'g_guard', defend: 'g_guard', defeat: 'g_fight', survive: 'g_fight',
  reach_unseen: 'g_sneak', hit_targets: 'g_bow', wait: 'g_wait', go_to: 'g_go', collect: 'g_go', deliver: 'g_go',
};
// a follow after somebody who runs away is a chase
const chased = (o) => o.type === 'follow' && !!((o.params || {}).chase || (o.params || {}).catch);
export function goalTip(g, info) {
  const lang = g.hud.lang; if (!info || (info.tip !== sw(lang, 't_any') && info.tip !== sw(lang, 't_far'))) return;
  const ctx = g.runner.ctx, goals = (ctx && ctx.stage && ctx.stage.objectives) || [];
  const o = goals.find((x) => KIND[x.type] && !ctx.doneObjectives.has(x.id)) || goals.find((x) => KIND[x.type]);      // the goal he was at: the first not done yet
  if (o && (chased(o) || info.tip === sw(lang, 't_any'))) info.tip = sw(lang, chased(o) ? 'g_chase' : KIND[o.type]);
}
