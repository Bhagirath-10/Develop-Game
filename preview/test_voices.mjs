// The list of the spoken lines and their voices (voice_lines.mjs, src/audio/spoken_key.js, game/characters/voices.json), without a browser:
// every line of every mission has a voice; what is in brackets is not said, also when the page cuts it in two; the pages together say the
// whole line; every name of the epic is on the pronunciation list; people of one talk have different voices, men men's and women women's.
//   node preview/test_voices.mjs        LIST=1: the capitalised words that are on no list
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { allLines, HEROES } from './voice_lines.mjs';
import { lineKey, spokenPages, spokenText, voiceOf } from './src/audio/spoken_key.js';
import { subtitlePages } from './src/game/subpages.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '..'), read = (f) => JSON.parse(fs.readFileSync(path.join(REPO, f), 'utf8'));
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${ok || d === undefined ? '' : ' ' + JSON.stringify(d).slice(0, 900)}`); };
const T = read('game/characters/voices.json'), N = read('game/characters/say_names.json'), { lines } = await allLines(), have = new Set(lines.map((l) => l.key));

// ---- what is said
const says = [['(from the river steps) Do as your father says.', 'Do as your father says.'], ['He nods (slowly) and goes.', 'He nods and goes.'], ['(He nods.)', ''], ['Wait… (a pause) …there.', 'Wait……there.'], ['quietly) Come here.', 'Come here.'], ['Come here (she', 'Come here'], ['', '']];
for (const [a, b] of says) check(`"${a}" is said as "${b}"`, spokenText(a) === b, spokenText(a));
check('a direction cut in two by the page is silent on both', JSON.stringify(spokenPages(['Go. (He looks', 'at the river.) Now!'])) === '["Go.","Now!"]', spokenPages(['Go. (He looks', 'at the river.) Now!']));
check('no bracket is read out, in no line', !lines.some((l) => l.say.some((p) => /[()[\]{}]/.test(p))), lines.filter((l) => l.say.some((p) => /[()[\]{}]/.test(p))).slice(0, 5));
const sq = (s) => s.replace(/[^\p{L}\p{M}\p{N}]/gu, ''), un = lines.filter((l) => sq(l.say.join('')) !== sq(spokenText(l.text)) ); check('the pages together say the whole line', un.length === 0, un.slice(0, 5).map((l) => [l.text, l.say]));

// ---- every line of every mission has a voice and is on the list, as the game asks for it (mission.js: the hero by who he is, the chapter)
let n = 0; const lost = [];
for (const f of fs.readdirSync(path.join(REPO, 'game/missions'))) {
  if (!f.endsWith('.json')) continue; const m = read('game/missions/' + f);
  for (const c of m.dialogue || []) for (const l of c.lines) for (const who of l.speaker === 'hero' ? HEROES : [l.speaker]) {
    const t = l.text.en; if (!spokenPages(subtitlePages(t)).some(Boolean) || /\{\w+\}/.test(t)) continue; n++;
    const v = voiceOf(T, who, m.chapter || 99); if (!v || !have.has(lineKey(v, 'en', t))) lost.push([f, c.id, who, t]);
  }
}
check(`every spoken line of the missions is on the list with the name the game looks for (${n})`, n > 5000 && lost.length === 0, lost.slice(0, 4));
const hi = lines.filter((l) => l.lang === 'hi').length, en = lines.filter((l) => l.lang === 'en').length; check('as many lines in Hindi as in English, nearly', Math.abs(hi - en) < 60, { en, hi });
check('the hero grows older: a boy, a youth, a man, an old man', new Set([1, 4, 10, 18].map((c) => voiceOf(T, 'p_sainik', c))).size === 4 && voiceOf(T, 'npc_karna', 2) === voiceOf(T, 'npc_karna', 17));
const main = ['karna', 'duryodhana', 'yudhishthira', 'bhima', 'arjuna', 'nakula', 'sahadeva', 'krishna', 'bhishma', 'drona', 'kripa', 'ashvatthama', 'vidura', 'sanjaya', 'dhritarashtra', 'gandhari', 'kunti', 'draupadi', 'shakuni', 'narrator', 'o_gauri', 'o_kshema'], used = Object.entries(T.speakers).flatMap(([s, v]) => [v].flat(2).filter((x) => typeof x === 'string').map((x) => [x, s]));
for (const w of main) { const v = voiceOf(T, w, 10); check(`${w} has a voice of his own`, v && used.filter(([x, s]) => x === v && s !== w && !/^(echo_|p_)/.test(s) && s !== w.replace(/^o_/, '')).length === 0, used.filter(([x]) => x === v)); }

// ---- the names: a capital inside a sentence is a name; it is on the pronunciation list or an ordinary word
const names = new Set(Object.keys(N.names).map((x) => x.toLowerCase())), plain = new Set(N.plain || []), miss = new Map();
for (const l of lines) if (l.lang === 'en') for (const m of l.say.join(' ').matchAll(/(?<![.!?:“"'…—]\s*)(?<=[a-z,;]\s)([A-Z][a-zāīū]+)/g)) { const w = m[1].toLowerCase(), s = w.replace(/s$/, ''); if (!names.has(w) && !names.has(s) && !plain.has(w)) miss.set(w, (miss.get(w) || 0) + 1); }
if (process.env.LIST) console.log([...miss].sort((a, b) => b[1] - a[1]).map((x) => x.join(' ')).join(', '));
check('every name in the English lines is on the pronunciation list (say_names.json)', miss.size === 0, [...miss.keys()]);

const c = spawnSync('python3', [path.join(REPO, 'pipeline/voices/cast_voices.py'), '--check'], { encoding: 'utf8' }); check('men have men\'s voices, women women\'s; two people of one talk never speak with one voice', c.status === 0, c.stdout);
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
