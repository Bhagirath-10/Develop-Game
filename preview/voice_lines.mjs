// Every line that somebody says in the game, with who says it, his voice and the name of its recording: the list the voices are
// made from (pipeline/voices/make_voices.py) and the test counts (test_voices.mjs).
//   node voice_lines.mjs [out.json] [--samples]
//   -> { lines: [{ key, lang, voice, who, text, say: [what is said on each page], part, where }], letters: { en, hi } }
// The missions' talks, the storyteller's tales, the opening, the endings' cards, the calls and shouts, the talk of the town, the
// rumours, the memories, the letters' texts.  Lines with a blank to fill in ({place}) are not recorded: the phone's own voice.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { lineKey, spokenPages, voiceOf } from './src/audio/spoken_key.js';
import { subtitlePages } from './src/game/subpages.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '..');
const TABLE = JSON.parse(fs.readFileSync(path.join(REPO, 'game/characters/voices.json'), 'utf8'));
// (some word files import others and the game's code: bundled first, so that node can read them; the made workers are left out)
const blank = { name: 'blank', setup(b) { b.onResolve({ filter: /\.gen\.txt$/ }, (a) => ({ path: a.path, namespace: 'blank' })); b.onLoad({ filter: /.*/, namespace: 'blank' }, () => ({ contents: '', loader: 'text' })); } };
async function words(file) {
  const r = await build({ entryPoints: [path.join(HERE, 'src', file)], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'error', plugins: [blank] });
  return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
}
export const HEROES = ['p_sainik', 'p_bhanu', 'p_vasanti'];
export const PARTS = 6;          // the packs of a language: 1 = the opening, chapters 1 and 2 and the town, then three chapters or so each
export const partOf = (ch) => (ch <= 2 ? 1 : ch <= 6 ? 2 : ch <= 9 ? 3 : ch <= 11 ? 4 : ch <= 14 ? 5 : 6);

