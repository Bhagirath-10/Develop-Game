// Who hides his name: the tag over his head, the subtitle and the prompts say what people there call him, not who he is.
//   chapter 5   nobody on the svayamvara field knows the two brahmins; Vasanti learns it at the potter's wall
//   chapter 12  the year in hiding at Virata's court: Kanka, Ballava, Brihannala, Granthika, Tantipala, Malini
// The true name comes with the moment that tells it: `until` = the stage (and in it the line of a talk) from which on it
// is told; a retry from before it hides it again.  Pure but for the memory of that moment (test_disguise.mjs).
const N = (en, hi) => ({ en, hi });
const YOUNG = N('Young brahmin', 'युवा ब्राह्मण'), BIG = N('Big brahmin', 'विशालकाय ब्राह्मण');
const COURT = { npc_yudhishthira: N('Kanka', 'कंक'), npc_bhima: N('Ballava', 'बल्लव'), npc_arjuna: N('Brihannala', 'बृहन्नला'), npc_nakula: N('Granthika', 'ग्रन्थिक'), npc_sahadeva: N('Tantipala', 'तन्तिपाल'), npc_draupadi: N('Malini', 'मालिनी') };
export const HIDDEN = {
  ch05_karna_at_the_bow: { who: { npc_arjuna: YOUNG, npc_bhima: BIG } },
  ch05_the_bow_contest: { who: { npc_arjuna: YOUNG, npc_bhima: BIG } },
  ch05_the_potters_guests: { who: { npc_bhima: BIG }, until: { npc_bhima: ['watch_alms'] } },
  ch12_the_northern_raid: { who: {} },          // Arjuna comes out under his own name
  ch12_the_cattle_raid: { who: COURT, until: { npc_arjuna: ['the_shami', 'c_shami', 2] } },
  ch12_the_night_watch: { who: { ...COURT, npc_bhima: N('Gandharva', 'गन्धर्व') } },
  ch12_the_blood_on_the_dice: { who: COURT, until: { npc_draupadi: ['third_day'], '*': ['thrones', 'c_reveal', 1] } },
};
const told = new Set();          // `mission stage` whose telling line has been said
const ruleOf = (m) => HIDDEN[m] || (/^ch12_/.test(m || '') ? { who: COURT } : null);
// the name he hides behind in this mission, told already or not (the storyteller's words may use either), or null
export const hiddenName = (id, mission) => { const H = ruleOf(mission); return (H && H.who[id]) || null; };
// ctx = { mission, stage, stages: [ids in order], talk: id of the running talk, line } ; null = he goes by his own name
export function disguised(id, ctx) {
  if (!ctx || !ctx.mission) return null;
  const H = ruleOf(ctx.mission), name = H && H.who[id]; if (!name) return null;
  const u = H.until && (H.until[id] || H.until['*']); if (!u) return name;
  const [stage, talk, line] = u, now = ctx.stages.indexOf(ctx.stage), at = ctx.stages.indexOf(stage), key = `${ctx.mission} ${stage}`;
  if (now < at) { told.delete(key); return name; }
  if (now > at || !talk) return null;
  if (ctx.talk === talk && ctx.line >= line) told.add(key); else if (ctx.talk === talk) told.delete(key);
  return told.has(key) ? null : name;
}
export function hideNames(g) {
  const plain = g.hud.name.bind(g.hud);
  g.hud.name = (id) => {
    const c = g.runner && g.runner.ctx, m = c && c.def ? c.def.id : null; if (!m || !(HIDDEN[m] || m.startsWith('ch12_'))) return plain(id);          // (asked for every person, every frame)
    const t = g.runner.dialogue, cur = t && t.cur;
    const d = disguised(id, { mission: m, stage: c.stageId, stages: c.def.stages.map((s) => s.id), talk: cur ? cur.conv.id : null, line: cur ? t.line : 0 });
    return d ? d[g.hud.lang] || d.en : plain(id);
  };
}
