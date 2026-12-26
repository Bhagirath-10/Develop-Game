// The tip on the fail card by what the player had to do.  Without a tip of the mission and with a reason nobody foresaw the
// card said "Try a new way.", which helps nobody.  The mission's own tips (fail_tips) and the tips by reason
// (mission_card.js failTip) come first.
import { sw } from '../ui/session_words.js';
import { lostTip } from './smallgames/words.js';

const KIND = {
  follow: 'g_follow', race: 'g_ride', drive_chariot: 'g_ride', escort: 'g_guard', defend: 'g_guard', defeat: 'g_fight', survive: 'g_fight',
  reach_unseen: 'g_sneak', hit_targets: 'g_bow', wait: 'g_wait', go_to: 'g_go', collect: 'g_go', deliver: 'g_go', recite: 'recite',
};
// a follow after somebody who runs away is a chase
const chased = (o) => o.type === 'follow' && !!((o.params || {}).chase || (o.params || {}).catch);
// a battle from the chariot (rathin.js): he drives, another shoots; "Block first" is no help to him
const car = (o) => o.type === 'drive_chariot' && Number((o.params || {}).seconds) > 0;
export function goalTip(g, info) {
  // a small game lost: what to look at in that game ("Follow the mark on the map." stood there after the paw prints)
  { const L = g.sys && g.sys.lostGame, t = info && L && info.failId === 'objective_' + L.id && lostTip(g.hud.lang, L.game); if (t) { info.tip = t; return; } }
  { const c = g.runner.ctx, l = g.hud.lang, o = info && ['t_any', 't_far', 't_died'].some((k) => info.tip === sw(l, k)) && c && c.stage && c.stage.objectives.find((x) => car(x) && !c.doneObjectives.has(x.id)); if (o) { info.tip = sw(l, 'g_car'); return; } }
  const lang = g.hud.lang; if (!info || (info.tip !== sw(lang, 't_any') && info.tip !== sw(lang, 't_far'))) return;
  const ctx = g.runner.ctx, goals = (ctx && ctx.stage && ctx.stage.objectives) || [];
  const o = goals.find((x) => KIND[x.type] && !ctx.doneObjectives.has(x.id)) || goals.find((x) => KIND[x.type]);      // the goal he was at: the first not done yet
  if (o && (chased(o) || info.tip === sw(lang, 't_any'))) info.tip = o.type === 'recite' ? lostTip(lang, 'recite') : sw(lang, chased(o) ? 'g_chase' : KIND[o.type]);
}
