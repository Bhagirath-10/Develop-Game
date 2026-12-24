// Side work that closes at a chapter says so (doc 21 D16): twelve wanderers' tales are open only until a chapter (their
// availability: "not chapter_at_least N").  The start card says "Open until chapter N-1", the journal lists the open
// ones with the same words, and when the last chapter of an open tale begins the player is told once.
const W = {
  en: { until: 'Open until chapter {n}', last: 'Last chapter for: {t}', tales: 'Tales that close' },
  hi: { until: 'अध्याय {n} तक खुला', last: 'इस अध्याय के बाद नहीं: {t}', tales: 'जो कथाएँ बंद होंगी' },
};
export const closingWord = (lang, k, o = {}) => String((W[lang] || W.en)[k] || W.en[k]).replace(/\{(\w+)\}/g, (_, x) => o[x] ?? '');
// the last chapter a mission is open in (a mission's file or its ui_data entry), or null
export function lastChapter(m) {
  const req = (m && m.availability && m.availability.requires) || [];
  let last = null;
  const walk = (c, neg) => {
    if (!c) return;
    if (c.type === 'not') for (const x of c.of || []) walk(x, !neg);
    else if (c.type === 'all') for (const x of c.of || []) walk(x, neg);
    else if (c.type === 'chapter_at_least' && neg) last = last == null ? c.value - 1 : Math.min(last, c.value - 1);
  };
  for (const c of req) walk(c, false);
  return last;
}
// a new chapter: one word for each open tale that ends with it (flags keep it said once per save)
export function warnClosing(g, chapter) {
  const cam = g.campaign; if (!cam) return [];
  const said = [];
  for (const m of cam.openSide()) {
    if (lastChapter(m) !== chapter) continue;
    const k = 'closing.' + m.id; if (g.flags.get(k)) continue;
    g.flags.set(k, true); said.push(m.id);
    g.hud.consequence(`<b>!</b> ${closingWord(g.hud.lang, 'last', { t: g.text(m.title) })}`, 'info', 7);
  }
  return said;
}
