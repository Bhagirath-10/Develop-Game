// A long line of speech shown in pages (doc 18; the owner: "minimal, soft, simple English", 12 words a line): the
// story of chapters 3-18 has lines of 20 and 30 words that filled three rows of a phone.  The line is cut at its
// sentences, and a sentence still too long at its comma (or the word nearest its middle); a tap shows the next page.
// The text itself is not changed (the C# player and the data keep the whole line).
const MAX = 13;                 // a line of 13 words or less is shown whole (chapters 1-2 are written to that)
const n = (s) => s.split(/\s+/).filter(Boolean).length;

function halve(s) {
  const w = s.split(/\s+/).filter(Boolean); if (w.length <= MAX) return [s];
  // the comma, semicolon, colon or dash nearest the middle, else the middle word
  let best = -1, bd = 1e9;
  for (let i = 2; i < w.length - 2; i++) if (/[,;:—–]$/.test(w[i])) { const d = Math.abs(i + 1 - w.length / 2); if (d < bd) { bd = d; best = i + 1; } }
  if (best < 0 || bd > w.length * 0.25) best = Math.ceil(w.length / 2);
  return [...halve(w.slice(0, best).join(' ')), ...halve(w.slice(best).join(' '))];
}

export function subtitlePages(text) {
  const t = String(text || '').trim();
  if (!t || n(t) <= MAX) return [t];
  const sentences = t.split(/(?<=[.!?।…])\s+/).flatMap(halve);
  const pages = [];
  for (const s of sentences) {
    const last = pages[pages.length - 1];
    if (last && n(last) + n(s) <= 12) pages[pages.length - 1] = `${last} ${s}`; else pages.push(s);
  }
  // a last page of one or two words goes back on the one before
  if (pages.length > 1 && n(pages[pages.length - 1]) <= 2) { const x = pages.pop(); pages[pages.length - 1] += ' ' + x; }
  return pages;
}
