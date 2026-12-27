// Copies the game data the mission slice reads (the real mission files and places) from game/ into
// site/assets/game/ (made, not kept in git, like the rest of site/assets).  Run by `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const OUT = path.resolve(HERE, '../../site/assets/game');
const copy = [
  ['game/world/locations.json', 'world/locations.json'],
  ['game/items/items.json', 'items/items.json'],
  ['game/world/regions.json', 'world/regions.json'],            // places off the built tiles (stand-in ground, systems.js)
  ['game/characters/roster.json', 'characters/roster.json'],    // who stands in for a person not built (systems.js)
  ['game/characters/bodies.json', 'characters/bodies.json'],    // the ordinary people (cast.js)
  ['game/ui/how_it_went.json', 'ui/how_it_went.json'],          // the lines of "Your path", read when the page opens (ui/story.js)
];
for (const f of fs.readdirSync(path.join(REPO, 'game/missions'))) if (f.endsWith('.json')) copy.push([`game/missions/${f}`, `missions/${f}`]);
let n = 0;
for (const [from, to] of copy) {
  const dst = path.join(OUT, to);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  JSON.parse(fs.readFileSync(path.join(REPO, from), 'utf8'));          // a broken file stops the build here
  fs.copyFileSync(path.join(REPO, from), dst); n++;
}
console.log(`game data: ${n} files -> ${path.relative(process.cwd(), OUT) || OUT}`);
