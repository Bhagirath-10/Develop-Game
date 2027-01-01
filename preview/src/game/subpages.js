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
    // (a short sentence goes with the next: "Five arrows." is not a page of its own)
    if (last && (n(last) + n(s) <= MAX || (Math.min(n(last), n(s)) <= 3 && n(last) + n(s) <= 15))) pages[pages.length - 1] = `${last} ${s}`; else pages.push(s);
  }
  // a last page of one or two words goes back on the one before
  if (pages.length > 1 && n(pages[pages.length - 1]) <= 2) { const x = pages.pop(); pages[pages.length - 1] += ' ' + x; }
  return pages;
}

// How or where somebody says his line stands in brackets in the data ("(from the river steps) Do as your father says"): 211
// lines read like a note to the actor.  On the screen it is an aside, slanted and softer, with no brackets.  html: the line
// with &<> already escaped.  A bracket that a page cuts in two is an aside on both pages.
export function asides(html) {
  let s = String(html ?? ''); const a = s.indexOf('('), z = s.indexOf(')'); if (a < 0 && z < 0) return s;
  if (z >= 0 && (a < 0 || z < a)) s = `(${s}`; if (s.lastIndexOf('(') > s.lastIndexOf(')')) s += ')';
  return s.replace(/\(([^()]*)\)/g, '<i class="aside">$1</i>');
}

// The objective line of the HUD: the later chapters' objectives tell a scene and then what to do ("Arjuna's chariot
// has driven out between the two armies, and stopped. Hold your place.").  A long one (over 10 words) shows its last
// sentence, what to do, unless that is only a warning ("Do not let them bolt", "छलकाना मत।"), then the one before it.
// Short ones (all of chapters 1-2) are shown whole.
const warns = (s) => /^(do not|don't|never|but|and|let no|kill no|no one|nobody)\b/i.test(s) || (!s.includes(',') && /\s(मत(\s+\S+){0,2}|न\s+\S+)[।!]$/.test(s)) || /\sमत[।!]$/.test(s);
export function shortObjective(text) {
  const t = String(text || '').trim();
  if (n(t) <= 10) return t;
  const ss = t.split(/(?<=[.!?।])\s+/).filter(Boolean);
  if (ss.length < 2) return t;
  const last = ss[ss.length - 1];
  if (warns(last) || n(last) < 2) return ss.slice(0, -1).reverse().find((x) => !warns(x) && n(x) > 1) || ss[0];
  return last;
}

// The goal while he rides, drives or fights: one short line at the top edge (src/ui/road_view.js).  The whole goal is there again when he stands.
// `fits` says whether a wording has room (it is tried on the screen).  What is left out first: what only colours the goal ("The sun sinks!",
// "before the sun sets", "(8)"), then what stands after a comma.  Nothing fits: the shortest, and the line cuts it with dots.
// (which sentence asks for something: by its first word, in Hindi by the end of its last)
const DO = /^(?:optional: )?(?:answer|ask|bear|beat|block|break|bring|burn|call|carry|catch|chase|clear|climb|collect|come|count|cover|creep|cross|cut|defend|deliver|draw|drive|escape|fetch|fight|find|follow|free|gather|get|give|go|guard|guide|help|hide|hit|hold|hunt|jump|keep|kill|knock|lead|leave|let|lift|light|load|look|make|meet|move|open|outrun|overtake|pass|pick|plant|protect|pull|push|put|race|reach|reply|rescue|return|ride|run|save|scare|scatter|search|see|send|shake|shield|shoot|show|sit|slip|sneak|speak|stand|stay|steal|stop|swim|take|talk|tell|throw|tie|track|turn|unhitch|wait|wake|walk|warn|watch|win|work)\b/i;
const asks = (x) => !warns(x) && (DO.test(x) || /(?:िए|िये|ाइए|ओ|ो|ें|एँ)[!।]?(?:\s*\([^)]*\)[.।]?)?$/.test(x));
export function roadGoal(text, fits) {
  const t = String(text || '').trim(), out = [t], add = (x) => { x = x.replace(/\s+/g, ' ').replace(/\s+([,.!?।])/g, '$1').replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g, ''); if (n(x) > 1 && !out.includes(x)) out.push(x.replace(/^\p{Ll}/u, (c) => c.toUpperCase())); };
  const ss = t.split(/(?<=[.!?।])\s+/).filter(Boolean), core = ss.length > 1 ? ss.find((x) => asks(x) && n(x) > 1) || shortObjective(t) : t;
  add(core); const c = core.replace(/\s*\([^)]*\)/g, ''); add(c);
  for (const re of [/\s+(?:before|until|while|so that|because|as soon as|without)\s.*$/i, /^.*?\s(?:से पहले|तब तक|ताकि)\s+/, /\s*[;:–—].*$/, /,\s.*$/, /\s+(?:then|फिर)\s.*$/i, /\s+(?:behind|with)\s.*$/i]) { const x = out[out.length - 1].replace(/[.!।]+$/, '').replace(re, ''); if (n(x) > 1) add(x); }
  for (const x of out) if (fits(x)) return x; const last = out[out.length - 1]; fits(last); return last;
}
