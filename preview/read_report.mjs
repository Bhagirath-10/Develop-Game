// A player's problem report with the names of the code: "app.js:1:52345" becomes "src/game/horse.js:120".
//   node preview/read_report.mjs <report.txt | report.json>       (first: npm run build on the commit the app was made from;
//   the report's first lines name the app's version 0.1.N: N is the number of the run "Android preview app")
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { SourceMap } from 'node:module';
const HERE = path.dirname(fileURLToPath(import.meta.url)), raw = fs.readFileSync(process.argv[2], 'utf8'); let text = raw; try { const j = JSON.parse(raw); if (Array.isArray(j.report)) text = j.report.join('\n'); } catch { /* the copied text */ }
const map = new SourceMap(JSON.parse(fs.readFileSync(path.join(HERE, 'site', 'app.js.map'), 'utf8')));
console.log(text.replace(/\bapp\.js:(\d+):(\d+)/g, (m, l, c) => { const e = map.findEntry(Number(l) - 1, Number(c) - 1); return e && e.originalSource ? `${e.originalSource.replace(/^(\.\.\/)+/, '')}:${e.originalLine + 1}${e.name ? ` (${e.name})` : ''}` : m; }));
