// No bracket is read out on the screen: what stands in brackets in a spoken line ("(from the river steps) Do as your father
// says") is shown as an aside (subpages.js), on every page of the line, in both languages.      node test_asides.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { subtitlePages, asides } from './src/game/subpages.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'); let failed = 0, lines = 0, pages = 0;
const check = (name, ok, more) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${more === undefined ? '' : JSON.stringify(more)}`); }, bad = [], open = [];
const plain = (h) => h.replace(/<\/?i[^>]*>/g, '').replace(/\s+/g, ' ').trim(), bare = (t) => t.replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json'))) for (const c of JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).dialogue || []) for (const l of c.lines || []) for (const g of ['en', 'hi']) {
  const t = (l.text || {})[g] || ''; if (!/[()]/.test(t)) continue; lines++;
  for (const p of subtitlePages(t)) { pages++; const h = asides(p); if (/[()]/.test(h) || (h.match(/<i /g) || []).length !== (h.match(/<\/i>/g) || []).length || plain(h) !== bare(p)) bad.push([f, g, p, h]); if (/\([^)]*$|^[^(]*\)/.test(p)) open.push(p); }
}
check('no bracket is left on any page, and no word is lost', lines > 300 && !bad.length, { lines, pages, bad: bad.slice(0, 4) });
check('a bracket cut by the end of a page is an aside on both pages', open.length > 0, { cut: open.length, like: open.slice(0, 2) });
check('a line without brackets is as it was', asides('Bhanu. The teacher has asked for his fee.') === 'Bhanu. The teacher has asked for his fee.');
const hud = fs.readFileSync(path.join(HERE, 'src/game/hud.js'), 'utf8'), ui = fs.readFileSync(path.join(HERE, 'src/ui/ui.js'), 'utf8');
check('the subtitles and the log of the story show them so', hud.includes('asides(esc(text))') && ui.includes('asides(esc(this.text(line.text)))'));
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
