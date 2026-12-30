// What of a line is said aloud, by which voice, and under which name its recording lies.  One rule for the game (spoken.js), for
// the list of lines that are recorded (preview/voice_lines.mjs) and for the tests: no imports, plain functions.
//
// A recording is found by its words, not by its place in a mission: the name of the file is made of the voice, the language and
// the whole text.  So a changed line has no recording until it is made again (the phone's own voice says it meanwhile), and a
// line that two missions share is recorded once.

// Stage directions in brackets are for the eye only ("(from the river steps) Do as your father says"); a bracket that a page
// cuts in two is one on both pages.  '' = nothing to say.
export function spokenText(text) {
  let s = String(text ?? '');
  const a = s.indexOf('('), z = s.indexOf(')');
  if (z >= 0 && (a < 0 || z < a)) s = `(${s}`;
  if (s.lastIndexOf('(') > s.lastIndexOf(')')) s += ')';
  s = s.replace(/\([^()]*\)/g, ' ').replace(/\[[^\[\]]*\]/g, ' ').replace(/\s+([,.!?;:।…])/g, '$1').replace(/\s+/g, ' ').replace(/^[\s,;:।—–-]+(?=\S)/, '').replace(/[\s,;:—–-]+$/, '').trim();
  return /[\p{L}\p{N}]/u.test(s) ? s : '';
}
// the pages of a line (subpages.js) as they are said: a direction that is cut between two pages is silent on both
export function spokenPages(pages) {
  let open = false;
  return pages.map((p) => {
    let s = String(p ?? ''); const starts = open;
    for (const c of s) { if (c === '(') open = true; else if (c === ')') open = false; }
    if (starts) s = `(${s}`; if (open) s += ')';
    return spokenText(s);
  });
}

// 53 bits of the text (cyrb53), as 11 letters: the name of a recording
export function lineKey(voice, lang, text) {
  const str = `${voice}|${lang}|${String(text ?? '').trim()}`;
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0');
}

// The voice of a speaker: game/characters/voices.json.  speakers: { id: 'voice' } or { id: [[3, 'boy'], [16, 'man'], [99, 'old']] }
// (up to and with that chapter): the hero is a boy of fourteen in chapter 1 and a grey man in chapter 18.  Who is not in the list
// speaks with the voice of his sex and age ("others").
export function voiceOf(table, speaker, chapter = 99) {
  if (!table || !table.speakers) return null;
  const id = String(speaker || 'narrator').replace(/^npc_/, '');
  let v = table.speakers[id];
  if (v === undefined && /^p_/.test(id)) v = table.speakers[id.slice(2)];
  if (Array.isArray(v)) v = (v.find((x) => (Number(chapter) || 99) <= x[0]) || v[v.length - 1])[1];
  if (v && table.voices[v]) return v;
  const O = table.others || {}, child = /(^|_)(boy|girl|child|children|kid|apprentice)(_|\d|$)/.test(id), old = /(^|_)(old|elder|grandfather|grandmother|veteran)(_|\d|$)/.test(id);
  const she = /queen|woman|women|wife|(^|_)maid|mother|princess|girl|lady|ladies|dasi|daughter|sister|widow|midwife|dancer/.test(id);
  return O[`${she ? 'woman' : 'man'}${child ? '_child' : old ? '_old' : ''}`] || O.man || null;
}
// how long a voice needs for a text, about (13 letters a second and a breath): only where no recording says it
export const saidSeconds = (text) => 0.5 + spokenText(text).length / 13;