export async function allLines() {
  const out = new Map(), left = [];
  let last = null;
  const add = (who, texts, { chapter = 99, part = 1, where, whole = false } = {}) => {
    last = null;
    for (const lang of ['en', 'hi']) {
      const text = String((lang === 'hi' ? texts.hi : texts.en) ?? '').trim(); if (!text) continue;
      if (/\{\w+\}/.test(text)) { left.push({ lang, who, text, where }); continue; }
      const pages = whole ? [text] : subtitlePages(text), say = spokenPages(pages); if (!say.some(Boolean)) continue;
      const voice = who[0] === '=' ? who.slice(1) : voiceOf(TABLE, who, chapter);          // ('=man_1': that voice, whoever it is) if (!voice) throw new Error(`no voice for ${who} (${where})`);
      const key = lineKey(voice, lang, text), old = out.get(key), en = last; if (lang === 'en') last = key;
      if (old) { if (old.text !== text || old.voice !== voice || old.lang !== lang) throw new Error(`two lines with one name: ${old.text} / ${text}`); old.part = Math.min(old.part, part); continue; }
      out.set(key, { key, lang, voice, who, text, say, part, where, ...(lang === 'hi' && en ? { en } : {}) });          // (en: the same line in English)
    }
  };
  // ---- the missions
  const { HI } = await words('game/text.js');
  for (const f of fs.readdirSync(path.join(REPO, 'game/missions')).sort()) {
    if (!f.endsWith('.json')) continue;
    const m = JSON.parse(fs.readFileSync(path.join(REPO, 'game/missions', f), 'utf8'));
    for (const p of m.payoffs || []) add(p.speaker, { en: p.text.en, hi: HI[p.text.key] ?? p.text.hi ?? p.text.en }, { chapter: m.chapter || 99, part: partOf(m.chapter || 1), where: `${m.id} payoff ${p.id}` });          // (memory.js)
    for (const c of m.dialogue || []) for (const l of c.lines) {
      const t = { en: l.text.en, hi: HI[l.text.key] ?? l.text.hi ?? l.text.en };
      for (const who of l.speaker === 'hero' ? HEROES : [l.speaker]) add(who, t, { chapter: m.chapter || 99, part: partOf(m.chapter || 1), where: `${m.id} ${c.id}` });
    }
  }
  const both = (A, f) => { const en = f(A.en), hi = f(A.hi); return en.map((x, i) => ({ en: x, hi: hi[i] })); };
  const flat = (x) => (x == null ? [] : Array.isArray(x) ? x.flatMap(flat) : [x]);
  // ---- the opening, the fight at the gate, the endings
  const S = await words('ui/strings.js'), { OW } = await words('ui/opening_words.js'), { ENDW } = await words('game/endings_words.js');
  for (const L of [...S.COLD_OPEN]) add(L.speaker || 'narrator', L, { where: L.key, whole: true });
  for (const L of S.INTRO) add('narrator', L, { where: L.key, whole: true });
  for (const [id, E] of Object.entries(S.ENDINGS)) for (const c of E.cards) { add('narrator', c, { part: 6, where: `ending ${id}`, whole: true }); if (c.en_lost) add('narrator', { en: c.en_lost, hi: c.hi_lost }, { part: 6, where: `ending ${id}`, whole: true }); }
  for (const d of JSON.parse(fs.readFileSync(new URL('../game/world/endings.json', import.meta.url), 'utf8')).doors) add('narrator', d.words, { part: 6, where: `ending ${d.id}`, whole: true });          // (the last words)
  for (const t of both(ENDW, (w) => ['open', 'bond', 'cost', 'beside', 'bird', 'song', 'rule'].flatMap((k) => (w[k] ? Object.values(w[k]).flatMap((x) => (typeof x === 'object' ? Object.values(x) : [x])) : [])))) add('narrator', t, { part: 6, where: 'ending', whole: true });
  for (const k of ['kripa_come', 'kripa_more', 'kripa_held']) add('npc_kripa', { en: OW.en[k], hi: OW.hi[k] }, { where: 'the fight at the gate', whole: true });
  // ---- free roam: subtitles
  const pair = (p) => (Array.isArray(p) ? { en: p[0], hi: p[1] } : p);
  const { TALES, TW } = await words('game/tales_words.js');
  for (const t of TALES) for (const p of [...t.lines, t.seek]) add('npc_o_w_singing_suta', pair(p), { where: `tale ${t.id}`, whole: true });
  const LIFE = JSON.parse(fs.readFileSync(new URL('../game/world/afterwards.json', import.meta.url), 'utf8')).lives, { AW } = await words('game/afterwards_words.js');          // the life after each ending
  for (const [id, W] of Object.entries(AW)) for (const S of [W.say, W.sayLater]) for (const [who, t] of Object.entries(S || {})) add(LIFE[id].people.find((p) => p.id === who).npc, pair(t), { where: `after the ending ${id}`, whole: true });
  for (const k of ['hello', 'no_tale']) add('npc_o_w_singing_suta', { en: TW.en[k], hi: TW.hi[k] }, { where: 'tale', whole: true });
  const { CW } = await words('game/curio_words.js'); for (const t of both(CW, (w) => w.secret_lore)) add('narrator', t, { where: 'the stone of the Moon', whole: true });
  const M = await words('game/mystery_words.js'); for (const t of both(M.MW, (w) => Object.values(w.line))) add('narrator', t, { where: 'strange things', whole: true });
  const { ENC_W } = await words('game/encounters_words.js');
  for (const [k, e] of Object.entries(ENC_W.en)) {
    if (!e || !e.say) continue; const h = ENC_W.hi[k];
    e.say.forEach(([who, en], i) => add(`npc_x_enc_${who}`, { en, hi: h.say[i][1] }, { where: `on the road: ${k}`, whole: true }));
    for (const r of ['ra', 'rb', 'ra0']) if (e[r]) add(`npc_x_enc_${e.say[0][0]}`, { en: e[r], hi: h[r] }, { where: `on the road: ${k}`, whole: true });
  }
  const { EYE_CALLS } = await words('game/player/heat_words.js').then(({ HW }) => ({ EYE_CALLS: both(HW, (w) => Object.entries(w).filter(([k]) => /^(shout|say)_/.test(k)).sort().flatMap(([, v]) => flat(v))) }));
  for (const t of EYE_CALLS) add('npc_x_watchman', t, { where: 'the watch', whole: true });
  // ---- free roam: what the town says of the hero (echoes.js), in the lines the screen shows
  const { splitLine } = await words('game/player/social.js'), E = await words('game/echoes_words.js'), O = TABLE.others;
  const cut = (who, t, o) => { const en = splitLine(t.en), hi = splitLine(t.hi); en.forEach((x) => add(who, { en: x }, o)); hi.forEach((x) => add(who, { hi: x }, o)); };
  const tellers = ['echo_crier', 'echo_sutradhara', `=${O.man}`, `=${O.woman}`];
  for (const t of both(E.EW, (w) => Object.values(w.crier).flatMap(flat))) for (const who of tellers) cut(who, t, { where: 'the town crier' });
  for (const r of E.RUMOURS) { for (const who of tellers) cut(who, { en: E.EW.en.crier.rumour[0].replace('{rumour}', r.en), hi: E.EW.hi.crier.rumour[0].replace('{rumour}', r.hi) }, { where: `rumour ${r.id}` }); cut(r.who, r.pay, { where: `rumour ${r.id}` }); }
  for (const t of both(E.EW, (w) => flat(w.ambush_bark))) cut('echo_bandit', t, { where: 'an ambush' });
  for (const t of both(E.EW, (w) => Object.values(w.ret).flatMap(flat))) for (const who of ['echo_grateful', 'echo_spared']) cut(who, t, { where: 'someone comes back' });
  // ---- free roam: the bubbles over people's heads: a man's and a woman's voice for everybody, a child's for the children's lines
  const crowd = (A, f, who = [O.man, O.woman], where = 'in the street') => { for (const t of both(A, f)) for (const v of who) add(`=${v}`, t, { where, whole: true }); };
  const { W } = await words('game/player/words.js'), { TOWN_WORDS } = await words('game/townlife_words.js'), { CITY_WORDS } = await words('game/city_words.js'), { WIT_WORDS } = await words('game/player/witness_words.js');
  crowd(W, (w) => Object.entries(w).filter(([k]) => /^r_/.test(k)).sort().flatMap(([, v]) => flat(v)));
  crowd(TOWN_WORDS, (w) => Object.entries(w).sort().flatMap(([, v]) => flat(v)));
  crowd(CITY_WORDS, (w) => Object.entries(w).filter(([k]) => k !== 'child').sort().flatMap(([, v]) => flat(v)));
  crowd(CITY_WORDS, (w) => w.child, [O.man_child, O.woman_child]); crowd(CITY_WORDS, (w) => w.elder, [O.man_old, O.woman_old]);
  crowd(E.EW, (w) => [w.greet, w.pass, w.talk].flatMap((x) => Object.values(x)).flatMap(flat).concat(flat(w.refuse))); crowd(E.EW, (w) => Object.values(w.guard).flatMap(flat), [O.man]);
  crowd({ en: 0, hi: 1 }, (i) => Object.values(AW).flatMap((W) => [...W.street, ...(W.later || [])]).map((t) => t[i]));
  crowd(WIT_WORDS, (w) => flat(w.shout).concat(flat(w.plead)), [O.man, O.woman], 'a witness'); for (const t of both(WIT_WORDS, (w) => flat(w.shout))) add('npc_x_witness', t, { where: 'a witness', whole: true });
  return { lines: [...out.values()], left };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { lines, left } = await allLines(), L = (g) => lines.filter((x) => x.lang === g);
  const letters = Object.fromEntries(['en', 'hi'].map((g) => [g, L(g).reduce((s, x) => s + x.say.join(' ').length, 0)]));
  const to = process.argv.slice(2).find((x) => !x.startsWith('--')); if (to) fs.writeFileSync(to, JSON.stringify({ lines, letters }));
  console.log(`lines: ${L('en').length} English, ${L('hi').length} Hindi; letters: ${letters.en} and ${letters.hi}; ${new Set(lines.map((x) => x.voice)).size} voices; ${left.length} with a blank are left to the phone's voice`);
  for (const p of [1, 2, 3, 4, 5, 6]) console.log(`  part ${p}: ${L('en').filter((x) => x.part === p).length} lines, ${Math.round(L('en').filter((x) => x.part === p).reduce((s, x) => s + x.say.join(' ').length, 0) / 1000)}k letters`);
}
